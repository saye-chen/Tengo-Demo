// Shopee · 经营概览 · 商品分析 / 流量分析 / 营销分析（BI 版）
// 结构对齐 Ozon 的 商品分析 / 流量分析 / 营销分析（洞察条 → KPI 卡 → 图形分布 → 诊断 → 明细）；
// 视觉沿用 Shopee 紫色主题，公共组件 sp* 在 dashboard.js。指标全部来自 report() / prodRows() / prodIssues() / adAgg() / mkt*() 同源口径。
const SP_PROD_PAGE=10

function spAnalyHead(name,desc){
 return title(name,period()+(desc?' · '+desc:''),opButton('info','','指标口径'))
}

// ============================== 商品分析 ==============================
function spProductAnalysis(){
 const n=state.days,shops=scoped()
 if(!shops.length)return spNoScope('商品分析')
 const {now:a,prev:b}=report(shops)
 const rows=prodRows(a,b)
 const active=rows.filter(r=>r.imp>0||r.sales>0)
 const selling=active.filter(r=>r.sales>0)
 const totalSales=sum(rows.map(r=>r.sales))||1
 const bySales=selling.slice().sort((x,y)=>y.sales-x.sales)
 const top10=bySales.slice(0,10),top10Gmv=sum(top10.map(r=>r.sales)),top3Gmv=sum(bySales.slice(0,3).map(r=>r.sales))
 const top10Share=top10Gmv/totalSales,top3Share=top3Gmv/totalSales
 const lowCtr=active.filter(r=>PROD_RULES[0].test(r)).sort((x,y)=>y.imp-x.imp)
 const lowCvr=active.filter(r=>PROD_RULES[1].test(r)).sort((x,y)=>y.pv-x.pv)
 const expLow=active.filter(r=>PROD_RULES[2].test(r)).sort((x,y)=>y.sales-x.sales)
 const okRows=active.filter(r=>!prodIssues(r).length)
 // 类目聚合（成交额 / 环比）
 const catAgg={}
 active.forEach(r=>{const c=r.p.category,o=catAgg[c]=catAgg[c]||{name:c,cur:0,prev:0};o.cur+=r.sales;o.prev+=r.psales})
 const catArr=Object.values(catAgg).filter(c=>c.cur>0).sort((x,y)=>y.cur-x.cur)
 const catNames=catArr.map(c=>c.name)
 const topCat=catArr[0]||{name:'—',cur:0,prev:0}
 const signal=spInsight([
  `近 ${n} 天成交额 <b>${money(a.sales)}</b> ${spPill(a.sales,b.sales)}，有成交商品 <b>${selling.length}</b> 个（有曝光 ${active.length} 个，动销率 ${pct(pctOr(selling.length,active.length))}）`,
  `成交额 TOP3 占 <b>${pct(top3Share)}</b>、TOP10 占 <b>${pct(top10Share)}</b>，头部依赖${top10Share>.7?'偏高':'适中'}；最大类目 <b>${esc(topCat.name)}</b> 占 ${pct(pctOr(topCat.cur,totalSales))}（环比 ${spPill(topCat.cur,topCat.prev)}）`,
  `待优化：点击率低 <b>${lowCtr.length}</b> 个、转化偏低 <b>${lowCvr.length}</b> 个、曝光不足 <b>${expLow.length}</b> 个`
 ], link('经营概览/流量分析','流量分析 →')+link('商品管理/在线商品','在线商品 →'))
 const kpi=`<div class="spBizKpis">${[
  {ico:'ShoppingBag',color:'#6454ea',label:'有成交商品',value:selling.length,sub:`有曝光 ${active.length} 个 · 动销率 ${pct(pctOr(selling.length,active.length))}`},
  {ico:'ChartNoAxesCombined',color:'#0e9384',label:'TOP10 成交额贡献',value:pct(top10Share),sub:`TOP10 合计 ${money(top10Gmv)} · TOP3 占 ${pct(top3Share)}`},
  {ico:'MousePointerClick',color:'#d9822b',label:'点击率低商品',value:lowCtr.length,sub:'曝光 ≥ 500 且 CTR < 1.5% · 待换主图 / 标题'},
  {ico:'Filter',color:'#3182d6',label:'转化偏低 / 曝光不足',value:`${lowCvr.length} / ${expLow.length}`,sub:'访客 ≥ 100 且转化 < 2.5% / 曝光占比 < 5%'}
 ].map(spStat).join('')}</div>`
 // 类目环形 + 帕累托
 const catDonut=adDonut(catArr.map((c,i)=>({name:c.name,value:c.cur,color:AD_COLORS[i%AD_COLORS.length]})),String(active.length),'有曝光商品')
 const catCols=catArr.length>4&&catArr.length%4===1?3:4
 const catCard=`<article class="card"><div class="between"><h3><i class="spAdH">${icon('LayoutGrid',15)}</i>类目成交额结构 <small>${catArr.length} 个类目 · 环形中心 = 有曝光商品数 · 悬停看占比与金额</small></h3><small>近 ${n} 天 · 折 CNY</small></div><div class="spDonutWrap" style="--sp-cols:${catCols}">${catDonut}</div></article>`
 const pTop1=bySales[0],pRest=Math.max(0,1-top10Share)
 const paretoCard=`<article class="card"><div class="between"><h3><i class="spAdH" style="--c:#0e9384">${icon('TrendingUp',15)}</i>商品成交额帕累托 <small>TOP ${top10.length} · 柱 = 成交额（左轴），线 = 累计占比（右轴）· TOP${top10.length} 累计 ${pct(top10Share)} · 悬停柱看商品名</small></h3></div>${spPareto(top10.map(r=>({name:r.p.name,value:r.sales})),money)}
 <div class="spBizFnFoot"><span>TOP1 <b>${esc(pTop1?pTop1.p.name:'—')} ${pct(top10.length?top10[0].sales/totalSales:0)}</b></span><span>TOP3 累计 <b>${pct(top3Share)}</b></span><span>TOP${top10.length} 累计 <b>${pct(top10Share)}</b></span><span>其余 ${Math.max(0,selling.length-top10.length)} 个商品 <b>${pct(pRest)}</b></span></div>
 <p class="hintTxt">累计占比 = TOP N 商品成交额之和 ÷ 全部有成交商品成交额（${money(totalSales)}）；曲线越早趋平说明成交越集中，尾部商品可考虑合并 SKU 或清仓。</p></article>`
 // 店铺 × 类目矩阵
 const per=shops.map(s=>{const r=report([s]),pr=prodRows(r.now,r.prev),by={};pr.forEach(x=>{by[x.p.category]=(by[x.p.category]||0)+x.sales});let main='—',mv=0;Object.keys(by).forEach(k=>{if(by[k]>mv){mv=by[k];main=k}});return {s,tot:r.now.sales,by,main}}).sort((x,y)=>y.tot-x.tot)
 const matRows=per.map(o=>`<tr><td><button class="spShopLink" data-op="spScopeShop" data-value="${esc(o.s.name)}" title="只看 ${esc(o.s.name)}">${esc(o.s.name)}</button><small>${esc(o.s.market)}</small></td>${catNames.map(c=>{const v=o.by[c]||0;return `<td class="num">${v?`<b>${money(v)}</b>${spBar(v,o.tot)}<small>${pct(pctOr(v,o.tot))}</small>`:'<span class="muted">—</span>'}</td>`}).join('')}<td>${esc(o.main)}</td></tr>`).join('')
 const catTot=Object.fromEntries(catArr.map(c=>[c.name,c.cur]))
 const matFoot=per.length>1?`<tfoot><tr><td>合计 · ${per.length} 家</td>${catNames.map(c=>`<td class="num"><b>${money(catTot[c]||0)}</b></td>`).join('')}<td>${esc(topCat.name)}</td></tr></tfoot>`:''
 const matCard=`<article class="card"><div class="between"><h3><i class="spAdH">${icon('Store',15)}</i>店铺 × 类目成交额矩阵 <small>${per.length} 家店铺 × ${catNames.length} 个类目 · 每格 = 该店该类目成交额与占该店比例 · 「主力类目」= 该店成交额最高的类目</small></h3><small>近 ${n} 天</small></div>
 <div class="wrap"><table class="spBizTbl"><thead><tr><th>店铺</th>${catNames.map(c=>`<th class="num">${esc(c)}</th>`).join('')}<th>主力类目</th></tr></thead><tbody>${matRows}</tbody>${matFoot}</table></div></article>`
 // 商品体检 TOP5
 const issueRows=[]
 active.forEach(r=>{const iss=prodIssues(r);if(!iss.length)return;issueRows.push({r,sev:iss.some(x=>x.id==='pcvr')?'bad':'warn',iss})})
 issueRows.sort((x,y)=>(x.sev==='bad'?0:1)-(y.sev==='bad'?0:1)||y.r.sales-x.r.sales)
 const topIssues=issueRows.slice(0,5)
 const dxRow=(o,i)=>`<div class="spBizDxRow"><em class="spBizDxNo ${o.sev}">${i+1}</em><div class="spBizDxMain"><b>${esc(o.r.p.name)}</b><small>${esc(o.r.p.category)} · ${o.iss.map(x=>x.why(o.r)).join(' / ')}</small></div>${o.iss.map(x=>`<span class="spTag ${x.id==='pcvr'?'bad':'warn'}">${x.tag}</span>`).join('')}<b class="spBizDxAmt">${money(o.r.sales)}</b>${opButton('prodDrill',o.r.i,'分析 →')}</div>`
 const dxCard=`<article class="card"><div class="between"><h3><i class="spAdH" style="--c:#d9822b">${icon('TriangleAlert',15)}</i>商品体检 TOP ${topIssues.length} <small>按严重度（转化偏低优先）与成交额排序 · 有诊断问题的商品共 ${issueRows.length} 个 · 「分析 →」看漏斗与优化落点</small></h3>${link('经营中心/经营诊断','全部诊断 →')}</div>
 ${topIssues.length?`<div class="spBizDx spBizDx--2">${topIssues.map(dxRow).join('')}</div>`:'<p class="muted">当前范围没有触发诊断规则的商品（CTR ≥ 1.5%、支付转化 ≥ 2.5%、曝光占比 ≥ 5%）。</p>'}</article>`
 // 明细表：筛选 chips + 排序 + 搜索 + 分页
 const filterOf={all:()=>true,pctr:r=>PROD_RULES[0].test(r),pcvr:r=>PROD_RULES[1].test(r),pexp:r=>PROD_RULES[2].test(r),ok:r=>!prodIssues(r).length}
 const sortOf={'成交额':r=>r.sales,'曝光':r=>r.imp,'访客':r=>r.pv,'点击率':r=>r.ctr,'转化率':r=>r.cvr,'加购':r=>r.carts}[ops.pSort]||(r=>r.sales)
 const q=(ops.biQ||'').trim().toLowerCase(),f=filterOf[ops.pFilter]||filterOf.all
 const list=active.filter(r=>f(r)&&(!q||[r.p.name,r.p.category].join(' ').toLowerCase().includes(q))).sort((x,y)=>(sortOf(y)-sortOf(x))||(y.sales-x.sales))
 const pg=spSlice(list,ops.pPage,SP_PROD_PAGE)
 const searchBox=`<input class="q spBizQ" data-spq value="${esc(ops.biQ||'')}" placeholder="搜索商品名 / 类目" aria-label="搜索商品">`
 const toolbar=`<div class="spBizBar">${spChips('pFilter',[['all','全部 '+active.length],['pctr','点击率低 '+lowCtr.length],['pcvr','转化偏低 '+lowCvr.length],['pexp','曝光不足 '+expLow.length],['ok','正常 '+okRows.length]])}<span class="spBizSort">排序 ${spChips('pSort',['成交额','曝光','访客','点击率','转化率','加购'].map(x=>[x,x]))}</span></div>`
 const trs=pg.rows.map(r=>{const iss=prodIssues(r);return `<tr><td><b>${esc(r.p.name)}</b><small>${esc(r.p.category)}</small></td><td>${spNum(fmtN(r.imp))}</td><td>${spNum(fmtN(r.clicks))}</td><td>${spNum(pct(r.ctr))}</td><td>${spNum(fmtN(r.pv))}</td><td>${spNum(fmtN(r.carts))}</td><td>${spNum(fmtN(r.units))}</td><td>${spNum(pct(r.cvr))}</td><td>${spNum(`<b>${money(r.sales)}</b><small>占比 ${pct(r.share)}</small>`)}</td><td>${spNum(growth(r.sales,r.psales))}</td><td>${iss.length?iss.map(x=>`<span class="spTag ${x.id==='pcvr'?'bad':'warn'}">${x.tag}</span>`).join(' '):'<span class="spTag ok">正常</span>'}</td><td>${opButton('prodDrill',r.i,'分析 →')}</td></tr>`}).join('')
 const tblCard=`<article class="card"><div class="between"><h3><i class="spAdH">${icon('ShoppingBag',15)}</i>商品明细 <small>${list.length} 个商品 · 曝光 → 点击 → 访客 → 加购 → 支付 · Σ商品 = 店铺合计</small></h3>${searchBox}</div>${toolbar}
 ${list.length?`<div class="wrap"><table class="spBizTbl"><thead><tr><th>商品</th><th class="num">曝光</th><th class="num">点击</th><th class="num">CTR</th><th class="num">访客</th><th class="num">加购</th><th class="num">支付订单</th><th class="num">转化率</th><th class="num">成交额</th><th class="num">环比</th><th>诊断</th><th>操作</th></tr></thead><tbody>${trs}</tbody></table></div>${spPager(pg,'pPage')}`:`<p class="muted">${q?'没有匹配「'+esc(ops.biQ)+'」的商品':'当前筛选条件下没有商品'}，可切换筛选或清空搜索。</p>`}</article>`
 return `<div class="spBiz">${spAnalyHead('商品分析','曝光 / 点击 / 访客为演示模拟数据 · 诊断阈值：CTR < 1.5% / 转化 < 2.5% / 曝光占比 < 5%')}${signal}${kpi}
 <div class="spBizRow"><div class="spBizCol">${catCard}</div><div class="spBizCol">${paretoCard}</div></div>
 ${matCard}${dxCard}${tblCard}</div>`
}

