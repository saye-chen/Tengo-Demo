# Shopee 平台开发文档

> 所属系统：[Tengo 多平台运营系统](../../README.md)。本文描述 Shopee 平台的经营模式、业务流程与接口口径；接口名以平台官方文档为准，接入前须核对。

## 1. 平台概况

| 项 | 说明 |
| --- | --- |
| 经营模式 | 多店运营型 · 多站点 / CNSC 全球商品链路 |
| 本地存储键 | `tengo.shopee.v17`（与其他平台隔离） |
| 展示币种 | 各站点币种（演示） |
| 路由数 | 34 条（9 个一级模块） |
| 页面接口文档覆盖 | 34 / 34（每页右下角 `API` 按钮） |
| 代码目录 | `js/platforms/shopee/` |
| 样式 | `css/style.css` + `css/studio.css` / `orders.css` / `affiliate.css` |
| 模块定义 | `js/core/navigation.js`（`groups` / `details` / `ozonNav`） |

## 2. 经营模式与核心业务对象

- **店铺形态**：已升级 CNSC（`global_product.*` 全球商品链路，merchant + shop 双令牌）· 未升级 CNSC（`product.*` 店铺级链路）· SIP 主店 / 附属店 · 本土店 · 3PF 与 PFF-3PF（库存分卖家仓 + 本地仓）· 待授权店（`db.disabled`，不进入 `scoped()`）。当前种子 11 家店铺，Shopee 业务统一只统计 10 家已授权店铺。
- **核心对象**：
  - 全球商品（父，merchant 级 `global_item_id`，负责类目 / 属性 / 规格 / 统一库存）与店铺商品（子，shop 级 `item_id`，负责售价 / 上下架 / 展示）；
  - 草稿 `db.drafts`、店铺商品 `db.shopItems`、发布任务 `db.publishTasks`（每店一条 `PT####`）；
  - 平台活动 / 店铺营销 9 种工具 / 批量活动策略 `ST####`；广告计划、广告策略 `AP####`、账户流水；联盟活动 / 达人 / 邀约 / 账单；直播、短视频、内容日历、素材；订单与包裹（支持按件拆包）、售后单；结算 / 拨款 / 钱包 / 利润；AI 自动化规则 `AR####` 与执行记录。
- **数据范围**：顶部「主体 / 市场 / 店铺」经 `scoped()` 过滤；跨模块口径以 `dayData()` / `report()` / `adDailyAgg()` 同源，看板广告花费 14 天合计 = 广告投放模块 `adAgg(adCampaigns(), 14).spend`。

## 3. 特有流程与限制

### 3.1 商品发布主流程（核心写链路）

```mermaid
flowchart TD
  A[认领 / 采集来源] --> B[采集箱草稿]
  B --> C{预检 draftErrors / preflight}
  C -- 不通过 --> B
  C -- 通过 --> D{店铺链路 shopPipeline}
  D -- 已升级 CNSC --> E[global_product.add_global_item 创建全球商品]
  E --> F[按店拆子任务 create_publish_task 单店一次]
  F --> G[get_publish_task_result 轮询]
  D -- 未升级 / 本土 / SIP --> H[product.add_item 店铺直发]
  G --> I{每店结果}
  H --> I
  I -- 成功 --> J[生成 / 更新店铺商品 item_id]
  I -- 失败 --> K[发布失败: 记录 errorCode 与用户可读原因]
  I -- 超时 / 未知 --> L[待核实 RESULT_UNKNOWN: 先查询结果]
  L -- 确认失败 --> K
  K --> M[修复后仅重发失败店铺]
  L -- 确认成功 --> J
```

1. **认领 / 建草稿**：公共选品市场 / 素材 → 认领到 Shopee，生成 `db.drafts` 草稿（编辑中），填类目、属性、规格、价格、库存、物流、图片。
2. **预检**：`draftErrors()` 校验必填字段、类目属性、SKU、价格上下限、主图、重量等；`preflight()` 给出可发布性。
3. **判定链路**：`shopPipeline()` 按店铺形态给出 `global` 或 `standard`；`eligibleTargets()` 只返回可发布店铺（排除待授权、非可发布站点、同 merchant 同站点已占用店铺；`get_publishable_shop` 不返回 SIP 附属店）。
4. **第一步（merchant 级）**：`global_product.add_global_item` 创建全球商品，幂等复用 `global_item_id`。
5. **第二步（按店拆子任务）**：`create_publish_task` 单店一次（`global_item_id` + `shop_id` + `shop_region`），返回 `publish_task_id`；`get_publish_task_result` 轮询结果，每店写一条发布记录。多店勾选是前端一键发起、后端按店拆，**不存在 `shop_id_list` 参数**。
6. **异步结果四态**：成功 / 失败 / 超时 / 待核实（`RESULT_UNKNOWN`）。超时先「重新查询结果」；确认失败才「重新发布」；已成功店铺不重发。失败原因只写用户看得懂的中文，错误码单独存 `errorCode`。
7. **发布后维护**：在线商品分 MTSKU（全球商品，统一库存 / 价格）与 MPSKU（店铺商品）；改价、改库存、上下架、同步字段按字段权限走 `global_product.*` 或 `product.*`。模板管理为本地资产，商品模板只存 `logisticsTplId` / `pricingTplId` / `sizeChartRef` 引用槽。

### 3.2 其他关键流程

- **订单与包裹**：订单与包裹为**一对多**模型；符合平台拆包资格（`split_order`）的订单可按商品数量拆成多个包裹，拆分前后商品总量必须一致，拆分后的包裹独立处理物流与交接状态；取消仅在出货前（`cancel_order` / `handle_buyer_cancellation`）；发货三步 `get_shipping_parameter` → `ship_order` → `create_shipping_document`。
- **营销**：平台活动（无 Open API 的入口标注卖家中心）+ 店铺营销 9 工具（`v2.*`）；批量策略按活动 + 店铺 + 底价 / 库存与成本规则轮询，与成本定价联动。
- **广告**：`v2.ads.*`（22 个方法，9 种广告类型）；充值、广告开关写入、自动充值只能卖家中心；自研广告策略 `AP` 支持试算与按策略执行。
- **联盟（AMS）**：`v2.ams.*` 36 项分 5 组；归因口径与账单为独立历史样本，不与看板直接相加。
- **内容运营**：直播 `/v2/livestream.*`、视频上传与数据 `/v2.media.*` / `/v2.video.*`；内容账号归属已授权店铺。
- **财务**：`v2.payment.*`；订单结算金额（含待结算）= Σ `escrow_amount`；跨境走拨款单（`get_payout_detail`），本土走钱包流水（`get_wallet_transaction_list`）；对账核销只写本机记录。
- **AI 自动化**：本地规则引擎（触发源 → 条件 / 护栏 → 原子动作 → 需确认 / 全自动 / 仅提醒 → 执行记录，可撤销），只编排已有原子能力，不连接真实调度。

