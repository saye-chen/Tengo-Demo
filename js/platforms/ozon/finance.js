// Ozon 财务对账：财务概览 / 应计明细 / 结算与提现 / 对账中心 / 利润分析
// 口径：账面金额全部来自 ozDaily()（与经营看板同源），应计净额 = 成交额 − 退款本金 − 六类费用（ozNetOf）；
// 结算单 / 银行回单 / 对账核销 / 提现流水为本地演示数据，写操作只改本机 ozDb 并记历史，不向平台提交。
const OZ_FIN_FEES=[['commission','销售佣金','#514ad5'],['logistics','物流服务','#428ae7'],['returnFee','退货服务','#ef8754'],['storage','仓储费用','#209e8c'],['acquiring','收单手续费','#7d86e8'],['other','其他服务','#9ca9c5']]
const OZ_FIN_TYPES=[['gmv','销售收入'],...OZ_FIN_FEES.map(([k,l])=>[k,l]),['refund','退款本金']]
const OZ_FIN_TYPE_COLOR=Object.fromEntries([['gmv','#2e9d6b'],['refund','#d0546a'],...OZ_FIN_FEES.map(([k,,c])=>[k,c])])
const ozFinDays=()=>state.days===7?7:14
const ozFinRange=()=>`2026-${ozDay(1-ozFinDays())} 至 2026-${ozDay(0)}`
const ozFinCents=v=>Math.round(v*100)
const ozFinMoney=v=>Number.isFinite(v)?(v<0?'−':'')+'₽'+Math.abs(v).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}):'—'
const ozFinSum=(rows,fn)=>rows.reduce((n,r)=>n+ozFinCents(fn(r)),0)/100
const ozFinNet=r=>ozNetOf(r)
const ozFinRatio=(a,b)=>b?ozPct(a/b):'—'
const ozFinSigned=v=>v>0?'+'+ozFinMoney(v):ozFinMoney(v)
const ozFinQuery=()=>String(state.ozQ||'').trim().toLowerCase()
const ozFinUser=id=>{const m=typeof member==='function'?member(id):null;return m?m.name:(id||'—')}
const ozFinDetail=(kind,key,label='详情')=>`<button class="text" data-act="ozDetail" data-kind="${kind}" data-key="${esc(key)}">${label}</button>`
const ozFinHeading=(label,sub,right)=>title('Ozon · '+label,sub||ozFinRange()+' · RUB · 本地演示',right)
const ozFinMetrics=items=>`<div class="ozFinMetrics${items.length>4?' six':''} card">${items.map(([label,value,note])=>`<div><small>${label}</small><strong>${value}</strong><small>${note}</small></div>`).join('')}</div>`
const ozFinSeg=(act,cur,pairs)=>`<div class="segment">${pairs.map(([k,l])=>`<button data-act="${act}" data-key="${k}" class="${cur===k?'active':''}">${l}</button>`).join('')}</div>`
function ozFinTable(headers,rows){
 return `<div class="ozFinResponsive">${table(headers,rows.map(row=>row.map((cell,i)=>`<span class="ozFinLabel">${esc(headers[i])}</span><div>${cell}</div>`)))}</div>`
}

// ================= 页面入口 =================
function ozFinancePage(name){
 const target=state.ozFinTarget
 state.ozFinTarget=''
 if(target)ozFinDrillTo(target)
 const shops=ozScoped()
 if(!shops.length)return title('Ozon · '+name,'当前范围无已授权店铺')+empty('请调整顶部主体 / 市场 / 店铺范围，或到「公共 / 平台店铺」完成 Ozon 店铺授权')
 if(name==='应计明细')return ozAccrualDetail()
 if(name==='结算与提现')return ozPayoutPage()
 if(name==='对账中心')return ozReconPage()
 if(name==='利润分析')return ozProfitPage()
 return ozFinanceHome(shops)
}
function ozFinDrillTo(target){
 if(target.startsWith('shop-')){state.ozQ=ozShop(+target.slice(5)).short;state.ozFinView='daily';state.ozFinFee=''}
 else if(OZ_FIN_TYPES.some(([key])=>key===target)){state.ozFinView='lines';state.ozFinFee=target;state.ozQ=''}
 else if(target==='revenue'){state.ozFinView='daily';state.ozFinFee='';state.ozQ=''}
 else if(target==='fees'||target==='types'){state.ozFinView='types';state.ozFinFee=''}
 else if(['payments','paymentsDiff','paymentsWait','paymentsUnpaid'].includes(target)){
  state.ozPayTab='payouts'
  state.ozPayF=target==='paymentsDiff'?'有差异':target==='paymentsWait'?'待核对':target==='paymentsUnpaid'?'等待付款':''
 }
 else if(target==='balance')state.ozPayTab='balance'
 else if(target==='reports')state.ozPayTab='reports'
 else if(target==='profit')state.ozProfitTab='shop'
 else if(target==='cost')state.ozProfitTab='cost'
 else if(target==='recon')state.ozReconSt=''
 else if(target==='reconPending'){state.ozReconSt='待核查';state.ozReconPick=[]}
}

// ================= 共用派生：对账差异 / 利润 =================
function ozFinReconItems(shops){
 const ids=(shops||ozScoped()).map(s=>s.i), n=ozFinDays(), rec=ozDb.finRecon||{}
 const rows=ozDaily().filter(r=>ids.includes(r.shop)&&r.d>=OZ_HIST-n)
 return ozAccrualDiffSeed.filter(x=>ids.includes(x.shop)&&x.d>=OZ_HIST-n).map(x=>{
  const r=rows.find(y=>y.d===x.d&&y.shop===x.shop)
  const book=r?ozFinNet(r):0, m=rec[x.shop+'|'+x.d]
  return {...x,key:x.shop+'|'+x.d,day:r?r.day:ozDay(x.d-(OZ_HIST-1)),book,platform:book+x.diff,status:m?'已核销':'待核查',rec:m||null}
 }).sort((a,b)=>b.d-a.d||a.shop-b.shop)
}
const ozFinReconDone=(shops)=>ozFinSum(ozFinReconItems(shops).filter(x=>x.status==='已核销'),x=>x.diff)
function ozFinCogsList(list,key='gmv'){
 return list.reduce((n,x)=>n+(x.p.price>0?x[key]/x.p.price:0)*(x.p.cost||0),0)/OZ_RATE.CNY[1]
}
function ozFinProfit(shops,days){
 const rep=ozReport(shops,days), list=ozProductGmv(shops,days)
 const cogs=ozFinCogsList(list), cogsPrev=ozFinCogsList(list,'gmvPrev')
 const rec=ozFinReconItems(shops),adj=ozFinSum(rec.filter(x=>x.status==='已核销'),x=>x.diff),adjN=rec.filter(x=>x.status==='已核销').length
 const profit=rep.now.revenue-rep.now.adSpend-cogs, profitPrev=rep.prev.revenue-rep.prev.adSpend-cogsPrev
 return {now:rep.now,prev:rep.prev,list,cogs,cogsPrev,profit,profitPrev,adj,adjN,adjProfit:profit+adj,margin:rep.now.revenue?profit/rep.now.revenue:0}
}

