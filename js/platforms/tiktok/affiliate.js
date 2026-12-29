// TikTok Shop · 达人联盟：达人广场 / 合作邀约 / 样品管理 / 佣金计划 / 达人结算
// 达人带货是内容电商的独立前台；佣金结算在达人联盟为操作主场，财务对账只做总账引用。
const ttAffMoney=v=>fmtCur(v,TT_CUR)
const ttAffPair=(name,id)=>`<b class="ttAffName" title="${esc(name)}">${esc(name)}</b><small class="pkSub">${esc(id)}</small>`
function ttAffClear(){
 return '<button class="text" data-act="pfClear" data-p="tiktok">清空筛选</button>'
}
function ttAffList(list){
 const s=ttS()
 s.pg=Math.min(s.pg,Math.max(1,Math.ceil(list.length/s.ps)))
 return pkPaged(TT,list)
}
const ttAffPager=pg=>pg.total?pkPager(TT,pg):''
const ttCanInvite=(c,i)=>!tiktokDb.invites.some(x=>x.creatorId===c.id&&x.shop===i&&['待回复','已接受'].includes(x.status))
const ttAffShops=c=>ttScoped().filter(sh=>ttCanInvite(c,sh.i)&&tiktokDb.products.some(p=>p.shop===sh.i&&p.status==='在售'))
function ttAffiliate(n,sc){
 return '<div class="ttAf">'+ttAfPage(n,sc)+'</div>'
}
function ttAfPage(n,sc){
 if(!ttScoped().length)return title(n,'达人联盟')+empty('当前范围没有已授权店铺，请切换店铺或完成授权')
 if(n==='达人广场')return ttCreators(sc)
 if(n==='合作邀约')return ttInvites(sc)
 if(n==='样品管理')return ttSamples(sc)
 if(n==='佣金计划')return ttPlans(sc)
 if(n==='达人结算')return ttCreatorSettles(sc)
 return empty('页面建设中')
}
// 分析区使用完整业务范围，列表筛选和分页不改变分母。
const ttAfPct=(n,d)=>d?(100*n/d).toFixed(1)+'%':'—'
const ttAfWidth=(n,d)=>d?Math.max(0,Math.min(100,n/d*100)):0
const ttAfCount=(rows,status)=>rows.filter(x=>x.status===status).length
const ttAfBar=(n,d,color='var(--af)')=>`<span class="afTrack"><i style="width:${ttAfWidth(n,d)}%;background:${color}"></i></span>`
const ttAfHead=(name,aside='')=>`<div class="afHead"><strong>${name}</strong>${aside}</div>`
const ttAfPane=(name,body,aside='')=>`<section class="afPane">${ttAfHead(name,aside)}${body}</section>`
const ttAfTabs=(items,key)=>`<div class="afSwitch">${items.map(([v,l])=>`<button data-act="pfSub" data-p="tiktok" data-k="${v}" aria-pressed="${v===key}">${l}</button>`).join('')}</div>`
const ttAfOpen=(kind,id,body)=>`<button class="afRow" data-act="pfDetail" data-p="tiktok" data-sub="${kind}" data-k="${esc(id)}">${body}</button>`
const ttAfStat=(title,value,sub)=>`<div class="afStat"><small>${title}</small><b>${value}</b><span>${sub}</span></div>`
const ttAfEmpty=msg=>`<p class="afQuiet">${msg}</p>`
const ttAfShopFilter=()=>ttScoped().length>1?pkSel(TT,'afShop',[['','全部店铺'],...ttScoped().map(sh=>[String(sh.i),esc(sh.short)])],ttS().f.afShop).replace('aria-label="筛选"','aria-label="按店铺筛选"'):''
function ttAfShopRows(rows){
 const s=ttS(),shops=ttScoped()
 if(shops.length<2||!shops.some(sh=>String(sh.i)===s.f.afShop))delete s.f.afShop
 return s.f.afShop?rows.filter(x=>String(x.shop)===s.f.afShop):rows
}
const ttAfStage=(v,label,count)=>`<button data-act="pfTab" data-p="tiktok" data-k="${v}" aria-pressed="${ttS().tab===v}"><b>${count}</b>${label}</button>`
function ttAfDiscovery(rows){
 if(!rows.length)return ''
 const mode=ttS().sub||'sales',metric=c=>mode==='orders'?c.orders:mode==='unit'?c.orders?c.lastGmv*1000/c.orders:0:c.lastGmv*1000
 const ranked=rows.slice().sort((a,b)=>metric(b)-metric(a)),peak=metric(ranked[0])
 const top=ranked.slice(0,4).map((c,i)=>ttAfOpen('creator',c.id,`<em>0${i+1}</em><strong>${esc(c.name)}</strong>${ttAfBar(metric(c),peak)}<b>${mode==='orders'?pkNum(c.orders):ttAffMoney(metric(c))}</b>`)).join('')
 const groups=pkUniq(rows.map(c=>c.tier))
 const tiers=groups.map(t=>{
  const r=rows.filter(c=>c.tier===t),gmv=pkSum(r,c=>c.lastGmv*1000)
  return `<div class="afTier"><strong>${esc(t)} · ${r.length} 人</strong><b>${ttAffMoney(gmv/r.length)}</b><span>${(pkSum(r,c=>c.commission)/r.length).toFixed(1)}%</span></div>`
 }).join('')
 return `<div class="afGrid afDiscovery">${ttAfPane('近 30 天带货排行',top,ttAfTabs([['sales','带货额'],['orders','订单'],['unit','客单价']],mode))}${ttAfPane('达人分层',`<div class="afTier afMuted"><span>层级</span><span>人均带货额</span><span>平均报价</span></div>${tiers}<div class="afFoot">按当前筛选的 ${rows.length} 位达人统计，点击排行查看合作记录</div>`,pkTag('画像数据','info'))}</div>`
}
function ttAfCompare(all){
 const selected=all.filter(c=>ttS().f['compare'+c.id])
 if(!selected.length)return ''
 return `<div class="afPane afCompare">${ttAfHead('候选达人对比 · '+selected.length+' / 3','跨页保留，清空筛选可移除全部')}${pkTable(['达人','类目','带货额','订单','客单价','参考佣金','操作'],selected.map(c=>[ttDetailBtn('creator',c.id,esc(c.name)),esc(c.cat),ttAffMoney(c.lastGmv*1000),pkNum(c.orders),c.orders?ttAffMoney(c.lastGmv*1000/c.orders):'—',esc(c.commission)+'%',ttAfPick(c,selected.length)]),'')}</div>`
}
function ttAfToggle(id){
 const s=ttS(),key='compare'+id
 if(!ttFind(tiktokDb.creators,id))return
 if(s.f[key])delete s.f[key]
 else if(tiktokDb.creators.filter(c=>s.f['compare'+c.id]).length<3)s.f[key]=true
 render()
}
function ttAfPick(c,count){
 const key='compare'+c.id,on=!!ttS().f[key]
 return `<button class="afPick" data-act="pfDetail" data-p="tiktok" data-sub="afPick" data-k="${esc(c.id)}" aria-pressed="${on}" ${!on&&count>=3?'disabled title="最多对比三人，请先取消一位"':''}>${on?'取消对比':count>=3?'对比已满':'+ 对比'}</button>`
}
function ttAfOutreach(rows){
 const reply=rows.filter(x=>['已接受','已拒绝'].includes(x.status)),valid=rows.length-ttAfCount(rows,'已取消'),accepted=ttAfCount(rows,'已接受')
 const stats=[['有效邀约',valid,rows.length],['已回复',reply.length,valid],['已接受',accepted,valid]]
 const bars=stats.map(([l,n,d],i)=>`<div class="afFlow"><span>${l}</span>${ttAfBar(n,valid,['#6258dc','#3981dd','#07998c'][i])}<b>${n} 份</b><small>${i?ttAfPct(n,d):'不含取消'}</small></div>`).join('')
 const pending=rows.filter(x=>x.status==='待回复').sort((a,b)=>a.until.localeCompare(b.until))
 const queue=pending.slice(0,3).map(x=>ttAfOpen('invite',x.id,`<strong>${esc(x.creator)}</strong><span>${esc(ttShop(x.shop).short)}</span><b class="${x.until<=pkDay(3)?'afWarn':''}">${esc(x.until)} 截止</b>`)).join('')
 return `<div class="afGrid afInv">${ttAfPane('邀约转化',bars,`已回复中接受 ${ttAfPct(accepted,reply.length)}`)}${ttAfPane('优先跟进',(queue||ttAfEmpty('所有邀约均已处理'))+`<div class="afFoot">接受后待申请样品 ${rows.filter(x=>x.sample==='待申请').length} 份 · 已取消 ${ttAfCount(rows,'已取消')} 份</div>`,`待回复 ${pending.length} 份 · 按截止日期`)} </div>`
}
function ttAfSampleProduct(x){
 const pid=x.productId||tiktokDb.invites.find(i=>i.id===x.inviteId)?.productId
 return tiktokDb.products.find(p=>p.shop===x.shop&&(pid?p.id===pid:p.name===x.product))
}
function ttAfSamples(rows){
 const sent=rows.filter(x=>['已寄出','待发布','已履约','异常'].includes(x.status)),signed=sent.filter(x=>['待发布','已履约'].includes(x.status))
 const costs=sent.map(x=>ttAfSampleProduct(x)?.cost).filter(Number.isFinite)
 const source=['公开合作','定向合作'].map(k=>{
  const r=rows.filter(x=>(x.source||'定向合作')===k)
  return `<div class="afSource"><strong>${k}</strong><b>${r.length} 份</b><span>待寄 ${ttAfCount(r,'待寄出')}</span><span>待发布 ${ttAfCount(r,'待发布')}</span><span>履约 ${ttAfCount(r,'已履约')}</span></div>`
 }).join('')
 return `<div class="afGrid afSample"><section class="afPane afCost">${ttAfStat('已寄样品采购成本',ttAffMoney(pkSum(costs,x=>x)),`${sent.length} 件 · ${costs.length===sent.length?'每份按 1 件估算，不含运费':(sent.length-costs.length)+' 件缺成本未计入'}`)}${ttAfStat('签收后履约率',ttAfPct(ttAfCount(rows,'已履约'),signed.length),`签收 ${signed.length} 份 · 已履约 ${ttAfCount(rows,'已履约')} 份`)}</section>${ttAfPane('样品来源与进度',source,ttAfStage('异常','异常待跟进',ttAfCount(rows,'异常')))}</div>`
}
const ttAfLivePlan=x=>x.status==='进行中'&&x.from<=pkDay(0)&&x.to>=pkDay(0)
function ttAfQuotePlan(plans,p){
 const active=plans.filter(x=>p&&x.shop===p.shop&&ttAfLivePlan(x))
 return active.find(x=>x.type==='商品'&&x.productId===p.id)||active.find(x=>x.type==='通用')
}
function ttAfCoverage(plans){
 const goods=ttInScopeList(tiktokDb.products).filter(p=>p.status==='在售'),missing=goods.filter(p=>!ttAfQuotePlan(plans,p))
 const shops=ttScoped().map(sh=>{
  const n=goods.filter(p=>p.shop===sh.i).length,k=n-missing.filter(p=>p.shop===sh.i).length
  return `<div class="afFlow"><span>${esc(sh.short)}</span>${ttAfBar(k,n,k===n?'#07998c':'#6d60dc')}<b>${k} / ${n}</b><small>${ttAfPct(k,n)}</small></div>`
 }).join('')
 const gap=missing.slice(0,3).map(p=>ttAfOpen('afQuote',p.id,`<strong>${esc(p.name)}</strong><span>${esc(ttShop(p.shop).short)}</span><b>试算 →</b>`)).join('')
 return `<div class="afGrid afCoverage">${ttAfPane('在售商品报价覆盖',shops,`去重覆盖 ${goods.length-missing.length} / ${goods.length} 款`)}${ttAfPane('尚无有效报价',gap||ttAfEmpty('所有在售商品均有生效报价'),missing.length>3?ttDetailBtn('afGaps','1','查看全部 '+missing.length+' 款'):'共 '+missing.length+' 款')}</div>`
}
function ttAfGapDetail(page){
 const goods=ttInScopeList(tiktokDb.products).filter(p=>p.status==='在售'&&!ttAfQuotePlan(tiktokDb.plans,p))
 const pages=Math.max(1,Math.ceil(goods.length/5)),pg=Math.min(pages,Math.max(1,+page||1))
 ttAfModal('尚无有效报价的在售商品',pkTable(['商品','店铺','售价','采购','操作'],goods.slice(5*(pg-1),pg*5).map(p=>[esc(p.name),ttShopCell(p.shop),ttAffMoney(p.price),ttAffMoney(p.cost),ttDetailBtn('afQuote',p.id,'试算')]),'全部已覆盖')+
  `<div class="pager">共 ${goods.length} 款 · 第 ${pg} / ${pages} 页 ${pg>1?ttDetailBtn('afGaps',pg-1,'上一页'):''}${pg<pages?ttDetailBtn('afGaps',pg+1,'下一页'):''}</div>`,true)
}
function ttAfQuoteDetail(id){
 const p=ttFind(tiktokDb.products,id)
 if(!p||!ttIn(p.shop)||p.status!=='在售')return ttAfError('商品不在当前范围')
 ttAfModal('单件佣金试算',`<h4>${esc(p.name)} · ${esc(ttShop(p.shop).short)}</h4><p>售价 ${ttAffMoney(p.price)} · 采购 ${ttAffMoney(p.cost)}</p>`+ttInput('ttTrial','试算佣金率 (%)','',10,'number')+'<div id="ttTrialResult" class="ttAffQuote" aria-live="polite"></div>'+ttActs(ttBtn('planNew','按此报价建计划',id,'primary')),false)
 const preview=()=>{$('#ttTrialResult').textContent=ttAfPreview(p,ttNum('ttTrial'))}
 $('#ttTrial').oninput=preview;preview()
}
function ttAfPreview(p,rate){
 if(!p||!(rate>0&&rate<=50))return '请输入大于 0 且不超过 50 的佣金率'
 const fee=Math.round(p.price*rate)/100
 return '售价 '+ttAffMoney(p.price)+' · 佣金 '+ttAffMoney(fee)+' · 扣采购及佣金后 '+ttAffMoney(p.price-p.cost-fee)+'（未扣运费及平台费）'
}
function ttAfReconcile(rows){
 const mode=ttS().sub||'store',sum=r=>pkSum(r,x=>x.amount),total=sum(rows)
 const slices=['待结算','已结算','异常'].map(k=>sum(rows.filter(x=>x.status===k)))
 const a=ttAfWidth(slices[0],total),b=ttAfWidth(slices[0]+slices[1],total)
 const donut=`<div class="afRing" style="background:${total?'conic-gradient(#6658dc '+a+'%,#099c90 '+a+'% '+b+'%,#ee8946 '+b+'%)':'#e7eaf1'}"><div>佣金合计<b>${ttAffMoney(total)}</b></div></div>`
 const group=x=>mode==='store'?ttShop(x.shop).short:ttAffOrder(x)?.channel||'未匹配'
 const detail=pkUniq(rows.map(group)).map(k=>{
  const r=rows.filter(x=>group(x)===k),gmv=pkSum(r,x=>x.gmv)
  return `<div class="afBreak"><strong>${esc(k)}</strong><span>${ttAffMoney(gmv)}</span><b>${ttAffMoney(sum(r))}</b><span>${ttAfPct(sum(r),gmv)}</span></div>`
 }).join('')
 const variance=pkSum(rows,x=>{const o=ttAffOrder(x);return o?Math.abs(Math.round(x.amount*100)-Math.round(o.amount*x.rate))/100:0})
 const legend=['待结算','已结算','异常'].map((k,i)=>ttAfStage(k,k,ttAffMoney(slices[i]))).join('')
 return `<div class="afGrid afFinance"><section class="afPane afTotal">${donut}<div class="afLegend">${legend}<small>绝对差额合计 ${ttAffMoney(variance)}</small></div></section>${ttAfPane('佣金构成',`<div class="afBreak afMuted"><span>${mode==='store'?'店铺':'渠道'}</span><span>带货额</span><span>记录佣金</span><span>佣金占比</span></div>${detail||ttAfEmpty('此范围暂无记录')}`,ttAfTabs([['store','按店铺'],['channel','按渠道']],mode))}</div>`
}