### 3.3 能力分级与限制

| 分级 | 说明 |
| --- | --- |
| 官方 API（官方口径建模） | 商品 `global_product.*` / `product.*`、营销 `v2.offer.accept_offer` 与店铺工具、广告 `v2.ads.*`、联盟 `v2.ams.*`、内容 `v2.media.*` / `v2.video.*` / `v2.livestream.*`、订单 `v2.order.*` / `v2.logistics.*` / `v2.returns.*`、财务 `v2.payment.*`、授权 OAuth 流程 |
| 官方能力待核验 | 全球商品折扣（merchant 级）、平台活动自主提报 / 议价、部分广告的卖家中心专属能力 |
| Tengo 自研 | 草稿 / 预检 / 模板引用、多店批量拆任务、诊断与待办、批量营销策略、广告策略、AI 自动化规则引擎、对账核销、权限矩阵 |
| Demo 模拟 | 所有接口调用均为前端模拟，无后端与真实网络请求；广告 / 订单 / 内容等为虚构样本 |

## 4. 模块 × 页面 × 接口对照

> 由页面内置接口文档（`js/platforms/shopee/api-docs.js`）整理：**功能 → 接口 / 自研逻辑 → 说明**；授权 / 链路为该页接口范围。

### 经营概览

| 页面 | 路由 id | 核心文件 | 授权 / 链路 |
| --- | --- | --- | --- |
| 经营看板 | `经营概览/经营看板` | `js/platforms/shopee/dashboard.js` | 无直接 Open API · 只读汇总 |
| 商品分析 | `经营概览/商品分析` | `js/platforms/shopee/overview-bi.js` | 无直接 Open API · 只读分析 |
| 流量分析 | `经营概览/流量分析` | `js/platforms/shopee/overview-bi.js` | 无直接 Open API · 演示模拟 |
| 营销分析 | `经营概览/营销分析` | `js/platforms/shopee/overview-bi.js` | 无直接 Open API · 聚合广告 / 活动 / 店铺营销 |
| 经营分析 | `经营中心/经营分析` | `js/platforms/shopee/operations.js` | 无直接 Open API · 只读分析 |
| 店铺对比 | `经营中心/店铺对比` | `js/platforms/shopee/operations.js` | 无直接 Open API · 只读分析 |
| 经营诊断 | `经营中心/经营诊断` | `js/platforms/shopee/operations.js` | 无直接 Open API · 规则引擎（本地） |
| 待办中心 | `经营中心/待办中心` | `js/platforms/shopee/operations.js` | 无直接 Open API · 聚合本地待办 |

#### 经营看板（`经营概览/经营看板`）

指标全部来自本机同源数据：成交 / 订单 / 退款 / 利润由 dayData() / report() 汇总，广告花费取广告模块 adShopDay()，与订单、财务、广告模块口径一致。

- **结论条（spInsight）** → —（无直接接口）；report() 汇总出 3 条结论 + 拆解 / 诊断入口，按当前范围与周期自动生成。
- **KPI 主卡 4 + 辅卡 3 组 × 4 格** → —（无直接接口）；report() 派生，主卡带环比胶囊、辅卡带分组图标与强调色；点击 data-metric 切换趋势图。
- **成交总额趋势大图（近 7 / 14 / 30 天）** → —（无直接接口）；dayData() 日序列，柱 = 当日成交额，线 = 上期成交额与支付订单（右轴）；图表复用 ads.js 的 adChart / adHBar / adDonut。
- **店铺经营矩阵（10 家 × 8 指标）** → —（无直接接口）；report([shop]) 按店拆分；含占比条、健康度（诊断阈值）、合计行与「分析 →」下钻（按店铺筛选并进入经营分析对应主题）。
- **各店成交额走势（小倍数图）** → —（无直接接口）；dayData() 按店取日序列，点击单店只看该店。
- **站点经营摘要（按市场可下钻）** → —（无直接接口）；report() 按市场聚合，点市场卡切换顶部市场范围。
- **经营漏斗 / 费用构成 / 每日订单与退款** → —（无直接接口）；漏斗取 report() 的曝光 → 点击 → 访客 → 加购 → 支付订单；费用 = 平台佣金 + 交易手续费 + 服务费（站点费率正向计算）。
- **商品成交额排行 / 值得关注 / 店铺与利润率排行 / 商品表现** → —（无直接接口）；prodRows()、diagnostics()、report()；告警点击直达诊断、待办、采集箱、商品分析等页面。
- **广告花费口径** → `v2.ads.get_all_cpc_ads_daily_performance`；看板侧取 adShopDay()，与广告投放模块 adAgg(adCampaigns(), 14) 同源，需保持等式严格相等。
- **自研 / 本地逻辑**：dayData(shop, t) / report(shops) / adShopDay() / prodRows() / diagnostics()：跨模块唯一口径来源；公共组件 spInsight / spStat / spBar / spBizTbl 定义在 dashboard.js。

#### 商品分析（`经营概览/商品分析`）

按商品维度展示 曝光 → 点击 → 访客 → 加购 → 支付订单 漏斗，并联动诊断、在线商品、广告、平台活动。

- **KPI 4 卡 + 洞察条** → —（无直接接口）；prodRows() 汇总有成交商品数、TOP10 成交额贡献、点击率低与转化偏低 / 曝光不足商品数。
- **类目成交额结构（环形图）** → —（无直接接口）；prodRows() 按类目聚合；悬停看占比与金额。
- **商品成交额帕累托图** → —（无直接接口）；TOP10 商品成交额柱 + 累计占比线（右轴）；纯 SVG 本地绘制（spPareto）。
- **店铺 × 类目成交额矩阵** → —（无直接接口）；prodRows() 按店铺 × 类目聚合，占比条 = 占该店成交额；标注主力类目；合计行。
- **商品体检 TOP5** → —（无直接接口）；prodIssues()（PROD_RULES：点击率低 <1.5% / 转化偏低 <2.5% / 曝光不足 <5%），按严重度与成交额排序。
- **商品明细表** → —（无直接接口）；筛选标签（全部 / 点击率低 / 转化偏低 / 曝光不足 / 正常）、排序、搜索（ops.biQ）、分页（每页 10 条）；下钻弹窗 openProdModal()。
- **自研 / 本地逻辑**：spProductAnalysis()（overview-bi.js）；prodRows() / prodIssues() / openProdModal()（operations.js）。

