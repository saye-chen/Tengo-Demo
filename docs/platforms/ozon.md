# Ozon 平台开发文档

> 所属系统：[Tengo 多平台运营系统](../../README.md)。本文描述 Ozon 平台的经营模式、业务流程与接口口径；接口名以平台官方文档为准，接入前须核对。

## 1. 平台概况

| 项 | 说明 |
| --- | --- |
| 经营模式 | 多店运营型 · 商品卡 + 仓型履约（FBO / FBS / rFBS / FBP） |
| 本地存储键 | `tengo.ozon.v1`（与其他平台隔离） |
| 展示币种 | RUB ₽（跨境结算） |
| 路由数 | 29 条（9 个一级模块） |
| 页面接口文档覆盖 | 29 / 29（每页右下角 `API` 按钮） |
| 代码目录 | `js/platforms/ozon/` |
| 样式 | `css/ozon.css` |
| 模块定义 | `js/core/navigation.js`（`groups` / `details` / `ozonNav`） |

## 2. 经营模式与核心业务对象

- **店铺与授权**：4 家店铺（3 已授权 + 1 待授权）；一店一 Client-Id，Seller API（Client-Id + Api-Key）与 Performance API（广告）分列授权状态。待授权店不进入统计与筛选。
- **仓型与履约**：FBO（平台仓，库存只读）· FBS（卖家仓，可改库存）· rFBS（跨境卖家仓，退货需决策）· FBP（合作仓，只读）。
- **核心对象**：
  - 商品卡（`offer_id` 店内唯一，操作统一用组合键 `店铺|offer_id`）与采集箱草稿（`OD-`）；
  - 发布任务 `PB-`（一份草稿 = 一家店 = 一次 `/v3/product/import`）；
  - 本地模板（商品 / 尺码表 / 物流 / 定价，模板只存引用槽）；
  - 平台活动 / 我的促销（5 种机制）/ 促销码（卖家码 + 平台码聚合）/ 折扣申请 / 批量策略 `MS-`；
  - 广告活动（CPC / CPO）与广告策略 `AS-`；
  - 货件、退货、发货交接；仓库、FBO/FBP 供货单（六状态）、补货计划（`lead + safe` 安全线）；
  - 结算单 / 银行回单 / 提现 / 应计差异 / 对账核销；评价、问答、聊天；
  - AI 自动化规则 `AR-`（19 类触发源、13 个引擎动作、每日巡检、提醒中心、待人工确认）。
- **同源口径**：`ozDaily()` 生成 28 天店铺日序列（含广告花费取广告活动 `hist / daily`），`ozReport(shops, days)` 汇总本期 / 上期；应计净额 `ozNetOf(r)` = 成交额 − 退款本金 − 六类费用；预估利润 = 应计净额 − 广告花费 − 采购成本；调整后利润 = 预估利润 + 已核销差异。

## 3. 特有流程与限制

### 3.1 商品发布流程（无全球商品层）

```mermaid
flowchart TD
  A[认领 / 选品来源] --> B[采集箱草稿 OD- 单店]
  B --> C[编辑完善 + 预检 ozDraftPreflight]
  C -- 有错 --> B
  C -- 通过 --> D[ozPubSubmit 每草稿一条发布任务 PB-]
  D --> E[/v3/product/import 提交/]
  E --> F[/v1/product/import/info 查询/]
  F -- 处理中 / 待核实 --> G[只允许查询结果]
  F -- 部分成功 --> N[保留成功货号，仅处理失败变体]
  N --> H[预检并确认重试]
  F -- 资料退回 --> B
  F -- 可重试失败 --> H
  H --> E
  F -- 成功 --> I[已导入，查询商品审核和分组状态]
  I --> J{审核结果}
  J -- 通过 --> K[已上架]
  J -- 被拒 --> L[被拒: 补齐属性 / 重新提交审核]
  J -- 归档 --> M[恢复上架 unarchive]
```

- Ozon 没有「全球商品」父层：一份草稿只归属一家店铺，发布走店铺级异步任务；商品卡操作键为 `店铺|offer_id`。
- 状态：草稿 `编辑中 / 待发布 / 发布中 / 部分成功 / 发布失败 / 已发布`；任务 `处理中 / 成功 / 部分成功 / 失败 / 待核实`，任务成功后的审核态直接读商品卡（`审核中 / 已上架 / 被拒 / 归档`）。
- 多规格按 `offer_id` 逐 SKU 核对回执；已成功变体独立建卡，重发仅针对确认失败的货号。
- 库存：FBO 只读；FBS / rFBS 可按仓修改，单次接口上限 100 对；FBO / FBP 计划数量不直接转为可售。
- 价格：改价走 `/v1/product/import/prices`（同商品每小时最多 10 次演示约束）；建议价不得低于促销最低价，划线价 ≥ 售价。
- 模板：无「套用模板到已有草稿」；模板管理只做「按模板创建商品（生成新草稿）」与「草稿存为模板」；被引用模板删除受保护。

#### 规格与分组核验

草稿的 `tier` 定义维度，`skus` 保存组合、启停与独立报价。公共素材按序号分配，单行可覆盖主图。创建分组或加入已有分组时，先记录 `intendedModel`，在发布记录核验后才将型号写入 `model`。独立发布不加入分组。商家可在在线商品维护规格和媒体，通过变更记录查询或恢复。恢复是新的模拟变更，检测到后续修改时阻止覆盖。

