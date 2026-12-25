// 报表按支付日汇总，实时待办使用近三日订单快照，二者不混算。
let ordMetric='paid',ordJump=null,ordRankPg=1,ordRankDim='shop',ordRankScope=''
const ordMetrics={paid:'支付订单',sales:'成交金额',aov:'客单价',rate:'支付率',refundRate:'退款率'}
const ordKpi=(k,value)=>['rate','refundRate'].includes(k)?value.toFixed(1)+'%':['aov','sales'].includes(k)?money(value):number(value)
function ordAggregate(data){
 const sum=k=>data.reduce((s,d)=>s+d[k],0)
 const paid=sum('paid'),sales=sum('sales'),placed=sum('placed'),refunds=sum('refunds')
 return {paid,sales,placed,refunds,aov:sales/(paid||1),rate:100*paid/(placed||1),refundRate:100*refunds/(paid||1)}
}
function ordTrend(series,prior){
 const k=ordMetric,w=670,h=217,top=13,left=65,bottom=185
 const max=Math.max(1,...series.concat(prior).map(x=>x[k]))*1.12
 const x=i=>left+i*(w-left-22)/(series.length-1),y=v=>bottom-(bottom-top)*v/max
 const path=data=>data.map((r,i)=>(i?'L':'M')+x(i)+','+y(r[k])).join(' ')
 const date=i=>day(i-series.length+1)
 const axis=v=>{const amount=['sales','aov'].includes(k)?v*rates[state.currency][1]:v;return amount>=1e6?(amount/1e6).toFixed(1)+'M':amount>=10000?number(amount/1000)+'k':ordKpi(k,v)}
 return `<svg class="odChart" viewBox="0 0 ${w} ${h}" role="img" aria-label="${ordMetrics[k]}本期与上期趋势"><defs><linearGradient id="odFill" x2="0" y2="1"><stop stop-color="#7164fa" stop-opacity=".23"/><stop offset="1" stop-color="#7164fa" stop-opacity=".01"/></linearGradient></defs>
 ${[0,1,2,3,4].map(i=>`<path d="M${left} ${y(max*i/4)}H${w-22}" stroke="#e9ebf3" stroke-dasharray="4 4"/><text x="56" y="${y(max*i/4)+4}" text-anchor="end">${axis(max*i/4)}</text>`).join('')}
 <path d="${path(series)} L${x(series.length-1)},${bottom} L${left},${bottom}Z" fill="url(#odFill)"/>
 <path d="${path(prior)}" stroke="#99a6bd" stroke-width="2" stroke-dasharray="5 5" fill="none"/>
 <path d="${path(series)}" stroke="#6656e9" stroke-width="3" stroke-linejoin="round" fill="none"/>
 ${series.map((r,i)=>`<g><circle cx="${x(i)}" cy="${y(r[k])}" r="3.6" fill="white" stroke="#6656e9" stroke-width="2"/>${i%Math.ceil(series.length/7)===0||i===series.length-1?`<text x="${x(i)}" y="209" text-anchor="middle">${date(i)}</text>`:''}<rect x="${x(i)-10}" y="0" width="21" height="188" fill="transparent"><title>${date(i)}　${ordKpi(k,r[k])} ｜ 上期 ${ordKpi(k,prior[i][k])}</title></rect></g>`).join('')}</svg>`
}
function ordOverview(){
 const ss=scoped(),days=state.days,dates=Array.from({length:days},(_,i)=>61-days+i)
 const series=offset=>dates.map(t=>ordAggregate(ss.map(s=>dayData(s,t-offset))))
 const now=series(0),prev=series(days),a=ordAggregate(now),b=ordAggregate(prev)
 const rows=orders.filter(o=>ss.includes(o.shop)),pkgs=rows.flatMap(ordPackages)
 const tasks=[
 ['Clock','今日到期',rows.filter(ordUrgent).length,'我的订单','全部','今日到期'],
 ['X','买家申请取消',rows.filter(o=>ordStatus(o)==='取消申请').length,'我的订单','取消申请'],
 ['ClipboardList','面单失败',pkgs.filter(o=>ordLabel(o,'批量发货')===shipping[1]&&ordDoc(o)==='FAILED').length,'批量发货',shipping[1],'面单异常'],
 ['TriangleAlert','物流待跟进',pkgs.filter(o=>ordTransit(o)==='物流异常'&&!db.orderFollow?.[o.number]).length,'物流追踪','物流异常','待跟进'],
 ['Wallet','售后待响应',rows.filter(o=>ordCase(o)==='待处理').length,'售后管理','待处理']
 ]
 orderPage={tasks}
 const metrics=Object.entries(ordMetrics).map(([k,name])=>{
  const delta=a[k]-b[k],pct=['rate','refundRate'].includes(k)
  const diff=pct?Math.abs(delta).toFixed(1)+' 个百分点':b[k]?(100*Math.abs(delta)/b[k]).toFixed(1)+'%':'—'
  return ordBtn(`<span>${name}</span><strong>${ordKpi(k,a[k])}</strong><small>较上期 <em class="${!delta?'':(delta>0)!==(k==='refundRate')?'good':'bad'}">${delta>0?'↑':delta<0?'↓':''} ${diff}</em></small>`,'metric:'+k,k===ordMetric?'chosen':'')
 }).join('')
 // 店铺表现：按当前指标降序分页；可切「按站点」把 10 家店收成 5 个站点汇总。口径与联盟营销店铺表现排行一致（5/10/20，默认 5）。
 const shops=ss.map(s=>({s,...ordAggregate(dates.map(t=>dayData(s,t)))})).sort((x,y)=>y[ordMetric]-x[ordMetric])
 const sites=[...new Set(ss.map(s=>s.code))].map(code=>{
  const list=ss.filter(s=>s.code===code)
  const agg=ordAggregate(dates.map(t=>list.reduce((o,s)=>{const d=dayData(s,t);return {paid:o.paid+d.paid,sales:o.sales+d.sales,placed:o.placed+d.placed,refunds:o.refunds+d.refunds}},{paid:0,sales:0,placed:0,refunds:0})))
  return {key:code,label:(list[0].market||code)+' · '+code,sub:list.length+' 家店铺',...agg}
 }).sort((x,y)=>y[ordMetric]-x[ordMetric])
 const rankList=ordRankDim==='site'?sites:shops.map(r=>({key:r.s.i,label:storeLabel(r.s),sub:r.s.code+' · '+r.s.type,...r}))
 const rankScope=ss.map(s=>s.i).join(',')+'|'+days+'|'+ordRankDim
 if(ordRankScope!==rankScope){ordRankScope=rankScope;ordRankPg=1}
 const rankPages=Math.max(1,Math.ceil(rankList.length/ordRankSize));ordRankPg=Math.min(Math.max(1,ordRankPg),rankPages)
 const rankFrom=(ordRankPg-1)*ordRankSize,rankVis=rankList.slice(rankFrom,rankFrom+ordRankSize)
 const rankHead=['#',ordRankDim==='site'?'站点':'店铺','支付订单','成交金额','客单价','支付率','退款率']
 const rankRows=rankVis.map((r,i)=>[`<span class="odRankNo${rankFrom+i===0?' top':''}">${rankFrom+i+1}</span>`,
  ordRankDim==='site'?`<b>${esc(r.label)}</b><small>${r.sub}</small>`:ordBtn(r.label,'shop:'+r.key)+`<small>${r.sub}</small>`,
  ...Object.keys(ordMetrics).map(k=>`<div class="${k===ordMetric?'odBar':''}" style="--share:${100*r[k]/(rankList[0][k]||1)}%">${ordKpi(k,r[k])}</div>`)])
 const rankPager=rankPages>1?`<div class="ordFoot odRankFoot"><span class="ordSnap">第 ${rankFrom+1}–${rankFrom+rankVis.length} ${ordRankDim==='site'?'个站点':'家店铺'} / 共 ${rankList.length} ${ordRankDim==='site'?'个站点':'家'} · 按${ordMetrics[ordMetric]}降序</span>
 <div class="ordPager">${ordPgBtn('上一页','rankPg:'+(ordRankPg-1),ordRankPg<=1)}${ordPageNums(ordRankPg,rankPages).map(p=>p==='…'?'<i class="ordDots">…</i>':p===ordRankPg?`<span class="ordPgOn" aria-current="page">${p}</span>`:ordPgBtn(p,'rankPg:'+p)).join('')}${ordPgBtn('下一页','rankPg:'+(ordRankPg+1),ordRankPg>=rankPages)}</div>
 <select class="ordSel" aria-label="每页显示数量" data-ordsel="ranksize">${ordRankSizes.map(n=>`<option value="${n}" ${ordRankSize===n?'selected':''}>每页 ${n} ${ordRankDim==='site'?'个站点':'家'}</option>`).join('')}</select></div>`:
 `<div class="ordFoot odRankFoot"><span class="ordSnap">共 ${rankList.length} ${ordRankDim==='site'?'个站点':'家店铺'} · 按${ordMetrics[ordMetric]}降序</span><select class="ordSel" aria-label="每页显示数量" data-ordsel="ranksize">${ordRankSizes.map(n=>`<option value="${n}" ${ordRankSize===n?'selected':''}>每页 ${n} ${ordRankDim==='site'?'个站点':'家'}</option>`).join('')}</select></div>`
 return title('订单总览',day(1-days)+' – '+day(0)+' · 与前 '+days+' 天对比',`<div class="odHead">${ordBtn('指标说明','definitions')+link('订单管理/我的订单','查看订单 '+icon('ArrowRight',15),'primary')}</div>`)+
 `<section class="odOverview"><article class="card odMetrics">${metrics}</article><div class="odGrid"><article class="card"><div class="between"><h3>${ordMetrics[ordMetric]}趋势</h3><div class="odLegend">本期 <span>上期</span></div></div>${ordTrend(now,prev)}<div class="odCaption">下单 ${number(a.placed)} 单　·　支付 ${number(a.paid)} 单　·　退款 ${number(a.refunds)} 单</div></article>
 <article class="card odTasks"><div class="between"><h3>优先处理</h3><small>近 3 天快照</small></div>${tasks.map(([ic,t,c],i)=>ordBtn(`<i>${icon(ic,16)}</i>${t}<b>${c}</b>${icon('ChevronRight',15)}`,'jump:'+i,'')).join('')}</article></div>
 <article class="card odRank"><div class="between odRankHead"><div><h3>店铺表现</h3><div class="segment"><button class="${ordRankDim==='shop'?'active':''}" data-act="ord" data-key="rankDim:shop">按店铺</button><button class="${ordRankDim==='site'?'active':''}" data-act="ord" data-key="rankDim:site">按站点</button></div></div><small>按${ordMetrics[ordMetric]}降序 · 点击店铺查看明细快照</small></div>${table(rankHead,rankRows)}${rankPager}</article></section>`
}
function ordNavigate(act,n){
 if(act==='metric'){ordMetric=n;return render()}
 if(act==='rankPg'){ordRankPg=Math.max(1,+n||1);return render()}
 if(act==='rankDim'){ordRankDim=n==='site'?'site':'shop';ordRankPg=1;return render()}
 if(act==='definitions')return modal('订单指标说明','<p>支付订单与成交金额按经营看板的每日模拟数据统计。客单价为成交金额除以支付订单数，支付率为支付订单数除以下单数，退款率为退款单数除以支付订单数。</p><p>上期为紧邻所选区间的等长周期。优先处理与订单列表只含近三日快照，处理结果不改写历史报表。面单与物流按包裹统计，售后按售后单统计。</p>')
 if(act==='shop'){state.shop=stores[n].name;ordJump={filter:''};return go('订单管理/我的订单')}
 const [,,,name,tab,filter]=orderPage.tasks[n]
 state.pendingTab=tab;ordJump={filter:filter||''};go('订单管理/'+name)
}
// 模拟规格行、数量和结余估算仅用于原型，不作为平台结算或退款依据。
const odRoot=o=>o.parent?orders.find(r=>r.number===o.parent):o
const odOriginal=o=>o.qty??(o.status!=='待发货'?1:ordIndex(odRoot(o))===5?2:ordIndex(odRoot(o))%4===1?3:1)
const odQty=o=>odOriginal(o)-(db.sellerCancel?.[ordSN(o)]?.qty||0)
const odValue=o=>o.amount*odQty(o)/odOriginal(o)
// v2.order.cancel_order 仅可在安排出货（ship_order / READY_TO_SHIP）之前调用：待付款、待发货订单且全部包裹仍在「待安排出货」才允许取消。
const odCanCancel=o=>['待发货','待付款'].includes(ordStatus(o))&&ordPackages(o).every(x=>shipping.indexOf(stage(x))===0)
const odError=msg=>{$('#ordError').textContent=msg;$('#ordError').scrollIntoView({block:'nearest'});return false}
const odPackQty=o=>db.unitSplits?.[ordSN(o)]?.[o.parent?1:0]??(ordPackages(odRoot(o)).length>1?1:odQty(o))
// 单行普通商品的白名单样本。套餐、安装服务和已交运订单不走此分支。
function odMaySplit(o){
 return !o.parent&&o.shop.shopId===600001&&o.shop.code==='MY'&&!o.installation&&!o.bundle&&
  ordStatus(o)==='待发货'&&odCanCancel(o)&&ordPackages(o).length===1&&odQty(o)>1&&!!odLine(o).itemId
}
function odSplit(o){
 if(!odMaySplit(o)||roleOf()==='只读')return notify('当前订单不支持按件拆包')
 const qty=odQty(o),li=odLine(o)
 odForm('拆分包裹',[o],`<p>MY 按件拆分白名单样本 · 发货前一次分配整单。平台确认后两包分别交运。</p>
 <label>${esc(li.sku)} · 共 ${qty} 件<select id="odSplitA">${Array.from({length:qty-1},(_,i)=>`<option value="${i+1}">A 包 ${i+1} 件 / B 包 ${qty-i-1} 件</option>`).join('')}</select></label>`,()=>{
  const a=Number($('#odSplitA').value)
  if(!odMaySplit(o)||qty!==odQty(o)||!Number.isInteger(a)||a<1||a>=qty)return odError('订单或分配数量已变化')
  const payload={order_sn:o.number,package_list:[a,qty-a].map(model_quantity=>({item_list:[{item_id:li.itemId,model_id:li.modelId||0,model_quantity}]}))}
  db.unitSplits??={}
  db.unitSplits[o.number]=payload.package_list.map(x=>x.item_list[0].model_quantity)
  ordPicked.clear();log(o.shop.i,o.number+' · 按件拆为两包 '+a+' / '+(qty-a))
 },'确认拆成两包',false,'v2.order.split_order · 本机模拟成功回执')
}
const odSummary=(o,dispatch)=>dispatch?`<div class="odSummary"><div><b>本次 1 包 · ${esc(o.product)} × ${odPackQty(o)} 件</b><small>${esc(ordCode(o))} · ${esc(odLine(o).sku)} · 整单 ${ordPackages(odRoot(o)).length} 包 / ${odQty(o)} 件</small></div></div>`:`<div class="odSummary"><i>${icon(products.find(p=>p.name===o.product).icon,22)}</i><div><b>${esc(o.product)} × ${odQty(o)||odOriginal(o)}</b><small>${esc(o.shop.name)} · ${ordSN(o)}</small></div><strong>${money(odQty(o)?odValue(o):o.amount)}</strong></div>`
function odForm(label,list,html,submit,method=label,destructive=false,api=''){
 const blocked=list.some(ordDisabled)
 commit=()=>{
  if(roleOf()==='只读'||list.some(o=>!scoped().some(s=>s.i===o.shop.i)))return odError('角色或店铺范围已变化，请返回列表重新选择。')
  if(blocked||list.some(ordDisabled))return odError('店铺授权已失效，请先恢复授权。')
  const invalid=dialog.querySelector(':invalid')
  if(invalid){invalid.focus();return odError(invalid.dataset.error||'请填写必填项并检查格式。')}
  return submit()
 }
 modal(label,`<div class="odFormBody">${list.length===1?odSummary(list[0],html.includes('odDispatch')):'<div class="odSummary">'+new Set(list.map(x=>x.shop)).size+' 家店铺 · '+list.length+' 个包裹</div>'}
 ${blocked?'<p>包含未授权店铺，请先恢复授权。</p>'+link('公共/平台店铺','查看授权'):html}
 <p id="ordError" role="alert"></p></div><div class="odFooter"><small>仅本机模拟${api?' · '+api:''}</small><button data-action="close">取消</button>${blocked?'':btn(method,'apply','',destructive?'odDanger':'primary')}</div>`,false,'odDialog')
 dialog.scrollTop=0
}
const odReasons={OUT_OF_STOCK:'商品缺货',CUSTOMER_REQUEST:'买家要求取消',UNDELIVERABLE_AREA:'超出配送范围',COD_NOT_SUPPORTED:'不支持货到付款'}
const odCod=o=>o.status==='待发货'&&ordIndex(odRoot(o))%4===2
function odSellerCancel(o){
 if(!odCanCancel(o))return notify('请刷新订单，当前履约状态不支持取消（仅未安排出货的订单可取消）')
 const n=o.number,qty=odQty(o),canPart=qty>1&&ordPackages(o).length===1&&stage(o)===shipping[0]
 const options=Object.entries(odReasons).filter(([k])=>(k!=='UNDELIVERABLE_AREA'||['TW','MY'].includes(o.shop.code))&&(k!=='COD_NOT_SUPPORTED'||odCod(o)))
 // 对应 v2.order.cancel_order：cancel_reason 必填；OUT_OF_STOCK 必带 item_list；部分取消用 partial_cancel_item_list（含 model_quantity）。
 const odCancelPayload=(reason,q)=>{
  const line={item_id:8800000+products.findIndex(p=>p.name===o.product),model_id:0}
  const payload={order_sn:n,cancel_reason:reason}
  if(reason==='OUT_OF_STOCK')payload.item_list=[line]
  if(q<qty)payload.partial_cancel_item_list=[{...line,model_quantity:q}]
  return payload
 }
 odForm('卖家取消订单',[o],`<label>取消原因<select required id="odCancelReason"><option value="">请选择符合实际情况的原因</option>${options.map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label>
 <div id="odShortage" hidden><label>缺货规格 · ${ordSku(o)}<select id="odUnits">${Array.from({length:canPart?qty:1},(_,i)=>{const q=canPart?i+1:qty;return `<option value="${q}">${q===qty?'整单取消':'部分取消'} · ${q} 件</option>`}).join('')}</select></label>
 ${!canPart&&qty>1?'<small>此演示仅对未安排出货的单包裹多件订单开放部分取消。</small>':''}</div>
 <label>内部说明（选填）<textarea id="odWhy" rows="2" maxlength="160" placeholder="例如缺货核查结果或买家沟通记录"></textarea></label>
 <div class="odWarning" id="odImpact"></div>
 <details class="odApiPreview"><summary>查看 cancel_order 请求参数（模拟）</summary><pre id="odPayload"></pre></details>`,()=>{
  if(!odCanCancel(o)||qty!==odQty(o))return odError('订单已变更，请刷新。')
  const reason=$('#odCancelReason').value,q=reason==='OUT_OF_STOCK'?Number($('#odUnits').value):qty
  if(!options.some(([k])=>k===reason)||!Number.isInteger(q)||q<1||q>qty||(!canPart&&q!==qty))return odError('请核对原因与取消件数')
  const payload=odCancelPayload(reason,q)
  db.sellerCancel??={}
  db.sellerCancel[n]={reason,qty:odOriginal(o)-qty+q,note:$('#odWhy').value.trim(),payload}
  log(o.shop.i,n+' · 卖家'+(q===qty?'整单':'部分')+'取消 · '+odReasons[reason]+' × '+q)
  state.tab=ordStatus(o);state.page=1;orderPage.filter='';orderPage.q=n
 },'确认取消订单',true,'v2.order.cancel_order')
 if(!$('#odCancelReason'))return
 function preview(){
  const reason=$('#odCancelReason').value,stock=reason==='OUT_OF_STOCK',q=stock?Number($('#odUnits').value):qty
  $('#odShortage').hidden=!stock
  $('#odImpact').textContent=q===qty?(o.status==='待付款'?'订单仍处于未付款（UNPAID），取消后关闭订单，买家无法继续付款。':'整单关闭后停止出货。已生成的面单请勿使用。'):'取消 '+q+' 件，剩余 '+(qty-q)+' 件仍需按时发货。预计保留金额 '+money(o.amount*(qty-q)/odOriginal(o))
  const p=$('#odPayload')
  if(p)p.textContent=reason?JSON.stringify(odCancelPayload(reason,q),null,2):'请先选择取消原因'
  $('dialog [data-act=apply]').textContent=q===qty?'确认整单取消':'确认取消 '+q+' 件'
 }
 $('#odCancelReason').onchange=$('#odUnits').onchange=preview;preview()
}
const odPrint=()=>'<label>面单规格<select id="odPaper"><option>100 × 150 mm · 热敏纸</option><option>A4 · 单页</option></select></label><label>输出方式<select id="odOutput"><option>按店铺合并 PDF</option><option>每包裹独立 PDF</option></select></label>'
function odDispatch(list){
 const v=orderPage,first=list[0],step=stage(first),i=shipping.indexOf(step),retry=i===1&&ordDoc(first)!=='READY'
 const groups=[...new Set(list.map(x=>x.shop))]
 const listHtml=groups.map(s=>{
  const items=list.filter(x=>x.shop===s)
  return `<section class="odDispatch"><b>${esc(s.name)} · ${items.length} 包</b><details ${list.length<=3?'open':''}><summary>包裹清单</summary>${items.map(x=>`<small>${ordCode(x)} · ${esc(x.product)} × ${odPackQty(x)} 件 · ${esc(odLine(x).sku)}</small>`).join('')}</details>
  ${i===0?`<label>寄件方式<select id="odMode${s.i}"><option value="dropoff">网点自寄（Dropoff）</option>${s.i%2===0?'<option value="pickup">上门揽收（Pickup）</option>':''}${s.i===1||s.i===5?'<option value="non_integrated">非集成物流（Non-integrated）</option>':''}</select></label><div id="odParam${s.i}"></div>`:''}</section>`
 }).join('')
 const extra=[ i===0?'<div class="odFlowTip">Shopee 发货流程：<b>get_shipping_parameter</b> 读取可用寄件方式 → <b>ship_order</b> 安排出货（订单转 PROCESSED，进入「待打印面单」；非集成物流直接进入「待交接」）→ 生成并打印面单 → 交接 / 交寄 → 承运商揽收（SHIPPED）。</div>':'',
  retry?'<div class="odWarning">'+(ordDoc(first)==='FAILED'?'上次生成超时，将重新生成面单。':'查询生成任务，面单就绪后再打印。')+'</div>':'<div class="odFlowTip">已安排出货：调用 <b>create_shipping_document</b> 生成面单并打印（面单规格与输出方式仅影响本地打印）。</div>'+odPrint(),
  '<div class="odFlowTip">'+(first&&ordMeta(first).channel==='pickup'?'Pickup：等待快递员按预约时段上门揽收，揽收扫描后订单转 SHIPPED。':first&&ordMeta(first).channel==='non_integrated'?'Non-integrated：把包裹交给承运商并保留交寄凭证，承运商揽收后转 SHIPPED。':'Dropoff：需在出货期限内把包裹送到指定网点扫描，网点揽收后订单转 SHIPPED。')+'</div><label>交接地点<select id="odDock"><option>仓库交接区</option><option>承运商网点</option></select></label><label>交接批次<input required id="odBatchNo" maxlength="36" value="H-'+ordCode(first)+'"></label><small>确认实物交接后，包裹进入待扫描状态（仓库动作，不调用平台接口）。</small>',
  '<div class="odFlowTip">模拟承运商首次扫描回传（<b>get_tracking_info</b>）：LOGISTICS_REQUEST_CREATED → LOGISTICS_PICKUP_DONE，包裹转为运输中（SHIPPED）。</div>']
 const tip=extra[i]
 odForm(ordAction(first),list,(i===0?tip:'')+listHtml+(i===0?'':tip),()=>{
  if(list.some(x=>stage(x)!==step||ordStatus(odRoot(x))!=='待发货'||ordScanned(x)))return odError('包裹状态已变更，请重新选取。')
  const next=retry?step:shipping[i+1]||step
  const tracking=list.map(x=>$('#odTrack'+ordCode(x))?.value.trim()).filter(Boolean)
  if(new Set(tracking).size!==tracking.length||tracking.some(t=>Object.values(db.parcelMeta||{}).some(m=>m.tracking===t)))return odError('运单号重复，请逐包核实。')
  for(const x of list){
   db.parcelMeta??={}
   const m=db.parcelMeta[x.number]??={...ordMeta(x)},id=x.shop.i
   if(i===0){
    const mode=$('#odMode'+id)
    m.channel=mode.value
    m.method=mode.selectedOptions[0].text+' · '+[...$('#odParam'+id).querySelectorAll('select')].map(el=>el.value).join(' ')
    m.tracking=$('#odTrack'+ordCode(x))?.value.trim()
    if(m.tracking){m.method='非集成物流';m.carrier=$('#odCarrier'+id).value}
    m.doc=x.parent?'FAILED':ordIndex(x)===9?'PROCESSING':'READY'
   }
   if(retry)m.doc='READY'
   if(i===1&&!retry)m.print=$('#odPaper').value+' / '+$('#odOutput').value
   if(i===2)m.handoff=$('#odDock').value+' · '+$('#odBatchNo').value.trim()
   if(i>=2)m.scan=i===3
   const result=i===0?m.method:retry?'面单已就绪':i===1?m.print:i===2?m.handoff:'承运商已揽收'
   log(id,ordCode(x)+' · '+esc(result))
   db.steps[x.number]=m.tracking&&i===0?shipping[2]:next
   ordPicked.delete(x.number)
  }
  if(v.name==='批量发货'){
   state.tab=stage(first);state.page=1
   if(new Set(list.map(stage)).size>1)setTimeout(()=>notify('已分流至待打印面单与待交接，请分别处理'),100)
  }
  if(i===3&&v.name==='物流追踪')state.tab='运输中'
  if(i===3&&v.name==='我的订单'&&v.tab==='待发货'&&ordStatus(first)==='运输中')state.tab='运输中'
  if(i>=2||retry)v.filter=''
  if(v.name==='批量发货'&&list.length===1&&v.q)v.q=ordCode(first)
 },i===0?'确认安排 '+list.length+' 包':ordAction(first),false,i===0?'v2.logistics.ship_order':retry?'v2.logistics.get_shipping_document_result':i===1?'v2.logistics.create_shipping_document':i===2?'仓库交接（仓库动作，不调用平台接口）':'v2.logistics.get_tracking_info（模拟回传）')
 if(i||list.some(ordDisabled))return
 for(const s of groups){
  const input=$('#odMode'+s.i)
  input.onchange=()=>{
   $('#odParam'+s.i).innerHTML=({
    pickup:'<label>揽收地址<select><option>'+ (s.i===2?'泰国本地仓 A':'中国跨境仓')+'</option></select></label>'+(s.i===4?'<small>此渠道未指定时间段，由平台安排揽收。</small>':'<label>可约时段<select><option>12/16 15:00–16:00</option><option>12/16 16:00–17:00</option></select></label>'),
    dropoff:'<label>交寄网点<select><option>SPX 中心网点</option><option>SPX 城东网点</option></select></label>',
    non_integrated:'<label>承运商<input id="odCarrier'+s.i+'" required maxlength="40" pattern=".*\\S.*"></label>'+list.filter(x=>x.shop===s).map(x=>`<label>${ordCode(x)} · 第三方运单号<input id="odTrack${ordCode(x)}" required pattern="[a-zA-Z0-9_\\-]{4,40}"></label>`).join('')+'<small>使用承运商面单，直接进入待交接。</small>'
   })[input.value]
  }
  input.onchange()
 }
}
function odResolve(act,o){
 const n=o.number,v=orderPage
 const labels={accept:'同意买家取消',reject:'拒绝买家取消',follow:'记录物流跟进',reprint:'补打面单',refund:'确认退款',dispute:'提交争议'}
 if(!labels[act])return
 const forms={
 accept:'<p>买家原因 · 重复下单</p><div class="odWarning">同意后关闭订单，并从待处理队列移除。</div>',
 reject:'<p>买家原因 · 重复下单</p><label>内部处理依据<select id="odDecision"><option>已与买家确认继续履约</option><option>买家撤回取消意向</option></select></label><div class="odWarning">拒绝后恢复出货，请在 '+ordDeadline(o)+' 前发货。</div>',
 follow:`<p>${ordTrack(o)} · 派送失败</p><label>跟进方式<select id="odFollow"><option>已联系承运商</option><option>已联系买家</option><option>已提交物流工单</option></select></label><label>下次复查<select id="odDue"><option>12/16 17:00</option><option>12/17 10:00</option></select></label><label>处理记录<textarea id="odText" maxlength="240" placeholder="工单号、承运商反馈或重新派送约定"></textarea></label>`,
 reprint:'<p>'+ordCode(o)+' · '+ordTrack(o)+'</p>'+odPrint()+'<small>沿用原运单号，不重复安排物流。</small>',
 refund:`<p>${ordReturn(o)} · ${ordReason(o)}</p><div class="odWarning">${ordIndex(o)%2?'仅退款':'退货退款 · 退件已入库'}<br>申请退款 ${money(ordAmount(o))} · 保留 ${money(o.amount-ordAmount(o))}</div><p>按买家申请金额确认，本机不发生资金变动。</p>`,
 dispute:`<p>${ordReturn(o)} · ${ordReason(o)} · 申请 ${money(ordAmount(o))}</p><label>联系邮箱<input id="ordEmail" type="email" required data-error="请填写有效的联系邮箱" placeholder="demo@example.com"></label><label>争议原因<select id="ordReason" required data-error="请选择争议原因"><option value="">选择该售后单的争议原因</option><option>商品与描述一致</option><option>商品已完整寄出</option>${ordIndex(o)%2?'':'<option>退回商品与寄出不符</option>'}</select></label><div id="odModules"></div><label>补充说明<textarea id="ordExplain" maxlength="300" placeholder="说明证据与争议事项的关系"></textarea></label><small>凭证为本地示例，正式提交需按平台返回的举证模块上传。</small>`
 }
 odForm(labels[act],[o],forms[act],()=>{
  let detail=''
  if(act==='follow'){
   db.orderFollow??={};detail=$('#odFollow').value+' · '+$('#odDue').value+' 复查 '+$('#odText').value.trim()
   db.orderFollow[n]=detail
  }
  if(act==='reprint'){
   detail=$('#odPaper').value+' · '+$('#odOutput').value
   db.parcelMeta??={};const m=db.parcelMeta[n]??={...ordMeta(o)};m.print=detail;m.reprints=(m.reprints||0)+1
  }
  if(act==='accept'||act==='reject'){
   if(ordStatus(o)!=='取消申请')return odError('买家申请已变更')
   detail=$('#odDecision')?.value||'买家申请'
   db.cancelDecision??={};db.cancelDecision[n]=act;state.tab=ordStatus(o);v.filter='';state.page=1
  }
  if(act==='refund'||act==='dispute'){
   if(ordCase(o)!=='待处理')return odError('售后单已处理')
   if(act==='dispute'){
    const reason=$('#ordReason').value,proof=[...dialog.querySelectorAll('#odModules select')].map(e=>e.value).filter(Boolean).join('、')
    if(!proof)return odError('请按原因选择举证材料')
    db.ordEvidence??={};db.ordEvidence[n]={reason,proof,explain:$('#ordExplain').value.trim()};detail=reason
   }else detail=money(ordAmount(o))
   db.orderCases??={};db.orderCases[n]=act==='refund'?'售后记录':'争议处理'
   if(v.name==='售后管理'){state.tab=db.orderCases[n];v.filter='';state.page=1}
  }
  log(o.shop.i,n+' · '+labels[act]+' · '+esc(detail))
 },act==='refund'?'确认退款 '+money(ordAmount(o)):labels[act],['accept','refund'].includes(act),{accept:'v2.order.handle_buyer_cancellation · operation=ACCEPT',reject:'v2.order.handle_buyer_cancellation · operation=REJECT',follow:'v2.logistics.get_tracking_info',reprint:'v2.logistics.create_shipping_document',refund:ordIndex(o)%2?'v2.returns.confirm（仅退款）':'v2.returns.accept_offer（退货退款）',dispute:'v2.returns.dispute'}[act])
 if(act==='dispute'&&$('#ordReason'))$('#ordReason').onchange=()=>{
  const modules=[[],['实物与商品描述对照照片'],['打包视频与出库面单'],['退件开箱与运单照片','退回商品全貌照片']][$('#ordReason').selectedIndex]
  $('#odModules').innerHTML=modules.map((m,i)=>`<label>必填凭证 · ${m}<select required data-error="请按原因选择举证材料" id="${i?'odExtraProof':'ordProof'}"><option value="">请选择凭证</option><option>示例 · ${m}</option></select></label>`).join('')
 }
}
