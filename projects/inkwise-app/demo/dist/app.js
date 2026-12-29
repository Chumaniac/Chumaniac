import {HISTORY_KEY,parseHistory,createReview,readReviewFile} from './history.js';
import {samples,rules,dimensions,codePointLength,detectLanguage,revisionChanges,revisionSheet} from './data.js';
const $=id=>document.getElementById(id);

const reader = $('reader');
$('read-paper').onclick = () => {
  $('reader-title').textContent = $('essay-title').value.trim() || '作文原文';
  $('reader-body').textContent = $('essay').value || '还没有填写原文。';
  reader.showModal();
  reader.querySelector('article').scrollTop = 0;
};
$('reader-size').onclick = () => {
  const large = reader.classList.toggle('larger');
  $('reader-size').setAttribute('aria-pressed', String(large));
};
$('reader-close').onclick = () => reader.close();
reader.addEventListener('close', () => {
  $('reader-body').textContent = '';
  $('reader-title').textContent = '';
});

let draftChanged=false;
let current='zh', report=null, confirmed=false, candidates=[], imageUrl=null, toastTimer=null;
function el(tag,text,cls){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;}
function toast(message){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,4200);}
function setReviewPane(pane, focus=false){document.querySelector('.workspace').dataset.pane=pane;for(const key of ['paper','review'])$('pane-'+key).setAttribute('aria-pressed',String(key===pane));if(focus)$(pane==='paper'?'essay-heading':'report-heading').focus();}
for(const key of ['paper','review'])$('pane-'+key).onclick=()=>setReviewPane(key,true);
function updateCount({editing = false} = {}){
  if (!editing) resetRevision();
  else if (secondDraft.value) {
    if (allChanges.length) clearChanges();
    $('revision-result').textContent='原文已修改，请重新查看改动。';
  }
  const text=$('essay').value;
  const count=codePointLength(text).toLocaleString()+' / 15,000 字符';
  const language=detectLanguage(text);
  if($('char-count').textContent!==count)$('char-count').textContent=count;
  if($('language-label').textContent!==language)$('language-label').textContent=language;
}
function activePolicy(){return $('policy').value==='auto'?samples[current].policy:$('policy').value;}
function displayRubric(value){
  $('rubric-label').textContent=value.replace(/ v[\d.]+$/, '').replace('量规','评分标准');
}
function continueReview(){
  const next=readRubric().indexOf(null);
  editField(next===-1?'teacher-comment':'score-'+next);
}
$('edit-review').onclick=()=>report.mode==='manual-review'?continueReview():editField('score-0');
let markIndex=-1;
const marginDock=$('margin-dock');
const nextMargin=$('next-margin');
function syncMarginProgress() {
  let empty=0;
  for(const jump of $('mark-index').children) {
    const field=$(jump.getAttribute('aria-controls')).querySelector('textarea');
    const written=!!field.value.trim();
    if(!written)empty++;
    jump.toggleAttribute('data-written',written);
    jump.setAttribute('aria-description',written?'已写旁批':'旁批未写');
  }
  const label=empty?'待写 '+empty+' →':'已写完';
  if(nextMargin.textContent!==label)nextMargin.textContent=label;
  nextMargin.disabled=!empty;
  $('write-margin').textContent=empty?'写旁批 · '+empty:'查看旁批';
  $('write-margin').title=empty?'定位下一条还没写的旁批':'查看已有旁批';
}
$('write-margin').onclick=()=>{
  if (!nextMargin.disabled) return nextMargin.click();
  if (markIndex<0) openMark(0);
  marginDock.querySelector('.margin-comment:not([hidden]) textarea')?.focus();
};
nextMargin.onclick=()=>{
  const buttons=$('mark-index').children;
  for(let step=1;step<=buttons.length;step++) {
    const target=(markIndex+step)%buttons.length;
    if(buttons[target].hasAttribute('data-written'))continue;
    if(target!==markIndex)openMark(target);
    const field=$(buttons[target].getAttribute('aria-controls')).querySelector('textarea');
    field.focus({preventScroll:true});
    field.scrollIntoView({block:'nearest'});
    return;
  }
};
function revealMark(mark) {
  const bounds=mark.getBoundingClientRect();
  const mobile=matchMedia('(max-width:850px)').matches;
  const top=Math.max(0,$('mark-tools').getBoundingClientRect().bottom);
  const bottom=mobile ? marginDock.getBoundingClientRect().top : innerHeight;
  if(bounds.top<top || bounds.bottom>bottom)
    mark.scrollIntoView({block:'center',behavior:'instant'});
}
function dismissMargin(){
  const mark=$('marked-paper').querySelector('[aria-expanded=true]');
  if(markIndex>=0)openMark(markIndex);
  mark?.focus({preventScroll:true});
}
$('close-margin').onclick=dismissMargin;
marginDock.onkeydown=event=>{
  if(event.key==='Enter'&&(event.metaKey||event.ctrlKey)&&!event.isComposing&&event.target.matches('textarea')){
    event.preventDefault();
    event.stopPropagation();
    if(!event.repeat)nextMargin.click();
    return;
  }
  if(event.key==='Escape'&&!event.isComposing){event.preventDefault();dismissMargin();}
};
function syncFeedback(){
  const active=$('mark-index').querySelector('[aria-pressed=true]')?.getAttribute('aria-controls');
  for(const card of $('report').querySelectorAll('.feedback')){
    card.toggleAttribute('data-current',card.dataset.mark===active);
  }
}
function openMark(index,focus=false){
  const marks=$('marked-paper').querySelectorAll('.ink-mark');
  const mark=marks[index];
  if(!mark)return;
  const collapse=index===markIndex;
  if(markIndex>=0 && marks[markIndex]){
    const old=marks[markIndex];
    old.setAttribute('aria-expanded','false');
    $(old.getAttribute('aria-controls')).hidden=true;
  }
  markIndex=collapse?-1:index;
  Array.from($('mark-index').children).forEach((node, i) => {
    node.setAttribute('aria-pressed', String(i === markIndex));
  });
  $('mark-place').textContent=collapse?'共 '+marks.length+' 条批注':(index+1)+' / '+marks.length+' 条批注';
  syncFeedback();
  marginDock.hidden=collapse;
  if(collapse)return;
  $('margin-count').textContent='原句旁批　'+(index+1)+' / '+marks.length;
  marginDock.scrollTop=0;
  const comment=$(mark.getAttribute('aria-controls'));
  mark.setAttribute('aria-expanded','true');
  comment.hidden=false;
  if(focus)mark.focus({preventScroll:true});
  revealMark(mark);
}
function stepMark(direction){
  const count=$('marked-paper').querySelectorAll('.ink-mark').length;
  if(!count)return;
  const index=markIndex<0?(direction>0?0:count-1):(markIndex+direction+count)%count;
  if(markIndex!==index)openMark(index,true);
}
$('mark-next').onclick=()=>stepMark(1);
$('mark-prev').onclick=()=>stepMark(-1);
$('return-marks').onclick=()=>{
  if(!report || report.text!==$('essay').value)return;
  showAnnotations();
  $('marked-paper').querySelector('.ink-mark')?.focus();
};
document.addEventListener('keydown',event=>{
  if(event.key!=='F8'||event.defaultPrevented||event.altKey||event.ctrlKey||event.metaKey||
    event.isComposing||event.repeat||$('mark-tools').hidden||!$('mark-tools').getClientRects().length||
    document.querySelector('dialog[open]')||event.target.closest('input,textarea,select,[contenteditable]'))return;
  event.preventDefault();stepMark(event.shiftKey?-1:1);
});
function editOriginal() {
  markIndex=-1;
  marginDock.hidden=true;
  $('margin-notes').replaceChildren();
  if(!$('marked-paper').hidden)$('return-marks').hidden=false;
  $('annotate').hidden=report?.mode!=='manual-review';
  $('mark-tools').hidden=true;
  $('marked-paper').hidden=true;
  $('edit-original').hidden=true;
  $('mark-index').replaceChildren();
  syncFeedback();
  $('marked-paper').replaceChildren();
}
$('rule-toggle').onclick=event=>{
  const button=event.currentTarget;
  button.setAttribute('aria-expanded',String(button.getAttribute('aria-expanded')!=='true'));
};
$('edit-original').onclick=()=>{
  const field=$('essay');
  field.focus({preventScroll:true});
  field.scrollIntoView({block:'start',behavior:'instant'});
};
$('essay').addEventListener('focus',editOriginal);
// Number both panes in reading order without changing the stored assessment.
function orderedFeedback(){
  const text=report.text;
  if (report.mode === 'manual-review') {
    return (report.margins || []).map(({at,quote}) => ({
      at, note:{quote, type:'improve', title:'教师旁批', body:''}
    }));
  }
  return report.feedback.map(note=>{
    const at=note.quote ? text.indexOf(note.quote) : -1;
    const unique=at>=0 && text.indexOf(note.quote,at+1)===-1;
    return {note,at:unique?at:Infinity};
  }).sort((a,b)=>a.at-b.at);
}
function setMargin(at, quote, body) {
  const others = (report.margins || []).filter(m=>m.at!==at);
  report.margins = [...others, {at,quote,body}].sort((a,b)=>a.at-b.at);
  draftChanged = true;
  if (confirmed) reviewChanged({target:$('teacher-comment')});
}
$('annotate').onclick=()=>{
  const input=$('essay'), at=input.selectionStart, end=input.selectionEnd;
  if (!report || report.mode!=='manual-review' || report.text!==input.value) return;
  const quote=input.value.slice(at,end), existing=report.margins || [];
  if (!quote.trim() || quote.length>500) return toast('请选中 1 至 500 个字符。');
  if (existing.length>=24) return toast('每份评阅最多 24 处旁批。');
  if (existing.some(m=>at<m.at+m.quote.length && end>m.at)) return toast('选区已有批注，请返回批注修改。');
  setMargin(at,quote,'');
  $('report').querySelector('.report-tab').click();
  showAnnotations();
  openMark(report.margins.findIndex(m=>m.at===at),true);
  marginDock.querySelector('.margin-comment:not([hidden]) textarea').focus();
};
function showAnnotations() {
  const paper=$('marked-paper');
  editOriginal();
  $('return-marks').hidden=true;
  if(!report || report.text!==$('essay').value || !orderedFeedback().length) return;
  $('annotate').hidden=true;
  const text=report.text;
  let end=0, count=0;
  for(const [i,{note,at}] of orderedFeedback().entries()){
    if(!Number.isFinite(at)||at<end)continue;
    const tag=el('button',note.quote,'ink-mark '+note.type);
    tag.type='button';
    tag.setAttribute('aria-expanded','false');
    tag.append(el('sup',String(i+1)));
    const comment=el('span',undefined,'margin-comment');
    comment.id='margin-'+i;
    tag.setAttribute('aria-controls',comment.id);
    comment.append(el('q',note.quote),el('strong',note.title),document.createTextNode(note.body));
    comment.hidden=true;
    const toReport=el('button','查看点评 ↗','comment-link');
    toReport.type='button';
    toReport.addEventListener('click',()=>{
      setReviewPane('review');
      const tab=$('report').querySelector('.report-tab');
      if(!tab.classList.contains('active'))tab.click();
      const card=$('feedback-'+i);
      card.focus({preventScroll:true});
      card.scrollIntoView({block:'nearest'});
    });
    const field=el('textarea',undefined,'margin-input');
    field.maxLength=500;
    field.rows=2;
    field.placeholder='写给学生的旁批…';
    field.setAttribute('aria-label','第 '+(i+1)+' 处教师旁批');
    field.value=report.margins?.find(m=>m.at===at)?.body || '';
    field.id='margin-input-'+i;
    field.oninput=()=>{
      setMargin(at,note.quote,field.value);
      const copy=$('feedback-'+i)?.querySelector('.margin-copy');
      if(copy)copy.value=field.value;
      syncMarginProgress();
    };
    comment.append(field,toReport);
    if(report.mode==='manual-review'){
      const remove=el('button','移除旁批','comment-link');
      remove.type='button';
      remove.onclick=()=>{
        if(field.value && !confirm('移除这一处旁批？'))return;
        report.margins=report.margins.filter(m=>m.at!==at);
        draftChanged=true;
        if(confirmed)reviewChanged({target:$('teacher-comment')});
        $('report').querySelector('.report-tab').click();
        showAnnotations();
        ($('mark-index').firstElementChild || $('essay')).focus();
      };
      comment.append(remove);
    }
    const position=count++;
    tag.onclick=()=>openMark(position);
    const jump=el('button',String(i+1),note.type==='strength'?'strength':'suggestion');
    jump.type='button';
    jump.title=note.title;
    jump.setAttribute('aria-label','批注 '+(i+1)+' · '+note.title);
    jump.setAttribute('aria-pressed','false');
    jump.setAttribute('aria-controls',comment.id);
    jump.onclick=()=>openMark(position,true);
    $('mark-index').append(jump);
    paper.append(text.slice(end,at),tag);
    $('margin-notes').append(comment);
    end=at+note.quote.length;
  }
  if(!end)return;
  syncMarginProgress();
  paper.append(text.slice(end));
  paper.hidden=false;
  $('mark-tools').hidden=false;
  $('mark-place').textContent='共 '+count+' 条批注';
  $('mark-prev').hidden=count<2;
  $('mark-next').hidden=count<2;
  $('edit-original').hidden=false;
}
function invalidate(){
  editOriginal();
  $('return-marks').hidden=true;
  $('annotate').hidden=true;
  $('stash-review').disabled=true;
  $('edit-review').hidden=true;
  $('score-brief').textContent='待评阅';
  $('save-demo-report').hidden=true;
  $('grade-label').textContent='开始评阅';
  $('sample').value='';
  $('paper-kind').textContent='已编辑';
  draftChanged=true;
  if(report){
    report=null;
    confirmed=false;
    $('report-state').textContent='等待重新评阅';
    $('report').replaceChildren(el('div','请核对原文，勾选“已核对原文”，再点“开始评阅”。','pending'));
  }
  if($('input-error').textContent)$('input-error').textContent='';
}
function loadSample(){draftChanged=false;const sample=samples[current];$('essay-title').value=sample.title;$('essay').value=sample.text;$('policy').value='auto';$('text-confirmed').checked=true;clearImage();updateCount();makeReport(true);}
function makeReport(preview=false){
  if(!preview&&report){
    setReviewPane('review',true);
    return;
  }
  try {
    const text=$('essay').value;
    if(!$('text-confirmed').checked)throw Error('请先核对并确认原文，再开始评阅。');
    report=createReview(current,$('essay-title').value,text,activePolicy());
    const matched=report.mode==='synthetic-example';
    confirmed=false;
    $('input-error').textContent='';$('report-state').textContent=preview?'示例报告':'待教师确认';renderReport();
    if(!preview)setReviewPane('review',true);
    if(!preview)toast(matched?'已载入这篇示例作文的报告。':'试用页不会自动评分，请由教师填写分数。');
  } catch(error){$('input-error').textContent=error.message;}
}
function renderReport(initialScores=report.scores){
  $('stash-review').disabled=false;
  $('edit-review').hidden=false;
  const example=report.mode==='synthetic-example';
  $('sample').value=example?current:'';
  $('paper-kind').textContent=example?'示例':'手动评分';
  $('save-demo-report').hidden=!example;
  $('grade-label').textContent=example?'查看示例评分':'回到评分与评语';
  $('edit-review').textContent=example?'打分写评语':'继续填写';
  displayRubric(example?report.rubric:'5 项 · 满分 100');
  const root=$('report');root.replaceChildren();
  const hero=el('div',undefined,'scorehero'),circle=el('div',undefined,'scorecircle');
  const gauge=document.createElementNS('http://www.w3.org/2000/svg','svg');
  gauge.setAttribute('viewBox','0 0 100 100');
  gauge.setAttribute('aria-hidden','true');
  const arc=document.createElementNS(gauge.namespaceURI,'circle');
  for(const [key,value] of Object.entries({cx:50,cy:50,r:46,pathLength:100}))arc.setAttribute(key,value);
  gauge.append(arc);
  circle.append(gauge,el('strong'),el('small'));
  const summary=el('div');
  summary.append(el('h3',report.summary),el('p',example?'示例分数，以教师确认为准':`${report.stats.length} 字符 · ${report.stats.paragraphs} 段 · 教师评分`));
  hero.append(circle,summary);root.append(hero);
  const breakdown=el('div',undefined,'breakdown');
  breakdown.setAttribute('role','group');
  breakdown.setAttribute('aria-label','点击分项调整得分');
  const captions=['内容','结构','表达','词汇','语法'];
  const cue=el('button',undefined,'review-cue');
  cue.type='button';
  cue.id='review-cue';
  cue.addEventListener('click',()=>editField(cue.dataset.field));
  root.append(breakdown,cue);
  dimensions.forEach((name,i)=>{const row=el('button',undefined,'dimension'),bar=el('div',undefined,'bar');
    row.type='button';
    row.addEventListener('click',()=>editField('score-'+i));
    // A native progress element avoids dynamic CSS and honors the strict CSP.
    const meter=document.createElement('progress');meter.max=report.weights[i];meter.setAttribute('aria-label',name);bar.replaceChildren(meter);
    row.title='调整'+name+'得分';
    row.append(el('span',captions[i]),bar,el('b'));breakdown.append(row);
  });
  const tabs=el('div',undefined,'report-tabs'),body=el('div');
  ['作文点评','评分标准','确认记录'].forEach((name,i)=>{const b=el('button',name,`report-tab${i===0?' active':''}`);b.setAttribute('aria-pressed',String(i===0));b.addEventListener('click',()=>{for(const child of tabs.children){child.classList.remove('active');child.setAttribute('aria-pressed','false');}b.classList.add('active');b.setAttribute('aria-pressed','true');renderDetail(i,body);});tabs.append(b);});root.append(tabs,body);renderDetail(0,body);
  const teacher=el('details',undefined,'teacher');teacher.append(el('summary','填写分数和评语'));
  const progress=el('p','','rubric-progress');progress.id='rubric-progress';teacher.append(progress);
  dimensions.forEach((name,i)=>{const label=el('label',undefined,'adjust');label.append(el('span',`${name} / ${report.weights[i]}`));const input=document.createElement('input');input.id=`score-${i}`;input.type='number';input.min='0';input.max=String(report.weights[i]);input.step='1';input.value=initialScores?.[i]??'';input.setAttribute('aria-keyshortcuts','Alt+'+(i+1));input.addEventListener('input',reviewChanged);label.append(input);
    const error=el('small','','score-error');
    error.id=input.id+'-error';
    error.hidden=true;
    error.setAttribute('role','alert');
    input.setAttribute('aria-describedby',error.id);
    teacher.append(label,error);
  });
  const commentLabel=el('label','教师评语（改分时请说明原因）');commentLabel.htmlFor='teacher-comment';const comment=document.createElement('textarea');comment.id='teacher-comment';comment.value=report.comment||'';comment.maxLength=2000;comment.placeholder='用一条具体建议帮助学生完成下一稿';comment.addEventListener('input',reviewChanged);teacher.append(commentLabel,comment);root.insertBefore(teacher,tabs);
  const quote=el('blockquote','','review-quote');
  quote.hidden=true;
  progress.after(quote);
  teacher.addEventListener('focusin',({target})=>{
    if(!target.id.startsWith('score-'))return;
    const rule=rules[Number(target.id.slice(6))];
    const note=report.feedback.find(f=>f.rule===rule.id&&f.quote&&report.text.includes(f.quote));
    quote.textContent=note?'“'+note.quote+'”':rule.text;
    quote.hidden=false;
  });
  const reuse=el('label',undefined,'check'),checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.id='allow-reuse';reuse.hidden=!example;reuse.append(checkbox,el('span','将这篇示例加入本页的待审核案例'));root.append(reuse);
  const actions=el('div',undefined,'review-actions'),approve=el('button','确认本次评阅','button primary'),download=el('button','导出报告','button secondary');approve.id='approve';approve.addEventListener('click',approveReport);download.addEventListener('click',downloadReport);actions.append(approve,download);root.append(actions);
  const student=el('button','下载学生版（纯文本）','button secondary');
  student.id='student-copy';
  student.addEventListener('click',downloadStudentCopy);
  root.append(student);
  showAnnotations();
  refreshRubric();
}
function renderDetail(index,root){
  root.replaceChildren();
  if(index===0){
    if(!orderedFeedback().length){
      const note=el('p',undefined,'pending');
      note.id='student-note';
      root.append(note);
      updateStudentNote();
      return;
    }
    for(const [noteIndex,{note:f,at:start}] of orderedFeedback().entries()){const card=el('article',undefined,'feedback'),head=el('h3');head.append(el('span',f.type==='strength'?'亮点':'下一步',`label ${f.type==='improve'?'improve':''}`),el('span',String(noteIndex+1)+'　'+f.title));card.append(head,el('blockquote',`“${f.quote}”`),el('p',f.body),el('small',rules.find(rule=>rule.id===f.rule)?.title || '评分参考'));
      if(Number.isFinite(start)){
        const side=el('textarea',undefined,'margin-copy');
        side.maxLength=500;
        side.rows=2;
        side.placeholder='写旁批…';
        side.value=report.margins?.find(m=>m.at===start)?.body || '';
        side.setAttribute('aria-label','点评 '+(noteIndex+1)+' 的教师旁批');
        side.oninput=()=>{
          setMargin(start,f.quote,side.value);
          const inline=$('margin-input-'+noteIndex);
          if(inline){inline.value=side.value;syncMarginProgress();}
        };
        card.append(side);
      }
      card.id='feedback-'+noteIndex;
      card.dataset.mark='margin-'+noteIndex;
      card.tabIndex=-1;
      const original=report.text;
      if(Number.isFinite(start)){
        const jump=el('button','定位原文','button secondary');
        jump.type='button';
        jump.addEventListener('click',()=>{
          const essay=$('essay');
          if(essay.value!==original){toast('原文已变动，请重新评阅后定位。');return;}
          setReviewPane('paper');
          if($('marked-paper').hidden)showAnnotations();
          const mark=$('marked-paper').querySelector('[aria-controls="margin-'+noteIndex+'"]');
          if(mark){
            const index=[...$('marked-paper').querySelectorAll('.ink-mark')].indexOf(mark);
            if(index!==markIndex)openMark(index,true);
            else {
              mark.focus({preventScroll:true});
              revealMark(mark);
            }
            return;
          }
          essay.focus();
          essay.setSelectionRange(start,start+f.quote.length);
        });
        const cite=el('button','引用到总评','button secondary');
        cite.type='button';
        cite.addEventListener('click',()=>{
          const field=$('teacher-comment');
          if($('essay').value!==original)return toast('原文已变动，请重新评阅。');
          const line='“'+f.quote+'”'+(card.querySelector('.margin-copy')?.value.trim()||'');
          if(field.value.includes(line)){editField(field.id);return toast('总评中已有这条引用。');}
          const text=(field.value?'\n':'')+line;
          if(field.value.length+text.length>field.maxLength)return toast('加入后会超出总评字数限制，请先精简。');
          field.setRangeText(text,field.value.length,field.value.length,'end');
          field.dispatchEvent(new Event('input',{bubbles:true}));
          editField(field.id);
        });
        const tools=el('div',undefined,'quote-tools');
        tools.append(jump,cite);
        card.append(tools);
      }
      root.append(card);
    }
    syncFeedback();
  }else if(index===1){
    for(const rule of rules){const card=el('div',rule.title,'evidence-card');card.append(el('small',rule.text));root.append(card);}
  }else{
    for(const note of ['校对：原文已确认。','评分：示例分数或教师填写。'])root.append(el('p',note,'evidence-card'));
    const status=el('p',undefined,'evidence-card');
    status.id='approval-status';
    root.append(status);
    updateApprovalStatus();
  }
}
function updateStudentNote(){
  const note=$('student-note');
  if(note)note.textContent=($('teacher-comment')?.value??report.comment).trim()||'在评语栏写下给学生的建议。';
}
function updateApprovalStatus(){
  const status=$('approval-status');
  if(status)status.textContent=confirmed?'教师：已确认。':'教师：等待确认。';
}
function readRubric(){
  return dimensions.map((_,i)=>{
    const field=$('score-'+i);
    return field.value!=='' && field.validity.valid ? field.valueAsNumber : null;
  });
}
function refreshRubric(){
  updateApprovalStatus();
  $('student-copy').hidden=!confirmed;
  const scores=readRubric();
  const count=scores.filter(v=>v!==null).length;
  $('rubric-progress').textContent=`已填 ${count} / 5 项 · 回车到下一项 · Alt + 1–5 直接跳转`;
  if(report.mode==='manual-review'){
    const next=scores.indexOf(null);
    $('report').querySelector('.scorehero h3').textContent=confirmed?'已确认本次评阅':
      next===-1?'分数已填完，请核对评语':`还差 ${scores.length-count} 项，下一项是「${dimensions[next]}」`;
  }
  const cue=$('review-cue');
  let target=scores.indexOf(null);
  const missing=target!==-1;
  if(!missing)target=scores.reduce((best,v,i)=>v/report.weights[i]<scores[best]/report.weights[best]?i:best,0);
  const full=!missing&&scores[target]===report.weights[target];
  cue.dataset.field=full?'teacher-comment':'score-'+target;
  cue.replaceChildren(el('span',missing?'下一项待评':full?'分项已填完':'得分率最低'),
    el('strong',full?'核对总评':dimensions[target]+(missing?'':' · '+scores[target]+' / '+report.weights[target])),
    el('span',full?'查看 →':'复核 →'));
  const circle=$('report').querySelector('.scorecircle');
  const total=count===scores.length?scores.reduce((a,b)=>a+b,0):null;
  const unchangedExample=report.mode==='synthetic-example' && samples[current].scores?.every((v,i)=>v===scores[i]);
  const label=confirmed?'确认':unchangedExample?'示例':'暂计';
  $('score-brief').textContent=total===null?'待填 '+(scores.length-count)+' 项':label+' '+total+' 分';
  circle.querySelector('strong').textContent=total??'—';
  circle.querySelector('circle').setAttribute('stroke-dasharray',`${total??0} 100`);
  circle.querySelector('small').textContent=total===null?'待评定':label+' / 100';
  $('report').querySelectorAll('.dimension').forEach((row,i)=>{
    row.setAttribute('aria-label',`编辑${dimensions[i]}，${scores[i]===null?'待评':scores[i]+' 分'}，满分 ${report.weights[i]} 分`);
    row.querySelector('progress').value=scores[i]??0;
    row.querySelector('b').textContent=scores[i]===null?'待评':scores[i]+'/'+report.weights[i];
  });
}
function scoreWarning(input,required=false){
  const warning=$(input.id+'-error');
  const invalid=!input.validity.valid||(required&&input.value==='');
  warning.textContent=invalid?`请填写 0 至 ${input.max} 之间的整数`:'';
  warning.hidden=!invalid;
  input.setAttribute('aria-invalid',String(invalid));
}
function reviewChanged(event){
  if(event.target.id==='teacher-comment')updateStudentNote();
  if(event.target.id.startsWith('score-'))scoreWarning(event.target);
  if(event.target.id==='teacher-comment'&&!confirmed&&$('report-state').textContent==='已修改 · 待确认')return;
  const wasConfirmed=confirmed;
  confirmed=false;
  report.approved=false;
  delete report.approvedAt;
  $('report-state').textContent='已修改 · 待确认';
  if(wasConfirmed||event.target.id!=='teacher-comment')refreshRubric();
}
function editField(id){
  setReviewPane('review');
  $('report').querySelector('.teacher').open=true;
  $(id).focus();
}
$('report').addEventListener('keydown',event=>{
  if(event.key!=='Enter'||event.isComposing||event.repeat||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  const match=/^score-([0-4])$/.exec(event.target.id);
  if(!match)return;
  event.preventDefault();
  const index=Number(match[1]);
  if(event.target.value===''||!event.target.validity.valid){
    scoreWarning(event.target,true);
    return;
  }
  editField(index===dimensions.length-1?'teacher-comment':'score-'+(index+1));
});
document.addEventListener('keydown',event=>{
  if(reader.open || revision.open || preview.open || !report || $('work-view').hidden || event.isComposing || !event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !/^Digit[1-5]$/.test(event.code))return;
  event.preventDefault();
  editField('score-'+(Number(event.code.slice(-1))-1));
});
function currentReview(allowIncomplete=false){
  if(confirmed)return {...report};
  const scores=readRubric();
  const invalid=scores.findIndex((score,i)=>score===null && (!allowIncomplete || !$('score-'+i).validity.valid));
  if(invalid!==-1){
    scoreWarning($('score-'+invalid),true);
    editField('score-'+invalid);
    return null;
  }
  const draft={...report,scores,comment:$('teacher-comment').value,approved:false};
  if(scores.includes(null)){
    draft.scores=null;
    draft.draftScores=scores;
  }
  return draft;
}
function approveReport(){
  if(!report)return;
  if(confirmed){toast('本次评阅已确认。修改内容后可重新评阅。');return;}
  const draft=currentReview();
  if(!draft)return;
  const scores=draft.scores, comment=draft.comment.trim();
  const baseline=report.mode==='synthetic-example'?samples[current].scores:null;
  if((!baseline||scores.some((v,i)=>v!==baseline[i]))&&!comment){editField('teacher-comment');toast('修改或填写评分时，请写明教师判断依据。');return;}
  draftChanged=true;
  report={...report,scores,comment,approved:true,approvedAt:new Date().toISOString()};confirmed=true;$('report-state').textContent='已确认';
  refreshRubric();
  if($('allow-reuse').checked){
    if(report.mode!=='synthetic-example'){toast('自己输入的作文不能提交为教学案例；评阅已确认。');return;}
    if(!candidates.some(c=>c.text===report.text&&c.rubric===report.rubric)){candidates.push({...report});if(candidates.length>10)candidates.shift();renderKnowledge();}
    toast('已确认，并提交为待审核的教学案例。');
  }else toast('已确认，可以导出报告。');
}
function downloadReport(){
  if(!report)return;
  const draft=currentReview(true);
  if(!draft)return;
  const disclaimer=confirmed?'教师已确认本次评阅。':'评阅草稿，尚未确认。';
  downloadJson({...draft,disclaimer,exportedAt:new Date().toISOString()},confirmed?'inkwise-demo-report.json':'inkwise-draft.json');
  if(!confirmed)toast('草稿已导出。下次点“打开评阅文件”继续批改。');
}
const revision=$('revision'), secondDraft=$('revision-text');
let allChanges=[], differences=[], position=0;
let chosenKind='all';
const kindLabels={all:'全部',add:'新增',rewrite:'改写',remove:'删除'};
function showKinds(items){
  chosenKind='all';
  $('revision-kinds').hidden=!items.length;
  if(!items.length)return;
  const count={all:items.length,add:0,rewrite:0,remove:0};
  for(const item of items)count[kindOf(item)]++;
  $('review-meter').max=items.length;
  $('review-meter').value=0;
  for(const [kind,label] of Object.entries(kindLabels)){
    const button=$('kind-'+kind);
    button.textContent=label+' '+count[kind];
    button.disabled=!count[kind];
    button.setAttribute('aria-pressed',String(kind===chosenKind));
    button.onclick=()=>{
      $('kind-'+chosenKind).setAttribute('aria-pressed','false');
      chosenKind=kind;
      button.setAttribute('aria-pressed','true');
      filterChanges();
    };
  }
}

const kindOf = change => !change.from ? 'add' : !change.to ? 'remove' : 'rewrite';
const changeSearch=$('change-search');
const exportChanges=$('export-changes');
const changeNames={add:'新增',remove:'删除',rewrite:'改写'};
// Object identity keeps repeated sentences distinct. Nothing is saved with the grade.
const seenChanges=new Set();
const returns=new Map(), resolved=new Set();
const returnNote=$('return-note');
returnNote.oninput=()=>{
  const item=differences[position];
  if(returns.has(item))returns.set(item,returnNote.value);
};
function renderReturns(){
  const item=differences[position];
  const picked=returns.has(item);
  $('return-strip').hidden=!item&&!returns.size;
  $('return-flag').hidden=!item;
  $('return-flag').setAttribute('aria-pressed',String(picked));
  $('return-flag').textContent=picked?'✓ 移出返修单':'＋ 加入返修单';
  const pending=returns.size-resolved.size;
  $('return-done').hidden=!picked;
  $('return-done').setAttribute('aria-pressed',String(resolved.has(item)));
  $('return-done').textContent=resolved.has(item)?'撤销通过':'复核通过';
  for(const id of ['return-next','return-open']){
    $(id).hidden=!returns.size;
    $(id).disabled=!pending;
  }
  $('return-next').disabled=!pending||(pending===1&&picked&&!resolved.has(item));
  $('return-count').textContent=returns.size?'全篇已选 '+returns.size+' 处 · 已通过 '+resolved.size+' · 待复核 '+pending:'只挑出还需修改的句子';
  $('return-download').disabled=!returns.size;
  $('return-note-label').hidden=!picked;
  returnNote.value=returns.get(item)??'';
}
$('return-flag').onclick=()=>{
  const item=differences[position];
  if(!item)return;
  if(returns.get(item)?.trim()&&!window.confirm('移出这处改动并删除对应的老师建议？'))return;
  resolved.delete(item);
  if(!returns.delete(item))returns.set(item,'');
  renderReturns();
};
$('return-done').onclick=()=>{
  const item=differences[position];
  if(!returns.has(item))return;
  if(!resolved.delete(item))resolved.add(item);
  renderReturns();
};
$('return-next').onclick=()=>{
  const start=allChanges.indexOf(differences[position]);
  for(let step=1;step<=allChanges.length;step++){
    const index=(start+step)%allChanges.length;
    const item=allChanges[index];
    if(!returns.has(item)||resolved.has(item))continue;
    changeSearch.value='';
    unreadOnly=false;
    onlyUnread.setAttribute('aria-pressed','false');
    onlyUnread.textContent='只看未看';
    $('kind-'+chosenKind).setAttribute('aria-pressed','false');
    chosenKind='all';
    $('kind-all').setAttribute('aria-pressed','true');
    filterChanges(index);
    $('return-done').focus();
    return;
  }
};
function downloadReturns(openOnly){
  const selected=openOnly?new Map([...returns].filter(([item])=>!resolved.has(item))):returns;
  if(!selected.size)return;
  const text=revisionSheet($('essay-title').value,allChanges,selected,resolved);
  downloadFile(new Blob(['\uFEFF',text],{type:'text/plain;charset=utf-8'}),openOnly?'inkwise-pending.txt':'inkwise-revise.txt');
}
$('return-download').onclick=()=>downloadReturns(false);
$('return-open').onclick=()=>downloadReturns(true);
let unreadCount=0;
let unreadOnly=false;
const onlyUnread=$('only-unread');
onlyUnread.addEventListener('click',()=>{
  unreadOnly=!unreadOnly;
  onlyUnread.setAttribute('aria-pressed',String(unreadOnly));
  onlyUnread.textContent=unreadOnly?'显示全部':'只看未看';
  filterChanges();
});
function emptyReading(){
  $('review-meter').value=seenChanges.size;
  $('reading-progress').hidden=!unreadOnly;
  $('mark-read').hidden=true;
  $('next-unread').hidden=true;
  $('reading-status').textContent=seenChanges.size===allChanges.length?'本次已全部看完':'当前筛选没有未看项';
}
function updateReading(){
  $('review-meter').value=seenChanges.size;
  const item=differences[position];
  $('reading-progress').hidden=!item;
  if(!item)return;
  $('mark-read').hidden=false;
  $('next-unread').hidden=false;
  const seen=seenChanges.has(item);
  $('reading-status').textContent='本次已看 '+seenChanges.size+' / '+allChanges.length+
    (differences.length===allChanges.length?'':' · 筛选内剩 '+unreadCount+' 处');
  $('mark-read').setAttribute('aria-pressed',String(seen));
  $('mark-read').textContent=seen?'撤销已看':'标为已看';
  $('next-unread').disabled=unreadCount<=(seen?0:1);
}
$('mark-read').addEventListener('click',()=>{
  const item=differences[position];
  if(!item)return;
  if(seenChanges.delete(item))unreadCount++;
  else {seenChanges.add(item);unreadCount--;}
  if(unreadOnly){
    const nextIndex=position;
    filterChanges(nextIndex);
    if(!unreadCount)onlyUnread.focus();
    return;
  }
  updateReading();
});
$('next-unread').addEventListener('click',()=>{
  for(let step=1;step<differences.length;step++){
    const target=(position+step)%differences.length;
    if(!seenChanges.has(differences[target])){
      showChange(target);
      if($('next-unread').disabled)$('mark-read').focus();
      break;
    }
  }
});
function editRevision(visible){
  const toggle=$('draft-toggle');
  $('draft-editor').hidden=!visible;
  toggle.hidden=!allChanges.length;
  toggle.setAttribute('aria-expanded',String(visible));
  toggle.textContent=visible?'收起修改稿':'编辑修改稿 · '+codePointLength(secondDraft.value)+' 字符';
}
$('draft-toggle').onclick=()=>{
  editRevision($('draft-editor').hidden);
  if(!$('draft-editor').hidden)secondDraft.focus();
};
function clearChanges(message=''){
  unreadOnly=false;
  onlyUnread.setAttribute('aria-pressed','false');
  onlyUnread.textContent='只看未看';
  seenChanges.clear();
  returns.clear();
  resolved.clear();
  returnNote.value='';
  $('return-strip').hidden=true;
  $('reading-progress').hidden=true;
  allChanges=[];
  editRevision(true);
  changeSearch.hidden=true;
  changeSearch.value='';
  showKinds([]);
  $('change-picker').replaceChildren();$('change-picker').hidden=true;
  $('jump-control').hidden=true;
  $('jump-change').value='';
  differences=[];
  exportChanges.hidden=true;
  position=0;
  $('revision-result').textContent=message;
  for(const id of ['revision-back','revision-forward','passages','find-sentence','find-revision'])$(id).hidden=true;
  for(const id of ['first-draft','next-draft'])$(id).replaceChildren();
}
function resetRevision(){
  secondDraft.value='';
  $('save-revision').disabled=true;
  clearChanges();
}
$('compare-revision').onclick=()=>{
  if(!$('essay').value.trim()){
    setReviewPane('paper');
    toast('请先填入作文原文。');
    $('essay').focus();
    return;
  }
  $('revision-example').hidden=$('essay').value!==samples.zh.text;
  revision.showModal();
  if(!secondDraft.value)secondDraft.focus();
};
$('close-revision').onclick=()=>revision.close();
$('clear-revision').onclick=()=>{
  const question=seenChanges.size||returns.size?'清空修改稿、已看标记和返修建议？清空后无法恢复。':'清空修改稿？清空后无法恢复。';
  if(secondDraft.value&&!window.confirm(question))return;
  resetRevision();
  secondDraft.focus();
};
secondDraft.oninput=()=>{
  $('save-revision').disabled=!secondDraft.value.trim();
  clearChanges();
};
$('start-revision').onclick=()=>{
  if(secondDraft.value&&!window.confirm('用原稿替换当前修改稿并清空已看和返修标记？'))return;
  secondDraft.value=$('essay').value;
  secondDraft.oninput();
  secondDraft.focus();
  secondDraft.setSelectionRange(0,0);
};
$('save-revision').onclick=()=>{
  if(!secondDraft.value.trim())return;
  downloadFile(new Blob(['\uFEFF',secondDraft.value],{type:'text/plain;charset=utf-8'}),'inkwise-revision.txt');
};
function showChange(index){
  const change=differences[index];
  if(!change)return;
  position=index;
  updateReading();
  renderReturns();
  $('change-picker').value=String(index);
  $('jump-change').value=String(index+1);
  $('revision-result').textContent='第 '+(position+1)+' 处改动，共 '+differences.length+' 处';
  for(const id of ['revision-back','revision-forward','passages','find-sentence','find-revision'])$(id).hidden=false;
  const active=document.activeElement;
  const back=$('revision-back'),forward=$('revision-forward');
  back.hidden=forward.hidden=differences.length===1;
  back.disabled=index===0;
  forward.disabled=index===differences.length-1;
  // Disabling the focused arrow may otherwise send the next F7 outside the dialog.
  if((active===back||active===forward)&&active.disabled){
    (back.disabled ? forward.disabled ? $('find-sentence') : forward : back).focus({preventScroll:true});
  }
  for(const [id,part,placeholder] of [['first-draft',change.from,'〔此处新增〕'],['next-draft',change.to,'〔已删除〕']]){
    const node=$(id);
    node.replaceChildren(change.prefix,el('mark',part||placeholder),change.suffix);
    node.scrollTop=0;
    const mark=node.querySelector('mark');
    if(mark.getBoundingClientRect().top>node.getBoundingClientRect().bottom-32)
      node.scrollTop=mark.getBoundingClientRect().top-node.getBoundingClientRect().top-32;
  }
  // Keep search in view while typing. Navigation should reveal both marked passages.
  if(active!==changeSearch){
    const passages=$('passages').getBoundingClientRect();
    const panel=revision.getBoundingClientRect();
    if(passages.bottom>panel.bottom||passages.top<panel.top)
      revision.scrollTop+=passages.bottom-panel.bottom+16;
  }
}
function compareDrafts(){
  $('save-revision').disabled=!secondDraft.value.trim();
  const text=secondDraft.value, original=$('essay').value;
  if(!text.trim())return clearChanges('请先粘贴修改稿。');
  if(codePointLength(text)>15000 || codePointLength(original)>15000)return clearChanges('每篇最多 15,000 字符，请精简后再对照。');
  if(allChanges.length){filterChanges();return;}
  allChanges=revisionChanges(original,text);
  if(!allChanges.length)return clearChanges('两稿文字相同。');
  showKinds(allChanges);
  editRevision(false);
  revision.scrollTop=0;
  $('draft-toggle').focus({preventScroll:true});
  changeSearch.hidden=false;
  changeSearch.value='';
  filterChanges();
}
changeSearch.oninput=filterChanges;
function filterChanges(preferred){
  const current=differences[position];
  const query=changeSearch.value.toLowerCase();
  differences=allChanges.filter(item=>
    (chosenKind==='all'||kindOf(item)===chosenKind) &&
    (!query||item.from.toLowerCase().includes(query)||item.to.toLowerCase().includes(query)));
  if(unreadOnly)differences=differences.filter(item=>!seenChanges.has(item));
  exportChanges.hidden=!differences.length;
  exportChanges.textContent='下载当前清单（'+differences.length+' 处）';
  unreadCount=differences.length;
  for(const item of differences)if(seenChanges.has(item))unreadCount--;
  if(!differences.length){emptyReading();renderReturns();}
  const picker=$('change-picker');
  const longList=differences.length>80;
  $('jump-control').hidden=!longList;
  $('jump-change').max=String(differences.length);
  picker.replaceChildren(...(longList?[]:differences).map(({from,to},index)=>{
    const label=!from?'新增':!to?'删去':'改写';
    const preview=Array.from((to||from).trim()).slice(0,20).join('');
    const option=el('option',(index+1)+' · '+label+' '+(preview||'空白字符'));
    option.value=String(index);return option;
  }));
  picker.hidden=longList||differences.length<2;
  if(!differences.length){
    position=0;
    $('jump-change').value='';
    $('revision-result').textContent=unreadOnly?'可切回「显示全部」核对已看内容':'没找到匹配的改动';
    for(const id of ['revision-back','revision-forward','passages','find-sentence','find-revision'])$(id).hidden=true;
    for(const id of ['first-draft','next-draft'])$(id).replaceChildren();
    return;
  }
  showChange(Number.isInteger(preferred) && preferred<differences.length ? preferred : Math.max(0,differences.indexOf(current)));
}
exportChanges.onclick=()=>{
  if(!differences.length)return;
  const lines=['两稿改动清单 · 已选 '+differences.length+' / '+allChanges.length+' 处'];
  differences.forEach((item,i)=>{
    lines.push('',(i+1)+'. '+changeNames[kindOf(item)]+' · '+(seenChanges.has(item)?'已看':'未看'));
    if(item.from)lines.push('原文　'+item.from);
    if(item.to)lines.push('修改稿　'+item.to);
  });
  downloadFile(new Blob(['\uFEFF',lines.join('\r\n')],{type:'text/plain;charset=utf-8'}),'inkwise-changes.txt');
};
$('run-comparison').onclick=compareDrafts;
$('go-change').onclick=()=>{
  const field=$('jump-change'), n=field.valueAsNumber;
  if(!Number.isInteger(n)||n<1||n>differences.length){
    $('revision-result').textContent='请输入 1 到 '+differences.length+' 之间的整数';
    field.focus();field.select();return;
  }
  showChange(n-1);
};
revision.addEventListener('keydown',event=>{
  if(event.isComposing||!differences.length||event.ctrlKey||event.metaKey||event.altKey)return;
  if(event.key==='Enter'&&event.target===$('jump-change')){event.preventDefault();$('go-change').click();}
  if(event.key==='F7'){event.preventDefault();showChange(position+(event.shiftKey?-1:1));}
});
$('revision-example').onclick=()=>{
  if(secondDraft.value&&!window.confirm('用示例替换对照框中的修改稿？'))return;
  clearChanges();
  secondDraft.value=samples.zh.text.replace('叶尖已经发黄','叶尖卷成了淡黄的小钩子').replace('过了几天，叶子又抬起了头','星期一早读时，最底下那片叶子碰到了我的手背');
  compareDrafts();
};
$('change-picker').onchange=()=>showChange(Number($('change-picker').value));
$('revision-back').onclick=()=>showChange(position-1);
$('revision-forward').onclick=()=>showChange(position+1);
$('find-sentence').onclick=()=>{
  const {start,end}=differences[position];
  revision.close();
  locateDraft($('essay'),start,end);
};
$('find-revision').onclick=()=>{
  const {targetStart,targetEnd}=differences[position];
  editRevision(true);
  locateDraft(secondDraft,targetStart,targetEnd);
};
function locateDraft(essay,start,end){
  essay.focus();
  essay.setSelectionRange(start,end);
  // Measure line wrapping in an off-screen copy without editing the original.
  const copy=essay.cloneNode(false);
  copy.removeAttribute('id');
  copy.removeAttribute('name');
  copy.className='measure-draft';
  if(essay===secondDraft){
    copy.id='measure-revision';
    copy.style.width=essay.getBoundingClientRect().width+'px';
  }
  copy.tabIndex=-1;
  copy.setAttribute('aria-hidden','true');
  copy.value=essay.value.slice(0,start)+'\u200b';
  essay.after(copy);
  essay.scrollTop=Math.max(0,copy.scrollHeight-essay.clientHeight/2);
  copy.remove();
}
const preview=$('review-preview');
let pendingReview=null;
function showReviewPreview(parsed){
    const {review,scores}=parsed;
    $('preview-title').textContent=review.title;
    $('preview-meta').textContent=review.stats.length+' 字符 · 已填 '+scores.filter(v=>v!==null).length+' / '+scores.length+' 项'+(review.comment?' · 有评语':'');
    $('preview-essay').textContent=review.text;
    pendingReview=parsed;
    preview.showModal();
    $('preview-essay').scrollTop=0;
}
const checkpointKey='inkwise.tab-review.v1';
function showCheckpoint(available){
  $('recover-review').hidden=$('forget-review').hidden=!available;
}
try { showCheckpoint(!!sessionStorage.getItem(checkpointKey)); } catch { showCheckpoint(false); }
$('stash-review').onclick=async()=>{
  const draft=report && currentReview(true);
  if(!draft)return;
  try {
    const raw=JSON.stringify(draft);
    await readReviewFile(new Blob([raw]));
    if(!confirm('在本标签页暂存这份原文、评分和评语？会替换上次暂存，不包含图片和修改稿。'))return;
    sessionStorage.setItem(checkpointKey,raw);
    showCheckpoint(true);
    toast('已暂存。刷新后可预览并继续批改。');
  } catch { toast('暂存失败，请导出评阅文件。'); }
};
$('recover-review').onclick=async()=>{
  try {
    const raw=sessionStorage.getItem(checkpointKey);
    if(!raw || raw.length>262144)throw Error();
    showReviewPreview(await readReviewFile(new Blob([raw])));
  } catch { toast('无法读取暂存稿，当前评阅未改动。'); }
};
$('forget-review').onclick=()=>{
  if(!confirm('清除本标签页暂存的评阅？当前编辑将保留。'))return;
  try {sessionStorage.removeItem(checkpointKey);showCheckpoint(false);}
  catch {toast('清除失败，请检查存储权限。');}
};
$('open-review').onclick=()=>$('review-file').click();
$('review-file').addEventListener('change',async event=>{
  const file=event.target.files[0];
  event.target.value='';
  if(!file||$('open-review').disabled)return;
  $('open-review').disabled=true;
  $('file-error').textContent='';
  try {
    const parsed=await readReviewFile(file);
    if($('work-view').hidden)return;
    showReviewPreview(parsed);
  } catch(error) {
    $('file-error').textContent=error.message+' 当前内容已保留。';
  } finally {
    $('open-review').disabled=false;
  }
});
$('cancel-review').onclick=()=>preview.close();
preview.addEventListener('close',()=>{
  pendingReview=null;
  for(const id of ['preview-title','preview-meta','preview-essay'])$(id).textContent='';
});
$('resume-review').onclick=()=>{
  if(!pendingReview)return;
  const {key,review,scores}=pendingReview;
  preview.close();
  current=key;
  $('sample').value=key;
  $('policy').value=review.policy;
  $('essay-title').value=review.title;
  $('essay').value=review.text;
  $('text-confirmed').checked=true;
  clearImage();
  updateCount();
  report=review;
  confirmed=false;
  draftChanged=true;
  $('input-error').textContent='';
  $('report-state').textContent='草稿 · 待确认';
  renderReport(scores);
  continueReview();
};
function downloadStudentCopy(){
  if(!confirmed||!report?.approved||!report.scores)return;
  const lines=[report.title,report.mode==='synthetic-example'?'示例作文评阅':'作文评阅','',
    ...dimensions.map((label,i)=>label+'　'+report.scores[i]+' / '+report.weights[i]),
    '总分　'+report.scores.reduce((sum,n)=>sum+n,0)+' / 100'];
  for(const {quote,body} of report.margins || []){
    if(body.trim())lines.push('','「'+quote+'」',body);
  }
  if(report.comment)lines.push('','教师评语',report.comment);
  downloadFile(new Blob(['\uFEFF',lines.join('\r\n')],{type:'text/plain;charset=utf-8'}),'inkwise-student.txt');
}
function downloadJson(data,name){
  downloadFile(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),name);
}
function downloadFile(blob,name){
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');a.href=url;a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function renderKnowledge(){const root=$('rules-list');root.replaceChildren();for(const rule of rules){const card=el('article',undefined,'rule-item');card.append(el('h3',rule.title),el('p',rule.text));root.append(card);}
  $('candidate-count').textContent=`${candidates.length} 条`;$('candidates').replaceChildren();if(!candidates.length)$('candidates').append(el('div','还没有待审核的案例。\n确认评阅时勾选“提交为教学案例”，它会出现在这里。','empty'));
  candidates.forEach((c,index)=>{const card=el('article',undefined,'rule-item'),remove=el('button','撤回','button secondary');card.append(el('h3',c.title),el('p',`教师确认 ${c.scores.reduce((a,b)=>a+b,0)} 分 · 等待教研复核`),el('small','刷新页面后清空。'));remove.addEventListener('click',()=>{candidates.splice(index,1);renderKnowledge();toast('已撤回。');});card.append(remove);$('candidates').append(card);});
}
function clearImage(){if(imageUrl)URL.revokeObjectURL(imageUrl);imageUrl=null;$('image-preview').removeAttribute('src');$('image-preview').hidden=true;$('clear-image').hidden=true;$('image-input').value='';}
$('image-input').addEventListener('change',()=>{const file=$('image-input').files[0];if(!file)return;if(!['image/png','image/jpeg'].includes(file.type)||file.size>10*1024*1024){clearImage();toast('请选择不超过 10 MB 的 PNG 或 JPEG 图片。');return;}if(imageUrl)URL.revokeObjectURL(imageUrl);imageUrl=URL.createObjectURL(file);$('image-preview').src=imageUrl;$('image-preview').hidden=false;$('clear-image').hidden=false;$('text-confirmed').checked=false;invalidate();toast('图片只在本机显示。请对照图片录入并核对原文。');});
$('clear-image').addEventListener('click',clearImage);$('image-preview').addEventListener('error',()=>{clearImage();toast('无法打开图片，请换一张有效图片。');});
$('report').addEventListener('input',()=>{draftChanged=true;});
$('sample').addEventListener('change',()=>{
  if((draftChanged||imageUrl||secondDraft.value)&&!window.confirm('切换作文会清空修改稿并放弃当前编辑，继续吗？')){
    $('sample').value=report?.mode==='synthetic-example'?current:'';
    return;
  }
  current=$('sample').value;
  loadSample();
});$('essay').addEventListener('input',()=>{$('text-confirmed').checked=false;invalidate();updateCount({editing:true});});$('essay-title').addEventListener('input',invalidate);$('policy').addEventListener('change',()=>{$('rubric-label').textContent='请确认评分标准';invalidate();});$('text-confirmed').addEventListener('change',()=>{if(!$('text-confirmed').checked)invalidate();});$('grade').addEventListener('click',()=>makeReport());
$('reset').addEventListener('click',()=>{if((draftChanged||imageUrl||candidates.length||secondDraft.value)&&!window.confirm('清空修改稿并重置当前编辑和待审核案例？已保存的报告会保留。'))return;current='zh';$('sample').value='zh';candidates=[];loadSample();renderKnowledge();toast('已重置。已保存的报告还在。');});
const viewButtons=document.querySelectorAll('[data-view]');
viewButtons.forEach(button=>button.addEventListener('click',()=>{
  const view=$(button.getAttribute('aria-controls'));
  document.querySelectorAll('.view').forEach(node=>node.hidden=node!==view);
  viewButtons.forEach(node=>{
    node.classList.toggle('active',node===button);
    if(node===button)node.setAttribute('aria-current','page');
    else node.removeAttribute('aria-current');
  });
  view.querySelector('h1').focus();
}));
document.addEventListener('keydown',e=>{if(reader.open||revision.open||preview.open||e.isComposing||e.repeat||!(e.metaKey||e.ctrlKey)||e.key!=='Enter'||$('work-view').hidden)return;
  e.preventDefault();
  if(report&&$('report').contains(e.target)){approveReport();return;}
  if(report&&draftChanged){continueReview();return;}
  makeReport();});
