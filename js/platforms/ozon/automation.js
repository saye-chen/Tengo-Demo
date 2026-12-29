// Ozon · AI 自动化：触发源 → 条件 / 护栏 → 原子动作编排（任意组合、按序执行）→ 人工确认 → 执行记录（本机模拟）
// 只编排 Ozon 各模块已有的原子能力：有 Seller API / Performance API 的动作可全自动或审批后执行；只有卖家中心入口的动作只提醒或跳过并说明原因。
const OZ_AUTO_TABS=['自动化概览','自动化规则','执行中心','待人工确认','提醒中心','动作库与边界']
const OZ_AUTO_DAY='2026-12-16'
// 执行记录时间统一落在演示日，避免系统时钟与演示基准日不一致导致趋势图跨到别的日期
const ozAutoNow=()=>{const m=String(nowStr()).match(/(\d{1,2}:\d{2}(?::\d{2})?)/);return OZ_AUTO_DAY+' '+(m?m[1]:'00:00')}
const OZ_AUTO_TRIG={
 ad:{label:'广告表现',desc:'未结束广告活动 ROAS 低于下限（按 14 天累计）',thrLabel:'ROAS 下限（14 天）',unit:'',thr:2.8,max:3,defName:'广告止损',defDesc:'ROAS 低于下限的运行中广告活动：可暂停投放、下调周预算 20% 或生成提醒；已暂停 / 已结束活动不处理。',defMode:'confirm',acts:['pause_ad','edit_budget','notify'],src:'广告投放（Performance API /api/client/statistics）'},
 ad_scale:{label:'广告放量',desc:'广告活动 ROAS 达标（运行中可上调预算，已暂停可恢复投放）',thrLabel:'ROAS 达标线（≥ 14 天）',unit:'',thr:4,max:3,defName:'广告放量扩投',defDesc:'ROAS ≥ 达标线的广告活动：运行中上调周预算 20%，已暂停可恢复投放；确认后生效。',defMode:'confirm',acts:['edit_budget','notify'],src:'广告投放（Performance API /api/client/statistics）'},
 stock:{label:'库存阈值',desc:'卖家仓 / 合作仓可售库存低于安全线',thrLabel:'库存安全线（≤）',unit:'件',thr:20,max:5,defName:'低库存补货',defDesc:'卖家仓（FBS / rFBS）库存低于安全线时，按安全线 2 倍补货并提醒；FBO 仓库存由平台管理不可改，只提醒改用 FBO 补货。',defMode:'confirm',acts:['adjust_stock','notify'],src:'在线商品（/v2/products/stocks）'},
 fbo:{label:'FBO 补货',desc:'FBO 仓库存低于安全线，生成供货单草稿',thrLabel:'FBO 安全线（≤）',unit:'件',thr:30,max:5,defName:'FBO 低库存补货',defDesc:'FBO 仓库存低于安全线的在售商品卡，生成 FBO 供货单草稿（待预约时间窗），由人工确认送货；已有草稿的不重复生成。',defMode:'confirm',acts:['supply_draft','notify'],src:'仓储与供货（/v2/draft/create/info）'},
 cover:{label:'可售天数',desc:'按近 14 天日均销量算现货可售天数（不含在途）低于阈值，按销速补货',thrLabel:'可售天数（≤）',unit:'天',thr:7,max:5,defName:'按可售天数补货',defDesc:'可售天数 = 渠道现货 ÷ 近 14 天日均销量，≤ 阈值的在售商品：平台仓（FBO / FBP）按 日均 ×（备货提前期 + 安全天数）− 库存 − 在途 生成供货单草稿（已有草稿幂等跳过）；卖家仓（FBS / rFBS）把该仓库存补到目标值；需确认后落库。',defMode:'confirm',acts:['supply_draft','adjust_stock','notify'],src:'经营看板 · 仓储与供货（/v1/analytics/turnover/stocks · /v1/analytics/stocks · /v3/supply-order/list）'},
 price:{label:'价格指数',desc:'价格指数处于不利区间，售价高于市场',thrLabel:'价格指数下限（≥）',unit:'',thr:1.3,max:10,defName:'价格指数守护',defDesc:'价格指数 ≥ 下限的在售商品卡，按当前售价下调 8%（取整到 10₽），不得低于促销限制 minPrice；已接近最低价转人工。',defMode:'confirm',acts:['reprice','notify'],src:'在线商品（/v1/product/info/price-index · /v1/product/import/prices）'},
 review:{label:'差评提醒',desc:'低星评价逐条生成提醒',thrLabel:'评分上限（≤）',unit:'星',thr:3,max:10,defName:'差评提醒',defDesc:'评分 ≤ 上限的评价逐条生成提醒，由人工到「客户运营 / 评价管理」回复；自动回复不做，避免话术出错。',defMode:'notify',acts:['notify'],src:'客户运营 · 评价管理'},
 chat:{label:'客服超时',desc:'待回复聊天 / 未回答提问超时提醒',thrLabel:'超时阈值（小时）',unit:'小时',thr:24,max:10,defName:'客服超时提醒',defDesc:'待回复的买家聊天与未回答的买家提问逐条生成提醒；回复需人工（/v1/chat/send/message 不做自动发送）。',defMode:'notify',acts:['notify'],src:'客户运营 · 买家聊天 / 买家问答'},
 publish:{label:'发布失败',desc:'发布任务失败且可重新提交',thrLabel:'最大重试次数',unit:'次',thr:1,max:5,defName:'发布失败自愈',defDesc:'只对确认失败、提交次数 ≤ 上限且草稿预检通过的任务重新提交 /v3/product/import；「待核实」先重新查询结果，不重复提交。',defMode:'confirm',acts:['retry_publish','notify'],src:'商品管理 · 发布记录（/v3/product/import · /v1/product/import/info）'},
 fulfil:{label:'履约超时',desc:'待组装 / 待审核 / 待交运货件剩余时间不足或已逾期',thrLabel:'剩余时间（≤ 小时）',unit:'小时',thr:4,max:10,defName:'履约超时提醒',defDesc:'待组装 / 待审核 / 待交运的货件，已逾期或剩余时限 ≤ 阈值的逐条提醒，由人工到「订单与履约 / 发货交接」处理；打包 / 交运不自动（履约动作会触发错误指数）。',defMode:'notify',acts:['notify'],src:'订单与履约（/v3/posting/fbs/list 状态与时限）'},
 retdec:{label:'退货待决策',desc:'rFBS 退货等待决策超过阈值天数',thrLabel:'等待决策（≥ 天）',unit:'天',thr:1,max:5,defName:'退货决策超时提醒',defDesc:'状态为「待决策」的退货单按登记日期计算等待天数，超过阈值的提醒管理员到「订单与履约 / 退货管理」接受或拒绝；拒绝计入错误指数，不自动决策。',defMode:'notify',acts:['notify'],src:'订单与履约 · 退货管理（/v2/returns/rfbs/list）'},
 erridx:{label:'错误指数',desc:'店铺错误指数高于阈值（取消 / 逾期发货占比）',thrLabel:'错误指数下限（≥ 小数 0–1）',unit:'',thr:0.035,max:3,defName:'错误指数预警',defDesc:'错误指数 ≥ 下限的店铺生成预警，提示优先清理逾期货件与卖家原因取消；错误指数会直接影响店铺评级与搜索权重。',defMode:'notify',acts:['notify'],src:'店铺评级（/v1/rating/summary）'},
 disc:{label:'折扣申请超时',desc:'平台折扣申请「待处理」超过阈值小时',thrLabel:'等待时长（≥ 小时）',unit:'小时',thr:4,max:5,defName:'折扣申请超时提醒',defDesc:'待处理的平台折扣申请等待超过阈值的逐条提醒，由管理员到「营销活动 / 平台活动 / 折扣申请」同意或驳回；超时未处理平台会自动关闭（同意即改价，不自动）。',defMode:'notify',acts:['notify'],src:'营销活动 · 平台活动（/v1/actions/discounts-task/list）'},
 campaign:{label:'平台活动报名',desc:'即将开始的活动距开始 ≤ 阈值天数，自动报名候选商品',thrLabel:'距开始（≤ 天）',unit:'天',thr:5,max:3,defName:'平台活动自动报名',defDesc:'「即将开始」的平台活动，按商品成交占比挑候选商品，活动价 = 现价 ×（1 − 活动折扣），不低于促销限制；与平台报名弹窗口径一致，同期已参加其他活动的商品允许加入并在判定理由里注明重叠活动。报名后活动开始自动生效。',defMode:'confirm',acts:['campaign_enroll','notify'],src:'营销活动 · 平台活动（/v1/actions/candidates · /v1/actions/products/activate）'},
 fin:{label:'对账与结算',desc:'结算单有差异 / 待核对，或平台应计差异待核查',thrLabel:'处理方式（≥ 1 即全量）',unit:'',thr:1,max:10,defName:'财务差异与结算提醒',defDesc:'「有差异 / 待核对」的结算单与「待核查」的平台应计差异逐条提醒，由管理员到「财务对账 / 结算与提现 · 对账中心」核对；资金不动账，不做自动调账。',defMode:'notify',acts:['notify'],src:'财务对账（/v1/finance/balance · /v1/finance/accrual/by-day）'},
 key:{label:'凭证到期',desc:'店铺 API Key 即将到期，或未接入 Performance API',thrLabel:'到期提前量（≤ 天）',unit:'天',thr:30,max:5,defName:'凭证到期提醒',defDesc:'API Key 到期日距今 ≤ 提前量的店铺，以及未接入 Performance API（广告自动化无法覆盖）的店铺生成提醒；授权与续期在「公共 / 平台店铺」人工完成，自动化不做授权。',defMode:'notify',acts:['notify'],src:'店铺授权（Client-Id + Api-Key 有效期 · Performance API 凭证）'},
 reject:{label:'审核被拒',desc:'商品卡审核被拒，需修改资料后重新提交',thrLabel:'处理方式（≥ 1 即全量）',unit:'',thr:1,max:10,defName:'审核被拒提醒',defDesc:'审核结果为「被拒」的商品卡逐条提醒，附拒因（主图规范 / 必填属性等），由人工到「商品管理 / 在线商品」修改资料后重新提交审核；资料修改不做自动，被拒商品卡可归档清理。',defMode:'notify',acts:['notify'],src:'在线商品（/v3/product/info/list 审核状态与拒因）'},
 ctr:{label:'低点击率',desc:'近 14 天搜索曝光充足但点击率低于下限',thrLabel:'点击率下限（< %）',unit:'%',thr:1.5,max:5,defName:'低点击率提醒',defDesc:'近 14 天搜索曝光 ≥ 1,000 且 CTR < 下限的在售商品逐条提醒（按曝光降序），提示优化主图 / 标题 / 价格；改资料不做自动。',defMode:'notify',acts:['notify'],src:'经营概览 · 流量分析（/v1/search-queries/* 需 Premium Pro）'},
 digest:{label:'每日摘要',desc:'每天汇总各店铺核心经营指标生成一条日报提醒',thrLabel:'统计天数',unit:'天',thr:14,max:5,defName:'每日经营摘要',defDesc:'每个在售店铺汇总近 N 天成交额、订单、退款、广告花费与 ROAS，写入提醒中心；全自动、只读数据，不改任何业务数据。',defMode:'auto',acts:['notify'],src:'经营概览（ozReport 同源日序列）'}
}
const OZ_AUTO_MODE={auto:['全自动','on'],confirm:['需确认','warn'],notify:['仅提醒','info']}
// 引擎已接入的原子动作（向导里可任意勾选、排序、组合；不适用的动作在执行时自动跳过并写明护栏原因）
// 顺序即向导动作库的展示顺序；write=true 表示会改业务数据，至少需要「需确认」模式
const OZ_AUTO_ACT={
 pause_ad:{label:'暂停广告活动',api:'本地模拟 · 写接口待核对',write:true,desc:'把「运行中」的 CPC 活动改为已暂停，立即停止后续扣费；可撤销'},
 resume_ad:{label:'恢复广告活动',api:'本地模拟 · 写接口待核对',write:true,desc:'把「已暂停」的广告活动恢复为运行中（校验商品仍可售）；可撤销'},
 edit_budget:{label:'调整周预算',api:'本地模拟 · 写接口待核对',write:true,desc:'按动作参数幅度调整周预算：广告止损触发源下调，其余上调（不低于最低周预算）；可撤销'},
 reprice:{label:'按守护价改价',api:'Seller API /v1/product/import/prices',write:true,desc:'按动作参数幅度下调售价，取整到 10₽，不得低于促销限制 minPrice；可撤销'},
 adjust_stock:{label:'补货改库存',api:'Seller API /v2/products/stocks',write:true,desc:'卖家仓补到目标值（库存阈值规则 = 安全线 × 倍数参数；可售天数规则 = 覆盖 备货 + 安全 天）；FBO 仓不可改；可撤销'},
 supply_draft:{label:'生成供货单草稿',api:'Seller API /v1/draft/direct/create · /v1/fbp/draft/direct/create',write:true,desc:'按缺口生成 FBO / FBP 供货单草稿（不提交、不预约时间窗）；已有草稿幂等跳过'},
 archive_product:{label:'归档商品卡',api:'Seller API /v1/product/archive',write:true,desc:'把被拒 / 低点击率的商品卡归档下架（不再对买家展示，可在「归档」状态恢复上架）；可撤销'},
 campaign_enroll:{label:'报名平台活动',api:'Seller API /v1/actions/candidates · /v1/actions/products/activate',write:true,desc:'按活动折扣算活动价（不得低于促销限制）并加入活动，活动库存 = min(上限参数, 可售)；可撤销需人工退出'},
 approve_discount:{label:'同意折扣申请',api:'Seller API /v1/actions/discounts-task/approve',write:true,desc:'把「待处理」折扣申请置为已同意，并按建议价调整商品卡售价（写调价记录）；可撤销回待处理与原价'},
 accept_return:{label:'接受退货',api:'本地模拟 · 写接口待核对',write:true,desc:'把 rFBS「待决策」退货单置为「等待寄回」（口径同退货管理批量接受，不改退款 / 库存）；可撤销'},
 retry_publish:{label:'重新提交发布任务',api:'Seller API /v3/product/import',write:true,desc:'只重试确认失败、草稿预检通过且未超重试次数的任务'},
 requery_publish:{label:'重新查询发布结果',api:'Seller API /v1/product/import/info',write:false,desc:'结果「待核实」的任务不重复提交，生成提醒到发布记录重新查询'},
 notify:{label:'生成提醒 / 待办',api:'无平台写入（写入提醒中心，可标记已读）',write:false,desc:'为每个命中对象写一条提醒，不改业务数据；适用于全部触发源'}
}
const OZ_AUTO_ACT_KEYS=Object.keys(OZ_AUTO_ACT)
// 可配置的动作参数：向导动作链内联编辑，规则存 rule.params[actKey] = {paramKey: 数值}，缺省取 def
const OZ_AUTO_PARAM={
 edit_budget:{key:'pct',label:'调整幅度',unit:'%',def:20,min:5,max:50,step:5,tip:'止损触发源下调，其余触发源上调；不低于最低周预算'},
 reprice:{key:'pct',label:'降价幅度',unit:'%',def:8,min:3,max:30,step:1,tip:'结果取整到 10₽，不低于促销限制'},
 adjust_stock:{key:'factor',label:'补货目标',unit:'倍安全线',def:2,min:1,max:5,step:0.5,tip:'库存阈值触发源补到 安全线 × 倍数；可售天数触发源按备货 + 安全天数自动计算'},
 campaign_enroll:{key:'maxStock',label:'活动库存上限',unit:'件',def:30,min:5,max:200,step:5,tip:'报名库存 = min(上限, 可售库存)'}
}
const ozAutoParamClamp=(k,v)=>{const P=OZ_AUTO_PARAM[k];if(!P)return null;const n=+v;return isFinite(n)&&String(v).trim()!==''?Math.min(P.max,Math.max(P.min,Math.round(n*10)/10)):P.def}
const ozAutoParam=(rule,k)=>{const P=OZ_AUTO_PARAM[k];if(!P)return null;const cur=rule&&rule.params&&rule.params[k];return ozAutoParamClamp(k,cur?cur[P.key]:undefined)}
// 带参数的动作展示文案（规则卡 / 动作链 / 规则预览）；没有参数的动作直接用注册表 label
const ozAutoActLabel=(k,rule)=>{const a=OZ_AUTO_ACT[k];if(!a)return k;const r=rule||{}
 if(k==='edit_budget')return `调整周预算 ${r.trig==='ad'?'−':'+'}${ozAutoParam(r,k)}%`
 if(k==='reprice')return `按守护价改价 −${ozAutoParam(r,k)}%`
 if(k==='adjust_stock')return r.trig==='cover'?'补货改库存（按销速）':`补货改库存（${ozAutoParam(r,k)}× 安全线）`
 if(k==='campaign_enroll')return `报名平台活动（库存 ≤ ${ozAutoParam(r,k)} 件）`
 return a.label
}
// 常见触发源只用于向导里的提示文案；任意触发源都可以勾选全部原子动作，对象不匹配时由 ozAutoActPlan 写明护栏原因后跳过
const OZ_AUTO_ACT_TRIGS={
 pause_ad:['ad'],resume_ad:['ad_scale'],edit_budget:['ad','ad_scale'],
 reprice:['price'],adjust_stock:['stock','cover'],supply_draft:['fbo','cover'],
 archive_product:['reject','ctr'],campaign_enroll:['campaign'],
 approve_discount:['disc'],accept_return:['retdec'],
 retry_publish:['publish'],requery_publish:['publish'],notify:[]
}
const ozAutoActApplies=(k,trig)=>{const t=OZ_AUTO_ACT_TRIGS[k]||[];return !t.length||t.includes(trig)}
const ozAutoActTriggerTxt=k=>{const t=OZ_AUTO_ACT_TRIGS[k]||[];return t.length?t.map(x=>OZ_AUTO_TRIG[x].label).join(' / '):'全部触发源'}
const OZ_AUTO_CAP={auto:['可全自动','on'],confirm:['需确认','warn'],notify:['仅提醒','info'],manual:['不开放（仅人工）','off']}
const OZ_AUTO_LIB_MODS=['广告投放','在线商品','商品发布','营销活动','订单履约','仓储供货','财务对账','客户运营','店铺与授权','通用']
// 动作库与能力边界：覆盖 Ozon 各模块原子能力，并严格区分「引擎已接入」与「仅目录 / 仅卖家中心入口」
const OZ_AUTO_LIB=[
 ['暂停低效广告活动','广告投放','本地模拟 · 写接口待核对','auto','全自动（止损）/ 需确认','AR-1001 广告止损'],
 ['调整周预算（止损下调 / 放量上调）','广告投放','本地模拟 · 写接口待核对','confirm','需确认','AR-1001 广告止损 · AR-1002 广告放量扩投'],
 ['调整出价 / ДРР 目标','广告投放','本地模拟 · 写接口待核对','confirm','需确认','未启用'],
 ['恢复已暂停的广告活动','广告投放','本地模拟 · 写接口待核对','confirm','需确认','AR-1002 广告放量扩投（已暂停且达标可恢复）'],
 ['新建 / 复制广告活动','广告投放','本地模拟 · 写接口待核对','confirm','需确认（涉及扣费，不自动创建）','未启用'],
 ['未授权 Performance API 店铺投放','广告投放','Performance API（独立凭证 Client-Id + Client Secret）','manual','不开放（需先人工授权）','AR-1001 跳过'],
 ['按守护价改价','在线商品','Seller API /v1/product/import/prices（受促销限制 minPrice）','confirm','需确认','AR-1005 价格指数守护'],
 ['补货改库存（卖家仓 / 合作仓）','在线商品','Seller API /v2/products/stocks','confirm','需确认','AR-1003 低库存补货 · AR-1009 按可售天数补货'],
 ['修改 FBO 仓库存','在线商品','FBO 仓库存由 Ozon 平台管理，卖家不可改','manual','不开放（仅可查看）','AR-1003 护栏跳过'],
 ['修改商品卡资料（名称 / 类目 / 属性 / 图片）','在线商品','Seller API /v3/product/import（重新进入审核）','confirm','需确认','未启用'],
 ['归档 / 下架商品','在线商品','Seller API /v1/product/archive · /v1/product/unarchive','confirm','需确认（影响曝光，不允许全自动）','AR-1020 审核被拒清理'],
 ['删除商品','在线商品','—（高风险，仅人工在卖家后台处理）','manual','不开放（仅人工）','未启用'],
 ['重新提交发布失败任务','商品发布','Seller API /v3/product/import（仅该任务，草稿需预检通过）','confirm','需确认','AR-1008 发布失败自愈'],
 ['重新查询发布结果','商品发布','Seller API /v1/product/import/info','notify','仅提醒（待核实先查后重试）','AR-1008 发布失败自愈'],
 ['修复草稿缺字段','商品发布','—（字段缺失需人工补全）','notify','仅提醒','未启用'],
 ['推送导入任务 / 新建发布任务','商品发布','Seller API /v3/product/import','confirm','需确认','未启用'],
 ['生成 FBO / FBP 供货单草稿','仓储供货','Seller API /v1/draft/direct/create · /v1/fbp/draft/direct/create（只生成草稿）','confirm','需确认（只生成草稿，不提交）','AR-1004 FBO 低库存补货 · AR-1009 按可售天数补货'],
 ['预约供货时间窗 / 转供货单','仓储供货','Seller API /v2/supply-order/timeslot/list · /v1/supply-order/timeslot/update · /v2/draft/supply/create','confirm','需确认','未启用'],
 ['编辑供货单商品清单','仓储供货','Seller API /v1/supply-order/content/update/validation · /v1/supply-order/content/update','confirm','需确认（改清单后需重新核对货位与时间窗）','未启用'],
 ['取消供货单','仓储供货','Seller API /v1/supply-order/cancel · /v1/supply-order/cancel/status','confirm','需确认（不可恢复）','未启用'],
 ['修改仓库截单时间','仓储供货','Tengo 本地配置','confirm','需确认','未启用'],
 ['参加平台活动（报名 / 加入商品）','营销活动 · 平台活动','Seller API /v1/actions/candidates · products/activate','confirm','需确认（活动价需 ≥ 促销限制）','AR-1014 平台活动自动报名'],
 ['维护自动加入清单（自动加入 / 取消）','营销活动 · 平台活动','Seller API /v1/actions/auto-add/products/update · delete','confirm','需确认','未启用'],
 ['同意 / 驳回折扣申请','营销活动 · 平台活动','Seller API /v1/actions/discounts-task/approve · decline','confirm','需确认（同意即改价）','已接入「同意折扣申请」（驳回需填原因，仍人工）'],
 ['折扣申请待处理提醒','营销活动 · 平台活动','Seller API /v1/actions/discounts-task/list（只读）','notify','仅提醒（超时平台自动关闭）','AR-1013 折扣申请超时提醒'],
 ['创建我的促销（折扣 / 促销码 / 多级满额等）','营销活动 · 我的促销','Seller API /v1/seller-actions/create/*','confirm','需确认','未启用'],
 ['暂停 / 结束 / 归档我的促销','营销活动 · 我的促销','Seller API /v1/seller-actions/change-activity · archive','confirm','需确认','未启用'],
 ['批量报名策略运行一轮','平台活动 · 批量策略','Tengo 本地策略编排 /v1/actions/products/activate · /v1/seller-actions/products/add','auto','半自动 / 本地模拟','未启用'],
 ['创建 / 停用促销码','营销活动 · 促销码','Seller API /v1/seller-actions/create/voucher · change-activity','confirm','需确认','未启用'],
 ['履约超时提醒（待组装 / 待交运）','订单履约','Seller API /v3/posting/fbs/list 状态聚合','notify','仅提醒','AR-1010 履约超时提醒'],
 ['退货待决策超时提醒','订单履约','Seller API /v2/returns/rfbs/list（只读）','notify','仅提醒（拒绝计入错误指数）','AR-1011 退货决策超时提醒'],
 ['店铺错误指数预警','订单履约','Seller API /v1/rating/summary（只读）','notify','仅提醒','AR-1012 错误指数预警'],
 ['批量打包 / 交运货件','订单履约','Seller API /v4/posting/fbs/ship · /v2/posting/fbs/act/create','confirm','需确认（履约动作不自动）','未启用'],
 ['接受 / 拒绝货件','订单履约','Seller API /v2/posting/fbs/act/...（rFBS 接受 / 拒绝）','confirm','需确认（拒绝计入错误指数）','未启用'],
 ['处理退货（接受 / 拒绝）','订单履约','Seller API /v2/returns/reject','confirm','需确认','已接入「接受退货」（拒绝需填原因，仍人工）'],
 ['对账差异 / 结算提醒','财务对账','Seller API /v1/finance/accrual/by-day · /v1/finance/balance','notify','仅提醒（资金不动账）','AR-1015 财务差异与结算提醒'],
 ['改价失败 / 价格指数异常提醒','财务对账','—','notify','仅提醒','未启用'],
 ['财务调账 / 划转 / 提现','财务对账','仅卖家后台','manual','不开放（仅人工）','未启用'],
 ['差评提醒','客户运营 · 评价管理','Seller API /v1/review/list（只读）','notify','仅提醒','AR-1006 差评提醒'],
 ['回复评价','客户运营 · 评价管理','Seller API /v1/review/comment/create','confirm','需确认（话术需人工确认）','未启用'],
 ['回答买家提问','客户运营 · 买家问答','Seller API /v1/question/answer/create','confirm','需确认','未启用'],
 ['发送买家消息','客户运营 · 买家聊天','Seller API /v1/chat/send/message','confirm','需确认','未启用'],
 ['客服超时提醒（聊天待回复 / 问答未回答）','客户运营 · 客服时效','Seller API /v3/chat/list · /v1/question/list（只读）','notify','仅提醒','AR-1007 客服超时提醒'],
 ['店铺 API Key 到期提醒','店铺与授权','Client-Id + Api-Key 有效期','notify','仅提醒（自动化不做授权）','AR-1016 凭证到期提醒'],
 ['Performance API 授权失效提醒','店铺与授权','Performance API 独立凭证','notify','仅提醒（自动化不做授权）','AR-1016 凭证到期提醒'],
 ['审核被拒商品提醒','在线商品','Seller API /v3/product/info/list（只读）','notify','仅提醒（改资料需人工）','AR-1017 审核被拒提醒'],
 ['低点击率商品提醒','在线商品','Seller API /v1/search-queries/*（需 Premium Pro）','notify','仅提醒','AR-1018 低点击率提醒'],
 ['生成提醒 / 待办','通用','无平台写入（写入提醒中心，可标记已读）','notify','仅提醒','AR-1001 ~ AR-1020'],
 ['日报 / 周报摘要','通用','无平台写入','notify','仅提醒','AR-1019 每日经营摘要']
]
const OZ_AUTO_GUARD=[
 ['授权范围','待授权店铺（ozDb.disabled）不进入任何规则的执行范围；顶部「主体 / 市场 / 店铺」范围同时生效'],
 ['能力边界','仅有卖家中心入口的动作（FBO 仓库存、财务调账、授权等）与口径待核对的接口不执行，只标注原因或仅提醒，不做假接口'],
 ['动作编排','规则可从 13 个已接入引擎的原子动作里任意勾选、排序、组合（不限触发源），按动作链顺序逐个执行；对象不匹配的动作自动跳过并写明原因'],
 ['执行模式','含写动作（暂停 / 预算 / 改价 / 库存 / 供货草稿 / 归档 / 报名 / 发布重试）的规则至少需要「需确认」；「仅提醒」模式只执行提醒动作，写动作记为仅判定不落库'],
 ['执行上限','每轮最多处理 maxPerRun 个对象，超出部分记为「超出本轮上限」留到下一轮'],
 ['价格护栏','改价按当前售价 −8% 取整到 10₽，且不得低于促销限制 minPrice；已接近最低价转人工，不做全自动降价'],
 ['库存护栏','固定件数规则：补货只补卖家仓 / 合作仓到安全线 2 倍；FBO 仓库存由平台管理不可改，只生成供货单草稿。可售天数规则：可售天数 =渠道现货 ÷ 近 14 天日均销量，目标 = 日均 ×（备货提前期 + 安全天数），已有同商品供货单草稿幂等跳过'],
 ['广告护栏','未授权 Performance API 的店铺跳过；已结束活动不处理；放量单次最多 +20%'],
 ['人工确认','需确认动作都由管理员审批后才落库，可撤销与追溯；广告活动与「广告策略自动运行」同一活动当日互斥'],
 ['广告策略互斥','同一广告活动当日已被「广告策略自动运行」或「AI 自动化」任一方处理（暂停 / 调预算成功）后，另一方当日跳过并注明，不重复调整；两份执行记录都可追溯']
]
const OZ_AUTO_TONE={on:'#0e9384',info:'#005bff',warn:'#e08a1e',bad:'#d24343',off:'#7a869c',vio:'#7a5af8'}
const OZ_AUTO_KPI_ICO=[['已落动作','CircleCheck'],['成功','CircleCheck'],['失败','TriangleAlert'],['待人工','ShieldCheck'],['待确认','ShieldCheck'],['需确认','ShieldCheck'],['涉及店铺','Store'],['业务数据','Settings'],['未读','Inbox'],['提醒','Inbox'],['今日新增','Clock'],['巡检','ShieldCheck'],['已暂停','Clock'],['全自动','Sparkles'],['仅提醒','Inbox'],['护栏','ShieldCheck'],['不开放','ShieldCheck'],['原子','Library'],['执行','ListChecks'],['规则','Zap']]
// 统计卡：沿用经营概览的 hero KPI 视觉（强调色 + 图标徽标 + 着色数值）
const ozAutoStat=items=>`<div class="ozBizKpis ozAutoKpis">${items.map(([k,v,c,sub])=>{
 const tone=OZ_AUTO_TONE[c]?c:'info',ico=(OZ_AUTO_KPI_ICO.find(([kw])=>String(k).includes(kw))||[, 'Zap'])[1],val=typeof v==='number'?ozNum(v):esc(String(v))
 return `<div class="ozBizKpi static ozAutoKpi" style="--c:${OZ_AUTO_TONE[tone]}"><span class="ozBizKpiHead"><i class="ozBizIco">${icon(ico)}</i><small>${esc(k)}</small></span><strong>${val}</strong>${sub?`<span class="ozAutoKpiSub" title="${esc(String(sub))}">${esc(String(sub))}</span>`:''}</div>`}).join('')}</div>`
