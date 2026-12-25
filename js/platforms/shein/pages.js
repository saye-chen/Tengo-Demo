// SHEIN 页面模块：经营概览 / 供款与上新 / 商品管理 / 备货与库存 / 营销活动 / 订单与履约 / 财务对账
// 托管供货型：供款提报 → 买手选款 → 上新计划 → 备货入库 → 结算；没有广告投放 / 联盟营销 / 内容运营。
const SH='shein'
const shS=()=>pkS(SH)
const shInput=(id,label,ph,val,type)=>`<label>${label}<input id="${id}" type="${type||'text'}" placeholder="${esc(ph||'')}" value="${esc(val??'')}"></label>`
const shSelF=(id,label,opts,cur)=>`<label>${label}<select id="${id}">${opts.map(o=>{const [v,l]=Array.isArray(o)?o:[o,o];return `<option value="${esc(v)}" ${String(v)===String(cur??'')?'selected':''}>${esc(l)}</option>`}).join('')}</select></label>`
const shBtn=(cmd,label,key,cls='text')=>`<button class="${cls}" data-act="pfDo" data-p="${SH}" data-k="${cmd}" ${key!==undefined?`data-key="${esc(key)}"`:''}>${label}</button>`
function shShopCell(i){const s=shShop(i);return `<div class="store"><i class="c${i%4}">${esc(s.code)}</i>${esc(s.short)}</div>`}
const shModeTag=i=>pkTag(shShop(i).mode,shShop(i).mode==='全托管'?'accent':'')

// —— 经营概览 ——
function shOverview(n,sc){
 const b=shBoard()
 if(n==='经营看板'){
  const trend=shDays7.map(d=>[d,pkSum(sheinDb.orders.filter(o=>sc.has(o.shop)&&o.date===d&&o.status!=='已取消'),o=>o.amount)])
  const shops=shScoped().map(sh=>{const os=sheinDb.orders.filter(o=>o.shop===sh.i&&o.status!=='已取消');return [shShopCell(sh.i)+' '+shModeTag(sh.i),pkNum(os.length),shMoney(pkSum(os,o=>o.amount))]})
  return title('经营看板','SHEIN 托管供货口径 · 金额 CNY · 看供款选款率、上新完成率与结算')+
   pkKpi([['供货成交金额',shMoney(b.gmv),'近 14 天有效订单'],['订单数',pkNum(b.cnt)],['选款通过率',pkPct(b.pickRate)],['上新完成率',pkPct(b.launchRate)],['在售 SKU',b.onSale],['结算净额',shMoney(b.settle),'待结算 '+shMoney(b.pending)]])+
   pkCard('近 7 天成交金额',pkChart(trend,0,v=>v===Math.max(...trend.map(x=>x[1]))?'hi':''))+
   pkCard('按店铺',pkTable(['店铺','订单数','成交金额'],shops,'当前范围暂无店铺'))
 }
 const q=(shS().q||'').trim().toLowerCase()
 const gmv={};sheinDb.orders.forEach(o=>{if(!sc.has(o.shop)||o.status==='已取消'||o.status==='已退款')return;const m=gmv[o.productId]||(gmv[o.productId]={qty:0,gmv:0});m.qty+=o.qty;m.gmv+=o.amount})
 let list=sheinDb.products.filter(p=>sc.has(p.shop))
 if(shS().f.st)list=list.filter(p=>p.status===shS().f.st)
 if(q)list=list.filter(p=>(p.name+p.sku+p.cat).toLowerCase().includes(q))
 list=list.slice().sort((a,x)=>(gmv[x.id]?.gmv||0)-(gmv[a.id]?.gmv||0))
 const pg=pkPaged(SH,list)
 return title('商品表现','在售商品销量与库存')+
  `<div class="filters toolbar">${pkChips(SH,'st',[['','全部'],['在售','在售'],['审核中','审核中'],['下架','下架']],shS().f.st)}${pkSearch(SH,'搜索商品 / SKU / 类目')}</div>`+
  pkCard('',pkTable(['商品','类目','店铺','售价','库存','销量','成交金额','状态'],pg.rows.map(p=>{const m=gmv[p.id]||{qty:0,gmv:0};return [`<b>${esc(p.name)}</b><small class="pkSub">${esc(p.sku)}</small>`,esc(p.cat),shShopCell(p.shop)+' '+shModeTag(p.shop),shMoney(p.price),pkNum(p.stock),pkNum(m.qty),shMoney(m.gmv),pkBadge(p.status)]}))+pkPager(SH,pg))
}

