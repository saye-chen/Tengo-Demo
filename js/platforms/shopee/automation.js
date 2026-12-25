// ================= AI 自动化：触发器 → 条件 / 护栏 → 原子动作编排 → 人工确认 → 执行记录（本机模拟） =================
// 自动化只编排各模块已有的原子能力：有 Open API 的动作可全自动 / 需确认执行；只有卖家中心入口的动作只提醒或跳过并说明原因。
const AUTO_TABS=['自动化概览','自动化规则','执行中心','待人工确认','动作库与边界']
const AUTO_TRIG={
 stock:{label:'库存阈值',desc:'在售库存低于安全线时触发',thrLabel:'库存安全线（≤）',unit:'件',thr:30,max:5,defName:'售罄止损',defDesc:'在售库存低于安全线时暂停商品级在投广告、按安全线补货并生成提醒；店铺全站推广 / 多商品计划不自动暂停。',defMode:'auto',acts:['pause_ad','adjust_stock','notify'],src:'在线商品（product.get_item_base_info）'},
 ad:{label:'广告表现',desc:'在投广告近 7 天 ROAS 低于下限',thrLabel:'ROAS 下限（近 7 天）',unit:'',thr:3.2,max:3,defName:'广告止损',defDesc:'近 7 天 ROAS 低于下限的广告计划暂停投放或下调日预算；学习期、无 Open API 的类型跳过并说明原因。',defMode:'confirm',acts:['pause_ad','edit_budget','notify'],src:'广告投放（v2.ads.get_product_campaign_daily_performance）'},
 ad_scale:{label:'广告放量',desc:'在投广告近 7 天 ROAS 达标，可提预算 / 调目标',thrLabel:'ROAS 达标线（≥ 近 7 天）',unit:'',thr:2.5,max:3,defName:'广告放量扩投',defDesc:'近 7 天 ROAS ≥ 达标线的在投广告，日预算上调 20%；自定义 ROAS 出价可同步上调目标 ROAS 10%，避免放量后 ROI 被稀释。',defMode:'confirm',acts:['edit_budget','edit_roas','notify'],src:'广告投放（v2.ads.get_product_campaign_daily_performance）'},
 price:{label:'定价毛利',desc:'SKU 毛利率低于最低毛利率',thrLabel:'最低毛利率（%）',unit:'%',thr:16,max:10,defName:'定价守护',defDesc:'毛利率低于底线时按「成本 ÷（1 − 平台费率 − 最低毛利）」反推保底价，审核后调价；超出 price_limit 的 SKU 可改为下架处理。',defMode:'confirm',acts:['reprice','unlist_item','notify'],src:'在线商品（product.update_price / product.unlist_item）'},
 campaign:{label:'平台活动轮询',desc:'按轮询间隔检查活动报名策略',thrLabel:'最低毛利（%）',unit:'%',thr:12,max:10,defName:'平台活动自动报名',defDesc:'联动活动营销「批量策略」的轮询结果：底价 / 库存 / 限购护栏与跳过原因沿用策略，不重复提交。',defMode:'auto',acts:['campaign_enroll','notify'],src:'活动营销 · 批量策略（v2.offer.accept_offer + Tengo 编排）'},
 fulfill:{label:'履约超时',desc:'待发货 / 取消申请 / 售后待处理',thrLabel:'超时阈值（小时）',unit:'小时',thr:24,max:10,defName:'履约超时提醒',defDesc:'按店铺汇总待发货、取消申请与待处理售后并生成提醒；不改订单状态（履约与资金动作需人工处理）。',defMode:'notify',acts:['notify'],src:'订单管理（get_order_list 状态聚合）'},
 publish:{label:'发布失败',desc:'发布任务失败且可自动重试',thrLabel:'最大重试次数',unit:'次',thr:1,max:5,defName:'发布失败自愈',defDesc:'只重试确认失败且可重试的店铺任务；待核实先「重新查询结果」，授权失效需人工重新授权。',defMode:'confirm',acts:['retry_publish','requery_publish','notify'],src:'商品管理 / 发布记录（create_publish_task / add_item）'}
}
const AUTO_MODE={auto:['全自动','on'],confirm:['需确认','warn'],notify:['仅提醒','info']}
const AUTO_ACT={
 pause_ad:{label:'暂停广告计划',api:'v2.ads.edit_manual_product_ads / edit_gms_product_campaign'},
 edit_budget:{label:'调整日预算',api:'v2.ads.edit_manual_product_ads / edit_gms_product_campaign（改 daily_budget）'},
 edit_roas:{label:'调整目标 ROAS',api:'v2.ads.edit_manual_product_ads（仅 custom_roas 出价）'},
 reprice:{label:'按保底价改价',api:'product.update_price（单店覆盖，受 price_limit）'},
 adjust_stock:{label:'按安全线补货',api:'global_product.update_stock / product.update_stock'},
 unlist_item:{label:'下架商品',api:'product.unlist_item（需确认，不允许全自动）'},
 retry_publish:{label:'重试发布失败店铺',api:'global_product.create_publish_task / product.add_item（仅该店）'},
 requery_publish:{label:'重新查询发布结果',api:'global_product.get_publish_task_result（不重复提交）'},
 campaign_enroll:{label:'提交 / 确认平台活动报名',api:'v2.offer.accept_offer + Tengo 编排（无公开批量报名 API）'},
 notify:{label:'生成提醒 / 待办',api:'无平台写入（写本机操作日志）'}
}
const AUTO_CAP={auto:['可全自动','on'],confirm:['需确认','warn'],notify:['仅提醒','info'],manual:['不开放（仅人工）','off']}
const AUTO_LIB_MODS=['广告投放','在线商品','商品发布','活动营销','订单履约','财务管理','内容运营','联盟营销','店铺与授权','通用']
// 动作库与能力边界：覆盖各模块的原子能力，并严格区分「引擎已接入」与「仅目录 / 仅卖家中心入口」
const AUTO_LIB=[
 ['暂停低效广告计划','广告投放','v2.ads.edit_manual_product_ads / edit_gms_product_campaign','auto','全自动（止损）/ 需确认','AR1001 售罄止损 · AR1002 广告止损'],
 ['调整日预算（止损下调 / 放量上调）','广告投放','v2.ads.edit_manual_product_ads / edit_gms_product_campaign','confirm','需确认','AR1002 广告止损 · AR1008 广告放量扩投'],
 ['调整目标 ROAS','广告投放','v2.ads.edit_manual_product_ads（仅 custom_roas 出价）','confirm','需确认','AR1008 广告放量扩投'],
 ['恢复暂停的广告计划','广告投放','v2.ads.edit_manual_product_ads','confirm','需确认','未启用'],
 ['新建 / 复制广告计划','广告投放','v2.ads.create_*（按官方开放范围）','confirm','需确认（涉及扣费，不自动创建）','未启用'],
 ['调关键词出价 / 加否定词','广告投放','仅卖家中心 · Open API 未开放','notify','仅提醒','未启用'],
 ['按保底价改价','在线商品','product.update_price（单店覆盖，受 price_limit）','confirm','需确认','AR1003 定价守护'],
 ['按安全线补货（改库存）','在线商品','global_product.update_stock / product.update_stock','confirm','需确认','AR1007 低库存自动补货'],
 ['下架商品','在线商品','product.unlist_item','confirm','需确认（影响曝光，不允许全自动）','未启用（定价触发选「下架」且保底价超出 price_limit 时）'],
 ['上架商品','在线商品','product.list_item','confirm','需确认','未启用'],
 ['改标题 / 描述 / 图片','在线商品','product.update_item','confirm','需确认','未启用'],
 ['删除商品','在线商品','product.delete_item','manual','不开放（高风险，仅人工）','未启用'],
 ['重试发布失败店铺','商品发布','global_product.create_publish_task / product.add_item（仅失败店）','confirm','需确认（复用 global_item_id）','AR1006 发布失败自愈'],
 ['重新查询发布结果','商品发布','global_product.get_publish_task_result','notify','仅提醒（待核实先查后重试）','AR1006 发布失败自愈'],
 ['新建发布任务','商品发布','global_product.create_publish_task','confirm','需确认','未启用'],
 ['草稿缺字段修复','商品发布','—（字段缺失需人工补全）','notify','仅提醒','未启用'],
 ['平台活动报名','活动营销 · 批量策略','仅 v2.offer.accept_offer，无公开批量报名 API，由 Tengo 编排 CNSC 报名','auto','半自动 / 本地模拟','AR1004 平台活动自动报名'],
 ['创建 / 修改店铺折扣、券、秒杀','活动营销 · 店铺营销','shop 级营销 Open API（按官方开放范围）','confirm','需确认','未启用'],
 ['暂停 / 恢复店铺营销活动','活动营销 · 店铺营销','shop 级营销 Open API','confirm','需确认','未启用'],
 ['调整批量策略底价 / 库存 / 限购','活动营销 · 批量策略','Tengo 本地策略','confirm','需确认','未启用'],
 ['活动报名失败重试','活动营销 · 平台活动','v2.offer.accept_offer','confirm','需确认','未启用'],
 ['履约超时提醒（待发货 / 取消 / 售后）','订单履约','get_order_list 状态聚合','notify','仅提醒','AR1005 履约超时提醒'],
 ['批量发货 / 申请面单','订单履约','ship_order / get_tracking_number（shop 级）','confirm','需确认（履约动作不自动）','未启用'],
 ['处理取消申请 / 售后','订单履约','按订单状态对应接口','confirm','需确认','未启用'],
 ['订单备注 / 标记','订单履约','仅卖家中心 · Open API 未开放','notify','仅提醒','未启用'],
 ['物流异常提醒','订单履约','get_logistics_tracking','notify','仅提醒','未启用'],
 ['对账差异提醒','财务管理','get_escrow_detail / get_payout_detail','notify','仅提醒（资金不动账）','未启用'],
 ['提现 / 回款提醒','财务管理','get_wallet_transaction_list','notify','仅提醒','未启用'],
 ['异常退款 / 费用提醒','财务管理','get_escrow_detail','notify','仅提醒','未启用'],
 ['财务调账 / 提现执行','财务管理','仅卖家中心','manual','不开放（仅人工）','未启用'],
 ['内容发布 / 排期提醒','内容运营','无平台写入（本机内容运营）','notify','仅提醒','未启用'],
 ['视频 / 图文定时发布','内容运营','无公开 Open API','notify','仅提醒','未启用'],
 ['低效内容下架提醒','内容运营','—','notify','仅提醒','未启用'],
 ['达人邀约 / 合作跟进','联盟营销','AMS 接口（按官方开放范围）','notify','仅提醒','未启用'],
 ['高佣金计划提醒','联盟营销','AMS 接口','notify','仅提醒','未启用'],
 ['调整公开活动佣金','联盟营销','AMS 接口（按官方开放范围）','confirm','需确认','未启用'],
 ['店铺授权到期 / 失效提醒','店铺与授权','OAuth 授权流程','notify','仅提醒（自动化不做授权）','AR1006 授权失效时跳过'],
 ['授权到期自动续期','店铺与授权','OAuth 刷新','manual','不开放（需人工确认授权）','未启用'],
 ['生成提醒 / 待办','通用','无平台写入（写本机操作日志与待办）','notify','仅提醒','AR1001 / AR1004 / AR1005 / AR1006'],
 ['日报 / 周报摘要','通用','无平台写入','notify','仅提醒','未启用']
]
const AUTO_GUARD=[
 ['授权范围','待授权店铺（db.disabled）不进入任何规则的执行范围；顶部「主体 / 市场 / 店铺」范围同时生效'],
 ['能力边界','仅有卖家中心入口的动作（部分广告类型、店铺营销创建、授权、财务调账等）不执行，只标注原因或仅提醒，不做假接口'],
 ['执行上限','每轮最多处理 maxPerRun 个对象，超出部分记为「超出本轮上限」留到下一轮'],
 ['价格护栏','改价只按「成本 ÷（1 − 平台费率 − 最低毛利率）」反推保底价，且必须落在站点 price_limit 内；超限才可转下架'],
 ['库存护栏','补货只按安全线 2 倍补到共享仓，按 SKU 合计库存判定，不跨店改库存'],
 ['广告护栏','学习期广告不自动暂停 / 提预算；店铺全站推广由平台托管预算，不做自动调整；放量单次最多 +20%'],
 ['人工确认','下架、改价、预算调整、发布重试与所有「需确认」动作都由管理员审批后才落库']
]
const autoStatRow=(items,big)=>`<div class="mk2StatRow autoKpi n${items.length}${big?' big':''}">${items.map(([k,v,c,sub])=>`<div class="mk2Stat ${c||''}"><span class="mk2StatTop"><i class="mk2StatDot"></i><small>${k}</small></span><b>${v}</b>${sub?`<span class="mk2StatSub" title="${esc(String(sub))}">${sub}</span>`:''}</div>`).join('')}</div>`

