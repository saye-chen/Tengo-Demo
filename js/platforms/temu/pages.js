// TEMU 页面模块：经营概览 / 选品与报价 / 商品管理 / 备货与库存 / 订单与履约 / 财务对账
// 托管供货型：全托管走选品提报 → 报价 → 平台核价 → 备货单 → 入库 → 结算；半托管走 上架商品 → 订单发货。
const TM='temu'
const tmS=()=>pkS(TM)
const tmInput=(id,label,ph,val,type)=>`<label>${label}<input id="${id}" type="${type||'text'}" placeholder="${esc(ph||'')}" value="${esc(val??'')}"></label>`
const tmSelF=(id,label,opts,cur)=>`<label>${label}<select id="${id}">${opts.map(o=>{const [v,l]=Array.isArray(o)?o:[o,o];return `<option value="${esc(v)}" ${String(v)===String(cur??'')?'selected':''}>${esc(l)}</option>`}).join('')}</select></label>`
const tmBtn=(cmd,label,key,cls='text')=>`<button class="${cls}" data-act="pfDo" data-p="${TM}" data-k="${cmd}" ${key!==undefined?`data-key="${esc(key)}"`:''}>${label}</button>`
function tmShopCell(i){const s=tmShop(i);return `<div class="store"><i class="c${i%4}">${esc(s.code)}</i>${esc(s.short)}</div>`}
const tmModeTag=i=>pkTag(tmShop(i).mode,tmShop(i).mode==='全托管'?'accent':'')

// —— 经营概览 ——
function tmOverview(n,sc){
 const b=tmBoard()
 if(n==='经营看板'){
  const trend=tmDays7.map(d=>[d,pkSum(temuDb.orders.filter(o=>sc.has(o.shop)&&o.date===d&&o.status!=='已取消'),o=>o.amount)])
  const shops=tmScoped().map(sh=>{const os=temuDb.orders.filter(o=>o.shop===sh.i&&o.status!=='已取消');return [tmShopCell(sh.i)+' '+tmModeTag(sh.i),pkNum(os.length),tmMoney(pkSum(os,o=>o.amount))]})
  return title('经营看板','TEMU 托管供货口径 · 金额 CNY · 全托管看核价与备货，半托管看订单与发货')+
   pkKpi([['供货成交金额',tmMoney(b.gmv),'近 14 天有效订单'],['订单数',pkNum(b.cnt)],['核价通过率',pkPct(b.passRate)],['备货履约率',pkPct(b.stockRate),'已入库 / 有效备货单'],['在售 SKU',b.onSale],['结算净额',tmMoney(b.settle),'待结算 '+tmMoney(b.pending)]])+
   pkCard('近 7 天成交金额',pkChart(trend,0,v=>v===Math.max(...trend.map(x=>x[1]))?'hi':''))+
   pkCard('按店铺',pkTable(['店铺','订单数','成交金额'],shops,'当前范围暂无店铺'))
 }
 if(n==='商品表现'){
  const s=tmS(),q=(s.q||'').trim().toLowerCase()
  const gmv={};temuDb.orders.forEach(o=>{if(!sc.has(o.shop)||o.status==='已取消'||o.status==='已退款')return;const m=gmv[o.productId]||(gmv[o.productId]={qty:0,gmv:0});m.qty+=o.qty;m.gmv+=o.amount})
  let list=temuDb.products.filter(p=>sc.has(p.shop))
  if(s.f.st)list=list.filter(p=>p.status===s.f.st)
  if(q)list=list.filter(p=>(p.name+p.sku+p.cat).toLowerCase().includes(q))
  list=list.slice().sort((a,x)=>(gmv[x.id]?.gmv||0)-(gmv[a.id]?.gmv||0))
  const pg=pkPaged(TM,list)
  return title('商品表现','在售商品销量与库存')+
   `<div class="filters toolbar">${pkChips(TM,'st',[['','全部'],['在售','在售'],['审核中','审核中'],['下架','下架']],s.f.st)}${pkSearch(TM,'搜索商品 / SKU / 类目')}</div>`+
   pkCard('',pkTable(['商品','类目','店铺','售价','库存','销量','成交金额','状态'],pg.rows.map(p=>{const m=gmv[p.id]||{qty:0,gmv:0};return [`<b>${esc(p.name)}</b><small class="pkSub">${esc(p.sku)}</small>`,esc(p.cat),tmShopCell(p.shop)+' '+tmModeTag(p.shop),tmMoney(p.price),pkNum(p.stock),pkNum(m.qty),tmMoney(m.gmv),pkBadge(p.status)]}))+pkPager(TM,pg))
 }
 // 供货与履约概览
 const sup=temuDb.supplies.filter(x=>sc.has(x.shop))
 const bySt=['待确认','待发货','运输中','已入库','已取消'].map(st=>{const l=sup.filter(x=>x.status===st);return [pkBadge(st),l.length,pkNum(pkSum(l,x=>x.qty))]})
 return title('供货与履约概览','备货单流转与核价情况（与备货单 / 核价结果同源）')+
  pkKpi([['有效备货单',sup.filter(x=>x.status!=='已取消').length],['备货件数',pkNum(pkSum(sup,x=>x.qty))],['已入库',sup.filter(x=>x.status==='已入库').length+' 单'],['核价通过率',pkPct(b.passRate)]])+
  pkCard('备货单状态分布',pkTable(['状态','单数','件数'],bySt))
}

