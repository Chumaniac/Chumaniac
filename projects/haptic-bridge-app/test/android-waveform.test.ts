import assert from 'node:assert/strict';
import test from 'node:test';
import { scalePeak, mergeSteps, splitStep, retimeSteps, playbackPosition, fitPeriod, androidWaveform, appleHapticPattern, trailingPauseMs } from '../src/studio/web/android-waveform.ts';

test('AHAP skips silent events but preserves each start time across cycles', () => {
  const steps = [
    {value:0,durationMs:101}, {value:25,durationMs:200}, {value:0,durationMs:300},
    {value:100,durationMs:400}, {value:0,durationMs:500}, {value:0,durationMs:100},
  ];
  const file = appleHapticPattern(steps, 2);
  assert.equal(file.Version, 1);
  assert.deepEqual(file.Pattern.map(({Event}) => [Event.Time, Event.EventDuration]), [
    [0.101,0.2], [0.601,0.4], [1.702,0.2], [2.202,0.4],
  ]);
  assert.deepEqual(file.Pattern[0]!.Event, {
    Time:0.101, EventType:'HapticContinuous', EventDuration:0.2,
    EventParameters:[{ParameterID:'HapticIntensity',ParameterValue:0.25}],
  });
  assert.equal(file.Pattern[1]!.Event.EventParameters[0]!.ParameterValue, 1);
  assert.equal(trailingPauseMs(steps), 600);
  const last = file.Pattern.at(-1)!.Event;
  const total = androidWaveform(steps,2).timings.reduce((sum,ms)=>sum+ms,0);
  assert.equal(Math.round((last.Time+last.EventDuration)*1000)+trailingPauseMs(steps),total);
});

test('AHAP respects the editor limits and never pretends a pause is a vibration', () => {
  const long = {value:1,durationMs:30000};
  const full = appleHapticPattern([long,long],10);
  assert.equal(full.Pattern.length,20);
  assert.equal(full.Pattern.at(-1)!.Event.Time,570);
  assert.equal(full.Pattern.at(-1)!.Event.EventDuration,30);
  assert.equal(trailingPauseMs([long]),0);
  assert.throws(()=>appleHapticPattern([{value:0,durationMs:100}],1),/只有停顿/);
  assert.throws(()=>appleHapticPattern([long,long,long],10),/10 分钟/);
  assert.throws(()=>appleHapticPattern([{...long,value:101}],1));
  assert.throws(()=>appleHapticPattern([{...long,durationMs:99}],1));
  assert.throws(()=>appleHapticPattern([long],0));
});

test('Android export preserves pauses, finite cycles and amplitude endpoints', () => {
  assert.deepEqual(androidWaveform([{value:0,durationMs:100},{value:50,durationMs:200},{value:100,durationMs:300}],2), {
    timings:[100,200,300,100,200,300], amplitudes:[0,128,255,0,128,255], repeat:-1
  });
  assert.throws(()=>androidWaveform([{value:101,durationMs:100}],1));
  assert.throws(()=>androidWaveform(Array(3).fill({value:100,durationMs:30000}),10));
});

import { readLibrary, copyName, patternLimit } from '../src/studio/web/android-waveform.ts';
import { initialLibrary, librarySchema, limits } from '../src/studio/schema.ts';

test('web library round trips every pattern, rejects malformed siblings and duplicate IDs', () => {
  const data = initialLibrary().data;
  const parse = () => readLibrary(JSON.stringify(data));
  assert.deepEqual(parse(), librarySchema.parse(data));
  const [first, last] = data.patterns;
  last!.steps = Array(64).fill({value:0,durationMs:100});
  assert.equal(parse().patterns[1]!.steps.length,64);
  last!.steps.push(last!.steps[0]!);
  assert.throws(parse);
  last!.steps.pop();
  assert.throws(() => readLibrary(JSON.stringify({...data, extra:true})));
  assert.throws(() => readLibrary(JSON.stringify({...data, patterns:[]})));
  assert.throws(() => readLibrary(JSON.stringify({...data, patterns:[first,first]})));
  data.patterns = [first!];
  assert.deepEqual(parse(),data);
  data.preferences.defaultIntensity = 101;
  assert.throws(parse);
  assert.throws(()=>readLibrary('{'));
});

test('copy names remain distinct and valid when the original uses the full name limit', () => {
  const data = initialLibrary().data;
  const source = '响'.repeat(44) + '🎵🎵';
  const first = copyName(source, data.patterns);
  data.patterns[0]!.name = first;
  const second = copyName(source, data.patterns);
  assert.equal(first, '响'.repeat(44) + ' 副本');
  assert.ok(second.endsWith(' 副本 2') && second.length <= 48);
  assert.equal(patternLimit, limits.patterns);
  data.patterns[1]!.name = second;
  assert.deepEqual(readLibrary(JSON.stringify(data)), librarySchema.parse(data));
});

test('the visual clock respects exact step and repeat boundaries, including the final pause', () => {
  const steps = [{value:50,durationMs:150},{value:0,durationMs:350}];
  const at = (ms: number) => playbackPosition(steps,500,2,ms);
  assert.equal(at(-20).within,0);
  assert.equal(at(149).index,0);
  assert.equal(at(150).index,1);
  assert.equal(at(499).remaining,1);
  assert.deepEqual(at(500), {cycle:2,index:0,within:0,remaining:150});
  assert.deepEqual(at(1000), {cycle:2,index:1,within:500,remaining:0});
  assert.deepEqual(at(1500),at(1000));
});

