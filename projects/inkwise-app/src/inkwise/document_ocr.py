"""Bounded multi-page OCR, image geometry, uncertain-line comparison and durable reuse."""
import asyncio
import hashlib
import io
import math
from itertools import combinations
from pathlib import Path

import numpy as np
from PIL import Image,ImageOps

from inkwise.ocr import compare_uncertain_lines, line_crops, run_trocr, trocr_page
from inkwise.errors import DomainError
from inkwise.cache_storage import ensure_cache_capacity, read_cache_json, OCR_WRITE_RESERVE, MAX_CACHE_INPUT_BYTES
from inkwise.cache_storage import atomic_json
from inkwise.rubrics import canonical,digest,safe_segment


def prepare_page(source: Path,target: Path,deskew=False):
    with Image.open(source) as original:
        width,height=original.size
        gray=ImageOps.autocontrast(original.convert('L'),cutoff=1)
        angle=0.0
        if deskew:
            small=gray.copy();small.thumbnail((640,640))
            def quality(degrees):
                rotated=small.rotate(degrees,expand=True,fillcolor=255)
                mask=np.asarray(rotated)<160
                return float(np.var(mask.sum(axis=1)))
            baseline=quality(0);options=[(quality(value),value) for value in (-4,-3,-2,-1,0,1,2,3,4)]
            score,proposed=max(options)
            if baseline>0 and score>baseline*1.15:angle=float(proposed)
        processed=gray.rotate(angle,expand=True,fillcolor=255) if angle else gray
        processed.save(target,format='PNG')
        return {'originalSize':[width,height],'processedSize':list(processed.size),'rotationDegrees':angle,
                'operations':['grayscale','autocontrast']+(['deskew'] if angle else [])}


def original_box(box,geometry):
    w,h=geometry['originalSize'];nw,nh=geometry['processedSize']
    # Pillow forward rotation uses y-down image coordinates; this matrix is its inverse.
    radians=math.radians(geometry['rotationDegrees']);c,s=math.cos(radians),math.sin(radians)
    x,y,bw,bh=box;points=[]
    for px,py in ((x,y),(x+bw,y),(x,y+bh),(x+bw,y+bh)):
        px,py=px*nw-nw/2,py*nh-nh/2
        points.append((c*px-s*py+w/2,s*px+c*py+h/2))
    left=max(0,min(px for px,_ in points)/w);top=max(0,min(py for _,py in points)/h)
    right=min(1,max(px for px,_ in points)/w);bottom=min(1,max(py for _,py in points)/h)
    return [left,top,max(0,right-left),max(0,bottom-top)]


def layout_warnings(lines):
    warnings = set()
    if len(lines) > 200:
        warnings.add('LAYOUT_ANALYSIS_LIMIT_REQUIRES_IMAGE_CHECK')
    boxes = []
    for line in lines[:200]:
        x, y, w, h = line['box']
        boxes.append((x, y, x + w, y + h, h, w * h))
    multicolumn = overlap = False
    for first, second in combinations(boxes, 2):
        x, y, right, bottom, height, area = first
        sx, sy, second_right, second_bottom, second_height, second_area = second
        vertical = max(0, min(bottom, second_bottom) - max(y, sy))
        if not multicolumn and vertical > min(height, second_height) * .6:
            multicolumn = max(sx - right, x - second_right) > .08
        if not overlap and vertical > 0:
            smaller_area = min(area, second_area)
            horizontal = max(0, min(right, second_right) - max(x, sx))
            overlap = smaller_area > 0 and vertical * horizontal / smaller_area > .3
        if multicolumn and overlap:
            break
    if multicolumn:
        warnings.add('MULTICOLUMN_REQUIRES_IMAGE_CHECK')
    if overlap:
        warnings.add('OVERLAPPING_TEXT_REQUIRES_IMAGE_CHECK')
    return sorted(warnings)


def file_signature(path):
    # Trusted operator-owned model files; changes invalidate only the cache identity.
    try:
        info=path.stat();return [str(path.resolve()),info.st_size,info.st_mtime_ns]
    except FileNotFoundError:return [str(path),'missing']


def missing_pages(text,count):
    import re
    totals=[]
    for line in text.splitlines():
        match=re.fullmatch(r'\s*(?:第\s*\d{1,2}\s*页[,，/ ]*)?共\s*(\d{1,2})\s*页\s*',line)
        english=re.fullmatch(r'\s*page\s+\d{1,2}\s+of\s+(\d{1,2})\s*',line,re.I)
        if match or english:totals.append(int((match or english).group(1)))
    return bool(totals and max(totals)>count)