// ---------- 数据：db.automation = {rules, runs, seq} ----------
function autoRulesSeed(){
 return [
  {id:'AR1001',name:'售罄止损',trig:'stock',thr:30,maxPerRun:5,actions:['pause_ad','notify'],mode:'auto',status:'运行中',shops:'all',createdAt:'2026-12-15 10:00',createdBy:'u1'},
  {id:'AR1002',name:'广告止损',trig:'ad',thr:3.2,maxPerRun:3,actions:['pause_ad','notify'],mode:'confirm',status:'运行中',shops:'all',createdAt:'2026-12-15 10:20',createdBy:'u1'},
  {id:'AR1003',name:'定价守护',trig:'price',thr:16,maxPerRun:10,actions:['reprice','notify'],mode:'confirm',status:'运行中',shops:'all',createdAt:'2026-12-15 10:40',createdBy:'u1'},
  {id:'AR1004',name:'平台活动自动报名',trig:'campaign',thr:12,maxPerRun:10,actions:['campaign_enroll','notify'],mode:'auto',status:'运行中',shops:'all',createdAt:'2026-12-15 11:00',createdBy:'u1'},
  {id:'AR1005',name:'履约超时提醒',trig:'fulfill',thr:24,maxPerRun:10,actions:['notify'],mode:'notify',status:'运行中',shops:'all',createdAt:'2026-12-15 11:20',createdBy:'u2'},
  {id:'AR1006',name:'发布失败自愈',trig:'publish',thr:1,maxPerRun:5,actions:['retry_publish','notify'],mode:'confirm',status:'运行中',shops:'all',createdAt:'2026-12-15 11:40',createdBy:'u1'},
  {id:'AR1007',name:'低库存自动补货',trig:'stock',thr:20,maxPerRun:5,actions:['adjust_stock','notify'],mode:'confirm',status:'运行中',shops:'all',createdAt:'2026-12-15 12:00',createdBy:'u1'},
  {id:'AR1008',name:'广告放量扩投',trig:'ad_scale',thr:2.5,maxPerRun:3,actions:['edit_budget','notify'],mode:'confirm',status:'运行中',shops:'all',createdAt:'2026-12-15 12:20',createdBy:'u1'}
 ]
}
function autoRuleDesc(r){return AUTO_TRIG[r.trig]?AUTO_TRIG[r.trig].defDesc:''}
function autoRuleTriggerTxt(r){const T=AUTO_TRIG[r.trig]||AUTO_TRIG.stock;return `${T.label} · ${T.thrLabel} ${r.thr}${T.unit||''}`}
function autoRuleThrTxt(r){const T=AUTO_TRIG[r.trig]||AUTO_TRIG.stock;return `${T.thrLabel.split('（')[0]} ${r.thr}${T.unit||''}`}
function autoRunTriggerTxt(r){
 const t={'stock':'定时巡检 · 库存 ≤ '+r.thr+' 件','ad':'定时巡检 · ROAS < '+r.thr,'ad_scale':'定时巡检 · ROAS ≥ '+r.thr,'price':'定时巡检 · 毛利 < '+r.thr+'%','campaign':'轮询 · 每 30 分钟','fulfill':'定时巡检 · 超时 '+r.thr+' 小时','publish':'发布任务失败事件 · 重试 ≤ '+r.thr+' 次'}
 return t[r.trig]||'定时巡检 · 每 30 分钟'
}
function autoRuleCondTxt(r){const T=AUTO_TRIG[r.trig]||AUTO_TRIG.stock;return `${T.thrLabel} ${r.thr}${T.unit||''} · 每轮最多 ${r.maxPerRun} 个`}
function autoModeTag(m){const [lb,cls]=AUTO_MODE[m]||AUTO_MODE.auto;return `<span class="autoMode ${cls}"><i></i>${lb}</span>`}

function autoDb(){
 if(!db.automation||!Array.isArray(db.automation.rules)||!db.automation.rules.length){
  db.automation=autoSeed()
  return db.automation
 }
 const A=db.automation
 if(!Array.isArray(A.runs))A.runs=[]
 if(!A.seq||typeof A.seq!=='object')A.seq={rule:2000,run:9000}
 // 旧缓存兼容：按 id 补齐缺失的种子规则，并把序号抬高避免新建撞号
 const sd=autoRulesSeed(),ids=new Set(A.rules.map(r=>r.id))
 sd.forEach(r=>{if(!ids.has(r.id))A.rules.push(r)})
 A.seq.rule=Math.max(+A.seq.rule||0,2000)
 if((A.runs||[]).reduce((n,r)=>Math.max(n,+(String(r.id).replace(/\D/g,''))||0),0)>A.seq.run)A.seq.run=A.runs.reduce((n,r)=>Math.max(n,+(String(r.id).replace(/\D/g,''))||0),0)
 return A
}
function autoSeed(){
 const rules=autoRulesSeed()
 const meta=[['AR1001','dry','2026-12-16 14:00','12-16 14:00 定时巡检'],['AR1002','confirm','2026-12-16 14:00','12-16 14:00 定时巡检'],['AR1003','confirm','2026-12-16 13:30','12-16 13:30 定时巡检'],['AR1004','report','2026-12-16 14:00','12-16 14:00 轮询（每 30 分钟）'],['AR1005','report','2026-12-16 14:00','12-16 14:00 定时巡检'],['AR1006','confirm','2026-12-16 13:00','12-16 13:00 发布任务事件'],['AR1007','confirm','2026-12-16 13:50','12-16 13:50 定时巡检'],['AR1008','confirm','2026-12-16 14:00','12-16 14:00 定时巡检']]
 const runs=meta.map(([rid,mode,at,trig],i)=>{
  const r=rules.find(x=>x.id===rid)
  return autoExec(r,{seed:mode,allScope:true,at,trigger:trig,id:'RUN'+(9001+i),by:'系统调度'})
 })
 // 近 6 天历史执行：由当日判定结果按比例切片派生，只保留 成功 / 跳过 / 仅判定，不产生待确认、不可撤销
 const hist=[],ratios=[0.35,0.5,0.42,0.62,0.72,0.85],times=['09:00','12:00','15:00','18:00']
 let seq=9000+runs.length
 for(let d=6;d>=1;d--){
  const day='2026-12-'+String(16-d).padStart(2,'0')
  runs.forEach((base,i)=>{
   const r=rules.find(x=>x.id===base.ruleId)||{id:base.ruleId,name:base.ruleName,trig:base.trig}
   const keep=(base.steps||[]).filter(s=>['成功','跳过','仅判定'].includes(s.result))
   const f=ratios[(d+i)%ratios.length],n=Math.min(keep.length,Math.round(keep.length*f))
   if(!n)return
   const steps=keep.slice(0,n).map(s=>({...s,snap:null}))
   hist.push(autoMakeRun(r,steps,Math.max(n,Math.round((+base.scanned||0)*f)),{id:'RUN'+(++seq),at:`${day} ${times[i%times.length]}`,by:'系统调度',dry:false,trigger:autoRunTriggerTxt(r)}))
  })
 }
 const all=runs.concat(hist)
 return {rules,runs:all,seq:{rule:2000,run:9000+all.length}}
}
const autoAllShops=()=>stores.filter(s=>!(db.disabled||[]).includes(s.i))
const autoRuleShops=(rule,allScope)=>allScope?autoAllShops():scoped().filter(s=>rule.shops==='all'||(rule.shops||[]).includes(s.i))
function autoRuleRuns(rid){return (autoDb().runs||[]).filter(r=>r.ruleId===rid).slice().sort((a,b)=>String(b.at).localeCompare(String(a.at))||String(b.id).localeCompare(String(a.id)))}
function autoPendingRuns(){return (autoDb().runs||[]).filter(r=>!r.undone&&r.steps.some(s=>s.result==='待确认'))}
function autoPendingCount(){return autoPendingRuns().reduce((n,r)=>n+r.steps.filter(s=>s.result==='待确认').length,0)}
function autoRunStats(runs){
 const c={success:0,skipped:0,pending:0,failed:0,only:0,rejected:0}
 runs.forEach(r=>(r.steps||[]).forEach(s=>{
  if(s.result==='成功')c.success++;else if(s.result==='跳过')c.skipped++;else if(s.result==='待确认')c.pending++;else if(s.result==='失败')c.failed++;else if(s.result==='仅判定')c.only++;else if(s.result==='已驳回')c.rejected++
 }))
 return c
}

