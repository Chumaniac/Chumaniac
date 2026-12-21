# 组件说明

组件从 `@ordarc/experience-shell` 导入。入口不带样式；需要现成样式时另外导入 `@ordarc/experience-shell/styles.css`。

组件只负责页面结构，不发请求、不读写存储。链接地址、标题层级、页面语言和焦点样式由使用方决定。

## ProductHeader

页头，渲染一个 `header` 元素。

| 参数 | 说明 |
|---|---|
| `children` | 页头内容，通常是品牌链接和导航 |

一个页面只放一个页头和一个 `main`。

## ProductNavigation

可折叠的导航。宽度不超过 720px 时收成一个按钮，点击展开。

| 参数 | 默认值 | 说明 |
|---|---|---|
| `children` | — | 导航里的链接 |
| `navigationLabel` | `主要导航` | 导航区域的名称，供读屏软件使用 |
| `toggleLabel` | `菜单` | 折叠按钮上的文字 |

- 按 Esc 收起并把焦点还给按钮；选择链接、点击导航以外的地方或窗口变宽后也会收起。
- 它是一组普通链接，不使用菜单角色，也不锁定焦点。
- 服务端渲染时链接保持可见。

## ProductTabs

横向标签页，需要手动激活：方向键只移动焦点，按 Enter、空格或点击才切换。

| 参数 | 默认值 | 说明 |
|---|---|---|
| `items` | — | `{ id, label, panel }` 的数组。`id` 和 `label` 不能为空，`id` 不能重复 |
| `defaultTabId` | 第一项 | 初始选中的标签；找不到时选第一项 |
| `ariaLabel` | `内容分区` | 标签组的名称 |
| `onTabChange` | — | 用户切换标签时调用，初始选中不会触发 |

- 左右方向键循环移动，Home 和 End 跳到首尾。
- 没有选中的面板仍然保留在页面里，只是隐藏，所以面板里的输入内容在切换后还在。标签页数量多或内容很大时，请在使用方自己管理。
- `items` 为空时不渲染任何内容；`id` 或 `label` 不合规时抛出错误。
- 从 `items` 里移除当前选中的一项后，自动选中剩下的第一项。

行为依据 [WAI-ARIA 手动激活标签页模式](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/examples/tabs-manual/)。

## ServiceCard

一张不可点击的卡片，渲染为 `article`，包含标题和一段说明。

| 参数 | 默认值 | 说明 |
|---|---|---|
| `title` | — | 标题 |
| `description` | — | 说明文字 |
| `headingAs` | `h2` | 标题级别，可选 `h2`、`h3`、`h4` |
| `children` | — | 卡片里的链接或按钮 |

不要把整张卡片包进一个链接或按钮里。

## ProductFooter

页脚，渲染一个 `footer` 和其中的导航。

| 参数 | 默认值 | 说明 |
|---|---|---|
| `name` | — | 产品名称 |
| `description` | — | 一句说明 |
| `children` | — | 页脚链接。直接放链接，不要再套 `nav` 或 `footer` |
| `navigationLabel` | `页脚导航` | 导航区域的名称 |

## ProductBoundary

渲染出错时显示备用内容。

| 参数 | 说明 |
|---|---|
| `fallback` | 出错时显示的内容，必须提供 |
| `children` | 正常内容 |

只处理浏览器端渲染时抛出的错误，不处理请求、事件回调和服务端渲染的错误，也不会替你保存用户正在编辑的内容。

## 样式

`styles.css` 只作用于组件自己的类名，不改页面的全局样式。可以用这几个变量调整颜色：

| 变量 | 用途 |
|---|---|
| `--ordarc-surface` | 页头和页脚的背景 |
| `--ordarc-card` | 卡片、标签页的背景 |
| `--ordarc-foreground` | 文字颜色 |
| `--ordarc-focus` | 焦点轮廓 |

不使用 `styles.css` 时，自己为这些类名写样式：`product-navigation`、`product-navigation-toggle`、`product-navigation-links`、`product-tabs`、`product-tablist`、`product-tab`、`product-tabpanel`。带 `hidden` 属性的元素要保持隐藏，导航的折叠宽度保持 720px。

仓库里的 `demo.css` 只给试用页用，不要当作组件样式。

## 检查

```sh
npm run typecheck
npm run build
npm run test:consumer
```

`npm run test:consumer` 会把组件包打包，安装到一个全新的目录里，检查类型、构建和服务端渲染。这些检查不能代替读屏软件的实际测试。

当隐藏面板包含较大的表单或图表时，可使用 `<ProductTabs items={items} deferPanels />`。未访问面板保留标签关联但暂不挂载内容。首次打开后切换标签仍保留输入状态。默认行为保持全部挂载。