#### 流量分析（`经营概览/流量分析`）

流量与渠道归因数据标注为演示模拟，不与真实 Shopee 流量接口对齐。

- **KPI 4 卡 + 洞察条** → —（无直接接口）；report() 派生曝光、点击、访客、支付转化率与环比。
- **曝光与点击趋势（柱 + 线双轴）** → —（无直接接口）；dayData() 日序列（cimp / cclicks），adChart 绘制。
- **曝光 → 点击 → 访客 → 加购 → 支付 转化漏斗** → —（无直接接口）；report() 当前范围汇总；各环节环比与点击→访客 / 访客→加购 / 加购→支付转化。
- **各店铺流量表现** → —（无直接接口）；report([shop]) 按店拆分；点店铺名只显示该店（ops.spScopeShop）。
- **渠道流量结构** → —（无直接接口）；CH_NAMES 渠道（自然搜索 / 付费广告 / 内容推荐 / 直接访问）按访客聚合，含访客占比与环比。
- **商品流量 TOP10 / 流量诊断** → —（无直接接口）；prodRows() 按访客排序；流量诊断列高曝光低点击、高访客低转化各前 2。
- **人群画像（折叠详情）** → —（无直接接口）；本地模拟新老客 / 性别 / 年龄 / 地区占比，按站点访客加权；官方 Open API 不提供买家画像数据。
- **自研 / 本地逻辑**：spTrafficAnalysis()（overview-bi.js）；report() / pSum() / prodRows() / PROD_RULES（operations.js）。

#### 营销分析（`经营概览/营销分析`）

广告指标来自广告模块同源聚合；平台活动与店铺营销效果取 marketing.js 样本。

- **广告 KPI（花费 / 成交额 / ROAS / ACOS / 曝光 / 点击 / CTR / CPC）** → `v2.ads.get_all_cpc_ads_daily_performance`、`v2.ads.get_product_campaign_daily_performance`、`v2.ads.get_gms_campaign_performance`；由 adAgg() / adCampaigns() 同源计算，带环比。
- **广告转化漏斗 / 指标趋势 / 计划 TOP 8** → —（无直接接口）；adAgg() 日序列；计划详情跳广告投放模块弹窗。
- **广告转化漏斗 / 花费结构 / 广告类型表现** → —（无直接接口）；adAgg() 派生；类型表现含计划数、花费、成交额、ROAS / ACOS / 花费占比与合计行。
- **广告计划 TOP8 / 推广商品 TOP8 / 店铺广告投放对比** → —（无直接接口）；adCampaigns() 聚合；可直达广告投放「详情 / 优化」与商品分析。
- **待优化清单** → —（无直接接口）；低 ROAS 计划（< 2.5）按花费列前 3 + 平台活动待处理报名 + 学习期 / 已暂停计划提醒；「优化 →」打开广告投放的优化弹窗（adOpt）。
- **平台活动报名与活动效果** → `v2.offer.accept_offer`；报名与效果样本取 db.marketing（mktRegs() / mktCampStatus()）；Open API 仅 accept_offer，其余在 CNSC 卖家中心。
- **店铺营销工具效果** → —（无直接接口）；折扣 / 秒杀 / 套装 / 加购 / 优惠券 / 关注礼 等按工具汇总曝光、点击、CTR、成交额与占比条。
- **自研 / 本地逻辑**：spMarketingAnalysis()（overview-bi.js）；广告部分取 adAgg() / adPrevAgg() / adCampaigns() / AD_METRICS（ads.js），活动部分取 mktRegs() / mktPromoStat()（marketing.js）。

#### 经营分析（`经营中心/经营分析`）

按主体 / 市场 / 店铺与周期（7 / 14 / 30 天）汇总经营指标。

- **经营概览指标 / 趋势** → —（无直接接口）；report(shops) / dayData()，与看板同源。
- **主题切换与拆解（销售 / 订单 / 利润）** → —（无直接接口）；analysisView() 按 report() / dayData() 派生指标卡、变动拆解与日明细；各概览页的结论条由 spInsight() 生成（dashboard.js）。

#### 店铺对比（`经营中心/店铺对比`）

同口径对比各店铺成交、订单、广告、利润率等。

- **店铺维度对比表 / 排行** → —（无直接接口）；report(scoped()) 按店铺拆分，广告花费与 adDailyAgg() 同源。

#### 经营诊断（`经营中心/经营诊断`）

诊断规则基于本机同源指标计算，不调用 Shopee 接口。

- **店铺级诊断规则（5 条）** → —（无直接接口）；sales / adRate / margin / cvr / refunds，由 diagnostics() 计算。
- **商品级诊断规则** → —（无直接接口）；PROD_RULES：pctr / pcvr / pexp。
- **查指标 / 一键跳转** → —（无直接接口）；handleOps() 按规则跳转对应模块或打开弹窗。

#### 待办中心（`经营中心/待办中心`）

聚合诊断、营销待处理报名、AI 自动化待确认等本机待办。

- **待办列表 / 优先级** → —（无直接接口）；jobs() 取诊断高 / 中优先级 + 营销 / 自动化待办。
- **处理 / 忽略 / 查看指标** → —（无直接接口）；taskView() / handleOps()，写 db.log。

### AI 自动化

| 页面 | 路由 id | 核心文件 | 授权 / 链路 |
| --- | --- | --- | --- |
| AI 自动化 | `AI 自动化` | `js/platforms/shopee/automation.js` | 本地规则引擎 · 动作映射业务模块 API |

#### AI 自动化（`AI 自动化`）

不连接真实平台调度、不发起真实请求；动作只改本机演示数据并写操作日志，可撤销。

- **规则 / 触发 / 条件 / 护栏 / 执行模式** → —（无直接接口）；autoEval() → autoGuardKind() → autoExec()；数据 db.automation = {rules, runs, seq}。
- **广告止损 / 控预算 / 调 ROAS** → `v2.ads.edit_manual_product_ads`、`v2.ads.edit_gms_product_campaign`；动作 pause_ad / edit_budget / edit_roas。
- **定价守护 / 改价** → `product.update_price`、`global_product.update_price`；动作 reprice。
- **库存 / 售罄止损 / 补货** → `product.update_stock`、`global_product.update_stock`；动作 adjust_stock。
- **下架商品** → `product.unlist_item`；动作 unlist_item。
- **发布失败自愈** → `global_product.create_publish_task`、`global_product.get_publish_task_result`；动作 retry_publish。
- **平台活动自动报名** → `v2.offer.accept_offer`；动作 campaign_enroll。
- **仅提醒** → —（无直接接口）；动作 notify，不调接口。
- **自研 / 本地逻辑**：autoApply() 修改本机 db；autoUndoRun() 撤销；autoApproveRun() / autoRejectRun() 处理待确认。