// ---------- 规则判定：按触发类型扫描当前数据，返回命中项与护栏拦截原因 ----------
function autoEval(rule,allScope){
 const shops=autoRuleShops(rule,allScope)
 const T=AUTO_TRIG[rule.trig]||AUTO_TRIG.stock
 const thr=+rule.thr||T.thr, cap=Math.max(1,+rule.maxPerRun||T.max)
 const acts=Array.isArray(rule.actions)?rule.actions:T.acts
 const out={scanned:0,steps:[]}
 const push=st=>out.steps.push(st)
 if(rule.trig==='stock'){
  const items=db.shopItems.filter(si=>shops.some(s=>s.i===si.shopIdx)&&si.status==='在售')
  out.scanned=items.length
  items.forEach(si=>{
   const stock=(si.models||[]).reduce((n,m)=>n+(+m.stock||0),0)
   if(stock>thr)return
   const s=stores[si.shopIdx]
   const ads=(db.ads&&db.ads.campaigns?db.ads.campaigns:[]).filter(c=>c.shop===si.shopIdx&&c.status==='投放中'&&(c.items||[]).includes(si.itemId))
   const single=ads.find(c=>(c.items||[]).length===1&&adIsApi(c.type))
   const base={shop:si.shopIdx,target:si.name,tid:String(si.itemId),reason:`在售库存 ${stock} ≤ 安全线 ${thr}`}
   if(acts.includes('adjust_stock')&&stock<thr){
    const to=thr*2
    push({...base,act:`补货 ${stock} → ${to} 件`,actKey:'adjust_stock',api:'global_product.update_stock / product.update_stock',plan:{kind:'stock',shopIdx:si.shopIdx,itemId:si.itemId,from:stock,to,modelId:si.models?.[0]?.modelId},detail:`按安全线 2 倍补货（共享仓 +${to-stock} 件）`})
   }
   if(single&&acts.includes('pause_ad')){
    push({...base,act:`暂停广告计划 ${single.id}`,actKey:'pause_ad',api:single.type==='shop_gmv_max'?'v2.ads.edit_gms_product_campaign':'v2.ads.edit_manual_product_ads',plan:{kind:'pause_ad',campaignId:single.id},detail:`${single.name} · 商品级计划（items 仅含本商品）`})
   }else{
    const multi=ads.find(c=>(c.items||[]).length!==1)
    push({...base,act:'生成补货提醒',actKey:'notify',api:'—',plan:{kind:'notify',text:`补货提醒：${esc(si.name)}（${esc(s.name)}）在售库存 ${stock} ≤ 安全线 ${thr}`},detail:multi?`在投计划 ${multi.id} 为${multi.type==='shop_gmv_max'?'店铺全站推广':'多商品计划'}，暂停影响面过大，不自动暂停；仅提醒补货`:(ads.length?'在投广告非 Open API 类型，仅提醒补货':'当前无在投广告，仅提醒补货')})
   }
  })
 }else if(rule.trig==='ad'){
  const cs=(db.ads&&db.ads.campaigns?db.ads.campaigns:[]).filter(c=>shops.some(s=>s.i===c.shop)&&['投放中','学习期'].includes(c.status))
  out.scanned=cs.length
  const rows=cs.map(c=>({c,a:adAgg([c],7)})).filter(x=>x.a.spend>0&&x.a.roas<thr).sort((a,b)=>b.a.spend-a.a.spend)
  let used=0
  rows.forEach(({c,a})=>{
   const api=c.type==='shop_gmv_max'?'v2.ads.edit_gms_product_campaign':'v2.ads.edit_manual_product_ads'
   const base={shop:c.shop,target:`${c.name}（${c.id}）`,tid:c.id,reason:`近 7 天 ROAS ${a.roas.toFixed(2)} < 下限 ${thr} · 花费 ${money(a.spend)} · 成交 ${money(a.gmv)}`}
   if(c.status==='学习期')push({...base,act:'暂停广告计划',actKey:'pause_ad',api:'—',plan:null,guard:'学习期不干预：学习期内暂停会重置模型，等学习期结束再评估'})
   else if(!adIsApi(c.type))push({...base,act:'暂停广告计划',actKey:'pause_ad',api:'—',plan:null,guard:`「${adType(c.type).label}」仅卖家中心有入口，Open API 暂未开放，需人工在卖家中心处理`})
   else if(used>=cap)push({...base,act:'暂停广告计划',actKey:'pause_ad',api:'—',plan:null,guard:`超出本轮执行上限（${cap} 个），下一轮继续处理`})
   else{
    used++
    if(acts.includes('pause_ad'))push({...base,act:`暂停广告计划 ${c.id}`,actKey:'pause_ad',api,plan:{kind:'pause_ad',campaignId:c.id},detail:`${c.name} · 日预算 ${money(c.dailyBudget)} · 当前${c.status}`})
    if(acts.includes('edit_budget')&&c.dailyBudget>0){
     const to=Math.max(1,Math.round(c.dailyBudget*0.8))
     push({...base,act:`下调日预算 ${money(c.dailyBudget)} → ${money(to)}`,actKey:'edit_budget',api,plan:{kind:'budget',campaignId:c.id,from:c.dailyBudget,to},detail:'日预算 −20%（ROAS 低于下限先降速，不直接停投）'})
    }
    if(!acts.includes('pause_ad')&&!(acts.includes('edit_budget')&&c.dailyBudget>0))push({...base,act:'生成广告止损提醒',actKey:'notify',api:'—',plan:{kind:'notify',text:`广告止损提醒：${c.name}（${c.id}）近 7 天 ROAS ${a.roas.toFixed(2)} < 下限 ${thr}`},detail:'规则未启用暂停 / 降预算动作，仅提醒'})
   }
  })
 }else if(rule.trig==='ad_scale'){
  const cs=(db.ads&&db.ads.campaigns?db.ads.campaigns:[]).filter(c=>shops.some(s=>s.i===c.shop)&&c.status==='投放中'&&+c.dailyBudget>0)
  out.scanned=cs.length
  const rows=cs.map(c=>({c,a:adAgg([c],7)})).filter(x=>x.a.spend>0&&x.a.roas>=thr).sort((a,b)=>b.a.gmv-a.a.gmv)
  let used=0
  rows.forEach(({c,a})=>{
   const api=c.type==='shop_gmv_max'?'v2.ads.edit_gms_product_campaign':'v2.ads.edit_manual_product_ads'
   const base={shop:c.shop,target:`${c.name}（${c.id}）`,tid:c.id,reason:`近 7 天 ROAS ${a.roas.toFixed(2)} ≥ 达标线 ${thr} · 花费 ${money(a.spend)} · 成交 ${money(a.gmv)}`}
   if(c.type==='shop_gmv_max')push({...base,act:'上调日预算',actKey:'edit_budget',api:'—',plan:null,guard:'店铺全站推广由平台托管预算，不自动调整；请到「广告投放」查看优化建议'})
   else if(!adIsApi(c.type))push({...base,act:'上调日预算',actKey:'edit_budget',api:'—',plan:null,guard:`「${adType(c.type).label}」仅卖家中心有入口，Open API 暂未开放，需人工在卖家中心处理`})
   else if(used>=cap)push({...base,act:'上调日预算',actKey:'edit_budget',api:'—',plan:null,guard:`超出本轮执行上限（${cap} 个），下一轮继续处理`})
   else{
    used++
    if(acts.includes('edit_budget')){
     const to=Math.round(c.dailyBudget*1.2)
     push({...base,act:`上调日预算 ${money(c.dailyBudget)} → ${money(to)}`,actKey:'edit_budget',api,plan:{kind:'budget',campaignId:c.id,from:c.dailyBudget,to},detail:`日预算 +20%（ROAS ${a.roas.toFixed(2)} 高于达标线 ${thr}）`})
    }
    if(acts.includes('edit_roas')&&c.bidding==='custom_roas'&&+c.roasTarget>0){
     const to=+(c.roasTarget*1.1).toFixed(2)
     push({...base,act:`目标 ROAS ${c.roasTarget} → ${to}`,actKey:'edit_roas',api,plan:{kind:'roas',campaignId:c.id,from:c.roasTarget,to},detail:'目标 ROAS +10%，控制放量后 ROI 稀释'})
    }
    if(!acts.includes('edit_budget')&&!!(acts.includes('edit_roas')&&c.bidding==='custom_roas'))push({...base,act:'生成放量提醒',actKey:'notify',api:'—',plan:{kind:'notify',text:`放量提醒：${c.name}（${c.id}）近 7 天 ROAS ${a.roas.toFixed(2)}，可考虑提预算`},detail:'规则未启用改预算 / 改目标动作，仅提醒'})
   }
  })
 }else if(rule.trig==='price'){
  const line=thr/100
  db.shopItems.filter(si=>shops.some(s=>s.i===si.shopIdx)&&si.status==='在售').forEach(si=>{
   const s=stores[si.shopIdx],cur=siteCurrency[s.code],fx=rates[cur][1],dec=decFor(cur)
   ;(si.models||[]).forEach(m=>{
    const ci=siCostInfo(si,m);if(!(ci.cost>0))return
    out.scanned++
    const mg=siMargin(m,ci.cost,s.code);if(!mg||mg.pct>=line)return
    const raw=ci.cost/(1-mg.rate-line)*fx
    const to=dec===0?Math.ceil(raw):Math.ceil(raw*100)/100
    const base={shop:si.shopIdx,target:`${si.name} · ${m.label||'默认'}`,tid:si.itemId+':'+m.modelId,reason:`毛利率 ${pct(mg.pct)} < 最低 ${thr}% · 成本 ¥${ci.cost.toFixed(2)}（${siCostSrcTxt[ci.src]||ci.src}）`}
    if(s.sip==='附属店')return push({...base,act:'核对主店价格',plan:null,guard:'SIP 附属店不直接执行自动定价'})
    if(to<s.priceLimit[0]||to>s.priceLimit[1]){
     if(acts.includes('unlist_item'))push({...base,act:'下架商品',actKey:'unlist_item',api:'product.unlist_item',plan:{kind:'unlist',shopIdx:si.shopIdx,itemId:si.itemId},detail:`保底价 ${fmtCur(to,cur)} 超出 price_limit（${fmtPriceRange(s)}），按规则转下架，避免亏损出单`})
     else push({...base,act:'按保底价改价',actKey:'reprice',api:'product.update_price',plan:null,guard:`保底价 ${fmtCur(to,cur)} 超出站点 price_limit（${fmtPriceRange(s)}），需人工定价`})
    }
    else if(acts.includes('reprice'))push({...base,act:`改价 ${fmtCur(m.price,cur)} → ${fmtCur(to,cur)}`,actKey:'reprice',api:'product.update_price',plan:{kind:'reprice',shopIdx:si.shopIdx,itemId:si.itemId,modelId:m.modelId,from:m.price,to},detail:`保底价 = 成本 ¥${ci.cost.toFixed(2)} ÷（1 − 平台费率 ${pct(mg.rate)} − 最低毛利 ${thr}%）× 汇率 ${fx}，向上取整`})
    else push({...base,act:'生成毛利提醒',actKey:'notify',api:'—',plan:{kind:'notify',text:`毛利提醒：${esc(si.name)} / ${esc(m.label||'默认')} 毛利率 ${pct(mg.pct)} < 最低 ${thr}%`},detail:'规则未启用改价动作，仅提醒'})
   })
  })
 }else if(rule.trig==='campaign'){
  const sts=((db.marketing&&db.marketing.strategies)||[]).filter(s=>s.status==='运行中'&&(s.shopIdxs||[]).some(i=>shops.some(x=>x.i===i)))
  out.scanned=sts.length
  sts.forEach(s=>{
   const r=(s.rounds||[])[0],ok=!!(r&&r.submitted>0)
   push({shop:(s.shopIdxs||[])[0]??0,target:s.name,tid:s.id,reason:r?`轮询间隔 每 ${s.interval} 分钟 · 本轮扫描 ${r.scanned} · 提交 ${r.submitted} · 跳过 ${r.skipped}`:'尚未执行首轮',act:'提交 / 确认活动报名',actKey:'campaign_enroll',api:'v2.offer.accept_offer + Tengo 编排',plan:null,reportResult:r?(ok?'成功':'跳过'):'跳过',detail:r?`覆盖：${s.campScope==='all'?'全部活动（含后续新开放）':(s.campaignIds||[]).join('、')} · 最低 ${s.minDiscount} 折${s.minMargin?' / 毛利 ≥ '+s.minMargin+'%':''} · 跳过摘要：${(r.skips||[]).slice(0,3).map(x=>x.reason).join('；')||'—'}`:'策略还没有执行记录'})
  })
 }else if(rule.trig==='fulfill'){
  const mine=orders.filter(o=>shops.some(s=>s.i===o.shop.i))
  out.scanned=mine.length
  shops.forEach(s=>{
   const pend=mine.filter(o=>o.shop.i===s.i&&ordStatus(o)==='待发货').length
   const canc=mine.filter(o=>o.shop.i===s.i&&ordStatus(o)==='取消申请').length
   const aft=mine.filter(o=>o.shop.i===s.i&&ordCase(o)==='待处理').length
   if(!pend&&!canc&&!aft)return
   const txt=`履约提醒（${esc(s.name)}）：待发货 ${pend} 单${canc?' · 取消申请 '+canc+' 单':''}${aft?' · 售后待处理 '+aft+' 单':''}`
   push({shop:s.i,target:s.name,tid:'shop'+s.i,reason:`待发货 ${pend} · 取消申请 ${canc} · 待处理售后 ${aft}（阈值 ${thr} 小时，演示为基准日快照）`,act:'生成履约提醒',actKey:'notify',api:'—',plan:{kind:'notify',text:txt},reportResult:'成功',detail:'仅提醒，不改订单状态；请到「订单管理」处理'})
  })
 }else if(rule.trig==='publish'){
  const all=(db.publishTasks||[]).filter(t=>shops.some(s=>s.i===t.shopIdx))
  out.scanned=all.length
  all.filter(t=>['失败','待核实'].includes(t.status)).forEach(t=>{
   const s=stores[t.shopIdx],att=+t.attempt||1
   const base={shop:t.shopIdx,target:`${t.productName} · ${t.taskId}`,tid:t.taskId,reason:`${t.status} · ${t.failReason||'—'}${t.errorCode?'（'+t.errorCode+'）':''} · 第 ${att} 次提交`}
   if(t.status==='待核实')push({...base,act:'重新查询结果',actKey:'requery_publish',api:'global_product.get_publish_task_result',plan:null,guard:'结果待核实：先调用 get_publish_task_result 重新查询，确认失败才重试，避免重复创建 MPSKU'})
   else if(/AUTH/i.test(t.errorCode||''))push({...base,act:'重试发布',actKey:'retry_publish',api:'—',plan:null,guard:'店铺授权失效：需先到「公共 / 平台店铺」重新授权，自动化不做授权动作'})
   else if(att>thr)push({...base,act:'重试发布',actKey:'retry_publish',api:'—',plan:null,guard:`已达到最大重试次数（${thr} 次），转人工处理`})
   else push({...base,act:`重新发布 ${t.taskId}（第 ${att+1} 次）`,actKey:'retry_publish',api:t.pipeline==='global'?(t.globalItemId?`global_product.create_publish_task（复用 ${t.globalItemId}）`:'global_product.add_global_item → create_publish_task'):'product.add_item',plan:{kind:'retry_publish',taskId:t.taskId},detail:`只重试这一家店（${s.name}），不重跑已成功的店铺`})
  })
 }
 return out
}

