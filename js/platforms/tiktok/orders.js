// TikTok Shop · 订单与履约：订单总览 / 订单管理 / 批量发货 / 物流追踪 / 退货售后
// 交接 / 揽收 / 退货流转沿用 platform-kit 的 pkFul* 公共流程（ttFlow）；订单一对多包裹在批量发货按「店铺 × 批次」核对。
function ttOrders(n,sc){
 if(n==='订单总览')return ttOrderBoard(sc)
 if(n==='订单管理')return ttOrderList(sc)
 if(n==='批量发货')return ttShipBatch(sc)
 if(n==='物流追踪')return ttTracking(sc)
 if(n==='退货售后')return ttReturns(sc)
 return empty('页面建设中')
}
const ttCarrierOf=o=>o.shippingType==='TIKTOK'?'TTS-DEMO':({
 0:'USPS-DEMO',3:'USPS-DEMO',1:'YODEL-DEMO',2:'JNT-DEMO'
})[o.shop]||'USPS-DEMO'
const ttCarrierName=id=>{const c=ttCarriers.find(x=>x[0]===id);return c?c[1]:id}
// —— 订单总览 ——
function ttOrderBoard(sc){
 const all=ttInScopeList(tiktokDb.orders),valid=all.filter(o=>o.status!=='已取消')
 const pd=all.filter(o=>o.status==='待发货').length,pick=all.filter(o=>o.status==='待揽收').length
 const overdue=all.filter(o=>o.status==='待发货'&&o.date<=pkDay(-2)).length
 const retWait=ttInScopeList(tiktokDb.returns).filter(r=>r.status==='待处理').length
 const retAmt=pkSum(ttInScopeList(tiktokDb.returns).filter(r=>['待处理','已同意','已收退件'].includes(r.status)),r=>r.amount)
 const chs=['短视频','直播','商城','搜索'].map(c=>{const l=valid.filter(o=>o.channel===c);return [c,l.length,pkSum(l,o=>o.amount)]})
 const cmax=Math.max(1,...chs.map(x=>x[2]))
 const seller=valid.filter(o=>o.shippingType==='SELLER').length,tiktok=valid.filter(o=>o.shippingType==='TIKTOK').length
 return title('订单总览','TikTok Shop 订单全貌 · 渠道构成 / 物流方式 / 待办 · 与订单管理、批量发货同源')+
  ttKpi([['有效订单',pkNum(valid.length),`成交 ${ttMoney(pkSum(valid,o=>o.amount))}`],['待发货',pkNum(pd),'需交接包裹'],['待揽收',pkNum(pick),'已交接待扫描'],['超时未发货',pkNum(overdue),'下单超 48 小时'],['售后待处理',pkNum(retWait),'涉及 '+ttMoney(retAmt)],['已退款',pkNum(all.filter(o=>o.status==='已退款'||o.status==='部分退款').length),'含部分退款']])+
  `<div class="pkGrid2">
   <article class="card"><h3>成交渠道构成</h3>${pkTable(['渠道','订单数','成交金额','占比'],chs.map(([c,cnt,g])=>[c,pkNum(cnt),ttMoney(g),`<div class="pkBarWrap">${pkBar(g,cmax)}</div>${ttPct1(pkSum(valid,o=>o.amount)?g/pkSum(valid,o=>o.amount):0)}`]),'暂无订单')}</article>
   <article class="card"><h3>履约方式</h3>${pkTable(['物流方式','订单数','说明','处理入口'],[['卖家物流',seller,'商家填写运单并交接',link('tiktok/订单与履约/批量发货','批量发货')],['平台物流',tiktok,'平台分配运单号，商家核对交接',link('tiktok/订单与履约/批量发货','批量发货')]],'暂无订单')}</article>
  </div>`+
  pkCard('待办事项',pkTable(['待办','数量','处理'],[[`<b>待发货订单</b>`,pkTag(pd,pd?'warn':'ok'),link('tiktok/订单与履约/批量发货','去发货')],[`<b>超时未发货</b>`,pkTag(overdue,overdue?'bad':'ok'),link('tiktok/订单与履约/批量发货','去处理')],[`<b>待揽收订单</b>`,pkTag(pick,pick?'warn':'ok'),link('tiktok/订单与履约/订单管理','去查看')],[`<b>退货待处理</b>`,pkTag(retWait,retWait?'warn':'ok'),link('tiktok/订单与履约/退货售后','去处理')],['<b>无轨迹异常</b>',pkTag(all.filter(o=>o.status==='已发货'&&(!o.tracking||o.tracking==='—')).length,'warn'),link('tiktok/订单与履约/物流追踪','去查看')]],'暂无待办'))
}
// —— 订单管理 ——
function ttOrderList(sc){
 const s=ttS(),all=ttInScopeList(tiktokDb.orders),st=s.f.st||''
 let list=st==='已退款'?all.filter(o=>o.status==='已退款'||o.status==='部分退款'):(st?all.filter(o=>o.status===st):all.slice())
 if(s.f.ch)list=list.filter(o=>o.channel===s.f.ch)
 const q=(s.q||'').trim().toLowerCase();if(q)list=list.filter(o=>(o.id+o.buyer+o.product+o.tracking).toLowerCase().includes(q))
 const pg=pkPaged(TT,list)
 return title('订单管理','TikTok Shop 订单列表 · 按状态流转：待发货 → 待揽收 → 已发货 → 已完成；已取消 / 已退款单列')+
  ttTabs([['','全部'],['待发货','待发货'],['待揽收','待揽收'],['已发货','已发货'],['已完成','已完成'],['已退款','已退款'],['已取消','已取消']].map(([v,l])=>[v,l,v==='已退款'?all.filter(o=>o.status==='已退款'||o.status==='部分退款').length:v?all.filter(o=>o.status===v).length:all.length]),st)+
  ttTools(pkSearch(TT,'搜索订单号 / 买家 / 商品 / 运单号')+pkSel(TT,'ch',[['','全部渠道'],['短视频','短视频'],['直播','直播'],['商城','商城'],['搜索','搜索']],s.f.ch||''))+
  pkCard('',pkTable(['订单号','买家','商品','店铺','渠道','物流方式','金额','状态','下单日期','操作'],pg.rows.map(o=>[`<b>${esc(o.id)}</b>`,esc(o.buyer),`${esc(o.product)} <small class="pkSub">× ${o.qty}</small>`,ttShopCell(o.shop),pkTag(o.channel,o.channel==='直播'?'bad':'info'),o.shippingType==='SELLER'?'卖家物流':'平台物流',ttMoney(o.amount),pkBadge(o.status),esc(o.date),ttActCol(ttDetailBtn('order',o.id,'详情'),pkFulOrderButton(ttFlow,o))]),'该筛选下暂无订单')+pkPager(TT,pg))
}
function ttOrderDetail(o){
 const rets=tiktokDb.returns.filter(r=>r.orderId===o.id),st=tiktokDb.settles.find(x=>x.shop===o.shop&&Math.abs(x.gross-o.amount)<0.01)
 const flow=[{k:'待发货',t:'已支付，待卖家交接'},{k:'待揽收',t:'已交接，待承运商扫描'},{k:'已发货',t:'承运商已揽收，运输中'},{k:'已完成',t:'已签收'}]
 const idx=flow.findIndex(x=>x.k===o.status)
 modal('订单详情 · '+esc(o.id),pkKv([
  ['订单号',esc(o.id)],['店铺',ttShopCell(o.shop)],['买家',esc(o.buyer)],['商品',esc(o.product)+' × '+o.qty],['下单日期',esc(o.date)],['渠道',pkTag(o.channel,o.channel==='直播'?'bad':'info')],['金额',ttMoney(o.amount)],['状态',pkBadge(o.status)],['物流方式',o.shippingType==='SELLER'?'卖家物流':'平台物流 · '+esc(ttCarrierName(ttCarrierOf(o)))],
  ['运单号',esc(o.tracking||'—')],['支付与结算',o.status==='已取消'?'已取消，无结算':st?`关联结算单 ${esc(st.id)}（${esc(st.period)}）`:'待生成结算单'],['商家备注',esc(o.remark||'—')]
 ])+`<h4>履约进度</h4><ul class="ttTrack">${flow.map((f,i)=>`<li><b>${esc(f.t)}</b><small class="pkSub">${o.status==='已取消'||o.status==='已退款'?'—':(idx>=i?'已完成':'待处理')}</small></li>`).join('')}</ul>`+
 `<h4>售后记录（${rets.length}）</h4>`+(rets.length?pkTable(['售后 ID','原因','金额','状态'],rets.map(r=>[esc(r.id),esc(r.reason),ttMoney(r.amount),pkBadge(r.status)]),''):'<p class="muted">该订单暂无售后记录。</p>')+
 ttActs(ttBtn('orderRemark','编辑备注',o.id,'primary'),o.status==='待发货'?pkFulOrderButton(ttFlow,o):''),true)
}
// —— 批量发货 ——
function ttShipBatch(sc){
 const s=ttS(),all=ttInScopeList(tiktokDb.orders),tab=s.tab==='平台物流'?'平台物流':'卖家物流'
 const type=tab==='平台物流'?'TIKTOK':'SELLER'
 let list=all.filter(o=>o.shippingType===type&&['待发货','待揽收'].includes(o.status))
 if(s.f.ch)list=list.filter(o=>o.channel===s.f.ch)
 const q=(s.q||'').trim().toLowerCase();if(q)list=list.filter(o=>(o.id+o.buyer+o.product+o.tracking).toLowerCase().includes(q))
 list.sort((a,b)=>a.date<b.date?-1:1)
 const pg=pkPaged(TT,list),wait=pg.rows.filter(o=>o.status==='待发货').length
 return title('批量发货','卖家物流 / 平台物流分栏交接 · 一单一包逐单核对承运商与运单号 · 交接后等待物流扫描')+
  ttTabs([['卖家物流','卖家物流',all.filter(o=>o.shippingType==='SELLER'&&o.status==='待发货').length],['平台物流','平台物流',all.filter(o=>o.shippingType==='TIKTOK'&&o.status==='待发货').length]],tab)+
  ttTools(pkSearch(TT,'搜索订单号 / 买家 / 商品')+pkSel(TT,'ch',[['','全部渠道'],['短视频','短视频'],['直播','直播'],['商城','商城'],['搜索','搜索']],s.f.ch||'')+`<button class="primary" data-act="pfDo" data-p="${TT}" data-k="ordBulkShip" ${wait?'':'disabled'}>核对当前页发货（待发货 ${wait} 单）</button>`)+
  pkCard(`当前页 ${pg.rows.length} 单 · 可交接 ${wait} 单`,pkTable(['<input type="checkbox" data-pfpickall="'+TT+'" aria-label="全选当前页">','订单号','店铺','商品','买家','下单日期','状态','运单号','操作'],pg.rows.map(o=>[pkPick(TT,o.id),`<b>${esc(o.id)}</b><small class="pkSub">${esc(o.channel)}</small>`,ttShopCell(o.shop),`${esc(o.product)} × ${o.qty}`,esc(o.buyer),esc(o.date),pkBadge(o.status),esc(o.tracking||'—'),ttActCol(ttDetailBtn('order',o.id,'详情'),pkFulOrderButton(ttFlow,o))]),'该物流方式下暂无待发货订单')+pkPager(TT,pg))+
  `<div class="pkGrid2"><article class="card"><h3>物流商</h3>${pkTable(['承运商 ID','名称','适用'],ttCarriers.map(c=>[esc(c[0]),esc(c[1]),c[0]==='TTS-DEMO'?'平台物流（全站点）':c[0]==='USPS-DEMO'?'卖家物流 · 美国':c[0]==='YODEL-DEMO'?'卖家物流 · 英国':'卖家物流 · 马来西亚']),'')}</article>`+
  `<article class="card"><h3>履约规则（只读）</h3><ul class="hintList"><li>卖家物流：商家自选承运商并回传运单号，订单需在 48 小时内交接。</li><li>平台物流：平台分配运单号，商家只需核对包裹并交接，承运商信息只读。</li><li>待揽收：已交接、等待承运商扫描；扫描后自动转为已发货。</li><li>批量操作只作用于当前页且状态为待发货的订单，不可交接的订单自动跳过并提示。</li></ul></article></div>`
}
// —— 物流追踪 ——
function ttTracking(sc){
 const s=ttS(),all=ttInScopeList(tiktokDb.orders),tab=['待揽收','在途','已签收','无轨迹异常'].includes(s.tab)?s.tab:'在途'
 const list=all.filter(o=>o.status!=='待发货'&&o.status!=='已取消'&&o.status!=='已退款').filter(o=>tab==='待揽收'?o.status==='待揽收':tab==='在途'?o.status==='已发货'&&o.tracking&&o.tracking!=='—':tab==='已签收'?o.status==='已完成':o.status==='已发货'&&(!o.tracking||o.tracking==='—'))
 const q=(s.q||'').trim().toLowerCase();const fl=q?list.filter(o=>(o.id+o.tracking+o.product).toLowerCase().includes(q)):list
 const pg=pkPaged(TT,fl)
 const counts={待揽收:all.filter(o=>o.status==='待揽收').length,在途:all.filter(o=>o.status==='已发货'&&o.tracking&&o.tracking!=='—').length,已签收:all.filter(o=>o.status==='已完成').length,无轨迹异常:all.filter(o=>o.status==='已发货'&&(!o.tracking||o.tracking==='—')).length}
 return title('物流追踪','TikTok 运单轨迹：待揽收 / 在途 / 已签收 / 无轨迹异常 · 轨迹时间线可追溯')+
  ttTabs([['在途','在途',counts.在途],['待揽收','待揽收',counts.待揽收],['已签收','已签收',counts.已签收],['无轨迹异常','无轨迹异常',counts.无轨迹异常]],tab)+
  ttTools(pkSearch(TT,'搜索运单号 / 订单号 / 商品'))+
  pkCard('',pkTable(['运单号','订单号','店铺','商品','物流方式','物流商','状态','操作'],pg.rows.map(o=>[`<b>${esc(o.tracking||'无轨迹')}</b>`,esc(o.id),ttShopCell(o.shop),esc(o.product),o.shippingType==='SELLER'?'卖家物流':'平台物流',esc(ttCarrierName(ttCarrierOf(o))),pkBadge(o.status),ttActCol(ttDetailBtn('track',o.id,'轨迹详情'))]),'该状态下暂无运单')+pkPager(TT,pg))
}
// —— 退货售后 ——
function ttReturns(sc){
 const s=ttS(),all=ttInScopeList(tiktokDb.returns),st=s.f.st||''
 let list=all.filter(r=>!st||r.status===st)
 const q=(s.q||'').trim().toLowerCase();if(q)list=list.filter(r=>(r.id+r.orderId+r.product+r.reason).toLowerCase().includes(q))
 const pg=pkPaged(TT,list)
 return title('退货售后','TikTok Shop 退货售后 · 退件签收与平台退款回执分开建模，不合并展示')+
  ttKpi([['售后申请',all.length],['待处理',all.filter(r=>r.status==='待处理').length],['已同意',all.filter(r=>r.status==='已同意').length],['已收退件',all.filter(r=>r.status==='已收退件').length],['已退款',all.filter(r=>r.status==='已退款').length],['涉及金额',ttMoney(pkSum(all,r=>r.amount))]])+
  ttTabs([['','全部'],['待处理','待处理'],['已同意','已同意'],['已拒绝','已拒绝'],['已收退件','已收退件'],['已退款','已退款']].map(([v,l])=>[v,l,v?all.filter(r=>r.status===v).length:all.length]),st)+
  ttTools(pkSearch(TT,'搜索售后 ID / 订单号 / 商品 / 原因'))+
  pkCard('',pkTable(['售后 ID','订单号','店铺','商品','原因','退款金额','申请日期','状态','操作'],pg.rows.map(r=>[esc(r.id),esc(r.orderId),ttShopCell(r.shop),esc(r.product),esc(r.reason),ttMoney(r.amount),esc(r.date),pkBadge(r.status),ttActCol(ttDetailBtn('return',r.id,'详情'),pkFulReturnButtons(ttFlow,r))]),'该筛选下暂无售后')+pkPager(TT,pg))
}
function ttReturnDetail(r){
 const o=tiktokDb.orders.find(x=>x.id===r.orderId)
 const steps=['待处理','已同意','已收退件','已退款'],idx=steps.indexOf(r.status)
 const track=[{text:'买家提交换货申请 · '+r.reason,at:r.date+' 10:20'}]
 if(idx>=1)track.push({text:'商家同意退货',at:r.date+' 14:00'})
 if(idx>=2)track.push({text:'退件已签收（仓库验收）',at:r.date+' 18:30'})
 if(idx>=3)track.push({text:'平台退款回执已生成',at:r.date+' 20:10'})
 const recpt=r.status==='已退款'
  ?'<h4>平台退款回执</h4>'+pkKv([['回执号','RF-'+r.id],['退款金额',ttMoney(r.amount)],['回执时间',esc(r.date)+' 20:10'],['退款去向','原支付渠道']])
  :'<h4>平台退款回执</h4><p class="muted">尚未生成退款回执（'+(r.status==='已收退件'?'退件已签收，待提交退款回执':'需先完成同意退货与退件签收')+'）。</p>'
 modal('售后详情 · '+esc(r.id),pkKv([
  ['售后 ID',esc(r.id)],['订单号',esc(r.orderId)],['店铺',ttShopCell(r.shop)],['商品',esc(r.product)],['原因',esc(r.reason)],['退款金额',ttMoney(r.amount)],['状态',pkBadge(r.status)],['原订单状态',o?pkBadge(o.status):'—']
 ])+'<h4>退件轨迹</h4>'+ttTrackList(track)+recpt+ttActs(r.status==='待处理'?pkFulReturnButtons(ttFlow,r):''),true)
}
// —— 写操作（履约公共流程 + 订单备注） ——
Object.assign(TTD,pkFulActions(ttFlow),{
 orderRemark(d){
  const o=ttFind(tiktokDb.orders,d.key);if(!o||!ttIn(o.shop))return notify('订单不存在或不在授权范围')
  modal('编辑备注 · '+esc(o.id),`<div class="pkRow"><label>商家备注<textarea id="ttORemark" rows="3" placeholder="仅内部可见，例如：客户要求放快递柜">${esc(o.remark||'')}</textarea></label></div>`+ttActs(ttBtn('orderRemarkDo','保存备注','','primary')),true)
  ttS().editKey=o.id
 },
 orderRemarkDo(){
  const o=ttFind(tiktokDb.orders,ttS().editKey);if(!o||!ttIn(o.shop))return notify('订单不存在或不在授权范围')
  const v=ttVal('ttORemark');if(v.length>200)return notify('备注不能超过 200 字')
  o.remark=v;ttSave();dialog.close();notify('已保存订单备注');render()
 }
})