### 商品管理

| 页面 | 路由 id | 核心文件 | 授权 / 链路 |
| --- | --- | --- | --- |
| 采集箱 | `商品管理/采集箱` | `js/platforms/shopee/business.js` | merchant 级 global_product.* + shop 级 product.* |
| 在线商品 | `商品管理/在线商品` | `js/platforms/shopee/business.js` | MPSKU：product.*（shop 级）· MTSKU：global_product.*（merchant 级） |
| 发布记录 | `商品管理/发布记录` | `js/platforms/shopee/business.js` | 按任务链路调用 global_product.* 或 product.add_item |
| 模板管理 | `商品管理/模板管理` | `js/platforms/shopee/business.js` | 本地模板 + 平台尺码表查询 |

#### 采集箱（`商品管理/采集箱`）

草稿、认领、转交、预检为本机逻辑；点击发布才按链路调用接口。同一 merchant 同一站点只能发布 1 家店铺。

- **草稿编辑 / 保存 / 预检** → —（无直接接口）；本机 db.drafts；draftErrors() / preflight() 校验必填字段、属性、SKU、price_limit。
- **创建全球商品（第 1 步）** → `global_product.add_global_item`；merchant 级；生成 global_item_id，不上架；幂等，已有 global_item_id 直接复用。
- **发布到店铺（第 2 步）** → `global_product.create_publish_task`、`global_product.get_publish_task_result`；单店一次：global_item_id + shop_id + shop_region → publish_task_id，再轮询结果；前端多店勾选由后端按店拆子任务（不是 shop_id_list）。
- **普通商品直发** → `product.add_item`；未升级 CNSC / 本土 / SIP 店铺走 shop 级 product.add_item，无全球商品层。
- **图片 / 视频上传** → `media.upload_image`、`media.upload_video`；本地图片 / 视频压缩后仅演示，不发起上传。
- **发货渠道 / 额度参考** → `logistics.get_channel_list`、`product.get_item_limit`、`global_product.get_global_item_limit`；草稿编辑与额度校验使用。
- **认领 / 转交 / 复制 / 批量** → —（无直接接口）；claim()（app.js）与本机操作日志 db.log。

#### 在线商品（`商品管理/在线商品`）

已升级 CNSC 店铺的库存只走 global_product.update_stock；单店改价走 product.update_price；3PF 官方仓 shopeeStock 只读。

- **店铺商品（MPSKU）编辑 / 上下架 / 删除** → `product.get_item_base_info`、`product.update_item`、`product.update_price`、`product.update_stock`、`product.unlist_item`、`product.delete_item`；按 dirty 检测只调实际改动的接口；库存为 locStocks（该店绑定仓）。
- **店铺商品新建 / 规格** → `product.add_item`、`product.init_tier_variation`、`product.update_tier_variation`、`product.add_model`、`product.update_model`、`product.delete_model`；仅未升级 / 本土 / SIP 店铺可直接新建。
- **全球商品（MTSKU）资料 / 价格 / 库存** → `global_product.add_global_item`、`global_product.update_global_item`、`global_product.update_price`、`global_product.update_stock`、`global_product.delete_global_item`、`global_product.set_sync_field`；修改全球商品可同步已发布站点；删除全球商品会级联删除已发布 MPSKU。
- **已发布站点 / 可发布站点** → `global_product.get_published_list`、`global_product.get_publishable_shop`；get_publishable_shop 不返回 SIP 附属店（主店发布成功后平台自动同步）。
- **追加发布 / 发布任务** → `global_product.create_publish_task`、`global_product.get_publish_task_result`；单店一次，多店拆子任务。
- **尺码表 / 物流 / 店铺信息** → `product.get_size_chart_list`、`global_product.get_size_chart_list`、`logistics.get_shipping_parameter`、`shop.get_shop_info`；模板与物流信息参考。
- **图片 / 视频** → `media.upload_image`、`media.upload_video`；本地资源演示。
- **自研 / 本地逻辑**：storePrice / shopVisibleLocs() / siStockTotal() 负责多仓库存与价格换算；跨模块同源。

#### 发布记录（`商品管理/发布记录`）

每店一条任务记录（PT####），含 operator / attempt / errorCode / failReason / pipeline / shopType。

- **全球链路发布任务** → `global_product.create_publish_task`、`global_product.get_publish_task_result`；第 2 步失败时保留 global_item_id，重新发布复用；待核实先重新查询再重试。
- **普通商品链路任务** → `product.add_item`；product 链路无 publish_task_id。
- **任务详情 / 失败原因 / 操作记录** → —（无直接接口）；taskUserReason() 将错误码转为可读原因 + 下一步提示；TASK_REASON 覆盖 RESULT_UNKNOWN / CREATE_PUBLISH_TASK_FAILED / AUTH_TOKEN_INVALID。
- **重新发布 / 重新查询结果** → `global_product.get_publish_task_result`、`global_product.create_publish_task`；只重发失败店铺，不重跑已成功店铺。

#### 模板管理（`商品管理/模板管理`）

商品模板只存引用槽（logisticsTplId / pricingTplId / sizeChartRef），不存副本；平台尺码表只读，本地模板为待同步草稿。

- **商品模板 / 物流模板 / 定价模板** → —（无直接接口）；db.templates 本机维护；套用规则在编辑表单（品牌 / 重量 / 尺寸 / 发货天数 / 保存状况 / 保修期 / 产地；类目一致时套属性与规格）。
- **平台尺码表** → `product.get_size_chart_list`、`global_product.get_size_chart_list`；只读查询；本地自制尺码表无 Open API 写入能力，仅作待同步草稿。
- **自研 / 本地逻辑**：sizeChartRule() / scCanUseTemplate() / sizeChartLimit() 校验尺码表可用性与限制。

### 活动营销

