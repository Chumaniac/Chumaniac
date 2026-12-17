import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { once } from 'node:events';
import { basename, join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { chromium } from 'playwright-core';

const [root, port, edition, prefix, source] = process.argv.slice(2);
const name = basename(root);
const { exercise } = await import('./' + name + '.mjs');
const workbench = edition === 'workbench';
const home = join(root, '..', 'profile');
await mkdir(home);
const win = process.platform === 'win32';
const executable = join(root, workbench ? 'app/node' : name) + (win ? '.exe' : '');
const args = workbench ? ['app/workbench.mjs', '--no-open'] : ['--no-open'];
const address = 'http://127.0.0.1:' + port;
async function listening(url) {
  try {
    await fetch(url, { signal: AbortSignal.timeout(800), redirect: 'manual' }).then(r => r.body?.cancel());
    return true;
  } catch { return false; }
}
if (!workbench) assert.equal(await listening(address), false, 'Port already in use');
const child = spawn(executable, args, {
  cwd: root, env: { ...process.env, HOME: home, LOCALAPPDATA: home, USERPROFILE: home },
  stdio: ['ignore', 'pipe', 'inherit']
});
const exit = once(child, 'exit');
let log = '', browser, page, url;
child.stdout.on('data', chunk => { log = (log + chunk).slice(-4096); });
try {
  for (let i = 0; i < 160; i++) {
    assert.equal(child.exitCode, null, 'Application closed during startup');
    url = workbench ? log.match(/http:\/\/127\.0\.0\.1:\d+(?=\r?\n)/)?.[0] : address;
    if (url && await listening(url)) break;
    await wait(125);
  }
  assert.ok(url && await listening(url), 'Application startup timed out');
  browser = await chromium.launch({ channel: 'chrome', headless: false });
  console.log(process.platform, name, edition, source, 'Chrome', browser.version());
  page = await browser.newPage({ viewport: {width: 1440, height: 960}, locale: 'zh-CN',
    timezoneId: 'America/Los_Angeles', serviceWorkers: 'block' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(10000);
  const capture = async label => {
    // Capture sticky navigation at the top, not over the middle of the full-page image.
    const top = await page.evaluate(() => window.scrollY);
    await page.evaluate(() => window.scrollTo({top:0,behavior:'instant'}));
    try {
      await page.screenshot({path: prefix + '-' + label + '.png', fullPage: true, animations: 'disabled'});
    } finally {
      await page.evaluate(y => window.scrollTo({top:y,behavior:'instant'}), top);
    }
  };
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  // Browser fallback may display identical missing-glyph boxes on minimal Linux systems.
  assert.ok(await page.evaluate(async () => {
    await document.fonts.ready;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    ctx.font = '32px sans-serif';
    const draw = char => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillText(char, 2, 40);
      return canvas.toDataURL();
    };
    return draw('日') !== draw('海');
  }), 'Chinese glyphs are unavailable');
  await exercise(page, { edition, capture, root, home });
  assert.deepEqual(errors, []);
  assert.equal(child.exitCode, null);
  assert.ok(await listening(url));
  await capture('final');
} catch (error) {
  await page?.screenshot({path: prefix + '-failed.png', timeout: 4000}).catch(() => {});
  throw error;
} finally {
  try { await browser?.close(); } finally {
    child.kill('SIGTERM');
    const force = setTimeout(() => child.kill('SIGKILL'), 8000);
    try { await exit; } finally { clearTimeout(force); }
    if (url) assert.equal(await listening(url), false, 'Application still accepting requests after exit');
  }
}
