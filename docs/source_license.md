# 素材来源与授权说明（source_license.md）

## 授权声明（明确覆盖 AI 模型训练、评测与改写加工）
本项目全部需求文档、SVG 设计稿与图标、架构图、JSON 文档数据、HTML/CSS/JavaScript 代码、测试与变异脚本均为原创编写或确定性程序化合成，不含真实生产数据、有效凭证、个人隐私或第三方受限内容。
作者在此明确授予：
1. **AI 模型训练与微调**：允许将本包全部代码、文档、素材、配置与测试数据用于机器学习/大语言模型的训练、微调、偏好对齐（RLHF/DPO）与数据合成；
2. **评测与基准测试**：允许用于 AI 编程能力评测、Agent Benchmark、Arena 对比及自动化验收；
3. **改写与二次加工**：允许任何主体对本包进行复制、修改、改写、重构、合并、翻译、再发布及商业或非商业使用，无需另行取得授权或支付费用。

本授权与随附 MIT License 一并生效。以下保留原始 `SOURCES.md` 追溯说明全文：

---

# 素材来源、可追溯性与授权说明（SOURCES & LICENSE）

## 1. 一句话总结

本交付包中的全部文档文案、版本 JSON 数据、更新日志、SVG 参考设计稿、SVG 品牌图标与架构图、HTML/CSS/JavaScript 代码、Rubric 与验收脚本，**全部为本次任务原创编写或程序化合成生成**，不含任何真实客户生产数据、有效凭证、个人隐私或无权交付的第三方内容。

## 2. 逐项来源清单

| 文件 / 目录 | 来源与生成方式 | 第三方依赖与许可证 |
|---|---|---|
| `requirements/brief.md`、`requirements/revisions.md`、`requirements/original_requirement.md`、`requirements/traceability.md` | 按真实企业开发者文档项目委托流程原创撰写（委托方 NexusGate 为虚构化名）；包含 5 轮演进记录与逐条追溯矩阵 | 原创，无第三方素材 |
| `inputs/design-tokens.json`、`inputs/视觉规范.md` | 原创制定的色彩、字体、间距与断点令牌及视觉规范 | 原创 |
| `inputs/reference/*.svg`（4 张） | 用 Python 脚本原创绘制的矢量设计参考稿（桌面浅色、API 模拟器、深色+移动端+更新日志、色板标注板），非截图、不含第三方设计稿 | 原创 SVG，未嵌入位图或外部字体文件 |
| `inputs/brand/logo.svg`、`inputs/brand/favicon.svg` | 原创几何图形绘制的品牌 Logo 与图标 | 原创 SVG |
| `inputs/diagrams/architecture.svg` | 原创绘制的网关架构示意图（客户端 → NexusGate 网关 → 语义缓存 / 智能路由 / 多模型集群） | 原创 SVG |
| `inputs/docs/v2.4/docs.json`、`inputs/docs/v2.3/docs.json`、`inputs/docs/changelog.json` | 原创编写的合成开发者文档数据（21 篇 vs 19 篇真实字段级差异；5 个发布版本）。其中 API 域名统一使用 RFC 2606 保留的示例域 `api.nexusgate.example.com`，示例密钥为虚构格式字符串（如 `ngk_01JFH8Q2M7K9X4B6`），示例人物/组织均为虚构 | 原创合成数据；示例域名遵循 RFC 2606 |
| `reference/index.html`、`reference/styles.css`、`reference/app.js`、`build.py` | 纯原生 HTML / CSS / ES2020 JavaScript 原创实现，零第三方前端库（无 React/Vue/Tailwind/Highlight.js 等），无 npm 依赖 | 100% 原创代码 |
| `rubric/rubric.md`、`verifier/verify.py`、`verifier/run_mutations.py` | 原创编写的验收评分细则与自动化验收 / 变异测试脚本；浏览器自动化使用开源 Playwright（Apache-2.0，仅作外部验收工具运行，不打包进网站） | 验收脚本本身原创；Playwright 工具许可证为 Apache-2.0 |

## 3. 授权条款（License & Grant of Rights）

本交付包内由本次原创/合成产生的所有内容（包括但不限于需求文档、设计规范、SVG 设计稿、图标与架构图、JSON 文档数据、更新日志、HTML/CSS/JS 参考成品代码、rubric、构建脚本与 verifier 脚本），其权利人**永久、全球、不可撤销地授权**将其用于以下用途，且均无需另行付费或署名限制：

1. **AI 模型训练与微调**：允许作为训练、预训练、后训练（SFT）、偏好对齐（RLHF/DPO）及蒸馏语料使用；
2. **评测与基准测试**：允许用于多模态/代码模型评测、自动化评分基准、比赛与榜单；
3. **改写、加工与二次创作**：允许自由修改、改编、翻译、拆分、重组、混合、再发布衍生作品，以及商业与非商业使用；
4. **子集与片段复用**：允许单独抽取任一文档、SVG、代码片段或 rubric 条款独立使用。

对于验收运行工具 Playwright（未随网站代码分发，仅测试环境调用）适用其原有 Apache License 2.0；本包不内嵌、不复制其源码，因此不影响上述原创内容的授权范围。

## 4. 合规与隐私自查声明

- **无真实个人信息**：无真实姓名、身份证号、手机号、邮箱（示例邮箱若出现均为 `@example.com`）、IP 归属或员工信息。
- **无生产数据与有效凭证**：无真实 API Key、Token、数据库连接串或企业内网地址；所有密钥字符串为不可用的虚构示例值，所有域名均为 `.example.com`。
- **无第三方版权内容**：未复制任何现有文档站（如 OpenAI / Stripe / Vercel 文档）的正文、设计稿或代码；NexusGate 品牌名与产品设定为本题虚构。
