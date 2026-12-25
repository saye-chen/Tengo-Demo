// TikTok Shop · 经营概览：经营看板 / 经营分析 / 商品分析 / 内容与达人分析 / 经营诊断
// 所有数字由订单 / 商品 / 内容 / 广告 / 结算同源派生（data.js 的 ttBoard / ttProdStats / ttAdAgg / ttSettleAgg），不维护第二套数字。
function ttOverview(n,sc){
 if(n==='经营看板')return ttDashBoard(sc)
 if(n==='经营分析')return ttDashAnalysis(sc)
 if(n==='商品分析')return ttDashProducts(sc)
 if(n==='内容与达人分析')return ttDashContent(sc)
 if(n==='经营诊断')return ttDashDiag(sc)
 return empty('页面建设中')
}
// —— 经营看板 ——
function ttDashBoard(sc){
 const s=ttS(),rng=['今日','近7天','近30天'].includes(s.tab)?s.tab:'近7天'
 const b=ttBoard(rng),ad=ttAdAgg(sc)
 const days=rng==='今日'?[]:rng==='近30天'?pkDays(30):pkDays(7)
 const trend=days.map(d=>[d.slice(3),pkSum(tiktokDb.orders.filter(o=>sc.has(o.shop)&&o.date===d&&o.status!=='已取消'),o=>o.amount)])
 const ch=['短视频','直播','商城','搜索'].map(c=>{const os=tiktokDb.orders.filter(o=>sc.has(o.shop)&&o.channel===c&&o.status!=='已取消'&&ttInRange(o.date,rng));return [c,os.length,pkSum(os,o=>o.amount)]})
 const cmax=Math.max(1,...ch.map(x=>x[2]))
 const todo=[
  ['待发货订单',tiktokDb.orders.filter(o=>sc.has(o.shop)&&o.status==='待发货').length,'交接包裹并回传运单','tiktok/订单与履约/批量发货'],
  ['待揽收订单',tiktokDb.orders.filter(o=>sc.has(o.shop)&&o.status==='待揽收').length,'等待承运商扫描揽收','tiktok/订单与履约/订单管理'],
  ['退货待处理',tiktokDb.returns.filter(r=>sc.has(r.shop)&&r.status==='待处理').length,'同意 / 拒绝退货申请','tiktok/订单与履约/退货售后'],
  ['评价待回复',tiktokDb.reviews.filter(r=>sc.has(r.shop)&&r.status==='待回复').length,'回复买家评价','tiktok/客户运营/评价管理'],
  ['问答待回答',tiktokDb.questions.filter(q=>sc.has(q.shop)&&q.status==='待回答').length,'回答商品咨询','tiktok/客户运营/买家问答'],
  ['会话待回复',tiktokDb.chats.filter(c=>sc.has(c.shop)&&c.status==='待回复').length,'回复买家消息','tiktok/客户运营/买家聊天'],
  ['发布失败任务',tiktokDb.tasks.filter(t=>sc.has(t.shop)&&t.status==='失败').length,'修正后可重新发布','tiktok/商品管理/发布记录'],
  ['对账待核销',tiktokDb.recon.filter(x=>sc.has(x.shop)&&x.status==='待核销').length,'核对差异并核销','tiktok/财务对账/对账中心']
 ].filter(x=>x[1]>0)
 const chTable=pkTable(['渠道','订单数','成交金额','占比'],ch.map(([c,cnt,gmv])=>[c,pkNum(cnt),ttMoney(gmv),`<div class="pkBarWrap">${pkBar(gmv,cmax)}</div>${ttPct1(b.gmv?gmv/b.gmv:0)}`]),'当前范围暂无成交')
 return title('经营看板','TikTok Shop 内容电商口径 · 金额折算 USD · 与商品 / 内容 / 广告 / 财务同源')+
  ttTabs([['今日','今日'],['近7天','近 7 天'],['近30天','近 30 天']],rng)+
  ttKpi([
   ['成交金额',ttMoney(b.gmv),`${rng} · 有效订单`],
   ['订单数',pkNum(b.cnt),`客单价 ${ttMoney(b.aov)}`],
   ['内容成交占比',ttPct1(b.contentShare),'短视频 + 直播渠道'],
   ['退款率',ttPct1(b.refundRate),`退款 ${ttMoney(b.refund)}`],
   ['广告花费（7 天）',ttMoney(ad.spend),'与广告投放同源'],
   ['广告 ROAS',ad.roas.toFixed(2),`广告成交 ${ttMoney(ad.gmv)}`]
  ])+
  `<div class="pkGrid2">
   <article class="card"><h3>成交趋势</h3>${days.length?pkChart(trend):'<p class="muted">「今日」范围不展示日趋势，可切换到近 7 天 / 近 30 天。</p>'}</article>
   <article class="card"><h3>成交渠道构成</h3>${chTable}</article>
  </div>`+
  pkCard('待办事项 · '+todo.length+' 项',todo.length?pkTable(['待办','数量','说明','处理'],todo.map(([l,c,d,to])=>[`<b>${l}</b>`,pkTag(c,'warn'),d,link(to,'去处理')])):'<p class="muted">当前范围没有待办事项。</p>')
}
// —— 经营分析 ——
function ttDashAnalysis(sc){
 const s=ttS(),tab=['店铺对比','成交与退款趋势','客单价'].includes(s.tab)?s.tab:'店铺对比'
 const all=tiktokDb.orders.filter(o=>sc.has(o.shop)&&o.status!=='已取消')
 const gmv=pkSum(all,o=>o.amount),refund=pkSum(all.filter(o=>o.status==='已退款'),o=>o.amount),cnt=all.length
 const dayRows=pkDays(14).map(d=>{const os=all.filter(o=>o.date===d);return {id:d,date:d,cnt:os.length,gmv:pkSum(os,o=>o.amount),refund:pkSum(os.filter(o=>o.status==='已退款'),o=>o.amount)}}).reverse()
 const pg=pkPaged(TT,dayRows)
 const head=title('经营分析','店铺经营对比 · 成交与退款趋势 · 客单价（近 14 天样本）')+
  ttKpi([['成交金额',ttMoney(gmv),'非取消订单'],['净成交',ttMoney(gmv-refund)],['退款金额',ttMoney(refund)],['退款率',ttPct1(gmv?refund/gmv:0)],['订单数',pkNum(cnt)],['客单价',ttMoney(cnt?gmv/cnt:0)]])+
  ttTabs([['店铺对比','店铺对比'],['成交与退款趋势','成交与退款趋势'],['客单价','客单价']],tab)
 if(tab==='店铺对比'){
  const rows=ttScoped().map(sh=>{
   const os=all.filter(o=>o.shop===sh.i),g=pkSum(os,o=>o.amount),r=pkSum(os.filter(o=>o.status==='已退款'),o=>o.amount),c=pkSum(os.filter(o=>o.channel==='短视频'||o.channel==='直播'),o=>o.amount)
   const ad=ttAdAgg(new Set([sh.i]))
   return [`<b>${esc(sh.short)}</b><small class="pkSub">${esc(sh.market)}</small>`,ttMoney(g),pkNum(os.length),ttPct1(g?c/g:0),ttPct1(g?r/g:0),ttMoney(os.length?g/os.length:0),ttMoney(ad.spend),ad.roas.toFixed(2)]
  })
  return head+pkCard('',pkTable(['店铺','成交金额','订单数','内容成交占比','退款率','客单价','广告花费','ROAS'],rows,'当前范围暂无店铺'))
 }
 if(tab==='成交与退款趋势'){
  const max=Math.max(1,...dayRows.map(r=>r.gmv))
  return head+pkCard('近 14 天成交金额',pkChart(dayRows.slice().reverse().map(r=>[r.date.slice(3),r.gmv,]),max))+
   ttBar(TT,['日期','成交金额','退款金额','退款率','订单数'],pg.rows.map(r=>[esc(r.date),ttMoney(r.gmv),ttMoney(r.refund),ttPct1(r.gmv?r.refund/r.gmv:0),pkNum(r.cnt)]),pg,'暂无趋势数据')
 }
 const rows=ttScoped().map(sh=>{
  const os=all.filter(o=>o.shop===sh.i),g=pkSum(os,o=>o.amount)
  return [`<b>${esc(sh.short)}</b>`,pkNum(os.length),ttMoney(os.length?g/os.length:0),...['短视频','直播','商城','搜索'].map(c=>{const l=os.filter(o=>o.channel===c);return l.length?ttMoney(pkSum(l,o=>o.amount)/l.length):'—'})]
 })
 return head+pkCard('',pkTable(['店铺','订单数','整体客单价','短视频客单价','直播客单价','商城客单价','搜索客单价'],rows,'当前范围暂无店铺'))
}
// —— 商品分析 ——
function ttDashProducts(sc){
 const s=ttS(),tab=['商品排行','类目分析','商品转化','库存诊断','商品趋势'].includes(s.tab)?s.tab:'商品排行'
 const st=ttProdStats(sc),list0=ttInScopeList(tiktokDb.products)
 const q=(s.q||'').trim().toLowerCase()
 const head=title('商品分析','商品排行 / 类目分析 / 商品转化 / 库存诊断 / 商品趋势 · 销量与 GMV 由订单同源汇总')+
  ttTabs([['商品排行','商品排行'],['类目分析','类目分析'],['商品转化','商品转化'],['库存诊断','库存诊断'],['商品趋势','商品趋势']],tab)
 if(tab==='商品排行'){
  let list=list0.slice()
  if(s.f.st)list=list.filter(p=>p.status===s.f.st)
  if(q)list=list.filter(p=>(p.name+p.sku+p.cat).toLowerCase().includes(q))
  list.sort((a,x)=>(s.sort==='stock'?(x.stock-a.stock):s.sort==='price'?(x.price-a.price):s.sort==='qty'?((st[x.id]?.qty||0)-(st[a.id]?.qty||0)):((st[x.id]?.gmv||0)-(st[a.id]?.gmv||0))))
  const pg=pkPaged(TT,list),total=pkSum(list,p=>st[p.id]?.gmv||0)
  return head+ttTools(pkChips(TT,'st',[['','全部'],['在售','在售'],['审核中','审核中'],['下架','下架']],s.f.st)+pkSearch(TT,'搜索商品 / SKU / 类目')+pkSel(TT,'sort',[['gmv','按 GMV 排序'],['qty','按销量排序'],['stock','按库存排序'],['price','按价格排序']],s.sort||'gmv')+pkBtn(TT,'clearF','清空筛选'))+
   pkCard('',pkTable(['商品','类目','店铺','价格','库存','销量','GMV','GMV 占比','评级','状态'],pg.rows.map(p=>{const m=st[p.id]||{qty:0,gmv:0};return [`<b>${esc(p.name)}</b><small class="pkSub">${esc(p.sku)}</small>`,esc(p.cat),ttShopCell(p.shop),ttMoney(p.price),pkNum(p.stock),pkNum(m.qty),ttMoney(m.gmv),ttPct1(total?m.gmv/total:0),p.rating?p.rating+'★':'—',pkBadge(p.status)]}),'该筛选下暂无商品')+pkPager(TT,pg))
 }
 if(tab==='类目分析'){
  const map={}
  list0.forEach(p=>{const m=map[p.cat]||(map[p.cat]={cnt:0,qty:0,gmv:0,orders:0,prices:[]});m.cnt++;m.qty+=st[p.id]?.qty||0;m.gmv+=st[p.id]?.gmv||0;m.orders+=st[p.id]?.orders||0;m.prices.push(p.price)})
  const rows=Object.entries(map).map(([cat,m])=>({id:cat,cat,...m})).sort((a,b)=>b.gmv-a.gmv)
  const pg=pkPaged(TT,rows),max=Math.max(1,...rows.map(r=>r.gmv)),total=pkSum(rows,r=>r.gmv)
  return head+pkCard('',pkTable(['类目','商品数','销量','GMV','GMV 占比','均价','客单价'],pg.rows.map(r=>[`<b>${esc(r.cat)}</b>`,r.cnt,pkNum(r.qty),ttMoney(r.gmv),`<div class="pkBarWrap">${pkBar(r.gmv,max)}</div>${ttPct1(total?r.gmv/total:0)}`,ttMoney(r.prices.reduce((a,b)=>a+b,0)/r.prices.length),ttMoney(r.orders?r.gmv/r.orders:0)]),'暂无类目数据')+pkPager(TT,pg))
 }
 if(tab==='商品转化'){
  const vs=tiktokDb.videos.filter(v=>sc.has(v.shop))
  const rows=list0.map(p=>{
   const vv=vs.filter(v=>v.productId===p.id),plays=pkSum(vv,v=>v.plays),orders=pkSum(vv,v=>v.orders),gmv=pkSum(vv,v=>v.gmv)
   return {id:p.id,p,plays,orders,gmv,rate:plays?orders/plays:0,vids:vv.length}
  }).sort((a,b)=>b.gmv-a.gmv)
  const pg=pkPaged(TT,rows)
  return head+pkCard('',pkTable(['商品','店铺','关联视频','播放量','视频成交订单','播放→成交率','视频成交金额'],pg.rows.map(r=>[`<b>${esc(r.p.name)}</b><small class="pkSub">${esc(r.p.cat)}</small>`,ttShopCell(r.p.shop),r.vids,pkNum(r.plays),pkNum(r.orders),ttPct1(r.rate),ttMoney(r.gmv)]),'暂无转化数据')+pkPager(TT,pg))
 }
 if(tab==='库存诊断'){
  const rows=list0.map(p=>{
   const qty=(st[p.id]||{}).qty||0,daily=qty/14,cover=daily>0?Math.floor(p.stock/daily):null
   const diag=p.stock===0?'缺货':daily===0?'滞销':cover<7?'缺货风险':cover<14?'偏低':'正常'
   return {id:p.id,p,qty,daily,cover,diag}
  }).sort((a,b)=>(a.cover===null?1:a.cover)-(b.cover===null?1:b.cover))
  const pg=pkPaged(TT,rows)
  return head+pkCard('',pkTable(['商品','店铺','可售库存','近 14 天销量','日均销量','可售天数','诊断'],pg.rows.map(r=>[`<b>${esc(r.p.name)}</b><small class="pkSub">${esc(r.p.sku)}</small>`,ttShopCell(r.p.shop),pkNum(r.p.stock),pkNum(r.qty),r.daily.toFixed(1),r.cover===null?'—':r.cover+' 天',pkTag(r.diag,r.diag==='缺货风险'||r.diag==='缺货'?'bad':r.diag==='偏低'?'warn':r.diag==='滞销'?'':'ok')]),'暂无商品'))+pkPager(TT,pg)
 }
 const days=pkDays(14)
 const trend=days.map(d=>[d.slice(3),pkSum(tiktokDb.orders.filter(o=>sc.has(o.shop)&&o.date===d&&o.status!=='已取消'&&o.status!=='已退款'),o=>o.amount)])
 const top=list0.map(p=>({p,g:st[p.id]?.gmv||0,q:st[p.id]?.qty||0})).sort((a,b)=>b.g-a.g).slice(0,6)
 return head+pkCard('近 14 天商品成交趋势',pkChart(trend))+
  pkCard('商品成交 TOP 6','<div class="wrap"><table><thead><tr><th>商品</th><th>销量</th><th>GMV</th></tr></thead><tbody>'+(top.length?top.map(x=>`<tr><td><b>${esc(x.p.name)}</b></td><td>${pkNum(x.q)}</td><td>${ttMoney(x.g)}</td></tr>`).join(''):'<tr><td colspan="3" class="muted">暂无成交</td></tr>')+'</tbody></table></div>')
}
// —— 内容与达人分析 ——
function ttDashContent(sc){
 const s=ttS(),tab=['短视频','直播','达人带货','佣金'].includes(s.tab)?s.tab:'短视频'
 const vids=ttInScopeList(tiktokDb.videos),lives=ttInScopeList(tiktokDb.lives),cs=ttInScopeList(tiktokDb.cSettles)
 const vGmv=pkSum(vids,v=>v.gmv),lGmv=pkSum(lives,l=>l.gmv),cGmv=pkSum(cs,x=>x.gmv),cAmt=pkSum(cs,x=>x.amount)
 const head=title('内容与达人分析','短视频 / 直播 / 达人带货 / 佣金 · 与内容运营、达人联盟同源')+
  ttKpi([['视频播放',pkNum(pkSum(vids,v=>v.plays)),vids.length+' 条视频'],['视频成交',ttMoney(vGmv),'含挂车成交'],['直播成交',ttMoney(lGmv),lives.length+' 场直播'],['达人带货 GMV',ttMoney(cGmv),'达人佣金结算口径'],['达人佣金',ttMoney(cAmt),'按计划佣金率'],['合作达人',tiktokDb.creators.filter(c=>c.status==='合作中').length+' 位','当前在合作']])+
  ttTabs([['短视频','短视频'],['直播','直播'],['达人带货','达人带货'],['佣金','佣金']],tab)
 if(tab==='短视频'){
  const top=vids.slice().sort((a,b)=>b.gmv-a.gmv).slice(0,8)
  return head+pkCard('短视频 TOP 8',pkTable(['标题','店铺','播放','点赞','成交','订单','播放→成交率'],top.map(v=>[`<b>${esc(v.title)}</b>`,ttShopCell(v.shop),pkNum(v.plays),pkNum(v.likes),ttMoney(v.gmv),pkNum(v.orders),ttPct1(v.plays?v.orders/v.plays:0)]),'暂无视频'))
 }
 if(tab==='直播'){
  const top=lives.slice().sort((a,b)=>b.gmv-a.gmv)
  return head+pkCard('直播场次表现',pkTable(['场次','店铺','开播时间','观看','峰值在线','成交','订单','状态'],top.map(l=>[esc(l.title),ttShopCell(l.shop),esc(l.start),pkNum(l.viewers),pkNum(l.peak),ttMoney(l.gmv),pkNum(l.orders),pkBadge(l.status)]),'暂无直播'))
 }
 if(tab==='达人带货'){
  const top=tiktokDb.creators.slice().sort((a,b)=>b.lastGmv-a.lastGmv)
  return head+pkCard('达人带货排行',pkTable(['达人','类目','粉丝','近 30 天带货','订单','佣金率','合作状态'],top.map(c=>[`<b>${esc(c.name)}</b><small class="pkSub">${esc(c.handle)}</small>`,esc(c.cat),esc(c.fans),ttMoney(c.lastGmv*1000),pkNum(c.orders),c.commission+'%',pkBadge(c.status)]),'暂无达人'))
 }
 return head+pkCard('达人佣金表现',pkTable(['结算 ID','达人','店铺','带货 GMV','佣金率','佣金','状态'],cs.map(x=>[esc(x.id),esc(x.creator),ttShopCell(x.shop),ttMoney(x.gmv),x.rate+'%',ttMoney(x.amount),pkBadge(x.status)]),'暂无佣金记录'))
}
// —— 经营诊断 ——
function ttDashDiag(sc){
 const s=ttS(),diag=ttDiagnostics(sc),keys=['商品','订单履约','内容','广告','财务']
 const tab=keys.includes(s.tab)?s.tab:'商品'
 const list=diag[tab]||[],pg=pkPaged(TT,list)
 const cnt=keys.reduce((n,k)=>n+diag[k].length,0)
 return title('经营诊断','五类异常由各模块数据同源派生（商品 / 订单履约 / 内容 / 广告 / 财务），点击处理跳转对应页面')+
  `<div class="pkNotice">当前范围共 ${cnt} 条异常：${keys.map(k=>k+' '+diag[k].length).join(' · ')}</div>`+
  ttTabs(keys.map(k=>[k,k,diag[k].length]),tab)+
  ttBar(TT,['级别','对象','问题','操作'],pg.rows.map(x=>[pkTag(x.level==='bad'?'高':'中',x.level==='bad'?'bad':'warn'),`<b>${esc(x.title)}</b><small class="pkSub">${esc(x.obj)}</small>`,esc(x.reason),link(x.to,'去处理')]),pg,'该类暂无异常')
}