// ---------- 执行与落库（只在确认 / 全自动时改本机数据） ----------
function autoApply(st,rule){
 const p=st.plan||{}
 const target=p.shopIdx??db.ads?.campaigns.find(x=>x.id===p.campaignId)?.shop??db.publishTasks.find(t=>t.taskId===p.taskId)?.shopIdx
 if(roleOf()==='只读'||(target!=null&&!scoped().some(s=>s.i===target)))return {result:'跳过',reason:'角色或授权范围已变化'}
 if(p.kind==='pause_ad'){
  const c=db.ads&&db.ads.campaigns.find(x=>x.id===p.campaignId)
  if(!c)return {result:'跳过',reason:'广告计划不存在'}
  if(c.status==='已暂停')return {result:'跳过',reason:'计划已是暂停状态（幂等跳过）'}
  const prev=c.status
  c.status='已暂停';c.updatedAt=nowStr();c.note='自动化规则 '+rule.id+' 暂停：'+st.reason
  log(c.shop,`自动化 · 暂停广告计划（v2.ads.${c.type==='shop_gmv_max'?'edit_gms_product_campaign':'edit_manual_product_ads'}） · ${c.name}（${c.id}） · ${rule.name}`,{adId:c.id,auto:rule.id})
  return {result:'成功',snap:{prev},detail:'已暂停，原状态「'+prev+'」'}
 }
 if(p.kind==='reprice'){
  const si=db.shopItems.find(x=>x.shopIdx===p.shopIdx&&x.itemId===p.itemId),m=si&&(si.models||[]).find(x=>x.modelId===p.modelId),s=stores[p.shopIdx]
  if(s?.sip==='附属店')return {result:'跳过',reason:'SIP 附属店请回主店核对定价'}
  if(!si||!m||!s)return {result:'跳过',reason:'商品或 SKU 不存在'}
  const cur=siteCurrency[s.code],prev=+m.price
  if(!(p.to>=s.priceLimit[0]&&p.to<=s.priceLimit[1]))return {result:'跳过',reason:'目标价超出 price_limit'}
  if(prev===p.to)return {result:'跳过',reason:'价格已是目标价（幂等跳过）'}
  m.price=p.to;si.updatedAt=nowStr()
  log(p.shopIdx,`自动化 · 改价（product.update_price） · ${si.name} / ${m.label||'默认'} ${fmtCur(prev,cur)} → ${fmtCur(p.to,cur)} · ${rule.name}`,{auto:rule.id})
  return {result:'成功',snap:{prev},detail:`已改价：${fmtCur(prev,cur)} → ${fmtCur(p.to,cur)}`}
 }
 if(p.kind==='retry_publish'){
  const t=db.publishTasks.find(x=>x.taskId===p.taskId)
  if(!t)return {result:'跳过',reason:'发布任务不存在'}
  if(!pkTaskAllowed(t,shTaskPolicy,'retry'))return {result:'跳过',reason:`任务当前为「${t.status}」，不是确认失败状态`}
  const prev={status:t.status,attempt:+t.attempt||1,failReason:t.failReason||'',errorCode:t.errorCode||'',itemId:t.itemId||null}
  t.status='待发布';t.failReason='';t.errorCode='';t.updatedAt=nowStr();t.itemId=null;t.operator=state.user;t.attempt=(+t.attempt||1)+1
  const d=getDraft(t.draftId),tgt=d&&(d.targets||[]).find(x=>x.taskId===t.taskId)
  if(tgt){tgt.status='待发布';tgt.failReason=''}
  log(t.shopIdx,`自动化 · 重新提交发布任务 ${t.taskId}（第 ${t.attempt} 次 · 复用 ${t.globalItemId||'商品草稿'}） · ${t.productName} · ${rule.name}`,{draftId:t.draftId,taskId:t.taskId,auto:rule.id})
  if(typeof kickTasks==='function')kickTasks([t.taskId])
  return {result:'成功',snap:prev,detail:`已重新提交（第 ${t.attempt} 次），等待平台返回结果`}
 }
 if(p.kind==='budget'){
  const c=db.ads&&db.ads.campaigns.find(x=>x.id===p.campaignId)
  if(!c)return {result:'跳过',reason:'广告计划不存在'}
  const prev=+c.dailyBudget||0
  if(prev===p.to)return {result:'跳过',reason:'日预算已是目标值（幂等跳过）'}
  c.dailyBudget=p.to;c.updatedAt=nowStr();c.note='自动化规则 '+rule.id+' 调整日预算：'+st.reason
  log(c.shop,`自动化 · 调整日预算（v2.ads.${c.type==='shop_gmv_max'?'edit_gms_product_campaign':'edit_manual_product_ads'}） · ${c.name}（${c.id}） ${money(prev)} → ${money(p.to)} · ${rule.name}`,{adId:c.id,auto:rule.id})
  return {result:'成功',snap:{prev},detail:`日预算已调整：${money(prev)} → ${money(p.to)}`}
 }
 if(p.kind==='roas'){
  const c=db.ads&&db.ads.campaigns.find(x=>x.id===p.campaignId)
  if(!c)return {result:'跳过',reason:'广告计划不存在'}
  const prev=+c.roasTarget||0
  if(prev===p.to)return {result:'跳过',reason:'目标 ROAS 已是目标值（幂等跳过）'}
  c.roasTarget=p.to;c.updatedAt=nowStr();c.note='自动化规则 '+rule.id+' 调整目标 ROAS'
  log(c.shop,`自动化 · 调整目标 ROAS（v2.ads.edit_manual_product_ads） · ${c.name}（${c.id}） ${prev} → ${p.to} · ${rule.name}`,{adId:c.id,auto:rule.id})
  return {result:'成功',snap:{prev},detail:`目标 ROAS 已调整：${prev} → ${p.to}`}
 }
 if(p.kind==='stock'){
  const si=db.shopItems.find(x=>x.shopIdx===p.shopIdx&&x.itemId===p.itemId),m=si&&(si.models||[])[0]
  if(!si||!m)return {result:'跳过',reason:'商品或 SKU 不存在'}
  if(si.status!=='在售')return {result:'跳过',reason:`商品当前为「${si.status}」，不在售不补货`}
  if(stores[si.shopIdx].sip==='附属店'||m.shopeeStock||si.models.length!==1||p.modelId!==m.modelId||!st.verified||roleOf()!=='管理员'||st.verified!==p.to)return {result:'跳过',reason:'需按 SKU 与卖家仓核实实物库存，请至在线商品调整'}
  const cur=(si.models||[]).reduce((n,x)=>n+(+x.stock||0),0)
  if(cur!==p.from)return {result:'跳过',reason:'库存快照已变化，请重新试算'}
  if(cur>=p.to)return {result:'跳过',reason:`当前库存 ${cur} 已达目标（幂等跳过）`}
  const wh=Object.keys(m.locStocks||{})[0]
  if(!wh||Object.keys(m.locStocks).length!==1)return {result:'跳过',reason:'需人工指定卖家仓'}
  const prevLoc=m.locStocks[wh],prev=+m.stock||0
  m.locStocks[wh]=+prevLoc+p.to-cur;m.stock=prev+(p.to-cur);si.updatedAt=nowStr()
  log(p.shopIdx,`自动化 · 补货改库存（product.update_stock） · ${si.name} / ${m.label||'默认'} 库存 ${cur} → ${p.to} · ${rule.name}`,{auto:rule.id})
  return {result:'成功',snap:{prev,wh,prevLoc,modelId:m.modelId,after:m.stock,afterLoc:m.locStocks[wh]},detail:`库存已补到 ${p.to} 件（共享仓 +${p.to-cur}）`}
 }
 if(p.kind==='unlist'){
  const si=db.shopItems.find(x=>x.shopIdx===p.shopIdx&&x.itemId===p.itemId)
  if(!si)return {result:'跳过',reason:'商品不存在'}
  if(si.status!=='在售')return {result:'跳过',reason:`商品当前为「${si.status}」（幂等跳过）`}
  const prev=si.status;si.status='下架';si.updatedAt=nowStr()
  log(p.shopIdx,`自动化 · 下架商品（product.unlist_item） · ${si.name}（${si.itemId}） · ${rule.name}`,{auto:rule.id})
  return {result:'成功',snap:{prev},detail:'已下架，原状态「'+prev+'」'}
 }
 if(p.kind==='notify'){
  log(st.shop,'自动化提醒 · '+(p.text||'').replace(/<[^>]+>/g,'')+' · '+rule.name,{auto:rule.id})
  return {result:'成功',detail:p.text?'已生成提醒（写本机操作日志）':'已生成提醒'}
 }
 return {result:'跳过',reason:'未识别的动作类型'}
}
function autoMakeRun(rule,steps,scanned,o){
 const c={success:0,skipped:0,pending:0,failed:0,only:0,rejected:0}
 steps.forEach(s=>{
  if(s.result==='成功')c.success++;else if(s.result==='跳过')c.skipped++;else if(s.result==='待确认')c.pending++;else if(s.result==='失败')c.failed++;else if(s.result==='仅判定')c.only++;else if(s.result==='已驳回')c.rejected++
 })
 let status='已跳过'
 if(o.dry||c.only)status='仅判定'
 else if(c.pending)status='待确认'
 else if(c.failed&&(c.success||c.skipped))status='部分成功'
 else if(c.failed)status='失败'
 else if(c.success)status='成功'
 else if(c.rejected)status='已驳回'
 return {id:o.id,ruleId:rule.id,ruleName:rule.name,trig:rule.trig,at:o.at,by:o.by,dry:!!o.dry,trigger:o.trigger||'',scanned,matched:steps.length,status,stats:c,steps,undone:false}
}
function autoExec(rule,opts){
 opts=opts||{}
 const seed=opts.seed||'',dry=opts.dry||seed==='dry'
 const ev=autoEval(rule,opts.allScope)
 const steps=ev.steps.map(st=>{
  const o={shop:st.shop,target:st.target,tid:st.tid,cond:st.reason,act:st.act,actKey:st.actKey||'',api:st.api||'—',plan:st.plan||null,guard:st.guard||'',detail:st.detail||'',result:'',snap:null}
  if(st.guard){o.result='跳过';o.detail=st.guard}
  else if(dry){o.result='仅判定';o.detail=st.detail||''}
  else if(st.reportResult){
   o.result=st.reportResult;o.detail=st.detail||''
   if(!seed&&st.plan&&st.plan.kind==='notify')autoApply(o,rule)
  }else if(st.plan?.kind==='stock'&&!seed&&rule.mode!=='notify'){o.result='待确认';o.detail='仅为建议，盘点后方可同步'}
  else if(seed==='confirm'||(!seed&&rule.mode==='confirm')){o.result='待确认';o.detail=st.detail||''}
  else if(st.plan&&st.plan.kind==='notify'){o.result='成功';if(!seed)autoApply(o,rule);o.detail=st.detail||''}
  else if(seed){o.result='仅判定'}
  else{const ap=autoApply(o,rule);o.result=ap.result;if(ap.snap)o.snap=ap.snap;if(ap.detail)o.detail=ap.detail;if(ap.reason)o.detail=ap.reason}
  return o
 })
 const id=opts.id||('RUN'+String(++autoDb().seq.run))
 return autoMakeRun(rule,steps,ev.scanned,{id,at:opts.at||nowStr(),by:opts.by||state.user,dry,seed,trigger:opts.trigger||autoRunTriggerTxt(rule)})
}
function autoRecalc(run){const r=autoMakeRun({id:run.ruleId},run.steps,run.scanned,{id:run.id,at:run.at,by:run.by,dry:run.dry,trigger:run.trigger});run.status=r.status;run.stats=r.stats}
function shStockReview(run){
 const stock=run.steps.filter(s=>s.result==='待确认'&&s.plan?.kind==='stock')
 if(!stock.length)return autoApproveRun(run)
 const rows=stock.map((s,i)=>{
  const p=s.plan,si=getShopItem(p.shopIdx,p.itemId),m=si?.models?.[0],wh=Object.keys(m?.locStocks||{})
  const ok=si?.models.length===1&&wh.length===1&&m.modelId===p.modelId&&p.from===m.stock&&!m.shopeeStock
  return '<p>'+esc(stores[p.shopIdx]?.name)+' · '+esc(si?.name||s.target)+' · '+esc(m?.sku||'')+' · '+esc(wh.join('/'))+'</p>'+(ok?`<label>建议 ${p.to} 件 · 盘点可售数 <input type="number" min="0" id="shCount${i}" placeholder="留空跳过"></label>`:'多规格、平台库存或旧快照，请在在线商品逐仓核对，本次跳过')
 })
 modal('核实卖家仓库存','<p>仅在实盘数等于建议量时同步。其他待确认动作同时执行。</p>'+rows.join('')+btn('确认执行','autoStockConfirm',run.id,'primary'))
}
function autoApproveRun(run){
 if(roleOf()!=='管理员')return notify('仅管理员可审批')
 const A=autoDb(),rule=A.rules.find(r=>r.id===run.ruleId)||{id:run.ruleId,name:run.ruleName}
 run.steps.forEach(st=>{
  if(st.result!=='待确认')return
  const ap=autoApply(st,rule);st.result=ap.result;if(ap.snap)st.snap=ap.snap;if(ap.detail)st.detail=st.detail?st.detail+' · '+ap.detail:ap.detail;if(ap.reason)st.detail=ap.reason
 })
 autoRecalc(run);save()
 const n=run.steps.filter(s=>s.result==='成功').length
 notify(`已执行 ${n} 个动作（${run.id}）`);return render()
}
function autoRejectRun(run){
 run.steps.forEach(st=>{if(st.result==='待确认'){st.result='已驳回';st.detail='管理员驳回，动作未执行'}})
 autoRecalc(run);save();notify('已驳回 '+run.id+' 的待确认动作');return render()
}
function autoRetryFail(run){
 const rule=autoDb().rules.find(r=>r.id===run.ruleId)||{id:run.ruleId,name:run.ruleName}
 let n=0
 run.steps.forEach(st=>{if(st.result!=='失败')return;const ap=autoApply(st,rule);st.result=ap.result;if(ap.snap)st.snap=ap.snap;if(ap.detail)st.detail=ap.detail;if(ap.reason)st.detail=ap.reason;n++})
 autoRecalc(run);save();notify(n?'已重试 '+n+' 个失败项':'没有可重试的失败项');return render()
}
const autoCanUndo=run=>!run.undone&&run.steps.some(s=>s.result==='成功'&&s.snap&&s.plan&&['pause_ad','reprice','budget','roas','stock','unlist'].includes(s.plan.kind))
function autoUndoRun(run){
 if(roleOf()==='只读')return notify('只读角色不能撤销')
 if(!autoCanUndo(run))return notify('本轮没有可撤销的动作（提醒类动作与发布重试不可撤销）')
 let n=0,skip=0,conflicts=0
 run.steps.slice().reverse().forEach(st=>{
  if(st.result!=='成功'||!st.snap||!st.plan)return
  const p=st.plan,c=db.ads?.campaigns.find(x=>x.id===p.campaignId)
  const si=db.shopItems.find(x=>x.shopIdx===p.shopIdx&&x.itemId===p.itemId)
  const m=si?.models?.find(x=>x.modelId===p.modelId)
  const first=si?.models?.[0]
  const valid={pause_ad:c&&c.status==='已暂停',budget:c&&c.dailyBudget===p.to,roas:c&&c.roasTarget===p.to,
   reprice:m&&m.price===p.to,unlist:si&&si.status==='下架',
   stock:first&&first.modelId===st.snap.modelId&&first.stock===st.snap.after&&first.locStocks?.[st.snap.wh]===st.snap.afterLoc}
  if(!(p.kind in valid)){skip++;return}
  if(!valid[p.kind]||st.snap.prev==null||!scoped().some(s=>s.i===(si?.shopIdx??c?.shop))){conflicts++;st.detail='撤销冲突 · 当前值或范围已变化，保留现状';return}
  if(st.plan.kind==='pause_ad'){
   const c=db.ads&&db.ads.campaigns.find(x=>x.id===st.plan.campaignId)
   if(c&&st.snap.prev){c.status=st.snap.prev;c.updatedAt=nowStr();delete c.note;log(c.shop,`自动化 · 撤销本轮：恢复广告计划 ${c.id} 原状态「${st.snap.prev}」 · ${run.ruleName}`,{adId:c.id});n++}
  }else if(st.plan.kind==='reprice'){
   const si=db.shopItems.find(x=>x.shopIdx===st.plan.shopIdx&&x.itemId===st.plan.itemId),m=si&&(si.models||[]).find(x=>x.modelId===st.plan.modelId)
   if(m&&st.snap.prev!=null){m.price=st.snap.prev;si.updatedAt=nowStr();log(si.shopIdx,`自动化 · 撤销本轮：恢复改价 ${si.name} / ${m.label||'默认'} · ${run.ruleName}`,{});n++}
  }else if(st.plan.kind==='budget'){
   const c=db.ads&&db.ads.campaigns.find(x=>x.id===st.plan.campaignId)
   if(c&&st.snap.prev!=null){c.dailyBudget=st.snap.prev;c.updatedAt=nowStr();delete c.note;log(c.shop,`自动化 · 撤销本轮：恢复日预算 ${c.id} ${money(st.snap.prev)} · ${run.ruleName}`,{adId:c.id});n++}
  }else if(st.plan.kind==='roas'){
   const c=db.ads&&db.ads.campaigns.find(x=>x.id===st.plan.campaignId)
   if(c&&st.snap.prev!=null){c.roasTarget=st.snap.prev;c.updatedAt=nowStr();delete c.note;log(c.shop,`自动化 · 撤销本轮：恢复目标 ROAS ${c.id} ${st.snap.prev} · ${run.ruleName}`,{adId:c.id});n++}
  }else if(st.plan.kind==='stock'){
   const si=db.shopItems.find(x=>x.shopIdx===st.plan.shopIdx&&x.itemId===st.plan.itemId),m=si&&(si.models||[])[0]
   if(si&&m&&st.snap.prev!=null){m.locStocks[st.snap.wh]=st.snap.prevLoc;m.stock=st.snap.prev;si.updatedAt=nowStr();log(si.shopIdx,`自动化 · 撤销本轮：恢复库存 ${si.name} / ${m.label||'默认'} → ${st.snap.prev} · ${run.ruleName}`,{});n++}
  }else if(st.plan.kind==='unlist'){
   const si=db.shopItems.find(x=>x.shopIdx===st.plan.shopIdx&&x.itemId===st.plan.itemId)
   if(si&&st.snap.prev){si.status=st.snap.prev;si.updatedAt=nowStr();log(si.shopIdx,`自动化 · 撤销本轮：恢复商品状态 ${si.name} → ${st.snap.prev} · ${run.ruleName}`,{});n++}
  }else if(st.plan.kind==='retry_publish')skip++
 })
 run.undone=true
 run.status=conflicts||skip?(n?'部分撤销':'未恢复'):'已撤销'
 run.undoSummary={restored:n,conflicts,skipped:skip}
 save();notify(`恢复 ${n} 项 · 冲突 ${conflicts} 项 · 不可撤销 ${skip} 项`);return render()
}