// ============================== 流量分析 ==============================
function spTrafficAnalysis(){
 const n=state.days,shops=scoped()
 if(!shops.length)return spNoScope('流量分析')
 const {now:a,prev:b,daily}=report(shops)
 const imp=pSum(a.cimp||[]),clicks=pSum(a.cclicks||[]),pimp=pSum(b.cimp||[]),pclicks=pSum(b.cclicks||[])
 const ctr=pctOr(clicks,imp),pctr=pctOr(pclicks,pimp),cvr=pctOr(a.paid,a.visits),pcvr=pctOr(b.paid,b.visits)
 const rows=prodRows(a,b),active=rows.filter(r=>r.imp>0||r.sales>0)
 const ch=CH_NAMES.map((label,j)=>({label,imp:a.cimp?.[j]||0,clicks:a.cclicks?.[j]||0,visits:a.traffic?.[j]||0,orders:a.orders?.[j]||0,pvisits:b.traffic?.[j]||0}))
 ch.forEach(c=>{c.ctr=pctOr(c.clicks,c.imp);c.share=pctOr(c.visits,a.visits);c.cvr=pctOr(c.orders,c.visits)})
 const chSorted=ch.slice().sort((x,y)=>y.visits-x.visits),bestCtr=ch.slice().sort((x,y)=>y.ctr-x.ctr)[0]
 const lowCtr=active.filter(r=>PROD_RULES[0].test(r)).sort((x,y)=>y.imp-x.imp)
 const lowCvr=active.filter(r=>PROD_RULES[1].test(r)).sort((x,y)=>y.pv-x.pv)
 const topProd=active.slice().sort((x,y)=>y.pv-x.pv).slice(0,10)
 const signal=spInsight([
  `近 ${n} 天曝光 <b>${fmtN(imp)}</b> ${spPill(imp,pimp)}、点击 ${fmtN(clicks)}（CTR ${pct(ctr)}），访客 ${fmtN(a.visits)}、加购 ${fmtN(a.carts)}、支付订单 ${fmtN(a.paid)}（支付转化率 <b>${pct(cvr)}</b>）`,
  `访客最多的渠道是 <b>${chSorted[0].label}</b>（占 ${pct(chSorted[0].share)}，CTR ${pct(chSorted[0].ctr)}）；CTR 最高 <b>${bestCtr.label}</b>（${pct(bestCtr.ctr)}）`,
  `访客 TOP1 商品 <b>${esc(topProd[0]?.p.name||'—')}</b> 占 ${pct(pctOr(topProd[0]?.pv||0,a.visits))}；高曝光低点击 ${lowCtr.length} 个、高访客低转化 ${lowCvr.length} 个`
 ], link('经营概览/商品分析','商品分析 →')+link('广告投放','广告投放 →'))
 const kpi=`<div class="spBizKpis">${[
  {ico:'TrendingUp',color:'#6454ea',label:'曝光量',value:fmtN(imp),pill:spPill(imp,pimp),sub:`点击 ${fmtN(clicks)} 次 · 演示模拟流量`},
  {ico:'MousePointerClick',color:'#3182d6',label:'点击量',value:fmtN(clicks),pill:spPill(clicks,pclicks),sub:`CTR ${pct(ctr)}（${spPill(ctr,pctr,{pp:1})}）· 点击 ÷ 曝光`},
  {ico:'Users',color:'#0e9384',label:'商品访客',value:fmtN(a.visits),pill:spPill(a.visits,b.visits),sub:`点击→访客 ${pct(pctOr(a.visits,clicks))} · 访客 ÷ 点击`},
  {ico:'ShoppingCart',color:'#d9822b',label:'支付转化率',value:pct(cvr),pill:spPill(cvr,pcvr,{pp:1}),sub:`支付订单 ${fmtN(a.paid)} 单（${spPill(a.paid,b.paid)}）`}
 ].map(spStat).join('')}</div>`
 // 趋势：曝光柱 + 点击线（右轴）
 const labels=daily.slice(-n).map((d,i)=>day(1-n+i)),dNow=daily.slice(-n)
 const trendCard=`<article class="card"><div class="between"><h3><i class="spAdH" style="--c:${SP_PURPLE}">${icon('ChartNoAxesCombined',15)}</i>曝光与点击趋势 <small>近 ${n} 天 · 柱 = 每日曝光（左轴），线 = 每日点击（右轴）· 悬停看每日明细</small></h3><small>本期曝光 ${fmtN(imp)}　·　本期点击 ${fmtN(clicks)}</small></div>
 ${adChart({w:1080,height:300,aria:`曝光与点击趋势 · 近 ${n} 天`,gid:'spt',yFmt:number,y2Fmt:number,labels,series:[
  {name:'曝光量',values:dNow.map(d=>pSum(d.cimp||[])),type:'bar',color:SP_BAR,fmt:number},
  {name:'点击量',values:dNow.map(d=>pSum(d.cclicks||[])),type:'line',axis:'right',color:SP_PURPLE,area:true,fmt:number}
 ]})}</article>`
 // 漏斗
 const fnCard=`<article class="card"><div class="between"><h3><i class="spAdH">${icon('Filter',15)}</i>曝光 → 支付 转化漏斗 <small>近 ${n} 天 · 当前范围合计</small></h3><small>Σ商品 = Σ渠道 = 店铺合计</small></div>
 ${funnelHTML([['曝光',imp],['点击',clicks],['访客',a.visits],['加购',a.carts],['支付订单',a.paid]])}
 <div class="spBizFnFoot"><span>CTR <b>${pct(ctr)}</b></span><span>点击→访客 <b>${pct(pctOr(a.visits,clicks))}</b></span><span>访客→加购 <b>${pct(pctOr(a.carts,a.visits))}</b></span><span>加购→支付 <b>${pct(pctOr(a.paid,a.carts))}</b></span></div>
 <p class="hintTxt">曝光 / 点击为演示模拟数据（官方 Open API 暂无流量数据源）；访客按日、按店累加，跨天不去重。${link('经营概览/商品分析','去商品分析看逐商品漏斗 →')}</p></article>`
 // 各店铺流量表现
 const per=shops.map(s=>{const r=report([s]),x=r.now;const i=pSum(x.cimp||[]),c=pSum(x.cclicks||[]);return {s,x,imp:i,clicks:c,ctr:pctOr(c,i)}}).sort((x,y)=>y.imp-x.imp)
 const maxImp=Math.max(...per.map(o=>o.imp),1)
 const perRows=per.map(o=>`<tr><td><button class="spShopLink" data-op="spScopeShop" data-value="${esc(o.s.name)}" title="只看 ${esc(o.s.name)}">${esc(o.s.name)}</button><small>${esc(o.s.market)}</small></td><td>${spNum(`<b>${fmtN(o.imp)}</b>`)}${spBar(o.imp,maxImp)}</td><td>${spNum(fmtN(o.clicks))}</td><td>${spNum(pct(o.ctr))}</td><td>${spNum(fmtN(o.x.visits))}</td><td>${spNum(pct(o.x.cvr))}</td><td>${spNum(money(o.x.sales))}</td></tr>`).join('')
 const perFoot=per.length>1?`<tfoot><tr><td>合计 · ${per.length} 家</td><td>${spNum(`<b>${fmtN(imp)}</b>`)}${spBar(1,1)}</td><td>${spNum(fmtN(clicks))}</td><td>${spNum(pct(ctr))}</td><td>${spNum(fmtN(a.visits))}</td><td>${spNum(pct(cvr))}</td><td>${spNum(money(a.sales))}</td></tr></tfoot>`:''
 const shopCard=`<article class="card"><div class="between"><h3><i class="spAdH">${icon('Store',15)}</i>各店铺流量表现 <small>${per.length} 家店铺 · 按曝光降序 · 点店铺名只看该店</small></h3>${link('经营中心/店铺对比','对比店铺 →')}</div>
 <div class="wrap"><table class="spBizTbl"><thead><tr><th>店铺</th><th class="num">曝光</th><th class="num">点击</th><th class="num">CTR</th><th class="num">访客</th><th class="num">支付转化率</th><th class="num">成交额</th></tr></thead><tbody>${perRows}</tbody>${perFoot}</table></div></article>`
 // 渠道结构
 const chRows=chSorted.map(c=>`<tr><td><b>${c.label}</b></td><td>${spNum(fmtN(c.imp))}</td><td>${spNum(fmtN(c.clicks))}</td><td>${spNum(pct(c.ctr))}</td><td>${spNum(fmtN(c.visits))}</td><td>${spNum(`<b>${pct(c.share)}</b>`)}${spBar(c.share,chSorted[0].share||1)}</td><td>${spNum(spPill(c.visits,c.pvisits))}</td><td>${spNum(fmtN(c.orders))}</td><td>${spNum(pct(c.cvr))}</td></tr>`).join('')
 const chFoot=`<tfoot><tr><td>合计</td><td>${spNum(fmtN(imp))}</td><td>${spNum(fmtN(clicks))}</td><td>${spNum(pct(ctr))}</td><td>${spNum(fmtN(a.visits))}</td><td>${spNum('100.0%')}</td><td>${spNum(spPill(a.visits,b.visits))}</td><td>${spNum(fmtN(a.paid))}</td><td>${spNum(pct(cvr))}</td></tr></tfoot>`
 const chOrd=[...ch].sort((x,y)=>y.orders-x.orders)[0],chBest=[...ch].filter(c=>c.visits>0).sort((x,y)=>y.cvr-x.cvr)[0],chLow=[...ch].filter(c=>c.visits>0).sort((x,y)=>x.cvr-y.cvr)[0]
 const chCard=`<article class="card"><div class="between"><h3><i class="spAdH">${icon('Layers',15)}</i>渠道流量结构 <small>单一来源归因 · 演示模拟</small></h3><small>按访客降序 · ${ch.length} 个渠道</small></div>
 <div class="wrap"><table class="spBizTbl"><thead><tr><th>渠道</th><th class="num">曝光</th><th class="num">点击</th><th class="num">CTR</th><th class="num">访客</th><th>访客占比</th><th class="num">访客环比</th><th class="num">支付订单</th><th class="num">支付转化率</th></tr></thead><tbody>${chRows}</tbody>${chFoot}</table></div>
 <div class="spBizFnFoot spChannelFoot"><span>访客最多 <b>${esc(chSorted[0].label)} ${pct(chSorted[0].share)}</b></span><span>转化最高 <b>${esc(chBest.label)} ${pct(chBest.cvr)}</b></span><span>转化最低 <b>${esc(chLow.label)} ${pct(chLow.cvr)}</b></span><span>订单最多 <b>${esc(chOrd.label)} ${fmtN(chOrd.orders)} 单</b></span></div>
 <p class="hintTxt">渠道为演示模拟数据（官方 Open API 暂无流量来源）；同一访客只归入一个主要渠道，各渠道访客之和 = 店铺访客；支付转化率 = 渠道支付订单 ÷ 渠道访客。</p></article>`
 // 商品流量 TOP10
 const topCard=`<article class="card"><div class="between"><h3><i class="spAdH" style="--c:#0e9384">${icon('ShoppingBag',15)}</i>商品流量 TOP ${topProd.length} <small>按访客排序 · 条长 = 访客数 · 悬停看 CTR / 支付转化 / 成交额</small></h3>${link('经营概览/商品分析','查看全部商品 →')}</div>
 ${adHBar(topProd.map(r=>({label:esc(r.p.name),value:r.pv,plain:`${r.p.name} · 访客 ${fmtN(r.pv)}（占 ${pct(pctOr(r.pv,a.visits))}）· CTR ${pct(r.ctr)} · 支付转化 ${pct(r.cvr)} · 成交额 ${money(r.sales)}`})),v=>fmtN(v),10)}</article>`
 // 流量诊断
 const dx=(o,sev,i)=>`<div class="spBizDxRow"><em class="spBizDxNo ${sev}">${i+1}</em><div class="spBizDxMain"><b>${esc(o.p.name)}</b><small>${esc(o.p.category)} · ${sev==='bad'?`支付转化 ${pct(o.cvr)}（访客 ${fmtN(o.pv)}）&lt; 2.5%`:`CTR ${pct(o.ctr)}（曝光 ${fmtN(o.imp)}）&lt; 1.5%`}</small></div><span class="spTag ${sev}">${sev==='bad'?'转化偏低':'点击率低'}</span><b class="spBizDxAmt">${money(o.sales)}</b>${opButton('prodDrill',o.i,'分析 →')}</div>`
 const dxCard=`<article class="card"><div class="between"><h3><i class="spAdH" style="--c:#d9822b">${icon('TriangleAlert',15)}</i>流量诊断 <small>高曝光低点击（曝光 ≥ 500 且 CTR &lt; 1.5%）与高访客低转化（访客 ≥ 100 且支付转化 &lt; 2.5%）各列前 2 · 金额为商品成交额</small></h3>${link('经营概览/商品分析','商品分析 →')}</div>
 <div class="spBizDx spBizDx--2">
 <section><h4>高曝光 · 低点击 <small>${lowCtr.length} 个商品</small></h4>${lowCtr.length?lowCtr.slice(0,2).map((r,i)=>dx(r,'warn',i)).join(''):'<p class="spBizDxEmpty ok">暂无：有曝光商品的 CTR 均 ≥ 1.5%</p>'}</section>
 <section><h4>高访客 · 低转化 <small>${lowCvr.length} 个商品</small></h4>${lowCvr.length?lowCvr.slice(0,2).map((r,i)=>dx(r,'bad',i)).join(''):'<p class="spBizDxEmpty ok">暂无：有访客商品的支付转化均 ≥ 2.5%</p>'}</section>
 </div></article>`
 // 人群画像（下沉为折叠区）
 const AUD_SITE={0:{nw:.62,f:.58,age:[.24,.36,.25,.15]},1:{nw:.70,f:.61,age:[.27,.37,.23,.13]},2:{nw:.57,f:.66,age:[.21,.35,.27,.17]},3:{nw:.60,f:.52,age:[.18,.33,.28,.21]},4:{nw:.66,f:.57,age:[.25,.36,.24,.15]},5:{nw:.74,f:.68,age:[.30,.38,.21,.11]}}
 const aud=shops.map(s=>({s,x:report([s]).now})),tv=aud.reduce((m,o)=>m+o.x.visits,0)||1
 const mix=fn=>aud.reduce((m,o)=>m+o.x.visits*fn(o.s),0)/tv
 const nw=mix(s=>AUD_SITE[s.i]?.nw??.6),fm=mix(s=>AUD_SITE[s.i]?.f??.55)
 const ages=[0,1,2,3].map(k=>mix(s=>AUD_SITE[s.i]?.age?.[k]??.25))
 const seg=(name,share,aovK,advice)=>[name,pct(share),fmtN(a.paid*share),money(a.sales*share*aovK),advice]
 const ageName=['18–24 岁','25–34 岁','35–44 岁','45 岁以上']
 const segRows=[seg('新客（首单）',nw,.86,'首单券 / 新客限定折扣，主投自然搜索与付费广告'),seg('老客（复购）',1-nw,1.24,'关注礼 / 会员券 / 加购优惠，主推内容推荐与直接访问'),seg('女性',fm,1,'服饰 / 美妆 / 家居内容种草'),seg('男性',1-fm,1,'数码 / 配件 / 户外场景素材')]
 const ageRows=ages.map((sh,i)=>['年龄 · '+ageName[i],pct(sh),fmtN(a.paid*sh),money(a.sales*sh*(i<2?.92:1.08)),i<2?'短视频 / 直播 / 校园与通勤场景':'子女代买 / 大促囤货，侧重满减与套装'])
 const siteRows=aud.map(o=>[o.s.code+' · '+o.s.market,pct(o.x.visits/tv),fmtN(o.x.paid),money(o.x.sales),o.s.name])
 const audCard=`<details class="card spDetails"><summary><span><b>人群画像 · 新老客 / 性别 / 年龄 / 地区</b><small>演示模拟 · 官方 Open API 不提供买家画像数据 · 占比按各站点访客加权 · 点击展开</small></span>${icon('ChevronDown',16)}</summary>
 <div class="panels duo">${table(['人群','访客占比','估算支付订单','估算成交额','运营建议'],segRows)}${table(['年龄','访客占比','估算支付订单','估算成交额','运营建议'],ageRows)}</div>
 ${table(['地区（站点）','访客占比','支付订单','成交额','店铺'],siteRows)}</details>`
 return `<div class="spBiz">${spAnalyHead('流量分析','曝光 / 点击 / 访客 / 渠道为演示模拟数据 · 官方 Open API 暂无流量数据源')}${signal}${kpi}${trendCard}
 <div class="spBizRow"><div class="spBizCol">${fnCard}</div><div class="spBizCol">${shopCard}</div></div>
 <div class="spBizRow"><div class="spBizCol">${chCard}</div><div class="spBizCol">${topCard}</div></div>
 ${dxCard}${audCard}</div>`
}