function ttAfSubject(x){
 return `<div class="afBio"><b>${esc(x.creator)} · ${esc(ttShop(x.shop).short)}</b>${esc(x.product||x.id)}</div>`
}
function ttAfFacts(rows){
 return '<dl class="afFacts">'+rows.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join('')+'</dl>'
}
function ttAfError(msg,id){
 if(dialog.open&&dialog.classList.contains('afDialog')){
  const field=id&&document.getElementById(id)
  const hint=dialog.querySelector('.afError')
  if(hint)hint.textContent=msg
  if(field){field.setAttribute('aria-invalid','true');field.focus()}
 }
 notify(msg)
}
function ttAfModal(name,body,wide=false){
 modal(name,body,wide,'afDialog')
 const actions=dialog.querySelector('.actions')
 if(actions&&!actions.childElementCount)actions.remove()
 const hint=document.createElement('div')
 hint.className='afError';hint.setAttribute('role','alert')
 dialog.insertBefore(hint,dialog.querySelector('.actions'))
 dialog.querySelectorAll('input,select').forEach(el=>el.addEventListener('input',()=>{
  hint.textContent=''
  dialog.querySelectorAll('[aria-invalid]').forEach(f=>f.removeAttribute('aria-invalid'))
 }))
}
// —— 达人广场 ——
function ttCreators(sc){
 const s=ttS(),all=ttAffCreators(),st=s.tab||''
 let list=all.filter(c=>!st||c.status===st)
 if(s.f.cat)list=list.filter(c=>c.cat===s.f.cat)
 const q=(s.q||'').trim().toLowerCase();if(q)list=list.filter(c=>(c.name+c.handle+c.cat).toLowerCase().includes(q))
 if(s.f.tier)list=list.filter(c=>c.tier===s.f.tier)
 if(s.f.rank)list.sort((a,b)=>s.f.rank==='rate'?a.commission-b.commission:s.f.rank==='orders'?b.orders-a.orders:b.lastGmv-a.lastGmv)
 const picks=all.filter(c=>s.f["compare"+c.id]).length,pg=ttAffList(list),cats=pkUniq(all.map(c=>c.cat))
 return title('达人广场','平台达人池 · 近 30 天带货为达人画像数据，合作记录按当前店铺范围展示')+
  ttCountTabs(all,[['','全部达人'],['可邀约','可邀约'],['已邀约','已邀约'],['合作中','合作中']],st)+
  ttTools(pkSearch(TT,'搜索达人 / 账号 / 类目')+pkSel(TT,'cat',[['','全部类目'],...cats.map(c=>[esc(c),esc(c)])],s.f.cat)+
   pkSel(TT,'tier',[['','全部层级'],...pkUniq(all.map(c=>c.tier)).map(t=>[esc(t),esc(t)])],s.f.tier)+
   pkSel(TT,'rank',[['','默认排序'],['gmv','带货额从高到低'],['orders','订单从多到少'],['rate','佣金率从低到高']],s.f.rank)+ttAffClear())+
  ttAfDiscovery(list)+ttAfCompare(all)+
  (list.length?'<div class="ttTalentGrid">'+pg.rows.map(c=>`<article class="card ttTalent">
   <header><i>${esc(c.name.slice(0,1))}</i><div><b>${esc(c.name)}</b><small class="pkSub">${esc(c.handle)}</small></div>${pkBadge(c.status)}</header>
   <p>${esc(c.cat)} · ${esc(c.tier)} · ${esc(c.fans)} 粉丝</p>
   <section><div>近 30 天带货<b>${ttAffMoney(c.lastGmv*1000)}</b></div><div>订单<b>${pkNum(c.orders)}</b></div><div>参考佣金<b>${esc(c.commission)}%</b></div></section>
   <footer>${ttAfPick(c,picks)}${ttDetailBtn('creator',c.id,'详情')}${ttAffShops(c).length?ttBtn('creatorInvite',c.status==='可邀约'?'邀约':'邀约其他店',c.id,'primary'):''}</footer></article>`).join('')+'</div>'+ttAffPager(pg):empty('没有匹配的达人，请调整搜索或筛选条件'))
}
// —— 合作邀约 ——