// —— 供款与上新 ——
function shSourcing(n,sc){
 const s=shS(),db=sheinDb,q=(s.q||'').trim().toLowerCase()
 if(n==='供款提报'){
  let list=db.styles.filter(x=>sc.has(x.shop))
  if(s.f.st)list=list.filter(x=>x.status===s.f.st)
  if(q)list=list.filter(x=>(x.name+x.id).toLowerCase().includes(q))
  const pg=pkPaged(SH,list)
  return title('供款提报','全托管供款 · 填写供款价后提交给平台买手选款')+
   `<div class="filters toolbar">${pkChips(SH,'st',[['','全部'],['待提报','待提报'],['已提报','已提报'],['买手选中','买手选中'],['未选中','未选中']],s.f.st)}${pkSearch(SH,'搜索供款 / 商品')}<button class="primary" data-act="pfDo" data-p="${SH}" data-k="styleNew">新建供款</button></div>`+
   pkCard('',pkTable(['供款 ID','款式','类目','店铺','供款价','建议零售价','状态','日期','操作'],pg.rows.map(x=>[esc(x.id),esc(x.name),esc(x.cat),shShopCell(x.shop),shMoney(x.cost),shMoney(x.price),pkBadge(x.status),esc(x.date),x.status==='待提报'?shBtn('styleSubmit','提交供款',x.id):'—']),pg))
 }
 if(n==='选款结果'){
  const list=db.styles.filter(x=>sc.has(x.shop)&&(x.status==='买手选中'||x.status==='未选中'))
  const pg=pkPaged(SH,list)
  return title('选款结果','买手选款结论与备注')+
   pkCard('',pkTable(['供款 ID','款式','店铺','供款价','结论','买手备注'],pg.rows.map(x=>[esc(x.id),esc(x.name),shShopCell(x.shop),shMoney(x.cost),pkBadge(x.status),esc(x.note||'—')]),'暂无选款结论')+pkPager(SH,pg))
 }
 let list=db.launches.filter(x=>sc.has(x.shop))
 if(s.f.st)list=list.filter(x=>x.status===s.f.st)
 const pg=pkPaged(SH,list)
 return title('上新计划','选款通过后排期上新')+
  `<div class="filters toolbar">${pkChips(SH,'st',[['','全部'],['待上新','待上新'],['已上新','已上新'],['延迟','延迟']],s.f.st)}<button class="primary" data-act="pfDo" data-p="${SH}" data-k="launchNew">新建上新计划</button></div>`+
  pkCard('',pkTable(['计划 ID','款式','店铺','上新周','状态','日期','操作'],pg.rows.map(x=>[esc(x.id),esc(x.name),shShopCell(x.shop),esc(x.week),pkBadge(x.status),esc(x.date),x.status!=='已上新'?shBtn('launchDo','标记已上新',x.id):'—']),pg))
}

