import assert from 'node:assert/strict';

export async function exercise(page, { source, capture }) {
  const original = Array.from({length:880}, (_,i) => '句子'+i+'。');
  const edited = original.slice();
  edited[810] = '远处的结尾。';
  const n = source === 'candidate' ? 80 : 1;
  edited.splice(12,0,Array.from({length:n}, (_,i) => '新增'+i+'。').join(''));
  await page.locator('#essay').fill(original.join(''));
  await page.locator('#compare-revision').click();
  await page.locator('#revision-text').fill(edited.join(''));
  await page.locator('#run-comparison').click();
  assert.match(await page.locator('#revision-result').innerText(), /共 2 处/);
  await page.locator('#revision-forward').focus();
  await page.locator('#revision-forward').click();
  if (source === 'candidate') assert.equal(await page.evaluate(() => document.activeElement.id), 'revision-back');
  await page.keyboard.press('Shift+F7');
  assert.match(await page.locator('#next-draft').innerText(), /新增0/);
  if (source === 'candidate') {
    await page.locator('#change-kind').selectOption('rewrite');
    assert.match(await page.locator('#revision-result').innerText(), /共 1 处/);
  } else await page.locator('#revision-forward').click();
  await capture('compare');
  await page.locator('#find-sentence').click();
  assert.equal(await page.locator('#essay').evaluate(el => el.value.slice(el.selectionStart,el.selectionEnd)), '句子810');
  assert.equal(await page.locator('#essay').inputValue(), original.join(''));
}