// —— 选品与报价 ——
function tmSourcing(n,sc){
 const s=tmS(),db=temuDb,q=(s.q||'').trim().toLowerCase()
 if(n==='选品提报'){
  let list=db.reports.filter(x=>sc.has(x.shop))
  if(s.f.st)list=list.filter(x=>x.status===s.f.st)
  if(q)list=list.filter(x=>(x.name+x.id).toLowerCase().includes(q))
  const pg=pkPaged(TM,list)
  return title('选品提报','全托管选品提报 · 填写供货价后提交给平台买手')+
   `<div class="filters toolbar">${pkChips(TM,'st',[['','全部'],['待提报','待提报'],['已提报','已提报'],['已选中','已选中'],['未选中','未选中']],s.f.st)}${pkSearch(TM,'搜索提报 / 商品')}<button class="primary" data-act="pfDo" data-p="${TM}" data-k="reportNew">新建提报</button></div>`+
   pkCard('',pkTable(['提报 ID','商品','类目','店铺','供货价','建议零售价','状态','日期','操作'],pg.rows.map(x=>[esc(x.id),esc(x.name),esc(x.cat),tmShopCell(x.shop),tmMoney(x.cost),tmMoney(x.suggest),pkBadge(x.status),esc(x.date),x.status==='待提报'?tmBtn('reportSubmit','提交提报',x.id):x.status==='已提报'?tmBtn('quoteNew','发起报价',x.id):'—']),pg))
 }
 if(n==='报价单'){
  let list=db.quotes.filter(x=>sc.has(x.shop))
  if(s.f.st)list=list.filter(x=>x.status===s.f.st)
  if(q)list=list.filter(x=>(x.name+x.id).toLowerCase().includes(q))
  const pg=pkPaged(TM,list)
  return title('报价单','全托管报价单 · 待核价 → 核价中 → 已通过 / 待调价 / 已驳回')+
   `<div class="filters toolbar">${pkChips(TM,'st',[['','全部'],['待核价','待核价'],['核价中','核价中'],['已通过','已通过'],['待调价','待调价'],['已驳回','已驳回']],s.f.st)}${pkSearch(TM,'搜索报价单 / 商品')}</div>`+
   pkCard('',pkTable(['报价单号','商品','店铺','SKU 数','我方报价','平台目标价','状态','日期','操作'],pg.rows.map(x=>[esc(x.id),esc(x.name),tmShopCell(x.shop),x.skuCount,tmMoney(x.quote),x.target?tmMoney(x.target):'—',pkBadge(x.status),esc(x.date),x.status==='待核价'?tmBtn('quoteSubmit','提交核价',x.id):'—']),pg))
 }
 if(n==='核价结果'){
  let list=db.quotes.filter(x=>sc.has(x.shop)&&x.status!=='待核价')
  if(s.f.st)list=list.filter(x=>x.status===s.f.st)
  const pg=pkPaged(TM,list)
  return title('核价结果','平台核价结论 · 待调价可一键接受目标价')+
   `<div class="filters toolbar">${pkChips(TM,'st',[['','全部'],['核价中','核价中'],['已通过','已通过'],['待调价','待调价'],['已驳回','已驳回']],s.f.st)}</div>`+
   pkCard('',pkTable(['报价单号','商品','店铺','我方报价','平台目标价','差额','结论','日期','操作'],pg.rows.map(x=>[esc(x.id),esc(x.name),tmShopCell(x.shop),tmMoney(x.quote),x.target?tmMoney(x.target):'—',x.target?tmMoney(x.target-x.quote):'—',pkBadge(x.status),esc(x.date),x.status==='核价中'?tmBtn('quoteEval','获取核价结果',x.id):x.status==='待调价'?tmBtn('quoteAccept','接受目标价',x.id):'—']),pg))
 }
 // 活动报名
 let list=db.activities
 if(s.f.st)list=list.filter(a=>a.status===s.f.st)
 return title('活动报名','平台活动（全托管由平台核价后统一让利）')+
  `<div class="filters toolbar">${pkChips(TM,'st',[['','全部'],['可报名','可报名'],['已报名','已报名'],['已结束','已结束']],s.f.st)}</div>`+
  pkCard('',pkTable(['活动 ID','活动名称','生效期','让利要求','状态','说明','操作'],list.map(a=>[esc(a.id),esc(a.name),esc(a.from)+' ~ '+esc(a.to),a.discount?('≥ '+a.discount+'%'):'—',pkBadge(a.status),esc(a.note),a.status==='可报名'?tmBtn('actJoin','报名',a.id):'—'])))
}

