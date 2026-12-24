// TikTok Shop 页面模块：经营概览 / 商品管理 / 内容运营 / 达人联盟 / 营销活动 / 广告投放 / 订单与履约 / 财务对账
// 共用零件来自 js/shared/platform-kit.js（分页 / 筛选 / 搜索 / 标签 / 弹窗动作），平台口径与字段只在本文件。
const TT='tiktok'
const ttS=()=>pkS(TT)
const ttInput=(id,label,ph,val,type)=>`<label>${label}<input id="${id}" type="${type||'text'}" placeholder="${esc(ph||'')}" value="${esc(val??'')}"></label>`
const ttSelF=(id,label,opts,cur)=>`<label>${label}<select id="${id}">${opts.map(o=>{const [v,l]=Array.isArray(o)?o:[o,o];return `<option value="${esc(v)}" ${String(v)===String(cur??'')?'selected':''}>${esc(l)}</option>`}).join('')}</select></label>`
const ttBtn=(cmd,label,key,cls='text')=>`<button class="${cls}" data-act="pfDo" data-p="${TT}" data-k="${cmd}" ${key!==undefined?`data-key="${esc(key)}"`:''}>${label}</button>`
const ttBar=(p,head,rows,page,empty)=>pkCard('',pkTable(head,rows,empty)+pkPager(p,page))
function ttShopCell(i){const s=ttShop(i);return `<div class="store"><i class="c${i%4}">${esc(s.code)}</i>${esc(s.short)}</div>`}
function ttProdStats(){
 const sc=ttScope(),map={}
 tiktokDb.orders.forEach(o=>{if(!sc.has(o.shop)||o.status==='已取消'||o.status==='已退款')return;const m=map[o.productId]||(map[o.productId]={qty:0,gmv:0,orders:0});m.qty+=o.qty;m.gmv+=o.amount;m.orders++})
 return map
}

// —— 经营概览 ——
function ttOverview(n,sc){
 const b=ttBoard()
 if(n==='经营看板'){
  const trend=ttDays7.map(d=>[d,pkSum(tiktokDb.orders.filter(o=>sc.has(o.shop)&&o.date===d&&o.status!=='已取消'),o=>o.amount)])
  const ch=['短视频','直播','商城','搜索'].map(c=>{const os=tiktokDb.orders.filter(o=>sc.has(o.shop)&&o.channel===c&&o.status!=='已取消');return [c,os.length,pkSum(os,o=>o.amount)]})
  const cmax=Math.max(1,...ch.map(x=>x[2]))
  return title('经营看板','TikTok Shop 内容电商口径 · 金额折算 USD · 数据来自订单 / 广告 / 达人模块同源聚合')+
   pkKpi([['成交金额',ttMoney(b.gmv),'近 14 天有效订单'],['订单数',pkNum(b.cnt)],['内容成交占比',pkPct(b.contentShare),'短视频 + 直播'],['广告花费',ttMoney(b.spend),'7 天 · 广告投放同源'],['广告 ROAS',b.roas.toFixed(2)],['合作达人',b.activeCreators+' 位']])+
   pkCard('近 7 天成交金额',pkChart(ttDays7.map((d,i)=>[d,trend[i][1]]),0,v=>v===Math.max(...trend.map(x=>x[1]))?'hi':''))+
   pkCard('成交渠道构成',pkTable(['渠道','订单数','成交金额','占比'],ch.map(([c,cnt,gmv])=>[c,pkNum(cnt),ttMoney(gmv),`<div class="pkBarWrap">${pkBar(gmv,cmax)}</div>${pkPct(b.gmv?gmv/b.gmv:0)}`])),'')
 }
 if(n==='商品分析'){
  const s=ttS(),st=ttProdStats(),q=(s.q||'').trim().toLowerCase()
  let list=tiktokDb.products.filter(p=>sc.has(p.shop))
  if(s.f.st)list=list.filter(p=>p.status===s.f.st)
  if(q)list=list.filter(p=>(p.name+p.sku+p.cat).toLowerCase().includes(q))
  list=list.slice().sort((a,x)=>(s.sort==='stock'?(x.stock-a.stock):s.sort==='price'?(x.price-a.price):((st[x.id]?.gmv||0)-(st[a.id]?.gmv||0))))
  const pg=pkPaged(TT,list)
  return title('商品分析','TikTok Shop 在售商品表现 · 销量与 GMV 由订单同源汇总')+
   `<div class="filters toolbar">${pkChips(TT,'st',[['','全部'],['在售','在售'],['审核中','审核中'],['下架','下架']],s.f.st)}${pkSearch(TT,'搜索商品 / SKU / 类目')}${pkSel(TT,'sort',[['gmv','按 GMV 排序'],['stock','按库存排序'],['price','按价格排序']],s.sort||'gmv')}${pkBtn(TT,'clearF','清空筛选')}</div>`+
   pkCard('',pkTable(['商品','类目','店铺','价格','库存','销量','GMV','评级','状态'],pg.rows.map(p=>{const m=st[p.id]||{qty:0,gmv:0};return [`<b>${esc(p.name)}</b><small class="pkSub">${esc(p.sku)}</small>`,esc(p.cat),ttShopCell(p.shop),ttMoney(p.price),pkNum(p.stock),pkNum(m.qty),ttMoney(m.gmv),p.rating?p.rating+'★':'—',pkBadge(p.status)]}),'该筛选下暂无商品')+pkPager(TT,pg))
 }
 // 内容与达人分析
 const vids=tiktokDb.videos.filter(v=>sc.has(v.shop)),lives=tiktokDb.lives.filter(l=>sc.has(l.shop))
 const vGmv=pkSum(vids,v=>v.gmv),lGmv=pkSum(lives,l=>l.gmv)
 const topV=vids.slice().sort((a,b)=>b.gmv-a.gmv).slice(0,6)
 const topC=tiktokDb.creators.slice().sort((a,b)=>b.lastGmv-a.lastGmv).slice(0,6)
 return title('内容与达人分析','短视频 / 直播 / 达人带货表现')+
  pkKpi([['视频播放',pkNum(pkSum(vids,v=>v.plays))],['视频成交',ttMoney(vGmv)],['直播成交',ttMoney(lGmv)],['视频出单数',pkNum(pkSum(vids,v=>v.orders))]])+
  pkCard('短视频 TOP 6',pkTable(['标题','店铺','播放','成交','订单'],topV.map(v=>[esc(v.title),ttShopCell(v.shop),pkNum(v.plays),ttMoney(v.gmv),pkNum(v.orders)])))+
  pkCard('达人带货 TOP 6',pkTable(['达人','类目','粉丝','近 30 天带货','佣金率','状态'],topC.map(c=>[`<b>${esc(c.name)}</b><small class="pkSub">${esc(c.handle)}</small>`,esc(c.cat),esc(c.fans),ttMoney(c.lastGmv*1000),c.commission+'%',pkBadge(c.status)])))
}