// —— 商品管理 ——
function shProducts(n,sc){
 const s=shS(),db=sheinDb,q=(s.q||'').trim().toLowerCase()
 if(n==='在线商品'){
  let list=db.products.filter(p=>sc.has(p.shop))
  if(s.f.st)list=list.filter(p=>p.status===s.f.st)
  if(q)list=list.filter(p=>(p.name+p.sku+p.cat).toLowerCase().includes(q))
  const pg=pkPaged(SH,list)
  return title('在线商品','SHEIN 店铺商品 · 半托管商品由商家维护价格与库存')+
   `<div class="filters toolbar">${pkChips(SH,'st',[['','全部'],['在售','在售'],['审核中','审核中'],['下架','下架']],s.f.st)}${pkSearch(SH,'搜索商品 / SKU')}</div>`+
   pkCard('',pkTable(['商品','店铺','售价','库存','状态','操作'],pg.rows.map(p=>[`<b>${esc(p.name)}</b><small class="pkSub">${esc(p.sku)} · ${esc(p.cat)}</small>`,shShopCell(p.shop)+' '+shModeTag(p.shop),shMoney(p.price),pkNum(p.stock),pkBadge(p.status),shBtn('prodPrice','改价',p.id)+shBtn('prodStock','改库存',p.id)+(p.status==='下架'?shBtn('prodOn','上架',p.id):p.status==='在售'?shBtn('prodOff','下架',p.id):'')]),pg))
 }
 if(n==='发布记录'){
  let list=db.tasks.filter(t=>sc.has(t.shop))
  if(s.f.st)list=list.filter(t=>t.status===s.f.st)
  const pg=pkPaged(SH,list)
  return title('发布记录','上新发布任务 · 处理中 / 成功 / 失败 / 待核实')+
   `<div class="filters toolbar">${pkChips(SH,'st',[['','全部'],['处理中','处理中'],['成功','成功'],['失败','失败'],['待核实','待核实']],s.f.st)}</div>`+
   pkCard('',pkTable(['任务 ID','商品','店铺','状态','提交人','提交时间','失败原因','操作'],pg.rows.map(t=>[esc(t.id),esc(t.name),shShopCell(t.shop),pkBadge(t.status),esc(t.submittedBy),esc(t.submittedAt),t.failReason?esc(t.failReason)+(t.errorCode?`<small class="pkSub">错误码 ${esc(t.errorCode)}</small>`:''):'—',(t.status==='失败'?shBtn('taskRetry','重新发布',t.id):'')+(t.status==='处理中'||t.status==='待核实'?shBtn('taskQuery','查询结果',t.id):'')||'—']),pg))
 }
 const tab=s.tab||'商品'
 return title('模板管理','SHEIN 本地模板：商品模板引用物流 / 定价模板')+
  `<div class="filters">${['商品','物流','定价'].map(t=>`<button class="${tab===t?'active':''}" data-act="pfTab" data-p="${SH}" data-k="${t}">${t}模板</button>`).join('')}</div>`+
  pkCard('',pkTable(['模板 ID','名称','说明','引用','状态','操作'],db.templates.filter(t=>t.type===tab).map(t=>[esc(t.id),esc(t.name),esc(t.note),t.used+' 次',pkBadge(t.status),shBtn('tplToggle',t.status==='启用'?'停用':'启用',t.id)])))
}

// —— 备货与库存 ——
function shSupply(n,sc){
 const s=shS(),db=sheinDb,q=(s.q||'').trim().toLowerCase()
 if(n==='备货单'){
  let list=db.supplies.filter(x=>sc.has(x.shop))
  if(s.f.st)list=list.filter(x=>x.status===s.f.st)
  if(q)list=list.filter(x=>(x.id+x.name).toLowerCase().includes(q))
  const pg=pkPaged(SH,list)
  return title('备货单','全托管备货单：待确认 → 待发货 → 运输中 → 已入库')+
   `<div class="filters toolbar">${pkChips(SH,'st',[['','全部'],['待确认','待确认'],['待发货','待发货'],['运输中','运输中'],['已入库','已入库'],['已取消','已取消']],s.f.st)}${pkSearch(SH,'搜索备货单 / 商品')}<button class="primary" data-act="pfDo" data-p="${SH}" data-k="supplyNew">新建备货单</button></div>`+
   pkCard('',pkTable(['备货单号','商品','店铺','数量','目的仓','状态','创建日期','操作'],pg.rows.map(x=>[esc(x.id),`<b>${esc(x.name)}</b><small class="pkSub">${esc(x.sku)}</small>`,shShopCell(x.shop),pkNum(x.qty),esc(x.wh),pkBadge(x.status),esc(x.date),(['待确认','待发货','运输中'].includes(x.status)?shBtn('supplyNext',{'待确认':'确认备货','待发货':'标记发货','运输中':'模拟全量入库'}[x.status],x.id):'')+(x.status==='待确认'?shBtn('supplyCancel','取消',x.id):'')||'—']),pg))
 }
 if(n==='库存'){
  let list=db.stocks.filter(x=>sc.has(x.shop))
  if(q)list=list.filter(x=>(x.name+x.sku).toLowerCase().includes(q))
  const pg=pkPaged(SH,list)
  return title('库存','仓库库存：可售 / 在途 / 锁定')+
   `<div class="filters toolbar">${pkSearch(SH,'搜索商品 / SKU')}</div>`+
   pkCard('',pkTable(['商品','店铺','仓库','可售','在途','锁定','合计'],pg.rows.map(x=>[`<b>${esc(x.name)}</b><small class="pkSub">${esc(x.sku)}</small>`,shShopCell(x.shop),esc(x.warehouse),pkNum(x.available),pkNum(x.inTransit),pkNum(x.locked),pkNum(x.available+x.inTransit)]))+pkPager(SH,pg))
 }
 const pg=pkPaged(SH,db.warehouses.filter(w=>sc.has(w.shop)))
 return title('仓库','平台仓与商家仓 · 截单时间')+
  pkCard('',pkTable(['仓库','店铺','类型','所在区域','截单时间','操作'],pg.rows.map(w=>[esc(w.name),shShopCell(w.shop),pkTag(w.kind,w.kind==='平台仓'?'accent':''),esc(w.region),esc(w.cutoff),shBtn('whCutoff','修改截单时间',w.id)]))+pkPager(SH,pg))
}

