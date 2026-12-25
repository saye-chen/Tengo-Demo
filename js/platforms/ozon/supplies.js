// Ozon · 仓储与供货（仓库与配送 / FBO供货单 / 补货计划）
// 版式对齐在线商品 / 营销活动：dxHead 标题行 → dxPills 胶囊页签（无 4 格 KPI 大卡）→ ozOlBar 工具栏 → ozOlCard + ozOlTable → 行内主次按钮
const OZ_WH_KINDS=['FBO','FBS','rFBS','FBP']
const OZ_WH_LABEL={FBO:'FBO 平台仓',FBS:'FBS 卖家仓',rFBS:'rFBS 自发货仓',FBP:'FBP 合作仓'}
const OZ_WH_CLS={FBO:'info',FBS:'ok',rFBS:'warn',FBP:''}
// 供货单状态：5 步主流程 + 终态「已取消」（/v1/supply-order/cancel）
const OZ_SUP_FLOW=['草稿','待预约时间窗','已预约','运输中','已交接']
const OZ_SUP_STATUSES=[...OZ_SUP_FLOW,'已取消']
// 筛选胶囊用的短标签（完整状态名太长，工具条在 1280 宽下放不下）
const OZ_SUP_SHORT={'待预约时间窗':'待预约'}
// 在途口径：已预约时间窗 / 运输中（尚未交接）的 FBO / FBP 供货单数量
const OZ_SUP_TRANSIT=['已预约','运输中']
// 配送方式候选池（/v2/delivery-method/list 按 Client-Id 返回的配送方式枚举；演示按仓类型内置可选值 + 已有仓库已选值）
const OZ_DLV_POOL={FBS:['自送分拣中心','自送分拨中心','快递揽收（Courier）'],rFBS:['Ozon 合作物流 · 邮政小包','Ozon 合作物流 · CDEK','Ozon 合作物流 · 商业快递'],FBO:['Ozon 物流 · 标准','Ozon 物流 · 大件'],FBP:['Ozon 跨境物流 · 标准']}

function ozSupplyPage(name){
 const shops=ozScoped()
 if(!shops.length)return ozHead('Ozon · '+name,'当前范围无已授权店铺')+empty('请调整顶部范围')
 if(name==='补货计划')return ozRestockPage(shops)
 return name==='仓库与配送'?ozWarehousePage(shops):ozSupplyOrderPage(shops)
}

// —— 仓库库存（派生，不另存）：FBO 仓库存接口 /v1/product/info/stocks-by-warehouse/fbo 按来源（入库 / 退货）拆分、
// 不按单个平台仓拆分，商品卡 stocks.FBO 是店铺 FBO 合计；演示按 offerId 稳定哈希拆到店铺的某个 FBO 仓，FBS / rFBS / FBP 直接取对应仓位 ——
function ozFboWhOf(shop,offerId){
 const ws=ozWarehouses.filter(w=>w.shop===shop&&w.kind==='FBO')
 return ws.length?ws[ozQHash(offerId)%ws.length]:null
}
// 目的仓（FBO / FBP）对应的商品卡仓位键 = 仓类型
const ozSupWhKind=s=>ozSupWh(s).kind
// 可用时间窗（/v2/supply-order/timeslot/list 按 warehouse_id 返回）：演示按目的仓哈希错开可选日期与时段的起始日
function ozTimeslots(whId,cur){
 const h=ozQHash('slot:'+whId)%2,list=[]
 ;[0,1].forEach(d=>[['10:00','12:00'],['14:00','16:00']].forEach(([a,b])=>{
  const label=`${ozDay(OZ_HIST-1+2+d+h)} ${a}–${b}`
  if(!list.includes(label))list.push(label)
 }))
 if(cur&&cur!=='—'&&!list.includes(cur))list.unshift(cur)
 return list
}
// 不同仓类型的接口路径（FBO 走 draft / cargoes / pass；FBP 走 /v1/fbp/draft/*，无货位与通行证）
const ozSupApi=(kind,step)=>{
 const F={draft:'/v1/draft/direct/create',toOrder:'/v2/draft/supply/create',cargo:'/v1/cargoes/create',slot:'/v2/supply-order/timeslot/list',slotUpd:'/v1/supply-order/timeslot/update',pass:'/v1/supply-order/pass/create'}
 const P={draft:'/v1/fbp/draft/direct/create',toOrder:'/v1/fbp/draft/direct/registrate',cargo:'—',slot:'/v1/fbp/draft/direct/timeslot/get',slotUpd:'/v1/fbp/draft/direct/timeslot/edit',pass:'—'}
 return (kind==='FBP'?P:F)[step]
}
function ozWhStock(w){
 const list=ozDb.products.filter(p=>{
  if(p.shop!==w.shop)return false
  if(w.kind==='FBO')return (+p.stocks.FBO||0)>0&&(ozFboWhOf(p.shop,p.offerId)||{}).id===w.id
  return (+(p.stocks[w.kind]||0))>0
 }).sort((a,b)=>((+b.stocks[w.kind]||0)-(+a.stocks[w.kind]||0)))
 return {skus:list.length,units:list.reduce((a,p)=>a+(+p.stocks[w.kind]||0),0),list}
}
// 多店铺：页内店铺筛选（范围仅 1 家店时不显示；选项带计数，跨店对比一目了然）
function ozSupShopSel(shops,f,cur,unit,counts){
 if(shops.length<2)return ''
 const total=shops.reduce((a,s)=>a+counts(s.i),0)
 return ozSortSel(f,String(cur||''),[['','全部店铺 '+total]].concat(shops.map(s=>[String(s.i),`${s.short} · ${counts(s.i)} ${unit}`])))
}
function ozSupShopVal(shops,key){
 const v=String(state[key]||'')
 return shops.length>1&&shops.some(s=>String(s.i)===v)?v:''
}
const ozWhQBtn=(label,act,key,kind)=>`<button type="button" class="ozOlQuick" data-act="${act}" data-key="${esc(key)}"${kind?` data-kind="${kind}"`:''}>${label}</button>`
const ozWhEditBtn=(label,act,key)=>`<button type="button" class="ozOlEdit" data-act="${act}" data-key="${esc(key)}">${label}</button>`
const ozWhMoreBtn=key=>`<button type="button" class="ozOlMoreBtn" data-act="ozWhMore" data-key="${esc(key)}" title="更多操作" aria-label="更多操作">⋯</button>`

