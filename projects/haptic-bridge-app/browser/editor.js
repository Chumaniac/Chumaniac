import { preset, maxFileBytes } from './preset.js';

import { bindRhythmComparison, scalePeak, fitPeriod, mergeSteps, splitStep, retimeSteps, playbackPosition, androidWaveform, appleHapticPattern, trailingPauseMs, validatedPeriod, amplitude, readLibrary, copyName, patternLimit } from './android-waveform.js';

const showPageError = () => { document.querySelector('#page-error').hidden = false; };
window.addEventListener('error', showPageError);
window.addEventListener('unhandledrejection', showPageError);

const exportButton = document.querySelector('#export-android');
const appleButton = document.querySelector('#export-apple');
const appleTiming = document.querySelector('#apple-timing');
const lensApple = document.querySelector('#lens-apple');
const lensAndroid = document.querySelector('#lens-android');
const lensDuration = document.querySelector('#lens-duration');
const omittedTail = document.querySelector('#omitted-tail');
function showFileEnd() {
  const apple = lensApple.getAttribute('aria-pressed') === 'true';
  // The waveform shows one cycle. Only the final cycle loses its trailing silence.
  const pause = apple && track ? trailingPauseMs(track.draft) : 0;
  const width = track ? 600 * pause / track.period : 0;
  omittedTail.setAttribute('x', String(600 - width));
  omittedTail.setAttribute('width', String(width));
  lensDuration.textContent = !track ? '等待有效节奏' : pause === track.period
    ? '仅有停顿，无法导出' : '结束于 ' + (track.total - pause) / 1000 + ' 秒' + (pause ? ' · 斜纹为末轮省略段' : '');
}
for (const button of [lensApple, lensAndroid]) button.onclick = () => {
  for (const option of [lensApple, lensAndroid]) option.setAttribute('aria-pressed', String(option === button));
  showFileEnd();
};
const list = document.querySelector('#steps');
const trace = document.querySelector('#trace');
const output = document.querySelector('.play-meta output');
const platformPreview = document.querySelector('#android-preview');
const platformRows = document.querySelector('#android-steps');
const platformSummary = document.querySelector('#android-summary');
function field(parent, text, value, min, max) {
  const label = document.createElement('label');
  label.textContent = text;
  const input = document.createElement('input');
  Object.assign(input, { type:'number', required:true, value, min, max, step:1 });
  label.append(input); parent.append(label);
  return input;
}
const addStep = document.querySelector('#insert-step');
const moveLeft = document.querySelector('#move-left');
const moveRight = document.querySelector('#move-right');
moveLeft.onclick = () => reorderStep(selected - 1);
moveRight.onclick = () => reorderStep(selected + 1);
const moveTarget = document.querySelector('#move-step');
const mergeButton = document.querySelector('#merge-step');
const openSplit = document.querySelector('#precise-split');
const splitDialog = document.querySelector('#split-dialog');
const splitPoint = document.querySelector('#split-point');
const splitPreview = document.querySelector('#split-preview');
const splitMeter = document.querySelector('#split-meter');
const applySplit = document.querySelector('#apply-split');
openSplit.onclick = () => {
  if (!form.reportValidity()) return;
  const duration = steps[selected].time.valueAsNumber;
  if (duration < 200) {
    copyState.textContent = '这一步至少要有 200 毫秒，拆开后每步才够 100 毫秒。';
    return;
  }
  splitPoint.max = String(duration - 100);
  splitPoint.value = String(Math.floor(duration / 2));
  splitMeter.max = duration;
  function previewSplit() {
    const first = splitPoint.valueAsNumber;
    applySplit.disabled = !splitPoint.validity.valid;
    splitMeter.hidden = applySplit.disabled;
    if (!applySplit.disabled) splitMeter.value = first;
    splitPreview.textContent = applySplit.disabled
      ? '请输入 100 到 ' + splitPoint.max + ' 之间的整数'
      : first + ' 毫秒 + ' + (duration - first) + ' 毫秒，共 ' + duration + ' 毫秒';
  }
  splitPoint.oninput = previewSplit;
  previewSplit();
  splitDialog.showModal();
  splitPoint.focus();
  splitPoint.select();
};
document.querySelector('#cancel-split').onclick = () => splitDialog.close();
document.querySelector('#split-form').onsubmit = event => {
  event.preventDefault();
  if (!splitPoint.validity.valid || openSplit.disabled) return;
  splitDialog.close();
  insertStep('split', splitPoint.valueAsNumber);
};

const splitButton = document.querySelector('#split-step');
const copyStep = document.querySelector('#copy-step');
const pauseStep = document.querySelector('#pause-step');
const copyState = document.querySelector('#copy-state');
const steps = [];
const jumpSteps = document.querySelector('#jump-steps');
const segment = document.querySelector('#segment');
const segmentInfo = document.querySelector('#segment-info');
const cue = document.querySelector('#cue-step');
const cueTime = document.querySelector('#cue-time');
const axis = document.querySelector('.axis');

// Geometry is calculated once per valid shape, shared by the trace and the focused field.
// Invert the SVG transform so a tap uses elapsed time, even after resizing.
const scope = document.querySelector('#scope');
const dividers = document.querySelector('#dividers');
scope.addEventListener('click', event => {
  if (shapeChanged || jumpSteps.hidden) return;
  const matrix = scope.getScreenCTM();
  if (!matrix) return;
  const {x} = new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());
  selectStep(steps.findLastIndex(item => item.start <= x));
});