// —— 营销活动 ——
function shMarketing(n,sc){
 const s=shS(),db=sheinDb
 if(n==='活动报名'){
  let list=db.activities
  if(s.f.st)list=list.filter(a=>a.status===s.f.st)
  return title('活动报名','SHEIN 平台活动 · 报名商品需按期备货入库')+
   `<div class="filters toolbar">${pkChips(SH,'st',[['','全部'],['可报名','可报名'],['已报名','已报名'],['已结束','已结束']],s.f.st)}</div>`+
   pkCard('',pkTable(['活动 ID','活动名称','生效期','让利要求','状态','说明','操作'],list.map(a=>[esc(a.id),esc(a.name),esc(a.from)+' ~ '+esc(a.to),'≥ '+a.discount+'%',pkBadge(a.status),esc(a.note),a.status==='可报名'?shBtn('actJoin','报名',a.id):'—'])))
 }
 let list=db.reprices.filter(x=>sc.has(x.shop))
 if(s.f.st)list=list.filter(x=>x.status===s.f.st)
 const pg=pkPaged(SH,list)
 return title('调价','平台比价 / 成本变动触发的调价请求')+
  `<div class="filters toolbar">${pkChips(SH,'st',[['','全部'],['待确认','待确认'],['已生效','已生效'],['已拒绝','已拒绝']],s.f.st)}</div>`+
  pkCard('',pkTable(['调价 ID','商品','店铺','原价','调后价','原因','状态','日期','操作'],pg.rows.map(x=>[esc(x.id),esc(x.name),shShopCell(x.shop),shMoney(x.oldPrice),shMoney(x.newPrice),esc(x.reason),pkBadge(x.status),esc(x.date),x.status==='待确认'?shBtn('repriceAccept','接受调价',x.id)+shBtn('repriceReject','拒绝',x.id):'—']),pg))
}

// —— 订单与履约 ——
function shOrders(n,sc){
 const s=shS(),db=sheinDb,q=(s.q||'').trim().toLowerCase()
 const base=db.orders.filter(o=>sc.has(o.shop))
 if(n==='订单'){
  let list=base.filter(o=>!s.f.st||o.status===s.f.st)
  if(q)list=list.filter(o=>(o.id+o.buyer+o.product).toLowerCase().includes(q))
  const pg=pkPaged(SH,list)
  return title('订单','SHEIN 订单（半托管由商家自发货）')+
   `<div class="filters toolbar">${pkChips(SH,'st',[['','全部'],['待发货','待发货'],['待揽收','待揽收'],['已发货','已发货'],['部分退款','部分退款'],['已完成','已完成'],['已退款','已退款']],s.f.st)}${pkSearch(SH,'搜索订单 / 商品')}</div>`+
   pkCard('',pkTable(['订单号','店铺','买家','商品','数量','金额','状态','日期','操作'],pg.rows.map(o=>[esc(o.id),shShopCell(o.shop),esc(o.buyer),esc(o.product),o.qty,shMoney(o.amount),pkBadge(o.status),esc(o.date),pkDetail(SH,'order',o.id,'详情')+pkFulOrderButton(shFlow,o)]),pg))
 }
 if(n==='发货'){
  const list=base.filter(o=>o.status==='待发货'),pg=pkPaged(SH,list)
  return title('发货','待交接订单 · 仅处理卖家可操作的包裹，交接后到订单页模拟揽收')+
   `<div class="filters toolbar"><span class="muted">待发货 ${list.length} 单</span><button class="primary" data-act="pfDo" data-p="${SH}" data-k="ordBulkShip">核对当前页发货</button></div>`+
   pkCard('',pkTable(['订单号','店铺','买家','商品','数量','金额','日期','操作'],pg.rows.map(o=>[esc(o.id),shShopCell(o.shop),esc(o.buyer),esc(o.product),o.qty,shMoney(o.amount),esc(o.date),pkFulOrderButton(shFlow,o)]),pg))
 }
 let list=db.returns.filter(r=>sc.has(r.shop))
 if(s.f.st)list=list.filter(r=>r.status===s.f.st)
 const pg=pkPaged(SH,list)
 return title('退货','SHEIN 退货 / 售后')+
  `<div class="filters toolbar">${pkChips(SH,'st',[['','全部'],['待处理','待处理'],['已同意','已同意'],['已收退件','已收退件'],['已退款','已退款'],['已拒绝','已拒绝']],s.f.st)}</div>`+
  pkCard('',pkTable(['退货 ID','订单号','店铺','商品','原因','金额','状态','日期','操作'],pg.rows.map(r=>[esc(r.id),esc(r.orderId),shShopCell(r.shop),esc(r.product),esc(r.reason),shMoney(r.amount),pkBadge(r.status),esc(r.date),pkFulReturnButtons(shFlow,r)]),pg))
}