test('timing scales pauses and rounds the full period once without changing the original', () => {
  const source = [30,0,70,0].map(value => ({value,durationMs:333}));
  const scaled = retimeSteps(source, 2, 80);
  assert.deepEqual(scaled.map(s => s.value), [30,0,70,0]);
  assert.equal(scaled.reduce((n,s) => n+s.durationMs,0), 1066);
  assert.equal(source[0]?.durationMs, 333);
  assert.throws(() => retimeSteps([{value:0,durationMs:100}], 1, 80));
  assert.throws(() => retimeSteps([{value:1,durationMs:30000}], 1, 120));
  assert.throws(() => retimeSteps(Array(3).fill({value:10,durationMs:20000}), 10, 120));
});

test('split keeps odd milliseconds, amplitude and pauses without changing its source', () => {
  const source={value:43,durationMs:501};
  const [a,b]=splitStep(source);
  assert.deepEqual([a,b],[{value:43,durationMs:250},{value:43,durationMs:251}]);
  a.value=12;
  assert.equal(source.durationMs,501);
  assert.equal(source.value,43);
  assert.equal(b.value,43);
  assert.deepEqual(splitStep({value:0,durationMs:200}),[{value:0,durationMs:100},{value:0,durationMs:100}]);
  assert.deepEqual(splitStep({value:37,durationMs:501},137),[{value:37,durationMs:137},{value:37,durationMs:364}]);
  assert.deepEqual(splitStep({value:0,durationMs:501},401).map(step=>step.durationMs),[401,100]);
  for(const point of [99,402,137.5,NaN,Infinity])assert.throws(()=>splitStep({value:37,durationMs:501},point));
  for(const durationMs of [199,100,200.5,NaN,30001])assert.throws(()=>splitStep({value:0,durationMs}));
});

test('join only adjacent steps with the same strength and valid duration',()=>{
 const left={value:37,durationMs:250},right={value:37,durationMs:251};
 assert.deepEqual(mergeSteps(left,right),{value:37,durationMs:501});
 assert.equal(left.durationMs,250);
 assert.equal(right.durationMs,251);
 assert.equal(mergeSteps({value:0,durationMs:100},{value:0,durationMs:29900}).durationMs,30000);
 assert.throws(()=>mergeSteps(left,{...right,value:38}),/强度/);
 for(const durationMs of [NaN,99,100.1,29751])assert.throws(()=>mergeSteps(left,{...right,durationMs}));
});

test('fit a whole cycle exactly, including the final pause and every repetition', () => {
  const original = [{value: 50,durationMs: 300},{value: 0,durationMs: 100},{value: 80,durationMs: 400},{value: 0,durationMs: 200}];
  const adjusted = fitPeriod(original, 3, 1501);
  const wave = androidWaveform(adjusted, 3);
  assert.equal(wave.timings.reduce((a,b)=>a+b,0), 4503);
  assert.equal(wave.amplitudes.at(-1), 0);
  assert.deepEqual(adjusted.map(s=>s.value), [50,0,80,0]);
  assert.deepEqual(original.map(s=>s.durationMs), [300,100,400,200]);
  assert.deepEqual(fitPeriod(original,1,400).map(s=>s.durationMs), [100,100,100,100]);
  assert.deepEqual(fitPeriod(original,1,120000).map(s=>s.durationMs), [30000,30000,30000,30000]);
  for(const invalid of [399,120001,NaN,700.5]) assert.throws(()=>fitPeriod(original,1,invalid));
  assert.throws(()=>fitPeriod(original,10,60001));
});

test('peak edits preserve rests, timing and small pulses without changing the input', () => {
  const source = [0,1,20,80].map(value => ({value,durationMs:250}));
  assert.deepEqual(scalePeak(source, 2, 40).map(step=>step.value), [0,1,10,40]);
  assert.deepEqual(scalePeak(source, 2, 100).map(step=>step.durationMs), [250,250,250,250]);
  assert.equal(source[3]!.value,80);
  assert.throws(()=>scalePeak(source, 2, 101));
  assert.throws(()=>scalePeak(source.slice(0,1), 2, 20));
});

test('fitting a cycle can preserve all rests and reject impossible active durations', () => {
  const source = [25,0,16,0].map((value,i) => ({value,durationMs:i===3?600:200}));
  const fitted = fitPeriod(source, 2, 1501, true);
  assert.deepEqual(fitted.map(step=>step.durationMs), [351,200,350,600]);
  assert.deepEqual(fitted.map(step=>step.value), [25,0,16,0]);
  assert.deepEqual(source.map(step=>step.durationMs), [200,200,200,600]);
  assert.deepEqual(fitPeriod(source,1,1000,true).map(step=>step.durationMs), [100,200,100,600]);
  assert.throws(()=>fitPeriod(source,1,999,true));
  assert.throws(()=>fitPeriod(source,10,60001,true));
  assert.throws(()=>fitPeriod(source.filter(step=>!step.value),1,800,true), /停顿/);
  assert.deepEqual(fitPeriod(source,1,1800).map(step=>step.durationMs), [300,300,300,900]);
});

import {compareRhythm} from '../src/studio/web/android-waveform.ts';
test('compare rhythm by position with exact totals and missing steps',()=>{
  const base=[{value:20,durationMs:200},{value:0,durationMs:100}];
  const next=[{value:60,durationMs:450}];
  const diff=compareRhythm(base,next);
  assert.deepEqual(diff.before,{period:300,peak:20,active:200});
  assert.deepEqual(diff.after,{period:450,peak:60,active:450});
  assert.deepEqual(diff.changes.map(c=>c.index),[0,1]);
  assert.equal(diff.changes[1]?.after,undefined);
  assert.equal(compareRhythm(base,structuredClone(base)).changes.length,0);
  assert.throws(()=>compareRhythm(base,Array(65).fill(base[0])));
});
