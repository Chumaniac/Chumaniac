<div align="center">
  <img src="src/ordarc.svg" width="60" height="60" alt="" />
  <h1>Ordarc · 命盘与研习工作台</h1>
  <p>读一张八字命盘，查一天的农历，或在正式站建立自己的研习记录。</p>
  <p><strong><a href="https://chumaniac.github.io/Chumaniac/ordarc-experience-shell/">在线试用</a></strong>　·　<a href="https://chumaniac.github.io/Chumaniac/ordarc-experience-shell/#calendar">直接查日期</a>　·　<a href="https://chumanic.com/">打开正式站 ↗</a>　·　<a href="https://github.com/Chumaniac/Chumaniac/releases/tag/ordarc-desktop-2026.12.29.1">下载离线日历</a>　·　<a href="https://chumaniac.github.io/Chumaniac/">全部项目</a></p>
</div>

[![Ordarc 在线试用实拍。点选四柱查看说明，也可以切换五行分布。下方是八字、紫微斗数、西洋占星和问事入口。](docs/preview/online.png)](https://chumaniac.github.io/Chumaniac/ordarc-experience-shell/)

## 先试一张命盘

打开[在线工作台](https://chumaniac.github.io/Chumaniac/ordarc-experience-shell/)，选中「日柱」就能看到日主「癸」。切到「五行分布」，可以对照木、火、土、金、水的权重。切回四柱时，刚才选中的一柱仍会保留。

试用版使用正式站提供的固定合成示例，无需填写出生资料。想排自己的命盘，可以直接选择[八字](https://chumanic.com/charts/new)、[紫微斗数](https://chumanic.com/charts/new?technique=ziwei)或[西洋占星](https://chumanic.com/charts/new?technique=astrochart)。要记录一个具体问题，可以试试[塔罗与六爻](https://chumanic.com/consult/new)。

| 入口 | 可以做什么 | 数据如何处理 |
| --- | --- | --- |
| [公开试用版](https://chumaniac.github.io/Chumaniac/ordarc-experience-shell/) | 点读四柱、查看五行、查农历、推算日期、导出日程 | 示例固定。日期计算在浏览器完成，跳转时不附带输入内容 |
| [Ordarc 正式站](https://chumanic.com/) | [全部技法](https://chumanic.com/techniques)、个人排盘、问事、研习、报告和会员服务 | 在正式站管理记录，换机前请先[备份](https://chumanic.com/library#backup-tools) |
| [离线日历](https://github.com/Chumaniac/Chumaniac/releases/tag/ordarc-desktop-2026.12.29.1) | 在 Mac、Windows、Linux 上离线查日期，也可下载[通用网页包](https://github.com/Chumaniac/Chumaniac/releases/download/ordarc-desktop-2026.12.29.1/Ordarc-web-guide.zip) | 独立发行，功能以下载页所列版本为准 |

## 试试跨月日程

网页版选中单日，先选重复次数，再选每周、每 2 周或每 4 周。比如从 2024 年 2 月 15 日起，每 2 周读书一次，共 4 次，预览和导出的日程都会包含 2 月 29 日。每 4 周固定间隔 28 天。

点「整周」选中当前日期所在的周一至周日，点「整月」选中当月第一天到最后一天。先核对起止日期和天数，再导出。点「撤销选区」可回到刚才的日期和导出范围。

要把一整月的晨读放在周一到周五，点「整月」，再选「周一至五」。也可以逐个点选星期，确认首次、末次和总次数后导出。星期筛选不计算节假日和调休。

从 [日历](https://chumaniac.github.io/Chumaniac/ordarc-experience-shell/#calendar) 选中 2024 年 2 月 28 日，点「设为起点」，再选 3 月 1 日。中间有一个闰日，所以两天相隔 2 天，算上首尾一共 3 天。选择「整个区间」，填入标题后就能导出全天日程，导入手机或电脑日历。

![试用版日历实拍。示例日程从 2 月 28 日到 3 月 1 日，含首尾共 3 天。](docs/preview/calendar.png)

- 点击月份可跳到指定年月。日期范围为 1901 至 2100 年，按香港时区换算。两个对照示例取自[香港天文台年历](https://www.hko.gov.hk/sc/gts/time/conversion.htm)。
- 选好区间后点「下一段」，就能查看紧接着的同样天数。也可以输入天数向前或向后推算。
- 同一标签页刷新后会恢复已固定的日期区间和导出范围，日程标题不会保存。复制失败时可手动复制日期。
- [换机清单](https://chumaniac.github.io/Chumaniac/ordarc-experience-shell/#transfer)只记勾选进度。误清空后，在重新勾选或刷新前可以撤销。以前的个人笔记请用原浏览器打开[拾页](https://chumaniac.github.io/shiye-notes/)。

## 公开源码

直接打开 [guide/index.html](guide/index.html) 即可在本机试用，页面、脚本和图片都在同一目录。正式站的排盘引擎、账户和商业服务独立维护。

| 模块 | 实现 |
| --- | --- |
| 示例工作台 | [HTML](guide/index.html) 和 [CSS](guide/workbench.css) 负责布局，[原生 JavaScript](guide/workbench.js) 负责四柱选择、五行切换和导航 |
| 日历工具 | [calendar.js](guide/calendar.js) 使用浏览器的国际化日期接口换算农历，生成可导入系统日历的 iCalendar 文件 |
| React 组件 | [TypeScript 源码](src/index.tsx) 提供页头、导航和标签页。[文字记录示例](demo.tsx) 展示组件用法与本地存储 |
| 桌面程序 | [Mac 构建说明](desktop/README.md) 介绍独立窗口和本机资源加载方式 |

<details>
<summary>开发环境、组件接入与本机示例</summary>

### 在本机运行组件示例

需要 Node 20.19.x 或 22.12 及以上。

```sh
git clone https://github.com/Chumaniac/Chumaniac.git
cd Chumaniac/projects/ordarc-experience-shell
npm ci
npm run dev
```

打开 `http://127.0.0.1:18872`。不需要账号或环境变量。

### 在 React 项目里使用组件

组件包没有发布到 npm，可从本仓库打包后安装。

```sh
# 在本仓库目录
npm pack
# 在你的项目目录
npm install /path/to/ordarc-experience-shell-0.1.0.tgz
```

```tsx
import { ProductHeader, ProductNavigation } from '@ordarc/experience-shell';
import '@ordarc/experience-shell/styles.css'; // 可选

<ProductHeader>
  <a href="/">我的产品</a>
  <ProductNavigation navigationLabel="主要导航" toggleLabel="菜单">
    <a href="/services">服务</a>
    <a href="/help">帮助</a>
  </ProductNavigation>
</ProductHeader>
```

组件包提供的是 TSX 源码，你的项目需要 React 18 和能处理 TSX 的打包工具（例如 Vite）。每个组件的参数和键盘行为见[组件说明](docs/components.md)，完整的示例见 [examples/consumer.tsx](examples/consumer.tsx)。

### 系统要求

| 用法 | 要求 |
|---|---|
| 浏览器试用 | 当前版本的 Chrome、Edge、Safari 或 Firefox |
| 本机运行 | Node 20.19.x 或 22.12 及以上，npm |
| 使用组件 | React 18.3，能处理 TSX 的打包工具 |
| Mac 窗口程序（可选） | 从源码构建，见 [desktop/README.md](desktop/README.md) |

### 本机组件示例的数据

记录和外观设置保存在当前浏览器里，不上传。最多保存 50 条记录，合计最多 500 万个字符，单条正文最多 20,000 字。单条导入文件上限为 2 MiB。

在多个窗口编辑时，如果其他窗口已更改记录，当前窗口会阻止覆盖。请先导出草稿，刷新后再核对。

清除浏览器数据前，先备份记录。未保存的草稿可单独导出 JSON。

### 恢复本机示例记录

用「打开记录文件」打开本页导出的 JSON。单条记录作为草稿打开。恢复整份备份前可预览新增的记录，已有记录会保留。

命盘和问事备份请在[正式工作台](https://chumanic.com/)恢复。

</details>

[组件说明](docs/components.md) · [设计规范](DESIGN.md) · [贡献指南](CONTRIBUTING.md) · [安全反馈](SECURITY.md)

本仓库代码使用 [MIT 许可](LICENSE)。正式站的计算引擎、上游资料、Ordarc 商标和品牌配图不在代码许可范围内。技法配图来自 [Ordarc 正式站](https://chumanic.com/)，页面预览由公开试用版使用合成数据截取。依赖项遵循各自的许可。

[桌面发行记录](https://github.com/Chumaniac/Chumaniac/releases/tag/ordarc-desktop-2026.12.29.1) · [2026.12.18.4 安装包与校验文件](https://github.com/Chumaniac/Chumaniac/releases/tag/ordarc-desktop-2026.12.18.4) · [全部公开项目](../README.md)
