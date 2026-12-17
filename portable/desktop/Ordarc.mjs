import assert from 'node:assert/strict';

export async function exercise(page, { capture }) {
  const civil = page.locator('#civil');
  for (const [day, lunar] of [['2023-03-22', '闰二月初一'], ['2024-02-10', '正月初一']]) {
    await page.locator('[data-date="' + day + '"]').click();
    assert.equal(await page.locator('#lunar').innerText(), lunar);
    assert.equal(await civil.inputValue(), day);
  }
  await civil.fill('2024-01-31');
  await page.locator('#forward-month').click();
  assert.equal(await civil.inputValue(), '2024-02-29');
  await page.locator('#forward-month').click();
  assert.equal(await civil.inputValue(), '2024-03-31');
  await page.locator('[data-civil="2024-03-31"]').press('PageUp');
  assert.equal(await civil.inputValue(), '2024-02-29');
  await page.locator('[data-civil="2024-02-29"]').press('ArrowRight');
  assert.equal(await civil.inputValue(), '2024-03-01');
  await page.locator('#month-name').click();
  await page.locator('#jump-year').fill('2023');
  await page.locator('#jump-months button').nth(2).click();
  await page.locator('.jump-confirm').click();
  assert.equal(await civil.inputValue(), '2023-03-01');
  await page.locator('[data-civil="2023-03-22"]').click();
  assert.equal(await page.locator('#lunar').innerText(), '闰二月初一');
  await civil.fill('2024-02-28');
  await page.locator('#pin-day').click();
  await civil.fill('2024-03-11');
  assert.match(await page.locator('#day-distance').innerText(), /晚 12 天/);
  await page.locator('#go-start').click();
  assert.equal(await civil.inputValue(), '2024-02-28');
  await civil.fill('2024-02-10');
  assert.match(await page.locator('#day-distance').innerText(), /早 18 天/);
  assert.equal(await page.locator('.between').count(), 17);
  await page.reload();
  assert.equal(await civil.inputValue(),'2024-02-10');
  assert.match(await page.locator('#day-distance').innerText(),/早 18 天/);
  await page.locator('#swap-days').click();
  assert.equal(await civil.inputValue(),'2024-02-28');
  assert.match(await page.locator('#day-distance').innerText(),/晚 18 天/);
  await capture('interval');
  await page.locator('#pin-day').click();
  assert.equal(await page.locator('.between').count(), 0);
  await capture('calendar');
  const checks = page.locator('.checklist input');
  assert.equal(await checks.count(), 3);
  for (const check of await checks.all()) await check.check();
  await page.reload();
  assert.equal(await page.locator('.checklist input:checked').count(), 3);
  await page.locator('#transfer-reset').click();
  assert.equal(await page.locator('.checklist input:checked').count(), 0);
}