const ozAutoModeBadge=m=>{const [lb,cls]=OZ_AUTO_MODE[m]||OZ_AUTO_MODE.auto;return `<span class="ozM2Badge ${cls}">${lb}</span>`}
const ozAutoPill=(label,cls)=>`<span class="autoPill ${cls||''}">${esc(label)}</span>`
const ozAutoRunSt=st=>ozAutoPill(st,{'成功':'on','部分成功':'warn','待确认':'warn','仅判定':'info','已跳过':'off','已撤销':'off','已驳回':'off','失败':'bad'}[st]||'off')
const ozAutoActChips=rule=>((rule.actions||[]).map((k,i)=>OZ_AUTO_ACT[k]?`<span class="autoChip" title="${esc(OZ_AUTO_ACT[k].api)}"><i>${i+1}</i>${esc(ozAutoActLabel(k,rule))}</span>`:'').filter(Boolean).join('<i class="autoArrow">→</i>'))
const ozAutoRuleScopeTxt=r=>(r.shops==='all'||!r.shops||!r.shops.length)?'全部已授权店铺':(Array.isArray(r.shops)?r.shops:[r.shops]).map(i=>ozShop(i).short).join('、')
const ozAutoRunBrief=run=>{const s=run.stats||{};return `<span class="autoBrief"><b>${s.success||0}</b> 成功${s.skipped?' · <b>'+s.skipped+'</b> 跳过':''}${s.pending?' · <b>'+s.pending+'</b> 待确认':''}${s.failed?' · <b>'+s.failed+'</b> 失败':''}${s.only?' · <b>'+s.only+'</b> 仅判定':''}${s.rejected?' · <b>'+s.rejected+'</b> 已驳回':''}</span>`}

// ---------- 数据：ozDb.automation = {rules, runs, notices, seq}（懒初始化 + 旧缓存按 id 补齐规则） ----------
const OZ_AUTO_RULES_SEED=()=>[
 {id:'AR-1001',name:'广告止损',trig:'ad',thr:2.8,maxPerRun:3,actions:['pause_ad','notify'],mode:'confirm',status:'运行中',shops:'all',createdAt:'2026-12-15 10:00',createdBy:'u1'},
 {id:'AR-1002',name:'广告放量扩投',trig:'ad_scale',thr:4,maxPerRun:3,actions:['edit_budget','notify'],mode:'confirm',status:'运行中',shops:'all',createdAt:'2026-12-15 10:20',createdBy:'u1'},
 {id:'AR-1003',name:'低库存补货',trig:'stock',thr:20,maxPerRun:5,actions:['adjust_stock','notify'],mode:'confirm',status:'运行中',shops:'all',createdAt:'2026-12-15 10:40',createdBy:'u1'},
 {id:'AR-1004',name:'FBO 低库存补货',trig:'fbo',thr:30,maxPerRun:5,actions:['supply_draft','notify'],mode:'confirm',status:'运行中',shops:'all',createdAt:'2026-12-15 11:00',createdBy:'u1'},
 {id:'AR-1005',name:'价格指数守护',trig:'price',thr:1.3,maxPerRun:10,actions:['reprice','notify'],mode:'confirm',status:'运行中',shops:'all',createdAt:'2026-12-15 11:20',createdBy:'u2'},
 {id:'AR-1006',name:'差评提醒',trig:'review',thr:3,maxPerRun:10,actions:['notify'],mode:'notify',status:'运行中',shops:'all',createdAt:'2026-12-15 11:40',createdBy:'u2'},
 {id:'AR-1007',name:'客服超时提醒',trig:'chat',thr:24,maxPerRun:10,actions:['notify'],mode:'notify',status:'运行中',shops:'all',createdAt:'2026-12-15 12:00',createdBy:'u2'},
 {id:'AR-1008',name:'发布失败自愈',trig:'publish',thr:1,maxPerRun:5,actions:['retry_publish','notify'],mode:'confirm',status:'运行中',shops:'all',createdAt:'2026-12-15 12:20',createdBy:'u1'},
 {id:'AR-1009',name:'按可售天数补货',trig:'cover',thr:7,maxPerRun:5,actions:['supply_draft','adjust_stock','notify'],mode:'confirm',status:'运行中',shops:'all',createdAt:'2026-12-16 14:20',createdBy:'u1'},
 {id:'AR-1010',name:'履约超时提醒',trig:'fulfil',thr:4,maxPerRun:10,actions:['notify'],mode:'notify',status:'运行中',shops:'all',createdAt:'2026-12-16 15:00',createdBy:'u1'},
 {id:'AR-1011',name:'退货决策超时提醒',trig:'retdec',thr:1,maxPerRun:5,actions:['notify'],mode:'notify',status:'运行中',shops:'all',createdAt:'2026-12-16 15:00',createdBy:'u1'},
 {id:'AR-1012',name:'错误指数预警',trig:'erridx',thr:0.035,maxPerRun:3,actions:['notify'],mode:'notify',status:'运行中',shops:'all',createdAt:'2026-12-16 15:00',createdBy:'u2'},
 {id:'AR-1013',name:'折扣申请超时提醒',trig:'disc',thr:4,maxPerRun:5,actions:['notify'],mode:'notify',status:'运行中',shops:'all',createdAt:'2026-12-16 15:00',createdBy:'u2'},
 {id:'AR-1014',name:'平台活动自动报名',trig:'campaign',thr:5,maxPerRun:3,actions:['campaign_enroll','notify'],mode:'confirm',status:'运行中',shops:'all',createdAt:'2026-12-16 15:00',createdBy:'u1'},
 {id:'AR-1015',name:'财务差异与结算提醒',trig:'fin',thr:1,maxPerRun:10,actions:['notify'],mode:'notify',status:'运行中',shops:'all',createdAt:'2026-12-16 15:00',createdBy:'u1'},
 {id:'AR-1016',name:'凭证到期提醒',trig:'key',thr:30,maxPerRun:5,actions:['notify'],mode:'notify',status:'运行中',shops:'all',createdAt:'2026-12-16 15:00',createdBy:'u1'},
 {id:'AR-1017',name:'审核被拒提醒',trig:'reject',thr:1,maxPerRun:10,actions:['notify'],mode:'notify',status:'运行中',shops:'all',createdAt:'2026-12-16 15:00',createdBy:'u2'},
 {id:'AR-1018',name:'低点击率提醒',trig:'ctr',thr:1.5,maxPerRun:5,actions:['notify'],mode:'notify',status:'运行中',shops:'all',createdAt:'2026-12-16 15:00',createdBy:'u2'},
 {id:'AR-1019',name:'每日经营摘要',trig:'digest',thr:14,maxPerRun:5,actions:['notify'],mode:'auto',status:'运行中',shops:'all',createdAt:'2026-12-16 15:00',createdBy:'u1'},
 {id:'AR-1020',name:'审核被拒清理',trig:'reject',thr:1,maxPerRun:5,actions:['archive_product','notify'],mode:'confirm',status:'运行中',shops:'all',createdAt:'2026-12-16 16:00',createdBy:'u1'}
]
const ozAutoNormRule=r=>{
 r.actions=(Array.isArray(r.actions)?r.actions:[]).filter(k=>OZ_AUTO_ACT[k])
 if(!r.actions.length)r.actions=((OZ_AUTO_TRIG[r.trig]||OZ_AUTO_TRIG.ad).acts||['notify']).slice()
 if(!OZ_AUTO_MODE[r.mode])r.mode='confirm'
 if(!r.shops)r.shops='all'
 if(!(+r.maxPerRun>0))r.maxPerRun=(OZ_AUTO_TRIG[r.trig]||OZ_AUTO_TRIG.ad).max||5
 if(r.params&&typeof r.params==='object'){const np={};Object.keys(OZ_AUTO_PARAM).forEach(k=>{const P=OZ_AUTO_PARAM[k],cur=r.params[k];if(r.actions.includes(k)&&cur&&cur[P.key]!=null){const v=ozAutoParamClamp(k,cur[P.key]);if(v!==P.def)np[k]={[P.key]:v}}});if(Object.keys(np).length)r.params=np;else delete r.params}else delete r.params
 return r
}
function ozAutoDb(){
 if(!ozDb.automation||!Array.isArray(ozDb.automation.rules)||!ozDb.automation.rules.length){
  ozDb.automation=ozAutoSeed()
  return ozDb.automation
 }
 const A=ozDb.automation
 if(!Array.isArray(A.runs))A.runs=[]
 if(!Array.isArray(A.notices))A.notices=[]
 if(!A.seq||typeof A.seq!=='object')A.seq={rule:1021,run:9100,notice:100}
 const ids=new Set(A.rules.map(r=>r.id))
 OZ_AUTO_RULES_SEED().forEach(r=>{if(!ids.has(r.id))A.rules.push(r)})
 A.rules.forEach(ozAutoNormRule)
 const maxNo=re=>(A.runs||[]).reduce((m,x)=>{const t=String(x.id||'').match(re);return t?Math.max(m,+t[1]):m},0)
 A.seq.rule=Math.max(+A.seq.rule||0,1021)
 A.seq.run=Math.max(+A.seq.run||0,9100,maxNo(/^RUN-(\d+)$/))
 A.seq.notice=Math.max(+A.seq.notice||0,100)
 return A
}
const ozAutoUnread=()=>(ozAutoDb().notices||[]).filter(n=>!n.read).length
const ozAutoRuleRuns=rid=>(ozAutoDb().runs||[]).filter(r=>r.ruleId===rid).slice().sort((a,b)=>String(b.at).localeCompare(String(a.at))||String(b.id).localeCompare(String(a.id)))
const ozAutoPendingRuns=()=>(ozAutoDb().runs||[]).filter(r=>!r.undone&&(r.steps||[]).some(s=>s.result==='待确认'))
const ozAutoPendingCount=()=>ozAutoPendingRuns().reduce((n,r)=>n+r.steps.filter(s=>s.result==='待确认').length,0)
function ozAutoRunStats(runs){
 const c={success:0,skipped:0,pending:0,failed:0,only:0,rejected:0}
 runs.forEach(r=>(r.steps||[]).forEach(s=>{if(s.result==='成功')c.success++;else if(s.result==='跳过')c.skipped++;else if(s.result==='待确认')c.pending++;else if(s.result==='失败')c.failed++;else if(s.result==='仅判定')c.only++;else if(s.result==='已驳回')c.rejected++}))
 return c
}
const ozAutoShops=(rule,allScope)=>allScope?ozonShops():ozScoped().filter(s=>rule.shops==='all'||!rule.shops||(rule.shops||[]).includes(s.i))
const ozAutoTriggerTxt=r=>{const T=OZ_AUTO_TRIG[r.trig]||OZ_AUTO_TRIG.stock;return `${T.label} · ${T.thrLabel} ${r.thr}${T.unit||''}`}
const ozAutoRuleCondTxt=r=>{const T=OZ_AUTO_TRIG[r.trig]||OZ_AUTO_TRIG.stock;return `${T.thrLabel} ${r.thr}${T.unit||''} · 每轮最多 ${r.maxPerRun} 个`}
function ozAutoRunTriggerTxt(r){
 const t={ad:'定时巡检 · 14 天 ROAS < '+r.thr,ad_scale:'定时巡检 · 14 天 ROAS ≥ '+r.thr,stock:'定时巡检 · 卖家仓库存 ≤ '+r.thr+' 件',fbo:'定时巡检 · FBO 库存 ≤ '+r.thr+' 件',cover:'定时巡检 · 可售天数 ≤ '+r.thr+' 天（渠道现货，不含在途）',price:'定时巡检 · 价格指数 ≥ '+r.thr,review:'定时巡检 · 评分 ≤ '+r.thr+' 星',chat:'定时巡检 · 客服超时 '+r.thr+' 小时',publish:'发布任务失败事件 · 重试 ≤ '+r.thr+' 次',fulfil:'定时巡检 · 履约剩余时间 ≤ '+r.thr+' 小时或已逾期',retdec:'定时巡检 · 退货待决策 ≥ '+r.thr+' 天',erridx:'定时巡检 · 错误指数 ≥ '+(r.thr*100).toFixed(1)+'%',disc:'定时巡检 · 折扣申请待处理 ≥ '+r.thr+' 小时',campaign:'定时巡检 · 距活动开始 ≤ '+r.thr+' 天',fin:'定时巡检 · 结算异常 / 应计差异待核查',key:'定时巡检 · 凭证到期 ≤ '+r.thr+' 天或未授权',reject:'定时巡检 · 审核被拒商品',ctr:'定时巡检 · 搜索 CTR < '+r.thr+'%',digest:'定时巡检 · 每日经营摘要（近 '+r.thr+' 天）'}
 return t[r.trig]||'定时巡检 · 每 30 分钟'
}
const ozAutoCampRoas=c=>c.spend>0?c.revenue/c.spend:0
const ozAutoSellerKeys=p=>Object.keys(p.stocks||{}).filter(k=>['FBS','rFBS'].includes(k))
const ozAutoSellerStock=p=>ozAutoSellerKeys(p).reduce((n,k)=>n+(+p.stocks[k]||0),0)
// 演示日 2026-12-16 15:00 为「现在」：折扣申请等待时长、距活动开始 / 凭证到期天数都按这个基准算
const OZ_AUTO_AT=Date.UTC(2026,11,16,15,0)
const ozAutoMinAgo=s=>{const m=String(s||'').match(/(\d{1,2})-(\d{1,2})\s+(\d{1,2}):(\d{2})/);return m?Math.max(0,Math.round((OZ_AUTO_AT-Date.UTC(2026,+m[1]-1,+m[2],+m[3],+m[4]))/60000)):null}
const ozAutoDayAgo=s=>{const m=String(s||'').match(/(\d{1,2})-(\d{1,2})/);return m?Math.round((OZ_AUTO_AT-Date.UTC(2026,+m[1]-1,+m[2]))/86400000):null}
const ozAutoDaysTo=s=>{const m=String(s||'').match(/(\d{4})-(\d{1,2})-(\d{1,2})/)||String(s||'').match(/(\d{1,2})-(\d{1,2})/);if(!m)return null;return m.length===4?Math.round((Date.UTC(+m[1],+m[2]-1,+m[3])-OZ_AUTO_AT)/86400000):Math.round((Date.UTC(2026,+m[1]-1,+m[2])-OZ_AUTO_AT)/86400000)}
// 互斥：同一广告活动当日已被广告策略自动运行处理（自动运行记录 changes 里有该活动 ID）
function ozAutoAsHandled(id){
 const list=(ozDb.adStrategies||[]).filter(s=>s.lastAuto===OZ_AUTO_DAY&&(s.runs||[])[0]&&s.runs[0].trigger==='自动')
 for(const s of list)if((s.runs[0].changes||[]).some(ch=>String(ch).indexOf(id+' ')===0))return s.id
 return ''
}
// 提醒同步：把一轮里结果为「成功」且属于提醒的步骤写入提醒中心（按 执行 ID + 对象 去重）
function ozAutoSyncNotices(run){
 const A=ozAutoDb()
 ;(run.steps||[]).forEach(st=>{
  if(st.result!=='成功'||!((st.plan&&st.plan.kind==='notify')||st.actKey==='notify'))return
  const key=run.id+'|'+st.actKey+'|'+st.tid
  if(A.notices.some(n=>n.key===key))return
  A.notices.unshift({id:'NT-'+(++A.seq.notice),key,at:run.at,ruleId:run.ruleId,ruleName:run.ruleName,shop:st.shop,target:st.target,text:(st.plan&&st.plan.text)||st.detail||st.act,read:false})
 })
}
// 每日自动巡检：每个演示日首次进入 Ozon 时，对「运行中且今日未巡检」的规则各执行一轮并落提醒（幂等）
function ozAutoTick(){
 if(roleOf()==='只读')return 0
 const A=ozAutoDb(),due=A.rules.filter(r=>r.status==='运行中'&&r.lastAuto!==OZ_AUTO_DAY)
 if(!due.length)return 0
 const at=OZ_AUTO_DAY+' '+new Date().toTimeString().slice(0,5)
 due.forEach(r=>{
  const run=ozAutoExec(r,{trigger:'自动巡检（每日一次）',by:'系统调度',at})
  run.auto=true;A.runs.unshift(run);r.lastAuto=OZ_AUTO_DAY;ozAutoSyncNotices(run)
 })
 ozSave();return due.length
}

