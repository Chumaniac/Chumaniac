---
name: 澜知海洋
colors:
  canvas: "#f3f5f1"
  surface: "#ffffff"
  ink: "#172f39"
  accent: "#006b67"
spacing:
  control: 8px
  group: 16px
  section: 24px
---

# 澜知海洋

先选观测、样本或批次，再调整鱼种和网络。信息密度以能在同一视野比较四项读数为准。

## 色彩与层次

浅色依次为底色、内容面、正文和主操作。深色对应 `#0f1416`、`#161c1f`、`#e4eaea`、`#5fc4ba`。原生焦点、错误和警告保留独立语义。

## 布局与组件

- 四列读数共用一个底面，窄屏排为两列。数值和单位相邻，预测区间紧跟预测值。
- 实线为观测，虚线和区间带为预测。选中时刻的读数放在图顶，时间轴可点击、拖动、按方向键或逐步调整。
- 模拟数据标记始终可见。离线状态说明哪些数据仍可查看，操作禁用要给出原因。

## 回归检查

检查前后 15 分钟、首尾边界和鱼种切换；样本清单必须与可见筛选结果一致。

## 设计参考

[Stringers · linear](https://github.com/komako-workshop/stringers/tree/main/design-md/linear) · [Stringers · vercel](https://github.com/komako-workshop/stringers/tree/main/design-md/vercel) · [DESIGN.md](https://github.com/google-labs-code/design.md)
