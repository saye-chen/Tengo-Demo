# AI 开发入口 · Tengo 多平台运营系统 Demo

开始任何开发前，按顺序阅读：

1. **AGENTS.md** — 开发规范与强制约束（规则唯一来源）：工作区整洁、代码架构与分层、多平台业务原则、官方 API 核验、数据与状态、UI 交互、测试验收、文档维护。
2. **README.md** — 系统设计与业务架构说明书：系统如何运转、六平台业务架构、核心流程、数据模型、文件登记表（§7.2）、扩展指南与测试方法。
3. **docs/platforms/*.md** — 要改哪个平台就读对应文档（shopee / ozon / tiktok / temu / shein / mercado）。
4. **CHANGELOG.md** — 了解最近改动；本轮结束在文末追加「第 N 轮（日期）」记录。

快速要点：

- 纯静态原型：无构建、无 npm、无 import/export，浏览器直接打开 `index.html`。
- 平台目录 `js/platforms/<key>/` 互相隔离；跨平台共享只放 `js/core/`、`js/shared/`；新文件必须登记到 README §7.2 + `index.html` + AGENTS §3。
- 临时文件只放 `/tmp/tengo-*`，收尾删除；项目目录只留源码与文档。
- 改动的 css / js 必须递增 `index.html` 中对应 `?v=YYYYMMDD-N`。
- 每次改动：`node --check` → `/tmp` 副本无头 Chrome 回归（3 角色 × 157 路由、点击、关键等式、旧缓存）→ 同步接口文档与 CHANGELOG。

修改规则只改 AGENTS.md；本文件只做入口指向。
