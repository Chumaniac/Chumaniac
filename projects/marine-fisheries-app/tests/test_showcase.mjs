// Structural checks for the trial page. Run with: node tests/test_showcase.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../showcase/index.html', import.meta.url), 'utf8');
const style = html.match(/<style>([\s\S]*?)<\/style>/)[1];
const script = html.slice(html.lastIndexOf('<script>'));
const body = html.slice(html.indexOf('<body>'), html.lastIndexOf('<script>'));
const hex = /#[0-9a-fA-F]{3,8}\b/g;

// Colours live in the token blocks only, so the dark appearance cannot miss one.
const tokenBlock = /:root(?::not\(\[data-theme=light\]\)|\[data-theme=dark\])?\{[^}]*\}/g;
const blocks = style.match(tokenBlock);
assert.equal(blocks.length, 3, 'one light and two dark token blocks');
assert.deepEqual(style.replace(tokenBlock, '').match(hex), null, 'literal colour outside the token blocks');
assert.deepEqual(body.match(/(?:fill|stroke|color)="#[0-9a-fA-F]+"/g), null, 'literal colour in the markup');
assert.deepEqual(script.match(hex), null, 'literal colour in the script');

// The system-following block and the chosen-dark block must not drift apart.
const declarations = block => block.slice(block.indexOf('{') + 1, -1);
const [light, systemDark, chosenDark] = blocks.map(declarations);
assert.equal(systemDark, chosenDark, 'the two dark blocks differ');
assert.match(style, /@media screen and \(prefers-color-scheme:dark\)\{:root:not\(\[data-theme=light\]\)/);
assert.match(style, /@media screen\{:root\[data-theme=dark\]/, 'print keeps the light tokens');

// Every colour that changes with the appearance has a dark value; the map ramp is shared on purpose.
const names = text => [...text.matchAll(/(--[\w-]+):([^;}]+)/g)].filter(([, , value]) => /#[0-9a-fA-F]{3,8}/.test(value)).map(([, name]) => name);
const dark = new Set(names(systemDark));
const missing = names(light).filter(name => !dark.has(name) && !name.startsWith('--ramp-'));
assert.deepEqual(missing, [], 'light colour tokens without a dark value');
for (const name of style.replace(tokenBlock, '').match(/var\((--[\w-]+)\)/g)) {
  assert.ok(light.includes(name.slice(4, -1) + ':'), `${name} is used but never defined`);
}

// Every element the script looks up exists exactly once, apart from the two the chart draws itself.
const drawn = new Set(['trend-cursor', 'trend-marker']);
const ids = [...body.matchAll(/\bid="([^"]+)"/g)].map(([, id]) => id);
assert.equal(new Set(ids).size, ids.length, 'duplicate id');
for (const [, id] of script.matchAll(/byId\('([^']+)'\)/g)) {
  assert.ok(drawn.has(id) ? script.includes(`id="${id}"`) : ids.includes(id), `#${id} is looked up but missing`);
}

// Sea areas: six cells, one selected, and a share for each.
const areas = [...body.matchAll(/data-area="([A-F])"[^>]*aria-pressed="(true|false)"/g)];
assert.deepEqual(areas.map(([, name]) => name).sort(), ['A', 'B', 'C', 'D', 'E', 'F']);
assert.equal(areas.filter(([, , pressed]) => pressed === 'true').length, 1);
const shares = Function(`return (${script.match(/const areaShare=(\{[^}]+\})/)[1]})`)();
assert.deepEqual(Object.keys(shares).sort(), ['A', 'B', 'C', 'D', 'E', 'F']);

// Sample data: the scrubber covers exactly the points the chart and table show, and
// the stated point forecast is the last forecast value inside its own range.
const series = Function(`return (${script.match(/const series = (\[[\s\S]*?\n {2}\]);/)[1]})`)();
const areaCounts = Function('areaShare', 'return ' + script.match(/function areaCounts[\s\S]*?\n  }/)[0])(shares);
for (const total of [0, 1, ...series.map(item => item.count)]) {
  const counts = areaCounts(total);
  assert.deepEqual(counts.map(([name]) => name), Object.keys(shares));
  assert.ok(counts.every(([, count]) => Number.isInteger(count) && count >= 0));
  assert.equal(counts.reduce((sum, [, count]) => sum + count, 0), total);
}
const scrubber = body.match(/id="inspect"[^>]*min="(\d+)"[^>]*max="(\d+)"/);
for (const item of series) {
  assert.equal(item.history.length + item.forecast.length - 1, Number(scrubber[2]) - Number(scrubber[1]) + 1);
  assert.equal(item.history.at(-1), item.forecast[0], 'forecast starts where history ends');
  assert.equal(item.forecast.at(-1), item.point);
  assert.ok(0 <= item.lower && item.lower <= item.point && item.point <= item.upper);
  assert.ok(Math.max(...item.history, ...item.forecast) + (item.upper - item.point) <= 24, 'range leaves the chart');
  for (const share of Object.values(shares)) assert.ok(share > 0 && share <= 1);
}

// A score equal to the threshold stays automatic. The export uses exactly the visible rows.
const reviewList = Function('return ' + script.match(/function reviewList[\s\S]*?\n  }/)[0])();
const values = [{id:'a',p:.8},{id:'b',p:.79}];
assert.deepEqual(reviewList(values,.8,true).filter(x=>x.visible).map(x=>x.id), ['b']);
assert.ok(reviewList(values,.5,true).every(x=>!x.visible));
assert.ok(reviewList(values,.8,false).every(x=>x.visible));