// ================= ① 财务概览 =================
function ozFinSpark(vals,color){
 const n=vals.length
 if(!n)return ''
 const w=160,h=38,pad=4,mn=Math.min(...vals,0),mx=Math.max(...vals,1),span=mx-mn||1
 const pt=i=>[pad+(w-2*pad)*i/Math.max(1,n-1),h-pad-(h-2*pad)*(vals[i]-mn)/span]
 const d=vals.map((_,i)=>(i?'L':'M')+pt(i)[0].toFixed(1)+' '+pt(i)[1].toFixed(1)).join(' ')
 const end=pt(n-1)
 return `<svg class="ozFinSpark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><path d="${d} L${end[0].toFixed(1)} ${h-pad} L${pad} ${h-pad} Z" fill="${color}" opacity=".12"/><path d="${d}" fill="none" stroke="${color}" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${end[0].toFixed(1)}" cy="${end[1].toFixed(1)}" r="2.8" fill="${color}"/></svg>`
}
const ozFinDelta=(cur,prev,inv=false)=>{
 if(!prev)return '<span class="ozFinDelta flat">上期无可比</span>'
 const r=cur/prev-1,up=r>=0
 if(Math.abs(r)<.0005)return '<span class="ozFinDelta flat">持平</span>'
 return `<span class="ozFinDelta ${(inv?!up:up)?'up':'down'}">${up?'▲':'▼'} ${ozPct(Math.abs(r))}</span>`
}
const ozFinKpiMoney=v=>Number.isFinite(v)?(v<0?'−':'')+'₽'+Math.abs(Math.round(v)).toLocaleString('en-US'):'—'
const ozFinMBar=(v,max,color='#5c54df')=>`<span class="ozFinMBar"><i style="width:${Math.max(2,Math.min(100,100*(v/(max||1)))).toFixed(1)}%;background:${color}"></i></span>`
function ozFinProfitSplit(k,pf){
 const g=k.revenue||1,ad=Math.max(0,k.adSpend),cg=Math.max(0,pf.cogs),pv=Math.max(0,pf.profit),pct=v=>ozPct(v/g)
 return `<span class="ozFinSplit"><i style="width:${pct(ad)};background:#f0a35e"></i><i style="width:${pct(cg)};background:#8b76e8"></i><i style="width:${pct(pv)};background:#2e9d6b"></i></span><span class="ozFinSplitLeg"><span><i style="background:#f0a35e"></i>广告 ${pct(ad)}</span><span><i style="background:#8b76e8"></i>采购 ${pct(cg)}</span><span><i style="background:#2e9d6b"></i>利润 ${pct(pv)}</span></span>`
}
const ozFinKpiCard=([key,label,value,delta,visual,subs])=>`<button type="button" class="card ozFinKpi" data-act="ozFinDrill" data-key="${key}"><span class="ozFinKpiHead"><small>${label}</small>${delta}</span><strong>${value}</strong>${visual}<span class="ozFinKpiSubs">${subs.map(([a,b])=>`<span><small>${a}</small><b>${b}</b></span>`).join('')}</span></button>`
function ozFinTodos(issues,waiting,pending,unpaid){
 const items=[
  ['回单有差异',issues.length,issues.length?`差额合计 ${ozFinMoney(ozFinSum(issues,p=>Math.abs(p.diff)))} · 去核对`:'银行回单与平台金额一致','paymentsDiff','bad'],
  ['回单待核对',waiting.length,waiting.length?`${ozFinKpiMoney(ozFinSum(waiting,p=>p.amount))} 已付款 · 待登记回单`:'已付款结算单均已登记回单','paymentsWait','warn'],
  ['应计差异待核销',pending.length,pending.length?`差异合计 ${ozFinSigned(ozFinSum(pending,x=>x.diff))} · 平台应计差异`:'平台应计与账面日表一致','reconPending','warn'],
  ['结算单等待付款',unpaid.length,unpaid.length?`${ozFinKpiMoney(ozFinSum(unpaid,p=>p.amount))} · 预计 ${unpaid.map(p=>p.payDate).sort()[0].slice(5)} 付款`:'无等待付款的结算单','paymentsUnpaid','info']
 ]
 return `<div class="ozFinTodos">${items.map(([label,n,desc,key,cls])=>`<button type="button" class="ozFinTodo ${n?cls:'ok'}" data-act="ozFinDrill" data-key="${key}"><span class="ozFinTodoIco">${icon(n?'TriangleAlert':'ShieldCheck',17)}</span><span class="ozFinTodoTxt"><b>${label}</b><small>${desc}</small></span><em>${n?n+' 笔':ozTag('无','ok')}</em>${icon('ChevronRight',15)}</button>`).join('')}</div>`
}
function ozFinFlow(k,pf){
 const g=k.gmv||1
 const parts=[['refund','退款本金',k.refund,'#d0546a'],...OZ_FIN_FEES.map(([key,label,col])=>[key,label,k[key],col]),['ad','广告花费',k.adSpend,'#f0a35e'],['cost','采购成本（折算）',pf.cogs,'#8b76e8'],['profit','预估利润',pf.profit,'#2e9d6b']]
 return `<article class="card ozFinFlow">
 <div class="between"><h3>钱去哪了 · 从成交额到预估利润</h3><small>近 ${ozFinDays()} 天 · 条宽 = 占成交额比 · 点击任一项查看明细</small></div>
 <div class="ozFinFlowBar" role="img" aria-label="成交额去向构成">${parts.map(([key,label,v,col])=>v>0?`<i style="width:${(100*v/g).toFixed(2)}%;background:${col}" title="${label} · ${ozFinMoney(v)} · 占成交额 ${ozPct(v/g)}"></i>`:'').join('')}</div>
 <div class="ozFinFlowLegs">${parts.map(([key,label,v,col])=>`<button type="button" class="ozFinFlowLeg" data-act="ozFinDrill" data-key="${key}"><i style="background:${col}"></i><span>${label}</span><b class="${v<0?'ozFinMinus':''}">${ozFinMoney(v)}</b><small>${ozPct(v/g)}</small></button>`).join('')}</div>
 <div class="ozFinFlowEq"><span>成交额 <b>${ozFinMoney(k.gmv)}</b></span><i>−</i><span>退款本金 + 六类费用 <b>${ozFinMoney(k.refund+k.fees)}</b></span><i>=</i><span>应计净额 <b>${ozFinMoney(k.revenue)}</b></span><i>−</i><span>广告花费 <b>${ozFinMoney(k.adSpend)}</b></span><i>−</i><span>采购成本 <b>${ozFinMoney(pf.cogs)}</b></span><span class="key ozFinFlowKey"><i>=</i>预估利润 <b>${ozFinMoney(pf.profit)}</b></span></div>
 </article>`
}
function ozFinTrendCard(daily,prevDaily){
 const cur=daily.map(d=>d.revenue),prev=prevDaily.map(d=>d.revenue),labels=daily.map(d=>d.day),n=cur.length||1
 const w=720,h=352,pl=62,pr=12,pt=14,pb=26
 const top=Math.max(...cur,...prev,1)*1.12,bw=Math.min(34,(w-pl-pr)/n-8)
 const X=i=>pl+(w-pl-pr)*(i+.5)/n,Y=v=>h-pb-(h-pt-pb)*v/top
 const avg=cur.reduce((a,b)=>a+b,0)/n,pavg=prev.reduce((a,b)=>a+b,0)/n
 const axis=v=>'₽'+(v>=1000?(v/1000).toFixed(0)+'k':v.toFixed(0))
 const line=prev.map((v,i)=>(i?'L':'M')+X(i).toFixed(1)+' '+Y(v).toFixed(1)).join(' ')
 const hi=cur.indexOf(Math.max(...cur)),lo=cur.indexOf(Math.min(...cur))
 const total=cur.reduce((a,b)=>a+b,0),prevTotal=prev.reduce((a,b)=>a+b,0)
 const tiles=[['本期合计',ozFinKpiMoney(total)],['上期合计',ozFinKpiMoney(prevTotal)],['日均环比',ozFinDelta(avg,pavg)],['峰谷差',ozFinKpiMoney(cur[hi]-cur[lo])]]
 return `<article class="card"><div class="between"><h3>应计净额趋势</h3>${link('ozon/财务对账/应计明细','应计明细 →')}</div>
 <div class="ozFinLegend"><span><i style="background:#5c54df"></i>本期（柱）</span><span><i class="ln"></i>上期（虚线）</span><span><i class="av"></i>本期日均 ${ozFinMoney(avg)}</span></div>
 <svg class="ozChart" viewBox="0 0 ${w} ${h}" role="img" aria-label="应计净额趋势">
 ${[0,.5,1].map(t=>`<line x1="${pl}" x2="${w-pr}" y1="${Y(top*t).toFixed(1)}" y2="${Y(top*t).toFixed(1)}" stroke="#e9ebf3" stroke-dasharray="4 4"/><text x="${pl-6}" y="${(Y(top*t)+4).toFixed(1)}" text-anchor="end" font-size="10" fill="#8a90a6">${axis(top*t)}</text>`).join('')}
 <path d="${line}" fill="none" stroke="#a9b0c8" stroke-width="1.6" stroke-dasharray="5 3"/>
 <line x1="${pl}" x2="${w-pr}" y1="${Y(avg).toFixed(1)}" y2="${Y(avg).toFixed(1)}" stroke="#5045cc" stroke-width="1" stroke-dasharray="2 4" opacity=".5"/>
 ${cur.map((v,i)=>`<rect x="${(X(i)-bw/2).toFixed(1)}" y="${Y(v).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(0,h-pb-Y(v)).toFixed(1)}" rx="3" fill="#5c54df" opacity="${(.4+.6*(v/top)).toFixed(2)}"><title>2026-${labels[i]} · ${ozFinMoney(v)}${prev[i]?` · 上期 ${ozFinMoney(prev[i])}`:''}</title></rect>`).join('')}
 ${labels.map((l,i)=>i%2===0||i===n-1?`<text x="${X(i).toFixed(1)}" y="${h-6}" text-anchor="middle" font-size="10" fill="#8a90a6">${l}</text>`:'').join('')}
 </svg>
 <div class="ozFinTrendFoot"><span>最高 <b>${ozFinMoney(cur[hi])}</b> · ${labels[hi]}</span><span>最低 <b>${ozFinMoney(cur[lo])}</b> · ${labels[lo]}</span><span>上期日均 <b>${ozFinMoney(pavg)}</b></span></div>
 <div class="ozFinTrendTiles">${tiles.map(([a,b])=>`<div class="ozFinTrendTile"><small>${a}</small><b>${b}</b></div>`).join('')}</div>
 <p class="hintTxt">成交额 − 退款本金 − 六类费用（佣金 / 物流 / 退货 / 仓储 / 收单 / 其他），未扣广告与采购成本；不等于平台实付或利润，银行实收另行核对。</p></article>`
}
function ozFinFeeCard(k){
 const per=v=>ozFinMoney(k.orders?v/k.orders:0)
 const row=(key,label,col,v)=>`<button type="button" class="ozFinFee" data-act="ozFinDrill" data-key="${key}"><span><i class="ozFinDot" style="background:${col}"></i>${label}</span><i><em style="background:${col};width:${k.fees?100*v/k.fees:0}%"></em></i><small>${ozFinRatio(v,k.gmv)}</small><small>${per(v)}</small><b>${ozFinMoney(v)}</b></button>`
 return `<article class="card"><div class="between"><h3>费用构成</h3><small>合计 ${ozFinMoney(k.fees)} · 费用率 ${ozFinRatio(k.fees,k.gmv)} · 每单 ${per(k.fees)}</small></div>
 <div class="ozFinFeeHead"><span>项目</span><span></span><small>占成交额</small><small>每单</small><small>金额</small></div>
 ${OZ_FIN_FEES.map(([key,label,col])=>row(key,label,col,k[key])).join('')}
 <button type="button" class="ozFinFee ozFinFeeSum" data-act="ozFinDrill" data-key="refund"><span><i class="ozFinDot" style="background:#d0546a"></i>退款本金</span><i><em style="background:#d0546a;width:${k.gmv?100*k.refund/k.gmv:0}%"></em></i><small>${ozFinRatio(k.refund,k.gmv)}</small><small>${per(k.refund)}</small><b>${ozFinMoney(k.refund)}</b></button>
 <p class="hintTxt">费用按成交额费率模拟估算；点击任一费用查看该分类在「应计明细」的逐条记录。</p></article>`
}
function ozFinSettleCard(payments,shops){
 const get=st=>payments.filter(p=>p.stage===st),diff=ozFinSum(get('有差异'),p=>Math.abs(p.diff||0)),received=payments.filter(p=>p.receipt)
 const stages=[
  ['等待付款','paymentsUnpaid','平台尚未付款',get('等待付款').length?`预计 ${get('等待付款').map(p=>p.payDate).sort()[0]} 付款`:'—'],
  ['待核对','paymentsWait','已付款 · 未登记回单',get('待核对').length?`${ozFinMoney(ozFinSum(get('待核对'),p=>p.amount))} 待登记`:'—'],
  ['有差异','paymentsDiff','回单与平台金额不一致',get('有差异').length?`差额合计 ${ozFinMoney(diff)}`:'—'],
  ['已匹配','payments','回单与平台金额一致',get('已匹配').length?`${ozFinMoney(ozFinSum(get('已匹配'),p=>p.amount))} 已核对`:'—']
 ]
 const bal=shops.reduce((n,s)=>{const b=ozBalanceSeed.find(x=>x.shop===s.i);return {p:n.p+(b?b.pending:0),a:n.a+(b?b.available:0)}},{p:0,a:0})
 return `<article class="card ozFinSettle"><div class="between"><h3>结算与回款</h3><div class="ozFinSettleMeta"><span>回单登记 ${ozFinMoney(ozFinSum(received,p=>p.receipt.amount))} · ${received.length} 笔</span><span>余额快照 待结算 ${ozFinMoney(bal.p)} · 可提现 ${ozFinMoney(bal.a)}</span>${link('ozon/财务对账/结算与提现','结算与提现 →')}</div></div>
 <div class="ozFinStages">${stages.map(([st,key,hint,note])=>{const list=get(st);return `<button type="button" class="ozFinStage" data-act="ozFinDrill" data-key="${key}"><small>${st} · ${list.length} 笔</small><b>${ozFinMoney(ozFinSum(list,p=>p.amount))}</b><em>${hint}</em><span>${note}</span></button>`}).join('')}</div>
 <p class="hintTxt">结算单金额 = 期初未结 + 本期应计 + 调整项；当前范围共 ${payments.length} 张结算单（全部账期）。账户余额为快照，与本期应计分列。</p></article>`
}
function ozFinShopTable(shops,rows,k,pf){
 const n=ozFinDays(),maxGmv=Math.max(...shops.map(s=>ozAggValues(rows.filter(r=>r.shop===s.i)).gmv),1)
 const list=shops.map(s=>{
  const v=ozAggValues(rows.filter(r=>r.shop===s.i)),rep=ozReport([s],n)
  const cogs=ozFinCogsList(ozProductGmv([s],n)),profit=v.revenue-v.adSpend-cogs
  const pend=ozFinReconItems([s]).filter(x=>x.status==='待核查')
  return {s,v,profit,margin:v.revenue?profit/v.revenue:0,pend,pendAmt:ozFinSum(pend,x=>x.diff),prev:rep.prev.revenue}
 }).sort((a,b)=>b.v.revenue-a.v.revenue)
 const pendAll=ozFinReconItems(shops).filter(x=>x.status==='待核查'),maxProfit=Math.max(...list.map(x=>x.profit),1)
 const tr=list.map((x,i)=>[
  `<div class="ozFinShopName"><span class="ozFinRank ${i===0?'top':''}">${i+1}</span>${ozShopCell(x.s.i)}</div>`,
  `<b>${ozFinMoney(x.v.gmv)}</b><span class="ozFinCellSub">${ozFinMBar(x.v.gmv,maxGmv)}<small>${ozFinRatio(x.v.gmv,k.gmv)}</small></span>`,
  `<b>${ozFinMoney(x.v.revenue)}</b><span class="ozFinCellSub">${ozFinMBar(x.v.revenue,k.revenue,'#5045cc')}<small>${ozFinRatio(x.v.revenue,k.revenue)}</small></span>`,
  ozFinRatio(x.v.fees,x.v.gmv),ozFinRatio(x.v.refund,x.v.gmv),
  `<b class="${x.profit<0?'ozFinMinus':''}">${ozFinMoney(x.profit)}</b><span class="ozFinCellSub">${ozFinMBar(Math.max(x.profit,0),maxProfit,'#2e9d6b')}<small>${ozFinRatio(x.profit,k.revenue)}</small></span>`,
  ozFinRatio(x.profit,x.v.revenue),
  x.pend.length?`${x.pend.length} 笔 · <span class="${x.pendAmt<0?'ozFinMinus':''}">${ozFinSigned(x.pendAmt)}</span>`:'—',
  ozFinMoney(x.s.balance),ozFinDelta(x.v.revenue,x.prev),
  btn('查明细','ozFinDrill','shop-'+x.s.i)
 ])
 const total=['<b>合计 · '+shops.length+' 家店</b>',`<b>${ozFinMoney(k.gmv)}</b>`,`<b>${ozFinMoney(k.revenue)}</b>`,ozFinRatio(k.fees,k.gmv),ozFinRatio(k.refund,k.gmv),`<b class="${pf.profit<0?'ozFinMinus':''}">${ozFinMoney(pf.profit)}</b>`,ozFinRatio(pf.profit,k.revenue),pendAll.length?`${pendAll.length} 笔 · <b class="${ozFinSum(pendAll,x=>x.diff)<0?'ozFinMinus':''}">${ozFinSigned(ozFinSum(pendAll,x=>x.diff))}</b>`:'—',`<b>${ozFinMoney(k.balance)}</b>`,ozFinDelta(k.revenue,pf.prev.revenue),'']
 return `<article class="card ozFinLedger"><div class="between"><h3>各店经营对比</h3><small>按应计净额排序 · 合计与顶部 KPI 同源 · 切换店铺范围后自动联动</small></div>
 <div class="ozFinResponsive"><div class="wrap"><table class="ozFinShopTbl"><thead><tr>${['店铺','成交额','应计净额','费用率','退款率','预估利润','利润率','待核销差异','余额快照','环比','操作'].map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${tr.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')}</tbody>${list.length>1?`<tfoot><tr>${total.map(c=>'<td>'+c+'</td>').join('')}</tr></tfoot>`:''}</table></div></div>
 <p class="hintTxt">预估利润 = 应计净额 − 广告花费 − 采购成本（销量 × 采购成本 × 汇率）；成交额 / 应计净额 / 利润下的细条为占全店比；广告仅统计已接入 Performance API 的店铺；待核销差异见「对账中心」。</p></article>`
}
function ozFinanceHome(shops){
 const n=ozFinDays(),{now:k,prev,daily,prevDaily}=ozReport(shops,n)
 const rows=ozFinDaily(false),payments=ozFinPayments(false)
 const issues=payments.filter(p=>p.stage==='有差异'),waiting=payments.filter(p=>p.stage==='待核对'),unpaid=payments.filter(p=>p.stage==='等待付款')
 const recon=ozFinReconItems(shops),pending=recon.filter(r=>r.status==='待核查')
 const pf=ozFinProfit(shops,n)
 const spend=ozFinSum(ozDb.campaigns.filter(ozAdAccess),c=>c.daily.slice(-n).reduce((a,b)=>a+b,0))
 const coverage=shops.filter(s=>s.perf).length
 const checks=[
  ['店铺日表完整性',new Set(rows.map(r=>`${r.shop}|${r.d}`)).size,shops.length*n],
  ['店铺日表数量（排除重复）',rows.length,shops.length*n],
  ['日表应计净额与看板',ozFinSum(rows,ozFinNet),k.revenue],
  ['广告日表与活动消耗',k.adSpend,spend],
  ['商品利润合计与店铺利润',ozFinSum(pf.list,x=>x.gmv),k.gmv]
 ]
 const scopeTxt=shops.length===ozonShops().length?`全部 ${shops.length} 家已授权店铺`:`${shops.length} 家店铺（${shops.map(s=>s.short).join(' / ')}）`
 const kpiCards=[
  ['revenue','应计净额',ozFinMoney(k.revenue),ozFinDelta(k.revenue,prev.revenue),ozFinSpark(daily.map(d=>d.revenue),'#5045cc'),[
   ['日均',ozFinKpiMoney(k.revenue/n)],['净额率',ozFinRatio(k.revenue,k.gmv)],['每单',ozFinKpiMoney(k.orders?k.revenue/k.orders:0)]],'#5045cc'],
  ['gmv','成交额',ozFinMoney(k.gmv),ozFinDelta(k.gmv,prev.gmv),ozFinSpark(daily.map(d=>d.gmv),'#3b7be0'),[
   ['订单',ozNum(k.orders)+' 单'],['客单价',ozFinKpiMoney(k.aov)],['退款率',ozFinRatio(k.refund,k.gmv)]],'#3b7be0'],
  ['fees','退款与平台费用',ozFinMoney(k.refund+k.fees),ozFinDelta(k.refund+k.fees,prev.refund+prev.fees,true),ozFinSpark(daily.map(d=>d.refund+d.fees),'#ef8754'),[
   ['退款本金',ozFinKpiMoney(k.refund)],['平台费用',ozFinKpiMoney(k.fees)],['费用率',ozFinRatio(k.fees,k.gmv)]],'#ef8754'],
  ['profit','预估利润',ozFinMoney(pf.profit),ozFinDelta(pf.profit,pf.profitPrev),ozFinProfitSplit(k,pf),[
   ['利润率',ozFinRatio(pf.profit,k.revenue)],['调整后',ozFinKpiMoney(pf.adjProfit)],['上期利润',pf.profitPrev?ozFinKpiMoney(pf.profitPrev):'—']],'#2e9d6b']
 ]
 return ozFinHeading('财务概览',`${ozFinRange()} · RUB · 本地演示 · 当前范围：${scopeTxt}`,ozDaysSeg(n))+
 `<div class="ozFinKpis">${kpiCards.map(ozFinKpiCard).join('')}</div>`+
 `<article class="card ozFinTodosCard"><div class="between"><h3>待处理事项</h3><small>回款核对与应计对账 · 点击直达对应处理页</small></div>${ozFinTodos(issues,waiting,pending,unpaid)}</article>`+
 ozFinFlow(k,pf)+
 `<div class="ozFinPanels">${ozFinTrendCard(daily,prevDaily)}${ozFinFeeCard(k)}</div>`+
 ozFinSettleCard(payments,shops)+
 ozFinShopTable(shops,rows,k,pf)+
 `<details class="card"><summary>内部数据校验 · 仅检查模块间一致性</summary>${table(['项目','计算结果','对照值','状态'],checks.map(([label,a,b],i)=>{
  const fmt=i===3&&!coverage?ozNum:ozFinMoney
  return [label,fmt(a),fmt(b),i===3&&!coverage?'未接入':ozFinCents(a)===ozFinCents(b)?ozTag('一致','ok'):ozTag('需排查','bad')]
 }))}</details>`
}function ozFinDaily(filtered=true){
 const q=filtered?ozFinQuery():''
 return ozDaily().filter(r=>ozInScope(r.shop)&&r.d>=OZ_HIST-ozFinDays()&&(!q||['2026-'+r.day,ozShop(r.shop).name,ozShop(r.shop).short].join(' ').toLowerCase().includes(q)))
 .sort((a,b)=>filtered&&state.ozFinSort==='net'?ozFinNet(b)-ozFinNet(a):b.d-a.d||a.shop-b.shop)
}
function ozFinLines(rows,fee){
 return rows.flatMap(r=>OZ_FIN_TYPES.filter(([key])=>(!fee||key===fee)&&r[key]!==0).map(([key,label])=>({...r,key,label,value:key==='gmv'?r[key]:-r[key]})))
}