// The selected row remains the source of truth for file export, validation and undo.
const previous = document.querySelector('#previous-step');
const following = document.querySelector('#next-step');
const intensity = document.querySelector('#level-slider');
const waveLevel = document.querySelector('#wave-level');
const waveEdge = document.querySelector('#wave-edge');
// Keep the adjacent pair's total fixed. The thumb spans the valid interval only.
function positionEdge(active, next) {
  waveEdge.hidden = shapeChanged || jumpSteps.hidden || !next;
  if (waveEdge.hidden) return;
  const sum = active.time.valueAsNumber + next.time.valueAsNumber;
  const min = Math.max(100, sum-30000), max = Math.min(30000, sum-100);
  if (min === max) { waveEdge.hidden = true; return; }
  const unit = (active.width + next.width) / sum;
  waveEdge.min = String(min);
  waveEdge.max = String(max);
  waveEdge.value = active.time.value;
  waveEdge.style.left = 'calc(' + ((active.start + min * unit) / 6) + '% - 14px)';
  waveEdge.style.width = 'calc(' + ((max - min) * unit / 6) + '% + 28px)';
  waveEdge.setAttribute('aria-valuetext', '第 '+(selected+1)+' 步 '+active.time.value+' 毫秒，下一步 '+next.time.value+' 毫秒');
}
let resizing = false;
waveEdge.addEventListener('input', () => {
  const active = steps[selected], next = steps[selected+1];
  if (waveEdge.hidden || !next) return;
  const delta = waveEdge.valueAsNumber - active.time.valueAsNumber;
  if (!delta) return;
  if (!resizing) recordEdit();
  resizing = true;
  next.time.value = String(next.time.valueAsNumber - delta);
  active.time.value = waveEdge.value;
  editorDirty = true;
  refresh(true);
});
for (const type of ['change','blur','pointercancel']) waveEdge.addEventListener(type, () => { resizing = false; });
const duration = document.querySelector('#time-slider');
const times = document.querySelectorAll('.duration-presets button');
for (const button of times) {
  button.onclick = () => {
    if (duration.disabled || duration.value === button.dataset.ms) return;
    duration.value = button.dataset.ms;
    duration.dispatchEvent(new Event('input'));
    duration.dispatchEvent(new Event('change'));
  };
}
let selected = 0;
function highlightStep(target) {
  const index = steps.findIndex(item => item.row.contains(target));
  if (index !== -1) selected = index;
  selected = Math.min(selected, steps.length - 1);
  const active = steps[selected];
  jumpSteps.querySelector('[aria-current]')?.removeAttribute('aria-current');
  active.jump.setAttribute('aria-current','step');
  if (!active.row.hasAttribute('data-selected')) {
    list.querySelector('[data-selected]')?.removeAttribute('data-selected');
    active.row.setAttribute('data-selected', '');
    if (list.scrollHeight > list.clientHeight && list.clientHeight) {
      const box = list.getBoundingClientRect(), row = active.row.getBoundingClientRect();
      if (row.top < box.top) list.scrollTop += row.top - box.top;
      else if (row.bottom > box.bottom) list.scrollTop += row.bottom - box.bottom;
    }
  }
  moveLeft.disabled = mergeButton.disabled = previous.disabled = selected === 0;
  document.querySelector('#rotate-steps').disabled = selected === 0;
  document.querySelector('#reverse-steps').disabled = steps.length < 2;
  moveRight.disabled = following.disabled = selected === steps.length - 1;
  document.querySelector('#current-step').textContent = '第 ' + (selected + 1) + ' 步';
  segment.setAttribute('x', shapeChanged ? 0 : active.start);
  segment.setAttribute('width', shapeChanged ? 0 : active.width);
  positionEdge(active, steps[selected + 1]);
  cue.disabled = shapeChanged || jumpSteps.hidden || !track;
  if (cue.disabled) cueTime.textContent = '—';
  else {
    const begin = active.startMs, end = begin + active.time.valueAsNumber;
    cueTime.textContent = (begin / 1000).toFixed(3) + ' – ' + (end / 1000).toFixed(3) + ' s';
    cue.setAttribute('aria-label', '从第 ' + (selected+1) + ' 步开始预览，' + begin + ' 至 ' + end + ' 毫秒');
    cue.parentElement.style.setProperty('--cue-center', (active.start + active.width/2) / 6 + '%');
  }
  waveLevel.hidden = shapeChanged || jumpSteps.hidden;
  if (!waveLevel.hidden) {
    waveLevel.style.left = ((active.start + active.width / 2) / 6) + '%';
    waveLevel.value = active.level.value;
    waveLevel.setAttribute('aria-valuetext', '第 ' + (selected + 1) + ' 步，强度 ' + active.level.value + '%');
  }
  intensity.disabled = duration.disabled = !active.level.validity.valid || !active.time.validity.valid;
  for (const button of times) {
    button.disabled = duration.disabled;
    button.setAttribute('aria-pressed', String(active.time.value === button.dataset.ms));
  }
  if (shapeChanged) {
    segmentInfo.textContent = '请先核对步骤数值';
    if (intensity.disabled) {
      document.querySelector('#level-value').textContent = '—';
      document.querySelector('#time-value').textContent = '—';
      return;
    }
  }
  intensity.value = active.level.value;
  duration.value = active.time.value;
  const levelText = intensity.value === '0' ? '停顿' : intensity.value + '%';
  const timeText = duration.value + ' 毫秒';
  if (!shapeChanged) segmentInfo.textContent = '第 ' + (selected+1) + ' 步 · ' + levelText + ' · ' + timeText;
  document.querySelector('#level-value').textContent = levelText;
  document.querySelector('#time-value').textContent = timeText;
  intensity.setAttribute('aria-valuetext', levelText);
  duration.setAttribute('aria-valuetext', timeText);
}
function selectStep(index) {
  if (!steps[index]) return;
  selected = index;
  highlightStep(null);
  const strip = jumpSteps.getBoundingClientRect();
  const btn = steps[selected].jump.getBoundingClientRect();
  if (btn.left < strip.left || btn.right > strip.right || btn.top < strip.top || btn.bottom > strip.bottom)
    steps[selected].jump.scrollIntoView({block:'nearest', inline:'nearest'});
}
previous.onclick = () => selectStep(selected - 1);
following.onclick = () => selectStep(selected + 1);
for (const [slider, key] of [[intensity,'level'], [waveLevel,'level'], [duration,'time']]) {
  let startingEdit = true;
  slider.addEventListener('input', () => {
    if (startingEdit) recordEdit();
    startingEdit = false;
    steps[selected][key].value = slider.value;
    editorDirty = true;
    refresh(true);
  });
  slider.addEventListener('change', () => { startingEdit = true; });
  slider.addEventListener('blur', () => { startingEdit = true; });
}
list.addEventListener('focusin', event => highlightStep(event.target));
function addRow(step) {
  const row = document.createElement('fieldset');
  const title = document.createElement('legend');
  row.append(title);
  const level = field(row,'强度（%）',step.value,0,100);
  const time = field(row,'时长（毫秒）',step.durationMs,100,30000);
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.textContent = '−';
  remove.addEventListener('click', () => {
    const index = steps.findIndex(s => s.row === row);
    if (index < 0 || steps.length === 1) return;
    recordEdit();
    steps.splice(index,1);
    row.remove();
    updateRows();
    editorDirty = true;
    refresh(true);
    steps[Math.min(index,steps.length-1)].level.focus();
  });
  row.append(remove);
  list.append(row);
  const jump = document.createElement('button');
  jump.type = 'button';
  jump.addEventListener('click', () => {
    if (matchMedia('(max-width:999px)').matches) {
      // Keep the selected waveform and sliders together on a single-column screen.
      selectStep(steps.findIndex(step => step.row === row));
      return;
    }
    level.focus();
    level.select();
  });
  steps.push({row,title,level,time,remove,jump});
}
function updateRows() {
  if (moveTarget.options.length !== steps.length + 1) {
    moveTarget.replaceChildren(new Option('移动到…', ''), ...steps.map((_, i) => new Option('第 ' + (i+1) + ' 步', String(i))));
  }
  moveTarget.disabled = steps.length < 2;
  moveTarget.value = '';
  jumpSteps.replaceChildren(...steps.map(step => step.jump));
  steps.forEach(({title,remove},index) => {
    title.textContent = '步骤 ' + (index + 1);
    remove.setAttribute('aria-label','移除步骤 ' + (index + 1));
    remove.disabled = steps.length === 1;
  });
  openSplit.disabled = addStep.disabled = splitButton.disabled = copyStep.disabled = pauseStep.disabled = steps.length >= 64;
  copyState.textContent = '';
  document.querySelector('#step-count').textContent = steps.length + ' 步，最多 64 步';
}
preset.steps.forEach(addRow);
updateRows();
const form = document.querySelector('form');
const cyclesInput = document.querySelector('#cycles');
let editorDirty=false;
const selector = document.querySelector('#pattern-select');
let patterns = [{...preset,id:newId()}];
let active = 0;
let shapeChanged = true;
let preferences = {defaultIntensity:20,defaultDurationMs:1000};
const patternName = document.querySelector('#pattern-name');
patternName.value = preset.name;
const status = document.querySelector('#file-status');
// Keep only plain values, including incomplete number fields. No DOM nodes or device commands.
const undoButton = document.querySelector('#undo-edit');
const redoButton = document.querySelector('#redo-edit');
const undo = [], redo = [];
const refreshComparison = bindRhythmComparison(() => {
  const {draft,cycles} = readDraft();
  return {steps:draft,cycles};
}, steps => showPattern({name:patternName.value,cycles:cyclesInput.value,steps},{asEdit:true,focus:false}));
let beforeFocus = null;
function snapshot() {
  return {name:patternName.value, cycles:cyclesInput.value, selected,
    steps:steps.map(({level,time})=>({value:level.value,durationMs:time.value}))};
}
function updateHistory() {
  undoButton.disabled = !undo.length;
  redoButton.disabled = !redo.length;
}
function recordEdit(previous = snapshot()) {
  undo.push(previous);
  if (undo.length > 40) undo.shift();
  redo.length = 0;
  updateHistory();
}
// One undo record per field visit, including spinner buttons and paste.
form.addEventListener('focusin', event => {
  beforeFocus = event.target instanceof HTMLInputElement ? snapshot() : null;
});
form.addEventListener('focusout', () => { beforeFocus = null; });
function restore(from, to) {
  if (!from.length) return;
  to.push(snapshot());
  const saved = from.pop();
  patternName.value = saved.name;
  cyclesInput.value = saved.cycles;
  steps.length = 0;
  list.replaceChildren();
  saved.steps.forEach(addRow);
  selected = saved.selected;
  editorDirty = true;
  beforeFocus = null;
  updateRows();
  updateHistory();
  refresh(true);
  copyState.textContent = '';
  status.textContent = from === undo ? '已撤销上一步' : '已重做上一步';
}
undoButton.onclick = () => restore(undo, redo);
redoButton.onclick = () => restore(redo, undo);
form.addEventListener('input', () => { copyState.textContent = ''; });
function reorderStep(destination) {
  if (destination === selected || !steps[destination] || !form.reportValidity()) return false;
  recordEdit();
  const from = selected;
  const [step] = steps.splice(from, 1);
  steps.splice(destination, 0, step);
  if (from < destination) steps[destination-1].row.after(step.row);
  else steps[destination+1].row.before(step.row);
  selected = destination;
  updateRows();
  editorDirty = true;
  refresh(true);
  selectStep(destination);
  copyState.textContent = '第 ' + (from+1) + ' 步已移到第 ' + (destination+1) + ' 步，可撤销';
  return true;
}
moveTarget.onchange = () => {
  if (moveTarget.value !== '') reorderStep(Number(moveTarget.value));
  moveTarget.value = '';
};
list.addEventListener('keydown', event => {
  if (event.altKey && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.isComposing &&
      (event.key === 'ArrowUp' || event.key === 'ArrowDown') && event.target instanceof HTMLInputElement) {
    event.preventDefault();
    const field = event.target;
    if (!event.repeat && reorderStep(selected + (event.key === 'ArrowUp' ? -1 : 1))) field.focus();
    return;
  }
  if (event.key !== 'Enter' || event.shiftKey === event.altKey || event.ctrlKey || event.metaKey ||
      event.isComposing || !(event.target instanceof HTMLInputElement)) return;
  event.preventDefault();
  const time = event.target === steps[selected].time;
  const count = steps.length;
  if (!event.repeat) (event.altKey ? splitButton : copyStep).click();
  if (steps.length > count) (time ? steps[selected].time : steps[selected].level).focus();
});
copyStep.onclick = () => insertStep('copy');
pauseStep.onclick = () => insertStep('pause');
splitButton.onclick = () => insertStep('split');
function arrangeCycle(reverse) {
  if (steps.length < 2 || (!reverse && !selected) || !form.reportValidity()) return;
  const {draft,cycles} = readDraft();
  try { validatedPeriod(draft,cycles); }
  catch (error) { copyState.textContent = error.message; return; }
  recordEdit();
  const from = selected;
  if (reverse) steps.reverse();
  else steps.push(...steps.splice(0,from));
  selected = reverse ? steps.length - 1 - from : 0;
  list.replaceChildren(...steps.map(step => step.row));
  updateRows();
  editorDirty = true;
  refresh(true);
  selectStep(selected);
  copyState.textContent = '原第 ' + (from + 1) + ' 步现为第 ' + (selected + 1) + ' 步，整轮时长不变';
  undoButton.focus({preventScroll:true});
}
document.querySelector('#rotate-steps').onclick = () => arrangeCycle(false);
document.querySelector('#reverse-steps').onclick = () => arrangeCycle(true);
mergeButton.onclick = () => {
  if (!selected || !form.reportValidity()) return;
  const {draft,cycles} = readDraft();
  let merged;
  try {
    merged = mergeSteps(draft[selected-1],draft[selected]);
    draft.splice(selected-1,2,merged);
    validatedPeriod(draft,cycles);
  } catch (error) { copyState.textContent = error.message; return; }
  recordEdit();
  steps.splice(selected,1)[0].row.remove();
  selected--;
  steps[selected].time.value = String(merged.durationMs);
  updateRows();
  editorDirty = true;
  refresh(true);
  selectStep(selected);
  copyState.textContent = '已合并为 ' + merged.durationMs + ' 毫秒';
  undoButton.focus({preventScroll:true});
};
function insertStep(mode, first) {
  const split = mode === 'split';
  if (steps.length >= 64 || !form.reportValidity()) return;
  const {draft,cycles} = readDraft();
  const index = selected + 1;
  try {
    if (split) draft.splice(selected,1,...splitStep(draft[selected], first));
    else if (mode === 'pause') draft.splice(index,0,{value:0,durationMs:preferences.defaultDurationMs});
    else draft.splice(index,0,{...draft[selected]});
    validatedPeriod(draft, cycles);
  }
  catch (error) { copyState.textContent = error.message; return; }
  recordEdit();
  if (split) steps[selected].time.value = String(draft[selected].durationMs);
  addRow(draft[index]);
  const copy = steps.pop();
  steps.splice(index,0,copy);
  steps[selected].row.after(copy.row);
  selected = index;
  updateRows();
  editorDirty = true;
  refresh(true);
  selectStep(index);
  status.textContent = '';
  if (split) copyState.textContent = '已拆成 ' + draft[index-1].durationMs + ' 和 ' + draft[index].durationMs + ' 毫秒';
  else if (mode === 'pause') copyState.textContent = '已插入 ' + draft[index].durationMs + ' 毫秒停顿，可调整时长或撤销';
  else copyState.textContent = '已插入第 ' + (index+1) + ' 步，可撤销';
  if (copyStep.disabled) undoButton.focus({preventScroll:true});
}
addStep.addEventListener('click', () => {
  if (steps.length >= 64) return;
  recordEdit();
  addRow({value:preferences.defaultIntensity,durationMs:preferences.defaultDurationMs});
  updateRows();
  editorDirty = true;
  refresh(true);
  steps.at(-1).level.focus();
});
const libraryButton = document.querySelector('#export-library');
const fieldError = document.createElement('p');
fieldError.id = 'step-error';
fieldError.setAttribute('role','alert');
let invalidField;
function explainField(field) {
  if (invalidField && invalidField !== field) {
    invalidField.removeAttribute('aria-invalid');
    invalidField.removeAttribute('aria-describedby');
  }
  invalidField = field;
  if (!field) {
    fieldError.hidden = true;
    return;
  }
  const index = steps.findIndex(step => step.level === field || step.time === field);
  const title = index < 0 ? '总轮数' : '第 '+(index+1)+' 步的'+(steps[index].level === field ? '强度' : '时长（毫秒）');
  const message = field === patternName ? '请填写节奏名称。' : title+'应为 '+field.min+' 至 '+field.max+' 的整数。';
  const parent = field.closest('fieldset') || field.closest('label');
  if (fieldError.parentElement !== parent) parent.append(fieldError);
  field.setAttribute('aria-invalid','true');
  field.setAttribute('aria-describedby','step-error');
  fieldError.hidden = false;
  if (fieldError.textContent !== message) fieldError.textContent = message;
  clear(message);
}
const play = document.querySelector('#play');
const playLabel = document.querySelector('#play-label');
const rewind = document.querySelector('#rewind');
const playhead = document.querySelector('#playhead');
const scrub = document.querySelector('#scrub');
const clock = document.querySelector('#clock');
const playStatus = document.querySelector('#play-status');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let track = null, frame = 0, timer = 0, running = false, started = 0, elapsed = 0;
let lit = null;
function pausePlayback(at) {
  running = false;
  cancelAnimationFrame(frame);
  clearTimeout(timer);
  play.removeAttribute('data-playing');
  if (at !== undefined && track) paintPlayback(at);
  playLabel.textContent = !track || elapsed === 0 ? '播放' : elapsed >= track.total ? '重播' : '继续';
}
function resetPlayback() {
  elapsed = 0;
  pausePlayback();
  track = null;
  lit?.removeAttribute('data-playing');
  lit = null;
  playhead.setAttribute('visibility','hidden');
  playStatus.textContent = '';
  clock.textContent = '0 秒';
  scrub.value = '0';
  scrub.removeAttribute('aria-valuetext');
  rewind.disabled = play.disabled = scrub.disabled = true;
}
function paintPlayback(ms) {
  const {draft,period,cycles,total} = track;
  elapsed = Math.max(0, Math.min(total, Math.round(ms)));
  const {cycle,index,within,remaining} = playbackPosition(draft,period,cycles,elapsed);
  const next = steps[index].jump;
  if (lit !== next) {
    lit?.removeAttribute('data-playing');
    lit = next;
    lit.setAttribute('data-playing','');
  }
  const description = '第 '+cycle+' 轮 · 步骤 '+(index+1)+' · '+(draft[index].value ? draft[index].value+'%' : '停顿');
  if (playStatus.textContent !== description) playStatus.textContent = description;
  const time = running && elapsed < total
    ? (Math.floor(elapsed/100)/10).toFixed(1)+' 秒' : elapsed/1000+' 秒';
  if (clock.textContent !== time || elapsed === total || !running || reduceMotion.matches) {
    clock.textContent = time;
    scrub.value = String(elapsed);
    scrub.setAttribute('aria-valuetext',time+'，'+description);
  }
  playhead.setAttribute('visibility','visible');
  playhead.setAttribute('transform','translate('+(600*within/period)+' 0)');
  const atStart = elapsed === 0 && !running;
  if (rewind.disabled !== atStart) rewind.disabled = atStart;
  return remaining;
}
function tick() {
  if (!running) return;
  const remaining = paintPlayback(performance.now()-started);
  if (elapsed >= track.total) { pausePlayback(); return; }
  // Reduced motion moves only on a step boundary. Neither clock accumulates drift.
  if (reduceMotion.matches) timer = setTimeout(tick, Math.max(1, remaining));
  else frame = requestAnimationFrame(tick);
}
function pauseAtCurrentTime() {
  if (!running) return;
  pausePlayback(performance.now()-started);
}
play.onclick = () => {
  if (running) { pauseAtCurrentTime(); return; }
  if (!track || document.hidden) return;
  if (elapsed >= track.total) elapsed = 0;
  running = true;
  playLabel.textContent = '暂停';
  play.setAttribute('data-playing','');
  started = performance.now()-elapsed;
  tick();
};
cue.onclick = () => {
  if (!track || shapeChanged || document.hidden) return;
  // Use the same clock as the full preview. Never start a second animation loop.
  pausePlayback(steps[selected].startMs);
  play.click();
};
rewind.onclick = () => pausePlayback(0);
scrub.oninput = () => pausePlayback(scrub.valueAsNumber);
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseAtCurrentTime(); });
window.addEventListener('pagehide', pauseAtCurrentTime);
reduceMotion.addEventListener('change', pauseAtCurrentTime);

