// Ozon · 经营概览（经营总览 / 经营分析 / 商品分析 / 流量分析）
// 口径：全部指标来自同源 ozDaily() / ozReport() / ozTraffic() / ozProductGmv() / ozFinProfit()（data.js / finance.js），
// 与广告投放、财务对账严格一致；图表复用广告模块的 SVG 组件（adChart / adHBar + data-adtip 悬停浮层），配色按 Ozon 品牌蓝。
const OZ_BLUE='#005bff',OZ_BAR='#bcd2ff'
function ozBarChart(labels,values,fmt,h=150,color=OZ_BLUE){
 const n=values.length,w=720,pl=56,pr=10,pt=10,pb=22,max=Math.max(...values,1)*1.1,bw=Math.min(40,(w-pl-pr)/n-6)
 const y=v=>h-pb-(h-pt-pb)*v/max
 return `<svg class="ozChart" viewBox="0 0 ${w} ${h}" role="img" aria-label="趋势图">
 ${[0,.5,1].map(k=>`<line x1="${pl}" x2="${w-pr}" y1="${y(max*k)}" y2="${y(max*k)}" stroke="#e9ebf3" stroke-dasharray="4 4"/><text x="${pl-6}" y="${y(max*k)+4}" text-anchor="end" font-size="10" fill="#8a90a6">${fmt(max*k)}</text>`).join('')}
 ${values.map((v,i)=>{const x=pl+(w-pl-pr)*(i+.5)/n-bw/2,tx=pl+(w-pl-pr)*(i+.5)/n;return `<g><rect x="${x.toFixed(1)}" y="${y(v).toFixed(1)}" width="${bw}" height="${(h-pb-y(v)).toFixed(1)}" rx="3" fill="${color}" opacity="${.35+.65*(v/max)}"><title>${labels[i]} · ${fmt(v)}</title></rect>${i%2===0||i===n-1?`<text x="${tx.toFixed(1)}" y="${h-6}" text-anchor="middle" font-size="10" fill="#8a90a6">${labels[i]}</text>`:''}</g>`}).join('')}
 </svg>`
}
const ozErrCls=v=>v>=.04?'bad':v>=.02?'warn':''
// 环形图：复用 Shopee 广告模块的 .adDonutBox 结构（悬停高亮由全局监听接管），金额用卢布口径
function ozDonut(items,centerVal,centerSub){
 const list=items.filter(x=>x.value>0),total=list.reduce((n,x)=>n+x.value,0)||1,r=52,C=2*Math.PI*r
 let acc=0
 const arcs=list.map((x,i)=>{const frac=x.value/total,len=Math.max(0,frac*C-(list.length>1?2:0)),col=x.color||AD_COLORS[i%AD_COLORS.length]
  const seg=`<circle class="adDonutSeg" data-i="${i}" cx="80" cy="80" r="${r}" fill="none" stroke="${col}" stroke-width="20" stroke-dasharray="${len.toFixed(2)} ${(C-len).toFixed(2)}" stroke-dashoffset="${(-acc*C).toFixed(2)}" transform="rotate(-90 80 80)" data-name="${esc(x.name)}" data-pct="${ozPct(frac)}" data-val="${esc(ozMoney(x.value))}"></circle>`
  acc+=frac;return seg}).join('')
 return `<div class="adDonutBox" data-addonut data-v="${esc(centerVal)}" data-s="${esc(centerSub||'')}"><svg viewBox="0 0 160 160" class="adDonutSvg" role="img" aria-label="占比">${arcs}<text x="80" y="78" text-anchor="middle" class="adDonutV">${centerVal}</text><text x="80" y="96" text-anchor="middle" class="adDonutS">${centerSub||''}</text></svg><div class="adDonutLeg">${list.map((x,i)=>`<div data-dleg="${i}"><i style="background:${x.color||AD_COLORS[i%AD_COLORS.length]}"></i><span>${esc(x.name)}</span><b>${ozPct(x.value/total)}</b><small>${ozMoney(x.value)}</small></div>`).join('')}</div></div>`
}
// 漏斗：曝光 → 点击 → 下单 → 成交额
function ozFunnel(stages,note=''){
 const max=stages[0].v||1
 return `<div class="adFunnel">${stages.map((s,i)=>{
  const prev=i?stages[i-1].v:0,r=prev?s.v/prev:0
  const tip=`<b>${esc(s.name)}</b><div class='adTipRow'><span>数值</span><em>${esc(s.fmt(s.v))}</em></div><div class='adTipRow'><span>口径</span><em>${esc(s.tip||'')}</em></div>`
  const col=s.color||OZ_BLUE
  return `<div class="adFnRow" data-adtip="${tip}"><small class="adFnRate">${i?`${s.rateName||'转化'} ${ozPct(r)}`:'漏斗起点'}</small><div class="adFnMain"><div class="adFnTop"><span class="adFnName">${s.name}</span><b>${s.fmt(s.v)}</b></div><div class="adFnBarWrap"><i style="width:${Math.max(3,100*s.v/max).toFixed(1)}%;background:linear-gradient(90deg,${col},${col}bb)"></i></div></div></div>`
 }).join('')}${note?`<p class="hintTxt">${note}</p>`:''}</div>`
}
const ozFmtKpi=(v,type)=>type==='money'?ozMoney(v):type==='pct'?ozPct(v):type==='ratio'?Number(v||0).toFixed(2):ozNum(v)+' 单'
const ozAxisFmt=type=>type==='money'?ozMoney:type==='pct'?ozPct:type==='ratio'?v=>Number(v||0).toFixed(2):ozNum
// ============ 经营总览（BI 主看板）与经营分析（多店 · 多国 · 多主体） ============
// 口径：指标全部由同源 ozReport() / ozKpis() / ozTraffic() / ozProductGmv() / ozFinProfit() 派生，
// 范围跟随顶部「主体 / 市场 / 店铺」；Σ国家 = Σ店铺 = 汇总；金额按 Ozon 结算币种 RUB 展示。
const OZ_KPI_META={
 gmv:{label:'成交额（GMV）',type:'money'},
 orders:{label:'订单数',type:'count'},
 aov:{label:'客单价',type:'money'},
 revenue:{label:'应计净额',type:'money'},
 fees:{label:'Ozon 费用',type:'money',badUp:1},
 adSpend:{label:'广告花费',type:'money'},
 adRevenue:{label:'广告成交额',type:'money'},
 roas:{label:'ROAS',type:'ratio'},
 drr:{label:'ДРР',type:'pct',badUp:1,pp:1},
 cancelRate:{label:'取消率',type:'pct',badUp:1,pp:1},
 returnRate:{label:'退货率',type:'pct',badUp:1,pp:1}
}
const ozBizDays=()=>state.days===7?7:14
const ozBizChg=(a,b)=>b?a/b-1:0
const ozBizSigned=v=>`${v>=0?'+':'−'}${ozMoney(Math.abs(v))}`
const ozBizScopeChip=()=>(state.owner||state.market||state.shop)?`<button type="button" class="ozBizClear" data-act="ozBizScope" data-key="all">查看全部范围</button>`:''
// 环比胶囊：opt.pp 用百分点差（比率类指标），opt.badUp 表示数值越高越差
function ozBizPill(cur,prev,opt={}){
 if(!(prev>0))return '<em class="ozBizD flat">上期无可比</em>'
 const d=opt.pp?(cur-prev)*100:(cur/prev-1)*100
 if(Math.abs(d)<.05)return '<em class="ozBizD flat">持平</em>'
 const up=d>0,good=opt.badUp?!up:up
 return `<em class="ozBizD ${good?'up':'down'}">${up?'▲':'▼'} ${Math.abs(d).toFixed(1)}${opt.pp?'pp':'%'}</em>`
}
function ozBizSpark(vals,color='#005bff'){
 const n=vals.length;if(n<2)return ''
 const w=96,h=26,p=3,mn=Math.min(...vals),mx=Math.max(...vals),sp=mx-mn||1
 const pt=i=>[(p+(w-2*p)*i/(n-1)).toFixed(1),(h-p-(h-2*p)*(vals[i]-mn)/sp).toFixed(1)]
 const pts=vals.map((_,i)=>pt(i).join(',')).join(' ')
 const [lx,ly]=pt(n-1)
 return `<svg class="ozBizSpark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/><circle cx="${lx}" cy="${ly}" r="2.3" fill="${color}"/></svg>`
}
// 国家（市场）聚合：按店铺 market 分组，每个国家一组店求和（与店铺级同源）
function ozBizCountries(shops,days){
 const map=new Map()
 shops.forEach(s=>{const k=s.market||'其他';if(!map.has(k))map.set(k,{market:k,code:s.code||'',shops:[]});map.get(k).shops.push(s)})
 return [...map.values()].map(c=>{
  const rep=ozReport(c.shops,days)
  const prod=ozDb.products.filter(p=>c.shops.some(s=>s.i===p.shop)&&p.audit==='已上架')
  const owners=[...new Set(c.shops.map(s=>s.owner))]
  return {...c,now:rep.now,prev:rep.prev,onShelf:prod.length,owners:owners.length}
 }).sort((a,b)=>b.now.gmv-a.now.gmv)
}
// 结论条：一句一个发现，数字全部来自同源派生
const ozBizInsight=(parts,links='')=>`<div class="signal ozBizSignal">${icon('Sparkles')}<div>${parts.filter(Boolean).join('；')}。</div>${links}</div>`
// 经营信号（结论条）：从同源数字里挑出最值得说的 3~4 句
function ozBizSignal(shops,n,rep,countries){
 const {now,prev}=rep,parts=[]
 parts.push(`近 ${n} 天成交额 <b>${ozMoney(now.gmv)}</b>（环比 ${ozBizPill(now.gmv,prev.gmv)}），订单 ${ozNum(now.orders)} 单，应计净额 <b>${ozMoney(now.revenue)}</b>`)
 const reps=shops.map(s=>({s,r:ozReport([s],n)})).map(x=>({...x,delta:x.r.now.gmv-x.r.prev.gmv}))
 if(reps.length>1){
  const gain=reps.slice().sort((a,b)=>b.delta-a.delta)[0],lose=reps.slice().sort((a,b)=>a.delta-b.delta)[0]
  const totalDelta=now.gmv-prev.gmv
  if(gain&&gain.delta>0)parts.push(`增量主要由 <b>${esc(gain.s.short)}</b> 贡献（${ozBizSigned(gain.delta)}${totalDelta>0?`，占整体增量 ${ozPct(gain.delta/totalDelta)}`:''}）`)
  if(lose&&lose.delta<0)parts.push(`<b>${esc(lose.s.short)}</b> 环比下滑 ${ozMoney(-lose.delta)}（${ozPct(-ozBizChg(lose.r.now.gmv,lose.r.prev.gmv))}）`)
 }
 const adShops=reps.filter(x=>x.r.now.adSpend>0).map(x=>({...x,drr:x.r.now.gmv?x.r.now.adSpend/x.r.now.gmv:0})).sort((a,b)=>b.drr-a.drr)
 if(adShops.length){const w=adShops[0];parts.push(`ДРР 最高的是 <b>${esc(w.s.short)}</b> ${ozPct(w.drr)}（${w.drr>.12?'高于':'未超'} 12% 关注线），整体 ROAS ${now.roas.toFixed(2)}`)}
 if(countries.length>1){
  const top=countries[0],chg=ozBizChg(top.now.gmv,top.prev.gmv)
  parts.push(`国家维度：<b>${esc(top.market)}</b> 占成交额 ${ozPct(now.gmv?top.now.gmv/now.gmv:0)}（环比 ${ozPct(chg)}）`)
 }
 const overdue=ozDb.postings.filter(p=>shops.some(s=>s.i===p.shop)&&p.overdue).length
 const retTodo=ozDb.returns.filter(r=>shops.some(s=>s.i===r.shop)&&r.status==='待决策').length
 const zero=ozDb.products.filter(p=>shops.some(s=>s.i===p.shop)&&p.audit==='已上架'&&!Object.values(p.stocks||{}).reduce((a,b)=>a+b,0)).length
 parts.push(overdue||retTodo||zero?`履约与库存：逾期 <b>${overdue}</b> 件 · 退货待决策 <b>${retTodo}</b> 个 · 零库存 <b>${zero}</b> 个`:'履约与库存均无异常')
 return ozBizInsight(parts,`${link('ozon/经营概览/经营分析','经营分析 →','text ozOvLink')}${link('ozon/财务对账/财务概览','财务概览 →','text ozOvLink')}`)
}
// 规则触发的异常清单（演示阈值）：逾期 / 退货待决策 / 零库存 / 价格指数不利 / 错误指数 / ДРР 超线 / Key 临期
function ozBizAlerts(shops,n){
 const onShelf=ozDb.products.filter(p=>shops.some(s=>s.i===p.shop)&&p.audit==='已上架')
 const posts=ozDb.postings.filter(p=>shops.some(s=>s.i===p.shop))
 const overdue=posts.filter(p=>p.overdue).length
 const retTodo=ozDb.returns.filter(r=>shops.some(s=>s.i===r.shop)&&r.status==='待决策').length
 const zero=onShelf.filter(p=>!Object.values(p.stocks||{}).reduce((a,b)=>a+b,0)).length
 const badIdx=onShelf.filter(p=>p.idx>=1.3).length
 const list=[]
 if(overdue)list.push({sev:'bad',icon:'Clock',title:`${overdue} 个货件已逾期未交运`,desc:'逾期会抬高错误指数，超过 4% 免罚线后按档位加收费用',go:'ozon/订单与履约/货件列表',action:'去处理'})
 if(retTodo)list.push({sev:'warn',icon:'Inbox',title:`${retTodo} 个退货待决策`,desc:'rFBS 退货需在时限内接受 / 拒绝，超时平台自动处理',go:'ozon/订单与履约/退货管理',action:'去处理'})
 if(zero)list.push({sev:'warn',icon:'Box',title:`${zero} 个在售商品零库存`,desc:'FBO 走 FBO 供货单补货，FBS / rFBS 在在线商品「库存」视图改分仓库存',go:'ozon/商品管理/在线商品',ozv:'库存',action:'去补货'})
 if(badIdx)list.push({sev:'warn',icon:'TrendingUp',title:`${badIdx} 个商品价格指数不利（≥ 1.30）`,desc:'裸价无搜索加权且难入选活动，可降到 1.02 以内或退出活动',go:'ozon/经营概览/商品分析',action:'看商品'})
 shops.forEach(s=>{
  if(s.errIndex>=.04)list.push({sev:'bad',icon:'ShieldCheck',title:`${s.short} 错误指数 ${ozPct(s.errIndex)} 超过 4% 免罚线`,desc:`${s.market} · 近 14 天卖家责任取消货件占比偏高`,go:'ozon/订单与履约/货件列表',action:'去处理'})
  else if(s.errIndex>=.03)list.push({sev:'warn',icon:'ShieldCheck',title:`${s.short} 错误指数 ${ozPct(s.errIndex)} 接近 4% 免罚线`,desc:`${s.market} · 关注取消与逾期货件`,go:'ozon/订单与履约/货件列表',action:'去处理'})
  const r=ozReport([s],n),drr=r.now.gmv?r.now.adSpend/r.now.gmv:0
  if(drr>.12)list.push({sev:'warn',icon:'Megaphone',title:`${s.short} ДРР ${ozPct(drr)} 高于 12% 关注线`,desc:`广告花费 ${ozMoney(r.now.adSpend)} ÷ 成交额 ${ozMoney(r.now.gmv)}，看广告活动是否值得继续`,go:'ozon/广告投放',action:'看广告'})
  if(s.keyExpire&&s.keyExpire<'2027-01-15')list.push({sev:'warn',icon:'Clock',title:`${s.short} API Key 将于 ${s.keyExpire} 到期`,desc:'Key 约 3 个月过期，到期前到平台店铺重新生成并更新授权',go:'公共/平台店铺',action:'去续期'})
 })
 list.sort((a,b)=>(a.sev==='bad'?0:1)-(b.sev==='bad'?0:1))
 // 未命中的检查项作为“巡检通过”回执，避免告警少时卡片留白
 const passed=[]
 if(!retTodo)passed.push({icon:'Inbox',title:'退货待决策 0 个',desc:'无待处理的 rFBS 退货决策'})
 if(!zero)passed.push({icon:'Box',title:'在售商品零库存 0 个',desc:'所有在售商品卡可售库存 > 0'})
 if(!badIdx)passed.push({icon:'TrendingUp',title:'价格指数无不利商品',desc:'没有指数 ≥ 1.30 的在售商品'})
 const hiErr=shops.map(s=>({s,v:s.errIndex||0})).sort((a,b)=>b.v-a.v)[0]
 if(hiErr&&hiErr.v<.03)passed.push({icon:'ShieldCheck',title:'各店错误指数均低于 3% 关注线',desc:`最高 ${esc(hiErr.s.short)} ${ozPct(hiErr.v)} · ${hiErr.s.market}`})
 const hiDrr=shops.map(s=>{const r=ozReport([s],n);return {s,v:r.now.gmv?r.now.adSpend/r.now.gmv:0}}).sort((a,b)=>b.v-a.v)[0]
 if(hiDrr&&hiDrr.v<=.12)passed.push({icon:'Megaphone',title:'各店 ДРР 均未超 12% 关注线',desc:`最高 ${esc(hiDrr.s.short)} ${ozPct(hiDrr.v)}`})
 const key=shops.filter(s=>s.keyExpire).sort((a,b)=>a.keyExpire<b.keyExpire?-1:1)[0]
 if(key&&key.keyExpire>='2027-01-15')passed.push({icon:'Clock',title:'API Key 均在有效期内',desc:`最早到期 ${esc(key.short)} ${key.keyExpire}`})
 return {list:list.slice(0,6),passed}
}
// 核心 KPI 大卡（可点击切换下方趋势）
function ozBizHeroCard(key,ico,color,rep){
 const m=OZ_KPI_META[key],v=rep.now[key],p=rep.prev[key]
 return `<button type="button" class="ozBizKpi${state.metric===key?' chosen':''}" style="--c:${color}" data-metric="${key}" title="${m.label} · 近 ${rep.daily.length} 天 vs 前 ${rep.daily.length} 天 · 点击切换下方趋势大图">
  <span class="ozBizKpiHead"><i class="ozBizIco">${icon(ico)}</i><small>${m.label}</small>${ozBizPill(v,p,m)}</span>
  <strong>${ozFmtKpi(v,m.type)}</strong>
  <span class="ozBizKpiFoot">${ozBizSpark(rep.daily.map(d=>d[key]),color)}<small>上期 ${ozFmtKpi(p,m.type)}</small></span>
 </button>`
}
// 静态 KPI 大卡（商品分析 / 流量分析顶部，不可点）
const ozBizStatCard=({ico,color,label,value,sub,pill})=>`<div class="ozBizKpi static" style="--c:${color}"><span class="ozBizKpiHead"><i class="ozBizIco">${icon(ico)}</i><small>${label}</small>${pill||''}</span><strong>${value}</strong>${sub?`<span class="ozBizStatSub">${sub}</span>`:''}</div>`
// 次级 KPI 小卡：带 key 的可点切换趋势，不带 key 的为快照 / 流量指标
function ozBizMini(c){
 const attrs=c.key?` data-metric="${c.key}" title="点击切换下方趋势大图"`:''
 const tag=c.key?'button type="button"':'div'
 return `<${tag} class="ozBizMini${c.key&&state.metric===c.key?' chosen':''}${c.hot?' isHot':''}" style="--c:${c.color||'#005bff'}"${attrs}>
  <span class="ozBizMiniHead"><i class="ozBizIco">${icon(c.icon||'ChartNoAxesCombined')}</i><small>${c.label}</small>${c.pill||''}</span>
  <strong>${c.value}</strong>${c.sub?`<em>${c.sub}</em>`:''}
 </${c.key?'button':'div'}>`
}
// 小倍数迷你图：柱 = 当日成交额，线 = 7 日移动均线（同一刻度，共享 Y 轴）
function ozBizMiniChart(vals,max,color){
 const n=vals.length,w=300,h=88,iw=w-4,ih=h-10,gap=iw/n,bw=Math.min(13,gap*.58)
 const bars=vals.map((v,i)=>{const cx=2+gap*(i+.5),bh=ih*Math.min(1,v/(max||1));return `<rect x="${(cx-bw/2).toFixed(1)}" y="${(8+ih-bh).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1,bh).toFixed(1)}" rx="2" fill="${OZ_BAR}"/>`}).join('')
 const ma=vals.map((_,i)=>{const s=vals.slice(Math.max(0,i-6),i+1);return s.reduce((a,b)=>a+b,0)/s.length})
 const pts=ma.map((v,i)=>`${(2+gap*(i+.5)).toFixed(1)},${(8+ih-ih*Math.min(1,v/(max||1))).toFixed(1)}`).join(' ')
 const lx=(2+gap*(n-.5)).toFixed(1),ly=(8+ih-ih*Math.min(1,ma[n-1]/(max||1))).toFixed(1)
 return `<svg class="ozBizChart" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="当日成交额柱状与 7 日均线">${bars}<polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/><circle cx="${lx}" cy="${ly}" r="2.6" fill="${color}"/></svg>`
}
// 多店铺走势：每店一张小倍数图（柱 + 7 日均线，共享 Y 轴），避免多线折线糊在一起
function ozBizShopTrends(shops,n){
 if(shops.length<2)return ''
 const items=shops.map((s,idx)=>({s,idx,r:ozReport([s],n)})).sort((a,b)=>b.r.now.gmv-a.r.now.gmv)
 const list=items.slice(0,6),max=Math.max(...list.flatMap(x=>x.r.daily.map(d=>d.gmv)),1)
 return `<article class="card"><div class="between"><h3><i class="ozAdH" style="--c:#005bff">${icon('ChartNoAxesCombined')}</i>各店铺成交额走势 <small>柱 = 当日成交额，线 = 7 日移动均线 · 小倍数图共享 Y 轴 · 每店近 ${n} 天 · 点击只看该店</small></h3><small>按成交额排序${items.length>6?` · 展示前 6 家，共 ${items.length} 家`:''}</small></div>
 <div class="ozBizTrends" style="grid-template-columns:repeat(${Math.min(list.length,3)},minmax(0,1fr))">${list.map(({s,r},i)=>`
  <button type="button" class="ozBizTrend${state.shop===s.name?' chosen':''}" data-act="ozBizScope" data-key="shop:${s.i}" title="${esc(s.name)} · 点击只看这家店">
   <span class="ozBizTrendH"><i class="ozDot" style="background:${AD_COLORS[i%AD_COLORS.length]}"></i><b>${esc(s.short)}</b><small>${esc(s.code)} · ${esc(s.scheme)}</small>${ozBizPill(r.now.gmv,r.prev.gmv)}</span>
   ${ozBizMiniChart(r.daily.map(d=>d.gmv),max,AD_COLORS[i%AD_COLORS.length])}
   <span class="ozBizTrendF"><b>${ozMoney(r.now.gmv)}</b><small>${r.daily[0].day} – ${r.daily[r.daily.length-1].day}</small></span>
  </button>`).join('')}</div></article>`
}
// 店铺对比矩阵：按国家分组、含排名、占比条、环比、状态灯与下钻
function ozBizShopMatrix(shops,n){
 const totalGmv=ozReport(shops,n).now.gmv||1
 const rows=shops.map(s=>{const r=ozReport([s],n);return {s,now:r.now,prev:r.prev}}).sort((a,b)=>b.now.gmv-a.now.gmv)
 const maxGmv=Math.max(...rows.map(x=>x.now.gmv),1)
 const body=rows.map(({s,now,prev},i)=>{
  const drr=now.gmv?now.adSpend/now.gmv:0
  const tone=s.errIndex>=.04||(prev.gmv&&now.gmv/prev.gmv-1<=-.1)?'bad':(s.errIndex>=.03||drr>.12)?'warn':'ok'
  const toneTxt={bad:'需处理',warn:'需关注',ok:'健康'}[tone]
  return `<tr>
   <td><span class="ozBizRank${i<3?' top':''}">${i+1}</span><button type="button" class="ozBizShopLink" data-act="ozBizScope" data-key="shop:${s.i}" title="点击只看这家店">${ozShopCell(s.i)}</button><small>${esc(s.owner)} · ${esc(s.market)} · ${esc(s.scheme)}</small></td>
   <td class="num"><b>${ozMoney(now.gmv)}</b>${ozBar(now.gmv,maxGmv)}<small>占比 ${ozPct(now.gmv/totalGmv)} ${ozBizPill(now.gmv,prev.gmv)}</small></td>
   <td class="num">${ozNum(now.orders)}</td>
   <td class="num">${ozMoney(now.aov)}</td>
   <td class="num">${ozMoney(now.adSpend)}</td>
   <td class="num">${now.adSpend?now.roas.toFixed(2):'—'}</td>
   <td class="num">${now.gmv?ozPct(drr):'—'}</td>
   <td class="num">${ozPct(now.cancelRate)}<small>退货 ${ozPct(now.returnRate)}</small></td>
   <td class="num"><b>${ozMoney(now.revenue)}</b></td>
   <td class="num"><div class="ozIdxCell">${ozPct(s.errIndex||0)}${ozBar(s.errIndex||0,.06,ozErrCls(s.errIndex||0))}</div></td>
   <td><span class="ozBizHealth ${tone}"><i></i>${toneTxt}</span></td>
  </tr>`
 }).join('')
 const totOrders=rows.reduce((a,x)=>a+x.now.orders,0),totAd=rows.reduce((a,x)=>a+x.now.adSpend,0),totRev=rows.reduce((a,x)=>a+x.now.revenue,0)
 const tot=`<tr><td><span class="ozBizRank">Σ</span><b>合计 · ${rows.length} 家</b><small>${shops.length>1?'与顶部范围一致':'当前仅 1 家店铺'}</small></td>
  <td class="num"><b>${ozMoney(totalGmv)}</b><small>占比 100.0%</small></td><td class="num">${ozNum(totOrders)}</td>
  <td class="num">${ozMoney(totOrders?totalGmv/totOrders:0)}</td>
  <td class="num">${ozMoney(totAd)}</td><td class="num">—</td><td class="num">—</td>
  <td class="num"><b>${ozMoney(totRev)}</b></td><td class="num">—</td><td>—</td></tr>`
 return `<article class="card"><div class="between"><h3><i class="ozAdH" style="--c:#005bff">${icon('Store')}</i>店铺对比 <small>按成交额降序 · 状态灯规则见页脚 · 点店铺名只看该店</small></h3>${link('ozon/经营概览/经营分析','多店对比分析 →','text ozOvLink')}</div>
 <div class="wrap ozBizTbl"><table><thead><tr>${['店铺 / 国家 / 模式','成交额','订单','客单价','广告花费','ROAS','ДРР','取消率 / 退货率','应计净额','错误指数','健康'].map(h=>`<th class="${h==='店铺 / 国家 / 模式'?'':'num'}">${h}</th>`).join('')}</tr></thead><tbody>${body}</tbody>${rows.length>1?`<tfoot>${tot}</tfoot>`:''}</table></div>
 <p class="hintTxt">状态灯：错误指数 ≥ 4% 免罚线或成交额环比下滑 ≥ 10% → 需处理；错误指数 ≥ 3% 或 ДРР &gt; 12% → 需关注；其余健康。错误指数为 14 天滚动值；ROAS = 广告成交额 ÷ 广告花费；ДРР = 广告花费 ÷ 成交额。</p></article>`
}
// 利润瀑布：成交额 → 退款 → 费用 → 应计净额 → 广告 → 采购 → 预估利润
function ozBizWaterfall(steps){
 const W=560,H=268,L=8,R=8,T=30,B=44,iw=W-L-R,ih=H-T-B
 const max=Math.max(...steps.map(s=>s.value),1),y=v=>T+ih-ih*v/max
 const slot=iw/steps.length,bw=Math.min(46,slot*.5)
 let run=0
 const levels=steps.map(s=>{if(s.kind==='total'){run=s.value;return run}if(s.kind==='minus'){run-=s.value;return run}return run})
 const bars=steps.map((s,i)=>{
  const top=s.kind==='minus'?levels[i]+s.value:levels[i],bot=s.kind==='minus'?levels[i]:0
  const x=L+slot*i+(slot-bw)/2,y1=y(top),y2=y(bot)
  const fill=s.kind==='minus'?'#e2796c':s.kind==='final'?'#0e9384':'#5b8def'
  return `<g><rect x="${x.toFixed(1)}" y="${y1.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(2,y2-y1).toFixed(1)}" rx="4" fill="${fill}"><title>${esc(s.name)} · ${(s.kind==='minus'?'−':'')+ozMoney(s.value)}</title></rect><text x="${(x+bw/2).toFixed(1)}" y="${(y1-7).toFixed(1)}" text-anchor="middle" class="ozWfV">${(s.kind==='minus'?'−':'')+ozMoney(s.value)}</text><text x="${(x+bw/2).toFixed(1)}" y="${H-24}" text-anchor="middle" class="ozWfL">${esc(s.name)}</text></g>`
 }).join('')
 const conns=steps.slice(0,-1).map((s,i)=>{const x1=L+slot*i+(slot+bw)/2,x2=L+slot*(i+1)+(slot-bw)/2,yl=y(levels[i]).toFixed(1);return `<line x1="${x1.toFixed(1)}" x2="${x2.toFixed(1)}" y1="${yl}" y2="${yl}" stroke="#b9c0d4" stroke-dasharray="3 3"/>`}).join('')
 return `<svg class="ozWf" viewBox="0 0 ${W} ${H}" role="img" aria-label="从成交额到预估利润瀑布图"><line x1="${L}" x2="${W-R}" y1="${T+ih}" y2="${T+ih}" stroke="#e1e5f0"/>${conns}${bars}<text x="${L}" y="${H-6}" class="ozWfNote">蓝 = 阶段结果 · 红 = 扣减项 · 绿 = 预估利润（与右侧公式链同源）</text></svg>`
}
// 帕累托：柱 = 商品成交额（左轴），线 = 累计占比（右轴 0–100%）
function ozBizPareto(items){
 const W=1080,H=280,L=66,R=52,T=26,B=36,n=items.length
 const iw=W-L-R,ih=H-T-B,max=Math.max(...items.map(x=>x.value),1),total=items.reduce((a,x)=>a+x.value,0)||1
 let cum=0;const cums=items.map(x=>{cum+=x.value;return cum/total})
 const slot=iw/n,bw=Math.min(46,slot*.5),y=v=>T+ih-ih*v/max,yc=p=>T+ih-ih*p
 const grid=[0,.25,.5,.75,1].map(t=>`<line x1="${L}" x2="${L+iw}" y1="${(T+ih-ih*t).toFixed(1)}" y2="${(T+ih-ih*t).toFixed(1)}" stroke="#e9ebf3" stroke-dasharray="4 4"/><text x="${L-8}" y="${(T+ih-ih*t+4).toFixed(1)}" text-anchor="end" class="ozWfA">${ozMoney(max*t)}</text><text x="${L+iw+8}" y="${(T+ih-ih*t+4).toFixed(1)}" text-anchor="start" class="ozWfA">${Math.round(t*100)}%</text>`).join('')
 const bars=items.map((x,i)=>{const cx=L+slot*(i+.5),by=y(x.value),lb=x.name.length>7?x.name.slice(0,7)+'…':x.name;return `<g><rect x="${(cx-bw/2).toFixed(1)}" y="${by.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(2,T+ih-by).toFixed(1)}" rx="3" fill="${x.color}"><title>#${i+1} ${esc(x.name)} · ${ozMoney(x.value)} · 占成交额 ${ozPct(x.value/total)} · 累计 ${ozPct(cums[i])}</title></rect><text x="${cx.toFixed(1)}" y="${(H-14).toFixed(1)}" text-anchor="middle" class="ozWfA">${esc(lb)}</text></g>`}).join('')
 const pts=cums.map((p,i)=>`${(L+slot*(i+.5)).toFixed(1)},${yc(p).toFixed(1)}`).join(' ')
 const dots=cums.map((p,i)=>`<circle cx="${(L+slot*(i+.5)).toFixed(1)}" cy="${yc(p).toFixed(1)}" r="3.2" fill="#fff" stroke="#005bff" stroke-width="1.8"><title>累计 ${ozPct(p)}</title></circle>`).join('')
 return `<svg class="ozBizPareto" viewBox="0 0 ${W} ${H}" role="img" aria-label="商品成交额帕累托图">${grid}${bars}<polyline points="${pts}" fill="none" stroke="#005bff" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>${dots}</svg>`
}

