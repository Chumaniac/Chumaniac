import type { Library } from '../schema.ts';
type Step = {value: number; durationMs: number};

export function mergeSteps(left: Step, right: Step): Step {
  if (left.value !== right.value) throw Error('两步强度不同，无法合并。');
  const durationMs = left.durationMs + right.durationMs;
  if (![left.durationMs, right.durationMs].every(ms => Number.isInteger(ms) && ms >= 100) || durationMs > 30000) {
    throw Error('每步至少 100 毫秒，合并后不能超过 30 秒。');
  }
  return {value: left.value, durationMs};
}

export function splitStep(step: Step, first = Math.floor(step.durationMs / 2)): [Step, Step] {
  const { durationMs } = step;
  if (!Number.isInteger(durationMs) || durationMs < 200 || durationMs > 30000) {
    throw Error('这一步至少要有 200 毫秒，拆开后每步才够 100 毫秒。');
  }
  if (!Number.isInteger(first) || first < 100 || first > durationMs - 100) {
    throw Error('拆分后每步至少保留 100 毫秒。');
  }
  return [{...step, durationMs:first}, {...step, durationMs:durationMs-first}];
}

export function validatedPeriod(steps: readonly Step[], cycles: number) {
  if (!Number.isInteger(cycles) || cycles < 1 || cycles > 10 || !steps.length || steps.length > 64) {
    throw Error('模式需要 1–64 个步骤和 1–10 次循环。');
  }
  let period = 0;
  for (const step of steps) {
    if (!Number.isInteger(step.value) || step.value < 0 || step.value > 100 ||
        !Number.isInteger(step.durationMs) || step.durationMs < 100 || step.durationMs > 30000) {
      throw Error('请检查每一步的强度和时长。');
    }
    period += step.durationMs;
  }
  if (period * cycles > 600000) throw Error('总时长不能超过 10 分钟。');
  return period;
}

// Scale cumulative boundaries so rounding cannot drift over a long pattern.
export function retimeSteps(steps: readonly Step[], cycles: number, percent: 80 | 120) {
  validatedPeriod(steps, cycles);
  let elapsed = 0, previous = 0;
  const next = steps.map(({value, durationMs}, index) => {
    elapsed += durationMs;
    const end = Math.round(elapsed * percent / 100);
    const duration = end - previous;
    if (duration < 100 || duration > 30000) {
      throw Error(`调整后第 ${index + 1} 步超出 100–30,000 毫秒。请先修改这一步的时长。`);
    }
    previous = end;
    return {value, durationMs: duration};
  });
  validatedPeriod(next, cycles);
  return next;
}

// Zero is an intentional rest. A quiet nonzero step must never round into a rest.
export function scalePeak(steps: readonly Step[], cycles: number, target: number) {
  validatedPeriod(steps, cycles);
  const peak = Math.max(...steps.map(step => step.value));
  if (!peak) throw Error('整段都是停顿，请先为某一步设置强度。');
  if (!Number.isInteger(target) || target < 1 || target > 100) throw Error('目标峰值应为 1–100%。');
  return steps.map(({value, durationMs}) => ({
    value: value ? Math.max(1, Math.round(value * target / peak)) : 0, durationMs,
  }));
}

export function amplitude(value: number) {
  return Math.round(value * 255 / 100);
}

// Android API 26+ accepts millisecond/amplitude pairs. Finite cycles must be
// expanded: the Android repeat index loops indefinitely when nonnegative.
export function androidWaveform(steps: readonly Step[], cycles: number) {
  validatedPeriod(steps, cycles);
  const timings: number[] = [];
  const amplitudes: number[] = [];
  for (let i = 0; i < cycles; i++) {
    for (const step of steps) {
      timings.push(step.durationMs);
      amplitudes.push(amplitude(step.value));
    }
  }
  return {timings, amplitudes, repeat: -1};
}

