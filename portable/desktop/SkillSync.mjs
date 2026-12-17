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
    await capture('compare');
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
  await capture('checklist');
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
}
