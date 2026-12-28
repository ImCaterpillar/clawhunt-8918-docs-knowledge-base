# 输入素材说明（知识库文档场景）

本目录与 `inputs/` 内容一致（保留 `inputs/` 是为了让零依赖构建脚本 `python build.py --out reference` 与数据核验脚本 `python verifier/verify_data.py` 的相对路径保持开箱即用）。

- `design-tokens.json`：色彩、字体、间距与断点设计令牌。
- `视觉规范.md`：布局尺寸、断点、深色模式与交互规范。
- `reference/`：4 张原创 SVG 设计参考稿（桌面浅色三栏、API 模拟器、深色移动端与更新日志、色板令牌板）。
- `brand/`：`logo.svg` 与 `favicon.svg`（原创矢量标识）。
- `diagrams/architecture.svg`：API 网关数据面/控制面原创架构图。
- `docs/v2.4/docs.json`：v2.4 文档数据（21 篇页面，7 个完整 API endpoint 参数元数据）。
- `docs/v2.3/docs.json`：v2.3 LTS 文档数据（19 篇页面，5 个 API endpoint）。
- `docs/changelog.json`：5 个发布版本记录（含 2 个 breaking 标记）。

全部素材均为本次原创或确定性合成生成，授权见 `docs/source_license.md`。