// Keep the cursor in integer milliseconds. Pauses move the start of the next
// event, including across cycles. No artificial vibration is added at the end.
export function appleHapticPattern(steps: readonly Step[], cycles: number) {
  validatedPeriod(steps, cycles);
  const events = [];
  let elapsedMs = 0;
  for (let cycle = 0; cycle < cycles; cycle++) {
    for (const {value, durationMs} of steps) {
      if (value > 0) {
        events.push({Event: {
          Time: elapsedMs / 1000,
          EventType: 'HapticContinuous',
          EventDuration: durationMs / 1000,
          EventParameters: [{ParameterID: 'HapticIntensity', ParameterValue: value / 100}],
        }});
      }
      elapsedMs += durationMs;
    }
  }
  if (!events.length) throw Error('节奏只有停顿。请把至少一步的强度调到 0 以上，再导出 Apple 文件。');
  return {Version: 1, Pattern: events};
}

// Preview the end of the last event without allocating the expanded waveform.
export function trailingPauseMs(steps: readonly Step[]) {
  let pause = 0;
  for (let i = steps.length - 1; i >= 0 && steps[i]!.value === 0; i--) {
    pause += steps[i]!.durationMs;
  }
  return pause;
}

// Keep the static editor dependency-free. Reject unknown fields rather than lose them on export.
function fields(value: object, count: number) {
  return value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === count;
}

export const patternLimit = 20;

export function copyName(name: string, patterns: Library['patterns']): string {
  const taken = new Set(patterns.map(pattern => pattern.name.trim()));
  for (let index = 1; ; index++) {
    const suffix = index === 1 ? ' 副本' : ' 副本 ' + index;
    // The schema counts UTF-16 units. Keep the suffix and whole code points.
    let base = '';
    for (const char of name.trim() || '新节奏') {
      if (base.length + char.length + suffix.length > 48) break;
      base += char;
    }
    const label = base.trimEnd() + suffix;
    if (!taken.has(label)) return label;
  }
}