// ---------- 原子动作的落地方案：由命中对象 ctx 决定怎么执行，不适用返回护栏原因 ----------
function ozAutoActPlan(k,h,rule){
 const a=OZ_AUTO_ACT[k],c=h.ctx||{}
 if(k==='notify')return {plan:{kind:'notify',text:c.notice||`${rule.name}：${h.target} · ${h.reason}`},detail:'仅提醒；写入提醒中心，不改业务数据'}
 if(k==='pause_ad'){
  const cp=c.camp;if(!cp)return {guard:'该对象不是广告活动，无法暂停'}
  if(cp.status==='已暂停')return {guard:'活动已是「已暂停」（幂等跳过）'}
  if(cp.status!=='运行中')return {guard:`活动当前为「${cp.status}」，不可暂停`}
  if(ozAdBlocked(cp))return {guard:'活动含不可售 / 未上架商品，请先核查库存与审核结果'}
  return {act:`暂停广告活动 ${cp.id}`,plan:{kind:'pause_ad',campaignId:cp.id},detail:`${cp.name} · 周预算 ${ozMoney(cp.budget)} · 当前运行中`}
 }
 if(k==='resume_ad'){
  const cp=c.camp;if(!cp)return {guard:'该对象不是广告活动，无法恢复'}
  if(cp.status!=='已暂停')return {guard:`活动当前为「${cp.status}」，只有已暂停活动可以恢复`}
  if(ozAdBlocked(cp))return {guard:'活动含不可售 / 未上架商品，恢复后也无法得到展示'}
  return {act:`恢复广告活动 ${cp.id}`,plan:{kind:'resume_ad',campaignId:cp.id},detail:`${cp.name} · 周预算 ${ozMoney(cp.budget)} · 已暂停 → 运行中`}
 }
 if(k==='edit_budget'){
  const cp=c.camp;if(!cp)return {guard:'该对象不是广告活动，无法调整预算'}
  if(!(cp.budget>0))return {guard:'活动周预算为 0，无法调整'}
  if(cp.status==='已结束')return {guard:'已结束的活动不可调整预算'}
  const pct=ozAutoParam(rule,'edit_budget')
  if(rule.trig==='ad'){
   const to=Math.max(ozAdMin(cp),Math.round(cp.budget*(1-pct/100)))
   if(to>=cp.budget)return {guard:`周预算已达最低值 ${ozMoney(cp.budget)}，无法再下调`}
   return {act:`下调周预算 ${ozMoney(cp.budget)} → ${ozMoney(to)}（−${pct}%）`,plan:{kind:'budget',campaignId:cp.id,from:cp.budget,to},detail:`周预算 −${pct}%（规则参数；ROAS 低于下限先降速，不直接停投）`}
  }
  const to=Math.round(cp.budget*(1+pct/100))
  return {act:`上调周预算 ${ozMoney(cp.budget)} → ${ozMoney(to)}（+${pct}%）`,plan:{kind:'budget',campaignId:cp.id,from:cp.budget,to},detail:`周预算 +${pct}%（规则参数；14 天 ROAS ${(c.roas||0).toFixed(2)} 达标）`}
 }
 if(k==='reprice'){
  const pd=c.prod;if(!pd)return {guard:'该对象不是商品卡，无法改价'}
  const pct=ozAutoParam(rule,'reprice'),to=Math.max(pd.minPrice||0,Math.round(pd.price*(1-pct/100)/10)*10)
  if(to>=pd.price)return {guard:`按 −${pct}% 调整已触及促销限制（最低价 ${ozMoney(pd.minPrice)}），无法再降，需人工定价`}
  return {act:`改价 ${ozMoney(pd.price)} → ${ozMoney(to)}（−${pct}%）`,plan:{kind:'reprice',shop:pd.shop,offerId:pd.offerId,from:pd.price,to},detail:`按当前售价下调 ${pct}%（规则参数）取整到 10₽，不低于促销限制 ${ozMoney(pd.minPrice)}`}
 }
 if(k==='adjust_stock'){
  const pd=c.prod;if(!pd)return {guard:'该对象不是商品卡，无法补货'}
  if(!c.adjustWh||c.adjustTo==null)return {guard:'该对象没有可补货的卖家仓 / 合作仓（FBO 仓库存由平台管理，请改用「生成供货单草稿」）'}
  if(c.adjustTo<=c.adjustFrom)return {guard:`库存 ${c.adjustFrom} 已达目标 ${c.adjustTo} 件（幂等跳过）`}
  return {act:`补货 ${c.adjustFrom} → ${c.adjustTo} 件（${c.adjustWh}）`,plan:{kind:'stock',shop:pd.shop,offerId:pd.offerId,wh:c.adjustWh,from:c.adjustFrom,to:c.adjustTo},detail:c.adjustDetail||''}
 }
 if(k==='supply_draft'){
  const pd=c.prod;if(!pd)return {guard:'该对象不是商品卡，无法生成供货单草稿'}
  if(c.supplyDup)return {guard:c.supplyDup}
  if(!c.supplyWh||!c.supplyUnits)return {guard:'该对象不涉及平台仓（FBO / FBP），无需生成供货单草稿'}
  return {act:`生成 ${c.supplyKind||'FBO'} 供货单草稿（${c.supplyUnits} 件）`,api:c.supplyKind==='FBP'?'Seller API /v1/fbp/draft/direct/create':'Seller API /v1/draft/direct/create',plan:{kind:'supply_draft',shop:pd.shop,offerId:pd.offerId,units:c.supplyUnits,wh:c.supplyWh},detail:c.supplyDetail||''}
 }
 if(k==='archive_product'){
  const pd=c.prod;if(!pd)return {guard:'该对象不是商品卡，无法归档'}
  if(!['已上架','被拒','草稿'].includes(pd.audit))return {guard:`商品卡当前状态「${pd.audit}」，不可归档`}
  return {act:`归档商品卡 ${pd.offerId}`,plan:{kind:'archive',shop:pd.shop,offerId:pd.offerId},detail:'归档走 /v1/product/archive：归档后不再对买家展示，可在「归档」状态里恢复上架'}
 }
 if(k==='campaign_enroll'){
  const pd=c.prod,ac=c.activity;if(!pd||!ac)return {guard:'该对象不是平台活动候选商品，无法报名'}
  if(ac.status==='已结束')return {guard:'活动已结束，不可报名'}
  return {act:`报名 ${ac.name}（活动价 ${ozMoney(c.ap)}）`,plan:{kind:'campaign_enroll',actionId:ac.id,shop:pd.shop,offerId:pd.offerId,actionName:ac.name,stock:c.stock},detail:`活动价 ${ozMoney(c.ap)} 不低于促销限制；活动库存 ${c.stock} 件（上限参数 ${ozAutoParam(rule,'campaign_enroll')} 件），报名后活动开始自动生效`}
 }
 if(k==='approve_discount'){
  const t=c.task;if(!t)return {guard:'该对象不是折扣申请，无法同意'}
  if(t.status!=='待处理')return {guard:`折扣申请当前为「${t.status}」，不是待处理（幂等跳过）`}
  const pd=ozDb.products.find(x=>x.shop===t.shop&&x.offerId===t.offerId);if(!pd)return {guard:'商品卡不存在，无法同意折扣申请'}
  if(!(t.reqPrice>0))return {guard:'建议价无效，无法同意折扣申请'}
  return {act:`同意折扣申请 ${t.id}（改价 ${ozMoney(pd.price)} → ${ozMoney(t.reqPrice)}）`,plan:{kind:'approve_discount',shop:t.shop,taskId:t.id,offerId:t.offerId,to:t.reqPrice},detail:`同意后 ${t.offerId} 改价到建议价 ${ozMoney(t.reqPrice)} 参加 ${t.from} ~ ${t.to} 活动（/v1/actions/discounts-task/approve）；可撤销回待处理与原价`}
 }
 if(k==='accept_return'){
  const r=c.task;if(!r)return {guard:'该对象不是退货单，无法接受'}
  if(!ozInScope(r.shop)||r.scheme!=='rFBS'||r.status!=='待决策')return {guard:`退货单当前为「${r.status}」，仅 rFBS 待决策退货可接受`}
  return {act:`接受退货 ${r.id}（退款 ${ozMoney(r.amount)}）`,plan:{kind:'accept_return',shop:r.shop,returnId:r.id},detail:'接受后进入「等待寄回」，等待买家实际寄回；与退货管理批量接受同口径，不触发退款 / 库存变动；可撤销'}
 }
 if(k==='retry_publish'){
  const t=c.task;if(!t)return {guard:'该对象不是发布任务，无法重新提交'}
  if(t.results)return {guard:'按 SKU 处理的任务请在发布记录确认失败项'}
  if(t.status!=='失败')return {guard:`任务当前为「${t.status}」，只有确认失败的任务可以重新提交（待核实先重新查询结果）`}
  return {act:`重新提交 ${t.id}（第 ${(+t.attempt||1)+1} 次）`,plan:{kind:'retry_publish',taskId:t.id,draftId:t.draftId},detail:`只重试这一条任务（${ozShop(t.shop).short}），复用草稿 ${t.draftId}`}
 }
 if(k==='requery_publish'){
  const t=c.task;if(!t)return {guard:'该对象不是发布任务，无法重新查询'}
  if(t.status!=='待核实')return {guard:`任务当前为「${t.status}」，只有结果「待核实」的任务需要重新查询`}
  return {act:`重新查询 ${t.id} 结果`,plan:{kind:'notify',text:`发布结果待核实：${t.id}（${ozShop(t.shop).short}）${t.name||t.offerId}，请到「商品管理 / 发布记录」重新查询结果，确认失败再重试`},detail:'仅提醒；不重复提交，避免重复创建商品卡'}
 }
 return {guard:'未识别的动作类型'}
}