window.addEventListener('pagehide',()=>{clearImage();clearTimeout(toastTimer);});loadSample();renderKnowledge();

let demoHistory=[],historyInvalid=false;
try{demoHistory=parseHistory(sessionStorage.getItem(HISTORY_KEY));}catch(error){historyInvalid=true;$('demo-history-state').textContent=error.message;}
function renderDemoHistory(){
 $('demo-history-list').replaceChildren();
 for(const item of demoHistory){const row=el('article',undefined,'history-row'),open=el('button','打开报告','button secondary'),download=el('button','导出 JSON','button secondary');row.append(el('strong',item.report.title),el('span',`${item.report.scores?item.report.scores.reduce((a,b)=>a+b,0)+' 分':'待评定'} · ${item.report.approved?'已确认':'待复核'} · ${new Date(item.savedAt).toLocaleString('zh-CN')}`));
 open.addEventListener('click',()=>{if(!window.confirm('载入这份已保存报告？修改稿和未保存的编辑将被替换。'))return;const match=Object.entries(samples).find(([,s])=>s.text===item.report.text);draftChanged=false;current=match[0];$('sample').value=current;$('essay-title').value=item.report.title;$('essay').value=item.report.text;$('policy').value=item.report.policy;$('text-confirmed').checked=true;clearImage();updateCount();report=structuredClone(item.report);confirmed=report.approved;renderReport();$('report-state').textContent='已载入保存的报告 · '+(confirmed?'当时已确认':'待教师确认');setReviewPane('review',true);});
 download.addEventListener('click',()=>downloadJson(item,item.report.approved?'inkwise-saved-report.json':'inkwise-saved-draft.json'));row.append(open,download);$('demo-history-list').append(row);}
 if(!demoHistory.length&&!historyInvalid)$('demo-history-state').textContent='还没有保存示例。';
 $('save-demo-report').disabled=historyInvalid;
}
$('save-demo-report').addEventListener('click',()=>{try{
 if(!report||report.mode!=='synthetic-example')throw Error('只能保存示例作文的报告。自己输入的作文请直接导出。');
 const copy=currentReview();
 if(!copy){
   $('demo-history-state').textContent='报告未保存。请先修正标出的分数，再保存报告。';
   return;
 }
 const latestHistory=parseHistory(sessionStorage.getItem(HISTORY_KEY));
 const next=[{id:newId(),savedAt:new Date().toISOString(),report:copy},...latestHistory].slice(0,10),raw=JSON.stringify({version:1,items:next});parseHistory(raw);sessionStorage.setItem(HISTORY_KEY,raw);demoHistory=next;draftChanged=false;renderDemoHistory();$('demo-history-state').textContent='已保存。关闭标签页前可以导出。';
 }catch(error){$('demo-history-state').textContent=error.message;}});