| 页面 | 路由 id | 核心文件 | 授权 / 链路 |
| --- | --- | --- | --- |
| 营销总览 | `活动营销/营销总览` | `js/platforms/shopee/marketing.js` | 无直接 Open API · 汇总活动 / 店铺营销 / 策略 |
| 平台活动 | `活动营销/平台活动` | `js/platforms/shopee/marketing.js` | Open API 仅 v2.offer.accept_offer |
| 店铺营销 | `活动营销/店铺营销` | `js/platforms/shopee/marketing.js` | 店铺级 v2.* 营销工具 API（8 个工具）+ 全球商品折扣本地模拟 |

#### 营销总览（`活动营销/营销总览`）

汇总平台店铺营销（8 个自建工具 + 全球商品折扣）与平台活动报名；营销数据存在 db.marketing。

- **KPI 3 组 × 4 格（促销结果 / 进行中 / 待处理与提醒）** → —（无直接接口）；mktPromoStat() 活动带动成交 / 订单 / 曝光 / 点击（折 CNY）；mktStatus() 统计进行中 / 即将开始 / 已停用 / 已结束；mkPendingCount() 统计平台活动待处理报名。
- **待办与提醒（可点击直达）** → —（无直接接口）；平台活动待处理（mktGoPending）、48 小时内结束、即将开始、平台活动报名中；data-go 直达店铺营销 / 平台活动。
- **店铺营销表现（BI 表）** → —（无直接接口）；10 家店铺 × 活动带动成交 / 订单 / 曝光 / 点击率 / 进行中 / 即将开始 / 平台活动中 / 待处理，含占比条、合计行、每页 5 家；「看活动 →」（mktOvShop）把范围切到该店并进入店铺营销。
- **未来 14 天营销节奏 / 活动成交 TOP5 / 按营销工具分布** → —（无直接接口）；由店铺营销活动起止时间与 mktPromoStat() 本地聚合（演示效果）。
- **快捷新建 9 种营销工具 + 全球商品折扣** → —（无直接接口）；调 mktNew / mktNewPick → 各工具表单（接口见「店铺营销」）。
- **营销日历 / 进行中列表 / API 能力矩阵** → —（无直接接口）；自建活动开始与结束、平台活动报名截止与开始；矩阵汇总 8 个店铺营销工具官方接口与校验要点（本地静态说明）。
- **批量活动策略（ST3001–ST3014）** → —（无直接接口）；本地轮询模拟；已并入「活动营销/平台活动」页签，营销总览不再单列。
- **自研 / 本地逻辑**：mktOverview()（marketing.js）；活动效果 mktPromoStat()、报名 mktRegs() / mktCampStatus() / mkPendingCount()。

#### 平台活动（`活动营销/平台活动`）

平台活动报名无完整公开 Open API：自主提报 / 商品议价 / 商品确认在 CNSC 卖家中心 → 营销中心 → 活动报名操作；Tengo 编排批量策略本地模拟。

- **报名 / 接受活动邀约** → `v2.offer.accept_offer`；页面报名与批量策略命中后的报名动作。
- **批量活动策略轮询** → `v2.offer.accept_offer`；本地模拟扫描覆盖活动与适用店铺，命中新上架商品 / 新报名期自动提交。
- **活动列表 / 我的报名 / 效果** → —（无直接接口）；db.marketing 本机样本（20 个活动 / 55 条报名）。

#### 店铺营销（`活动营销/店铺营销`）

新建 / 修改 / 结束 / 删除对应接口见下方；全球商品折扣的公开接口待核对，当前仅在 CNSC 本地模拟。

- **折扣促销** → `v2.discount.add_discount`、`v2.discount.update_discount`、`v2.discount.end_discount`、`v2.discount.delete_discount`；新建折扣至少提前 1 小时，时长至少 1 小时且不足 180 天。折后价按 item × model 设置，折扣幅度 ≤90%。
- **店铺秒杀** → `v2.shop_flash_sale.get_time_slot_id`、`v2.shop_flash_sale.create_shop_flash_sale`、`v2.shop_flash_sale.update_shop_flash_sale`、`v2.shop_flash_sale.delete_shop_flash_sale`、`v2.shop_flash_sale.delete_shop_flash_sale_items`；指定未来 2 周内场次时段。
- **套装优惠** → `v2.bundle_deal.add_bundle_deal`、`v2.bundle_deal.update_bundle_deal`、`v2.bundle_deal.end_bundle_deal`、`v2.bundle_deal.delete_bundle_deal`；任选 N 件固定套装价 / 折扣 / 立减。
- **加购优惠** → `v2.add_on_deal.add_add_on_deal`、`v2.add_on_deal.update_add_on_deal`、`v2.add_on_deal.end_add_on_deal`、`v2.add_on_deal.delete_add_on_deal`；主商品 + 加购商品（可设 0 作赠品）。
- **优惠券** → `v2.voucher.add_voucher`、`v2.voucher.update_voucher`、`v2.voucher.end_voucher`、`v2.voucher.delete_voucher`；voucher_type 1 店铺券 / 2 商品券（需 item_list）。
- **关注礼** → `v2.follow_prize.add_follow_prize`、`v2.follow_prize.update_follow_prize`、`v2.follow_prize.end_follow_prize`、`v2.follow_prize.delete_follow_prize`；买家关注店铺即发优惠券到券包。
- **精选商品** → `v2.top_picks.add_top_picks`、`v2.top_picks.update_top_picks`、`v2.top_picks.delete_top_picks`；店铺首页精选集合，每集合 1–8 个商品。
- **店铺分类** → `v2.shop_category.add_shop_category`、`v2.shop_category.update_shop_category`、`v2.shop_category.delete_shop_category`；店铺内自定义分类与商品排序。
- **全球商品折扣** → —（无直接接口）；公开接口待核对（CNSC 卖家中心 → 营销中心 → 全球商品折扣）；当前为本地模拟、待同步草稿。
- **自研 / 本地逻辑**：MKT_API / MKT_TOOL 管理 9 种工具字段与校验；db.marketing 存本机活动。

### 广告投放

| 页面 | 路由 id | 核心文件 | 授权 / 链路 |
| --- | --- | --- | --- |
| 广告投放 | `广告投放` | `js/platforms/shopee/ads.js` | 店铺级 v2.ads.*（22 个方法） |

#### 广告投放（`广告投放`）

9 种广告类型中仅部分可由 Open API 管理（AD_API_TYPES）；充值、开关写入、大促活动 / ROAS 保障仅卖家中心。