// —— 商品管理 ——
function ttProducts(n,sc){
 const s=ttS(),db=tiktokDb
 if(n==='采集箱'){
  const q=(s.q||'').trim().toLowerCase()
  let list=db.drafts.filter(d=>sc.has(d.shop))
  if(s.f.st)list=list.filter(d=>d.status===s.f.st)
  if(q)list=list.filter(d=>(d.name+d.id).toLowerCase().includes(q))
  const pg=pkPaged(TT,list)
  const all=db.drafts.filter(d=>sc.has(d.shop))
  return title('采集箱','TikTok Shop 商品草稿 · 发布走店铺级商品接口口径')+
   `<div class="filters toolbar">${pkChips(TT,'st',[['','全部'],['编辑中','编辑中'],['待发布','待发布'],['发布中','发布中'],['发布失败','发布失败'],['已发布','已发布']],s.f.st)}${pkSearch(TT,'搜索草稿 / 商品名称')}<button class="primary" data-act="pfDo" data-p="${TT}" data-k="draftNew">新建草稿</button></div>`+
   pkCard('',pkTable(['草稿 ID','商品','店铺','价格','库存','状态','更新时间','操作'],pg.rows.map(d=>[esc(d.id),`<b>${esc(d.name)}</b><small class="pkSub">${esc(d.cat||'未分类')}</small>`,ttShopCell(d.shop),ttMoney(d.price),pkNum(d.stock),`${pkBadge(d.status)}${d.failReason?`<small class="pkSub">${esc(d.failReason)}</small>`:''}`,esc(d.updatedAt),ttBtn('draftEdit','编辑',d.id)+ttBtn('draftPub','发布',d.id)+ttBtn('draftDel','删除',d.id)]),pg))
 }
 if(n==='在线商品'){
  const q=(s.q||'').trim().toLowerCase()
  let list=db.products.filter(p=>sc.has(p.shop))
  if(s.f.st)list=list.filter(p=>p.status===s.f.st)
  if(q)list=list.filter(p=>(p.name+p.sku+p.cat).toLowerCase().includes(q))
  const pg=pkPaged(TT,list),st=ttProdStats()
  return title('在线商品','TikTok Shop 店铺商品 · 上架 / 下架 / 改价 / 改库存（店铺级）')+
   `<div class="filters toolbar">${pkChips(TT,'st',[['','全部'],['在售','在售'],['审核中','审核中'],['下架','下架']],s.f.st)}${pkSearch(TT,'搜索商品 / SKU')}</div>`+
   pkCard('',pkTable(['商品','店铺','价格','库存','近 14 天 GMV','状态','操作'],pg.rows.map(p=>[`<b>${esc(p.name)}</b><small class="pkSub">${esc(p.sku)} · ${esc(p.cat)}</small>`,ttShopCell(p.shop),ttMoney(p.price),pkNum(p.stock),ttMoney(st[p.id]?.gmv||0),pkBadge(p.status),ttBtn('prodPrice','改价',p.id)+ttBtn('prodStock','改库存',p.id)+(p.status==='下架'?ttBtn('prodOn','上架',p.id):p.status==='在售'?ttBtn('prodOff','下架',p.id):'')]),pg))
 }
 if(n==='发布记录'){
  const q=(s.q||'').trim().toLowerCase()
  let list=db.tasks.filter(t=>sc.has(t.shop))
  if(s.f.st)list=list.filter(t=>t.status===s.f.st)
  if(q)list=list.filter(t=>(t.id+t.name).toLowerCase().includes(q))
  const pg=pkPaged(TT,list)
  return title('发布记录','发布任务按店铺拆条：处理中 / 成功 / 失败 / 待核实')+
   `<div class="filters toolbar">${pkChips(TT,'st',[['','全部'],['处理中','处理中'],['成功','成功'],['失败','失败'],['待核实','待核实']],s.f.st)}${pkSearch(TT,'搜索任务 / 商品')}</div>`+
   pkCard('',pkTable(['任务 ID','商品','店铺','状态','提交人','提交时间','失败原因','操作'],pg.rows.map(t=>[esc(t.id),esc(t.name),ttShopCell(t.shop),pkBadge(t.status),esc(t.submittedBy),esc(t.submittedAt),t.failReason?esc(t.failReason)+(t.errorCode?`<small class="pkSub">错误码 ${esc(t.errorCode)}</small>`:''):'—',pkDetail(TT,'task',t.id,'详情')+(t.status==='失败'?ttBtn('taskRetry','重新发布',t.id):'')+(t.status==='处理中'||t.status==='待核实'?ttBtn('taskQuery','查询结果',t.id):'')]),pg))
 }
 // 模板管理
 const tab=s.tab||'商品'
 const list=db.templates.filter(t=>t.type===tab)
 return title('模板管理','TikTok Shop 本地模板：商品模板引用物流 / 定价模板')+
  `<div class="filters">${['商品','物流','定价'].map(t=>`<button class="${tab===t?'active':''}" data-act="pfTab" data-p="${TT}" data-k="${t}">${t}模板</button>`).join('')}</div>`+
  pkCard('',pkTable(['模板 ID','名称','说明','引用','状态','操作'],list.map(t=>[esc(t.id),esc(t.name),esc(t.note),t.used+' 次',pkBadge(t.status),ttBtn('tplToggle',t.status==='启用'?'停用':'启用',t.id)])))
}