// ---------- UI ----------
const autoPill=(label,cls)=>`<span class="autoPill ${cls||''}">${esc(label)}</span>`
function autoRunSt(st){const m={'成功':'on','部分成功':'warn','待确认':'warn','仅判定':'info','已跳过':'off','已撤销':'off','已驳回':'off','失败':'bad'};return autoPill(st,m[st]||'off')}
function autoActChips(rule){
 return (rule.actions||[]).map(k=>AUTO_ACT[k]?`<span class="autoChip" title="${esc(AUTO_ACT[k].api)}">${AUTO_ACT[k].label}</span>`:'').join('<i class="autoArrow">→</i>')
}
function autoRuleScopeTxt(r){
 if(r.shops==='all'||!r.shops||!r.shops.length)return '全部已授权店铺'
 return r.shops.map(i=>stores[i]?stores[i].name:('店 '+i)).join('、')
}
function autoRunBrief(run){const s=run.stats||{};return `<span class="autoBrief"><b>${s.success||0}</b> 成功${s.skipped?' · <b>'+s.skipped+'</b> 跳过':''}${s.pending?' · <b>'+s.pending+'</b> 待确认':''}${s.failed?' · <b>'+s.failed+'</b> 失败':''}${s.only?' · <b>'+s.only+'</b> 仅判定':''}</span>`}

function automation(){
 const A=autoDb()
 const tab=AUTO_TABS.includes(state.tab)?state.tab:'自动化概览'
 const pend=autoPendingCount()
 const badge=t=>t==='待人工确认'&&pend?`<i class="mk2TabN warn">${pend}</i>`:''
 const head=mk2Head('AI 自动化','触发器 → 条件 / 护栏 → 原子动作编排 → 人工确认 → 执行记录 · 本机模拟，不连接真实平台调度',`<button class="primary" data-act="autoNew">＋ 新建规则</button>`)
 let body
 if(tab==='自动化规则')body=autoRulesView(A)
 else if(tab==='执行中心')body=autoRunsView(A)
 else if(tab==='待人工确认')body=autoPendingView(A)
 else if(tab==='动作库与边界')body=autoLibView(A)
 else body=autoOverviewView(A)
 return `<div class="mk2Page autoPage">${head}${mk2Tabs(AUTO_TABS,tab,badge)}${body}</div>`
}


// ---------- 概览 BI 看板：近 7 天执行趋势 / 动作结果分布 / 规则效能 / 护栏拦截原因（全部由执行记录实时汇总） ----------
const AUTO_BI_COL={success:'#22b07d',pending:'#f0a020',skipped:'#b4bdd0',only:'#6c8cff',failed:'#e5484d'}
const AUTO_BI_LAB={success:'成功落动作',pending:'待确认',skipped:'护栏跳过',only:'仅判定（试运行）',failed:'失败'}
function autoGuardKind(g){
 if(/学习期/.test(g))return '学习期不干预'
 if(/未开放|仅卖家中心|无 Open API|无公开/.test(g))return '无 Open API / 仅卖家中心'
 if(/上限/.test(g))return '超出本轮上限'
 if(/price_limit/.test(g))return '超出 price_limit'
 if(/待核实|重新查询/.test(g))return '发布结果待核实'
 if(/授权/.test(g))return '店铺授权失效'
 if(/最大重试/.test(g))return '达到最大重试次数'
 if(/托管预算/.test(g))return '全站推广不自动调预算'
 return '其他护栏'
}
function autoDayList(runs){
 const days=[...new Set(runs.map(r=>String(r.at).slice(0,10)).filter(Boolean))].sort()
 const last=days.length?days[days.length-1]:'2026-12-16'
 const out=[]
 for(let k=6;k>=0;k--){const dt=new Date(last+'T00:00:00');dt.setDate(dt.getDate()-k);out.push(`${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}-${String(dt.getDate()).padStart(2,'0')}`)}
 return out
}
function autoTrendSVG(runs){
 const keys=['success','pending','skipped','only','failed']
 const days=autoDayList(runs),map={}
 days.forEach(d=>map[d]={success:0,pending:0,skipped:0,only:0,failed:0})
 runs.forEach(r=>{const d=String(r.at).slice(0,10),s=r.stats||{};if(!map[d])return;keys.forEach(k=>map[d][k]+=+(s[k]||0))})
 const tot=days.map(d=>keys.reduce((n,k)=>n+map[d][k],0))
 const max=Math.max(...tot,1),W=560,H=190,pl=30,pb=22,pt=10,ph=H-pb-pt,step=(W-pl-8)/7,bw=Math.round(step*0.46)
 const grid=[0,0.5,1].map(f=>{const y=pt+ph*(1-f);return `<line x1="${pl}" x2="${W-4}" y1="${y}" y2="${y}" stroke="#eef0f6"/><text x="${pl-6}" y="${y+3.5}" text-anchor="end" font-size="10" fill="#9aa3b5">${Math.round(max*f)}</text>`}).join('')
 const bars=days.map((d,i)=>{
  const x=pl+step*i+(step-bw)/2;let y=pt+ph
  const segs=keys.filter(k=>map[d][k]>0).map(k=>{const h=Math.max(2,Math.round(map[d][k]/max*ph));y-=h;return `<rect x="${x}" y="${y}" width="${bw}" height="${h}" rx="2" fill="${AUTO_BI_COL[k]}"><title>${d} · ${AUTO_BI_LAB[k]} ${map[d][k]}</title></rect>`}).join('')
  const empty=tot[i]?'':`<rect x="${x}" y="${pt+ph-2}" width="${bw}" height="2" rx="1" fill="#e7eaf2"><title>${d} 无执行</title></rect>`
  return `${segs}${empty}<text x="${x+bw/2}" y="${H-7}" text-anchor="middle" font-size="10" fill="#7b849a">${d.slice(5)}</text><text x="${x+bw/2}" y="${Math.max(y-4,pt+8)}" text-anchor="middle" font-size="9.5" fill="#9aa3b5">${tot[i]||''}</text>`
 }).join('')
 return `<svg class="autoChartSvg" viewBox="0 0 ${W} ${H}" role="img" aria-label="近 7 天执行趋势">${grid}${bars}</svg>`
}
function autoDonutSVG(parts,total){
 const R=54,C=2*Math.PI*R;let off=0
 const arcs=parts.filter(p=>p.v>0).map(p=>{const len=total?p.v/total*C:0;const s=`<circle cx="70" cy="70" r="${R}" fill="none" stroke="${p.c}" stroke-width="16" stroke-dasharray="${len} ${C-len}" stroke-dashoffset="${-off}" transform="rotate(-90 70 70)"><title>${p.k} ${p.v}（${total?Math.round(p.v/total*100):0}%）</title></circle>`;off+=len;return s}).join('')
 return `<svg class="autoDonutSvg" viewBox="0 0 140 140" role="img" aria-label="动作结果分布"><circle cx="70" cy="70" r="${R}" fill="none" stroke="#eef0f6" stroke-width="16"/>${arcs}<text x="70" y="67" text-anchor="middle" font-size="21" font-weight="700" fill="#1a2339">${total}</text><text x="70" y="84" text-anchor="middle" font-size="10" fill="#7b849a">动作步骤</text></svg>`
}
function autoBiBoard(A,runs){
 const st=autoRunStats(runs)
 const parts=[['success',st.success,'成功落动作'],['pending',st.pending,'待确认'],['skipped',st.skipped,'护栏跳过'],['only',st.only,'仅判定（试运行）'],['failed',st.failed,'失败']].map(([k,v,lb])=>({k:lb,v,c:AUTO_BI_COL[k]}))
 const total=parts.reduce((n,p)=>n+p.v,0)
 const legend=parts.map(p=>`<span><i style="background:${p.c}"></i>${p.k}<b>${p.v}</b></span>`).join('')
 const trendLegend=['success','pending','skipped','only'].map(k=>`<span><i style="background:${AUTO_BI_COL[k]}"></i>${AUTO_BI_LAB[k]}</span>`).join('')
 const ruleAgg=A.rules.map(r=>{const rs=runs.filter(x=>x.ruleId===r.id),s=autoRunStats(rs);return {r,scanned:rs.reduce((n,x)=>n+(+x.scanned||0),0),matched:rs.reduce((n,x)=>n+(+x.matched||0),0),done:s.success+s.pending,skip:s.skipped}}).filter(x=>x.scanned>0).sort((a,b)=>b.matched-a.matched).slice(0,6)
 const maxM=Math.max(...ruleAgg.map(x=>x.matched),1)
 const ruleBars=ruleAgg.map(x=>{const pm=Math.max(3,Math.round(x.matched/maxM*100)),pd=Math.round(x.done/maxM*100);return `<div class="autoHBar" title="${esc(x.r.name)}：7 天扫描 ${x.scanned} · 命中 ${x.matched} · 落动作 ${x.done} · 护栏跳过 ${x.skip}"><span class="autoHBLabel">${esc(x.r.name)}</span><div class="autoHBTrack"><i style="width:${pm}%"></i><u style="width:${pd}%"></u></div><span class="autoHBVal"><b>${x.matched}</b>/${x.done}</span></div>`}).join('')||'<p class="muted">暂无数据</p>'
 const gm={}
 runs.forEach(r=>(r.steps||[]).forEach(s=>{if(s.result==='跳过'&&s.guard){const k=autoGuardKind(s.guard);gm[k]=(gm[k]||0)+1}}))
 const gArr=Object.entries(gm).sort((a,b)=>b[1]-a[1]).slice(0,6),maxG=Math.max(...gArr.map(x=>x[1]),1)
 const gBars=gArr.map(([k,v])=>`<div class="autoHBar" title="${esc(k)}：${v} 次"><span class="autoHBLabel">${esc(k)}</span><div class="autoHBTrack"><i class="warn" style="width:${Math.max(4,Math.round(v/maxG*100))}%"></i></div><span class="autoHBVal"><b>${v}</b> 次</span></div>`).join('')||'<p class="muted">暂无护栏拦截</p>'
 const steps=runs.reduce((n,r)=>n+(r.steps||[]).length,0)
 return `<section class="autoBi">
  <div class="autoBiHead"><div><h3>自动化 BI 看板</h3><small>近 7 天执行趋势 · 动作结果分布 · 规则效能 · 护栏拦截原因（实时由执行记录汇总）</small></div><span class="autoScope">${runs.length} 条执行记录 · ${steps} 个动作步骤</span></div>
  <div class="autoBiGrid">
   <article class="card autoBiCard"><div class="autoBiTitle"><b>近 7 天执行趋势</b><div class="autoBiLegend">${trendLegend}</div></div>${autoTrendSVG(runs)}</article>
   <article class="card autoBiCard"><div class="autoBiTitle"><b>动作结果分布</b><small>全部执行记录</small></div><div class="autoDonutWrap">${autoDonutSVG(parts,total)}<div class="autoDonutLegend">${legend}</div></div></article>
   <article class="card autoBiCard"><div class="autoBiTitle"><b>规则效能</b><span class="autoBiKey"><i></i>命中 <u></u>落动作</span></div><div class="autoHBars">${ruleBars}</div></article>
   <article class="card autoBiCard"><div class="autoBiTitle"><b>护栏拦截原因 TOP</b><small>命中条件但被护栏拦下，不执行</small></div><div class="autoHBars">${gBars}</div></article>
  </div>
 </section>`
}