function ozBizOverview(shops){
 const n=ozBizDays(),rep=ozReport(shops,n),now=rep.now,prev=rep.prev
 const countries=ozBizCountries(shops,n)
 const tr=ozTraffic(shops,n),pf=ozFinProfit(shops,n)
 const selKey=OZ_KPI_META[state.metric]?state.metric:'gmv'
 const onShelf=ozDb.products.filter(p=>shops.some(s=>s.i===p.shop)&&p.audit==='已上架')
 const posts=ozDb.postings.filter(p=>shops.some(s=>s.i===p.shop))
 const overdue=posts.filter(p=>p.overdue).length,pendingP=posts.filter(p=>['awaiting_packaging','awaiting_approve'].includes(p.status)).length
 const retTodo=ozDb.returns.filter(r=>shops.some(s=>s.i===r.shop)&&r.status==='待决策').length
 const feeRate=now.gmv?now.fees/now.gmv:0,feeRatePrev=prev.gmv?prev.fees/prev.gmv:0
 const owners=[...new Set(shops.map(s=>s.owner))].length
 const head=title('Ozon · 经营总览',`近 ${n} 天 · ${shops.length} 家店铺 · ${countries.length} 个国家 · ${owners} 个主体 · 结算币种 RUB (₽) · 指标与广告投放 / 财务对账同源`,ozDaysSeg(n)+ozBizScopeChip())
 // 1) 核心 KPI 大卡
 const hero=`<div class="ozBizKpis">${ozBizHeroCard('gmv','ShoppingCart','#005bff',rep)}${ozBizHeroCard('orders','PackageCheck','#0e9384',rep)}${ozBizHeroCard('aov','ReceiptText','#7a5af8',rep)}${ozBizHeroCard('revenue','Wallet','#e08a1e',rep)}</div>`
 // 2) 次级 KPI 四组（流量与转化 / 广告投放 / 履约与售后 / 费用与盈利）
 const groups=[
  {title:'流量与转化',ico:'MousePointerClick',color:'#005bff',note:'搜索词归因 · 需 Premium Pro',cells:[
   {label:'搜索曝光',icon:'Search',color:'#005bff',value:ozNum(tr.tot.imp),sub:`搜索成交额 ${ozMoney(tr.tot.gmv)}`},
   {label:'搜索点击',icon:'MousePointerClick',color:'#005bff',value:ozNum(tr.tot.clicks),sub:'搜索词在结果页被点击次数'},
   {label:'CTR',icon:'TrendingUp',color:'#005bff',value:ozPct(tr.tot.ctr),sub:'搜索点击 ÷ 搜索曝光'},
   {label:'点击→下单',icon:'ShoppingCart',color:'#005bff',value:ozPct(tr.tot.cvr),sub:`搜索下单 ${ozNum(tr.tot.orders)} 单`}
  ]},
  {title:'广告投放',ico:'Megaphone',color:'#6f5bf0',note:'Performance API',cells:[
   {key:'adSpend',label:'广告花费',icon:'Megaphone',color:'#6f5bf0',value:ozMoney(now.adSpend),pill:ozBizPill(now.adSpend,prev.adSpend)},
   {key:'adRevenue',label:'广告成交额',icon:'ShoppingCart',color:'#6f5bf0',value:ozMoney(now.adRevenue),pill:ozBizPill(now.adRevenue,prev.adRevenue)},
   {key:'roas',label:'ROAS',icon:'Scale',color:'#6f5bf0',value:now.roas.toFixed(2),pill:ozBizPill(now.roas,prev.roas),sub:'广告成交额 ÷ 广告花费'},
   {key:'drr',label:'ДРР',icon:'TrendingUp',color:'#6f5bf0',value:ozPct(now.drr),pill:ozBizPill(now.drr,prev.drr,{pp:1,badUp:1}),sub:'广告花费 ÷ 成交额'}
  ]},
  {title:'履约与售后',ico:'PackageCheck',color:'#0e9384',note:'比率看周期 · 件数为当前快照',cells:[
   {key:'cancelRate',label:'取消率',icon:'PackageCheck',color:'#0e9384',value:ozPct(now.cancelRate),pill:ozBizPill(now.cancelRate,prev.cancelRate,{pp:1,badUp:1}),sub:`取消 ${ozNum(now.cancels)} 单`},
   {key:'returnRate',label:'退货率',icon:'Inbox',color:'#0e9384',value:ozPct(now.returnRate),pill:ozBizPill(now.returnRate,prev.returnRate,{pp:1,badUp:1}),sub:`退货 ${ozNum(now.returns)} 单`},
   {label:'逾期货件',icon:'Clock',color:'#d0453a',value:ozNum(overdue)+' 件',sub:overdue?'已逾期 · 会抬高错误指数':'无逾期',hot:overdue>0},
   {label:'待处理货件',icon:'ListChecks',color:'#0e9384',value:ozNum(pendingP)+' 件',sub:`退货待决策 ${retTodo} 个`}
  ]},
  {title:'费用与盈利',ico:'Wallet',color:'#e08a1e',note:'费用率 = Ozon 费用 ÷ 成交额',cells:[
   {key:'fees',label:'Ozon 费用',icon:'ReceiptText',color:'#e08a1e',value:ozMoney(now.fees),pill:ozBizPill(now.fees,prev.fees,{badUp:1})},
   {label:'费用率',icon:'Scale',color:'#e08a1e',value:ozPct(feeRate),pill:ozBizPill(feeRate,feeRatePrev,{pp:1,badUp:1})},
   {label:'预估利润',icon:'CircleDollarSign',color:'#e08a1e',value:ozMoney(pf.profit),pill:ozBizPill(pf.profit,pf.profitPrev),sub:`利润率 ${ozPct(pf.margin)}`},
   {label:'结算余额',icon:'Landmark',color:'#e08a1e',value:ozMoney(now.balance),sub:`${shops.length} 家店余额快照`}
  ]}
 ]
 const groupsHtml=`<div class="ozBizGroups">${groups.map(g=>`<article class="card ozBizGroup" style="--c:${g.color}"><div class="ozBizGroupH"><i class="ozAdH">${icon(g.ico)}</i>${g.title}<small>${g.note}</small></div><div class="ozBizMinis">${g.cells.map(ozBizMini).join('')}</div></article>`).join('')}</div>`
 // 3) 主趋势图（点 GMV / KPI 卡切换指标）
 const meta=OZ_KPI_META[selKey],fmt=v=>ozFmtKpi(v,meta.type),yFmt=ozAxisFmt(meta.type)
 const labels=rep.daily.map(d=>d.day)
 const mainSeries=[
  {name:`本期${meta.label}`,values:rep.daily.map(d=>d[selKey]),type:'bar',color:OZ_BAR,fmt},
  {name:`上期${meta.label}`,values:rep.prevDaily.map(d=>d[selKey]),type:'line',color:'#b4bcd1',dash:true,fmt}
 ]
 if(selKey==='gmv')mainSeries.push({name:'订单数',values:rep.daily.map(d=>d.orders),type:'line',axis:'right',color:OZ_BLUE,area:true,fmt:v=>ozNum(v)+' 单'})
 else if(selKey==='adSpend')mainSeries.push({name:'广告成交额',values:rep.daily.map(d=>d.adRevenue),type:'line',axis:'right',color:OZ_BLUE,area:true,fmt:ozMoney})
 const combo=adChart({w:1080,height:300,aria:`${meta.label}趋势 · 近 ${n} 天`,gid:'ozd',yFmt,y2Fmt:selKey==='adSpend'?ozMoney:ozNum,labels,series:mainSeries})
 const trendCard=`<article class="card"><div class="between"><h3><i class="ozAdH" style="--c:#005bff">${icon('ChartNoAxesCombined')}</i>${meta.label}趋势 <small>近 ${n} 天 · 柱 = 本期当日，虚线 = 上期 · 点上方 KPI 卡片切换指标 · 悬停看每日明细</small></h3><small>本期 ${fmt(now[selKey])}　·　上期 ${fmt(prev[selKey])}　·　环比 ${ozBizPill(now[selKey],prev[selKey],meta)}</small></div>${combo}</article>`
 // 4) 国家摘要 + 经营漏斗（同行等高）
 const totalGmv=countries.reduce((a,c)=>a+c.now.gmv,0)||1,maxC=Math.max(...countries.map(c=>c.now.gmv),1)
 const countryCard=`<article class="card"><div class="between"><h3><i class="ozAdH" style="--c:#0e9384">${icon('Globe')}</i>国家经营摘要 <small>按市场聚合 · 点国家只看该国</small></h3><small>${countries.length} 个国家</small></div>
 <div class="ozBizCountries">${countries.map(c=>{
  const drr=c.now.gmv?c.now.adSpend/c.now.gmv:0
  return `<article class="ozBizCountry${state.market===c.market?' chosen':''}">
   <button type="button" class="ozBizCountryH" data-act="ozBizScope" data-key="market:${esc(c.market)}" title="只看${esc(c.market)}"><i class="ozBizFlag">${esc(c.code||'--')}</i><b>${esc(c.market)}</b><small>${c.shops.length} 店 · ${c.owners} 主体</small>${icon('ChevronRight',15)}</button>
   <div class="ozBizCountryVal"><strong>${ozMoney(c.now.gmv)}</strong>${ozBizPill(c.now.gmv,c.prev.gmv)}</div>
   <div class="ozBizCountryBar"><i style="width:${(100*c.now.gmv/maxC).toFixed(1)}%"></i></div>
   <dl class="ozBizCountryMeta">
    <div><dt>占比</dt><dd>${ozPct(c.now.gmv/totalGmv)}</dd></div><div><dt>订单</dt><dd>${ozNum(c.now.orders)}</dd></div>
    <div><dt>客单价</dt><dd>${ozMoney(c.now.aov)}</dd></div><div><dt>ДРР</dt><dd>${ozPct(drr)}</dd></div>
    <div><dt>退货率</dt><dd>${ozPct(c.now.returnRate)}</dd></div><div><dt>在售商品</dt><dd>${ozNum(c.onShelf)}</dd></div>
   </dl>
  </article>`}).join('')}</div>
 <p class="hintTxt">国家 = 店铺的站点市场字段（RU 俄罗斯 / KZ 哈萨克斯坦）；跨境电商统一 RUB 结算，同一站点可由不同主体开店。Σ国家成交额 = 汇总成交额 ${ozMoney(totalGmv)}。</p></article>`
 const funnel=ozFunnel([
  {name:'搜索曝光',v:tr.tot.imp,fmt:ozNum,color:'#005bff',tip:'搜索词在搜索结果页被展示的次数（/v1/search-queries/top-russian）'},
  {name:'搜索点击',v:tr.tot.clicks,fmt:ozNum,color:'#3182d6',rateName:'CTR',tip:'搜索点击 ÷ 搜索曝光'},
  {name:'搜索下单',v:tr.tot.orders,fmt:ozNum,color:'#10987a',rateName:'点击→下单',tip:'搜索归因订单数 ÷ 搜索点击'}
 ],`漏斗只放同量纲的曝光 / 点击 / 下单；同期<b>搜索成交额 ${ozMoney(tr.tot.gmv)}</b>，占店铺成交额 ${ozPct(now.gmv?tr.tot.gmv/now.gmv:0)}（近 ${n} 天，搜索词归因）。未订阅 Premium Pro 时搜索词接口不可用，本页为演示样本。`)
 const funnelCard=`<article class="card"><div class="between"><h3><i class="ozAdH" style="--c:#005bff">${icon('Filter')}</i>经营漏斗 <small>搜索词归因 · 近 ${n} 天 · 悬停看口径</small></h3>${link('ozon/经营概览/流量分析','流量分析 →','text ozOvLink')}</div>${funnel}</article>`
 // 5) 费用构成 + 每日订单
 const costAll=[['销售佣金',now.commission],['物流服务',now.logistics],['退货相关',now.returnFee],['仓储 / 放置',now.storage],['收单手续费',now.acquiring],['其他服务',now.other]].map(([name,value],i)=>({name,value,color:AD_COLORS[i%AD_COLORS.length]}))
 const costDonut=ozDonut(costAll,ozPct(now.gmv?now.fees/now.gmv:0),'费用占成交额')
 const costCard=`<article class="card"><div class="between"><h3><i class="ozAdH" style="--c:#e08a1e">${icon('ReceiptText')}</i>费用构成 <small>占成交额比例 · 正向计算</small></h3><span class="ozBizLinks">${link('ozon/财务对账/利润分析','利润分析 →','text ozOvLink')}${link('ozon/财务对账/应计明细','应计明细 →','text ozOvLink')}</span></div>
 ${costDonut}
 <p class="hintTxt">成交额 ${ozMoney(now.gmv)} − 退款本金 ${ozMoney(now.refund)} − Ozon 费用合计 ${ozMoney(now.fees)}＝ 应计净额 <b>${ozMoney(now.revenue)}</b>；广告花费 ${ozMoney(now.adSpend)} 与采购成本另计，预估利润 ${ozMoney(pf.profit)}。</p></article>`
 const orderChart=adChart({w:600,height:286,aria:'每日订单与取消 / 退货',gid:'ozo',yFmt:ozNum,y2Fmt:ozNum,labels,series:[
  {name:'订单数',values:rep.daily.map(d=>d.orders),type:'bar',color:OZ_BAR,fmt:v=>ozNum(v)+' 单'},
  {name:'取消单',values:rep.daily.map(d=>d.cancels),type:'line',axis:'right',color:'#d54b59',fmt:v=>ozNum(v)+' 单'},
  {name:'退货单',values:rep.daily.map(d=>d.returns),type:'line',axis:'right',color:'#e9853c',fmt:v=>ozNum(v)+' 单'}
 ]})
 const orderCard=`<article class="card"><div class="between"><h3><i class="ozAdH" style="--c:#005bff">${icon('ClipboardList')}</i>每日订单与取消 / 退货 <small>近 ${n} 天 · 柱 = 订单数，线 = 取消单与退货单（右轴）</small></h3><span class="ozBizLinks">${link('ozon/订单与履约/履约总览','履约总览 →','text ozOvLink')}</span></div>${orderChart}</article>`
 // 6) 商品成交额排行 + 值得关注（同行等高）
 const prodAll=ozProductGmv(shops,n).filter(x=>x.gmv>0).sort((a,b)=>b.gmv-a.gmv)
 const prodTop=prodAll.slice(0,8),prodTopGmv=prodTop.reduce((a,x)=>a+x.gmv,0),prodAllGmv=prodAll.reduce((a,x)=>a+x.gmv,0)
 const prodBars=adHBar(prodTop.map(({p,shop,gmv,gmvPrev},i)=>({label:esc(p.name),value:gmv,color:AD_COLORS[i%AD_COLORS.length],plain:`${p.name} · ${ozShop(shop.i).short} · 占比 ${ozPct(now.gmv?gmv/now.gmv:0)} · 较上期 ${signed(change(gmv,gmvPrev))}`})),ozMoney,8)
 const prodFoot=`<div class="ozBizFnFoot"><div><small>TOP ${prodTop.length} 占成交额</small><b>${ozPct(now.gmv?prodTopGmv/now.gmv:0)}</b></div><div><small>其余 ${Math.max(0,prodAll.length-prodTop.length)} 个有成交商品占</small><b>${ozPct(now.gmv?Math.max(0,prodAllGmv-prodTopGmv)/now.gmv:0)}</b></div><div><small>有成交商品卡</small><b>${prodAll.length} 个</b></div></div>`
 const prodCard=`<article class="card"><div class="between"><h3><i class="ozAdH" style="--c:#7a5af8">${icon('ShoppingBag')}</i>商品成交额排行 <small>TOP ${prodTop.length} · 近 ${n} 天 · 悬停看占比与环比</small></h3>${link('ozon/经营概览/商品分析','商品分析 →','text ozOvLink')}</div>${prodBars}${prodFoot}
 <p class="hintTxt">成交额按商品卡 share 归一分配店铺 GMV，与商品分析 / 经营分析同源；TOP${prodTop.length} 合计占 ${ozPct(now.gmv?prodTopGmv/now.gmv:0)}。</p></article>`
 const {list:alerts,passed}=ozBizAlerts(shops,n)
 const fill=passed.slice(0,Math.max(0,4-alerts.length))
 const alertCard=`<article class="card ozBizAlerts"><div class="between"><h3><i class="ozAdH" style="--c:#d0453a">${icon('TriangleAlert')}</i>值得关注 <small>规则触发的异常与待办 · 点击直达处理页</small></h3><small>${alerts.length?alerts.length+' 项待处理':'全部正常'}</small></div><div class="ozBizAlertList">${
  alerts.map(a=>`<div class="ozBizAlert ${a.sev}"><i class="ozBizAlertIco">${icon(a.icon)}</i><div><b>${esc(a.title)}</b><small>${esc(a.desc)}</small></div><button type="button" class="ozBizAlertOp" data-go="${a.go}"${a.ozv?` data-ozv="${a.ozv}"`:''}>${a.action} →</button></div>`).join('')
 }${fill.map(p=>`<div class="ozBizAlert ok"><i class="ozBizAlertIco">${icon('CircleCheck')}</i><div><b>${p.title}</b><small>${p.desc}</small></div></div>`).join('')}</div>
 <p class="hintTxt">绿色行 = 已通过的检查项；每类异常只列前 6 项，阈值均为演示口径。</p></article>`
 return `<div class="ozDash ozBiz">${head}${ozBizSignal(shops,n,rep,countries)}${hero}${groupsHtml}${trendCard}${ozBizShopMatrix(shops,n)}${ozBizShopTrends(shops,n)}
 <div class="ozBizRow ozBizRow--geo">${countryCard}${funnelCard}</div>
 <div class="ozBizRow">${costCard}${orderCard}</div>
 <div class="ozBizRow">${prodCard}${alertCard}</div>
 <p class="hintTxt">口径：成交额 / 订单 / 取消 / 退货 / 广告花费 / Ozon 费用来自 ozDaily() 日序列汇总（与广告投放 14 天合计、财务对账同源）；应计净额 = 成交额 − 退款本金 − 六类费用；预估利润 = 应计净额 − 广告花费 − 采购成本；搜索流量来自 ozTraffic() 搜索词归因（需 Premium Pro）；待授权店不进入任何统计。状态灯与「值得关注」为演示阈值。</p></div>`
}

