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
  const rangeToggle = document.getElementById('use-range');
  const repeat=document.getElementById('repeat-count');
  const repeatPreview=document.getElementById('repeat-preview');
  const interval=document.getElementById('repeat-interval');
  repeat.onchange=interval.onchange=syncRangeToggle;
  function weeklyDates(dates, weeks) {
    if(!dates || dates.range)return [];
    return Array.from({length:Number(repeat.value)},(_,i)=>shiftDate(dates.first,i*7*weeks));
  }
  function exportDates() {
    if (!validDay(civil.value)) return null;
    const range = eventScope.value === 'range' && validDay(startDay) && startDay !== civil.value;
    const [first,last] = [range ? startDay : civil.value, civil.value].sort();
    return {first, last, range, count: (Date.parse(last)-Date.parse(first))/86400000+1};
  }
  const weekFilter=document.getElementById('week-filter');
  const dayPicker=document.getElementById('weekday-buttons');
  const weekdayCodes=['MO','TU','WE','TH','FR','SA','SU'];
  // Null means one continuous all-day event. A mask makes separate day occurrences.
  let chosenDays=null;
  function dayNumber(date){return (new Date(date).getUTCDay()+6)%7;}
  function weekdayPlan(dates, mask) {
    if(!dates?.range || mask===null)return null;
    const start=dayNumber(dates.first);
    let count=0, first=dates.count, last=-1;
    for(let i=0;i<7 && i<dates.count;i++){
      if(!(mask & (1<<((start+i)%7))))continue;
      const weeks=Math.floor((dates.count-1-i)/7);
      count+=weeks+1;
      first=Math.min(first,i);
      last=Math.max(last,i+weeks*7);
    }
    return {count, first:count?shiftDate(dates.first,first):'', last:count?shiftDate(dates.first,last):'',
      byDay:weekdayCodes.filter((_,i)=>mask&(1<<i)).join(',')};
  }
  const presets=[['whole-event',null],['weekdays-only',31],['weekends-only',96]];
  for(const [id,value] of presets)document.getElementById(id).onclick=()=>{chosenDays=value;syncRangeToggle();saveRange();};
  for(const [index,name] of Array.from('一二三四五六日').entries()){
    const button=document.createElement('button');
    button.type='button';
    button.textContent=name;
    button.setAttribute('aria-label','周'+name);
    button.onclick=()=>{chosenDays=(chosenDays??0)^(1<<index);syncRangeToggle();saveRange();};
    dayPicker.append(button);
  }
  function highlightPlan(dates) {
    for(const cell of days.querySelectorAll('button[data-civil]')){
      const date=cell.dataset.civil;
      const active=dates?.range && chosenDays!==null && date>=dates.first && date<=dates.last;
      cell.classList.toggle('scheduled',Boolean(active && (chosenDays & (1<<dayNumber(date)))));
      cell.classList.toggle('skipped-day',Boolean(active && !(chosenDays & (1<<dayNumber(date)))));
    }
  }
  function syncRangeToggle(){
    const dates = exportDates();
    comparePlans(dates);
    rangeToggle.hidden = eventScope.options[1].disabled;
    rangeToggle.setAttribute('aria-pressed', String(Boolean(dates?.range)));
    if (!rangeToggle.hidden) {
      const count = Math.abs(civil.valueAsNumber - Date.parse(startDay)) / 86400000 + 1;
      rangeToggle.textContent = (dates.range ? '已选整段 · ' : '选整段导出 · ') + count + ' 天';
    }
    days.classList.toggle('export-range', Boolean(dates?.range));
    document.getElementById('export-dates').textContent = dates
      ? dates.range ? dates.first + ' — ' + dates.last : dates.first
      : '请先选择有效日期';
    document.getElementById('export-count').textContent = dates ? dates.count + ' 天' : '';
    repeat.disabled=!dates||dates.range;
    interval.disabled=repeat.disabled||repeat.value==='1';
    weekFilter.hidden=!dates?.range;
    repeat.closest('.recurrence').hidden=Boolean(dates?.range);
    if(!dates?.range)chosenDays=null;
    for(const [id,value] of presets)document.getElementById(id).setAttribute('aria-pressed',String(value===chosenDays));
    Array.from(dayPicker.children).forEach((button,i)=>button.setAttribute('aria-pressed',String(Boolean(chosenDays & (1<<i)))));
    highlightPlan(dates);
    const plan=weekdayPlan(dates,chosenDays);
    if(plan)rangeToggle.textContent='区间 '+dates.count+' 天 · 已选 '+plan.count+' 天';
    const note=document.getElementById('week-hint');
    note.textContent='默认导出一个连续日程。点星期可改为逐日安排。';
    if(plan){
      const summary=plan.count?'共 '+plan.count+' 次 · 每次全天':'区间内没有选中的星期';
      document.getElementById('export-count').textContent=summary;
      note.textContent=plan.count?'首次 '+plan.first+' · 末次 '+plan.last+'，不计调休。':'请选择其他星期或扩大区间。';
      saveCalendar.disabled=!plan.count;
      saveCalendar.textContent=plan.count?'导出 '+plan.count+' 次日程':'请重新选期';
      return;
    }
    const weeks=Number(interval.value);
    const weekly=weeklyDates(dates,weeks);
    const exceeds=weekly.some(date=>!validDay(date));
    saveCalendar.disabled=!dates||exceeds;
    repeatPreview.hidden=!dates||(!dates.range && weekly.length<2);
    repeatPreview.textContent=dates?.range?'选单日后可设置每周重复。':
      exceeds?'重复日期超出 2100 年，请减少次数或提前开始。':
      weekly.map(date=>date.slice(5).replace('-','/')+(date.slice(0,4)===dates?.first.slice(0,4)?'':'\u00a0('+date.slice(0,4)+')')).join('　');
    if(weekly.length>1){
      document.getElementById('export-count').textContent=(weeks===1?'每周':'每 '+weeks+' 周')+'一次 · 共 '+weekly.length+' 次';
      saveCalendar.textContent='导出 '+weekly.length+' 次日程';
      return;
    }
    saveCalendar.textContent = dates ? '导出日历 · ' + dates.count + ' 天' : '导出日历';
  }
  const compactCalendar = window.matchMedia('(max-width: 910px)');
  const exportPanel = document.querySelector('.calendar-export');
  // Keep one set of controls so rotating a phone preserves the title and the selected scope.
  function placeExport() {
    const focused = exportPanel.contains(document.activeElement) && document.activeElement;
    if (compactCalendar.matches) document.querySelector('#month-view .examples').before(exportPanel);
    else document.querySelector('#calendar .schedule').append(exportPanel);
    if (focused) focused.focus({preventScroll:true});
  }
  if (compactCalendar.matches) placeExport();
  compactCalendar.addEventListener('change', placeExport);
  rangeToggle.onclick = () => {
    eventScope.value = eventScope.value === 'range' ? 'day' : 'range';
    eventScope.dispatchEvent(new Event('change'));
    if (compactCalendar.matches) {
      const selected = days.querySelector('[aria-pressed="true"]');
      const top = selected?.getBoundingClientRect().top;
      const bottom = saveCalendar.getBoundingClientRect().bottom;
      // A tap on a trailing day can put the selected date above the viewport after the month turns.
      if (top < 16 && bottom - top <= innerHeight - 112) selected.scrollIntoView({block:'start'});
      else saveCalendar.scrollIntoView({block:'nearest'});
    }
  };
  eventScope.addEventListener('change', () => { saveRange(); syncRangeToggle(); });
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
      if (Array.isArray(pair) && (pair.length === 2 || (pair[2] === 'range' &&
          (pair.length === 3 || (pair.length === 4 && Number.isInteger(pair[3]) && pair[3]>=0 && pair[3]<=127)))) &&
          validDay(pair[0]) && validDay(pair[1])) {
        [startDay,civil.value] = pair;
        if (pair[2] === 'range') {
          eventScope.value = 'range';
          chosenDays = pair[3] ?? null;
        }
      }
    }
  } catch {} // Storage may be disabled for local files.
  function saveRange() {
    try {
      if (!startDay) sessionStorage.removeItem(rangeKey);
      else if (validDay(civil.value)) {
        const selection = [startDay,civil.value];
        if (eventScope.value === 'range' && startDay !== civil.value) {
          selection.push('range');
          if(chosenDays!==null)selection.push(chosenDays);
        }
        sessionStorage.setItem(rangeKey,JSON.stringify(selection));
      }
    } catch {}
  }
  const weekButton = document.getElementById('pick-week');
  const monthButton = document.getElementById('pick-month');
  const undoPreset = document.getElementById('undo-preset');
  let previousSelection;
  // Calculate calendar days in UTC, including when a week crosses a year boundary.
  function presetRange(month) {
    if (!validDay(civil.value)) return null;
    const date = new Date(civil.valueAsNumber);
    if (month) date.setUTCDate(1);
    else date.setUTCDate(date.getUTCDate() - (date.getUTCDay()+6)%7);
    const first = date.toISOString().slice(0,10);
    if (month) date.setUTCMonth(date.getUTCMonth()+1, 0);
    else date.setUTCDate(date.getUTCDate()+6);
    const last = date.toISOString().slice(0,10);
    return validDay(first) && validDay(last) ? [first,last] : null;
  }
  function choosePeriod(month) {
    const range = presetRange(month);
    if (!range) return;
    const before = {start:startDay, end:civil.value, scope:eventScope.value, weekdays:chosenDays, trigger:month?monthButton:weekButton};
    if (before.start === range[0] && before.end === range[1] && before.scope === 'range') return;
    previousSelection = before;
    [startDay,civil.value] = range;
    eventScope.value = 'range';
    updateCalendar();
    undoPreset.hidden = false;
  }
  weekButton.onclick = () => choosePeriod(false);
  monthButton.onclick = () => choosePeriod(true);
  undoPreset.onclick = () => {
    if (!previousSelection) return;
    const { start, end, scope, trigger } = previousSelection;
    startDay = start;
    civil.value = end;
    eventScope.value = scope;
    chosenDays = previousSelection.weekdays;
    saveRange();
    updateCalendar();
    trigger.focus({preventScroll:true});
  };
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
    updateCalendar();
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
    const dates=exportDates();
    if(!dates)return;
    const plan=weekdayPlan(dates,chosenDays);
    if(plan && !plan.count)return;
    const {first,last,range}=dates;
    const begins=plan?.first??first;
    const weeks=Number(interval.value);
    const weekly=weeklyDates(dates,weeks);
    if(weekly.some(date=>!validDay(date)))return;
    // All-day events use civil dates. The end date is exclusive in iCalendar.
    const compact=date=>date.replaceAll('-','');
    const next=shiftDate(plan?begins:last,1);
    const stamp=new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
    const title=document.getElementById('event-title').value.trim();
    const id=title || plan || weekly.length>1 ? Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
      : compact(first)+'-'+compact(last);
    const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Ordarc//Calendar//ZH',
      'BEGIN:VEVENT','UID:ordarc-'+id+'@chumanic.com',
      'DTSTAMP:'+stamp,'DTSTART;VALUE=DATE:'+compact(begins),'DTEND;VALUE=DATE:'+compact(next),
      ...(plan && plan.count>1?['RRULE:FREQ=WEEKLY;BYDAY='+plan.byDay+';COUNT='+plan.count]:[]),
      ...(weekly.length>1?['RRULE:FREQ=WEEKLY'+(weeks===1?'':';INTERVAL='+weeks)+';COUNT='+weekly.length]:[]),
      calendarSummary(title||(plan?'Ordarc 日程':'Ordarc '+first+(range?' 至 '+last:''))),'END:VEVENT','END:VCALENDAR',''];
    const file=new Blob([lines.join('\r\n')],{type:'text/calendar;charset=utf-8'});
    const link=document.createElement('a');
    link.href=URL.createObjectURL(file);
    link.download='Ordarc-'+first+(range?'_'+last:'')+'.ics';
    try {
      link.click();
      hint.textContent='打开下载的 .ics 文件即可添加到日历。'+(plan?'共 '+plan.count+' 次，按所选星期安排。':range?'包含起止两天。':'这是全天日程。');
    } finally { setTimeout(()=>URL.revokeObjectURL(link.href),1000); }
  };
  let transition;
  function distanceLabel() {
    const delta = (civil.valueAsNumber - Date.parse(startDay)) / 86400000;
    return '比 ' + startDay + (delta > 0 ? ' 晚 ' : ' 早 ') + Math.abs(delta) + ' 天，含首尾共 ' + (Math.abs(delta)+1) + ' 天';
  }
  function showMonth(){

    offsetNote.textContent=startDay?'从固定起点 '+startDay+' 计算，取消起点即可换日期。':'从当前选中的日期计算。';
    const ok=civil.value && civil.validity.valid, month=ok?civil.value.slice(0,7):'';
    undoPreset.hidden = true;
    weekButton.disabled = !ok || !presetRange(false);
    monthButton.disabled = !ok;
    saveCalendar.disabled=!ok;
    eventScope.options[1].disabled=!ok || !startDay || startDay===civil.value;
    if(eventScope.options[1].disabled)eventScope.value='day';
    syncRangeToggle();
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
      distance.textContent = distanceLabel();
      const mix = document.createElement('small');
      mix.className = 'weekday-mix';
      mix.textContent = weekdayMix(startDay,civil.value);
      distance.append(mix);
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
      const first = Date.parse(month+'-01');
      // Six stable weeks let a range cross a month boundary without moving the toolbar.
      for(let cell=0;cell<42;cell++){
        const date = new Date(first+(cell-offset)*86400000).toISOString().slice(0,10);
        if(!validDay(date)){ days.append(document.createElement('span')); continue; }
        let result;
        try{result=calendarEntry(date);}catch{}
        const button=document.createElement('button'),small=document.createElement('small');
        button.dataset.civil=date;
        button.classList.toggle('neighbor', !date.startsWith(month));
        button.textContent=String(Number(date.slice(-2)));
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
    highlightPlan(exportDates());
  }
  function navigateCalendar(event){
    if(event.altKey||event.ctrlKey||event.metaKey||!civil.value||!civil.validity.valid)return;
    const day=(new Date(civil.valueAsNumber).getUTCDay()+6)%7;
    const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7,Home:-day,End:6-day}[event.key];
    const page=event.key==='PageUp'?-1:event.key==='PageDown'?1:0;
    if(!page && typeof delta!=='number')return;
    if(!page && event.shiftKey && !startDay) startDay=civil.value;
    event.preventDefault();
    const target=page?monthShift(civil.value,page*(event.shiftKey?12:1),desiredDay):
      new Date(civil.valueAsNumber+delta*86400000).toISOString().slice(0,10);
    if (page) desiredDay ??= Number(civil.value.slice(-2));
    civil.value=target<civil.min?civil.min:target>civil.max?civil.max:target;
    updateCalendar(Boolean(page));
    event.currentTarget.querySelector('[aria-pressed="true"]')?.focus();
  }
  days.onkeydown=navigateCalendar;
  function turnPage(delta) {
    desiredDay ??= Number(civil.value.slice(-2));
    civil.value = monthShift(civil.value,delta,desiredDay);
    updateCalendar(true);
    days.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
  }
  previous.onclick=()=>turnPage(-1);
  next.onclick=()=>turnPage(1);
  days.onclick=event=>{
    const date=event.target.closest('button')?.dataset.civil;
    if(!date)return;
    if(event.shiftKey && !startDay && validDay(civil.value))startDay=civil.value;
    civil.value=date;
    updateCalendar();
    days.querySelector('[aria-pressed="true"]')?.focus();
  };
  // The week view uses the same selected date, calendar rules and range as the month view.
  const weekStrip = document.getElementById('quick-days');
  const shiftDate = (date, delta) => new Date(Date.parse(date) + delta*86400000).toISOString().slice(0,10);
  weekStrip.onkeydown = navigateCalendar;
  const quickDays = Array.from('一二三四五六日', label => {
    const button = document.createElement('button');
    button.type = 'button';
    const day = document.createElement('strong'), note = document.createElement('small');
    button.append('周'+label, day, note);
    button.onclick = () => { civil.value = button.dataset.weekDate; updateCalendar(); };
    weekStrip.append(button);
    return {button, day, note};
  });
  const weekBack = document.getElementById('quick-back');
  const weekForward = document.getElementById('quick-forward');
  function moveWeek(delta) {
    const date = shiftDate(validDay(civil.value) ? civil.value : currentDate(), delta);
    civil.value = date < civil.min ? civil.min : date > civil.max ? civil.max : date;
    updateCalendar();
  }
  weekBack.onclick = () => moveWeek(-7);
  weekForward.onclick = () => moveWeek(7);
  document.getElementById('quick-today').onclick = () => { civil.value=currentDate(); updateCalendar(); };
  const quickPin = document.getElementById('quick-pin');
  quickPin.onclick = () => pin.click();
  // Count complete weeks and at most six extra UTC days, even across centuries.
  function weekdayMix(start, end) {
    const first = Math.min(Date.parse(start), Date.parse(end));
    const count = Math.abs(Date.parse(start) - Date.parse(end)) / 86400000 + 1;
    const day = new Date(first).getUTCDay();
    let weekend = 2 * Math.floor(count/7);
    for (let i = 0; i < count % 7; i++) {
      if ((day + i) % 7 === 0 || (day + i) % 7 === 6) weekend++;
    }
    return '周一至周五 ' + (count-weekend) + ' 天 · 周末 ' + weekend + ' 天（未计调休）';
  }
  function paintWeek(selected, entry) {
    quickPin.textContent = pin.textContent;
    quickPin.disabled = pin.disabled;
    quickPin.setAttribute('aria-pressed', String(Boolean(startDay)));
    const paired = Boolean(startDay && validDay(selected) && selected !== startDay);
    const split = document.getElementById('quick-split');
    document.getElementById('quick-span').textContent = !startDay ? '固定一天，再选另一天计算间隔。' :
      paired ? distanceLabel() : startDay + ' 起 · 再选一天，可跨周选择';
    document.getElementById('quick-planner').hidden = split.hidden = !paired;
    split.textContent = paired ? weekdayMix(startDay,selected) : '';
    const reference = validDay(selected) ? selected : currentDate();
    const monday = shiftDate(reference, -((new Date(reference).getUTCDay()+6)%7));
    weekBack.disabled = monday <= civil.min;
    weekForward.disabled = shiftDate(monday,6) >= civil.max;
    document.getElementById('quick-date').textContent = !validDay(selected) ? '请选择日期' :
      selected + (entry ? '　'+entry[0]+'年 · '+entry[1] : '　农历暂不可用');
    quickDays.forEach(({button, day, note}, index) => {
      const date = shiftDate(monday, index);
      button.setAttribute('aria-pressed', String(date === selected));
      button.tabIndex = date === reference ? 0 : -1;
      button.classList.toggle('pinned-day', date === startDay);
      button.classList.toggle('in-range', paired && ((date > startDay && date < selected) ||
        (date > selected && date < startDay)));
      if (button.dataset.weekDate === date) return;
      button.dataset.weekDate = date;
      button.disabled = !validDay(date);
      let lunarDate;
      if (!button.disabled) try { lunarDate = calendarEntry(date)?.[1]; } catch {}
      day.textContent = button.disabled ? '—' : String(Number(date.slice(8)));
      note.textContent = lunarDate?.slice(-2) || '—';
      button.setAttribute('aria-label', date + (lunarDate ? ' '+lunarDate : ''));
    });
  }
  let version=0;
  // Temporary bookmarks belong to this window, separate from the saved date range.
  const shelves = Array.from(document.querySelectorAll('.date-shelf'));
  const bookmarks = [];
  function renderBookmarks(changed = false) {
    for (const shelf of shelves) {
      const add = shelf.querySelector('.day-save');
      const slots = shelf.querySelector('.date-slots');
      const saved = bookmarks.includes(civil.value);
      add.disabled = saved || !validDay(civil.value) || bookmarks.length >= 6;
      add.textContent = saved ? '✓ 已暂存' : '＋ 暂存日期';
      shelf.querySelector('small').textContent = bookmarks.length === 6 ? '已满，移除一项后可再添加' :
        bookmarks.length ? '本窗口 · ' + bookmarks.length + ' / 6' : '仅在本窗口保留，最多 6 个日期';
      if (changed) {
        slots.replaceChildren(...bookmarks.map((date, index) => {
          const item = document.createElement('span');
          const go = document.createElement('button'), remove = document.createElement('button');
          go.type = remove.type = 'button';
          go.textContent = date;
          go.setAttribute('aria-label', '查看暂存日期 ' + date);
          go.onclick = () => { civil.value = date; updateCalendar(); };
          remove.textContent = '×';
          remove.setAttribute('aria-label', '移除暂存日期 ' + date);
          remove.onclick = () => {
            bookmarks.splice(index,1);
            renderBookmarks(true);
            (slots.children[Math.min(index, bookmarks.length-1)]?.firstElementChild || add).focus();
          };
          item.append(go, remove);
          return item;
        }));
      }
      for (const item of slots.children) {
        const go = item.firstElementChild;
        go.setAttribute('aria-pressed', String(go.textContent === civil.value));
      }
    }
  }
  for (const shelf of shelves) {
    shelf.querySelector('.day-save').onclick = () => {
      if (!validDay(civil.value) || bookmarks.includes(civil.value) || bookmarks.length >= 6) return;
      bookmarks.push(civil.value);
      renderBookmarks(true);
      shelf.querySelector('.date-slots').lastElementChild.firstElementChild.focus({preventScroll:true});
    };
  }
  function updateCalendar(paging = false){
    renderBookmarks();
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
    paintWeek(date,entry);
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
  // Up to 8 plans of 8 days each. Compare the stored dates even for a multi-year active range.
  const planKey='ordarc.weekly.v1';
  const planControl=id=>document.getElementById('plan-'+id);
  const titleField=document.getElementById('event-title');
  const savedPlans=planControl('list');
  const datesFor=p=>Array.from({length:p.count},(_,i)=>shiftDate(p.first,7*p.weeks*i));
  const isPlan=p=>typeof p?.title==='string'&&p.title.length<=120&&!/[\r\n]/.test(p.title)&&
    typeof p.first==='string'&&validDay(p.first)&&[1,2,4,8].includes(p.count)&&[1,2,4].includes(p.weeks)&&
    datesFor(p).every(validDay);
  let plans=[],removed=null;
  try{
    const raw=localStorage.getItem(planKey)||'[]';
    if(raw.length>8192)throw Error();
    const data=JSON.parse(raw);
    if(!Array.isArray(data)||data.length>8||!data.every(isPlan))throw Error();
    plans=data;
  }catch{planControl('status').textContent='无法读取保存的日程。';}
  function currentPlan(){
    return {first:civil.value,title:titleField.value.trim(),count:Number(repeat.value),
      weeks:repeat.value==='1'?1:Number(interval.value)};
  }
  function comparePlans(dates){
    const candidate=currentPlan();
    const valid=dates&&!dates.range&&isPlan(candidate);
    const occurrences=valid?datesFor(candidate):[];
    const overlaps=new Set();
    let duplicate=false;
    for(const p of plans){
      if(valid&&p.first===candidate.first&&p.title===candidate.title&&p.count===candidate.count&&p.weeks===candidate.weeks){
        duplicate=true;
        continue;
      }
      for(const date of datesFor(p)){
        if(dates?.range ? date>=dates.first&&date<=dates.last&&(chosenDays===null||chosenDays&(1<<dayNumber(date)))
          : occurrences.includes(date))overlaps.add(date);
      }
    }
    planControl('add').disabled=!valid||duplicate||plans.length>=8;
    planControl('add').textContent=duplicate?'已保存':plans.length>=8?'已存满 8 份':'保存这份日程';
    planControl('reuse').disabled=!plans.length||!validDay(civil.value);
    planControl('overlap').textContent=(dates?.range?'切换到单日可保存。':'')+(overlaps.size?
      '与其他已存日程重叠 '+overlaps.size+' 天 · '+[...overlaps].sort().join('、'):'');
  }
  function displayPlans(index){
    savedPlans.replaceChildren(...plans.map((p,i)=>new Option((p.title||'未命名')+' · '+p.first+' · '+p.count+' 次',String(i))));
    if(plans.length)savedPlans.selectedIndex=Math.min(index,plans.length-1);
    savedPlans.disabled=planControl('load').disabled=planControl('delete').disabled=!plans.length;
    planControl('undo').hidden=!removed;
    comparePlans(exportDates());
  }
  function persistPlans(index,message){
    displayPlans(index);
    try{
      if(plans.length)localStorage.setItem(planKey,JSON.stringify(plans));else localStorage.removeItem(planKey);
      planControl('status').textContent=message;
    }catch{planControl('status').textContent='存储不可用，修改只在当前页面有效。';}
  }
  planControl('add').onclick=()=>{
    comparePlans(exportDates());
    if(planControl('add').disabled)return;
    plans.push(currentPlan());removed=null;
    persistPlans(plans.length-1,'已保存到本机。');
  };
  planControl('delete').onclick=()=>{
    if(!plans.length)return;
    const index=savedPlans.selectedIndex;
    removed={index,plan:plans.splice(index,1)[0]};
    persistPlans(index,'已移除一份日程。');
  };
  planControl('undo').onclick=()=>{
    if(!removed)return;
    const {index,plan}=removed;
    plans.splice(index,0,plan);removed=null;
    persistPlans(index,'已撤销移除。');
  };
  function applyPlan(reuse){
    const p=plans[savedPlans.selectedIndex];
    if(!p)return;
    const first=reuse?civil.value:p.first;
    if(!isPlan({...p,first})){planControl('status').textContent='末次日期将越界，请提前开始。';return;}
    civil.value=first;
    eventScope.value='day';
    titleField.value=p.title;
    repeat.value=String(p.count);
    interval.value=String(p.weeks);
    updateCalendar();
    planControl('status').textContent='已套用，请核对后导出。';
  }
  planControl('load').onclick=()=>applyPlan(false);
  planControl('reuse').onclick=()=>applyPlan(true);
  titleField.addEventListener('input',()=>comparePlans(exportDates()));
  displayPlans(0);
  if (!startDay && new URLSearchParams(location.search).get('case')==='weekly') {
    repeat.value='4';
    document.getElementById('event-title').value='每周阅读回顾';
  }
  updateCalendar();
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