- **广告账户余额 / 开关** → `v2.ads.get_total_balance`、`v2.ads.get_shop_toggle_info`；get_shop_toggle_info 只读；充值 / 自动充值设置在卖家中心完成（本页本地模拟）。
- **计划列表 / 详情** → `v2.ads.get_product_level_campaign_id_list`、`v2.ads.get_product_level_campaign_setting_info`、`v2.ads.get_gms_campaign_performance`、`v2.ads.get_gms_item_performance`；product_level 计划与 GMS 全站推广计划。
- **效果数据** → `v2.ads.get_all_cpc_ads_daily_performance`、`v2.ads.get_all_cpc_ads_hourly_performance`、`v2.ads.get_product_campaign_daily_performance`；店铺 / 计划维度日、小时表现；adDailyAgg() / adAgg() 同源。
- **创建 / 编辑 / 暂停 / 删除** → `v2.ads.create_manual_product_ads`、`v2.ads.edit_manual_product_ads`、`v2.ads.edit_manual_product_ad_keywords`、`v2.ads.create_gms_product_campaign`、`v2.ads.edit_gms_product_campaign`、`v2.ads.edit_gms_item_product_campaign`、`v2.ads.list_gms_user_deleted_item`；手动商品广告、商品全站推广、店铺全站推广；关键词单独维护。
- **自动商品广告（不推荐新接入）** → `v2.ads.create_auto_product_ads`、`v2.ads.edit_auto_product_ads`；官方标注 coming offline soon，页面有提示。
- **资格 / 建议 / 关键词** → `v2.ads.check_create_gms_product_campaign_eligibility`、`v2.ads.get_recommended_keyword_list`、`v2.ads.get_product_recommended_roi_target`、`v2.ads.get_create_product_ad_budget_suggestion`、`v2.ads.get_ads_facil_shop_rate`；创建前资格检查、预算建议、推荐关键词、ROI 目标；Ads Fácil 仅巴西站点。
- **广告策略（AP）与批量执行** → `v2.ads.edit_manual_product_ads`、`v2.ads.edit_gms_product_campaign`、`v2.ads.edit_gms_item_product_campaign`；本地 adPolicies 条件评估 + 试算；执行时调用对应 edit_* 接口。
- **自研 / 本地逻辑**：adDb() / db.ads.ledger / 操作记录 / 优化建议为本地模拟；平台活动广告任务无 Open API。

### 联盟营销

| 页面 | 路由 id | 核心文件 | 授权 / 链路 |
| --- | --- | --- | --- |
| 联盟营销 | `联盟营销` | `js/platforms/shopee/affiliate.js` | 店铺级 v2.ams.*（36 项） |

#### 联盟营销（`联盟营销`）

官方目录 36 项，需核实应用权限与站点资格；归因成交不等于增量，历史样本独立于经营看板。

- **公开活动与佣金（14 项）** → `v2.ams.get_open_campaign_added_product`、`v2.ams.get_open_campaign_not_added_product`、`v2.ams.batch_add_products_to_open_campaign`、`v2.ams.add_all_products_to_open_campaign`、`v2.ams.get_auto_add_new_product_toggle_status`、`v2.ams.update_auto_add_new_product_setting`、`v2.ams.batch_edit_products_open_campaign_setting`、`v2.ams.edit_all_products_open_campaign_setting`、`v2.ams.batch_remove_products_open_campaign_setting`、`v2.ams.remove_all_products_open_campaign_setting`、`v2.ams.get_open_campaign_batch_task_result`、`v2.ams.get_optimization_suggestion_product`、`v2.ams.batch_get_products_suggested_rate`、`v2.ams.get_shop_suggested_rate`；已加入 / 未加入商品、批量加佣 / 移除 / 任务回查、建议佣金；全店异步操作走 task_id 回查。
- **选品和达人（4 项）** → `v2.ams.get_targeted_campaign_addable_product_list`、`v2.ams.get_recommended_affiliate_list`、`v2.ams.get_managed_affiliate_list`、`v2.ams.query_affiliate_list`；定向活动可选商品、平台推荐 / 已管理 / 搜索达人。
- **定向活动（7 项）** → `v2.ams.create_new_targeted_campaign`、`v2.ams.get_targeted_campaign_list`、`v2.ams.get_targeted_campaign_settings`、`v2.ams.update_basic_info_of_targeted_campaign`、`v2.ams.edit_product_list_of_targeted_campaign`、`v2.ams.edit_affiliate_list_of_targeted_campaign`、`v2.ams.terminate_targeted_campaign`；创建、列表、配置、改基础信息 / 商品 / 达人、终止（不可恢复）。
- **效果分析（8 项）** → `v2.ams.get_performance_data_update_time`、`v2.ams.get_shop_performance`、`v2.ams.get_product_performance`、`v2.ams.get_affiliate_performance`、`v2.ams.get_content_performance`、`v2.ams.get_campaign_key_metrics_performance`、`v2.ams.get_open_campaign_performance`、`v2.ams.get_targeted_campaign_performance`；店铺 / 商品 / 达人 / 内容 / 活动维度表现与公开 vs 定向对比。
- **转化与核销（3 项）** → `v2.ams.get_conversion_report`、`v2.ams.get_validation_list`、`v2.ams.get_validation_report`；转化订单明细（7 天 last-click；间接订单按 30% 计佣）、核销账单与下钻对账。
- **自研 / 本地逻辑**：达人档案 / 备注 / 收藏 / 邀约 / 账单核销 / CSV 为本地演示；buildOrders(i) 每店 30 笔样本订单。

### 内容运营

| 页面 | 路由 id | 核心文件 | 授权 / 链路 |
| --- | --- | --- | --- |
| 内容总览 | `内容运营/内容总览` | `js/platforms/shopee/studio.js` + `studio-art.js` | 无直接 Open API · 汇总本地内容行 |
| 直播管理 | `内容运营/直播管理` | `js/platforms/shopee/studio.js` + `studio-art.js` | 店铺级 v2.livestream.* |
| 短视频管理 | `内容运营/短视频管理` | `js/platforms/shopee/studio.js` + `studio-art.js` | 店铺级 v2.video.* / v2.media.* |
| 内容日历 | `内容运营/内容日历` | `js/platforms/shopee/studio.js` + `studio-art.js` | 本地排期 · 发布 / 开播复用内容接口 |
| 内容素材库 | `内容运营/内容素材库` | `js/platforms/shopee/studio.js` + `studio-art.js` | 本地素材 · 上传对应 media / livestream 接口 |
| 内容分析 | `内容运营/内容分析` | `js/platforms/shopee/studio.js` + `studio-art.js` | 店铺级 v2.video.* / v2.livestream.* |

#### 内容总览（`内容运营/内容总览`）

