// Only the hosted writing and sample-chart pages load this script.
(() => {
  const task = document.currentScript.dataset.assistant;
  const panelURL = new URL('panel.html', document.currentScript.src);
  const essay = task === 'essay';
  const byId = id => document.getElementById(id);
  const title = essay ? 'AI 辅助批改' : 'AI 解读示例';
  if (window.top !== window || !window.isSecureContext || !window.HTMLDialogElement) return;

  function snapshot() {
    if (!essay) {
      const group = byId('pillars').hidden ? 'elements' : 'pillars';
      const values = Array.from(byId(group).children, button => button.textContent.trim()).join('、');
      return '合成示例 · ' + (group === 'pillars' ? '四柱' : '五行') + '\n' + values +
        '\n当前选项：' + byId('sample-name').textContent + '\n' + byId('sample-note').textContent;
    }
    const text = byId('essay').value;
    const tooLong = Array.from(text).length > 15000;
    if (!byId('text-confirmed').checked || !text.trim() || tooLong) {
      if (byId('pane-paper').getAttribute('aria-pressed') !== 'true') byId('pane-paper').click();
      const message = byId('input-error');
      message.textContent = !text.trim() ? '请先填写作文正文。' : tooLong
        ? '原文最多 15,000 字，请先缩短正文。' : '请先核对原文，勾选确认后再使用 AI。';
      message.scrollIntoView({block:'center'});
      if (text.trim() && !tooLong) byId('text-confirmed').focus({preventScroll:true});
      else byId('essay').focus();
      return;
    }
    byId('input-error').textContent = '';
    return text;
  }

  function open(event) {
    if (byId('assistant-dialog')) return;
    const text = snapshot();
    if (!text) return;
    const origin = event.currentTarget;
    const dialog = document.createElement('dialog');
    dialog.id = 'assistant-dialog';
    dialog.setAttribute('aria-label', title);
    const frame = document.createElement('iframe');
    frame.title = title;
    frame.referrerPolicy = 'no-referrer';
    const fallback = document.createElement('button');
    fallback.textContent = '无法加载 AI 面板，点击关闭';
    fallback.hidden = true;
    const close = () => {
      frame.contentWindow?.stopAssistant?.();
      dialog.close();
      dialog.remove();
      window.removeEventListener('pagehide', close);
      origin.focus({preventScroll:true});
    };
    fallback.onclick = close;
    dialog.oncancel = event => { event.preventDefault(); close(); };
    dialog.onclick = event => { if (event.target === dialog) close(); };
    window.addEventListener('pagehide', close);
    frame.onload = () => {
      if (!dialog.open) return;
      if (typeof frame.contentWindow?.startAssistant !== 'function') {
        frame.hidden = true;
        fallback.hidden = false;
        fallback.focus();
        return;
      }
      const scheme = document.documentElement.dataset.theme;
      const dark = !essay || scheme === 'dark' || (scheme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
      frame.contentWindow.startAssistant({task, text, dark, title}, close);
    };
    frame.src = panelURL;
    dialog.append(frame, fallback);
    document.body.append(dialog);
    dialog.showModal();
  }

  function trigger() {
    const button = document.createElement('button');
    button.className = 'assistant-trigger';
    button.type = 'button';
    button.setAttribute('aria-haspopup', 'dialog');
    button.textContent = title;
    button.onclick = open;
    return button;
  }
  if (essay) {
    document.querySelector('.privacy-note').lastChild.textContent = '手动批改留在本机，AI 需另行确认';
    document.querySelector('#review-panel .checkpoint').prepend(trigger());
    byId('grade').after(trigger());
  } else {
    const link = document.querySelector('.reading .action');
    const actions = document.createElement('div');
    actions.className = 'sample-actions';
    link.before(actions);
    actions.append(trigger(), link);
  }
})();