// ============================== 营销分析 ==============================
const ADM_TABS=[['gmv','广告成交额'],['spend','广告花费'],['roas','ROAS'],['ctr','点击率 CTR'],['cpc','点击成本 CPC'],['orders','广告订单'],['impressions','广告曝光'],['clicks','广告点击']]
function spMarketingAnalysis(){
 const days=state.days,sc=scoped()
 if(!sc.length)return spNoScope('营销分析')
 const cs=typeof adCampaigns==='function'?adCampaigns():[]
 if(!cs.length)return spAnalyHead('营销分析')+empty('当前范围没有广告计划，或广告模块未加载。')
 const cur=adAgg(cs,days),prev=adPrevAgg(cs,days),M=AD_METRICS
 const live=cs.filter(c=>c.status==='投放中'||c.status==='学习期')
 const isLive=st=>st==='投放中'||st==='学习期'
 const learn=cs.filter(c=>c.status==='学习期').length,paused=cs.filter(c=>c.status==='已暂停').length
 // 类型维度
 const byType={}
 cs.forEach(c=>{(byType[c.type]=byType[c.type]||[]).push(c)})
 const typeRows=Object.keys(byType).map(t=>({t,list:byType[t],x:adAgg(byType[t],days)})).sort((p,q)=>q.x.spend-p.x.spend)
 const totSpend=cur.spend||1
 // 计划维度 TOP 8（按花费）
 const plans=cs.map(c=>({c,x:adAgg([c],days)})).filter(r=>r.x.spend>0||r.x.gmv>0).sort((p,q)=>q.x.spend-p.x.spend)
 // 商品维度 TOP 8（按广告成交额）
 const byItem={}
 cs.forEach(c=>(c.items||[]).forEach(id=>{(byItem[id]=byItem[id]||[]).push(c)}))
 const itemRows=Object.keys(byItem).map(id=>({id:+id,x:adAgg(byItem[id],days),n:byItem[id].length})).filter(r=>r.x.spend>0||r.x.gmv>0).sort((p,q)=>q.x.gmv-p.x.gmv).slice(0,8)
 // 平台活动
 const regs=typeof mktRegs==='function'?mktRegs().filter(x=>sc.some(s=>s.i===x.shopIdx)):[]
 const regCnt={}
 regs.forEach(r=>{regCnt[r.status]=(regCnt[r.status]||0)+1})
 const effRegs=regs.filter(r=>r.effect)
 const effTot=effRegs.reduce((o,r)=>{const e=r.effect;o.exp+=e.exposure;o.clk+=e.clicks;o.ord+=e.orders;o.cny+=localToCny(e.gmv,stores[r.shopIdx].code);return o},{exp:0,clk:0,ord:0,cny:0})
 const pendingRegs=regs.filter(r=>['需改价','待确认','待审核','已报价'].includes(r.status))
 // 店铺营销工具
 const byTool={}
 if(typeof mktAllPromos==='function'&&typeof mktPromoStat==='function')mktAllPromos().forEach(({tool,label,r})=>{
  if(!sc.some(s=>s.i===r.shopIdx))return
  const e=mktPromoStat(tool,r);if(!e)return
  const t=byTool[label]=byTool[label]||{n:0,exp:0,clk:0,ord:0,cny:0}
  t.n++;t.exp+=e.exposure;t.clk+=e.clicks;t.ord+=e.orders;t.cny+=localToCny(e.gmv,stores[r.shopIdx].code)
 })
 const toolArr=Object.entries(byTool).sort((p,q)=>q[1].cny-p[1].cny)
 const toolTot=toolArr.reduce((o,[,t])=>{o.n+=t.n;o.exp+=t.exp;o.clk+=t.clk;o.ord+=t.ord;o.cny+=t.cny;return o},{n:0,exp:0,clk:0,ord:0,cny:0})
 // 洞察
 const bestType=typeRows.filter(r=>r.x.spend>0).slice().sort((p,q)=>q.x.roas-p.x.roas)[0]
 const spentPlans=plans.filter(p=>p.x.spend>0)
 const bestPlan=spentPlans.slice().sort((p,q)=>q.x.roas-p.x.roas)[0]
 const worstPlan=spentPlans.slice().sort((p,q)=>p.x.roas-q.x.roas)[0]
 const topTool=toolArr[0]
 const signal=spInsight([
  `近 ${days} 天广告花费 <b>${money(cur.spend)}</b> ${spPill(cur.spend,prev.spend,{badUp:1})}，带来广告成交 ${money(cur.gmv)}，ROAS <b>${cur.roas.toFixed(2)}</b>、ACOS ${pct(cur.acos)}；${live.length} 个计划在投（学习期 ${learn} 个、已暂停 ${paused} 个）`,
  bestType?`按类型看，「${esc(adType(bestType.t).short)}」ROAS 最高（${bestType.x.spend?bestType.x.roas.toFixed(2):'—'}）；计划里${bestPlan?`「${esc(bestPlan.c.name)}」（${bestPlan.c.id}）ROAS 最高（${bestPlan.x.roas.toFixed(2)}）`:''}${worstPlan&&worstPlan.x.roas<2.5&&bestPlan&&worstPlan.c.id!==bestPlan.c.id?`，「${esc(worstPlan.c.name)}」（${worstPlan.c.id}）最低（${worstPlan.x.roas.toFixed(2)}），建议点「优化 →」调整预算 / 目标 ROAS`:'，整体计划效率均衡'}`:'',
  regs.length?`平台活动报名 ${regs.length} 条（${Object.entries(regCnt).map(([k,v])=>k+' '+v).join('、')}）${pendingRegs.length?`，其中 ${pendingRegs.length} 条待处理`:''}；有活动效果的 ${effRegs.length} 条，带来曝光 ${fmtN(effTot.exp)}、成交 ${money(effTot.cny)}`:'当前范围暂无平台活动报名',
  topTool?`店铺营销工具里「${esc(topTool[0])}」成交额最高（${money(topTool[1].cny)}，${topTool[1].n} 个活动）${toolTot.exp?`，全部工具合计带来曝光 ${fmtN(toolTot.exp)}、成交 ${money(toolTot.cny)}`:''}`:''
 ], link('广告投放','广告投放 →')+link('活动营销/营销总览','营销总览 →'))
 // KPI：4 主卡 + 4 辅卡
 const kpi=`<div class="spBizKpis">${[
  {ico:'CircleDollarSign',color:'#6454ea',label:'广告花费',value:money(cur.spend),pill:spPill(cur.spend,prev.spend,{badUp:1}),sub:`上期 ${money(prev.spend)}`},
  {ico:'TrendingUp',color:'#0e9384',label:'广告成交额',value:money(cur.gmv),pill:spPill(cur.gmv,prev.gmv),sub:`上期 ${money(prev.gmv)}`},
  {ico:'ChartNoAxesCombined',color:'#3182d6',label:'ROAS',value:cur.roas.toFixed(2),pill:spPill(cur.roas,prev.roas),sub:`上期 ${prev.roas.toFixed(2)} · 广告成交额 ÷ 花费`},
  {ico:'Megaphone',color:'#d9822b',label:'ACOS',value:pct(cur.acos),pill:spPill(cur.acos,prev.acos,{pp:1,badUp:1}),sub:`上期 ${pct(prev.acos)} · 花费 ÷ 广告成交额`}
 ].map(spStat).join('')}</div>
 <div class="spBizMinis spBizMinis--4">${[
  {ico:'TrendingUp',label:'广告曝光',value:fmtN(cur.impressions),pill:spPill(cur.impressions,prev.impressions)},
  {ico:'MousePointerClick',label:'广告点击',value:fmtN(cur.clicks),pill:spPill(cur.clicks,prev.clicks)},
  {ico:'Filter',label:'点击率 CTR',value:pct(cur.ctr),pill:spPill(cur.ctr,prev.ctr,{pp:1})},
  {ico:'Wallet',label:'点击成本 CPC',value:cur.clicks?adMoney2(cur.cpc):'—',pill:cur.clicks?spPill(cur.cpc,prev.cpc,{badUp:1}):''}
 ].map(o=>`<div class="card spBizMini"><span class="spBizKpiHead"><i class="spBizIco">${icon(o.ico,14)}</i><small>${o.label}</small>${o.pill||''}</span><strong>${o.value}</strong></div>`).join('')}</div>`
 // 趋势
 const admKey=(ADM_TABS.find(x=>x[1]===ops.adm)||ADM_TABS[0])[0],admFmt=(M[admKey]||M.gmv).fmt
 const series=adMetricSeries(cs,days,admKey)
 const trendCard=`<article class="card"><div class="between"><h3><i class="spAdH" style="--c:${SP_PURPLE}">${icon('ChartNoAxesCombined',15)}</i>广告指标趋势 <small>近 ${days} 天 · 实线 本期 · 虚线 上期${days*2>AD_DAYS?'（演示推算）':''} · 悬停看每日明细</small></h3><div class="segment">${ADM_TABS.map(([,l])=>opButton('adm',l,l,ops.adm===l?'active':'')).join('')}</div></div>
 ${adChart({w:1080,height:300,aria:`${(M[admKey]||M.gmv).label}趋势 · 近 ${days} 天`,gid:'mk',yFmt:admFmt,labels:adDayLabels(days),series:[
  {name:(M[admKey]||M.gmv).label+'（本期）',values:series.now,type:'line',color:SP_PURPLE,area:true,fmt:admFmt},
  {name:(M[admKey]||M.gmv).label+'（上期）',values:series.prev,type:'line',color:'#b4bcd1',dash:true,fmt:admFmt}
 ]})}</article>`
 // 漏斗 + 花费结构环形
 const fnCard=`<article class="card"><div class="between"><h3><i class="spAdH">${icon('Filter',15)}</i>广告转化漏斗 <small>曝光 → 点击 → 广告订单 · 广告投放模块 · 近 ${days} 天</small></h3></div>
 ${funnelHTML([['曝光',cur.impressions],['点击',cur.clicks],['广告订单',cur.orders]])}
 <div class="spBizFnFoot"><span>CTR <b>${pct(cur.ctr)}</b></span><span>CPC <b>${cur.clicks?adMoney2(cur.cpc):'—'}</b></span><span>点击→订单 <b>${pct(cur.cvr)}</b></span><span>订单成本 <b>${cur.orders?money(cur.spend/cur.orders):'—'}</b></span></div>
 <p class="hintTxt">CTR = 点击 ÷ 曝光；点击→订单 = 广告订单 ÷ 点击；CPC = 广告花费 ÷ 点击。</p></article>`
 const spendCard=`<article class="card"><div class="between"><h3><i class="spAdH" style="--c:#0e9384">${icon('CircleDollarSign',15)}</i>广告花费结构 <small>按广告类型 · 环形 = 花费占比 · 悬停看类型与占比</small></h3><small>总花费 ${money(cur.spend)}</small></div>
 ${typeRows.length&&cur.spend>0?`<div class="spDonutWrap" style="--sp-cols:${typeRows.length>4&&typeRows.length%4===1?3:4}">${adDonut(typeRows.map((r,i)=>({name:adType(r.t).short,value:r.x.spend,color:AD_COLORS[i%AD_COLORS.length]})),money(cur.spend),`${cs.length} 个计划`)}</div>`:empty('近 '+days+' 天暂无广告花费')}</article>`
 // 广告类型表现
 const typeTrs=typeRows.map(({t,list,x})=>[
  `<b>${esc(adType(t).short)}</b><small>${esc(adType(t).group)} · ${t}</small>`,
  `${list.length}<small>在投 ${list.filter(c=>isLive(c.status)).length}</small>`,
  fmtN(x.impressions),fmtN(x.clicks),x.impressions?pct(x.ctr):'—',x.clicks?adMoney2(x.cpc):'—',
  money(x.spend),money(x.gmv),x.orders,x.spend?x.roas.toFixed(2):'—',x.gmv?pct(x.acos):'—',
  `${spNum(pct(x.spend/totSpend))}${spBar(x.spend,totSpend)}`
 ])
 typeTrs.push([`<b>合计</b>`,`${cs.length}<small>在投 ${live.length}</small>`,fmtN(cur.impressions),fmtN(cur.clicks),cur.impressions?pct(cur.ctr):'—',cur.clicks?adMoney2(cur.cpc):'—',money(cur.spend),money(cur.gmv),cur.orders,cur.spend?cur.roas.toFixed(2):'—',cur.gmv?pct(cur.acos):'—','100.0%'])
 const typeCard=`<article class="card"><div class="between"><h3><i class="spAdH">${icon('Megaphone',15)}</i>广告类型表现 <small>花费 / 成交额 / ROAS / ACOS / 花费占比 · 按花费降序</small></h3>${link('广告投放','广告投放 →')}</div>
 <div class="wrap"><table class="spBizTbl"><thead><tr><th>类型</th><th>计划数</th><th class="num">曝光</th><th class="num">点击</th><th class="num">CTR</th><th class="num">CPC</th><th class="num">花费</th><th class="num">广告成交额</th><th class="num">订单</th><th class="num">ROAS</th><th class="num">ACOS</th><th>花费占比</th></tr></thead><tbody>${typeTrs.map(r=>`<tr>${r.map((c,i)=>`<td${i>=2&&i<=10?' class="num"':''}>${i>=2&&i<=8?spNum(c):c}</td>`).join('')}</tr>`).join('')}</tbody></table></div></article>`
 // 计划 TOP 8
 const planTrs=plans.slice(0,8).map(({c,x})=>`<tr><td><b>${esc(c.name)}</b><small>${c.id} · 日预算 ${c.dailyBudget>0?money(c.dailyBudget):'不限'}</small></td><td>${esc(adType(c.type).short)}</td><td>${storeLabel(stores[c.shop])}</td><td>${adState(c.status)}</td><td>${spNum(fmtN(x.impressions))}</td><td>${spNum(fmtN(x.clicks))}</td><td>${spNum(x.impressions?pct(x.ctr):'—')}</td><td>${spNum(money(x.spend))}</td><td>${spNum(money(x.gmv))}</td><td>${spNum(x.spend?x.roas.toFixed(2):'—')}</td><td>${spNum(x.gmv?pct(x.acos):'—')}</td><td><div class="between">${opButton('adPlan',c.id,'详情')}${opButton('adOpt',c.id,'优化 →')}</div></td></tr>`).join('')
 const planCard=`<article class="card"><div class="between"><h3><i class="spAdH">${icon('ListChecks',15)}</i>广告计划 TOP 8 · 按花费 <small>点「详情 / 优化 →」打开广告投放模块的计划弹窗</small></h3><small>近 ${days} 天</small></div>
 <div class="wrap"><table class="spBizTbl"><thead><tr><th>计划</th><th>类型</th><th>店铺</th><th>状态</th><th class="num">曝光</th><th class="num">点击</th><th class="num">CTR</th><th class="num">花费</th><th class="num">成交额</th><th class="num">ROAS</th><th class="num">ACOS</th><th>操作</th></tr></thead><tbody>${planTrs}</tbody></table></div></article>`
 // 推广商品 TOP 8
 const itemTrs=itemRows.map(r=>{
  const si=db.shopItems.find(s=>s.itemId===r.id),pi=si&&si.sourceProduct!=null?si.sourceProduct:-1
  return `<tr><td><b>${esc(si?si.name:adItemName(r.id))}</b><small>item_id ${r.id}</small></td><td>${spNum(r.n)}</td><td>${spNum(fmtN(r.x.impressions))}</td><td>${spNum(pct(r.x.ctr))}</td><td>${spNum(money(r.x.spend))}</td><td>${spNum(money(r.x.gmv))}</td><td>${spNum(r.x.spend?r.x.roas.toFixed(2):'—')}</td><td>${spNum(r.x.gmv?pct(r.x.acos):'—')}</td><td>${pi>=0?opButton('prodDrill',pi,'商品分析 →'):'—'}</td></tr>`
 }).join('')
 const itemCard=`<article class="card"><div class="between"><h3><i class="spAdH">${icon('ShoppingBag',15)}</i>推广商品 TOP 8 · 按广告成交额 <small>仅统计带商品明细的计划 · 「商品分析 →」看该商品经营漏斗</small></h3><small>近 ${days} 天</small></div>
 ${itemRows.length?`<div class="wrap"><table class="spBizTbl"><thead><tr><th>商品</th><th class="num">计划数</th><th class="num">曝光</th><th class="num">点击率</th><th class="num">花费</th><th class="num">广告成交额</th><th class="num">ROAS</th><th class="num">ACOS</th><th>操作</th></tr></thead><tbody>${itemTrs}</tbody></table></div>`:'<p class="muted">当前范围没有带商品明细的广告计划。</p>'}</article>`
 // 店铺广告投放对比（补合计行）
 const shopList=sc.map(s=>({s,list:cs.filter(c=>c.shop===s.i)})).filter(r=>r.list.length).map(r=>({s:r.s,list:r.list,x:adAgg(r.list,days)})).sort((p,q)=>q.x.spend-p.x.spend)
 const shopTrs=shopList.map(({s,list,x})=>`<tr><td>${storeLabel(s)}<small>${s.code}</small></td><td>${list.filter(c=>isLive(c.status)).length}<small>共 ${list.length}</small></td><td>${spNum(fmtN(x.impressions))}</td><td>${spNum(fmtN(x.clicks))}</td><td>${spNum(x.impressions?pct(x.ctr):'—')}</td><td>${spNum(`<b>${money(x.spend)}</b>`)}${spBar(x.spend,cur.spend)}</td><td>${spNum(money(x.gmv))}</td><td>${spNum(x.orders)}</td><td>${spNum(x.spend?x.roas.toFixed(2):'—')}</td><td>${spNum(x.gmv?pct(x.acos):'—')}</td><td>${spNum(x.clicks?adMoney2(x.cpc):'—')}</td></tr>`).join('')
 const shopFoot=shopList.length>1?`<tfoot><tr><td>合计 · ${shopList.length} 家</td><td>${live.length}<small>共 ${cs.length}</small></td><td>${spNum(fmtN(cur.impressions))}</td><td>${spNum(fmtN(cur.clicks))}</td><td>${spNum(cur.impressions?pct(cur.ctr):'—')}</td><td>${spNum(`<b>${money(cur.spend)}</b>`)}${spBar(1,1)}</td><td>${spNum(money(cur.gmv))}</td><td>${spNum(cur.orders)}</td><td>${spNum(cur.spend?cur.roas.toFixed(2):'—')}</td><td>${spNum(cur.gmv?pct(cur.acos):'—')}</td><td>${spNum(cur.clicks?adMoney2(cur.cpc):'—')}</td></tr></tfoot>`:''
 const shopCard=`<article class="card"><div class="between"><h3><i class="spAdH">${icon('Store',15)}</i>店铺广告投放对比 <small>按店铺拆分 · 按花费降序 · 近 ${days} 天</small></h3></div>
 <div class="wrap"><table class="spBizTbl"><thead><tr><th>店铺</th><th>在投计划</th><th class="num">曝光</th><th class="num">点击</th><th class="num">CTR</th><th>花费</th><th class="num">广告成交额</th><th class="num">订单</th><th class="num">ROAS</th><th class="num">ACOS</th><th class="num">CPC</th></tr></thead><tbody>${shopTrs}</tbody>${shopFoot}</table></div></article>`
 // 待优化清单
 const lowRoas=spentPlans.filter(p=>p.x.roas<2.5).sort((p,q)=>q.x.spend-p.x.spend).slice(0,3)
 const todoItems=[
  ...lowRoas.map(({c,x})=>({sev:'bad',ico:'Megaphone',t:`「${esc(c.name)}」ROAS ${x.roas.toFixed(2)} 偏低`,d:`${c.id} · ${stores[c.shop].name} · 花费 ${money(x.spend)} · 成交 ${money(x.gmv)} · ACOS ${pct(x.acos)}`,act:opButton('adOpt',c.id,'优化 →')})),
  ...(pendingRegs.length?[{sev:'warn',ico:'TicketPercent',t:`平台活动待处理报名 ${pendingRegs.length} 条`,d:pendingRegs.slice(0,3).map(r=>esc((typeof mktCamp==='function'&&(mktCamp(r.campaignId)||{}).name)||r.campaignId)+' · '+r.status).join('；'),act:link('活动营销/平台活动','去处理 →')}]:[]),
  ...(learn?[{sev:'info',ico:'Clock',t:`学习期计划 ${learn} 个`,d:'投放未满 7 天，数据仍在积累，暂不建议大幅调价',act:link('广告投放','去查看 →')}]:[]),
  ...(paused?[{sev:'info',ico:'TriangleAlert',t:`已暂停计划 ${paused} 个`,d:'暂停中的计划不消耗预算，可复核后恢复或归档',act:link('广告投放','去查看 →')}]:[])
 ]
 const todoCard=`<article class="card"><div class="between"><h3><i class="spAdH" style="--c:#d9822b">${icon('TriangleAlert',15)}</i>待优化 <small>低 ROAS 计划（< 2.5）列前 3 · 其余为待处理报名与投放状态提醒</small></h3><small>${todoItems.length} 项</small></div>
 ${todoItems.length?`<div class="spBizDx spBizDx--2">${todoItems.map((o,i)=>`<div class="spBizDxRow"><i class="spBizAlertIco ${o.sev}">${icon(o.ico,14)}</i><div class="spBizDxMain"><b>${o.t}</b><small>${o.d}</small></div>${o.act}</div>`).join('')}</div>`:'<p class="spBizDxEmpty ok">当前没有需要优化的广告计划，平台活动报名也都已处理。</p>'}</article>`
 // 平台活动 · 报名与活动效果（超过 10 条必须分页）
 const regSizes=[10,20,50],regSize=regSizes.includes(+state.spRegSize)?+state.spRegSize:10
 const regPages=Math.max(1,Math.ceil(regs.length/regSize)),regPg=Math.min(regPages,Math.max(1,+state.spRegPg||1))
 const regView=regs.slice((regPg-1)*regSize,regPg*regSize)
 const regTrs=regView.map(r=>{
  const c=typeof mktCamp==='function'?(mktCamp(r.campaignId)||{}):{},si=db.shopItems.find(s=>s.itemId===r.itemId&&s.shopIdx===r.shopIdx),e=r.effect,s=stores[r.shopIdx]
  return `<tr><td><b>${esc(c.name||r.campaignId)}</b><small>${r.id} · ${esc(c.kind||'—')} · ${c.site||''}</small></td><td>${storeLabel(s)}</td><td>${esc(si?si.name:adItemName(r.itemId))}</td><td>${mktP(r.price,r.shopIdx)}<small>库存 ${r.stock}</small></td><td>${mktTag(r.status)}</td><td>${spNum(e?fmtN(e.exposure):'—')}</td><td>${spNum(e?fmtN(e.clicks):'—')}</td><td>${spNum(e?`${e.orders}<small>${e.clicks?pct(e.orders/e.clicks):'—'} 转化</small>`:'—')}</td><td>${spNum(e?money(localToCny(e.gmv,s.code)):'—')}</td></tr>`
 }).join('')
 const regCard=`<article class="card"><div class="between"><h3><i class="spAdH">${icon('TicketPercent',15)}</i>平台活动 · 报名与活动效果 <small>共 ${regs.length} 条报名 · 有活动效果 ${effRegs.length} 条：曝光 ${fmtN(effTot.exp)} · 成交 ${money(effTot.cny)}</small></h3>${link('活动营销/平台活动','平台活动 →')}</div>
 ${regs.length?`<div class="wrap"><table class="spBizTbl"><thead><tr><th>活动</th><th>店铺</th><th>商品</th><th>活动价 · 库存</th><th>报名状态</th><th class="num">活动曝光</th><th class="num">活动点击</th><th class="num">活动订单 · 转化</th><th class="num">活动成交额</th></tr></thead><tbody>${regTrs}</tbody></table></div><div class="pager"><small>共 ${regs.length} 条报名 · 每页 <select data-spregps aria-label="每页条数">${regSizes.map(n=>`<option value="${n}" ${n===regSize?'selected':''}>${n}</option>`).join('')}</select> 条 · 第 ${regPg} / ${regPages} 页</small><button type="button" class="text" data-act="spRegPg" data-key="${regPg-1}" ${regPg<=1?'disabled':''}>上一页</button><button type="button" class="text" data-act="spRegPg" data-key="${regPg+1}" ${regPg>=regPages?'disabled':''}>下一页</button></div>`:'<p class="muted">当前范围暂无平台活动报名。</p>'}</article>`
 // 店铺营销工具效果（占比条形图 + 明细表）
 const toolTrs=toolArr.map(([label,t])=>`<tr><td><b>${esc(label)}</b></td><td>${spNum(t.n)}</td><td>${spNum(fmtN(t.exp))}</td><td>${spNum(fmtN(t.clk))}</td><td>${spNum(t.exp?pct(t.clk/t.exp):'—')}</td><td>${spNum(fmtN(t.ord))}</td><td>${spNum(t.clk?pct(t.ord/t.clk):'—')}</td><td>${spNum(money(t.cny))}</td><td>${spNum(`<b>${toolTot.cny?pct(t.cny/toolTot.cny):'—'}</b>`)}${spBar(t.cny,toolTot.cny||1)}</td></tr>`).join('')
 const toolBar=adHBar(toolArr.map(([label,t],i)=>({label:esc(label),value:t.cny,color:AD_COLORS[i%AD_COLORS.length],plain:`${label} · 成交额 ${money(t.cny)}（占 ${pct(pctOr(t.cny,toolTot.cny))}）· ${t.n} 个活动 · 订单 ${fmtN(t.ord)} · 曝光 ${fmtN(t.exp)}`})),money,9)
 const toolCard=`<article class="card"><div class="between"><h3><i class="spAdH" style="--c:#0e9384">${icon('TicketPercent',15)}</i>店铺营销工具效果 <small>按成交额降序 · 折扣 / 秒杀 / 套装 / 加购 / 优惠券 / 关注礼 / 精选 / 店铺分类（演示数据，与「店铺营销 → 活动效果」同口径）</small></h3>${link('活动营销/营销总览','营销总览 →')}</div>
 <div class="spBizToolWrap"><div class="spBizToolBar">${toolBar}</div><div class="wrap"><table class="spBizTbl"><thead><tr><th>工具</th><th class="num">活动数</th><th class="num">曝光</th><th class="num">点击</th><th class="num">CTR</th><th class="num">订单</th><th class="num">点击转化率</th><th class="num">成交额（CNY）</th><th>成交占比</th></tr></thead><tbody>${toolTrs}</tbody><tfoot><tr><td><b>合计</b></td><td>${spNum(toolTot.n)}</td><td>${spNum(fmtN(toolTot.exp))}</td><td>${spNum(fmtN(toolTot.clk))}</td><td>${spNum(toolTot.exp?pct(toolTot.clk/toolTot.exp):'—')}</td><td>${spNum(fmtN(toolTot.ord))}</td><td>${spNum(toolTot.clk?pct(toolTot.ord/toolTot.clk):'—')}</td><td>${spNum(money(toolTot.cny))}</td><td>100.0%</td></tr></tfoot></table></div></div></article>`
 return `<div class="spBiz">${spAnalyHead('营销分析','广告数据为广告投放模块近 '+days+' 天计划样本 · 平台活动 / 店铺营销为活动营销模块演示数据')}${signal}${kpi}${trendCard}
 <div class="spBizRow"><div class="spBizCol">${fnCard}</div><div class="spBizCol">${spendCard}</div></div>
 ${typeCard}${planCard}${itemCard}${shopCard}${todoCard}${regCard}${toolCard}
 ${hint(`其他营销渠道有各自的效果分析，独立演示样本、未并入本表：${link('联盟营销','联盟营销 →')}　${link('内容运营/内容分析','内容分析 →')}　${link('内容运营/直播管理','直播管理 →')}　${link('内容运营/短视频管理','短视频管理 →')}`)}
 <p class="hintTxt">口径：广告数据为「广告投放」模块近 ${days} 天计划样本（与经营看板按成交额模拟的广告费 / 广告成交额为独立样本，不相加）；活动效果、店铺营销工具效果为活动营销模块演示数据（成交额按站点汇率折 CNY）。ROAS = 广告成交额 ÷ 广告花费；ACOS = 广告花费 ÷ 广告成交额；CPC = 广告花费 ÷ 点击。</p></div>`
}

// 商品分析搜索框：写入 ops.biQ（独立于采集箱 state.q），重绘后还原焦点与光标
document.addEventListener('input',e=>{
 const el=e.target;if(!el.matches||!el.matches('input[data-spq]')||e.isComposing)return
 const v=el.value;if((ops.biQ||'')===v)return
 ops.biQ=v;ops.pPage=1;const pos=el.selectionStart;render()
 const el2=document.querySelector('#page input[data-spq]');if(el2){el2.focus();try{el2.setSelectionRange(pos,pos)}catch(_){}}
})
// 营销分析 · 平台活动报名分页：每页条数切换后回到第 1 页
document.addEventListener('change',e=>{
 const el=e.target
 if(el&&el.dataset&&el.dataset.spregps!==undefined){state.spRegSize=+el.value||10;state.spRegPg=1;render()}
})
