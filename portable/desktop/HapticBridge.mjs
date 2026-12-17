import assert from 'node:assert/strict';

export async function exercise(page, { edition, capture }) {
  const studio = edition === 'workbench';
  const fields=page.locator('#steps input[type=number]');
  const unit=studio?1000:1;
  const times=()=>fields.evaluateAll((inputs,unit)=>inputs.filter((_,i)=>i%2===1).map(f=>Math.round(f.valueAsNumber*unit)),unit);
  if(studio) await page.locator('#pattern-name').fill('模拟节奏');
  await fields.first().fill('37');
  const time=fields.nth(1);
  await time.fill(String(199/unit));
  const count=await fields.count();
  await page.locator('#split-step').click();
  assert.equal(await fields.count(),count);
  assert.match(await page.locator('#copy-state').innerText(),/200/);
  await time.fill(String(501/unit));
  const before=await times();
  await time.press('Alt+Enter');
  assert.deepEqual(await times(),[250,251,...before.slice(1)]);
  assert.equal(await fields.nth(2).inputValue(),'37');
  assert.equal(await fields.nth(3).evaluate(el=>document.activeElement===el),true);
  await capture('split');
  const undo=page.locator(studio?'#undo-copy':'#undo-edit');
  await undo.click();
  assert.deepEqual(await times(),before);
  await fields.first().focus();
  await page.locator('#split-step').click();
  assert.deepEqual(await times(),[250,251,...before.slice(1)]);
  await fields.nth(2).fill('23');
  assert.equal(await fields.first().inputValue(),'37');
  assert.equal(await fields.nth(2).inputValue(),'23');
  assert.deepEqual(await times(),[250,251,...before.slice(1)]);
  const join = page.locator('#merge-step');
  await join.click();
  assert.match(await page.locator('#copy-state').innerText(),/强度/);
  assert.deepEqual(await times(),[250,251,...before.slice(1)]);
  await fields.nth(2).fill('37');
  await join.click();
  assert.deepEqual(await times(),before);
  assert.ok(await join.isDisabled());
  await capture('merge');
  await undo.click();
  assert.deepEqual(await times(),[250,251,...before.slice(1)]);
  assert.equal(await fields.nth(2).inputValue(),'37');
  if (!studio) {
    await page.locator('#redo-edit').click();
    assert.deepEqual(await times(),before);
  }
}
