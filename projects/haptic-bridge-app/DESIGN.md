---
name: Haptic Bridge
colors:
  canvas: "#f5f5f4"
  surface: "#ffffff"
  ink: "#222321"
  accent: "#96440e"
spacing:
  control: 8px
  group: 16px
  section: 24px
---

# Haptic Bridge

编辑一段振动时，把每一步的数值与波形中对应的时间区间对齐。

## 色彩与层次

浅色依次为底色、内容面、正文和主操作。深色对应 `#141312`、`#1c1a19`、`#ebe5df`、`#d9a982`。原生焦点、错误和警告保留独立语义。

## 布局与组件

- 深色示波区只展示一轮。时间轴用秒，输入用毫秒，强度 0 表示停顿。橙色只指示波形、当前步骤和操作。
- 编辑区的步骤号、强度、时长、删除键按列对齐。窄屏保留原生分组标题，输入区域避免拥挤。
- 焦点进入步骤时高亮对应区段。输入有效数值后立即更新高亮、波形和对应参数，保留未改动的表格行。无效输入应隐藏过期波形和时间刻度。

## 回归检查

切换步骤，调整时长和总轮数，核对单轮刻度与总时长。验证 64 步上限、文件导入取消、备份和 Android 导出。

## 设计参考

[Stringers · ableton](https://github.com/komako-workshop/stringers/tree/main/design-md/ableton) · [Stringers · figma](https://github.com/komako-workshop/stringers/tree/main/design-md/figma) · [DESIGN.md](https://github.com/google-labs-code/design.md)