function autoOverviewView(A){
 const runs=A.runs.slice().sort((a,b)=>String(b.at).localeCompare(String(a.at))||String(b.id).localeCompare(String(a.id)))
 const live=A.rules.filter(r=>r.status==='运行中')
 const cnt=m=>A.rules.filter(r=>r.mode===m).length
 const st=autoRunStats(runs),pend=autoPendingCount()
 const kpi=[
  ['运行中规则',`${live.length} / ${A.rules.length}`,'on',`全自动 ${cnt('auto')} · 需确认 ${cnt('confirm')} · 仅提醒 ${cnt('notify')}`],
  ['待人工确认',pend,pend?'warn':'off','需管理员审批后才落动作'],
  ['已落动作',st.success,'on','近 7 天自动执行 / 审批通过 / 提醒'],
  ['护栏跳过',st.skipped,'warn','条件命中但被护栏拦截'],
  ['执行失败',st.failed,st.failed?'warn':'off','可在执行中心只重试失败项'],
  ['累计节省操作',`${(st.success+pend)*1} 次`,'info','每次替代人工 1 次点击处理']
 ]
 const ruleRows=live.map(r=>{
  const last=autoRuleRuns(r.id)[0],T=AUTO_TRIG[r.trig]
  return [`<b>${esc(r.name)}</b><small>${r.id}${last?` · 上次 ${esc(last.at.slice(5,16))} ${esc(last.status)}`:''}</small>`,`<span class="autoTrigTag">${T.label}</span><small>${esc(autoRuleThrTxt(r))}</small>`,`${autoActChips(r)}<small>${autoModeTag(r.mode)} · 每轮上限 ${r.maxPerRun}</small>`,`<div class="autoOps">${btn('立即执行','autoRunNow',r.id,'primary')}${btn('详情','autoRuleDetail',r.id)}</div>`]
 })
 const recent=runs.slice(0,6).map(r=>`<button type="button" class="autoRunItem" data-act="autoRunDetail" data-key="${r.id}">
  <span class="autoRunTop"><b>${esc(r.ruleName)}</b>${autoRunSt(r.status)}</span>
  <span class="autoRunMeta">${esc(r.at)} · ${esc(r.trigger)}</span>
  <span class="autoRunMeta">扫描 ${r.scanned} · 命中 ${r.matched} · ${autoRunBrief(r)}</span>
 </button>`).join('')||'<p class="muted">还没有执行记录，点击规则「立即执行」或「试运行」生成。</p>'
 const guards=`<div class="autoGuards">${AUTO_GUARD.map(([k,v])=>`<div><b>${k}</b><span>${esc(v)}</span></div>`).join('')}</div>`
 return `${autoStatRow(kpi,true)}${autoBiBoard(A,runs)}<div class="autoGrid"><section class="card"><div class="autoSecHead"><div><h3>规则运行态</h3><small>运行中的规则按当前数据执行一轮：条件判定 → 护栏 → 动作结果，全部写入执行记录</small></div><span class="autoScope">范围：${scoped().length} 家已授权店铺 · 跟随顶部筛选</span></div>${ruleRows.length?table(['规则','触发 / 阈值','动作链','操作'],ruleRows):empty('还没有运行中的规则')}</section>
  <section class="card"><div class="autoSecHead"><div><h3>最近执行</h3><small>点击查看逐步判定与动作结果</small></div><button class="text" data-tab="执行中心" data-act="autoGoTab">全部记录 →</button></div><div class="autoRunsList">${recent}</div></section></div>
  <section class="card"><div class="autoSecHead"><div><h3>护栏与能力边界</h3><small>自动化 = 原子动作 × 可编排 × 有触发 × 有护栏 × 可审批 × 可追溯</small></div>${link('公共/平台店铺','店铺授权 →')}</div>${guards}</section>`
}

function autoRulesView(A){
 const q=(state.autoQ||'').trim().toLowerCase().split(/\s+/).filter(Boolean)
 const list=A.rules.filter(r=>{
  if(state.autoSt&&r.status!==state.autoSt)return false
  if(state.autoMode&&r.mode!==state.autoMode)return false
  if(state.autoTrg&&r.trig!==state.autoTrg)return false
  if(q.length){const hay=[r.id,r.name,r.status,r.trig,AUTO_TRIG[r.trig].label,...(r.actions||[]).map(k=>AUTO_ACT[k]?AUTO_ACT[k].label:'')].join(' ').toLowerCase();if(!q.every(w=>hay.includes(w)))return false}
  return true
 })
 const hasFilter=state.autoQ||state.autoSt||state.autoMode||state.autoTrg
 const toolbox=`<div class="filters toolbar mk2Toolbar autoToolbar"><span class="mk2FilterTag">筛选</span>${mk2Search('autoQ','搜索规则名称 / ID / 触发 / 动作')}${mk2Select('autoSt','状态',[['运行中','运行中'],['已暂停','已暂停']])}${mk2Select('autoMode','模式',[['auto','全自动'],['confirm','需确认'],['notify','仅提醒']])}${mk2Select('autoTrg','触发',Object.keys(AUTO_TRIG).map(k=>[k,AUTO_TRIG[k].label]))}${hasFilter?`<button class="autoClr" data-act="autoClearF">✕ 清空筛选</button>`:''}<span class="mk2Scope">共 ${A.rules.length} 条规则 · 每页 5 条</span></div>`
 const sl=mk2Slice(list,'arules',[state.autoQ,state.autoSt,state.autoMode,state.autoTrg].join('|'),5)

 const rows=sl.items.map(r=>{
  const last=autoRuleRuns(r.id)[0]
  return [`<b>${esc(r.name)}</b><small>${r.id} · ${esc(r.createdAt.slice(0,16))}</small><small class="autoDesc" title="${esc(autoRuleDesc(r))}">${esc(autoRuleDesc(r))}</small>`,`<span class="autoTrigTag">${esc(AUTO_TRIG[r.trig].label)}</span><small>${esc(autoRuleTriggerTxt(r))}</small><small>${esc(autoRuleCondTxt(r))}</small>`,`${autoActChips(r)}<small>${esc(autoRuleScopeTxt(r))}</small>`,`<div class="autoRuleMeta">${autoModeTag(r.mode)}<span class="autoStatTag ${r.status==='运行中'?'on':'off'}"><i></i>${r.status}</span></div>${last?`<small title="${esc(last.at)}">最近 ${esc(last.at.slice(5,16))}</small>${autoRunSt(last.status)}`:'<small class="muted">尚未执行</small>'}`,`<div class="autoOps">${r.status==='运行中'?btn('立即执行','autoRunNow',r.id,'primary'):''}${btn('详情','autoRuleDetail',r.id)}</div>`]
 })
 const body=sl.items.length?`<div class="autoListView">${panel(['规则','触发 / 条件','动作链','模式 / 状态','操作'],rows)}</div>${mk2Pager(sl)}`:`<div class="card mk2Empty"><b>${A.rules.length?'当前筛选条件下暂无规则':'还没有自动化规则'}</b><p>选择触发源（库存 / 广告 / 毛利 / 活动 / 履约 / 发布失败），配置阈值与护栏，再编排原子动作。</p></div>`
 return `${autoStatRow([['规则总数',A.rules.length,'info',''],['运行中',A.rules.filter(r=>r.status==='运行中').length,'on','定时 / 事件触发'],['已暂停',A.rules.filter(r=>r.status==='已暂停').length,'warn','暂停不执行'],['全自动',A.rules.filter(r=>r.mode==='auto').length,'on','无需审批'],['需确认',A.rules.filter(r=>r.mode==='confirm').length,'warn','管理员审批'],['仅提醒',A.rules.filter(r=>r.mode==='notify').length,'info','不改数据']])}${toolbox}${body}`
}