// ================= ② 应计明细 =================
function ozAccrualDetail(){
 const view=['daily','lines','types'].includes(state.ozFinView)?state.ozFinView:'daily'
 const base=ozFinDaily(),fee=state.ozFinFee||''
 const head=ozFinHeading('应计明细',ozFinRange()+' · RUB · 本地演示 · 按店铺日表模拟应计，未分摊到单个货件或 SKU',ozFinSeg('ozFinView',view,[['daily','按店铺日汇总'],['lines','按收支分类'],['types','按类型聚合']]))
 if(view==='types')return head+ozFinTypeView(base)
 const lines=view==='lines',filtered=base.filter(r=>!state.ozFinF||ozFinNet(r)<0)
 const rows=lines?ozFinLines(base,fee):filtered,pg=ozPage(rows)
 const value=r=>lines?r.value:ozFinNet(r)
 const net=ozFinSum(rows,value)
 const sales=ozFinSum(rows,r=>lines?Math.max(r.value,0):r.gmv)
 const headers=lines?['应计日期','店铺','分类','方向','金额','操作']:['应计日期','店铺','成交额','退款本金','平台费用','费用率','应计净额','操作']
 const tr=pg.rows.map(r=>[
  esc('2026-'+r.day),ozShopCell(r.shop),
  ...(lines?[r.label,r.value>0?ozTag('收入','ok'):ozTag('扣费','warn')]:[ozFinMoney(r.gmv),ozFinMoney(r.refund),ozFinMoney(r.fees),ozFinRatio(r.fees,r.gmv)]),
  `<b class="${value(r)<0?'ozFinMinus':''}">${ozFinMoney(value(r))}</b>`,ozFinDetail('accrual',r.d+'-'+r.shop,'日明细')
 ])
 return head+
 `<div class="between ozFinSpace"><small class="hintTxt">${lines?'逐条列出所选分类的正负金额，可导出做透视。':'应计净额 = 成交额 − 退款本金 − 平台费用（六类）。'}</small>${rows.length?btn('导出筛选结果','ozFinExport','current','primary'):''}</div>
 <article class="card ozFinLedger"><div class="filters">${ozSearchBox('日期 / 店铺名称')}
 ${lines?[['','全部分类'],...OZ_FIN_TYPES].map(([key,label])=>ozChip('ozFinFee',key,label,fee)).join(''):ozChip('ozFinF','neg','仅负应计净额',state.ozFinF)}
 ${!lines?ozChip('ozFinSort','net','净额降序',state.ozFinSort):''}
 ${ozFinQuery()||fee||state.ozFinF||state.ozFinSort==='net'?btn('重置','ozFinClear'):''}</div>
 <div class="ozFinStrip"><b>${rows.length} 条</b><span>收入 ${ozFinMoney(sales)}</span><span>扣费 ${ozFinMoney(sales-net)}</span><b>筛选净额 ${ozFinMoney(net)}</b></div>
 ${rows.length?ozFinTable(headers,tr)+ozPager(pg):empty('没有匹配结果，请调整日期或筛选条件')}
 <p class="hintTxt">按店铺日表模拟应计。分类金额来自当天汇总；退款本金按退货单 × 客单价估算；退货服务费不代表退款本金。</p></article>`
}
function ozFinTypeView(base){
 const gmv=ozFinSum(base,r=>r.gmv)
 const list=OZ_FIN_TYPES.map(([key,label])=>({key,label,amt:ozFinSum(base,r=>key==='gmv'?r[key]:-r[key]),color:OZ_FIN_TYPE_COLOR[key]||'#9ca9c5'}))
 const max=Math.max(...list.map(x=>Math.abs(x.amt)),1),net=ozFinSum(base,ozFinNet)
 const rows=list.map(x=>[
  `<span class="ozFinDot" style="background:${x.color}"></span><b>${x.label}</b>`,
  x.amt>=0?ozTag('收入','ok'):ozTag('扣费','warn'),
  `<b class="${x.amt<0?'ozFinMinus':''}">${ozFinMoney(x.amt)}</b>`,
  ozFinRatio(Math.abs(x.amt),gmv),
  ozBar(Math.abs(x.amt),max),
  btn('查看明细','ozFinDrill',x.key)
 ])
 rows.push([`<b>应计净额（汇总）</b>`,'',`<b>${ozFinMoney(net)}</b>`,ozFinRatio(net,gmv),'',''])
 return `<article class="card ozFinLedger ozFinSpace"><div class="between"><h3>按收支类型聚合</h3><small>近 ${ozFinDays()} 天 · 当前范围 ${ozScoped().length} 家店</small></div>
 ${ozFinTable(['收支类型','方向','金额','占成交额','量级','操作'],rows)}
 <p class="hintTxt">聚合口径与「按收支分类」一致；类型为 Tengo 本地归类（对应应计类型映射），不代表 Ozon 官方枚举，未映射的类型在「对账中心」单独列出。</p></article>`
}
function ozAccrualModal(key){
 const r=ozFinDaily(false).find(x=>x.d+'-'+x.shop===key)
 if(!r)return notify('该记录不在当前范围')
 modal('当日收支 · 2026-'+esc(r.day),`<div class="ozFinStrip">${ozShopCell(r.shop)}<span>${r.orders} 单 · 退货 ${r.returns} 单</span></div>`+
 table(['收支分类','金额（RUB）','占成交额'],OZ_FIN_TYPES.map(([k,l])=>[l,ozFinMoney(k==='gmv'?r[k]:-r[k]),ozFinRatio(k==='gmv'?r[k]:r[k],r.gmv)]))+
 `<div class="ozFinStrip"><b>应计净额</b><b>${ozFinMoney(ozFinNet(r))}</b></div><p class="hintTxt">广告消耗参考 ${ozShop(r.shop).perf?ozFinMoney(r.adSpend):'未接入'}，未重复计入上述费用；平台应计差异见「对账中心」。</p>`)
}

