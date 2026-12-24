# 项目规则（AGENTS.md）· Tengo · Shopee 工作台 Demo

> 本文件是本项目所有开发的硬性规则（人类与 AI 助手都必须遵守）。规则只有一处来源：**只改 AGENTS.md**。

## 0. 项目定位

- Tengo · Shopee 跨店运营工作台 —— **Shopee Open Platform 官方 API 口径 + Tengo 自研功能**（多店统一操作、经营看板与分析、经营诊断、财务对账、内容运营、AI 辅助）的纯静态 HTML / JS 交互原型，用于给商家与合作方演示产品形态与业务口径。
- 浏览器直接打开 `index.html` 即可运行：**无构建、无 npm 依赖、无外部请求**；数据为本地虚构示例，存 `localStorage['tengo.shopee.v17']`（操作人 `tengo.user`），演示基准日 2026-12-16。
- Demo 很重要：它代表 Tengo 对 Shopee 业务的理解，宁可少一个模块，不要多一个错误口径或假接口。质量按正式产品对待。

当前数据快照（改动数据种子时同步更新这里）：11 家店铺（已升级 CNSC ×6（含 1 家 PFF-3PF 泰国暮光生活馆 1 店 2 仓；木棉贸易另有马来「木棉优选·马来店」/ 菲律宾「木棉优选·菲律宾店」两家已升级单仓店）、未升级 3PF 非 PFF ×1、SIP 主店 ×1 / 附属店 ×1、本土店 ×1、未升级待授权 ×1）；**Shopee 模块（`scoped()`）统一只含 10 家已授权店铺，待授权店不进入任何统计 / 筛选 / 列表，仅在「公共/平台店铺」显示并可模拟授权**· 36 款选品货源（选品商城：9 类目 × 4 款，下标 0–12 为老 13 款、13–35 为扩池；平台 1688 ×25 / TikTok Shop ×8 / 淘宝 ×3，12 家供应商，含 supplier / moq / tiers / specs / badge / gprice 商城字段） · 66 条店铺商品（在售 65 / 下架 1；扩池 23 款各 1 条 `origin:'local'`，`itemId 8813001–8813023`；部分失败样本对应在线商品 `8814001–8814002`；第 107 轮新增 `8815001–8815007`，部分失败 / 已发布扩充草稿的成功站点，`seq.model = 7123100`） · 60 条采集箱草稿（`D1001–D1060`；编辑中 11 / 待发布 13 / 发布中 8 / 部分失败 8 / 发布失败 9 / 已发布 11，含缺品牌 / 缺主图 / 缺重量 / 缺类目 / 待核实样本） · 60 条发布任务（`PT1001–PT1061`） · 36 条广告计划（9 种类型全覆盖 · 10 家已授权店铺各 ≥2 个 · 投放中 20 / 学习期 6 / 已暂停 6 / 已结束 4）· 20 个平台活动 · 55 条平台活动报名 · 14 条批量策略（ST3001–ST3014：含 4 条指定 SKU 限定商品；运行中 6 / 已暂停 6 / 已完成 2，seq.st=3120）· 62 条广告账户流水 · 87 条店铺营销活动（折扣 10 / 秒杀 10 / 套装 11 / 加购 11 / 优惠券 10 / 关注礼 11 / 精选 10 / 店铺分类 14）· 3 个角色（u1 管理员 / u2 运营 / u3 只读）· 157 条路由（Shopee 34 + 公共 8 + Ozon 29 + TikTok Shop 27 + TEMU 19 + SHEIN 19 + 美客多 21；`navigation.js`）· Ozon 29 条路由 / 30 条接口文档 / 33 发布任务 / 17 模板 · Ozon 供货单 6 条（草稿 / 待预约时间窗 / 已预约 / 运输中 / 已交接 / 已取消 各 1，`ozDb.restockCfg={lead:7,safe:7}`）· Ozon AI 自动化 20 条规则（AR-1001 ~ AR-1020：广告止损 / 广告放量扩投 / 低库存补货 / FBO 低库存补货 / 价格指数守护 / 差评提醒 / 客服超时提醒 / 发布失败自愈 / 按可售天数补货 / 履约超时提醒 / 退货决策超时提醒 / 错误指数预警 / 折扣申请超时提醒 / 平台活动自动报名 / 财务差异与结算提醒 / 凭证到期提醒 / 审核被拒提醒 / 低点击率提醒 / 每日经营摘要 / 审核被拒清理；19 类触发源；全自动 1 / 需确认 9 / 仅提醒 10，规则范围 shops 支持 all 或店铺索引数组；第 130 轮重做：11 个已接入引擎的原子动作可任意勾选排序组合、4 步向导、6 页签卡片式 UI）+ 9 条当日种子执行记录 + 30 条近 6 天历史执行（RUN-9101 起）+ 每日自动巡检 `ozAutoTick()`（每个演示日首次进入 Ozon 对未巡检规则各跑一轮，幂等，写 lastAuto）+ 提醒中心 `notices`（未读 / 已读）+ 动作库 49 个原子动作（已接入引擎 11 个）+ 概览 SVG BI 看板；`db.automation = {rules, runs, notices, seq}`（seq.rule 基线 1021），懒初始化 + 旧缓存清洗动作 / 补齐 20 条规则 / 抬高 seq；引擎 `ozAutoEval` 19 触发源扫描产出命中对象与 ctx → `ozAutoCompose` 按动作链逐个 `ozAutoActPlan`；动作 pause_ad / resume_ad / edit_budget / reprice / adjust_stock / supply_draft / archive_product / campaign_enroll / retry_publish / requery_publish / notify，除 retry_publish / supply_draft / campaign_enroll 外可撤销；与广告策略自动运行（AS-900x）对同一广告活动当日互斥。 · 平台店铺（公共工作台/协作与管理）：`platformShops()` 跨平台店铺档案 240 家 = Ozon 4（Client-Id，Seller 与 Performance 分列）+ Temu 200（TM0001–TM0200）+ TikTok Shop 25（TT0001–TT0025）+ Shopee 11（由 `stores` 实时派生，授权状态走 `db.disabled`，主体用 `SHOP_OWNER_ALIAS` 映射成公司名）；主体为 `SHOP_OWNERS` 9 家公司（Temu/TikTok 按 `i%9` 均分，每主体 Temu 6 个 + TikTok Shop 3 个商家号）；平台店铺页顶部范围条取 `platformShops()`；KPI 240/218/196/44；新增/编辑/模拟授权写入 `db.shopReg={auth,edit,custom,token,seq:2400}`（仅本机演示态，不进入 `scoped()`）；页面分「店铺档案 | 授权管理」两视图，授权管理有搜索（data-authq）/ 授权状态 / 只看需处理 / 平台 Tab 筛选；新增店铺选 Shopee 走 3 步授权接入（`shopeeNewAuth`，回调后勾选可接入店铺写入 custom），Temu / TikTok 手工建档；`shopAuthView()` 按平台建模（Shopee 按 merchant 分组 + 3 步 OAuth 授权弹窗 `shopeeAuthModal`，TikTok / Temu 均为店铺级授权行表 `platAuthTable`：令牌到期，TikTok 另有授权范围、Temu 另有经营模式全托管 / 半托管，单店授权 / 撤销互不影响）；新增 Shopee 店铺的接入向导第 1 步只生成授权链接、不在 Tengo 选主账号（卖家登录账号在模拟 Shopee 页 `#shopeeLoginAcct` 里选，回调结果为准）；Shopee 授权流程口径：授权链接 `openplatform.shopee.cn/auth?partner_id&auth_type=seller&redirect_uri&response_type=code&state` → 卖家确认回跳 code（一次性 10 分钟）→ `POST /api/v2/auth/token/get` 换 access_token（4h）+ refresh_token（30 天一次性，merchant 与 shop 令牌分开刷新）