// —— 商品管理 ——
function tmProducts(n,sc){
 const s=tmS(),db=temuDb,q=(s.q||'').trim().toLowerCase()
 if(n==='上架商品'){
  let list=db.products.filter(p=>sc.has(p.shop))
  if(s.f.st)list=list.filter(p=>p.status===s.f.st)
  if(q)list=list.filter(p=>(p.name+p.sku+p.cat).toLowerCase().includes(q))
  const pg=pkPaged(TM,list)
  return title('上架商品','半托管上架商品 · 改价 / 改库存 / 上下架')+
   `<div class="filters toolbar">${pkChips(TM,'st',[['','全部'],['在售','在售'],['审核中','审核中'],['下架','下架']],s.f.st)}${pkSearch(TM,'搜索商品 / SKU')}</div>`+
   pkCard('',pkTable(['商品','店铺','售价','库存','状态','操作'],pg.rows.map(p=>[`<b>${esc(p.name)}</b><small class="pkSub">${esc(p.sku)} · ${esc(p.cat)}</small>`,tmShopCell(p.shop)+' '+tmModeTag(p.shop),tmMoney(p.price),pkNum(p.stock),pkBadge(p.status),tmBtn('prodPrice','改价',p.id)+tmBtn('prodStock','改库存',p.id)+(p.status==='下架'?tmBtn('prodOn','上架',p.id):p.status==='在售'?tmBtn('prodOff','下架',p.id):'')]),pg))
 }
 if(n==='发布记录'){
  let list=db.tasks.filter(t=>sc.has(t.shop))
  if(s.f.st)list=list.filter(t=>t.status===s.f.st)
  const pg=pkPaged(TM,list)
  return title('发布记录','上架发布任务 · 处理中 / 成功 / 失败 / 待核实')+
   `<div class="filters toolbar">${pkChips(TM,'st',[['','全部'],['处理中','处理中'],['成功','成功'],['失败','失败'],['待核实','待核实']],s.f.st)}</div>`+
   pkCard('',pkTable(['任务 ID','商品','店铺','状态','提交人','提交时间','失败原因','操作'],pg.rows.map(t=>[esc(t.id),esc(t.name),tmShopCell(t.shop),pkBadge(t.status),esc(t.submittedBy),esc(t.submittedAt),t.failReason?esc(t.failReason)+(t.errorCode?`<small class="pkSub">错误码 ${esc(t.errorCode)}</small>`:''):'—',(t.status==='失败'?tmBtn('taskRetry','重新发布',t.id):'')+(t.status==='处理中'||t.status==='待核实'?tmBtn('taskQuery','查询结果',t.id):'')||'—']),pg))
 }
 const tab=s.tab||'商品'
 return title('模板管理','TEMU 本地模板：商品模板引用物流 / 定价模板')+
  `<div class="filters">${['商品','物流','定价'].map(t=>`<button class="${tab===t?'active':''}" data-act="pfTab" data-p="${TM}" data-k="${t}">${t}模板</button>`).join('')}</div>`+
  pkCard('',pkTable(['模板 ID','名称','说明','引用','状态','操作'],db.templates.filter(t=>t.type===tab).map(t=>[esc(t.id),esc(t.name),esc(t.note),t.used+' 次',pkBadge(t.status),tmBtn('tplToggle',t.status==='启用'?'停用':'启用',t.id)])))
}