// —— 内容运营 ——
function ttContent(n,sc){
 const s=ttS(),db=tiktokDb
 if(n==='短视频'){
  const q=(s.q||'').trim().toLowerCase()
  let list=db.videos.filter(v=>sc.has(v.shop))
  if(s.f.st)list=list.filter(v=>v.status===s.f.st)
  if(q)list=list.filter(v=>v.title.toLowerCase().includes(q))
  const pg=pkPaged(TT,list)
  return title('短视频','TikTok Shop 短视频 · 发布 / 播放 / 成交归因')+
   pkKpi([['视频数',list.length],['总播放',pkNum(pkSum(list,v=>v.plays))],['视频成交',ttMoney(pkSum(list,v=>v.gmv))],['出单数',pkNum(pkSum(list,v=>v.orders))]])+
   `<div class="filters toolbar">${pkChips(TT,'st',[['','全部'],['已发布','已发布'],['审核中','审核中'],['发布失败','发布失败']],s.f.st)}${pkSearch(TT,'搜索视频标题')}<button class="primary" data-act="pfDo" data-p="${TT}" data-k="videoNew">发布视频</button></div>`+
   pkCard('',pkTable(['视频 ID','标题','关联商品','店铺','播放','成交','订单','状态','日期'],pg.rows.map(v=>[esc(v.id),`<b>${esc(v.title)}</b>`,esc(v.product),ttShopCell(v.shop),pkNum(v.plays),ttMoney(v.gmv),pkNum(v.orders),pkBadge(v.status),esc(v.date)]),pg))
 }
 if(n==='直播'){
  const q=(s.q||'').trim().toLowerCase()
  let list=db.lives.filter(l=>sc.has(l.shop))
  if(s.f.st)list=list.filter(l=>l.status===s.f.st)
  if(q)list=list.filter(l=>l.title.toLowerCase().includes(q))
  const pg=pkPaged(TT,list)
  return title('直播','TikTok Shop 直播场次 · 预告 / 直播中 / 已结束')+
   `<div class="filters toolbar">${pkChips(TT,'st',[['','全部'],['直播中','直播中'],['预告','预告'],['已结束','已结束']],s.f.st)}${pkSearch(TT,'搜索直播标题')}<button class="primary" data-act="pfDo" data-p="${TT}" data-k="liveNew">新建直播预告</button></div>`+
   pkCard('',pkTable(['场次 ID','标题','店铺','开播时间','观看','成交','订单','状态'],pg.rows.map(l=>[esc(l.id),esc(l.title),ttShopCell(l.shop),esc(l.start),pkNum(l.viewers),ttMoney(l.gmv),pkNum(l.orders),pkBadge(l.status)]),pg))
 }
 if(n==='内容日历'){
  const days=pkDays(7)
  const cell=days.map(d=>{const vs=db.videos.filter(v=>v.date===d&&sc.has(v.shop)).slice(0,2),ls=db.lives.filter(l=>l.start.startsWith(d)&&sc.has(l.shop));return `<div><b>${d}</b>${ls.map(l=>`<i>直播 · ${esc(l.title)}</i>`).join('')}${vs.map(v=>`<i>视频 · ${esc(v.title.slice(0,12))}</i>`).join('')}</div>`}).join('')
  return title('内容日历','近 7 天短视频与直播排期')+pkCard('本周排期',`<div class="pkCal">${cell}</div>`)
 }
 if(n==='素材库'){
  let list=db.assets.filter(a=>sc.has(a.shop))
  if(s.f.kind)list=list.filter(a=>a.kind===s.f.kind)
  const pg=pkPaged(TT,list)
  return title('素材库','TikTok Shop 内容素材（图片 / 视频）')+
   `<div class="filters toolbar">${pkChips(TT,'kind',[['','全部'],['视频','视频'],['图片','图片']],s.f.kind)}<button class="primary" data-act="pfDo" data-p="${TT}" data-k="assetNew">上传素材</button></div>`+
   pkCard('',pkTable(['素材 ID','名称','类型','店铺','大小','上传人','日期'],pg.rows.map(a=>[esc(a.id),esc(a.name),pkTag(a.kind,a.kind==='视频'?'accent':'info'),ttShopCell(a.shop),esc(a.size),esc(a.by),esc(a.date)]),pg))
 }
 // 内容分析
 const vids=db.videos.filter(v=>sc.has(v.shop))
 const trend=ttDays7.map(d=>[d,pkSum(vids.filter(v=>v.date===d),v=>v.gmv)])
 return title('内容分析','短视频 / 直播转化表现（与内容运营同源）')+
  pkKpi([['视频成交',ttMoney(pkSum(vids,v=>v.gmv))],['视频播放',pkNum(pkSum(vids,v=>v.plays))],['播放→成交率',pkPct(pkSum(vids,v=>v.orders)/Math.max(1,pkSum(vids,v=>v.plays))*100/100)],['直播成交',ttMoney(pkSum(db.lives.filter(l=>sc.has(l.shop)),l=>l.gmv))]])+
  pkCard('近 7 天视频成交',pkChart(trend,0,v=>v===Math.max(...trend.map(x=>x[1]))?'hi':''))+
  pkCard('按状态',pkTable(['状态','视频数','播放','成交'],['已发布','审核中','发布失败'].map(st=>{const l=vids.filter(v=>v.status===st);return [pkBadge(st),l.length,pkNum(pkSum(l,v=>v.plays)),ttMoney(pkSum(l,v=>v.gmv))]})))
}

// —— 达人联盟 ——
function ttAffiliate(n,sc){
 const s=ttS(),db=tiktokDb
 if(n==='达人广场'){
  const q=(s.q||'').trim().toLowerCase()
  let list=db.creators.slice()
  if(s.f.st)list=list.filter(c=>c.status===s.f.st)
  if(q)list=list.filter(c=>(c.name+c.cat).toLowerCase().includes(q))
  const pg=pkPaged(TT,list)
  return title('达人广场','达人档案与带货能力 · 发起合作邀约')+
   `<div class="filters toolbar">${pkChips(TT,'st',[['','全部'],['可邀约','可邀约'],['已邀约','已邀约'],['合作中','合作中']],s.f.st)}${pkSearch(TT,'搜索达人 / 类目')}</div>`+
   pkCard('',pkTable(['达人','类目','粉丝','近 30 天带货','佣金率','状态','操作'],pg.rows.map(c=>[`<b>${esc(c.name)}</b><small class="pkSub">${esc(c.handle)}</small>`,esc(c.cat),esc(c.fans),ttMoney(c.lastGmv*1000),c.commission+'%',pkBadge(c.status),c.status==='可邀约'?ttBtn('inviteNew','发起邀约',c.id):'—']),pg))
 }
 if(n==='合作邀约'){
  const q=(s.q||'').trim().toLowerCase()
  let list=db.invites.filter(v=>sc.has(v.shop))
  if(s.f.st)list=list.filter(v=>v.status===s.f.st)
  if(q)list=list.filter(v=>(v.creator+v.product).toLowerCase().includes(q))
  const pg=pkPaged(TT,list)
  return title('合作邀约','达人合作邀约 · 待回复 / 已接受 / 已拒绝')+
   `<div class="filters toolbar">${pkChips(TT,'st',[['','全部'],['待回复','待回复'],['已接受','已接受'],['已拒绝','已拒绝']],s.f.st)}${pkSearch(TT,'搜索达人 / 商品')}<button class="primary" data-act="pfDo" data-p="${TT}" data-k="invitePick">发起邀约</button></div>`+
   pkCard('',pkTable(['邀约 ID','达人','商品','店铺','佣金率','样品','状态','日期','操作'],pg.rows.map(v=>[esc(v.id),esc(v.creator),esc(v.product),ttShopCell(v.shop),v.rate+'%',v.sample==='—'?'—':pkBadge(v.sample),pkBadge(v.status),esc(v.date),v.status==='待回复'?ttBtn('inviteCancel','取消邀约',v.id):'—']),pg))
 }
 if(n==='样品管理'){
  const pg=pkPaged(TT,db.samples.filter(x=>sc.has(x.shop)))
  return title('样品管理','达人样品寄送与签收')+
   pkCard('',pkTable(['样品 ID','达人','商品','店铺','物流单号','状态','日期','操作'],pg.rows.map(x=>[esc(x.id),esc(x.creator),esc(x.product),ttShopCell(x.shop),esc(x.tracking),pkBadge(x.status),esc(x.date),x.status==='待寄出'?ttBtn('sampleShip','标记寄出',x.id):x.status==='已寄出'?ttBtn('sampleRecv','确认签收',x.id):'—']),pg))
 }
 if(n==='佣金计划'){
  const pg=pkPaged(TT,db.plans.filter(x=>sc.has(x.shop)))
  return title('佣金计划','达人通用佣金计划')+
   `<div class="filters toolbar"><button class="primary" data-act="pfDo" data-p="${TT}" data-k="planNew">新建佣金计划</button></div>`+
   pkCard('',pkTable(['计划 ID','名称','店铺','佣金率','商品范围','生效期','参与达人','状态','操作'],pg.rows.map(x=>[esc(x.id),esc(x.name),ttShopCell(x.shop),x.rate+'%',esc(x.scope),esc(x.from)+' ~ '+esc(x.to),x.creators+' 位',pkBadge(x.status),x.status==='进行中'?ttBtn('planEnd','结束计划',x.id):'—']),pg))
 }
 // 结算
 const pg=pkPaged(TT,db.cSettles.filter(x=>sc.has(x.shop)))
 const all=db.cSettles.filter(x=>sc.has(x.shop))
 return title('达人佣金结算','达人带货佣金结算记录')+
  pkKpi([['达人佣金合计',ttMoney(pkSum(all,x=>x.amount))],['待结算',ttMoney(pkSum(all.filter(x=>x.status==='待结算'),x=>x.amount))],['已结算',ttMoney(pkSum(all.filter(x=>x.status==='已结算'),x=>x.amount))],['产生 GMV',ttMoney(pkSum(all,x=>x.gmv))]])+
  pkCard('',pkTable(['结算 ID','达人','店铺','带货 GMV','佣金率','佣金','状态','日期','操作'],pg.rows.map(x=>[esc(x.id),esc(x.creator),ttShopCell(x.shop),ttMoney(x.gmv),x.rate+'%',ttMoney(x.amount),pkBadge(x.status),esc(x.date),x.status==='待结算'?ttBtn('csSettle','确认结算',x.id):'—']),pg))
}