$('clear-demo-history').addEventListener('click',()=>{if(!window.confirm('清除已保存的报告？'))return;try{sessionStorage.removeItem(HISTORY_KEY);demoHistory=[];historyInvalid=false;renderDemoHistory();}catch{$('demo-history-state').textContent='清除失败，请检查浏览器存储权限。';}});
renderDemoHistory();

// randomUUID needs a secure context; a static server on a LAN address still has getRandomValues.
function newId(){if(typeof crypto.randomUUID==='function')return crypto.randomUUID();const b=crypto.getRandomValues(new Uint8Array(16));b[6]=(b[6]&0x0f)|0x40;b[8]=(b[8]&0x3f)|0x80;const h=[...b].map(x=>x.toString(16).padStart(2,'0')).join('');return `${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20)}`;}
// Appearance follows the system until chosen here. Only that choice is kept in local storage.
const THEME_KEY='inkwise.demo.theme';
function storedTheme(){try{const value=localStorage.getItem(THEME_KEY);return value==='light'||value==='dark'?value:null;}catch{return null;}}
function effectiveTheme(){return storedTheme()??(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');}
function paintTheme(theme,explicit){if(explicit)document.documentElement.dataset.theme=theme;$('theme-toggle').setAttribute('aria-label',theme==='dark'?'切换到浅色外观':'切换到深色外观');}
$('theme-toggle').addEventListener('click',()=>{const next=effectiveTheme()==='dark'?'light':'dark';try{localStorage.setItem(THEME_KEY,next);}catch{}paintTheme(next,true);});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>paintTheme(effectiveTheme(),storedTheme()!==null));
paintTheme(effectiveTheme(),storedTheme()!==null);

if(new URLSearchParams(location.search).get('case')==='revision' &&
   $('essay').value===samples.zh.text&&!secondDraft.value){
  $('compare-revision').click();
  $('revision-example').click();
}
