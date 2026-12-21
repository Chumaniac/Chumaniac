# 参与澜知海洋

## 先分清示例和实际采集

- **只改交班练习**　打开[独立示例](showcase/index.html)，选「重复编号」，核对第 4 行和第 7 行。修正后撤销，再导出筛选结果。运行 `node tests/test_showcase.mjs` 核对示例行为。
- **改工作台**　从[采集表单](web/src/collection-input.js)或[待同步记录](web/src/queue-view.js)开始。前端源码在 `web/src/`，请勿直接编辑生成的 `web/app.js` 和 `web/charts.js`。在仓库根目录用 Node.js 24 运行 `npm --prefix web test`。
- **改保存和复核**　核对[采集工单](marine/collection_orders.py)、[质量检查](marine/data_quality.py)与[验收条件](marine/collection_acceptance.py)。按[构建说明](docs/build.md)准备 Python 3.12 环境，安装 pytest 后在该环境运行 `python -m pytest -q tests/test_collection_orders.py tests/test_data_quality.py`。

## 让其他人可以复现

请用模拟站点和虚构登记编号说明原有问题、预期结果和实际变化。涉及离线保存时，记录断网前的工单状态、恢复后的操作和是否重复写入。界面演示、模拟接口和现场验收请分别说明。

用[提交模板](.github/pull_request_template.md)写明改动范围和未验证项。不要提交船位、签名密钥、数据库、模型权重或原始观测。使用第三方代码请核对许可并保留署名。敏感问题请先读[安全反馈](SECURITY.md)。
