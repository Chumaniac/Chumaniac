const civil=document.getElementById('civil');
  const copy=document.getElementById('copy-date');
  const hint=document.getElementById('hint');
  const manualCopy=document.getElementById('copy-fallback');
  const instruction=hint.textContent;
  const lunar=document.getElementById('lunar');
  const year=document.getElementById('year');
  const choices=document.querySelectorAll('[data-date]');
  let formatter;
  function calendarEntry(date){
    const examples={'2024-02-10':['甲辰','正月初一'],'2023-03-22':['癸卯','闰二月初一']};
    if(Object.hasOwn(examples,date))return examples[date];
    const calendar=formatter??=new Intl.DateTimeFormat('zh-CN-u-ca-chinese',{
      timeZone:'Asia/Hong_Kong',year:'numeric',month:'long',day:'numeric'
    });
    if(calendar.resolvedOptions().calendar!=='chinese')return null;
    const parts=Object.fromEntries(calendar.formatToParts(new Date(date+'T12:00:00+08:00')).map(p=>[p.type,p.value]));
    const day=Number(parts.day);
    // relatedYear follows the lunar new year, unlike the civil year in January.
    const yearNumber=Number(parts.relatedYear);
    let cycle=parts.yearName;
    if(!cycle && Number.isInteger(yearNumber) && yearNumber>=1900 && yearNumber<=2100){
      cycle='甲乙丙丁戊己庚辛壬癸'[(yearNumber-4)%10]+'子丑寅卯辰巳午未申酉戌亥'[(yearNumber-4)%12];
    }
    if(!cycle||!parts.month||!Number.isInteger(day)||day<1||day>30)return null;
    const dayName=day===10?'初十':day===20?'二十':day===30?'三十':
      ['初','十','廿'][Math.floor(day/10)]+'〇一二三四五六七八九'[day%10];
    return [cycle,parts.month+dayName];
  }
  const currentDate=()=>new Date(Date.now()+8*3600000).toISOString().slice(0,10);
  civil.value=currentDate();
  document.getElementById('today').onclick=()=>{civil.value=currentDate();updateCalendar();};
  const days=document.getElementById('month-days');
  const previous=document.getElementById('back-month'),next=document.getElementById('forward-month');
  let desiredDay;
  function monthShift(date,delta,preferredDay){
    const [y,m,d]=date.split('-').map(Number);
    const last=new Date(Date.UTC(y,m+delta,0)).getUTCDate();
    return new Date(Date.UTC(y,m-1+delta,Math.min(preferredDay ?? d,last))).toISOString().slice(0,10);
  }
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const pin = document.getElementById('pin-day');
  const distance = document.getElementById('day-distance');
  const backToStart = document.getElementById('go-start');
  const swap = document.getElementById('swap-days');
  const rangeKey = 'ordarc.calendar.range.v1';
  let startDay = '';
  const eventScope=document.getElementById('event-scope');
  eventScope.addEventListener('change', saveRange);
  const offsetNote=document.getElementById('offset-note');
  const offsetInput=document.getElementById('day-offset');
  document.getElementById('offset-form').onsubmit=event=>{
    event.preventDefault();
    const base=startDay||civil.value;
    const count=offsetInput.valueAsNumber;
    if(!validDay(base)){offsetNote.textContent='请先选择有效的公历日期。';civil.focus();return;}
    if(!Number.isInteger(count)||count<1||count>73048){
      offsetNote.textContent='请输入 1 到 73048 之间的整数。';
      offsetInput.focus();return;
    }
    const direction=Number(document.getElementById('offset-direction').value);
    const day=new Date(Date.parse(base)+direction*count*86400000).toISOString().slice(0,10);
    if(!validDay(day)){offsetNote.textContent='结果超出 1901 至 2100 年，请减少天数或换个方向。';return;}
    startDay=base;
    civil.value=day;
    updateCalendar();
    offsetNote.textContent=base+(direction===1?' 往后 ':' 往前 ')+count+' 天是 '+day+'。';
  };
  function validDay(value) {
    return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      value >= civil.min && value <= civil.max && Number.isFinite(Date.parse(value)) &&
      new Date(value).toISOString().slice(0,10) === value;
  }
  try {
    const stored = sessionStorage.getItem(rangeKey);
    if (stored && stored.length < 64) {
      const pair = JSON.parse(stored);
      // Older sessions saved only the two endpoints and exported one day by default.
      if (Array.isArray(pair) && (pair.length === 2 || (pair.length === 3 && pair[2] === 'range')) &&
          validDay(pair[0]) && validDay(pair[1])) {
        [startDay,civil.value] = pair;
        if (pair[2] === 'range') eventScope.value = 'range';
      }
    }
  } catch {} // Storage may be disabled for local files.
  function saveRange() {
    try {
      if (!startDay) sessionStorage.removeItem(rangeKey);
      else if (validDay(civil.value)) {
        const selection = [startDay,civil.value];
        if (eventScope.value === 'range' && startDay !== civil.value) selection.push('range');
        sessionStorage.setItem(rangeKey,JSON.stringify(selection));
      }
    } catch {}
  }
  const rangeMoves=document.querySelectorAll('[data-range-shift]');
  function adjacentRange(start,end,direction) {
    const shift=(Math.abs(Date.parse(end)-Date.parse(start))+86400000)*direction;
    return [start,end].map(value=>new Date(Date.parse(value)+shift).toISOString().slice(0,10));
  }
  for(const button of rangeMoves) button.onclick=()=>{
    if(!validDay(startDay)||!validDay(civil.value)||startDay===civil.value)return;
    const values=adjacentRange(startDay,civil.value,Number(button.dataset.rangeShift));
    if(!values.every(validDay))return;
    [startDay,civil.value]=values;
    updateCalendar();
  };
  swap.onclick = () => {
    [startDay,civil.value] = [civil.value,startDay];
    updateCalendar();
  };
  pin.onclick = () => {
    startDay = startDay ? '' : civil.value;
    saveRange();
    showMonth();
  };
  backToStart.onclick = () => {
    civil.value = startDay;
    updateCalendar();
    days.querySelector('[aria-pressed=true]')?.focus();
  };
  // iCalendar folds content lines at 75 UTF-8 bytes, counting the continuation space.
  function calendarSummary(title){
    const escaped=title.replace(/[\x00-\x1f\x7f]/g,' ').replace(/[\\,;]/g,'\\$&');
    const encoder=new TextEncoder();
    let result='SUMMARY:', bytes=result.length;
    for(const char of escaped){
      const size=encoder.encode(char).length;
      if(bytes+size>75){
        result+='\r\n ';
        bytes=1;
      }
      result+=char;
      bytes+=size;
    }
    return result;
  }
  const saveCalendar=document.getElementById('save-calendar');
  saveCalendar.onclick=()=>{
    if(!validDay(civil.value))return;
    const range=eventScope.value==='range' && validDay(startDay) && startDay!==civil.value;
    const [first,last]=[range?startDay:civil.value,civil.value].sort();
    // All-day events use civil dates. The end date is exclusive in iCalendar.
    const compact=date=>date.replaceAll('-','');
    const next=new Date(Date.parse(last)+86400000).toISOString().slice(0,10);
    const stamp=new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
    const title=document.getElementById('event-title').value.trim();
    const id=title ? Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
      : compact(first)+'-'+compact(last);
    const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Ordarc//Calendar//ZH',
      'BEGIN:VEVENT','UID:ordarc-'+id+'@chumanic.com',
      'DTSTAMP:'+stamp,'DTSTART;VALUE=DATE:'+compact(first),'DTEND;VALUE=DATE:'+compact(next),
      calendarSummary(title||'Ordarc '+first+(range?' 至 '+last:'')),'END:VEVENT','END:VCALENDAR',''];
    const file=new Blob([lines.join('\r\n')],{type:'text/calendar;charset=utf-8'});
    const link=document.createElement('a');
    link.href=URL.createObjectURL(file);
    link.download='Ordarc-'+first+(range?'_'+last:'')+'.ics';
    try {
      link.click();
      hint.textContent='打开下载的 .ics 文件即可添加到日历。'+(range?'包含起止两天。':'这是全天日程。');
    } finally { setTimeout(()=>URL.revokeObjectURL(link.href),1000); }
  };
  let transition;
  function showMonth(){

    offsetNote.textContent=startDay?'从固定起点 '+startDay+' 计算，取消起点即可换日期。':'从当前选中的日期计算。';
    const ok=civil.value && civil.validity.valid, month=ok?civil.value.slice(0,7):'';
    saveCalendar.disabled=!ok;
    eventScope.options[1].disabled=!ok || !startDay || startDay===civil.value;
    if(eventScope.options[1].disabled)eventScope.value='day';
    pin.disabled = !ok && !startDay;
    pin.textContent = startDay ? '取消起点' : '设为起点';
    pin.setAttribute('aria-pressed', String(Boolean(startDay)));
    swap.hidden = !ok || !startDay || civil.value === startDay;
    for(const button of rangeMoves){
      button.hidden=swap.hidden;
      button.disabled=swap.hidden || !adjacentRange(startDay,civil.value,Number(button.dataset.rangeShift)).every(validDay);
    }
    backToStart.hidden = !startDay || civil.value === startDay;
    if (!startDay) distance.textContent = '选两个日期算天数，本标签页可接着查看。';
    else if (!ok || startDay === civil.value) distance.textContent = startDay + ' 起，选择另一天';
    else {
      // A civil date is a UTC day number, independent of daylight saving.
      const delta = (civil.valueAsNumber - Date.parse(startDay)) / 86400000;
      distance.textContent = '比 ' + startDay + (delta > 0 ? ' 晚 ' : ' 早 ') + Math.abs(delta) + ' 天，含首尾共 ' + (Math.abs(delta)+1) + ' 天';
    }
    previous.disabled=!ok||month==='1901-01';
    next.disabled=!ok||month==='2100-12';
    document.getElementById('month-name').textContent=ok?month.slice(0,4)+' 年 '+Number(month.slice(5))+' 月':'先选择有效日期';
    if(days.dataset.month!==month){
      const from=days.dataset.month;
      transition?.cancel();
      if(from && month && !reduced.matches) {
        const offset=month>from?16:-16;
        transition=days.animate?.([{opacity:.55,transform:'translateX('+offset+'px)'},{opacity:1,transform:'none'}],{duration:210,easing:'cubic-bezier(.2,.8,.2,1)'});
      }
      days.dataset.month=month;
      days.replaceChildren();
      if(!ok)return;
      for(const weekday of '一二三四五六日'){
        const label=document.createElement('small');label.textContent=weekday;days.append(label);
      }
      const offset=(new Date(month+'-01T00:00Z').getUTCDay()+6)%7;
      for(let i=0;i<offset;i++)days.append(document.createElement('span'));
      const [year,number]=month.split('-').map(Number);
      const count=new Date(Date.UTC(year,number,0)).getUTCDate();
      for(let i=1;i<=count;i++){
        const date=month+'-'+String(i).padStart(2,'0');
        let result;
        try{result=calendarEntry(date);}catch{}
        const button=document.createElement('button'),small=document.createElement('small');
        button.dataset.civil=date;button.textContent=String(i);
        button.setAttribute('aria-label',date+' '+(result?.[1]||'暂不可换算'));
        small.textContent=result?(result[1].endsWith('初一')?result[1].slice(0,-2):result[1].slice(-2)):'—';
        button.append(small);days.append(button);
      }
    }
    const today=currentDate();
    for(const button of days.querySelectorAll('button')){
      const selected=button.dataset.civil===civil.value;
      const date = button.dataset.civil;
      button.classList.toggle('anchor', date === startDay);
      button.classList.toggle('between', Boolean(ok && startDay &&
        ((date > startDay && date < civil.value) || (date < startDay && date > civil.value))));
      button.classList.toggle('today',button.dataset.civil===today);
      button.setAttribute('aria-pressed',String(selected));
      button.tabIndex=selected?0:-1;
    }
  }
  days.onkeydown=event=>{
    if(event.altKey||event.ctrlKey||event.metaKey||!civil.value||!civil.validity.valid)return;
    const day=(new Date(civil.valueAsNumber).getUTCDay()+6)%7;
    const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7,Home:-day,End:6-day}[event.key];
    const page=event.key==='PageUp'?-1:event.key==='PageDown'?1:0;
    if(!page && (typeof delta!=='number'||event.shiftKey))return;
    event.preventDefault();
    const target=page?monthShift(civil.value,page*(event.shiftKey?12:1),desiredDay):
      new Date(civil.valueAsNumber+delta*86400000).toISOString().slice(0,10);
    if (page) desiredDay ??= Number(civil.value.slice(-2));
    civil.value=target<civil.min?civil.min:target>civil.max?civil.max:target;
    updateCalendar(Boolean(page));
    days.querySelector('[aria-pressed="true"]')?.focus();
  };
  function turnPage(delta) {
    desiredDay ??= Number(civil.value.slice(-2));
    civil.value = monthShift(civil.value,delta,desiredDay);
    updateCalendar(true);
  }
  previous.onclick=()=>turnPage(-1);
  next.onclick=()=>turnPage(1);
  days.onclick=event=>{
    const date=event.target.closest('button')?.dataset.civil;
    if(date){civil.value=date;updateCalendar();event.target.closest('button').focus({preventScroll:true});}
  };
  let version=0;
  function updateCalendar(paging = false){
    if (!paging) desiredDay = undefined;
    if (startDay) saveRange();
    version++;
    manualCopy.hidden=true;
    manualCopy.value='';
    showMonth();
    if(copy.lastChild?.nodeType===Node.TEXT_NODE)copy.lastChild.textContent='复制日期';
    const date=civil.value;
    for(const b of choices)b.setAttribute('aria-pressed',String(b.dataset.date===date));
    const valid=date&&civil.validity.valid;
    let entry;
    if(valid)try{entry=calendarEntry(date);}catch{}
    copy.disabled=!entry;
    if (entry && lunar.textContent !== entry[1] && !reduced.matches) {
      lunar.animate?.([{opacity:.52,translate:'0 4px'},{opacity:1,translate:'0 0'}],{duration:180});
    }
    lunar.textContent=entry?entry[1]:'待核对';
    year.textContent=entry?entry[0]+'年 · '+date:'请选择公历日期';
    hint.textContent=entry?instruction:valid?'此浏览器不支持农历换算，可查看两个示例。':'请选择 1901 至 2100 年的有效日期。';
  }
  for(const b of choices)b.onclick=()=>{civil.value=b.dataset.date;updateCalendar();};
  civil.addEventListener('input',()=>updateCalendar());
  copy.onclick=async()=>{
    if(copy.getAttribute('aria-busy')==='true')return;
    const request=version;
    manualCopy.hidden=true;
    manualCopy.value='';
    copy.setAttribute('aria-busy','true');
    copy.setAttribute('aria-disabled','true');
    copy.lastChild.textContent='正在复制…';
    const date=civil.value;
    const text='公历 '+date+' · 农历 '+year.textContent.split(' · ')[0]+lunar.textContent+' · 香港 UTC+08:00';
    try{await navigator.clipboard.writeText(text);if(request===version){hint.textContent='已复制公历、农历和时区。'; copy.lastChild.textContent='已复制';}}
    catch{
      if(request===version){
        copy.lastChild.textContent='重新复制';
        hint.textContent='浏览器无法自动复制。请按 Ctrl/⌘ + C 或长按下方文字复制。';
        manualCopy.value=text;
        manualCopy.hidden=false;
        if(document.activeElement===copy||document.activeElement===document.body){
          manualCopy.focus();
          manualCopy.select();
        }
      }
    }finally{
      copy.removeAttribute('aria-busy');
      copy.removeAttribute('aria-disabled');
    }
  };
  updateCalendar();


