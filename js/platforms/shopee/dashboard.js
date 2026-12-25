// Shopee · 经营概览 · 经营看板（BI 版）
// 结构对齐 Ozon 经营总览：结论条 → KPI 卡 → 趋势 → 店铺矩阵 / 各店走势 / 站点摘要 / 漏斗 → 费用与订单 → 排行与告警 → 商品表现。
// 视觉沿用 Shopee 紫色主题；指标全部来自 report() / dayData() / prodRows() / diagnostics() 同源口径，不新增第二套数字。
const SP_PURPLE='#6454ea',SP_BAR='#c7c1fb'
const SP_GROUP_C=['#0e9384','#d9822b','#3182d6'],SP_GROUP_IC=['Megaphone','PackageCheck','ChartNoAxesCombined']
const kpiGroups=[
 ['成交与订单',[
  ['sales','成交总额','money','CircleDollarSign'],
  ['paid','支付订单','number','ShoppingCart'],
  ['aov','客单价','money','Wallet'],
  ['cvr','支付转化率','pct','MousePointerClick']
 ]],
 ['营销与广告',[
  ['ads','广告花费','money','Megaphone'],
  ['adSales','广告成交额','money','TrendingUp'],
  ['roas','ROAS','ratio','TrendingUp'],
  ['acos','ACOS','pct','CircleDollarSign']
 ]],
 ['履约与售后',[
  ['refundCost','退款金额','money','Wallet'],
  ['refundRate','退款率','pct','TriangleAlert'],
  ['cancelRate','取消/未支付率','pct','X'],
  ['pendingOrders','待发货订单','count','PackageCheck']
 ]],
 ['财务与利润',[
  ['net','订单结算金额（含待结算）','money','Wallet'],
  ['fees','平台费用','money','CircleDollarSign'],
  ['profit','预估利润','money','TrendingUp'],
  ['margin','预估利润率','pct','ChartNoAxesCombined']
 ]]
]
const kpiMeta={}
kpiGroups.forEach(([g,items])=>items.forEach(([key,label,type,ic])=>kpiMeta[key]={key,label,type,icon:ic,group:g}))
const number=n=>Math.round(n).toLocaleString('en-US')
const amount=(v,type)=>type==='money'?money(v):type==='ratio'?v.toFixed(2):type==='pct'?pct(v):type==='count'?number(v)+' 单':number(v)
const sum=list=>list.reduce((a,b)=>a+b,0)
const day=offset=>new Date(Date.UTC(2026,11,16+offset)).toISOString().slice(5,10).replace('-','/')
function trend(values,previous,fmt=money){
 // 纵轴取整：金额 / 订单用 1-2-2.5-5 取整；ROAS / CTR / CPC 这类小数指标不能按 400 取整（否则全被压平成 0）
 const peak=Math.max(0,...values,...previous)
 const max=typeof adNiceMax==='function'?adNiceMax((peak||1)*1.12):Math.ceil((peak||1)*1.07/400)*400
 const x=i=>110+i*645/(values.length-1), y=v=>208-190*v/max
 const path=data=>data.map((v,i)=>{
   if(!i)return 'M110 '+y(v)
   const mid=(x(i-1)+x(i))/2
   return 'C'+mid+' '+y(data[i-1])+' '+mid+' '+y(v)+' '+x(i)+' '+y(v)
 }).join(' ')
 return `<svg class="plot" viewBox="0 0 780 241" aria-label="按日趋势">
 <defs><linearGradient id="fade" x2="0" y2="1"><stop stop-color="#6654ee" stop-opacity=".21"/><stop offset="1" stop-color="#6654ee" stop-opacity="0"/></linearGradient></defs>
 ${[0,1,2,3,4].map(i=>`<path d="M110 ${y(i*max/4)}H755" stroke="#e9ebf3" stroke-dasharray="4 4"/><text x="98" text-anchor="end" y="${y(i*max/4)+4}">${fmt(i*max/4)}</text>`).join('')}
 <path d="${path(previous)}" fill="none" stroke="#b4bcd1" stroke-width="2" stroke-dasharray="5 5"/>
 <path d="${path(values)}V208H110Z" fill="url(#fade)"/>
 <path d="${path(values)}" stroke-width="3" fill="none" stroke="#6454ea"/>
 ${values.map((v,i)=>`
 ${i%Math.ceil(values.length/8)===0||i===values.length-1?`<text x="${x(i)}" y="233" text-anchor="middle">${day(i-values.length+1)}</text>`:''}
 <g class="dot"><circle cx="${x(i)}" cy="${y(v)}" r="4" stroke="white" stroke-width="2" fill="#6454ea"/>
 <rect fill="transparent" x="${x(i)-322.5/(values.length-1)}" width="${645/(values.length-1)}" height="210"><title>${day(i-values.length+1)} 本期 ${fmt(v)} · 上期 ${fmt(previous[i])}</title></rect></g>`).join('')}</svg>`
}

