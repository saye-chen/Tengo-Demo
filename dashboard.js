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
  ['net','结算收入','money','Wallet'],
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
 const max=Math.ceil(Math.max(...values,...previous)*1.07/400)*400
 const x=i=>110+i*645/(values.length-1), y=v=>208-190*v/max
 const path=data=>data.map((v,i)=>{
   if(!i)return 'M110 '+y(v)
   const mid=(x(i-1)+x(i))/2
   return 'C'+mid+' '+y(data[i-1])+' '+mid+' '+y(v)+' '+x(i)+' '+y(v)
 }).join(' ')
 return `<svg class="plot" viewBox="0 0 780 241" aria-label="按日趋势">
 <defs><linearGradient id="fade" x2="0" y2="1"><stop stop-color="#6654ee" stop-opacity=".21"/><stop offset="1" stop-color="#6654ee" stop-opacity="0"/></linearGradient></defs>
 ${[0,1,2,3,4].map(i=>`<path d="M110 ${y(i*max/4)}H755" stroke="#e9ebf3" stroke-dasharray="4 4"/><text x="98" text-anchor="end" y="${y(i*max/4)+4}">${number(i*max/4)}</text>`).join('')}
 <path d="${path(previous)}" fill="none" stroke="#b4bcd1" stroke-width="2" stroke-dasharray="5 5"/>
 <path d="${path(values)}V208H110Z" fill="url(#fade)"/>
 <path d="${path(values)}" stroke-width="3" fill="none" stroke="#6454ea"/>
 ${values.map((v,i)=>`
 ${i%Math.ceil(values.length/8)===0||i===values.length-1?`<text x="${x(i)}" y="233" text-anchor="middle">${day(i-values.length+1)}</text>`:''}
 <g class="dot"><circle cx="${x(i)}" cy="${y(v)}" r="4" stroke="white" stroke-width="2" fill="#6454ea"/>
 <rect fill="transparent" x="${x(i)-322.5/(values.length-1)}" width="${645/(values.length-1)}" height="210"><title>${day(i-values.length+1)} 本期 ${fmt(v)} · 上期 ${fmt(previous[i])}</title></rect></g>`).join('')}</svg>`
}
function dashboard(name){
 const n=state.days,shops=scoped(),{now:a,prev:b,daily}=report(shops)
 const mom=k=>b[k]?a[k]/b[k]-1:0
 let badge=0
 const groups=kpiGroups.map(([groupTitle,items])=>`<div class="group-head"><h3>${groupTitle}</h3></div><div class="kpis">${items.map(([key,label,type,ic])=>{
  const snap=key==='pendingOrders',value=snap?pending().length:a[key],change=snap?null:mom(key)
  const body=`<div class="between"><span>${label}</span><i class="badge c${badge++%4}">${icon(ic)}</i></div>
   <strong>${amount(value,type)}</strong>
   <small>${snap?'当前快照 · 与订单中心同源':`较上期　<em class="${change<0?'negative':''}">${change<0?'↓':'↑'} ${Math.abs(change*100).toFixed(1)}%</em>`}</small>`
  return snap?`<div class="kpi card">${body}</div>`:`<button class="kpi card ${state.metric===key?'chosen':''}" data-metric="${key}">${body}</button>`
 }).join('')}</div>`).join('')
 const selected=kpiMeta[state.metric]||kpiMeta.sales
 const line=daily.map(d=>d[selected.key]),fmt=v=>amount(v,selected.type)
 const tasks=[
  ['ListChecks','诊断跟进中',jobs().filter(t=>!t.done).length,'经营中心/待办中心'],
  ['Inbox','待完善草稿',drafts().filter(d=>draftState(d)!=='已发布').length,'商品管理/采集箱'],
  ['PackageCheck','待发货订单',pending().length,'订单管理/批量发货'],
  ['Wallet','售后待处理',orders.filter(o=>o.after&&shops.includes(o.shop)).length,'订单管理/售后管理'],
  ['TriangleAlert','授权待处理',shops.filter(s=>db.disabled.includes(s.i)).length,'公共/平台店铺']
 ]
 const costItems=[['采购成本',a.goods],['物流费',a.shipping],['平台佣金',a.commission],['交易手续费',a.txnFee],['服务费',a.serviceFee],['广告费',a.ads]]
 const rows=shops.map(s=>{const {now:x,prev:p}=report([s]);return {s,x,p}}).sort((m,q)=>(q.x[selected.key]??0)-(m.x[selected.key]??0))
 return title(name,`${day(1-n)} – ${day(0)} · ${shops.length} 家店铺 · ${state.currency} 汇总 · 费用按站点费率正向计算`,'<div class="segment">'+[7,14,30].map(i=>`<button data-days="${i}" class="${n===i?'active':''}">近 ${i} 天</button>`).join('')+'</div>')+
 `<div class="filters">${btn("创建经营巡检任务","task","每日经营巡检")}${details.map(t=>link("经营中心/"+t,t)).join("")}</div>`+
 groups+overviewInsight(shops)+
 `<div class="panels"><article class="card"><div class="between"><h3>${selected.label}趋势</h3><small><b class="point"></b>本期　 <b class="point pale"></b>上期</small></div>${trend(line.slice(n),line.slice(0,n),fmt)}</article>
 <article class="card"><div class="between"><h3>待办事项</h3>${link('经营中心/待办中心','查看全部 ↗')}</div>
 ${tasks.map(([ic,label,v,id],i)=>`<button class="task" data-go="${id}"><i class="badge c${i}">${icon(ic)}</i>${label}<b>${v}</b>${icon('ChevronRight',15)}</button>`).join('')}
 <button class="quick" data-go="公共/产品采集">${icon('Layers')} 从公共采集箱认领 ${icon('ArrowRight',16)}</button></article></div>
 <article class="card op"><div class="between"><h3>费用构成 <small>占成交额比例 · 正向计算</small></h3>${link('财务管理/利润分析','查看利润分析 →')}</div>
 <div class="stats">${costItems.map(([label,v])=>`<div class="stat"><small>${label}</small><strong>${money(v)}</strong><small>占成交额 ${pct(v/a.sales)}</small></div>`).join('')}</div></article>
 <article class="card"><div class="between"><h3>店铺表现 <small>按${selected.label}排序</small></h3>${link('经营中心/店铺对比','对比店铺 ↗')}</div>
 ${table(['店铺','站点','状态','成交额','支付订单','客单价','转化率','退款率','广告费率','ROAS','利润率','成交额环比','操作'],rows.map(({s,x,p})=>[
  storeLabel(s),s.market,status(db.disabled.includes(s.i)?'待授权':'正常',db.disabled.includes(s.i)),money(x.sales),number(x.paid),money(x.aov),pct(x.cvr),pct(x.refundRate),pct(x.adRate),x.roas.toFixed(2),pct(x.margin),growth(x.sales,p.sales),opButton('shopDrill',s.i,'分析 →')
 ]))}</article>`
}