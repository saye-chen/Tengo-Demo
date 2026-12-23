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
function dashboard(name){
 const n=state.days,shops=scoped(),{now:a,prev:b,daily}=report(shops)
 const mom=k=>b[k]?a[k]/b[k]-1:0
 // KPI 分组块：第一组「成交与订单」主块全宽、大号与主题紫强调；其余三组为辅块，2×2 紧凑排布
 const cell=([key,label,type])=>{
  const snap=key==='pendingOrders',value=snap?pending().length:a[key],change=snap?null:mom(key)
  const inner=`<span class="kpiLb">${label}</span><strong>${amount(value,type)}</strong><small>${snap?'当前快照 · 与订单中心同源':`较上期 <em class="${change<0?'negative':''}">${change<0?'↓':'↑'} ${Math.abs(change*100).toFixed(1)}%</em>`}</small>`
  const cls=`kpiCell${state.metric===key?' chosen':''}`
  return snap?`<div class="${cls}" title="${label} · 当前快照，与订单中心同源，不参与环比">${inner}</div>`:`<button class="${cls}" data-metric="${key}" title="${label} · 近 ${n} 天 vs 前 ${n} 天 · 点击切换下方趋势大图">${inner}</button>`
 }
 const [heroGroup,...subGroups]=kpiGroups
 const subNotes=[`广告费占成交 ${pct(a.sales?a.ads/a.sales:0)}`,`退款率 ${pct(a.refundRate)}`,`预估利润率 ${pct(a.margin)}`]
 const groups=`<div class="kpiHero"><article class="card kpiBlock hero"><div class="kpiBh"><h3>${heroGroup[0]}</h3><small>点击指标切换下方趋势大图</small></div><div class="kpiCells">${heroGroup[1].map(cell).join('')}</div></article></div>
 <div class="kpiTri">${subGroups.map(([t,items],gi)=>`<article class="card kpiBlock sub"><div class="kpiBh"><h3><i class="kpiDot g${gi}"></i>${t}</h3><small>${subNotes[gi]||''}</small></div><div class="kpiCells two">${items.map(cell).join('')}</div></article>`).join('')}</div>`
 const selected=kpiMeta[state.metric]||kpiMeta.sales
 // 待发货订单是当前快照、没有日序列，图表改看成交总额
 const sKey=selected.key==='pendingOrders'?'sales':selected.key
 const sMeta=kpiMeta[sKey]
 const line=daily.map(d=>d[sKey]),fmt=v=>amount(v,sMeta.type)
 const tasks=[
  ['ListChecks','诊断跟进中',jobs().filter(t=>!t.done).length,'经营中心/待办中心'],
  ['Inbox','待完善草稿',drafts().filter(d=>draftState(d)!=='已发布').length,'商品管理/采集箱'],
  ['PackageCheck','待发货订单',pending().length,'订单管理/批量发货'],
  ['Wallet','售后待处理',orders.filter(o=>ordCase(o)==='待处理'&&shops.includes(o.shop)).length,'订单管理/售后管理'],
  ['TriangleAlert','授权待处理',stores.filter(s=>db.disabled.includes(s.i)).length,'公共/平台店铺']
 ]
 // 商品表现 TOP：与商品分析同一份商品级漏斗（曝光/点击/访客/支付），按当前选中的 KPI 排序
 const prodSort={sales:r=>r.sales,paid:r=>r.units,aov:r=>r.aov,cvr:r=>r.cvr,clicks:r=>r.clicks,impressions:r=>r.imp,ctr:r=>r.ctr,visits:r=>r.pv}[selected.key]||(r=>r.sales)
 const prodTop=prodRows(a,b).filter(r=>r.imp>0||r.sales>0).sort((x,y)=>prodSort(y)-prodSort(x)).slice(0,6)
 const prodCard=`<article class="card"><div class="between"><h3>商品表现 <small>按${selected.label}排序 · TOP ${prodTop.length}</small></h3>${link('经营概览/商品分析','查看商品分析 ↗')}</div>
 ${table(['商品','曝光','点击','CTR','访客','支付订单','转化率','成交额','较上期','操作'],prodTop.map(r=>[
  `<b>${esc(r.p.name)}</b><br><small>${esc(r.p.category)}</small>`,fmtN(r.imp),fmtN(r.clicks),pct(r.ctr),fmtN(r.pv),fmtN(r.units),pct(r.cvr),money(r.sales),growth(r.sales,r.psales),opButton('prodDrill',r.i,'分析 →')]))}
 <p class="hintTxt">曝光 / 点击为演示模拟数据；点「分析 →」看该商品的转化漏斗、诊断建议，并直达在线商品、广告投放或平台活动。</p></article>`
 const todoStrip=`<article class="card todoStrip"><div class="between"><h3>今日待办 <small>异常与待处理事项 · 点击直达对应页面</small></h3>${link('经营中心/待办中心','待办中心 ↗')}</div>
 <div class="todoRow">${tasks.map(([ic,label,v,id],i)=>`<button class="task" data-go="${id}"><i class="badge c${i}">${icon(ic)}</i>${label}<b>${v}</b>${icon('ChevronRight',15)}</button>`).join('')}<button class="quick" data-go="公共/素材库">${icon('Layers')} 去素材库认领货源 ${icon('ArrowRight',16)}</button></div></article>`
 const rows=shops.map(s=>{const {now:x,prev:p}=report([s]);return {s,x,p}}).sort((m,q)=>(q.x[selected.key]??0)-(m.x[selected.key]??0))
 // —— 图表区：数型结合（复用广告模块的 SVG 图表组件：双轴柱线图 / 环形图 / 排行条形图，悬停看每日明细） ——
 const dNow=daily.slice(-n),dPrev=daily.slice(0,n),labels=dNow.map((d,i)=>day(1-n+i))
 // 1) 全宽大图：跟随上方选中的 KPI。默认（成交总额）= 成交额柱 + 上期虚线 + 支付订单线（右轴）；其他 KPI = 本期柱 + 上期虚线
 const dual=sKey==='sales'
 const combo=typeof adChart==='function'?adChart({w:1080,height:330,aria:`${sMeta.label}趋势 · 近 ${n} 天`,gid:'dc',yFmt:fmt,y2Fmt:number,labels,series:[
  {name:`本期${sMeta.label}`,values:dNow.map(d=>d[sKey]),type:'bar',color:'#c7c1fb',fmt},
  {name:`上期${sMeta.label}`,values:dPrev.map(d=>d[sKey]),type:'line',color:'#b4bcd1',dash:true,fmt},
  ...(dual?[{name:'支付订单',values:dNow.map(d=>d.paid),type:'line',axis:'right',color:'#6454ea',area:true,fmt:number}]:[])
 ]}):trend(dNow.map(d=>d[sKey]),dPrev.map(d=>d[sKey]),fmt)
 // 1b) 店铺利润率排行
 const profitBars=typeof adHBar==='function'?adHBar(rows.slice().sort((m,q)=>q.x.margin-m.x.margin).map(({s,x,p},i)=>({label:esc(s.name),value:x.margin,color:AD_COLORS[i%AD_COLORS.length],plain:`${s.market} ${s.name} · 利润率 ${pct(x.margin)} · 预估利润 ${money(x.profit)} · 成交额 ${money(x.sales)} · 较上期 ${signed(change(x.margin,p.margin))}`})),pct,6):''
 // 2) 费用构成环形图（含退款扣减）
 const costAll=[['采购成本',a.goods],['物流费',a.shipping],['平台佣金',a.commission],['交易手续费',a.txnFee],['服务费',a.serviceFee],['广告费',a.ads],['退款扣减',a.refundCost]]
 const costTotal=sum(costAll.map(x=>x[1]))
 const costDonut=typeof adDonut==='function'?adDonut(costAll.map(([name,value],i)=>({name,value,color:AD_COLORS[i%AD_COLORS.length]})),money(costTotal),`占成交额 ${pct(costTotal/a.sales)}`):''
 // 3) 每日支付订单与退款订单
 const orderChart=typeof adChart==='function'?adChart({w:560,height:250,aria:'每日支付订单与退款订单',gid:'do',yFmt:number,y2Fmt:number,labels,series:[
  {name:'支付订单',values:dNow.map(d=>d.paid),type:'bar',color:'#c7c1fb',fmt:number},
  {name:'退款订单',values:dNow.map(d=>d.refunds),type:'line',axis:'right',color:'#d54b59',fmt:number}
 ]}):''
 // 4) 商品成交额排行 & 店铺成交额排行
 const prodAll=prodRows(a,b).filter(r=>r.sales>0)
 const prodBars=typeof adHBar==='function'?adHBar(prodAll.slice().sort((x,y)=>y.sales-x.sales).slice(0,8).map((r,i)=>({label:esc(r.p.name),value:r.sales,color:AD_COLORS[i%AD_COLORS.length],plain:`${r.p.name} · 占比 ${pct(r.share)} · 较上期 ${signed(change(r.sales,r.psales))}`})),money,8):''
 const shopBars=typeof adHBar==='function'?adHBar(rows.slice().sort((m,q)=>q.x.sales-m.x.sales).map(({s,x,p},i)=>({label:esc(s.name),value:x.sales,color:AD_COLORS[i%AD_COLORS.length],plain:`${s.market} ${s.name} · 成交额 ${money(x.sales)} · 较上期 ${signed(change(x.sales,p.sales))} · 支付订单 ${number(x.paid)}`})),money,6):''
 return title(name,`${day(1-n)} – ${day(0)} · ${shops.length} 家店铺 · ${state.currency} 汇总 · 费用按站点费率正向计算`,'<div class="segment">'+[7,14,30].map(i=>`<button data-days="${i}" class="${n===i?'active':''}">近 ${i} 天</button>`).join('')+'</div>')+
 `<div class="filters">${btn("创建经营巡检任务","task","每日经营巡检")}${details.map(t=>link("经营中心/"+t,t)).join("")}</div>`+
 groups+todoStrip+overviewInsight(shops)+
 `<article class="card"><div class="between"><h3>${sMeta.label}趋势 <small>近 ${n} 天 · 柱 = 当日${sMeta.label}，虚线 = 上期${sMeta.label}${dual?'，实线 = 支付订单（右轴）':''} · 点上方 KPI 卡片切换指标 · 悬停看每日明细${selected.key!==sKey?' · 待发货订单为当前快照，无日序列，这里展示成交总额':''}</small></h3><small>本期 ${fmt(a[sKey])}　·　上期 ${fmt(b[sKey])}　·　环比 ${growth(a[sKey],b[sKey])}</small></div>${combo}</article>`+
 `<article class="card"><div class="between"><h3>每日支付订单与退款 <small>近 ${n} 天 · 柱 = 支付订单，线 = 退款订单（右轴）</small></h3>${link('订单管理/订单总览','订单总览 →')}</div>${orderChart}</article>
 <div class="panels duo">
 <article class="card op"><div class="between"><h3>费用构成 <small>占成交额比例 · 正向计算</small></h3>${link('财务管理/利润分析','查看利润分析 →')}</div>
 ${costDonut}
 <p class="hintTxt">成交额 ${money(a.sales)} − 以上各项费用合计 ${money(costTotal)}＝ 预估利润 <b>${money(a.profit)}</b>（利润率 ${pct(a.margin)}）${link('财务概览','财务概览 →')}</p></article>
 <article class="card"><div class="between"><h3>商品成交额排行 <small>TOP ${prodBars?Math.min(8,prodAll.length):0} · 近 ${n} 天 · 悬停看占比与环比</small></h3>${link('经营概览/商品分析','商品分析 →')}</div>${prodBars}</article>
 </div>
 <div class="panels duo">
 <article class="card"><div class="between"><h3>店铺成交额排行 <small>${shops.length} 家店铺 · 近 ${n} 天</small></h3>${link('经营中心/店铺对比','对比店铺 →')}</div>${shopBars}</article>
 <article class="card"><div class="between"><h3>店铺利润率排行 <small>预估利润 ÷ 成交额 · 近 ${n} 天</small></h3>${link('财务管理/利润分析','利润分析 →')}</div>${profitBars}</article>
 </div>
 ${prodCard}
 <article class="card"><div class="between"><h3>店铺表现 <small>按${selected.label}排序</small></h3>${link('经营中心/店铺对比','对比店铺 ↗')}</div>
 ${table(['店铺','站点','状态','成交额','支付订单','客单价','转化率','退款率','广告费率','ROAS','利润率','成交额环比','操作'],rows.map(({s,x,p})=>[
  storeLabel(s),s.market,status(db.disabled.includes(s.i)?'待授权':'正常',db.disabled.includes(s.i)),money(x.sales),number(x.paid),money(x.aov),pct(x.cvr),pct(x.refundRate),pct(x.adRate),x.ads?x.roas.toFixed(2):'—',pct(x.margin),growth(x.sales,p.sales),opButton('shopDrill',s.i,'分析 →')
 ]))}</article>`
}