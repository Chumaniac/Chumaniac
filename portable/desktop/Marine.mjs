import assert from 'node:assert/strict';

export async function exercise(page,{capture}) {
  await page.locator('a[href="#handover"]').click();
  const status=page.locator('#sheet-status');
  await status.waitFor({state:"visible"});
  const pick=kind=>page.locator('[data-sheet="'+kind+'"]').click();
  assert.match(await status.innerText(),/4 行待核对/);
  await pick('duplicate');
  await page.locator('#next-issue').click();
  await page.getByRole('button',{name:'按原单修正第 7 行'}).click();
  assert.match(await status.innerText(),/2 行待核对/);
  await page.reload();
  assert.match(await status.innerText(),/2 行待核对/);
  await pick('fields');
  await page.keyboard.press('Control+z');
  assert.match(await status.innerText(),/4 行待核对/);
  assert.equal(await page.evaluate(()=>document.activeElement.closest('details')?.dataset.line),'7');
  await capture('restore');
  await page.getByRole('button',{name:'按原单修正第 7 行'}).click();
  await pick('fixed');
  assert.equal(await page.locator('#sheet-rows details').count(),1);
  const download=page.waitForEvent('download');
  await page.locator('#export-sheet').click();
  const file=await download;
  assert.equal(file.suggestedFilename(),'marine-handover-fixed.csv');
  const {readFile}=await import('node:fs/promises');
  const csv=await readFile(await file.path(),'utf8');
  assert.match(csv,/7,LAN-1006/);
  assert.doesNotMatch(csv,/LAN-1003/);
  await page.locator('#undo-sheet').click();
  assert.match(await status.innerText(),/4 行待核对/);
  await page.reload();
  assert.match(await status.innerText(),/4 行待核对/);
}