// —— 营销活动 ——
function ttMarketing(n,sc){
 const s=ttS(),db=tiktokDb
 if(n==='平台活动'){
  let list=db.activities
  if(s.f.st)list=list.filter(a=>a.status===s.f.st)
  return title('平台活动','TikTok Shop 平台活动报名')+
   `<div class="filters toolbar">${pkChips(TT,'st',[['','全部'],['可报名','可报名'],['已报名','已报名'],['已结束','已结束']],s.f.st)}</div>`+
   pkCard('',pkTable(['活动 ID','名称','生效期','平台要求折扣','状态','说明','操作'],list.map(a=>[esc(a.id),esc(a.name),esc(a.from)+' ~ '+esc(a.to),a.discount+'%',pkBadge(a.status),esc(a.note),a.status==='可报名'?ttBtn('actJoin','报名',a.id):'—'])))
 }
 if(n==='店铺促销'){
  const pg=pkPaged(TT,db.promos.filter(x=>sc.has(x.shop)))
  return title('店铺促销','限时秒杀 / 折扣')+
   `<div class="filters toolbar"><button class="primary" data-act="pfDo" data-p="${TT}" data-k="promoNew">新建促销</button></div>`+
   pkCard('',pkTable(['促销 ID','名称','店铺','类型','折扣','商品数','生效期','状态','操作'],pg.rows.map(x=>[esc(x.id),esc(x.name),ttShopCell(x.shop),esc(x.type),x.discount+'%',pkNum(x.sku),esc(x.from)+' ~ '+esc(x.to),pkBadge(x.status),x.status==='进行中'?ttBtn('promoEnd','结束',x.id):'—']),pg))
 }
 const pg=pkPaged(TT,db.coupons.filter(x=>sc.has(x.shop)))
 return title('优惠券','店铺优惠券')+
  `<div class="filters toolbar"><button class="primary" data-act="pfDo" data-p="${TT}" data-k="couponNew">新建优惠券</button></div>`+
  pkCard('',pkTable(['券 ID','名称','店铺','规则','领取','使用','生效期','状态','操作'],pg.rows.map(x=>[esc(x.id),esc(x.name),ttShopCell(x.shop),esc(x.rule),pkNum(x.claimed),pkNum(x.used),esc(x.from)+' ~ '+esc(x.to),pkBadge(x.status),x.status==='进行中'?ttBtn('couponOff','停用',x.id):'—']),pg))
}

// —— 广告投放 ——
function ttAds(sc){
 const s=ttS(),db=tiktokDb
 let list=db.campaigns.filter(c=>sc.has(c.shop))
 if(s.f.st)list=list.filter(c=>c.status===s.f.st)
 const pg=pkPaged(TT,list),all=db.campaigns.filter(c=>sc.has(c.shop))
 const spend=pkSum(all,c=>c.spend7),gmv=pkSum(all,c=>c.gmv7)
 return title('广告投放','TikTok Shop 推广计划（短视频推广 / 直播推广 / 商品广告）· 7 天口径')+
  pkKpi([['7 天花费',ttMoney(spend)],['7 天成交',ttMoney(gmv)],['ROAS',(spend?gmv/spend:0).toFixed(2)],['运行中',all.filter(c=>c.status==='运行中').length+' 个']])+
  `<div class="filters toolbar">${pkChips(TT,'st',[['','全部'],['运行中','运行中'],['已暂停','已暂停'],['已结束','已结束']],s.f.st)}<button class="primary" data-act="pfDo" data-p="${TT}" data-k="adNew">新建推广计划</button></div>`+
  pkCard('',pkTable(['计划 ID','名称','店铺','类型','状态','日预算','7 天花费','7 天成交','ROAS','操作'],pg.rows.map(c=>[esc(c.id),esc(c.name),ttShopCell(c.shop),esc(c.type),pkBadge(c.status),ttMoney(c.budget),ttMoney(c.spend7),ttMoney(c.gmv7),c.roas.toFixed(2),pkDetail(TT,'ad',c.id,'明细')+(c.status==='运行中'?ttBtn('adToggle','暂停',c.id):c.status==='已暂停'?ttBtn('adToggle','恢复',c.id):'')+ttBtn('adBudget','调预算',c.id)]),pg))
}