const peakTarget = document.querySelector('#peak-target');
const peakSource = document.querySelector('#peak-source');
const peakOutput = document.querySelector('#peak-output');
const peakApply = document.querySelector('#apply-peak');
let originalPeak = 0;
peakTarget.oninput = event => {
  event.stopPropagation();
  peakOutput.textContent = peakTarget.value + '%';
  peakApply.disabled = !originalPeak || peakTarget.valueAsNumber === originalPeak;
};
function resetPeak(peak) {
  originalPeak = peak > 0 && peak <= 100 ? peak : 0;
  peakSource.textContent = originalPeak ? '当前峰值 ' + peak + '%' : peak === 0 ? '全是停顿' : '请核对强度';
  peakTarget.disabled = !originalPeak;
  peakTarget.value = String(originalPeak || 1);
  peakOutput.textContent = originalPeak ? originalPeak + '%' : '—';
  peakApply.disabled = true;
}
peakApply.onclick = () => {
  if (!form.reportValidity()) return;
  try {
    const {draft, cycles} = readDraft();
    const next = scalePeak(draft, cycles, peakTarget.valueAsNumber);
    recordEdit();
    next.forEach((step,i) => { steps[i].level.value = String(step.value); });
    editorDirty = true;
    refresh(true);
    status.textContent = '已调整整段强度，可用撤销还原。';
    peakTarget.focus({preventScroll:true});
  } catch (error) { status.textContent = error.message; }
};
function refresh(changed) {
  resetPlayback();
  shapeChanged ||= changed;
  const invalid = form.querySelector('input:invalid');
  explainField(invalid);
  if (!invalid && form.checkValidity()) preview(true);
}
function clear(message) {
  resetPeak(NaN);
  resetPlayback();
  dividers.removeAttribute('d');
  jumpSteps.hidden = true;
  document.getElementById('rhythm-guide').hidden = true;
  shapeChanged = true;
  document.querySelector('#trace-fill').removeAttribute('d');
  document.querySelector('#selected-trace').removeAttribute('d');
  trace.style.visibility = 'hidden';
  axis.hidden = true;
  highlightStep(null);
  platformPreview.hidden = true;
  exportButton.disabled = appleButton.disabled = libraryButton.disabled = true;
  appleTiming.textContent = '';
  omittedTail.setAttribute('width', '0');
  lensDuration.textContent = '等待有效节奏';
  output.textContent = message;
}
function readDraft() {
  return {
    draft: steps.map(step => ({value:step.level.valueAsNumber, durationMs:step.time.valueAsNumber})),
    cycles: cyclesInput.valueAsNumber,
  };
}
const cycleInput=document.querySelector('#cycle-ms');
cycleInput.onkeydown=event=>{
  if(event.key==='Enter'&&!event.isComposing){event.preventDefault();document.querySelector('#fit-cycle').click();}
};
document.querySelector('#fit-cycle').onclick=()=>fitCycle(false);
document.querySelector('#fit-pulses').onclick=()=>fitCycle(true);
function fitCycle(keepPauses) {
  const raw=cycleInput.value.trim();
  adjustTime(null,/^\d{1,6}$/.test(raw)?Number(raw):NaN,keepPauses);
}
function adjustTime(percent,target,keepPauses=false) {
  const {draft,cycles}=readDraft();
  try {
    const next=percent===null?fitPeriod(draft,cycles,target,keepPauses):retimeSteps(draft,cycles,percent);
    if(next.every((step,i)=>step.durationMs===draft[i].durationMs)){
      status.textContent='每轮已经是 '+target+' 毫秒。';return;
    }
    recordEdit();
    next.forEach((step,index)=>{ steps[index].time.value=String(step.durationMs); });
    editorDirty=true;
    refresh(true);
    status.textContent=percent===null?(keepPauses?'停顿时长不变。':'')+'每轮 '+target+' 毫秒，共 '+target*cycles+' 毫秒。可用撤销还原。':'每一步和停顿已同步调整，强度不变。可用撤销还原。';
  } catch(error) { status.textContent=error.message; }
}
document.querySelector('#shorten').onclick=()=>adjustTime(80);
document.querySelector('#lengthen').onclick=()=>adjustTime(120);
function download(value, filename) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value)], {type:'application/json'}));
  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    if (filename === 'haptic-studio-library.json') editorDirty = false;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