// ============ 经营分析：利润瀑布 · 增量拆解 · 多店走势 · 多店对比 · 类目/国家/周度 ============
const OZ_MC_METRICS={
 gmv:{label:'成交额',type:'money',agg:'sum'},
 orders:{label:'订单数',type:'count',agg:'sum'},
 aov:{label:'客单价',type:'money'},
 adSpend:{label:'广告花费',type:'money',agg:'sum'},
 roas:{label:'ROAS',type:'ratio'},
 drr:{label:'ДРР',type:'pct',badUp:1,pp:1},
 cancelRate:{label:'取消率',type:'pct',badUp:1,pp:1},
 returnRate:{label:'退货率',type:'pct',badUp:1,pp:1},
 revenue:{label:'应计净额',type:'money',agg:'sum'}
}
const ozMcVal=(v,m)=>m.type==='money'?ozMoney(v):m.type==='pct'?ozPct(v):m.type==='ratio'?Number(v||0).toFixed(2):ozNum(v)
const ozCat1=p=>(p.cat||'其他').split(' / ')[0]
const ozCat2=p=>{const a=(p.cat||'其他').split(' / ');return a[1]||a[0]}
// 增量贡献：Δ = 本期 − 上期，pp = Δ ÷ 上期合计
function ozBizContrib(rows,prevTotal){
 const max=Math.max(...rows.map(r=>Math.abs(r.delta)),1)
 return `<div class="ozBizContrib">${rows.map(r=>`<div class="ozBizContribRow" title="${esc(r.name)} · 本期 ${ozMoney(r.cur)} · 上期 ${ozMoney(r.prev)}"><span class="ozBizContribLb">${esc(r.name)}</span><div class="ozBizContribTrack"><i class="${r.delta>=0?'up':'down'}" style="width:${Math.max(3,100*Math.abs(r.delta)/max).toFixed(1)}%"></i></div><b class="${r.delta>=0?'up':'down'}">${ozBizSigned(r.delta)}</b><small>${r.delta>=0?'+':'−'}${(prevTotal?Math.abs(r.delta/prevTotal)*100:0).toFixed(1)}pp</small></div>`).join('')}</div>`
}
// 按 keyFn 聚合商品成交额（本期 / 上期）
function ozBizGroupProd(prod,keyFn){
 const m={}
 prod.forEach(({p,gmv,gmvPrev})=>{const k=keyFn(p);m[k]=m[k]||{name:k,cur:0,prev:0};m[k].cur+=gmv;m[k].prev+=gmvPrev})
 return Object.values(m).map(c=>({...c,delta:c.cur-c.prev}))
}
function ozBizWeeks(shops){
 const ids=shops.map(s=>s.i),rows=ozDaily().filter(r=>ids.includes(r.shop)),out=[]
 for(let w=0;w<Math.floor(OZ_HIST/7);w++){
  const hi=OZ_HIST-w*7,lo=hi-7
  out.push({w,from:ozDay(lo-(OZ_HIST-1)),to:ozDay(hi-1-(OZ_HIST-1)),v:ozAggValues(rows.filter(r=>r.d>=lo&&r.d<hi))})
 }
 return out
}
// 类目 × 店铺矩阵（二级类目为行、店铺为列，成交额 + 占比 + 环比 + 增量）
function ozBizCatMatrix(shops,prod,n){
 const cats=[...new Set(prod.map(({p})=>ozCat2(p)))]
 const rows=cats.map(name=>{
  const items=prod.filter(({p})=>ozCat2(p)===name)
  const cur=items.reduce((a,x)=>a+x.gmv,0),prev=items.reduce((a,x)=>a+x.gmvPrev,0)
  const byShop={};items.forEach(({p,shop,gmv})=>{byShop[shop.i]=(byShop[shop.i]||0)+gmv})
  const cat1=items.length?ozCat1(items[0].p):''
  return {name,cat1,cur,prev,delta:cur-prev,byShop}
 }).filter(r=>r.cur>0||r.prev>0).sort((a,b)=>b.cur-a.cur)
 const total=rows.reduce((a,r)=>a+r.cur,0)||1,maxC=Math.max(...rows.map(r=>r.cur),1)
 const pg=ozPage(rows,10)
 const sortedShops=shops.slice().sort((a,b)=>ozReport([b],n).now.gmv-ozReport([a],n).now.gmv)
 const head=`<tr><th>二级类目 / 一级</th>${sortedShops.map(s=>`<th class="num">${esc(s.short)}</th>`).join('')}<th class="num">合计</th><th class="num">占比</th><th class="num">上期</th><th class="num">环比</th><th class="num">增量</th></tr>`
 const body=pg.rows.map(r=>{
  const cells=sortedShops.map(s=>{const v=r.byShop[s.i]||0;return `<td class="num">${v?`${ozMoney(v)}<small>占该店 ${ozPct(v/(ozReport([s],n).now.gmv||1))}</small>`:'<span class="muted">—</span>'}</td>`}).join('')
  return `<tr><td><b>${esc(r.name)}</b><small>${esc(r.cat1)}</small></td>${cells}<td class="num"><b>${ozMoney(r.cur)}</b>${ozBar(r.cur,maxC)}</td><td class="num">${ozPct(r.cur/total)}</td><td class="num">${ozMoney(r.prev)}</td><td class="num">${ozBizPill(r.cur,r.prev)}</td><td class="num"><b class="${r.delta>=0?'up':'down'}">${ozBizSigned(r.delta)}</b></td></tr>`
 }).join('')
 const shopTot=sortedShops.map(s=>`<td class="num">${ozMoney(ozReport([s],n).now.gmv)}</td>`).join('')
 const foot=`<tr><td><b>合计 · ${rows.length} 个二级类目</b><small>${sortedShops.length} 家店铺</small></td>${shopTot}<td class="num"><b>${ozMoney(total)}</b></td><td class="num">100.0%</td><td class="num">—</td><td class="num">—</td><td class="num">—</td></tr>`
 return `<div class="wrap ozBizTbl"><table><thead>${head}</thead><tbody>${body}</tbody><tfoot>${foot}</tfoot></table></div>${ozPager(pg)}`
}
function ozBizAnalysis(shops){
 const n=ozBizDays(),rep=ozReport(shops,n),now=rep.now,prev=rep.prev
 const prod=ozProductGmv(shops,n),pf=ozFinProfit(shops,n)
 const countries=ozBizCountries(shops,n)
 const owners=[...new Set(shops.map(s=>s.owner))].length
 const head=title('Ozon · 经营分析',`近 ${n} 天 · ${shops.length} 家店铺 · ${countries.length} 个国家 · ${owners} 个主体 · 利润拆解 / 增量归因 / 多店走势 / 类目 × 店铺（与经营总览同源）`,ozDaysSeg(n)+ozBizScopeChip())
 // 1) 从成交额到预估利润：公式链 + 瀑布图 + 逐项环比表
 const chainRows=[
  ['成交额',now.gmv,prev.gmv,'+'],
  ['退款本金',now.refund,prev.refund,'−'],
  ['Ozon 费用（六类）',now.fees,prev.fees,'−'],
  ['应计净额',now.revenue,prev.revenue,'='],
  ['广告花费',now.adSpend,prev.adSpend,'−'],
  ['采购成本（折算）',pf.cogs,pf.cogsPrev,'−'],
  ['预估利润',pf.profit,pf.profitPrev,'=']
 ]
 const eq=`<div class="ozFinFlowEq"><span>成交额 <b>${ozMoney(now.gmv)}</b></span><i>−</i><span>退款本金 <b>${ozMoney(now.refund)}</b></span><i>−</i><span>Ozon 费用 <b>${ozMoney(now.fees)}</b></span><i>=</i><span>应计净额 <b>${ozMoney(now.revenue)}</b></span><i>−</i><span>广告花费 <b>${ozMoney(now.adSpend)}</b></span><i>−</i><span>采购成本 <b>${ozMoney(pf.cogs)}</b></span><span class="key ozFinFlowKey"><i>=</i>预估利润 <b>${ozMoney(pf.profit)}</b></span></div>`
 const wf=ozBizWaterfall([
  {name:'成交额',value:now.gmv,kind:'total'},
  {name:'退款本金',value:now.refund,kind:'minus'},
  {name:'Ozon 费用',value:now.fees,kind:'minus'},
  {name:'应计净额',value:now.revenue,kind:'total'},
  {name:'广告花费',value:now.adSpend,kind:'minus'},
  {name:'采购成本',value:pf.cogs,kind:'minus'},
  {name:'预估利润',value:pf.profit,kind:'final'}
 ])
 const chainTable=`<div class="wrap ozBizTbl"><table><thead><tr>${['环节','运算','本期','上期','环比','占成交额'].map((h,i)=>`<th class="${i>=2&&i<=5?'num':''}">${h}</th>`).join('')}</tr></thead><tbody>${chainRows.map(([lb,cur,pv,op])=>`<tr><td>${op==='='?'<b>'+lb+'</b>':lb}</td><td>${op==='='?'<span class="ozBizOp">'+op+'</span>':op}</td><td class="num"><b>${ozMoney(cur)}</b></td><td class="num">${ozMoney(pv)}</td><td class="num">${ozBizPill(cur,pv,{badUp:['退款本金','Ozon 费用（六类）','广告花费','采购成本（折算）'].includes(lb)})}</td><td class="num">${ozPct(now.gmv?cur/now.gmv:0)}</td></tr>`).join('')}</tbody></table></div>`
 const chainCard=`<article class="card"><div class="between"><h3><i class="ozAdH" style="--c:#e08a1e">${icon('Landmark')}</i>从成交额到预估利润 <small>左：瀑布图（钱在哪一层被扣掉）· 右：逐项环比 · 与财务对账 / 利润分析同口径</small></h3>${link('ozon/财务对账/利润分析','利润分析 →','text ozOvLink')}</div>${eq}<div class="ozBizSplit"><div class="ozBizSplitChart">${wf}</div><div class="ozBizSplitTbl">${chainTable}</div></div>
 <p class="hintTxt">应计净额 = 成交额 − 退款本金 − 六类 Ozon 费用；预估利润 = 应计净额 − 广告花费 − 采购成本（销量 × 采购成本 × 汇率）；未扣国内头程与包装。瀑布图柱高按本期金额等比绘制，虚线连接上一环节结果。</p></article>`
 // 2) 环比增量拆解：按店铺 / 按国家 / 按二级类目（细到商品二级类目，超出 7 类归入「其他」）
 const shopD=shops.map(s=>{const r=ozReport([s],n);return {name:s.short,cur:r.now.gmv,prev:r.prev.gmv,delta:r.now.gmv-r.prev.gmv}}).sort((a,b)=>b.delta-a.delta)
 const countryD=countries.map(c=>({name:c.market,cur:c.now.gmv,prev:c.prev.gmv,delta:c.now.gmv-c.prev.gmv})).sort((a,b)=>b.delta-a.delta)
 const cat2All=ozBizGroupProd(prod,ozCat2).sort((a,b)=>b.delta-a.delta)
 const cat2D=cat2All.length>7?[...cat2All.slice(0,7),{name:`其他 ${cat2All.length-7} 类`,cur:cat2All.slice(7).reduce((a,x)=>a+x.cur,0),prev:cat2All.slice(7).reduce((a,x)=>a+x.prev,0),delta:cat2All.slice(7).reduce((a,x)=>a+x.delta,0)}]:cat2All
 const deltaTotal=now.gmv-prev.gmv
 const contribCard=`<article class="card"><div class="between"><h3><i class="ozAdH" style="--c:#005bff">${icon('TrendingUp')}</i>成交额环比增量拆解 <small>Δ 成交额 = 本期 ${ozMoney(now.gmv)} − 上期 ${ozMoney(prev.gmv)} = ${ozBizSigned(deltaTotal)} · 条后 pp 为拉动整体环比的百分点</small></h3></div>
 <div class="ozBizContribGrid">
  <div><h4>按店铺 <small>${shops.length} 家</small></h4>${ozBizContrib(shopD,prev.gmv)}</div>
  <div><h4>按国家 <small>${countries.length} 个</small></h4>${ozBizContrib(countryD,prev.gmv)}</div>
  <div><h4>按二级类目 <small>${cat2All.length} 类 · 展示 ${cat2D.length} 项</small></h4>${ozBizContrib(cat2D,prev.gmv)}</div>
 </div>
 <p class="hintTxt">店铺成交额来自 ozReport([店], n)；类目成交额来自 ozProductGmv() 按商品卡 share 归一分配；三者 Σ 增量均等于整体增量 ${ozBizSigned(deltaTotal)}。</p></article>`
 // 3) 多店成交额走势（多折线图）：每店一条线，看谁在涨、谁在跌
 const labels=rep.daily.map(d=>d.day)
 const shopReps=shops.map(s=>({s,r:ozReport([s],n)})).sort((a,b)=>b.r.now.gmv-a.r.now.gmv)
 const multiChart=adChart({w:1080,height:300,aria:`各店铺成交额走势 · 近 ${n} 天`,gid:'ozml',yFmt:ozMoney,labels,series:shopReps.map(({s,r},i)=>({name:`${s.short} · ${ozMoney(r.now.gmv)}`,values:r.daily.map(d=>d.gmv),type:'line',color:AD_COLORS[i%AD_COLORS.length],fmt:ozMoney}))})
 const multShopCard=`<article class="card"><div class="between"><h3><i class="ozAdH" style="--c:#005bff">${icon('ChartNoAxesCombined')}</i>多店成交额走势 <small>近 ${n} 天 · 每店一条线 · 悬停看各店当日成交额与合计</small></h3><small>${shopReps.map(({s},i)=>`<i class="ozBizLegDot" style="background:${AD_COLORS[i%AD_COLORS.length]}"></i>${esc(s.short)}`).join('　')}</small></div>${multiChart}
 <p class="hintTxt">同一刻度对比各家日成交额波动；单店趋势的柱 + 7 日均线见「经营总览 · 各店铺成交额走势」，点图例店铺名可在顶部只看该店。</p></article>`
 // 4) 多店对比矩阵（指标可切换）
 const mcKey=OZ_MC_METRICS[state.ozMcMetric]?state.ozMcMetric:'gmv',mc=OZ_MC_METRICS[mcKey]
 const mcReps=shops.map(s=>{const r=ozReport([s],n);return {s,now:r.now,prev:r.prev,daily:r.daily,prevDaily:r.prevDaily}})
 const rankOf=(val)=>mcReps.slice().sort((a,b)=>val(b)-val(a)).map(x=>x.s.i)
 const curRank=rankOf(x=>x.now[mcKey]),prevRank=rankOf(x=>x.prev[mcKey])
 const mcRows=mcReps.map(x=>{const v=curRank.indexOf(x.s.i),pv=prevRank.indexOf(x.s.i);return {...x,v:v+1,rv:pv+1,mv:x.now[mcKey],mp:x.prev[mcKey]}}).sort((a,b)=>a.v-b.v)
 const maxV=Math.max(...mcRows.map(x=>Math.abs(x.mv)),1)
 let mcTotal=null
 if(mc.agg==='sum')mcTotal=mcRows.reduce((a,x)=>a+x.mv,0)
 const mcBody=mcRows.map(x=>{
  const vr=x.v-x.rv,delta=vr<0?`<em class="ozBizRankUp">▲ ${-vr}</em>`:vr>0?`<em class="ozBizRankDown">▼ ${vr}</em>`:`<em class="ozBizRankFlat">—</em>`
  let shareOrMean
  if(mc.agg==='sum')shareOrMean=`<b>${ozPct(mcTotal?x.mv/mcTotal:0)}</b>${ozBar(Math.abs(x.mv),maxV)}<small>占合计</small>`
  else{const mean=now[mcKey],diff=x.mv-mean;shareOrMean=`<b>${diff>=0?'+':''}${(mc.pp?diff*100:diff).toFixed(mc.pp?1:2)}${mc.pp?'pp':''}</b><small>${mc.pp?'对全店 '+ozPct(mean):'对全店 '+ozMcVal(mean,mc)}</small>`}
  return `<tr><td><span class="ozBizRank${x.v<=3?' top':''}">${x.v}</span>${delta}</td>
   <td>${ozShopCell(x.s.i)}<small>${esc(x.s.owner)} · ${esc(x.s.market)} · ${esc(x.s.scheme)}</small></td>
   <td class="num"><b>${ozMcVal(x.mv,mc)}</b></td>
   <td class="num">${ozMcVal(x.mp,mc)}</td>
   <td class="num">${ozBizPill(x.mv,x.mp,{pp:mc.pp,badUp:mc.badUp})}</td>
   <td class="num">${shareOrMean}</td>
   <td class="ozBizSparkCell">${ozBizSpark(x.daily.map(d=>d[mcKey]),'#5b7cfa')}</td></tr>`
 }).join('')
 const mcHead=`<article class="card"><div class="between"><h3><i class="ozAdH" style="--c:#7a5af8">${icon('Scale')}</i>多店对比 <small>选一个指标横向比全部店铺 · 排名变化对比上期 · 点指标切换</small></h3><small>${shops.length} 家店铺${state.shop?' · 当前只看 '+esc(state.shop):''}</small></div>
 <div class="filters ozBizChips">${Object.entries(OZ_MC_METRICS).map(([k,m])=>`<button type="button" class="${mcKey===k?'active':''}" data-act="ozSort" data-f="ozMcMetric" data-key="${k}">${m.label}</button>`).join('')}</div>
 <div class="wrap ozBizTbl"><table><thead><tr>${['排名','店铺 / 主体 / 国家','本期','上期','环比','占合计 / 对均值','走势'].map((h,i)=>`<th class="${i>=2&&i<=5?'num':''}">${h}</th>`).join('')}</tr></thead><tbody>${mcBody}</tbody>${mc.agg==='sum'?`<tfoot><tr><td><span class="ozBizRank">Σ</span><b>合计</b></td><td>${shops.length} 家店铺</td><td class="num"><b>${ozMcVal(mcTotal,mc)}</b></td><td class="num">—</td><td class="num">—</td><td class="num">占比 100.0%</td><td>—</td></tr></tfoot>`:''}</table></div>
 <p class="hintTxt">${mc.agg==='sum'?'占比 = 该店指标 ÷ 全部店铺合计；':'对均值 = 该店比率 − 全店加权比率（pp，全店比率 = 合计分子 ÷ 合计分母）。'}走势为近 ${n} 天日值折线，各店共享同一刻度。</p></article>`
 // 5) 类目占比（一级，环图）+ 周度趋势（柱 + 订单线）
 const prodEnriched=prod
 const cat1Agg=ozBizGroupProd(prodEnriched,ozCat1).sort((a,b)=>b.cur-a.cur)
 const catTotal=cat1Agg.reduce((a,c)=>a+c.cur,0)||1
 const catDonut=ozDonut(cat1Agg.map((c,i)=>({name:c.name,value:c.cur,color:AD_COLORS[i%AD_COLORS.length]})),ozPct(cat1Agg[0]?cat1Agg[0].cur/catTotal:0),cat1Agg[0]?`${cat1Agg[0].name} 占比`:'类目占比')
 const catDonutCard=`<article class="card"><div class="between"><h3><i class="ozAdH" style="--c:#7a5af8">${icon('Layers')}</i>一级类目占比 <small>成交额 · 近 ${n} 天 · 悬停看金额</small></h3><small>二级类目矩阵见下方</small></div>${catDonut}
 <p class="hintTxt">类目成交额按商品卡 share 归一分配店铺 GMV，与经营总览商品排行同源；共 ${cat1Agg.length} 个一级类目、${new Set(prodEnriched.map(({p})=>ozCat2(p))).size} 个二级类目。</p></article>`
 const weeks=ozBizWeeks(shops)
 const wkChron=weeks.slice().reverse()
 const wkEndLabels=['3 周前','2 周前','上周','本周'].slice(-wkChron.length)
 const wkChart=adChart({w:600,height:286,aria:'近 4 周成交额与订单数',gid:'ozwk',yFmt:ozMoney,y2Fmt:ozNum,labels:wkEndLabels,series:[
  {name:'周成交额',values:wkChron.map(w=>w.v.gmv),type:'bar',color:OZ_BAR,fmt:ozMoney},
  {name:'周订单数',values:wkChron.map(w=>w.v.orders),type:'line',axis:'right',color:OZ_BLUE,area:true,fmt:v=>ozNum(v)+' 单'}
 ]})
 const wkChartCard=`<article class="card"><div class="between"><h3><i class="ozAdH" style="--c:#005bff">${icon('CalendarDays')}</i>周度成交额与订单 <small>近 ${wkChron.length} 周（每 7 天一段）· 柱 = 周成交额（左轴），线 = 周订单数（右轴）</small></h3><small>本周 ${ozMoney(wkChron[wkChron.length-1].v.gmv)} · 环比 ${ozBizPill(wkChron[wkChron.length-1].v.gmv,wkChron.length>1?wkChron[wkChron.length-2].v.gmv:0)}</small></div>${wkChart}</article>`
 const catMatrixCard=`<article class="card"><div class="between"><h3><i class="ozAdH" style="--c:#0e9384">${icon('Store')}</i>类目 × 店铺成交额矩阵 <small>二级类目 × 店铺 · 看每个类目靠哪些店撑起来</small></h3><small>${shops.length} 家店铺 · 近 ${n} 天</small></div>${ozBizCatMatrix(shops,prod,n)}
 <p class="hintTxt">每格 = 该店在该二级类目的成交额，小字为占该店成交额比例；合计 = Σ 各店 = 汇总成交额（Σ 各二级类目）。</p></article>`
 // 6) 国家对比
 const cTotal=countries.reduce((a,c)=>({gmv:a.gmv+c.now.gmv,orders:a.orders+c.now.orders,adSpend:a.adSpend+c.now.adSpend,revenue:a.revenue+c.now.revenue}),{gmv:0,orders:0,adSpend:0,revenue:0})
 const maxCG=Math.max(...countries.map(c=>c.now.gmv),1)
 const cBody=countries.map(c=>{
  const drr=c.now.gmv?c.now.adSpend/c.now.gmv:0
  return `<tr><td><span class="ozBizFlag">${esc(c.code||'--')}</span><b>${esc(c.market)}</b>${state.market===c.market?' <span class="ozTag info">当前</span>':''}<small>${c.shops.map(s=>esc(s.short)).join(' · ')}</small></td>
   <td class="num">${c.shops.length}</td>
   <td class="num"><b>${ozMoney(c.now.gmv)}</b>${ozBar(c.now.gmv,maxCG)}<small>占比 ${ozPct(cTotal.gmv?c.now.gmv/cTotal.gmv:0)} ${ozBizPill(c.now.gmv,c.prev.gmv)}</small></td>
   <td class="num">${ozNum(c.now.orders)}</td><td class="num">${ozMoney(c.now.aov)}</td><td class="num">${ozMoney(c.now.adSpend)}</td>
   <td class="num">${ozPct(drr)}</td><td class="num">${ozPct(c.now.returnRate)}</td><td class="num"><b>${ozMoney(c.now.revenue)}</b></td><td class="num">${ozNum(c.onShelf)}</td>
   <td><button type="button" class="text" data-act="ozBizScope" data-key="market:${esc(c.market)}">只看该国</button></td></tr>`
 }).join('')
 const cFoot=`<tr><td><b>合计 · ${countries.length} 个国家</b></td><td class="num">${shops.length}</td><td class="num"><b>${ozMoney(cTotal.gmv)}</b></td><td class="num">${ozNum(cTotal.orders)}</td><td class="num">${ozMoney(cTotal.orders?cTotal.gmv/cTotal.orders:0)}</td><td class="num">${ozMoney(cTotal.adSpend)}</td><td class="num">—</td><td class="num">—</td><td class="num"><b>${ozMoney(cTotal.revenue)}</b></td><td class="num">${ozNum(countries.reduce((a,c)=>a+c.onShelf,0))}</td><td>—</td></tr>`
 const countryTable=`<article class="card"><div class="between"><h3><i class="ozAdH" style="--c:#0e9384">${icon('Globe')}</i>国家对比 <small>按成交额降序 · 点「只看该国」收窄顶部范围</small></h3><small>${countries.length} 个国家 · ${shops.length} 家店铺</small></div>
 <div class="wrap ozBizTbl"><table><thead><tr>${['国家 / 店铺','店铺数','成交额','订单','客单价','广告花费','ДРР','退货率','应计净额','在售商品','操作'].map((h,i)=>`<th class="${i>=1&&i<=9?'num':''}">${h}</th>`).join('')}</tr></thead><tbody>${cBody}</tbody>${countries.length>1?`<tfoot>${cFoot}</tfoot>`:''}</table></div></article>`
 // 7) 周度对比表
 const wkBody=weeks.map((w,i)=>{
  const v=w.v,nxt=weeks[i+1]?weeks[i+1].v:null,lb=['本周','上周','2 周前','3 周前','4 周前'][i]||`${i} 周前`
  return `<tr><td><b>${lb}</b><small>${w.from} ~ ${w.to}</small></td><td class="num"><b>${ozMoney(v.gmv)}</b></td><td class="num">${ozNum(v.orders)}</td><td class="num">${ozMoney(v.aov)}</td><td class="num">${ozMoney(v.adSpend)}</td><td class="num">${v.adSpend?v.roas.toFixed(2):'—'}</td><td class="num">${ozPct(v.drr)}</td><td class="num">${ozPct(v.cancelRate)}</td><td class="num">${ozPct(v.returnRate)}</td><td class="num"><b>${ozMoney(v.revenue)}</b></td><td class="num">${nxt?ozBizPill(v.gmv,nxt.gmv):'—'}</td></tr>`
 }).join('')
 const weekTable=`<article class="card"><div class="between"><h3><i class="ozAdH" style="--c:#005bff">${icon('CalendarDays')}</i>周度对比 <small>近 ${weeks.length} 周（每 7 天一段）· 本周 vs 上周 · 逐周明细</small></h3></div>
 <div class="wrap ozBizTbl"><table><thead><tr>${['周期','成交额','订单','客单价','广告花费','ROAS','ДРР','取消率','退货率','应计净额','环比'].map((h,i)=>`<th class="${i>=1?'num':''}">${h}</th>`).join('')}</tr></thead><tbody>${wkBody}</tbody></table></div></article>`
 return `<div class="ozDash ozBiz">${head}${chainCard}${contribCard}${multShopCard}${mcHead}
 <div class="ozBizRow">${catDonutCard}${wkChartCard}</div>
 ${catMatrixCard}${countryTable}${weekTable}
 <p class="hintTxt">口径：国家 = 店铺市场字段聚合；一级 / 二级类目 = 商品卡 cat 字段（一级 / 二级），成交额按商品卡 share 归一分配店铺 GMV；周度 = 近 28 天日序列每 7 天一段汇总，与经营总览同源（Σ各周 = 近 28 天合计）。</p></div>`
}