// —— 订单与履约 ——
function ttOrders(n,sc){
 const s=ttS(),db=tiktokDb
 const q=(s.q||'').trim().toLowerCase()
 const list0=db.orders.filter(o=>sc.has(o.shop))
 if(n==='订单'){
  let list=list0.filter(o=>!s.f.st||o.status===s.f.st)
  if(q)list=list.filter(o=>(o.id+o.buyer+o.product).toLowerCase().includes(q))
  const pg=pkPaged(TT,list)
  return title('订单','TikTok Shop 订单 · 含内容渠道归因')+
   `<div class="filters toolbar">${pkChips(TT,'st',[['','全部'],['待发货','待发货'],['已发货','已发货'],['已完成','已完成'],['已退款','已退款'],['已取消','已取消']],s.f.st)}${pkSearch(TT,'搜索订单 / 买家 / 商品')}</div>`+
   pkCard('',pkTable(['订单号','店铺','买家','商品','数量','金额','渠道','状态','日期','操作'],pg.rows.map(o=>[esc(o.id),ttShopCell(o.shop),esc(o.buyer),esc(o.product),o.qty,ttMoney(o.amount),pkTag(o.channel,o.channel==='短视频'||o.channel==='直播'?'accent':''),pkBadge(o.status),esc(o.date),pkDetail(TT,'order',o.id,'详情')+(o.status==='待发货'?ttBtn('ordShip','发货',o.id):'')]),pg))
 }
 if(n==='发货'){
  const list=list0.filter(o=>o.status==='待发货')
  const pg=pkPaged(TT,list)
  return title('发货','待发货订单 · 填写运单后回写订单状态')+
   `<div class="filters toolbar"><span class="muted">待发货 ${list.length} 单</span><button class="primary" data-act="pfDo" data-p="${TT}" data-k="ordBulkShip">一键发货（当前页）</button></div>`+
   pkCard('',pkTable(['订单号','店铺','买家','商品','数量','金额','日期','操作'],pg.rows.map(o=>[esc(o.id),ttShopCell(o.shop),esc(o.buyer),esc(o.product),o.qty,ttMoney(o.amount),esc(o.date),ttBtn('ordShip','填写运单并发货',o.id)]),pg))
 }
 // 退货
 let list=db.returns.filter(r=>sc.has(r.shop))
 if(s.f.st)list=list.filter(r=>r.status===s.f.st)
 const pg=pkPaged(TT,list)
 return title('退货','TikTok Shop 退货申请')+
  `<div class="filters toolbar">${pkChips(TT,'st',[['','全部'],['待处理','待处理'],['已同意','已同意'],['已拒绝','已拒绝']],s.f.st)}</div>`+
  pkCard('',pkTable(['退货 ID','订单号','店铺','商品','原因','金额','状态','日期','操作'],pg.rows.map(r=>[esc(r.id),esc(r.orderId),ttShopCell(r.shop),esc(r.product),esc(r.reason),ttMoney(r.amount),pkBadge(r.status),esc(r.date),r.status==='待处理'?ttBtn('retAccept','同意',r.id)+ttBtn('retRefuse','拒绝',r.id):'—']),pg))
}

// —— 财务对账 ——
function ttFinance(n,sc){
 const s=ttS(),db=tiktokDb
 if(n==='财务概览'){
  const list=db.settles.filter(x=>sc.has(x.shop))
  const trend=ttDays7.map(d=>[d,pkSum(list.filter(x=>x.period===d),x=>x.net)])
  return title('财务概览','TikTok Shop 结算口径 · 金额折算 USD')+
   pkKpi([['交易总额',ttMoney(pkSum(list,x=>x.gross))],['平台费用',ttMoney(pkSum(list,x=>x.fee))],['净结算',ttMoney(pkSum(list,x=>x.net))],['待结算',ttMoney(pkSum(list.filter(x=>x.status==='待结算'),x=>x.net))],['已打款',ttMoney(pkSum(list.filter(x=>x.status==='已打款'),x=>x.net))]])+
   pkCard('近 7 天净结算',pkChart(trend,0,v=>v===Math.max(...trend.map(x=>x[1]))?'hi':''))+
   pkCard('按店铺',pkTable(['店铺','交易额','平台费用','净结算'],ttScoped().map(sh=>{const l=list.filter(x=>x.shop===sh.i);return [ttShopCell(sh.i),ttMoney(pkSum(l,x=>x.gross)),ttMoney(pkSum(l,x=>x.fee)),ttMoney(pkSum(l,x=>x.net))]})))
 }
 if(n==='结算'){
  let list=db.settles.filter(x=>sc.has(x.shop))
  if(s.f.st)list=list.filter(x=>x.status===s.f.st)
  const pg=pkPaged(TT,list)
  return title('结算','结算单列表')+
   `<div class="filters toolbar">${pkChips(TT,'st',[['','全部'],['待结算','待结算'],['已结算','已结算'],['已打款','已打款']],s.f.st)}</div>`+
   pkCard('',pkTable(['结算单号','店铺','账期','交易额','平台费用','净结算','状态','操作'],pg.rows.map(x=>[esc(x.id),ttShopCell(x.shop),esc(x.period),ttMoney(x.gross),ttMoney(x.fee),ttMoney(x.net),pkBadge(x.status),pkDetail(TT,'settle',x.id,'明细')]),pg))
 }
 let list=db.recon.filter(x=>sc.has(x.shop))
 if(s.f.st)list=list.filter(x=>x.status===s.f.st)
 const pg=pkPaged(TT,list)
 return title('对账','平台账单与订单应结差异对账')+
  `<div class="filters toolbar">${pkChips(TT,'st',[['','全部'],['待核销','待核销'],['已核销','已核销']],s.f.st)}</div>`+
  pkCard('',pkTable(['对账 ID','店铺','类型','应结金额','实结金额','差异','状态','日期','操作'],pg.rows.map(x=>[esc(x.id),ttShopCell(x.shop),esc(x.type),ttMoney(x.expect),ttMoney(x.actual),x.expect===x.actual?'0':ttMoney(x.actual-x.expect),pkBadge(x.status),esc(x.date),x.status==='待核销'?ttBtn('reconDo','核销',x.id):'—']),pg))
}

// —— 详情弹窗 ——
function ttDetail(kind,key){
 const db=tiktokDb
 if(kind==='order'){const o=pkById(db.orders,key);if(!o)return;return modal('订单详情 · '+esc(o.id),pkKv([['订单号',esc(o.id)],['店铺',ttShopCell(o.shop)],['买家',esc(o.buyer)],['商品',esc(o.product)+' × '+o.qty],['金额',ttMoney(o.amount)],['成交渠道',esc(o.channel)],['状态',pkBadge(o.status)],['下单日期',esc(o.date)],['运单号',esc(o.tracking||'—')]]))}
 if(kind==='task'){const t=pkById(db.tasks,key);if(!t)return;return modal('发布任务 · '+esc(t.id),pkKv([['任务 ID',esc(t.id)],['商品',esc(t.name)],['店铺',ttShopCell(t.shop)],['状态',pkBadge(t.status)],['提交人',esc(t.submittedBy)],['提交时间',esc(t.submittedAt)],['失败原因',esc(t.failReason||'—')],['错误码',esc(t.errorCode||'—')],['流程','1. 创建/更新商品 → 2. 查询审核状态 → 3. 回写店铺商品 ID']]))}
 if(kind==='ad'){const c=pkById(db.campaigns,key);if(!c)return;return modal('推广计划 · '+esc(c.name),pkKv([['计划 ID',esc(c.id)],['店铺',ttShopCell(c.shop)],['类型',esc(c.type)],['状态',pkBadge(c.status)],['日预算',ttMoney(c.budget)],['7 天花费',ttMoney(c.spend7)],['7 天成交',ttMoney(c.gmv7)],['ROAS',c.roas.toFixed(2)]])+pkCard('近 7 天花费',pkChart(ttDays7.map((d,i)=>[d,c.daily[i]]))))}
 if(kind==='settle'){const x=pkById(db.settles,key);if(!x)return;return modal('结算明细 · '+esc(x.id),pkKv([['结算单号',esc(x.id)],['店铺',ttShopCell(x.shop)],['账期',esc(x.period)],['交易额',ttMoney(x.gross)],['平台费用（8%）',ttMoney(x.fee)],['净结算',ttMoney(x.net)],['状态',pkBadge(x.status)]]))}
}