// —— 备货与库存 ——
function tmSupply(n,sc){
 const s=tmS(),db=temuDb,q=(s.q||'').trim().toLowerCase()
 if(n==='备货单'){
  let list=db.supplies.filter(x=>sc.has(x.shop))
  if(s.f.st)list=list.filter(x=>x.status===s.f.st)
  if(q)list=list.filter(x=>(x.id+x.name).toLowerCase().includes(q))
  const pg=pkPaged(TM,list)
  return title('备货单','全托管备货单：待确认 → 待发货 → 运输中 → 已入库')+
   `<div class="filters toolbar">${pkChips(TM,'st',[['','全部'],['待确认','待确认'],['待发货','待发货'],['运输中','运输中'],['已入库','已入库'],['已取消','已取消']],s.f.st)}${pkSearch(TM,'搜索备货单 / 商品')}<button class="primary" data-act="pfDo" data-p="${TM}" data-k="supplyNew">新建备货单</button></div>`+
   pkCard('',pkTable(['备货单号','商品','店铺','数量','目的仓','状态','创建日期','操作'],pg.rows.map(x=>[esc(x.id),`<b>${esc(x.name)}</b><small class="pkSub">${esc(x.sku)}</small>`,tmShopCell(x.shop),pkNum(x.qty),esc(x.wh),pkBadge(x.status),esc(x.date),(['待确认','待发货','运输中'].includes(x.status)?tmBtn('supplyNext',{'待确认':'确认备货','待发货':'标记发货','运输中':'模拟全量入库'}[x.status],x.id):'')+(x.status==='待确认'?tmBtn('supplyCancel','取消',x.id):'')||'—']),pg))
 }
 if(n==='库存'){
  let list=db.stocks.filter(x=>sc.has(x.shop))
  if(q)list=list.filter(x=>(x.name+x.sku).toLowerCase().includes(q))
  const pg=pkPaged(TM,list)
  return title('库存','仓库库存：可售 / 在途 / 锁定')+
   `<div class="filters toolbar">${pkSearch(TM,'搜索商品 / SKU')}</div>`+
   pkCard('',pkTable(['商品','店铺','仓库','可售','在途','锁定','合计'],pg.rows.map(x=>[`<b>${esc(x.name)}</b><small class="pkSub">${esc(x.sku)}</small>`,tmShopCell(x.shop),esc(x.warehouse),pkNum(x.available),pkNum(x.inTransit),pkNum(x.locked),pkNum(x.available+x.inTransit)]))+pkPager(TM,pg))
 }
 // 仓库
 const pg=pkPaged(TM,db.warehouses.filter(w=>sc.has(w.shop)))
 return title('仓库','平台仓与商家仓 · 截单时间')+
  pkCard('',pkTable(['仓库','店铺','类型','所在区域','截单时间','操作'],pg.rows.map(w=>[esc(w.name),tmShopCell(w.shop),pkTag(w.kind,w.kind==='平台仓'?'accent':''),esc(w.region),esc(w.cutoff),tmBtn('whCutoff','修改截单时间',w.id)]))+pkPager(TM,pg))
}

// —— 订单与履约 ——
function tmOrders(n,sc){
 const s=tmS(),db=temuDb,q=(s.q||'').trim().toLowerCase()
 const base=db.orders.filter(o=>sc.has(o.shop))
 if(n==='订单'){
  let list=base.filter(o=>!s.f.st||o.status===s.f.st)
  if(q)list=list.filter(o=>(o.id+o.buyer+o.product).toLowerCase().includes(q))
  const pg=pkPaged(TM,list)
  return title('订单','TEMU 订单（半托管由商家自发货）')+
   `<div class="filters toolbar">${pkChips(TM,'st',[['','全部'],['待发货','待发货'],['待揽收','待揽收'],['已发货','已发货'],['部分退款','部分退款'],['已完成','已完成'],['已退款','已退款']],s.f.st)}${pkSearch(TM,'搜索订单 / 商品')}</div>`+
   pkCard('',pkTable(['订单号','店铺','买家','商品','数量','金额','状态','日期','操作'],pg.rows.map(o=>[esc(o.id),tmShopCell(o.shop),esc(o.buyer),esc(o.product),o.qty,tmMoney(o.amount),pkBadge(o.status),esc(o.date),pkDetail(TM,'order',o.id,'详情')+pkFulOrderButton(tmFlow,o)]),pg))
 }
 if(n==='发货'){
  const list=base.filter(o=>o.status==='待发货'),pg=pkPaged(TM,list)
  return title('发货','待交接订单 · 仅处理卖家可操作的包裹，交接后到订单页模拟揽收')+
   `<div class="filters toolbar"><span class="muted">待发货 ${list.length} 单</span><button class="primary" data-act="pfDo" data-p="${TM}" data-k="ordBulkShip">核对当前页发货</button></div>`+
   pkCard('',pkTable(['订单号','店铺','买家','商品','数量','金额','日期','操作'],pg.rows.map(o=>[esc(o.id),tmShopCell(o.shop),esc(o.buyer),esc(o.product),o.qty,tmMoney(o.amount),esc(o.date),pkFulOrderButton(tmFlow,o)]),pg))
 }
 let list=db.returns.filter(r=>sc.has(r.shop))
 if(s.f.st)list=list.filter(r=>r.status===s.f.st)
 const pg=pkPaged(TM,list)
 return title('退货','TEMU 退货 / 售后')+
  `<div class="filters toolbar">${pkChips(TM,'st',[['','全部'],['待处理','待处理'],['已同意','已同意'],['已收退件','已收退件'],['已退款','已退款'],['已拒绝','已拒绝']],s.f.st)}</div>`+
  pkCard('',pkTable(['退货 ID','订单号','店铺','商品','原因','金额','状态','日期','操作'],pg.rows.map(r=>[esc(r.id),esc(r.orderId),tmShopCell(r.shop),esc(r.product),esc(r.reason),tmMoney(r.amount),pkBadge(r.status),esc(r.date),pkFulReturnButtons(tmFlow,r)]),pg))
}

