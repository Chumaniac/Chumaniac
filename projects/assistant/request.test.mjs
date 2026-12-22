import assert from 'node:assert/strict';
import test from 'node:test';
import { endpointFor, payloadFor, requestAdvice, validModel } from './request.mjs';

const endpoint = endpointFor('https://example.invalid/test/v1');
const task = payloadFor('essay', 'test-model', '综合点评', '一段虚构的文字。');
const synthetic = 'temporary-test-value';
const answer = (content, finish_reason = 'stop') => Response.json({choices:[{message:{content},finish_reason}]});

test('only HTTPS endpoints without authority credentials or parameters', () => {
  for (const invalid of ['', '/v1', 'file:///notes', 'http://example.invalid', 'https://user:pass@example.invalid',
    'https://example.invalid?key=other', 'https://example.invalid/#token', 'https://example.invalid/foo\n/bar']) {
    assert.equal(endpointFor(invalid), null);
  }
  assert.equal(endpointFor('https://example.invalid').pathname, '/v1/chat/completions');
  assert.equal(endpointFor(endpoint.href + '/').href, 'https://example.invalid/test/v1/chat/completions');
  assert(!validModel('other\nname'));
  assert(validModel('family/model-name:latest'));
});

test('scope and content limits are checked before sending', () => {
  assert.throws(() => payloadFor('calendar', 'test', '综合点评', 'a'));
  assert.throws(() => payloadFor('essay', 'test', '读图顺序', 'a'));
  assert.throws(() => payloadFor('essay', 'test', '综合点评', ' '));
  assert.throws(() => payloadFor('essay', 'test', '综合点评', '稿'.repeat(15001)));
  const chart = payloadFor('chart', 'test', '读图顺序', '合成示例');
  assert.equal(chart.messages.length, 2);
  assert.match(chart.messages[1].content, /合成示例/);
  assert(!('tools' in chart));
  assert.match(task.messages[0].content, /不得.*给分/);
});

test('only the previewed body goes to the chosen destination in a single request', async t => {
  const controller = new AbortController();
  const stub = t.mock.method(globalThis, 'fetch', async () => answer('测试回复'));
  for (const value of ['', 'value with spaces']) {
    assert((await requestAdvice(endpoint, task, value, controller.signal)).error);
  }
  assert.equal(stub.mock.callCount(), 0);
  assert.deepEqual(await requestAdvice(endpoint, task, synthetic, controller.signal), {text:'测试回复'});
  assert.equal(stub.mock.callCount(), 1);
  const [url, init] = stub.mock.calls[0].arguments;
  assert.equal(url, endpoint.href);
  assert.equal(init.method, 'POST');
  assert.equal(init.redirect, 'error');
  assert.equal(init.credentials, 'omit');
  assert.equal(init.cache, 'no-store');
  assert.equal(init.referrerPolicy, 'no-referrer');
  assert.equal(init.signal, controller.signal);
  assert.equal(init.headers.Authorization, 'Bearer ' + synthetic);
  assert.deepEqual(JSON.parse(init.body), task);
  assert(!init.body.includes(synthetic));
});

test('failed calls never show provider diagnostics, reflected credentials or partial output', async t => {
  const cases = [
    () => { throw Error(synthetic); },
    ...[401, 403, 429, 503].map(status => () => new Response(synthetic, {status})),
    () => answer(synthetic), () => answer('partial','length'), () => answer(' '),
    () => answer('字'.repeat(50000)), () => new Response('unexpected text'), () => Response.json({})
  ];
  const stub = t.mock.method(globalThis, 'fetch', async () => { throw Error('unexpected request'); });
  for (const [i, make] of cases.entries()) {
    stub.mock.mockImplementationOnce(async () => make());
    const result = await requestAdvice(endpoint, task, synthetic, new AbortController().signal);
    assert(result.error && !JSON.stringify(result).includes(synthetic));
    assert.equal(result.text, undefined);
    assert.equal(stub.mock.callCount(), i+1);
  }
});
