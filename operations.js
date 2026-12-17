// 经营中心：全部专题从同一份店铺日汇总派生，金额以人民币计。
const ops={topic:'销售',rank:'成交额',dimension:'店铺',severity:'全部',stage:'全部',person:'全部'}
const topics=['销售','订单','商品','流量','利润','营销']
const pct=x=>(100*x).toFixed(1)+'%'
const money=x=>(x<0?'−':'')+rates[state.currency][0]+number(Math.abs(x)*rates[state.currency][1])
const signed=x=>(x>0?'+':'')+pct(x)
const change=(a,b)=>b?a/b-1:0
const growth=(a,b)=>`<em class="${a<b?'negative':''}">${signed(change(a,b))}</em>`
const opButton=(type,value,label,cls='text')=>`<button class="${cls}" data-op="${type}" data-value="${value}">${label}</button>`
const choose=(key,items)=>`<div class="segment">${items.map(v=>opButton(key,v,v,ops[key]===v?'active':'')).join('')}</div>`
const jobs=()=>Object.values(db.jobs||{}).filter(t=>scoped().some(s=>s.i===t.shop))
const section=(name,html,tool='')=>`<article class="card op"><div class="between"><h3>${name}</h3>${tool}</div>${html}</article>`
const hint=(msg,action='')=>`<div class="signal">${icon('Sparkles')}<div>${msg}</div>${action}</div>`
function facts(shop){
 const start=60-state.days*2+1
 return Array.from({length:state.days*2},(_,i)=>dayData(shop,start+i))
}
function aggregate(rows){
 const result={}
 for(const k of Object.keys(rows[0])){
   result[k]=Array.isArray(rows[0][k])?rows[0][k].map((_,j)=>sum(rows.map(r=>r[k][j]))):sum(rows.map(r=>r[k]))
 }
 return {...result,
   aov:result.sales/result.paid,
   margin:result.profit/result.sales,
   cvr:result.paid/result.visits,
   adRate:result.ads/result.sales,
   refundRate:result.refunds/result.paid,
   cancelRate:1-result.paid/result.placed,
   roas:result.adSales/result.ads,
   acos:result.ads/result.adSales,
   net:result.sales-result.refundCost-result.shipping-result.fees}
}
function report(shops){
 const data=shops.map(facts)
 const daily=data[0].map((_,i)=>aggregate(data.map(d=>d[i])))
 const n=state.days
 const now=aggregate(daily.slice(n)),prev=aggregate(daily.slice(0,n))
 return {now,prev,daily,shops}
}
function overviewInsight(shops){
 const {now:a,prev:b}=report(shops)
 const issues=diagnostics()
 return hint(`成交额 ${growth(a.sales,b.sales)}，支付单量 ${growth(a.paid,b.paid)}，客单价 ${growth(a.aov,b.aov)}，广告 ROAS ${a.roas.toFixed(2)}，退款率 ${pct(a.refundRate)}。当前有 <b>${issues.length}</b> 项指标触发诊断规则。`,
 link('经营中心/经营分析','拆解变化 →')+link('经营中心/经营诊断','查看诊断 →'))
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
  商品:['哪些商品贡献了增量，哪些商品在拖累销售？','sales',money,[['成交额','sales',money],['支付订单','paid',number]]],
  流量:['访客从哪里来，哪个来源更容易成交？','visits',number,[['访客','visits',number],['加购人数','carts',number],['支付订单','paid',number],['支付转化率','cvr',pct]]],
  利润:['成交额扣除哪些费用后还能留下多少钱？','profit',money,[['预估利润','profit',money],['利润率','margin',pct],['广告费','ads',money],['广告费率','adRate',pct]]],
  营销:['广告和内容渠道带来多少成交，广告投入产出是否合理？','adSales',money,[['广告花费','ads',money],['广告成交额','adSales',money],['ROAS','roas',v=>v.toFixed(2)],['ACOS','acos',pct]]]
 }
 const [question,key,fmt,fields]=data[ops.topic]
 const cards=fields.map(([label,k,f])=>`<div class="card stat"><small>${label}</small><strong>${f(a[k])}</strong><small>上期 ${f(b[k])}　${growth(a[k],b[k])}</small></div>`).join('')
 const dailyRows=daily.slice(state.days).map((d,i)=>[day(1-state.days+i),number(d.placed),number(d.paid),pct(d.paid/d.placed),number(d.refunds),pct(d.refunds/d.paid)]).reverse()
 const skuRows=products.map(({name,i})=>[name,number(a.units[i]),money(a.sku[i]),pct(a.sku[i]/a.sales),money(a.sku[i]-b.sku[i]),growth(a.sku[i],b.sku[i])])
 const costs=[['采购成本','goods'],['物流费','shipping'],['广告费','ads'],['退款扣减','refundCost'],['平台佣金','commission'],['交易手续费','txnFee'],['服务费','serviceFee']]
 const volume=(a.paid-b.paid)*b.aov
 const channelShare=[['平台活动',.18,.04],['广告投放',.30,0],['联盟营销',.12,.012],['直播管理',.11,.025],['短视频管理',.09,.018]]
 const byTopic={
 销售:()=>section('成交额变动拆解',table(['影响因素','计算方法','变动贡献'],[
 ['订单量变化','支付单量差 × 上期客单价',money(Math.round(volume))],
 ['客单价变化','本期支付单量 × 客单价差',money(a.sales-b.sales-Math.round(volume))],
 ['合计','本期成交额 − 上期成交额',money(a.sales-b.sales)]]),link('经营中心/店铺对比','定位店铺 →')),
 订单:()=>section('订单质量 · 按下单日',table(['日期','下单','支付','支付率','退款单','退款率'],dailyRows),link('订单管理/我的订单','查看订单样本 →')),
 商品:()=>section('商品贡献 · 按增量排序',table(['商品','支付订单','成交额','销售占比','较上期增量','环比'],skuRows.sort((x,y)=>{
 const delta=r=>{const i=products.find(p=>p.name===r[0]).i;return a.sku[i]-b.sku[i]}
 return delta(y)-delta(x)
 })),'<small>按模拟权重分摊</small>'),
 流量:()=>section('流量来源 · 单一来源归因',table(['渠道','访客','占比','访客环比','支付订单','支付转化率'],['自然搜索','付费广告','内容推荐','直接访问'].map((label,i)=>[label,number(a.traffic[i]),pct(a.traffic[i]/a.visits),growth(a.traffic[i],b.traffic[i]),number(a.orders[i]),pct(a.orders[i]/a.traffic[i])])),'<small>演示模拟 · 官方 Open API 暂无流量数据源</small>'),
 利润:()=>section('利润构成 · 各项费用正向扣减',table(['项目','本期','上期','占本期成交额','金额变化'],[['成交额','sales'],...costs,['预估利润','profit']].map(([name,k])=>[name,money(a[k]),money(b[k]),pct(a[k]/a.sales),money(a[k]-b[k])]))),
 营销:()=>section('渠道成交 · 演示归因权重',table(['渠道','归因成交','占总成交额','投入','投入产出比'],channelShare.map(([name,share,cost])=>{
 const sale=a.sales*share,costValue=name==='广告投放'?a.ads:a.sales*cost
 return [name,money(sale),pct(share),money(costValue),(sale/(costValue||1)).toFixed(2)]
 }).concat([['其他来源',money(a.sales*.20),pct(.20),'—','—']])),'<small>模拟归因分摊</small>')
 }
 const line=daily.map(d=>d[key])
 return `<div class="opsBar">${current.detail?choose('topic',topics):""}<small>${question}</small></div><div class="stats">${cards}</div>`+
 byTopic[ops.topic]()+section(fields[0][0]+'趋势',trend(line.slice(state.days),line.slice(0,state.days),fmt),'<small>紫色 本期　·　虚线 上期</small>')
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
   return rules.flatMap(([id,name,topic,calc,test,limit,action,priority])=>{
     const value=calc(reportData)
     return test(value)?[{id:s.i+'-'+id+'-'+state.days,shop:s.i,name,topic,value:pct(value),limit,action,priority,days:state.days}]:[]
   })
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
 ['售后待处理',orders.filter(o=>o.after&&scoped().includes(o.shop)).length,'订单管理/售后管理'],
 ['待完善草稿',drafts().filter(d=>draftState(d)!=='已发布').length,'商品管理/采集箱'],
 ['授权待处理',scoped().filter(s=>db.disabled.includes(s.i)).length,'公共/平台店铺']]
 return '<div class="stats">'+quick.map(([label,n,id])=>link(id,label+'　'+n+' '+icon('ArrowRight'),'card')).join('')+'</div>'+
 section('诊断跟进 · '+list.filter(t=>!t.done).length+' 项未完成',
 `<div class="opsBar">${choose('stage',['全部','跟进中','已完成'])}${choose('person',['全部',...team])}</div>`+
 (shown.length?table(['任务 / 店铺','触发快照','负责人','复核日期','状态','操作'],shown.map(t=>[
 '<b>'+t.name+'</b><br><small>'+stores[t.shop].name+'</small>',t.days+' 天 · '+t.value,t.person,t.due,status(t.done?'已完成':'跟进中',!t.done),
 '<div class="between">'+opButton('assign',t.id,'详情')+opButton('finish',t.id,t.done?'重新打开':'完成')+'</div>'])):'<p>暂无符合条件的任务。可从经营诊断创建跟进事项。</p>')+
 '<small>仅在本机保存，未向成员发送消息。完成任务不会自动解除指标告警。</small>',link('经营中心/经营诊断','查看诊断 →'))
}
function handleOps({op,value}){
 if(Object.hasOwn(ops,op)){ops[op]=value;return render()}
 if(op==='info')return modal('统计口径',`<p>固定演示基准日 2026-12-16，本期为截至基准日的近 7/14/30 天，上期为紧邻本期、长度相同的日期区间。人民币基准，按固定演示汇率折算，变化率按上期计算。</p><p>成交额为退款前支付金额。客单价 = 成交额 / 支付单量。转化率按一人一单模拟，退款率 = 退款订单 / 支付订单，取消率 = 1 − 支付订单 / 下单量。访客按日、按店累加，跨天不去重。</p><p>费用正向计算：采购成本按商品加价率加权，物流费按站点单均成本，平台费用 = 平台佣金（MY 12% / PH 10.5% / TH 11% / SG 13% / VN 9%）+ 交易手续费 2% + 服务费 2.5%，均按成交额扣除退款后的净额计算。预估利润 = 成交额 − 退款 − 采购 − 物流 − 平台费用 − 广告。利润为模拟经营贡献，非实际结算。</p><p>广告成交额按 30% 渠道归因模拟；流量与商品分摊为演示模拟数据，官方 Open API 暂无流量数据源。订单中心与经营看板同源，取近 3 天支付订单样本。断开授权后仍显示历史样本。</p>`)
 if(op==='rules')return modal('演示诊断规则',rules.map(r=>'<p>'+r[1]+' · '+r[5]+' · '+r[7]+'优先级</p>').join(''))
 if(op==='all'){state.owner=state.market=state.shop='';return render()}
 if(op==='jobs'){ops.stage=ops.person='全部';return go('经营中心/待办中心')}
 const task=db.jobs?.[value]||diagnostics().find(t=>t.id===value)
 if(['shopDrill','marketDrill','inspect'].includes(op)){
   const s=stores[task?task.shop:+value]
   state.market=s.market;state.shop=op==='marketDrill'?'':s.name
   ops.topic=task?.topic||'销售'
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
