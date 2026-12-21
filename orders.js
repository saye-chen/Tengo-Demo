// 本地快照 12/16 14:00。新增未付款、取消样本独立于经营报表。
const orderViews={
 我的订单:['全部','待发货','取消申请','运输中','已完成','待付款','已取消'],
 批量发货:shipping,
 物流追踪:['全部物流','待揽收','运输中','物流异常','已签收'],
 售后管理:['待处理','争议处理','售后记录']
}
const ordBtn=(label,key,cls='text')=>btn(label,'ord',key,cls)
const ordIndex=o=>Number(o.number.slice(-4))
const ordDate=o=>'12/'+o.number.slice(6,8)
const ordReason=o=>['商品破损','与描述不符','缺少配件'][ordIndex(o)%3]
const ordCase=o=>o.after?(db.orderCases?.[o.number]||'待处理'):''
const ordExtra=stores.flatMap(shop=>['待付款','已取消'].map((status,i)=>({
 shop,status,number:'SP261216'+String(shop.i+1).padStart(2,'0')+(9901+i),product:products[i].name,amount:89+i*10
})))
const ordPackages=o=>o.status==='待发货'&&ordIndex(o)===5?[o,{...o,parent:o.number,number:o.number+'-2'}]:[o]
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
const ordSku=o=>'TG-'+String(products.findIndex(p=>p.name===o.product)+1).padStart(3,'0')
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
let orderPage={}
function transactions(name){
 if(name==='订单总览')return ordOverview()
 const choices=orderViews[name],tab=choices.includes(state.tab)?state.tab:choices[0]
 const shops=scoped(),scope=current.id+shops.map(s=>s.i).join(',')
 if(orderPage.scope!==scope||ordJump)orderPage={scope,q:'',filter:ordJump?.filter||''}
 ordJump=null
 const v=orderPage,ship=name==='批量发货',track=name==='物流追踪',after=name==='售后管理',pack=ship||track
 const source=orders.concat(ordExtra).filter(o=>shops.includes(o.shop))
 const all=(pack?source.flatMap(ordPackages):source).filter(o=>ordLabel(o,name))
 const filters=after?{'今日需响应':o=>ordCase(o)==='待处理'&&ordIndex(o)%2,'仅退款':o=>ordIndex(o)%2,'退货退款':o=>!(ordIndex(o)%2)}:
 track?{'待跟进':o=>ordTransit(o)==='物流异常'&&!db.orderFollow?.[o.number],'交接未扫描':o=>stage(o)===shipping[3]&&!ordScanned(o)}:
 {'今日到期':ordUrgent,...(ship?{'面单异常':o=>stage(o)===shipping[1]&&ordDoc(o)==='FAILED'}:{'有售后':o=>o.after,'多包裹':o=>ordPackages(o).length>1})}
 const matches=(o,q)=>[o.number,o.product,o.shop.name,db.orderNotes?.[ordSN(o)]||'',ordSku(o),o.after?ordReturn(o):'',...(pack?[o]:ordPackages(o)).flatMap(x=>[ordCode(x),ordTransit(x)?ordTrack(x):''])].join(' ').toLowerCase().includes(q.toLowerCase())
 Object.assign(v,{source:all,matches})
 const match=all.filter(o=>(!v.filter||filters[v.filter]?.(o))&&matches(o,v.q))
 const by=t=>match.filter(o=>t.startsWith('全部')||ordLabel(o,name)===t)
 // 我的订单：买家取消申请（暂停出货、需响应）→ 今日到期 → 其他待发货 → 其余；批量发货按今日到期优先；物流追踪异常优先；售后今日需响应优先。
 const rank=o=>after?ordIndex(o)%2:track?Number(ordTransit(o)==='物流异常'):ship?Number(ordUrgent(o)):(ordStatus(o)==='取消申请'?3:ordUrgent(o)?2:ordStatus(o)==='待发货'?1:0)
 const rows=by(tab).sort((a,b)=>rank(b)-rank(a))
 const pages=Math.max(1,Math.ceil(rows.length/12)),page=Math.min(state.page,pages)
 const visible=rows.slice((page-1)*12,page*12),batch=ship&&tab!==shipping[3]
 Object.assign(v,{name,tab,visible,page,pack})
 const tiles=choices.map(t=>`<button data-tab="${t}" aria-pressed="${tab===t}" class="${tab===t?'on':''}"><span>${t}<strong>${by(t).length.toLocaleString()}</strong></span></button>`).join('')
 const check=(id,disabled=false)=>`<input type="checkbox" aria-label="${id||'全选本页可操作包裹'}" data-oc="${id}" ${disabled?'disabled':''}>`
 const blocked=o=>ordDisabled(o)||(tab===shipping[1]&&ordDoc(o)!=='READY')
 const body=visible.map(o=>{
  const n=o.number,p=products.find(p=>p.name===o.product),label=ordLabel(o,name),off=ordDisabled(o)
  const pkg=ordPackages(o),multi=!pack&&pkg.length>1
  const info=after?(label==='待处理'?(ordIndex(o)%2?'<b class="ordRisk">今日 18:00</b>':'12/17 18:00'):label==='争议处理'?'等待平台裁决':'已确认退款'):
   track?(label==='物流异常'?(db.orderFollow?.[n]?'已跟进 · 等待反馈':'派送失败 · 待跟进'):label==='运输中'?(o.status==='待发货'?'承运商已揽收':'已离开分拨中心'):label==='已签收'?'买家已签收':ordStep(o)):
   label==='取消申请'?'买家申请 · 暂停出货':label==='待付款'?'等待买家付款':label==='已取消'?'已关闭':
   (ship?tab!==shipping[3]:label==='待发货')?`<span class="${ordUrgent(o)?'ordRisk':''}">${ordDeadline(o)} 前发货</span>`:ordTransit(o)||'—'
  const sub=db.sellerCancel?.[n]&&!pack?(odQty(o)?'部分取消 · 剩 '+odQty(o)+' 件':'卖家已取消'):off?'店铺待授权':after?ordReason(o):track?esc(ordMeta(o).carrier||'SPX Express'):ship?esc(ordMeta(o).method?.split(' · ')[0]||'SPX Express'):o.after?'售后 · '+ordCase(o):multi?pkg.filter(ordScanned).length+'/2 包裹已揽收':label==='待发货'?ordStep(o):''
  const primary=after?ordReturn(o):track?esc(ordTrack(o)):ship?ordCode(o):n
  const secondary=track?ordCode(o)+' · '+ordSN(o):pack||after?ordSN(o):ordDate(o)+' · '+o.shop.code+(db.orderNotes?.[n]?' · 有备注':'')
  const mark=ship?ordStep(o):label
  const shipNow=ship&&!off&&!ordScanned(o)
  const action=after&&label==='待处理'||label==='取消申请'?'处理':track?'轨迹':shipNow?ordAction(o):'详情'
  return [...(batch?[check(n,blocked(o))]:[]),ordBtn(primary,'detail:'+n)+`<small>${secondary}</small>`,
   `<div class="ordProduct"><i>${icon(p.icon,19)}</i><div>${esc(o.product)}${!pack&&odQty(o)>1?' × '+odQty(o):''}<small>${ordSku(o)} · ${esc(o.shop.name)}</small></div></div>`,
   after?money(ordAmount(o))+'<small>'+(ordIndex(o)%2?'仅退款':'退货退款')+'</small>':pack?o.shop.code+' · '+(o.parent?'包裹 2/2':ordPackages(o).length>1?'包裹 1/2':'单包裹'):money(odQty(o)?odValue(o):o.amount),
   ordBadge(mark,['物流异常','待处理','待交接','待发货','争议处理','取消申请','面单失败'].includes(mark))+`<small>${sub}</small>`,info,'<div class="odRowActions">'+ordBtn(action,shipNow?'ship:'+n:'detail:'+n)+(!pack&&!after&&!off&&odCanCancel(o)?ordBtn('取消订单','seller:'+n,'odCancelLink'):'')+'</div>']
 })
 return title(current.public?'公共订单管理':name,ordScenes[name][1],`<div class="actions">${ordBtn('API 范围','api')+ordBtn('操作记录','logs')}</div>`)+
 `<div class="ordTiles ${choices.length===7?'ordSeven':''}">${tiles}</div><article class="card ordList"><div class="ordTools"><form id="ordSearch">${icon('Search',16)}<input aria-label="搜索订单" placeholder="订单 / 包裹 / 运单 / 售后号 / SKU" value="${esc(v.q)}"><button>查询</button></form>
 ${Object.entries(filters).map(([k,f])=>ordBtn(k+' '+all.filter(x=>f(x)&&(k!=='今日到期'||!ship||stage(x)===(tab===shipping[3]?shipping[0]:tab))).length,'filter:'+k,v.filter===k?'primary':'ordChip')).join('')}
 ${v.q||v.filter?ordBtn('重置','reset'):''}<span>共 ${rows.length} ${pack?'件':'单'}</span>${batch?ordBtn(ordOps[shipping.indexOf(tab)]+' (0)','batch','primary').replace('<button','<button disabled id="ordBatch"'):''}</div>
 ${body.length?table([...(batch?[check('',visible.every(blocked))]:[]),after?'售后 / 订单':track?'运单 / 订单':ship?'包裹 / 订单':'订单 / 下单日','商品 / 店铺',after?'申请金额':pack?'站点 / 包裹':'订单金额',ship?'出货进度':'状态',after?'响应期限':track?'最新动态':'履约信息','操作'],body):empty('当前条件下暂无记录'+ordBtn('查看全部','reset'))}
 <div class="ordFoot"><span>演示快照 · 12/16 14:00 北京时间</span>${page>1?ordBtn('上一页','prev'):''} ${page} / ${pages} ${page<pages?ordBtn('下一页','next'):''}</div></article>`
}
document.addEventListener('submit',e=>{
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
document.addEventListener('change',e=>{
 if(!e.target.matches('[data-oc]'))return
 const boxes=[...document.querySelectorAll('[data-oc]:enabled')],master=boxes.shift()
 if(e.target===master)boxes.forEach(b=>b.checked=master.checked)
 const count=boxes.filter(b=>b.checked).length
 master.checked=count===boxes.length;master.indeterminate=count>0&&!master.checked
 const b=$('#ordBatch');b.disabled=!count;b.textContent=ordOps[shipping.indexOf(orderPage.tab)]+' ('+count+')'
})
function orderApi(){
 const docs=[
 ['查单与分包','order',94,'get_order_list get_order_detail get_package_detail split_order','按订单查包裹列表与发货期限；一单多包按 package_number 区分。'],
 ['取消订单','order',94,'cancel_order handle_buyer_cancellation','卖家取消仅在安排出货（READY_TO_SHIP）前可调用；OUT_OF_STOCK 必带 item_list，部分取消用 partial_cancel_item_list；买家取消申请单独响应 ACCEPT / REJECT。'],
 ['出货与面单','logistics',95,'get_shipping_parameter ship_order create_shipping_document get_shipping_document_result','按包裹读取可用寄件方式（pickup / dropoff / non_integrated），面单区分生成中、失败和就绪。'],
 ['物流追踪','logistics',95,'get_tracking_info','交接仅记仓库动作，揽收和派送取承运商轨迹。'],
 ['退款与举证','returns',102,'get_return_list get_return_detail get_available_solution confirm accept_offer offer dispute get_return_dispute_reason','仅退款走 get_available_solution → confirm；退货退款走 offer / accept_offer；争议走 get_return_dispute_reason → dispute。']
 ]
 modal('Shopee Open Platform · 订单接口',`<p>点击接口名查看官方文档。页面使用本地数据，未调用卖家接口。</p>`+docs.map(([scene,group,module,names,desc])=>`<section class="ordApi"><b>${scene}</b><small>${desc}</small>${names.split(' ').map(n=>`<a target="_blank" rel="noopener" href="https://open.shopee.com/documents/v2/v2.${group}.${n}?module=${module}&type=1">${group}.${n} ↗</a>`).join('')}</section>`).join('')+'<p>拟接入链路还包括 get_tracking_number、面单参数与下载（get_shipping_document_parameter / get_shipping_document_data_info）、举证上传 upload_proof / query_proof、取消争议 cancel_dispute。可用范围以店铺授权和站点回包为准。</p>',true)
}
function orderDetail(o){
 const n=o.number,v=orderPage,st=ordStatus(o),cs=ordCase(o)
 const parcels=v.pack?[o]:ordPackages(o)
 const actions=[]
 if(!v.pack&&odCanCancel(o))actions.push(ordBtn('卖家取消订单','seller:'+n,'odCancelLink'))
 if(st==='取消申请')actions.push(ordBtn('拒绝取消','reject:'+n),ordBtn('同意取消','accept:'+n,'primary'))
 if(cs==='待处理')actions.push(ordBtn('提交争议','dispute:'+n),ordBtn('核对退款 '+money(ordAmount(o)),'refund:'+n,'primary'))
 const lines=parcels.map(x=>{
  const t=ordTransit(x),m=ordMeta(x),steps=[],buttons=[]
  if(t)steps.push(ordDate(x)+' · 已安排出货 · '+(m.method||'SPX 自寄'))
  if(x.status==='待发货'&&shipping.indexOf(stage(x))>=2)steps.push(m.tracking?'使用第三方物流面单':'面单已打印'+(m.print?' · '+m.print:''))
  if(stage(x)===shipping[3])steps.push('仓库已交接'+(m.handoff?' · '+m.handoff:''))
  if(t&&t!=='待揽收')steps.push(ordDate(x)+' · 承运商已揽收')
  if(x.status!=='待发货'&&t)steps.push(t==='物流异常'?'12/16 11:20 · 派送失败，请联系承运商':t==='已签收'?'12/15 16:30 · 买家已签收':'12/16 08:40 · 已离开分拨中心')
  if(db.orderFollow?.[x.number])steps.push(typeof db.orderFollow[x.number]==='string'?db.orderFollow[x.number]:'已联系承运商 · 等待反馈')
  if(t==='物流异常'&&!db.orderFollow?.[x.number])buttons.push(ordBtn('记录物流跟进','follow:'+x.number,'primary'))
  if(st==='待发货'&&!ordScanned(x))buttons.push(ordBtn(ordAction(x),'ship:'+x.number,'primary'))
  if(!m.tracking&&x.status==='待发货'&&shipping.indexOf(stage(x))>=2)buttons.push(ordBtn('补打面单','reprint:'+x.number))
  return `<section class="ordParcel"><div class="between"><b>${ordCode(x)}</b>${status(x.status==='待发货'?ordStep(x):t,t==='物流异常'||ordDoc(x)==='FAILED')}</div>
  <small>${t?esc(m.carrier||'SPX Express')+' · '+esc(ordTrack(x)):'等待安排出货'}${st==='待发货'&&!ordScanned(x)?' · '+ordDeadline(x)+' 前发货':''}</small>
  ${ordDoc(x)==='FAILED'?'<p class="ordRisk">面单生成失败 · 服务超时，请重试</p>':''}
  <div class="ordLine">${steps.reverse().map(s=>'<p>'+esc(s)+'</p>').join('')}</div><div class="actions">${buttons.join('')}</div></section>`
 }).join('')
 const record=db.ordEvidence?.[n]
 modal((v.name==='售后管理'?'售后详情':v.name==='物流追踪'?'包裹轨迹':'订单详情')+' · '+ordSN(o),`${odSummary(o)}
 <div class="odMeta">${ordSku(o)} · ${ordDate(o)} · ${odCod(o)?'货到付款':'在线支付'} · ${st}</div>
 ${db.sellerCancel?.[ordSN(o)]?`<div class="odWarning">卖家已取消 ${db.sellerCancel[ordSN(o)].qty} 件 · ${odReasons[db.sellerCancel[ordSN(o)].reason]} · 原金额 ${money(o.amount)}<br>${esc(db.sellerCancel[ordSN(o)].note)}</div>`:''}
 ${st==='取消申请'?'<p>买家申请取消 · 重复下单。处理前已暂停出货。</p>':st==='已取消'&&!db.sellerCancel?.[n]?'<p>订单已取消 · '+(db.cancelDecision?.[n]?'已同意买家申请':'超时未付款')+'</p>':st==='待付款'?'<p>等待买家完成付款，暂不可出货。</p>':''}
 ${cs?`<section class="ordParcel"><b>${ordReturn(o)} · ${cs}</b><p>${ordReason(o)} · ${ordIndex(o)%2?'仅退款':'退货退款 · 退件已入库'} · 申请 ${money(ordAmount(o))}</p>${cs==='待处理'?'响应截止 '+(ordIndex(o)%2?'12/16':'12/17')+' 18:00':cs==='争议处理'?'等待平台裁决':'已确认退款'}${record?'<small>'+esc(record.reason)+' · '+esc(record.proof)+(record.explain?'<br>'+esc(record.explain):'')+'</small>':''}</section>`:''}
 <div class="actions">${actions.join('')}</div><div class="ordNote"><input aria-label="内部备注" id="ordNote" maxlength="120" placeholder="内部备注，仅本机可见" value="${esc(db.orderNotes?.[ordSN(o)])}">${ordBtn('保存备注','note:'+n)}</div>${['待发货','运输中','已完成'].includes(st)?lines:''}`,false,'odDialog odDetail')
}
function orderAction(key){
 const [act,n]=key.split(':'),v=orderPage
 if(['metric','jump','definitions','shop'].includes(act))return ordNavigate(act,n)
 if(act==='logs'){
  const rows=db.log.filter(t=>inScope(t)&&/^(SP26|PK26)/.test(t.name))
  return modal('订单操作记录',rows.length?table(['时间','店铺','操作'],rows.map(t=>[t.time,stores[t.shop].name,t.name])):empty('所选店铺还没有订单操作'),true)
 }
 if(act==='api')return orderApi()
 if(['prev','next','filter','reset'].includes(act)){
  state.page=1
  if(act==='filter'||act==='reset'){
   v.filter=act==='reset'||v.filter===n?'':n;v.q=''
   state.tab=v.filter==='今日到期'&&v.name==='批量发货'&&v.tab!==shipping[3]?v.tab:({'面单异常':shipping[1],'待跟进':'物流异常','交接未扫描':'待揽收'})[v.filter]||orderViews[v.name][0]
  }else state.page=v.page+(act==='next'?1:-1)
  return render()
 }
 if(act==='batch'){
  const ids=new Set([...document.querySelectorAll('[data-oc]:checked:enabled')].map(b=>b.dataset.oc))
  const list=v.visible.filter(x=>ids.has(x.number)&&stage(x)===v.tab&&(!ordDisabled(x))&&(v.tab!==shipping[1]||ordDoc(x)==='READY'))
  if(list.length)odDispatch(list)
  return
 }
 const o=(v.pack?v.visible:v.visible.flatMap(ordPackages)).find(x=>x.number===n)
 if(!o)return
 if(act==='detail')return orderDetail(o)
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
