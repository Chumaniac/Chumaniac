import assert from "node:assert/strict";
import { summarizeNote } from "../demo-summary.ts";
const result = summarizeNote(
  "材料：合成阅读材料\n\n观察：保留原话\n补充观察\n\n下一步：周五核对",
);
assert.deepEqual(result.sources, ["合成阅读材料"]);
assert.deepEqual(result.observations, ["保留原话", "补充观察"]);
assert.deepEqual(result.nextSteps, ["周五核对"]);
assert.deepEqual(summarizeNote("<script>literal</script>").paragraphs, [
  "<script>literal</script>",
]);
assert.deepEqual(summarizeNote("").nextSteps, []);
assert.throws(() => summarizeNote("a".repeat(20001)));
assert.equal(
  summarizeNote("下一步：修改后的任务").nextSteps[0],
  "修改后的任务",
);
console.log(
  "PASS: literal note section grouping, edit recomputation, empty input and capacity",
);

// Seeded random notes: rules the summary relies on but states nowhere else.
function prng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const random = prng(20261208);
const pick = (items) => items[Math.floor(random() * items.length)];
const headings = ["材料", "资料来源", "来源", "问题", "观察", "结论", "下一步", "待办"];
const words = ["读完第三章", "原话：保留", "核对 2 处", "<b>literal</b>", "a:b", "下一步再说", "  缩进", "尾随空格  "];
const lists = ["sources", "observations", "nextSteps", "paragraphs"];
for (let round = 0; round < 500; round++) {
  const lines = [], expected = [];
  for (let index = 0, count = Math.floor(random() * 14); index < count; index++) {
    const kind = random();
    if (kind < .2) lines.push(pick(["", "   ", "\t"]));
    else if (kind < .55) {
      const content = random() < .25 ? "" : pick(words);
      lines.push(pick(["", " "]) + pick(headings) + pick(["", " "]) + pick([":", "："]) + pick(["", " "]) + content);
      if (content.trim()) expected.push(content.trim());
    } else {
      // A plain line never starts with a heading here, so it must survive as written.
      const content = pick(words.filter((word) => !headings.some((heading) => word.trim().startsWith(heading))));
      lines.push(content);
      expected.push(content.trim());
    }
  }
  const text = lines.join("\n"), summary = summarizeNote(text);
  const entries = lists.flatMap((name) => summary[name]);
  assert.equal(summary.schema, "ordarc.note-summary/v1");
  assert.deepEqual([...entries].sort(), [...expected].sort(), "a line was lost, duplicated or altered: " + JSON.stringify(text));
  assert.ok(entries.every((entry) => entry && entry === entry.trim()));
  for (const name of lists) {
    let from = 0;
    for (const entry of summary[name]) {
      const at = expected.indexOf(entry, from);
      assert.ok(at >= 0, "entries left their original order");
      from = at + 1;
    }
  }
  // The same note with Windows or old Mac line endings reads the same.
  assert.deepEqual(summarizeNote(text.replaceAll("\n", "\r\n")), summary, "CRLF changed the summary: " + JSON.stringify(text));
  // Saving a note again never changes its summary.
  assert.deepEqual(summarizeNote(text), summary);
}
assert.deepEqual(summarizeNote("材料：甲\r\n\r\n观察：乙\r\n下一步：丙"), summarizeNote("材料：甲\n\n观察：乙\n下一步：丙"));
assert.equal(summarizeNote("a".repeat(20000)).paragraphs.length, 1);
for (const value of [null, undefined, 3, ["a"], {}]) assert.throws(() => summarizeNote(value));
console.log("PASS: 500 seeded notes keep every line once, in order, with any line ending");

import { searchNotes } from "../demo-summary.ts";
const notes = [{title:"A",kind:"研习",notes:"🍂 [a].* 阅读"}];
assert.equal(searchNotes(notes, " [A].* ")[0].hit.index, 3);
assert.equal(searchNotes(notes, "研习")[0].hit, null);
assert.equal(searchNotes(notes, "(.*)").length, 0);
assert.equal(searchNotes(notes, " ").length, 1);

import { readFileSync } from 'node:fs';
const guide = readFileSync(new URL('../guide/index.html', import.meta.url), 'utf8');
const script = readFileSync(new URL('../guide/calendar.js', import.meta.url), 'utf8');
assert.match(guide,/src="\.\/calendar\.js"/);
// The fixed illustration must be self-contained and never be mistaken for a live chart.
assert.match(guide, /合成示例/);
assert.match(guide, /示例结果固定/);
assert.match(guide, /src="\.\/workbench\.js"/);
const weights = [...guide.matchAll(/<meter [^>]*value="([0-9.]+)"/g)].map(item => Number(item[1]));
assert.deepEqual(weights, [2.4, 41.6, 19.2, 28.6, 8.2]);
assert.equal(weights.reduce((sum, value) => sum + Math.round(value * 10), 0), 1000);
for (const [, href] of guide.matchAll(/(?:src|href)="\.\/([^"]+)"/g)) {
  assert.ok(readFileSync(new URL('../guide/' + href, import.meta.url)).length, href);
}
assert.deepEqual(readFileSync(new URL('../guide/ordarc.svg', import.meta.url)),
  readFileSync(new URL('../src/ordarc.svg', import.meta.url)));