按店铺汇总直播与短视频运营数据；每店 6 行（直播 3 + 短视频 3），缺行由 studio.js 自动补。

- **内容 KPI / 待办 / 今日排期** → —（无直接接口）；db.studioRows 本机样本；被授权失效店铺由 blocked() 拦截。

#### 直播管理（`内容运营/直播管理`）

页面「策划直播 / 模拟开播 / 结束场次 / 管理商品队列 / 互动区」对应下列接口；真实接入需轮询或接推送。

- **直播场次** → `v2.livestream.upload_image`、`v2.livestream.create_session`、`v2.livestream.update_session`、`v2.livestream.start_session`、`v2.livestream.end_session`、`v2.livestream.get_session_detail`；创建需标题与封面 URL，标题及可选描述各不超过 200 字符，测试标志 is_test 可选、修改、开播、结束、查详情（含推流地址）。
- **直播商品与讲解** → `v2.livestream.add_item_list`、`v2.livestream.delete_item_list`、`v2.livestream.update_item_list`、`v2.livestream.get_item_list`、`v2.livestream.get_item_count`、`v2.livestream.get_show_item`、`v2.livestream.update_show_item`、`v2.livestream.delete_show_item`、`v2.livestream.apply_item_set`、`v2.livestream.get_item_set_list`、`v2.livestream.get_item_set_item_list`；管理商品队列、开始 / 停止讲解、商品集。
- **直播互动** → `v2.livestream.get_latest_comment_list`、`v2.livestream.post_comment`、`v2.livestream.ban_user_comment`、`v2.livestream.unban_user_comment`；评论、禁言 / 解除禁言；页面评论为本地模拟。
- **直播复盘** → `v2.livestream.get_session_metric`、`v2.livestream.get_session_item_metric`；场次级与商品级表现。

#### 短视频管理（`内容运营/短视频管理`）

edit_video_info 仅发布前可用，已发布视频不可编辑（只可删除）；本地视频仅浏览器预览（IndexedDB），不发起上传。

- **视频上传（分片）** → `v2.media.init_video_upload`、`v2.media.upload_video_part`、`v2.media.complete_video_upload`、`v2.media.get_video_upload_result`、`v2.media.cancel_video_upload`；先分片上传得 video_upload_id，再推送或查询最终状态（SUCCEEDED / FAILED / CANCELLED）。
- **视频管理** → `v2.video.get_cover_list`、`v2.video.edit_video_info`、`v2.video.post_video`、`v2.video.get_video_list`、`v2.video.get_video_detail`、`v2.video.delete_video`；取帧选封面、发布前编辑、发布、列表 / 详情、删除草稿或已发布视频。

#### 内容日历（`内容运营/内容日历`）

按店铺当地时间统筹发布与开播排期；排期数据为本机模拟。

- **日程新增 / 调整 / 跳转** → —（无直接接口）；本机 db.studioRows 排期。
- **从日历发布视频 / 开播** → `v2.video.post_video`、`v2.livestream.create_session`、`v2.livestream.start_session`；对应短视频 / 直播管理动作。

#### 内容素材库（`内容运营/内容素材库`）

素材为本地示例（studio-art.js 的模板图 / POD 图案），上传能力对应视频分片上传与直播图片上传。

- **素材列表 / 选用 / 删除** → —（无直接接口）；本机 db / studio-art.js。
- **上传视频 / 直播封面图** → `v2.media.init_video_upload`、`v2.livestream.upload_image`；真实接入时先初始化上传再分片 / 提交。

#### 内容分析（`内容运营/内容分析`）

整体与单条视频的互动、转化、趋势、受众与关联商品表现；直播场次与商品级指标。

- **短视频整体表现** → `v2.video.get_overview_performance`、`v2.video.get_metric_trend`、`v2.video.get_user_demographics`、`v2.video.get_product_performance_list`、`v2.video.get_video_performance_list`；概览、趋势、受众画像、关联商品与单条视频列表。
- **单条视频下钻** → `v2.video.get_video_detail_performance`、`v2.video.get_video_detail_metric_trend`、`v2.video.get_video_detail_audience_distribution`、`v2.video.get_video_detail_product_performance`；单条视频表现、趋势、受众分布、带货商品。
- **直播复盘** → `v2.livestream.get_session_metric`、`v2.livestream.get_session_item_metric`；场次级与商品级指标。

### 订单管理

| 页面 | 路由 id | 核心文件 | 授权 / 链路 |
| --- | --- | --- | --- |
| 订单总览 | `订单管理/订单总览` | `js/platforms/shopee/order-desk.js` | 店铺级 order.* / v2.order.*（只读汇总 + 查询接口） |
| 我的订单 | `订单管理/我的订单` | `js/platforms/shopee/orders.js` | 店铺级 order.* / v2.order.* |
| 批量发货 | `订单管理/批量发货` | `js/platforms/shopee/orders.js` | 店铺级 logistics.* |
| 物流追踪 | `订单管理/物流追踪` | `js/platforms/shopee/orders.js` | 店铺级 logistics.* |
| 售后管理 | `订单管理/售后管理` | `js/platforms/shopee/orders.js` | 店铺级 returns.* / v2.returns.* |

#### 订单总览（`订单管理/订单总览`）

按 7 / 14 / 30 天查看支付订单、成交金额、客单价、支付率与退款率，支持上期对比、店铺排名与待办跳转；待办使用近三天明细快照。

- **订单 / 包裹查询** → `get_order_list`、`get_order_detail`、`get_package_detail`、`split_order`；按订单查包裹列表与发货期限；一单多包按 package_number 区分。按件拆分需市场白名单，安装服务不可按件拆。仅店铺 600001 模拟单 SKU 两包，整单数量守恒。
- **KPI / 趋势 / 店铺排名** → —（无直接接口）；本地订单样本聚合（ordAggregate / ordTrend）。

#### 我的订单（`订单管理/我的订单`）

卖家取消仅安排出货前可调用；买家取消申请单独 ACCEPT / REJECT；订单备注仅本机保存。

- **订单列表 / 详情 / 备注 / 操作记录** → `get_order_list`、`get_order_detail`、`get_package_detail`；列表与详情使用本机样本；备注、操作记录本地保存。
- **卖家取消订单** → `v2.order.cancel_order`；仅 READY_TO_SHIP 前可调用；OUT_OF_STOCK 必带 item_list，部分取消用 partial_cancel_item_list。
- **响应买家取消申请** → `v2.order.handle_buyer_cancellation`；ACCEPT / REJECT，取消申请暂停出货。

#### 批量发货（`订单管理/批量发货`）