后续平台快照（第 76 轮，各自独立存储键，互不影响 Shopee / Ozon 数据）：TikTok Shop（`tengo.tiktok.v1`，USD，4 店 = 3 已授权 + 1 待授权，8 个一级模块 27 页）· TEMU（`tengo.temu.v1`，CNY，4 店含 1 待授权，全托管 ×3 / 半托管 ×1，6 个模块 19 页）· SHEIN（`tengo.shein.v1`，CNY，4 店，7 个模块 19 页）· 美客多（`tengo.mercado.v1`，MXN，4 店，7 个模块 21 页，含卖家信誉与客户运营）。四平台均由 `platform.js` 描述符声明菜单树，页面由共享组件层 `js/shared/platform-kit.js` 渲染与分派（动作 `data-act="pf*"`），接口文档条目各自在 `js/platforms/<key>/api-docs.js`。

商品管理数据口径（第 6 轮）：模板 7 份 = 商品模板 3（`TPL1` 引用物流 `TPL4` + 定价 `TPL6`；`TPL2` 引用 `TPL5` + `TPL7` + 平台尺码表 `SC1002`；`TPL3` 含颜色规格 + `TPL4` + `TPL6`，`schema:2`）+ 物流 2 + 定价 2，商品模板只存引用槽（`logisticsTplId` / `pricingTplId` / `sizeChartRef`）不存副本；店铺商品库存统一 `locStocks:{仓:数量}` + `shopeeStock`（无 `sellerStock`，`stock = ΣlocStocks + shopeeStock`）；草稿 / 模板 SKU 行含 `cost` 采购成本（CNY）；发布任务 22 条含 `operator` 发布人、`attempt` 提交次数、`errorCode` 错误码（`failReason` 只存用户看得懂的原因，错误码仅存 `errorCode`，不进原因文案；`PT1012` 为第 1 步创建全球商品失败的样本，`PT1006`/`PT1010` 为第 2 步失败且 `global_item_id` 已保留的样本）。

目录结构与文件分工（**全量登记，新增文件必须同步登记到本表、README §2.1 与 index.html，不得出现未登记文件**）：