// —— 经营概览 BI 公共组件（经营看板 / 商品分析 / 流量分析 / 营销分析共用，overview-bi.js 复用） ——
// 环比胶囊：pp=1 表示百分比类指标按百分点差；badUp=1 表示升高是坏事（退款率 / 广告费率 / ACOS）
const spPill=(cur,prev,opt={})=>{
 const pp=opt.pp?1:0,badUp=opt.badUp?1:0
 if(!isFinite(cur)||!isFinite(prev)||prev===0)return '<em class="spBizPill flat">—</em>'
 const d=pp?cur-prev:cur/prev-1
 if(Math.abs(d)<5e-4)return '<em class="spBizPill flat">持平</em>'
 const txt=(d>0?'↑ ':'↓ ')+Math.abs(d*100).toFixed(1)+(pp?'pp':'%')
 return `<em class="spBizPill ${(badUp?d<0:d>0)?'up':'down'}">${txt}</em>`
}
const spBar=(v,max=1,color=SP_PURPLE)=>`<span class="spBar"><i style="width:${Math.max(2,Math.min(100,100*(max?v/max:0))).toFixed(1)}%;background:${color}"></i></span>`
const spInsight=(parts,links='')=>`<div class="signal spBizSignal">${icon('Sparkles')}<div>${parts.filter(Boolean).join('；')}。</div>${links||''}</div>`
const spStat=o=>`<div class="spBizKpi" style="--c:${o.color||SP_PURPLE}"><span class="spBizKpiHead"><i class="spBizIco">${icon(o.ico||'TrendingUp',15)}</i><small>${o.label}</small>${o.pill||''}</span><strong>${o.value}</strong>${o.sub?`<span class="spBizSub">${o.sub}</span>`:''}</div>`
const spNum=x=>`<div class="num">${x}</div>`
const spChips=(key,items)=>`<div class="segment">${items.map(([v,l])=>opButton(key,v,l,ops[key]===v?'active':'')).join('')}</div>`
const spHealth=(cls,label,note)=>`<span class="spHealth ${cls}"><i></i>${label}</span><small>${note}</small>`
const spNoScope=name=>title(name,period())+empty('当前范围没有已授权店铺：请调整顶部「主体 / 市场 / 店铺」范围，或到「公共 / 平台店铺」完成 Shopee 店铺授权。')
function spSpark(values,color=SP_PURPLE){
 const list=(values||[]).map(v=>+v||0),n=list.length
 if(n<2)return '<svg class="spSpark" viewBox="0 0 120 34" aria-hidden="true"></svg>'
 const min=Math.min(...list,0),max=Math.max(...list,min+1e-9),w=120,h=34,p=3
 const x=i=>p+(w-2*p)*i/(n-1),y=v=>h-p-(h-2*p)*(v-min)/(max-min)
 const d=list.map((v,i)=>(i?'L':'M')+x(i).toFixed(1)+' '+y(v).toFixed(1)).join(' ')
 return `<svg class="spSpark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" fill="none" stroke="${color}" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/></svg>`
}
// 表格分页：翻页写 ops[opKey]，与 opButton 的 data-op 分发一致（只读角色可用）
function spSlice(list,pg,size){
 const pages=Math.max(1,Math.ceil(list.length/size)),cur=Math.min(Math.max(1,+pg||1),pages)
 return {rows:list.slice((cur-1)*size,cur*size),pg:cur,pages,total:list.length,size}
}
function spPager(s,opKey){
 if(s.pages<=1)return ''
 return `<div class="spPager"><small>共 ${s.total} 条 · 每页 ${s.size} 条 · 第 ${s.pg} / ${s.pages} 页</small><button class="text" data-op="${opKey}" data-value="${Math.max(1,s.pg-1)}" ${s.pg<=1?'disabled':''}>上一页</button><button class="text" data-op="${opKey}" data-value="${Math.min(s.pages,s.pg+1)}" ${s.pg>=s.pages?'disabled':''}>下一页</button></div>`
}
// 帕累托图：柱 = 商品成交额（左轴），折线 = 累计占比（右轴 0–100%）
function spPareto(items,fmt=money){
 const list=items.filter(x=>x.value>0)
 if(!list.length)return empty('当前范围暂无成交数据')
 const total=list.reduce((a,x)=>a+x.value,0)||1
 const W=720,H=250,L=58,R=42,T=14,B=30,iw=W-L-R,ih=H-T-B
 const max=adNiceMax(Math.max(...list.map(x=>x.value))*1.1)
 const bw=Math.max(6,Math.min(40,iw/list.length*.5))
 let acc=0
 const pts=list.map((x,i)=>{acc+=x.value;const cx=L+iw*(i+.5)/list.length;return {cx,top:T+ih-ih*(x.value/max),cum:T+ih-ih*(acc/total),v:x.value,r:acc/total}})
 const grid=[0,.25,.5,.75,1].map(t=>{const y=T+ih-ih*t;return `<path d="M${L} ${y.toFixed(1)}H${L+iw}" stroke="#e9ebf3" stroke-dasharray="4 4"/><text x="${L-8}" y="${(y+4).toFixed(1)}" text-anchor="end">${fmt(max*t)}</text><text x="${L+iw+8}" y="${(y+4).toFixed(1)}" text-anchor="start">${Math.round(t*100)}%</text>`}).join('')
 const bars=pts.map((p,i)=>`<rect x="${(p.cx-bw/2).toFixed(1)}" y="${p.top.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1,T+ih-p.top).toFixed(1)}" rx="3" fill="${SP_BAR}"><title>#${i+1} ${esc(list[i].name)} · ${fmt(p.v)} · 累计 ${pct(p.r)}</title></rect>`).join('')
 const line=pts.map((p,i)=>(i?'L':'M')+p.cx.toFixed(1)+' '+p.cum.toFixed(1)).join(' ')
 const dots=pts.map(p=>`<circle cx="${p.cx.toFixed(1)}" cy="${p.cum.toFixed(1)}" r="3" fill="#fff" stroke="${SP_PURPLE}" stroke-width="2"><title>累计占比 ${pct(p.r)}</title></circle>`).join('')
 const xl=pts.map((p,i)=>`<text x="${p.cx.toFixed(1)}" y="${H-9}" text-anchor="middle">#${i+1}</text>`).join('')
 return `<div class="spParetoLeg"><span><i style="background:${SP_BAR}"></i>商品成交额</span><span><em class="ln"></em>累计占比（右轴）</span></div><svg class="spParetoSvg" viewBox="0 0 ${W} ${H}" role="img" aria-label="商品成交额帕累托">${grid}${bars}<path d="${line}" fill="none" stroke="${SP_PURPLE}" stroke-width="2"/>${dots}${xl}</svg>`
}