// —— 财务对账 ——
function shFinance(n,sc){
 const s=shS(),db=sheinDb
 if(n==='结算'){
  let list=db.settles.filter(x=>sc.has(x.shop))
  if(s.f.st)list=list.filter(x=>x.status===s.f.st)
  const pg=pkPaged(SH,list)
  return title('结算','SHEIN 结算单 · 交易额 / 平台费用 / 净结算')+
   pkKpi([['结算总额',shMoney(pkSum(list,x=>x.gross))],['平台费用',shMoney(pkSum(list,x=>x.fee))],['净结算',shMoney(pkSum(list,x=>x.net))],['待结算',shMoney(pkSum(list.filter(x=>x.status==='待结算'),x=>x.net))]])+
   `<div class="filters toolbar">${pkChips(SH,'st',[['','全部'],['待结算','待结算'],['已结算','已结算'],['已打款','已打款']],s.f.st)}</div>`+
   pkCard('',pkTable(['结算单号','店铺','账期','交易额','平台费用','净结算','状态','操作'],pg.rows.map(x=>[esc(x.id),shShopCell(x.shop),esc(x.period),shMoney(x.gross),shMoney(x.fee),shMoney(x.net),pkBadge(x.status),pkDetail(SH,'settle',x.id,'明细')]),pg))
 }
 if(n==='明细'){
  let list=db.details.filter(x=>sc.has(x.shop))
  if(s.f.kind)list=list.filter(x=>x.kind===s.f.kind)
  const pg=pkPaged(SH,list)
  return title('明细','结算明细 · 货款 / 平台服务费 / 售后扣款 / 上新激励')+
   `<div class="filters toolbar">${pkChips(SH,'kind',[['','全部'],['货款','货款'],['平台服务费','平台服务费'],['售后扣款','售后扣款'],['上新激励','上新激励']],s.f.kind)}</div>`+
   pkCard('',pkTable(['明细 ID','结算单号','店铺','类型','金额','日期'],pg.rows.map(x=>[esc(x.id),esc(x.settleId),shShopCell(x.shop),esc(x.kind),shMoney(x.amount),esc(x.date)]),pg))
 }
 let list=db.recon.filter(x=>sc.has(x.shop))
 if(s.f.st)list=list.filter(x=>x.status===s.f.st)
 const pg=pkPaged(SH,list)
 return title('对账','平台账单与应结差异对账')+
  `<div class="filters toolbar">${pkChips(SH,'st',[['','全部'],['待核销','待核销'],['已核销','已核销']],s.f.st)}</div>`+
  pkCard('',pkTable(['对账 ID','店铺','类型','应结金额','实结金额','差异','状态','日期','操作'],pg.rows.map(x=>[esc(x.id),shShopCell(x.shop),esc(x.type),shMoney(x.expect),shMoney(x.actual),x.expect===x.actual?'0':shMoney(x.actual-x.expect),pkBadge(x.status),esc(x.date),x.status==='待核销'?shBtn('reconDo','核销',x.id):'—']),pg))
}

// —— 详情弹窗 ——
function shDetail(kind,key){
 const db=sheinDb
 if(kind==='order'){const o=pkById(db.orders,key);if(!o)return;return modal('订单详情 · '+esc(o.id),pkKv([['订单号',esc(o.id)],['店铺',shShopCell(o.shop)+' '+shModeTag(o.shop)],['买家',esc(o.buyer)],['商品',esc(o.product)+' × '+o.qty],['金额',shMoney(o.amount)],['状态',pkBadge(o.status)],['下单日期',esc(o.date)],['运单号',esc(o.tracking||'—')]]))}
 if(kind==='settle'){const x=pkById(db.settles,key);if(!x)return;const ds=db.details.filter(d=>d.settleId===x.id);return modal('结算单明细 · '+esc(x.id),pkKv([['结算单号',esc(x.id)],['店铺',shShopCell(x.shop)],['账期',esc(x.period)],['交易额',shMoney(x.gross)],['平台费用（7%）',shMoney(x.fee)],['净结算',shMoney(x.net)],['状态',pkBadge(x.status)]])+pkCard('明细',pkTable(['类型','金额','日期'],ds.map(d=>[esc(d.kind),shMoney(d.amount),esc(d.date)]))))}
}