// Draw a single, deterministic ink landscape on resize. No animation loop or remote assets.
const artwork=document.getElementById('mountains');
function paintLandscape(){
  const w=artwork.clientWidth,h=artwork.clientHeight;
  if(!w||!h)return;
  const ratio=Math.min(window.devicePixelRatio||1,2);
  artwork.width=w*ratio;artwork.height=h*ratio;
  const ctx=artwork.getContext('2d');
  if(!ctx)return;
  ctx.scale(ratio,ratio);
  const compact=h<w*.9;
  const sky=ctx.createLinearGradient(0,0,0,h);
  sky.addColorStop(0,'#eeecdd');sky.addColorStop(.65,'#e2e2d0');sky.addColorStop(1,'#adc0b5');
  ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
  ctx.fillStyle='#c67c54';ctx.beginPath();
  ctx.arc(.78*w,(compact ? .37 : .36)*h,Math.min(w*.095,h*.12),0,Math.PI*2);ctx.fill();
  let seed=731;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  const tones=['#c4cabc','#9eafa1','#78968a','#54786f','#335b51','#173e36'];
  for(const [layer,tone] of tones.entries()){
    const ridge=[];
    function split(x,y,end,level,rough){
      if(end-x<=1){ridge[x]=y;return;}
      const mid=(x+end)>>1,peak=(y+level)/2+(random()-.5)*rough;
      split(x,y,mid,peak,rough*.54);split(mid,peak,end,level,rough*.54);
    }
    const line=(compact ? .60 : .47)+layer*(compact ? .056 : .082);
    split(0,h*(line+(layer%2?-.05:.1)),w,h*(line+(layer%2 ? .055 : -.09)),h*.24);
    const gradient=ctx.createLinearGradient(0,h*(line-.08),0,h*(line+.19));
    gradient.addColorStop(0,tone);gradient.addColorStop(1,layer===5?'#123a33':'#d4ddd0');
    ctx.fillStyle=gradient;ctx.beginPath();ctx.moveTo(0,h);
    ridge.forEach((v,x)=>ctx.lineTo(x,v));ctx.lineTo(w,h);ctx.fill();
    if(layer>=3)for(let x=0;x<w;x+=1+Math.floor(random()*3)){
      const y=ridge[x]+2,size=(.1+random()**3)*(layer-1)*h*.008;
      ctx.fillStyle=tone;ctx.beginPath();ctx.moveTo(x-size*.16,y);ctx.lineTo(x,y-size);
      ctx.lineTo(x+size*.16,y);ctx.fill();
    }
  }
  const grain=ctx.getImageData(0,0,artwork.width,artwork.height);
  for(let i=0;i<grain.data.length;i+=4){
    const n=(random()-.5)*15;
    for(let c=0;c<3;c++)grain.data[i+c]+=n;
  }
  ctx.putImageData(grain,0,0);
}
new ResizeObserver(paintLandscape).observe(artwork);

  const jump = document.getElementById('jump-dialog');
  const jumpYear = document.getElementById('jump-year');
  const monthOptions = document.getElementById('jump-months');
  let jumpMonth;
  function selectMonth(number) {
    jumpMonth = number;
    Array.from(monthOptions.children).forEach((button, index) => {
      button.setAttribute('aria-pressed', String(index + 1 === number));
    });
  }
  for (let number = 1; number <= 12; number++) {
    const option = document.createElement('button');
    option.type = 'button';
    option.textContent = number + ' 月';
    option.onclick = () => selectMonth(number);
    monthOptions.append(option);
  }
  document.getElementById('month-name').onclick = () => {
    const date = civil.value && civil.validity.valid ? civil.value : currentDate();
    jumpYear.value = date.slice(0, 4);
    selectMonth(Number(date.slice(5, 7)));
    jump.showModal();
    jumpYear.focus();
    jumpYear.select();
  };
  document.getElementById('close-jump').onclick = () => jump.close();
  document.getElementById('jump-form').onsubmit = event => {
    event.preventDefault();
    if (!Number.isInteger(jumpYear.valueAsNumber) || !jumpYear.checkValidity()) {
      jumpYear.focus();
      jumpYear.reportValidity();
      return;
    }
    const base = civil.value && civil.validity.valid ? civil.value : currentDate();
    const [y, m] = base.split('-').map(Number);
    desiredDay = undefined;
    civil.value = monthShift(base, (jumpYear.valueAsNumber - y) * 12 + jumpMonth - m);
    updateCalendar();
    jump.close();
    days.querySelector('[aria-pressed=true]')?.focus();
  };

  // Only checklist progress is stored here, never chart data or backup contents.
  const transferKey = 'ordarc.transfer-checks.v1';
  const checks = Array.from(document.querySelectorAll('.checklist input[type=checkbox]'));
  const resetChecks = document.getElementById('transfer-reset');
  const undoChecks = document.getElementById('transfer-undo');
  let clearedChecks = null;
  function showChecks(temporary = false) {
    const count = checks.filter(item => item.checked).length;
    resetChecks.disabled = count === 0;
    resetChecks.hidden = clearedChecks !== null;
    undoChecks.hidden = clearedChecks === null;
    document.getElementById('transfer-count').textContent =
      '已完成 ' + count + ' / ' + checks.length + (temporary ? ' · 仅本次有效' : ' · 仅本机');
  }
  function saveChecks() {
    const bits = checks.map(item => Number(item.checked)).join('');
    try {
      if (bits.includes('1')) localStorage.setItem(transferKey, bits);
      else localStorage.removeItem(transferKey);
      showChecks();
    } catch { showChecks(true); }
  }
  try {
    const saved = localStorage.getItem(transferKey) || '';
    if (/^[01]{3}$/.test(saved)) checks.forEach((item, i) => { item.checked = saved[i] === '1'; });
    showChecks();
  } catch { showChecks(true); }
  checks.forEach(item => item.addEventListener('change', () => {
    clearedChecks = null;
    saveChecks();
  }));
  resetChecks.onclick = () => {
    clearedChecks = checks.map(item => item.checked);
    checks.forEach(item => { item.checked = false; });
    saveChecks();
    undoChecks.focus();
  };
  undoChecks.onclick = () => {
    if (!clearedChecks) return;
    checks.forEach((item,i) => { item.checked = clearedChecks[i]; });
    clearedChecks = null;
    saveChecks();
    resetChecks.focus();
  };