// ================= ③ 结算与提现 =================
const ozPayKey=p=>p.shop+'|'+p.id
function ozFinPayments(filtered=true){
 const q=filtered?ozFinQuery():''
 const order=['有差异','待核对','等待付款','已匹配']
 return ozDb.payouts.filter(p=>ozInScope(p.shop)).map(p=>{
  const history=ozDb.receipts.filter(r=>ozPayKey(r)===ozPayKey(p)),receipt=history.at(-1)
  const diff=receipt?(ozFinCents(receipt.amount)-ozFinCents(p.amount))/100:null
  const stage=p.status!=='已付款'?p.status:!receipt?'待核对':diff?'有差异':'已匹配'
  return {...p,history,receipt,diff,stage}
 }).filter(p=>!q||[p.id,p.period,ozShop(p.shop).name,ozShop(p.shop).short,p.payDate,p.receipt?.ref].join(' ').toLowerCase().includes(q))
 .sort((a,b)=>order.indexOf(a.stage)-order.indexOf(b.stage)||b.payDate.localeCompare(a.payDate))
}
const ozPayTag=p=>ozTag(p.stage,p.stage==='有差异'?'bad':p.stage==='已匹配'?'ok':p.stage==='待核对'?'warn':'info')
const ozPayList=()=>ozFinPayments().filter(p=>!state.ozPayF||p.stage===state.ozPayF)
function ozPayoutPage(){
 const tab=['balance','reports'].includes(state.ozPayTab)?state.ozPayTab:'payouts'
 const head=title('Ozon · 结算与提现','RUB 同币种演示 · 平台付款、账户余额与银行实收分列；实际合同结算币种与日期以平台单据为准。',ozFinSeg('ozFinPayTab',tab,[['payouts','结算单'],['balance','余额与提现'],['reports','报表中心']]))
 if(tab==='reports')return head+ozFinReports()
 if(tab==='balance')return head+ozFinBalance()
 return head+ozFinPayoutList()
}
function ozFinPayoutList(){
 const all=ozFinPayments(false),base=ozFinPayments(),rows=ozPayList(),pg=ozPage(rows)
 const total=stage=>ozFinMoney(ozFinSum(all.filter(p=>p.status===stage),p=>p.amount))
 const received=all.filter(p=>p.receipt),missing=all.filter(p=>p.stage==='待核对')
 const metrics=ozFinMetrics([
  ['已付款',total('已付款'),'全部账期 · 平台记录'],
  ['等待付款',total('等待付款'),'未计入实收'],
  ['已登记实收',received.length?ozFinMoney(ozFinSum(received,p=>p.receipt.amount)):'—',`${received.length} 笔回单 · ${missing.length} 笔待核对`],
  ['差额绝对值合计',received.length?ozFinMoney(ozFinSum(received,p=>Math.abs(p.diff))):'—',`${received.filter(p=>p.diff).length} 笔有差异`]
 ])
 const filters=['','有差异','待核对','等待付款','已匹配'].map(v=>ozChip('ozPayF',v,(v||'全部')+' '+base.filter(p=>!v||p.stage===v).length,state.ozPayF||'')).join('')
 const tr=pg.rows.map(p=>[
  `<b>${esc(p.id)}</b><small class="ozFinPeriod">${esc(p.period)}</small>`,ozShopCell(p.shop),
  `${esc(p.payDate)}<small class="ozFinPeriod">${p.status==='已付款'?'已付款':'预计付款'}</small>`,ozFinMoney(p.amount),ozFinMoney(p.receipt?.amount),
  `<b class="${p.diff?'ozFinMinus':''}">${p.diff>0?'+':''}${ozFinMoney(p.diff)}</b>`,ozPayTag(p),
  ozFinDetail('payout',ozPayKey(p),roleOf()==='管理员'&&['有差异','待核对'].includes(p.stage)?'核对':'详情')
 ])
 return metrics+`<article class="card ozFinLedger"><div class="filters">${filters}${ozSearchBox('单号 / 店铺 / 流水号')}${state.ozPayF||ozFinQuery()?btn('重置','ozFinClear'):''}${rows.length?btn('导出筛选结果','ozFinExport','current'):''}</div>
 ${rows.length?ozFinTable(['结算单 / 周期','店铺','付款日','平台金额','实收','实收差额','核对状态','操作'],tr)+ozPager(pg):empty('当前范围无匹配的结算单')}
 <p class="hintTxt">结算单金额 = 期初未结 + 本期应计 + 调整项；差额 = 实收 − 平台金额，按戈比比较。未登记的实收不按零处理；等待付款不可登记回单。金额不一致时请核对银行流水、手续费及收款币种。</p></article>`
}
function ozFinBalance(){
 const shops=ozScoped(),ids=shops.map(s=>s.i)
 const bal=ozBalanceSeed.filter(b=>ids.includes(b.shop))
 const wd=ozDb.withdraws.filter(w=>ids.includes(w.shop)).slice().sort((a,b)=>b.at.localeCompare(a.at))
 const pending=bal.reduce((n,b)=>n+b.pending,0),available=bal.reduce((n,b)=>n+b.available,0)
 const arrived=ozFinSum(wd.filter(w=>w.status==='已到账'),w=>w.amount),moving=ozFinSum(wd.filter(w=>w.status==='处理中'),w=>w.amount)
 return ozFinMetrics([
  ['账户余额',ozFinMoney(pending+available),shops.length+' 家店余额快照'],
  ['待结算',ozFinMoney(pending),'平台未转入可提现部分'],
  ['可提现',ozFinMoney(available),'不等于银行已到账'],
  ['提现流水',ozFinMoney(arrived),`已到账 · 处理中 ${ozFinMoney(moving)}`]
 ])+
 `<article class="card ozFinSpace"><div class="between"><h3>各店余额</h3><small>余额快照合计与店铺档案一致</small></div>
 ${ozFinTable(['店铺','待结算','可提现','余额合计','快照核对'],shops.map(s=>{
  const b=bal.find(x=>x.shop===s.i)||{pending:0,available:0},sum=b.pending+b.available
  return [ozShopCell(s.i),ozFinMoney(b.pending),ozFinMoney(b.available),`<b>${ozFinMoney(sum)}</b>`,ozFinCents(sum)===ozFinCents(s.balance||0)?ozTag('一致','ok'):ozTag('差异','bad')]
 }))}</article>
 <article class="card ozFinLedger"><div class="between"><h3>提现流水</h3><small>本地模拟 · 提现入口在 Ozon 卖家后台，此处仅展示记录</small></div>
 ${wd.length?ozFinTable(['提现单号','店铺','申请时间','提现金额','到账账户','状态','到账日'],wd.map(w=>[
  `<b>${esc(w.id)}</b>`,ozShopCell(w.shop),esc(w.at),ozFinMoney(w.amount),esc(w.acct),ozTag(w.status,w.status==='已到账'?'ok':'warn'),esc(w.done||'—')
 ])):empty('当前范围没有提现记录')}
 <p class="hintTxt">余额为账户快照，与本期应计、结算单金额不是同一口径；提现为 Tengo 本地演示记录，不向平台发起提现或查询。</p></article>`
}
function ozPayoutModal(key){
 const p=ozFinPayments(false).find(x=>ozPayKey(x)===key)
 if(!p)return notify('结算单不在当前范围')
 const editable=p.status==='已付款'&&roleOf()==='管理员'
 const history=p.history.slice().reverse().map(r=>[esc(r.date),esc(r.ref),ozFinMoney(r.amount),esc(r.note||'—'),esc(ozFinUser(r.user))])
 modal('回款核对 · '+esc(p.id),`<div class="ozFinStrip">${ozShopCell(p.shop)}${ozPayTag(p)}<span>${esc(p.period)}</span></div>`+
 ozFinTable(['结算单构成','金额（RUB）'],[
  ['期初未结',ozFinMoney(p.opening||0)],['本期应计',ozFinMoney(p.accrual||0)],['调整项',ozFinMoney(p.adjust||0)],['<b>结算金额</b>',`<b>${ozFinMoney(p.amount)}</b>`]
 ])+
 ozKvTable([[p.status==='已付款'?'平台付款日':'预计付款日',esc(p.payDate)],['银行实收',ozFinMoney(p.receipt?.amount)],['实收差额',ozFinMoney(p.diff)]])+
 (history.length?`<h4>登记历史 · 最新记录生效</h4>${ozFinTable(['到账日','流水号','实收','备注','操作人'],history)}`:'')+
 (editable?`<details class="ozFinForm" ${!p.receipt?'open':''}><summary>${p.receipt?'更正回单':'登记银行回单'} · 本地模拟</summary>
 <div><label>到账金额（RUB）<input id="ozFinAmount" inputmode="decimal" placeholder="填写实收金额" value="${esc(p.receipt?.amount??'')}"></label>
 <label>到账日期<input id="ozFinDate" type="date" min="${esc(p.payDate)}" max="2026-12-16" value="${esc(p.receipt?.date||'')}"></label>
 <label>流水号<input id="ozFinRef" maxlength="64" value="${esc(p.receipt?.ref||'')}"></label>
 <label>备注<input id="ozFinNote" maxlength="160" placeholder="有差异或更正时必填"></label></div>
 <p class="hintTxt">仅模拟一单一笔同币种到账。保存保留历史，不会修改平台付款或账户余额。</p>
 <div class="actions">${btn('保存核对记录','ozFinSave',esc(key),'primary')}</div></details>`:`<p class="hintTxt">${p.status!=='已付款'?'待平台付款后再登记银行实收。':'仅管理员可登记或更正回单。'}</p>`),true)
}
function ozFinSave(key){
 const p=ozFinPayments(false).find(x=>ozPayKey(x)===key)
 if(roleOf()!=='管理员'||!p||p.status!=='已付款'||!dialog.open||dialog.querySelector('[data-act="ozFinSave"]')?.dataset.key!==key)return notify('当前无权登记或结算单不可用')
 const read=id=>dialog.querySelector('#ozFin'+id).value.trim()
 const value=read('Amount'),amount=Number(value),date=read('Date'),ref=read('Ref'),note=read('Note')
 if(!/^\d{1,12}(\.\d{1,2})?$/.test(value)||amount<=0)return notify('请输入正数，最多两位小数')
 if(!date||date<p.payDate||date>'2026-12-16')return notify('到账日期须在付款日与演示日之间')
 if(!ref||ref.length>64||note.length>160)return notify('请填写银行流水号（最多 64 字），备注最多 160 字')
 if(p.receipt&&p.receipt.ref===ref&&p.receipt.amount===amount&&p.receipt.date===date&&p.receipt.note===note)return notify('该回单已登记')
 if(ozDb.receipts.some(r=>r.ref.toLowerCase()===ref.toLowerCase()&&ozPayKey(r)!==key))return notify('该流水号已关联其他结算单')
 if((p.receipt||ozFinCents(amount)!==ozFinCents(p.amount))&&!note)return notify('金额有差异或更正记录时，请填写备注')
 ozDb.receipts.push({id:p.id,shop:p.shop,amount,date,ref,note,user:state.user})
 if(!ozSave()){ozDb.receipts.pop();return notify('本地存储不可用，回单未保存')}
 dialog.close()
 render()
 notify('已保存本地核对记录 · '+p.id)
}