```
Tengo-Demo/
├── index.html                入口 + 样式/脚本引用（?v=YYYYMMDD-N 版本号）
├── README.md / CHANGELOG.md / AGENTS.md / CLAUDE.md / Lucide-LICENSE.txt
├── css/
│   ├── style.css             全局样式与组件
│   ├── studio.css            内容运营
│   ├── orders.css            订单管理
│   ├── affiliate.css         联盟营销
│   ├── ozon.css              Ozon 平台小组件（标签 / 进度条 / 提示条 / 柱图）
│   └── platform.css          后续 live 平台共享样式（pkTag / pkBar / pkStats / pkChart / pkCal 等）
└── js/
    ├── core/                 全站基础设施（与平台无关）
    │   ├── icons.js          Lucide 线性图标
    │   ├── navigation.js     菜单/平台定义/路由表 routes（157 条 = Shopee 34 + 公共 8 + Ozon 29 + TikTok Shop 27 + TEMU 19 + SHEIN 19 + 美客多 21）
    │   ├── app.js            路由 render、侧栏、事件、弹窗 modal、角色权限拦截
    │   └── api-docs.js       接口文档注册表 API_DOCS={} + 每页 API 按钮/弹窗 + 占位平台通用说明
    ├── shared/               跨平台公共能力
    │   ├── platform-kit.js   后续平台共享组件层：pk* 列表 / 分页 / 卡片 / KPI / 图表 / 范围选择，pkLoad/pkSave 本地持久化，PLAT_DO 动作表 + platAct 分派（data-act="pf*"），PLAT_RO_ACTS 只读动作（app.js 加载时并入 RO_ACTS）
    │   ├── workspace.js      公共工作台（选品市场/全球概览/选品商城/素材/平台店铺/工作空间/模型接入）+ 非 live 平台占位页 outline() + content() 分派：ozon → ozonPage()，描述符平台（window.TENGO_PLAT）→ pkPage()
    │   └── api-docs-public.js  公共页面接口文档条目（Object.assign 注册到 API_DOCS）
    └── platforms/
        └── shopee/           Shopee 平台（已上线）
            ├── data.js       Shopee 种子数据、db、scoped()、dayData()/adShopDay()、旧缓存兼容、save()
            ├── dashboard.js / operations.js   经营看板 / 经营分析诊断待办
            ├── business.js                    商品：采集箱/在线商品/发布记录/模板管理 + 发布链路
            ├── marketing.js / ads.js          活动营销 / 广告投放
            ├── studio.js / studio-art.js      内容运营 / 内容素材
            ├── affiliate.js / finance.js      联盟营销 / 财务管理
            ├── orders.js / order-desk.js      订单 / 订单总览与操作
            ├── automation.js                  AI 自动化：规则引擎/执行记录/待人工确认/动作库
            └── api-docs.js                   Shopee 页面接口文档条目（Object.assign 注册到 API_DOCS）
        └── ozon/                 Ozon 平台（已上线，live；路由 id 前缀 ozon/，localStorage tengo.ozon.v1）
            ├── data.js       Ozon 种子与派生：12 张结算单（payouts，4 账期 × 3 店：等待付款 3 / 待核对 2 / 有差异 2 / 已匹配 5，带期初未结 / 本期应计 / 调整项，2026-12A 应计由 ozDaily() 派生 `ozFinNormalize`）、7 笔银行回单（receipts）、账户余额快照 `ozBalanceSeed`（待结算 + 可提现 = 店铺 balance）、7 条提现流水 `ozWithdrawSeed`（`ozDb.withdraws`）、10 笔平台应计差异样本 `ozAccrualDiffSeed`、`ozDb.finRecon` 对账核销记录、6 个导出模板（reports）、商品卡 `cost`（CNY，采购成本，旧缓存按 offer_id 稳定派生）、4 店（3 已授权 + 1 待授权，一店一 Client-Id）、61 商品卡（已上架 27 / 审核中 29 / 被拒 3 / 草稿 1 / 归档 1）、124 条采集箱草稿（第 96 轮 39 条 + 第 107 轮 47 条：编辑中 24 / 待发布 24 / 发布中 18 / 部分成功 18 / 发布失败 24 / 已发布 16，每个状态页签均可翻页）、94 条发布任务（处理中 12 / 成功 31 / 部分成功 18 / 失败 27 / 待核实 6，seq.task=7240；`ozSkuDraftSeed` 11 条多规格样本同源生成草稿 + 任务 + 成功变体商品卡）、22 个本地模板（商品 9 / 尺码表 4 TP-401~404 / 物流 5 / 定价 4）（`ozTplSeed`：商品 TP-101~108 含停用 TP-107 / 物流 TP-201~205 / 定价 TP-301~304）、21 个平台活动（ACT-6901~6921：第 107 轮 `ozExpandDemo()` 扩至 20 个常规活动 进行中 9 / 即将开始 5 / 已结束 7 + ACT-6921 平台「促销码」机制 `mech:'促销码'` + `pcode{code:'OZONWINTER',discount:.15,threshold:2000,once:true,used:428,limit:1000}`，members 76 / autoAdd 30，覆盖 3 店）+ 30 个我的促销（SP-5001~5038，seq.promo=5045，进行中 14 / 待开始 4 / 已暂停 5 / 已结束 4 / 已归档 3，5 机制，含 10 张促销码）+ 16 条折扣申请（DT-8001~8016：待处理 7 / 已同意 3 / 已拒绝 3 / 已过期 3）+ 12 条批量策略（MS-4001~4012，运行中 7 / 已暂停 3 / 已完成 2，带 activityId / promoId，seq.strategy=4030）、6 条广告策略（AS-9001~9006，含 ROAS / ДРР / 花费三类条件与预算 / 点击目标 / 暂停三类动作，`auto` / `lastAuto` 执行方式：9001/9002/9004 自动且今日已检查，9002 带一条 trigger:'自动' 的运行记录，9005 手动留作自动运行演示，旧缓存 `ozAdNormalize` 给缺 `auto` 的策略补 `auto=运行中`、`lastAuto='2026-12-16'`，seq.adst=9005）（含 tier[] 规格维度 + skus[] 变体，旧缓存 skuName + skus[].spec 自动反推规格；来源 公共采集 22 / 手工新建 53 / 手工演示 2；9 类目各 ≥3 + 未选类目 1；`pubState` 与发布任务对应，旧字段 importState/importId 经 `ozMigrateLegacy()` 映射；seq.draft=1075）、43 货件（第 124 轮扩池 22 条）、16 退货（第 124 轮扩池 9 条）、5 仓库、5 FBO 供货单、5 平台活动 + 4 卖家促销、23 广告活动（3 家 Performance 授权店 = 蓝鲸旗舰 · 蓝鲸家居（哈萨克斯坦）· 木棉优选，20 条 CPC + 3 条 CPO；运行中 15 / 已暂停 4 / 已结束 4，需关注 9，含 14 天花费；第 108 轮补齐搜索和推荐 / 低回报 / 无成交 / 商品不可售 / 周预算用尽 / 已结束样本，第 114 轮蓝鲸家居接入 Performance 并补 PC-8818~8823）、评价/问答/聊天、结算与报表；ozDaily()/ozKpis()/ozProductGmv()/ozScoped()/ozonShops()
            ├── ui.js         Ozon 公共组件与分派：ozonPage() 页面分派、ozonAct() 读写动作、ozBadge()/ozPager()/ozDo()、OZON_RO_ACTS
            ├── dashboard.js  经营概览（第 126 轮重做 + 第 129 轮细化 + 第 132 轮留白巡检：单店隐藏走势卡 / 告警卡补巡检通过绿行 / 排行集中度脚注 / 诊断每组前 2）：经营总览（BI 主看板：结论条 / 4 主 KPI / 4 组 16 小卡 / 主趋势柱线 / 店铺矩阵 / 全店小倍数图（柱 + 7 日均线）/ 国家摘要 + 漏斗 / 费用 + 每日订单 / 商品排行 + 值得关注，范围跟随顶部 主体·市场·店铺）/ 经营分析（利润瀑布 + 公式链 / 增量拆解到二级类目 / 多店多折线 / 多店对比 9 指标 / 类目环 + 周度柱线 / 二级类目 × 店铺矩阵 / 国家对比 / 周度对比）/ 商品分析（静态 KPI + 洞察条 / 类目环 / 价格指数双条 / 帕累托 / 店铺 × 类目矩阵 / 商品体检 TOP5 / 9 列明细表）/ 流量分析（静态 KPI + 洞察条 / 趋势 / 漏斗 + 各店搜索流量表 / 曝光 TOP10 + 搜索词诊断 / 明细表）；旧路由「经营看板」经 legacyRoutes 映射到经营总览
            ├── products.js   商品管理：采集箱（认领 / 编辑弹窗左右分栏（左：发布目标·预检·模板·发布任务·流转；右：基本信息与类目（Shopee 同款两级级联面板 catBox/catPanel）·类目属性（跟随类目，按类型渲染下拉/布尔/数值）·商品规格与 SKU（规格维度 tier[]：规格名 + 规格值 chips，最多 2 个 → 自动生成 SKU 组合表 规格值/offer_id/价格/库存/条码，单规格则隐藏）·媒体（本地上传图片 canvas 压缩 dataURL）·价格·物流库存·商品详情（desc + 预览））/ 预检（含属性字典校验）/ 发布（`ozPubSubmit` 每草稿一条发布任务）/ 批量发布·改价·改库存·导出·删除；Shopee 同骨架无 KPI 卡）/ 在线商品（Ozon 商品卡：商品资料 / 价格 / 库存三视图，商品资料可编辑名称·品牌·级联面板换类目与属性·SKU 展示·描述·价格·分仓库存后重进审核；价格含建议价与调价记录，库存 FBO 只读 / 卖家仓可改；商品详情弹窗 `ozProductModal` 同左右分栏骨架，左侧概况 / 价格 / 库存 / 调价记录，右侧主图·基础信息·类目属性·SKU·商品详情·物流与包装（体积重 / 计费重）；商品卡种子经 `ozProductFull()` 补 brand / attrs / desc / weight / dim / skus；商品卡操作用组合键 `ozPk/ozP`（店铺|offer_id），资料视图可排序 / 批量提交审核·归档 / 行内操作对「已上架 / 审核中且含卖家仓（FBS / rFBS）」直接给「改库存」（已上架 = 编辑 / 改价 / 改库存 / ⋯，操作列 238px）/ 行内「更多」`ozProductMoreModal`（改价·改库存（常显，只有 FBO / FBP 只读仓时置灰并写明原因）·审核结果·提交审核·归档·恢复上架 `ozUnarchive`），三视图共用 `state.ozPick`；建议价不低于最低价（`ozSuggestFloored`），改价校验划线价 ≥ 售价，改库存默认卖家仓并随仓位联动；库存零库存 / 可售口径仅统计已上架；`ozPage` 每页条数 10/20/50）；发布记录 / 模板管理分派到 publish.js / templates.js）
            ├── publish.js   商品管理 · 发布记录：五状态（处理中 / 成功 / 部分成功 / 失败 / 待核实）列表与逐 SKU 结果（仅确认失败可重发，未知先查询，成功卡片锁定）（页签 + 近 7 天发布量折线 + 搜索 / 店铺 / 提交人 / 时间筛选 + 批量条 + 分页 10）、任务详情弹窗（三步 /v3/product/import → /v1/product/import/info → /v3/product/info/list + 失败原因与修复指引 + 请求参数快照 + error_code）、查询结果 `ozTaskQuery` / 重新发布 `ozTaskRetry`（仅失败且草稿预检通过）/ 批量重发·批量重查·批量导出 CSV；`ozPubSubmit()` / `ozPubSettle()` / `ozPubKick()` 本地模拟异步结算并回写草稿 pubState 与商品卡
            ├── templates.js  商品管理 · 模板管理（本地模板，第 99 轮）：四页签 商品 / 尺码表 / 物流 / 定价（TP-1xx / 4xx / 2xx / 3xx），搜索 / 状态筛选 / 批量启停·复制·删除 / 分页；商品模板只存 logisticsTplId / pricingTplId / sizeChartTplId 引用槽；商品模板编辑器与采集箱编辑同骨架 ozEd（ozEdDlg 左右分栏：左 模板信息·适用店铺·引用模板·保存校验；右 8 块 基本信息与类目（两级级联 ozCatPickerHtml）·类目属性·规格 SKU（复用 ozTierEditorHtml / ozSkuComboGen，pre=ozTf）·主图·价格·物流库存（引用物流只读解析）·尺码表·详情）；按模板创建商品 ozTplCreateModal / ozTplCreateDo（多店铺每店 1 份采集箱草稿，展开物流 / 定价 / 尺码表引用，货号前缀生成店内不重复 offer_id）；采集箱「存为模板」ozDSaveTplModal / ozDSaveTplDo；尺码表模板编辑器 ozScOpen / ozScModal / ozScSave（适用类目 × 店铺 · 维度列 ≤8 · 尺码行 ≤60 行）；物流 / 定价编辑器 ozTplEditModal（第 100 轮 ozEdDlg 左右分栏：物流含体积重·计费重实时 + 发货仓单选卡，定价含费率合计 / 三档实时试算 / 单位联动；保存校验实时 ozTplCheckBox / ozTplCheckRefresh）+ 定价公式 ozPricingFormula / 试算 ozTplCalcModal（快捷成本档 ozCalcQuick）；尺码表类目下拉限定 OZ_SIZECHART_CATS、列数超限恢复原值、ozScChecks 6 项实时校验且保存校验数值完整；商品模板支持 ozTfCatClear 清空类目、侧栏校验实时；创建商品 ozTplCreateModal 为 ozEdDlg 左右分栏 + ozTplPlan 同口径每店预览（offer_id / 售价 / 仓库 / 尺码表）+ 全选 / 清空 + 实时校验；存为模板 ozDSaveTplModal 分栏 + 待保存内容预览 + 实时校验；⋯ 更多弹窗 ozTplMoreModal + 二次确认 ozTplToggleAsk / ozTplDelAsk / ozTplBatchOffAsk / ozTplBatchDelAsk（复制即时并提示新编号）；被引用模板删除保护；无「套用」链路
            ├── orders.js     订单与履约：履约总览（BI 看板：订单 / 履约 / 售后 三组 12 格 KPI → 7 天趋势 + 漏斗 → 智能摘要 → 优先处理队列 P0/P1/P2 → 模式分布 → 店铺订单与履约表现，KPI 与「去处理」按筛选直达）/ 货件列表（店铺 chips + 标记筛选 + 勾选导出 CSV + 分页 10/20/50）/ 发货交接（店铺 chips + 按「店铺 × 下一步动作」批量执行，逐件项自动跳过并列出；交件队列与交接与物流记录两表各自分页 `ozFulPage` / `ozFulPager`）/ 退货管理（店铺 chips + 仅 rFBS 待决策批量接受 / 拒绝）；批量动作只读角色隐藏（state.ozOrdPick / ozRetPick）
            ├── supplies.js   仓储与供货（第 115 轮按真实 Ozon 口径重做）：仓库与配送（`ozDb.warehouses` 6 仓，FBO 平台仓只读 + FBS / rFBS 卖家仓可新建·编辑·改截单·归档，FBP 合作仓只读；配送方式多选池 `ozDlvPool()` / `ozWarehouseForm()`；在仓 SKU/件数由 `ozWhStock()` 派生，FBO 单仓按 `ozFboWhOf()` 哈希拆分）+ FBO / FBP 供货单（`ozDb.supplies` 6 条，六状态 草稿 / 待预约时间窗 / 已预约 / 运输中 / 已交接 / 已取消，`lines:[{offerId,qty}]` + `cargo` + `timeslot` + `driver` + `cancelledAt`；`ozSupApi(kind,step)` 按 FBO / FBP 给接口名；`ozTimeslots(wh)` 按仓错开时间窗；`ozSupCargos()` 按货位数装箱；旧缓存经 `ozMigrateOps()` 把 share 拆成 lines 并补齐 `address` / 去 `limit`/`stockSku`、`seq.wh`）+ 补货计划（`ozRestockRows(shops,days)` 派生 已上架商品 × 渠道组 行：渠道库存 + 在途 `ozInTransitOf()`，日均按历史价格与成交额估算并分配渠道份额（双渠道平台仓 60%、卖家仓 40%），现货覆盖不含在途，可售天数 / 状态 已断货·紧急·预警·正常·滞销 / 建议补货量 `⌈日均 ×（lead+safe）− 库存 − 在途⌉`，`ozDb.restockCfg{lead,safe}` 默认 7/7）；三页包 `.ozSupWrap` + 单行紧凑 `ozOlBar`（左 `ozChip` 状态 / 渠道，右 店铺下拉 `ozSupShopSel()` + 排序 / 天数 + 搜索，1200 窗口下不换行；范围单店时隐藏店铺筛选；`state.ozWhShop` / `ozSupShop` / `ozRplShop`）
            ├── marketing.js  营销活动（第 86 轮 UI 重设计：删 KPI 卡、三页统一 dxHead + dxPills / ozOlBar + ozOlCard + 「⋯」更多；第 92 轮对齐 Shopee 把批量策略并入平台活动；第 109 轮三页 UI 2.0 整套对齐 Shopee 营销页：信息条 ozM2Info + 带占比统计卡 ozM2Stats + 统一筛选条 ozM2Toolbar（筛选标签 / 选中高亮下拉 / 搜索 / 清空 / 数据范围 / 显示条数）+ 我的促销与促销码单列卡 ozM2Card（商品行促销价红字 + 划线原价 + –XX%，券票 ozM2Ticket）+ 平台活动三列卡 ozM2CampGrid（含平台促销码票面）+ 分页 ozM2Pager；促销码页不再用表格，聚合卖家码与平台 ACT-6921 平台码（平台码只读，仅 查看活动 / ⋯）；第 110 轮新增「营销总览」页（`ozMktOverview` + `ozMv*` 样式：3 组 × 4 格分组 KPI / 全部店铺营销表现 BI 表（占比条 + 合计行 + 促销买家 / 待开始 / 自动加入维度 + 超 5 店每页 5 家分页 + 看促销下钻单店）/ 14 天节奏 / 待办提醒 / 成交 TOP5 / 机制分布 / 快捷新建），菜单 4 页 = 营销总览 平台活动 我的促销 促销码；促销码页移除「新建促销码」按钮，5 种机制（含促销码）创建统一走「我的促销 → 新建促销」（概览快捷新建 `ozPromoNewMech` 预选机制）；`ozMkGo` / `ozMvPage` / `ozMvShop` / `ozMvShopAll` 进只读白名单）：平台活动（5 tab：活动 / 已加入商品 / 自动加入 / 折扣申请 / 批量策略，报名 / 退出 / 自动加入 / 折扣申请）/ 我的促销（5 机制 + 3 步向导 + 改码加码）/ 促销码；批量策略（Tengo 自研，指定促销 + 实时试算 + 批量报名）为平台活动页内 tab
            ├── automation.js AI 自动化（第 130 轮重做，第 131 轮补动作参数与新动作，第 134 轮界面按经营概览 BI 视觉重做：Ozon 蓝主色 / hero KPI / 表格化执行中心与待确认）：6 页签（概览 SVG BI / 规则 4 步向导 / 执行中心 / 待人工确认 / 提醒中心 / 动作库与边界 49 行）；19 类触发源 + 13 个引擎动作任意排列组合（ozAutoEval 产出命中对象与 ctx → ozAutoCompose 按动作链逐个 ozAutoActPlan，不匹配护栏跳过）；种子 20 条 AR-1001~AR-1020，动作含 resume_ad / archive_product / approve_discount 同意折扣申请 / accept_return 接受退货（均可撤销）；OZ_AUTO_PARAM 参数注册表（edit_budget.pct / reprice.pct / adjust_stock.factor / campaign_enroll.maxStock）向导动作链内联编辑、规则存 rule.params（只存非默认值）、ozAutoNormRule 清洗；ozDb.automation={rules,runs,notices,seq} 懒初始化 + 旧缓存清洗补齐；ozAutoTick 每日巡检、ozAutoNow 记录时间落演示日
            ├── ads.js        广告投放（三 Tab：广告总览 | 广告活动 23 | 广告策略 6，默认进「总览」；总览 `ozAdBoard` = 8 张 KPI 卡（花费 / 成交额 / ROAS / ДРР / 曝光·点击 / 活动数 / 在投周预算 / 需关注；强调色色条 + 图标徽标 + 环比胶囊 + 预算进度条，区块标题带 `.ozAdH` 图标）+ 趋势(2fr) 与每日 ROAS(1fr) 同行 + 花费结构（160px 环形 + 紧凑结构条 `ozAdMixRow`）与最近策略执行（`ozAdFeedRow` 列表）同行 + 按店铺（3 店 + 合计行，9 列，每页 2 家分页）+ 需关注活动（7 列含店铺，每页 5 个分页）；表格统一 `ozAdOvTbl` 数值列右对齐 + 等宽数字，`ozAdOvTbl--risk/--shop` 分列对齐，不溢出；活动页带店铺下拉筛选 `state.ozAdShop`，策略卡片 / 试算带 `ozAsShops` 覆盖店铺分布；活动 23 条 = 20 CPC + 3 CPO：运行中 11 / 已暂停 3 / 已结束 3，需关注 7 类样本全覆盖；CPC 多商品周预算，未结束 CPC 含 started 起始日，CPO 只读，7 / 14 天趋势、广告页操作记录最多 20 条；新建 / 调整弹窗三列栅格对齐 + 选品区整行吸附 + 分点提示）+ 广告策略（6 条 AS-9001~9006，手动试算 + 自动运行两种执行方式：`auto` / `lastAuto`，`ozASDay='2026-12-16'` 每个演示日管理员确认执行今日自动策略后由 `ozAsAuto()` 检查并执行一次、幂等，运行记录带「触发」列（手动 / 自动）；AS-9001/9002/9004 种子为自动，AS-9005 留手动便于演示「自动运行」按钮；Tengo 最低花费与 14 天指标试算、规则编辑、二次确认、最近 6 轮记录；表单三列栅格 + 条件中文语义 + 切指标重置阈值 / 步长 + 实时校验与命中试算 + 执行方式下拉）
            ├── finance.js    财务对账五页（第 110 轮）：财务概览（4 项 KPI、回款与应计双组告警、费用构成下钻、各店收支、内部一致性校验）/ 应计明细（按店铺日汇总 / 按收支分类 / 按类型聚合，OZ_FIN_TYPES = 销售收入 + 退款本金 + 六类费用）/ 结算与提现（结算单 / 余额与提现 / 报表中心，管理员登记与更正回单）/ 对账中心（平台应计 vs 账面日表、结算单 vs 本期应计、单笔 / 批量核销与撤销，仅管理员）/ 利润分析（店铺利润 / 商品利润 / 费用结构，预估利润 = 应计净额 − 广告花费 − 采购成本，调整后利润 = 预估利润 + 已核销差异）+ CSV 导出（6 类 + 当前筛选）；应计净额口径 `ozNetOf(r)` = 成交额 − 退款本金 − 六类费用（含收单手续费 acquiring、退款本金 refund，与经营看板同源）
            ├── service.js    客户运营：评价管理 / 买家问答 / 买家聊天
            └── api-docs.js   Ozon 页面接口文档条目（30 条 = 29 页 + 广告策略页内页签，Seller API + Performance API 口径；含第 115 轮「补货计划」、第 126 轮「经营总览」「经营分析」）
        ├── tiktok/           TikTok Shop（live，内容电商型，localStorage tengo.tiktok.v1，USD）
        │   ├── platform.js   描述符 window.TENGO_PLAT.tiktok（nav 8 个一级模块 27 页 / shops() / page() / detail()）
        │   ├── data.js       种子与派生：4 店（3 已授权 + 1 待授权，店铺级授权），商品 / 订单 / 短视频 / 直播 / 内容日历 / 素材 / 达人 / 邀约 / 样品 / 佣金计划 / 活动 / 促销 / 优惠券 / 推广计划 / 结算 / 对账；ttShops() / ttScoped() / ttBoard()
        │   ├── pages.js      ttPage 页面分派 + PLAT_DO.tiktok 写动作（采集箱 / 内容 / 达人 / 营销 / 广告 / 订单 / 财务）
        │   └── api-docs.js   27 页接口文档条目（TikTok Shop Partner API，接口名标「接入开发前按官方文档核对」）
        ├── temu/             TEMU（live，托管供货型，tengo.temu.v1，CNY；无广告 / 联盟 / 内容）
        │   ├── platform.js   描述符 window.TENGO_PLAT.temu（nav 6 个一级模块 19 页）
        │   ├── data.js       4 店（全托管 ×3 + 半托管 ×1，含 1 待授权），选品提报 / 报价单 / 核价结果 / 活动报名 / 上架商品 / 发布记录 / 模板 / 备货单 / 库存 / 仓库 / 订单 / 退货 / 结算单 / 明细 / 对账；tmShops() / tmScoped() / tmBoard()
        │   ├── pages.js      tmPage 页面分派 + PLAT_DO.temu
        │   └── api-docs.js   19 页接口文档条目（TEMU 开放平台）
        ├── shein/            SHEIN（live，托管供货型，tengo.shein.v1，CNY；无广告 / 联盟 / 内容）
        │   ├── platform.js   描述符 window.TENGO_PLAT.shein（nav 7 个一级模块 19 页）
        │   ├── data.js       4 店，供款提报 / 选款结果 / 上新计划 / 在线商品 / 发布记录 / 模板 / 备货单 / 库存 / 仓库 / 活动报名 / 调价 / 订单 / 退货 / 结算 / 明细 / 对账；shShops() / shScoped() / shBoard()
        │   ├── pages.js      shPage 页面分派 + PLAT_DO.shein
        │   └── api-docs.js   19 页接口文档条目（SHEIN 开放平台）
        └── mercado/          美客多（live，多店运营型，tengo.mercado.v1，MXN）
            ├── platform.js   描述符 window.TENGO_PLAT.mercado（nav 7 个一级模块 21 页，含卖家信誉 / 客户运营）
            ├── data.js       4 店（含卖家信誉 rep），商品 / 订单 / 草稿 / 任务 / 模板 / 活动 / 促销 / 优惠券 / 广告 / 问答 / 评价 / 会话 / 退货 / 结算 / 对账；mlShops() / mlScoped() / mlBoard()
            ├── pages.js      mlPage 页面分派 + PLAT_DO.mercado
            └── api-docs.js   21 页接口文档条目（Mercado Libre API）
```

