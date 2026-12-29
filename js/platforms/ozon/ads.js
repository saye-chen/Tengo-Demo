// Ozon · 广告投放。CPO 仅展示历史报表，CPC 操作在本机模拟。
const ozAdRatio=c=>c.spend?(c.revenue/c.spend).toFixed(2):'—'
const ozAdCost=c=>c.revenue?ozPct(c.spend/c.revenue):'—'
const ozAdType=c=>ozCpc(c)?'CPC':'CPO'
function ozAdRecord(c,text){
 c.log=[{at:nowStr().slice(0,16),by:state.user,text},...(c.log||[])].slice(0,20)
}
const ozAdWritable=c=>ozAdAccess(c)&&ozCpc(c)&&['运行中','已暂停'].includes(c.status)
const ozAdProducts=c=>ozDb.products.filter(p=>p.shop===c.shop&&c.offers.includes(p.offerId))
const ozAdStock=p=>Object.values(p.stocks||{}).reduce((a,v)=>a+Number(v),0)
const ozAdReady=p=>p.audit==='已上架'&&p.sku&&ozAdStock(p)>0
const ozAdBlocked=c=>!c.offers.length||ozAdProducts(c).filter(ozAdReady).length!==c.offers.length
// 同一商品同一时间只能参加一个未结束的 CPC 活动（Ozon 卖家后台只列未加入其它活动的商品）；CPO 商品清单独立，不互斥
function ozAdBusy(shop,offerId,excludeId){
 const hit=ozDb.campaigns.find(c=>c.shop===shop&&c.id!==excludeId&&c.status!=='已结束'&&ozCpc(c)&&(c.offers||[]).includes(offerId))
 return hit?hit.id:''
}
const ozAdDayCap=c=>Math.round((+c.budget||0)*.25)
function ozAdRisk(c){
 if(c.status!=='运行中')return ''
 if(ozAdBlocked(c))return '检查库存或上架状态'
 if(ozAdCycle(c)?.left===0)return '周预算已用尽'
 if(c.spend<1000)return ''
 if(!c.revenue)return '有花费无成交'
 if(c.revenue/c.spend<2.4)return '低回报'
 return c.drr>=.3?'费用占比高':''
}
function ozAdList(){
 const q=(state.ozQ||'').trim().toLowerCase()
 const base=ozDb.campaigns.filter(ozAdAccess).filter(c=>!state.ozAdShop||c.shop===+state.ozAdShop).filter(c=>!state.ozAdF||ozAdType(c)===state.ozAdF)
  .filter(c=>!q||[c.name,c.id,ozShop(c.shop).name,...c.offers,...ozAdProducts(c).flatMap(p=>[p.name,p.sku])].join(' ').toLowerCase().includes(q))
 const active=base.map(ozAdPeriod).filter(c=>!state.ozAdS||c.status===state.ozAdS)
 const risk=active.filter(ozAdRisk)
 const key=state.ozAdSort||'spend'
 const score=c=>key==='new'?Date.parse(c.created||c.started||'2026-12-16')||0:key==='roas'?(c.spend?c.revenue/c.spend:-1):key==='drr'?(c.revenue?c.drr:-1):c[key]
 const list=(state.ozAdRisk?risk:active).slice().sort((a,b)=>score(b)-score(a))
 return {base,risk,list}
}
const ozAdDays=()=>state.ozAdDays===7?7:14
const ozAdSum=values=>values.reduce((a,b)=>a+b,0)
// 按累计值取整，任意连续区间的订单合计与详情一致。
function ozAdDailyRows(c){
 let rev=0,orders=0
 return c.daily.map((spend,i)=>{
  const revenue=Math.round(spend*c.roas)
  rev+=revenue
  const total=c.revenue?Math.round(rev*c.orders/c.revenue):0
  const row={day:ozDay(i+1-OZ_DAYS),spend,revenue,orders:total-orders}
  orders=total
  return row
 })
}
function ozAdPeriod(c){
 const days=ozAdDays()
 const points=ozAdDailyRows(c).slice(-days)
 const sum=k=>ozAdSum(points.map(x=>x[k]))
 const spend=sum('spend'),revenue=sum('revenue')
 return {...c,points,spend,revenue,orders:sum('orders'),drr:revenue?spend/revenue:0}
}
function ozAdCycle(c){
 if(!ozCpc(c)||c.status==='已结束'||!c.started)return null
 const age=(Date.parse('2026-12-16')-Date.parse(c.started))/86400000
 if(!Number.isInteger(age)||age<0)return null
 const offset=age%7,used=ozAdSum(c.daily.slice(-1-offset))
 return {range:ozDay(-offset)+' 至 '+ozDay(6-offset),used,left:Math.max(0,c.budget-used),percent:c.budget?Math.min(100,Math.round(used*100/c.budget)):0}
}
function ozAdMeter(c){
 if(!ozCpc(c))return '按订单计费'
 const cycle=ozAdCycle(c)
 if(!cycle)return ozMoney(c.budget)+'<small>'+(c.status==='已结束'?'已结束':'周期未知')+'</small>'
 return `<div class="ozAdMeter" title="${cycle.range} · 已花费 ${ozMoney(cycle.used)}"><b>${ozMoney(c.budget)}</b> <span>${cycle.percent}%</span><progress max="100" value="${cycle.percent}" aria-label="周预算消耗"></progress><small>剩余 ${ozMoney(cycle.left)}</small></div>`
}
// ================= 广告总览：数据板块（同源 ozAdPeriod，不另算一套数） =================
function ozAdBoard(list){
 const days=ozAdDays(),labels=ozLastDays(days)
 const sum=k=>ozAdSum(list.map(c=>c[k]))
 const spend=sum('spend'),revenue=sum('revenue'),orders=sum('orders'),impr=sum('impressions'),clicks=sum('clicks')
 const roas=spend?revenue/spend:0,drr=revenue?spend/revenue:0,ctr=impr?clicks/impr:0,cpc=clicks?spend/clicks:0
 const prev=ozAdSum(list.map(c=>ozAdSum(days===14?c.hist:c.daily.slice(0,7))))
 const active=list.filter(c=>c.status==='运行中'),paused=list.filter(c=>c.status==='已暂停'),ended=list.filter(c=>c.status==='已结束')
 const perfShops=ozScoped().filter(s=>s.perf)
 const running=active.filter(ozCpc),budget=ozAdSum(running.map(c=>c.budget)),used=ozAdSum(running.map(c=>ozAdCycle(c)?.used||0))
 const risk=list.filter(c=>ozAdRisk(c)).sort((a,b)=>b.spend-a.spend)
 const daySpend=labels.map((_,i)=>ozAdSum(list.map(c=>c.points[i].spend)))
 const dayRev=labels.map((_,i)=>ozAdSum(list.map(c=>c.points[i].revenue)))
 const dayRoas=labels.map((_,i)=>daySpend[i]?dayRev[i]/daySpend[i]:0)
 const trend=list.length&&spend?adChart({w:760,height:230,gid:'ozAdFlow',aria:'广告花费与估算成交额，单位卢布',labels,series:[
  {name:'广告花费',type:'bar',color:'#958aff',values:daySpend,fmt:v=>ozMoney(v)},
  {name:'估算成交额',type:'line',color:'#1268df',area:true,values:dayRev,fmt:v=>ozMoney(v)}
 ]}):'<p class="muted">当前范围内暂无花费</p>'
 // 窄卡 x 轴标签隔天显示，避免 14 天时挤在一起
 const roasLabels=labels.map((l,i)=>((i%2===0&&(days<10||i!==labels.length-2))||i===labels.length-1)?l:'')
 const roasChart=spend?adChart({w:360,height:230,gid:'ozAdRoas',aria:'每日 ROAS',yFmt:v=>v.toFixed(1),labels:roasLabels,series:[
  {name:'每日 ROAS',type:'line',color:'#10987a',area:true,values:dayRoas,fmt:v=>v.toFixed(2)}
 ]}):'<p class="muted">当前范围内暂无花费</p>'
 const chg=prev?(spend-prev)/prev:0
 const stats=[
  {k:'广告花费',v:ozMoney(spend),h:prev?'环比 '+(chg>=0?'+':'')+ozPct(chg):'前期无花费',ico:'Megaphone',c:'#6155ee',d:prev?chg:null},
  {k:'估算成交额',v:ozMoney(revenue),h:ozNum(orders)+' 单',ico:'CircleDollarSign',c:'#1268df'},
  {k:'ROAS',v:spend?roas.toFixed(2):'—',h:'成交额 ÷ 花费',ico:'TrendingUp',c:'#0f9d7c'},
  {k:'费用占比 ДРР',v:ozAdCost({spend,revenue}),h:'花费 ÷ 成交额',ico:'TicketPercent',c:'#c9791b'},
  {k:'曝光 · 点击',v:ozNum(impr)+' · '+ozNum(clicks),h:'CTR '+(impr?ozPct(ctr):'—')+' · CPC '+(clicks?'₽'+cpc.toFixed(2):'—'),ico:'MousePointerClick',c:'#0e8fbf'},
  {k:'活动数',v:active.length+' 运行中',h:perfShops.length+' 家店 · 暂停 '+paused.length+' · 结束 '+ended.length+' · 共 '+list.length,ico:'Layers',c:'#5b61d6'},
  {k:'在投周预算',v:ozMoney(budget),h:budget?'已用 '+ozMoney(used)+' · '+ozPct(used/budget):'无运行中 CPC',ico:'Wallet',c:'#7c4ddb',bar:budget?Math.min(100,Math.round(used*100/budget)):null},
  {k:'需关注活动',v:risk.length+' 个',h:risk.length?'见下方诊断':'当前没有异常',ico:risk.length?'TriangleAlert':'ShieldCheck',c:risk.length?'#d9534f':'#0f9d7c',hot:!!risk.length}
 ].map(s=>`<div class="card ozAdOvStat${s.hot?' isHot':''}" style="--c:${s.c}">
  <div class="ozAdOvStatHead"><i class="ozAdOvIco">${icon(s.ico,15)}</i><small>${s.k}</small>${s.d==null?'':`<em class="ozAdOvDelta ${s.d>=0?'up':'down'}">${s.d>=0?'▲':'▼'} ${Math.abs(s.d*100).toFixed(1)}%</em>`}</div>
  <strong>${s.v}</strong>${s.bar==null?'':`<div class="ozAdOvBar" title="已用 ${ozPct(used/budget)}"><i style="width:${s.bar}%"></i></div>`}
  <em class="ozAdOvHint">${s.h}</em></div>`).join('')
 const h3=(ico,c,txt,sub)=>`<h3><i class="ozAdH" style="--c:${c}">${icon(ico,14)}</i><span>${txt}</span>${sub?`<small>${sub}</small>`:''}</h3>`
 // 结构：计费方式(+CPC 位置) 同源拆，占比按花费
 const groups=[{name:'CPC · 搜索',items:list.filter(c=>ozCpc(c)&&!(c.place==='搜索和推荐'))},{name:'CPC · 搜索和推荐',items:list.filter(c=>ozCpc(c)&&c.place==='搜索和推荐')},{name:'CPO 按订单付费',items:list.filter(c=>!ozCpc(c))}]
 const cols=['#6155ee','#958aff','#1268df']
 const mix=groups.map((g,i)=>({...g,color:cols[i],spend:ozAdSum(g.items.map(c=>c.spend)),revenue:ozAdSum(g.items.map(c=>c.revenue)),cnt:g.items.length})).filter(g=>g.cnt)
 const donut=mix.some(g=>g.spend>0)?ozDonut(mix.map(g=>({name:g.name,value:g.spend,color:g.color})),ozMoney(spend),'总花费'):'<p class="muted">暂无花费</p>'
 const mixRows=mix.map(g=>{
  const share=spend?g.spend/spend:0
  return `<div class="ozAdMixRow"><div class="ozAdMixTop"><b>${esc(g.name)}</b><span>${g.cnt} 个活动</span><em>${ozMoney(g.spend)}</em></div><div class="ozAdMixBar"><i style="width:${Math.max(2,share*100).toFixed(1)}%;background:${g.color}"></i></div><div class="ozAdMixMeta"><span>占比 <b>${spend?ozPct(share):'—'}</b></span><span>成交额 <b>${ozMoney(g.revenue)}</b></span><span>ROAS <b>${g.revenue&&g.spend?(g.revenue/g.spend).toFixed(2):'—'}</b></span><span>ДРР <b>${g.revenue?ozPct(g.spend/g.revenue):'—'}</b></span></div></div>`
 }).join('')
 // 按店铺（仅 Performance 授权且在范围内）：店铺维度对比 + 合计行
 const sSize=2,sPages=Math.max(1,Math.ceil(perfShops.length/sSize)),sPg=Math.min(Math.max(1,+state.ozAdShopPg||1),sPages)
 const shopRows=perfShops.slice((sPg-1)*sSize,sPg*sSize).map(s=>{
  const cs=list.filter(c=>c.shop===s.i),sp=ozAdSum(cs.map(c=>c.spend)),rv=ozAdSum(cs.map(c=>c.revenue))
  const rc=cs.filter(c=>c.status==='运行中'&&ozCpc(c))
  return [`<b>${esc(s.name)}</b><small>${esc(s.market)} · ${esc(s.scheme)}</small>`,cs.filter(c=>c.status==='运行中').length+' / '+cs.length,ozMoney(ozAdSum(rc.map(c=>c.budget))),ozMoney(sp),spend?ozPct(sp/spend):'—',ozMoney(rv),sp&&rv?(rv/sp).toFixed(2):'—',rv?ozPct(sp/rv):'—',cs.filter(ozAdRisk).length]
 })
 if(perfShops.length>1)shopRows.push([`<b>合计</b><small>${perfShops.length} 家店铺</small>`,active.length+' / '+list.length,ozMoney(budget),ozMoney(spend),spend?'100.0%':'—',ozMoney(revenue),roas?roas.toFixed(2):'—',drr?ozPct(drr):'—',risk.length])
 const shopPager=sPages>1?`<div class="ozAdPager"><small>第 ${sPg} / ${sPages} 页 · 共 ${perfShops.length} 家店</small><button type="button" class="text" data-act="ozAdShopPg" data-key="${sPg-1}" ${sPg<=1?'disabled':''}>上一页</button><button type="button" class="text" data-act="ozAdShopPg" data-key="${sPg+1}" ${sPg>=sPages?'disabled':''}>下一页</button></div>`:''
 const rSize=5,rPages=Math.max(1,Math.ceil(risk.length/rSize)),rPg=Math.min(Math.max(1,+state.ozAdRiskPg||1),rPages)
 const riskRows=risk.slice((rPg-1)*rSize,rPg*rSize).map(c=>[`<b>${esc(c.name)}</b><small>${esc(c.id)}</small>`,esc(ozShop(c.shop).short),ozTag(ozAdRisk(c),'warn'),ozMoney(c.spend),ozAdRatio(c),ozAdCost(c),`<button class="text" data-act="ozDetail" data-kind="campaign" data-key="${esc(c.id)}">详情</button>`])
 const riskPager=rPages>1?`<div class="ozAdPager"><small>第 ${rPg} / ${rPages} 页 · 共 ${risk.length} 个</small><button type="button" class="text" data-act="ozAdRiskPg" data-key="${rPg-1}" ${rPg<=1?'disabled':''}>上一页</button><button type="button" class="text" data-act="ozAdRiskPg" data-key="${rPg+1}" ${rPg>=rPages?'disabled':''}>下一页</button></div>`:''
 const feed=ozAsFeed()
 const feedRows=feed.map(r=>`<div class="ozAdFeedRow"><span class="t">${esc(r.at)}</span><div class="m"><b>${esc(r.sname)}</b><small>${esc(r.sid)} · ${r.trigger==='自动'?'自动':'手动'}</small></div><span class="v"><b>${r.matched} / ${r.applied}</b><small>命中 / 执行</small></span></div>`).join('')
 return `<div class="ozAdOvStats">${stats}</div>
 <div class="ozAdOvRow ozAdOvRow--trend">
  <article class="card ozAdOvCard">${h3('ChartNoAxesCombined','#6155ee','花费与成交额趋势',`近 ${days} 天 · 柱 = 广告花费 · 线 = 估算成交额 · RUB`)}${trend}</article>
  <article class="card ozAdOvCard">${h3('TrendingUp','#0f9d7c','每日 ROAS','成交额 ÷ 花费')}${roasChart}</article>
 </div>
 <div class="ozAdOvRow ozAdOvRow--half">
  <article class="card ozAdOvCard">${h3('Layers','#7c4ddb','花费结构',`近 ${days} 天 · 按计费方式与展示位置`)}<div class="ozAdOvMix">${donut}<div class="ozAdMixList">${mixRows||'<p class="muted">暂无花费</p>'}</div></div></article>
  <article class="card ozAdOvCard">${h3('Zap','#c9791b','最近策略执行','手动 / 自动运行记录')}<div class="ozAdFeed">${feedRows||empty('尚无策略执行记录')}</div><p class="hintTxt">自动运行的策略在管理员点击「执行今日自动策略」时检查一次，结果写入运行记录。</p></article>
 </div>
 <article class="card ozAdOvCard">${h3('Store','#1268df','按店铺',`仅 Performance 授权且在范围内 · ${perfShops.length} 家`)}<div class="ozAdOvTbl ozAdOvTbl--num ozAdOvTbl--shop">${table(['店铺','运行中 / 活动','在投周预算','花费','花费占比','成交额','ROAS','ДРР','需关注'],shopRows)}</div>${shopPager}</article>
 <article class="card ozAdOvCard">${h3('TriangleAlert','#d9534f','需关注活动',`运行中活动 · 按当前所选周期诊断 · ${risk.length} 个`)}<div class="ozAdOvTbl ozAdOvTbl--num ozAdOvTbl--risk">${riskRows.length?table(['活动','店铺','提示','花费','ROAS','ДРР','操作'],riskRows):empty('当前没有需关注的活动')}</div>${riskPager}</article>`
}
function ozAdTabs(tab){
 const days=tab==='策略'?14:ozAdDays(),n=ozDb.campaigns.filter(ozAdAccess).length
 return `<div class="ozAdNav"><div>${['总览','活动','策略'].map(t=>`<button aria-pressed="${t===tab}" data-act="ozAdTab" data-key="${t}">广告${t}${t==='总览'?'':` <span>${t==='活动'?n:ozDb.adStrategies.length}</span>`}</button>`).join('')}</div>
 <small>${ozLastDays(days)[0]} 至 ${ozDay(0)} · RUB</small>${tab==='策略'?'':'<div class="ozAdRange">'+[7,14].map(k=>`<button aria-pressed="${k===days}" data-act="ozAdRange" data-key="${k}">近 ${k} 天</button>`).join('')+'</div>'}</div>`
}
function ozAdsPage(){
 const shops=ozScoped(),perf=shops.filter(s=>s.perf),missing=shops.filter(s=>!s.perf)
 if(!perf.length)return title('Ozon · 广告投放','Performance API 独立授权')+empty(shops.length?'当前店铺尚未接入广告账户，请在 Ozon 设置 → API 密钥中配置 Performance API。':'请调整顶部范围')
 const tab=['总览','活动','策略'].includes(state.ozAdTab)?state.ozAdTab:'总览'
 if(tab==='策略')return ozAdStrategyPage()
 const write=roleOf()!=='只读'
 const head=title('Ozon · 广告投放',`已接入 ${perf.length} 家广告账户 · CPC 按点击付费 · CPO 按订单付费，仅展示报表${missing.length?' · '+missing.map(s=>esc(s.short)).join('、')+' 未授权 Performance API，已排除':''}`,write?'<button class="primary" data-act="ozAdNew">'+icon('Plus',14)+' 新建 CPC 活动</button>':'')
 if(tab==='总览')return head+ozAdTabs('总览')+ozAdBoard(ozDb.campaigns.filter(ozAdAccess).map(ozAdPeriod))
 const {base,risk,list}=ozAdList(),pg=ozPage(list,10)
 const picked=state.ozAdpick=write?(state.ozAdpick||[]).filter(id=>list.some(c=>c.id===id&&ozAdWritable(c))):[]
 const eligible=pg.rows.filter(ozAdWritable),all=eligible.length&&eligible.every(c=>picked.includes(c.id))
 const rows=pg.rows.map(c=>{
  const warn=ozAdRisk(c),can=write&&ozAdWritable(c)
  return [
   ...(write?[can?`<input type="checkbox" data-act="ozAdPick" data-key="${esc(c.id)}" ${picked.includes(c.id)?'checked':''} aria-label="选择${esc(c.name)}">`:'']:[]),
   `<div class="ozAdName"><b>${esc(c.name)}</b><small>${esc(c.id)} · ${esc(ozShop(c.shop).short)}</small></div>`,
   ozBadge(c.status)+`<small>${ozAdType(c)} · ${ozCpc(c)?esc(c.place||'搜索'):'报表只读'}</small>`,
   ozAdMeter(c),
   `<b>${ozMoney(c.spend)}</b><small>日均 ${ozMoney(c.spend/ozAdDays())}</small>`,
   `${ozMoney(c.revenue)}<small>${ozNum(c.orders)} 单</small>`,
   `<b>${ozAdRatio(c)}</b> / ${ozAdCost(c)}<small class="${warn?'ozAdWarn':''}">${warn||(!c.spend?'暂无花费':'')}</small>`,
   `<div class="ozAdOps"><button class="text" data-act="ozDetail" data-kind="campaign" data-key="${esc(c.id)}">详情</button>${can?btn('调整','ozAdEdit',c.id)+btn(c.status==='运行中'?'暂停':'恢复','ozAdToggle',c.id):''}</div>`
  ]
 })
 const bulk=picked.length?`<div class="bulkDock">已选 ${picked.length} 个 CPC ${btn('批量暂停','ozAdBulk','pause')}${btn('批量恢复','ozAdBulk','resume')}${btn('取消选择','ozAdPickClear')}</div>`:''
 const select=(f,opts,label)=>`<select aria-label="${label}" data-ozsortf="${f}">${opts.map(([v,l])=>`<option value="${v}" ${v===state[f]?'selected':''}>${l}</option>`).join('')}</select>`
 return head+ozAdTabs('活动')+
 `<article class="card ozAdDesk"><div class="filters">${['','运行中','已暂停','已结束'].map(v=>ozChip('ozAdS',v,(v||'全部')+' '+base.filter(c=>!v||c.status===v).length,state.ozAdS||'')).join('')}
 ${ozChip('ozAdRisk','1','需关注 '+risk.length,state.ozAdRisk)}${perf.length>1?select('ozAdShop',[['','全部店铺'],...perf.map(s=>[String(s.i),s.short])],'店铺'):''}${select('ozAdF',[['','全部类型'],['CPC','CPC'],['CPO','CPO']],'计费方式')}
 ${select('ozAdSort',[['spend','花费 ↓'],['revenue','成交额 ↓'],['roas','ROAS ↓'],['drr','ДРР ↓'],['orders','订单 ↓'],['new','创建顺序']],'降序排列')}
 ${ozSearchBox('活动 / 店铺 / SKU / 货号')}${btn('重置筛选','ozAdClear')}${list.length?btn('导出 CSV','ozAdExport'):''}</div>
 ${rows.length?table([...(write?[eligible.length?`<input type="checkbox" data-act="ozAdAll" aria-label="选择本页可操作活动" ${all?'checked':''}>`:'']:[]),'广告活动 / 店铺','状态 / 投放','周预算 / 消耗','花费','成交额','ROAS / ДРР','操作'],rows)+ozPager(pg):empty('没有匹配的活动，请调整条件或重置筛选')}
 <p class="hintTxt">Tengo 诊断仅检查运行中活动，阈值按当前所选周期（近 7 / 14 天）计算。商品不可售、周预算已用尽，或花费达到 ₽1,000 且无成交、ROAS 低于 2.4、费用占比 ДРР 达到 30% 时提示。阈值为演示值，请结合毛利判断。</p></article>`+bulk
}
function ozCampaignModal(id){
 const original=ozDb.campaigns.find(x=>x.id===id)
 if(!ozAdAccess(original))return
 const c=ozAdPeriod(original),cycle=ozAdCycle(c)
 const days=ozLastDays(ozAdDays()),risk=ozAdRisk(c)
 const rows=c.points.map(x=>[x.day,ozMoney(x.spend),ozMoney(x.revenue),ozNum(x.orders)]).reverse()
 const items=ozAdProducts(c)
 const logs=(c.log||[]).map(r=>[esc(r.at),esc(ozMember(r.by).name||r.by),esc(r.text)])
 const changes=logs.length?'<details class="ozAdHistory"><summary>广告页操作记录 · '+logs.length+'</summary>'+table(['时间','操作人','变更'],logs)+'</details>':''
 const adjust=roleOf()!=='只读'&&ozAdWritable(c)?btn('调整活动','ozAdEdit',esc(c.id)):''
 modal('广告活动 · '+esc(c.name),ozKvTable([
  ['活动 / 店铺',esc(c.id)+' · '+esc(ozShop(c.shop).name)+' · '+ozBadge(c.status)+' '+adjust],
  ['计费与投放',ozCpc(c)?'CPC · '+esc(c.place||'搜索')+' · 周预算 '+ozMoney(c.budget)+' · 平均点击成本目标 '+ozMoney(c.bid)+' · 单日最多约 '+ozMoney(ozAdDayCap(c))+'（周预算 25%）':'CPO · 按订单付费，费率及资格请在 Ozon 后台确认'],
  ...(cycle?[[`预算周期 · ${cycle.range}`,`已用 ${ozMoney(cycle.used)} · 剩余 ${ozMoney(cycle.left)} · ${cycle.percent}%${cycle.used>c.budget?' · 超出当前预算，结算调整以平台报表为准':''}`]]:[]),
  ['商品',items.map(p=>esc(p.name)+' · SKU '+esc(p.sku)+' · '+esc(p.offerId)+' · '+esc(ozVariantTxt(p))+' · '+esc(p.audit)+' · 库存 '+ozAdStock(p)).join('<br>')||'历史报表未关联商品明细'],
  ['近 14 天流量',ozNum(c.impressions)+' 曝光 · '+ozNum(c.clicks)+' 点击 · CTR '+(c.impressions?ozPct(c.clicks/c.impressions):'—')+' · 平均点击成本 '+(c.clicks?'₽'+(original.spend/c.clicks).toFixed(2):'—')],
  ['近 '+ozAdDays()+' 天',ozMoney(c.spend)+' 花费 · '+ozMoney(c.revenue)+' 成交 · '+c.orders+' 单 · ROAS '+ozAdRatio(c)+' · ДРР '+ozAdCost(c)],
  ['建议',risk?risk+' · '+(ozAdBlocked(c)?'先核查库存及商品审核结果':cycle?.left===0?'检查周期结束日和订单毛利，再决定是否增加预算':ozCpc(c)?'检查商品转化与毛利，再决定是否收紧出价':'核对订单归因及单笔毛利，在 Ozon 后台管理'):'暂无需处理的异常']
 ])+changes+'<h4 class="apiDocSec">每日花费 · 近 '+ozAdDays()+' 天</h4>'+ozBarChart(days,c.daily.slice(-ozAdDays()),v=>ozMoney(v))+
 table(['日期','花费','估算成交额','估算订单'],rows)+'<p class="hintTxt">本地报表按每日花费分摊成交额及订单，合计与活动一致。</p>',true)
}
function ozAdExport(){
 const data=[['活动 ID','名称','统计起止','店铺','模式','状态','周预算 RUB','预算周期','周期剩余 RUB','14 天曝光','14 天点击','花费 RUB','估算成交 RUB','订单','ROAS','ДРР'],...ozAdList().list.map(c=>[c.id,c.name,ozLastDays(ozAdDays())[0]+' 至 '+ozDay(0),ozShop(c.shop).name,ozAdType(c),c.status,ozCpc(c)?c.budget:'',ozAdCycle(c)?.range||'',ozAdCycle(c)?.left??'',c.impressions,c.clicks,c.spend,c.revenue,c.orders,ozAdRatio(c),ozAdCost(c)])]
 const csv=data.map(row=>row.map(v=>'"'+String(v).replace(/^(?=\s*[=+@-])/,"'").replace(/"/g,'""')+'"').join(',')).join('\r\n')
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}))
 a.download='Ozon_广告_近'+ozAdDays()+'天.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
function ozAdOptions(){
 const shop=+document.getElementById('ozAS').value
 const currentId=dialog.querySelector('[data-act=ozAdSave]').dataset.key
 const current=ozDb.campaigns.find(c=>c.id===currentId)
 document.getElementById('ozAdFind').value=''
 const items=ozDb.products.filter(p=>p.shop===shop&&ozAdReady(p))
 document.getElementById('ozAdGoods').innerHTML=items.map(p=>{
  const busy=ozAdBusy(shop,p.offerId,currentId)
  return `<label${busy?' class="ozAdOff"':''}><input type="checkbox" name="ozOffer" ${current?.offers.includes(p.offerId)?'checked':''} ${busy?'disabled':''} value="${esc(p.offerId)}"><span>${esc(p.name)}<small>SKU ${esc(p.sku)} · ${esc(p.offerId)} · ${esc(ozVariantTxt(p))} · 库存 ${ozAdStock(p)}${busy?' · 已在 '+esc(busy):''}</small></span></label>`
 }).join('')||'该店铺暂无可投商品'
 ozAdCount()
}
const ozAdOffers=()=>Array.from(dialog.querySelectorAll('[name=ozOffer]:checked'),el=>el.value)
function ozAdCount(){
 const offers=ozAdOffers(),min=ozAdMin({offers}),budget=document.getElementById('ozAB'),b=+budget.value
 let t=offers.length?'已选 '+offers.length+' 件 · 最低周预算 '+ozMoney(min):'尚未选择商品'
 if(b>0)t+=' · 单日最多约 '+ozMoney(Math.round(b*.25))
 if(offers.length&&b<min)t+=' · 还差 '+ozMoney(min-b)
 document.getElementById('ozAdCount').textContent=t
 budget.min=min||0
}
document.addEventListener('input',e=>{
 if(e.target.id==='ozAB')ozAdCount()
 if(['ozAsVal','ozAsPct','ozAsMin','ozAsName'].includes(e.target.id))ozAsPreview()
 if(e.target.id!=='ozAdFind')return
 const q=e.target.value.trim().toLowerCase()
 const labels=[...dialog.querySelectorAll('#ozAdGoods label')]
 labels.forEach(el=>el.hidden=!el.textContent.toLowerCase().includes(q))
 document.getElementById('ozAdNoMatch').hidden=!labels.length||labels.some(el=>!el.hidden)
})
document.addEventListener('change',e=>{
 if(e.target.id==='ozAsMetric'){document.getElementById('ozAsVal').value=OZ_AS_DEF[e.target.value];ozAsFields();return}
 if(['ozAsAct','ozAsOp'].includes(e.target.id))ozAsFields()
 if(e.target.id==='ozAS')ozAdOptions()
 if(e.target.name==='ozOffer')ozAdCount()
 if(e.target.dataset.act==='ozAdAll'){
  const set=new Set(state.ozAdpick)
  ozPage(ozAdList().list,10).rows.filter(ozAdWritable).forEach(c=>e.target.checked?set.add(c.id):set.delete(c.id))
  state.ozAdpick=[...set];render()
 }
})
function ozAdForm(c){
 const shops=ozScoped().filter(s=>s.perf)
 if(!shops.length)return
 modal(c?'调整 CPC · '+esc(c.id):'新建 CPC 活动',`
 <div class="ozAdForm">
 <div class="ozModalRow"><label>广告账户<select id="ozAS" ${c?'disabled':''}>${shops.map(s=>`<option value="${s.i}" ${s.i===c?.shop?'selected':''}>${esc(s.name)}</option>`).join('')}</select></label>
 <label class="ozSpan2">活动名称<input id="ozAN" maxlength="80" value="${esc(c?.name||'')}" placeholder="例如 冬季耳机推广"></label></div>
 <section class="ozAdPick">
 <div class="ozAdFind"><h4>投放商品 <em>在售且有库存 · 同一商品仅限一个未结束 CPC 活动</em></h4><input type="search" id="ozAdFind" aria-label="查找投放商品" placeholder="商品名 / SKU / 货号"></div>
 ${c&&ozAdBlocked(c)?'<p class="ozAlert">原商品中有缺失或不可售项，保存后将以本次勾选的商品替换。</p>':''}
 <div class="ozAdGoods" id="ozAdGoods"></div><p id="ozAdNoMatch" hidden>没有符合条件的商品</p>
 <p id="ozAdCount" aria-live="polite"></p>
 </section>
 <div class="ozModalRow"><label>展示位置<select id="ozAdPlace" ${c?'disabled':''}><option>搜索</option><option ${c?.place==='搜索和推荐'?'selected':''}>搜索和推荐</option></select></label>
 <label>周预算 (₽)<input type="number" id="ozAB" value="${c?.budget??4000}" min="${c?ozAdMin(c):0}" step="100"></label>
 <label>平均点击成本目标 (₽)<input id="ozABid" type="number" min="1" value="${c?.bid??15}"></label></div>
 <ul class="ozFormTip"><li>每件商品每周至少 ₽2,000；周期从创建日起 7 天，单日最多扣周预算的 25%。</li><li>出价策略仅模拟 Ozon 的「平均点击成本」一种（另有自动策略 / 顶部展示 / 目标 ДРР 未纳入），实际最低出价随类目、价格和位置变化。</li><li>已在其它未结束 CPC 活动中的商品不可选（CPO 清单独立）。保存仅影响本机。</li></ul>
 </div>
 <div class="actions">${btn('取消','draftCancel')}${btn(c?'保存调整':'创建并模拟投放','ozAdSave',c?.id||'','primary')}</div>`,true)
 ozAdOptions()
}
function ozAdSave(id){
 const get=k=>document.getElementById(k).value.trim()
 const c=ozDb.campaigns.find(x=>x.id===id),shop=+get('ozAS'),name=get('ozAN'),budget=+get('ozAB'),bid=+get('ozABid')
 if(!ozAdAccess({shop})||id&&(!ozAdWritable(c)||c.shop!==shop))return notify('授权范围或活动状态已改变')
 if(!name)return notify('请填写活动名称')
 const offers=ozAdOffers()
 if((!offers.length||offers.some(o=>!ozDb.products.some(p=>p.shop===shop&&p.offerId===o&&ozAdReady(p)))))return notify('请选择本店在售有库存商品')
 const busy=offers.find(o=>ozAdBusy(shop,o,id))
 if(busy)return notify('商品 '+busy+' 已加入其它未结束的 CPC 活动，请移除后再保存')
 if(!Number.isSafeInteger(budget)||budget<ozAdMin({offers}))return notify('请输入整数周预算，最低 '+ozMoney(ozAdMin({offers})))
 if(!Number.isSafeInteger(bid)||bid<1)return notify('平均点击成本目标须为正整数')
 if(c){
  const delta=[]
  if(c.name!==name)delta.push('更名为 '+name)
  if(c.budget!==budget)delta.push('周预算 '+ozMoney(c.budget)+' → '+ozMoney(budget))
  if(c.bid!==bid)delta.push('点击目标 '+ozMoney(c.bid)+' → '+ozMoney(bid))
  if(c.offers.join()!==offers.join())delta.push('商品 '+offers.join('、'))
  if(delta.length)ozAdRecord(c,delta.join(' · '))
  Object.assign(c,{name,budget,bid,offers,offerId:offers[0]})
 }
 else{
  const seq=Math.max(8800,...ozDb.campaigns.map(x=>Number(x.id.split('-')[1])||0))+1
  ozDb.campaigns.unshift({id:'PC-'+seq,name,shop,offers,place:get('ozAdPlace'),budget,bid,period:'week',created:'2026-12-16',started:'2026-12-16',type:'按点击付费 (CPC)',status:'运行中',daily:Array(OZ_DAYS).fill(0),hist:Array(OZ_DAYS).fill(0),spend:0,revenue:0,orders:0,clicks:0,impressions:0,roas:0,drr:0,ctr:0,cpc:0})
  ozAdRecord(ozDb.campaigns[0],'创建活动 · 周预算 '+ozMoney(budget)+' · '+offers.length+' 件商品')
  Object.assign(state,{ozAdF:'',ozAdS:'',ozAdRisk:'',ozQ:'',ozPg:1,ozAdSort:'new'})
 }
 ozSave();dialog.close();render();notify(c?'调整已保存':'已创建 CPC 活动，等待报表数据')
}
function ozAdChange(ids,to,commit){
 const visible=new Set(ozAdList().list.map(c=>c.id))
 const rows=ozDb.campaigns.filter(c=>visible.has(c.id)&&ids.includes(c.id)&&ozAdWritable(c)&&c.status!==to&&(to==='已暂停'||!ozAdBlocked(c)))
 if(!rows.length)return notify('没有可变更的活动，请检查状态及商品库存')
 if(!commit){
  state.ozAdPlan={ids:rows.map(c=>c.id),to,summary:JSON.stringify(rows)}
  return modal('确认'+(to==='已暂停'?'暂停':'恢复')+' '+rows.length+' 个活动',table(['店铺','活动','周预算'],rows.map(c=>[ozShopCell(c.shop),esc(c.name),ozMoney(c.budget)]))+
  `<p>跳过 ${ids.length-rows.length} 个状态相同或商品不可售的活动。</p><div class="actions">${btn('取消','draftCancel')}${btn('确认变更','ozAdCommit','','primary')}</div>`)
 }
 if(rows.length!==ids.length||state.ozAdPlan?.summary!==JSON.stringify(rows))return notify('范围或状态已变化，请重新选择')
 rows.forEach(c=>{ozAdRecord(c,c.status+' → '+to);c.status=to})
 state.ozAdPlan=null;state.ozAdpick=[];ozSave();dialog.close();render();notify(rows.length+' 个活动已更新')
}

// ================= 广告策略（Tengo 自研）：按条件筛选未结束活动并执行 暂停 / 调预算 / 调出价 =================
const OZ_AS_METRIC={roas:'ROAS（14 天）',drr:'ДРР（14 天）',spend:'花费（14 天）'}
const ozAsMetric=c=>c.spend>0?c.revenue/c.spend:0
function ozAsVal(c,m){return m==='roas'?ozAsMetric(c):m==='drr'?(c.revenue>0?c.spend/c.revenue:0):(+c.spend||0)}
function ozAsHit(c,cond){
 const v=ozAsVal(c,cond.metric),t=+cond.val
 return cond.op==='<'?v<t:cond.op==='<='?v<=t:cond.op==='>='?v>=t:v>t
}
function ozAsEval(s){
 const cs=ozDb.campaigns.filter(c=>ozAdWritable(c)&&(s.act.type==='pause'||!ozAdBlocked(c))&&c.status==='运行中'&&c.spend>0&&c.spend>=(s.minSpend||0)&&(s.cond.metric!=='drr'||c.revenue>0))
 return cs.filter(c=>ozAsHit(c,s.cond)).map(c=>{
  if(s.act.type==='pause')return {c,next:'暂停'}
  const field=s.act.type==='budget_pct'?'budget':'bid',floor=field==='budget'?ozAdMin(c):1
  const to=Math.max(floor,Math.round(c[field]*(1+s.act.val/100)))
  const reason=!Number.isSafeInteger(to)?'金额超出范围':to===c[field]?'已达下限或取整后无变化':''
  return {c,field,to,reason,next:reason?'跳过 · '+reason:ozMoney(c[field])+' → '+ozMoney(to)}
 })
}
function ozAsApply(s,skip){
 const hit=ozAsEval(s);let applied=0;const skipped=[]
 hit.forEach(({c,field,to,reason,next})=>{
  if(reason){skipped.push(c.id+' '+reason);return}
  if(skip&&skip(c.id)){skipped.push(c.id+' 当日已由 AI 自动化处理（互斥跳过）');return}
  ozAdRecord(c,s.id+' · '+ozAsAction(s)+' · '+next)
  if(field)c[field]=to
  else c.status='已暂停'
  applied++
 })
 return {hit,applied,skipped}
}
const ozAsLabel=s=>s.cond.metric==='drr'?(s.cond.val*100).toFixed(1)+'%':s.cond.val
const ozAsAction=s=>s.act.type==='pause'?'暂停活动':(s.act.type==='budget_pct'?'周预算 ':'点击目标 ')+(s.act.val>0?'+':'')+s.act.val+'%'
const ozAsCondition=s=>OZ_AS_METRIC[s.cond.metric].replace('（14 天）','')+' '+s.cond.op+' '+ozAsLabel(s)+(s.cond.metric==='spend'?' ₽':'')
function ozAsShops(res){
 const m=new Map()
 res.forEach(({c})=>m.set(c.shop,(m.get(c.shop)||0)+1))
 return [...m].map(([i,n])=>ozShop(i).short+' '+n)
}
function ozAsImpact(res){
 const valid=res.filter(x=>!x.reason)
 if(!valid.length)return '暂无可执行项'
 if(valid[0].field!=='budget')return '可执行 '+valid.length+' 个活动'
 const delta=valid.reduce((t,x)=>t+x.to-x.c.budget,0)
 return '周预算合计 '+(delta>0?'+':'−')+ozMoney(Math.abs(delta))
}
const OZ_AS_DAY='2026-12-16'
// 自动运行：管理员点击「执行今日自动策略」时按同一引擎检查一次，结果写入运行记录（trigger='自动'）
function ozAsAuto(){
 if(roleOf()!=='管理员'||ozScoped().length!==ozonShops().length)return 0
 let n=0
 // 互斥：同一活动当日已被 AI 自动化暂停 / 调预算成功，广告策略当日跳过，不重复调整
 const autoHandled=id=>{const A=ozDb.automation;return !!(A&&Array.isArray(A.runs)&&A.runs.some(r=>String(r.at).slice(0,10)===OZ_AS_DAY&&(r.steps||[]).some(st=>st.result==='成功'&&st.plan&&st.plan.campaignId===id&&(st.plan.kind==='pause_ad'||st.plan.kind==='budget'))))}
 for(const s of ozDb.adStrategies){
  if(!s.auto||s.status!=='运行中'||s.lastAuto===OZ_AS_DAY)continue
  s.lastAuto=OZ_AS_DAY
  const res=ozAsApply(s,autoHandled)
  s.runs=(s.runs||[]).slice(0,5)
  s.runs.unshift({trigger:'自动',rule:ozAsCondition(s)+' · 最低花费 '+ozMoney(s.minSpend||0)+' → '+ozAsAction(s),changes:res.hit.map(x=>x.c.id+' '+x.next),at:OZ_AS_DAY.slice(5)+' 00:30',matched:res.hit.length,applied:res.applied,skipped:res.skipped})
  n+=res.applied
 }
 return n
}
function ozAsFeed(limit=5){
 const rows=[]
 ozDb.adStrategies.forEach(s=>(s.runs||[]).forEach(r=>rows.push({at:r.at||'',sid:s.id,sname:s.name,trigger:r.trigger||'手动',matched:r.matched||0,applied:r.applied||0,changes:r.changes||[]})))
 return rows.sort((a,b)=>String(b.at).localeCompare(String(a.at))).slice(0,limit)
}
function ozAdStrategyPage(){
 const write=roleOf()!=='只读',f=state.ozAsF||'',q=(state.ozQ||'').trim().toLowerCase()
 const base=ozDb.adStrategies.filter(s=>!q||[s.name,s.id].join(' ').toLowerCase().includes(q))
 const pg=ozPage(base.filter(s=>!f||s.status===f),10)
 const cards=pg.rows.map(s=>{
  const r=s.runs?.[0],res=ozAsEval(s),active=s.status==='运行中',id=esc(s.id)
  const kind=s.act.type==='pause'?'stop':s.act.val>0?'up':'down'
  const autoTag=s.auto?ozTag((s.lastAuto===OZ_AS_DAY?'自动 · 今日已检查':'自动 · 待检查'),'info'):ozTag('手动','')
  const cov=ozAsShops(res)
  return `<article class="card ozAsTile ${kind}">
   <header><div><small>${id}</small><h3>${esc(s.name)}</h3></div><span class="ozAsTags">${autoTag}${ozBadge(s.status)}</span></header>
   <div class="ozAsLogic"><div><small>当近 14 天</small><b>${esc(ozAsCondition(s))}</b></div>${icon('ArrowRight',16)}<div><small>执行动作</small><b>${esc(ozAsAction(s))}</b></div></div>
   <div class="ozAsSummary"><span>最低花费 ${s.minSpend?ozMoney(s.minSpend):'大于零'}</span><span>命中 <b>${res.length}</b> 个活动</span><span>覆盖 <b>${cov.length}</b> 家店</span></div>
   ${res.length?`<small class="ozAsCov">店铺分布 · ${esc(cov.join(' / '))}</small>`:''}
   <strong>${ozAsImpact(res)}</strong>
   <small>最近运行 · ${r?esc(r.at)+' · '+(r.trigger==='自动'?'自动':'手动')+' · 执行 '+r.applied+' 项':'尚无记录'}</small>
   <footer>${btn('试算与记录','ozASDry',id)}${write?btn(s.auto?'改手动':'自动运行','ozASTglAuto',id)+btn('编辑','ozASEdit',id)+btn(active?'暂停':'恢复','ozASTgl',id)+(roleOf()==='管理员'?btn('删除','ozASDel',id):'')+(active?btn('运行','ozASRun',id,'primary'):''):''}</footer></article>`
 }).join('')
 return title('Ozon · 广告策略','Tengo 策略（手动试算 / 自动运行）· 仅匹配当前范围有花费的运行中 CPC · 执行前可试算，执行后写入运行记录',write?(roleOf()==='管理员'?btn('执行今日自动策略','ozASDayAsk'):'')+'<button class="primary" data-act="ozASNew">'+icon('Plus',14)+' 新建策略</button>':'')+ozAdTabs('策略')+
 `<div class="filters">${['','运行中','已暂停'].map(v=>ozChip('ozAsF',v,(v||'全部')+' '+base.filter(s=>!v||s.status===v).length,f)).join('')}${ozSearchBox('搜索策略名称 / ID')}</div>`+
 (cards?`<div class="ozAsTiles">${cards}</div>${ozPager(pg)}<p class="hintTxt">策略在工作区共享。试算金额为本次预算上限的变化，不代表实际扣费。手动运行：点「运行」→ 试算 → 确认执行；自动运行：开启后管理员点击「执行今日自动策略」时检查并执行一次，运行记录标「自动」。重复运行会按最新数值再次调整。</p>`:empty('当前筛选下没有广告策略'))
}
const OZ_AS_DEF={roas:2.5,drr:15,spend:1000}
const OZ_AS_STEP={roas:'0.1',drr:'1',spend:'100'}
// 表单草稿 → 校验 → 实时试算；表单、保存共用同一份校验口径
function ozAsDraft(){
 const v=id=>(document.getElementById(id)||{}).value
 const num=id=>{const s=(v(id)||'').trim();return s===''?NaN:+s}
 const metric=v('ozAsMetric')||'roas',type=v('ozAsAct')||'budget_pct'
 return {name:(v('ozAsName')||'').trim(),metric,op:v('ozAsOp')||'<',threshold:num('ozAsVal'),type,pct:num('ozAsPct'),minSpend:num('ozAsMin'),auto:v('ozAsAuto')==='auto'}
}
function ozAsCheck(f){
 if(!f.name)return '请填写策略名称'
 if(!Number.isSafeInteger(f.minSpend)||f.minSpend<0)return '最低累计花费应是非负整数'
 if(!Number.isFinite(f.threshold)||!(f.threshold>0))return '阈值需大于 0'
 if(f.type!=='pause'&&(!Number.isInteger(f.pct)||!f.pct||f.pct<=-100||f.pct>100))return '幅度需为 −99 至 100 的整数，不能为 0'
 return ''
}
const ozAsStrategy=f=>({name:f.name,minSpend:f.minSpend,auto:!!f.auto,cond:{metric:f.metric,op:f.op,val:f.metric==='drr'?f.threshold/100:f.threshold},act:{type:f.type,val:f.type==='pause'?0:f.pct}})
function ozAsFields(){
 const f=ozAsDraft(),val=document.getElementById('ozAsVal')
 document.getElementById('ozAsUnit').textContent={roas:'ROAS',drr:'ДРР (%)',spend:'花费 (₽)'}[f.metric]
 val.step=OZ_AS_STEP[f.metric];val.placeholder='如 '+OZ_AS_DEF[f.metric]
 document.getElementById('ozAsPct').disabled=f.type==='pause'
 ozAsPreview()
}
function ozAsPreview(){
 const box=document.getElementById('ozAsPreview');if(!box)return
 const f=ozAsDraft(),err=ozAsCheck(f)
 if(err){box.innerHTML='<small>填写校验</small><b class="ozAsPrevErr">'+esc(err)+'</b>';return}
 const res=ozAsEval(ozAsStrategy(f))
 box.innerHTML='<small>试算 · 按近 14 天当前数据'+(f.auto?' · 保存后按自动运行检查':'')+'</small><b>命中 '+res.length+' 个 · '+esc(ozAsImpact(res))+'</b>'+(res.length?'<em class="ozAsCov">覆盖 '+ozAsShops(res).length+' 家店：'+esc(ozAsShops(res).join(' / '))+'</em>':'')
}
function ozAsForm(s){
 const metric=s?s.cond.metric:'roas',op=s?s.cond.op:'<',act=s?s.act.type:'budget_pct'
 modal(s?'编辑策略 · '+esc(s.id):'新建广告策略',`
 <div class="ozAsForm">
 <div class="ozModalRow"><label class="ozSpan2">策略名称<input id="ozAsName" maxlength="60" value="${esc(s?.name||'')}" placeholder="例如 低回报收紧预算"></label>
 <label>最低累计花费 (₽)<input type="number" min="0" step="100" id="ozAsMin" value="${s?s.minSpend||0:1000}"></label></div>
 <div class="ozModalRow"><label>近 14 天指标<select id="ozAsMetric"><option value="roas">ROAS</option><option value="drr">ДРР（费用占比）</option><option value="spend">花费</option></select></label>
 <label>比较<select id="ozAsOp"><option value="<">低于（&lt;）</option><option value="<=">不高于（≤）</option><option value=">=">不低于（≥）</option><option value=">">高于（&gt;）</option></select></label>
 <label><span>阈值 · <span id="ozAsUnit"></span></span><input id="ozAsVal" type="number" min="0" value="${s?s.cond.metric==='drr'?+(s.cond.val*100).toFixed(6):s.cond.val:OZ_AS_DEF.roas}"></label></div>
 <div class="ozModalRow"><label>动作<select id="ozAsAct"><option value="budget_pct">调整周预算</option><option value="bid_pct">调整平均点击成本目标</option><option value="pause">暂停活动</option></select></label>
 <label>幅度 (%)<input id="ozAsPct" type="number" min="-99" max="100" step="1" value="${s?s.act.val||-20:-20}"></label>
 <label>执行方式<select id="ozAsAuto"><option value="manual">手动 · 点「运行」确认后执行</option><option value="auto">自动 · 管理员点击「执行今日自动策略」时执行</option></select></label></div>
 <div class="ozModalRow"><div class="ozAsPrev" id="ozAsPreview" aria-live="polite"></div></div>
 </div>
 <ul class="ozFormTip"><li>只匹配当前范围内有花费的运行中 CPC；ДРР 按百分数输入（15 表示 15%），无成交不参与 ДРР 条件。</li><li>幅度填整数，负数下调；选「暂停活动」时不需要幅度。</li><li>手动策略在「试算与记录」或「运行」确认后生效；自动策略保存 / 开启后按自动运行检查执行，结果同样写入运行记录（触发方式标「自动」）。</li></ul>
 <div class="actions">${btn('取消','draftCancel')}${btn(s?'保存修改':'创建策略','ozASNewDo',esc(s?.id||''),'primary')}</div>`,true)
 if(s)for(const [id,v] of [['ozAsMetric',metric],['ozAsOp',op],['ozAsAct',act],['ozAsAuto',s.auto?'auto':'manual']])document.getElementById(id).value=v
 ozAsFields()
}
function ozAdStrategyModal(id,confirm=false){
 const s=ozDb.adStrategies.find(x=>x.id===id);if(!s)return
 const res=ozAsEval(s)
 if(confirm)state.ozAsPreview=JSON.stringify([s.id,res])
 modal('广告策略 · '+esc(s.name),ozKvTable([
  ['策略 ID / 状态',`${esc(s.id)} · ${ozBadge(s.status)}`],
  ['条件',`${OZ_AS_METRIC[s.cond.metric]} ${esc(s.cond.op)} ${ozAsLabel(s)}`],
  ['动作',esc(ozAsAction(s))+' · '+ozAsImpact(res)],
  ['最低花费',s.minSpend?ozMoney(s.minSpend):'大于零'],
  ['执行方式',s.auto?'自动 · 管理员点击「执行今日自动策略」时检查一次（'+(s.lastAuto===OZ_AS_DAY?'今日已检查':'待检查')+'）':'手动 · 点「运行」试算确认后执行']
 ])+`<h4 class="apiDocSec">当前试算命中（运行中活动）</h4>`+(res.length?table(['活动','店铺','类型','近 14 天花费','ROAS','ДРР','执行后'],res.map(x=>[`<b>${esc(x.c.name)}</b><br><small>${esc(x.c.id)}</small>`,ozShopCell(x.c.shop),ozTag('CPC','info'),ozMoney(x.c.spend),`<b>${ozAsMetric(x.c).toFixed(2)}</b>`,x.c.revenue?ozPct(x.c.spend/x.c.revenue):'—',esc(x.next)])):'<p class="muted">当前没有命中的运行中活动。</p>')+
 `<h4 class="apiDocSec">运行记录</h4>`+((s.runs||[]).length?table(['时间','触发','命中','执行','变更计划','跳过'],s.runs.slice(0,6).map(r=>[esc(r.at),ozTag(r.trigger||'手动',r.trigger==='自动'?'info':'')+(r.operator?'<br>'+esc(ozMember(r.operator).name||r.operator):''),r.matched,r.applied,(r.rule?esc(r.rule)+'<br>':'')+esc((r.changes||[]).join('、')||'—'),esc((r.skipped||[]).join('、')||'—')])):'<p class="muted">尚未运行。</p>')+(confirm&&res.some(x=>!x.reason)?`<div class="actions">${btn('确认执行 '+res.filter(x=>!x.reason).length+' 项','ozASCommit',s.id,'primary')}</div>`:''),true)
}
function ozAdAct(d){
 const k=d.key||''
 if(/^oz(?:Ad|AS)/.test(d.act)&&roleOf()==='只读'&&!OZON_RO_ACTS.includes(d.act))return true
 if(d.act==='ozASDayAsk'||d.act==='ozASDayDo'){
  if(roleOf()!=='管理员'||ozScoped().length!==ozonShops().length){notify('请管理员切换至全部授权店铺');return true}
  const pending=ozDb.adStrategies.filter(s=>s.auto&&s.status==='运行中'&&s.lastAuto!==OZ_AS_DAY)
  if(!pending.length){notify('今日无待执行的自动策略');return true}
  if(d.act==='ozASDayAsk'){
   modal('执行今日自动策略',pending.map(s=>'<p>'+esc(s.name)+' · '+esc(ozAsAction(s))+' · 当前命中 '+ozAsEval(s).length+' 项</p>').join('')+'<p>全部授权店铺，按顺序重新判定，每日仅执行一次。</p>'+btn('确认执行','ozASDayDo','','primary'))
  }else{
   const before=JSON.stringify(ozDb),n=ozAsAuto()
   if(!ozSave()){ozDb=JSON.parse(before);notify('保存失败，已回滚');return true}
   dialog.close();render();notify('今日检查完成，执行 '+n+' 项')
  }
  return true
 }
 if(d.act==='ozAdRange'){state.ozAdDays=+k===7?7:14;state.ozPg=1;state.ozAdpick=[];state.ozAdRiskPg=1;state.ozAdShopPg=1;render();return true}
 if(d.act==='ozAdRiskPg'){state.ozAdRiskPg=Math.max(1,+k||1);render();return true}
 if(d.act==='ozAdShopPg'){state.ozAdShopPg=Math.max(1,+k||1);render();return true}
 if(d.act==='ozAdExport'){ozAdExport();return true}
 if(d.act==='ozAdClear'){Object.assign(state,{ozQ:'',ozAdF:'',ozAdShop:'',ozAdRisk:'',ozAdS:'',ozAdSort:'spend',ozPg:1});render();return true}
 if(d.act==='ozAdNew'){ozAdForm();return true}
 if(d.act==='ozAdSave'){ozAdSave(k);return true}
 if(d.act==='ozAdPickClear'){state.ozAdpick=[];render();return true}
 if(d.act==='ozAdBulk'){ozAdChange(state.ozAdpick||[],k==='pause'?'已暂停':'运行中');return true}
 if(d.act==='ozAdCommit'){const plan=state.ozAdPlan;if(plan)ozAdChange(plan.ids,plan.to,true);return true}
 if(d.act==='ozAdEdit'||d.act==='ozAdToggle'){
  const c=ozDb.campaigns.find(x=>x.id===k)
  if(ozAdWritable(c)){
   if(d.act==='ozAdEdit')ozAdForm(c)
   else ozAdChange([k],c.status==='运行中'?'已暂停':'运行中')
  }
  return true
 }
 if(d.act==='ozAdTab'){state.ozAdpick=[];state.ozAdTab=['总览','活动','策略'].includes(k)?k:'总览';state.ozQ='';state.ozPg=1;state.ozAdRiskPg=1;state.ozAdShopPg=1;render();return true}
 if(d.act==='ozASNew'||d.act==='ozASEdit'){
  const s=ozDb.adStrategies.find(x=>x.id===k)
  if(s||!k)ozAsForm(s)
  return true
 }
 if(d.act==='ozASNewDo'){
  const f=ozAsDraft(),err=ozAsCheck(f)
  if(err)return notify(err),true
  const values=ozAsStrategy(f)
  if(k){
   const s=ozDb.adStrategies.find(x=>x.id===k)
   if(!s)return notify('策略已删除'),true
   Object.assign(s,values)
  }else{
   ozDb.seq.adst=Math.max(ozDb.seq.adst||0,...ozDb.adStrategies.map(x=>+x.id.split('-')[1]||0))+1
   ozDb.adStrategies.unshift({id:'AS-'+ozDb.seq.adst,...values,status:'运行中',lastAuto:values.auto?'':'',runs:[]})
  }
  Object.assign(state,{ozAsF:'',ozQ:'',ozPg:1,ozAsPreview:null})
  ozSave();dialog.close();notify(k?'策略已更新':'已创建广告策略');render();return true
 }
 if(d.act==='ozASDry'){const s=ozDb.adStrategies.find(x=>x.id===k);if(s)ozAdStrategyModal(s.id);return true}
 if(d.act==='ozASRun'||d.act==='ozASCommit'){
  const s=ozDb.adStrategies.find(x=>x.id===k);if(!s)return true
  if(s.status!=='运行中')return notify('策略已暂停，请先恢复后再运行'),true
  if(d.act==='ozASRun'){ozAdStrategyModal(k,true);return true}
  if(state.ozAsPreview!==JSON.stringify([s.id,ozAsEval(s)]))return notify('试算结果已变化，请重新运行'),true
  state.ozAsPreview=null;dialog.close()
  const res=ozAsApply(s)
  s.runs=(s.runs||[]).slice(0,5);s.runs.unshift({trigger:'手动',operator:state.user,rule:ozAsCondition(s)+' · 最低花费 '+ozMoney(s.minSpend||0)+' → '+ozAsAction(s),changes:res.hit.map(x=>x.c.id+' '+x.next),at:nowStr().slice(5,16),matched:res.hit.length,applied:res.applied,skipped:res.skipped})
  ozSave();notify('策略「'+s.name+'」已运行：命中 '+res.hit.length+' · 执行 '+res.applied+' · 跳过 '+res.skipped.length);render();return true
 }
 if(d.act==='ozASTglAuto'){const s=ozDb.adStrategies.find(x=>x.id===k);if(!s)return true;s.auto=!s.auto;if(!ozSave()){s.auto=!s.auto;notify('保存失败，未切换');return true}notify('策略「'+s.name+'」已'+(s.auto?'开启自动运行，由管理员执行今日自动策略':'改为手动运行'));render();return true}
 if(d.act==='ozASTgl'){const s=ozDb.adStrategies.find(x=>x.id===k);if(!s)return true;s.status=s.status==='运行中'?'已暂停':'运行中';ozSave();notify('策略「'+s.name+'」已'+(s.status==='运行中'?'恢复':'暂停'));render();return true}
 if(d.act==='ozASDel'){const s=ozDb.adStrategies.find(x=>x.id===k);if(!s)return true;modal('删除策略',`<p>确认删除广告策略 <b>${esc(s.name)}</b>（${s.id}）？</p><div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="ozASDelDo" data-key="${esc(s.id)}">确认删除</button></div>`);return true}
 if(d.act==='ozASDelDo'){if(roleOf()!=='管理员')return true;ozDb.adStrategies=ozDb.adStrategies.filter(s=>s.id!==k);ozSave();dialog.close();notify('广告策略已删除');render();return true}
 return false
}