// —— 财务对账 ——
function tmFinance(n,sc){
 const s=tmS(),db=temuDb
 if(n==='结算单'){
  let list=db.settles.filter(x=>sc.has(x.shop))
  if(s.f.st)list=list.filter(x=>x.status===s.f.st)
  const pg=pkPaged(TM,list)
  return title('结算单','TEMU 结算单 · 交易额 / 平台费用 / 净结算')+
   pkKpi([['结算总额',tmMoney(pkSum(list,x=>x.gross))],['平台费用',tmMoney(pkSum(list,x=>x.fee))],['净结算',tmMoney(pkSum(list,x=>x.net))],['待结算',tmMoney(pkSum(list.filter(x=>x.status==='待结算'),x=>x.net))]])+
   `<div class="filters toolbar">${pkChips(TM,'st',[['','全部'],['待结算','待结算'],['已结算','已结算'],['已打款','已打款']],s.f.st)}</div>`+
   pkCard('',pkTable(['结算单号','店铺','账期','交易额','平台费用','净结算','状态','操作'],pg.rows.map(x=>[esc(x.id),tmShopCell(x.shop),esc(x.period),tmMoney(x.gross),tmMoney(x.fee),tmMoney(x.net),pkBadge(x.status),pkDetail(TM,'settle',x.id,'明细')]),pg))
 }
 if(n==='明细'){
  let list=db.details.filter(x=>sc.has(x.shop))
  if(s.f.kind)list=list.filter(x=>x.kind===s.f.kind)
  const pg=pkPaged(TM,list)
  return title('明细','结算明细 · 货款 / 平台服务费 / 售后扣款 / 运费补贴')+
   `<div class="filters toolbar">${pkChips(TM,'kind',[['','全部'],['货款','货款'],['平台服务费','平台服务费'],['售后扣款','售后扣款'],['运费补贴','运费补贴']],s.f.kind)}</div>`+
   pkCard('',pkTable(['明细 ID','结算单号','店铺','类型','金额','日期'],pg.rows.map(x=>[esc(x.id),esc(x.settleId),tmShopCell(x.shop),esc(x.kind),tmMoney(x.amount),esc(x.date)]),pg))
 }
 let list=db.recon.filter(x=>sc.has(x.shop))
 if(s.f.st)list=list.filter(x=>x.status===s.f.st)
 const pg=pkPaged(TM,list)
 return title('对账','平台账单与应结差异对账')+
  `<div class="filters toolbar">${pkChips(TM,'st',[['','全部'],['待核销','待核销'],['已核销','已核销']],s.f.st)}</div>`+
  pkCard('',pkTable(['对账 ID','店铺','类型','应结金额','实结金额','差异','状态','日期','操作'],pg.rows.map(x=>[esc(x.id),tmShopCell(x.shop),esc(x.type),tmMoney(x.expect),tmMoney(x.actual),x.expect===x.actual?'0':tmMoney(x.actual-x.expect),pkBadge(x.status),esc(x.date),x.status==='待核销'?tmBtn('reconDo','核销',x.id):'—']),pg))
}