- 新增平台按 `js/platforms/<平台>/` 建同构目录（`platform.js` 描述符 + `data.js` + `pages.js` + `api-docs.js`），公共能力放 `js/shared/`，基础设施放 `js/core/`，不要往根目录平铺；**平台模块树按经营模式各自设计**（多店运营型 Shopee / Ozon / TikTok Shop / 美客多；托管供货型 TEMU / SHEIN），复用只在共享组件层（platform-kit）与公共设施，菜单 / 页面 / 字段 / 接口口径 / 状态枚举各写各的。Ozon 沿用 `ozonNav` + `ozPage` 原接入方式不动；TikTok Shop / TEMU / SHEIN / 美客多在各自 `platform.js` 注册 `window.TENGO_PLAT.<key>` 描述符（`nav` / `shops()` / `page()` / `detail()` / `apiName`），`navigation.js` 据此生成平台 `nav` 与 `<key>/...` 路由，`app.js` 用描述符 `shops()` 做范围池、`pf*` 动作走 `platAct`，`workspace.js` 分派到 `pkPage(key,r)`。**Shopee 文件（`js/platforms/shopee/*`）与 `tengo.shopee.v17` 存储键不改动**。）；
- 店铺是数据不是文件：多店铺只改种子 / `scoped()`，不得按店铺拆文件；平台间隔离靠目录与 `platforms` 注册表。

