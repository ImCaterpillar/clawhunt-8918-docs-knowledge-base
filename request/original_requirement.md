# NexusGate 开发者文档中心 — 原始需求（多轮演进整合版）

> 本文件是对 `brief.md`（第 1 轮基线委托）与 `revisions.md`（第 2~5 轮演进追加）的阅读整合版，方便评审一口气读完客户需求的演进脉络。条款细节与验收编号以 `brief.md` + `revisions.md` 为准，二者未被推翻的条款全部有效。

## 背景与委托角色

NexusGate 是一家虚构的企业级大模型 API 网关服务商（支持多模型统一接入、语义缓存、智能路由与限流）。原有文档散落在 Markdown 仓库与 Wiki 中，客户反馈「找不到接口、分不清 v2.3 LTS 与 v2.4 差异、复制示例代码还要手工改参数」。客户委托我们交付一个**纯前端、可离线私有部署、零外部依赖**的开发者文档中心网站。对接人包括 DevRel 负责人、平台架构师、信息安全负责人与验收测试负责人，需求分五轮逐步演进。

## Round 1：基线委托（对应 `brief.md`）

1. **三栏布局与品牌视觉**：顶栏固定 64px（Logo + NexusGate 名称、`Ctrl K` 提示的全局搜索框、版本下拉、更新日志入口、深色模式按钮、「打开 API 模拟器」主按钮）；桌面 ≥1280px 三栏（左导航 280px、正文最大宽 840px、右 TOC 240px）。主色 `#4F46E5`（靛蓝）、强调青 `#0891B2`，浅色背景 `#F8FAFC`、深色背景 `#0B1120` / 卡片 `#0F172A`；浅色模式下代码块也用深色底形成对比。
2. **树状导航与路由**：6 个业务分组可展开/折叠，当前页高亮并带左指示条，API 项显示彩色方法徽标；URL hash 同步为 `#/doc/{pageId}`，刷新/前进后退可恢复；文档在当前版本不存在时回退到版本默认页并提示。
3. **富文本渲染与代码块**：段落、H2/H3 锚点、列表、表格、info/tip/warning 提示块、图片；行内 `` `code` `` 与 `**加粗**` 解析；所有文本 HTML 转义防 XSS；面包屑展示分组/标题与更新时间。
4. **代码复制、多语言 Tab 与高亮**：复制按钮点击后变「已复制」约 1.5~2 秒（含降级复制方案）；快速上手页的 bash/python/javascript 聚合为 cURL / Python / JavaScript Tab 组；自研正则 token 高亮（关键字、字符串、注释、数字）。
5. **深色模式**：`localStorage` 键 `nexusgate-theme`，`<html data-theme>` 同步，刷新保持。
6. **版本切换**：v2.4（最新稳定版）与 v2.3（LTS）两套独立数据；`localStorage` 键 `nexusgate-version`。真实差异示例：v2.4 独有 `api-policies`（限流策略）与 `api-realtime`（实时会话配额），对话接口 v2.4 用 `max_output_tokens`（默认 1024）+ `cache_ttl`、默认模型 `nexus-pro-2.5`，v2.3 用 `max_tokens`（默认 2048）、无 `cache_ttl`、默认模型 `nexus-pro-2.0`；不支持页面回退默认页并显示非阻断横幅；大差异页面显示「版本差异说明」卡。
7. **更新日志**：路由 `#/changelog`，倒序展示 5 个版本（v2.4.0、v2.3.2、v2.3.0、v2.2.0、v2.1.0），仅 v2.4.0 与 v2.1.0 带 `breaking: true`「含破坏性变更」徽标；类型筛选（全部 / 新增 / 变更 / 修复 / 废弃）点击「修复」仅展示含修复项的版本卡片且只渲染修复条目，切回「全部」恢复。
8. **离线与非功能约束**：原生 HTML/CSS/JS，无需 npm 第三方包；零 CDN、零外部字体；示例域名统一为 `.example.com`；键盘可聚焦与可见 focus 样式。

## Round 2：全文搜索与正文高亮（对应 `revisions.md` FR-08~09）

- 检索范围覆盖标题、摘要、段落、表格单元格与代码块，忽略大小写（`CACHE_TTL` == `cache_ttl`），支持空格分隔多关键词 AND 匹配。
- 输入防抖 ≤200ms；结果展示标题、分组、带前后上下文的摘要片段，命中词用 `<mark>` 高亮；正则特殊字符（`c++`、`[`、`*`）按字面量转义不报错。
- 点击结果跳转 `#/doc/{id}`，正文中命中词用 `<mark>` 高亮并滚动到首个 `<mark>`。
- 清空输入、点「清空搜索」或按 `Esc` 后：搜索面板关闭、左侧完整导航树恢复、正文 `<mark>` 全部移除且不残留嵌套标签。

## Round 3：本地沙箱交互式 API 模拟器（对应 `revisions.md` FR-10~11）

- 所有含 `endpoint` 元数据的接口页渲染参数表（参数名、位置 path/query/body、类型、必填/可选徽标、描述与默认值/约束），并内嵌带 `data-testid="api-simulator"` 的模拟器（控件带 `data-param` 属性）。
- 按类型渲染控件：`string+enum` 下拉框、`string` 文本框、`integer/number` 数字输入、`boolean` 复选框、`json` 多行文本域。
- 改任意参数**无需额外按钮实时刷新** cURL 与 JSON 预览：cURL 含方法、完整 URL（path 参数替换、query 参数 URL 编码拼接）、`Authorization: Bearer` 头、`Content-Type` 头与 `-d` JSON；JSON Tab 显示非空 body 参数的 2 空格缩进 JSON。
- 参数校验：数字超 `min/max`（如 `temperature=5`）显示错误且标记 `aria-invalid="true"`；非法 JSON（如 `{bad`）立即显示可见错误且不导致预览崩溃。
- 模拟发送：纯本地生成 `200 OK` 状态徽标、模拟延迟毫秒数和回显当前参数的响应 JSON，**绝不发起真实外部网络请求**。
- 「重置默认参数」恢复当前版本默认值并清除报错；path 参数为空给出必填提示。

## Round 4：安全、隐私与可访问性（对应 `revisions.md` SEC-01~03）

- 零外部脚本/样式/图片/字体；运行期浏览器只请求当前源 `location.origin`（示例 URL 仅作为字符串出现）。
- 渲染和搜索高亮严禁 `innerHTML` 拼接未转义文本（使用 `createElement` + `textContent`）；输入 `<img src=x onerror=alert(1)>` 只作为纯文本处理，不生成 `<img>`、不执行脚本。
- 仅持久化主题与版本到指定 localStorage 键，不写入敏感信息。

## Round 5：响应式收口（对应 `revisions.md` FR-12）

- 视口 `<1280px` 右侧 TOC 隐藏；`≤1024px` 左侧固定导航收起、顶栏出现带 `aria-label`（含「菜单」或「导航」）的 ☰ 按钮。
- 点击 ☰ 弹出左侧抽屉与半透明遮罩 `.sidebar-backdrop`；点遮罩、点抽屉内文档或按 `Esc` 均可关闭。
- 390×844 移动宽度下参数表容器自身横向滚动，根节点 `document.documentElement.scrollWidth <= window.innerWidth + 1` 无横向溢出；本地静态服务首屏立即可交互。
