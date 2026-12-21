# 参与墨评

先确定老师在哪一步遇到问题。网页手动评分、教师工作台和本机评分服务可以分别排查。

| 想改的部分 | 从这里看 | 在仓库根目录验证 |
| --- | --- | --- |
| 网页示例、两稿对照 | [网页编辑器](demo/dist/app.js) | `node tests/test_demo.mjs` |
| 学生报告和历史记录 | [网页历史](demo/dist/history.js) | `node tests/test_demo_history.mjs` |
| 教师确认和工作台交互 | [教师工作台](web/workspace.js) | `node tests/test_workspace.mjs` |
| 报告能否导出 | [报告检查](src/inkwise/report_readiness.py) | 装好开发依赖后运行 `python -m pytest -q tests/test_report_readiness.py` |

## 用一篇虚构作文说明变化

比如先把“天亮了”改成“天边露出一线光”，再改回去。写下哪个界面、哪次操作、哪条评语出现了变化。修复前先复现，修复后用同一组材料重试。检查涉及导出时，请确认草稿和教师已确认的报告仍能区分。

网页检查只覆盖对应的交互。请分别说明本地评分服务、外部模型和学校环境是否参与验证。准备依赖和完整回归见[构建说明](docs/build.md)。

## 反馈和提交

请使用[提交模板](.github/pull_request_template.md)。附上系统、版本和复现步骤，说明尚未验证的情况。请勿提交真实作文、学生信息、模型权重、登录文件或工作区记录。使用第三方代码前核对许可并保留署名。涉及敏感问题请先读[安全反馈](SECURITY.md)。
