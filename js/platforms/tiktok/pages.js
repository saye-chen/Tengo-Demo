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
 if(kind==='video')return (()=>{const v=ttFind(tiktokDb.videos,id);return v&&ttIn(v.shop)?ttVideoDetail(v):null})()
 if(kind==='live')return (()=>{const l=ttFind(tiktokDb.lives,id);return l&&ttIn(l.shop)?ttLiveDetail(l):null})()
 if(kind==='asset')return ttAssetDetail(id)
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
 const sc=ttScope(),m=ttProdStats(sc,'近30天')[p.id]||{qty:0,gmv:0,orders:0},vids=tiktokDb.videos.filter(v=>v.productId===p.id&&v.shop===p.shop),gp=p.price-(p.cost||0)
 modal('商品详情 · '+esc(p.id),pkKv([
  ['商品',esc(p.name)],['SKU',esc(p.sku)],['店铺',ttShopCell(p.shop)],['类目',esc(p.cat)],['品牌',esc(p.brand||'无品牌')],['售价 / 成本',`${ttMoney(p.price)} / ${ttMoney(p.cost||0)}`],['单件毛利 / 毛利率',`${ttMoney(gp)} / ${ttPct1(p.price?gp/p.price:0)}`],['可售库存',pkNum(p.stock)],['状态',pkBadge(p.status)],['评分',p.rating?p.rating+'★':'—'],['近 30 天销量 / GMV / 订单',`${pkNum(m.qty)} / ${ttMoney(m.gmv)} / ${pkNum(m.orders)}`],['关联短视频',vids.length+' 条'],['创建 / 更新时间',esc(p.created)+' / '+esc(p.updatedAt||'—')],['审核说明',p.auditNote?esc(p.auditNote):'—']
 ])+ttActs(ttBtn('prodPrice','改价',p.id,'primary'),ttBtn('prodStock','改库存',p.id),p.status==='在售'?ttBtn('prodOff','下架',p.id):p.status==='下架'?ttBtn('prodOn','上架',p.id):'',true))
}
function ttAssetDetail(id){
 const a=ttFind(tiktokDb.assets,id);if(!a||!ttIn(a.shop))return notify('素材不存在或不在授权范围')
 modal('素材详情 · '+esc(a.id),pkKv([['素材',esc(a.id)],['名称',esc(a.name)],['类型',esc(a.kind)],['店铺',ttShopCell(a.shop)],['大小',esc(a.size)],['上传人',esc(a.by)],['上传日期',esc(a.date)],['引用次数',(a.usedBy||[]).length]])+
  `<h4>引用位置</h4>`+((a.usedBy||[]).length?pkTable(['使用位置'],a.usedBy.map(u=>[esc(u)]),''):'<p class="muted">该素材暂未被引用。</p>'),true)
}
function ttCreatorDetail(id){
 const c=ttFind(tiktokDb.creators,id);if(!c)return notify('达人不存在')
 const inv=tiktokDb.invites.filter(x=>x.creatorId===c.id||x.creator===c.name),cs=tiktokDb.cSettles.filter(x=>x.creator===c.name)
 modal('达人详情 · '+esc(c.name),pkKv([['达人',esc(c.name)],['账号',esc(c.handle)],['类目',esc(c.cat)],['粉丝',esc(c.fans)],['分层',esc(c.tier)],['佣金率',c.commission+'%'],['合作状态',pkBadge(c.status)],['近 30 天带货',ttMoney(c.lastGmv*1000)],['带货订单',pkNum(c.orders)]])+
  `<h4>合作记录（邀约 ${inv.length} · 结算 ${cs.length}）</h4>`+pkTable(['邀约 ID','商品','店铺','佣金率','状态'],inv.map(x=>[esc(x.id),esc(x.product),ttShopCell(x.shop),x.rate+'%',pkBadge(x.status)]),'暂无邀约记录')+
  (cs.length?pkTable(['结算 ID','带货 GMV','佣金','状态'],cs.map(x=>[esc(x.id),ttMoney(x.gmv),ttMoney(x.amount),pkBadge(x.status)]),''):'')+
  ttActs(c.status==='可邀约'?ttBtn('creatorInvite','发起邀约',c.id,'primary'):'',true))
}
function ttInviteDetail(id){
 const x=ttFind(tiktokDb.invites,id);if(!x||!ttIn(x.shop))return notify('邀约不存在或不在授权范围')
 modal('邀约详情 · '+esc(x.id),pkKv([['邀约 ID',esc(x.id)],['达人',esc(x.creator)],['商品',esc(x.product)],['店铺',ttShopCell(x.shop)],['佣金率',x.rate+'%'],['寄样',pkBadge(x.sample)],['发起日期',esc(x.date)],['状态',pkBadge(x.status)],['备注',esc(x.note||'—')]])+
  `<p class="hintTxt">${x.status==='待回复'?'等待达人回复，可取消邀约。':x.status==='已接受'?'达人已接受邀约，进入合作履约。':x.status==='已拒绝'?'达人已拒绝邀约，可另选达人。':'邀约已取消。'}</p>`+ttActs(x.status==='待回复'?ttBtn('inviteCancel','取消邀约',x.id,'primary'):'',true))
}
function ttSampleDetail(id){
 const x=ttFind(tiktokDb.samples,id);if(!x||!ttIn(x.shop))return notify('样品不存在或不在授权范围')
 const tr=[{text:'创建寄样记录',at:x.date}]
 if(['已寄出','已签收','异常'].includes(x.status))tr.push({text:(x.carrier?ttCarrierName(x.carrier)+' · ':'')+'已寄出，运单号 '+(x.tracking||'—'),at:x.date})
 if(x.status==='已签收')tr.push({text:'达人已签收',at:x.date})
 if(x.status==='异常')tr.push({text:'异常：'+(x.note||'承运商异常'),at:pkDay(0)})
 modal('样品详情 · '+esc(x.id),pkKv([['样品 ID',esc(x.id)],['达人',esc(x.creator)],['商品',esc(x.product)],['店铺',ttShopCell(x.shop)],['承运商',esc(x.carrier||'—')],['运单号',esc(x.tracking||'—')],['状态',pkBadge(x.status)],['寄出日期',esc(x.date)],['说明',esc(x.note||'—')]])+
  `<h4>寄样轨迹</h4>${ttTrackList(tr)}`+ttActs(x.status==='待寄出'?ttBtn('sampleShip','登记运单',x.id,'primary'):x.status==='已寄出'?ttBtn('sampleSign','确认签收',x.id,'primary'):x.status==='异常'?ttBtn('sampleFix','异常跟进',x.id,'primary'):'',true))
}
function ttCsDetail(id){
 const x=ttFind(tiktokDb.cSettles,id);if(!x||!ttIn(x.shop))return notify('结算记录不存在或不在授权范围')
 const calc=Math.round(x.gmv*x.rate)/100
 modal('达人结算明细 · '+esc(x.id),pkKv([['结算 ID',esc(x.id)],['达人',esc(x.creator)],['店铺',ttShopCell(x.shop)],['带货 GMV',ttMoney(x.gmv)],['佣金率',x.rate+'%'],['佣金金额',`<b>${ttMoney(x.amount)}</b>`],['按 GMV × 佣金率复算',ttMoney(calc)],['关联订单',esc(x.orderId||'—')],['结算日期',esc(x.date)],['状态',pkBadge(x.status)],['说明',esc(x.note||'—')]])+
  ttActs(x.status==='待结算'?ttBtn('csConfirm','确认结算',x.id,'primary'):x.status==='异常'?ttBtn('csRecheck','重新核对',x.id,'primary'):'',true))
}
function ttAdmDetail(id){
 const m=ttFind(tiktokDb.adMaterials,id);if(!m||!ttIn(m.shop))return notify('素材不存在或不在授权范围')
 modal('广告素材详情 · '+esc(m.id),pkKv([['素材 ID',esc(m.id)],['名称',esc(m.name)],['类型',esc(m.kind)],['所属广告组',esc(m.gid)],['所属计划',esc(m.cid)],['店铺',ttShopCell(m.shop)],['素材库来源',esc(m.assetId||'—')],['审核状态',pkBadge(m.audit)],['拒绝原因',m.rejectReason?esc(m.rejectReason):'—'],['7 天花费 / 成交',`${ttMoney(m.spend7)} / ${ttMoney(m.gmv7)}`],['播放 / 点击',`${pkNum(m.plays)} / ${pkNum(m.clicks)}`]])+
  `<p class="hintTxt">${m.audit==='审核拒绝'?'素材审核拒绝：需替换违规画面后重新提交审核。':m.audit==='审核中'?'素材审核中，审核通过后自动进入投放。':'素材已通过审核，可正常投放。'}</p>`+ttActs(m.audit==='审核拒绝'?ttBtn('admResubmit','重新提交审核',m.id,'primary'):'',true))
}