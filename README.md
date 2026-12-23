# Tengo · Shopee 跨店运营工作台（开发文档）

> 开发 / 修改本项目前先读 [AGENTS.md](AGENTS.md)（项目规则唯一来源）。
> 历史迭代记录见 [CHANGELOG.md](CHANGELOG.md)。

Tengo 是 **Shopee Open Platform 官方 API 口径 + Tengo 自研运营能力** 的纯静态交互原型：浏览器直接打开 `index.html` 即可运行，无构建、无 npm 依赖、无外部请求；所有种子数据为本地虚构示例，存 `localStorage['tengo.shopee.v17']`，演示基准日 `2026-12-16`。**没有直连 Shopee**：所有接口调用都是按官方字段与流程在前端模拟，接口名、层级、限制以 Shopee 官方文档为准。

本文档面向开发：第 2 章讲架构与全局约定，第 3 章按模块列「页面 × 文件 × Shopee API × 自研逻辑」，第 4 章是商品发布主流程（流程图 + 逐步逻辑 + 状态机）。

---

## 1. 快速开始

| 项 | 说明 |
| --- | --- |
| 运行 | 浏览器打开 `index.html`（保持 `css/` 与 `js/` 目录齐全，不要单独拷走 index.html） |
| 数据 | `localStorage['tengo.shopee.v17']`，当前操作人 `tengo.user` |
| 重置演示数据 | 公共工作台 → 工作空间 → 「演示数据」→ 重置（`data-act="wsReset"` → `wsResetDo`，清 localStorage 后刷新） |
| 角色切换 | 顶部「操作人」切换 3 个成员：u1 Miles Chen 管理员 / u2 Nina Wu 运营 / u3 Leo Zhang 只读 |
| 基准时间 | 演示基准日 `2026-12-16`；订单、广告、内容等模块有各自的「演示当前时刻」常量 |

---

## 2. 架构总览

### 2.1 文件分工与加载顺序

所有脚本都是**原生 ES 全局脚本**（无 `import/export`、无框架、无构建，禁止 `type="module"` 以免 file:// 下 CORS 失败），按 `index.html` 中的顺序加载，后者可以调用前者的全局函数。**新增文件必须按职责归位，并同时登记到本表、AGENTS.md 目录结构与 `index.html`**；根目录不再平铺 `.js` / `.css`。

```
index.html · README.md · CHANGELOG.md · AGENTS.md · CLAUDE.md · Lucide-LICENSE.txt
css/        全局与模块样式
js/core/    全站基础设施（与平台无关）
js/shared/  跨平台公共能力
js/platforms/<平台>/  各平台业务（当前 shopee；新增平台建同构目录）
```

| # | 路径 | 职责 | 主要页面 / 模块 |
| --- | --- | --- | --- |
| — | `index.html` | 页面骨架 + 样式 / 脚本引用（`?v=YYYYMMDD-N` 版本号） | 入口 |
| 1 | `css/style.css` | 全局样式与公共组件（`.apiDocFab`、`.mkt2*` 等） | 全局 |
| 2 | `css/studio.css` | 内容运营样式 | 内容运营 |
| 3 | `css/orders.css` | 订单管理样式 | 订单管理 |
| 4 | `css/affiliate.css` | 联盟营销样式 | 联盟营销 |
| 5 | `js/core/icons.js` | Lucide 线性图标封装 | 全局 |
| 6 | `js/core/navigation.js` | 菜单分组 `groups`、明细 `details`、公共 `common`、平台 `platforms`、规划菜单 `platformPlan` → `routes`（92 条：Shopee 34 + 公共 8 + 5 个规划平台占位 50）；旧链接映射 `legacyRoutes` | 侧栏导航 / 平台标签 |
| 7 | `js/platforms/shopee/data.js` | Shopee 种子数据（`seedDrafts` / `seedShopItems` / `seedPublishTasks` / `seedTemplates` / `seedAds` / `seedMarketing` / `seedPlatformShops` …）、全局 `db`、`scoped()`、`dayData()` / `adShopDay()`、旧缓存兼容块、`save()` | Shopee 数据底座 |
| 8 | `js/platforms/shopee/dashboard.js` | 经营看板（分组 KPI 块、趋势大图、每日订单退款、费用环形、商品 / 店铺排行） | 经营概览 / 经营看板 |
| 9 | `js/platforms/shopee/operations.js` | 经营分析、店铺对比、经营诊断 `diagnostics()`、待办中心 `jobs()`、流量分析、商品分析、营销分析、`report()` | 经营概览全部子页 |
| 10 | `js/shared/workspace.js` | 选品市场、全球概览、选品商城、素材（页内三 tab：素材库 / 素材创作 / 作品库）；平台店铺（`platformShops()`、授权模拟、`db.shopReg`）；工作空间（成员 / `ROLE_MATRIX` / 重置）；模型接入；非 live 平台的页面规划占位 `outline()` | 公共工作台 |
| 11 | `js/platforms/shopee/marketing.js` | 活动营销：营销总览、平台活动、店铺营销 9 种工具（`MKT_API` / `MKT_TOOL`）、批量活动策略 `ST` | 活动营销 |
| 12 | `js/platforms/shopee/ads.js` | 广告投放：账户、计划、创建 / 编辑 / 优化 / 策略管理、效果分析、`adDailyAgg()` / `adAgg()` | 广告投放 |
| 13 | `js/platforms/shopee/business.js` | 商品：采集箱、在线商品（MTSKU / MPSKU）、发布记录、模板管理；发布链路 `shopPipeline` / `eligibleTargets` / `draftErrors` / `preflight` / `publishModal` / `createGlobalItem` / `createTaskForDraft` / `kickTasks` / `settleTask` / `batchPublishPlan` / `syncGlobalToShops` | 商品管理 |
| 14 | `js/platforms/shopee/automation.js` | AI 自动化：规则引擎、执行记录、待人工确认、动作库（40 个原子动作）、概览 BI | AI 自动化 |
| 15 | `js/platforms/shopee/finance.js` | 财务：概览、收入明细、打款与钱包、结算对账、利润分析；`finApiTable()` 接口口径 | 财务管理 |
| 16 | `js/platforms/shopee/studio-art.js` | 内容运营素材（模板图 / POD 图案） | 内容运营 |
| 17 | `js/platforms/shopee/studio.js` | 内容运营：总览、直播管理、短视频管理、内容日历、内容素材库、内容分析 | 内容运营 |
| 18 | `js/platforms/shopee/orders.js` | 订单列表、订单详情、批量发货、物流追踪、售后管理、`orderApi()` 接口范围 | 订单管理 |
| 19 | `js/platforms/shopee/order-desk.js` | 订单总览（KPI / 趋势 / 店铺排名）、取消 / 发货 / 售后等操作弹窗 | 订单管理 / 订单总览 |
| 20 | `js/platforms/shopee/affiliate.js` | 联盟营销（AMS）：概览、公开活动、定向活动、联盟伙伴 / 达人、效果分析、转化与核销、账单 | 联盟营销 |
| 21 | `js/core/api-docs.js` | 开发接口文档注册表 `API_DOCS = {}` + `apiDocButton()` / `apiDocModal()`（每页右下角 `API` 小按钮，统一注入）+ 规划平台通用说明 `apiDocPlan()` | 全模块（开发查阅） |
| 22 | `js/shared/api-docs-public.js` | 公共页面（`公共/*` 8 条）接口文档条目，`Object.assign(API_DOCS, {...})` 注册 | 公共工作台 |
| 23 | `js/platforms/shopee/api-docs.js` | Shopee 页面（34 条）接口文档条目，`Object.assign(API_DOCS, {...})` 注册 | Shopee 全模块 |
| 24 | `js/core/app.js` | 路由 `route()` / `render()` / `sidebar()`、平台标签条、事件委托、认领 `claim()`、弹窗 `modal()`、权限拦截（capture 阶段） | 全局框架 |