// The page stays self-contained: no remote script, style, font or image.
assert.deepEqual(html.match(/(?:src|href)="https?:[^"]*"/g), null, 'remote resource');

const checked = new Set(['b']);
assert.deepEqual(reviewList(values,.9,true,checked).filter(x=>x.visible).map(x=>x.id),['a']);
assert.equal(reviewList(values,.6,false,checked)[1].label,'已复核');

const parseProgress=Function('return '+script.match(/function parseProgress[\s\S]*?\n  }/)[0])();
const saved={threshold:85,ids:['a'],pending:true};
assert.deepEqual(parseProgress(JSON.stringify(saved),values),saved);
for(const raw of ['bad','null','x'.repeat(2049),JSON.stringify({...saved,ids:['foreign']}),JSON.stringify({...saved,threshold:83})])
  assert.equal(parseProgress(raw,values),null);

// Exercise the same fixed register and pure functions used by the single-file page.
const sheetCode=script.slice(script.indexOf('  const slips=['),script.indexOf('  const corrections=[];'));
const csvCode=script.match(/function csvLine[\s\S]*?\n  }/)[0];
const {readProgress,readCorrections,slips,auditSheet,sheetSelection,sheetCSV,handoverCSV,handoverText,csvLine}=Function(
  csvCode+'\n'+sheetCode+'\nreturn {readProgress,readCorrections,slips,auditSheet,sheetSelection,sheetCSV,handoverCSV,handoverText,csvLine};'
)();
assert.deepEqual(readCorrections('[7,3]'),[7,3]);
const shift='marine.sample.1009.am.v1';
assert.deepEqual(readProgress(JSON.stringify({shift,lines:[7,3]})),[7,3]);
for(const lines of [[],null,[3,3],[2],[7,6,99],['3']])assert.deepEqual(readProgress(JSON.stringify({shift,lines})),[]);
assert.deepEqual(readProgress(JSON.stringify({shift:'another',lines:[7]})),[]);
assert.deepEqual(readProgress(' '.repeat(2048)+JSON.stringify({shift,lines:[7]})),[]);

for(const invalid of ['[7,7]','["3"]','{}','null','[2]','[1,3,7]','[', ' '.repeat(140)+'[3]'])assert.deepEqual(readCorrections(invalid),[]);
assert.deepEqual(sheetSelection(auditSheet(slips,[7,3]),'fixed').map(row=>row.line),[3,7]);
const lines=(rows,filter)=>sheetSelection(rows,filter).map(row=>row.line);
const original=auditSheet(slips,[]);
assert.deepEqual(sheetSelection(original,'all',' lan-1003 ').map(row=>row.line),[4,7]);
assert.deepEqual(sheetSelection(original,'pending','带鱼').map(row=>row.line),[3,6]);
assert.equal(sheetSelection(original,'all','.*').length,0);
assert.equal(sheetSelection(original,'duplicate','鳀鱼').length,1,'audit the full sheet before searching');