// —— 详情弹窗 ——
function tmDetail(kind,key){
 const db=temuDb
 if(kind==='order'){const o=pkById(db.orders,key);if(!o)return;return modal('订单详情 · '+esc(o.id),pkKv([['订单号',esc(o.id)],['店铺',tmShopCell(o.shop)+' '+tmModeTag(o.shop)],['买家',esc(o.buyer)],['商品',esc(o.product)+' × '+o.qty],['金额',tmMoney(o.amount)],['状态',pkBadge(o.status)],['下单日期',esc(o.date)],['运单号',esc(o.tracking||'—')]]))}
 if(kind==='settle'){const x=pkById(db.settles,key);if(!x)return;const ds=db.details.filter(d=>d.settleId===x.id);return modal('结算单明细 · '+esc(x.id),pkKv([['结算单号',esc(x.id)],['店铺',tmShopCell(x.shop)],['账期',esc(x.period)],['交易额',tmMoney(x.gross)],['平台费用（6%）',tmMoney(x.fee)],['净结算',tmMoney(x.net)],['状态',pkBadge(x.status)]])+pkCard('明细',pkTable(['类型','金额','日期'],ds.map(d=>[esc(d.kind),tmMoney(d.amount),esc(d.date)]))))}
}

// —— 写操作 ——
const tmFulfillment=o=>{
 const own=tmShop(o.shop).mode==='半托管'
 return {label:own?'半托管 · 海外仓交接':'全托管 · 平台履约，查看备货单',ship:own,carrier:'',decide:own}
}
const tmFlow={db:temuDb,key:TM_STORE,prefix:TM,shop:tmShop,shops:tmShops,visible:tmInScope,policy:tmFulfillment,button:tmBtn}