## 1. 工作区必须干净整洁

1. **项目目录只放源码与文档**：根目录仅 `index.html`、`README.md`、`CHANGELOG.md`、`Lucide-LICENSE.txt`、`AGENTS.md`、`CLAUDE.md`、`.gitignore`；源码只放在上表约定的 `css/`、`js/core/`、`js/shared/`、`js/platforms/<平台>/` 四类目录中，根目录不再平铺 `.js` / `.css`。除这些目录与文档外不应出现任何新文件或子目录（禁止新建 `temp/`、`test/`、`qa/`、`backup/` 等）。
2. **一切临时文件放 `/tmp`**：探针 HTML、回归脚本、项目副本、Chrome profile 统一放 `/tmp/tengo-review/`（或 `/tmp/tengo-*`），任务收尾必须 `rm -rf` 删除，不留在项目内，也不留在用户目录。
3. **禁止在项目里遗留**：`qa/` 目录、测试/探针脚本、审计报告、截图（`*.png/jpg`）、日志、备份（`*.bak`、`*~`、`copy`）、导出 CSV、`node_modules`、`.DS_Store`、spike/临时草稿。验证用的页面一定是 `/tmp` 里的副本，不是项目本身。
4. 改文件用精准替换（Edit），不要在项目里反复生成整份副本。
5. 不删除、不移动用户自己的文件；`git status` 里未跟踪的业务源码模块（`ads.js` 等）是正式源码，不是垃圾。
6. **收尾自检**：`ls -la` + `git status --short` 确认没有多余文件、没有临时目录残留，再回复用户。