function ozWarehousePage(shops){
 const whs=ozWarehouses.filter(w=>ozInScope(w.shop))
 const fk=state.ozWhF||'',q=(state.ozQ||'').toLowerCase(),fshop=ozSupShopVal(shops,'ozWhShop')
 const inShop=whs.filter(w=>!fshop||String(w.shop)===fshop)
 const base=inShop.filter(w=>!fk||w.kind===fk).filter(w=>!q||[w.name,w.id,w.city,w.address||''].join(' ').toLowerCase().includes(q))
 const cnt=k=>inShop.filter(w=>w.kind===k).length
 const stAll=inShop.map(ozWhStock)
 const totalSku=stAll.reduce((a,s)=>a+s.skus,0),totalUnits=stAll.reduce((a,s)=>a+s.units,0)
 const pg=ozPage(base,20)
 const chips=[['','全部',inShop.length],...OZ_WH_KINDS.filter(k=>cnt(k)).map(k=>[k,OZ_WH_LABEL[k],cnt(k)])].map(([v,l,n])=>ozChip('ozWhF',v,`${l} ${n}`,fk)).join('')
 const shopSel=ozSupShopSel(shops,'ozWhShop',fshop,'仓',i=>whs.filter(w=>w.shop===i).length)
 const kindTxt=OZ_WH_KINDS.filter(k=>cnt(k)).map(k=>k+' '+cnt(k)).join(' · ')
 const rows=pg.rows.map(w=>{
  const st=ozWhStock(w),seller=w.kind==='FBS'||w.kind==='rFBS'
  const ops=[ozWhQBtn('详情','ozDetail',w.id,'warehouse'),...(seller?[ozWhQBtn('编辑','ozWhEdit',w.id),ozWhMoreBtn(w.id)]:[])]
  return [
   `<b>${esc(w.name)}</b><div class="ozOlMeta"><code>${esc(w.id)}</code><span class="ozOlCat">${esc(w.city)}</span>${w.active?'':'<span class="ozOlState gray">已归档</span>'}</div>`,
   ozTag(OZ_WH_LABEL[w.kind],OZ_WH_CLS[w.kind]),
   ozShopCell(w.shop),
   `<div class="ozOlPrice"><b>${ozNum(st.skus)}</b><span class="ozOlSub" style="margin:0">SKU</span></div><span class="ozOlSub">${ozNum(st.units)} 件在仓</span>`,
   `<small style="line-height:1.7">${w.methods.map(esc).join('<br>')}</small><span class="ozOlSub">${seller?`${esc(w.cutoff||'—')} 截单 · 6 小时内交件`:(w.kind==='FBO'?'按入库时间窗收货':'代管 · 无需截单')}</span>`,
   ozActs(ops)
  ]
 })
 const head=ozHead('仓库与配送',
  `${inShop.length} 个仓 · ${kindTxt} · 在仓 ${ozNum(totalSku)} SKU / ${ozNum(totalUnits)} 件 · 截单仅 FBS / rFBS 生效`,
  `<button class="primary" data-act="ozWhNew">${icon('Plus',14)} 新建卖家仓</button>`)
 return `<div class="ozSupWrap">${head}${ozOlBar(chips,shopSel,'搜索仓库 / ID / 城市')}${rows.length?`<article class="card ozOlCard">${ozOlTable(['196px','112px','116px','84px','196px','140px'],['仓库','类型','店铺','在仓','配送方式 / 截单','操作'],rows)}${ozPager(pg)}
  <p class="hintTxt">FBO 平台仓走 /v1/warehouse/fbo/list（库存只读，补货走 FBO 供货单）；FBS / rFBS 卖家仓走 /v2/warehouse/list，配送方式取 /v2/delivery-method/list；FBP 合作仓走 /v1/fbp/warehouse/list。归档 /v1/warehouse/archive 前校验同店同模式无待处理货件，归档后可 /v1/warehouse/unarchive 恢复。完整接口见右下角 API。</p></article>`
  :empty('当前筛选下没有仓库')}</div>`
}

function ozWarehouseModal(id){
 const w=ozWarehouses.find(x=>x.id===id);if(!w)return
 const st=ozWhStock(w),seller=w.kind==='FBS'||w.kind==='rFBS'
 const sales=st.list.map(p=>[`<b>${esc(p.name)}</b><div class="ozOlMeta"><code>${esc(p.offerId)}</code></div>`,ozMoney(p.price),`<b>${ozNum(p.stocks[w.kind])}</b> 件`])
 modal('仓库 · '+esc(w.name),ozKvTable([
  ['仓库 ID / 类型',`${esc(w.id)} · ${ozTag(OZ_WH_LABEL[w.kind],OZ_WH_CLS[w.kind])}`],
  ['店铺',ozShopCell(w.shop)],
  ['所在城市 / 地址',`${esc(w.city)}${w.address?' · '+esc(w.address):''}`],
  ['截单 / 交接',seller?`${esc(w.cutoff||'—')} 截单（截单后需 6 小时内送达分拣中心 / 揽收点）`:'平台仓 / 合作仓按入库预约时间窗收货'],
  ['配送方式',w.methods.map(m=>`<span class="ozTag info">${esc(m)}</span>`).join(' ')],
  ['状态',w.active?'<span class="ozOlState ok">运行中</span>':'<span class="ozOlState gray">已归档</span>']
 ])+(sales.length?`<h4 class="apiDocSec">在仓商品（${st.skus} SKU · ${ozNum(st.units)} 件）</h4>`+table(['商品卡','售价','在仓'],sales):'<p class="muted">该仓当前没有在仓商品。</p>')+
 `<p class="hintTxt">查询：FBO 仓 /v1/warehouse/fbo/list（集群 /v1/cluster/list）、卖家仓 /v2/warehouse/list、配送方式 /v2/delivery-method/list。${seller?'卖家仓可改名 / 改地址 / 归档（/v1/warehouse/fbs/update、/v1/warehouse/archive）。':'FBO 与 FBP 仓由平台 / 合作仓维护，卖家只读，补货走供货单。'}</p>`,true)
}

