import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
const refresh = source.match(/async function refresh\([\s\S]*?\n}/)[0];

test('a late offline snapshot cannot replace a fresh dashboard for the same filter', async () => {
  const rendered = [], offlineStates = [];
  let release, firstSignal, calls = 0;
  const context = {
    URLSearchParams, AbortController, actor: { tenant: 'demo', scopeHash: 'a' },
    validQueueActor: () => true, snapshotKey: () => 'same', $: () => ({ value: 'x' }),
    batchAfter: '', batchBefore: '', dashboardController: null,
    renderSession(offline = false) { offlineStates.push(offline); },
    renderBatchDisposition() {}, usableSnapshot: () => true,
    api: async (_, options) => {
      if (++calls === 1) { firstSignal = options?.signal; throw Error('offline'); }
      return { tenant: 'demo', id: 'new' };
    },
    transact: () => new Promise(resolve => { release = resolve; }),
    databaseReady: Promise.resolve(), database: {}, saveSnapshot() {},
    draw: data => rendered.push(data.id),
  };
  vm.runInNewContext(refresh, context);
  const old = context.refresh();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(await context.refresh(), true);
  release({ data: { id: 'old' } });
  assert.equal(await old, false);
  assert.deepEqual(rendered, ['new']);
  assert.deepEqual(offlineStates, [true, false]);
  assert.equal(firstSignal.aborted, true);
});
