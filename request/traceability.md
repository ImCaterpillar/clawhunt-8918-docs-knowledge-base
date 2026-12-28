# 原始需求 → 实现位置 → Rubric / Verifier 对照表

`brief.md` 与 `revisions.md` 中的每一条 FR / SEC / NFR 均映射到参考成品的具体实现与可判定验收项。自动检查对应 `verifier/verify.py` 的检查 ID（共 19 项，实测全部 PASS）。

| 需求条款 | 参考成品实现位置 | Rubric 条目 | Verifier 检查 ID |
|---|---|---|---|
| FR-01 64px 顶栏、280px 左栏、840px 正文、240px TOC、配色令牌 | `reference/styles.css` `.topbar` / `.layout-shell` / `#sidebar` / `#toc-sidebar` / `:root` 变量 | V-01, V-06 | `V-01` |
| FR-02 分组折叠、当前页高亮、方法徽标、hash 路由 | `reference/app.js` `renderSidebarTree()` / `handleRoute()` | F-01, V-02 | `F-01`, `V-02` |
| FR-03 富文本块（p/h2/h3/list/table/callout/code/image）与安全行内解析 | `app.js` `renderBlock()` / `appendInlineMarkdown()`（全 DOM `textContent` 构建） | Q-02, SEC-02 | `SEC-02` |
| FR-04 代码复制「已复制」反馈 + 降级复制 + 多语言 Tab | `app.js` `copyText()` / `buildCodeBlock()` / `buildCodeTabs()` | F-02 | `F-02` |
| FR-05 自研 token 高亮 + 深色模式 localStorage 持久化 | `app.js` `appendHighlightedCode()` / `applyTheme()`；`styles.css [data-theme="dark"]` | V-03, V-04 | `V-03`, `V-04` |
| FR-06 版本下拉真实数据差异、持久化、回退默认页与横幅、版本差异卡 | `inputs/docs/v2.4/docs.json` 与 `v2.3/docs.json` 独立数据集；`app.js` `switchVersion()` / `#version-notice` | F-04, Q-01, S-03 | `F-04`, `S-03` |
| FR-07 更新日志 `#/changelog`、5 版本、2 个破坏性徽标、类型筛选 | `app.js` `renderChangelog()` + `inputs/docs/changelog.json` | F-07, Q-03 | `F-07` |
| FR-08 全文搜索（正文+代码+表格）、忽略大小写、AND、防抖、摘要 `<mark>` | `app.js` `runSearch()` / `escapeRegExp()` / `snippet()` | F-03 | `F-03` |
| FR-09 结果跳转正文 `<mark>` 高亮、滚动首个命中、Esc 清空恢复 | `app.js` `highlightBodyMatches()` / `removeBodyHighlights()` / 键盘 `Escape` | F-03 | `F-03` |
| FR-10 参数表 + `data-testid="api-simulator"` 模拟器实时 cURL/JSON 预览、校验、本地 200 响应 | `app.js` `buildParamsTable()` / `buildSimulator()` / `readValuesAndValidate()` / `renderResponse()` | F-05, Q-02 | `F-05` |
| FR-11 重置默认参数、清空错误、path 参数替换与 query 拼接 | `app.js` `[data-testid="sim-reset"]` / `buildUrlAndBody()` | F-05, F-06 | `F-05`, `F-06` |
| SEC-01 零 CDN 与运行期零外部请求 | `reference/index.html` 本地资源引用；`app.js` 零外部 `fetch`/XHR | S-01, S-02, SEC-01 | `S-01`, `S-02`, `SEC-01` |
| SEC-02 防 XSS 与正则特殊字符容错 | `app.js` 全部使用 `createElement` + `textContent`，正则经 `escapeRegExp()` | SEC-02 | `SEC-02` |
| FR-12 `<1280px` 隐藏 TOC、`≤1024px` 抽屉与遮罩、Esc/点选关闭、无根级横向滚动 | `styles.css` 媒体查询与 `.sidebar-backdrop`；`app.js` `#mobile-menu-btn` 抽屉事件 | V-05, F-08 | `V-05`, `F-08` |
| SEC-03 本地存储键隔离（仅 nexusgate-theme / nexusgate-version） | `app.js` `safeGet()` / `safeSet()` 仅读写两个指定键 | S-03, F-04, V-04 | `F-04`, `V-04` |
| NFR-01 首屏立即可交互、同步渲染无 loading 卡死 | 纯同步 DOM 渲染 + 本地内联 `data/bundle.js`（无网络加载态依赖） | S-01, NFR-01（首屏 `wait_for_selector('#nav-tree .nav-item')` 即刻成功） | `F-01` |
