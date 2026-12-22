# Chumanic Journal

**[打开阅读页](https://chumaniac.github.io/Chumaniac/chumanic-blog/)** · [全部项目](https://chumaniac.github.io/Chumaniac/) · [历史离线版](https://github.com/Chumaniac/Chumaniac/releases/tag/legacy-journal-2026.11.17)

在目录里搜索标题或正文，选择一篇开始阅读。窄屏上点「目录」展开搜索，按 Esc 收起。

搜索结果上方显示当前文章的匹配位置。用上下箭头逐处查看，点「×」清空搜索并保留当前文章。手机上在搜索框按回车，可以直接回到正文。

| 文章 | 主题 |
| --- | --- |
| 留一份能核对的输入 | 复查领料单时，怎样让同事找到计算依据 |
| 读懂一次检查的警告 | 目录检查通过后，哪些声明还需要复核 |
| 断网时还能看到什么 | 如何区分上次保存的结果和本次刷新状态 |

## 换个浏览器接着读

1. 在「阅读设置」调整字号、行距和栏宽。点「下次从这篇开始」，当前浏览器会记住文章。
2. 在「备份设置」点「导出」，保存 `journal-reading-profile.json`。
3. 在新浏览器打开阅读页，点「备份设置」里的「导入」，选择刚才的文件。

设置文件只记录文章编号和排版选项，不含文章正文或滚动位置。导入上限为 8 KiB。若浏览器限制本地存储，关闭页面前请导出一份设置。

## 本地预览

在仓库根目录启动本地服务，让浏览器通过 HTTP 加载页面和脚本模块。

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory projects/chumanic-blog/site
```

打开 `http://127.0.0.1:8000/`。文章和阅读逻辑在 [journal.js](site/journal.js)，排版在 [journal.css](site/journal.css)。修改导入导出逻辑后，可在仓库根目录运行以下测试。

```sh
node --test projects/chumanic-blog/tests/reading-profile.test.mjs
```

[许可说明](LICENSE)