export function readLibrary(text: string): Library {
  const data: Library = JSON.parse(text);
  if (!fields(data,3) || data.version !== 1 || !Array.isArray(data.patterns) ||
      !data.patterns.length || data.patterns.length > patternLimit || !fields(data.preferences,2)) {
    throw Error('请选择包含 1–20 个模式的 v1 模式库。');
  }
  const {defaultIntensity,defaultDurationMs} = data.preferences;
  validatedPeriod([{value:defaultIntensity,durationMs:defaultDurationMs}],1);
  const ids = new Set<string>();
  for (const pattern of data.patterns) {
    if (!fields(pattern,4) || !Array.isArray(pattern.steps) || pattern.steps.some(step=>!fields(step,2))) {
      throw Error('模式字段或步骤无效。');
    }
    const {id,name,steps,cycles} = pattern;
    if (typeof id !== 'string' || !/^[\da-f]{8}-[\da-f]{4}-[1-8][\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(id) || ids.has(id)) {
      throw Error('模式编号无效或重复。');
    }
    if (typeof name !== 'string' || !name.trim() || name.length > 48 || /[\u0000-\u001f\u007f]/u.test(name)) {
      throw Error('模式名称无效。');
    }
    ids.add(id);
    validatedPeriod(steps,cycles);
  }
  return data;
}

// Keep one copy of the steps even for ten cycles. Input is validated by the
// editor before the clock starts. At the end, hold the final frame, not step 1.
export function playbackPosition(steps: readonly Step[], period: number, cycles: number, elapsed: number) {
  const ms = Math.max(0, Math.min(period * cycles, elapsed));
  const round = Math.min(cycles - 1, Math.floor(ms / period));
  const within = ms - round * period;
  let boundary = 0;
  for (const [index, step] of steps.entries()) {
    boundary += step.durationMs;
    if (within < boundary || index === steps.length - 1) {
      return { cycle: round + 1, index, within, remaining: boundary - within };
    }
  }
  throw Error('请先添加一个步骤。');
}

// Fix steps that hit a bound, then apportion the remaining time by cumulative
// rounding. Each pass fixes at least one of at most 64 steps or finishes.
export function fitPeriod(steps: readonly Step[], cycles: number, target: number, keepPauses = false): Step[] {
  const period = validatedPeriod(steps, cycles);
  const result = steps.map(step => ({...step}));
  let open = result.filter(step => !keepPauses || step.value !== 0);
  if (!open.length) throw Error('整段都是停顿，没有可调整的振动步骤。');
  const fixed = keepPauses ? steps.reduce((sum, step) => sum + (step.value ? 0 : step.durationMs), 0) : 0;
  const min = fixed + open.length * 100;
  const max = Math.min(fixed + open.length * 30000, Math.floor(600000 / cycles));
  if (!Number.isInteger(target) || target < min || target > max) {
    throw Error('按当前步数和轮数，每轮请填 ' + min + ' 到 ' + max + ' 之间的整数毫秒。');
  }
  let weight = period - fixed, remaining = target - fixed;
  while (open.length) {
    const free = open.filter(step => {
      const scaled = step.durationMs * remaining / weight;
      if (scaled >= 100 && scaled <= 30000) return true;
      weight -= step.durationMs;
      step.durationMs = scaled < 100 ? 100 : 30000;
      remaining -= step.durationMs;
      return false;
    });
    if (free.length === open.length) break;
    open = free;
  }
  let elapsed = 0, assigned = 0;
  for (const step of open) {
    elapsed += step.durationMs;
    const end = Math.round(elapsed * remaining / weight);
    step.durationMs = end - assigned;
    assigned = end;
  }
  validatedPeriod(result, cycles);
  return result;
}

export function compareRhythm(before: Step[], after: Step[]) {
  const summary = (steps: Step[]) => ({
    period: validatedPeriod(steps, 1),
    peak: Math.max(...steps.map(step => step.value)),
    active: steps.reduce((ms, step) => ms + (step.value ? step.durationMs : 0), 0),
  });
  const changes = [];
  const original = summary(before), current = summary(after);
  for (let index = 0; index < Math.max(before.length, after.length); index++) {
    const a = before[index], b = after[index];
    if (a?.value !== b?.value || a?.durationMs !== b?.durationMs)
      changes.push({index, before:a, after:b});
  }
  return {before:original, after:current, changes};
}

// A single in-memory reference for the editor. Never starts playback or writes to the library.
export function bindRhythmComparison(read: () => {steps: Step[]; cycles: number}, restore: (steps: Step[]) => void) {
  let reference: Step[] | undefined;
  const get = (id:string) => document.getElementById(id) as HTMLButtonElement;
  const status = get('rhythm-status'), list = get('rhythm-changes');
  const format = (s?: Step) => s ? s.value + '% / ' + s.durationMs + ' ms' : '无';
  function render() {
    list.replaceChildren();
    get('rhythm-restore').disabled = true;
    get('rhythm-clear').disabled = !reference;
    get('rhythm-save').textContent = reference ? '更新参照' : '记下当前节奏';
    if (!reference) { status.textContent = '只对比步骤，保留名称和循环次数。关闭页面后清除。'; return; }
    try {
      const {steps, cycles} = read();
      const {before,after,changes} = compareRhythm(reference, steps);
      status.textContent = '按位置比较 · '+changes.length+' 步不同。每轮 '+before.period+' → '+after.period+
        ' ms，振动 '+before.active+' → '+after.active+' ms，峰值 '+before.peak+'% → '+after.peak+'%。';
      for (const {index,before:a,after:b} of changes) {
        const row = document.createElement('li');
        row.textContent = '第 '+(index+1)+' 步 · '+format(a)+' → '+format(b);
        list.append(row);
      }
      validatedPeriod(reference,cycles);
      get('rhythm-restore').disabled = !changes.length;
    } catch (error) { status.textContent = String((error as Error).message); }
  }
  get('rhythm-save').onclick = () => {
    try {
      const {steps,cycles} = read();
      validatedPeriod(steps,cycles);
      reference = structuredClone(steps);
      render();
    } catch (error) {status.textContent = String((error as Error).message);}
  };
  get('rhythm-clear').onclick = () => { reference = undefined; render(); };
  get('rhythm-restore').onclick = () => {
    render();
    if (!reference || get('rhythm-restore').disabled) return;
    restore(structuredClone(reference));
    render();
  };
  render();
  return () => {if (reference) render();};
}