// ---------- 规则判定：按触发类型扫描当前 Ozon 数据，产出命中对象（带 ctx），再按动作链逐个编排 ----------
function ozAutoCompose(rule,hits,cap,out){
 const acts=(Array.isArray(rule.actions)&&rule.actions.length?rule.actions:(OZ_AUTO_TRIG[rule.trig]||OZ_AUTO_TRIG.ad).acts).filter(k=>OZ_AUTO_ACT[k])
 let used=0
 hits.forEach(h=>{
  const base={shop:h.shop,target:h.target,tid:h.tid,reason:h.reason}
  const firstK=acts[0]||'notify'
  if(h.guard){out.steps.push({...base,act:ozAutoActLabel(firstK,rule),actKey:firstK,api:'—',plan:null,guard:h.guard});return}
  if(used>=cap){out.steps.push({...base,act:ozAutoActLabel(firstK,rule),actKey:firstK,api:'—',plan:null,guard:`超出本轮执行上限（${cap} 个），下一轮继续处理`});return}
  used++
  let n=0,firstGuard=''
  acts.forEach(k=>{
   const r=ozAutoActPlan(k,h,rule)
   if(r.guard){if(!firstGuard)firstGuard=r.guard;return}
   n++
   out.steps.push({...base,act:r.act||ozAutoActLabel(k,rule),actKey:k,api:r.api||OZ_AUTO_ACT[k].api,plan:r.plan||null,detail:r.detail||''})
  })
  if(!n)out.steps.push({...base,act:ozAutoActLabel(firstK,rule),actKey:firstK,api:'—',plan:null,guard:firstGuard||'所选动作均不适用于该对象'})
 })
}
function ozAutoEval(rule,allScope){
 const shops=ozAutoShops(rule,allScope),ids=shops.map(s=>s.i)
 const T=OZ_AUTO_TRIG[rule.trig]||OZ_AUTO_TRIG.stock
 const thr=+rule.thr||T.thr,cap=Math.max(1,+rule.maxPerRun||T.max)
 const out={scanned:0,steps:[]},hits=[]
 const prods=()=>ozDb.products.filter(p=>ids.includes(p.shop)&&p.audit==='已上架')
 if(rule.trig==='ad'||rule.trig==='ad_scale'){
  const want=rule.trig==='ad'?['运行中']:['运行中','已暂停']
  const cs=ozDb.campaigns.filter(c=>ids.includes(c.shop)&&ozAdAccess(c)&&ozCpc(c)&&want.includes(c.status))
  out.scanned=cs.length
  const rows=cs.filter(c=>c.spend>0).map(c=>({c,roas:ozAutoCampRoas(c)})).filter(x=>rule.trig==='ad'?x.roas<thr:x.roas>=thr).sort((a,b)=>b.c.spend-a.c.spend)
  rows.forEach(({c,roas})=>{
   const stPre=c.status==='运行中'?'':c.status+' · '
   const base={shop:c.shop,target:`${c.name}（${c.id}）`,tid:c.id,reason:stPre+(rule.trig==='ad'?`14 天 ROAS ${roas.toFixed(2)} < 下限 ${thr} · 花费 ${ozMoney(c.spend)} · 成交 ${ozMoney(c.revenue)}`:`14 天 ROAS ${roas.toFixed(2)} ≥ 达标线 ${thr} · 花费 ${ozMoney(c.spend)} · 成交 ${ozMoney(c.revenue)}`)}
   const asBy=ozAutoAsHandled(c.id)
   if(asBy)return hits.push({...base,guard:`当日已由广告策略自动运行 ${asBy} 处理（互斥跳过），同一活动当日不重复暂停 / 调预算`})
   if(!ozShop(c.shop).perf)return hits.push({...base,guard:'店铺未授权 Performance API，广告数据与操作不可用；请先到「公共 / 平台店铺」授权广告账户'})
   hits.push({...base,ctx:{camp:c,roas,notice:`${rule.trig==='ad'?'广告止损提醒':'广告放量提醒'}：${c.name}（${c.id}）14 天 ROAS ${roas.toFixed(2)}${rule.trig==='ad'?` < 下限 ${thr}`:` ≥ 达标线 ${thr}`}`}})
  })
 }else if(rule.trig==='stock'){
  const items=prods();out.scanned=items.length
  items.forEach(p=>{
   const keys=ozAutoSellerKeys(p)
   if(!keys.length)return
   const total=ozAutoSellerStock(p);if(total>thr)return
   const wh=keys.sort((a,b)=>(+p.stocks[b]||0)-(+p.stocks[a]||0))[0]
   const factor=ozAutoParam(rule,'adjust_stock'),to=Math.round(thr*factor)
   hits.push({shop:p.shop,target:`${p.name}（${p.offerId}）`,tid:ozPk(p),reason:`卖家仓可售库存 ${total} ≤ 安全线 ${thr}（${keys.map(k=>k+' '+p.stocks[k]).join(' · ')}）`,ctx:{prod:p,adjustWh:wh,adjustFrom:+p.stocks[wh],adjustTo:+p.stocks[wh]+to-total,adjustDetail:`按安全线 × ${factor} 倍补到 ${wh} 仓（${to} 件，+${to-total} 件）`,notice:`补货提醒：${esc(p.name)}（${esc(p.offerId)}）卖家仓库存 ${total} ≤ 安全线 ${thr}`}})
  })
 }else if(rule.trig==='fbo'){
  const items=prods().filter(p=>'FBO' in p.stocks);out.scanned=items.length
  items.forEach(p=>{
   const fbo=+p.stocks.FBO||0;if(fbo>thr)return
   const units=Math.max(20,thr*2-fbo)
   const dup=ozDb.supplies.some(s=>s.offerRef===p.offerId&&s.status==='草稿')
   const base={shop:p.shop,target:`${p.name}（${p.offerId}）`,tid:ozPk(p),reason:`FBO 仓库存 ${fbo} ≤ 安全线 ${thr}`}
   if(dup)return hits.push({...base,guard:'已有同商品供货单草稿（幂等跳过），请到「仓储与供货 / FBO供货单」预约时间窗'})
   hits.push({...base,ctx:{prod:p,supplyWh:p.shop===0?'WH-HOR':(ozWarehouses.find(w=>w.shop===p.shop&&w.kind==='FBO')||{}).id||'WH-HOR',supplyKind:'FBO',supplyUnits:units,supplyDetail:`FBO 库存低于安全线，草稿 ${units} 件待预约时间窗`,notice:`FBO 补货提醒：${esc(p.name)}（${esc(p.offerId)}）FBO 库存 ${fbo} ≤ 安全线 ${thr}`}})
  })
 }else if(rule.trig==='cover'){
  const cfg=typeof ozRestockCfg==='function'?ozRestockCfg():{lead:7,safe:7}
  const all=typeof ozRestockRows==='function'?ozRestockRows(shops,14):[]
  out.scanned=ozDb.products.filter(p=>ids.includes(p.shop)&&p.audit==='已上架').length
  all.filter(r=>r.daily>0&&r.cover!==null&&r.cover<=thr).sort((a,b)=>a.cover-b.cover||b.suggest-a.suggest).forEach(r=>{
   const p=r.p
   const base={shop:p.shop,target:`${p.name}（${p.offerId} · ${r.grp}）`,tid:ozPk(p)+'|'+r.grp,reason:`可售天数 ${r.cover.toFixed(1)} ≤ ${thr} 天（${r.grp}库存 ${r.stock} 件${r.transit?'，另有在途 '+r.transit+' 件，现货不含在途':''} ÷ 近 14 天日均 ${r.daily.toFixed(1)} 件）`}
   const notice=`补货提醒：${esc(p.name)}（${esc(p.offerId)}）${r.grp}可售天数 ${r.cover.toFixed(1)} ≤ ${thr} 天，建议补 ${r.suggest} 件`
   if(!r.suggest)return hits.push({...base,guard:'库存与在途已覆盖目标，不重复补货'})
   if(r.grp==='平台仓'){
    if(!r.whId)return hits.push({...base,guard:`该店铺没有可用的 ${r.whKind} 目的仓，无法生成供货单草稿`})
    const dup=ozDb.supplies.some(s=>s.status==='草稿'&&s.wh===r.whId&&(s.lines||[]).some(l=>l.offerId===p.offerId))
    if(dup)return hits.push({...base,guard:`已有该商品的 ${r.whKind} 供货单草稿（幂等跳过），请到「仓储与供货 / FBO供货单」转供货单并预约时间窗`})
    hits.push({...base,ctx:{prod:p,supplyWh:r.whId,supplyKind:r.whKind,supplyUnits:Math.max(1,r.suggest),supplyDetail:`按 日均 ${r.daily.toFixed(1)} 件 ×（备货 ${cfg.lead} 天 + 安全 ${cfg.safe} 天）− 库存 ${r.stock} − 在途 ${r.transit} 计算，草稿 ${Math.max(1,r.suggest)} 件待预约时间窗`,notice}})
   }else{
    hits.push({...base,ctx:{prod:p,adjustWh:r.stockKey,adjustFrom:Number(p.stocks[r.stockKey]),adjustTo:Number(p.stocks[r.stockKey])+r.suggest,adjustDetail:`按 日均 ${r.daily.toFixed(1)} 件 ×（备货 ${cfg.lead} 天 + 安全 ${cfg.safe} 天）− 当前 ${r.stockKey} 库存 ${r.stock}，补 ${r.suggest} 件`,notice}})
   }
  })
 }else if(rule.trig==='price'){
  const items=prods();out.scanned=items.length
  items.forEach(p=>{
   if(!(p.idx>=thr))return
   const to=Math.max(p.minPrice||0,Math.round(p.price*0.92/10)*10)
   const base={shop:p.shop,target:`${p.name}（${p.offerId}）`,tid:ozPk(p),reason:`价格指数 ${p.idx.toFixed(2)} ≥ 下限 ${thr} · 售价 ${ozMoney(p.price)} · 促销限制 ${ozMoney(p.minPrice)}`}
   if(to>=p.price)return hits.push({...base,guard:`已接近促销限制（最低价 ${ozMoney(p.minPrice)}），无法再降，需人工定价`})
   hits.push({...base,ctx:{prod:p,notice:`价格提醒：${esc(p.name)}（${esc(p.offerId)}）价格指数 ${p.idx.toFixed(2)} 不利，建议降至 ${ozMoney(to)}`}})
  })
 }else if(rule.trig==='review'){
  const list=ozDb.reviews.filter(r=>ids.includes(r.shop)&&!r.handled&&(+r.rating||5)<=thr);out.scanned=ozDb.reviews.filter(r=>ids.includes(r.shop)).length
  list.forEach(r=>hits.push({shop:r.shop,target:`${r.offerId} · ${r.rating}★`,tid:r.id,reason:`评分 ${r.rating}★ ≤ ${thr} 星 ·「${r.text}」`,ctx:{notice:`差评提醒：${r.id} · ${r.offerId} · ${r.rating}★ 「${esc(r.text)}」`}}))
 }else if(rule.trig==='chat'){
  const cs=ozDb.chats.filter(c=>ids.includes(c.shop)&&c.waitHours>=thr&&c.status==='待回复'),qs=ozDb.questions.filter(q=>ids.includes(q.shop)&&q.waitHours>=thr&&q.status==='未回答')
  out.scanned=ozDb.chats.filter(c=>ids.includes(c.shop)).length+ozDb.questions.filter(q=>ids.includes(q.shop)).length
  cs.forEach(c=>hits.push({shop:c.shop,target:`${c.buyer}（${c.id}）`,tid:c.id,reason:`聊天「${c.topic}」状态待回复（超时阈值 ${thr} 小时）`,ctx:{notice:`客服超时提醒：${c.id} · ${esc(c.buyer)}「${esc(c.topic)}」待回复`}}))
  qs.forEach(q=>hits.push({shop:q.shop,target:`${q.offerId}（${q.id}）`,tid:q.id,reason:`买家提问未回答（超时阈值 ${thr} 小时）·「${q.text}」`,ctx:{notice:`客服超时提醒：${q.id} · ${esc(q.offerId)} 买家提问未回答`}}))
 }else if(rule.trig==='publish'){
  const all=ozDb.publishTasks.filter(t=>ids.includes(t.shop));out.scanned=all.length
  all.filter(t=>['失败','待核实'].includes(t.status)).forEach(t=>{
   const att=+t.attempt||1
   const base={shop:t.shop,target:`${t.name||t.offerId} · ${t.id}`,tid:t.id,reason:`${t.status} · ${t.failReason||'—'}${t.errorCode?'（'+t.errorCode+'）':''} · 第 ${att} 次提交`}
   if(t.status==='待核实')return hits.push({...base,ctx:{task:t,notice:'发布结果待核实：'+t.id+'，请到「商品管理 / 发布记录」重新查询结果，确认失败再重试'}})
   const dr=t.draftId?ozDb.drafts.find(d=>d.id===t.draftId):null
   if(att>thr)return hits.push({...base,guard:`已达到最大重试次数（${thr} 次），转人工处理`})
   if(!dr)return hits.push({...base,guard:'原草稿已清理，无法重新提交：请到采集箱重新认领 / 新建草稿'})
   const errs=typeof ozDraftErrors==='function'?ozDraftErrors(dr):[]
   if(errs.length)return hits.push({...base,guard:`草稿预检还有 ${errs.length} 项待完善（${errs[0].label}），修好前不能重新发布`})
   hits.push({...base,ctx:{task:t,draft:dr,notice:`发布失败提醒：${t.id}（${ozShop(t.shop).short}）${t.name||t.offerId} 发布失败：${t.failReason||'—'}，请到「商品管理 / 发布记录」处理`}})
  })
 }else if(rule.trig==='fulfil'){
  const sts=['awaiting_packaging','awaiting_deliver','awaiting_approve'],nm={awaiting_packaging:'待组装',awaiting_deliver:'待交运',awaiting_approve:'待审核'}
  const all=ozDb.postings.filter(p=>ids.includes(p.shop)&&sts.includes(p.status));out.scanned=all.length
  const urg=p=>typeof ozUrgency==='function'?ozUrgency(p):(p.overdue?-1:Infinity)
  all.filter(p=>p.overdue||urg(p)<=thr*60).sort((a,b)=>urg(a)-urg(b)).forEach(p=>{
   hits.push({shop:p.shop,target:`${p.no} · ${(p.items||[]).map(i=>i.name).join('、')||'—'}`,tid:p.no,reason:`${nm[p.status]} · ${p.shipBy||'待处理'}（阈值 ${thr} 小时）`,ctx:{notice:`履约超时提醒：${p.no}（${ozShop(p.shop).short}）${p.shipBy||nm[p.status]}，请到「订单与履约 / 发货交接」优先处理`}})
  })
 }else if(rule.trig==='retdec'){
  const all=ozDb.returns.filter(r=>ids.includes(r.shop)&&r.status==='待决策');out.scanned=ozDb.returns.filter(r=>ids.includes(r.shop)).length
  all.map(r=>({r,age:ozAutoDayAgo(r.day)})).filter(x=>x.age!=null&&x.age>=thr).sort((a,b)=>b.age-a.age).forEach(({r,age})=>{
   hits.push({shop:r.shop,target:`${r.id} · 货件 ${r.posting}`,tid:r.id,reason:`待决策已 ${age} 天（≥ ${thr} 天）· ${r.reason} · 退款 ${ozMoney(r.amount)}`,ctx:{task:r,notice:`退货待决策提醒：${r.id}（${ozShop(r.shop).short}）货件 ${r.posting} 已等待 ${age} 天，退款 ${ozMoney(r.amount)}，请到「订单与履约 / 退货管理」接受或拒绝`}})
  })
 }else if(rule.trig==='erridx'){
  out.scanned=shops.length
  shops.filter(s=>(+s.errIndex||0)>=thr).forEach(s=>hits.push({shop:s.i,target:`店铺错误指数 · ${s.short}`,tid:'ERR-'+s.i,reason:`错误指数 ${((+s.errIndex||0)*100).toFixed(1)}% ≥ 下限 ${(thr*100).toFixed(1)}%（卖家原因取消 / 逾期发货占比）`,ctx:{notice:`错误指数预警：${s.short} 错误指数 ${((+s.errIndex||0)*100).toFixed(1)}% 超过 ${(thr*100).toFixed(1)}%，拖累评级与搜索权重；请到「订单与履约 / 发货交接」优先清理逾期货件`}}))
 }else if(rule.trig==='disc'){
  const all=ozDb.discountTasks.filter(t=>ids.includes(t.shop)&&t.status==='待处理');out.scanned=ozDb.discountTasks.filter(t=>ids.includes(t.shop)).length
  all.map(t=>({t,min:ozAutoMinAgo(t.created)})).filter(x=>x.min!=null&&x.min>=thr*60).sort((a,b)=>b.min-a.min).forEach(({t,min})=>{
   hits.push({shop:t.shop,target:`${t.id} · ${t.offerId}`,tid:t.id,reason:`待处理已 ${Math.floor(min/60)} 小时（≥ ${thr} 小时）· 建议价 ${ozMoney(t.reqPrice)} · 活动 ${t.from}~${t.to}`,ctx:{task:t,notice:`折扣申请超时提醒：${t.id} ${t.offerId} 建议价 ${ozMoney(t.reqPrice)} 已等待 ${Math.floor(min/60)} 小时，请到「营销活动 / 平台活动 / 折扣申请」同意或驳回`}})
  })
 }else if(rule.trig==='campaign'){
  const acts=ozDb.actions.filter(a=>a.status==='即将开始').filter(a=>{const d=ozAutoDaysTo(a.from);return d!=null&&d>=0&&d<=thr&&typeof ozActionCands==='function'})
  out.scanned=acts.reduce((n,a)=>n+ozActionCands(a).filter(c=>ids.includes(c.p.shop)&&c.p.audit==='已上架').length,0)
  acts.forEach(a=>{
   const days=ozAutoDaysTo(a.from)
   const cands=ozActionCands(a).filter(c=>ids.includes(c.p.shop)&&c.p.audit==='已上架'&&!c.joined&&!c.low).sort((x,y)=>(y.p.share||0)-(x.p.share||0)||y.p.price-x.p.price)
   cands.forEach(c=>{
    const p=c.p,capStk=ozAutoParam(rule,'campaign_enroll'),stk=Math.min(capStk,typeof ozStockOf==='function'?ozStockOf(p):capStk)
    hits.push({shop:p.shop,target:`${p.name}（${p.offerId}）→ ${a.name}`,tid:a.id+'|'+ozPk(p),reason:`活动 ${a.from}~${a.to}（${days} 天后开始）· 活动价 ${ozMoney(c.ap)}（现价 ${ozMoney(p.price)} · 促销限制 ${ozMoney(p.minPrice)}）· 折扣 ${Math.round((+a.discount||0)*100)}%${c.others.length?' · 同期：'+c.others.join('、')+'（与平台报名同口径，允许加入，叠加折扣由平台计算）':''}`,ctx:{prod:p,activity:a,ap:c.ap,stock:stk,notice:`平台活动报名提醒：${a.name}（${a.id}）即将开始，${esc(p.name)}（${esc(p.offerId)}）可报名，活动价 ${ozMoney(c.ap)}`}})
   })
  })
 }else if(rule.trig==='fin'){
  const pays=typeof ozFinPayments==='function'?ozFinPayments(false).filter(p=>ids.includes(p.shop)&&['有差异','待核对'].includes(p.stage)):[]
  const rec=typeof ozFinReconItems==='function'?ozFinReconItems(shops).filter(x=>x.status==='待核查'):[]
  out.scanned=pays.length+rec.length
  pays.forEach(p=>hits.push({shop:p.shop,target:`结算单 ${p.id}（${p.stage}）`,tid:p.id,reason:`${p.stage} · 金额 ${ozMoney(p.amount)}${p.diff?' · 回单差异 '+ozMoney(p.diff):''}${p.period?' · 账期 '+p.period:''}`,ctx:{notice:`结算提醒：${p.id}（${ozShop(p.shop).short}）${p.stage}，金额 ${ozMoney(p.amount)}${p.diff?'，回单差异 '+ozMoney(p.diff):''}，请到「财务对账 / 结算与提现」核对`}}))
  rec.forEach(x=>hits.push({shop:x.shop,target:`平台应计差异 ${x.day}`,tid:'REC-'+x.key,reason:`平台应计与账面差异 ${ozMoney(x.diff)} 待核查 · 账期日 ${x.day}`,ctx:{notice:`对账差异提醒：${ozShop(x.shop).short} ${x.day} 平台应计与账面差异 ${ozMoney(x.diff)} 待核查，请到「财务对账 / 对账中心」核销`}}))
 }else if(rule.trig==='key'){
  out.scanned=shops.length
  shops.forEach(s=>{
   const d=ozAutoDaysTo(s.keyExpire)
   if(s.apiKey&&d!==null&&d<=thr)hits.push({shop:s.i,target:`API Key · ${s.short}`,tid:'KEY-'+s.i,reason:`Api-Key 将于 ${s.keyExpire} 到期（剩余 ${Math.max(0,d)} 天，提前量 ${thr} 天）`,ctx:{notice:`凭证到期提醒：${s.short} API Key 将于 ${s.keyExpire} 到期（剩余 ${Math.max(0,d)} 天），请到「公共 / 平台店铺」重新生成 Key 并更新授权`}})
   if(!s.perf)hits.push({shop:s.i,target:`Performance API · ${s.short}`,tid:'PERF-'+s.i,reason:'未接入 Performance API（广告账户未授权），广告自动化规则无法覆盖该店',ctx:{notice:`授权提醒：${s.short} 未接入 Performance API，广告止损 / 放量等规则会跳过该店，请到「公共 / 平台店铺」授权广告账户`}})
  })
 }else if(rule.trig==='reject'){
  const all=ozDb.products.filter(p=>ids.includes(p.shop)&&p.audit==='被拒');out.scanned=ozDb.products.filter(p=>ids.includes(p.shop)).length
  all.forEach(p=>hits.push({shop:p.shop,target:`${p.name}（${p.offerId}）`,tid:ozPk(p),reason:`审核被拒${p.reject?' · '+p.reject:''}`,ctx:{prod:p,notice:`审核被拒提醒：${p.name}（${p.offerId}）审核被拒${p.reject?'：'+p.reject:''}，请到「商品管理 / 在线商品」修改资料后重新提交审核`}}))
 }else if(rule.trig==='ctr'){
  const of=typeof ozOfferTraffic==='function'?ozOfferTraffic(shops,14):{}
  const rows=[]
  Object.keys(of).forEach(offerId=>{
   const o=of[offerId],p=ozDb.products.find(x=>x.offerId===offerId&&ids.includes(x.shop)&&x.audit==='已上架')
   if(p&&o.imp>=1000&&o.ctr*100<thr)rows.push({p,o})
  })
  rows.sort((a,b)=>b.o.imp-a.o.imp);out.scanned=Object.keys(of).length
  rows.forEach(({p,o})=>hits.push({shop:p.shop,target:`${p.name}（${p.offerId}）`,tid:ozPk(p),reason:`近 14 天搜索曝光 ${o.imp} · 点击 ${o.clicks} · CTR ${(o.ctr*100).toFixed(2)}% < 下限 ${thr}%`,ctx:{prod:p,notice:`低点击率提醒：${p.name}（${p.offerId}）近 14 天搜索曝光 ${o.imp}、CTR ${(o.ctr*100).toFixed(2)}% 低于 ${thr}%，建议优化主图 / 标题 / 价格后再看流量`}}))
 }else if(rule.trig==='digest'){
  const n=Math.max(1,Math.round(thr));out.scanned=shops.length
  shops.forEach(s=>{
   const r=typeof ozReport==='function'?ozReport([s],n).now:null
   if(!r)return
   const txt=`每日经营摘要（${s.short} · 近 ${n} 天）：成交 ${ozMoney(r.gmv)} · 订单 ${r.orders} · 取消率 ${(r.cancelRate*100).toFixed(1)}% · 退款 ${ozMoney(r.refund)} · 广告花费 ${ozMoney(r.adSpend)} · ROAS ${r.roas?r.roas.toFixed(2):'—'} · 应计净额 ${ozMoney(r.revenue)}`
   hits.push({shop:s.i,target:`${s.short} · 近 ${n} 天经营摘要`,tid:'DIG-'+s.i+'-'+n,reason:`成交 ${ozMoney(r.gmv)} · 订单 ${r.orders} · ROAS ${r.roas?r.roas.toFixed(2):'—'} · 应计净额 ${ozMoney(r.revenue)}`,ctx:{notice:txt}})
  })
 }
 ozAutoCompose(rule,hits,cap,out)
 return out
}