for (const target of ['charts/new', 'charts/new?technique=ziwei', 'charts/new?technique=astrochart', 'consult/new']) {
  assert.ok(guide.includes('href="https://chumanic.com/' + target + '"'), target);
}
console.log("PASS: fixed chart, five weights, local artwork and formal workbench destinations");
const calendarSummary=Function('return '+script.match(/function calendarSummary[\s\S]*?\n  }/)[0])();
assert.equal(calendarSummary('甲,乙;丙\\丁\r\nEND:VEVENT'),'SUMMARY:甲\\,乙\\;丙\\\\丁  END:VEVENT');
const title='出行🌊'.repeat(30);
const folded=calendarSummary(title);
assert.ok(folded.split('\r\n').every(line=>Buffer.byteLength(line)<=75));
assert.equal(Buffer.from(folded).toString().replaceAll('\r\n ',''),'SUMMARY:'+title);
const shiftMonth = Function('return '+script.match(/function monthShift[\s\S]*?\n  }/)[0])();
assert.equal(shiftMonth('2024-01-31',1),'2024-02-29');
assert.equal(shiftMonth('2024-02-29',1,31),'2024-03-31');
assert.equal(shiftMonth('2025-02-28',-1,31),'2025-01-31');
assert.equal(shiftMonth('2025-03-31',-1),'2025-02-28');
assert.equal(shiftMonth('2024-12-12',1),'2025-01-12');
const calendarEntry = Function('let formatter; return '+script.match(/function calendarEntry[\s\S]*?\n  }/)[0])();
assert.deepEqual(calendarEntry('2024-02-10'),['甲辰','正月初一']);
assert.deepEqual(calendarEntry('2023-03-22'),['癸卯','闰二月初一']);
assert.deepEqual(calendarEntry('2024-02-11'),['甲辰','正月初二']);
assert.deepEqual(calendarEntry('2023-03-23'),['癸卯','闰二月初二']);
assert.deepEqual(calendarEntry('2024-02-19'),['甲辰','正月初十']);
assert.match(guide,/chumanic\.com\/library#backup-tools/);
assert.match(guide,/chumaniac\.github\.io\/shiye-notes/);
console.log("PASS: calendar examples, neighbouring days and migration links");

const fromParts = parts => Function('formatter', 'return '+script.match(/function calendarEntry[\s\S]*?\n  }/)[0])({
  resolvedOptions:()=>({calendar:'chinese'}),
  formatToParts:()=>Object.entries(parts).map(([type,value])=>({type,value}))
})('2024-02-09');
assert.deepEqual(fromParts({relatedYear:'2023',month:'腊月',day:'30'}),['癸卯','腊月三十']);
assert.equal(fromParts({month:'腊月',day:'30'}),null);
assert.equal(fromParts({relatedYear:'abc',month:'腊月',day:'30'}),null);
const adjacent = Function('return '+script.match(/function adjacentRange[\s\S]*?\n  }/)[0])();
assert.deepEqual(adjacent('2024-02-27','2024-02-28',1),['2024-02-29','2024-03-01']);
assert.deepEqual(adjacent('2024-01-02','2024-01-01',-1),['2023-12-31','2023-12-30']);
assert.deepEqual(adjacent('2024-03-09','2024-03-11',1),['2024-03-12','2024-03-14']);

const planWeekdays = Function("shiftDate","weekdayCodes",
  script.match(/function dayNumber[^\n]+/)[0] + "\nreturn " + script.match(/function weekdayPlan[\s\S]*?\n  }/)[0])(
  (day,n)=>new Date(Date.parse(day)+n*86400000).toISOString().slice(0,10), ['MO','TU','WE','TH','FR','SA','SU']);
const leapMonth={first:'2024-02-01',range:true,count:29};
assert.deepEqual(planWeekdays(leapMonth,31),{first:'2024-02-01',last:'2024-02-29',count:21,byDay:'MO,TU,WE,TH,FR'});
assert.deepEqual(planWeekdays(leapMonth,96),{first:'2024-02-03',last:'2024-02-25',count:8,byDay:'SA,SU'});
assert.equal(planWeekdays({...leapMonth,count:2},96).count,0);
assert.equal(planWeekdays(leapMonth,null),null);
assert.equal(planWeekdays({first:'2024-12-31',range:true,count:3},4).first,'2025-01-01');

const repeats = Function('repeat','shiftDate','return '+script.match(/function weeklyDates[\s\S]*?\n  }/)[0])(
  {value:'4'}, (day,n)=>new Date(Date.parse(day)+n*86400000).toISOString().slice(0,10));
assert.deepEqual(repeats({first:'2024-02-15'},2), ['2024-02-15','2024-02-29','2024-03-14','2024-03-28']);
assert.deepEqual(repeats({first:'2026-12-25'},4), ['2026-12-25','2027-01-22','2027-02-19','2027-03-19']);
assert.deepEqual(repeats({first:'2024-02-15'},1), ['2024-02-15','2024-02-22','2024-02-29','2024-03-07']);
assert.deepEqual(repeats(leapMonth,2), []);
