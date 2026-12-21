// Use only with a disposable local fixture.
const { chromium, expect } = require(process.env.PLAYWRIGHT_MODULE || '@playwright/test');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const context = await browser.newContext();
    const page = await context.newPage();
    const base = process.env.QUALITY_URL || 'http://127.0.0.1:14984';
    const batchId = 'synthetic-offline-' + Date.now();
    const delivered = [];
    page.on('response', response => {
      const request = response.request();
      if (new URL(response.url()).pathname === '/v1/batches' && request.method() === 'POST' && response.ok())
        delivered.push(request.postDataJSON().requestId);
    });
    await page.goto(base + '/#batch-title');
    await page.locator('#connect').click();
    await expect(page.locator('#batch-list option').first()).toBeAttached();
    const form = page.locator('#batch-form');
    const submit = form.getByRole('button', {name: '保存批次'});
    await form.locator('#batch-id').fill(batchId);
    await context.setOffline(true);
    await submit.click();
    await expect(page.locator('#pending')).toHaveText('1');
    await submit.click();
    await expect(form.locator('.form-feedback')).toHaveText('此批次已在待同步列表。', {timeout:4000});
    await expect(page.locator('#pending')).toHaveText('1');
    await form.locator('#mass').fill('1100');
    await submit.click();
    await expect(form.locator('.form-feedback')).toContainText('同一编号已有不同内容待同步');
    await expect(page.locator('#pending')).toHaveText('1');
    await context.setOffline(false);
    await page.locator('#connect').click();
    await expect(page.locator('#pending')).toHaveText('0', {timeout:25000});
    expect(delivered).toHaveLength(1);
    const trace = await page.request.get(base + '/v1/batches/' + batchId + '/trace');
    expect(trace.ok()).toBe(true);
    expect((await trace.json()).batch.massGrams).toBe(1000);
    console.log('PASS: offline repeat and conflicting edit preserve one original request; one acknowledged batch after reconnect');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