// ---------- 执行与落库（只在确认 / 全自动时改本机数据） ----------
function ozAutoApply(st,rule){
 const p=st.plan||{}
 if(roleOf()==='只读'||(p.shop!=null&&!ozInScope(p.shop)))return {result:'跳过',reason:'角色或授权范围已变化'}
 if(p.kind==='pause_ad'){
  const c=ozDb.campaigns.find(x=>x.id===p.campaignId)
  if(!ozAdAccess(c)||!ozCpc(c))return {result:'跳过',reason:'仅支持当前授权范围内 CPC'}
  if(c.status!=='运行中')return {result:'跳过',reason:'活动当前为「'+c.status+'」，不是运行中（幂等跳过）'}
  const prev=c.status;c.status='已暂停';ozSave()
  return {result:'成功',snap:{prev},detail:'已暂停，原状态「'+prev+'」（本地模拟 · 写接口待核对）'}
 }
 if(p.kind==='resume_ad'){
  const c=ozDb.campaigns.find(x=>x.id===p.campaignId)
  if(!ozAdAccess(c)||!ozCpc(c))return {result:'跳过',reason:'仅支持当前授权范围内 CPC'}
  if(c.status!=='已暂停')return {result:'跳过',reason:'活动当前为「'+c.status+'」，不是已暂停（幂等跳过）'}
  if(ozAdBlocked(c))return {result:'跳过',reason:'活动含不可售 / 未上架商品'}
  const prev=c.status;c.status='运行中';ozSave()
  return {result:'成功',snap:{prev},detail:'已恢复投放（本地模拟 · 写接口待核对）'}
 }
 if(p.kind==='budget'){
  const c=ozDb.campaigns.find(x=>x.id===p.campaignId)
  if(!ozAdAccess(c)||!ozCpc(c))return {result:'跳过',reason:'仅支持当前授权范围内 CPC'}
  if(ozAdBlocked(c)||c.status!=='运行中'||p.from!==c.budget||!Number.isSafeInteger(p.to)||p.to<ozAdMin(c))return {result:'跳过',reason:'预算或状态已变化，请重新试算'}
  const prev=+c.budget||0
  if(prev===p.to)return {result:'跳过',reason:'周预算已是目标值（幂等跳过）'}
  c.budget=p.to;ozSave()
  return {result:'成功',snap:{prev},detail:`周预算已调整：${ozMoney(prev)} → ${ozMoney(p.to)}`}
 }
 if(p.kind==='reprice'){
  const pd=ozDb.products.find(x=>x.shop===p.shop&&x.offerId===p.offerId)
  if(!pd)return {result:'跳过',reason:'商品卡不存在'}
  const prev=+pd.price
  if(p.to<pd.minPrice)return {result:'跳过',reason:'目标价低于促销限制'}
  if(prev===p.to)return {result:'跳过',reason:'价格已是目标价（幂等跳过）'}
  pd.price=p.to;if(typeof ozPriceLogAdd==='function')ozPriceLogAdd(pd,prev,p.to,'自动化规则 '+rule.id);ozSave()
  return {result:'成功',snap:{prev},detail:`已改价：${ozMoney(prev)} → ${ozMoney(p.to)}（/v1/product/import/prices）`}
 }
 if(p.kind==='stock'){
  const pd=ozDb.products.find(x=>x.shop===p.shop&&x.offerId===p.offerId)
  if(!pd)return {result:'跳过',reason:'商品卡不存在'}
  if(!ozAutoSellerKeys(pd).includes(p.wh)||pd.audit!=='已上架')return {result:'跳过',reason:'仅允许已上架的 FBS / rFBS 卖家仓，平台仓请创建供货单'}
  if(!st.verified||roleOf()!=='管理员'||st.verified!==p.to||p.from!==Number(pd.stocks[p.wh]))return {result:'跳过',reason:'未核实实盘数量或仓位库存已变，未同步'}
  if(!(p.wh in pd.stocks))return {result:'跳过',reason:'商品没有 '+p.wh+' 仓位'}
  const prev=+pd.stocks[p.wh]||0
  if(prev>=p.to)return {result:'跳过',reason:`库存 ${prev} 已达目标（幂等跳过）`}
  pd.stocks[p.wh]=p.to
  if(!ozSave()){pd.stocks[p.wh]=prev;return {result:'失败',reason:'保存失败，库存已恢复'}}
  return {result:'成功',snap:{prev},detail:`${p.wh} 仓库存已补到 ${p.to} 件（/v2/products/stocks）`}
 }
 if(p.kind==='supply_draft'){
  const hasDraft=ozDb.supplies.some(s=>s.status==='草稿'&&(s.offerRef===p.offerId||s.wh===p.wh&&(s.lines||[]).some(l=>l.offerId===p.offerId)))
  if(hasDraft)return {result:'跳过',reason:'已有同商品供货单草稿（幂等跳过）'}
  const id='OW-'+(++ozDb.seq.supply)
  ozDb.supplies.unshift({id,shop:p.shop,wh:p.wh,status:'草稿',cargo:1,created:nowStr().slice(5,10),timeslot:'—',note:'自动化补货 · '+p.offerId,offerRef:p.offerId,lines:[{offerId:p.offerId,qty:p.units}]})
  ozSave();return {result:'成功',detail:`已生成供货单草稿 ${id}（${p.units} 件，待预约时间窗）`}
 }
 if(p.kind==='archive'){
  const pd=ozDb.products.find(x=>x.shop===p.shop&&x.offerId===p.offerId)
  if(!pd)return {result:'跳过',reason:'商品卡不存在'}
  if(!['已上架','被拒','草稿'].includes(pd.audit))return {result:'跳过',reason:`商品卡当前状态「${pd.audit}」，不可归档`}
  const prev=pd.audit;pd.audit='归档';pd.updatedAt=nowStr();ozSave()
  return {result:'成功',snap:{prev},detail:`已归档商品卡 ${pd.offerId}（/v1/product/archive，可在「归档」状态里恢复上架）`}
 }
 if(p.kind==='approve_discount'){
  const t=(ozDb.discountTasks||[]).find(x=>x.id===p.taskId)
  if(!t)return {result:'跳过',reason:'折扣申请不存在'}
  if(t.status!=='待处理'||t.shop!==p.shop)return {result:'跳过',reason:'折扣申请状态已变化（幂等跳过）'}
  const pd=ozDb.products.find(x=>x.shop===t.shop&&x.offerId===t.offerId)
  if(!pd)return {result:'跳过',reason:'商品卡不存在'}
  if(!(t.reqPrice>0))return {result:'跳过',reason:'建议价无效'}
  const prev={status:t.status,note:t.note||'',price:+pd.price},from=pd.price
  pd.price=t.reqPrice;if(typeof ozPriceLogAdd==='function')ozPriceLogAdd(pd,from,t.reqPrice,'同意折扣申请 · 自动化规则 '+rule.id)
  t.status='已同意';t.note='已按 '+ozMoney(t.reqPrice)+' 同意参加 '+t.from+' ~ '+t.to+' 活动（自动化规则 '+rule.id+'）'
  ozSave();return {result:'成功',snap:{prev},detail:`已同意折扣申请 ${t.id}：${t.offerId} 改价 ${ozMoney(from)} → ${ozMoney(t.reqPrice)}（/v1/actions/discounts-task/approve）`}
 }
 if(p.kind==='accept_return'){
  const r=(ozDb.returns||[]).find(x=>x.id===p.returnId)
  if(!r)return {result:'跳过',reason:'退货单不存在'}
  if(r.status!=='待决策'||r.scheme!=='rFBS')return {result:'跳过',reason:`退货单当前为「${r.status}」，不是 rFBS 待决策（幂等跳过）`}
  const prev={status:r.status,note:r.note||''}
  r.status='等待寄回';r.note='接受退货 · 自动化规则 '+rule.id+' · 等待买家寄回'
  ozSave();return {result:'成功',snap:{prev},detail:'已接受退货，进入「等待寄回」（口径同退货管理批量接受，不触发退款 / 库存变动）'}
 }
 if(p.kind==='retry_publish'){
  const t=ozDb.publishTasks.find(x=>x.id===p.taskId)
  if(!t)return {result:'跳过',reason:'发布任务不存在'}
  if(t.results)return {result:'跳过',reason:'按 SKU 处理的任务请在发布记录确认失败项'}
  if(t.status!=='失败')return {result:'跳过',reason:`任务当前为「${t.status}」，不是确认失败状态`}
  const dr=p.draftId?ozDb.drafts.find(d=>d.id===p.draftId):null
  if(!dr)return {result:'跳过',reason:'原草稿已清理'}
  if(!ozRetryAllowed(t,dr))return {result:'跳过',reason:'草稿关联、逐条回执或同货号商品卡需人工核对'}
  const errs=typeof ozDraftErrors==='function'?ozDraftErrors(dr):[]
  if(errs.length)return {result:'跳过',reason:'草稿预检未通过（'+errs.length+' 项待完善）'}
  const now=nowStr().slice(0,16)
  const prev={status:t.status,attempt:+t.attempt||1,failReason:t.failReason||''},oldT=JSON.parse(JSON.stringify(t)),oldD=JSON.parse(JSON.stringify(dr))
  t.attempt=(+t.attempt||1)+1;t.status='处理中';t.failReason='';t.errorCode='';t.audit='';t.sku=0;t.createdAt=now;t.updatedAt=now;t.operator=state.user
  dr.pubState='发布中';dr.failReason='';dr.taskId=t.id;dr.updatedAt=now.slice(5,16)
  if(typeof ozDraftHistory==='function')ozDraftHistory(dr,'自动化规则 '+rule.id+' 重新提交 /v3/product/import（第 '+t.attempt+' 次），任务 '+t.id)
  if(!ozSave()){ozRestorePublish(t,oldT);ozRestorePublish(dr,oldD);return {result:'跳过',reason:'本地保存失败，未提交重发'}}
  if(typeof ozPubKick==='function')ozPubKick([t.id],1200)
  return {result:'成功',snap:prev,detail:`已重新提交（第 ${t.attempt} 次），等待平台返回结果`}
 }
 if(p.kind==='campaign_enroll'){
  const a=ozDb.actions.find(x=>x.id===p.actionId)
  if(!a)return {result:'跳过',reason:'活动不存在'}
  if(a.status==='已结束')return {result:'跳过',reason:'活动已结束，不可报名'}
  const pd=ozDb.products.find(x=>x.shop===p.shop&&x.offerId===p.offerId)
  if(!pd)return {result:'跳过',reason:'商品卡不存在'}
  if(pd.audit!=='已上架')return {result:'跳过',reason:'商品当前不在售，无法报名'}
  a.members=a.members||[]
  if(a.members.some(m=>m.shop===p.shop&&m.offerId===p.offerId))return {result:'跳过',reason:'商品已在该活动中（幂等跳过）'}
  const ap=Math.round(pd.price*(1-(+a.discount||0)))
  if(!a.clear&&ap<pd.minPrice)return {result:'跳过',reason:`按当前价 ${ozMoney(pd.price)} 计算的活动价 ${ozMoney(ap)} 低于促销限制 ${ozMoney(pd.minPrice)}`}
  const stock=Math.min(+p.stock||30,typeof ozStockOf==='function'?ozStockOf(pd):30)
  if(stock<=0)return {result:'跳过',reason:'商品可售库存为 0，无法报名'}
  a.members.push({shop:p.shop,offerId:p.offerId,price:ap,stock,at:OZ_AUTO_DAY.slice(5)+' 16:00'})
  ozSave();return {result:'成功',detail:`已加入活动 ${a.name}（${a.id}）· 活动价 ${ozMoney(ap)} · 活动库存 ${stock} 件（/v1/actions/products/activate）`}
 }
 if(p.kind==='notify')return {result:'成功',detail:p.text||'已生成提醒（写入提醒中心）'}
 return {result:'跳过',reason:'未识别的动作类型'}
}
function ozAutoMakeRun(rule,steps,scanned,o){
 const c={success:0,skipped:0,pending:0,failed:0,only:0,rejected:0}
 steps.forEach(s=>{if(s.result==='成功')c.success++;else if(s.result==='跳过')c.skipped++;else if(s.result==='待确认')c.pending++;else if(s.result==='失败')c.failed++;else if(s.result==='仅判定')c.only++;else if(s.result==='已驳回')c.rejected++})
 let status='已跳过'
 if(o.dry||c.only)status='仅判定'
 else if(c.pending)status='待确认'
 else if(c.failed&&(c.success||c.skipped))status='部分成功'
 else if(c.failed)status='失败'
 else if(c.success)status='成功'
 else if(c.rejected)status='已驳回'
 const matched=new Set(steps.map(s=>(s.shop??'')+'|'+(s.tid??''))).size
 return {id:o.id,ruleId:rule.id,ruleName:rule.name,trig:rule.trig,at:o.at,by:o.by,dry:!!o.dry,trigger:o.trigger||'',scanned,matched,status,stats:c,steps,undone:false}
}
function ozAutoExec(rule,opts){
 opts=opts||{}
 const seed=opts.seed||'',dry=opts.dry||seed==='dry'
 const ev=ozAutoEval(rule,opts.allScope)
 const steps=ev.steps.map(st=>{
  const o={shop:st.shop,target:st.target,tid:st.tid,cond:st.reason,act:st.act,actKey:st.actKey||'',api:st.api||'—',plan:st.plan||null,guard:st.guard||'',detail:st.detail||'',result:'',snap:null}
  if(st.guard){o.result='跳过';o.detail=st.guard}
  else if(dry){o.result='仅判定';o.detail=st.detail||''}
  else if(st.plan?.kind==='stock'&&!seed&&rule.mode!=='notify'){o.result='待确认';o.detail='仅为建议，按仓盘点后方可同步'}
  else if(seed==='confirm'||(!seed&&rule.mode==='confirm')){o.result='待确认';o.detail=st.detail||''}
  else if(rule.mode==='notify'&&st.plan&&st.plan.kind!=='notify'){o.result='仅判定';o.detail=(st.detail||'')+'（仅提醒模式只执行提醒动作，写动作不落库）'}
  else if(st.plan&&st.plan.kind==='notify'){o.result='成功';o.detail=st.detail||''}
  else if(seed){o.result='仅判定'}
  else{const ap=ozAutoApply(o,rule);o.result=ap.result;if(ap.snap)o.snap=ap.snap;if(ap.detail)o.detail=ap.detail;if(ap.reason)o.detail=ap.reason}
  return o
 })
 const id=opts.id||('RUN-'+String(++ozAutoDb().seq.run))
 return ozAutoMakeRun(rule,steps,ev.scanned,{id,at:opts.at||ozAutoNow(),by:opts.by||state.user,dry,trigger:opts.trigger||ozAutoRunTriggerTxt(rule)})
}
function ozAutoSeed(){
 const rules=OZ_AUTO_RULES_SEED()
 const meta=[['AR-1001','confirm','2026-12-16 14:00'],['AR-1002','confirm','2026-12-16 14:00'],['AR-1003','confirm','2026-12-16 14:00'],['AR-1004','confirm','2026-12-16 14:00'],['AR-1005','confirm','2026-12-16 13:30'],['AR-1006','report','2026-12-16 14:00'],['AR-1007','report','2026-12-16 14:00'],['AR-1008','confirm','2026-12-16 13:00'],['AR-1009','confirm','2026-12-16 14:20']]
 const runs=meta.map(([rid,mode,at],i)=>{
  const r=rules.find(x=>x.id===rid)
  return ozAutoExec(r,{seed:mode,allScope:true,at,trigger:ozAutoRunTriggerTxt(r),id:'RUN-'+(9101+i),by:'系统调度'})
 })
 const hist=[],ratios=[.35,.5,.42,.62,.72,.85],times=['09:00','12:00','15:00','18:00']
 let seq=9100+runs.length
 for(let d=6;d>=1;d--){
  const day='2026-12-'+String(16-d).padStart(2,'0')
  runs.forEach((base,i)=>{
   const r=rules.find(x=>x.id===base.ruleId)||{id:base.ruleId,name:base.ruleName,trig:base.trig}
   const keep=(base.steps||[]).filter(s=>['成功','跳过','仅判定'].includes(s.result))
   const f=ratios[(d+i)%ratios.length],n=Math.min(keep.length,Math.round(keep.length*f))
   if(!n)return
   const steps=keep.slice(0,n).map(s=>({...s,snap:null}))
   hist.push(ozAutoMakeRun(r,steps,Math.max(n,Math.round((+base.scanned||0)*f)),{id:'RUN-'+(++seq),at:`${day} ${times[i%times.length]}`,by:'系统调度',dry:false,trigger:'定时巡检'}))
  })
 }
 const all=runs.concat(hist)
 // 种子里的 9 条老规则今天已经跑过一轮，标 lastAuto 避免首次进入再巡检一遍；新增规则留空，首次进入 Ozon 由「每日巡检」执行
 rules.forEach(r=>{if(meta.some(m=>m[0]===r.id))r.lastAuto='2026-12-16'})
 return {rules,runs:all,notices:[],seq:{rule:1021,run:seq,notice:100}}
}
function ozAutoRecalc(run){const r=ozAutoMakeRun({id:run.ruleId,name:run.ruleName},run.steps,run.scanned,{id:run.id,at:run.at,by:run.by,dry:run.dry,trigger:run.trigger});run.status=r.status;run.stats=r.stats;run.matched=r.matched}
function ozStockReview(run){
 const stock=run.steps.filter(s=>s.result==='待确认'&&s.plan?.kind==='stock')
 if(!stock.length)return ozAutoApproveRun(run)
 const rows=stock.map(({plan:p},i)=>`<p>${esc(ozShop(p.shop).name)} · ${esc(p.offerId)} · ${esc(p.wh)} 仓</p><label>建议 ${esc(p.to)} 件 · 盘点可售数 <input type="number" min="0" id="ozCount${i}" placeholder="留空跳过"></label>`)
 modal('复核卖家仓可售数','<p>实盘数与建议一致才能同步，平台仓请走供货单。其余待确认动作同时执行。</p>'+rows.join('')+btn('确认执行','ozAStockConfirm',run.id,'primary'))
}
function ozAutoApproveRun(run){
 if(roleOf()!=='管理员')return notify('仅管理员可审批')
 const A=ozAutoDb(),rule=A.rules.find(r=>r.id===run.ruleId)||{id:run.ruleId,name:run.ruleName}
 run.steps.forEach(st=>{
  if(st.result!=='待确认')return
  const ap=ozAutoApply(st,rule);st.result=ap.result;if(ap.snap)st.snap=ap.snap;if(ap.detail)st.detail=st.detail?st.detail+' · '+ap.detail:ap.detail;if(ap.reason)st.detail=ap.reason
 })
 ozAutoRecalc(run);ozAutoSyncNotices(run);ozSave()
 notify(`已执行 ${run.steps.filter(s=>s.result==='成功').length} 个动作（${run.id}）`);return render()
}
function ozAutoRejectRun(run){
 run.steps.forEach(st=>{if(st.result==='待确认'){st.result='已驳回';st.detail='管理员驳回，动作未执行'}})
 ozAutoRecalc(run);ozSave();notify('已驳回 '+run.id+' 的待确认动作');return render()
}
function ozAutoRetryFail(run){
 const rule=ozAutoDb().rules.find(r=>r.id===run.ruleId)||{id:run.ruleId,name:run.ruleName}
 let n=0
 run.steps.forEach(st=>{if(st.result!=='失败')return;const ap=ozAutoApply(st,rule);st.result=ap.result;if(ap.snap)st.snap=ap.snap;if(ap.detail)st.detail=ap.detail;if(ap.reason)st.detail=ap.reason;n++})
 ozAutoRecalc(run);ozAutoSyncNotices(run);ozSave();notify(n?'已重试 '+n+' 个失败项':'没有可重试的失败项');return render()
}
const ozAutoCanUndo=run=>!run.undone&&(run.steps||[]).some(s=>s.result==='成功'&&s.snap&&s.plan&&['pause_ad','resume_ad','budget','reprice','stock','archive','approve_discount','accept_return'].includes(s.plan.kind))
function ozAutoUndoRun(run){
 if(roleOf()==='只读')return notify('只读角色不能撤销')
 if(!ozAutoCanUndo(run))return notify('本轮没有可撤销的动作（提醒类与发布重试 / 供货单草稿 / 活动报名不可撤销）')
 let n=0,skip=0,conflicts=0
 run.steps.slice().reverse().forEach(st=>{
  if(st.result!=='成功'||!st.snap||!st.plan)return
  const p=st.plan
  const pd=ozDb.products.find(x=>x.shop===p.shop&&x.offerId===p.offerId)
  const c=ozDb.campaigns.find(x=>x.id===p.campaignId)
  const valid={pause_ad:ozAdAccess(c)&&ozCpc(c)&&!ozAdBlocked(c)&&c.status==='已暂停',
   resume_ad:ozAdAccess(c)&&ozCpc(c)&&!ozAdBlocked(c)&&c.status==='运行中',
   budget:ozAdAccess(c)&&ozCpc(c)&&c.status!=='已结束'&&c.budget===p.to&&st.snap.prev>=ozAdMin(c),
   reprice:pd&&ozInScope(pd.shop)&&pd.price===p.to,
   stock:pd&&ozInScope(pd.shop)&&pd.stocks?.[p.wh]===p.to,
   archive:pd&&ozInScope(pd.shop)&&pd.audit==='归档',
   approve_discount:(()=>{const t=(ozDb.discountTasks||[]).find(x=>x.id===p.taskId);return !!(t&&pd&&ozInScope(pd.shop)&&t.status==='已同意'&&pd.price===p.to)})(),
   accept_return:(()=>{const r=(ozDb.returns||[]).find(x=>x.id===p.returnId);return !!(r&&ozInScope(r.shop)&&r.status==='等待寄回')})() }
  if(!(p.kind in valid)){skip++;return}
  if(!valid[p.kind]||st.snap.prev==null){conflicts++;st.detail='撤销冲突 · 当前值或范围已变化，保留现状';return}
  if(p.kind==='pause_ad'){
   const c=ozDb.campaigns.find(x=>x.id===p.campaignId)
   if(ozAdAccess(c)&&ozCpc(c)&&!ozAdBlocked(c)&&c.status==='已暂停'&&st.snap.prev){c.status=st.snap.prev;n++}
  }else if(p.kind==='resume_ad'){
   const c=ozDb.campaigns.find(x=>x.id===p.campaignId)
   if(ozAdAccess(c)&&ozCpc(c)&&!ozAdBlocked(c)&&c.status==='运行中'&&st.snap.prev){c.status=st.snap.prev;n++}
  }else if(p.kind==='budget'){
   const c=ozDb.campaigns.find(x=>x.id===p.campaignId)
   if(ozAdAccess(c)&&ozCpc(c)&&c.status!=='已结束'&&c.budget===p.to&&st.snap.prev>=ozAdMin(c)){c.budget=st.snap.prev;n++}
  }else if(p.kind==='reprice'){
   const pd=ozDb.products.find(x=>x.shop===p.shop&&x.offerId===p.offerId)
   if(pd&&st.snap.prev!=null){pd.price=st.snap.prev;n++}
  }else if(p.kind==='stock'){
   const pd=ozDb.products.find(x=>x.shop===p.shop&&x.offerId===p.offerId)
   if(pd&&st.snap.prev!=null&&(p.wh in pd.stocks)){pd.stocks[p.wh]=st.snap.prev;n++}
  }else if(p.kind==='archive'){
   const pd=ozDb.products.find(x=>x.shop===p.shop&&x.offerId===p.offerId)
   if(pd&&pd.audit==='归档'&&st.snap.prev){pd.audit=st.snap.prev;pd.updatedAt=nowStr();n++}
  }else if(p.kind==='approve_discount'){
   const t=(ozDb.discountTasks||[]).find(x=>x.id===p.taskId),pd2=ozDb.products.find(x=>x.shop===p.shop&&x.offerId===p.offerId)
   if(t&&pd2&&st.snap.prev){t.status=st.snap.prev.status;t.note=st.snap.prev.note;pd2.price=st.snap.prev.price;n++}
  }else if(p.kind==='accept_return'){
   const r=(ozDb.returns||[]).find(x=>x.id===p.returnId)
   if(r&&st.snap.prev){r.status=st.snap.prev.status;r.note=st.snap.prev.note;n++}
  }else if(p.kind==='retry_publish'||p.kind==='supply_draft'||p.kind==='campaign_enroll')skip++
 })
 run.undone=true
 run.status=conflicts||skip?(n?'部分撤销':'未恢复'):'已撤销'
 run.undoSummary={restored:n,conflicts,skipped:skip}
 ozSave();notify(`恢复 ${n} 项 · 冲突 ${conflicts} 项 · 不可撤销 ${skip} 项`);return render()
}

