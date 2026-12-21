// Structural checks for the web editor: its limits, samples and colours stay in step with the rest.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { limits, patternDraftSchema } from '../src/studio/schema.ts';

const read = (name: string) => readFileSync(new URL('../browser/' + name, import.meta.url), 'utf8');
const html = read('index.html'), script = read('editor.js'), style = read('style.css');
const hex = /#[0-9a-fA-F]{3,8}\b/g;
const tokenBlock = /:root(?::not\(\[data-theme=light\]\)|\[data-theme=dark\])?\{[^}]*\}/g;

test('editor colours are tokens and both dark blocks agree', () => {
  const blocks = style.match(tokenBlock)!;
  assert.equal(blocks.length, 3, 'one light and two dark token blocks');
  assert.equal(style.replace(tokenBlock, '').match(hex), null, 'literal colour outside the token blocks');
  assert.equal(html.match(/(?:fill|stroke|color)="#[0-9a-fA-F]+"/g), null);
  assert.equal(script.match(hex), null);
  const [light, systemDark, chosenDark] = blocks.map(block => block.slice(block.indexOf('{') + 1, -1)) as [string, string, string];
  assert.equal(systemDark, chosenDark);
  const names = (text: string) => [...text.matchAll(/(--[\w-]+):([^;}]+)/g)].filter(match => /#[0-9a-fA-F]{3,8}/.test(match[2]!)).map(match => match[1]!);
  const dark = new Set(names(systemDark));
  assert.deepEqual(names(light).filter(name => !dark.has(name)), []);
  for (const use of style.replace(tokenBlock, '').match(/var\((--[\w-]+)\)/g)!) {
    assert.ok(light.includes(use.slice(4, -1) + ':'), `${use} is used but never defined`);
  }
});

test('the editor offers exactly what the Mac import accepts', () => {
  assert.match(html, /id="cycles"[^>]*min="1"[^>]*max="10"/);
  assert.match(html, /id="pattern-name"[^>]*maxlength="48"/);
  assert.match(script, /field\(row,'强度（%）',step\.value,0,100\)/);
  assert.match(script, /field\(row,'时长（毫秒）',step\.durationMs,100,30000\)/);
  const examples = Function(`return (${script.match(/const examples=(\{[\s\S]*?\n\});/)![1]})`)() as Record<string, { name: string; values: number[]; durations: number[] }>;
  const offered = [...html.matchAll(/<option value="(\w+)">([^<]+)<\/option>/g)].map(match => [match[1], match[2]]);
  assert.deepEqual(offered, Object.entries(examples).map(([key, example]) => [key, example.name]));
  for (const example of Object.values(examples)) {
    assert.equal(example.values.length, 4);
    const steps = example.values.map((value, index) => ({ value, durationMs: example.durations[index] }));
    assert.ok(patternDraftSchema.safeParse({ name: example.name, cycles: 1, steps }).success, example.name);
  }
  assert.ok(4 <= limits.steps);
});

test('every element the editor looks up exists once, and the page loads nothing remote', () => {
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length);
  for (const match of script.matchAll(/querySelector\('#([\w-]+)(?: [^']*)?'\)/g)) assert.ok(ids.includes(match[1]), '#' + match[1]);
  assert.match(html, /connect-src 'none'/);
  assert.equal(html.match(/(?:src|href)="https?:[^"]*\.(?:js|css|woff2?|png|svg)"/g), null);
  assert.equal(script.match(/\bfetch\(|XMLHttpRequest|WebSocket|sendBeacon/g), null);
});