## 2. 代码干净、可维护、符合开发规范

1. **技术形态**：纯原生 ES 全局脚本，按 `index.html` 顺序加载；无 `import/export`、无框架、无构建步骤（`type="module"` 在 file:// 下会 CORS 失败，禁止使用）。新增文件必须：① 按上文目录职责归位（平台功能 → `js/platforms/<平台>/`；跨平台通用 → `js/shared/`；基础设施 → `js/core/`；样式 → `css/`）；② 加到 `index.html`（样式在 head、脚本按依赖顺序，接口文档条目在 `js/core/api-docs.js` 之后、`js/core/app.js` 之前）；③ 在 README §2.1 与 AGENTS 目录结构表登记。
2. **版本号必 bump**：改动任何 css/js 后，`index.html` 里该文件的 `?v=YYYYMMDD-N` 必须递增（只 bump 改动的文件），防止浏览器缓存旧脚本。
3. **每次修改都要自检**：`node --check <改动的 js>`；用无头 Chrome 对 `/tmp` 副本跑回归探针（见第 3.6 条），通过后再算完成。
4. **复用现有设施，不另起炉灶**：`esc()`（所有拼进 HTML 的数据必须转义）、`fmtCur` / `money` / `pct` / `date` / `number`、`$()`、`notify()`、`modal()`、`save()`、`log()`、`link()` / `btn()` / `opButton()` / `adBtn()` 等；按钮、卡片、表格、筛选条沿用现有 class 与组件函数。
5. **命名与风格跟随邻代码**：camelCase 函数、UPPER_SNAKE 常量、数据字段用短名（`shopIdx`、`itemId`、`status`）；函数短小、单一职责，不复制粘贴出第二份同样的逻辑。
6. **不留脏东西**：不提交调试 `console.log`、注释掉的死代码、未使用的变量/函数、`TODO` 占位；注释只写"为什么"，不复述代码。
7. **数据只有一份来源**：派生数据一律由同源函数计算（`dayData()`、`report()`、`adDailyAgg()` / `adShopDay()`、`shopPipeline()`、`eligibleTargets()`、`draftErrors()`、`diagnostics()` 等），不硬编码另一套数字；金额保留 2 位小数并做 0 分母保护，空值显示 `—`，不出现 `NaN` / `undefined` / `Infinity`。
8. **角色权限必须同步**：新增任何按钮/操作，都要确认在 `js/core/app.js` 的角色拦截规则里归属正确（只读白名单 `RO_ACTS` / `RO_OPS` / `RO_AMS`，写操作关键词 `MUT_TEXT`；运营禁用项 `OPS_MUT` / `OPS_MUT_TXT` 及授权、`wsReset` 等）；若影响权限矩阵 `ROLE_MATRIX` 一起更新。
9. **旧缓存兼容**：改动种子数据或数据结构，必须在 `js/platforms/shopee/data.js` 的旧缓存兼容块里按 id 去重合并 / 补字段 / 抬高序号（避免新建撞号），保证老的 `tengo.shopee.v17` 不清缓存也正常；只有破坏性结构变更才允许 bump 存储键。
10. **文档同步**：每轮改动在 `CHANGELOG.md` 追加「第 N 轮（YYYY-MM-DD）」小节，写清改了什么、关键数值、回归结果；`README.md` 是开发文档（架构 / 模块 × API / 商品主流程），若本轮改动了接口、流程、数据模型、模块文件或口径，必须同步更新对应章节与流程图，功能描述若失效（如旧口径"6 家店铺""`shop_id_list`"）一起修正。

