# 贡献

## 开始之前

需要 Node 24 和 npm。

```sh
npm ci
npm run check
npm test
```

## 按改动选择检查

[网页编辑器](browser/editor.js)的节奏文件和 Android 导出可用 `node --test test/browser-editor.test.ts test/android-waveform.test.ts` 检查。若调整播放、暂停或急停，请用[虚拟工作台](src/studio/core.ts)复现，不连接实体设备。

工作台的浏览器检查会读取 `dist/` 下的页面。请先执行 `npm run build`。macOS 上已安装标准路径的 Google Chrome 时，接着运行 `npm run test:studio:browser` 即可。

其他安装路径请设置 `HB_CHROME_PATH`。以下命令使用 Playwright 安装的 Chromium，可在 Bash 或 zsh 中运行。

```sh
npx playwright install chromium
HB_CHROME_PATH="$(node -p "require('playwright').chromium.executablePath()")" npm run test:studio:browser
```

在 PowerShell 中可以用 `$env:HB_CHROME_PATH = node -p "require('playwright').chromium.executablePath()"` 指定已安装的 Chromium，然后运行 `npm run test:studio:browser`。虚拟播放结果只说明软件行为，实际手感需在目标设备上另行确认。

## 提交

- 一个改动只解决一个问题，说明用户遇到了什么、改了什么、怎么验证的。
- 提交信息用 `类型: 说明` 的格式，例如 `fix: keep the draft when a save conflicts`。常用类型：`feat`、`fix`、`docs`、`test`、`refactor`、`chore`。
- 不要提交自己的模式库、`.env`、访问令牌或日志。
- 借用第三方代码时核对许可证，并在 `THIRD_PARTY_NOTICES.md` 里登记。