// ================= ④ 对账中心 =================
function ozReconPage(){
 const shops=ozScoped(),n=ozFinDays()
 const all=ozFinReconItems(shops)
 const pending=all.filter(x=>x.status==='待核查'),done=all.filter(x=>x.status==='已核销')
 const st=state.ozReconSt==='待核查'||state.ozReconSt==='已核销'?state.ozReconSt:''
 const list=st?all.filter(x=>x.status===st):all
 const payAll=ozFinPayments(false),issues=payAll.filter(p=>p.stage==='有差异'),waiting=payAll.filter(p=>p.stage==='待核对')
 const isAdmin=roleOf()==='管理员'
 const pick=(state.ozReconPick||[]).filter(k=>pending.some(x=>x.key===k))
 const pg=ozPage(list)
 const rows=pg.rows.map(x=>{
  const ck=isAdmin&&x.status==='待核查'?`<label class="ozFinCk"><input type="checkbox" data-ozreconpick="${esc(x.key)}" ${pick.includes(x.key)?'checked':''} aria-label="勾选待核销差异"></label>`:''
  const rec=x.rec?`${ozTag('已核销','ok')}<small class="ozFinPeriod">${esc(x.rec.reason)} · ${esc(ozFinUser(x.rec.by))} · ${esc(x.rec.at)}</small>`:ozTag('待核查','warn')
  const ops=isAdmin&&x.status==='待核查'?btn('核销','ozFinReconMark',esc(x.key),'primary'):isAdmin&&x.status==='已核销'?btn('撤销','ozFinReconUndo',esc(x.key)):ozFinDetail('recon',x.key,'查看')
  return [
   ck?`<span class="ozFinCkCell">${ck}${ozFinDetail('recon',x.key,'查看')}</span>`:ozFinDetail('recon',x.key,'查看'),
   esc('2026-'+x.day),ozShopCell(x.shop),ozTag(x.type,'info'),
   ozFinMoney(x.book),ozFinMoney(x.platform),`<b class="${x.diff<0?'ozFinMinus':''}">${ozFinSigned(x.diff)}</b>`,rec,ops
  ]
 })
 const settled=ozFinSettleCheck(shops)
 const batch=pick.length?`${btn('批量核销（'+pick.length+'）','ozFinReconBatch','','primary')}${btn('取消全选','ozFinReconClearPick')}`:pending.length?btn('全选待核查','ozFinReconPickAll'):''
 return ozFinHeading('对账中心',ozFinRange()+' · 平台应计 vs 账面日表 · 差异核销只写本机记录',ozDaysSeg(n))+
 `<div class="ozFinAlert card"><div class="ozFinAlertGrp"><b>回款核对</b>　${ozTag(issues.length+' 笔有差异',issues.length?'bad':'ok')}　${ozTag(waiting.length+' 笔待核对','warn')}<small>平台结算单 vs 银行回单 · 在「结算与提现」登记</small></div><div class="ozFinAlertOps">${btn('去结算与提现 →','ozFinDrill','payments')}</div></div>`+
 ozFinMetrics([
  ['对账差异',pending.length+done.length+' 笔','近 '+n+' 天 · '+shops.length+' 家店 · 逐店逐日'],
  ['待核销',ozFinMoney(ozFinSum(pending,x=>Math.abs(x.diff))),pending.length+' 笔未确认原因'],
  ['已核销',ozFinMoney(ozFinSum(done,x=>x.diff)),done.length+' 笔 · 计入调整后利润'],
  ['结算单对账',settled.ok+' / '+settled.total+' 一致','本期应计 vs 结算单（2026-12A）']
 ])+
 `<article class="card ozFinLedger"><div class="between"><h3>平台应计 vs 账面日表</h3><small>差异 = 平台应计净额 − 账面应计净额；平台调整项为演示样本</small></div>
 <div class="filters">${['','待核查','已核销'].map(v=>`<button data-act="ozFinReconSt" data-key="${v}" class="${st===v?'active':''}">${v||'全部'} ${v?(v==='待核查'?pending.length:done.length):all.length}</button>`).join('')}${batch}</div>
 ${list.length?ozFinTable(['查看','日期','店铺','差异类型','账面应计净额','平台应计净额','差异','状态 / 核销记录','操作'],rows)+ozPager(pg):empty(st?'当前状态下没有差异记录':'近 '+n+' 天平台应计与账面日表无差异')}
 <p class="hintTxt">核销只写本机记录（操作人 / 时间 / 原因 / 备注），可撤销，不修改平台账单；已核销差异合计 ${ozFinMoney(ozFinSum(done,x=>x.diff))} 计入「利润分析」的调整后利润。仅管理员可核销 / 撤销。</p></article>
 <article class="card ozFinLedger"><div class="between"><h3>按店铺汇总 · 近 ${n} 天</h3><small>逐店差异分布，便于按店铺跟进核销</small></div>
 ${ozFinTable(['店铺','差异笔数','待核销','已核销','待核销差异','已核销差异'],shops.map(s=>{
  const list=all.filter(x=>x.shop===s.i),pd=list.filter(x=>x.status==='待核查'),dn=list.filter(x=>x.status==='已核销')
  return [ozShopCell(s.i),list.length+' 笔',pd.length+' 笔',dn.length+' 笔',pd.length?`<span class="${ozFinSum(pd,x=>x.diff)<0?'ozFinMinus':''}">${ozFinSigned(ozFinSum(pd,x=>x.diff))}</span>`:'—',dn.length?ozFinSigned(ozFinSum(dn,x=>x.diff)):'—']
 }))}</article>
 <article class="card ozFinLedger"><div class="between"><h3>结算单 vs 本期应计 · 2026-12-01 ~ 2026-12-15</h3><small>结算金额 = 期初未结 + 本期应计 + 调整项</small></div>
 ${ozFinTable(['店铺','本期应计（账面）','期初未结','调整项','结算金额','差额','状态'],settled.rows.map(r=>[ozShopCell(r.shop),ozFinMoney(r.accrual),ozFinMoney(r.opening),ozFinMoney(r.adjust),`<b>${ozFinMoney(r.amount)}</b>`,ozFinMoney(r.diff),r.diff===0?ozTag('一致','ok'):ozTag('需排查','bad')]))}
 <p class="hintTxt">2026-12A 结算单的本期应计由账面日表同源派生，用于验证结算单对账链路；更早账期（11A / 11B / 10B）超出 28 天本地日表覆盖，只做回单核对。</p></article>`
}
function ozFinSettleCheck(shops){
 const p=ozDb.payouts.filter(x=>x.derive&&shops.some(s=>s.i===x.shop))
 const rows=p.map(x=>({shop:x.shop,accrual:x.accrual||0,opening:x.opening||0,adjust:x.adjust||0,amount:x.amount,diff:(ozFinCents((x.opening||0)+(x.accrual||0)+(x.adjust||0))-ozFinCents(x.amount))/100}))
 return {rows,total:rows.length,ok:rows.filter(r=>r.diff===0).length}
}
const ozReconItem=key=>ozFinReconItems().find(x=>x.key===key)
function ozReconModal(key){
 const x=ozReconItem(key)
 if(!x)return notify('该差异不在当前范围')
 modal('对账差异 · 2026-'+esc(x.day),`<div class="ozFinStrip">${ozShopCell(x.shop)}${ozTag(x.type,'info')}${ozTag(x.status,x.status==='已核销'?'ok':'warn')}</div>`+
 ozKvTable([['账面应计净额',ozFinMoney(x.book)],['平台应计净额',ozFinMoney(x.platform)],['差异',ozFinSigned(x.diff)],['平台说明',esc(x.note)]])+
 (x.rec?`<div class="ozFinStrip"><span>核销：${esc(x.rec.reason)} · 备注 ${esc(x.rec.note||'—')}</span><span>${esc(ozFinUser(x.rec.by))} · ${esc(x.rec.at)}</span></div>`:'<p class="hintTxt">尚未核销。</p>'),true)
}
function ozFinReconModal(key){
 const x=ozReconItem(key)
 if(!x)return notify('该差异不在当前范围')
 modal('核销差异 · 2026-'+esc(x.day),`<div class="ozFinStrip">${ozShopCell(x.shop)}${ozTag(x.type,'info')}<span>2026-${esc(x.day)}</span></div>`+
 ozKvTable([['账面应计净额',ozFinMoney(x.book)],['平台应计净额',ozFinMoney(x.platform)],['差异',ozFinSigned(x.diff)],['平台说明',esc(x.note)]])+
 `<div class="ozFinForm"><div><label>核销原因<select id="ozFinRReason">${OZ_FIN_REASONS.map(r=>`<option ${r===x.type?'selected':''}>${esc(r)}</option>`).join('')}</select></label>
 <label>备注<input id="ozFinRNote" maxlength="120" placeholder="差异说明（选填）" value="${esc(x.note||'')}"></label></div>
 <p class="hintTxt">核销只写本机记录（操作人 / 时间 / 原因），不修改平台账单；已核销差异计入利润分析「调整后利润」。</p>
 <div class="actions">${btn('确认核销','ozFinReconDo',esc(key),'primary')}</div></div>`,true)
}
function ozFinReconDo(key){
 if(roleOf()!=='管理员')return notify('当前无权核销对账差异')
 const x=ozReconItem(key)
 if(!x||x.status!=='待核查'||!dialog.open||dialog.querySelector('[data-act="ozFinReconDo"]')?.dataset.key!==key)return notify('该差异不可核销')
 const reason=(dialog.querySelector('#ozFinRReason')||{}).value||'',note=((dialog.querySelector('#ozFinRNote')||{}).value||'').trim()
 if(!OZ_FIN_REASONS.includes(reason))return notify('请选择核销原因')
 if(note.length>120)return notify('备注最多 120 字')
 ozDb.finRecon[key]={by:state.user,at:nowStr().slice(5,16),reason,note}
 if(!ozSave()){delete ozDb.finRecon[key];return notify('本地存储不可用，核销未保存')}
 dialog.close()
 state.ozReconPick=(state.ozReconPick||[]).filter(k=>k!==key)
 render()
 notify('已核销差异 · 2026-'+x.day+' '+ozShop(x.shop).short+' '+ozFinSigned(x.diff))
}
function ozFinReconUndoAsk(key){
 const x=ozReconItem(key),isAdmin=roleOf()==='管理员'
 if(!x||x.status!=='已核销'||!isAdmin)return notify('当前无权撤销核销')
 modal('撤销核销 · 2026-'+esc(x.day),`<p>确认撤销该笔差异（${ozShop(x.shop).short} · ${esc(x.type)} · ${ozFinSigned(x.diff)}）的核销记录？撤销后回到「待核查」，不再计入调整后利润。</p><div class="actions">${btn('确认撤销','ozFinReconUndoDo',esc(key),'primary')}</div>`,true)
}
function ozFinReconUndoDo(key){
 if(roleOf()!=='管理员')return notify('当前无权撤销核销')
 const x=ozReconItem(key)
 if(!x||x.status!=='已核销')return notify('该差异未核销')
 const previous=ozDb.finRecon[key]
 delete ozDb.finRecon[key]
 if(!ozSave()){ozDb.finRecon[key]=previous;return notify('本地存储不可用，撤销未保存')}
 dialog.close()
 render()
 notify('已撤销核销 · 2026-'+x.day)
}
function ozFinReconBatchAsk(){
 if(roleOf()!=='管理员')return notify('当前无权核销对账差异')
 const pending=ozFinReconItems().filter(x=>x.status==='待核查')
 const pick=pending.filter(x=>(state.ozReconPick||[]).includes(x.key))
 if(!pick.length)return notify('请先勾选待核销的差异')
 modal('批量核销差异',`<p>将按各笔差异的「差异类型」作为核销原因，核销以下 <b>${pick.length}</b> 笔，差异合计 <b>${ozFinMoney(ozFinSum(pick,x=>x.diff))}</b>：</p>`+
 ozFinTable(['日期','店铺','差异类型','差异'],pick.map(x=>[esc('2026-'+x.day),ozShopCell(x.shop),esc(x.type),ozFinSigned(x.diff)]))+
 `<div class="actions">${btn('确认批量核销','ozFinReconBatchDo','','primary')}</div>`,true)
}
function ozFinReconBatchDo(){
 if(roleOf()!=='管理员')return notify('当前无权核销对账差异')
 const pending=ozFinReconItems().filter(x=>x.status==='待核查')
 const pick=pending.filter(x=>(state.ozReconPick||[]).includes(x.key))
 if(!pick.length)return notify('没有可核销的差异')
 const at=nowStr().slice(5,16),added=[]
 pick.forEach(x=>{ozDb.finRecon[x.key]={by:state.user,at,reason:x.type,note:x.note};added.push(x.key)})
 if(!ozSave()){added.forEach(k=>delete ozDb.finRecon[k]);return notify('本地存储不可用，核销未保存')}
 dialog.close()
 state.ozReconPick=[]
 render()
 notify('已批量核销 '+added.length+' 笔差异')
}
function ozFinReconStats(){
 const all=ozFinReconItems(),pending=all.filter(x=>x.status==='待核查')
 return {all,pending}
}