function autoRunMatches(run,f){
 if(state.autoRunSt&&run.status!==state.autoRunSt)return false
 if(state.autoRunRule&&run.ruleId!==state.autoRunRule)return false
 if(f.length){const hay=[run.id,run.ruleName,run.trigger,run.ruleId,...(run.steps||[]).map(s=>s.target)].join(' ').toLowerCase();if(!f.every(w=>hay.includes(w)))return false}
 return true
}
function autoRunsView(A){
 const f=(state.autoRunQ||'').trim().toLowerCase().split(/\s+/).filter(Boolean)
 const all=A.runs.slice().sort((a,b)=>String(b.at).localeCompare(String(a.at))||String(b.id).localeCompare(String(a.id)))
 const list=all.filter(r=>autoRunMatches(r,f))
 const hasFilter=state.autoRunQ||state.autoRunSt||state.autoRunRule
 const toolbox=`<div class="filters toolbar mk2Toolbar autoToolbar"><span class="mk2FilterTag">筛选</span>${mk2Search('autoRunQ','搜索执行 ID / 规则 / 对象')}${mk2Select('autoRunSt','状态',['成功','部分成功','待确认','仅判定','已跳过','已驳回','已撤销','失败'].map(x=>[x,x]))}${mk2Select('autoRunRule','规则',A.rules.map(r=>[r.id,r.name]))}${hasFilter?`<button class="autoClr" data-act="autoClearF">✕ 清空筛选</button>`:''}<span class="mk2Scope">共 ${all.length} 条执行记录 · 每页 5 条</span></div>`
 const sl=mk2Slice(list,'aruns',[state.autoRunQ,state.autoRunSt,state.autoRunRule].join('|'),5)
 const rows=sl.items.map(r=>{
  const ops=[btn('明细','autoRunDetail',r.id)]
  if(r.steps.some(s=>s.result==='待确认'))ops.push(btn('去确认','autoGoPending','','primary'))
  if(r.steps.some(s=>s.result==='失败'))ops.push(btn('重试失败项','autoRetryFail',r.id))
  if(autoCanUndo(r))ops.push(btn('撤销本轮','autoUndo',r.id))
  const s=r.stats||{}
  return [`<b>${r.id}</b><small>${esc(r.at)} · ${esc(r.by==='系统调度'?'系统调度（模拟）':r.by)}</small>`,`<b>${esc(r.ruleName)}</b><small>${r.ruleId}${r.dry?' · 试运行':''}</small>`,`<small>${esc(r.trigger)}</small>`,`<small>扫描 ${r.scanned} · 命中 ${r.matched}</small>`,`<span class="autoBrief"><b>${s.success||0}</b> 成功 · <b>${s.skipped||0}</b> 跳过${s.pending?' · <b>'+s.pending+'</b> 待确认':''}${s.failed?' · <b>'+s.failed+'</b> 失败':''}${s.only?' · <b>'+s.only+'</b> 仅判定':''}</span>`,autoRunSt(r.status),`<div class="autoOps">${ops.join('')}</div>`]
 })
 const body=sl.items.length?`<div class="autoListView">${panel(['执行 ID / 时间','规则','触发','扫描 / 命中','动作结果','状态','操作'],rows)}</div>${mk2Pager(sl)}`:`<div class="card mk2Empty"><b>${all.length?'当前筛选条件下暂无执行记录':'还没有执行记录'}</b><p>到「自动化规则」点击「立即执行」或「试运行」，执行流水会记录在这里。</p></div>`
 const st=autoRunStats(all)
 return `${autoStatRow([['执行记录',all.length,'info',''],['成功',st.success,'on','已落动作 / 提醒'],['待确认',st.pending,'warn','等待审批'],['护栏跳过',st.skipped,'off','含条件命中被拦截'],['失败',st.failed,st.failed?'warn':'off','可重试失败项']])}${toolbox}${body}`
}

function autoPendingView(A){
 const runs=autoPendingRuns()
 if(!runs.length)return `<div class="card mk2Empty">${icon('ShieldCheck',34)}<b>暂无待确认动作</b><p>「需确认」模式的规则执行后会进入这里，由管理员审批后落库；也可在执行中心查看历史记录。</p><button data-tab="自动化规则" data-act="autoGoTab">去自动化规则</button></div>`
 const total=runs.reduce((n,r)=>n+r.steps.filter(s=>s.result==='待确认').length,0)
 const cards=runs.map(r=>{
  const pend=r.steps.filter(s=>s.result==='待确认')
  const rows=pend.map(s=>{
   const p=s.plan||{}
   const impact=p.kind==='reprice'?`${fmtCur(p.from,siteCurrency[stores[p.shopIdx].code])} → ${fmtCur(p.to,siteCurrency[stores[p.shopIdx].code])}（+${((p.to/p.from-1)*100).toFixed(1)}%）`:p.kind==='pause_ad'?'暂停投放，停止该计划后续扣费':p.kind==='retry_publish'?'重新提交该店发布任务（不影响已成功店铺）':'—'
   return [`<b>${esc(stores[s.shop]?stores[s.shop].name:'—')}</b>`,`<b>${esc(s.target)}</b><small>${esc(s.tid)}</small>`,`<b>${esc(s.act)}</b><small>${esc(s.api)}</small>`,`<small>${esc(s.cond)}</small>`,esc(impact)]
  })
  return `<section class="card autoPend"><div class="autoSecHead"><div><h3>${esc(r.ruleName)} ${autoRunSt('待确认')}</h3><small>${r.id} · ${esc(r.at)} · 触发：${esc(r.trigger)} · 本轮扫描 ${r.scanned} · 命中 ${r.matched}</small></div><div class="autoOps"><button data-act="autoReject" data-key="${r.id}">驳回</button><button class="primary" data-act="autoApprove" data-key="${r.id}">同意执行 ${pend.length} 个动作</button></div></div>${table(['店铺','对象','将执行动作','判定依据','预计影响'],rows)}</section>`
 }).join('')
 return `${autoStatRow([['待确认执行',runs.length,'warn',''],['待确认动作',total,'warn','同意后落库'],['涉及店铺',[...new Set(runs.flatMap(r=>r.steps.filter(s=>s.result==='待确认').map(s=>s.shop)))].length,'info','按店铺去重']])}
 <div class="apiBanner"><b>审批后才落库</b><span>同意 = 逐个执行上面的原子动作（改价 / 暂停计划 / 重试发布），动作结果与快照写入执行记录，可在执行中心「撤销本轮」恢复改价与暂停。</span></div>
 ${cards}`
}

function autoLibView(A){
 const q=(state.autoLibQ||'').trim().toLowerCase().split(/\s+/).filter(Boolean)
 const mod=state.autoLibMod||''
 const list=AUTO_LIB.filter(row=>{
  if(mod&&!row[1].startsWith(mod))return false
  if(q.length){const hay=[row[0],row[1],row[2],row[4],row[5]].join(' ').toLowerCase();if(!q.every(w=>hay.includes(w)))return false}
  return true
 })
 const cnt=k=>AUTO_LIB.filter(x=>x[3]===k).length
 const usedN=AUTO_LIB.filter(x=>x[5]!=='未启用').length
 const rows=list.map(([act,m,api,cap,capTxt,used])=>{
  const [clb,cls]=AUTO_CAP[cap]
  return [`<b>${esc(act)}</b>`,`<span class="autoLibMod">${esc(m)}</span>`,`<small class="autoApi">${esc(api)}</small>`,`<span class="autoCap ${cls}">${esc(capTxt)}</span>`,`<small>${esc(used)}</small>`]
 })
 const hasF=state.autoLibQ||state.autoLibMod
 const toolbox=`<div class="filters toolbar mk2Toolbar autoToolbar"><span class="mk2FilterTag">筛选</span>${mk2Search('autoLibQ','搜索动作名称 / 模块 / API')}${mk2Select('autoLibMod','所属模块',AUTO_LIB_MODS.map(x=>[x,x]))}${hasF?btn('✕ 清空筛选','autoClearF'):''}<span class="mk2Scope">共 ${AUTO_LIB.length} 个原子动作 · 已接入规则引擎 ${usedN} 个</span></div>`
 const body=list.length?`<div class="autoLibTbl">${panel(['原子动作','所属模块','API 口径','自动化能力','使用它的规则'],rows)}</div>`:`<div class="card mk2Empty"><b>当前筛选条件下暂无动作</b><p>换个关键词，或清空筛选查看全部 ${AUTO_LIB.length} 个原子动作。</p></div>`
 return `${autoStatRow([['原子动作',AUTO_LIB.length,'info','覆盖 10 个模块'],['可全自动',cnt('auto'),'on','低风险止损 / 提醒'],['需确认',cnt('confirm'),'warn','管理员审批后落库'],['仅提醒',cnt('notify'),'info','不改平台数据'],['不开放',cnt('manual'),'off','仅人工处理']])}
 <div class="apiBanner"><b>动作库与能力边界</b><span>自动化编排的是各模块已经存在的原子能力：有 Open API 的可以全自动或审批后执行；只有卖家中心入口的（部分广告类型、店铺营销创建、授权、财务调账等）标注为「仅提醒 / 跳过并说明原因」，不写假接口。标「未启用」的动作已入目录，可在「新建规则」选到后启用对应触发源。</span></div>
 ${toolbox}${body}
 <section class="card"><div class="autoSecHead"><div><h3>护栏与人工确认</h3><small>所有规则共用同一套护栏；高风险动作不允许全自动</small></div></div><div class="autoGuards">${AUTO_GUARD.map(([k,v])=>`<div><b>${k}</b><span>${esc(v)}</span></div>`).join('')}</div></section>`
}

// ---------- 弹窗：规则详情 / 执行明细 / 新建编辑向导 ----------
function autoRuleDetail(id){
 const A=autoDb(),r=A.rules.find(x=>x.id===id);if(!r)return
 const T=AUTO_TRIG[r.trig],runs=autoRuleRuns(id).slice(0,5)
 const info=`<div class="autoInfoGrid"><div><small>触发</small><b>${esc(T.label)}</b><span>${esc(autoRuleTriggerTxt(r))}</span></div><div><small>条件 / 护栏</small><b>${esc(autoRuleCondTxt(r))}</b><span>${esc(T.src)}</span></div><div><small>动作链</small><b>${autoActChips(r)}</b><span>${esc(autoRuleScopeTxt(r))}</span></div><div><small>执行模式</small><b>${autoModeTag(r.mode)}</b><span>${r.status==='运行中'?'调度：每 30 分钟（模拟）':'已暂停，不参与调度'}</span></div></div>`
 const runRows=runs.map(x=>[x.id,esc(x.at),autoRunSt(x.status),autoRunBrief(x),btn('明细','autoRunDetail',x.id)])
 const html=`<p class="hintTxt">${r.id} · 创建 ${esc(r.createdAt)} · 创建人 ${esc(r.createdBy)} · ${esc(autoRuleDesc(r))}</p>${info}
 <h4 class="formSec">最近执行</h4>${runRows.length?table(['执行 ID','时间','状态','结果',''],runRows):'<p class="muted">尚未执行过。</p>'}
 <p class="hintTxt">立即执行按当前数据跑一轮并落库；试运行只输出判定结果不改数据。</p>
 <div class="actions">${btn('删除规则','autoDelete',r.id)}${btn(r.status==='运行中'?'暂停规则':'恢复规则','autoToggle',r.id)}${btn('编辑规则','autoEdit',r.id)}${btn('试运行','autoDryRun',r.id)}${r.status==='运行中'?btn('立即执行','autoRunNow',r.id,'primary'):''}</div>`
 mk2Modal('规则详情 · '+esc(r.name),html,true)
}
function autoRunDetail(id){
 const A=autoDb(),run=A.runs.find(x=>x.id===id);if(!run)return
 const s=run.stats||{}
 const info=`<div class="autoInfoGrid"><div><small>规则</small><b>${esc(run.ruleName)}</b><span>${run.ruleId}${run.dry?' · 试运行':''}</span></div><div><small>触发</small><b>${esc(run.trigger)}</b><span>${esc(run.at)} · ${esc(run.by==='系统调度'?'系统调度（模拟）':run.by)}</span></div><div><small>扫描 / 命中</small><b>${run.scanned} / ${run.matched}</b><span>只展示命中条件与护栏拦截的项</span></div><div><small>动作结果</small><b>${s.success||0} 成功 · ${s.skipped||0} 跳过${s.pending?' · '+s.pending+' 待确认':''}${s.failed?' · '+s.failed+' 失败':''}${s.only?' · '+s.only+' 仅判定':''}</b><span>${run.undone?'本轮已撤销，动作已恢复':'结果写入本机操作日志'}</span></div></div>`
 const stCls=x=>({'成功':'on','跳过':'off','待确认':'warn','失败':'bad','仅判定':'info','已驳回':'off'}[x]||'off')
 const rows=run.steps.map(st=>[`<b>${esc(stores[st.shop]?stores[st.shop].name:'—')}</b>`,`<b>${esc(st.target)}</b><small>${esc(st.tid)}</small>`,`<small>${esc(st.cond)}${st.guard?' <b class="autoGuardTag">护栏拦截</b>':''}</small>`,`<b>${esc(st.act)}</b><small>${esc(st.api)}</small>`,`<span class="autoPill ${stCls(st.result)}">${esc(st.result)}</span>`,`<small>${esc(st.detail||'—')}</small>`])
 const ops=[]
 if(run.steps.some(s=>s.result==='待确认'))ops.push(btn('驳回','autoReject',run.id),btn('同意执行','autoApprove',run.id,'primary'))
 if(run.steps.some(s=>s.result==='失败'))ops.push(btn('重试失败项','autoRetryFail',run.id))
 if(autoCanUndo(run))ops.push(btn('撤销本轮','autoUndo',run.id))
 ops.push(btn('关闭','draftCancel'))
 mk2Modal('执行明细 · '+run.id+(run.undone?'（已撤销）':''),`<div class="autoDialog">${info}${run.steps.length?table(['店铺','对象','条件判定','动作 / API 口径','结果','说明'],rows):'<p class="muted">本轮扫描 '+run.scanned+' 项，没有命中任何条件。</p>'}<p class="hintTxt">本机模拟：动作只改本机演示数据并写操作日志，不会调用真实 Shopee 接口。</p></div><div class="actions">${ops.join('')}</div>`,true)
}