> 加载顺序：`core/icons → core/navigation → platforms/shopee/data → platforms/shopee/dashboard … → shared/workspace → platforms/shopee/业务模块 → core/api-docs（注册表）→ shared/api-docs-public → platforms/shopee/api-docs → core/app`。接口文档条目文件必须排在 `core/api-docs.js` 之后、`core/app.js` 之前。

### 2.2 数据层与同源口径

- **唯一数据源**：`db = defaultDb()` → 读 localStorage → 旧缓存兼容块（按 id 去重合并种子、补字段、抬高 `seq`）→ `save()` 写回。派生数字必须由同源函数算，不硬编码第二套。
- **数据范围**：`scoped()` 只返回 10 家已授权店铺（`db.disabled = [8]` 的待授权店不进入任何 Shopee 统计 / 筛选 / 列表，只在「平台店铺」展示并可模拟授权）。

| 口径 / 规则 | 函数 | 所在文件 |
| --- | --- | --- |
| 店铺范围（已授权） | `scoped()` | `js/platforms/shopee/data.js` |
| 看板日汇总 / 区间报表（广告取广告同源） | `dayData(shop, t)`、`report(shops)` | `js/platforms/shopee/data.js` / `operations.js` |
| 店铺广告日数据 | `adShopDay()` | `js/platforms/shopee/data.js` |
| 广告聚合（区间 / 14 天合计） | `adDailyAgg(cs)`、`adAgg(cs, days)`、`adCampaigns()` | `js/platforms/shopee/ads.js` |
| 发布链路判定 | `shopPipeline(s)` | `js/platforms/shopee/business.js` |
| 可发布店铺 / 草稿校验 / 预检 | `eligibleTargets(d)`、`draftErrors(d)`、`preflight(d)` | `js/platforms/shopee/business.js` |
| 诊断规则（店铺 5 条 + 商品级）与待办 | `diagnostics()`、`jobs()` | `js/platforms/shopee/operations.js` |
| 平台店铺全量档案（236 家） | `platformShops()` | `js/platforms/shopee/data.js` |
| 营销状态 / 待处理报名数 | `mktStatus(r)`、`mkPendingCount()` | `js/platforms/shopee/marketing.js` |
| AI 自动化统计 / 待确认 | `autoStatRow()`、`autoPendingCount()` | `js/platforms/shopee/automation.js` |

**跨模块等式**：看板广告花费 = 广告投放模块 14 天合计（`report().now.ads == adAgg(adCampaigns(), 14).spend`）；看板 / 订单 / 财务的成交、退款、利润同源；金额保留 2 位小数并做 0 分母保护。

### 2.3 路由、导航与顶部范围条

- `js/core/navigation.js` 产出四部分：
  - 公共 `common`（侧栏「公共」段平铺常驻，不随平台切换）：选品与采集（选品市场 / 全球概览 / 选品商城 / 素材）、协作与管理（平台店铺 / 订单管理 / 工作空间）、系统设置（模型接入）。`素材` 路由 id 沿用 `公共/素材库`；
  - 平台 `platforms`：6 个平台标签 `shopee`（已上线，live）/ `temu` / `tiktok` / `shein` / `ozon` / `mercado`（美客多，非 live，菜单为规划占位）。Shopee 业务分组 `groups`：经营概览（含子页：经营看板 / 商品分析 / 流量分析 / 营销分析）、AI 自动化、商品管理、活动营销、广告投放、联盟营销、内容运营、订单管理、财务管理；经营明细 `details`：经营分析、店铺对比、经营诊断、待办中心（id 用 `经营中心/xxx`）。非 live 平台统一用 `platformPlan`（经营概览 / 商品管理 / 订单管理 / 财务管理），路由 id = `${key}/${group}/${name}`，`js/shared/workspace.js` 的 `outline()` 渲染「页面规划」占位；
  - **顶部平台标签条**（`app.js` `platTabs()` / `drawTabs()`；白底标签条 `.platTabs` + 底部分割线，与下方平台工具栏 `.hctl` 分开，激活标签为浅紫胶囊，与侧栏选中态一致）：浏览器式标签，`公共` 固定不可关 + 已打开的平台标签（带 ×）+ ＋ 打开平台弹层（`.platPop`，`placePop()` 用 `position:fixed` 按 ＋ 按钮位置动态定位，避免被 `.platTabs` 横向滚动裁切）。结构为 `.ptabRow` = 可横向滚动的 `.platTabs` + 固定在右侧的 `.ptabAddWrap`：标签多时滚轮（纵向滚轮映射为横滑）或按住拖动滑动，拖动后松手不触发标签点击。状态在 `state.platTabs`（已打开，默认 `['shopee']`）/ `platActive`（当前平台）/ `platLast`（各平台上次路由）/ `pubLast`（公共上次路由），内存态刷新重置；
  - `legacyRoutes` / `legacyTabs` 兼容旧链接：`公共/素材创作`、`公共/素材生成`、`公共/产品采集` → `公共/素材库` 对应 tab。
- `js/core/app.js` 的 `route()` 读当前路由 → `render()` 调对应页面函数写入 `#page`；`sidebar()` 渲染侧栏：**公共页只显示公共菜单，沿用原三分组（选品与采集 / 协作与管理 / 系统设置）**；**平台页只显示「平台 · {平台名}」+ 该平台菜单**（两段互斥，不再同屏）；切换平台 / 进出公共时侧栏回到顶部；公共页面包屑为「公共 / 分组」。
- 顶部范围条（主体 / 市场 / 店铺）：Shopee 页面范围池取 `stores`，**平台店铺页取 `platformShops()`**，公共页与非 live 平台页隐藏；切页时若当前筛选值不在新范围池里会自动清空。

### 2.4 角色与权限拦截

| 角色 | 权限 |
| --- | --- |
| 管理员（u1） | 全部操作 |
| 运营（u2） | 可日常写操作；禁止删除 / 店铺授权 / 财务核销 / 重置演示数据等 |
| 只读（u3） | 仅查看、筛选、翻页、导出、打开详情 |

实现（`js/core/app.js`）：`document.addEventListener('click', …, true)` 在 capture 阶段拦截——`roleOf()` 判断角色 → 只读走白名单 `RO_ACTS` / `RO_OPS` / `RO_AMS` / `ORD_RO`；写操作按 `MUT_TEXT` 文案关键词、`OPS_MUT` / `OPS_MUT_TXT`、`d.auth`、`wsReset` 等规则拦截。新增按钮必须同步核对这套规则与 `ROLE_MATRIX`（`js/shared/workspace.js`）。

### 2.5 通用约定（详见 AGENTS.md）

- 所有拼进 HTML 的数据用 `esc()` 转义；金额 / 百分比用 `fmtCur` / `money` / `pct`；弹窗用 `modal()`，提示用 `notify()`，写日志用 `log()`，落盘用 `save()`；按钮 / 卡片 / 表格 / 筛选条沿用现有 class 与 `btn()` / `link()` / `opButton()` 等组件。
- **版本号独立 bump**：改哪个 css / js 就递增 `index.html` 里对应文件的 `?v=YYYYMMDD-N`，未改的文件不动。
- 改动种子 / 结构必须写旧缓存兼容；每次改动跑 `node --check` + 无头 Chrome 3 角色全路由回归（见 AGENTS.md §3.6）。