// —— 写操作 ——
PLAT_DO.tiktok={
 clearF(){const s=ttS();s.q='';s.f={};s.pg=1;render()},
 draftNew(){modal('新建草稿',`<div class="pkRow">${ttSelF('ttDShop','店铺',ttScoped().map(x=>[x.i,x.name]),ttScoped()[0]?.i)}${ttInput('ttDName','商品名称','例如：便携榨汁杯 400ml')}${ttInput('ttDPrice','价格 (USD)','29.9','','number')}${ttInput('ttDStock','库存','100','','number')}</div><div class="actions">${ttBtn('draftNewDo','创建草稿','','primary')}</div>`,true)},
 draftNewDo(){const shop=+pkVal('ttDShop'),name=pkVal('ttDName'),price=+pkVal('ttDPrice')||0,stock=Math.round(+pkVal('ttDStock')||0);if(!name)return notify('请填写商品名称');if(!(price>0))return notify('价格必须大于 0');tiktokDb.drafts.unshift({id:'TTD-'+(++tiktokDb.seq.draft),shop,name,cat:'3C 数码',price,stock,status:'编辑中',failReason:'',taskId:null,source:'手工新建',updatedAt:pkDay(0)});ttSave();dialog.close();notify('已创建草稿 TTD-'+tiktokDb.seq.draft);render()},
 draftEdit(d){const dr=pkById(tiktokDb.drafts,d.key);if(!dr)return;modal('编辑草稿 · '+esc(dr.id),`<div class="pkRow">${ttInput('ttEName','商品名称','',dr.name)}${ttInput('ttEPrice','价格 (USD)','',dr.price,'number')}${ttInput('ttEStock','库存','',dr.stock,'number')}</div><div class="actions">${ttBtn('draftEditDo','保存','','primary')}</div>`,true);ttS().editKey=dr.id},
 draftEditDo(){const dr=pkById(tiktokDb.drafts,ttS().editKey);if(!dr)return;const name=pkVal('ttEName'),price=+pkVal('ttEPrice')||0,stock=Math.round(+pkVal('ttEStock')||0);if(!name)return notify('商品名称不能为空');if(!(price>0))return notify('价格必须大于 0');dr.name=name;dr.price=price;dr.stock=stock;dr.status=dr.status==='发布失败'?'待发布':dr.status;dr.failReason='';dr.updatedAt=pkDay(0);ttSave();dialog.close();notify('已保存草稿 '+dr.id);render()},
 draftPub(d){const dr=pkById(tiktokDb.drafts,d.key);if(!dr)return;if(dr.status==='发布中'||dr.status==='已发布')return notify('该草稿'+dr.status+'，不可重复发布');if(!dr.name||!(dr.price>0))return notify('发布预检未通过：请先补全名称与价格');dr.status='发布中';const tid='TTT-'+(++tiktokDb.seq.task);tiktokDb.tasks.unshift({id:tid,shop:dr.shop,name:dr.name,draftId:dr.id,status:'处理中',submittedBy:(member(state.user)||members[0]).name,submittedAt:pkDay(0),failReason:'',errorCode:''});dr.taskId=tid;ttSave();notify('已提交发布任务 '+tid+'，到「发布记录」查询结果');render()},
 draftDel(d){const dr=pkById(tiktokDb.drafts,d.key);if(!dr)return;if(dr.status==='发布中'||dr.status==='已发布')return notify('「'+dr.status+'」草稿不可删除');tiktokDb.drafts=tiktokDb.drafts.filter(x=>x.id!==dr.id);ttSave();notify('已删除草稿 '+dr.id);render()},
 taskQuery(d){const t=pkById(tiktokDb.tasks,d.key);if(!t)return;if(t.status==='成功')return notify('任务 '+t.id+' 已是成功状态');t.status='成功';t.failReason='';t.errorCode='';const dr=tiktokDb.drafts.find(x=>x.id===t.draftId);if(dr){dr.status='已发布';dr.failReason='';const p=tiktokDb.products.find(x=>x.name===dr.name&&x.shop===dr.shop);if(p){p.status='在售';p.price=dr.price;p.stock=dr.stock}}ttSave();notify('查询结果：'+t.id+' 发布成功，已回写店铺商品');render()},
 taskRetry(d){const t=pkById(tiktokDb.tasks,d.key);if(!t)return;if(t.status!=='失败')return notify('只有「失败」的发布任务可以重新发布');const dr=tiktokDb.drafts.find(x=>x.id===t.draftId);if(dr&&dr.failReason)return notify('草稿预检未通过：'+dr.failReason+'，请先编辑草稿');t.status='处理中';t.failReason='';t.errorCode='';t.submittedAt=pkDay(0);if(dr)dr.status='发布中';ttSave();notify('已重新提交发布任务 '+t.id);render()},
 prodPrice(d){const p=pkById(tiktokDb.products,d.key);if(!p)return;modal('改价 · '+esc(p.name),`<div class="pkRow">${ttInput('ttPPrice','售价 (USD)','',p.price,'number')}</div><p class="hintTxt">${esc(p.sku)} · 店铺级改价</p><div class="actions">${ttBtn('prodPriceDo','提交改价','','primary')}</div>`,true);ttS().editKey=p.id},
 prodPriceDo(){const p=pkById(tiktokDb.products,ttS().editKey);if(!p)return;const v=+pkVal('ttPPrice');if(!(v>0))return notify('售价必须大于 0');p.price=v;ttSave();dialog.close();notify('已改价：'+p.name+' → '+ttMoney(v));render()},
 prodStock(d){const p=pkById(tiktokDb.products,d.key);if(!p)return;modal('改库存 · '+esc(p.name),`<div class="pkRow">${ttInput('ttPStock','可售库存','',p.stock,'number')}</div><div class="actions">${ttBtn('prodStockDo','提交库存','','primary')}</div>`,true);ttS().editKey=p.id},
 prodStockDo(){const p=pkById(tiktokDb.products,ttS().editKey);if(!p)return;const v=Math.round(+pkVal('ttPStock'));if(!(v>=0))return notify('库存必须为非负整数');p.stock=v;ttSave();dialog.close();notify('已更新库存：'+p.name+' → '+v);render()},
 prodOn(d){const p=pkById(tiktokDb.products,d.key);if(!p)return;p.status='在售';ttSave();notify('已上架 '+p.name);render()},
 prodOff(d){const p=pkById(tiktokDb.products,d.key);if(!p)return;p.status='下架';ttSave();notify('已下架 '+p.name);render()},
 tplToggle(d){const t=pkById(tiktokDb.templates,d.key);if(!t)return;t.status=t.status==='启用'?'停用':'启用';ttSave();notify('模板 '+t.name+' → '+t.status);render()},
 videoNew(){modal('发布视频',`<div class="pkRow">${ttSelF('ttVShop','店铺',ttScoped().map(x=>[x.i,x.name]),ttScoped()[0]?.i)}${ttInput('ttVTitle','视频标题','例如：开箱实测｜磁吸充电宝')}${ttSelF('ttVProd','关联商品',tiktokDb.products.filter(p=>ttInScope(p.shop)&&p.status==='在售').map(p=>[p.name,p.name]))}</div><div class="actions">${ttBtn('videoNewDo','提交发布','','primary')}</div>`,true)},
 videoNewDo(){const shop=+pkVal('ttVShop'),title=pkVal('ttVTitle'),prod=pkVal('ttVProd');if(!title)return notify('请填写视频标题');tiktokDb.videos.unshift({id:'TTV-'+(++tiktokDb.seq.video),shop,title,productId:(tiktokDb.products.find(p=>p.name===prod)||{}).id||'',product:prod,status:'审核中',plays:0,likes:0,gmv:0,orders:0,date:pkDay(0)});ttSave();dialog.close();notify('视频已提交审核');render()},
 liveNew(){modal('新建直播预告',`<div class="pkRow">${ttSelF('ttLShop','店铺',ttScoped().map(x=>[x.i,x.name]),ttScoped()[0]?.i)}${ttInput('ttLTitle','直播标题','例如：周末闪购专场')}${ttInput('ttLStart','开播时间','12-18 19:30','12-18 19:30')}</div><div class="actions">${ttBtn('liveNewDo','创建预告','','primary')}</div>`,true)},
 liveNewDo(){const shop=+pkVal('ttLShop'),title=pkVal('ttLTitle'),start=pkVal('ttLStart')||'12-18 19:30';if(!title)return notify('请填写直播标题');tiktokDb.lives.unshift({id:'TTL-'+(++tiktokDb.seq.live),shop,title,start,status:'预告',viewers:0,gmv:0,orders:0});ttSave();dialog.close();notify('已创建直播预告：'+title);render()},
 assetNew(){modal('上传素材',`<div class="pkRow">${ttSelF('ttAShop','店铺',ttScoped().map(x=>[x.i,x.name]),ttScoped()[0]?.i)}${ttInput('ttAName','素材名称','例如：主图_新品_01.jpg')}${ttSelF('ttAKind','类型',['图片','视频'])}</div><p class="hintTxt">演示环境：不上传真实文件，仅登记素材记录。</p><div class="actions">${ttBtn('assetNewDo','确认上传','','primary')}</div>`,true)},
 assetNewDo(){const shop=+pkVal('ttAShop'),name=pkVal('ttAName'),kind=pkVal('ttAKind')||'图片';if(!name)return notify('请填写素材名称');tiktokDb.assets.unshift({id:'TTA-'+(++tiktokDb.seq.asset),shop,name:name+(/\.\w+$/.test(name)?'':kind==='视频'?'.mp4':'.jpg'),kind,size:kind==='视频'?'16.2 MB':'1.2 MB',by:(member(state.user)||members[0]).name,date:pkDay(0)});ttSave();dialog.close();notify('已登记素材：'+name);render()},
 inviteNew(d){const c=pkById(tiktokDb.creators,d.key);if(!c)return;modal('发起合作邀约 · '+esc(c.name),`<div class="pkRow">${ttSelF('ttIShop','店铺',ttScoped().map(x=>[x.i,x.name]),ttScoped()[0]?.i)}${ttSelF('ttIProd','商品',tiktokDb.products.filter(p=>ttInScope(p.shop)&&p.status==='在售').map(p=>[p.name,p.name]))}${ttInput('ttIRate','佣金率 (%)','',c.commission,'number')}</div><div class="actions">${ttBtn('inviteNewDo','发送邀约','','primary')}</div>`,true);ttS().editKey=c.id},
 inviteNewDo(){const c=pkById(tiktokDb.creators,ttS().editKey);if(!c)return;const shop=+pkVal('ttIShop'),prod=pkVal('ttIProd'),rate=+pkVal('ttIRate')||c.commission;tiktokDb.invites.unshift({id:'TTI-'+(++tiktokDb.seq.invite),creatorId:c.id,creator:c.name,product:prod,productId:(tiktokDb.products.find(p=>p.name===prod)||{}).id||'',shop,rate,status:'待回复',sample:'待寄出',date:pkDay(0)});c.status='已邀约';ttSave();dialog.close();notify('已向 '+c.name+' 发送邀约');render()},
 invitePick(){modal('发起合作邀约',`<div class="pkRow">${ttSelF('ttPCreator','选择达人',tiktokDb.creators.filter(c=>c.status==='可邀约').map(c=>[c.id,c.name+'（'+c.cat+' · '+c.fans+'粉）']))}</div><div class="actions">${ttBtn('invitePickDo','下一步','','primary')}</div>`);},
 invitePickDo(){const c=pkById(tiktokDb.creators,pkVal('ttPCreator'));dialog.close();if(c)PLAT_DO.tiktok.inviteNew({key:c.id})},
 inviteCancel(d){const v=pkById(tiktokDb.invites,d.key);if(!v)return;if(v.status!=='待回复')return notify('只有「待回复」的邀约可以取消');v.status='已拒绝';ttSave();notify('已取消邀约 '+v.id);render()},
 sampleShip(d){const x=pkById(tiktokDb.samples,d.key);if(!x)return;x.status='已寄出';x.tracking='SF'+String(7200000+Math.floor(pkRand(x.id.length)*90000));ttSave();notify('已标记寄出：'+x.id+' · '+x.tracking);render()},
 sampleRecv(d){const x=pkById(tiktokDb.samples,d.key);if(!x)return;x.status='已签收';ttSave();notify('达人已签收样品 '+x.id);render()},
 planNew(){modal('新建佣金计划',`<div class="pkRow">${ttSelF('ttPLShop','店铺',ttScoped().map(x=>[x.i,x.name]),ttScoped()[0]?.i)}${ttInput('ttPLName','计划名称','例如：冬季上新带货计划')}${ttInput('ttPLRate','佣金率 (%)','12','12','number')}</div><div class="actions">${ttBtn('planNewDo','创建计划','','primary')}</div>`,true)},
 planNewDo(){const shop=+pkVal('ttPLShop'),name=pkVal('ttPLName'),rate=+pkVal('ttPLRate')||10;if(!name)return notify('请填写计划名称');tiktokDb.plans.unshift({id:'TTCP-'+(++tiktokDb.seq.plan),shop,name,rate,scope:'全部商品',from:pkDay(0),to:pkDay(14),status:'进行中',creators:0});ttSave();dialog.close();notify('已创建佣金计划：'+name);render()},
 planEnd(d){const x=pkById(tiktokDb.plans,d.key);if(!x)return;x.status='已结束';ttSave();notify('已结束佣金计划 '+x.id);render()},
 csSettle(d){const x=pkById(tiktokDb.cSettles,d.key);if(!x)return;if(x.status!=='待结算')return notify('该结算单不是待结算');x.status='已结算';ttSave();notify('已确认达人佣金结算 '+x.id);render()},
 actJoin(d){const a=pkById(tiktokDb.activities,d.key);if(!a)return;modal('报名平台活动 · '+esc(a.name),`<p class="muted">${esc(a.from)} ~ ${esc(a.to)} · 平台要求折扣 ${a.discount}% · ${esc(a.note)}</p><div class="pkRow">${ttSelF('ttACShop','店铺',ttScoped().map(x=>[x.i,x.name]),ttScoped()[0]?.i)}</div><div class="actions">${ttBtn('actJoinDo','确认报名','','primary')}</div>`,true);ttS().editKey=a.id},
 actJoinDo(){const a=pkById(tiktokDb.activities,ttS().editKey);if(!a)return;a.status='已报名';ttSave();dialog.close();notify('已报名活动：'+a.name);render()},
 promoNew(){modal('新建店铺促销',`<div class="pkRow">${ttSelF('ttPRShop','店铺',ttScoped().map(x=>[x.i,x.name]),ttScoped()[0]?.i)}${ttInput('ttPRName','促销名称','例如：周末秒杀')}${ttSelF('ttPRType','类型',['折扣','限时秒杀'])}${ttInput('ttPRDisc','折扣 (%)','15','15','number')}</div><div class="actions">${ttBtn('promoNewDo','创建促销','','primary')}</div>`,true)},
 promoNewDo(){const shop=+pkVal('ttPRShop'),name=pkVal('ttPRName'),type=pkVal('ttPRType')||'折扣',disc=+pkVal('ttPRDisc')||10;if(!name)return notify('请填写促销名称');if(!(disc>0&&disc<90))return notify('折扣需在 1%–89% 之间');tiktokDb.promos.unshift({id:'TTPR-'+(++tiktokDb.seq.promo),shop,name,type,discount:disc,sku:1,from:pkDay(0),to:pkDay(7),status:'进行中'});ttSave();dialog.close();notify('已创建促销：'+name);render()},
 promoEnd(d){const x=pkById(tiktokDb.promos,d.key);if(!x)return;x.status='已结束';ttSave();notify('已结束促销 '+x.id);render()},
 couponNew(){modal('新建优惠券',`<div class="pkRow">${ttSelF('ttCNShop','店铺',ttScoped().map(x=>[x.i,x.name]),ttScoped()[0]?.i)}${ttInput('ttCNName','券名称','例如：满 $30 减 $5')}${ttInput('ttCNRule','规则','满 $30 减 $5')}</div><div class="actions">${ttBtn('couponNewDo','创建优惠券','','primary')}</div>`,true)},
 couponNewDo(){const shop=+pkVal('ttCNShop'),name=pkVal('ttCNName'),rule=pkVal('ttCNRule')||'无门槛 $2';if(!name)return notify('请填写券名称');tiktokDb.coupons.unshift({id:'TTCN-'+(++tiktokDb.seq.coupon),shop,name,rule,claimed:0,used:0,from:pkDay(0),to:pkDay(7),status:'进行中'});ttSave();dialog.close();notify('已创建优惠券：'+name);render()},
 couponOff(d){const x=pkById(tiktokDb.coupons,d.key);if(!x)return;x.status='已停用';ttSave();notify('已停用优惠券 '+x.id);render()},
 adNew(){modal('新建推广计划',`<div class="pkRow">${ttSelF('ttADShop','店铺',ttScoped().map(x=>[x.i,x.name]),ttScoped()[0]?.i)}${ttInput('ttADName','计划名称','例如：冬季新品起量')}${ttSelF('ttADType','类型',['短视频推广','直播推广','商品广告'])}${ttInput('ttADBudget','日预算 (USD)','60','60','number')}</div><div class="actions">${ttBtn('adNewDo','创建计划','','primary')}</div>`,true)},
 adNewDo(){const shop=+pkVal('ttADShop'),name=pkVal('ttADName'),type=pkVal('ttADType')||'商品广告',budget=+pkVal('ttADBudget')||50;if(!name)return notify('请填写计划名称');if(!(budget>0))return notify('日预算必须大于 0');const daily=Array.from({length:7},()=>0);tiktokDb.campaigns.unshift({id:'TTAD-'+(++tiktokDb.seq.ad),shop,name,type,status:'运行中',budget,spend7:0,gmv7:0,daily,roas:0});ttSave();dialog.close();notify('已创建推广计划：'+name+'（新计划前 3 天为学习期）');render()},
 adToggle(d){const c=pkById(tiktokDb.campaigns,d.key);if(!c)return;if(c.status==='已结束')return notify('已结束的推广计划不可恢复');c.status=c.status==='运行中'?'已暂停':'运行中';ttSave();notify('推广计划 '+c.id+' → '+c.status);render()},
 adBudget(d){const c=pkById(tiktokDb.campaigns,d.key);if(!c)return;modal('调整日预算 · '+esc(c.name),`<div class="pkRow">${ttInput('ttADB','日预算 (USD)','',c.budget,'number')}</div><div class="actions">${ttBtn('adBudgetDo','保存','','primary')}</div>`);ttS().editKey=c.id},
 adBudgetDo(){const c=pkById(tiktokDb.campaigns,ttS().editKey);if(!c)return;const v=+pkVal('ttADB');if(!(v>0))return notify('日预算必须大于 0');c.budget=Math.round(v);ttSave();dialog.close();notify('已调整日预算：'+c.id+' → '+ttMoney(c.budget));render()},
 ordShip(d){const o=pkById(tiktokDb.orders,d.key);if(!o)return;if(o.status!=='待发货')return notify('该订单不是待发货状态');o.status='已发货';o.tracking='TT'+String(910000+Math.floor(pkRand(o.id.length*7)*90000));ttSave();notify('订单 '+o.id+' 已发货 · 运单 '+o.tracking);render()},
 ordBulkShip(){const sc=ttScope(),s=ttS(),pg=pkPaged(TT,tiktokDb.orders.filter(o=>sc.has(o.shop)&&o.status==='待发货')),hit=pg.rows.map(o=>o.id);if(!hit.length)return notify('当前页没有待发货订单');hit.forEach(id=>{const o=pkById(tiktokDb.orders,id);o.status='已发货';o.tracking='TT'+String(910000+Math.floor(pkRand(id.length)*90000))});ttSave();notify('已批量发货 '+hit.length+' 单');render()},
 retAccept(d){const r=pkById(tiktokDb.returns,d.key);if(!r)return;r.status='已同意';ttSave();const o=pkById(tiktokDb.orders,r.orderId);if(o&&o.status==='已发货')o.status='已退款';notify('已同意退货 '+r.id+'，订单转为已退款');render()},
 retRefuse(d){const r=pkById(tiktokDb.returns,d.key);if(!r)return;r.status='已拒绝';ttSave();notify('已拒绝退货 '+r.id);render()},
 reconDo(d){const x=pkById(tiktokDb.recon,d.key);if(!x)return;if(x.status!=='待核销')return notify('该对账记录已核销');x.status='已核销';ttSave();notify('已核销 '+x.id);render()}
}

// 页面分派
function ttPage(r){
 const g=r.group,n=r.name,sc=ttScope()
 if(g==='经营概览')return ttOverview(n,sc)
 if(g==='商品管理')return ttProducts(n,sc)
 if(g==='内容运营')return ttContent(n,sc)
 if(g==='达人联盟')return ttAffiliate(n,sc)
 if(g==='营销活动')return ttMarketing(n,sc)
 if(g==='广告投放')return ttAds(sc)
 if(g==='订单与履约')return ttOrders(n,sc)
 if(g==='财务对账')return ttFinance(n,sc)
 return empty('页面建设中')
}