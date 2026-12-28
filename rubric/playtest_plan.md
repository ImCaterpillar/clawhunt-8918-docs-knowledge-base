# 试玩与人工验收方案 — NexusGate 文档中心

1. 在包根目录运行 `python -m http.server 8765 --directory reference`，浏览器打开 `http://127.0.0.1:8765/`。
2. 视觉检查：1440px 宽度核对三栏比例与紫色激活态；切换右上角主题按钮检查深色模式并刷新验证持久化；缩窄窗口至 1000px 检查右侧 TOC 隐藏；切换 390px 设备模拟检查 ☰ 抽屉。
3. 搜索与路由：搜索 `cache_ttl` 观察 `<mark>` 高亮与防抖结果，点击进入文档后按 Esc 清空；展开/折叠左侧分组。
4. 版本演进：在对话补全 API 页切换版本下拉框 v2.4 / v2.3 LTS，核对参数差异与版本差异提示卡，刷新页面确认版本记忆。
5. API 模拟器：修改 `temperature` 观察 cURL/Python/JSON Tab 同步；输入越界值或畸形 JSON 查看错误态；点击模拟发送查看本地 HTTP 200 响应。
6. 自动化核对：按 README 顺序运行 `verify_data.py`、`verify.py`、`run_mutations.py` 并核对退出码均为 0。