### 2.6 每页开发接口入口（`js/core/api-docs.js` + 各平台 `api-docs.js`）

- 92 条路由每一页右下角都有一个小 `API` 按钮（`data-act="apiDoc"`），由 `js/core/app.js` 的 `render()` 统一注入 `apiDocButton(current.id)`，页面自身不用各自维护按钮；点击走 `action()` → `apiDocModal(key)`。
- 弹窗内容来自 `API_DOCS`（按路由 id 索引，注册表在 `js/core/api-docs.js`）：页面授权 / 链路、功能 → 接口 → 说明、自研 / 本地逻辑；未开放或本地模拟的能力直接写「无直接接口」或「待核对」。条目按归属拆分：公共页 → `js/shared/api-docs-public.js`（8 条，含 `公共/素材库` 三 tab）；Shopee → `js/platforms/shopee/api-docs.js`（34 条）；非 live 规划平台（50 条）由 `apiDocPlan()` 统一生成「待接入 · 无官方接口调用」占位说明，无需逐条登记。
- **维护规则**：新增 / 调整功能时只改对应平台的 `api-docs.js` 条目（用 `Object.assign(API_DOCS, {...})`）；接口名、层级、限制以平台官方为准。没登记的 live 页面会显示兜底提示；回归探针会校验 92 条路由均有文档（登记条目或占位说明）。
- 原有的模块专属接口弹窗（广告「接口与规则」、财务「API 范围与口径」、订单「API 范围」、联盟「接口与口径」、内容「接口」、营销「营销工具 × API 能力矩阵」）保留，作为更细的模块口径参考。

### 2.7 多平台目录与接入约定（TikTok / Temu 等后续平台）

- **目录隔离**：每个平台一个同构目录 `js/platforms/<平台>/`（`data.js` + 各业务模块 + `api-docs.js`）；平台之间不直接引用对方的模块函数，公共能力（平台店铺、工作空间、素材、路由框架、接口文档弹窗）放 `js/shared/` 与 `js/core/`。
- **接入清单**（以 TikTok 为例）：
  1. 新建 `js/platforms/tiktok/`：`data.js`（店铺 / 商品 / 订单 / 广告种子 + `scoped` 等范围函数）、按需业务模块（`dashboard.js` / `products.js` / `orders.js` …）、`api-docs.js`（`Object.assign(API_DOCS, {...})` 用 `tiktok/...` 路由 id 登记）；
  2. `js/core/navigation.js` 的 `platforms` 里把对应平台从 `live:false` 改为 `live:true`，并在 `groups` 体系下补该平台真实菜单（替换 `platformPlan` 占位）；路由 id 前缀统一用 `tiktok/`，与 Shopee 的 `经营概览/...` 互不冲突；
  3. 在 `js/shared/workspace.js` 的平台店铺 / 授权模型里补该平台授权字段（已按平台建模：`shopAuthView()` / `platAuthTable` / `shopeeNewAuth`）；
  4. `index.html` 在 `js/core/api-docs.js` 之后、`js/core/app.js` 之前按序追加该平台脚本；
  5. 页面内只走各自平台的 `scoped()` / 数据函数，不写死店铺（店铺是数据不是文件）；跨平台对比另在公共层「全球概览」聚合。

---

## 3. 模块拆解 × Shopee API 对照

> 本章及后文括号内只写文件名的模块（`dashboard.js`、`business.js`、`ads.js` 等）均位于 `js/platforms/shopee/`；样式位于 `css/`；`app.js` / `navigation.js` / `api-docs.js` 位于 `js/core/`；`workspace.js` 位于 `js/shared/`。

总览：

| 模块 | 页面 | 核心文件 | Shopee API（授权级别） | 自研能力 |
| --- | --- | --- | --- | --- |
| 经营概览 | 看板 / 商品分析 / 流量分析 / 营销分析 / 经营分析 / 店铺对比 / 经营诊断 / 待办中心 | `dashboard.js` `operations.js` | 无直接调用（指标由订单 / 广告 / 财务同源数据汇总） | KPI 分组块、漏斗、诊断规则、待办 |
| 商品管理 | 采集箱 / 在线商品 / 发布记录 / 模板管理 | `business.js` `data.js` | `global_product.*`（merchant 级）+ `product.*`（shop 级）+ `media.*` + `shop.*` + `logistics.*` | 草稿 / 预检 / 两段式发布 / 批量拆店 / 多仓库存 / 模板引用 |
| 活动营销 | 营销总览 / 平台活动 / 店铺营销 | `marketing.js` | `v2.offer.accept_offer` + 8 个店铺营销工具 `v2.*` | 营销效果汇总、批量活动策略轮询、全球商品折扣（本地模拟） |
| 广告投放 | 广告投放（单页多 Tab） | `ads.js` | `v2.ads.*`（店铺级，22 个方法） | 广告策略（AP）、试算 / 自动执行记录、效果分析 |
| 联盟营销 | 联盟营销（单页多 Tab） | `affiliate.js` | `v2.ams.*`（店铺级，36 项） | 达人档案 / 备注 / 邀约、账单核销、CSV |
| 内容运营 | 总览 / 直播管理 / 短视频管理 / 内容日历 / 内容素材库 / 内容分析 | `studio.js` `studio-art.js` | `v2.video.*` `v2.livestream.*` `v2.media.*` | 内容排期、素材生成、演示数据生成 |
| 订单管理 | 订单总览 / 我的订单 / 批量发货 / 物流追踪 / 售后管理 | `orders.js` `order-desk.js` | `v2.order.*` `v2.logistics.*` `v2.returns.*` | 总览 KPI、批量发货、包裹追踪 |
| 财务管理 | 财务概览 / 收入明细 / 打款与钱包 / 结算对账 / 利润分析 | `finance.js` | `v2.payment.*` | 对账核销、利润拆解、报表导出 |
| AI 自动化 | AI 自动化（5 个 Tab） | `automation.js` | 不直连；动作映射业务模块 API | 规则引擎、护栏、审批、执行记录、撤销、BI 看板 |
| 公共工作台 | 选品市场 / 全球概览 / 选品商城 / 素材（素材库 / 素材创作 / 作品库）/ 平台店铺 / 工作空间 / 模型接入 | `workspace.js` `app.js` | Shopee 授权流程（模拟 OAuth），不调用商品类 API | 选品货盘（36 货源）、素材库、作品库、平台店铺档案（236 家）、权限矩阵 |
| 多平台标签 | 顶部平台标签条：Shopee / TEMU / TikTok Shop / SHEIN / Ozon / 美客多切换；非 Shopee 平台为菜单规划占位 | `navigation.js` `app.js` `workspace.js`（`outline()`） | 无（占位，不发起平台请求） | 平台接入扩展位；后续按平台补模块 |

### 3.1 经营概览（`dashboard.js` + `operations.js`）