// 新建 / 编辑向导（4 步）
function autoWizHtml(){
 const w=state.autoWiz,T=AUTO_TRIG[w.trig]
 const steps=['触发源','条件与护栏','动作编排','模式与确认']
 const bar=`<div class="autoWizSteps">${steps.map((s,i)=>`<span class="${i+1===w.step?'on':i+1<w.step?'done':''}"><i>${i+1<w.step?'✓':i+1}</i>${s}</span>`).join('<em>→</em>')}</div>`
 let body=''
 if(w.step===1){
  body=`<div class="autoTrigCards">${Object.entries(AUTO_TRIG).map(([k,t])=>`<button type="button" class="autoTrigCard ${w.trig===k?'on':''}" data-act="autoWizPick" data-key="${k}"><b>${t.label}</b><span>${t.desc}</span><small>${t.src}</small></button>`).join('')}</div><p class="hintTxt">触发源决定可用的原子动作与阈值；选好后下一步配置阈值、每轮上限与适用店铺。</p>`
 }else if(w.step===2){
  body=`<div class="fGrid"><label class="full">规则名称 *<input id="awName" type="text" maxlength="24" value="${esc(w.name||'')}" placeholder="例如：${esc(T.defName)}"></label><label>${T.thrLabel} *<input id="awThr" type="number" step="0.1" min="0" value="${w.thr}"><small class="muted">当前触发：${esc(T.label)} · ${esc(T.desc)}</small></label><label>每轮最多处理（个）*<input id="awMax" type="number" min="1" max="50" value="${w.maxPerRun}"><small class="muted">超出上限的对象记为「超出本轮上限」，留到下一轮</small></label><div class="full"><small class="muted">适用店铺（不选 = 当前全部已授权店铺；待授权店铺不参与）</small><div class="autoShopPick" id="awShops">${autoAllShops().map(s=>`<label class="autoShopItem"><input type="checkbox" value="${s.i}" ${Array.isArray(w.shops)&&w.shops.includes(s.i)?'checked':''}>${storeLabel(s)}<small>${s.code} · ${s.type}</small></label>`).join('')}</div></div></div>`
 }else if(w.step===3){
  body=`<div class="autoActPick" id="awActs">${T.acts.map(k=>`<label class="autoActCard"><input type="checkbox" value="${k}" ${(w.actions||[]).includes(k)?'checked':''}><div><b>${AUTO_ACT[k].label}</b><span>${esc(AUTO_ACT[k].api)}</span></div></label>`).join('')}</div><p class="hintTxt">动作按顺序执行；勾选「生成提醒 / 待办」会为每个命中对象写一条提醒。未勾选的动作不会出现在判定结果里。</p>${w.trig==='price'?`<div class="apiBanner"><b>定价护栏</b><span>保底价 = 成本 ¥ ÷（1 − 平台费率 − 最低毛利 ${w.thr}%）× 汇率并向上取整；超出站点 price_limit 的 SKU 会被跳过并提示人工定价。</span></div>`:''}${w.trig==='ad'?`<div class="apiBanner"><b>广告护栏</b><span>学习期计划、无 Open API 的广告类型只记跳过原因；超过每轮上限（${w.maxPerRun} 个）的留到下一轮。</span></div>`:''}${w.trig==='stock'?`<div class="apiBanner"><b>库存护栏</b><span>仅暂停「items 只含本商品」的 Open API 计划；店铺全站推广 / 多商品计划不自动暂停，只生成补货提醒。</span></div>`:''}`
 }else{
  const labels=[['auto','全自动','命中即执行，结果直接落库（适合低风险动作）'],['confirm','需确认','命中后进入「待人工确认」，管理员审批后才落库'],['notify','仅提醒','只生成提醒 / 待办，不改任何数据']]
  body=`<div class="autoModePick">${labels.map(([k,lb,d])=>`<label class="autoModeCard ${w.mode===k?'on':''}"><input type="radio" name="awMode" value="${k}" ${w.mode===k?'checked':''}><div><b>${lb}</b><span>${d}</span></div></label>`).join('')}</div>
  <div class="autoSummary"><h4>规则预览</h4><p><b>${esc(w.name||T.defName)}</b> · ${esc(T.label)} · ${esc(T.thrLabel)} ${w.thr}${T.unit||''} · 每轮最多 ${w.maxPerRun} 个</p><p>动作链：${(w.actions||[]).map(k=>AUTO_ACT[k]?AUTO_ACT[k].label:'').filter(Boolean).join(' → ')||'未勾选动作'}</p><p>范围：${Array.isArray(w.shops)?w.shops.map(i=>stores[i].name).join('、'):'全部已授权店铺'}</p></div>`
 }
 const foot=`<div class="actions">${w.step>1?btn('上一步','autoWizPrev'):btn('取消','draftCancel')}${w.step<4?`<button class="primary" data-act="autoWizNext">下一步</button>`:`${btn('仅保存规则','autoWizSave','save')}<button class="primary" data-act="autoWizSave" data-key="run">保存并试运行</button>`}</div>`
 return `${bar}${body}<p id="autoWizHint" class="hintTxt"></p>${foot}`
}
function autoWizOpen(rule){
 state.autoWiz=rule?{step:1,id:rule.id,name:rule.name,trig:rule.trig,thr:rule.thr,maxPerRun:rule.maxPerRun,actions:(rule.actions||[]).slice(),mode:rule.mode,shops:Array.isArray(rule.shops)?rule.shops.slice():'all'}:{step:1,id:null,name:'',trig:'stock',thr:AUTO_TRIG.stock.thr,maxPerRun:AUTO_TRIG.stock.max,actions:['pause_ad','notify'],mode:AUTO_TRIG.stock.defMode,shops:'all'}
 mk2Modal(rule?'编辑自动化规则':'新建自动化规则',autoWizHtml(),true)
}
function autoWizRead(){
 const w=state.autoWiz;if(!w)return
 const g=id=>document.getElementById(id)
 if(g('awName'))w.name=g('awName').value.trim()
 if(g('awThr'))w.thr=+g('awThr').value||0
 if(g('awMax'))w.maxPerRun=Math.max(1,+g('awMax').value||1)
 if(document.getElementById('awActs')){
  const acts=[...document.querySelectorAll('#awActs input:checked')].map(x=>x.value)
  if(acts.length)w.actions=acts
 }
 if(document.getElementById('awShops')){
  const ids=[...document.querySelectorAll('#awShops input:checked')].map(x=>+x.value)
  w.shops=ids.length?ids:'all'
 }
 const mr=document.querySelector('.autoModePick input:checked');if(mr)w.mode=mr.value
}

// ---------- 事件分发 ----------
function autoAction(d){
 const {act,key}=d,A=autoDb()
 if(act==='autoNew')return autoWizOpen(null)
 if(act==='autoEdit'){const r=A.rules.find(x=>x.id===key);if(r)return autoWizOpen(r)}
 if(act==='autoWizPick'){const T=AUTO_TRIG[key];if(!T)return;const w=state.autoWiz;w.trig=key;w.thr=T.thr;w.maxPerRun=T.max;w.actions=T.acts.slice();w.mode=T.defMode;if(!w.id&&(!w.name||Object.values(AUTO_TRIG).some(x=>x.defName===w.name)))w.name=T.defName;return mk2Modal(state.autoWiz.id?'编辑自动化规则':'新建自动化规则',autoWizHtml(),true)}
 if(act==='autoWizPrev'){autoWizRead();state.autoWiz.step=Math.max(1,state.autoWiz.step-1);return mk2Modal(state.autoWiz.id?'编辑自动化规则':'新建自动化规则',autoWizHtml(),true)}
 if(act==='autoWizNext'){
  autoWizRead();const w=state.autoWiz
  if(w.step===2){
   if(!w.name)return ($('#autoWizHint').textContent='请填写规则名称')
   if(!(w.thr>0))return ($('#autoWizHint').textContent='阈值需大于 0')
  }
  if(w.step===3&&!w.actions.length)return ($('#autoWizHint').textContent='请至少勾选一个动作')
  w.step=Math.min(4,w.step+1);return mk2Modal(w.id?'编辑自动化规则':'新建自动化规则',autoWizHtml(),true)
 }
 if(act==='autoWizSave'){
  autoWizRead();const w=state.autoWiz
  if(!w.name)return ($('#autoWizHint').textContent='请填写规则名称')
  if(!(w.thr>0))return ($('#autoWizHint').textContent='阈值需大于 0')
  if(!w.actions.length)return ($('#autoWizHint').textContent='请至少勾选一个动作')
  const T=AUTO_TRIG[w.trig]
  let rule
  if(w.id){
   rule=A.rules.find(r=>r.id===w.id);if(!rule)return
   Object.assign(rule,{name:w.name,trig:w.trig,thr:w.thr,maxPerRun:w.maxPerRun,actions:w.actions.slice(),mode:w.mode,shops:w.shops})
  }else{
   rule={id:'AR'+String(++A.seq.rule),name:w.name,trig:w.trig,thr:w.thr,maxPerRun:w.maxPerRun,actions:w.actions.slice(),mode:w.mode,status:'运行中',shops:w.shops,createdAt:nowStr(),createdBy:state.user}
   A.rules.unshift(rule)
  }
  state.autoWiz=null
  dialog.close()
  if(key==='run'){
   const run=autoExec(rule,{dry:true});A.runs.unshift(run);save();notify(`规则已${w.id?'保存':'创建'}，已试运行：命中 ${run.matched} 个（仅判定，不落库）`)
   return autoRunDetail(run.id)
  }
  save();notify(`规则「${rule.name}」已${w.id?'保存':'创建'}`)
  return render()
 }
 if(act==='autoRunNow'){
  const r=A.rules.find(x=>x.id===key);if(!r)return
  if(r.status!=='运行中')return notify('规则已暂停，请先恢复运行再执行')
  const run=autoExec(r,{});A.runs.unshift(run);save()
  if(run.status==='待确认'){state.tab='待人工确认';notify(`已生成 ${run.stats.pending} 个待确认动作，请审批`);return render()}
  const s=run.stats;notify(`「${r.name}」执行完成：成功 ${s.success} · 跳过 ${s.skipped}${s.failed?' · 失败 '+s.failed:''}`)
  return autoRunDetail(run.id)
 }
 if(act==='autoDryRun'){
  const r=A.rules.find(x=>x.id===key);if(!r)return
  const run=autoExec(r,{dry:true});A.runs.unshift(run);save();notify(`试运行完成：扫描 ${run.scanned} · 命中 ${run.matched}（仅判定，不落库）`)
  return autoRunDetail(run.id)
 }
 if(act==='autoToggle'){
  const r=A.rules.find(x=>x.id===key);if(!r)return
  r.status=r.status==='运行中'?'已暂停':'运行中';save();notify(`规则「${r.name}」已${r.status==='运行中'?'恢复运行':'暂停'}`);return render()
 }
 if(act==='autoDelete'){
  const r=A.rules.find(x=>x.id===key);if(!r)return
  return mk2Modal('删除规则',`<p>确认删除规则 <b>${esc(r.name)}</b>（${r.id}）？</p><p class="hintTxt">历史执行记录会保留；删除后不再出现在规则列表与调度中。</p><div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="autoDeleteDo" data-key="${r.id}">确认删除</button></div>`)
 }
 if(act==='autoDeleteDo'){
  A.rules=A.rules.filter(r=>r.id!==key);save();dialog.close();notify('规则已删除');return render()
 }
 if(act==='autoRuleDetail')return autoRuleDetail(key)
 if(act==='autoRunDetail')return autoRunDetail(key)
 if(act==='autoApprove'){
  if(roleOf()!=='管理员')return notify('当前角色（'+roleOf()+'）无权审批自动化动作，请切换到管理员')
  const run=A.runs.find(r=>r.id===key);if(!run)return
  dialog.close();return shStockReview(run)
 }
 if(act==='autoStockConfirm'){
  const run=A.runs.find(r=>r.id===key)
  if(!run||roleOf()!=='管理员')return
  run.steps.filter(s=>s.result==='待确认'&&s.plan?.kind==='stock').forEach((s,i)=>s.verified=Number($('#shCount'+i)?.value)||0)
  dialog.close();return autoApproveRun(run)
 }
 if(act==='autoReject'){
  if(roleOf()!=='管理员')return notify('当前角色（'+roleOf()+'）无权审批自动化动作，请切换到管理员')
  const run=A.runs.find(r=>r.id===key);if(!run)return
  dialog.close();return autoRejectRun(run)
 }
 if(act==='autoRetryFail'){const run=A.runs.find(r=>r.id===key);if(run)return autoRetryFail(run)}
 if(act==='autoUndo'){const run=A.runs.find(r=>r.id===key);if(run)return autoUndoRun(run)}
 if(act==='autoClearF'){state.autoQ='';state.autoSt='';state.autoMode='';state.autoTrg='';state.autoRunQ='';state.autoRunSt='';state.autoRunRule='';state.autoLibQ='';state.autoLibMod='';return render()}
 if(act==='autoGoTab'){state.tab=key||'执行中心';return render()}
 if(act==='autoGoPending'){state.tab='待人工确认';return render()}
}