// 配送方式候选池：/v2/delivery-method/list 按 Client-Id 返回该店铺可用配送方式；演示 = 该类型内置枚举 + 本店同类仓已选值
function ozDlvPool(kind,shop,cur){
 const set=new Set(OZ_DLV_POOL[kind]||[])
 ;(cur||[]).forEach(m=>set.add(m))
 ozWarehouses.filter(w=>w.shop===shop&&w.kind===kind).forEach(w=>(w.methods||[]).forEach(m=>set.add(m)))
 return [...set]
}
function ozWarehouseForm(w,pre){
 const isNew=!w
 const pool=ozScoped().filter(s=>/FBS|rFBS/.test(s.scheme||''))
 if(isNew&&!pool.length)return notify('当前范围内没有支持 FBS / rFBS 的店铺，无法新建卖家仓')
 const curShop=isNew?(pre&&pool.some(s=>s.i===pre.shop)?pre.shop:(pool[0]||{}).i):w.shop
 const curKind=isNew?(pre?pre.kind:(/rFBS/.test((ozShop(curShop)||{}).scheme||'')&&!/FBS/.test((ozShop(curShop)||{}).scheme||'')?'rFBS':'FBS')):w.kind
 const curMethods=pre?pre.methods:(w?w.methods:[])
 const dlvs=ozDlvPool(curKind,curShop,curMethods)
 modal(isNew?'新建卖家仓':'编辑卖家仓',`<p class="muted">卖家仓（FBS / rFBS）用于承载卖家自备库存，创建 / 更新走 /v1/warehouse/fbs/create、/v1/warehouse/fbs/update；截单时间（first mile）决定承诺交件时长。</p>
  <div class="ozModalRow">${isNew?`<label>所属店铺<select id="ozWhShop">${pool.map(s=>`<option value="${s.i}" ${s.i===curShop?'selected':''}>${esc(s.name)}</option>`).join('')}</select></label>`:`<label>所属店铺<input value="${esc(ozShop(w.shop).name)}" disabled></label>`}
   <label>仓库类型<select id="ozWhKind" ${isNew?'':'disabled'}>${['FBS','rFBS'].map(k=>`<option value="${k}" ${k===curKind?'selected':''}>${OZ_WH_LABEL[k]}</option>`).join('')}</select></label></div>
  <div class="ozModalRow"><label>仓库名称<input id="ozWhName" value="${esc(pre?pre.name:(w?w.name:''))}" placeholder="例如 FBS 莫斯科三号仓"></label><label>所在城市<input id="ozWhCity" value="${esc(pre?pre.city:(w?w.city:''))}" placeholder="例如 莫斯科"></label></div>
  <div class="ozModalRow"><label>详细地址<input id="ozWhAddr" value="${esc(pre?pre.addr:(w?(w.address||''):''))}" placeholder="街道 / 门牌 / 仓库编号"></label></div>
  <div class="ozModalRow"><label>截单时间 (HH:MM)<input id="ozWhTime" value="${esc(pre?pre.time:(w?(w.cutoff||'14:00'):'14:00'))}" placeholder="14:00"></label></div>
  <div class="ozFld" style="margin-top:8px">配送方式<em>来自 /v2/delivery-method/list 的可用配送方式，至少勾选 1 项</em>
   <div class="ozDlgPicks" style="flex-wrap:wrap;gap:6px 14px">${dlvs.map(m=>`<label style="display:inline-flex;align-items:center;gap:4px;font-size:12px;cursor:pointer"><input type="checkbox" name="ozWhM" value="${esc(m)}" ${curMethods.includes(m)?'checked':''}> ${esc(m)}</label>`).join('')}</div><span class="ozFldErr" id="ozWhMErr"></span></div>
  <input type="hidden" id="ozWhId" value="${esc(w?w.id:'')}"><div class="actions"><button class="primary" data-act="ozWhSave">${isNew?'创建仓库':'保存修改'}</button></div>`,true)
 // 新建时切换店铺 / 类型：按新范围重建配送方式池（已填名称 / 地址保留）
 if(isNew){const sk=document.getElementById('ozWhShop'),kk=document.getElementById('ozWhKind');if(!sk||!kk)return
  const reopen=()=>{const v=id=>((document.getElementById(id)||{}).value||'');ozWarehouseForm(null,{shop:+sk.value,kind:kk.value,name:v('ozWhName').trim(),city:v('ozWhCity').trim(),addr:v('ozWhAddr').trim(),time:v('ozWhTime').trim(),methods:[...document.querySelectorAll('input[name="ozWhM"]:checked')].map(x=>x.value)})}
  sk.onchange=reopen;kk.onchange=reopen}
}

function ozWhSave(){
 const val=id=>((document.getElementById(id)||{}).value||'').trim()
 const id=val('ozWhId'),name=val('ozWhName'),city=val('ozWhCity'),addr=val('ozWhAddr'),time=val('ozWhTime'),methods=[...document.querySelectorAll('input[name="ozWhM"]:checked')].map(x=>x.value)
 if(!name)return notify('请填写仓库名称')
 if(!city)return notify('请填写所在城市')
 if(!/^\d{2}:\d{2}$/.test(time))return notify('请填写 HH:MM 格式的截单时间')
 if(!methods.length){const e=document.getElementById('ozWhMErr');if(e)e.textContent='至少勾选一种配送方式';return notify('至少勾选一种配送方式（/v2/delivery-method/list）')}
 if(id){
  const w=ozWarehouses.find(x=>x.id===id);if(!w)return
  w.name=name;w.city=city;w.address=addr;w.cutoff=time;w.methods=methods
  ozSave();dialog.close();notify('已更新卖家仓 '+w.name+'（/v1/warehouse/fbs/update）');return render()
 }
 const shop=+val('ozWhShop'),kind=val('ozWhKind')||'FBS'
 if(!(kind==='FBS'||kind==='rFBS'))return notify('卖家仓类型只能为 FBS 或 rFBS')
 const nid='WH-F'+(++ozDb.seq.wh)
 ozDb.warehouses.push({id:nid,shop,kind,name,city,address:addr,cutoff:time,active:true,methods})
 ozSave();dialog.close();notify('已创建卖家仓 '+name+'（'+nid+'，/v1/warehouse/fbs/create）');return render()
}

