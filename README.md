# NexusGate 企业级 API 网关与开发者平台文档中心（知识库文档 · Visual Coding 专家题）

本包是一道完整的 **「知识库文档 · Visual Coding 网站开发 · 专家」** 评测题，包含原始需求（含多轮演进）、输入素材（SVG 设计稿 + JSON 文档数据 + 设计令牌）、可运行的参考成品（纯原生 HTML/CSS/JS，零外部 CDN）以及可判定的验收 rubric 与自动化验收/变异脚本。

## 目录结构

```text
pkg/
├── README.md                          # 本说明（环境、构建、启动、验收命令）
├── SOURCES.md                         # 素材与代码来源、可追溯性及训练/评测/改写授权说明
├── build.py                           # 零依赖构建脚本：把 inputs/ 数据打包进静态站点
├── requirements/                      # 第 1 部分：原始需求（含 5 轮演进）
│   ├── brief.md                       # Round 1 基线委托需求（FR-01~07、非功能约束）
│   ├── revisions.md                   # Round 2~5 演进追加（搜索、模拟器、安全、响应式）
│   ├── original_requirement.md        # 五轮需求整合阅读版
│   └── traceability.md                # 需求条款 → 实现位置 → Rubric/Verifier 追溯矩阵
├── inputs/                            # 第 2 部分：输入素材
│   ├── design-tokens.json             # 色板、字体、尺寸与断点令牌
│   ├── 视觉规范.md                    # 视觉与交互设计规范说明
│   ├── reference/                     # 4 张原创 SVG 设计参考稿
│   │   ├── reference-desktop-light.svg
│   │   ├── reference-api-simulator.svg
│   │   ├── reference-dark-mobile-changelog.svg
│   │   └── design-tokens-board.svg
│   ├── brand/                         # logo.svg、favicon.svg
│   ├── diagrams/architecture.svg      # 网关数据面/控制面架构图
│   └── docs/                          # 双版本知识库数据与更新日志
│       ├── v2.4/docs.json             # 21 篇页面（7 个 API endpoint 元数据）
│       ├── v2.3/docs.json             # 19 篇页面（5 个 API endpoint 元数据）
│       └── changelog.json             # 5 个发布版本（2 个 breaking）
├── reference/                         # 第 3 部分：参考成品（可直接静态托管运行）
│   ├── index.html
│   ├── styles.css
│   ├── app.js                         # 原生 ES2020，无框架、无第三方库、零外呼
│   ├── data/bundle.js                 # 由 build.py 生成的内嵌数据包
│   └── assets/                        # 本地化 logo / favicon / architecture.svg
├── rubric/                            # 第 4 部分：验收 rubric
│   └── rubric.md                      # 视觉、功能、定量与安全维度的「是/否」判定条件
├── verifier/                          # 自动化验收、数据核验与变异测试
│   ├── verify.py                      # Playwright + 静态检查（19 项，输出退出码）
│   ├── verify_data.py                 # 输入素材与定量数据核验（纯标准库 6 项）
│   ├── run_mutations.py               # 空目录负例 + 5 个缺陷变异测试
│   ├── verifier_report.json           # 实跑生成的 19 项报告（VERIFIER_REPORT 输出）
│   └── selftest_results.json          # 实跑生成的负例与变异结果
└── evidence/                          # 浏览器实跑截图证据（桌面浅色/模拟器/深色/移动抽屉）
```

## 运行环境与依赖版本

- **运行参考成品（仅需 Python 标准库）**：Python ≥ 3.10（本机实测 Python 3.12.3），任意现代 Chromium / Chrome / Edge 浏览器。参考成品本身只用原生 HTML5 + CSS3 + ES2020 JavaScript，**无需 npm、无需联网、无任何第三方前端运行时**。
- **重新构建数据包（可选）**：Python 标准库（`json`、`pathlib`、`shutil`），无需安装依赖。
- **自动化浏览器验收（可选，仅评测机需要）**：Python 包 `playwright`（本机实测 Playwright Python，Chromium 内核）及已下载的 Chromium 浏览器（`playwright install chromium`）。**断网复现时，只要评测机预先装好 Playwright 与 Chromium 即可全程离线运行**；若仅验收网站本身，浏览器手动访问同样零外网。

## 一键启动与离线复现

```bash
# 1. 直接启动参考成品（端口 8000，仅绑定本机回环即可）
python -m http.server 8000 --bind 127.0.0.1 -d reference
# 浏览器打开 http://127.0.0.1:8000/ （支持 #/doc/quickstart、#/changelog 等 hash 路由）

# 2. 如需从输入数据重新生成 data/bundle.js 与本地素材（可选）
python build.py --out reference

# 3. 自动化验收
python verifier/verify_data.py                                   # 素材与定量数据核验（纯标准库）
python verifier/verify.py --evidence-dir evidence                # 19 项自动验收，退出码 0 表示全过
VERIFIER_REPORT=verifier/verifier_report.json python verifier/verify.py   # 同时输出 JSON 报告（Windows CMD: set VERIFIER_REPORT=...）
python verifier/run_mutations.py                                 # 空提交负例 + 5 个缺陷变异测试
```