- **API**：不直接对应 Shopee 接口，是对订单、广告、财务、商品数据的只读汇总（口径见 §2.2）。
- **看板**：`dashboard()` 渲染分组 KPI 块（1 主块「成交与订单」+ 3 辅块「营销与广告 / 履约与售后 / 财务与利润」共 16 格，`data-metric` 切换趋势大图）、7 / 14 / 30 天趋势（柱 = 本期、虚线 = 上期）、每日支付订单与退款、费用构成环形、商品成交额 / 店铺成交额 / 店铺利润率排行。图表复用 `ads.js` 的 `adChart` / `adDonut` / `adHBar`。
- **经营分析 / 店铺对比 / 流量分析 / 商品分析 / 营销分析**：`operations.js` 的 `analysisView` / `comparison` / `trafficAnalysis` / `prodAnalysis` / `marketingAnalysis`，商品漏斗为 曝光 → 点击 → 访客 → 加购 → 支付订单。
- **经营诊断 / 待办**：`diagnostics()` 店铺级 5 条规则（sales / adRate / margin / cvr / refunds）+ 商品级 `PROD_RULES`（pctr / pcvr / pexp），`jobs()` 按高 / 中优先级生成待办；`taskView()` / `handleOps()` 负责待办页交互。

### 3.2 商品管理（`business.js`）—— 核心写链路

页面：

| 页面 | 内容 | 对应接口 |
| --- | --- | --- |
| 采集箱 | 草稿列表（全部 / 编辑中 / 待发布 / 发布中 / 部分失败 / 发布失败 / 已发布）、认领 / 转交 / 复制 / 移除、批量发布、预检修复 | 发布阶段调用，见 §4 |
| 在线商品 · 店铺商品（MPSKU） | 店铺商品增删改查、上下架、改价、改库存 | `product.add_item` / `update_item` / `update_price` / `update_stock` / `unlist_item` / `delete_item` / `get_item_limit` / `get_item_base_info` / `init_tier_variation` / `update_tier_variation` / `add_model` / `update_model` / `delete_model` / `get_size_chart_list` |
| 在线商品 · 全球商品（MTSKU） | 全球商品管理面板（已发布站点、改价、多仓改库存、发布异常、可发布站点、任务列表） | `global_product.add_global_item` / `update_global_item` / `delete_global_item` / `update_price` / `update_stock` / `get_published_list` / `get_publishable_shop` / `create_publish_task` / `get_publish_task_result` / `get_global_item_limit` / `get_size_chart_list` / `set_sync_field` |
| 发布记录 | 发布任务列表、发布人、`attempt`、错误码 `errorCode`、失败原因、重新查询 / 重新发布、近 7 天发布量折线 | `global_product.create_publish_task` / `get_publish_task_result`、`product.add_item` |
| 模板管理 | 商品模板 / 尺码表 / 物流模板 / 定价模板（商品模板只存引用槽 `logisticsTplId` / `pricingTplId` / `sizeChartRef`） | `product.get_size_chart_list`、`global_product.get_size_chart_list`；平台尺码表只读、本地模板为待同步草稿 |

辅助接口：`media.upload_image` / `media.upload_video`（图片视频）、`shop.get_shop_info`、`logistics.get_channel_list` / `logistics.get_shipping_parameter`、`order.get_order_detail`。

**字段权限（MTSKU / MPSKU）**：类目、属性、品牌、重量尺寸、成色、`item_sku`、`tier_variation` 仅全球商品可改；标题、描述、图片、价格、发货天数、状态共同管理；**库存仅全球统一**（已升级 CNSC 的 MPSKU 只读，走 `global_product.update_stock`）；物流仅店铺。

**库存模型**：`warehouses = [{location_id:'CNZ', 中国跨境仓}, {location_id:'TH000001Z', 泰国本地仓 A, site:'TH'}]`；店铺用 `locations` 声明绑定仓。全球商品 SKU 存 `loc:{仓:数量}`，合计 `stock`；店铺商品 SKU 存 `locStocks:{仓:数量}`（只含该店绑定仓）+ 只读 `shopeeStock`（Shopee 官方仓），`stock = ΣlocStocks + shopeeStock`。

**商品数据模型（关键字段）**：

- 草稿 `db.drafts[]`：`id`、`type`（`global` 全球商品 / `standard` 普通商品）、`merchantId`、`shopIdx`（standard）、`globalItemId`、`sourceProduct`、`source{platform,url,cost,...}`、`categoryId`、`attributes`、`tier[]`、`models[{globalModelId,label,sku,price,stock,loc,cost,siteCost}]`、`targets[{shopIdx,shopRegion,taskId,status,itemId,failReason}]`、`claimedBy` / `assignee`。
- 店铺商品 `db.shopItems[]`：`itemId`、`shopIdx`、`origin`（global / local）、`globalItemId`、`status`、`models[{modelId,globalModelId,price,stock,locStocks,shopeeStock}]`、`locale`。
- 发布任务 `db.publishTasks[]`：`taskId`（`PT####`）、`draftId`、`globalItemId`、`shopIdx`、`shopRegion`、`status`、`itemId`、`errorCode`、`failReason`、`pipeline`、`operator`、`attempt`。

### 3.3 活动营销（`marketing.js`）

- **平台活动**：`db.marketing` 内的平台活动与报名（20 个活动 / 55 条报名）；Open Platform 仅 `v2.offer.accept_offer`，其余（自主提报 / 商品议价 / 确认）在 CNSC 卖家中心 → 营销中心 → 活动报名，页面对应标注。
- **批量活动策略** `db.marketing.strategies`（`ST3001–ST3014`，`seq.st`）：策略覆盖活动 + 适用店铺 + 商品底价 / 活动库存规则 + 轮询，价格与成本规则联动（成本 + 最低毛利 vs 平台上限取高者）；支持指定 SKU、已完成状态；本地模拟轮询。
- **店铺营销 9 工具**（`MKT_API` / `MKT_TOOL`）：折扣促销 `v2.discount.*`、店铺秒杀 `v2.shop_flash_sale.*`、套装 `v2.bundle_deal.*`、加购 `v2.add_on_deal.*`、优惠券 `v2.voucher.*`、关注礼 `v2.follow_prize.*`、精选商品 `v2.top_picks.*`、店铺分类 `v2.shop_category.*`；**全球商品折扣**（merchant 级）公开接口待核对，当前为本地模拟（"CNSC 本地模拟 · 待同步草稿"）。
- **自研**：营销总览 / 效果分析（`mktOverview` / `mktShopEffectView`）、营销工具 × API 能力矩阵弹窗、`mkPendingCount()` 待处理提醒、状态计算 `mktStatus(r)`。
- 入口层级：一个一级入口「活动营销」→ 三个子页（营销总览 / 平台活动 / 店铺营销）+ 页内 Tab。

### 3.4 广告投放（`ads.js`）

- **授权级别**：店铺级 `v2.ads.*`（22 个方法），`AD_TYPES` 定义 9 种广告类型（`AD_API_TYPES` 标注哪些类型有 Open API、哪些仅卖家中心）。
- **查询类**：`get_total_balance`、`get_shop_toggle_info`、`get_all_cpc_ads_daily_performance`、`get_all_cpc_ads_hourly_performance`、`get_product_level_campaign_id_list`、`get_product_level_campaign_setting_info`、`get_product_campaign_daily_performance`、`get_gms_campaign_performance`、`get_gms_item_performance`、`get_ads_facil_shop_rate`、`list_gms_user_deleted_item`。
- **写入 / 建议类**：`create_manual_product_ads`、`edit_manual_product_ads`、`edit_manual_product_ad_keywords`、`create_gms_product_campaign`、`edit_gms_product_campaign`、`edit_gms_item_product_campaign`、`check_create_gms_product_campaign_eligibility`、`get_recommended_keyword_list`、`get_product_recommended_roi_target`、`get_create_product_ad_budget_suggestion`、`create_auto_product_ads`（官方标注即将下线）。
- **边界**：充值、广告开关写入、自动充值设置只能卖家中心完成；平台活动广告任务 / ROAS 保障无 Open API，页面均有说明。
- **自研**：账户流水 `db.ads.ledger`、广告策略 `db.adPolicies`（`AP####`，店铺 / 广告类型 / 商品维度 + 条件 + 动作，支持试算与按策略执行）、优化建议、效果分析与 `adDailyAgg()` / `adAgg()`；看板的广告花费直接取 `adShopDay()`。

