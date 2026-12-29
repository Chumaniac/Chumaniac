import { bindRhythmComparison, scalePeak, fitPeriod, mergeSteps, splitStep, retimeSteps, androidWaveform, appleHapticPattern, trailingPauseMs, copyName } from './android-waveform.ts';
import type { StudioState } from '../core.ts';
import type { Persisted, PatternDraft, Library, Pattern } from '../schema.ts';

function el<T extends HTMLElement = HTMLElement>(id: string): T {
  const element = document.getElementById(id); if (!element) throw new Error(`Missing local view: ${id}`); return element as T;
}
const input = (id: string) => el<HTMLInputElement>(id);
const select = (id: string) => el<HTMLSelectElement>(id);
const button = (id: string) => el<HTMLButtonElement>(id);
function text(tag: string, content: string, className?: string): HTMLElement {
  const element = document.createElement(tag); element.textContent = content; if (className) element.className = className; return element;
}
type ResponseData = { state?: StudioState; library?: Persisted; revision?: number; session?: string; csrf?: string; error?: { code: string; message: string }; preview?: { patterns: number; steps: number } };
class RequestError extends Error { code: string; constructor(code: string, message: string) { super(message); this.code = code; } }
let session = ''; let csrf = ''; let state: StudioState | null = null; let library: Persisted | null = null;
let draft: PatternDraft = { name: '新模式', cycles: 1, steps: [{ value: 20, durationMs: 1000 }] };
let draftRevision = 0; let preferencesRevision = 0; let dirty = false; let preferencesDirty = false;
let stateVersion = 0;
let online = false; let busy = false; let generation = 0; let lastHeartbeat = 0; let lastEvent = -1;
let pollTimer: ReturnType<typeof setTimeout> | undefined; let outputTimer: ReturnType<typeof setTimeout> | undefined;
let outputRunning = false; let destroying = false; let hiddenReleased = false;
const pendingOutputs = new Map<string, { id: string; channel: number; epoch: number; sequence: number; value: number }>();
const sequences = new Map<string, number>();
const objectUrls = new Map<string, ReturnType<typeof setTimeout>>();
const deviceViews = new Map<string, HTMLElement>();
const translations: Record<string, string> = { claim: '获取本地控制权', release: '释放控制权', connect: '连接虚拟设备', disconnect: '断开虚拟设备', arm: '启用虚拟控制', output: '调整模拟强度', stop: '停止并锁定控制', play: '开始模式播放', pause: '暂停并归零', resume: '继续模式播放', complete: '播放完成并锁定', 'lease-expired': '会话失效并归零', shutdown: '关闭本地工作台', 'library-save': '模式已保存', 'library-delete': '模式已删除', import: '资料导入完成', preferences: '偏好已保存' };