// ================= FBO / FBP 供货单 =================
const ozSupUnits=s=>(s.lines||[]).reduce((a,l)=>a+(+l.qty||0),0)
const ozSupSku=s=>(s.lines||[]).length
// 按货位数把商品清单顺序装箱（容量 = ⌈总件数 / 货位数⌉），保证 Σ 各箱 = 总件数
function ozSupCargos(s){
 const lines=s.lines||[],total=ozSupUnits(s),n=Math.max(1,Math.min(+s.cargo||1,total||1)),cap=Math.ceil(total/n)
 const boxes=[];let cur={items:[],qty:0}
 const flush=()=>{if(cur.qty){boxes.push(cur);cur={items:[],qty:0}}}
 lines.forEach(l=>{
  let left=+l.qty||0
  while(left>0){
   const room=cap-cur.qty
   if(room<=0){flush();continue}
   const take=Math.min(left,room),it=cur.items.find(x=>x.offerId===l.offerId)
   if(it)it.qty+=take;else cur.items.push({offerId:l.offerId,qty:take})
   cur.qty+=take;left-=take
   if(cur.qty>=cap)flush()
  }
 })
 flush()
 return boxes.map((b,i)=>({no:'C-'+String(i+1).padStart(2,'0'),...b}))
}
const ozSupProd=(shop,offerId)=>ozDb.products.find(p=>p.shop===shop&&p.offerId===offerId)
const ozSupWh=s=>ozWarehouses.find(w=>w.id===s.wh)||{id:s.wh,name:s.wh,city:'—',kind:'FBO',methods:[]}
const ozSupTotalUnits=l=>(l||[]).reduce((a,x)=>a+(+x.qty||0),0)
const ozSupQBtn=(label,act,key,kind)=>`<button type="button" class="ozOlQuick" data-act="${act}" data-key="${esc(key)}"${kind?` data-kind="${kind}"`:''}>${label}</button>`
const ozSupEditBtn=(label,act,key,kind)=>`<button type="button" class="ozOlEdit" data-act="${act}" data-key="${esc(key)}"${kind?` data-kind="${kind}"`:''}>${label}</button>`