function ttInvites(sc){
 const s=ttS(),all=ttInScopeList(tiktokDb.invites),st=s.tab||''
 let list=ttAfShopRows(all).filter(x=>!st||x.status===st)
 const q=(s.q||'').trim().toLowerCase();if(q)list=list.filter(x=>(x.creator+x.product+x.id).toLowerCase().includes(q))
 const pg=ttAffList(list)
 return title('合作邀约','定向合作 · 在详情中取消待回复邀约，接受后可模拟达人申请样品')+
  ttAfOutreach(all)+
  ttTabs([['','全部'],['待回复','待回复'],['已接受','已接受'],['已拒绝','已拒绝'],['已取消','已取消']].map(([v,l])=>[v,l,v?all.filter(x=>x.status===v).length:all.length]),st)+
  ttTools(ttAfShopFilter()+pkSearch(TT,'搜索达人 / 商品 / 邀约 ID')+ttAffClear()+link('tiktok/达人联盟/达人广场','选择达人','text'))+
  pkCard('',pkTable(['达人 / 邀约号','商品','店铺','佣金率','寄样','截止日','状态','操作'],pg.rows.map(x=>[ttAffPair(x.creator,x.id),esc(x.product),ttShopCell(x.shop),x.rate+'%',pkBadge(x.sample),x.status==='待回复'&&x.until<=pkDay(3)?pkTag(esc(x.until),'warn'):esc(x.until||'—'),pkBadge(x.status),ttActCol(ttDetailBtn('invite',x.id,'详情'),x.status==='待回复'?ttBtn('inviteReply','模拟回复',x.id):x.sample==='待申请'?ttBtn('inviteApply','模拟申请',x.id):'')]),'暂无邀约')+ttAffPager(pg))
}
// —— 样品管理 ——
function ttSamples(sc){
 const s=ttS(),all=ttInScopeList(tiktokDb.samples),st=s.tab||''
 let list=ttAfShopRows(all).filter(x=>!st||x.status===st)
 if(s.f.source)list=list.filter(x=>(x.source||'定向合作')===s.f.source)
 const q=(s.q||'').trim().toLowerCase();if(q)list=list.filter(x=>(x.creator+x.product+x.tracking+x.id+(x.contentId||"")).toLowerCase().includes(q))
 const pg=ttAffList(list)
 const stages=['待审核','待寄出','已寄出','待发布','已履约','异常','已拒绝']
 return title('样品管理','公开合作申请由商家审核 · 定向申请模拟已获准 · 签收后跟进内容交付')+
  ttAfSamples(all)+
  '<div class="ttAffStages">'+ttCountTabs(all,[['','全部'],...stages.map(k=>[k,k])],st)+'</div>'+
  ttTools(ttAfShopFilter()+pkSel(TT,'source',[['','全部来源'],['公开合作','公开合作'],['定向合作','定向合作']],s.f.source)+pkSearch(TT,'达人 / 商品 / 运单 / 内容编号')+ttAffClear())+
  pkCard('',pkTable(['达人 / 样品号','商品 / 来源','店铺','物流信息','状态','操作'],pg.rows.map(x=>[ttAffPair(x.creator,x.id),ttAffPair(x.product,x.source||'定向合作'),ttShopCell(x.shop),ttAffPair(x.carrier||'—',x.tracking||''),pkBadge(x.status),ttActCol(ttDetailBtn('sample',x.id,'详情'),ttSampleAction(x))]),'此阶段暂无样品，请切换阶段或清空筛选')+ttAffPager(pg))
}
function ttSampleAction(x){
 const op={'待审核':['sampleReview','审核申请'],'待寄出':['sampleShip','登记运单'],'已寄出':['sampleSign','确认签收'],'异常':['sampleFix','跟进异常'],'待发布':['sampleContent','登记内容']}[x.status]
 return op?ttBtn(op[0],op[1],x.id):''
}
function ttSampleWork(id,status){
 const x=ttFind(tiktokDb.samples,id)
 if(x&&ttIn(x.shop)&&x.status===status)return x
 notify('样品状态或授权范围已变化')
}
function ttSampleDone(x,status){
 ttSampleStatus(x,status);ttSave();dialog.close();render();notify(x.id+' · '+status)
}
// —— 佣金计划 ——
function ttPlanDate(v){
 const d=new Date('2026-'+v+'T00:00:00Z')
 return Number.isFinite(+d)&&d.toISOString().slice(5,10)===v
}
function ttPlanConflict(shop,pid,from,to,id){
 return tiktokDb.plans.some(x=>x.id!==id&&x.shop===shop&&x.status==='进行中'&&(pid?x.productId===pid:x.type==='通用')&&x.from<=to&&x.to>=from)
}
function ttPlanGoods(x){
 return tiktokDb.products.filter(p=>p.shop===x.shop&&p.status==='在售'&&(x.type==='通用'||p.id===x.productId))
}
function ttPlans(sc){
 const s=ttS(),all=ttInScopeList(tiktokDb.plans),tab=['通用','商品'].includes(s.tab)?s.tab:'通用',st=s.f.st||''
 const base=all.filter(x=>(x.type||'通用')===tab),q=(s.q||'').trim().toLowerCase(),list=ttAfShopRows(base).filter(x=>(!st||x.status===st)&&[x.id,x.name,ttShop(x.shop).name,x.goods].join(' ').toLowerCase().includes(q)),pg=ttAffList(list)
 return title('佣金计划','本地报价方案 · 商品计划优先于全店通用计划，仅作邀约报价参考')+
  ttAfCoverage(all)+
  ttTabs([['通用','通用计划',all.filter(x=>(x.type||'通用')==='通用').length],['商品','商品计划',all.filter(x=>x.type==='商品').length]],tab)+
  ttTools(ttAfShopFilter()+pkChips(TT,'st',[['','全部'],['进行中','进行中'],['已结束','已结束']],st)+pkSearch(TT,'搜索计划 / 店铺 / 商品')+ttAffClear()+ttBtn('planNew','新建佣金计划','','primary'))+
  pkCard('',pkTable(['计划 / 编号','店铺','佣金率','商品范围','周期','在售商品','状态','操作'],pg.rows.map(x=>[ttAffPair(x.name,x.id),ttShopCell(x.shop),x.rate+'%',ttAffPair(x.goods||'—',x.scope),esc(x.from)+' ~ '+esc(x.to),x.type==='商品'&&!x.productId?'未绑定':pkNum(ttPlanGoods(x).length),pkBadge(x.status),ttActCol(ttDetailBtn('plan',x.id,'详情'),x.status==='进行中'?ttBtn('planEdit','编辑',x.id):'',x.status==='进行中'?ttBtn('planEnd','结束计划',x.id):'')]),'该分类下暂无计划')+ttAffPager(pg))
}
function ttPlanDetail(x){
 const inv=ttInScopeList(tiktokDb.invites).filter(i=>i.shop===x.shop).slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5)
 ttAfModal('佣金计划详情 · '+esc(x.id),ttAfFacts([
  ['计划',esc(x.name)],['店铺',ttShopCell(x.shop)],['类型',esc(x.type)],['佣金率',x.rate+'%'],['商品范围',esc(x.scope)+' · '+esc(x.goods||'—')],['周期',esc(x.from)+' ~ '+esc(x.to)],['在售商品',x.type==='商品'&&!x.productId?'未绑定':pkNum(ttPlanGoods(x).length)],['状态',pkBadge(x.status)]
 ])+`<h4>同店近期邀约（最多 5 条）</h4><p class="hintTxt">仅供比较报价，邀约未绑定计划。</p>`+pkTable(['达人','商品','邀约佣金','日期','状态'],inv.map(i=>[esc(i.creator),esc(i.product),i.rate+'%',esc(i.date),pkBadge(i.status)]),'暂无邀约'),true)
}
// —— 达人结算 ——
const ttAffOrder=x=>tiktokDb.orders.find(o=>o.shop===x.shop&&o.id===x.orderId&&o.status==='已完成')
function ttCreatorSettles(sc){
 const s=ttS(),all=ttInScopeList(tiktokDb.cSettles),st=s.tab||''
 let list=ttAfShopRows(all).filter(x=>!st||x.status===st)
 if(s.f.check)list=list.filter(x=>s.f.check==='done'?x.checked:!x.checked&&x.status!=='已结算')
 const q=(s.q||'').trim().toLowerCase();if(q)list=list.filter(x=>(x.creator+x.id+x.orderId).toLowerCase().includes(q))
 const pg=ttAffList(list)
 return title('达人结算','本地佣金核对 · 按同店演示订单金额 × 佣金率复算，平台最终结算以账单为准')+
  ttAfReconcile(all)+
  ttTabs([['','全部'],['待结算','待结算'],['已结算','已结算'],['异常','异常']].map(([v,l])=>[v,l,v?all.filter(x=>x.status===v).length:all.length]),st)+
  ttTools(ttAfShopFilter()+pkSel(TT,'check',[['','全部核对状态'],['open','待人工核对'],['done','已人工核对']],s.f.check)+pkSearch(TT,'达人 / 结算号 / 订单号')+ttAffClear())+
  pkCard('',pkTable(['达人 / 结算号','店铺','带货 GMV','佣金率','佣金金额','关联订单','订单日期','状态','操作'],pg.rows.map(x=>[ttAffPair(x.creator,x.id),ttShopCell(x.shop),ttAffMoney(x.gmv),x.rate+'%',ttAffMoney(x.amount),esc(x.orderId||'—'),esc(x.date),pkBadge(x.status),ttActCol(ttDetailBtn('cs',x.id,'明细'),x.checked?pkTag('已核对','ok'):x.status==='待结算'?ttBtn('csConfirm','确认核对',x.id):x.status==='异常'?ttBtn('csRecheck','重新核对',x.id):'')]),'暂无结算记录')+ttAffPager(pg))
}
function ttResolveInvite(status){
 const x=ttFind(tiktokDb.invites,ttS().editKey)
 if(!x||!ttIn(x.shop)||x.status!=='待回复')return ttAfError('邀约已处理或超出当前范围')
 const c=ttFind(tiktokDb.creators,x.creatorId)
 if(!c)return ttAfError('达人不存在')
 x.status=status
 if(x.sample==='待接受'){
  x.sample=status==='已接受'?'待申请':'—'
 }
 ttRefreshCreator(tiktokDb,c)
 ttSave();dialog.close();notify('邀约 '+x.id+' '+status);render()
}
function ttSampleStatus(x,status){
 x.status=status
 const inv=x.inviteId&&ttFind(tiktokDb.invites,x.inviteId)
 if(inv&&inv.shop===x.shop)inv.sample=status
}
// —— 写操作 ——
Object.assign(TTD,{
 creatorInvite(d){
  const c=ttFind(tiktokDb.creators,d.key);if(!c)return ttAfError('达人不存在')
  if(!ttScoped().length)return ttAfError('当前范围没有已授权店铺')
  const shops=ttAffShops(c)
  if(!shops.length)return ttAfError('没有可用店铺，请检查在售商品或已有合作')
  ttAfModal('发起邀约 · '+esc(c.name),`<div class="afBio"><b>${esc(c.cat)} · ${esc(c.tier)}</b>粉丝 ${esc(c.fans)} · 近 30 天 ${pkNum(c.orders)} 单 · 参考佣金 ${c.commission}%</div><div class="pkRow">${ttSelF('ttIShop','店铺',shops.map(sh=>[sh.i,sh.name]))}${ttSelF('ttIProd','邀约商品',[])}</div>
   <div class="pkRow">${ttInput('ttIRate','佣金率 (%)','',c.commission,'number')}${ttSelF('ttISample','是否寄样',[['是','寄样'],['否','不寄样']])}</div>
   <div class="pkRow">${ttInput('ttIUntil','合作截止日（2026 年）','MM-DD',pkDay(7))}${ttInput('ttIMessage','给达人的留言','合作内容、卖点和交付预期')}</div>
   <p class="ttAffQuote" id="ttOffer"  aria-live="polite"></p><p>仅模拟定向邀约。接受后仍需达人申请样品。</p>`+ttActs(ttBtn('creatorInviteDo','提交邀约','','primary')),true)
  const product=$('#ttIProd'),preview=()=>{
   const p=ttFind(tiktokDb.products,product.value),rate=ttNum('ttIRate')
   const plan=ttAfQuotePlan(tiktokDb.plans,p)
   $('#ttOffer').textContent=ttAfPreview(p,rate)
   if(plan)$('#ttOffer').textContent+=' · '+plan.name+' 参考 '+plan.rate+'%'
  }
  const refresh=()=>{
   product.replaceChildren(...tiktokDb.products.filter(p=>p.shop===+ttVal('ttIShop')&&p.status==='在售').map(p=>new Option(p.name+' · '+p.id,p.id)))
   preview()
  }
  $('#ttIShop').onchange=refresh
  product.onchange=preview
  $('#ttIRate').oninput=preview
  refresh()
  ttS().editKey=c.id
 },
 creatorInviteDo(){
  const c=ttFind(tiktokDb.creators,ttS().editKey);if(!c)return
  const shop=+ttVal('ttIShop'),pid=ttVal('ttIProd'),rate=ttNum('ttIRate'),sample=ttVal('ttISample')
  if(!ttIn(shop))return ttAfError('请选择授权范围内的店铺')
  if(!(rate>0&&rate<=50))return ttAfError('演示佣金率须大于 0 且不超过 50%',dialog.querySelector('input[type=number]')?.id)
  const p=ttFind(tiktokDb.products,pid);if(!p||p.shop!==shop||p.status!=='在售')return ttAfError('请选择本店在售商品')
  const until=ttVal('ttIUntil'),note=ttVal('ttIMessage')
  if(!ttPlanDate(until)||until<=pkDay(0)){$('#ttIUntil').focus();return ttAfError('截止日须晚于演示当日，请填写 MM-DD','ttIUntil')}
  if(!ttCanInvite(c,shop))return ttAfError('该店铺已有待回复或已接受的合作')
  tiktokDb.invites.unshift({until,note,id:'TTI-'+(++tiktokDb.seq.invite),creatorId:c.id,creator:c.name,product:p.name,productId:p.id,shop,rate,status:'待回复',sample:sample==='是'?'待接受':'—',date:pkDay(0)})
  ttRefreshCreator(tiktokDb,c);ttSave();dialog.close();notify('已向 '+c.name+' 发起邀约，等待回复');render()
 },
 inviteApply(d){
  const x=ttFind(tiktokDb.invites,d.key)
  if(!x||!ttIn(x.shop)||x.status!=='已接受'||x.sample!=='待申请'||tiktokDb.samples.some(y=>y.inviteId===x.id))return ttAfError('当前邀约无法申请样品')
  x.sample='待寄出'
  tiktokDb.samples.unshift({id:'TTS-'+(++tiktokDb.seq.sample),source:'定向合作',inviteId:x.id,creator:x.creator,product:x.product,productId:x.productId,shop:x.shop,status:x.sample,created:pkDay(0),date:'—',carrier:'',tracking:'',note:'演示假设：定向申请已获准'})
  ttSave();dialog.close();render();notify('已模拟申请获准，请在样品管理中登记运单')
 },
 inviteReply(d){
  const x=ttFind(tiktokDb.invites,d.key)
  if(!x||!ttIn(x.shop)||x.status!=='待回复')return ttAfError('请选择范围内待回复的邀约')
  ttS().editKey=x.id
  ttAfModal('模拟达人回复',ttAfSubject(x)+`<p>佣金 ${x.rate}% · 截止 ${esc(x.until)} · ${x.sample==='—'?'不寄样':'接受后可申请样品'}</p>`+ttActs(ttBtn('inviteReject','模拟拒绝')+ttBtn('inviteAccept','模拟接受','','primary')))
 },
 inviteReject(){ttResolveInvite('已拒绝')},
 inviteAccept(){ttResolveInvite('已接受')},
 inviteCancel(d){
  const x=ttFind(tiktokDb.invites,d.key);if(!x||!ttIn(x.shop))return ttAfError('邀约不存在或不在授权范围')
  if(x.status!=='待回复')return ttAfError('只有待回复的邀约可以取消')
  ttAfModal('取消邀约 · '+esc(x.id),ttAfSubject(x)+`<p>取消后达人 ${esc(x.creator)} 的邀约将标记为「已取消」，仅修改本地记录。</p>`+ttActs(ttBtn('inviteCancelDo','确认取消','','primary')),false)
  ttS().editKey=x.id
 },
 inviteCancelDo(){ttResolveInvite('已取消')},
 sampleReview(d){
  const x=ttSampleWork(d.key,'待审核');if(!x||x.source!=='公开合作')return
  ttS().editKey=x.id
  const p=ttFind(tiktokDb.products,x.productId)
  ttAfModal('审核公开合作样品',ttAfSubject(x)+`<p class="ttAffQuote">样品采购成本 ${p&&p.shop===x.shop?ttAffMoney(p.cost):'—'} · 通过后进入待寄出，拒绝后关闭申请。</p>`+
   ttSelF('ttDecision','审核结果',['通过','拒绝'])+ttSelF('ttReason','拒绝原因（拒绝时必选）',[['','请选择'],['NOT_MATCH','达人与合作要求不匹配'],['OFFLINE','商品已下架']])+ttActs(ttBtn('sampleReviewDo','确认审核','','primary')))
  const reason=$('#ttReason'),sync=()=>{reason.closest('label').hidden=ttVal('ttDecision')!=='拒绝';reason.disabled=reason.closest('label').hidden}
  $('#ttDecision').onchange=sync;sync()
 },
 sampleReviewDo(){
  const x=ttSampleWork(ttS().editKey,'待审核');if(!x||x.source!=='公开合作')return
  const reason=$('#ttReason'),reject=ttVal('ttDecision')==='拒绝'
  if(reject&&!reason.value){reason.focus();return ttAfError('请选择拒绝原因','ttReason')}
  if(!reject&&!tiktokDb.products.some(p=>p.id===x.productId&&p.shop===x.shop&&p.status==='在售'&&p.stock>0))return ttAfError('商品不可售或无库存，请先检查商品')
  x.reviewNote=reject?reason.selectedOptions[0].textContent:'已通过审核';x.note=x.reviewNote;x.reviewed=pkDay(0)
  ttSampleDone(x,reject?'已拒绝':'待寄出')
 },
 sampleContent(d){
  const x=ttSampleWork(d.key,'待发布');if(!x)return
  ttS().editKey=x.id
  ttAfModal('登记达人内容',ttAfSubject(x)+`<div class="pkRow">${ttSelF('ttMedium','内容类型',['短视频','直播'])}${ttInput('ttProof','内容编号','请输入已核验的内容编号')}</div><p>人工核对后登记，仅用于本地履约跟进。</p>`+ttActs(ttBtn('sampleContentDo','确认登记','','primary')))
 },
 sampleContentDo(){
  const x=ttSampleWork(ttS().editKey,'待发布');if(!x)return
  const id=ttVal('ttProof')
  if(!id)return ttAfError('请填写内容编号','ttProof')
  x.contentId=id;x.medium=ttVal('ttMedium');x.posted=pkDay(0);ttSampleDone(x,'已履约')
 },
 sampleShip(d){
  const x=ttFind(tiktokDb.samples,d.key);if(!x||!ttIn(x.shop))return ttAfError('样品不存在或不在授权范围')
  if(x.status!=='待寄出')return ttAfError('只有待寄出的样品可以登记运单')
  ttAfModal('登记运单 · '+esc(x.id),ttAfSubject(x)+`<div class="pkRow">${ttSelF('ttSCarrier','承运商',ttCarriers.map(c=>[c[0],c[0]+' · '+c[1]]))}${ttInput('ttSTrack','运单号','例如：SF7123456')}</div>`+ttActs(ttBtn('sampleShipDo','确认寄出','','primary')),true)
  ttS().editKey=x.id
 },
 sampleShipDo(){
  const x=ttFind(tiktokDb.samples,ttS().editKey);if(!x||!ttIn(x.shop))return ttAfError('样品不存在或不在授权范围')
  if(x.status!=='待寄出')return ttAfError('只有待寄出的样品可以登记运单')
  const carrier=ttVal('ttSCarrier'),tracking=ttVal('ttSTrack')
  if(!carrier)return ttAfError('请选择承运商');if(tracking.length<6)return ttAfError('运单号至少 6 位','ttSTrack')
  if(tiktokDb.samples.some(y=>y.shop===x.shop&&y.tracking===tracking&&y.carrier===carrier))return ttAfError('该店铺已有相同承运商和运单号','ttSTrack')
  x.carrier=carrier;x.tracking=tracking;ttSampleStatus(x,'已寄出');x.date=pkDay(0);ttSave();dialog.close();notify('已登记运单 '+tracking+'，样品标记为已寄出');render()
 },
 sampleSign(d){
  const x=ttFind(tiktokDb.samples,d.key);if(!x||!ttIn(x.shop))return ttAfError('样品不存在或不在授权范围')
  if(x.status!=='已寄出')return ttAfError('只有已寄出的样品可以确认签收')
  ttS().editKey=x.id
  ttAfModal('确认样品签收',ttAfSubject(x)+'<p>请核实运单 '+esc(x.tracking)+' 已签收。确认后将进入待发布。</p>'+ttActs(ttBtn('sampleSignDo','确认签收','','primary')))
 },
 sampleSignDo(){
  const x=ttSampleWork(ttS().editKey,'已寄出');if(!x)return
  x.signed=pkDay(0);ttSampleStatus(x,'待发布');ttSave();dialog.close();notify('已确认签收 '+x.id);render()
 },
 sampleFix(d){
  const x=ttFind(tiktokDb.samples,d.key);if(!x||!ttIn(x.shop))return ttAfError('样品不存在或不在授权范围')
  if(x.status!=='异常')return ttAfError('只有异常样品需要跟进')
  ttAfModal('异常跟进 · '+esc(x.id),ttAfSubject(x)+`<p>${esc(x.note||'承运商显示异常')}</p><p class="hintTxt">确认已签收后转入「待发布」；仍异常请关闭窗口保留原状态。</p>`+ttActs(ttBtn('sampleFixDo','确认已签收','','primary')),false)
  ttS().editKey=x.id
 },
 sampleFixDo(){
  const x=ttFind(tiktokDb.samples,ttS().editKey);if(!x||!ttIn(x.shop))return ttAfError('样品不存在或不在授权范围')
  if(x.status!=='异常')return ttAfError('只有异常样品可以跟进')
  x.signed=pkDay(0);ttSampleStatus(x,'待发布');x.note='已人工核实签收';ttSave();dialog.close();notify('样品 '+x.id+' 已恢复正常');render()
 },
 planNew(d={}){
  const trial=d.key&&ttFind(tiktokDb.products,d.key),rate=trial?ttNum('ttTrial'):''
  if(trial&&(!ttIn(trial.shop)||trial.status!=='在售'||!(rate>0&&rate<=50)))return ttAfError('请检查商品与佣金率')
  if(!ttScoped().length)return ttAfError('当前范围没有已授权店铺')
  const tab=trial?'商品':['通用','商品'].includes(ttS().tab)?ttS().tab:'通用'
  ttAfModal('新建佣金计划',`<div class="afBio">即时生效 · 日期包含 12-16 · 同店同范围不可重叠</div><div class="pkRow">${ttShopSel('ttPLShop',trial?trial.shop:tab==='通用'?ttScoped().find(sh=>!ttPlanConflict(sh.i,'',pkDay(0),pkDay(14)))?.i:undefined)}${ttInput('ttPLName','计划名称','例如：圣诞礼遇带货计划',trial?trial.name+' · 商品报价':'')}</div>
   <div class="pkRow">${ttSelF('ttPLType','计划类型',['通用','商品'],tab)}${ttInput('ttPLRate','佣金率 (%)','10',rate,'number')}</div>
   <div class="pkRow">${ttSelF('ttPLGoods','适用商品',[])}</div>
   <div class="pkRow">${ttInput('ttPLFrom','开始日期 (MM-DD)','',pkDay(0))}${ttInput('ttPLTo','结束日期 (MM-DD)','',pkDay(14))}</div>`+ttActs(ttBtn('planNewDo','创建计划','','primary')),true)
  const update=()=>{
   const select=$('#ttPLGoods')
   select.disabled=ttVal('ttPLType')==='通用'
   select.replaceChildren(...(select.disabled?[new Option('全店商品','')]:tiktokDb.products.filter(p=>p.shop===+ttVal('ttPLShop')&&p.status==='在售').map(p=>new Option(p.name+' · '+p.sku,p.id))))
  }
  $('#ttPLShop').onchange=update;$('#ttPLType').onchange=update;update()
  if(trial)$('#ttPLGoods').value=trial.id
  const summary=document.createElement('div')
  summary.className='ttAffQuote';summary.setAttribute('aria-live','polite')
  dialog.querySelector('.actions').before(summary)
  const estimate=()=>{
   const shop=+ttVal('ttPLShop'),goods=tiktokDb.products.filter(p=>p.shop===shop&&p.status==='在售')
   const product=goods.find(p=>p.id===ttVal('ttPLGoods'))
   summary.textContent=ttVal('ttPLType')==='通用'?'本店在售 '+goods.length+' 款，已设商品报价的款式优先使用商品报价。':product?ttAfPreview(product,ttNum('ttPLRate')):'本店暂无在售商品'
  }
  dialog.querySelectorAll('select').forEach(el=>el.addEventListener('change',estimate))
  $('#ttPLRate').oninput=estimate;estimate()
 },
 planNewDo(){
  const shop=+ttVal('ttPLShop'),name=ttVal('ttPLName'),type=ttVal('ttPLType')||'通用',rate=ttNum('ttPLRate'),productId=ttVal('ttPLGoods'),from=ttVal('ttPLFrom'),to=ttVal('ttPLTo')
  if(!ttIn(shop))return ttAfError('请选择授权范围内的店铺')
  if(!name)return ttAfError('请填写计划名称','ttPLName')
  if(!(rate>0&&rate<=50))return ttAfError('演示佣金率须大于 0 且不超过 50%',dialog.querySelector('input[type=number]')?.id)
  if(!/^\d{2}-\d{2}$/.test(from)||!/^\d{2}-\d{2}$/.test(to))return ttAfError('起止日期格式应为 MM-DD','ttPLFrom')
  if(!ttPlanDate(from)||!ttPlanDate(to))return ttAfError('请填写有效日期','ttPLFrom')
  if(to<from)return ttAfError('结束日期不能早于开始日期','ttPLTo')
  const product=tiktokDb.products.find(p=>p.shop===shop&&p.id===productId&&p.status==='在售')
  if(type==='商品'&&!product)return ttAfError('请选择本店在售商品')
  if(from>pkDay(0)||to<pkDay(0))return ttAfError('演示计划即时生效，日期须包含今天')
  if(ttPlanConflict(shop,productId,from,to))return ttAfError('同店同范围已有生效计划，请编辑原计划','ttPLType')
  tiktokDb.plans.unshift({id:'TTCP-'+(++tiktokDb.seq.plan),shop,name,type,rate,productId,scope:type==='通用'?'全部商品':'指定商品',goods:product?product.name:'全店',from,to,status:'进行中',creators:0})
  Object.assign(ttS(),{tab:type,f:{},q:'',pg:1});ttSave();dialog.close();notify('已创建佣金计划：'+name);render()
 },
 planEdit(d){
  const x=ttFind(tiktokDb.plans,d.key);if(!x||!ttIn(x.shop))return ttAfError('计划不存在或不在授权范围')
  if(x.status!=='进行中')return ttAfError('已结束的计划不可编辑')
  ttAfModal('编辑佣金计划 · '+esc(x.id),`<div class="afBio"><b>${esc(ttShop(x.shop).short)} · ${esc(x.goods)}</b>当前报价 ${x.rate}% · 生效日 ${esc(x.from)}</div><div class="pkRow">${ttInput('ttPE1','计划名称','',x.name)}${ttInput('ttPE2','佣金率 (%)','',x.rate,'number')}</div><div class="pkRow">${ttInput('ttPE4','结束日期 (MM-DD)','',x.to)}</div>`+ttActs(ttBtn('planEditDo','保存','','primary')),true)
  ttS().editKey=x.id
 },
 planEditDo(){
  const x=ttFind(tiktokDb.plans,ttS().editKey);if(!x||!ttIn(x.shop))return ttAfError('计划不存在或不在授权范围')
  if(x.status!=='进行中')return ttAfError('已结束的计划不可编辑')
  const name=ttVal('ttPE1'),rate=ttNum('ttPE2'),to=ttVal('ttPE4')
  if(!name)return ttAfError('计划名称不能为空','ttPE1');if(!(rate>0&&rate<=50))return ttAfError('演示佣金率须大于 0 且不超过 50%',dialog.querySelector('input[type=number]')?.id);if(!/^\d{2}-\d{2}$/.test(to))return ttAfError('结束日期格式应为 MM-DD','ttPE4')
  if(!ttPlanDate(to)||to<x.from)return ttAfError('请填写有效且不早于开始日的结束日期','ttPE4')
  if(to<pkDay(0)||ttPlanConflict(x.shop,x.productId,x.from,to,x.id))return ttAfError('结束日已过或与已有计划冲突','ttPE4')
  x.name=name;x.rate=rate;x.to=to;ttSave();dialog.close();notify('已保存佣金计划 '+x.id);render()
 },
 planEnd(d){
  const x=ttFind(tiktokDb.plans,d.key);if(!x||!ttIn(x.shop))return ttAfError('计划不存在或不在授权范围')
  if(x.status!=='进行中')return ttAfError('只有进行中的计划可以结束')
  ttAfModal('结束计划 · '+esc(x.id),`<p class="ttAffQuote">${esc(x.name)} · ${esc(ttShop(x.shop).short)} · ${x.rate}%</p><p>结束后不再作为新邀约报价参考，已有邀约与结算不变。</p>`+ttActs(ttBtn('planEndDo','确认结束','','primary')),false)
  ttS().editKey=x.id
 },
 planEndDo(){
  const x=ttFind(tiktokDb.plans,ttS().editKey);if(!x||!ttIn(x.shop))return ttAfError('计划不存在或不在授权范围')
  if(x.status!=='进行中')return ttAfError('只有进行中的计划可以结束')
  x.status='已结束';ttSave();dialog.close();notify('已结束佣金计划 '+x.id);render()
 },
 csConfirm(d){
  const x=ttFind(tiktokDb.cSettles,d.key);if(!x||!ttIn(x.shop))return ttAfError('结算记录不存在或不在授权范围')
  if(x.checked||x.status!=='待结算')return ttAfError('只有待结算记录可以确认核对')
  ttAfModal('核对达人佣金',ttAfSubject(x)+`<p class="ttAffQuote">${esc(x.orderId)} · ${ttAffMoney(x.gmv)} × ${esc(x.rate)}% = ${ttAffMoney(x.amount)}</p><p>仅记录已核对，不修改平台结算状态，不触发付款。</p>`+ttActs(ttBtn('csConfirmDo','确认核对','','primary')))
  ttS().editKey=x.id
 },
 csConfirmDo(){
  const x=ttFind(tiktokDb.cSettles,ttS().editKey)
  if(!x||x.checked||!ttIn(x.shop)||x.status!=='待结算')return ttAfError('请选择范围内待结算记录')
  const order=ttAffOrder(x)
  if(!order||order.amount!==x.gmv)return ttAfError('订单状态或金额不匹配，请核对账单')
  const amt=Math.round(order.amount*x.rate)/100
  if(Math.round(amt*100)!==Math.round(x.amount*100))return ttAfError('佣金金额与带货 GMV × 佣金率不一致，请先核对')
  x.checked=pkDay(0);x.checkedBy=state.user;ttSave();dialog.close();notify('已确认核对 '+x.id+'：'+ttAffMoney(x.amount));render()
 },
 csRecheck(d){
  const x=ttFind(tiktokDb.cSettles,d.key);if(!x||!ttIn(x.shop))return ttAfError('结算记录不存在或不在授权范围')
  if(x.status!=='异常')return ttAfError('只有异常记录可以重新核对')
  const order=ttAffOrder(x)
  if(!order)return ttAfError('找不到同店已完成订单，无法复算')
  ttAfModal('重新核对 · '+esc(x.id),ttAfSubject(x)+`<p class="ttAffQuote">原佣金 ${ttAffMoney(x.amount)} → 按订单复算 ${ttAffMoney(Math.round(order.amount*x.rate)/100)}</p>`+`<p>${esc(x.note||'结算异常')}</p><p class="hintTxt">提交后按同店订单金额重新计算佣金金额，回到待结算队列。</p>`+ttActs(ttBtn('csRecheckDo','重新核对','','primary')),false)
  ttS().editKey=x.id
 },
 csRecheckDo(){
  const x=ttFind(tiktokDb.cSettles,ttS().editKey);if(!x||!ttIn(x.shop))return ttAfError('结算记录不存在或不在授权范围')
  if(x.status!=='异常')return ttAfError('只有异常记录可以重新核对')
  const order=ttAffOrder(x)
  if(!order)return ttAfError('无法匹配订单')
  x.before=x.amount;x.gmv=order.amount;x.amount=Math.round(x.gmv*x.rate)/100;x.status='待结算';x.note='已重新核对，待人工确认';ttSave();dialog.close();notify('已重新核对 '+x.id+'，回到待结算');render()
 }
})