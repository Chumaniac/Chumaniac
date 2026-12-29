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
  const tasks = Array.from({length:40},(_,i)=>'Task '+(i+1));
  await body.fill('材料：private\n待办：[x] finished\n'+tasks.join('\n'));
  if (!await page.locator('#note-inspector').isVisible()) await page.locator('.outline-command').click();
  await page.getByRole('checkbox',{name:'Task 1',exact:true}).check();
  const pending = page.waitForEvent('download');
  await page.getByRole('button',{name:/仅导出未完成待办/}).click();
  const file = await pending;
  assert.equal(file.suggestedFilename(),'shiye-pending.md');
  const markdown = await readFile(await file.path(),'utf8');
  assert.doesNotMatch(markdown,/private|finished/);
  assert.deepEqual(markdown.split('\n').filter(s=>s.startsWith('- ')),tasks.slice(1).map(t=>'- [ ] '+t));
  const upload = () => page.locator('#checklist-file').setInputFiles({
    name:'shiye-pending.md',mimeType:'text/markdown',buffer:Buffer.from(markdown.replace('[ ] Task 2','[x] Task 2'))
  });
  const before = await body.inputValue();
  await upload();
  const confirm = page.getByRole('button',{name:'确认勾选'});
  await confirm.waitFor();
  assert.equal(await body.inputValue(), before);
  await confirm.click();
  assert.equal(await body.inputValue(), before.replace('Task 2','[x] Task 2'));
  await upload();
  await confirm.waitFor();
  assert(await confirm.isDisabled());
  await page.getByRole('button',{name:'取消同步'}).click();
  await page.getByRole('button',{name:'撤销同步'}).click();
  assert.equal(await body.inputValue(), before);
}