function showRhythm(data, period) {
  const peak = Math.max(...data.map(step => step.value));
  const rest = data.reduce((sum, step) => sum + (step.value === 0 ? step.durationMs : 0), 0);
  const pulse = period - rest;
  const meter = document.getElementById('pulse-share');
  meter.max = period;
  meter.value = pulse;
  document.getElementById('pulse-duration').textContent = '每轮振动 ' + pulse / 1000 + ' 秒';
  for (const isRest of [false, true]) {
    const target = document.getElementById(isRest ? 'rest-jump' : 'peak-jump');
    target.disabled = isRest ? !rest : !peak;
    target.textContent = isRest ? (rest ? '停顿 ' + rest / 1000 + ' 秒 ↗' : '无停顿') : (peak ? '峰值 ' + peak + '% ↗' : '无振动');
    target.onclick = () => {
      for (let distance = 1; distance <= data.length; distance++) {
        const pos = (selected + distance) % data.length;
        if (data[pos].value === (isRest ? 0 : peak)) { selectStep(pos); break; }
      }
    };
  }
  document.getElementById('rhythm-guide').hidden = false;
}
function preview(validForm = false) {
  refreshComparison();
  if (!validForm && !form.reportValidity()) return null;
  const {draft, cycles} = readDraft();
  let period;
  try {
    period = validatedPeriod(draft, cycles);
  } catch (error) {
    clear(error.message);
    return null;
  }
  const total = period * cycles;
  if (!track) {
    track = {draft,period,cycles,total};
    scrub.max = String(total);
    play.disabled = scrub.disabled = false;
  }
  if (shapeChanged) {
    resetPeak(Math.max(...draft.map(step => step.value)));
    showRhythm(draft, period);
    let elapsed=0;
    const points = ['M0 120'];
    // Share rows across edits so typing in one field keeps the other cells intact.
    while (platformRows.rows.length > draft.length) platformRows.deleteRow(-1);
    draft.forEach(({value,durationMs},index)=>{
      const jump = steps[index].jump;
      const label = '步骤 '+(index+1)+'，强度 '+value+'%，'+durationMs+' 毫秒';
      if (jump.getAttribute('aria-label') !== label) {
        jump.setAttribute('aria-label',label);
        jump.textContent = String(index+1).padStart(2,'0')+' · '+value+'%';
      }
      steps[index].startMs = elapsed;
      steps[index].start = 600*elapsed/period;
      steps[index].width = 600*durationMs/period;
      elapsed += durationMs;
      points.push('V'+(120-value),'H'+(600*elapsed/period).toFixed(2));
      const row = platformRows.rows[index] ?? platformRows.insertRow();
      [index+1,durationMs,amplitude(value),value ? value / 100 : '停顿'].forEach((number,column) => {
        const cell = row.cells[column] ?? row.insertCell();
        const text = String(number);
        if (cell.textContent !== text) cell.textContent = text;
      });
    });
    dividers.setAttribute('d',steps.slice(1).map(({start}) => 'M'+start+' 20V120').join(' '));
    const line=points.join(' ');
    trace.setAttribute('d',line);
    for (const fill of scope.querySelectorAll('#trace-fill, #selected-trace')) fill.setAttribute('d',line+'V120H0Z');
    document.querySelector('#midpoint').textContent = period/2000+' 秒';
    document.querySelector('#endpoint').textContent = period/1000+' 秒';
    shapeChanged = false;
  }
  jumpSteps.hidden = false;
  trace.style.visibility = '';
  axis.hidden = false;
  highlightStep(document.activeElement);
  output.textContent = `每轮 ${period/1000} 秒 × ${cycles} 轮 · 共 ${total/1000} 秒`;
  const pause = trailingPauseMs(draft);
  appleButton.disabled = pause === period;
  appleTiming.textContent = appleButton.disabled
    ? '当前只有停顿。把至少一步的强度调到 0 以上，即可导出 Apple 文件。'
    : pause ? `Apple 文件在第 ${(total-pause)/1000} 秒结束，末尾 ${pause/1000} 秒停顿不写入文件。`
            : `两个平台的节奏都在第 ${total/1000} 秒结束。`;
  platformSummary.textContent = `Android 共 ${draft.length * cycles} 步，Apple 共 ${draft.filter(step=>step.value>0).length * cycles} 段振动。停顿通过时间间隔保留。`;
  exportButton.disabled = libraryButton.disabled = false;
  platformPreview.hidden = false;
  showFileEnd();
  return {draft, cycles};
}
function exportCurrent(convert, filename) {
  const params = preview();
  if (!params) return;
  try {
    download(convert(params.draft, params.cycles), filename);
  } catch (error) { output.textContent=error.message; }
}
exportButton.onclick = () => exportCurrent(androidWaveform, 'android-waveform.json');
appleButton.onclick = () => exportCurrent(appleHapticPattern, 'haptic-pattern.ahap');
form.addEventListener('input', event => {
  if (event.target === cycleInput || event.target === selector || event.target === moveTarget) return;
  if (beforeFocus) {
    recordEdit(beforeFocus);
    beforeFocus = null;
  }
  editorDirty = true;
  refresh(list.contains(event.target));
});
form.addEventListener('submit',event=>{
  event.preventDefault();
  preview(true);
  output.scrollIntoView({block:'nearest'});
});
preview();