当前为离线演示，类目选项并非实时字典。对接时按 [Seller API](https://docs.ozon.ru/api/seller/en/) 读取类目、类型和可变特征，结合 [型号规则](https://docs.ozon.ru/global/zh-hans/products/upload/merging-products/intro/) 核实适用的合并属性。商品导入、审核和买家端结果分开判断。

### 3.2 其他关键流程

- **营销**：平台活动（`/v1/actions*`）· 我的促销（`/v1/seller-actions/*`，5 种机制含促销码）· 促销码只读聚合（卖家码 + 平台活动码）；创建入口唯一（我的促销 → 新建促销 3 步向导）；批量策略为平台活动页内 tab，按 SKU 逐项校验后报名。
- **广告**：活动 20 CPC + 3 CPO；广告策略按 ROAS / ДРР / 花费条件试算并执行；自动运行策略（`AS-900x`）与 AI 自动化广告动作按当日互斥，避免重复处理同一活动。
- **履约 / 仓储**：货件列表与发货交接按「店铺 × 下一步动作」批量执行；退货仅 rFBS 待决策可接受 / 拒绝；FBO / FBP 供货单六状态（草稿 / 待预约时间窗 / 已预约 / 运输中 / 已交接 / 已取消）；补货计划由在仓、在途、日均与 `lead + safe` 派生。
- **AI 自动化**：触发源扫描 → 命中对象 + ctx → `ozAutoCompose` 按动作链逐个计划 → 护栏跳过不适用动作 → 执行记录（可撤销的动作有快照回滚）；写动作不可全自动（需确认 / 仅提醒）；`ozAutoTick()` 每个演示日首次进入幂等巡检。
- **财务**：账期结算单与银行回单核对；应计差异样本支持单笔 / 批量核销与撤销，核销只写本机 `ozDb.finRecon`。

### 3.3 能力分级与限制

| 分级 | 说明 |
| --- | --- |
| 官方 API（已建模） | Seller API：`/v1/analytics/data`、`/v3/product/import`、`/v1/product/import/info`、`/v3/product/info/list`、`/v4/product/info/stocks`、`/v5/product/info/prices`、`/v1/actions*`、`/v1/seller-actions/*`、`/v3/posting/fbs/list`、`/v1/finance/balance` 等；Performance API 广告活动 / 策略 |
| 官方能力待核验 | FBP 库存写入权限、部分促销 / 价格策略接口细节、多规格逐 SKU 回执字段 |
| Tengo 自研 | 本地模板、批量策略、广告策略、补货计划、对账核销、AI 自动化编排、批量校验与导出 |
| Demo 模拟 | 审核结果轮询、发布耗时、汇率与利润测算、错误码枚举均为本地演示，不代表平台错误清单 |

## 4. 模块 × 页面 × 接口对照

> 由页面内置接口文档（`js/platforms/ozon/api-docs.js`）整理：**功能 → 接口 / 自研逻辑 → 说明**；授权 / 链路为该页接口范围。

### 经营概览

| 页面 | 路由 id | 核心文件 | 授权 / 链路 |
| --- | --- | --- | --- |
| 经营总览 | `ozon/经营概览/经营总览` | `js/platforms/ozon/dashboard.js` | Seller API（Client-Id + Api-Key）+ Performance API · 只读汇总 |
| 经营分析 | `ozon/经营概览/经营分析` | `js/platforms/ozon/dashboard.js` | Seller API + Performance API · 只读分析 |
| 商品分析 | `ozon/经营概览/商品分析` | `js/platforms/ozon/dashboard.js` | Seller API · 只读分析 |
| 流量分析 | `ozon/经营概览/流量分析` | `js/platforms/ozon/dashboard.js` | Seller API · 搜索词需 Premium Pro |

#### 经营总览（`ozon/经营概览/经营总览`）

范围跟随顶部「主体 / 市场 / 店铺」，页内可按国家 / 店铺下钻；全部指标来自同源 ozDaily()（OZ_HIST=28 天 = 前 14 天 + 近 14 天）：ozReport(shops, days) 汇总本期 / 上期 / 按天，ozTraffic() 搜索词归因，ozFinProfit() 预估利润；Σ国家 = Σ店铺 = 汇总，与广告投放 / 财务对账严格一致。

- **经营信号（结论条）** → `/v1/analytics/data`、`/v1/finance/balance`；从同源数字自动生成：成交额环比、增量贡献店铺、下滑店铺、ДРР 最高店铺、国家占比、履约与库存异常计数。
- **核心 KPI 四卡（成交额 / 订单数 / 客单价 / 应计净额）** → `/v1/analytics/data`；环比胶囊 + 近 7 / 14 天迷你趋势线；点击卡片切换主趋势图指标（data-metric）。
- **次级 KPI 四组（流量与转化 / 广告投放 / 履约与售后 / 费用与盈利）** → `/v1/search-queries/top-russian`、`/v1/analytics/data`、`/v3/posting/fbs/list`；流量 4 项来自 ozTraffic()；广告 4 项与广告投放同源；取消率 / 退货率参与环比（pp）；逾期 / 待处理货件与结算余额为当前快照。带 key 的格子可切换趋势图。
- **指标趋势大图（近 7 / 14 天 · 本期柱 + 上期虚线）** → `/v1/analytics/data`；点核心 / 次级 KPI 卡片切换指标；成交额叠加订单数右轴、广告花费叠加广告成交额右轴。
- **店铺对比矩阵（按国家 / 主体 / 模式 + 排序 + 状态灯）** → `/v1/analytics/data`、`/v3/posting/fbs/list`、`/v1/finance/balance`；列：成交额（占比条 + 环比）/ 订单 / 客单价 / 广告花费 / ROAS / ДРР / 取消率 / 退货率 / 应计净额 / 错误指数 / 健康；点店铺名把范围收窄到该店（ozBizScope），合计行严格等于汇总。
- **各店铺成交额走势（小倍数图）** → `/v1/analytics/data`；每店一张迷你柱图、共享 Y 轴，按成交额取前 6 家；点击只看该店。
- **国家经营摘要（按 market 聚合）** → `/v1/analytics/data`；每个国家：成交额（占比条 + 环比）、占比、订单、客单价、ДРР、退货率、在售商品数、店铺数 / 主体数；点国家收窄范围。RU 俄罗斯 / KZ 哈萨克斯坦，跨境统一 RUB 结算。
- **经营漏斗（搜索曝光 → 点击 → 下单 + 搜索成交额）** → `/v1/search-queries/top-russian`、`/v1/analytics/data`；ozTraffic(shops, days)，与流量分析同源。
- **费用构成环形图 / 每日订单与取消退货 / 商品成交额排行** → `/v1/finance/accrual/by-day`、`/v1/analytics/data`；费用构成同财务对账六类费用；商品排行取 ozProductGmv() 按商品卡 share 归一分配（尾项吃余数）。
- **值得关注（规则触发的异常与待办）** → —（无直接接口）；规则：逾期货件、退货待决策、零库存、价格指数不利（≥ 1.30）、错误指数 ≥ 3% / 4%、ДРР > 12%、API Key 30 天内到期；按严重度排序最多 6 条，点击直达对应页面（ozv 可带页内视图）。
- **自研 / 本地逻辑**：ozReport() / ozKpis() / ozDaily() / ozTraffic() / ozProductGmv() / ozFinProfit()（data.js / finance.js）；ozBizCountries() / ozBizAlerts() / ozBizSignal() / ozBizShopMatrix() / ozBizShopTrends()（dashboard.js）。

#### 经营分析（`ozon/经营概览/经营分析`）

经营概览的第二层下钻：从成交额到预估利润的公式链、环比增量拆解（店铺 / 国家 / 类目）、多店对比矩阵（指标可切换）、国家对比、类目结构与周度对比；全部由 ozReport() / ozProductGmv() / ozFinProfit() / ozDaily() 同源派生。

- **从成交额到预估利润（公式链 + 逐项环比表）** → `/v1/finance/accrual/by-day`、`/v1/analytics/data`；成交额 − 退款本金 − 六类 Ozon 费用 = 应计净额；再 − 广告花费 − 采购成本 = 预估利润；每项给出本期 / 上期 / 环比 / 占成交额。
- **成交额环比增量拆解（按店铺 / 按国家 / 按一级类目）** → `/v1/analytics/data`；Δ = 本期 − 上期；条后 pp = Δ ÷ 上期合计；三类拆解的 Σ 增量均等于整体增量。
- **多店对比矩阵（9 个指标可切换）** → `/v1/analytics/data`；指标：成交额 / 订单数 / 客单价 / 广告花费 / ROAS / ДРР / 取消率 / 退货率 / 应计净额；列：排名与排名变化（对比上期）、本期 / 上期 / 环比、占合计或对均值（pp）、近 7 / 14 天走势。
- **国家对比** → `/v1/analytics/data`；国家 = 店铺 market 聚合：店铺数、成交额（占比 + 环比）、订单、客单价、广告花费、ДРР、退货率、应计净额、在售商品，带合计行与「只看该国」。
- **类目结构** → `/v1/analytics/data`；一级类目成交额（占比 / 上期 / 环比 / 增量），成交额按商品卡 share 归一分配店铺 GMV。
- **周度对比（近 4 周）** → `/v1/analytics/data`；ozDaily() 近 28 天每 7 天一段汇总：成交额、订单、客单价、广告花费、ROAS、ДРР、取消率、退货率、应计净额与周环比；Σ各周 = 近 28 天合计。
- **自研 / 本地逻辑**：ozBizWeeks() / ozBizContrib() / ozBizAnalysis()（dashboard.js）；ozAggValues() / ozDaily() / ozReport() / ozProductGmv()（data.js）；ozFinProfit()（finance.js）。

#### 商品分析（`ozon/经营概览/商品分析`）

按商品卡展示成交额、搜索流量、价格指数、库存与运营建议；成交额按商品卡 share 归一分配店铺 GMV（尾项吃余数），Σ 与看板成交额严格相等；搜索流量按 offer_id 从搜索词归因。

- **类目成交额占比 / 商品成交额 TOP8** → `/v1/analytics/data`；ozProductGmv(shops, days) + ozCategoryGmv()（一级类目：电子 / 家居 / 美妆）。
- **价格指数分布（有利 / 中等 / 不利 / 无指数）** → `/v1/product/info/price-index`；有利 ≤ 1.02、不利 ≥ 1.3；有利指数加权约 7.5% 搜索曝光。
- **商品卡列表（搜索 / 指数筛选 / 排序 / 分页 10 条）** → `/v3/product/list`、`/v3/product/info/list`；列：价格指数、售价、可售库存（分仓）、搜索曝光、点击、CTR、搜索下单、成交额（占比 + 环比）、审核、建议。
- **运营建议（价格 / 库存 / 内容质量）** → `/v3/product/info/stocks`、`/v1/product/info/price-index`；规则：不利指数 → 降价或退活动；零库存 → 补货；CTR < 2%（曝光 ≥ 5000）→ 换首图；图片 < 5 张 / 无评价 → 补内容。
- **自研 / 本地逻辑**：ozProductGmv() / ozOfferTraffic() / ozCategoryGmv()。

#### 流量分析（`ozon/经营概览/流量分析`）

搜索词曝光 / 点击 / 点击率 / 下单 / 成交额来自 23 条演示种子（覆盖 3 家已授权店铺、按 offer_id 关联商品卡）；按天拆分（累计取整、尾日吃余数）后合计与种子值严格一致。完整分析指标需 Premium Plus / Pro 订阅。

- **KPI（搜索曝光 / 点击 / 下单 / 成交额）** → `/v1/search-queries/top-russian`；ozTraffic(shops, days) 按店铺范围与 7 / 14 天窗口汇总。
- **流量漏斗（曝光 → 点击 → 下单 + 搜索成交额）** → `/v1/search-queries/top-russian`、`/v1/analytics/data`；CTR = 点击 ÷ 曝光；点击→下单 = 下单 ÷ 点击；成交额占店铺 GMV 比例。
- **商品卡搜索曝光排行** → `/v1/search-queries/text-product`；ozOfferTraffic()：按 offer_id 汇总搜索词曝光 / 点击 / 下单 / 成交额。
- **搜索曝光与点击趋势（近 7 / 14 天）** → `/v1/search-queries/top-russian`；柱 = 搜索曝光，实线 = 搜索点击（右轴）。
- **搜索词列表（排序 / 搜索 / 分页 10 条）** → `/v1/search-queries/top-russian`；按曝光 / 点击 / 点击率 / 点击→下单 / 下单 / 成交额排序；CTR < 2%（曝光 ≥ 5000）标黄。
- **自研 / 本地逻辑**：ozSearchQueries / ozQueryDaily / ozTraffic() / ozOfferTraffic()（data.js）。

### AI自动化

| 页面 | 路由 id | 核心文件 | 授权 / 链路 |
| --- | --- | --- | --- |
| AI自动化 | `ozon/AI自动化` | `js/platforms/ozon/automation.js` | Seller API + Performance API（编排已有原子能力）· 本机模拟调度，不连接真实平台 |

#### AI自动化（`ozon/AI自动化`）

- **变体巡检** → Tengo 自研；Tengo 自研，与在线商品共用当前范围的缺失组合、重复规格、库存低于 10 件和最高售价超过最低售价 1.3 倍提示，仅提醒。搜索命中单件时按范围内完整分组计算。


自动化 = 触发源扫描当前 ozDb → 条件判定 → 护栏 → 原子动作链（任意勾选、排序、组合，按序逐个执行）→ 全自动 / 需确认 / 仅提醒 → 执行记录 / 提醒中心，可撤销、可追溯；只编排 Ozon 各模块已有的原子能力：有接口的动作可全自动或审批后执行，只有卖家后台入口的动作只提醒或跳过并写明原因。每个演示日首次进入 Ozon 自动巡检一次（幂等）；与广告策略自动运行对同一活动当日互斥。

- **自动化概览（6 个 KPI + 每日自动巡检条 + BI 看板（SVG 趋势 / 环形分布 / 规则效能 / 护栏拦截 TOP）+ 规则运行态 + 最近执行 + 最新提醒 + 护栏与能力边界）** → —（无直接接口）；KPI、近 7 天执行趋势（按天 × 结果）、动作结果分布、规则效能、护栏拦截原因全部由 ozDb.automation.runs 实时汇总；每日巡检：每个演示日首次进入 Ozon 时对「运行中且今日未巡检」的规则各执行一轮并落提醒（ozAutoTick，幂等）。执行记录时间统一落在演示日 2026-12-16。
- **自动化规则（卡片列表 / 新建与编辑 4 步向导 / 启停 / 删除 / 试运行 / 立即执行 / 多店铺范围 / 筛选与分页）** → —（无直接接口）；向导 4 步：① 触发源（19 类，3 列卡片）② 条件与护栏（名称、阈值、每轮最多处理 1–50、多选店铺，带即时校验）③ 动作编排（左：13 个已接入引擎的原子动作库；右：有序动作链，可上移 / 下移 / 移除，带参动作在链内逐项填写参数：调整幅度 % / 降价幅度 % / 补货目标 × 安全线 / 活动库存上限 件，留空或越界自动回到默认值与范围内；不限触发源，任意勾选排序组合，卡片标注「常见于」）④ 模式与确认（全自动 / 需确认 / 仅提醒，含写动作时全自动禁用；规则预览的动作链带参数值；仅保存 / 保存并试运行）。触发源 19 类：广告表现 / 广告放量 / 库存阈值 / FBO 补货 / 可售天数 / 价格指数 / 差评 / 客服超时 / 发布失败 / 履约超时 / 退货待决策 / 错误指数 / 折扣申请超时 / 平台活动报名 / 对账与结算 / 凭证到期 / 审核被拒 / 低点击率 / 每日摘要。种子规则 20 条 AR-1001 ~ AR-1020。
- **原子动作（13 个，引擎已接入；4 类带可调参数）** → —（无直接接口）；暂停广告活动 pause_ad / 恢复广告活动 resume_ad（已暂停且 ROAS 达标）/ 调整周预算 edit_budget（参数 pct，默认 20%，止损下调、其余上调）/ 按守护价改价 reprice（参数 pct，默认 8%）/ 补货改库存 adjust_stock（参数 factor，默认 2 倍安全线，仅库存阈值触发源生效）/ 生成供货单草稿 supply_draft / 归档商品卡 archive_product / 报名平台活动 campaign_enroll（参数 maxStock，默认 30 件）/ 同意折扣申请 approve_discount（待处理 → 已同意 + 商品卡按建议价改价并写调价记录）/ 接受退货 accept_return（rFBS 待决策 → 等待寄回）/ 重新提交发布任务 retry_publish / 重新查询发布结果 requery_publish / 生成提醒 notify。参数存 rule.params[动作键] = {参数: 数值}，只存与默认不同的值，旧缓存 / 脏数据由 ozAutoNormRule 夹回范围。每个命中对象按动作链顺序逐个执行；对象不匹配的动作（如对非广告对象暂停活动、对 FBO 仓改库存）自动跳过并写明护栏原因；全部动作都不适用时记一条跳过。
- **广告止损 / 放量（仅 CPC，暂停活动、周预算 ±20%、恢复已暂停活动）** → —（无直接接口）；按 14 天累计 ROAS（广告成交额 ÷ 花费）判定；广告止损只扫运行中活动；广告放量扫运行中 + 已暂停（已暂停且达标可用「恢复广告活动」）；已结束活动不处理；未授权 Performance API 的店铺跳过。
- **价格指数守护（改价）** → `/v1/product/info/price-index`、`/v1/product/import/prices`；价格指数 ≥ 下限的在售商品卡按当前售价 ×（1 − 降价幅度参数，默认 8%）取整到 10₽，不得低于促销限制 minPrice；已接近最低价转人工。
- **低库存补货 / FBO 补货 / 按可售天数补货（改库存、生成供货单草稿）** → `/v2/products/stocks`、`/v1/draft/direct/create`、`/v1/fbp/draft/direct/create`、`/v1/analytics/turnover/stocks`、`/v1/analytics/stocks`；固定件数规则：卖家仓 / 合作仓补到 安全线 × 倍数参数（默认 2 倍），FBO 仓不可改只生成供货单草稿。可售天数规则（AR-1009）：可售天数 = 渠道现货 ÷ 近 14 天日均销量，平台仓（FBO / FBP）按 日均 ×（备货提前期 + 安全天数）− 库存 − 在途 生成供货单草稿，卖家仓把该仓补到目标值；同仓同商品已有草稿幂等跳过。
- **差评 / 客服超时 / 发布失败自愈 / 复核发布** → `/v1/review/list`、`/v3/chat/list`、`/v1/question/list`、`/v3/product/import`、`/v1/product/import/info`；提醒类不改数据；发布失败只对「失败」且草稿预检通过、提交次数 ≤ 上限的任务重新提交；「待核实」不重复提交，配「重新查询发布结果」动作只写提醒并注明先查后重试。
- **履约超时 / 退货待决策 / 错误指数 / 折扣申请 / 对账与结算 / 凭证到期 / 审核被拒 / 低点击率提醒 · 每日经营摘要** → `/v3/posting/fbs/list`、`/v2/returns/rfbs/list`、`/v1/rating/summary`、`/v1/actions/discounts-task/list`、`/v1/finance/balance`、`/v1/finance/accrual/by-day`、`/v3/product/info/list`、`/v1/search-queries/*`；仅提醒、不改业务数据：履约剩余 ≤ 阈值或已逾期、退货待决策 ≥ 阈值天、店铺错误指数 ≥ 下限、折扣申请待处理 ≥ 阈值小时、结算单有差异 / 待核对与平台应计差异待核查、API Key 将到期或未接入 Performance API、审核被拒（附拒因，命中 ctx 同时可用于「归档商品卡」）、近 14 天曝光 ≥ 1,000 且 CTR < 下限；每日摘要（AR-1019）为全自动只读汇总。折扣申请命中 ctx 带 task，可编排「同意折扣申请」（待处理 → 已同意，商品卡按建议价改价并写调价记录，可撤销回待处理与原价）；退货待决策命中 ctx 带 task，可编排「接受退货」（rFBS 待决策 → 等待寄回，与退货管理批量接受同口径，可撤销）；驳回 / 拒绝需填原因，仍由人工处理。
- **平台活动自动报名（AR-1014，需确认）** → `/v1/actions/candidates`、`/v1/actions/products/activate`；「即将开始」且距开始 ≤ 阈值的活动，按商品成交占比选候选（最多 maxPerRun 个），活动价 = 现价 ×（1 − 活动折扣）且不低于促销限制；与平台报名弹窗同口径，同期已参加其他活动的商品允许加入并在理由中注明；审批后写入 action.members（重复报名幂等跳过）。
- **审核被拒清理（AR-1020，需确认）· 恢复广告活动 · 归档商品卡** → `/v1/product/archive`、`/v1/product/unarchive`；AR-1020 动作链 = 归档商品卡 → 生成提醒：对被拒商品卡归档（不再对买家展示，可在「归档」状态恢复上架）；撤销本轮可把归档商品卡恢复为原审核状态（被拒 / 已上架 / 草稿）并写 updatedAt。
- **提醒中心（未读 / 已读筛选 · 单条标为已读 · 全部标为已读）** → —（无直接接口）；ozDb.automation.notices：notify 动作（仅提醒规则、审批通过 / 自动执行成功）写入；按 run.id + actKey + tid 去重；顶部页签与概览 KPI 显示未读数，概览「最新提醒」展示最近 5 条。非业务数据，不改任何平台数据。
- **广告策略互斥（与「广告策略自动运行」同活动当日互斥）** → —（无直接接口）；同一广告活动当日已被广告策略自动运行（AS-900x 自动记录 changes 含该活动）暂停 / 调预算成功，AI 自动化当日判定记为护栏跳过并注明；反向：广告策略自动运行跳过当日已被 AI 自动化成功暂停 / 调预算的活动。
- **待人工确认（按执行记录整体同意执行 / 驳回）· 执行中心（执行明细 / 重试失败项 / 撤销本轮）· 动作库与边界（49 个原子动作 × 自动化能力分级）** → —（无直接接口）；需确认动作由管理员审批后落库；仅提醒模式下写动作记为「仅判定」不落库；撤销可恢复暂停 / 恢复的活动、预算、售价、库存、归档状态、折扣申请（回待处理与原价）与退货单（回待决策）；发布重试、供货单草稿、活动报名、提醒不可撤销；动作库四档（可全自动 / 需确认 / 仅提醒 / 不开放仅人工），已接入引擎的 13 个动作在 used 列标注对应规则或接入说明。
- **自研 / 本地逻辑**：ozDb.automation = {rules, runs, notices, seq}（懒初始化 + 旧缓存按 id 补齐规则、清洗无效动作、补 mode / maxPerRun / shops、抬高 seq.rule ≥ 1021）；引擎 ozAutoEval（19 触发源扫描产出命中对象与 ctx）/ ozAutoCompose / ozAutoActPlan（按动作链逐个判定护栏，读 OZ_AUTO_PARAM 参数）/ ozAutoExec / ozAutoApply / ozAutoUndoRun / ozAutoApproveRun / ozAutoTick / ozAutoSyncNotices（automation.js）；参数注册表 OZ_AUTO_PARAM（edit_budget.pct / reprice.pct / adjust_stock.factor / campaign_enroll.maxStock）与 ozAutoParam / ozAutoParamClamp / ozAutoActLabel；种子规则 20 条 AR-1001 ~ AR-1020，触发源 19 类，已接入原子动作 13 个。

### 商品管理

| 页面 | 路由 id | 核心文件 | 授权 / 链路 |
| --- | --- | --- | --- |
| 采集箱 | `ozon/商品管理/采集箱` | `js/platforms/ozon/products.js` | Seller API（Client-Id + Api-Key）· 角色：Admin / 商品管理 |
| 在线商品 | `ozon/商品管理/在线商品` | `js/platforms/ozon/products.js` | Seller API（Client-Id + Api-Key）· 角色：Admin / 商品管理 |
| 发布记录 | `ozon/商品管理/发布记录` | `js/platforms/ozon/publish.js` | Seller API · 商品导入 |
| 模板管理 | `ozon/商品管理/模板管理` | `js/platforms/ozon/templates.js` | 本地模板（Ozon Seller API 无模板级 CRUD）· 角色：Admin / 商品管理 |

#### 采集箱（`ozon/商品管理/采集箱`）

Ozon 没有 Shopee 式的「全球商品」层：一店一 Client-Id、一店一份 Seller API Key，offer_id 在店铺内唯一。一份草稿只归属一家店铺，可在采集箱新建商品、按商品模板创建或从公共素材库认领 → 编辑完善（类目必填属性 / 售价 ₽ / 发货仓）→ 预检 → 发布（/v3/product/import）→ 发布记录查询 → 商品卡审核。

- **从公共素材库 / 选品商城认领至 Ozon** → —（无直接接口）；自研：按勾选的 Ozon 店铺各生成一份草稿（一店一草稿），带入货源名称、建议售价（¥ → ₽ 折算）、成本与主图素材，类目按货源类目做演示映射。
- **按模板创建（采集箱右上角入口）** → —（无直接接口）；一个弹窗完成：左侧目标店铺 = 当前账号下全部已授权店铺（不受顶部范围限制，每店 1 份草稿；默认全选，选模板不改已有勾选，只把模板适用店铺以外的店临时禁用并说明，换模板按原勾选恢复；显示已选家数，全选 / 清空只作用于当前筛选结果；支持按店铺名称 / 简称 / Client-Id 模糊搜索，空格分隔多关键词，每页 5 家分页）+ 校验；右侧选商品模板（仅商品模板，启用中靠前，停用不可选；支持按模板名称 / 编号 / 适用类目 / 适用店铺模糊搜索，每页 5 个分页）+ 各店生成预览（offer_id / 售价与划线最低价 / SKU / 发货仓 / 尺码表，`ozTplPlan` 同口径）+ 跳过与提示。确认后调用 `ozTplGenerate()` 生成「模板创建」草稿（清空采集箱页签 / 搜索 / 筛选），直接打开第 1 份的「编辑商品」弹窗（与采集箱编辑表单一致）：在表单内「保存草稿」留在采集箱，或「保存并预览发布」进入发布流程；其余店铺草稿同时落在采集箱。
- **新建商品 / 编辑草稿** → `/v1/description-category/tree`、`/v1/description-category/attribute`、`/v1/description-category/attribute/values`；采集箱新建商品先保存本地草稿，确认发布后才模拟提交。类目经类目树选择，属性按类目必填项渲染；品牌来自品牌字典（非品牌填「Нет бренда」）。演示环境属性值为本地输入，正式接入需按字典值提交。
- **发布预检（offer_id 唯一 / 类目必填属性 / 主图 / 价格与促销限制 / 发货仓 / 重量尺寸 / 品牌 / 服装鞋靴尺码表）** → `/v3/product/list`、`/v3/product/info/list`；本地校验：offer_id 不得与店铺商品卡或其他草稿重复；售价不得低于促销限制（最低价）。
- **规格与变体、图片继承及分组预检** → `/v1/description-category/tree`、`/v1/description-category/attribute`、`/v1/description-category/attribute/values`、`/v3/product/import`；官方 API 已核验：按类目与商品类型识别 is_aspect、字典值及必填项。导入文档明确描述属性 9048 合卡条件，不能跨类目硬编码。Tengo 自研组合、批量定价、素材序号、包装覆盖、启停与货号生成；Demo 模拟类目和字典，1500 个组合为本地编辑上限。跨页批改仅作用于勾选行，重复条码定位到对应页。类目切换在保存草稿后生效。单规格隐藏商品卡设置，多规格默认创建新卡，按货号预填型号。已选维度通过矩阵填写，启用行决定预览价格区间。
- **发布（单条 / 批量）→ 生成发布任务** → `/v3/product/import`；每份草稿每店一条本地任务。启用组合按 offer_id 分批，每批最多 100 个商品；确认失败才可重发，待核实只查询。采集箱与发布记录共用重试校验，批量仅处理可重试货号。资料退回须先修复，重试不会重复提交已成功项。
- **按状态操作 / 草稿详情 / 商品预览** → —（无直接接口）；Tengo 自研。编辑中可编辑并预检，待发布可预览和确认发布，发布中可查看进度或刷新，部分成功可筛选失败变体，发布失败按退回原因修复或重试。已发布按原任务查看发布记录，按店铺和成功货号定位在线商品。
- **复制为新商品 / 跨店复制** → —（无直接接口）；Tengo 自研。同店复制分配新货号。跨店支持多草稿、多目标店铺，跳过原店和结果未定的草稿，按目标店铺分配货号及仓库，清空库存、条码和原任务关联。部分成功跨店复制整份草稿。均需预检确认后才发布。
- **跨页批量预检、改价、改库存、导出和删除** → —（无直接接口）；Tengo 自研。按筛选范围与状态显示可处理的草稿数，预览逐项说明跳过原因。改价仅调整启用货号，校验最低价和划线价。仅可写卖家仓按每个启用货号设置库存并汇总。导出已选草稿，删除需确认且保留已有任务记录。
- **存为模板 / 按模板创建** → —（无直接接口）；草稿编辑弹窗左栏「存为模板」：把当前草稿的名称 / 品牌 / 类目与属性 / 规格 SKU（采购成本）/ 主图 / 价格 / 物流与库存 / 尺码表 / 详情存成一份商品模板（适用类目 = 草稿类目，适用店铺 = 全部店铺，货号前缀取草稿 offer_id 前两段）；反向在「模板管理 → 商品模板 → 创建商品」选目标店铺生成草稿（来源「模板创建」，每店 1 份）。草稿不提供「套用模板」入口。
- **尺码表（服装 / 鞋靴类目草稿）** → —（无直接接口）；服装 / T恤、鞋靴 / 运动鞋叶子类目的草稿编辑弹窗有「尺码表」区块：从启用中且类目 / 店铺匹配的尺码表模板中选择（ozDb.templates 中 type=sizechart），保存到草稿 sizeChartTplId；发布预检校验「尺码表（服装 / 鞋靴类目）」。
- **查询发布结果** → `/v1/product/import/info`；采集箱「刷新结果 / 批量查询」与发布记录共用原任务，Demo 模拟查询：逐条返回 result.items；成功 → 草稿「已发布」并生成「审核中」商品卡；失败 → 回写原因，草稿置「发布失败」，可修改后重新发布。
- **发货仓 / 库存** → `/v2/products/stocks`、`/v4/product/info/limit`；FBS / rFBS 按模式模拟写入，真实接入需指定 warehouse_id。FBP 写权限待核对，本演示只读；FBO 库存由平台仓管理，草稿发布后以平台入库为准。
- **商品操作限额** → `/v4/product/info/limit`；全局限额 30,000 项/分钟，发布前可查询剩余额度。
- **自研 / 本地逻辑**：ozDb.drafts（localStorage tengo.ozon.v1，旧缓存按 id 补齐，旧版 imports / importState 自动迁移为 publishTasks / pubState）；ozDraftPreflight() 预检、ozDraftState() 状态派生、ozPubSubmit() 建发布任务、ozPubSettle() 轮询回写。

#### 在线商品（`ozon/商品管理/在线商品`）

Ozon 没有全球商品层，导入（/v3/product/import）成功后仍需核验审核及可售状态，以 offer_id（卖家货号）+ sku（平台分配）标识；页面分「商品资料 / 价格 / 库存」三个视图，操作同一批商品卡。

- **【商品资料】列表 / 搜索 / 审核状态筛选** → `/v3/product/list`、`/v3/product/info/list`；已上架 / 审核中 / 被拒 / 草稿 / 归档（filter.visibility）；用 last_id 游标分页，limit ≤ 1000，按 offer_id / product_id 过滤时每次最多 1000 个且只能用一组标识符；总数字段为 total_items（原 total 已下线）。三个视图共用同一份勾选，仅对当前筛选 / 搜索结果有效：切换状态 / 指数 / 仓位筛选或修改搜索词时清空已勾选并提示，价格、库存视图的批量计数与操作同样只针对筛选结果。
- **【商品资料】商品卡与变体管理** → `/v3/product/info/list`、`/v4/product/info/attributes`；官方 API 已核验：查询商品与属性，model_info 具体分组子字段待核验。Tengo 自研分组、默认展示项、价格区间、库存汇总、缺失组合补建、复制草稿及 SKU 成交下钻。评价和评分仅作模拟。在线商品按卡和货号分别计数。变体列表按独立货号筛选和跨页勾选，二维矩阵按行分页，可查看库存、售价、成交额和状态。改价、卖家仓库存、主图、归档和移出分组复用对应流程，变更记录按同店组内货号筛选。类目维度为 Demo 配置，生产需按类目和商品类型核对 is_aspect 与字典值，组内关系不保证买家端合卡。新增变体继承商品资料与现有型号，从独立商品追加变体时保留来源货号，按同店、类目、品牌和型号复核原商品。
- **【商品资料】合并、拆分、编辑与恢复** → `/v3/product/import`、`/v1/product/attributes/update`；全量更新需完整资料，局部更新不能删除已有属性。已入仓或售出的变体属性受限。官方能力待核验：存量合并值局部可写性、拆分和买家端结果。Demo 模拟提交、审核、分组核验与恢复，拆分保留真实规格，恢复前检查快照，不提供平台撤销承诺。拆分预览显示保留件数，修改合并条件后需重新确认。同名或已选货号优先，合并用于存量商品。处理中保护关联商品，恢复时复核当前分组。
- **【商品资料】商品卡详情** → `/v3/product/info/list`；ozProductModal()：左侧商品卡概况 / 价格（划线 / 促销限制 / 价格指数 / 建议价 / 成本价 · 毛利）/ 分仓库存 / 价格调整记录，右侧主图、基础信息、类目属性（按字典标注必填与缺失）、SKU 规格、商品详情、物流与包装（体积重 / 计费重）；审核被拒原因置顶；弹窗内可直达编辑商品、改价（已上架 / 审核中 / 被拒）、改成本、改库存（已上架 / 审核中）、查询审核结果（通过后就地刷新弹窗为已上架与 SKU）、重新提交审核、归档。
- **【商品资料】成本绑定（成本价 · 毛利列 / 改成本 / 批量改成本）** → —（Tengo 自研，无 Ozon 接口）；采购成本（CNY / 单件）是内部经营字段，不调用 Ozon API、不回写平台；列表展示成本价与毛利率，单卡弹窗 / 批量弹窗实时预览；草稿 / 货源成本随 `/v3/product/import` 建卡带入（`costSrc=draft`），用户保存后标「本店填写」，修改记录写入 `ozDb.costLog`（最近 200 条）；毛利率 =（售价折合人民币 − 平台费用 13.0% − 采购成本）÷ 售价折合人民币（佣金 11.5% + 收单 1.5% 演示费率，未扣物流、广告、退货）；修改成本不改变审核状态、不写价格调整记录，绑定后立即用于利润分析采购成本与 CSV 导出。
- **【商品资料】编辑商品（名称 / 品牌 / 类目属性 / 价格 / 分仓库存）** → `/v3/product/import`、`/v1/product/import/prices`、`/v2/products/stocks`；本地换类目后需重新校验，已发布商品可变更范围待核对；类目属性按 /v1/description-category/attribute 必填项校验；保存前校验含「主图至少 1 张」，资料变更时不允许移除全部主图；资料变更后重新进入「审核中」（原为草稿 / 被拒则提示进入审核中），价格变更写价格调整记录，FBO 仓位只读；归档商品需先恢复上架；已并入共用商品卡的商品品牌与类目只读，公共属性任何变更（含首次填值）都会被拦截并要求在「管理变体」整组维护。
- **【商品资料】品类与属性** → `/v1/description-category/tree`、`/v1/description-category/attribute`、`/v1/description-category/attribute/values`；逐级拉取类目树 → 属性 → 字典值；必填属性缺失导致审核被拒。
- **【商品资料】查询审核结果（审核中 → 已上架）** → `/v3/product/info/list`；审核通过后分配 SKU 并变为可售；演示环境由本地模拟返回结果。
- **【商品资料】重新提交审核** → `/v3/product/import`；修改属性或主图后重新导入，进入审核中；提交前校验与编辑商品同一套清单（含主图至少 1 张），未通过时只能「去编辑补齐」。
- **【商品资料】归档** → `/v1/product/archive`；归档后商品不可售，可在 /v1/product/unarchive 恢复。
- **【价格】价格列表与调价建议（指数筛选 / 搜索 / 排序 / 分页）** → `/v5/product/info/prices`；仅已上架商品；价格与 price_indexes（color_index + price_index_value）随 /v5/product/info/prices 返回：演示阈值为有利 ≤ 1.02、不利 ≥ 1.3；按指数、售价、促销限制最久未更新、货号排序。
- **【价格】改价 / 采纳建议价 / 批量采纳建议价** → `/v1/product/import/prices`；调价限频待核对；写接口逐条返回 updated / errors；手动改价 / 编辑商品改价 / 采纳建议价 / 批量调价均写入 ozDb.priceLog 价格调整记录；页面底部记录区显示当前范围总条数与最近 8 条（超出时注明「显示最近 8 条」）。
- **【价格】促销限制（最低价）超 30 天提示** → `/v1/product/import/prices`；超过 30 天未更新的商品标黄提示：自动加入平台活动时可能不考虑最低价。
- **【库存】分仓库存列表（仓位 / 零库存 / 低库存筛选 · 搜索 · 排序 · 分页）** → `/v4/product/info/stocks`、`/v2/product/info/stocks-by-warehouse/fbs`、`/v1/product/info/stocks-by-warehouse/fbo`；仅已上架 + 审核中商品；FBO / FBS / rFBS / FBP 分仓展示（FBO 仓明细参考 /v1/product/info/stocks-by-warehouse/fbo，FBS / rFBS 总量取 /v4/product/info/stocks，卖家仓明细取 /v2/product/info/stocks-by-warehouse/fbs）；低库存定义为合计 1–19 件。
- **【库存】改库存 / 批量设置仓位库存** → `/v2/products/stocks`；每行 warehouse_id + offer_id + stock（单次最多 100 对，仅 FBS / rFBS 卖家仓）；FBO 平台仓只读、修改会被拒绝；具体限频待核对；批量按同一仓位写入相同数量。
- **【库存】零库存补货提醒** → —（无直接接口）；列出可售库存为 0 的 offer_id（告警最多列前 5 个，其余以「等 N 个」计数，完整清单看「零库存」筛选）；FBO 缺货跳转 FBO 供货单补货，卖家仓直接改库存。
- **查看发布记录** → —（无直接接口）；Tengo 自研页面跳转。来自采集箱或发布记录的商品范围限定为同一店铺本次成功导入的货号，可切回全量。新品从采集箱创建。
- **自研 / 本地逻辑**：ozDb.products、ozDb.priceLog 与 ozDb.costLog 持久化于 localStorage tengo.ozon.v1；ozSuggestPrice()：售价 ÷ 指数 取整到 10 ₽（仅演示）；ozMinAge() 按 offer_id 稳定派生促销限制距今天数；审核状态本地模拟流转；采购成本绑定（ozCostModal / ozOlBulkCostModal / ozDo('cost') / ozDo('olBulkCost')）为 Tengo 自研；共用商品卡（ozCardGroup / ozCardAgg / ozCardMergeModal / ozCardMergeApply / ozCardSplitModal / ozCardSplitApply / ozCardUndo，合并记录 ozDb.mergeLog）为本地模拟，类目变体特征表 OZ_VARIANT_ATTRS 见 data.js。

#### 发布记录（`ozon/商品管理/发布记录`）

- **核验分组与商品变更记录** → `/v1/product/import/info`、`/v3/product/info/list`；导入结果与商品审核分开。多规格新卡或追加变体在全部导入成功后由 Tengo 自动跟进模拟审核和分组，无需再次合并。部分失败或待核实不自动分组，重新进入商品管理时恢复进行中的模拟任务。Demo 模拟分组变更查询、失败重检和恢复，商品变更记录按操作类型筛选，平台买家端结果需另核对。导入结束后可将仍待分组的商品保留为独立展示，仅调整 Demo 分组意向，不清空平台属性。买家端展示由商家人工核对并记录差异，属于 Tengo 自研。


一份草稿 = 一家店按需分批 /v3/product/import 提交 = 一条发布任务（PB-xxxx）；Ozon 没有「全球商品」层，因此没有跨店子任务。任务状态：处理中 / 成功 / 部分成功 / 失败 / 待核实（RESULT_UNKNOWN 查询超时）。具体限额待核对，参考 /v4/product/info/limit 查询。

- **状态看板（全部 / 处理中 / 成功 / 失败 / 待核实）+ 近 7 天发布量折线** → —（无直接接口）；统计基于当前店铺范围；折线按任务 createdAt 的日期分桶。
- **列表筛选（搜索 / 店铺 / 提交人 / 时间范围 / 状态 tab / 分页 10 条）** → —（无直接接口）；搜索任务ID / 商品 / offer_id / 草稿ID / 失败原因；勾选跨页保留，切换筛选后不可见项自动剔除。
- **任务详情（进度 / 请求参数快照 / 技术信息折叠）** → `/v3/product/import`、`/v1/product/import/info`、`/v3/product/info/list`；处理进度三步：提交 /v3/product/import → 轮询 /v1/product/import/info → 商品卡审核 /v3/product/info/list 得 SKU；列表只展示「发生了什么 + 怎么处理」，error_code 与平台原始返回收进折叠区。
- **重新查询结果（待核实 / 处理中）** → `/v1/product/import/info`；待核实（RESULT_UNKNOWN）必须先重查确认商品卡是否已建好，再决定是否重新发布，避免重复创建商品卡；重查后成功 → 生成「审核中」商品卡，SKU 等待回传，失败 → 回写原因。
- **重新发布（仅确认失败的 offer_id）** → `/v3/product/import`；要求原草稿存在且发布预检通过：提交次数 +1，任务回到「处理中」，草稿置「发布中」；草稿已清理或仍有待完善项的任务跳过并保留勾选。多规格逐 offer_id 记录状态、提交次数、条码及错误；仅提交勾选且确认失败的货号，已导入或待核实项不得重发。示例错误码与重试聚合编号为本地模拟；真实平台每次提交产生新 task_id，需独立存档并联调查证。
- **批量重新查询 / 批量重新发布 / 批量导出 CSV** → `/v1/product/import/info`、`/v3/product/import`；采集箱批量查询仅处理待核实和处理中任务，发布记录另可刷新审核中商品。多规格批量重新发布只针对确认失败且通过检查的货号；导出含任务ID / 店铺 / Client-Id / 草稿ID / offer_id / 状态 / 审核状态 / SKU / 提交次数 / 提交人 / 时间 / 失败原因 / 错误码。
- **商品操作限额** → `/v4/product/info/limit`；返回剩余可操作商品数与重置时间。
- **自研 / 本地逻辑**：ozDb.publishTasks（localStorage tengo.ozon.v1）；ozPubSettle()：逐货号模拟成功、部分成功、失败及待核实；已成功项保留原商品卡和审核状态；ozPubKick() 1.5 秒后模拟平台处理完成；旧缓存 imports 逐行迁移为 publishTasks。

#### 模板管理（`ozon/商品管理/模板管理`）

- **规格预设与素材复用** → Tengo 自研；按类目选择变体维度，复用矩阵、采购成本、启用标记、素材序号和包装覆盖。生成草稿后按店核对货号和型号。套用前检查类目和规格维度。


四类本地模板：商品模板（TP-1xx）/ 物流模板（TP-2xx）/ 定价模板（TP-3xx）/ 尺码表模板（TP-4xx）。商品模板只存引用槽（logisticsTplId / pricingTplId / sizeChartTplId）不存副本；作用域 = 适用类目 × 适用店铺；模板是商品骨架，只能按模板「创建商品」生成采集箱草稿（每店 1 份），不回写已发布商品卡；反过来采集箱草稿可「存为模板」。

- **四页签（商品模板 / 尺码表模板 / 物流模板 / 定价模板）+ 搜索 / 状态筛选 / 分页** → —（无直接接口）；列表展示模板编号与版本、更新时间与操作人、适用类目与店铺、字段摘要·引用链、已创建商品数或被商品模板引用数、启停状态；不可用引用链（引用失效 / 被引用模板已停用）会显式标注。操作列「主按钮 + 编辑 + ⋯ 更多（复制 / 启停 / 删除）」。
- **新建 / 编辑商品模板（ozEd 左右分栏，与采集箱编辑商品同骨架）** → `/v1/description-category/attribute`、`/v1/description-category/attribute/values`；左栏模板信息 / 适用店铺 / 引用模板（物流 · 定价 · 尺码表，只存 id）/ 保存校验（随输入实时刷新）；右栏 8 块：基本信息与类目（两级类目树，可留空 = 不限类目，已选类目时可「清空类目」）· 类目属性（随类目字典渲染）· 商品规格与 SKU（规格维度 tier → 自动生成 SKU 组合 · 采购成本 ¥ · 预设售价）· 媒体主图（本地上传压缩）· 价格（售价 / 划线价 / 最低价；引用启用中的定价模板时明示会被重算覆盖）· 物流与库存（引用物流模板时显示解析值只读，否则可填）· 尺码表（引用尺码表模板）· 商品详情（HTML 预览）。
- **按模板创建商品（支持多店铺，每店 1 份草稿）** → `/v1/description-category/tree`、`/v1/description-category/attribute`、`/v1/description-category/attribute/values`；ozEdDlg 左右分栏：左栏模板摘要 + 目标店铺（多选 / 全选 / 清空，受模板适用店铺限制）+ 货号前缀 + 实时保存校验；右栏 ① 各店生成预览（按 `ozTplPlan` 同一口径实时展示 offer_id / 售价与划线最低价 / SKU 数 / 发货仓 / 尺码表）② 跳过与提示（停用引用 / 仓库不属目标店 / 尺码表不匹配 / 缺采购成本）③ 将写入草稿的字段。确认后每店生成 1 份采集箱草稿（来源「模板创建」，seq.draft 递增）：展开物流（重量 / 尺寸 / 发货仓，仓库不属目标店改用该店默认仓并提示）· 定价（按每个 SKU 采购成本算 price，单规格另写 oldPrice 1.3× / minPrice 0.85×）· 尺码表（仅服装 / 鞋靴类目且类目 / 店铺匹配）· 按货号前缀生成店铺内不重复 offer_id；结果弹窗可「继续编辑」或去采集箱。
- **新建 / 编辑物流模板（ozEdDlg 左右分栏）** → —（无直接接口）；左栏模板信息 / 适用范围（类目 × 店铺）/ 保存校验（实时）；右栏 ① 重量 weight（0–25 kg）与包装尺寸 dim（cm），实时显示体积重（长×宽×高 ÷ 6000）与计费重（取实重与体积重较大者）② 发货仓单选卡片（引用「仓储与供货 → 仓库与配送」的仓库，带 FBO/FBS/rFBS/FBP、店铺、截单时间，可选不绑仓）③ 说明；创建商品时仓库不属于目标店铺则改用该店默认仓并提示。
- **新建 / 编辑定价模板 + 试算（ozEdDlg 左右分栏）** → —（无直接接口）；售价 ₽ =（采购成本 ¥ + 固定成本 + 国内运费 + 包装 + 头程 + [目标利润]）× 13.33 ÷（1 − 佣金 − 收单 − 广告 − 折扣预留 − 目标毛利）→ 取整（10 ₽ / 1 ₽ / .90）。编辑器左栏模板信息 / 适用范围 / 公式摘要 / 保存校验（实时）；右栏 成本构成 · 平台费率（实时费率合计与分母剩余）· 利润与取整（毛利 % / 固定 ¥ 切换联动单位）· 实时试算（采购成本 ¥20 / ¥50 / ¥100 三档售价、折合人民币、预期净利、净利率）· 说明。试算弹窗带 ¥20 / ¥50 / ¥100 / ¥200 快捷成本档位，输出售价、折合人民币、成本合计、费用估算与预期净利。
- **新建 / 编辑尺码表模板（服装 / 鞋靴类目）** → —（无直接接口）；适用类目下拉仅限服装 / 鞋靴叶子类目 + 不限类目（通用）× 适用店铺；尺码维度列（逗号分隔最多 8 列，超出提示并恢复原值）、尺码行（尺码值 + 各维度数值 / 区间，≤60 行，增删行）、说明；保存校验实时（名称 / 类目 / 列数 / 行数 / 尺码值完整 / 维度数值完整），保存时缺值拦截并指出第 N 行；被商品模板引用时删除保护（可停用）；草稿在「编辑商品 → 尺码表」选择并参与发布预检。
- **草稿「存为模板」（采集箱编辑弹窗左栏，ozEdDlg 左右分栏）** → —（无直接接口）；左栏模板名称（实时校验）/ 状态 / 来源草稿元信息 / 适用范围；右栏 ① 将存为模板的内容（名称与品牌 / 类目与属性 / 规格 SKU 与采购成本缺失提示 / 主图与详情 / 价格 / 物流与库存 / 尺码表 / 说明）② 模板化规则（适用店铺 = 全部、SKU 预设货号不带入、引用不自动挂载、不回写草稿）。以草稿已保存内容为准；货号前缀取自草稿 offer_id 前两段。
- **复制 / 启停 / 删除 / 批量启用·停用·复制·删除** → —（无直接接口）；编号按类型分段顺延；停用（含批量停用）与删除（含批量删除）均先弹二次确认说明影响（被引用商品模板会跳过对应区块、已创建草稿保留、删除不可恢复、被引用项跳过并保留勾选）；被商品模板引用的物流 / 定价 / 尺码表模板不可删除（提示引用方模板编号，可改为停用）；引用已停用模板的商品模板创建商品时跳过对应区块并提示。
- **自研 / 本地逻辑**：ozDb.templates（localStorage tengo.ozon.v1；旧缓存按 id 补齐，旧模板由 skus[].spec 反推 tier）；ozPricingFormula() 公式、ozTplNextId()、ozTplRefUsers() 引用保护、ozTplCreateDo() 创建草稿（草稿带 tplId / tplName / sizeChartTplId）、ozDSaveTplDo() 存为模板；草稿按来源「模板创建」筛选，OZ_SIZECHART_CATS = 服装 / T恤、鞋靴 / 运动鞋。

### 营销活动

| 页面 | 路由 id | 核心文件 | 授权 / 链路 |
| --- | --- | --- | --- |
| 营销总览 | `ozon/营销活动/营销总览` | `js/platforms/ozon/marketing.js` | Seller API · 营销角色（聚合平台活动 /v1/actions + 我的促销 /v1/seller-actions + 促销码） |
| 平台活动 | `ozon/营销活动/平台活动` | `js/platforms/ozon/marketing.js` | Seller API · 营销角色（页内 tab：活动 / 已加入商品 / 自动加入 / 折扣申请 / 批量策略） |
| 我的促销 | `ozon/营销活动/我的促销` | `js/platforms/ozon/marketing.js` | Seller API · 营销角色 |
| 促销码 | `ozon/营销活动/促销码` | `js/platforms/ozon/marketing.js` | Seller API · 营销角色（我的促销 · 促销码机制） |

#### 营销总览（`ozon/营销活动/营销总览`）

营销活动首页：先数据后待办。分组 KPI（促销结果 / 进行中 / 待处理与自动化）→ 全部店铺营销表现 BI 表 → 未来 14 天节奏与待办 → 成交 TOP 5 与机制分布 → 快捷新建。创建入口唯一：5 种机制（含促销码）都在「我的促销 → 新建促销」的 3 步向导里选；平台活动由 Ozon 发起，卖家报名 / 自动加入。所有数字由 ozDb.actions / promos / discountTasks / strategies 与 ozCodeRows() 同源计算。

- **分组 KPI（3 组 × 4 格：促销结果 / 进行中 / 待处理与自动化）** → `/v1/actions`、`/v1/seller-actions/list`；促销带动成交 / 促销订单 / 参与买家 / 覆盖商品取我的促销 stats；进行中促销 / 平台活动 / 已加入活动商品 / 生效中促销码；待处理折扣申请 / 3 天内结束促销 / 已暂停促销 / 运行中批量策略。每格可点直达对应页或页内 tab（ozMkGo）。
- **店铺营销表现 BI 表（全部已授权店铺）** → `/v1/actions`、`/v1/seller-actions/list`、`/v2/actions/discounts-task/list`；按促销成交降序：占比条 + 占比%、促销订单、促销买家、客单价、进行中促销（待开始 / 共 N 个）、进行中平台活动（已加入 · 自动）、生效中促销码（核销）、待处理折扣申请；多店带合计行、单店范围隐藏合计；超过 5 家每页 5 家分页（ozMvPage，共 N 家 · 第 x / y 页 · 上一页 / 下一页）；「看促销 →」切到单店并直达我的促销（ozMvShop），单店范围可「查看全部店铺」（ozMvShopAll）；范围跟随顶部主体 / 市场 / 店铺。
- **未来 14 天营销节奏 · 待办与提醒 · 成交 TOP 5 · 按机制分布 · 快捷新建** → `/v1/actions`、`/v1/seller-actions/list`；节奏柱图 = 每天生效中的我的促销（进行中 / 待开始）+ 平台活动（进行中 / 即将开始）；待办列折扣申请 / 3 天内结束促销 / 7 天内结束平台活动 / 可恢复的已暂停促销；TOP 5 按 stats.gmv 排序可点开促销详情；机制分布给出 5 机制促销数、进行中数、成交额；快捷新建 5 机制直接预选打开向导（ozPromoNewMech）+ 参加平台活动。
- **自研 / 本地逻辑**：ozMktOverview() / ozMvCell / ozMvBlk / ozMdOfDay / ozEndLeft（marketing.js）；数据来源 ozDb.actions / ozDb.promos / ozCodeRows() / ozDb.discountTasks / ozDb.strategies；样式 ozMv*（css/ozon.css）。

#### 平台活动（`ozon/营销活动/平台活动`）

- **商品规格识别** → Tengo 自研；按店铺与货号关联本地变体属性，展示当前规格，保留原始业务关联。


来自 Ozon 的促销（/v1/actions）：可手动报名或自动加入；活动价不得低于促销限制（库存清仓除外）；同期参加多个同类活动时买家端取最低价。机制分「折扣（大促 / 清仓）」与「促销码」两类：促销码活动由 Ozon 平台生成并统一发放促销码，卖家只能报名商品、不能改码。页内第 5 个 tab「批量策略」是 Tengo 自研编排（非平台 API）。

- **活动列表（全部 / 进行中 / 即将开始 / 已结束 统计卡（带占比，点击筛选 / 再点取消）· 统一筛选条：机制 / 排序 / 搜索 / 清空 / 数据范围 / 显示条数 · 三列活动卡 · 分页）** → `/v1/actions`；卡片与 Shopee 平台活动同语言（ozM2* 组件）：类型标签（折扣 / 促销码）+ 标题 + ACT-ID + 状态徽标；活动时间（含剩余天数与进度条）+ 折扣；价格指数 / 加入方式 / 活动价限制；活动说明底色框；已加入 / 自动加入商品数；底部「报名 / 加入」「详情」「⋯」。促销码活动在卡内展示平台码票面（面额、门槛、限用次数、已核销 / 上限进度条、复制）。
- **活动详情 / 已加入商品 / 自动加入清单** → `/v1/actions/products`、`/v1/actions/auto-add/products/list`；ozActionModal()：已加入商品卡的活动价、活动库存与最低价校验；促销码活动展示「促销码（平台发放）」行（码、优惠、门槛、限用次数、核销 / 上限、只读说明），不提供自动加入。
- **候选商品 · 报名 / 加入（逐商品改活动价与活动库存）** → `/v1/actions/candidates`、`/v1/actions/products/activate`；活动价低于最低价禁用勾选（清仓活动除外）；已加入商品置灰；提示与其它活动的时间重叠。
- **已加入商品（按活动汇总 / 搜索 / 退出）** → `/v1/actions/products/deactivate`；ozLeave 把单个商品从活动移出。
- **自动加入清单（添加 / 取消）与活动级开关** → `/v1/actions/auto-add/products/candidates`、`/v1/actions/auto-add/products/update`、`/v1/actions/auto-add/products/delete`；只列价格指数有利 / 中等（< 1.30）的在售商品卡；自动加入价低于最低价不可选。
- **折扣申请（待处理 / 已同意 / 已拒绝 / 已过期）· 同意 / 驳回** → `/v2/actions/discounts-task/list`、`/v1/actions/discounts-task/approve`、`/v1/actions/discounts-task/decline`；同意即按建议价改价并写调价记录，驳回需填原因。
- **批量策略 tab（Tengo 自研，非平台 API）：策略列表（状态 chips / 搜索 / 分页）· 新建策略 / 试算 / 运行一轮 / 暂停恢复 / 详情 / 删除** → `/v1/actions/products/activate`、`/v1/seller-actions/products/add`；策略驱动：对指定 SKU 逐个校验「已上架 → 活动库存区间 → 活动价 ≥ 促销限制」，通过才提交；跳过原因写入轮次记录，不重复提交。试算只展示判定不改数据。
- **自研 / 本地逻辑**：ozDb.actions（members / autoAdd / idx / clear；ACT-6921 平台「促销码」机制活动，mech:'促销码' + pcode{code, discount, threshold, once, hidden, used, limit}）· ozDb.discountTasks · ozDb.strategies；ozActionPage / ozM2Info / ozM2Stats / ozM2Toolbar / ozM2CampGrid / ozM2Pager / ozActionCands / ozJoinModal / ozAutoAddModal / ozDiscountTab / ozStrategyBody（marketing.js）。

#### 我的促销（`ozon/营销活动/我的促销`）

- **商品规格识别** → Tengo 自研；按店铺与货号关联本地变体属性，展示当前规格，保留原始业务关联。


卖家自建促销（/v1/seller-actions/*）：折扣 / 订单总额折扣 / 促销码 / 多级满额 / 免息分期 5 种机制，独立于平台活动、可叠加；创建后约 12 小时在买家端生效；结束不可延长或重启，同一批商品与另一促销时间重叠会被平台拦截。页面骨架整套对齐 Shopee 店铺营销 UI（ozM2* 组件）：接口信息条 → 带占比的状态统计卡 → 统一筛选条（机制 / 排序 / 搜索 / 清空 / 数据范围 / 显示条数）→ 单列卡（Row1 状态徽标 + 名称 + ID + 机制 + 文字操作；Row2 店铺胶囊 + 起止日期 + 剩余天数 + 进度条；规则行；促销码票 / 商品行（促销价红字 + 划线原价 + –XX%）→ 事实行 → 分页）。

- **促销列表（进行中 / 待开始 / 已暂停 / 已结束 / 已归档 统计卡（带占比，点击筛选 / 再点取消）· 统一筛选条：机制 / 排序 / 搜索 / 清空 / 数据范围 / 显示条数 · 单列卡 · 分页）** → `/v1/seller-actions/list`；每卡四段：头部状态徽标 + 名称 + SP-ID + 机制 + 文字操作（查看 / 编辑 / 暂停·启用 / 结束·归档·删除（红色，按状态收敛）/ ⋯）；meta 店铺胶囊 + 起止日期（跨年标「次年」）+ 剩余天数 + 进度条；规则行（优惠摘要 / 受众 / 地理）；内容框：折扣 / 满减 / 多级 / 免息展示商品行（名称 + offer_id + 红色促销价 + 划线原价 + –XX% + 底价，最多 2 行 + 另有 N 个商品），促销码机制展示码票行（码 + 已核销 + 复制）；事实行：商品数 · 促销码数 · 成交 · 订单 · 买家 · 创建日；搜索覆盖名称 / ID / 商品 / 促销码 / 店铺。
- **新建 / 编辑促销（3 步向导：基本信息与机制 → 受众与地理 → 选择商品）** → `/v1/seller-actions/create/discount`、`/create/discount-with-condition`、`/create/voucher`、`/create/multi-level-discount`、`/create/installment`、`/v1/seller-actions/update/*`；机制卡切换表单，编辑态机制锁定（Ozon 促销类型创建后不可换）；字段级内联报错 + 自动聚焦，已完成步骤可点击回跳；校验：日期 ≤ 180 天（6 个月）、折扣 1%–89%、促销码 6–12 位且单促销 ≤ 10 张、阶梯 2–4 级逐级递增、受众为分群 / 名单时必填说明、促销价 ≥ 最低价（低于最低价的商品不可选且自动取消勾选）、同店商品清单完全相同且日期重叠的促销会被拦截；第 3 步有提交摘要（店铺 / 机制 / 优惠 / 时间 / 已选数 / 促销价区间）、全选 / 清空、差异提示；关闭（X / 取消 / Esc）有改动时二次确认。
- **促销详情（机制 / 受众 / 地理 / 阶梯 / 促销码 / 商品价差校验 / 归因）** → `/v1/seller-actions/list`；ozPromoModal()；促销码带复制，底部有「更多操作」入口。
- **管理商品清单（增删商品）** → `/v1/seller-actions/products/add`、`/v1/seller-actions/products/delete`、`/v1/seller-actions/products/candidates（版本待核对）`；按 add / delete 差异提交；底部实时显示「待保存：新增 N · 移除 M」，未改动或未选时禁用保存；低于促销限制的商品不可选且自动取消勾选。
- **暂停 / 启用 · 结束 · 归档 · 删除** → `/v1/seller-actions/change-activity`、`/v1/seller-actions/archive`；已暂停不可编辑状态外重算；结束 / 归档 / 删除均先二次确认并说明影响（结束不可延长或重启、归档不可恢复、删除不可恢复）；归档仅限待开始 / 已暂停 / 已结束；删除仅限已归档。
- **自研 / 本地逻辑**：ozDb.promos（mech / items / codes / levels / audience / geo / stats）；ozPromoPage（ozM2Card / ozM2Goods / ozM2Codes）/ ozPromoWizardModal / ozPwRead / ozPwErr / ozPwOverlap / ozPwCloseAsk / ozPromoModal / ozPromoItemsModal / ozCdLive。

#### 促销码（`ozon/营销活动/促销码`）

促销码页聚合两类码：卖家在「我的促销」voucher 机制自建的码（/v1/seller-actions/create/voucher，6–12 位字母或数字、单促销 ≤ 10 张、可改码 / 加码 / 启停），以及 Ozon 平台活动里「促销码」机制由平台生成并统一发放的码（/v1/actions，只读，只能查看活动与报名商品）。页面骨架整套对齐 Shopee 营销页 UI（ozM2* 组件）：接口信息条 → 带占比的状态统计卡 → 统一筛选条（来源 / 搜索 / 清空 / 数据范围 / 显示条数）→ 单列码卡（来源标签 + 大号等宽码 + 复制 + 状态；meta 所属促销 / 店铺胶囊；券票：面额 + 规则 + 核销进度条）→ 分页；平台活动码固定排在最前。

- **促销码列表（5 个状态统计卡（带占比，点击筛选 / 再点取消）· 统一筛选条：来源（全部 / 卖家促销码 / 平台活动码）/ 搜索 / 清空 / 数据范围 / 显示条数 · 单列码卡 · 分页）** → `/v1/seller-actions/list`、`/v1/actions`；每卡：头部 状态徽标 + 来源标签（卖家促销码 / 平台活动码）+ 大号等宽码 + 复制；右侧操作（卖家码进行中 / 待开始 / 已暂停：改码 / 查看 / ⋯；已结束 / 已归档：查看 / ⋯；平台活动码：查看活动 / ⋯，无改码）；meta 店铺胶囊 + 所属促销名称 / ID + 起止日期（跨年标「次年」）+ 剩余天数 + 进度条；券票：面额（百分比或领减金额）+ 所属促销 / 优惠 / 限用次数 / 是否公开展示 + 核销进度条（平台码带上限与只读说明）。
- **改码 / 加码（实时校验 + 解析预览）· 暂停 / 启用 · 详情** → `/v1/seller-actions/update/voucher`、`/v1/seller-actions/change-activity`；码店内唯一、6–12 位字母数字、单促销 ≤ 10 张，小写自动转大写；激活次数 / 买家端展示对本次提交的全部码统一生效；券后价不得低于促销限制。本页不再单设「新建促销码」按钮：新建统一走「我的促销 → 新建促销 → 促销码」机制（/v1/seller-actions/create/voucher）。
- **自研 / 本地逻辑**：ozCodeRows() 聚合 ozDb.promos 中 mech='促销码' 的 codes[]（卖家）与 ozDb.actions 中 mech='促销码' 的 pcode（平台，ACT-6921）；ozCodeOwner / ozCodeOffer / ozCodePage / ozCodeEditModal / ozCdLive（marketing.js）。

### 广告投放

| 页面 | 路由 id | 核心文件 | 授权 / 链路 |
| --- | --- | --- | --- |
| 广告投放 | `ozon/广告投放` | `js/platforms/ozon/ads.js` | Performance API · 独立广告账户密钥 · api-performance.ozon.ru |

#### 广告投放（`ozon/广告投放`）

- **商品规格识别** → Tengo 自研；按店铺与货号关联本地变体属性，展示当前规格，保留原始业务关联。


官方确认支持统计、添加推广商品、优化出价，单账户每天最多 100,000 次请求。此处本机模拟，具体方法、版本、字段与报表配额待接入前核对。

- **活动与统计** → `/api/client/campaign（待核对）`、`/api/client/statistics（待核对）`；按广告账户隔离。近 7 / 14 天花费及估算成交与看板同源，曝光与点击仅有 14 天汇总，筛选后重新汇总。报表异步生成、查询及下载暂未联调。
- **新建与调整 CPC** → —（无直接接口）；模拟店铺 → 在售有库存 SKU → 搜索或搜索和推荐 → 周预算 → 平均点击成本目标。每件商品每周至少 ₽2,000，预算从创建日起每 7 天重置、单日最多扣周预算的 25%，余额按当期花费估算，周期未知时留空。同一商品同一时间只能参加一个未结束的 CPC 活动（CPO 商品清单独立），已在其它活动中的商品不可选。出价策略仅模拟「平均点击成本」一种，Ozon 另有自动策略 / 顶部展示 / 目标 ДРР；真实底价按类目、价格和位置核对。
- **暂停、恢复和批量确认** → —（无直接接口）；本机只允许当前授权范围内未结束的 CPC。状态变更与预算编辑分别处理，写接口待核对。
- **CPO 按订单付费** → —（无直接接口）；只展示历史统计。商品资格与费率以卖家后台为准，不套用 CPC 预算与出价。
- **诊断与导出** → —（无直接接口）；Tengo 规则按运行状态、库存、花费和转化筛选，阈值按当前所选周期（近 7 / 14 天）计算：花费 ≥ ₽1,000 且无成交、ROAS < 2.4、ДРР ≥ 30%（演示值）。创建顺序按活动创建日倒序排列；CSV 导出当前全部筛选结果。
- **自研 / 本地逻辑**：ozDb.campaigns · 日花费按活动回报率估算成交，按累计成交分摊订单。未授权的广告账户不计入汇总。

### 客户运营

| 页面 | 路由 id | 核心文件 | 授权 / 链路 |
| --- | --- | --- | --- |
| 评价管理 | `ozon/客户运营/评价管理` | `js/platforms/ozon/service.js` | Seller API · 按店核实订阅与权限 |
| 买家问答 | `ozon/客户运营/买家问答` | `js/platforms/ozon/service.js` | Seller API · 按店核实订阅与权限 |
| 买家聊天 | `ozon/客户运营/买家聊天` | `js/platforms/ozon/service.js` | Seller API · 按店核实订阅与权限 |

#### 评价管理（`ozon/客户运营/评价管理`）

本地模拟，参数、限额及账号资格待联调核对。

- **评价列表与详情** → `/v1/review/list`、`/v1/review/info`；星级分布按当前范围样本计算，商品排行取商品卡累计值；买家名与晒图 / 视频数量为演示字段，「含媒体」筛选为 Tengo 本地计算。
- **公开评论** → `/v1/review/comment/list`、`/v1/review/comment/create`；无文字、图片和视频的纯评分不可评论。仅模拟首次回复。
- **自研 / 本地逻辑**：标记处理仅保存在 Tengo，未调用 /v1/review/change-status。

#### 买家问答（`ozon/客户运营/买家问答`）

本地模拟，参数、限额及账号资格待联调核对。

- **提问与详情** → `/v1/question/list`、`/v1/question/info`；按同店货号关联商品资料。
- **公开回答** → `/v1/question/answer/list`、`/v1/question/answer/create`；仅创建回答，不支持原地修改。
- **自研 / 本地逻辑**：待答排序、24 小时筛选与回答率为 Tengo 本地计算。连续回答仍需逐条提交。

#### 买家聊天（`ozon/客户运营/买家聊天`）

本地模拟，参数、限额及账号资格待联调核对。

- **会话与历史** → `/v3/chat/list`、`/v3/chat/history`；仅展示已有会话，关联同店货件与退货。
- **已读与发送** → `/v2/chat/read`、`/v1/chat/send/message`；已读不等于回复。可发送状态为演示值，真实窗口以平台为准。
- **自研 / 本地逻辑**：24 小时筛选与俄语短语由 Tengo 提供，消息时间与未读标记为演示字段；草稿仅在当前页面内存中，不自动发送。

### 订单与履约

| 页面 | 路由 id | 核心文件 | 授权 / 链路 |
| --- | --- | --- | --- |
| 履约总览 | `ozon/订单与履约/履约总览` | `js/platforms/ozon/orders.js` | Seller API · 店铺级，权限待核对 |
| 货件列表 | `ozon/订单与履约/货件列表` | `js/platforms/ozon/orders.js` | Seller API · 店铺级，权限待核对 |
| 发货交接 | `ozon/订单与履约/发货交接` | `js/platforms/ozon/orders.js` | Seller API · 店铺级，权限待核对 |
| 退货管理 | `ozon/订单与履约/退货管理` | `js/platforms/ozon/orders.js` | Seller API · 店铺级，权限待核对 |

#### 履约总览（`ozon/订单与履约/履约总览`）

汇总视图，不新增平台接口：货件 / 交接 / 退货数据来自货件列表、发货交接、退货管理三页的同一批接口；本页只做汇总与跳转，不改状态。

- **订单 / 履约 / 售后 三组 KPI（12 格）** → `/v3/posting/fbs/list`、`/v2/posting/fbo/list`、`/v1/returns/list`、`/v2/returns/rfbs/list`；订单口径：订单数 = 货件数（posting）、成交金额不含已取消、客单价 = 成交金额 ÷ 有效订单、取消率 = 已取消 ÷ 订单数（区分卖家责任）；履约口径：「待处理」只统计 FBS / rFBS 卖家发货（待审核 + 待组装 + 待交运），逾期由 Tengo 按 shipBy 快照判断；售后口径：退货单、退货率 = 退货单 ÷ 订单数、待决策、已退款。每格可按筛选直达货件列表 / 发货交接 / 退货管理。
- **近 7 天趋势与履约链路漏斗** → `/v3/posting/fbs/list`、`/v2/posting/fbo/list`、`/v1/returns/list`；Tengo 自研汇总：趋势按货件创建日、退货申请日计数；漏斗为当前快照（货件总数 → 已交运 / 出库 → 已送达），取消与已退货不计入已送达。
- **智能摘要与优先处理队列** → `/v3/posting/fbs/list`、`/v1/returns/list`、`/v2/returns/rfbs/list`；摘要按当前范围自动生成；优先队列按 P0（逾期 / 待审核 rFBS）→ P1（缺标记 / 待组装 / 待交运 / 退货待决策）→ P2（交接单制单中 / 退货运输中）排序，操作列为文字链接「去处理」带筛选跳转。
- **按履约模式分布 / 店铺订单与履约表现** → `/v3/posting/fbs/list`、`/v2/posting/fbo/list`、`/v1/returns/list`、`/v2/returns/rfbs/list`；按 FBS / rFBS / FBO / FBP 聚合订单数、成交金额、待处理、逾期、已取消、已送达；店铺表按店铺聚合 订单 / 成交 / 待处理 / 逾期 / 送达率 / 取消率 / 退货率 / 错误指数 / 延迟发货率（错误指数取店铺档案快照）；「看货件」把顶部店铺范围切到该店并跳到货件列表。
- **自研 / 本地逻辑**：汇总数字全部由 ozPostingVisible / ozSellerJob / ozReturnView 实时派生，不单独存一份；多店铺按顶部范围与店铺 chips 过滤；仅本地演示，接口版本、字段和限制接入前复核。；多店铺与批量处理：货件列表 / 发货交接 / 退货管理均带店铺 chips 筛选（跟随顶部范围）；货件列表勾选导出 CSV；发货交接按「店铺 × 下一步动作」批量执行（需逐件填运单号 / 标记码的自动跳过并列出）；退货管理仅 rFBS 待决策可批量接受 / 批量拒绝（拒绝必填原因）。只读角色不显示勾选列与批量条。

#### 货件列表（`ozon/订单与履约/货件列表`）

- **商品规格识别** → Tengo 自研；按店铺与货号关联本地变体属性，展示当前规格，保留原始业务关联。


按店铺读取货件，FBP 与 rFBS 的适用范围待核对。

- **货件列表** → `/v3/posting/fbs/list`、`/v3/posting/fbs/get`、`/v2/posting/fbo/list`、`/v2/posting/fbo/get`；按 posting_number 关联商品与状态。列表筛选、排序和逾期提示由 Tengo 计算。
- **自研 / 本地逻辑**：仅模拟本地流程，接口版本、字段和限制接入前复核。

#### 发货交接（`ozon/订单与履约/发货交接`）

旧版 package-label 已停用。新版标签、交接单及自配送写入权限待核对。

- **发货交接** → `/v3/posting/fbs/unfulfilled/list`、`/v4/posting/fbs/ship/package`；按货件核对商品与数量，必填标记先补齐。实际拆包结果需重查，生成单据不代表已揽收。
- **自研 / 本地逻辑**：仅模拟本地流程，接口版本、字段和限制接入前复核。

#### 退货管理（`ozon/订单与履约/退货管理`）

退货查询与 rFBS 申请决策分开，具体可用操作、原因枚举和权限待核对。

- **退货管理** → `/v1/returns/list`、`/v2/returns/rfbs/list`；按店铺与原货件关联。批准仅进入等待寄回，入库、退款和回补分别核实。
- **自研 / 本地逻辑**：仅模拟本地流程，接口版本、字段和限制接入前复核。

### 仓储与供货

| 页面 | 路由 id | 核心文件 | 授权 / 链路 |
| --- | --- | --- | --- |
| 仓库与配送 | `ozon/仓储与供货/仓库与配送` | `js/platforms/ozon/supplies.js` | Seller API · 仓储角色 |
| FBO供货单 | `ozon/仓储与供货/FBO供货单` | `js/platforms/ozon/supplies.js` | Seller API · 仓储角色 |
| 补货计划 | `ozon/仓储与供货/补货计划` | `js/platforms/ozon/supplies.js` | Seller API · 分析 + 仓储角色（只读拉数，写入走官方动作） |

#### 仓库与配送（`ozon/仓储与供货/仓库与配送`）

FBO 平台仓（/v1/warehouse/fbo/list + 集群 /v1/cluster/list）、FBS / rFBS 卖家仓（/v2/warehouse/list）、FBP 合作仓（/v1/fbp/warehouse/list）；配送方式 /v2/delivery-method/list 按 Client-Id 管理；FBO / FBP 仓库存只读，平台仓补货走供货单（FBO 与 FBP 两条链路分开）。

- **仓库列表（类型胶囊 / 搜索 / 分页）** → `/v2/warehouse/list`、`/v1/warehouse/fbo/list`、`/v1/cluster/list`、`/v1/fbp/warehouse/list`；在仓 SKU / 件数由商品卡分仓库存实时派生；/v1/product/info/stocks-by-warehouse/fbo 按来源（入库 / 退货）拆分而非按单仓拆分，FBO 单仓归属用 offerId 稳定哈希拆分（仅演示口径，注释已注明）；不展示未核实的“仓容上限”。
- **仓库详情弹窗** → `/v3/product/info/stocks`；配送方式（多选，来自配送方式池）、截单 / 交接、在仓商品清单；FBO / FBP 只读。
- **新建 / 编辑卖家仓（FBS / rFBS）** → `/v1/warehouse/fbs/create`、`/v1/warehouse/fbs/update`、`/v2/delivery-method/list`；名称、城市、地址、截单 HH:MM、配送方式（复选池，至少 1 项）必填；新建号 WH-F21 起（seq.wh）。
- **归档 / 恢复卖家仓** → `/v1/warehouse/archive`、`/v1/warehouse/unarchive`；归档前先校验（/v1/warehouse/archive 前置约束）：该仓还有未完成货件（草稿 / 待预约 / 已预约 / 运输中供货单，或未交接的 FBS 货件）时禁止归档并提示原因；已归档仓不可发供货单草稿。
- **修改截单时间** → `/v2/delivery-method/list`、`/v1/warehouse/fbs/first-mile/update`；截单时间挂在配送方式（first mile）上；路径接入前按官方文档核对。
- **自研 / 本地逻辑**：ozDb.warehouses（持久化，旧缓存按 id 合并并清洗 cutoff / stockSku / limit）；ozWhStock() 派生在仓；ozFboWhOf() 为 FBO 仓拆分口径；ozDlvPool() 生成某店铺 + 仓库类型的配送方式复选池。

#### FBO供货单（`ozon/仓储与供货/FBO供货单`）

FBO 与 FBP 合作仓是两条链路：FBO 草稿 → 转供货单 → 货位 → 预约时间窗 → 司机通行证 → 运输 → 交接；FBP 走独立接口（/v1/fbp/draft/direct/*），不走 FBO 货位与司机通行证。状态：草稿 / 待预约时间窗 / 已预约 / 运输中 / 已交接 / 已取消。2026-06-19 规格变更：/v1/draft/create 已废弃 → /v1/draft/direct/create；/v1/draft/timeslot/info → /v2/draft/timeslot/info；/v1/draft/supply/create → /v2/draft/supply/create。创建草稿限流 2 次/分钟、50 次/小时，同店同仓同一 offer_id 不允许重复草稿。

- **供货单列表（状态胶囊 含已取消 / 搜索 / 排序 / 分页）** → `/v3/supply-order/list`、`/v3/supply-order/get`、`/v1/supply-order/status/counter`；件数 / SKU 由 lines 派生；按创建日期或件数排序；状态步数按 草稿 → 待预约 → 已预约 → 运输中 → 已交接，已取消显示“已中止”。
- **新建供货单草稿（先选目的仓，再从该店已上架商品勾选补货数量）** → `/v1/draft/direct/create`、`/v1/fbp/draft/direct/create`、`/v2/draft/create/info`；仅 FBO / FBP 目的仓；列表带当前库存 / 在途 / 日均 / 可售天数 / 建议量；FBP 隐藏货位数；至少 1 个商品、数量 1–99999；草稿不占货位与时间窗。
- **转供货单** → `/v2/draft/supply/create`、`/v2/draft/supply/create/status`；草稿 → 待预约时间窗；没有商品清单的草稿会被拦截；FBP 草稿走 /v1/fbp/draft/direct/registrate 流程。
- **货位设置（仅 FBO）** → `/v1/cargoes/create`、`/v2/cargoes/create/info`、`/v2/cargoes/delete`；1 – min(总件数, 50) 个货位；货位清单按容量 ⌈总件数 / 货位数⌉ 顺序装箱，Σ 各箱 = 总件数；FBP 不走货位；已预约后不可改货位。
- **预约 / 改约时间窗** → `/v2/supply-order/timeslot/list`、`/v1/supply-order/timeslot/update`、`/v2/draft/timeslot/info`、`/v1/fbp/draft/direct/timeslot/get`、`/v1/fbp/draft/direct/timeslot/edit`；只能选平台返回的可用时段（按 warehouse_id 错开返回），确认后转已预约；已预约可改约，改约后需按新时段重新提交通行证。
- **司机车辆通行证（仅 FBO）· 确认交接** → `/v1/supply-order/pass/create`、`/v1/supply-order/pass/status`、`/v1/supply-order/status/counter`；填司机姓名、车牌、电话后进入运输中；FBP 跳过司机通行证，确认交付合作仓直接进入运输中；到仓签收为演示本地确认（/v1/supply-order/details 核对），卖家侧无写接口。
- **⋯ 更多：改清单 / 改约 / 取消 / 删除草稿 / 详情** → `/v1/supply-order/content/update/validation`、`/v1/supply-order/content/update`、`/v1/supply-order/cancel`、`/v1/supply-order/cancel/status`、`/v3/supply-order/get`、`/v1/supply-order/bundle`；待预约 / 已预约可改清单（校验后提交，改后重算货位与时间窗）；待预约 / 已预约 / 运输中可取消（不可恢复，释放时间窗与货位，不再计入在途）；仅草稿可删除；详情展示商品清单、货位清单（C-01…）、进度、司机 / 车辆与备注。
- **自研 / 本地逻辑**：ozDb.supplies：lines[]（offerId + qty）+ cargo + timeslot + driver + note + cancelledAt；旧缓存无 lines 时 ozLegacySupplyLines() 按 share 拆分补齐；自动化 supply_draft 同样写 lines；已取消样例 OW-3012。ozSupApi(kind,step) 给出 FBO / FBP 各步的接口名。

#### 补货计划（`ozon/仓储与供货/补货计划`）

以销速驱动补货、替代拍脑袋的安全库存：可售天数 =渠道现货 ÷ 近 14 天日均销量；状态 已断货 / 紧急 / 预警 / 正常 / 滞销；建议补货量 = ⌈日均 ×（备货提前期 + 安全天数）− 库存 − 在途⌉。单仓在途来自未交接供货单（已预约 / 运输中，走 /v3/supply-order/list · /v1/supply-order/details），可售库存来自商品卡分仓库存（含 reserved 口径 /v1/analytics/stocks 内含 present_count / reserved_count / incoming_count）。

- **补货计划列表（状态统计卡 点击筛选 · 渠道切换 平台仓 / 卖家仓 · 周期 7 / 14 天 · 排序 · 搜索 · 分页）** → `/v1/analytics/turnover/stocks`、`/v1/analytics/stocks`、`/v1/analytics/data`、`/v3/product/info/stocks`；按 在售商品卡 × 渠道组（平台仓 = FBO / FBP，卖家仓 = FBS / rFBS）展开；日均销量 = 近 N 天 GMV ÷ 售价 ÷ N（/v1/analytics/data 的 ordered_units / revenue 口径，本地用 ozProductGmv 派生）；有销量无库存 = 已断货；可售 ≤ 备货提前期 = 紧急；≤ 提前期 + 安全天 = 预警；> 60 天 = 滞销；日均 0 且有库存 = 滞销。
- **补货参数（备货提前期 / 安全天数）** → —（无直接接口）；ozDb.restockCfg{lead,safe}，默认 7 / 7 天，改完立即重算全表。
- **去补货 → 生成供货单草稿** → `/v1/draft/direct/create`、`/v1/fbp/draft/direct/create`；平台仓行一键带入该店对应平台仓（FBO / FBP）与建议数量，打开供货单草稿弹窗；草稿不占货位与时间窗。
- **去补货 → 改卖家仓库存** → `/v2/products/stocks`；卖家仓行（FBS / rFBS）直接把该仓库存补到目标值并写调价 / 库存日志。
- **自动化「按可售天数补货」（AR-1009）** → `/v1/analytics/turnover/stocks`、`/v1/draft/direct/create`、`/v1/fbp/draft/direct/create`、`/v2/products/stocks`；同口径判定，需确认后落库；可售天数 ≤ 阈值的平台仓行生成供货单草稿（已有草稿幂等跳过），卖家仓行补库存，超出上限转提醒。
- **自研 / 本地逻辑**：ozRestockCfg / ozRestockRows(shops,days)（supplies.js 派生，不落库）；ozInTransitOf(shop) 汇总未交接供货单；ozProductGmv 为销量来源；未接入库龄接口（无库龄数据，不做库龄）。

### 财务对账

| 页面 | 路由 id | 核心文件 | 授权 / 链路 |
| --- | --- | --- | --- |
| 财务概览 | `ozon/财务对账/财务概览` | `js/platforms/ozon/finance.js` | Seller API · 按店核实财务权限；广告单独授权 |
| 应计明细 | `ozon/财务对账/应计明细` | `js/platforms/ozon/finance.js` | Seller API · 按店核实财务权限 |
| 结算与提现 | `ozon/财务对账/结算与提现` | `js/platforms/ozon/finance.js` | 平台单据与银行回单分别取证 |
| 对账中心 | `ozon/财务对账/对账中心` | `js/platforms/ozon/finance.js` | Seller API · 应计接口；核销为 Tengo 本地记录 |
| 利润分析 | `ozon/财务对账/利润分析` | `js/platforms/ozon/finance.js` | 本地估算 · 采购成本取商品卡 cost |

#### 财务概览（`ozon/财务对账/财务概览`）

应计净额 = 成交额 − 退款本金 − 六类费用（佣金 / 物流 / 退货 / 仓储 / 收单 / 其他），与经营看板同源；未模拟平台确认时点、赔付及全部调整项。回款核对与应计对账分列展示。

- **应计与趋势** → `/v1/finance/accrual/by-day`、`/v1/finance/accrual/types`；正式接入需按店拉取应计并映射类型，当前按经营日表模拟；退款本金按退货单 × 客单价估算。
- **余额快照** → `/v1/finance/balance`；余额不等同于本期应计、可提现金额或银行到账。
- **自研 / 本地逻辑**：7 / 14 天同源汇总与环比、费用构成下钻、预估利润（应计净额 − 广告 − 采购成本）、回款核对与应计对账待办、模块间一致性校验。

#### 应计明细（`ozon/财务对账/应计明细`）

Ozon 2026-07-14 公告要求从旧版交易列表及汇总迁移到应计接口（计划 2026-09-08 下线旧接口）。演示分类为 Tengo 本地归类，不代表官方枚举。

- **按日 / 按类型查询** → `/v1/finance/accrual/by-day`、`/v1/finance/accrual/types`；按 date 查询，以 last_id 续查；正式接入时保留原始类型，未映射项目在「对账中心」单独列出。
- **货件应计（接入参考）** → `/v1/finance/accrual/postings`；当前数据只有按店和日期的估算，无货件级流水，不做虚构分摊。
- **自研 / 本地逻辑**：三种视角：按店铺日汇总 / 按收支分类逐条 / 按类型聚合；筛选小计与 CSV 导出。

#### 结算与提现（`ozon/财务对账/结算与提现`）

结算单 = 期初未结 + 本期应计 + 调整项；2026-12A 本期应计由账面日表派生，更早账期用静态样本。银行实收仅由管理员本地登记，不向平台提交。

- **平台余额参考** → `/v1/finance/balance`；不可凭余额推断实际银行到账或可提现金额。
- **平台销售报告（接入参考）** → `/v1/finance/realization/by-day`；按日销售报告与银行回单不同；Ozon 帮助文档列 Premium Plus / Pro、最近 32 日、不含取消和未取货，中国跨境店的实际资格与字段须联调核实。
- **自研 / 本地逻辑**：结算单 4 个账期 × 3 店（已匹配 5 / 有差异 2 / 待核对 2 / 等待付款 3）、回单登记与更正历史；余额与提现流水、报表中心（6 类 CSV）均为 Tengo 本地功能。

#### 对账中心（`ozon/财务对账/对账中心`）

平台应计 vs 账面日表的差异为演示样本（平台调整项），核销只写本机记录（操作人 / 时间 / 原因 / 备注），可撤销，不修改平台账单。

- **平台应计差异** → `/v1/finance/accrual/by-day`；正式接入按店逐日比对平台应计净额与账面，差异原因映射到调整类型；未映射类型不并入费用分类。
- **结算单 vs 本期应计** → `/v1/finance/accrual/postings`；结算金额 = 期初未结 + 本期应计 + 调整项；货件级核对待接入 postings。
- **自研 / 本地逻辑**：差异筛选（待核查 / 已核销）、逐笔与批量核销、撤销、已核销调整计入利润分析「调整后利润」；仅管理员可核销 / 撤销。

#### 利润分析（`ozon/财务对账/利润分析`）

预估利润 = 应计净额 − 广告花费 − 采购成本；调整后利润 = 预估利润 + 已核销对账差异。未扣国内运费、头程、包装与退货残值。

- **广告花费** → `Performance API 广告活动统计`；仅统计已授权 Performance API 的店铺；未授权店不计入，不做零值推断。
- **采购成本** → —（无直接接口）；取商品卡 cost（CNY），按 1 ₽ = ¥0.075 固定演示汇率折算 RUB；销量 = 成交额 ÷ 售价（未拆 SKU 变体）。
- **自研 / 本地逻辑**：店铺利润 / 商品利润（TOP 20，亏损标红）/ 费用结构三视图与 CSV 导出。