仅处理本页所选包裹；仓库交接后等待独立的模拟揽收回传；Dropoff 须在出货期限内交寄网点扫描。

- **读取可用寄件方式** → `get_shipping_parameter`；pickup / dropoff / non_integrated；寄件渠道、揽收时段为模拟值。
- **安排出货** → `ship_order`；订单转为 PROCESSING；支持一单多包分店选择寄件方式。
- **创建 / 查询面单** → `create_shipping_document`、`get_shipping_document_result`、`get_shipping_document_data_info`；面单重试与补打。
- **回填运单号（Non-integrated）** → `get_tracking_number`；回填承运商与运单号。

#### 物流追踪（`订单管理/物流追踪`）

仓库交接只是内部动作，揽收和派送取承运商轨迹（LOGISTICS_PICKUP_DONE → LOGISTICS_DELIVERED）。

- **包裹轨迹与状态** → `v2.logistics.get_tracking_info`、`get_package_detail`、`get_tracking_number`；批量发货与物流追踪按包裹计数，支持一单多包。

#### 售后管理（`订单管理/售后管理`）

按售后单计数，按申请金额模拟退款；争议需演示邮箱、原因和凭证。

- **售后单列表 / 详情** → `get_return_list`、`get_return_detail`；按售后单维度查询。
- **仅退款 / 退货退款处理** → `get_available_solution`、`confirm`、`offer`、`v2.returns.accept_offer`；仅退款走 get_available_solution → confirm；退货退款走 offer / accept_offer。
- **争议举证** → `get_return_dispute_reason`、`v2.returns.dispute`；先查争议原因再提交争议。

### 财务管理

| 页面 | 路由 id | 核心文件 | 授权 / 链路 |
| --- | --- | --- | --- |
| 财务概览 | `财务管理/财务概览` | `js/platforms/shopee/finance.js` | 店铺级 v2.payment.* |
| 收入明细 | `财务管理/收入明细` | `js/platforms/shopee/finance.js` | 店铺级 v2.payment.* |
| 打款与钱包 | `财务管理/打款与钱包` | `js/platforms/shopee/finance.js` | 跨境 v2.payment.get_payout_detail · 本土 v2.payment.get_wallet_transaction_list |
| 结算对账 | `财务管理/结算对账` | `js/platforms/shopee/finance.js` | 店铺级 v2.payment.* |
| 利润分析 | `财务管理/利润分析` | `js/platforms/shopee/finance.js` | 无新增接口 · 本地计算 |

#### 财务概览（`财务管理/财务概览`）

对齐卖家中心「我的收入 My Income」口径：订单结算金额（含待结算）= Σ escrow_amount（Released + To Release + Pending）；跨境走拨款单，本土走钱包流水。

- **资金三段（待结算 / 待放款 / 已放款）** → `v2.payment.get_income_overview`、`v2.payment.get_income_detail`、`v2.payment.get_escrow_detail`；收入状态：CB 0 To Release / 1 Released / 2 Pending；仅 Released 用 date_from / date_to（≤14 天）。
- **拨款 / 钱包摘要** → `v2.payment.get_payout_detail`、`v2.payment.get_wallet_transaction_list`；跨境店 CB 走拨款单，本土店 Local 走钱包流水。两个接口查询窗口各不超过 15 天，长周期要分窗并翻页。
- **趋势 / 预测 / 店铺汇总** → —（无直接接口）；本地同源聚合（finAgg / finTrendSvg / finForecast）。

#### 收入明细（`财务管理/收入明细`）

订单级收入明细；Released 状态才使用 date_from / date_to（跨度 ≤14 天），Pending / To Release 返回当前全部在途记录。

- **订单级收入列表** → `v2.payment.get_income_detail`；My Income「收入明细」同源；Local 1 Released / 2 Pending；CB 0 To Release / 1 Released / 2 Pending；cursor + page_size 翻页。
- **单笔订单收入明细** → `v2.payment.get_escrow_detail`；入参 order_sn；先有 order_sn 再查。
- **批量刷新** → `v2.payment.get_escrow_detail_batch`；一次多订单。
- **已放款订单清单** → `v2.payment.get_escrow_list`；release_time_from / release_time_to；page_no / page_size ≤100。

#### 打款与钱包（`财务管理/打款与钱包`）

拨款单仅跨境店 CB 适用；钱包流水仅本土店 Local 适用；钱包 / 提现操作仅卖家中心。

- **拨款记录** → `v2.payment.get_payout_detail`；payout_time_from / payout_time_to 跨度 ≤15 天，page_no / page_size ≤100，起始时间不早于 2022-05-01；返回 payout_info + escrow_list + offline_adjustment_list。
- **拨款信息 / 收款账户** → `v2.payment.get_payout_info`、`v2.payment.get_payment_method_list`；服务商 / 收款账户。
- **钱包流水** → `v2.payment.get_wallet_transaction_list`；create_time_from / create_time_to ≤15 天，page_size ≤100；transaction_type 101 / 102 / 201 / 202 / 203 / 401 / 402 / 450 / 455 / 460 等。
- **广告 / 服务类扣费** → `v2.payment.get_billing_transaction_info`；与 Ads API 花费对账（演示口径）。

#### 结算对账（`财务管理/结算对账`）

平台拨款单 vs Tengo 账面：账面应结算 = 本批次订单 escrow_amount 之和；账单金额 = payout_info.from_amount；差异 = offline_adjustment_list 调整项之和 + 未解释差额；核销只写本机记录并记日志。

- **批次 / 订单核对** → `v2.payment.get_payout_detail`、`v2.payment.get_escrow_detail`；拨款单与订单明细同源。
- **收入报表（周报 / 月报）** → `v2.payment.generate_income_statement`、`v2.payment.get_income_statement`；statement_type=1 周报 / 2 月报；先 generate 再凭 statement_id 轮询 get 取文件链接（异步）。
- **收入报告（按放款时间）** → `v2.payment.generate_income_report`、`v2.payment.get_income_report`；release_time_from / release_time_to；凭 income_report_id 取文件链接（异步）。
- **自研 / 本地逻辑**：核销 / 撤销核销写 db.finance 与 db.log，不改平台账单；finRecon* 本地逻辑。

#### 利润分析（`财务管理/利润分析`）

收入取 v2.payment.* 同源口径，费用与广告分摊取本地同源数据；实际利润待核销。

- **利润拆解 / 趋势 / 店铺对比** → —（无直接接口）；finAgg() / finTrendSvg() / 订单与广告同源数据；金额保留 2 位小数。