// —— 写操作 ——
const shFulfillment=o=>{
 const own=shShop(o.shop).mode==='半托管'
 return {label:own?'半托管 · 核对配送':'全托管 · 查看送货单',ship:own,carrier:'',decide:own}
}
const shFlow={db:sheinDb,key:SH_STORE,prefix:SH,shop:shShop,shops:shShops,visible:shInScope,policy:shFulfillment,button:shBtn}

PLAT_DO.shein={
 clearF(){const s=shS();s.q='';s.f={};s.pg=1;render()},
 styleNew(){modal('新建供款',`<div class="pkRow">${shSelF('shGShop','店铺',shScoped().filter(s=>s.mode==='全托管').map(x=>[x.i,x.name]),shScoped().filter(s=>s.mode==='全托管')[0]?.i)}${shInput('shGName','款式名称','例如：法式碎花连衣裙')}${shInput('shGCat','类目','女士服饰')}${shInput('shGCost','供款价 (¥)','58','58','number')}${shInput('shGPrice','建议零售价 (¥)','129','129','number')}</div><div class="actions">${shBtn('styleNewDo','创建供款','','primary')}</div>`,true)},
 styleNewDo(){const shop=+pkVal('shGShop'),name=pkVal('shGName'),cat=pkVal('shGCat')||'女士服饰',cost=+pkVal('shGCost')||0,price=+pkVal('shGPrice')||0;if(!name)return notify('请填写款式名称');if(!(cost>0))return notify('供款价必须大于 0');if(!(price>0))return notify('建议零售价必须大于 0');sheinDb.styles.unshift({id:'SHG-'+String(++sheinDb.seq.style).padStart(3,'0'),shop,name,cat,cost,price,status:'待提报',note:'',date:pkDay(0)});shSave();dialog.close();notify('已创建供款');render()},
 styleSubmit(d){const x=pkById(sheinDb.styles,d.key);if(!x)return;if(x.shop!=null&&!shInScope(x.shop))return notify('对象已不在授权范围');if(x.status!=='待提报')return notify('该供款当前状态：'+x.status);x.status='已提报';shSave();notify('已提交供款 '+x.id+'，等待买手选款');render()},
 launchNew(){modal('新建上新计划',`<div class="pkRow">${shSelF('shUShop','店铺',shScoped().map(x=>[x.i,x.name]),shScoped()[0]?.i)}${shSelF('shUStyle','选款通过款式',sheinDb.styles.filter(x=>x.status==='买手选中').map(x=>[x.name,x.name]))}${shSelF('shUWeek','上新周',['12-15 周','12-22 周','12-29 周'],'12-22 周')}</div><div class="actions">${shBtn('launchNewDo','创建计划','','primary')}</div>`,true)},
 launchNewDo(){const shop=+pkVal('shUShop'),name=pkVal('shUStyle'),week=pkVal('shUWeek')||'12-22 周';if(!name)return notify('请选择选款通过的款式');sheinDb.launches.unshift({id:'SHUP-'+String(++sheinDb.seq.launch).padStart(3,'0'),shop,styleId:(sheinDb.styles.find(x=>x.name===name)||{}).id||'',name,week,status:'待上新',date:pkDay(0)});shSave();dialog.close();notify('已创建上新计划：'+name);render()},
 launchDo(d){const x=pkById(sheinDb.launches,d.key);if(!x)return;if(x.shop!=null&&!shInScope(x.shop))return notify('对象已不在授权范围');if(x.status==='已上新')return notify('该计划已上新');x.status='已上新';shSave();notify('已标记上新：'+x.name);render()},
 prodPrice(d){const p=pkById(sheinDb.products,d.key);if(!p)return;if(p.shop!=null&&!shInScope(p.shop))return notify('对象已不在授权范围');modal('改价 · '+esc(p.name),`<div class="pkRow">${shInput('shPPrice','售价 (¥)','',p.price,'number')}</div><div class="actions">${shBtn('prodPriceDo','提交改价','','primary')}</div>`,true);shS().editKey=p.id},
 prodPriceDo(){const p=pkById(sheinDb.products,shS().editKey);if(!p)return;if(p.shop!=null&&!shInScope(p.shop))return notify('对象已不在授权范围');const v=+pkVal('shPPrice');if(!(v>0))return notify('售价必须大于 0');p.price=v;shSave();dialog.close();notify('已改价：'+p.name+' → '+shMoney(v));render()},
 prodStock(d){const p=pkById(sheinDb.products,d.key);if(!p)return;if(p.shop!=null&&!shInScope(p.shop))return notify('对象已不在授权范围');modal('改库存 · '+esc(p.name),`<div class="pkRow">${shInput('shPStock','可售库存','',p.stock,'number')}</div><div class="actions">${shBtn('prodStockDo','提交库存','','primary')}</div>`,true);shS().editKey=p.id},
 prodStockDo(){const p=pkById(sheinDb.products,shS().editKey);if(!p)return;if(p.shop!=null&&!shInScope(p.shop))return notify('对象已不在授权范围');const raw=pkVal('shPStock'),v=Number(raw);if(!/^\d+$/.test(raw)||!Number.isSafeInteger(v))return notify('库存必须为非负整数');p.stock=v;const st=sheinDb.stocks.find(x=>x.sku===p.sku);if(st)st.available=v;shSave();dialog.close();notify('已更新库存：'+p.name+' → '+v);render()},
 prodOn(d){const p=pkById(sheinDb.products,d.key);if(!p)return;if(p.shop!=null&&!shInScope(p.shop))return notify('对象已不在授权范围');p.status='在售';shSave();notify('已上架 '+p.name);render()},
 prodOff(d){const p=pkById(sheinDb.products,d.key);if(!p)return;if(p.shop!=null&&!shInScope(p.shop))return notify('对象已不在授权范围');p.status='下架';shSave();notify('已下架 '+p.name);render()},
 taskQuery(d){const t=pkById(sheinDb.tasks,d.key);if(!t||!shInScope(t.shop)||!['处理中','待核实'].includes(t.status))return notify('只有当前店铺的处理中或待核实任务可查询');t.status='成功';t.failReason='';t.errorCode='';const p=sheinDb.products.find(x=>x.name===t.name&&x.shop===t.shop);if(p)p.status='在售';shSave();notify('查询结果：'+t.id+' 上新成功');render()},
 taskRetry(d){const t=pkById(sheinDb.tasks,d.key);if(!t||!shInScope(t.shop)||t.errorCode==='RESULT_UNKNOWN')return notify('请先核实店铺和原任务结果');if(t.status!=='失败')return notify('只有「失败」的发布任务可以重新发布');t.status='处理中';t.failReason='';t.errorCode='';t.submittedAt=pkDay(0);shSave();notify('已重新提交发布任务 '+t.id);render()},
 tplToggle(d){const t=pkById(sheinDb.templates,d.key);if(!t)return;if(t.shop!=null&&!shInScope(t.shop))return notify('对象已不在授权范围');t.status=t.status==='启用'?'停用':'启用';shSave();notify('模板 '+t.name+' → '+t.status);render()},
 supplyNew(){const full=shScoped().filter(s=>s.mode==='全托管');if(!full.length)return notify('当前范围没有全托管店铺，无法创建备货单');modal('新建备货单',`<div class="pkRow">${shSelF('shSPShop','店铺',full.map(x=>[x.i,x.name]),full[0].i)}${shSelF('shSPProd','商品',sheinDb.products.filter(p=>shInScope(p.shop)).map(p=>[p.id,p.name+'（'+p.sku+'）']))}${shInput('shSPQty','备货数量','200','200','number')}${shSelF('shSPWh','目的仓',sheinDb.warehouses.filter(w=>w.kind==='平台仓').map(w=>[w.name,w.name]),'US 美东仓（平台仓）')}</div><div class="actions">${shBtn('supplyNewDo','创建备货单','','primary')}</div>`,true)},
 supplyNewDo(){const shop=+pkVal('shSPShop'),pid=pkVal('shSPProd'),qty=Math.round(+pkVal('shSPQty')||0),wh=pkVal('shSPWh')||'US 美东仓（平台仓）';const p=pkById(sheinDb.products,pid);if(!p)return notify('请选择商品');if(!(qty>0))return notify('备货数量必须大于 0');sheinDb.supplies.unshift({id:'SHSP-'+(++sheinDb.seq.supply),shop,name:p.name,sku:p.sku,qty,wh,status:'待确认',date:pkDay(0),tracking:'—'});shSave();dialog.close();notify('已创建备货单，待确认后进入发货');render()},
 supplyNext(d){const x=pkById(sheinDb.supplies,d.key);if(!x||!shInScope(x.shop))return;const next={'待确认':'待发货','待发货':'运输中','运输中':'已入库'}[x.status];if(!next)return notify('备货单 '+x.id+' 当前状态：'+x.status);const patch={status:next}
  if(next==='运输中')patch.tracking='SH-DEMO-'+x.id
  if(next==='已入库')patch.received=x.qty
  if(pkFulCommit(shFlow,[[x,patch]])){notify('备货单 '+x.id+' → '+next+(next==='已入库'?' · 模拟全量签收，可售库存等待仓库同步':''));render()}},
 supplyCancel(d){const x=pkById(sheinDb.supplies,d.key);if(!x)return;if(x.shop!=null&&!shInScope(x.shop))return notify('对象已不在授权范围');if(x.status!=='待确认')return notify('只有「待确认」的备货单可以取消');x.status='已取消';shSave();notify('已取消备货单 '+x.id);render()},
 whCutoff(d){const w=pkById(sheinDb.warehouses,d.key);if(!w)return;if(w.shop!=null&&!shInScope(w.shop))return notify('对象已不在授权范围');modal('修改截单时间 · '+esc(w.name),`<div class="pkRow">${shInput('shWTime','截单时间 (HH:MM)','14:00',w.cutoff)}</div><div class="actions">${shBtn('whCutoffDo','保存','','primary')}</div>`);shS().editKey=w.id},
 whCutoffDo(){const w=pkById(sheinDb.warehouses,shS().editKey);if(!w)return;if(w.shop!=null&&!shInScope(w.shop))return notify('对象已不在授权范围');const t=pkVal('shWTime');if(!/^\d{2}:\d{2}$/.test(t))return notify('请填写 HH:MM 格式的截单时间');w.cutoff=t;shSave();dialog.close();notify('已更新截单时间：'+w.name+' → '+t);render()},
 actJoin(d){const a=pkById(sheinDb.activities,d.key);if(!a)return;if(a.shop!=null&&!shInScope(a.shop))return notify('对象已不在授权范围');modal('报名平台活动 · '+esc(a.name),`<p class="muted">${esc(a.from)} ~ ${esc(a.to)} · 让利要求 ≥ ${a.discount}% · ${esc(a.note)}</p><div class="actions">${shBtn('actJoinDo','确认报名','','primary')}</div>`,true);shS().editKey=a.id},
 actJoinDo(){const a=pkById(sheinDb.activities,shS().editKey);if(!a)return;if(a.shop!=null&&!shInScope(a.shop))return notify('对象已不在授权范围');a.status='已报名';shSave();dialog.close();notify('已报名活动：'+a.name);render()},
 repriceAccept(d){const x=pkById(sheinDb.reprices,d.key);if(!x)return;if(x.shop!=null&&!shInScope(x.shop))return notify('对象已不在授权范围');if(x.status!=='待确认')return notify('该调价请求已处理');x.status='已生效';const p=sheinDb.products.find(y=>y.sku===x.sku);if(p)p.price=x.newPrice;shSave();notify('已接受调价 '+x.id+'：'+x.name+' → '+shMoney(x.newPrice));render()},
 repriceReject(d){const x=pkById(sheinDb.reprices,d.key);if(!x)return;if(x.shop!=null&&!shInScope(x.shop))return notify('对象已不在授权范围');if(x.status!=='待确认')return notify('该调价请求已处理');x.status='已拒绝';shSave();notify('已拒绝调价 '+x.id);render()},
 ...pkFulActions(shFlow),
 reconDo(d){if(roleOf()!=='管理员')return notify('仅管理员可核销');const x=pkById(sheinDb.recon,d.key);if(!x)return;if(x.shop!=null&&!shInScope(x.shop))return notify('对象已不在授权范围');if(x.status!=='待核销')return notify('该对账记录已核销');x.status='已核销';shSave();notify('已核销 '+x.id);render()}
}

function shPage(r){
 const g=r.group,n=r.name,sc=shScope()
 if(g==='经营概览')return shOverview(n,sc)
 if(g==='供款与上新')return shSourcing(n,sc)
 if(g==='商品管理')return shProducts(n,sc)
 if(g==='备货与库存')return shSupply(n,sc)
 if(g==='营销活动')return shMarketing(n,sc)
 if(g==='订单与履约')return shOrders(n,sc)
 if(g==='财务对账')return shFinance(n,sc)
 return empty('页面建设中')
}