// ---------- 视图（第 133 轮：对齐经营概览的 BI 视觉语言：hero KPI / 分组小卡 / 表格化列表） ----------
const ozAutoTabBtn=(v,label,n,cur,warn)=>`<button type="button" data-act="ozATab" data-key="${esc(v)}" class="${cur===v?'on':''}${warn?' warn':''}"><i class="dot"></i>${label}${n!==''&&n!=null?` <b>${n}</b>`:''}</button>`
function ozAutomationPage(){
 const A=ozAutoDb()
 const tab=OZ_AUTO_TABS.includes(state.ozATab)?state.ozATab:'自动化概览'
 const pend=ozAutoPendingCount(),un=ozAutoUnread(),live=A.rules.filter(r=>r.status==='运行中').length
 const tabs=`<div class="dxPills">${ozAutoTabBtn('自动化概览','自动化概览',A.rules.length,tab)}${ozAutoTabBtn('自动化规则','自动化规则',A.rules.length,tab)}${ozAutoTabBtn('执行中心','执行中心',A.runs.length,tab)}${ozAutoTabBtn('待人工确认','待人工确认',pend,tab,pend>0)}${ozAutoTabBtn('提醒中心','提醒中心',un,tab,un>0)}${ozAutoTabBtn('动作库与边界','动作库与边界',OZ_AUTO_LIB.length,tab)}</div>`
 const head=ozHead('Ozon · AI 自动化','触发源 → 条件 / 护栏 → 原子动作编排 → 人工确认 → 执行记录 · 本机模拟，不连接真实平台调度',`<button type="button" class="primary" data-act="ozANew">＋ 新建规则</button>`)
 const info=tab==='自动化概览'
 const banner=info?ozM2Info('AUTOMATION','运行中规则每个演示日首次进入 Ozon 自动巡检一次（幂等）；规则可从 13 个原子动作里任意勾选、排序、组合，按动作链顺序逐个执行，不适用动作自动跳过并写明护栏原因；写动作至少需要「需确认」。',`<b>引擎：</b>ozAutoEval（19 类触发源扫描 → 命中对象 ctx）→ ozAutoCompose（按 rule.actions 顺序调用 ozAutoActPlan / ozAutoApply）→ ozAutoUndoRun。<p>动作库 49 条原子能力中，已接入引擎 13 个：暂停广告活动 / 恢复广告活动 / 调整周预算 / 按守护价改价 / 补货改库存 / 生成供货单草稿 / 归档商品卡 / 报名平台活动 / 同意折扣申请 / 接受退货 / 重新提交发布任务 / 重新查询发布结果 / 生成提醒；其中前 4 类带可调参数（预算幅度、降价幅度、补货倍数、活动库存上限），在向导动作链里逐项填写。</p>`):''
 let body
 if(tab==='自动化规则')body=ozAutoRulesView(A)
 else if(tab==='执行中心')body=ozAutoRunsView(A)
 else if(tab==='待人工确认')body=ozAutoPendingView(A)
 else if(tab==='提醒中心')body=ozAutoNoticesView(A)
 else if(tab==='动作库与边界')body=ozAutoLibView(A)
 else body=banner+ozAutoOverviewView(A)
 return `<div class="autoPage ozAutoPage">${head}${tabs}${body}</div>`
}
const OZ_AUTO_BI_COL={success:'#12a05c',pending:'#e08a1e',skipped:'#b6bdcc',only:'#3b7be0',failed:'#d24343'}
const OZ_AUTO_BI_LAB={success:'成功落动作',pending:'待确认',skipped:'护栏跳过',only:'仅判定（试运行）',failed:'失败'}
const ozAutoDayOf=at=>{const m=String(at||'').match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);return m?`${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}`:OZ_AUTO_DAY}
function ozAutoDayList(runs){
 const days=[...new Set(runs.map(r=>ozAutoDayOf(r.at)))].sort(),end=days.length?days[days.length-1]:OZ_AUTO_DAY,out=[]
 const dt=new Date(end+'T00:00:00')
 if(isNaN(dt.getTime()))return [OZ_AUTO_DAY]
 for(let k=6;k>=0;k--){const d=new Date(dt);d.setDate(dt.getDate()-k);out.push(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`)}
 return out
}
function ozAutoDaily(runs,key){
 const days=ozAutoDayList(runs),map={};days.forEach(d=>map[d]=0)
 runs.forEach(r=>{const d=ozAutoDayOf(r.at),s=r.stats||{};if(map[d]!=null)map[d]+=+(typeof key==='function'?key(s):s[key])||0})
 return days.map(d=>map[d])
}
function ozAutoTrendSVG(runs){
 const keys=['success','pending','skipped','only','failed'],days=ozAutoDayList(runs),map={}
 days.forEach(d=>map[d]={success:0,pending:0,skipped:0,only:0,failed:0})
 runs.forEach(r=>{const d=ozAutoDayOf(r.at),s=r.stats||{};if(!map[d])return;keys.forEach(k=>map[d][k]+=+(s[k]||0))})
 const tot=days.map(d=>keys.reduce((n,k)=>n+map[d][k],0)),max=Math.max(...tot,1),W=580,H=214,pl=34,pr=6,pt=16,pb=24,ph=H-pb-pt,step=(W-pl-pr)/7,bw=Math.round(step*0.44)
 const grid=[0,.25,.5,.75,1].map(f=>{const y=pt+ph*(1-f);return `<line x1="${pl}" x2="${W-pr}" y1="${y}" y2="${y}" stroke="${f?'#eef0f6':'#dde2ee'}" stroke-dasharray="${f?'3 4':''}"/><text x="${pl-6}" y="${y+3.5}" text-anchor="end" font-size="10" fill="#9aa3b5">${Math.round(max*f)}</text>`}).join('')
 const bars=days.map((d,i)=>{
  const x=pl+step*i+(step-bw)/2;let y=pt+ph
  const segs=keys.filter(k=>map[d][k]>0).map(k=>{const h=Math.max(2,Math.round(map[d][k]/max*ph));y-=h;return `<rect x="${x}" y="${y}" width="${bw}" height="${h}" rx="2.5" fill="${OZ_AUTO_BI_COL[k]}"><title>${d} · ${OZ_AUTO_BI_LAB[k]} ${map[d][k]}</title></rect>`}).join('')
  const empty=tot[i]?'':`<rect x="${x}" y="${pt+ph-2}" width="${bw}" height="2" rx="1" fill="#e7eaf2"><title>${d} 无执行</title></rect>`
  return `${segs}${empty}<text x="${x+bw/2}" y="${H-8}" text-anchor="middle" font-size="10" fill="#7b849a">${d.slice(5)}</text><text x="${x+bw/2}" y="${Math.max(y-5,pt+9)}" text-anchor="middle" font-size="10" font-weight="600" fill="#7b849a">${tot[i]||''}</text>`
 }).join('')
 return `<svg class="ozAutoChartSvg" viewBox="0 0 ${W} ${H}" role="img" aria-label="近 7 天执行趋势">${grid}${bars}</svg>`
}
function ozAutoDonutSVG(parts,total){
 const R=54,C=2*Math.PI*R;let off=0
 const arcs=parts.filter(p=>p.v>0).map(p=>{const len=total?p.v/total*C:0;const s=`<circle cx="70" cy="70" r="${R}" fill="none" stroke="${p.c}" stroke-width="17" stroke-dasharray="${len} ${C-len}" stroke-dashoffset="${-off}" transform="rotate(-90 70 70)"><title>${p.k} ${p.v}（${total?Math.round(p.v/total*100):0}%）</title></circle>`;off+=len;return s}).join('')
 return `<svg class="ozAutoDonutSvg" viewBox="0 0 140 140" role="img" aria-label="动作结果分布"><circle cx="70" cy="70" r="${R}" fill="none" stroke="#eef0f6" stroke-width="17"/>${arcs}<text x="70" y="67" text-anchor="middle" font-size="22" font-weight="700" fill="#151d33">${total}</text><text x="70" y="84" text-anchor="middle" font-size="10" fill="#8a93a8">动作步骤</text></svg>`
}
// BI 面板标题：与经营概览分组卡同语言（图标徽标 + 标题 + 副标题 + 右侧图例）
const ozAutoPanelH=(ico,title,sub,right='')=>`<div class="ozAutoPanelH"><i class="ozAdH">${icon(ico)}</i><b>${esc(title)}</b><small>${esc(sub)}</small>${right?`<span class="ozAutoPanelR">${right}</span>`:''}</div>`
function ozAutoBiBoard(A,runs){
 const st=ozAutoRunStats(runs)
 const parts=[['success',st.success,'成功落动作'],['pending',st.pending,'待确认'],['skipped',st.skipped,'护栏跳过'],['only',st.only,'仅判定（试运行）'],['failed',st.failed,'失败']].map(([k,v,lb])=>({k:lb,v,c:OZ_AUTO_BI_COL[k]}))
 const total=parts.reduce((n,p)=>n+p.v,0)
 const donutLeg=parts.map(p=>`<div><i style="background:${p.c}"></i><span>${p.k}</span><b>${p.v}</b><small>${total?Math.round(p.v/total*100):0}%</small></div>`).join('')
 const trendLegend=['success','only','pending','skipped'].map(k=>`<span><i style="background:${OZ_AUTO_BI_COL[k]}"></i>${OZ_AUTO_BI_LAB[k]}</span>`).join('')
 const ruleAgg=A.rules.map(r=>{const rs=runs.filter(x=>x.ruleId===r.id),s=ozAutoRunStats(rs);return {r,scanned:rs.reduce((n,x)=>n+(+x.scanned||0),0),matched:rs.reduce((n,x)=>n+(+x.matched||0),0),done:s.success+s.pending,skip:s.skipped}}).filter(x=>x.scanned>0).sort((a,b)=>b.matched-a.matched).slice(0,6)
 const maxM=Math.max(...ruleAgg.map(x=>x.matched),1)
 const ruleBars=ruleAgg.map(x=>{const pm=Math.max(3,Math.round(x.matched/maxM*100)),pd=Math.round(x.done/maxM*100);return `<div class="autoHBar" title="${esc(x.r.name)}：7 天扫描 ${x.scanned} · 命中 ${x.matched} · 落动作 ${x.done} · 护栏跳过 ${x.skip}"><span class="autoHBLabel">${esc(x.r.name)}</span><div class="autoHBTrack"><i style="width:${pm}%"></i><u style="width:${pd}%"></u></div><span class="autoHBVal"><b>${x.matched}</b> / ${x.done}</span></div>`}).join('')||'<p class="muted">暂无规则执行记录</p>'
 const gk=g=>/上限/.test(g)?'超出本轮执行上限':/互斥/.test(g)?'广告策略当日已处理（互斥）':/Performance|未授权|授权/.test(g)?'未授权 / 凭证到期':/叠加/.test(g)?'同期活动重叠需人工确认':/已在该活动|已暂停|已结束|已在|已是/.test(g)?'幂等跳过':/促销限制/.test(g)?'已接近促销限制':/草稿|预检/.test(g)?'草稿未通过预检':/待核实|重新查询/.test(g)?'发布结果待核实':/幂等|已有|已覆盖/.test(g)?'幂等跳过':/重试次数/.test(g)?'达到最大重试次数':/FBO|平台管理|不适用|仅适用于/.test(g)?'FBO 不可改 / 动作不适用':/不可售/.test(g)?'商品不可售 / 未上架':'其他护栏'
 const gm={};runs.forEach(r=>(r.steps||[]).forEach(s=>{if(s.result==='跳过'&&s.guard){const k=gk(s.guard);gm[k]=(gm[k]||0)+1}}))
 const gArr=Object.entries(gm).sort((a,b)=>b[1]-a[1]).slice(0,6),maxG=Math.max(...gArr.map(x=>x[1]),1)
 const gBars=gArr.map(([k,v])=>`<div class="autoHBar" title="${esc(k)}：${v} 次"><span class="autoHBLabel">${esc(k)}</span><div class="autoHBTrack"><i class="warn" style="width:${Math.max(4,Math.round(v/maxG*100))}%"></i></div><span class="autoHBVal"><b>${v}</b> 次</span></div>`).join('')||'<p class="muted">暂无护栏拦截记录</p>'
 const steps=runs.reduce((n,r)=>n+(r.steps||[]).length,0)
 const gTot=gArr.reduce((n,x)=>n+x[1],0),gTop=gArr[0]
 const gFoot=`<div class="ozBizFnFoot"><div><small>护栏拦截合计</small><b>${gTot} 次</b></div><div><small>占全部动作步骤</small><b>${steps?Math.round(gTot/steps*100):0}%</b></div><div><small>最大单一原因</small><b>${gTop?esc(gTop[0]):'—'}${gTop?` ${Math.round(gTop[1]/gTot*100)}%`:''}</b></div></div><p class="hintTxt">护栏只拦截不报错：命中对象超出每轮上限、草稿预检未过、已暂停 / 幂等、未授权 Performance API 等会被跳过并写明原因，留到下一轮或转人工。</p><p class="hintTxt">拦截不扣配额，下一轮重新判定；放行请调高每轮上限或先修复预检。</p>`
 const barKey=`<span class="ozAutoBarKey"><i></i>命中<u></u>落动作</span>`
 return `<div class="ozAutoRow ozAutoBi">
   <article class="card ozAutoPanel">${ozAutoPanelH('ChartNoAxesCombined','近 7 天执行趋势',`${runs.length} 条执行记录 · ${steps} 个动作步骤`,trendLegend)}${ozAutoTrendSVG(runs)}</article>
   <article class="card ozAutoPanel">${ozAutoPanelH('ListChecks','动作结果分布','按动作步骤统计','')}<div class="ozAutoDonutWrap">${ozAutoDonutSVG(parts,total)}<div class="ozAutoDleg">${donutLeg}</div></div></article>
   <article class="card ozAutoPanel">${ozAutoPanelH('TrendingUp','规则效能','近 7 天：命中对象 / 其中落动作',barKey)}<div class="autoHBars">${ruleBars}</div><p class="hintTxt">命中 = 触发条件的对象数（含后被护栏拦下的）；落动作 = 实际执行或进入待确认的步骤。按近 7 天命中数取前 6 条规则。</p></article>
   <article class="card ozAutoPanel">${ozAutoPanelH('ShieldCheck','护栏拦截原因 TOP','命中条件但被护栏拦下，不执行','')}<div class="autoHBars">${gBars}</div>${gFoot}</article>
  </div>`
}
const ozAutoHero=(ico,color,label,value,sub,spark,tab)=>{
 const inner=`<span class="ozBizKpiHead"><i class="ozBizIco">${icon(ico)}</i><small>${esc(label)}</small></span><strong>${value}</strong><span class="ozBizKpiFoot">${spark||''}<small>${esc(sub||'')}</small></span>`
 return tab?`<button type="button" class="ozBizKpi ozAutoHero" style="--c:${color}" data-act="ozATab" data-key="${esc(tab)}" title="查看${esc(label)}">${inner}</button>`:`<div class="ozBizKpi static ozAutoHero" style="--c:${color}">${inner}</div>`
}
function ozAutoOverviewView(A){
 const runs=A.runs.slice().sort((a,b)=>String(b.at).localeCompare(String(a.at))||String(b.id).localeCompare(String(a.id)))
 const live=A.rules.filter(r=>r.status==='运行中'),cnt=m=>A.rules.filter(r=>r.mode===m).length
 const st=ozAutoRunStats(runs),pend=ozAutoPendingCount(),un=ozAutoUnread()
 const tickN=live.filter(r=>r.lastAuto===OZ_AUTO_DAY).length
 const steps=runs.reduce((n,r)=>n+(r.steps||[]).length,0)
 const hero=`<div class="ozBizKpis">${ozAutoHero('Zap','#005bff','运行中规则',ozNum(live.length),`共 ${A.rules.length} 条 · 全自动 ${cnt('auto')} / 需确认 ${cnt('confirm')} / 仅提醒 ${cnt('notify')}`,'')}${ozAutoHero('CircleCheck','#0e9384','已落动作',ozNum(st.success),'近 7 天成功落库 / 提醒',ozBizSpark(ozAutoDaily(runs,'success'),'#0e9384'),'')}${ozAutoHero('ShieldCheck','#e08a1e','待人工确认',ozNum(pend),'需管理员审批后落库',ozBizSpark(ozAutoDaily(runs,'pending'),'#e08a1e'),'待人工确认')}${ozAutoHero('Inbox','#7a5af8','未读提醒',ozNum(un),'仅提醒规则与每日摘要的落点','','提醒中心')}</div>`
 const signal=`<div class="signal ozBizSignal">${icon('Sparkles')}<div>近 7 天共执行 <b>${runs.length}</b> 轮、<b>${steps}</b> 个动作步骤：成功落动作 <b>${st.success}</b>，待人工确认 <b>${st.pending}</b>，护栏跳过 <b>${st.skipped}</b>，失败 <b>${st.failed}</b>；<b>${live.length}</b> 条规则运行中，今日自动巡检已执行 <b>${tickN} / ${live.length}</b> 条。</div><span class="ozAutoSigLinks"><button type="button" class="text" data-act="ozATab" data-key="执行中心">执行中心 →</button><button type="button" class="text" data-act="ozATab" data-key="待人工确认">待人工确认 →</button></span></div>`
 const tickBar=`<div class="ozAutoTick">${icon('Sparkles')}<div><b>每日自动巡检</b>（演示日 ${OZ_AUTO_DAY}）：每个演示日首次进入 Ozon 时，对「运行中且今日未巡检」的规则自动执行一轮，结果写入执行记录与提醒中心（幂等）。今日已巡检 <b>${tickN} / ${live.length}</b> 条运行中规则。</div><span class="ozAutoTickOps"><button type="button" class="ozAutoBtn" data-act="ozATick">立即巡检</button><button type="button" class="ozAutoBtn" data-act="ozATab" data-key="提醒中心">提醒中心（未读 ${un}）→</button></span></div>`
 const recent=runs.slice(0,6).map(r=>`<button type="button" class="autoRunItem" data-act="ozARunDetail" data-key="${esc(r.id)}"><span class="autoRunTop"><b>${esc(r.ruleName)}</b>${ozAutoRunSt(r.status)}</span><span class="autoRunMeta">${esc(r.id)} · ${esc(String(r.at).slice(5,16))} · ${esc(r.trigger)}</span><span class="autoRunMeta">扫描 ${r.scanned} · 命中 ${r.matched} · ${ozAutoRunBrief(r)}</span></button>`).join('')||'<p class="muted">还没有执行记录，点击规则「立即执行」或「试运行」生成。</p>'
 const notices=(A.notices||[]).slice().sort((x,y)=>String(y.at).localeCompare(String(x.at))||String(y.id).localeCompare(String(x.id)))
 const noticeRows=notices.slice(0,5).map(n=>`<div class="autoNotice ${n.read?'read':''}" data-act="ozANoticeRead" data-key="${esc(n.id)}"><i class="dot"></i><div><div class="tx">${esc(n.text)}</div><span class="mt">${esc(n.ruleName)} · ${esc(ozShop(n.shop).short)} · ${esc(String(n.at).slice(5,16))}${n.read?' · 已读':''}</span></div></div>`).join('')||'<p class="muted">还没有提醒；「仅提醒」规则与每日巡检写入的提醒会出现在这里。</p>'
 const liveCards=live.slice(0,6).map(r=>ozAutoRuleCard(r,true)).join('')||`<div class="ozM2Empty"><b>当前没有运行中的规则</b><p>到「自动化规则」新建或恢复规则。</p></div>`
 const secH=(ico,title,sub,linkTxt,tab)=>`<div class="ozAutoSecH"><i class="ozAdH">${icon(ico)}</i><h3>${title}</h3><small>${sub}</small>${linkTxt?`<button type="button" class="text" data-act="ozATab" data-key="${tab}">${linkTxt} →</button>`:''}</div>`
 return hero+signal+ozVariantSignals(ozDb.products.filter(p=>ozInScope(p.shop)))+tickBar+ozAutoBiBoard(A,runs)+
 `<section class="card ozAutoSec">${secH('Zap','规则运行态','运行中的规则按当前数据执行一轮：条件判定 → 护栏 → 动作链逐个执行，全部写入执行记录',`全部规则（${A.rules.length}）`,'自动化规则')}<div class="ozAutoRuleList">${liveCards}</div></section>`+
 `<div class="ozAutoRow"><section class="card ozAutoSec">${secH('ListChecks','最近执行','点击查看逐步判定与动作结果','全部记录','执行中心')}<div class="autoRunsList">${recent}</div></section>
 <section class="card ozAutoSec">${secH('Inbox','最新提醒','「仅提醒」规则与每日摘要的落点；点击一条标为已读','全部提醒','提醒中心')}<div class="autoNotices">${noticeRows}</div></section></div>`+
 `<section class="card ozAutoSec">${secH('ShieldCheck','护栏与能力边界','自动化 = 原子动作 × 可任意编排 × 有触发 × 有护栏 × 可审批 × 可追溯','','')}<div class="autoGuards">${OZ_AUTO_GUARD.map(([k,v],i)=>`<div><b><i>${i+1}</i>${k}</b><span>${esc(v)}</span></div>`).join('')}</div></section>`
}
function ozAutoRuleCard(r,compact){
 const T=OZ_AUTO_TRIG[r.trig]||OZ_AUTO_TRIG.stock,last=ozAutoRuleRuns(r.id)[0]
 const fullOps=`${ozM2Op('详情','ozARuleDetail',r.id)}${ozM2Op('编辑','ozAEdit',r.id)}${ozM2Op('试运行','ozADryRun',r.id)}${ozM2Op(r.status==='运行中'?'暂停':'恢复','ozAToggle',r.id)}${ozM2Op('删除','ozADelete',r.id,{danger:true})}`
 return `<article class="ozAutoRuleCard">
  <div class="ozAutoRuleHead"><div class="ozAutoRuleTitle"><span class="autoTrigTag">${T.label}</span><h3>${esc(r.name)}</h3><code>${esc(r.id)}</code><span class="ozM2Badge ${r.status==='运行中'?'on':'off'}">${r.status}</span>${ozAutoModeBadge(r.mode)}</div>
   <div class="ozAutoRuleOps">${r.status==='运行中'?`<button type="button" class="ozAutoRunBtn" data-act="ozARunNow" data-key="${esc(r.id)}">${icon('Zap')}立即执行</button>`:''}${compact?ozM2Op('详情','ozARuleDetail',r.id):fullOps}</div></div>
  <div class="ozAutoRuleCond"><span>${esc(ozAutoTriggerTxt(r))}</span><b>每轮最多 ${r.maxPerRun} 个</b></div>
  <div class="ozAutoChain">${ozAutoActChips(r)||'<span class="muted">未配置动作</span>'}</div>
  <div class="ozAutoRuleFoot"><span class="ozAutoScopeTxt">范围：${esc(ozAutoRuleScopeTxt(r))}</span><span class="ozAutoLast">${last?`最近 ${esc(last.at.slice(5,16))} · ${esc(last.status)}`:'尚未执行'}</span></div>
 </article>`
}
function ozAutoRulesView(A){
 const q=(state.ozQ||'').trim().toLowerCase().split(/\s+/).filter(Boolean)
 const list=A.rules.filter(r=>{
  if(state.ozASt&&r.status!==state.ozASt)return false
  if(state.ozAMode&&r.mode!==state.ozAMode)return false
  if(state.ozATrg&&r.trig!==state.ozATrg)return false
  if(q.length){const T=OZ_AUTO_TRIG[r.trig]||OZ_AUTO_TRIG.stock,hay=[r.id,r.name,r.status,r.trig,T.label,...(r.actions||[]).map(k=>ozAutoActLabel(k,r))].join(' ').toLowerCase();if(!q.every(w=>hay.includes(w)))return false}
  return true
 })
 const hasF=state.ozQ||state.ozASt||state.ozAMode||state.ozATrg
 const stChips=[['','全部 '+A.rules.length],['运行中','运行中 '+A.rules.filter(r=>r.status==='运行中').length],['已暂停','已暂停 '+A.rules.filter(r=>r.status==='已暂停').length]].map(([v,l])=>`<button type="button" class="${(state.ozASt||'')===v?'active':''}" data-act="ozFilter" data-f="ozASt" data-key="${v}">${l}</button>`).join('')
 const toolbar=ozM2Toolbar({filters:stChips+ozM2Sel('ozAMode','模式',state.ozAMode||'',[['','全部模式'],['auto','全自动'],['confirm','需确认'],['notify','仅提醒']])+ozM2Sel('ozATrg','触发源',state.ozATrg||'',[['','全部触发源'],...Object.keys(OZ_AUTO_TRIG).map(k=>[k,OZ_AUTO_TRIG[k].label])])+(hasF?`<button type="button" class="ozM2Clear" data-act="ozAClear">✕ 清空</button>`:''),ph:'搜索规则名称 / ID / 动作 / 触发源',clear:false,scope:`数据范围：${ozScoped().length} 家已授权店铺（跟随顶部范围）`,show:`显示 ${list.length} / ${A.rules.length} 条`})
 const pg=ozPage(list,10)
 const cards=pg.rows.map(r=>ozAutoRuleCard(r,false)).join('')
 const body=pg.rows.length?`<div class="ozAutoRuleList">${cards}</div>${ozPager(pg)}`:`<div class="ozM2Empty"><b>${A.rules.length?'当前筛选条件下暂无规则':'还没有自动化规则'}</b><p>选择触发源（广告 / 库存 / 可售天数 / 价格指数 / 发布 / 履约 / 财务 / 客服等 19 类），配置阈值与范围，再从 13 个原子动作里任意组合动作链。</p></div>`
 return ozAutoStat([['规则总数',A.rules.length,'info',`覆盖 ${new Set(A.rules.map(r=>r.trig)).size} 类触发源`],['运行中',A.rules.filter(r=>r.status==='运行中').length,'on','定时 / 事件触发'],['已暂停',A.rules.filter(r=>r.status==='已暂停').length,'off','暂停不执行'],['全自动',A.rules.filter(r=>r.mode==='auto').length,'on','仅提醒动作免审批'],['需确认',A.rules.filter(r=>r.mode==='confirm').length,'warn','管理员审批后落库'],['仅提醒',A.rules.filter(r=>r.mode==='notify').length,'info','不改数据']])+toolbar+body
}
function ozAutoRunMatches(run,f){
 if(state.ozARunSt&&run.status!==state.ozARunSt)return false
 if(state.ozARunRule&&run.ruleId!==state.ozARunRule)return false
 if(f.length){const hay=[run.id,run.ruleName,run.trigger,run.ruleId,...(run.steps||[]).map(s=>s.target)].join(' ').toLowerCase();if(!f.every(w=>hay.includes(w)))return false}
 return true
}
// 执行中心：表格化流水（与经营概览明细表同语言），一行一轮执行
function ozAutoRunsView(A){
 const f=(state.ozQ||'').trim().toLowerCase().split(/\s+/).filter(Boolean)
 const all=A.runs.slice().sort((a,b)=>String(b.at).localeCompare(String(a.at))||String(b.id).localeCompare(String(a.id)))
 const list=all.filter(r=>ozAutoRunMatches(r,f))
 const hasF=state.ozQ||state.ozARunSt||state.ozARunRule
 const stChips=[['','全部 '+all.length],['成功','成功'],['待确认','待确认'],['仅判定','仅判定'],['已跳过','已跳过'],['已驳回','已驳回'],['已撤销','已撤销'],['失败','失败']].map(([v,l])=>`<button type="button" class="${(state.ozARunSt||'')===v?'active':''}" data-act="ozFilter" data-f="ozARunSt" data-key="${v}">${l}</button>`).join('')
 const toolbar=ozM2Toolbar({filters:stChips+ozM2Sel('ozARunRule','规则',state.ozARunRule||'',[['','全部规则'],...A.rules.map(r=>[r.id,r.name])])+(hasF?`<button type="button" class="ozM2Clear" data-act="ozAClear">✕ 清空</button>`:''),ph:'搜索执行 ID / 规则 / 对象',clear:false,scope:`数据范围：${ozScoped().length} 家已授权店铺（跟随顶部范围）`,show:`显示 ${list.length} / ${all.length} 条`})
 const pg=ozPage(list,10)
 const ruleMap={};A.rules.forEach(r=>ruleMap[r.id]=r)
 const rows=pg.rows.map(r=>{
  const lr=ruleMap[r.ruleId]||{}
  const ops=[ozM2Op('明细','ozARunDetail',r.id)]
  if(r.steps.some(x=>x.result==='待确认'))ops.push(ozM2Op('去确认','ozATab','待人工确认'))
  if(r.steps.some(x=>x.result==='失败'))ops.push(ozM2Op('重试','ozARetry',r.id))
  if(ozAutoCanUndo(r))ops.push(ozM2Op('撤销','ozAUndo',r.id))
  const keys=[...new Set(r.steps.map(x=>x.actKey).filter(k=>OZ_AUTO_ACT[k]))]
  const chain=keys.slice(0,2).map(k=>`<span class="autoChip">${esc(ozAutoActLabel(k,lr))}</span>`).join('')+(keys.length>2?`<span class="autoChip more">+${keys.length-2}</span>`:'')
  return `<tr>
   <td><b class="ozAutoMono">${esc(r.id)}</b><small class="ozAutoCellSub">${esc(r.ruleName)}</small></td>
   <td><div class="ozAutoCellBadges">${ozAutoRunSt(r.status)}${r.dry?'<span class="ozAutoMiniTag">试运行</span>':''}${r.undone&&r.status!=='已撤销'?'<span class="ozAutoMiniTag">已撤销</span>':''}</div></td>
   <td><span>${esc(r.trigger)}</span><small class="ozAutoCellSub">${esc(String(r.at).slice(5,16))} · ${esc(r.by==='系统调度'?'系统调度':r.by)}</small></td>
   <td class="num"><b>${r.scanned}</b> / <b>${r.matched}</b></td>
   <td><div class="ozAutoCellChain">${chain||'<span class="muted">—</span>'}</div></td>
   <td><span class="ozAutoBriefCell">${ozAutoRunBrief(r)}</span></td>
   <td><div class="ozAutoRowOps">${ops.join('')}</div></td>
  </tr>`}).join('')
 const head=`<thead><tr><th style="width:17%">执行 / 规则</th><th style="width:11%">状态</th><th style="width:16%">触发 · 时间</th><th style="width:9%" class="num">扫描 / 命中</th><th style="width:21%">动作链</th><th style="width:14%">动作结果</th><th style="width:12%"></th></tr></thead>`
 const tbl=pg.rows.length?`<div class="card ozAutoTblCard"><div class="ozAutoTblWrap"><table class="ozAutoTbl"><colgroup><col style="width:17%"><col style="width:11%"><col style="width:16%"><col style="width:9%"><col style="width:21%"><col style="width:14%"><col style="width:12%"></colgroup>${head}<tbody>${rows}</tbody></table></div>${ozPager(pg)}</div>`:`<div class="ozM2Empty"><b>${all.length?'当前筛选条件下暂无执行记录':'还没有执行记录'}</b><p>到「自动化规则」点击「立即执行」或「试运行」，执行流水会记录在这里。</p></div>`
 const st=ozAutoRunStats(all)
 return ozAutoStat([['执行记录',all.length,'info','含试运行与自动巡检'],['成功',st.success,'on','已落动作 / 提醒'],['待确认',st.pending,'warn','等待审批'],['护栏跳过',st.skipped,'off','条件命中被拦截'],['失败',st.failed,st.failed?'warn':'off','可重试失败项']])+toolbar+tbl
}
function ozAutoImpact(p){p=p||{};const m=p.kind==='pause_ad'?'暂停投放，停止后续扣费':p.kind==='resume_ad'?'恢复投放，按当前周预算继续扣费':p.kind==='budget'?`周预算 ${ozMoney(p.from)} → ${ozMoney(p.to)}`:p.kind==='reprice'?`售价 ${ozMoney(p.from)} → ${ozMoney(p.to)}`:p.kind==='stock'?`${p.wh} 仓库存 → ${p.to} 件`:p.kind==='supply_draft'?`生成供货单草稿 ${p.units} 件`:p.kind==='retry_publish'?'重新提交该店发布任务（不影响已成功任务）':p.kind==='campaign_enroll'?`报名「${p.actionName}」· 活动库存 ${p.stock} 件`:p.kind==='archive'?'归档商品卡，不再对买家展示':p.kind==='approve_discount'?`同意折扣申请 · 商品卡改价 → ${ozMoney(p.to)}`:p.kind==='accept_return'?'接受退货 · 转入「等待寄回」':p.kind==='notify'?'写入提醒中心（不改业务数据）':'—';return esc(m)}
function ozAutoPendingView(A){
 const runs=ozAutoPendingRuns()
 if(!runs.length)return ozAutoStat([['待确认执行',0,'off','当前无待审批轮次'],['待确认动作',0,'off','同意后落库'],['将改业务数据',0,'off','写动作同意后才会落库'],['涉及店铺',0,'info','按店铺去重']])+`<div class="ozM2Empty"><b>暂无待确认动作</b><p>「需确认」模式的规则执行后会进入这里，由管理员审批后落库；也可在执行中心查看历史记录。</p><button type="button" data-act="ozATab" data-key="自动化规则">去自动化规则</button></div>`
 const pendSteps=runs.flatMap(r=>r.steps.filter(s=>s.result==='待确认'))
 const total=pendSteps.length,writeN=pendSteps.filter(s=>(s.plan||{}).kind&&s.plan.kind!=='notify').length
 const cards=runs.map(r=>{
  const pend=r.steps.filter(s=>s.result==='待确认')
  const rows=pend.map(s=>`<tr>
   <td><b class="ozAutoShopCell">${esc(ozShop(s.shop).name)}</b></td>
   <td><b class="ozAutoTarget">${esc(s.target)}</b><span class="ozAutoClamp" title="${esc(s.cond)}">${esc(s.cond)}</span></td>
   <td><b class="ozAutoAct">${esc(s.act)}</b><small>${esc(s.api)}</small></td>
   <td><span class="ozAutoImpact">${ozAutoImpact(s.plan)}</span></td>
  </tr>`).join('')
  return `<section class="card ozAutoPend"><div class="ozAutoSecH"><i class="ozAdH">${icon('ShieldCheck')}</i><h3>${esc(r.ruleName)}</h3>${ozAutoRunSt('待确认')}<small>${r.id} · ${esc(r.at)} · 触发：${esc(r.trigger)} · 扫描 ${r.scanned} · 命中 ${r.matched}</small><span class="ozAutoPendOps"><button type="button" class="ozAutoBtn" data-act="ozAReject" data-key="${r.id}">驳回</button><button type="button" class="ozAutoBtn pri" data-act="ozAApprove" data-key="${r.id}">同意执行 ${pend.length} 个动作</button></span></div><div class="ozAutoTblWrap"><table class="ozAutoPendTbl"><colgroup><col style="width:15%"><col style="width:37%"><col style="width:24%"><col style="width:24%"></colgroup><thead><tr><th>店铺</th><th>对象 / 判定依据</th><th>将执行动作 / API 口径</th><th>预计影响</th></tr></thead><tbody>${rows}</tbody></table></div></section>`
 }).join('')
 return ozAutoStat([['待确认执行',runs.length,'warn','当前待审批轮次'],['待确认动作',total,'warn','同意后按动作链落库'],['将改业务数据',writeN,'vio','暂停 / 调预算 / 改价 / 补货 / 归档等写动作'],['涉及店铺',[...new Set(pendSteps.map(s=>s.shop))].length,'info','按店铺去重']])+
 `<div class="ozAutoNoticeBar">${icon('TriangleAlert')}<div><b>审批后才落库</b>：同意 = 按动作链顺序逐个执行上面的原子动作（暂停 / 恢复活动、调预算、改价、补货、生成草稿、归档、报名、重试发布），动作结果与快照写入执行记录，可在执行中心「撤销本轮」恢复暂停 / 恢复 / 预算 / 改价 / 库存 / 归档。</div></div>${cards}`
}
function ozAutoNoticesView(A){
 const f=state.ozANticeSt||''
 const q=(state.ozQ||'').trim().toLowerCase().split(/\s+/).filter(Boolean)
 const all=(A.notices||[]).slice().sort((a,b)=>String(b.at).localeCompare(String(a.at))||String(b.id).localeCompare(String(a.id)))
 const list=all.filter(n=>(!f||(f==='未读'?!n.read:n.read))&&(!q.length||q.every(w=>[n.ruleName,n.target,n.text,n.id].join(' ').toLowerCase().includes(w))))
 const un=all.filter(n=>!n.read).length,today=all.filter(n=>String(n.at).slice(0,10)===OZ_AUTO_DAY).length
 const live=A.rules.filter(r=>r.status==='运行中')
 const chips=[['','全部 '+all.length],['未读','未读 '+un],['已读','已读 '+(all.length-un)]].map(([v,l])=>`<button type="button" class="${f===v?'active':''}" data-act="ozFilter" data-f="ozANticeSt" data-key="${v}">${l}</button>`).join('')
 const toolbar=ozM2Toolbar({filters:chips+(f||q.length?`<button type="button" class="ozM2Clear" data-act="ozAClear">✕ 清空</button>`:''),ph:'搜索规则 / 对象 / 提醒内容',clear:false,scope:`提醒总数 ${all.length} · 演示日 ${OZ_AUTO_DAY}`,show:`显示 ${Math.min(list.length,10)} / ${list.length} 条`})
 const pg=ozPage(list,10)
 const rows=pg.rows.map(n=>`<div class="autoNotice ${n.read?'read':''}"><i class="dot"></i><div class="ozAutoNoticeBody"><div class="tx">${esc(n.text)}</div><span class="mt">${esc(n.ruleName)} · ${esc(n.ruleId)} · ${esc(ozShop(n.shop).short)} · ${esc(n.target)} · ${esc(String(n.at).slice(5,16))}${n.read?' · 已读':''}</span></div><span class="ozM2OpsRow">${n.read?'<span class="ozAutoMiniTag">已读</span>':`<span class="ozAutoMiniTag warn">未读</span>${ozM2Op('标为已读','ozANoticeRead',n.id)}`}</span></div>`).join('')
 const body=pg.rows.length?`<div class="card ozAutoNoticeCard"><div class="autoNotices">${rows}</div>${ozPager(pg)}</div>`:`<div class="ozM2Empty"><b>${all.length?'当前筛选下没有提醒':'还没有提醒'}</b><p>「仅提醒」规则（履约超时 / 退货待决策 / 错误指数 / 折扣申请 / 财务差异 / 凭证到期 / 审核被拒 / 低点击率）与「每日经营摘要」成功执行后都会写入这里。</p></div>`
 return ozAutoStat([['提醒总数',all.length,'info','仅提醒类规则与每日摘要的落点'],['未读',un,un?'warn':'off','点击标为已读 / 全部已读'],['今日新增',today,'on','演示日 '+OZ_AUTO_DAY+' 生成'],['今日已巡检规则',live.filter(r=>r.lastAuto===OZ_AUTO_DAY).length,'on',`共 ${live.length} 条运行中 · 每日首次进入 Ozon 自动执行一次`]])+
 `<div class="ozAutoNoticeBar">${icon('Inbox')}<div>提醒中心不改任何业务数据；提醒由对应模块人工处理。<button type="button" class="text" data-act="ozANoticeReadAll">全部标为已读</button></div></div>`+toolbar+body
}
function ozAutoLibView(A){
 const q=(state.ozQ||'').trim().toLowerCase().split(/\s+/).filter(Boolean)
 const mod=state.ozALibMod||'',cap=state.ozALibCap||''
 const list=OZ_AUTO_LIB.filter(row=>(!mod||row[1].startsWith(mod))&&(!cap||row[3]===cap)&&(!q.length||q.every(w=>[row[0],row[1],row[2],row[4],row[5]].join(' ').toLowerCase().includes(w))))
 const cnt=k=>OZ_AUTO_LIB.filter(x=>x[3]===k).length,usedN=OZ_AUTO_LIB.filter(x=>x[5]!=='未启用').length
 const hasF=state.ozQ||mod||cap
 const capChips=[['','全部 '+OZ_AUTO_LIB.length],['auto','可全自动 '+cnt('auto')],['confirm','需确认 '+cnt('confirm')],['notify','仅提醒 '+cnt('notify')],['manual','不开放 '+cnt('manual')]].map(([v,l])=>`<button type="button" class="${cap===v?'active':''}" data-act="ozFilter" data-f="ozALibCap" data-key="${v}">${l}</button>`).join('')
 const toolbar=ozM2Toolbar({filters:capChips+ozM2Sel('ozALibMod','所属模块',mod,[['','全部模块'],...OZ_AUTO_LIB_MODS.map(x=>[x,x])])+(hasF?`<button type="button" class="ozM2Clear" data-act="ozAClear">✕ 清空</button>`:''),ph:'搜索动作名称 / 模块 / API / 规则',clear:false,scope:`引擎已接入 ${usedN} 个 · 共 ${OZ_AUTO_LIB.length} 条原子能力`,show:`显示 ${list.length} / ${OZ_AUTO_LIB.length} 条`})
 const rows=list.map(([act,m,api,ca,capTxt,used])=>{const [clb,cls]=OZ_AUTO_CAP[ca];const eng=used!=='未启用'&&/AR-/.test(used);return [`<b>${esc(act)}</b>${eng?' <span class="autoCap on">已接入引擎</span>':''}`,`<span class="autoLibMod">${esc(m)}</span>`,`<small class="autoApi">${esc(api)}</small>`,`<span class="autoCap ${cls}">${esc(capTxt)}</span>`,`<small>${esc(used)}</small>`]})
 const body=rows.length?`<div class="autoLibTbl">${panel(['原子动作','所属模块','API 口径','自动化能力','使用它的规则'],rows)}</div>`:`<div class="ozM2Empty"><b>当前筛选下没有匹配的动作</b><p>换个关键词，或清空筛选查看全部 ${OZ_AUTO_LIB.length} 条原子能力。</p></div>`
 return ozAutoStat([['原子能力',OZ_AUTO_LIB.length,'info',`覆盖 ${OZ_AUTO_LIB_MODS.length} 个模块`],['可全自动',cnt('auto'),'on','低风险止损 / 提醒'],['需确认',cnt('confirm'),'warn','管理员审批后落库'],['仅提醒',cnt('notify'),'info','不改平台数据'],['不开放',cnt('manual'),'off','仅人工处理']])+
 `<div class="ozAutoNoticeBar">${icon('TriangleAlert')}<div><b>动作库与能力边界</b>：自动化编排的是 Ozon 各模块已经存在的原子能力；有 Seller API / Performance API 的可以全自动或审批后执行；只有卖家中心入口的（FBO 仓库存、财务调账、授权）与接口口径待核对的标注为「仅提醒 / 不开放」，不写假接口。其中标记「已接入引擎」的 ${usedN} 个动作可在新建规则第 3 步任意勾选、排序、组合。</div></div>`+toolbar+body+
 `<section class="card ozAutoSec"><div class="ozAutoSecH"><i class="ozAdH">${icon('ShieldCheck')}</i><h3>护栏与人工确认</h3><small>所有规则共用同一套护栏；高风险动作不允许全自动</small></div><div class="autoGuards">${OZ_AUTO_GUARD.map(([k,v],i)=>`<div><b><i>${i+1}</i>${k}</b><span>${esc(v)}</span></div>`).join('')}</div></section>`
}
// ---------- 弹窗 ----------
function ozAutoRuleDetail(id){
 const A=ozAutoDb(),r=A.rules.find(x=>x.id===id);if(!r)return
 const T=OZ_AUTO_TRIG[r.trig]||OZ_AUTO_TRIG.stock,runs=ozAutoRuleRuns(id).slice(0,5)
 const chain=(r.actions||[]).map((k,i)=>{const a=OZ_AUTO_ACT[k];if(!a)return '';const P=OZ_AUTO_PARAM[k];return `<div class="ozAwChainItem"><i class="ozAwStepNo">${i+1}</i><div><b>${esc(ozAutoActLabel(k,r))}</b><small>${esc(a.api)}${P?` · 参数：${esc(P.label)} ${ozAutoParam(r,k)} ${esc(P.unit)}（默认 ${P.def}）`:''}</small></div></div>`}).join('')
 const html=`<div class="autoInfoGrid"><div><small>触发源</small><b>${esc(T.label)}</b><span>${esc(ozAutoRunTriggerTxt(r))}</span></div><div><small>条件 / 阈值</small><b>${esc(ozAutoRuleCondTxt(r))}</b><span>${esc(T.src)}</span></div><div><small>执行模式</small><b>${ozAutoModeBadge(r.mode)}</b><span>${r.status==='运行中'?'调度：每日首次进入 Ozon 巡检（模拟每 30 分钟）':'已暂停，不参与调度'}</span></div><div><small>执行范围</small><b>${esc(ozAutoRuleScopeTxt(r))}</b><span>跟随顶部范围筛选 · 待授权店不进入</span></div></div>
 <h4 class="ozAwSecT">动作链（按顺序执行）</h4><div class="ozAwChainView">${chain||'<span class="muted">未配置动作</span>'}</div>
 <p class="hintTxt">${esc(r.id)} · 创建 ${esc(r.createdAt)} · 创建人 ${esc(r.createdBy)} · ${esc(T.defDesc)}</p>
 <h4 class="ozAwSecT">最近执行</h4>${runs.length?table(['执行 ID','时间','状态','结果',''],runs.map(x=>[x.id,esc(x.at),ozAutoRunSt(x.status),ozAutoRunBrief(x),ozM2Op('明细','ozARunDetail',x.id)])):'<p class="muted">尚未执行过。</p>'}
 <div class="actions"><button type="button" data-act="ozADelete" data-key="${r.id}">删除规则</button><button type="button" data-act="ozAToggle" data-key="${r.id}">${r.status==='运行中'?'暂停规则':'恢复规则'}</button><button type="button" data-act="ozAEdit" data-key="${r.id}">编辑规则</button><button type="button" data-act="ozADryRun" data-key="${r.id}">试运行</button>${r.status==='运行中'?`<button type="button" class="primary" data-act="ozARunNow" data-key="${r.id}">立即执行</button>`:''}</div>`
 modal('规则详情 · '+esc(r.name),html,true)
}
const ozAutoStepCls=x=>({'成功':'on','跳过':'off','待确认':'warn','失败':'bad','仅判定':'info','已驳回':'off'}[x]||'off')
function ozAutoRunDetail(id){
 const A=ozAutoDb(),run=A.runs.find(x=>x.id===id);if(!run)return
 const s=run.stats||{}
 const rows=run.steps.map(st=>[`<b>${esc(ozShop(st.shop).name)}</b>`,`<b>${esc(st.target)}</b><small>${esc(st.tid)}</small>`,`<small>${esc(st.cond)}${st.guard?' <b class="autoGuardTag">护栏拦截</b>':''}</small>`,`<b>${esc(st.act)}</b><small>${esc(st.api)}</small>`,`<span class="autoPill ${ozAutoStepCls(st.result)}">${esc(st.result)}</span>`,`<small>${esc(st.detail||'—')}</small>`])
 const ops=[]
 if(run.steps.some(x=>x.result==='待确认'))ops.push(btn('驳回','ozAReject',run.id),btn('同意执行','ozAApprove',run.id,'primary'))
 if(run.steps.some(x=>x.result==='失败'))ops.push(btn('重试失败项','ozARetry',run.id))
 if(ozAutoCanUndo(run))ops.push(btn('撤销本轮','ozAUndo',run.id))
 ops.push(btn('关闭','draftCancel'))
 modal('执行明细 · '+run.id+(run.undone?'（已撤销）':''),`<div class="autoDialog"><div class="autoInfoGrid"><div><small>规则</small><b>${esc(run.ruleName)}</b><span>${run.ruleId}${run.dry?' · 试运行':''}</span></div><div><small>触发</small><b>${esc(run.trigger)}</b><span>${esc(run.at)} · ${esc(run.by==='系统调度'?'系统调度（模拟）':run.by)}</span></div><div><small>扫描 / 命中对象</small><b>${run.scanned} / ${run.matched}</b><span>${ozAutoRunBrief(run)}</span></div><div><small>状态</small><b>${ozAutoRunSt(run.status)}</b><span>${s.success||0} 成功 · ${s.skipped||0} 跳过 · ${s.pending||0} 待确认${s.only?' · '+s.only+' 仅判定':''}</span></div></div>
 ${run.steps.length?table(['店铺','对象','条件判定','动作 / API 口径','结果','说明'],rows):'<p class="muted">本轮扫描 '+run.scanned+' 项，没有命中任何条件。</p>'}
 <p class="hintTxt">本机模拟：动作只改本机 Ozon 演示数据（广告活动 / 商品价格库存 / 供货单草稿 / 发布任务 / 活动报名），不会调用真实 Ozon 接口。</p></div><div class="actions">${ops.join(' ')}</div>`,true)
}
// 新建 / 编辑向导（4 步：触发源 → 条件与护栏 → 动作编排 → 模式与确认）
const OZ_AUTO_WIZ_STEPS=['触发源','条件与护栏','动作编排','模式与确认']
function ozAutoWizChain(w){
 return w.actions.length?w.actions.map((k,i)=>{
  const a=OZ_AUTO_ACT[k],P=OZ_AUTO_PARAM[k]
  const param=P?`<label class="ozAwParam" title="${esc(P.tip)}"><span>${esc(P.label)}</span><span class="ozAwParamIn"><input type="number" data-ozap="${k}" min="${P.min}" max="${P.max}" step="${P.step}" value="${ozAutoParam(w,k)}"><i>${esc(P.unit)}</i></span><em>默认 ${P.def} · 范围 ${P.min}–${P.max}</em></label>`:''
  return `<div class="ozAwChainItem ${P?'hasParam':''}"><i class="ozAwStepNo">${i+1}</i><div><b>${esc(a.label)}</b><small>${esc(a.api)}</small>${param}</div><span class="ozAwOrd"><button type="button" data-act="ozAWizActUp" data-key="${i}" ${i===0?'disabled':''} title="上移">↑</button><button type="button" data-act="ozAWizActDown" data-key="${i}" ${i===w.actions.length-1?'disabled':''} title="下移">↓</button><button type="button" class="danger" data-act="ozAWizActDel" data-key="${i}" title="移除">✕</button></span></div>`}).join(''):'<div class="ozAwChainEmpty">还没有动作，从左侧点选加入</div>'
}
function ozAutoWizHtml(){
 const w=state.ozAWiz,T=OZ_AUTO_TRIG[w.trig]
 const bar=`<div class="autoWizSteps">${OZ_AUTO_WIZ_STEPS.map((s,i)=>`<span class="${i+1===w.step?'on':i+1<w.step?'done':''}"><i>${i+1<w.step?'✓':i+1}</i>${s}</span>`).join('<em>→</em>')}</div>`
 let body=''
 if(w.step===1){
  body=`<div class="ozAwTrigGrid">${Object.entries(OZ_AUTO_TRIG).map(([k,t])=>`<button type="button" class="autoTrigCard ${w.trig===k?'on':''}" data-act="ozAWizPick" data-key="${k}"><b>${t.label}${w.trig===k?' <i class="ozAwPickTick">✓</i>':''}</b><span>${t.desc}</span><small>${t.src}</small></button>`).join('')}</div><p class="hintTxt">触发源决定扫描什么数据、阈值怎么判定；下一步配置阈值、每轮上限与执行范围，再选动作链。</p>`
 }else if(w.step===2){
  const sc=ozScoped(),sel=w.shops==='all'||w.shops==null?sc.map(s=>s.i):sc.filter(s=>(w.shops||[]).includes(s.i)).map(s=>s.i)
  const allSel=sel.length===sc.length
  body=`<div class="ozAwForm">
   <label class="ozAwField full"><span class="ozAwFieldTop"><b>规则名称</b><em>必填 · 最多 24 字</em></span><input id="ozAwName" type="text" maxlength="24" value="${esc(w.name||'')}" placeholder="例如：${esc(T.defName)}"></label>
   <label class="ozAwField"><span class="ozAwFieldTop"><b>${T.thrLabel}</b><em>必填 · 阈值需大于 0</em></span><span class="ozAwInputUnit"><input id="ozAwThr" type="number" step="0.01" min="0" value="${w.thr}"><i>${T.unit||''}</i></span><small>当前触发：${esc(T.desc)}；判定依据来自 ${esc(T.src)}。</small></label>
   <label class="ozAwField"><span class="ozAwFieldTop"><b>每轮最多处理</b><em>1–50 个对象</em></span><span class="ozAwInputUnit"><input id="ozAwMax" type="number" min="1" max="50" value="${w.maxPerRun}"><i>个</i></span><small>超出上限的对象记为「超出本轮上限」，留到下一轮；每个对象按动作链依次执行。</small></label>
   <div class="ozAwField full"><span class="ozAwFieldTop"><b>执行范围（多选店铺）</b><span class="ozAwFieldActs"><button type="button" class="text" data-act="ozAWizAllShops">全选已授权店铺</button><button type="button" class="text" data-act="ozAWizNoShops">清空</button></span></span>
    <div class="autoShopPick ozAwShopPick" id="ozAwShops">${sc.map(s=>`<label class="autoShopItem"><input type="checkbox" value="${s.i}" ${sel.includes(s.i)?'checked':''}><span>${esc(s.short)}</span><small>${esc(s.code)}${s.type?' · '+esc(s.type):''}</small></label>`).join('')}</div>
    <small>${allSel?'当前已选全部 '+sc.length+' 家已授权店铺':`已选 ${sel.length} / ${sc.length} 家已授权店铺`}；待授权店铺不进入范围，顶部「主体 / 市场 / 店铺」筛选同时生效。</small></div>
  </div><p class="hintTxt">触发源：${esc(T.label)} · ${esc(T.desc)}</p>`
 }else if(w.step===3){
  const cards=OZ_AUTO_ACT_KEYS.map(k=>{const a=OZ_AUTO_ACT[k],ok=ozAutoActApplies(k,w.trig),on=w.actions.includes(k);return `<button type="button" class="ozAwActCard ${on?'on':''}" data-act="ozAWizActAdd" data-key="${k}"><span class="ozAwActTop"><b>${esc(a.label)}</b><i class="ozAwTag ${on?'on':''}">${on?'已加入':'可加入'}</i></span><small>${esc(a.desc)}</small><em class="${ok?'':'rare'}">${ok?'常见于：':'少见组合 · 常见于：'}${esc(k==='notify'?'全部触发源':ozAutoActTriggerTxt(k))}</em></button>`}).join('')
  body=`<div class="ozAwActWrap"><div class="ozAwActLib"><div class="ozAwActHead"><b>原子动作库</b><small>已接入引擎 ${OZ_AUTO_ACT_KEYS.length} 个 · 可任意组合</small></div><div class="ozAwActGrid">${cards}</div></div>
   <div class="ozAwActChain"><div class="ozAwActHead"><b>动作链 <em>${w.actions.length}</em></b><small>按顺序逐个执行</small></div>${ozAutoWizChain(w)}${w.actions.length&&!w.actions.includes('notify')?'<p class="hintTxt">未加入「生成提醒 / 待办」：执行结果只体现在执行中心，不写入提醒中心。</p>':''}</div></div>
   <p class="hintTxt">全部 ${OZ_AUTO_ACT_KEYS.length} 个原子动作不限触发源、可任意勾选与排序；动作链按顺序逐个执行，对某个对象用不上的动作（如对非广告对象暂停活动、对 FBO 仓改库存）会自动跳过并写明护栏原因，不会报错。调整周预算 / 按守护价改价 / 补货改库存 / 报名平台活动 可在右侧动作链里逐项改参数（留空或越界自动回到默认值与范围内）。</p>`
 }else{
  const hasWrite=w.actions.some(k=>OZ_AUTO_ACT[k]&&OZ_AUTO_ACT[k].write)
  const modes=[['auto','全自动','命中即执行，结果直接落库；仅当动作链只含提醒类动作时可用',hasWrite?'含写动作，不可全自动；请选「需确认」或去掉写动作':''],['confirm','需确认','命中后进入「待人工确认」，管理员审批后才落库',''],['notify','仅提醒','只执行提醒动作并写提醒中心；写动作记为仅判定、不落库（不需要审批）','']]
  body=`<div class="autoModePick">${modes.map(([k,lb,d,tip])=>`<label class="autoModeCard ${w.mode===k?'on':''}${k==='auto'&&hasWrite?' off':''}"><input type="radio" name="ozAwMode" value="${k}" ${w.mode===k?'checked':''} ${k==='auto'&&hasWrite?'disabled':''}><div><b>${lb}</b><span>${d}</span>${tip?`<em class="ozAwModeTip">${tip}</em>`:''}</div></label>`).join('')}</div>
  <div class="autoSummary"><h4>规则预览</h4><p><b>${esc(w.name||T.defName)}</b> · ${esc(T.label)} · ${esc(T.thrLabel)} ${w.thr}${T.unit||''} · 每轮最多 ${w.maxPerRun} 个对象</p><p>动作链（${w.actions.length}）：${ozAutoActChips(w)||'未选择动作'}</p><p>范围：${esc(ozAutoRuleScopeTxt({shops:w.shops}))} · 模式：${(OZ_AUTO_MODE[w.mode]||[])[0]||'—'}</p>${hasWrite&&w.mode==='confirm'?'<p class="hintTxt">保存后：命中对象进入「待人工确认」，管理员同意后按动作链顺序落库，可在执行中心撤销。</p>':''}</div>`
 }
 const foot=`<div class="actions">${w.step>1?btn('上一步','ozAWizPrev'):btn('取消','draftCancel')}${w.step<4?`<button type="button" class="primary" data-act="ozAWizNext">下一步</button>`:`<button type="button" data-act="ozAWizSave" data-key="save">仅保存规则</button><button type="button" class="primary" data-act="ozAWizSave" data-key="run">保存并试运行</button>`}</div>`
 return `${bar}${body}<p id="ozAWizHint" class="hintTxt"></p>${foot}`
}
function ozAutoWizOpen(rule){
 state.ozAWiz=rule?{step:1,id:rule.id,name:rule.name,trig:rule.trig,thr:rule.thr,maxPerRun:rule.maxPerRun,actions:(rule.actions||[]).filter(k=>OZ_AUTO_ACT[k]),params:rule.params?JSON.parse(JSON.stringify(rule.params)):{},mode:rule.mode,shops:Array.isArray(rule.shops)?rule.shops.slice():'all'}:{step:1,id:null,name:OZ_AUTO_TRIG.ad.defName,trig:'ad',thr:OZ_AUTO_TRIG.ad.thr,maxPerRun:OZ_AUTO_TRIG.ad.max,actions:OZ_AUTO_TRIG.ad.acts.slice(),params:{},mode:OZ_AUTO_TRIG.ad.defMode,shops:'all'}
 modal(rule?'编辑自动化规则':'新建自动化规则',ozAutoWizHtml(),true)
}
function ozAutoWizRead(){
 const w=state.ozAWiz;if(!w)return
 const g=id=>document.getElementById(id)
 if(g('ozAwName'))w.name=g('ozAwName').value.trim()
 if(g('ozAwThr'))w.thr=+g('ozAwThr').value||0
 if(g('ozAwMax'))w.maxPerRun=Math.max(1,Math.min(50,+g('ozAwMax').value||1))
 document.querySelectorAll('[data-ozap]').forEach(el=>{const k=el.getAttribute('data-ozap'),P=OZ_AUTO_PARAM[k];if(!P)return;w.params=w.params||{};w.params[k]={[P.key]:ozAutoParamClamp(k,el.value)}})
 if(document.getElementById('ozAwShops')){const sel=[...document.querySelectorAll('#ozAwShops input:checked')].map(x=>+x.value);w.shops=!sel.length?[]:sel.length===ozScoped().length?'all':sel}
 const mr=document.querySelector('.autoModePick input:checked');if(mr){if(mr.value!=='auto'||!w.actions.some(k=>OZ_AUTO_ACT[k]&&OZ_AUTO_ACT[k].write))w.mode=mr.value}
}
// ---------- 动作分发 ----------
function ozAutoAct(d){
 const k=d.key||'',A=ozAutoDb()
 const openWiz=()=>modal(state.ozAWiz.id?'编辑自动化规则':'新建自动化规则',ozAutoWizHtml(),true)
 if(d.act==='ozATab'){state.ozATab=k||'自动化概览';state.ozQ='';state.ozPg=1;state.ozASt='';state.ozAMode='';state.ozATrg='';state.ozARunSt='';state.ozARunRule='';state.ozALibCap='';state.ozALibMod='';state.ozANticeSt='';render();return true}
 if(d.act==='ozAClear'){state.ozQ='';state.ozASt='';state.ozAMode='';state.ozATrg='';state.ozARunSt='';state.ozARunRule='';state.ozALibCap='';state.ozALibMod='';state.ozPg=1;render();return true}
 if(d.act==='ozATick'){if(roleOf()==='只读'){notify('只读角色不能执行巡检');return true}const n=ozAutoTick();notify(n?`今日巡检完成：自动执行 ${n} 条规则，结果已写入执行记录与提醒中心`:'今日巡检已完成，运行中的规则今日均已执行（幂等）');render();return true}
 if(d.act==='ozANoticeRead'){if(roleOf()==='只读'){notify('只读角色不能修改提醒状态');return true}const n=(A.notices||[]).find(x=>x.id===k);if(n&&!n.read){n.read=true;ozSave();render()}return true}
 if(d.act==='ozANoticeReadAll'){if(roleOf()==='只读'){notify('只读角色不能修改提醒状态');return true}const un=(A.notices||[]).filter(x=>!x.read);if(!un.length){notify('没有未读提醒');return true}un.forEach(x=>x.read=true);ozSave();notify(`已把 ${un.length} 条提醒标为已读`);render();return true}
 if(d.act==='ozANew'){ozAutoWizOpen(null);return true}
 if(d.act==='ozAEdit'){const r=A.rules.find(x=>x.id===k);if(r){ozAutoWizOpen(r);return true}}
 if(d.act==='ozAWizPick'){const T=OZ_AUTO_TRIG[k];if(!T){return true}const w=state.ozAWiz,old=OZ_AUTO_TRIG[w.trig]||OZ_AUTO_TRIG.ad;w.trig=k;w.thr=T.thr;w.maxPerRun=T.max;w.actions=T.acts.slice();w.mode=T.defMode;if(!w.name||w.name===old.defName||Object.values(OZ_AUTO_TRIG).some(x=>x.defName===w.name))w.name=T.defName;openWiz();return true}
 if(d.act==='ozAWizAllShops'){ozAutoWizRead();state.ozAWiz.shops='all';openWiz();return true}
 if(d.act==='ozAWizNoShops'){ozAutoWizRead();state.ozAWiz.shops=[];openWiz();return true}
 if(d.act==='ozAWizActAdd'){ozAutoWizRead();const w=state.ozAWiz;if(!OZ_AUTO_ACT[k]||w.actions.includes(k))return true;w.actions.push(k);openWiz();return true}
 if(d.act==='ozAWizActDel'){ozAutoWizRead();const w=state.ozAWiz,i=+k;if(i>=0&&i<w.actions.length)w.actions.splice(i,1);openWiz();return true}
 if(d.act==='ozAWizActUp'){ozAutoWizRead();const w=state.ozAWiz,i=+k;if(i>0&&i<w.actions.length){[w.actions[i-1],w.actions[i]]=[w.actions[i],w.actions[i-1]]}openWiz();return true}
 if(d.act==='ozAWizActDown'){ozAutoWizRead();const w=state.ozAWiz,i=+k;if(i>=0&&i<w.actions.length-1){[w.actions[i+1],w.actions[i]]=[w.actions[i],w.actions[i+1]]}openWiz();return true}
 if(d.act==='ozAWizPrev'){ozAutoWizRead();state.ozAWiz.step=Math.max(1,state.ozAWiz.step-1);openWiz();return true}
 if(d.act==='ozAWizNext'){
  ozAutoWizRead();const w=state.ozAWiz,hint=document.getElementById('ozAWizHint')
  if(w.step===2){if(!w.name){if(hint)hint.textContent='请填写规则名称';return true}if(!(w.thr>0)){if(hint)hint.textContent='阈值需大于 0';return true}if(Array.isArray(w.shops)&&!w.shops.length){if(hint)hint.textContent='请至少勾选一家店铺';return true}}
  if(w.step===3&&!w.actions.length){if(hint)hint.textContent='请至少加入一个原子动作';return true}
  if(w.step===3&&w.mode==='auto'&&w.actions.some(x=>OZ_AUTO_ACT[x]&&OZ_AUTO_ACT[x].write))w.mode='confirm'
  w.step=Math.min(4,w.step+1);openWiz();return true
 }
 if(d.act==='ozAWizSave'){
  ozAutoWizRead();const w=state.ozAWiz,hint=document.getElementById('ozAWizHint')
  if(!w.name){if(hint)hint.textContent='请填写规则名称';return true}
  if(!(w.thr>0)){if(hint)hint.textContent='阈值需大于 0';return true}
  if(!w.actions.length){if(hint)hint.textContent='请至少加入一个原子动作';return true}
  if(Array.isArray(w.shops)&&!w.shops.length){if(hint)hint.textContent='请回到上一步至少勾选一家店铺';return true}
  const hasWrite=w.actions.some(x=>OZ_AUTO_ACT[x]&&OZ_AUTO_ACT[x].write)
  if(w.mode==='auto'&&hasWrite){if(hint)hint.textContent='动作链含写动作，不能使用「全自动」；请改为「需确认」或「仅提醒」';return true}
  const params={};w.actions.forEach(k=>{const P=OZ_AUTO_PARAM[k];if(!P)return;const cur=w.params&&w.params[k],v=ozAutoParamClamp(k,cur?cur[P.key]:undefined);if(v!==P.def)params[k]={[P.key]:v}})
  let rule
  if(w.id){rule=A.rules.find(r=>r.id===w.id);if(!rule)return true;Object.assign(rule,{name:w.name,trig:w.trig,thr:w.thr,maxPerRun:w.maxPerRun,actions:w.actions.slice(),params,mode:w.mode,shops:w.shops||'all'})}
  else{rule={id:'AR-'+(++A.seq.rule),name:w.name,trig:w.trig,thr:w.thr,maxPerRun:w.maxPerRun,actions:w.actions.slice(),params,mode:w.mode,status:'运行中',shops:w.shops||'all',createdAt:ozAutoNow(),createdBy:state.user};A.rules.unshift(rule)}
  state.ozAWiz=null;dialog.close()
  if(k==='run'){const run=ozAutoExec(rule,{dry:true});A.runs.unshift(run);ozSave();notify(`规则已${w.id?'保存':'创建'}，已试运行：命中 ${run.matched} 个对象（仅判定，不落库）`);ozAutoRunDetail(run.id);return true}
  ozSave();notify(`规则「${rule.name}」已${w.id?'保存':'创建'}`);render();return true
 }
 if(d.act==='ozARunNow'){
  const r=A.rules.find(x=>x.id===k);if(!r)return true
  if(r.status!=='运行中'){notify('规则已暂停，请先恢复运行再执行');return true}
  const run=ozAutoExec(r,{});A.runs.unshift(run);ozAutoSyncNotices(run);ozSave()
  if(run.status==='待确认'){state.ozATab='待人工确认';notify(`已生成 ${run.stats.pending} 个待确认动作，请审批`);render();return true}
  const s=run.stats;notify(`「${r.name}」执行完成：成功 ${s.success} · 跳过 ${s.skipped}${s.failed?' · 失败 '+s.failed:''}`);ozAutoRunDetail(run.id);return true
 }
 if(d.act==='ozADryRun'){const r=A.rules.find(x=>x.id===k);if(!r)return true;const run=ozAutoExec(r,{dry:true});A.runs.unshift(run);ozSave();notify(`试运行完成：扫描 ${run.scanned} · 命中 ${run.matched}（仅判定，不落库）`);ozAutoRunDetail(run.id);return true}
 if(d.act==='ozAToggle'){const r=A.rules.find(x=>x.id===k);if(!r)return true;r.status=r.status==='运行中'?'已暂停':'运行中';ozSave();notify(`规则「${r.name}」已${r.status==='运行中'?'恢复运行':'暂停'}`);render();return true}
 if(d.act==='ozADelete'){const r=A.rules.find(x=>x.id===k);if(!r)return true;modal('删除规则',`<p>确认删除规则 <b>${esc(r.name)}</b>（${r.id}）？</p><p class="hintTxt">历史执行记录会保留；删除后不再出现在规则列表与调度中。</p><div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="ozADeleteDo" data-key="${r.id}">确认删除</button></div>`);return true}
 if(d.act==='ozADeleteDo'){A.rules=A.rules.filter(r=>r.id!==k);ozSave();dialog.close();notify('规则已删除');render();return true}
 if(d.act==='ozARuleDetail'){ozAutoRuleDetail(k);return true}
 if(d.act==='ozARunDetail'){ozAutoRunDetail(k);return true}
 if(d.act==='ozAApprove'){
  if(roleOf()!=='管理员'){notify('当前角色（'+roleOf()+'）无权审批自动化动作，请切换到管理员');return true}
  const run=A.runs.find(r=>r.id===k);if(!run)return true;dialog.close();ozStockReview(run);return true
 }
 if(d.act==='ozAStockConfirm'){
  const run=A.runs.find(x=>x.id===k)
  if(!run||roleOf()!=='管理员')return true
  run.steps.filter(s=>s.result==='待确认'&&s.plan?.kind==='stock').forEach((s,i)=>s.verified=Number($('#ozCount'+i)?.value)||0)
  dialog.close();ozAutoApproveRun(run);return true
 }
 if(d.act==='ozAReject'){
  if(roleOf()!=='管理员'){notify('当前角色（'+roleOf()+'）无权审批自动化动作，请切换到管理员');return true}
  const run=A.runs.find(r=>r.id===k);if(!run)return true;dialog.close();ozAutoRejectRun(run);return true
 }
 if(d.act==='ozARetry'){const run=A.runs.find(r=>r.id===k);if(run)ozAutoRetryFail(run);return true}
 if(d.act==='ozAUndo'){const run=A.runs.find(r=>r.id===k);if(run)ozAutoUndoRun(run);return true}
 return false
}