function notify(message: string): void { el('notice').textContent = message; el('notice').hidden = false; }
function fail(error: unknown): void {
  el('error').textContent = error instanceof Error ? error.message : '操作失败，请重试。'; el('error').hidden = false;
}
function clearError(): void { el('error').hidden = true; }
function headers(json = false): Record<string, string> {
  return { 'x-studio-session': session, ...(json ? { 'content-type': 'application/json', 'x-csrf-token': csrf } : {}) };
}
async function request(path: string, data?: unknown, apply = true): Promise<ResponseData> {
  const expected = generation, version = stateVersion, owner = session;
  const background = path === '/api/state' || path === '/api/heartbeat';
  const requestHeaders = headers(data !== undefined);
  if (data !== undefined && library) requestHeaders['x-studio-revision'] = String(library.revision);
  const response = await fetch(path, { ...(data === undefined ? {} : { method: 'POST', body: JSON.stringify(data) }), headers: requestHeaders, cache: 'no-store', signal: AbortSignal.timeout(5000) });
  const result = await response.json() as ResponseData;
  if (owner !== session) throw new RequestError('STALE', '已切换连接，请核对当前资料。');
  // Polls and heartbeats can finish after a foreground action changed control.
  if (background && result.error?.code !== 'SESSION' && (version !== stateVersion || expected !== generation)) return {};
  if (!response.ok) {
    if (result.error?.code === 'SESSION') { online = false; state = null; clearOutputs(); renderState(); }
    throw new RequestError(result.error?.code ?? 'REQUEST', result.error?.message ?? '本地服务没有完成操作。');
  }
  if (expected !== generation) delete result.state;
  if (!background && result.state) stateVersion++;
  if (expected === generation && apply) {
    if (result.state) state = result.state;
    if (result.library) acceptLibrary(result.library);
    renderState();
  }
  return result;
}
async function action(work: () => Promise<void>, message?: string): Promise<void> {
  if (busy) return; busy = true; clearError(); renderState();
  try { await work(); if (message) notify(message); } catch (error) { fail(error); }
  finally { busy = false; renderState(); }
}
function acceptLibrary(next: Persisted, initial = false): void {
  // A delayed poll must not replace a newer write; explicit reconnect accepts a new store.
  if (!initial && library && next.revision < library.revision) return;
  const previousRevision = library?.revision;
  library = next;
  if (previousRevision !== next.revision || initial) {
    const pickerValue = select('patterns').value; const playValue = select('play-pattern').value;
    for (const id of ['patterns', 'play-pattern']) {
      const picker = select(id); picker.replaceChildren();
      if (!next.data.patterns.length) { const option = document.createElement('option'); option.value = ''; option.textContent = '模式库为空'; picker.append(option); }
      for (const pattern of next.data.patterns) { const option = document.createElement('option'); option.value = pattern.id; option.textContent = pattern.name; picker.append(option); }
    }
    if (next.data.patterns.some(item => item.id === pickerValue)) select('patterns').value = pickerValue;
    if (next.data.patterns.some(item => item.id === playValue)) select('play-pattern').value = playValue;
    el('library-summary').textContent = `已保存 ${next.data.patterns.length} / 20 个模式 · 资料版本 ${next.revision} · 保存在本机`;
    if (!preferencesDirty) renderPreferences();
    if (!dirty && !draft.id) draftRevision = next.revision;
    if (dirty && previousRevision !== undefined && previousRevision !== next.revision) notify('资料库已更新，编辑草稿已保留。若其他窗口修改了资料，请重新载入或另存为新模式。');
  }
}
function buildDeviceViews(): void {
  if (!state) return;
  for (const device of state.devices) {
    if (deviceViews.has(device.id)) continue;
    const fragment = (el<HTMLTemplateElement>('device-template').content.cloneNode(true)) as DocumentFragment;
    const card = fragment.querySelector<HTMLElement>('article')!; card.dataset.device = device.id;
    card.querySelector('[data-name]')!.textContent = device.name;
    const channels = card.querySelector('[data-channels]')!;
    for (let channel = 0; channel < device.values.length; channel++) {
      const row = text('div', '', 'device-channel'); const line = text('div', '', 'channel-line');
      const label = document.createElement('label'); label.htmlFor = `${device.id}-${channel}`; label.textContent = `虚拟通道 ${channel + 1}`;
      const output = document.createElement('output'); output.setAttribute('for', label.htmlFor); output.textContent = '0%';
      const slider = document.createElement('input'); slider.type = 'range'; slider.min = '0'; slider.max = '100'; slider.step = '1'; slider.value = '0'; slider.id = label.htmlFor; slider.dataset.channel = String(channel); slider.disabled = true;
      slider.addEventListener('input', () => {
        output.textContent = `${slider.value}%`;
        const current = state?.devices.find(item => item.id === device.id);
        if (!online || !state?.control.mine || !current?.armed || state.playback || busy) return;
        const key = `${device.id}:${channel}`; const seq = Math.max(sequences.get(key) ?? 0, current.sequence[channel] ?? 0) + 1; sequences.set(key, seq);
        pendingOutputs.set(key, { id: device.id, channel, value: Number(slider.value), epoch: current.epoch, sequence: seq }); scheduleOutput();
      });
      line.append(label, output); row.append(line, slider); channels.append(row);
    }
    card.addEventListener('click', event => {
      const target = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-action]'); if (!target || target.disabled) return;
      void action(async () => { if (target.dataset.action === 'stop' || target.dataset.action === 'disconnect') { generation++; clearOutputs(); } await request('/api/device', { id: device.id, action: target.dataset.action }); });
    });
    el('devices').append(fragment); deviceViews.set(device.id, card);
  }
}
function clearOutputs(): void {
  pendingOutputs.clear(); if (outputTimer) clearTimeout(outputTimer); outputTimer = undefined;
}
function scheduleOutput(): void {
  if (outputTimer || outputRunning || !pendingOutputs.size || destroying) return;
  outputTimer = setTimeout(() => { outputTimer = undefined; void flushOutput(); }, 100);
}
async function flushOutput(): Promise<void> {
  if (outputRunning || !online || !state?.control.mine || state.playback || busy || document.hidden) { clearOutputs(); return; }
  const item = pendingOutputs.entries().next().value;
  if (!item) return;
  pendingOutputs.delete(item[0]); outputRunning = true; const sentGeneration = generation;
  try { await request('/api/output', item[1]); }
  catch (error) { if (sentGeneration === generation) { clearOutputs(); fail(error); } }
  finally { outputRunning = false; scheduleOutput(); }
}
// Polling should not recreate text nodes or repeat live-region announcements.
function updateText(target: Element, value: string): void {
  if (target.textContent !== value) target.textContent = value;
}
const openSplit = el<HTMLButtonElement>('precise-split');
const splitDialog = el<HTMLDialogElement>('split-dialog');
const splitPoint = el<HTMLInputElement>('split-point');
const splitPreview = el<HTMLParagraphElement>('split-preview');
const splitMeter = el<HTMLMeterElement>('split-meter');
const applySplit = el<HTMLButtonElement>('apply-split');
openSplit.onclick = () => {
  if (!el<HTMLFormElement>('pattern-form').reportValidity()) return;
  const duration = draft.steps[editingStep]!.durationMs;
  if (duration < 200) {
    el('copy-state').textContent = '这一步至少要有 200 毫秒，拆开后每步才够 100 毫秒。';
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
el<HTMLButtonElement>('cancel-split').onclick = () => splitDialog.close();
el<HTMLFormElement>('split-form').onsubmit = event => {
  event.preventDefault();
  if (!splitPoint.validity.valid || openSplit.disabled) return;
  splitDialog.close();
  insertStep(true, splitPoint.valueAsNumber);
};

// Navigation only: the existing controls retain confirmation, lease and safety checks.
const stages = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-stage]'));
function locateControl(control?: HTMLElement | null) {
  if (!control || control.hidden) return;
  control.scrollIntoView({block: 'center', behavior: 'instant'});
  if (control.matches(':disabled')) {
    const context = control.closest<HTMLElement>('[data-device], .control-bar');
    if (context) { context.tabIndex = -1; context.focus({preventScroll: true}); }
  } else control.focus({preventScroll: true});
}
function stageControl(stage: string): HTMLElement | null {
  const id = select('play-target').value.split(':')[0]!;
  const card = deviceViews.get(id);
  switch (stage) {
    case 'pattern': return select('play-pattern').value ? select('play-pattern') : button('save-pattern');
    case 'claim': return state?.control.mine ? el('control-heading') : button('claim');
    case 'connect': case 'arm': return card?.querySelector<HTMLButtonElement>('[data-action="' + stage + '"]') ?? null;
    case 'play': return button('play');
    case 'monitor': return el('play-heading');
    default: return button('reconnect');
  }
}
for (const item of stages) item.onclick = () => locateControl(stageControl(item.dataset.stage!));
const locateStep = button('locate-step');
locateStep.onclick = () => locateControl(stageControl(locateStep.dataset.next!));

function renderState(): void {
  const mine = online && state?.control.mine === true;
  button('claim').disabled = !online || busy || !!state?.control.busy;
  button('release').disabled = !mine || busy;
  button('stop-all').disabled = !online;
  button('reconnect').hidden = online;
  updateText(el('control-status'), !online ? '本地服务未连接' : mine ? '此窗口拥有本地控制权' : state?.control.busy ? '其他窗口正在控制，可查看或急停' : '只读状态，获取控制权后开始');
  updateText(el('lease'), mine ? '页面可见时保持会话；离开页面停止并释放控制权。' : '每个页面独立会话，控制权不会自动转移。');
  buildDeviceViews();
  for (const [id, card] of deviceViews) {
    const device = state?.devices.find(item => item.id === id);
    updateText(card.querySelector('[data-connection]')!, !online ? '服务离线' : !device?.connected ? '未连接' : device.armed ? '已启用模拟控制' : '已连接 · 控制锁定');
    card.dataset.connection = !online ? 'offline' : !device?.connected ? 'disconnected' : device.armed ? 'armed' : 'locked';
    for (const actionName of ['connect', 'disconnect', 'arm', 'stop']) {
      const target = card.querySelector<HTMLButtonElement>(`[data-action="${actionName}"]`)!;
      target.disabled = !mine || busy || !device || (actionName === 'connect' ? device.connected : actionName === 'arm' ? !device.connected || device.armed : !device.connected);
    }
    for (const slider of card.querySelectorAll<HTMLInputElement>('input[type="range"]')) {
      const channel = Number(slider.dataset.channel); slider.disabled = !mine || busy || !device?.armed || !!state?.playback;
      if (slider.disabled || (document.activeElement !== slider && !pendingOutputs.has(`${id}:${channel}`))) slider.value = String(online && device ? device.values[channel] : 0);
      updateText(slider.previousElementSibling!.querySelector('output')!, `${slider.value}%`);
    }
  }
  const playback = online ? state?.playback : null;
  const [targetId] = select('play-target').value.split(':'); const target = state?.devices.find(item => item.id === targetId);
  button('play').disabled = !mine || busy || !!playback || !target?.armed || !select('play-pattern').value;
  const requirement = !online ? '先重新连接本地服务。' : !mine ? '先获取本地控制权。' : busy ? '等待当前操作结束。' : playback ? '当前模式播放中，可暂停或取消。' : !select('play-pattern').value ? '先在编辑器保存一个模式。' : !target?.connected ? '先连接所选虚拟设备。' : !target.armed ? '先启用所选虚拟设备的控制。' : '条件已就绪，可播放所选的已保存模式。';
  updateText(el('play-requirement'), requirement);
  const saved = !!select('play-pattern').value;
  const completed = [saved, mine, online && !!target?.connected, online && !!target?.armed];
  const next = !online ? 'reconnect' : playback ? 'monitor' : !mine ? 'claim' :
    !saved ? 'pattern' : !target?.connected ? 'connect' : !target.armed ? 'arm' : 'play';
  const labels = {reconnect:'重新连接', monitor:'查看播放', claim:'获取控制', pattern:'保存模式',
    connect:'连接设备', arm:'启用通道', play:'播放面板'};
  for (const [i, item] of stages.entries()) {
    const status = completed[i] ? 'done' : item.dataset.stage === next ? 'next' : 'waiting';
    if (item.dataset.status !== status) {
      item.dataset.status = status;
      item.setAttribute('aria-label', '定位到' + item.textContent + (status === 'done' ? '，已就绪' : status === 'next' ? '，下一步' : '，待准备'));
    }
    item.disabled = busy || (!online && i > 0);
  }
  updateText(el('ready-count'), completed.filter(Boolean).length + ' / 4');
  if (locateStep.dataset.next !== next) {
    locateStep.dataset.next = next;
    updateText(locateStep, '定位到' + labels[next] + ' ↓');
  }
  locateStep.disabled = busy;

  button('pause').disabled = !mine || busy || !playback; updateText(button('pause'), playback?.status === 'paused' ? '继续播放' : '暂停');
  button('cancel-play').disabled = !mine || busy || !playback;
  updateText(el('play-status'), playback ? `${playback.status === 'paused' ? '已暂停' : '正在播放'} · ${playback.name} · 第 ${playback.cycle + 1} 轮 / 第 ${playback.step + 1} 步` : state?.lastPlayback === 'completed' ? '播放完成，控制已锁定' : state?.lastPlayback === 'canceled' ? '播放已取消，控制已锁定' : '尚未播放');
  updateText(el('play-time'), playback ? `${(playback.elapsedMs / 1000).toFixed(1)} / ${(playback.totalMs / 1000).toFixed(1)} 秒` : state?.lastPlayback === 'completed' ? '本次播放已完成' : state?.lastPlayback === 'canceled' ? '本次播放已取消' : '等待开始');
  el<HTMLProgressElement>('play-progress').value = playback ? playback.elapsedMs / playback.totalMs * 100 : state?.lastPlayback === 'completed' ? 100 : 0;
  for (const id of ['save-pattern', 'save-preferences', 'reset-preferences', 'import-library']) button(id).disabled = !mine || busy;
  button('delete-pattern').disabled = !mine || busy || !draft.id || !!playback;
  for (const id of ['export-library', 'export-diagnostics', 'refresh-library']) button(id).disabled = !online || busy;
  el('pattern-form').inert = busy; el('preferences-form').inert = busy;
  for (const id of ['new-pattern','load-pattern','duplicate-pattern','preset-wave','preset-double','preset-pulse']) button(id).disabled = busy;
  button('add-step').disabled = busy || draft.steps.length >= 64;
  openSplit.disabled = button('split-step').disabled = button('copy-step').disabled = button('add-step').disabled;
  button('undo-copy').disabled = busy;
  select('move-step').disabled = busy || draft.steps.length < 2;
  const source = el('play-source');
  const savedName = select('play-pattern').selectedOptions[0]?.textContent;
  const targetName = playback?.name || savedName;
  const sourceLabel = targetName ? (playback ? '正在使用' : '已选保存版本') + '「' + targetName + '」' : '请先保存一个模式';
  updateText(source, dirty ? sourceLabel + '。未保存的修改不会参与播放。' : sourceLabel);
  if (source.dataset.draft !== String(dirty)) source.dataset.draft = String(dirty);
  updateText(el('draft-state'), dirty ? '草稿 · 尚未保存' : draft.id ? '已载入保存模式' : '新模式');
  if (state && lastEvent !== (state.history.at(-1)?.number ?? 0)) {
    lastEvent = state.history.at(-1)?.number ?? 0;
    const rows = filteredHistory();
    el('history').replaceChildren(...rows.reverse().map(item => text('li', `${new Date(item.at).toLocaleTimeString('zh-CN', { hour12: false })} · ${translations[item.code] ?? '本地操作'}${item.device === 'virtual-one' ? ' · 单通道设备' : item.device === 'virtual-duo' ? ' · 双通道设备' : ''}`)));
    if (!rows.length) el('history').append(text('li', '当前筛选没有操作记录。'));
    updateText(el('history-count'), `当前显示 ${rows.length} / ${state.history.length} 条；重启后清空。`);
  }
  updateText(el('resource-summary'), state ? `历史 ${state.resources.historySize} / ${state.resources.historyLimit} 条 · 活动播放 ${state.resources.activePlaybacks} · 模拟输出 ${state.resources.outputCommands} 次` : '服务离线，所有控制已禁用。');
}
function filteredHistory(): StudioState['history'] {
  const device = select('history-device').value;
  const action = select('history-action').value;
  return (state?.history ?? []).filter(item => (!device || item.device === device) && (!action || item.code === action));
}
for (const id of ['history-device', 'history-action']) select(id).addEventListener('change', () => { lastEvent = -1; renderState(); });
button('export-history').addEventListener('click', () => {
  if (!online || !state) { fail(new Error('服务离线，无法导出当前记录。')); return; }
  const rows = filteredHistory();
  download(new Blob([JSON.stringify({schema:'haptic.studio-session/v1',simulation:true,exportedAt:new Date().toISOString(),history:rows},null,2)],{type:'application/json'}),'haptic-session-history.json');
  notify(`已导出 ${rows.length} 条虚拟设备记录，不含会话凭据。`);
});
function readDraft(): PatternDraft {
  return { ...(draft.id ? { id: draft.id } : {}), name: input('pattern-name').value.trim(), cycles: Number(input('pattern-cycles').value), steps: draft.steps };
}
// Mirror the editable draft only. These controls never address a playback channel.
let editingStep = 0;
const refreshComparison = bindRhythmComparison(readDraft, steps => {
  if (busy) return;
  const previous = snapshotSteps('恢复参照', 'rhythm-save');
  draft = {...readDraft(),steps};
  dirty = true;
  editingStep = 0;
  renderEditor();
  stepUndo = previous;
  button('undo-copy').textContent = '撤销恢复参照';
  button('undo-copy').hidden = false;
});
function inspectStep(index: number): void {
  const timeline = el('timeline');
  const rows = el('steps').children;
  if (!rows.length) return;
  timeline.children[editingStep]?.removeAttribute('data-selected');
  rows[editingStep]?.removeAttribute('data-selected');
  editingStep = Math.max(0, Math.min(index, rows.length - 1));
  const target = select('move-step');
  if (target.options.length !== rows.length + 1) {
    target.replaceChildren(new Option('移动到…', ''), ...Array.from(rows, (_, i) => new Option('第 ' + (i + 1) + ' 步', String(i))));
  }
  target.value = '';
  target.disabled = busy || rows.length === 1;
  const row = rows[editingStep]!;
  row.setAttribute('data-selected', '');
  timeline.children[editingStep]?.setAttribute('data-selected', '');
  el('editing-step').textContent = '第 ' + (editingStep + 1) + ' 步';
  button('earlier-step').disabled = editingStep === 0;
  button('merge-step').disabled = editingStep === 0;
  button('rotate-steps').disabled = busy || editingStep === 0;
  button('reverse-steps').disabled = busy || rows.length < 2;
  button('later-step').disabled = editingStep === rows.length - 1;
  const fields = row.querySelectorAll('input');
  for (const [position, id, unit] of [[0,'strength','%'], [1,'length',' 秒']] as const) {
    const field = fields[position]!;
    const range = input('edit-' + id);
    range.disabled = !field.validity.valid;
    if (!range.disabled) range.value = field.value;
    const label = range.disabled ? '—' : field.value + unit;
    range.setAttribute('aria-valuetext', label);
    el(id + '-readout').textContent = label;
  }
}
function moveSelection(direction: number): void {
  inspectStep(editingStep + direction);
  const chart = el('timeline');
  const bar = chart.children[editingStep] as HTMLElement | undefined;
  if (bar && chart.scrollWidth > chart.clientWidth) bar.scrollIntoView({block:'nearest',inline:'nearest'});
}
// Keep one bounded snapshot (at most 64 steps). Edits replace whole steps or invalidate undo.
function snapshotSteps(label: string, control: string) {
  return {label, control, steps: draft.steps.slice(), selected: editingStep, wasDirty: dirty};
}
let stepUndo: ReturnType<typeof snapshotSteps> | null = null;
function forgetStepUndo(): void {
  stepUndo = null;
  button('undo-copy').hidden = true;
  el('copy-state').textContent = '';
}
el('pattern-form').addEventListener('input', event => {
  if (event.target !== select('move-step') && event.target !== input('cycle-ms')) forgetStepUndo();
});
function reorderStep(from: number, index: number): boolean {
  if (busy || from === index || !draft.steps[from] || !draft.steps[index]) return false;
  if (!el<HTMLFormElement>('pattern-form').reportValidity()) return false;
  const previous = snapshotSteps('移动','move-step');
  draft = readDraft();
  const [step] = draft.steps.splice(from, 1);
  draft.steps.splice(index, 0, step!);
  editingStep = index;
  dirty = true;
  renderEditor();
  stepUndo = previous;
  button('undo-copy').textContent = '撤销移动';
  button('undo-copy').hidden = false;
  el('copy-state').textContent = '第 ' + (from+1) + ' 步已移到第 ' + (index+1) + ' 步';
  return true;
}
select('move-step').onchange = () => {
  const target = select('move-step');
  if (target.value !== '') reorderStep(editingStep, Number(target.value));
  target.value = '';
};
el('steps').addEventListener('keydown', event => {
  if (event.ctrlKey || event.metaKey || event.isComposing || !(event.target instanceof HTMLInputElement)) return;
  const field = event.target;
  const column = field.parentElement?.querySelector('input') === field ? 0 : 1;
  if (event.altKey && !event.shiftKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
    event.preventDefault();
    if (!event.repeat && reorderStep(editingStep, editingStep + (event.key === 'ArrowUp' ? -1 : 1))) {
      el('steps').children[editingStep]?.querySelectorAll('input')[column]?.focus();
    }
    return;
  }
  if (event.key !== 'Enter' || event.shiftKey === event.altKey) return;
  event.preventDefault();
  const count = draft.steps.length;
  if (!event.repeat) button(event.altKey ? 'split-step' : 'copy-step').click();
  if (draft.steps.length > count) el('steps').children[editingStep]?.querySelectorAll('input')[column]?.focus();
});
button('copy-step').onclick = () => insertStep(false);
button('split-step').onclick = () => insertStep(true);
function insertStep(split: boolean, first?: number): void {
  if (busy || draft.steps.length >= 64 || !el<HTMLFormElement>('pattern-form').reportValidity()) return;
  const current = readDraft();
  const original = current.steps[editingStep];
  if (!original) return;
  const total = current.steps.reduce((sum, step) => sum + step.durationMs, split ? 0 : original.durationMs);
  if (total * current.cycles > 600000) {
    el('copy-state').textContent = '复制后会超过十分钟，请先缩短时长或减少轮数。';
    return;
  }
  const index = editingStep + 1;
  const previous = split ? snapshotSteps('拆分','split-step') : snapshotSteps('复制','copy-step');
  if (split) {
    try { current.steps.splice(editingStep, 1, ...splitStep(original, first)); }
    catch (error) { el('copy-state').textContent = (error as Error).message; return; }
  } else current.steps.splice(index, 0, {...original});
  draft = current;
  editingStep = index;
  dirty = true;
  renderEditor();
  stepUndo = previous;
  button('undo-copy').textContent = split ? '撤销拆分' : '撤销复制';
  button('undo-copy').hidden = false;
  el('copy-state').textContent = split ? '已拆成 ' + current.steps[index-1]!.durationMs + ' 和 ' + current.steps[index]!.durationMs + ' 毫秒' : '已插入第 ' + (index + 1) + ' 步';
  moveSelection(0);
  if (button('copy-step').disabled) button('undo-copy').focus({preventScroll:true});
}
// Rotate an entire cycle without copying steps, losing pauses or changing its duration.
function arrangeCycle(reverse: boolean): void {
  if (busy || draft.steps.length < 2 || (!reverse && !editingStep)) return;
  if (!el<HTMLFormElement>('pattern-form').reportValidity()) return;
  const current = readDraft();
  if (current.steps.reduce((sum, step) => sum + step.durationMs, 0) * current.cycles > 600000) {
    el('copy-state').textContent = '请先将总时长缩短到十分钟以内。';
    return;
  }
  const previous = snapshotSteps(reverse ? '倒转' : '更换起点', reverse ? 'reverse-steps' : 'rotate-steps');
  const from = editingStep;
  if (reverse) current.steps.reverse();
  else current.steps.push(...current.steps.splice(0, from));
  editingStep = reverse ? current.steps.length - 1 - from : 0;
  draft = current;
  dirty = true;
  renderEditor();
  stepUndo = previous;
  button('undo-copy').textContent = '撤销' + previous.label;
  button('undo-copy').hidden = false;
  moveSelection(0);
  el('copy-state').textContent = '原第 ' + (from + 1) + ' 步现为第 ' + (editingStep + 1) + ' 步，整轮时长不变';
  button('undo-copy').focus({preventScroll:true});
}
button('rotate-steps').onclick = () => arrangeCycle(false);
button('reverse-steps').onclick = () => arrangeCycle(true);
input('cycle-ms').addEventListener('keydown', event => {
  if (event.key !== 'Enter' || event.isComposing) return;
  event.preventDefault();
  button('fit-cycle').click();
});
const peakTarget = input('peak-target');
const peakSource = el('peak-source');
const peakOutput = el('peak-output');
const peakApply = button('apply-peak');
let originalPeak = 0;
peakTarget.oninput = event => {
  event.stopPropagation();
  peakOutput.textContent = peakTarget.value + '%';
  peakApply.disabled = !originalPeak || peakTarget.valueAsNumber === originalPeak;
};
function resetPeak(peak: number) {
  originalPeak = peak > 0 && peak <= 100 ? peak : 0;
  peakSource.textContent = originalPeak ? '当前峰值 ' + peak + '%' : peak === 0 ? '全是停顿' : '请核对强度';
  peakTarget.disabled = !originalPeak;
  peakTarget.value = String(originalPeak || 1);
  peakOutput.textContent = originalPeak ? originalPeak + '%' : '—';
  peakApply.disabled = true;
}
peakApply.onclick = () => {
  if (busy || !el<HTMLFormElement>('pattern-form').reportValidity()) return;
  try {
    const current = readDraft();
    const steps = scalePeak(current.steps, current.cycles, peakTarget.valueAsNumber);
    const previous = snapshotSteps('强度调整','peak-target');
    clearError();
    draft = {...current, steps};
    dirty = true;
    renderEditor();
    stepUndo = previous;
    button('undo-copy').textContent = '撤销强度调整';
    button('undo-copy').hidden = false;
    el('copy-state').textContent = '已调整整段强度。保存后才会更新模式。';
    peakTarget.focus({preventScroll:true});
  } catch (error) { fail(error); }
};
button('fit-cycle').onclick = () => fitCycle(false);
button('fit-pulses').onclick = () => fitCycle(true);
function fitCycle(keepPauses: boolean) {
  if (busy || !el<HTMLFormElement>('pattern-form').reportValidity()) return;
  try {
    const current = readDraft();
    const value = input('cycle-ms').value.trim();
    const target = /^\d{1,6}$/.test(value) ? Number(value) : NaN;
    const steps = fitPeriod(current.steps, current.cycles, target, keepPauses);
    clearError();
    if (steps.every((step, i) => step.durationMs === current.steps[i]!.durationMs)) {
      el('copy-state').textContent = '每轮已经是 ' + target + ' 毫秒。';
      return;
    }
    const previous = snapshotSteps('时长调整', 'cycle-ms');
    draft = {...current, steps};
    dirty = true;
    renderEditor();
    stepUndo = previous;
    button('undo-copy').textContent = '撤销时长调整';
    button('undo-copy').hidden = false;
    el('copy-state').textContent = '每轮 ' + target + ' 毫秒，共 ' + target * current.cycles + ' 毫秒。';
  } catch (error) { fail(error); }
}
button('merge-step').onclick = () => {
  if (busy || editingStep === 0 || !el<HTMLFormElement>('pattern-form').reportValidity()) return;
  const current = readDraft();
  const previous = snapshotSteps('合并','merge-step');
  try {
    const merged = mergeSteps(current.steps[editingStep-1]!, current.steps[editingStep]!);
    current.steps.splice(editingStep-1, 2, merged);
  } catch (error) { el('copy-state').textContent = (error as Error).message; return; }
  draft = current;
  editingStep--;
  dirty = true;
  renderEditor();
  stepUndo = previous;
  button('undo-copy').textContent = '撤销合并';
  button('undo-copy').hidden = false;
  el('copy-state').textContent = '已合并为 ' + current.steps[editingStep]!.durationMs + ' 毫秒';
  moveSelection(0);
  button('undo-copy').focus({preventScroll:true});
};
button('undo-copy').onclick = () => {
  if (busy || !stepUndo) return;
  const { steps, selected, label, control, wasDirty } = stepUndo;
  draft.steps = steps;
  editingStep = selected;
  dirty = wasDirty;
  renderEditor();
  moveSelection(0);
  el('copy-state').textContent = '已撤销' + label;
  el(control).focus({preventScroll:true});
};
button('earlier-step').onclick = () => moveSelection(-1);
button('later-step').onclick = () => moveSelection(1);
for (const [position, id] of ['edit-strength','edit-length'].entries()) {
  const slider = input(id);
  slider.addEventListener('input', () => {
    const field = el('steps').children[editingStep]?.querySelectorAll('input')[position];
    if (!field || field.disabled || slider.disabled) return;
    field.value = slider.value;
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
function refreshRhythm(data: PatternDraft['steps']): void {
  if (!data.length || data.some(s => !Number.isFinite(s.value) || s.value < 0 || s.value > 100 ||
      !Number.isFinite(s.durationMs) || s.durationMs < 100 || s.durationMs > 30000)) {
    el('rhythm-guide').hidden = true;
    return;
  }
  const period = data.reduce((sum, step) => sum + step.durationMs, 0);
  const peak = Math.max(...data.map(step => step.value));
  const rest = data.reduce((sum, step) => sum + (step.value === 0 ? step.durationMs : 0), 0);
  const pulse = period - rest;
  const meter = el<HTMLProgressElement>('pulse-share');
  meter.max = period;
  meter.value = pulse;
  el('pulse-duration').textContent = '每轮振动 ' + pulse / 1000 + ' 秒';
  for (const isRest of [false, true]) {
    const target = button(isRest ? 'rest-jump' : 'peak-jump');
    target.disabled = isRest ? !rest : !peak;
    target.textContent = isRest ? (rest ? '停顿 ' + rest / 1000 + ' 秒 ↗' : '无停顿') : (peak ? '峰值 ' + peak + '% ↗' : '无振动');
    target.onclick = () => {
      for (let distance = 1; distance <= data.length; distance++) {
        const pos = (editingStep + distance) % data.length;
        if (data[pos]!.value === (isRest ? 0 : peak)) { moveSelection(pos - editingStep); break; }
      }
    };
  }
  el('rhythm-guide').hidden = false;
}
function updatePreview(changed: number | 'all' | 'metadata' = 'all'): void {
  refreshComparison();
  draft = readDraft();
  const total = draft.steps.reduce((sum, step) => sum + step.durationMs, 0) * draft.cycles;
  el('total-duration').textContent = Number.isFinite(total) ? `${draft.steps.length} 步 · 合计 ${total % 100 === 0 ? (total / 1000).toFixed(1) : String(total / 1000)} 秒` : `${draft.steps.length} 步 · 总时长待核对`;
  input('pattern-cycles').setCustomValidity(Number.isFinite(total) && total <= 600000 ? '' : '总时长不能超过十分钟。');
  if (changed === 'metadata') return;
  resetPeak(Math.max(...draft.steps.map(step => step.value)));
  refreshRhythm(draft.steps);
  function barFor(step: PatternDraft['steps'][number],index: number) {
    const bar = text('span', '');
    bar.style.setProperty('--strength', String(Math.min(100, Math.max(0, step.value || 0))));
    bar.style.setProperty('--duration', String(Math.min(30000, Math.max(100, step.durationMs || 100))));
    const jump = document.createElement('button');
    jump.type = 'button';
    jump.className = 'segment-jump';
    const detail = Number.isFinite(step.value) && Number.isFinite(step.durationMs)
      ? step.value + '% · ' + step.durationMs / 1000 + ' 秒' : '请核对数值';
    jump.title = '编辑第 ' + (index + 1) + ' 步 · ' + detail;
    jump.setAttribute('aria-label', jump.title);
    jump.addEventListener('click', () => {
      const field = el('steps').children[index]?.querySelector('input');
      field?.focus();
      field?.select();
    });
    bar.append(jump);
    if (draft.steps.length <= 8) {
      const value = text('b', Number.isFinite(step.value) ? `${step.value}%` : '—', 'timeline-value'); value.setAttribute('aria-hidden', 'true'); bar.append(value);
    }
    return bar;
  }
  const timeline = el('timeline');
  if (changed === 'all') timeline.replaceChildren(...draft.steps.map(barFor));
  else timeline.children[changed]!.replaceWith(barFor(draft.steps[changed]!,changed));
  inspectStep(editingStep);
}
let timingUndo: PatternDraft['steps'] | null = null;
function clearTimingUndo(): void {
  timingUndo = null;
  button('restore-time').disabled = true;
}
function adjustTime(percent: 80 | 120): void {
  if (busy || !el<HTMLFormElement>('pattern-form').reportValidity()) return;
  try {
    const current = readDraft();
    const steps = retimeSteps(current.steps, current.cycles, percent);
    clearError();
    timingUndo = current.steps;
    draft = {...current, steps};
    dirty = true;
    renderEditor(true);
    notify('已同步调整每一步和停顿。保存后可在虚拟设备上播放。');
  } catch (error) { fail(error); }
}
button('shorten').addEventListener('click', () => adjustTime(80));
button('lengthen').addEventListener('click', () => adjustTime(120));
button('restore-time').addEventListener('click', () => {
  if (busy || !timingUndo) return;
  draft = {...readDraft(), steps:timingUndo};
  dirty = true;
  clearError();
  renderEditor();
  notify('已恢复调整前的时长。');
});
function renderEditor(keepTiming = false): void {
  forgetStepUndo();
  if (!keepTiming) clearTimingUndo();
  else button('restore-time').disabled = false;
  input('pattern-name').value = draft.name; input('pattern-cycles').value = String(draft.cycles);
  const rows = draft.steps.map((step, index) => {
    const row = text('div', '', 'step-row'); row.append(text('span', String(index + 1)));
    row.addEventListener('focusin', () => inspectStep(index));
    for (const kind of ['value', 'durationMs'] as const) {
      const field = document.createElement('input'); field.type = 'number'; field.required = true;
      field.min = kind === 'value' ? '0' : '0.1'; field.max = kind === 'value' ? '100' : '30'; field.step = kind === 'value' ? '1' : '0.001'; field.value = String(kind === 'value' ? step.value : step.durationMs / 1000);
      field.setAttribute('aria-label', `第 ${index + 1} 步${kind === 'value' ? '强度' : '时长（秒）'}`);
      field.addEventListener('input', () => { clearTimingUndo(); draft.steps[index]![kind] = kind === 'value' ? field.valueAsNumber : Math.round(field.valueAsNumber * 1000); dirty = true; updatePreview(index); renderState(); }); row.append(field);
    }
    const actions = text('div', '', 'step-actions');
    for (const operation of ['up', 'down', 'remove'] as const) {
      const target = document.createElement('button'); target.type = 'button'; target.textContent = operation === 'up' ? '↑' : operation === 'down' ? '↓' : '×';
      target.setAttribute('aria-label', `第 ${index + 1} 步${operation === 'up' ? '上移' : operation === 'down' ? '下移' : '删除'}`);
      target.disabled = operation === 'up' ? index === 0 : operation === 'down' ? index === draft.steps.length - 1 : draft.steps.length === 1;
      target.addEventListener('click', () => {
        if (busy) return;
        const next = operation === 'remove' ? Math.min(index, draft.steps.length - 2) : index + (operation === 'up' ? -1 : 1);
        if (operation === 'remove') {
          draft = readDraft();
          draft.steps.splice(index, 1);
          editingStep = next;
          dirty = true;
          renderEditor();
        } else if (!reorderStep(index, next)) return;
        const row = el('steps').children[editingStep]!;
        const moved = row.querySelectorAll('button')[operation === 'up' ? 0 : 1];
        if (operation !== 'remove' && moved && !moved.disabled) moved.focus();
        else row.querySelector('input')?.focus();
      }); actions.append(target);
    }
    row.append(actions); return row;
  });
  el('steps').replaceChildren(...rows); updatePreview(); renderState();
}
function renderPreferences(): void {
  if (!library) return;
  input('default-intensity').value = String(library.data.preferences.defaultIntensity);
  input('default-duration').value = String(library.data.preferences.defaultDurationMs / 1000);
  preferencesRevision = library.revision;
}
async function confirmAction(title: string, detail: string, label: string): Promise<boolean> {
  const dialog = el<HTMLDialogElement>('confirm-dialog'); if (dialog.open) return false;
  el('confirm-title').textContent = title; el('confirm-detail').textContent = detail; button('confirm-yes').textContent = label;
  return new Promise(resolve => {
    const finish = (accepted: boolean) => { button('confirm-yes').removeEventListener('click', yes); button('confirm-no').removeEventListener('click', no); dialog.removeEventListener('cancel', cancel); dialog.close(); resolve(accepted); };
    const yes = () => finish(true); const no = () => finish(false); const cancel = (event: Event) => { event.preventDefault(); finish(false); };
    button('confirm-yes').addEventListener('click', yes); button('confirm-no').addEventListener('click', no); dialog.addEventListener('cancel', cancel); dialog.showModal(); button('confirm-no').focus();
  });
}
async function discardDraft(): Promise<boolean> { return !dirty || await confirmAction('替换未保存的草稿？', '当前编辑尚未保存。继续会用所选内容替换编辑器。已保存模式不受影响。', '替换草稿'); }
function loadPattern(pattern?: Pattern): void {
  const preferences = library?.data.preferences ?? { defaultIntensity: 20, defaultDurationMs: 1000 };
  draft = pattern ? structuredClone(pattern) : { name: '新模式', cycles: 1, steps: [{ value: preferences.defaultIntensity, durationMs: preferences.defaultDurationMs }] };
  dirty = false; draftRevision = library?.revision ?? 0; renderEditor();
}
function download(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = filename; link.click();
  const timer = setTimeout(() => { URL.revokeObjectURL(url); objectUrls.delete(url); }, 1000); objectUrls.set(url, timer);
}
async function downloadFrom(path: string, filename: string): Promise<void> {
  const response = await fetch(path, { headers: headers(), signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error('导出失败，请重新连接本地服务。');
  download(await response.blob(), filename);
}

interface CatalogData { fetchedAt: string; profiles: { id: string; name: string; source: string; models: string[]; tools: string[]; connectionMethods: string[] }[] }
let catalog: CatalogData | null = null; let catalogLimit = 6;
const normalized = (value: string) => value.normalize('NFKC').toLowerCase().replace(/[\s_-]/g, '');
const aliases: Record<string, string[]> = { monsterpub: ['小怪兽', 'monsterpub', 'sistalk'], 'we-vibe': ['wevibe'], muse: ['lovespouse'], tryfun: ['春风'] };
function renderCatalog(): void {
  if (!catalog) return;
  const query = normalized(input('catalog-search').value.trim()); el('catalog-results').replaceChildren();
  if (/^\d+$/.test(query)) { el('catalog-summary').textContent = '这里只接受品牌或型号名称，不处理数字码。'; button('catalog-more').hidden = true; return; }
  const records = catalog.profiles.filter(profile => !query || [profile.name, profile.id, ...(aliases[profile.id] ?? []), ...profile.models].some(value => normalized(value).includes(query)));
  el('catalog-summary').textContent = `找到 ${records.length} 组品牌资料 · 显示 ${Math.min(records.length, catalogLimit)} 组 · 资料快照 ${catalog.fetchedAt.slice(0, 10)}`;
  for (const profile of records.slice(0, catalogLimit)) {
    const card = text('article', '', 'catalog-record'); card.append(text('h3', profile.name), text('p', '公开目录记录 · 实机未验证'));
    const matches = profile.models.filter(model => !query || normalized(model).includes(query));
    const names = (matches.length ? matches : profile.models).slice(0, 8); const list = document.createElement('ul');
    for (const name of names) list.append(text('li', name)); card.append(list);
    card.append(text('p', `相关软件：${profile.tools.join('；')}`));
    card.append(text('p', `公开记录的连接方式：${profile.connectionMethods.join('；')}。具体型号仍需核对。`));
    const source = new URL(profile.source);
    if (source.protocol === 'https:') { const link = document.createElement('a'); link.href = source.href; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.textContent = '查看公开来源'; card.append(link); }
    el('catalog-results').append(card);
  }
  button('catalog-more').hidden = records.length <= catalogLimit;
  if (!records.length) el('catalog-results').append(text('p', '没有匹配资料。可以尝试品牌英文名或更短的型号名称。', 'hint'));
}

button('claim').addEventListener('click', () => void action(async () => { await request('/api/control', { action: 'claim' }); lastHeartbeat = 0; }, '已获取此窗口的本地控制权。'));
button('release').addEventListener('click', () => void action(async () => { generation++; clearOutputs(); await request('/api/control', { action: 'release' }); }, '控制权已释放，所有模拟输出归零。'));
button('stop-all').addEventListener('click', () => {
  generation++; clearOutputs();
  for (const card of deviceViews.values()) for (const slider of card.querySelectorAll<HTMLInputElement>('input[type="range"]')) { slider.disabled = true; slider.value = '0'; }
  void request('/api/stop', {}).then(() => notify('已急停，所有虚拟设备归零并锁定。')).catch(fail);
});
button('load-pattern').addEventListener('click', () => void (async () => { if (!busy && await discardDraft() && !busy) { const pattern = library?.data.patterns.find(item => item.id === select('patterns').value); if (pattern) loadPattern(pattern); } })());
button('new-pattern').addEventListener('click', () => void (async () => { if (!busy && await discardDraft() && !busy) loadPattern(); })());
// A preset is an unsaved copy, never a command to a device.
const presets = [
  ['preset-wave', [[0,1000],[10,1000],[20,1000],[0,1000]]],
  ['preset-double', [[25,200],[0,200],[16,200],[0,600]]],
  ['preset-pulse', [[18,600],[0,600],[18,600],[0,600]]],
] as const;
for (const [id, values] of presets) {
  const preset = button(id);
  preset.addEventListener('click', async () => {
    if (busy || !(await discardDraft()) || busy) return;
    const name = preset.textContent!.trim();
    const saved = library?.data.patterns ?? [];
    draft = { name: saved.some(p => p.name.trim() === name) ? copyName(name, saved) : name, cycles: 1,
      steps: values.map(([value,durationMs]) => ({ value, durationMs })) };
    dirty = true;
    draftRevision = library?.revision ?? 0;
    clearError();
    renderEditor();
    input('pattern-name').focus({ preventScroll: true });
    notify('已载入预设草稿。保存后可选择播放。');
  });
}
button('refresh-library').addEventListener('click', () => void action(async () => { const result = await request('/api/library', undefined, false) as unknown as Persisted; acceptLibrary(result); }, '已刷新保存资料，未保存的草稿保留。'));
for (const id of ['pattern-name', 'pattern-cycles']) input(id).addEventListener('input', () => { clearTimingUndo(); dirty = true; updatePreview('metadata'); renderState(); });
button('add-step').addEventListener('click', () => {
  if (busy || draft.steps.length >= 64) return; draft = readDraft(); const preferences = library?.data.preferences ?? { defaultIntensity: 20, defaultDurationMs: 1000 };
  draft.steps.push({ value: preferences.defaultIntensity, durationMs: preferences.defaultDurationMs }); dirty = true; renderEditor();
});
button('duplicate-pattern').addEventListener('click', () => { if (busy) return; draft = readDraft(); delete draft.id; draft.name = copyName(draft.name, library?.data.patterns ?? []); draftRevision = library?.revision ?? 0; dirty = true; renderEditor(); notify('已创建副本草稿，点击保存模式后写入本地。'); });
el<HTMLFormElement>('pattern-form').addEventListener('submit', event => {
  event.preventDefault(); if (!el<HTMLFormElement>('pattern-form').reportValidity()) return;
  void action(async () => {
    const before = new Set(library?.data.patterns.map(item => item.id)); const savedDraft = structuredClone(readDraft());
    const result = await request('/api/library/save', { revision: draftRevision, pattern: savedDraft }, false);
    if (!result.library) throw new Error('没有收到保存结果。');
    forgetStepUndo(); dirty = false; acceptLibrary(result.library); if (result.state) state = result.state;
    const saved = result.library.data.patterns.find(item => savedDraft.id ? item.id === savedDraft.id : !before.has(item.id));
    if (saved) { loadPattern(saved); select('patterns').value = saved.id; select('play-pattern').value = saved.id; }
  }, '模式已保存到本机文件。');
});
button('delete-pattern').addEventListener('click', () => void (async () => {
  const id = draft.id; if (!id || !await confirmAction('删除这个已保存模式？', '此操作会移除本地模式库里的这一项。需要保留时，请先导出模式库。', '删除模式')) return;
  await action(async () => { await request('/api/library/delete', { revision: library?.revision, id }); loadPattern(); }, '模式已删除。');
})());
select('play-target').addEventListener('change', renderState); select('play-pattern').addEventListener('change', renderState);
button('play').addEventListener('click', () => void action(async () => {
  generation++; clearOutputs(); const [id, channel] = select('play-target').value.split(':'); const device = state?.devices.find(item => item.id === id);
  await request('/api/play', { id, channel: Number(channel), epoch: device?.epoch, patternId: select('play-pattern').value });
}));
button('pause').addEventListener('click', () => void action(async () => { await request('/api/playback', { action: state?.playback?.status === 'paused' ? 'resume' : 'pause' }); }));
button('cancel-play').addEventListener('click', () => void action(async () => { generation++; clearOutputs(); await request('/api/playback', { action: 'cancel' }); }));
function exportDraft(platform: 'apple' | 'android'): void {
  try {
    const apple = platform === 'apple';
    const {steps, cycles} = readDraft();
    const params = apple ? appleHapticPattern(steps, cycles) : androidWaveform(steps, cycles);
    const pause = apple ? trailingPauseMs(steps) : 0;
    const filename = apple ? 'haptic-pattern.ahap' : 'android-waveform.json';
    download(new Blob([JSON.stringify(params,null,2)], {type:'application/json'}), filename);
    notify(`已导出当前草稿 ${filename}。` + (pause ? `末尾 ${pause/1000} 秒停顿不写入 Apple 文件。` : ''));
  } catch (error) { fail(error); }
}
button('export-android').addEventListener('click', () => exportDraft('android'));
button('export-apple').addEventListener('click', () => exportDraft('apple'));
button('export-library').addEventListener('click', () => void action(async () => { await downloadFrom('/api/export', 'haptic-studio-library.json'); }, '模式库已导出。导出文件包含自定义名称和设置，请自行保管。'));
button('export-diagnostics').addEventListener('click', () => void action(async () => { await downloadFrom('/api/diagnostics', 'haptic-studio-diagnostics.json'); }, '已导出脱敏诊断。'));
button('import-library').addEventListener('click', () => input('import-file').click());
input('import-file').addEventListener('change', () => void (async () => {
  clearError();
  const file = input('import-file').files?.[0]; input('import-file').value = ''; if (!file) return;
  if (file.size > 131072) { fail(new Error('文件不能超过 128 KiB。')); return; }
  let data: Library;
  try {
    data = JSON.parse(await file.text()) as Library;
    const result = await request('/api/import/preview', { data }, false);
    const revision = library?.revision;
    const accepted = await confirmAction('替换本地模式库与偏好？', `文件含 ${result.preview?.patterns ?? 0} 个模式、${result.preview?.steps ?? 0} 个步骤。确认后替换当前模式库和偏好；未保存草稿保留。建议先导出当前资料。`, '确认导入并替换');
    if (accepted) await action(async () => { await request('/api/import', { revision, data }); }, '导入完成。没有连接设备或恢复播放。');
  } catch (error) { fail(error instanceof SyntaxError ? new Error('文件不是有效 JSON，已有资料没有改变。') : error); }
})());
for (const id of ['default-intensity', 'default-duration']) input(id).addEventListener('input', () => { preferencesDirty = true; });
el<HTMLFormElement>('preferences-form').addEventListener('submit', event => {
  event.preventDefault(); if (!el<HTMLFormElement>('preferences-form').reportValidity()) return;
  void action(async () => {
    const result = await request('/api/preferences', { revision: preferencesRevision, preferences: { defaultIntensity: input('default-intensity').valueAsNumber, defaultDurationMs: Math.round(input('default-duration').valueAsNumber * 1000) } }, false);
    preferencesDirty = false; if (result.library) acceptLibrary(result.library); renderPreferences(); if (result.state) state = result.state;
  }, '偏好已保存，新建步骤时生效。');
});
button('reset-preferences').addEventListener('click', () => void (async () => {
  if (!await confirmAction('恢复默认偏好？', '新建步骤恢复为 20% 强度、1 秒时长。模式库和编辑草稿保持。', '恢复默认')) return;
  await action(async () => { const result = await request('/api/preferences/reset', { revision: library?.revision }, false); preferencesDirty = false; if (result.library) acceptLibrary(result.library); renderPreferences(); if (result.state) state = result.state; }, '默认偏好已恢复。');
})());
input('catalog-search').addEventListener('input', () => { catalogLimit = 6; renderCatalog(); });
button('catalog-more').addEventListener('click', () => { catalogLimit += 6; renderCatalog(); });

async function bootstrapOnce(): Promise<void> {
  clearError();
  try {
    const response = await fetch('/api/session', { headers: headers(), signal: AbortSignal.timeout(5000), cache: 'no-store' }); const data = await response.json() as ResponseData;
    if (!response.ok || !data.session || !data.csrf || !data.state || !data.library) throw new Error(data.error?.message ?? '无法连接本地服务。');
    session = data.session; csrf = data.csrf; state = data.state; online = true; acceptLibrary(data.library, true);
    if (!dirty) loadPattern();
    const catalogResponse = await fetch('/api/catalog', { headers: headers(), signal: AbortSignal.timeout(5000) });
    if (!catalogResponse.ok) throw new Error('品牌资料未能载入。'); catalog = await catalogResponse.json() as CatalogData; renderCatalog(); renderState();
  } catch (error) { online = false; state = null; clearOutputs(); renderState(); fail(error); }
}
// Share one bounded bootstrap across keyboard repeats/reconnect clicks.
let bootstrapPending: Promise<void> | undefined;
function bootstrap(): Promise<void> {
  bootstrapPending ??= bootstrapOnce().finally(() => { bootstrapPending = undefined; });
  return bootstrapPending;
}
button('reconnect').addEventListener('click', () => void bootstrap());
let polling = false;
async function poll(): Promise<void> {
  if (destroying || polling) return;
  polling = true;
  const owner = session;
  try {
    if (online && !document.hidden) {
      const result = await request('/api/state');
      if (owner !== session || destroying || document.hidden) return;
      if (result.state && result.revision !== library?.revision) {
        const next = await request('/api/library', undefined, false) as unknown as Persisted;
        if (owner !== session || destroying || document.hidden) return;
        acceptLibrary(next);
      }
      // Even when a recent action superseded the read, keep the active lease alive.
      if (state?.control.mine && Date.now() - lastHeartbeat >= 2000) { await request('/api/heartbeat', {}); lastHeartbeat = Date.now(); }
    }
  } catch (error) {
    if (owner !== session || destroying || document.hidden) return;
    if (error instanceof RequestError && error.code === 'RATE_LIMIT') fail(error);
    else { online = false; state = null; clearOutputs(); renderState(); fail(error instanceof RequestError ? error : new Error('与本地服务的连接已中断，控制已禁用。请重新连接。')); }
  } finally { polling = false; if (!destroying) pollTimer = setTimeout(() => void poll(), 500); }
}
function releaseWhenHidden(end = false): void {
  if (!session || !online || (hiddenReleased && !end)) return;
  hiddenReleased = true; generation++; clearOutputs();
  const wasOwner = state?.control.mine;
  state = null; renderState();
  const path = end ? '/api/end' : '/api/control';
  if (wasOwner || end) void fetch(path, { method: 'POST', headers: headers(true), body: JSON.stringify(end ? {} : { action: 'release' }), keepalive: true }).catch(() => {});
}
document.addEventListener('visibilitychange', () => { if (document.hidden) releaseWhenHidden(); else { hiddenReleased = false; notify('已返回页面。需要控制时，请重新获取控制权并启用虚拟设备。'); } });
window.addEventListener('beforeunload', event => { if (dirty || preferencesDirty) { event.preventDefault(); event.returnValue = ''; } });
window.addEventListener('pagehide', () => {
  destroying = true; releaseWhenHidden(true); if (pollTimer) clearTimeout(pollTimer); clearOutputs();
  for (const [url, timer] of objectUrls) { clearTimeout(timer); URL.revokeObjectURL(url); } objectUrls.clear();
});
window.addEventListener('pageshow', event => { if (event.persisted) { destroying = false; online = false; session = ''; csrf = ''; state = null; renderState(); void bootstrap().then(() => poll()); } });
button('open-studio-guide').addEventListener('click',()=>{const guide=el<HTMLDetailsElement>('studio-guide');guide.open=true;guide.querySelector<HTMLElement>('summary')?.focus();guide.scrollIntoView({block:'start',behavior:'auto'});});
renderEditor();
await bootstrap();
void poll();

const catalogDisclosure = el<HTMLDetailsElement>('catalog');
document.querySelector<HTMLAnchorElement>('a[href="#catalog"]')?.addEventListener('click', () => { catalogDisclosure.open = true; });
if (location.hash === '#catalog') catalogDisclosure.open = true;