function ozSupplyOrderPage(shops){
 const st=state.ozSupF||'',q=(state.ozQ||'').toLowerCase(),sort=state.ozSupSort||'time',fshop=ozSupShopVal(shops,'ozSupShop')
 const allScope=ozDb.supplies.filter(s=>ozInScope(s.shop))
 const all=allScope.filter(s=>!fshop||String(s.shop)===fshop)
 const cnt=s=>all.filter(x=>x.status===s).length
 const base=all.filter(s=>!q||[s.id,s.wh,ozSupWh(s).name].join(' ').toLowerCase().includes(q))
 const list=base.filter(s=>!st||s.status===st)
 const sorts={time:(a,b)=>String(b.created).localeCompare(String(a.created)),units:(a,b)=>ozSupUnits(b)-ozSupUnits(a)}
 const sorted=list.slice().sort(sorts[sort]||sorts.time)
 const pg=ozPage(sorted,10)
 const units=s=>ozSupUnits(s)
 const pending=all.filter(s=>['草稿','待预约时间窗'].includes(s.status)).length
 const inTransit=all.filter(s=>OZ_SUP_TRANSIT.includes(s.status)).reduce((a,s)=>a+units(s),0)
 const chips=[['','全部',all.length],...OZ_SUP_STATUSES.map(s=>[s,OZ_SUP_SHORT[s]||s,cnt(s)])].map(([v,l,n])=>ozChip('ozSupF',v,`${l} ${n}`,st)).join('')
 const shopSel=ozSupShopSel(shops,'ozSupShop',fshop,'单',i=>allScope.filter(s=>s.shop===i).length)
 const rows=pg.rows.map(s=>{
  const w=ozSupWh(s),fbp=w.kind==='FBP',u=units(s)
  const more=ozSupQBtn('⋯','ozSupMore',s.id),detail=ozSupQBtn('详情','ozDetail',s.id,'supply')
  const ops=s.status==='草稿'
   ?[ozSupEditBtn('转供货单','ozSupToOrder',s.id),ozSupQBtn('编辑','ozSupEdit',s.id),detail,ozSupQBtn('删除','ozSupDel',s.id)]
   :s.status==='待预约时间窗'
   ?(fbp?[ozSupEditBtn('预约时间窗','ozSupSlot',s.id),detail,more]:[ozSupEditBtn('预约时间窗','ozSupSlot',s.id),ozSupQBtn('设货位','ozSupCargo',s.id),detail,more])
   :s.status==='已预约'
   ?[ozSupEditBtn('填通行证','ozSupPass',s.id),ozSupQBtn('改约','ozSupSlot',s.id),detail,more]
   :s.status==='运输中'
   ?[ozSupEditBtn('确认交接','ozSupHand',s.id),detail,more]
   :[detail]
  return [
   `<b>${esc(s.id)}</b><div class="ozOlMeta"><span class="ozOlCat">${esc(s.created)} 创建</span></div>`,
   ozShopCell(s.shop),
   `<b>${esc(w.name)}</b><div class="ozOlMeta"><code>${esc(s.wh)}</code>${ozTag(fbp?'FBP':'FBO',fbp?'':'info')}</div>`,
   ozBadge(s.status)+`<span class="ozOlSub" style="white-space:nowrap" title="预约时间窗">${s.timeslot&&s.timeslot!=='—'?esc(s.timeslot):(s.status==='草稿'?'未约时间窗':'—')}</span>`,
   `<div class="ozOlPrice"><b>${ozNum(u)}</b><span class="ozOlSub" style="margin:0">件</span></div><span class="ozOlSub">${ozSupSku(s)} SKU · ${fbp?'不走货位':(s.cargo?ozNum(s.cargo)+' 个货位':'未定货位')}</span>`,
   ozActs(ops)
  ]
 })
 const head=ozHead('FBO 供货单',
  `草稿 → 货位 → 时间窗 → 通行证 → 交接 · 共 ${all.length} 单 · 待处理 ${pending} · 在途 ${ozNum(inTransit)} 件`,
  `<button class="primary" data-act="ozSupNew">${icon('Plus',14)} 新建供货单草稿</button>`)
 return `<div class="ozSupWrap">${head}${ozOlBar(chips,shopSel+ozSortSel('ozSupSort',sort,[['time','最近创建'],['units','件数最多']]),'搜索单号 / 目的仓')}${pg.rows.length?`<article class="card ozOlCard">${ozOlTable(['106px','110px','150px','160px','118px','230px'],['供货单','店铺','目的仓','状态 / 时间窗','数量 / SKU / 货位','操作'],rows)}${ozPager(pg)}
  <p class="hintTxt">每张供货单归属一家店铺的一个 FBO / FBP 目的仓；FBO 走 /v1/draft/direct/create → /v2/draft/supply/create → /v1/cargoes/create → /v2/supply-order/timeslot/list · update → /v1/supply-order/pass/create，FBP 走 /v1/fbp/draft/*（不走货位与通行证）。在途（已预约 / 运输中）数量已计入「补货计划」可售天数。创建草稿限流 2 次/分钟、50 次/小时。完整接口见右下角 API。</p></article>`
  :empty('当前筛选下没有供货单')}</div>`
}

function ozSupplyModal(id){
 const s=ozDb.supplies.find(x=>x.id===id);if(!s)return
 const w=ozSupWh(s),fbp=w.kind==='FBP',step=OZ_SUP_FLOW.indexOf(s.status),u=ozSupUnits(s),col=fbp?'FBP':'FBO'
 const lines=(s.lines||[]).map(l=>{const p=ozSupProd(s.shop,l.offerId);return [`<b>${esc(p?p.name:l.offerId)}</b><div class="ozOlMeta"><code>${esc(l.offerId)}</code></div>`,`<b>${ozNum(l.qty)}</b> 件`,p?ozNum((p.stocks&&p.stocks[col])||0)+' 件':'—']})
 const boxes=ozSupCargos(s).map(b=>[`<b>${esc(b.no)}</b>`,b.items.map(it=>{const p=ozSupProd(s.shop,it.offerId);return `${esc(p?p.name:it.offerId)} ×${it.qty}`}).join('、'),`<b>${ozNum(b.qty)}</b> 件`])
 const kv=[
  ['店铺',ozShopCell(s.shop)],
  ['目的仓',`${esc(w.name)}（${esc(s.wh)}）· ${esc(w.city)} · ${ozTag(fbp?'FBP 合作仓':'FBO 平台仓',fbp?'':'info')}`],
  ['状态',ozBadge(s.status)+(s.status==='已取消'?`<span class="ozOlSub"> ${esc(s.cancelledAt||'')} 取消（/v1/supply-order/cancel）</span>`:'')]
 ]
 if(step>=0)kv.push(['进度',ozSteps(OZ_SUP_FLOW,step)])
 kv.push(
  ['数量 / SKU'+(fbp?'':' / 货位'),`${ozNum(u)} 件 / ${ozSupSku(s)} SKU${fbp?'':' / '+ozNum(s.cargo||1)+' 个货位'}`],
  ['创建日期 / 时间窗',`${esc(s.created)} / ${esc(s.timeslot||'—')}`],
  ['司机 / 车辆',s.driver?`${esc(s.driver.name)} · ${esc(s.driver.plate)} · ${esc(s.driver.phone||'')}`:'—'],
  ['备注',s.note?esc(s.note):'—']
 )
 modal('供货单 · '+esc(s.id),ozKvTable(kv)+
 `<h4 class="apiDocSec">供货商品清单（${ozSupSku(s)} SKU · ${ozNum(u)} 件 · /v1/supply-order/bundle）</h4>`+
 table(['商品卡','供货数量','当前 '+col+' 库存'],lines)+
 (fbp?'<p class="hintTxt">FBP 合作仓不走 FBO 货位（/v1/cargoes/create 仅 FBO）：草稿阶段在 /v1/fbp/draft/direct/timeslot/get → edit 选时间窗，/v1/fbp/draft/direct/registrate 转供货单后按合作仓要求送货。</p>'
 :`<h4 class="apiDocSec">货位清单（${ozNum(s.cargo||1)} 个货位 · /v1/cargoes/create）</h4>`+table(['货位','装箱商品','件数'],boxes)+
 `<p class="hintTxt">货位 = 一个箱子或一个托盘，进仓前需按箱贴箱唛；到仓司机需提前提交姓名 / 车牌 / 电话换取通行证（/v1/supply-order/pass/create）。</p>`),true)
}

// ================= 销售监控 · 补货计划 =================
// 渠道组：平台仓（FBO / FBP，库存只读，补货走供货单）与卖家仓（FBS / rFBS，可改库存）
const OZ_RESTOCK_GRPS=[['平台仓',['FBO','FBP']],['卖家仓',['FBS','rFBS']]]
const OZ_RESTOCK_STATUS=['已断货','紧急','预警','正常','滞销']
const OZ_RESTOCK_STALE=60 // 可售天数 > 60 天视为滞销（周转偏慢）
const OZ_RESTOCK_CLS={'已断货':'bad','紧急':'bad','预警':'warn','正常':'ok','滞销':'gray'}
const ozRplDays=()=>+state.ozRplDays===7?7:14
function ozRestockCfg(){
 const c=ozDb.restockCfg||{},ok=v=>Number.isFinite(+v)&&+v>=0
 return {lead:ok(c.lead)?Math.round(+c.lead):7,safe:ok(c.safe)?Math.round(+c.safe):7}
}
// 在途：该店已预约 / 运输中的 FBO / FBP 供货单条目（已交接、已取消不计）
function ozInTransitOf(shop){
 const m={}
 ;(ozDb.supplies||[]).forEach(s=>{
  if(s.shop!==shop||!OZ_SUP_TRANSIT.includes(s.status))return
  const k=ozSupWh(s).kind;if(k!=='FBO'&&k!=='FBP')return
  ;(s.lines||[]).forEach(l=>{const o=l.offerId;m[o]=m[o]||{FBO:0,FBP:0};m[o][k]+=+l.qty||0})
 })
 return m
}
const ozCoverTxt=v=>v===null||v===undefined?'—':(v>=100?'99+':(v<10?v.toFixed(1):v.toFixed(0)))
// 使用历史成交价估算件数，跨组按明确的演示比例分摊。
function ozRestockRows(shops,days){
 const cfg=ozRestockCfg(),n=Math.min(days||14,OZ_DAYS),out=[]
 const gmap=new Map(ozProductGmv(shops,n).map(x=>[x.shop.i+'|'+x.p.offerId,x.p.price>0?x.gmv/x.p.price:0]))
 shops.forEach(s=>{
  const trans=ozInTransitOf(s.i)
  ozDb.products.filter(p=>p.shop===s.i&&p.audit==='已上架').forEach(p=>{
   const totalDaily=(gmap.get(s.i+'|'+p.offerId)||0)/n
   const groups=OZ_RESTOCK_GRPS.filter(([,keys])=>keys.some(k=>p.stocks?.[k]!==undefined))
   const tr=trans[p.offerId]||{}
   groups.forEach(([grp,keys])=>{
    const ratio=groups.length===1?1:grp==='平台仓'?.6:.4
    const daily=totalDaily*ratio
    const present=keys.filter(k=>p.stocks&&p.stocks[k]!==undefined)
    if(!present.length)return
    const stock=present.reduce((a,k)=>a+(+p.stocks[k]||0),0)
    const transit=grp==='平台仓'?present.reduce((a,k)=>a+(+tr[k]||0),0):0
    let status='正常',cover=null,suggest=0,outOn='—'
    if(daily>0){
     cover=stock/daily
     const target=daily*(cfg.lead+cfg.safe)
     suggest=Math.max(0,Math.ceil(target-stock-transit))
     if(stock===0)status='已断货'
     else if(cover<=cfg.lead)status='紧急'
     else if(cover<=cfg.lead+cfg.safe)status='预警'
     else if(cover>OZ_RESTOCK_STALE)status='滞销'
     if(cover<=OZ_RESTOCK_STALE)outOn=ozDay(OZ_HIST-1+Math.max(1,Math.floor(cover)))
    }else status=stock>0?'滞销':'正常'
    const stockKey=present.slice().sort((a,b)=>(+p.stocks[b]||0)-(+p.stocks[a]||0))[0]
    let whKind='',whId=''
    if(grp==='平台仓'){
     whKind=present.includes('FBO')?'FBO':'FBP'
     whId=whKind==='FBO'?((ozFboWhOf(s.i,p.offerId)||{}).id||''):((ozWarehouses.find(w=>w.shop===s.i&&w.kind==='FBP')||{}).id||'')
    }
    out.push({p,shop:s,grp,stock,transit,ratio,daily,cover,status,suggest,outOn,stockKey,whKind,whId,key:ozPk(p)+'|'+grp})
   })
  })
 })
 return out
}
const ozRestockRowByKey=k=>ozRestockRows(ozScoped(),ozRplDays()).find(r=>r.key===k)

function ozRestockPage(shops){
 const days=ozRplDays(),cfg=ozRestockCfg()
 const allScope=ozRestockRows(shops,days)
 const fshop=ozSupShopVal(shops,'ozRplShop')
 const all=allScope.filter(r=>!fshop||String(r.shop.i)===fshop)
 const grp=state.ozRplGrp||'',st=state.ozRplSt||'',q=(state.ozQ||'').toLowerCase(),sort=state.ozRplSort||'cover'
 const cnt=s=>all.filter(r=>r.status===s).length
 const sc=r=>r.cover===null?999:r.cover
 const sorts={cover:(a,b)=>sc(a)-sc(b),suggest:(a,b)=>b.suggest-a.suggest||sc(a)-sc(b),daily:(a,b)=>b.daily-a.daily,stock:(a,b)=>a.stock-b.stock}
 const base=all.filter(r=>(!grp||r.grp===grp)&&(!st||r.status===st)).filter(r=>!q||[r.p.name,r.p.offerId,r.shop.name,r.shop.short].join(' ').toLowerCase().includes(q))
 const pg=ozPage(base.slice().sort(sorts[sort]||sorts.cover),10)
 const risk=cnt('已断货')+cnt('紧急'),need=all.filter(r=>r.suggest>0).length
 const chips=[['','全部',all.length],...OZ_RESTOCK_STATUS.map(s=>[s,s,cnt(s)])].map(([v,l,n])=>ozChip('ozRplSt',v,`${l} ${n}`,st)).join('')
 const grpChips=[['','全部渠道 '+all.length],...OZ_RESTOCK_GRPS.map(([g])=>[g,g+' '+all.filter(r=>r.grp===g).length])].map(([v,l])=>ozChip('ozRplGrp',v,l,grp)).join('')
 const sep='<span aria-hidden="true" style="width:1px;height:18px;background:#e3e6f0;margin:0 4px"></span>'
 const daySel=ozSortSel('ozRplDays',String(days),[[14,'近 14 天日均'],[7,'近 7 天日均']])
 const sortSel=ozSortSel('ozRplSort',sort,[['cover','可售天数从短到长'],['suggest','建议补货量从多到少'],['daily','日均销量从多到少'],['stock','可售库存从低到高']])
 // 多店铺：按店铺的断货风险小结，点店名即按该店筛选（同店风险数一眼可见）
 const shopRisk=i=>{const rs=allScope.filter(r=>r.shop.i===i);return {n:rs.length,risk:rs.filter(r=>r.status==='已断货'||r.status==='紧急').length}}
 const shopChips=shops.length>1?`<div class="ozOlChips"><span style="font-size:12px;color:#8a93a8;align-self:center;padding-right:2px">按店铺</span>${[['','全部 '+allScope.length],...shops.map(s=>{const x=shopRisk(s.i);return [String(s.i),`${s.short} ${x.n}${x.risk?' · 风险 '+x.risk:''}`]})].map(([v,l])=>ozChip('ozRplShop',v,l,fshop)).join('')}</div>`:''
 const rows=pg.rows.map(r=>{
  const p=r.p,key=r.key
  const ops=r.grp==='平台仓'
   ?(r.whId?[ozSupEditBtn('生成草稿','ozRplGo',key),ozSupQBtn('详情','ozDetail',ozPk(p),'product')]:[`<button type="button" class="ozOlEdit" disabled title="该店铺没有 ${esc(r.whKind)} 目的仓，无法建供货单">生成草稿</button>`,ozSupQBtn('详情','ozDetail',ozPk(p),'product')])
   :[ozSupEditBtn('改库存','ozStock',ozPk(p)),ozSupQBtn('详情','ozDetail',ozPk(p),'product')]
  return [
   ozOlProd(p),
   `${ozShopCell(r.shop.i)}<div class="ozOlMeta">${ozTag(r.grp==='平台仓'?(r.whKind==='FBP'?'FBP 合作仓':'FBO 平台仓'):'卖家仓',r.grp==='平台仓'?(r.whKind==='FBP'?'':'info'):'ok')}</div>`,
   `<div class="ozOlPrice"><b>${r.daily>0?r.daily.toFixed(1):'—'}</b><span class="ozOlSub" style="margin:0">件/天 · 估算 ${Math.round(r.ratio*100)}%</span></div><span class="ozOlSub">${r.suggest>0?'补 '+ozNum(r.suggest)+' 件':(r.daily>0?'暂无缺口':'无销量')}</span>`,
   `<b class="ozNum ${r.stock===0?'ozZero':''}">${ozNum(r.stock)}</b><span class="ozOlSub">${r.grp==='平台仓'?'走供货单':'可改库存'}</span>`,
   `<span class="ozOlSub" style="margin-top:0">${r.transit?'<b>'+ozNum(r.transit)+'</b> 件':'—'}</span>`,
   `<div class="ozOlPrice"><b>${ozCoverTxt(r.cover)}</b><span class="ozOlSub" style="margin:0">天</span></div><span class="ozOlSub">含在途</span>`,
   `<small style="white-space:nowrap" title="按当前销速预计断货日期">${r.outOn==='—'?'—':esc(r.outOn)}</small>`,
   `<span class="ozOlState ${OZ_RESTOCK_CLS[r.status]}">${r.status}</span>`,
   ozActs(ops)
  ]
 })
 const head=ozHead('补货计划',
  `按近 ${days} 天日均销量 · 提前期 ${cfg.lead} 天 / 安全 ${cfg.safe} 天 · 断货风险 ${risk} · 预警 ${cnt('预警')} · 有缺口 ${need} · 滞销 ${cnt('滞销')}`,
  `<button class="primary" data-act="ozRplCfg">${icon('Settings',14)} 补货参数</button>`)
 return `<div class="ozSupWrap">${head}${ozOlBar(chips+sep+grpChips,'','搜索商品 / offer_id')}<div class="ozOlBar">${shopChips}<div class="ozOlTools">${daySel}${sortSel}</div></div>${pg.rows.length?`<article class="card ozOlCard">${ozOlTable(['auto','112px','96px','78px','56px','72px','66px','78px','132px'],['商品','店铺 / 渠道','日均 / 建议','可售库存','在途','可售天数','预计断货','状态','操作'],rows)}${ozPager(pg)}
  <p class="hintTxt">口径：按历史成交金额和成交价估算日销量。双渠道模拟分配为平台仓 60%、卖家仓 40%，单渠道 100%。现货可售天数不含在途；建议量扣除已预约及运输中的供货，需另核到货时间。现货为 0 且有需求 → 已断货；可售天数 ≤ ${cfg.lead} 天 → 紧急；≤ ${cfg.lead + cfg.safe} 天 → 预警；&gt; ${OZ_RESTOCK_STALE} 天或无销量 → 滞销。建议补货量 = ⌈日均销量 ×（${cfg.lead} + ${cfg.safe}）− 库存 − 在途⌉。平台仓「生成草稿」预填建议量建供货单草稿；卖家仓「改库存」走 /v2/products/stocks。</p></article>`
  :empty('当前筛选下没有可补货的在售商品')}</div>`
}

function ozRplCfgModal(){
 const c=ozRestockCfg()
 modal('补货参数',`<p class="muted">补货参数只影响「补货计划」的可售天数判定与建议补货量，不改平台数据；自动化规则「可售天数」触发源共用同一套计算。</p>
  <div class="ozFormGrid">
   <label class="ozFld">备货提前期（天）<em>下单到 FBO 入仓可售的天数（头程 + 入仓预约）</em><input id="ozRplLead" type="number" min="0" max="60" step="1" value="${c.lead}"><span class="ozFldErr"></span></label>
   <label class="ozFld">安全天数（天）<em>覆盖需求波动的缓冲天数</em><input id="ozRplSafe" type="number" min="0" max="60" step="1" value="${c.safe}"><span class="ozFldErr"></span></label>
  </div>
  <div class="ozDlgNote">${icon('Warehouse',15)}<span>可售天数 ≤ 备货提前期 ${c.lead} 天为「紧急」、≤ ${c.lead + c.safe} 天为「预警」、&gt; ${OZ_RESTOCK_STALE} 天为「滞销」；建议补货量 = ⌈日均销量 ×（${c.lead} + ${c.safe}）− 可售库存 − 在途⌉。</span></div>
  <div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="ozRplCfgDo">保存参数</button></div>`,true)
}
function ozRplCfgDo(){
 const val=id=>(((document.getElementById(id)||{}).value)||'').trim()
 const bad=(id,msg)=>{const e=document.getElementById(id);if(e){const er=e.closest('.ozFld')&&e.closest('.ozFld').querySelector('.ozFldErr');if(er)er.textContent=msg;e.focus()}notify(msg);return true}
 const lead=val('ozRplLead'),safe=val('ozRplSafe')
 if(!/^\d+$/.test(lead)||+lead>60)return bad('ozRplLead','备货提前期需为 0–60 的整数')
 if(!/^\d+$/.test(safe)||+safe>60)return bad('ozRplSafe','安全天数需为 0–60 的整数')
 const before=ozDb.restockCfg
 ozDb.restockCfg={lead:+lead,safe:+safe}
 if(!ozSave()){ozDb.restockCfg=before;return notify('保存失败，已保留原参数')}
 dialog.close();notify('已保存补货参数：备货提前期 '+lead+' 天 · 安全天数 '+safe+' 天');return render()
}
function ozSupFill(){
 const els=[...document.querySelectorAll('[data-ozsq]')]
 els.forEach(el=>{const v=+el.dataset.sug||0;el.value=v>0?v:0})
 notify('已按建议补货量填入 '+els.filter(el=>+el.value>0).length+' / '+els.length+' 个商品，可再手工调整')
}

function ozSupNewModal(whId,prefill,editId){
 const whs=ozWarehouses.filter(w=>ozInScope(w.shop)&&(w.kind==='FBO'||w.kind==='FBP'))
 if(!whs.length)return notify('当前范围内没有 FBO / FBP 仓库，无法创建供货单')
 const ed=editId?ozDb.supplies.find(x=>x.id===editId):null
 if(editId&&!ed)return notify('供货单不存在')
 const w=whs.find(x=>x.id===(ed?ed.wh:whId))||whs.find(x=>String(x.shop)===String(state.ozSupShop||''))||whs[0]
 const fbp=w.kind==='FBP',cfg=ozRestockCfg()
 const rrows=ozRestockRows([ozShop(w.shop)],14).filter(r=>r.grp==='平台仓'&&r.whKind===w.kind)
 const seen=new Set(rrows.map(r=>r.p.offerId))
 const cur=ed?Object.fromEntries((ed.lines||[]).map(l=>[l.offerId,+l.qty||0])):(prefill||{})
 // 编辑时清单里不在当前补货行里的商品（如下架）仍列出，避免丢行
 const extra=ed?(ed.lines||[]).filter(l=>!seen.has(l.offerId)).map(l=>{const p=ozSupProd(w.shop,l.offerId);return {p:p||{name:l.offerId,offerId:l.offerId},stock:p?(+((p.stocks||{})[w.kind])||0):0,transit:0,daily:0,cover:null,suggest:0}}):[]
 const rows=rrows.map(r=>({p:r.p,stock:r.stock,transit:r.transit,daily:r.daily,cover:r.cover,suggest:r.suggest})).concat(extra)
 rows.sort((a,b)=>(a.cover===null?999:a.cover)-(b.cover===null?999:b.cover))
 const cargo=ed?(+ed.cargo||1):1
 const title=ed?(ed.status==='草稿'?'编辑供货单草稿 · ':'修改供货清单 · ')+ed.id:'新建供货单草稿'
 const submit=ed?(ed.status==='草稿'?'保存草稿':'提交改清单'):'创建草稿'
 const noteTxt=ed?(ed.status==='草稿'?'草稿改动只在本机演示态生效；转供货单（'+ozSupApi(w.kind,'toOrder')+'）之后改清单走 /v1/supply-order/content/update/validation → /v1/supply-order/content/update。':'改清单先校验 /v1/supply-order/content/update/validation 再提交 /v1/supply-order/content/update；提交后需重新核对货位与时间窗。'):(fbp?'创建的是 FBP 草稿（/v1/fbp/draft/direct/create）：后续在草稿上校验 /v1/fbp/draft/direct/product/validate、选时间窗 /v1/fbp/draft/direct/timeslot/get · edit，再 /v1/fbp/draft/direct/registrate 转供货单（不走 FBO 货位与通行证）。':'创建的是 FBO 草稿（/v1/draft/direct/create，未占货位、未约时间窗），下一步到列表里「转供货单」（/v2/draft/supply/create）。')
 modal(title,`<p class="muted">${ed?'':''}目的仓确定后，为要补货的在售商品填数量（可按建议量一键填入）；${noteTxt}</p>
  <div class="ozModalRow"><label>目的仓<select id="ozSW" data-ozsupwh ${ed?'disabled':''}>${ozScoped().map(s=>{const ws=whs.filter(x=>x.shop===s.i);return ws.length?`<optgroup label="${esc(s.short)} · ${esc(s.scheme)}">${ws.map(x=>`<option value="${x.id}" ${x.id===w.id?'selected':''}>${esc(x.name)} · ${x.kind}</option>`).join('')}</optgroup>`:''}).join('')}</select></label>
   ${fbp?'<label>货位数<input value="—（FBP 不走 FBO 货位）" disabled></label>':`<label>货位数（箱 / 托盘）<input id="ozSC" type="number" min="1" max="50" value="${cargo}"></label>`}</div>
  <div class="ozOlBar" style="padding:0;border:0;margin:6px 0"><span class="hintTxt" style="margin:0">在售商品 ${rows.length} 个 · 日均按近 14 天 · 备货提前期 ${cfg.lead} 天 / 安全 ${cfg.safe} 天</span><button type="button" class="bulkBtn" data-act="ozSupFill">按建议量填入</button></div>
  <div class="wrap" style="max-height:300px;overflow:auto"><table><thead><tr><th>补货商品（${esc(ozShop(w.shop).name)} · 已上架）</th><th style="width:68px">当前库存</th><th style="width:52px">在途</th><th style="width:78px">日均 / 可售</th><th style="width:54px">建议</th><th style="width:110px">补货数量</th></tr></thead><tbody>
  ${rows.map(r=>`<tr><td><b>${esc(r.p.name)}</b><br><small>${esc(r.p.offerId)}</small></td><td>${ozNum(r.stock)} 件</td><td>${r.transit?ozNum(r.transit)+' 件':'—'}</td><td>${r.daily>0?r.daily.toFixed(1)+' 件/天':'—'}<br><small>${r.cover===null?'—':'可售 '+ozCoverTxt(r.cover)+' 天'}</small></td><td>${r.suggest>0?'<b>'+ozNum(r.suggest)+'</b>':'—'}</td><td><input type="number" min="0" max="99999" value="${cur[r.p.offerId]||0}" data-ozsq="${esc(r.p.offerId)}" data-sug="${r.suggest}" aria-label="${esc(r.p.offerId)} 补货数量" style="width:92px"></td></tr>`).join('')}
  </tbody></table></div>
  <div class="ozModalRow"><label>备注<input id="ozSN" value="${esc(ed?(ed.note||''):'')}" placeholder="选填，例如：冬季备货第一批"></label></div>
  <input type="hidden" id="ozSEdit" value="${esc(ed?ed.id:'')}">
  <div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="ozSupNewDo">${submit}</button></div>`,true)
  // 目的仓切换时按新仓所属店铺重建商品清单；同店已填数量保留
  const sel=document.getElementById('ozSW')
  if(sel&&!ed)sel.onchange=()=>{const keep={};document.querySelectorAll('[data-ozsq]').forEach(el=>{const q=Math.round(+el.value||0);if(q>0)keep[el.dataset.ozsq]=q});ozSupNewModal(sel.value,keep)}
}

function ozSupplyOrderFormRead(){
 const whId=((document.getElementById('ozSW')||{}).value)||''
 const el=document.getElementById('ozSC')
 const cargo=el?Math.max(1,Math.round(+el.value||1)):0
 const note=(((document.getElementById('ozSN')||{}).value)||'').trim()
 const editId=(((document.getElementById('ozSEdit')||{}).value)||'').trim()
 const lines=[]
 document.querySelectorAll('[data-ozsq]').forEach(el=>{
  const qty=Math.round(+el.value||0)
  if(qty>0)lines.push({offerId:el.dataset.ozsq,qty})
 })
 return {whId,cargo,hasCargo:!!el,note,editId,lines}
}