**无外网 / 断网复现说明**：
- 网站页面、样式、脚本、SVG 图标与文档 JSON 全部在 `reference/` 本地目录内，无 `<script src="https://...">`、无外部字体、无 `@import`、无外部 `fetch`。
- 本地服务使用 `127.0.0.1:8000`，不访问外部网络；若 8000 端口被占用可换 `--bind 127.0.0.1 8001`（`verify.py` 内部自动挑选空闲回环端口，互不冲突）。
- `verify.py` 启动内置 `ThreadingHTTPServer` 随机空闲端口并在结束时关闭，浏览器上下文授予剪贴板权限以验证「已复制」真实剪贴板内容。

## 核心交付能力一览

1. **三栏知识库布局**：64px 顶栏、280px 左侧可折叠分组树（6 分组、HTTP 方法彩色徽标、当前页高亮）、≤840px 正文、240px 右侧 TOC（`<1280px` 自动隐藏）；`≤1024px` 切换为 ☰ 抽屉 + 遮罩 + Esc/点选关闭。
2. **全文搜索与高亮**：标题/摘要/段落/表格/代码全文检索，大小写不敏感，多关键词 AND，防抖 ≤200ms，结果摘要与正文 `<mark>` 高亮，`Esc` / 清空按钮完整恢复 DOM，正则元字符与 XSS 字符串安全处理。
3. **真实双版本差异**：v2.4（21 篇，含 `api-policies`、`api-realtime`，`max_output_tokens` 默认 1024 + `cache_ttl`）vs v2.3 LTS（19 篇，`max_tokens` 默认 2048、无 `cache_ttl`），`localStorage` 持久化，版本不支持页面回退默认页并显示提示横幅，差异页显示版本差异卡。
4. **交互式 API 模拟器（100% 本地沙箱）**：按参数类型渲染表单（select / number / checkbox / textarea 等），实时生成 cURL、Python 与格式化 JSON 预览，path/query 正确编码拼接，超范围数字与非法 JSON 即时校验并标 `aria-invalid="true"`，重置恢复默认值，模拟发送仅本地生成 `HTTP 200 OK` 响应（零网络外呼）。
5. **多语言代码 Tab、语法高亮与复制**：cURL/Python/JavaScript Tab 聚合、自研 token 语法高亮、剪贴板 API + 降级复制（按钮反馈「已复制」）。
6. **深色模式与更新日志**：浅色/深色令牌切换并持久化到 `localStorage["nexusgate-theme"]`；更新日志时间线展示 5 个版本、2 个「含破坏性变更」徽标及「全部/新增/变更/修复/废弃」筛选。

## 实测验收结果（详见 verifier/ 下报告文件）

- `python build.py --out reference`：退出码 0，生成 `reference/data/bundle.js`（56,556 字节）。
- `python verifier/verify.py`：**19/19 通过（通过率 100%），退出码 0**（静态 4/4、视觉 5/5、功能 10/10），外部网络请求 0、页面异常 0。
- `python verifier/verify_data.py`：**6/6 通过，退出码 0**。
- `python verifier/run_mutations.py`：空目录负例（退出码 1）+ M1~M5 五个缺陷变异（退出码均为 1）**全部被捕获**，脚本退出码 0。

## 来源与授权

全部需求文档、设计稿 SVG、图标、架构图、文档 JSON、代码与 rubric/脚本均为本次原创或合成生成，授权覆盖 AI 模型训练、评测与改写加工；不含真实生产数据、有效凭证或个人隐私。完整声明见 [`SOURCES.md`](SOURCES.md)。

## 标准四部分目录对照（deliveries_v4 交付布局）

为同时满足 B1 题包四部分标准命名与既有自动化脚本路径，包内采用以下映射：
- `request/`：原始需求与 5 轮演进（与 `requirements/` 内容一致，另附平台 `acceptance_criteria.md` 与 `original_order.json`）。
- `assets/`：输入素材（与 `inputs/` 内容一致；`inputs/` 保留供 `build.py` 与 `verify_data.py` 直接读取）。
- `reference/`：完整可运行的 NexusGate 文档中心源码（附 `reference/README.md` 构建与运行说明）。
- `rubric/`：`rubric.md`（人类可读表）+ `rubric.json`（25 条视觉/功能/定量布尔判据）+ `playtest_plan.md`。
- 授权与来源：`LICENSE`（MIT）与 `docs/source_license.md`（明确授权覆盖 AI 模型训练、评测与改写加工）。
- 真实运行证据：`evidence/clean_verify.log`（构建、数据核验、19 项浏览器验收、负例与 5 项变异测试的真实完整输出）以及 `evidence/screenshots/` 下的 Playwright 实跑截图。

## 交付验收标准映射
- Acceptance 1: request/、assets/、reference/、rubric/ 四部分齐全于同一仓库根目录。
- Acceptance 2: `python build.py --out reference` 与本地 `http.server` 干净启动，全部功能与原始需求 5 轮演进逐条对应。
- Acceptance 3: `rubric/rubric.json` 提供视觉 6 条、功能 10 条、定量 9 条布尔判据，并附自动化验证脚本。
- Acceptance 4: `LICENSE`（MIT）与 `docs/source_license.md` 明确授权 AI 训练、评测与改写加工。
- Acceptance 5: 专属「NexusGate API 网关文档中心」题材与双版本差异/本地 API 模拟器设计，不与电商或其他订单重复。