## 3. 场景与问题考虑要全面（Shopee API + 自研功能）

1. **API 口径以 Shopee Open Platform 官方为准**，字段、接口名、层级、限制不猜不编；不确定就写明"待核对"，不要写进 Demo 当事实。
   - **merchant 级 ≠ shop 级**：`global_product.*`（`add_global_item`、`create_publish_task`、`get_publish_task_result`、`get_publishable_shop`、`get_published_list`）是 merchant 级；`product.*`（`add_item` / `update_item` / `update_stock` 等）是 shop 级。
   - `create_publish_task` 是**单店一次**：请求 `global_item_id` + `shop_id` + `shop_region`，返回 `publish_task_id`，再 `get_publish_task_result` 轮询到各店 `item_id`。多店勾选是 Tengo 一键发起、后端按店拆子任务；**不是**接口参数 `shop_id_list`。
   - 同站点限 1 家店铺（除非另建一份全球商品）；`get_publishable_shop` 不返回 SIP 附属店，SIP 主店发布成功后平台自动同步附属店。
   - 营销（shop 级 Open API）、广告 `v2.ads.*`、联盟 AMS、财务（`get_escrow_detail` / `get_payout_detail` / `get_wallet_transaction_list`）等按各自官方文档口径建模；只在卖家中心有、Open API 未开放的入口要明确标注。
