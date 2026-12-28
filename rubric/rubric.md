# NexusGate 开发者文档中心 — 验收 Rubric

本 rubric 由前端架构师与开发者体验（DX）专家评审视角设计，覆盖**视觉（Visual）**、**功能（Functional）**、**定量与工程结果（Quantitative / Security）**三个维度。每一项均给出**明确可判定的“是 / 否”条件**。标注「自动」的条目对应 `verifier/verify.py` 中的同名检查（共 19 项），其余为对生成数据或截图的客观复核项。

## 一、通过规则

- 所有 **[必须通过]** 条目为硬性门槛，任一不通过则整体判定为不通过。
- `python verifier/verify.py` 对参考成品返回退出码 `0` 且输出 `passed=19, total=19` 时，自动部分全部达标。
- 空提交、伪造版本差异、破坏核心交互或引入外部 CDN 的变异均须被 verifier 判为失败（退出码非 0）。

---

## 二、视觉维度（Visual）

| 编号 | 名称 | 达标条件（全部满足为“是”，否则为“否”） | 判定方式 |
|---|---|---|---|
| **V-01** **[必须通过]** | 桌面三栏精确尺寸 | 1440px 宽视口下：顶栏高 64px（±1px）、左导航宽 280px（±1px）、右 TOC 宽 240px（±1px），三者可见。 | 自动 `V-01` |
| **V-02** | 导航高亮与 HTTP 方法徽标 | 存在带 `active` 类的当前导航项且其计算背景色非透明；页面中存在 GET、POST、DELETE 三种方法徽标元素。 | 自动 `V-02` |
| **V-03** | 代码语法高亮着色 | 代码区中 `.tok-kw`、`.tok-str`、`.tok-num`、`.tok-com` 四类 token span 总数 ≥ 10。 | 自动 `V-03` |
| **V-04** **[必须通过]** | 深色模式切换与持久化 | 点击主题按钮后 `<html data-theme="dark">`，`body` 计算背景色从 `rgb(248, 250, 252)` 变为 `rgb(11, 17, 32)`，`localStorage["nexusgate-theme"] == "dark"`；刷新后仍保持深色。 | 自动 `V-04` |
| **V-05** **[必须通过]** | TOC 断点隐藏 | 视口宽 1000px（<1280px）时右侧 TOC 隐藏不可见。 | 自动 `V-05` |
| **V-06** | 参考设计稿还原 | 对照 `inputs/reference/` 下 4 张 SVG 设计稿（桌面浅色、API 模拟器、深色/移动端/更新日志、色板标注板）：品牌位置、64px 顶栏、紫色激活态（`#EEF2FF`/`#4F46E5`）、深色代码块配顶部复制栏、模拟器左表单右多 Tab 深色预览布局一致。 | 人工对照 `evidence/*.png` |

---

## 三、功能维度（Functional）

| 编号 | 名称 | 达标条件（全部满足为“是”，否则为“否”） | 判定方式 |
|---|---|---|---|
| **F-01** **[必须通过]** | 分组折叠与 hash 路由 | 点击分组标题后该组子列表隐藏，再点恢复；点击导航项 `rate-limiting` 后 URL 以 `#/doc/rate-limiting` 结尾且正文含「令牌桶」。 | 自动 `F-01` |
| **F-02** **[必须通过]** | 多语言 Tab 与代码复制 | 快速上手页存在 3 个代码 Tab；切换第 2 个 Tab 后代码文本变化；点复制后按钮文字变为「已复制」且剪贴板文本与当前代码块一致。 | 自动 `F-02` |
| **F-03** **[必须通过]** | 全文搜索、`<mark>` 高亮与清除恢复 | 输入大写 `CACHE_TTL` 得到 ≥2 条结果，结果摘要含 ≥2 个 `<mark>`，普通导航树隐藏；点击首条结果后正文内 `<mark>` 可见；搜索框聚焦按 `Esc` 后输入清空、正文 `<mark>` 清零、搜索面板隐藏且导航树恢复。 | 自动 `F-03` |
| **F-04** **[必须通过]** | 版本切换真实差异、持久化与回退 | v2.4 对话接口参数表含 `max_output_tokens` 且不含 `max_tokens`，模拟器含 `cache_ttl` 控件；切到 v2.3 后含 `max_tokens`、不含 `max_output_tokens`、`cache_ttl` 消失、导航无 `api-policies`、出现版本差异提示；刷新后仍为 2.3；在 `#/doc/api-policies` 切到 2.3 时回退到默认页「5 分钟快速上手」并显示 `#version-notice`。 | 自动 `F-04` |
| **F-05** **[必须通过]** | 模拟器实时预览、参数校验与本地响应 | `temperature` 改为 `1.3` 后 cURL 预览包含 `1.3` 且 JSON Tab 含 `"temperature": 1.3`；改为越界值 `5` 出现可见错误且输入框 `aria-invalid="true"`；JSON 输入 `{bad` 显示 JSON 错误；点重置恢复默认 `0.7` 并清除错误；点模拟发送显示 `HTTP 200` 响应，期间外部请求数增量为 0。 | 自动 `F-05` |
| **F-06** | Path 与 Query 参数编码拼接 | 吊销密钥页把 `key_id` 改为 `ngk_test_99`、选择 `revoke_reason=security_incident` 后，预览含 `DELETE`、路径 `/v1/api-keys/ngk_test_99` 与 `revoke_reason=security_incident`。 | 自动 `F-06` |
| **F-07** **[必须通过]** | 更新日志筛选与破坏性徽标 | `#/changelog` 显示 5 个版本卡片和 2 个破坏性徽标；点「修复」后只显示 2 个版本卡片且所有可见条目的类型均为 `修复`；点「全部」恢复 5 个卡片。 | 自动 `F-07` |
| **F-08** **[必须通过]** | 移动端抽屉与零横向溢出 | 390px 宽视口下 ☰ 按钮可见且左导航初始移出屏幕；点 ☰ 抽屉滑入并显示遮罩；点击抽屉内文档后抽屉关闭；重开后按 `Esc` 关闭；文档页与 API 页根节点 `scrollWidth <= innerWidth + 1`。 | 自动 `F-08` |
| **SEC-02** | 搜索 XSS 与正则容错 | 搜索 `<img src=x onerror=window.__xss=1>` 和 `c++ [ (` 时 `window.__xss` 未定义、结果面板内 `<img>` 节点数为 0、未捕获异常 `pageerror` 数为 0。 | 自动 `SEC-02` |

