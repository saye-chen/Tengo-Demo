// Shopee 平台页面的开发接口文档（由 js/core/api-docs.js 的 API_DOCS 注册表收集）。
// 每个路由「功能 → 调用的 Shopee Open API / 自研逻辑」；接口以 Shopee Open Platform 官方口径为准，未开放或本地模拟的明确标注。
// 新增 / 调整 Shopee 功能时只改这里；其他平台各自维护 js/platforms/<平台>/api-docs.js。
Object.assign(API_DOCS, {
  // ================= 经营概览 =================
  '经营概览/经营看板': {
    title: '经营看板',
    auth: '无直接 Open API · 只读汇总',
    note: '指标全部来自本机同源数据：成交 / 订单 / 退款 / 利润由 dayData() / report() 汇总，广告花费取广告模块 adShopDay()，与订单、财务、广告模块口径一致。',
    items: [
      { f: '结论条（spInsight）', apis: [], d: 'report() 汇总出 3 条结论 + 拆解 / 诊断入口，按当前范围与周期自动生成。' },
      { f: 'KPI 主卡 4 + 辅卡 3 组 × 4 格', apis: [], d: 'report() 派生，主卡带环比胶囊、辅卡带分组图标与强调色；点击 data-metric 切换趋势图。' },
      { f: '成交总额趋势大图（近 7 / 14 / 30 天）', apis: [], d: 'dayData() 日序列，柱 = 当日成交额，线 = 上期成交额与支付订单（右轴）；图表复用 ads.js 的 adChart / adHBar / adDonut。' },
      { f: '店铺经营矩阵（10 家 × 8 指标）', apis: [], d: 'report([shop]) 按店拆分；含占比条、健康度（诊断阈值）、合计行与「分析 →」下钻（按店铺筛选并进入经营分析对应主题）。' },
      { f: '各店成交额走势（小倍数图）', apis: [], d: 'dayData() 按店取日序列，点击单店只看该店。' },
      { f: '站点经营摘要（按市场可下钻）', apis: [], d: 'report() 按市场聚合，点市场卡切换顶部市场范围。' },
      { f: '经营漏斗 / 费用构成 / 每日订单与退款', apis: [], d: '漏斗取 report() 的曝光 → 点击 → 访客 → 加购 → 支付订单；费用 = 平台佣金 + 交易手续费 + 服务费（站点费率正向计算）。' },
      { f: '商品成交额排行 / 值得关注 / 店铺与利润率排行 / 商品表现', apis: [], d: 'prodRows()、diagnostics()、report()；告警点击直达诊断、待办、采集箱、商品分析等页面。' },
      { f: '广告花费口径', apis: ['v2.ads.get_all_cpc_ads_daily_performance'], d: '看板侧取 adShopDay()，与广告投放模块 adAgg(adCampaigns(), 14) 同源，需保持等式严格相等。' }
    ],
    local: ['dayData(shop, t) / report(shops) / adShopDay() / prodRows() / diagnostics()：跨模块唯一口径来源；公共组件 spInsight / spStat / spBar / spBizTbl 定义在 dashboard.js。']
  },
  '经营概览/商品分析': {
    title: '商品分析',
    auth: '无直接 Open API · 只读分析',
    note: '按商品维度展示 曝光 → 点击 → 访客 → 加购 → 支付订单 漏斗，并联动诊断、在线商品、广告、平台活动。',
    items: [
      { f: 'KPI 4 卡 + 洞察条', apis: [], d: 'prodRows() 汇总有成交商品数、TOP10 成交额贡献、点击率低与转化偏低 / 曝光不足商品数。' },
      { f: '类目成交额结构（环形图）', apis: [], d: 'prodRows() 按类目聚合；悬停看占比与金额。' },
      { f: '商品成交额帕累托图', apis: [], d: 'TOP10 商品成交额柱 + 累计占比线（右轴）；纯 SVG 本地绘制（spPareto）。' },
      { f: '店铺 × 类目成交额矩阵', apis: [], d: 'prodRows() 按店铺 × 类目聚合，占比条 = 占该店成交额；标注主力类目；合计行。' },
      { f: '商品体检 TOP5', apis: [], d: 'prodIssues()（PROD_RULES：点击率低 <1.5% / 转化偏低 <2.5% / 曝光不足 <5%），按严重度与成交额排序。' },
      { f: '商品明细表', apis: [], d: '筛选标签（全部 / 点击率低 / 转化偏低 / 曝光不足 / 正常）、排序、搜索（ops.biQ）、分页（每页 10 条）；下钻弹窗 openProdModal()。' }
    ],
    local: ['spProductAnalysis()（overview-bi.js）；prodRows() / prodIssues() / openProdModal()（operations.js）。']
  },
  '经营概览/流量分析': {
    title: '流量分析',
    auth: '无直接 Open API · 演示模拟',
    note: '流量与渠道归因数据标注为演示模拟，不与真实 Shopee 流量接口对齐。',
    items: [
      { f: 'KPI 4 卡 + 洞察条', apis: [], d: 'report() 派生曝光、点击、访客、支付转化率与环比。' },
      { f: '曝光与点击趋势（柱 + 线双轴）', apis: [], d: 'dayData() 日序列（cimp / cclicks），adChart 绘制。' },
      { f: '曝光 → 点击 → 访客 → 加购 → 支付 转化漏斗', apis: [], d: 'report() 当前范围汇总；各环节环比与点击→访客 / 访客→加购 / 加购→支付转化。' },
      { f: '各店铺流量表现', apis: [], d: 'report([shop]) 按店拆分；点店铺名只显示该店（ops.spScopeShop）。' },
      { f: '渠道流量结构', apis: [], d: 'CH_NAMES 渠道（自然搜索 / 付费广告 / 内容推荐 / 直接访问）按访客聚合，含访客占比与环比。' },
      { f: '商品流量 TOP10 / 流量诊断', apis: [], d: 'prodRows() 按访客排序；流量诊断列高曝光低点击、高访客低转化各前 2。' },
      { f: '人群画像（折叠详情）', apis: [], d: '本地模拟新老客 / 性别 / 年龄 / 地区占比，按站点访客加权；官方 Open API 不提供买家画像数据。' }
    ],
    local: ['spTrafficAnalysis()（overview-bi.js）；report() / pSum() / prodRows() / PROD_RULES（operations.js）。']
  },
  '经营概览/营销分析': {
    title: '营销分析',
    auth: '无直接 Open API · 聚合广告 / 活动 / 店铺营销',
    note: '广告指标来自广告模块同源聚合；平台活动与店铺营销效果取 marketing.js 样本。',
    items: [
      { f: '广告 KPI（花费 / 成交额 / ROAS / ACOS / 曝光 / 点击 / CTR / CPC）', apis: ['v2.ads.get_all_cpc_ads_daily_performance', 'v2.ads.get_product_campaign_daily_performance', 'v2.ads.get_gms_campaign_performance'], d: '由 adAgg() / adCampaigns() 同源计算，带环比。' },
      { f: '广告转化漏斗 / 指标趋势 / 计划 TOP 8', apis: [], d: 'adAgg() 日序列；计划详情跳广告投放模块弹窗。' },
      { f: '广告转化漏斗 / 花费结构 / 广告类型表现', apis: [], d: 'adAgg() 派生；类型表现含计划数、花费、成交额、ROAS / ACOS / 花费占比与合计行。' },
      { f: '广告计划 TOP8 / 推广商品 TOP8 / 店铺广告投放对比', apis: [], d: 'adCampaigns() 聚合；可直达广告投放「详情 / 优化」与商品分析。' },
      { f: '待优化清单', apis: [], d: '低 ROAS 计划（< 2.5）按花费列前 3 + 平台活动待处理报名 + 学习期 / 已暂停计划提醒；「优化 →」打开广告投放的优化弹窗（adOpt）。' },
      { f: '平台活动报名与活动效果', apis: ['v2.offer.accept_offer'], d: '报名与效果样本取 db.marketing（mktRegs() / mktCampStatus()）；Open API 仅 accept_offer，其余在 CNSC 卖家中心。' },
      { f: '店铺营销工具效果', apis: [], d: '折扣 / 秒杀 / 套装 / 加购 / 优惠券 / 关注礼 等按工具汇总曝光、点击、CTR、成交额与占比条。' }
    ],
    local: ['spMarketingAnalysis()（overview-bi.js）；广告部分取 adAgg() / adPrevAgg() / adCampaigns() / AD_METRICS（ads.js），活动部分取 mktRegs() / mktPromoStat()（marketing.js）。']
  },
  '经营中心/经营分析': {
    title: '经营分析',
    auth: '无直接 Open API · 只读分析',
    note: '按主体 / 市场 / 店铺与周期（7 / 14 / 30 天）汇总经营指标。',
    items: [
      { f: '经营概览指标 / 趋势', apis: [], d: 'report(shops) / dayData()，与看板同源。' },
      { f: '主题切换与拆解（销售 / 订单 / 利润）', apis: [], d: 'analysisView() 按 report() / dayData() 派生指标卡、变动拆解与日明细；各概览页的结论条由 spInsight() 生成（dashboard.js）。' }
    ]
  },
  '经营中心/店铺对比': {
    title: '店铺对比',
    auth: '无直接 Open API · 只读分析',
    note: '同口径对比各店铺成交、订单、广告、利润率等。',
    items: [
      { f: '店铺维度对比表 / 排行', apis: [], d: 'report(scoped()) 按店铺拆分，广告花费与 adDailyAgg() 同源。' }
    ]
  },
  '经营中心/经营诊断': {
    title: '经营诊断',
    auth: '无直接 Open API · 规则引擎（本地）',
    note: '诊断规则基于本机同源指标计算，不调用 Shopee 接口。',
    items: [
      { f: '店铺级诊断规则（5 条）', apis: [], d: 'sales / adRate / margin / cvr / refunds，由 diagnostics() 计算。' },
      { f: '商品级诊断规则', apis: [], d: 'PROD_RULES：pctr / pcvr / pexp。' },
      { f: '查指标 / 一键跳转', apis: [], d: 'handleOps() 按规则跳转对应模块或打开弹窗。' }
    ]
  },
  '经营中心/待办中心': {
    title: '待办中心',
    auth: '无直接 Open API · 聚合本地待办',
    note: '聚合诊断、营销待处理报名、AI 自动化待确认等本机待办。',
    items: [
      { f: '待办列表 / 优先级', apis: [], d: 'jobs() 取诊断高 / 中优先级 + 营销 / 自动化待办。' },
      { f: '处理 / 忽略 / 查看指标', apis: [], d: 'taskView() / handleOps()，写 db.log。' }
    ]
  },

  // ================= AI 自动化 =================
  'AI 自动化': {
    title: 'AI 自动化',
    auth: '本地规则引擎 · 动作映射业务模块 API',
    note: '不连接真实平台调度、不发起真实请求；动作只改本机演示数据并写操作日志，可撤销。',
    items: [
      { f: '规则 / 触发 / 条件 / 护栏 / 执行模式', apis: [], d: 'autoEval() → autoGuardKind() → autoExec()；数据 db.automation = {rules, runs, seq}。' },
      { f: '广告止损 / 控预算 / 调 ROAS', apis: ['v2.ads.edit_manual_product_ads', 'v2.ads.edit_gms_product_campaign'], d: '动作 pause_ad / edit_budget / edit_roas。' },
      { f: '定价守护 / 改价', apis: ['product.update_price', 'global_product.update_price'], d: '动作 reprice。' },
      { f: '库存 / 售罄止损 / 补货', apis: ['product.update_stock', 'global_product.update_stock'], d: '动作 adjust_stock。' },
      { f: '下架商品', apis: ['product.unlist_item'], d: '动作 unlist_item。' },
      { f: '发布失败自愈', apis: ['global_product.create_publish_task', 'global_product.get_publish_task_result'], d: '动作 retry_publish。' },
      { f: '平台活动自动报名', apis: ['v2.offer.accept_offer'], d: '动作 campaign_enroll。' },
      { f: '仅提醒', apis: [], d: '动作 notify，不调接口。' }
    ],
    local: ['autoApply() 修改本机 db；autoUndoRun() 撤销；autoApproveRun() / autoRejectRun() 处理待确认。']
  },

  // ================= 商品管理 =================
  '商品管理/采集箱': {
    title: '商品管理 · 采集箱',
    auth: 'merchant 级 global_product.* + shop 级 product.*',
    note: '草稿、认领、转交、预检为本机逻辑；点击发布才按链路调用接口。同一 merchant 同一站点只能发布 1 家店铺。',
    items: [
      { f: '草稿编辑 / 保存 / 预检', apis: [], d: '本机 db.drafts；draftErrors() / preflight() 校验必填字段、属性、SKU、price_limit。' },
      { f: '创建全球商品（第 1 步）', apis: ['global_product.add_global_item'], d: 'merchant 级；生成 global_item_id，不上架；幂等，已有 global_item_id 直接复用。' },
      { f: '发布到店铺（第 2 步）', apis: ['global_product.create_publish_task', 'global_product.get_publish_task_result'], d: '单店一次：global_item_id + shop_id + shop_region → publish_task_id，再轮询结果；前端多店勾选由后端按店拆子任务（不是 shop_id_list）。' },
      { f: '普通商品直发', apis: ['product.add_item'], d: '未升级 CNSC / 本土 / SIP 店铺走 shop 级 product.add_item，无全球商品层。' },
      { f: '图片 / 视频上传', apis: ['media.upload_image', 'media.upload_video'], d: '本地图片 / 视频压缩后仅演示，不发起上传。' },
      { f: '发货渠道 / 额度参考', apis: ['logistics.get_channel_list', 'product.get_item_limit', 'global_product.get_global_item_limit'], d: '草稿编辑与额度校验使用。' },
      { f: '认领 / 转交 / 复制 / 批量', apis: [], d: 'claim()（app.js）与本机操作日志 db.log。' }
    ]
  },
  '商品管理/在线商品': {
    title: '商品管理 · 在线商品',
    auth: 'MPSKU：product.*（shop 级）· MTSKU：global_product.*（merchant 级）',
    note: '已升级 CNSC 店铺的库存只走 global_product.update_stock；单店改价走 product.update_price；3PF 官方仓 shopeeStock 只读。',
    items: [
      { f: '店铺商品（MPSKU）编辑 / 上下架 / 删除', apis: ['product.get_item_base_info', 'product.update_item', 'product.update_price', 'product.update_stock', 'product.unlist_item', 'product.delete_item'], d: '按 dirty 检测只调实际改动的接口；库存为 locStocks（该店绑定仓）。' },
      { f: '店铺商品新建 / 规格', apis: ['product.add_item', 'product.init_tier_variation', 'product.update_tier_variation', 'product.add_model', 'product.update_model', 'product.delete_model'], d: '仅未升级 / 本土 / SIP 店铺可直接新建。' },
      { f: '全球商品（MTSKU）资料 / 价格 / 库存', apis: ['global_product.add_global_item', 'global_product.update_global_item', 'global_product.update_price', 'global_product.update_stock', 'global_product.delete_global_item', 'global_product.set_sync_field'], d: '修改全球商品可同步已发布站点；删除全球商品会级联删除已发布 MPSKU。' },
      { f: '已发布站点 / 可发布站点', apis: ['global_product.get_published_list', 'global_product.get_publishable_shop'], d: 'get_publishable_shop 不返回 SIP 附属店（主店发布成功后平台自动同步）。' },
      { f: '追加发布 / 发布任务', apis: ['global_product.create_publish_task', 'global_product.get_publish_task_result'], d: '单店一次，多店拆子任务。' },
      { f: '尺码表 / 物流 / 店铺信息', apis: ['product.get_size_chart_list', 'global_product.get_size_chart_list', 'logistics.get_shipping_parameter', 'shop.get_shop_info'], d: '模板与物流信息参考。' },
      { f: '图片 / 视频', apis: ['media.upload_image', 'media.upload_video'], d: '本地资源演示。' }
    ],
    local: ['storePrice / shopVisibleLocs() / siStockTotal() 负责多仓库存与价格换算；跨模块同源。']
  },
  '商品管理/发布记录': {
    title: '商品管理 · 发布记录',
    auth: '按任务链路调用 global_product.* 或 product.add_item',
    note: '每店一条任务记录（PT####），含 operator / attempt / errorCode / failReason / pipeline / shopType。',
    items: [
      { f: '全球链路发布任务', apis: ['global_product.create_publish_task', 'global_product.get_publish_task_result'], d: '第 2 步失败时保留 global_item_id，重新发布复用；待核实先重新查询再重试。' },
      { f: '普通商品链路任务', apis: ['product.add_item'], d: 'product 链路无 publish_task_id。' },
      { f: '任务详情 / 失败原因 / 操作记录', apis: [], d: 'taskUserReason() 将错误码转为可读原因 + 下一步提示；TASK_REASON 覆盖 RESULT_UNKNOWN / CREATE_PUBLISH_TASK_FAILED / AUTH_TOKEN_INVALID。' },
      { f: '重新发布 / 重新查询结果', apis: ['global_product.get_publish_task_result', 'global_product.create_publish_task'], d: '只重发失败店铺，不重跑已成功店铺。' }
    ]
  },
  '商品管理/模板管理': {
    title: '商品管理 · 模板管理',
    auth: '本地模板 + 平台尺码表查询',
    note: '商品模板只存引用槽（logisticsTplId / pricingTplId / sizeChartRef），不存副本；平台尺码表只读，本地模板为待同步草稿。',
    items: [
      { f: '商品模板 / 物流模板 / 定价模板', apis: [], d: 'db.templates 本机维护；套用规则在编辑表单（品牌 / 重量 / 尺寸 / 发货天数 / 保存状况 / 保修期 / 产地；类目一致时套属性与规格）。' },
      { f: '平台尺码表', apis: ['product.get_size_chart_list', 'global_product.get_size_chart_list'], d: '只读查询；本地自制尺码表无 Open API 写入能力，仅作待同步草稿。' }
    ],
    local: ['sizeChartRule() / scCanUseTemplate() / sizeChartLimit() 校验尺码表可用性与限制。']
  },

  // ================= 活动营销 =================
  '活动营销/营销总览': {
    title: '活动营销 · 营销总览',
    auth: '无直接 Open API · 汇总活动 / 店铺营销 / 策略',
    note: '汇总平台活动、店铺营销 9 种工具与批量活动策略；营销数据存在 db.marketing。',
    items: [
      { f: 'KPI 3 组 × 4 格（促销结果 / 进行中 / 待处理与提醒）', apis: [], d: 'mktPromoStat() 活动带动成交 / 订单 / 曝光 / 点击（折 CNY）；mktStatus() 统计进行中 / 即将开始 / 已停用 / 已结束；mkPendingCount() 统计平台活动待处理报名。' },
      { f: '待办与提醒（可点击直达）', apis: [], d: '平台活动待处理（mktGoPending）、48 小时内结束、即将开始、平台活动报名中；data-go 直达店铺营销 / 平台活动。' },
      { f: '店铺营销表现（BI 表）', apis: [], d: '10 家店铺 × 活动带动成交 / 订单 / 曝光 / 点击率 / 进行中 / 即将开始 / 平台活动中 / 待处理，含占比条、合计行、每页 5 家；「看活动 →」（mktOvShop）把范围切到该店并进入店铺营销。' },
      { f: '未来 14 天营销节奏 / 活动成交 TOP5 / 按营销工具分布', apis: [], d: '由店铺营销活动起止时间与 mktPromoStat() 本地聚合（演示效果）。' },
      { f: '快捷新建 9 种营销工具 + 全球商品折扣', apis: [], d: '调 mktNew / mktNewPick → 各工具表单（接口见「店铺营销」）。' },
      { f: '营销日历 / 进行中列表 / API 能力矩阵', apis: [], d: '自建活动开始与结束、平台活动报名截止与开始；矩阵汇总 8 个店铺营销工具官方接口与校验要点（本地静态说明）。' },
      { f: '批量活动策略（ST3001–ST3014）', apis: [], d: '本地轮询模拟；已并入「活动营销/平台活动」页签，营销总览不再单列。' }
    ],
    local: ['mktOverview()（marketing.js）；活动效果 mktPromoStat()、报名 mktRegs() / mktCampStatus() / mkPendingCount()。']
  },
  '活动营销/平台活动': {
    title: '活动营销 · 平台活动',
    auth: 'Open API 仅 v2.offer.accept_offer',
    note: '平台活动报名无完整公开 Open API：自主提报 / 商品议价 / 商品确认在 CNSC 卖家中心 → 营销中心 → 活动报名操作；Tengo 编排批量策略本地模拟。',
    items: [
      { f: '报名 / 接受活动邀约', apis: ['v2.offer.accept_offer'], d: '页面报名与批量策略命中后的报名动作。' },
      { f: '批量活动策略轮询', apis: ['v2.offer.accept_offer'], d: '本地模拟扫描覆盖活动与适用店铺，命中新上架商品 / 新报名期自动提交。' },
      { f: '活动列表 / 我的报名 / 效果', apis: [], d: 'db.marketing 本机样本（20 个活动 / 55 条报名）。' }
    ]
  },
  '活动营销/店铺营销': {
    title: '活动营销 · 店铺营销',
    auth: '店铺级 v2.* 营销工具 API（8 个工具）+ 全球商品折扣本地模拟',
    note: '新建 / 修改 / 结束 / 删除对应接口见下方；全球商品折扣的公开接口待核对，当前仅在 CNSC 本地模拟。',
    items: [
      { f: '折扣促销', apis: ['v2.discount.add_discount', 'v2.discount.update_discount', 'v2.discount.end_discount', 'v2.discount.delete_discount'], d: '新建折扣至少提前 1 小时，时长至少 1 小时且不足 180 天。折后价按 item × model 设置，折扣幅度 ≤90%。' },
      { f: '店铺秒杀', apis: ['v2.shop_flash_sale.get_time_slot_id', 'v2.shop_flash_sale.create_shop_flash_sale', 'v2.shop_flash_sale.update_shop_flash_sale', 'v2.shop_flash_sale.delete_shop_flash_sale', 'v2.shop_flash_sale.delete_shop_flash_sale_items'], d: '指定未来 2 周内场次时段。' },
      { f: '套装优惠', apis: ['v2.bundle_deal.add_bundle_deal', 'v2.bundle_deal.update_bundle_deal', 'v2.bundle_deal.end_bundle_deal', 'v2.bundle_deal.delete_bundle_deal'], d: '任选 N 件固定套装价 / 折扣 / 立减。' },
      { f: '加购优惠', apis: ['v2.add_on_deal.add_add_on_deal', 'v2.add_on_deal.update_add_on_deal', 'v2.add_on_deal.end_add_on_deal', 'v2.add_on_deal.delete_add_on_deal'], d: '主商品 + 加购商品（可设 0 作赠品）。' },
      { f: '优惠券', apis: ['v2.voucher.add_voucher', 'v2.voucher.update_voucher', 'v2.voucher.end_voucher', 'v2.voucher.delete_voucher'], d: 'voucher_type 1 店铺券 / 2 商品券（需 item_list）。' },
      { f: '关注礼', apis: ['v2.follow_prize.add_follow_prize', 'v2.follow_prize.update_follow_prize', 'v2.follow_prize.end_follow_prize', 'v2.follow_prize.delete_follow_prize'], d: '买家关注店铺即发优惠券到券包。' },
      { f: '精选商品', apis: ['v2.top_picks.add_top_picks', 'v2.top_picks.update_top_picks', 'v2.top_picks.delete_top_picks'], d: '店铺首页精选集合，每集合 1–8 个商品。' },
      { f: '店铺分类', apis: ['v2.shop_category.add_shop_category', 'v2.shop_category.update_shop_category', 'v2.shop_category.delete_shop_category'], d: '店铺内自定义分类与商品排序。' },
      { f: '全球商品折扣', apis: [], d: '公开接口待核对（CNSC 卖家中心 → 营销中心 → 全球商品折扣）；当前为本地模拟、待同步草稿。' }
    ],
    local: ['MKT_API / MKT_TOOL 管理 9 种工具字段与校验；db.marketing 存本机活动。']
  },

  // ================= 广告投放 =================
  '广告投放': {
    title: '广告投放',
    auth: '店铺级 v2.ads.*（22 个方法）',
    note: '9 种广告类型中仅部分可由 Open API 管理（AD_API_TYPES）；充值、开关写入、大促活动 / ROAS 保障仅卖家中心。',
    items: [
      { f: '广告账户余额 / 开关', apis: ['v2.ads.get_total_balance', 'v2.ads.get_shop_toggle_info'], d: 'get_shop_toggle_info 只读；充值 / 自动充值设置在卖家中心完成（本页本地模拟）。' },
      { f: '计划列表 / 详情', apis: ['v2.ads.get_product_level_campaign_id_list', 'v2.ads.get_product_level_campaign_setting_info', 'v2.ads.get_gms_campaign_performance', 'v2.ads.get_gms_item_performance'], d: 'product_level 计划与 GMS 全站推广计划。' },
      { f: '效果数据', apis: ['v2.ads.get_all_cpc_ads_daily_performance', 'v2.ads.get_all_cpc_ads_hourly_performance', 'v2.ads.get_product_campaign_daily_performance'], d: '店铺 / 计划维度日、小时表现；adDailyAgg() / adAgg() 同源。' },
      { f: '创建 / 编辑 / 暂停 / 删除', apis: ['v2.ads.create_manual_product_ads', 'v2.ads.edit_manual_product_ads', 'v2.ads.edit_manual_product_ad_keywords', 'v2.ads.create_gms_product_campaign', 'v2.ads.edit_gms_product_campaign', 'v2.ads.edit_gms_item_product_campaign', 'v2.ads.list_gms_user_deleted_item'], d: '手动商品广告、商品全站推广、店铺全站推广；关键词单独维护。' },
      { f: '自动商品广告（不推荐新接入）', apis: ['v2.ads.create_auto_product_ads', 'v2.ads.edit_auto_product_ads'], d: '官方标注 coming offline soon，页面有提示。' },
      { f: '资格 / 建议 / 关键词', apis: ['v2.ads.check_create_gms_product_campaign_eligibility', 'v2.ads.get_recommended_keyword_list', 'v2.ads.get_product_recommended_roi_target', 'v2.ads.get_create_product_ad_budget_suggestion', 'v2.ads.get_ads_facil_shop_rate'], d: '创建前资格检查、预算建议、推荐关键词、ROI 目标；Ads Fácil 仅巴西站点。' },
      { f: '广告策略（AP）与批量执行', apis: ['v2.ads.edit_manual_product_ads', 'v2.ads.edit_gms_product_campaign', 'v2.ads.edit_gms_item_product_campaign'], d: '本地 adPolicies 条件评估 + 试算；执行时调用对应 edit_* 接口。' }
    ],
    local: ['adDb() / db.ads.ledger / 操作记录 / 优化建议为本地模拟；平台活动广告任务无 Open API。']
  },

  // ================= 联盟营销 =================
  '联盟营销': {
    title: '联盟营销（AMS）',
    auth: '店铺级 v2.ams.*（36 项）',
    note: '官方目录 36 项，需核实应用权限与站点资格；归因成交不等于增量，历史样本独立于经营看板。',
    items: [
      { f: '公开活动与佣金（14 项）', apis: ['v2.ams.get_open_campaign_added_product', 'v2.ams.get_open_campaign_not_added_product', 'v2.ams.batch_add_products_to_open_campaign', 'v2.ams.add_all_products_to_open_campaign', 'v2.ams.get_auto_add_new_product_toggle_status', 'v2.ams.update_auto_add_new_product_setting', 'v2.ams.batch_edit_products_open_campaign_setting', 'v2.ams.edit_all_products_open_campaign_setting', 'v2.ams.batch_remove_products_open_campaign_setting', 'v2.ams.remove_all_products_open_campaign_setting', 'v2.ams.get_open_campaign_batch_task_result', 'v2.ams.get_optimization_suggestion_product', 'v2.ams.batch_get_products_suggested_rate', 'v2.ams.get_shop_suggested_rate'], d: '已加入 / 未加入商品、批量加佣 / 移除 / 任务回查、建议佣金；全店异步操作走 task_id 回查。' },
      { f: '选品和达人（4 项）', apis: ['v2.ams.get_targeted_campaign_addable_product_list', 'v2.ams.get_recommended_affiliate_list', 'v2.ams.get_managed_affiliate_list', 'v2.ams.query_affiliate_list'], d: '定向活动可选商品、平台推荐 / 已管理 / 搜索达人。' },
      { f: '定向活动（7 项）', apis: ['v2.ams.create_new_targeted_campaign', 'v2.ams.get_targeted_campaign_list', 'v2.ams.get_targeted_campaign_settings', 'v2.ams.update_basic_info_of_targeted_campaign', 'v2.ams.edit_product_list_of_targeted_campaign', 'v2.ams.edit_affiliate_list_of_targeted_campaign', 'v2.ams.terminate_targeted_campaign'], d: '创建、列表、配置、改基础信息 / 商品 / 达人、终止（不可恢复）。' },
      { f: '效果分析（8 项）', apis: ['v2.ams.get_performance_data_update_time', 'v2.ams.get_shop_performance', 'v2.ams.get_product_performance', 'v2.ams.get_affiliate_performance', 'v2.ams.get_content_performance', 'v2.ams.get_campaign_key_metrics_performance', 'v2.ams.get_open_campaign_performance', 'v2.ams.get_targeted_campaign_performance'], d: '店铺 / 商品 / 达人 / 内容 / 活动维度表现与公开 vs 定向对比。' },
      { f: '转化与核销（3 项）', apis: ['v2.ams.get_conversion_report', 'v2.ams.get_validation_list', 'v2.ams.get_validation_report'], d: '转化订单明细（7 天 last-click；间接订单按 30% 计佣）、核销账单与下钻对账。' }
    ],
    local: ['达人档案 / 备注 / 收藏 / 邀约 / 账单核销 / CSV 为本地演示；buildOrders(i) 每店 30 笔样本订单。']
  },

  // ================= 内容运营 =================
  '内容运营/内容总览': {
    title: '内容运营 · 内容总览',
    auth: '无直接 Open API · 汇总本地内容行',
    note: '按店铺汇总直播与短视频运营数据；每店 6 行（直播 3 + 短视频 3），缺行由 studio.js 自动补。',
    items: [
      { f: '内容 KPI / 待办 / 今日排期', apis: [], d: 'db.studioRows 本机样本；被授权失效店铺由 blocked() 拦截。' }
    ]
  },
  '内容运营/直播管理': {
    title: '内容运营 · 直播管理',
    auth: '店铺级 v2.livestream.*',
    note: '页面「策划直播 / 模拟开播 / 结束场次 / 管理商品队列 / 互动区」对应下列接口；真实接入需轮询或接推送。',
    items: [
      { f: '直播场次', apis: ['v2.livestream.upload_image', 'v2.livestream.create_session', 'v2.livestream.update_session', 'v2.livestream.start_session', 'v2.livestream.end_session', 'v2.livestream.get_session_detail'], d: '创建需标题与封面 URL，标题及可选描述各不超过 200 字符，测试标志 is_test 可选、修改、开播、结束、查详情（含推流地址）。' },
      { f: '直播商品与讲解', apis: ['v2.livestream.add_item_list', 'v2.livestream.delete_item_list', 'v2.livestream.update_item_list', 'v2.livestream.get_item_list', 'v2.livestream.get_item_count', 'v2.livestream.get_show_item', 'v2.livestream.update_show_item', 'v2.livestream.delete_show_item', 'v2.livestream.apply_item_set', 'v2.livestream.get_item_set_list', 'v2.livestream.get_item_set_item_list'], d: '管理商品队列、开始 / 停止讲解、商品集。' },
      { f: '直播互动', apis: ['v2.livestream.get_latest_comment_list', 'v2.livestream.post_comment', 'v2.livestream.ban_user_comment', 'v2.livestream.unban_user_comment'], d: '评论、禁言 / 解除禁言；页面评论为本地模拟。' },
      { f: '直播复盘', apis: ['v2.livestream.get_session_metric', 'v2.livestream.get_session_item_metric'], d: '场次级与商品级表现。' }
    ]
  },
  '内容运营/短视频管理': {
    title: '内容运营 · 短视频管理',
    auth: '店铺级 v2.video.* / v2.media.*',
    note: 'edit_video_info 仅发布前可用，已发布视频不可编辑（只可删除）；本地视频仅浏览器预览（IndexedDB），不发起上传。',
    items: [
      { f: '视频上传（分片）', apis: ['v2.media.init_video_upload', 'v2.media.upload_video_part', 'v2.media.complete_video_upload', 'v2.media.get_video_upload_result', 'v2.media.cancel_video_upload'], d: '先分片上传得 video_upload_id，再推送或查询最终状态（SUCCEEDED / FAILED / CANCELLED）。' },
      { f: '视频管理', apis: ['v2.video.get_cover_list', 'v2.video.edit_video_info', 'v2.video.post_video', 'v2.video.get_video_list', 'v2.video.get_video_detail', 'v2.video.delete_video'], d: '取帧选封面、发布前编辑、发布、列表 / 详情、删除草稿或已发布视频。' }
    ]
  },
  '内容运营/内容日历': {
    title: '内容运营 · 内容日历',
    auth: '本地排期 · 发布 / 开播复用内容接口',
    note: '按店铺当地时间统筹发布与开播排期；排期数据为本机模拟。',
    items: [
      { f: '日程新增 / 调整 / 跳转', apis: [], d: '本机 db.studioRows 排期。' },
      { f: '从日历发布视频 / 开播', apis: ['v2.video.post_video', 'v2.livestream.create_session', 'v2.livestream.start_session'], d: '对应短视频 / 直播管理动作。' }
    ]
  },
  '内容运营/内容素材库': {
    title: '内容运营 · 内容素材库',
    auth: '本地素材 · 上传对应 media / livestream 接口',
    note: '素材为本地示例（studio-art.js 的模板图 / POD 图案），上传能力对应视频分片上传与直播图片上传。',
    items: [
      { f: '素材列表 / 选用 / 删除', apis: [], d: '本机 db / studio-art.js。' },
      { f: '上传视频 / 直播封面图', apis: ['v2.media.init_video_upload', 'v2.livestream.upload_image'], d: '真实接入时先初始化上传再分片 / 提交。' }
    ]
  },
  '内容运营/内容分析': {
    title: '内容运营 · 内容分析',
    auth: '店铺级 v2.video.* / v2.livestream.*',
    note: '整体与单条视频的互动、转化、趋势、受众与关联商品表现；直播场次与商品级指标。',
    items: [
      { f: '短视频整体表现', apis: ['v2.video.get_overview_performance', 'v2.video.get_metric_trend', 'v2.video.get_user_demographics', 'v2.video.get_product_performance_list', 'v2.video.get_video_performance_list'], d: '概览、趋势、受众画像、关联商品与单条视频列表。' },
      { f: '单条视频下钻', apis: ['v2.video.get_video_detail_performance', 'v2.video.get_video_detail_metric_trend', 'v2.video.get_video_detail_audience_distribution', 'v2.video.get_video_detail_product_performance'], d: '单条视频表现、趋势、受众分布、带货商品。' },
      { f: '直播复盘', apis: ['v2.livestream.get_session_metric', 'v2.livestream.get_session_item_metric'], d: '场次级与商品级指标。' }
    ]
  },

  // ================= 订单管理 =================
  '订单管理/订单总览': {
    title: '订单管理 · 订单总览',
    auth: '店铺级 order.* / v2.order.*（只读汇总 + 查询接口）',
    note: '按 7 / 14 / 30 天查看支付订单、成交金额、客单价、支付率与退款率，支持上期对比、店铺排名与待办跳转；待办使用近三天明细快照。',
    items: [
      { f: '订单 / 包裹查询', apis: ['get_order_list', 'get_order_detail', 'get_package_detail', 'split_order'], d: '按订单查包裹列表与发货期限；一单多包按 package_number 区分。按件拆分需市场白名单，安装服务不可按件拆。仅店铺 600001 模拟单 SKU 两包，整单数量守恒。' },
      { f: 'KPI / 趋势 / 店铺排名', apis: [], d: '本地订单样本聚合（ordAggregate / ordTrend）。' }
    ]
  },
  '订单管理/我的订单': {
    title: '订单管理 · 我的订单',
    auth: '店铺级 order.* / v2.order.*',
    note: '卖家取消仅安排出货前可调用；买家取消申请单独 ACCEPT / REJECT；订单备注仅本机保存。',
    items: [
      { f: '订单列表 / 详情 / 备注 / 操作记录', apis: ['get_order_list', 'get_order_detail', 'get_package_detail'], d: '列表与详情使用本机样本；备注、操作记录本地保存。' },
      { f: '卖家取消订单', apis: ['v2.order.cancel_order'], d: '仅 READY_TO_SHIP 前可调用；OUT_OF_STOCK 必带 item_list，部分取消用 partial_cancel_item_list。' },
      { f: '响应买家取消申请', apis: ['v2.order.handle_buyer_cancellation'], d: 'ACCEPT / REJECT，取消申请暂停出货。' }
    ]
  },
  '订单管理/批量发货': {
    title: '订单管理 · 批量发货',
    auth: '店铺级 logistics.*',
    note: '仅处理本页所选包裹；仓库交接后等待独立的模拟揽收回传；Dropoff 须在出货期限内交寄网点扫描。',
    items: [
      { f: '读取可用寄件方式', apis: ['get_shipping_parameter'], d: 'pickup / dropoff / non_integrated；寄件渠道、揽收时段为模拟值。' },
      { f: '安排出货', apis: ['ship_order'], d: '订单转为 PROCESSING；支持一单多包分店选择寄件方式。' },
      { f: '创建 / 查询面单', apis: ['create_shipping_document', 'get_shipping_document_result', 'get_shipping_document_data_info'], d: '面单重试与补打。' },
      { f: '回填运单号（Non-integrated）', apis: ['get_tracking_number'], d: '回填承运商与运单号。' }
    ]
  },
  '订单管理/物流追踪': {
    title: '订单管理 · 物流追踪',
    auth: '店铺级 logistics.*',
    note: '仓库交接只是内部动作，揽收和派送取承运商轨迹（LOGISTICS_PICKUP_DONE → LOGISTICS_DELIVERED）。',
    items: [
      { f: '包裹轨迹与状态', apis: ['v2.logistics.get_tracking_info', 'get_package_detail', 'get_tracking_number'], d: '批量发货与物流追踪按包裹计数，支持一单多包。' }
    ]
  },
  '订单管理/售后管理': {
    title: '订单管理 · 售后管理',
    auth: '店铺级 returns.* / v2.returns.*',
    note: '按售后单计数，按申请金额模拟退款；争议需演示邮箱、原因和凭证。',
    items: [
      { f: '售后单列表 / 详情', apis: ['get_return_list', 'get_return_detail'], d: '按售后单维度查询。' },
      { f: '仅退款 / 退货退款处理', apis: ['get_available_solution', 'confirm', 'offer', 'v2.returns.accept_offer'], d: '仅退款走 get_available_solution → confirm；退货退款走 offer / accept_offer。' },
      { f: '争议举证', apis: ['get_return_dispute_reason', 'v2.returns.dispute'], d: '先查争议原因再提交争议。' }
    ]
  },

  // ================= 财务管理 =================
  '财务管理/财务概览': {
    title: '财务管理 · 财务概览',
    auth: '店铺级 v2.payment.*',
    note: '对齐卖家中心「我的收入 My Income」口径：订单结算金额（含待结算）= Σ escrow_amount（Released + To Release + Pending）；跨境走拨款单，本土走钱包流水。',
    items: [
      { f: '资金三段（待结算 / 待放款 / 已放款）', apis: ['v2.payment.get_income_overview', 'v2.payment.get_income_detail', 'v2.payment.get_escrow_detail'], d: '收入状态：CB 0 To Release / 1 Released / 2 Pending；仅 Released 用 date_from / date_to（≤14 天）。' },
      { f: '拨款 / 钱包摘要', apis: ['v2.payment.get_payout_detail', 'v2.payment.get_wallet_transaction_list'], d: '跨境店 CB 走拨款单，本土店 Local 走钱包流水。两个接口查询窗口各不超过 15 天，长周期要分窗并翻页。' },
      { f: '趋势 / 预测 / 店铺汇总', apis: [], d: '本地同源聚合（finAgg / finTrendSvg / finForecast）。' }
    ]
  },
  '财务管理/收入明细': {
    title: '财务管理 · 收入明细',
    auth: '店铺级 v2.payment.*',
    note: '订单级收入明细；Released 状态才使用 date_from / date_to（跨度 ≤14 天），Pending / To Release 返回当前全部在途记录。',
    items: [
      { f: '订单级收入列表', apis: ['v2.payment.get_income_detail'], d: 'My Income「收入明细」同源；Local 1 Released / 2 Pending；CB 0 To Release / 1 Released / 2 Pending；cursor + page_size 翻页。' },
      { f: '单笔订单收入明细', apis: ['v2.payment.get_escrow_detail'], d: '入参 order_sn；先有 order_sn 再查。' },
      { f: '批量刷新', apis: ['v2.payment.get_escrow_detail_batch'], d: '一次多订单。' },
      { f: '已放款订单清单', apis: ['v2.payment.get_escrow_list'], d: 'release_time_from / release_time_to；page_no / page_size ≤100。' }
    ]
  },
  '财务管理/打款与钱包': {
    title: '财务管理 · 打款与钱包',
    auth: '跨境 v2.payment.get_payout_detail · 本土 v2.payment.get_wallet_transaction_list',
    note: '拨款单仅跨境店 CB 适用；钱包流水仅本土店 Local 适用；钱包 / 提现操作仅卖家中心。',
    items: [
      { f: '拨款记录', apis: ['v2.payment.get_payout_detail'], d: 'payout_time_from / payout_time_to 跨度 ≤15 天，page_no / page_size ≤100，起始时间不早于 2022-05-01；返回 payout_info + escrow_list + offline_adjustment_list。' },
      { f: '拨款信息 / 收款账户', apis: ['v2.payment.get_payout_info', 'v2.payment.get_payment_method_list'], d: '服务商 / 收款账户。' },
      { f: '钱包流水', apis: ['v2.payment.get_wallet_transaction_list'], d: 'create_time_from / create_time_to ≤15 天，page_size ≤100；transaction_type 101 / 102 / 201 / 202 / 203 / 401 / 402 / 450 / 455 / 460 等。' },
      { f: '广告 / 服务类扣费', apis: ['v2.payment.get_billing_transaction_info'], d: '与 Ads API 花费对账（演示口径）。' }
    ]
  },
  '财务管理/结算对账': {
    title: '财务管理 · 结算对账',
    auth: '店铺级 v2.payment.*',
    note: '平台拨款单 vs Tengo 账面：账面应结算 = 本批次订单 escrow_amount 之和；账单金额 = payout_info.from_amount；差异 = offline_adjustment_list 调整项之和 + 未解释差额；核销只写本机记录并记日志。',
    items: [
      { f: '批次 / 订单核对', apis: ['v2.payment.get_payout_detail', 'v2.payment.get_escrow_detail'], d: '拨款单与订单明细同源。' },
      { f: '收入报表（周报 / 月报）', apis: ['v2.payment.generate_income_statement', 'v2.payment.get_income_statement'], d: 'statement_type=1 周报 / 2 月报；先 generate 再凭 statement_id 轮询 get 取文件链接（异步）。' },
      { f: '收入报告（按放款时间）', apis: ['v2.payment.generate_income_report', 'v2.payment.get_income_report'], d: 'release_time_from / release_time_to；凭 income_report_id 取文件链接（异步）。' }
    ],
    local: ['核销 / 撤销核销写 db.finance 与 db.log，不改平台账单；finRecon* 本地逻辑。']
  },
  '财务管理/利润分析': {
    title: '财务管理 · 利润分析',
    auth: '无新增接口 · 本地计算',
    note: '收入取 v2.payment.* 同源口径，费用与广告分摊取本地同源数据；实际利润待核销。',
    items: [
      { f: '利润拆解 / 趋势 / 店铺对比', apis: [], d: 'finAgg() / finTrendSvg() / 订单与广告同源数据；金额保留 2 位小数。' }
    ]
  },
});