// ================= ⑤ 利润分析 =================
function ozFinProfitEq(pf,ctx={}){
 const k=pf.now,g=k.gmv||1
 const tab=ctx.tab||'shop',tabLabel={shop:'店铺利润',product:'商品利润',cost:'费用结构'}[tab]
 const step=(label,val,note,cls='')=>`<div class="ozFinEqStep ${cls}"><small>${label}</small><b>${val}</b><em>${note}</em></div>`
 const op=s=>`<span class="ozFinEqOp">${s}</span>`
 const parts=[['退款本金',k.refund,'#d0546a'],['平台费用',k.fees,'#8f97c9'],['广告花费',k.adSpend,'#f0a35e'],['采购成本',pf.cogs,'#8b76e8'],['预估利润',Math.max(pf.profit,0),'#2e9d6b']]
 const extra=ctx.extra&&ctx.extra.length?`<div class="ozFinEqExtra">${ctx.extra.map(([l,v,neg])=>`<span>${l} <b class="${neg?'ozFinMinus':''}">${v}</b></span>`).join('')}</div>`:''
 return `<article class="card ozFinEq">
 <div class="between"><h3>利润链路 · ${tabLabel}</h3><small>${ctx.scopeTxt||''}</small></div>${extra}
 <div class="ozFinEqFlow">
 ${step('应计净额',ozFinMoney(k.revenue),`占成交额 ${ozFinRatio(k.revenue,k.gmv)}`,'start')}
 ${op('−')}${step('广告花费',ozFinMoney(k.adSpend),`占成交额 ${ozFinRatio(k.adSpend,k.gmv)}`)}
 ${op('−')}${step('采购成本（折算）',ozFinMoney(pf.cogs),`占成交额 ${ozFinRatio(pf.cogs,k.gmv)}`)}
 ${op('=')}${step('预估利润',ozFinMoney(pf.profit),`利润率 ${ozFinRatio(pf.profit,k.revenue)}`,'key')}
 ${op('+')}${step('已核销调整',ozFinMoney(pf.adj),`${pf.adjN||0} 笔已核销 · 对账中心`)}
 ${op('=')}${step('调整后利润',ozFinMoney(pf.adjProfit),`利润率 ${ozFinRatio(pf.adjProfit,k.revenue)}`,'total')}
 </div>
 <div class="ozFinEqBar" role="img" aria-label="成交额去向">${parts.map(([l,v,c])=>v>0?`<i style="width:${(100*v/g).toFixed(2)}%;background:${c}" title="${l} · ${ozFinMoney(v)} · 占成交额 ${ozPct(v/g)}"></i>`:'').join('')}</div>
 <div class="ozFinEqLegend">${parts.map(([l,v,c])=>`<span><i style="background:${c}"></i>${l} <b>${ozFinMoney(v)}</b><small>占成交额 ${ozPct(v/g)}</small></span>`).join('')}</div>
 </article>`
}
function ozProfitPage(){
 const n=ozFinDays(),shops=ozScoped()
 const tab=['product','cost'].includes(state.ozProfitTab)?state.ozProfitTab:'shop'
 const pfShop=state.ozPfShop||''
 const pfList=tab==='product'&&pfShop&&shops.some(s=>String(s.i)===pfShop)?shops.filter(s=>String(s.i)===pfShop):shops
 const pf=ozFinProfit(pfList,n)
 const exp=pf.list.length?btn('导出当前视图','ozFinExport','current','primary'):''
 const head=ozFinHeading('利润分析',`近 ${n} 天 · 预估利润 = 应计净额 − 广告花费 − 采购成本；调整后利润 = 预估利润 + 已核销对账差异（RUB，采购成本按 1 ₽ = ¥0.075 折算）`,`<div class="ozFinHeadOps">${ozFinSeg('ozFinPTab',tab,[['shop','店铺利润'],['product','商品利润'],['cost','费用结构']])}${exp}</div>`)
 let scopeTxt=pfList.length===shops.length?`当前范围：全部 ${shops.length} 家店`:`当前范围：${pfList.map(s=>s.short).join(' / ')}（商品利润店铺筛选）`
 let extra=[]
 if(tab==='product'){
  const rows=pf.list.map(x=>{const units=x.p.price>0?x.gmv/x.p.price:0,cogs=units*(x.p.cost||0)/OZ_RATE.CNY[1],fees=(pf.now.refund+pf.now.fees)*(x.gmv/(pf.now.gmv||1)),ads=pf.now.adSpend*(x.gmv/(pf.now.gmv||1));return {loss:x.gmv-fees-ads-cogs<0,units}})
  const loss=rows.filter(x=>x.loss).length
  extra=[['商品数',rows.length+' 个'],['销量（估）',Math.round(rows.reduce((a,x)=>a+x.units,0))+' 件'],['亏损商品',loss+' 个',loss>0]]
 }else if(tab==='cost'){
  extra=[['费用项',(OZ_FIN_FEES.length+1)+' 项'],['费用率',ozFinRatio(pf.now.fees,pf.now.gmv)],['退款率',ozFinRatio(pf.now.refund,pf.now.gmv)]]
 }
 const eq=ozFinProfitEq(pf,{tab,scopeTxt,extra})
 const body=tab==='product'?ozFinProductProfit(shops,n,pf):tab==='cost'?ozFinCostView(shops,pf):ozFinShopProfit(shops,n,pf)
 return head+eq+body
}
function ozFinShopProfit(shops,n,pf){
 const rows=shops.map(s=>{
  const r=ozReport([s],n),list=ozProductGmv([s],n)
  const cogs=ozFinCogsList(list),cogsPrev=ozFinCogsList(list,'gmvPrev')
  const profit=r.now.revenue-r.now.adSpend-cogs,profitPrev=r.prev.revenue-r.prev.adSpend-cogsPrev
  const adj=ozFinReconDone([s])
  return {s,r,cogs,profit,profitPrev,adj,adjProfit:profit+adj,margin:r.now.revenue?profit/r.now.revenue:0,adjProfitMargin:r.now.revenue?(profit+adj)/r.now.revenue:0}
 }).sort((a,b)=>b.profit-a.profit)
 const maxP=Math.max(...rows.map(x=>Math.abs(x.profit)),1),maxG=Math.max(...rows.map(x=>x.r.now.gmv),1)
 const tr=rows.map((x,i)=>[
  `<div class="ozFinShopName"><span class="ozFinRank ${i===0?'top':''}">${i+1}</span>${ozShopCell(x.s.i)}</div>`,
  `<b>${ozFinMoney(x.r.now.gmv)}</b><span class="ozFinCellSub">${ozFinMBar(x.r.now.gmv,maxG,'#3b7be0')}<small>${ozFinRatio(x.r.now.gmv,pf.now.gmv)}</small></span>`,
  ozFinMoney(x.r.now.revenue),ozFinMoney(x.r.now.adSpend),ozFinMoney(x.cogs),
  `<b class="${x.profit<0?'ozFinMinus':''}">${ozFinMoney(x.profit)}</b><span class="ozFinCellSub">${ozFinMBar(Math.max(x.profit,0),maxP,'#2e9d6b')}<small>${ozFinRatio(x.profit,pf.profit)}</small></span>`,
  `<span class="${x.margin<0?'ozFinMinus':''}">${ozFinRatio(x.profit,x.r.now.revenue)}</span>`,
  x.adj?ozFinMoney(x.adj):'—',
  `<b class="${x.adjProfit<0?'ozFinMinus':''}">${ozFinMoney(x.adjProfit)}</b>`,
  x.profitPrev?`<span class="${x.profit>=x.profitPrev?'':'ozFinMinus'}">${(x.profit>=x.profitPrev?'+':'')+ozPct(x.profit/x.profitPrev-1)}</span>`:'—'
 ])
 const total=['<b>合计 · '+shops.length+' 家店</b>',`<b>${ozFinMoney(pf.now.gmv)}</b>`,`<b>${ozFinMoney(pf.now.revenue)}</b>`,ozFinMoney(pf.now.adSpend),ozFinMoney(pf.cogs),`<b class="${pf.profit<0?'ozFinMinus':''}">${ozFinMoney(pf.profit)}</b>`,ozFinRatio(pf.profit,pf.now.revenue),pf.adj?ozFinMoney(pf.adj):'—',`<b class="${pf.adjProfit<0?'ozFinMinus':''}">${ozFinMoney(pf.adjProfit)}</b>`,pf.profitPrev?`${(pf.profit>=pf.profitPrev?'+':'')+ozPct(pf.profit/pf.profitPrev-1)}`:'—']
 return `<article class="card ozFinLedger"><div class="between"><h3>各店利润</h3><small>按预估利润降序 · 细条为占全店比 · 环比为预估利润较上期</small></div>
 <div class="ozFinResponsive"><div class="wrap"><table class="ozFinShopTbl"><thead><tr>${['店铺','成交额','应计净额','广告花费','采购成本','预估利润','利润率','已核销调整','调整后利润','环比'].map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${tr.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')}</tbody>${rows.length>1?`<tfoot><tr>${total.map(c=>'<td>'+c+'</td>').join('')}</tr></tfoot>`:''}</table></div></div>
 <p class="hintTxt">采购成本 = 销量（成交额 ÷ 售价）× 商品采购成本 × 汇率；广告花费仅已接入 Performance API 的店铺有值。预估利润未扣国内运费、头程、包装与退货残值；物流服务费已计入应计扣费。已核销调整为对账中心已确认的平台应计差异（含退款本金时点差、广告补偿、扣款等）。</p></article>`
}
function ozFinProductProfit(shops,n,pf){
 const pfShop=state.ozPfShop||''
 const list=pfShop?shops.filter(s=>String(s.i)===pfShop):shops
 if(!list.length)return empty('所选店铺不在当前范围，请清空店铺筛选')
 pf=pf||ozFinProfit(list,n)
 const tot=pf.list.reduce((a,x)=>a+x.gmv,0)||1
 const maxAbs=Math.max(...pf.list.map(x=>x.gmv),1)
 const rows=pf.list.map(x=>{
  const share=x.gmv/tot,units=x.p.price>0?x.gmv/x.p.price:0
  const cogs=units*(x.p.cost||0)/OZ_RATE.CNY[1]
  const fees=(pf.now.refund+pf.now.fees)*share,ads=pf.now.adSpend*share
  const profit=x.gmv-fees-ads-cogs
  return {...x,share,units,cogs,fees,ads,profit,margin:x.gmv?profit/x.gmv:0}
 }).sort((a,b)=>b.profit-a.profit)
 const top=rows.slice(0,20),pg=ozPage(rows)
 const chips=`<div class="filters">${[['','全部店铺'],...shops.map(s=>[String(s.i),s.short])].map(([k,l])=>ozChip('ozPfShop',k,l,pfShop)).join('')}${pfShop?btn('清空店铺筛选','ozFinClear'):''}<span class="ozFinFilterNote">共 ${rows.length} 个在售商品 · 亏损 ${rows.filter(x=>x.profit<0).length} 个</span></div>`
 return `<article class="card ozFinLedger">${chips}
 <div class="ozFinStrip"><span>筛选范围 <b>${list.length===shops.length?'全部 '+shops.length+' 家店':esc(list[0].short)}</b></span><span>成交额 ${ozFinMoney(pf.now.gmv)}</span><span>预估利润 <b class="${pf.profit<0?'ozFinMinus':''}">${ozFinMoney(pf.profit)}</b></span><span>亏损商品 <b class="${rows.some(x=>x.profit<0)?'ozFinMinus':''}">${rows.filter(x=>x.profit<0).length}</b> 个</span></div>
 ${top.length?ozFinTable(['商品 / 店铺','类目','成交额','销量（估）','采购成本','费用与退款分摊','广告分摊','预估利润','利润率'],top.map(x=>[
  `<b>${esc(x.p.name)}</b><small class="ozFinPeriod">${ozShopCell(x.shop.i)} · ${esc(x.p.offerId)} · 成本 ¥${x.p.cost}</small>`,esc((x.p.cat||'—').split(' / ')[0]),`<b>${ozFinMoney(x.gmv)}</b><span class="ozFinCellSub">${ozFinMBar(x.gmv,maxAbs,'#3b7be0')}<small>${ozPct(x.share)}</small></span>`,Math.round(x.units)+' 件',ozFinMoney(x.cogs),ozFinMoney(x.fees),ozFinMoney(x.ads),`<b class="${x.profit<0?'ozFinMinus':''}">${ozFinMoney(x.profit)}</b>`,`<span class="${x.margin<0?'ozFinMinus':''}">${ozFinRatio(x.profit,x.gmv)}</span>`
 ]))+ozPager(pg)+`<p class="hintTxt">展示前 20 个商品（按预估利润降序）· 成交额细条为占筛选范围比；费用、退款、广告按商品成交额占比分摊，用于定位亏损商品。销量按成交额 ÷ 售价估算，未拆分 SKU 变体。</p>`:empty('当前筛选下没有在售商品')}</article>`
}
function ozFinCostView(shops,pf){
 const k=pf.now,tot=k.gmv
 const items=[['退款本金',k.refund,'#d0546a'],...OZ_FIN_FEES.map(([key,label,col])=>[label,k[key],col]),['广告花费',k.adSpend,'#f0a35e'],['采购成本（折算）',pf.cogs,'#8b76e8']]
 const max=Math.max(...items.map(x=>x[1]),1)
 const rows=items.map(([label,v,col])=>[`<span class="ozFinDot" style="background:${col}"></span><b>${label}</b>`,ozFinMoney(v),ozFinRatio(v,tot),ozBar(v,max)])
 rows.push([`<div class="ozFinWrw"><b>应计净额（成交额 − 退款本金 − 六类费用）</b></div>`,`<b>${ozFinMoney(k.revenue)}</b>`,ozFinRatio(k.revenue,tot),''])
 rows.push([`<div class="ozFinWrw"><b>预估利润（应计净额 − 广告花费 − 采购成本）</b></div>`,`<b>${ozFinMoney(pf.profit)}</b>`,ozFinRatio(pf.profit,tot),''])
 rows.push([`<div class="ozFinWrw"><b>调整后利润（预估利润 + 已核销调整）</b></div>`,`<b>${ozFinMoney(pf.adjProfit)}</b>`,ozFinRatio(pf.adjProfit,tot),''])
 const shopRows=shops.map(s=>{
  const v=ozAggValues(ozDaily().filter(r=>r.shop===s.i&&r.d>=OZ_HIST-ozFinDays()))
  return {s,v}
 }).sort((a,b)=>b.v.revenue-a.v.revenue)
 const srow=(x,isTot)=>[
  isTot?'<b>合计</b>':ozShopCell(x.s.i),ozFinMoney(x.v.gmv),ozFinRatio(x.v.refund,x.v.gmv),...OZ_FIN_FEES.map(([key])=>ozFinRatio(x.v[key],x.v.gmv)),`<b>${ozFinRatio(x.v.fees,x.v.gmv)}</b>`,ozFinRatio(x.v.revenue,x.v.gmv)
 ]
 const totV=ozAggValues(ozDaily().filter(r=>shops.some(s=>s.i===r.shop)&&r.d>=OZ_HIST-ozFinDays()))
 return `<article class="card ozFinLedger"><div class="between"><h3>费用结构 · 当前范围</h3><small>占比分母为成交额 ${ozFinMoney(tot)}；金额为 RUB，采购成本由 CNY 按 1 ₽ = ¥0.075 折算</small></div>
 ${ozFinTable(['费用项','金额','占成交额','量级'],rows)}
 <p class="hintTxt">费用为演示估算口径（平台费率正向计算），与平台实收、Ozon 官方报表不是同一份数据；广告花费仅统计已授权 Performance API 的店铺。</p></article>
 <article class="card ozFinLedger"><div class="between"><h3>各店费用率对比</h3><small>费用项 ÷ 各店成交额 · 用于横向比较哪家店的费用吃掉更多收入</small></div>
 ${ozFinTable(['店铺','成交额','退款率',...OZ_FIN_FEES.map(([,l])=>l+'率'),'费用率合计','净额率'],shopRows.map(x=>srow(x,false)).concat(shopRows.length>1?[srow({v:totV},true)]:[]))}
 <p class="hintTxt">净额率 = 应计净额 ÷ 成交额；合计行与顶部公式链同源。</p></article>`
}

