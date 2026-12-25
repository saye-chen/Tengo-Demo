// 固定演示汇率。库存、订单、活动是当前快照，报表使用所选周期。
const rates={CNY:['¥',1],USD:['US$',.14],MYR:['RM',.62],THB:['฿',4.8],PHP:['₱',8],SGD:['S$',.19],VND:['₫',3500]}
state.currency='CNY'
db.log??=[]
db.steps??={}
db.tasks??=[]
const nowStr=()=>new Date().toLocaleString()
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))
const scopeTools=()=>current.name==='经营看板'?'':('<select aria-label="时间范围" data-scope="days">'+[7,14,30].map(n=>`<option value="${n}" ${state.days===n?'selected':''}>近 ${n} 天</option>`).join('')+'</select>')+'<select aria-label="显示币种" data-scope="currency">'+Object.keys(rates).map(c=>`<option ${state.currency===c?'selected':''}>${c}</option>`).join('')+'</select><button data-act="more" aria-label="更多操作">'+icon('Settings',16)+'</button>'
const btn=(label,act,key='',cls='text')=>`<button class="${cls}" data-act="${act}" data-key="${key}">${label}</button>`
const inScope=t=>scoped().some(s=>s.i===t.shop)
const stage=o=>db.steps[o.number]||ordSeedStep(o)
const orderStatus=o=>ordStatus(o)
const pending=()=>orders.filter(o=>scoped().includes(o.shop)&&orderStatus(o)==='待发货')
// —— 商品域：币种、草稿状态与范围 ——
const decFor=c=>c==='VND'?0:2
const fmtCur=(v,c)=>rates[c]?rates[c][0]+Number(v).toLocaleString('en-US',{minimumFractionDigits:decFor(c),maximumFractionDigits:decFor(c)}):money(v)
const cnyToLocal=(v,code)=>+(v*rates[siteCurrency[code]][1]).toFixed(decFor(siteCurrency[code]))
const localToCny=(v,code)=>v/rates[siteCurrency[code]][1]
// 发布预检（preflight）在下方定义；此处按预检结果判断草稿是否完善。
function draftComplete(d){return preflight(d).every(x=>x.ok||x.warn)}
function draftState(d){
 if(!draftComplete(d))return '编辑中'
 const ts=d.targets||[]
 if(!ts.length)return '待发布'
 if(ts.some(t=>t.status==='发布中'))return '发布中'
 if(ts.some(t=>t.status==='待发布'))return '待发布'
 if(ts.some(t=>['失败','待核实'].includes(t.status)))return ts.some(t=>t.status==='成功')?'部分失败':'发布失败'
 return '已发布'
}
const draftInScope=d=>{
 const ss=scoped()
 if(d.type==='standard')return d.shopIdx!=null&&ss.some(s=>s.i===d.shopIdx)
 return ss.some(s=>d.merchantId&&s.merchantId===d.merchantId)||(d.targets||[]).some(t=>ss.some(s=>s.i===t.shopIdx))
}
const drafts=()=>db.drafts.filter(draftInScope)
const shopItemState=si=>si.status==='下架'?'下架':si.models.every(m=>m.stock===0)?'售罄':si.status
const stateTag=s=>status(s,['失败','待核实','编辑中','部分失败','发布失败','待授权','下架','售罄'].includes(s))
const getDraft=id=>db.drafts.find(d=>d.id===id)
const getShopItem=(shopIdx,itemId)=>db.shopItems.find(x=>x.shopIdx===shopIdx&&x.itemId===itemId)
// 成本价绑定（Tengo 内部字段，不写 Shopee）：只认用户填写过的值 —— 本店填写 > 全球商品草稿的站点真实成本 > 待绑定；不自动套用选品库参考价
function siCostInfo(si,m){
 if(+m.cost>0)return {cost:+m.cost,src:'override'}
 const gd=si.origin==='global'&&si.globalItemId?db.drafts.find(d=>d.globalItemId===si.globalItemId):null
 if(gd){const gms=gd.models||[],gm=gms.find(x=>m.globalModelId&&x.globalModelId===m.globalModelId)||gms.find(x=>x.sku&&x.sku===m.sku),code=stores[si.shopIdx]?stores[si.shopIdx].code:null,v=gm&&gm.siteCost&&code?(+gm.siteCost[code]||0):0
  if(v>0)return {cost:v,src:'global',site:code}}
 return {cost:0,src:'none'}
}
function siMargin(m,cost,code){
 const cny=localToCny(+m.price||0,code);if(!(cny>0)||!(cost>0))return null
 const meta=siteMeta[code]||{comm:.12},rate=(+meta.comm||0)+platformRates.txn+platformRates.service
 return {cny,rate,pct:(cny*(1-rate)-cost)/cny}
}
const pct1=v=>Math.round(v*1000)/10+'%'
const siCostSrcTxt={override:'本店填写',global:'继承全球商品站点成本'}
function siCostCell(si,s,key){
 const infos=si.models.map(m=>({m,...siCostInfo(si,m)}))
 const costs=[...new Set(infos.filter(x=>x.cost>0).map(x=>x.cost))].sort((a,b)=>a-b)
 const mgs=infos.map(x=>x.cost>0?siMargin(x.m,x.cost,s.code):null).filter(Boolean)
 const mps=[...new Set(mgs.map(x=>Math.round(x.pct*1000)/10))].sort((a,b)=>a-b)
 const unbound=infos.filter(x=>!x.cost).length
 const costTxt=!costs.length?'<span class="muted">待绑定</span>':costs.length>1?`¥${costs[0]} – ¥${costs[costs.length-1]}`:`¥${costs[0].toFixed(2)}`
 const mgTxt=mps.length?(mps.length>1?`${mps[0]}% – ${mps[mps.length-1]}%`:`${mps[0]}%`):''
 const tip=infos.map(x=>{const g=x.cost?siMargin(x.m,x.cost,s.code):null;return !g?`${x.m.label||'默认'}：待绑定成本`:`${x.m.label||'默认'}：售价折合 ¥${g.cny.toFixed(2)} − 成本 ¥${x.cost.toFixed(2)} − 平台费用 ${(g.rate*100).toFixed(1)}% → 毛利率 ${pct1(g.pct)}（${siCostSrcTxt[x.src]}${x.site?'（'+x.site+' 站点）':''}）`}).join('\n')+'\n毛利未扣广告、营销与物流，经营利润见财务管理'
 let html=`<div class="owCostV"><b>${costTxt}</b>${mgTxt?`<small class="${mgs.some(x=>x.pct<0)?'danger':''}">毛利率 ${mgTxt}</small>`:''}</div>`
 if(unbound)html+=`<button type="button" class="owCostBind" data-act="siCostEdit" data-key="${key}">${unbound===infos.length?'绑定成本价':'补 '+unbound+' 个 SKU'}</button>`
 let netBtn=''
 if(!unbound){const p=plItem(si,plCtx(state.days||14)),nps=[...new Set(p.models.map(x=>x.pct).filter(v=>v!=null).map(v=>Math.round(v*1000)/10))].sort((a,b)=>a-b)
  if(nps.length)netBtn=`<button type="button" class="owNetLink ${nps[0]<0?'neg':''}" data-act="profitBreak" data-key="${key}" title="单件预估净利 = 售价折算 − 成本 − 平台费用 − 广告分摊 − 活动让利（不含物流/退货）">净利率 ${nps.length>1?`${nps[0]}% – ${nps[nps.length-1]}%`:`${nps[0]}%`} ›</button>`}
 const editBtn=`<button type="button" class="owCostEdit" data-act="siCostEdit" data-key="${key}" title="修改采购成本价（Tengo 内部字段，不写 Shopee）">改成本</button>`
 return `<div class="owCost" title="${esc(tip)}">${html}${unbound?'':netBtn+editBtn}</div>`
}
function gpSiteList(d){
 const m=new Map();stores.filter(s=>s.mode==='global'&&s.merchantId===d.merchantId&&!db.disabled.includes(s.i)).forEach(s=>{if(!m.has(s.code))m.set(s.code,s)})
 ;(d.targets||[]).forEach(t=>{const s=stores[t.shopIdx];if(s&&!m.has(s.code))m.set(s.code,s)})
 return [...m.values()]
}
function gpCostCell(d){
 const gms=d.models||[],sites=gpSiteList(d)
 const vals=[],slots=gms.length*Math.max(1,sites.length);let missing=0
 gms.forEach(m=>sites.forEach(s=>{const v=m.siteCost?(+m.siteCost[s.code]||0):0;if(v>0)vals.push(v);else missing++}))
 const u=[...new Set(vals)].sort((a,b)=>a-b),allBound=missing===0&&u.length>0
 const txt=!u.length?'<span class="muted">待绑定</span>':u.length>1?`¥${u[0]} – ¥${u[u.length-1]}`:`¥${u[0].toFixed(2)}`
 const bySite=sites.map(s=>{const vs=[...new Set(gms.map(m=>m.siteCost?(+m.siteCost[s.code]||0):0).filter(x=>x>0))].sort((a,b)=>a-b);return s.code+' '+(vs.length?(vs.length>1?`¥${vs[0]}–¥${vs[vs.length-1]}`:`¥${vs[0].toFixed(2)}`):'待绑定')})
 const tip='全球商品 SKU 按站点绑定的真实成本（CNY）：'+bySite.join(' · ')+'。点击按 SKU 和站点填写 / 修改。'
 const btnHtml=allBound?`<button type="button" class="owCostEdit" data-act="gpCostEdit" data-key="${d.id}">改成本</button>`:`<button type="button" class="owCostBind" data-act="gpCostEdit" data-key="${d.id}">${!u.length?'绑定成本价':'补 '+missing+' 项'}</button>`
 return `<div class="owCost" title="${esc(tip)}"><div class="owCostV"><b>${txt}</b>${allBound?'<small>CNY · 分站点真实成本</small>':''}</div>${btnHtml}</div>`
}
// —— 单品利润拆解：平台费用 + 广告分摊 + 活动让利（全部同源：adDailyAgg / dayData / db.marketing）——
let _plMemo=null;
function plPromoOf(m,si,window){
 const mk=db.marketing||{};let sum=0,hits=0,topName='',topVal=0
 const on=(c,d)=>c&&c.startAt&&c.endAt&&c.startAt.slice(0,10)<=d&&c.endAt.slice(0,10)>=d&&!(c.ended&&c.endedAt&&c.endedAt.slice(0,10)<d)
 window.forEach(d=>{
  let best=0,who=''
  const take=(v,n)=>{if(v>best){best=v;who=n}}
  ;(mk.discounts||[]).forEach(c=>{if(c.shopIdx!==si.shopIdx||!on(c,d))return;const it=(c.items||[]).find(x=>x.itemId===si.itemId),mm=it&&(it.models||[]).find(x=>x.modelId===m.modelId);if(mm&&+mm.price>0&&+mm.price<m.price)take(m.price-+mm.price,c.name)})
  ;(mk.flashSales||[]).forEach(c=>{if(c.shopIdx!==si.shopIdx||!on(c,d))return;const it=(c.items||[]).find(x=>x.itemId===si.itemId),mm=it&&(it.models||[]).find(x=>x.modelId===m.modelId);if(mm&&+mm.promoPrice>0&&+mm.promoPrice<m.price)take(m.price-+mm.promoPrice,c.name)})
  ;(mk.bundleDeals||[]).forEach(c=>{const ids=c.items||[];if(c.shopIdx!==si.shopIdx||!on(c,d)||!ids.includes(si.itemId))return
   if(c.ruleType===2&&+c.discountPercentage>0)take(m.price*(+c.discountPercentage)/100,c.name)
   else if(c.ruleType===3&&+c.discountValue>0)take((+c.discountValue)/Math.max(1,ids.length),c.name)
   else if(c.ruleType===1&&+c.fixPrice>0){const norm=ids.reduce((a,id)=>{const x=getShopItem(si.shopIdx,id);return a+(x&&x.models[0]?(+x.models[0].price||0):0)},0);if(norm>+c.fixPrice)take((norm-+c.fixPrice)/Math.max(1,ids.length),c.name)}})
  ;(mk.addOnDeals||[]).forEach(c=>{if(c.shopIdx!==si.shopIdx||!on(c,d))return;const sb=(c.subItems||[]).find(x=>x.itemId===si.itemId);if(!sb)return
   if(c.ruleType===1&&+sb.addOnPrice>0&&+sb.addOnPrice<m.price)take(m.price-+sb.addOnPrice,c.name)
   else if(c.ruleType===2&&+c.discountPercentage>0)take(m.price*(+c.discountPercentage)/100,c.name)})
  ;(mk.vouchers||[]).forEach(c=>{if(c.shopIdx!==si.shopIdx||!on(c,d)||!(c.items||[]).includes(si.itemId))return
   if(c.rewardType===2&&+c.percentage>0)take(Math.min(m.price*(+c.percentage)/100,+c.maxPrice>0?+c.maxPrice:Infinity),c.name)
   else if(c.rewardType===1&&+c.discountAmount>0)take(Math.min(+c.discountAmount,m.price),c.name)})
  if(best>m.price)best=m.price
  if(best>0){sum+=best;hits++;if(best>topVal){topVal=best;topName=who}}
 })
 return {avg:sum/window.length,hits,days:window.length,name:topName,top:topVal}
}
function plCtx(days){
 const ads=db.ads&&db.ads.campaigns?db.ads.campaigns:[],mk=db.marketing||{}
 const sig=days+'|'+ads.map(c=>c.id+':'+(c.perf?c.perf.spend:0)).join(',')+'|'+Object.keys(mk).filter(k=>k!=='seq').map(k=>Array.isArray(mk[k])?mk[k].length:0).join(',')
 if(_plMemo&&_plMemo.sig===sig)return _plMemo
 const window=Array.from({length:days},(_,i)=>'2026-'+day(i-(days-1)).replace('/','-'))
 const units={}
 scoped().forEach(s=>{const arr=new Array(products.length).fill(0);for(let k=0;k<days;k++){const dd=dayData(s,60-k);(dd.units||[]).forEach((u,i)=>arr[i]+=u||0)}units[s.i]=arr})
 const items=db.shopItems.filter(si=>stores[si.shopIdx]&&scoped().some(s=>s.i===si.shopIdx))
 const same={};items.forEach(si=>{if(si.sourceProduct==null)return;const k=si.shopIdx+':'+si.sourceProduct;same[k]=(same[k]||0)+1})
 const itemUnits={},itemSales={}
 items.forEach(si=>{const k=siKey(si),u=si.sourceProduct!=null&&units[si.shopIdx]?(units[si.shopIdx][si.sourceProduct]||0)/(same[si.shopIdx+':'+si.sourceProduct]||1):0,s=stores[si.shopIdx],avgPrice=si.models.reduce((a,m)=>a+(+m.price||0),0)/Math.max(1,si.models.length)
  itemUnits[k]=u;itemSales[k]=u*localToCny(avgPrice,s.code)})
 const direct={},pool={}
 ads.forEach(c=>{if(!scoped().some(s=>s.i===c.shop))return;const sp=adAgg([c],days).spend;if(!(sp>0))return
  if(c.items&&c.items.length){const each=sp/c.items.length;c.items.forEach(id=>{direct[c.shop+':'+id]=(direct[c.shop+':'+id]||0)+each})}else pool[c.shop]=(pool[c.shop]||0)+sp})
 const adk={}
 items.forEach(si=>{const k=siKey(si),u=itemUnits[k]||0,d=direct[k]||0,sibs=items.filter(x=>x.shopIdx===si.shopIdx),tot=sum(sibs.map(x=>itemSales[siKey(x)]||0)),p=tot>0?(pool[si.shopIdx]||0)*(itemSales[k]||0)/tot:0
  adk[k]={direct:d,pool:p,spend:d+p,units:u,perUnit:u>0?(d+p)/u:null}})
 const promo={}
 items.forEach(si=>si.models.forEach((m,i)=>{promo[siKey(si)+'|'+(m.modelId||i)]=plPromoOf(m,si,window)}))
 _plMemo={sig,days,window,ad:adk,promo}
 return _plMemo
}
function plItem(si,ctx){
 const s=stores[si.shopIdx],code=s.code,key=siKey(si),meta=siteMeta[code]||{comm:.12},rate=(+meta.comm||0)+platformRates.txn+platformRates.service
 const ai=ctx.ad[key]||{direct:0,pool:0,spend:0,units:0,perUnit:null}
 const models=si.models.map((m,i)=>{
  const priceCny=localToCny(+m.price||0,code),cost=siCostInfo(si,m).cost,fee=priceCny*rate
  const pr=ctx.promo[key+'|'+(m.modelId||i)]||{avg:0,hits:0,days:ctx.days||14,name:'',top:0}
  const promoCny=localToCny(pr.avg||0,code),ad=ai.perUnit
  const net=cost>0&&priceCny>0&&ad!=null?priceCny-cost-fee-ad-promoCny:null
  return {m,priceCny,cost,fee,ad,promoCny,pr,net,rate,pct:net!=null&&priceCny>0?net/priceCny:null}
 })
 return {models,adInfo:ai,code,rate}
}
function profitBreakModal(key){
 const [shopIdx,itemId]=parseSiKey(key),si=getShopItem(shopIdx,itemId),s=stores[shopIdx]
 if(!si||!s)return
 const cur=siteCurrency[s.code],ctx=plCtx(state.days||14),p=plItem(si,ctx),ai=p.adInfo
 const rows=p.models.map(x=>{const m=x.m;return [ `<b>${esc(m.label||'默认')}</b><br><small>${esc(m.sku||'')}</small>`,fmtCur(m.price,cur)+`<br><small>折合 ¥${x.priceCny.toFixed(2)}</small>`,x.cost>0?`¥${x.cost.toFixed(2)}<br><small>${siCostSrcTxt[siCostInfo(si,m).src]}</small>`:'<span class="danger">未绑定</span>',`−¥${x.fee.toFixed(2)}<br><small>${(p.rate*100).toFixed(1)}%（${s.code} 佣金 ${(siteMeta[s.code].comm*100).toFixed(1)}% + 交易 2% + 服务 2.5%）</small>`,x.ad!=null?`−¥${x.ad.toFixed(2)}<br><small>${ai.units>0?'按 '+Math.round(ai.units)+' 件销量分摊':'无销量样本'}</small>`:'<span class="muted">—</span>',`−¥${x.promoCny.toFixed(2)}<br><small>${x.pr.hits?esc(x.pr.name)+'（'+x.pr.hits+'/'+x.pr.days+' 天）':'窗口内无活动'}</small>`,x.net!=null?`<b class="${x.net<0?'danger':''}">${x.net<0?'−':''}¥${Math.abs(x.net).toFixed(2)}</b>`:'<span class="muted">—</span>',x.pct!=null?`<span class="${x.pct<0?'danger':''}">${pct1(x.pct)}</span>`:'<span class="muted">—</span>']})
 const nets=p.models.map(x=>x.net).filter(v=>v!=null),pcts=p.models.map(x=>x.pct).filter(v=>v!=null)
 const avgNet=nets.length?sum(nets)/nets.length:null
 modal('单品利润拆解 · '+esc(si.name),`
  <div class="tlMeta"><span>item_id <b>${si.itemId}</b></span><span>${esc(s.name)} · ${s.code}</span><span>近 ${ctx.days} 天（${ctx.window[0].slice(5)} – ${ctx.window[ctx.window.length-1].slice(5)}）</span><span>成本价单件 <b>${avgNet!=null?(avgNet<0?'−':'')+'¥'+Math.abs(avgNet).toFixed(2):'—'}</b> · 净利率 <b>${pcts.length?pct1(sum(nets)/Math.max(1,nets.length)/Math.max(0.001,sum(p.models.map(x=>x.priceCny))/p.models.length)):'—'}</b></span></div>
  <div class="apiBanner"><b>口径：单件预估净利 = 售价折合 CNY − 采购成本 − 平台费用 − 广告分摊 − 活动让利</b><span>平台费用：站点佣金（${s.code} ${(siteMeta[s.code].comm*100).toFixed(1)}%）+ 交易 2% + 服务 2.5%；<b>广告分摊</b>：商品级计划（商品全站推广 / 手动商品广告）花费直接归属本商品，店铺级计划（店铺全站推广 / 店铺广告等无指定商品）按本店各商品同期销售额占比分摊，再除以本期销量（看板同源 dayData 估算）；<b>活动让利</b>：逐日取店铺折扣 / 秒杀 / 套装 / 加购 / 商品券中当日最大让利（不叠加），按天数平均，店铺级满减券与关注礼未分摊到单品。<b>不含</b>物流 / 头程 / 退货 / 联盟佣金，经营级利润以财务管理为准。</span></div>
  <div class="tlMeta"><span>广告花费 <b>¥${ai.spend.toFixed(2)}</b></span><span>直接归属 <b>¥${ai.direct.toFixed(2)}</b></span><span>店铺级分摊 <b>¥${ai.pool.toFixed(2)}</b></span><span>本期销量 <b>${ai.units>0?Math.round(ai.units)+' 件':'—'}</b></span><span>单件广告 <b>${ai.perUnit!=null?'¥'+ai.perUnit.toFixed(2):'—'}</b></span></div>
  <div class="wrap">${table(['规格 / SKU','售价','采购成本','平台费用','广告分摊（单件）','活动让利（单件）','单件净利','净利率'],rows)}</div>
  <p class="hintTxt">成本待绑定或本期无销量时单件净利显示「—」，可在「改成本」里填写；待绑定不影响运营；广告花费与「广告投放」模块同源（近 ${ctx.days} 天计划 perf），活动数据与「活动营销」模块同源。</p>
  <div class="actions">${btn('关闭','draftCancel')}${btn('编辑成本与售价','siEdit',key)}</div>`,true)
}
let _gpCostSite=null,_gpCostTmp=null;
function gpCostModal(draftId){
 const d=db.drafts.find(x=>x.id===draftId&&x.type==='global')
 if(!d)return
 const sites=gpSiteList(d)
 if(!sites.length)return notify('当前主体没有可发站点，无需设置站点成本')
 if(!_gpCostSite||!sites.some(s=>s.code===_gpCostSite))_gpCostSite=sites[0].code
 const code=_gpCostSite,curSite=sites.find(s=>s.code===code)
 if(!_gpCostTmp)_gpCostTmp={}
 const rows=(d.models||[]).map((m,i)=>{const t=_gpCostTmp[i]||{},v=t[code]!=null?t[code]:(m.siteCost?+m.siteCost[code]||0:0)
  return [`<b>${esc(m.label||'默认')}</b><br><small>${esc(m.sku||'')} · ${esc(m.globalModelId||'MPSKU')}</small>`,`<input class="gcCost" type="number" min="0" step="0.01" value="${v>0?v:''}" placeholder="待绑定">`]})
 modal('分站点真实成本 · '+esc(d.name),`
  <div class="tlMeta"><span>全球商品 <b>${esc(d.globalItemId||'未创建')}</b></span><span>${esc(d.name)}</span><span>${sites.length} 个站点</span><span>按 SKU · 按站点 · CNY</span></div>
  <div class="apiBanner"><b>按「站点 × SKU」直接填写真实成本（CNY）</b><span>填该 SKU 在所选站点的真实成本即可（采购 + 关税 + 头程等实际核算值，一个输入搞定）；留空 = 待绑定，不影响发布与运营，只是该站点店铺商品不显示毛利 / 净利与拆解。发布到某站点店铺后，店铺商品「成本价」默认继承本站点真实成本（店铺自己填了成本则以店铺填写为准）。Tengo 内部字段，不调用 Shopee API。</span></div>
  <div class="gcSites">${sites.map(s=>`<button type="button" class="gcSite ${s.code===code?'on':''}" data-act="gpCostSite" data-key="${d.id}:${s.code}">${s.code} · ${esc(s.name)}</button>`).join('')}</div>
  <div class="wrap">${table(['规格 / SKU',`${code} · 真实成本（CNY）`],rows)}</div>
  <p class="hintTxt">当前站点：${code} · ${esc(curSite?curSite.name:'')}。各国真实成本不同，按目的国分别填写；切换站点会保留已填数值，保存时一起提交。留空并保存 = 清除该站点成本（回到待绑定）。</p>
  <p id="gcHint" class="danger"></p>
  <div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="gpCostSave" data-key="${d.id}">保存成本</button></div>`,true)
}
function siCostModal(key){
 const [shopIdx,itemId]=parseSiKey(key),si=getShopItem(shopIdx,itemId),s=stores[shopIdx]
 if(!si||!s)return
 const locked=si.origin==='global'
 const rows=si.models.map(m=>{const ci=siCostInfo(si,m),inh=siCostInfo(si,{...m,cost:0}).cost
  return [`<b>${esc(m.label||'默认')}</b><br><small>${esc(m.sku||'')}</small>`,ci.src==='override'?'<span class="tag">本店填写</span>':ci.src==='global'?`<span class="tag gray">继承全球商品（${ci.site||''} 站点）¥${ci.cost.toFixed(2)}</span>`:'<span class="muted">待绑定</span>',`<input class="scCost" type="number" min="0" step="0.01" value="${+m.cost>0?m.cost:''}" placeholder="${inh>0?'继承 ¥'+inh+'（留空）':'待绑定'}"></td>`].map((x,i)=>i===2?x.replace('</td>',''):x)})
 modal('成本价 · '+esc(si.name),`
  <div class="tlMeta"><span>item_id <b>${si.itemId}</b></span><span>${esc(s.name)} · ${s.code}</span><span>${locked?'全球商品来源 · 可继承全球商品草稿成本':'本地创建 · 需自己填写'}</span><span>采购成本按 CNY 计</span></div>
  <div class="apiBanner"><b>采购成本（CNY）· Tengo 内部经营字段，不调用 Shopee API</b><span>留空 = ${locked?'继承全球商品草稿里已填写的成本，草稿没填即待绑定':'待绑定（清除本店填写值）'}；填写 = 本店自己填写，立即用于在线商品「成本价 · 毛利 / 净利率」与单品利润拆解。待绑定不影响运营，只是不显示毛利、净利与净利率拆解。</span></div>
  <div class="wrap">${table(['规格 / SKU','当前成本来源','采购成本（CNY）'],rows.map(r=>[r[0],r[1],r[2]]))}</div>
  <p id="scHint" class="danger"></p>
  <div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="siCostSave" data-key="${key}">保存成本价</button></div>`,true)
}
const member=id=>members.find(m=>m.id===id)||null
const userName=id=>member(id)?.name||'—'
function whoCell(d){
 const c=member(d.claimedBy)||member('u1'),a=member(d.assignee)
 const sub='认领 '+esc((d.claimedAt||'—').slice(5,10))+(a&&a.id!==c.id?' · 转交 '+esc(a.name):'')
 return `<div class="who"><i>${c.ini}</i><div class="whoTx"><b class="whoName" title="${esc(c.name)}${a&&a.id!==c.id?' · 转交 '+esc(a.name):''}">${esc(c.name)}</b><small class="whoSub" title="${sub}">${sub}</small></div></div>`
}
// 软权限：非负责人（含管理员）打开/保存/发布他人认领的草稿时自动接管为负责人并记操作记录。
function touchOwner(d){
 if(!d)return false
 const cm=member(state.user);if(!cm||d.assignee===cm.id)return false
 const prev=member(d.assignee)||member(d.claimedBy)
 d.assignee=cm.id;d.updatedAt=nowStr()
 log(d.shopIdx??(d.targets?.[0]?.shopIdx??stores.findIndex(s=>s.merchantId===d.merchantId)),'接管草稿（原负责人 '+(prev?.name||'—')+'→'+cm.name+'） · '+(d.name||d.id),{draftId:d.id})
 return true
}
const alerts={'AI 自动化':['待人工确认',()=>typeof autoPendingCount==='function'?autoPendingCount():0],采集箱:['发布失败或待核实',()=>drafts().reduce((n,d)=>n+(d.targets||[]).filter(t=>['失败','待核实'].includes(t.status)).length,0)],平台活动:['待处理报名',()=>mkPendingCount()],广告投放:['广告待处理',()=>{if(typeof adAcc!=='function')return 0;let n=scoped().filter(s=>{const a=adAcc(s.i);return a.opened&&a.status==='余额不足'}).length;if(typeof adActivityFeed==='function')n+=adActivityFeed().reduce((a,x)=>a+(x.claim||0),0);return n}],我的订单:['待发货 + 取消申请',()=>pending().length+orders.filter(o=>scoped().includes(o.shop)&&ordStatus(o)==='取消申请').length],售后管理:['待处理退款',()=>orders.filter(o=>ordCase(o)==='待处理'&&scoped().includes(o.shop)).length],结算对账:['账单差异',()=>scoped().filter(s=>s.i===4).length]}
function reminder(name){
 const [label,count]=alerts[name]||[],n=count?.()
 return n?`<sup title="${label} · ${n}">${n}</sup>`:''
}
const cards=items=>'<div class="stats">'+items.map(([k,v])=>`<div class="card stat"><small>${k}</small><strong>${v}</strong></div>`).join('')+'</div>'
const listPanel=(head,rows)=>rows.length?panel(head,rows):empty('当前范围暂无符合条件的记录')
const strip=(names,active)=>tabs(names.split(' '),state.tab||active||names.split(' ')[0])
const period=()=>day(1-state.days)+' – '+day(0)+' · '+scoped().length+' 家店铺 · '+state.currency
function business({name,group,detail}){
 if(detail)return operations(name)
 if(name==='经营看板')return dashboard(name)
 if(name==='商品分析')return spProductAnalysis()
 if(name==='流量分析')return spTrafficAnalysis()
 if(name==='营销分析')return spMarketingAnalysis()
 if(group==='活动营销')return marketingPage(name)
 if(group==='内容运营')return studio.page(name)
 if(name==='联盟营销')return affiliatePage()
 if(group==='广告投放')return adsPage()
 if(group==='订单管理')return transactions(name)
 if(group==='商品管理')return merchandise(name)
 if(group==='财务管理')return financePage(name)
 if(name==='AI 自动化')return automation()
 return growthPage(name)
}
const shipping=['待安排出货','待打印面单','待交接','出货记录']
// ================= 商品管理：采集箱 / 在线商品 / 发布记录 / 模板管理 =================
let picked=new Set(),visibleDraftIds=[],currentPageDraftIds=[]
// 只读角色不展示勾选框与批量操作条（避免“能勾不能点”），管理员 / 运营可勾选；删除类操作仍由角色拦截兜底
const canPickRows=()=>roleOf()!=='只读'
// —— 列表分页（每页 10 条）：勾选跨页保留，表头“全选”只作用于当前页，“全选筛选结果”选中筛选后的全部条目 ——
const LIST_PAGE_SIZE=10
function pageOf(list,size=LIST_PAGE_SIZE){
 const pageCount=Math.max(1,Math.ceil(list.length/size))
 const pg=Math.min(Math.max(1,+state.page||1),pageCount);state.page=pg
 return {pg,pageCount,pageList:list.slice((pg-1)*size,pg*size)}
}
function pagerHTML(total,pg,pageCount){
 if(pageCount<=1)return ''
 return `<div class="pager"><small>共 ${total} 条 · 每页 ${LIST_PAGE_SIZE} 条 · 第 ${pg} / ${pageCount} 页 · 翻页不清空已选</small>${canPickRows()?`<button type="button" class="text" data-act="pickAllFiltered">全选筛选结果（${total}）</button>`:''}<button type="button" class="text" data-act="page" data-key="${pg-1}" ${pg<=1?'disabled':''}>上一页</button><button type="button" class="text" data-act="page" data-key="${pg+1}" ${pg>=pageCount?'disabled':''}>下一页</button></div>`
}
function selectFilter(key,label,options){
 return `<select aria-label="${label}" data-filter="${key}"><option value="">全部${label}</option>${options.map(([v,t])=>`<option value="${v}" ${String(state[key])===String(v)?'selected':''}>${t}</option>`).join('')}</select>`
}
const fmtPriceRange=s=>fmtCur(s.priceLimit[0],siteCurrency[s.code])+' – '+fmtCur(s.priceLimit[1],siteCurrency[s.code])
function shopPriceIssue(d,s){
 const bad=d.models.filter(m=>{const p=cnyToLocal(m.price,s.code);return !(p>=s.priceLimit[0]&&p<=s.priceLimit[1])})
 return bad.length?('售价超出 '+siteCurrency[s.code]+' 价格区间（'+fmtPriceRange(s)+'）：'+bad.map(m=>m.sku||m.label).join('、')):''
}
const activeTargets=d=>(d.targets||[]).filter(t=>t.status!=='失败'&&t.status!=='待核实')
// 目标店铺粒度：已认领分配的店铺（taskId 为空）允许创建发布任务；已创建任务/已发布/同站点已占用的店铺不可再选。
function eligibleTargets(d){
 const ts=d.targets||[],liveTask=t=>!!t.taskId&&['待发布','发布中','成功'].includes(t.status)
 if(d.type==='standard'){
  const s=stores[d.shopIdx],has=ts.some(liveTask),done=ts.some(t=>t.taskId&&t.status==='成功'),off=db.disabled.includes(s.i)
  return [{s,disabled:has||off,assigned:false,reason:has?(done?'已发布成功':'已有发布任务'):off?'待授权':''}]
 }
 const active=activeTargets(d)
 return stores.filter(s=>s.mode==='global'&&s.merchantId===d.merchantId).map(s=>{
  const mine=ts.find(t=>t.shopIdx===s.i),off=db.disabled.includes(s.i)
  if(mine&&active.includes(mine)&&liveTask(mine))return {s,disabled:true,assigned:false,reason:mine.status==='成功'?'已发布成功':'已有发布任务 '+(mine.taskId||'')}
  if(mine&&active.includes(mine))return {s,disabled:off,assigned:!off,reason:off?'店铺待授权':'已认领分配，待发布'}
  if(mine)return {s,disabled:true,assigned:false,reason:mine.status==='待核实'?'任务结果待核实（RESULT_UNKNOWN），请先在任务详情重新查询结果':'上次发布失败，请在发布记录 / 任务详情重新发布'}
  if(active.some(t=>t.shopRegion===s.code))return {s,disabled:true,assigned:false,reason:'该站点已有目标/已发布店铺（每站点限 1 家店）'}
  if(off)return {s,disabled:true,assigned:false,reason:'店铺待授权'}
  return {s,disabled:false,assigned:false,reason:''}
 })
}
const canRemoveDraft=d=>!d.globalItemId&&!(d.targets||[]).some(t=>t.taskId||t.status==='成功')
// 列表 / 店铺视图统一的主按钮（按草稿状态切换）
const isLaunched=d=>!!d&&(d.targets||[]).some(t=>t.status==='成功'&&t.itemId)
function draftPrimaryBtn(d){
 if(d.type==='global'&&isLaunched(d))return btn('管理商品','inOnline',d.id,'primary')
 const st=draftState(d)
 const canP=eligibleTargets(d).some(o=>!o.disabled&&!shopPriceIssue(d,o.s))
 const stdItem=(d.targets||[]).find(t=>t.status==='成功'&&t.itemId)
 if(!draftComplete(d))return btn('去修复','draftFix',d.id,'primary')
 if(d.type==='standard')return st==='已发布'&&stdItem?btn('查看商品','viewShopItem',d.shopIdx+':'+stdItem.itemId,'ghost'):btn('发布','draftPublish',d.id,'primary')
 if(!d.globalItemId)return btn('创建发布','draftPublish',d.id,'primary')
 if(st==='已发布')return canP?btn('追加店铺','draftPublish',d.id,'ghost'):btn('全球详情','globalView',d.id,'ghost')
 if(canP)return btn('发布到店铺','draftPublish',d.id,'primary')
 return btn('全球详情','globalView',d.id,'primary')
}
// 发布预检：结构校验 + 已分配站点换算价校验
function preflight(d){
 const items=[],add=(ok,label,hint='')=>items.push({ok,label,hint})
 add(!!d.name,'商品名称（item_name · ≤120 字符）',d.name?((d.name.length>120?'超出 120 字符（当前 '+d.name.length+'）':'')):'')
 if((d.name||'').length>120)items[items.length-1].ok=false
 add((d.description||'').length<=3000,'商品描述（description · ≤3000 字符）',(d.description||'').length?'当前 '+(d.description||'').length+' 字符':'选填')
 Object.entries(d.locale||{}).forEach(([si,lo])=>{const s=stores[+si];if(!s||(!lo.name&&!lo.desc))return;const ok=(lo.name||'').length<=120&&(lo.desc||'').length<=3000;items.push({ok,label:'站点本地化 · '+s.code+' '+s.name+'（本地标题 ≤120 / 描述 ≤3000）',hint:ok?'已填 '+((lo.name||'').length)+' / '+((lo.desc||'').length)+' 字符；发布成功时按 product.update_item 写入该店（'+s.lang+'）':'本地标题或本地描述超长'})})
 add(!!d.categoryId,'类目（category_id）')
 ;(attrVisible(categoryAttrs[d.categoryId]||[],d.attributes)).forEach(a=>{const filled=!!(d.attributes&&String(d.attributes[a.id]||'').trim());if(a.required||filled)add(filled,'类目属性：'+a.name+(a.required?'（必填）':'（选填）'))})
 // 尺码表：按 size_chart_limit（get_global_item_limit / product.get_item_limit）判断支持与必填
 {const scS=draftShop(d),scL=sizeChartLimit(d.categoryId,scS),scE=effectiveSizeChart(d),scOk=!!(scE&&((scE.type==='image'&&scE.imageId)||(scE.type==='template'&&scE.sizeChartId)))
  if(scL.supported)add(!scL.mandatory||scOk,'尺码表（size_chart_info'+(scL.mandatory?' · 该类目必填 size_chart_mandatory=true':' · 选填')+'）',scOk?(scE.type==='template'?'模板尺码表 size_chart_id '+scE.sizeChartId+(scE.auto?'（类目默认，自动带出）':''):'图片尺码表 size_chart '+scE.imageId):'请在「销售资料 → 尺码表」选择'+(scL.template?'模板尺码表或图片尺码表':'图片尺码表（跨境店 / 全球商品用 size_chart 图片）'))}
 if(d.type==='global')add(!!d.brand,'品牌（brand_id）')
 add(!!(d.images&&d.images.length),'商品图片（1–9 张）',d.images&&d.images.length?'已选 '+d.images.length+' 张，首张为主图':'模拟 media.upload_image')
 if((d.images||[]).length>9)add(false,'商品图片不超过 9 张','当前 '+d.images.length+' 张')
 {const v=d.video&&typeof d.video==='object'?d.video:(d.video?assetById(d.video):null);if(v)add(!(v.dur&&(v.dur<10||v.dur>60)),'商品视频（MP4 · 10–60 秒 · ≤30MB）',v.name+(v.dur?' · '+v.dur+'s':'')+(v.size?' · '+v.size:''))}
 add(d.models&&d.models.length>0,'至少 1 个 SKU')
 const bad=(d.models||[]).filter(m=>!m.sku||!(m.price>0)||Math.abs(m.price*100-Math.round(m.price*100))>1e-6||!(m.stock>=0)||!Number.isInteger(m.stock))
 if(bad.length)add(false,'各 SKU 的 SKU 编码 / 售价（>0，最多 2 位小数）/ 库存（≥0 整数）',bad.map(m=>m.label||'未命名').join('、'))
 const skus=(d.models||[]).map(m=>m.sku).filter(Boolean)
 if(skus.length!==new Set(skus).size)add(false,'SKU 编码不重复')
 const badSku=(d.models||[]).filter(m=>m.sku&&(!/^[A-Za-z0-9_-]+$/.test(m.sku)||m.sku.length>100))
 if(badSku.length)add(false,'SKU 编码格式（仅字母 / 数字 / - / _，≤100 字符）',badSku.map(m=>m.sku).join('、'))
 ;(d.tier||[]).forEach(t=>{if((t.options||[]).length>20)add(false,'规格「'+(t.name||'未命名')+'」规格值不超过 20 个','当前 '+t.options.length+' 个')})
 {const dims=(d.tier||[]).filter(t=>t.name&&t.options&&t.options.length);if(dims.length){const n=dims.reduce((a,t)=>a*t.options.length,1);if((d.models||[]).length!==n)add(false,'SKU 行数与规格组合一致','规格组合 '+n+' 个，当前 '+(d.models||[]).length+' 行；可点规格区「按规格重新生成 SKU」')}}
 add(typeof d.weight==='number'&&d.weight>0&&d.weight<=100,'重量（kg · 0–100）',d.weight>100?'当前 '+d.weight+' kg 超出 100kg 上限':'')
 add(Number.isInteger(d.daysToShip)&&d.daysToShip>=1&&d.daysToShip<=10,'发货天数（days_to_ship · 1–10 整数）',(d.daysToShip<1||d.daysToShip>10||!Number.isInteger(d.daysToShip))?'当前 '+d.daysToShip+'，需为 1–10 的整数':'')
 if(d.dim&&(d.dim.l||d.dim.w||d.dim.h)){const okD=[d.dim.l,d.dim.w,d.dim.h].every(x=>Number.isInteger(x)&&x>0&&x<=200);items.push({ok:okD,label:'包装尺寸（cm · 正整数 1–200）',hint:okD?`${d.dim.l}×${d.dim.w}×${d.dim.h}`:'宽 / 长 / 高需为 1–200 的整数（cm）'})}
 else add(true,'包装尺寸（cm）','未填写，可能影响运费估算')
 add(Number.isInteger(d.warranty??0)&&(d.warranty??0)>=0&&(d.warranty??0)<=1200,'保修期（月 · 0–1200 整数）',(d.warranty||0)?'当前 '+(d.warranty??0)+' 个月':'无保修')
 if((d.remark||'').length>100)add(false,'全球商品货号 item_sku 不超过 100 字符','当前 '+d.remark.length+' 字符')
 if(d.type==='standard')add(d.shopIdx!=null,'目标店铺（普通商品直接发布）')
 else{
  if(d.type==='global'){const gp=(d.targets||[]).filter(t=>t.status==='成功'&&t.taskId);add(true,'全球商品（global_item_id）',d.globalItemId?d.globalItemId+(gp.length?' · 已发布 '+gp.length+' 个站点':' · 已创建，尚未发布'):'尚未创建；点「创建全球商品」或在发布时先调用 add_global_item')}
  const o=eligibleTargets(d)
  const assigned=o.filter(x=>x.assigned),published=(d.targets||[]).filter(t=>t.status==='成功'&&t.taskId)
  if(!assigned.length&&!published.length)add(true,'目标店铺','尚未分配店铺，发布时可选择')
  assigned.forEach(x=>{const iss=shopPriceIssue(d,x.s);add(!iss,x.s.name+' 换算价在价格区间内',iss||fmtPriceRange(x.s))})
  published.forEach(t=>{const s=stores[t.shopIdx];if(!s)return;const iss=shopPriceIssue(d,s);if(iss)items.push({ok:false,warn:true,label:s.name+'（已发布）换算价超出价格区间',hint:iss+'；保存时不会同步到该店铺，可在店铺商品单独改价'})})
  // —— 额度 / 多仓 / 活动预留校验（对应官方可查到的限制接口）——
  const lim=merchantLimit(d.merchantId)
  if(!d.globalItemId){const used=db.drafts.filter(x=>x.type==='global'&&x.globalItemId&&x.merchantId===d.merchantId).length;add(used+1<=lim.globalItemLimit,'全球商品额度（global_product.get_global_item_limit）','已用 '+used+' / 上限 '+lim.globalItemLimit+' 个（新建全球商品时校验）')}
  const badLim=(d.models||[]).filter(m=>gTotal(m)>lim.stockLimit)
  add(!badLim.length,'SKU 多仓合计 ≤ stock_limit（get_global_item_limit）',badLim.length?badLim.map(m=>(m.label||'默认')+' 合计 '+gTotal(m)+' > '+lim.stockLimit).join('、'):'merchant 上限 '+lim.stockLimit+' / SKU')
  const tgtIds=[...new Set([...(d.targets||[]).filter(t=>t.status!=='失败').map(t=>t.shopIdx),...assigned.map(x=>x.s.i)])]
  tgtIds.map(i=>stores[i]).filter(Boolean).forEach(s=>{
   if(s.reservedStock>0){const bad=(d.models||[]).filter(m=>sumVals(shopVisibleLocs(s,m))<s.reservedStock);add(!bad.length,s.name+' 活动预留库存（该店绑定仓合计 ≥ '+s.reservedStock+'）',bad.length?bad.map(m=>(m.label||'默认')+' 当前 '+sumVals(shopVisibleLocs(s,m))).join('、')+'；绑定仓：'+shopLocIds(s).map(whShort).join(' + '):'绑定仓合计满足预留')}
   const pubHere=(d.targets||[]).some(t=>t.shopIdx===s.i&&t.status==='成功')
   if(!pubHere){const used=db.shopItems.filter(x=>x.shopIdx===s.i).length;add(used+1<=s.itemLimit,s.name+' 商品额度（product.get_item_limit）','已上架 '+used+' / 上限 '+s.itemLimit+' 件')}
  })
 }
 return items
}
const draftErrors=d=>preflight(d).filter(x=>!x.ok&&!x.warn).map(x=>x.label+(x.hint?'（'+x.hint+'）':''))
// 预检项 → 编辑表单步骤（修复校验项用：清单可点击跳到对应步骤）
const draftStepOf=l=>/^商品名称|^商品描述|^站点本地化|^类目（|^商品图片|^商品视频/.test(l)?'secBasic':/^类目属性|^尺码表/.test(l)?'secAttr':/^品牌|SKU|^规格|^至少 1/.test(l)?'secSale':/^重量|^发货天数|^包装尺寸/.test(l)?'secShip':'secOther'
function draftFixList(d){
 const bad=preflight(d).filter(x=>!x.ok&&!x.warn)
 const html=bad.map(x=>{const st=draftStepOf(x.label);return `<button type="button" class="formErrLink" data-act="formStep" data-key="${st}">${esc(x.label)}${x.hint?`<small> · ${esc(x.hint)}</small>`:''} <em>去修改 →</em></button>`})
 return {html,first:bad.length?draftStepOf(bad[0].label):null}
}
// —— 采集箱列表 ——
function draftMatches(d){
 const q=(state.q||'').toLowerCase()
 if(q&&!(d.name+String(d.globalItemId||'')+d.id+(d.categoryName||'')+(d.models||[]).map(m=>m.sku).join('')).toLowerCase().includes(q))return false
 if(state.fSite){
  const sites=d.type==='standard'?[stores[d.shopIdx]?.code]:[...new Set([...(d.targets||[]).map(t=>t.shopRegion),...stores.filter(s=>s.merchantId===d.merchantId).map(s=>s.code)])]
  if(!sites.includes(state.fSite))return false
 }
 if(state.fShop){
  const idx=+state.fShop
  const ok=d.type==='standard'?d.shopIdx===idx:(d.targets||[]).some(t=>t.shopIdx===idx)||(d.merchantId&&stores[idx]?.merchantId===d.merchantId)
  if(!ok)return false
 }
 if(state.fCat&&!catInSubtree(d.categoryId,state.fCat))return false
 if(state.fSrc&&(d.source?.type||'公共采集')!==state.fSrc)return false
 if(state.fOwner){if(state.fOwner==='__me'){if(d.assignee!==state.user&&d.claimedBy!==state.user)return false}else if(state.fOwner==='__none'){if(d.claimedBy||d.assignee)return false}else if(d.claimedBy!==state.fOwner&&d.assignee!==state.fOwner)return false}
 if(state.fTgt){const has=d.type==='standard'?d.shopIdx!=null:(d.targets||[]).length>0;if(state.fTgt==='none'&&has)return false;if(state.fTgt==='assigned'&&!has)return false}
 if(state.fPlatform){const pf=d.source?.platform||(d.source?.type==='本地新建'?'本地新建':'');if(pf!==state.fPlatform)return false}
 if(state.fAssignee){if(state.fAssignee==='__me'){if(d.assignee!==state.user)return false}else if(state.fAssignee==='__none'){if(d.assignee)return false}else if(d.assignee!==state.fAssignee)return false}
 if(state.fGlobal){
  const hasG=!!d.globalItemId,hasSuccess=(d.targets||[]).some(t=>t.status==='成功'),st=draftState(d)
  if(state.fGlobal==='none'&&(d.type==='standard'||hasG))return false
  if(state.fGlobal==='unpub'&&!(d.type==='global'&&hasG&&!hasSuccess))return false
  if(state.fGlobal==='pub'&&st!=='已发布')return false
  if(state.fGlobal==='fail'&&!['部分失败','发布失败'].includes(st))return false
 }
 return true
}
// 顶部范围（主体 / 市场 / 店铺）：用于裁剪列表里展示的目标店铺行，避免“选了 PH 却看到 MY 目标店”
const scopeActive=()=>!!(state.owner||state.market||(state.shop!==''&&state.shop!=null))
function inScopeShop(si){const s=stores[si];if(!s)return false;if(state.owner&&s.owner!==state.owner)return false;if(state.market&&s.market!==state.market)return false;if(state.shop!==''&&state.shop!=null&&String(s.i)!==String(state.shop))return false;return true}
function draftTargetCell(d){
 const rs=draftState(d)
 if(d.type==='standard'){const s=stores[d.shopIdx],t=(d.targets||[]).find(x=>x.taskId),st=t?t.status:(draftComplete(d)?'待发布':'编辑中');return `<div class="tgt"><span class="tgtLine">${storeLabel(s)}${st!==rs?stateTag(st):''}</span></div>`}
 if(!(d.targets||[]).length)return d.globalItemId?`<div class="tgtMuted">${esc(d.globalItemId)} 已创建 · 待发布到店铺</div>`:'<div class="tgtMuted">尚未分配店铺 / 未创建全球商品</div>'
 const allT=d.targets||[],ts=scopeActive()?allT.filter(t=>inScopeShop(t.shopIdx)):allT,hiddenN=allT.length-ts.length
 if(!ts.length)return `<div class="tgtMuted" title="${esc(allT.map(t=>stores[t.shopIdx].code).join(' / '))}">${hiddenN} 个目标不在当前筛选范围</div>`
 // 每家店只占一行（店名 + 状态 tag 同行）；失败原因统一收敛到「状态」列一行省略，避免把行高撑开
 const MAX=2,show=ts.slice(0,MAX),rest=ts.length-show.length+hiddenN
 return show.map(t=>{
  const s=stores[t.shopIdx],iss=shopPriceIssue(d,s)
  const st=t.taskId?t.status:t.status==='失败'?'失败':(draftComplete(d)?'待发布':'编辑中')
  return `<div class="tgt"><span class="tgtLine" title="${esc(s.name)}">${storeLabel(s)}${(st!==rs&&!(st==='成功'&&rs==='已发布'))?stateTag(st):''}${iss?'<span class="tgtWarn" title="换算售价超出店铺价格区间">⚠ 超区间</span>':''}</span></div>`
 }).join('')+(rest>0?`<div class="tgtMuted" title="${esc(ts.slice(MAX).map(t=>stores[t.shopIdx].name).join('、'))}">+${rest} 个目标店铺</div>`:'')
}
let skuOpen=new Set(),catFilter={open:false,l1:null,l2:null}
function catFilterHTML(){
 const cf=catFilter,p=state.fCat?catById(state.fCat):null,anc=state.fCat?catAncestors(state.fCat):[]
 const l1=cf.l1||anc[0]||null,l2=cf.l2||anc[1]||null
 const c1=catChildren(null),c2=l1?catChildren(l1):[],c3=l2?catChildren(l2):[]
 const short=n=>n.length>9?n.slice(0,9)+'…':n
 return `<div class="catFilter"><button type="button" class="catFBtn${state.fCat?' on':''}" data-act="fCatOpen" aria-expanded="${cf.open}">${icon('LayoutGrid',14)}<span>${p?esc(short(p.name)):'全部类目'}</span>${icon('ChevronDown',14)}</button>
 ${cf.open?`<div class="catPanel catFilterPanel">
  <div class="catCols">
   <div class="catCol"><div class="catColH">一级类目（点选按整棵子树筛选）</div>${c1.map(c=>`<button type="button" class="catOpt${c.id===state.fCat?' on':''}" data-act="fCatL1" data-key="${c.id}"><span>${esc(c.name)}</span>${icon('ChevronRight',14)}</button>`).join('')}</div>
   <div class="catCol"><div class="catColH">二级类目</div>${l1?c2.map(c=>`<button type="button" class="catOpt${c.id===state.fCat?' on':''}" data-act="fCatL2" data-key="${c.id}"><span>${esc(c.name)}</span>${icon('ChevronRight',14)}</button>`).join(''):'<div class="catEmpty">请先选择一级类目</div>'}</div>
   <div class="catCol"><div class="catColH">三级类目（叶子）</div>${l2?c3.map(c=>`<button type="button" class="catOpt leaf${c.id===state.fCat?' on':''}" data-act="fCatPick" data-key="${c.id}"><span>${esc(c.name)}</span>${c.id===state.fCat?icon('Check',14):''}</button>`).join(''):'<div class="catEmpty">请先选择二级类目</div>'}</div>
  </div>
  <div class="catPanelF"><small>点一级 / 二级：按子树筛选；点三级：按叶子筛选 · 当前共 ${catLeaves().length} 个叶子类目</small><button type="button" class="catCancel" data-act="fCatPick" data-key="">全部类目</button></div>
 </div>`:''}</div>`
}
function skuCell(d){
 const ms=d.models||[];if(!ms.length)return '—'
 const open=skuOpen.has(d.id),show=open?ms:ms.slice(0,1)
 const minP=Math.min(...ms.map(m=>+m.price||0)),cost=d.source?.cost??Math.min(...ms.map(m=>+m.cost||Infinity))
 const hasCost=typeof cost==='number'&&isFinite(cost)&&cost>0&&minP>0,margin=hasCost?Math.round((minP-cost)/minP*100):null
 return show.map((m,i)=>`<div class="skuRow"><b class="skuCode" title="${esc(m.sku||'—')}">${esc(m.sku||'—')}</b>${i===0&&ms.length>1?`<button type="button" class="skMore" data-act="toggleSku" data-key="${d.id}" title="${open?'收起 SKU':`展开其余 ${ms.length} 个 SKU`}">${open?'收起':'+'+ms.length}</button>`:''}<small class="skuSub" title="${esc(m.label||'默认')} · ¥${m.price} · 库存 ${m.stock}">${esc(m.label||'默认')} · ¥${m.price} · 库存 ${m.stock}</small></div>`).join('')+(hasCost?`<small class="skMargin" title="成本 ¥${cost}${margin!=null?' · 毛利率 '+margin+'%':''}">成本 ¥${cost}${margin!=null?' · 毛利率 '+margin+'%':''}</small>`:'')
}
// 批量任务队列（前端模拟串行执行 + 进度 + 失败清单；真实后端应对接限流 / 重试 / 断点续跑）
let batchJob=null
function runBatchJob(label,items,stepFn){
 batchJob={label,total:items.length,done:0,ok:0,fail:[],finished:false}
 render()
 const next=()=>{
  if(!batchJob)return
  const i=batchJob.done
  if(i>=items.length){batchJob.finished=true;save();render();notify(label+' 完成：成功 '+batchJob.ok+'，失败 '+batchJob.fail.length);return}
  let res;try{res=stepFn(items[i])||{ok:true}}catch(e){res={ok:false,reason:e.message||'异常'}}
  if(res.ok)batchJob.ok++;else batchJob.fail.push({name:res.name||String(items[i].name||items[i].id||items[i]),reason:res.reason||'失败'})
  batchJob.done++;save();render()
  setTimeout(next,80)
 }
 setTimeout(next,60)
}
function draftBoxView(){
 const all=drafts().filter(draftMatches)
 const sorters={name:(a,b)=>String(a.name||'').localeCompare(String(b.name||''),'zh'),skus:(a,b)=>(b.models||[]).length-(a.models||[]).length,stock:(a,b)=>(b.models||[]).reduce((n,m)=>n+(+m.stock||0),0)-(a.models||[]).reduce((n,m)=>n+(+m.stock||0),0),updated:(a,b)=>String(b.updatedAt||'').localeCompare(String(a.updatedAt||''))}
 all.sort(sorters[state.fSort]||sorters.updated)
 if(state.fDir==='asc')all.reverse()
 const names=['全部','编辑中','待发布','发布中','部分失败','发布失败','已发布']
 const counts={全部:all.length};names.slice(1).forEach(k=>counts[k]=all.filter(d=>draftState(d)===k).length)
 const tab=state.tab||'全部',list=tab==='全部'?all:all.filter(d=>draftState(d)===tab)
 // 分页（每页 10 条）+ 勾选作用域：作用域 = 筛选后的全部结果（跨页保留）；只剔除被筛选条件排除的勾选
 const pageSize=LIST_PAGE_SIZE,pageCount=Math.max(1,Math.ceil(list.length/pageSize))
 const pg=Math.min(Math.max(1,+state.page||1),pageCount);state.page=pg
 const pageList=list.slice((pg-1)*pageSize,pg*pageSize)
 visibleDraftIds=list.map(d=>d.id)
 currentPageDraftIds=pageList.map(d=>d.id)
 ;[...picked].forEach(id=>{if(!visibleDraftIds.includes(id))picked.delete(id)})
 const siteOpts=[...new Set(stores.map(s=>s.code))].map(c=>[c,c])
 const shopOpts=stores.map(s=>[s.i,s.name])
 const platformOpts=[...new Set([...products.map(p=>p.platform).filter(Boolean),'本地新建'])].map(x=>[x,x])
 const memberOpts=members.map(m=>[m.id,m.name])
 const catName=id=>{for(const c of categoryTree){if(c.id===id)return c.name;for(const ch of c.children||[]){if(ch.id===id)return ch.name;for(const l of ch.children||[]){if(l.id===id)return l.name}}}return id}
 const hasFilter=!!(state.q||state.fSite||state.fShop||state.fCat||state.fSrc||state.fPlatform||state.fOwner||state.fAssignee||state.fTgt||state.fGlobal)
 const advN=[state.fSite,state.fSrc,state.fPlatform,state.fOwner,state.fAssignee,state.fTgt,state.fGlobal].filter(Boolean).length
 const chips=[]
 if(state.q)chips.push(['q','搜索',state.q])
 if(state.fSite)chips.push(['fSite','站点',state.fSite])
 if(state.fShop)chips.push(['fShop','店铺',stores[+state.fShop]?.name||state.fShop])
 if(state.fCat)chips.push(['fCat','类目',catName(+state.fCat)])
 if(state.fSrc)chips.push(['fSrc','来源',state.fSrc])
 if(state.fPlatform)chips.push(['fPlatform','来源平台',state.fPlatform])
 if(state.fOwner)chips.push(['fOwner','认领人',state.fOwner==='__me'?'我的认领':(state.fOwner==='__none'?'未认领 / 未分配':members.find(m=>m.id===state.fOwner)?.name||state.fOwner)])
 if(state.fAssignee)chips.push(['fAssignee','负责人',state.fAssignee==='__me'?'我负责的':(state.fAssignee==='__none'?'未分配':members.find(m=>m.id===state.fAssignee)?.name||state.fAssignee)])
 if(state.fTgt)chips.push(['fTgt','店铺分配',state.fTgt==='none'?'未分配店铺':'已分配店铺'])
 if(state.fGlobal)chips.push(['fGlobal','全球商品',({none:'未创建',unpub:'已创建未发布',pub:'已发布',fail:'失败 / 待核实'})[state.fGlobal]])
 const chipsHTML=chips.length?`<div class="dxChips">${chips.map(([k,l,v])=>`<button type="button" class="fChip" data-act="clearFilter" data-key="${k}" title="移除该筛选">${esc(l)}：${esc(v)} ${icon('X',11)}</button>`).join('')}<button type="button" class="dxClear" data-act="clearFilters">清空筛选</button></div>`:''
 const head=`<div class="dxHead">
  <div class="dxHeadL"><h1>采集箱</h1><span class="dxSub">草稿与发布预检 · 共 ${all.length} 条 · 当前 ${state.byShop?'店铺视图（按目标店铺拆行）':'商品视图（按草稿一行）'}</span></div>
  <div class="dxHeadR">
   <div class="dxSeg"><button type="button" data-act="view" class="${!state.byShop?'on':''}">商品视图</button><button type="button" data-act="view" class="${state.byShop?'on':''}">店铺视图</button></div>
   <select aria-label="当前操作人" data-scope="user" class="userSel dxUser" title="切换当前操作人，用于认领人 / 负责人 / 操作记录演示">${members.map(m=>`<option value="${m.id}" ${state.user===m.id?'selected':''} title="${esc(m.role)}">操作人：${esc(m.name)}</option>`).join('')}</select>
   ${link('公共/素材库','从素材库认领')}
   ${btn('＋ 新建商品','newMenu','','primary')}
  </div>
 </div>`
 const tabBar=`<div class="dxPills">${names.map(k=>`<button type="button" data-tab="${k}" class="${tab===k?'on':''}${k==='部分失败'||k==='发布失败'?' bad':k==='待发布'?' warn':k==='已发布'?' ok':''}"><i class="dot"></i>${k} <b>${counts[k]}</b></button>`).join('')}</div>`
 const toolbar=`<div class="dxFilters">
   <div class="dxSearch">${icon('Search',15)}<input class="q" data-q value="${esc(state.q)}" placeholder="搜索商品名称 / SKU / 草稿ID / 全球商品ID"></div>
   ${selectFilter('fShop','店铺',shopOpts)}
   ${advN?chipsHTML:''}
   <button type="button" class="dxMoreF ${state.dMore?'on':''}" data-act="dMore">${icon('Filter',14)}筛选${advN?` <b>${advN}</b>`:''}</button>
   <div class="dxSort"><span>排序</span><select aria-label="排序" data-filter="fSort"><option value="" ${!state.fSort||state.fSort==='updated'?'selected':''}>最近更新</option><option value="name" ${state.fSort==='name'?'selected':''}>商品名称</option><option value="skus" ${state.fSort==='skus'?'selected':''}>SKU 数量</option><option value="stock" ${state.fSort==='stock'?'selected':''}>总库存</option></select><select aria-label="排序方向" data-filter="fDir" title="排序方向"><option value="" ${state.fDir!=='asc'?'selected':''}>降序</option><option value="asc" ${state.fDir==='asc'?'selected':''}>升序</option></select></div>
   <div class="dxAdv ${state.dMore?'open':''}">
     <div class="dxAdvRow">
       <label><span>站点</span>${selectFilter('fSite','站点',siteOpts)}</label>
       <label><span>类目</span>${catFilterHTML()}</label>
       <label><span>来源</span>${selectFilter('fSrc','来源',[['公共采集','公共采集'],['本地新建','本地新建']])}</label>
       <label><span>来源平台</span>${selectFilter('fPlatform','来源平台',platformOpts)}</label>
       <label><span>店铺分配</span>${selectFilter('fTgt','店铺分配',[['none','未分配店铺'],['assigned','已分配店铺']])}</label>
       <label><span>认领人</span>${selectFilter('fOwner','认领人',[['__none','未认领 / 未分配'],['__me','我的认领'],...memberOpts])}</label>
       <label><span>负责人</span>${selectFilter('fAssignee','负责人',[['__me','我负责的'],['__none','未分配负责人'],...memberOpts])}</label>
       <label><span>全球商品</span>${selectFilter('fGlobal','全球商品',[['none','未创建全球'],['unpub','已创建未发布'],['pub','已发布'],['fail','失败 / 待核实']])}</label>
       <button type="button" class="dxAdvDone" data-act="dMore">完成</button>
     </div>
   </div>
 </div>
 ${hasFilter?chipsHTML:''}`
 let body
 const allChecked=pageList.length&&pageList.every(d=>picked.has(d.id))
 const headPick=canPickRows()?`<input type="checkbox" data-pickall="1" ${allChecked?'checked':''} aria-label="全选当前页">`:'<span class="pickPh"></span>'
 if(state.byShop){
  const rows=pageList.flatMap(d=>{
   if(d.type==='standard')return [{d,t:null,s:stores[d.shopIdx]}]
   if(!(d.targets||[]).length)return [{d,t:null,s:null}]
   const ts=scopeActive()?d.targets.filter(t=>inScopeShop(t.shopIdx)):d.targets
   if(!ts.length)return [{d,t:null,s:null,outScope:true}]
   return ts.map(t=>({d,t,s:stores[t.shopIdx]}))
  })
  body=rows.length?`<div class="draftList shopView spTidy">${panel([headPick,'目标店铺 / 站点','商品','换算售价（站点币种）','库存','认领人 / 负责人','状态 / 失败原因','操作'],rows.map(({d,t,s,outScope})=>{
   const ps=s?(d.models||[]).map(m=>cnyToLocal(m.price,s.code)):[]
   const pmin=ps.length?Math.min(...ps):0,pok=ps.every(p=>p>=s.priceLimit[0]&&p<=s.priceLimit[1])
   const price=s&&ps.length?`<b class="spPrice${pok?'':' danger'}" title="${esc(ps.map(p=>fmtCur(p,siteCurrency[s.code])).join(' / '))}">${fmtCur(pmin,siteCurrency[s.code])}${pok?'':' ⚠'}</b><small class="spSub" title="价格区间 ${esc(fmtPriceRange(s))}">${ps.length>1?ps.length+' 款 · ':''}区间 ${esc(fmtPriceRange(s))}</small>`:'—'
   const stockN=(d.models||[]).reduce((a,m)=>a+(+m.stock||0),0)
   const stock=(d.models||[]).length?`<b>${stockN}</b><small class="spSub">${d.models.length} 款 SKU</small>`:'—'
   const st=t?(t.taskId?t.status:(t.status==='失败'?'失败':(draftComplete(d)?'待发布':'编辑中'))):(d.type==='standard'?(draftComplete(d)?'待发布':'编辑中'):draftState(d))
   let actions=''
   if(t&&t.taskId&&t.status==='待核实')actions=btn('重新查询结果','taskQuery',t.taskId,'primary')
   else if(t&&t.taskId&&t.status==='失败')actions=btn('重试','taskRetry',t.taskId,'primary')
   else if(t&&t.status==='成功'&&t.itemId)actions=btn('查看商品','viewShopItem',t.shopIdx+':'+t.itemId,'primary')
   else if(d.type==='global'&&t){
    // 一行 = 一个目标店铺：主按钮直接针对该店「发布到 XX」，不再用草稿级主按钮（否则会误把其他待发布目标一起带上）
    actions=!draftComplete(d)||shopPriceIssue(d,s)?btn('修复校验项','draftFix',d.id,'primary'):btn('发布到 '+s.code,'draftPublish',d.id+':'+t.shopIdx,'primary')
   }
   else actions=draftPrimaryBtn(d)
   const moreKey=t?d.id+':'+t.shopIdx:d.id
   const tid=t&&t.taskId?`${t.taskId}${t.attempt>1?' · 第'+t.attempt+'次':''}`:''
   const meta=`${d.id} · ${d.type==='standard'?'普通商品草稿':'全球商品草稿'}${d.globalItemId?' · '+d.globalItemId:' · 未创建全球'}`
   return [canPickRows()?`<input type="checkbox" data-pick="${d.id}" ${picked.has(d.id)?'checked':''} aria-label="选择${esc(d.name||d.id)}">`:'<span class="pickPh"></span>',
    s?`<div class="tgtLine" title="${esc(s.name)}">${storeLabel(s)}</div><small class="dxSite" title="${esc(s.code)} · ${esc(siFulfillMode(s).label)}">${esc(s.code)} · ${esc(siFulfillMode(s).label)}</small>`:`<span class="muted">${outScope?'目标不在当前范围':'未分配'}</span>`,
    `<b class="pcName" title="${esc(d.name||'未命名商品')}">${esc(d.name||'未命名商品')}</b><small class="pcMeta" title="${esc(meta)}">${esc(meta)}</small>`,
    price,stock,whoCell(d),
    `<div class="dxSt">${stateTag(st)}${t&&t.failReason?`<button type="button" class="failLink dxFail" title="${esc(tid)} ${esc(t.failReason)}" data-act="taskDetail" data-key="${esc(t.taskId)}">${esc(t.failReason)}</button>`:(tid?`<small class="dxSub" title="${esc(tid)}">${esc(tid)}</small>`:'')}</div>`,
    `<div class="dxActs">${actions}${btn('编辑','draftEdit',d.id)}<button type="button" class="dxMoreBtn" data-act="draftMore" data-key="${moreKey}" aria-label="更多操作" title="更多操作">⋯</button></div>`]
  }))}</div>`:empty('当前筛选没有发布项。'+link('公共/素材库','前往素材库认领'))
 }else{
  body=pageList.length?`<div class="draftList goodsView spTidy">${panel([headPick,'商品 / 来源 / 归属','SKU · 全球售价(CNY) · 库存','认领人 / 负责人','目标店铺与状态','更新时间','状态','操作'],pageList.map(d=>{
   const st=draftState(d),p=d.sourceProduct!=null?products[d.sourceProduct]:null
   const owner=d.type==='standard'?stores[d.shopIdx].name:(stores.find(s=>s.merchantId===d.merchantId)?.merchantName||d.owner)
   const skus=skuCell(d)
   const origin=d.type==='standard'?'普通商品草稿':'全球商品'+(d.globalItemId?(activeTargets(d).some(t=>t.taskId)?' '+d.globalItemId:d.globalItemId+'（未发布）'):'草稿（未创建）')
   const hasPub=(d.targets||[]).some(t=>t.taskId||t.status==='成功')
   const gTag=d.type==='global'?(d.globalItemId?(hasPub?'':'<span class="tag warn">已创建·未发布</span>'):'<span class="tag gray">未创建全球</span>'):''
   const src=d.source?.type||'公共采集'
   const mainAct=draftPrimaryBtn(d)
   const launched=d.type==='global'&&isLaunched(d)
   const failT=(d.targets||[]).find(t=>t.failReason),failTotal=(d.targets||[]).filter(t=>t.failReason).length
   const metaTitle=`${d.id} · ${origin} · ${src}${d.globalItemId?' · '+d.globalItemId:''}${d.images&&d.images.length?' · 主图 '+d.images.length+' 张':' · 缺主图'}`
   const subTitle=`${owner} · ${d.type==='standard'?'shop '+stores[d.shopIdx].shopId:'merchant '+d.merchantId}`
   const stCell=`<div class="dxSt">${stateTag(st)}${failT?`<button type="button" class="failLink dxFail" title="${esc(failT.failReason)}${failTotal>1?'（共 '+failTotal+' 个目标异常）':''}" data-act="taskDetail" data-key="${esc(failT.taskId||'')}">${esc(failT.failReason)}</button>`:(d.type==='global'&&d.globalItemId&&!hasPub?'<small class="dxSub" title="已创建全球商品，尚未提交发布">待提交发布</small>':st==='待发布'?'<small class="dxSub" title="预检通过，可提交发布">预检通过</small>':'')}</div>`
   return [canPickRows()?`<input type="checkbox" data-pick="${d.id}" ${picked.has(d.id)?'checked':''} aria-label="选择${esc(d.name||d.id)}">`:'<span class="pickPh"></span>',
    `<div class="prodCell"><span class="thumb ${(d.images&&d.images.length)?'has':'no'}">${icon(p?.icon||'Box',16)}</span><div class="pcTx"><b class="pcName" title="${esc(d.name||'未命名商品')}">${esc(d.name||'未命名商品')}</b><small class="pcMeta" title="${esc(metaTitle)}">${d.id} · ${origin} · <span class="tag ${src==='本地新建'?'gray':''}">${src}</span>${gTag}${d.images&&d.images.length?`<span class="tag gray">主图 ${d.images.length}</span>`:'<span class="tag warn">缺主图</span>'}</small><small class="pcSub" title="${esc(subTitle)}">${esc(owner)} · ${d.type==='standard'?'shop '+stores[d.shopIdx].shopId:'merchant '+d.merchantId}</small></div></div>`,
    skus,whoCell(d),draftTargetCell(d),`<span class="dxTime" title="${esc(d.updatedAt||'—')}">${relTime(d.updatedAt)}</span>`,stCell,
    `<div class="dxActs">${mainAct}${launched?'':btn('编辑','draftEdit',d.id)}<button type="button" class="dxMoreBtn" data-act="draftMore" data-key="${d.id}" aria-label="更多操作" title="更多操作">⋯</button></div>`]
  }))}</div>`:empty('暂无匹配草稿。'+link('公共/素材库','前往素材库认领'))
 }
 const pager=pagerHTML(list.length,pg,pageCount)
 const bulk=canPickRows()&&picked.size?`<div class="bulkDock"><small>已选 <b>${picked.size}</b> 项${pageCount>1?'（跨页保留）':''}</small><span class="bulkSep"></span><button type="button" class="bulkBtn primary" data-act="batchPublish">批量发布（${picked.size}）</button><button type="button" class="bulkBtn" data-act="batchGlobal">批量创建全球</button><button type="button" class="bulkBtn" data-act="batchPrice">批量改价</button><button type="button" class="bulkBtn" data-act="batchStock">批量改库存</button><button type="button" class="bulkBtn" data-act="batchAssign">批量分配店铺</button><button type="button" class="bulkBtn" data-act="batchTransfer">批量转交</button><button type="button" class="bulkBtn" data-act="batchTemplate">批量套用模板</button><button type="button" class="bulkBtn" data-act="batchExport">批量导出</button><button type="button" class="bulkBtn danger" data-act="batchRemove">批量移除</button><button type="button" class="bulkBtn ghost" data-act="clearPick">取消选择</button></div>`:''
 const batchPanel=batchJob?`<div class="batchPanel ${batchJob.finished?'done':''}"><div class="bpHead"><b>${esc(batchJob.label)}</b><small>${batchJob.finished?`已完成 · 共 ${batchJob.total} 项 · 成功 ${batchJob.ok} · 失败 ${batchJob.fail.length}`:`处理中 ${batchJob.done} / ${batchJob.total} · 成功 ${batchJob.ok} · 失败 ${batchJob.fail.length}`}</small>${batchJob.finished?btn('关闭','batchClose'):''}</div><div class="bpBar"><i style="width:${batchJob.total?Math.round(batchJob.done/batchJob.total*100):100}%"></i></div>${batchJob.fail.length?`<div class="bpFail"><b>失败清单（${batchJob.fail.length}）：</b>${batchJob.fail.map(f=>`${esc(f.name)} — ${esc(f.reason)}`).join('；')}</div>`:''}</div>`:''
 return `<div class="dxWrap">${head}${batchPanel}${tabBar}${toolbar}${body}${bulk}${pager}</div>`
}
// 采集箱行内 ⋯ 菜单：把次要操作收敛进弹窗（表格可横向滚动，下拉菜单会被裁剪）
function draftMoreModal(key){
 const [id,shopIdx]=String(key||'').split(':'),d=getDraft(id);if(!d)return
 const launched=d.type==='global'&&isLaunched(d)
 const shared=[launched?'':btn('编辑商品','draftEdit',d.id),d.type==='global'&&draftComplete(d)&&!launched?btn('发布','draftPublish',d.id):'',btn('转交负责人','draftTransfer',d.id),btn('操作记录','draftHistory',d.id),(d.source&&(d.source.platform||d.source.url))?btn('查看来源','draftSource',d.id):'',d.type==='global'?btn('复制为新草稿','draftCopy',d.id):'',d.type==='global'?btn('复制到其他主体','draftCopyOther',d.id):'',d.type==='global'&&d.globalItemId?btn('全球商品详情','globalView',d.id):(isLaunched(d)?btn('管理在线商品','inOnline',d.id):''),d.type==='global'&&shopIdx!=null?btn('移除本店目标','targetRemove',d.id+':'+shopIdx):'',canRemoveDraft(d)?btn('移除草稿','draftRemove',d.id):''].filter(Boolean)
 return modal('更多操作 · '+esc(d.name||d.id),`<p class="hintTxt">${esc(d.id)} · ${esc(d.name||'未命名商品')} · 草稿状态：${esc(draftState(d))}</p><div class="owMenuList">${shared.join('')}</div><div class="actions">${btn('关闭','draftCancel')}</div>`)
}
// —— 草稿编辑表单（对齐官方「全球商品 → 新增商品」四段式，左右分栏布局）——
let editing=null
let catPick={open:false,l1:null,l2:null}
let attrOpen=false
let formScrollTop=0
const assetById=id=>mediaAssets.find(a=>a.id===id)
const imgInfo=x=>typeof x==='string'?(assetById(x)||{id:x,name:x,type:'image'}):x
const vidInfo=v=>!v?null:(typeof v==='string'?(assetById(v)||{id:v,name:v,type:'video'}):v)
// 普通弹窗用：三级联动 select（一级 / 二级 / 三级叶子）→ 写入隐藏域 pfx 的 category_id。
function catCascadeHTML(pfx,val,recat){
 const anc=val?catAncestors(val):[],l1=anc[0]||'',l2=anc[1]||'',l3=anc[2]||''
 const ph=['请选择一级类目','请选择二级类目','请选择三级类目'],opts=(list,cur,lvl)=>`<option value="">${ph[lvl-1]}</option>`+list.map(c=>`<option value="${c.id}"${c.id===cur?' selected':''}>${esc(c.name)}</option>`).join('')
 const at=`data-catlvl="${pfx}"${recat?' data-recat="1"':''}`
 const sel=(lvl,list,cur)=>`<select id="${pfx}${lvl}" ${at} data-lvl="${lvl}">${opts(list,cur,lvl)}</select>`
 const ok=val&&catById(val)&&catById(val).leaf
 return `<div class="catRow">${sel(1,catChildren(null),l1)}${sel(2,l1?catChildren(l1):[],l2)}${sel(3,l2?catChildren(l2):[],l3)}<input type="hidden" id="${pfx}" value="${ok?val:''}"></div>
 <div class="catPath" id="${pfx}Path">${ok?`<span class="muted">已选叶子类目</span><b>${esc(catPath(val))}</b><span class="tag gray">category_id ${val}</span>`:'<span class="muted">逐级选择到最末级叶子类目（发布必需）</span>'}</div>`
}
function catCascade(el){
 const pfx=el.dataset.catlvl,lvl=+el.dataset.lvl,v=+el.value||null
 const fill=(id,list,lvl)=>{const s=document.getElementById(id);if(s)s.innerHTML='<option value="">'+(lvl===2?'请选择二级类目':'请选择三级类目')+'</option>'+list.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('')}
 if(lvl===1){fill(pfx+'2',v?catChildren(v):[],2);fill(pfx+'3',[],3)}
 else if(lvl===2)fill(pfx+'3',v?catChildren(v):[],3)
 const leaf=($('#'+pfx+'3')||{}).value||''
 const hid=$('#'+pfx);if(hid)hid.value=leaf
 const path=$('#'+pfx+'Path')
 if(path)path.innerHTML=leaf?`<span class="muted">已选叶子类目</span><b>${esc(catPath(leaf))}</b><span class="tag gray">category_id ${leaf}</span>`:'<span class="muted">逐级选择到最末级叶子类目（发布必需）</span>'
 if(el.dataset.recat){readDraftForm();openDraftForm()}
}
// 编辑表单用：类目三栏级联面板（点击展开 → 一级 → 二级 → 三级叶子）。
function catPickerHTML(val,hint){
 const leaf=val&&catById(val)&&catById(val).leaf?val:null
 const anc=catAncestors(val||0),p=catPick||{}
 const open=!!p.open,l1=p.l1||anc[0]||null,l2=p.l2||anc[1]||null
 const c1=catChildren(null),c2=l1?catChildren(l1):[],c3=l2?catChildren(l2):[]
 return `<button type="button" class="catBox${open?' on':''}" data-act="catOpen" aria-expanded="${open}">
   ${leaf?`<span class="catBoxTxt">${esc(catPath(leaf))}</span><span class="tag gray">${leaf}</span>`:'<span class="catBoxTxt ph">点击选择类目（一级 → 二级 → 三级叶子）</span>'}${icon('ChevronDown',16)}
  </button>
  ${open?`<div class="catPanel">
   <div class="catCols">
    <div class="catCol"><div class="catColH">一级类目</div>${c1.map(c=>`<button type="button" class="catOpt${c.id===l1?' on':''}" data-act="catL1" data-key="${c.id}"><span>${esc(c.name)}</span>${icon('ChevronRight',14)}</button>`).join('')}</div>
    <div class="catCol"><div class="catColH">二级类目</div>${l1?c2.map(c=>`<button type="button" class="catOpt${c.id===l2?' on':''}" data-act="catL2" data-key="${c.id}"><span>${esc(c.name)}</span>${icon('ChevronRight',14)}</button>`).join(''):'<div class="catEmpty">请先选择一级类目</div>'}</div>
    <div class="catCol"><div class="catColH">三级类目（叶子）</div>${l2?c3.map(c=>`<button type="button" class="catOpt leaf${c.id===leaf?' on':''}" data-act="catPick" data-key="${c.id}"><span>${esc(c.name)}</span>${c.id===leaf?icon('Check',14):''}</button>`).join(''):'<div class="catEmpty">请先选择二级类目</div>'}</div>
   </div>
   <div class="catPanelF"><small>发布必须选到最末级类目；选定后自动加载该类目的必填 / 选填属性</small><button type="button" class="catCancel" data-act="catClose">收起</button></div>
  </div>`:''}
  <input type="hidden" id="dCat" value="${leaf||''}">
  <div class="catPath" id="dCatPath">${leaf?`<span class="muted">已选叶子类目</span><b>${esc(catPath(leaf))}</b><span class="tag gray">category_id ${leaf}</span>`:`<span class="muted">${esc(hint||'逐级选择到最末级叶子类目（发布必需）；不同叶子类目要求的属性不同')}</span>`}</div>`
}
// 按叶子类目渲染属性控件：select(+其他自定义) / multiselect 多选 / color 色块 / number+单位 / text / textcount / date / bool；
// 支持 dep 属性依赖（依赖属性值不满足时隐藏该属性）；选填项默认折叠到前 6 个，可展开全部。
const attrVisible=(attrs,vals)=>attrs.filter(a=>!a.dep||a.dep.in.includes(String((vals||{})[a.dep.id]||'')))
const colorOpts=a=>(a.options||[]).map(o=>typeof o==='string'?{name:o,c:'#ccc'}:o)
function attrCtlOf(a,v){
 v=v==null?'':String(v)
 if(a.type==='select'){
  const other=a.allowOther&&v.startsWith('其他：')?v.slice(3):'',cur=other?'其他':v
  return `<select class="attrInput" data-attr-id="${a.id}"${a.allowOther?' data-allow-other="1"':''}><option value="">请选择</option>${(a.options||[]).map(o=>`<option${cur===o?' selected':''}>${esc(o)}</option>`).join('')}${a.allowOther?`<option${cur==='其他'?' selected':''}>其他</option>`:''}</select>${a.allowOther?`<input class="attrOther" data-other-for="${a.id}" value="${esc(other)}" placeholder="请填写其他内容"${cur==='其他'?'':' hidden'}>`:''}`
 }
 if(a.type==='multiselect'){
  const arr=v?v.split(',').map(x=>x.trim()).filter(Boolean):[]
  return `<div class="msWrap">${(a.options||[]).map(o=>`<button type="button" class="msChip${arr.includes(o)?' on':''}" data-act="attrMs" data-key="${a.id}:${esc(o)}" aria-pressed="${arr.includes(o)}">${arr.includes(o)?icon('Check',12):''}${esc(o)}</button>`).join('')}</div><input type="hidden" class="attrInput" data-attr-id="${a.id}" value="${esc(arr.join(','))}">`
 }
 if(a.type==='color')return `<div class="swRow">${colorOpts(a).map(o=>`<label class="swChip${v===o.name?' on':''}"><input type="radio" class="attrInput" name="attr_${a.id}" data-attr-id="${a.id}" value="${esc(o.name)}"${v===o.name?' checked':''}><i style="background:${o.c}"></i>${esc(o.name)}</label>`).join('')}</div>`
 if(a.type==='number')return `<div class="unitIn"><input class="attrInput" type="number" min="0" step="any" data-attr-id="${a.id}" value="${esc(v)}" placeholder="请输入"><span>${esc(a.unit||'')}</span></div>`
 if(a.type==='textcount')return `<div class="cntIn"><input class="attrInput" maxlength="${a.max||20}" data-attr-id="${a.id}" value="${esc(v)}" placeholder="${esc(a.placeholder||'请输入')}"><span>${esc(v).length}/${a.max||20}</span></div>`
 if(a.type==='date')return `<input class="attrInput" type="date" data-attr-id="${a.id}" value="${esc(v)}">`
 if(a.type==='bool')return `<label class="swBox"><input type="checkbox" class="attrInput swIn" data-attr-id="${a.id}"${v==='是'?' checked':''}><span class="swTrack"><i></i></span><span class="swTxt">${v==='是'?'是':'否'}</span></label>`
 return `<input class="attrInput" data-attr-id="${a.id}" value="${esc(v)}" placeholder="${esc(a.placeholder||'请输入')}">`
}
function attrsHTML(d,attrs,open){
 if(!d.categoryId)return `<p class="muted">选择叶子类目后，这里会按该类目加载必填 / 选填属性（get_attributes）。</p>`
 if(!attrs.length)return `<p class="muted">该类目暂无必填属性。</p>`
 const req=attrs.filter(a=>a.required),opt=attrs.filter(a=>!a.required)
 const limit=Math.max(0,6-req.length)
 // 已填写的选填属性始终展示，避免折叠时 readDraftForm 回收不到而被清空
 const filled=a=>String((d.attributes||{})[a.id]||'').trim()!==''
 const visible=open?attrs:attrs.filter(a=>a.required||filled(a)||opt.indexOf(a)<limit)
 const hidden=attrs.length-visible.length
 return `<div class="fGrid">${visible.map(a=>`<div class="fld${a.type==='multiselect'||a.type==='color'?' fFull':''}"><span class="fLbl">${esc(a.name)}${a.required?' <em>*</em>':' <span class="fCnt">选填</span>'}${a.dep?` <span class="fCnt">依赖「${esc((categoryAttrs[d.categoryId]||[]).find(x=>x.id===a.dep.id)?.name||'')}」</span>`:''}</span>${attrCtlOf(a,(d.attributes||{})[a.id])}</div>`).join('')}</div>
 ${opt.length>limit?`<button type="button" class="attrMore" data-act="attrToggle">${open?'Show less 收起':`展开全部属性（还有 ${hidden} 项）`}${icon('ChevronDown',14)}</button>`:''}`
}
// 规格值变动后自动重算 SKU 组合行（保留已填价格/库存/编码）。
function syncModelsFromTier(target){
 const D=target||editing
 const all=(D.tier||[]).filter(t=>t.options&&t.options.length)
 if(!all.length)return
 if((D.tier||[]).some(t=>!t.name.trim()))return
 const dims=all
 let combos=[[]];dims.forEach(dim=>{combos=combos.flatMap(c=>dim.options.map(o=>[...c,o]))})
 if(combos.length>60){notify('SKU 组合超过 60 个，请减少规格值');return}
 const old=D.models||[],base=old[0]||{}
 D.models=combos.map(c=>{
  const ex=old.find(m=>(m.tiers||[]).join('|')===c.join('|'))
  return ex?{...ex,tiers:c,label:c.join(' / ')}:{globalModelId:null,label:c.join(' / '),tiers:c,sku:'',price:base.price||0,stock:0,cost:base.cost||0}
 })
}
// ================= 模板：商品 / 物流 / 定价（本地） + 尺码表（平台同步） =================
// 三类本地模板字段互不重叠（商品=信息/属性/规格，物流=重量/尺寸/发货天数，定价=售价），同一草稿每类各套一个，互不冲突。
const TPL_TYPES={product:'商品模板',logistics:'物流模板',pricing:'定价模板'}
const tplStateTag=t=>t.status==='disabled'?'<span class="status warn">已停用</span>':'<span class="status">启用中</span>'
const tplNameOf=t=>t?.type==='sizechart'?'尺码表模板':TPL_TYPES[t?.type||'product']||'商品模板'
const tplShopIdxs=t=>t?.scope?.shopIdxs||[]
const draftShopIdxs=d=>d.type==='standard'?(d.shopIdx!=null?[d.shopIdx]:[]):[...new Set((d.targets||[]).map(t=>t.shopIdx))]
const dimTxt=x=>x&&(x.l>0||x.w>0||x.h>0)?`${x.l}×${x.w}×${x.h} cm`:'—'
const dimEmpty=x=>!(x&&(x.l>0||x.w>0||x.h>0))
function tplScopeTxt(t){const sc=t.scope||{};return '适用：'+(sc.categoryId?sc.categoryName||catPath(sc.categoryId):'不限类目')+(tplShopIdxs(t).length?' / '+tplShopIdxs(t).map(i=>stores[i]?.name||i).join('、'):' / 全部店铺')}
const tplRefLogi=t=>t&&t.logisticsTplId?db.templates.find(x=>x.id===t.logisticsTplId&&x.type==='logistics')||null:null
const tplRefPrice=t=>t&&t.pricingTplId?db.templates.find(x=>x.id===t.pricingTplId&&x.type==='pricing')||null:null
const scRefText=ref=>{if(!ref)return '—';if(ref.type==='platform')return '平台尺码表 '+(db.sizeCharts.find(x=>x.id===ref.scId)?.name||ref.name||ref.sizeChartId||'—');const a=assetById(ref.assetId);return '图片尺码表 '+(a?a.name:ref.assetId||'—')}
// 被商品模板引用的资产：返回引用它的商品模板列表（删除 / 停用保护用）
function tplRefUsers(asset){return db.templates.filter(t=>t.type==='product'&&(t.logisticsTplId===asset.id||t.pricingTplId===asset.id))}
function tplRefText(t){
 if(t.type!=='product')return tplSummary(t)
 const refs=[]
 const lg=tplRefLogi(t);refs.push('物流：'+(lg?lg.name+(lg.status==='disabled'?'（已停用）':''):(t.logisticsTplId?'引用失效':(t.weight>0||t.dim||t.daysToShip>0?'旧字段 '+t.weight+'kg / '+t.daysToShip+' 天':'未引用'))))
 const pr=tplRefPrice(t);refs.push('定价：'+(pr?pr.name+(pr.status==='disabled'?'（已停用）':''):(t.pricingTplId?'引用失效':'未引用')))
 refs.push('尺码表：'+(t.sizeChartRef?scRefText(t.sizeChartRef):'未引用'))
 return refs.join(' · ')
}
function tplSummary(t){
 if(t.type==='sizechart')return `size_chart_id ${t.sizeChartId} · ${(t.scope||{}).categoryName||''}`
 if(t.type==='logistics')return `${t.weight}kg · ${dimTxt(t.dim)} · ${t.daysToShip} 天发货`
 if(t.type==='pricing'){const f=pricingFormula(t);return f.simple?`成本 × ${t.multiplier} · ${pricingRoundTxt(t.round)}（全球价 CNY）`:`费率 佣${t.commissionPct}% · 交${t.txnPct}% · 服${t.servicePct}% · 广${t.adsPct}% · ${t.profitMode==='amount'?'利润 ¥'+t.profitVal:'毛利 '+t.profitVal+'%'} · ${pricingRoundTxt(t.round)}`}
 return `${t.title?'含标题 · ':''}${t.brand||'—'}${t.tier?' · 含规格':''}${t.attributes?' · 含属性':''} · ${tplRefText(t)}`
}
// 定价模板列表 / 预览用：费率合计、利润、取整三块事实 + 精简公式（与 pricingFormula 同源）
function tplPriceInfo(t){
 const f=pricingFormula(t),n=(v,d)=>(v==null||v==='')?d:+v
 if(f.simple)return {kvs:[['加价倍数',`成本 × ${+t.multiplier||0}`],['利润','—'],['取整',pricingRoundTxt(t.round)]],formula:f.desc,rates:''}
 const comm=n(t.commissionPct,12),txn=n(t.txnPct,2),svc=n(t.servicePct,2.5),ads=n(t.adsPct,0),disc=n(t.discountPct,0)
 const margin=t.profitMode==='amount'?0:n(t.profitVal,0),amt=t.profitMode==='amount'?n(t.profitVal,0):0
 const extra=n(t.domesticShip,0)+n(t.packaging,0)+n(t.firstLeg,0),total=comm+txn+svc+ads+disc
 const num=(+t.cost>0?`采购成本 ¥${t.cost}`:'采购成本')+(extra?` + 运费包材 ${+extra.toFixed(2)}`:'')+(amt?` + 利润 ${amt}`:'')
 const denom=`1 − 费率 ${+total.toFixed(1)}%`+(margin?` − 毛利 ${margin}%`:'')
 return {kvs:[['费率合计',`${+total.toFixed(1)}%`],['利润',amt?`目标利润 ¥${amt}`:`目标毛利 ${margin}%`],['取整',pricingRoundTxt(t.round)]],formula:`(${num}) ÷ (${denom})`,rates:`佣 ${comm}% · 交 ${txn}% · 服 ${svc}% · 广 ${ads}%${disc?` · 折扣预留 ${disc}%`:''}`}
}
// 模板 id 解析：本地模板 TPL* 或平台尺码表 sc:<id>（套用弹窗里四类资产统一走 tplPlan）
function resolveTpl(id){
 if(!id)return null
 if(String(id).startsWith('sc:')){const x=db.sizeCharts.find(v=>v.id===String(id).slice(3));return x?{id:'sc:'+x.id,type:'sizechart',scId:x.id,sizeChartId:x.sizeChartId,name:x.name,status:'active',version:1,scope:{categoryId:x.categoryId,categoryName:x.categoryName,shopIdxs:[]}}:null}
 return db.templates.find(t=>t.id===id)||null
}
const tplSizeCharts=()=>db.sizeCharts.filter(x=>scoped().some(s=>s.i===x.shopIdx))
function tplScopeMatch(tpl,d){
 const ss=tplShopIdxs(tpl)
 if(ss.length&&!draftShopIdxs(d).some(i=>ss.includes(i)))return {ok:false,reason:'适用店铺不匹配（模板限定：'+ss.map(i=>stores[i]?.name||i).join('、')+'；草稿目标店铺：'+(draftShopIdxs(d).map(i=>stores[i]?.name||i).join('、')||'未分配')+'）'}
 if(tpl.type!=='pricing'&&tpl.scope?.categoryId&&!(d.categoryId&&catInSubtree(d.categoryId,tpl.scope.categoryId)))return {ok:false,reason:'类目不在模板适用范围（模板限定：'+esc(tpl.scope.categoryName||catPath(tpl.scope.categoryId))+'）'}
 return {ok:true}
}
const TPL_RES_TXT={set:'将写入',same:'已相同',keep:'保留原值'}
// —— 定价模板公式（本地模板，不调用 Shopee 接口）——
// 两种：simple（旧版：采购成本 × 加价倍数）与 full（采购成本 + 国内运费 + 包装 + 头程 + [目标利润]）÷（1 − 佣金 − 交易 − 服务 − 广告 − 折扣预留 − 目标毛利）
function pricingRound(v,mode){if(mode==='int')return Math.round(v);if(mode==='.99')return Math.max(0,Math.floor(v)-0.01);if(mode==='.90')return Math.max(0,Math.floor(v)+0.9);return Math.round(v*100)/100}
function pricingRoundTxt(mode){return mode==='int'?'四舍五入取整':mode==='.99'?'尾数 .99':mode==='.90'?'尾数 .90':'保留 2 位小数'}
function pricingFormula(t){
 const num=(v,d)=>(v==null||v==='')?d:+v
 if(t.mode==='simple'||t.commissionPct==null){const mul=+t.multiplier||0;return {simple:true,valid:mul>0,desc:'成本 × '+mul+'（'+pricingRoundTxt(t.round)+'）',calc:c=>pricingRound(c*mul,t.round)}}
 const comm=num(t.commissionPct,12),txn=num(t.txnPct,2),svc=num(t.servicePct,2.5),ads=num(t.adsPct,0),disc=num(t.discountPct,0)
 const margin=t.profitMode==='amount'?0:num(t.profitVal,0),profitAmt=t.profitMode==='amount'?num(t.profitVal,0):0
 const extra=num(t.domesticShip,0)+num(t.packaging,0)+num(t.firstLeg,0)
 const denom=1-(comm+txn+svc+ads+disc+margin)/100
 const desc=`(采购成本${extra?' + '+extra:''}${profitAmt?' + 利润 '+profitAmt:''}) ÷ (1 − 佣金 ${comm}% − 交易 ${txn}% − 服务 ${svc}% − 广告 ${ads}% − 折扣预留 ${disc}%${margin?' − 毛利 '+margin+'%':''}) · ${pricingRoundTxt(t.round)}`
 return {simple:false,valid:denom>0.05,extra,profitAmt,denom,desc,rates:{comm,txn,svc,ads,disc},calc:c=>{if(denom<=0.05)return 0;return pricingRound(((+t.cost>0?+t.cost:c)+extra+profitAmt)/denom,t.round)}}
}
// 草稿的尺码表能力归属店铺：普通草稿=本店；全球草稿=第一个目标店，未分配时取该 merchant 下已升级店铺
function draftScCap(d){
 if(d.type==='standard')return stores[d.shopIdx]||null
 const t=(d.targets||[])[0];if(t&&stores[t.shopIdx])return stores[t.shopIdx]
 return stores.find(s=>s.merchantId===d.merchantId&&s.upgraded&&!db.disabled.includes(s.i))||stores.find(s=>s.merchantId===d.merchantId)||null
}
// 模板套用计划：dry=true 只返回差异（预览），dry=false 才真正写入草稿。
// 商品模板 = 自有区块（资料 / 属性 / 规格SKU）+ 展开引用（物流模板 / 定价模板 / 尺码表引用）；每块独立判定，不满足只跳过该块并写明原因。
function tplPlan(tpl,d,mode='overwrite',dry=true){
 const steps=[],skipped=[];let changed=0
 if(!tpl||!d)return {steps,skipped,changed,blocked:'缺少模板或草稿'}
 if(tpl.status==='disabled')return {steps,skipped,changed,blocked:'模板已停用，启用后才能套用'}
 const sm=tplScopeMatch(tpl,d);if(!sm.ok)return {steps,skipped,changed,blocked:sm.reason}
 const push=(label,curTxt,valTxt,curEmpty,set)=>{
  const same=curTxt===valTxt
  const res=same?'same':(mode==='fill'&&!curEmpty?'keep':'set')
  if(res==='set'){changed++;if(!dry)set()}
  steps.push({label,cur:curTxt,val:valTxt,res})
 }
 const applyLogi=(lt,label)=>{
  if(lt.status==='disabled'){skipped.push({label:label+'「'+lt.name+'」',reason:'引用的物流模板已停用，启用后才能套用'});return}
  const lm=tplScopeMatch({...lt,type:'logistics'},d);if(!lm.ok){skipped.push({label:label+'「'+lt.name+'」',reason:lm.reason});return}
  if(lt.weight>0)push(label+' · 重量',d.weight>0?d.weight+' kg':'—',lt.weight+' kg',!(d.weight>0),()=>{d.weight=lt.weight})
  if(lt.dim)push(label+' · 包裹尺寸',dimTxt(d.dim),dimTxt(lt.dim),dimEmpty(d.dim),()=>{d.dim={...lt.dim}})
  if(lt.daysToShip>0)push(label+' · 发货天数',d.daysToShip>0?d.daysToShip+' 天':'—',lt.daysToShip+' 天',!(d.daysToShip>0),()=>{d.daysToShip=lt.daysToShip})
 }
 const applyPricing=pt=>{
  if(pt.status==='disabled'){skipped.push({label:'定价模板「'+pt.name+'」',reason:'引用的定价模板已停用，启用后才能套用'});return}
  const pm=tplScopeMatch({...pt,type:'pricing'},d);if(!pm.ok){skipped.push({label:'定价模板「'+pt.name+'」',reason:pm.reason});return}
  const fm=pricingFormula(pt)
  if(!fm.valid){skipped.push({label:'SKU 售价',reason:'定价模板「'+pt.name+'」参数无效（加价倍数 ≤ 0 或费率 / 毛利合计 ≥ 95%），请先修正模板'});return}
  const ms=d.models||[],rows=[]
  ms.forEach((m,i)=>{
   const cost=+(m.cost>0?m.cost:(d.source?.cost||0))
   if(!(cost>0)){skipped.push({label:'SKU '+(m.sku||m.label||(i+1)),reason:'无采购成本（SKU 成本与来源成本均为 0），跳过定价'});return}
   const cur=+m.price||0,val=fm.calc(cost)
   const same=Math.abs(cur-val)<1e-9
   const res=same?'same':(mode==='fill'&&cur>0?'keep':'set')
   if(res==='set'){changed++;if(!dry)m.price=val}
   rows.push({sku:m.sku||m.label||('SKU '+(i+1)),cur:cur>0?'¥'+cur:'—',val:'¥'+val,res})
  })
  if(!ms.length)skipped.push({label:'SKU 售价',reason:'草稿没有 SKU 行'})
  steps.push({label:'SKU 售价 · 定价模板「'+pt.name+'」（'+fm.desc+'）',rows})
 }
 const applySizeChart=ref=>{
  const cap=draftScCap(d),lim=d.categoryId?sizeChartLimit(d.categoryId,cap):null
  if(!d.categoryId){skipped.push({label:'尺码表',reason:'草稿尚未选择类目，无法校验尺码表适用范围'});return}
  if(!lim||!lim.supported){skipped.push({label:'尺码表',reason:'当前草稿类目不在尺码表支持范围（size_chart_limit）'});return}
  const curE=effectiveSizeChart(d)
  const curTxt=curE?(curE.type==='template'?'模板尺码表 '+(curE.name||curE.sizeChartId):'图片尺码表 '+(assetById(curE.imageId)?.name||curE.imageId)):'—'
  if(ref.type==='platform'){
   if(!lim.template){skipped.push({label:'尺码表',reason:'当前草稿归属店铺形态不支持模板尺码表 size_chart_id（未升级 CNSC 跨境店仅支持图片 size_chart），请改用图片尺码表'});return}
   const sc=db.sizeCharts.find(x=>x.id===ref.scId)||db.sizeCharts.find(x=>x.sizeChartId===ref.sizeChartId)
   if(!sc){skipped.push({label:'尺码表',reason:'引用的平台尺码表模板快照不存在，请先同步平台尺码表'});return}
   if(sc.categoryId!==d.categoryId){skipped.push({label:'尺码表',reason:'平台尺码表「'+sc.name+'」属于其他类目（'+sc.categoryName+'），与草稿类目不一致'});return}
   push('尺码表（size_chart_info · size_chart_id）',curTxt,'模板尺码表 '+sc.name,!curE,()=>{d.sizeChart={type:'template',templateId:sc.id,sizeChartId:sc.sizeChartId,name:sc.name}})
  }else{
   const a=assetById(ref.assetId)
   if(!a||a.type!=='image'){skipped.push({label:'尺码表',reason:'引用的图片尺码表素材不存在'});return}
   push('尺码表（size_chart_info · size_chart）',curTxt,'图片尺码表 '+a.name,!curE,()=>{d.sizeChart={type:'image',imageId:a.id}})
  }
 }
 if(tpl.type==='product'){
  if(tpl.title)push('商品名称',d.name||'—',tpl.title,!d.name,()=>{d.name=tpl.title})
  if(tpl.description)push('商品描述',d.description||'—',tpl.description,!d.description,()=>{d.description=tpl.description})
  if(tpl.brand)push('品牌',d.brand||'—',tpl.brand,!d.brand,()=>{d.brand=tpl.brand})
  if(tpl.condition)push('保存状况',d.condition||'—',tpl.condition,!d.condition,()=>{d.condition=tpl.condition})
  if(tpl.warranty!=null)push('保修期',d.warranty!=null?d.warranty+' 个月':'—',tpl.warranty+' 个月',d.warranty==null||d.warranty==='',()=>{d.warranty=+tpl.warranty})
  if(tpl.origin)push('产地',d.origin||'—',tpl.origin,!d.origin,()=>{d.origin=tpl.origin})
  const sameCat=!!(tpl.scope?.categoryId&&d.categoryId===tpl.scope.categoryId)
  if(tpl.tier&&tpl.tier.length){
   if(sameCat){
    const cur=d.tier||[],tierLabel=a=>a.map(t=>t.name+'（'+(t.options||[]).length+' 个值）').join(' + ')
    push('规格 tier_variation',cur.length?tierLabel(cur):'—',tierLabel(tpl.tier),!cur.length,()=>{d.tier=JSON.parse(JSON.stringify(tpl.tier));syncModelsFromTier(d)})
   }else skipped.push({label:'规格 tier_variation',reason:'模板未绑定类目或草稿类目不同，不套用规格'})
  }
  if(tpl.attributes&&Object.keys(tpl.attributes).length){
   if(sameCat){
    const cur=d.attributes||{},ta=tpl.attributes,keys=Object.keys(ta),addK=[],overK=[],keepK=[]
    keys.forEach(k=>{const cv=cur[k];if(cv===ta[k])return;if(cv&&mode==='fill')keepK.push(k);else if(!cv)addK.push(k);else overK.push(k)})
    const res=addK.length||overK.length?'set':'same'
    if(res==='set'){changed++;if(!dry){d.attributes={...cur};[...addK,...overK].forEach(k=>{d.attributes[k]=ta[k]})}}
    steps.push({label:'类目属性（模板 '+keys.length+' 项）',cur:Object.keys(cur).length+' 项已填',val:addK.length+' 新增 / '+overK.length+' 覆盖 / '+keepK.length+' 保留',res})
   }else skipped.push({label:'类目属性',reason:'模板未绑定类目或草稿类目不同，不套用属性'})
  }
  // 规格 SKU 预设：草稿尚无 SKU 行时套用（保留已有 SKU 的成本 / 库存 / globalModelId）。
  // 规格维度 / 选项跟随类目，只有同类目才带 tiers；未绑类目的模板只带首行 SKU 预设（成本 / 货号），不带规格值
  if(tpl.models&&tpl.models.length&&!(d.models||[]).some(m=>m.sku||m.price>0)){
   const raw=JSON.parse(JSON.stringify(tpl.models))
   const preset=sameCat?raw:[{...raw[0],label:'默认',tiers:[]}]
   const curTxt=(d.models||[]).map(m=>m.label||m.sku||'默认').join(' / ')||'—'
   push('SKU 预设（'+preset.length+' 行）',curTxt,preset.map(m=>(sameCat?m.label:m.label+(m.sku?'('+m.sku+')':''))+' ¥'+m.cost).join(' / '),!(d.models||[]).length||((d.models||[]).length===1&&!(d.models[0].sku)&&!(d.models[0].price)),()=>{d.models=preset.map((m,i)=>({...m,globalModelId:null,price:+m.price||0,stock:+m.stock||0,image:null}))})
  }
  // 物流：优先引用物流模板；旧模板自带字段时兼容直接套用
  if(tpl.logisticsTplId){const lt=tplRefLogi(tpl);if(!lt)skipped.push({label:'物流模板引用',reason:'引用的物流模板不存在或已删除'});else applyLogi(lt,'物流模板')}
  else if(tpl.weight>0||tpl.dim||tpl.daysToShip>0)applyLogi(tpl,'旧物流字段')
  // 定价：引用定价模板
  if(tpl.pricingTplId){const pt=tplRefPrice(tpl);if(!pt)skipped.push({label:'定价模板引用',reason:'引用的定价模板不存在或已删除'});else applyPricing(pt)}
  // 尺码表引用
  if(tpl.sizeChartRef)applySizeChart(tpl.sizeChartRef)
 }else if(tpl.type==='logistics'){
  applyLogi(tpl,'物流模板')
 }else if(tpl.type==='pricing'){
  applyPricing(tpl)
 }else if(tpl.type==='sizechart'){
  applySizeChart({type:'platform',scId:tpl.scId,sizeChartId:tpl.sizeChartId})
 }
 return {steps,skipped,changed}
}
// 兼容旧调用：返回套用结果（含 changed / skipped / steps）
function applyTemplate(tpl,d,mode='overwrite'){return tplPlan(tpl,d,mode,false)}
function templatePickModal(act,titleText){
 const list=db.templates.filter(t=>t.status==='active')
 const groups=['product','logistics','pricing'].map(ty=>{const arr=list.filter(t=>t.type===ty);if(!arr.length)return '';return `<div class="pickGroup"><b>${TPL_TYPES[ty]} <small>本地模板 · 套用后写回草稿字段</small></b>${arr.map(t=>`<button class="result" data-act="${act}" data-key="${t.id}"><span>${esc(t.name)}${t.scope?.categoryId?'':' <em class="tagTag">通用</em>'}</span><small>${esc(tplSummary(t))} · ${esc(tplScopeTxt(t))}</small></button>`).join('')}</div>`}).join('')
 const scs=act==='tplPreview'?tplSizeCharts():[]
 const scGroup=scs.length?`<div class="pickGroup"><b>尺码表模板 <small>平台同步 · 只读 · 套用写入草稿 size_chart_info（按草稿类目 / 店铺能力校验，不满足自动跳过）</small></b>${scs.map(x=>{const s=stores[x.shopIdx];return `<button class="result" data-act="${act}" data-key="sc:${x.id}"><span>${esc(x.name)}${x.isDefault?' <em class="tagTag">类目默认</em>':''}</span><small>size_chart_id ${x.sizeChartId} · ${esc(x.categoryName)} · ${esc(s.code)} ${esc(s.name)}</small></button>`}).join('')}</div>`:''
 return modal(titleText||'套用模板',list.length?`<p><small>先看差异预览，再选「仅补空白」或「覆盖已填」。模板只写入本机草稿，不回写已发布商品。</small></p>${groups}${scGroup}<div class="actions">${btn('取消','draftCancel')}</div>`:'<p class="muted">暂无可用模板，可在「商品管理 → 模板管理」新建，或在编辑商品时「存为模板」。</p><div class="actions">'+btn('关闭','draftCancel')+'</div>',true)
}
// 编辑页套用前的差异预览（dry-run，不修改草稿）
function tplPreviewModal(tplId){
 const tpl=resolveTpl(tplId);if(!tpl||!editing)return openDraftForm()
 const plan=tplPlan(tpl,editing,'overwrite',true)
 let body=''
 if(plan.blocked){body=`<p class="formErr" style="display:block">${esc(plan.blocked)}</p>`}
 else{
  body=`<p><small>草稿 <b>${esc(editing.name||editing.id)}</b>${editing.categoryName?' · '+esc(editing.categoryName):' · 未选类目'} ｜ 模板「${esc(tpl.name)}」v${tpl.version||1} · ${tplNameOf(tpl)}（${tpl.type==='sizechart'?'平台同步 · 只读':'本地'}）</small></p>`
  body+=table(['字段','当前值','模板值','覆盖模式结果'],plan.steps.map(s=>{
   if(s.rows)return [`<b>${esc(s.label)}</b>`,s.rows.map(r=>`${esc(r.sku)}：${esc(r.cur)}`).join('<br>')||'—',s.rows.map(r=>`${esc(r.sku)}：${esc(r.val)}`).join('<br>')||'—',s.rows.map(r=>TPL_RES_TXT[r.res]).join('<br>')||'—']
   return [esc(s.label),esc(s.cur),esc(s.val),TPL_RES_TXT[s.res]]
  }))
  if(plan.skipped.length)body+=`<p class="hintTxt">不套用：${plan.skipped.map(x=>esc(x.label)+'（'+esc(x.reason)+'）').join('；')}</p>`
  body+=`<p class="hintTxt">「仅补空白」只写入当前为空 / 为 0 / 未填的字段；「覆盖已填」会改掉草稿里已有的值。套用只改本机草稿，保存后仍按原接口（add_global_item / update_global_item / product.update_item / update_price）提交。</p>`
 }
 const foot=plan.blocked?`<div class="actions">${btn('关闭','draftCancel')}${btn('返回编辑','tplBack')}</div>`:`<div class="actions">${btn('取消','tplBack')}${btn('仅补空白','tplApplyFill',tpl.id)}${btn('覆盖已填','tplApply',tpl.id,'primary')}</div>`
 return modal('套用模板 · 差异预览',body+foot,true)
}
function tierColorTier(t){return /颜色|色/.test(t.name||'')}
function tierHTML(d){
 const tiers=d.tier||[]
 const enable=tiers.length
  ?`<div class="tierHead"><span class="fLbl">商品规格 <span class="fCnt">tier_variation · ${tiers.length}/2 个维度 · 每维度最多 20 个值 · SKU 组合 ≤60</span></span><div class="fRowBtns">${btn('按规格重新生成 SKU','draftGenModels')}${tiers.length<2?btn('＋ 再添加一个规格','draftTierAdd'):''}${btn('删除全部规格','draftTierClear')}</div></div>
   ${tiers.map((t,i)=>`<div class="tierCard">
     <div class="tierTop"><span class="tierTag">规格 ${i+1}</span><input class="tdName" value="${esc(t.name)}" placeholder="规格名称，如 颜色 / 尺码"><button type="button" class="tierDel" data-act="draftTierDel" data-key="${i}">删除</button></div>
     <div class="tierVals">
      ${(t.options||[]).map((o,j)=>`<span class="valChip">${tierColorTier(t)?`<input type="color" class="valColor" data-ti="${i}" data-opt="${esc(o)}" value="${esc((t.colors||{})[o]||'#d9dce8')}" aria-label="${esc(o)} 颜色">`:''}<span class="vTxt">${esc(o)}</span>${j>0?`<button type="button" data-act="draftTierOptMove" data-key="${i}:${j}:-1" aria-label="前移">${icon('ChevronsLeft',11)}</button>`:''}${j<t.options.length-1?`<button type="button" class="flip" data-act="draftTierOptMove" data-key="${i}:${j}:1" aria-label="后移">${icon('ChevronsLeft',11)}</button>`:''}<button type="button" data-act="draftTierOptDel" data-key="${i}:${j}" aria-label="删除规格值">${icon('X',11)}</button></span>`).join('')}
      <input class="tierOptInput" data-ti="${i}" placeholder="输入规格值，回车添加（可逗号分隔多个）">
      <button type="button" class="valAdd" data-act="draftTierOptAdd" data-key="${i}">${icon('Plus',13)} 添加</button>
     </div>
     ${tierColorTier(t)?'<div class="tierHint">检测到颜色规格：可为每个规格值设置色块，SKU 行会展示对应色点（对应 tier_variation 的图片 / 色块示意）。</div>':''}
   </div>`).join('')}`
  :`<button type="button" class="tierEnable" data-act="draftTierAdd">${icon('Plus',16)} 开启商品规格</button>
   <p class="hintTxt">不开启则按单规格售卖，只需填写全球商品价格与商品数量；开启后按规格组合自动生成 SKU 行（最多 2 个维度、每维度 20 个值、组合 ≤60）。</p>`
 return `<div class="fld tierBlock">${enable}</div>`
}
function modelsHTML(d){
 const ms=d.models||[]
 const hasTier=ms.some(m=>m.tiers&&m.tiers.length)
 const sumStock=ms.reduce((a,m)=>a+(+m.stock||0),0)
 const dotOf=label=>{for(const t of d.tier||[]){if(t.colors&&t.colors[label])return `<i class="tDot" style="background:${t.colors[label]}"></i>`}return ''}
 const syncSites=d.type==='global'?locImpactShops(d,'CNZ'):[]
 const rows=ms.map((m,i)=>`<tr data-mi="${i}">
   ${hasTier?`<td>${(m.tiers||[]).map(t=>`<span class="tierChip">${dotOf(t)}${esc(t)}</span>`).join('')||'<span class="muted">默认</span>'}</td>`:''}
   <td class="mImgCell"><button type="button" class="mImgBtn${m.image?' has':''}" data-act="draftModelImg" data-key="${i}" title="${m.image?'SKU 规格图：'+esc((assetById(m.image)||{}).name||m.image)+'（点击更换）':'设置 SKU 规格图'}">${m.image?icon('Images',16):icon('Plus',14)}</button></td>
   <td><input class="mSku" maxlength="100" value="${esc(m.sku)}" placeholder="如 BK-EAR-BLK"></td>
   <td><div class="curIn"><span>¥</span><input class="mCost" type="number" min="0" step="0.01" value="${m.cost||''}" placeholder="采购成本"></div></td>
   <td><div class="curIn"><span>¥</span><input class="mPrice" type="number" min="0.01" step="0.01" value="${m.price||''}"></div></td>
   <td class="mLocCell">${d.type==='global'?(()=>{const l=globalLocs(m);return `<label class="mLocRow"><small>${isLaunched(d)?'中国跨境仓 CNZ':'初始库存 · 中国跨境仓 CNZ'}</small><input class="mStock mLocStock" data-loc="CNZ" type="number" min="0" step="1" value="${l.CNZ??0}"></label>`})():`<input class="mStock" type="number" min="0" step="1" value="${m.stock}">`}</td>
   <td>${ms.length>1?`<button type="button" class="tierDel icon" data-act="draftModelDel" data-key="${i}" aria-label="删除该 SKU 行">${icon('X',14)}</button>`:''}</td>
  </tr>`).join('')
 const bulk=hasTier?`<div class="bulkBar"><span>批量填充</span><label>售价 ¥<input id="bulkPrice" type="number" min="0.01" step="0.01" placeholder="留空不改"></label><label>${d.type==='global'?'中国跨境仓 CNZ 库存':'库存'}<input id="bulkStock" type="number" min="0" step="1" placeholder="留空不改"></label><button type="button" class="bulkBtn" data-act="draftBulkApply">应用到全部 SKU</button></div>`:''
 return `<div class="fld">
   <div class="fRow"><span class="fLbl">${hasTier?'各规格价格、库存与 SKU 编码':'全球商品价格与商品数量'} <span class="fCnt">${d.type==='standard'?'普通商品直接按站点币种定价，此处为 CNY 参考价':'全球价 CNY；发布后按站点汇率换算为店铺币种'}</span></span>${hasTier?btn('＋ 手工添加 SKU 行','draftModelAdd'):''}</div>
   ${syncSites.length>1?`<div class="apiBanner warnBanner"><b>⚠ 共享库存提醒 · 改 CNZ 会同步 ${syncSites.length} 个已发布站点</b><span>此处填写的「中国跨境仓 CNZ」是同一个全球商品的共享库存，保存后以下站点会一起变成新值，不是只改某一个国家：${syncSites.map(esc).join('、')}${d.targets?.filter(t=>t.status==='成功'&&t.itemId).map(t=>stores[t.shopIdx]).some(s=>shopLocIds(s).includes('TH000001Z'))?'；泰国本地仓 TH000001Z 不在此处改，只影响绑定它的店铺':''}。</span></div>`:''}
   ${bulk}
   <div class="skuWrap"><table class="skuTable"><thead><tr>${hasTier?'<th>规格组合</th>':''}<th>规格图</th><th>SKU 编码 <em>*</em></th><th>采购成本 (CNY)<br><small>定价模板用</small></th><th>${hasTier?'全球售价 (CNY)':'全球商品价格 (CNY)'} <em>*</em></th><th>${hasTier?'库存':'商品数量'} <em>*</em></th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
   <div class="skuSum">共 <b>${ms.length}</b> 个 SKU · 总库存 <b>${sumStock}</b>${d.type==='global'?'（CNZ 中国跨境仓；3PF 本地仓等其他仓库库存在「在线商品 → 全球商品 → 改多仓库存」按仓库维护）':''}${hasTier?' · 价格留空将沿用首行价格':''}</div>
   ${!hasTier?`<div class="priceNote"><b>店铺商品价格是根据商品价格换算设置自动计算</b><p>您可以在「商品价格换算设置」中修改价格因子；「商品信息同步设置」中，若店铺价格设置为自动同步，店铺商品价格将在更新全球商品价格时自动计算。</p><p><b>跨境物流成本（藏价）</b>：按站点运费规则从商品价格中预先扣除的物流成本。</p></div>`:''}
  </div>`
}
// 草稿表单左侧 5 步的完成状态（模板表单 / 模板模式全部视为通过）
function draftStepFlags(d){
 if(!d||d._tpl)return {secBasic:true,secAttr:true,secSale:true,secShip:true,secOther:true}
 const attrs=categoryAttrs[d.categoryId]||[],req=attrs.filter(a=>a.required&&!(a.dep&&!(d.attributes||{})[a.dep.id]&&false))
 const attrOk=req.every(a=>String((d.attributes||{})[a.id]||'').trim()!=='')
 const saleOk=(d.models||[]).length>0&&(d.models||[]).every(m=>String(m.sku||'').trim()&&(+m.price||0)>0)&&(d.type!=='global'||!!d.brand)
 return {secBasic:!!(d.categoryId&&String(d.name||'').trim()&&String(d.description||'').trim()&&(d.images||[]).length),secAttr:d.categoryId?attrOk:false,secSale:saleOk,secShip:(+d.weight||0)>0&&(+d.daysToShip>=1&&+d.daysToShip<=10),secOther:true}
}
function openDraftForm(errors){
 const d=editing
 if(d&&d._tpl)return renderTplForm(errors)
 const brandOpts=[''].concat(brands.map(b=>b.name))
 const attrs=attrVisible(categoryAttrs[d.categoryId]||[],d.attributes)
 const pf=preflight(d),pfBad=pf.filter(x=>!x.ok&&!x.warn),pfWarn=pf.filter(x=>!x.ok&&x.warn),pfOk=pf.filter(x=>x.ok)
 const hasPublished=(d.targets||[]).some(t=>t.status==='成功'&&t.itemId)
 const imgs=d.images||[],vd=vidInfo(d.video)
 const typeLabel=d.type==='global'?'全球商品草稿 · '+d.merchantId:'普通商品草稿 · shop '+stores[d.shopIdx].shopId
 const cnt=(k,v,max)=>`<span class="fCnt"><b data-cnt="${k}">${(v||'').length}</b>/${max}</span>`
 const steps=[['secBasic','基本信息','图片 · 视频 · 类目 · 描述'],['secAttr','商品属性','按类目展示的必填 / 选填属性'],['secSale','销售资料','规格 · 价格 · 库存'],['secShip','运费','重量 · 包裹尺寸 · 发货时间'],['secOther','其他','商品保存状况 · 全球商品货号']]
 const html=`<div class="dfHead">
   <div class="dfTitle"><h3>${d.type==='global'?'编辑全球商品（MTSKU）':'编辑普通商品（MPSKU）'}</h3><span class="dfId">${d.id}</span><small>${typeLabel}${d.globalItemId?' · global_item_id '+d.globalItemId:''}${d.owner?' · '+esc(d.owner):''}</small></div>
   <button class="dfClose" data-action="close" aria-label="关闭">${icon('X',18)}</button>
  </div>
  <div class="dfBody">
   <nav class="dfSteps">${(()=>{const fl=draftStepFlags(d);return steps.map((s,i)=>`<button type="button" class="dfStep ${i===0?'on':''} ${fl[s[0]]?'stepOk':'stepBad'}" data-act="formStep" data-key="${s[0]}"><i>${i+1}</i><div><b>${s[1]}</b><small>${s[2]}</small></div><em class="stepMark" title="${fl[s[0]]?'该步骤已完善':'该步骤有必填项未完成'}">${fl[s[0]]?'✓':'!'}</em></button>`).join('')})()}
    <div class="dfStepNav">${btn('上一步','formStepPrev')}${btn('下一步','formStepNext','','primary')}</div>
    <div class="dfStepNote">${icon('Sparkles',15)}<span>字段权限：类目 / 属性 / 品牌 / 规格为 MTSKU 全球级；标题 / 描述 / 价格 / 库存可同步到店铺；物流为 MPSKU 店铺级。</span></div>
   </nav>
   <div class="dfMain">
    ${errors&&errors.length?`<div class="formErr"><b>预检未通过，还有 ${errors.length} 项需要修正（点击直接跳到对应步骤）：</b><ul>${errors.map(e=>`<li>${e}</li>`).join('')}</ul></div>`:''}
    ${d.type==='global'
      ?`<div class="apiBanner"><b>${hasPublished?'global_product.update_global_item / update_price / update_stock':'global_product.add_global_item（首次发布时创建）'}</b><span>${hasPublished?'保存即修改 merchant 级全球商品（MTSKU），再按下方同步开关调用 update_global_item / update_price，并以 set_sync_field 记录同步字段。此处库存只维护 CNZ 中国跨境仓初始值（保存时以 global_product.update_stock 的 seller_stock 同步）；3PF 本地仓等多仓库存在「在线商品 → 全球商品 → 改多仓库存」按 location_id 维护。':'尚未发布：当前只保存本机草稿与 CNZ 初始库存，首次发布时才调用 add_global_item 生成 global_item_id；发布上线后的改价 / 改库存 / 改资料统一在「在线商品 → 全球商品」进行。'}</span></div>`
      :`<div class="apiBanner"><b>product.add_item / update_item（shop 级）</b><span>普通商品草稿发布到 shop ${stores[d.shopIdx]?.shopId}（${stores[d.shopIdx]?.code} · ${siteCurrency[stores[d.shopIdx]?.code]}）；已发布后的单店修改在「在线商品 → 店铺商品 → 编辑」中调用 product.update_item / update_price / update_stock。</span></div>`}
    <section class="dfSec" id="secBasic">
     <div class="dfSecHead"><span class="dfNo">1</span><div><h4>基本信息</h4><small>${d.type==='global'?'global_product 字段：标题 / 描述 / 图片 / 视频为 MTSKU·MPSKU 共同字段（可同步已发布站点，单店可覆盖）；类目 category_id 仅 MTSKU 生效、不回写 MPSKU':'商品展示给买家的核心信息，对应官方 product.add_item 基础字段'}</small></div></div>
     <div class="fld"><span class="fLbl">商品图片 <em>*</em><span class="fCnt"><b>${imgs.length}</b>/9</span></span>
      <div class="mediaGrid">
       ${imgs.map((x,i)=>{const a=imgInfo(x);return `<div class="mediaTile ${i===0?'main':''}"><span class="mThumb">${a.src?`<img src="${a.src}" alt="">`:icon('Images',24)}</span><span class="mName" title="${esc(a.name||'')}">${esc(a.name||'图片')}</span><span class="mOps">${i===0?'<b class="mMain">主图</b>':`<button type="button" class="mini" data-act="mediaMain" data-key="${i}">设为主图</button>`}<button type="button" class="mDel" data-act="mediaRemove" data-key="${i}" aria-label="移除图片">${icon('X',12)}</button></span></div>`}).join('')}
       <button type="button" class="mediaAdd" data-act="mediaOpen" data-key="image" ${imgs.length>=9?'disabled':''}>${icon('Plus',22)}<small>添加图片<br>${imgs.length}/9</small></button>
      </div>
      <small class="hintTxt">最多 9 张，首张为主图；可从本地上传，或从素材库 / 作品库选择（对应 media.upload_image 返回的 image_id）。</small>
     </div>
     <div class="fld"><span class="fLbl">商品视频 <span class="fCnt">选填 · 最多 1 个</span></span>
      <div class="mediaGrid">
       ${vd?`<div class="mediaTile video main"><span class="mThumb">${icon('Clapperboard',24)}</span><span class="mName" title="${esc(vd.name)}">${esc(vd.name)}</span><span class="mMeta">${vd.lib||''}${vd.dur?' · '+vd.dur+'s':''}${vd.size?' · '+vd.size:''}</span><button type="button" class="mDel" data-act="videoRemove" aria-label="移除视频">${icon('X',12)}</button></div>`:`<button type="button" class="mediaAdd vid" data-act="mediaOpen" data-key="video">${icon('Clapperboard',22)}<small>添加视频</small></button>`}
      </div>
      <small class="hintTxt">MP4 · 10–60 秒 · ≤30MB；上传处理期间可继续填写其他字段（对应 media.upload_video）。</small>
     </div>
     <div class="fGrid">
      <div class="fld"><span class="fLbl">商品名称 <em>*</em>${cnt('dName',d.name,120)}</span><input id="dName" maxlength="120" data-count="dName" value="${esc(d.name)}" placeholder="中文或英文，发布后可由平台翻译为站点语言"></div>
      <div class="fld catFld"><span class="fLbl">类别 <em>*</em><span class="fCnt">category_id</span></span>${catPickerHTML(d.categoryId)}</div>
      <div class="fld fFull"><span class="fLbl">商品描述 <em>*</em>${cnt('dDesc',d.description,3000)}</span><textarea id="dDesc" maxlength="3000" data-count="dDesc" rows="5" placeholder="商品卖点、规格参数、包装清单、售后说明">${esc(d.description)}</textarea></div>
     </div>
    </section>
    <section class="dfSec" id="secAttr">
     <div class="dfSecHead"><span class="dfNo">2</span><div><h4>商品属性</h4><small>属性随叶子类目不同而不同（get_attributes）${d.type==='global'?'，仅 MTSKU 全球商品保存、不回写 MPSKU':''}：下拉 / 多选 / 色块 / 数字+单位 / 日期 / 开关 / 文本；带 * 为必填，选填项有助于提高曝光</small></div></div>
     ${(()=>{const filled=attrs.filter(a=>String((d.attributes||{})[a.id]||'').trim()).length,tot=attrs.length;return `<div class="attrProg"><div class="attrProgTop"><span>完成：<b>${filled}</b> / ${tot}</span><small>${d.categoryId?esc(catPath(d.categoryId)):'尚未选择类目'} · 填写更多且准确的属性以提高产品的曝光率</small></div><div class="attrBar"><i style="width:${tot?Math.round(filled/tot*100):0}%"></i></div></div>`})()}
     <div class="fld">${attrsHTML(d,attrs,attrOpen)}</div>
    </section>
    <section class="dfSec" id="secSale">
     <div class="dfSecHead"><span class="dfNo">3</span><div><h4>销售资料</h4><small>品牌、规格与价格——决定买家如何选择这款商品</small></div></div>
     <div class="tplBar"><span>${icon('Layers',14)}模板</span>${btn('套用模板','tplPick')}${btn('存为模板','tplSave')}<small>商品模板（信息 / 属性 / 规格）· 物流模板（重量 / 尺寸 / 发货天数）· 定价模板（按成本算全球价）；套用前先看差异预览，可选仅补空白或覆盖已填</small></div>
     <div class="fGrid">
      <div class="fld"><span class="fLbl">品牌${d.type==='global'?' <em>*</em>':''}<span class="fCnt">${d.type==='global'?'仅 MTSKU · brand_id':'brand_id'}</span></span><select id="dBrand">${brandOpts.map(b=>{const bd=brands.find(x=>x.name===b);return `<option value="${esc(b)}" ${d.brand===b?'selected':''}>${esc(b||'未选择')}${bd?'（brand_id '+bd.id+'）':''}</option>`}).join('')}</select></div>
      ${sizeChartFieldHTML(d)}
     </div>
     ${d.type==='global'?tierHTML(d):''}
     ${modelsHTML(d)}
    </section>
    <section class="dfSec" id="secShip">
     <div class="dfSecHead"><span class="dfNo">4</span><div><h4>运费</h4><small>${d.type==='global'?'重量 weight / 包裹尺寸 dimension 仅 MTSKU 生效、不回写 MPSKU；发货天数 days_to_ship 为共同字段，可同步到已发布站点':'重量与包裹尺寸用于计算跨境物流运费（对应 weight / dimension）；发货天数 days_to_ship'}</small></div></div>
     <div class="fGrid f3">
      <div class="fld"><span class="fLbl">重量 <em>*</em></span><div class="unitIn"><input id="dWeight" type="number" min="0.01" step="0.01" value="${d.weight||''}" placeholder="如 0.35"><span>kg</span></div></div>
      <div class="fld"><span class="fLbl">发货时间 <em>*</em><span class="fCnt">days_to_ship</span></span><div class="shipDays"><span>我需要</span><input id="dDays" type="number" min="1" max="10" step="1" value="${d.daysToShip||''}"><span>出货天数（您可以填写 1–10）</span></div></div>
     </div>
     <div class="fld" style="margin-top:16px"><span class="fLbl">包裹尺寸大小 <span class="fCnt">宽 × 长 × 高（整数，cm）· 选填</span></span>
      <div class="dimRow">
       <div class="unitIn"><input id="dW" type="number" min="0" step="1" value="${d.dim?.w||''}" placeholder="宽 (整数)"><span>cm</span></div><b>×</b>
       <div class="unitIn"><input id="dL" type="number" min="0" step="1" value="${d.dim?.l||''}" placeholder="长 (整数)"><span>cm</span></div><b>×</b>
       <div class="unitIn"><input id="dH" type="number" min="0" step="1" value="${d.dim?.h||''}" placeholder="高 (整数)"><span>cm</span></div>
      </div>
     </div>
     <p class="hintTxt">物流渠道、是否开启货到付款为店铺级（MPSKU）参数，发布后在「在线商品 → 店铺商品」中设置。</p>
    </section>
    <section class="dfSec" id="secOther">
     <div class="dfSecHead"><span class="dfNo">5</span><div><h4>其他</h4><small>${d.type==='global'?'仅 MTSKU：condition（商品成色）/ warranty / origin / 全球商品货号，不回写 MPSKU':'商品保存状况与全球商品货号'}</small></div></div>
     <div class="fGrid">
      <div class="fld"><span class="fLbl">商品保存状况</span><select id="dCond">${[['NEW','全新'],['USED','二手']].map(([v,l])=>`<option value="${v}" ${d.condition===v?'selected':''}>${l}</option>`).join('')}</select></div>
      <div class="fld"><span class="fLbl">保修期</span><div class="unitIn"><input id="dWarranty" type="number" min="0" step="1" value="${d.warranty??''}" placeholder="如 12"><span>个月</span></div></div>
      <div class="fld"><span class="fLbl">产地</span><input id="dOrigin" value="${esc(d.origin||'')}" placeholder="如 中国"></div>
      <div class="fld"><span class="fLbl">全球商品货号 <span class="fCnt">选填 · 内部可见</span></span><input id="dRemark" value="${esc(d.remark||'')}" placeholder="如 HX-EAR-001"></div>
     </div>
    </section>
    ${(()=>{const ids=[...new Set(d.type==='standard'?[d.shopIdx]:[...(d.targets||[]).map(t=>t.shopIdx),...(d.type==='global'?eligibleTargets(d).filter(o=>o.assigned&&!o.disabled).map(o=>o.s.i):[])])];const sl=ids.map(i=>stores[i]).filter(Boolean);if(!sl.length)return '';const lc=d.locale||{};return `<section class="dfSec" id="secLocale">
     <div class="dfSecHead"><span class="dfNo">6</span><div><h4>站点本地化（标题 / 描述）</h4><small>留空 = 发布后由平台自动翻译为站点语言；填写 = 该店发布成功时按 <code>product.update_item</code> 写入本店标题 / 描述（仅影响该店 MPSKU，不影响全球商品与其他站点）；描述同样 ≤3000 字符</small></div></div>
     ${sl.map(s=>{const lo=lc[s.i]||{};return `<div class="locRow"><div class="locSite">${storeLabel(s)}<small>${s.code} · ${esc(s.lang)}</small></div><input class="locName" data-loc="${s.i}" maxlength="120" value="${esc(lo.name||'')}" placeholder="本地标题（留空 = 自动翻译）"><input class="locDesc" data-loc="${s.i}" maxlength="3000" value="${esc(lo.desc||'')}" placeholder="本地描述要点（选填，留空 = 自动翻译）"></div>`}).join('')}
    </section>`})()}
    <section class="dfSec" id="secPf">
     <div class="dfSecHead"><span class="dfNo">✓</span><div><h4>发布预检</h4><small>保存与发布前自动校验；带 ⚠ 的为提示项，不阻止保存</small></div></div>
     <div class="pfGrid">${pf.map(x=>`<div class="pfItem ${x.ok?'ok':(x.warn?'warn':'bad')}"><span class="pfIco">${x.ok?'✓':(x.warn?'⚠':'✗')}</span><div><b>${esc(x.label)}</b>${x.hint?`<small>${esc(x.hint)}</small>`:''}</div></div>`).join('')}</div>
     ${d.type==='global'&&hasPublished?(()=>{const pubs=(d.targets||[]).filter(t=>t.status==='成功'&&t.itemId),sInfo=d.syncInfo!==false,sPrice=d.syncPrice!==false;return `<div class="syncToggles">
      <label class="dfCheck"><input type="checkbox" id="dSyncInfo" ${sInfo?'checked':''}><span>同步商品信息到已发布站点（${pubs.length} 家）：标题 / 描述 / 图片 / 视频 / 发货天数 / 规格值<small>对应 global_product.update_global_item；仅 MTSKU 字段（类目 category_id / 属性 / 品牌 / 重量尺寸 / 成色 / item_sku / tier_variation）不回写 MPSKU。</small></span></label>
      <label class="dfCheck"><input type="checkbox" id="dSyncPrice" ${sPrice?'checked':''}><span>同步价格到已发布站点（按价格换算公式）<small>对应 global_product.update_price（是否覆盖各店由 set_sync_field 决定）；关闭后不覆盖各店单独改过的价格（product.update_price 单店覆盖保留）。库存为共享库存，保存时始终调用 global_product.update_stock 同步所有站点。</small></span></label>
     </div><div class="syncPrev">${pubs.map(t=>{const s=stores[t.shopIdx];if(!s)return '';const prices=d.models.map(m=>cnyToLocal(m.price,s.code));const cur=siteCurrency[s.code];const bad=shopPriceIssue(d,s);const priceTxt=sPrice?(bad?'⚠ 超价格区间，保留原价':`${fmtCur(Math.min(...prices),cur)}${prices.length>1?'–'+fmtCur(Math.max(...prices),cur):''}`):'保留原价（未开启价格同步）';return `<span class="syncSite ${bad&&sPrice?'bad':''}"><b>${s.code} · ${esc(s.name)}</b>${sInfo?'信息同步':'信息不同步'} · ${priceTxt} · 库存 ${sum(d.models.map(m=>gTotal(m)))}（按绑定仓）</span>`}).join('')}</div>`})():''}
    </section>
   </div>
  </div>
  <div class="dfFoot">
   <div class="dfPfSum">${pfBad.length?`<span class="pfChip bad">✗ ${pfBad.length} 项待完善</span>`:'<span class="pfChip ok">✓ 预检全部通过</span>'}${pfWarn.length?`<span class="pfChip warn">⚠ ${pfWarn.length} 项提示</span>`:''}<span class="pfChip plain">${pfOk.length}/${pf.length} 项通过</span></div>
   <div class="actions">${btn('取消','draftCancel')}${(()=>{
     const saveBtn=btn('保存草稿','draftSave',d.id),pubBtn=(label,key)=>btn(label,'draftSave',d.id,'primary').replace('<button',`<button data-pub="${key}"`)
     if(d.type!=='global')return saveBtn+pubBtn('保存并去发布','1')
     return d.globalItemId
      ?saveBtn+pubBtn('保存并去发布','1')
      :saveBtn+btn('创建全球商品','draftSave',d.id).replace('<button','<button data-pub="global"')+pubBtn('创建并发布到店铺','1')
   })()}</div>
  </div>`
 const prev=dialog.querySelector('.dfMain');if(prev&&dialog.classList.contains('draftFormDlg')&&!tplKeepScroll)formScrollTop=prev.scrollTop
 openFormDlg(html)
 const m=dialog.querySelector('.dfMain');if(m)m.scrollTop=formScrollTop
 tplKeepScroll=false
 if(d&&d._jump){const j=d._jump;delete d._jump;const jsec=document.getElementById(j);if(jsec){dialog.querySelectorAll('.dfStep').forEach(b=>b.classList.toggle('on',b.dataset.key===j));jsec.scrollIntoView({block:'start'})}}
}
function readDraftForm(){
 if(!dialog.querySelector('#dName'))return
 editing.name=$('#dName').value.trim()
 editing.categoryId=+$('#dCat').value||null
 editing.categoryName=catPath(editing.categoryId)
 editing.brand=$('#dBrand').value==='未选择'?'':$('#dBrand').value
 {const scSel=$('#dSizeChart');if(scSel){const v=scSel.value;if(v.startsWith('tpl:')){const t=db.sizeCharts.find(x=>x.id===v.slice(4));editing.sizeChart=t?{type:'template',templateId:t.id,sizeChartId:t.sizeChartId,name:t.name}:null}else if(v.startsWith('img:')){editing.sizeChart={type:'image',imageId:v.slice(4)}}else editing.sizeChart=null}}
 editing.description=$('#dDesc').value.trim()
 editing.attributes={}
 dialog.querySelectorAll('.attrInput').forEach(el=>{
  const id=+el.dataset.attrId
  if(el.type==='checkbox'){if(el.checked)editing.attributes[id]='是';return}
  if(el.type==='radio'){if(el.checked)editing.attributes[id]=el.value;return}
  const v=(el.value||'').trim()
  if(el.dataset.allowOther&&v==='其他'){const ot=dialog.querySelector('.attrOther[data-other-for="'+id+'"]'),t=ot?ot.value.trim():'';if(t)editing.attributes[id]='其他：'+t;return}
  if(v)editing.attributes[id]=v
 })
 if(dialog.querySelector('.dfMain')){
  editing.tier=[...dialog.querySelectorAll('.tierCard')].map(card=>{
   const nm=card.querySelector('.tdName'),inp=card.querySelector('.tierOptInput')
   const options=[...card.querySelectorAll('.valChip .vTxt')].map(x=>x.textContent.trim())
   const colors={};card.querySelectorAll('.valColor').forEach(el=>{colors[el.dataset.opt]=el.value})
   ;(inp&&inp.value||'').split(/[,，、]/).map(s=>s.trim()).filter(s=>s&&!options.includes(s)).forEach(s=>options.push(s))
   const out={name:(nm?nm.value:'').trim(),options}
   if(Object.keys(colors).length)out.colors=Object.fromEntries(Object.entries(colors).filter(([k])=>options.includes(k)))
   return out
  })
 }
 if($('#dWeight'))editing.weight=+$('#dWeight').value||0
 if($('#dDays'))editing.daysToShip=+$('#dDays').value||0
 if($('#dCond'))editing.condition=$('#dCond').value
 if($('#dWarranty'))editing.warranty=+$('#dWarranty').value||0
 if($('#dOrigin'))editing.origin=$('#dOrigin').value.trim()
 if($('#dRemark'))editing.remark=$('#dRemark').value.trim()
 if($('#dW'))editing.dim={l:+$('#dL').value||0,w:+$('#dW').value||0,h:+$('#dH').value||0}
 editing.models=[...dialog.querySelectorAll('tr[data-mi]')].map((tr,i)=>{
  const old=(editing.models||[])[i]||{},lab=tr.querySelector('.mLabel')
  const label=lab?lab.value.trim():(old.tiers&&old.tiers.length?old.tiers.join(' / '):old.label||'默认')
  const costEl=tr.querySelector('.mCost'),cost=costEl?(+costEl.value||0):(+old.cost||0)
  const locEls=[...tr.querySelectorAll('.mLocStock')]
  if(locEls.length){const loc={...(old.loc||{})};if(!Object.keys(loc).length&&+old.stock)loc.CNZ=+old.stock;locEls.forEach(el=>loc[el.dataset.loc]=+el.value||0);return {...old,label,cost,sku:tr.querySelector('.mSku').value.trim(),price:+tr.querySelector('.mPrice').value||0,stock:sumVals(loc),loc}}
  return {...old,label,cost,sku:tr.querySelector('.mSku').value.trim(),price:+tr.querySelector('.mPrice').value||0,stock:+tr.querySelector('.mStock').value||0}
 })
 {const locEls=[...dialog.querySelectorAll('.locName,.locDesc')];if(locEls.length){const loc={};locEls.forEach(el=>{const k=el.dataset.loc;loc[k]=loc[k]||{name:'',desc:''};if(el.classList.contains('locName'))loc[k].name=el.value.trim();else loc[k].desc=el.value.trim()});Object.keys(loc).forEach(k=>{if(!loc[k].name&&!loc[k].desc)delete loc[k]});if(Object.keys(loc).length)editing.locale=loc;else delete editing.locale}}
}
let mediaPick=null
function openMediaPicker(){
 const {target,tab}=mediaPick
 const tabs=['本地上传','素材库','作品库']
 const assets=mediaAssets.filter(a=>a.type===target&&a.lib===tab)
 let body=''
 if(tab==='本地上传'){
  body=target==='image'
   ?`<label class="uploadBox"><input type="file" id="fileInput" accept="image/*" multiple hidden><span>${icon('Plus',22)}</span><b>选择本地图片（可多选）</b><small>JPG / PNG / WEBP；自动压缩为缩略图写入草稿（演示保存到本机浏览器）</small></label>`
   :`<label class="uploadBox"><input type="file" id="fileInput" accept="video/mp4" hidden><span>${icon('Clapperboard',22)}</span><b>选择本地 MP4 视频</b><small>要求 10–60 秒、≤30MB；演示记录视频元信息（文件名 / 时长 / 大小）</small></label>`
 }else if(assets.length){
  body=`<div class="mediaPickGrid">${assets.map(a=>`<button class="mediaAsset" data-act="mediaChoose" data-key="${a.id}"><span class="mThumb">${icon(a.type==='video'?'Clapperboard':'Images',22)}</span><small>${esc(a.name)}</small><em>${a.lib}${a.dur?' · '+a.dur+'s':''}${a.size?' · '+a.size:''}</em></button>`).join('')}</div>`
 }else body=`<p class="muted">${tab}暂无${target==='video'?'视频':'图片'}素材。</p>`
 modal((target==='video'?'添加视频':'添加图片')+' · 选择来源',
  `<div class="filters">${tabs.map(t=>`<button data-act="mediaTab" data-key="${t}" class="${tab===t?'active':''}">${t}</button>`).join('')}</div>${body}
   <div class="actions">${btn('返回表单','mediaBack')}</div>`,true)
}
// 店铺商品（MPSKU）字段：全球商品同步逻辑按官方字段权限区分
const siDesc=si=>si.description??''
const siDays=si=>si.daysToShip??2
const siLogi=si=>Array.isArray(si.logistics)?si.logistics:['SLS 标准渠道']
const siCod=si=>!!si.cod
const LOGI_OPTS=['SLS 标准渠道','SLS 经济渠道','卖家自运（3PF）']
// 编辑全球商品时的同步（global_product.update_global_item / update_price / update_stock + set_sync_field）
// info：标题/描述/图片/视频/发货天数/规格值（MTSKU·MPSKU 共同字段，由同步开关决定）
// price：按价格换算公式覆盖各站点（同步开关关闭时不覆盖）；stock：共享库存，始终同步
// 仅 MTSKU 的字段（category/attribute/brand/weight/dimension/condition/item_sku/tier_variation）不回写 MPSKU
// MTSKU global_model ↔ MPSKU model 映射：优先按 globalModelId，旧数据按顺序兜底
function globalModelOf(d,si,m){const gms=d?.models||[];return gms.find(x=>x.globalModelId&&m.globalModelId&&x.globalModelId===m.globalModelId)||null}
// —— 多仓库存（location_id）：一个全球商品 MTSKU 按仓库维护库存；不同店铺绑定的仓库不同，看到/可售的库存是各自绑定仓的合计 ——
const sumVals=o=>Object.values(o||{}).reduce((a,b)=>a+(+b||0),0)
function whName(id){const w=(typeof warehouses!=='undefined'?warehouses:[]).find(x=>x.location_id===id);return w?w.name+' '+w.location_id:id}
function whShort(id){const w=(typeof warehouses!=='undefined'?warehouses:[]).find(x=>x.location_id===id);return w?w.name:id}
function allLocIds(){return (typeof warehouses!=='undefined'?warehouses:[]).map(w=>w.location_id)}
// 额度（模拟官方接口返回值）：merchant 级 get_global_item_limit；店铺级 product.get_item_limit；活动预留库存
function merchantLimit(m){return (typeof merchantLimits!=='undefined'&&merchantLimits[m])||{globalItemLimit:1000,stockLimit:10000}}
// 该 merchant 下所有已升级店铺绑定的仓库并集（草稿表单 / 改多仓库存只显示这些仓）
function merchantLocIds(m){const ids=[];stores.filter(s=>s.merchantId===m&&s.mode==='global').forEach(s=>shopLocIds(s).forEach(id=>{if(!ids.includes(id))ids.push(id)}));return ids.length?ids:['CNZ']}
function draftLocIds(d){return d.type==='global'?merchantLocIds(d.merchantId):[]}
// 全球商品某个 SKU 的库存：{location_id: stock}；无 loc 的旧数据按 CNZ 兜底
function globalLocs(m){const l={...(m.loc||{})};if(!Object.keys(l).length)l.CNZ=+m.stock||0;return l}
function gTotal(m){return sumVals(globalLocs(m))}
// 店铺绑定的仓库：PFF/纯仓 3PF 绑定本地仓；普通跨境店只有 CNZ
function shopLocIds(s){return (s.locations&&s.locations.length)?s.locations:['CNZ']}
// 某店铺里这个 SKU 的库存分布（只取该店绑定仓）
function shopVisibleLocs(s,m){const gl=globalLocs(m),l={};shopLocIds(s).forEach(id=>l[id]=+(gl[id]??0));return l}
function locTxt(l){return Object.entries(l).map(([k,v])=>`${whShort(k)} ${v}`).join(' + ')}
// 改某个仓会同步到的已发布站点（共享库存提示用）：同一全球商品按绑定仓取库存，改 CNZ 会联动所有拿 CNZ 的站点
function locImpactShops(d,loc){
 return ((d&&d.targets)||[]).filter(t=>t.status==='成功'&&t.itemId&&shopLocIds(stores[t.shopIdx]).includes(loc)).map(t=>{const s=stores[t.shopIdx];return s.code+' '+s.name})
}
function siLocsTxt(s,m){const l=(m.locStocks&&Object.keys(m.locStocks).length)?m.locStocks:null;return l?locTxt(l):String(m.stock)}
function syncGlobalToShops(d,opts={}){
 const syncInfo=opts.info!==false,syncPrice=opts.price!==false
 let infoN=0,priceN=0,stockN=0;const skippedPrice=[]
 ;(d.targets||[]).filter(t=>t.status==='成功'&&t.itemId).forEach(t=>{
  const s=stores[t.shopIdx],si=getShopItem(t.shopIdx,t.itemId),code=s.code
  if(!si)return
  if(syncInfo){
   si.name=d.name;si.description=d.description||'';si.categoryName=d.categoryName;si.images=[...d.images]
   si.daysToShip=d.daysToShip;si.video=d.video&&typeof d.video==='object'?d.video.id:(d.video||null)
   si.tier=(d.tier||[]).map(x=>x.name||x)
  }
  const issue=shopPriceIssue(d,s),oldModels=si.models||[],hasMap=oldModels.some(m=>m.globalModelId)
  // 以全球规格（tier_variation / global_model）为准重建店铺 model：新增 → add_model，删除 → delete_model，其余 update_model
  si.models=(d.models||[]).map((g,gi)=>{
   const prev=oldModels.find(m=>m.globalModelId&&m.globalModelId===g.globalModelId)||(!hasMap?oldModels[gi]:null)
   let out
   if(prev)out={...prev}
   else{out={modelId:++db.seq.model,price:cnyToLocal(g.price||0,code),stock:0}}
   out.globalModelId=g.globalModelId||null;out.label=g.label||out.label||'默认'
   // 多仓库存：全球商品按 location 维护，每个站点店铺只拿到它绑定仓库的那部分（MY/PH 只有 CNZ；TH PFF = CNZ + TH000001Z）
   const vis=shopVisibleLocs(s,g);out.locStocks=vis;out.stock=sumVals(vis)
   delete out.sellerStock;delete out.shopeeStock
   if(!prev)out.price=cnyToLocal(g.price||0,code)
   else if(syncPrice&&!issue)out.price=cnyToLocal(g.price??localToCny(out.price,code),code)
   return out
  })
  si.updatedAt=nowStr()
  if(syncInfo)infoN++
  if(syncPrice){if(issue)skippedPrice.push(s.name);else priceN++}
  stockN++
 })
 return {synced:infoN,priceN,skippedPrice,stockN}
}
// —— 发布任务 ——
function publishModal(draftId){
 // key 可带目标店铺（草稿ID:店铺索引）：从「店铺视图」某一行点发布时，只默认勾选该店铺，仍可在表里追加其他站点
 const [id,onlyShop]=String(draftId).split(':')
 const d=getDraft(id);if(!d)return
 const onlyS=onlyShop!=null?stores[+onlyShop]:null
 const errs=draftErrors(d)
 if(errs.length)return modal('发布预检未通过 · '+(d.name||d.id),`<h4 class="formSec">发布预检</h4><ul class="pfList">${preflight(d).filter(x=>!x.ok).map(x=>`<li class="${x.warn?'warn':'bad'}">${x.warn?'⚠':'✗'} ${esc(x.label)}${x.hint?` <small>${esc(x.hint)}</small>`:''}</li>`).join('')}</ul><div class="actions">${btn('取消','draftCancel')}${btn('去完善资料','draftFix',d.id,'primary')}</div>`,true)
 if(d.type==='standard'){
  const s=stores[d.shopIdx],ok=!db.disabled.includes(s.i),cur=siteCurrency[s.code]
  const pf=preflight(d),pfBad=pf.filter(x=>!x.ok&&!x.warn),pfWarn=pf.filter(x=>!x.ok&&x.warn)
  const reqAttrs=(categoryAttrs[d.categoryId]||[]).filter(a=>a.required),attrDone=reqAttrs.filter(a=>String((d.attributes||{})[a.id]||'').trim()).length
  const rows=d.models.map(m=>{const p=cnyToLocal(m.price,s.code),iss=p<s.priceLimit[0]||p>s.priceLimit[1];return `<tr><td>${esc(m.label||'默认')}<br><small>${esc(m.sku||'—')}</small></td><td>${fmtCur(m.price,'CNY')}</td><td><b class="${iss?'danger':''}">${fmtCur(p,cur)}${iss?' ⚠':''}</b><small>× ${s.code} 汇率</small></td><td>${fmtPriceRange(s)}</td><td>${m.stock}</td></tr>`}).join('')
  return modal('发布 · '+esc(d.name||d.id),
   `<div class="tlMeta"><span>item <b>${esc(d.id)}</b></span><span>${esc(s.name)}（${esc(s.code)} · ${esc(s.type)}${s.upgraded?' · 已升级':' · 未升级全球商品'}）</span><span>shop ${esc(s.shopId)}</span><span>${pfBad.length?`<b class="danger">${pfBad.length} 项待完善</b>`:'<b>预检通过</b>'}</span></div>
   <div class="apiBanner"><b>product.add_item（shop 级 · 单店一次）</b><span>未升级全球商品 / 本土 / SIP 店铺没有全球商品层，直接在当前店铺上架并生成一条发布任务；提交后可在「发布记录」查看结果。</span></div>
   <h4 class="formSec">待发布商品摘要 <small>资料取自当前草稿，如需修改请点「取消」后回草稿编辑</small></h4>
   <div class="roGrid">
    <div><small>商品图片</small><b>${(d.images||[]).length} 张${(d.images||[]).length?'':'（缺主图）'}</b></div>
    <div><small>类目</small><b>${esc(d.categoryName||catPath(d.categoryId)||'—')}</b></div>
    <div><small>必填属性</small><b>${attrDone} / ${reqAttrs.length}${attrDone<reqAttrs.length?'（有未填）':''}</b></div>
    <div><small>重量 / 发货天数</small><b>${d.weight??'—'} kg · ${d.daysToShip??'—'} 天</b></div>
   </div>
   <h4 class="formSec">价格换算与库存 <small>草稿按 CNY 录入，发布时按 ${esc(s.code)} 汇率换算并校验 price_limit</small></h4>
   <div class="wrap"><table class="skuTable"><thead><tr><th>规格 / SKU</th><th>草稿价（CNY）</th><th>站点售价（${cur}）</th><th>价格区间</th><th>库存</th></tr></thead><tbody>${rows}</tbody></table></div>
   <p class="hintTxt">${pfWarn.length?`另有 ${pfWarn.length} 项提示不影响发布：${pfWarn.map(x=>esc(x.label)).join('、')}。`:'预检无提示项。'}发布成功后生成 item_id，库存按 SKU 写入 seller_stock${(s.locations&&s.locations.length>1)?'（多仓店铺写入默认仓）':''}。</p>
   ${ok?`<div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="draftDoPublish" data-key="${d.id}">创建发布任务并上架到 ${esc(s.code)}</button></div><p id="pubHint" class="danger"></p>`:'<p class="danger">该店铺待授权，请先在公共/平台店铺完成模拟授权。</p><div class="actions">'+btn('关闭','draftCancel')+'</div>'}`,true)
 }
 const opts=eligibleTargets(d),published=(d.targets||[]).filter(t=>t.status==='成功'&&t.itemId)
 const gmin=Math.min(...d.models.map(m=>m.price)),gmax=Math.max(...d.models.map(m=>m.price))
 const rows=opts.map(o=>{
  const {s,disabled,reason,assigned}=o,cur=siteCurrency[s.code]
  const prices=d.models.map(m=>cnyToLocal(m.price,s.code))
  const issue=disabled?'':shopPriceIssue(d,s),off=disabled||!!issue
  return `<tr><td><input type="checkbox" name="pubShop" value="${s.i}" ${off?'disabled':''} ${assigned&&!off&&(!onlyS||s.i===onlyS.i)?'checked':''}></td>
   <td><b>${s.code}</b><small>${s.market}</small></td>
   <td>${storeLabel(s)}${kindTags(s)}<small class="muted">本地标题：${(d.locale&&d.locale[s.i]&&(d.locale[s.i].name||d.locale[s.i].desc))?'已填（发布后 product.update_item 写入）':'自动翻译'}</small></td>
   <td>${fmtCur(Math.min(...prices),cur)}${prices.length>1?' – '+fmtCur(Math.max(...prices),cur):''}<small>全球 ${fmtCur(gmin,'CNY')}${gmax>gmin?' – '+fmtCur(gmax,'CNY'):''} × 汇率</small></td>
   <td>${fmtPriceRange(s)}</td>
   <td>${d.models.map(m=>m.stock).join(' / ')}</td>
   <td>${disabled?`<span class="muted">${esc(reason)}</span>`:issue?`<span class="danger">⚠ ${esc(issue)}</span>`:assigned?'<span class="tag">已认领待发布</span>':'<span class="tag">可发布</span>'}</td></tr>`
 })
 const pickable=opts.filter(o=>!o.disabled&&!shopPriceIssue(d,o.s))
 const hasG=!!d.globalItemId,mname=stores.find(s=>s.merchantId===d.merchantId)?.merchantName||''
 const gBlock=hasG
  ?`<div class="pubStep done"><span class="psNo">✓</span><div class="psBody"><b>第 1 步 · 全球商品（MTSKU · merchant 级）已创建</b><p><code>global_item_id</code> <b>${esc(d.globalItemId)}</b> · ${published.length?`已发布 ${published.length} 个站点`:'尚未发布到任何店铺'} · 本次复用，不会重复调用 <code>add_global_item</code>。发布后再修改类目 / 属性 / 品牌 / 规格只更新全球商品，不回写已发布的店铺商品。</p></div></div>`
  :`<div class="pubStep"><span class="psNo">1</span><div class="psBody"><b>第 1 步 · 全球商品（MTSKU · merchant 级）尚未创建</b><p>提交时先调用 <code>global_product.add_global_item</code>（merchant token）写入全球商品库并返回 <code>global_item_id</code>，<b>此时还不会上架</b>；创建成功才会继续第 2 步，失败则保留草稿、不产生任何发布任务。也可以只创建全球商品、暂不上架。</p></div></div>`
 const shopBlock=`<div class="pubStep"><span class="psNo">2</span><div class="psBody"><b>第 2 步 · 目标店铺（MPSKU · shop 级，单店一次）</b><p>官方 <code>global_product.create_publish_task</code> 为 merchant 级接口，请求是<b>单个</b> <code>global_item_id</code> + <code>shop_id</code> + <code>shop_region</code>，返回 <code>publish_task_id</code> 后用 <code>get_publish_task_result</code> 轮询到各店商品 <code>item_id</code>（失败返回原因）。一次勾选多家店时由 Tengo 在前台一键发起、后端按店拆子任务——Demo 里每家店一条发布任务记录（各自一个 publish_task_id），便于逐店查看 / 查询 / 重试。每个站点限 1 家店铺；同一站点超时或待核实先「重新查询结果」，确认失败才「重新发布」，均复用 ${hasG?esc(d.globalItemId):'global_item_id'}，不重建全球商品，也不重跑已成功的店。</p></div></div>`
 const blockedN=opts.length-pickable.length
 const pubSummary=`<div class="pubSummary"><b>可发 ${pickable.length} 店</b>${blockedN?` · <span class="danger">受阻 ${blockedN} 店</span>`:''}${published.length?` · 已发布 ${published.length} 站`:''}<small>逐店验收：提交后每店一行结果，只重试确认失败的店；超时的店先「重新查询结果」，不直接重发。</small></div>`
 return modal('发布到店铺 · '+esc(d.name)+(onlyS?' → '+onlyS.code+' '+esc(onlyS.name):''),
  `<div class="tlMeta"><span>商品 <b>${esc(d.name)}</b></span><span>${esc(d.type==='global'?'全球商品草稿':'普通商品草稿')} <b>${d.id}</b></span><span>merchant <b>${esc(d.merchantId)}</b> · ${esc(mname)}</span><span>全球商品 <b>${d.globalItemId||'未创建'}</b></span></div>
   ${pubSummary}
   <details class="apiNotes"><summary>接口与字段说明（global_product.add_global_item → create_publish_task → get_publish_task_result）</summary>${gBlock}${shopBlock}</details>
   ${published.length?`<p class="hintTxt">已发布 ${published.length} 个站点：${published.map(t=>`${stores[t.shopIdx].code} ${stores[t.shopIdx].name}`).join('、')} → 继续勾选可追加发布到其他站点。</p>`:''}
   ${onlyS?`<p class="hintTxt">本次从店铺视图「${onlyS.code} ${esc(onlyS.name)}」行发起：下表只默认勾选该店铺；需要同时发到其他站点可继续勾选。</p>`:''}
   <div class="wrap"><table><thead><tr><th><input type="checkbox" aria-label="全选可发布站点" data-puball="1"></th><th>站点</th><th>店铺 / 类型</th><th>换算售价</th><th>价格区间</th><th>库存（共享）</th><th>状态</th></tr></thead><tbody>${rows.join('')||'<tr><td colspan="7" class="muted">该 merchant 下没有已升级全球商品的店铺。</td></tr>'}</tbody></table></div>
   <p class="hintTxt">① 价格为本地币种时按价格换算公式自动计算，未填本地语言标题/描述由平台自动翻译；② 一个全球商品按仓库（location_id）维护库存：中国仓 CNZ 对所有跨境店可见，3PF 本地仓只有绑定了该仓的站点店铺可见（如 TH 的 PFF 店 = CNZ + TH000001Z）；发布/同步走 global_product.update_stock 的 seller_stock 数组。单店改价/改标题/上下架/删除走 product.* 单店接口，不影响全球商品与其他站点。</p>
   ${pickable.length
    ?`<div class="actions">${btn('取消','draftCancel')}${!hasG?btn('仅创建全球商品（暂不上架）','draftCreateGlobal',d.id):''}<button class="primary" data-act="draftDoPublish" data-key="${d.id}">${hasG?'创建发布任务':'创建全球商品并发布到所选店铺'}</button></div><p id="pubHint" class="danger"></p>`
    :!hasG
     ?`<p class="hintTxt">当前没有可发布站点；也可以先创建全球商品，之后再选店铺发布。</p><div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="draftCreateGlobal" data-key="${d.id}">仅创建全球商品（暂不上架）</button></div>`
     :`<p class="muted">当前没有可发布/追加的站点。同一站点第二家店请使用「复制」另建全球商品草稿；失败站点请到发布记录重新发布。</p><div class="actions">${btn('关闭','draftCancel')}</div>`}`,true)
}
// 创建全球商品（global_product.add_global_item，merchant 级）：只写入全球商品库，不上架到任何店铺。
let lastGlobalErr=''
// 模拟 merchant 未授权 / token 失效：该 merchant 下已升级全球商品的店铺全部处于待授权（db.disabled）
function merchantAuthed(m){const ms=stores.filter(s=>s.merchantId===m&&s.mode==='global');return ms.length>0&&ms.some(s=>!db.disabled.includes(s.i))}
function createGlobalItem(d){
 if(!d||d.type!=='global')return null
 if(d.globalItemId)return d.globalItemId
 if(!merchantAuthed(d.merchantId)){lastGlobalErr='merchant '+d.merchantId+' 未授权或 token 失效（global_product.add_global_item 失败：AUTH_TOKEN_INVALID）';return null}
 if(!draftComplete(d)){lastGlobalErr='草稿资料未完善，无法调用 add_global_item';return null}
 lastGlobalErr=''
 d.globalItemId='G'+String(++db.seq.global)
 d.globalCreatedAt=nowStr()
 d.updatedAt=nowStr()
 log(stores.findIndex(s=>s.merchantId===d.merchantId),'创建全球商品 '+d.globalItemId+'（global_product.add_global_item · 未发布） · '+d.name,{draftId:d.id})
 return d.globalItemId
}
function createTaskForDraft(d,shopIdx){
 const s=stores[shopIdx];if(!d||!s)return null
 const pipe=shopPipeline(s)
 // 链路守卫：全球商品草稿只能发到已升级 CNSC 店铺；普通商品草稿只能发到未升级 / 本土 / SIP（product.add_item）
 if(d.type==='global'){if(pipe!=='global'||d.merchantId!==s.merchantId||!d.globalItemId)return null}
 else if(pipe!=='product')return null
 const taskId='PT'+String(++db.seq.task)
 const task={taskId,draftId:d.id,productName:d.name,globalItemId:d.globalItemId||null,shopIdx,shopRegion:s.code,status:'待发布',failReason:'',createdAt:nowStr(),updatedAt:nowStr(),itemId:null,operator:state.user,pipeline:pipe,shopType:s.type,merchantId:d.merchantId||null}
 db.publishTasks.unshift(task)
 d.targets=d.targets||[]
 const ex=d.targets.find(t=>t.shopIdx===shopIdx)
 if(ex){ex.shopRegion=stores[shopIdx].code;ex.taskId=taskId;ex.status='待发布';ex.failReason=''}
 else d.targets.push({shopIdx,shopRegion:stores[shopIdx].code,taskId,status:'待发布',itemId:null,failReason:''})
 d.updatedAt=nowStr()
 log(shopIdx,'创建发布任务 '+taskId+'（'+(pipe==='global'?'global_product.create_publish_task':'product.add_item')+'）→ '+s.name+' · '+d.name,{draftId:d.id,taskId})
 return task
}
function createShopItem(d,s){
 const itemId=++db.seq.item
 const si={itemId,shopIdx:s.i,globalItemId:d.type==='global'?(d.globalItemId||null):null,origin:d.type==='global'?'global':'local',sourceProduct:d.sourceProduct??null,name:((d.locale&&d.locale[s.i]&&d.locale[s.i].name)||'').trim()||d.name,description:((d.locale&&d.locale[s.i]&&d.locale[s.i].desc)||'').trim()||d.description||'',categoryName:d.categoryName,images:[...(d.images||[])],tier:(d.tier||[]).map(x=>x.name||x),status:'在售',
  models:d.models.map(m=>{const vis=shopVisibleLocs(s,m);return {modelId:++db.seq.model,globalModelId:m.globalModelId||null,label:m.label||'默认',sku:m.sku,price:cnyToLocal(m.price,s.code),stock:sumVals(vis),locStocks:vis}}),localized:!!((d.locale&&d.locale[s.i]&&((d.locale[s.i].name||'').trim()||(d.locale[s.i].desc||'').trim()))),updatedAt:nowStr()}
 db.shopItems.push(si);return si
}
function missingAttrs(d){
 const list=attrVisible(categoryAttrs[d.categoryId]||[],d.attributes).filter(a=>a.required&&!(d.attributes&&String(d.attributes[a.id]||'').trim()))
 return list.length?'必填属性缺失：'+list.map(a=>a.name).join('、'):''
}
function settleTask(taskId){
 const t=db.publishTasks.find(x=>x.taskId===taskId);if(!t)return
 const d=getDraft(t.draftId),s=stores[t.shopIdx]
 let reason='',code=''
 // 全球链路两步走：没有 global_item_id 时先补第 1 步（add_global_item），成功后再发第 2 步；第 2 步失败不影响已创建的全球商品
 if(d&&s&&d.type==='global'&&!d.globalItemId){
  if(!createGlobalItem(d)){
   const le=lastGlobalErr||''
   code=/AUTH_TOKEN_INVALID/.test(le)?'AUTH_TOKEN_INVALID':''
   reason=code==='AUTH_TOKEN_INVALID'?'店铺授权失效，第 1 步「创建全球商品」没有提交成功':'草稿资料未完善，第 1 步「创建全球商品」没有提交成功'
  }else t.globalItemId=d.globalItemId
 }
 if(!reason){
  if(!d||!s)reason='关联的草稿或店铺已不存在'
  else if(db.disabled.includes(s.i)){reason='目标店铺还没授权，无法发布';code='AUTH_TOKEN_INVALID'}
  else if(d.type==='global'&&(shopPipeline(s)!=='global'||s.merchantId!==d.merchantId))reason='目标店铺不是同一主体下已升级全球商品的店铺，无法通过全球商品发布'
  else if(d.type==='standard'&&shopPipeline(s)==='global')reason='该店铺已升级全球商品，普通商品草稿不能发布到这里，请改用全球商品草稿'
  else if(shopPriceIssue(d,s))reason='售价超出该站点的价格区间（'+siteCurrency[s.code]+'），平台拒绝了发布'
  else if(d.type==='global'&&!d.brand)reason='商品资料缺少必填的品牌，平台拒绝了发布'
  else if(missingAttrs(d))reason=missingAttrs(d).replace(/^必填属性缺失：/,'商品资料缺少必填属性：')
 }
 const ok=!reason
 t.status=ok?'成功':'失败';t.failReason=reason;t.errorCode=code;t.updatedAt=nowStr();t.finishedAt=t.updatedAt;if(!t.pipeline)t.pipeline=d?.type==='standard'?'product':'global';t.shopType=t.shopType||s?.type||''
 if(d&&d.type==='global'&&d.globalItemId)t.globalItemId=d.globalItemId
 const tgt=d&&(d.targets||[]).find(x=>x.taskId===t.taskId)
 if(ok){
  let si=tgt&&tgt.itemId?db.shopItems.find(x=>x.itemId===tgt.itemId):null
  if(!si)si=createShopItem(d,s)
  t.itemId=si.itemId
 }
 if(tgt){tgt.status=t.status;tgt.failReason=reason;tgt.itemId=ok?t.itemId:(tgt.itemId||null)}
 if(d)d.updatedAt=nowStr()
 log(t.shopIdx,(ok?'发布成功 · ':'发布失败 · ')+t.productName+(ok?'':' · '+reason),{productName:t.productName})
}
function kickTasks(taskIds){
 const ids=[...taskIds]
 setTimeout(()=>{ids.forEach(id=>{const t=db.publishTasks.find(x=>x.taskId===id);if(t&&t.status==='待发布'){t.status='发布中';const d=getDraft(t.draftId),tgt=d&&(d.targets||[]).find(x=>x.taskId===id);if(tgt)tgt.status='发布中'}});save();render()},350)
 setTimeout(()=>{
  ids.forEach(settleTask);save()
  const done=ids.map(id=>db.publishTasks.find(x=>x.taskId===id)).filter(Boolean)
  const okN=done.filter(t=>t.status==='成功').length,pendN=done.filter(t=>['待核实','发布中','待发布'].includes(t.status)).length,failN=done.length-okN-pendN
  const gN=done.filter(t=>taskPipeline(t)==='global').length,pN=done.length-gN
  notify('发布任务完成：成功 '+okN+' 个'+(pendN?'，待核实/处理中 '+pendN+' 个':'')+'，失败 '+failN+' 个（全球链路 '+gN+' / 普通商品链路 '+pN+'）')
  render()
 },1150)
}
function publishDraftToShops(d,shopIdxs){
 if(d.type==='global'&&!createGlobalItem(d))return 0
 const ids=shopIdxs.map(si=>createTaskForDraft(d,si)).filter(Boolean).map(t=>t.taskId)
 if(!ids.length)return 0
 save();kickTasks(ids)
 return ids.length
}
// —— 在线商品：店铺商品（MPSKU · shop 级）与全球商品（MTSKU · merchant 级）——
let siPicked=new Set(),siVisibleKeys=[],siPageKeys=[],gpPicked=new Set(),gpVisibleIds=[],gpPageIds=[]
const shTaskPolicy={
 id:t=>t.taskId,inScope:t=>scoped().some(s=>s.i===t.shopIdx),
 query:t=>t.status==='待核实',retry:t=>t.status==='失败'&&t.errorCode!=='RESULT_UNKNOWN'
}
let taskPicked=new Set(),taskVisibleIds=[],taskPageIds=[]
let tplPicked=new Set(),tplVisibleIds=[],tplPageIds=[]
// 店铺能力 → 发布链路：已升级 CNSC 全球商品店铺走 global_product；未升级 / 本土 / SIP 走 product.add_item；3PF 只影响库存字段不改变链路
function shopPipeline(s){return s&&s.mode==='global'&&s.upgraded?'global':'product'}
function shopKindText(s){
 if(!s)return '—'
 if(s.type==='本土店')return '本土店 · product.add_item'
 if(s.type==='SIP店')return 'SIP 店铺 · product.add_item'
 if(shopPipeline(s)==='global')return (s.fulfill?'3PF · ':'')+'已升级 CNSC · global_product + product'
 return '未升级 CNSC · product.add_item'
}
function taskPipeline(t){return t&&t.pipeline?t.pipeline:(getDraft(t?.draftId)?.type==='standard'?'product':'global')}
function taskTypeKey(t){const s=stores[t?.shopIdx];if(!s)return '';if(s.fulfill)return /^PFF/.test(s.fulfill)?'pff':'3pf';return shopKind(s).key}
function taskErrCode(t){if(t&&t.errorCode)return t.errorCode;const mm=/[（(]([A-Z][A-Z0-9_]{2,})[）)]/.exec((t&&t.failReason)||'');return mm?mm[1]:''}
function parseLogTs(v){const ts=Date.parse(String(v||'').replace(' ','T'));return isNaN(ts)?0:ts}
function taskDuration(t){if(t.durationMs!=null)return Math.round(t.durationMs/1000);const a=parseLogTs(t.createdAt||''),b=parseLogTs(t.finishedAt||t.updatedAt||'');return a&&b&&b>=a?Math.round((b-a)/1000):''}
function taskPublishTaskId(t){return t.publishTaskId||(taskPipeline(t)==='global'?'PUB-'+String(t.taskId||'').replace(/^T-?/,''):'—（普通链路无 publish_task_id）')}
// 发布阶段：全球链路 = 第 1 步创建全球商品（merchant 级 add_global_item）+ 第 2 步发布到店铺（单店 create_publish_task）；第 2 步失败时 global_item_id 已存在，重试只补发该店
function taskStage(t){
 const p=taskPipeline(t)
 if(p==='product')return {key:'item',label:'店铺直发 · product.add_item'}
 if(t.status==='失败'&&!t.globalItemId)return {key:'g1',label:'第 1 步未完成 · 全球商品未创建'}
 if(t.status==='待核实')return {key:'g2',label:'第 2 步待确认 · 全球商品已创建'}
 if(t.status==='失败')return {key:'g2',label:'第 2 步失败 · 全球商品已创建'}
 return {key:'done',label:'两步均完成'}
}
// 用户看得懂的原因 + 下一步怎么做；错误码只进「技术信息」，不放在原因字段里
const TASK_REASON={
 RESULT_UNKNOWN:{text:'平台还没返回发布结果（查询超时）',tip:'先点「重新查询结果」确认商品有没有建好；确认失败后再重新发布，避免重复创建店铺商品'},
 CREATE_PUBLISH_TASK_FAILED:{text:'平台系统繁忙，这次发布请求没有被受理',tip:'点「重新发布到该店铺」只重发这一步，不用重建全球商品，也不影响其他已成功的店铺'},
 AUTH_TOKEN_INVALID:{text:'店铺授权已失效，请求被平台拒绝',tip:'到「平台店铺」重新授权后，再回来点「重新发布」'},
}
function taskUserReason(t){
 if(!t||t.status==='成功')return null
 const ec=taskErrCode(t)
 if(t.status==='待核实'||ec==='RESULT_UNKNOWN')return {...TASK_REASON.RESULT_UNKNOWN,code:ec||'RESULT_UNKNOWN'}
 if(TASK_REASON[ec])return {...TASK_REASON[ec],code:ec}
 const raw=String(t.failReason||'').replace(/\s*[（(][A-Z][A-Z0-9_]{3,}[）)]\s*/g,'').trim()
 let tip='点「重新发布」只重发这一条，不影响其他已成功的店铺'
 if(/价格|price_limit/i.test(raw))tip='把售价调到该站点的价格区间内（在线商品 → 改价，或草稿里修改）后再重新发布'
 else if(/授权|token/i.test(raw))tip='到「平台店铺」重新授权后再重新发布'
 else if(/属性|品牌|类目|图片|尺码/.test(raw))tip='回到草稿补齐提示的必填项后再重新发布'
 else if(/授权|店铺未授权|未升级|merchant/.test(raw))tip='确认目标店铺已授权、链路正确；也可换一家可发布的店铺'
 return {text:raw||'这次发布没有成功',tip,code:ec}
}
function pipelineTag(t){const p=taskPipeline(t);return `<span class="tag ${p==='product'?'gray':''}" title="${p==='product'?'shop 级：product.add_item（普通商品，无全球商品层）':'merchant 级：add_global_item → create_publish_task → get_publish_task_result'}">${p==='product'?'普通链路':'全球链路'}</span>`}
function shopKind(s){
 if(s.type==='本土店')return {key:'local',label:'本土店',api:'product.*（shop 级授权）'}
 if(s.upgraded)return {key:'cnsc',label:'跨境 · 已升级 CNSC',api:'global_product.* + product.*（merchant + shop）'}
 if(s.sip)return {key:'sip',label:'跨境 · SIP '+s.sip,api:'product.*（shop 级授权）'}
 return {key:'std',label:'跨境 · 未升级',api:'product.*（shop 级授权）'}
}
function kindTags(s){
 const k=shopKind(s)
 return `<div class="typeLine"><span class="tag ${k.key==='cnsc'?'':'gray'}">${k.label}</span>${s.fulfill?`<span class="tag warn">${s.fulfill.replace(/^(Pure|PFF) - /,'')}${/^PFF/.test(s.fulfill)?' · 一店多运':''}</span>`:''}</div>`
}
const siPriceBad=(si,s)=>si.models.filter(m=>!(m.price>=s.priceLimit[0]&&m.price<=s.priceLimit[1]))
const siKey=si=>si.shopIdx+':'+si.itemId
const parseSiKey=k=>k.split(':').map(Number)
// 库存模型统一：model.locStocks（该店绑定仓库存）+ 只读 shopeeStock（仅 3PF 官方仓）；stock 恒等于各仓合计
const siLoc=m=>m.locStocks&&Object.keys(m.locStocks).length?m.locStocks:{CNZ:Math.max(0,(+m.stock||0)-(+m.shopeeStock||0))}
const siStockTotal=m=>Object.values(siLoc(m)).reduce((a,v)=>a+(+v||0),0)+(+m.shopeeStock||0)
function siLocLabel(loc){return ({CNZ:'中国仓 CNZ',TH000001Z:'泰国本地仓 TH000001Z'})[loc]||('仓 '+loc)}
function siFulfillMode(s){
 if(!s)return {key:'std',label:'—'}
 if(s.fulfill&&/^PFF/.test(s.fulfill))return {key:'pff',label:'PFF · 一店多运（跨境仓 + 本地仓）'}
 if(s.fulfill)return {key:'3pf',label:'3PF 本地仓'}
 if(s.type==='本土店')return {key:'local',label:'本土直发'}
 if(s.sip)return {key:'sip',label:'SIP 店铺'}
 if(s.upgraded)return {key:'cnsc',label:'跨境直发（已升级 CNSC）'}
 return {key:'std',label:'跨境直发（未升级）'}
}
function stockTxt(m,s){
 const loc=siLoc(m),multi=Object.keys(loc).length>1
 return `库存 ${siStockTotal(m)}${multi?'（'+locTxt(loc)+'）':''}${(+m.shopeeStock||0)>0?'（含 Shopee 官方仓 '+m.shopeeStock+' 只读）':''}${m.ifSaleable===false?' · 不可售':''}`
}
function relTime(v){
 const ts=parseLogTs(v);if(!ts)return esc(String(v||'—').slice(5,16))
 const d=Date.now()-ts,day=Math.floor(d/86400000)
 if(day<=0)return '今天 '+esc(String(v).slice(11,16))
 if(day===1)return '昨天'
 if(day<30)return day+' 天前'
 if(day<365)return Math.floor(day/30)+' 个月前'
 return esc(String(v).slice(0,10))
}
const owTypeLabel={cnsc:'跨境 · 已升级 CNSC',std:'跨境 · 未升级',sip:'跨境 · SIP',local:'本土店'}
const owOriginLabel={global:'全球商品发布',local:'本地创建'}
const owModeLabel={cnsc:'跨境直发（已升级 CNSC）',std:'跨境直发（未升级）',local:'本土直发','3pf':'3PF 本地仓',pff:'PFF · 一店多运',sip:'SIP 店铺'}
function onlineTop(tab,shopAll,globalAll,pills){
 const seg=`<div class="owSeg">${[['店铺商品',shopAll],['全球商品',globalAll]].map(([t,list])=>`<button type="button" data-tab="${t}" class="${tab===t?'on':''}"><span>${t}</span><b>${list.length}</b></button>`).join('')}</div>`
 const more=`<details class="owMore"><summary title="更多操作" aria-label="更多操作">⋯</summary><div class="owMenu"><button type="button" data-act="fieldPerm">字段权限与 API 矩阵</button><button type="button" data-go="商品管理/采集箱">从采集箱发布</button></div></details>`
 return `<div class="owHead"><div class="owHeadL"><h1>在线商品</h1><span class="owSub">店铺商品 MPSKU · 全球商品 MTSKU</span></div><div class="owHeadR">${more}<button class="primary owNew" type="button" data-act="onlineNew">＋ 新建商品</button></div></div>
 <div class="owBar">${seg}<div class="owPills">${pills}</div></div>`
}
function owChips(pairs){
 const on=pairs.filter(([,v])=>v)
 if(!on.length)return ''
 return `<div class="owChips">${on.map(([k,l,v])=>`<button type="button" class="fChip" data-act="clearFilter" data-key="${k}" title="移除该筛选">${esc(l)}：${esc(v)} ${icon('X',11)}</button>`).join('')}<button type="button" class="owClear" data-act="clearFilters">清空筛选</button></div>`
}
function shopProductsHtml(base){
 const q=(state.q||'').toLowerCase()
 let list=[...base]
 if(q)list=list.filter(si=>(si.name+si.itemId+String(si.globalItemId||'')+si.models.map(m=>m.sku).join('')).toLowerCase().includes(q))
 if(state.fSite)list=list.filter(si=>stores[si.shopIdx].code===state.fSite)
 if(state.fShop)list=list.filter(si=>si.shopIdx===+state.fShop)
 if(state.fType)list=list.filter(si=>shopKind(stores[si.shopIdx]).key===state.fType)
 if(state.fOrigin)list=list.filter(si=>(si.origin==='global'?'global':'local')===state.fOrigin)
 if(state.fMode)list=list.filter(si=>siFulfillMode(stores[si.shopIdx]).key===state.fMode)
 const counts={全部:list.length,在售:0,下架:0,售罄:0};list.forEach(si=>counts[shopItemState(si)]=(counts[shopItemState(si)]||0)+1)
 const sTab=state.sTab||'全部'
 if(sTab!=='全部')list=list.filter(si=>shopItemState(si)===sTab)
 // 勾选作用域 = 筛选后的全部结果（跨页保留）：切换筛选 / tab 后不可见项自动剔除；表头全选只作用于当前页
 siVisibleKeys=list.map(siKey)
 ;[...siPicked].forEach(k=>{if(!siVisibleKeys.includes(k))siPicked.delete(k)})
 const {pg,pageCount,pageList}=pageOf(list)
 siPageKeys=pageList.map(siKey)
 const pills=`<button type="button" data-act="siTab" data-key="全部" class="${sTab==='全部'?'on':''}">全部 <b>${counts.全部}</b></button>${['在售','下架','售罄'].map(k=>`<button type="button" data-act="siTab" data-key="${k}" class="${sTab===k?'on '+({在售:'ok',下架:'gray',售罄:'warn'})[k]:''}"><i class="dot"></i>${k} <b>${counts[k]||0}</b></button>`).join('')}`
 const siteOpts=[...new Set(stores.map(s=>s.code))].map(c=>[c,c])
 const advN=[state.fSite,state.fShop,state.fType,state.fOrigin,state.fMode].filter(Boolean).length
 const chips=owChips([['fSite','站点',state.fSite],['fShop','店铺',state.fShop?stores[+state.fShop]?.name:''],['fType','店铺类型',owTypeLabel[state.fType]],['fOrigin','来源',owOriginLabel[state.fOrigin]],['fMode','发货模式',owModeLabel[state.fMode]]])
 const toolbar=`<div class="owFilters">
   <div class="owSearch">${icon('Search',15)}<input class="q" data-q value="${esc(state.q)}" placeholder="搜索商品名 / SKU / item_id / global_item_id"></div>
   ${selectFilter('fShop','店铺',stores.map(s=>[s.i,s.name]))}
   <button type="button" class="owMoreF ${state.owMore?'on':''}" data-act="owMore">${icon('Filter',14)}筛选${advN?` <b>${advN}</b>`:''}</button>
   ${advN?chips:''}
   <div class="owAdv ${state.owMore?'open':''}">
     <div class="owAdvRow"><label><span>站点</span>${selectFilter('fSite','站点',siteOpts)}</label><label><span>店铺类型</span>${selectFilter('fType','店铺类型',Object.entries(owTypeLabel))}</label><label><span>来源</span>${selectFilter('fOrigin','来源',Object.entries(owOriginLabel))}</label><label><span>发货模式</span>${selectFilter('fMode','发货模式',Object.entries(owModeLabel))}</label><button type="button" class="owAdvDone" data-act="owMore">完成</button></div>
   </div>
  </div>`
 const selN=siPicked.size
 const bulk=canPickRows()&&selN?`<div class="owBulk"><small>已选 <b>${selN}</b> 项${pageCount>1?'（跨页保留）':''}</small><span class="owBulkSep"></span><button type="button" class="owBBtn" data-act="siBatch" data-key="on">批量上架</button><button type="button" class="owBBtn" data-act="siBatch" data-key="off">批量下架</button><button type="button" class="owBBtn" data-act="siBatch" data-key="price">批量改价</button><button type="button" class="owBBtn" data-act="siBatch" data-key="stock">批量改库存</button><button type="button" class="owBBtn" data-act="siBatch" data-key="cost">批量改成本</button><button type="button" class="owBBtn danger" data-act="siBatch" data-key="del">批量删除</button><span class="owBulkSep"></span><button type="button" class="owBBtn ghost" data-act="siClearPick">取消选择</button></div>`:''
 const allChecked=pageList.length&&pageList.every(si=>siPicked.has(siKey(si)))
 const rows=pageList.map(si=>{
  const s=stores[si.shopIdx],cur=siteCurrency[s.code],st=shopItemState(si),key=siKey(si),bad=siPriceBad(si,s)
  const gd=si.globalItemId?db.drafts.find(d=>d.globalItemId===si.globalItemId):null
  const skuRows=si.models.map(m=>{const over=m.price<s.priceLimit[0]||m.price>s.priceLimit[1];return `<div class="owSku"><b>${esc(m.label||'默认')}</b><small>${esc(m.sku)}</small><span class="${over?'danger':''}">${fmtCur(m.price,cur)}</span><span class="owStockTxt">库存 ${siStockTotal(m)}${Object.keys(siLoc(m)).length>1?' · '+esc(locTxt(siLoc(m))):''}${(+m.shopeeStock||0)>0?' · 官方仓 '+(+m.shopeeStock)+' 只读':''}${m.ifSaleable===false?' · 不可售':''}</span></div>`}).join('')
  const sku=si.models.length>2?`${si.models.slice(0,2).map((m,i)=>`<div class="owSku"><b>${esc(m.label||'默认')}</b><small>${esc(m.sku)}</small><span class="${m.price<s.priceLimit[0]||m.price>s.priceLimit[1]?'danger':''}">${fmtCur(m.price,cur)}</span><span class="owStockTxt">库存 ${siStockTotal(m)}</span></div>`).join('')}<details class="owSkuMore"><summary>展开全部 ${si.models.length} 个 SKU</summary>${skuRows}</details>`:skuRows
  return [canPickRows()?`<input type="checkbox" data-sipick="${key}" ${siPicked.has(key)?'checked':''} aria-label="选择${esc(si.name)}">`:'',
   `<div class="owProd"><span class="owThumb">${icon(products[si.sourceProduct]?.icon||'Box',20)}</span><div class="owProdTx"><b title="${esc(si.name)}">${esc(si.name)}</b><div class="owMeta"><code>item_id ${si.itemId}</code>${si.origin==='global'?`<span class="tag">全球 ${esc(si.globalItemId)}</span>`:'<span class="tag gray">本地创建</span>'}<span class="owCat">${esc(si.categoryName||'—')}</span></div></div></div>`,
   `<div class="owShop">${storeLabel(s)}<div class="owMeta">${kindTags(s)}${['3pf','pff'].includes(siFulfillMode(s).key)?`<span class="tag gray" title="履约模式 / 发货模式">${esc(siFulfillMode(s).label)}</span>`:''}${(s.locations||[]).length>1?`<span class="tag gray" title="该店绑定多个仓库">绑定仓 ${s.locations.join(' / ')}</span>`:''}</div></div>`,
   `<div class="owSkus">${sku}${bad.length?`<small class="danger">⚠ 超价格区间 ${fmtPriceRange(s)}</small>`:''}</div>`,
   siCostCell(si,s,key),
   `<span class="owState ${st==='在售'?'ok':st==='售罄'?'warn':st==='下架'?'gray':'gray'}">${esc(st)}</span>`,
   `<span class="owTime" title="${esc(si.updatedAt||'—')}">${relTime(si.updatedAt)}</span>`,
   `<div class="owActs"><button class="owEdit" type="button" data-act="siEdit" data-key="${key}">编辑</button>${si.origin==='global'&&gd&&gd.models&&gd.models.length?`<button type="button" class="owQuick" data-act="globalStock" data-key="${gd.id}" title="共享库存：改 CNZ 会同步所有已发布站点，保存前二次确认">改库存</button>`:si.origin!=='global'?`<button type="button" class="owQuick" data-act="siStock" data-key="${key}" title="本地创建商品：按 SKU 改本店库存（product.update_stock）">改库存</button>`:''}<button type="button" class="owMoreBtn" data-act="siMore" data-key="${key}" aria-label="更多操作" title="更多操作">⋯</button></div>`]
 })
 const tableHTML=rows.length?`<div class="owTable">${panel([canPickRows()?`<input type="checkbox" data-sipickall="1" ${allChecked?'checked':''} aria-label="全选当前页">`:'','商品','店铺 / 类型','SKU · 售价 · 库存','成本价 · 毛利','状态','更新时间','操作'],rows)}</div>`:empty('当前范围暂无店铺商品。'+link('商品管理/采集箱','从采集箱发布'))
 return onlineTop('店铺商品',base,db.drafts.filter(d=>d.type==='global'&&d.globalItemId&&draftInScope(d)),pills)+toolbar+tableHTML+bulk+pagerHTML(list.length,pg,pageCount)
}
function globalProductsHtml(base){
 const q=(state.q||'').toLowerCase()
 let list=[...base]
 if(q)list=list.filter(d=>(d.name+String(d.globalItemId)+d.id+d.models.map(m=>m.sku).join('')).toLowerCase().includes(q))
 if(state.fSite)list=list.filter(d=>(d.targets||[]).some(t=>t.shopRegion===state.fSite)||stores.some(s=>s.merchantId===d.merchantId&&s.code===state.fSite))
 if(state.fShop)list=list.filter(d=>(d.targets||[]).some(t=>t.shopIdx===+state.fShop)||stores[+state.fShop]?.merchantId===d.merchantId)
 const grp=d=>['发布失败','部分失败'].includes(draftState(d))?'发布异常':draftState(d)==='已发布'?'已发布':'未发布'
 const counts={全部:list.length,已发布:0,未发布:0,发布异常:0};list.forEach(d=>counts[grp(d)]++)
 const gTab=state.gTab||'全部'
 if(gTab!=='全部')list=list.filter(d=>grp(d)===gTab)
 // 勾选作用域 = 筛选后的全部结果（跨页保留）：切换 tab / 筛选后不可见项自动剔除
 gpVisibleIds=list.map(d=>d.id)
 ;[...gpPicked].forEach(id=>{if(!gpVisibleIds.includes(id))gpPicked.delete(id)})
 const {pg:gPg,pageCount:gPageCount,pageList:gPageList}=pageOf(list)
 gpPageIds=gPageList.map(d=>d.id)
 const gSelN=gpPicked.size,gAllChecked=gPageList.length&&gPageList.every(d=>gpPicked.has(d.id))
 const gBulk=canPickRows()&&gSelN?`<div class="owBulk"><small>已选 <b>${gSelN}</b> 项${gPageCount>1?'（跨页保留）':''}</small><span class="owBulkSep"></span><button type="button" class="owBBtn primary" data-act="gpBatchPublish" data-key="">批量发布（${gSelN}）</button><button type="button" class="owBBtn" data-act="gpBatchPrice" data-key="">批量改价</button><button type="button" class="owBBtn" data-act="gpBatchStock" data-key="">批量改库存</button><button type="button" class="owBBtn" data-act="gpBatchExport" data-key="">批量导出</button><button type="button" class="owBBtn danger" data-act="gpBatchDelete" data-key="">批量删除</button><span class="owBulkSep"></span><button type="button" class="owBBtn ghost" data-act="gpClearPick">取消选择</button></div>`:''
 const pills=`<button type="button" data-act="gTab" data-key="全部" class="${gTab==='全部'?'on':''}">全部 <b>${counts.全部}</b></button>${[['已发布','ok'],['未发布','gray'],['发布异常','bad']].map(([k,c])=>`<button type="button" data-act="gTab" data-key="${k}" class="${gTab===k?'on '+c:''}"><i class="dot"></i>${k} <b>${counts[k]||0}</b></button>`).join('')}`
 const siteOpts=[...new Set(stores.map(s=>s.code))].map(c=>[c,c])
 const advN=[state.fSite,state.fShop].filter(Boolean).length
 const chips=owChips([['fSite','站点',state.fSite],['fShop','店铺',state.fShop?stores[+state.fShop]?.name:'']])
 const toolbar=`<div class="owFilters">
   <div class="owSearch">${icon('Search',15)}<input class="q" data-q value="${esc(state.q)}" placeholder="搜索全球商品名 / SKU / global_item_id / 草稿ID"></div>
   ${selectFilter('fShop','店铺',stores.map(s=>[s.i,s.name]))}
   <button type="button" class="owMoreF ${state.owMore?'on':''}" data-act="owMore">${icon('Filter',14)}筛选${advN?` <b>${advN}</b>`:''}</button>
   ${advN?chips:''}
   <div class="owAdv ${state.owMore?'open':''}">
     <div class="owAdvRow"><label><span>站点</span>${selectFilter('fSite','站点',siteOpts)}</label><button type="button" class="owAdvDone" data-act="owMore">完成</button></div>
   </div>
  </div>`
 const rows=gPageList.map(d=>{
  const prices=[...new Set(d.models.map(m=>m.price))]
  const okT=(d.targets||[]).filter(t=>t.status==='成功'&&t.itemId)
  const preview=okT.slice(0,2).map(t=>{const s=stores[t.shopIdx],si=getShopItem(t.shopIdx,t.itemId);if(!s||!si)return '';const cur=siteCurrency[s.code],ps=[...new Set(si.models.map(m=>m.price))];return `${s.code} ${fmtCur(Math.min(...ps),cur)}`}).filter(Boolean).join(' · ')
  const priceTxt=`<div class="owPrice">${fmtCur(Math.min(...prices),'CNY')}${prices.length>1?' – '+fmtCur(Math.max(...prices),'CNY'):''} <small>CNY</small></div>${preview?`<div class="owSitePrices"><small>${preview}${okT.length>2?' …':''}</small></div>`:''}`
  const chips=(d.targets||[]).map(t=>{
   const s=stores[t.shopIdx];if(!s)return ''
   const si=t.itemId?getShopItem(t.shopIdx,t.itemId):null
   const st=si?shopItemState(si):(t.taskId?t.status:(draftComplete(d)?'待发布':'编辑中'))
   const cls=st==='在售'?'ok':['下架','售罄','待发布','编辑中'].includes(st)?'warn':['失败','待核实'].includes(st)?'bad':''
   const task=t.taskId?db.publishTasks.find(x=>x.taskId===t.taskId):null
   const why=(task&&taskUserReason(task)?.text)||t.failReason||''
   return `<span class="pubChip ${cls}" title="${esc(s.name)}${t.itemId?' · item_id '+t.itemId:''}${why?' · '+esc(why):''}">${s.code} · ${esc(st)}${(t.failReason||st==='失败'||st==='待核实')?' ⚠':''}</span>`
  }).join('')||'<span class="muted">未发布</span>'
  const canPub=draftComplete(d)&&eligibleTargets(d).some(o=>!o.disabled&&!shopPriceIssue(d,o.s))
  return [canPickRows()?`<input type="checkbox" data-gpick="${d.id}" ${gpPicked.has(d.id)?'checked':''} aria-label="选择${esc(d.name)}">`:'',
   `<div class="owProd"><span class="owThumb">${icon(products[d.sourceProduct]?.icon||'Box',20)}</span><div class="owProdTx"><b title="${esc(d.name)}">${esc(d.name)}</b><div class="owMeta"><code>${esc(d.globalItemId||'未创建')}</code><span class="tag gray">草稿 ${esc(d.id)}</span><span class="owCat">${esc(d.categoryName||'—')}</span></div><div class="owMeta"><span>${esc(d.owner||'—')} · merchant ${esc(d.merchantId)}</span></div></div></div>`,
   `<div class="owSkus"><div class="owSku"><b>${d.models.length}</b><small>个 SKU</small><span class="owStockTxt">总库存 ${sum(d.models.map(m=>gTotal(m)))}（各仓合计）</span></div></div>`,
   priceTxt,
   gpCostCell(d),
   `<div class="owPubCh"><div class="pubChips">${chips}</div>${okT.length?`<small class="muted">已发 ${okT.length} 个站点</small>`:''}</div>`,
   `<div class="owStateWrap">${stateTag(draftState(d))}</div>`,
   `<span class="owTime" title="${esc(d.updatedAt||'—')}">${relTime(d.updatedAt)}</span>`,
   `<div class="owActs"><button class="owEdit" type="button" data-act="globalView" data-key="${d.id}">管理</button>${d.models.length?`<button type="button" class="owQuick" data-act="globalStock" data-key="${d.id}">改库存</button>`:''}<button type="button" class="owMoreBtn" data-act="gMore" data-key="${d.id}" aria-label="更多操作" title="更多操作">⋯</button></div>`]
 })
 const tableHTML=rows.length?`<div class="owTable">${panel([canPickRows()?`<input type="checkbox" data-gpickall="1" ${gAllChecked?'checked':''} aria-label="全选当前页">`:'','全球商品 / 类目 / merchant','SKU · 库存','全球价 → 站点价','成本价（CNY）','已发布站点','状态','更新时间','操作'],rows)}</div>`:empty('当前范围暂无全球商品。'+link('商品管理/采集箱','前往采集箱发布'))
 return onlineTop('全球商品',db.shopItems.filter(si=>scoped().some(s=>s.i===si.shopIdx)),base,pills)+toolbar+tableHTML+gBulk+pagerHTML(list.length,gPg,gPageCount)
}
function shopProductsHtmlWrap(){
 const tab=state.tab==='全球商品'?'全球商品':'店铺商品'
 const shopAll=db.shopItems.filter(si=>scoped().some(s=>s.i===si.shopIdx))
 const globalAll=db.drafts.filter(d=>d.type==='global'&&d.globalItemId&&draftInScope(d))
 return `<div class="onlineWrap">`+(tab==='全球商品'?globalProductsHtml(globalAll):shopProductsHtml(shopAll))+`</div>`
}
function onlineView(){return shopProductsHtmlWrap()}
// ================= 模板管理：商品模板 / 尺码表模板（平台同步 · 只读）/ 物流模板 / 定价模板 =================
const draftShop=d=>d.type==='standard'?(d.shopIdx!=null?stores[d.shopIdx]:null):(stores[(d.targets||[])[0]?.shopIdx]||null)
// 尺码表模板的归属键：本土店按店铺；已升级 CNSC 跨境店按 merchant（CBSC 模板在该 merchant 下所有已升级店铺共用）
const scOwnerKey=shopIdx=>{const s=stores[shopIdx];return s&&s.type!=='本土店'&&s.mode==='global'&&s.upgraded?'merchant:'+s.merchantId:'shop:'+shopIdx}
// 草稿可选的平台模板尺码表：全球商品取该 merchant 的 CBSC 模板；普通商品取本店模板
function scTemplatesFor(d,catId){
 const s=draftShop(d);if(!s||!scCanUseTemplate(s))return []
 const list=d.type==='global'?db.sizeCharts.filter(x=>stores[x.shopIdx]?.merchantId===d.merchantId):db.sizeCharts.filter(x=>x.shopIdx===s.i)
 return list.filter(x=>!catId||x.categoryId===catId)
}
// 草稿当前生效的尺码表：草稿里显式选的 size_chart_info，或该类目默认模板（size_chart_id）
function effectiveSizeChart(d){
 const sc=d.sizeChart
 if(sc&&((sc.type==='image'&&sc.imageId)||(sc.type==='template'&&sc.sizeChartId)))return sc
 const s=draftShop(d)
 if(!s||!scCanUseTemplate(s)||!d.categoryId)return null
 const t=scTemplatesFor(d,d.categoryId).find(x=>x.isDefault)
 return t?{type:'template',templateId:t.id,sizeChartId:t.sizeChartId,name:t.name,auto:true}:null
}
// 编辑表单「销售资料 → 尺码表」：仅当类目在 size_chart_limit 支持范围内才出现。
// 本土店 / 已升级 CNSC 的跨境店（含全球商品，模板在 CBSC 创建）可选平台模板 size_chart_id；未升级跨境店只能选图片 size_chart
function sizeChartFieldHTML(d){
 if(!d.categoryId)return ''
 const s=draftShop(d),lim=sizeChartLimit(d.categoryId,s)
 if(!lim.supported)return ''
 const cur=effectiveSizeChart(d)
 const curVal=cur?(cur.type==='template'?'tpl:'+cur.templateId:'img:'+cur.imageId):''
 const tpls=lim.template?scTemplatesFor(d,d.categoryId):[]
 const imgs=mediaAssets.filter(a=>a.type==='image')
 const tplLabel=d.type==='global'?'CBSC 模板尺码表（size_chart_id · merchant '+esc(d.merchantId||'')+'）':(s&&s.type==='本土店'?'平台模板尺码表（size_chart_id · 本店）':'CBSC 模板尺码表（size_chart_id · 已升级 CNSC）')
 const tplOpts=lim.template?`<optgroup label="${tplLabel}">${tpls.length?tpls.map(x=>`<option value="tpl:${x.id}" ${curVal==='tpl:'+x.id?'selected':''}>${esc(x.name)} · size_chart_id ${x.sizeChartId}${x.isDefault?'（类目默认）':''}</option>`).join(''):'<option value="" disabled>该类目暂无平台模板（需先在卖家中心 / CBSC 创建）</option>'}</optgroup>`:''
 const imgOpts=`<optgroup label="图片尺码表（size_chart · image_id · 所有店铺可用）">${imgs.map(a=>`<option value="img:${a.id}" ${curVal==='img:'+a.id?'selected':''}>图片：${esc(a.name)}（${esc(a.lib)}）</option>`).join('')}</optgroup>`
 const hint=lim.template
  ?(d.type==='global'||(s&&s.type!=='本土店')?'跨境店（已升级 CNSC，走 global_product）：可选 CBSC 平台模板尺码表（写 size_chart_id，类目默认会自动带出）或图片尺码表（写 size_chart）；模板需提前在 CBSC 创建。':'本店为本土店：可选平台模板尺码表（写 size_chart_id，类目默认会自动带出）或图片尺码表（写 size_chart）；两者都填时平台只保留模板尺码表。')
  :'本店未升级 CNSC（走 product.add_item）：官方 product.add_item 文档 size_chart_id 仅本土店可设，请用图片尺码表 size_chart（image_id）。'
 return `<div class="fld" id="scFld"><span class="fLbl">尺码表 <span class="fCnt">size_chart_info${lim.mandatory?' · 该类目必填 size_chart_mandatory=true':' · 选填 size_chart_mandatory=false'}</span></span>
  <select id="dSizeChart"><option value="">不使用尺码表${lim.mandatory?'（该类目必填，缺失无法发布）':''}</option>${tplOpts}${imgOpts}</select>
  <small class="hintTxt">${hint} 每次发布 / 保存走 add_item / update_item 的 size_chart_info，不再有单独的 update_size_chart 接口。</small></div>`
}
const scUsedBy=id=>db.drafts.filter(d=>{const e=effectiveSizeChart(d);return e&&e.type==='template'&&e.templateId===id}).length
const tplUsableDrafts=t=>db.drafts.filter(d=>!(d.targets||[]).some(x=>x.status==='成功')&&tplScopeMatch(t,d).ok).length
function tplScopeCell(t){const sc=t.scope||{};return `<div class="tpScope"><b>${esc(sc.categoryId?(sc.categoryName||catPath(sc.categoryId)):'不限类目')}</b><small>${tplShopIdxs(t).length?tplShopIdxs(t).map(i=>esc(stores[i]?.name||i)).join('、'):'全部店铺'}</small></div>`}
const tpNameCell=t=>`<div class="tpName"><b>${esc(t.name)}</b><div class="tpMeta"><code>${esc(t.id)}</code><span class="tagTag">本地模板</span><span>v${t.version||1}</span><span>${esc(String(t.updatedAt||'—').slice(5,16))} · ${esc(userName(t.by))}</span></div></div>`
// 各页签主操作统一为「编辑」（实心主按钮），定价模板另有「试算」作次要操作
function tplRowActions(t){return `<div class="tpActs">${btn('编辑','tplEdit',t.id,'primary')}${t.type==='pricing'?btn('试算','tplCalc',t.id):''}${btn('复制','tplCopy',t.id)}${btn(t.status==='disabled'?'启用':'停用','tplToggle',t.id)}${btn('删除','tplDel',t.id)}</div>`}
const tplPanel=(head,rows)=>'<div class="tplTbl">'+panel(head,rows)+'</div>';
function templateCenter(){
 const tab=state.tab||'商品模板'
 const nP=db.templates.filter(t=>t.type==='product').length,nL=db.templates.filter(t=>t.type==='logistics').length,nR=db.templates.filter(t=>t.type==='pricing').length,nS=db.sizeCharts.filter(x=>scoped().some(s=>s.i===x.shopIdx)).length
 const segs=[['商品模板','商品模板',nP,'本地 · 商品骨架'],['尺码表模板','尺码表模板',nS,'平台同步 · 只读'],['物流模板','物流模板',nL,'本地 · 重量尺寸'],['定价模板','定价模板',nR,'本地 · 定价公式']]
 const tabsHtml=`<div class="tpTabs">${segs.map(([k,l,n,note])=>`<button type="button" class="tpTab ${tab===k?'on':''}" data-tab="${k}"><span class="tpTabT">${l}</span><b>${n}</b><small>${note}</small></button>`).join('')}</div>`
 const primary=tab==='商品模板'?btn('＋ 新建商品模板','tplNew','product','primary'):tab==='物流模板'?btn('＋ 新建物流模板','tplNew','logistics','primary'):tab==='定价模板'?btn('＋ 新建定价模板','tplNew','pricing','primary'):btn('同步平台尺码表','scSync','','primary')
 const head=`<div class="tpHead">
   <div class="tpHeadL"><h1>模板管理</h1><span class="tpSub">本地模板只存引用槽（物流 / 定价 / 尺码表只存 id），改一次被引用模板，引用它的商品模板与草稿同步生效；模板只作用于草稿，不回写已发布商品。</span></div>
   <div class="tpHeadR">${btn('字段权限与 API 矩阵','fieldPerm')}${primary}</div>
 </div>`
 return `<div class="tpWrap">${head}${tabsHtml}${tab==='尺码表模板'?sizeChartsTab():tplListTab(tab==='物流模板'?'logistics':tab==='定价模板'?'pricing':'product')}</div>`
}
const tpNote=banner=>`<details class="tpNote"><summary>口径与引用关系说明</summary>${banner}</details>`
function tplSearchBar(extra=''){
 return `<div class="tpBar"><div class="tpSearch">${icon('Search',15)}<input class="q" data-tplq value="${esc(state.fTplQ||'')}" placeholder="搜索模板名称 / ID / 适用类目"></div>${extra}${(state.fTplQ||state.fTplState||state.fTplShop)?`<button type="button" class="tpClear" data-act="clearTplFilter">清空筛选</button>`:''}</div>`
}
function tplListTab(type){
 const all=db.templates.filter(t=>t.type===type)
 let list=all.slice()
 if(state.fTplState)list=list.filter(t=>(t.status||'active')===state.fTplState)
 if(state.fTplQ){const q=state.fTplQ.toLowerCase();list=list.filter(t=>(t.name+t.id+(t.scope?.categoryName||'')+tplSummary(t)).toLowerCase().includes(q))}
 const filter=`<select aria-label="模板状态" data-filter="fTplState"><option value="">全部状态</option><option value="active" ${state.fTplState==='active'?'selected':''}>启用中</option><option value="disabled" ${state.fTplState==='disabled'?'selected':''}>已停用</option></select>`
 const toolbar=tplSearchBar(filter+`<small>共 ${list.length} / ${all.length} 个${TPL_TYPES[type]}</small>`)
 // 勾选作用域 = 当前可见列表（同一 tab 内筛选 / 搜索后不可见项自动剔除；切到其他模板类型也会清掉）
 tplVisibleIds=list.map(t=>t.id)
 ;[...tplPicked].forEach(id=>{if(!tplVisibleIds.includes(id))tplPicked.delete(id)})
 const {pg:tplPg,pageCount:tplPageCount,pageList:tplPageList}=pageOf(list)
 tplPageIds=tplPageList.map(t=>t.id)
 const tplSelN=tplPicked.size,tplAll=tplPageList.length&&tplPageList.every(t=>tplPicked.has(t.id))
 const pickCell=t=>canPickRows()?`<input type="checkbox" data-tplpick="${t.id}" ${tplPicked.has(t.id)?'checked':''} aria-label="选择${esc(t.name)}">`:''
 const pickHead=canPickRows()?`<input type="checkbox" data-tplpickall="1" ${tplAll?'checked':''} aria-label="全选当前页">`:''
 const tplBulk=canPickRows()&&tplSelN?`<div class="bulkDock"><small>已选 <b>${tplSelN}</b> 项${tplPageCount>1?'（跨页保留）':''}</small><span class="bulkSep"></span><button type="button" class="bulkBtn primary" data-act="tplBatchOn">批量启用</button><button type="button" class="bulkBtn" data-act="tplBatchOff">批量停用</button><button type="button" class="bulkBtn" data-act="tplBatchCopy">批量复制</button><button type="button" class="bulkBtn danger" data-act="tplBatchDelete">批量删除</button><button type="button" class="bulkBtn ghost" data-act="tplClearPick">取消选择</button><small class="bulkHint">模板只作用于草稿，不回写已发布商品</small></div>`:''
 if(type==='product'){
  const banner=`<div class="apiBanner"><b>商品模板 · 类目级商品骨架（本地模板，Shopee 无模板级 API）· 通过引用组合物流模板 / 定价模板 / 尺码表</b><span>自有区块：类目 / 标题 / 描述 / 类目属性（get_attributes）/ 品牌 / 规格 tier_variation / SKU 预设（含采购成本）/ 保存状况 / 保修期 / 产地 / 货号；引用区块：物流模板（weight / dimension / days_to_ship）、定价模板（按 SKU 成本算全球价 CNY）、尺码表（平台模板 size_chart_id 或图片 size_chart）。引用只存 id，不存副本：改一次被引用模板，所有引用它的商品模板同步生效。作用域 = 适用类目 × 适用店铺；套用前先展示差异预览（仅补空白 / 覆盖已填），只写草稿字段，保存仍由 add_global_item / update_global_item / product.update_item 提交。</span></div>`
  const rows=tplPageList.map(t=>[pickCell(t),tpNameCell(t),tplScopeCell(t),`<div class="tpBrief"><small>${esc(tplSummary(t))}</small>${t.tier||t.attributes?`<div class="tpChips">${t.tier?`<span class="status">规格 ${t.tier.length} 维</span>`:''}${t.attributes?`<span class="status">属性 ${Object.keys(t.attributes).length} 项</span>`:''}</div>`:''}</div>`,`<span class="tpNum">${tplUsableDrafts(t)} 份</span>`,tplStateTag(t),tplRowActions(t)])
  return tpNote(banner)+toolbar+(rows.length?tplPanel([pickHead,'模板 / 更新','适用类目 / 店铺','字段摘要 · 引用链（物流 / 定价 / 尺码表）','可套用草稿','状态','操作'],rows):empty('暂无符合条件的商品模板。可在编辑商品时「存为模板」，或点右上角「＋ 新建商品模板」。'))+tplBulk+pagerHTML(list.length,tplPg,tplPageCount)
 }
 if(type==='logistics'){
  const banner=`<div class="apiBanner"><b>物流模板 · 本地模板（Open Platform 只有 logistics.get_channel_list / logistics.get_shipping_parameter 查渠道与运费参数，没有物流模板接口）</b><span>模板只保存商品侧运费字段：重量 weight / 包裹尺寸 dimension / 发货天数 days_to_ship。物流渠道 logistic_info 与货到付款 cod 是店铺商品（MPSKU）级参数，在「在线商品 → 店铺商品 → 编辑」里用 product.update_item 设置，模板不写。</span></div>`
  const rows=tplPageList.map(t=>[pickCell(t),tpNameCell(t),tplScopeCell(t),`<div class="tplFact"><span class="tpKv"><small>重量</small><b>${t.weight} kg</b></span><span class="tpKv"><small>包裹尺寸</small><b>${dimTxt(t.dim)}</b></span><span class="tpKv"><small>发货天数</small><b>${t.daysToShip} 天</b></span></div>${t.note?`<small class="tpEll" title="${esc(t.note)}">${esc(t.note)}</small>`:''}`,`<span class="tpNum">${tplUsableDrafts(t)} 份</span>`,tplStateTag(t),tplRowActions(t)])
  return tpNote(banner)+toolbar+(rows.length?tplPanel([pickHead,'模板 / 更新','适用类目 / 店铺','重量 · 包裹尺寸 · 发货天数','可套用草稿','状态','操作'],rows):empty('暂无符合条件的物流模板，点右上角「＋ 新建物流模板」。'))+tplBulk+pagerHTML(list.length,tplPg,tplPageCount)
 }
 const banner=`<div class="apiBanner"><b>定价模板 · 本地模板（Shopee 无定价模板 API）</b><span>公式：全球价（CNY）= 采购成本 × 加价倍数（四舍五入取整或保留 2 位小数）。套用后改写草稿 SKU 的全球价；发布 / 保存时按站点汇率换算为站点币种，并通过 price_limit 校验（product.update_price / global_product.update_price）。点「试算」可按采购成本看各站点换算价与平台费用估算。</span></div>`
 const rows=tplPageList.map(t=>{const pi=tplPriceInfo(t);return [pickCell(t),tpNameCell(t),tplScopeCell(t),`<div class="tplFact">${pi.kvs.map(([k,v])=>`<span class="tpKv"><small>${esc(k)}</small><b>${esc(v)}</b></span>`).join('')}</div><div class="tplFormula" title="${esc(pi.formula)}">${esc(pi.formula)}</div>${pi.rates?`<small class="tpEll" title="${esc(pi.rates+(t.note?' ｜ 说明：'+t.note:''))}">${esc(pi.rates)}${t.note?' ｜ '+esc(t.note):''}</small>`:''}`,`<span class="tpNum">${tplUsableDrafts(t)} 份</span>`,tplStateTag(t),tplRowActions(t)]})
 return tpNote(banner)+toolbar+(rows.length?tplPanel([pickHead,'模板 / 更新','适用范围','费率 · 利润 · 取整 / 定价公式','可套用草稿','状态','操作'],rows):empty('暂无符合条件的定价模板，点右上角「＋ 新建定价模板」。'))+tplBulk+pagerHTML(list.length,tplPg,tplPageCount)
}
function sizeChartsTab(){
 const inScopeCharts=db.sizeCharts.filter(x=>scoped().some(s=>s.i===x.shopIdx))
 let list=inScopeCharts.slice()
 if(state.fTplShop)list=list.filter(x=>x.shopIdx===+state.fTplShop)
 if(state.fTplQ){const q=state.fTplQ.toLowerCase();list=list.filter(x=>(x.name+x.categoryName+x.sizeChartId+stores[x.shopIdx].name).toLowerCase().includes(q))}
 const shopOpts=[...new Set(inScopeCharts.map(x=>x.shopIdx))].map(i=>[i,stores[i].code+' · '+stores[i].name])
 const filter=`<select aria-label="适用店铺" data-filter="fTplShop"><option value="">全部店铺</option>${shopOpts.map(([v,t])=>`<option value="${v}" ${String(state.fTplShop)===String(v)?'selected':''}>${t}</option>`).join('')}</select>`
 const banner=`<div class="apiBanner"><b>尺码表模板 · Shopee 平台侧资产（只读同步，API 不能创建）</b><span>模板需先在卖家中心 / 跨境卖家中心（CBSC）「尺码表管理」创建：全球商品与已升级店铺用 <b>global_product.get_size_chart_list(category_id)</b> / <b>get_size_chart_detail</b> 读取，未升级店铺用 <b>product.get_size_chart_list</b>。是否支持 / 必填看 <b>get_global_item_limit</b> / <b>product.get_item_limit</b> 的 size_chart_limit（support_image_size_chart / support_template_size_chart / size_chart_mandatory）。商品侧写入 add/update item 的 <b>size_chart_info</b>：本土店与已升级 CNSC 跨境店可选模板尺码表 <b>size_chart_id</b>（2025-01 起 global_product.update_global_item 文档写明跨境店可用，模板需先在 CBSC 创建）；未升级店铺按 product.add_item 文档仅支持图片 <b>size_chart</b>（image_id）；都填只保留模板。</span></div>`
 const stat=`<div class="tpSums"><span><small>平台模板（当前范围）</small> <b>${inScopeCharts.length}</b></span><span><small>已设类目默认</small> <b>${inScopeCharts.filter(x=>x.isDefault).length}</b></span><span><small>已被草稿引用</small> <b>${inScopeCharts.reduce((n,x)=>n+scUsedBy(x.id),0)}</b></span><span><small>可用模板尺码表的店铺</small> <b>${stores.filter(s=>scCanUseTemplate(s)&&scoped().includes(s)).length}</b></span></div>`
 const toolbar=tplSearchBar(filter+`<small>共 ${list.length} / ${inScopeCharts.length} 个平台模板 · 同步时间 ${esc(Object.values(db.scSync||{})[0]?.at||list[0]?.syncedAt||'—')}</small>`)
 const rows=list.map(x=>{
  const s=stores[x.shopIdx],lim=sizeChartLimit(x.categoryId,s),canTpl=lim.template
  const src=s.type==='本土店'?'Seller Center':'CBSC'
  return [`<div class="tpName"><b>${esc(x.name)}</b><div class="tpMeta"><code>size_chart_id ${x.sizeChartId}</code><span class="tagTag">平台同步</span><span>同步 ${esc((x.syncedAt||'—').slice(5,16))}</span></div></div>`,`${storeLabel(s)}<small>${s.code} · ${esc(s.type)}${s.upgraded?' · 已升级 CNSC':' · 未升级'}${s.merchantId?' · merchant '+s.merchantId:' · shop '+s.shopId}</small>`,`${esc(x.categoryName)}<br><small>category_id ${x.categoryId} · ${lim.mandatory?'<b class="danger">尺码表必填（size_chart_mandatory=true）</b>':'选填（size_chart_mandatory=false）'} · 来源 ${src}</small>`,`${esc((x.metrics||[]).join(' / '))}（${esc(x.unit)}）<br><small>${x.rows.length} 个尺码行</small>`,canTpl?(x.isDefault?'<span class="status">类目默认</span>':'<span class="muted">—</span>'):'<small class="muted">未升级店铺仅支持图片 size_chart</small>',`<span class="tpNum">${scUsedBy(x.id)} 份</span>`,`<div class="tpActs">${btn('查看','scView',x.id,'primary')}${canTpl?(x.isDefault?btn('取消默认','scDefault',x.id):btn('设为类目默认','scDefault',x.id)):'<span class="muted">改用图片 size_chart</span>'}</div>`]
 })
 return stat+tpNote(banner)+toolbar+(rows.length?tplPanel(['尺码表模板 / 同步时间','站点 / 店铺','类目 · 是否必填','度量项 · 尺码行','类目默认','被引用','操作'],rows):empty('当前范围暂无平台尺码表模板。点右上角「同步平台尺码表」模拟调用 global_product.get_size_chart_list。'))
}
function scViewModal(id){
 const x=db.sizeCharts.find(v=>v.id===id);if(!x)return
 const s=stores[x.shopIdx],lim=sizeChartLimit(x.categoryId,s),isLocal=s.type==='本土店'
 modal('平台尺码表模板 · '+esc(x.name),
  `<div class="tlMeta"><span>size_chart_id <b>${x.sizeChartId}</b></span><span>category_id <b>${x.categoryId}</b></span><span>${esc(s.code)} · ${esc(s.name)}</span><span>单位 <b>${esc(x.unit)}</b></span></div>
   <div class="apiBanner"><b>${s.upgraded?'global_product.get_size_chart_list / get_size_chart_detail':'product.get_size_chart_list（本地店铺）'}</b><span>${s.upgraded?'调用方：merchant 级 access_token（merchant '+(s.merchantId||'')+'）；':'调用方：shop 级 access_token（shop '+(s.shopId||'')+'）；'}入参 category_id=${x.categoryId}，size_chart_id=${x.sizeChartId}。模板在卖家中心创建，API 只读。</span></div>
   <div class="wrap"><table class="skuTable"><thead><tr><th>尺码</th>${(x.metrics||[]).map(m=>`<th>${esc(m)}（${esc(x.unit)}）</th>`).join('')}</tr></thead><tbody>${x.rows.map(r=>`<tr>${r.map((c,i)=>i===0?`<td><b>${esc(c)}</b></td>`:`<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
   <p class="hintTxt">给商品设置尺码表（size_chart_info）：${lim.template?`${s.type==='本土店'?'本店为本土店':'本店已升级 CNSC（跨境，走 global_product，模板来自 CBSC）'} → 可在编辑商品「销售资料 → 尺码表」选模板（写 size_chart_id=${x.sizeChartId}），或勾选「设为类目默认」让该类目草稿自动带出。`:`本店未升级 CNSC（走 product.add_item）→ 按 product.add_item 文档 size_chart_id 仅本地店铺可设，请用图片尺码表 size_chart（image_id）；本模板仅作参考。`}类目必填（size_chart_mandatory）= ${lim.mandatory?'true，缺尺码表发布会失败':'false'}；都填时只保留模板尺码表。</p>
   <div class="actions">${lim.template&&!x.isDefault?btn('设为类目默认','scDefault',x.id,'primary'):''}${btn('关闭','draftCancel')}</div>`,true)
}
// ============ 商品模板：类目级完整商品表单（本地模板，字段与「采集箱 → 编辑商品」同源，保存不做校验） ============
let tplDraft=null
// 商品模板表单里就地新建 / 编辑物流 / 定价模板时记下返回目标（保存 / 取消后回到商品模板表单并保留已填内容）
let tplInlineBack=null
let tplInlineScroll=0,tplKeepScroll=false
// 把商品模板表单当前已填内容收回 editing（readDraftForm 不读模板名称 / 引用槽 / 适用店铺）
function tplFormSnap(){
 if(!editing||!editing._tpl)return
 readDraftForm()
 const t=editing._tpl,nm=dialog.querySelector('#tplName')
 if(nm)t.name=nm.value
 const rl=dialog.querySelector('#tplRefLogi'),rp=dialog.querySelector('#tplRefPrice'),rs=dialog.querySelector('#tplRefSc')
 if(rl)t.logisticsTplId=rl.value
 if(rp)t.pricingTplId=rp.value
 if(rs){const v=rs.value;t.sizeChartRef=null
  if(v.startsWith('sc:')){const sc=db.sizeCharts.find(x=>x.id===v.slice(3));if(sc)t.sizeChartRef={type:'platform',scId:sc.id,sizeChartId:sc.sizeChartId,name:sc.name,categoryId:sc.categoryId}}
  else if(v.startsWith('img:'))t.sizeChartRef={type:'image',assetId:v.slice(4)}}
 t.scope.shopIdxs=[...dialog.querySelectorAll('.tplShopChk:checked')].map(el=>+el.value)
}
// 模板 → 伪草稿：复用采集箱编辑表单的字段组件与 readDraftForm（图片/视频/SKU 规格图不入模板）
function tplToEditing(t){
 const sc=t.scope||{}
 return {_tpl:{id:t.id||null,isNew:!!t._new,name:t.name||'',status:t.status||'active',version:t.version||1,scope:{categoryId:sc.categoryId||null,shopIdxs:[...(sc.shopIdxs||[])]},logisticsTplId:t.logisticsTplId||'',pricingTplId:t.pricingTplId||'',sizeChartRef:t.sizeChartRef?JSON.parse(JSON.stringify(t.sizeChartRef)):null},
  id:t.id||'',type:'standard',shopIdx:null,name:t.title||'',categoryId:sc.categoryId||null,categoryName:sc.categoryName||'',brand:t.brand||'',description:t.description||'',
  attributes:JSON.parse(JSON.stringify(t.attributes||{})),tier:JSON.parse(JSON.stringify(t.tier||[])),
  models:JSON.parse(JSON.stringify((t.models&&t.models.length)?t.models:[{globalModelId:null,label:'默认',tiers:[],sku:'',price:0,stock:0,cost:0}])),
  weight:t.weight||0,dim:t.dim?{...t.dim}:null,daysToShip:t.daysToShip||0,condition:t.condition||'NEW',warranty:t.warranty??0,origin:t.origin||'',remark:t.remark||''}
}
function openTplEditor(t,isNew){
 tplDraft=null;tplInlineBack=null
 catPick={open:false};attrOpen=false;formScrollTop=0
 editing=tplToEditing(t)
 if(isNew)editing._tpl.isNew=true
 return openDraftForm()
}
// 商品模板表单（模板模式）：5 段 + 适用店铺；无必填校验 / 预检 / 发布按钮，底栏只有「取消 / 保存模板」
function renderTplForm(errors){
 const d=editing,t=d._tpl
 const brandOpts=[''].concat(brands.map(b=>b.name))
 const attrs=attrVisible(categoryAttrs[d.categoryId]||[],d.attributes)
 const steps=[['secBasic','基本信息','模板名称 · 类目 · 标题 · 描述'],['secAttr','商品属性','按类目展示的必填 / 选填属性'],['secSale','销售资料','品牌 · 规格 · SKU 预设'],['secShip','引用模板','引用物流 / 定价 / 尺码表模板'],['secOther','其他','保存状况 · 保修期 · 产地 · 货号']]
 const shopChk=stores.map(s=>`<label class="pick"><input type="checkbox" class="tplShopChk" value="${s.i}" ${t.scope.shopIdxs.includes(s.i)?'checked':''}><span>${esc(s.name)}</span><small>${s.code} · ${esc(s.type)}${s.upgraded?' · 已升级 CNSC':' · 未升级'}${s.merchantId?' · '+s.merchantId:''}</small></label>`).join('')
 const html=`<div class="dfHead">
   <div class="dfTitle"><h3>${t.isNew?'新建':'编辑'} · 商品模板${t.isNew?'':'「'+esc(t.name)+'」v'+(t.version||1)}</h3><span class="dfId">${t.id||'新模板'}</span><small>类目级商品骨架 · 本地模板（Shopee 无模板级 API）· 字段与「采集箱 → 编辑商品」一致，保存不校验，套用只写草稿字段</small></div>
   <button class="dfClose" data-action="close" aria-label="关闭">${icon('X',18)}</button>
  </div>
  <div class="dfBody">
   <nav class="dfSteps">${(()=>{const fl=draftStepFlags(d);return steps.map((s,i)=>`<button type="button" class="dfStep ${i===0?'on':''} ${fl[s[0]]?'stepOk':'stepBad'}" data-act="formStep" data-key="${s[0]}"><i>${i+1}</i><div><b>${s[1]}</b><small>${s[2]}</small></div><em class="stepMark" title="${fl[s[0]]?'该步骤已完善':'该步骤有必填项未完成'}">${fl[s[0]]?'✓':'!'}</em></button>`).join('')})()}
    <div class="dfStepNav">${btn('上一步','formStepPrev')}${btn('下一步','formStepNext','','primary')}</div>
    <div class="dfStepNote">${icon('Layers',15)}<span>模板只保存商品字段骨架：类目 / 标题 / 描述 / 类目属性 / 品牌 / 规格 / SKU 预设 / 重量 / 包裹尺寸 / 发货天数 / 保存状况 / 保修期 / 产地 / 货号；图片与视频属于商品实例资源，不写入模板。</span></div>
   </nav>
   <div class="dfMain">
    ${errors&&errors.length?`<div class="formErr"><b>预检未通过，还有 ${errors.length} 项需要修正（点击直接跳到对应步骤）：</b><ul>${errors.map(e=>`<li>${e}</li>`).join('')}</ul></div>`:''}
    <div class="apiBanner"><b>商品模板 · 类目级商品骨架（本地模板，保存不调用 Shopee API）</b><span>作用域 = 适用类目 × 适用店铺；套用前先看差异预览（仅补空白 / 覆盖已填），只写回本机草稿字段；真正提交仍走 <b>global_product.add_global_item / update_global_item / product.update_item</b>。</span></div>
    <section class="dfSec" id="secBasic">
     <div class="dfSecHead"><span class="dfNo">1</span><div><h4>基本信息</h4><small>模板名称 / 适用类目 / 商品名称 / 商品描述；类目决定下方属性与规格维度</small></div></div>
     <div class="fGrid">
      <div class="fld"><span class="fLbl">模板名称 <em>*</em></span><input id="tplName" maxlength="40" value="${esc(t.name)}" placeholder="如 蓝牙耳机 · 跨境标准模板"></div>
      <div class="fld catFld"><span class="fLbl">适用类目 <span class="fCnt">选填 · 不选 = 不限类目</span></span>${catPickerHTML(d.categoryId,'不选 = 不限类目（任意类目通用）；选定后属性 / 规格仅对同类目草稿生效')}</div>
      <div class="fld fFull"><span class="fLbl">商品名称 <span class="fCnt">参考预填 · 套用时按覆盖模式写入草稿标题 · ≤120</span></span><input id="dName" maxlength="120" value="${esc(d.name||'')}" placeholder="可留空；如 POD 定制保温杯 450ml"></div>
      <div class="fld fFull"><span class="fLbl">商品描述 <span class="fCnt">参考预填 · 套用时按覆盖模式写入草稿描述 · ≤3000</span></span><textarea id="dDesc" maxlength="3000" rows="4" placeholder="商品卖点、规格参数、包装清单、售后说明">${esc(d.description||'')}</textarea></div>
      <div class="fld fFull"><span class="fLbl">商品图片 / 商品视频 <span class="fCnt">商品实例资源 · 不写入模板</span></span><div class="tplNoMedia">图片（media.upload_image → image_id）与视频（media.upload_video → video_id）属于每个商品自己的素材，模板不保存也不套用；套用后在商品编辑页自行上传。</div></div>
     </div>
    </section>
    <section class="dfSec" id="secAttr">
     <div class="dfSecHead"><span class="dfNo">2</span><div><h4>商品属性</h4><small>属性随叶子类目不同而不同（get_attributes）；带 * 为平台必填，但模板保存不做校验，仅作为套用到同类目草稿时的预设值</small></div></div>
     ${d.categoryId?attrsHTML(d,attrs,attrOpen):'<p class="hintTxt">请先在上方选择叶子类目，选定后自动加载该类目的属性。</p>'}
    </section>
    <section class="dfSec" id="secSale">
     <div class="dfSecHead"><span class="dfNo">3</span><div><h4>销售资料</h4><small>品牌 / 规格 tier_variation / SKU 预设；套用后写回同类目草稿，SKU 价格与库存可在草稿中再改</small></div></div>
     <div class="fGrid">
      <div class="fld"><span class="fLbl">品牌<span class="fCnt">brand_id</span></span><select id="dBrand">${brandOpts.map(b=>{const bd=brands.find(x=>x.name===b);return `<option value="${esc(b)}" ${d.brand===b?'selected':''}>${esc(b||'未选择')}${bd?'（brand_id '+bd.id+'）':''}</option>`}).join('')}</select></div>
     </div>
     ${tierHTML(d)}
     ${modelsHTML(d)}
    </section>
    <section class="dfSec" id="secShip">
     <div class="dfSecHead"><span class="dfNo">4</span><div><h4>引用模板（物流 / 定价 / 尺码表）</h4><small>商品模板只存引用，不存副本：改一次被引用的模板，所有引用它的商品模板同步生效；套用时再展开到草稿</small></div></div>
     <div class="apiBanner"><b>引用关系 · 本地模板组合（Shopee 无模板级 API）</b><span>物流模板 = 重量 weight / 包裹尺寸 dimension / 发货天数 days_to_ship；定价模板 = 按 SKU 采购成本算全球价（CNY）；尺码表 = 平台尺码表模板（size_chart_id，只读同步，需在 CBSC / 卖家中心创建）或素材库图片（size_chart）。留「不使用」表示该区块不随本模板套用。</span></div>
     <div class="fGrid">
      <div class="fld"><span class="fLbl">物流模板引用<span class="fCnt">weight · dimension · days_to_ship</span></span>
       <div class="tplRefRow"><select id="tplRefLogi"><option value="">不使用物流模板（套用时跳过物流区块）</option>${db.templates.filter(x=>x.type==='logistics').map(x=>`<option value="${x.id}" ${t.logisticsTplId===x.id?'selected':''}>${esc(x.name)} · ${esc(tplSummary(x))}${x.status==='disabled'?'（已停用）':''}</option>`).join('')}</select>${btn('编辑','tplInlineEdit','logistics')}${btn('＋ 新建','tplInlineNew','logistics')}</div>
       <small class="hintTxt">「编辑」针对当前选中的物流模板；「＋ 新建」就地新建一份并自动引用本模板，保存后回到这里。</small></div>
      <div class="fld"><span class="fLbl">定价模板引用<span class="fCnt">pricingFormula · 按 SKU 成本算全球价</span></span>
       <div class="tplRefRow"><select id="tplRefPrice"><option value="">不使用定价模板（套用时跳过定价区块）</option>${db.templates.filter(x=>x.type==='pricing').map(x=>`<option value="${x.id}" ${t.pricingTplId===x.id?'selected':''}>${esc(x.name)} · ${esc(tplSummary(x))}${x.status==='disabled'?'（已停用）':''}</option>`).join('')}</select>${t.pricingTplId?btn('试算','tplCalcRef',t.pricingTplId):''}${btn('编辑','tplInlineEdit','pricing')}${btn('＋ 新建','tplInlineNew','pricing')}</div>
       <small class="hintTxt">套用时逐 SKU 取采购成本（SKU 成本优先，其次来源成本）计算全球价；无成本的 SKU 跳过并提示。</small></div>
      <div class="fld"><span class="fLbl">尺码表引用<span class="fCnt">size_chart_info</span></span>
       <select id="tplRefSc"><option value="">不引用尺码表</option>
        <optgroup label="平台尺码表模板（size_chart_id · 只读同步）">${db.sizeCharts.map(x=>`<option value="sc:${x.id}" ${t.sizeChartRef&&t.sizeChartRef.type==='platform'&&t.sizeChartRef.scId===x.id?'selected':''}>${esc(x.name)} · size_chart_id ${x.sizeChartId} · ${esc(x.categoryName)}</option>`).join('')}</optgroup>
        <optgroup label="图片尺码表（size_chart · 素材库图片）">${mediaAssets.filter(a=>a.type==='image').map(a=>`<option value="img:${a.id}" ${t.sizeChartRef&&t.sizeChartRef.type==='image'&&t.sizeChartRef.assetId===a.id?'selected':''}>图片：${esc(a.name)}（${esc(a.lib)}）</option>`).join('')}</optgroup>
       </select>
       <small class="hintTxt">套用时按草稿类目与店铺能力校验：已升级 CNSC / 本土店可用平台模板 size_chart_id；未升级跨境店仅支持图片 size_chart，不满足则跳过该区块。</small></div>
     </div>
    </section>
    <section class="dfSec" id="secOther">
     <div class="dfSecHead"><span class="dfNo">5</span><div><h4>其他</h4><small>商品保存状况 condition / 保修期 warranty / 产地 origin / 货号 item_sku 前缀（选填）</small></div></div>
     <div class="fGrid">
      <div class="fld"><span class="fLbl">商品保存状况</span><select id="dCond">${[['NEW','全新'],['USED','二手']].map(([v,l])=>`<option value="${v}" ${d.condition===v?'selected':''}>${l}</option>`).join('')}</select></div>
      <div class="fld"><span class="fLbl">保修期</span><div class="unitIn"><input id="dWarranty" type="number" min="0" step="1" value="${d.warranty??''}" placeholder="如 12"><span>个月</span></div></div>
      <div class="fld"><span class="fLbl">产地</span><input id="dOrigin" value="${esc(d.origin||'')}" placeholder="如 中国"></div>
      <div class="fld"><span class="fLbl">全球商品货号 <span class="fCnt">选填 · 内部可见</span></span><input id="dRemark" value="${esc(d.remark||'')}" placeholder="如 HX-EAR-001"></div>
     </div>
    </section>
    <section class="dfSec" id="secScope">
     <div class="dfSecHead"><span class="dfNo">6</span><div><h4>适用店铺</h4><small>不勾选 = 全部店铺；勾选后只有这些店铺的草稿可套用（草稿目标店铺需命中其一）</small></div></div>
     <div class="pickGroup">${shopChk}</div>
    </section>
   </div>
  </div>
  <div class="dfFoot">
   <div class="dfPfSum"><span class="pfChip plain">本地模板 · 保存不校验 · 套用只写草稿字段</span></div>
   <div class="actions">${btn('取消','tplEditCancel')}<button class="primary" data-act="tplFormSave">保存模板</button></div>
  </div>`
 const prev=dialog.querySelector('.dfMain');if(prev&&dialog.classList.contains('draftFormDlg')&&!tplKeepScroll)formScrollTop=prev.scrollTop
 openFormDlg(html)
 const m=dialog.querySelector('.dfMain');if(m)m.scrollTop=formScrollTop
 tplKeepScroll=false
 if(d&&d._jump){const j=d._jump;delete d._jump;const jsec=document.getElementById(j);if(jsec){dialog.querySelectorAll('.dfStep').forEach(b=>b.classList.toggle('on',b.dataset.key===j));jsec.scrollIntoView({block:'start'})}}
}
// 保存商品模板：只要求模板名称（模板身份），类目 / 属性 / 规格 / SKU 预设均选填，不做发布校验
function saveTplForm(){
 const t=editing&&editing._tpl;if(!t)return
 const nm=(dialog.querySelector('#tplName')?.value||'').trim()
 const errs=[]
 if(!nm)errs.push('模板名称（必填）')
 if(errs.length)return openDraftForm(errs)
 readDraftForm()
 const shopIdxs=[...dialog.querySelectorAll('.tplShopChk:checked')].map(el=>+el.value)
 const tiers=(editing.tier||[]).filter(x=>x.name&&x.options&&x.options.length)
 const attrs=Object.keys(editing.attributes||{}).length?editing.attributes:null
 const isNew=!!t.isNew
 const rec=isNew?{id:t.id,type:'product',schema:2,status:t.status||'active',version:1}:db.templates.find(x=>x.id===t.id)
 if(!rec)return
 const logiId=dialog.querySelector('#tplRefLogi')?.value||''
 const priceId=dialog.querySelector('#tplRefPrice')?.value||''
 const scVal=dialog.querySelector('#tplRefSc')?.value||''
 let scRef=null
 if(scVal.startsWith('sc:')){const sc=db.sizeCharts.find(x=>x.id===scVal.slice(3));if(sc)scRef={type:'platform',scId:sc.id,sizeChartId:sc.sizeChartId,name:sc.name,categoryId:sc.categoryId}}
 else if(scVal.startsWith('img:')){scRef={type:'image',assetId:scVal.slice(4)}}
 Object.assign(rec,{name:nm,scope:{categoryId:editing.categoryId||null,categoryName:editing.categoryId?catPath(editing.categoryId):'不限类目',shopIdxs},
  title:(editing.name||'').trim(),description:(editing.description||'').trim(),brand:editing.brand==='未选择'?'':editing.brand,
  condition:editing.condition||'NEW',warranty:+editing.warranty||0,origin:(editing.origin||'').trim(),remark:(editing.remark||'').trim(),
  attributes:attrs,tier:tiers.length?tiers:null,models:JSON.parse(JSON.stringify(editing.models||[])),
  logisticsTplId:logiId||null,pricingTplId:priceId||null,sizeChartRef:scRef,schema:2,
  updatedAt:nowStr(),by:state.user})
 if(!isNew)rec.version=(rec.version||0)+1
 delete rec._new
 if(isNew)db.templates.unshift(rec)
 tplDraft=null;editing=null;dialog.close()
 log(shopIdxs[0]??(scoped()[0]?.i??0),'保存商品模板「'+nm+'」v'+rec.version+'（'+catPath(rec.scope.categoryId)+' · 本地模板）')
 save();notify('已保存商品模板「'+nm+'」v'+rec.version);return render()
}
// 模板编辑器（物流 / 定价 · 新建 / 编辑）：与商品模板、采集箱同一套 df 全屏分段表单（左侧步骤锚点 + 右侧分段 + 底栏保存）
function tplSubEditor(t,isNew){
 const ty=t.type,n=(v,d)=>(v==null||v==='')?d:+v
 const shopChk=stores.map(s=>`<label class="pick"><input type="checkbox" class="tplShopChk" value="${s.i}" ${tplShopIdxs(t).includes(s.i)?'checked':''}><span>${esc(s.name)}</span><small>${s.code} · ${esc(s.type)}${s.upgraded?' · 已升级 CNSC':''}${s.merchantId?' · '+s.merchantId:''}</small></label>`).join('')
 const catSel=`<select id="tplCat"><option value="">不限类目（任意类目通用）</option>${catLeaves().map(c=>`<option value="${c.id}" ${t.scope?.categoryId===c.id?'selected':''}>${esc(c.path)}（${c.id}）</option>`).join('')}</select>`
 const shopSec=`<div class="fld" style="margin-top:16px"><span class="fLbl">适用店铺 <span class="fCnt">不勾选 = 全部店铺；勾选后只有这些店铺的草稿可套用</span></span><div class="pickGroup">${shopChk}</div></div>`
 let steps,secs,note
 if(ty==='logistics'){
  steps=[['tsBasic','基本信息','模板名称 · 适用类目'],['tsShip','重量与尺寸','重量 · 包裹尺寸 · 发货天数'],['tsNote','说明与适用范围','内部说明 · 适用店铺']]
  note='物流模板只保存商品侧运费字段：重量 weight / 包裹尺寸 dimension / 发货天数 days_to_ship；物流渠道与货到付款在店铺商品里单独设置。'
  secs=`<section class="dfSec" id="tsBasic">
    <div class="dfSecHead"><span class="dfNo">1</span><div><h4>基本信息</h4><small>模板名称与适用类目；不选类目 = 任意类目通用，选定后只有同类目（含子类目）草稿可套用</small></div></div>
    <div class="fGrid">
     <div class="fld"><span class="fLbl">模板名称 <em>*</em></span><input id="tplName" maxlength="40" value="${esc(t.name||'')}" placeholder="如 轻小件 · 标准跨境物流参数"></div>
     <div class="fld"><span class="fLbl">适用类目 <span class="fCnt">草稿类目须命中才可套用</span></span>${catSel}</div>
    </div>
   </section>
   <section class="dfSec" id="tsShip">
    <div class="dfSecHead"><span class="dfNo">2</span><div><h4>重量与尺寸</h4><small>套用时写入草稿 / 引用它的商品模板：weight / dimension / days_to_ship</small></div></div>
    <div class="fGrid f3">
     <div class="fld"><span class="fLbl">重量 <em>*</em><span class="fCnt">weight · 0–100</span></span><div class="unitIn"><input id="tplWeight" type="number" min="0.01" max="100" step="0.01" value="${t.weight||''}" placeholder="如 0.3"><span>kg</span></div></div>
     <div class="fld"><span class="fLbl">发货天数 <em>*</em><span class="fCnt">days_to_ship · 1–10</span></span><div class="unitIn"><input id="tplDays" type="number" min="1" max="10" step="1" value="${t.daysToShip||''}" placeholder="如 2"><span>天</span></div></div>
    </div>
    <div class="fld" style="margin-top:16px"><span class="fLbl">包裹尺寸大小 <span class="fCnt">宽 × 长 × 高（整数，cm）· 选填，三项全空则模板不写 dimension</span></span>
     <div class="dimRow">
      <div class="unitIn"><input id="tplDimW" type="number" min="1" max="200" step="1" value="${t.dim?.w||''}" placeholder="宽 (整数)"><span>cm</span></div><b>×</b>
      <div class="unitIn"><input id="tplDimL" type="number" min="1" max="200" step="1" value="${t.dim?.l||''}" placeholder="长 (整数)"><span>cm</span></div><b>×</b>
      <div class="unitIn"><input id="tplDimH" type="number" min="1" max="200" step="1" value="${t.dim?.h||''}" placeholder="高 (整数)"><span>cm</span></div>
     </div>
    </div>
   </section>
   <section class="dfSec" id="tsNote">
    <div class="dfSecHead"><span class="dfNo">3</span><div><h4>说明与适用范围</h4><small>说明仅内部可见；适用范围决定哪些店铺的草稿能套用该模板</small></div></div>
    <div class="fGrid"><div class="fld fFull"><span class="fLbl">说明 <span class="fCnt">仅内部可见 · ≤80</span></span><input id="tplNote" maxlength="80" value="${esc(t.note||'')}" placeholder="如 轻小件 ≤0.5kg"></div></div>
    ${shopSec}
   </section>`
 }else{
  const fm=pricingFormula(t)
  steps=[['tsBasic','基本信息','模板名称 · 内部说明'],['tsCost','成本项','采购成本 · 运费 · 包装 · 头程'],['tsRate','平台费用率','佣金 · 交易 · 服务 · 广告'],['tsProfit','利润与取整','利润方式 · 目标值 · 折扣预留 · 取整'],['tsScope','适用范围','公式预览 · 适用店铺']]
  note='定价模板只保存公式参数（不保存商品售价）；套用时逐 SKU 取采购成本计算全球价（CNY）。'
  secs=`<section class="dfSec" id="tsBasic">
    <div class="dfSecHead"><span class="dfNo">1</span><div><h4>基本信息</h4><small>模板名称与内部说明；定价模板对所有类目生效，不设适用类目</small></div></div>
    <div class="fGrid">
     <div class="fld"><span class="fLbl">模板名称 <em>*</em></span><input id="tplName" maxlength="40" value="${esc(t.name||'')}" placeholder="如 数码小件 · 标准跨境定价"></div>
     <div class="fld"><span class="fLbl">说明 <span class="fCnt">仅内部可见 · ≤80</span></span><input id="tplNote" maxlength="80" value="${esc(t.note||'')}" placeholder="如 数码小件通用定价"></div>
    </div>
   </section>
   <section class="dfSec" id="tsCost">
    <div class="dfSecHead"><span class="dfNo">2</span><div><h4>成本项（CNY）</h4><small>采购成本默认值 = 0 时取各 SKU 自己的采购成本；国内运费 / 包装耗材 / 头程为每个 SKU 的固定加价</small></div></div>
    <div class="fGrid f4">
     <div class="fld"><span class="fLbl">采购成本默认</span><div class="unitIn"><span>¥</span><input id="tplCost" type="number" min="0" step="0.01" value="${t.cost||''}" placeholder="0 = 取 SKU 成本"></div></div>
     <div class="fld"><span class="fLbl">国内运费</span><div class="unitIn"><span>¥</span><input id="tplDomShip" type="number" min="0" step="0.01" value="${n(t.domesticShip,'')}" placeholder="如 2"></div></div>
     <div class="fld"><span class="fLbl">包装耗材</span><div class="unitIn"><span>¥</span><input id="tplPack" type="number" min="0" step="0.01" value="${n(t.packaging,'')}" placeholder="如 1"></div></div>
     <div class="fld"><span class="fLbl">头程 / 跨境藏价</span><div class="unitIn"><span>¥</span><input id="tplFirstLeg" type="number" min="0" step="0.01" value="${n(t.firstLeg,'')}" placeholder="如 0"></div></div>
    </div>
   </section>
   <section class="dfSec" id="tsRate">
    <div class="dfSecHead"><span class="dfNo">3</span><div><h4>平台费用率（%）</h4><small>默认取演示费率，可按店铺实际覆盖；费率 + 折扣预留 + 目标毛利合计需小于 95%</small></div></div>
    <div class="fGrid f4">
     <div class="fld"><span class="fLbl">平台佣金</span><div class="unitIn"><input id="tplComm" type="number" min="0" max="90" step="0.1" value="${n(t.commissionPct,12)}"><span>%</span></div></div>
     <div class="fld"><span class="fLbl">交易手续费</span><div class="unitIn"><input id="tplTxn" type="number" min="0" max="90" step="0.1" value="${n(t.txnPct,2)}"><span>%</span></div></div>
     <div class="fld"><span class="fLbl">服务费</span><div class="unitIn"><input id="tplSvc" type="number" min="0" max="90" step="0.1" value="${n(t.servicePct,2.5)}"><span>%</span></div></div>
     <div class="fld"><span class="fLbl">广告 / 营销预留</span><div class="unitIn"><input id="tplAds" type="number" min="0" max="90" step="0.1" value="${n(t.adsPct,0)}"><span>%</span></div></div>
    </div>
   </section>
   <section class="dfSec" id="tsProfit">
    <div class="dfSecHead"><span class="dfNo">4</span><div><h4>利润与取整</h4><small>目标毛利按售价倒推，目标利润额按每 SKU 固定加价；折扣 / 活动预留计入分母</small></div></div>
    <div class="fGrid f4">
     <div class="fld"><span class="fLbl">利润方式</span><select id="tplProfitMode"><option value="margin" ${t.profitMode!=='amount'?'selected':''}>目标毛利率 %</option><option value="amount" ${t.profitMode==='amount'?'selected':''}>目标利润额 ¥</option></select></div>
     <div class="fld"><span class="fLbl">目标值</span><input id="tplProfitVal" type="number" min="0" step="0.1" value="${n(t.profitVal,'')}" placeholder="如 20"></div>
     <div class="fld"><span class="fLbl">折扣 / 活动预留</span><div class="unitIn"><input id="tplDisc" type="number" min="0" max="90" step="0.1" value="${n(t.discountPct,0)}"><span>%</span></div></div>
     <div class="fld"><span class="fLbl">取整方式</span><select id="tplRound">${[['2','保留 2 位小数'],['int','四舍五入取整'],['.99','尾数 .99'],['.90','尾数 .90']].map(([v,l])=>`<option value="${v}" ${(t.round||'2')===v?'selected':''}>${l}</option>`).join('')}</select></div>
    </div>
   </section>
   <section class="dfSec" id="tsScope">
    <div class="dfSecHead"><span class="dfNo">5</span><div><h4>公式预览与适用范围</h4><small>下方为当前保存值的公式预览；保存后可在列表点「试算」按采购成本看各站点换算价与平台费用估算</small></div></div>
    <div class="apiBanner"><b>全球价（CNY）= ${esc(fm.valid?fm.desc:'参数无效，请修正费率 / 毛利后保存')}</b><span>${t.note?esc(t.note):'说明仅内部可见；套用时逐 SKU 取采购成本计算全球价。'}</span></div>
    ${shopSec}
   </section>`
 }
 const html=`<div class="dfHead">
   <div class="dfTitle"><h3>${isNew?'新建':'编辑'} · ${TPL_TYPES[ty]}${isNew?'':'「'+esc(t.name)+'」v'+(t.version||1)}</h3><span class="dfId">${t.id}</span><small>本地模板（Shopee 无模板级 API）· ${ty==='logistics'?'只保存商品侧运费字段：重量 / 包裹尺寸 / 发货天数':'只保存定价公式参数；套用后写草稿 SKU 的全球价（CNY）'}</small></div>
   <button class="dfClose" data-action="close" aria-label="关闭">${icon('X',18)}</button>
  </div>
  <div class="dfBody">
   <nav class="dfSteps">${steps.map((s,i)=>`<button type="button" class="dfStep ${i===0?'on':''}" data-act="tplStep" data-key="${s[0]}"><i>${i+1}</i><div><b>${s[1]}</b><small>${s[2]}</small></div></button>`).join('')}
    <div class="dfStepNav">${btn('上一步','tplStepPrev')}${btn('下一步','tplStepNext','','primary')}</div>
    <div class="dfStepNote">${icon('Layers',15)}<span>${note}</span></div>
   </nav>
   <div class="dfMain">${secs}</div>
  </div>
  <div class="dfFoot">
   <div class="dfPfSum"><span class="pfChip plain">本地模板 · 保存后立即生效</span></div>
   <div class="actions">${btn('取消','tplEditCancel')}<button class="primary" data-act="tplEditSave" data-key="${t.id}">保存模板</button></div>
  </div>`
 openFormDlg(html)
}
function pricingCalcHTML(t,cost){
 cost=+cost||0
 const fm=pricingFormula(t),cny=fm.calc(cost)
 if(!fm.valid)return '<div class="tlMeta"><span class="danger">定价模板参数无效：费率和 + 目标毛利 / 折扣预留需小于 95%（或加价倍数需大于 0），请先编辑模板。</span></div>'
 const rows=stores.map(s=>{
  const cur=siteCurrency[s.code],p=cnyToLocal(cny,s.code),ok=p>=s.priceLimit[0]&&p<=s.priceLimit[1]
  const meta=siteMeta[s.code]||{comm:.12},fee=p*(meta.comm+platformRates.txn+platformRates.service)
  return [`${s.code} · ${esc(s.name)}`,fmtCur(p,cur),fmtCur(fee,cur)+(cost>0?`<small>（采购 ¥${cost.toFixed(2)}）</small>`:''),ok?'<span class="status">在 price_limit 内</span>':`<span class="status warn">超出 price_limit（${fmtPriceRange(s)}）</span>`]
 })
 return `<div class="tlMeta"><span>采购成本 <b>¥${cost.toFixed(2)}</b></span><span>全球价（CNY） <b>¥${cny}</b></span><span>公式 ${esc(fm.desc)}</span></div>${table(['站点 / 店铺','换算售价','平台费用估算（佣金 + 交易 2% + 服务 2.5%）','price_limit 校验'],rows)}`
}
function pricingCalcModal(id,back){
 const t=db.templates.find(x=>x.id===id);if(!t)return
 modal('定价试算 · '+esc(t.name),
  `<p><small>本地模板，不调用 Shopee 接口；套用后改写草稿 SKU 的全球价（CNY）。公式与费率取自模板设置；站点价 = 全球价 × 固定演示汇率（demo 仅作参考，实际以 Shopee 结算为准）。</small></p>
   <label>采购成本（CNY）<input id="calcCost" type="number" min="0" step="0.01" data-calc="${t.id}" value="${products[0]?.cost||30}"></label>
   <div id="calcOut">${pricingCalcHTML(t,products[0]?.cost||30)}</div>
   <p class="hintTxt">平台费用按站点费率估算（siteMeta 佣金 + platformRates 交易 / 服务费），仅作定价参考；实际利润以财务模块核销为准。</p>
   <div class="actions">${btn('关闭',back?'tplCalcBack':'draftCancel')}</div>`,true)
}
// 发布记录顶部迷你折线：近 7 天发布任务数，可按「按天 / 按人」切换视角
function publishChart(){
 if(typeof adChart!=='function')return ''
 const base=db.publishTasks.filter(t=>scoped().some(s=>s.i===t.shopIdx))
 const mode=state.tkChart==='user'?'user':'day'
 const dateOf=t=>String(t.createdAt||t.updatedAt||'').slice(0,10)
 const end=base.map(dateOf).filter(Boolean).sort().pop()||new Date().toISOString().slice(0,10)
 const [ey,em,ed]=end.split('-').map(Number),days=[]
 for(let i=6;i>=0;i--)days.push(new Date(Date.UTC(ey,em-1,ed-i)).toISOString().slice(0,10))
 const labels=days.map(d=>d.slice(5).replace('-','/'))
 const cnt=(pred,d)=>base.filter(t=>dateOf(t)===d&&pred(t)).length
 let series
 if(mode==='user'){
  const colors=['#5b4bdb','#16a36a','#e09a2b','#3182d6']
  const ops=[...new Set(base.map(t=>t.operator||'u1'))]
  series=ops.map((op,i)=>({name:userName(op),color:colors[i%colors.length],type:'line',area:i===0,values:days.map(d=>cnt(t=>(t.operator||'u1')===op,d))}))
 }else{
  series=[{name:'发布任务数',color:'#5b4bdb',type:'line',area:true,values:days.map(d=>cnt(()=>true,d))}]
 }
 const chart=adChart({w:680,height:104,aria:'发布量趋势 · 近 7 天',gid:'tk',yFmt:v=>String(Math.round(v)),labels,series})
 return `<div class="tkChartBox"><div class="tkChartHead"><span>${mode==='user'?'各发布人每日发布量 · 近 7 天':'发布量 · 近 7 天'}</span><div class="tkChartSeg"><button type="button" class="${mode==='day'?'on':''}" data-act="tkChart" data-key="day">按天</button><button type="button" class="${mode==='user'?'on':''}" data-act="tkChart" data-key="user">按人</button></div></div>${chart}</div>`
}
// —— 采集箱 / 在线商品 / 发布记录 / 模板管理 路由 ——
function merchandise(name){
 if(name==='采集箱')return draftBoxView()
 if(name==='发布记录'){
  const tab=state.tab||'全部'
  const base=db.publishTasks.filter(t=>scoped().some(s=>s.i===t.shopIdx))
  let list=[...base]
  const q=(state.q||'').toLowerCase()
  if(q)list=list.filter(t=>(t.taskId+t.productName+String(t.globalItemId||'')+String(t.itemId||'')+(t.failReason||'')+userName(t.operator||'')+stores[t.shopIdx].name).toLowerCase().includes(q))
  if(state.fShop)list=list.filter(t=>t.shopIdx===+state.fShop)
  if(state.fTaskPipe)list=list.filter(t=>taskPipeline(t)===state.fTaskPipe)
  if(state.fTaskType)list=list.filter(t=>taskTypeKey(t)===state.fTaskType)
  if(state.fTaskRange){const cut=Date.now()-(+state.fTaskRange)*86400000;list=list.filter(t=>parseLogTs(t.updatedAt||t.createdAt)>=cut)}
  list.sort((a,b)=>String(b.updatedAt||b.createdAt||'').localeCompare(String(a.updatedAt||a.createdAt||'')))
  const counts={全部:list.length,处理中:0,成功:0,失败:0,待核实:0}
  list.forEach(t=>{const g=['待发布','发布中'].includes(t.status)?'处理中':t.status;if(counts[g]!=null)counts[g]++})
  if(tab==='处理中')list=list.filter(t=>['待发布','发布中'].includes(t.status))
  else if(tab!=='全部')list=list.filter(t=>t.status===tab)
  // 勾选作用域 = 筛选后的全部任务（跨页保留）：切换状态 tab / 搜索 / 店铺筛选后不可见项自动剔除
  const {pg:tPg,pageCount:tPageCount,pageList:tPageList}=pageOf(list)
  const selection=pkTaskSelection(list,tPageList,taskPicked,shTaskPolicy)
  taskVisibleIds=selection.visible;taskPageIds=selection.pageIds;taskPicked=selection.picked
  const tSelN=taskPicked.size,tAll=tPageList.length&&tPageList.every(t=>taskPicked.has(t.taskId))
  const failedSel=selection.retry.length,pendSel=selection.query.length
  const tBulk=canPickRows()&&tSelN?`<div class="bulkDock"><small>已选 <b>${tSelN}</b> 项${tPageCount>1?'（跨页保留）':''}</small><span class="bulkSep"></span><button type="button" class="bulkBtn primary" data-act="taskBatchRetry">批量重新发布${failedSel?' ('+failedSel+')':''}</button><button type="button" class="bulkBtn" data-act="taskBatchQuery">批量重新查询结果${pendSel?' ('+pendSel+')':''}</button><button type="button" class="bulkBtn" data-act="taskBatchExport">批量导出</button><button type="button" class="bulkBtn ghost" data-act="taskClearPick">取消选择</button><small class="bulkHint">只重试失败、只重查待核实，不重复提交已成功店铺</small></div>`:''
  const rows=tPageList.map(t=>{
   const lbl=['待发布','发布中'].includes(t.status)?'处理中':t.status
   const dur=taskDuration(t),s=stores[t.shopIdx],ur=taskUserReason(t),stg=taskStage(t)
   const res=ur
    ?`<div>${stateTag(lbl)}${taskPipeline(t)==='global'?` <small class="muted">${esc(stg.label)}</small>`:''}</div><div class="reasonTxt">${esc(ur.text)}</div><button type="button" class="failLink" data-act="taskDetail" data-key="${t.taskId}">怎么处理 →</button>`
    :`<div>${stateTag(lbl)}</div>${t.itemId?`<div class="okId">item_id <b>${esc(t.itemId)}</b></div>`:''}`
   return [canPickRows()?`<input type="checkbox" data-tpick="${t.taskId}" ${taskPicked.has(t.taskId)?'checked':''} aria-label="选择任务${esc(t.taskId)}">`:'',
    `<span title="创建 ${esc(t.createdAt||'—')} · 更新 ${esc(t.updatedAt||'—')}">${esc(String(t.updatedAt||t.createdAt||'').slice(5,16))}</span><br><small>${dur!==''?dur+' 秒':''}</small>`,
    `<b>${t.taskId}</b><br><small>第 ${t.attempt||1} 次提交</small>`,
    `<b>${esc(t.productName)}</b><br>${pipelineTag(t)}<small>${esc(t.shopType||s?.type||'')}</small>`,
    `${esc(s?.name||'—')}<br><small>${esc(t.shopRegion||'')}${s?.code?' · '+esc(s.code):''}</small>`,
    `${esc(userName(t.operator||'u1'))}`,
    res,
    `<div class="tkActs">${t.status==='待核实'?btn('重新查询结果','taskQuery',t.taskId,'primary'):t.status==='失败'?btn(taskPipeline(t)==='global'&&t.globalItemId?'重新发布到该店':'重新发布','taskRetry',t.taskId,'primary'):''}${t.status==='成功'&&t.itemId?btn('查看商品','viewShopItem',t.shopIdx+':'+t.itemId):''}${btn('详情','taskDetail',t.taskId)}${getDraft(t.draftId)?btn('编辑资料','draftEdit',t.draftId):''}</div>`]
  })
  const tkTile=(k,l,n,c,cls='')=>`<button type="button" class="tkTile ${c} ${cls} ${tab===k?'on':''}" data-tab="${k}"><small>${l}</small><b>${n}</b></button>`
  const tkMain=tkTile('全部','全部任务',counts.全部,'all','tkTileMain')
  const tkGrid=[['处理中','warn'],['成功','ok'],['失败','bad'],['待核实','pend']].map(([k,c])=>tkTile(k,k,counts[k],c)).join('')
  const tkHead=`<div class="tkHead">
   <div class="tkHeadL"><h1>发布记录</h1><span class="tkSub">全球链路 = 创建全球商品 → 按店发布（create_publish_task 单店一次）· 第 2 步失败只补发该店，待核实先重查</span></div>
   <details class="tkInfo"><summary>口径说明</summary><div class="tkInfoBody">第 1 步 global_product.add_global_item 生成 global_item_id；第 2 步按店 create_publish_task（global_item_id + shop_id + shop_region）→ get_publish_task_result 得 item_id。第 2 步失败时全球商品已保留，重新发布只补发该店；待核实（RESULT_UNKNOWN）先重新查询再决定是否重发。列表只展示「发生了什么 + 怎么处理」，错误码等技术信息在详情里折叠查看。</div></details>
  </div>
  <div class="tkBand">${tkMain}<div class="tkGrid">${tkGrid}</div><div class="tkBandCh">${publishChart()}</div></div>
  <div class="tkFilters">
   <div class="tkSearch">${icon('Search',15)}<input class="q" data-q value="${esc(state.q)}" placeholder="搜索任务ID / 商品 / 全球商品ID"></div>
   ${selectFilter('fShop','店铺',stores.map(s=>[s.i,s.name]))}${selectFilter('fTaskPipe','链路',[['global','全球链路 · create_publish_task'],['product','普通链路 · product.add_item']])}${selectFilter('fTaskType','店铺类型',[['cnsc','跨境 · 已升级 CNSC'],['std','跨境 · 未升级'],['sip','SIP 店铺'],['local','本土店'],['3pf','3PF 本地仓'],['pff','PFF · 一店多运']])}${selectFilter('fTaskRange','时间范围',[['1','今天'],['7','近 7 天'],['30','近 30 天']])}${(state.q||state.fShop||state.fTaskPipe||state.fTaskType||state.fTaskRange||tab!=='全部')?`<button type="button" class="tkClear" data-act="clearFilters">清空筛选</button>`:''}
  </div>`
  return `<div class="tkWrap">${tkHead}${rows.length?`<div class="tkTable">${panel([canPickRows()?`<input type="checkbox" data-tpickall="1" ${tAll?'checked':''} aria-label="全选当前页">`:'','时间 / 耗时','任务ID / 次数','商品 / 链路','目标店铺 / 站点','发布人','结果 / 下一步','操作'],rows)}</div>`:empty('暂无发布任务记录。'+link('商品管理/采集箱','前往采集箱发布'))}${tBulk}${pagerHTML(list.length,tPg,tPageCount)}</div>`
 }
 if(name==='模板管理')return templateCenter()
 return onlineView()
}
// —— 全球商品管理面板：对已发布 MPSKU 的增（发布）/ 查（列表）/ 改（单店或全球同步）/ 删（单店或级联） ——
let gpCtx=null,gsPending=null,gpStockPending=null
function openGlobalDetail(id){
 const d=getDraft(id);if(!d)return
 gpCtx=id
 modal('全球商品 · '+esc(d.globalItemId||'未创建'),`<div data-gpdetail="${d.id}">${globalDetailHtml(d)}</div>`,true)
}
function globalDetailHtml(d){
 const pubs=(d.targets||[]).filter(t=>t.status==='成功'&&t.itemId)
 const failed=(d.targets||[]).filter(t=>['失败','待核实'].includes(t.status))
 const opts=eligibleTargets(d),can=opts.filter(o=>!o.disabled&&!shopPriceIssue(d,o.s))
 const tasks=db.publishTasks.filter(t=>t.draftId===d.id)
 const gprice=[...new Set(d.models.map(m=>m.price))]
 const gpriceTxt=fmtCur(Math.min(...gprice),'CNY')+(gprice.length>1?' – '+fmtCur(Math.max(...gprice),'CNY'):'')
 const pubRows=pubs.map(t=>{
  const s=stores[t.shopIdx],si=getShopItem(t.shopIdx,t.itemId),cur=siteCurrency[s.code]
  if(!si)return [`<b>${s.code}</b> · ${s.market}`,`item_id ${t.itemId}`,'—','—','<span class="muted">未同步</span>','—']
  const st=shopItemState(si)
  const priceLines=si.models.map(m=>{const g=globalModelOf(d,si,m),over=m.price<s.priceLimit[0]||m.price>s.priceLimit[1];return `<div class="skuMini"><b>${esc(m.label||'默认')}</b> <span class="${over?'danger':''}">${fmtCur(m.price,cur)}</span><small>${g?esc(g.globalModelId)+' → ':''}model ${m.modelId}${over?' · ⚠ 超 price_limit':''}</small></div>`}).join('')
  const stockLines=si.models.map(m=>{const g=globalModelOf(d,si,m);let vis=null,diff=false;if(g){vis=shopVisibleLocs(s,g);diff=Object.keys(vis).some(k=>vis[k]!==+(globalLocs(g)[k]??0))}const txt=vis?`${locTxt(vis)} = <b>${sumVals(vis)}</b>`:m.stock;return `<div class="skuMini"><b>${esc(m.label||'默认')}</b> <span class="${diff?'danger':''}">${txt}${diff?' · ⚠ 与全球商品该仓库存不一致，请到「改多仓库存」对齐':''}${m.ifSaleable===false?' · 不可售':''}</span>${g?`<small>${esc(g.globalModelId)}</small>`:''}</div>`}).join('')
  return [`<b>${s.code}</b> · ${s.market}<br>${storeLabel(s)}${kindTags(s)}`,
   `item_id <b>${si.itemId}</b><small>task ${t.taskId||'—'}</small>`,
   priceLines,
   stockLines,
   stateTag(st),
   `<div class="rowActions"><div class="raTop">${btn('改价','siPrice',t.shopIdx+':'+t.itemId,'primary')}${d.models.length?btn('改库存（共享同步）','globalStock',d.id):''}</div><div class="raSub">${btn('编辑信息','siEdit',t.shopIdx+':'+t.itemId)}<span class="dot">·</span>${btn(st==='下架'?'上架':'下架','siToggle',t.shopIdx+':'+t.itemId)}<span class="dot">·</span>${btn('删除','siDelete',t.shopIdx+':'+t.itemId)}</div></div>`]
 })
 return `<div class="tlMeta"><span>global_item_id <b>${esc(d.globalItemId||'—')}</b></span><span>草稿 <b>${d.id}</b></span><span>${esc(d.owner||'')} · merchant ${esc(d.merchantId||'—')}</span><span>${stateTag(draftState(d))}</span></div>
  <div class="gpStats">
   <div class="gpStat"><small>全球价（CNY · global_product.update_price）</small><b>${gpriceTxt}</b></div>
   <div class="gpStat"><small>SKU 数（global_model）</small><b>${d.models.length}</b></div>
   <div class="gpStat"><small>全球总库存 · 各仓合计（CNZ + 本地仓）</small><b>${sum(d.models.map(m=>gTotal(m)))}</b></div>
   <div class="gpStat"><small>已发布站点</small><b>${pubs.length} 个</b></div>
  </div>
  <p><b>${esc(d.name)}</b> <small>· ${esc(d.categoryName||'—')}</small></p>
  <div class="secHeadRow"><h4 class="formSec">各站点店铺商品（MPSKU · get_published_list）</h4>${pubs.length?btn('改全球价 / SKU','draftEdit',d.id):''}${d.models.length?btn('改库存（按仓库）','globalStock',d.id,'primary'):''}</div>
  <p class="hintTxt">改库存入口：点右上「改库存（按仓库）」，或点任一站点行操作里的「改库存」，按仓库（中国跨境仓 CNZ / 3PF 本地仓）填写后保存并同步各站点。<b>注意：库存是同一个全球商品全站点共享的，改 CNZ 会同步所有拿 CNZ 的已发布站点，保存前会弹出受影响站点确认。</b></p>
  ${pubRows.length?`<div class="wrap"><table><thead><tr><th>站点 / 店铺 / 类型</th><th>item_id</th><th>本地售价（按 SKU）</th><th>库存（按该店绑定仓）</th><th>状态</th><th>操作</th></tr></thead><tbody>${pubRows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`:'<p class="muted">尚未发布到任何店铺。点击下方「发布到店铺」，一次可选择多个站点（每站点限 1 家）。</p>'}
  <div class="permBox"><b>SKU 价格 / 库存怎么改（全球商品视角）</b><ul>
   <li><b>改某个站点某个 SKU 的价格</b> → 点该站点行「改价」，调用 <b>product.update_price</b>（按该店 model_id、站点币种，受该店 price_limit）：只改这一个站点的这个 SKU，其他站点与全球价不变。</li>
   <li><b>改所有站点某个 SKU 的价格</b> → 点「改全球价 / SKU」编辑全球商品，改 CNY 全球价；保存时开启价格同步即调 <b>global_product.update_price</b> 按换算公式覆盖各站点，关闭则只改全球价、各店保留现价（set_sync_field）。</li>
   <li><b>库存怎么改（仍是同一个全球商品）</b> → 点「改多仓库存（按仓库）」调 <b>global_product.update_stock</b>，在<b>同一个全球商品</b>里按仓库 <b>location_id</b> 分别填库存（seller_stock 数组）：中国跨境仓 <b>CNZ</b> 所有跨境店共用；3PF 本地仓（如 <b>TH000001Z</b>）只对绑定了它的店铺可见。</li>
   <li><b>不同国家不同维护路径（如 TH 开 3PF PFF、MY/PH 只有单仓）</b> → 一个全球商品下：MY / PH 店只取 <b>CNZ</b>，库存 = CNZ；TH 暮光生活馆（PFF）绑定 CNZ + TH000001Z，库存 = CNZ + TH000001Z。改 CNZ 会影响所有店铺，改 TH000001Z 只影响 TH 这一家店 / 这一个站点——不用拆全球商品。</li>
   <li><b>出单扣哪份库存</b> → 看订单 product_location_id：返回 TH000001Z 从泰国本地仓发货，返回 CNZ 从中国跨境仓发货；TH 详情页优先展示本土仓库存，本土仓售罄后再展示跨境库存（PH 站点详情页展示本土 + 跨境总和）。</li>
   <li><b>新增 / 删除某个 SKU</b> → 只能在「改全球价 / SKU」编辑全球商品（tier_variation → add_global_model / delete_global_model），保存后同步到各站点 MPSKU（新增行自动补 model_id，删除行同步删除）。</li>
   <li><b>改标题 / 描述 / 图片 / 发货天数</b> → 点该站点「编辑信息」（product.update_item 单店覆盖）或编辑全球商品后同步；物流渠道 logistic_info / 货到付款 cod 只能单店「编辑信息」改。</li>
  </ul></div>
  ${failed.length?`<h4 class="formSec">发布异常（${failed.length}）</h4>${failed.map(t=>`<div class="between issueRow">${storeLabel(stores[t.shopIdx])} ${stateTag(t.status)}<span><small class="danger">${esc(t.failReason||'')}</small></span></div>`).join('')}`:''}
  <h4 class="formSec">可发布站点（get_publishable_shop）</h4>
  ${can.length?`<p><small>还有 ${can.length} 个站点可发布：${can.map(o=>`${o.s.code} ${esc(o.s.name)}（${fmtCur(cnyToLocal(d.models[0]?.price||0,o.s.code),siteCurrency[o.s.code])}）`).join('、')}。可一次勾选多个站点发布，每站点生成一个 publish_task。</small></p>`:`<p class="muted">当前 merchant 下没有更多可发布站点（已发布站点限 1 家，SIP 附属店 / 未授权店铺不会返回）。</p>`}
  ${tasks.length?`<h4 class="formSec">发布任务（publish_task）</h4>${table(['任务ID','站点 / 店铺','结果','时间','失败原因'],tasks.map(t=>[t.taskId,`${t.shopRegion} · ${stores[t.shopIdx].name}`,stateTag(t.status),t.updatedAt,esc(t.failReason||'—')]))}`:''}
  <div class="actions">${draftComplete(d)&&can.length?btn(`发布到 ${can.length} 个可发站点`,'draftPublish',d.id,'primary'):''}${btn('编辑全球商品','draftEdit',d.id)}${btn('删除全球商品','globalDelete',d.id)}${btn('关闭','draftCancel')}</div>`
}
// —— 在线商品：店铺商品详情 / 编辑（字段权限按商家类型区分）——
function shopRuleHtml(si,s){
 const k=shopKind(s)
 const common=`<li><b>建品</b>：product.add_item（category_id、attributes、original_price、stock、images、model_list）</li>
  <li><b>编辑</b>：product.update_item（改标题 / 描述 / 图片 / 发货天数；不含价格、库存、model）</li>
  <li><b>改价</b>：product.update_price（每次 1 个 item_id，price_list 按 model_id；受 get_item_limit 的 price_limit 约束）</li>
  <li><b>改库存</b>：product.update_stock（每次 1 个 item_id，只能改 seller_stock）</li>
  <li><b>上下架 / 删除</b>：product.unlist_item（unlist true/false）· product.delete_item</li>`
 if(k.key==='cnsc')return `<div class="permBox"><b>${k.label} · 接口与字段权限</b><ul>
  <li><b>建品</b>：只能 global_product.add_global_item → global_product.create_publish_task（不能用 product.add_item）</li>
  <li><b>库存</b>：只读。MTSKU 库存统一通过 global_product.update_stock 修改并同步到所有已发布 MPSKU；调用 product.update_stock 会报错</li>
  <li><b>价格</b>：可用 product.update_price 单店覆盖（受 price_limit 约束）；全球改价是否覆盖本店取决于 global_product.set_sync_field</li>
  <li><b>标题 / 描述 / 图片 / 发货天数 / 状态</b>：可用 product.update_item / unlist_item 单店覆盖；类目、属性、品牌、重量尺寸、成色、SKU 只能在全球商品改</li>
  <li><b>删除</b>：product.delete_item 只删当前 MPSKU，不影响全球商品；删除全球商品（global_product.delete_global_item）会级联删除本商品</li>
  </ul></div>`
 if(k.key==='sip')return `<div class="permBox"><b>${k.label} · 接口与字段权限</b><ul>${common}<li><b>SIP</b>：is_sip=true。SIP 附属店不会被 global_product.get_publishable_shop 返回；发布到 SIP 主店成功后平台自动发布到附属店，可用 global_product.get_published_list 查询</li></ul></div>`
 return `<div class="permBox"><b>${k.label} · 接口与字段权限</b><ul>${common}${s.fulfill?'<li><b>履约模式</b>：shop_fulfillment_flag='+esc(s.fulfill)+'；库存拆分 seller_stock（可改）与 shopee_stock（只读），PFF 商品返回 if_saleable</li>':''}</ul></div>`
}
function onlineShopItemDetail(key){
 const [shopIdx,itemId]=parseSiKey(key),si=getShopItem(shopIdx,itemId),s=stores[shopIdx]
 if(!si)return
 const cur=siteCurrency[s.code],st=shopItemState(si),k=shopKind(s),bad=siPriceBad(si,s)
 const rows=si.models.map(m=>[esc(m.label||'默认'),`<small>model_id ${m.modelId}</small>`,esc(m.sku),`<span class="${m.price<s.priceLimit[0]||m.price>s.priceLimit[1]?'danger':''}">${fmtCur(m.price,cur)}</span>`,stockTxt(m,s)])
 modal('店铺商品详情 · '+esc(si.name),
  `<div class="tlMeta"><span>item_id <b>${si.itemId}</b></span><span>${s.name} · ${s.code}</span><span>${k.label}</span><span>${stateTag(st)}</span><span>更新 ${esc(si.updatedAt)}</span></div>
   <p><small>${si.origin==='global'?`来源：全球商品 <b>${si.globalItemId}</b> 发布生成的店铺商品（MPSKU），是买家实际看到的商品。`:'来源：本地创建（未升级 / 本土 / SIP 店铺直接调用 product.add_item），没有对应的全球商品。'}<br>类目：${esc(si.categoryName||'—')} · 图片 ${(si.images&&si.images.length)||0} 张 · 发货 ${siDays(si)} 天 · 物流 ${esc(siLogi(si).join('、'))} · 货到付款 ${siCod(si)?'开启':'关闭'} · 价格区间 ${fmtPriceRange(s)}${bad.length?' · <span class="danger">有 '+bad.length+' 个 SKU 超出 price_limit</span>':''}${siDesc(si)?`<br>描述：${esc(siDesc(si))}`:''}</small></p>
   ${table(['规格','model','SKU','售价（'+cur+'）','库存'],rows)}
   ${shopRuleHtml(si,s)}
   <div class="actions">${btn('编辑','siEdit',key,'primary')}${btn(st==='下架'?'上架':'下架','siToggle',key)}${btn('删除','siDelete',key)}${btn('关闭','draftCancel')}</div>`,true)
}
// 本地创建商品改库存：product.update_stock（按 model_id + location_id；仅本店，不影响其他店铺）
function siStockModal(key){
 const [shopIdx,itemId]=parseSiKey(key),si=getShopItem(shopIdx,itemId),s=stores[shopIdx]
 if(!si)return
 if(si.origin==='global')return modal('改库存（共享仓）',`<p>该商品来自全球商品 <b>${esc(si.globalItemId)}</b>，库存与所有已发布站点共享，不能在店铺商品单独修改。</p><div class="actions">${btn('取消','draftCancel')}${(()=>{const gd=db.drafts.find(d=>d.globalItemId===si.globalItemId);return gd?btn('改库存（按仓库）','globalStock',gd.id,'primary'):''})()}</div>`)
 const locs=(s.locations&&s.locations.length)?s.locations:['CNZ'],multi=locs.length>1
 const rows=si.models.map((m,i)=>{const loc=siLoc(m);return `<tr><td>${esc(m.label||'默认')}<br><small>model_id ${m.modelId} · ${esc(m.sku)}</small></td>${locs.map(l=>`<td><div class="unitIn"><span>${esc(siLocLabel(l))}</span><input class="ssStock" data-mi="${i}" data-loc="${l}" type="number" min="0" step="1" value="${loc[l]??0}"></div></td>`).join('')}<td><b class="ssSum" data-mi="${i}">${sumVals(loc)}</b>${(+m.shopeeStock||0)>0?`<br><small class="muted">另有 Shopee 官方仓 ${m.shopeeStock} 只读</small>`:''}</td></tr>`}).join('')
 return modal('改库存 · '+esc(si.name),
  `<div class="tlMeta"><span>item_id <b>${si.itemId}</b></span><span>${esc(s.name)} · ${esc(s.code)}</span><span>来源 本地创建</span><span>${stateTag(shopItemState(si))}</span></div>
   <div class="apiBanner"><b>product.update_stock（按 model_id${multi?' + location_id':''}）</b><span>${multi?'多仓店铺：各仓库存分别写入 seller_stock（带 location_id）；商品总库存 = 各仓合计 + 只读 Shopee 官方仓。':'单仓：库存直接写入该 SKU 的 seller_stock。'}仅改本店，不影响其他店铺与全球商品；改完立即生效。</span></div>
   <div class="wrap"><table class="skuTable"><thead><tr><th>规格 / SKU</th>${locs.map(l=>`<th>${esc(siLocLabel(l))} 库存</th>`).join('')}<th>总库存</th></tr></thead><tbody>${rows}</tbody></table></div>
   <p id="ssHint" class="danger"></p>
   <div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="siStockSave" data-key="${key}">保存库存</button></div>`,true)
}
// 单店改价：product.update_price（按 model_id，站点币种，仅影响当前店铺）
function sitePriceModal(key){
 const [shopIdx,itemId]=parseSiKey(key),si=getShopItem(shopIdx,itemId),s=stores[shopIdx],cur=siteCurrency[s.code]
 if(!si)return
 const d=si.origin==='global'?db.drafts.find(x=>x.globalItemId===si.globalItemId):null
 modal('单店改价 · '+esc(s.name)+'（'+s.code+'）',
  `<div class="tlMeta"><span>item_id <b>${si.itemId}</b></span><span>${esc(s.name)} · ${s.code}</span><span>价格区间 ${fmtPriceRange(s)}</span>${d?`<span>全球商品 <b>${esc(si.globalItemId)}</b></span>`:''}</div>
   <div class="apiBanner"><b>product.update_price</b><span>按 model_id 修改当前店铺 MPSKU 的 SKU 售价（站点币种 ${cur}）。只影响本店，不影响其他站点与全球价${d?'；若全球商品开启价格同步（set_sync_field），下次全球改价会按换算公式重新覆盖本店价格':''}。单店不能改库存（库存按仓库由 global_product.update_stock 统一维护）。</span></div>
   <div class="wrap"><table class="skuTable"><thead><tr><th>规格 / MPSKU model</th><th>SKU</th><th>售价（${cur}）</th><th>库存（只读）<br><small class="muted">该店绑定仓的库存分布</small></th></tr></thead><tbody>${si.models.map((m,i)=>{const g=globalModelOf(d,si,m);const vis=g?shopVisibleLocs(s,g):(m.locStocks||null);return `<tr><td>${esc(m.label||'默认')}<br><small>${g?`${esc(g.globalModelId)} → `:''}model_id ${m.modelId}</small></td><td>${esc(m.sku)}</td><td><input class="spPrice" type="number" min="0" step="0.01" value="${m.price}"></td><td><b>${vis?`${locTxt(vis)} = ${sumVals(vis)}`:m.stock}</b><br><small class="muted">${vis&&Object.keys(vis).length>1?'多仓合计（本地仓 + 跨境仓）':'来自全球商品该仓库存'}</small></td></tr>`}).join('')}</tbody></table></div>
   <p id="spHint" class="danger"></p>
   <div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="siPriceSave" data-key="${key}">保存本店价格</button></div>`,true)
}
// 改多仓库存：global_product.update_stock（同一个全球商品，按 global_model_id + location_id 维护 seller_stock）
function globalStockModal(id){
 const d=getDraft(id);if(!d)return
 const pubs=(d.targets||[]).filter(t=>t.status==='成功'&&t.itemId)
 const locs=merchantLocIds(d.merchantId)
 const cnzShops=locImpactShops(d,'CNZ'),localShops=locs.filter(l=>l!=='CNZ').map(l=>({l,shops:locImpactShops(d,l)})).filter(x=>x.shops.length)
 modal('改多仓库存 · '+esc(d.name),
  `<div class="tlMeta"><span>global_item_id <b>${esc(d.globalItemId||'—')}</b></span><span>草稿 ${d.id}</span><span>已发布 ${pubs.length} 个站点</span><span>仍是一个全球商品</span></div>
   <div class="apiBanner warnBanner"><b>⚠ 共享库存提醒 · 改「中国跨境仓 CNZ」会同步 ${cnzShops.length} 个站点，不是只改一个国家</b><span>${cnzShops.length?`保存后 <b>${cnzShops.map(esc).join('、')}</b> 的店铺商品库存会一起变成新值（同一个全球商品 MTSKU 共享库存）。`:'尚未发布站点；发布后各店按绑定仓取库存。'}${localShops.length?`本地仓只影响绑定它的店铺：${localShops.map(x=>`${esc(whShort(x.l))}（${x.l}）→ ${x.shops.map(esc).join('、')}`).join('；')}。`:''}${cnzShops.length>1?'保存前会再弹一次「确认同步站点」供核对。':''}</span></div>
   <div class="apiBanner"><b>global_product.update_stock（seller_stock 按 location_id 数组）</b><span>库存维护在<b>同一个全球商品</b>上，按仓库 location 分别填写：<b>CNZ 中国跨境仓</b> 所有跨境店共用；3PF 本地仓（如 <b>TH000001Z 泰国本地仓 A</b>）只有绑定了该仓的店铺可见。${pubs.length?`当前：${pubs.map(t=>{const s=stores[t.shopIdx];return `${s.code} ${esc(s.name)} 取 ${shopLocIds(s).map(whShort).join(' + ')}`}).join('；')}。`:'已发布后各店按绑定仓取库存。'}已升级 CNSC 店铺调 product.update_stock 会报错。</span></div>
   <div class="wrap"><table class="skuTable"><thead><tr><th>规格 / global_model</th><th>SKU</th>${locs.map(l=>`<th>${esc(whShort(l))}<br><small>${l} · ${l==='CNZ'?'全站点共享':'仅绑定店'}</small></th>`).join('')}<th>各站点可见库存</th></tr></thead><tbody>${d.models.map((g,i)=>{const l=globalLocs(g),tot=gTotal(g);return `<tr><td>${esc(g.label||'默认')}<br><small>${esc(g.globalModelId||'—')}</small></td><td>${esc(g.sku||'—')}</td>${locs.map(id=>`<td><input class="gsLoc gsStock" data-gi="${i}" data-loc="${id}" type="number" min="0" step="1" value="${l[id]??0}"></td>`).join('')}<td>${pubs.map(t=>{const s=stores[t.shopIdx],vis=shopVisibleLocs(s,g),parts=Object.entries(vis).map(([k,v])=>`${whShort(k)} ${v}`).join(' + ');return `<div class="skuMini"><b>${s.code} ${esc(s.name)}</b> ${parts} = <b>${sumVals(vis)}</b></div>`}).join('')||`<div class="skuMini">合计 <b>${tot}</b></div>`}</td></tr>`}).join('')}</tbody></table></div>
   <p class="hintTxt">改「中国跨境仓 CNZ」会影响所有拿 CNZ 的店铺（${cnzShops.length?cnzShops.map(esc).join('、'):'MY、PH、TH 的跨境部分'}）；改本地仓${localShops.length?'（'+localShops.map(x=>esc(x.l)).join('、')+'）':''}只会影响绑定了它的店铺。约束：MTSKU 所有仓库库存合计 ≤ 全球商品 stock limit；某 PFF 店有活动预留时，该店绑定仓库库存合计需 ≥ 预留库存。任一店出单只扣该订单履约仓（order.get_order_detail 的 product_location_id）对应的那份库存。</p>
   <p id="gsHint" class="danger"></p>
   <div class="actions">${btn('取消','draftCancel')}${gpCtx?btn('返回全球详情','globalView',gpCtx):''}<button class="primary" data-act="globalStockSave" data-key="${d.id}">保存并同步 ${pubs.length} 个站点${cnzShops.length>1?'（含共享仓 '+cnzShops.map(x=>x.split(' ')[0]).join(' / ')+'）':''}</button></div>`,true)
}
function openShopItemEdit(key){
 const [shopIdx,itemId]=parseSiKey(key),si=getShopItem(shopIdx,itemId),s=stores[shopIdx],cur=siteCurrency[s.code]
 if(!si)return
 const locked=si.origin==='global',k=shopKind(s),st=shopItemState(si)
 const gd=locked?db.drafts.find(x=>x.globalItemId===si.globalItemId):null
 const logi=siLogi(si),cod=siCod(si)
 const locs=(s.locations&&s.locations.length)?s.locations:['CNZ']
 const stockCell=m=>{
  if(locked)return `<b>${m.locStocks?`${locTxt(m.locStocks)} = ${sumVals(m.locStocks)}`:m.stock}</b><br><small class="muted">锁定 · 共享库存，随全球商品同步（本店绑定仓）</small>`
  const loc=siLoc(m),multi=locs.length>1
  if(multi)return locs.map(l=>`<div class="unitIn"><span>${esc(siLocLabel(l))}</span><input class="smLocStock" data-loc="${l}" type="number" min="0" step="1" value="${loc[l]??0}"></div>`).join('')+((+m.shopeeStock||0)>0?`<small class="muted">Shopee 官方仓 ${m.shopeeStock} 只读（shopee_stock）</small>`:'')
  return `<input class="smStock" type="number" min="0" step="1" value="${loc[locs[0]]??0}">${(+m.shopeeStock||0)>0?`<small class="muted">另有 Shopee 官方仓 ${m.shopeeStock} 只读（shopee_stock）</small>`:''}`
 }
 const mode=siFulfillMode(s)
 const hasLockedIt=locked&&si.models.some(m=>m.locStocks)
 modal('编辑店铺商品 · '+esc(si.name),
  `<div class="tlMeta"><span>item_id <b>${si.itemId}</b></span><span>${esc(s.name)} · ${s.code} · shop ${s.shopId}${s.merchantId?' · merchant '+s.merchantId:''}</span><span>${k.label}</span><span>${stateTag(st)}</span>${locked?`<span>来源 全球商品 <b>${esc(si.globalItemId)}</b></span>`:'<span>来源 本地创建</span>'}</div>
   <div class="apiBanner"><b>履约模式 · ${esc(mode.label)}${s.fulfill?'（'+esc(s.fulfill)+'）':''} · 绑定仓 ${locs.map(l=>esc(siLocLabel(l))).join(' + ')}</b><span>${locked?'已升级 CNSC 店铺商品：库存只读，随全球商品按仓库（location_id）维护；本店只能改标题 / 描述 / 发货天数 / 价格 / logistic_info / cod。':'本地创建商品：库存按绑定仓分别维护（每仓一个输入框 → product.update_stock 的 seller_stock.location_id）'+(s.fulfill?'；Shopee 官方仓 shopee_stock 只读':'')+'；规格与 SKU 增删改走 product.init_tier_variation / update_tier_variation / add_model / update_model / delete_model。'}</span></div>
   <h4 class="formSec">基础信息 · product.update_item <small>（MTSKU / MPSKU 共同字段，单店修改只影响本店）</small></h4>
   <label class="full">商品标题 item_name（站点语言 · ≤120 字符）<input id="siName" maxlength="120" value="${esc(si.name)}"></label>
   <label class="full">商品描述 description<textarea id="siDesc" rows="3" maxlength="3000" placeholder="仅修改当前店铺的 MPSKU 描述">${esc(siDesc(si))}</textarea></label>
   <div class="fGrid f3">
    <label>发货天数 days_to_ship（1–10）<input id="siDays" type="number" min="1" max="10" step="1" value="${siDays(si)}"></label>
    <div class="fld"><span class="fLbl">商品状态</span><div class="roInline">${stateTag(st)}<small class="muted">上下架走 product.unlist_item，不随本表单保存</small></div></div>
   </div>
   <h4 class="formSec">价格 · product.update_price <small>（按 model_id；站点币种 ${cur}，price_limit ${fmtPriceRange(s)}）</small></h4>
   <div class="wrap"><table class="skuTable"><thead><tr><th>规格 / SKU</th><th>售价（${cur}）</th><th>采购成本（CNY）<small> · Tengo 内部</small></th></tr></thead><tbody>${si.models.map(m=>{const inh=siCostInfo(si,{...m,cost:0}).cost;return `<tr><td>${esc(m.label||'默认')}<br><small>${esc(m.sku)} · model_id ${m.modelId}</small></td><td><input class="smPrice" type="number" min="0" step="0.01" value="${m.price}"></td><td><input class="smCost" type="number" min="0" step="0.01" value="${+m.cost>0?m.cost:''}" placeholder="${inh>0?'继承 ¥'+inh:'未绑定'}"></td></tr>`}).join('')}</tbody></table></div>
   <p class="hintTxt">${locked?'来自全球商品的 MPSKU 可单店改价覆盖（必须在 price_limit 内）；若全球商品开启价格同步（set_sync_field），下次全球改价会按价格换算公式重新覆盖本店价格。':'本地创建的商品价格直接按站点币种维护，受该店 price_limit 限制。'}<br><b>采购成本</b>是 Tengo 内部经营字段，不调用 Shopee API（product.* 无成本字段），也不自动套用采集箱来源价：${locked?'留空 = 继承全球商品草稿里已填写的成本（没填就是未绑定），填写 = 本店自己填写并覆盖；':'留空 = 未绑定，需在这里或批量改成本里由你填写；'}用于在线商品「成本价 · 毛利 / 净利率」与利润拆解。</p>
   <h4 class="formSec">库存 · ${locked?'只读（global_product.update_stock）':'product.update_stock（seller_stock · 按绑定仓 location_id）'}</h4>
   ${locked?`<div class="apiBanner warnBanner"><b>⚠ 共享库存提醒 · 本店库存不能单独修改</b><span>本店（${s.code} ${esc(s.name)}）的库存来自全球商品 <b>${esc(si.globalItemId)}</b>，与所有已发布站点<b>共享同一份库存</b>${gd?`（${locImpactShops(gd,'CNZ').map(esc).join('、')||'暂无其他已发布站点'}）`:''}：一旦修改中国跨境仓 CNZ，以上所有站点会<b>一起同步变化</b>，不是只改 ${s.code}；如需调整请到「改库存（按仓库）」，保存前会列出受影响站点二次确认。${locs.length>1?'本店还绑定了本地仓 '+locs.filter(l=>l!=='CNZ').map(l=>esc(whShort(l))).join('、')+'，改它只影响本店。':''}</span></div>`:''}
   <div class="wrap"><table class="skuTable"><thead><tr><th>规格 / model</th><th>库存${locs.length>1?'（按绑定仓拆分）':''}</th></tr></thead><tbody>${si.models.map(m=>`<tr><td>${esc(m.label||'默认')}<br><small>model_id ${m.modelId}</small></td><td>${stockCell(m)}</td></tr>`).join('')}</tbody></table></div>
   <p class="hintTxt">${locked?`同一个全球商品按仓库 location 维护库存，本店只显示 / 只可售自己绑定仓库的那部分（如 TH PFF = 中国仓 CNZ + 泰国本地仓 TH000001Z）；已升级店铺调 product.update_stock 会报错。修改共享仓 CNZ 会同步其他站点，请 ${gd?btn('改库存（按仓库）','globalStock',gd.id):'到全球商品'} 按仓库编辑。`:(locs.length>1?'多仓店铺：各仓库存分别写入 seller_stock（带 location_id），商品总库存 = 各仓合计 + 只读 Shopee 官方仓；满足店铺 stock_limit。':'按 model_id 调用 product.update_stock 修改卖家库存，需满足店铺 stock_limit。')}</p>
   <h4 class="formSec">物流与货到付款 · 仅 MPSKU <small>（product.update_item 的 logistic_info / cod）</small></h4>
   <div class="chkRow"><label class="chk"><input type="checkbox" id="siCod" ${cod?'checked':''}><span>开启货到付款（cod）</span></label>${LOGI_OPTS.map(l=>`<label class="chk"><input type="checkbox" class="siLogi" value="${l}" ${logi.includes(l)?'checked':''}><span>${esc(l)}</span></label>`).join('')}</div>
   <p class="hintTxt">物流渠道 logistic_info 与货到付款 cod 只能通过店铺商品（MPSKU）维护，不能在全球商品设置。</p>
   ${locked?`<h4 class="formSec">只读字段 · 仅全球商品 MTSKU 可改 <small>（global_product.update_global_item）</small></h4>
   <div class="roGrid">
    <div><small>类目 category_id</small><b>${esc(gd?.categoryName||si.categoryName||'—')}</b></div>
    <div><small>品牌 brand_id</small><b>${esc(gd?.brand||'—')}</b></div>
    <div><small>重量 / 包裹尺寸 weight · dimension</small><b>${gd?`${gd.weight??'—'} kg · ${gd.dim?[gd.dim.l,gd.dim.w,gd.dim.h].join('×')+' cm':'—'}`:'—'}</b></div>
    <div><small>成色 condition</small><b>${gd?.condition==='USED'?'二手 USED':'全新 NEW'}</b></div>
    <div><small>规格维度 tier_variation</small><b>${esc((si.tier||[]).join(' / ')||'单规格')}</b></div>
    <div><small>SKU item_sku（仅 MTSKU）</small><b>${esc(si.models.map(m=>m.sku).join(' / ')||'—')}</b></div>
   </div>
   <p class="hintTxt">以上字段在店铺商品侧只读：修改请到全球商品编辑（global_product.update_global_item），由平台同步到各站点 MPSKU。</p>`:''}
   <p id="siHint" class="danger"></p>
   <div class="actions">${btn('取消','draftCancel')}${!locked?btn('管理规格与 SKU','siSkuEdit',key):''}${locked&&gd?btn('改库存（共享仓，会同步站点）','globalStock',gd.id)+btn('编辑全球商品','draftEdit',gd.id):''}<button class="primary" data-act="siSave" data-key="${key}">保存修改</button></div>`,true)
}
let siSkuCtx=null,siModelSeq=88000
function siSkuRead(){
 siSkuCtx.tierName=($('#skTierName')?.value||'').trim()
 siSkuCtx.tierVals=($('#skTierVals')?.value||'').split(/[,，]/).map(v=>v.trim()).filter(Boolean)
 siSkuCtx.rows=[...dialog.querySelectorAll('#skRows tr')].map(tr=>({modelId:tr.dataset.mid||'',label:(tr.querySelector('.skLabel')?.value||'').trim(),sku:(tr.querySelector('.skSku')?.value||'').trim(),price:+tr.querySelector('.skPrice')?.value||0,stock:+tr.querySelector('.skStock')?.value||0}))
}
function siSkuModal(){
 const {si,s,cur,key}=siSkuCtx,locs=(s.locations&&s.locations.length)?s.locations:['CNZ']
 const rows=siSkuCtx.rows.map((r,i)=>`<tr data-mid="${esc(r.modelId)}"><td><input class="skLabel" maxlength="30" value="${esc(r.label)}" placeholder="${siSkuCtx.tierVals.length?'规格值':'默认'}"></td><td><input class="skSku" maxlength="100" value="${esc(r.sku)}" placeholder="SKU 编码"></td><td><input class="skPrice" type="number" min="0" step="0.01" value="${r.price||''}"></td><td><input class="skStock" type="number" min="0" step="1" value="${r.stock}"></td><td>${btn('移除','siSkuDel',i)}</td></tr>`).join('')
 modal('管理规格与 SKU · '+esc(si.name),`
  <div class="apiBanner"><b>本地创建店铺商品 · 规格 / SKU 维护（product.* · 单店）</b><span>无规格 → 有规格 product.init_tier_variation；改规格名 / 规格值 product.update_tier_variation；SKU 行新增 product.add_model，改 SKU / 规格 product.update_model，改价 product.update_price，改库存 product.update_stock，删除 product.delete_model。全球来源的店铺商品不在此改，请到全球商品编辑（add_global_model / update_global_model / delete_global_model）。</span></div>
  <div class="fGrid f2">
   <label>规格名 tier name（留空 = 单规格）<input id="skTierName" maxlength="20" value="${esc(siSkuCtx.tierName)}" placeholder="如 颜色"></label>
   <label>规格值（英文逗号分隔）<input id="skTierVals" value="${esc(siSkuCtx.tierVals.join(', '))}" placeholder="如 曜石黑, 云雾白；留空 = 单规格"></label>
  </div>
  <div class="actions left">${btn('按规格值重建 SKU 行','siSkuGen')}${btn('＋ 添加 SKU 行','siSkuAdd')}</div>
  <div class="wrap"><table class="skuTable"><thead><tr><th>规格值 label</th><th>SKU 编码 item_sku</th><th>售价（${cur}）</th><th>库存（${esc(siLocLabel(locs[0]))}）</th><th></th></tr></thead><tbody id="skRows">${rows||'<tr><td colspan="5" class="muted">暂无 SKU，请点「添加 SKU 行」或「按规格值重建 SKU 行」</td></tr>'}</tbody></table></div>
  <p class="hintTxt">价格须在 price_limit ${fmtPriceRange(s)} 内；库存写入绑定仓中的 ${esc(siLocLabel(locs[0]))}，其余仓${locs.length>1?'（'+locs.slice(1).map(l=>esc(siLocLabel(l))).join('、')+'）':''}与 Shopee 官方仓（只读）保持不变。规格维度不支持直接删除（Shopee 无删除规格维度接口）。</p>
  <p id="skHint" class="danger"></p>
  <div class="actions">${btn('取消','draftCancel')}${btn('返回商品编辑','siEdit',key)}<button class="primary" data-act="siSkuSave">保存规格与 SKU</button></div>`,true)
}
function fieldPermModal(){
 modal('字段权限与 API 矩阵',
  `<h4 class="formSec">一、字段管理权限（已升级 CNSC 全球商品 ↔ 店铺商品）</h4>
   ${table(['字段','维护方','规则'],[
    ['类目 category_id / 属性 attribute / 品牌 brand','仅全球商品 MTSKU','全球商品修改后由平台同步到 MPSKU；店铺商品不能改'],
    ['重量 / 尺寸 weight · dimension / 成色 condition / item_sku','仅全球商品 MTSKU','同上'],
    ['库存 stock','仅全球商品 MTSKU（统一）','MTSKU 库存 = 各 MPSKU 库存，任一店铺卖出会同步扣减；已升级店铺调 product.update_stock 会报错'],
    ['标题 / 描述 / 图片 / 视频 / 价格 / 发货天数 / 商品状态','MTSKU 与 MPSKU 共同管理','单店改只影响本店；全球商品改是否覆盖店铺由 set_sync_field 同步开关决定'],
    ['物流渠道 logistic_info / 货到付款','仅店铺商品 MPSKU','只能通过 product.update_item 在店铺商品设置']
   ])}
   <h4 class="formSec">二、商家类型 → 接口链路</h4>
   ${table(['商家类型','建品 / 改品','库存','发布与站点规则'],[
    ['跨境 · 已升级 CNSC / KRSC（有 merchant_id）','global_product.add_global_item / update_global_item / update_price；不能 product.add_item','只能用 global_product.update_stock（product.update_stock 报错）','get_publishable_shop → create_publish_task → get_publish_task_result / get_published_list；每站点限 1 家店；全球商品不能下架、只能删除，删除会级联删除所有已发布 MPSKU'],
    ['跨境 · 未升级（无 merchant_id）','product.add_item / update_item / update_price / update_stock','product.update_stock（仅 seller_stock）','直接生效；受 get_item_limit 的 price_limit / stock_limit / item_limit 限制；支持 unlist / delete'],
    ['本土店','product.add_item / update_item / update_price / update_stock','product.update_stock（仅 seller_stock）','同上；另有本地履约仓（FBS/3PF）时库存按仓拆分'],
    ['SIP 主店 / 附属店','product.*','product.update_stock','is_sip=true；get_publishable_shop 不返回 SIP 附属店；发布到 SIP 主店成功后平台自动发布到附属店，get_published_list 可查'],
    ['3PF / FBS / PFF（本地履约）','按是否升级走 Product 或 GlobalProduct','只能改 seller_stock，shopee_stock 只读','shop.get_shop_info 的 shop_fulfillment_flag 区分 Pure/PFF；PFF 商品返回 if_saleable']
   ])}
   <p class="hintTxt">Shopee 商品状态：NORMAL 在售 / UNLIST 下架 / BANNED 平台禁售 / DELETED 已删除。以上为本机演示说明，不代表已接入。</p>
   <div class="actions">${btn('关闭','draftCancel')}</div>`,true)
}
function makeBlankDraft(tgt){
 const now=nowStr()
 const base={id:'D'+String(++db.seq.draft),claimedBy:state.user,claimedAt:now,assignee:state.user,sourceProduct:null,source:{type:'本地新建',productId:null,collectedAt:now},globalItemId:null,name:'',categoryId:null,categoryName:'',brand:'',description:'',attributes:{},images:[],tier:[],models:[{globalModelId:null,label:'默认',tiers:[],sku:'',price:0,stock:0,cost:0}],weight:.3,dim:{l:10,w:10,h:10},daysToShip:2,condition:'NEW',targets:[],createdAt:now,updatedAt:now,_new:true}
 if(String(tgt).startsWith('global:')){
  const m=stores.find(s=>s.merchantId===String(tgt).slice(7)&&s.mode==='global');if(!m)return null
  return {...base,type:'global',owner:m.owner,merchantId:m.merchantId,shopIdx:null}
 }
 const s=stores[+String(tgt).replace(/^s:/,'')];if(!s)return null
 return {...base,type:'standard',owner:s.owner,merchantId:null,shopIdx:s.i}
}
// 新建商品 4 入口：① 空白 ② 从商品模板（展开引用）③ 带图新建（素材库/作品库，只带图）④ 从公共采集箱认领
function newProductMenu(){
 const byMerchant={}
 stores.forEach(s=>{if(s.upgraded){(byMerchant[s.merchantId]=byMerchant[s.merchantId]||[]).push(s)}})
 const std=stores.filter(s=>!s.upgraded)
 const tpls=db.templates.filter(t=>t.type==='product'&&t.status==='active')
 const imgs=mediaAssets.filter(a=>a.type==='image')
 modal('新建商品',`
  <div class="pickGroup"><b>① 空白新建 · 全球商品（MTSKU）</b><small class="muted">已升级 CNSC 的 merchant：global_product.add_global_item → create_publish_task</small>
   ${Object.entries(byMerchant).map(([m,list])=>`<button class="result" data-act="draftBlankGlobal" data-key="${m}">${esc(list[0].merchantName||m)}<small>merchant ${m} · 站点 ${[...new Set(list.map(s=>s.code))].join(' / ')} · ${list.length} 家已升级店铺</small><small>空白新建 →</small></button>`).join('')}</div>
  <div class="pickGroup"><b>① 空白新建 · 普通商品（MPSKU）</b><small class="muted">未升级 / 本土 / SIP 店铺：product.add_item</small>
   ${std.map(s=>`<button class="result" data-act="draftBlankStd" data-key="${s.i}">${esc(s.name)}<small>${s.code} · ${shopKind(s).label}</small><small>空白新建 →</small></button>`).join('')}</div>
  <div class="pickGroup"><b>② 从商品模板新建</b><small class="muted">模板 = 商品资料（属性 / 规格 SKU / 成本）+ 引用物流模板 / 定价模板 / 尺码表；选定目标后自动展开全部区块</small>
   ${tpls.length?tpls.map(t=>`<button class="result" data-act="newFromTpl" data-key="${t.id}">${esc(t.name)}<small>${esc(tplScopeTxt(t))}</small><small>${esc(tplRefText(t))}</small><small>用此模板新建 →</small></button>`).join(''):'<p class="hintTxt">暂无启用中的商品模板。</p>'}</div>
  <div class="pickGroup"><b>③ 带图新建（素材库 / 作品库）</b><small class="muted">只把所选图片带入主图，标题 / 类目 / 属性 / 规格仍需人工完善（不调用视觉识别）</small>
   <div class="mediaPickGrid">${imgs.slice(0,18).map(a=>`<button class="mediaAsset" data-act="newPickImg" data-key="${a.id}"><span class="mThumb">${icon('Images',22)}</span><small>${esc(a.name)}</small><em>${esc(a.lib)}</em></button>`).join('')}</div></div>
  <div class="actions">${link('公共/素材库','④ 从素材库认领 →','primary')}${btn('取消','draftCancel')}</div>`,true)
}
function newDraftTargetModal(title,desc,act,prefix){
 const byMerchant={}
 stores.forEach(s=>{if(s.upgraded){(byMerchant[s.merchantId]=byMerchant[s.merchantId]||[]).push(s)}})
 const std=stores.filter(s=>!s.upgraded)
 modal(title,`<p>${desc}</p>
  <div class="pickGroup"><b>全球商品草稿（MTSKU · merchant 级）</b>${Object.entries(byMerchant).map(([m,list])=>`<button class="result" data-act="${act}" data-key="${prefix}global:${m}">${esc(list[0].merchantName||m)}<small>merchant ${m} · ${list.length} 家已升级店铺</small></button>`).join('')}</div>
  <div class="pickGroup"><b>普通商品草稿（MPSKU · shop 级）</b>${std.map(s=>`<button class="result" data-act="${act}" data-key="${prefix}s:${s.i}">${esc(s.name)}<small>${s.code} · ${shopKind(s).label}</small></button>`).join('')}</div>
  <div class="actions">${btn('取消','draftCancel')}</div>`,true)
}
function onlineNewModal(){
 return newProductMenu()
}
function onlineNewModalLegacy(){
 const byMerchant={}
 stores.forEach(s=>{if(s.upgraded){(byMerchant[s.merchantId]=byMerchant[s.merchantId]||[]).push(s)}})
 modal('新建商品 · 选择链路',
  `<div class="pickGroup"><b>全球商品（MTSKU · merchant 级）</b><small class="muted">已升级 CNSC/KRSC 的跨境店必须走 global_product.add_global_item → create_publish_task；新建后在「全球商品」tab 编辑与发布，每个站点限发 1 家店。</small>
   ${Object.entries(byMerchant).map(([m,list])=>`<button class="result" data-act="draftNew" data-key="${m}">${esc(list[0].merchantName)} <small>merchant ${m} · 站点 ${[...new Set(list.map(s=>s.code))].join(' / ')} · ${list.length} 家已升级店铺</small><small>新建全球商品 →</small></button>`).join('')}</div>
   <div class="pickGroup"><b>店铺商品（MPSKU · shop 级）</b><small class="muted">未升级全球商品 / 本土店 / SIP 店铺直接调用 product.add_item，一次只创建一个店铺的商品。</small>
   ${stores.filter(s=>!s.upgraded).map(s=>`<button class="result" data-act="siNewForm" data-key="${s.i}">${esc(s.name)} <small>${s.code} · ${shopKind(s).label}${s.sip?' · 发布后自动同步附属店':''}</small><small>新建店铺商品 →</small></button>`).join('')}</div>
   <div class="actions">${btn('取消','draftCancel')}</div>`,true)
}
function batchItemList(items){
 return `<div class="wrap"><table class="skuTable"><thead><tr><th>商品</th><th>店铺</th><th>当前状态</th></tr></thead><tbody>${items.map(si=>`<tr><td>${esc(si.name)}<br><small>item_id ${si.itemId}</small></td><td>${stores[si.shopIdx].name}<small>${stores[si.shopIdx].code} · ${shopKind(stores[si.shopIdx]).label}</small></td><td>${stateTag(shopItemState(si))}</td></tr>`).join('')}</tbody></table></div>`
}
const pickedShopItems=()=>[...siPicked].map(k=>{const [a,b]=parseSiKey(k);return getShopItem(a,b)}).filter(Boolean)
// —— 动作分发 ——
const log=(shop,name,extra={})=>db.log.unshift({shop,name,time:nowStr(),by:state.user,...extra})
const historyTable=(key='')=>listPanel(['时间','店铺','操作'],db.log.filter(t=>inScope(t)&&t.name.includes(key)).map(t=>[t.time,stores[t.shop].name,t.name]))
let commit
function confirmLocal(label,shops,count,fn,fields=''){
 const disabled=shops.some(s=>db.disabled.includes(s.i))
 commit=fn
 modal(label,'<p>目标店铺 · '+[...new Set(shops.map(s=>s.name))].join('、')+'<br>影响 '+count+' 条记录，仅更改本机演示数据。</p>'+fields+(disabled?'<p>包含未授权店铺，请缩小范围或先完成模拟授权。</p>'+link('公共/平台店铺','查看授权'):btn('确认模拟操作','apply','','primary')))
}
// 批量发布分批计划：先按「草稿 × 目标店铺」拆执行项，再分为 A 全球链路（merchant 级）/ B 普通商品链路（shop 级）/ C 跳过
function batchPublishPlan(ids){
 const globalGroups=[],productRows=[],skipped=[]
 ids.forEach(id=>{
  const d=getDraft(id);if(!d)return
  if(!draftComplete(d)){skipped.push({d,reason:'发布预检未通过'});return}
  if(d.type==='global'){
   if(!d.globalItemId&&!merchantAuthed(d.merchantId)){skipped.push({d,reason:'merchant '+d.merchantId+' 未授权（add_global_item 会失败）'});return}
   const opts=eligibleTargets(d)
   const picks=opts.filter(o=>!o.disabled&&!shopPriceIssue(d,o.s)).map(o=>o.s.i)
   if(!picks.length){
    const why=[...new Set(opts.map(o=>o.reason).filter(Boolean))]
    skipped.push({d,reason:'无可发布店铺'+(why.length?'（'+why[0]+'）':'')});return
   }
   globalGroups.push({d,merchantId:d.merchantId,merchantName:stores.find(s=>s.merchantId===d.merchantId)?.merchantName||'',createGlobal:!d.globalItemId,globalItemId:d.globalItemId||null,shops:picks.map(si=>stores[si])})
  }else{
   const s=stores[d.shopIdx],o=eligibleTargets(d)[0]
   if(!s){skipped.push({d,reason:'目标店铺不存在'});return}
   if(o&&o.disabled){skipped.push({d,reason:o.reason||'目标店铺不可发布'});return}
   if(shopPriceIssue(d,s)){skipped.push({d,reason:'售价超出 '+s.code+' 价格区间'});return}
   if(shopPipeline(s)!=='product'){skipped.push({d,reason:'店铺已升级全球商品，需先按全球商品链路创建全球商品草稿'});return}
   productRows.push({d,shop:s})
  }
 })
 return {globalGroups,productRows,skipped,globalCreate:globalGroups.filter(g=>g.createGlobal).length,globalTasks:globalGroups.reduce((n,g)=>n+g.shops.length,0),productTasks:productRows.length}
}
// —— 批量发布预览 / 执行（采集箱草稿与在线商品·全球商品共用同一套分批计划）——
function batchPublishPreviewModal(ids,confirmAct){
 const plan=batchPublishPlan(ids)
 const {globalGroups,productRows,skipped}=plan,totalTasks=plan.globalTasks+plan.productTasks
 const gBlock=globalGroups.length?`<h4 class="formSec">A 组 · 全球商品链路（merchant 级：add_global_item → create_publish_task → get_publish_task_result）</h4>${panel(['商品 / merchant','第 1 步 · 全球商品','第 2 步 · 目标店铺（按店拆子任务）','任务数'],globalGroups.map(g=>[`<b>${esc(g.d.name)}</b><small>${g.d.id} · merchant ${g.merchantId} · ${esc(g.merchantName)}</small>`,g.createGlobal?`<span class="tag warn">新建 · add_global_item</span><small>该份失败只跳过本 merchant 组，不影响其他组</small>`:`<span class="tag">复用 ${esc(g.globalItemId)}</span><small>不重复创建全球商品</small>`,g.shops.map(s=>`${storeLabel(s)}<small>${s.code} · ${esc(shopKindText(s))}</small>`).join('<br>'),g.shops.length]))}`:'<p class="muted">A 组：本批没有需要走全球商品链路的草稿。</p>'
 const pBlock=productRows.length?`<h4 class="formSec">B 组 · 普通商品链路（shop 级：product.add_item，每店独立创建，无全球商品层）</h4>${panel(['商品','目标店铺 / 类型','说明'],productRows.map(r=>[`<b>${esc(r.d.name)}</b><small>${r.d.id}</small>`,`${storeLabel(r.shop)}<small>${r.shop.code} · ${esc(shopKindText(r.shop))}</small>`,'不创建全球商品，直接调用 <code>product.add_item</code> 在当前店铺上架']))}`:'<p class="muted">B 组：本批没有普通商品链路（未升级 / 本土 / SIP 店铺）的草稿。</p>'
 const sBlock=skipped.length?`<h4 class="formSec">C 组 · 跳过（不创建任务）</h4><ul class="pfList">${skipped.map(x=>`<li class="warn">⚠ ${esc(x.d.name||x.d.id)}（${x.d.id}）：${esc(x.reason)}</li>`).join('')}</ul>`:''
 return modal('批量发布 · 分批执行计划',`<div class="pubSummary"><b>${globalGroups.length+productRows.length}</b> 份草稿可发布 · 创建 <b>${plan.globalCreate}</b> 个全球商品 · 提交 <b>${totalTasks}</b> 个发布任务（A 全球链路 ${plan.globalTasks} + B 普通商品链路 ${plan.productTasks}）· 跳过 <b>${skipped.length}</b> 份</div>
   <p class="hintTxt">执行顺序：① A 组按 merchant 逐份 add_global_item（幂等，失败只阻塞该草稿）；② A 组按官方 create_publish_task（单店一次：global_item_id + shop_id + shop_region）逐店拆子任务提交，前端一键发起、后端按店建 publish_task，B 组逐店提交 product.add_item；③ 轮询结果写回发布记录，部分失败只重试失败的那一条，不影响其他分组。</p>
   ${gBlock}${pBlock}${sBlock}
   <div class="actions">${btn('取消','draftCancel')}${totalTasks?`<button class="primary" data-act="${confirmAct}">创建 ${totalTasks} 个发布任务${plan.globalCreate?'（含新建 '+plan.globalCreate+' 个全球商品）':''}</button>`:''}</div>`,true)
}
function batchPublishExecute(ids,clearSel){
 const plan=batchPublishPlan(ids)
 const created=[],fail=[];let gTasks=0,pTasks=0,gCreated=0,gFail=0
 // 阶段 1+2：A 组逐 merchant 创建全球商品 → 提交发布任务；单个 merchant 失败不影响其他组与 B 组
 plan.globalGroups.forEach(g=>{
  const d=g.d
  if(!d.globalItemId){const gid=createGlobalItem(d);if(!gid){gFail++;fail.push((d.name||d.id)+'：'+(lastGlobalErr||'add_global_item 失败'));return}gCreated++}
  g.shops.forEach(s=>{const t=createTaskForDraft(d,s.i);if(t){created.push(t.taskId);gTasks++}})
 })
 // B 组：普通商品逐店 product.add_item 任务（与 A 组互不影响）
 plan.productRows.forEach(r=>{const t=createTaskForDraft(r.d,r.shop.i);if(t){created.push(t.taskId);pTasks++}})
 clearSel();save();dialog.close()
 if(created.length)kickTasks(created)
 const base=created.length?('已创建 '+created.length+' 个发布任务（A 全球链路 '+gTasks+' / B 普通商品链路 '+pTasks+'）'+(gCreated?'，新建全球商品 '+gCreated+' 个':'')):'没有创建发布任务'
 const skipN=plan.skipped.length
 notify(base+(skipN?'；跳过 '+skipN+' 份（'+plan.skipped.map(x=>(x.d.name||x.d.id)+'：'+x.reason).join('；')+'）':'')+(gFail?'；'+gFail+' 个全球商品创建失败已跳过（'+fail.join('；')+'），其余分组不受影响':''))
 render()
}
// —— 全球商品批量改多仓库存：先按仓库算出新库存（不落库），通过约束校验后再写回并同步已发布站点 ——
function globalStockPatchModels(d,patch){
 const locs=merchantLocIds(d.merchantId);let changed=0
 const models=d.models.map(g=>{
  const cur=Object.fromEntries(locs.map(id=>[id,+(globalLocs(g)[id]??0)]))
  const next={...cur};let ch=false
  locs.forEach(id=>{if(patch[id]!=null&&patch[id]!==cur[id]){next[id]=patch[id];ch=true}})
  if(!ch)return g
  changed++
  return {...g,loc:next,stock:sumVals(next)}
 })
 return {models,changed}
}
function globalStockIssues(d){
 const lim=merchantLimit(d.merchantId),issues=[]
 const over=(d.models||[]).filter(g=>gTotal(g)>lim.stockLimit)
 if(over.length)issues.push('SKU 多仓合计超过 stock_limit '+lim.stockLimit+'：'+over.map(g=>(g.label||'默认')+' '+gTotal(g)).join('、'))
 ;(d.targets||[]).filter(t=>t.status==='成功').map(t=>stores[t.shopIdx]).filter(Boolean).forEach(s=>{
  if(!(s.reservedStock>0))return
  const bad=(d.models||[]).filter(g=>sumVals(shopVisibleLocs(s,g))<s.reservedStock)
  if(bad.length)issues.push(s.name+' 活动预留库存需 ≥ '+s.reservedStock+'：'+bad.map(g=>(g.label||'默认')+' '+sumVals(shopVisibleLocs(s,g))).join('、'))
 })
 return issues
}
function syncGlobalStockToShops(d){
 let synced=0
 ;(d.targets||[]).filter(t=>t.status==='成功'&&t.itemId).forEach(t=>{
  const s=stores[t.shopIdx],si=getShopItem(t.shopIdx,t.itemId);if(!si)return
  si.models=si.models.map((m,mi)=>{
   const g=globalModelOf(d,si,m)||d.models[mi];if(!g)return m
   const vis=shopVisibleLocs(s,g)
   return {...m,locStocks:vis,stock:sumVals(vis)}
  })
  si.updatedAt=nowStr();synced++
  log(t.shopIdx,'同步多仓库存 · '+si.name+'（global_product.update_stock → '+si.models.map(m=>(m.label||'默认')+' '+Object.entries(m.locStocks||{}).map(([k,v])=>k+' '+v).join('+')+'='+m.stock).join('、')+'）')
 })
 return synced
}
// 通用 CSV 导出（UTF-8 BOM）
function downloadCsv(filename,head,lines){
 const escCsv=v=>'"'+String(v??'').replace(/"/g,'""')+'"'
 const body=[head.map(escCsv).join(',')].concat(lines.map(l=>l.map(escCsv).join(','))).join('\n')
 try{const blob=new Blob(['\ufeff'+body],{type:'text/csv;charset=utf-8'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);return true}catch(_){return false}
}
function action(d){
 if(d.act==='apiDoc')return apiDocModal(d.key)
 if(d.act==='ord')return orderAction(d.key)
 if(d.act&&String(d.act).startsWith('shop'))return shopAction(d)
 if(d.act&&String(d.act).startsWith('auto'))return autoAction(d)
 const {act,key}=d
 if(act&&String(act).startsWith('mkt'))return mktAction(d)
 if(act&&/^ad[A-Z]/.test(act))return adAction(d)
 if(act&&act.startsWith('fin'))return finAction(d)
 if(act==='wsReset')return modal('重置 Shopee 与公共工作台','<p>仅清空 Shopee 与公共工作台的本机数据（草稿、在线商品、广告计划、营销活动、财务核销、待办、操作日志等），并恢复为初始示例数据。此操作不可撤销。</p><p class="muted">仅影响本机浏览器 localStorage（tengo.shopee.v17），不影响任何真实平台数据。</p><div class="actions"><button class="primary" data-act="wsResetDo">确认重置</button><button data-action="close">取消</button></div>')
 if(act==='wsResetDo'){
  if(roleOf()!=='管理员')return notify('仅管理员可重置')
  try{localStorage.removeItem(storageKey)}catch(_){return notify('重置失败，本地存储不可用')}
  location.reload();return
 }
 if(act==='more')return modal('更多操作','<p>当前币种 '+state.currency+' · 1 CNY = '+rates[state.currency][1]+' '+state.currency+'（固定演示汇率）<br>时间范围作用于统计报表，业务列表显示当前快照。</p>'+link('公共/平台店铺','店铺授权与同步')+btn('操作记录','history')+opButton('info','','统计口径'))
 if(act==='history')return modal('本机操作记录',historyTable())
 if(act==='claim')return claim(+key)
 if(act==='view'){state.byShop=!state.byShop;return render()}
 if(act==='owMore'){state.owMore=!state.owMore;return render()}
 if(act==='tkChart'){state.tkChart=key==='user'?'user':'day';return render()}
 if(act==='dMore'){state.dMore=!state.dMore;return render()}
 if(act==='draftMore')return draftMoreModal(key)
 if(act==='clearFilters'){state.owMore=false;state.dMore=false;state.q='';state.fSite='';state.fShop='';state.fState='';state.fCat='';state.fSrc='';state.fOwner='';state.fTgt='';state.fGlobal='';state.fPlatform='';state.fAssignee='';state.fSort='';state.fDir='';state.page=1;state.fType='';state.fOrigin='';state.fMode='';state.fTaskPipe='';state.fTaskType='';state.fTaskRange='';state.sTab='';state.gTab='';catFilter={open:false,l1:null,l2:null};return render()}
 if(act==='clearFilter'){const k=d.key;if(k==='q')state.q='';else if(k==='fCat'){state.fCat='';catFilter={open:false,l1:null,l2:null}}else state[k]='';state.page=1;return render()}
 if(act==='clearPick'){picked.clear();return render()}
 if(act==='page'){state.page=Math.max(1,+d.key||1);return render()}
 if(act==='spRegPg'){state.spRegPg=Math.max(1,+d.key||1);return render()}
 if(act==='pickAllFiltered'){
  if(current.id==='商品管理/采集箱')visibleDraftIds.forEach(id=>picked.add(id))
  else if(current.id==='商品管理/在线商品'){if(state.tab==='全球商品')gpVisibleIds.forEach(id=>gpPicked.add(id));else siVisibleKeys.forEach(k=>siPicked.add(k))}
  else if(current.id==='商品管理/发布记录')taskVisibleIds.forEach(id=>taskPicked.add(id))
  else if(current.id==='商品管理/模板管理')tplVisibleIds.forEach(id=>tplPicked.add(id))
  return render()
 }
 if(act==='toggleSku'){skuOpen.has(key)?skuOpen.delete(key):skuOpen.add(key);return render()}
 if(act==='fCatOpen'){const anc=state.fCat?catAncestors(state.fCat):[];catFilter={open:!catFilter.open,l1:anc[0]||null,l2:anc[1]||null};return render()}
 if(act==='fCatL1'||act==='fCatL2'){state.fCat=+key;catFilter.open=false;return render()}
 if(act==='fCatPick'){state.fCat=key?+key:'';catFilter.open=false;return render()}
 if(act==='attrMs'){readDraftForm();const [aid,opt]=key.split(':');const cur=String((editing.attributes||{})[aid]||'').split(',').map(x=>x.trim()).filter(Boolean);const at=cur.indexOf(opt);at<0?cur.push(opt):cur.splice(at,1);if(cur.length)editing.attributes[aid]=cur.join(',');else delete editing.attributes[aid];return openDraftForm()}
 if(act==='draftTierOptMove'){readDraftForm();const [i,j,dir]=key.split(':').map(Number),t=editing.tier&&editing.tier[i];if(!t)return openDraftForm();const nj=j+dir;if(nj<0||nj>=t.options.length)return openDraftForm();const [x]=t.options.splice(j,1);t.options.splice(nj,0,x);syncModelsFromTier();return openDraftForm()}
 if(act==='draftModelImg'){
  readDraftForm();const i=+key,m=(editing.models||[])[i];if(!m)return
  const imgs=editing.images||[]
  return modal('SKU 规格图 · '+(m.label||m.sku||'SKU '+i),imgs.length?`<p><small>从当前草稿的商品图片中选择该 SKU 的展示图（对应 model 的图片字段）；也可在「基本信息 → 商品图片」中先补充图片。</small></p><div class="mediaPickGrid">${imgs.map(x=>{const a=imgInfo(x);return `<button type="button" class="mediaAsset${m.image===a.id?' on':''}" data-act="draftModelImgSet" data-key="${i}:${a.id}"><span class="mThumb">${a.src?`<img src="${a.src}" alt="">`:icon('Images',22)}</span><small>${esc(a.name||'图片')}</small><em>${m.image===a.id?'当前使用':'点击选择'}</em></button>`}).join('')}</div><div class="actions">${btn('不设置图片','draftModelImgSet',i+':')}${btn('返回表单','draftModelImgSet','')}</div>`:`<p class="muted">当前草稿还没有商品图片，请先在「基本信息 → 商品图片」中添加。</p><div class="actions">${btn('返回表单','draftModelImgSet','')}</div>`,true)
 }
 if(act==='draftModelImgSet'){
  if(key){const [i,aid]=key.split(':');const m=(editing.models||[])[+i];if(m){if(aid)m.image=aid;else delete m.image}}
  return openDraftForm()
 }
 if(act==='formStep'||act==='formStepNext'||act==='formStepPrev'){
  let target=key
  if(act!=='formStep'){
   const order=['secBasic','secAttr','secSale','secShip','secOther'].filter(id=>document.getElementById(id))
   const cur=order.indexOf(dialog.querySelector('.dfStep.on')?.dataset.key)
   const ni=act==='formStepNext'?Math.min(order.length-1,cur+1):Math.max(0,(cur<0?0:cur)-1)
   target=order[ni]
  }
  const sec=document.getElementById(target);if(sec)sec.scrollIntoView({behavior:'smooth',block:'start'})
  dialog.querySelectorAll('.dfStep').forEach(b=>b.classList.toggle('on',b.dataset.key===target));return
 }
 if(act==='draftCancel'){editing=null;gpCtx=null;dialog.close();return render()}
 if(act==='draftNew'){
  const m=(key&&stores.find(s=>s.merchantId===key&&s.mode==='global'))||stores.find(s=>s.merchantId&&s.owner===(state.owner||'蓝鲸跨境')&&s.mode==='global')||stores[0]
  editing=makeBlankDraft('global:'+m.merchantId)
  catPick={open:false};attrOpen=false;formScrollTop=0
  return openDraftForm()
 }
 if(act==='draftNewStd'){
  const std=stores.filter(s=>s.mode==='standard')
  if(!std.length)return modal('新建普通商品','<p>当前没有未升级全球商品/本土店铺。全球商品请使用「新建商品」。</p>')
  return modal('新建普通商品 · 选择店铺','<p>普通店铺（未升级全球商品或本土店）直接调用 product.add_item。</p>'+std.map(s=>`<button class="result" data-act="draftNewStdPick" data-key="${s.i}">${s.name}<small>${s.code} · ${s.type}${s.upgraded?'':' · 未升级全球商品'}</small></button>`).join(''))
 }
 if(act==='draftNewStdPick'){
  editing=makeBlankDraft('s:'+key)
  catPick={open:false};attrOpen=false;formScrollTop=0
  return openDraftForm()
 }
 if(act==='newMenu')return newProductMenu()
 if(act==='draftBlankGlobal'){editing=makeBlankDraft('global:'+key);catPick={open:false};attrOpen=false;formScrollTop=0;return openDraftForm()}
 if(act==='draftBlankStd'){editing=makeBlankDraft('s:'+key);catPick={open:false};attrOpen=false;formScrollTop=0;return openDraftForm()}
 if(act==='newFromTpl'){const t=db.templates.find(x=>x.id===key);if(!t)return;return newDraftTargetModal('从商品模板新建 · '+t.name,`选择创建目标主体 / 店铺：生成草稿后自动展开模板「${esc(t.name)}」的全部区块（资料 + 引用物流 / 定价 / 尺码表）`,'draftFromTplGo',t.id+'|')}
 if(act==='draftFromTplGo'){
  const [tplId,tgt]=String(key).split('|');const tpl=db.templates.find(x=>x.id===tplId);const d=makeBlankDraft(tgt);if(!d)return
  if(tpl){const plan=tplPlan(tpl,d,'overwrite',false);log(d.shopIdx??stores.findIndex(s=>s.merchantId===d.merchantId),'从商品模板「'+tpl.name+'」新建草稿（写入 '+plan.changed+' 项'+(plan.skipped.length?'，跳过 '+plan.skipped.length+' 项':'')+'） · '+d.id,{draftId:d.id});notify('已从模板「'+tpl.name+'」新建草稿：写入 '+plan.changed+' 项'+(plan.skipped.length?'，跳过 '+plan.skipped.length+' 项（'+plan.skipped[0].reason+'）':''))}
  editing=d;catPick={open:false};attrOpen=false;formScrollTop=0;return openDraftForm()
 }
 if(act==='newPickImg'){const a=assetById(key);if(!a)return;return newDraftTargetModal('带图新建 · '+a.name,`已选图片「${esc(a.name)}」（${esc(a.lib)}）。只带入图片作主图，标题 / 类目 / 属性 / 规格仍需人工完善——不调用任何视觉识别接口`,'draftFromImg',a.id+'|')}
 if(act==='draftFromImg'){
  const [assetId,tgt]=String(key).split('|');const a=assetById(assetId);const d=makeBlankDraft(tgt);if(!d)return
  if(a&&a.type==='image')d.images=[a.id]
  log(d.shopIdx??stores.findIndex(s=>s.merchantId===d.merchantId),'带图新建草稿（素材：'+(a?a.name:assetId)+'） · '+d.id,{draftId:d.id})
  editing=d;catPick={open:false};attrOpen=false;formScrollTop=0;notify('已带入图片「'+(a?a.name:assetId)+'」作主图，其余字段请继续完善');return openDraftForm()
 }
 if(act==='inOnline'){
  const id=key;dialog.close();state.tab='全球商品';go('商品管理/在线商品');setTimeout(()=>openGlobalDetail(id),60);return
 }
 if(act==='draftEdit'||act==='draftFix'){
  const src=getDraft(key);if(!src)return
  editing=JSON.parse(JSON.stringify(src));editing._new=false;catPick={open:false};attrOpen=false;formScrollTop=0
  if(act==='draftFix'){
   const fx=draftFixList(editing)
   if(!fx.html.length){notify('该草稿预检已全部通过，无需修复');return}
   editing._jump=fx.first
   return openDraftForm(fx.html)
  }
  if(editing.assignee&&editing.assignee!==state.user)notify('该草稿负责人为 '+(member(editing.assignee)?.name||editing.assignee)+'，你正在以协作者身份编辑；保存不会变更负责人（接手请用「转交」）')
  return openDraftForm()
 }
 if(act==='draftModelAdd'){readDraftForm();editing.models.push({globalModelId:null,label:'',sku:'',price:0,stock:0,cost:0});return openDraftForm()}
 if(act==='draftModelDel'){readDraftForm();editing.models.splice(+key,1);return openDraftForm()}
 if(act==='draftTierAdd'){readDraftForm();if((editing.tier||[]).length>=2){notify('规格维度最多 2 个');return}editing.tier=[...(editing.tier||[]),{name:'',options:[]}];return openDraftForm()}
 if(act==='draftTierDel'){readDraftForm();editing.tier=(editing.tier||[]).filter((_,i)=>i!==+key);if(!editing.tier.length){const b=(editing.models||[])[0]||{};editing.models=[{globalModelId:b.globalModelId||null,label:'默认',tiers:[],sku:b.sku||'',price:b.price||0,stock:b.stock||0,cost:b.cost||0}]}else syncModelsFromTier();return openDraftForm()}
 if(act==='draftTierClear'){readDraftForm();const b=(editing.models||[])[0]||{};editing.tier=[];editing.models=[{globalModelId:b.globalModelId||null,label:'默认',tiers:[],sku:b.sku||'',price:b.price||0,stock:b.stock||0,cost:b.cost||0}];return openDraftForm()}
 if(act==='draftTierOptAdd'){
  readDraftForm();const i=+key,inp=dialog.querySelector('.tierOptInput[data-ti="'+i+'"]'),t=editing.tier&&editing.tier[i]
  if(!t)return openDraftForm()
  const vals=((inp&&inp.value)||'').split(/[,，、]/).map(x=>x.trim()).filter(Boolean)
  if(!t.name.trim()){notify('请先填写规格名称，如 颜色');return openDraftForm()}
  if(!vals.length){notify('请输入规格值');return openDraftForm()}
  const add=vals.filter(v=>!t.options.includes(v)),over=t.options.length+add.length-20
  if(over>0){notify('每个规格维度最多 20 个规格值，已忽略超出的 '+over+' 个');add.splice(add.length-over)}
  add.forEach(v=>t.options.push(v))
  syncModelsFromTier();return openDraftForm()
 }
 if(act==='draftTierOptDel'){readDraftForm();const [i,j]=key.split(':').map(Number),t=editing.tier&&editing.tier[i];if(!t)return openDraftForm();t.options.splice(j,1);if(t.options.length)syncModelsFromTier();else if(!editing.models.some(m=>m.tiers&&m.tiers.length)){const b=(editing.models||[])[0]||{};editing.models=[{globalModelId:b.globalModelId||null,label:'默认',tiers:[],sku:b.sku||'',price:b.price||0,stock:b.stock||0,cost:b.cost||0}]}return openDraftForm()}
 if(act==='draftGenModels'){readDraftForm();const dims=(editing.tier||[]).filter(t=>t.name&&t.options.length);if(!dims.length){notify('请先填写规格名称并添加规格值');return openDraftForm()}syncModelsFromTier();return openDraftForm()}
 if(act==='draftBulkApply'){
  readDraftForm();const bp=dialog.querySelector('#bulkPrice'),bs=dialog.querySelector('#bulkStock')
  const pv=bp&&bp.value!==''?+bp.value:null,sv=bs&&bs.value!==''?+bs.value:null
  if(pv==null&&sv==null){notify('请输入要批量填充的售价或库存');return openDraftForm()}
  editing.models.forEach(m=>{if(pv!=null&&pv>0)m.price=pv;if(sv!=null&&sv>=0){if(m.loc&&Object.keys(m.loc).length){m.loc={...m.loc,CNZ:sv};m.stock=sumVals(m.loc)}else m.stock=sv}})
  return openDraftForm()
 }
 if(act==='catOpen'){readDraftForm();const anc=editing.categoryId?catAncestors(editing.categoryId):[];catPick={open:!catPick.open,l1:anc[0]||null,l2:anc[1]||null};return openDraftForm()}
 if(act==='catL1'){readDraftForm();catPick={open:true,l1:+key,l2:null};return openDraftForm()}
 if(act==='catL2'){readDraftForm();catPick={open:true,l1:catPick.l1,l2:+key};return openDraftForm()}
 if(act==='catPick'){readDraftForm();editing.categoryId=+key;editing.categoryName=catPath(+key);editing.attributes={};catPick={open:false};return openDraftForm()}
 if(act==='catClose'){readDraftForm();catPick={open:false};return openDraftForm()}
 if(act==='attrToggle'){readDraftForm();attrOpen=!attrOpen;return openDraftForm()}
 if(act==='mediaOpen'){readDraftForm();mediaPick={target:key,tab:'素材库'};return openMediaPicker()}
 if(act==='mediaTab'){if(!mediaPick)return;mediaPick.tab=key;return openMediaPicker()}
 if(act==='mediaBack'){return openDraftForm()}
 if(act==='mediaChoose'){
  const a=mediaAssets.find(x=>x.id===key);if(!a||!editing)return
  if(a.type==='video')editing.video={id:a.id,name:a.name,lib:a.lib,dur:a.dur,size:a.size}
  else{
   editing.images=editing.images||[]
   if(editing.images.length>=9)notify('最多 9 张图片')
   else if(!editing.images.includes(a.id))editing.images.push(a.id)
  }
  return openDraftForm()
 }
 if(act==='mediaRemove'){readDraftForm();editing.images=editing.images||[];editing.images.splice(+key,1);return openDraftForm()}
 if(act==='mediaMain'){readDraftForm();const x=(editing.images||[]).splice(+key,1)[0];if(x!==undefined)editing.images.unshift(x);return openDraftForm()}
 if(act==='videoRemove'){readDraftForm();editing.video=null;return openDraftForm()}
 if(act==='draftSave'){
  readDraftForm()
  const errs=draftErrors(editing)
  if(errs.length)return openDraftForm(errs)
  const syncInfoEl=dialog.querySelector('#dSyncInfo'),syncPriceEl=dialog.querySelector('#dSyncPrice')
  const doInfo=syncInfoEl?syncInfoEl.checked:true,doPrice=syncPriceEl?syncPriceEl.checked:true
  editing.syncInfo=doInfo;editing.syncPrice=doPrice
  if(editing.type==='global'){editing.models.forEach(m=>{if(!m.globalModelId)m.globalModelId='GM'+String(++db.seq.model)})}
  if(!editing.source)editing.source={type:'本地新建',productId:null,collectedAt:nowStr()}
  if(!editing.attributes)editing.attributes={}
  if(!Array.isArray(editing.tier))editing.tier=[]
  if(!Array.isArray(editing.images))editing.images=[]
  delete editing._new
  editing.updatedAt=nowStr()
  const savedId=editing.id,pubMode=d.pub||'',msgs=[]
  const i=db.drafts.findIndex(x=>x.id===editing.id)
  if(i<0){
   db.drafts.push(editing)
   log(editing.shopIdx??stores.findIndex(s=>s.merchantId===editing.merchantId),'创建'+(editing.type==='global'?'全球商品草稿':'普通商品草稿')+' · '+editing.name,{draftId:editing.id})
   msgs.push('商品资料已保存')
  }else{
   const old=db.drafts[i]
   const metaChanged=old.categoryId!==editing.categoryId||old.brand!==editing.brand||JSON.stringify(old.attributes||{})!==JSON.stringify(editing.attributes||{})||JSON.stringify(old.tier||[])!==JSON.stringify(editing.tier||[])
   db.drafts[i]=editing
   log(editing.shopIdx??stores.findIndex(s=>s.merchantId===editing.merchantId),(editing.globalItemId?'更新商品资料（global_product.update_global_item） · ':'更新商品资料 · ')+editing.name,{draftId:editing.id})
   if(editing.type==='global'){
    const r=syncGlobalToShops(editing,{info:doInfo,price:doPrice})
    if(editing.globalItemId&&r.stockN)log(stores.findIndex(s=>s.merchantId===editing.merchantId),'同步已发布的 '+r.stockN+' 个站点（update_global_item / update_price / update_stock + set_sync_field） · '+editing.name,{draftId:editing.id})
    msgs.push('已保存')
    if(r.stockN){
     if(doInfo)msgs.push('update_global_item 已同步 '+r.synced+' 个站点（标题/描述/图片/视频/发货天数）')
     if(doPrice){if(r.priceN)msgs.push('update_price 已同步 '+r.priceN+' 个站点价格');if(r.skippedPrice.length)msgs.push('超价格区间保留原价：'+r.skippedPrice.join('、'))}
     if(!doInfo&&!doPrice)msgs.push('未开启信息/价格同步，仅 update_stock 同步共享库存（'+r.stockN+' 个站点）')
    }
   }else{
    msgs.push('商品资料已保存')
    if((editing.targets||[]).some(t=>t.status==='成功'&&t.itemId))msgs.push('已发布的普通商品请到「在线商品 → 店铺商品 → 编辑」修改（product.update_item / update_price / update_stock）')
   }
   if(metaChanged&&(editing.targets||[]).some(t=>t.status==='成功'))msgs.push('类目/属性/品牌/重量尺寸/成色/item_sku 属 MTSKU 字段，仅保存到全球商品，不回写已发布店铺商品')
  }
  save();dialog.close();editing=null
  if(pubMode==='global'){
   render()
   const gid=createGlobalItem(getDraft(savedId))
   save()
   if(!gid){notify('商品资料已保存，但全球商品创建失败：'+(lastGlobalErr||'预检未通过'));return publishModal(savedId)}
   notify('已创建全球商品 '+gid+'（未发布，可随时发布到店铺）')
   return openGlobalDetail(savedId)
  }
  if(pubMode){render();return publishModal(savedId)}
  notify(msgs.join('；'))
  if(gpCtx){const gid=gpCtx;render();return openGlobalDetail(gid)}
  return render()
 }
 if(act==='draftSource'){
  const d=getDraft(key);if(!d)return
  const so=d.source||{},p=so.productId!=null?products[so.productId]:null
  return modal('来源信息 · '+esc(d.name||d.id),`<div class="tlMeta"><span>来源类型 <b>${esc(so.type||'公共采集')}</b></span><span>来源平台 <b>${esc(so.platform||'—')}</b></span><span>采集时间 <b>${esc(so.collectedAt||'—')}</b></span></div>
   <div class="srcBox"><div><small>来源商品</small><b>${esc(p?p.name:d.name||'—')}</b></div><div><small>来源链接</small>${so.url?`<a href="${esc(so.url)}" target="_blank" rel="noopener noreferrer">${esc(so.url)}</a>`:'<span class="muted">本地新建，无来源链接</span>'}</div><div><small>来源价 / 成本（CNY）</small><b>${so.cost!=null?'¥'+so.cost:'—'}</b></div><div><small>采集商品 ID</small><b>${so.productId!=null?so.productId:'—'}</b></div>${p&&p.platform?`<div><small>来源类目</small><b>${esc(p.category)}</b></div>`:''}</div>
   <div class="actions">${btn('编辑草稿','draftEdit',d.id)}${btn('关闭','draftCancel')}</div>`,true)
 }
 if(act==='taskDetail'){
  const t=db.publishTasks.find(x=>x.taskId===key);if(!t)return
  const d=getDraft(t.draftId),s=stores[t.shopIdx],lbl=['待发布','发布中'].includes(t.status)?'处理中':t.status,p=taskPipeline(t),ec=taskErrCode(t),dur=taskDuration(t)
  const ur=taskUserReason(t),stg=taskStage(t),gid=t.globalItemId||(d&&d.globalItemId)||''
  const req=p==='product'
   ?[['接口','product.add_item（shop 级，一次 1 家店）'],['item_name',t.productName||'—'],['shop_id',s?.shopId??'—'],['shop_region',t.shopRegion||'—'],['category_id',d?.categoryId??'—'],['image',((d?.images||[]).length)+' 张'],['model',d?((d.models||[]).length+' 个 SKU'+(d.tier&&d.tier.length?' · tier: '+d.tier.map(x=>x.name+'('+x.options.join('/')+')').join(' + '):'')):'—']]
   :[['接口','global_product.create_publish_task（单店一次）→ get_publish_task_result'],['global_item_id',gid||'—'],['shop_id',s?.shopId??'—'],['shop_region',t.shopRegion||'—'],['publish_task_id',taskPublishTaskId(t)],['merchant_id',s?.merchantId||'—'],['model','MTSKU 全部 SKU 随全球商品发布']]
  const pre=(d?preflight(d).filter(x=>!x.ok):[])
  const prog=p==='global'?`<h4 class="formSec">两步发布进度</h4>
   <div class="pubStep ${gid?'done':'bad'}"><span class="psNo">${gid?'✓':'1'}</span><div class="psBody"><b>第 1 步 · 创建全球商品（add_global_item · merchant 级）</b><p>${gid?`已完成，<code>global_item_id</code> = <b>${esc(gid)}</b>，重试不会重建`:'未完成：全球商品还没有创建，重试会先补这一步'}</p></div></div>
   <div class="pubStep ${t.status==='成功'?'done':t.status==='失败'?'bad':''}"><span class="psNo">${t.status==='成功'?'✓':'2'}</span><div class="psBody"><b>第 2 步 · 发布到店铺（create_publish_task · 单店一次）</b><p>${t.status==='成功'?`已完成，店铺商品 <code>item_id</code> = <b>${esc(t.itemId||'—')}</b>`:t.status==='待核实'?'平台还没返回结果：先「重新查询结果」，确认失败后再重新发布':t.status==='失败'?(gid?'这一步失败，但全球商品已创建好：点「重新发布到该店铺」只重发这一步，其他已成功店铺不受影响':'先补完第 1 步后才会执行这一步'):'等待提交'}</p></div></div>`:''
  const resBox=ur
   ?`<div class="failBox"><b>${esc(ur.text)}</b><p>${esc(ur.tip)}</p></div>${table(['项目','内容'],[['状态',stateTag(lbl)],['当前阶段',esc(stg.label)],['下一步怎么做',esc(ur.tip)]])}`
   :`${table(['项目','内容'],[['状态',stateTag(lbl)],['item_id（店铺商品 ID）',t.itemId?`<b>${esc(t.itemId)}</b>`:'—'],['global_item_id',esc(gid||'—')]])}`
  return modal('发布任务详情 · '+esc(t.taskId),
   `<h4 class="formSec">① 任务信息</h4>
   ${table(['字段','值'],[
    ['任务ID',esc(t.taskId)],['发布人',esc(userName(t.operator))],['发布链路',p==='product'?'普通商品链路 · product.add_item':'全球商品链路 · add_global_item → create_publish_task → get_publish_task_result'],
    ['当前阶段',esc(stg.label)],['目标店铺',esc(s?.name||'—')+'（shop_id '+(s?.shopId??'—')+' · '+esc(t.shopType||(s?shopKind(s).label:'—'))+'）'],
    ['merchant_id',esc(s?.merchantId||'—（未升级 / 本土店无 merchant）')],['global_item_id',esc(gid||'—')],['shop_region',esc(t.shopRegion||'—')],
    ['提交次数','第 '+(t.attempt||1)+' 次'],['创建时间',esc(t.createdAt||'—')],['提交时间',esc(t.submittedAt||t.createdAt||'—')],['完成时间',esc(t.finishedAt||t.updatedAt||'—')],['耗时',dur!==''?dur+' 秒':'—']])}
   ${prog}
   <h4 class="formSec">② 请求参数快照</h4>
   ${table(['参数','值'],req.map(([a,b])=>[esc(a),esc(String(b))]))}
   <h4 class="formSec">③ 结果与下一步</h4>
   ${resBox}
   <div class="pfGrid">${pre.map(x=>`<div class="pfItem ${x.warn?'warn':'bad'}"><span class="pfIco">${x.warn?'⚠':'✗'}</span><div><b>${esc(x.label)}</b>${x.hint?`<small>${esc(x.hint)}</small>`:''}</div></div>`).join('')||'<p class="muted">关联草稿当前预检通过（无未通过项）。</p>'}</div>
   <details class="apiNotes"><summary>技术信息（排查用，平时不用看）</summary>${table(['字段','值'],[['publish_task_id',esc(taskPublishTaskId(t))],['错误码（error_code）',ec?esc(ec):'—'],['平台原始返回',esc(t.failReason||'—')]])}</details>
   <h4 class="formSec">④ 可执行操作</h4>
   <div class="actions">${t.status==='待核实'?btn('重新查询结果','taskQuery',t.taskId,'primary'):t.status==='失败'?btn(p==='global'?(gid?'重新发布到该店铺（复用 '+gid+'）':'重新创建全球商品并发布到该店铺'):'重新发布到该店铺','taskRetry',t.taskId,'primary'):''}${t.itemId?btn('查看店铺商品','viewShopItem',t.shopIdx+':'+t.itemId):''}${d?btn('编辑草稿资料','draftEdit',d.id):''}${s?.upgraded&&gid&&d?btn('编辑全球商品','draftEdit',d.id):''}${btn('关闭','draftCancel')}</div>`,true)
 }
 if(act==='tplPick'){readDraftForm();return templatePickModal('tplPreview','套用模板 · 选择模板')}
 if(act==='tplPreview')return tplPreviewModal(key)
 if(act==='tplBack')return openDraftForm()
 if(act==='tplApply'||act==='tplApplyFill'){
  const tpl=resolveTpl(key);if(!tpl||!editing)return openDraftForm()
  const mode=act==='tplApplyFill'?'fill':'overwrite'
  const plan=tplPlan(tpl,editing,mode,false)
  if(db.drafts.some(x=>x.id===editing.id)){
   editing.updatedAt=nowStr()
   log(editing.shopIdx??(editing.targets?.[0]?.shopIdx??stores.findIndex(s=>s.merchantId===editing.merchantId)),'套用'+tplNameOf(tpl)+'「'+tpl.name+'」v'+(tpl.version||1)+'（'+(mode==='fill'?'仅补空白':'覆盖已填')+'，写入 '+plan.changed+' 项） · '+(editing.name||editing.id),{draftId:editing.id})
  }
  notify('已套用「'+tpl.name+'」：写入 '+plan.changed+' 项'+(plan.skipped.length?'，跳过 '+plan.skipped.length+' 项（'+plan.skipped[0].reason+'）':'')+'。保存草稿后生效')
  return openDraftForm()
 }
 if(act==='tplSave'){readDraftForm();const ds=draftShopIdxs(editing);return modal('存为商品模板',`<p><small>将保存当前草稿的标题、描述、品牌、保存状况、保修期、产地、SKU 预设；重量 / 包裹尺寸 / 发货天数会匹配或新建为「物流模板」并被本商品模板引用（不存副本），尺码表保存为引用；勾选下方项再带上类目属性与规格、作用域。图片 / 视频属于商品实例，不写入模板。</small></p><label class="full">模板名称<input id="tplName" value="${esc((editing.name||'商品')+' 模板')}" maxlength="40"></label><div class="chkRow"><label class="chk"><input type="checkbox" id="tplSaveCat" ${editing.categoryId?'checked':''} ${editing.categoryId?'':'disabled'}><span>绑定当前类目${editing.categoryId?'（'+esc(catPath(editing.categoryId))+'）的属性与规格，仅同类目可套用':'（请先选择类目）'}</span></label><label class="chk"><input type="checkbox" id="tplSaveShops" ${ds.length?'':'disabled'}><span>仅适用于本草稿的目标店铺${ds.length?'（'+ds.map(i=>esc(stores[i]?.name||i)).join('、')+'）':'（未分配店铺）'}</span></label></div><div class="actions">${btn('取消','tplBack')}<button class="primary" data-act="tplSaveDo">保存模板</button></div>`,true)}
 if(act==='tplSaveDo'){
  const nm=($('#tplName')?.value||'').trim();if(!nm)return notify('请填写模板名称')
  const bindCat=!!($('#tplSaveCat')?.checked&&editing.categoryId),bindShops=!!$('#tplSaveShops')?.checked
  const sc=effectiveSizeChart(editing),scRef=(()=>{if(!sc)return null;if(sc.type==='template'){const x=db.sizeCharts.find(y=>y.sizeChartId===sc.sizeChartId);return x?{type:'platform',scId:x.id,sizeChartId:x.sizeChartId,name:x.name,categoryId:x.categoryId}:null}return sc.imageId?{type:'image',assetId:sc.imageId}:null})()
  // 物流参数不存进商品模板：匹配已有物流模板，没有则新建一份并被引用（引用关系，不存副本）
  let logiId=null
  if(editing.weight>0||!dimEmpty(editing.dim)||editing.daysToShip>0){
   const w=+editing.weight||0,dd=editing.daysToShip||0,dm=editing.dim?{l:+editing.dim.l||0,w:+editing.dim.w||0,h:+editing.dim.h||0}:null
   const ex=db.templates.find(x=>x.type==='logistics'&&x.status==='active'&&x.weight===w&&x.daysToShip===dd&&JSON.stringify(x.dim||null)===JSON.stringify(dm))
   if(ex)logiId=ex.id
   else{const lid='TPL'+String(++db.seq.tpl);db.templates.push({id:lid,type:'logistics',schema:2,name:nm+' · 物流',status:'active',version:1,scope:{categoryId:null,categoryName:'不限类目',shopIdxs:[]},weight:w,dim:dm,daysToShip:dd,note:'由草稿存为商品模板时自动创建',updatedAt:nowStr(),by:state.user});logiId=lid}
  }
  // 定价不存进商品模板：若草稿全部 SKU 的售价与某份启用的定价模板按成本算出的结果一致，则直接引用该定价模板
  let priceId=null
  if((editing.models||[]).length&&editing.models.every(m=>m.price>0&&m.cost>0)){
   const pt=db.templates.find(x=>{if(x.type!=='pricing'||x.status!=='active')return false;const fm=pricingFormula(x);if(!fm.valid)return false;return editing.models.every(m=>Math.abs(fm.calc(+m.cost)- +m.price)<1e-6)})
   if(pt)priceId=pt.id
  }
  const t={id:'TPL'+String(++db.seq.tpl),type:'product',schema:2,name:nm,status:'active',version:1,scope:{categoryId:bindCat?editing.categoryId:null,categoryName:bindCat?catPath(editing.categoryId):'不限类目',shopIdxs:bindShops?draftShopIdxs(editing):[]},title:editing.name||'',description:editing.description||'',brand:editing.brand||'',condition:editing.condition,warranty:editing.warranty,origin:editing.origin||'',remark:editing.remark||'',models:JSON.parse(JSON.stringify(editing.models||[])),tier:bindCat&&(editing.tier||[]).length?JSON.parse(JSON.stringify(editing.tier)):null,attributes:bindCat&&Object.keys(editing.attributes||{}).length?{...editing.attributes}:null,logisticsTplId:logiId,pricingTplId:priceId,sizeChartRef:scRef,updatedAt:nowStr(),by:state.user}
  db.templates.unshift(t);save();notify('已保存商品模板「'+nm+'」（可在「模板管理 → 商品模板」编辑 / 停用 / 删除）');return openDraftForm()
 }
 // —— 模板管理页操作 ——
 if(act==='clearTplFilter'){state.fTplQ='';state.fTplState='';state.fTplShop='';return render()}
 if(act==='tplNew'){
  const ty=key||'product'
  // 新建：先只在内存里建草稿（tplDraft），点「保存模板」才写入 db，直接关闭 / 取消不会留下空模板
  tplDraft={id:'TPL'+String(++db.seq.tpl),type:ty,schema:2,name:'',status:'active',version:0,scope:{categoryId:null,categoryName:'',shopIdxs:[]},title:'',description:'',brand:'',weight:ty==='pricing'?0:.3,dim:ty==='pricing'?null:{w:10,l:10,h:10},daysToShip:ty==='pricing'?0:2,condition:'NEW',warranty:0,origin:'中国',remark:'',models:[{globalModelId:null,label:'默认',tiers:[],sku:'',price:0,stock:0,cost:0}],tier:null,attributes:null,multiplier:ty==='pricing'?0:0,logisticsTplId:null,pricingTplId:null,sizeChartRef:null,note:'',_new:true,updatedAt:nowStr(),by:state.user}
  if(ty==='product')return openTplEditor(tplDraft,true)
  return tplSubEditor(tplDraft,true)
 }
 if(act==='tplFormSave')return saveTplForm()
 if(act==='tplEditCancel'){
  tplDraft=null
  // 从商品模板表单进来新建 / 编辑子模板：取消后回到商品模板表单（已填内容不丢）
  if(tplInlineBack){tplInlineBack=null;formScrollTop=tplInlineScroll;tplKeepScroll=true;return openDraftForm()}
  dialog.close();return render()
 }
 if(act==='tplStep'||act==='tplStepNext'||act==='tplStepPrev'){
  const steps=[...dialog.querySelectorAll('.dfStep')];if(!steps.length)return
  const cur=steps.findIndex(b=>b.classList.contains('on'))
  const target=act==='tplStep'?key:(steps[act==='tplStepNext'?Math.min(steps.length-1,cur+1):Math.max(0,cur-1)]||{}).dataset?.key
  const sec=target&&document.getElementById(target);if(sec)sec.scrollIntoView({behavior:'smooth',block:'start'})
  steps.forEach(b=>b.classList.toggle('on',b.dataset.key===target));return
 }
 if(act==='tplInlineNew'||act==='tplInlineEdit'){
  if(!editing||!editing._tpl)return
  tplFormSnap()
  tplInlineScroll=dialog.querySelector('.dfMain')?.scrollTop||0
  const ty=key
  let t
  if(act==='tplInlineNew'){
   tplDraft={id:'TPL'+String(++db.seq.tpl),type:ty,schema:2,name:'',status:'active',version:0,scope:{categoryId:null,categoryName:'',shopIdxs:[]},weight:ty==='pricing'?0:.3,dim:ty==='pricing'?null:{w:10,l:10,h:10},daysToShip:ty==='pricing'?0:2,note:'',_new:true,updatedAt:nowStr(),by:state.user}
   t=tplDraft
  }else{
   const sel=dialog.querySelector(ty==='logistics'?'#tplRefLogi':'#tplRefPrice'),id=sel&&sel.value
   t=id&&db.templates.find(x=>x.id===id&&x.type===ty)
   if(!t)return notify('请先在「'+(ty==='logistics'?'物流':'定价')+'模板引用」下拉里选择要编辑的模板')
  }
  tplInlineBack={type:ty==='logistics'?'logisticsTplId':'pricingTplId'}
  return tplSubEditor(t,act==='tplInlineNew')
 }
 if(act==='tplEdit'){const t=db.templates.find(x=>x.id===key);if(!t)return render();return t.type==='product'?openTplEditor(t,false):tplSubEditor(t,false)}
 if(act==='tplEditSave'){
  const t=tplDraft&&tplDraft.id===key?tplDraft:db.templates.find(x=>x.id===key);if(!t)return render()
  const nm=($('#tplName')?.value||'').trim();if(!nm)return notify('请填写模板名称')
  const shopIdxs=[...dialog.querySelectorAll('.tplShopChk:checked')].map(el=>+el.value)
  const catEl=$('#tplCat'),cid=catEl&&catEl.value?+catEl.value:null
  const num=id=>{const el=$(id);return el?+(el.value||0):0}
  if(t.type==='product'||t.type==='logistics'){
   const w=num('#tplWeight'),d=num('#tplDays'),ws=[num('#tplDimW'),num('#tplDimL'),num('#tplDimH')]
   const wr=t.type==='product'?num('#tplWarranty'):0
   if(!(w>0&&w<=100))return notify('重量需为 0–100 kg')
   if(!(Number.isInteger(d)&&d>=1&&d<=10))return notify('发货天数需为 1–10 的整数')
   if(ws.some(x=>x)&&!ws.every(x=>Number.isInteger(x)&&x>0&&x<=200))return notify('包装尺寸宽 / 长 / 高需为 1–200 的整数（cm），或全部留空')
   if(t.type==='product'&&!(Number.isInteger(wr)&&wr>=0&&wr<=1200))return notify('保修期需为 0–1200 的整数（月）')
   t.weight=w;t.daysToShip=d;t.dim=ws.every(x=>x>0)?{w:ws[0],l:ws[1],h:ws[2]}:null
   if(t.type==='product'){t.warranty=wr;t.brand=($('#tplBrand')?.value||'').trim();t.condition=$('#tplCond')?.value||'NEW';t.origin=($('#tplOrigin')?.value||'').trim();const keep=$('#tplKeepCat');if(keep&&!keep.checked){t.tier=null;t.attributes=null}}
  }else if(t.type==='logistics'){t.note=($('#tplNote')?.value||'').trim()}
  else{
   const comm=num('#tplComm'),txn=num('#tplTxn'),svc=num('#tplSvc'),ads=num('#tplAds'),disc=num('#tplDisc'),pv=num('#tplProfitVal'),pm=$('#tplProfitMode')?.value==='amount'?'amount':'margin'
   if([comm,txn,svc,ads,disc,pv].some(x=>x<0))return notify('费率与目标利润不能为负数')
   if(comm+txn+svc+ads+disc+(pm==='margin'?pv:0)>=95)return notify('各项费率 + 折扣预留 + 目标毛利合计需小于 95%')
   Object.assign(t,{mode:'full',cost:num('#tplCost'),domesticShip:num('#tplDomShip'),packaging:num('#tplPack'),firstLeg:num('#tplFirstLeg'),commissionPct:comm,txnPct:txn,servicePct:svc,adsPct:ads,profitMode:pm,profitVal:pv,discountPct:disc,round:$('#tplRound')?.value||'2'})
   delete t.multiplier
   t.note=($('#tplNote')?.value||'').trim()
  }
  t.name=nm;t.scope={categoryId:t.type==='pricing'?null:cid,categoryName:t.type==='pricing'?'不限类目':(cid?catPath(cid):'不限类目'),shopIdxs}
  const isNew=!!t._new;delete t._new
  t.version=(t.version||0)+1;t.updatedAt=nowStr();t.by=state.user
  if(isNew)db.templates.unshift(t)
  const back=tplInlineBack;tplInlineBack=null;tplDraft=null
  log(shopIdxs[0]??(scoped()[0]?.i??0),'保存'+tplNameOf(t)+'「'+nm+'」v'+t.version+'（本地模板）')
  save();dialog.close();notify('已保存'+tplNameOf(t)+'「'+nm+'」v'+t.version)
  // 从商品模板表单进来新建 / 编辑：回到商品模板表单，并把刚保存的模板填进对应引用下拉
  if(back&&editing&&editing._tpl){editing._tpl[back.type]=t.id;formScrollTop=tplInlineScroll;tplKeepScroll=true;return openDraftForm()}
  return render()
 }
 if(act==='tplCopy'){
  const s=db.templates.find(x=>x.id===key);if(!s)return
  const c=JSON.parse(JSON.stringify(s));c.id='TPL'+String(++db.seq.tpl);c.name=(s.name||'未命名')+' · 副本';c.version=1;c.status='active';c.updatedAt=nowStr();c.by=state.user
  db.templates.unshift(c);save();notify('已复制为「'+c.name+'」');return render()
 }
 if(act==='tplToggle'){
  const t=db.templates.find(x=>x.id===key);if(!t)return
  t.status=t.status==='disabled'?'active':'disabled';t.updatedAt=nowStr();t.by=state.user
  save();notify('模板「'+t.name+'」已'+(t.status==='disabled'?'停用（不再出现在套用列表）':'启用'));return render()
 }
 if(act==='tplDel'){
  const t=db.templates.find(x=>x.id===key);if(!t)return
  const users=tplRefUsers(t)
  if(users.length)return modal('无法删除 · 模板正被商品模板引用',`<p>${tplNameOf(t)}「<b>${esc(t.name)}</b>」正被 <b>${users.length}</b> 个商品模板引用：${users.map(u=>`<b>${esc(u.name)}</b>（${u.id}）`).join('、')}。删除会导致这些商品模板的引用失效；请先到对应商品模板解除引用，或把本模板改为停用。</p><div class="actions">${btn('关闭','draftCancel')}${btn('停用该模板','tplToggle',t.id)}</div>`)
  return modal('删除模板 · '+esc(t.name),`<p>将删除${tplNameOf(t)}「<b>${esc(t.name)}</b>」（${t.id}）。当前作用域内有 <b>${tplUsableDrafts(t)}</b> 份草稿可套用该模板；删除后不再出现在套用列表，已写入草稿的字段不会回退。</p><div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="tplDelDo" data-key="${t.id}">确认删除</button></div>`)
 }
 if(act==='tplDelDo'){
  const t=db.templates.find(x=>x.id===key)
  if(t&&tplRefUsers(t).length){dialog.close();notify('该模板仍被商品模板引用，无法删除');return render()}
  db.templates=db.templates.filter(x=>x.id!==key);save();dialog.close();notify('已删除模板'+(t?'「'+t.name+'」':''));return render()
 }
 if(act==='tplCalc')return pricingCalcModal(key)
 if(act==='tplCalcRef'){tplFormSnap();tplInlineScroll=dialog.querySelector('.dfMain')?.scrollTop||0;return pricingCalcModal(key,true)}
 if(act==='tplCalcBack'){dialog.close();if(!(editing&&editing._tpl))return render();formScrollTop=tplInlineScroll;tplKeepScroll=true;return openDraftForm()}
 if(act==='scSync'){
  const ss=scoped();if(!ss.length)return notify('当前范围没有店铺')
  let n=0;ss.forEach(s=>{Object.keys(sizeChartRules).forEach(cid=>{db.sizeCharts.filter(x=>x.shopIdx===s.i&&x.categoryId===+cid).forEach(x=>{x.syncedAt=nowStr();n++})});db.scSync[s.i]={at:nowStr()}})
  log(ss[0].i,'同步平台尺码表模板 '+n+' 个（'+ss.length+' 家店铺 · get_size_chart_list / get_size_chart_detail 只读）')
  save();notify('已同步 '+ss.length+' 家店铺的 '+n+' 个平台尺码表模板（只读；新建 / 编辑模板请到卖家中心尺码表管理）');return render()
 }
 if(act==='scView')return scViewModal(key)
 if(act==='scDefault'){
  const x=db.sizeCharts.find(v=>v.id===key);if(!x)return
  const s=stores[x.shopIdx];if(!scCanUseTemplate(s))return notify('该店铺未升级 CNSC，走 product.add_item 仅支持图片尺码表 size_chart；已升级店铺与本土店才可用模板 size_chart_id')
  if(!sizeChartLimit(x.categoryId,s).template)return notify('当前类目不支持模板尺码表（size_chart_limit.support_template_size_chart=false）')
  const on=!x.isDefault,owner=scOwnerKey(x.shopIdx)
  db.sizeCharts.forEach(v=>{if(scOwnerKey(v.shopIdx)===owner&&v.categoryId===x.categoryId)v.isDefault=false})
  x.isDefault=on
  log(x.shopIdx,(on?'设为类目默认尺码表模板 · ':'取消类目默认尺码表模板 · ')+x.name+' → '+x.categoryName)
  save();notify(on?'已设为该类目默认：'+(s.type==='本土店'?s.name:'merchant '+s.merchantId+' 的已升级店铺')+' 的 '+x.categoryName+' 草稿会自动带出 size_chart_id '+x.sizeChartId:'已取消类目默认');return render()
 }
 if(act==='batchClose'){batchJob=null;return render()}
 if(act==='batchPrice'){
  if(!picked.size)return
  const sel=[...picked].map(getDraft).filter(Boolean)
  const g=sel.filter(d=>d.type==='global'),std=sel.filter(d=>d.type==='standard'),pub=sel.filter(d=>isLaunched(d)),unpub=sel.filter(d=>!isLaunched(d))
  const gUnpub=unpub.filter(d=>d.type==='global'),stdUnpub=unpub.filter(d=>d.type==='standard')
  if(!unpub.length)return modal('批量改价（草稿）',`<p>已选 <b>${sel.length}</b> 份草稿，<b>均已发布上线</b>，没有可改价的未发布草稿。</p><p class="hintTxt">已上线商品的改价请到「在线商品 → 全球商品 → 管理 → 改全球价 / SKU」或「店铺商品 → 改价」。跳过：${pub.map(d=>esc(d.name||d.id)).join('、')}</p><div class="actions">${btn('关闭','draftCancel')}</div>`,true)
  return modal('批量改价（草稿 · 按类型统计）',`<p>已选 <b>${sel.length}</b> 份草稿：全球商品草稿 <b>${g.length}</b> 份、普通商品草稿 <b>${std.length}</b> 份。两类草稿的售价都按 <b>全球价（CNY）</b> 录入，发布时各自按站点币种换算（全球草稿走 global_product，普通草稿走 <code>product.add_item</code>），因此可统一填一个 CNY 数值。</p>
   <p>将生效：全球商品草稿 <b>${gUnpub.length}</b> 份${gUnpub.some(d=>d.globalItemId)?`（其中 ${gUnpub.filter(d=>d.globalItemId).length} 份已创建全球商品，同步更新 global_product 全球价）`:''} · 普通商品草稿 <b>${stdUnpub.length}</b> 份${pub.length?` · 跳过已上线 <b>${pub.length}</b> 份（${pub.map(d=>esc(d.name||d.id)).join('、')}）`:''}。</p>
   <div class="fGrid"><div class="fld"><span class="fLbl">方式（全部类型统一）</span><select id="bpMode"><option value="set">设为目标价（CNY）</option><option value="pct">按当前价调整（%）</option></select></div><div class="fld"><span class="fLbl">数值</span><div class="unitIn"><input id="bpVal" type="number" step="0.01" placeholder="如 129，或 -10 表示降价 10%"><span id="bpUnit">CNY</span></div></div></div>
   <p class="hintTxt">比例调整结果四舍五入到 2 位小数，所有 SKU 新价必须 &gt; 0；不满足的草稿会被跳过并列在结果里。上线后的改价请到「在线商品 → 全球商品 / 店铺商品」。</p><p id="bpHint" class="danger"></p><div class="actions">${btn('取消','draftCancel')}${unpub.length?`<button class="primary" data-act="batchPriceDo">应用到 ${unpub.length} 份未上线草稿</button>`:''}</div>`,true)
 }
 if(act==='batchPriceDo'){
  const hint=$('#bpHint'),mode=$('#bpMode')?.value||'set',raw=$('#bpVal')?.value,v=+raw
  if(raw===''||!isFinite(v)||(mode==='set'&&!(v>0))||(mode==='pct'&&v===0))return hint.textContent='请输入有效数值：设为目标价需 >0；比例调整不能为 0（负数为降价）。'
  let n=0;const fails=[]
  ;[...picked].forEach(id=>{const d=getDraft(id);if(!d)return
   if(isLaunched(d)){fails.push((d.name||d.id)+'（已发布上线，请到「在线商品 → 全球商品 → 管理 → 改全球价 / SKU」修改）');return}
   const models=(d.models||[]).map(m=>({...m,price:mode==='set'?Math.round(v*100)/100:Math.round((+m.price||0)*(1+v/100)*100)/100}))
   if(!models.length||models.some(m=>!(m.price>0))){fails.push((d.name||d.id)+'（调整后价格 ≤0）');return}
   d.models=models;d.updatedAt=nowStr()
   log(d.shopIdx??(d.targets?.[0]?.shopIdx??stores.findIndex(s=>s.merchantId===d.merchantId)),'批量改价（未发布草稿 · '+(d.type==='standard'?'普通商品草稿':'全球商品草稿')+'） · '+(d.name||d.id)+' → '+(mode==='set'?('¥'+v):(v>0?'+':'')+v+'%')+'（'+models.map(m=>'¥'+m.price).join(' / ')+'）',{draftId:d.id});n++
  })
  picked.clear();save();dialog.close();notify('已修改 '+n+' 份未发布草稿的售价'+(fails.length?'，跳过 '+fails.length+' 份：'+fails.join('；'):''));return render()
 }
 if(act==='batchStock'){
  if(!picked.size)return
  const sel=[...picked].map(getDraft).filter(Boolean),pub=sel.filter(d=>isLaunched(d)),unpub=sel.filter(d=>!isLaunched(d))
  const g=unpub.filter(d=>d.type==='global'),std=unpub.filter(d=>d.type==='standard')
  return modal('批量改库存（草稿 · 按类型分别填写）',`<p>已选 <b>${sel.length}</b> 份：全球商品草稿 <b>${g.length}</b> 份 · 普通商品草稿 <b>${std.length}</b> 份。两类库存字段不同，<b>分开填写</b>，留空的那类不改：</p>
   ${g.length?`<div class="fld"><span class="fLbl">全球商品草稿 · CNZ（中国跨境仓）库存<span class="fCnt">${g.length} 份 · ≥0 整数</span></span><div class="unitIn"><input id="bsGlobal" type="number" min="0" step="1" placeholder="留空不改"><span>件</span></div><small class="hintTxt">只改 CNZ 仓，3PF 本地仓等保持不变；已发布站点会按绑定仓重算（global_product.update_stock）。SKU 多仓合计需 ≤ merchant stock_limit，超限的草稿整份跳过。</small></div>`:''}
   ${std.length?`<div class="fld" style="margin-top:14px"><span class="fLbl">普通商品草稿 · SKU 库存<span class="fCnt">${std.length} 份 · ≥0 整数</span></span><div class="unitIn"><input id="bsStd" type="number" min="0" step="1" placeholder="留空不改"><span>件</span></div><small class="hintTxt">未升级 / 本土 / SIP 店铺（product.add_item）没有全球商品层与多仓，直接写入每个 SKU 的库存。</small></div>`:''}
   ${pub.length?`<p class="hintTxt">已发布上线 ${pub.length} 份（${pub.map(d=>esc(d.name||d.id)).join('、')}）将跳过：已发布商品请到「在线商品 → 全球商品 → 改多仓库存」按仓库修改。</p>`:''}
   ${!unpub.length?`<p class="muted">选中项均已发布上线，没有可修改的未发布草稿。</p>`:''}
   <p id="bsHint" class="danger"></p><div class="actions">${btn('取消','draftCancel')}${unpub.length?`<button class="primary" data-act="batchStockDo">应用到 ${unpub.length} 份未上线草稿</button>`:''}</div>`,true)
 }
 if(act==='batchStockDo'){
  const hint=$('#bsHint'),elG=$('#bsGlobal'),elS=$('#bsStd'),rawG=elG?elG.value:'',rawS=elS?elS.value:''
  const vG=+rawG,vS=+rawS
  if(elG&&rawG!==''&&(!Number.isInteger(vG)||vG<0))return hint.textContent='全球商品草稿的 CNZ 库存必须是不小于 0 的整数。'
  if(elS&&rawS!==''&&(!Number.isInteger(vS)||vS<0))return hint.textContent='普通商品草稿的库存必须是不小于 0 的整数。'
  const setG=!!elG&&rawG!=='',setS=!!elS&&rawS!==''
  if(!setG&&!setS)return hint.textContent='请至少填写一类草稿的库存（留空的那类不改）。'
  let nG=0,nS=0;const fails=[]
  ;[...picked].forEach(id=>{const d=getDraft(id);if(!d)return
   if(isLaunched(d)){fails.push((d.name||d.id)+'（已发布上线，请到「在线商品 → 全球商品 → 改多仓库存」修改）');return}
   if(d.type==='global'){
    if(!setG)return
    const models=(d.models||[]).map(m=>({...m,loc:{...globalLocs(m),CNZ:vG},stock:sumVals({...globalLocs(m),CNZ:vG})}))
    // 与「全球商品 · 批量改库存」同一套约束：stock_limit + 已发布店铺的活动预留库存
    const issues=globalStockIssues({...d,models})
    if(issues.length){fails.push((d.name||d.id)+'（全球商品草稿 · '+issues[0]+'）');return}
    d.models=models
    // 库存恒同步：已发布站点立即按绑定仓重算（global_product.update_stock），不等待再次保存草稿
    if((d.targets||[]).some(t=>t.status==='成功'&&t.itemId))syncGlobalToShops(d,{info:false,price:false})
    d.updatedAt=nowStr();log(d.shopIdx??(d.targets?.[0]?.shopIdx??stores.findIndex(s=>s.merchantId===d.merchantId)),'批量改库存（全球商品草稿） · '+(d.name||d.id)+' → CNZ '+vG,{draftId:d.id});nG++
   }else{
    if(!setS)return
    d.models=(d.models||[]).map(m=>({...m,stock:vS}));d.updatedAt=nowStr()
    log(d.shopIdx!=null?d.shopIdx:0,'批量改库存（普通商品草稿） · '+(d.name||d.id)+' → SKU 库存 '+vS,{draftId:d.id});nS++
   }
  })
  picked.clear();save();dialog.close()
  const parts=[];if(setG)parts.push('全球商品草稿 '+nG+' 份 CNZ='+vG);if(setS)parts.push('普通商品草稿 '+nS+' 份 SKU 库存='+vS)
  notify('已修改 '+(nG+nS)+' 份未发布草稿库存（'+parts.join('；')+'）'+(fails.length?'；跳过 '+fails.length+' 份：'+fails.join('；'):''));return render()
 }
 if(act==='batchTransfer'){
  if(!picked.size)return
  const sel=[...picked].map(getDraft).filter(Boolean)
  return modal('批量转交草稿',`<p>将把选中的 <b>${picked.size}</b> 份草稿转交（${sel.slice(0,4).map(d=>esc(d.name||d.id)).join('、')}${sel.length>4?' 等':''}），请选择新的负责人：</p>
   <div class="fGrid"><div class="fld"><span class="fLbl">转交给 <em>*</em></span><select id="btUser"><option value="">请选择负责人</option>${members.map(m=>`<option value="${m.id}">${esc(m.name)} · ${esc(m.role)}</option>`).join('')}</select></div></div>
   <p class="hintTxt">转交后新负责人跟进编辑与发布，流转记录会记一条操作人。点「确认转交」后立即生效。</p><p id="btHint" class="danger"></p>
   <div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="batchTransferDo">确认转交</button></div>`,true)
 }
 if(act==='batchTransferDo'){
  const uid=$('#btUser')?.value;if(!uid){const h=$('#btHint');if(h)h.textContent='请先选择要转交给的负责人。';return}
  let n=0;[...picked].forEach(id=>{const d=getDraft(id);if(!d||d.assignee===uid)return;d.assignee=uid;d.updatedAt=nowStr();log(d.shopIdx??(d.targets?.[0]?.shopIdx??stores.findIndex(s=>s.merchantId===d.merchantId)),'转交草稿给 '+userName(uid)+' · '+(d.name||d.id),{draftId:d.id});n++})
  picked.clear();save();dialog.close();notify('已转交 '+n+' 份草稿给 '+userName(uid));return render()
 }
 if(act==='batchTemplate'){if(!picked.size)return;return templatePickModal('batchTemplateDo','批量套用模板')}
 if(act==='batchTemplateDo'){
  const tpl=db.templates.find(t=>t.id===key);if(!tpl)return
  const res=[]
  ;[...picked].forEach(id=>{const d=getDraft(id);if(!d){res.push({d:null,ok:false,msg:'草稿不存在'});return}
   if((d.targets||[]).some(t=>t.status==='成功')){res.push({d,ok:false,msg:'已发布：不回溯已发布商品，请在在线商品单独修改'});return}
   const plan=tplPlan(tpl,d,'overwrite',false)
   if(plan.blocked){res.push({d,ok:false,msg:plan.blocked});return}
   if(plan.changed>0){d.updatedAt=nowStr();log(d.shopIdx??(d.targets?.[0]?.shopIdx??stores.findIndex(s=>s.merchantId===d.merchantId)),'批量套用'+tplNameOf(tpl)+'「'+tpl.name+'」v'+(tpl.version||1)+'（写入 '+plan.changed+' 项） · '+(d.name||d.id),{draftId:d.id})}
   res.push({d,ok:plan.changed>0,msg:plan.changed>0?('写入 '+plan.changed+' 项'+(plan.skipped.length?'，跳过 '+plan.skipped.length+' 项':'')):'无差异'+(plan.skipped.length?'（'+plan.skipped[0].reason+'）':'：字段与模板一致')})
  })
  picked.clear();save()
  const okN=res.filter(r=>r.ok).length
  return modal('批量套用结果 · '+esc(tpl.name),`<p><small>已选 ${res.length} 份草稿 · 成功写入 <b>${okN}</b> 份 · 未改动 <b>${res.length-okN}</b> 份。模板只写本机草稿，已发布商品不回写。</small></p>`+table(['草稿','结果','说明'],res.map(r=>[r.d?`<b>${esc(r.d.name||r.d.id)}</b><br><small>${r.d.id}</small>`:'—',r.ok?'<span class="status">已套用</span>':'<span class="status warn">未改动</span>',esc(r.msg)])),true)
 }
 if(act==='draftTransfer'){
  const d=getDraft(key);if(!d)return
  const cur=member(d.assignee)||member(d.claimedBy)
  return modal('转交草稿 · '+esc(d.name||d.id),`<p>当前负责人：<b>${esc(cur?.name||'—')}</b>（${esc(cur?.role||'')}）。转交后由新负责人跟进编辑与发布，操作记录会记录操作人。</p>
   <div class="fGrid"><div class="fld"><span class="fLbl">转交给 <em>*</em></span><select id="dtUser"><option value="">请选择负责人</option>${members.filter(m=>m.id!==cur?.id).map(m=>`<option value="${m.id}">${esc(m.name)} · ${esc(m.role)}</option>`).join('')}</select></div></div><p id="dtHint" class="danger"></p>
   <div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="draftTransferDo" data-key="${d.id}">确认转交</button></div>`,true)
 }
 if(act==='draftTransferDo'){
  const id=String(key).split(':')[0],uid=$('#dtUser')?.value;if(!uid){const h=$('#dtHint');if(h)h.textContent='请先选择要转交给的负责人。';return}
  const d=getDraft(id);if(!d)return
  d.assignee=uid;d.updatedAt=nowStr()
  log(d.shopIdx??(d.targets?.[0]?.shopIdx??stores.findIndex(s=>s.merchantId===d.merchantId)),'转交草稿给 '+userName(uid)+' · '+(d.name||d.id),{draftId:d.id})
  save();dialog.close();notify('已转交给 '+userName(uid));return render()
 }
 if(act==='goPublishRecords'){dialog.close();return go('商品管理/发布记录')}
 if(act==='draftHistory'){
  const d=getDraft(key);if(!d)return
  const c=member(d.claimedBy),a=member(d.assignee)
  const tl=(db.publishTasks||[]).filter(t=>t.draftId===d.id).map(t=>({time:t.updatedAt||t.createdAt,text:'发布任务 '+t.taskId+' → '+stores[t.shopIdx].name+'：'+t.status+(t.failReason?'（'+t.failReason+'）':'')}))
   .concat((db.log||[]).filter(l=>l.draftId===d.id).map(l=>({time:l.time,text:(member(l.by)?.name||'系统')+' · '+l.name})))
   .sort((x,y)=>String(y.time).localeCompare(String(x.time)))
  return modal('流转记录 · '+esc(d.name||d.id),`<div class="tlMeta"><span>认领人 <b>${esc(c?.name||'—')}</b> · ${esc(d.claimedAt||'—')}</span><span>当前负责人 <b>${esc(a?.name||'—')}</b></span><span>草稿 <b>${d.id}</b></span></div>`+(tl.length?`<div class="timeline">${tl.map(r=>`<div class="tlItem"><time>${esc(r.time)}</time><span>${esc(r.text)}</span></div>`).join('')}</div>`:'<p class="muted">暂无流转记录。</p>'),true)
 }
 if(act==='draftRemove'){
  const d=getDraft(key);if(!d)return
  if(d.globalItemId)return modal('无法移除草稿',`<p>该草稿已创建全球商品 <b>${d.globalItemId}</b>，不能直接移除草稿；请到在线商品删除全球商品（<code>global_product.delete_global_item</code>，会级联删除已发布店铺商品）。</p><div class="actions">${btn('查看全球商品','globalView',d.id)}</div>`)
  if(!canRemoveDraft(d))return modal('无法移除草稿',`<p>该草稿已有发布任务或已发布成功，请在发布记录 / 在线商品中处理。</p><div class="actions">${btn('查看发布记录','goPublishRecords')}</div>`)
  return modal('移除草稿 · '+esc(d.name||d.id),`<div class="tlMeta"><span>草稿 <b>${d.id}</b></span><span>${d.type==='standard'?'普通商品草稿':'全球商品草稿'}${d.globalItemId?' · '+esc(d.globalItemId):' · 未创建全球商品'}</span><span>目标店铺 ${(d.targets||[]).length} 个</span></div><p>移除后该草稿的编辑内容<b>不可恢复</b>（仅删除本机草稿，Shopee 侧尚未创建任何商品 / 发布任务，不会调用任何官方 API）。</p><div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="draftRemoveConfirm" data-key="${d.id}">确认移除</button></div>`)
 }
 if(act==='draftRemoveConfirm'){
  const d=getDraft(key);if(!d)return
  if(d.globalItemId||!canRemoveDraft(d)){dialog.close();return render()}
  log(d.shopIdx??(d.targets?.[0]?.shopIdx??stores.findIndex(s=>s.merchantId===d.merchantId)),'移除草稿 · '+(d.name||d.id),{draftId:d.id})
  db.drafts=db.drafts.filter(x=>x.id!==key);picked.delete(key);save();dialog.close();notify('已移除草稿「'+(d.name||d.id)+'」');return render()
 }
 if(act==='targetRemove'){
  const [id,si]=key.split(':');const d=getDraft(id),s=stores[+si];if(!d||!s)return
  const tgt=(d.targets||[]).find(t=>t.shopIdx===+si)
  if(!tgt)return
  if(tgt.taskId)return modal('无法移除目标店铺',`<p><b>${esc(s.name)}（${esc(s.code)}）</b> 已经提交过发布任务 <b>${esc(tgt.taskId)}</b>（${esc(tgt.status)}），不能从草稿里移除。</p><p class="hintTxt">需要处理已发布 / 任务中的店铺商品，请到「在线商品」或「发布记录」；移除目标只适用于尚未提交任务的待发布店铺。</p><div class="actions">${btn('关闭','draftCancel')}</div>`)
  return modal('移除本店目标 · '+esc(d.name||d.id),`<p>将把 <b>${esc(s.name)}（${esc(s.code)}）</b> 从草稿 <b>${esc(d.id)}</b> 的发布目标中移除。</p><p class="hintTxt">仅移除这一家尚未提交发布任务的店铺目标；草稿资料、其他目标店铺、已发布站点都不受影响。移除后仍可在「发布」弹窗或「批量分配店铺」中重新选回。</p><div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="targetRemoveDo" data-key="${id}:${si}">确认移除该目标</button></div>`)
 }
 if(act==='targetRemoveDo'){
  const [id,si]=key.split(':');const d=getDraft(id);if(!d)return
  const tgt=(d.targets||[]).find(t=>t.shopIdx===+si&&!t.taskId)
  if(!tgt){dialog.close();return render()}
  d.targets=(d.targets||[]).filter(t=>!(t.shopIdx===+si&&!t.taskId));d.updatedAt=nowStr()
  log(+si,'移除发布目标店铺 · '+(d.name||d.id)+' → '+stores[+si].name,{draftId:d.id})
  save();dialog.close();notify('已移除目标店铺 '+stores[+si].name);return render()
 }
 if(act==='draftCopy'){
  const src=getDraft(key);if(!src)return
  const cp=JSON.parse(JSON.stringify(src))
  cp.id='D'+String(++db.seq.draft);cp.globalItemId=null;cp.targets=[];cp.createdAt=nowStr();cp.updatedAt=nowStr();cp.claimedBy=state.user;cp.claimedAt=nowStr();cp.assignee=state.user
  ;(cp.models||[]).forEach(m=>{m.globalModelId=null})
  cp.name=src.name?src.name+'（副本）':'未命名商品（副本）'
  cp.source={type:'本地新建',productId:null,copiedFrom:src.id,collectedAt:nowStr()};cp.sourceProduct=null
  db.drafts.push(cp)
  log(stores.findIndex(s=>s.merchantId===cp.merchantId),'复制全球商品草稿 '+cp.id+' · '+cp.name,{draftId:cp.id})
  save();dialog.close();notify('已复制为新的全球商品草稿 '+cp.id+'（可用于同站点第二家店，发布时生成新的 global_item_id）');return render()
 }
 if(act==='draftCopyOther'){
  const src=getDraft(key);if(!src||src.type!=='global')return
  const merchants=[...new Map(stores.filter(s=>s.merchantId).map(s=>[s.merchantId,s])).values()]
  const others=merchants.filter(m=>m.merchantId!==src.merchantId)
  if(!others.length)return modal('复制到其他主体','<p>当前没有其他主体（merchant）可复制。</p><div class="actions">'+btn('关闭','draftCancel')+'</div>')
  return modal('复制到其他主体 · '+esc(src.name||src.id),`<p>将草稿 <b>${esc(src.name||src.id)}</b>（当前归属 merchant <b>${src.merchantId}</b>）在目标主体下<b>新建一份全球商品草稿</b>。</p><p class="hintTxt">Shopee 口径：global_item_id 属于 merchant，不能跨主体发布；因此这里不是「同步」也不是「发布到另一主体」，而是复制数据后在目标主体下重新创建 global_item（清空 global_item_id 与已发布店铺，价格 / 库存 / 属性请确认后再发布）。</p><div class="pickGroup">${others.map(m=>`<button class="result" data-act="draftCopyOtherDo" data-key="${src.id}|${m.merchantId}">${esc(m.merchantName||m.merchantId)}<small>merchant ${m.merchantId} · 负责人 ${esc(userName(m.owner))}</small><small>复制到该主体 →</small></button>`).join('')}</div><div class="actions">${btn('取消','draftCancel')}</div>`,true)
 }
 if(act==='draftCopyOtherDo'){
  const [srcId,tm]=String(key).split('|');const src=getDraft(srcId);const m=stores.find(s=>s.merchantId===tm&&s.mode==='global')
  if(!src||!m)return
  if(tm===src.merchantId)return notify('目标主体与原主体相同，请使用「复制」')
  const cp=JSON.parse(JSON.stringify(src))
  cp.id='D'+String(++db.seq.draft);cp.merchantId=tm;cp.owner=m.owner;cp.globalItemId=null;cp.targets=[];cp.createdAt=nowStr();cp.updatedAt=nowStr();cp.claimedBy=state.user;cp.claimedAt=nowStr();cp.assignee=state.user
  ;(cp.models||[]).forEach(x=>{x.globalModelId=null})
  cp.name=src.name?src.name+'（'+(m.merchantName||tm)+' 副本）':'未命名商品（'+tm+' 副本）'
  cp.source={type:'本地新建',productId:null,copiedFrom:src.id,copiedMerchant:tm,collectedAt:nowStr()};cp.sourceProduct=null
  db.drafts.push(cp)
  log(m.i,'复制到其他主体：'+src.id+'（'+src.merchantId+'）→ '+cp.id+'（'+tm+'） · '+(cp.name||''),{draftId:cp.id})
  save();dialog.close();notify('已在主体 '+tm+' 下新建全球商品草稿 '+cp.id+'（非同步，发布后将生成新的 global_item_id）');return render()
 }
 if(act==='draftPublish'){return publishModal(key)}
 if(act==='draftCreateGlobal'){
  const d0=getDraft(key);if(!d0||d0.type!=='global')return
  if(d0.globalItemId){dialog.close();notify('该草稿已创建全球商品 '+d0.globalItemId);return render()}
  if(draftErrors(d0).length){dialog.close();notify('预检未通过，无法创建全球商品');return publishModal(key)}
  const gid=createGlobalItem(d0)
  save();dialog.close()
  if(!gid){notify('创建全球商品失败：'+(lastGlobalErr||'请检查预检项'));return render()}
  notify('已创建全球商品 '+gid+'（未发布，可随时发布到店铺）')
  render();return openGlobalDetail(d0.id)
 }
 if(act==='draftDoPublish'){
  const dr=d;const d0=getDraft(key);if(!d0)return
  let picks
  if(d0.type==='standard')picks=[d0.shopIdx]
  else picks=[...dialog.querySelectorAll('input[name=pubShop]:checked')].map(el=>+el.value)
  if(!picks.length){if($('#pubHint'))$('#pubHint').textContent='请选择至少一个可发布店铺；只想先创建全球商品请点「仅创建全球商品（暂不上架）」。';return}
  if(d0.type==='global'&&!d0.globalItemId){
   const gid=createGlobalItem(d0)
   if(!gid){if($('#pubHint'))$('#pubHint').textContent='全球商品创建失败（global_product.add_global_item）：'+(lastGlobalErr||'预检未通过')+'，未创建任何发布任务。';return}
  }
  dialog.close()
  const n=publishDraftToShops(d0,picks)
  notify(n?('已创建 '+n+' 个发布任务'+(d0.type==='global'?'（全球商品 '+d0.globalItemId+'）':'')):'发布任务创建失败')
  render()
  return
 }
 if(act==='batchGlobal'){
  const sel=[...picked].map(getDraft).filter(Boolean)
  const ok=sel.filter(d=>d.type==='global'&&!d.globalItemId&&draftComplete(d)&&merchantAuthed(d.merchantId)),skip=sel.filter(d=>!ok.includes(d))
  return modal('批量创建全球商品',`<p>调用 <code>global_product.add_global_item</code> 为 <b>${ok.length}</b> 份全球商品草稿创建全球商品（只创建、暂不上架）。普通商品 / 本土 / SIP 店铺走 <code>product.add_item</code>，没有全球商品层，不在此列：</p>${ok.length?`<ul>${ok.map(d=>`<li>${esc(d.name)} <small>${d.id} · merchant ${d.merchantId}</small></li>`).join('')}</ul>`:'<p class="muted">没有符合条件的草稿。</p>'}${skip.length?`<p class="hintTxt">跳过 ${skip.length} 份：${skip.map(d=>esc(d.name||d.id)+'（'+(d.type==='standard'?'普通商品 / 本土 / SIP 无需全球商品':d.globalItemId?'已创建 '+d.globalItemId:!draftComplete(d)?'预检未通过':'merchant 未授权')+'）').join('、')}</p>`:''}<div class="actions">${btn('取消','draftCancel')}${ok.length?`<button class="primary" data-act="batchGlobalDo">创建 ${ok.length} 个全球商品</button>`:''}</div>`,true)
 }
 if(act==='batchGlobalDo'){
  const list=[...picked].map(getDraft).filter(d=>d&&d.type==='global'&&!d.globalItemId&&draftComplete(d))
  picked.clear();dialog.close()
  if(!list.length){notify('没有可创建全球商品的草稿');return render()}
  return runBatchJob('批量创建全球商品（global_product.add_global_item）',list,d=>{const gid=createGlobalItem(d);return gid?{ok:true}:{ok:false,name:d.name||d.id,reason:lastGlobalErr||'创建失败'}})
 }
 if(act==='batchAssign'){
  const allSel=[...picked].map(getDraft).filter(Boolean)
  const sel=allSel.filter(d=>d.type==='global'),stdSkip=allSel.filter(d=>d.type!=='global')
  const rows=sel.map(d=>{const used=(d.targets||[]).filter(t=>t.status!=='失败').map(t=>t.shopIdx);const opts=stores.filter(s=>shopPipeline(s)==='global'&&s.merchantId===d.merchantId&&!db.disabled.includes(s.i)&&!used.includes(s.i)&&!shopPriceIssue(d,s));return {d,opts}})
  return modal('批量分配店铺（追加发布目标）',`<p class="hintTxt">只为<b>全球商品草稿</b>追加目标店铺（每个站点限 1 家已升级 CNSC 店铺，可多选同一草稿不同站点，且只能选同一 merchant 下的店）。分配后进入「待发布」，再到采集箱 / 发布弹窗提交任务。</p>${stdSkip.length?`<p class="hintTxt">跳过 ${stdSkip.length} 份普通商品草稿（${stdSkip.map(d=>esc(d.name||d.id)).join('、')}）：未升级 / 本土 / SIP 店铺没有全球商品层，草稿认领时已绑定店铺，发布直接走 <code>product.add_item</code>，无需分配店铺。</p>`:''}${rows.length?panel(['草稿','可追加的店铺（按草稿 merchant 归属）'],rows.map(({d,opts})=>[`<b>${esc(d.name)}</b><small>${d.id} · ${d.globalItemId||'未创建全球'} · merchant ${d.merchantId}</small>`,opts.length?opts.map(s=>`<label class="pick"><input type="checkbox" class="assignShop" data-draft="${d.id}" value="${s.i}">${storeLabel(s)}<small>${s.code} · ${esc(shopKindText(s))}${d.globalItemId?' · 追加为发布目标':' · 该站点目标'}</small></label>`).join(''):'<small class="muted">该 merchant 下没有可追加的店铺（均已分配 / 待授权 / 价格区间不符）</small>'])).replace(/<div class="wrap">/,'<div class="wrap assignWrap">'):(stdSkip.length?'':'<p>选中项里没有全球商品草稿。</p>')}<div class="actions">${btn('取消','draftCancel')}${rows.some(r=>r.opts.length)?`<button class="primary" data-act="batchAssignDo">确认分配</button>`:''}</div>`,true)
 }
 if(act==='batchAssignDo'){
  const boxes=[...dialog.querySelectorAll('.assignShop:checked')];if(!boxes.length)return notify('请至少勾选一个店铺')
  let n=0
  boxes.forEach(el=>{const d=getDraft(el.dataset.draft),si=+el.value,s=stores[si];if(!d||!s||d.type!=='global'||shopPipeline(s)!=='global'||s.merchantId!==d.merchantId)return;d.targets=d.targets||[];if(d.targets.some(t=>t.shopIdx===si))return;d.targets.push({shopIdx:si,shopRegion:s.code,taskId:null,status:'待发布',itemId:null,failReason:'',fromClaim:true});d.updatedAt=nowStr();log(si,'批量分配目标店铺 · '+(d.name||d.id)+' → '+s.name,{draftId:d.id});n++})
  picked.clear();save();dialog.close();notify('已为草稿追加 '+n+' 个目标店铺');return render()
 }
 if(act==='batchExport'){
  const sel=[...picked].map(getDraft).filter(Boolean)
  if(!sel.length)return
  const escCsv=v=>'"'+String(v??'').replace(/"/g,'""')+'"'
  const head=['草稿ID','商品名称','类型','发布链路','状态','全球商品ID','类目','merchant/店铺','认领人','负责人','SKU数','最低售价CNY','总库存','目标店铺','创建时间','更新时间']
  const lines=[head.map(escCsv).join(',')].concat(sel.map(d=>[d.id,d.name||'',d.type==='standard'?'普通商品草稿':'全球商品草稿',d.type==='standard'?'product.add_item（shop 级）':'add_global_item → create_publish_task（merchant 级）',draftState(d),d.globalItemId||'',d.categoryName||'',d.type==='standard'?stores[d.shopIdx].name:'merchant '+d.merchantId,userName(d.claimedBy),d.assignee?userName(d.assignee):'',(d.models||[]).length,d.models&&d.models.length?Math.min(...d.models.map(m=>+m.price||0)):'',(d.models||[]).reduce((a,m)=>a+(+m.stock||0),0),(d.targets||[]).map(t=>stores[t.shopIdx]?.code+' '+stores[t.shopIdx]?.name+'('+t.status+')').join(' / '),d.createdAt||'',d.updatedAt||''].map(escCsv).join(',')))
  try{const blob=new Blob(['\ufeff'+lines.join('\n')],{type:'text/csv;charset=utf-8'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='采集箱草稿_'+new Date().toISOString().slice(0,10)+'.csv';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);notify('已导出 '+sel.length+' 条草稿为 CSV')}catch(_){notify('导出失败：浏览器不支持 Blob 下载')}
  log(stores[0]?.i??0,'批量导出采集箱草稿 '+sel.length+' 条（'+sel.map(d=>d.id).join('、')+'）')
  save();return render()
 }
 if(act==='batchPublish'){
  return batchPublishPreviewModal([...picked],'batchPublishConfirm')
 }
 if(act==='batchPublishConfirm'){
  return batchPublishExecute([...picked],()=>picked.clear())
 }
 if(act==='batchRemove'){
  const sel=[...picked].map(getDraft).filter(Boolean)
  const removable=sel.filter(canRemoveDraft),blocked=sel.filter(d=>!canRemoveDraft(d))
  return modal('批量移除草稿',`<p>将移除 ${removable.length} 条尚未创建全球商品、且没有发布任务的草稿${removable.length?'：'+removable.map(d=>`<b>${esc(d.name||d.id)}</b>（${d.id}）`).join('、'):''}</p>${blocked.length?`<p class="hintTxt">以下 ${blocked.length} 条不能草稿移除（已创建全球商品或已有发布任务）：${blocked.map(d=>`${esc(d.name||d.id)}（${d.id} · ${d.globalItemId?'已创建 '+d.globalItemId:'有发布任务'}）`).join('、')}；请到在线商品 / 发布记录处理。</p>`:''}<div class="actions">${btn('取消','draftCancel')}${removable.length?`<button class="primary" data-act="batchRemoveConfirm">确认移除 ${removable.length} 条</button>`:''}</div>`,true)
 }
 if(act==='batchRemoveConfirm'){
  let n=0
  ;[...picked].forEach(id=>{const d=getDraft(id);if(d&&canRemoveDraft(d)){log(d.shopIdx??(d.targets?.[0]?.shopIdx??stores.findIndex(s=>s.merchantId===d.merchantId)),'批量移除草稿 · '+(d.name||d.id),{draftId:id});db.drafts=db.drafts.filter(x=>x.id!==id);n++}})
  picked.clear();save();dialog.close();notify('已移除 '+n+' 条草稿');return render()
 }
 if(act==='taskRetry'){
  const t=db.publishTasks.find(x=>x.taskId===key);if(!t)return
  if(t.status==='待核实')return notify('该任务结果待核实，请先「重新查询结果」确认失败后再重新发布，避免重复创建 MPSKU')
  if(!pkTaskAllowed(t,shTaskPolicy,'retry'))return notify('仅当前授权范围的已确认失败任务可重发')
  const retryStage=taskStage(t)
  t.status='待发布';t.failReason='';t.errorCode='';t.updatedAt=nowStr();t.finishedAt='';t.itemId=null;t.operator=state.user;t.attempt=(t.attempt||1)+1
  const d=getDraft(t.draftId),tgt=d&&(d.targets||[]).find(x=>x.taskId===t.taskId)
  if(tgt){tgt.status='待发布';tgt.failReason=''}
  log(t.shopIdx,'重新提交发布任务 '+t.taskId+'（第 '+t.attempt+' 次 · '+retryStage.label+' · 复用 '+(t.globalItemId||'商品草稿')+'） · '+t.productName,{draftId:t.draftId,taskId:t.taskId})
  dialog.close();save();render();notify('已重新提交 '+t.taskId+'：'+(taskPipeline(t)==='global'&&t.globalItemId?'复用全球商品 '+t.globalItemId+'，只补发这一家店':'按原链路重新提交'));kickTasks([t.taskId]);return
 }
 if(act==='taskQuery'){
  const t=db.publishTasks.find(x=>x.taskId===key);if(!t)return
  if(!pkTaskAllowed(t,shTaskPolicy,'query'))return notify('仅当前范围待核实任务可查询')
  t.status='发布中';t.updatedAt=nowStr();t.operator=state.user
  const d=getDraft(t.draftId),tgt=d&&(d.targets||[]).find(x=>x.taskId===t.taskId)
  if(tgt)tgt.status='发布中'
  log(t.shopIdx,'重新查询发布任务结果 '+t.taskId+'（global_product.get_publish_task_result） · '+t.productName,{draftId:t.draftId,taskId:t.taskId})
  dialog.close();save();render();notify('已重新查询 '+t.taskId+'（get_publish_task_result），等待结果…')
  // 模拟轮询：先进入发布中，再按实际校验 settle
  setTimeout(()=>{const x=db.publishTasks.find(y=>y.taskId===t.taskId);if(x&&x.status==='发布中'){settleTask(t.taskId);save();render();const done=db.publishTasks.find(y=>y.taskId===t.taskId);notify('查询结果：'+t.taskId+' → '+(done?done.status:'—'))}},900)
  return
 }
 if(act==='viewShopItem'){
  const [shopIdx,itemId]=parseSiKey(key)
  state.tab='店铺商品';state.q=String(itemId);state.fShop=String(shopIdx);state.fSite='';state.fType='';state.fOrigin='';state.sTab='全部';state.pendingTab=''
  notify('已定位店铺商品 item_id '+itemId)
  return go('商品管理/在线商品')
 }
 if(act==='viewGlobalTab'){
  state.tab='全球商品';state.q=key||'';state.fSite='';state.fShop='';state.gTab='全部'
  if(current.id==='商品管理/在线商品')return render()
  state.pendingTab='全球商品';return go('商品管理/在线商品')
 }
 if(act==='siTab'){state.sTab=key||'全部';state.page=1;return render()}
 if(act==='gTab'){state.gTab=key||'全部';state.page=1;return render()}
 if(act==='onlineNew')return onlineNewModal()
 if(act==='fieldPerm')return fieldPermModal()
 if(act==='siMore'){
  const [shopIdx,itemId]=parseSiKey(key),si=getShopItem(shopIdx,itemId),s=stores[shopIdx];if(!si)return
  const st=shopItemState(si),gd=si.globalItemId?db.drafts.find(d=>d.globalItemId===si.globalItemId):null
  return modal('更多操作 · '+esc(si.name),`<p class="hintTxt">item_id ${si.itemId} · ${esc(s.name)}（${esc(s.code)}）· 当前 ${esc(st)}</p><div class="owMenuList">${btn('查看详情','siDetail',key)}${btn(st==='下架'?'上架':'下架','siToggle',key)}${btn('改价','siPrice',key)}${si.origin!=='global'?btn('改库存','siStock',key):''}${gd?btn('管理全球商品','globalView',gd.id):''}${btn('删除商品','siDelete',key)}</div><div class="actions">${btn('关闭','draftCancel')}</div>`)
 }
 if(act==='gMore'){
  const d=getDraft(key);if(!d)return
  const canPub=draftComplete(d)&&eligibleTargets(d).some(o=>!o.disabled&&!shopPriceIssue(d,o.s))
  return modal('更多操作 · '+esc(d.name),`<p class="hintTxt">${esc(d.globalItemId||'未创建全球商品')} · 草稿 ${d.id}${draftComplete(d)?'':' · <span class="danger">资料待完善</span>'}</p><div class="owMenuList">${btn('编辑商品','draftEdit',key)}${d.models.length?btn('改多仓库存','globalStock',key):''}${canPub?btn('发布到店铺','draftPublish',key):''}${btn('删除全球商品','globalDelete',key)}</div><div class="actions">${btn('关闭','draftCancel')}</div>`)
 }
 if(act==='siDetail')return onlineShopItemDetail(key)
 if(act==='globalView')return openGlobalDetail(key)
 if(act==='globalDelete'){
  const d=getDraft(key);if(!d)return
  const pubs=(d.targets||[]).filter(t=>t.status==='成功'&&t.itemId)
  return modal('删除全球商品',`<p>确认删除全球商品 <b>${esc(d.name)}</b>（${d.globalItemId}）？</p>
   <p class="hintTxt">调用 <b>global_product.delete_global_item</b>。全球商品不支持上下架，只能删除；删除后会<b>级联删除</b>所有已发布的店铺商品（MPSKU），不可恢复。</p>
   ${pubs.length?`<div class="formErr"><b>将一并删除 ${pubs.length} 个店铺商品：</b><ul>${pubs.map(t=>`<li>${stores[t.shopIdx].name}（${stores[t.shopIdx].code}）· item_id ${t.itemId}</li>`).join('')}</ul></div>`:'<p class="muted">该全球商品尚未发布到任何店铺。</p>'}
   <div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="globalConfirmDelete" data-key="${d.id}">确认删除${pubs.length?'（级联 '+pubs.length+' 个）':''}</button></div>`,true)
 }
 if(act==='globalConfirmDelete'){
  const d=getDraft(key);if(!d)return
  const gid=d.globalItemId
  const cas=db.shopItems.filter(si=>gid&&si.globalItemId===gid)
  cas.forEach(si=>log(si.shopIdx,'级联删除店铺商品 · '+si.name+'（global_product.delete_global_item）'))
  db.shopItems=db.shopItems.filter(si=>!(gid&&si.globalItemId===gid))
  db.drafts=db.drafts.filter(x=>x.id!==key)
  save();dialog.close();notify('已删除全球商品'+(cas.length?'，级联删除 '+cas.length+' 个店铺商品':''));return render()
 }
 if(act==='siStock')return siStockModal(key)
 if(act==='siStockSave'){
  const [shopIdx,itemId]=parseSiKey(key),si=getShopItem(shopIdx,itemId),s=stores[shopIdx],hint=$('#ssHint');if(!si)return
  const locs=(s.locations&&s.locations.length)?s.locations:['CNZ'],vals={}
  dialog.querySelectorAll('.ssStock').forEach(el=>{vals[el.dataset.mi+'|'+el.dataset.loc]=el.value})
  let err=''
  const next=si.models.map((m,i)=>{const loc={...siLoc(m)};locs.forEach(l=>{const raw=vals[i+'|'+l]??'0';const v=+raw;if(raw===''||!Number.isInteger(v)||v<0){if(!err)err='第 '+(i+1)+' 行「'+siLocLabel(l)+'」库存必须是不小于 0 的整数。';return}loc[l]=v});return {...m,locStocks:loc,stock:sumVals(loc)+(+m.shopeeStock||0)}})
  if(err){hint.textContent=err;return}
  const changed=si.models.some((m,i)=>locs.some(l=>(siLoc(m)[l]??0)!==(next[i].locStocks[l]??0)))
  if(!changed){dialog.close();notify('库存未变化，未调用任何接口');return}
  const before=si.models.map(m=>sumVals(siLoc(m))).join('/'),after=next.map(m=>sumVals(siLoc(m))).join('/')
  si.models=next;si.updatedAt=nowStr()
  log(shopIdx,'改库存（本地创建 · product.update_stock） · '+si.name+'：'+before+' → '+after,{})
  save();dialog.close();notify('已保存库存（'+si.name+'：'+before+' → '+after+'）');return render()
 }
 if(act==='siPrice')return sitePriceModal(key)
 if(act==='siPriceSave'){
  const [shopIdx,itemId]=parseSiKey(key),si=getShopItem(shopIdx,itemId),s=stores[shopIdx],cur=siteCurrency[s.code],hint=$('#spHint')
  if(!si)return
  const vals=[...dialog.querySelectorAll('.spPrice')].map(el=>+el.value)
  if(vals.length!==si.models.length||vals.some(p=>!p||p<s.priceLimit[0]||p>s.priceLimit[1]))return hint.textContent='售价必须在 '+fmtCur(s.priceLimit[0],cur)+' – '+fmtCur(s.priceLimit[1],cur)+' 之间（price_limit）。'
  const changed=si.models.map((m,i)=>m.price!==vals[i])
  if(!changed.some(Boolean)){dialog.close();notify('未检测到修改，未调用任何 API');if(gpCtx){const gid=gpCtx;render();return openGlobalDetail(gid)}return render()}
  si.models=si.models.map((m,i)=>changed[i]?{...m,price:vals[i]}:m);si.updatedAt=nowStr()
  const txt=si.models.filter((m,i)=>changed[i]).map(m=>`${m.label||'默认'} ${fmtCur(m.price,cur)}`).join('、')
  log(shopIdx,'单店改价 · '+si.name+'（product.update_price → '+txt+'；仅本店）')
  save();dialog.close();notify('已按 product.update_price 更新本店价格：'+txt+'（仅 '+s.name+'）')
  if(gpCtx){const gid=gpCtx;render();return openGlobalDetail(gid)}
  return render()
 }
 function finishGlobalStockSave(d,locs,vals){
 const changed=d.models.map((g,i)=>JSON.stringify(globalLocs(g))!==JSON.stringify(Object.fromEntries(locs.map(l=>[l,vals[i][l]??0]))))
 d.models=d.models.map((g,i)=>{if(!changed[i])return g;const loc=Object.fromEntries(locs.map(l=>[l,vals[i][l]??0]));return {...g,loc,stock:sumVals(loc)}});d.updatedAt=nowStr()
 let n=0
 ;(d.targets||[]).filter(t=>t.status==='成功'&&t.itemId).forEach(t=>{
  const s=stores[t.shopIdx],si=getShopItem(t.shopIdx,t.itemId);if(!si)return
  si.models=si.models.map((m,mi)=>{
   const g=globalModelOf(d,si,m)||d.models[mi];if(!g)return m
   const vis=shopVisibleLocs(s,g)
   return {...m,locStocks:vis,stock:sumVals(vis)}
  })
  si.updatedAt=nowStr();n++
  log(t.shopIdx,'同步多仓库存 · '+si.name+'（global_product.update_stock → '+si.models.map(m=>m.label+' '+Object.entries(m.locStocks||{}).map(([k,v])=>k+' '+v).join('+')+'='+m.stock).join('、')+'）')
 })
 log(stores.findIndex(s=>s.merchantId===d.merchantId),'更新全球多仓库存 · '+d.name+'（global_product.update_stock → '+d.models.map(g=>g.label+' '+Object.entries(globalLocs(g)).map(([k,v])=>k+' '+v).join('+')+'='+gTotal(g)).join('、')+'；同步 '+n+' 个站点）')
 save();dialog.close();notify('已通过 global_product.update_stock 按仓库更新 '+d.name+' 库存，同步 '+n+' 个站点（各店按绑定仓取库存）')
 if(gpCtx){const gid=gpCtx;render();return openGlobalDetail(gid)}
 return render()
}
if(act==='globalStock'){
 const d=getDraft(key);if(!d){if(gpCtx)return openGlobalDetail(gpCtx);return render()}
 return globalStockModal(key)
}
if(act==='globalStockSave'){
 const d=getDraft(key),hint=$('#gsHint');if(!d)return
 const locs=merchantLocIds(d.merchantId),els=[...dialog.querySelectorAll('.gsLoc')]
 const vals=d.models.map(()=>null)
 let bad=els.length!==d.models.length*locs.length
 els.forEach(el=>{const v=+el.value,gi=+el.dataset.gi;if(el.value===''||isNaN(v)||v<0||v!==Math.floor(v))bad=true;if(!vals[gi])vals[gi]={};vals[gi][el.dataset.loc]=v})
 if(bad)return hint.textContent='每个仓库的库存都必须是不小于 0 的整数。'
 const oldLocs=d.models.map(g=>globalLocs(g)),newLocs=d.models.map((g,i)=>Object.fromEntries(locs.map(l=>[l,vals[i][l]??0])))
 const changed=d.models.map((g,i)=>JSON.stringify(oldLocs[i])!==JSON.stringify(newLocs[i]))
 if(!changed.some(Boolean)){dialog.close();notify('未检测到修改，未调用任何 API');if(gpCtx){const gid=gpCtx;render();return openGlobalDetail(gid)}return render()}
 const cnzChanged=changed.some((c,i)=>c&&(+oldLocs[i].CNZ||0)!==(+newLocs[i].CNZ||0))
 const pubs=(d.targets||[]).filter(t=>t.status==='成功'&&t.itemId)
 if(cnzChanged&&pubs.length>1){
  gsPending={id:d.id,locs,vals}
  const rows=pubs.map(t=>{
   const s=stores[t.shopIdx],before=d.models.map(g=>sumVals(shopVisibleLocs(s,g))),after=newLocs.map(l=>sumVals(shopVisibleLocs(s,{loc:l})))
   return [storeLabel(s),`${before.map((v,i)=>v===after[i]?`${v}`:`<b>${v}</b> → <b class="danger">${after[i]}</b>`).join(' / ')}`]
  })
  return modal('确认共享库存同步 · '+esc(d.name),`<div class="apiBanner warnBanner"><b>⚠ 你修改了中国跨境仓 CNZ，以下 ${pubs.length} 个站点会一起同步变化</b><span>库存是同一个全球商品（MTSKU）在全站点共享的，不是只改某一个国家；请核对下方受影响站点后再确认。</span></div>${table(['受影响站点 / 店铺','各 SKU 本店可见库存（修改前 → 修改后）'],rows)}<p class="hintTxt">确认后调用 <b>global_product.update_stock</b> 并同步以上站点；点「返回修改」可继续调整库存。</p><div class="actions">${btn('返回修改','globalStock',d.id)}<button class="primary" data-act="globalStockConfirm" data-key="${d.id}">确认同步 ${pubs.length} 个站点</button></div>`,true)
 }
 return finishGlobalStockSave(d,locs,vals)
}
if(act==='globalStockConfirm'){
 const p=gsPending;gsPending=null
 const d=getDraft(key);if(!d||!p)return
 return finishGlobalStockSave(d,p.locs,p.vals)
}
 if(act==='siCostEdit')return siCostModal(key)
 if(act==='gpCostEdit'){_gpCostTmp=null;_gpCostSite=null;return gpCostModal(key)}
 if(act==='gpCostSite'){
  const [draftId,code]=key.split(':');const d=db.drafts.find(x=>x.id===draftId);if(!d)return
  const old=_gpCostSite;_gpCostTmp=_gpCostTmp||{}
  ;[...dialog.querySelectorAll('tbody tr')].forEach((tr,i)=>{const el=tr.querySelector('.gcCost');if(!el)return;_gpCostTmp[i]=_gpCostTmp[i]||{};_gpCostTmp[i][old]=el.value===''?0:+el.value})
  _gpCostSite=code;return gpCostModal(draftId)
 }
 if(act==='gpCostSave'){
  const d=db.drafts.find(x=>x.id===key&&x.type==='global');if(!d)return
  const hint=$('#gcHint'),code=_gpCostSite
  const vals=[...dialog.querySelectorAll('.gcCost')].map(el=>el.value===''?0:+el.value)
  if(vals.length!==(d.models||[]).length||vals.some(v=>!isFinite(v)||v<0))return hint.textContent='真实成本须为不小于 0 的数字（留空 = 待绑定）。'
  const tmp=_gpCostTmp||{};let changed=false
  ;(d.models||[]).forEach((m,i)=>{const old=m.siteCost?{...m.siteCost}:{}
   // 其它站点暂存
   Object.keys(tmp[i]||{}).forEach(c=>{if(c===code)return;const v=+tmp[i][c]||0,oc=+old[c]||0;if(v!==oc){if(v>0)old[c]=v;else delete old[c];changed=true}})
   const v=vals[i],oc=+old[code]||0
   if(v!==oc){if(v>0)old[code]=v;else delete old[code];changed=true}
   m.siteCost=old
  })
  if(!changed){dialog.close();notify('成本未修改');return render()}
  d.updatedAt=nowStr();_gpCostTmp=null
  log(d.shopIdx||0,'修改全球商品分站点真实成本 · '+d.name+'（站点 '+code+'；Tengo 内部成本字段，不调用 Shopee API）')
  save();dialog.close();notify('已保存 '+code+' 站点真实成本；该站点店铺商品继承的成本同步生效');return render()
 }
 if(act==='siCostSave'){
  const [shopIdx,itemId]=parseSiKey(key),si=getShopItem(shopIdx,itemId);if(!si)return
  const vals=[...dialog.querySelectorAll('.scCost')].map(el=>el.value===''?0:+el.value),hint=$('#scHint')
  if(vals.length!==si.models.length||vals.some(v=>!isFinite(v)||v<0))return hint.textContent='采购成本须为不小于 0 的数字（留空表示不绑定）。'
  if(si.models.every((m,i)=>(+m.cost||0)===vals[i])){dialog.close();notify('成本价未修改');return render()}
  si.models=si.models.map((m,i)=>({...m,cost:vals[i]}));si.updatedAt=nowStr()
  const bound=vals.filter(v=>v>0).length
  log(shopIdx,'修改成本价 · '+si.name+'（'+bound+'/'+vals.length+' 个 SKU 已填写；Tengo 内部成本字段，不调用 Shopee API）')
  save();dialog.close();notify(bound?`已保存成本价：${bound}/${vals.length} 个 SKU 已填写`:'已清除本店填写，商品回到待绑定');return render()
 }
 if(act==='profitBreak')return profitBreakModal(key)
 if(act==='siEdit')return openShopItemEdit(key)
 if(act==='siSkuEdit'){
  const [shopIdx,itemId]=parseSiKey(key),si=getShopItem(shopIdx,itemId),s=stores[shopIdx]
  if(!si||si.origin==='global')return notify('全球来源的店铺商品规格与 SKU 需到全球商品编辑（add_global_model / update_global_model / delete_global_model）')
  const locs=(s.locations&&s.locations.length)?s.locations:['CNZ']
  siSkuCtx={key,si,s,cur:siteCurrency[s.code],tierName:si.tier?.[0]?.name||'',tierVals:si.tier?.[0]?.options?[...si.tier[0].options]:[],rows:(si.models||[]).map(m=>({modelId:m.modelId||'',label:m.label||'默认',sku:m.sku||'',price:+m.price||0,stock:siLoc(m)[locs[0]]??0}))}
  return siSkuModal()
 }
 if(act==='siSkuAdd'){if(!siSkuCtx)return;siSkuRead();siSkuCtx.rows.push({modelId:'',label:'',sku:'',price:0,stock:0});return siSkuModal()}
 if(act==='siSkuDel'){if(!siSkuCtx)return;siSkuRead();siSkuCtx.rows.splice(+key,1);return siSkuModal()}
 if(act==='siSkuGen'){
  if(!siSkuCtx)return;siSkuRead()
  const vals=siSkuCtx.tierVals,old=siSkuCtx.rows.slice()
  siSkuCtx.rows=vals.length?vals.map(v=>{const m=old.find(o=>o.label===v);return m?{...m,label:v}:{modelId:'',label:v,sku:'',price:0,stock:0}}):[old[0]||{modelId:'',label:'默认',sku:'',price:0,stock:0}]
  return siSkuModal()
 }
 if(act==='siSkuSave'){
  if(!siSkuCtx)return;siSkuRead()
  const {key,si,s,cur,tierName,tierVals}=siSkuCtx,hint=$('#skHint'),locs=(s.locations&&s.locations.length)?s.locations:['CNZ'],rows=siSkuCtx.rows
  if(!rows.length)return hint.textContent='至少保留 1 个 SKU 行。'
  if(tierVals.length<2&&tierVals.length>0)return hint.textContent='规格值至少 2 个（或清空规格值与规格名改为单规格）。'
  if(tierVals.length&&!tierName)return hint.textContent='请填写规格名。'
  const oldTier=si.tier&&si.tier[0]?si.tier[0]:null
  if(oldTier&&!tierVals.length)return hint.textContent='规格维度不支持通过模型接口删除（Shopee 无删除规格维度接口），请保留至少 1 个规格值；如需单规格商品请新建。'
  for(let i=0;i<rows.length;i++){const r=rows[i]
   if(!r.sku)return hint.textContent='第 '+(i+1)+' 行请填写 SKU 编码。'
   if(!(r.price>0)||r.price<s.priceLimit[0]||r.price>s.priceLimit[1])return hint.textContent='第 '+(i+1)+' 行售价须在 '+fmtPriceRange(s)+' 内。'
   if(r.stock<0||!Number.isInteger(r.stock))return hint.textContent='第 '+(i+1)+' 行库存须为不小于 0 的整数。'
   if(tierVals.length&&!tierVals.includes(r.label))return hint.textContent='第 '+(i+1)+' 行规格值「'+r.label+'」不在规格值列表内，请点「按规格值重建 SKU 行」。'
  }
  if(new Set(rows.map(r=>r.sku)).size!==rows.length)return hint.textContent='SKU 编码不能重复。'
  if(new Set(rows.map(r=>r.label||'默认')).size!==rows.length)return hint.textContent='规格值不能重复。'
  const newTier=tierVals.length?{name:tierName,options:[...tierVals]}:null
  const calls=[]
  const tierChanged=(!oldTier)!==(!newTier)||(oldTier&&newTier&&(oldTier.name!==newTier.name||JSON.stringify(oldTier.options)!==JSON.stringify(newTier.options)))
  if(tierChanged){if(!oldTier&&newTier)calls.push('product.init_tier_variation（新增规格「'+newTier.name+'」：'+newTier.options.join(' / ')+'）');else calls.push('product.update_tier_variation（规格「'+newTier.name+'」：'+newTier.options.join(' / ')+'）')}
  const oldModels=si.models||[],used={},newModels=[]
  rows.forEach(r=>{
   const old=r.modelId?oldModels.find(m=>m.modelId===r.modelId):null,label=r.label||'默认'
   if(old&&!used[old.modelId]){
    used[old.modelId]=1
    const curLoc=siLoc(old)
    if((old.label||'默认')!==label||(old.sku||'')!==r.sku)calls.push('product.update_model（'+old.modelId+'：'+(old.sku||'')+' → '+r.sku+'）')
    if(+old.price!==r.price)calls.push('product.update_price（'+old.modelId+'：'+fmtCur(old.price,cur)+' → '+fmtCur(r.price,cur)+'）')
    if((curLoc[locs[0]]??0)!==r.stock)calls.push('product.update_stock（'+old.modelId+'：'+locs[0]+' '+(curLoc[locs[0]]??0)+' → '+r.stock+'）')
    const loc={...curLoc,[locs[0]]:r.stock}
    newModels.push({...old,label,sku:r.sku,price:r.price,locStocks:loc,stock:sumVals(loc)+(+old.shopeeStock||0)})
   }else{
    calls.push('product.add_model（新增 '+r.sku+' · '+label+' · '+fmtCur(r.price,cur)+' · '+locs[0]+'='+r.stock+'）')
    newModels.push({modelId:'M'+(++siModelSeq),label,sku:r.sku,price:r.price,locStocks:{[locs[0]]:r.stock},stock:r.stock,ifSaleable:true})
   }
  })
  oldModels.forEach(m=>{if(!used[m.modelId])calls.push('product.delete_model（'+m.modelId+' · '+m.sku+'）')})
  if(!calls.length){dialog.close();notify('规格与 SKU 未变化，未调用任何 API');return}
  si.tier=newTier?[newTier]:null;si.models=newModels;si.updatedAt=nowStr()
  log(s.shopIdx,'管理规格与 SKU · '+si.name+'：'+calls.join('；'))
  save();dialog.close();notify('已保存规格与 SKU（调用 '+calls.length+' 项接口）：'+calls.join('；'))
  return openShopItemEdit(key)
 }
 if(act==='siSave'){
  const [shopIdx,itemId]=parseSiKey(key),si=getShopItem(shopIdx,itemId),s=stores[shopIdx],cur=siteCurrency[s.code]
  if(!si)return
  const name=($('#siName').value||'').trim(),desc=($('#siDesc')?.value||'').trim(),days=+$('#siDays')?.value||0
  const cod=$('#siCod')?$('#siCod').checked:siCod(si)
  const logi=[...dialog.querySelectorAll('.siLogi:checked')].map(el=>el.value)
  const prices=[...dialog.querySelectorAll('.smPrice')].map(el=>+el.value)
  const costs=[...dialog.querySelectorAll('.smCost')].map(el=>el.value===''?0:+el.value)
  const locked=si.origin==='global',hint=$('#siHint')
  const locs=(s.locations&&s.locations.length)?s.locations:['CNZ']
  const stockTable=[...dialog.querySelectorAll('table.skuTable')].find(t=>/库存/.test(t.querySelector('thead').textContent))
  const stockRows=stockTable?[...stockTable.querySelectorAll('tbody tr')]:[]
  const newLocs=stockRows.map((tr,i)=>{
   const els=[...tr.querySelectorAll('.smLocStock')],out={}
   if(els.length){els.forEach(el=>{out[el.dataset.loc]=+el.value||0});return out}
   const single=tr.querySelector('.smStock'),curLocs={...siLoc(si.models[i])}
   curLocs[locs[0]]=single?(+single.value||0):(curLocs[locs[0]]||0);return curLocs
  })
  if(!name)return hint.textContent='请填写商品标题（item_name）。'
  if(name.length>120)return hint.textContent='商品标题不能超过 120 字符。'
  if(!(days>=1&&days<=10))return hint.textContent='发货天数 days_to_ship 需在 1–10 之间。'
  if(!logi.length)return hint.textContent='请至少选择一个物流渠道（logistic_info）。'
  if(prices.length!==si.models.length||prices.some(p=>!p||p<s.priceLimit[0]||p>s.priceLimit[1]))return hint.textContent='售价必须在 '+fmtCur(s.priceLimit[0],cur)+' – '+fmtCur(s.priceLimit[1],cur)+' 之间（price_limit）。'
  if(!locked&&newLocs.some(o=>Object.values(o).some(q=>q<0||isNaN(q))))return hint.textContent='库存不能小于 0。'
  if(costs.length!==si.models.length||costs.some(c=>!isFinite(c)||c<0))return hint.textContent='采购成本须为不小于 0 的数字（留空 = 继承）。'
  const costChanged=si.models.some((m,i)=>(+m.cost||0)!==costs[i])
  const calls=[]
  const oldInfo={name:si.name,desc:siDesc(si),days:siDays(si),logi:siLogi(si).join(','),cod:siCod(si)}
  if(oldInfo.name!==name||oldInfo.desc!==desc||oldInfo.days!==days||oldInfo.logi!==logi.join(',')||oldInfo.cod!==cod)calls.push('product.update_item（标题/描述/发货天数/logistic_info/cod）')
  if(si.models.some((m,i)=>m.price!==prices[i]))calls.push('product.update_price（'+si.models.length+' 个 model）')
  const locChanged=i=>JSON.stringify(siLoc(si.models[i]))!==JSON.stringify(newLocs[i])
  const stockChanged=!locked&&si.models.some((m,i)=>locChanged(i))
  if(stockChanged)calls.push('product.update_stock（seller_stock · 按仓 location_id · '+(s.fulfill?'含官方仓只读':'卖家仓')+'）')
  if(!calls.length&&!costChanged){dialog.close();notify('未检测到修改，未调用任何 API');return render()}
  si.name=name;si.description=desc;si.daysToShip=days;si.cod=cod;si.logistics=logi
  si.models=si.models.map((m,i)=>{
   const out={...m}
   if(m.price!==prices[i])out.price=prices[i]
   if((+m.cost||0)!==costs[i])out.cost=costs[i]
   if(stockChanged&&locChanged(i)){out.locStocks={...newLocs[i]};out.stock=sumVals(out.locStocks)+(+m.shopeeStock||0)}
   return out
  })
  si.updatedAt=nowStr()
  const allCalls=calls.concat(costChanged?['成本价（Tengo 内部，不调用 Shopee API）']:[])
  log(shopIdx,'更新店铺商品 · '+name+'（'+allCalls.join(' / ')+'）')
  save();dialog.close();notify('已更新店铺商品：'+allCalls.join(' + '))
  if(gpCtx){const gid=gpCtx;render();return openGlobalDetail(gid)}
  return render()
 }
 if(act==='siToggle'){
  const [shopIdx,itemId]=parseSiKey(key),si=getShopItem(shopIdx,itemId),s=stores[shopIdx];if(!si)return
  const un=si.status!=='下架'
  return modal((un?'下架店铺商品':'重新上架店铺商品')+' · '+esc(si.name),
   `<div class="tlMeta"><span>item_id <b>${esc(si.itemId)}</b></span><span>${esc(s.name)} · ${esc(s.code)}</span><span>当前 ${stateTag(shopItemState(si))}</span></div>
    <p>${un?`确认将 <b>${esc(si.name)}</b> 在本店下架？`:`确认将 <b>${esc(si.name)}</b> 在本店重新上架？`}</p>
    <p class="hintTxt">调用 <code>product.unlist_item</code>（unlist: ${un?'true':'false'}，item_id ${si.itemId}）。${un?'下架后买家在本店前台不可见、不可下单，库存与商品资料保留，可随时重新上架。':'上架后买家可在本店前台看到并购买，库存沿用当前值。'}仅影响本店（MPSKU），不影响全球商品与其他站点。</p>
    <div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="siToggleDo" data-key="${key}">确认${un?'下架':'上架'}</button></div>`,true)
 }
 if(act==='siToggleDo'){
  const [shopIdx,itemId]=parseSiKey(key),si=getShopItem(shopIdx,itemId);if(!si)return
  const un=si.status!=='下架'
  si.status=un?'下架':'在售';si.updatedAt=nowStr()
  log(shopIdx,(un?'下架店铺商品 · ':'重新上架店铺商品 · ')+si.name+'（product.unlist_item unlist:'+un+'）');save();notify(un?'已下架（模拟 product.unlist_item unlist:true）':'已上架（模拟 product.unlist_item unlist:false）');
  if(gpCtx){const gid=gpCtx;render();return openGlobalDetail(gid)}
  // 从「店铺商品详情」弹窗里点上下架：重开详情，状态标签与行内按钮立即刷新（否则弹窗还停在旧状态）
  if(dialog.open)return onlineShopItemDetail(key)
  return render()
 }
 if(act==='siDelete'){
  const [shopIdx,itemId]=parseSiKey(key),si=getShopItem(shopIdx,itemId);if(!si)return
  return modal('删除店铺商品',`<p>确认删除 <b>${esc(si.name)}</b>（item_id ${si.itemId} · ${stores[shopIdx].name}）？将调用 product.delete_item（本机模拟，不可恢复）。${si.origin==='global'?'<br><small>仅删除当前店铺的店铺商品（MPSKU），全球商品 '+si.globalItemId+' 仍保留，其他站点商品不受影响。</small>':''}</p><div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="siConfirmDelete" data-key="${key}">确认删除</button></div>`)
 }
 if(act==='siConfirmDelete'){
  const [shopIdx,itemId]=parseSiKey(key),si=getShopItem(shopIdx,itemId);if(!si)return
  db.shopItems=db.shopItems.filter(x=>!(x.shopIdx===shopIdx&&x.itemId===itemId));siPicked.delete(key);log(shopIdx,'删除店铺商品 · '+si.name+'（product.delete_item）');save();dialog.close();notify('已删除店铺商品，全球商品仍保留');
  if(gpCtx){const gid=gpCtx;render();return openGlobalDetail(gid)}
  return render()
 }
 if(act==='siBatch'){
  const items=pickedShopItems()
  if(!items.length)return
  const mode=key
  if(mode==='on'||mode==='off'){
   const up=mode==='on',todo=items.filter(si=>up?si.status!=='在售':si.status!=='下架'),same=items.length-todo.length
   return modal(up?'批量上架':'批量下架',`<p>将把 <b>${todo.length}</b> 个店铺商品逐条调用 <b>product.unlist_item</b>（unlist: ${up?'false':'true'}）${same?`；另有 <b>${same}</b> 个已是「${up?'在售':'下架'}」状态，自动跳过不重复提交`:''}。${up?'':'<br><small>仅下架店铺商品（MPSKU），不影响全球商品。</small>'}</p>${todo.length?batchItemList(todo):'<p class="muted">选中的商品都已是目标状态，无需操作。</p>'}${same?`<p class="hintTxt">跳过（已是「${up?'在售':'下架'}」）：${items.filter(si=>up?si.status==='在售':si.status==='下架').map(si=>esc(si.name)+' · '+stores[si.shopIdx].code).join('、')}</p>`:''}<div class="actions">${btn('取消','draftCancel')}${todo.length?`<button class="primary" data-act="siBatchDo" data-key="${mode}">确认${up?'上架':'下架'} ${todo.length} 个</button>`:''}</div>`,true)
  }
  if(mode==='price'){
   // 混合类型按来源 / 币种分组：全球来源（MTSKU 落地 MPSKU，单店覆盖价）与本地创建（product.add_item）都走 product.update_price，
   // 但不同站点币种不同，不能拿同一个数字套所有币种 → 每种出现过的币种一个输入框（留空不改），逐条按店铺 price_limit 校验、超区间单独跳过
   const curMap={}
   items.forEach(si=>{const s=stores[si.shopIdx],cur=siteCurrency[s.code];(curMap[cur]=curMap[cur]||{cur,items:[],shops:new Set(),gN:0,lN:0}).items.push(si);curMap[cur].shops.add(s);if(si.origin==='global')curMap[cur].gN++;else curMap[cur].lN++})
   const groups=Object.values(curMap)
   return modal('批量改价',`<p>选中的 ${items.length} 个商品涉及 <b>${groups.length}</b> 种站点币种｜全球来源 <b>${items.filter(si=>si.origin==='global').length}</b> 个（已升级 CNSC · 单店覆盖价）· 本地创建 <b>${items.filter(si=>si.origin!=='global').length}</b> 个（未升级 / 本土 / SIP）。逐条调用 <b>product.update_price</b>（每次 1 个 item_id，覆盖该商品全部 model）${groups.length>1?'；<b>不同币种按币种分别填写</b>，不会把同一个数字当成各币种价格':''}。</p>
    <div class="formGrid">${groups.map(g=>`<label>${g.cur} 统一售价<small class="muted">${g.items.length} 个商品 · ${[...g.shops].map(s=>esc(s.code)).join('/')} · 全球来源 ${g.gN} / 本地创建 ${g.lN}</small><input class="bPriceCur" data-cur="${g.cur}" type="number" min="0" step="0.01" placeholder="留空不改 ${g.cur}"></label>`).join('')}</div>
    ${batchItemList(items)}
    <p class="hintTxt">逐条按所属店铺 price_limit 校验，超出区间的商品单独跳过并在结果里列出（不会整批中止）。全球来源商品是单店覆盖价：若全球商品开启价格同步（set_sync_field），下次全球改价会重新覆盖本店；本地创建商品只改本店。</p>
    <p id="bHint" class="danger"></p>
    <div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="siBatchDo" data-key="price">确认改价</button></div>`,true)
  }
  if(mode==='stock'){
   const std=items.filter(si=>si.origin!=='global'),gl=items.filter(si=>si.origin==='global')
   const gMap={};gl.forEach(si=>{const d=db.drafts.find(x=>x.globalItemId===si.globalItemId);if(d&&!gMap[d.id])gMap[d.id]={d,sis:[]};if(d)gMap[d.id].sis.push(si)})
   const groups=Object.values(gMap)
   return modal('批量改库存 · 按链路拆组执行',`<p>选中的 ${items.length} 个商品按链路自动拆成 <b>${(std.length?1:0)+groups.length}</b> 组执行，分组展示结果（留空的那组不改）。</p>
    <h4 class="formSec">A 组 · 本地创建（MPSKU · product.update_stock）<small>${std.length} 个 · 写入各店默认仓 seller_stock（多仓店铺其余仓保留）</small></h4>
    ${std.length?`<label class="full">A 组统一库存（件）<input id="bStock" type="number" min="0" step="1" placeholder="留空不改 A 组"></label>${batchItemList(std)}`:'<p class="muted">无本地创建商品。</p>'}
    <h4 class="formSec">B 组 · 全球商品来源（MTSKU · global_product.update_stock · 按 globalItemId 归并）<small>${groups.length} 个全球商品 / ${gl.length} 个店铺商品 · 改 CNZ 仓并自动同步所有已发布站点 MPSKU</small></h4>
    ${groups.length?`<label class="full">B 组 · CNZ 仓统一库存（件）<input id="bGStock" type="number" min="0" step="1" placeholder="留空不改 B 组"></label>${batchItemList(gl)}`:'<p class="muted">无全球商品来源商品。</p>'}
    <p class="hintTxt">两组走不同接口，不能同一个输入框一刀切：A 组逐条 product.update_stock；B 组按全球商品合并后调 global_product.update_stock，受 stock_limit 与活动预留库存约束，不满足的整组跳过并说明原因。</p>
    <p id="bHint" class="danger"></p>
    <div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="siBatchDo" data-key="stock">确认改库存</button></div>`,true)
  }
  if(mode==='cost'){
   return modal('批量改成本 · 采购成本价（CNY）',`<p>将把选中的 <b>${items.length}</b> 个店铺商品（共 <b>${items.reduce((a,si)=>a+si.models.length,0)}</b> 个 SKU）的采购成本统一绑定为填写值。</p>
    <label class="full">统一采购成本（CNY）<input id="bCost" type="number" min="0" step="0.01" placeholder="如 68"></label>
    ${batchItemList(items)}
    <p class="hintTxt"><b>采购成本是 Tengo 内部经营字段</b>，只存本机工作台，不调用 Shopee API、不回写平台。绑定后在线商品的「成本价 · 毛利」列与利润分析立即生效；成本按 CNY 计，不同站点售价自动按汇率折算后算毛利率（已扣平台费用估算：佣金 + 交易 2% + 服务 2.5%，未扣广告、营销与物流）。</p>
    <p id="bHint" class="danger"></p>
    <div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="siBatchDo" data-key="cost">确认改成本</button></div>`,true)
  }
  if(mode==='del'){
   return modal('批量删除店铺商品',`<p>将删除 ${items.length} 个店铺商品（逐条调用 <b>product.delete_item</b>，本机模拟，不可恢复）。${items.some(si=>si.origin==='global')?'<br><small>来自全球商品的店铺商品只删当前 MPSKU，全球商品仍保留。</small>':''}</p>${batchItemList(items)}<div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="siBatchDo" data-key="del">确认删除</button></div>`,true)
  }
 }
 if(act==='siBatchDo'){
  const items=pickedShopItems()
  if(!items.length){dialog.close();return render()}
  if(key==='on'||key==='off'){
   const up=key==='on',todo=items.filter(si=>up?si.status!=='在售':si.status!=='下架'),same=items.length-todo.length
   todo.forEach(si=>{si.status=up?'在售':'下架';si.updatedAt=nowStr();log(si.shopIdx,(up?'批量上架':'批量下架')+'店铺商品 · '+si.name+'（product.unlist_item）')})
   siPicked.clear();save();dialog.close();notify(todo.length?('已'+(up?'上架':'下架')+' '+todo.length+' 个店铺商品'+(same?'（跳过 '+same+' 个已是目标状态）':'')):('选中商品已是「'+(up?'在售':'下架')+'」状态，未做改动'));return render()
  }
  if(key==='price'){
   const hint=$('#bHint'),vals={}
   ;[...dialog.querySelectorAll('.bPriceCur')].forEach(el=>{if(el.value==='')return;const v=+el.value;vals[el.dataset.cur]=v>0?v:NaN})
   if(!Object.keys(vals).length)return hint.textContent='请至少填写一种币种的统一售价（留空的币种不改）。'
   if(Object.values(vals).some(v=>!isFinite(v)))return hint.textContent='填写的售价必须大于 0。'
   let okN=0;const skipped=[]
   items.forEach(si=>{const s=stores[si.shopIdx],cur=siteCurrency[s.code],v=vals[cur];if(v==null)return
    if(v<s.priceLimit[0]||v>s.priceLimit[1]){skipped.push(si.name+' · '+s.name+'（'+cur+' 超出 '+fmtPriceRange(s)+'）');return}
    si.models=si.models.map(m=>({...m,price:v}));si.updatedAt=nowStr()
    log(si.shopIdx,'批量改价 · '+si.name+'（product.update_price → '+fmtCur(v,cur)+'，'+(si.origin==='global'?'全球来源 · 单店覆盖价':'本地创建')+'）');okN++
   })
   siPicked.clear();save();dialog.close();notify('已更新 '+okN+' 个店铺商品的价格'+(skipped.length?'；跳过 '+skipped.length+' 个：'+skipped.join('；'):''));return render()
  }
  if(key==='stock'){
   const hint=$('#bHint'),elS=$('#bStock'),elG=$('#bGStock')
   const setS=!!elS&&elS.value!=='',setG=!!elG&&elG.value!==''
   const vS=+((elS||{}).value),vG=+((elG||{}).value)
   if(setS&&(!Number.isInteger(vS)||vS<0))return hint.textContent='A 组库存须为不小于 0 的整数。'
   if(setG&&(!Number.isInteger(vG)||vG<0))return hint.textContent='B 组库存须为不小于 0 的整数。'
   if(!setS&&!setG)return hint.textContent='请至少填写一组库存（留空的那组不改）。'
   const outA=[],outB=[],skip=[]
   const std=items.filter(si=>si.origin!=='global'),gl=items.filter(si=>si.origin==='global')
   if(setS)std.forEach(si=>{const s=stores[si.shopIdx],locs=(s.locations&&s.locations.length)?s.locations:['CNZ'];si.models=si.models.map(m=>{const loc={...siLoc(m),[locs[0]]:vS};return {...m,locStocks:loc,stock:sumVals(loc)+(+m.shopeeStock||0)}});si.updatedAt=nowStr();log(si.shopIdx,'批量改库存（A 组 本地创建） · '+si.name+'（product.update_stock → '+locs[0]+'='+vS+'）');outA.push(si)})
   if(setG){const seen={};gl.forEach(si=>{const d=db.drafts.find(x=>x.globalItemId===si.globalItemId);if(!d||seen[d.id])return;seen[d.id]=1
    const models=(d.models||[]).map(m=>{const loc={...globalLocs(m),CNZ:vG};return {...m,loc,stock:sumVals(loc)}})
    const issues=globalStockIssues({...d,models})
    if(issues.length){skip.push('全球商品「'+(d.name||d.id)+'」（'+issues[0]+'）');return}
    d.models=models;d.updatedAt=nowStr();if((d.targets||[]).some(t=>t.status==='成功'&&t.itemId))syncGlobalToShops(d,{info:false,price:false})
    log(d.shopIdx??(d.targets?.[0]?.shopIdx??stores.findIndex(s=>s.merchantId===d.merchantId)),'批量改库存（B 组 全球商品） · '+(d.name||d.id)+' → CNZ='+vG+'（global_product.update_stock）',{draftId:d.id});outB.push(d)
   })}
   siPicked.clear();save();dialog.close()
   const parts=[];parts.push('A 组（本地创建）'+(setS?'成功 '+outA.length+' 个':'未填，跳过'));parts.push('B 组（全球商品）'+(setG?'成功 '+outB.length+' 个全球商品':'未填，跳过'))
   notify('批量改库存完成：'+parts.join('；')+(skip.length?'；跳过 '+skip.length+' 组：'+skip.join('；'):''));return render()
  }
  if(key==='cost'){
   const hint=$('#bHint'),el=$('#bCost'),v=+((el||{}).value)
   if(!el||el.value===''||!isFinite(v)||v<=0)return hint.textContent='请填写大于 0 的采购成本（CNY）。'
   let n=0;items.forEach(si=>{si.models.forEach(m=>{m.cost=v});n+=si.models.length;si.updatedAt=nowStr();log(si.shopIdx,'批量改成本 · '+si.name+' → ¥'+v.toFixed(2)+'（Tengo 内部成本字段，不调用 Shopee API）')})
   siPicked.clear();save();dialog.close();notify('已为 '+items.length+' 个店铺商品的 '+n+' 个 SKU 绑定成本价 ¥'+v.toFixed(2));return render()
  }
  if(key==='del'){
   items.forEach(si=>{db.shopItems=db.shopItems.filter(x=>!(x.shopIdx===si.shopIdx&&x.itemId===si.itemId));log(si.shopIdx,'删除店铺商品 · '+si.name+'（product.delete_item）')})
   siPicked.clear();save();dialog.close();notify('已删除 '+items.length+' 个店铺商品');return render()
  }
 }
 if(act==='siNew'){
  const std=stores.filter(s=>!s.upgraded)
  if(!std.length)return modal('新建店铺商品','<p>当前没有未升级 / 本土 / SIP 店铺。全球商品请从「新建商品」创建并发布。</p>')
  return modal('新建店铺商品 · 选择店铺','<p>未升级全球商品 / 本土店 / SIP 店铺可直接调用 <b>product.add_item</b>；已升级 CNSC 的店铺请通过全球商品发布。</p>'+std.map(s=>`<button class="result" data-act="siNewForm" data-key="${s.i}">${s.name}<small>${s.code} · ${shopKind(s).label}</small></button>`).join(''))
 }
 if(act==='siNewForm'){
  const s=stores[+key],cur=siteCurrency[s.code]
  return modal('新建店铺商品 · '+s.name,
   `<p><small>product.add_item → ${s.code}（${shopKind(s).label}）· 价格使用站点币种 ${cur} · 区间 ${fmtCur(s.priceLimit[0],cur)} – ${fmtCur(s.priceLimit[1],cur)}</small></p>
    <label class="full">商品名称 *<input id="nsName" placeholder="站点语言商品名"></label>
    <div class="fld"><span class="fLbl">类目 <em>*</em></span>${catCascadeHTML('nsCat',null,false)}</div>
    <div class="formGrid"><label>SKU *<input id="nsSku" placeholder="如 SG-ITEM-01"></label><label>售价（${cur}）*<input id="nsPrice" type="number" min="0" step="0.01"></label><label>库存 *<input id="nsStock" type="number" min="0" step="1" value="0"></label><label>采购成本（CNY）<input id="nsCost" type="number" min="0" step="0.01" placeholder="选填 · Tengo 内部"></label></div>
    <p id="nsHint" class="danger"></p><div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="siCreate" data-key="${s.i}">创建商品</button></div>`,true)
 }
 if(act==='siCreate'){
  const s=stores[+key],cur=siteCurrency[s.code],hint=$('#nsHint')
  const name=$('#nsName').value.trim(),cat=catById(+$('#nsCat').value),sku=$('#nsSku').value.trim(),price=+$('#nsPrice').value,stock=+$('#nsStock').value
  if(!name||!cat||!cat.leaf||!sku)return hint.textContent='请填写商品名称、叶子类目和 SKU。'
  if(!price||price<s.priceLimit[0]||price>s.priceLimit[1])return hint.textContent='售价必须在 '+fmtCur(s.priceLimit[0],cur)+' – '+fmtCur(s.priceLimit[1],cur)+' 之间。'
  if(stock<0||isNaN(stock))return hint.textContent='库存不能小于 0。'
  const cost0=+($('#nsCost')?.value||0)
  if(cost0<0||!isFinite(cost0))return hint.textContent='采购成本须为不小于 0 的数字。'
  const si={itemId:++db.seq.item,shopIdx:s.i,globalItemId:null,origin:'local',sourceProduct:null,name,categoryName:cat.path,images:['img_ear_1'],tier:[],status:'在售',models:[{modelId:++db.seq.model,label:'默认',sku,price,stock,cost:cost0}],updatedAt:nowStr()}
  db.shopItems.push(si);log(s.i,'新建店铺商品 · '+name+'（product.add_item）');save();dialog.close();notify('已创建店铺商品 item_id '+si.itemId);return render()
 }
 // ================= 在线商品 / 发布记录 / 模板管理：选择与批量操作 =================
 if(act==='siClearPick'){siPicked.clear();return render()}
 if(act==='gpClearPick'){gpPicked.clear();return render()}
 if(act==='taskClearPick'){taskPicked.clear();return render()}
 if(act==='tplClearPick'){tplPicked.clear();return render()}
 const pickedGlobals=()=>[...gpPicked].map(getDraft).filter(d=>d&&d.type==='global')
 if(act==='gpBatchPublish'){
  if(!gpPicked.size)return
  return batchPublishPreviewModal([...gpPicked],'gpBatchPublishConfirm')
 }
 if(act==='gpBatchPublishConfirm'){
  return batchPublishExecute([...gpPicked],()=>gpPicked.clear())
 }
 if(act==='gpBatchPrice'){
  const sel=pickedGlobals();if(!sel.length)return
  return modal('批量改价（全球商品）',`<p>将选中的 <b>${sel.length}</b> 个全球商品的全部 SKU 全球售价（CNY）统一设为：</p>
   <label class="full">统一全球价（CNY）<input id="gpPrice" type="number" min="0.01" step="0.01" placeholder="如 129"></label>
   <div class="wrap"><table class="skuTable"><thead><tr><th>全球商品</th><th>global_item_id</th><th>SKU 数</th><th>当前全球价（CNY）</th><th>已发布站点</th></tr></thead><tbody>${sel.map(d=>{const ps=[...new Set(d.models.map(m=>m.price))];return `<tr><td><b>${esc(d.name)}</b><small>${d.id}</small></td><td>${esc(d.globalItemId||'—')}</td><td>${d.models.length}</td><td>${fmtCur(Math.min(...ps),'CNY')}${ps.length>1?' – '+fmtCur(Math.max(...ps),'CNY'):''}</td><td>${(d.targets||[]).filter(t=>t.status==='成功'&&t.itemId).length} 个</td></tr>`}).join('')}</tbody></table></div>
   <p class="hintTxt">逐条调用 <code>global_product.update_price</code> 覆盖各 SKU 全球价；已发布站点按价格换算公式换算，若在该店 price_limit 内则同步覆盖（set_sync_field 价格同步），超出区间的站点保留原价并在结果中列出。</p>
   <p id="gpPriceHint" class="danger"></p>
   <div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="gpBatchPriceDo">应用到 ${sel.length} 个全球商品</button></div>`,true)
 }
 if(act==='gpBatchPriceDo'){
  const sel=pickedGlobals(),hint=$('#gpPriceHint'),raw=$('#gpPrice')?$('#gpPrice').value:''
  const v=+raw
  if(!raw||!(v>0)||!isFinite(v))return hint.textContent='请输入大于 0 的全球价（CNY）。'
  if(Math.abs(v*100-Math.round(v*100))>1e-6)return hint.textContent='全球价最多保留 2 位小数。'
  const p=Math.round(v*100)/100,skipped=[];let priceN=0
  sel.forEach(d=>{
   d.models=d.models.map(g=>({...g,price:p}));d.updatedAt=nowStr()
   const r=syncGlobalToShops(d,{info:false,price:true});priceN+=r.priceN
   if(r.skippedPrice.length)skipped.push(d.name+'：'+r.skippedPrice.join('、'))
   log(stores.findIndex(s=>s.merchantId===d.merchantId),'批量改全球价 · '+d.name+'（global_product.update_price → '+fmtCur(p,'CNY')+'；同步 '+r.priceN+' 个站点'+(r.skippedPrice.length?'，超区间保留原价 '+r.skippedPrice.join('、'):'')+'）',{draftId:d.id})
  })
  gpPicked.clear();save();dialog.close();notify('已更新 '+sel.length+' 个全球商品售价为 '+fmtCur(p,'CNY')+'，同步 '+priceN+' 个站点价格'+(skipped.length?'；超 price_limit 保留原价：'+skipped.join('；'):''));return render()
 }
 if(act==='gpBatchStock'){
  const sel=pickedGlobals();if(!sel.length)return
  const locs=[...new Set(sel.flatMap(d=>merchantLocIds(d.merchantId)))]
  const locUse=Object.fromEntries(locs.map(id=>[id,sel.filter(d=>merchantLocIds(d.merchantId).includes(id)).length]))
  const merchants=[...new Set(sel.map(d=>d.merchantId))]
  return modal('批量改库存（全球商品 · 按仓库）',`<p>对选中的 <b>${sel.length}</b> 个全球商品按仓库统一设置库存（留空的仓库保持不变）${merchants.length>1?`；选中项跨 <b>${merchants.length}</b> 个 merchant（${merchants.join('、')}），各 merchant 拥有的仓不同，下面每个仓只作用于拥有该仓的草稿，不适用的仓自动忽略`:''}：</p>
   ${(()=>{const sites=[...new Set(sel.flatMap(d=>locImpactShops(d,'CNZ')))];return sites.length?`<div class="apiBanner warnBanner"><b>⚠ 共享库存提醒 · 改 CNZ 会同步 ${sites.length} 个已发布站点</b><span>这些站点的店铺商品库存会一起变成新值：${sites.map(esc).join('、')}。改 3PF 本地仓只影响绑定它的店铺；保存前会先列出受影响站点供确认。</span></div>`:''})()}
   <div class="formGrid">${locs.map(id=>`<label>${esc(whShort(id))}<small class="muted">${esc(id)} · 适用 ${locUse[id]} / ${sel.length} 个草稿</small><input class="gbsLoc" data-loc="${esc(id)}" type="number" min="0" step="1" placeholder="留空不改"></label>`).join('')}</div>
   <div class="wrap"><table class="skuTable"><thead><tr><th>全球商品</th><th>merchant</th><th>SKU 数</th><th>当前各仓合计</th><th>已发布站点</th></tr></thead><tbody>${sel.map(d=>`<tr><td><b>${esc(d.name)}</b><small>${d.id}</small></td><td>${esc(d.merchantId)}<small>${merchantLocIds(d.merchantId).map(whShort).join(' / ')}</small></td><td>${d.models.length}</td><td>${sum(d.models.map(g=>gTotal(g)))}</td><td>${(d.targets||[]).filter(t=>t.status==='成功'&&t.itemId).length} 个</td></tr>`).join('')}</tbody></table></div>
   <p class="hintTxt">逐条调用 <code>global_product.update_stock</code>（seller_stock 按 location_id）；库存维护在同一个全球商品上，保存后按各店绑定仓（如 TH PFF = CNZ + 泰国本地仓）同步已发布 MPSKU。约束：SKU 多仓合计 ≤ merchant stock_limit；有活动预留的店铺，其绑定仓合计 ≥ 预留库存；不满足的全球商品会整条跳过并列出。</p>
   <p id="gpStockHint" class="danger"></p>
   <div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="gpBatchStockDo">应用到 ${sel.length} 个全球商品</button></div>`,true)
 }
 if(act==='gpBatchStockDo'||act==='gpBatchStockConfirm'){
  let sel,patch
  if(act==='gpBatchStockDo'){
   sel=pickedGlobals()
   const hint=$('#gpStockHint'),els=[...dialog.querySelectorAll('.gbsLoc')]
   patch={};let bad=false
   els.forEach(el=>{if(el.value==='')return;const v=+el.value;if(!Number.isInteger(v)||v<0){bad=true;return}patch[el.dataset.loc]=v})
   if(bad)return hint.textContent='每个仓库的库存都必须是不小于 0 的整数（留空表示不改）。'
   if(!Object.keys(patch).length)return hint.textContent='请至少填写一个仓库的库存（留空的仓库保持不变）。'
   if('CNZ' in patch){
    const hits=sel.filter(d=>globalStockPatchModels(d,patch).changed&&globalStockIssues({...d,models:globalStockPatchModels(d,patch).models}).length===0)
    const sites=[...new Set(hits.flatMap(d=>locImpactShops(d,'CNZ')))]
    if(sites.length>1){
     gpStockPending={ids:sel.map(d=>d.id),patch}
     const rows=hits.filter(d=>(d.targets||[]).filter(t=>t.status==='成功'&&t.itemId).length).map(d=>{
      const {models}=globalStockPatchModels(d,patch)
      const pubs=(d.targets||[]).filter(t=>t.status==='成功'&&t.itemId)
      return [`<b>${esc(d.name)}</b><small>${d.id}</small>`,pubs.map(t=>{const s=stores[t.shopIdx],before=sum(d.models.map(g=>sumVals(shopVisibleLocs(s,g)))),after=sum(models.map(g=>sumVals(shopVisibleLocs(s,g))));return `${s.code} ${esc(s.name)}：<b>${before}</b> → <b class="danger">${after}</b>`}).join('<br>')]
     })
     return modal('确认共享库存同步 · 批量改库存',`<div class="apiBanner warnBanner"><b>⚠ 你修改了中国跨境仓 CNZ，${sites.length} 个已发布站点会一起同步变化</b><span>${sites.map(esc).join('、')}。库存是同一个全球商品（MTSKU）全站点共享的，不是只改某一个国家。</span></div>${table(['全球商品','受影响站点 · 本店可见总库存（修改前 → 修改后）'],rows)}<p class="hintTxt">确认后逐条调用 <code>global_product.update_stock</code>；点「返回修改」可调整输入。</p><div class="actions">${btn('返回修改','gpBatchStock')}<button class="primary" data-act="gpBatchStockConfirm">确认同步 ${sites.length} 个站点</button></div>`,true)
    }
   }
  }else{
   const p=gpStockPending;gpStockPending=null;if(!p)return
   sel=p.ids.map(getDraft).filter(Boolean);patch=p.patch
  }
  let doneN=0,syncedN=0;const fails=[]
  sel.forEach(d=>{
   const {models,changed}=globalStockPatchModels(d,patch)
   if(!changed)return
   const issues=globalStockIssues({...d,models})
   if(issues.length){fails.push((d.name||d.id)+'：'+issues[0]);return}
   d.models=models;d.updatedAt=nowStr()
   const synced=syncGlobalStockToShops(d);doneN++;syncedN+=synced
   log(stores.findIndex(s=>s.merchantId===d.merchantId),'批量改多仓库存 · '+d.name+'（global_product.update_stock → '+d.models.map(g=>(g.label||'默认')+' '+Object.entries(globalLocs(g)).map(([k,v])=>k+' '+v).join('+')+'='+gTotal(g)).join('、')+'；同步 '+synced+' 个站点）',{draftId:d.id})
  })
  gpPicked.clear();save();dialog.close();notify('已按仓库更新 '+doneN+' 个全球商品库存，同步 '+syncedN+' 个站点'+(fails.length?'；跳过 '+fails.length+' 个（'+fails.join('；')+'）':''));return render()
 }
 if(act==='gpBatchDelete'){
  const sel=pickedGlobals();if(!sel.length)return
  const totalPubs=sel.reduce((n,d)=>n+(d.targets||[]).filter(t=>t.status==='成功'&&t.itemId).length,0)
  return modal('批量删除全球商品',`<p>确认删除选中的 <b>${sel.length}</b> 个全球商品？将逐个调用 <b>global_product.delete_global_item</b>，并<b>级联删除</b>所有已发布的店铺商品（MPSKU），不可恢复。</p>
   ${table(['全球商品','global_item_id','将级联删除的店铺商品'],sel.map(d=>{const pubs=(d.targets||[]).filter(t=>t.status==='成功'&&t.itemId);return [`<b>${esc(d.name)}</b><small>${d.id}</small>`,esc(d.globalItemId||'—'),pubs.length?pubs.map(t=>`${stores[t.shopIdx]?.name||''}（${stores[t.shopIdx]?.code||''}）· item_id ${t.itemId}`).join('<br>'):'<span class="muted">未发布</span>']}))}
   <p class="hintTxt">全球商品不支持上下架，只能删除；删除后其余未发布草稿信息不再保留。</p>
   <div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="gpBatchDeleteDo">确认删除 ${sel.length} 个全球商品${totalPubs?'（级联 '+totalPubs+' 个店铺商品）':''}</button></div>`,true)
 }
 if(act==='gpBatchDeleteDo'){
  const sel=pickedGlobals();let delSi=0
  sel.forEach(d=>{
   const gid=d.globalItemId
   const cas=db.shopItems.filter(si=>gid&&si.globalItemId===gid)
   cas.forEach(si=>{log(si.shopIdx,'级联删除店铺商品 · '+si.name+'（global_product.delete_global_item）');siPicked.delete(siKey(si))})
   delSi+=cas.length
   db.shopItems=db.shopItems.filter(si=>!(gid&&si.globalItemId===gid))
   db.drafts=db.drafts.filter(x=>x.id!==d.id)
   log(stores.findIndex(s=>s.merchantId===d.merchantId),'批量删除全球商品 · '+d.name+'（global_product.delete_global_item'+(cas.length?'，级联 '+cas.length+' 个店铺商品':'')+'）',{draftId:d.id})
  })
  gpPicked.clear();save();dialog.close();notify('已删除 '+sel.length+' 个全球商品'+(delSi?'，级联删除 '+delSi+' 个店铺商品':''));return render()
 }
 if(act==='gpBatchExport'){
  const sel=pickedGlobals();if(!sel.length)return
  const lines=sel.map(d=>[d.globalItemId||'',d.id,d.name||'',d.categoryName||'','merchant '+d.merchantId,d.models.length,Math.min(...d.models.map(m=>+m.price||0)),Math.max(...d.models.map(m=>+m.price||0)),sum(d.models.map(g=>gTotal(g))),(d.targets||[]).filter(t=>t.status==='成功'&&t.itemId).map(t=>stores[t.shopIdx]?.code+' '+stores[t.shopIdx]?.name+'('+t.itemId+')').join(' / '),draftState(d),d.updatedAt||''])
  const ok=downloadCsv('全球商品_'+new Date().toISOString().slice(0,10)+'.csv',['global_item_id','草稿ID','商品名称','类目','merchant','SKU数','最低全球价CNY','最高全球价CNY','总库存','已发布站点','状态','更新时间'],lines)
  notify(ok?'已导出 '+sel.length+' 个全球商品为 CSV':'导出失败：浏览器不支持 Blob 下载');return
 }
 // —— 发布记录：批量重新发布 / 批量重新查询 / 批量导出 ——
 const pickedTasks=()=>[...taskPicked].map(id=>db.publishTasks.find(t=>t.taskId===id)).filter(Boolean)
 if(act==='taskBatchRetry'){
  const sel=pickedTasks();if(!sel.length)return
  const ok=sel.filter(t=>pkTaskAllowed(t,shTaskPolicy,'retry')),skip=sel.filter(t=>!ok.includes(t))
  const why=t=>t.status==='待核实'?'结果待核实，请先「批量重新查询结果」确认失败后再重新发布，避免重复创建 MPSKU':t.status==='成功'?'已成功，不重复提交':['待发布','发布中'].includes(t.status)?'处理中，无需重复提交':'不适用'
  if(!ok.length)return modal('批量重新发布',`<p>选中项里没有可重新发布的「失败」任务。</p>${skip.length?`<p class="hintTxt">${skip.length} 项已跳过：${skip.map(t=>`${t.taskId}（${esc(why(t))}）`).join('；')}</p>`:''}<div class="actions">${btn('关闭','draftCancel')}</div>`,true)
  return modal('批量重新发布 · '+ok.length+' 个失败任务',`<p>对 ${ok.length} 个「失败」任务重新提交（复用已有 global_item_id / 商品草稿，不重复创建全球商品与已成功店铺）。${ok.some(t=>taskPipeline(t)==='product')?'普通商品链路按 shop 逐个 <code>product.add_item</code>，全球链路按店 <code>create_publish_task</code>，两类都按原任务链路回放。':''}</p>${table(['任务ID','商品','链路','店铺','当时卡在哪一步','怎么处理'],ok.map(t=>{const u=taskUserReason(t)||{};return [`<b>${t.taskId}</b><small>第 ${t.attempt||1} 次</small>`,esc(t.productName),pipelineTag(t),esc(stores[t.shopIdx]?.name||'—'),esc(taskStage(t).label),`<b>${esc(u.text||'—')}</b><small>${esc(u.tip||'')}</small>`]}))}${skip.length?`<p class="hintTxt">跳过 ${skip.length} 项：${skip.map(t=>`${t.taskId}（${esc(why(t))}）`).join('；')}</p>`:''}<div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="taskBatchRetryDo">确认重新发布 ${ok.length} 个</button></div>`,true)
 }
 if(act==='taskBatchRetryDo'){
  const ids=[];const now=nowStr()
  pickedTasks().filter(t=>pkTaskAllowed(t,shTaskPolicy,'retry')).forEach(t=>{
   t.status='待发布';t.failReason='';t.errorCode='';t.finishedAt='';t.updatedAt=now;t.itemId=null;t.operator=state.user;t.attempt=(t.attempt||1)+1
   const d=getDraft(t.draftId),tgt=d&&(d.targets||[]).find(x=>x.taskId===t.taskId)
   if(tgt){tgt.status='待发布';tgt.failReason=''}
   log(t.shopIdx,'批量重新提交发布任务 '+t.taskId+'（第 '+t.attempt+' 次 · 复用 '+(t.globalItemId||'商品草稿')+'） · '+t.productName,{draftId:t.draftId,taskId:t.taskId})
   ids.push(t.taskId)
  })
  taskPicked.clear();save();dialog.close();render()
  notify(ids.length?'已重新提交 '+ids.length+' 个发布任务，等待结果…':'没有可重新发布的失败任务')
  if(ids.length)kickTasks(ids)
  return
 }
 if(act==='taskBatchQuery'){
  const sel=pickedTasks();if(!sel.length)return
  const ok=sel.filter(t=>pkTaskAllowed(t,shTaskPolicy,'query')),skip=sel.filter(t=>!ok.includes(t))
  const why=t=>t.status==='失败'?'已确认失败，请用「批量重新发布」':t.status==='成功'?'已成功，无需重查':['待发布','发布中'].includes(t.status)?'处理中，无需重查':'不适用'
  if(!ok.length)return modal('批量重新查询结果',`<p>选中项里没有「待核实」任务。</p>${skip.length?`<p class="hintTxt">${skip.length} 项已跳过：${skip.map(t=>`${t.taskId}（${esc(why(t))}）`).join('；')}</p>`:''}<div class="actions">${btn('关闭','draftCancel')}</div>`,true)
  return modal('批量重新查询结果 · '+ok.length+' 个待核实任务',`<p>对 ${ok.length} 个「待核实」任务逐个按原链路重新查询结果（全球链路 <b>global_product.get_publish_task_result</b> · 普通商品链路 <b>product.get_item_base_info</b> 核对是否已创建），确认失败后才允许重新发布。</p>${table(['任务ID','商品','链路','店铺','待核实原因','怎么处理'],ok.map(t=>{const u=taskUserReason(t)||{};return [`<b>${t.taskId}</b>`,esc(t.productName),pipelineTag(t),esc(stores[t.shopIdx]?.name||'—'),`<b>${esc(u.text||'—')}</b>`,`<small>${esc(u.tip||'')}</small>`]}))}${skip.length?`<p class="hintTxt">跳过 ${skip.length} 项：${skip.map(t=>`${t.taskId}（${esc(why(t))}）`).join('；')}</p>`:''}<div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="taskBatchQueryDo">确认重新查询 ${ok.length} 个</button></div>`,true)
 }
 if(act==='taskBatchQueryDo'){
  const ids=[];const now=nowStr()
  pickedTasks().filter(t=>pkTaskAllowed(t,shTaskPolicy,'query')).forEach(t=>{
   t.status='发布中';t.updatedAt=now;t.operator=state.user
   const d=getDraft(t.draftId),tgt=d&&(d.targets||[]).find(x=>x.taskId===t.taskId)
   if(tgt)tgt.status='发布中'
   log(t.shopIdx,'批量重新查询发布任务结果 '+t.taskId+'（global_product.get_publish_task_result） · '+t.productName,{draftId:t.draftId,taskId:t.taskId})
   ids.push(t.taskId)
  })
  taskPicked.clear();save();dialog.close();render()
  notify(ids.length?'已重新查询 '+ids.length+' 个待核实任务（get_publish_task_result），等待结果…':'没有待核实任务')
  if(ids.length)setTimeout(()=>{
   ids.forEach(id=>{const x=db.publishTasks.find(y=>y.taskId===id);if(x&&x.status==='发布中')settleTask(id)})
   save();render()
   notify('批量查询完成：'+ids.map(id=>{const x=db.publishTasks.find(y=>y.taskId===id);return id+' → '+(x?x.status:'—')}).join('；'))
  },900)
  return
 }
 if(act==='taskBatchExport'){
  const sel=pickedTasks();if(!sel.length)return
  const lines=sel.map(t=>{const u=taskUserReason(t);return [t.taskId,t.productName||'',taskPipeline(t)==='product'?'product.add_item（shop 级）':'create_publish_task（merchant 级）',t.globalItemId||'',t.publishTaskId||(taskPipeline(t)==='global'?'PUB-'+String(t.taskId||'').replace(/^T-?/,''):''),t.shopRegion||'',stores[t.shopIdx]?.name||'',stores[t.shopIdx]?.code||'',stores[t.shopIdx]?.merchantId||'',t.shopType||'',t.status,taskStage(t).label,t.globalItemId?'已创建':'未创建',t.itemId||'',u?u.text:'',u?u.tip:'',taskErrCode(t),t.failReason||'',t.attempt||1,taskDuration(t),userName(t.operator),t.createdAt||'',t.updatedAt||'']})
  const ok=downloadCsv('发布记录_'+new Date().toISOString().slice(0,10)+'.csv',['任务ID','商品','发布链路','全球商品ID','publishTaskId','站点','店铺','店铺代码','merchant_id','店铺类型','结果','当前阶段','第1步全球商品','item_id','原因（给用户看）','怎么处理','错误码（技术）','平台原始返回','提交次数','耗时(秒)','发布人','创建时间','更新时间'],lines)
  notify(ok?'已导出 '+sel.length+' 条发布记录为 CSV':'导出失败：浏览器不支持 Blob 下载');return
 }
 // —— 模板管理：批量启用 / 停用 / 复制 / 删除（仅本地模板）——
 const pickedTpls=()=>[...tplPicked].map(id=>db.templates.find(t=>t.id===id)).filter(Boolean)
 if(act==='tplBatchOn'||act==='tplBatchOff'){
  const on=act==='tplBatchOn',sel=pickedTpls(),want=on?'active':'disabled';let n=0
  sel.forEach(t=>{if((t.status||'active')===want)return;t.status=want;t.updatedAt=nowStr();t.by=state.user;n++;log(scoped()[0]?.i??0,'批量'+(on?'启用':'停用')+tplNameOf(t)+'「'+t.name+'」')})
  tplPicked.clear();save();notify(n?'已'+(on?'启用':'停用')+' '+n+' 个模板'+(sel.length-n?'（'+(sel.length-n)+' 个已是目标状态，未改动）':''):'所选模板已是目标状态，未改动');return render()
 }
 if(act==='tplBatchCopy'){
  const sel=pickedTpls();if(!sel.length)return
  const copies=sel.map(s=>{const c=JSON.parse(JSON.stringify(s));c.id='TPL'+String(++db.seq.tpl);c.name=(s.name||'未命名')+' · 副本';c.version=1;c.status='active';c.updatedAt=nowStr();c.by=state.user;return c})
  copies.slice().reverse().forEach(c=>db.templates.unshift(c))
  log(scoped()[0]?.i??0,'批量复制模板 '+sel.length+' 个：'+sel.map(t=>t.name).join('、'))
  tplPicked.clear();save();notify('已复制 '+copies.length+' 个模板（副本名称加「· 副本」，状态启用）');return render()
 }
 if(act==='tplBatchDelete'){
  const sel=pickedTpls();if(!sel.length)return
  const blocked=sel.filter(t=>tplRefUsers(t).length),ok=sel.filter(t=>!tplRefUsers(t).length)
  if(!ok.length)return modal('无法批量删除',`<p>所选模板均被商品模板引用，无法删除：${blocked.map(t=>`<b>${esc(t.name)}</b>（引用方：${tplRefUsers(t).map(u=>esc(u.name)).join('、')}）`).join('；')}。请先解除引用或改为停用。</p><div class="actions">${btn('关闭','draftCancel')}</div>`,true)
  return modal('批量删除模板',`<p>将删除选中的 <b>${ok.length}</b> 个本地模板（已写入草稿的字段不会回退，删除后不再出现在套用列表）。</p>${blocked.length?`<p class="hintTxt">以下 ${blocked.length} 个被商品模板引用，自动跳过：${blocked.map(t=>esc(t.name)).join('、')}</p>`:''}${table(['模板','类型','状态','当前可套用草稿'],ok.map(t=>[`<b>${esc(t.name)}</b><small>${t.id}</small>`,tplNameOf(t),tplStateTag(t),tplUsableDrafts(t)+' 份']))}<p class="hintTxt">${ok.some(t=>tplUsableDrafts(t)>0)?'部分模板在作用域内仍有可套用草稿，请确认不再需要后再删除。':'所选模板当前没有可用草稿受影响。'}</p><div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="tplBatchDeleteDo">确认删除 ${ok.length} 个模板</button></div>`,true)
 }
 if(act==='tplBatchDeleteDo'){
  const sel=pickedTpls().filter(t=>!tplRefUsers(t).length),ids=new Set(sel.map(t=>t.id))
  db.templates=db.templates.filter(t=>!ids.has(t.id))
  log(scoped()[0]?.i??0,'批量删除模板 '+sel.length+' 个：'+sel.map(t=>t.name).join('、'))
  tplPicked.clear();save();dialog.close();notify('已删除 '+sel.length+' 个模板');return render()
 }
 if(act==='apply'){
  if(commit()===false)return
  dialog.close();save();render();notify('已更新本机演示数据');return
 }
 if(act==='task'||act==='review'){
  const shops=act==='review'?[stores[key]]:scoped()
  if(act==='review')key='平台活动复核'
  return confirmLocal('创建任务 · '+key,shops,shops.length,()=>{
   shops.forEach(s=>{db.tasks.unshift({name:$('#strategy').value,shop:s.i,done:false});log(s.i,'创建任务 · '+$('#strategy').value)})
   state.tab='任务中心';go('AI 自动化')
  },'<p>任务类型 <select id="strategy">'+[...new Set([key,'每日经营巡检','库存预警','广告余额巡检','物流异常识别','结算差异核对'])].map(v=>'<option>'+v+'</option>').join('')+'</select></p>')
 }
 if(act==='run'){
  const t=db.tasks[key]
  return confirmLocal(t.name,[stores[t.shop]],1,()=>{t.done=true;log(t.shop,'任务模拟完成 · '+t.name)})
 }
 if(act==='ad')return confirmLocal('调整广告计划',[stores[key]],1,()=>{db.paused??={};db.paused[key]=!db.paused[key];log(+key,db.paused[key]?'暂停广告':'恢复广告')})

}
const pageTabs={
 平台活动:'活动中心 跨境卖家活动 报名管理 报名结果 活动效果',
 广告投放:'广告概览 广告计划 效果分析 账户管理 操作记录',
 联盟营销:'联盟概览 公开活动 定向活动 联盟伙伴 效果分析 转化与账单',
 直播管理:'直播概览 直播计划 直播控制台 直播记录 直播复盘',
 短视频管理:'视频概览 视频列表 草稿箱 发布计划 视频分析'
}
const toolsByType={'价格促销':'折扣促销 店铺秒杀 限时促销 运费促销','优惠与转化':'优惠券 套装优惠 加购优惠 满额优惠','店铺增长':'关注有礼 精选商品 店铺分类 其他营销工具'}
function growthPage(name){
 const a=report(scoped()).now
 const tab=state.tab||pageTabs[name]?.split(' ')[0]||name
 const header=title(name,['营销总览','店铺营销','平台活动'].includes(name)?'12/16 营销日历 · 时间为店铺当地时间':period()+' · 渠道成交按演示权重分摊',btn('创建巡检任务','task',name,'primary'))+(pageTabs[name]?strip(pageTabs[name]):'')
 if(name==='店铺营销')return header+'<div class="toolbox">'+Object.entries(toolsByType).map(([k,v])=>section(k,v.split(' ').map(t=>btn(t+icon('ChevronRight',15),'task',t)).join(''))).join('')+'</div>'
 if(name==='营销总览')return header+cards([['进行中',scoped().length],['即将开始',scoped().length],['即将截止',scoped().length]])+section('营销日历',table(['日期','活动','范围','进度','操作'],[['12/16 · 18:00','年终大促报名','平台','即将截止',link('活动营销/平台活动','查看报名')],['12/16 – 12/20','满额优惠','店铺','进行中',link('活动营销/店铺营销','查看工具')],['12/21 – 12/25','节日秒杀','店铺','即将开始',link('活动营销/店铺营销','查看工具')]]))
 if(name==='平台活动')return header+panel(['店铺','活动','截止日期','状态','操作'],scoped().map(s=>[storeLabel(s),['活动中心','跨境卖家活动'].includes(tab)?'跨境年终大促':'双十二返场',tab==='活动效果'?'12/12':tab.startsWith('报名')?'12/10':'12/16 18:00',tab==='活动效果'?'成交 '+money(s.base*.35):tab.startsWith('报名')?'已通过':'即将截止',btn('创建复核任务','review',s.i)]))
 const channels=['平台活动','广告投放','联盟营销','直播管理','短视频管理']
 const contributions=r=>split(r.sales,[18,30,12,11,9,20])
 const costs=r=>[r.sales*.04,r.ads,r.sales*.012,r.sales*.025,r.sales*.018]
 if(name==='营销分析')return header+panel(['渠道','归因成交','占总销售额','投入','投入产出比'],channels.map((c,i)=>[c,money(contributions(a)[i]),pct(contributions(a)[i]/a.sales),money(costs(a)[i]),(contributions(a)[i]/costs(a)[i]).toFixed(2)]))+'<p>模拟单一渠道归因，其余 20% 为其他来源。</p>'
 const i=channels.indexOf(name),sales=contributions(a)[i],cost=costs(a)[i]
 const rows=scoped().map(s=>{
   const r=report([s]).now,v=contributions(r)[i],c=costs(r)[i]
   return {s,v,c,r}
 })
 if(name==='广告投放'){
   if(tab==='操作记录')return header+historyTable('广告')
   if(tab==='账户管理')return header+panel(['店铺','余额','状态'],rows.map(({s})=>[storeLabel(s),money(s.i===1?12:800),status(s.i===1?'余额不足':'正常',s.i===1)]))
   if(tab==='广告计划')return header+panel(['店铺','广告计划','日预算','状态','操作'],rows.map(({s})=>[storeLabel(s),products[s.i].name,money(s.base*.12),db.paused?.[s.i]?'已暂停':'投放中',btn(db.paused?.[s.i]?'恢复':'暂停','ad',s.i)]))
   return header+cards([['广告花费',money(cost)],['广告成交额',money(sales)],['ROAS',(sales/cost).toFixed(2)],['ACOS',pct(cost/sales)]])+panel(['店铺',tab==='效果分析'?'推广商品':'市场','花费','广告成交额','ROAS','支付转化率'],rows.map(({s,r,v,c})=>[storeLabel(s),tab==='效果分析'?products[s.i].name:s.market,money(c),money(v),(v/c).toFixed(2),pct(r.orders[1]/r.traffic[1])]))
 }
 const live=i===3,plan=/计划|草稿|控制台/.test(tab)
 return header+(plan?'':cards([['内容成交额',money(sales)],['制作投入',money(cost)],['投入产出比',(sales/cost).toFixed(2)]]))+panel(['店铺',live?'直播场次':'视频标题',plan?'排期':'观看量',plan?'状态':'归因成交','素材'],rows.map(({s,r,v})=>[storeLabel(s),products[s.i].name+(live?' · 新品专场':' · 开箱'),plan?(tab==='草稿箱'?'未排期':'12/18 19:00'):number(r.traffic[2]*(live?2:4)),plan?(tab==='草稿箱'?'草稿':'待开始'):money(v),link('公共/素材创作','去创作')]))
}