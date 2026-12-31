# Tengo 多平台运营系统 · 产品与技术架构说明书

> 本文是 Tengo 的系统设计与业务架构说明书：**系统是什么、如何运转、为什么这样设计、后续应该怎么开发**。本文只描述当前有效状态，不记录迭代过程。无论 AI 开发还是手动开发，都必须遵守 AGENTS.md 与本项目的全部规范。
>
> 配套文档：[AGENTS.md](AGENTS.md)（开发规范与强制约束）· [CHANGELOG.md](CHANGELOG.md)（历史迭代记录）· [CLAUDE.md](CLAUDE.md)（AI 开发入口）· [平台开发文档](docs/platforms/shopee.md)。

---

## 目录

1. [项目介绍](#1-项目介绍)
2. [系统整体架构](#2-系统整体架构)
3. [多平台业务架构](#3-多平台业务架构)
4. [核心业务流程](#4-核心业务流程)
5. [核心数据模型](#5-核心数据模型)
6. [平台模块与 API 对照](#6-平台模块与-api-对照)
7. [技术架构与代码复用](#7-技术架构与代码复用)
8. [前端设计与交互规范](#8-前端设计与交互规范)
9. [开发规范与扩展指南](#9-开发规范与扩展指南)
10. [测试与质量保障](#10-测试与质量保障)

---

## 1. 项目介绍

### 1.1 Tengo 产品定位

Tengo 是一套**面向跨境电商服务商与多店商家的多平台运营工作台**：把 Shopee、Ozon、TikTok Shop、TEMU、SHEIN、美客多六个平台的日常运营（看数、上货、营销、广告、内容 / 达人、订单履约、仓储补货、财务对账、AI 自动化）收拢到同一个工作台，并用 Tengo 自研能力补齐平台后台分散、重复操作的环节。

当前仓库是这套工作台的**纯静态交互原型（Demo）**：浏览器直接打开 `index.html` 即可运行，**无构建、无 npm 依赖、无外部请求**；所有平台接口调用均为按官方口径的本地模拟，数据为本地虚构样本，写入浏览器 `localStorage`。

### 1.2 目标用户与使用场景

| 用户 | 典型场景 |
| --- | --- |
| 多店商家运营 | 同时管理多个平台、多个主体、多家店铺；跨店看经营、批量上货、批量报名活动、统一处理订单与售后 |
| 跨境电商服务商（ISV） | 向商家演示 Tengo 对平台规则与官方 API 的理解，作为产品原型与接口口径对照 |
| 产品经理 / 开发工程师 | 通过 README 理解系统架构、业务口径与模块边界，作为后续接入真实平台 API 的设计基线 |
| AI 助手 | 通过 AGENTS.md + README 在既有架构与规范内继续开发，不引入错误口径或假接口 |

### 1.3 多平台经营模式

六个平台按经营模式分成三类，**模块树按经营模式各自设计，不做统一模板**：

| 类型 | 平台 | 经营重点 | 典型模块 |
| --- | --- | --- | --- |
| 多店运营型 | Shopee | 多站点 / CNSC 全球商品 · 多店统一操作 | 经营概览 · 商品管理 · 活动营销 · 广告 · 联盟 · 内容 · 订单 · 财务 · AI 自动化 |
| 多店运营型 | Ozon | 商品卡 + 仓型履约（FBO / FBS / rFBS / FBP） | 经营概览 · AI 自动化 · 商品 · 营销 · 广告 · 客户运营 · 订单与履约 · 仓储与供货 · 财务对账 |
| 多店运营型 | 美客多 | 本地化经营（MX / BR / CL）· 卖家信誉 · 客户运营 | 经营概览（含卖家信誉）· 商品 · 营销 · 广告 · 客户运营 · 订单与履约 · 财务对账 |
| 内容电商型 | TikTok Shop | 短视频 / 直播 / 达人联盟驱动成交 | 经营概览 · AI 自动化 · 商品 · 内容运营 · 达人联盟 · 营销 · 广告 · 订单与履约 · 客户运营 · 财务对账 |
| 托管供货型 | TEMU | 选品提报 → 报价 → 平台核价 → 备货 → 结算 | 经营概览 · 选品与报价 · 商品 · 备货与库存 · 订单与履约 · 财务对账 |
| 托管供货型 | SHEIN | 供款提报 → 买手选款 → 上新 → 备货 → 结算 | 经营概览 · 供款与上新 · 商品 · 备货与库存 · 营销（活动 / 调价）· 订单与履约 · 财务对账 |

### 1.4 当前支持的平台及成熟度

六个平台均已在顶部标签条上线（`live: true`），以下成熟度针对 **Demo 原型**：

| 平台 | 模式 | 本地存储键 | 展示币种 | 店铺（演示） | 路由数 | 接口口径成熟度 |
| --- | --- | --- | --- | --- | --- | --- |
| Shopee | 多店运营 | `tengo.shopee.v17` | 各站点币种（演示） | 11 家（10 已授权 + 1 待授权） | 34 | 官方 API 口径较完整（Open Platform v2） |
| Ozon | 多店运营 | `tengo.ozon.v1` | RUB ₽ | 4 家（3 已授权 + 1 待授权） | 29 | 官方 API 已建模（Seller + Performance），部分待核验 |
| TikTok Shop | 内容电商 | `tengo.tiktok.v1` | USD $ | 5 家（4 已授权 + 1 待授权） | 38 | 接口名占位，接入前按官方文档核对 |
| TEMU | 托管供货 | `tengo.temu.v1` | CNY ¥ | 5 家（4 已授权 + 1 待授权） | 19 | 接口名占位，接入前按官方文档核对 |
| SHEIN | 托管供货 | `tengo.shein.v1` | CNY ¥ | 5 家（4 已授权 + 1 待授权） | 19 | 接口名占位，接入前按官方文档核对 |
| 美客多 | 多店运营 | `tengo.mercado.v1` | MXN MX$ | 5 家（4 已授权 + 1 待授权） | 21 | 接口名占位，接入前按官方文档核对 |
| 公共工作台 | 平台无关 | 复用各平台 / `db.shopReg` 等 | — | 平台店铺档案跨平台汇总 | 8 | 授权流程为本地模拟 |

合计 **168 条路由**；每页右下角的 `API` 按钮可查看该页「功能 → 调用接口 / 自研逻辑 → 说明」。

### 1.5 官方 API 能力与 Tengo 自研能力的边界

为避免把演示功能误认为平台已开放接口，所有模块和接口文档统一使用以下**四档能力分级**：

| 分级 | 含义 | 文档标注要求 |
| --- | --- | --- |
| 官方 API 已核验 | 按平台官方文档核对过的接口名、层级、授权范围与限制 | 写明接口名、授权级别（merchant / shop / 店铺级）、限制条件 |
| 官方能力待核验 | 疑似平台能力但接口名 / 字段 / 权限未最终核对 | 明确写「待核对」，不得当作既成事实写进业务规则 |
| Tengo 自研 | 平台未提供或 Tengo 组合编排的能力（草稿预检、模板、批量策略、诊断、AI 自动化、对账核销等） | 写明本地函数 / 数据结构，标注「无直接接口」 |
| Demo 模拟 | 原型演示用的虚构数据、模拟异步结算、模拟授权、轮询 | 标注「本地模拟」，不得出现在对外承诺的接口清单中 |

### 1.6 Demo 与正式产品的差异

| 维度 | Demo（当前仓库） | 正式产品 |
| --- | --- | --- |
| 运行形态 | 纯静态 HTML / JS，本地直接打开 `index.html` | 前端 + 后端服务 + 数据库 + 定时任务 |
| 数据 | 各平台独立 `localStorage` 键，虚构样本，演示基准日 2026-12-16 | 真实平台数据同步与落库 |
| 接口 | 全部为前端模拟，不发起网络请求 | 服务端按官方 OAuth / 签名调用平台 API |
| 授权 | 本地模拟 OAuth 与授权状态 | 真实 OAuth 回调、令牌刷新（merchant / shop / 店铺级） |
| 角色 | 顶部切换 u1 管理员 / u2 运营 / u3 只读，前端拦截 | 服务端鉴权与操作审计 |
| AI 自动化 | 本地规则引擎模拟执行与撤销 | 调度中心 + 审批流 + 可回滚执行器 |
| 异步任务 | 定时器模拟发布任务结算与轮询 | 平台异步任务队列与真实轮询 |

### 1.7 快速启动

| 项 | 说明 |
| --- | --- |
| 运行 | 浏览器打开 `index.html`（保持 `css/`、`js/`、`docs/` 目录结构完整） |
| 数据重置 | 公共工作台 → 工作空间 → 「演示数据」→ 重置（清空本机演示数据并刷新） |
| 角色切换 | 顶部「操作人」：u1 管理员 / u2 运营 / u3 只读 |
| 平台切换 | 顶部标签条：`公共` 固定 + 六个平台标签，可滚动 / 拖动 / ＋ 打开平台 |
| 基准时间 | 演示基准日 `2026-12-16` |
| 接口文档 | 任意页面右下角 `API` 按钮 |

---

## 2. 系统整体架构

### 2.1 架构总览

```mermaid
flowchart TD
    A[Tengo 多平台运营系统] --> B[公共工作台]
    A --> C[平台运营工作台]
    C --> D[Shopee]
    C --> E[Ozon]
    C --> F[TikTok Shop]
    C --> G[TEMU]
    C --> H[SHEIN]
    C --> I[美客多]
    B --> J[共享能力层 js/shared]
    C --> J
    J --> K[核心基础设施 js/core]
    K --> L[平台独立数据层 localStorage / 平台 data.js]
    C --> L
```

系统分四层：**核心基础设施**（路由、侧栏、事件、弹窗、权限、接口文档注册表）→ **共享能力层**（公共工作台、platform-kit 共享组件与动作分派）→ **平台业务层**（各平台数据、页面、动作、接口文档）→ **样式层**（全局 + 平台样式）。平台之间只通过 `js/core` 与 `js/shared` 交互，不互相调用对方模块函数。

### 2.2 目录结构

```
Tengo-Demo/
├── index.html                入口：样式与脚本按依赖顺序加载，带 ?v=YYYYMMDD-N 版本号
├── README.md                 系统设计与业务架构说明书（本文）
├── AGENTS.md                 开发规范与强制约束（规则唯一来源）
├── CHANGELOG.md              历史迭代记录
├── CLAUDE.md                 AI 开发入口
├── docs/platforms/*.md       六个平台的开发文档（经营模式 / 流程 / 模块 × API）
├── css/                      全局样式、Shopee 模块样式、Ozon 样式、平台共享样式
└── js/
    ├── core/                 基础设施：icons / navigation / app / api-docs
    ├── shared/               platform-kit / workspace / api-docs-public
    └── platforms/
        ├── shopee/           多店运营型参考实现（独立架构）
        ├── ozon/             多店运营型（独立架构，Ozon 蓝 BI 视觉）
        ├── tiktok/           内容电商型（独立多文件架构：platform / data / ui / pages / 各业务模块 / api-docs）
        ├── temu/             描述符平台
        ├── shein/            描述符平台
        └── mercado/          描述符平台
```

完整文件清单与职责见 [§7.2 文件登记表](#72-文件登记表)。

### 2.3 模块职责

| 层 | 目录 | 职责 |
| --- | --- | --- |
| 核心基础设施 | `js/core/` | `icons.js` 图标；`navigation.js` 菜单分组、平台定义、路由表 `routes` 与旧链接映射；`app.js` 路由渲染、侧栏、平台标签条、事件委托、通用弹窗 `modal()`、角色权限拦截、认领 `claim()`；`api-docs.js` 接口文档注册表 `API_DOCS` + `apiDocButton()` / `apiDocModal()` |
| 共享能力 | `js/shared/` | `platform-kit.js` 描述符平台共享组件（`pk*` 列表 / 分页 / KPI / 图表 / 范围）、本地持久化 `pkLoad` / `pkSave`、动作分派 `platAct` + `PLAT_DO`、履约交接 / 退货共享操作 `pkFul*`；`workspace.js` 公共工作台 + 非 live 占位 `outline()` + `content()` 页面分派；`api-docs-public.js` 公共页接口文档 |
| 平台业务 | `js/platforms/<key>/` | 各自的数据与派生（`data.js`）、页面渲染、写动作、接口文档（`api-docs.js`）；Shopee / Ozon 含独立业务模块文件，四个描述符平台为 `platform.js` + `data.js` + `pages.js` + `api-docs.js` |
| 样式 | `css/` | `style.css` 全局与 Shopee 公共组件；`studio.css` / `orders.css` / `affiliate.css` Shopee 专属模块样式；`ozon.css` Ozon 组件；`platform.css` 描述符平台共享组件 |

### 2.4 加载顺序与依赖关系

`index.html` 严格按以下顺序加载（后者可调用前者的全局函数）：

1. `js/core/icons.js`
2. `js/shared/platform-kit.js`（定义 `pk*`、`PLAT_DO` 容器、`platAct`）
3. 四个描述符平台的 `platform.js`（注册 `window.TENGO_PLAT.<key>`）
4. `js/core/navigation.js`（读取平台描述符生成路由）
5. `js/platforms/shopee/data.js` → `dashboard.js` → `operations.js`
6. `js/shared/workspace.js`
7. Shopee 其余业务模块（marketing / ads / overview-bi / business / automation / finance / studio-art / studio / orders / order-desk / affiliate）
8. `js/core/api-docs.js`（注册表）→ `js/shared/api-docs-public.js` → `js/platforms/shopee/api-docs.js`
9. Ozon 全部模块（data / ui / dashboard / products / publish / templates / orders / supplies / marketing / automation / ads / finance / service）→ `ozon/api-docs.js`
10. 四个描述符平台各自的 `data.js` → `pages.js` → `api-docs.js`
11. `js/core/app.js`（路由、渲染、事件、权限）

约束：接口文档条目必须位于 `js/core/api-docs.js` 之后；所有平台的 `data.js` 必须在对应 `pages.js` 之前；`app.js` 永远最后加载。禁止 `import/export` 与 `type="module"`（file:// 下会 CORS 失败）。

### 2.5 路由机制

```mermaid
flowchart LR
    A[navigation.js groups/details] --> R[routes 168 条]
    B[ozonNav] --> R
    C[TENGO_PLAT 描述符 nav] --> R
    D[common 公共菜单] --> R
    R --> E[app.js route / render]
    E --> F{platform}
    F -- shopee --> G[shopee 页面函数]
    F -- ozon --> H[ozonPage 分派]
    F -- 描述符平台 --> I[pkPage 分派到 pages.js]
    F -- public --> J[workspace content 分派]
```

- **Shopee**：路由 id 为 `分组/页面`（如 `商品管理/采集箱`）或单页 `分组`（如 `广告投放`）；经营明细为 `经营中心/xxx`。
- **Ozon**：路由 id 为 `ozon/分组/页面`（如 `ozon/商品管理/在线商品`），由 `ozonNav` 声明。
- **TikTok Shop / TEMU / SHEIN / 美客多**：路由 id 为 `<key>/分组/页面`，由各自 `platform.js` 的 `nav` 描述符声明（TikTok Shop 已升级为独立多文件架构，页面仍复用 `pkPage` 分派与 `pk*` 组件）。
- **公共**：路由 id 为 `公共/页面`（素材入口沿用 `公共/素材库`，页内三 tab：素材库 / 素材创作 / 作品库）。
- **旧链接兼容**：`legacyRoutes` 将历史路由 id 映射到新 id；`legacyTabs` / `legacyOzonTabs` 指定落页后的页内 tab。
- **顶部范围条**：Shopee 取 `scoped()`，Ozon 取 `ozonShops()`，描述符平台取各自描述符 `shops()`，平台店铺页取 `platformShops()`；公共页隐藏。切换平台时按 `state.platTabs` / `platActive` / `platLast` / `pubLast` 记忆上次路由。

### 2.6 事件分发

所有交互通过 `document` 事件委托，按 `data-act` 前缀路由到对应处理器：

| 前缀 / 属性 | 入口 | 说明 |
| --- | --- | --- |
| `data-act="oz*"` | `pkDispatch` → `ozonAct`（`js/platforms/ozon/ui.js`） | Ozon 读写动作；写动作再进 `ozonAct` 内部命令分派 |
| `data-act="pf*"` | `pkDispatch` → `platAct`（`platform-kit.js`） | 描述符平台共享动作：`pfPg` / `pfTab` / `pfSub` / `pfFilter` / `pfClear` / `pfSort` / `pfPickAll` / `pfDetail` 为只读；写操作统一 `pfDo` + `data-p` + `data-k` 调 `PLAT_DO[平台][命令]` |
| 其余 `data-act` | `action()`（Shopee 模块，如 `business.js` 的 `action()`） | Shopee 与公共工作台动作；Shopee 动作在 `business.js` 中集中分派 |
| `data-op` 等 | 各模块按钮 | 由 `RO_OPS` / `RO_AMS` / `ORD_RO` 等白名单与拦截规则约束 |

### 2.7 数据隔离

- **存储隔离**：每个平台一个独立 `localStorage` 键（见 §1.4），改动一个平台的数据不影响其他平台；公共工作台跨平台档案（平台店铺、选品、素材、工作空间）存放在 Shopee `db` / `db.shopReg` 中，与 Shopee 业务数据分开管理。
- **运行时隔离**：每个描述符平台的列表状态（分页 / 搜索 / 筛选 / 页签 / 勾选 / 排序）挂在 `state.pf[平台 key]`，互不影响；Ozon 使用自己的 `state.oz*` 前缀。
- **代码隔离**：平台目录不互相引用；共享逻辑只在 `js/core` 与 `js/shared`。
- **待授权店铺**：所有平台统一约定待授权店不进入各自 `scoped()` / 范围统计，只在公共「平台店铺」展示并可模拟授权。

### 2.8 角色与权限

| 角色 | 权限范围 |
| --- | --- |
| 管理员（u1） | 全部操作，包括删除、授权 / 断开、财务核销、同意 / 驳回、重置演示数据 |
| 运营（u2） | 日常写操作；禁止删除 / 移除、店铺授权、财务核销、审批同意 / 驳回、重置演示数据等 |
| 只读（u3） | 仅查看、筛选、翻页、排序、导出、打开详情与弹窗、查看接口文档 |

实现：`js/core/app.js` 在 capture 阶段监听点击 → `roleOf()` 判断角色 → 只读走白名单 `RO_ACTS` / `RO_OPS` / `RO_AMS` / `ORD_RO`（`OZON_RO_ACTS`、`PLAT_RO_ACTS` 加载时并入 `RO_ACTS`）；写操作按文案关键词 `MUT_TEXT`、`OPS_MUT` / `OPS_MUT_TXT`、`d.auth`、`wsReset` 等拦截；Shopee 权限矩阵 `ROLE_MATRIX` 在 `js/shared/workspace.js`。

---

## 3. 多平台业务架构

### 3.1 六平台业务维度对比

| 业务维度 | Shopee | Ozon | TikTok Shop | TEMU | SHEIN | 美客多 |
| --- | --- | --- | --- | --- | --- | --- |
| 经营重点 | 多站点运营 | 商品与仓储 | 内容电商 | 托管供货 | 款式与供应链 | 本地化经营 |
| 商品模型 | 全球商品（父）+ 店铺商品（子） | 商品卡 + `offer_id`（店内唯一） | 商品 + SKU | 提报 → 报价 → 核价 → 上架 | SPU / SKC / SKU，供款选款 | 刊登 + 变体 |
| 履约重点 | 订单与包裹（可拆包） | 货件与仓型（FBO/FBS/rFBS/FBP） | 卖家自发 / 平台物流 | 托管责任（平台仓入库） | 备货与交付 | Mercado Envíos（4 种物流类型） |
| 差异化能力 | CNSC、SIP、AMS 联盟、内容运营 | Seller + Performance API、AI 自动化、补货计划 | 短视频 / 直播 / 达人联盟 | 核价与备货单 | 选款与上新计划、调价 | 卖家信誉、客户运营 |
| 不包含的模块 | — | 联盟 / 内容 | 仓储供货 | 广告 / 联盟 / 内容 / 店铺营销 | 广告 / 联盟 / 内容 | 内容运营 |

### 3.2 各平台经营模式摘要

- **Shopee**：多站点跨境 + 本土店；已升级 CNSC 店铺走全球商品链路（merchant + shop 双令牌），未升级 / 本土 / SIP 走店铺级 `product.*`；已实现 9 个业务分组 + 经营明细（经营分析 / 店铺对比 / 经营诊断 / 待办中心）+ AI 自动化。完整流程与 API 见 [docs/platforms/shopee.md](docs/platforms/shopee.md)。
- **Ozon**：一店一 Client-Id，Seller API 与 Performance API 分列；4 种仓型决定库存读写权限；无全球商品层，商品卡操作用 `店铺|offer_id`；规格矩阵从类目特征生成，启用组合按货号分批导入（每批至多 100 个），新品在采集箱新建或认领，单条和批量操作按草稿状态、任务回执及仓型判断。采集箱与发布记录共用原任务查询和失败货号重试，按店铺和成功货号进入在线商品。单规格直接预览，多规格默认共用新卡，可加入已有型号或分开展示。确认发布并全部导入成功后，Demo 自动跟进目标商品卡的审核与分组，异常项在发布记录处理。从独立商品追加变体时保留来源货号，目标型号与已核验分组分开，买家端展示差异由商家人工记录，合并、拆分、编辑和恢复经本地任务跟踪。管理变体以货号列表为主，二维矩阵可定位具体货号。批量选择与外层列表隔离，追加规格先生成采集箱草稿。默认展示项仅影响 Tengo，拆分保留每项规格、价格与库存；商品资料支持按商品卡分组 / 按 SKU 平铺切换；营销为平台活动 / 我的促销 / 促销码 / 折扣申请 / 批量策略；订货与仓储含 FBO/FBP 供货单与补货计划；AI 自动化有 19 类触发源与 13 个引擎动作。详见 [docs/platforms/ozon.md](docs/platforms/ozon.md)。
- **TikTok Shop**：内容电商，10 个一级模块：经营概览（看板 / 经营分析 / 商品分析 / 内容与达人分析 / 经营诊断）、AI 自动化、商品管理（采集箱 / 在线商品 / 发布记录 / 模板管理）、内容运营（短视频 / 直播 / 发布记录 / 内容日历 / 素材库 / 内容分析）、达人联盟（达人广场 / 合作邀约 / 样品管理 / 佣金计划 / 达人结算）、营销活动（平台活动 / 店铺促销 / 优惠券）、广告投放（7 页签：广告概览 / 广告计划 / 广告组 / 广告素材 / 广告规则 / 效果报表 / 账户与同步）、订单与履约（订单总览 / 订单管理 / 批量发货 / 物流追踪 / 退货售后）、客户运营（评价管理 / 买家问答 / 买家聊天）、财务对账（财务概览 / 结算单 / 交易明细 / 对账中心 / 利润分析）；订单记录渠道来源与物流责任，履约复用 `pkFul*` 公共交接 / 退货策略。详见 [docs/platforms/tiktok.md](docs/platforms/tiktok.md)。
- **TEMU**：托管供货，全托管走选品提报 → 报价 → 核价 → 备货单 → 入库 → 结算；半托管走上架商品 → 订单发货；无广告 / 联盟 / 内容。详见 [docs/platforms/temu.md](docs/platforms/temu.md)。
- **SHEIN**：托管供货，核心为供款提报 → 买手选款 → 上新计划 → 备货 → 结算；另有活动报名与调价；无广告 / 联盟 / 内容。详见 [docs/platforms/shein.md](docs/platforms/shein.md)。
- **美客多**：多店本地化运营（MX / BR / CL），卖家信誉由投诉率 / 延迟发货率 / 取消率决定；客户运营（问答 / 评价 / 会话）是一级模块；履约按 `logisticType` 区分。详见 [docs/platforms/mercado.md](docs/platforms/mercado.md)。

### 3.3 实现状态标注

| 平台 | 已实现（Demo 可交互） | 模拟 | 待开发（真实接入时） |
| --- | --- | --- | --- |
| Shopee | 全部 9 个业务分组 + AI 自动化 + 公共工作台 | 发布异步结算、授权 OAuth、广告 / 订单 / 财务查询与写入 | 真实 OAuth 与 API 调用、异步任务队列、服务端持久化 |
| Ozon | 9 个业务分组 + AI 自动化 | 审核轮询、发布耗时、汇率与利润测算、部分仓型写入限制 | Seller / Performance 真实接口对接、FBP 库存写入权限核对 |
| TikTok Shop | 10 个一级模块 38 页业务视图与写动作 | 全部数据与动作（本地 `pkLoad` / `PLAT_DO`） | 按 Partner API 核对接口名、授权范围与字段后接入 |
| TEMU | 6 个模块 19 页 | 全部数据与动作 | 按 TEMU 开放平台核对接口与字段后接入 |
| SHEIN | 7 个模块 19 页 | 全部数据与动作 | 按 SHEIN 开放平台核对接口与字段后接入 |
| 美客多 | 7 个模块 21 页 | 全部数据与动作 | 按 Mercado Libre API 核对接口与字段后接入 |

---

## 4. 核心业务流程

每个流程按统一说明项描述：**业务目标 / 前置条件 / 操作流程 / 数据变化 / 状态流转 / 异常处理 / 平台差异 / API 边界**。详细页面级接口见各平台文档。

### 4.1 店铺接入与数据同步

- **业务目标**：把商家的平台店铺纳入 Tengo，获得可运营的数据范围。
- **前置条件**：管理员角色；平台侧完成授权（Demo 为模拟授权）。
- **操作流程**：公共工作台 → 平台店铺 → 店铺档案 / 授权管理；Shopee 走 3 步 OAuth 向导（生成授权链接 → 卖家确认回跳 code → 换取令牌），TikTok / TEMU / SHEIN / 美客多 / Ozon 按平台授权模型管理（店铺级 / Client-Id 级）。
- **数据变化**：Shopee 联动 `db.disabled`，范围函数 `scoped()` 实时变化；其他平台写各自数据副本的授权状态或禁用列表；新增 / 授权写入 `db.shopReg`。
- **状态流转**：待授权 → 已授权 ⇄ 已断开；Shopee 待授权店不可发布 / 不可投放 / 不可报名。
- **异常处理**：授权失败、令牌到期在授权管理行展示；单店授权 / 撤销互不影响。
- **平台差异**：Shopee 按 merchant 分组（merchant 与 shop 双令牌）；TikTok / TEMU / SHEIN / 美客多为店铺级；Ozon 一店一 Client-Id 且 Seller / Performance 分列。
- **API 边界**：Shopee OAuth 流程按官方口径建模；其余平台授权流程为 Demo 模拟，接口待核对。

### 4.2 选品与货源采集

- **业务目标**：从公共选品（AI 选品市场 / 全球概览 / 选品商城）沉淀货源到素材库，作为各平台上货的起点。
- **操作流程**：公共 → 选品市场 / 全球概览 / 选品商城 → 查看货源（平台、供应商、MOQ、阶梯价）→ 收集到素材库 / 认领。
- **数据变化**：货源数据（选品商城 36 款样本）与素材库 `db` 素材；不直接影响平台业务数据。
- **异常处理**：无货源 / 未认领时给出空状态。
- **平台差异**：认领后按目标平台生成各自的草稿模型（Shopee 全球商品 / 普通商品草稿；Ozon 单店草稿；描述符平台商品草稿）。
- **API 边界**：Tengo 自研（货源为本地样本）。

### 4.3 商品认领与刊登

- **业务目标**：把货源变成平台上可售商品。
- **前置条件**：店铺已授权；商品必填信息（类目、属性、规格、价格、库存、图片、物流）完整。
- **操作流程**：认领生成草稿 → 采集箱编辑 → 预检 → 选择目标店铺发布 → 在线商品维护。
- **数据变化**：草稿 → 发布任务 → 店铺商品 / 商品卡；Shopee 多一层全球商品。
- **状态流转**：编辑中 → 待发布 → 发布中 → 部分成功 / 发布失败 / 已发布（Shopee）；Ozon 发布成功后由商品卡审核态决定（审核中 → 已上架 / 被拒 / 归档）。
- **异常处理**：预检未通过不允许发布；发布失败保留原因与错误码；部分成功逐 SKU / 逐店重试；超时或未知先查询结果，不重发已成功对象。
- **平台差异**：Shopee 两步发布（`add_global_item` → `create_publish_task` 单店一次）且同 merchant 同站点限 1 店；Ozon 一店一草稿；描述符平台按各自商品模型（如美客多刊登变体、TEMU / SHEIN 供货商品）。
- **API 边界**：Shopee / Ozon 为官方接口口径建模；其余平台接口待核对；预检、模板、批量拆任务为 Tengo 自研。

### 4.4 商品审核与发布失败处理

- **业务目标**：让失败或待审核的商品闭环到可售状态。
- **操作流程**：发布记录按状态筛选 → 查看失败原因与修复指引 → 去编辑补齐信息 / 重新查询结果 / 重新提交审核 / 仅重发确认失败项。
- **状态流转**：处理中 / 待核实 → 成功 / 失败；审核中 → 已上架 / 被拒 / 归档（Ozon 商品卡）；发布失败 → 预检通过 → 重新发布。
- **异常处理**：待核实（`RESULT_UNKNOWN`）只能先查询；失败任务重发前必须预检 0 错；已成功变体 / 店铺锁定不重发。
- **平台差异**：Shopee 按店铺拆发布任务；Ozon 按任务 / SKU 拆，审核态读取商品卡；描述符平台在发布记录页内维护状态与重试。
- **API 边界**：Shopee `get_publish_task_result`；Ozon `/v1/product/import/info`、`/v3/product/info/list`；审核查询 / 被拒原因接口待核对。

### 4.5 价格与库存管理

- **业务目标**：在正确的位置维护售价、划线价、最低价与分仓库存。
- **操作流程**：在线商品 → 商品资料 / 价格 / 库存视图 → 编辑、改价、改库存；模板管理提供定价 / 物流模板并被「按模板创建商品」引用。
- **数据变化**：商品价格与分仓库存、调价记录；库存合计 = Σ 分仓库存（+ 平台仓只读库存）。
- **异常处理**：售价 > 0、划线价 ≥ 售价、售价 ≥ 最低价；库存为非负整数；只读仓位置灰并说明原因。
- **平台差异**：Shopee 全球商品统一库存（MTSKU 改库存，MPSKU 只读），3PF / PFF-3PF 分卖家仓与官方仓；Ozon FBO / FBP 只读、FBS / rFBS 可改；其他平台按各自库存视图维护。
- **API 边界**：Shopee `global_product.update_price` / `update_stock`、`product.update_price` / `update_stock`；Ozon `/v1/product/import/prices`、库存接口；其余待核对。

### 4.6 营销活动

- **业务目标**：报名平台活动、创建店铺促销 / 优惠券，并通过策略批量执行。
- **操作流程**：营销总览 → 平台活动（报名 / 退出 / 折扣申请 / 批量策略）→ 店铺营销（Shopee 9 工具）或我的促销（Ozon 5 机制 + 3 步向导）→ 促销码。
- **数据变化**：活动报名记录、促销 / 优惠券、策略与轮次记录；校验活动价不低于成本 + 最低毛利 / 促销最低价。
- **状态流转**：活动 进行中 / 即将开始 / 已结束；促销 进行中 / 待开始 / 已暂停 / 已结束 / 已归档；折扣申请 待处理 / 已同意 / 已拒绝 / 已过期。
- **异常处理**：低于底价、库存超出区间、商品未上架等逐 SKU 跳过并写原因。
- **平台差异**：Shopee 平台活动 + 9 种店铺营销工具；Ozon 平台活动 + 我的促销 + 促销码聚合 + 批量策略；TikTok Shop 平台活动 / 店铺促销 / 优惠券；美客多平台活动 / 卖家促销 / 优惠券；TEMU / SHEIN 仅活动报名（SHEIN 另有调价）。
- **API 边界**：Shopee `v2.offer.accept_offer` 与店铺工具 `v2.*`；Ozon `/v1/actions*`、`/v1/seller-actions/*`；其余平台待核对；批量策略为 Tengo 自研。

### 4.7 广告投放

- **业务目标**：管理广告活动 / 推广计划，按策略试算并自动调整预算、ROAS、暂停 / 恢复。
- **操作流程**：广告总览 → 活动列表（筛选 / 新建 / 调整 / 暂停）→ 策略（试算 / 保存 / 手动执行 / 自动运行 / 记录）。
- **数据变化**：广告活动（预算、出价 / ROAS 目标、状态）、策略、执行记录、账户流水。
- **异常处理**：需关注的广告活动（低回报 / 无成交 / 预算用尽 / 商品不可售 / 已结束等）标出原因；自动策略与 AI 自动化当日互斥。
- **平台差异**：Shopee `v2.ads.*` 9 种广告类型；Ozon 20 CPC + 3 CPO 与 Performance API；TikTok Shop / 美客多有广告模块；TEMU / SHEIN 无广告。
- **API 边界**：Shopee / Ozon 按广告 API 建模；充值、广告开关写入等卖家中心能力明确标注无 Open API。

### 4.8 内容与达人运营

- **业务目标**：通过短视频 / 直播 / 达人联盟获取流量与成交（TikTok Shop 为核心，Shopee 为内容运营，Ozon / 美客多侧重评价与问答）。
- **操作流程**：内容日历排期 → 素材库 / 素材创作 → 短视频 / 直播 → 数据分析；TikTok Shop / Shopee 维护达人广场、邀约、样品、佣金计划。
- **数据变化**：内容排期、素材、视频 / 直播记录、达人合作记录、佣金与结算。
- **状态流转**：视频 审核中 / 已发布 / 发布失败；直播 直播中 / 预告 / 已结束；邀约 / 样品 待处理 → 已寄出 / 已完成。
- **平台差异**：Shopee 内容账号归属已授权店铺；TikTok Shop 达人联盟是一级模块；Ozon 客户运营为评价 / 问答 / 聊天；美客多为问答 / 评价 / 会话。
- **API 边界**：Shopee `v2.livestream.*` / `v2.media.*` / `v2.video.*`；TikTok 内容与联盟接口按平台文档逐项区分已核验能力和待核对权限；本地素材与排期为 Tengo 自研。

### 4.9 订单与履约

- **业务目标**：从订单到发货交接、物流追踪的完整履约。
- **操作流程**：订单总览 → 订单列表（筛选 / 勾选 / 导出）→ 详情 → 发货交接（按店铺 × 下一步动作批量）→ 退货管理。
- **数据变化**：订单状态、发货交接记录、物流单号、退货单状态。
- **状态流转**：待付款 / 待发货 / 运输中 / 已完成 / 已取消；Shopee 支持出货前取消与按件拆包（拆分前后商品总量一致，拆分后包裹独立履约）；Ozon 退货仅 rFBS 待决策可接受 / 拒绝。
- **异常处理**：批量交接逐件跳过不满足项并列出原因；取消仅在允许状态下可执行；超时物流显示预警。
- **平台差异**：Shopee 订单与包裹一对多；Ozon 按履约模式（FBO/FBS/rFBS）与货件 / 交接 / 退货；TikTok Shop 按 `shippingType` 判定物流责任；TEMU / SHEIN / 美客多复用 `pkFul*` 共享交接与退货策略。
- **API 边界**：Shopee `v2.order.*` / `v2.logistics.*` / `v2.returns.*`；Ozon `/v3/posting/fbs/*` 等；其余平台接口待核对。

### 4.10 退货退款与争议

- **业务目标**：处理平台退货单、退款与争议，减少资损。
- **操作流程**：售后 / 退货管理列表 → 查看退货原因与可执行动作 → 接受 / 拒绝 / 提议 / 争议（按平台能力）。
- **状态流转**：待处理 / 待决策 → 已接受 / 已拒绝 / 已退款 / 已完成；Ozon 已接受 → 等待寄回。
- **异常处理**：拒绝需填写原因；超出决策时限提醒；退货待决策数量进入经营看板「值得关注」与 AI 自动化触发源。
- **平台差异**：Shopee 走 `get_return_list` / `confirm` / `offer` / `dispute` / `v2.returns.accept_offer`；Ozon 仅 rFBS 待决策可操作；其他平台在各自退货列表处理。
- **API 边界**：官方退货接口口径（Shopee 较完整，其余待核对）。

### 4.11 仓储与补货

- **业务目标**：管理仓库与供货单，按安全库存生成补货建议（Ozon 为完整实现，其余平台在备货与库存模块维护备货单 / 库存 / 仓库）。
- **操作流程**：仓库与配送 → FBO / FBP 供货单（草稿 → 预约时间窗 → 已预约 → 运输中 → 已交接 / 已取消）→ 补货计划（按可售天数与 `lead + safe` 计算建议补货量）。
- **数据变化**：仓库档案、供货单 `lines`、在途数量、库存；补货建议 = ⌈日均 ×（lead + safe）− 库存 − 在途⌉。
- **异常处理**：FBO / FBP 计划数量不直接转可售；重复补货被拦截；供货单取消后释放回补货建议。
- **平台差异**：Ozon 有完整仓型与供货单；TEMU / SHEIN 为托管备货单与平台仓 / 商家仓；Shopee 为多仓库存（全球商品分仓）。
- **API 边界**：Ozon 供货单 / 仓库接口按 Seller API 口径；补货计划为 Tengo 自研。

### 4.12 财务结算与利润

- **业务目标**：核对平台结算与回款，核算利润。
- **操作流程**：财务概览 → 收入 / 应计明细 → 结算与提现（结算单 / 余额 / 回单）→ 对账中心（核销 / 撤销，仅管理员）→ 利润分析。
- **数据变化**：结算单、回单、提现流水、应计差异、核销记录；利润 = 净额 − 广告花费 − 采购成本（+ 已核销差异，Ozon）。
- **异常处理**：账期差异高亮；回单金额不一致提示更正；核销只写本机记录，不改平台账单。
- **平台差异**：Shopee `v2.payment.*`（跨境拨款单 / 本土钱包流水）；Ozon 应计净额 − 六类费用、结算单 × 账期；托管平台侧重结算单与备货结算；美客多侧重结算与对账。
- **API 边界**：Shopee / Ozon 按官方财务接口建模；核销与利润测算为 Tengo 自研。

### 4.13 AI 自动化

- **业务目标**：把重复运营动作（止损、补货、调预算、重发、报名、提醒）编排为可审核、可回滚的规则。
- **前置条件**：已有对应模块的基础动作能力（自动化依赖基础功能）。
- **操作流程**：概览 → 规则向导（触发源 → 条件 / 护栏 → 原子动作编排 → 模式与确认）→ 执行中心 / 待人工确认 / 提醒中心 / 动作库。
- **数据变化**：规则、执行记录、待确认动作、提醒；执行成功后修改对应业务对象并留快照以便撤销。
- **状态流转**：命中 → 待执行 / 待确认 / 仅提醒 → 已执行 / 已驳回；已执行可撤销（按动作能力）。
- **异常处理**：动作与命中对象不匹配按护栏跳过并写原因；写动作不可全自动；与广告自动策略当日互斥。
- **平台差异**：Shopee 与 Ozon 已实现本地规则引擎（Ozon 支持 19 类触发源与 13 个引擎动作、每日巡检、提醒中心）；描述符平台暂未实现 AI 自动化。
- **API 边界**：规则引擎为 Tengo 自研，不连接真实平台调度；动作映射到各模块已有接口或本地逻辑。

---

## 5. 核心数据模型

### 5.1 通用业务对象关系

```mermaid
flowchart LR
    A[企业主体] --> B[平台商家账号 / Client-Id]
    B --> C[店铺]
    C --> D[商品 / 刊登 / 商品卡]
    D --> E[SKU / 变体]
    E --> F[分仓库存 / 平台仓库存]
    C --> G[订单]
    G --> H[履约单元 / 包裹 / 货件]
    G --> I[售后 / 退货单]
    G --> J[财务流水 / 应计明细]
    J --> K[结算单]
    K --> L[银行回款 / 提现]
    C --> M[营销活动 / 促销 / 优惠券]
    C --> N[广告活动 / 策略]
    C --> O[内容 / 达人合作]
    B --> P[AI 自动化规则]
    P --> Q[执行记录 / 待确认]
```

### 5.2 各平台概念映射

| 通用概念 | Shopee | Ozon | TikTok Shop | TEMU | SHEIN | 美客多 |
| --- | --- | --- | --- | --- | --- | --- |
| 商家账号 | merchant / shop 双令牌 | 一店一 Client-Id（Seller + Performance） | 店铺授权令牌 | 店铺授权 | 店铺授权 | 店铺 OAuth 令牌 |
| 店铺 | `stores`（11 家，10 授权） | `ozShops`（4 家） | `ttShops`（5 家） | `tmShops`（5 家） | `shShops`（5 家） | `mlShops`（5 家） |
| 商品父层 | 全球商品（merchant 级） | 无（商品卡直接归属店铺） | 无 | 选品提报 / 报价单 | 供款（SPU/SKC） | 刊登 |
| 店铺商品 | 店铺商品 `item_id` | 商品卡 `offer_id` | 商品 | 上架商品 | 在线商品 | 刊登变体 |
| 库存 | 分仓 `locStocks` + `shopeeStock` | 分仓（FBO/FBS/rFBS/FBP） | 商品库存 | 备货单 / 仓库库存 | 备货单 / 仓库库存 | 商品库存 |
| 发布 | 全球商品 + 发布任务 PT | 发布任务 PB- | 发布记录 | 发布记录 | 发布记录 | 发布任务 MLT- |
| 订单 / 履约 | 订单 → 包裹（可拆包） | 订单 / 货件 / 交接 / 退货 | 订单（渠道 + 物流责任） | 订单 / 发货 / 退货 | 订单 / 发货 / 退货 | 订单 / 发货 / 退货（Mercado Envíos） |
| 财务 | 结算 / 拨款 / 钱包 | 应计 / 结算单 / 回单 / 核销 | 结算 / 对账 | 结算单 / 明细 | 结算 / 明细 | 结算 / 对账 |
| 差异化对象 | AMS 联盟、内容、诊断待办 | 补货计划、供货单、AI 自动化 | 短视频 / 直播 / 达人联盟 | 核价结果 | 选款结果、上新计划、调价 | 卖家信誉、问答 / 评价 / 会话 |

### 5.3 无法直接跨平台统一的关系

1. **店铺授权与令牌模型**：Shopee merchant / shop 双令牌、Ozon Client-Id + Seller/Performance 分离、其余平台店铺级授权，无法用同一张令牌表直接表达。
2. **商品父子层级**：Shopee 有全球商品父层，Ozon / 其他平台无；同一「商品」在不同平台对应不同对象。
3. **SKU 唯一性**：Ozon `offer_id` 店内唯一（需 `店铺|offer_id` 组合键）；Shopee `item_id` 店铺级、`global_item_id` merchant 级；托管平台按款 / SKU 编码体系。
4. **履约责任与单元**：Shopee 订单 → 多包裹（可拆包）；Ozon 按仓型；TikTok Shop 按卖家 / 平台物流；TEMU / SHEIN 托管入库；美客多按 `logisticType`。
5. **财务口径**：Shopee 跨境拨款单 vs 本土钱包；Ozon 应计净额 − 六类费用 − 核销差异；托管平台按账期结算单；利润公式中的费用项不可跨平台硬套。
6. **营销机制**：Shopee 9 种店铺工具；Ozon 5 种促销机制 + 平台促销码；TikTok / 美客多为活动 + 促销 + 券；TEMU / SHEIN 仅活动报名 + 调价。

因此，**跨平台只统一公共层概念**（企业主体、平台店铺档案、素材 / 选品、账号与权限），平台业务对象各自建模，不做跨平台数据强拼。

### 5.4 存储与旧缓存兼容

- 每个平台 `data.js` 负责：默认种子 → 读取 localStorage → 旧缓存兼容（补字段、按 id 合并种子、抬高序号）→ 保存；描述符平台统一使用 `pkLoad(key, defaults, fix)`，Ozon 使用 `ozLoad()` / `ozMigrateLegacy()`，Shopee 在 `data.js` 兼容块处理。
- 新增种子或字段时不得直接 bump 存储键（除非破坏性结构变更），保证旧缓存不清空也能正常工作。
- 所有写操作后调用各自 `save()` / `ozSave()` / `pkSave()`；本地存储空间不足时提示用户。

---

## 6. 平台模块与 API 对照

各平台完整的「模块 × 页面 × 核心文件 × 接口 / 自研逻辑 × 说明」维护在平台开发文档中，由页面内置接口文档（`api-docs.js`）同步整理：

| 平台 | 文档 | 一级模块 | 路由数 |
| --- | --- | --- | --- |
| Shopee | [docs/platforms/shopee.md](docs/platforms/shopee.md) | 经营概览（含经营明细 4 页）· AI 自动化 · 商品管理 · 活动营销 · 广告投放 · 联盟营销 · 内容运营 · 订单管理 · 财务管理 | 34 |
| Ozon | [docs/platforms/ozon.md](docs/platforms/ozon.md) | 经营概览 · AI 自动化 · 商品管理 · 营销活动 · 广告投放 · 客户运营 · 订单与履约 · 仓储与供货 · 财务对账 | 29 |
| TikTok Shop | [docs/platforms/tiktok.md](docs/platforms/tiktok.md) | 经营概览 · AI 自动化 · 商品管理 · 内容运营 · 达人联盟 · 营销活动 · 广告投放 · 订单与履约 · 客户运营 · 财务对账 | 38 |
| TEMU | [docs/platforms/temu.md](docs/platforms/temu.md) | 经营概览 · 选品与报价 · 商品管理 · 备货与库存 · 订单与履约 · 财务对账 | 19 |
| SHEIN | [docs/platforms/shein.md](docs/platforms/shein.md) | 经营概览 · 供款与上新 · 商品管理 · 备货与库存 · 营销活动 · 订单与履约 · 财务对账 | 19 |
| 美客多 | [docs/platforms/mercado.md](docs/platforms/mercado.md) | 经营概览（含卖家信誉）· 商品管理 · 营销活动 · 广告投放 · 客户运营 · 订单与履约 · 财务对账 | 21 |
| 公共工作台 | 本文 §7.4 与 `js/shared/api-docs-public.js` | 选品市场 · 全球概览 · 选品商城 · 素材 · 平台店铺 · 订单管理 · 工作空间 · 模型接入 | 8 |

**四类能力标注规则**：每页 `API` 弹窗与平台文档中，官方 API 写接口名与授权级别；待核验写「待核对」；Tengo 自研写本地逻辑；Demo 模拟写「本地模拟，不发起真实请求」。**不要把演示能力当作平台已开放接口**。

公共工作台要点：

- **选品与采集**：选品市场（AI 对话式选品）、全球概览（站点 / 类目机会）、选品商城（货源样本）、素材（素材库 / 素材创作 / 作品库三 tab）。
- **平台店铺**：跨平台店铺档案 240 家（Temu 200 / TikTok Shop 25 / Shopee 11 / Ozon 4）；档案与授权管理两视图；授权模型按平台差异建模（Shopee 3 步 OAuth、Ozon Client-Id、TikTok / Temu 店铺级行表）；新增 / 编辑 / 模拟授权写入 `db.shopReg`。
- **工作空间**：成员与角色、权限矩阵 `ROLE_MATRIX`、演示数据重置。
- **模型接入**：模型供应商与令牌配置（本地演示）。
- **公共订单管理**：六平台订单分流入口，保留 Shopee 订单表与各平台订单页跳转。

---

## 7. 技术架构与代码复用

### 7.1 分层职责

| 代码层 | 目录 | 职责 | 不应包含 |
| --- | --- | --- | --- |
| 基础设施层 | `js/core/` | 路由表、平台定义、渲染、侧栏、事件委托、通用弹窗、权限拦截、接口文档注册表与弹窗 | 任何平台业务口径、平台数据种子 |
| 共享能力层 | `js/shared/` | 公共工作台、platform-kit 共享组件与动作分派、公共接口文档、履约交接 / 退货共享策略 | 单一平台专属字段 / 业务流程 |
| 平台业务层 | `js/platforms/<key>/` | 平台数据种子与派生、页面渲染、写动作、接口文档 | 直接引用其他平台模块函数 |
| 样式层 | `css/` | 公共设计规范、Shopee 模块样式、Ozon 组件、描述符平台共享样式 | 平台无关的临时样式堆积 |
| 文档层 | `docs/platforms/` | 平台经营模式、流程、模块 × API 对照 | 迭代过程记录（写 CHANGELOG） |

### 7.2 文件登记表

> 新增、移动或删除 `css/`、`js/` 下的文件必须同步更新本表、`index.html`（含版本号）与 [AGENTS.md](AGENTS.md) 目录规则。**本表是唯一完整登记处。**

| 文件 | 职责 |
| --- | --- |
| `css/affiliate.css` | Shopee 联盟营销模块样式 |
| `css/orders.css` | Shopee 订单管理模块样式 |
| `css/ozon.css` | Ozon 平台组件与 BI 视觉（标签 / 进度条 / 提示条 / 柱图 / KPI） |
| `css/platform.css` | 描述符平台共享样式（`pk*` 组件） |
| `css/studio.css` | Shopee 内容运营模块样式 |
| `css/style.css` | 全局样式与公共组件（Shopee 基础组件、弹窗、表格、筛选条） |
| `js/core/api-docs.js` | 接口文档注册表 `API_DOCS`、`API` 按钮与弹窗、占位平台通用说明 |
| `js/core/app.js` | 路由渲染、侧栏、平台标签条、事件委托、通用弹窗、角色权限拦截 |
| `js/core/icons.js` | Lucide 线性图标 |
| `js/core/navigation.js` | 菜单分组、平台定义、路由表（168 条）与旧链接映射 |
| `js/platforms/mercado/api-docs.js` | 美客多 页面接口文档条目 |
| `js/platforms/mercado/data.js` | 美客多 种子数据与派生、`pkLoad` 旧缓存兼容 |
| `js/platforms/mercado/pages.js` | 美客多 页面分派 `<key>Page` 与写动作 `PLAT_DO.mercado` |
| `js/platforms/mercado/platform.js` | 美客多 平台描述符 `window.TENGO_PLAT.mercado`（nav / shops / page / detail） |
| `js/platforms/ozon/ads.js` | Ozon 广告投放（总览 / 广告活动 / 广告策略） |
| `js/platforms/ozon/api-docs.js` | Ozon 页面接口文档条目 |
| `js/platforms/ozon/automation.js` | Ozon AI 自动化（规则 / 执行中心 / 待确认 / 提醒 / 动作库） |
| `js/platforms/ozon/dashboard.js` | Ozon 经营概览 / 经营分析 / 商品分析 / 流量分析 |
| `js/platforms/ozon/data.js` | Ozon 种子与派生（`ozDaily` / `ozKpis` / 旧缓存迁移） |
| `js/platforms/ozon/finance.js` | Ozon 财务对账五页（概览 / 应计 / 结算提现 / 对账 / 利润） |
| `js/platforms/ozon/marketing.js` | Ozon 营销总览 / 平台活动 / 我的促销 / 促销码 / 批量策略 |
| `js/platforms/ozon/orders.js` | Ozon 履约总览 / 货件列表 / 发货交接 / 退货管理 |
| `js/platforms/ozon/products.js` | Ozon 采集箱 / 在线商品（商品卡三视图与弹窗） |
| `js/platforms/ozon/publish.js` | Ozon 发布记录（任务详情 / 查询 / 重发 / 批量） |
| `js/platforms/ozon/service.js` | Ozon 客户运营（评价 / 问答 / 聊天） |
| `js/platforms/ozon/supplies.js` | Ozon 仓库与配送 / FBO·FBP 供货单 / 补货计划 |
| `js/platforms/ozon/templates.js` | Ozon 模板管理（商品 / 尺码表 / 物流 / 定价模板） |
| `js/platforms/ozon/ui.js` | Ozon 页面分派 `ozonPage`、动作 `ozonAct`、公共组件 `oz*` |
| `js/platforms/shein/api-docs.js` | SHEIN 页面接口文档条目 |
| `js/platforms/shein/data.js` | SHEIN 种子数据与派生、`pkLoad` 旧缓存兼容 |
| `js/platforms/shein/pages.js` | SHEIN 页面分派 `<key>Page` 与写动作 `PLAT_DO.shein` |
| `js/platforms/shein/platform.js` | SHEIN 平台描述符 `window.TENGO_PLAT.shein`（nav / shops / page / detail） |
| `js/platforms/shopee/ads.js` | Shopee 广告投放 |
| `js/platforms/shopee/affiliate.js` | Shopee 联盟营销（AMS） |
| `js/platforms/shopee/api-docs.js` | Shopee 页面接口文档条目 |
| `js/platforms/shopee/automation.js` | Shopee AI 自动化 |
| `js/platforms/shopee/business.js` | Shopee 商品管理（采集箱 / 在线商品 / 发布记录 / 模板）与发布链路、公共动作 `action()` |
| `js/platforms/shopee/dashboard.js` | Shopee 经营看板（BI 主看板：结论条 / KPI 主卡 + 辅卡分组 / 趋势大图 / 店铺经营矩阵 / 各店走势小倍数 / 站点摘要 / 漏斗 / 费用环形 / 告警 / 排行）+ `sp*` 公共组件（spInsight / spStat / spBar / spBizTbl / spSpark / spPareto / spPager） |
| `js/platforms/shopee/overview-bi.js` | Shopee 经营概览 BI 版分析页（商品分析 / 流量分析 / 营销分析，对齐 Ozon BI 结构、Shopee 紫色主题） |
| `js/platforms/shopee/data.js` | Shopee 种子数据、`db`、`scoped()`、`dayData()`、旧缓存兼容 |
| `js/platforms/shopee/finance.js` | Shopee 财务管理（结算 / 拨款 / 钱包 / 对账） |
| `js/platforms/shopee/marketing.js` | Shopee 营销总览 / 平台活动 / 店铺营销 / 批量策略 |
| `js/platforms/shopee/operations.js` | Shopee 经营中心（经营分析 销售 / 订单 / 利润 主题拆解、店铺对比、经营诊断、待办中心）+ 口径与数据函数（report / dayData 消费者、prodRows / prodIssues / diagnostics） |
| `js/platforms/shopee/order-desk.js` | Shopee 订单总览与发货交接操作 |
| `js/platforms/shopee/orders.js` | Shopee 订单管理（订单列表 / 详情 / 拆包 / 取消） |
| `js/platforms/shopee/studio-art.js` | Shopee 内容素材 |
| `js/platforms/shopee/studio.js` | Shopee 内容运营（短视频 / 直播 / 内容日历等） |
| `js/platforms/temu/api-docs.js` | TEMU 页面接口文档条目 |
| `js/platforms/temu/data.js` | TEMU 种子数据与派生、`pkLoad` 旧缓存兼容 |
| `js/platforms/temu/pages.js` | TEMU 页面分派 `<key>Page` 与写动作 `PLAT_DO.temu` |
| `js/platforms/temu/platform.js` | TEMU 平台描述符 `window.TENGO_PLAT.temu`（nav / shops / page / detail） |
| `js/platforms/tiktok/ads.js` | TikTok Shop 广告投放（7 页签：广告概览 / 广告计划 / 广告组 / 广告素材 / 广告规则 / 效果报表 / 账户与同步）与 `ad*` 写命令 |
| `js/platforms/tiktok/affiliate.js` | TikTok Shop 达人联盟（达人广场 / 合作邀约 / 样品管理 / 佣金计划 / 达人结算）。邀约限本店在售商品，模拟接受和样品申请分开，定向样品按 inviteId 回写进度。公开合作申请独立审核，签收后跟进内容履约。佣金计划仅参考报价，佣金按同店订单本地复核。命令包括 `creator*` / `invite*` / `sample*` / `plan*` / `cs*` 写命令 |
| `js/platforms/tiktok/api-docs.js` | TikTok Shop 38 条页面接口文档条目 |
| `js/platforms/tiktok/automation.js` | TikTok Shop AI 自动化（规则列表 / 执行记录 / 模板规则，规则弹窗与执行引擎 `ai*` 命令） |
| `js/platforms/tiktok/content.js` | TikTok Shop 内容运营（短视频 / 直播 / 发布记录 / 内容日历 / 素材库 / 内容分析）与 `video*` / `live*` / `schedule*` / `asset*` / `cmReply` 写命令。同店素材与在售商品绑定，视频排期通过 `videoId` 关联草稿，手动提交后由任务查询回写。直播预告通过 `liveId` 关联排期和同店选品。独立提醒可手动完成。内容趋势按顶部时间与下单日统计有效渠道订单，累计表现取 `ttOvContent`。卖家分析和创作者发布权限分离，发布、回复、直播控制仅模拟 |
| `js/platforms/tiktok/dashboard.js` | TikTok Shop 经营概览（BI 主看板：经营信号条 / 核心 KPI 环比 + 迷你趋势 / 内容与成交、广告、履约、盈利四组小卡 / 可切换指标趋势（本期 vs 上期）/ 渠道环图与内容带货效率 / 店铺对比矩阵 / 商品排行（随所选时间范围）与待办；经营分析：近 7 / 14 / 30 天时间范围切换 + 上期环比（店铺对比、成交与退款趋势含上期成交虚线、市场对比、客单价、店铺 × 渠道、订单结构含物流责任 / 退款原因 / 周内分布、利润拆解瀑布）；商品分析：近 7 / 14 / 30 天切换（默认 30 天）+ KPI + 商品排行（动销筛选 / 退款率 / 退款率排序）+ 类目帕累托（含退款率）+ 品牌与价格带 + 库存诊断 + 商品转化 + 商品趋势；内容与达人分析（短视频 / 直播含场均 / 内容趋势近 14 天 / 达人带货含层级筛选 + 达人分层与类目分布 / 佣金状态筛选 + 搜索）；经营诊断（按店铺异常分布 + 级别筛选 + 搜索 + 高分在前）；BI 图表：客单价趋势 / 分渠道成交趋势 / 商品成交 TOP10 / 视频播放 TOP8 / 库存诊断分布 / 短视频·直播·达人成交 TOP8 / 佣金状态构成 / 诊断类别分布 + 级别环形）与 `ttOv*` / `ttOvWindow` 同源派生、图表零件 |
| `js/platforms/tiktok/data.js` | TikTok Shop 种子数据与同源派生（`ttBoard` / `ttProdStats`（支持日期窗口）/ `ttAdAgg` / `ttSettleAgg` / `ttProfitShop` / `ttTxns` / `ttDiagnostics` 等；订单覆盖近 60 天、结算单按订单账期派生）、`pkLoad` 旧缓存兼容 |
| `js/platforms/tiktok/finance.js` | TikTok Shop 财务对账（财务概览 / 结算单 / 交易明细 / 对账中心 / 利润分析）与 `finRecon*` 写命令 |
| `js/platforms/tiktok/marketing.js` | TikTok Shop 营销活动（平台活动 / 店铺促销 / 优惠券）与 `actJoin*` / `promo*` / `coupon*` 写命令 |
| `js/platforms/tiktok/orders.js` | TikTok Shop 订单与履约（订单总览 / 订单管理 / 批量发货 / 物流追踪 / 退货售后），复用 `pkFulActions` 并扩展订单备注 |
| `js/platforms/tiktok/pages.js` | TikTok Shop 页面分派 `ttPage` 与详情汇总 `ttDetail`（含 `pkDetail` 各 kind 详情） |
| `js/platforms/tiktok/platform.js` | TikTok Shop 平台描述符 `window.TENGO_PLAT.tiktok`（10 模块 nav / shops / page / detail / dispatchSummary） |
| `js/platforms/tiktok/products.js` | TikTok Shop 商品管理（一页一形态：采集箱 = 发布队列条 + 左筛选栏 + 草稿卡片清单；在线商品 = 指标带 + 资料 / 价格 / 库存三视图 + 右侧经营洞察栏；发布记录 = 状态分布条 + 失败原因 chips + 按日时间线；模板管理 = 类型入口卡 + 卡片网格分页）；发布商品表单（商品信息 / 模板带值 / SKU 表 / 物流履约 + 发布检查清单）、SKU 表改价 / 改库存、表格预览批量改价 / 调库存、失败重发先修正草稿（`taskQuery/Do`、`taskRetry/Do`、`draftEditGo`）与 `draft*` / `prod*` / `task*` / `tpl*` 写命令；`pages.js` 的 `ttProdDetail` 为在线商品详情弹窗 |
| `js/platforms/tiktok/service.js` | TikTok Shop 客户运营（评价管理 / 买家问答 / 买家聊天）与 `reviewReply*` / `qaAnswer*` / `chat*` 写命令 |
| `js/platforms/tiktok/ui.js` | TikTok Shop 共享组件（`tt*`：表格 / 页签 / 工具条 / 履约流程 `ttFlow`、`TTD` 写命令注册表） |
| `js/shared/api-docs-public.js` | 公共工作台页面接口文档条目 |
| `js/shared/platform-kit.js` | 描述符平台共享组件（`pk*`）、`pkLoad`/`pkSave`、`platAct` + `PLAT_DO`、履约交接 / 退货 `pkFul*` |
| `js/shared/workspace.js` | 公共工作台页面、`outline()` 占位、`content()` 分派、权限矩阵 `ROLE_MATRIX` |

### 7.3 什么应该抽取复用，什么必须保持平台独立

| 抽取到 `js/shared` / `js/core` | 保持在 `js/platforms/<key>` |
| --- | --- |
| 列表分页 / 搜索 / 筛选 / 标签 / 卡片 / KPI / 迷你图表（`pk*`） | 平台商品模型、类目属性、SKU / 变体结构 |
| 本地持久化 `pkLoad` / `pkSave` 与通用旧缓存补字段 | 平台数据种子、派生口径（如 `ozDaily` / `dayData` / `ttBoard`） |
| 动作分派 `platAct` + `PLAT_DO` 注册机制、只读动作表 `PLAT_RO_ACTS` | 平台写动作命令与业务校验（如发布、改价、报名） |
| 履约交接与退货的通用复核 / 批量策略（`pkFul*`，策略由各平台传入） | 各平台履约责任判定与状态枚举 |
| 公共工作台、平台店铺授权模型（按平台分支）、权限矩阵 | 平台接口文档条目（各自 `api-docs.js`） |
| 路由 / 侧栏 / 平台标签 / 弹窗 / 权限拦截 | 平台菜单树（描述符 `nav` 或 `groups` / `ozonNav`） |
| 接口文档注册表与 `API` 按钮 | 平台专属组件（如 Ozon `oz*` 视觉与样式） |

**原则**：跨平台只复用「无业务含义的零件」与「交互机制」；一旦涉及字段、状态语义、接口口径，宁可各写一份，不做牵强抽象。

### 7.4 如何扩展一个已有模块

1. **找到归属**：确认该功能属于哪个平台、哪个一级模块 / 页面，读取对应 `api-docs.js` 条目与现有页面函数。
2. **数据先行**：若需要新字段 / 样本，在平台 `data.js` 的种子与旧缓存兼容块处理，并保持同源派生（不硬编码第二套数字）。
3. **页面与动作**：在对应业务模块文件新增渲染与写动作；描述符平台在 `pages.js` 实现页面，在 `PLAT_DO.<key>` 注册写命令，写命令统一 `data-act="pfDo"`。
4. **权限核对**：新按钮如果是只读 / 翻页 / 筛选 / 导出 / 详情，把动作加入对应只读白名单（`RO_ACTS`、`OZON_RO_ACTS` 或 `PLAT_RO_ACTS`）；写操作确认只读 / 运营拦截符合预期。
5. **接口文档同步**：更新该平台 `api-docs.js` 对应路由条目（功能 → 接口 / 自研逻辑 → 说明）。
6. **版本号**：只 bump 改动文件的 `?v=YYYYMMDD-N`；更新平台文档（如涉及接口 / 流程 / 字段）与 CHANGELOG。

### 7.5 如何新增第七个平台

推荐走**描述符 + platform-kit 模式**（TEMU / SHEIN / 美客多同款；TikTok Shop 早期同为描述符平台，现已按业务规模升级为独立多文件架构，仍复用 `pk*` 组件与 `pkPage` 分派）：

1. 新建 `js/platforms/<key>/`：`platform.js`（注册 `window.TENGO_PLAT.<key>`：`key` / `nav` / `shops()` / `page(r)` / `detail(k,sub)` / `apiName` / `dispatchSummary`）、`data.js`（`pkLoad` 独立存储键 + 店铺 / 商品 / 订单 / 财务等种子与派生函数）、`pages.js`（`<key>Page` 页面分派 + `PLAT_DO.<key>` 写动作）、`api-docs.js`（`Object.assign(API_DOCS, {...})` 用 `<key>/...` 路由 id 登记）。
2. `js/core/navigation.js` 的 `platforms` 新增平台定义（`live:true`，`defaultRoute`，`nav: TP.<key>.nav`）；路由前缀统一 `<key>/`。
3. 若需要平台专属样式，新建 `css/<key>.css` 并在 `index.html` head 引入；优先复用 `css/platform.css` 的 `pk*` 组件。
4. `index.html` 加载顺序：`platform-kit.js` 之后放 `platform.js`（在 `navigation.js` 之前）；`data.js` / `pages.js` 放平台区；`api-docs.js` 放 `js/core/api-docs.js` 之后、`app.js` 之前。
5. 公共工作台「平台店铺」授权模型按平台差异在 `js/shared/workspace.js` 补齐（店铺级 / Client-Id 级 / OAuth 范围）。
6. 菜单按平台经营模式**独立设计**（不要照搬其他平台菜单）；在 `docs/platforms/<key>.md` 新增平台文档并在 README §1.4 / §3 / §6 登记。

### 7.6 如何避免平台之间相互污染

- 文件归位：平台文件只在 `js/platforms/<key>/`，跨平台共享才放 `js/shared/`，基础设施放 `js/core/`；根目录不放源码。
- 命名隔离：平台函数与状态用平台前缀（`oz*` / `ozDb`、`tt*`、`tm*`、`sh*`、`ml*`、`pk*`），避免全局同名覆盖；`PLAT_DO` 按平台键分表。
- 存储隔离：各平台独立 localStorage 键；列表 UI 状态在 `state.pf[<key>]`。
- 不跨平台引用：平台模块不读取其他平台 `data.js`；公共工作台需要跨平台档案时通过 `platformShops()` 等公共派生函数。
- 权限隔离：平台只读动作放各自白名单（`OZON_RO_ACTS` / `PLAT_RO_ACTS`），不要往 `RO_ACTS` 里堆平台专属动作。

### 7.7 如何兼容历史本地数据

- 修改种子或数据结构时，在对应平台 `data.js` 的兼容块中处理：按 id 合并新种子（不覆盖用户改动）、补默认字段、清洗旧枚举、把序号抬到种子最大号之上（避免新建撞号）。
- 描述符平台使用 `pkLoad(key, def, fix)`，`fix(db, hasRaw)` 内完成迁移；Ozon 用 `ozLoad()` + `ozMigrateLegacy()` 等；Shopee 在 `data.js` 末尾旧缓存兼容块。
- 只有当结构破坏性变更、旧数据无法兼容时才允许 bump 存储键，并在 CHANGELOG 说明。

---

## 8. 前端设计与交互规范

### 8.1 页面信息层级

- 顶部：平台标签条（公共 / 平台切换）→ 范围条（主体 / 市场 / 店铺，仅适用页面显示）。
- 页面内：标题行（标题 + 业务副标题 + 右侧主按钮）→ 统计 / 分组 KPI（经营类页面）→ 筛选条（chips / 下拉 / 搜索 / 清空 / 数据范围 / 显示条数）→ 列表或卡片 → 分页 / 批量条。
- 看板类页面先数据后待办：核心结论条 → 主 KPI → 分组指标 → 图表 → 明细 / 待办队列。

### 8.2 经营看板设计

- 每个平台有独立经营口径与币种；KPI 卡要有强调色、图标徽标、着色数值、环比 / 辅助说明，不做黑字平铺。
- 图表类型按数据关系选择：趋势用柱 + 线（本期 + 上期），占比用环形 / 占比条，排行用横向柱，漏斗分环节同量纲。
- **卡片留白规则**：卡片高度贴合内容，1200 / 1440 宽度下卡片底部与内容区空白 ≤ 16–20px，不留大片空白；卡片宽度随所在栅格列自适应，不照搬宽设计稿导致内部留白；图表 / 统计条尺寸贴合卡片实际宽度；不做「大卡装一条小数据」，多个小指标优先 2×2 等紧凑分组，不整行等分拉伸；单店 / 空范围时隐藏无意义卡片或替换为说明，不用空卡、拉伸卡片占满行；同行多卡等高时用辅助说明 / 脚注补位，不靠留白硬撑高度；表格型卡片行高定死，不出现空行撑高。
- 指标必须同源：看板广告花费 = 广告模块同源聚合；看板成交 / 订单 / 退款 / 利润与订单、财务同源。
- 经营看板分层骨架：经营信号条（一句话结论 + 快捷入口）→ 核心 KPI（环比徽标 + 按日迷你趋势）→ 分组指标小卡（按经营模式分组）→ 可切换指标的趋势图（本期 vs 上期）→ 结构卡（渠道环图 / 内容带货效率）→ 店铺对比矩阵（占比条 + 退款率 + 利润 + 健康灯）→ 排行与待办。TikTok Shop 按内容电商口径分组为「内容与成交 / 广告投放 / 履约与售后 / 费用与盈利」，经营分析带利润拆解瀑布（净结算 → 扣减项 → 预估利润）；经营分析 / 商品分析可切换近 7 / 14 / 30 天窗口并带上一等长周期环比（`ttOvWindow`），内容与达人 / 经营诊断明细页签带状态 / 级别筛选 + 搜索。

### 8.3 列表与筛选

- 表格列宽定死关键列，操作列统一「主操作 + 次操作 + ⋯ 更多」，避免按钮换行与表头错位。
- **分页规则**：
  - 普通列表默认每页 10 条，可选 10 / 20 / 50，每页条数按页面 / 平台记忆；**任何表格 / 表单列表超过 10 条必须分页，不得把一大串数据直接铺在页面上**；看板内嵌表格、弹窗内列表、摘要型表格按内容酌情以 5 条起分页（如店铺对比每页 2 家、需关注每页 5 个、弹窗列表每页 5–10 条）。
  - 分页条固定在列表卡片底部：共 N 条 · 第 X / Y 页 + 上一页 / 下一页（或页码按钮）；只有 1 页时仍显示总数并禁用翻页；0 条时不显示分页，只显示空状态。
  - 切换页签 / 搜索 / 筛选 / 排序 / 范围 / 子视图或更改每页条数时，页码回到第 1 页；删除、筛选导致当前页超界时自动回退到最后一页，不出现空白页。
  - 翻页保留搜索、筛选、排序与页签条件；总数、页码与实际行数一致；勾选按「仅对当前结果有效」清理，明确支持跨页勾选的场景才保留。
  - 导出 / 批量动作的作用范围要写明（当前筛选全量 / 已勾选 / 当前页），不得默默只导出当前页。
- 搜索真实可用（匹配名称 / 编号 / 货号等）；状态页签带数量；行内状态使用统一胶囊，失败原因最多 2 行截断并可直达详情。
- 可见的筛选条件（店铺 / 状态 / 搜索）决定当前列表与批量动作的作用范围；单店范围时隐藏店铺筛选。

### 8.4 批量操作

- 勾选后在表格下方弹出批量条（`bulkDock` 或共享批量条），只对当前可见、当前状态允许的对象生效；不可执行项跳过并说明原因。
- 跨页勾选保留；切换视图或范围时按规则清理失效勾选。
- 批量写操作使用确认弹窗或实时预览，列出将处理 / 将跳过的项。

### 8.5 表单与弹窗

- 编辑类弹窗使用左右分栏：左侧目标 / 校验 / 关联信息（发布目标、预检、模板、流转记录），右侧分区块表单。
- 字段级校验实时反馈并定位错误；保存前给出必填与业务规则校验清单；关闭前不丢未保存内容（需要时先快照）。
- 破坏性操作（删除、归档、停止、清空）必须二次确认并说明后果；被引用对象（模板、活动）删除前保护。
- 弹窗统一走 `modal(name, html, wide, cls)`；自定义关闭动作与返回上一弹窗的类型明确处理。

### 8.6 操作反馈、空状态与异常状态

- 成功 / 失败 / 警告使用 `notify()`；执行结果写入操作日志或流水。
- 空状态给出下一步入口或说明原因；错误状态区分「未授权」「无数据」「预检失败」「待核实」「本地存储失败」。
- 只读角色不显示写入口或点击被拦截并提示；不可用操作置灰并写明原因（如 FBO 仓位只读）。

### 8.7 平台差异化设计

- **Shopee**：既有版式（紫系强调色），页面覆盖最全；模块专属样式在 `studio.css` / `orders.css` / `affiliate.css`。
- **Ozon**：Ozon 蓝（`#005bff`）BI 视觉；经营概览 / 自动化使用 hero KPI + 白卡；样式集中在 `ozon.css`（`.oz*`）。
- **描述符平台**：统一使用 `platform.css` 的 `pk*` 组件与各自菜单树；按经营模式呈现不同侧重点（如 TEMU / SHEIN 的核价 / 选款与备货，TikTok Shop 的内容与达人，美客多的信誉与客户运营）。
- **禁止**：新增平台时把所有页面做成同一套表格换字段；平台模块树必须按经营模式设计，交互骨架可复用但信息结构与字段独立。

### 8.8 UI 组件复用原则

- 通用零件（标签、分页、搜索框、下拉筛选、KPI 卡、迷你图表、弹窗骨架、批量条、空状态）优先复用既有组件。
- 复用前确认语义匹配；平台专属语义（如 Ozon 仓型、Shopee 全球商品）不硬塞进共享组件。
- 共享函数命名加前缀 `pk*`，避免与 `oz*` / Shopee 全局函数冲突。

---

## 9. 开发规范与扩展指南

> 强制规则（工作区整洁、代码规范、API 核验、测试与交付自检）以 [AGENTS.md](AGENTS.md) 为准；本节只说明开发方法与文档维护机制。

### 9.1 新增页面 / 菜单

1. 在对应平台菜单定义处新增页面：Shopee 改 `js/core/navigation.js` 的 `groups` / `details`；Ozon 改 `ozonNav`；描述符平台改各自 `platform.js` 的 `nav`。
2. 实现页面函数：Shopee 在对应业务模块文件；Ozon 在对应 `ozon/*.js` 并由 `ozonPage` 分派；描述符平台在各自 `pages.js` 并由 `<key>Page` 分派。
3. 同步 `api-docs.js` 条目；若是新文件，按 §7.2 登记并更新 `index.html` 与版本号。

### 9.2 设计数据模型

- 先判断归属平台与层级（商品 / 草稿 / 任务 / 订单 / 财务等），复用已有对象与字段命名；派生数据由同源函数计算。
- 种子变更同步旧缓存兼容块与同源派生；不要引入 `NaN` / `undefined` / `Infinity`（空值显示 `—`，0 分母保护）。
- 金额保留 2 位小数；平台币种由平台数据层决定，不跨平台混加。

### 9.3 接入 API 说明

- 新页面 / 新功能必须在对应平台 `api-docs.js` 登记「功能 → 调用接口 / 自研逻辑 → 说明」；未开放能力写「无直接接口」或「待核对」。
- 接口名、授权级别、字段与限制以平台官方文档为准；不确定就写「待核对」，不编造接口。

### 9.4 复用组件与更新版本号

- 优先复用 `pk*` / `oz*` / Shopee 原有组件与 `esc()` / `money` / `modal()` / `notify()` / `pkLoad` / `pkSave` 等工具。
- 改动哪个 css / js 就递增 `index.html` 中对应文件的 `?v=YYYYMMDD-N`，未改动文件不动；新文件按加载顺序插入。

### 9.5 文档更新机制

| 变更类型 | README | AGENTS.md | CHANGELOG.md | 平台文档 `docs/platforms/*.md` |
| --- | --- | --- | --- | --- |
| 修复普通 Bug | — | — | ✅ | — |
| 调整页面样式 | — | — | ✅ | — |
| 增加业务模块 | ✅ | — | ✅ | ✅ |
| 修改业务流程 | ✅ | — | ✅ | ✅ |
| 修改数据模型 | ✅ | 按需 | ✅ | ✅ |
| 调整技术架构 | ✅ | 按需 | ✅ | 按需 |
| 新增开发约束 | 按需 | ✅ | ✅ | — |
| 修改演示数据数量 | — | — | ✅ | — |
| 新增平台 | ✅ | ✅ | ✅ | ✅ 新增平台文档 |

**写作规则**：

- README 与平台文档**只描述当前有效状态**，不写「第 N 轮」「修复了某问题」之类过程描述；迭代过程写入 CHANGELOG.md。
- AGENTS.md **只写约束**，不写易变的数据数量与样本编号；数据数量以各自平台的种子代码为准。
- 平台模块 / 接口变动时，先更新 `api-docs.js`，再同步平台文档的模块 × API 表。
- 文档中引用的路由 id、函数名、文件路径必须真实存在；每次文档改动做一次链接与登记一致性检查。

---

## 10. 测试与质量保障

仓库无构建脚本、无依赖安装；验证在 `/tmp/tengo-*` 副本上进行，禁止在项目目录生成测试文件。

### 10.1 长期验证项

| 验证项 | 方法 | 通过标准 |
| --- | --- | --- |
| 语法检查 | `node --check` 所有改动及全部 JS | 0 报错 |
| 路由完整性 | 无头 Chrome 遍历 `routes`（168 条） | 每条路由可渲染，无异常，无 `NaN` / `undefined` / `Infinity` |
| 页面 API 覆盖 | 检查每页 `.apiDocFab` 并可打开 | 168 页均有文档（登记或占位说明），弹窗无坏值 |
| 角色权限 | u1 / u2 / u3 分别遍历路由与关键按钮 | 只读不可写、运营不可删除 / 授权 / 核销 / 重置、管理员全部通过 |
| 数据隔离 | 切换平台后检查存储键与 `state.pf[key]` | 一个平台写操作不改变其他平台数据 |
| 跨平台回归 | 六平台路由 × 3 角色 + 管理员逐页点击（避开重置动作） | 0 异常、0 坏值、弹窗可关闭 |
| 关键等式 | Shopee：`report(scoped()).now.ads == adAgg(adCampaigns(), state.days).spend`；Ozon：`ozReport` 本期 / 上期与 `ozDaily` 汇总一致；TikTok：`ttBoard().spend == ttAdAgg(ttScope()).spend`、`ttSettleAgg().net == Σ settlements.net` 且 `net = gross − platformFee − creatorFee − refundDeduct`、`ttProfitShop().profit = net − adSpend − cogs + diff`、`Σ ttProfitShop().profit == ttOvProfit().profit`、`Σ ttOvSeries().daily == ttOvAgg(区间)` | 严格相等（金额 2 位小数） |
| 状态机验证 | 发布 / 审核 / 活动 / 促销 / 退货 / 供货单状态流转 | 仅允许合法状态迁移，非法操作不可用或拦截 |
| 业务主流程 | Shopee 发布主链路、Ozon 发布与模板创建商品、描述符平台写动作、履约交接与退货 | 关键步骤可走通并正确回写数据 |
| 异常与边界 | 预检失败、待核实先查询、重复补货、只读仓位、写失败恢复 | 不崩溃、不丢勾选、不重复写入 |
| 刷新与持久化 | 写入后刷新页面 / 模拟旧缓存缺字段 | 数据保留；旧缓存自动补齐不报错 |
| 文件与文档登记 | 校验 `css/`、`js/` 全部文件在 README §7.2 与 `index.html` 存在；文档内相对链接可达；README 不含迭代轮次字样 | 全部通过 |
| 页面布局 | 关键页面 1440 / 1280 宽度检查横向溢出与卡片留白 | 无横向溢出，留白可控 |

### 10.2 回归执行方式

1. `rsync -a --exclude .git --exclude .DS_Store <项目>/ /tmp/tengo-review/`；
2. 在副本的 `index.html` 注入探针脚本，用无头 Chrome：
   `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome --headless=new --disable-gpu --no-first-run --use-mock-keychain --password-store=basic --user-data-dir=/tmp/tengo-review/prof --virtual-time-budget=60000 --dump-dom file:///tmp/tengo-review/p.html`
   （`--use-mock-keychain --password-store=basic` 必须携带，避免钥匙串弹窗）；
3. 探针内遍历 `routes` 三个角色渲染、点击 `.apiDocFab` 与关键操作、计算同源等式、检查旧缓存兼容，将结果 JSON 写入 `<pre id="RES">`；
4. 收尾 `rm -rf /tmp/tengo-review /tmp/tengo-*`，并检查 `ls -la`、`git status --short` 无多余文件。

### 10.3 交付前自检清单

- [ ] 改动 JS 全部通过 `node --check`
- [ ] 无头 Chrome 回归：3 角色 × 全部路由 0 异常、0 坏值、关键等式相等
- [ ] `index.html` 中改动的 css / js 版本号已递增
- [ ] 改动了种子 / 结构：旧缓存兼容已处理
- [ ] 新增按钮 / 操作：角色权限拦截已核对
- [ ] 新文件已按 §7.2 登记；接口文档已同步；文档链接可达
- [ ] CHANGELOG 已追加本轮记录；变化的流程 / 字段 / 接口已同步 README 与平台文档
- [ ] 项目目录只有源码与文档，`/tmp/tengo-*` 已清理，`git status` 只有预期改动

---

## 文档关系

| 文档 | 职责 | 回答的问题 |
| --- | --- | --- |
| [README.md](README.md) | 系统设计与业务架构说明书 | 系统是什么、如何运转、为什么这样设计 |
| [AGENTS.md](AGENTS.md) | 开发规范与强制约束 | 开发时必须遵守什么 |
| [CLAUDE.md](CLAUDE.md) | AI 开发入口 | 开始工作前先读什么 |
| [CHANGELOG.md](CHANGELOG.md) | 历史迭代记录 | 系统曾经修改过什么 |
| [docs/platforms/*.md](docs/platforms/shopee.md) | 平台开发文档 | 各平台经营模式、流程、模块 × API 对照 |