---

## 四、定量与工程结果维度（Quantitative / Static / Security）

| 编号 | 名称 | 达标条件（全部满足为“是”，否则为“否”） | 判定方式 |
|---|---|---|---|
| **S-01** **[必须通过]** | 核心静态文件齐备 | 目标目录存在非空 `index.html`、`styles.css`、`app.js`、`data/bundle.js`。 | 自动 `S-01` |
| **S-02** **[必须通过]** | 零外部 CDN 依赖 | `index.html` 无外部 script/link/img 标签，`bundle.js` 存在，CSS 无外部 `@import`/`url(http...)`，JS 无 `fetch("https?://...")` 外呼。 | 自动 `S-02` |
| **S-03** **[必须通过]** | 数据包规模与版本差异 | `bundle.js` 中 v2.4 恰好 21 篇文档、v2.3 恰好 19 篇文档；`api-policies` 和 `api-realtime` 只在 v2.4 存在；v2.4 对话接口含 `max_output_tokens`，v2.3 含 `max_tokens`。 | 自动 `S-03` |
| **S-04** **[必须通过]** | 本地图形素材齐备 | `assets/logo.svg`、`assets/favicon.svg`、`assets/diagrams/architecture.svg` 三个文件均存在。 | 自动 `S-04` |
| **Q-01** | API 接口页与参数 schema 规模 | v2.4 含 7 个带完整 `endpoint` 元数据的 API 页（对话补全、向量嵌入、创建密钥、密钥列表、吊销密钥、限流策略、实时会话），v2.3 含 5 个 API 页；所有 endpoint 参数 100% 具有 `name`、`in`（path/query/body）、`type`、布尔 `required`、`description` 字段。 | 自动 `verifier/verify_data.py` 中 `Q-01`（实测 `bad_params=[]`） |
| **Q-02** | 非接口知识库内容深度 | v2.4 的 13 篇常规非 endpoint 知识库文章（另有 1 篇特殊更新日志页）每篇 `blocks` ≥ 2（实测最少 2、最多 10，含表格/提示块/代码块/列表），所有 21 篇文档 `summary` 非空。 | 自动 `verifier/verify_data.py` 中 `Q-02`（实测最少 2、最多 10） |
| **Q-03** | 更新日志版本条目 | `changelog.json` 含 5 个 release（2.4.0、2.3.2、2.3.0、2.2.0、2.1.0），其中 `breaking: true` 恰好 2 个，每个版本 `items` 非空且类型属于「新增/变更/修复/废弃」。 | 自动 `verifier/verify_data.py` 中 `Q-03` + `F-07` |
| **SEC-01** **[必须通过]** | 运行期零外网请求与零异常 | 跑完全部浏览器交互流程后，非 `location.origin` 且非 `data:` 的网络请求数为 0，未捕获 `pageerror` 数为 0。 | 自动 `SEC-01` |

---

## 五、参考解、空提交与变异测试准则

1. **参考解通过**：`python verifier/verify.py` 退出码 `0`，19/19 通过（静态 4、视觉 5、功能 10）。
2. **空提交不通过**：`python verifier/verify.py --target <空目录>` 退出码 `1`，`S-01`~`S-04` 全部 FAIL，并触发 `BROWSER-SKIPPED-INVALID-TARGET`。
3. **变异测试**：`python verifier/run_mutations.py` 构造 5 个真实缺陷副本，全部退出码非 0 被捕获：
   - `M1` 删除模拟器 `input` 事件监听 → `F-05` 失败；
   - `M2` 把 v2.3 数据替换为 v2.4（伪造版本差异） → `S-03`、`F-04` 失败；
   - `M3` CSS 隐藏左侧导航栏 → 浏览器断言失败、非零退出；
   - `M4` 注入外部 CDN script → `S-02` 失败；
   - `M5` 版本下拉赋值语句改为空操作 → `F-04`（及联动 `F-05`）失败。
