"""Build Apple packages and verify the exact bytes from all three platforms."""
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import plistlib
import re
import shutil
import os
import sys
import tempfile

from auto_release import HOME, PROFILE, EXTERNAL, TAPE, api, folder, gate, gh, git, record, require, retry_capacity, run, save, source
import release

sha = release.sha256
NAMES = {**release.PRODUCTS, 'shiye-notes':'拾页笔记', 'skillsync':'SkillSync', TAPE:'SkillTape'}


def app_files(path):
    return {file.relative_to(path).as_posix():sha(file)
            for file in sorted(path.rglob('*')) if file.is_file() and not file.is_symlink()}


def independent(app, head, work, out):
    root = source(app)
    def build(*args):
        return run(*args,cwd=root,timeout=600)
    build('npm','ci','--ignore-scripts','--no-audit','--no-fund')
    build('npm','run','build')
    name = release.SPECS[app][0]
    archive = out/(name+'-macos-arm64.zip')
    manifest = archive.with_suffix('.source.json')
    dest = work/name
    def bundle(*args):
        build(sys.executable,'desktop/build_app.py','--output',dest,*args)
    if app=='skillsync':
        build('npm','run','build:browser')
        build(sys.executable,'desktop/prepare_runtime.py','--output',work/'runtime')
        bundle('--runtime',work/'runtime')
        bundle('--offline')
        root_app=dest
    else:
        bundle()
        root_app,=dest.glob('*.app')
    run('ditto','-c','-k','--norsrc','--keepParent',root_app,archive)
    release.verify_mac(archive,head,work,2 if app=='skillsync' else 1)
    if app=='skillsync':
        run(sys.executable,root/'desktop/application_manifest.py','--application',dest/'SkillSync.app',
            '--archive',archive,'--output',manifest,cwd=work)
        meta=json.loads(manifest.read_text())
        offline=next(path for path in dest.glob('*.app') if path.name!='SkillSync.app')
        meta['offlineApplication']={'name':offline.name,'files':app_files(offline)}
    else:
        info=plistlib.loads((root_app/'Contents/Info.plist').read_bytes())
        meta=dict(schema='shiye-notes.application-release/v1',version=info['CFBundleShortVersionString'],
                  architecture='arm64',sourceCommit=head,minimumSystemVersion=info['LSMinimumSystemVersion'],
                  archive=archive.name,sha256=sha(archive),signing='ad-hoc',notarized=False,files=app_files(root_app))
    require(meta['sourceCommit']==head and meta['sha256']==sha(archive),'Mac source mismatch')
    save(manifest,meta)


def build_apple(e):
    root=folder(e)
    root.mkdir(exist_ok=True,parents=True)
    app=e['app']
    dest=root/'apple'
    if (dest/'verified.json').is_file():
        hashes=json.loads((dest/'verified.json').read_text())
        require(hashes and all(sha(dest/name)==digest for name,digest in hashes.items()),'Mac artifact changed')
        return
    require(git(e['repo'],'rev-parse','HEAD')==e['head'] and not git(e['repo'],'status','--porcelain'),'Mac checkout mismatch')
    with tempfile.TemporaryDirectory(dir=root) as tmp:
        work=Path(tmp)
        out=work/'output'
        out.mkdir()
        if app in EXTERNAL:
            independent(app,e['head'],work,out)
        else:
            runtime=None
            if app in ('inkwise-app','marine-fisheries-app'):
                runtime=HOME/(app+'-python')
                lock='requirements.desktop.lock' if app=='inkwise-app' else 'requirements.local.lock'
                lock=source(PROFILE)/'projects'/app/lock
                require((runtime/'bin/python3').is_file() and (HOME/(app+'.lock.sha256')).read_text().strip()==sha(lock),
                        'Refresh the isolated Python environment for the new lockfile: '+app)
            release.build_mac(app,e['head'],runtime,out,checkout=source(PROFILE))
        save(out/'verified.json',{path.name:sha(path) for path in out.iterdir()})
        out.rename(dest)
    print('Mac verified',app,flush=True)


