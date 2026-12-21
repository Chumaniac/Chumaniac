// Seeded random checks of rules the code relies on but states nowhere else.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Dispatcher } from '../src/core/dispatcher.ts';
import { AppError } from '../src/core/errors.ts';
import { limits, patternDraftSchema } from '../src/studio/schema.ts';
import { androidWaveform } from '../src/studio/web/android-waveform.ts';

// mulberry32: small, deterministic, good enough to spread cases.
function prng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = <T>(random: () => number, items: readonly T[]): T => items[Math.floor(random() * items.length)]!;
const tick = (ms = 0) => new Promise(resolve => setTimeout(resolve, ms));

test('the web export and the Mac import accept exactly the same patterns', () => {
  const random = prng(20261208);
  const values = [-1, 0, 1, 50, 99, 100, 101, 2.5, NaN, Infinity];
  const durations = [0, 99, 100, 101, 1000, 29999, 30000, 30001, 150.5, NaN];
  const cycleChoices = [0, 1, 2, 5, 10, 11, 1.5, -1, NaN];
  let accepted = 0;
  for (let round = 0; round < 3000; round++) {
    const count = pick(random, [0, 1, 2, 4, 8, limits.steps, limits.steps + 1]);
    const strict = random() < .6;
    const steps = Array.from({ length: count }, () => ({
      value: strict ? Math.floor(random() * 101) : pick(random, values),
      durationMs: strict ? 100 + Math.floor(random() * 9000) : pick(random, durations),
    }));
    const cycles = strict ? 1 + Math.floor(random() * 10) : pick(random, cycleChoices);
    const schemaAccepts = patternDraftSchema.safeParse({ name: '模式', cycles, steps }).success;
    let exportAccepts = true;
    try { androidWaveform(steps, cycles); } catch { exportAccepts = false; }
    assert.equal(exportAccepts, schemaAccepts, JSON.stringify({ cycles, steps }).slice(0, 300));
    accepted += Number(schemaAccepts);
  }
  assert.ok(accepted > 200, 'the generator must reach the accepted side');
});

test('an exported waveform keeps every step, the total time and a monotonic amplitude scale', () => {
  const random = prng(20261209);
  for (let round = 0; round < 500; round++) {
    const steps = Array.from({ length: 1 + Math.floor(random() * 12) }, () => ({
      value: Math.floor(random() * 101), durationMs: 100 + Math.floor(random() * 4000),
    }));
    const cycles = 1 + Math.floor(random() * 10);
    const period = steps.reduce((sum, step) => sum + step.durationMs, 0);
    if (period * cycles > limits.playbackMs) { assert.throws(() => androidWaveform(steps, cycles)); continue; }
    const result = androidWaveform(steps, cycles);
    assert.equal(result.repeat, -1, 'a finite pattern must never loop on the device');
    assert.equal(result.timings.length, steps.length * cycles);
    assert.equal(result.amplitudes.length, result.timings.length);
    assert.equal(result.timings.reduce((sum, ms) => sum + ms, 0), period * cycles);
    result.amplitudes.forEach((amplitude, index) => {
      const value = steps[index % steps.length]!.value;
      assert.ok(Number.isInteger(amplitude) && amplitude >= 0 && amplitude <= 255);
      assert.equal(amplitude === 0, value === 0, 'only a pause may be silent');
      assert.equal(amplitude === 255, value === 100);
    });
  }
  const scale = Array.from({ length: 101 }, (_, value) => androidWaveform([{ value, durationMs: 100 }], 1).amplitudes[0]!);
  assert.deepEqual(scale, [...scale].sort((a, b) => a - b));
  assert.equal(new Set(scale).size, 101, 'distinct intensities stay distinct');
});

test('the dispatcher runs one command at a time per feature and always delivers the newest value', async () => {
  const random = prng(20261210);
  for (let round = 0; round < 40; round++) {
    const dispatcher = new Dispatcher(0);
    const ran: number[] = [];
    const results: Promise<'sent' | 'superseded'>[] = [];
    let running = 0;
    const count = 2 + Math.floor(random() * 12);
    for (let index = 0; index < count; index++) {
      const slow = random() < .5;
      results.push(dispatcher.submit('device', 0, async () => {
        assert.equal(running, 0, 'two commands overlapped on one feature');
        running++; await tick(slow ? 1 : 0); ran.push(index); running--;
      }));
      if (random() < .3) await tick();
    }
    const outcome = await Promise.all(results);
    assert.deepEqual(outcome.flatMap((state, index) => state === 'sent' ? [index] : []), ran, 'sent in submission order');
    assert.equal(ran.at(-1), count - 1, 'the newest value was dropped');
    await tick();
    assert.equal(dispatcher.size, 0);
  }
});

test('a barrier stops one device completely and leaves the others running', async () => {
  const random = prng(20261211);
  for (let round = 0; round < 30; round++) {
    const dispatcher = new Dispatcher(0);
    const running = { a: 0, b: 0 };
    let barred = false;
    const job = (device: 'a' | 'b') => async () => {
      if (device === 'a') assert.equal(barred, false, 'a command started after the barrier');
      running[device]++; await tick(random() < .5 ? 1 : 0); running[device]--;
    };
    const results: Promise<'sent' | 'superseded'>[] = [];
    const count = 3 + Math.floor(random() * 8);
    for (let index = 0; index < count; index++) {
      const device = pick(random, ['a', 'b'] as const);
      results.push(dispatcher.submit(device, Math.floor(random() * 3), job(device)));
      if (random() < .3) await tick();
    }
    await dispatcher.barrier('a');
    barred = true;
    assert.equal(running.a, 0, 'the barrier returned while a command was still in flight');
    await assert.rejects(dispatcher.submit('a', 0, job('a')), (error: unknown) => error instanceof AppError && error.code === 'DISARMED');
    assert.equal(await dispatcher.submit('b', 0, job('b')), 'sent');
    for (const state of await Promise.all(results)) assert.ok(state === 'sent' || state === 'superseded');
    await tick(2);
    barred = false;
    dispatcher.allow('a');
    assert.equal(await dispatcher.submit('a', 0, job('a')), 'sent');
  }
});
