import assert from 'node:assert/strict';
import {analyzeInput, codePointLength, samples, revisionChanges, revisionSheet} from '../demo/dist/data.js';
assert.equal(codePointLength('😀中a'),3);
for(const value of ['\uD800', '\uDC00', '中\uD800😀\uDC00a', 'e\u0301', '👨‍👩‍👧‍👦', '😀'.repeat(15000)])
  assert.equal(codePointLength(value),Array.from(value).length);
assert.equal(analyzeInput('a'.repeat(15000)).length,15000);
assert.throws(()=>analyzeInput('a'.repeat(15001)));
assert.throws(()=>analyzeInput('  '));
for(const sample of Object.values(samples)){
  for(const feedback of sample.feedback)assert.ok(sample.text.includes(feedback.quote));
  assert.equal(sample.weights.reduce((a,b)=>a+b,0),100);
  if(sample.scores)assert.ok(sample.scores.every((v,i)=>v>=0&&v<=sample.weights[i]));
}
console.log('PASS: demo input boundaries, Unicode counts, sample citations and score ranges');

assert.deepEqual(revisionChanges('原文','原文'),[]);
const essay='温暖。🪴开花了。下雨了。回家。';
const changes=revisionChanges(essay,'温暖。🌸开花了。下雨了。回学校。');
assert.equal(changes.length,2);
assert.deepEqual(changes.map(x=>essay.slice(x.start,x.end)),['🪴','家']);
assert.deepEqual(changes.map(x=>x.to),['🌸','学校']);
assert.equal(revisionChanges('甲。丙。','甲。乙。丙。')[0].from,'');
assert.equal(revisionChanges('甲。乙。丙。','甲。丙。')[0].to,'');
assert.equal(revisionChanges('字。'.repeat(500),'字。'.repeat(500)+'末')[0].to,'末');
assert.deepEqual(revisionChanges('风大。雨停。','风小。雨落。').map(({start,end,to})=>[start,end,to]),[[1,2,'小'],[4,5,'落']]);

const longEssay=Array.from({length:900},(_,i)=>'第'+(i+1)+'天。');
const newEssay=longEssay.slice();
newEssay[850]='🌱发芽了。';
newEssay.splice(15,0,'下了一场雨。');
const original=longEssay.join('');
const edits=revisionChanges(original,newEssay.join(''));
assert.equal(edits.length,2);
assert.equal(edits[0].to,'下了一场雨。');
assert.equal(edits[1].to,'🌱发芽了');
assert.equal(original.slice(edits[1].start,edits[1].end),'第851天');

const base = Array.from({length:880},(_,i)=>'句子'+i+'。');
const insert = Array.from({length:80},(_,i)=>'新增'+i+'。').join('');
const updated = base.slice();
updated[810] = '远处的结尾。';
updated.splice(12,0,insert);
for (const [a,b] of [[base,updated],[updated,base]]) {
  const source=a.join(''),target=b.join('');
  const changes=revisionChanges(source,target);
  assert.equal(changes.length,2,'keep the long insertion and distant rewrite separate');
  assert.equal(changes[0].from||changes[0].to,insert);
  const restored=changes.reduceRight((text,change)=>text.slice(0,change.start)+change.to+text.slice(change.end),source);
  assert.equal(restored,target);
}

for(const [left,right] of [[base.join(''),updated.join('')],[updated.join(''),base.join('')],['甲。春。甲。','🌱。甲。春。雪。']]){
  for(const entry of revisionChanges(left,right)){
    assert.equal(right.slice(entry.targetStart,entry.targetEnd),entry.to);
    assert.equal(left.slice(entry.start,entry.end),entry.from);
  }
}

const first={prefix:'',from:'风大',to:'风小',suffix:'。'};
const second={...first};
const third={...first};
const sheet=revisionSheet('天气',[first,second,third],new Map([[third,'  '],[second,'  写清时间  ']]));
assert.doesNotMatch(sheet,/第 1 处/);
assert.match(sheet,/第 2 处 · 改写[\s\S]*老师建议　写清时间\r\n再修改　[\s\S]*第 3 处/);
assert.equal(sheet.match(/老师建议/g).length,1);

const reviewed=revisionSheet('复核',[first,second,third],new Map([[first,'保留'],[third,'复核']]),new Set([first]));
assert.match(reviewed,/还有 1 处/);
assert.match(reviewed,/\[x\] 第 1 处/);
assert.match(reviewed,/\[ \] 第 3 处/);
