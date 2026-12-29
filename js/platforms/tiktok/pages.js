// TikTok Shop 页面分派与详情弹窗汇总：38 条路由 → 各模块页面函数；详情按钮按 kind 分发到 ttDetail
// 页面实现位于同目录模块文件（dashboard / products / content / affiliate / marketing / ads / orders / service / finance / automation）。
function ttPage(r){
 const sc=ttScope(),g=r.group,n=r.name
 if(g==='经营概览')return ttOverview(n,sc)
 if(g==='AI自动化')return ttAutoPage(sc)
 if(g==='商品管理')return ttProducts(n,sc)
 if(g==='内容运营')return ttContent(n,sc)
 if(g==='达人联盟')return ttAffiliate(n,sc)
 if(g==='营销活动')return ttMarketing(n,sc)
 if(g==='广告投放')return ttAds(sc)
 if(g==='订单与履约')return ttOrders(n,sc)
 if(g==='客户运营')return ttService(n,sc)
 if(g==='财务对账')return ttFinance(n,sc)
 return empty('页面建设中')
}
function ttDetail(kind,id){
 if(kind==='prod')return ttProdDetail(id)
 if(kind==='task')return ttTaskDetail(ttFind(tiktokDb.tasks,id))
 if(kind==='videoSearch')return ttSearchConfig(id)
 if(kind==='videoComments'){
  const [key,page]=id.split('|'),v=ttFind(tiktokDb.videos,key)
  return v&&ttInScope(v.shop)?ttVideoDetail(v,+page):null
 }
 if(kind==='video')return (()=>{const v=ttFind(tiktokDb.videos,id);return v&&ttIn(v.shop)?ttVideoDetail(v):null})()
 if(kind==='live')return (()=>{const l=ttFind(tiktokDb.lives,id);return l&&ttIn(l.shop)?ttLiveDetail(l):null})()
 if(kind==='scheduleDay'){Object.assign(ttS(),{tab:'发布计划',q:id,pg:1});return render()}
 if(kind==='schedule')return ttScheduleDetail(id)
 if(kind==='asset')return ttAssetDetail(id)
 if(kind==='assetRefs'){const [key,page]=id.split('|');return ttAssetDetail(key,+page)}
 if(kind==='afGaps')return ttAfGapDetail(id)
 if(kind==='afPick')return ttAfToggle(id)
 if(kind==='afQuote')return ttAfQuoteDetail(id)
 if(kind==='creator')return ttCreatorDetail(id)
 if(kind==='invite')return ttInviteDetail(id)
 if(kind==='sample')return ttSampleDetail(id)
 if(kind==='plan')return (()=>{const x=ttFind(tiktokDb.plans,id);return x&&ttIn(x.shop)?ttPlanDetail(x):null})()
 if(kind==='cs')return ttCsDetail(id)
 if(kind==='act')return ttActDetail(ttFind(tiktokDb.activities,id))
 if(kind==='promo')return (()=>{const x=ttFind(tiktokDb.promos,id);return x&&ttIn(x.shop)?ttPromoDetail(x):null})()
 if(kind==='coupon')return (()=>{const x=ttFind(tiktokDb.coupons,id);return x&&ttIn(x.shop)?ttCouponDetail(x):null})()
 if(kind==='ad')return (()=>{const x=ttFind(tiktokDb.campaigns,id);return x&&ttIn(x.shop)?ttAdDetail(x):null})()
 if(kind==='adg')return (()=>{const x=ttFind(tiktokDb.adGroups,id);return x&&ttIn(x.shop)?ttAdgDetail(x):null})()
 if(kind==='adm')return ttAdmDetail(id)
 if(kind==='order')return (()=>{const x=ttFind(tiktokDb.orders,id);return x&&ttIn(x.shop)?ttOrderDetail(x):null})()
 if(kind==='track'){
  const o=ttFind(tiktokDb.orders,id)
  if(!o||!ttIn(o.shop))return
  return modal('物流轨迹 · '+esc(o.id),pkKv([['运单号',esc(o.tracking||'无轨迹')],['订单号',esc(o.id)],['店铺',ttShopCell(o.shop)],['商品',esc(o.product)],['物流方式',o.shippingType==='SELLER'?'卖家物流':'平台物流'],['物流商',esc(ttCarrierName(ttCarrierOf(o)))],['状态',pkBadge(o.status)]])+`<h4>轨迹时间线</h4>${ttTrackList(ttTrack(o))}`,true)
 }
 if(kind==='return')return (()=>{const x=ttFind(tiktokDb.returns,id);return x&&ttIn(x.shop)?ttReturnDetail(x):null})()
 if(kind==='review')return (()=>{const x=ttFind(tiktokDb.reviews,id);return x&&ttIn(x.shop)?ttReviewDetail(x):null})()
 if(kind==='qa')return (()=>{const x=ttFind(tiktokDb.questions,id);return x&&ttIn(x.shop)?ttQaDetail(x):null})()
 if(kind==='chat')return (()=>{const x=ttFind(tiktokDb.chats,id);return x&&ttIn(x.shop)?ttChatDetail(x):null})()
 if(kind==='settle')return (()=>{const x=ttFind(tiktokDb.settles,id);return x&&ttIn(x.shop)?ttSettleDetail(x):null})()
 if(kind==='recon')return (()=>{const x=ttFind(tiktokDb.recon,id);return x&&ttIn(x.shop)?ttReconDetail(x):null})()
}
// —— 其余详情弹窗（商品 / 素材 / 达人 / 邀约 / 样品 / 达人结算 / 广告素材）——
function ttProdDetail(id){
 const p=ttFind(tiktokDb.products,id);if(!p||!ttIn(p.shop))return notify('商品不存在或不在授权范围')
 const sc=ttScope(),m=ttProdStats(sc,'近30天')[p.id]||{qty:0,gmv:0,orders:0},vids=tiktokDb.videos.filter(v=>v.productId===p.id&&v.shop===p.shop),gp=p.price-(p.cost||0),floor=ttPmFloor(p)
 const invs=tiktokDb.invites.filter(x=>x.productId===p.id&&x.shop===p.shop)
 const tasks=tiktokDb.tasks.filter(t=>t.kind==='商品'&&t.name===p.name&&t.shop===p.shop).slice(0,5)
 const myDrafts=tiktokDb.drafts.filter(d=>d.name===p.name&&d.shop===p.shop).slice(0,3)
 // 视频成交按各视频相对热度折算到商品成交额，保证与「成交金额」同源不矛盾
 const vsum=pkSum(vids,v=>v.gmv),vAttr=v=>vsum?m.gmv*v.gmv/vsum:0
 const diag=ttPmDiag(p),cover=ttPmCover(p,m.qty)
 const side=`<section class="ttDlgCard"><h4>商品信息</h4><div class="ttPmProd" style="margin-bottom:8px">${ttPmThumb(p)}<div class="ttPmProdTx"><b title="${esc(p.name)}">${esc(p.name)}</b><small>${esc(p.sku)} · ${esc(p.cat)} · ${esc(p.brand||'无品牌')}</small></div></div>${pkKv([['店铺',ttShopCell(p.shop)],['状态',pkBadge(p.status)],['评分',p.rating?p.rating+'★':'—'],['创建 / 更新',esc(p.created)+' / '+esc(p.updatedAt||'—')]])}</section>`+
  `<section class="ttDlgCard"><h4>价格与库存</h4>${pkKv([['售价',`<b>${ttMoney(p.price)}</b>`],['成本 / 最低价',`${ttMoney(p.cost||0)} / ${ttMoney(floor)}`],['单件毛利',`${ttMoney(gp)}（${ttPct1(p.price?gp/p.price:0)}）`],['可售库存',`<b style="color:${p.stock<20?'#c2372b':'inherit'}">${pkNum(p.stock)}</b> · ${esc(diag)}`],['可售天数',cover===null?'—':cover+' 天']])}</section>`+
  (p.auditNote?`<div class="ttDlgNote warn">${icon('TriangleAlert',15)}<span>审核说明：${esc(p.auditNote)}</span></div>`:'')
 const main=`<section class="ttDlgSec"><h4>近 30 天表现<small>与经营概览 · 商品分析同源</small></h4>${pkKv([['成交金额',ttMoney(m.gmv)],['销量 / 订单',`${pkNum(m.qty)} 件 / ${pkNum(m.orders)} 单`],['挂车内容',vids.length?`${vids.length} 条短视频 · 视频贡献 ${ttMoney(vsum?m.gmv:0)}`:'暂无挂车短视频'],['挂车达人',`${invs.length} 位`]])}${vids.length?'<p class="ttDlgFoot">视频贡献 = 该商品近 30 天成交额按各挂车视频相对热度折算，合计不重复计入成交金额。</p>':''}</section>`+
  `<section class="ttDlgSec"><h4>关联短视频<small>最多展示 5 条</small></h4>${vids.length?pkTable(['视频','状态','播放','贡献成交'],vids.slice(0,5).map(v=>[`<div class="ttPmCell"><b title="${esc(v.title)}">${esc(v.title)}</b><small>${esc(v.id)}</small></div>`,pkBadge(v.status),pkNum(v.plays),ttMoney(vAttr(v))]),''):'<p class="hintTxt">该商品暂无挂车短视频。</p>'}</section>`+
  `<section class="ttDlgSec"><h4>发布记录<small>最近 5 条</small></h4>${tasks.length?pkTable(['任务 ID','状态','提交时间','失败原因'],tasks.map(t=>[esc(t.id),pkBadge(t.status),esc(t.submittedAt),t.failReason?esc(t.failReason):'—']),''):myDrafts.length?`<p class="hintTxt">尚未生成发布任务，当前在采集箱有 ${myDrafts.length} 份草稿：${myDrafts.map(d=>`<b>${esc(d.id)}</b>（${esc(d.status)}）`).join('、')}。</p>`:'<p class="hintTxt">该商品暂无发布任务，可在采集箱新建草稿后发布。</p>'}</section>`
 modal('商品详情 · '+esc(p.id),ttPmDlg(side,main,`<button data-action="close">关闭</button>`+ttBtn('prodPrice','改价',p.id)+ttBtn('prodStock','改库存',p.id)+(p.status==='在售'?ttBtn('prodOff','下架',p.id,'danger'):p.status==='下架'?ttBtn('prodOn','上架',p.id,'primary'):'')),true,'ttDlgBox')
}
function ttAssetDetail(id,page=1){
 const a=ttFind(tiktokDb.assets,id);if(!a||!ttIn(a.shop))return notify('素材不存在或不在授权范围')
 const refs=a.usedBy||[],pages=Math.ceil(refs.length/5)
 page=Math.min(pages,Math.max(1,page))
 const pager=pages>1?`<div class="pager">共 ${refs.length} 条 · 第 ${page} / ${pages} 页 ${page>1?ttDetailBtn('assetRefs',id+'|'+(page-1),'上一页'):''}${page<pages?ttDetailBtn('assetRefs',id+'|'+(page+1),'下一页'):''}</div>`:''
 modal('素材详情 · '+esc(a.id),pkKv([['素材',esc(a.id)],['名称',esc(a.name)],['类型',esc(a.kind)],['店铺',ttShopCell(a.shop)],['大小',esc(a.size)],['上传人',esc(a.by)],['上传日期',esc(a.date)],['引用次数',(a.usedBy||[]).length]])+
  `<h4>引用位置</h4>`+((a.usedBy||[]).length?pkTable(['使用位置'],refs.slice((page-1)*5,page*5).map(u=>[esc(u)]),'')+pager:'<p class="muted">该素材暂未被引用。</p>'),true)
}
function ttCreatorDetail(id){
 const c=ttFind(ttAffCreators(),id);if(!c)return notify('达人不存在')
 const inv=ttInScopeList(tiktokDb.invites).filter(x=>x.creatorId===c.id||x.creator===c.name),cs=ttInScopeList(tiktokDb.cSettles).filter(x=>x.creator===c.name)
 ttAfModal('达人详情 · '+esc(c.name),`<div class="afBio"><b>${esc(c.handle)} · ${esc(c.cat)}</b>近 30 天客单价 ${c.orders?ttAffMoney(c.lastGmv*1000/c.orders):'—'}</div>`+ttAfFacts([['类目',esc(c.cat)],['粉丝',esc(c.fans)],['分层',esc(c.tier)],['佣金率',c.commission+'%'],['合作状态',pkBadge(c.status)],['近 30 天带货',ttAffMoney(c.lastGmv*1000)],['带货订单',pkNum(c.orders)]])+
  `<h4>当前范围合作记录（各展示最多 10 条）｜邀约 ${inv.length} · 结算 ${cs.length}</h4>`+pkTable(['邀约 ID','商品','店铺','佣金率','状态'],inv.slice(0,10).map(x=>[ttDetailBtn('invite',x.id,esc(x.id)),esc(x.product),ttShopCell(x.shop),x.rate+'%',pkBadge(x.status)]),'暂无邀约记录')+
  (cs.length?pkTable(['结算 ID','带货 GMV','佣金','状态'],cs.slice(0,10).map(x=>[ttDetailBtn('cs',x.id,esc(x.id)),ttAffMoney(x.gmv),ttAffMoney(x.amount),pkBadge(x.status)]),''):'')+
  ttActs(ttAffShops(c).length?ttBtn('creatorInvite','发起邀约',c.id,'primary'):''),true)
}
function ttInviteDetail(id){
 const x=ttFind(tiktokDb.invites,id);if(!x||!ttIn(x.shop))return notify('邀约不存在或不在授权范围')
 ttAfModal('邀约详情 · '+esc(x.id),ttAfSubject(x)+ttAfFacts([['佣金率',x.rate+'%'],['寄样',pkBadge(x.sample)],['发起日期',esc(x.date)],['截止日',esc(x.until||'—')],['状态',pkBadge(x.status)],['备注',esc(x.note||'—')]])+
  `<p class="hintTxt">${x.status==='待回复'?'等待达人回复，可取消邀约。':x.status==='已接受'?(x.sample==='—'?'已接受，无寄样安排。':x.sample==='待申请'?'可模拟达人申请样品。':'样品进度 · '+esc(x.sample)):x.status==='已拒绝'?'达人已拒绝邀约，可另选达人。':'邀约已取消。'}</p>`+ttActs(x.status==='待回复'?ttBtn('inviteCancel','取消邀约',x.id)+ttBtn('inviteReply','模拟回复',x.id,'primary'):x.sample==='待申请'?ttBtn('inviteApply','模拟申请',x.id,'primary'):''),true)
}
function ttSampleDetail(id){
 const x=ttFind(tiktokDb.samples,id);if(!x||!ttIn(x.shop))return notify('样品不存在或不在授权范围')
 const tr=[{text:x.source||'定向合作',at:x.created||'—'}]
 if(x.reviewed)tr.push({text:x.reviewNote||x.note,at:x.reviewed})
 if(x.tracking)tr.push({text:'已寄出 · '+x.tracking,at:x.date})
 if(x.signed)tr.push({text:'已签收，待发布',at:x.signed})
 if(x.contentId)tr.push({text:x.medium+' · '+x.contentId,at:x.posted})
 ttAfModal('样品详情 · '+esc(x.id),ttAfSubject(x)+ttAfFacts([['承运商',esc(x.carrier||'—')],['运单号',esc(x.tracking||'—')],['状态',pkBadge(x.status)],['寄出日期',esc(x.date)],['说明',esc(x.note||'—')]])+
  `<h4>寄样轨迹</h4>${ttTrackList(tr)}`+ttActs(ttSampleAction(x)),true)
}
function ttCsDetail(id){
 const x=ttFind(tiktokDb.cSettles,id);if(!x||!ttIn(x.shop))return notify('结算记录不存在或不在授权范围')
 const order=ttAffOrder(x),calc=order?Math.round(order.amount*x.rate)/100:null
 ttAfModal('达人结算明细 · '+esc(x.id),ttAfSubject(x)+ttAfFacts([['带货 GMV',ttAffMoney(x.gmv)],['佣金率',x.rate+'%'],['佣金金额',`<b>${ttAffMoney(x.amount)}</b>`],['订单复算',order?ttAffMoney(calc):'未匹配'],['差额',order?ttAffMoney(x.amount-calc):'—'],['调整前佣金',x.before==null?'—':ttAffMoney(x.before)],['本地核对',x.checked?esc(x.checked+' · '+(member(x.checkedBy)?.name||'已核对')):'未登记'],['关联订单',esc(x.orderId||'—')],['订单日期',esc(x.date)],['状态',pkBadge(x.status)],['说明',esc(x.note||'—')]])+
  ttActs(x.checked?'':x.status==='待结算'?ttBtn('csConfirm','确认核对',x.id,'primary'):x.status==='异常'?ttBtn('csRecheck','重新核对',x.id,'primary'):''),true)
}
function ttAdmDetail(id){
 const m=ttFind(tiktokDb.adMaterials,id);if(!m||!ttIn(m.shop))return notify('素材不存在或不在授权范围')
 modal('广告素材详情 · '+esc(m.id),pkKv([['素材 ID',esc(m.id)],['名称',esc(m.name)],['类型',esc(m.kind)],['所属广告组',esc(m.gid)],['所属计划',esc(m.cid)],['店铺',ttShopCell(m.shop)],['素材库来源',esc(m.assetId||'—')],['审核状态',pkBadge(m.audit)],['拒绝原因',m.rejectReason?esc(m.rejectReason):'—'],['7 天花费 / 成交',`${ttMoney(m.spend7)} / ${ttMoney(m.gmv7)}`],['播放 / 点击',`${pkNum(m.plays)} / ${pkNum(m.clicks)}`]])+
  `<p class="hintTxt">${m.audit==='审核拒绝'?'素材审核拒绝：需替换违规画面后重新提交审核。':m.audit==='审核中'?'素材审核中，审核通过后自动进入投放。':'素材已通过审核，可正常投放。'}</p>`+ttActs(m.audit==='审核拒绝'?ttBtn('admResubmit','重新提交审核',m.id,'primary'):'',true))
}