def collect(e):
    root=folder(e)
    dest=root/'packages'
    if dest.exists():
        sums=json.loads((root/'inventory.json').read_text())
        require(sums=={p.name:sha(p) for p in dest.iterdir()},'Assembled assets changed')
        return sums
    info=api(PROFILE,'actions/runs/'+e['run'])
    if info['status']!='completed':
        return None
    if info['conclusion']!='success' and info['head_sha']==e['builder'] and info['path']=='.github/workflows/desktop.yml':
        if retry_capacity(PROFILE,info):
            return None
    require(info['conclusion']=='success','Desktop checks failed: '+info['html_url'])
    build_apple(e)
    with tempfile.TemporaryDirectory(dir=root) as temp:
        out=Path(temp)/'packages'
        out.mkdir()
        release.collect(e['app'],e['head'],e['run'],out,builder=e['builder'])
        for name in json.loads((root/'apple/verified.json').read_text()):
            os.link(root/'apple'/name,out/name)
        sums=release.inventory(e['app'],out)
        save(root/'inventory.json',sums)
        out.rename(dest)
    return sums


def public_readback(e, expected=None):
    repo,tag=e['repo'],e['tag']
    require(api(repo,'commits/'+tag)['sha']==e['head'],'Public tag changed')
    data=api(repo,'releases/tags/'+tag)
    require(not data['draft'] and not data['prerelease'] and data['tag_name']==tag,'Expected public release')
    assets={a['name']:a for a in data['assets']}
    digests={k:a['digest'].removeprefix('sha256:') for k,a in assets.items()}
    if expected is not None:
        require(digests==expected,'Public inventory mismatch')
    dest=folder(e)/'public'
    dest.mkdir(exist_ok=True,parents=True)
    def download(name):
        item=assets[name]
        require(re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9._-]+',name),'Unexpected filename')
        url='https://github.com/Chumaniac/'+repo+'/releases/download/'+tag+'/'+name
        require(item['browser_download_url']==url and item['state']=='uploaded','Invalid published URL')
        path=dest/name
        if not path.exists():
            temp=dest/(name+'.partial')
            run('curl','--fail','--silent','--show-error','--location','--max-time','800','--retry','2',
                '--speed-limit','512','--speed-time','60','--retry-all-errors',
                '--proto','=https','--output',temp,url,timeout=2460)
            require(sha(temp)==digests[name],'Download hash mismatch: '+name)
            temp.replace(path)
        require(path.stat().st_size==item['size'] and sha(path)==digests[name],'Invalid download: '+name)
        # Keep one local copy after independently checking the public bytes.
        if expected is not None:
            package=folder(e)/'packages'/name
            if not path.samefile(package):
                alias=dest/(name+'.verified')
                if not alias.exists():
                    os.link(package,alias)
                require(alias.samefile(package),'Unexpected cached asset')
                alias.replace(path)
    with ThreadPoolExecutor(3) as pool:
        list(pool.map(download,assets))
    tape=repo==TAPE
    manifest='checksums.txt' if tape else 'SHA256SUMS'
    sums={line.split()[1]:line.split()[0] for line in (dest/manifest).read_text().splitlines()}
    require(sums=={k:v for k,v in digests.items() if k!=manifest and (not tape or k.startswith('skilltape-'))},
            'Published checksum manifest mismatch')
    if tape:
        names=[n for n in sums if n.startswith('skilltape-app-') and n.endswith(('.zip','.deb'))]
        for target in ['aarch64-apple-darwin.zip','x86_64-unknown-linux-gnu.deb','x86_64-pc-windows-msvc.zip']:
            require('skilltape-app-'+tag+'-'+target in names,'Missing SkillTape platform')
        for name in names:
            meta=json.loads((dest/(name.rsplit('.',1)[0]+'.source.json')).read_text())
            require(meta.get('sourceCommit',meta.get('sourceRevision'))==e['head'] and meta['archive']==name
                    and meta['sha256']==digests[name],'Wrong SkillTape build commit')
    e['verified']=dict(tag=tag,commit=e['head'],url=data['html_url'],files=digests)
    record(e)
    print('Verified public release',data['html_url'],len(assets),flush=True)


def draft_assets(info,e,sums):
    require(info['target_commitish']==e['head'] and info['tag_name']==e['tag'] and
            e['head'] in info['body'] and e['run'] in info['body'] and not info['prerelease'],
            'Release identity mismatch')
    actual={a['name']:a['digest'] for a in info['assets']}
    for item in info['assets']:
        name=item['name']
        require(name in sums and actual[name]=='sha256:'+sums[name] and item['state']=='uploaded'
                and item['size']==(folder(e)/'packages'/name).stat().st_size,'Unexpected release asset: '+name)
    return sorted(sums.keys()-actual.keys())


