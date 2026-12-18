import assert from 'node:assert/strict';

export async function exercise(page, { capture }) {
  const original = Array.from({length:880}, (_,i) => '句子'+i+'。');
  const edited = original.slice();
  edited[810] = '远处的结尾。';
  edited.splice(12,0,Array.from({length:80}, (_,i) => '新增'+i+'。').join(''));
  await page.locator('#essay').fill(original.join(''));
  await page.locator('#compare-revision').click();
  await page.locator('#revision-text').fill(edited.join(''));
  await page.locator('#run-comparison').click();
  assert.match(await page.locator('#revision-result').innerText(), /共 2 处/);
  await page.locator('#revision-forward').focus();
  await page.locator('#revision-forward').click();
  assert.equal(await page.evaluate(() => document.activeElement.id), 'revision-back');
  await page.keyboard.press('Shift+F7');
  assert.match(await page.locator('#next-draft').innerText(), /新增0/);
  await page.locator('#change-kind').selectOption('rewrite');
  assert.match(await page.locator('#revision-result').innerText(), /共 1 处/);
  await page.locator('#change-kind').selectOption('all');
  assert.match(await page.locator('#revision-result').innerText(), /第 2 处/);
  const keyword=page.locator('#change-search');
  await keyword.fill('新增79');
  assert.match(await page.locator('#revision-result').innerText(), /共 1 处/);
  await page.locator('#change-kind').selectOption('rewrite');
  assert.ok(await page.locator('#find-revision').isHidden());
  assert.equal(await page.locator('#next-draft').innerText(),'');
  await keyword.fill('810');
  assert.match(await page.locator('#next-draft').innerText(),/远处的结尾/);
  await keyword.fill('结尾');
  await page.locator('#change-kind').selectOption('all');
  await capture('search');
  await keyword.fill('');
  assert.match(await page.locator('#revision-result').innerText(), /第 2 处/);
  await page.locator('#find-revision').click();
  assert.equal(await page.locator('#revision-text').evaluate(el => el.value.slice(el.selectionStart,el.selectionEnd)), '远处的结尾');
  assert.ok(await page.locator('#revision-text').evaluate(el => el.scrollTop>0));
  const controls = await page.locator('#revision-back,#revision-forward,#change-kind').evaluateAll(items =>
    items.map(item => ({ width:item.offsetWidth,height:item.offsetHeight,top:item.offsetTop })));
  assert.ok(controls.every(({width,height}) => width >= 64 && height >= 36));
  assert.equal(controls[1].top,controls[2].top);
  await capture('compare');
  await page.locator('#find-sentence').click();
  assert.equal(await page.locator('#essay').evaluate(el => el.value.slice(el.selectionStart,el.selectionEnd)), '句子810');
  assert.equal(await page.locator('#essay').inputValue(), original.join(''));
}