### 3.5 联盟营销（`affiliate.js`，AMS）

- **API**：店铺级 `v2.ams.*` 共 36 项，分 5 组：
  - 公开活动与佣金（14）：`get_open_campaign_added_product`、`get_open_campaign_not_added_product`、`batch_add_products_to_open_campaign`、`add_all_products_to_open_campaign`、`get_auto_add_new_product_toggle_status`、`update_auto_add_new_product_setting`、`batch_edit_products_open_campaign_setting`、`edit_all_products_open_campaign_setting`、`batch_remove_products_open_campaign_setting`、`remove_all_products_open_campaign_setting`、`get_open_campaign_batch_task_result`、`get_optimization_suggestion_product`、`batch_get_products_suggested_rate`、`get_shop_suggested_rate`；
  - 选品和达人（4）：`get_targeted_campaign_addable_product_list`、`get_recommended_affiliate_list`、`get_managed_affiliate_list`、`query_affiliate_list`；
  - 定向活动（7）：`create_new_targeted_campaign`、`get_targeted_campaign_list`、`get_targeted_campaign_settings`、`update_basic_info_of_targeted_campaign`、`edit_product_list_of_targeted_campaign`、`edit_affiliate_list_of_targeted_campaign`、`terminate_targeted_campaign`；
  - 效果分析（8）：`get_performance_data_update_time`、`get_shop_performance`、`get_product_performance`、`get_affiliate_performance`、`get_content_performance`、`get_campaign_key_metrics_performance`、`get_open_campaign_performance`、`get_targeted_campaign_performance`；
  - 转化与核销（3）：`get_conversion_report`、`get_validation_list`、`get_validation_report`。
- **自研**：达人档案 / 备注 / 收藏 / 邀约、账单核销、CSV 导出、建议佣金、`buildOrders(i)` 每店 30 笔样本订单；归因口径（7 天 last-click、间接订单按 30% 计佣、取消 / 退货不计佣）见页面「接口与口径」弹窗。
- 数据独立于经营看板（历史样本，不能相加）。

### 3.6 内容运营（`studio.js` + `studio-art.js`）

- **页面**：内容总览、直播管理、短视频管理、内容日历、内容素材库、内容分析。
- **API**：
  - 直播：`v2.livestream.upload_image` / `create_session` / `update_session` / `start_session` / `end_session` / `get_session_detail`、`add_item_list` / `delete_item_list` / `update_item_list` / `get_item_list` / `get_item_count` / `get_show_item` / `update_show_item` / `delete_show_item` / `apply_item_set` / `get_item_set_list` / `get_item_set_item_list`、`get_latest_comment_list` / `post_comment` / `ban_user_comment` / `unban_user_comment`、`get_session_metric` / `get_session_item_metric`；
  - 视频上传：`v2.media.init_video_upload` / `upload_video_part` / `complete_video_upload` / `get_video_upload_result` / `cancel_video_upload`；
  - 视频管理：`v2.video.get_cover_list` / `edit_video_info` / `post_video` / `get_video_list` / `get_video_detail` / `delete_video`（`edit_video_info` 仅发布前可用）；
  - 视频分析：`v2.video.get_overview_performance` / `get_metric_trend` / `get_user_demographics` / `get_product_performance_list` / `get_video_performance_list` / `get_video_detail_performance` / `get_video_detail_metric_trend` / `get_video_detail_audience_distribution` / `get_video_detail_product_performance`。
- **自研**：每店 6 行种子（直播 3 + 短视频 3，缺行由 `studio.js` 自动补）、被授权失效店铺的 `blocked()` 拦截、内容日历与素材库（`studio-art.js` 图案 / 模板）、本地视频用 IndexedDB 预览不发起上传。

### 3.7 订单管理（`orders.js` + `order-desk.js`）

- **页面**：订单总览（7 / 14 / 30 天 KPI、趋势、店铺排名、待办跳转）、我的订单、批量发货、物流追踪、售后管理；页面「API 范围」弹窗 `orderApi()`。
- **API**：
  - 查单与分包：`get_order_list`、`get_order_detail`、`get_package_detail`、`split_order`；
  - 取消：`v2.order.cancel_order`（仅安排出货 READY_TO_SHIP 前可调用；`OUT_OF_STOCK` 必带 `item_list`，部分取消用 `partial_cancel_item_list`）、`v2.order.handle_buyer_cancellation`（买家取消申请单独 ACCEPT / REJECT）；
  - 出货与面单：`get_shipping_parameter`、`ship_order`、`create_shipping_document`、`get_shipping_document_result`、`get_shipping_document_data_info`；
  - 追踪：`get_tracking_number`、`v2.logistics.get_tracking_info`；
  - 退款售后：`get_return_list`、`get_return_detail`、`get_available_solution`、`confirm`、`offer`、`v2.returns.accept_offer`、`dispute`、`get_return_dispute_reason`。
- **自研**：订单状态 / 物流进度（`ordStatus` / `ordTransit`）、包裹分包、批量发货、面单打印 / 重试、售后争议、订单备注本机保存。

### 3.8 财务管理（`finance.js`）

- **页面**：财务概览、收入明细、打款与钱包（拨款记录 / 钱包流水）、结算对账、利润分析；接口口径表 `finApiTable()`。
- **API**（`v2.payment.*`）：
  - 收入：`get_income_overview`、`get_income_detail`（My Income 口径）、`get_escrow_detail`、`get_escrow_detail_batch`、`get_escrow_list`；
  - 拨款：`get_payout_detail`（仅跨境 CB：`payout_info + escrow_list + offline_adjustment_list`）、`get_payout_info`；
  - 钱包：`get_wallet_transaction_list`（仅本土 Local）；
  - 报表：`generate_income_statement` / `get_income_statement`、`generate_income_report` / `get_income_report`；
  - 其他：`get_payment_method_list`、`get_billing_transaction_info`。
- **口径**：订单结算金额（含待结算）= Σ `escrow_amount`（Released + To Release + Pending）；跨境走拨款单，本土走钱包流水；对账核销只写本机记录不改平台账单。

### 3.9 AI 自动化（`automation.js`）

- **定位**：本地规则引擎模拟，不连接真实平台调度、不发起真实请求。
- **流程**：触发源（库存 / 广告 / 毛利 / 活动轮询 / 履约 / 发布失败）→ `autoEval()` 条件 + 护栏 `autoGuardKind` → 动作编排 → 执行模式（全自动 / 需确认 / 仅提醒）→ `autoExec()` 执行并写操作日志 / `autoApply` → 执行记录 `db.automation.runs`（支持审批、撤销 `autoUndoRun`、重跑 `autoRetryFail`）。
- **动作与接口映射**：`pause_ad` / `edit_budget` / `edit_roas` → `v2.ads.edit_manual_product_ads`（部分 `edit_gms_product_campaign`）；`reprice` → `product.update_price` / `global_product.update_price`；`adjust_stock` → `product.update_stock` / `global_product.update_stock`；`unlist_item` → `product.unlist_item`；`retry_publish` → `global_product.create_publish_task` / `get_publish_task_result`；`campaign_enroll` → `v2.offer.accept_offer`；`notify` 仅提醒。
- **数据**：`db.automation = {rules, runs, seq}`，8 条种子规则 `AR1001–AR1008` + 当日 8 条 + 近 6 天 36 条历史（`RUN9001` 起）+ 40 个原子动作库（10 模块，已接入引擎 12 个）；懒初始化 + 旧缓存按 id 补齐。