// ================= 报表中心 =================
function ozFinReports(){
 return `<article class="card"><div class="between"><h3>本地报表 · CSV</h3>${ozDaysSeg(ozFinDays())}</div>
 <p class="hintTxt">按顶部店铺范围生成。每日收支 / 分类明细 / 类型汇总 / 利润表使用所选天数；结算核对表、对账差异表覆盖全部账期。</p>
 ${ozDb.reports.map(r=>`<div class="ozFinFile"><div>${icon('ReceiptText',19)}<b>${esc(r.name)}</b><small>${esc(r.desc)}</small></div><span>${r.id==='payments'||r.id==='recon'?'全部账期':ozFinRange()}</span>${btn('下载 CSV','ozFinExport',esc(r.id))}</div>`).join('')}</article>
 <article class="card"><h3>平台原始凭证</h3><p class="hintTxt">月度销售报告（/v1/finance/realization/by-day）、服务单据和对账单请到 Ozon 卖家后台的财务文档中获取。此处仅导出本地演示数据，不能作为平台凭证。</p></article>`
}

// ================= CSV 导出 =================
function ozFinExport(kind){
 const curId=current.id
 if(kind==='current'){
  if(curId.endsWith('结算与提现'))kind=state.ozPayTab==='balance'?'balance':'payments'
  else if(curId.endsWith('对账中心'))kind='recon'
  else if(curId.endsWith('利润分析'))kind='profit'
  else kind=['types','lines'].includes(state.ozFinView)?state.ozFinView:'daily'
 }
 const shops=ozScoped(),n=ozFinDays()
 let data,name
 if(kind==='payments'||kind==='balance'){
  if(kind==='balance'){
   name='提现流水'
   data=[['提现单号','店铺','申请时间','提现金额 RUB','到账账户','状态','到账日'],...ozDb.withdraws.filter(w=>ozInScope(w.shop)).map(w=>[ozShop(w.shop).name,w.id,w.at,w.amount,w.acct,w.status,w.done])]
  }else{
   name='结算核对'
   const rows=ozFinPayments(kind==='current')
   data=[['店铺','结算单','期间','付款日','状态','期初未结 RUB','本期应计 RUB','调整项 RUB','平台金额 RUB','实收 RUB','差额 RUB','核对状态','到账日','流水号','备注'],...rows.map(p=>[ozShop(p.shop).name,p.id,p.period,p.payDate,p.status,p.opening,p.accrual,p.adjust,p.amount,p.receipt?.amount,p.diff,p.stage,p.receipt?.date,p.receipt?.ref,p.receipt?.note])]
  }
 }else if(kind==='recon'){
  name='对账差异'
  const all=ozFinReconItems(shops),st=state.ozReconSt
  const rows=st?all.filter(x=>x.status===st):all
  data=[['日期','店铺','差异类型','账面应计净额 RUB','平台应计净额 RUB','差异 RUB','平台说明','状态','核销原因','核销人','核销时间','核销备注'],...rows.map(x=>['2026-'+x.day,ozShop(x.shop).name,x.type,x.book,x.platform,x.diff,x.note,x.status,x.rec?.reason,x.rec?ozFinUser(x.rec.by):'',x.rec?.at||'',x.rec?.note||''])]
 }else if(kind==='profit'){
  name='利润表'
  data=[['店铺','成交额 RUB','应计净额 RUB','广告花费 RUB','采购成本 RUB','预估利润 RUB','利润率','已核销调整 RUB','调整后利润 RUB'],...shops.map(s=>{
   const r=ozReport([s],n).now,cogs=ozFinCogsList(ozProductGmv([s],n)),profit=r.revenue-r.adSpend-cogs,adj=ozFinReconDone([s])
   return [s.name,r.gmv,r.revenue,r.adSpend,cogs,profit,r.revenue?profit/r.revenue:0,adj,profit+adj]
  })]
 }else if(kind==='types'){
  name='应计类型汇总'
  const base=ozFinDaily(false),gmv=ozFinSum(base,r=>r.gmv)
  data=[['收支类型','方向','金额 RUB','占成交额'],...OZ_FIN_TYPES.map(([key,label])=>{const amt=ozFinSum(base,r=>key==='gmv'?r[key]:-r[key]);return [label,amt>=0?'收入':'扣费',amt,gmv?amt/gmv:0]}),['应计净额','净额',ozFinSum(base,ozFinNet),gmv?ozFinSum(base,ozFinNet)/gmv:0]]
 }else if(kind==='lines'){
  name='分类明细'
  const rows=ozFinLines(ozFinDaily(kind==='current'),kind==='current'?state.ozFinFee:'')
  data=[['店铺','日期','分类','金额 RUB'],...rows.map(r=>[ozShop(r.shop).name,'2026-'+r.day,r.label,r.value])]
 }else{
  name='每日收支'
  const rows=ozFinDaily(kind==='current').filter(r=>kind!=='current'||!state.ozFinF||ozFinNet(r)<0)
  data=[['店铺','日期','成交额 RUB',...OZ_FIN_TYPES.filter(([k])=>k!=='gmv').map(([,l])=>l+' RUB（扣减）'),'应计净额 RUB'],...rows.map(r=>[ozShop(r.shop).name,'2026-'+r.day,r.gmv,...OZ_FIN_TYPES.filter(([k])=>k!=='gmv').map(([k])=>r[k]),ozFinNet(r)])]
 }
 if(data.length===1)return notify('当前范围没有可导出的数据')
 const cell=v=>typeof v==='number'?v.toFixed(2):'"'+String(v??'').replace(/^(?=\s*[=+@-])/,"'").replace(/"/g,'""')+'"'
 const csv=data.map(row=>row.map(cell).join(',')).join('\r\n')
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}))
 a.download='Ozon_'+name+'_'+(['payments','recon'].includes(kind)?'全部账期':n+'天')+'.csv'
 a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}

