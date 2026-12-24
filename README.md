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
js/platforms/<平台>/  各平台业务（shopee、ozon、tiktok、temu、shein、mercado 均已上线；新增平台建同构目录）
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
| 24 | `js/core/app.js` | 路由 `route()` / `render()` / `sidebar()`、平台标签条、事件委托、认领 `claim()`、弹窗 `modal()`、权限拦截（capture 阶段）；按 `current.platform` 切平台菜单（`ozonNav`）、范围池（`ozonShops()`）与页面分派（`ozonPage()`） | 全局框架 |
| 25 | `css/ozon.css` | Ozon 专用小组件（`.ozTag` / `.ozBar` / `.ozStep` / `.ozAlert` / `.ozChart` 等）+ 经营概览专用（`.ozKpiGrid` 四列 KPI、`.ozDash` 蓝色主题覆写、列宽），其余沿用 `style.css` | Ozon 全模块 |
| 26 | `js/platforms/ozon/data.js` | Ozon 种子数据与派生：`ozShopSeed`（4 店 = 3 已授权 + 1 待授权，一店一 Client-Id）、61 张商品卡（已上架 27 / 审核中 29 / 被拒 3 / 草稿 1 / 归档 1，覆盖 3 家已授权店铺；含 OD-1069~1075 的 7 张、`ozSkuDraftSeed` 部分成功样本的成功变体卡与第 107 轮 `ozExpandDemo()` 新增的 12 张）、124 条采集箱草稿（基础 36 条 + `ozVariantDemo()` 2 条 + 第 96 轮 39 条 + 第 107 轮 47 条：编辑中 24 / 待发布 24 / 发布中 18 / 部分成功 18 / 发布失败 24 / 已发布 16，`pubState` 字段与发布任务一一对应；来源 公共采集 22 / 手工新建 53 / 手工演示 2；店铺 31 / 24 / 22；9 个 Ozon 类目各 ≥3，另 1 条未选类目；`ozSkuDraftSeed` 11 条多规格样本由 `ozSkuDraftBuild()` 同源生成草稿 + 任务 + 成功变体商品卡）、94 条发布任务（`ozPublishSeed` 54 条 + `PB-ARC` + `ozSkuDraftSeed` 11 条 + 第 107 轮 `DRAFT_TASK_EXTRA` / `SKU_EXTRA` 生成 41 条：处理中 12 / 成功 31（审核中 4 + 已上架 21 + 被拒 2，另加扩充成功 4）/ 部分成功 18 / 失败 27 / 待核实 6，历史留痕任务 `draftId` 为空；一份草稿 = 一家店一次 `/v3/product/import` 提交 = 一条任务，`seq.task=7240`、`seq.draft=1135`）、17 个本地模板（`ozTplSeed`：商品模板 TP-101~108 含停用 TP-107 / 物流模板 TP-201~205 / 定价模板 TP-301~304；编号按类型分段）、`ozMigrateLegacy()` 把旧缓存 `imports` 展开为 `publishTasks`（`IMP-*` 保留）、草稿 `importState/importId` 映射 `pubState/taskId`，`ozLoad()` 按现有数据抬高序号防撞号、43 个货件（FBS / FBO / rFBS / FBP，第 124 轮扩池 22 条）、16 条退货（第 124 轮扩池 9 条）、5 个仓库、5 张 FBO 供货单、21 个平台活动（`ozActionSeed` 5 个 + `ozPlatformPromoCode()` ACT-6921 + 第 107 轮 `ozExpandDemo()` 按类目 / 店铺池生成的 15 个 `ACT-6906~ACT-6920`：进行中 9 / 即将开始 5 / 已结束 7，`members` 76 条 / `autoAdd` 30 条 / `idx` 价格指数 / `clear` 清仓标记（ACT-6918），覆盖 3 家店；ACT-6902 即将开始空成员可演示报名、ACT-6904 与 ACT-6901 日期重叠可演示重叠提示、ACT-6905 清仓；ACT-6921 为 Ozon 官方「促销码」机制活动：`mech:'促销码'` + `pcode{code:'OZONWINTER', discount:.15, threshold:2000, once:true, used:428, limit:1000}` + 6 个已报名商品，平台码由 Ozon 发放、只读）+ 30 个我的促销（`ozPromoSeed` SP-5001~5026 + 第 107 轮 SP-5027~5038：进行中 14 / 待开始 4 / 已暂停 5 / 已结束 4 / 已归档 3，5 机制，含 10 张促销码，`seq.promo=5045`；5 种机制 折扣 7 / 订单总额折扣 1 / 促销码 6 / 多级满额 2 / 免息分期 2，含 `codes / levels / audience / geo / stats`，其中 1 个立减型促销码 SP-5021、1 个隐藏码 SP-5022）+ 6 条折扣申请（`ozDiscountSeed` DT-8001~8006：待处理 3 覆盖 3 店 / 已同意 1 / 已拒绝 1 / 已过期 1）+ 6 条批量策略（`ozStrategySeed` MS-4001~4006：运行中 4 / 已暂停 2，平台活动 3 / 我的促销 3 并带 `promoId`），无独立 `coupons` 集合（促销码挂在 voucher 类促销的 `codes[]` 上）；`ozMigrateMkt()` 迁移旧缓存（旧 `coupons` → 促销码促销、旧 `promos` 补 mech/items/audience/geo/stats、旧 `actions.joined` → `members`、旧策略目标「卖家促销」→「我的促销」），`seq.promo=5026`、`seq.dt=8020`、7 个广告活动（Performance，含近 14 天花费）、37 条评价 / 25 条问答 / 18 个会话（第 108 轮扩充：评价含买家、晒图 / 视频数量与处理标记，3 店 11 / 15 / 11；会话 3 店 9 / 5 / 4，消息带演示时间；旧缓存按 seed 回填 buyer / photos / videos / handled）、结算单与报表；`ozDb`（localStorage `tengo.ozon.v1`，按 id 补齐）、`ozScoped()` / `ozonShops()`、`ozReport()` / `ozKpis()` / `ozDaily()`（`OZ_HIST=28` 天 = 前 14 + 近 14，含 `adRevenue`）/ `ozTraffic()` / `ozQueryDaily` / `ozOfferTraffic()` / `ozProductGmv()`（尾项吃余数，Σ 严格等于 GMV）/ `ozCategoryGmv()`；23 条搜索词种子覆盖 3 店并带 `offerId` | Ozon 数据底座 |
| 27 | `js/platforms/ozon/ui.js` | Ozon 公共组件与分派：`ozonPage()` 页面分派、`ozonAct()` 读写动作（改价 / 改库存 / 发布任务提交与重查 / 模板与尺码表分派（`ozTplAct`） / 打包 / 标记码 / 标签 / 交运 / 接受拒绝货件 / 退货决策 / 供货单推进 / 营销动作经 `ozMktAct` / `ozMktDoAct` 委托到 `marketing.js` 的 `ozMktDo`（报名 / 退出 / 自动加入 / 折扣申请 / 促销增删改暂停启停归档 / 批量策略）/ 广告暂停恢复改预算新建 / 评价回复 / 问答回答 / 聊天发送 / 重置）、`ozBadge()` / `ozIdxTag()` / `ozPager()` / `ozDo()`、`OZON_RO_ACTS` | Ozon 全模块 |
| 28 | `js/platforms/ozon/dashboard.js` | 经营概览（第 126 轮重做、第 129 轮四页细化；第 132 轮留白巡检：单店隐藏小倍数走势卡 / 值得关注补「巡检通过」绿行 / 商品排行补集中度脚注 / 搜索词诊断每组前 2）：经营总览（多店多国多主体 BI 主看板：结论条 / 4 主 KPI（切趋势指标）/ 4 组 16 小卡 / 主趋势柱线图 / 店铺对比矩阵（取消率与退货率合并列）/ 各店小倍数图（柱 + 7 日均线）/ 对齐排放的三组同行卡：国家摘要 + 经营漏斗、费用构成 + 每日订单、商品排行 + 值得关注）/ 经营分析（利润公式链 + 瀑布图 / 增量拆解到二级类目 / 多店多折线 / 多店对比 / 类目环比 + 周度柱线 / 二级类目 × 店铺矩阵 / 国家对比 / 周度对比）/ 商品分析（4 静态 KPI + 洞察条 / 类目环 + 价格指数双条 / 帕累托 / 店铺 × 类目矩阵 / 商品体检 TOP5 / 9 列明细表）/ 流量分析（4 静态 KPI + 洞察条 / 趋势 / 漏斗 + 各店搜索流量表 / 曝光 TOP10 + 搜索词诊断 / 明细表）；`ozBiz*` / `ozBarChart()` / `ozDonut()` / `ozFunnel()` / `ozBizMiniChart()` / `ozBizWaterfall()` / `ozBizPareto()` / `ozBizContrib()` / `ozBizCatMatrix()` / `ozProdAdvise()` | ozon/经营概览/* |
| 29 | `js/platforms/ozon/products.js` | 商品管理：采集箱（Shopee 同骨架：标题行 + 状态胶囊页签 + 筛选条 + 表格 + 批量条 + 分页，无顶部 KPI 卡；公共素材库 / 选品商城认领、新建草稿、编辑完善「`ozDraftEditModal` 左右分栏：左栏发布目标 / 预检 / 导入任务 / 流转记录，右栏 7 块：基本信息与类目（两级级联面板）· 类目属性（跟随类目）· 商品规格与 SKU（规格维度 → 自动生成 SKU 组合）· 媒体（本地上传图片，canvas 压缩长边 640 → JPEG dataURL，最多 10 张，可设主图 / 移除）· 价格 · 物流与库存 · 商品详情；列表为定宽表格（与在线商品同套 ozOlTbl）」、类目必填属性预检、发布 / 批量发布按店铺拆任务、批量改价 / 改库存 / 导出 CSV / 删除、操作列固定三段 `ozDraftActs`（主操作按状态给下一步：完善 / 发布 / 查询结果 / SKU 结果 / 重新发布 / 再发布；次操作：详情 / 编辑 / 任务 / 商品卡；「⋯ 更多」只放货源来源 / 草稿详情 / 复制为新草稿 / 删除草稿）、已发布「再发布」弹窗 `ozDRepublishModal`（`ozRepubPlan` / `ozOfferNext`：选目标店铺复制新草稿，其他店沿用 offer_id，同店或已占用自动顺延 -2、-3，仓库按目标店重映射）；无全球商品层，一店一草稿）、在线商品（Ozon 商品卡；`dxHead` + `dxPills` 页内三视图：商品资料（审核状态 / 价格指数 / 编辑商品（左右分栏 `ozEdDlg` 7 块：基本信息与类目（名称 → 品牌 → 类目级联可换类目）· 类目属性（跟随类目）· SKU 规格（只读）· 媒体（本地上传 dataURL，设主图 / 移除）· 价格 · 分仓库存 · 商品详情；左侧保存校验随输入实时联动）/ 改价改库存 / 查询审核结果 / 重新提交 / 归档 / 详情弹窗 `ozProductModal` 左右分栏：左侧商品卡概况 / 价格 / 分仓库存 / 价格调整记录，右侧主图 · 基础信息 · 类目属性 · SKU 规格 · 商品详情 · 物流与包装，驳回原因置顶，可直达改价改库存 / 查询审核 / 重新提交 / 归档）· 价格（指数筛选与分布、建议价、促销限制超 30 天提醒、批量采纳建议价、价格调整记录）· 库存（FBO 只读 · FBS / rFBS / FBP 可改、零 / 低库存筛选与提醒、批量设置仓位库存、FBO 供货单跳转））、发布记录 / 模板管理页分派到 `publish.js` / `templates.js` | ozon/商品管理/* |
| 29a | `js/platforms/ozon/publish.js` | 商品管理 · 发布记录：口径说明 + 状态胶囊页签（全部 / 处理中 / 待核实 / 部分成功 / 失败 / 审核中 / 已上架 / 被拒，成功后的审核态取自商品卡 `ozPbState`）+ 近 7 天发布量折线（`adChart`）+ 筛选（搜索 / 店铺 / 提交人 / 时间范围）+ 表格（提交时间 / 耗时 · 任务 / 提交次数 · 商品 / offer_id · 店铺 / Client-Id · 提交人 · 结果 / 下一步 · 操作：查询结果 `ozTaskQuery` / 重新发布 `ozTaskRetry` / 查询审核 `ozAuditPoll` / 重新提交 `ozReaudit` / 查看商品 / 详情 `ozTaskDetail` / 编辑草稿；第 95 轮列表内文案收短为 4 字，操作列定宽 140px 允许折行，主按钮与「查看商品 / 详情」自动分两行，弹窗内仍用完整文案）+ 批量条（批量重新发布只重发「草稿存在且预检通过」的失败任务，不可重发的跳过并保留勾选；批量重新查询结果；批量导出 CSV）+ 分页；`ozTaskDetailModal` 左右分栏（任务与结果 / 失败原因与修复指引 / 三步 `/v3/product/import` → `/v1/product/import/info` → `/v3/product/info/list` / 请求参数快照 / error_code 技术信息）；`ozPubSettle()` 本地结算（处理中 / 待核实 → 失败（PREFLIGHT_FAILED）或成功（生成商品卡 · 审核中），草稿 `pubState` 同步）；`ozPubSubmit()` 每草稿建一条 PB 任务 | ozon/商品管理/发布记录 |
| 29b | `js/platforms/ozon/templates.js` | 商品管理 · 模板管理（本地模板，Ozon Seller API 无模板级 CRUD）：四页签 商品模板 / 尺码表模板 / 物流模板 / 定价模板（TP-1xx / 4xx / 2xx / 3xx，`.tpTabs` inline 4 列）；列表带搜索 / 状态筛选 / 勾选批量（启用 / 停用 / 复制 / 删除）/ 分页，操作列「主按钮 + 编辑 + ⋯ 更多弹窗（复制 / 启停 / 删除）」；**商品模板编辑器与采集箱编辑商品同骨架** `ozEd`（`ozEdDlg` 左右分栏）：左栏 模板信息 / 适用店铺 / 引用模板（`logisticsTplId / pricingTplId / sizeChartTplId` 只存 id）/ 保存校验，右栏 8 块 基本信息与类目（两级级联面板 `ozCatPickerHtml`，可留空 = 不限类目）· 类目属性 · 商品规格与 SKU（复用 `ozTierEditorHtml / ozSkuComboGen`，pre=`ozTf`，SKU 带采购成本 ¥）· 主图（`ozDraftImgAdd` 本地上传压缩）· 价格 · 物流与库存（引用物流模板时只读解析值）· 尺码表 · 商品详情（HTML 预览）；**按模板创建商品** `ozTplCreateModal / ozTplCreateDo`（第 100 轮改 `ozEdDlg` 左右分栏：左栏模板摘要 + 目标店铺多选/全选/清空 + 前缀 + 实时校验，右栏 `ozTplPlan` 同口径各店生成预览（offer_id / 售价划线最低价 / SKU / 仓库 / 尺码表）+ 跳过提示 + 字段预览；选店 → 每店生成 1 份采集箱草稿，展开引用 / 按前缀生成店内不重复 offer_id / 定价模板按 SKU 成本算价 / 尺码表仅服装鞋靴写入 / 结果弹窗继续编辑）；**采集箱「存为模板」** `ozDSaveTplModal / ozDSaveTplDo`（`ozEdDlg` 左右分栏：名称 / 状态 / 实时校验 + 待保存内容与模板化规则预览）；尺码表编辑器 `ozScOpen / ozScModal / ozScSave`（适用类目下拉仅服装 / 鞋靴 + 不限类目 × 店铺 · 维度列 ≤8（超限恢复原值）· 尺码行 ≤60 行 · 保存校验实时（含尺码值 / 维度数值完整）· 说明，本地可编辑表格）；物流 / 定价编辑器 `ozTplEditModal`（第 100 轮改 `ozEdDlg` 左右分栏：物流含重量 / 尺寸即时体积重·计费重、发货仓单选卡片、实时保存校验；定价含成本 / 费率（实时费率合计与分母剩余）/ 利润与取整单位联动 / 三档实时试算）+ 定价公式 `ozPricingFormula` 与试算 `ozTplCalcModal`（快捷成本档 ¥20/50/100/200）；被引用模板删除保护（可停用）；模板 22 个 = 商品 9（TP-101~109，TP-107 停用）/ 尺码表 4（TP-401~404，TP-403 停用，TP-404 仅 shop 0）/ 物流 5 / 定价 4 | ozon/商品管理/模板管理 |
| 30 | `js/platforms/ozon/orders.js` | 订单与履约：履约总览 BI 看板（区块顺序：订单 / 履约 / 售后 三组 12 格 KPI（订单数 / 成交金额 / 客单价 / 取消率、待处理 / 逾期 / 配送中 / 已送达、退货单 / 退货率 / 待决策 / 已退款）→ 近 7 天趋势 + 履约漏斗 → 智能摘要 → 优先处理队列（P0/P1/P2）→ 按履约模式分布 → 店铺订单与履约表现；KPI 与「去处理」均带筛选直达对应页）、货件列表（店铺 chips + 有效订单等标记筛选 + 勾选导出 CSV）直达发货交接（按店铺、模式和货号拣货 → 按需逐件标记 → 核对打包 → FBS 标签与制单查询 / rFBS 自配送运单 → 确认交运）、发货交接与退货管理均支持店铺筛选与批量处理（发货交接按「店铺 × 下一步动作」批量执行、需逐件处理的自动跳过并列出；退货管理仅 rFBS 待决策可批量接受 / 批量拒绝且拒绝必填原因；只读角色隐藏勾选列与批量条）、退货管理（rFBS 决策 → 等待寄回 → 登记运单 → 验收 → 登记退款凭证，仅本地跟踪，不修改资金或库存） | ozon/订单与履约/* |
| 31 | `js/platforms/ozon/supplies.js` | 仓储与供货：仓库与配送（`ozDb.warehouses` 6 仓 = FBO 平台仓 ×2（`/v1/warehouse/fbo/list`，只读）/ FBS 卖家仓 ×2 / rFBS 自发货仓 ×1 / FBP 合作仓 ×1（`/v1/fbp/warehouse/list`）；`ozWhStock()` 派生在仓 SKU / 件数（FBO 按 offerId 稳定哈希拆到店铺 FBO 仓，因 `/v1/warehouse/fbo/list` 无单仓库存）；新建 / 编辑 EDP 卖家仓写入 `ozDb.warehouses`（`/v1/warehouse/fbs/create|update`），改截单时间 `/v1/warehouse/fbs/first-mile/update`（前须按官方文档核对），归档 / 恢复 `/v1/warehouse/archive|unarchive`，配送方式取 `/v2/delivery-method/list`）；FBO 供货单（`ozDb.supplies` 6 条，`lines:[{offerId,qty}]` + `cargo` 货位数 + `timeslot` + `driver`；状态 草稿 → 待预约时间窗 → 已预约 → 运输中 → 已交接，对应 `/v1/draft/direct/create` → `/v2/draft/create/info` → `/v2/draft/supply/create` → `/v1/cargoes/create` → `/v2/supply-order/timeslot/list|/v1/supply-order/timeslot/update` → `/v1/supply-order/pass/create` → `/v3/supply-order/list|/v3/supply-order/get`、`/v1/supply-order/bundle`；`ozSupCargos()` 按货位数顺序装箱，Σ 各箱 = 总件数） | ozon/仓储与供货/*  第 115 轮按真实 Ozon 口径重做：FBO / FBP 供货单六状态（含已取消）与全套动作（设货位 / 预约·改约 / 通行证 / 取消 / 改清单）、`ozSupApi(kind,step)` 接口映射、按仓错开时间窗 `ozTimeslots()`、配送方式多选池 `ozDlvPool()`；新增「补货计划」页 `ozRestockPage()` / `ozRestockRows()` / `ozInTransitOf()` / `ozRplCfg()` + `ozDb.restockCfg{lead,safe}` |
| 32 | `js/platforms/ozon/marketing.js` | 营销活动（对齐 Ozon Seller API `/v1/actions/*` + `/v1/seller-actions/*`，第 82 轮重写，第 92 轮对齐 Shopee 合并批量策略，第 109 轮三页 UI 2.0，第 110 轮新增营销总览并统一创建入口）：营销总览（`ozMktOverview`，6 KPI / 14 天节奏 / 待办 / 成交 TOP5 / 机制分布 / 快捷新建）、平台活动（5 个页内 tab：活动列表 / 已加入商品 / 自动加入 / 折扣申请 / 批量策略；报名弹窗逐商品改活动价与库存 + 最低价校验 + 重叠活动提示；退出 / 自动加入清单增删 / 折扣申请同意改价写调价流水或驳回）、我的促销（5 种机制 + 6 个状态胶囊 + 3 步新建向导弹窗 `ozPromoWizardModal`：基本信息与机制 → 受众与地理 → 选商品；编辑 / 详情 / 管理商品清单 / 暂停启用 / 结束 / 归档 / 删除）、促销码（从 voucher 类促销展开码列表 + 直达新建促销码向导）；批量策略（Tengo 自研：指定 SKU 试算 + 批量报名 + 轮次记录，目标支持 平台活动 / 我的促销）为平台活动页内第 5 个 tab，不再单独占菜单；第 86 轮 UI 重设计：删 KPI 卡，三页统一 `dxHead` + `dxPills` / `ozOlBar` + `ozOlCard` 骨架，`ozMkMoreModal` 更多操作弹窗，向导机制卡 / 分段 / chips 输入 / 可搜索商品清单，促销码改码加码，策略弹窗指定促销 + 实时试算；写操作收口到 `ozMktAct` / `ozMktDoAct` → `ozMktDo`；第 105 轮：我的促销按 Ozon 口径补齐（编辑态机制锁定、促销最长 180 天、同店清单完全相同且日期重叠拦截、促销价低于最低价不可选且升级折扣后自动取消勾选、结束 / 归档 / 删除二次确认、字段级内联报错并聚焦、已完成步骤可回跳、第 3 步提交摘要与全选 / 清空、清单差异预览、改码实时校验、跨年日期标「次年」、列表机制筛选、促销码页 6 个状态胶囊与不可改码行隐藏改码）；第 106 轮：促销码页聚合卖家码与平台活动码并加来源筛选；第 109 轮：三页 UI 2.0 整套对齐 Shopee 营销页（`ozM2Info` 信息条 / 带占比的 `ozM2Stats` 统计卡 / `ozM2Toolbar` 统一筛选条（筛选标签 + 选中高亮 `ozM2Sel` 下拉 + 搜索 + 清空 + 数据范围 + 显示条数）/ 我的促销与促销码改单列卡 `ozM2Card`（商品行促销价红字 + 划线原价 + –XX%，码票 `ozM2Ticket`）/ 平台活动改三列卡 `ozM2CampGrid` / `ozM2Pager` 分页；旧 `ozMk*` 卡片与表格样式删除） | ozon/营销活动/* |
| 33 | `js/platforms/ozon/ads.js` | 广告投放 · 三 Tab（广告总览 / 广告活动 / 广告策略）；`ozAdBoard` 总览数据板块（8 KPI、趋势 + 每日 ROAS 同行、花费结构环形 + 紧凑结构条与最近策略执行同行、按店铺 3 店 + 合计、需关注带店铺列；表格数值列右对齐 `ozAdOvTbl`）、CPC 多商品与周预算周期、三列栅格新建弹窗（选品整行吸附）、CPO 历史统计、活动日志、策略手动试算 + 自动运行（`ozAsAuto` / `ozAsFeed`） | ozon/广告投放 |
| 33a | `js/platforms/ozon/automation.js` | AI 自动化（第 130 轮按 Shopee 精细度重做，第 131 轮补动作参数与新动作，第 134 轮界面按经营概览 BI 视觉重做：hero KPI / Ozon 蓝主色 / 执行中心与待确认表格化）：`ozHead` + 6 页签卡片式布局（自动化概览 = ozAutoStat 6 KPI + 巡检条 + SVG BI 看板 + 规则运行态 + 最近执行 + 最新提醒 + 护栏；规则 / 执行 / 待确认 / 提醒 / 动作库均用 ozM2Toolbar 筛选 + 卡片列表 + 分页）；19 类触发源 + **13 个已接入引擎的原子动作可任意勾选、排序、组合**（按命中对象顺序逐个执行，不匹配自动护栏跳过）；4 步向导（触发源 → 条件与护栏 → 动作编排双栏（动作链内联参数：调整幅度 % / 降价幅度 % / 补货目标 × 安全线 / 活动库存上限 件）→ 模式与确认）；第 130 轮新增 `resume_ad`、`archive_product`，第 131 轮新增 `approve_discount` 同意折扣申请、`accept_return` 接受退货（均可撤销）、`AR-1020` 审核被拒清理（种子 20 条）；`OZ_AUTO_PARAM` 参数注册表 + `ozAutoParam` / `ozAutoParamClamp` / `ozAutoActLabel`，参数存 `rule.params` 只存非默认值、旧缓存由 `ozAutoNormRule` 夹回范围；`ozAutoCompose` / `ozAutoActPlan` / `ozAutoNow`（记录时间落演示日）；`ozDb.automation = {rules, runs, notices, seq}` 懒初始化 + 旧缓存清洗动作 / 补齐 20 条规则 / 抬高 seq | ozon/AI自动化 |
| 34 | `js/platforms/ozon/finance.js` | 财务对账五页：财务概览 / 应计明细（日汇总 · 收支分类 · 类型聚合）/ 结算与提现（结算单 · 余额与提现 · 报表中心）/ 对账中心（应计差异核销）/ 利润分析 + CSV 导出 | ozon/财务对账/* |
| 35 | `js/platforms/ozon/service.js` | 客户运营（第 108 轮界面重做）：评价评分卡（星级分布筛选 + 待回复 / 低分待跟进 / 回复率）、含媒体筛选与晒图 / 视频标签、买家与消息时间展示；问答等待时长队列；会话三栏（头像 / 未读 / 最后消息时间）、⌘ / Ctrl + Enter 发送、5 条俄语短语；草稿按人 / 店 / 记录隔离 | ozon/客户运营/* |
| 36 | `js/platforms/ozon/api-docs.js` | Ozon 页面（30 条 = 29 页 + 广告策略页内页签）接口文档条目，`Object.assign(API_DOCS, {...})` 注册 | Ozon 全模块 |
| 37 | `js/shared/platform-kit.js` | 后续 live 平台共享组件层：`pkLoad/pkSave`、`pkPaged/pkPager`、`pkChip/pkSel/pkSearch/pkPick/pkTable/pkCard/pkKpi/pkChart/pkKv/pkScopeSet`、`pkPage(p,r)` 分派、`PLAT_DO` 动作表与 `platAct`（`data-act="pf*"`）、`PLAT_RO_ACTS` 只读动作 | TikTok Shop / TEMU / SHEIN / 美客多 |
| 38 | `css/platform.css` | 共享组件层样式（`.pkTag` / `.pkBar` / `.pkStats` / `.pkChart` / `.pkCal` 等） | 同上 |
| 39 | `js/platforms/tiktok/*` | TikTok Shop（live，内容电商型，`tengo.tiktok.v1`，USD）：`platform.js` 描述符 + `data.js` + `pages.js` + `api-docs.js`；8 个一级模块 27 页（经营概览 / 商品管理 / 内容运营 / 达人联盟 / 营销活动 / 广告投放 / 订单与履约 / 财务对账） | tiktok/… |
| 40 | `js/platforms/temu/*` | TEMU（live，托管供货型，`tengo.temu.v1`，CNY）：6 个一级模块 19 页（经营概览 / 选品与报价 / 商品管理 / 备货与库存 / 订单与履约 / 财务对账）；无广告 / 联盟 / 内容 | temu/… |
| 41 | `js/platforms/shein/*` | SHEIN（live，托管供货型，`tengo.shein.v1`，CNY）：7 个一级模块 19 页（经营概览 / 供款与上新 / 商品管理 / 备货与库存 / 营销活动 / 订单与履约 / 财务对账） | shein/… |
| 42 | `js/platforms/mercado/*` | 美客多（live，多店运营型，`tengo.mercado.v1`，MXN）：7 个一级模块 21 页（经营概览（含卖家信誉）/ 商品管理 / 营销活动 / 广告投放 / 客户运营 / 订单与履约 / 财务对账） | mercado/… |

> 加载顺序：`core/icons → shared/platform-kit → platforms/{tiktok,temu,shein,mercado}/platform.js（描述符，供 navigation 读取）→ core/navigation → platforms/shopee/data → platforms/shopee/dashboard … → shared/workspace → platforms/shopee/业务模块 → core/api-docs（注册表）→ shared/api-docs-public → platforms/shopee/api-docs → platforms/ozon/data → platforms/ozon/ui → platforms/ozon/dashboard …（业务模块）→ platforms/ozon/api-docs → platforms/{tiktok,temu,shein,mercado}/{data,pages,api-docs}.js → core/app`。接口文档条目文件必须排在 `core/api-docs.js` 之后、`core/app.js` 之前。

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
| 平台店铺全量档案（240 家） | `platformShops()` | `js/platforms/shopee/data.js` |
| 营销状态 / 待处理报名数 | `mktStatus(r)`、`mkPendingCount()` | `js/platforms/shopee/marketing.js` |
| AI 自动化统计 / 待确认 | `autoStatRow()`、`autoPendingCount()` | `js/platforms/shopee/automation.js` |

**跨模块等式**：看板广告花费 = 广告投放模块 14 天合计（`report().now.ads == adAgg(adCampaigns(), 14).spend`）；看板 / 订单 / 财务的成交、退款、利润同源；金额保留 2 位小数并做 0 分母保护。

### 2.3 路由、导航与顶部范围条

- `js/core/navigation.js` 产出四部分：
  - 公共 `common`（侧栏「公共」段平铺常驻，不随平台切换）：选品与采集（选品市场 / 全球概览 / 选品商城 / 素材）、协作与管理（平台店铺 / 订单管理 / 工作空间）、系统设置（模型接入）。`素材` 路由 id 沿用 `公共/素材库`；
  - 平台 `platforms`：6 个平台标签，**全部 live**：`shopee`（菜单 `groups`）/ `ozon`（`ozonNav` 9 个一级模块 29 页，前缀 `ozon/`）/ `tiktok`（8 模块 27 页）/ `temu`（6 模块 19 页）/ `shein`（7 模块 19 页）/ `mercado`（美客多，7 模块 21 页）——后四者的 `nav` 由各自 `platform.js` 描述符 `window.TENGO_PLAT.<key>` 声明，`navigation.js` 的 `routes` 据此生成 `<key>/<分组>/<页面>` 路由（`pkPage` 分派）。Shopee 业务分组 `groups`：经营概览（含子页：经营看板 / 商品分析 / 流量分析 / 营销分析）、AI 自动化、商品管理、活动营销、广告投放、联盟营销、内容运营、订单管理、财务管理；经营明细 `details`：经营分析、店铺对比、经营诊断、待办中心（id 用 `经营中心/xxx`）。`content()` 按 `r.platform` 分派到 `business(r)` / `ozonPage(r)` / `pkPage(key,r)`；
  - **顶部平台标签条**（`app.js` `platTabs()` / `drawTabs()`；白底标签条 `.platTabs` + 底部分割线，与下方平台工具栏 `.hctl` 分开，激活标签为浅紫胶囊，与侧栏选中态一致）：浏览器式标签，`公共` 固定不可关 + 已打开的平台标签（带 ×）+ ＋ 打开平台弹层（`.platPop`，`placePop()` 用 `position:fixed` 按 ＋ 按钮位置动态定位，避免被 `.platTabs` 横向滚动裁切）。结构为 `.ptabRow` = 可横向滚动的 `.platTabs` + 固定在右侧的 `.ptabAddWrap`：标签多时滚轮（纵向滚轮映射为横滑）或按住拖动滑动，拖动后松手不触发标签点击。状态在 `state.platTabs`（已打开，默认 `['shopee']`）/ `platActive`（当前平台）/ `platLast`（各平台上次路由）/ `pubLast`（公共上次路由），内存态刷新重置；
  - `legacyRoutes` / `legacyTabs` 兼容旧链接：`公共/素材创作`、`公共/素材生成`、`公共/产品采集` → `公共/素材库` 对应 tab。
- `js/core/app.js` 的 `route()` 读当前路由 → `render()` 调对应页面函数写入 `#page`；`sidebar()` 渲染侧栏：**公共页只显示公共菜单，沿用原三分组（选品与采集 / 协作与管理 / 系统设置）**；**平台页只显示「平台 · {平台名}」+ 该平台菜单**（两段互斥，不再同屏）；切换平台 / 进出公共时侧栏回到顶部；公共页面包屑为「公共 / 分组」。
- 顶部范围条（主体 / 市场 / 店铺）：Shopee 页面范围池取 `stores`，**Ozon 页面取 `ozonShops()`**，**TikTok Shop / TEMU / SHEIN / 美客多页面取各自描述符 `shops()`（`ttShops()` / `tmShops()` / `shShops()` / `mlShops()`）**（同一组 `state.owner / market / shop`，平台页不显示 Shopee 的时间 / 币种工具），**平台店铺页取 `platformShops()`**，公共页隐藏；切页时若当前筛选值不在新范围池里会自动清空。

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

- 157 条路由每一页右下角都有一个小 `API` 按钮（`data-act="apiDoc"`），由 `js/core/app.js` 的 `render()` 统一注入 `apiDocButton(current.id)`，页面自身不用各自维护按钮；点击走 `action()` → `apiDocModal(key)`。
- 弹窗内容来自 `API_DOCS`（按路由 id 索引，注册表在 `js/core/api-docs.js`）：页面授权 / 链路、功能 → 接口 → 说明、自研 / 本地逻辑；未开放或本地模拟的能力直接写「无直接接口」或「待核对」。条目按归属拆分：公共页 → `js/shared/api-docs-public.js`（8 条，含 `公共/素材库` 三 tab）；Shopee → `js/platforms/shopee/api-docs.js`（34 条）；Ozon → `js/platforms/ozon/api-docs.js`（29 条，接口口径为 Ozon Seller API / Performance API）；TikTok Shop → `js/platforms/tiktok/api-docs.js`（27 条）；TEMU → `js/platforms/temu/api-docs.js`（19 条）；SHEIN → `js/platforms/shein/api-docs.js`（19 条）；美客多 → `js/platforms/mercado/api-docs.js`（21 条）。四个新平台接口名统一标「接口名接入开发前按官方文档核对」，页脚平台名取自描述符 `apiName`；`apiDocPlan()` 占位仅作兜底保留。
- **维护规则**：新增 / 调整功能时只改对应平台的 `api-docs.js` 条目（用 `Object.assign(API_DOCS, {...})`）；接口名、层级、限制以平台官方为准。没登记的 live 页面会显示兜底提示；回归探针会校验 157 条路由均有文档（登记条目或占位说明）。
- 原有的模块专属接口弹窗（广告「接口与规则」、财务「API 范围与口径」、订单「API 范围」、联盟「接口与口径」、内容「接口」、营销「营销工具 × API 能力矩阵」）保留，作为更细的模块口径参考。

### 2.7 多平台目录与接入约定（TikTok / Temu 等后续平台）

- **目录隔离**：每个平台一个同构目录 `js/platforms/<平台>/`（`data.js` + 各业务模块 + `api-docs.js`）；平台之间不直接引用对方的模块函数，公共能力（平台店铺、工作空间、素材、路由框架、接口文档弹窗）放 `js/shared/` 与 `js/core/`。
- **平台分派（TikTok Shop / TEMU / SHEIN / 美客多）**：四个平台按经营模式各自设计模块树，不复用 Shopee 菜单——多店运营型（TikTok Shop：内容运营 / 达人联盟前置；美客多：卖家信誉 / 客户运营）与托管供货型（TEMU：选品与报价 / 备货与库存；SHEIN：供款与上新 / 备货与库存），页面统一由 `js/shared/platform-kit.js` 的 `pk*` 组件渲染，写操作 `data-act="pfDo"` 按 `state.pf[平台]` 路由到各自 `PLAT_DO`，只读动作并入 `PLAT_RO_ACTS`。
- **参考实现**：Ozon 是第一个按本约定接入的 live 平台 —— `js/platforms/ozon/` 同构目录（data / ui / 8 个业务模块 / api-docs）、`navigation.js` 的 `ozonNav` 与 `ozon/` 前缀路由、`app.js` 里按平台取菜单与范围池、`workspace.js` 的 `content()` 分派到 `ozonPage()`、权限白名单 `OZON_RO_ACTS`（`ui.js` 定义，`app.js` 加载时并入 `RO_ACTS`）。新平台照此接入。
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
| 公共工作台 | 选品市场 / 全球概览 / 选品商城 / 素材（素材库 / 素材创作 / 作品库）/ 平台店铺 / 工作空间 / 模型接入 | `workspace.js` `app.js` | Shopee 授权流程（模拟 OAuth），不调用商品类 API | 选品货盘（36 货源）、素材库、作品库、平台店铺档案（240 家）、权限矩阵 |
| 多平台标签 | 顶部平台标签条：Shopee / Ozon / TikTok Shop / TEMU / SHEIN / 美客多（均已上线，live）切换 | `navigation.js` `app.js` `workspace.js`（`ozonPage()` / `pkPage()`）+ 各平台 `platform.js` 描述符 | 全部为本地演示数据（各自 localStorage 键）；接口名待按官方文档核对 | 六个平台各有独立模块树：Shopee / Ozon / TikTok Shop / 美客多为多店运营型；TEMU / SHEIN 为托管供货型（无广告 / 联盟 / 内容） |
| Ozon 平台（`js/platforms/ozon/`） | 9 个一级模块 29 页（按卖家经营流程排序：看数 → 自动化 → 上货 → 促销 → 投放 → 接待 → 发货 → 备货 → 算账）：经营概览（看板 / 商品分析 / 流量分析）· AI 自动化（概览 / 规则 / 执行中心 / 待人工确认 / 提醒中心 / 动作库与边界）· 商品管理（采集箱 / 在线商品（商品资料 · 价格 · 库存三视图）/ 发布记录 / 模板管理）· 营销活动（平台活动（页内 5 tab：活动 / 已加入商品 / 自动加入 / 折扣申请 / 批量策略）/ 我的促销 / 促销码）· 广告投放（页签：广告活动 / 广告策略）· 客户运营（评价 / 问答 / 聊天）· 订单与履约（履约总览 / 货件列表 / 发货交接 / 退货管理）· 仓储与供货（仓库与配送 / FBO供货单（FBO + FBP 两条链路，六状态）/ 补货计划（第 115 轮新增））· 财务对账（财务概览 / 应计明细 / 结算与提现 / 对账中心 / 利润分析） | `ozon/data.js` + 9 个业务模块（含 `automation.js`）+ `ui.js` | Seller API（Client-Id + Api-Key，一店一 Client-Id，FBO/FBS/rFBS/FBP）+ Performance API（Client-Id + Client Secret 独立凭证） | 与 Shopee 的差异：无联盟营销 / 内容运营；商品管理无全球商品层（一店一 Client-Id，采集箱一份草稿只归属一家店铺，发布按店铺拆 /v3/product/import 任务），价格 / 库存不单列一级菜单而是在线商品页内的两个视图；新增价格指数与促销限制、FBO 供货单、错误指数与发货时长考核；客户运营按店核实权限与订阅 |

### 3.1 经营概览（`dashboard.js` + `operations.js`）

- **API**：不直接对应 Shopee 接口，是对订单、广告、财务、商品数据的只读汇总（口径见 §2.2）。
- **看板**：`dashboard()` 渲染分组 KPI 块（1 主块「成交与订单」+ 3 辅块「营销与广告 / 履约与售后 / 财务与利润」共 16 格，`data-metric` 切换趋势大图）、7 / 14 / 30 天趋势（柱 = 本期、虚线 = 上期）、每日支付订单与退款、费用构成环形、商品成交额 / 店铺成交额 / 店铺利润率排行。图表复用 `ads.js` 的 `adChart` / `adDonut` / `adHBar`。
- **经营分析 / 店铺对比 / 流量分析 / 商品分析 / 营销分析**：`operations.js` 的 `analysisView` / `comparison` / `trafficAnalysis` / `prodAnalysis` / `marketingAnalysis`，商品漏斗为 曝光 → 点击 → 访客 → 加购 → 支付订单。
- **经营诊断 / 待办**：`diagnostics()` 店铺级 5 条规则（sales / adRate / margin / cvr / refunds）+ 商品级 `PROD_RULES`（pctr / pcvr / pexp），`jobs()` 按高 / 中优先级生成待办；`taskView()` / `handleOps()` 负责待办页交互。

### 3.1b Ozon 经营概览（`js/platforms/ozon/dashboard.js`）—— 多店 / 多国 / 多主体 BI 看板 + 经营分析（第 126 轮重做，第 129 轮四页细化，第 132 轮留白巡检）

- **数据口径（`data.js`）**：`ozDaily()` 生成 `OZ_HIST=28` 天 × 店铺日序列（前 14 天 + 近 14 天），每行含 `gmv / orders / cancels / returns / adSpend / adRevenue / commission / logistics / returnFee / storage / other`；`adSpend` 取 `ozCampaigns.hist / daily` 当日合计（近 14 天 = 广告投放模块 `spend`，旧缓存缺 `hist` 按 id 从种子补齐）。`ozAggValues()` → `ozReport(shops, days)` 输出 `{now, prev, daily, prevDaily}`；`ozKpis()` 为兼容包装。`ozProductGmv(shops, days)` 新增 `gmvPrev`，同店商品尾项吃余数，保证 Σ 商品成交额 = 店铺 GMV（本期 / 上期均严格相等）。
- **搜索流量（`ozTraffic` / `ozOfferTraffic`）**：`ozSearchQueries` 23 条（3 家已授权店铺全覆盖，带 `offerId` 关联商品卡），`ozQueryDaily` 用累计取整把每条按天拆到近 14 天（尾日吃余额），分场合计严格等于种子；`ozTraffic(shops, days)` 按范围 + 7/14 天窗口汇总出 `daily / tot / queries`，`ozOfferTraffic` 按 `offerId` 汇总给商品分析。
- **页面结构（第 126 轮，第 129 轮细化）**：菜单 4 页 = 经营总览（默认）/ 经营分析 / 商品分析 / 流量分析，四页统一挂 `.ozDash.ozBiz`（行间距 14px、表格 `.ozBizTbl` 1280 下不横向溢出）；旧路由 `ozon/经营概览/经营看板` 经 `legacyRoutes` 映射到经营总览。数据全部同源 `ozReport(shops, days)` / `ozProductGmv` / `ozCategoryGmv` / `ozFinProfit` / `ozTraffic` / `ozDaily()`，范围跟随顶部「主体 / 市场 / 店铺」与页内 7 / 14 天切换。
- **经营总览**（`ozBizOverview`，BI 主看板，第 129 轮重排）：结论条 `ozBizSignal` → 4 张主 KPI 卡（成交额 / 订单数 / 客单价 / 应计净额，环比胶囊 + 迷你趋势 + 点卡切换趋势大图 `data-metric`）→ 4 组 16 张小卡（流量与转化 / 广告投放 / 履约与售后 / 费用与盈利，2 列排布、≥1720 宽 4 列）→ 趋势大图（本期柱 + 上期虚线，叠订单数右轴）→ 店铺对比矩阵（成交额占比 + 环比、订单 / 客单价 / 广告花费 / ROAS / ДРР / 取消率 / 退货率 合并列 / 应计净额 / 错误指数条 + 健康状态灯，点店铺下钻 `ozBizScope`）→ 各店铺成交额走势小倍数图（**柱 = 当日成交额 + 7 日移动均线折线**，`ozBizMiniChart` 自绘 SVG，各店共享 Y 轴）→ 同行等高三组 `.ozBizRow`：国家经营摘要卡（按 `market` 聚合，点国家下钻）+ 经营漏斗（1.55:1）· 费用构成环形 + 每日订单与取消 / 退货 · 商品成交额 TOP8 + 值得关注（7 类规则异常最多 6 条，每条带直达按钮；行末 `hintTxt` 自动贴底，不再留半栏空白）。
- **经营分析**（`ozBizAnalysis`，第 129 轮补图表与细化维度）：从成交额到预估利润公式链 + **利润瀑布图** `ozBizWaterfall`（成交额 → 退款 → Ozon 费用 → 应计净额 → 广告花费 → 采购成本 → 预估利润，左图右表 `.ozBizSplit`）→ 成交额环比增量拆解 `ozBizContrib`（按店铺 / 按国家 / 按**二级类目**三列条，类目超 7 项归「其他」，Σ 增量 = 整体增量）→ **多店成交额走势多折线**（每店一条线，`adChart` 多条 line）→ 多店对比（9 指标切换：排名 + 排名变化 + 占比 / 对均值 + 14 天迷你折线，合计行）→ 同行等高：一级类目占比环形 + 周度成交额与订单（柱 + 订单线）→ **类目 × 店铺成交额矩阵** `ozBizCatMatrix`（二级类目为行 × 各店成交额 + 占该店 + 二级类目合计 / 占比 / 上期 / 环比 / 增量 + 合计行）→ 国家对比表 → 周度对比表。
- **国家维度口径**：国家 = 店铺 `market` 字段聚合（跨境电商业态统一按结算币种 RUB 展示；同一站点可由不同主体开店）；待授权店不进任何统计与筛选。
- **商品分析**（第 129 轮重做）：4 张静态 KPI 卡（在售商品卡 / 动销率 · TOP10 成交额贡献 + TOP3 · 价格指数不利个数与成交额 · 零库存 / 曝光浪费）→ 洞察条（动销率、头部集中度、有利 vs 不利指数件均产出对比、待处理三项）→ 同行等高：类目成交额占比环形 + **价格指数分布双条**（每个指数分段「商品数占比 vs 成交额占比」两条 + 件均产出，`.ozIdxDist`）→ **商品成交额帕累托** `ozBizPareto`（TOP10 柱 + 累计占比线，右轴 0–100%）→ **店铺 × 一级类目成交额矩阵**（含合计行与主力类目）→ **商品体检** TOP5（规则：价格指数 ≥ 1.30 → 零库存 → 曝光 ≥ 5,000 且 CTR < 2.2% → 暂无评价，双列 `.ozBizDx--2`）→ 商品明细表（9 列：商品卡含审核 badge / 店铺 / 价格指数 / 售价 / 可售库存 / 搜索曝光 · 点击 / CTR · 下单 / 成交额 / 建议；筛选 · 排序 · 搜索 · 分页 10 条不变）。
- **流量分析**（第 129 轮重做）：4 张静态 KPI 卡 → 洞察条（CTR / 点击→下单、店铺间 CTR 最高 / 最低、TOP1 与 TOP3 商品卡曝光集中度、待优化词数与浪费曝光）→ 曝光与点击双轴趋势 → 同行等高：流量漏斗（三环节同量纲 + 脚注三段数字：搜索成交额 / 搜索客单价 / 占店铺成交额）+ **各店铺搜索流量表现表**（1:1.6 宽：搜索曝光 + 占比条 / CTR / 下单 + 点击→下单 / 搜索成交额 + 占该店，含合计行）→ 同行等高：商品卡搜索曝光排行 TOP10 + **搜索词诊断**（高曝光低点击：曝光 ≥ 8,000 且 CTR < 2.5%；高点击低转化：点击 ≥ 300 且点击→下单 < 3%，各列前 3 并给动作建议）→ 搜索词明细表（排序 · 搜索 · 分页不变，诊断列同规则）。
- **留白巡检（第 132 轮）**：用无头 Chrome 按「全部 / 单店 / 单市场 × 4 页 × 1440 / 1280」逐张 `.card` 量底部空白：`ozBizShopTrends` 单店时不渲染（避免单柱拉通整行）；`ozBizAlerts` 返回 `{list,passed}`，经营总览「值得关注」不足 4 条时用绿色 `.ozBizAlert.ok`（巡检通过项：退货待决策 0 / 零库存 0 / 价格指数无不利 / 各店错误指数最高值 / 各店 ДРР 最高值 / API Key 最早到期）贴底，hint 说明绿色行口径；商品成交额排行补 3 格 `.ozBizFnFoot`（TOP8 占成交额 / 其余 N 个有成交商品占 / 有成交商品卡数）+ 口径 hint；流量分析搜索词诊断每组 `slice(0,2)` 与曝光排行卡等高，单店时曝光排行补说明。复测四页所有卡片底部空白 ≤19px（仅分组 KPI 卡 17px）。
- **图表复用**：`adChart` / `adHBar` / `adDonutBox` 悬停由 `ads.js` 全局监听统一接管，Ozon 自写 `ozDonut()`（金额走卢布口径）与 `ozFunnel()`，配色按 Ozon 品牌蓝 `#005bff`；`ozonAct` 新增只读动作 `ozSort`（并入 `OZON_RO_ACTS`）；`ozonPage` 切页时重置 `ozIdxF / ozPSort / ozQSort`。

### 3.1c Ozon 商品管理 · 采集箱（`js/platforms/ozon/products.js` + `ui.js` + `data.js`）

- **口径（与 Shopee 的差异）**：Ozon 没有「全球商品」父层 —— 一店一 Client-Id、一份 Seller API Key，`offer_id` 在店铺内唯一，因此一份草稿只归属一家店铺；发布走店铺级 `/v3/product/import` 异步任务，轮询 `/v1/product/import/info` 回写，成功生成商品卡「审核中」，再「查询审核结果」转「已上架」。流程：认领（公共素材库 / 选品商城）→ 编辑完善 → 预检 → 发布（`ozPubSubmit` 建发布任务）→ 发布记录（处理后自动结算 / 重新查询结果 / 失败重发）→ 在线商品审核（服装 / 鞋靴类目草稿在编辑弹窗「尺码表」区块选尺码表模板；也可把草稿「存为模板」到模板管理）。**没有「导入任务」页**：采集箱 → 发布 → 发布记录，无全球商品层（与 Shopee 的「导入任务」页不同，详见 §3.1d）。
- **版式**：`dxHead` 标题行 + `.dxPills` 状态页签（带数量与状态提示 title：全部 77 / 编辑中 15 / 待发布 15 / 发布中 12 / 部分成功 11 / 发布失败 12 / 已发布 12，每个状态筛选都超过 1 页）+ `.dxFilters`（搜索 / 店铺 / 来源）+ 定宽表格（第 74 轮：与在线商品同一套 `ozOlCard / ozOlTbl` + colgroup，`min-width:1104px`；第 96 轮列宽：勾选 40 · 商品 auto≥264 · 店铺 126 · 售价 116 · 库存 116 · 负责人 82 · 状态 136 · 操作 196；商品列 = 缩略图 + 商品名 + 草稿 ID/offer_id/来源标签一行 + 类目行（缺主图红字）；店铺列 = 门店 + 履约模式标签 + 主体；售价固定「现价 / 划线 / 最低」三行；负责人只列负责人，认领人不同才补一行；状态用 `ozOlState` 胶囊，失败原因 2 行截断 + 任务号）+ `.bulkDock` 批量条 + `ozPager`（每页 10 / 20 / 50，默认每页 10，全部共 8 页、每个状态页签 2 页）。状态派生：`ozDraftState(d) = d.pubState || (ozDraftErrors(d).length ? '编辑中' : '待发布')`；旧缓存 `导入中/导入失败/已导入` 经 `OZ_DRAFT_ST` 映射为 `发布中/发布失败/已发布`。
- **编辑商品弹窗（左右分栏）**：`ozDraftEditModal()` 使用宽弹窗 `ozEdDlg`。左栏 `.ozEdSide`（262px，sticky）：发布目标卡、发布预检卡（`ozDraftPreflight`）、模板卡（展示草稿来源 `tplId / tplName`，可「存为模板」`ozDSaveTpl`）、发布任务卡（`taskId` + `ozTaskDetail`）、流转记录（前 8 条）。右栏 `.ozEdMain` 7 个 `.ozEdSec`：① 基本信息与类目（名称 / offer_id / 品牌 datalist；类目为与 Shopee 采集箱同款的**两级级联面板** `ozCatPickerHtml()`（`catBox` 触发 → `catPanel` 左列一级类目 / 右列叶子类目带 type_id；`ozCatOpen / ozCatL1 / ozCatClose` 开合与切换一级，用 `ozDraftFormSnap()` 快照回填不丢输入；点叶子 `ozDCatPick` 才切换并重载属性））；② 类目属性（**跟随类目**：`ozAttrControl()` 按类型渲染下拉 / 是·否 / 数字 / 文本，必填标红，名称跟随商品名称）；③ 商品规格与 SKU（与 Shopee 同款 **规格维度 → SKU 组合**：`tier[]` 最多 2 个规格 `{name, options[]}`（每规格 ≤20 个值，`ozDTierAdd / ozDTierDel / ozDTierOptAdd / ozDTierOptDel / ozDTierClear`，规格值输入框回车或逗号添加，组合 ≤60），`ozSkuGen()` 按笛卡尔积自动生成 `skus[]`（`tiers / spec / offerId / price / stock / barcode`，增删规格值时按组合精确 / 前缀匹配保留已填货号价格库存并生成不碰撞的 offer_id），`ozDSkuGen` 手动重算、`ozDSkuDel` 删行；不开启规格则单规格直接按 offer_id / 售价 / 库存发布，SKU 表隐藏；有变体时预检追加货号格式 / 不重复 / 价格库存 3 项）；④ 媒体（`#ozDImgGrid` 主图角标 / 设为主图 / 移除 / 本地上传 canvas 压缩 640 JPEG dataURL，最多 10 张）；⑤ 价格（售价 / 划线价 / 最低价）；⑥ 物流与库存（发货仓 / 库存 / 重量 / 长宽高）；⑦ 服装 / 鞋靴类目才有「尺码表」区块（`ozCatNeedsSizeChart(cat)`：`#ozDSc` 下拉列启用中且类目 / 店铺匹配的尺码表模板，保存 `sizeChartTplId`）；⑧ 商品详情（`desc` HTML 文本框 + 预览 `ozDDescPreview` / `ozDescHtml()` 白名单标签）。规格草稿与模板共用同一套规格/SKU 组件：`ozTierEditorHtml(tiers, pre, acts)`（草稿 pre=`oz`、商品模板 pre=`ozTf`）、`ozTierReadDom / ozSkuComboGen / ozTierInner`。
- **在线商品编辑（`ozOnlineEditModal`）**：同一级联面板可换类目（`ozOECatOpen / ozOECatL1 / ozOECatClose` 开合，`state.ozOEOffer / ozOECat` 等状态 + `ozOnlineEditSnap()` 快照；`ozOECatPick` → `state.ozOECat`，属性按新类目重载，保存后 `p.cat` 更新并重新进入「审核中」）；SKU 规格只读展示（单规格提示）；商品详情 `p.desc` 可编辑。 第 78 轮：编辑弹窗加媒体上传（`ozOEImgs` / `ozOEImgMain` / `ozOEImgDel`，`ozDraftImgAdd(files,target,refresh)` 共用压缩逻辑）、左侧保存校验 `ozOESideCheck()` 随输入实时重算；保存先写入名称与品牌（品牌空回退「Нет бренда」）再按类目字典校验必填属性，换类目清空旧属性；商品卡缩略图与占位图按类目配色 + 图标（`ozCatIcon` / `ozImgTile`）；库存视图数字列右对齐；低库存样本 `BL-MSE-W1` / `BL-SNH-S2`。
- **在线商品操作口径（第 67 轮）**：商品卡操作 / 勾选 / 调价记录统一用「店铺|offer_id」组合键（`ozPk(p)` / `ozP(key)`，`offer_id` 只在店内唯一；纯 `offer_id` 仍兼容）；建议价 `ozSuggestPrice(p)` 不低于促销限制（最低价），兜底由 `ozSuggestFloored(p)` 标记，兜底后不低于现价则不给建议；改价弹窗与编辑弹窗同样校验「划线价 ≥ 售价」；改库存弹窗默认选中第一个卖家仓并随仓位切换带出该仓库存（FBO 只读仅展示）；商品资料视图支持排序（`state.ozPfSort`）、勾选批量提交审核 / 批量归档（`ozPfBulkReaudit` / `ozPfBulkArchive`）、行内操作收敛为「详情 / 编辑 / 更多」，`ozProductMoreModal` 按审核状态给出改价·改库存·查询审核结果·提交审核·归档·恢复上架（`ozUnarchive` → 审核中）；三个视图共用勾选集 `state.ozPick`（切视图保留）；库存视图的可售库存与零库存 / 低库存口径只统计「已上架」，审核中商品卡仅列示并标注「不计入可售库存」；`ozPage` 每页条数支持 10 / 20 / 50 切换（`state.ozPs`，`ozPager` 显示下拉）。第 70 轮重排布局：三视图统一单行工具栏 `ozOlBar`（左侧状态胶囊 `.ozOlChips` + 右侧排序下拉 `select[data-ozsortf]` 与定宽 230px 圆角搜索框），表格改用固定列宽 `ozOlTable`（`table-layout:fixed`，操作列行内 `.ozActs` 不再竖排，价格指数并入售价列，去掉媒体/评价独立列），行高由约 109px 收紧到约 61px。在线商品「编辑商品」弹窗第 71 轮改回与采集箱 / 商品详情同款 `ozEdDlg` 左右分栏：左侧 商品卡概况 / 保存校验（名称、售价、划线价 ≥ 售价、售价 ≥ 最低价、必填属性）/ 价格与库存 / 调价记录；右侧 6 个 `ozEdSec` 分块（基本信息与类目 → 类目属性 → SKU 规格 → 价格 → 库存 → 商品详情）。 第 72 轮行样式对齐 Shopee 在线商品：`ozOlProd`（42px 缩略图 + 两行商品名 + offer_id code / SKU 标签 / 类目）、`ozOlShop`（店铺代号方块 + 履约模式胶囊）、`ozOlPrice`（售价 + 指数胶囊 + 划线/最低）、带圆点状态胶囊 `ozOlState`，操作列主按钮 `ozOlEdit`（编辑 / 改价 / 改库存）+ 次按钮 `ozOlQuick`（改库存 / 重新提交 / 采纳建议价 / 详情）+ 「⋯」更多；`ozSearchBox` 统一带搜索图标 `.ozSearchIco`。 第 97 轮：「商品资料」视图操作列改为 编辑 / 查询 / ⋯ 三段——审核中行的「查询审核结果」收短为「查询」（`title` 保留完整动作与接口），操作列 180px；「⋯」与商品详情弹窗里仍是完整文案。 第 98 轮：三视图行内操作统一「1 主（`.ozOpr--pri`）+ 1 次（`.ozOpr--sec`）+ ⋯（`.ozOpr--more`）」，其余收进更多弹窗；`ozProductMoreModal` 改为摘要条 + 分组菜单（商品维护 / 审核与状态 / 查看）；改价、改库存、批量改价、批量库存、批量采纳建议价统一「摘要条 + `.ozFormGrid` 表单 + 字段级校验 `.ozFldErr` + 影响说明 + 取消/主按钮」，归档 / 恢复上架 / 批量归档 / 批量恢复上架 / 批量提交审核 / 批量采纳建议价补二次确认弹窗；商品卡新增 `barcode / stockWarn / createdAt / updatedAt`（`ozProductFull` 派生、旧缓存补齐，`ozStockWarn / ozIsLow` 读警戒线），编辑弹窗增至 8 块（新增「物流与包装」重量与尺寸 + 条码 + 库存警戒线，体积重 / 计费重实时计算）。 第 100 轮逐按钮复核补丁：改价 / 改库存弹窗增加「改价后 / 修改后合计」实时预览与提交按钮禁用态（`ozPriceLive / ozStockLive`）；批量改价按调价方式重算单位文案、字段备注与逐项「现价 → 新价 / 跳过原因」，批量仓位库存切换仓位实时重算命中与跳过（`ozBulkPriceState / ozSBulkModal / ozSBulkPreview`）；采纳建议价、重新提交 / 提交审核改为确认弹窗（后者带保存校验清单，未通过时主按钮为「去编辑补齐」）；编辑弹窗保存改为字段级标红 + 滚动聚焦（`ozMarkErr`），保存校验清单新增「库存警戒线 / 分仓库存」两项；⋯ 弹窗对被拒商品补 改价 / 重新提交审核；只读角色三视图行内只留「查看详情」、⋯ 与详情弹窗不给写操作、批量条计数 0 的按钮禁用；导出 CSV 补 条形码 / 低库存警戒线 / 上架时间 / 最近更新。；第 133 轮：商品资料视图行内操作对「已上架 / 审核中且含卖家仓（FBS / rFBS）」的商品直接给出「改库存」（`ozStock`，已上架行 = 编辑 / 改价 / 改库存 / ⋯），只有 FBO / FBP 只读仓的商品不给行内按钮，「⋯ 更多」的「商品维护」组始终显示「改库存」——可改时进改库存弹窗，只读仓时置灰并写明「只读：FBO / FBP 仓由平台管理，无卖家仓可改」；资料视图操作列宽 192 → 238px（售价 / 库存 / 状态列同步略收，1280 下仍不横向溢出）。
- **在线商品审计补丁（第 79 轮）**：三视图表头 `ozOlPickAll` 全选当前页（含 `.ozCk` 单元格样式）；库存视图「零库存 / 低库存」筛选与 chip 计数均只含 `已上架` 且 `p.stocks` 判空；切换视图清空 `state.ozPick`，批量改库存只处理 `已上架 / 审核中`，批量采纳 / 提交审核 / 归档只移除实际操作过的勾选；改价、改库存、编辑弹窗的划线价 / 最低价 / 仓位库存统一校验（非负整数、0 表示清除、非法时弹窗不关闭且编辑整单不保存）；被拒 / 草稿重新提交审核先经 `ozMissingAttrs(p)` 必填属性校验。接口口径：商品列表 `filter.visibility` + `total_items`（`total` 已下线）、价格仅 `/v5/product/info/prices`、库存读取 `/v4/product/info/stocks` + `/v2/product/info/stocks-by-warehouse/fbs` + FBO `/v1/analytics/stocks`、库存更新单次 ≤ 100 对仅 FBS / rFBS。演示模拟口径：`p.idx` 与促销限制为本地派生字段改价不重算、审核结果本地 `ozAuditPoll` 模拟、`p.skus` 变体只读不联动。
- **在线商品批量操作（第 80 轮）**：资料视图 = 批量提交审核 / 批量归档 / 批量恢复上架（仅归档 → 审核中，`/v1/product/unarchive`）/ 批量改价 / 批量改库存 / 批量导出；价格视图 = 批量采纳建议价 / 批量改价 / 批量导出；库存视图 = 批量设置仓位库存 / 批量导出。批量改价 `ozOlBulkPrice` 支持统一售价与按比例调整（四舍五入到 ₽），可同时统一划线价 / 最低价（留空不改、0 清除），逐条校验「新售价 > 0、划线价 ≥ 新售价、新售价 ≥ 最低价」，不满足跳过并保留勾选，售价变化写调价流水；批量改库存仅更新有该仓位的已上架 / 审核中商品，其余保留勾选；批量导出为带 BOM 的 CSV（`ozon_在线商品_<视图>_<日期>.csv`）。
- **批量操作**：批量发布（仅待发布，每份草稿各建一条发布任务 `ozPubSubmit`）、批量改价、批量改库存、批量导出 CSV（表头含「发布任务」）、批量删除、全选当前页（跨页保留）；只读角色隐藏勾选框与批量条。
- **预检（第 69 轮）**：`ozDraftPreflight` 追加属性字典校验（有字典的类目属性值必须命中 `OZ_ATTR_VALUES`），失败任务重发前必须预检 0 错。
- **图片落地**：草稿 `d.images[0]` 为 `data:` / `http` 时列表缩略格与弹窗网格直接渲染 `<img>`（`ozImgIsFile` / `ozImgThumb`）；公共素材库货源只有图标没有真实图片文件，故媒体区只做本地上传，不做「从素材库选图」。

### 3.1d Ozon 商品管理 · 发布记录 + 模板管理（`js/platforms/ozon/publish.js` + `templates.js`，第 69 轮）

> 去掉了旧的「导入任务」页（`IMP-*` 拆条回写的模型），改为与 Shopee 同颗粒度的「采集箱 → 发布 → 发布记录」链路 + 「模板管理」，Ozon 无全球商品层（模板管理有独立的「尺码表模板」页签，不是商品尺码表页）。

- **发布记录（`ozPublishPage`）**：有效状态 `处理中 / 待核实 / 部分成功 / 失败 / 审核中 / 已上架 / 被拒`（第 81 轮：任务成功后的状态取自商品卡当前审核态，`ozPbState` / `ozPbCard`，与在线商品同源；`OZ_BADGE`：审核中 `info`、已上架 `ok`、被拒 `bad`），一份草稿 = 一家店一次 `/v3/product/import` 提交 = 一条 `PB-xxxx` 任务（`ozDb.publishTasks`，`seq.task`）。顶部 `tkHead` + 口径 details、`tkBand`（全部 + 六状态数字格 3 列 × 2 行 + 近 7 天发布量折线）、`tkFilters`（`data-ozq` 搜索 / 店铺 `data-ozpshop` / 提交人 `data-ozpuser` / 时间 `data-ozprange`：1 = 12-16、3 = 近 3 天、7 = 近 7 天 / 清空 `ozPubClear`）、`tkTable`（勾选 `data-oztpick` · 提交时间 / 耗时 `ozTaskDur` · 任务 / 次数 · 商品 / offer_id · 店铺 / Client-Id · 提交人 · 结果与下一步 · 操作）、`bulkDock`、`ozPager`（每页 10）。
  - **多规格发布** 单店草稿 → 逐变体检查货号、最低价与整数库存 → 一条本地逻辑任务 → 按 offer_id 核对逐 SKU 导入结果（成功 / 失败 / 处理中 / 待核实）→ 已成功独立建卡，保留原卡及审核状态 → 先查询未确认结果，再仅重发勾选且确认失败的货号。示例 PB-ARC 已有 2 成功 2 失败；OD-LOFT 从待发布开始模拟正常、超时待核实、暂时失败及条码冲突。DEMO 错误码属于本地演示，不是平台错误枚举。实际每次调用 /v3/product/import 的 task_id 应独立存档，按 offer_id 查询并关联历史，不把本地聚合编号冒充平台 task_id。
  - **库存边界** FBS / rFBS 按履约模式模拟库存，接入时须细化到 warehouse_id。FBO / FBP 计划数量不直接转可售，FBP 写入权限待核对。定价按人民币成本乘演示汇率，折扣预留只计一次，历史报价需重新试算。
  - **单规格及旧任务状态流转（本地模拟）**：`ozPubSubmit(drafts)` 每份草稿建一条任务（状态 `处理中`，草稿 `pubState='发布中'`，`taskId` 回写）→ `ozPubKick()` 1.5s 后 `ozPubSettle(t)`：处理中 / 待核实 → 若草稿存在且预检有错则 `失败`（`PREFLIGHT_FAILED`，详情标注「本地预检未通过，未真正提交到平台」），若旧任务缺草稿/关联、已有同货号卡片或多规格缺逐条回执则保留待核实、禁止整批重发；其余验证通过的单规格任务成功并 `ozProductFull` 新建商品卡（`audit='审核中'`，草稿 `已发布` 并写流转记录）。列表不存审核快照：`审核中 → 已上架（分配 SKU）/ 被拒 / 归档` 直接读商品卡，在线商品里的查询审核 / 重新提交 / 编辑 / 归档操作自动回显到发布记录。`处理中 / 待核实` 只能「查询结果」，确认失败后才能「重新发布」（`attempt+1`，重发前把上一次记入 `tries` 并保留 `firstAt`，详情有「历次提交记录」）；`审核中` 行给「查询审核结果」（`ozAuditPoll`），`被拒` 行给原因 + 「重新提交审核」（`ozReaudit`），均复用在线商品的 `ozCardAuditApprove` / `ozReaudit`，不会重跑已成功任务。
  - **操作**：`ozTaskQuery`（单条重查）、`ozTaskRetry`（仅失败：草稿缺失 → 提示；预检有错 → 弹窗列错误 + 去编辑；否则重发）、`ozTaskDetailModal`（任务 · 失败原因与修复指引 / 审核被拒提示 · `/v3/product/import` → `/v1/product/import/info` → `/v3/product/info/list` 三步（通过 / 被拒标 ✓ / 红）· 历次提交记录 · 请求参数快照 · `error_code` 技术信息 · 按钮重查 / 重发 / 查询审核结果 / 重新提交审核 / 查看商品卡 / 编辑草稿）、批量 `ozTaskBatchRetry/Do`（只重发「草稿存在且预检通过」的失败任务，其余跳过并保留勾选）、`ozTaskBatchQuery/Do`（处理中 / 待核实走 `/v1/product/import/info`，审核中走 `/v3/product/info/list`）、`ozTaskBatchExport`（CSV，导出有效审核态 / SKU / 被拒原因）、`ozTaskClearPick`。
  - 采集箱操作列（第 96 轮）固定「主操作 + 次操作 + ⋯」三段，由 `ozDraftActs(d)` 统一给出，状态与操作一一对应：`编辑中` → 完善 / 详情；`待发布` → 发布 / 编辑；`发布中` → 查询结果 / 任务；`部分成功` → SKU 结果 / 商品卡（无卡时详情）；`发布失败` → 重新发布 / 编辑；`已发布` → 再发布 / 商品卡（状态列附「商品卡已上架 / 审核中 / 被拒」）。`⋯` 只放查看货源、草稿详情、复制为新草稿（已发布 / 部分成功改为「再次发布（选店铺）」；发布中不给复制 / 删除）、删除草稿（已发布 / 部分成功 / 发布中锁定时不给）；`失败原因` 仍可直达任务详情。
  - **已发布后再发布（第 96 轮）**：`ozDRepublishModal`（`ozDRepublishModal` / `ozDRepubDo` + `ozRepubPlan` / `ozOfferNext` / `ozOfferTaken`）列出 3 家已授权店铺，标明「offer_id 沿用 / 本店已占用自动改为 `xxx-2` / 该店已有同货号自动顺延」；可多选店铺一次生成多份新草稿（复制类目属性、主图、价格、规格，清空 `taskId / pubState / productOfferId`，按目标店重映射发货仓，写流转「由 OD-xxxx 再次发布至 店铺」），新草稿置顶在「全部」第一页且预检通过 → 直接「待发布」。部分成功草稿同样可用（成功变体货号已建商品卡会自动顺延，失败变体沿用原货号）；只重发失败变体仍走「SKU 结果」。原已发布草稿的商品卡维护（改资料 / 改价 / 改库存 / 重新提交审核）在「在线商品」。
  - **采集箱按钮与表单复核（第 101 轮）**：所有由按钮弹出的表单统一为「摘要条 `ozDlgHero` + 指标 `ozDlgMeta` + 两列字段 `ozFormGrid` + 字段级校验 `ozFldErr` + 影响清单 `ozDlgPicks` + 说明 `ozDlgNote`」并真实完成按钮语义：
    - 新建草稿 `ozDraftNewModal / ozDNewDo`：目标店铺 + 商品名称 + 卖家货号 + 类目（选填）表单，名称必填 / offer_id 格式与店内唯一实时校验（`ozDraftNewLive`），未创建前取消不留空草稿；创建后写类目属性「名称 / 品牌（Нет бренда）」并直接进编辑弹窗。
    - 复制为新草稿 `ozDraftCopyModal / ozDraftCopyDo`（`ozDraftCopyLive`）：填新名称 + 新 offer_id（默认按占用顺延 `xxx-2`，格式 / 同店唯一实时校验），同店铺复制类目属性 / 规格 SKU / 主图 / 价格 / 库存 / 详情，变体货号一并重新分配（避开新主货号），清空 `taskId / pubState / failReason / productOfferId`，创建后直接进编辑弹窗。
    - 再次发布 `ozDRepublishModal`：offer_id 不可分配的店铺复选框置灰（`.ozRepubRow:has(input:disabled)`），`.ozDRepubRow` 仍逐店标明沿用 / 顺延。
    - 删除草稿 `ozDraftDeleteModal / ozDDeleteDo`、批量删除 `ozDraftBpDeleteModal / ozDBatchDelDo`：改为弹窗确认（原 `confirm()` 去掉），列出 offer_id / 任务 / 流转条数 / 将删除与跳过的草稿。
    - 批量改价 `ozDraftBpPriceModal`：同一套 `ozDraftBpPricePlan()` 驱动实时预览与提交——按比例 / 统一固定售价，逐份显示 `现价 → 新价` 或跳过原因（锁定 / 未定价 / 低于最低价），非法输入字段级报错并禁用确认；低于最低价的保留勾选，锁定 / 未定价移出勾选。
    - 批量改库存 `ozDraftBpStockModal`：逐份列出草稿当前发货仓与现库存 `现库存 → 新数量`（`ozDraftBpStockPlan / Preview`），只处理有效 FBS / rFBS 仓且未锁定的草稿（FBO / FBP 只读跳过并保留勾选），数量必须为非负整数；提交同步写主商品与全部变体。
    - 批量发布 `ozDraftBpPubModal / ozDBatchPubDo`：先确认再提交，列出将提交的「待发布」草稿与跳过项及原因（编辑中待完善 N 项 / 发布失败请行内重新发布 / 发布中 / 部分成功用 SKU 结果 / 已发布可再发布）。
    - 更多操作 `ozDraftMoreModal` 改 `ozMoreMenu` 分组（查看 / 流转 / 危险操作，单行图标 + 标题 + 说明，删除独立危险配色）；草稿详情 `ozDraftDetailModal` 顶部加摘要条，底部按状态给下一步（去完善 / 发布 / 查询结果 / SKU 结果 / 重新发布 / 再发布）+ 商品卡；发布确认弹窗 `ozDraftPublishModal` 顶部加摘要条；编辑弹窗「预览渲染效果」按钮切换为「收起预览」。
    - 编辑弹窗「存为模板」`ozDSaveTplOpen / ozDSaveTplBack`：先把未保存的表单 / 图片 / SKU / 规格快照到 `ozEditSnap / ozEditSkus / ozEditTiers`，模板弹窗按钮为「返回编辑 / 创建模板」（`ozTplDlg` 支持自定义取消动作），两者都回到编辑弹窗且未保存修改保留。

- **模板管理（`ozTemplateCenter`，第 99 轮重构）**：四页签 `商品模板 / 尺码表模板 / 物流模板 / 定价模板`（`OZ_TPL_TYPES`，`.tpTabs` 4 列）+ `tpHead` + `details.tpNote` 口径说明 + 列表（搜索 `data-ozq` / 状态 `data-oztplst` / 勾选 `data-oztplpick` + `ozTplPickAll` / 批量 启用 · 停用 · 复制 · 删除 / 分页 10）。**本地模板**（Ozon Seller API 无模板 CRUD，页内 `apiBanner` 明示）；商品模板只存引用槽 `logisticsTplId / pricingTplId / sizeChartTplId`（不存副本），改一次被引用模板，引用它的商品模板与下次创建的商品自动生效。**去掉「套用模板」概念**：模板不写入已有草稿，只能「按模板创建商品」（新草稿）；反过来采集箱草稿可「存为模板」。操作列：商品模板「创建商品（主）+ 编辑 + ⋯ 更多（复制 / 停用·启用 / 删除）」，尺码表 / 物流「编辑（主）+ ⋯」，定价「试算（主）+ 编辑 + ⋯」；`ozTplMoreModal` 每个操作都写明后果；删除保护：被商品模板引用的物流 / 定价 / 尺码表模板不可删（`ozTplRefUsers`，提示引用方模板编号，可停用；批量删除自动跳过并保留勾选）。
  - **商品模板编辑器**（`ozTplProdOpen / ozTplProdModal / ozTplProdSave`，与采集箱「编辑商品」同骨架 `ozEd` + `ozEdDlg`）：左栏 `.ozEdSide`：模板名称 / 状态 / 模板元信息（编号 · 版本 · 已创建草稿数）/ 适用店铺（不勾 = 全部店铺）/ 引用模板（物流 `#ozTLg`、定价 `#ozTPr`、尺码表 `#ozTSc`，`data-oztfref` change 走 `ozTplProdRefChange` 只改引用并重渲染，引用物流模板时带出其重量 / 尺寸）/ 保存校验（`ozTplProdChecks` 实时项：名称、商品名称、类目、必填属性、SKU 货号不重复、引用是否可用）。右栏 8 块：① 基本信息与类目（商品名称 `ozTTitle` / 货号前缀 `ozTPrefix` / 品牌 / 类目两级级联面板 `ozCatPickerHtml` 走 `ozTfCatOpen / ozTfCatL1 / ozTfCatPick / ozTfCatClose`，可留空 = 不限类目）；② 类目属性（按选定类目字典渲染，名称 / 品牌取基本信息）；③ 商品规格与 SKU（`ozTierEditorHtml(rec.tier,'ozTf',…)` 规格维度 ≤2 → 自动生成 SKU 组合 `ozSkuComboGen`，SKU 表 `#ozTfSkuBody` 列 规格值 / 预设货号 / 采购成本 ¥ / 售价；不开启则单规格一个采购成本）；④ 主图（`#ozTfImgGrid`，`ozDraftImgAdd` 本地上传压缩，`ozTfImgMain / ozTfImgDel`）；⑤ 价格（预设售价 / 划线价 / 最低价；引用定价模板时提示创建时按成本重算，划线价 1.3× 最低价 0.85×）；⑥ 物流与库存（引用物流模板时显示只读解析值；否则可填发货仓 / 库存 / 重量 / 长宽高）；⑦ 尺码表（引用信息，创建时仅服装 / 鞋靴类目写入）；⑧ 商品详情（`#ozTDesc` + `ozTfDescPreview` 预览）。保存校验必填属性、划线价 ≥ 售价、售价 ≥ 最低价、SKU 货号唯一等，编辑 `version+1`；新建编号 `ozTplNextId` 按段顺延 TP-1xx / 2xx / 3xx / 4xx。
  - **按模板创建商品**（`ozTplCreateModal / ozTplCreateDo`）：目标店铺复选框（仅模板适用店铺可勾，默认全选）→ 预览将写入的字段（名称 / 类目属性 / 规格 SKU / 主图详情 / 价格 / 物流 / 尺码表）→ 确认后每勾选店铺各生成 1 份采集箱草稿（`OD-` 新号，来源「模板创建」，置顶，状态按预检派生）：`offer_id = 货号前缀-NN`（店内查重顺延）、变体 SKU 货号 `主货号-NN`（保留模板预设货号若不冲突）；类目属性带名称 / 品牌；单规格按定价模板 `calc(cost)` 算售价并写划线价 1.3× / 最低价 0.85×，变体逐 SKU 按成本算价并取最高价写划线 / 最低价；物流写重量 / 尺寸 / 仓库（物流模板绑定的仓库不属目标店改用该店默认仓并提示）；尺码表仅服装 / 鞋靴类目且类目 / 店铺匹配才写入；引用的物流 / 定价 / 尺码表模板已停用时跳过并提示；结果弹窗 `ozTplCreatedModal`（每行「继续编辑」→ `ozDEdit`、去采集箱）。草稿新增 `tplId / tplName / sizeChartTplId`（旧缓存补默认空值）。
  - **尺码表模板**（`ozScOpen / ozScModal / ozScSave`，同一套 `ozEdDlg` 左右分栏）：适用类目（服装 / 鞋靴叶子类目，`OZ_SIZECHART_CATS = 服装 / T恤、鞋靴 / 运动鞋`；留空 = 不限类目通用，不自动挂到预检）+ 适用店铺；右侧 尺码维度列（`#ozSCCols`，逗号分隔 ≤8 列，`data-ozsccols` change 走 `ozScColsChange` 重建列并保留已有行值）、尺码行表格（`tr[data-scrow]` 尺码值 + 各维度数值 / 区间，`ozScRowAdd / ozScRowDel`，≤60 行）、说明。种子 TP-401 服装 T 恤（5 行 3 列）/ TP-402 运动鞋（10 行 2 列）/ TP-403 停用通用 / TP-404 童装 T 恤（仅 shop 0）；编号 TP-4xx。
  - **采集箱「存为模板」**（`ozDSaveTplModal / ozDSaveTplDo`）：把草稿的名称 / 品牌 / 类目与属性 / 规格 SKU（采购成本取 SKU cost，缺省用 `source.cost`）/ 主图 / 价格 / 物流与库存 / 尺码表 / 详情存成新商品模板（适用类目 = 草稿类目，适用店铺 = 全部店铺，货号前缀 `ozTplOfferPrefix(d.offerId)`），草稿写流转记录，新建草稿若被锁定（发布中）则不提供入口。
  - **物流模板**：重量（0–25kg）、包装尺寸（cm）、发货仓 `warehouseId`（不属目标店铺则改用该店默认仓并提示）、说明。**定价模板**：公式 `售价 ₽ =（采购成本 ¥ + 固定成本 + 国内运费 + 包装 + 头程 + 目标利润）× 13.33 ÷（1 − 佣金 − 收单 − 广告 − 折扣预留 − 目标毛利）` 后按取整规则（10₽ / 1₽ / .90 尾数）；`ozTplCalcModal` 按采购成本实时试算。
  - **按钮与表单复核（第 100 轮）**：`ozTplDlg` / `ozTplConfirm` / `ozTplCheckBox` / `ozTplCheckRefresh` 统一左右分栏、左侧保存校验实时刷新与二次确认。物流 `ozTplEditModal` 改 `ozEdDlg`：重量尺寸即时算体积重（÷6000）与计费重、发货仓单选卡片 `ozTplWhPickHtml`（不绑仓 + 各仓类型 / 店铺 / 截单）、范围（类目 × 店铺）、实时校验 `#ozLogiChecks`。定价同改 `ozEdDlg`：成本构成 / 平台费率（实时合计 `#ozPrRateSum` 与分母剩余 `#ozPrDenom`）/ 利润与取整（毛利 % ↔ 固定 ¥ 联动 `#ozPrValUnit`）/ 三档实时试算 `ozTplPriceLiveHtml`（采购成本 20 / 50 / 100）/ 实时校验 `#ozPrChecks`；试算弹窗加 ¥20/50/100/200 快捷档（`ozCalcQuick`）。尺码表：适用类目下拉限定 `OZ_SIZECHART_CATS` + 不限类目（历史其他类目保留显示不丢数据）；列数 0 或 >8 恢复原值并提示；`ozScChecks` 6 项含尺码值 / 维度数值完整且实时刷新；保存补数值完整性校验并指出第 N 行。商品模板：已选类目可「清空类目（改为不限类目）」`ozTfCatClear`；侧栏校验随表单输入实时刷新（含规格维度完整性）；引用启用中的定价模板时价格字段置灰并明示会被重算覆盖。创建商品 `ozTplCreateModal`：`ozEdDlg` 左右分栏 + `ozTplPlan` 统一口径（实际创建复用同一函数）实时预览每店 offer_id / 售价 / 划线最低价 / SKU / 发货仓 / 尺码表与跳过提示；店铺全选 / 清空 `ozTplCAll / ozTplCNone`、前缀实时校验与合法化。存为模板 `ozDSaveTplModal`：`ozEdDlg` 分栏 + 名称 / 状态 + 待保存内容与模板化规则预览（不自动挂载引用、不带入预设货号、不回写草稿）+ 实时校验。更多操作：复制即时 + 提示新编号；停用 / 启用 / 删除 / 批量停用 / 批量删除均走二次确认 `ozTplToggleAsk / ozTplDelAsk / ozTplBatchOffAsk / ozTplBatchDelAsk`（写明影响范围与被跳过项），`ozTplToggle / ozTplDel / ozTplBatchOff / ozTplBatchDel` 为确认后的执行动作；批量复制提示新编号。
  - **尺码表与预检（第 99 轮）**：草稿 `sizeChartTplId`；`ozDraftPreflight` 增加「尺码表（服装 / 鞋靴类目）」项（须选启用中、类目匹配的尺码表模板）；类目新增 `服装 / T恤`（typeId 17034011）与 `鞋靴 / 运动鞋`（typeId 17035021），属性字典补 `尺码`、`鞋面材质`、`材质` 加 `棉`；采集箱来源筛选加「模板创建」（`source.type`）。
- **数据与兼容**：`ozDb.publishTasks`、`ozDb.templates`；`ozMigrateLegacy()` 把旧缓存 `imports` 逐行展开为 `publishTasks`（`IMP-*` 保留、`created` 补 `2026-` 前缀、有 `error` 记失败否则成功），草稿 `importState/importId` → `pubState/taskId`，`seq.task` 取 PB / IMP 最大号；`ozLoad()` 按 id 补齐。
- **权限**：`OZON_RO_ACTS` 追加 `ozPubClear / ozTaskDetail / ozTaskClearPick / ozTaskBatchExport / ozTplTab / ozTplClear / ozTplClearPick / ozTplCalc / ozCalcQuick / ozTplMore / ozTfCatOpen / ozTfCatL1 / ozTfCatClose / ozTfDescPreview`（只读可看、可试算、可展开类目与预览详情；只读点「新建 / 保存 / 创建商品 / 存为模板」被 `app.js` 拦截）；其余写操作（发布、重发、批量、编辑、删除、启停、创建商品、存为模板、尺码表增删行）靠 `MUT_TEXT` / 不在白名单被 `app.js` 拦截。
- **接口口径**：发布 `/v3/product/import`（提交）→ `/v1/product/import/info`（查询任务）→ `/v3/product/info/list`（查商品卡）；改价 `/v1/product/import/prices`（同商品每小时最多 10 次）；模板 / 发布记录均为 Tengo 本地数据模型，无官方接口（API 按钮里如实标注「无直接接口」）。
- **视觉对齐（第 75 轮）**：发布记录折线图修复（`ozPubChart` 日期取 `MM-DD` 对齐 `ozLastDays`，此前恒为 0）并支持 `按天 / 按人` 切换（`ozTkChart`，`state.ozTkChart`）；结果 / 下一步列加宽不截断、店铺列 `ozTkShop`（店铺 + Client-Id · 履约模式两行）、任务列 `第 N 次 · OD-xxxx / 已清理`、操作列 `ozTkActs` 单行。模板列表：商品模板「字段摘要」只列引用链 `ozTplBrief`（物流：… · 定价：…）两行截断、属性 / SKU 预设改为中性小 chip `ozMini`、定价模板公式列改为 `(采购成本 + 固定 + 费用 + 利润) × 13.33 ÷ (1 − xx.x%)` + `→ 取整`，费率列 `费合计` + 分项明细；「已创建商品」用 `ozNowrap` 单行；操作列 `.tpActs` 紧凑单行。

### 3.1e Ozon 营销活动（`js/platforms/ozon/marketing.js` + `data.js`，第 82 轮重写，第 92 轮批量策略并入平台活动）

> **批量策略并入平台活动（第 92 轮，对齐 Shopee）**：原独立子页 `ozon/营销活动/批量策略` 删除，改为「平台活动」页内第 5 个 tab（`state.ozMkTab='批量策略'`）：标题仍为「平台活动」，副标题切为批量策略口径，右侧主按钮为「＋ 新建策略」；策略列表 / 新建弹窗 / 试算 / 运行一轮 / 暂停恢复 / 详情 / 删除能力不变。旧链接 `#ozon/营销活动/批量策略` 经 `legacyRoutes` 落到平台活动并自动选中批量策略 tab（`legacyOzonTabs` + `state.ozMkPending`）。菜单与路由：Ozon 24 → 23 页，全站 152 → 151 条，接口文档 25 → 24 条（批量策略条目并入平台活动）。

> **UI 重设计（第 86 轮）**：4 个子页删除顶部 KPI 大卡与 API 路径副标题，统一改为「`dxHead` 标题行（h1 + 业务副标题 + 右侧主按钮）→ `dxPills` 子页签（平台活动 5 个，带计数 / 待处理 warn 点）/ 状态 chips → `ozOlBar` 工具栏（chips + 排序 + 搜索）→ `ozOlCard` + `ozOlTable` 紧凑表格 → 行内 1 主按钮 + 1 次按钮 + 「⋯」更多（`ozMkMoreModal`，按对象状态收敛动作）」的在线商品同套骨架；向导机制改 5 张 `ozMechCard`、日期改原生 `date` 带实时天数、受众改 `ozSeg` 分段、城市 / 仓库改 chips + 回车添加 + 预设快加、商品清单改可搜索勾选清单（`ozMkPickList`，带促销价与最低价校验）；促销码页新增复制（`ozCopy`）与「改码 / 加码」（`ozCodeEditModal` → `ozMktDo('codeSave')`，走 `/v1/seller-actions/update/voucher`，按码保留已核销次数）；批量策略新建弹窗改可搜索 SKU 勾选清单 + 实时试算（`ozStFormSync`）+ 目标可选「我的促销」并指定促销（`promoId`）；列表状态筛选键改为 `state.ozSt / ozPromoF / ozCpF / ozStF / ozDtF`、排序键 `state.ozStSort / ozPromoSort`，`ozMktAct` 统一处理这些 `ozFilter`。

> 对齐 Ozon Seller API 营销接口与 Ozon 卖家后台「营销活动」全部能力，4 个菜单子页：**营销总览**（`ozon/营销活动/营销总览`，第 110 轮新增，默认页）· **平台活动**（`ozon/营销活动/平台活动`，页内 5 tab，第 5 个为 Tengo 自研的**批量策略**，与 Shopee 一样挂在平台活动页内）· **我的促销**（`ozon/营销活动/我的促销`）· **促销码**（`ozon/营销活动/促销码`，只读聚合视图）。**创建入口唯一**：5 种机制（含促销码）统一在「我的促销 → 新建促销」的 3 步向导里选；促销码页不再单设「新建促销码」按钮，避免两处创建入口。旧版不存在的「优惠券」子页与「积分」机制已删除：促销码是促销（voucher 机制）的码，积分不是 Ozon 促销机制。

- **营销总览**（`ozMktOverview`，第 110 轮新增；版式对齐履约总览的「先数据后待办」+ 分组 KPI，口径换成营销）：`ozMkHead` → **3 组 × 4 格分组 KPI**（`ozOvKpis` + `ozOvBlk` + `ozOvCell`：促销结果 = 促销带动成交 / 促销订单 / 参与买家 / 覆盖商品；进行中 = 进行中促销 / 进行中平台活动 / 已加入活动商品 / 生效中促销码；待处理与自动化 = 待处理折扣申请 / 3 天内结束的促销 / 已暂停的促销 / 运行中批量策略；每格可点直达对应页或页内 tab，任意宽度都是 2×2 不落单）→ **全部店铺营销表现 BI 表**（`ozMvBoard`：全部已授权店铺按促销成交降序，列 = 店铺 + 模式/Client-Id · 促销成交（占比条 + 占比%）· 促销订单 · 促销买家 · 客单价 · 进行中促销（待开始 / 共 N 个）· 进行中平台活动（已加入 · 自动加入）· 生效中促销码（核销次数）· 待处理折扣申请 · 操作「看促销 →」；多店时带「全部店铺合计」行（当前范围全部店铺汇总，不随分页变）、单店范围隐藏合计；店铺超过 5 家按 **每页 5 家分页**（`state.ozMvPage` + `ozMvPage` 动作：共 N 家 · 第 x / y 页 · 上一页 / 下一页，切路由 / 回全部店铺重置第 1 页）；点「看促销」写 `state.shop` 切到单店并直达我的促销（`ozMvShop`），单店范围表头出现「查看全部店铺」（`ozMvShopAll`）；范围跟随顶部「主体 / 市场 / 店铺」）→ 两组两列面板（`align-items:stretch` 等高：左柱图 / TOP5 撑高，右待办行与机制条 `flex:1` 均分铺满，左右底部齐平无空白）：未来 14 天营销节奏（柱图）· 待办与提醒（折扣申请 / 3 天内结束促销 / 7 天内结束平台活动 / 已暂停可恢复）→ 促销成交 TOP 5 · 按机制分布 → 快捷新建 6 磁贴（5 机制 `ozPromoNewMech` + 参加平台活动）→ 口径说明。所有数字由 `ozDb.actions / promos / discountTasks / strategies` 与 `ozCodeRows()` 同源计算；样式前缀 `ozMv*`（`css/ozon.css`）。

- **平台活动**（`ozActionPage`；`state.ozMkTab` 页内 5 tab，`ozFilter` + `data-f="ozMkTab"`）：`GET /v1/actions` 活动列表（**第 109 轮 UI 2.0**：`ozM2Info` 接口信息条 → 4 张带占比统计卡（全部 / 进行中 / 即将开始 / 已结束，`state.ozSt`，点击筛选 / 再点取消）→ `ozM2Toolbar` 统一筛选条（机制 `state.ozStMech`：折扣 / 促销码 · 排序 `state.ozStSort` · 搜索 · 清空筛选 · 数据范围 · 显示 x / y 条）→ 三列 `ozM2CampGrid` 活动卡：类型标签 + 名称 + ACT-ID + 状态徽标、活动时间（含剩余天数 + 进度条）+ 折扣、价格指数 / 加入方式 / 活动价限制、活动说明底色框、已加入 / 自动加入商品数、报名 / 加入 · 详情 · ⋯；机制为「促销码」的活动（`ACT-6921`，`mech:'促销码'` + `pcode`）卡内展示 `ozM2Ticket` 平台码票面（面额、门槛、限用次数、已核销 / 上限进度条、复制），按钮为「报名商品」、不提供自动加入 → `ozM2Pager` 分页）；活动详情弹窗（促销码活动有「活动机制」「促销码（平台发放）」行）；「报名」`ozJoinModal` 候选商品 `POST /v1/actions/candidates`（`ozActionCands` 计算活动价、校验 ≥ `minPrice` 促销限制、提示与其他进行中活动重叠），逐商品可改活动价与库存 → `POST /v1/actions/products/activate`（`action_id` + `products[{product_id, action_price, stock}]`）写 `members`；「退出」`/v1/actions/products/deactivate`；「已加入商品」tab（`GET /v1/actions/products`）可退出；「自动加入」tab（`/v1/actions/auto-add/products/list|candidates|update|delete`：`autoAdd[]`，自动加入需 `idx` 价格指数与 `autoAdd` 开关）；「折扣申请」tab（`/v2/actions/discounts-task/list`：`ozDb.discountTasks`，同意 → `approve` 并改商品卡价格写调价流水，驳回 → `decline`；状态 待处理 / 已同意 / 已拒绝 / 已过期）。
- **我的促销**（`ozPromoPage` + `ozPromoModal` + `ozPromoItemsModal` + 3 步向导 `ozPromoWizardModal`）：**第 109 轮列表改 Shopee 店铺营销同款 UI 2.0**（`ozM2Info` → 5 张带占比状态统计卡：进行中 / 待开始 / 已暂停 / 已结束 / 已归档（`state.ozPromoF`，点击筛选 / 再点取消）→ `ozM2Toolbar` 统一筛选条（机制 `state.ozPromoMech` · 排序 `state.ozPromoSort` · 搜索 · 清空 · 数据范围 · 显示条数）→ `ozM2Card` 单列卡：头部 状态徽标 + 名称 + SP-ID + 机制 + 文字操作（查看 / 编辑 / 暂停·启用 / 结束·归档·删除（红色，按状态收敛）/ ⋯）；meta 店铺胶囊 + 起止日期（跨年标「次年」）+ 剩余天数 + 进度条；规则行（优惠摘要 / 受众 / 地理）；内容框：折扣 / 满减 / 多级 / 免息展示商品行（名称 + offer_id + 红色促销价 + 划线原价 + –XX% + 底价，最多 2 行 + 「另有 N 个商品」可点开详情），促销码机制展示码票行（码 + 已核销 + 复制）；事实行：商品数 · 促销码数 · 成交 · 订单 · 买家 · 创建日 → `ozM2Pager` 分页；5 种机制 `OZ_MECHS` = 折扣（`seller-actions/create/discount`）· 订单总额折扣（`discount-with-condition`，`threshold` / `amount`）· 促销码（`voucher`，`codes[{code,used,once,hidden}]`，6–12 位字母数字、单促销最多 10 张、买家限一次或不限次、可隐藏）· 多级满额（`multi-level-discount`，`levels[{threshold,discount}]`）· 免息分期（`installment`，`months`）；列表 6 个状态胶囊（全部 / 进行中 / 待开始 / 已暂停 / 已结束 / 已归档，`state.ozPromoF`）与搜索排序分页；向导 3 步：① 名称 / 机制 / 折扣或额度 / 时间 / 受众（全部买家 / 新客 / 指定分组）/ 地理（城市、仓库）→ ② 选商品（`items[]`）→ ③ 校验与保存（重码拦截、最长 6 个月、结束时间不可早于开始）；操作：编辑（`/v1/seller-actions/update/<mech>`）· 详情 · 管理商品清单（`/v1/seller-actions/products/add|delete|candidates`）· 暂停 / 启用（`/v1/seller-actions/change-activity`）· 结束（终态不可延长 / 重启）· 归档（`/v1/seller-actions/archive`）· 删除（仅已归档）。**第 105 轮 Ozon 口径细化**：新建时可切换机制，编辑态机制卡锁定（促销类型创建后不可换，需新建）；促销时长上限按 180 天校验（与文案一致）；受众为人群分群 / 顾客名单时说明必填；第 3 步中低于促销限制的商品不可选并自动取消勾选，保存前再兜底校验一次；同店、商品清单完全相同且日期重叠的未结束促销会被拦截；城市 / 仓库只接受候选（`OZ_CITIES` / 本店仓库，datalist + 防重）；第 3 步给出提交摘要（店铺 / 机制 / 优惠 / 时间 / 已选数 / 促销价区间）与全选 / 清空；关闭向导（X / 取消 / Esc）有改动时二次确认；结束 / 归档 / 删除均弹二次确认并说明影响，按钮用 `dangerBtn`；跨年促销日期标「次年」；列表增加机制筛选；管理商品清单底部实时显示「待保存：新增 N · 移除 M」且未改动禁用保存；改码弹窗实时校验并解析预览；促销码页补齐待开始 / 已归档胶囊，已结束或已归档行隐藏「改码」。
- **促销码**（`ozCodeRows` / `ozCodePage`）：**第 109 轮整页改单列码卡（不再用表格）**——聚合两类来源：① 卖家在「我的促销 · 促销码」机制自建的码（`ozDb.promos` 中 `mech='促销码'` 的 `codes[]`，按店铺范围取）；② Ozon 平台活动「促销码」机制由平台发放的码（`ozDb.actions` 中 `mech='促销码'` 的 `pcode`，如 `ACT-6921` 的 `OZONWINTER`，固定排在最前、不受店铺范围影响）；`ozM2Info` → 5 张带占比状态统计卡（`state.ozCpF`）→ `ozM2Toolbar` 统一筛选条（来源 `state.ozCpSrc`：全部 / 卖家促销码 / 平台活动码 · 搜索 · 清空 · 数据范围 · 显示条数）→ `ozM2Card`：头部 状态徽标 + 来源标签（卖家促销码 / 平台活动码）+ 大号等宽码 + 复制，右侧 改码 / 查看 / ⋯（卖家码进行中 / 待开始 / 已暂停可改码，已结束 / 已归档仅 查看 / ⋯；平台活动码仅 查看活动 / ⋯）；meta 店铺胶囊 + 所属促销名称 / ID + 起止日期（跨年标「次年」）+ 剩余天数 + 进度条；券票 `ozM2Ticket`：面额（% 或立减金额）+ 所属促销 / 优惠 / 限用次数 / 公开展示设置 + 核销进度条（平台码带上限与只读说明）→ `ozM2Pager` 分页；**第 110 轮起页面不再有「新建促销码」按钮**（标题右侧改为「去我的促销新建」文本链接，空态同样引导去我的促销），新建促销码统一走「我的促销 → 新建促销 → 促销码」机制。
- **批量策略**（平台活动页内第 5 个 tab，`ozStrategyBody`；Tengo 自研，非平台 API，第 107 轮重做）：`MS-4001~4012`（运行中 7 / 已暂停 3 / 已完成 2），每条策略绑定 `activityId`（平台活动）或 `promoId`（我的促销），目标已结束自动置「已完成」；列表 `ozTidy` 行（策略 + 编号 / 店铺 / 目标与折扣 / 库存区间与 SKU 数 / 最近一轮与试算 / 状态开关 / 操作：运行一轮 · 编辑 · ⋯ 更多），状态 chips `ozStF` + 搜索 + 分页；`ozStEval` 逐 SKU 校验 已上架 → 已在目标清单 → 库存区间 → 活动价 ≥ 促销限制（清仓活动例外）→ 通过才提交（平台活动 `/v1/actions/products/activate`，我的促销 `/v1/seller-actions/products/add`），跳过原因写入轮次，`rounds` 保留最近 5 条；新建 / 编辑弹窗 `ozStEditModal`（`ozTplDlg` 左右分栏：左 策略信息 / 状态 / 校验清单 `ozTplCheckBox` / 说明；右 1 基本信息 · 2 报名目标分段 `ozStSeg` + 目标提示 `ozStTgtHint` · 3 折扣与库存区间 · 4 指定 SKU 勾选列表 + 搜索 + 实时试算 `ozStDry`，`ozStReadForm` / `ozStSync` / `ozStFormErr` 实时校验并禁用保存）；操作均有二次确认：运行一轮 `ozStRunAsk`（列出将提交 / 跳过 SKU 与写入接口 → `ozStRunDo`）、暂停 / 恢复 `ozStTglAsk`、删除 `ozStDelAsk`（提示已加入商品不退回）、复制 `ozStCopy` 生成新编号，更多菜单 `ozMoreMenu` 的 `st:` 分支提供 试算 / 运行 / 编辑 / 复制 / 暂停恢复 / 删除。
- **数据与兼容**：`ozDb.actions / promos / discountTasks / strategies`（`ACT-6921` 由 `ozPlatformPromoCode()` 在种子末尾追加，`ozLoad()` 按 id 合并，旧缓存自动补齐）；`ozMigrateMkt(raw)`（挂在 `ozMigrateLegacy` 之后）迁移旧缓存：`coupons[]` 每个转成 voucher 类促销（旧码保留）、旧 `promos`（`type/skus`）补 `mech/items/audience/geo/stats`（`type:'积分'` → 免息分期）、旧 `actions.joined`（数字或 offer_id 数组）→ `members` 并补 `autoAdd/idx/discount/from/to`、旧策略目标「卖家促销」→「我的促销」、删除 `coupons`；`seq.promo / seq.dt` 抬高到种子最大号。
- **权限**：`OZON_RO_ACTS` 追加 `ozMkTab`（`ozFilter` 只读放行）；其余写操作（`ozJoin` 报名放行给运营却拦截只读、`ozPromoNew` 运营可建）经 `ozMktAct` 进 `ozMktDo`，`ozPromoDel` / `ozDtApprove` 等「删除 / 同意 / 驳回」按 `OPS_MUT_TXT` 仅管理员可执行。
- **接口口径**：平台活动 `/v1/actions`（促销码机制同走 `/v1/actions`，码由平台生成，卖家只调 `/v1/actions/products/activate` 报名商品）、`/v1/actions/candidates`、`/v1/actions/products/activate|deactivate`、`/v1/actions/products`、`/v1/actions/auto-add/products/{list,candidates,update,delete}`、`/v2/actions/discounts-task/list`、`/v1/actions/discounts-task/approve|decline`；我的促销 `/v1/seller-actions/{list,create/*,update/*,products/{add,delete,candidates},change-activity,archive}`（旧 demo 写的 `/v2/actions/auto-participate` / auto-activate、`seller-promotions` 已纠正）；促销限制与价格策略 `/v1/pricing-strategy/*` 归价格（在线商品）模块，不在营销活动页。

- **演示数据（第 87 轮补齐，第 106 轮补 ACT-6921）**：平台活动 6 个（进行中 4（含平台促销码活动 ACT-6921 `OZONWINTER`）/ 即将开始 1 / 已结束 1；已加入 17 条覆盖 3 店、自动加入 7 条覆盖 3 店；清仓 ACT-6905 含 3 店商品；ACT-6904 与 ACT-6901 日期重叠用于演示「重叠」提示）；我的促销 18 个（进行中 10 / 待开始 2 / 已暂停 3 / 已结束 2 / 已归档 1，3 店 6 / 7 / 5，5 种机制齐全，含立减码 BEAUTY200、隐藏码 SPRING12、已结束码 DOUBLE11）；促销码 11 张（卖家码 10 张：进行中 6 / 待开始 1 / 已暂停 2 / 已结束 1，3 店分布；平台活动码 1 张 `OZONWINTER`）；折扣申请 6 条（待处理 3 覆盖 3 店 / 已同意 / 已拒绝 / 已过期）；批量策略 6 条（运行中 4 / 已暂停 2，平台活动 / 我的促销 各 3 且都带 `promoId`，轮次记录含 库存低于下限 / 超上限 两类跳过原因，且与当前试算一致）；旧缓存缺 `promoId` 的策略按 seed 补齐。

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

### 3.9b Ozon AI 自动化（`js/platforms/ozon/automation.js`，第 128 轮补齐，第 130 轮按 Shopee 精细度重做，第 131 轮补动作参数与新动作，第 134 轮界面按经营概览 BI 视觉重做）

- **定位**：本地规则引擎模拟，不连接真实平台调度、不发起真实请求；只编排 Ozon 各模块已有的原子能力。
- **流程**：触发源扫描当前 `ozDb` → 条件判定 → 产出命中对象（带 `ctx`，如广告活动、商品卡、活动、任务、可补仓 / 供货仓与数量、提醒文案）→ `ozAutoCompose()` 对每个命中对象按 `rule.actions` **顺序逐个**调用 `ozAutoActPlan()`（不适用 / 不匹配的动作记护栏跳过并写明原因）→ 执行模式（全自动 / 需确认 / 仅提醒）→ `ozAutoExec()` 生成 `runs` 记录 → 审批 / 撤销 / 提醒。
- **触发源 19 类**（`OZ_AUTO_TRIG`）：`ad` 广告表现 / `ad_scale` 广告放量（扫运行中 + 已暂停）/ `stock` 卖家仓库存 / `fbo` FBO 补货 / `cover` 可售天数 / `price` 价格指数 / `review` 差评 / `chat` 客服超时 / `publish` 发布失败 / `fulfil` 履约超时 / `retdec` 退货待决策 / `erridx` 错误指数 / `disc` 折扣申请超时 / `campaign` 平台活动报名 / `fin` 对账与结算 / `key` 凭证到期 / `reject` 审核被拒 / `ctr` 低点击率 / `digest` 每日经营摘要。
- **原子动作 13 个**（`OZ_AUTO_ACT`，引擎已接入）：`pause_ad` 暂停广告活动 / `resume_ad` 恢复已暂停活动（仅 `ad_scale` 命中可用）/ `edit_budget` 调整周预算 / `reprice` 按守护价改价 / `adjust_stock` 补货改库存 / `supply_draft` 生成供货单草稿 / `archive_product` 归档商品卡 / `campaign_enroll` 报名平台活动 / `approve_discount` 同意折扣申请（待处理 → 已同意 + 商品卡按建议价改价并写调价记录）/ `accept_return` 接受退货（rFBS 待决策 → 等待寄回）/ `retry_publish` 重新提交发布任务 / `requery_publish` 重新查询发布结果 / `notify` 生成提醒。**任意触发源都可勾选、排序、组合**；`OZ_AUTO_ACT_TRIGS` 只用于向导提示「常见于」，对象不匹配时按护栏跳过（如对非广告对象暂停活动、对 FBO 仓改库存）。
- **动作参数**（`OZ_AUTO_PARAM`，4 类带参动作）：`edit_budget.pct` 调整幅度（默认 20%，5–50%，止损触发源下调、其余上调）/ `reprice.pct` 降价幅度（默认 8%，3–30%）/ `adjust_stock.factor` 补货目标（默认 2 倍安全线，1–5，仅库存阈值触发源生效；可售天数触发源按 备货 + 安全 天计算）/ `campaign_enroll.maxStock` 活动库存上限（默认 30 件，5–200）。规则存 `rule.params[动作键] = {参数: 数值}`，只存与默认不同的值；向导第 3 步动作链内联 `[data-ozap]` 数字输入，`ozAutoWizRead` 用 `ozAutoParamClamp` 夹回范围（留空 / 越界回默认或边界），保存时写入，`ozAutoNormRule` 清洗旧缓存；`ozAutoParam(rule,k)` 取生效值，`ozAutoActLabel(k,rule)` 生成带参数的动作展示文案（规则卡动作链 / 向导 / 规则预览 / 规则详情）。
- **向导 4 步**（`OZ_AUTO_WIZ_STEPS`）：① 触发源（3 列 19 卡）② 条件与护栏（名称、阈值、每轮最多 1–50、多选店铺 + 全选 / 清空；实时校验）③ 动作编排（左动作库右有序动作链，上移 / 下移 / 移除；带参动作在链内显示参数输入 `.ozAwParam[data-ozap]`）④ 模式与确认（`auto` 含写动作时禁用，`confirm` / `notify` 可选；规则预览；仅保存 / 保存并试运行）。`ozAutoWizRead` 在每次步骤切换时回读表单；步 2 校验名称 / 阈值 / 店铺，步 3 校验动作 ≥ 1，步 4 校验写动作不可全自动。
- **模式口径**：全自动（动作链只含提醒类动作时可用）；需确认（命中进「待人工确认」，管理员审批后落库）；仅提醒（只执行 `notify`，写动作记「仅判定」不落库、不需审批）。
- **种子规则 20 条**：`AR-1001 ~ AR-1020`（全自动 1 / 需确认 9 / 仅提醒 10），`AR-1020`=审核被拒清理（`reject` → `archive_product` → `notify`，需确认）。`ad_scale` 支持对已暂停且达标的活动恢复投放（`resume_ad`）；`reject` / `ctr` 命中带商品卡 `ctx`，可用于归档。
- **提醒中心**：`ozDb.automation.notices` 按 `run.id + actKey + tid` 去重（`ozAutoSyncNotices(run)`）；概览 KPI「未读提醒」/「最新提醒」、页签未读数；支持未读 / 已读筛选、单条已读、全部已读；只读角色不可改。
- **每日巡检**：`ozAutoTick()` 在 `ozonPage()` 入口调用；每个演示日（`OZ_AUTO_DAY='2026-12-16'`）首次进入任意 Ozon 页时，对「运行中且 `lastAuto !== 今日`」的规则各跑一轮（`by='系统调度'`、`trigger='自动巡检（每日一次）'`），幂等；只读角色不触发。执行记录 / 新建规则时间用 `ozAutoNow()` 统一落在演示日。
- **视图**：`ozHead` + `dxPills` 6 页签（自动化概览 / 自动化规则 / 执行中心 / 待人工确认 / 提醒中心 / 动作库与边界）。概览 = `ozAutoStat` 6 KPI + 巡检条 + `ozAutoBiBoard`（SVG 趋势 / 环形分布 / 规则效能 / 护栏拦截 TOP）+ 规则运行态卡 + 最近执行 + 最新提醒 + 护栏与能力边界；列表 = `ozM2Toolbar`（chips + `ozM2Sel` + `data-ozq` 搜索 + 清空 `ozAClear`）+ 卡片列表 + `ozPage` / `ozPager`；待人工确认 = 按执行记录整体「同意执行 / 驳回」；动作库 = 49 行 `OZ_AUTO_LIB` 四档能力分级 + 已接入引擎列。
- **广告策略互斥**：AI 自动化广告分支先查 `ozAutoAsHandled(campaignId)`（当日 `adStrategies.lastAuto` 且自动运行记录 `changes` 含该活动），命中则护栏跳过并注明 AS 编号；反向 `ozAsAuto()` 通过 `ozAsApply(s, autoHandled)` 跳过当日已被 AI 自动化成功暂停 / 调预算成功的活动。
- **撤销**：`ozAutoCanUndo(run)` 仅 `pause_ad` / `resume_ad` / `budget` / `reprice` / `stock` / `archive` / `approve_discount` / `accept_return` 成功步骤可撤销；`archive` 撤销恢复 `snap.prev` 原审核状态并写 `updatedAt`，`approve_discount` 撤销恢复折扣申请为待处理并回滚商品卡售价与备注，`accept_return` 撤销恢复退货单为待决策；发布重试 / 供货单草稿 / 活动报名 / 提醒不可撤销。撤销后状态：全部恢复 = 已撤销，部分 = 部分撤销，都冲突 = 未恢复。
- **旧缓存兼容**：`ozAutoDb()` 补 `notices[]`、`seq.rule ≥ 1021`、`seq.run ≥ 9100`、`seq.notice ≥ 100`；按 id 补齐 20 条种子规则；`ozAutoNormRule()` 过滤无效动作 key（空则回退触发源默认动作）、补 `mode / maxPerRun / shops`、清洗 `params`（只留已选动作的参数、夹回范围、与默认相同则删）。
- **样式**：`css/ozon.css` 末尾 `.ozAuto*` / `.ozAw*` 块（`ozAutoStat` / `ozAutoRuleCard` / `ozAutoChain` / `ozAutoRunCard` / `ozAutoNoticeCard` / `ozAwTrigGrid` / `ozAwForm` / `ozAwActWrap` / `ozAwActLib` / `ozAwActChain` / `ozAwChainItem` / `ozAwChainEmpty` / `autoModeCard.off` / `ozAwModeTip` 等）；复用 `style.css` 的 `.autoChip` / `.autoWizardSteps` / `.autoTrigCard` / `.autoSummary` / `.autoNotice` / `.autoBi*` / `.autoChartSvg`。
- **只读白名单**：`OZON_RO_ACTS` 含 `ozATab` / `ozAClear` / `ozARuleDetail` / `ozARunDetail`；新建 / 编辑 / 执行 / 审批 / 撤销 / 提醒已读 / 删除均拦截只读，删除与审批（同意 / 驳回）同时拦截运营角色。
- **界面重做（第 134 轮，对齐经营概览 BI 视觉）**：整体主色从紫 `#4b3fd6` 改为 Ozon 蓝 `#005bff`（页签选中为蓝底白字、工具条 / 分页 / 文本按钮 hover 蓝、动作链 chip 蓝底蓝字）；`ozAutoStat` 改用经营概览 hero KPI 结构（`.ozBizKpis + .ozBizKpi static` + 图标徽标 + 着色数值 + 2 行副标题，6 页签统一）；概览 = 4 张 hero KPI（运行中规则 / 已落动作带 7 日 sparkline / 待人工确认 / 未读提醒，后两张可点跳页签）+ 蓝色 `.ozBizSignal` 结论条 + 白卡单行「每日自动巡检」条 + 2×2 `.ozAutoPanel` BI 板（`ozAutoPanelH` 图标标题 + 图例；护栏卡补 3 格 `.ozBizFnFoot` 与说明）+ 规则运行态 + 双栏「最近执行 / 最新提醒」（行分隔列表，非卡片）+ 编号小卡护栏边界；规则卡改白底细边（标签 + 名称 + ID + 状态徽标 / 单一蓝色「立即执行」+ 文本操作 / 条件行 / 蓝 chip 动作链 / 范围与最近执行脚注）；执行中心由卡片流改为定宽表格 `.ozAutoTbl`（执行 / 规则、状态、触发·时间、扫描 / 命中、动作链、动作结果、操作）；待人工确认修掉旧表格溢宽（`table-layout:fixed` + colgroup，原表格 1839px 溢出 1134 容器、每行 200px 高），现 4 列：店铺 / 对象与判定（2 行截断）/ 动作与 API / 预计影响，KPI 增「将改业务数据」第 4 张；提醒中心 / 动作库保持列表与表格，行样式、未读点、提示条（`.ozAutoNoticeBar`）统一为蓝调。

### 3.10 公共工作台（`workspace.js` + `app.js`）

- **选品与采集**：
  - 选品市场（AI 对话式选品 `renderPickMsg` / `pickMarketPage`）、全球概览（站点 / 类目机会 + 世界地图）、选品商城（36 款货源 = 9 类目 × 4，平台 1688 ×25 / TikTok Shop ×8 / 淘宝 ×3，12 家供应商，`mallPage` / `mallDetail`）；
  - 素材（`assetsPage`，一级入口，页内三 tab 由 `state.matTab` 切换）：`library` 素材库（`materialsBody`）沉淀采集 / 选品 / 商城货源；`create` 素材创作（`creationBody`，素材简报 / 图片提示 / 视频脚本）；`works` 作品库（`worksBody`，`mediaAssets` 中 `lib==='作品库'` 的成品图 / 视频）。旧入口 `data-matmake` 直接落到创作 tab；
  - **认领至 Shopee** → `claim(id)`（`app.js`）创建草稿进入商品管理采集箱，见 §4.1。
- **平台店铺**：`platformShops()` 240 家 = Ozon 4（按 Client-Id）+ Temu 200（`TM0001–TM0200`）+ TikTok Shop 25（`TT0001–TT0025`）+ Shopee 11（实时由 `stores` 派生，`SHOP_OWNER_ALIAS` 映射公司名）；9 家主体 `SHOP_OWNERS`；页面 KPI、各平台分布条、筛选 / 分页 / 新增 / 编辑 / 模拟授权（授权状态写 `db.shopReg`，Shopee 模拟授权联动 `db.disabled`）。 「授权管理」视图按平台建模：Shopee 按 merchant 分组（3 步 OAuth 弹窗），TikTok Shop / Temu 为店铺级授权行表（Temu 含经营模式与令牌到期，单店授权 / 撤销互不影响），顶部有搜索 / 授权状态 / 只看需处理 / 平台 Tab 筛选；新增店铺选 Shopee 走 3 步授权接入（不含 Tengo 侧选主账号，卖家在模拟 Shopee 页登录，回调返回可接入店铺勾选写入 `db.shopReg.custom`），Temu / TikTok 手工建档。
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
- 种子数据：11 家店铺、66 条店铺商品（在售 65 / 下架 1）、60 条采集箱草稿（`D1001–D1060`，覆盖编辑中 11 / 待发布 13 / 发布中 8 / 部分失败 8 / 发布失败 9 / 已发布 11）、60 条发布任务（`PT1001–PT1061`）、7 份模板（商品模板 3 + 物流 2 + 定价 2，含尺码表）、36 条广告计划、20 个平台活动 + 55 条报名、14 条批量策略、87 条店铺营销、8 条自动化规则 + 40 个原子动作；数据快照以 `AGENTS.md` 为准（改种子必须同步）。

---

## 5. 其他模块流程速览

- **订单**：`get_order_list` / `get_order_detail` → 待付款 / 待发货 / 运输中 / 已完成 / 已取消等状态 → 卖家取消或响应买家取消（`cancel_order` / `handle_buyer_cancellation`，仅安排出货前）→ `get_shipping_parameter` → `ship_order` → 面单 `create_shipping_document` / `get_shipping_document_result` → `get_tracking_info` 揽收 / 签收；售后走 `v2.returns.*`。
- **活动营销策略**：创建策略（活动 + 店铺 + 商品底价 / 库存 + 成本规则）→ 本地轮询扫描命中活动 / 商品 → 校验通过后写入报名记录并记日志；`状态：待处理 / 待确认 / 已报名 / 已拒绝 …`。
- **广告策略**：`adPolEval` 按店铺 / 广告类型 / 商品维度筛选计划 → 条件（ROAS、预算打满、余额天数、TACOS 等）→ 试算 / 按策略执行动作（改预算、改 ROAS、暂停 / 开启）→ 写 `db.adPolicies` / 执行记录；`adDailyAgg()` 为所有模块提供广告花费口径。
- **AI 自动化**：`autoEval()` 触发 → 护栏 → `autoExec()` → 执行记录（待确认需 `autoApproveRun` / `autoRejectRun`）→ `autoUndoRun` 撤销。
- **平台店铺授权**：`platformShops()` 只读派生 + `db.shopReg` 模拟授权 / 断开 → Shopee 店铺的「模拟授权 / 断开」联动 `db.disabled` → `scoped()` 实时变化。

### Ozon 广告投放

- 店铺范围 → Performance 独立授权 → 近 7 / 14 天活动报表与同周期环比 → 筛选、诊断与 CSV → 详情核对每日花费。看板与财务按相同店铺、相同天数比较未筛选的活动。成交按每日花费和样本 ROAS 估算，订单按累计成交分摊。曝光、点击仅有 14 天汇总，导出和详情单独注明。诊断阈值按当前所选周期计算：商品不可售、周预算用尽、花费 ≥ ₽1,000 且无成交、ROAS < 2.4、ДРР ≥ 30%（演示值）。创建顺序按活动创建日（`created`，旧缓存缺省取 `started`）倒序。
- CPC 新建或调整 → 同店在售有库存 SKU（同一商品同一时间只能参加一个未结束的 CPC 活动 `ozAdBusy`，已在其它活动中的商品置灰不可选，CPO 清单独立不互斥）→ 展示位置与平均点击成本目标 → 每件最低周预算 ₽2,000 → 单日最多扣周预算 25% → 本地保存。出价策略仅模拟「平均点击成本」一种（Ozon 另有自动策略 / 顶部展示 / 目标 ДРР，未纳入演示）。旧日预算首次按 7 倍换算并保留原值，受商品数量下限约束，按 period 防重复换算。活动创建日 started 决定预算周期，每 7 天重置，剩余为当前周预算减去当期花费（最低为零），不代表可用流量或实际账单。旧缓存按活动与店铺补充已知示例日期，未知日期不推算。广告页的创建、调整、状态和策略变更按活动保留最近 20 条记录。CPO 只展示报表，费率和资格由平台确定。
- **广告总览（第 110 轮，默认 Tab；第 118 轮收口留白）**：`ozAdBoard(list)` 作为数据板块独立成 Tab（`ozAdTabs` 三 Tab：广告总览 | 广告活动 | 广告策略；活动页只留筛选 + 列表，`state.ozAdTab` 默认「总览」）。8 张紧凑 KPI 卡（广告花费含环比徽标 / 估算成交额 + 订单 / ROAS / ДРР / 曝光·点击+CTR·CPC / 活动数+店铺数 / 在投周预算+已用进度条 / 需关注；第 121 轮起每卡有强调色色条、渐变底、图标徽标与着色数值，区块标题带同色图标 `.ozAdH`）→ 花费与成交额趋势（2fr）与每日 ROAS（1fr）同行 → 花费结构（1fr：160px 环形 + 3 行紧凑结构条：花费 / 占比条 / 占比·成交额·ROAS·ДРР）与最近策略执行（1fr：`ozAsFeed` 列表行，不再用宽表格，长策略名不裁切）同行 → 按店铺（仅 Performance 授权且在范围，9 列 + 合计行，每页 2 家店分页 `state.ozAdShopPg`）→ 需关注活动（全宽 7 列：活动 / 店铺 / 提示 / 花费 / ROAS / ДРР / 操作，每页 5 个分页 `state.ozAdRiskPg`）。总览花费合计与看板「广告花费」同源（`ozAdAccess` + `ozAdPeriod`，第 114 轮后 14 天 = ₽115,925）。
- Tengo 广告策略（手动试算 / 自动运行）→ 新建或编辑条件、最低花费与**执行方式**（手动 / 自动） → 按固定 14 天试算当前范围有花费的运行中 CPC → 预览每项差异与周预算合计变化 → 确认时重新验证 → 留存最近 6 轮。ДРР 输入百分数，零成交不参与该条件。AI 自动化也按周预算校验。表单三列栅格对齐（策略名称跨两列；动作 / 幅度 / 执行方式一行；预览整行），条件为中文语义（低于 / 不高于 / 不低于 / 高于），切换指标重置阈值与步长（ROAS 2.5 / ДРР 15 / 花费 1000），动作选暂停时幅度禁用，实时显示校验结果与命中试算（`ozAsDraft` / `ozAsCheck` 与保存共用同一口径）。**自动运行**：策略卡片带「手动 / 自动 · 今日已检查 / 待检查」标签与「自动运行 / 改手动」按钮（`ozASTglAuto`）；`ozAsAuto()` 在每个演示日（`OZ_AS_DAY='2026-12-16'`）管理员在全部授权店铺范围点击「执行今日自动策略」并确认后对 `auto && 运行中 && lastAuto!==今日` 的策略用同一引擎执行一次，写 `lastAuto` 并在运行记录前插一条 `trigger:'自动'` 记录，幂等不重复执行；仅只读角色看不到开关按钮。
- 多店铺（第 114 / 118 轮）：3 家 Performance 授权店 —— 蓝鲸旗舰（俄罗斯 · FBO+FBS）、木棉优选（俄罗斯 · rFBS）、蓝鲸家居（哈萨克斯坦 · FBP）分属 2 个主体 / 2 个市场，顶部「主体 / 市场 / 店铺」切换后总览 KPI、花费结构、按店铺、需关注、活动列表、策略试算同步收敛（全量 3 店 ₽115,925；蓝鲸跨境 2 店 ₽74,787；木棉贸易 1 店 ₽41,138；哈萨克斯坦 1 店 ₽21,029）。第 118 轮补齐：广告活动页新增店铺下拉筛选（`state.ozAdShop`，按 Performance 授权店铺，`ozAdList` 过滤、重置筛选清空）；需关注活动表加「店铺」列；策略卡片与新建弹窗试算新增「覆盖 N 家店 · 店铺分布」（`ozAsShops(res)`），一眼看出策略命中落在哪些店。共 23 条活动（CPC 20 / CPO 3；运行中 15 / 已暂停 4 / 已结束 4），覆盖搜索和推荐位置、低回报、有花费无成交、商品不可售、周预算用尽、好回报与已暂停 / 已结束样本，需关注 9 个；6 条策略（AS-9001~9006，ROAS / ДРР / 花费三类条件 × 预算 / 点击目标 / 暂停三类动作），命中与试算口径一致。总览看板花费 = 看板「广告花费」= ₽115,925。
- 官方依据见 [Performance API](https://docs.ozon.ru/global/en/api/perfomance-api/)、[推广工具](https://docs.ozon.ru/global/promotion/product-promotions/product-promotion/) 和 [周预算](https://docs.ozon.ru/global/en/promotion/product-promotions/pay-per-click/weekly-budget/)。原型无网络请求，写接口路径、参数、报表限制与账户权限待联调核对。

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


### Ozon 客户运营

- **评价管理**：顶部评分卡（左：平均评分 + 星级 + 4–5 星占比；中：可点击的 5→1 星横向分布条，含条数 / 占比；右：待回复 / 低分待跟进 / 回复率及副说明）；筛选胶囊含「含媒体」（晒图 / 视频标签）；列表卡片 = 商品（店铺 · 货名 · offer_id / SKU）| 评价（星级 · 状态 · 编号 · 日期 · 买家 · 晒图标签 · 店铺回应）| 操作（回复评价 / 查看详情 + 标记处理）。低分待跟进（≤3 星且未标记）与已处理优先排序；纯评分（无文字、图片、视频）不可公开回复；内部处理标记 `handled` 可撤回，独立于回复状态；评分分布取当前店铺范围样本，排行取商品累计值。
- **买家问答**：4 格统计卡（复用营销页 `ozM2Stat` 样式，第 112 轮：全部提问 / 待回答 / 等待 ≥24h / 回答率，带占比胶囊与占比条）+ 等待时长块（≥24h 橙色并打「超 24h」标签），按等待时长倒序；提问 → 核对 SKU、属性和描述 → 模拟公开回答，评论与回答均仅模拟首次创建、不覆盖历史，接口 `/v1/review/comment/create`、`/v1/question/answer/create`。
- **买家聊天**：三栏自适应（会话列表带头像、未读胶囊、最后一条消息与时间 / 消息区每条带发送方与时间 / 关联货件与退货）。会话与历史 `/v3/chat/list`、`/v3/chat/history`，已读与发送 `/v2/chat/read`、`/v1/chat/send/message`，支持 ⌘ / Ctrl + Enter 发送；5 条俄语短语仅插入草稿、需人工发送；已读与回复独立，只读角色仅查看历史；当前会话移出筛选时自动切回全部状态并保留选中买家。
- 评价与问答可在当前筛选中逐条提交并打开下一条，已处理评价不自动打开。三页草稿按操作人、店铺和记录编号在内存隔离，关闭弹窗可恢复，刷新清空。问答和会话的 ≥24h 是固定队列筛选，独立于可配置的自动化阈值。
- 演示数据（第 108 轮）：评价 37 条（5★ 18 / 4★ 7 / 3★ 5 / 2★ 4 / 1★ 3；未回复 18 / 已回复 19；11 条带晒图或视频、2 条纯评分、低分待跟进 11 / 已处理 1）、提问 25 条（未回答 15 / 已回答 10；等待 ≥24h 8 条）、会话 18 个（3 店 9 / 5 / 4；待回复 10 / 已回复 8 / 未读 8，其中 2 个已读未回）。`buyer` / `photos` / `videos` 与消息第三项时间为演示字段。`tengo.ozon.v1` 沿用原键，旧缓存按店和编号补新种子并给旧评价回填 `buyer / photos / videos / handled`；聊天和提问的 `waitHours` 为演示日等待小时数，AR-1007 只提醒达到阈值的待回复项；`canSend` 为本地模拟开关，未知时禁发。实际订阅、发送窗口、参数限制和审核结果需按店联调。

### Ozon 财务对账

- 五页结构（第 110 轮）：财务概览 / 应计明细 / 结算与提现 / 对账中心 / 利润分析。应计净额口径 `ozNetOf(r)` = 成交额 − 退款本金 − 六类费用（销售佣金 / 物流服务 / 退货服务 / 仓储 / 收单手续费 / 其他服务）；`ozDaily()` 新增 `refund`（按退货单 × 客单价估算）与 `acquiring`（成交额 1.5%），经营看板与财务共用 `ozAggValues()`，看板 KPI 改名「应计净额（预估）」、费用构成改为 6 类。
- 财务概览（第 117 轮精细化 + 多店铺维度）：4 张 KPI 卡（应计净额 / 成交额 / 退款与平台费用 / 预估利润，含环比、迷你趋势线、利润构成条与日均 / 净额率 / 每单 / 退款率等 3 项子指标，点击直达对应明细）→「待处理事项」4 项（回单有差异 / 回单待核对 / 应计差异待核销 / 结算单等待付款，点击带筛选直达处理页）→「钱去哪了」堆叠条 + 10 项图例（成交额 → 退款本金 + 六类费用 + 广告 + 采购成本 + 预估利润，各项可点击下钻）与口径等式 → 双栏（应计净额趋势：本期柱 + 上期虚线 + 日均线 + 最高 / 最低，图表占满卡片高度、说明文字沉底；费用构成：6 类 + 退款本金，占成交额 / 每单 / 金额三列）→「结算与回款」4 阶段卡（等待付款 / 待核对 / 有差异 / 已匹配：笔数 + 金额 + 说明）与回单登记、余额快照汇总 →「各店经营对比」表（排名、成交额 / 应计净额 / 预估利润带全店占比条、费用率、退款率、利润率、待核销差异、余额、环比、查明细；多店时带合计行，单店范围自动隐藏合计）→「内部数据校验」5 项（日表完整性 / 行数 / 与看板应计 / 广告日表与活动消耗 / 商品利润合计 = 店铺利润）。
- 应计明细：三视角（按店铺日汇总 / 按收支分类 / 按类型聚合）；分类 `OZ_FIN_TYPES` = 销售收入、退款本金、销售佣金、物流服务、退货服务、仓储费用、收单手续费、其他服务；筛选、净额降序、条数 / 收入 / 扣费 / 筛选净额小计、CSV 导出、当日收支弹窗。金额按店铺日表模拟，不分摊到单个货件或 SKU。
- 结算与提现：结算单 4 账期 × 3 店 = 12 张（等待付款 3 / 待核对 2 / 有差异 2 / 已匹配 5），结算金额 = 期初未结 + 本期应计 + 调整项；2026-12A 本期应计由 `ozFinNormalize()` 从 `ozDaily()` 派生（与账面日表同源），更早账期用静态样本；回单 7 笔，管理员登记 / 更正，按戈比比较差额，一单一笔同币种到账，流水号唯一，等待付款不可登记。余额与提现 tab：`ozBalanceSeed`（待结算 + 可提现 = 店铺 balance）+ 7 条本地模拟提现流水（`ozDb.withdraws`，不向平台发起）。报表中心 tab：6 类 CSV（每日收支 / 分类明细 / 类型汇总 / 结算核对 / 对账差异 / 利润表，另可导出当前筛选）。
- 对账中心：平台应计 vs 账面日表（`ozAccrualDiffSeed` 10 笔差异样本，平台应计净额 = 账面 + 差异；筛选全部 / 待核查 / 已核销）、结算单 vs 本期应计（2026-12A 逐店 3 / 3 一致）、单笔核销与撤销、全选并批量核销（每笔以自身差异类型为核销原因）。`ozDb.finRecon` 按「店铺|日」记录操作人 / 时间 / 原因 / 备注；另附「按店铺汇总」（逐店差异笔数 / 待核销 / 已核销 / 对应差异）；仅管理员可核销 / 撤销（`OPS_MUT` 加 `^ozFinRecon`，运营 / 只读不渲染按钮，函数内再校验 `roleOf()==='管理员'`）。核销只写本机记录，不改平台账单；未映射类型不并入费用分类。
- 利润分析（第 117 轮改版）：顶部为一条「利润链路」——标题随页签变化（店铺利润 / 商品利润 / 费用结构）并在副文案标明当前范围，公式为 应计净额 − 广告花费 − 采购成本 = 预估利润 + 已核销调整 = 调整后利润（每步含占成交额 / 利润率与笔数说明）；商品利润页签额外挂 商品数 / 销量（估）/ 亏损商品 三项、费用结构页签挂 费用项 / 费用率 / 退款率，且店铺筛选 chips 变化时整条链路与堆叠条同步按所选店铺重算；下方为成交额去向堆叠条 + 图例（退款本金 / 平台费用 / 广告 / 采购 / 预估利润，占成交额）；导出按钮收进页头。店铺利润（按预估利润降序、排名、成交额与利润占比条、利润率、已核销调整、调整后利润、环比，多店带合计行）/ 商品利润（前 20、亏损标红，新增店铺筛选 chips + 筛选范围小计条：成交额 / 预估利润 / 亏损商品数）/ 费用结构（当前范围费用结构 + 各店费用率对比表：退款率 + 六类费用率 + 费用率合计 + 净额率，含合计行）三视图。采购成本取商品卡 `cost`（CNY，旧缓存按 offer_id 稳定派生），按 1 ₽ = ¥0.075 固定演示汇率折算为 RUB；商品成交额来自 `ozProductGmv()`，费用 / 退款 / 广告按成交额占比分摊；销量 = 成交额 ÷ 售价（未拆 SKU 变体）。未扣国内运费、头程、包装与退货残值。广告仅统计已授权 Performance API 的店铺。
- 数据与旧缓存：`tengo.ozon.v1` 保持不变；旧缓存按 id 补齐新增账期结算单与期初 / 应计 / 调整项，旧 4 笔回单按「结算单 | 流水号」补 3 笔新样本，并补 `withdraws` / `finRecon` / 商品 `cost` / 6 个报表模板；实测删掉新字段重载后自动补齐。
- 接口口径：对照 [Ozon 应计接口迁移公告](https://t.me/s/OzonSellerAPI?after=655) 与 [Ozon Global 结算说明](https://docs.ozon.ru/global/accounting/receiving-payments/settlements/)。应计接口 `/v1/finance/accrual/by-day`、`/v1/finance/accrual/types`、`/v1/finance/accrual/postings`，余额参考 `/v1/finance/balance`，按日销售报告 `/v1/finance/realization/by-day` 仅作接入参考（官方帮助列 Premium Plus / Pro、最近 32 个日历日，不含取消 / 未取货，中国跨境店资格待核实）。没有货件级流水时不分摊费用。权限、分页结束条件、字段映射、汇率与实际付款方案待真实账号核对；不会向 Ozon 或银行写入。

### Ozon 仓储与供货（`js/platforms/ozon/supplies.js` + `ui.js` + `data.js`，第 115 轮按真实 Ozon 路径重做）

- 背景与结论：原模块只有「仓库与配送 / FBO 供货单」两页、5 条种子，存在接口口径偏差（FBO 与 FBP 混用一条链路、缺取消 / 改清单 / 改约、定时窗写死、货位无独立入口），且缺「按销速驱动补货」的销售监控。本轮按真实卖家后台路径补齐，并新增第 3 页「补货计划」。
- 仓库与配送：FBO 平台仓（`/v1/warehouse/fbo/list` + `/v1/cluster/list`）/ FBS·rFBS 卖家仓（`/v2/warehouse/list`，`/v1/warehouse/fbs/create|update`）/ FBP 合作仓（`/v1/fbp/warehouse/list`）；新建 / 编辑卖家仓的配送方式改为配送方式复选池（`/v2/delivery-method/list`，至少 1 项）；归档前先校验（该仓有草稿 / 待预约 / 已预约 / 运输中供货单时禁止归档，对应 `/v1/warehouse/archive` 前置约束）。`/v1/product/info/stocks-by-warehouse/fbo` 按来源（入库 / 退货）拆分而非按单仓，演示沿用 `ozFboWhOf()` 稳定哈希拆 FBO 单仓并已在注释与接口文档注明。
- 供货单（FBO / FBP 两条链路，六状态 草稿 / 待预约时间窗 / 已预约 / 运输中 / 已交接 / 已取消）：`ozSupApi(kind,step)` 统一给接口名 —— FBO 草稿 `/v1/draft/direct/create`（2026-06-19 后替代已废弃的 `/v1/draft/create`）→ `/v2/draft/supply/create` → 货位 `/v1/cargoes/create`（仅 FBO）→ 时间窗 `/v2/supply-order/timeslot/list` + `/v1/supply-order/timeslot/update`（`ozTimeslots(wh)` 按目的仓错开 2 天 × 2 时段）→ 司机通行证 `/v1/supply-order/pass/create`（仅 FBO）→ 交接；FBP 独立链路 `/v1/fbp/draft/direct/create`、`/v1/fbp/draft/direct/timeslot/get · edit`、`/v1/fbp/draft/direct/registrate`，不走货位与通行证。列表行操作按状态收敛：草稿（转供货单 / 编辑 / 详情 / 删除）、待预约（预约时间窗 / 设货位（FBO）/ 详情 / ⋯）、已预约（填通行证 / 改约 / 详情 / ⋯）、运输中（确认交接 / 详情 / ⋯）、已交接与已取消仅详情；「⋯」含 设置货位（FBO 待预约）、改清单（`/v1/supply-order/content/update/validation` → `/v1/supply-order/content/update`，复用起草弹窗并带入当前清单）、改约（`/v1/supply-order/timeslot/update`）、取消（`/v1/supply-order/cancel`，二次确认，释放时间窗与货位、不再计入在途）。新建草稿弹窗按目的仓列出该店已上架商品并带 当前库存 / 在途 / 日均 / 可售天数 / 建议量，可按建议量一键填入；FBP 隐藏货位数并注明不走货位。种子 6 条六状态各 1（新增已取消样例 `OW-3012`）。
- 补货计划（销售监控 + 补货提醒，Tengo 自研，数据同源派生不落库）：`ozRestockRows(shops,days)` = 已上架商品 × 渠道组（平台仓 FBO / FBP、卖家仓 FBS / rFBS）；日均销量按初始成交快照及价格估算，双渠道演示比例 60% / 40%，无真实渠道件数；在途 = 未交接供货单（已预约 / 运输中）`ozInTransitOf(shop)`（对应 `/v3/supply-order/list`）；现货可售天数 = 渠道可售库存 ÷ 日均销量（对应 `/v1/analytics/turnover/stocks`、`/v1/analytics/stocks` 的 present / incoming）；状态 已断货（库存与在途均 0 且有销量）/ 紧急（可售 ≤ 备货提前期）/ 预警（≤ 提前期 + 安全天数）/ 正常 / 滞销（> 60 天或近 N 天无销量）；建议补货量 = `⌈日均 ×（提前期 + 安全天数）− 库存 − 在途⌉`。参数 `ozDb.restockCfg{lead:7,safe:7}` 可改（`ozRplCfg` 弹窗，0–60 整数，改后全表重算）。行内动作：平台仓「生成草稿」→ 打开已预填目的仓与建议量的供货单草稿弹窗（`/v1/draft/direct/create` 或 `/v1/fbp/draft/direct/create`）；卖家仓「改库存」→ 改到目标值（`/v2/products/stocks`）。当前快照 37 行：已断货 2 / 紧急 15 / 预警 8 / 正常 11 / 滞销 1（断货风险 17、有补货缺口 25）。不接入库龄（无库龄接口数据）。
- 销售监控的必要性：Ozon 后台「Управление остатками」官方口径即按可售天数（近 28 天日均订单，只算有货天数）判断；固定件数告警（在线商品「低库存警戒线」）无法区分快慢销，本轮保留其作为商品级提醒，并在提示里指向「补货计划」。
- AI 自动化：`OZ_AUTO_TRIG` 新增 `cover`（可售天数 ≤ 阈值，默认 7 天）触发源；`ozAutoEval` 新增 `cover` 分支 —— 对 `ozRestockRows(shops,14)` 中 日均 > 0 且可售天数 ≤ 阈值 的行按可售天数升序处理（上限 `maxPerRun`）：平台仓生成 FBO / FBP 供货单草稿（同仓同商品已有草稿幂等跳过），卖家仓把该仓库存补到目标值（护栏：同商品已有草稿幂等跳过、超上限转提醒）；新增种子规则 `AR-1009`「按可售天数补货」（阈值 7 天、每轮 5 个、需确认）。动作库 44 行（16 模块，已接入引擎 8 个），修正 supply_draft / 预约时间窗等 API 口径并新增「编辑供货单商品清单」「取消供货单」两行（仅人工确认，未接入规则）。
- 接口文档：更新「仓库与配送」「FBO供货单」（更名 FBO / FBP 供货单，FBO 与 FBP 分开列接口）、「AI 自动化」（9 类触发源、AR-1001 ~ AR-1009、44 个原子动作），新增「补货计划」条目。
- 旧缓存：`ozLoad()` 补 `restockCfg`，`ozMigrateOps()` 补 `OW-3012`；实测去掉 `OW-3012` / `restockCfg` / `AR-1009` 重载后自动补齐（供货单 6 条、规则 9 条、补货计划 37 行）。
- 回归（/tmp 副本无头 Chrome）：`node --check` data.js / supplies.js / ui.js / products.js / automation.js / api-docs.js / navigation.js 通过；u1 / u2 / u3 × 156 路由 0 异常 0 坏值 0 空页；功能回归 73 项全过（补货计划筛选 / 渠道 / 参数校验与重算 / 生成草稿预填 → 供货单 转单 → 设货位 → 预约 → 改约 → 改清单 → 通行证 → 运输中 → 交接 → 在途联动；取消 → 已取消且退出在途；FBP 独立链路；AR-1009 试运行 / 立即执行 / 待确认 5 个动作 / 同意落库）；只读 u3 点补货参数 / 改库存被拦；旧缓存兼容通过。
- 版式与多店铺（第 120 轮）：三页统一「`ozHead` 标题行（副文案收短、主按钮在右）+ 单行 `ozOlBar`（左 `ozChip` 状态 / 渠道胶囊，右 店铺下拉 / 排序 / 天数 / 搜索）」；仓库与配送 6 列（状态「已归档」并入仓库名 meta、「截单 / 交接」并入「配送方式 / 截单」）、供货单 6 列（时间窗并入「状态 / 时间窗」、货位数并入「数量 / SKU / 货位」）、补货计划 9 列固定合计 690px，1320 宽无横向裁切。三页统一包在 `.ozSupWrap` 内（紧凑样式：`ozOlBar` 不换行、胶囊 5/8 + 12px、下拉与搜索 32px / 164px，1120px 以下才允许换行），1200 窗口下三页工具栏均为 32px 单行；供货单列宽合计 870px。多店铺：仓库与配送 / 供货单工具栏带店铺下拉（`ozSupShopSel(shops,f,cur,unit,counts)` / `state.ozWhShop` / `state.ozSupShop`，计数随胶囊联动，范围单店时隐藏），新建卖家仓按店铺筛选预选店铺、新建供货单默认取所选店铺的 FBO / FBP 仓并按店铺 `optgroup` 分组；补货计划「按店铺」胶囊行（`state.ozRplShop`，附每店断货风险数 = 已断货 + 紧急），筛选后头部统计与渠道计数同步联动。

## 第 127 轮 · 多平台工作流与架构方案

### 交付边界

使用当前静态演示数据，未接入外部店铺。先修复七项平台问题，再迁移入口和发布记录的共用部分，最后调整公共店铺。沿用原有脚本加载顺序、路由、平台缓存键和原始任务状态。以下“已验证”均指本地副本。授权、报表和执行记录不能用作真实平台凭据。

### 八项问题与验收

| 商家任务 | 本轮实现 | 复测与边界 |
|---|---|---|
| Ozon 查看广告 | 渲染只读。管理员在全部授权店铺范围进入广告策略，预览后确认执行今日自动策略。按策略保存执行日 | 清空三条 lastAuto，只读打开页面数据不变。管理员执行函数首次 11 项，再次 0 项。未接定时服务 |
| 两平台撤销规则 | 执行前复核角色与范围。恢复时检查当前字段与规则目标，SKU、仓或目标不匹配则保留当前值。批次汇总记录恢复、冲突和跳过 | 两平台改价各验证正常恢复与冲突。Shopee 人工价格 112.38 未被覆盖。当前值相同但中途改过仍需服务端版本号 |
| Ozon 补货 | 历史成交额按历史价格估算件数。无渠道实销时，单组 100%，双组按平台仓 60%、卖家仓 40% 演示分配。现货覆盖不含在途，补货缺口扣在途 | 27 张卡、37 行按店铺与货号求和守恒。已预约不等于已收货，缺口为零不追加供货。真实上线需对接按渠道销量、占用、到货日、短收和取消 |
| Ozon 历史分析 | 按成交日与初始商品权重分配 GMV。历史成本与价格取种子快照，当前可售状态、库存和价格取在线卡 | 调价、归档后重算历史不变。三家店近 7、14 天商品合计分别等于店铺 GMV。估算值不代表实际成交行 |
| Shopee 发货 | 以包裹号展示本次件数、SKU 和整单数量。安排出货之后进入面单队列，交接与扫描仍是独立阶段 | SP261216010005 A、B 各 1 件。SP261216010001 单包 3 件，确认后刷新仍待打印。主动拆包与任意多 SKU 分配仍待业务验收 |
| Shopee 订单追溯 | 最近三天共用订单号、金额权重与成交商品。订单详情可打开收入明细，显示成交 SKU、原数量、估算分摊及原始入账。取消变更标注待同步 | 412 单逐笔比对商品和支付金额；实点一笔收入明细。最近三天均是待结算快照，未把这些订单虚构成已回款。成本、广告和费用仍按演示日表分摊 |
| Ozon 保存失败 | 复制和跨店再发布草稿失败时还原新增行和序号。撤销核销失败时恢复原记录 | 注入 ozSave 返回 false，复制前后数据库相等，撤销核销后保留已核销记录。三店再发布保存失败后完整还原，重试只新增 3 份草稿 |
| 公共店铺 | 共 240 家初始档案，218 启用、196 连接、44 待处理。新增 Shopee 按 shop_id 去重，未同步仅建档。Ozon Seller 按 Client-Id 操作，Performance 独立显示 | 新增 Shopee 档案 240 → 241，授权经营范围保持 10 店。Ozon 断开与恢复 3 → 2 → 3；仅管理员可操作。第 4 家无演示密钥，保持待接入。未模拟独立广告开通 |

### 架构落地与职责

1. **入口与范围**。core/app.js 和 shared/workspace.js 通过 shared/platform-kit.js 的 pkWorkspace 取得导航、范围池和渲染入口。Shopee 调 business，Ozon 调 ozonPage，描述符平台沿用 pkPage。跨页切换按同一店铺同时校验主体、市场和店名，避免无效组合。公共平台店铺使用档案池。各平台的经营数据仍在自身存储键内。
2. **动作与权限**。pkDispatch 统一入口，保留原有事件命名空间、角色捕获和业务执行器。敏感动作在执行时再次校验。规则执行、广告授权、物流模式由各平台判断。前端角色只用于演示，生产环境应重新验证用户、授权主体与店铺。
3. **发布记录**。pkTaskSelection 负责当前筛选、跨页保留、当页 ID 和可操作目标。pkTaskAllowed 在确认时复核。Shopee 按 taskId 与站点判断，保留全球商品 ID 和普通商品链路。Ozon 按导入任务、审核和变体结果判断，允许部分成功进入修复，成功 SKU 禁止重投。筛选、分页控件和详情仍使用现有平台页面。
4. **回退**。入口、任务选择和业务修复分别维护。回退入口时恢复原业务函数调用，回退选择层时恢复各自列表选择逻辑。勿删除用户缓存。旧撤销记录无法证明目标库存时保留现状。不得将共享状态枚举写回平台原始记录。

### 后续建设顺序和验收条件

| 顺序 | 共用能力 | 平台独有流程 | 验收样本 |
|---|---|---|---|
| 1 任务中心 | 任务快照、预检、错误明细、重试预览、导出 | Shopee 全球商品与站点发布分步，普通店直接发布。Ozon 商品导入与审核分步 | 同一任务混合成功、失败、超时，刷新后成功项不再写入，未知项先查 |
| 2 商品编辑 | 图片、属性、规格表、模板引用、草稿恢复 | Shopee 保留 CNSC、SIP、PFF、3PF 差异。Ozon 保留类目字典、offer_id、条码和仓型 | 两店同货号、规格部分失败、模板停用、仓失效，各自给出可修复原因 |
| 3 履约与仓储 | 时限队列、逐项结果、异常跟进、操作记录 | Shopee 按订单行分包，核实各站点拆包资格。Ozon 区分平台履约、卖家交运、自配送和合作仓供货 | A 包已交接 B 包面单失败；Ozon 供货 100 实收 80，余下 20 单独跟踪，禁止直接加到可售 |
| 4 交易与财务 | 业务单据关联、差异审批、原币汇率、追溯 | Shopee 订单收入、拨款或钱包分别处理。Ozon 应计、结算、提现、银行回单分别处理 | 核对成交、部分退款、跨月冲回、分批到账和撤销核销。现金、应计和估计利润分开 |
| 5 营销与自动化 | 权限、动作预览、冲突检测、执行幂等、补偿 | Shopee 内容与联盟退款冲佣、活动叠加。Ozon Performance 预算、最低价和平台活动约束 | 库存止损与预算放量同时命中，先阻止风险操作。中途人工变更按版本隔离 |
| 6 其他平台 | 仅接入已经通过双平台验收的组件 | TikTok Shop 保留内容、达人与样品；TEMU 保留提报、核价与备货；SHEIN 保留选款与上新；美客多保留卖家信誉、问答与售后 | 每平台至少跑正常、部分失败、失权三条任务，未核实能力不得直接开放写按钮 |
| 7 授权和同步 | 原生店铺标识、连接与同步进度、重试和撤权 | Shopee 分商家和店铺令牌；Ozon 分 Seller 与 Performance；其余按平台资格逐一核实 | 同名不同 ID、同 ID 重授权、首次同步为空、同步失败、授权中途撤销。新增店在同步前不带入历史样本 |

每步先核实目标市场、商家类型、官方参数和响应、错误码、异步回查方式，再选择平台试点。用运营、仓库、财务三个岗位交接同一批订单。分别记录模拟验证、沙盒响应和真实店验收，任何一项不能相互代替。