### 3.10 公共工作台（`workspace.js` + `app.js`）

- **选品与采集**：
  - 选品市场（AI 对话式选品 `renderPickMsg` / `pickMarketPage`）、全球概览（站点 / 类目机会 + 世界地图）、选品商城（36 款货源 = 9 类目 × 4，平台 1688 ×25 / TikTok Shop ×8 / 淘宝 ×3，12 家供应商，`mallPage` / `mallDetail`）；
  - 素材（`assetsPage`，一级入口，页内三 tab 由 `state.matTab` 切换）：`library` 素材库（`materialsBody`）沉淀采集 / 选品 / 商城货源；`create` 素材创作（`creationBody`，素材简报 / 图片提示 / 视频脚本）；`works` 作品库（`worksBody`，`mediaAssets` 中 `lib==='作品库'` 的成品图 / 视频）。旧入口 `data-matmake` 直接落到创作 tab；
  - **认领至 Shopee** → `claim(id)`（`app.js`）创建草稿进入商品管理采集箱，见 §4.1。
- **平台店铺**：`platformShops()` 236 家 = Temu 200（`TM0001–TM0200`）+ TikTok Shop 25（`TT0001–TT0025`）+ Shopee 11（实时由 `stores` 派生，`SHOP_OWNER_ALIAS` 映射公司名）；9 家主体 `SHOP_OWNERS`；页面 KPI、各平台分布条、筛选 / 分页 / 新增 / 编辑 / 模拟授权（授权状态写 `db.shopReg`，Shopee 模拟授权联动 `db.disabled`）。 「授权管理」视图按平台建模：Shopee 按 merchant 分组（3 步 OAuth 弹窗），TikTok Shop / Temu 为店铺级授权行表（Temu 含经营模式与令牌到期，单店授权 / 撤销互不影响），顶部有搜索 / 授权状态 / 只看需处理 / 平台 Tab 筛选；新增店铺选 Shopee 走 3 步授权接入（不含 Tengo 侧选主账号，卖家在模拟 Shopee 页登录，回调返回可接入店铺勾选写入 `db.shopReg.custom`），Temu / TikTok 手工建档。
- **工作空间**：成员与角色、权限矩阵 `ROLE_MATRIX`、演示数据重置。
- **模型接入**：模型供应商 / 令牌配置（本地演示）。

---

## 4. 商品主流程（核心）

### 4.1 端到端流程图

```mermaid
flowchart TD
  A["选品市场 / 选品商城 / 素材库"] -->|"认领至 Shopee · claim()"| B{"认领类型"}
  B -->|"已升级 CNSC 店铺 · merchant 级"| C["全球商品草稿 type=global<br/>targets 初始 待发布 · taskId=null"]
  B -->|"未升级 / 本土 / SIP 店铺 · shop 级"| D["普通商品草稿 type=standard<br/>绑定 shopIdx"]
  C --> E["采集箱 · 4 段式编辑<br/>基本信息 / 销售资料 / 运费 / 其他"]
  D --> E
  E --> F{"预检 preflight / draftErrors<br/>通过？"}
  F -->|"否 · 修复校验项"| E
  F -->|"是"| G{"链路判定 shopPipeline(s)"}
  G -->|"global：mode=global 且 upgraded"| H["第 1 步 · createGlobalItem()<br/>global_product.add_global_item<br/>生成 global_item_id（幂等）"]
  H --> I["第 2 步 · 逐店 createTaskForDraft()<br/>global_product.create_publish_task<br/>每店一条 publishTask_id"]
  I --> J["publishTask 待发布 → 发布中<br/>kickTasks()"]
  J --> K["轮询 get_publish_task_result<br/>settleTask() 结算"]
  K -->|"成功"| L["createShopItem()<br/>生成店铺商品 item_id（MPSKU）"]
  L --> M["在线商品 · 店铺商品 / 全球商品"]
  K -->|"失败"| N["失败 · errorCode + failReason"]
  N -->|"第 2 步失败"| O["重新发布该店<br/>复用同一 global_item_id"]
  K -->|"超时 / 结果未知"| P["待核实 RESULT_UNKNOWN"]
  P --> Q["重新查询结果<br/>get_publish_task_result"]
  Q -->|"确认失败"| O
  Q -->|"成功"| L
  G -->|"product：未升级 / 本土 / SIP"| R["每店 product.add_item<br/>直接生成店铺商品"]
  R --> S["在线商品 · 店铺商品（MPSKU）"]
  M --> T["发布后维护<br/>syncGlobalToShops / 多仓改库存 / 单店改价 / 上下架"]
```

### 4.2 流程逻辑逐步拆解

1. **选品 / 采集（公共工作台）**
   `products` 是选品货源（36 款），素材库 `db.materials` 汇总采集 / 选品 / 商城货源；点击「认领至 Shopee」调用 `claim(id)`。

2. **认领（`claim()`，`app.js`）**
   弹窗按链路分三组，一次可多选：
   - **追加到已有全球商品草稿**：同一 `sourceProduct` 已有 `type='global'` 草稿时出现，选 `add:草稿ID:店铺` → 只给该草稿追加 `targets`（`taskId:null`），不新建草稿；
   - **新建全球商品草稿**：按 merchant 分组（`stores` 中 `mode==='global'` 的 merchant），一个全球商品在同一站点只能发布 1 家店；同一 merchant 已有草稿时二次确认；
   - **普通商品草稿**：`mode==='standard'` 的店铺（未升级 / 本土 / SIP）选 `std:店铺索引`。
   确认后写 `db.drafts`（`type`、`merchantId` / `shopIdx`、`source`、`claimedBy`、`targets`），并 `log()`。

3. **草稿编辑（采集箱，`openDraftForm` / `draftSave`）**
   表单对齐卖家中心「全球商品 → 新增商品」四段式：基本信息（图片 ≤9、视频、标题 ≤180、类目三级、描述）→ 销售资料（品牌、类目属性、两维规格 → SKU 行、全球价 CNY / 库存、采购成本 `cost`）→ 运费（重量、尺寸、发货天数 1–10）→ 其他（成色、保修期、产地、货号）。类目属性随叶子类目变化（`categoryAttrs`），规格组合 ≤60。保存时按 dirty 检测只记录实际调用的接口。

4. **预检（`draftErrors(d)` / `preflight(d)`）**
   校验：必填字段（名称 / 图片 / 类目 / 品牌 / 属性 / SKU / 价格 >0 且 ≤2 位小数 / 库存 ≥0 整数 / 重量 0–100kg / 尺寸 1–200 / 发货天数 1–10 / 货号 ≤100 字）、规格组合与 SKU 行一致、目标店铺是否可发（`eligibleTargets` 的不可选原因）、站点价格区间 `price_limit`；另给一条不影响通过的「全球商品 global_item_id」信息项。