// ================= 动作 =================
function ozFinAct(d){
 const k=d.key||''
 if(!current.id.startsWith('ozon/财务对账/'))return
 if(d.act==='ozFinSave'&&current.name==='结算与提现')return ozFinSave(k)
 if(d.act==='ozFinExport')return ozFinExport(k)
 if(d.act==='ozFinDrill'){
  if(k==='ad')return go('ozon/广告投放')
  state.ozFinTarget=k
  const page=OZ_FIN_TYPES.some(([key])=>key===k)||['types','fees','revenue'].includes(k)||k.startsWith('shop-')?'应计明细':k.startsWith('payments')||['balance','reports'].includes(k)?'结算与提现':k.startsWith('recon')?'对账中心':'利润分析'
  return go('ozon/财务对账/'+page)
 }
 if(d.act==='ozFinReconMark')return ozFinReconModal(k)
 if(d.act==='ozFinReconDo')return ozFinReconDo(k)
 if(d.act==='ozFinReconUndo')return ozFinReconUndoAsk(k)
 if(d.act==='ozFinReconUndoDo')return ozFinReconUndoDo(k)
 if(d.act==='ozFinReconBatch')return ozFinReconBatchAsk()
 if(d.act==='ozFinReconBatchDo')return ozFinReconBatchDo()
 if(d.act==='ozFinReconPickAll'){
  state.ozReconPick=ozFinReconStats().pending.map(x=>x.key)
  return render()
 }
 if(d.act==='ozFinReconClearPick'){state.ozReconPick=[];return render()}
 if(d.act==='ozFinView'){state.ozFinView=['lines','types'].includes(k)?k:'daily';state.ozPg=1;return render()}
 if(d.act==='ozFinPayTab'){state.ozPayTab=['balance','reports'].includes(k)?k:'payouts';state.ozQ='';state.ozPayF='';state.ozPg=1;return render()}
 if(d.act==='ozFinReconSt'){state.ozReconSt=state.ozReconSt===k?'':k;state.ozPg=1;return render()}
 if(d.act==='ozFinPTab'){state.ozProfitTab=['product','cost'].includes(k)?k:'shop';state.ozPg=1;return render()}
 state.ozPg=1
 state.ozFinFee=state.ozFinF=state.ozPayF=''
 if(d.act==='ozFinClear'){state.ozQ='';state.ozReconSt='';state.ozPfShop=''}
 render()
}