function keepCurrent() {
  if (!form.reportValidity()) return false;
  try {
    const name = patternName.value.trim();
    if (!name || /[\u0000-\u001f\u007f]/u.test(name)) throw Error('请填写节奏名称。');
    const {draft,cycles} = readDraft();
    validatedPeriod(draft,cycles);
    patterns[active] = {id:patterns[active].id,name,cycles,steps:draft};
    if (selector.options.length) selector.options[active].textContent = label(patterns[active],active);
    return true;
  } catch (error) { output.textContent=error.message; return false; }
}
libraryButton.addEventListener('click', () => {
  if (keepCurrent()) download({version:1,preferences,patterns}, 'haptic-studio-library.json');
});
function label(pattern,index) {return (index+1)+' / '+patterns.length+' · '+pattern.name;}
selector.addEventListener('change', () => {
  const next = selector.selectedIndex;
  if (!keepCurrent()) { selector.selectedIndex=active; return; }
  active = next;
  showPattern(patterns[active]);
});

const examples={
 wave:{name:'轻微起伏',values:[0,10,20,0],durations:[1000,1000,1000,1000]},
 double:{name:'双击提醒',values:[25,0,16,0],durations:[200,200,200,600]},
 pulse:{name:'规律间歇',values:[18,0,18,0],durations:[600,600,600,600]},
};
const gallery=document.querySelector('#template-gallery');
const addTemplate=document.querySelector('#template-add');
const directDouble=new URLSearchParams(location.search).get('case')==='double';
const templateChoice=document.querySelector('#template-choice');
if(directDouble)templateChoice.value='double';
templateChoice.addEventListener('change',describeTemplate);
function templatePattern(){
  const example=examples[templateChoice.value];
  return {name:example.name,cycles:1,
    steps:example.values.map((value,i)=>({value,durationMs:example.durations[i]}))};
}
function describeTemplate(){
  for(const button of gallery.children)button.setAttribute('aria-pressed',String(button.value===templateChoice.value));
  const e=examples[templateChoice.value];
  document.querySelector('#template-detail').textContent=e.name+' · 最高 '+Math.max(...e.values)+'% · '+
    e.durations.map((ms,i)=>(e.values[i]?'振动':'停顿')+ms+' ms').join(' → ');
}
for(const option of templateChoice.options){
  const key=option.value, example=examples[key];
  const button=document.createElement('button');
  button.type='button';
  button.value=key;
  const strip=document.createElement('span');
  strip.setAttribute('aria-hidden','true');
  const duration=example.durations.reduce((sum,n)=>sum+n,0);
  for(const [index,ms] of example.durations.entries()){
    const bar=document.createElement('i');
    bar.style.flexGrow=ms;
    bar.style.height=Math.max(2,example.values[index]*1.35)+'px';
    strip.append(bar);
  }
  const time=document.createElement('small');
  time.textContent=duration/1000+' s';
  button.append(option.textContent,time,strip);
  button.onclick=()=>{templateChoice.value=key;describeTemplate();};
  gallery.append(button);
}
addTemplate.onclick=()=>{
  if(patterns.length>=patternLimit || !keepCurrent())return;
  patterns.push({...templatePattern(),id:newId()});
  active=patterns.length-1;
  editorDirty=true;
  syncLibrary();
  play.focus();
  play.scrollIntoView({block:'center'});
  status.textContent='已添加「'+examples[templateChoice.value].name+'」。原节奏已保留，可切换查看。';
};
function replacePattern(library) {
  if (editorDirty && !window.confirm('打开文件会替换所有尚未保存的节奏。继续吗？')) {
    status.textContent = '已取消，当前节奏已保留。';
    return;
  }
  patterns = library.patterns;
  preferences = library.preferences;
  active = 0;
  editorDirty = false;
  syncLibrary();
}
const newPattern = document.querySelector('#new-pattern');
const copyPattern = document.querySelector('#copy-pattern');
const removePattern = document.querySelector('#remove-pattern');
function syncLibrary() {
  selector.replaceChildren(...patterns.map((pattern,i)=>new Option(label(pattern,i),pattern.id)));
  selector.selectedIndex = active;
  selector.parentElement.hidden = patterns.length < 2;
  newPattern.disabled = copyPattern.disabled = addTemplate.disabled = patterns.length >= patternLimit;
  removePattern.disabled = patterns.length === 1;
  document.querySelector('#library-hint').textContent = patterns.length >= patternLimit
    ? '已有 20 条节奏。请先保存文件，再移除不需要的节奏。'
    : '切换时保留修改，关闭前请保存全部节奏。';
  showPattern(patterns[active]);
}
function appendPattern(duplicate) {
  if (patterns.length >= patternLimit || !keepCurrent()) return;
  const source = patterns[active];
  patterns.push(duplicate ? {
    ...source, id:newId(), name:copyName(source.name,patterns),
    steps:source.steps.map(step=>({...step}))
  } : {
    id:newId(), name:'新节奏', cycles:1,
    steps:[{value:preferences.defaultIntensity,durationMs:preferences.defaultDurationMs}]
  });
  active = patterns.length-1;
  editorDirty = true;
  syncLibrary();
  patternName.focus();
  patternName.select();
  status.textContent = (duplicate ? '已复制当前节奏' : '已新建节奏')+'，请为它命名并保存全部节奏。';
}
newPattern.onclick = () => appendPattern(false);
copyPattern.onclick = () => appendPattern(true);
removePattern.onclick = () => {
  if (patterns.length < 2 || !confirm('从当前列表移除「'+(patternName.value.trim()||patterns[active].name)+'」和它的修改？原文件不受影响。')) return;
  patterns.splice(active,1);
  active = Math.min(active,patterns.length-1);
  editorDirty = true;
  syncLibrary();
  status.textContent = '已移除。当前为「'+patterns[active].name+'」，保存全部节奏后生效。';
};
function showPattern(pattern, { asEdit = false, focus = true } = {}) {
  if (asEdit) {
    recordEdit();
    editorDirty = true;
  } else {
    undo.length = redo.length = 0;
    updateHistory();
  }
  selected = 0;
  resetPlayback();
  beforeFocus = null;
  copyState.textContent = '';
  shapeChanged = true;
  patternName.value = pattern.name;
  cyclesInput.value = pattern.cycles;
  list.replaceChildren();
  steps.length = 0;
  explainField(null);
  pattern.steps.forEach(addRow);
  updateRows();
  preview();
  status.textContent = '已载入「' + pattern.name + '」 · ' + steps.length + ' 步';
  if(focus)steps[0].level.focus();
}
document.querySelector('#template-load').addEventListener('click',()=>{
  if (editorDirty && !confirm('用示例替换当前节奏？其他节奏会保留。')) return;
  const pattern=templatePattern();
  showPattern(pattern,{asEdit:true});
  status.textContent='已套用「'+pattern.name+'」，可撤销。';
});
const picker = document.querySelector('#open-file');
const openButton = document.querySelector('#open-library');
openButton.addEventListener('click',()=>picker.click());
picker.addEventListener('change',async()=>{
  const file = picker.files[0];
  picker.value = '';
  if (!file || openButton.disabled) return;
  openButton.disabled = true;
  status.textContent = '正在打开节奏文件…';
  try {
    if (file.size > maxFileBytes) throw Error('文件太大，请选择不超过 128 KiB 的节奏文件。');
    const text = new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    replacePattern(readLibrary(text));
  } catch (error) {
    const message = error instanceof SyntaxError || error instanceof TypeError
      ? '文件格式不对，请打开用“保存全部节奏”下载的 JSON 文件。' : error.message;
    status.textContent = message + ' 当前节奏已保留。';
  } finally {
    openButton.disabled = false;
  }
});
window.addEventListener('beforeunload',event=>{if(editorDirty){event.preventDefault();event.returnValue='';}});
describeTemplate();
if(directDouble){
  patterns[0]={...templatePattern(),id:patterns[0].id};
  showPattern(patterns[0],{focus:false});
}

