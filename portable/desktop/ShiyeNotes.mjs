import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export async function exercise(page, { capture }) {
  const title = page.locator('#note-title');
  const body = page.locator('#note-body');
  await title.fill('海港手记');
  await body.fill('观察：潮线向外移动。\n');
  await body.press('End');
  await body.press('/');
  await page.locator('.section-menu').waitFor();
  await body.press('ArrowUp');
  await body.press('Enter');
  assert.match(await body.inputValue(), /\n下一步：$/);
  await page.keyboard.insertText('核对船期。');
  const text = await body.inputValue();
  await page.locator('.file-tools summary').click();
  const download = page.waitForEvent('download');
  await page.locator('.save-copy').click();
  const copy = JSON.parse(await readFile(await (await download).path(), 'utf8'));
  assert.equal(copy.note.title, await title.inputValue());
  assert.equal(copy.note.notes, text);
  await page.keyboard.press('Escape');
  assert.ok(await page.locator('.save-copy').isHidden());
  await capture('export');
}
