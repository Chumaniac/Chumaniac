---
name: 墨评 Inkwise
colors:
  canvas: "#f3f0e9"
  surface: "#fffdf8"
  ink: "#302f2b"
  accent: "#6d3d4c"
spacing:
  control: 8px
  group: 16px
  section: 24px
---

# 墨评 Inkwise

原文和评分并排阅读。让教师能从总分追溯到每项分数，再回到学生原句。

## 色彩与层次

浅色依次为底色、内容面、正文和主操作。深色对应 `#121110`、`#1a1917`、`#ece8df`、`#d9a3b1`。原生焦点、错误和警告保留独立语义。

## 布局与组件

- 题目与正文用宋体或系统衬线体，正文 17px、双倍行高。工具与评分使用无衬线体，分数用等宽数字。
- 酒红色标注当前工具和得分。圆环随实际总分变化，缺项时保留待评文字，不能用零分替代。
- 窄屏用「核对原文」「评阅报告」切换，保持草稿与教师确认状态。

## 回归检查

试改一项分数，核对圆环和报告导出。输入越界分数应清除总分并能定位错误项。

## 设计参考

[Stringers · readwise](https://github.com/komako-workshop/stringers/tree/main/design-md/readwise) · [Stringers · craft](https://github.com/komako-workshop/stringers/tree/main/design-md/craft) · [DESIGN.md](https://github.com/google-labs-code/design.md)