def existing_pages(job,settings):
    pages=(job.ocr or {}).get('pages')
    if pages:return pages
    if not job.image_id:return []
    source=settings.data_dir/'images'/(safe_segment(job.image_id)+'.png')
    with source.open('rb') as stream:
        checksum=hashlib.file_digest(stream,'sha256').hexdigest()
    pages=[{'imageId':job.image_id,'sha256':checksum,'page':1}]
    # Preserve successful legacy single-page recognition when appending a page.
    if job.ocr and job.ocr.get('text'):
        cache=settings.data_dir/'ocr-cache'/safe_segment(job.id)/(safe_segment(job.image_id)+'.json')
        if not cache.exists():
            ensure_cache_capacity(cache.parent, settings, MAX_CACHE_INPUT_BYTES)
            with Image.open(source) as image:size=list(image.size)
            atomic_json(cache,{'sourceHash':checksum,'result':job.ocr,
                'geometry':{'originalSize':size,'processedSize':size,'rotationDegrees':0,'operations':[]}})
    return pages


async def recognize_document(pages,settings,*,tenant,job_id,language_policy):
    from inkwise.ocr import recognize_image
    if not 1<=len(pages)<=settings.ocr_max_pages:raise DomainError('OCR_PAGE_LIMIT')
    if len({page['sha256'] for page in pages})!=len(pages):raise DomainError('DUPLICATE_PAGE')
    folder=settings.data_dir/'ocr-cache'/safe_segment(job_id)
    folder.mkdir(parents=True,exist_ok=True,mode=0o700)
    combined=[];texts=[];metadata=[];engines=set();uncertain=[];disagreements=[];suggestions=[]
    for ordinal,page in enumerate(pages,1):
        image_id=safe_segment(page['imageId']);source=settings.data_dir/'images'/(image_id+'.png')
        fingerprint=digest(canonical({'source':page['sha256'],'engine':settings.ocr_backend,'secondary':settings.ocr_secondary_backend,
            'model':file_signature(settings.ocr_model_path/'model.safetensors'),'vision':file_signature(settings.vision_executable),
            'secondaryLines':settings.ocr_secondary_max_lines,'lineLimit':settings.ocr_max_lines,'disagreementThreshold':settings.ocr_disagreement_threshold,
            'endpoint':settings.ocr_base_url,'lexiconRevision':settings.lexicon_model_revision,'deskew':settings.ocr_deskew,'language':language_policy}))
        with source.open('rb') as stream:
            if hashlib.file_digest(stream,'sha256').hexdigest()!=page['sha256']:raise DomainError('OCR_SOURCE_INTEGRITY_FAILED')
        cached=folder/(image_id+'.json')
        reused=cached.exists()
        if reused:
            saved=read_cache_json(cached)
            if saved.get('sourceHash')!=page['sha256']:raise DomainError('OCR_CACHE_INTEGRITY_FAILED')
            if saved.get('configurationFingerprint') and saved['configurationFingerprint']!=fingerprint:
                raise DomainError('OCR_CACHED_CONFIGURATION_CHANGED')
            result,geometry=saved['result'],saved['geometry']
        else:
            ensure_cache_capacity(folder, settings, OCR_WRITE_RESERVE, reserve_files=2)
            processed=folder/(fingerprint+'.png')
            geometry=await asyncio.to_thread(prepare_page,source,processed,settings.ocr_deskew)
            result=await recognize_image(processed,settings,tenant=tenant,language_policy=language_policy)
            atomic_json(cached,{'result':result,'geometry':geometry,'sourceHash':page['sha256'],'configurationFingerprint':fingerprint})
        result={**result,'layoutWarnings':layout_warnings(result['lines'])}
        offset=len(combined)
        for line in result['lines']:
            combined.append({**line,'page':ordinal,'box':original_box(line['box'],geometry)})
        uncertain.extend(offset+i for i in result['uncertainLines'])
        disagreements.extend({**row,'line':row['line']+offset,'page':ordinal} for row in result.get('disagreements',[]))
        suggestions.extend({**row,'line':row['line']+offset,'page':ordinal} for row in result.get('lexiconSuggestions',[]))
        texts.append(result['text']);engines.add(result['engine'])
        metadata.append({**page,'page':ordinal,'geometry':geometry,'secondaryStatus':result.get('secondaryStatus'),'layoutWarnings':result['layoutWarnings'],'cached':reused,
                         'secondaryFailureCategory':result.get('secondaryFailureCategory'),
                         'lexiconStatus':result.get('lexiconStatus'),'lexiconFailureCategory':result.get('lexiconFailureCategory')})
    text='\n\n'.join(texts)
    if len(text)>15000:raise DomainError('OCR_TEXT_TOO_LONG',422)
    missing=missing_pages(text,len(pages))
    return {'engine':'+'.join(sorted(engines)),'revision':'document-v1','text':text,'lines':combined,'pages':metadata,
            'uncertainLines':uncertain,'disagreements':disagreements,'requiresReview':True,
            'layoutWarnings':sorted({warning for page in metadata for warning in page['layoutWarnings']}),
            'pageOrderRequiresConfirmation':True,'missingPageSuspected':missing,'lexiconSuggestions':suggestions}
