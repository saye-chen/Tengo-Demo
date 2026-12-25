// 本地快照 12/16 14:00。新增未付款、取消样本独立于经营报表。
const orderViews={
 我的订单:['全部','待发货','取消申请','运输中','已完成','待付款','已取消'],
 批量发货:shipping,
 物流追踪:['全部物流','待揽收','运输中','物流异常','已签收'],
 售后管理:['待处理','争议处理','售后记录']
}
function shDispatchSummary(){
 const pkgs=orders.filter(o=>!ordDisabled(o)&&ordStatus(o)==='待发货').flatMap(ordPackages)
 return {count:pkgs.filter(o=>stage(o)===shipping[0]).length,unit:'包',label:'待安排出货',route:'订单管理/批量发货'}
}
const ordBtn=(label,key,cls='text')=>btn(label,'ord',key,cls)
// 列表分页 / 排序 / 下单日筛选 / 跨页勾选（勾选按包裹号存 Set，翻页、切 tab 不丢）
let ordSize=12,ordSort='',ordDay='',ordPicked=new Set(),ordRankSize=5
const ordPageSizes=[12,24,50],ordRankSizes=[5,10,20]
// 拆包后的子包裹号带 -2 后缀，序号统一取主订单号后 4 位，避免 NaN。
const ordIndex=o=>Number(String(o.parent||o.number).slice(-4))
const ordDate=o=>'12/'+o.number.slice(6,8)
const ordReason=o=>['商品破损','与描述不符','缺少配件'][ordIndex(o)%3]
const ordCase=o=>o.after?(db.orderCases?.[o.number]||'待处理'):''
const ordExtra=stores.flatMap(shop=>['待付款','已取消'].map((status,i)=>({
 shop,status,number:'SP261216'+String(shop.i+1).padStart(2,'0')+(9901+i),product:products[i].name,amount:89+i*10
})))
const ordPackages=o=>!o.parent&&o.status==='待发货'&&(ordIndex(o)===5||db.unitSplits?.[o.number])?[o,{...o,parent:o.number,number:o.number+'-2'}]:[o]
const ordSN=o=>o.parent||o.number
const ordCode=o=>'PK'+ordSN(o).slice(2)+(o.parent?'B':'A')
const ordTrack=o=>ordMeta(o).tracking||'SPX'+o.number.slice(2)
const ordReturn=o=>'RT'+o.number.slice(2)
const ordAmount=o=>o.amount-(ordIndex(o)%2?10:0)
// 为不同仓库队列提供初始样本。用户操作优先于种子状态。
const ordSeedStep=o=>o.status==='待发货'?({6:shipping[1],7:shipping[2],8:shipping[3],10:shipping[1],11:shipping[1]}[ordIndex(o)]||shipping[0]):shipping[0]
const ordMeta=o=>db.parcelMeta?.[o.number]||(o.status==='待发货'&&!db.steps[o.number]&&ordSeedStep(o)!==shipping[0]?{
 scan:false,method:'SPX 自寄',doc:({10:'FAILED',11:'PROCESSING'})[ordIndex(o)]||'READY'
}:{})
const ordScanned=o=>stage(o)===shipping[3]&&ordMeta(o).scan!==false
function ordStatus(o){
 if(db.sellerCancel?.[ordSN(o)]&&odQty(o)===0)return '已取消'
 if(o.status!=='待发货')return o.status
 if(db.cancelDecision?.[o.number]==='accept')return '已取消'
 if(ordIndex(o)===3&&!db.cancelDecision?.[o.number]&&stage(o)===shipping[0])return '取消申请'
 if(ordPackages(o).every(ordScanned))return '运输中'
 return '待发货'
}
// 页面中文状态与 Shopee 订单状态码对照：已安排出货（PROCESSED）但未揽收仍归在「待发货」。
function ordStatusEn(o){
 const st=ordStatus(o)
 if(st==='待付款')return 'UNPAID'
 if(st==='已取消')return 'CANCELLED'
 if(st==='取消申请')return 'IN_CANCEL'
 if(st==='已完成')return 'COMPLETED'
 if(st==='运输中')return 'SHIPPED'
 return stage(o)===shipping[0]?'READY_TO_SHIP':'PROCESSED'
}
const ordDeadline=o=>ordIndex({number:ordSN(o)})%4===1?'12/16 18:00':'12/17 18:00'
const ordUrgent=o=>ordDeadline(o).startsWith('12/16')&&ordStatus(o)==='待发货'
function ordTransit(o){
 if(ordStatus(o)==='已取消')return ''
 if(o.status==='已完成')return '已签收'
 if(o.status==='运输中')return ordIndex(o)%17===1?'物流异常':'运输中'
 if(o.status!=='待发货'||stage(o)===shipping[0])return ''
 return ordScanned(o)?'运输中':'待揽收'
}
const ordDoc=o=>ordMeta(o).doc||'READY'
const ordDocLabel={READY:'待打印面单',FAILED:'面单失败',PROCESSING:'面单生成中'}
function ordStep(o){
 if(stage(o)===shipping[1])return ordDocLabel[ordDoc(o)]
 if(stage(o)===shipping[3])return ordScanned(o)?'已揽收':'已交接 · 待扫描'
 return stage(o)
}
function ordLabel(o,name){
 if(name==='售后管理')return ordCase(o)
 if(name==='物流追踪')return ordTransit(o)
 if(name==='批量发货')return o.status==='待发货'&&!['取消申请','已取消'].includes(ordStatus(o))?stage(o):''
 return ordStatus(o)
}
const ordOps=['安排出货','模拟打印面单','确认交接','模拟揽收回传']
const ordAction=o=>stage(o)===shipping[1]&&ordDoc(o)!=='READY'?(ordDoc(o)==='FAILED'?'重试面单':'查询面单'):ordOps[shipping.indexOf(stage(o))]
const ordDisabled=o=>db.disabled.includes(o.shop.i)
const ordSku=o=>'TG-'+String(Math.max(0,products.findIndex(p=>p.name===o.product))+1).padStart(3,'0')
const ordScenes={
 我的订单:['订单','按订单查看付款与履约进度，优先处理今日到期和取消申请。'],
 批量发货:['包裹','按包裹处理出货。交接后仍需等待承运商扫描。'],
 物流追踪:['包裹','逐包查看运输节点，跟进派送失败与交接后未揽收的包裹。'],
 售后管理:['售后单','按卖家响应期限处理退款申请，跟踪争议结果。']
}
function ordBadge(mark,warn){
 const tone=['物流异常','面单失败'].includes(mark)?'danger':warn?'warn':['待安排出货','运输中','待打印面单','面单生成中','待揽收','已交接 · 待扫描'].includes(mark)?'blue':['已取消','待付款'].includes(mark)?'muted':''
 return `<span class="status ordStatus ${tone}">${mark}</span>`
}
// 订单商品行：SKU / 规格取自在售店铺商品（model_sku / model_name），取不到时回退为通用 SKU。
function odLine(o){
 const pi=Math.max(0,products.findIndex(p=>p.name===o.product)),p=products[pi]||products[0]
 const items=orderSeedItems.filter(x=>x.shopIdx===o.shop.i)
 const si=items.find(x=>x.name===o.product&&x.status!=='下架')||items.find(x=>x.sourceProduct===pi)||items.find(x=>x.name===o.product)
 const models=(si&&si.models)||[],m=models[ordIndex(o)%(models.length||1)]||{}
 return {p:pi,product:p,sku:m.sku||ordSku(o),label:m.label&&m.label!=='默认'?m.label:'',itemId:si?si.itemId:null,modelId:m.modelId??null}
}
// 订单金额按件均摊：商品原价 − 卖家优惠券 + 买家支付运费 = 订单总额（买家实付）。
const odShipFee=o=>({MY:5,PH:3,TH:4,SG:6,VN:2})[o.shop.code]||0
function odBill(o){
 const orig=odOriginal(o),left=odQty(o),qty=left||orig
 const disc=ordIndex(o)%3===0?3:0,ship=odShipFee(o),goods=o.amount-ship+disc
 const unit=goods/orig,cancel=o.amount*(orig-left)/orig
 return {orig,qty,disc,ship,goods,unit,cancel,paid:o.amount-cancel}
}
function odFees(o){
 const row=finLedger().bySn[ordSN(o)]
 if(row&&odQty(o)===odOriginal(o))return {refund:row.refund,settle:row.escrow,comm:row.comm,txn:row.txn,svc:row.svc,fees:row.fees,cost:row.goods,shipCost:row.ship,ads:row.ads,profit:row.escrow-row.goods-row.ads}
 const b=odBill(o),li=odLine(o),meta=siteMeta[o.shop.code]||{comm:.1,ship:8}
 const refund=ordCase(o)==='售后记录'?Math.min(ordAmount(o),b.paid):0
 const net=b.paid-refund,comm=net*meta.comm,txn=net*platformRates.txn,svc=net*platformRates.service
 const cost=(products[li.p]?.cost||0)*odQty(o),shipCost=odQty(o)?meta.ship:0
 const settle=net-comm-txn-svc-shipCost
 return {refund,settle,comm,txn,svc,fees:comm+txn+svc,cost,shipCost,profit:settle-cost}
}
function odBuyerInfo(o){
 const k=o.shop.code,d=ordIndex(o)
 const names={MY:['Aisha Rahman','Daniel Lim'],PH:['Maria Santos','Jomar Cruz'],TH:['Nok Siriporn','Anan Chai'],SG:['Mei Ling Tan','Wei Jie Ong'],VN:['Linh Nguyen','Minh Tran']}[k]||['Buyer']
 const name=names[d%names.length]
 const area={MY:'雪兰莪 · 八打灵再也 47300',PH:'马尼拉 · 奎松市 1100',TH:'曼谷 · 挽那区 10260',SG:'新加坡 · 勿洛 460123',VN:'胡志明市 · 第一郡 700000'}[k]||'—'
 const phone={MY:'+60 12-••• 4821',PH:'+63 917-••• 2048',TH:'+66 89-••• 5127',SG:'+65 9••• 3321',VN:'+84 90-••• 7712'}[k]||'—'
 const hh=8+d%12,mm=(d*7)%60,hm=(h,m)=>String(h).padStart(2,'0')+':'+String(m).padStart(2,'0')
 return {
  user:k.toLowerCase()+'_'+name.split(' ')[0].toLowerCase(),name,phone,area,
  pay:odCod(o)?'货到付款（COD）':['ShopeePay','信用卡 / 借记卡','银行转账'][d%3],
  created:ordDate(o)+' '+hm(hh,mm),paidAt:ordDate(o)+' '+hm(hh,Math.min(59,mm+2)),
  msg:['请尽快发货，谢谢！','帮忙检查一下外观，谢谢','礼物用，请不要放价格单','',''][d%5]
 }
}
const odLogisticsEn=x=>{
 const t=ordTransit(x)
 if(t==='已签收')return 'LOGISTICS_DELIVERED'
 if(t==='运输中')return 'LOGISTICS_PICKUP_DONE'
 if(t==='物流异常')return 'LOGISTICS_DELIVERY_FAILED'
 if(t==='待揽收')return 'LOGISTICS_REQUEST_CREATED'
 const d=ordDoc(x)
 return d==='READY'?'LOGISTICS_READY':d==='PROCESSING'?'LOGISTICS_REQUEST_CREATED':'LOGISTICS_REQUEST_FAILED'
}
const odChannel={dropoff:'网点自寄（Dropoff）',pickup:'上门揽收（Pickup）',non_integrated:'非集成物流（Non-integrated）'}
// 页面进度条：与 Shopee 履约节点一致（付款 → 安排出货 → 面单 → 交接 → 揽收 → 运输 → 签收）。
function odProgress(o){
 const st=ordStatus(o),s=stage(o)
 if(st==='已取消')return null
 const flow=['下单','付款','安排出货','面单打印','仓库交接','揽收','运输','签收']
 let done=1
 if(st==='待付款')done=1
 else if(st==='取消申请')done=2
 else if(st==='待发货')done=[2,3,4,5][shipping.indexOf(s)]??2
 else if(st==='运输中')done=6
 else if(st==='已完成')done=8
 return {flow,done}
}
function ordPageNums(page,pages){
 const out=[]
 for(let i=1;i<=pages;i++){
  if(i===1||i===pages||Math.abs(i-page)<=2)out.push(i)
  else if(out[out.length-1]!=='…')out.push('…')
 }
 return out
}
const ordPgBtn=(label,key,disabled)=>`<button class="text" data-act="ord" data-key="${key}" ${disabled?'disabled':''}>${label}</button>`
let orderPage={}
function transactions(name){
 if(name==='订单总览')return ordOverview()
 const choices=orderViews[name],tab=choices.includes(state.tab)?state.tab:choices[0]
 const shops=scoped(),scope=current.id+shops.map(s=>s.i).join(',')
 if(orderPage.scope!==scope||ordJump){orderPage={scope,q:'',filter:ordJump?.filter||''};ordPicked=new Set();ordSort='';ordDay='';state.page=1}
 ordJump=null
 const v=orderPage,ship=name==='批量发货',track=name==='物流追踪',after=name==='售后管理',pack=ship||track
 const source=orders.concat(ordExtra).filter(o=>shops.includes(o.shop))
 const all=(pack?source.flatMap(ordPackages):source).filter(o=>ordLabel(o,name))
 const filters=after?{'今日需响应':o=>ordCase(o)==='待处理'&&ordIndex(o)%2,'仅退款':o=>ordIndex(o)%2,'退货退款':o=>!(ordIndex(o)%2)}:
 track?{'待跟进':o=>ordTransit(o)==='物流异常'&&!db.orderFollow?.[o.number],'交接未扫描':o=>stage(o)===shipping[3]&&!ordScanned(o)}:
 {'今日到期':ordUrgent,...(ship?{'面单异常':o=>stage(o)===shipping[1]&&ordDoc(o)==='FAILED'}:{'有售后':o=>o.after,'多包裹':o=>ordPackages(o).length>1})}
 const matches=(o,q)=>[o.number,o.product,o.shop.name,db.orderNotes?.[ordSN(o)]||'',ordSku(o),o.after?ordReturn(o):'',...(pack?[o]:ordPackages(o)).flatMap(x=>[ordCode(x),ordTransit(x)?ordTrack(x):''])].join(' ').toLowerCase().includes(q.toLowerCase())
 Object.assign(v,{source:all,matches})
 const match=all.filter(o=>(!v.filter||filters[v.filter]?.(o))&&(!(name==='我的订单'&&ordDay)||ordDate(o)===ordDay)&&matches(o,v.q))
 const by=t=>match.filter(o=>t.startsWith('全部')||ordLabel(o,name)===t)
 // 我的订单：买家取消申请（暂停出货、需响应）→ 今日到期 → 其他待发货 → 其余；批量发货按今日到期优先；物流追踪异常优先；售后今日需响应优先。
 const rank=o=>after?ordIndex(o)%2:track?Number(ordTransit(o)==='物流异常'):ship?Number(ordUrgent(o)):(ordStatus(o)==='取消申请'?3:ordUrgent(o)?2:ordStatus(o)==='待发货'?1:0)
 const cmp={
  date:(a,b)=>ordDate(b).localeCompare(ordDate(a))||rank(b)-rank(a),
  amount:(a,b)=>b.amount-a.amount||rank(b)-rank(a),
  due:(a,b)=>ordDeadline(a).localeCompare(ordDeadline(b))||ordCode(a).localeCompare(ordCode(b)),
  shop:(a,b)=>a.shop.i-b.shop.i||rank(b)-rank(a),
  carrier:(a,b)=>String(ordMeta(a).carrier||'SPX Express').localeCompare(String(ordMeta(b).carrier||'SPX Express'))||rank(b)-rank(a)
 }
 const rows=by(tab).sort(cmp[ordSort]||((a,b)=>rank(b)-rank(a)))
 const pages=Math.max(1,Math.ceil(rows.length/ordSize)),page=Math.max(1,Math.min(state.page,pages));state.page=page
 const visible=rows.slice((page-1)*ordSize,page*ordSize),batch=ship&&tab!==shipping[3]
 const pickable=batch?all.filter(o=>stage(o)===tab&&!ordDisabled(o)&&(tab!==shipping[1]||ordDoc(o)==='READY')):[]
 const pickedN=pickable.filter(x=>ordPicked.has(x.number)).length
 Object.assign(v,{name,tab,visible,page,pages,pack,rows,pickable})
 const tiles=choices.map(t=>`<button data-tab="${t}" aria-pressed="${tab===t}" class="${tab===t?'on':''}"><span>${t}<strong>${by(t).length.toLocaleString()}</strong></span></button>`).join('')
 const check=(id,checked,disabled=false)=>`<input type="checkbox" aria-label="${id||'全选本页可操作包裹'}" data-oc="${id}" ${checked?'checked':''} ${disabled?'disabled':''}>`
 const blocked=o=>ordDisabled(o)||(tab===shipping[1]&&ordDoc(o)!=='READY')
 const body=visible.map(o=>{
  const n=o.number,p=products.find(p=>p.name===o.product),label=ordLabel(o,name),off=ordDisabled(o),li=odLine(o)
  const pkg=ordPackages(o),multi=!pack&&pkg.length>1
  const info=after?(label==='待处理'?(ordIndex(o)%2?'<b class="ordRisk">今日 18:00</b>':'12/17 18:00'):label==='争议处理'?'等待平台裁决':'已确认退款'):
   track?(label==='物流异常'?(db.orderFollow?.[n]?'已跟进 · 等待反馈':'派送失败 · 待跟进'):label==='运输中'?(o.status==='待发货'?'承运商已揽收':'已离开分拨中心'):label==='已签收'?'买家已签收':ordStep(o)):
   label==='取消申请'?'买家申请 · 暂停出货':label==='待付款'?(db.orderRemind?.[ordSN(o)]?'已提醒付款 · 待买家付款':'等待买家付款'):label==='已取消'?(db.sellerCancel?.[ordSN(o)]?'卖家已取消':'已关闭'):''
  const sub=db.sellerCancel?.[ordSN(o)]&&!pack?(odQty(o)?'部分取消 · 剩 '+odQty(o)+' 件':'卖家已取消'):off?'店铺待授权':after?ordReason(o):track?esc(ordMeta(o).carrier||'SPX Express'):ship?esc(ordMeta(o).method?.split(' · ')[0]||'SPX Express'):o.after?'售后 · '+ordCase(o):multi?pkg.filter(ordScanned).length+'/2 包裹已揽收':label==='待发货'?ordStep(o):''
  const primary=after?ordReturn(o):track?esc(ordTrack(o)):ship?ordCode(o):n
  const secondary=track?ordCode(o)+' · '+ordSN(o):pack||after?ordSN(o):ordDate(o)+' · '+o.shop.code+(db.orderNotes?.[ordSN(o)]?' · 有备注':'')
  const mark=ship?ordStep(o):label
  const infoCell=info||((ship?tab!==shipping[3]:label==='待发货')?`<span class="${ordUrgent(o)?'ordRisk':''}">${ordDeadline(o)} 前发货</span>`:ordTransit(o)||'—')
  // 每种状态都对应可执行操作：取消申请→处理；待发货→按当前出货阶段（安排出货 / 打印面单 / 确认交接 / 揽收回传）；待付款→提醒付款；运输中异常→跟进；其余→详情。
  const ops=after?(label==='待处理'?[['处理','detail:'+n]]:[['详情','detail:'+n]]):
   track?(label==='物流异常'&&!db.orderFollow?.[n]?[['跟进','follow:'+n]]:[['轨迹','detail:'+n]]):
   ship?(tab===shipping[3]?[['详情','detail:'+n]]:[[ordAction(o),'ship:'+n]]):
   label==='取消申请'?[['处理','detail:'+n]]:
   label==='待发货'?[[ordAction(o),'ship:'+n]]:
   label==='待付款'?[['提醒付款','remind:'+n]]:
   label==='运输中'?(ordTransit(o)==='物流异常'&&!db.orderFollow?.[n]?[['跟进','follow:'+n]]:[['轨迹','detail:'+n]]):
   [['详情','detail:'+n]]
  return [...(batch?[check(n,ordPicked.has(n),blocked(o))]:[]),ordBtn(primary,'detail:'+n)+`<small>${secondary}</small>`,
   `<div class="ordProduct"><i>${icon(p.icon,19)}</i><div>${esc(o.product)}${!pack&&odQty(o)>1?' × '+odQty(o):''}<small>${esc(li.sku)}${li.label?' · '+esc(li.label):''} · ${esc(o.shop.name)}</small></div></div>`,
   after?money(ordAmount(o))+'<small>'+(ordIndex(o)%2?'仅退款':'退货退款')+'</small>':pack?o.shop.code+' · '+(o.parent?'包裹 2/2':ordPackages(o).length>1?'包裹 1/2':'单包裹')+' · '+odPackQty(o)+' 件':money(odQty(o)?odValue(o):o.amount),
   ordBadge(mark,['物流异常','待处理','待交接','待发货','争议处理','取消申请','面单失败'].includes(mark))+`<small>${sub}</small>`,infoCell,'<div class="odRowActions">'+ops.map(([l,k])=>ordBtn(l,k)).join('')+(!pack&&!after&&!off&&odCanCancel(o)?ordBtn('取消订单','seller:'+n,'odCancelLink'):'')+'</div>']
 })
 const sortOpts=after?[['','默认（今日需响应优先）'],['amount','申请金额从高到低']]
  :track?[['','默认（异常优先）'],['carrier','按承运商']]
  :ship?[['','默认（今日到期优先）'],['due','截止时间最近优先'],['shop','按店铺']]
  :[['','默认（待处理优先）'],['date','下单日从新到旧'],['amount','订单金额从高到低']]
 const sortSel=`<select class="ordSel" aria-label="排序方式" data-ordsel="sort">${sortOpts.map(([k,l])=>`<option value="${k}" ${ordSort===k?'selected':''}>${l}</option>`).join('')}</select>`
 const daySel=name==='我的订单'?`<select class="ordSel" aria-label="下单日" data-ordsel="day"><option value="">全部下单日</option>${['12/16','12/15','12/14'].map(d=>`<option ${ordDay===d?'selected':''}>${d}</option>`).join('')}</select>`:''
 const pager=`<div class="ordPager">${ordPgBtn('上一页','prev',page<=1)}${ordPageNums(page,pages).map(p=>p==='…'?'<i class="ordDots">…</i>':p===page?`<span class="ordPgOn" aria-current="page">${p}</span>`:ordPgBtn(p,'ordPg:'+p)).join('')}${ordPgBtn('下一页','next',page>=pages)}</div>
 <form id="ordGoForm"><input inputmode="numeric" aria-label="跳转页码" value="${page}"><button>跳转</button></form>`
 const batchBar=batch?`<span class="ordPicked">已选 ${pickedN} 件${pickedN?' '+ordBtn('清除','clearPick','ordChip'):''}</span><button class="primary" data-act="ord" data-key="batch" id="ordBatch" ${pickedN?'':'disabled'}>${ordOps[shipping.indexOf(tab)]} (${pickedN})</button>`:''
 return title(current.public?'公共订单管理':name,ordScenes[name][1],`<div class="actions">${ordBtn('API 范围','api')+ordBtn('操作记录','logs')}</div>`)+
 `<div class="ordTiles ${choices.length===7?'ordSeven':''}">${tiles}</div><article class="card ordList"><div class="ordTools"><form id="ordSearch">${icon('Search',16)}<input aria-label="搜索订单" placeholder="订单 / 包裹 / 运单 / 售后号 / SKU" value="${esc(v.q)}"><button>查询</button></form>
 ${Object.entries(filters).map(([k,f])=>ordBtn(k+' '+all.filter(x=>f(x)&&(k!=='今日到期'||!ship||stage(x)===(tab===shipping[3]?shipping[0]:tab))).length,'filter:'+k,v.filter===k?'primary':'ordChip')).join('')}
 ${v.q||v.filter||ordDay?ordBtn('重置','reset'):''}<span class="ordCount">共 ${rows.length} ${pack?'件':'单'}</span>${sortSel}${daySel}${batchBar}${ordBtn('导出 CSV','ordExport','ordChip')}</div>
 ${body.length?table([...(batch?[check('',pickedN>0&&visible.filter(x=>pickable.includes(x)).every(x=>ordPicked.has(x.number)))]:[]),after?'售后 / 订单':track?'运单 / 订单':ship?'包裹 / 订单':'订单 / 下单日','商品 / 店铺',after?'申请金额':pack?'站点 / 包裹':'订单金额',ship?'出货进度':'状态',after?'响应期限':track?'最新动态':'履约信息','操作'],body):empty('当前条件下暂无记录'+ordBtn('查看全部','reset'))}
 <div class="ordFoot"><span class="ordSnap">演示快照 · 12/16 14:00 北京时间 · 第 ${page} / ${pages} 页 · 每页 <select class="ordSel" aria-label="每页条数" data-ordsel="size">${ordPageSizes.map(s=>`<option ${ordSize===s?'selected':''}>${s}</option>`).join('')}</select> 条</span>${pager}</div></article>`
}
function ordExportCsv(name,rows){
 if(!rows.length)return notify('当前筛选条件下没有可导出的记录')
 const q=x=>'"'+String(x??'').replace(/"/g,'""')+'"'
 const head=name==='批量发货'?['包裹号','订单号','店铺','站点','商品','SKU','包裹状态','面单','寄件方式','出货截止','物流单号']
  :name==='物流追踪'?['运单号','包裹号','订单号','店铺','站点','商品','SKU','物流状态','最新动态']
  :name==='售后管理'?['售后单号','订单号','店铺','商品','SKU','售后类型','申请金额(CNY)','状态','原因']
  :['订单号','下单日','店铺','站点','商品','SKU','数量','订单金额(CNY)','状态','履约信息']
 const line=o=>{
  const li=odLine(o),st=ordStatus(o),pk=ordPackages(o)
  if(name==='批量发货')return [ordCode(o),ordSN(o),o.shop.name,o.shop.code,o.product,li.sku,ordStep(o),ordDoc(o),ordMeta(o).method||'SPX Express',ordDeadline(o),ordMeta(o).tracking||ordTrack(o)]
  if(name==='物流追踪')return [ordTrack(o),ordCode(o),ordSN(o),o.shop.name,o.shop.code,o.product,li.sku,ordTransit(o),ordTransit(o)==='物流异常'?'派送失败 · 待跟进':ordMeta(o).carrier||'SPX Express']
  if(name==='售后管理')return [ordReturn(o),ordSN(o),o.shop.name,o.product,li.sku,ordIndex(o)%2?'仅退款':'退货退款',ordAmount(o).toFixed(2),ordCase(o),ordReason(o)]
  return [ordSN(o),ordDate(o),o.shop.name,o.shop.code,o.product,li.sku,odQty(o),(odQty(o)?odValue(o):o.amount).toFixed(2),st,st==='待发货'?ordStep(o):ordTransit(o)||ordCase(o)||'']
 }
 const blob=new Blob(['\ufeff'+[head,...rows.map(line)].map(r=>r.map(q).join(',')).join('\n')],{type:'text/csv;charset=utf-8'})
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='Tengo-'+name+'-20261216.csv'
 document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
 notify('已导出 '+rows.length+' 条记录（CSV）')
}
document.addEventListener('submit',e=>{
 if(e.target.id==='ordGoForm'){e.preventDefault();state.page=Math.max(1,+e.target.querySelector('input').value||1);return render()}
 if(e.target.id!=='ordSearch')return
 e.preventDefault()
 const q=e.target.querySelector('input').value.trim()
 orderPage.q=q
 state.page=1
 if(q){
  const v=orderPage,choices=orderViews[v.name]
  v.filter=''
  state.tab=choices[0].startsWith('全部')?'':choices.find(t=>v.source.some(o=>v.matches(o,q)&&ordLabel(o,v.name)===t))||''
 }
 render()
})
document.addEventListener('click',e=>{
 if(e.target.closest('#ordSearch button'))e.stopPropagation()
},true)
// 切换订单列表 tab 时清除筛选，避免「面单异常」「交接未扫描」等筛选残留到其他 tab 后出现空列表。
document.addEventListener('click',e=>{
 const t=e.target.closest&&e.target.closest('.ordTiles button')
 if(t&&'tab' in t.dataset&&orderPage.filter)orderPage.filter=''
},true)
// 排序 / 下单日 / 每页条数下拉：变更即重绘，页码回到第 1 页。
document.addEventListener('change',e=>{
 const k=e.target.dataset&&e.target.dataset.ordsel
 if(!k)return
 if(k==='sort')ordSort=e.target.value
 if(k==='day')ordDay=e.target.value
 if(k==='size'){ordSize=+e.target.value;state.page=1}
 if(k==='ranksize'){ordRankSize=+e.target.value;ordRankPg=1}
 render()
})
// 批量发货勾选：按包裹号记在 ordPicked（跨页保留）；表头全选只作用于当前页可操作包裹。
document.addEventListener('change',e=>{
 if(!e.target.matches('[data-oc]'))return
 const boxes=[...document.querySelectorAll('.ordList [data-oc]')].filter(b=>!b.disabled),master=boxes.shift()
 if(e.target===master)boxes.forEach(b=>{b.checked=master.checked;master.checked?ordPicked.add(b.dataset.oc):ordPicked.delete(b.dataset.oc)})
 else e.target.checked?ordPicked.add(e.target.dataset.oc):ordPicked.delete(e.target.dataset.oc)
 if(master){const on=boxes.filter(b=>b.checked).length;master.checked=boxes.length>0&&on===boxes.length;master.indeterminate=on>0&&on<boxes.length}
 const v=orderPage,n=(v.pickable||[]).filter(x=>ordPicked.has(x.number)).length
 const b=$('#ordBatch');if(b){b.disabled=!n;b.textContent=ordOps[shipping.indexOf(v.tab)]+' ('+n+')'}
 const c=$('.ordPicked');if(c&&v.pack)c.innerHTML='已选 '+n+' 件'+(n?' <button class="ordChip" data-act="ord" data-key="clearPick">清除</button>':'')
})
function orderApi(){
 const docs=[
  ['查单与分包','order',94,'get_order_list get_order_detail get_package_detail split_order','按订单查包裹列表与发货期限；一单多包按 package_number 区分。'],
  ['取消订单','order',94,'cancel_order handle_buyer_cancellation','卖家取消仅在安排出货（READY_TO_SHIP）前可调用：待发货、待付款订单可取消；OUT_OF_STOCK 必带 item_list，部分取消用 partial_cancel_item_list；买家取消申请（IN_CANCEL）单独响应 ACCEPT / REJECT。'],
  ['出货与面单','logistics',95,'get_shipping_parameter ship_order create_shipping_document get_shipping_document_result get_shipping_document_data_info','Shopee 发货链路：get_shipping_parameter 读取可用寄件方式（pickup / dropoff / non_integrated）→ ship_order 安排出货（订单转 PROCESSED）→ create_shipping_document 生成面单 → get_shipping_document_result 轮询（PROCESSING / READY / FAILED）→ 下载打印面单。'],
  ['交接与物流追踪','logistics',95,'get_tracking_number get_tracking_info','Dropoff 须在出货期限内交寄网点扫描，Pickup 等待快递员上门揽收，Non-integrated 回填承运商与运单号；仓库交接只是内部动作，揽收和派送取承运商轨迹（LOGISTICS_PICKUP_DONE → LOGISTICS_DELIVERED）。'],
  ['退款与举证','returns',102,'get_return_list get_return_detail get_available_solution confirm accept_offer offer dispute get_return_dispute_reason','仅退款走 get_available_solution → confirm；退货退款走 offer / accept_offer；争议走 get_return_dispute_reason → dispute。']
 ]
 modal('Shopee Open Platform · 订单接口',`<p>点击接口名查看官方文档。页面使用本地数据，未调用卖家接口。</p>`+docs.map(([scene,group,module,names,desc])=>`<section class="ordApi"><b>${scene}</b><small>${desc}</small>${names.split(' ').map(n=>`<a target="_blank" rel="noopener" href="https://open.shopee.com/documents/v2/v2.${group}.${n}?module=${module}&type=1">${group}.${n} ↗</a>`).join('')}</section>`).join('')+'<p>拟接入链路还包括面单参数与下载（get_shipping_document_parameter / get_shipping_document_data_info）、举证上传 upload_proof / query_proof、取消争议 cancel_dispute。可用范围以店铺授权和站点回包为准。</p>',true)
}
function orderDetail(o){
 const n=o.number,v=orderPage,st=ordStatus(o),cs=ordCase(o),en=ordStatusEn(o)
 const parcels=v.pack?[o]:ordPackages(o)
 const li=odLine(o),b=odBill(o),fee=odFees(o),buyer=odBuyerInfo(o),cur=siteCurrency[o.shop.code],meta=siteMeta[o.shop.code]||{comm:.1}
 const topShip=st==='待发货'?parcels.find(x=>!ordScanned(x)):null
 const primary=[],rest=[]
 if(st==='待付款')primary.push(ordBtn('提醒买家付款','remind:'+n,'primary'))
 if(topShip)primary.push(ordBtn(ordAction(topShip),'ship:'+topShip.number,'primary'))
 if(st==='取消申请'){rest.push(ordBtn('拒绝取消','reject:'+n));primary.push(ordBtn('同意取消','accept:'+n,'primary'))}
 if(cs==='待处理'){rest.push(ordBtn('提交争议','dispute:'+n));primary.push(ordBtn('核对退款 '+money(ordAmount(o)),'refund:'+n,'primary'))}
 if(!v.pack&&odMaySplit(o)&&roleOf()!=='只读')rest.push(ordBtn('按件拆包','split:'+n))
 if(!v.pack&&odCanCancel(o))rest.push(ordBtn('卖家取消订单','seller:'+n,'odCancelLink'))
 rest.push(ordBtn('导出订单明细','csv:'+n))
 const actions=[...primary,...rest]
 const prog=odProgress(o)
 const progress=prog?`<section class="odSection"><h4>订单进度 <small>${en}</small></h4><div class="odSteps">${prog.flow.map((f,i)=>`<span class="${i<prog.done?'done':i===prog.done?'now':''}">${f}</span>`).join('')}</div></section>`:''
 const itemRows=table(['商品','规格 / SKU','单价','数量','小计'],[[
  `<div class="ordProduct"><i>${icon((products[li.p]||{}).icon,19)}</i><div>${esc(o.product)}<small>${esc((products[li.p]||{}).category||'')}</small></div></div>`,
  (li.label?`<b>${esc(li.label)}</b><small>${esc(li.sku)}</small>`:`<b>${esc(li.sku)}</b>`)+`<small>item_id ${li.itemId??'—'} · model_id ${li.modelId??'—'}</small>`,
  money(b.unit)+`<small>${fmtCur(cnyToLocal(b.unit,o.shop.code),cur)}</small>`,
  `${b.qty} 件`+(b.qty!==b.orig?`<small>原 ${b.orig} 件</small>`:''),
  money(b.unit*b.qty)+`<small>${fmtCur(cnyToLocal(b.unit*b.qty,o.shop.code),cur)}</small>`
 ]])
 const bill=[['商品原价合计',money(b.goods)],...(b.disc?[['卖家优惠券','−'+money(b.disc)]]:[]),['买家支付运费','+'+money(b.ship)],['<b>订单总额（买家实付）</b>','<b>'+money(o.amount)+'</b>'],
  ...(b.cancel?[['取消 / 退款金额','−'+money(b.cancel)]]:[]),...(fee.refund?[['退款扣减（账面）','−'+money(fee.refund)]]:[]),
  ['订单结算金额（含待结算）',money(fee.settle)],['平台佣金（'+pct(meta.comm)+'）','−'+money(fee.comm)],['交易手续费（'+pct(platformRates.txn)+'）','−'+money(fee.txn)],['服务费（'+pct(platformRates.service)+'）','−'+money(fee.svc)],
  ['采购成本（分摊估算）','−'+money(fee.cost)],['物流履约费（估算）','−'+money(fee.shipCost)],...(fee.ads!=null?[['广告分摊','−'+money(fee.ads)]]:[]),['<b>预估利润</b>','<b class="'+(fee.profit<0?'ordRisk':'')+'">'+money(fee.profit)+'</b>']]
 const billHtml=`<section class="odSection"><div class="between"><h4>金额明细</h4>${finLedger().bySn[ordSN(o)]?btn(b.cancel?'查看原始入账 · 取消待同步':'查看收入明细','finOrderDetail',ordSN(o)):''}<small>汇总按 ${state.currency} 展示，单价与小计附 ${cur} 站点币种折算 · 费用按站点费率与采购成本估算，非平台结算单</small></div><div class="odBill">${bill.map(([k,val])=>`<div><span>${k}</span><b>${val}</b></div>`).join('')}</div></section>`
 const lines=parcels.map(x=>{
  const t=ordTransit(x),m=ordMeta(x),steps=[],buttons=[]
  if(t)steps.push(ordDate(x)+' · 已安排出货 · '+(m.method||'SPX 自寄'))
  if(x.status==='待发货'&&shipping.indexOf(stage(x))>=2)steps.push(m.tracking?'使用第三方物流面单':'面单已打印'+(m.print?' · '+m.print:''))
  if(stage(x)===shipping[3])steps.push('仓库已交接'+(m.handoff?' · '+m.handoff:''))
  if(t&&t!=='待揽收')steps.push(ordDate(x)+' · 承运商已揽收')
  if(x.status!=='待发货'&&t)steps.push(t==='物流异常'?'12/16 11:20 · 派送失败，请联系承运商':t==='已签收'?'12/15 16:30 · 买家已签收':'12/16 08:40 · 已离开分拨中心')
  if(db.orderFollow?.[x.number])steps.push(typeof db.orderFollow[x.number]==='string'?db.orderFollow[x.number]:'已联系承运商 · 等待反馈')
  if(t==='物流异常'&&!db.orderFollow?.[x.number])buttons.push(ordBtn('记录物流跟进','follow:'+x.number,'primary'))
  if(st==='待发货'&&!ordScanned(x)&&(!topShip||x.number!==topShip.number))buttons.push(ordBtn(ordAction(x),'ship:'+x.number,'primary'))
  if(!m.tracking&&x.status==='待发货'&&shipping.indexOf(stage(x))>=2)buttons.push(ordBtn('补打面单','reprint:'+x.number))
  return `<section class="ordParcel"><div class="between"><b>${ordCode(x)} · ${odPackQty(x)} 件</b>${status(x.status==='待发货'?ordStep(x):t,t==='物流异常'||ordDoc(x)==='FAILED')}</div>
  <small>${t?esc(m.carrier||'SPX Express')+' · '+esc(ordTrack(x)):'等待安排出货'} · <code class="odCode">${odLogisticsEn(x)}</code>${st==='待发货'&&!ordScanned(x)?' · '+ordDeadline(x)+' 前发货':''}${stage(x)!==shipping[0]||m.method?' · 寄件方式：'+(m.channel?odChannel[m.channel]:'SPX 自寄'):''}</small>
  ${ordDoc(x)==='FAILED'?'<p class="ordRisk">面单生成失败 · 服务超时，请重试</p>':''}
  <div class="ordLine">${steps.reverse().map(s=>'<p>'+esc(s)+'</p>').join('')}</div><div class="actions">${buttons.join('')}</div></section>`
 }).join('')
 const record=db.ordEvidence?.[n]
 const info=[['买家',esc(buyer.user)],['收货人',esc(buyer.name)+' · '+esc(buyer.phone)],['收货地址',esc(buyer.area)+'（详细地址已脱敏）'],['付款方式',buyer.pay],['下单时间',buyer.created],['付款时间',st==='待付款'?'—':buyer.paidAt],['物流渠道',parcels.some(x=>ordTransit(x))?esc(ordMeta(parcels[0]).carrier||'SPX Express'):'—'],['买家留言',esc(buyer.msg||'—')]]
 const infoHtml=`<section class="odSection"><h4>买家与收货信息</h4><div class="odInfo">${info.map(([k,val])=>`<div><small>${k}</small><b>${val}</b></div>`).join('')}</div></section>`
 const logs=db.log.filter(t=>String(t.name).includes(ordSN(o))).slice(0,6)
 const logHtml=logs.length?`<section class="odSection"><h4>操作记录</h4><div class="odLogs">${logs.map(t=>`<p><small>${t.time}</small>${esc(t.name)}</p>`).join('')}</div></section>`:''
 return modal((v.name==='售后管理'?'售后详情':v.name==='物流追踪'?'包裹轨迹':'订单详情')+' · '+ordSN(o),`${odSummary(o,v.pack)}
 <div class="odMeta odStatusMeta">${ordBadge(st,['物流异常','待处理','待交接','待发货','争议处理','取消申请','面单失败'].includes(st))}<code class="odCode">${en}</code><span>${esc(li.sku)}${li.label?' · '+esc(li.label):''} · ${buyer.created} 下单 · ${buyer.pay} · ${esc(o.shop.name)}</span></div>
 ${db.sellerCancel?.[ordSN(o)]?`<div class="odWarning">卖家已取消 ${db.sellerCancel[ordSN(o)].qty} 件 · ${odReasons[db.sellerCancel[ordSN(o)].reason]} · 原金额 ${money(o.amount)}<br>${esc(db.sellerCancel[ordSN(o)].note)}</div>`:''}
 ${st==='取消申请'?'<p class="odHintTxt">买家申请取消 · 重复下单。处理前已暂停出货。</p>':st==='已取消'&&!db.sellerCancel?.[ordSN(o)]?'<p class="odHintTxt">订单已取消 · '+(db.cancelDecision?.[n]?'已同意买家申请':'超时未付款')+'</p>':st==='待付款'?'<p class="odHintTxt">等待买家完成付款，暂不可出货'+(db.orderRemind?.[ordSN(o)]?' · 已于 '+esc(db.orderRemind[ordSN(o)])+' 提醒付款':'')+'。</p>':''}
 <div class="actions odDetailActions">${actions.join('')}</div>
 ${progress}
 <section class="odSection"><h4>${v.pack?'整单商品明细':'商品明细'}</h4>${itemRows}</section>
 ${billHtml}
 ${['待发货','运输中','已完成','取消申请'].includes(st)||parcels.some(x=>ordTransit(x))?`<section class="odSection"><h4>物流与包裹</h4>${lines}</section>`:''}
 ${cs?`<section class="odSection"><h4>售后信息</h4><section class="ordParcel"><div class="between"><b>${ordReturn(o)} · ${cs}</b><span class="ordRisk">${ordIndex(o)%2?'仅退款':'退货退款'}</span></div><p>${ordReason(o)} · ${ordIndex(o)%2?'仅退款':'退货退款 · 退件已入库'} · 申请 ${money(ordAmount(o))}</p>${cs==='待处理'?'响应截止 '+(ordIndex(o)%2?'12/16':'12/17')+' 18:00':cs==='争议处理'?'等待平台裁决':'已确认退款'}${record?'<small>'+esc(record.reason)+' · '+esc(record.proof)+(record.explain?'<br>'+esc(record.explain):'')+'</small>':''}</section></section>`:''}
 ${infoHtml}
 <div class="ordNote"><input aria-label="内部备注" id="ordNote" maxlength="120" placeholder="内部备注，仅本机可见" value="${esc(db.orderNotes?.[ordSN(o)])}">${ordBtn('保存备注','note:'+n)}</div>
 ${logHtml}`,false,'odDialog odDetail')
}
function orderAction(key){
 const [act,n]=key.split(':'),v=orderPage
 if(['metric','jump','definitions','shop','rankPg','rankDim'].includes(act))return ordNavigate(act,n)
 if(act==='logs'){
  const rows=db.log.filter(t=>inScope(t)&&/^(SP26|PK26)/.test(t.name))
  return modal('订单操作记录',rows.length?table(['时间','店铺','操作'],rows.map(t=>[t.time,stores[t.shop].name,t.name])):empty('所选店铺还没有订单操作'),true)
 }
 if(act==='api')return orderApi()
 if(act==='ordPg'){state.page=Math.max(1,+n||1);return render()}
 if(act==='clearPick'){ordPicked.clear();return render()}
 if(act==='ordExport'){return ordExportCsv(v.name,v.rows||[])}
 if(['prev','next','filter','reset'].includes(act)){
  state.page=1
  if(act==='filter'||act==='reset'){
   v.filter=act==='reset'||v.filter===n?'':n;v.q=''
   if(act==='reset'){ordDay='';ordSort=''}
   state.tab=v.filter==='今日到期'&&v.name==='批量发货'&&v.tab!==shipping[3]?v.tab:({'面单异常':shipping[1],'待跟进':'物流异常','交接未扫描':'待揽收'})[v.filter]||orderViews[v.name][0]
  }else state.page=v.page+(act==='next'?1:-1)
  return render()
 }
 if(act==='batch'){
  const list=(v.pickable||[]).filter(x=>ordPicked.has(x.number))
  if(list.length)odDispatch(list)
  return
 }
 const o=(v.pack?v.visible:v.visible.flatMap(ordPackages)).find(x=>x.number===n)
 if(!o)return
 if(act==='split')return odSplit(o)
 if(act==='detail')return orderDetail(o)
 if(act==='csv')return ordExportCsv('我的订单',[o])
 if(act==='remind'){
  if(ordStatus(o)!=='待付款')return
  db.orderRemind??={};db.orderRemind[ordSN(o)]=nowStr()
  log(o.shop.i,o.number+' · 提醒买家付款（模拟）');save();render();orderDetail(o);notify('已提醒买家付款（模拟）')
  return
 }
 if(act==='note'){
  db.orderNotes??={}
  db.orderNotes[ordSN(o)]=$('#ordNote').value.trim()
  log(o.shop.i,ordSN(o)+' · 更新内部备注')
  save();dialog.close();render();notify('内部备注已保存');return
 }
 if(act==='ship')return odDispatch([o])
 if(act==='seller')return odSellerCancel(o)
 return odResolve(act,o)
}