5. **链路判定（`shopPipeline(s)`）**
   `s.mode === 'global' && s.upgraded` → `global` 链路；其他（未升级 CNSC、本土店、SIP 主店 / 附属店）→ `product` 链路。3PF / PFF 只影响库存字段（`shopeeStock` 官方仓只读），不改变链路。

   | 店铺形态 | 链路 | 说明 |
   | --- | --- | --- |
   | 跨境 · 已升级 CNSC | `global` | merchant + shop 双令牌；`global_product.*` + `product.*` |
   | 跨境 · 未升级 CNSC | `product` | shop 级 `product.add_item` |
   | 本土店 | `product` | shop 级，无全球商品层 |
   | SIP 主店 / 附属店 | `product` | `get_publishable_shop` 不返回 SIP 附属店，主店发布成功后平台自动同步附属店 |
   | 3PF / PFF-3PF | 跟随其 CNSC 升级状态 | 库存 = 卖家仓 `locStocks`（可改，按 `location_id`）+ `shopeeStock`（官方仓只读） |
   | 待授权店铺（`db.disabled`） | — | 不进入 `scoped()`，不可选店、不可发布 |

6. **第 1 步：创建全球商品（`createGlobalItem(d)`）**
   仅 `type='global'`；幂等（已有 `globalItemId` 直接返回）；要求 merchant 已授权（`merchantAuthed`，失败写 `AUTH_TOKEN_INVALID`）且草稿完整；成功后写 `d.globalItemId='G'+seq` 并 `log()`。**只创建全球商品、不产生发布任务**。

7. **第 2 步：逐店创建发布任务（`publishModal` → `createTaskForDraft(d, shopIdx)`）**
   - 发布弹窗先过 `eligibleTargets(d)`：只列出该草稿可发的店铺，按站点限 1 家；已发布 / 已有任务 / 待核实 / 失败 / 待授权 / 超 `price_limit` 的店铺禁用并给出原因；
   - **`create_publish_task` 是 merchant 级、单店一次**：入参 `global_item_id` + `shop_id` + `shop_region`，返回 `publish_task_id`；前端多店勾选是 Tengo 一键发起、后端按店拆子任务，Demo 每店生成一条 `PT####` 记录（**不是** `shop_id_list`）；
   - 链路守卫：`global` 草稿只能发同一 merchant 的已升级店且必须有 `globalItemId`；`standard` 草稿只能发 `product` 链路店；否则 `createTaskForDraft` 返回 `null`；
   - 写入 `db.publishTasks` 并同步草稿 `targets`（`taskId`、`status='待发布'`）。

8. **异步推进与结算（`kickTasks` → `settleTask`）**
   - `kickTasks` 模拟异步：先把任务 `待发布 → 发布中`，约 1.15 s 后逐条 `settleTask(taskId)` 结算；完成后 `notify()` 汇总成功 / 待核实 / 失败数量与两条链路条数并 `render()`；
   - `settleTask` 结算顺序：若 `type='global'` 且没有 `globalItemId` 则先补第 1 步（失败写第 1 步原因，`AUTH_TOKEN_INVALID` 单独识别）→ 校验草稿 / 店铺存在、店铺未待授权、链路匹配（global 不能发未升级店，standard 不能发已升级店）、站点价格区间、品牌必填、类目必填属性 → 成功则 `createShopItem(d, s)` 生成店铺商品并回写 `itemId`；失败写 `failReason` + `errorCode`；
   - `createShopItem`：`origin='global' | 'local'`、`globalItemId`、`models` 按 `shopVisibleLocs(s, m)` 取该店绑定仓库存（`locStocks`，合计 `stock`），价格 `cnyToLocal` 换算，保留 `globalModelId` 映射。

9. **状态机（草稿 / 目标 / 任务）**
   - 任务 / 目标状态：`待发布 → 发布中 → 成功 | 失败 | 待核实`；
   - 草稿聚合状态 `draftState(d)`：有任何 `发布中` → 发布中；有 `待发布` → 待发布；有 `失败 / 待核实` 且也有成功 → 部分失败，否则 → 发布失败；全部成功 → 已发布；无任务 → 编辑中 / 待发布（看草稿是否完整）。
   - **失败 / 超时 / 待核实要分清**：
     - `失败`：`errorCode` 记录错误码（`AUTH_TOKEN_INVALID` / `CREATE_PUBLISH_TASK_FAILED` / `RESULT_UNKNOWN` 等），`failReason` 只放用户看懂的原因与下一步提示（`taskUserReason`）；第 2 步失败时 `global_item_id` 保留，重试复用；
     - `待核实`（`RESULT_UNKNOWN`）：只能先「重新查询结果」（`get_publish_task_result` 轮询 settle），确认失败后才允许「重新发布」，避免重复创建 MPSKU；
     - 重试只针对失败 / 待核实确认失败的店铺，**不重跑已成功的店铺**，`attempt` 递增，发布人写入 `operator`。

10. **批量发布（`batchPublishPlan` / `batchPublishConfirm`）**
    同一批勾选的草稿按「草稿 × 目标店铺」拆执行项，再分三组：
    - A 组 · 全球链路：按 merchant 分组，未创建的先建 `add_global_item`（每 merchant 一个全球商品），再逐店 `create_publish_task`；
    - B 组 · 普通链路：每份草稿 × 绑定店铺走 `product.add_item`，不建全球商品；
    - C 组 · 跳过：预检未通过 / 无可发布店铺 / merchant 未授权 / 店铺待授权 / 售价超区间 / 待核实未查询。
    执行时单份失败只跳过该草稿，不影响其他 merchant 与 B 组；最后统一 `kickTasks` 轮询。

11. **发布后维护（在线商品）**
    - **全球改资料**：`update_global_item`；同步已发布站点时按 `syncInfo` / `syncPrice` 两个开关走 `syncGlobalToShops()`，库存共享始终同步（`global_product.update_stock`），超 `price_limit` 的站点保留原价；
    - **改共享库存**：`globalStockSave` 按仓库（`loc`）修改并重算各店 `locStocks` / `stock`；已升级 CNSC 的 MPSKU 不提供单店改库存（调 `product.update_stock` 会报错）；
    - **单店改价**：`siPriceSave` → `product.update_price`（按 `model_id`，受该店 `price_limit`）；
    - **上下架 / 删除**：`product.unlist_item`、`product.delete_item`（单店）、`global_product.delete_global_item`（级联删除所有已发布 MPSKU，页面提示确认）；
    - **普通商品**（未升级 / 本土 / SIP）：`product.add_item` / `update_item` / `update_price` / `update_stock` / `unlist_item` / `delete_item`，库存 `locStocks` 可改（3PF 官方仓 `shopeeStock` 只读）。

### 4.3 关键约束与边界（开发必看）