PLAT_DO.temu={
 clearF(){const s=tmS();s.q='';s.f={};s.pg=1;render()},
 reportNew(){modal('新建选品提报',`<div class="pkRow">${tmSelF('tmRShop','店铺',tmScoped().filter(s=>s.mode==='全托管').map(x=>[x.i,x.name]),tmScoped().filter(s=>s.mode==='全托管')[0]?.i)}${tmInput('tmRName','商品名称','例如：便携折叠收纳箱 60L')}${tmInput('tmRCat','类目','家居收纳')}${tmInput('tmRCost','供货价 (¥)','35','35','number')}${tmInput('tmRSug','建议零售价 (¥)','79','79','number')}</div><div class="actions">${tmBtn('reportNewDo','创建提报','','primary')}</div>`,true)},
 reportNewDo(){const shop=+pkVal('tmRShop'),name=pkVal('tmRName'),cat=pkVal('tmRCat')||'家居日用',cost=+pkVal('tmRCost')||0,sug=+pkVal('tmRSug')||0;if(!name)return notify('请填写商品名称');if(!(cost>0))return notify('供货价必须大于 0');if(!(sug>0))return notify('建议零售价必须大于 0');temuDb.reports.unshift({id:'TMS-'+String(++temuDb.seq.report).padStart(3,'0'),shop,name,cat,cost,suggest:sug,status:'待提报',date:pkDay(0)});tmSave();dialog.close();notify('已创建选品提报');render()},
 reportSubmit(d){const x=pkById(temuDb.reports,d.key);if(!x)return;if(x.shop!=null&&!tmInScope(x.shop))return notify('对象已不在授权范围');if(x.status!=='待提报')return notify('该提报当前状态：'+x.status);x.status='已提报';tmSave();notify('已提交提报 '+x.id+'，等待平台买手选品');render()},
 quoteNew(d){const r=pkById(temuDb.reports,d.key);if(!r)return;if(r.shop!=null&&!tmInScope(r.shop))return notify('对象已不在授权范围');if(r.status!=='已提报')return notify('只有「已提报」的选品可以发起报价');temuDb.quotes.unshift({id:'TMQ-'+String(++temuDb.seq.quote).padStart(3,'0'),shop:r.shop,name:r.name,skuCount:1,quote:r.cost,target:0,status:'待核价',date:pkDay(0)});tmSave();notify('已为「'+r.name+'」创建报价单，等待提交核价');render()},
 quoteSubmit(d){const x=pkById(temuDb.quotes,d.key);if(!x)return;if(x.shop!=null&&!tmInScope(x.shop))return notify('对象已不在授权范围');if(x.status!=='待核价')return notify('该报价单当前状态：'+x.status);x.status='核价中';tmSave();notify('报价单 '+x.id+' 已提交平台核价');render()},
 quoteEval(d){const x=pkById(temuDb.quotes,d.key);if(!x)return;if(x.shop!=null&&!tmInScope(x.shop))return notify('对象已不在授权范围');if(x.status!=='核价中')return notify('该报价单不在核价中');const target=Math.round(x.quote*(0.9+pkRand(x.id.length+temuDb.quotes.length)*0.2)*10)/10;x.target=target;x.status=target>=x.quote?'已通过':target>=x.quote*0.9?'待调价':'已驳回';tmSave();notify('核价结果：'+x.id+' → '+x.status+'（平台目标价 '+tmMoney(target)+'）');render()},
 quoteAccept(d){const x=pkById(temuDb.quotes,d.key);if(!x)return;if(x.shop!=null&&!tmInScope(x.shop))return notify('对象已不在授权范围');if(x.status!=='待调价')return notify('只有「待调价」的报价单可以接受目标价');x.quote=x.target;x.status='已通过';tmSave();notify('已接受目标价，报价单 '+x.id+' 通过核价（供货价 '+tmMoney(x.quote)+'）');render()},
 actJoin(d){const a=pkById(temuDb.activities,d.key);if(!a)return;if(a.shop!=null&&!tmInScope(a.shop))return notify('对象已不在授权范围');modal('报名平台活动 · '+esc(a.name),`<p class="muted">${esc(a.from)} ~ ${esc(a.to)} · 让利要求 ≥ ${a.discount}% · ${esc(a.note)}</p><div class="actions">${tmBtn('actJoinDo','确认报名','','primary')}</div>`,true);tmS().editKey=a.id},
 actJoinDo(){const a=pkById(temuDb.activities,tmS().editKey);if(!a)return;if(a.shop!=null&&!tmInScope(a.shop))return notify('对象已不在授权范围');a.status='已报名';tmSave();dialog.close();notify('已报名活动：'+a.name);render()},
 prodPrice(d){const p=pkById(temuDb.products,d.key);if(!p)return;if(p.shop!=null&&!tmInScope(p.shop))return notify('对象已不在授权范围');modal('改价 · '+esc(p.name),`<div class="pkRow">${tmInput('tmPPrice','售价 (¥)','',p.price,'number')}</div><div class="actions">${tmBtn('prodPriceDo','提交改价','','primary')}</div>`,true);tmS().editKey=p.id},
 prodPriceDo(){const p=pkById(temuDb.products,tmS().editKey);if(!p)return;if(p.shop!=null&&!tmInScope(p.shop))return notify('对象已不在授权范围');const v=+pkVal('tmPPrice');if(!(v>0))return notify('售价必须大于 0');p.price=v;tmSave();dialog.close();notify('已改价：'+p.name+' → '+tmMoney(v));render()},
 prodStock(d){const p=pkById(temuDb.products,d.key);if(!p)return;if(p.shop!=null&&!tmInScope(p.shop))return notify('对象已不在授权范围');modal('改库存 · '+esc(p.name),`<div class="pkRow">${tmInput('tmPStock','可售库存','',p.stock,'number')}</div><div class="actions">${tmBtn('prodStockDo','提交库存','','primary')}</div>`,true);tmS().editKey=p.id},
 prodStockDo(){const p=pkById(temuDb.products,tmS().editKey);if(!p)return;if(p.shop!=null&&!tmInScope(p.shop))return notify('对象已不在授权范围');const raw=pkVal('tmPStock'),v=Number(raw);if(!/^\d+$/.test(raw)||!Number.isSafeInteger(v))return notify('库存必须为非负整数');p.stock=v;const st=temuDb.stocks.find(x=>x.sku===p.sku);if(st)st.available=v;tmSave();dialog.close();notify('已更新库存：'+p.name+' → '+v);render()},
 prodOn(d){const p=pkById(temuDb.products,d.key);if(!p)return;if(p.shop!=null&&!tmInScope(p.shop))return notify('对象已不在授权范围');p.status='在售';tmSave();notify('已上架 '+p.name);render()},
 prodOff(d){const p=pkById(temuDb.products,d.key);if(!p)return;if(p.shop!=null&&!tmInScope(p.shop))return notify('对象已不在授权范围');p.status='下架';tmSave();notify('已下架 '+p.name);render()},
 taskQuery(d){const t=pkById(temuDb.tasks,d.key);if(!t||!tmInScope(t.shop)||!['处理中','待核实'].includes(t.status))return notify('只有当前店铺的处理中或待核实任务可查询');t.status='成功';t.failReason='';t.errorCode='';const p=temuDb.products.find(x=>x.name===t.name&&x.shop===t.shop);if(p)p.status='在售';tmSave();notify('查询结果：'+t.id+' 上架成功');render()},
 taskRetry(d){const t=pkById(temuDb.tasks,d.key);if(!t||!tmInScope(t.shop)||t.errorCode==='RESULT_UNKNOWN')return notify('请先核实店铺和原任务结果');if(t.status!=='失败')return notify('只有「失败」的发布任务可以重新发布');t.status='处理中';t.failReason='';t.errorCode='';t.submittedAt=pkDay(0);tmSave();notify('已重新提交发布任务 '+t.id);render()},
 tplToggle(d){const t=pkById(temuDb.templates,d.key);if(!t)return;if(t.shop!=null&&!tmInScope(t.shop))return notify('对象已不在授权范围');t.status=t.status==='启用'?'停用':'启用';tmSave();notify('模板 '+t.name+' → '+t.status);render()},
 supplyNew(){const full=tmScoped().filter(s=>s.mode==='全托管');if(!full.length)return notify('当前范围没有全托管店铺，无法创建备货单');modal('新建备货单',`<div class="pkRow">${tmSelF('tmSPShop','店铺',full.map(x=>[x.i,x.name]),full[0].i)}${tmSelF('tmSPProd','商品',temuDb.products.filter(p=>tmInScope(p.shop)).map(p=>[p.id,p.name+'（'+p.sku+'）']))}${tmInput('tmSPQty','备货数量','200','200','number')}${tmSelF('tmSPWh','目的仓',temuDb.warehouses.filter(w=>w.kind==='平台仓').map(w=>[w.name,w.name]),'US 美西仓（平台仓）')}</div><div class="actions">${tmBtn('supplyNewDo','创建备货单','','primary')}</div>`,true)},
 supplyNewDo(){const shop=+pkVal('tmSPShop'),pid=pkVal('tmSPProd'),qty=Math.round(+pkVal('tmSPQty')||0),wh=pkVal('tmSPWh')||'US 美西仓（平台仓）';const p=pkById(temuDb.products,pid);if(!p)return notify('请选择商品');if(!(qty>0))return notify('备货数量必须大于 0');temuDb.supplies.unshift({id:'TMSP-'+(++temuDb.seq.supply),shop,name:p.name,sku:p.sku,qty,wh,status:'待确认',date:pkDay(0),tracking:'—'});tmSave();dialog.close();notify('已创建备货单，待确认后进入发货');render()},
 supplyNext(d){const x=pkById(temuDb.supplies,d.key);if(!x||!tmInScope(x.shop))return;const next={'待确认':'待发货','待发货':'运输中','运输中':'已入库'}[x.status];if(!next)return notify('备货单 '+x.id+' 当前状态：'+x.status);const patch={status:next}
  if(next==='运输中')patch.tracking='TM-DEMO-'+x.id
  if(next==='已入库')patch.received=x.qty
  if(pkFulCommit(tmFlow,[[x,patch]])){notify('备货单 '+x.id+' → '+next+(next==='已入库'?' · 模拟全量签收，可售库存等待仓库同步':''));render()}},
 supplyCancel(d){const x=pkById(temuDb.supplies,d.key);if(!x)return;if(x.shop!=null&&!tmInScope(x.shop))return notify('对象已不在授权范围');if(x.status!=='待确认')return notify('只有「待确认」的备货单可以取消');x.status='已取消';tmSave();notify('已取消备货单 '+x.id);render()},
 whCutoff(d){const w=pkById(temuDb.warehouses,d.key);if(!w)return;if(w.shop!=null&&!tmInScope(w.shop))return notify('对象已不在授权范围');modal('修改截单时间 · '+esc(w.name),`<div class="pkRow">${tmInput('tmWTime','截单时间 (HH:MM)','14:00',w.cutoff)}</div><div class="actions">${tmBtn('whCutoffDo','保存','','primary')}</div>`);tmS().editKey=w.id},
 whCutoffDo(){const w=pkById(temuDb.warehouses,tmS().editKey);if(!w)return;if(w.shop!=null&&!tmInScope(w.shop))return notify('对象已不在授权范围');const t=pkVal('tmWTime');if(!/^\d{2}:\d{2}$/.test(t))return notify('请填写 HH:MM 格式的截单时间');w.cutoff=t;tmSave();dialog.close();notify('已更新截单时间：'+w.name+' → '+t);render()},
 ...pkFulActions(tmFlow),
 reconDo(d){if(roleOf()!=='管理员')return notify('仅管理员可核销');const x=pkById(temuDb.recon,d.key);if(!x)return;if(x.shop!=null&&!tmInScope(x.shop))return notify('对象已不在授权范围');if(x.status!=='待核销')return notify('该对账记录已核销');x.status='已核销';tmSave();notify('已核销 '+x.id);render()}
}

function tmPage(r){
 const g=r.group,n=r.name,sc=tmScope()
 if(g==='经营概览')return tmOverview(n,sc)
 if(g==='选品与报价')return tmSourcing(n,sc)
 if(g==='商品管理')return tmProducts(n,sc)
 if(g==='备货与库存')return tmSupply(n,sc)
 if(g==='订单与履约')return tmOrders(n,sc)
 if(g==='财务对账')return tmFinance(n,sc)
 return empty('页面建设中')
}