2. **店铺形态一个都不能漏**：已升级 CNSC（global 链路，merchant + shop 双令牌）· 未升级 CNSC（product 链路）· SIP 主店 / 附属店（`sip`、`sipMain`）· 本土店 · 3PF 与 PFF-3PF（`fulfill: 'Pure - 3PF Shop'` / `'PFF - 3PF Shop'`，库存分卖家库存 + 本地仓）· 待授权（`db.disabled`，不进入 `scoped()` 数据范围，不可发、不可投、不可报名，只在公共/平台店铺显示授权入口）。顶部「主体 / 市场 / 店铺」范围切换后每个页面都要给出合理结果。
3. **异步与失败要分清**：成功 / 失败 / 超时 / 待核实（RESULT_UNKNOWN）是四种状态；超时先"重新查询结果"，确认失败才"重新发布"，不重跑已成功的店；发布/重试都按店拆到「发布任务」与「发布记录」，每店一条记录。
4. **跨模块口径一致**：看板广告花费 = 广告投放模块（同源 `adDailyAgg`）；看板成交 / 订单 / 退款 / 利润与订单中心、财务同源；金额叫「订单结算金额（含待结算）」，不要写成「预计结算总额」。新增数据后要验等式两边严格相等。
5. **样本覆盖要成套**：新增店铺 / 商品 / 活动时，要同时补齐：在售店铺商品、额度、广告账户与广告计划、店铺营销（折扣 / 秒杀 / 优惠券 / 套装 / 加购 / 关注礼 / 精选 / 店铺分类）、平台活动报名、诊断与待办种子、内容运营行、权限与筛选可见性。待授权店保留"未开通 / 禁用"作为对照，不硬塞数据。
6. **每次改动必须回归**（探针在 `/tmp/tengo-review`，结束删除）：
   - 3 个角色（u1 管理员 / u2 运营 / u3 只读）× 全部路由渲染，`#page` innerHTML 不出现 `NaN` / `undefined` / `Infinity`，不抛异常；
   - 管理员逐页点击 `button[data-act]` / `data-op` / `data-studio` / `data-ams` 与弹窗按钮，0 异常（注意避开 `wsResetDo`，会刷新页面）；
   - 关键等式：看板广告花费 = 广告投放模块（14 天合计）；
   - 模拟旧缓存加载（去掉新种子 / 只留 6 店数据）不报错、自动补齐；
   - 新改动的角色拦截口径实测（只读 / 运营被拦，管理员通过）。

## 4. 交付前自检清单

- [ ] `node --check` 所有改动的 JS 通过
- [ ] 无头 Chrome 回归通过（3 角色 × 全路由 0 异常、点击 0 异常、关键等式相等）
- [ ] `index.html` 中改动文件的 `?v=` 已 bump
- [ ] 旧缓存兼容已处理（如果改了数据 / 结构 / 种子）
- [ ] 角色权限拦截已核对（如果新增了操作）
- [ ] `CHANGELOG.md` 已追加本轮记录；若涉及接口 / 流程 / 字段，`README.md` 对应章节与流程图已同步
- [ ] 项目目录 `ls -la` 只有源码与文档，`git status --short` 只有预期改动，`/tmp/tengo-*` 已清理