def publish(e,sums):
    repo,tag,head=e['repo'],e['tag'],e['head']
    name=NAMES[e['app']]
    root=folder(e)
    info=next((a for a in api(repo,'releases?per_page=100') if a['tag_name']==tag),None)
    if not info:
        require(not e.get('creating'),'Waiting for GitHub to index the release draft. Check the previous request.')
        require(not git(repo,'ls-remote','origin','refs/tags/'+tag),'Existing tag without matching release')
        require(api(repo,'commits/main')['sha']==head,'Source changed before draft')
        url='https://github.com/Chumaniac/'+repo
        notes=[e.get('summary',name+' · 网页与桌面版同步更新。'),'',
               '[本次代码变化]('+url+'/compare/'+e['previous']+'...'+head+')','',
               '### 桌面下载','']
        for filename in sorted(sums):
            if filename.endswith(('.zip','.tar.gz')):
                platform='Mac · Apple 芯片' if '-macos-' in filename else 'Windows x64' if '-windows-' in filename else 'Linux x64' if '-linux-' in filename else '通用网页包'
                mode='工作台' if '-workbench-' in filename else '离线版' if '-offline-' in filename else ''
                notes.append(f'- [{platform} {mode}]({url}/releases/download/{tag}/{filename})')
        notes.extend(['','请退出旧版，核对 SHA256SUMS 并解压到新目录。Mac 应用为本地签名，未经 Apple 公证。',
                      '',f'[源码]({url}/tree/{head}) · [Windows 和 Linux 验收](https://github.com/Chumaniac/Chumaniac/actions/runs/'+e['run']+')'])
        (root/'notes.md').write_text('\n'.join(notes)+'\n')
        e['creating']=True
        record(e)
        info=json.loads(run('gh','api','--method','POST','repos/Chumaniac/'+repo+'/releases',
                            '-f','tag_name='+tag,'-f','target_commitish='+head,'-F','draft=true',
                            '-f','name='+name+' · '+tag.split('desktop-')[-1],'-F','body=@'+str(root/'notes.md')))
    require(e.get('creating') and e.get('id',info['id'])==info['id'],'Unowned release')
    e['id']=info['id']
    record(e)
    missing=draft_assets(info,e,sums)
    if missing:
        require(info['draft'],'Cannot append to public release')
        gh(repo,'release','upload',tag,*(root/'packages'/n for n in missing),timeout=1800)
        info=api(repo,'releases/'+str(e['id']))
    require(not draft_assets(info,e,sums),'Incomplete draft')
    if info['draft']:
        require(api(repo,'commits/main')['sha']==head and not git(repo,'ls-remote','origin','refs/tags/'+tag),
                'Source changed or tag appeared before publication')
        gh(repo,'release','edit',tag,'--draft=false')
    public_readback(e,sums)


def skilltape(e):
    tag,head=e['tag'],e['head']
    require(re.fullmatch(r'v\d+\.\d+\.\d+',tag) and tag!=e['previous'],'SkillTape requires a fresh version')
    require((source(TAPE)/'docs/releases'/(tag+'.md')).is_file(),'Missing release notes')
    ref='refs/tags/'+tag
    remote=git(TAPE,'ls-remote','origin',ref)
    if not remote:
        require(api(TAPE,'commits/main')['sha']==head and gate(TAPE,head),'SkillTape main changed or not green')
        require(not e.get('tagging'),'Unknown tag outcome. Check GitHub before retrying.')
        e['tagging']=True
        record(e)
        git(TAPE,'push','origin',head+':'+ref)
        print('Started SkillTape release',tag,head,flush=True)
        return
    require(remote.split()[0]==head,'Existing SkillTape tag belongs to another commit')
    runs=api(TAPE,'actions/runs?head_sha='+head+'&per_page=100')['workflow_runs']
    run_info=next((r for r in runs if r['path']=='.github/workflows/release.yml'
                   and r['head_branch']==tag and r['head_sha']==head and r['event'] in ('push','workflow_dispatch')),None)
    if not run_info or run_info['status']!='completed':
        return
    if run_info['conclusion']!='success' and retry_capacity(TAPE,run_info):
        return
    require(run_info['conclusion']=='success','SkillTape release incomplete: '+run_info['html_url'])
    e['run']=str(run_info['id'])
    public_readback(e)
