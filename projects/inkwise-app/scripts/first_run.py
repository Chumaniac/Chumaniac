"""Local setup guidance; no downloads, grading, credentials or config mutations."""
from http.server import BaseHTTPRequestHandler, HTTPServer
import json
import secrets
import threading
from urllib.parse import urlparse


def serve_setup(port, check, *, model_name="inkwise-qwen-local", model_base_url="http://127.0.0.1:11434/v1"):
    token = secrets.token_urlsafe(32)
    origin = f'http://127.0.0.1:{port}'
    template = '''<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="application-name" content="inkwise-desktop-entry"><meta name="viewport" content="width=device-width,initial-scale=1"><title>墨评 · 准备本机评分</title>
<style>
:root{color-scheme:light;--bg:#f3f0e9;--card:#fffdf8;--ink:#302c2a;--muted:#6d655f;--accent:#6d3d4c;--on:#fff;--soft:#f1ebe6;--line:#e1d8d0}
@media(prefers-color-scheme:dark){:root{color-scheme:dark;--bg:#1d1c1c;--card:#282626;--ink:#f2ece7;--muted:#c0b9b4;--accent:#edb3c2;--on:#391823;--soft:#343030;--line:#504648}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.75 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif}
main{max-width:880px;margin:clamp(16px,5vh,64px) auto;padding:0 clamp(16px,4vw,40px)}
small{font-size:14px;font-weight:600;color:var(--accent)}h1,h2{font:600 clamp(26px,4vw,36px)/1.4 "Songti SC",serif;margin:12px 0}
h2{font-size:21px;margin:0 0 16px}article{background:var(--card);border:1px solid var(--line);padding:clamp(16px,4vw,32px);border-radius:14px;margin:24px 0}
p,li{overflow-wrap:anywhere;margin:10px 0}p{color:var(--muted)}ol{padding:0 0 0 22px}
pre{white-space:pre-wrap;overflow-wrap:anywhere;background:var(--soft);padding:18px;border-radius:8px;font:13px/1.8 ui-monospace,monospace}
button{border:0;border-radius:8px;background:var(--accent);color:var(--on);padding:12px 18px;line-height:1.45;font-weight:500;font-family:inherit;font-size:15px;min-height:46px;cursor:pointer}
button:hover{filter:brightness(1.1)}a:hover{text-decoration-thickness:2px}button:disabled{opacity:.6}a{color:var(--accent)}
:focus-visible{outline:3px solid var(--accent);outline-offset:3px}.skip{position:fixed;top:-90px}.skip:focus{top:4px;background:var(--card)}
details{padding:12px 16px;background:var(--soft);border-radius:9px}
summary{cursor:pointer;font-weight:550;color:var(--accent)}
pre{padding:8px 0}#copy{font-size:14px;min-height:40px;padding:8px 14px}
#retry{margin-top:16px}#status,main>p:last-child{font-size:13px}#status{margin-bottom:0}
:where(button, [role=button], .button, .action) {
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  transition: background-color 160ms, border-color 160ms, color 160ms, opacity 200ms, scale 200ms;
}
:is(button, [role=button], .button, .action):not(:disabled, [aria-disabled=true]):active { scale: .98; }
:is(button, [role=button], .button, .action):is(:disabled, [aria-disabled=true]) { opacity: .4; cursor: not-allowed; }
:is(button, [role=button], .button, a, input, textarea, select, summary):focus-visible {
  outline: 3px solid color-mix(in srgb, currentColor 40%, transparent);
  outline-offset: 3px;
}
:is(button, .button, .action) > svg { pointer-events: none; flex-shrink: 0; }
@media (prefers-reduced-motion:reduce) {
  :is(button, [role=button], .button, .action) { transition: none; }
  :is(button, [role=button], .button, .action):not(:disabled, [aria-disabled=true]):active { scale: 1; }
}
button,#retry { border-radius:12px; min-height:44px; font-weight:600; box-shadow:0 1px 2px rgb(0 0 0 / .05) }
#retry {background:var(--ink);color:var(--card)}
#retry:not(:disabled):hover {opacity:.88}

main{max-width:1100px}
.setup-layout{display:grid;grid-template-columns:minmax(0,1.45fr) minmax(270px,1fr);gap:22px;align-items:start;margin:26px 0}
.setup-layout article,.setup-check{min-width:0;margin:0}
.setup-layout article{padding:clamp(18px,2.5vw,32px)}
.setup-layout ol{list-style:none;counter-reset:step;padding:0}
.setup-layout li{counter-increment:step;position:relative;padding:2px 0 14px 44px}
.setup-layout li:before{content:counter(step,decimal-leading-zero);position:absolute;left:0;top:0;font:600 13px/32px ui-monospace,monospace;text-align:center;width:32px;border-radius:10px;color:var(--accent);background:var(--soft)}
.setup-check{position:sticky;top:24px;padding:26px;background:var(--card);border-radius:14px;border:1px solid var(--line);border-top:4px solid var(--accent)}
.setup-check svg{width:96px;float:right;color:var(--accent);margin:-3px 0 14px 8px}
.setup-check p{clear:both;font-size:14px}
.setup-check h2{margin:8px 0}
#retry{width:100%;background:var(--accent);color:var(--on)}
#retry:disabled{cursor:progress}
#status{background:var(--soft);padding:12px;border-radius:9px}
.setup-check:has([data-state=problem]) #status{border-inline-start:3px solid var(--accent);color:var(--ink)}
@media(max-width:770px){.setup-layout{display:flex;flex-direction:column-reverse;gap:14px}.setup-check,.setup-layout article{width:100%;position:static}.setup-check{padding:18px}.setup-check svg{width:68px}}
</style>
<a href="#main" class="skip">跳到主要内容</a><main id="main"><small>墨评 · 教师工作台</small><h1>准备评分服务</h1><p>本机评分服务尚未就绪。现有作业和报告会保留。</p>
<div class="setup-layout"><article><h2>首次使用</h2><ol><li>从 <a href="https://ollama.com/download" target="_blank" rel="noreferrer">Ollama 官网</a>安装并打开本机服务。选择本地模型，无需云端密钥。</li><li>打开「终端」，按下面的说明安装评分模型。下载需要网络和磁盘空间，已安装时可直接重新检查。</li></ol><pre>ollama pull deepseek-r1:7b
ollama pull bge-m3
inkwise_model_file="$(mktemp -t inkwise-model)"
printf 'FROM deepseek-r1:7b\nPARAMETER num_ctx 65536\nPARAMETER num_predict 4096\nPARAMETER temperature 0\n' &gt; "$inkwise_model_file"
ollama create inkwise-deepseek-local -f "$inkwise_model_file"
rm "$inkwise_model_file"</pre><p>使用其他服务时，请按学校提供的配置说明操作。</p></article><aside class="setup-check" aria-labelledby="check-title"><svg viewBox="0 0 104 74" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><rect x="7" y="14" width="72" height="51" rx="5" fill="currentColor" fill-opacity=".08"/><path d="M14 7h28q6 0 6 7v47q-1-5-7-5H14zM48 14q0-7 8-7h25v49H56q-7 0-8 5M21 21h19m-19 9h14m-14 9h17M57 21h16m-16 9h12"/><path d="M62 51l3-10 27-27 7 7-27 27zM88 18l7 7" fill="var(--card)"/></svg><small>连接状态</small><h2 id="check-title">检查评分服务</h2><p>已经配置过？直接检查，准备好后会自动打开教师工作台。</p><button id="retry">重新检查并打开工作区</button><p id="status" role="status" aria-live="polite">此检查只查询模型目录，不执行评分。</p></aside></div><p>准备好后，在登录页选择工作区里的 teacher-access.txt。请勿分享这个文件。正式教学前请先审核内置评分标准。</p></main>
<script nonce="TOKEN">document.querySelector('#retry').onclick=async()=>{const b=document.querySelector('#retry'),s=document.querySelector('#status');b.disabled=true;s.dataset.state='checking';b.textContent='正在检查…';s.textContent='正在检查本机服务…';try{const r=await fetch('/setup/check',{method:'POST',headers:{'X-Setup-Token':'TOKEN'}});const v=await r.json();if(v.ready){b.textContent='正在打开…';s.textContent='模型目录就绪，正在打开工作区…';let opened=false;for(let i=0;i<40;i++){await new Promise(r=>setTimeout(r,500));try{const h=await fetch('/health/ready');if(h.ok&&(await h.json()).status==='ready'){opened=true;location.reload();break;}}catch{}}if(!opened){s.textContent='工作区还在启动，稍后可以重新打开。';b.textContent='重新打开';b.disabled=false;b.onclick=()=>location.reload();}}else{b.textContent='再次检查';s.dataset.state='problem';s.textContent='尚未就绪：'+v.failed.map(key=>({'model-catalog':'评分模型未安装或服务未启动',database:'作业数据库',rules:'评分标准',frontend:'页面文件',model:'模型配置',retrieval:'检索服务',ocr:'图片识别',lexicon:'词库'})[key]||'本机配置').join('、')+'。请核对模型名称与服务，再重新检查。';b.disabled=false;}}catch{b.textContent='再次检查';s.dataset.state='problem';s.textContent='连接暂未恢复，请稍后重新检查。';b.disabled=false;}};</script></html>'''
    local = model_base_url.rstrip('/') in {'http://127.0.0.1:11434/v1', 'http://localhost:11434/v1'}
    if local and model_name.removesuffix(':latest') == 'inkwise-qwen-local':
        template = template.replace('deepseek-r1:7b', 'qwen2.5:7b').replace('inkwise-deepseek-local', 'inkwise-qwen-local').replace('65536', '32768')
    elif urlparse(model_base_url).hostname == 'api.deepseek.com':
        start = template.index('<ol>')
        end = template.index('</pre>', start) + len('</pre>')
        template = template[:start] + '''<p>当前准备使用 DeepSeek API。请在私人工作区的 .env 中填写 INKWISE_CLOUD_MODEL_API_KEY，并由管理员设置费用上限与 INKWISE_CLOUD_ENABLED。密钥只保存在本机，不要贴到聊天或提交仓库。</p><p>保存后重新打开墨评。新作业还需要选择云端处理并明确同意发送原文；未配置或未同意时不会评分。原作业与报告继续保留。本机向量服务已停用时，使用已校验的本地规则并显示检索提示。</p>''' + template[end:]
        template = template.replace('本机评分服务尚未就绪', '云端评分尚未启用或配置未完成')
    elif not (local and model_name.removesuffix(':latest') == 'inkwise-deepseek-local'):
        start = template.index('<ol>')
        end = template.index('</pre>', start) + len('</pre>')
        template = template[:start] + '<p>当前使用自定义评分服务。请按管理员说明核对服务地址、模型名称与访问凭据。本页不会改写已有配置或自动切换服务。</p>' + template[end:]
    if '<pre>' in template:
        template = template.replace('<pre>', '<details><summary>查看安装命令</summary><pre id="commands">')
        template = template.replace('</pre>', '</pre><button id="copy">复制命令</button><p id="copy-status" role="status"></p></details>')
        template = template.replace('</script>', """const copy=document.querySelector('#copy');
copy.onclick=async()=>{
  const code=document.querySelector('#commands'),status=document.querySelector('#copy-status');
  try{await navigator.clipboard.writeText(code.textContent);status.textContent='已复制。请先核对命令，再在终端运行。';}
  catch{const range=document.createRange();range.selectNodeContents(code);const selection=window.getSelection();
    selection.removeAllRanges();selection.addRange(range);status.textContent='已选中命令，请手动复制。';}
};
</script>""")
    page = template.replace('TOKEN', token).encode()
    ready = False

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def send(self, status, body, kind):
            self.send_response(status)
            self.send_header('Content-Type', kind)
            self.send_header('Content-Length', str(len(body)))
            self.send_header('Cache-Control', 'no-store')
            self.send_header('X-Content-Type-Options', 'nosniff')
            self.send_header('Content-Security-Policy', f"default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-{token}'; connect-src 'self'; frame-ancestors 'none'")
            self.end_headers()
            self.wfile.write(body)

        def do_GET(self):
            if self.headers.get('Host') != origin.removeprefix('http://'):
                return self.send(403, b'Forbidden', 'text/plain')
            if self.path not in {'/', '/workspace', '/workspace/', '/workspace/index.html'}:
                return self.send(404, b'Not found', 'text/plain')
            self.send(200, page, 'text/html; charset=utf-8')

        def do_POST(self):
            nonlocal ready
            if (self.path != '/setup/check' or self.headers.get('Host') != origin.removeprefix('http://')
                    or self.headers.get('Origin') != origin
                    or not secrets.compare_digest(self.headers.get('X-Setup-Token', ''), token)
                    or self.headers.get('Transfer-Encoding') or self.headers.get('Content-Length', '0') != '0'):
                return self.send(403, b'Forbidden', 'text/plain')
            report = check()
            ready = report['ready']
            body = json.dumps({'ready': ready, 'failed': [row['name'] for row in report['checks'] if row['status'] == 'fail']}).encode()
            self.send(200, body, 'application/json')
            if ready:
                threading.Thread(target=self.server.shutdown, daemon=True).start()

    class Server(HTTPServer):
        allow_reuse_address = True

        def get_request(self):
            connection, address = super().get_request()
            connection.settimeout(3)
            return connection, address

    with Server(('127.0.0.1', port), Handler) as server:
        server.serve_forever(poll_interval=.2)
    return ready
