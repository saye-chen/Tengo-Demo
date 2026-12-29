// 经营中心：全部专题从同一份店铺日汇总派生，金额以人民币计。
const ops={topic:'销售',rank:'成交额',dimension:'店铺',severity:'全部',stage:'全部',person:'全部',pSort:'成交额',pFilter:'all',pPage:1,biQ:'',adm:'广告成交额',spMarket:'',spScopeShop:''}
const topics=['销售','订单','利润']
const pct=x=>(100*x).toFixed(1)+'%'
const money=x=>(x<0?'−':'')+rates[state.currency][0]+number(Math.abs(x)*rates[state.currency][1])
const signed=x=>(x>0?'+':'')+pct(x)
const change=(a,b)=>b?a/b-1:0
const growth=(a,b)=>`<em class="${a<b?'negative':''}">${signed(change(a,b))}</em>`
const opButton=(type,value,label,cls='text')=>`<button class="${cls}" data-op="${type}" data-value="${value}">${label}</button>`
const choose=(key,items)=>`<div class="segment">${items.map(v=>opButton(key,v,v,ops[key]===v?'active':'')).join('')}</div>`
// 待办中心：首次访问时从当前诊断结果里挑高 / 中优先级各 1 条作为演示待办（负责人、复核日期为演示值，仅存本机）
const jobs=()=>{
 if(!db.jobs){
  db.jobs={}
  try{
   // 高优先级取第 1 条；中优先级优先取新场景店铺（SIP 附属店 / 3PF 非 PFF / 待授权店），没有时退回第 1 条
   const iss=diagnostics(),hi=iss.filter(t=>t.priority==='高')[0],mids=iss.filter(t=>t.priority==='中'),mi=mids.find(t=>t.shop>=6)||mids[0]
   const seed=[hi,mi].filter(Boolean)
   seed.forEach((t,i)=>{db.jobs[t.id]={...t,person:i?'陈静':'Miles Chen',due:i?'2026-12-19':'2026-12-18',done:false}})
  }catch(_){}
 }
 return Object.values(db.jobs).filter(t=>scoped().some(s=>s.i===t.shop))
}
const section=(name,html,tool='')=>`<article class="card op"><div class="between"><h3>${name}</h3>${tool}</div>${html}</article>`
const hint=(msg,action='')=>`<div class="signal">${icon('Sparkles')}<div>${msg}</div>${action}</div>`
// —— 商品经营维度：曝光 → 点击 → 访客 → 加购 → 支付（演示模拟，Σ商品 = Σ渠道 = 店铺合计） ——
const CH_NAMES=['自然搜索','付费广告','内容推荐','直接访问']
const pSum=a=>a.reduce((x,y)=>x+y,0)
const pctOr=(a,b)=>b?a/b:0
const fmtN=v=>Math.round(v).toLocaleString('en-US')
// 商品级指标行：a/b 为 report() 的 now/prev，数组按 products 下标取值
function prodRows(a,b){
 const list=products.map((p,i)=>{
  const imp=a.pimp?.[i]||0,clicks=a.pclicks?.[i]||0,pv=a.pv?.[i]||0,carts=a.pcarts?.[i]||0,units=a.units?.[i]||0,sales=a.sku?.[i]||0
  const pimp=b?.pimp?.[i]||0,pclicks=b?.pclicks?.[i]||0,ppv=b?.pv?.[i]||0,punits=b?.units?.[i]||0,psales=b?.sku?.[i]||0,pcarts=b?.pcarts?.[i]||0
  return {i,p,imp,clicks,pv,carts,units,sales,pimp,pclicks,ppv,punits,psales,pcarts,
   ctr:pctOr(clicks,imp),prevCtr:pctOr(pclicks,pimp),cvr:pctOr(units,pv),prevCvr:pctOr(punits,ppv),
   cartRate:pctOr(carts,pv),aov:pctOr(sales,units),share:pctOr(sales,a.sales),impShare:0}
 })
 const totImp=pSum(list.map(r=>r.imp))
 list.forEach(r=>r.impShare=pctOr(r.imp,totImp))
 return list
}
// 商品级诊断规则（演示阈值）：按漏斗环节定位卡点，落到具体优化动作
const PROD_RULES=[
 {id:'pctr',tag:'点击率低',limit:'CTR < 1.5%（曝光 ≥ 500）',test:r=>r.imp>=500&&r.ctr<.015,val:r=>`CTR ${pct(r.ctr)}`,why:r=>`CTR ${pct(r.ctr)} < 1.5%`,advice:'换首图 / 优化标题前 60 字符 / 补主图视频或价格锚点',to:'online'},
 {id:'pcvr',tag:'转化偏低',limit:'支付转化 < 2.5%（访客 ≥ 100）',test:r=>r.pv>=100&&r.cvr<.025,val:r=>`转化 ${pct(r.cvr)}`,why:r=>`支付转化 ${pct(r.cvr)} < 2.5%`,advice:'查详情页、评价、到手价与库存/发货时效',to:'online'},
 {id:'pexp',tag:'曝光不足',limit:'曝光占比 < 5%',test:r=>r.imp>0&&r.impShare<.05,val:r=>`曝光占比 ${pct(r.impShare)}`,why:r=>`曝光占比 ${pct(r.impShare)} < 5%`,advice:'补全属性、报名平台活动、开商品全站推广',to:'camp'}
]
const prodIssues=r=>PROD_RULES.filter(x=>x.test(r))
function funnelHTML(stages,note=''){
 const max=stages[0][1]||1
 return `<div class="adFunnel">${stages.map(([name,v],i)=>{
  const prev=i?stages[i-1][1]:0
  return `<div class="adFnRow"><small class="adFnRate">${i?`较上一环节 ${pct(pctOr(v,prev))}`:'漏斗起点'}</small><div class="adFnMain"><div class="adFnTop"><span class="adFnName">${name}</span><b>${fmtN(v)}</b></div><div class="adFnBarWrap"><i style="width:${Math.max(3,100*v/max).toFixed(1)}%;background:linear-gradient(90deg,#6454ea,#6454eabb)"></i></div></div></div>`
 }).join('')}${note?`<p class="hintTxt">${note}</p>`:''}</div>`
}
// 商品 → 在线商品（按 sourceProduct 映射；兼容旧数据用名称兜底）
function prodShopItems(pi,shops=scoped()){
 const p=products[pi]
 return db.shopItems.filter(si=>shops.some(s=>s.i===si.shopIdx)&&(si.sourceProduct===pi||(si.sourceProduct==null&&si.name===p.name)))
}
function facts(shop){
 const start=60-state.days*2+1
 return Array.from({length:state.days*2},(_,i)=>dayData(shop,start+i))
}
function aggregate(rows){
 const result={}
 for(const k of Object.keys(rows[0])){
   // 广告日数据已精确到分，跨店和跨日均按整数分累加，再计算广告指标。
   if(k==='ads'||k==='adSales'){
     result[k]=rows.reduce((total,row)=>total+Math.round(row[k]*100),0)/100
     continue
   }
   result[k]=Array.isArray(rows[0][k])?rows[0][k].map((_,j)=>sum(rows.map(r=>r[k][j]))):sum(rows.map(r=>r[k]))
 }
 return {...result,
   aov:result.sales/result.paid,
   margin:result.profit/result.sales,
   cvr:result.paid/result.visits,
   adRate:result.ads/result.sales,
   refundRate:result.refunds/result.paid,
   cancelRate:1-result.paid/result.placed,
   roas:result.ads?result.adSales/result.ads:0,
   acos:result.adSales?result.ads/result.adSales:0,
   net:result.sales-result.refundCost-result.shipping-result.fees}
}
function report(shops){
 const data=shops.map(facts)
 const daily=data[0].map((_,i)=>aggregate(data.map(d=>d[i])))
 const n=state.days
 const now=aggregate(daily.slice(n)),prev=aggregate(daily.slice(0,n))
 return {now,prev,daily,shops}
}
const questions={
 '经营分析':'成交和利润为什么变化？按五个专题逐层拆解。',
 '店铺对比':'哪些店铺贡献增长，哪些店铺需要优先复盘？',
 '经营诊断':'哪些指标越过预警线？先查哪一步？',
 '待办中心':'哪些问题还没处理？谁负责，何时复核？'
}
function operations(name){
 const n=state.days
 const heading=title(name,questions[name],name==='待办中心'?'':`<div class="segment">${[7,14,30].map(i=>`<button data-days="${i}" class="${i===n?'active':''}">近 ${i} 天</button>`).join('')}</div>`)
 const meta=name==='待办中心'?'':`<div class="period">本期 ${day(1-n)} – ${day(0)}　·　上期 ${day(1-2*n)} – ${day(-n)}　·　${scoped().length} 家店铺　·　${state.currency} ${opButton('info','','指标口径 ⓘ')}</div>`
 const pages={'经营分析':analysisView,'店铺对比':comparison,'经营诊断':diagnosis,'待办中心':taskView}
 return heading+meta+pages[name]()
}
function analysisView(){
 const {now:a,prev:b,daily}=report(scoped())
 const data={
  销售:['成交额由多少订单和多高的客单价带来？','sales',money,[['成交额','sales',money],['支付订单','paid',number],['客单价','aov',money],['支付转化率','cvr',pct]]],
  订单:['下单后有多少完成支付，支付后有多少退款？','paid',number,[['下单量','placed',number],['支付订单','paid',number],['退款订单','refunds',number],['退款扣减','refundCost',money]]],
  利润:['成交额扣除哪些费用后还能留下多少钱？','profit',money,[['预估利润','profit',money],['利润率','margin',pct],['广告费','ads',money],['广告费率','adRate',pct]]]
 }
 const [question,key,fmt,fields]=data[ops.topic]
 const cards=fields.map(([label,k,f])=>`<div class="card stat"><small>${label}</small><strong>${f(a[k])}</strong><small>上期 ${f(b[k])}　${growth(a[k],b[k])}</small></div>`).join('')
 const dailyRows=daily.slice(state.days).map((d,i)=>[day(1-state.days+i),number(d.placed),number(d.paid),pct(d.paid/d.placed),number(d.refunds),pct(d.refunds/d.paid)]).reverse()
 const costs=[['采购成本','goods'],['物流费','shipping'],['广告费','ads'],['退款扣减','refundCost'],['平台佣金','commission'],['交易手续费','txnFee'],['服务费','serviceFee']]
 const volume=(a.paid-b.paid)*b.aov
 const byTopic={
 销售:()=>section('成交额变动拆解',table(['影响因素','计算方法','变动贡献'],[
 ['订单量变化','支付单量差 × 上期客单价',money(Math.round(volume))],
 ['客单价变化','本期支付单量 × 客单价差',money(a.sales-b.sales-Math.round(volume))],
 ['合计','本期成交额 − 上期成交额',money(a.sales-b.sales)]]),link('经营中心/店铺对比','定位店铺 →')),
 订单:()=>section('订单质量 · 按下单日',table(['日期','下单','支付','支付率','退款单','退款率'],dailyRows),link('订单管理/我的订单','查看订单样本 →')),
 利润:()=>section('利润构成 · 各项费用正向扣减',table(['项目','本期','上期','占本期成交额','金额变化'],[['成交额','sales'],...costs,['预估利润','profit']].map(([name,k])=>[name,money(a[k]),money(b[k]),pct(a[k]/a.sales),money(a[k]-b[k])])))
 }
 const line=daily.map(d=>d[key])
 return `<div class="opsBar">${current.detail?choose('topic',topics):""}<small>${question}</small></div><div class="stats">${cards}</div>`+
 byTopic[ops.topic]()+section(fields[0][0]+'趋势',trend(line.slice(state.days),line.slice(0,state.days),fmt),'<small>紫色 本期　·　虚线 上期</small>')
}
function openProdModal(pi){
 const p=products[pi];if(!p)return
 const shops=scoped(),{now:a,prev:b}=report(shops)
 const r=prodRows(a,b).find(x=>x.i===pi)
 if(!r)return notify('当前范围没有该商品的数据')
 const iss=prodIssues(r)
 const diag=iss.length?iss.map(x=>`<div class="issue"><div><b>${x.tag}</b>　${status(x.why(r),true)}<p>${x.advice}</p></div></div>`).join(''):'<p class="muted">当前范围未触发诊断规则（CTR ≥ 1.5%、支付转化 ≥ 2.5%、曝光占比 ≥ 5%）。</p>'
 const items=prodShopItems(pi,shops)
 const ids=new Set(items.map(si=>si.itemId))
 const camps=typeof adDb==='function'?adDb().campaigns.filter(c=>shops.some(s=>s.i===c.shop)):[]
 const openCamps=typeof mktDb==='function'?mktDb().campaigns.filter(c=>c.kind==='自主提报'&&typeof mktCampStatus==='function'&&['报名中','即将截止'].includes(mktCampStatus(c))):[]
 const itemRows=items.map(si=>{
  const s=stores[si.shopIdx],st=shopItemState(si),cur=siteCurrency[s.code]
  const price=si.models?.[0]?.price||0,stock=(si.models||[]).reduce((n,m)=>n+(m.stock||0),0)
  const busy=typeof adBusyItem==='function'?adBusyItem(si.shopIdx,si.itemId):''
  const adCell=st!=='在售'?'<span class="muted" title="仅「在售」商品可投放">—</span>':busy?`<span class="muted" title="${esc(busy)}">已在广告中</span>`:opButton('prodAd',`${si.shopIdx}:${si.itemId}`,'投广告')
  const camp=openCamps.find(c=>(c.site==='全站点'||c.site===s.code)&&typeof mktRegOf==='function'&&!mktRegOf(c.id,si.shopIdx,si.itemId))
  const rg=typeof mktRegs==='function'?mktRegs().find(x=>x.itemId===si.itemId&&x.shopIdx===si.shopIdx&&['待审核','已报价','需改价','待确认','已通过','已确认'].includes(x.status)):null
  const campCell=st!=='在售'?'<span class="muted">—</span>':camp?opButton('prodCamp',`${camp.id}:${si.shopIdx}:${si.itemId}`,'报活动'):rg?`<span class="status warn" title="${esc((typeof mktCamp==='function'&&mktCamp(rg.campaignId)?.name)||rg.campaignId)}">${rg.status}</span>`:'<span class="muted" title="暂无可报名的进行中自主提报活动，或已报名">—</span>'
  return [`${storeLabel(s)}<small>${s.code}</small>`,`<b>${si.itemId}</b>`,stateTag(st),`${fmtCur(price,cur)}<small>库存 ${stock}</small>`,opButton('prodOnline',`${si.shopIdx}:${si.itemId}`,'去优化'),adCell,campCell]
 })
 const itemTable=items.length?table(['店铺','item_id','状态','售价 · 库存','在线商品','广告投放','平台活动'],itemRows):`<p class="muted">当前范围没有该商品的在线商品（${link('商品管理/采集箱','去采集箱发布')}）。</p>`
 const myCamps=camps.filter(c=>(c.items||[]).some(id=>ids.has(id)))
 const campRows=myCamps.map(c=>{
  const ag=typeof adAgg==='function'?adAgg([c],state.days):{spend:0,gmv:0,roas:0}
  return [`<b>${esc(c.name)}</b><small>${c.id} · ${esc(typeof adTypeShort==='function'?adTypeShort(c.type):c.type)}</small>`,storeLabel(stores[c.shop]),typeof adState==='function'?adState(c.status):c.status,money(ag.spend),money(ag.gmv),ag.roas.toFixed(2)]
 })
 const adTable=myCamps.length?table(['广告计划','店铺','状态',`近 ${state.days} 天花费`,'广告成交额','ROAS'],campRows):'<p class="muted">该商品在当前范围没有广告计划，可在上方「投广告」为该商品创建商品全站推广。</p>'
 const regs=typeof mktRegs==='function'?mktRegs().filter(x=>ids.has(x.itemId)&&shops.some(s=>s.i===x.shopIdx)):[]
 const regRows=regs.map(x=>{const c=typeof mktCamp==='function'?(mktCamp(x.campaignId)||{}):{};return [`<b>${x.id}</b><small>${esc(c.name||x.campaignId)}</small>`,storeLabel(stores[x.shopIdx]),`${fmtCur(x.price,siteCurrency[stores[x.shopIdx].code])} · 库存 ${x.stock}`,typeof mktTag==='function'?mktTag(x.status):x.status]})
 const regTable=regs.length?table(['报名ID','店铺','活动价 · 库存','状态'],regRows):'<p class="muted">该商品暂无平台活动报名记录。</p>'
 modal('商品分析 · '+esc(p.name),`
  <p class="hintTxt">${esc(p.category)} · ${shops.length} 家店铺 · 近 ${state.days} 天 · 曝光 / 点击为演示模拟数据</p>
  <div class="stats">${[['曝光量',fmtN(r.imp)],['点击量',fmtN(r.clicks)],['CTR',pct(r.ctr)],['访客',fmtN(r.pv)],['加购',fmtN(r.carts)],['支付转化',pct(r.cvr)],['成交额',money(r.sales)]].map(([k,v])=>`<div class="card stat"><small>${k}</small><strong>${v}</strong></div>`).join('')}</div>
  <div class="panels"><article class="card"><h3>转化漏斗</h3>${funnelHTML([['曝光',r.imp],['点击',r.clicks],['访客',r.pv],['加购',r.carts],['支付订单',r.units]])}</article><article class="card"><h3>诊断与优化建议</h3>${diag}</article></div>
  <h4 class="formSec">在线商品与优化入口</h4>${itemTable}
  <h4 class="formSec">该商品广告计划</h4>${adTable}
  <h4 class="formSec">该商品平台活动</h4>${regTable}
  <div class="actions">${btn('关闭','draftCancel')}</div>`,true)
}
function comparison(){
 const shops=scoped(), market=ops.dimension==='市场'
 const keys=[...new Set(shops.map(s=>market?s.market:s.name))]
 const sortKey={成交额:'sales',增长率:'growth',利润率:'margin',转化率:'cvr',ROAS:'roas'}[ops.rank]
 const list=keys.map(k=>{
   const subset=shops.filter(s=>(market?s.market:s.name)===k)
   const {now:a,prev:b}=report(subset)
   return {k,subset,a,b,score:{...a,growth:change(a.sales,b.sales)}[sortKey]}
 }).sort((x,y)=>y.score-x.score)
 const top=list[0],base=report(shops).now
 const fmtRank=v=>sortKey==='sales'?money(v):sortKey==='roas'?v.toFixed(2):pct(v)
 const bars=list.map(({k,score})=>`<div class="bar"><span>${k}</span><div><i style="width:${100*Math.abs(score)/Math.max(.001,...list.map(r=>Math.abs(r.score)))}%;background:${score<0?'#db6578':'#7461ed'}"></i></div><b>${fmtRank(score)}</b></div>`).join('')
 return `<div class="opsBar">${choose('dimension',['店铺','市场'])}${choose('rank',['成交额','增长率','利润率','转化率','ROAS'])}</div>`+
 (list.length===1?hint('当前范围只有一个对象，可放宽顶部筛选。',opButton('all','','查看全部')):hint(`按${ops.rank}排序，<b>${top.k}</b> 领先。整体利润率 ${pct(base.margin)}，支付转化率 ${pct(base.cvr)}，退款率 ${pct(base.refundRate)}。`))+
 section(ops.rank+'排名',bars,'<small>条长表示绝对值，红色表示负增长</small>')+
 section('经营指标对照',table([ops.dimension,'成交额','较上期增量','增长率','客单价','支付转化','退款率','广告费率','ROAS','利润率','操作'],list.map(({k,subset,a,b})=>[market?k:storeLabel(subset[0]),money(a.sales),money(a.sales-b.sales),growth(a.sales,b.sales),money(a.aov),pct(a.cvr),pct(a.refundRate),pct(a.adRate),a.roas.toFixed(2),pct(a.margin),opButton(market?'marketDrill':'shopDrill',subset[0].i,'分析 →')])))
}
const rules=[
 ['sales','成交额下降','销售',r=>change(r.now.sales,r.prev.sales),v=>v<-.1,'环比低于 −10%','核对支付订单量与客单价，定位下降商品。','高'],
 ['adRate','广告费率偏高','利润',r=>r.now.adRate,v=>v>.13,'高于 13%','按商品复核广告花费与毛利，确认是否需要调整预算。','中'],
 ['margin','利润率偏低','利润',r=>r.now.margin,v=>v<.16,'低于 16%','核查采购、物流和退款扣减，复算保本价格。','高'],
 ['cvr','支付转化偏低','流量',r=>r.now.cvr,v=>v<.03,'低于 3%','按来源比较转化，核查页面内容和到手价。','中'],
 ['refunds','退款率偏高','订单',r=>r.now.refunds/r.now.paid,v=>v>.08,'高于 8%','核对退款订单与原因，排查商品描述及履约问题。','高']
]
function diagnostics(){
 return scoped().flatMap(s=>{
   const reportData=report([s])
   const shopIssues=rules.flatMap(([id,name,topic,calc,test,limit,action,priority])=>{
     const value=calc(reportData)
     return test(value)?[{id:s.i+'-'+id+'-'+state.days,shop:s.i,name,topic,value:pct(value),limit,action,priority,days:state.days}]:[]
   })
   // 商品级规则：落到具体商品（PROD_RULES），待办与「查指标」都会带上商品名并下钻到商品分析
   const prodIssues=prodRows(reportData.now,reportData.prev).flatMap(r=>PROD_RULES.filter(x=>x.test(r)).map(x=>({
     id:s.i+'-'+x.id+'-'+r.i+'-'+state.days,shop:s.i,product:r.i,name:x.tag+' · '+r.p.name,topic:x.id==='pcvr'?'商品':'流量',
     value:x.val(r),limit:x.limit,action:x.advice,priority:x.id==='pcvr'?'高':'中',days:state.days
   })))
   return shopIssues.concat(prodIssues)
 }).sort((a,b)=>Number(b.priority==='高')-Number(a.priority==='高'))
}
function diagnosis(){
 const issues=diagnostics()
 const rows=issues.filter(t=>ops.severity==='全部'||ops.severity===t.priority)
 return hint(`命中 ${issues.length} 项，其中高优先级 ${issues.filter(t=>t.priority==='高').length} 项。规则为演示阈值，建议原因需要人工核查。`,opButton('rules','','查看规则'))+
 section('异常清单',rows.length?rows.map(t=>{
   const task=db.jobs?.[t.id]
   return `<div class="issue"><div><b>${t.name}</b>　${status(t.priority+'优先级',true)}<p>${stores[t.shop].name} · ${t.value}　预警线 ${t.limit}</p><small>${t.action}</small></div>
   <div class="actions">${opButton('inspect',t.id,'查指标 →')}${task?opButton('jobs','',task.done?'已处理 · 查看':'跟进中 →'):opButton('assign',t.id,'创建待办','primary')}</div></div>`
 }).join(''):'<p>当前范围没有符合条件的异常。</p>',choose('severity',['全部','高','中']))
}
const team=['Miles Chen','张伟','陈静']
function taskView(){
 const list=jobs()
 const shown=list.filter(t=>(ops.stage==='全部'||(t.done?'已完成':'跟进中')===ops.stage)&&(ops.person==='全部'||ops.person===t.person))
 const quick=[['待发货订单',pending().length,'订单管理/批量发货'],
 ['售后待处理',orders.filter(o=>ordCase(o)==='待处理'&&scoped().includes(o.shop)).length,'订单管理/售后管理'],
 ['待完善草稿',drafts().filter(d=>draftState(d)!=='已发布').length,'商品管理/采集箱'],
 ['授权待处理',stores.filter(s=>db.disabled.includes(s.i)).length,'公共/平台店铺']]
 return '<div class="stats">'+quick.map(([label,n,id])=>link(id,label+'　'+n+' '+icon('ArrowRight'),'card')).join('')+'</div>'+
 section('诊断跟进 · '+list.filter(t=>!t.done).length+' 项未完成',
 `<div class="opsBar">${choose('stage',['全部','跟进中','已完成'])}${choose('person',['全部',...team])}</div>`+
 (shown.length?table(['任务 / 店铺','触发快照','负责人','复核日期','状态','操作'],shown.map(t=>[
 '<b>'+t.name+'</b><br><small>'+stores[t.shop].name+'</small>',t.days+' 天 · '+t.value,t.person,t.due,status(t.done?'已完成':'跟进中',!t.done),
 '<div class="between">'+opButton('assign',t.id,'详情')+opButton('finish',t.id,t.done?'重新打开':'完成')+'</div>'])):'<p>暂无符合条件的任务。可从经营诊断创建跟进事项。</p>')+
 '<small>仅在本机保存，未向成员发送消息。完成任务不会自动解除指标告警。</small>',link('经营中心/经营诊断','查看诊断 →'))
}
function handleOps({op,value}){
 if(op==='spMarket'){state.owner='';state.market=state.market===value?'':value;state.shop='';return render()}
 if(op==='spScopeShop'){state.shop=state.shop===value?'':value;return render()}
 if(Object.hasOwn(ops,op)){ops[op]=value;return render()}
 if(op==='info')return modal('统计口径',`<p>固定演示基准日 2026-12-16，本期为截至基准日的近 7/14/30 天，上期为紧邻本期、长度相同的日期区间。人民币基准，按固定演示汇率折算，变化率按上期计算。</p><p>成交额为退款前支付金额。客单价 = 成交额 / 支付单量。转化率按一人一单模拟，退款率 = 退款订单 / 支付订单，取消率 = 1 − 支付订单 / 下单量。访客按日、按店累加，跨天不去重。</p><p>费用正向计算：采购成本按商品加价率加权，物流费按站点单均成本，平台费用 = 平台佣金（MY 12% / PH 10.5% / TH 11% / SG 13% / VN 9%）+ 交易手续费 2% + 服务费 2.5%，均按成交额扣除退款后的净额计算。预估利润 = 成交额 − 退款 − 采购 − 物流 − 平台费用 − 广告。利润为模拟经营贡献，非实际结算。</p><p>广告成交额按 30% 渠道归因模拟；流量与商品分摊为演示模拟数据，官方 Open API 暂无流量数据源。订单中心与经营看板同源，取近 3 天支付订单样本。断开授权后仍显示历史样本。</p><p><b>商品漏斗</b>：曝光 → 点击 → 访客 → 加购 → 支付订单逐级递减；CTR = 点击 ÷ 曝光，支付转化率 = 支付订单 ÷ 商品访客，加购率 = 加购人数 ÷ 访客。商品只分摊该店铺在线在架的商品（Σ商品 = Σ渠道 = 店铺合计）。商品级诊断（演示阈值）：CTR &lt; 1.5% → 点击率低；支付转化率 &lt; 2.5% → 转化偏低；曝光占比 &lt; 5% → 曝光不足。</p><p><b>营销分析</b>：广告花费 / 广告成交额 / 曝光 / 点击 / 订单来自「广告投放」模块近 7 / 14 / 30 天计划样本（30 天窗口的上期为演示推算），与看板按成交额模拟的广告费为独立样本、不相加；ROAS = 广告成交额 ÷ 广告花费，ACOS = 广告花费 ÷ 广告成交额，CPC = 广告花费 ÷ 点击，点击→订单转化率 = 广告订单 ÷ 点击。平台活动与店铺营销工具效果来自「活动营销」模块演示数据，成交额按站点汇率折 CNY；联盟营销、内容运营为独立模块，未并入。</p>`)
 if(op==='rules')return modal('演示诊断规则',rules.map(r=>'<p>店铺级 · '+r[1]+' · '+r[5]+' · '+r[7]+'优先级</p>').join('')+PROD_RULES.map(r=>'<p>商品级 · '+r.tag+' · 预警线 '+r.limit+' · 落点：'+(r.to==='online'?'在线商品':'平台活动 / 广告投放')+'</p>').join(''))
 if(op==='all'){state.owner=state.market=state.shop='';return render()}
 if(op==='jobs'){ops.stage=ops.person='全部';return go('经营中心/待办中心')}
 if(op==='adPlan')return typeof adDetailModal==='function'?adDetailModal(value):notify('广告模块未加载')
 if(op==='adOpt')return typeof adOptimizeModal==='function'?adOptimizeModal(value):notify('广告模块未加载')
 if(op==='prodDrill')return openProdModal(+value)
 if(op==='prodOnline'){
   const [sidx,iid]=value.split(':')
   state.q=String(iid);state.fShop=sidx;state.fSite='';state.fType='';state.fOrigin='';state.sTab='全部';state.pendingTab='店铺商品'
   dialog.close();return go('商品管理/在线商品')
 }
 if(op==='prodAd'){
   const [sidx,iid]=value.split(':'),si=+sidx
   if(typeof adBusyItem==='function'&&adBusyItem(si,+iid)){notify('该商品已在广告中（'+adBusyItem(si,+iid)+'），可在「自建广告」查看');state.pendingTab='自建广告';return go('广告投放')}
   state.owner=state.market='';state.shop=stores[si].name;state.pendingTab='自建广告'
   dialog.close();go('广告投放')
   return setTimeout(()=>{if(typeof adNewFormModal==='function')adNewFormModal('item_gmv_max',si,+iid)},80)
 }
 if(op==='prodCamp'){
   const [cid,sidx,iid]=value.split(':')
   dialog.close();state.pendingTab='活动中心';go('活动营销/平台活动')
   return setTimeout(()=>{if(typeof mktCampSignForm==='function')mktCampSignForm(cid,+sidx,null,+iid)},80)
 }
 const task=db.jobs?.[value]||diagnostics().find(t=>t.id===value)
 if(['shopDrill','marketDrill','inspect'].includes(op)){
   const s=stores[task?task.shop:+value]
   state.market=s.market;state.shop=op==='marketDrill'?'':s.name
   if(task&&task.product!=null){state.owner='';go('经营概览/商品分析');return setTimeout(()=>openProdModal(task.product),80)}
   // 商品 / 流量两条诊断专题已独立成 BI 页，直接跳转对应页；其余专题仍进经营分析
   if(task&&task.topic==='流量')return go('经营概览/流量分析')
   if(task&&task.topic==='商品')return go('经营概览/商品分析')
   ops.topic=['销售','订单','利润'].includes(task?.topic)?task.topic:'销售'
   return go('经营中心/经营分析')
 }
 if(!task)return
 if(op==='assign')return modal(task.name,`<p>${stores[task.shop].name} · ${task.days} 天 · ${task.value}<br>${task.action}</p>
 <label>负责人 <select id="who">${team.map(n=>'<option '+(task.person===n?'selected':'')+'>'+n+'</option>').join('')}</select></label>
 <p>复核日期 <input id="due" type="date" min="2026-12-16" max="2030-12-31" value="${task.due||'2026-12-17'}"></p>
 ${opButton('commit',task.id,'保存至待办中心','primary')}`)
 if(op==='commit'){
   if(!$('#due').value||!$('#due').reportValidity())return
   db.jobs??={}
   db.jobs[value]={...task,person:$('#who').value,due:$('#due').value}
   dialog.close()
   ops.person=ops.stage='全部'
 }else if(op==='finish')task.done=!task.done
 save();render();notify('待办已更新')
}