function dashboard(name){
 const n=state.days,shops=scoped()
 if(!shops.length)return spNoScope(name)
 const {now:a,prev:b,daily}=report(shops)
 const issues=diagnostics(),shopIss=issues.filter(t=>t.product==null),prodIss=issues.filter(t=>t.product!=null)
 const per=shops.map(s=>{const r=report([s]);return {s,x:r.now,p:r.prev,daily:r.daily}}).sort((m,q)=>q.x.sales-m.x.sales)
 const todo={pending:pending().length,after:orders.filter(o=>ordCase(o)==='待处理'&&shops.includes(o.shop)).length,jobs:jobs().filter(t=>!t.done).length,drafts:drafts().filter(d=>draftState(d)!=='已发布').length,auth:stores.filter(s=>db.disabled.includes(s.i)).length}
 const head=title(name,`${day(1-n)} – ${day(0)} · ${shops.length} 家店铺 · ${new Set(shops.map(s=>s.market)).size} 个市场 · ${state.currency} 汇总 · 费用按站点费率正向计算`,
  `<div class="segment">${[7,14,30].map(i=>`<button data-days="${i}" class="${n===i?'active':''}">近 ${i} 天</button>`).join('')}</div>${state.owner||state.market||state.shop?`<button class="text spClearScope" data-op="all">查看全部范围</button>`:''}`)
 const strip=`<div class="filters">${btn("创建经营巡检任务","task","每日经营巡检")}${details.map(t=>link("经营中心/"+t,t)).join("")}</div>`
 const signal=spInsight([
  `近 ${n} 天成交额 <b>${money(a.sales)}</b> ${spPill(a.sales,b.sales)}，支付订单 ${number(a.paid)} 单（${spPill(a.paid,b.paid)}）、客单价 ${money(a.aov)}、支付转化率 ${pct(a.cvr)}`,
  `广告花费 ${money(a.ads)}、ROAS ${a.ads?a.roas.toFixed(2):'—'}、广告费率 ${pct(a.adRate)}；退款率 ${pct(a.refundRate)}、预估利润 <b>${money(a.profit)}</b>（利润率 ${pct(a.margin)}）`,
  `诊断命中 ${issues.length} 项（店铺级 ${shopIss.length} · 商品级 ${prodIss.length}），待发货 ${todo.pending} 单、售后待处理 ${todo.after} 单、授权待处理 ${todo.auth} 家`
 ], link('经营中心/经营分析','拆解变化 →')+link('经营中心/经营诊断','查看诊断 →'))
 // —— KPI：第一组主卡（可点切换趋势），其余三组 2×2 紧凑卡 ——
 const momBad=new Set(['refundCost','refundRate','cancelRate','acos','fees'])
 const heroC={sales:'#6454ea',paid:'#0e9384',aov:'#3182d6',cvr:'#d9822b'}
 const subOf=k=>{
  const m=kpiMeta[k]
  if(k==='pendingOrders')return '当前快照 · 与订单中心同源'
  if(m.type==='pct'){const d=(a[k]-b[k])*100;return `较上期 ${d>=0?'+':'−'}${Math.abs(d).toFixed(1)}pp`}
  const c=change(a[k],b[k]);return `较上期 ${c>=0?'+':'−'}${Math.abs(c*100).toFixed(1)}%`
 }
 const cell=(k,big)=>{
  const m=kpiMeta[k],snap=k==='pendingOrders',val=snap?pending().length:a[k]
  const pill=snap?'':spPill(a[k],b[k],{pp:m.type==='pct'?1:0,badUp:momBad.has(k)?1:0})
  const inner=`<span class="spBizKpiHead"><i class="spBizIco">${icon(m.icon,15)}</i><small>${m.label}</small>${pill}</span><strong>${amount(val,m.type)}</strong><span class="spBizSub">${subOf(k)}</span>`
  return snap?`<div class="spBizKpi static" style="--c:#8a6fd6" title="${m.label} · 当前快照，不参与环比">${inner}</div>`
   :`<button class="spBizKpi${big?' big':''}${state.metric===k?' chosen':''}"${big?` style="--c:${heroC[k]||SP_PURPLE}"`:''} data-metric="${k}" title="${m.label} · 近 ${n} 天 vs 前 ${n} 天 · 点击切换下方趋势大图">${inner}</button>`
 }
 const [heroG,...subGs]=kpiGroups
 const kpi=`<div class="spBizKpis">${heroG[1].map(([k])=>cell(k,true)).join('')}</div>
 <div class="spBizGroups">${subGs.map(([t,items],gi)=>`<article class="card spBizGroup" style="--c:${SP_GROUP_C[gi]}"><div class="spBizGroupH"><i class="spAdH">${icon(SP_GROUP_IC[gi],15)}</i><b>${t}</b><small>${[`广告费占成交 ${pct(a.adRate)}`,`退款率 ${pct(a.refundRate)}`,`预估利润率 ${pct(a.margin)}`][gi]}</small></div><div class="spBizMinis">${items.map(([k])=>cell(k)).join('')}</div></article>`).join('')}</div>`
 // —— 趋势大图：跟随选中的 KPI；默认（成交总额）= 本期柱 + 上期虚线 + 支付订单线（右轴） ——
 const selected=kpiMeta[state.metric]||kpiMeta.sales
 const sKey=selected.key==='pendingOrders'?'sales':selected.key
 const sMeta=kpiMeta[sKey],fmt=v=>amount(v,sMeta.type)
 const dNow=daily.slice(-n),dPrev=daily.slice(0,n),labels=dNow.map((d,i)=>day(1-n+i))
 const dual=sKey==='sales'
 const combo=typeof adChart==='function'?adChart({w:1080,height:300,aria:`${sMeta.label}趋势 · 近 ${n} 天`,gid:'spd',yFmt:fmt,y2Fmt:v=>number(v)+' 单',labels,series:[
  {name:`本期${sMeta.label}`,values:dNow.map(d=>d[sKey]),type:'bar',color:SP_BAR,fmt},
  {name:`上期${sMeta.label}`,values:dPrev.map(d=>d[sKey]),type:'line',color:'#b4bcd1',dash:true,fmt},
  ...(dual?[{name:'支付订单',values:dNow.map(d=>d.paid),type:'line',axis:'right',color:SP_PURPLE,area:true,fmt:v=>number(v)+' 单'}]:[])
 ]}):trend(dNow.map(d=>d[sKey]),dPrev.map(d=>d[sKey]),fmt)
 const trendCard=`<article class="card"><div class="between"><h3><i class="spAdH" style="--c:${SP_PURPLE}">${icon('ChartNoAxesCombined',15)}</i>${sMeta.label}趋势 <small>近 ${n} 天 · 柱 = 当日${sMeta.label}，虚线 = 上期${sMeta.label}${dual?'，实线 = 支付订单（右轴）':''} · 点上方 KPI 卡片切换指标 · 悬停看每日明细${selected.key!==sKey?' · 待发货订单为当前快照，这里展示成交总额':''}</small></h3><small>本期 ${fmt(a[sKey])}　·　上期 ${fmt(b[sKey])}　·　环比 ${growth(a[sKey],b[sKey])}</small></div>${combo}</article>`
 // —— 店铺经营矩阵：8 项指标 + 占比条 + 健康度 + 合计行，替代原「店铺表现」表 ——
 const maxSales=Math.max(...per.map(o=>o.x.sales),1)
 const health=(x,p)=>{
  const g=change(x.sales,p.sales)
  if(g<-.1||x.margin<.16)return ['bad','预警',g<-.1?`成交额环比 ${pct(g)}`:`利润率 ${pct(x.margin)}`]
  if(x.refundRate>.08||x.adRate>.13||x.cvr<.03)return ['warn','关注',x.refundRate>.08?`退款率 ${pct(x.refundRate)}`:x.adRate>.13?`广告费率 ${pct(x.adRate)}`:`转化率 ${pct(x.cvr)}`]
  return ['ok','良好','核心指标均在阈值内']
 }
 const matRows=per.map(({s,x,p})=>{
  const h=health(x,p)
  return [
   `<button class="spShopLink" data-op="spScopeShop" data-value="${esc(s.name)}" title="只看 ${esc(s.name)}">${esc(s.name)}</button><small>${esc(s.market)} · ${esc(s.code)}</small>`,
   `<div class="num"><b>${money(x.sales)}</b></div>${spBar(x.sales,maxSales)}<small>占比 ${pct(a.sales?x.sales/a.sales:0)} · ${growth(x.sales,p.sales)}</small>`,
   spNum(number(x.paid)),spNum(money(x.aov)),spNum(pct(x.cvr)),spNum(pct(x.refundRate)),spNum(pct(x.adRate)),spNum(x.ads?x.roas.toFixed(2):'—'),spNum(pct(x.margin)),
   spHealth(h[0],h[1],h[2]),opButton('shopDrill',s.i,'分析 →')
  ]
 })
 const matFoot=shops.length>1?`<tfoot><tr><td>合计 · ${shops.length} 家</td><td>${spNum(`<b>${money(a.sales)}</b>`)}${spBar(1,1)}</td><td>${spNum(number(a.paid))}</td><td>${spNum(money(a.aov))}</td><td>${spNum(pct(a.cvr))}</td><td>${spNum(pct(a.refundRate))}</td><td>${spNum(pct(a.adRate))}</td><td>${spNum(a.ads?a.roas.toFixed(2):'—')}</td><td>${spNum(pct(a.margin))}</td><td colspan="2"><small>店铺级诊断 ${shopIss.length} 项 · 高优先级 ${shopIss.filter(t=>t.priority==='高').length} 项</small></td></tr></tfoot>`:''
 const matCard=`<article class="card"><div class="between"><h3><i class="spAdH">${icon('LayoutGrid',15)}</i>店铺经营矩阵 <small>${shops.length} 家店铺 × 8 项指标 · 按成交额排序 · 点店铺名只看该店 · 健康度按诊断规则（成交额环比 &lt; −10% 或利润率 &lt; 16% 预警；退款率 &gt; 8% / 广告费率 &gt; 13% / 转化率 &lt; 3% 关注）</small></h3>${link('经营中心/店铺对比','对比店铺 →')}</div>
 <div class="wrap"><table class="spBizTbl"><thead><tr><th>店铺</th><th>成交额</th><th class="num">支付订单</th><th class="num">客单价</th><th class="num">转化率</th><th class="num">退款率</th><th class="num">广告费率</th><th class="num">ROAS</th><th class="num">利润率</th><th>健康度</th><th>操作</th></tr></thead><tbody>${matRows.map(cells=>`<tr>${cells.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</tbody>${matFoot}</table></div></article>`
 // —— 各店成交额走势（小倍数图） ——
 const trendGrid=`<div class="spBizTrends">${per.map(({s,x,p,daily:d})=>`<button class="spBizTrend${state.shop===s.name?' chosen':''}" data-op="spScopeShop" data-value="${esc(s.name)}" title="只看 ${esc(s.name)} · 点击切换店铺范围"><span class="spBizTrendH"><b>${esc(s.name)}</b><small>${esc(s.market)}</small></span>${spSpark(d.slice(-n).map(v=>v.sales))}<span class="spBizTrendF"><b>${money(x.sales)}</b>${spPill(x.sales,p.sales)}</span></button>`).join('')}</div>`
 const trendCard2=`<article class="card"><div class="between"><h3><i class="spAdH">${icon('TrendingUp',15)}</i>各店成交额走势 <small>每店一张迷你折线（近 ${n} 天）· 点卡片只看该店 · 多店并排对比点矩阵的「分析 →」</small></h3><small>${shops.length} 家店铺</small></div>${trendGrid}</article>`
 // —— 站点经营摘要 + 经营漏斗 ——
 const mkts=[...new Set(shops.map(s=>s.market))].map(m=>{const ss=shops.filter(s=>s.market===m),r=report(ss);return {m,ss,now:r.now,prev:r.prev}}).sort((x,y)=>y.now.sales-x.now.sales)
 const maxM=Math.max(...mkts.map(x=>x.now.sales),1)
 const mktCard=`<article class="card"><div class="between"><h3><i class="spAdH">${icon('Earth',15)}</i>站点经营摘要 <small>${mkts.length} 个站点市场 · 点站点名只看该市场</small></h3><small>按成交额排序</small></div>
 <div class="wrap"><table class="spBizTbl spMktTbl"><thead><tr><th>站点</th><th>成交额</th><th class="num">订单</th><th class="num">客单价</th><th class="num">广告费率</th><th class="num">退款率</th><th class="num">利润率</th></tr></thead>
 <tbody>${mkts.map(x=>`<tr class="${state.market===x.m?'chosen':''}"><td><button class="spShopLink" data-op="spMarket" data-value="${esc(x.m)}" title="只看${esc(x.m)}"><i class="spFlag">${esc(x.ss[0].code)}</i> ${esc(x.m)}</button><small>${x.ss.length} 家店 · ${new Set(x.ss.map(s=>s.owner)).size} 主体</small></td><td>${spNum(`<b>${money(x.now.sales)}</b> ${spPill(x.now.sales,x.prev.sales)}`)}${spBar(x.now.sales,maxM)}<small>占 ${pct(a.sales?x.now.sales/a.sales:0)}</small></td><td>${spNum(number(x.now.paid))}</td><td>${spNum(money(x.now.aov))}</td><td>${spNum(pct(x.now.adRate))}</td><td>${spNum(pct(x.now.refundRate))}</td><td>${spNum(pct(x.now.margin))}</td></tr>`).join('')}</tbody>
 <tfoot><tr><td>合计 · ${mkts.length} 个市场</td><td>${spNum(`<b>${money(a.sales)}</b>`)}${spBar(1,1)}</td><td>${spNum(number(a.paid))}</td><td>${spNum(money(a.aov))}</td><td>${spNum(pct(a.adRate))}</td><td>${spNum(pct(a.refundRate))}</td><td>${spNum(pct(a.margin))}</td></tr></tfoot></table></div></article>`
 const imp=pSum(a.cimp||[]),clicks=pSum(a.cclicks||[])
 const fnCard=`<article class="card"><div class="between"><h3><i class="spAdH">${icon('Filter',15)}</i>经营漏斗 <small>近 ${n} 天 · 曝光 → 点击 → 访客 → 加购 → 支付</small></h3>${link('经营概览/流量分析','流量分析 →')}</div>
 ${funnelHTML([['曝光',imp],['点击',clicks],['访客',a.visits],['加购',a.carts],['支付订单',a.paid]])}
 <div class="spBizFnFoot"><span>CTR <b>${pct(pctOr(clicks,imp))}</b></span><span>点击→访客 <b>${pct(pctOr(a.visits,clicks))}</b></span><span>访客→支付 <b>${pct(a.cvr)}</b></span><span>客单价 <b>${money(a.aov)}</b></span></div>
 <p class="hintTxt">曝光 / 点击与访客分摊为演示模拟数据（官方 Open API 暂无流量数据源）；Σ商品 = Σ渠道 = 店铺合计。</p></article>`
 // —— 费用构成 + 每日订单与退款 ——
 const costAll=[['采购成本',a.goods],['物流费',a.shipping],['平台佣金',a.commission],['交易手续费',a.txnFee],['服务费',a.serviceFee],['广告费',a.ads],['退款扣减',a.refundCost]]
 const costTotal=sum(costAll.map(x=>x[1]))
 const costCard=`<article class="card op"><div class="between"><h3><i class="spAdH">${icon('CircleDollarSign',15)}</i>费用构成 <small>占成交额比例 · 正向计算</small></h3>${link('财务管理/利润分析','查看利润分析 →')}</div>
 <div class="spDonutWrap">${adDonut(costAll.map(([name,value],i)=>({name,value,color:AD_COLORS[i%AD_COLORS.length]})),money(costTotal),`占成交额 ${pct(pctOr(costTotal,a.sales))}`)}</div>
 <p class="hintTxt">成交额 ${money(a.sales)} − 以上各项费用合计 ${money(costTotal)}＝ 预估利润 <b>${money(a.profit)}</b>（利润率 ${pct(a.margin)}）</p></article>`
 const orderChart=adChart({w:560,height:250,aria:'每日支付订单与退款订单',gid:'do',yFmt:number,y2Fmt:number,labels,series:[
  {name:'支付订单',values:dNow.map(d=>d.paid),type:'bar',color:SP_BAR,fmt:number},
  {name:'退款订单',values:dNow.map(d=>d.refunds),type:'line',axis:'right',color:'#d54b59',fmt:number}
 ]})
 const orderCard=`<article class="card"><div class="between"><h3><i class="spAdH">${icon('ShoppingCart',15)}</i>每日支付订单与退款 <small>近 ${n} 天 · 柱 = 支付订单，线 = 退款订单（右轴）</small></h3>${link('订单管理/订单总览','订单总览 →')}</div>${orderChart}</article>`
 // —— 商品成交额排行 + 值得关注 ——
 const prodAll=prodRows(a,b).filter(r=>r.sales>0).sort((x,y)=>y.sales-x.sales)
 const prodBars=adHBar(prodAll.slice(0,8).map((r,i)=>({label:esc(r.p.name),value:r.sales,color:AD_COLORS[i%AD_COLORS.length],plain:`${r.p.name} · 成交额 ${money(r.sales)} · 占比 ${pct(r.share)} · 较上期 ${signed(change(r.sales,r.psales))}`})),money,8)
 const alerts=[]
 if(shopIss.length)alerts.push(['bad','TriangleAlert',`店铺指标异常 ${shopIss.length} 项`,`高优先级 ${shopIss.filter(t=>t.priority==='高').length} 项 · 点击查看诊断规则命中明细`,'经营中心/经营诊断','去诊断'])
 if(prodIss.length)alerts.push(['warn','ShoppingBag',`商品卡诊断 ${prodIss.length} 项`,'点击率低 / 转化偏低 / 曝光不足 · 到商品分析定位到具体商品','经营概览/商品分析','看商品'])
 if(todo.pending)alerts.push(['warn','PackageCheck',`待发货订单 ${todo.pending} 单`,'已支付待安排出货 · 点击到订单中心批量发货','订单管理/批量发货','去发货'])
 if(todo.after)alerts.push(['warn','Wallet',`售后待处理 ${todo.after} 单`,'退款 / 退货待处理 · 点击到售后管理','订单管理/售后管理','去处理'])
 if(todo.drafts)alerts.push(['info','Inbox',`待完善草稿 ${todo.drafts} 份`,'采集箱尚未发布的草稿 · 点击到采集箱','商品管理/采集箱','去完善'])
 if(todo.auth)alerts.push(['info','TriangleAlert',`授权待处理 ${todo.auth} 家`,'待授权店铺不进入统计范围 · 点击到平台店铺','公共/平台店铺','去授权'])
 const shownAlerts=alerts.slice(0,6)
 const passed=[
  [per.every(o=>change(o.x.sales,o.p.sales)>=-.1),'成交额环比','全部 '+shops.length+' 家店铺成交额环比 ≥ −10%'],
  [per.every(o=>o.x.adRate<=.13),'广告费率','全部店铺广告费率 ≤ 13%'],
  [per.every(o=>o.x.margin>=.16),'利润率','全部店铺预估利润率 ≥ 16%'],
  [per.every(o=>o.x.refundRate<=.08),'退款率','全部店铺退款率 ≤ 8%'],
  [per.every(o=>o.x.cvr>=.03),'支付转化率','全部店铺支付转化率 ≥ 3%']
 ].filter(x=>x[0]).slice(0,Math.max(0,4-shownAlerts.length))
 const alertCard=`<article class="card"><div class="between"><h3><i class="spAdH">${icon('TriangleAlert',15)}</i>值得关注 <small>按诊断规则与待办实时生成 · 点击直达处理页面</small></h3><small>${shownAlerts.length} 项待处理 · ${passed.length} 项检查通过</small></div>
 <div class="spBizAlerts">${shownAlerts.map(([sev,ic,t,d,go,act])=>`<div class="spBizAlert ${sev}"><i class="spBizAlertIco">${icon(ic,15)}</i><div><b>${t}</b><small>${d}</small></div><button class="spBizAlertOp" data-go="${go}">${act} →</button></div>`).join('')}
 ${passed.map(([,t,d])=>`<div class="spBizAlert ok"><i class="spBizAlertIco">${icon('CircleCheck',15)}</i><div><b>${t}</b><small>${d}</small></div></div>`).join('')}
 ${!shownAlerts.length&&!passed.length?'<p class="muted">当前没有需要关注的异常。</p>':''}</div></article>`
 // —— 店铺成交额 / 利润率排行 ——
 const shopBars=adHBar(per.map(({s,x,p},i)=>({label:esc(s.name),value:x.sales,color:AD_COLORS[i%AD_COLORS.length],plain:`${s.market} ${s.name} · 成交额 ${money(x.sales)} · 较上期 ${signed(change(x.sales,p.sales))} · 支付订单 ${number(x.paid)}`})),money,6)
 const profitBars=adHBar(per.slice().sort((m,q)=>q.x.margin-m.x.margin).map(({s,x,p},i)=>({label:esc(s.name),value:x.margin,color:AD_COLORS[i%AD_COLORS.length],plain:`${s.market} ${s.name} · 利润率 ${pct(x.margin)} · 预估利润 ${money(x.profit)} · 成交额 ${money(x.sales)} · 较上期 ${signed(change(x.margin,p.margin))}`})),pct,6)
 // —— 商品表现（按选中 KPI 排序） ——
 const prodSort={sales:r=>r.sales,paid:r=>r.units,aov:r=>r.aov,cvr:r=>r.cvr,clicks:r=>r.clicks,impressions:r=>r.imp,ctr:r=>r.ctr,visits:r=>r.pv,adSales:r=>r.sales,roas:r=>r.sales,acos:r=>r.sales,ads:r=>r.sales,profit:r=>r.sales,margin:r=>r.cvr,net:r=>r.sales,fees:r=>r.sales,refundCost:r=>r.sales,refundRate:r=>r.sales,cancelRate:r=>r.sales}[selected.key]||(r=>r.sales)
 const prodTop=prodRows(a,b).filter(r=>r.imp>0||r.sales>0).sort((x,y)=>prodSort(y)-prodSort(x)).slice(0,6)
 const prodCard=`<article class="card"><div class="between"><h3><i class="spAdH">${icon('ShoppingBag',15)}</i>商品表现 <small>按${selected.label}排序 · TOP ${prodTop.length}</small></h3>${link('经营概览/商品分析','查看商品分析 ↗')}</div>
 <div class="wrap"><table class="spBizTbl"><thead><tr><th>商品</th><th class="num">曝光</th><th class="num">点击</th><th class="num">CTR</th><th class="num">访客</th><th class="num">支付订单</th><th class="num">转化率</th><th class="num">成交额</th><th class="num">较上期</th><th>操作</th></tr></thead><tbody>${prodTop.map(r=>`<tr><td><b>${esc(r.p.name)}</b><small>${esc(r.p.category)}</small></td><td>${spNum(fmtN(r.imp))}</td><td>${spNum(fmtN(r.clicks))}</td><td>${spNum(pct(r.ctr))}</td><td>${spNum(fmtN(r.pv))}</td><td>${spNum(fmtN(r.units))}</td><td>${spNum(pct(r.cvr))}</td><td>${spNum(money(r.sales))}</td><td>${spNum(growth(r.sales,r.psales))}</td><td>${opButton('prodDrill',r.i,'分析 →')}</td></tr>`).join('')}</tbody></table></div>
 <p class="hintTxt">曝光 / 点击为演示模拟数据；点「分析 →」看该商品的转化漏斗、诊断建议，并直达在线商品、广告投放或平台活动。</p></article>`
 return `<div class="spBiz">${head}${strip}${signal}${kpi}${trendCard}${matCard}${trendCard2}
 <div class="spBizRow spBizRow--geo"><div class="spBizCol">${mktCard}</div><div class="spBizCol">${fnCard}</div></div>
 <div class="spBizRow"><div class="spBizCol">${costCard}</div><div class="spBizCol">${orderCard}</div></div>
 <div class="spBizRow"><div class="spBizCol"><article class="card"><div class="between"><h3><i class="spAdH">${icon('ShoppingBag',15)}</i>商品成交额排行 <small>TOP ${Math.min(8,prodAll.length)} · 近 ${n} 天 · 悬停看占比与环比</small></h3>${link('经营概览/商品分析','商品分析 →')}</div>${prodBars}</article></div><div class="spBizCol">${alertCard}</div></div>
 <div class="spBizRow"><div class="spBizCol"><article class="card"><div class="between"><h3><i class="spAdH">${icon('Store',15)}</i>店铺成交额排行 <small>${shops.length} 家店铺 · 近 ${n} 天</small></h3>${link('经营中心/店铺对比','对比店铺 →')}</div>${shopBars}</article></div><div class="spBizCol"><article class="card"><div class="between"><h3><i class="spAdH">${icon('TrendingUp',15)}</i>店铺利润率排行 <small>预估利润 ÷ 成交额 · 近 ${n} 天</small></h3>${link('财务管理/利润分析','利润分析 →')}</div>${profitBars}</article></div></div>
 ${prodCard}</div>`
}