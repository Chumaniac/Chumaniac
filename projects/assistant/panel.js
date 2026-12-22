import {endpointFor, options, payloadFor, requestAdvice, validModel} from './request.mjs';

const byId = id => document.getElementById(id);
const field = byId('key');
const consent = byId('consent');
const excerpt = byId('excerpt');
const buttons = {setup:['next'], confirm:['back','send'], pending:['stop'], result:['copy','done']};
let context, target, payload, current, closePanel;

function clearSecret() {
  field.value = '';
  consent.checked = false;
  byId('send').disabled = true;
}

function show(name) {
  for (const id of Object.keys(buttons)) byId(id).hidden = id !== name;
  for (const button of document.querySelectorAll('.actions button')) button.hidden = !buttons[name].includes(button.id);
  byId('error').hidden = true;
  byId('status').textContent = name === 'setup' ? '下一步核对接收地址，再填写密钥。' : '';
  document.querySelector('main').scrollTop = 0;
}

function warn(message, focus) {
  byId('error').textContent = message;
  byId('error').hidden = false;
  focus?.focus();
}

function count() {
  byId('count').textContent = Array.from(excerpt.value).length.toLocaleString('zh-CN') + ' 字符';
}

window.startAssistant = (data, close) => {
  if (context || window.parent === window || !window.isSecureContext) return;
  context = data;
  closePanel = close;
  const essay = data.task === 'essay';
  document.documentElement.dataset.theme = data.dark ? 'dark' : 'light';
  document.documentElement.dataset.task = data.task;
  byId('product').textContent = essay ? '墨评  /  教师参考' : 'ORDARC  /  合成示例';
  byId('title').textContent = data.title;
  byId('focus').replaceChildren(...options[data.task].map(name => new Option(name, name)));
  byId('scope').textContent = essay ? '发送的正文 · 可删减' : '发送的示例';
  excerpt.readOnly = !essay;
  excerpt.value = data.text;
  count();
  byId('hint').textContent = essay
    ? '请先删去姓名、学校等个人信息。仅修改此次发送的副本，不带上图片、评分或历史记录。'
    : '仅解释当前选中的示例。日历、个人资料和其他页面内容不会发送。';
  byId('permission').textContent = essay
    ? '我已去除个人信息，有权将这段文字发送给上述服务。此次调用可能产生费用。'
    : '我确认将合成示例发送给上述服务，了解此次调用可能产生费用。';
  byId('result-title').textContent = essay ? '作文反馈草稿' : '示例解读';
  byId('result-info').textContent = essay ? '请由教师核对，建议不会自动写入评语或成绩。' : '仅用于理解合成示例，日历和命盘数据未更改。';
  byId('copy').textContent = essay ? '复制建议' : '复制解读';
  document.body.hidden = false;
  clearSecret();
  show('setup');
  byId('title').tabIndex = -1;
  byId('title').focus();
};

excerpt.oninput = count;
byId('next').onclick = () => {
  target = endpointFor(byId('endpoint').value);
  if (!target) return warn('请填写 HTTPS 接口地址，不能包含账号、查询参数或密钥。', byId('endpoint'));
  const model = byId('model').value.trim();
  if (!validModel(model)) return warn('请填写有效的模型 ID，不能包含空格。', byId('model'));
  const text = context.task === 'essay' ? excerpt.value : context.text;
  if (!text.trim() || Array.from(text).length > 15000) return warn('请保留 1 至 15,000 个字符。', excerpt);
  payload = payloadFor(context.task, model, byId('focus').value, text);
  byId('host').textContent = target.host;
  byId('destination').textContent = target.href;
  byId('model-name').textContent = '模型 · ' + model;
  byId('payload').open = false;
  byId('payload-label').textContent = '查看完整请求 · ' + (context.task === 'essay' ? '正文 ' : '合成示例 ') + Array.from(text).length + ' 字符';
  byId('preview').textContent = JSON.stringify(payload, null, 2);
  clearSecret();
  show('confirm');
  byId('host').tabIndex = -1;
  byId('host').focus();
};

byId('back').onclick = () => {
  clearSecret();
  target = payload = null;
  byId('preview').textContent = '';
  show('setup');
  byId('endpoint').focus();
};
function enableSend() {
  byId('send').disabled = !!current || !consent.checked || !field.value.trim();
}
field.oninput = enableSend;
consent.onchange = enableSend;

function cancel(message) {
  const active = current;
  if (!active) return;
  current = null;
  clearTimeout(active.timer);
  active.controller.abort();
  if (message) {
    show('confirm');
    warn(message, field);
  }
}

byId('stop').onclick = () => cancel('已停止等待。请求可能已计费，请核实后再决定是否重试。');
byId('send').onclick = async () => {
  if (current || !target || !payload || !consent.checked || !field.value.trim()) return;
  const key = field.value.trim();
  clearSecret();
  if (/^Bearer\s/i.test(key) || !/^[!-~]+$/.test(key)) return warn('只需填写密钥本身，不能包含空格。', field);
  if (key.length >= 8 && (target.href.includes(key) || byId('preview').textContent.includes(key))) {
    return warn('地址或内容中包含密钥。请返回删除，再使用新的密钥。', byId('back'));
  }
  const active = {controller:new AbortController()};
  current = active;
  active.timer = setTimeout(() => {
    if (current === active) cancel('等待超过 45 秒，已停止。本次请求可能已计费，请先核对用量。');
  }, 45000);
  byId('request-info').textContent = target.host + ' · ' + payload.model;
  show('pending');
  byId('pending').querySelector('h2').focus();
  const reply = await requestAdvice(target, payload, key, active.controller.signal);
  if (active !== current) return;
  clearTimeout(active.timer);
  current = null;
  if (reply.error) {
    show('confirm');
    warn(reply.error, field);
    return;
  }
  byId('answer').textContent = reply.text;
  show('result');
  byId('result-title').focus();
};

byId('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(byId('answer').textContent);
    byId('status').textContent = '已复制。';
  } catch { byId('status').textContent = '浏览器未允许复制，请选中文字手动复制。'; }
};

window.stopAssistant = () => {
  cancel();
  clearSecret();
  excerpt.value = '';
  byId('preview').textContent = byId('answer').textContent = '';
  context = payload = target = null;
};
window.addEventListener('pagehide', window.stopAssistant);
byId('close').onclick = byId('done').onclick = () => closePanel();
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !event.isComposing) {
    event.preventDefault();
    closePanel?.();
  }
});