- `global_product.*` 是 **merchant 级**，`product.*` 是 **shop 级**；已升级 CNSC 的全球商品链路必须走 `global`，未升级 / 本土 / SIP 走 `product`，不能混用。
- 同一 merchant 下同一站点只能发布 1 家店；需要发第二家店时，复制为新全球商品草稿（发布时生成新的 `global_item_id`）。
- `create_publish_task` 单店一次，多店由前端拆子任务；禁止写 `shop_id_list`。
- `get_publishable_shop` 不返回 SIP 附属店；SIP 主店发布成功后平台自动同步附属店。
- 待授权店（`db.disabled`）不进入 `scoped()`，只在平台店铺展示并可模拟授权。
- 库存：全球商品只有一个共享库存（按 `location_id` 分仓），店铺商品库存只读展示绑定仓 `locStocks` + `shopeeStock`（官方仓只读）；`stock` 恒等于合计。
- 所有写操作记录 `db.log`，部分写操作有 `operator` / `attempt` / `errorCode`；`failReason` 不混入错误码。
- 种子数据：11 家店铺、57 条店铺商品（在售 56 / 下架 1）、22 条发布任务（`PT1001–PT1022`）、7 份模板（商品模板 3 + 物流 2 + 定价 2，含尺码表）、36 条广告计划、20 个平台活动 + 55 条报名、14 条批量策略、87 条店铺营销、8 条自动化规则 + 40 个原子动作；数据快照以 `AGENTS.md` 为准（改种子必须同步）。

---

## 5. 其他模块流程速览

- **订单**：`get_order_list` / `get_order_detail` → 待付款 / 待发货 / 运输中 / 已完成 / 已取消等状态 → 卖家取消或响应买家取消（`cancel_order` / `handle_buyer_cancellation`，仅安排出货前）→ `get_shipping_parameter` → `ship_order` → 面单 `create_shipping_document` / `get_shipping_document_result` → `get_tracking_info` 揽收 / 签收；售后走 `v2.returns.*`。
- **活动营销策略**：创建策略（活动 + 店铺 + 商品底价 / 库存 + 成本规则）→ 本地轮询扫描命中活动 / 商品 → 校验通过后写入报名记录并记日志；`状态：待处理 / 待确认 / 已报名 / 已拒绝 …`。
- **广告策略**：`adPolEval` 按店铺 / 广告类型 / 商品维度筛选计划 → 条件（ROAS、预算打满、余额天数、TACOS 等）→ 试算 / 按策略执行动作（改预算、改 ROAS、暂停 / 开启）→ 写 `db.adPolicies` / 执行记录；`adDailyAgg()` 为所有模块提供广告花费口径。
- **AI 自动化**：`autoEval()` 触发 → 护栏 → `autoExec()` → 执行记录（待确认需 `autoApproveRun` / `autoRejectRun`）→ `autoUndoRun` 撤销。
- **平台店铺授权**：`platformShops()` 只读派生 + `db.shopReg` 模拟授权 / 断开 → Shopee 店铺的「模拟授权 / 断开」联动 `db.disabled` → `scoped()` 实时变化。

## 6. 回归与自检

每次改动的回归要求见 [AGENTS.md](AGENTS.md) §3.6 与 §4：`node --check` 所有改动的 JS → `/tmp` 副本上用无头 Chrome 跑 3 角色 × 全路由（无 `NaN` / `undefined` / `Infinity`、无异常）→ 管理员逐按钮点击（避开 `wsReset*`）→ 关键等式（看板广告花费 = 广告 14 天合计）→ 旧缓存兼容（老 `tengo.shopee.v17` 自动补齐）→ 角色拦截实测 → `index.html` 版本号已 bump → 本文件（若涉及接口 / 流程 / 字段变更）与 `CHANGELOG.md` 同步 → 清理 `/tmp/tengo-*`。

## 7. 文档关系

| 文档 | 内容 |
| --- | --- |
| `README.md` | 本文档：开发架构、模块 × API、商品主流程与数据模型 |
| `AGENTS.md` | 项目规则唯一来源（工作区整洁、编码规范、Shopee API 口径、回归要求、数据快照） |
| `CHANGELOG.md` | 每轮迭代记录（第 N 轮：改了什么、关键数值、回归结果） |

## 第 47 轮（2026-12-21 · 平台店铺：授权管理加快速查找定位 + 新增店铺选 Shopee 走 Shopee 授权接入流程）
- **授权管理筛选条（`shopAuthView`）**：顶部新增工具卡——搜索框 `data-authq`（空格分词匹配 店铺名 / 主体 / 商家编号 / merchant_id / shop_id / 平台 / 店铺 ID / 市场，中文输入法防抖 + 重绘后恢复焦点，写 `state.authQ`）、`授权状态` 下拉（已连接 / 即将到期 / 待授权 / 已失效）、`处理状态` 下拉（只看需处理 = 授权≠已连接）、清空筛选、`命中 Shopee n · TikTok n · Temu n 个商家号`；下方平台 Tab（全部 / Shopee / TikTok Shop / Temu，带数量徽标，`data-act="shopAuthPlat"`）。Temu 先按商家号聚合再用整组状态判定筛选（「只看需处理」含部分待授权商家号），Shopee / TikTok 按行筛。
- **新增店铺选 Shopee（`shopeeNewAuth` / `shopeeNewAuthModal`）**：`shopForm` 平台下拉改为 `Temu / TikTok Shop / Shopee`；选择 Shopee 时不再显示手工表单，改为 3 步 Shopee 授权接入向导——① 选择主账号（蓝鲸跨境 M1001 / 木棉贸易 M1002）+ 授权链接 → ② Shopee 卖家中心确认（模拟）→ ③ 回调 `main_account_id` 换 merchant 令牌并返回可接入店铺列表（已在 Tengo 的店铺标「已接入」置灰，未接入的演示新店可勾选：`蓝鲸跨境·Shopee 新店` SG / shop_id 600013、`木棉跨境·Shopee 新店` MY / shop_id 600014）→ 「完成接入」写入 `db.shopReg.custom`（platform=Shopee、shopee:null、auth=已连接、带 shopId/merchantId），自动切回店铺档案并搜索新店名。再次对同一主账号发起接入时，已接入的新店置灰不可选，完成时提示「未勾选新店铺」。
- **自定义 Shopee 行**：店铺档案行操作 = 重新授权（复用 3 步 Shopee OAuth 弹窗，主体取自该行 shopId / merchantId / 公司名）+ 断开（确认弹窗 → 待授权）；`shopAuth` 支持 `shopeeRow` 类型，`shopeeAuthModal` 改为基于 `shopeeSubject()`（live 店铺 / 自定义行两种来源），不再硬编码 stores 下标。
- **权限（`app.js`）**：`RO_ACTS` 增 `shopAuthPlat` / `shopAuthClear`（只读可切换平台 Tab、清筛选）；`#shopPlatform` 选择 Shopee → 调 `shopeeNewAuth()`（入口在新增弹窗内，只读 / 运营点「新增店铺」已被拦）；新增 `input[data-authq]` 防抖 / 输入法组合监听与 `_authFocus` 焦点恢复。
- **版本**：`data.js?v=20261221-30`、`workspace.js?v=20261221-17`、`app.js?v=20261221-18`、`style.css?v=20261221-53`。
- **回归**（无头 Chrome，`/tmp/tengo-shop-review` 已清理）：3 角色 × 全路由 0 异常、0 坏值；Tab 计数 全部 90 = Shopee 11 + TikTok 25 + Temu 54；搜索 `TM1021` → Temu 1 商家号，`木棉优选` → Shopee 2 家，`shop_id 600010` → Shopee 1 家；只看需处理 → Shopee 1 / TikTok 7 / Temu 26 商家号；授权状态=已失效 → TikTok 1 / Temu 6 商家号；清空回 90；新增店铺选 Shopee 3 步走完 → `TS2401` 蓝鲸跨境·Shopee 新店（SG / 新加坡 / M1001 / 已连接 / shop_id 600013）写入、总数 237，重新授权弹窗正常，断开设回待授权；重复接入时新店置灰并提示；Temu 手工新增仍正常；只读可切 Tab、点新增被拦。