// crypto.randomUUID exists only on HTTPS and localhost; a copy opened from another host still has to export.
function newId() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40; bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;
}

// Ctrl/⌘ + Enter plays or pauses, Ctrl/⌘ + S exports the library file, with Shift the Android parameters.
window.addEventListener('keydown', event => {
  if (splitDialog.open) return;
  if (event.target === document.body && !event.defaultPrevented && !event.isComposing &&
      !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
    if (event.code === 'Space') { event.preventDefault(); if (!event.repeat) play.click(); }
    if (event.key === 'ArrowLeft') selectStep(selected - 1);
    if (event.key === 'ArrowRight') selectStep(selected + 1);
    return;
  }
  if (event.isComposing || event.repeat || !(event.ctrlKey || event.metaKey) || event.altKey) return;
  const key = event.key.toLowerCase();
  // Range controls have no native text history. Keep text and number fields native.
  const slider = event.target === intensity || event.target === duration;
  const redo = key === 'y' && event.ctrlKey && !event.shiftKey;
  if ((key === 'z' || redo) && (slider || !event.target.closest?.('input,textarea,[contenteditable]'))) {
    event.preventDefault();
    (event.shiftKey || redo ? redoButton : undoButton).click();
  } else if (key === 'enter' && !event.shiftKey) { event.preventDefault(); if (play.disabled) preview(); else play.click(); }
  else if (key === 'o' && !event.shiftKey) { event.preventDefault(); openButton.click(); }
  else if (key === 's') { event.preventDefault(); (event.shiftKey ? exportButton : libraryButton).click(); }
});

// Appearance follows the system until the reader chooses; only that choice is stored.
const themeToggle = document.querySelector('#theme-toggle');
const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
let chosenTheme = null;
try { const saved = localStorage.getItem('haptic.editor.theme'); if (saved === 'dark' || saved === 'light') chosenTheme = saved; } catch {}
function paintTheme() {
  const theme = chosenTheme || (darkQuery.matches ? 'dark' : 'light');
  if (chosenTheme) document.documentElement.dataset.theme = chosenTheme;
  themeToggle.dataset.shows = theme;
  themeToggle.setAttribute('aria-label', theme === 'dark' ? '切换到浅色外观' : '切换到深色外观');
}
themeToggle.addEventListener('click', () => {
  chosenTheme = themeToggle.dataset.shows === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('haptic.editor.theme', chosenTheme); } catch {}
  paintTheme();
});
darkQuery.addEventListener('change', paintTheme);
paintTheme();
