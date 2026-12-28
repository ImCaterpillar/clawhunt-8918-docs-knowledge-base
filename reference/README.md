# NexusGate Developer Hub — 参考成品运行与构建说明

## 直接运行（零外部依赖、零 CDN、可离线）
在本目录（`reference/`）执行：
```bash
python -m http.server 8000 --bind 127.0.0.1
```
浏览器打开 `http://127.0.0.1:8000/`。支持 hash 路由，例如：
- `#/doc/quickstart`：5 分钟快速上手（多语言代码 Tab、复制）
- `#/doc/api-chat-completions`：对话补全 API 页与本地 API 模拟器
- `#/changelog`：更新日志与类型筛选

## 从输入素材重新构建
在包根目录执行：
```bash
python build.py --out reference
```
构建脚本只使用 Python 标准库，从 `inputs/` 读取双版本文档 JSON 与令牌生成 `reference/data/bundle.js` 并同步本地 SVG 资源。