assert.deepEqual(lines(original,'all'),[2,3,4,5,6,7,8]);
assert.deepEqual(lines(original,'pending'),[3,4,6,7]);
assert.deepEqual(lines(original,'fields'),[3,6]);
assert.deepEqual(lines(original,'duplicate'),[4,7]);
assert.deepEqual(original[2].related,[7]);
assert.deepEqual(original[5].related,[4]);
assert.equal(original[3].record.catchKg,0);
assert.equal(original[3].reason,'');
assert.equal(original[4].errors.length,2,'show every issue but count the line only once');
const corrected=[7,3,6];
const finished=auditSheet(slips,corrected);
assert.match(handoverText(original, "A 区与 B 区"), /模拟海区观测 · A 区与 B 区/);
assert.doesNotMatch(handoverText(original), /模拟海区观测/);
assert.match(handoverText(original),/待核对 4 行，已修正 0 行/);
assert.match(handoverText(original),/第 4 行 · LAN-1003 · 鲐鱼 · 与第 7 行编号相同/);
assert.doesNotMatch(handoverText(auditSheet(slips,[7])),/第 4 行/);
assert.match(handoverText(finished),/待核对 0 行，已修正 3 行/);
assert.equal(handoverCSV(original).length,5);
assert.deepEqual(handoverCSV(auditSheet(slips,[7])).slice(1).map(line=>line.split(',').slice(1,3)),[['待核对','3'],['待核对','6'],['已修正','7']]);
assert.ok(handoverCSV(finished).slice(1).every(line=>line.includes('已修正')));
assert.equal(finished.length,original.length);
assert.equal(finished[5].record.requestId,'LAN-1006');
assert.deepEqual(lines(finished,'pending'),[]);
assert.equal(sheetCSV(sheetSelection(finished,'pending')).length,1);
corrected.pop();
assert.deepEqual(lines(auditSheet(slips,corrected),'pending'),[6]);
assert.deepEqual(auditSheet(slips,[]),original,'corrections never overwrite the source');

const blank={requestId:'',catchKg:0,effortHours:1};
const mixed=auditSheet([blank,blank,{...blank,requestId:'LAN-1010',catchKg:-1},
  {...blank,requestId:'LAN-1010',effortHours:0},{...blank,requestId:'LAN-1010'}],[]);
assert.deepEqual(lines(mixed,'fields'),[2,3,4,5]);
assert.deepEqual(lines(mixed,'duplicate'),[4,5,6],'empty identifiers are missing, not duplicates');
assert.deepEqual(lines(mixed,'pending'),[2,3,4,5,6]);
assert.deepEqual(mixed[2].related,[5,6]);
assert.deepEqual(sheetCSV(sheetSelection(original,'duplicate')).slice(1),[
  '4,LAN-1003,08:30,鲐鱼,7.6,1.5,与第 7 行编号相同,7',
  '7,LAN-1003,09:15,鳀鱼,9.8,0.75,与第 4 行编号相同,4'
]);
assert.equal(csvLine(['甲,乙','"原单"','第一行\n第二行',null,0]),'"甲,乙","""原单""","第一行\n第二行",,0');
assert.match(body,/href="#handover" aria-keyshortcuts="4"/);
assert.match(body,/id="handover" data-showcase="handover"/);
console.log('showcase checks passed, including handover corrections, undo and filtered CSV');

const trendRows = Function('return ' + script.match(/function trendRows[\s\S]*?\n  }/)[0])();
const catchChange = Function('return ' + script.match(/function catchChange[\s\S]*?\n  }/)[0])();
for(const item of series){
  const offline=trendRows(item,true), online=trendRows(item,false);
  assert.deepEqual(offline,online.slice(0,7));
  assert.ok(offline.every(([minutes,,type])=>minutes<=0 && type==='历史'));
  assert.equal(online.length,11);
  for(const [i,row] of online.entries())assert.equal(catchChange(item,i).value,row[1]);
  assert.equal(catchChange(item,6).delta,Math.round(item.history[6]*10)-Math.round(item.history[0]*10));
}

const sampleNote = Function('return ' + script.match(/function sampleNote[\s\S]*?\n  }/)[0])();
const below = sampleNote(reviewList(values,.8,false),80);
assert.equal(below,'模拟样本 · 最低分数 80% · 待复核 1 个：b');
assert.equal(sampleNote(reviewList(values,.8,true),80),below);
const done = sampleNote(reviewList(values,.8,false,checked),80);
assert.equal(done,'模拟样本 · 最低分数 80% · 待复核 0 个');
assert.match(handoverText(original,'A 区',below),/A 区\n模拟样本 .*待复核 1 个：b/);
assert.doesNotMatch(handoverText(original),/模拟样本/);
