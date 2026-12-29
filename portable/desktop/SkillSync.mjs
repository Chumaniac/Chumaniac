import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export async function exercise(page, { capture, edition }) {
  if (edition === 'workbench') {
    await page.locator('#load-example').click();
    await page.waitForFunction(() => document.querySelector('#root').value.length > 0);
    await page.locator('#verify').click();
    await page.locator('#result').waitFor({timeout:60000});
    await page.locator('#verify').click();
    await page.locator('#nav-history').click({timeout:60000});
    await page.locator('.previous-check').first().waitFor({timeout:30000});
    await page.locator('#history-paired').check();
    await page.locator('#history-filter').click();
    await page.waitForFunction(() => !document.querySelector('#history-filter').disabled &&
      document.querySelectorAll('.history-open').length === 1);
    await page.locator('.previous-check').first().click();
    await page.locator('#history-compare-result').waitFor();
    const before = page.locator('#history-compare-before'), after = page.locator('#history-compare-after');
    const pair = [await before.inputValue(), await after.inputValue()];
    await before.fill(pair[1]); await after.fill(pair[0]);
    await page.locator('#history-compare').click();
    await page.locator('#history-reorder').waitFor();
    assert(await page.locator('#history-compare-result').isHidden());
    await page.locator('#history-reorder').click();
    await page.locator('#history-compare-result').waitFor();
    assert.deepEqual([await before.inputValue(), await after.inputValue()], pair);
    const exported=page.waitForEvent('download');
    await page.locator('#save-comparison').click();
    const file=await exported;
    const summary=JSON.parse(await readFile(await file.path(),'utf8'));
    assert.deepEqual(Object.keys(summary).sort(),['counts','kind','schema']);
    assert.deepEqual(Object.keys(summary.counts).sort(),['added','changed','ongoing','resolved']);
    assert.ok(Object.values(summary.counts).every(n=>Number.isInteger(n)&&n>=0));
    await page.locator('#show-summary').click();
    const report=page.locator('#comparison-text');
    assert.match(await report.inputValue(),/新增/);
    const contents=await report.inputValue();
    assert.ok(pair.every(id=>!contents.includes(id)));
    await capture('share');
    await capture('compare');
    await after.fill('');
    assert.equal(await page.locator('#save-comparison').count(),0);
    return;
  }
  const valid = '---\nname: inventory-check\ndescription: Compare stock.\n---\n\nprivate sample';
  const file = text => ({name:'SKILL.md', mimeType:'text/markdown',buffer:Buffer.from(text)});
  await page.locator('#picker').setInputFiles([file(valid), file('invalid')]);
  await page.locator('#batch').waitFor();
  await page.locator('#next-problem').click();
  assert.equal(await page.locator('#batch').inputValue(),'1');
  await page.locator('#source').fill(valid + ' edited');
  const download = page.waitForEvent('download');
  await page.locator('#export-batch').click();
  const report = JSON.parse(await readFile(await (await download).path(), 'utf8'));
  assert.deepEqual(report.files, [
    {number:1,file:'SKILL.md',result:'valid',unsaved:false},
    {number:2,file:'SKILL.md',result:'valid',unsaved:true},
  ]);
  assert.ok(!JSON.stringify(report).includes('private sample'));
  await page.locator('#recheck-batch').click();
  assert.match(await page.locator('#batch-summary').innerText(),/2 份通过 .*0 份需修改 .*0 份待检查/);
  assert.equal(await page.locator('#batch').inputValue(),'1');
  await page.locator('#compare-batch').click();
  assert.match(await page.locator('#batch-delta').textContent(), /改善 1 · 退步 0 · 不变 1/);
  await capture('checklist');
  const backup=page.waitForEvent('download');
  await page.locator('#backup-batch').click();
  const bundle=await backup;
  const restore=page.locator('#picker');
  await restore.setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{}')});
  await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('保留'));
  assert.equal(await page.locator('#source').inputValue(),valid+' edited');
  await page.locator('#source').fill('replacement');
  page.once('dialog',d=>d.accept());
  await restore.setInputFiles({name:bundle.suggestedFilename(),mimeType:'application/json',buffer:await readFile(await bundle.path())});
  await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('已恢复'));
  assert.equal(await page.locator('#batch').inputValue(),'1');
  assert.equal(await page.locator('#source').inputValue(),valid+' edited');
  await capture('resume');
  await page.locator('#source').evaluate(input => input.setSelectionRange(9, 18, 'backward'));
  await page.locator('#batch').selectOption('0');
  await page.locator('#next-draft').click();
  assert.equal(await page.locator('#batch').inputValue(),'1');
  assert.deepEqual(await page.locator('#source').evaluate(input =>
    [input.selectionStart,input.selectionEnd,input.selectionDirection]), [9,18,'backward']);
  assert.equal(await page.locator('#source').inputValue(), valid+' edited');
  const saved = page.waitForEvent('download');
  await page.locator('#save-file').click();
  const copy = await saved;
  assert(await page.locator('#next-draft').isHidden());
  assert.equal(copy.suggestedFilename(),'02-SKILL.md');
  assert.equal(await readFile(await copy.path(),'utf8'),valid+' edited');
  const long=valid+'\n'+Array.from({length:700},(_,i)=>'line '+(i+1)).join('\n');
  await page.locator('#picker').setInputFiles([file(long)]);
  const editor=page.locator('#source');
  await page.waitForFunction(length=>document.querySelector('#source').value.length===length,long.length);
  await editor.press('Control+g');
  const line=page.locator('#line-target');
  await line.fill('720');
  await line.press('Enter');
  assert.match(await page.locator('#line-feedback').innerText(),/706/);
  await line.fill('706');
  await line.press('Enter');
  assert.equal(await editor.evaluate(el=>el.value.slice(el.selectionStart,el.selectionEnd)),'line 700');
  assert.ok(await editor.evaluate(el=>el.scrollTop>0));
  assert.equal(await editor.inputValue(),long);
  await capture('line');
}