function ozOverviewPage(name){
 const shops=ozScoped()
 if(!shops.length)return title('Ozon · '+name,'当前范围无已授权店铺')+empty('请调整顶部主体 / 市场 / 店铺范围，或到「公共 / 平台店铺」完成 Ozon 店铺授权')
 if(name==='经营分析')return ozBizAnalysis(shops)
 if(name==='商品分析')return ozProductAnalysis(shops)
 if(name==='流量分析')return ozTrafficAnalysis(shops)
 return ozBizOverview(shops)
}
function ozDaysSeg(n){
 return `<div class="segment">${[7,14].map(i=>`<button data-days="${i}" class="${n===i?'active':''}">近 ${i} 天</button>`).join('')}</div>`
}
// 商品经营建议：价格指数 / 库存 / 内容质量三类规则
function ozProdAdvise(p,stock,t){
 if(p.audit!=='已上架')return p.audit==='审核中'?'审核中：关注平台审核结果':'非在售商品'
 if(p.idx>=1.3)return `价格指数不利（${p.idx.toFixed(2)}）：降到 1.02 以内或退出活动，否则无搜索加权`
 if(stock===0)return '可售库存为 0：立即补货（FBO 走供货单 / FBS·rFBS 走库存管理）'
 if(t&&t.imp>=5000&&t.ctr<.02)return `搜索 CTR ${ozPct(t.ctr)} 偏低：换首图 / 优化标题前 60 字符`
 if(p.images&&p.images<5)return `主图仅 ${p.images} 张：补到 6 张以上并补场景图`
 if(!p.reviews)return '暂无评价：报名平台活动 + 邀评提升转化'
 if(p.idx>1.02)return '中等指数：可微调价拿「就是这个价」标签'
 return '正常跟进'
}
// ============ 商品分析（多店铺 · 类目 · 价格指数 · 集中度 · 体检） ============
function ozProductAnalysis(shops){
 const n=ozBizDays()
 const history=ozProductGmv(shops,n)
 const list=history.map(x=>({...x,p:{...x.p,stocks:x.p.stocks||{}}}))
 const known=new Set(history.map(x=>ozPk(x.p)))
 const inScope=new Map(shops.map(s=>[s.i,s]))
 ozDb.products.forEach(p=>{
  if(inScope.has(p.shop)&&p.audit==='已上架'&&!known.has(ozPk(p)))list.push({p,shop:inScope.get(p.shop),gmv:0,gmvPrev:0})
 })
 const totalGmv=list.reduce((a,x)=>a+x.gmv,0)||1
 const tr=ozOfferTraffic(shops,n)
 const enriched=list.map(({p,shop,gmv,gmvPrev})=>{
  const stock=Object.values(p.stocks||{}).reduce((a,b)=>a+b,0)
  const t=tr[p.offerId]||{imp:0,clicks:0,orders:0,ctr:0,cvr:0}
  return {p,shop,gmv,gmvPrev,stock,imp:t.imp,clicks:t.clicks,orders:t.orders,ctr:t.ctr,cvr:t.cvr}
 })
 const active=enriched.filter(x=>x.p.audit==='已上架')
 const selling=active.filter(x=>x.gmv>0),actN=active.length||1
 const byGmv=enriched.filter(x=>x.gmv>0).sort((a,b)=>b.gmv-a.gmv)
 const top10=byGmv.slice(0,10),top10Gmv=top10.reduce((a,x)=>a+x.gmv,0),top10Share=top10Gmv/totalGmv,top3Share=byGmv.slice(0,3).reduce((a,x)=>a+x.gmv,0)/totalGmv
 // 价格指数分段（在售商品卡 × 成交额）
 const idxDefs=[
  {key:'fav',label:'有利 ≤ 1.02',color:'#10987a',test:x=>x.p.idx&&x.p.idx<=1.02},
  {key:'mod',label:'中等 1.03–1.29',color:'#e9853c',test:x=>x.p.idx>1.02&&x.p.idx<1.3},
  {key:'bad',label:'不利 ≥ 1.30',color:'#d54b59',test:x=>x.p.idx>=1.3},
  {key:'none',label:'暂无指数',color:'#9aa3ba',test:x=>!x.p.idx}
 ]
 const idxRows=idxDefs.map(b=>{const xs=active.filter(b.test),g=xs.reduce((a,x)=>a+x.gmv,0);return {...b,n:xs.length,share:xs.length/actN,gmv:g,gshare:g/totalGmv,avg:xs.length?g/xs.length:0}})
 const byKey=Object.fromEntries(idxRows.map(b=>[b.key,b]))
 const fav=byKey.fav.n,bad=byKey.bad.n,zero=active.filter(x=>x.stock===0).length
 const lowCtrList=active.filter(x=>x.imp>=5000&&x.ctr<.022).sort((a,b)=>b.imp-a.imp)
 // 一级类目（全部成交额，用于环图 / 洞察）
 const cat1Agg=ozBizGroupProd(enriched,ozCat1).sort((a,b)=>b.cur-a.cur)
 const topCat=cat1Agg[0]||{name:'—',cur:0,prev:0,delta:0}
 const cats=cat1Agg.map((c,i)=>({name:c.name,value:c.cur,color:AD_COLORS[i%AD_COLORS.length]}))
 const catDonut=ozDonut(cats,ozNum(active.length),'在售商品卡')
 // —— KPI + 洞察 ——
 const kpis=`<div class="ozBizKpis">
  ${ozBizStatCard({ico:'ShoppingBag',color:'#005bff',label:'在售商品卡',value:ozNum(active.length),sub:`${shops.length} 家店铺 · 有成交 ${selling.length} 个（动销率 ${ozPct(selling.length/actN)}）`})}
  ${ozBizStatCard({ico:'ChartNoAxesCombined',color:'#7a5af8',label:'TOP10 成交额贡献',value:ozPct(top10Share),sub:`TOP10 合计 ${ozMoney(top10Gmv)} · TOP3 占 ${ozPct(top3Share)}`})}
  ${ozBizStatCard({ico:'Scale',color:'#e08a1e',label:'价格指数不利',value:ozNum(bad)+' 个',sub:`占在售 ${ozPct(bad/actN)} · 贡献成交额 ${ozPct(byKey.bad.gshare)}`})}
  ${ozBizStatCard({ico:'Box',color:'#0e9384',label:'零库存 / 曝光浪费',value:`${zero} / ${lowCtrList.length}`,sub:'零库存商品数 / 高曝光低点击商品数'})}
 </div>`
 const signal=ozBizInsight([
  `近 ${n} 天成交额 <b>${ozMoney(totalGmv)}</b>，在售商品卡 <b>${active.length}</b> 个，有成交 ${selling.length} 个（动销率 ${ozPct(selling.length/actN)}）`,
  `成交额 TOP3 商品合计占 <b>${ozPct(top3Share)}</b>、TOP10 占 <b>${ozPct(top10Share)}</b>，头部依赖${top10Share>.7?'偏高':'适中'}；最大一级类目 <b>${esc(topCat.name)}</b> 占 ${ozPct(topCat.cur/totalGmv)}（环比 ${ozBizPill(topCat.cur,topCat.prev)}）`,
  `价格指数：有利 ${fav} 个占成交额 ${ozPct(byKey.fav.gshare)}，不利 ${bad} 个占 ${ozPct(byKey.bad.gshare)} —— ${byKey.fav.gshare>byKey.fav.share?'有利指数商品件均产出更高，优先把不利指数降到 1.02 以内':'有利指数并未带来更高产出，先查价格带与流量'}`,
  `待处理：零库存 <b>${zero}</b> 个 · 高曝光低点击 <b>${lowCtrList.length}</b> 个 · 价格指数不利 <b>${bad}</b> 个`
 ],`${link('ozon/经营概览/流量分析','流量分析 →','text ozOvLink')}${link('ozon/商品管理/在线商品','在线商品 →','text ozOvLink')}`)
 // —— 价格指数分布：商品数占比 vs 成交额占比 双条 ——
 const maxShare=Math.max(...idxRows.map(b=>Math.max(b.share,b.gshare)),.01)
 const idxWrap=`<div class="ozIdxDist">${idxRows.map(b=>`<div class="ozIdxDistRow" style="--c:${b.color}">
   <div class="ozIdxDistLb"><b>${b.label}</b><small>${b.n} 个 · 占在售 ${ozPct(b.share)}</small></div>
   <div class="ozIdxDistBars">
    <span class="ozIdxBar cnt" title="商品数占比 ${ozPct(b.share)}"><i style="width:${(100*b.share/maxShare).toFixed(1)}%"></i><small>商品数</small></span>
    <span class="ozIdxBar amt" title="成交额占比 ${ozPct(b.gshare)}"><i style="width:${(100*b.gshare/maxShare).toFixed(1)}%"></i><small>成交额</small></span>
   </div>
   <div class="ozIdxDistVal"><b>${ozMoney(b.gmv)}</b><small>占成交额 ${ozPct(b.gshare)} · 件均 ${ozMoney(b.avg)}</small></div>
  </div>`).join('')}</div>`
 const idxCard=`<article class="card"><div class="between"><h3><i class="ozAdH" style="--c:#e08a1e">${icon('Scale')}</i>价格指数分布 <small>在售商品 ${active.length} 个 · 商品数占比 vs 成交额占比 · 看指数是否换来成交</small></h3></div>${idxWrap}
  <p class="hintTxt">价格指数由 Ozon 按竞品与站外价格计算（/v1/product/info/price-index）：有利指数搜索加权约 7.5%；不利指数无直接流量惩罚，但裸价无加权且难入选活动。件均 = 该分段成交额 ÷ 商品数。</p></article>`
 // —— 类目占比环图 ——
 const catCard=`<article class="card"><div class="between"><h3><i class="ozAdH" style="--c:#7a5af8">${icon('Layers')}</i>类目成交额占比 <small>一级类目 · 近 ${n} 天 · 悬停看金额</small></h3></div>${catDonut}
  <p class="hintTxt">类目成交额按商品卡 share 归一分配店铺 GMV，与经营总览同源；共 ${cat1Agg.length} 个一级类目。</p></article>`
 // —— 帕累托 ——
 const paretoItems=top10.map((x,i)=>({name:x.p.name,value:x.gmv,color:AD_COLORS[i%AD_COLORS.length]}))
 const paretoCard=`<article class="card"><div class="between"><h3><i class="ozAdH" style="--c:#005bff">${icon('ChartNoAxesCombined')}</i>商品成交额帕累托 <small>TOP ${paretoItems.length} · 柱 = 商品成交额（左轴），线 = 累计占比（右轴）· 悬停看完整名称</small></h3><small>TOP10 占 ${ozPct(top10Share)}　·　TOP3 占 ${ozPct(top3Share)}</small></div>${ozBizPareto(paretoItems)}
  <p class="hintTxt">按成交额降序取前 ${paretoItems.length} 个有成交商品；曲线越早逼近 100% 说明成交越依赖少数头部商品，需评估单品断货 / 降权风险并补第二梯队。</p></article>`
 // —— 店铺 × 一级类目 矩阵 ——
 const cat1s=cat1Agg.map(c=>c.name)
 const shopTotGmv=shops.map(s=>enriched.filter(x=>x.shop.i===s.i).reduce((a,x)=>a+x.gmv,0))
 const shopMaxGmv=Math.max(...shopTotGmv,1)
 const matBody=shops.map((s,si)=>{
  const xs=enriched.filter(x=>x.shop.i===s.i),tot=shopTotGmv[si]||1
  const byCat={};xs.forEach(x=>{byCat[ozCat1(x.p)]=(byCat[ozCat1(x.p)]||0)+x.gmv})
  const lead=cat1s.slice().sort((a,b)=>(byCat[b]||0)-(byCat[a]||0))[0]
  const cells=cat1s.map(c=>{const v=byCat[c]||0;return `<td class="num">${v?`<b>${ozMoney(v)}</b>${ozBar(v/tot,1)}<small>占该店 ${ozPct(v/tot)}</small>`:'<span class="muted">—</span>'}</td>`}).join('')
  return `<tr><td>${ozShopCell(s.i)}<small>${esc(s.market)} · ${esc(s.scheme)}</small></td>${cells}<td class="num"><b>${ozMoney(tot)}</b>${ozBar(tot,shopMaxGmv)}</td><td>${lead?`<b>${esc(lead)}</b><small>占该店 ${ozPct((byCat[lead]||0)/tot)}</small>`:'—'}</td></tr>`
 }).join('')
 const matFoot=`<tr><td><b>合计 · ${shops.length} 家</b><small>与顶部范围一致</small></td>${cat1s.map(c=>{const v=cat1Agg.find(x=>x.name===c).cur;return `<td class="num"><b>${ozMoney(v)}</b><small>占合计 ${ozPct(v/totalGmv)}</small></td>`}).join('')}<td class="num"><b>${ozMoney(totalGmv)}</b></td><td>—</td></tr>`
 const matrixCard=`<article class="card"><div class="between"><h3><i class="ozAdH" style="--c:#0e9384">${icon('Store')}</i>店铺 × 类目成交额 <small>每家店的主力类目与结构占比 · 小字 = 占该店成交额</small></h3><small>${shops.length} 家店铺 · ${cat1s.length} 个一级类目</small></div>
 <div class="wrap ozBizTbl"><table><thead><tr><th>店铺 / 国家 / 模式</th>${cat1s.map(c=>`<th class="num">${esc(c)}</th>`).join('')}<th class="num">店铺合计</th><th>主力类目</th></tr></thead><tbody>${matBody}</tbody>${shops.length>1?`<tfoot>${matFoot}</tfoot>`:''}</table></div></article>`
 // —— 商品体检 TOP5 ——
 const issues=[]
 active.forEach(x=>{
  const {p,stock,imp,ctr}=x
  if(p.idx>=1.3)issues.push({sev:'bad',tag:'价格指数不利',x,note:`指数 ${p.idx.toFixed(2)} · 无搜索加权`})
  else if(stock===0)issues.push({sev:'warn',tag:'零库存',x,note:'在售但可售库存 0'})
  else if(x.imp>=5000&&x.ctr<.022)issues.push({sev:'warn',tag:'曝光浪费',x,note:`曝光 ${ozNum(x.imp)} · CTR ${ozPct(x.ctr)}`})
  else if(!p.reviews)issues.push({sev:'warn',tag:'暂无评价',x,note:'新上架 · 暂无评价'})
 })
 issues.sort((a,b)=>(a.sev==='bad'?0:1)-(b.sev==='bad'?0:1)||b.x.gmv-a.x.gmv)
 const issueList=issues.slice(0,5)
 const issueCard=`<article class="card"><div class="between"><h3><i class="ozAdH" style="--c:#d0453a">${icon('ClipboardList')}</i>商品体检 <small>按规则筛出的待处理商品 · 影响大在前（价格指数 → 零库存 → 曝光浪费 → 无评价）</small></h3><small>${issues.length} 个待处理</small></div>
 ${issueList.length?`<div class="ozBizDx ozBizDx--2">${issueList.map((it,i)=>{const x=it.x;return `<div class="ozBizDxRow">
   <em class="ozBizDxNo ${it.sev}">${i+1}</em>
   <div class="ozBizDxMain"><b title="${esc(x.p.name)}">${esc(x.p.name)}</b><small>${esc(x.shop.short)} · ${esc(x.p.offerId)} · ${esc(it.note)}</small></div>
   <span class="ozTag ${it.sev==='bad'?'bad':'warn'}">${it.tag}</span>
   <b class="ozBizDxAmt">${ozMoney(x.gmv)}</b>
  </div>`}).join('')}</div>`:ozBizInsight(['在售商品卡暂无命中规则的待处理项'])}
 <p class="hintTxt">规则阈值：价格指数 ≥ 1.30 · 可售库存 = 0 · 搜索曝光 ≥ 5,000 且 CTR &lt; 2.2% · 无评价。处理入口：在线商品（改价 / 改库存 / 编辑商品卡）。</p></article>`
 // —— 筛选 / 排序 / 分页（保留原有明细表）——
 const q=(state.ozQ||'').toLowerCase(),idxF=state.ozIdxF||'',sort=state.ozPSort||'gmv'
 const idxTest={fav:p=>p.idx&&p.idx<=1.02,mod:p=>p.idx>1.02&&p.idx<1.3,bad:p=>p.idx>=1.3}
 const filtered=enriched
  .filter(x=>!idxF||x.p.audit==='已上架'&&(idxF==='zero'?x.stock===0:idxTest[idxF]&&idxTest[idxF](x.p)))
  .filter(x=>!q||[x.p.name,x.p.offerId,String(x.p.sku),x.p.cat].join(' ').toLowerCase().includes(q))
 const sorts={gmv:x=>-x.gmv,imp:x=>-x.imp,clicks:x=>-x.clicks,ctr:x=>-x.ctr,orders:x=>-x.orders,stock:x=>x.stock,idx:x=>x.p.idx||9}
 const sorted=filtered.slice().sort((a,b)=>(sorts[sort]||sorts.gmv)(a)-(sorts[sort]||sorts.gmv)(b))
 const pg=ozPage(sorted,10)
 const maxGmv=Math.max(...enriched.map(x=>x.gmv),1)
 const chips=[['','全部 '+enriched.length],['fav','有利 '+fav],['mod','中等 '+byKey.mod.n],['bad','不利 '+bad],['zero','零库存 '+zero]]
 const sortChips=[['gmv','成交额'],['imp','搜索曝光'],['ctr','点击率'],['orders','搜索下单'],['stock','库存'],['idx','价格指数']]
 const rows=pg.rows.map(x=>{
  const {p,gmv,gmvPrev,stock,imp,clicks,orders,ctr}=x
  const badCtr=imp>=5000&&ctr<.022
  return [`<b>${esc(p.name)}</b> ${ozBadge(p.audit)}<small>${esc(p.offerId)} · SKU ${p.sku||'—'} · ${esc(p.cat)}</small>`,
   ozShopCell(p.shop),ozIdxTag(p.idx),ozMoney(p.price),
   `<b>${ozNum(stock)}</b><small>${Object.entries(p.stocks).map(([k,v])=>k+' '+v).join(' · ')}</small>`,
   `<b>${ozNum(imp)}</b><small>点击 ${ozNum(clicks)}</small>`,
   imp?`<span class="ozTag ${badCtr?'warn':''}">${ozPct(ctr)}</span><small>下单 ${ozNum(orders)} 单</small>`:'—',
   `<b>${ozMoney(gmv)}</b>${ozBar(gmv,maxGmv)}<small>占比 ${ozPct(gmv/totalGmv)} · 环比 ${signed(change(gmv,gmvPrev))}</small>`,
   `<div class="ozBizAdvice">${esc(ozProdAdvise(p,stock,x))}</div>`]
 })
 const tableCard=`<article class="card">
 <div class="between"><h3><i class="ozAdH" style="--c:#005bff">${icon('ShoppingBag')}</i>商品明细 <small>近 ${n} 天 · 含归档商品 · 点击表头下方筛选 / 排序</small></h3><small>${filtered.length} / ${enriched.length} 个</small></div>
 <div class="filters">${chips.map(([v,l])=>ozChip('ozIdxF',v,l,idxF)).join('')}${ozSearchBox('搜索商品名 / offer_id / SKU / 类目')}</div>
 <div class="filters">${sortChips.map(([v,l])=>`<button class="${sort===v?'active':''}" data-act="ozSort" data-f="ozPSort" data-key="${v}">${l}</button>`).join('')}</div>
 ${pg.rows.length?`<div class="wrap ozBizTbl ozBizTbl--detail"><table><thead><tr>${['商品卡（含审核）','店铺','价格指数','售价','可售库存','搜索曝光 / 点击','CTR / 下单','成交额','建议'].map(h=>'<th>'+h+'</th>').join('')}</tr></thead><tbody>${rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')}</tbody></table></div>${ozPager(pg)}`
 :empty('当前筛选下没有商品卡')}
 <p class="hintTxt">价格指数来自 /v1/product/info/price-index；成交额为按 share 归一分配的演示值，Σ 与经营总览成交额相等；搜索流量来自流量分析同一份搜索词归因（/v1/search-queries/*，需 Premium Pro）。</p></article>`
 return `<div class="ozDash ozBiz">`+title('Ozon · 商品分析',`近 ${n} 天 · ${shops.length} 家店铺 · 成交按商品卡 share 归一 · 价格与库存取当前值 · 搜索流量按 offer_id 归因`,ozDaysSeg(n)+ozBizScopeChip())+
 kpis+signal+
 `<div class="ozBizRow">${catCard}${idxCard}</div>`+
 paretoCard+matrixCard+issueCard+tableCard+
 `</div>`
}

// ============ 流量分析（搜索词归因 · 多店铺 · 漏斗 · 诊断） ============
function ozTrafficAnalysis(shops){
 const n=ozBizDays()
 const tr=ozTraffic(shops,n),tot=tr.tot
 const rep=ozReport(shops,n)
 const qs=tr.queries,offerTr=ozOfferTraffic(shops,n)
 const prodName=id=>{const p=ozDb.products.find(x=>x.offerId===id)||ozProductSeed.find(x=>x.offerId===id);return p?p.name:id}
 const gmvShare=rep.now.gmv?tot.gmv/rep.now.gmv:0
 // 各店铺搜索流量
 const maxImp=Math.max(...shops.map(s=>ozTraffic([s],n).tot.imp),1)
 const shopTr=shops.map(s=>{const t=ozTraffic([s],n).tot,r=ozReport([s],n);return {s,t,gsh:r.now.gmv?t.gmv/r.now.gmv:0}}).sort((a,b)=>b.t.imp-a.t.imp)
 const ctrShops=shopTr.filter(x=>x.t.imp>0)
 const ctrTop=ctrShops.slice().sort((a,b)=>b.t.ctr-a.t.ctr)[0],ctrLow=ctrShops.slice().sort((a,b)=>a.t.ctr-b.t.ctr)[0]
 // 商品卡集中度
 const offerList=Object.entries(offerTr).map(([offerId,o])=>({offerId,...o})).sort((a,b)=>b.imp-a.imp)
 const top3Imp=offerList.slice(0,3).reduce((a,o)=>a+o.imp,0)||0
 // 搜索词诊断：高曝光低点击 / 高点击低转化
 const lowCtr=qs.filter(x=>x.imp>=8000&&x.ctr<.025).sort((a,b)=>b.imp-a.imp)
 const lowCvr=qs.filter(x=>x.clicks>=300&&x.cvr<.03).sort((a,b)=>b.clicks-a.clicks)
 const lowCtrImp=lowCtr.reduce((a,x)=>a+x.imp,0)
 // 洞察条
 const signal=ozBizInsight([
  `近 ${n} 天搜索曝光 <b>${ozNum(tot.imp)}</b>，点击 ${ozNum(tot.clicks)}（CTR <b>${ozPct(tot.ctr)}</b>），搜索下单 ${ozNum(tot.orders)} 单（点击→下单 ${ozPct(tot.cvr)}），搜索成交额 <b>${ozMoney(tot.gmv)}</b>，占店铺成交额 ${ozPct(gmvShare)}`,
  ctrShops.length>1?`店铺间：曝光最高 <b>${esc(shopTr[0].s.short)}</b>（占 ${ozPct(tot.imp?shopTr[0].t.imp/tot.imp:0)}），CTR 最高 <b>${esc(ctrTop.s.short)}</b> ${ozPct(ctrTop.t.ctr)}、最低 <b>${esc(ctrLow.s.short)}</b> ${ozPct(ctrLow.t.ctr)}`:null,
  offerList.length?`曝光 TOP1 商品 <b>${esc(prodName(offerList[0].offerId))}</b> 占搜索曝光 ${ozPct(tot.imp?offerList[0].imp/tot.imp:0)}；TOP3 商品卡合计占 ${ozPct(tot.imp?top3Imp/tot.imp:0)}`:'暂无商品卡流量',
  `待优化：<b>${lowCtr.length}</b> 个词高曝光低点击（合计 ${ozNum(lowCtrImp)} 曝光，CTR &lt; 2.5%），<b>${lowCvr.length}</b> 个词点击后转化偏低（点击 ≥ 300 且点击→下单 &lt; 3%）`
 ],`${link('ozon/经营概览/商品分析','商品分析 →','text ozOvLink')}${link('ozon/经营概览/经营总览','经营总览 →','text ozOvLink')}`)
 const kpis=`<div class="ozBizKpis">
  ${ozBizStatCard({ico:'Search',color:'#005bff',label:'搜索曝光',value:ozNum(tot.imp),sub:`近 ${n} 天 · 搜索词在结果页展示次数`})}
  ${ozBizStatCard({ico:'MousePointerClick',color:'#3182d6',label:'搜索点击',value:ozNum(tot.clicks),sub:`平均 CTR ${ozPct(tot.ctr)} · 点击 ÷ 曝光`})}
  ${ozBizStatCard({ico:'ShoppingCart',color:'#0e9384',label:'搜索下单',value:ozNum(tot.orders)+' 单',sub:`点击→下单 ${ozPct(tot.cvr)} · 下单 ÷ 点击`})}
  ${ozBizStatCard({ico:'Wallet',color:'#e08a1e',label:'搜索成交额',value:ozMoney(tot.gmv),sub:`占店铺成交额 ${ozPct(gmvShare)} · 店铺成交额 ${ozMoney(rep.now.gmv)}`})}
 </div>`
 const labels=tr.daily.map(d=>d.day)
 const trendChart=adChart({w:1080,height:300,aria:'搜索曝光与点击趋势',gid:'ozt',yFmt:ozNum,y2Fmt:ozNum,labels,series:[
  {name:'搜索曝光',values:tr.daily.map(d=>d.imp),type:'bar',color:OZ_BAR,fmt:ozNum},
  {name:'搜索点击',values:tr.daily.map(d=>d.clicks),type:'line',axis:'right',color:OZ_BLUE,area:true,fmt:ozNum}
 ]})
 const trendCard=`<article class="card"><div class="between"><h3><i class="ozAdH" style="--c:#005bff">${icon('ChartNoAxesCombined')}</i>搜索曝光与点击趋势 <small>近 ${n} 天 · 柱 = 搜索曝光（左轴），线 = 搜索点击（右轴） · 悬停看每日明细</small></h3><small>曝光 ${ozNum(tot.imp)}　·　点击 ${ozNum(tot.clicks)}　·　CTR ${ozPct(tot.ctr)}</small></div>${trendChart}</article>`
 const funnel=ozFunnel([
  {name:'搜索曝光',v:tot.imp,fmt:ozNum,color:'#005bff',tip:'搜索词在搜索结果页被展示的次数'},
  {name:'搜索点击',v:tot.clicks,fmt:ozNum,color:'#3182d6',rateName:'CTR',tip:'搜索点击 ÷ 搜索曝光'},
  {name:'搜索下单',v:tot.orders,fmt:ozNum,color:'#10987a',rateName:'点击→下单',tip:'搜索归因订单数 ÷ 搜索点击'}
 ],`漏斗只放同量纲的曝光 / 点击 / 下单；同期<b>搜索成交额 ${ozMoney(tot.gmv)}</b>，占店铺成交额 ${ozPct(gmvShare)}（近 ${n} 天）。CTR = 点击 ÷ 曝光，点击→下单 = 搜索下单 ÷ 搜索点击。`)
 const fnFoot=`<div class="ozBizFnFoot"><div><small>搜索成交额</small><b>${ozMoney(tot.gmv)}</b></div><div><small>搜索客单价</small><b>${ozMoney(tot.orders?tot.gmv/tot.orders:0)}</b></div><div><small>占店铺成交额</small><b>${ozPct(gmvShare)}</b></div></div>`
 const funnelCard=`<article class="card"><div class="between"><h3><i class="ozAdH" style="--c:#005bff">${icon('Filter')}</i>流量漏斗 <small>近 ${n} 天 · 悬停看口径</small></h3><small>每层转化率见左侧标签</small></div>${funnel}${fnFoot}</article>`
 // 各店铺搜索流量表现（表）
 const stBody=shopTr.map(x=>{const tone=x.t.ctr>=.03?'ok':x.t.ctr<.02?'warn':'';return `<tr><td>${ozShopCell(x.s.i)}<small>${esc(x.s.market)} · ${esc(x.s.scheme)}</small></td>
  <td class="num"><b>${ozNum(x.t.imp)}</b>${ozBar(x.t.imp,maxImp)}<small>占曝光 ${ozPct(tot.imp?x.t.imp/tot.imp:0)}</small></td>
  <td class="num"><span class="ozTag ${tone}">${ozPct(x.t.ctr)}</span></td>
  <td class="num"><b>${ozNum(x.t.orders)} 单</b><small>点击→下单 ${ozPct(x.t.cvr)}</small></td>
  <td class="num"><b>${ozMoney(x.t.gmv)}</b>${ozBar(x.gsh,1)}<small>占该店 ${ozPct(x.gsh)}</small></td></tr>`}).join('')
 const stFoot=shopTr.length>1?`<tfoot><tr><td><b>合计 · ${shops.length} 家</b></td><td class="num"><b>${ozNum(tot.imp)}</b><small>占曝光 100.0%</small></td><td class="num"><span class="ozTag">${ozPct(tot.ctr)}</span></td><td class="num"><b>${ozNum(tot.orders)} 单</b><small>点击→下单 ${ozPct(tot.cvr)}</small></td><td class="num"><b>${ozMoney(tot.gmv)}</b><small>占该店 ${ozPct(gmvShare)}</small></td></tr></tfoot>`:''
 const shopCard=`<article class="card"><div class="between"><h3><i class="ozAdH" style="--c:#0e9384">${icon('Store')}</i>各店铺搜索流量表现 <small>按曝光降序 · 占该店 = 搜索成交额 ÷ 该店成交额</small></h3><small>${shops.length} 家店铺</small></div>
 <div class="wrap ozBizTbl"><table><thead><tr><th>店铺</th><th class="num">搜索曝光</th><th class="num">CTR</th><th class="num">下单</th><th class="num">搜索成交额 / 占该店</th></tr></thead><tbody>${stBody}</tbody>${stFoot}</table></div>
 <p class="hintTxt">CTR ≥ 3% 标绿、&lt; 2% 标黄；分店铺看的是搜索词归因后的流量与成交，与经营总览店铺矩阵同源（成交额一致）。</p></article>`
 // 商品卡曝光排行
 const offerBars=adHBar(offerList.slice(0,10).map((o,i)=>({label:esc(prodName(o.offerId)),value:o.imp,color:AD_COLORS[i%AD_COLORS.length],plain:`${prodName(o.offerId)} · ${o.offerId} · 曝光 ${ozNum(o.imp)} · CTR ${ozPct(o.ctr)} · 下单 ${o.orders} 单 · 搜索成交额 ${ozMoney(o.gmv)}`})),ozNum,10)
 const offerCard=`<article class="card"><div class="between"><h3><i class="ozAdH" style="--c:#7a5af8">${icon('ShoppingBag')}</i>商品卡搜索曝光排行 <small>TOP ${Math.min(10,offerList.length)} · 悬停看 CTR 与成交额</small></h3><span class="ozBizLinks">${link('ozon/经营概览/商品分析','商品分析 →','text ozOvLink')}</span></div>${offerBars}${shops.length===1?`<p class="hintTxt">当前仅 1 家店铺；曝光来自该店在售商品卡的搜索词归因（共 ${offerList.length} 个商品卡有曝光）。</p>`:''}</article>`
 // 搜索词诊断
 const dxRow=(x,kind)=>`<div class="ozBizDxRow"><div class="ozBizDxMain"><b title="${esc(x.q)}">${esc(x.q)}</b><small>${esc(prodName(x.offerId))} · ${esc(ozShop(x.shop).short)} · ${esc(x.offerId)}</small></div><span class="ozTag ${kind==='ctr'?'warn':'bad'}">${kind==='ctr'?`CTR ${ozPct(x.ctr)}`:`转化 ${ozPct(x.cvr)}`}</span><b class="ozBizDxAmt">${kind==='ctr'?ozNum(x.imp)+' 曝光':ozNum(x.clicks)+' 点击'}</b></div>`
 const dxCard=`<article class="card"><div class="between"><h3><i class="ozAdH" style="--c:#d0453a">${icon('TriangleAlert')}</i>搜索词诊断 <small>按规则筛出可操作的词 · 高曝光低点击 → 换主图 / 标题；高点击低转化 → 查价格 / 详情 / 评价</small></h3><small>${lowCtr.length+lowCvr.length} 个待优化</small></div>
 <div class="ozBizDx">
  <h4>高曝光低点击 <small>曝光 ≥ 8,000 且 CTR &lt; 2.5% · ${lowCtr.length} 个 · 合计 ${ozNum(lowCtrImp)} 曝光</small></h4>
  ${lowCtr.length?lowCtr.slice(0,2).map(x=>dxRow(x,'ctr')).join(''):`<div class="ozBizDxEmpty">${icon('CircleCheck',14)} 暂无高曝光低点击的词</div>`}
  <h4>高点击低转化 <small>点击 ≥ 300 且点击→下单 &lt; 3% · ${lowCvr.length} 个</small></h4>
  ${lowCvr.length?lowCvr.slice(0,2).map(x=>dxRow(x,'cvr')).join(''):`<div class="ozBizDxEmpty">${icon('CircleCheck',14)} 暂无高点击低转化的词</div>`}
 </div>
 <p class="hintTxt">只列命中规则的前 2 个词，完整列表见下方搜索词表（可按点击率 / 点击→下单排序定位）。</p></article>`
 // 搜索词表（搜索 / 排序 / 分页）
 const q=(state.ozQ||'').toLowerCase(),sort=state.ozQSort||'imp'
 const qsorts={imp:r=>-r.imp,clicks:r=>-r.clicks,ctr:r=>-r.ctr,orders:r=>-r.orders,gmv:r=>-r.gmv,cvr:r=>-r.cvr}
 const filtered=qs.filter(x=>!q||[x.q,x.offerId,prodName(x.offerId),ozShop(x.shop).short].join(' ').toLowerCase().includes(q)).slice().sort((a,b)=>qsorts[sort](a)-qsorts[sort](b))
 const pg=ozPage(filtered,10)
 const maxQImp=Math.max(...qs.map(x=>x.imp),1)
 const sortChips=[['imp','曝光'],['clicks','点击'],['ctr','点击率'],['cvr','点击→下单'],['orders','下单'],['gmv','成交额']]
 const rows=pg.rows.map(x=>{
  const lowCtr=x.imp>=8000&&x.ctr<.025,lowCvr=x.clicks>=300&&x.cvr<.03
  const diag=lowCtr?`<span class="ozTag warn">CTR 偏低</span>`:lowCvr?`<span class="ozTag bad">转化偏低</span>`:x.ctr>=.03&&x.cvr>=.035?`<span class="ozTag ok">优质词</span>`:'<span class="muted">—</span>'
  return [`<b>${esc(x.q)}</b>`,`<span>${esc(prodName(x.offerId))}<br><small>${esc(x.offerId)}</small></span>`,ozShopCell(x.shop),
   `<b>${ozNum(x.imp)}</b>${ozBar(x.imp,maxQImp)}`,ozNum(x.clicks),
   `<span class="ozTag ${lowCtr?'warn':x.ctr>=.03?'ok':''}">${ozPct(x.ctr)}</span>`,ozPct(x.cvr),x.orders?`${ozNum(x.orders)} 单`:'—',ozMoney(x.gmv),diag]
 })
 const tableCard=`<article class="card">
 <div class="between"><h3><i class="ozAdH" style="--c:#005bff">${icon('Search')}</i>搜索词明细 <small>近 ${n} 天 · 搜索词来自 /v1/search-queries/top-russian · 按 offer_id 归因到商品卡</small></h3><small>${filtered.length} / ${qs.length} 个词</small></div>
 <div class="filters">${sortChips.map(([v,l])=>`<button class="${sort===v?'active':''}" data-act="ozSort" data-f="ozQSort" data-key="${v}">${l}</button>`).join('')} ${ozSearchBox('搜索搜索词 / 商品卡 / offer_id')}</div>
 ${pg.rows.length?`<div class="wrap ozBizTbl"><table><thead><tr>${['搜索词','商品卡','店铺','曝光','点击','CTR','点击→下单','下单','搜索成交额','诊断'].map(h=>'<th>'+h+'</th>').join('')}</tr></thead><tbody>${rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')}</tbody></table></div>${ozPager(pg)}`:empty('当前筛选下没有搜索词')}
 <p class="hintTxt">未订阅 Premium 时 /v1/analytics/data 仅返回 revenue / ordered_units（按 sku / spu / 天 / 周 / 月，回溯 3 个月、50 次/天）；搜索词接口需 Premium Pro，本页为演示样本，按天拆分后合计与种子值一致。</p></article>`
 return `<div class="ozDash ozBiz">`+title('Ozon · 流量分析',`近 ${n} 天 · ${shops.length} 家店铺 · 搜索词来自 /v1/search-queries/top-russian（需 Premium Pro，限 1 次/分钟）· 商品卡流量按 offer_id 归因`,ozDaysSeg(n)+ozBizScopeChip())+
 kpis+signal+trendCard+
 `<div class="ozBizRow ozBizRow--wide">${funnelCard}${shopCard}</div>`+
 `<div class="ozBizRow">${offerCard}${dxCard}</div>`+
 tableCard+
 `</div>`
}