// 固定演示汇率。库存、订单、活动是当前快照，报表使用所选周期。
const rates={CNY:['¥',1],USD:['US$',.14],MYR:['RM',.62],THB:['฿',4.8],PHP:['₱',8],SGD:['S$',.19],VND:['₫',3500]}
state.currency='CNY'
db.log??=[]
db.steps??={}
db.tasks??=[]
const nowStr=()=>new Date().toLocaleString()
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))
const scopeTools=()=>current.name==='经营看板'?'':('<select aria-label="时间范围" data-scope="days">'+[7,14,30].map(n=>`<option value="${n}" ${state.days===n?'selected':''}>近 ${n} 天</option>`).join('')+'</select>')+'<select aria-label="显示币种" data-scope="currency">'+Object.keys(rates).map(c=>`<option ${state.currency===c?'selected':''}>${c}</option>`).join('')+'</select><button data-act="more" aria-label="更多操作">'+icon('Settings',16)+'</button>'
const btn=(label,act,key='',cls='text')=>`<button class="${cls}" data-act="${act}" data-key="${key}">${label}</button>`
const inScope=t=>scoped().some(s=>s.i===t.shop)
const stage=o=>db.steps[o.number]||'待安排出货'
const orderStatus=o=>stage(o)==='出货记录'?'运输中':o.status
const pending=()=>orders.filter(o=>scoped().includes(o.shop)&&orderStatus(o)==='待发货')
const queue=()=>db.tasks.filter(inScope)
// —— 商品域：币种、草稿状态与范围 ——
const decFor=c=>c==='VND'?0:2
const fmtCur=(v,c)=>rates[c]?rates[c][0]+Number(v).toLocaleString('en-US',{minimumFractionDigits:decFor(c),maximumFractionDigits:decFor(c)}):money(v)
const cnyToLocal=(v,code)=>+(v*rates[siteCurrency[code]][1]).toFixed(decFor(siteCurrency[code]))
const localToCny=(v,code)=>v/rates[siteCurrency[code]][1]
// 发布预检（preflight）在下方定义；此处按预检结果判断草稿是否完善。
function draftComplete(d){return preflight(d).every(x=>x.ok||x.warn)}
function draftState(d){
 if(!draftComplete(d))return '编辑中'
 const ts=d.targets||[]
 if(!ts.length)return '待发布'
 if(ts.some(t=>t.status==='发布中'))return '发布中'
 if(ts.some(t=>t.status==='待发布'))return '待发布'
 if(ts.some(t=>['失败','待核实'].includes(t.status)))return ts.some(t=>t.status==='成功')?'部分失败':'发布失败'
 return '已发布'
}
const draftInScope=d=>{
 const ss=scoped()
 if(d.type==='standard')return d.shopIdx!=null&&ss.some(s=>s.i===d.shopIdx)
 return ss.some(s=>d.merchantId&&s.merchantId===d.merchantId)||(d.targets||[]).some(t=>ss.some(s=>s.i===t.shopIdx))
}
const drafts=()=>db.drafts.filter(draftInScope)
const shopItemState=si=>si.status==='下架'?'下架':si.models.every(m=>m.stock===0)?'售罄':si.status
const stateTag=s=>status(s,['失败','待核实','编辑中','部分失败','发布失败','待授权','下架','售罄'].includes(s))
const getDraft=id=>db.drafts.find(d=>d.id===id)
const getShopItem=(shopIdx,itemId)=>db.shopItems.find(x=>x.shopIdx===shopIdx&&x.itemId===itemId)
const member=id=>members.find(m=>m.id===id)||null
const userName=id=>member(id)?.name||'—'
function whoCell(d){
 const c=member(d.claimedBy)||member('u1'),a=member(d.assignee)
 return `<div class="who"><i>${c.ini}</i><div><b>${esc(c.name)}</b><small>认领 ${esc((d.claimedAt||'—').slice(5,16))}</small>${a&&a.id!==c.id?`<small>转交 ${esc(a.name)}</small>`:''}</div></div>`
}
// 软权限：非负责人（含管理员）打开/保存/发布他人认领的草稿时自动接管为负责人并记操作记录。
function touchOwner(d){
 if(!d)return false
 const cm=member(state.user);if(!cm||d.assignee===cm.id)return false
 const prev=member(d.assignee)||member(d.claimedBy)
 d.assignee=cm.id;d.updatedAt=nowStr()
 log(d.shopIdx??(d.targets?.[0]?.shopIdx??stores.findIndex(s=>s.merchantId===d.merchantId)),'接管草稿（原负责人 '+(prev?.name||'—')+'→'+cm.name+'） · '+(d.name||d.id),{draftId:d.id})
 return true
}
const alerts={'AI 自动化':['待人工确认',()=>queue().filter(t=>!t.done).length],采集箱:['发布失败或待核实',()=>drafts().reduce((n,d)=>n+(d.targets||[]).filter(t=>['失败','待核实'].includes(t.status)).length,0)],平台活动:['即将截止',()=>scoped().length],广告投放:['余额不足',()=>scoped().filter(s=>s.i===1).length],我的订单:['待发货',()=>pending().length],售后管理:['待处理退款',()=>scoped().length],结算对账:['账单差异',()=>scoped().filter(s=>s.i===4).length]}
function reminder(name){
 const [label,count]=alerts[name]||[],n=count?.()
 return n?`<sup title="${label} · ${n}">${n}</sup>`:''
}
const cards=items=>'<div class="stats">'+items.map(([k,v])=>`<div class="card stat"><small>${k}</small><strong>${v}</strong></div>`).join('')+'</div>'
const listPanel=(head,rows)=>rows.length?panel(head,rows):empty('当前范围暂无符合条件的记录')
const strip=(names,active)=>tabs(names.split(' '),state.tab||active||names.split(' ')[0])
const period=()=>day(1-state.days)+' – '+day(0)+' · '+scoped().length+' 家店铺 · '+state.currency
function business({name,group,detail}){
 if(detail)return operations(name)
 if(name==='经营看板')return dashboard(name)
 if(['商品分析','流量分析'].includes(name)){
   ops.topic=name.slice(0,2)
   return title(name,period(),opButton('info','','指标口径'))+analysisView()
 }
 if(group==='订单管理')return transactions(name)
 if(group==='商品管理')return merchandise(name)
 if(group==='财务管理')return finance(name)
 if(name==='AI 自动化')return automation()
 return growthPage(name)
}
const shipping=['待安排出货','待打印面单','待交接','出货记录']
function transactions(name){
 const choices={我的订单:'全部 待付款 待发货 运输中 已完成 已取消',批量发货:shipping.join(' '),物流追踪:'全部物流 待揽收 运输中 物流异常 已签收',售后管理:'取消申请 退货退款 争议处理 售后记录'}[name]
 const tab=state.tab||choices.split(' ')[0],ship=name==='批量发货'
 const rows=orders.filter(o=>scoped().includes(o.shop)).map(o=>{
   const st=orderStatus(o)
   const label={我的订单:st,批量发货:o.status==='待发货'?stage(o):'',物流追踪:st==='已完成'?'已签收':st==='运输中'?(o.shop.i===2?'物流异常':'运输中'):'待揽收',售后管理:o.after?'退货退款':''}[name]
   return label&&(tab.startsWith('全部')||label===tab)?[o.number,storeLabel(o.shop),o.product,money(o.amount),status(label,['物流异常','退货退款','待发货'].includes(label))]:null
 }).filter(Boolean)
 return title(current.public?'公共订单管理':name,'与公共工作台共享订单 · 12/16 样本，独立于经营报表',ship&&tab!==shipping[3]&&rows.length?btn(['安排出货','模拟打印面单','确认交接'][shipping.indexOf(tab)],'ship',tab,'primary'):btn('操作记录','history'))+
 strip(choices)+listPanel(['订单编号','店铺','商品','订单金额','状态'],rows)
}
// ================= 商品管理：采集箱 / 在线商品 / 发布记录 / 模板管理 =================
let picked=new Set(),visibleDraftIds=[]
function selectFilter(key,label,options){
 return `<select aria-label="${label}" data-filter="${key}"><option value="">全部${label}</option>${options.map(([v,t])=>`<option value="${v}" ${String(state[key])===String(v)?'selected':''}>${t}</option>`).join('')}</select>`
}
const fmtPriceRange=s=>fmtCur(s.priceLimit[0],siteCurrency[s.code])+' – '+fmtCur(s.priceLimit[1],siteCurrency[s.code])
function shopPriceIssue(d,s){
 const bad=d.models.filter(m=>{const p=cnyToLocal(m.price,s.code);return !(p>=s.priceLimit[0]&&p<=s.priceLimit[1])})
 return bad.length?('售价超出 '+siteCurrency[s.code]+' 价格区间（'+fmtPriceRange(s)+'）：'+bad.map(m=>m.sku||m.label).join('、')):''
}
const activeTargets=d=>(d.targets||[]).filter(t=>t.status!=='失败'&&t.status!=='待核实')
// 目标店铺粒度：已认领分配的店铺（taskId 为空）允许创建发布任务；已创建任务/已发布/同站点已占用的店铺不可再选。
function eligibleTargets(d){
 const ts=d.targets||[],liveTask=t=>!!t.taskId&&['待发布','发布中','成功'].includes(t.status)
 if(d.type==='standard'){
  const s=stores[d.shopIdx],has=ts.some(liveTask),done=ts.some(t=>t.taskId&&t.status==='成功'),off=db.disabled.includes(s.i)
  return [{s,disabled:has||off,assigned:false,reason:has?(done?'已发布成功':'已有发布任务'):off?'待授权':''}]
 }
 const active=activeTargets(d)
 return stores.filter(s=>s.mode==='global'&&s.merchantId===d.merchantId).map(s=>{
  const mine=ts.find(t=>t.shopIdx===s.i),off=db.disabled.includes(s.i)
  if(mine&&active.includes(mine)&&liveTask(mine))return {s,disabled:true,assigned:false,reason:mine.status==='成功'?'已发布成功':'已有发布任务 '+(mine.taskId||'')}
  if(mine&&active.includes(mine))return {s,disabled:off,assigned:!off,reason:off?'店铺待授权':'已认领分配，待发布'}
  if(mine)return {s,disabled:true,assigned:false,reason:mine.status==='待核实'?'任务结果待核实（RESULT_UNKNOWN），请先在任务详情重新查询结果':'上次发布失败，请在发布记录 / 任务详情重新发布'}
  if(active.some(t=>t.shopRegion===s.code))return {s,disabled:true,assigned:false,reason:'该站点已有目标/已发布店铺（每站点限 1 家店）'}
  if(off)return {s,disabled:true,assigned:false,reason:'店铺待授权'}
  return {s,disabled:false,assigned:false,reason:''}
 })
}
const canRemoveDraft=d=>!d.globalItemId&&!(d.targets||[]).some(t=>t.taskId||t.status==='成功')
// 列表 / 店铺视图统一的主按钮（按草稿状态切换）
const isLaunched=d=>!!d&&(d.targets||[]).some(t=>t.status==='成功'&&t.itemId)
function draftPrimaryBtn(d){
 if(d.type==='global'&&isLaunched(d))return btn('在线商品管理','inOnline',d.id,'primary')
 const st=draftState(d)
 const canP=eligibleTargets(d).some(o=>!o.disabled&&!shopPriceIssue(d,o.s))
 const stdItem=(d.targets||[]).find(t=>t.status==='成功'&&t.itemId)
 if(!draftComplete(d))return btn('修复校验项','draftEdit',d.id,'primary')
 if(d.type==='standard')return st==='已发布'&&stdItem?btn('查看店铺商品','viewShopItem',d.shopIdx+':'+stdItem.itemId,'ghost'):btn('发布','draftPublish',d.id,'primary')
 if(!d.globalItemId)return btn('创建并发布','draftPublish',d.id,'primary')
 if(st==='已发布')return canP?btn('追加店铺','draftPublish',d.id,'ghost'):btn('全球详情','globalView',d.id,'ghost')
 if(canP)return btn('发布到店铺','draftPublish',d.id,'primary')
 return btn('全球详情','globalView',d.id,'primary')
}
// 发布预检：结构校验 + 已分配站点换算价校验
function preflight(d){
 const items=[],add=(ok,label,hint='')=>items.push({ok,label,hint})
 add(!!d.name,'商品名称（item_name · ≤120 字符）',d.name?((d.name.length>120?'超出 120 字符（当前 '+d.name.length+'）':'')):'')
 if((d.name||'').length>120)items[items.length-1].ok=false
 add((d.description||'').length<=3000,'商品描述（description · ≤3000 字符）',(d.description||'').length?'当前 '+(d.description||'').length+' 字符':'选填')
 Object.entries(d.locale||{}).forEach(([si,lo])=>{const s=stores[+si];if(!s||(!lo.name&&!lo.desc))return;const ok=(lo.name||'').length<=120&&(lo.desc||'').length<=3000;items.push({ok,label:'站点本地化 · '+s.code+' '+s.name+'（本地标题 ≤120 / 描述 ≤3000）',hint:ok?'已填 '+((lo.name||'').length)+' / '+((lo.desc||'').length)+' 字符；发布成功时按 product.update_item 写入该店（'+s.lang+'）':'本地标题或本地描述超长'})})
 add(!!d.categoryId,'类目（category_id）')
 ;(attrVisible(categoryAttrs[d.categoryId]||[],d.attributes)).forEach(a=>{const filled=!!(d.attributes&&String(d.attributes[a.id]||'').trim());if(a.required||filled)add(filled,'类目属性：'+a.name+(a.required?'（必填）':'（选填）'))})
 // 尺码表：按 size_chart_limit（get_global_item_limit / product.get_item_limit）判断支持与必填
 {const scS=draftShop(d),scL=sizeChartLimit(d.categoryId,scS),scE=effectiveSizeChart(d),scOk=!!(scE&&((scE.type==='image'&&scE.imageId)||(scE.type==='template'&&scE.sizeChartId)))
  if(scL.supported)add(!scL.mandatory||scOk,'尺码表（size_chart_info'+(scL.mandatory?' · 该类目必填 size_chart_mandatory=true':' · 选填')+'）',scOk?(scE.type==='template'?'模板尺码表 size_chart_id '+scE.sizeChartId+(scE.auto?'（类目默认，自动带出）':''):'图片尺码表 size_chart '+scE.imageId):'请在「销售资料 → 尺码表」选择'+(scL.template?'模板尺码表或图片尺码表':'图片尺码表（跨境店 / 全球商品用 size_chart 图片）'))}
 if(d.type==='global')add(!!d.brand,'品牌（brand_id）')
 add(!!(d.images&&d.images.length),'商品图片（1–9 张）',d.images&&d.images.length?'已选 '+d.images.length+' 张，首张为主图':'模拟 media.upload_image')
 if((d.images||[]).length>9)add(false,'商品图片不超过 9 张','当前 '+d.images.length+' 张')
 {const v=d.video&&typeof d.video==='object'?d.video:(d.video?assetById(d.video):null);if(v)add(!(v.dur&&(v.dur<10||v.dur>60)),'商品视频（MP4 · 10–60 秒 · ≤30MB）',v.name+(v.dur?' · '+v.dur+'s':'')+(v.size?' · '+v.size:''))}
 add(d.models&&d.models.length>0,'至少 1 个 SKU')
 const bad=(d.models||[]).filter(m=>!m.sku||!(m.price>0)||Math.abs(m.price*100-Math.round(m.price*100))>1e-6||!(m.stock>=0)||!Number.isInteger(m.stock))
 if(bad.length)add(false,'各 SKU 的 SKU 编码 / 售价（>0，最多 2 位小数）/ 库存（≥0 整数）',bad.map(m=>m.label||'未命名').join('、'))
 const skus=(d.models||[]).map(m=>m.sku).filter(Boolean)
 if(skus.length!==new Set(skus).size)add(false,'SKU 编码不重复')
 const badSku=(d.models||[]).filter(m=>m.sku&&(!/^[A-Za-z0-9_-]+$/.test(m.sku)||m.sku.length>100))
 if(badSku.length)add(false,'SKU 编码格式（仅字母 / 数字 / - / _，≤100 字符）',badSku.map(m=>m.sku).join('、'))
 ;(d.tier||[]).forEach(t=>{if((t.options||[]).length>20)add(false,'规格「'+(t.name||'未命名')+'」规格值不超过 20 个','当前 '+t.options.length+' 个')})
 {const dims=(d.tier||[]).filter(t=>t.name&&t.options&&t.options.length);if(dims.length){const n=dims.reduce((a,t)=>a*t.options.length,1);if((d.models||[]).length!==n)add(false,'SKU 行数与规格组合一致','规格组合 '+n+' 个，当前 '+(d.models||[]).length+' 行；可点规格区「按规格重新生成 SKU」')}}
 add(typeof d.weight==='number'&&d.weight>0&&d.weight<=100,'重量（kg · 0–100）',d.weight>100?'当前 '+d.weight+' kg 超出 100kg 上限':'')
 add(Number.isInteger(d.daysToShip)&&d.daysToShip>=1&&d.daysToShip<=10,'发货天数（days_to_ship · 1–10 整数）',(d.daysToShip<1||d.daysToShip>10||!Number.isInteger(d.daysToShip))?'当前 '+d.daysToShip+'，需为 1–10 的整数':'')
 if(d.dim&&(d.dim.l||d.dim.w||d.dim.h)){const okD=[d.dim.l,d.dim.w,d.dim.h].every(x=>Number.isInteger(x)&&x>0&&x<=200);items.push({ok:okD,label:'包装尺寸（cm · 正整数 1–200）',hint:okD?`${d.dim.l}×${d.dim.w}×${d.dim.h}`:'宽 / 长 / 高需为 1–200 的整数（cm）'})}
 else add(true,'包装尺寸（cm）','未填写，可能影响运费估算')
 add(Number.isInteger(d.warranty??0)&&(d.warranty??0)>=0&&(d.warranty??0)<=1200,'保修期（月 · 0–1200 整数）',(d.warranty||0)?'当前 '+(d.warranty??0)+' 个月':'无保修')
 if((d.remark||'').length>100)add(false,'全球商品货号 item_sku 不超过 100 字符','当前 '+d.remark.length+' 字符')
 if(d.type==='standard')add(d.shopIdx!=null,'目标店铺（普通商品直接发布）')
 else{
  if(d.type==='global'){const gp=(d.targets||[]).filter(t=>t.status==='成功'&&t.taskId);add(true,'全球商品（global_item_id）',d.globalItemId?d.globalItemId+(gp.length?' · 已发布 '+gp.length+' 个站点':' · 已创建，尚未发布'):'尚未创建；点「创建全球商品」或在发布时先调用 add_global_item')}
  const o=eligibleTargets(d)
  const assigned=o.filter(x=>x.assigned),published=(d.targets||[]).filter(t=>t.status==='成功'&&t.taskId)
  if(!assigned.length&&!published.length)add(true,'目标店铺','尚未分配店铺，发布时可选择')
  assigned.forEach(x=>{const iss=shopPriceIssue(d,x.s);add(!iss,x.s.name+' 换算价在价格区间内',iss||fmtPriceRange(x.s))})
  published.forEach(t=>{const s=stores[t.shopIdx];if(!s)return;const iss=shopPriceIssue(d,s);if(iss)items.push({ok:false,warn:true,label:s.name+'（已发布）换算价超出价格区间',hint:iss+'；保存时不会同步到该店铺，可在店铺商品单独改价'})})
  // —— 额度 / 多仓 / 活动预留校验（对应官方可查到的限制接口）——
  const lim=merchantLimit(d.merchantId)
  if(!d.globalItemId){const used=db.drafts.filter(x=>x.type==='global'&&x.globalItemId&&x.merchantId===d.merchantId).length;add(used+1<=lim.globalItemLimit,'全球商品额度（global_product.get_global_item_limit）','已用 '+used+' / 上限 '+lim.globalItemLimit+' 个（新建全球商品时校验）')}
  const badLim=(d.models||[]).filter(m=>gTotal(m)>lim.stockLimit)
  add(!badLim.length,'SKU 多仓合计 ≤ stock_limit（get_global_item_limit）',badLim.length?badLim.map(m=>(m.label||'默认')+' 合计 '+gTotal(m)+' > '+lim.stockLimit).join('、'):'merchant 上限 '+lim.stockLimit+' / SKU')
  const tgtIds=[...new Set([...(d.targets||[]).filter(t=>t.status!=='失败').map(t=>t.shopIdx),...assigned.map(x=>x.s.i)])]
  tgtIds.map(i=>stores[i]).filter(Boolean).forEach(s=>{
   if(s.reservedStock>0){const bad=(d.models||[]).filter(m=>sumVals(shopVisibleLocs(s,m))<s.reservedStock);add(!bad.length,s.name+' 活动预留库存（该店绑定仓合计 ≥ '+s.reservedStock+'）',bad.length?bad.map(m=>(m.label||'默认')+' 当前 '+sumVals(shopVisibleLocs(s,m))).join('、')+'；绑定仓：'+shopLocIds(s).map(whShort).join(' + '):'绑定仓合计满足预留')}
   const pubHere=(d.targets||[]).some(t=>t.shopIdx===s.i&&t.status==='成功')
   if(!pubHere){const used=db.shopItems.filter(x=>x.shopIdx===s.i).length;add(used+1<=s.itemLimit,s.name+' 商品额度（product.get_item_limit）','已上架 '+used+' / 上限 '+s.itemLimit+' 件')}
  })
 }
 return items
}
const draftErrors=d=>preflight(d).filter(x=>!x.ok&&!x.warn).map(x=>x.label+(x.hint?'（'+x.hint+'）':''))
// —— 采集箱列表 ——
function draftMatches(d){
 const q=(state.q||'').toLowerCase()
 if(q&&!(d.name+String(d.globalItemId||'')+d.id+(d.categoryName||'')+(d.models||[]).map(m=>m.sku).join('')).toLowerCase().includes(q))return false
 if(state.fSite){
  const sites=d.type==='standard'?[stores[d.shopIdx]?.code]:[...new Set([...(d.targets||[]).map(t=>t.shopRegion),...stores.filter(s=>s.merchantId===d.merchantId).map(s=>s.code)])]
  if(!sites.includes(state.fSite))return false
 }
 if(state.fShop){
  const idx=+state.fShop
  const ok=d.type==='standard'?d.shopIdx===idx:(d.targets||[]).some(t=>t.shopIdx===idx)||(d.merchantId&&stores[idx]?.merchantId===d.merchantId)
  if(!ok)return false
 }
 if(state.fCat&&!catInSubtree(d.categoryId,state.fCat))return false
 if(state.fSrc&&(d.source?.type||'公共采集')!==state.fSrc)return false
 if(state.fOwner){if(state.fOwner==='__me'){if(d.assignee!==state.user&&d.claimedBy!==state.user)return false}else if(state.fOwner==='__none'){if(d.claimedBy||d.assignee)return false}else if(d.claimedBy!==state.fOwner&&d.assignee!==state.fOwner)return false}
 if(state.fTgt){const has=d.type==='standard'?d.shopIdx!=null:(d.targets||[]).length>0;if(state.fTgt==='none'&&has)return false;if(state.fTgt==='assigned'&&!has)return false}
 if(state.fPlatform){const pf=d.source?.platform||(d.source?.type==='本地新建'?'本地新建':'');if(pf!==state.fPlatform)return false}
 if(state.fAssignee){if(state.fAssignee==='__me'){if(d.assignee!==state.user)return false}else if(state.fAssignee==='__none'){if(d.assignee)return false}else if(d.assignee!==state.fAssignee)return false}
 if(state.fGlobal){
  const hasG=!!d.globalItemId,hasSuccess=(d.targets||[]).some(t=>t.status==='成功'),st=draftState(d)
  if(state.fGlobal==='none'&&(d.type==='standard'||hasG))return false
  if(state.fGlobal==='unpub'&&!(d.type==='global'&&hasG&&!hasSuccess))return false
  if(state.fGlobal==='pub'&&st!=='已发布')return false
  if(state.fGlobal==='fail'&&!['部分失败','发布失败'].includes(st))return false
 }
 return true
}
// 顶部范围（主体 / 市场 / 店铺）：用于裁剪列表里展示的目标店铺行，避免“选了 PH 却看到 MY 目标店”
const scopeActive=()=>!!(state.owner||state.market||(state.shop!==''&&state.shop!=null))
function inScopeShop(si){const s=stores[si];if(!s)return false;if(state.owner&&s.owner!==state.owner)return false;if(state.market&&s.market!==state.market)return false;if(state.shop!==''&&state.shop!=null&&String(s.i)!==String(state.shop))return false;return true}
function draftTargetCell(d){
 if(d.type==='standard'){const s=stores[d.shopIdx],t=(d.targets||[]).find(x=>x.taskId),st=t?t.status:(draftComplete(d)?'待发布':'编辑中');return `<div class="tgt">${storeLabel(s)} ${stateTag(st)}<small class="muted"> · 普通商品（add_item）</small></div>`}
 if(!(d.targets||[]).length)return d.globalItemId?`<span class="muted">${d.globalItemId} 已创建 · 待发布到店铺</span>`:'<span class="muted">尚未分配店铺 / 全球商品未创建</span>'
 const allT=d.targets||[],ts=scopeActive()?allT.filter(t=>inScopeShop(t.shopIdx)):allT,hiddenN=allT.length-ts.length
 if(!ts.length)return `<span class="muted">${hiddenN} 个目标店铺不在当前筛选范围（${allT.map(t=>stores[t.shopIdx].code).join(' / ')}）</span>`+`<br><small class="muted">清除主体 / 市场 / 店铺筛选后可查看</small>`
 return ts.map(t=>{
  const s=stores[t.shopIdx],iss=shopPriceIssue(d,s)
  const st=t.taskId?t.status:t.status==='失败'?'失败':(draftComplete(d)?'待发布':'编辑中')
  return `<div class="tgt">${storeLabel(s)} ${stateTag(st)}${t.taskId?'':'<small class="muted"> 认领分配</small>'}${iss?'<small class="danger"> ⚠ 超价格区间</small>':''}${t.failReason?`<small class="danger"> ${t.taskId?`<button type="button" class="failLink" data-act="taskDetail" data-key="${t.taskId}">${esc(t.failReason)}</button>`:esc(t.failReason)}</small>`:''}</div>`
 }).join('')+(hiddenN?`<small class="muted"> +${hiddenN} 个其他范围目标（${allT.filter(t=>!ts.includes(t)).map(t=>stores[t.shopIdx].code).join(' / ')}）</small>`:'')
}
let skuOpen=new Set(),catFilter={open:false,l1:null,l2:null}
function catFilterHTML(){
 const cf=catFilter,p=state.fCat?catById(state.fCat):null,anc=state.fCat?catAncestors(state.fCat):[]
 const l1=cf.l1||anc[0]||null,l2=cf.l2||anc[1]||null
 const c1=catChildren(null),c2=l1?catChildren(l1):[],c3=l2?catChildren(l2):[]
 const short=n=>n.length>9?n.slice(0,9)+'…':n
 return `<div class="catFilter"><button type="button" class="catFBtn${state.fCat?' on':''}" data-act="fCatOpen" aria-expanded="${cf.open}">${icon('LayoutGrid',14)}<span>${p?esc(short(p.name)):'全部类目'}</span>${icon('ChevronDown',14)}</button>
 ${cf.open?`<div class="catPanel catFilterPanel">
  <div class="catCols">
   <div class="catCol"><div class="catColH">一级类目（点选按整棵子树筛选）</div>${c1.map(c=>`<button type="button" class="catOpt${c.id===state.fCat?' on':''}" data-act="fCatL1" data-key="${c.id}"><span>${esc(c.name)}</span>${icon('ChevronRight',14)}</button>`).join('')}</div>
   <div class="catCol"><div class="catColH">二级类目</div>${l1?c2.map(c=>`<button type="button" class="catOpt${c.id===state.fCat?' on':''}" data-act="fCatL2" data-key="${c.id}"><span>${esc(c.name)}</span>${icon('ChevronRight',14)}</button>`).join(''):'<div class="catEmpty">请先选择一级类目</div>'}</div>
   <div class="catCol"><div class="catColH">三级类目（叶子）</div>${l2?c3.map(c=>`<button type="button" class="catOpt leaf${c.id===state.fCat?' on':''}" data-act="fCatPick" data-key="${c.id}"><span>${esc(c.name)}</span>${c.id===state.fCat?icon('Check',14):''}</button>`).join(''):'<div class="catEmpty">请先选择二级类目</div>'}</div>
  </div>
  <div class="catPanelF"><small>点一级 / 二级：按子树筛选；点三级：按叶子筛选 · 当前共 ${catLeaves().length} 个叶子类目</small><button type="button" class="catCancel" data-act="fCatPick" data-key="">全部类目</button></div>
 </div>`:''}</div>`
}
function skuCell(d){
 const ms=d.models||[];if(!ms.length)return '—'
 const open=skuOpen.has(d.id),show=open?ms:ms.slice(0,2)
 const minP=Math.min(...ms.map(m=>+m.price||0)),cost=d.source?.cost??Math.min(...ms.map(m=>+m.cost||Infinity))
 const hasCost=typeof cost==='number'&&isFinite(cost)&&cost>0&&minP>0,margin=hasCost?Math.round((minP-cost)/minP*100):null
 return show.map(m=>`${esc(m.sku||'—')}<small>${esc(m.label||'默认')} · ¥${m.price} · 库存 ${m.stock}</small>`).join('<br>')+(ms.length>2?`<br><button type="button" class="skMore" data-act="toggleSku" data-key="${d.id}">${open?'收起':`+${ms.length-2} 个 SKU`}</button>`:'')+(hasCost?`<br><small class="skMargin">成本 ¥${cost}${margin!=null?' · 毛利率 '+margin+'%':''}</small>`:'')
}
// 批量任务队列（前端模拟串行执行 + 进度 + 失败清单；真实后端应对接限流 / 重试 / 断点续跑）
let batchJob=null
function runBatchJob(label,items,stepFn){
 batchJob={label,total:items.length,done:0,ok:0,fail:[],finished:false}
 render()
 const next=()=>{
  if(!batchJob)return
  const i=batchJob.done
  if(i>=items.length){batchJob.finished=true;save();render();notify(label+' 完成：成功 '+batchJob.ok+'，失败 '+batchJob.fail.length);return}
  let res;try{res=stepFn(items[i])||{ok:true}}catch(e){res={ok:false,reason:e.message||'异常'}}
  if(res.ok)batchJob.ok++;else batchJob.fail.push({name:res.name||String(items[i].name||items[i].id||items[i]),reason:res.reason||'失败'})
  batchJob.done++;save();render()
  setTimeout(next,80)
 }
 setTimeout(next,60)
}
function draftBoxView(){
 const all=drafts().filter(draftMatches)
 const sorters={name:(a,b)=>String(a.name||'').localeCompare(String(b.name||''),'zh'),skus:(a,b)=>(b.models||[]).length-(a.models||[]).length,stock:(a,b)=>(b.models||[]).reduce((n,m)=>n+(+m.stock||0),0)-(a.models||[]).reduce((n,m)=>n+(+m.stock||0),0),updated:(a,b)=>String(b.updatedAt||'').localeCompare(String(a.updatedAt||''))}
 all.sort(sorters[state.fSort]||sorters.updated)
 if(state.fDir==='asc')all.reverse()
 const names=['全部','编辑中','待发布','发布中','部分失败','发布失败','已发布']
 const counts={全部:all.length};names.slice(1).forEach(k=>counts[k]=all.filter(d=>draftState(d)===k).length)
 const tab=state.tab||'全部',list=tab==='全部'?all:all.filter(d=>draftState(d)===tab)
 // 分页（每页 10 条）+ 勾选作用域：只保留当前页可见项，切换筛选 / 翻页自动剔除不可见勾选
 const pageSize=10,pageCount=Math.max(1,Math.ceil(list.length/pageSize))
 const pg=Math.min(Math.max(1,+state.page||1),pageCount);state.page=pg
 const pageList=list.slice((pg-1)*pageSize,pg*pageSize)
 visibleDraftIds=pageList.map(d=>d.id)
 ;[...picked].forEach(id=>{if(!visibleDraftIds.includes(id))picked.delete(id)})
 const siteOpts=[...new Set(stores.map(s=>s.code))].map(c=>[c,c])
 const shopOpts=stores.map(s=>[s.i,s.name])
 const platformOpts=[...new Set([...products.map(p=>p.platform).filter(Boolean),'本地新建'])].map(x=>[x,x])
 const memberOpts=members.map(m=>[m.id,m.name])
 const catName=id=>{for(const c of categoryTree){if(c.id===id)return c.name;for(const ch of c.children||[]){if(ch.id===id)return ch.name;for(const l of ch.children||[]){if(l.id===id)return l.name}}}return id}
 const hasFilter=!!(state.q||state.fSite||state.fShop||state.fCat||state.fSrc||state.fPlatform||state.fOwner||state.fAssignee||state.fTgt||state.fGlobal)
 const chips=[]
 if(state.q)chips.push(['q','搜索',state.q])
 if(state.fSite)chips.push(['fSite','站点',state.fSite])
 if(state.fShop)chips.push(['fShop','店铺',stores[+state.fShop]?.name||state.fShop])
 if(state.fCat)chips.push(['fCat','类目',catName(+state.fCat)])
 if(state.fSrc)chips.push(['fSrc','来源',state.fSrc])
 if(state.fPlatform)chips.push(['fPlatform','来源平台',state.fPlatform])
 if(state.fOwner)chips.push(['fOwner','认领人',state.fOwner==='__me'?'我的认领':(state.fOwner==='__none'?'未认领 / 未分配':members.find(m=>m.id===state.fOwner)?.name||state.fOwner)])
 if(state.fAssignee)chips.push(['fAssignee','负责人',state.fAssignee==='__me'?'我负责的':(state.fAssignee==='__none'?'未分配':members.find(m=>m.id===state.fAssignee)?.name||state.fAssignee)])
 if(state.fTgt)chips.push(['fTgt','店铺分配',state.fTgt==='none'?'未分配店铺':'已分配店铺'])
 if(state.fGlobal)chips.push(['fGlobal','全球商品',({none:'未创建',unpub:'已创建未发布',pub:'已发布',fail:'失败 / 待核实'})[state.fGlobal]])
 const chipsHTML=chips.length?`<div class="chipsRow"><small>已应用筛选：</small>${chips.map(([k,l,v])=>`<button type="button" class="fChip" data-act="clearFilter" data-key="${k}" title="移除该筛选">${esc(l)}：${esc(v)} ${icon('X',11)}</button>`).join('')}<button type="button" class="text chipClear" data-act="clearFilters">清空全部</button></div>`:''
 const toolbar=`<div class="filters toolbar"><input class="q" data-q value="${esc(state.q)}" placeholder="搜索商品名称 / SKU / 草稿ID / 全球商品ID">${selectFilter('fSite','站点',siteOpts)}${selectFilter('fShop','店铺',shopOpts)}${catFilterHTML()}${selectFilter('fSrc','来源',[['公共采集','公共采集'],['本地新建','本地新建']])}${selectFilter('fPlatform','来源平台',platformOpts)}${selectFilter('fOwner','认领人',[['__none','未认领 / 未分配'],['__me','我的认领'],...memberOpts])}${selectFilter('fAssignee','负责人',[['__none','未分配负责人'],['__me','我负责的'],...memberOpts])}${selectFilter('fTgt','店铺分配',[['none','未分配店铺'],['assigned','已分配店铺']])}${selectFilter('fGlobal','全球商品',[['none','未创建全球'],['unpub','已创建未发布'],['pub','已发布'],['fail','失败 / 待核实']])}${selectFilter('fSort','排序',[['updated','最近更新'],['name','商品名称'],['skus','SKU 数量'],['stock','总库存']])}<select aria-label="排序方向" data-filter="fDir" title="排序方向"><option value="" ${state.fDir!=='asc'?'selected':''}>降序</option><option value="asc" ${state.fDir==='asc'?'selected':''}>升序</option></select>${link('公共/产品采集','＋ 从公共采集箱认领','primary')}${btn('＋ 新建商品','draftNew')}${stores.some(s=>s.mode==='standard')?btn('＋ 新建普通商品','draftNewStd'):''}<select aria-label="当前操作人" data-scope="user" class="userSel" title="切换当前操作人，用于认领人 / 负责人 / 操作记录演示">${members.map(m=>`<option value="${m.id}" ${state.user===m.id?'selected':''}>操作人：${esc(m.name)}（${esc(m.role)}）</option>`).join('')}</select></div>
 <div class="actions left">${btn(state.byShop?'商品视图':'店铺视图','view')}${picked.size?`<small class="pickSum">已选 <b>${picked.size}</b> 项（当前页）</small>`+btn('批量发布 ('+picked.size+')','batchPublish','','primary')+btn('批量创建全球','batchGlobal')+btn('批量改价','batchPrice')+btn('批量改库存','batchStock')+btn('批量分配店铺','batchAssign')+btn('批量转交','batchTransfer')+btn('批量套用模板','batchTemplate')+btn('批量导出','batchExport')+btn('批量移除','batchRemove')+btn('取消选择','clearPick'):''}${hasFilter?btn('清空筛选','clearFilters'):''}<small>当前显示 <b>${list.length}</b> / ${all.length} 条${hasFilter||state.fSort?'（已应用筛选 / 排序）':''} · 已升级全球商品的店铺按 merchant 归属；一个全球商品在每个站点仅可发布 1 家店铺。</small></div>
 ${chipsHTML}`
 const tabBar=`<div class="filters">${names.map(k=>`<button data-tab="${k}" class="${tab===k?'active':''}">${k} <small>${counts[k]}</small></button>`).join('')}</div>`
 let body
 if(state.byShop){
  const rows=pageList.flatMap(d=>{
   if(d.type==='standard')return [{d,t:null,s:stores[d.shopIdx]}]
   if(!(d.targets||[]).length)return [{d,t:null,s:null}]
   const ts=scopeActive()?d.targets.filter(t=>inScopeShop(t.shopIdx)):d.targets
   if(!ts.length)return [{d,t:null,s:null,outScope:true}]
   return ts.map(t=>({d,t,s:stores[t.shopIdx]}))
  })
  body=rows.length?`<div class="draftList shopView">${panel(['目标店铺','站点','商品','换算售价（站点币种）/ 价格区间','库存','认领人 / 负责人','状态','失败原因 / 任务','操作'],rows.map(({d,t,s,outScope})=>{
   const price=s?(d.models||[]).map(m=>{const p=cnyToLocal(m.price,s.code);const ok=p>=s.priceLimit[0]&&p<=s.priceLimit[1];return `<span class="${ok?'':'danger'}">${fmtCur(p,siteCurrency[s.code])}${ok?'':' ⚠'}</span>`}).join('<br>')+(s?`<small>区间 ${fmtPriceRange(s)}</small>`:''):'—'
   const st=t?(t.taskId?t.status:(t.status==='失败'?'失败':(draftComplete(d)?'待发布':'编辑中'))):(d.type==='standard'?(draftComplete(d)?'待发布':'编辑中'):draftState(d))
   let actions=''
   if(t&&t.taskId&&t.status==='待核实')actions=btn('重新查询结果','taskQuery',t.taskId,'primary')
   else if(t&&t.taskId&&t.status==='失败')actions=btn('重试','taskRetry',t.taskId,'primary')
   else if(t&&t.taskId&&t.status==='成功')actions=btn('查看商品','viewShopItem',t.shopIdx+':'+t.itemId)
   else if(t&&!t.taskId&&t.status!=='失败'&&t.status!=='成功')actions=draftPrimaryBtn(d)
   else if(!t)actions=draftPrimaryBtn(d)
   return [s?storeLabel(s):`<span class="muted">${outScope?'目标不在当前范围':'未分配'}</span>`,s?s.code:'—',`<b>${esc(d.name||'未命名商品')}</b><br><small>${d.id} · ${d.type==='standard'?'普通商品草稿':'全球商品草稿'}${d.globalItemId?' · '+d.globalItemId:' · 未创建全球'}</small>`,price,(d.models||[]).map(m=>m.stock).join(' / ')||'—',whoCell(d),stateTag(st),t?(t.failReason?`<button type="button" class="failLink" data-act="taskDetail" data-key="${t.taskId}">${esc(t.failReason)}</button>`:'—')+(t.taskId?`<small>${t.taskId}</small>`:''):'—',
    `<div class="rowActions">${actions}${t&&t.itemId?btn('查看商品','viewShopItem',t.shopIdx+':'+t.itemId):''}${isLaunched(d)&&d.type==='global'?btn('在线商品管理','inOnline',d.id):btn('编辑','draftEdit',d.id)}${btn('转交','draftTransfer',d.id)}${btn('记录','draftHistory',d.id)}${t&&!t.taskId&&t.status!=='成功'&&t.status!=='失败'&&d.type==='global'?btn('移除目标','targetRemove',d.id+':'+t.shopIdx):''}</div>`]
  }))}</div>`:empty('当前筛选没有发布项。'+link('公共/产品采集','前往公共采集箱认领'))
 }else{
  const allChecked=pageList.length&&pageList.every(d=>picked.has(d.id))
  body=pageList.length?`<div class="draftList goodsView">${panel([`<input type="checkbox" data-pickall="1" ${allChecked?'checked':''} aria-label="全选当前页">`,'商品 / 来源 / 归属','SKU · 全球售价(CNY) · 库存','认领人 / 负责人','目标店铺与状态','状态','操作'],pageList.map(d=>{
   const st=draftState(d),p=d.sourceProduct!=null?products[d.sourceProduct]:null
   const owner=d.type==='standard'?stores[d.shopIdx].name:(stores.find(s=>s.merchantId===d.merchantId)?.merchantName||d.owner)
   const skus=skuCell(d)
   const origin=d.type==='standard'?'普通商品草稿':'全球商品'+(d.globalItemId?(activeTargets(d).some(t=>t.taskId)?' '+d.globalItemId:d.globalItemId+'（未发布）'):'草稿（未创建）')
   const hasPub=(d.targets||[]).some(t=>t.taskId||t.status==='成功')
   const gTag=d.type==='global'?(d.globalItemId?(hasPub?'':'<span class="tag warn">已创建·未发布</span>'):'<span class="tag gray">未创建全球</span>'):''
   const src=d.source?.type||'公共采集'
   const mainAct=draftPrimaryBtn(d)
   const launched=d.type==='global'&&isLaunched(d)
   const subActs=[launched?'':btn('编辑','draftEdit',d.id),d.type==='global'&&draftComplete(d)&&!launched?btn('发布','draftPublish',d.id):'',btn('转交','draftTransfer',d.id),btn('记录','draftHistory',d.id),(d.source&&(d.source.platform||d.source.url))?btn('来源','draftSource',d.id):'',d.type==='global'?btn('复制','draftCopy',d.id):'',d.type==='global'&&d.globalItemId?btn('全球详情','globalView',d.id):'',canRemoveDraft(d)?btn('移除','draftRemove',d.id):''].filter(Boolean).join('<span class="dot">·</span>')
   return [`<input type="checkbox" data-pick="${d.id}" ${picked.has(d.id)?'checked':''} aria-label="选择${esc(d.name||d.id)}">`,
    `<div class="prodCell"><span class="thumb ${(d.images&&d.images.length)?'has':'no'}">${icon(p?.icon||'Box',16)}</span><div><b>${esc(d.name||'未命名商品')}</b><br><small>${d.id} · ${origin} · <span class="tag ${src==='本地新建'?'gray':''}">${src}</span>${gTag}${d.images&&d.images.length?'<span class="tag gray">主图 '+d.images.length+' 张</span>':'<span class="tag warn">缺主图</span>'}</small><br><small class="ownLine">${esc(owner)} · ${d.type==='standard'?'shop '+stores[d.shopIdx].shopId:'merchant '+d.merchantId} · 更新 ${esc(String(d.updatedAt||'').slice(5,16))}</small></div></div>`,
    skus,whoCell(d),draftTargetCell(d),stateTag(st),
    `<div class="rowActions"><div class="raTop">${mainAct}</div><div class="raSub">${subActs}</div></div>`]
  }))}</div>`:empty('暂无匹配草稿。'+link('公共/产品采集','前往公共采集箱认领'))
 }
 const pager=list.length>pageSize?`<div class="pager"><small>共 ${list.length} 条 · 每页 ${pageSize} 条 · 第 ${pg} / ${pageCount} 页</small><button type="button" class="text" data-act="page" data-key="${pg-1}" ${pg<=1?'disabled':''}>上一页</button><button type="button" class="text" data-act="page" data-key="${pg+1}" ${pg>=pageCount?'disabled':''}>下一页</button></div>`:''
 const batchPanel=batchJob?`<div class="batchPanel ${batchJob.finished?'done':''}"><div class="bpHead"><b>${esc(batchJob.label)}</b><small>${batchJob.finished?`已完成 · 共 ${batchJob.total} 项 · 成功 ${batchJob.ok} · 失败 ${batchJob.fail.length}`:`处理中 ${batchJob.done} / ${batchJob.total} · 成功 ${batchJob.ok} · 失败 ${batchJob.fail.length}`}</small>${batchJob.finished?btn('关闭','batchClose'):''}</div><div class="bpBar"><i style="width:${batchJob.total?Math.round(batchJob.done/batchJob.total*100):100}%"></i></div>${batchJob.fail.length?`<div class="bpFail"><b>失败清单（${batchJob.fail.length}）：</b>${batchJob.fail.map(f=>`${esc(f.name)} — ${esc(f.reason)}`).join('；')}</div>`:''}</div>`:''
 return title('采集箱','认领 / 新建 → 完善资料与发布预检 → 分配店铺 → 创建发布任务 → 结果进入发布记录与在线商品','')+batchPanel+tabBar+toolbar+body+pager
}
// —— 草稿编辑表单（对齐官方「全球商品 → 新增商品」四段式，左右分栏布局）——
let editing=null
let catPick={open:false,l1:null,l2:null}
let attrOpen=false
let formScrollTop=0
const assetById=id=>mediaAssets.find(a=>a.id===id)
const imgInfo=x=>typeof x==='string'?(assetById(x)||{id:x,name:x,type:'image'}):x
const vidInfo=v=>!v?null:(typeof v==='string'?(assetById(v)||{id:v,name:v,type:'video'}):v)
// 普通弹窗用：三级联动 select（一级 / 二级 / 三级叶子）→ 写入隐藏域 pfx 的 category_id。
function catCascadeHTML(pfx,val,recat){
 const anc=val?catAncestors(val):[],l1=anc[0]||'',l2=anc[1]||'',l3=anc[2]||''
 const ph=['请选择一级类目','请选择二级类目','请选择三级类目'],opts=(list,cur,lvl)=>`<option value="">${ph[lvl-1]}</option>`+list.map(c=>`<option value="${c.id}"${c.id===cur?' selected':''}>${esc(c.name)}</option>`).join('')
 const at=`data-catlvl="${pfx}"${recat?' data-recat="1"':''}`
 const sel=(lvl,list,cur)=>`<select id="${pfx}${lvl}" ${at} data-lvl="${lvl}">${opts(list,cur,lvl)}</select>`
 const ok=val&&catById(val)&&catById(val).leaf
 return `<div class="catRow">${sel(1,catChildren(null),l1)}${sel(2,l1?catChildren(l1):[],l2)}${sel(3,l2?catChildren(l2):[],l3)}<input type="hidden" id="${pfx}" value="${ok?val:''}"></div>
 <div class="catPath" id="${pfx}Path">${ok?`<span class="muted">已选叶子类目</span><b>${esc(catPath(val))}</b><span class="tag gray">category_id ${val}</span>`:'<span class="muted">逐级选择到最末级叶子类目（发布必需）</span>'}</div>`
}
function catCascade(el){
 const pfx=el.dataset.catlvl,lvl=+el.dataset.lvl,v=+el.value||null
 const fill=(id,list,lvl)=>{const s=document.getElementById(id);if(s)s.innerHTML='<option value="">'+(lvl===2?'请选择二级类目':'请选择三级类目')+'</option>'+list.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('')}
 if(lvl===1){fill(pfx+'2',v?catChildren(v):[],2);fill(pfx+'3',[],3)}
 else if(lvl===2)fill(pfx+'3',v?catChildren(v):[],3)
 const leaf=($('#'+pfx+'3')||{}).value||''
 const hid=$('#'+pfx);if(hid)hid.value=leaf
 const path=$('#'+pfx+'Path')
 if(path)path.innerHTML=leaf?`<span class="muted">已选叶子类目</span><b>${esc(catPath(leaf))}</b><span class="tag gray">category_id ${leaf}</span>`:'<span class="muted">逐级选择到最末级叶子类目（发布必需）</span>'
 if(el.dataset.recat){readDraftForm();openDraftForm()}
}
// 编辑表单用：类目三栏级联面板（点击展开 → 一级 → 二级 → 三级叶子）。
function catPickerHTML(val){
 const leaf=val&&catById(val)&&catById(val).leaf?val:null
 const anc=catAncestors(val||0),p=catPick||{}
 const open=!!p.open,l1=p.l1||anc[0]||null,l2=p.l2||anc[1]||null
 const c1=catChildren(null),c2=l1?catChildren(l1):[],c3=l2?catChildren(l2):[]
 return `<button type="button" class="catBox${open?' on':''}" data-act="catOpen" aria-expanded="${open}">
   ${leaf?`<span class="catBoxTxt">${esc(catPath(leaf))}</span><span class="tag gray">${leaf}</span>`:'<span class="catBoxTxt ph">点击选择类目（一级 → 二级 → 三级叶子）</span>'}${icon('ChevronDown',16)}
  </button>
  ${open?`<div class="catPanel">
   <div class="catCols">
    <div class="catCol"><div class="catColH">一级类目</div>${c1.map(c=>`<button type="button" class="catOpt${c.id===l1?' on':''}" data-act="catL1" data-key="${c.id}"><span>${esc(c.name)}</span>${icon('ChevronRight',14)}</button>`).join('')}</div>
    <div class="catCol"><div class="catColH">二级类目</div>${l1?c2.map(c=>`<button type="button" class="catOpt${c.id===l2?' on':''}" data-act="catL2" data-key="${c.id}"><span>${esc(c.name)}</span>${icon('ChevronRight',14)}</button>`).join(''):'<div class="catEmpty">请先选择一级类目</div>'}</div>
    <div class="catCol"><div class="catColH">三级类目（叶子）</div>${l2?c3.map(c=>`<button type="button" class="catOpt leaf${c.id===leaf?' on':''}" data-act="catPick" data-key="${c.id}"><span>${esc(c.name)}</span>${c.id===leaf?icon('Check',14):''}</button>`).join(''):'<div class="catEmpty">请先选择二级类目</div>'}</div>
   </div>
   <div class="catPanelF"><small>发布必须选到最末级类目；选定后自动加载该类目的必填 / 选填属性</small><button type="button" class="catCancel" data-act="catClose">收起</button></div>
  </div>`:''}
  <input type="hidden" id="dCat" value="${leaf||''}">
  <div class="catPath" id="dCatPath">${leaf?`<span class="muted">已选叶子类目</span><b>${esc(catPath(leaf))}</b><span class="tag gray">category_id ${leaf}</span>`:'<span class="muted">逐级选择到最末级叶子类目（发布必需）；不同叶子类目要求的属性不同</span>'}</div>`
}
// 按叶子类目渲染属性控件：select(+其他自定义) / multiselect 多选 / color 色块 / number+单位 / text / textcount / date / bool；
// 支持 dep 属性依赖（依赖属性值不满足时隐藏该属性）；选填项默认折叠到前 6 个，可展开全部。
const attrVisible=(attrs,vals)=>attrs.filter(a=>!a.dep||a.dep.in.includes(String((vals||{})[a.dep.id]||'')))
const colorOpts=a=>(a.options||[]).map(o=>typeof o==='string'?{name:o,c:'#ccc'}:o)
function attrCtlOf(a,v){
 v=v==null?'':String(v)
 if(a.type==='select'){
  const other=a.allowOther&&v.startsWith('其他：')?v.slice(3):'',cur=other?'其他':v
  return `<select class="attrInput" data-attr-id="${a.id}"${a.allowOther?' data-allow-other="1"':''}><option value="">请选择</option>${(a.options||[]).map(o=>`<option${cur===o?' selected':''}>${esc(o)}</option>`).join('')}${a.allowOther?`<option${cur==='其他'?' selected':''}>其他</option>`:''}</select>${a.allowOther?`<input class="attrOther" data-other-for="${a.id}" value="${esc(other)}" placeholder="请填写其他内容"${cur==='其他'?'':' hidden'}>`:''}`
 }
 if(a.type==='multiselect'){
  const arr=v?v.split(',').map(x=>x.trim()).filter(Boolean):[]
  return `<div class="msWrap">${(a.options||[]).map(o=>`<button type="button" class="msChip${arr.includes(o)?' on':''}" data-act="attrMs" data-key="${a.id}:${esc(o)}" aria-pressed="${arr.includes(o)}">${arr.includes(o)?icon('Check',12):''}${esc(o)}</button>`).join('')}</div><input type="hidden" class="attrInput" data-attr-id="${a.id}" value="${esc(arr.join(','))}">`
 }
 if(a.type==='color')return `<div class="swRow">${colorOpts(a).map(o=>`<label class="swChip${v===o.name?' on':''}"><input type="radio" class="attrInput" name="attr_${a.id}" data-attr-id="${a.id}" value="${esc(o.name)}"${v===o.name?' checked':''}><i style="background:${o.c}"></i>${esc(o.name)}</label>`).join('')}</div>`
 if(a.type==='number')return `<div class="unitIn"><input class="attrInput" type="number" min="0" step="any" data-attr-id="${a.id}" value="${esc(v)}" placeholder="请输入"><span>${esc(a.unit||'')}</span></div>`
 if(a.type==='textcount')return `<div class="cntIn"><input class="attrInput" maxlength="${a.max||20}" data-attr-id="${a.id}" value="${esc(v)}" placeholder="${esc(a.placeholder||'请输入')}"><span>${esc(v).length}/${a.max||20}</span></div>`
 if(a.type==='date')return `<input class="attrInput" type="date" data-attr-id="${a.id}" value="${esc(v)}">`
 if(a.type==='bool')return `<label class="swBox"><input type="checkbox" class="attrInput swIn" data-attr-id="${a.id}"${v==='是'?' checked':''}><span class="swTrack"><i></i></span><span class="swTxt">${v==='是'?'是':'否'}</span></label>`
 return `<input class="attrInput" data-attr-id="${a.id}" value="${esc(v)}" placeholder="${esc(a.placeholder||'请输入')}">`
}
function attrsHTML(d,attrs,open){
 if(!d.categoryId)return `<p class="muted">选择叶子类目后，这里会按该类目加载必填 / 选填属性（get_attributes）。</p>`
 if(!attrs.length)return `<p class="muted">该类目暂无必填属性。</p>`
 const req=attrs.filter(a=>a.required),opt=attrs.filter(a=>!a.required)
 const limit=Math.max(0,6-req.length)
 const visible=open?attrs:attrs.filter(a=>a.required||opt.indexOf(a)<limit)
 const hidden=attrs.length-visible.length
 return `<div class="fGrid">${visible.map(a=>`<div class="fld${a.type==='multiselect'||a.type==='color'?' fFull':''}"><span class="fLbl">${esc(a.name)}${a.required?' <em>*</em>':' <span class="fCnt">选填</span>'}${a.dep?` <span class="fCnt">依赖「${esc((categoryAttrs[d.categoryId]||[]).find(x=>x.id===a.dep.id)?.name||'')}」</span>`:''}</span>${attrCtlOf(a,(d.attributes||{})[a.id])}</div>`).join('')}</div>
 ${opt.length>limit?`<button type="button" class="attrMore" data-act="attrToggle">${open?'Show less 收起':`展开全部属性（还有 ${hidden} 项）`}${icon('ChevronDown',14)}</button>`:''}`
}
// 规格值变动后自动重算 SKU 组合行（保留已填价格/库存/编码）。
function syncModelsFromTier(target){
 const D=target||editing
 const all=(D.tier||[]).filter(t=>t.options&&t.options.length)
 if(!all.length)return
 if((D.tier||[]).some(t=>!t.name.trim()))return
 const dims=all
 let combos=[[]];dims.forEach(dim=>{combos=combos.flatMap(c=>dim.options.map(o=>[...c,o]))})
 if(combos.length>60){notify('SKU 组合超过 60 个，请减少规格值');return}
 const old=D.models||[],base=old[0]||{}
 D.models=combos.map(c=>{
  const ex=old.find(m=>(m.tiers||[]).join('|')===c.join('|'))
  return ex?{...ex,tiers:c,label:c.join(' / ')}:{globalModelId:null,label:c.join(' / '),tiers:c,sku:'',price:base.price||0,stock:0,cost:base.cost||0}
 })
}
// ================= 模板：商品 / 物流 / 定价（本地） + 尺码表（平台同步） =================
// 三类本地模板字段互不重叠（商品=信息/属性/规格，物流=重量/尺寸/发货天数，定价=售价），同一草稿每类各套一个，互不冲突。
const TPL_TYPES={product:'商品模板',logistics:'物流模板',pricing:'定价模板'}
const tplStateTag=t=>t.status==='disabled'?'<span class="status warn">已停用</span>':'<span class="status">启用中</span>'
const tplNameOf=t=>TPL_TYPES[t?.type||'product']||'商品模板'
const tplShopIdxs=t=>t?.scope?.shopIdxs||[]
const draftShopIdxs=d=>d.type==='standard'?(d.shopIdx!=null?[d.shopIdx]:[]):[...new Set((d.targets||[]).map(t=>t.shopIdx))]
const dimTxt=x=>x&&(x.l>0||x.w>0||x.h>0)?`${x.l}×${x.w}×${x.h} cm`:'—'
const dimEmpty=x=>!(x&&(x.l>0||x.w>0||x.h>0))
function tplScopeTxt(t){const sc=t.scope||{};return '适用：'+(sc.categoryId?sc.categoryName||catPath(sc.categoryId):'不限类目')+(tplShopIdxs(t).length?' / '+tplShopIdxs(t).map(i=>stores[i]?.name||i).join('、'):' / 全部店铺')}
function tplSummary(t){
 if(t.type==='logistics')return `${t.weight}kg · ${dimTxt(t.dim)} · ${t.daysToShip} 天发货`
 if(t.type==='pricing'){const f=pricingFormula(t);return f.simple?`成本 × ${t.multiplier} · ${pricingRoundTxt(t.round)}（全球价 CNY）`:`费率 佣${t.commissionPct}% · 交${t.txnPct}% · 服${t.servicePct}% · 广${t.adsPct}% · ${t.profitMode==='amount'?'利润 ¥'+t.profitVal:'毛利 '+t.profitVal+'%'} · ${pricingRoundTxt(t.round)}`}
 return `${t.title?'含标题 · ':''}${t.brand||'—'} · ${t.weight}kg · ${dimTxt(t.dim)} · ${t.daysToShip} 天${t.tier?' · 含规格':''}${t.attributes?' · 含属性':''}`
}
function tplScopeMatch(tpl,d){
 const ss=tplShopIdxs(tpl)
 if(ss.length&&!draftShopIdxs(d).some(i=>ss.includes(i)))return {ok:false,reason:'适用店铺不匹配（模板限定：'+ss.map(i=>stores[i]?.name||i).join('、')+'；草稿目标店铺：'+(draftShopIdxs(d).map(i=>stores[i]?.name||i).join('、')||'未分配')+'）'}
 if(tpl.type!=='pricing'&&tpl.scope?.categoryId&&!(d.categoryId&&catInSubtree(d.categoryId,tpl.scope.categoryId)))return {ok:false,reason:'类目不在模板适用范围（模板限定：'+esc(tpl.scope.categoryName||catPath(tpl.scope.categoryId))+'）'}
 return {ok:true}
}
const TPL_RES_TXT={set:'将写入',same:'已相同',keep:'保留原值'}
// —— 定价模板公式（本地模板，不调用 Shopee 接口）——
// 两种：simple（旧版：采购成本 × 加价倍数）与 full（采购成本 + 国内运费 + 包装 + 头程 + [目标利润]）÷（1 − 佣金 − 交易 − 服务 − 广告 − 折扣预留 − 目标毛利）
function pricingRound(v,mode){if(mode==='int')return Math.round(v);if(mode==='.99')return Math.max(0,Math.floor(v)-0.01);if(mode==='.90')return Math.max(0,Math.floor(v)+0.9);return Math.round(v*100)/100}
function pricingRoundTxt(mode){return mode==='int'?'四舍五入取整':mode==='.99'?'尾数 .99':mode==='.90'?'尾数 .90':'保留 2 位小数'}
function pricingFormula(t){
 const num=(v,d)=>(v==null||v==='')?d:+v
 if(t.mode==='simple'||t.commissionPct==null){const mul=+t.multiplier||0;return {simple:true,valid:mul>0,desc:'成本 × '+mul+'（'+pricingRoundTxt(t.round)+'）',calc:c=>pricingRound(c*mul,t.round)}}
 const comm=num(t.commissionPct,12),txn=num(t.txnPct,2),svc=num(t.servicePct,2.5),ads=num(t.adsPct,0),disc=num(t.discountPct,0)
 const margin=t.profitMode==='amount'?0:num(t.profitVal,0),profitAmt=t.profitMode==='amount'?num(t.profitVal,0):0
 const extra=num(t.domesticShip,0)+num(t.packaging,0)+num(t.firstLeg,0)
 const denom=1-(comm+txn+svc+ads+disc+margin)/100
 const desc=`(采购成本${extra?' + '+extra:''}${profitAmt?' + 利润 '+profitAmt:''}) ÷ (1 − 佣金 ${comm}% − 交易 ${txn}% − 服务 ${svc}% − 广告 ${ads}% − 折扣预留 ${disc}%${margin?' − 毛利 '+margin+'%':''}) · ${pricingRoundTxt(t.round)}`
 return {simple:false,valid:denom>0.05,extra,profitAmt,denom,desc,rates:{comm,txn,svc,ads,disc},calc:c=>{if(denom<=0.05)return 0;return pricingRound(((+t.cost>0?+t.cost:c)+extra+profitAmt)/denom,t.round)}}
}
// 模板套用计划：dry=true 只返回差异（预览），dry=false 才真正写入草稿。返回 {blocked?, steps:[{label,cur,val,res,rows?}], skipped, changed}
function tplPlan(tpl,d,mode='overwrite',dry=true){
 const steps=[],skipped=[];let changed=0
 if(!tpl||!d)return {steps,skipped,changed,blocked:'缺少模板或草稿'}
 if(tpl.status==='disabled')return {steps,skipped,changed,blocked:'模板已停用，启用后才能套用'}
 const sm=tplScopeMatch(tpl,d);if(!sm.ok)return {steps,skipped,changed,blocked:sm.reason}
 const push=(label,curTxt,valTxt,curEmpty,set)=>{
  const same=curTxt===valTxt
  const res=same?'same':(mode==='fill'&&!curEmpty?'keep':'set')
  if(res==='set'){changed++;if(!dry)set()}
  steps.push({label,cur:curTxt,val:valTxt,res})
 }
 if(tpl.brand)push('品牌',d.brand||'—',tpl.brand,!d.brand,()=>{d.brand=tpl.brand})
 if(tpl.weight>0)push('重量',d.weight>0?d.weight+' kg':'—',tpl.weight+' kg',!(d.weight>0),()=>{d.weight=tpl.weight})
 if(tpl.dim)push('包裹尺寸',dimTxt(d.dim),dimTxt(tpl.dim),dimEmpty(d.dim),()=>{d.dim={...tpl.dim}})
 if(tpl.daysToShip>0)push('发货天数',d.daysToShip>0?d.daysToShip+' 天':'—',tpl.daysToShip+' 天',!(d.daysToShip>0),()=>{d.daysToShip=tpl.daysToShip})
 if(tpl.type==='product'){
  if(tpl.title)push('商品名称',d.name||'—',tpl.title,!d.name,()=>{d.name=tpl.title})
  if(tpl.description)push('商品描述',d.description||'—',tpl.description,!d.description,()=>{d.description=tpl.description})
  if(tpl.condition)push('保存状况',d.condition||'—',tpl.condition,!d.condition,()=>{d.condition=tpl.condition})
  if(tpl.warranty!=null)push('保修期',d.warranty!=null?d.warranty+' 个月':'—',tpl.warranty+' 个月',d.warranty==null||d.warranty==='',()=>{d.warranty=+tpl.warranty})
  if(tpl.origin)push('产地',d.origin||'—',tpl.origin,!d.origin,()=>{d.origin=tpl.origin})
  const sameCat=!!(tpl.scope?.categoryId&&d.categoryId===tpl.scope.categoryId)
  if(tpl.tier&&tpl.tier.length){
   if(sameCat){
    const cur=d.tier||[],tierLabel=a=>a.map(t=>t.name+'（'+(t.options||[]).length+' 个值）').join(' + ')
    push('规格 tier_variation',cur.length?tierLabel(cur):'—',tierLabel(tpl.tier),!cur.length,()=>{d.tier=JSON.parse(JSON.stringify(tpl.tier));syncModelsFromTier(d)})
   }else skipped.push({label:'规格 tier_variation',reason:'模板未绑定类目或草稿类目不同，不套用规格'})
  }
  if(tpl.attributes&&Object.keys(tpl.attributes).length){
   if(sameCat){
    const cur=d.attributes||{},ta=tpl.attributes,keys=Object.keys(ta),addK=[],overK=[],keepK=[]
    keys.forEach(k=>{const cv=cur[k];if(cv===ta[k])return;if(cv&&mode==='fill')keepK.push(k);else if(!cv)addK.push(k);else overK.push(k)})
    const res=addK.length||overK.length?'set':'same'
    if(res==='set'){changed++;if(!dry){d.attributes={...cur};[...addK,...overK].forEach(k=>{d.attributes[k]=ta[k]})}}
    steps.push({label:'类目属性（模板 '+keys.length+' 项）',cur:Object.keys(cur).length+' 项已填',val:addK.length+' 新增 / '+overK.length+' 覆盖 / '+keepK.length+' 保留',res})
   }else skipped.push({label:'类目属性',reason:'模板未绑定类目或草稿类目不同，不套用属性'})
  }
 }
 if(tpl.type==='pricing'){
  const fm=pricingFormula(tpl),calc=fm.calc
  if(!fm.valid){skipped.push({label:'SKU 售价',reason:'定价模板参数无效（加价倍数 ≤ 0 或费率 / 毛利合计 ≥ 95%），请先修正模板'});return {steps,skipped,changed}}
  const ms=d.models||[],rows=[]
  ms.forEach((m,i)=>{
   const cost=+(m.cost??d.source?.cost??0)
   if(!(cost>0)){skipped.push({label:'SKU '+(m.sku||m.label||(i+1)),reason:'无采购成本，无法计算售价'});return}
   const cur=+m.price||0,val=calc(cost)
   const same=Math.abs(cur-val)<1e-9
   const res=same?'same':(mode==='fill'&&cur>0?'keep':'set')
   if(res==='set'){changed++;if(!dry)m.price=val}
   rows.push({sku:m.sku||m.label||('SKU '+(i+1)),cur:cur>0?'¥'+cur:'—',val:'¥'+val,res})
  })
  if(!ms.length)skipped.push({label:'SKU 售价',reason:'草稿没有 SKU 行'})
  steps.push({label:'SKU 售价（'+fm.desc+'）',rows})
 }
 return {steps,skipped,changed}
}
// 兼容旧调用：返回套用结果（含 changed / skipped / steps）
function applyTemplate(tpl,d,mode='overwrite'){return tplPlan(tpl,d,mode,false)}
function templatePickModal(act,titleText){
 const list=db.templates.filter(t=>t.status==='active')
 const groups=['product','logistics','pricing'].map(ty=>{const arr=list.filter(t=>t.type===ty);if(!arr.length)return '';return `<div class="pickGroup"><b>${TPL_TYPES[ty]} <small>本地模板 · 套用后写回草稿字段</small></b>${arr.map(t=>`<button class="result" data-act="${act}" data-key="${t.id}"><span>${esc(t.name)}${t.scope?.categoryId?'':' <em class="tagTag">通用</em>'}</span><small>${esc(tplSummary(t))} · ${esc(tplScopeTxt(t))}</small></button>`).join('')}</div>`}).join('')
 return modal(titleText||'套用模板',list.length?`<p><small>先看差异预览，再选「仅补空白」或「覆盖已填」。模板只写入本机草稿，不回写已发布商品。</small></p>${groups}<div class="actions">${btn('取消','draftCancel')}</div>`:'<p class="muted">暂无可用模板，可在「商品管理 → 模板管理」新建，或在编辑商品时「存为模板」。</p><div class="actions">'+btn('关闭','draftCancel')+'</div>',true)
}
// 编辑页套用前的差异预览（dry-run，不修改草稿）
function tplPreviewModal(tplId){
 const tpl=db.templates.find(t=>t.id===tplId);if(!tpl||!editing)return openDraftForm()
 const plan=tplPlan(tpl,editing,'overwrite',true)
 let body=''
 if(plan.blocked){body=`<p class="formErr" style="display:block">${esc(plan.blocked)}</p>`}
 else{
  body=`<p><small>草稿 <b>${esc(editing.name||editing.id)}</b>${editing.categoryName?' · '+esc(editing.categoryName):' · 未选类目'} ｜ 模板「${esc(tpl.name)}」v${tpl.version||1} · ${tplNameOf(tpl)}（本地）</small></p>`
  body+=table(['字段','当前值','模板值','覆盖模式结果'],plan.steps.map(s=>{
   if(s.rows)return [`<b>${esc(s.label)}</b>`,s.rows.map(r=>`${esc(r.sku)}：${esc(r.cur)}`).join('<br>')||'—',s.rows.map(r=>`${esc(r.sku)}：${esc(r.val)}`).join('<br>')||'—',s.rows.map(r=>TPL_RES_TXT[r.res]).join('<br>')||'—']
   return [esc(s.label),esc(s.cur),esc(s.val),TPL_RES_TXT[s.res]]
  }))
  if(plan.skipped.length)body+=`<p class="hintTxt">不套用：${plan.skipped.map(x=>esc(x.label)+'（'+esc(x.reason)+'）').join('；')}</p>`
  body+=`<p class="hintTxt">「仅补空白」只写入当前为空 / 为 0 / 未填的字段；「覆盖已填」会改掉草稿里已有的值。套用只改本机草稿，保存后仍按原接口（add_global_item / update_global_item / product.update_item / update_price）提交。</p>`
 }
 const foot=plan.blocked?`<div class="actions">${btn('关闭','draftCancel')}${btn('返回编辑','tplBack')}</div>`:`<div class="actions">${btn('取消','tplBack')}${btn('仅补空白','tplApplyFill',tpl.id)}${btn('覆盖已填','tplApply',tpl.id,'primary')}</div>`
 return modal('套用模板 · 差异预览',body+foot,true)
}
function tierColorTier(t){return /颜色|色/.test(t.name||'')}
function tierHTML(d){
 const tiers=d.tier||[]
 const enable=tiers.length
  ?`<div class="tierHead"><span class="fLbl">商品规格 <span class="fCnt">tier_variation · ${tiers.length}/2 个维度 · 每维度最多 20 个值 · SKU 组合 ≤60</span></span><div class="fRowBtns">${btn('按规格重新生成 SKU','draftGenModels')}${tiers.length<2?btn('＋ 再添加一个规格','draftTierAdd'):''}${btn('删除全部规格','draftTierClear')}</div></div>
   ${tiers.map((t,i)=>`<div class="tierCard">
     <div class="tierTop"><span class="tierTag">规格 ${i+1}</span><input class="tdName" value="${esc(t.name)}" placeholder="规格名称，如 颜色 / 尺码"><button type="button" class="tierDel" data-act="draftTierDel" data-key="${i}">删除</button></div>
     <div class="tierVals">
      ${(t.options||[]).map((o,j)=>`<span class="valChip">${tierColorTier(t)?`<input type="color" class="valColor" data-ti="${i}" data-opt="${esc(o)}" value="${esc((t.colors||{})[o]||'#d9dce8')}" aria-label="${esc(o)} 颜色">`:''}<span class="vTxt">${esc(o)}</span>${j>0?`<button type="button" data-act="draftTierOptMove" data-key="${i}:${j}:-1" aria-label="前移">${icon('ChevronsLeft',11)}</button>`:''}${j<t.options.length-1?`<button type="button" class="flip" data-act="draftTierOptMove" data-key="${i}:${j}:1" aria-label="后移">${icon('ChevronsLeft',11)}</button>`:''}<button type="button" data-act="draftTierOptDel" data-key="${i}:${j}" aria-label="删除规格值">${icon('X',11)}</button></span>`).join('')}
      <input class="tierOptInput" data-ti="${i}" placeholder="输入规格值，回车添加（可逗号分隔多个）">
      <button type="button" class="valAdd" data-act="draftTierOptAdd" data-key="${i}">${icon('Plus',13)} 添加</button>
     </div>
     ${tierColorTier(t)?'<div class="tierHint">检测到颜色规格：可为每个规格值设置色块，SKU 行会展示对应色点（对应 tier_variation 的图片 / 色块示意）。</div>':''}
   </div>`).join('')}`
  :`<button type="button" class="tierEnable" data-act="draftTierAdd">${icon('Plus',16)} 开启商品规格</button>
   <p class="hintTxt">不开启则按单规格售卖，只需填写全球商品价格与商品数量；开启后按规格组合自动生成 SKU 行（最多 2 个维度、每维度 20 个值、组合 ≤60）。</p>`
 return `<div class="fld tierBlock">${enable}</div>`
}
function modelsHTML(d){
 const ms=d.models||[]
 const hasTier=ms.some(m=>m.tiers&&m.tiers.length)
 const sumStock=ms.reduce((a,m)=>a+(+m.stock||0),0)
 const dotOf=label=>{for(const t of d.tier||[]){if(t.colors&&t.colors[label])return `<i class="tDot" style="background:${t.colors[label]}"></i>`}return ''}
 const rows=ms.map((m,i)=>`<tr data-mi="${i}">
   ${hasTier?`<td>${(m.tiers||[]).map(t=>`<span class="tierChip">${dotOf(t)}${esc(t)}</span>`).join('')||'<span class="muted">默认</span>'}</td>`:''}
   <td class="mImgCell"><button type="button" class="mImgBtn${m.image?' has':''}" data-act="draftModelImg" data-key="${i}" title="${m.image?'SKU 规格图：'+esc((assetById(m.image)||{}).name||m.image)+'（点击更换）':'设置 SKU 规格图'}">${m.image?icon('Images',16):icon('Plus',14)}</button></td>
   <td><input class="mSku" maxlength="100" value="${esc(m.sku)}" placeholder="如 BK-EAR-BLK"></td>
   <td><div class="curIn"><span>¥</span><input class="mPrice" type="number" min="0.01" step="0.01" value="${m.price||''}"></div></td>
   <td class="mLocCell">${d.type==='global'?(()=>{const l=globalLocs(m);return `<label class="mLocRow"><small>${isLaunched(d)?'中国跨境仓 CNZ':'初始库存 · 中国跨境仓 CNZ'}</small><input class="mStock mLocStock" data-loc="CNZ" type="number" min="0" step="1" value="${l.CNZ??0}"></label>`})():`<input class="mStock" type="number" min="0" step="1" value="${m.stock}">`}</td>
   <td>${ms.length>1?`<button type="button" class="tierDel icon" data-act="draftModelDel" data-key="${i}" aria-label="删除该 SKU 行">${icon('X',14)}</button>`:''}</td>
  </tr>`).join('')
 const bulk=hasTier?`<div class="bulkBar"><span>批量填充</span><label>售价 ¥<input id="bulkPrice" type="number" min="0.01" step="0.01" placeholder="留空不改"></label><label>${d.type==='global'?'中国跨境仓 CNZ 库存':'库存'}<input id="bulkStock" type="number" min="0" step="1" placeholder="留空不改"></label><button type="button" class="bulkBtn" data-act="draftBulkApply">应用到全部 SKU</button></div>`:''
 return `<div class="fld">
   <div class="fRow"><span class="fLbl">${hasTier?'各规格价格、库存与 SKU 编码':'全球商品价格与商品数量'} <span class="fCnt">${d.type==='standard'?'普通商品直接按站点币种定价，此处为 CNY 参考价':'全球价 CNY；发布后按站点汇率换算为店铺币种'}</span></span>${hasTier?btn('＋ 手工添加 SKU 行','draftModelAdd'):''}</div>
   ${bulk}
   <div class="skuWrap"><table class="skuTable"><thead><tr>${hasTier?'<th>规格组合</th>':''}<th>规格图</th><th>SKU 编码 <em>*</em></th><th>${hasTier?'全球售价 (CNY)':'全球商品价格 (CNY)'} <em>*</em></th><th>${hasTier?'库存':'商品数量'} <em>*</em></th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
   <div class="skuSum">共 <b>${ms.length}</b> 个 SKU · 总库存 <b>${sumStock}</b>${d.type==='global'?'（CNZ 中国跨境仓；3PF 本地仓等其他仓库库存在「在线商品 → 全球商品 → 改多仓库存」按仓库维护）':''}${hasTier?' · 价格留空将沿用首行价格':''}</div>
   ${!hasTier?`<div class="priceNote"><b>店铺商品价格是根据商品价格换算设置自动计算</b><p>您可以在「商品价格换算设置」中修改价格因子；「商品信息同步设置」中，若店铺价格设置为自动同步，店铺商品价格将在更新全球商品价格时自动计算。</p><p><b>跨境物流成本（藏价）</b>：按站点运费规则从商品价格中预先扣除的物流成本。</p></div>`:''}
  </div>`
}
function openDraftForm(errors){
 const d=editing
 if(d&&d._tpl)return renderTplForm(errors)
 const brandOpts=[''].concat(brands.map(b=>b.name))
 const attrs=attrVisible(categoryAttrs[d.categoryId]||[],d.attributes)
 const pf=preflight(d),pfBad=pf.filter(x=>!x.ok&&!x.warn),pfWarn=pf.filter(x=>!x.ok&&x.warn),pfOk=pf.filter(x=>x.ok)
 const hasPublished=(d.targets||[]).some(t=>t.status==='成功'&&t.itemId)
 const imgs=d.images||[],vd=vidInfo(d.video)
 const typeLabel=d.type==='global'?'全球商品草稿 · '+d.merchantId:'普通商品草稿 · shop '+stores[d.shopIdx].shopId
 const cnt=(k,v,max)=>`<span class="fCnt"><b data-cnt="${k}">${(v||'').length}</b>/${max}</span>`
 const steps=[['secBasic','基本信息','图片 · 视频 · 类目 · 描述'],['secAttr','商品属性','按类目展示的必填 / 选填属性'],['secSale','销售资料','规格 · 价格 · 库存'],['secShip','运费','重量 · 包裹尺寸 · 发货时间'],['secOther','其他','商品保存状况 · 全球商品货号']]
 const html=`<div class="dfHead">
   <div class="dfTitle"><h3>${d.type==='global'?'编辑全球商品（MTSKU）':'编辑普通商品（MPSKU）'}</h3><span class="dfId">${d.id}</span><small>${typeLabel}${d.globalItemId?' · global_item_id '+d.globalItemId:''}${d.owner?' · '+esc(d.owner):''}</small></div>
   <button class="dfClose" data-action="close" aria-label="关闭">${icon('X',18)}</button>
  </div>
  <div class="dfBody">
   <nav class="dfSteps">${steps.map((s,i)=>`<button type="button" class="dfStep ${i===0?'on':''}" data-act="formStep" data-key="${s[0]}"><i>${i+1}</i><div><b>${s[1]}</b><small>${s[2]}</small></div></button>`).join('')}
    <div class="dfStepNote">${icon('Sparkles',15)}<span>字段权限：类目 / 属性 / 品牌 / 规格为 MTSKU 全球级；标题 / 描述 / 价格 / 库存可同步到店铺；物流为 MPSKU 店铺级。</span></div>
   </nav>
   <div class="dfMain">
    ${errors&&errors.length?`<div class="formErr"><b>请先修正以下问题：</b><ul>${errors.map(e=>`<li>${esc(e)}</li>`).join('')}</ul></div>`:''}
    ${d.type==='global'
      ?`<div class="apiBanner"><b>${hasPublished?'global_product.update_global_item / update_price / update_stock':'global_product.add_global_item（首次发布时创建）'}</b><span>${hasPublished?'保存即修改 merchant 级全球商品（MTSKU），再按下方同步开关调用 update_global_item / update_price，并以 set_sync_field 记录同步字段。此处库存只维护 CNZ 中国跨境仓初始值（保存时以 global_product.update_stock 的 seller_stock 同步）；3PF 本地仓等多仓库存在「在线商品 → 全球商品 → 改多仓库存」按 location_id 维护。':'尚未发布：当前只保存本机草稿与 CNZ 初始库存，首次发布时才调用 add_global_item 生成 global_item_id；发布上线后的改价 / 改库存 / 改资料统一在「在线商品 → 全球商品」进行。'}</span></div>`
      :`<div class="apiBanner"><b>product.add_item / update_item（shop 级）</b><span>普通商品草稿发布到 shop ${stores[d.shopIdx]?.shopId}（${stores[d.shopIdx]?.code} · ${siteCurrency[stores[d.shopIdx]?.code]}）；已发布后的单店修改在「在线商品 → 店铺商品 → 编辑」中调用 product.update_item / update_price / update_stock。</span></div>`}
    <section class="dfSec" id="secBasic">
     <div class="dfSecHead"><span class="dfNo">1</span><div><h4>基本信息</h4><small>${d.type==='global'?'global_product 字段：标题 / 描述 / 图片 / 视频为 MTSKU·MPSKU 共同字段（可同步已发布站点，单店可覆盖）；类目 category_id 仅 MTSKU 生效、不回写 MPSKU':'商品展示给买家的核心信息，对应官方 product.add_item 基础字段'}</small></div></div>
     <div class="fld"><span class="fLbl">商品图片 <em>*</em><span class="fCnt"><b>${imgs.length}</b>/9</span></span>
      <div class="mediaGrid">
       ${imgs.map((x,i)=>{const a=imgInfo(x);return `<div class="mediaTile ${i===0?'main':''}"><span class="mThumb">${a.src?`<img src="${a.src}" alt="">`:icon('Images',24)}</span><span class="mName" title="${esc(a.name||'')}">${esc(a.name||'图片')}</span><span class="mOps">${i===0?'<b class="mMain">主图</b>':`<button type="button" class="mini" data-act="mediaMain" data-key="${i}">设为主图</button>`}<button type="button" class="mDel" data-act="mediaRemove" data-key="${i}" aria-label="移除图片">${icon('X',12)}</button></span></div>`}).join('')}
       <button type="button" class="mediaAdd" data-act="mediaOpen" data-key="image" ${imgs.length>=9?'disabled':''}>${icon('Plus',22)}<small>添加图片<br>${imgs.length}/9</small></button>
      </div>
      <small class="hintTxt">最多 9 张，首张为主图；可从本地上传，或从素材库 / 作品库选择（对应 media.upload_image 返回的 image_id）。</small>
     </div>
     <div class="fld"><span class="fLbl">商品视频 <span class="fCnt">选填 · 最多 1 个</span></span>
      <div class="mediaGrid">
       ${vd?`<div class="mediaTile video main"><span class="mThumb">${icon('Clapperboard',24)}</span><span class="mName" title="${esc(vd.name)}">${esc(vd.name)}</span><span class="mMeta">${vd.lib||''}${vd.dur?' · '+vd.dur+'s':''}${vd.size?' · '+vd.size:''}</span><button type="button" class="mDel" data-act="videoRemove" aria-label="移除视频">${icon('X',12)}</button></div>`:`<button type="button" class="mediaAdd vid" data-act="mediaOpen" data-key="video">${icon('Clapperboard',22)}<small>添加视频</small></button>`}
      </div>
      <small class="hintTxt">MP4 · 10–60 秒 · ≤30MB；上传处理期间可继续填写其他字段（对应 media.upload_video）。</small>
     </div>
     <div class="fGrid">
      <div class="fld"><span class="fLbl">商品名称 <em>*</em>${cnt('dName',d.name,120)}</span><input id="dName" maxlength="120" data-count="dName" value="${esc(d.name)}" placeholder="中文或英文，发布后可由平台翻译为站点语言"></div>
      <div class="fld catFld"><span class="fLbl">类别 <em>*</em><span class="fCnt">category_id</span></span>${catPickerHTML(d.categoryId)}</div>
      <div class="fld fFull"><span class="fLbl">商品描述 <em>*</em>${cnt('dDesc',d.description,3000)}</span><textarea id="dDesc" maxlength="3000" data-count="dDesc" rows="5" placeholder="商品卖点、规格参数、包装清单、售后说明">${esc(d.description)}</textarea></div>
     </div>
    </section>
    <section class="dfSec" id="secAttr">
     <div class="dfSecHead"><span class="dfNo">2</span><div><h4>商品属性</h4><small>属性随叶子类目不同而不同（get_attributes）${d.type==='global'?'，仅 MTSKU 全球商品保存、不回写 MPSKU':''}：下拉 / 多选 / 色块 / 数字+单位 / 日期 / 开关 / 文本；带 * 为必填，选填项有助于提高曝光</small></div></div>
     ${(()=>{const filled=attrs.filter(a=>String((d.attributes||{})[a.id]||'').trim()).length,tot=attrs.length;return `<div class="attrProg"><div class="attrProgTop"><span>完成：<b>${filled}</b> / ${tot}</span><small>${d.categoryId?esc(catPath(d.categoryId)):'尚未选择类目'} · 填写更多且准确的属性以提高产品的曝光率</small></div><div class="attrBar"><i style="width:${tot?Math.round(filled/tot*100):0}%"></i></div></div>`})()}
     <div class="fld">${attrsHTML(d,attrs,attrOpen)}</div>
    </section>
    <section class="dfSec" id="secSale">
     <div class="dfSecHead"><span class="dfNo">3</span><div><h4>销售资料</h4><small>品牌、规格与价格——决定买家如何选择这款商品</small></div></div>
     <div class="tplBar"><span>${icon('Layers',14)}模板</span>${btn('套用模板','tplPick')}${btn('存为模板','tplSave')}<small>商品模板（信息 / 属性 / 规格）· 物流模板（重量 / 尺寸 / 发货天数）· 定价模板（按成本算全球价）；套用前先看差异预览，可选仅补空白或覆盖已填</small></div>
     <div class="fGrid">
      <div class="fld"><span class="fLbl">品牌${d.type==='global'?' <em>*</em>':''}<span class="fCnt">${d.type==='global'?'仅 MTSKU · brand_id':'brand_id'}</span></span><select id="dBrand">${brandOpts.map(b=>{const bd=brands.find(x=>x.name===b);return `<option value="${esc(b)}" ${d.brand===b?'selected':''}>${esc(b||'未选择')}${bd?'（brand_id '+bd.id+'）':''}</option>`}).join('')}</select></div>
      ${sizeChartFieldHTML(d)}
     </div>
     ${d.type==='global'?tierHTML(d):''}
     ${modelsHTML(d)}
    </section>
    <section class="dfSec" id="secShip">
     <div class="dfSecHead"><span class="dfNo">4</span><div><h4>运费</h4><small>${d.type==='global'?'重量 weight / 包裹尺寸 dimension 仅 MTSKU 生效、不回写 MPSKU；发货天数 days_to_ship 为共同字段，可同步到已发布站点':'重量与包裹尺寸用于计算跨境物流运费（对应 weight / dimension）；发货天数 days_to_ship'}</small></div></div>
     <div class="fGrid f3">
      <div class="fld"><span class="fLbl">重量 <em>*</em></span><div class="unitIn"><input id="dWeight" type="number" min="0.01" step="0.01" value="${d.weight||''}" placeholder="如 0.35"><span>kg</span></div></div>
      <div class="fld"><span class="fLbl">发货时间 <em>*</em><span class="fCnt">days_to_ship</span></span><div class="shipDays"><span>我需要</span><input id="dDays" type="number" min="1" max="10" step="1" value="${d.daysToShip||''}"><span>出货天数（您可以填写 1–10）</span></div></div>
     </div>
     <div class="fld" style="margin-top:16px"><span class="fLbl">包裹尺寸大小 <span class="fCnt">宽 × 长 × 高（整数，cm）· 选填</span></span>
      <div class="dimRow">
       <div class="unitIn"><input id="dW" type="number" min="0" step="1" value="${d.dim?.w||''}" placeholder="宽 (整数)"><span>cm</span></div><b>×</b>
       <div class="unitIn"><input id="dL" type="number" min="0" step="1" value="${d.dim?.l||''}" placeholder="长 (整数)"><span>cm</span></div><b>×</b>
       <div class="unitIn"><input id="dH" type="number" min="0" step="1" value="${d.dim?.h||''}" placeholder="高 (整数)"><span>cm</span></div>
      </div>
     </div>
     <p class="hintTxt">物流渠道、是否开启货到付款为店铺级（MPSKU）参数，发布后在「在线商品 → 店铺商品」中设置。</p>
    </section>
    <section class="dfSec" id="secOther">
     <div class="dfSecHead"><span class="dfNo">5</span><div><h4>其他</h4><small>${d.type==='global'?'仅 MTSKU：condition（商品成色）/ warranty / origin / 全球商品货号，不回写 MPSKU':'商品保存状况与全球商品货号'}</small></div></div>
     <div class="fGrid">
      <div class="fld"><span class="fLbl">商品保存状况</span><select id="dCond">${[['NEW','全新'],['USED','二手']].map(([v,l])=>`<option value="${v}" ${d.condition===v?'selected':''}>${l}</option>`).join('')}</select></div>
      <div class="fld"><span class="fLbl">保修期</span><div class="unitIn"><input id="dWarranty" type="number" min="0" step="1" value="${d.warranty??''}" placeholder="如 12"><span>个月</span></div></div>
      <div class="fld"><span class="fLbl">产地</span><input id="dOrigin" value="${esc(d.origin||'')}" placeholder="如 中国"></div>
      <div class="fld"><span class="fLbl">全球商品货号 <span class="fCnt">选填 · 内部可见</span></span><input id="dRemark" value="${esc(d.remark||'')}" placeholder="如 HX-EAR-001"></div>
     </div>
    </section>
    ${(()=>{const ids=[...new Set(d.type==='standard'?[d.shopIdx]:[...(d.targets||[]).map(t=>t.shopIdx),...(d.type==='global'?eligibleTargets(d).filter(o=>o.assigned&&!o.disabled).map(o=>o.s.i):[])])];const sl=ids.map(i=>stores[i]).filter(Boolean);if(!sl.length)return '';const lc=d.locale||{};return `<section class="dfSec" id="secLocale">
     <div class="dfSecHead"><span class="dfNo">6</span><div><h4>站点本地化（标题 / 描述）</h4><small>留空 = 发布后由平台自动翻译为站点语言；填写 = 该店发布成功时按 <code>product.update_item</code> 写入本店标题 / 描述（仅影响该店 MPSKU，不影响全球商品与其他站点）；描述同样 ≤3000 字符</small></div></div>
     ${sl.map(s=>{const lo=lc[s.i]||{};return `<div class="locRow"><div class="locSite">${storeLabel(s)}<small>${s.code} · ${esc(s.lang)}</small></div><input class="locName" data-loc="${s.i}" maxlength="120" value="${esc(lo.name||'')}" placeholder="本地标题（留空 = 自动翻译）"><input class="locDesc" data-loc="${s.i}" maxlength="3000" value="${esc(lo.desc||'')}" placeholder="本地描述要点（选填，留空 = 自动翻译）"></div>`}).join('')}
    </section>`})()}
    <section class="dfSec" id="secPf">
     <div class="dfSecHead"><span class="dfNo">✓</span><div><h4>发布预检</h4><small>保存与发布前自动校验；带 ⚠ 的为提示项，不阻止保存</small></div></div>
     <div class="pfGrid">${pf.map(x=>`<div class="pfItem ${x.ok?'ok':(x.warn?'warn':'bad')}"><span class="pfIco">${x.ok?'✓':(x.warn?'⚠':'✗')}</span><div><b>${esc(x.label)}</b>${x.hint?`<small>${esc(x.hint)}</small>`:''}</div></div>`).join('')}</div>
     ${d.type==='global'&&hasPublished?(()=>{const pubs=(d.targets||[]).filter(t=>t.status==='成功'&&t.itemId),sInfo=d.syncInfo!==false,sPrice=d.syncPrice!==false;return `<div class="syncToggles">
      <label class="dfCheck"><input type="checkbox" id="dSyncInfo" ${sInfo?'checked':''}><span>同步商品信息到已发布站点（${pubs.length} 家）：标题 / 描述 / 图片 / 视频 / 发货天数 / 规格值<small>对应 global_product.update_global_item；仅 MTSKU 字段（类目 category_id / 属性 / 品牌 / 重量尺寸 / 成色 / item_sku / tier_variation）不回写 MPSKU。</small></span></label>
      <label class="dfCheck"><input type="checkbox" id="dSyncPrice" ${sPrice?'checked':''}><span>同步价格到已发布站点（按价格换算公式）<small>对应 global_product.update_price（是否覆盖各店由 set_sync_field 决定）；关闭后不覆盖各店单独改过的价格（product.update_price 单店覆盖保留）。库存为共享库存，保存时始终调用 global_product.update_stock 同步所有站点。</small></span></label>
     </div><div class="syncPrev">${pubs.map(t=>{const s=stores[t.shopIdx];if(!s)return '';const prices=d.models.map(m=>cnyToLocal(m.price,s.code));const cur=siteCurrency[s.code];const bad=shopPriceIssue(d,s);const priceTxt=sPrice?(bad?'⚠ 超价格区间，保留原价':`${fmtCur(Math.min(...prices),cur)}${prices.length>1?'–'+fmtCur(Math.max(...prices),cur):''}`):'保留原价（未开启价格同步）';return `<span class="syncSite ${bad&&sPrice?'bad':''}"><b>${s.code} · ${esc(s.name)}</b>${sInfo?'信息同步':'信息不同步'} · ${priceTxt} · 库存 ${sum(d.models.map(m=>gTotal(m)))}（按绑定仓）</span>`}).join('')}</div>`})():''}
    </section>
   </div>
  </div>
  <div class="dfFoot">
   <div class="dfPfSum">${pfBad.length?`<span class="pfChip bad">✗ ${pfBad.length} 项待完善</span>`:'<span class="pfChip ok">✓ 预检全部通过</span>'}${pfWarn.length?`<span class="pfChip warn">⚠ ${pfWarn.length} 项提示</span>`:''}<span class="pfChip plain">${pfOk.length}/${pf.length} 项通过</span></div>
   <div class="actions">${btn('取消','draftCancel')}${(()=>{
     const saveBtn=btn('保存草稿','draftSave',d.id),pubBtn=(label,key)=>btn(label,'draftSave',d.id,'primary').replace('<button',`<button data-pub="${key}"`)
     if(d.type!=='global')return saveBtn+pubBtn('保存并去发布','1')
     return d.globalItemId
      ?saveBtn+pubBtn('保存并去发布','1')
      :saveBtn+btn('创建全球商品','draftSave',d.id).replace('<button','<button data-pub="global"')+pubBtn('创建并发布到店铺','1')
   })()}</div>
  </div>`
 const prev=dialog.querySelector('.dfMain');if(prev&&dialog.classList.contains('draftFormDlg'))formScrollTop=prev.scrollTop
 openFormDlg(html)
 const m=dialog.querySelector('.dfMain');if(m)m.scrollTop=formScrollTop
}
function readDraftForm(){
 if(!dialog.querySelector('#dName'))return
 editing.name=$('#dName').value.trim()
 editing.categoryId=+$('#dCat').value||null
 editing.categoryName=catPath(editing.categoryId)
 editing.brand=$('#dBrand').value==='未选择'?'':$('#dBrand').value
 {const scSel=$('#dSizeChart');if(scSel){const v=scSel.value;if(v.startsWith('tpl:')){const t=db.sizeCharts.find(x=>x.id===v.slice(4));editing.sizeChart=t?{type:'template',templateId:t.id,sizeChartId:t.sizeChartId,name:t.name}:null}else if(v.startsWith('img:')){editing.sizeChart={type:'image',imageId:v.slice(4)}}else editing.sizeChart=null}}
 editing.description=$('#dDesc').value.trim()
 editing.attributes={}
 dialog.querySelectorAll('.attrInput').forEach(el=>{
  const id=+el.dataset.attrId
  if(el.type==='checkbox'){if(el.checked)editing.attributes[id]='是';return}
  if(el.type==='radio'){if(el.checked)editing.attributes[id]=el.value;return}
  const v=(el.value||'').trim()
  if(el.dataset.allowOther&&v==='其他'){const ot=dialog.querySelector('.attrOther[data-other-for="'+id+'"]'),t=ot?ot.value.trim():'';if(t)editing.attributes[id]='其他：'+t;return}
  if(v)editing.attributes[id]=v
 })
 if(dialog.querySelector('.dfMain')){
  editing.tier=[...dialog.querySelectorAll('.tierCard')].map(card=>{
   const nm=card.querySelector('.tdName'),inp=card.querySelector('.tierOptInput')
   const options=[...card.querySelectorAll('.valChip .vTxt')].map(x=>x.textContent.trim())
   const colors={};card.querySelectorAll('.valColor').forEach(el=>{colors[el.dataset.opt]=el.value})
   ;(inp&&inp.value||'').split(/[,，、]/).map(s=>s.trim()).filter(s=>s&&!options.includes(s)).forEach(s=>options.push(s))
   const out={name:(nm?nm.value:'').trim(),options}
   if(Object.keys(colors).length)out.colors=Object.fromEntries(Object.entries(colors).filter(([k])=>options.includes(k)))
   return out
  })
 }
 editing.weight=+$('#dWeight').value||0
 editing.daysToShip=+$('#dDays').value||0
 editing.condition=$('#dCond').value
 editing.warranty=+$('#dWarranty').value||0
 editing.origin=$('#dOrigin').value.trim()
 editing.remark=$('#dRemark').value.trim()
 editing.dim={l:+$('#dL').value||0,w:+$('#dW').value||0,h:+$('#dH').value||0}
 editing.models=[...dialog.querySelectorAll('tr[data-mi]')].map((tr,i)=>{
  const old=(editing.models||[])[i]||{},lab=tr.querySelector('.mLabel')
  const label=lab?lab.value.trim():(old.tiers&&old.tiers.length?old.tiers.join(' / '):old.label||'默认')
  const locEls=[...tr.querySelectorAll('.mLocStock')]
  if(locEls.length){const loc={...(old.loc||{})};if(!Object.keys(loc).length&&+old.stock)loc.CNZ=+old.stock;locEls.forEach(el=>loc[el.dataset.loc]=+el.value||0);return {...old,label,sku:tr.querySelector('.mSku').value.trim(),price:+tr.querySelector('.mPrice').value||0,stock:sumVals(loc),loc}}
  return {...old,label,sku:tr.querySelector('.mSku').value.trim(),price:+tr.querySelector('.mPrice').value||0,stock:+tr.querySelector('.mStock').value||0}
 })
 {const locEls=[...dialog.querySelectorAll('.locName,.locDesc')];if(locEls.length){const loc={};locEls.forEach(el=>{const k=el.dataset.loc;loc[k]=loc[k]||{name:'',desc:''};if(el.classList.contains('locName'))loc[k].name=el.value.trim();else loc[k].desc=el.value.trim()});Object.keys(loc).forEach(k=>{if(!loc[k].name&&!loc[k].desc)delete loc[k]});if(Object.keys(loc).length)editing.locale=loc;else delete editing.locale}}
}
let mediaPick=null
function openMediaPicker(){
 const {target,tab}=mediaPick
 const tabs=['本地上传','素材库','作品库']
 const assets=mediaAssets.filter(a=>a.type===target&&a.lib===tab)
 let body=''
 if(tab==='本地上传'){
  body=target==='image'
   ?`<label class="uploadBox"><input type="file" id="fileInput" accept="image/*" multiple hidden><span>${icon('Plus',22)}</span><b>选择本地图片（可多选）</b><small>JPG / PNG / WEBP；自动压缩为缩略图写入草稿（演示保存到本机浏览器）</small></label>`
   :`<label class="uploadBox"><input type="file" id="fileInput" accept="video/mp4" hidden><span>${icon('Clapperboard',22)}</span><b>选择本地 MP4 视频</b><small>要求 10–60 秒、≤30MB；演示记录视频元信息（文件名 / 时长 / 大小）</small></label>`
 }else if(assets.length){
  body=`<div class="mediaPickGrid">${assets.map(a=>`<button class="mediaAsset" data-act="mediaChoose" data-key="${a.id}"><span class="mThumb">${icon(a.type==='video'?'Clapperboard':'Images',22)}</span><small>${esc(a.name)}</small><em>${a.lib}${a.dur?' · '+a.dur+'s':''}${a.size?' · '+a.size:''}</em></button>`).join('')}</div>`
 }else body=`<p class="muted">${tab}暂无${target==='video'?'视频':'图片'}素材。</p>`
 modal((target==='video'?'添加视频':'添加图片')+' · 选择来源',
  `<div class="filters">${tabs.map(t=>`<button data-act="mediaTab" data-key="${t}" class="${tab===t?'active':''}">${t}</button>`).join('')}</div>${body}
   <div class="actions">${btn('返回表单','mediaBack')}</div>`,true)
}
// 店铺商品（MPSKU）字段：全球商品同步逻辑按官方字段权限区分
const siDesc=si=>si.description??''
const siDays=si=>si.daysToShip??2
const siLogi=si=>Array.isArray(si.logistics)?si.logistics:['SLS 标准渠道']
const siCod=si=>!!si.cod
const LOGI_OPTS=['SLS 标准渠道','SLS 经济渠道','卖家自运（3PF）']
// 编辑全球商品时的同步（global_product.update_global_item / update_price / update_stock + set_sync_field）
// info：标题/描述/图片/视频/发货天数/规格值（MTSKU·MPSKU 共同字段，由同步开关决定）
// price：按价格换算公式覆盖各站点（同步开关关闭时不覆盖）；stock：共享库存，始终同步
// 仅 MTSKU 的字段（category/attribute/brand/weight/dimension/condition/item_sku/tier_variation）不回写 MPSKU
// MTSKU global_model ↔ MPSKU model 映射：优先按 globalModelId，旧数据按顺序兜底
function globalModelOf(d,si,m){const gms=d?.models||[];return gms.find(x=>x.globalModelId&&m.globalModelId&&x.globalModelId===m.globalModelId)||null}
// —— 多仓库存（location_id）：一个全球商品 MTSKU 按仓库维护库存；不同店铺绑定的仓库不同，看到/可售的库存是各自绑定仓的合计 ——
const sumVals=o=>Object.values(o||{}).reduce((a,b)=>a+(+b||0),0)
function whName(id){const w=(typeof warehouses!=='undefined'?warehouses:[]).find(x=>x.location_id===id);return w?w.name+' '+w.location_id:id}
function whShort(id){const w=(typeof warehouses!=='undefined'?warehouses:[]).find(x=>x.location_id===id);return w?w.name:id}
function allLocIds(){return (typeof warehouses!=='undefined'?warehouses:[]).map(w=>w.location_id)}
// 额度（模拟官方接口返回值）：merchant 级 get_global_item_limit；店铺级 product.get_item_limit；活动预留库存
function merchantLimit(m){return (typeof merchantLimits!=='undefined'&&merchantLimits[m])||{globalItemLimit:1000,stockLimit:10000}}
// 该 merchant 下所有已升级店铺绑定的仓库并集（草稿表单 / 改多仓库存只显示这些仓）
function merchantLocIds(m){const ids=[];stores.filter(s=>s.merchantId===m&&s.mode==='global').forEach(s=>shopLocIds(s).forEach(id=>{if(!ids.includes(id))ids.push(id)}));return ids.length?ids:['CNZ']}
function draftLocIds(d){return d.type==='global'?merchantLocIds(d.merchantId):[]}
// 全球商品某个 SKU 的库存：{location_id: stock}；无 loc 的旧数据按 CNZ 兜底
function globalLocs(m){const l={...(m.loc||{})};if(!Object.keys(l).length)l.CNZ=+m.stock||0;return l}
function gTotal(m){return sumVals(globalLocs(m))}
// 店铺绑定的仓库：PFF/纯仓 3PF 绑定本地仓；普通跨境店只有 CNZ
function shopLocIds(s){return (s.locations&&s.locations.length)?s.locations:['CNZ']}
// 某店铺里这个 SKU 的库存分布（只取该店绑定仓）
function shopVisibleLocs(s,m){const gl=globalLocs(m),l={};shopLocIds(s).forEach(id=>l[id]=+(gl[id]??0));return l}
function locTxt(l){return Object.entries(l).map(([k,v])=>`${whShort(k)} ${v}`).join(' + ')}
function siLocsTxt(s,m){const l=(m.locStocks&&Object.keys(m.locStocks).length)?m.locStocks:null;return l?locTxt(l):String(m.stock)}
function syncGlobalToShops(d,opts={}){
 const syncInfo=opts.info!==false,syncPrice=opts.price!==false
 let infoN=0,priceN=0,stockN=0;const skippedPrice=[]
 ;(d.targets||[]).filter(t=>t.status==='成功'&&t.itemId).forEach(t=>{
  const s=stores[t.shopIdx],si=getShopItem(t.shopIdx,t.itemId),code=s.code
  if(!si)return
  if(syncInfo){
   si.name=d.name;si.description=d.description||'';si.categoryName=d.categoryName;si.images=[...d.images]
   si.daysToShip=d.daysToShip;si.video=d.video&&typeof d.video==='object'?d.video.id:(d.video||null)
   si.tier=(d.tier||[]).map(x=>x.name||x)
  }
  const issue=shopPriceIssue(d,s),oldModels=si.models||[],hasMap=oldModels.some(m=>m.globalModelId)
  // 以全球规格（tier_variation / global_model）为准重建店铺 model：新增 → add_model，删除 → delete_model，其余 update_model
  si.models=(d.models||[]).map((g,gi)=>{
   const prev=oldModels.find(m=>m.globalModelId&&m.globalModelId===g.globalModelId)||(!hasMap?oldModels[gi]:null)
   let out
   if(prev)out={...prev}
   else{out={modelId:++db.seq.model,price:cnyToLocal(g.price||0,code),stock:0}}
   out.globalModelId=g.globalModelId||null;out.label=g.label||out.label||'默认'
   // 多仓库存：全球商品按 location 维护，每个站点店铺只拿到它绑定仓库的那部分（MY/PH 只有 CNZ；TH PFF = CNZ + TH000001Z）
   const vis=shopVisibleLocs(s,g);out.locStocks=vis;out.stock=sumVals(vis)
   delete out.sellerStock;delete out.shopeeStock
   if(!prev)out.price=cnyToLocal(g.price||0,code)
   else if(syncPrice&&!issue)out.price=cnyToLocal(g.price??localToCny(out.price,code),code)
   return out
  })
  si.updatedAt=nowStr()
  if(syncInfo)infoN++
  if(syncPrice){if(issue)skippedPrice.push(s.name);else priceN++}
  stockN++
 })
 return {synced:infoN,priceN,skippedPrice,stockN}
}
// —— 发布任务 ——
function publishModal(draftId){
 const d=getDraft(draftId);if(!d)return
 const errs=draftErrors(d)
 if(errs.length)return modal('发布预检未通过 · '+(d.name||d.id),`<h4 class="formSec">发布预检</h4><ul class="pfList">${preflight(d).filter(x=>!x.ok).map(x=>`<li class="${x.warn?'warn':'bad'}">${x.warn?'⚠':'✗'} ${esc(x.label)}${x.hint?` <small>${esc(x.hint)}</small>`:''}</li>`).join('')}</ul><div class="actions">${btn('去完善资料','draftEdit',d.id,'primary')}</div>`,true)
 if(d.type==='standard'){
  const s=stores[d.shopIdx],ok=!db.disabled.includes(s.i)
  return modal('发布 · '+d.name,`<p>普通商品（v2.product.add_item）→ ${s.name}（${s.code} · ${s.type}${s.upgraded?' · 已升级':' · 未升级全球商品'}）</p><p class="hintTxt">未升级全球商品 / 本土 / SIP 店铺没有全球商品层，直接调用 product.add_item 在当前店铺上架，生成一条发布任务。</p>`+(ok?`<div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="draftDoPublish" data-key="${d.id}">创建发布任务</button></div><p id="pubHint"></p>`:'<p class="danger">该店铺待授权，请先在公共/平台店铺完成模拟授权。</p><div class="actions">'+btn('关闭','draftCancel')+'</div>'),true)
 }
 const opts=eligibleTargets(d),published=(d.targets||[]).filter(t=>t.status==='成功'&&t.itemId)
 const gmin=Math.min(...d.models.map(m=>m.price)),gmax=Math.max(...d.models.map(m=>m.price))
 const rows=opts.map(o=>{
  const {s,disabled,reason,assigned}=o,cur=siteCurrency[s.code]
  const prices=d.models.map(m=>cnyToLocal(m.price,s.code))
  const issue=disabled?'':shopPriceIssue(d,s),off=disabled||!!issue
  return `<tr><td><input type="checkbox" name="pubShop" value="${s.i}" ${off?'disabled':''} ${assigned&&!off?'checked':''}></td>
   <td><b>${s.code}</b><small>${s.market}</small></td>
   <td>${storeLabel(s)}${kindTags(s)}<small class="muted">本地标题：${(d.locale&&d.locale[s.i]&&(d.locale[s.i].name||d.locale[s.i].desc))?'已填（发布后 product.update_item 写入）':'自动翻译'}</small></td>
   <td>${fmtCur(Math.min(...prices),cur)}${prices.length>1?' – '+fmtCur(Math.max(...prices),cur):''}<small>全球 ${fmtCur(gmin,'CNY')}${gmax>gmin?' – '+fmtCur(gmax,'CNY'):''} × 汇率</small></td>
   <td>${fmtPriceRange(s)}</td>
   <td>${d.models.map(m=>m.stock).join(' / ')}</td>
   <td>${disabled?`<span class="muted">${esc(reason)}</span>`:issue?`<span class="danger">⚠ ${esc(issue)}</span>`:assigned?'<span class="tag">已认领待发布</span>':'<span class="tag">可发布</span>'}</td></tr>`
 })
 const pickable=opts.filter(o=>!o.disabled&&!shopPriceIssue(d,o.s))
 const hasG=!!d.globalItemId,mname=stores.find(s=>s.merchantId===d.merchantId)?.merchantName||''
 const gBlock=hasG
  ?`<div class="pubStep done"><span class="psNo">✓</span><div class="psBody"><b>第 1 步 · 全球商品（MTSKU · merchant 级）已创建</b><p><code>global_item_id</code> <b>${esc(d.globalItemId)}</b> · ${published.length?`已发布 ${published.length} 个站点`:'尚未发布到任何店铺'} · 本次复用，不会重复调用 <code>add_global_item</code>。发布后再修改类目 / 属性 / 品牌 / 规格只更新全球商品，不回写已发布的店铺商品。</p></div></div>`
  :`<div class="pubStep"><span class="psNo">1</span><div class="psBody"><b>第 1 步 · 全球商品（MTSKU · merchant 级）尚未创建</b><p>提交时先调用 <code>global_product.add_global_item</code>（merchant token）写入全球商品库并返回 <code>global_item_id</code>，<b>此时还不会上架</b>；创建成功才会继续第 2 步，失败则保留草稿、不产生任何发布任务。也可以只创建全球商品、暂不上架。</p></div></div>`
 const shopBlock=`<div class="pubStep"><span class="psNo">2</span><div class="psBody"><b>第 2 步 · 目标店铺（MPSKU · shop 级）</b><p>按官方 <code>global_product.create_publish_task</code>（<code>global_item_id</code> + <code>shop_id_list</code>）提交所选店铺，异步轮询 <code>get_publish_task_result</code> 直到成功生成各店铺商品 item_id（失败返回原因）。为便于在 Demo 中逐店查看 / 重试 / 查询，这里把每个店铺的结果拆成一条发布任务记录（各自一个 PT 号）展示。每个站点限 1 家店铺；同一站点待核实先「重新查询结果」，确认失败再「重新发布」，都会复用 ${hasG?esc(d.globalItemId):'global_item_id'}，不重建全球商品。</p></div></div>`
 return modal('发布到店铺 · '+esc(d.name),
  `<div class="tlMeta"><span>商品 <b>${esc(d.name)}</b></span><span>${esc(d.type==='global'?'全球商品草稿':'普通商品草稿')} <b>${d.id}</b></span><span>merchant <b>${esc(d.merchantId)}</b> · ${esc(mname)}</span><span>全球商品 <b>${d.globalItemId||'未创建'}</b></span></div>
   ${gBlock}${shopBlock}
   ${published.length?`<p class="hintTxt">已发布 ${published.length} 个站点：${published.map(t=>`${stores[t.shopIdx].code} ${stores[t.shopIdx].name}`).join('、')} → 继续勾选可追加发布到其他站点。</p>`:''}
   <div class="wrap"><table><thead><tr><th><input type="checkbox" aria-label="全选可发布站点" data-puball="1"></th><th>站点</th><th>店铺 / 类型</th><th>换算售价</th><th>价格区间</th><th>库存（共享）</th><th>状态</th></tr></thead><tbody>${rows.join('')||'<tr><td colspan="7" class="muted">该 merchant 下没有已升级全球商品的店铺。</td></tr>'}</tbody></table></div>
   <p class="hintTxt">① 价格为本地币种时按价格换算公式自动计算，未填本地语言标题/描述由平台自动翻译；② 一个全球商品按仓库（location_id）维护库存：中国仓 CNZ 对所有跨境店可见，3PF 本地仓只有绑定了该仓的站点店铺可见（如 TH 的 PFF 店 = CNZ + TH000001Z）；发布/同步走 global_product.update_stock 的 seller_stock 数组。单店改价/改标题/上下架/删除走 product.* 单店接口，不影响全球商品与其他站点。</p>
   ${pickable.length
    ?`<div class="actions">${btn('取消','draftCancel')}${!hasG?btn('仅创建全球商品（暂不上架）','draftCreateGlobal',d.id):''}<button class="primary" data-act="draftDoPublish" data-key="${d.id}">${hasG?'创建发布任务':'创建全球商品并发布到所选店铺'}</button></div><p id="pubHint" class="danger"></p>`
    :!hasG
     ?`<p class="hintTxt">当前没有可发布站点；也可以先创建全球商品，之后再选店铺发布。</p><div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="draftCreateGlobal" data-key="${d.id}">仅创建全球商品（暂不上架）</button></div>`
     :`<p class="muted">当前没有可发布/追加的站点。同一站点第二家店请使用「复制」另建全球商品草稿；失败站点请到发布记录重新发布。</p><div class="actions">${btn('关闭','draftCancel')}</div>`}`,true)
}
// 创建全球商品（global_product.add_global_item，merchant 级）：只写入全球商品库，不上架到任何店铺。
let lastGlobalErr=''
// 模拟 merchant 未授权 / token 失效：该 merchant 下已升级全球商品的店铺全部处于待授权（db.disabled）
function merchantAuthed(m){const ms=stores.filter(s=>s.merchantId===m&&s.mode==='global');return ms.length>0&&ms.some(s=>!db.disabled.includes(s.i))}
function createGlobalItem(d){
 if(!d||d.type!=='global')return null
 if(d.globalItemId)return d.globalItemId
 if(!merchantAuthed(d.merchantId)){lastGlobalErr='merchant '+d.merchantId+' 未授权或 token 失效（global_product.add_global_item 失败：AUTH_TOKEN_INVALID）';return null}
 if(!draftComplete(d)){lastGlobalErr='草稿资料未完善，无法调用 add_global_item';return null}
 lastGlobalErr=''
 d.globalItemId='G'+String(++db.seq.global)
 d.globalCreatedAt=nowStr()
 d.updatedAt=nowStr()
 log(stores.findIndex(s=>s.merchantId===d.merchantId),'创建全球商品 '+d.globalItemId+'（global_product.add_global_item · 未发布） · '+d.name,{draftId:d.id})
 return d.globalItemId
}
function createTaskForDraft(d,shopIdx){
 const s=stores[shopIdx];if(!d||!s)return null
 const pipe=shopPipeline(s)
 // 链路守卫：全球商品草稿只能发到已升级 CNSC 店铺；普通商品草稿只能发到未升级 / 本土 / SIP（product.add_item）
 if(d.type==='global'){if(pipe!=='global'||d.merchantId!==s.merchantId||!d.globalItemId)return null}
 else if(pipe!=='product')return null
 const taskId='PT'+String(++db.seq.task)
 const task={taskId,draftId:d.id,productName:d.name,globalItemId:d.globalItemId||null,shopIdx,shopRegion:s.code,status:'待发布',failReason:'',createdAt:nowStr(),updatedAt:nowStr(),itemId:null,operator:state.user,pipeline:pipe,shopType:s.type,merchantId:d.merchantId||null}
 db.publishTasks.unshift(task)
 d.targets=d.targets||[]
 const ex=d.targets.find(t=>t.shopIdx===shopIdx)
 if(ex){ex.shopRegion=stores[shopIdx].code;ex.taskId=taskId;ex.status='待发布';ex.failReason=''}
 else d.targets.push({shopIdx,shopRegion:stores[shopIdx].code,taskId,status:'待发布',itemId:null,failReason:''})
 d.updatedAt=nowStr()
 log(shopIdx,'创建发布任务 '+taskId+'（'+(pipe==='global'?'global_product.create_publish_task':'product.add_item')+'）→ '+s.name+' · '+d.name,{draftId:d.id,taskId})
 return task
}
function createShopItem(d,s){
 const itemId=++db.seq.item
 const si={itemId,shopIdx:s.i,globalItemId:d.type==='global'?(d.globalItemId||null):null,origin:d.type==='global'?'global':'local',sourceProduct:d.sourceProduct??null,name:((d.locale&&d.locale[s.i]&&d.locale[s.i].name)||'').trim()||d.name,description:((d.locale&&d.locale[s.i]&&d.locale[s.i].desc)||'').trim()||d.description||'',categoryName:d.categoryName,images:[...(d.images||[])],tier:(d.tier||[]).map(x=>x.name||x),status:'在售',
  models:d.models.map(m=>{const vis=shopVisibleLocs(s,m);return {modelId:++db.seq.model,globalModelId:m.globalModelId||null,label:m.label||'默认',sku:m.sku,price:cnyToLocal(m.price,s.code),stock:sumVals(vis),locStocks:vis}}),localized:!!((d.locale&&d.locale[s.i]&&((d.locale[s.i].name||'').trim()||(d.locale[s.i].desc||'').trim()))),updatedAt:nowStr()}
 db.shopItems.push(si);return si
}
function missingAttrs(d){
 const list=attrVisible(categoryAttrs[d.categoryId]||[],d.attributes).filter(a=>a.required&&!(d.attributes&&String(d.attributes[a.id]||'').trim()))
 return list.length?'必填属性缺失：'+list.map(a=>a.name).join('、'):''
}
function settleTask(taskId){
 const t=db.publishTasks.find(x=>x.taskId===taskId);if(!t)return
 const d=getDraft(t.draftId),s=stores[t.shopIdx]
 let reason=''
 if(!d||!s)reason='关联草稿不存在'
 else if(db.disabled.includes(s.i))reason='店铺未授权'
 else if(d.type==='global'&&(shopPipeline(s)!=='global'||s.merchantId!==d.merchantId))reason='店铺未升级全球商品或不属于同一 merchant'
 else if(d.type==='standard'&&shopPipeline(s)==='global')reason='该店铺已升级全球商品，请通过全球商品发布（product.add_item 不支持已升级 CNSC 店铺）'
 else if(shopPriceIssue(d,s))reason='售价超出 '+siteCurrency[s.code]+' 价格区间 price_limit'
 else if(d.type==='global'&&!d.brand)reason='必填属性缺失：品牌 (brand_id)'
 else if(missingAttrs(d))reason=missingAttrs(d)
 const ok=!reason
 t.status=ok?'成功':'失败';t.failReason=reason;t.updatedAt=nowStr();if(!t.pipeline)t.pipeline=d?.type==='standard'?'product':'global';t.shopType=t.shopType||s?.type||''
 const tgt=d&&(d.targets||[]).find(x=>x.taskId===t.taskId)
 if(ok){
  let si=tgt&&tgt.itemId?db.shopItems.find(x=>x.itemId===tgt.itemId):null
  if(!si)si=createShopItem(d,s)
  t.itemId=si.itemId
 }
 if(tgt){tgt.status=t.status;tgt.failReason=reason;tgt.itemId=ok?t.itemId:(tgt.itemId||null)}
 if(d)d.updatedAt=nowStr()
 log(t.shopIdx,(ok?'发布成功 · ':'发布失败 · ')+t.productName+(ok?'':' · '+reason),{productName:t.productName})
}
function kickTasks(taskIds){
 const ids=[...taskIds]
 setTimeout(()=>{ids.forEach(id=>{const t=db.publishTasks.find(x=>x.taskId===id);if(t&&t.status==='待发布'){t.status='发布中';const d=getDraft(t.draftId),tgt=d&&(d.targets||[]).find(x=>x.taskId===id);if(tgt)tgt.status='发布中'}});save();render()},350)
 setTimeout(()=>{
  ids.forEach(settleTask);save()
  const done=ids.map(id=>db.publishTasks.find(x=>x.taskId===id)).filter(Boolean)
  const okN=done.filter(t=>t.status==='成功').length,pendN=done.filter(t=>['待核实','发布中','待发布'].includes(t.status)).length,failN=done.length-okN-pendN
  const gN=done.filter(t=>taskPipeline(t)==='global').length,pN=done.length-gN
  notify('发布任务完成：成功 '+okN+' 个'+(pendN?'，待核实/处理中 '+pendN+' 个':'')+'，失败 '+failN+' 个（全球链路 '+gN+' / 普通商品链路 '+pN+'）')
  render()
 },1150)
}
function publishDraftToShops(d,shopIdxs){
 if(d.type==='global'&&!createGlobalItem(d))return 0
 const ids=shopIdxs.map(si=>createTaskForDraft(d,si)).filter(Boolean).map(t=>t.taskId)
 if(!ids.length)return 0
 save();kickTasks(ids)
 return ids.length
}
// —— 在线商品：店铺商品（MPSKU · shop 级）与全球商品（MTSKU · merchant 级）——
let siPicked=new Set()
// 店铺能力 → 发布链路：已升级 CNSC 全球商品店铺走 global_product；未升级 / 本土 / SIP 走 product.add_item；3PF 只影响库存字段不改变链路
function shopPipeline(s){return s&&s.mode==='global'&&s.upgraded?'global':'product'}
function shopKindText(s){
 if(!s)return '—'
 if(s.type==='本土店')return '本土店 · product.add_item'
 if(s.type==='SIP店')return 'SIP 店铺 · product.add_item'
 if(shopPipeline(s)==='global')return (s.fulfill?'3PF · ':'')+'已升级 CNSC · global_product + product'
 return '未升级 CNSC · product.add_item'
}
function taskPipeline(t){return t&&t.pipeline?t.pipeline:(getDraft(t?.draftId)?.type==='standard'?'product':'global')}
function pipelineTag(t){const p=taskPipeline(t);return `<span class="tag ${p==='product'?'gray':''}" title="${p==='product'?'shop 级：product.add_item（普通商品，无全球商品层）':'merchant 级：add_global_item → create_publish_task → get_publish_task_result'}">${p==='product'?'普通链路':'全球链路'}</span>`}
function shopKind(s){
 if(s.type==='本土店')return {key:'local',label:'本土店',api:'product.*（shop 级授权）'}
 if(s.upgraded)return {key:'cnsc',label:'跨境 · 已升级 CNSC',api:'global_product.* + product.*（merchant + shop）'}
 if(s.sip)return {key:'sip',label:'跨境 · SIP '+s.sip,api:'product.*（shop 级授权）'}
 return {key:'std',label:'跨境 · 未升级',api:'product.*（shop 级授权）'}
}
function kindTags(s){
 const k=shopKind(s)
 return `<div class="typeLine"><span class="tag ${k.key==='cnsc'?'':'gray'}">${k.label}</span>${s.fulfill?`<span class="tag warn">${s.fulfill.replace(/^(Pure|PFF) - /,'')}${/^PFF/.test(s.fulfill)?' · 一店多运':''}</span>`:''}</div>`
}
const siPriceBad=(si,s)=>si.models.filter(m=>!(m.price>=s.priceLimit[0]&&m.price<=s.priceLimit[1]))
const siKey=si=>si.shopIdx+':'+si.itemId
const parseSiKey=k=>k.split(':').map(Number)
function stockTxt(m,s){
 if(m.locStocks&&Object.keys(m.locStocks).length&&Object.keys(m.locStocks).length>1)return `库存 ${m.stock}（${locTxt(m.locStocks)}）${m.ifSaleable===false?' · 不可售':''}`
 if(s.fulfill&&m.sellerStock!=null)return `库存 ${m.stock}（卖家库存 ${m.sellerStock} + 本地仓 ${m.shopeeStock??0}）${m.ifSaleable===false?' · 不可售':''}`
 return `库存 ${m.stock}${m.ifSaleable===false?' · 不可售':''}`
}
function shopProductsHtml(base){
 const q=(state.q||'').toLowerCase()
 let list=[...base]
 if(q)list=list.filter(si=>(si.name+si.itemId+String(si.globalItemId||'')+si.models.map(m=>m.sku).join('')).toLowerCase().includes(q))
 if(state.fSite)list=list.filter(si=>stores[si.shopIdx].code===state.fSite)
 if(state.fShop)list=list.filter(si=>si.shopIdx===+state.fShop)
 if(state.fType)list=list.filter(si=>shopKind(stores[si.shopIdx]).key===state.fType)
 if(state.fOrigin)list=list.filter(si=>(si.origin==='global'?'global':'local')===state.fOrigin)
 const counts={全部:list.length,在售:0,下架:0,售罄:0};list.forEach(si=>counts[shopItemState(si)]=(counts[shopItemState(si)]||0)+1)
 const sTab=state.sTab||'全部'
 if(sTab!=='全部')list=list.filter(si=>shopItemState(si)===sTab)
 const stat=cards([['店铺商品（MPSKU）',base.length],['在售',base.filter(si=>shopItemState(si)==='在售').length],['下架',base.filter(si=>shopItemState(si)==='下架').length],['售罄',base.filter(si=>shopItemState(si)==='售罄').length]])
 const siteOpts=[...new Set(stores.map(s=>s.code))].map(c=>[c,c])
 const toolbar=`<div class="filters toolbar"><input class="q" data-q value="${esc(state.q)}" placeholder="搜索商品名 / SKU / item_id / global_item_id">${selectFilter('fSite','站点',siteOpts)}${selectFilter('fShop','店铺',stores.map(s=>[s.i,s.name]))}${selectFilter('fType','店铺类型',[['cnsc','跨境 · 已升级 CNSC'],['std','跨境 · 未升级'],['sip','跨境 · SIP'],['local','本土店']])}${selectFilter('fOrigin','来源',[['global','全球商品发布'],['local','本地创建']])}${(state.q||state.fSite||state.fShop||state.fType||state.fOrigin||sTab!=='全部')?btn('清空筛选','clearFilters'):''}</div>`
 const stTabs=`<div class="filters">${['全部','在售','下架','售罄'].map(k=>`<button data-act="siTab" data-key="${k}" class="${sTab===k?'active':''}">${k} <small>${counts[k]||0}</small></button>`).join('')}</div>`
 const selN=siPicked.size
 const bulk=selN?`<div class="actions left">${btn('批量上架','siBatch','on')}${btn('批量下架','siBatch','off')}${btn('批量改价','siBatch','price')}${btn('批量改库存','siBatch','stock')}${btn('批量删除','siBatch','del')}<small>已选 ${selN} 项 · 按 item 逐条调用 product API（每次 1 个 item_id）</small></div>`:''
 const allChecked=list.length&&list.every(si=>siPicked.has(siKey(si)))
 const rows=list.map(si=>{
  const s=stores[si.shopIdx],cur=siteCurrency[s.code],st=shopItemState(si),key=siKey(si),bad=siPriceBad(si,s)
  const sku=si.models.map(m=>{const over=m.price<s.priceLimit[0]||m.price>s.priceLimit[1];return `<div class="skuLine"><b>${esc(m.label||'默认')}</b><small>${esc(m.sku)} · <span class="${over?'danger':''}">${fmtCur(m.price,cur)}</span> · ${stockTxt(m,s)}</small></div>`}).join('')
  return [`<input type="checkbox" data-sipick="${key}" ${siPicked.has(key)?'checked':''} aria-label="选择${esc(si.name)}">`,
   `<div class="prodCell"><span class="thumb ${si.images&&si.images.length?'has':'no'}">${icon(products[si.sourceProduct]?.icon||'Box',16)}</span><div><b>${esc(si.name)}</b><br><small>item_id ${si.itemId} · ${si.origin==='global'?`<span class="tag">全球商品 ${si.globalItemId}</span>`:'<span class="tag gray">本地创建</span>'}</small><br><small>${esc(si.categoryName||'—')}</small></div></div>`,
   `${storeLabel(s)}<small>${s.code} · shop ${s.shopId}${s.merchantId?' · merchant '+s.merchantId:''}</small>${kindTags(s)}`,
   sku+(bad.length?`<small class="danger">⚠ 超价格区间 ${fmtPriceRange(s)}</small>`:''),
   stateTag(st),si.updatedAt,
   `<div class="rowActions"><div class="raTop">${btn('编辑','siEdit',key,'primary')}${(()=>{const gd=si.globalItemId?db.drafts.find(d=>d.globalItemId===si.globalItemId):null;return si.origin==='global'&&gd&&gd.models&&gd.models.length?btn('改库存','globalStock',gd.id):''})()}</div><div class="raSub">${btn('详情','siDetail',key)}<span class="dot">·</span>${btn(st==='下架'?'上架':'下架','siToggle',key)}<span class="dot">·</span>${btn('删除','siDelete',key)}${si.globalItemId&&db.drafts.some(d=>d.globalItemId===si.globalItemId)?`<span class="dot">·</span>${btn('全球商品','globalView',db.drafts.find(d=>d.globalItemId===si.globalItemId).id)}`:''}</div></div>`]
 })
 return stat+toolbar+stTabs+bulk+(rows.length?panel([`<input type="checkbox" data-sipickall="1" ${allChecked?'checked':''} aria-label="全选当前列表">`,'商品 / 来源','店铺 / 类型','SKU · 售价 · 库存','状态','更新时间','操作'],rows):empty('当前范围暂无店铺商品。'+link('商品管理/采集箱','从采集箱发布')))
}
function globalProductsHtml(base){
 const q=(state.q||'').toLowerCase()
 let list=[...base]
 if(q)list=list.filter(d=>(d.name+String(d.globalItemId)+d.id+d.models.map(m=>m.sku).join('')).toLowerCase().includes(q))
 if(state.fSite)list=list.filter(d=>(d.targets||[]).some(t=>t.shopRegion===state.fSite)||stores.some(s=>s.merchantId===d.merchantId&&s.code===state.fSite))
 if(state.fShop)list=list.filter(d=>(d.targets||[]).some(t=>t.shopIdx===+state.fShop)||stores[+state.fShop]?.merchantId===d.merchantId)
 const grp=d=>['发布失败','部分失败'].includes(draftState(d))?'发布异常':draftState(d)==='已发布'?'已发布':'未发布'
 const counts={全部:list.length,已发布:0,未发布:0,发布异常:0};list.forEach(d=>counts[grp(d)]++)
 const gTab=state.gTab||'全部'
 if(gTab!=='全部')list=list.filter(d=>grp(d)===gTab)
 const publishedN=base.reduce((n,d)=>n+(d.targets||[]).filter(t=>t.status==='成功').length,0)
 const failedN=base.reduce((n,d)=>n+(d.targets||[]).filter(t=>['失败','待核实'].includes(t.status)).length,0)
 const stat=cards([['全球商品（MTSKU）',base.length],['已发布店铺商品',publishedN],['未发布 / 草稿',base.filter(d=>grp(d)==='未发布').length],['发布异常目标',failedN]])
 const toolbar=`<div class="filters toolbar"><input class="q" data-q value="${esc(state.q)}" placeholder="搜索全球商品名 / SKU / global_item_id / 草稿ID">${selectFilter('fSite','站点',[...new Set(stores.map(s=>s.code))].map(c=>[c,c]))}${selectFilter('fShop','店铺',stores.map(s=>[s.i,s.name]))}${(state.q||state.fSite||state.fShop||gTab!=='全部')?btn('清空筛选','clearFilters'):''}</div>`
 const gTabs=`<div class="filters">${['全部','已发布','未发布','发布异常'].map(k=>`<button data-act="gTab" data-key="${k}" class="${gTab===k?'active':''}">${k} <small>${counts[k]}</small></button>`).join('')}</div>`
 const rows=list.map(d=>{
  const prices=[...new Set(d.models.map(m=>m.price))]
  const okT=(d.targets||[]).filter(t=>t.status==='成功'&&t.itemId)
  const preview=okT.slice(0,2).map(t=>{const s=stores[t.shopIdx],si=getShopItem(t.shopIdx,t.itemId);if(!s||!si)return '';const cur=siteCurrency[s.code],ps=[...new Set(si.models.map(m=>m.price))];return `${s.code} ${fmtCur(Math.min(...ps),cur)}`}).filter(Boolean).join(' · ')
  const priceTxt=`${fmtCur(Math.min(...prices),'CNY')}${prices.length>1?' – '+fmtCur(Math.max(...prices),'CNY'):''} <small>CNY</small>${preview?`<br><small class="muted">${preview}${okT.length>2?' …':''}</small>`:''}`
  const chips=(d.targets||[]).map(t=>{
   const s=stores[t.shopIdx];if(!s)return ''
   const si=t.itemId?getShopItem(t.shopIdx,t.itemId):null
   const st=si?shopItemState(si):(t.taskId?t.status:(draftComplete(d)?'待发布':'编辑中'))
   const cls=st==='在售'?'ok':['下架','售罄','待发布','编辑中'].includes(st)?'warn':['失败','待核实'].includes(st)?'bad':''
   return `<span class="pubChip ${cls}" title="${esc(s.name)}${t.itemId?' · item_id '+t.itemId:''}${t.failReason?' · '+esc(t.failReason):''}">${s.code} · ${esc(st)}${t.failReason?' ⚠':''}</span>`
  }).join('')||'<span class="muted">未发布</span>'
  const canPub=draftComplete(d)&&eligibleTargets(d).some(o=>!o.disabled&&!shopPriceIssue(d,o.s))
  return [`<div class="prodCell"><span class="thumb ${d.images&&d.images.length?'has':'no'}">${icon(products[d.sourceProduct]?.icon||'Box',16)}</span><div><b>${esc(d.name)}</b><br><small>${d.globalItemId} · 草稿 ${d.id}</small><br><small>${esc(d.categoryName||'—')}</small><br><small class="ownLine">${esc(d.owner||'')} · merchant ${d.merchantId}</small></div></div>`,
   `<b>${d.models.length}</b> 个 SKU<br><small>库存 ${sum(d.models.map(m=>gTotal(m)))}（各仓合计）· 一个全球商品</small>`,
   priceTxt,`<div class="pubChips">${chips}</div>${okT.length?`<small class="muted">已发 ${okT.length} 个站点</small>`:''}`,stateTag(draftState(d)),d.updatedAt,
   `<div class="rowActions"><div class="raTop">${btn('管理','globalView',d.id,'primary')}${d.models.length?btn('改库存','globalStock',d.id):''}</div><div class="raSub">${btn('编辑','draftEdit',d.id)}<span class="dot">·</span>${canPub?btn('发布','draftPublish',d.id):(draftComplete(d)?'':'<span class="danger">待完善</span>')}${canPub||!draftComplete(d)?'<span class="dot">·</span>':''}${btn('删除','globalDelete',d.id)}</div></div>`]
 })
 return stat+toolbar+gTabs+(rows.length?panel(['全球商品 / 类目 / merchant','SKU · 库存','全球价 → 站点价','已发布站点（每站点限 1 家）','状态','更新时间','操作'],rows):empty('当前范围暂无全球商品。'+link('商品管理/采集箱','前往采集箱发布')))
}
function shopProductsHtmlWrap(){
 const tab=state.tab==='全球商品'?'全球商品':'店铺商品'
 const shopAll=db.shopItems.filter(si=>scoped().some(s=>s.i===si.shopIdx))
 const globalAll=db.drafts.filter(d=>d.type==='global'&&d.globalItemId&&draftInScope(d))
 const tabBar=`<div class="filters">${[['店铺商品',shopAll.length],['全球商品',globalAll.length]].map(([t,n])=>`<button data-tab="${t}" class="${tab===t?'active':''}">${t} <small>${n}</small></button>`).join('')}</div>`
 const tools=btn('字段权限与 API 矩阵','fieldPerm')+link('商品管理/采集箱','从采集箱发布')+btn('＋ 新建商品','onlineNew','','primary')
 const head=title('在线商品','店铺商品（MPSKU）与全球商品（MTSKU）· 已升级 CNSC 走 GlobalProduct 链路，未升级 / 本土 / SIP 走 Product 链路',tools)
 return head+tabBar+(tab==='全球商品'?globalProductsHtml(globalAll):shopProductsHtml(shopAll))
}
function onlineView(){return shopProductsHtmlWrap()}
// ================= 模板管理：商品模板 / 尺码表模板（平台同步 · 只读）/ 物流模板 / 定价模板 =================
const draftShop=d=>d.type==='standard'?(d.shopIdx!=null?stores[d.shopIdx]:null):(stores[(d.targets||[])[0]?.shopIdx]||null)
// 尺码表模板的归属键：本土店按店铺；已升级 CNSC 跨境店按 merchant（CBSC 模板在该 merchant 下所有已升级店铺共用）
const scOwnerKey=shopIdx=>{const s=stores[shopIdx];return s&&s.type!=='本土店'&&s.mode==='global'&&s.upgraded?'merchant:'+s.merchantId:'shop:'+shopIdx}
// 草稿可选的平台模板尺码表：全球商品取该 merchant 的 CBSC 模板；普通商品取本店模板
function scTemplatesFor(d,catId){
 const s=draftShop(d);if(!s||!scCanUseTemplate(s))return []
 const list=d.type==='global'?db.sizeCharts.filter(x=>stores[x.shopIdx]?.merchantId===d.merchantId):db.sizeCharts.filter(x=>x.shopIdx===s.i)
 return list.filter(x=>!catId||x.categoryId===catId)
}
// 草稿当前生效的尺码表：草稿里显式选的 size_chart_info，或该类目默认模板（size_chart_id）
function effectiveSizeChart(d){
 const sc=d.sizeChart
 if(sc&&((sc.type==='image'&&sc.imageId)||(sc.type==='template'&&sc.sizeChartId)))return sc
 const s=draftShop(d)
 if(!s||!scCanUseTemplate(s)||!d.categoryId)return null
 const t=scTemplatesFor(d,d.categoryId).find(x=>x.isDefault)
 return t?{type:'template',templateId:t.id,sizeChartId:t.sizeChartId,name:t.name,auto:true}:null
}
// 编辑表单「销售资料 → 尺码表」：仅当类目在 size_chart_limit 支持范围内才出现。
// 本土店 / 已升级 CNSC 的跨境店（含全球商品，模板在 CBSC 创建）可选平台模板 size_chart_id；未升级跨境店只能选图片 size_chart
function sizeChartFieldHTML(d){
 if(!d.categoryId)return ''
 const s=draftShop(d),lim=sizeChartLimit(d.categoryId,s)
 if(!lim.supported)return ''
 const cur=effectiveSizeChart(d)
 const curVal=cur?(cur.type==='template'?'tpl:'+cur.templateId:'img:'+cur.imageId):''
 const tpls=lim.template?scTemplatesFor(d,d.categoryId):[]
 const imgs=mediaAssets.filter(a=>a.type==='image')
 const tplLabel=d.type==='global'?'CBSC 模板尺码表（size_chart_id · merchant '+esc(d.merchantId||'')+'）':(s&&s.type==='本土店'?'平台模板尺码表（size_chart_id · 本店）':'CBSC 模板尺码表（size_chart_id · 已升级 CNSC）')
 const tplOpts=lim.template?`<optgroup label="${tplLabel}">${tpls.length?tpls.map(x=>`<option value="tpl:${x.id}" ${curVal==='tpl:'+x.id?'selected':''}>${esc(x.name)} · size_chart_id ${x.sizeChartId}${x.isDefault?'（类目默认）':''}</option>`).join(''):'<option value="" disabled>该类目暂无平台模板（需先在卖家中心 / CBSC 创建）</option>'}</optgroup>`:''
 const imgOpts=`<optgroup label="图片尺码表（size_chart · image_id · 所有店铺可用）">${imgs.map(a=>`<option value="img:${a.id}" ${curVal==='img:'+a.id?'selected':''}>图片：${esc(a.name)}（${esc(a.lib)}）</option>`).join('')}</optgroup>`
 const hint=lim.template
  ?(d.type==='global'||(s&&s.type!=='本土店')?'跨境店（已升级 CNSC，走 global_product）：可选 CBSC 平台模板尺码表（写 size_chart_id，类目默认会自动带出）或图片尺码表（写 size_chart）；模板需提前在 CBSC 创建。':'本店为本土店：可选平台模板尺码表（写 size_chart_id，类目默认会自动带出）或图片尺码表（写 size_chart）；两者都填时平台只保留模板尺码表。')
  :'本店未升级 CNSC（走 product.add_item）：官方 product.add_item 文档 size_chart_id 仅本土店可设，请用图片尺码表 size_chart（image_id）。'
 return `<div class="fld" id="scFld"><span class="fLbl">尺码表 <span class="fCnt">size_chart_info${lim.mandatory?' · 该类目必填 size_chart_mandatory=true':' · 选填 size_chart_mandatory=false'}</span></span>
  <select id="dSizeChart"><option value="">不使用尺码表${lim.mandatory?'（该类目必填，缺失无法发布）':''}</option>${tplOpts}${imgOpts}</select>
  <small class="hintTxt">${hint} 每次发布 / 保存走 add_item / update_item 的 size_chart_info，不再有单独的 update_size_chart 接口。</small></div>`
}
const scUsedBy=id=>db.drafts.filter(d=>{const e=effectiveSizeChart(d);return e&&e.type==='template'&&e.templateId===id}).length
const tplUsableDrafts=t=>db.drafts.filter(d=>!(d.targets||[]).some(x=>x.status==='成功')&&tplScopeMatch(t,d).ok).length
function tplScopeCell(t){const sc=t.scope||{};return `<b>${esc(sc.categoryId?(sc.categoryName||catPath(sc.categoryId)):'不限类目')}</b><br><small>${tplShopIdxs(t).length?tplShopIdxs(t).map(i=>esc(stores[i]?.name||i)).join('、'):'全部店铺'}</small>`}
function tplRowActions(t){return `<div class="rowActions"><div class="raTop">${t.type==='pricing'?btn('试算','tplCalc',t.id,'primary'):btn('编辑','tplEdit',t.id,'primary')}</div><div class="raSub">${t.type==='pricing'?btn('编辑','tplEdit',t.id)+'<span class="dot">·</span>':''}${btn('复制','tplCopy',t.id)}<span class="dot">·</span>${btn(t.status==='disabled'?'启用':'停用','tplToggle',t.id)}<span class="dot">·</span>${btn('删除','tplDel',t.id)}</div></div>`}
const tplPanel=(head,rows)=>'<div class="tplTbl">'+panel(head,rows)+'</div>';
function templateCenter(){
 const tab=state.tab||'商品模板'
 const tabsHtml=strip('商品模板 尺码表模板 物流模板 定价模板','商品模板')
 const tools=(tab==='商品模板'?btn('＋ 新建商品模板','tplNew','product','primary'):tab==='物流模板'?btn('＋ 新建物流模板','tplNew','logistics','primary'):tab==='定价模板'?btn('＋ 新建定价模板','tplNew','pricing','primary'):btn('同步平台尺码表','scSync','','primary'))+btn('字段权限与 API 矩阵','fieldPerm')
 const nP=db.templates.filter(t=>t.type==='product').length,nL=db.templates.filter(t=>t.type==='logistics').length,nR=db.templates.filter(t=>t.type==='pricing').length,nS=db.sizeCharts.filter(x=>scoped().some(s=>s.i===x.shopIdx)).length
 const stats=`<div class="stats"><div class="card stat"><small>商品模板（本地）</small><strong>${nP}</strong></div><div class="card stat"><small>尺码表模板（平台同步）</small><strong>${nS}</strong></div><div class="card stat"><small>物流模板（本地）</small><strong>${nL}</strong></div><div class="card stat"><small>定价模板（本地）</small><strong>${nR}</strong></div></div>`
 const head=title('模板管理','两类资产：本地模板（商品 / 物流 / 定价，套用后写回草稿字段）与平台尺码表模板（卖家中心创建，global_product.get_size_chart_list 只读同步）。模板只作用于草稿，不回写已发布商品。',tools)
 return head+stats+tabsHtml+(tab==='尺码表模板'?sizeChartsTab():tplListTab(tab==='物流模板'?'logistics':tab==='定价模板'?'pricing':'product'))
}
function tplSearchBar(extra=''){
 return `<div class="filters toolbar"><input class="q" data-tplq value="${esc(state.fTplQ||'')}" placeholder="搜索模板名称 / ID / 适用类目">${extra}${(state.fTplQ||state.fTplState||state.fTplShop)?btn('清空筛选','clearTplFilter'):''}</div>`
}
function tplListTab(type){
 const all=db.templates.filter(t=>t.type===type)
 let list=all.slice()
 if(state.fTplState)list=list.filter(t=>(t.status||'active')===state.fTplState)
 if(state.fTplQ){const q=state.fTplQ.toLowerCase();list=list.filter(t=>(t.name+t.id+(t.scope?.categoryName||'')+tplSummary(t)).toLowerCase().includes(q))}
 const filter=`<select aria-label="模板状态" data-filter="fTplState"><option value="">全部状态</option><option value="active" ${state.fTplState==='active'?'selected':''}>启用中</option><option value="disabled" ${state.fTplState==='disabled'?'selected':''}>已停用</option></select>`
 const toolbar=tplSearchBar(filter+`<small>共 ${list.length} / ${all.length} 个${TPL_TYPES[type]}</small>`)
 if(type==='product'){
  const banner=`<div class="apiBanner"><b>商品模板 · 类目级商品骨架（本地模板，Shopee 无模板级 API）</b><span>新建 / 编辑与「采集箱 → 编辑商品」同一套完整字段：类目 / 标题 / 描述 / 类目属性（get_attributes）/ 品牌 / 规格 tier_variation / SKU 预设 / 重量 / 包裹尺寸 / 发货天数 / 保存状况 / 保修期 / 产地 / 货号；图片与视频属于商品实例，不写入模板。新建只要求模板名称 + 适用类目，其余不做校验。作用域 = 适用类目 × 适用店铺；套用前先展示差异预览（仅补空白 / 覆盖已填），只写草稿字段，保存仍由 add_global_item / update_global_item / product.update_item 提交。</span></div>`
  const rows=list.map(t=>[`<b>${esc(t.name)}</b><br><small>${t.id} · v${t.version||1} · <span class="tagTag">本地模板</span></small><br><small>${esc(t.updatedAt||'—')} · ${esc(userName(t.by))}</small>`,tplScopeCell(t),esc(tplSummary(t)),`${t.tier?`<span class="status">规格 ${t.tier.length} 维</span>`:'—'} ${t.attributes?`<span class="status">属性 ${Object.keys(t.attributes).length} 项</span>`:'—'}`,`${tplUsableDrafts(t)} 份`,tplStateTag(t),tplRowActions(t)])
  return banner+toolbar+(rows.length?tplPanel(['模板 / 更新','适用类目 / 店铺','字段摘要','规格 / 属性','可套用草稿','状态','操作'],rows):empty('暂无符合条件的商品模板。可在编辑商品时「存为模板」，或点右上角「＋ 新建商品模板」。'))
 }
 if(type==='logistics'){
  const banner=`<div class="apiBanner"><b>物流模板 · 本地模板（Open Platform 只有 logistics.get_channel_list / logistics.get_shipping_parameter 查渠道与运费参数，没有物流模板接口）</b><span>模板只保存商品侧运费字段：重量 weight / 包裹尺寸 dimension / 发货天数 days_to_ship。物流渠道 logistic_info 与货到付款 cod 是店铺商品（MPSKU）级参数，在「在线商品 → 店铺商品 → 编辑」里用 product.update_item 设置，模板不写。</span></div>`
  const rows=list.map(t=>[`<b>${esc(t.name)}</b><br><small>${t.id} · v${t.version||1} · <span class="tagTag">本地模板</span></small><br><small>${esc(t.updatedAt||'—')} · ${esc(userName(t.by))}</small>`,tplScopeCell(t),`${t.weight} kg · ${dimTxt(t.dim)} · ${t.daysToShip} 天发货`,`<small>${esc(t.note||'—')}</small>`,`${tplUsableDrafts(t)} 份`,tplStateTag(t),tplRowActions(t)])
  return banner+toolbar+(rows.length?tplPanel(['模板 / 更新','适用类目 / 店铺','重量 / 尺寸 / 发货天数','说明','可套用草稿','状态','操作'],rows):empty('暂无符合条件的物流模板，点右上角「＋ 新建物流模板」。'))
 }
 const banner=`<div class="apiBanner"><b>定价模板 · 本地模板（Shopee 无定价模板 API）</b><span>公式：全球价（CNY）= 采购成本 × 加价倍数（四舍五入取整或保留 2 位小数）。套用后改写草稿 SKU 的全球价；发布 / 保存时按站点汇率换算为站点币种，并通过 price_limit 校验（product.update_price / global_product.update_price）。点「试算」可按采购成本看各站点换算价与平台费用估算。</span></div>`
 const rows=list.map(t=>[`<b>${esc(t.name)}</b><br><small>${t.id} · v${t.version||1} · <span class="tagTag">本地模板</span></small><br><small>${esc(t.updatedAt||'—')} · ${esc(userName(t.by))}</small>`,tplScopeCell(t),`${tplSummary(t)}`,`<small>${esc(t.note||'—')}</small>`,`${tplUsableDrafts(t)} 份`,tplStateTag(t),tplRowActions(t)])
 return banner+toolbar+(rows.length?tplPanel(['模板 / 更新','适用范围','公式','说明','可套用草稿','状态','操作'],rows):empty('暂无符合条件的定价模板，点右上角「＋ 新建定价模板」。'))
}
function sizeChartsTab(){
 const inScopeCharts=db.sizeCharts.filter(x=>scoped().some(s=>s.i===x.shopIdx))
 let list=inScopeCharts.slice()
 if(state.fTplShop)list=list.filter(x=>x.shopIdx===+state.fTplShop)
 if(state.fTplQ){const q=state.fTplQ.toLowerCase();list=list.filter(x=>(x.name+x.categoryName+x.sizeChartId+stores[x.shopIdx].name).toLowerCase().includes(q))}
 const shopOpts=[...new Set(inScopeCharts.map(x=>x.shopIdx))].map(i=>[i,stores[i].code+' · '+stores[i].name])
 const filter=`<select aria-label="适用店铺" data-filter="fTplShop"><option value="">全部店铺</option>${shopOpts.map(([v,t])=>`<option value="${v}" ${String(state.fTplShop)===String(v)?'selected':''}>${t}</option>`).join('')}</select>`
 const banner=`<div class="apiBanner"><b>尺码表模板 · Shopee 平台侧资产（只读同步，API 不能创建）</b><span>模板需先在卖家中心 / 跨境卖家中心（CBSC）「尺码表管理」创建：全球商品与已升级店铺用 <b>global_product.get_size_chart_list(category_id)</b> / <b>get_size_chart_detail</b> 读取，未升级店铺用 <b>product.get_size_chart_list</b>。是否支持 / 必填看 <b>get_global_item_limit</b> / <b>product.get_item_limit</b> 的 size_chart_limit（support_image_size_chart / support_template_size_chart / size_chart_mandatory）。商品侧写入 add/update item 的 <b>size_chart_info</b>：本土店与已升级 CNSC 跨境店可选模板尺码表 <b>size_chart_id</b>（2025-01 起 global_product.update_global_item 文档写明跨境店可用，模板需先在 CBSC 创建）；未升级店铺按 product.add_item 文档仅支持图片 <b>size_chart</b>（image_id）；都填只保留模板。</span></div>`
 const stat=`<div class="stats"><div class="card stat"><small>平台模板（当前范围）</small><strong>${inScopeCharts.length}</strong></div><div class="card stat"><small>已设类目默认</small><strong>${inScopeCharts.filter(x=>x.isDefault).length}</strong></div><div class="card stat"><small>已被草稿引用</small><strong>${inScopeCharts.reduce((n,x)=>n+scUsedBy(x.id),0)}</strong></div><div class="card stat"><small>可用模板尺码表的店铺</small><strong>${stores.filter(s=>scCanUseTemplate(s)&&scoped().includes(s)).length}</strong></div></div>`
 const toolbar=tplSearchBar(filter+`<small>共 ${list.length} / ${inScopeCharts.length} 个平台模板 · 同步时间 ${esc(Object.values(db.scSync||{})[0]?.at||list[0]?.syncedAt||'—')}</small>`)
 const rows=list.map(x=>{
  const s=stores[x.shopIdx],lim=sizeChartLimit(x.categoryId,s),canTpl=lim.template
  const src=s.type==='本土店'?'Seller Center':'CBSC'
  return [`<b>${esc(x.name)}</b><br><small>size_chart_id ${x.sizeChartId} · <span class="tagTag">平台同步</span></small><br><small>同步 ${esc((x.syncedAt||'—').slice(5,16))}</small>`,`${storeLabel(s)}<small>${s.code} · ${esc(s.type)}${s.upgraded?' · 已升级 CNSC':' · 未升级'}${s.merchantId?' · merchant '+s.merchantId:' · shop '+s.shopId}</small>`,`${esc(x.categoryName)}<br><small>category_id ${x.categoryId} · ${lim.mandatory?'<b class="danger">尺码表必填（size_chart_mandatory=true）</b>':'选填（size_chart_mandatory=false）'} · 来源 ${src}</small>`,`${esc((x.metrics||[]).join(' / '))}（${esc(x.unit)}）<br><small>${x.rows.length} 个尺码行</small>`,canTpl?(x.isDefault?'<span class="status">类目默认</span>':'<span class="muted">—</span>'):'<small class="muted">未升级店铺仅支持图片 size_chart</small>',`${scUsedBy(x.id)} 份`,`<div class="rowActions"><div class="raTop">${btn('查看','scView',x.id,'primary')}</div><div class="raSub">${canTpl?(x.isDefault?btn('取消默认','scDefault',x.id):btn('设为类目默认','scDefault',x.id)):'<span class="muted">改用图片 size_chart</span>'}</div></div>`]
 })
 return stat+banner+toolbar+(rows.length?tplPanel(['尺码表模板 / 同步时间','站点 / 店铺','类目 · 是否必填','度量项 · 尺码行','类目默认 / 被引用','操作'],rows):empty('当前范围暂无平台尺码表模板。点右上角「同步平台尺码表」模拟调用 global_product.get_size_chart_list。'))
}
function scViewModal(id){
 const x=db.sizeCharts.find(v=>v.id===id);if(!x)return
 const s=stores[x.shopIdx],lim=sizeChartLimit(x.categoryId,s),isLocal=s.type==='本土店'
 modal('平台尺码表模板 · '+esc(x.name),
  `<div class="tlMeta"><span>size_chart_id <b>${x.sizeChartId}</b></span><span>category_id <b>${x.categoryId}</b></span><span>${esc(s.code)} · ${esc(s.name)}</span><span>单位 <b>${esc(x.unit)}</b></span></div>
   <div class="apiBanner"><b>${s.upgraded?'global_product.get_size_chart_list / get_size_chart_detail':'product.get_size_chart_list（本地店铺）'}</b><span>${s.upgraded?'调用方：merchant 级 access_token（merchant '+(s.merchantId||'')+'）；':'调用方：shop 级 access_token（shop '+(s.shopId||'')+'）；'}入参 category_id=${x.categoryId}，size_chart_id=${x.sizeChartId}。模板在卖家中心创建，API 只读。</span></div>
   <div class="wrap"><table class="skuTable"><thead><tr><th>尺码</th>${(x.metrics||[]).map(m=>`<th>${esc(m)}（${esc(x.unit)}）</th>`).join('')}</tr></thead><tbody>${x.rows.map(r=>`<tr>${r.map((c,i)=>i===0?`<td><b>${esc(c)}</b></td>`:`<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
   <p class="hintTxt">给商品设置尺码表（size_chart_info）：${lim.template?`${s.type==='本土店'?'本店为本土店':'本店已升级 CNSC（跨境，走 global_product，模板来自 CBSC）'} → 可在编辑商品「销售资料 → 尺码表」选模板（写 size_chart_id=${x.sizeChartId}），或勾选「设为类目默认」让该类目草稿自动带出。`:`本店未升级 CNSC（走 product.add_item）→ 按 product.add_item 文档 size_chart_id 仅本地店铺可设，请用图片尺码表 size_chart（image_id）；本模板仅作参考。`}类目必填（size_chart_mandatory）= ${lim.mandatory?'true，缺尺码表发布会失败':'false'}；都填时只保留模板尺码表。</p>
   <div class="actions">${lim.template&&!x.isDefault?btn('设为类目默认','scDefault',x.id,'primary'):''}${btn('关闭','draftCancel')}</div>`,true)
}
// ============ 商品模板：类目级完整商品表单（本地模板，字段与「采集箱 → 编辑商品」同源，保存不做校验） ============
let tplDraft=null
// 模板 → 伪草稿：复用采集箱编辑表单的字段组件与 readDraftForm（图片/视频/SKU 规格图不入模板）
function tplToEditing(t){
 const sc=t.scope||{}
 return {_tpl:{id:t.id||null,isNew:!!t._new,name:t.name||'',status:t.status||'active',version:t.version||1,scope:{categoryId:sc.categoryId||null,shopIdxs:[...(sc.shopIdxs||[])]}},
  id:t.id||'',type:'standard',shopIdx:null,name:t.title||'',categoryId:sc.categoryId||null,categoryName:sc.categoryName||'',brand:t.brand||'',description:t.description||'',
  attributes:JSON.parse(JSON.stringify(t.attributes||{})),tier:JSON.parse(JSON.stringify(t.tier||[])),
  models:JSON.parse(JSON.stringify((t.models&&t.models.length)?t.models:[{globalModelId:null,label:'默认',tiers:[],sku:'',price:0,stock:0,cost:0}])),
  weight:t.weight||0,dim:t.dim?{...t.dim}:null,daysToShip:t.daysToShip||0,condition:t.condition||'NEW',warranty:t.warranty??0,origin:t.origin||'',remark:t.remark||''}
}
function openTplEditor(t,isNew){
 tplDraft=null
 catPick={open:false};attrOpen=false;formScrollTop=0
 editing=tplToEditing(t)
 if(isNew)editing._tpl.isNew=true
 return openDraftForm()
}
// 商品模板表单（模板模式）：5 段 + 适用店铺；无必填校验 / 预检 / 发布按钮，底栏只有「取消 / 保存模板」
function renderTplForm(errors){
 const d=editing,t=d._tpl
 const brandOpts=[''].concat(brands.map(b=>b.name))
 const attrs=attrVisible(categoryAttrs[d.categoryId]||[],d.attributes)
 const steps=[['secBasic','基本信息','模板名称 · 类目 · 标题 · 描述'],['secAttr','商品属性','按类目展示的必填 / 选填属性'],['secSale','销售资料','品牌 · 规格 · SKU 预设'],['secShip','运费','重量 · 包裹尺寸 · 发货时间'],['secOther','其他','保存状况 · 保修期 · 产地 · 货号']]
 const shopChk=stores.map(s=>`<label class="pick"><input type="checkbox" class="tplShopChk" value="${s.i}" ${t.scope.shopIdxs.includes(s.i)?'checked':''}><span>${esc(s.name)}</span><small>${s.code} · ${esc(s.type)}${s.upgraded?' · 已升级 CNSC':' · 未升级'}${s.merchantId?' · '+s.merchantId:''}</small></label>`).join('')
 const html=`<div class="dfHead">
   <div class="dfTitle"><h3>${t.isNew?'新建':'编辑'} · 商品模板${t.isNew?'':'「'+esc(t.name)+'」v'+(t.version||1)}</h3><span class="dfId">${t.id||'新模板'}</span><small>类目级商品骨架 · 本地模板（Shopee 无模板级 API）· 字段与「采集箱 → 编辑商品」一致，保存不校验，套用只写草稿字段</small></div>
   <button class="dfClose" data-action="close" aria-label="关闭">${icon('X',18)}</button>
  </div>
  <div class="dfBody">
   <nav class="dfSteps">${steps.map((s,i)=>`<button type="button" class="dfStep ${i===0?'on':''}" data-act="formStep" data-key="${s[0]}"><i>${i+1}</i><div><b>${s[1]}</b><small>${s[2]}</small></div></button>`).join('')}
    <div class="dfStepNote">${icon('Layers',15)}<span>模板只保存商品字段骨架：类目 / 标题 / 描述 / 类目属性 / 品牌 / 规格 / SKU 预设 / 重量 / 包裹尺寸 / 发货天数 / 保存状况 / 保修期 / 产地 / 货号；图片与视频属于商品实例资源，不写入模板。</span></div>
   </nav>
   <div class="dfMain">
    ${errors&&errors.length?`<div class="formErr"><b>请先修正以下问题：</b><ul>${errors.map(e=>`<li>${esc(e)}</li>`).join('')}</ul></div>`:''}
    <div class="apiBanner"><b>商品模板 · 类目级商品骨架（本地模板，保存不调用 Shopee API）</b><span>作用域 = 适用类目 × 适用店铺；套用前先看差异预览（仅补空白 / 覆盖已填），只写回本机草稿字段；真正提交仍走 <b>global_product.add_global_item / update_global_item / product.update_item</b>。</span></div>
    <section class="dfSec" id="secBasic">
     <div class="dfSecHead"><span class="dfNo">1</span><div><h4>基本信息</h4><small>模板名称 / 适用类目 / 商品名称 / 商品描述；类目决定下方属性与规格维度</small></div></div>
     <div class="fGrid">
      <div class="fld"><span class="fLbl">模板名称 <em>*</em></span><input id="tplName" maxlength="40" value="${esc(t.name)}" placeholder="如 蓝牙耳机 · 跨境标准模板"></div>
      <div class="fld catFld"><span class="fLbl">适用类目 <em>*</em><span class="fCnt">category_id</span></span>${catPickerHTML(d.categoryId)}</div>
      <div class="fld fFull"><span class="fLbl">商品名称 <span class="fCnt">参考预填 · 套用时按覆盖模式写入草稿标题 · ≤120</span></span><input id="dName" maxlength="120" value="${esc(d.name||'')}" placeholder="可留空；如 POD 定制保温杯 450ml"></div>
      <div class="fld fFull"><span class="fLbl">商品描述 <span class="fCnt">参考预填 · 套用时按覆盖模式写入草稿描述 · ≤3000</span></span><textarea id="dDesc" maxlength="3000" rows="4" placeholder="商品卖点、规格参数、包装清单、售后说明">${esc(d.description||'')}</textarea></div>
      <div class="fld fFull"><span class="fLbl">商品图片 / 商品视频 <span class="fCnt">商品实例资源 · 不写入模板</span></span><div class="tplNoMedia">图片（media.upload_image → image_id）与视频（media.upload_video → video_id）属于每个商品自己的素材，模板不保存也不套用；套用后在商品编辑页自行上传。</div></div>
     </div>
    </section>
    <section class="dfSec" id="secAttr">
     <div class="dfSecHead"><span class="dfNo">2</span><div><h4>商品属性</h4><small>属性随叶子类目不同而不同（get_attributes）；带 * 为平台必填，但模板保存不做校验，仅作为套用到同类目草稿时的预设值</small></div></div>
     ${d.categoryId?attrsHTML(d,attrs,attrOpen):'<p class="hintTxt">请先在上方选择叶子类目，选定后自动加载该类目的属性。</p>'}
    </section>
    <section class="dfSec" id="secSale">
     <div class="dfSecHead"><span class="dfNo">3</span><div><h4>销售资料</h4><small>品牌 / 规格 tier_variation / SKU 预设；套用后写回同类目草稿，SKU 价格与库存可在草稿中再改</small></div></div>
     <div class="fGrid">
      <div class="fld"><span class="fLbl">品牌<span class="fCnt">brand_id</span></span><select id="dBrand">${brandOpts.map(b=>{const bd=brands.find(x=>x.name===b);return `<option value="${esc(b)}" ${d.brand===b?'selected':''}>${esc(b||'未选择')}${bd?'（brand_id '+bd.id+'）':''}</option>`}).join('')}</select></div>
     </div>
     ${tierHTML(d)}
     ${modelsHTML(d)}
    </section>
    <section class="dfSec" id="secShip">
     <div class="dfSecHead"><span class="dfNo">4</span><div><h4>运费</h4><small>重量 weight / 包裹尺寸 dimension / 发货天数 days_to_ship</small></div></div>
     <div class="fGrid f3">
      <div class="fld"><span class="fLbl">重量</span><div class="unitIn"><input id="dWeight" type="number" min="0" step="0.01" value="${d.weight||''}" placeholder="如 0.35"><span>kg</span></div></div>
      <div class="fld"><span class="fLbl">发货时间<span class="fCnt">days_to_ship</span></span><div class="shipDays"><span>我需要</span><input id="dDays" type="number" min="1" max="10" step="1" value="${d.daysToShip||''}"><span>出货天数（1–10）</span></div></div>
     </div>
     <div class="fld" style="margin-top:16px"><span class="fLbl">包裹尺寸大小 <span class="fCnt">宽 × 长 × 高（cm）· 选填</span></span>
      <div class="dimRow">
       <div class="unitIn"><input id="dW" type="number" min="0" step="1" value="${d.dim?.w||''}" placeholder="宽"><span>cm</span></div><b>×</b>
       <div class="unitIn"><input id="dL" type="number" min="0" step="1" value="${d.dim?.l||''}" placeholder="长"><span>cm</span></div><b>×</b>
       <div class="unitIn"><input id="dH" type="number" min="0" step="1" value="${d.dim?.h||''}" placeholder="高"><span>cm</span></div>
      </div>
     </div>
    </section>
    <section class="dfSec" id="secOther">
     <div class="dfSecHead"><span class="dfNo">5</span><div><h4>其他</h4><small>商品保存状况 condition / 保修期 warranty / 产地 origin / 货号 item_sku 前缀（选填）</small></div></div>
     <div class="fGrid">
      <div class="fld"><span class="fLbl">商品保存状况</span><select id="dCond">${[['NEW','全新'],['USED','二手']].map(([v,l])=>`<option value="${v}" ${d.condition===v?'selected':''}>${l}</option>`).join('')}</select></div>
      <div class="fld"><span class="fLbl">保修期</span><div class="unitIn"><input id="dWarranty" type="number" min="0" step="1" value="${d.warranty??''}" placeholder="如 12"><span>个月</span></div></div>
      <div class="fld"><span class="fLbl">产地</span><input id="dOrigin" value="${esc(d.origin||'')}" placeholder="如 中国"></div>
      <div class="fld"><span class="fLbl">全球商品货号 <span class="fCnt">选填 · 内部可见</span></span><input id="dRemark" value="${esc(d.remark||'')}" placeholder="如 HX-EAR-001"></div>
     </div>
    </section>
    <section class="dfSec" id="secScope">
     <div class="dfSecHead"><span class="dfNo">6</span><div><h4>适用店铺</h4><small>不勾选 = 全部店铺；勾选后只有这些店铺的草稿可套用（草稿目标店铺需命中其一）</small></div></div>
     <div class="pickGroup">${shopChk}</div>
    </section>
   </div>
  </div>
  <div class="dfFoot">
   <div class="dfPfSum"><span class="pfChip plain">本地模板 · 保存不校验 · 套用只写草稿字段</span></div>
   <div class="actions">${btn('取消','tplEditCancel')}<button class="primary" data-act="tplFormSave">保存模板</button></div>
  </div>`
 openFormDlg(html)
}
// 保存商品模板：只要求模板名称与类目（模板身份），其余字段不做校验
function saveTplForm(){
 const t=editing&&editing._tpl;if(!t)return
 const nm=(dialog.querySelector('#tplName')?.value||'').trim()
 const errs=[]
 if(!nm)errs.push('模板名称（必填）')
 if(!$('#dCat')||!$('#dCat').value)errs.push('适用类目（商品模板按类目定义，必填）')
 if(errs.length)return openDraftForm(errs)
 readDraftForm()
 const shopIdxs=[...dialog.querySelectorAll('.tplShopChk:checked')].map(el=>+el.value)
 const tiers=(editing.tier||[]).filter(x=>x.name&&x.options&&x.options.length)
 const attrs=Object.keys(editing.attributes||{}).length?editing.attributes:null
 const isNew=!!t.isNew
 const rec=isNew?{id:t.id,type:'product',status:t.status||'active',version:1}:db.templates.find(x=>x.id===t.id)
 if(!rec)return
 Object.assign(rec,{name:nm,scope:{categoryId:editing.categoryId,categoryName:catPath(editing.categoryId),shopIdxs},
  title:(editing.name||'').trim(),description:(editing.description||'').trim(),brand:editing.brand==='未选择'?'':editing.brand,
  weight:+editing.weight||0,dim:{l:+editing.dim?.l||0,w:+editing.dim?.w||0,h:+editing.dim?.h||0},daysToShip:+editing.daysToShip||0,
  condition:editing.condition||'NEW',warranty:+editing.warranty||0,origin:(editing.origin||'').trim(),remark:(editing.remark||'').trim(),
  attributes:attrs,tier:tiers.length?tiers:null,models:JSON.parse(JSON.stringify(editing.models||[])),
  updatedAt:nowStr(),by:state.user})
 if(!isNew)rec.version=(rec.version||0)+1
 delete rec._new
 if(isNew)db.templates.unshift(rec)
 tplDraft=null;editing=null;dialog.close()
 log(shopIdxs[0]??(scoped()[0]?.i??0),'保存商品模板「'+nm+'」v'+rec.version+'（'+catPath(rec.scope.categoryId)+' · 本地模板）')
 save();notify('已保存商品模板「'+nm+'」v'+rec.version);return render()
}
// 模板编辑器（新建 / 编辑）：名称、适用类目、适用店铺 + 该类型字段
function tplEditor(t,isNew){
 const ty=t.type
 const catSel=`<select id="tplCat"><option value="">不限类目（任意类目通用）</option>${catLeaves().map(c=>`<option value="${c.id}" ${t.scope?.categoryId===c.id?'selected':''}>${esc(c.path)}（${c.id}）</option>`).join('')}</select>`
 const shopChk=stores.map(s=>`<label class="pick"><input type="checkbox" class="tplShopChk" value="${s.i}" ${tplShopIdxs(t).includes(s.i)?'checked':''}><span>${esc(s.name)}</span><small>${s.code} · ${esc(s.type)}${s.upgraded?' · 已升级 CNSC':''}${s.merchantId?' · '+s.merchantId:''}</small></label>`).join('')
 let fields=''
 if(ty==='product'){
  fields=`<label>品牌<input id="tplBrand" value="${esc(t.brand||'')}" placeholder="如 Tengo" list="tplBrandList"><datalist id="tplBrandList">${brands.map(b=>`<option value="${esc(b.name)}">`).join('')}</datalist></label>
  <label>重量（kg · 0–100）<input id="tplWeight" type="number" min="0.01" max="100" step="0.01" value="${t.weight||''}"></label>
  <label>发货天数（1–10）<input id="tplDays" type="number" min="1" max="10" step="1" value="${t.daysToShip||''}"></label>
  <label>保存状况<select id="tplCond">${[['NEW','全新'],['USED','二手']].map(([v,l])=>`<option value="${v}" ${t.condition===v?'selected':''}>${l}</option>`).join('')}</select></label>
  <label>保修期（月 · 0–1200）<input id="tplWarranty" type="number" min="0" max="1200" step="1" value="${t.warranty??0}"></label>
  <label>产地<input id="tplOrigin" value="${esc(t.origin||'')}"></label>
  <label>包装宽（cm）<input id="tplDimW" type="number" min="1" max="200" step="1" value="${t.dim?.w||''}"></label>
  <label>包装长（cm）<input id="tplDimL" type="number" min="1" max="200" step="1" value="${t.dim?.l||''}"></label>
  <label>包装高（cm）<input id="tplDimH" type="number" min="1" max="200" step="1" value="${t.dim?.h||''}"></label>
  ${(t.tier||t.attributes)?`<label class="chk full"><input type="checkbox" id="tplKeepCat" checked><span>保留类目${t.attributes?'属性 '+Object.keys(t.attributes).length+' 项':''}${t.tier?'与规格 '+t.tier.map(x=>esc(x.name)).join(' / '):''}（仅在草稿类目与模板类目一致时套用）</span></label>`:''}`
 }else if(ty==='logistics'){
  fields=`<label>重量（kg · 0–100）<input id="tplWeight" type="number" min="0.01" max="100" step="0.01" value="${t.weight||''}"></label>
  <label>发货天数（1–10）<input id="tplDays" type="number" min="1" max="10" step="1" value="${t.daysToShip||''}"></label>
  <label>包装宽（cm）<input id="tplDimW" type="number" min="1" max="200" step="1" value="${t.dim?.w||''}"></label>
  <label>包装长（cm）<input id="tplDimL" type="number" min="1" max="200" step="1" value="${t.dim?.l||''}"></label>
  <label>包装高（cm）<input id="tplDimH" type="number" min="1" max="200" step="1" value="${t.dim?.h||''}"></label>
  <label class="full">说明（仅内部可见）<input id="tplNote" maxlength="80" value="${esc(t.note||'')}" placeholder="如 轻小件 ≤0.5kg"></label>`
 }else{
  const num=(v,d)=>v==null||v===''?d:v
  fields=`<div class="full"><div class="subHead">成本项（CNY）</div><div class="fGrid f4">
    <label>采购成本默认<input id="tplCost" type="number" min="0" step="0.01" value="${t.cost||''}" placeholder="0 = 取 SKU 成本"></label>
    <label>国内运费<input id="tplDomShip" type="number" min="0" step="0.01" value="${num(t.domesticShip,'')}" placeholder="如 2"></label>
    <label>包装耗材<input id="tplPack" type="number" min="0" step="0.01" value="${num(t.packaging,'')}" placeholder="如 1"></label>
    <label>头程 / 跨境藏价<input id="tplFirstLeg" type="number" min="0" step="0.01" value="${num(t.firstLeg,'')}" placeholder="如 0"></label>
   </div></div>
   <div class="full"><div class="subHead">平台费用率（%）· 默认取演示费率，可按店铺实际覆盖</div><div class="fGrid f4">
    <label>平台佣金 %<input id="tplComm" type="number" min="0" max="90" step="0.1" value="${num(t.commissionPct,12)}"></label>
    <label>交易手续费 %<input id="tplTxn" type="number" min="0" max="90" step="0.1" value="${num(t.txnPct,2)}"></label>
    <label>服务费 %<input id="tplSvc" type="number" min="0" max="90" step="0.1" value="${num(t.servicePct,2.5)}"></label>
    <label>广告 / 营销预留 %<input id="tplAds" type="number" min="0" max="90" step="0.1" value="${num(t.adsPct,0)}"></label>
   </div></div>
   <div class="full"><div class="subHead">利润与取整</div><div class="fGrid f4">
    <label>利润方式<select id="tplProfitMode"><option value="margin" ${t.profitMode!=='amount'?'selected':''}>目标毛利率 %</option><option value="amount" ${t.profitMode==='amount'?'selected':''}>目标利润额 ¥</option></select></label>
    <label>目标值<input id="tplProfitVal" type="number" min="0" step="0.1" value="${num(t.profitVal,'')}" placeholder="如 20"></label>
    <label>折扣 / 活动预留 %<input id="tplDisc" type="number" min="0" max="90" step="0.1" value="${num(t.discountPct,0)}"></label>
    <label>取整方式<select id="tplRound">${[['2','保留 2 位小数'],['int','四舍五入取整'],['.99','尾数 .99'],['.90','尾数 .90']].map(([v,l])=>`<option value="${v}" ${(t.round||'2')===v?'selected':''}>${l}</option>`).join('')}</select></label>
   </div></div>
   <label class="full">公式预览：<b>${tplSummary(t)}</b></label>
   <label class="full">说明（仅内部可见）<input id="tplNote" maxlength="80" value="${esc(t.note||'')}" placeholder="如 数码小件通用定价"></label>`
 }
 modal((isNew?'新建':'编辑')+' · '+TPL_TYPES[ty]+(isNew?'':`「${esc(t.name)}」v${t.version||1}`),
  `${isNew&&ty==='product'?`<p class="hintTxt">新建商品模板保存通用字段与作用域；要带类目属性 / 规格，请在编辑商品时点「存为模板」。</p>`:''}
   <div class="fGrid f3">
    <label class="full">模板名称<input id="tplName" maxlength="40" value="${esc(t.name||'')}" placeholder="如 数码小件 · 标准跨境模板"></label>
    ${ty!=='pricing'?`<label class="full">适用类目${ty==='product'?'（草稿类目须命中才可套用；属性 / 规格仅同类目生效）':'（草稿类目须命中才可套用）'}${catSel}</label>`:''}
    ${fields}
   </div>
   <h4 class="formSec">适用店铺 <small>（不勾选 = 全部店铺；勾选后仅这些店铺的草稿可套用）</small></h4>
   <div class="pickGroup">${shopChk}</div>
   <div class="actions">${btn('取消','tplEditCancel')}<button class="primary" data-act="tplEditSave" data-key="${t.id}">保存模板</button></div>`,true)
}
function pricingCalcHTML(t,cost){
 cost=+cost||0
 const fm=pricingFormula(t),cny=fm.calc(cost)
 if(!fm.valid)return '<div class="tlMeta"><span class="danger">定价模板参数无效：费率和 + 目标毛利 / 折扣预留需小于 95%（或加价倍数需大于 0），请先编辑模板。</span></div>'
 const rows=stores.map(s=>{
  const cur=siteCurrency[s.code],p=cnyToLocal(cny,s.code),ok=p>=s.priceLimit[0]&&p<=s.priceLimit[1]
  const meta=siteMeta[s.code]||{comm:.12},fee=p*(meta.comm+platformRates.txn+platformRates.service)
  return [`${s.code} · ${esc(s.name)}`,fmtCur(p,cur),fmtCur(fee,cur)+(cost>0?`<small>（采购 ¥${cost.toFixed(2)}）</small>`:''),ok?'<span class="status">在 price_limit 内</span>':`<span class="status warn">超出 price_limit（${fmtPriceRange(s)}）</span>`]
 })
 return `<div class="tlMeta"><span>采购成本 <b>¥${cost.toFixed(2)}</b></span><span>全球价（CNY） <b>¥${cny}</b></span><span>公式 ${esc(fm.desc)}</span></div>${table(['站点 / 店铺','换算售价','平台费用估算（佣金 + 交易 2% + 服务 2.5%）','price_limit 校验'],rows)}`
}
function pricingCalcModal(id){
 const t=db.templates.find(x=>x.id===id);if(!t)return
 modal('定价试算 · '+esc(t.name),
  `<p><small>本地模板，不调用 Shopee 接口；套用后改写草稿 SKU 的全球价（CNY）。公式与费率取自模板设置；站点价 = 全球价 × 固定演示汇率（demo 仅作参考，实际以 Shopee 结算为准）。</small></p>
   <label>采购成本（CNY）<input id="calcCost" type="number" min="0" step="0.01" data-calc="${t.id}" value="${products[0]?.cost||30}"></label>
   <div id="calcOut">${pricingCalcHTML(t,products[0]?.cost||30)}</div>
   <p class="hintTxt">平台费用按站点费率估算（siteMeta 佣金 + platformRates 交易 / 服务费），仅作定价参考；实际利润以财务模块核销为准。</p>
   <div class="actions">${btn('关闭','draftCancel')}</div>`,true)
}
// —— 采集箱 / 在线商品 / 发布记录 / 模板管理 路由 ——
function merchandise(name){
 if(name==='采集箱')return draftBoxView()
 if(name==='发布记录'){
  const tab=state.tab||'全部'
  let list=db.publishTasks.filter(t=>scoped().some(s=>s.i===t.shopIdx))
  if(tab==='处理中')list=list.filter(t=>['待发布','发布中'].includes(t.status))
  else if(tab!=='全部')list=list.filter(t=>t.status===tab)
  const q=(state.q||'').toLowerCase()
  if(q)list=list.filter(t=>(t.taskId+t.productName+String(t.globalItemId||'')+stores[t.shopIdx].name).toLowerCase().includes(q))
  if(state.fShop)list=list.filter(t=>t.shopIdx===+state.fShop)
  list=list.slice().sort((a,b)=>String(b.updatedAt||b.createdAt||'').localeCompare(String(a.updatedAt||a.createdAt||'')))
  const rows=list.map(t=>{
   const lbl=['待发布','发布中'].includes(t.status)?'处理中':t.status
   return [t.updatedAt,`<b>${t.taskId}</b>`,`${esc(t.productName)}<br>${pipelineTag(t)}<small>${esc(t.shopType||stores[t.shopIdx]?.type||'')}</small>`,t.globalItemId||'—（普通商品 · product.add_item）',`${stores[t.shopIdx].name}<small>${t.shopRegion}</small>`,stateTag(lbl),t.failReason?`<button type="button" class="failLink" data-act="taskDetail" data-key="${t.taskId}">${esc(t.failReason)}</button>`:'—',esc(userName(t.operator)),
    `<div class="rowActions">${t.status==='待核实'?btn('重新查询结果','taskQuery',t.taskId,'primary'):t.status==='失败'?btn('重新发布','taskRetry',t.taskId,'primary'):''}${t.status==='成功'&&t.itemId?btn('查看商品','viewShopItem',t.shopIdx+':'+t.itemId):''}${btn('详情','taskDetail',t.taskId)}${getDraft(t.draftId)?btn('编辑资料','draftEdit',t.draftId):'<span class="muted">草稿已删除</span>'}</div>`]
  })
  return title('发布记录','两条发布链路：全球链路（global_item_id + create_publish_task → get_publish_task_result）与普通商品链路（product.add_item）· 失败可重新发布，待核实先重新查询','')+strip('全部 处理中 成功 失败 待核实')+
   `<div class="filters toolbar"><input class="q" data-q value="${esc(state.q)}" placeholder="搜索任务ID / 商品 / 全球商品ID">${selectFilter('fShop','店铺',stores.map(s=>[s.i,s.name]))}</div>`+
   (rows.length?panel(['时间','任务ID','商品','全球商品ID','目标店铺 / 站点','结果','失败原因','操作人','操作'],rows):empty('暂无发布任务记录。'+link('商品管理/采集箱','前往采集箱发布')))
 }
 if(name==='模板管理')return templateCenter()
 return onlineView()
}
// —— 全球商品管理面板：对已发布 MPSKU 的增（发布）/ 查（列表）/ 改（单店或全球同步）/ 删（单店或级联） ——
let gpCtx=null
function openGlobalDetail(id){
 const d=getDraft(id);if(!d)return
 gpCtx=id
 modal('全球商品 · '+esc(d.globalItemId||'未创建'),`<div data-gpdetail="${d.id}">${globalDetailHtml(d)}</div>`,true)
}
function globalDetailHtml(d){
 const pubs=(d.targets||[]).filter(t=>t.status==='成功'&&t.itemId)
 const failed=(d.targets||[]).filter(t=>['失败','待核实'].includes(t.status))
 const opts=eligibleTargets(d),can=opts.filter(o=>!o.disabled&&!shopPriceIssue(d,o.s))
 const tasks=db.publishTasks.filter(t=>t.draftId===d.id)
 const gprice=[...new Set(d.models.map(m=>m.price))]
 const gpriceTxt=fmtCur(Math.min(...gprice),'CNY')+(gprice.length>1?' – '+fmtCur(Math.max(...gprice),'CNY'):'')
 const pubRows=pubs.map(t=>{
  const s=stores[t.shopIdx],si=getShopItem(t.shopIdx,t.itemId),cur=siteCurrency[s.code]
  if(!si)return [`<b>${s.code}</b> · ${s.market}`,`item_id ${t.itemId}`,'—','—','<span class="muted">未同步</span>','—']
  const st=shopItemState(si)
  const priceLines=si.models.map(m=>{const g=globalModelOf(d,si,m),over=m.price<s.priceLimit[0]||m.price>s.priceLimit[1];return `<div class="skuMini"><b>${esc(m.label||'默认')}</b> <span class="${over?'danger':''}">${fmtCur(m.price,cur)}</span><small>${g?esc(g.globalModelId)+' → ':''}model ${m.modelId}${over?' · ⚠ 超 price_limit':''}</small></div>`}).join('')
  const stockLines=si.models.map(m=>{const g=globalModelOf(d,si,m);let vis=null,diff=false;if(g){vis=shopVisibleLocs(s,g);diff=Object.keys(vis).some(k=>vis[k]!==+(globalLocs(g)[k]??0))}const txt=vis?`${locTxt(vis)} = <b>${sumVals(vis)}</b>`:m.stock;return `<div class="skuMini"><b>${esc(m.label||'默认')}</b> <span class="${diff?'danger':''}">${txt}${diff?' · ⚠ 与全球商品该仓库存不一致，请到「改多仓库存」对齐':''}${m.ifSaleable===false?' · 不可售':''}</span>${g?`<small>${esc(g.globalModelId)}</small>`:''}</div>`}).join('')
  return [`<b>${s.code}</b> · ${s.market}<br>${storeLabel(s)}${kindTags(s)}`,
   `item_id <b>${si.itemId}</b><small>task ${t.taskId||'—'}</small>`,
   priceLines,
   stockLines,
   stateTag(st),
   `<div class="rowActions"><div class="raTop">${btn('改价','siPrice',t.shopIdx+':'+t.itemId,'primary')}${d.models.length?btn('改库存','globalStock',d.id):''}</div><div class="raSub">${btn('编辑信息','siEdit',t.shopIdx+':'+t.itemId)}<span class="dot">·</span>${btn(st==='下架'?'上架':'下架','siToggle',t.shopIdx+':'+t.itemId)}<span class="dot">·</span>${btn('删除','siDelete',t.shopIdx+':'+t.itemId)}</div></div>`]
 })
 return `<div class="tlMeta"><span>global_item_id <b>${esc(d.globalItemId||'—')}</b></span><span>草稿 <b>${d.id}</b></span><span>${esc(d.owner||'')} · merchant ${esc(d.merchantId||'—')}</span><span>${stateTag(draftState(d))}</span></div>
  <div class="gpStats">
   <div class="gpStat"><small>全球价（CNY · global_product.update_price）</small><b>${gpriceTxt}</b></div>
   <div class="gpStat"><small>SKU 数（global_model）</small><b>${d.models.length}</b></div>
   <div class="gpStat"><small>全球总库存 · 各仓合计（CNZ + 本地仓）</small><b>${sum(d.models.map(m=>gTotal(m)))}</b></div>
   <div class="gpStat"><small>已发布站点</small><b>${pubs.length} 个</b></div>
  </div>
  <p><b>${esc(d.name)}</b> <small>· ${esc(d.categoryName||'—')}</small></p>
  <div class="secHeadRow"><h4 class="formSec">各站点店铺商品（MPSKU · get_published_list）</h4>${pubs.length?btn('改全球价 / SKU','draftEdit',d.id):''}${d.models.length?btn('改库存（按仓库）','globalStock',d.id,'primary'):''}</div>
  <p class="hintTxt">改库存入口：点右上「改库存（按仓库）」，或点任一站点行操作里的「改库存」，按仓库（中国跨境仓 CNZ / 3PF 本地仓）填写后保存并同步各站点。</p>
  ${pubRows.length?`<div class="wrap"><table><thead><tr><th>站点 / 店铺 / 类型</th><th>item_id</th><th>本地售价（按 SKU）</th><th>库存（按该店绑定仓）</th><th>状态</th><th>操作</th></tr></thead><tbody>${pubRows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`:'<p class="muted">尚未发布到任何店铺。点击下方「发布到店铺」，一次可选择多个站点（每站点限 1 家）。</p>'}
  <div class="permBox"><b>SKU 价格 / 库存怎么改（全球商品视角）</b><ul>
   <li><b>改某个站点某个 SKU 的价格</b> → 点该站点行「改价」，调用 <b>product.update_price</b>（按该店 model_id、站点币种，受该店 price_limit）：只改这一个站点的这个 SKU，其他站点与全球价不变。</li>
   <li><b>改所有站点某个 SKU 的价格</b> → 点「改全球价 / SKU」编辑全球商品，改 CNY 全球价；保存时开启价格同步即调 <b>global_product.update_price</b> 按换算公式覆盖各站点，关闭则只改全球价、各店保留现价（set_sync_field）。</li>
   <li><b>库存怎么改（仍是同一个全球商品）</b> → 点「改多仓库存（按仓库）」调 <b>global_product.update_stock</b>，在<b>同一个全球商品</b>里按仓库 <b>location_id</b> 分别填库存（seller_stock 数组）：中国跨境仓 <b>CNZ</b> 所有跨境店共用；3PF 本地仓（如 <b>TH000001Z</b>）只对绑定了它的店铺可见。</li>
   <li><b>不同国家不同维护路径（如 TH 开 3PF PFF、MY/PH 只有单仓）</b> → 一个全球商品下：MY / PH 店只取 <b>CNZ</b>，库存 = CNZ；TH 暮光生活馆（PFF）绑定 CNZ + TH000001Z，库存 = CNZ + TH000001Z。改 CNZ 会影响所有店铺，改 TH000001Z 只影响 TH 这一家店 / 这一个站点——不用拆全球商品。</li>
   <li><b>出单扣哪份库存</b> → 看订单 product_location_id：返回 TH000001Z 从泰国本地仓发货，返回 CNZ 从中国跨境仓发货；TH 详情页优先展示本土仓库存，本土仓售罄后再展示跨境库存（PH 站点详情页展示本土 + 跨境总和）。</li>
   <li><b>新增 / 删除某个 SKU</b> → 只能在「改全球价 / SKU」编辑全球商品（tier_variation → add_global_model / delete_global_model），保存后同步到各站点 MPSKU（新增行自动补 model_id，删除行同步删除）。</li>
   <li><b>改标题 / 描述 / 图片 / 发货天数</b> → 点该站点「编辑信息」（product.update_item 单店覆盖）或编辑全球商品后同步；物流渠道 logistic_info / 货到付款 cod 只能单店「编辑信息」改。</li>
  </ul></div>
  ${failed.length?`<h4 class="formSec">发布异常（${failed.length}）</h4>${failed.map(t=>`<div class="between issueRow">${storeLabel(stores[t.shopIdx])} ${stateTag(t.status)}<span><small class="danger">${esc(t.failReason||'')}</small></span></div>`).join('')}`:''}
  <h4 class="formSec">可发布站点（get_publishable_shop）</h4>
  ${can.length?`<p><small>还有 ${can.length} 个站点可发布：${can.map(o=>`${o.s.code} ${esc(o.s.name)}（${fmtCur(cnyToLocal(d.models[0]?.price||0,o.s.code),siteCurrency[o.s.code])}）`).join('、')}。可一次勾选多个站点发布，每站点生成一个 publish_task。</small></p>`:`<p class="muted">当前 merchant 下没有更多可发布站点（已发布站点限 1 家，SIP 附属店 / 未授权店铺不会返回）。</p>`}
  ${tasks.length?`<h4 class="formSec">发布任务（publish_task）</h4>${table(['任务ID','站点 / 店铺','结果','时间','失败原因'],tasks.map(t=>[t.taskId,`${t.shopRegion} · ${stores[t.shopIdx].name}`,stateTag(t.status),t.updatedAt,esc(t.failReason||'—')]))}`:''}
  <div class="actions">${btn('编辑全球商品','draftEdit',d.id)}${draftComplete(d)&&can.length?btn(`发布到 ${can.length} 个可发站点`,'draftPublish',d.id,'primary'):''}${btn('删除全球商品','globalDelete',d.id)}${btn('关闭','draftCancel')}</div>`
}
// —— 在线商品：店铺商品详情 / 编辑（字段权限按商家类型区分）——
function shopRuleHtml(si,s){
 const k=shopKind(s)
 const common=`<li><b>建品</b>：product.add_item（category_id、attributes、original_price、stock、images、model_list）</li>
  <li><b>编辑</b>：product.update_item（改标题 / 描述 / 图片 / 发货天数；不含价格、库存、model）</li>
  <li><b>改价</b>：product.update_price（每次 1 个 item_id，price_list 按 model_id；受 get_item_limit 的 price_limit 约束）</li>
  <li><b>改库存</b>：product.update_stock（每次 1 个 item_id，只能改 seller_stock）</li>
  <li><b>上下架 / 删除</b>：product.unlist_item（unlist true/false）· product.delete_item</li>`
 if(k.key==='cnsc')return `<div class="permBox"><b>${k.label} · 接口与字段权限</b><ul>
  <li><b>建品</b>：只能 global_product.add_global_item → global_product.create_publish_task（不能用 product.add_item）</li>
  <li><b>库存</b>：只读。MTSKU 库存统一通过 global_product.update_stock 修改并同步到所有已发布 MPSKU；调用 product.update_stock 会报错</li>
  <li><b>价格</b>：可用 product.update_price 单店覆盖（受 price_limit 约束）；全球改价是否覆盖本店取决于 global_product.set_sync_field</li>
  <li><b>标题 / 描述 / 图片 / 发货天数 / 状态</b>：可用 product.update_item / unlist_item 单店覆盖；类目、属性、品牌、重量尺寸、成色、SKU 只能在全球商品改</li>
  <li><b>删除</b>：product.delete_item 只删当前 MPSKU，不影响全球商品；删除全球商品（global_product.delete_global_item）会级联删除本商品</li>
  </ul></div>`
 if(k.key==='sip')return `<div class="permBox"><b>${k.label} · 接口与字段权限</b><ul>${common}<li><b>SIP</b>：is_sip=true。SIP 附属店不会被 global_product.get_publishable_shop 返回；发布到 SIP 主店成功后平台自动发布到附属店，可用 global_product.get_published_list 查询</li></ul></div>`
 return `<div class="permBox"><b>${k.label} · 接口与字段权限</b><ul>${common}${s.fulfill?'<li><b>履约模式</b>：shop_fulfillment_flag='+esc(s.fulfill)+'；库存拆分 seller_stock（可改）与 shopee_stock（只读），PFF 商品返回 if_saleable</li>':''}</ul></div>`
}
function onlineShopItemDetail(key){
 const [shopIdx,itemId]=parseSiKey(key),si=getShopItem(shopIdx,itemId),s=stores[shopIdx]
 if(!si)return
 const cur=siteCurrency[s.code],st=shopItemState(si),k=shopKind(s),bad=siPriceBad(si,s)
 const rows=si.models.map(m=>[esc(m.label||'默认'),`<small>model_id ${m.modelId}</small>`,esc(m.sku),`<span class="${m.price<s.priceLimit[0]||m.price>s.priceLimit[1]?'danger':''}">${fmtCur(m.price,cur)}</span>`,stockTxt(m,s)])
 modal('店铺商品详情 · '+esc(si.name),
  `<div class="tlMeta"><span>item_id <b>${si.itemId}</b></span><span>${s.name} · ${s.code}</span><span>${k.label}</span><span>${stateTag(st)}</span><span>更新 ${esc(si.updatedAt)}</span></div>
   <p><small>${si.origin==='global'?`来源：全球商品 <b>${si.globalItemId}</b> 发布生成的店铺商品（MPSKU），是买家实际看到的商品。`:'来源：本地创建（未升级 / 本土 / SIP 店铺直接调用 product.add_item），没有对应的全球商品。'}<br>类目：${esc(si.categoryName||'—')} · 图片 ${(si.images&&si.images.length)||0} 张 · 发货 ${siDays(si)} 天 · 物流 ${esc(siLogi(si).join('、'))} · 货到付款 ${siCod(si)?'开启':'关闭'} · 价格区间 ${fmtPriceRange(s)}${bad.length?' · <span class="danger">有 '+bad.length+' 个 SKU 超出 price_limit</span>':''}${siDesc(si)?`<br>描述：${esc(siDesc(si))}`:''}</small></p>
   ${table(['规格','model','SKU','售价（'+cur+'）','库存'],rows)}
   ${shopRuleHtml(si,s)}
   <div class="actions">${btn('编辑','siEdit',key,'primary')}${btn(st==='下架'?'上架':'下架','siToggle',key)}${btn('删除','siDelete',key)}${btn('关闭','draftCancel')}</div>`,true)
}
// 单店改价：product.update_price（按 model_id，站点币种，仅影响当前店铺）
function sitePriceModal(key){
 const [shopIdx,itemId]=parseSiKey(key),si=getShopItem(shopIdx,itemId),s=stores[shopIdx],cur=siteCurrency[s.code]
 if(!si)return
 const d=si.origin==='global'?db.drafts.find(x=>x.globalItemId===si.globalItemId):null
 modal('单店改价 · '+esc(s.name)+'（'+s.code+'）',
  `<div class="tlMeta"><span>item_id <b>${si.itemId}</b></span><span>${esc(s.name)} · ${s.code}</span><span>价格区间 ${fmtPriceRange(s)}</span>${d?`<span>全球商品 <b>${esc(si.globalItemId)}</b></span>`:''}</div>
   <div class="apiBanner"><b>product.update_price</b><span>按 model_id 修改当前店铺 MPSKU 的 SKU 售价（站点币种 ${cur}）。只影响本店，不影响其他站点与全球价${d?'；若全球商品开启价格同步（set_sync_field），下次全球改价会按换算公式重新覆盖本店价格':''}。单店不能改库存（库存按仓库由 global_product.update_stock 统一维护）。</span></div>
   <div class="wrap"><table class="skuTable"><thead><tr><th>规格 / MPSKU model</th><th>SKU</th><th>售价（${cur}）</th><th>库存（只读）<br><small class="muted">该店绑定仓的库存分布</small></th></tr></thead><tbody>${si.models.map((m,i)=>{const g=globalModelOf(d,si,m);const vis=g?shopVisibleLocs(s,g):(m.locStocks||null);return `<tr><td>${esc(m.label||'默认')}<br><small>${g?`${esc(g.globalModelId)} → `:''}model_id ${m.modelId}</small></td><td>${esc(m.sku)}</td><td><input class="spPrice" type="number" min="0" step="0.01" value="${m.price}"></td><td><b>${vis?`${locTxt(vis)} = ${sumVals(vis)}`:m.stock}</b><br><small class="muted">${vis&&Object.keys(vis).length>1?'多仓合计（本地仓 + 跨境仓）':'来自全球商品该仓库存'}</small></td></tr>`}).join('')}</tbody></table></div>
   <p id="spHint" class="danger"></p>
   <div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="siPriceSave" data-key="${key}">保存本店价格</button></div>`,true)
}
// 改多仓库存：global_product.update_stock（同一个全球商品，按 global_model_id + location_id 维护 seller_stock）
function globalStockModal(id){
 const d=getDraft(id);if(!d)return
 const pubs=(d.targets||[]).filter(t=>t.status==='成功'&&t.itemId)
 const locs=merchantLocIds(d.merchantId)
 modal('改多仓库存 · '+esc(d.name),
  `<div class="tlMeta"><span>global_item_id <b>${esc(d.globalItemId||'—')}</b></span><span>草稿 ${d.id}</span><span>已发布 ${pubs.length} 个站点</span><span>仍是一个全球商品</span></div>
   <div class="apiBanner"><b>global_product.update_stock（seller_stock 按 location_id 数组）</b><span>库存维护在<b>同一个全球商品</b>上，按仓库 location 分别填写：<b>CNZ 中国跨境仓</b> 所有跨境店共用；3PF 本地仓（如 <b>TH000001Z 泰国本地仓 A</b>）只有绑定了该仓的店铺可见。${pubs.length?`当前：${pubs.map(t=>{const s=stores[t.shopIdx];return `${s.code} ${esc(s.name)} 取 ${shopLocIds(s).map(whShort).join(' + ')}`}).join('；')}。`:'已发布后各店按绑定仓取库存。'}已升级 CNSC 店铺调 product.update_stock 会报错。</span></div>
   <div class="wrap"><table class="skuTable"><thead><tr><th>规格 / global_model</th><th>SKU</th>${locs.map(l=>`<th>${esc(whShort(l))}<br><small>${l}</small></th>`).join('')}<th>各站点可见库存</th></tr></thead><tbody>${d.models.map((g,i)=>{const l=globalLocs(g),tot=gTotal(g);return `<tr><td>${esc(g.label||'默认')}<br><small>${esc(g.globalModelId||'—')}</small></td><td>${esc(g.sku||'—')}</td>${locs.map(id=>`<td><input class="gsLoc gsStock" data-gi="${i}" data-loc="${id}" type="number" min="0" step="1" value="${l[id]??0}"></td>`).join('')}<td>${pubs.map(t=>{const s=stores[t.shopIdx],vis=shopVisibleLocs(s,g),parts=Object.entries(vis).map(([k,v])=>`${whShort(k)} ${v}`).join(' + ');return `<div class="skuMini"><b>${s.code} ${esc(s.name)}</b> ${parts} = <b>${sumVals(vis)}</b></div>`}).join('')||`<div class="skuMini">合计 <b>${tot}</b></div>`}</td></tr>`}).join('')}</tbody></table></div>
   <p class="hintTxt">改「中国跨境仓 CNZ」会影响所有拿 CNZ 的店铺（MY、PH、TH 的跨境部分）；改「泰国本地仓 TH000001Z」只会影响绑定了它的 TH 暮光生活馆（PFF）。约束：MTSKU 所有仓库库存合计 ≤ 全球商品 stock limit；某 PFF 店有活动预留时，该店绑定仓库库存合计需 ≥ 预留库存。任一店出单只扣该订单履约仓（order.get_order_detail 的 product_location_id）对应的那份库存。</p>
   <p id="gsHint" class="danger"></p>
   <div class="actions">${btn('取消','draftCancel')}${gpCtx?btn('返回全球详情','globalView',gpCtx):''}<button class="primary" data-act="globalStockSave" data-key="${d.id}">保存并同步 ${pubs.length} 个站点</button></div>`,true)
}
function openShopItemEdit(key){
 const [shopIdx,itemId]=parseSiKey(key),si=getShopItem(shopIdx,itemId),s=stores[shopIdx],cur=siteCurrency[s.code]
 if(!si)return
 const locked=si.origin==='global',k=shopKind(s),st=shopItemState(si)
 const gd=locked?db.drafts.find(x=>x.globalItemId===si.globalItemId):null
 const logi=siLogi(si),cod=siCod(si)
 const stockCell=m=>locked?`<b>${m.locStocks?`${locTxt(m.locStocks)} = ${sumVals(m.locStocks)}`:m.stock}</b><br><small class="muted">锁定 · 随全球商品（按该店绑定仓）</small>`:`<input class="smStock" type="number" min="0" step="1" value="${s.fulfill&&m.sellerStock!=null?m.sellerStock:m.stock}">${s.fulfill&&m.shopeeStock!=null?`<small class="muted">本地仓 ${m.shopeeStock} 只读</small>`:''}`
 modal('编辑店铺商品 · '+esc(si.name),
  `<div class="tlMeta"><span>item_id <b>${si.itemId}</b></span><span>${esc(s.name)} · ${s.code} · shop ${s.shopId}${s.merchantId?' · merchant '+s.merchantId:''}</span><span>${k.label}</span><span>${stateTag(st)}</span>${locked?`<span>来源 全球商品 <b>${esc(si.globalItemId)}</b></span>`:'<span>来源 本地创建</span>'}</div>
   <div class="apiBanner"><b>接口链路 · ${locked?'已升级 CNSC 的店铺商品（MPSKU 单店编辑）':k.label+'（product.* 单店编辑）'}</b><span>${locked?'product.update_item（标题 / 描述 / 发货天数 / logistic_info / cod）· product.update_price · 上下架 product.unlist_item；库存只读，由 global_product.update_stock 统一维护':'product.update_item（标题 / 描述 / 发货天数 / logistic_info / cod）· product.update_price · product.update_stock · 上下架 product.unlist_item'}。仅修改当前店铺的 MPSKU，不影响其他站点${locked?'与全球商品':''}。</span></div>
   <h4 class="formSec">基础信息 · product.update_item <small>（MTSKU / MPSKU 共同字段，单店修改只影响本店）</small></h4>
   <label class="full">商品标题 item_name（站点语言 · ≤120 字符）<input id="siName" maxlength="120" value="${esc(si.name)}"></label>
   <label class="full">商品描述 description<textarea id="siDesc" rows="3" maxlength="3000" placeholder="仅修改当前店铺的 MPSKU 描述">${esc(siDesc(si))}</textarea></label>
   <div class="fGrid f3">
    <label>发货天数 days_to_ship（1–10）<input id="siDays" type="number" min="1" max="10" step="1" value="${siDays(si)}"></label>
    <div class="fld"><span class="fLbl">商品状态</span><div class="roInline">${stateTag(st)}<small class="muted">上下架走 product.unlist_item，不随本表单保存</small></div></div>
   </div>
   <h4 class="formSec">价格 · product.update_price <small>（按 model_id；站点币种 ${cur}，price_limit ${fmtPriceRange(s)}）</small></h4>
   <div class="wrap"><table class="skuTable"><thead><tr><th>规格 / SKU</th><th>售价（${cur}）</th></tr></thead><tbody>${si.models.map(m=>`<tr><td>${esc(m.label||'默认')}<br><small>${esc(m.sku)} · model_id ${m.modelId}</small></td><td><input class="smPrice" type="number" min="0" step="0.01" value="${m.price}"></td></tr>`).join('')}</tbody></table></div>
   <p class="hintTxt">${locked?'来自全球商品的 MPSKU 可单店改价覆盖（必须在 price_limit 内）；若全球商品开启价格同步（set_sync_field），下次全球改价会按价格换算公式重新覆盖本店价格。':'本地创建的商品价格直接按站点币种维护，受该店 price_limit 限制。'}</p>
   <h4 class="formSec">库存 · ${locked?'只读（global_product.update_stock）':'product.update_stock（seller_stock）'}</h4>
   <div class="wrap"><table class="skuTable"><thead><tr><th>规格 / model</th><th>库存${s.fulfill?'（按绑定仓：跨境仓 / 本地仓）':''}</th></tr></thead><tbody>${si.models.map(m=>`<tr><td>${esc(m.label||'默认')}<br><small>model_id ${m.modelId}</small></td><td>${stockCell(m)}</td></tr>`).join('')}</tbody></table></div>
   <p class="hintTxt">${locked?`同一个全球商品按仓库 location 维护库存，本店只显示 / 只可售自己绑定仓库的那部分（如 TH PFF = 中国仓 CNZ + 泰国本地仓 TH000001Z）；已升级店铺调 product.update_stock 会报错，请 ${gd?btn('改库存（按仓库）','globalStock',gd.id):'到全球商品'} 按仓库编辑。`:(s.fulfill?'3PF / PFF 店铺：仅能修改卖家仓 seller_stock，官方仓 shopee_stock 由平台维护只读。':'按 model_id 调用 product.update_stock 修改卖家库存，需满足店铺 stock_limit。')}</p>
   <h4 class="formSec">物流与货到付款 · 仅 MPSKU <small>（product.update_item 的 logistic_info / cod）</small></h4>
   <div class="chkRow"><label class="chk"><input type="checkbox" id="siCod" ${cod?'checked':''}><span>开启货到付款（cod）</span></label>${LOGI_OPTS.map(l=>`<label class="chk"><input type="checkbox" class="siLogi" value="${l}" ${logi.includes(l)?'checked':''}><span>${esc(l)}</span></label>`).join('')}</div>
   <p class="hintTxt">物流渠道 logistic_info 与货到付款 cod 只能通过店铺商品（MPSKU）维护，不能在全球商品设置。</p>
   ${locked?`<h4 class="formSec">只读字段 · 仅全球商品 MTSKU 可改 <small>（global_product.update_global_item）</small></h4>
   <div class="roGrid">
    <div><small>类目 category_id</small><b>${esc(gd?.categoryName||si.categoryName||'—')}</b></div>
    <div><small>品牌 brand_id</small><b>${esc(gd?.brand||'—')}</b></div>
    <div><small>重量 / 包裹尺寸 weight · dimension</small><b>${gd?`${gd.weight??'—'} kg · ${gd.dim?[gd.dim.l,gd.dim.w,gd.dim.h].join('×')+' cm':'—'}`:'—'}</b></div>
    <div><small>成色 condition</small><b>${gd?.condition==='USED'?'二手 USED':'全新 NEW'}</b></div>
    <div><small>规格维度 tier_variation</small><b>${esc((si.tier||[]).join(' / ')||'单规格')}</b></div>
    <div><small>SKU item_sku（仅 MTSKU）</small><b>${esc(si.models.map(m=>m.sku).join(' / ')||'—')}</b></div>
   </div>
   <p class="hintTxt">以上字段在店铺商品侧只读：修改请到全球商品编辑（global_product.update_global_item），由平台同步到各站点 MPSKU。</p>`:''}
   <p id="siHint" class="danger"></p>
   <div class="actions">${btn('取消','draftCancel')}${locked&&gd?btn('改库存（按仓库）','globalStock',gd.id)+btn('编辑全球商品','draftEdit',gd.id):''}<button class="primary" data-act="siSave" data-key="${key}">保存修改</button></div>`,true)
}
function fieldPermModal(){
 modal('字段权限与 API 矩阵',
  `<h4 class="formSec">一、字段管理权限（已升级 CNSC 全球商品 ↔ 店铺商品）</h4>
   ${table(['字段','维护方','规则'],[
    ['类目 category_id / 属性 attribute / 品牌 brand','仅全球商品 MTSKU','全球商品修改后由平台同步到 MPSKU；店铺商品不能改'],
    ['重量 / 尺寸 weight · dimension / 成色 condition / item_sku','仅全球商品 MTSKU','同上'],
    ['库存 stock','仅全球商品 MTSKU（统一）','MTSKU 库存 = 各 MPSKU 库存，任一店铺卖出会同步扣减；已升级店铺调 product.update_stock 会报错'],
    ['标题 / 描述 / 图片 / 视频 / 价格 / 发货天数 / 商品状态','MTSKU 与 MPSKU 共同管理','单店改只影响本店；全球商品改是否覆盖店铺由 set_sync_field 同步开关决定'],
    ['物流渠道 logistic_info / 货到付款','仅店铺商品 MPSKU','只能通过 product.update_item 在店铺商品设置']
   ])}
   <h4 class="formSec">二、商家类型 → 接口链路</h4>
   ${table(['商家类型','建品 / 改品','库存','发布与站点规则'],[
    ['跨境 · 已升级 CNSC / KRSC（有 merchant_id）','global_product.add_global_item / update_global_item / update_price；不能 product.add_item','只能用 global_product.update_stock（product.update_stock 报错）','get_publishable_shop → create_publish_task → get_publish_task_result / get_published_list；每站点限 1 家店；全球商品不能下架、只能删除，删除会级联删除所有已发布 MPSKU'],
    ['跨境 · 未升级（无 merchant_id）','product.add_item / update_item / update_price / update_stock','product.update_stock（仅 seller_stock）','直接生效；受 get_item_limit 的 price_limit / stock_limit / item_limit 限制；支持 unlist / delete'],
    ['本土店','product.add_item / update_item / update_price / update_stock','product.update_stock（仅 seller_stock）','同上；另有本地履约仓（FBS/3PF）时库存按仓拆分'],
    ['SIP 主店 / 附属店','product.*','product.update_stock','is_sip=true；get_publishable_shop 不返回 SIP 附属店；发布到 SIP 主店成功后平台自动发布到附属店，get_published_list 可查'],
    ['3PF / FBS / PFF（本地履约）','按是否升级走 Product 或 GlobalProduct','只能改 seller_stock，shopee_stock 只读','shop.get_shop_info 的 shop_fulfillment_flag 区分 Pure/PFF；PFF 商品返回 if_saleable']
   ])}
   <p class="hintTxt">Shopee 商品状态：NORMAL 在售 / UNLIST 下架 / BANNED 平台禁售 / DELETED 已删除。以上为本机演示说明，不代表已接入。</p>
   <div class="actions">${btn('关闭','draftCancel')}</div>`,true)
}
function onlineNewModal(){
 const byMerchant={}
 stores.forEach(s=>{if(s.upgraded){(byMerchant[s.merchantId]=byMerchant[s.merchantId]||[]).push(s)}})
 modal('新建商品 · 选择链路',
  `<div class="pickGroup"><b>全球商品（MTSKU · merchant 级）</b><small class="muted">已升级 CNSC/KRSC 的跨境店必须走 global_product.add_global_item → create_publish_task；新建后在「全球商品」tab 编辑与发布，每个站点限发 1 家店。</small>
   ${Object.entries(byMerchant).map(([m,list])=>`<button class="result" data-act="draftNew" data-key="${m}">${esc(list[0].merchantName)} <small>merchant ${m} · 站点 ${[...new Set(list.map(s=>s.code))].join(' / ')} · ${list.length} 家已升级店铺</small><small>新建全球商品 →</small></button>`).join('')}</div>
   <div class="pickGroup"><b>店铺商品（MPSKU · shop 级）</b><small class="muted">未升级全球商品 / 本土店 / SIP 店铺直接调用 product.add_item，一次只创建一个店铺的商品。</small>
   ${stores.filter(s=>!s.upgraded).map(s=>`<button class="result" data-act="siNewForm" data-key="${s.i}">${esc(s.name)} <small>${s.code} · ${shopKind(s).label}${s.sip?' · 发布后自动同步附属店':''}</small><small>新建店铺商品 →</small></button>`).join('')}</div>
   <div class="actions">${btn('取消','draftCancel')}</div>`,true)
}
function batchItemList(items){
 return `<div class="wrap"><table class="skuTable"><thead><tr><th>商品</th><th>店铺</th><th>当前状态</th></tr></thead><tbody>${items.map(si=>`<tr><td>${esc(si.name)}<br><small>item_id ${si.itemId}</small></td><td>${stores[si.shopIdx].name}<small>${stores[si.shopIdx].code} · ${shopKind(stores[si.shopIdx]).label}</small></td><td>${stateTag(shopItemState(si))}</td></tr>`).join('')}</tbody></table></div>`
}
const pickedShopItems=()=>[...siPicked].map(k=>{const [a,b]=parseSiKey(k);return getShopItem(a,b)}).filter(Boolean)
// —— 动作分发 ——
const log=(shop,name,extra={})=>db.log.unshift({shop,name,time:nowStr(),by:state.user,...extra})
const historyTable=(key='')=>listPanel(['时间','店铺','操作'],db.log.filter(t=>inScope(t)&&t.name.includes(key)).map(t=>[t.time,stores[t.shop].name,t.name]))
let commit
function confirmLocal(label,shops,count,fn,fields=''){
 const disabled=shops.some(s=>db.disabled.includes(s.i))
 commit=fn
 modal(label,'<p>目标店铺 · '+[...new Set(shops.map(s=>s.name))].join('、')+'<br>影响 '+count+' 条记录，仅更改本机演示数据。</p>'+fields+(disabled?'<p>包含未授权店铺，请缩小范围或先完成模拟授权。</p>'+link('公共/平台店铺','查看授权'):btn('确认模拟操作','apply','','primary')))
}
// 批量发布分批计划：先按「草稿 × 目标店铺」拆执行项，再分为 A 全球链路（merchant 级）/ B 普通商品链路（shop 级）/ C 跳过
function batchPublishPlan(ids){
 const globalGroups=[],productRows=[],skipped=[]
 ids.forEach(id=>{
  const d=getDraft(id);if(!d)return
  if(!draftComplete(d)){skipped.push({d,reason:'发布预检未通过'});return}
  if(d.type==='global'){
   if(!d.globalItemId&&!merchantAuthed(d.merchantId)){skipped.push({d,reason:'merchant '+d.merchantId+' 未授权（add_global_item 会失败）'});return}
   const opts=eligibleTargets(d)
   const picks=opts.filter(o=>!o.disabled&&!shopPriceIssue(d,o.s)).map(o=>o.s.i)
   if(!picks.length){
    const why=[...new Set(opts.map(o=>o.reason).filter(Boolean))]
    skipped.push({d,reason:'无可发布店铺'+(why.length?'（'+why[0]+'）':'')});return
   }
   globalGroups.push({d,merchantId:d.merchantId,merchantName:stores.find(s=>s.merchantId===d.merchantId)?.merchantName||'',createGlobal:!d.globalItemId,globalItemId:d.globalItemId||null,shops:picks.map(si=>stores[si])})
  }else{
   const s=stores[d.shopIdx],o=eligibleTargets(d)[0]
   if(!s){skipped.push({d,reason:'目标店铺不存在'});return}
   if(o&&o.disabled){skipped.push({d,reason:o.reason||'目标店铺不可发布'});return}
   if(shopPriceIssue(d,s)){skipped.push({d,reason:'售价超出 '+s.code+' 价格区间'});return}
   if(shopPipeline(s)!=='product'){skipped.push({d,reason:'店铺已升级全球商品，需先按全球商品链路创建全球商品草稿'});return}
   productRows.push({d,shop:s})
  }
 })
 return {globalGroups,productRows,skipped,globalCreate:globalGroups.filter(g=>g.createGlobal).length,globalTasks:globalGroups.reduce((n,g)=>n+g.shops.length,0),productTasks:productRows.length}
}
function action(d){
 const {act,key}=d
 if(act==='more')return modal('更多操作','<p>当前币种 '+state.currency+' · 1 CNY = '+rates[state.currency][1]+' '+state.currency+'（固定演示汇率）<br>时间范围作用于统计报表，业务列表显示当前快照。</p>'+link('公共/平台店铺','店铺授权与同步')+btn('操作记录','history')+opButton('info','','统计口径'))
 if(act==='history')return modal('本机操作记录',historyTable())
 if(act==='claim')return claim(+key)
 if(act==='view'){state.byShop=!state.byShop;return render()}
 if(act==='clearFilters'){state.q='';state.fSite='';state.fShop='';state.fState='';state.fCat='';state.fSrc='';state.fOwner='';state.fTgt='';state.fGlobal='';state.fPlatform='';state.fAssignee='';state.fSort='';state.fDir='';state.page=1;state.fType='';state.fOrigin='';state.sTab='';state.gTab='';catFilter={open:false,l1:null,l2:null};return render()}
 if(act==='clearFilter'){const k=d.key;if(k==='q')state.q='';else if(k==='fCat'){state.fCat='';catFilter={open:false,l1:null,l2:null}}else state[k]='';state.page=1;return render()}
 if(act==='clearPick'){picked.clear();return render()}
 if(act==='page'){state.page=Math.max(1,+d.key||1);return render()}
 if(act==='toggleSku'){skuOpen.has(key)?skuOpen.delete(key):skuOpen.add(key);return render()}
 if(act==='fCatOpen'){const anc=state.fCat?catAncestors(state.fCat):[];catFilter={open:!catFilter.open,l1:anc[0]||null,l2:anc[1]||null};return render()}
 if(act==='fCatL1'||act==='fCatL2'){state.fCat=+key;catFilter.open=false;return render()}
 if(act==='fCatPick'){state.fCat=key?+key:'';catFilter.open=false;return render()}
 if(act==='attrMs'){readDraftForm();const [aid,opt]=key.split(':');const cur=String((editing.attributes||{})[aid]||'').split(',').map(x=>x.trim()).filter(Boolean);const at=cur.indexOf(opt);at<0?cur.push(opt):cur.splice(at,1);if(cur.length)editing.attributes[aid]=cur.join(',');else delete editing.attributes[aid];return openDraftForm()}
 if(act==='draftTierOptMove'){readDraftForm();const [i,j,dir]=key.split(':').map(Number),t=editing.tier&&editing.tier[i];if(!t)return openDraftForm();const nj=j+dir;if(nj<0||nj>=t.options.length)return openDraftForm();const [x]=t.options.splice(j,1);t.options.splice(nj,0,x);syncModelsFromTier();return openDraftForm()}
 if(act==='draftModelImg'){
  readDraftForm();const i=+key,m=(editing.models||[])[i];if(!m)return
  const imgs=editing.images||[]
  return modal('SKU 规格图 · '+(m.label||m.sku||'SKU '+i),imgs.length?`<p><small>从当前草稿的商品图片中选择该 SKU 的展示图（对应 model 的图片字段）；也可在「基本信息 → 商品图片」中先补充图片。</small></p><div class="mediaPickGrid">${imgs.map(x=>{const a=imgInfo(x);return `<button type="button" class="mediaAsset${m.image===a.id?' on':''}" data-act="draftModelImgSet" data-key="${i}:${a.id}"><span class="mThumb">${a.src?`<img src="${a.src}" alt="">`:icon('Images',22)}</span><small>${esc(a.name||'图片')}</small><em>${m.image===a.id?'当前使用':'点击选择'}</em></button>`}).join('')}</div><div class="actions">${btn('不设置图片','draftModelImgSet',i+':')}${btn('返回表单','draftModelImgSet','')}</div>`:`<p class="muted">当前草稿还没有商品图片，请先在「基本信息 → 商品图片」中添加。</p><div class="actions">${btn('返回表单','draftModelImgSet','')}</div>`,true)
 }
 if(act==='draftModelImgSet'){
  if(key){const [i,aid]=key.split(':');const m=(editing.models||[])[+i];if(m){if(aid)m.image=aid;else delete m.image}}
  return openDraftForm()
 }
 if(act==='formStep'){const sec=document.getElementById(key);if(sec)sec.scrollIntoView({behavior:'smooth',block:'start'});dialog.querySelectorAll('.dfStep').forEach(b=>b.classList.toggle('on',b.dataset.key===key));return}
 if(act==='draftCancel'){editing=null;dialog.close();return render()}
 if(act==='draftNew'){
  const owner=state.owner||'蓝鲸跨境',m=(key&&stores.find(s=>s.merchantId===key&&s.mode==='global'))||stores.find(s=>s.merchantId&&s.owner===owner&&s.mode==='global')||stores[0]
  editing={id:'D'+String(++db.seq.draft),claimedBy:state.user,claimedAt:nowStr(),assignee:state.user,type:'global',owner:m.owner,merchantId:m.merchantId,sourceProduct:null,source:{type:'本地新建',productId:null,collectedAt:nowStr()},globalItemId:null,shopIdx:null,name:'',categoryId:null,categoryName:'',brand:'',description:'',attributes:{},images:[],tier:[],models:[{globalModelId:null,label:'默认',tiers:[],sku:'',price:0,stock:0,cost:0}],weight:.3,dim:{l:10,w:10,h:10},daysToShip:2,condition:'NEW',targets:[],createdAt:nowStr(),updatedAt:nowStr(),_new:true}
  catPick={open:false};attrOpen=false;formScrollTop=0
  return openDraftForm()
 }
 if(act==='draftNewStd'){
  const std=stores.filter(s=>s.mode==='standard')
  if(!std.length)return modal('新建普通商品','<p>当前没有未升级全球商品/本土店铺。全球商品请使用「新建商品」。</p>')
  return modal('新建普通商品 · 选择店铺','<p>普通店铺（未升级全球商品或本土店）直接调用 product.add_item。</p>'+std.map(s=>`<button class="result" data-act="draftNewStdPick" data-key="${s.i}">${s.name}<small>${s.code} · ${s.type}${s.upgraded?'':' · 未升级全球商品'}</small></button>`).join(''))
 }
 if(act==='draftNewStdPick'){
  const s=stores[+key]
  editing={id:'D'+String(++db.seq.draft),claimedBy:state.user,claimedAt:nowStr(),assignee:state.user,type:'standard',owner:s.owner,merchantId:null,sourceProduct:null,source:{type:'本地新建',productId:null,collectedAt:nowStr()},globalItemId:null,shopIdx:s.i,name:'',categoryId:null,categoryName:'',brand:'',description:'',attributes:{},images:[],tier:[],models:[{globalModelId:null,label:'默认',tiers:[],sku:'',price:0,stock:0,cost:0}],weight:.3,dim:{l:10,w:10,h:10},daysToShip:2,condition:'NEW',targets:[],createdAt:nowStr(),updatedAt:nowStr(),_new:true}
  catPick={open:false};attrOpen=false;formScrollTop=0
  return openDraftForm()
 }
 if(act==='inOnline'){
  const id=key;dialog.close();state.tab='全球商品';go('商品管理/在线商品');setTimeout(()=>openGlobalDetail(id),60);return
 }
 if(act==='draftEdit'){
  const src=getDraft(key);if(!src)return
  editing=JSON.parse(JSON.stringify(src));editing._new=false;catPick={open:false};attrOpen=false;formScrollTop=0
  if(editing.assignee&&editing.assignee!==state.user)notify('该草稿负责人为 '+(member(editing.assignee)?.name||editing.assignee)+'，你正在以协作者身份编辑；保存不会变更负责人（接手请用「转交」）')
  return openDraftForm()
 }
 if(act==='draftModelAdd'){readDraftForm();editing.models.push({globalModelId:null,label:'',sku:'',price:0,stock:0,cost:0});return openDraftForm()}
 if(act==='draftModelDel'){readDraftForm();editing.models.splice(+key,1);return openDraftForm()}
 if(act==='draftTierAdd'){readDraftForm();if((editing.tier||[]).length>=2){notify('规格维度最多 2 个');return}editing.tier=[...(editing.tier||[]),{name:'',options:[]}];return openDraftForm()}
 if(act==='draftTierDel'){readDraftForm();editing.tier=(editing.tier||[]).filter((_,i)=>i!==+key);if(!editing.tier.length){const b=(editing.models||[])[0]||{};editing.models=[{globalModelId:b.globalModelId||null,label:'默认',tiers:[],sku:b.sku||'',price:b.price||0,stock:b.stock||0,cost:b.cost||0}]}else syncModelsFromTier();return openDraftForm()}
 if(act==='draftTierClear'){readDraftForm();const b=(editing.models||[])[0]||{};editing.tier=[];editing.models=[{globalModelId:b.globalModelId||null,label:'默认',tiers:[],sku:b.sku||'',price:b.price||0,stock:b.stock||0,cost:b.cost||0}];return openDraftForm()}
 if(act==='draftTierOptAdd'){
  readDraftForm();const i=+key,inp=dialog.querySelector('.tierOptInput[data-ti="'+i+'"]'),t=editing.tier&&editing.tier[i]
  if(!t)return openDraftForm()
  const vals=((inp&&inp.value)||'').split(/[,，、]/).map(x=>x.trim()).filter(Boolean)
  if(!t.name.trim()){notify('请先填写规格名称，如 颜色');return openDraftForm()}
  if(!vals.length){notify('请输入规格值');return openDraftForm()}
  const add=vals.filter(v=>!t.options.includes(v)),over=t.options.length+add.length-20
  if(over>0){notify('每个规格维度最多 20 个规格值，已忽略超出的 '+over+' 个');add.splice(add.length-over)}
  add.forEach(v=>t.options.push(v))
  syncModelsFromTier();return openDraftForm()
 }
 if(act==='draftTierOptDel'){readDraftForm();const [i,j]=key.split(':').map(Number),t=editing.tier&&editing.tier[i];if(!t)return openDraftForm();t.options.splice(j,1);if(t.options.length)syncModelsFromTier();else if(!editing.models.some(m=>m.tiers&&m.tiers.length)){const b=(editing.models||[])[0]||{};editing.models=[{globalModelId:b.globalModelId||null,label:'默认',tiers:[],sku:b.sku||'',price:b.price||0,stock:b.stock||0,cost:b.cost||0}]}return openDraftForm()}
 if(act==='draftGenModels'){readDraftForm();const dims=(editing.tier||[]).filter(t=>t.name&&t.options.length);if(!dims.length){notify('请先填写规格名称并添加规格值');return openDraftForm()}syncModelsFromTier();return openDraftForm()}
 if(act==='draftBulkApply'){
  readDraftForm();const bp=dialog.querySelector('#bulkPrice'),bs=dialog.querySelector('#bulkStock')
  const pv=bp&&bp.value!==''?+bp.value:null,sv=bs&&bs.value!==''?+bs.value:null
  if(pv==null&&sv==null){notify('请输入要批量填充的售价或库存');return openDraftForm()}
  editing.models.forEach(m=>{if(pv!=null&&pv>0)m.price=pv;if(sv!=null&&sv>=0){if(m.loc&&Object.keys(m.loc).length){m.loc={...m.loc,CNZ:sv};m.stock=sumVals(m.loc)}else m.stock=sv}})
  return openDraftForm()
 }
 if(act==='catOpen'){readDraftForm();const anc=editing.categoryId?catAncestors(editing.categoryId):[];catPick={open:!catPick.open,l1:anc[0]||null,l2:anc[1]||null};return openDraftForm()}
 if(act==='catL1'){readDraftForm();catPick={open:true,l1:+key,l2:null};return openDraftForm()}
 if(act==='catL2'){readDraftForm();catPick={open:true,l1:catPick.l1,l2:+key};return openDraftForm()}
 if(act==='catPick'){readDraftForm();editing.categoryId=+key;editing.categoryName=catPath(+key);editing.attributes={};catPick={open:false};return openDraftForm()}
 if(act==='catClose'){readDraftForm();catPick={open:false};return openDraftForm()}
 if(act==='attrToggle'){readDraftForm();attrOpen=!attrOpen;return openDraftForm()}
 if(act==='mediaOpen'){readDraftForm();mediaPick={target:key,tab:'素材库'};return openMediaPicker()}
 if(act==='mediaTab'){if(!mediaPick)return;mediaPick.tab=key;return openMediaPicker()}
 if(act==='mediaBack'){return openDraftForm()}
 if(act==='mediaChoose'){
  const a=mediaAssets.find(x=>x.id===key);if(!a||!editing)return
  if(a.type==='video')editing.video={id:a.id,name:a.name,lib:a.lib,dur:a.dur,size:a.size}
  else{
   editing.images=editing.images||[]
   if(editing.images.length>=9)notify('最多 9 张图片')
   else if(!editing.images.includes(a.id))editing.images.push(a.id)
  }
  return openDraftForm()
 }
 if(act==='mediaRemove'){readDraftForm();editing.images=editing.images||[];editing.images.splice(+key,1);return openDraftForm()}
 if(act==='mediaMain'){readDraftForm();const x=(editing.images||[]).splice(+key,1)[0];if(x!==undefined)editing.images.unshift(x);return openDraftForm()}
 if(act==='videoRemove'){readDraftForm();editing.video=null;return openDraftForm()}
 if(act==='draftSave'){
  readDraftForm()
  const errs=draftErrors(editing)
  if(errs.length)return openDraftForm(errs)
  const syncInfoEl=dialog.querySelector('#dSyncInfo'),syncPriceEl=dialog.querySelector('#dSyncPrice')
  const doInfo=syncInfoEl?syncInfoEl.checked:true,doPrice=syncPriceEl?syncPriceEl.checked:true
  editing.syncInfo=doInfo;editing.syncPrice=doPrice
  if(editing.type==='global'){editing.models.forEach(m=>{if(!m.globalModelId)m.globalModelId='GM'+String(++db.seq.model)})}
  if(!editing.source)editing.source={type:'本地新建',productId:null,collectedAt:nowStr()}
  if(!editing.attributes)editing.attributes={}
  if(!Array.isArray(editing.tier))editing.tier=[]
  if(!Array.isArray(editing.images))editing.images=[]
  delete editing._new
  editing.updatedAt=nowStr()
  const savedId=editing.id,pubMode=d.pub||'',msgs=[]
  const i=db.drafts.findIndex(x=>x.id===editing.id)
  if(i<0){
   db.drafts.push(editing)
   log(editing.shopIdx??stores.findIndex(s=>s.merchantId===editing.merchantId),'创建'+(editing.type==='global'?'全球商品草稿':'普通商品草稿')+' · '+editing.name,{draftId:editing.id})
   msgs.push('商品资料已保存')
  }else{
   const old=db.drafts[i]
   const metaChanged=old.categoryId!==editing.categoryId||old.brand!==editing.brand||JSON.stringify(old.attributes||{})!==JSON.stringify(editing.attributes||{})||JSON.stringify(old.tier||[])!==JSON.stringify(editing.tier||[])
   db.drafts[i]=editing
   log(editing.shopIdx??stores.findIndex(s=>s.merchantId===editing.merchantId),(editing.globalItemId?'更新商品资料（global_product.update_global_item） · ':'更新商品资料 · ')+editing.name,{draftId:editing.id})
   if(editing.type==='global'){
    const r=syncGlobalToShops(editing,{info:doInfo,price:doPrice})
    if(editing.globalItemId&&r.stockN)log(stores.findIndex(s=>s.merchantId===editing.merchantId),'同步已发布的 '+r.stockN+' 个站点（update_global_item / update_price / update_stock + set_sync_field） · '+editing.name,{draftId:editing.id})
    msgs.push('已保存')
    if(r.stockN){
     if(doInfo)msgs.push('update_global_item 已同步 '+r.synced+' 个站点（标题/描述/图片/视频/发货天数）')
     if(doPrice){if(r.priceN)msgs.push('update_price 已同步 '+r.priceN+' 个站点价格');if(r.skippedPrice.length)msgs.push('超价格区间保留原价：'+r.skippedPrice.join('、'))}
     if(!doInfo&&!doPrice)msgs.push('未开启信息/价格同步，仅 update_stock 同步共享库存（'+r.stockN+' 个站点）')
    }
   }else{
    msgs.push('商品资料已保存')
    if((editing.targets||[]).some(t=>t.status==='成功'&&t.itemId))msgs.push('已发布的普通商品请到「在线商品 → 店铺商品 → 编辑」修改（product.update_item / update_price / update_stock）')
   }
   if(metaChanged&&(editing.targets||[]).some(t=>t.status==='成功'))msgs.push('类目/属性/品牌/重量尺寸/成色/item_sku 属 MTSKU 字段，仅保存到全球商品，不回写已发布店铺商品')
  }
  save();dialog.close();editing=null
  if(pubMode==='global'){
   render()
   const gid=createGlobalItem(getDraft(savedId))
   save()
   if(!gid){notify('商品资料已保存，但全球商品创建失败：'+(lastGlobalErr||'预检未通过'));return publishModal(savedId)}
   notify('已创建全球商品 '+gid+'（未发布，可随时发布到店铺）')
   return openGlobalDetail(savedId)
  }
  if(pubMode){render();return publishModal(savedId)}
  notify(msgs.join('；'))
  if(gpCtx){const gid=gpCtx;render();return openGlobalDetail(gid)}
  return render()
 }
 if(act==='draftSource'){
  const d=getDraft(key);if(!d)return
  const so=d.source||{},p=so.productId!=null?products[so.productId]:null
  return modal('来源信息 · '+esc(d.name||d.id),`<div class="tlMeta"><span>来源类型 <b>${esc(so.type||'公共采集')}</b></span><span>来源平台 <b>${esc(so.platform||'—')}</b></span><span>采集时间 <b>${esc(so.collectedAt||'—')}</b></span></div>
   <div class="srcBox"><div><small>来源商品</small><b>${esc(p?p.name:d.name||'—')}</b></div><div><small>来源链接</small>${so.url?`<a href="${esc(so.url)}" target="_blank" rel="noopener noreferrer">${esc(so.url)}</a>`:'<span class="muted">本地新建，无来源链接</span>'}</div><div><small>来源价 / 成本（CNY）</small><b>${so.cost!=null?'¥'+so.cost:'—'}</b></div><div><small>采集商品 ID</small><b>${so.productId!=null?so.productId:'—'}</b></div>${p&&p.platform?`<div><small>来源类目</small><b>${esc(p.category)}</b></div>`:''}</div>
   <div class="actions">${btn('编辑草稿','draftEdit',d.id)}${btn('关闭','draftCancel')}</div>`,true)
 }
 if(act==='taskDetail'){
  const t=db.publishTasks.find(x=>x.taskId===key);if(!t)return
  const d=getDraft(t.draftId),s=stores[t.shopIdx]
  return modal('发布任务详情 · '+esc(t.taskId),`<div class="tlMeta"><span>任务 <b>${esc(t.taskId)}</b></span><span>商品 <b>${esc(t.productName)}</b></span><span>全球商品 <b>${esc(t.globalItemId||'—（普通商品）')}</b></span><span>目标店铺 <b>${esc(s?.name||'—')}（${esc(t.shopRegion||'')}）</b></span><span>链路 <b>${taskPipeline(t)==='product'?'普通商品 · product.add_item':'全球商品 · create_publish_task'}</b>（${esc(t.shopType||s?.type||'')}）</span><span>操作人 <b>${esc(userName(t.operator))}${t.attempt&&t.attempt>1?' · 第 '+t.attempt+' 次提交':''}</b></span></div>
   <div class="pfGrid">${(d?preflight(d).filter(x=>!x.ok):[]).map(x=>`<div class="pfItem ${x.warn?'warn':'bad'}"><span class="pfIco">${x.warn?'⚠':'✗'}</span><div><b>${esc(x.label)}</b>${x.hint?`<small>${esc(x.hint)}</small>`:''}</div></div>`).join('')||'<p class="muted">关联草稿当前预检通过。</p>'}</div>
   <p><small>创建 ${esc(t.createdAt||'—')} · 更新 ${esc(t.updatedAt||'—')} · 结果 ${esc(t.status)}${t.failReason?' · 失败原因：'+esc(t.failReason):''}</small></p>
   <p class="hintTxt">${t.status==='待核实'?'任务结果待核实（RESULT_UNKNOWN）：调用 global_product.get_publish_task_result 重新查询，确认失败后才重新发布，避免重复创建 MPSKU。':'发布任务按 global_product.get_publish_task_result 轮询结果；失败可重新提交（复用 global_item_id）。'}</p>
   <div class="actions">${t.status==='待核实'?btn('重新查询结果','taskQuery',t.taskId,'primary'):t.status==='失败'?btn('重新发布','taskRetry',t.taskId,'primary'):''}${t.itemId?btn('查看店铺商品','viewShopItem',t.shopIdx+':'+t.itemId):''}${d?btn('编辑草稿资料','draftEdit',d.id):''}${btn('关闭','draftCancel')}</div>`,true)
 }
 if(act==='tplPick'){readDraftForm();return templatePickModal('tplPreview','套用模板 · 选择模板')}
 if(act==='tplPreview')return tplPreviewModal(key)
 if(act==='tplBack')return openDraftForm()
 if(act==='tplApply'||act==='tplApplyFill'){
  const tpl=db.templates.find(t=>t.id===key);if(!tpl||!editing)return openDraftForm()
  const mode=act==='tplApplyFill'?'fill':'overwrite'
  const plan=tplPlan(tpl,editing,mode,false)
  if(db.drafts.some(x=>x.id===editing.id)){
   editing.updatedAt=nowStr()
   log(editing.shopIdx??(editing.targets?.[0]?.shopIdx??stores.findIndex(s=>s.merchantId===editing.merchantId)),'套用'+tplNameOf(tpl)+'「'+tpl.name+'」v'+(tpl.version||1)+'（'+(mode==='fill'?'仅补空白':'覆盖已填')+'，写入 '+plan.changed+' 项） · '+(editing.name||editing.id),{draftId:editing.id})
  }
  notify('已套用「'+tpl.name+'」：写入 '+plan.changed+' 项'+(plan.skipped.length?'，跳过 '+plan.skipped.length+' 项（'+plan.skipped[0].reason+'）':'')+'。保存草稿后生效')
  return openDraftForm()
 }
 if(act==='tplSave'){readDraftForm();const ds=draftShopIdxs(editing);return modal('存为商品模板',`<p><small>将保存当前草稿的标题、描述、品牌、重量、包裹尺寸、发货天数、保存状况、保修期、产地、SKU 预设；勾选下方项再带上类目属性与规格、作用域。图片 / 视频属于商品实例，不写入模板。</small></p><label class="full">模板名称<input id="tplName" value="${esc((editing.name||'商品')+' 模板')}" maxlength="40"></label><div class="chkRow"><label class="chk"><input type="checkbox" id="tplSaveCat" ${editing.categoryId?'checked':''} ${editing.categoryId?'':'disabled'}><span>绑定当前类目${editing.categoryId?'（'+esc(catPath(editing.categoryId))+'）的属性与规格，仅同类目可套用':'（请先选择类目）'}</span></label><label class="chk"><input type="checkbox" id="tplSaveShops" ${ds.length?'':'disabled'}><span>仅适用于本草稿的目标店铺${ds.length?'（'+ds.map(i=>esc(stores[i]?.name||i)).join('、')+'）':'（未分配店铺）'}</span></label></div><div class="actions">${btn('取消','tplBack')}<button class="primary" data-act="tplSaveDo">保存模板</button></div>`,true)}
 if(act==='tplSaveDo'){
  const nm=($('#tplName')?.value||'').trim();if(!nm)return notify('请填写模板名称')
  const bindCat=!!($('#tplSaveCat')?.checked&&editing.categoryId),bindShops=!!$('#tplSaveShops')?.checked
  const t={id:'TPL'+String(++db.seq.tpl),type:'product',name:nm,status:'active',version:1,scope:{categoryId:bindCat?editing.categoryId:null,categoryName:bindCat?catPath(editing.categoryId):'不限类目',shopIdxs:bindShops?draftShopIdxs(editing):[]},title:editing.name||'',description:editing.description||'',brand:editing.brand||'',weight:editing.weight,dim:editing.dim?{...editing.dim}:null,daysToShip:editing.daysToShip,condition:editing.condition,warranty:editing.warranty,origin:editing.origin||'',remark:editing.remark||'',models:JSON.parse(JSON.stringify(editing.models||[])),tier:bindCat&&(editing.tier||[]).length?JSON.parse(JSON.stringify(editing.tier)):null,attributes:bindCat&&Object.keys(editing.attributes||{}).length?{...editing.attributes}:null,updatedAt:nowStr(),by:state.user}
  db.templates.unshift(t);save();notify('已保存商品模板「'+nm+'」（可在「模板管理 → 商品模板」编辑 / 停用 / 删除）');return openDraftForm()
 }
 // —— 模板管理页操作 ——
 if(act==='clearTplFilter'){state.fTplQ='';state.fTplState='';state.fTplShop='';return render()}
 if(act==='tplNew'){
  const ty=key||'product'
  // 新建：先只在内存里建草稿（tplDraft），点「保存模板」才写入 db，直接关闭 / 取消不会留下空模板
  tplDraft={id:'TPL'+String(++db.seq.tpl),type:ty,name:'',status:'active',version:0,scope:{categoryId:null,categoryName:'',shopIdxs:[]},title:'',description:'',brand:'',weight:ty==='pricing'?0:.3,dim:ty==='pricing'?null:{w:10,l:10,h:10},daysToShip:ty==='pricing'?0:2,condition:'NEW',warranty:0,origin:'中国',remark:'',models:[{globalModelId:null,label:'默认',tiers:[],sku:'',price:0,stock:0,cost:0}],tier:null,attributes:null,multiplier:ty==='pricing'?0:0,note:'',_new:true,updatedAt:nowStr(),by:state.user}
  if(ty==='product')return openTplEditor(tplDraft,true)
  return tplEditor(tplDraft,true)
 }
 if(act==='tplFormSave')return saveTplForm()
 if(act==='tplEditCancel'){
  tplDraft=null;dialog.close();return render()
 }
 if(act==='tplEdit'){const t=db.templates.find(x=>x.id===key);if(!t)return render();return t.type==='product'?openTplEditor(t,false):tplEditor(t,false)}
 if(act==='tplEditSave'){
  const t=tplDraft&&tplDraft.id===key?tplDraft:db.templates.find(x=>x.id===key);if(!t)return render()
  const nm=($('#tplName')?.value||'').trim();if(!nm)return notify('请填写模板名称')
  const shopIdxs=[...dialog.querySelectorAll('.tplShopChk:checked')].map(el=>+el.value)
  const catEl=$('#tplCat'),cid=catEl&&catEl.value?+catEl.value:null
  const num=id=>{const el=$(id);return el?+(el.value||0):0}
  if(t.type==='product'||t.type==='logistics'){
   const w=num('#tplWeight'),d=num('#tplDays'),ws=[num('#tplDimW'),num('#tplDimL'),num('#tplDimH')]
   if(!(w>0&&w<=100))return notify('重量需为 0–100 kg')
   if(!(Number.isInteger(d)&&d>=1&&d<=10))return notify('发货天数需为 1–10 的整数')
   if(ws.some(x=>x)&&!ws.every(x=>Number.isInteger(x)&&x>0&&x<=200))return notify('包装尺寸宽 / 长 / 高需为 1–200 的整数（cm），或全部留空')
   t.weight=w;t.daysToShip=d;t.dim=ws.every(x=>x>0)?{w:ws[0],l:ws[1],h:ws[2]}:null
  }
  if(t.type==='product'){
   const wr=num('#tplWarranty')
   if(!(Number.isInteger(wr)&&wr>=0&&wr<=1200))return notify('保修期需为 0–1200 的整数（月）')
   t.brand=($('#tplBrand')?.value||'').trim();t.condition=$('#tplCond')?.value||'NEW';t.warranty=wr;t.origin=($('#tplOrigin')?.value||'').trim()
   const keep=$('#tplKeepCat');if(keep&&!keep.checked){t.tier=null;t.attributes=null}
   t.tier=t.tier||null;t.attributes=t.attributes||null
  }else if(t.type==='logistics'){t.note=($('#tplNote')?.value||'').trim()}
  else{
   const comm=num('#tplComm'),txn=num('#tplTxn'),svc=num('#tplSvc'),ads=num('#tplAds'),disc=num('#tplDisc'),pv=num('#tplProfitVal'),pm=$('#tplProfitMode')?.value==='amount'?'amount':'margin'
   if([comm,txn,svc,ads,disc,pv].some(x=>x<0))return notify('费率与目标利润不能为负数')
   if(comm+txn+svc+ads+disc+(pm==='margin'?pv:0)>=95)return notify('各项费率 + 折扣预留 + 目标毛利合计需小于 95%')
   Object.assign(t,{mode:'full',cost:num('#tplCost'),domesticShip:num('#tplDomShip'),packaging:num('#tplPack'),firstLeg:num('#tplFirstLeg'),commissionPct:comm,txnPct:txn,servicePct:svc,adsPct:ads,profitMode:pm,profitVal:pv,discountPct:disc,round:$('#tplRound')?.value||'2'})
   delete t.multiplier
   t.note=($('#tplNote')?.value||'').trim()
  }
  t.name=nm;t.scope={categoryId:t.type==='pricing'?null:cid,categoryName:t.type==='pricing'?'不限类目':(cid?catPath(cid):'不限类目'),shopIdxs}
  const isNew=!!t._new;delete t._new
  t.version=(t.version||0)+1;t.updatedAt=nowStr();t.by=state.user
  if(isNew)db.templates.unshift(t)
  tplDraft=null
  log(shopIdxs[0]??(scoped()[0]?.i??0),'保存'+tplNameOf(t)+'「'+nm+'」v'+t.version+'（本地模板）')
  save();dialog.close();notify('已保存'+tplNameOf(t)+'「'+nm+'」v'+t.version);return render()
 }
 if(act==='tplCopy'){
  const s=db.templates.find(x=>x.id===key);if(!s)return
  const c=JSON.parse(JSON.stringify(s));c.id='TPL'+String(++db.seq.tpl);c.name=(s.name||'未命名')+' · 副本';c.version=1;c.status='active';c.updatedAt=nowStr();c.by=state.user
  db.templates.unshift(c);save();notify('已复制为「'+c.name+'」');return render()
 }
 if(act==='tplToggle'){
  const t=db.templates.find(x=>x.id===key);if(!t)return
  t.status=t.status==='disabled'?'active':'disabled';t.updatedAt=nowStr();t.by=state.user
  save();notify('模板「'+t.name+'」已'+(t.status==='disabled'?'停用（不再出现在套用列表）':'启用'));return render()
 }
 if(act==='tplDel'){
  const t=db.templates.find(x=>x.id===key);if(!t)return
  return modal('删除模板 · '+esc(t.name),`<p>将删除${tplNameOf(t)}「<b>${esc(t.name)}</b>」（${t.id}）。当前作用域内有 <b>${tplUsableDrafts(t)}</b> 份草稿可套用该模板；删除后不再出现在套用列表，已写入草稿的字段不会回退。</p><div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="tplDelDo" data-key="${t.id}">确认删除</button></div>`,true)
 }
 if(act==='tplDelDo'){
  const t=db.templates.find(x=>x.id===key)
  db.templates=db.templates.filter(x=>x.id!==key);save();dialog.close();notify('已删除模板'+(t?'「'+t.name+'」':''));return render()
 }
 if(act==='tplCalc')return pricingCalcModal(key)
 if(act==='scSync'){
  const ss=scoped();if(!ss.length)return notify('当前范围没有店铺')
  let n=0;ss.forEach(s=>{Object.keys(sizeChartRules).forEach(cid=>{db.sizeCharts.filter(x=>x.shopIdx===s.i&&x.categoryId===+cid).forEach(x=>{x.syncedAt=nowStr();n++})});db.scSync[s.i]={at:nowStr()}})
  log(ss[0].i,'同步平台尺码表模板 '+n+' 个（'+ss.length+' 家店铺 · get_size_chart_list / get_size_chart_detail 只读）')
  save();notify('已同步 '+ss.length+' 家店铺的 '+n+' 个平台尺码表模板（只读；新建 / 编辑模板请到卖家中心尺码表管理）');return render()
 }
 if(act==='scView')return scViewModal(key)
 if(act==='scDefault'){
  const x=db.sizeCharts.find(v=>v.id===key);if(!x)return
  const s=stores[x.shopIdx];if(!scCanUseTemplate(s))return notify('该店铺未升级 CNSC，走 product.add_item 仅支持图片尺码表 size_chart；已升级店铺与本土店才可用模板 size_chart_id')
  if(!sizeChartLimit(x.categoryId,s).template)return notify('当前类目不支持模板尺码表（size_chart_limit.support_template_size_chart=false）')
  const on=!x.isDefault,owner=scOwnerKey(x.shopIdx)
  db.sizeCharts.forEach(v=>{if(scOwnerKey(v.shopIdx)===owner&&v.categoryId===x.categoryId)v.isDefault=false})
  x.isDefault=on
  log(x.shopIdx,(on?'设为类目默认尺码表模板 · ':'取消类目默认尺码表模板 · ')+x.name+' → '+x.categoryName)
  save();notify(on?'已设为该类目默认：'+(s.type==='本土店'?s.name:'merchant '+s.merchantId+' 的已升级店铺')+' 的 '+x.categoryName+' 草稿会自动带出 size_chart_id '+x.sizeChartId:'已取消类目默认');return render()
 }
 if(act==='batchClose'){batchJob=null;return render()}
 if(act==='batchPrice'){
  if(!picked.size)return
  return modal('批量改价（草稿）',`<p>将修改选中的 <b>${picked.size}</b> 份<b>未发布草稿</b>的全部 SKU 全球售价（CNY），仅改本机草稿；上线后的改价请到「在线商品 → 全球商品 / 店铺商品」操作（<code>global_product.update_price</code> / <code>product.update_price</code>）。</p><div class="fGrid"><div class="fld"><span class="fLbl">方式</span><select id="bpMode"><option value="set">设为目标价（CNY）</option><option value="pct">按当前价调整（%）</option></select></div><div class="fld"><span class="fLbl">数值</span><div class="unitIn"><input id="bpVal" type="number" step="0.01" placeholder="如 129，或 -10 表示降价 10%"><span id="bpUnit">CNY</span></div></div></div><p class="hintTxt">比例调整结果四舍五入到 2 位小数，所有 SKU 新价必须 &gt; 0；不满足的草稿会被跳过并列在结果里。</p><p id="bpHint" class="danger"></p><div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="batchPriceDo">应用到 ${picked.size} 份草稿</button></div>`,true)
 }
 if(act==='batchPriceDo'){
  const hint=$('#bpHint'),mode=$('#bpMode')?.value||'set',raw=$('#bpVal')?.value,v=+raw
  if(raw===''||!isFinite(v)||(mode==='set'&&!(v>0))||(mode==='pct'&&v===0))return hint.textContent='请输入有效数值：设为目标价需 >0；比例调整不能为 0（负数为降价）。'
  let n=0;const fails=[]
  ;[...picked].forEach(id=>{const d=getDraft(id);if(!d)return
   if(isLaunched(d)){fails.push((d.name||d.id)+'（已发布上线，请到「在线商品 → 全球商品 → 管理 → 改全球价 / SKU」修改）');return}
   const models=(d.models||[]).map(m=>({...m,price:mode==='set'?Math.round(v*100)/100:Math.round((+m.price||0)*(1+v/100)*100)/100}))
   if(!models.length||models.some(m=>!(m.price>0))){fails.push((d.name||d.id)+'（调整后价格 ≤0）');return}
   d.models=models;d.updatedAt=nowStr()
   log(d.shopIdx??(d.targets?.[0]?.shopIdx??stores.findIndex(s=>s.merchantId===d.merchantId)),'批量改价（未发布草稿） · '+(d.name||d.id)+' → '+(mode==='set'?('¥'+v):(v>0?'+':'')+v+'%')+'（'+models.map(m=>'¥'+m.price).join(' / ')+'）',{draftId:d.id});n++
  })
  picked.clear();save();dialog.close();notify('已修改 '+n+' 份未发布草稿的售价'+(fails.length?'，跳过 '+fails.length+' 份：'+fails.join('；'):''));return render()
 }
 if(act==='batchStock'){
  if(!picked.size)return
  return modal('批量改库存（草稿）',`<p>将选中的 <b>${picked.size}</b> 份<b>未发布草稿</b>的初始库存（中国跨境仓 CNZ）统一设为下列数值（覆盖）；已发布上线的商品请到「在线商品 → 全球商品 → 改多仓库存」按仓库修改。</p><div class="fld"><span class="fLbl">CNZ 库存（≥0 整数）</span><div class="unitIn"><input id="bsVal" type="number" min="0" step="1" placeholder="如 100"><span>件</span></div></div><p class="hintTxt">未发布草稿只改本机草稿，首次发布时按 <code>add_global_item</code> 的 seller_stock 写入 CNZ；已发布商品在采集箱会被跳过。需满足：SKU 多仓合计 ≤ merchant stock_limit；有活动预留的店铺，其绑定仓合计 ≥ 预留库存。</p><p id="bsHint" class="danger"></p><div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="batchStockDo">应用到 ${picked.size} 份草稿</button></div>`,true)
 }
 if(act==='batchStockDo'){
  const raw=$('#bsVal')?.value,v=+raw,hint=$('#bsHint')
  if(raw===''||!Number.isInteger(v)||v<0)return hint.textContent='请输入不小于 0 的整数。'
  let n=0;const fails=[]
  ;[...picked].forEach(id=>{const d=getDraft(id);if(!d)return
   if(isLaunched(d)){fails.push((d.name||d.id)+'（已发布上线，请到「在线商品 → 全球商品 → 管理 → 改多仓库存」修改）');return}
   if(d.type==='global'){
    const lim=merchantLimit(d.merchantId),bad=[]
    const models=(d.models||[]).map(m=>{const loc={...globalLocs(m),CNZ:v};if(sumVals(loc)>lim.stockLimit)bad.push((m.label||'默认')+' 合计 '+sumVals(loc)+' > '+lim.stockLimit);return {...m,loc,stock:sumVals(loc)}})
    if(bad.length){fails.push((d.name||d.id)+'（超 stock_limit：'+bad.join('、')+'）');return}
    d.models=models
    // 库存恒同步：已发布站点立即按绑定仓重算（global_product.update_stock），不等待再次保存草稿
    if((d.targets||[]).some(t=>t.status==='成功'&&t.itemId))syncGlobalToShops(d,{info:false,price:false})
   }else d.models=(d.models||[]).map(m=>({...m,stock:v}))
   d.updatedAt=nowStr();log(d.shopIdx??(d.targets?.[0]?.shopIdx??stores.findIndex(s=>s.merchantId===d.merchantId)),'批量改库存（未发布草稿） · '+(d.name||d.id)+' → CNZ '+v,{draftId:d.id});n++
  })
  picked.clear();save();dialog.close();notify('已修改 '+n+' 份未发布草稿的 CNZ 库存'+(fails.length?'，跳过 '+fails.length+' 份：'+fails.join('；'):''));return render()
 }
 if(act==='batchTransfer'){
  if(!picked.size)return
  return modal('批量转交草稿',`<p>将把选中的 <b>${picked.size}</b> 份草稿转交给：</p><div class="pickGroup">${members.map(m=>`<button class="result" data-act="batchTransferDo" data-key="${m.id}">${esc(m.name)}<small>${esc(m.role)}</small></button>`).join('')}</div><p class="hintTxt">转交后新负责人跟进编辑与发布，流转记录会记一条操作人。</p><div class="actions">${btn('取消','draftCancel')}</div>`,true)
 }
 if(act==='batchTransferDo'){
  let n=0;[...picked].forEach(id=>{const d=getDraft(id);if(!d||d.assignee===key)return;d.assignee=key;d.updatedAt=nowStr();log(d.shopIdx??(d.targets?.[0]?.shopIdx??stores.findIndex(s=>s.merchantId===d.merchantId)),'转交草稿给 '+userName(key)+' · '+(d.name||d.id),{draftId:d.id});n++})
  picked.clear();save();dialog.close();notify('已转交 '+n+' 份草稿给 '+userName(key));return render()
 }
 if(act==='batchTemplate'){if(!picked.size)return;return templatePickModal('batchTemplateDo','批量套用模板')}
 if(act==='batchTemplateDo'){
  const tpl=db.templates.find(t=>t.id===key);if(!tpl)return
  const res=[]
  ;[...picked].forEach(id=>{const d=getDraft(id);if(!d){res.push({d:null,ok:false,msg:'草稿不存在'});return}
   if((d.targets||[]).some(t=>t.status==='成功')){res.push({d,ok:false,msg:'已发布：不回溯已发布商品，请在在线商品单独修改'});return}
   const plan=tplPlan(tpl,d,'overwrite',false)
   if(plan.blocked){res.push({d,ok:false,msg:plan.blocked});return}
   if(plan.changed>0){d.updatedAt=nowStr();log(d.shopIdx??(d.targets?.[0]?.shopIdx??stores.findIndex(s=>s.merchantId===d.merchantId)),'批量套用'+tplNameOf(tpl)+'「'+tpl.name+'」v'+(tpl.version||1)+'（写入 '+plan.changed+' 项） · '+(d.name||d.id),{draftId:d.id})}
   res.push({d,ok:plan.changed>0,msg:plan.changed>0?('写入 '+plan.changed+' 项'+(plan.skipped.length?'，跳过 '+plan.skipped.length+' 项':'')):'无差异'+(plan.skipped.length?'（'+plan.skipped[0].reason+'）':'：字段与模板一致')})
  })
  picked.clear();save()
  const okN=res.filter(r=>r.ok).length
  return modal('批量套用结果 · '+esc(tpl.name),`<p><small>已选 ${res.length} 份草稿 · 成功写入 <b>${okN}</b> 份 · 未改动 <b>${res.length-okN}</b> 份。模板只写本机草稿，已发布商品不回写。</small></p>`+table(['草稿','结果','说明'],res.map(r=>[r.d?`<b>${esc(r.d.name||r.d.id)}</b><br><small>${r.d.id}</small>`:'—',r.ok?'<span class="status">已套用</span>':'<span class="status warn">未改动</span>',esc(r.msg)])),true)
 }
 if(act==='draftTransfer'){
  const d=getDraft(key);if(!d)return
  const cur=member(d.assignee)||member(d.claimedBy)
  return modal('转交草稿 · '+esc(d.name||d.id),`<p>当前负责人：<b>${esc(cur?.name||'—')}</b>（${esc(cur?.role||'')}）。转交后由新负责人跟进编辑与发布，操作记录会记录操作人。</p><div class="pickGroup"><div class="pickTitle">转交给</div>${members.map(m=>`<button class="result" data-act="draftTransferDo" data-key="${d.id}:${m.id}" ${m.id===cur?.id?'disabled':''}>${esc(m.name)}<small>${esc(m.role)}${m.id===cur?.id?' · 当前负责人':''}</small></button>`).join('')}</div>`,true)
 }
 if(act==='draftTransferDo'){
  const [id,uid]=key.split(':');const d=getDraft(id);if(!d)return
  d.assignee=uid;d.updatedAt=nowStr()
  log(d.shopIdx??(d.targets?.[0]?.shopIdx??stores.findIndex(s=>s.merchantId===d.merchantId)),'转交草稿给 '+userName(uid)+' · '+(d.name||d.id),{draftId:d.id})
  save();dialog.close();notify('已转交给 '+userName(uid));return render()
 }
 if(act==='goPublishRecords'){dialog.close();return go('商品管理/发布记录')}
 if(act==='draftHistory'){
  const d=getDraft(key);if(!d)return
  const c=member(d.claimedBy),a=member(d.assignee)
  const tl=(db.publishTasks||[]).filter(t=>t.draftId===d.id).map(t=>({time:t.updatedAt||t.createdAt,text:'发布任务 '+t.taskId+' → '+stores[t.shopIdx].name+'：'+t.status+(t.failReason?'（'+t.failReason+'）':'')}))
   .concat((db.log||[]).filter(l=>l.draftId===d.id).map(l=>({time:l.time,text:(member(l.by)?.name||'系统')+' · '+l.name})))
   .sort((x,y)=>String(y.time).localeCompare(String(x.time)))
  return modal('流转记录 · '+esc(d.name||d.id),`<div class="tlMeta"><span>认领人 <b>${esc(c?.name||'—')}</b> · ${esc(d.claimedAt||'—')}</span><span>当前负责人 <b>${esc(a?.name||'—')}</b></span><span>草稿 <b>${d.id}</b></span></div>`+(tl.length?`<div class="timeline">${tl.map(r=>`<div class="tlItem"><time>${esc(r.time)}</time><span>${esc(r.text)}</span></div>`).join('')}</div>`:'<p class="muted">暂无流转记录。</p>'),true)
 }
 if(act==='draftRemove'){
  const d=getDraft(key);if(!d)return
  if(d.globalItemId)return modal('无法移除草稿',`<p>该草稿已创建全球商品 <b>${d.globalItemId}</b>，不能直接移除草稿；请到在线商品删除全球商品（<code>global_product.delete_global_item</code>，会级联删除已发布店铺商品）。</p><div class="actions">${btn('查看全球商品','globalView',d.id)}</div>`)
  if(!canRemoveDraft(d))return modal('无法移除草稿',`<p>该草稿已有发布任务或已发布成功，请在发布记录 / 在线商品中处理。</p><div class="actions">${btn('查看发布记录','goPublishRecords')}</div>`)
  return modal('移除草稿 · '+esc(d.name||d.id),`<div class="tlMeta"><span>草稿 <b>${d.id}</b></span><span>${d.type==='standard'?'普通商品草稿':'全球商品草稿'}${d.globalItemId?' · '+esc(d.globalItemId):' · 未创建全球商品'}</span><span>目标店铺 ${(d.targets||[]).length} 个</span></div><p>移除后该草稿的编辑内容<b>不可恢复</b>（仅删除本机草稿，Shopee 侧尚未创建任何商品 / 发布任务，不会调用任何官方 API）。</p><div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="draftRemoveConfirm" data-key="${d.id}">确认移除</button></div>`,true)
 }
 if(act==='draftRemoveConfirm'){
  const d=getDraft(key);if(!d)return
  if(d.globalItemId||!canRemoveDraft(d)){dialog.close();return render()}
  log(d.shopIdx??(d.targets?.[0]?.shopIdx??stores.findIndex(s=>s.merchantId===d.merchantId)),'移除草稿 · '+(d.name||d.id),{draftId:d.id})
  db.drafts=db.drafts.filter(x=>x.id!==key);picked.delete(key);save();dialog.close();notify('已移除草稿「'+(d.name||d.id)+'」');return render()
 }
 if(act==='targetRemove'){
  const [id,si]=key.split(':');const d=getDraft(id);if(!d)return
  const tgt=(d.targets||[]).find(t=>t.shopIdx===+si&&!t.taskId)
  d.targets=(d.targets||[]).filter(t=>!(t.shopIdx===+si&&!t.taskId));d.updatedAt=nowStr()
  if(tgt)log(+si,'移除发布目标店铺 · '+(d.name||d.id)+' → '+stores[+si].name,{draftId:d.id})
  save();notify('已移除认领分配的目标店铺');return render()
 }
 if(act==='draftCopy'){
  const src=getDraft(key);if(!src)return
  const cp=JSON.parse(JSON.stringify(src))
  cp.id='D'+String(++db.seq.draft);cp.globalItemId=null;cp.targets=[];cp.createdAt=nowStr();cp.updatedAt=nowStr();cp.claimedBy=state.user;cp.claimedAt=nowStr();cp.assignee=state.user
  ;(cp.models||[]).forEach(m=>{m.globalModelId=null})
  cp.name=src.name?src.name+'（副本）':'未命名商品（副本）'
  cp.source={type:'本地新建',productId:null,copiedFrom:src.id,collectedAt:nowStr()};cp.sourceProduct=null
  db.drafts.push(cp)
  log(stores.findIndex(s=>s.merchantId===cp.merchantId),'复制全球商品草稿 '+cp.id+' · '+cp.name,{draftId:cp.id})
  save();notify('已复制为新的全球商品草稿 '+cp.id+'（可用于同站点第二家店，发布时生成新的 global_item_id）');return render()
 }
 if(act==='draftPublish'){return publishModal(key)}
 if(act==='draftCreateGlobal'){
  const d0=getDraft(key);if(!d0||d0.type!=='global')return
  if(d0.globalItemId){dialog.close();notify('该草稿已创建全球商品 '+d0.globalItemId);return render()}
  if(draftErrors(d0).length){dialog.close();notify('预检未通过，无法创建全球商品');return publishModal(key)}
  const gid=createGlobalItem(d0)
  save();dialog.close()
  if(!gid){notify('创建全球商品失败：'+(lastGlobalErr||'请检查预检项'));return render()}
  notify('已创建全球商品 '+gid+'（未发布，可随时发布到店铺）')
  render();return openGlobalDetail(d0.id)
 }
 if(act==='draftDoPublish'){
  const dr=d;const d0=getDraft(key);if(!d0)return
  let picks
  if(d0.type==='standard')picks=[d0.shopIdx]
  else picks=[...dialog.querySelectorAll('input[name=pubShop]:checked')].map(el=>+el.value)
  if(!picks.length){if($('#pubHint'))$('#pubHint').textContent='请选择至少一个可发布店铺；只想先创建全球商品请点「仅创建全球商品（暂不上架）」。';return}
  if(d0.type==='global'&&!d0.globalItemId){
   const gid=createGlobalItem(d0)
   if(!gid){if($('#pubHint'))$('#pubHint').textContent='全球商品创建失败（global_product.add_global_item）：'+(lastGlobalErr||'预检未通过')+'，未创建任何发布任务。';return}
  }
  dialog.close()
  const n=publishDraftToShops(d0,picks)
  notify(n?('已创建 '+n+' 个发布任务'+(d0.type==='global'?'（全球商品 '+d0.globalItemId+'）':'')):'发布任务创建失败')
  render()
  return
 }
 if(act==='batchGlobal'){
  const sel=[...picked].map(getDraft).filter(Boolean)
  const ok=sel.filter(d=>d.type==='global'&&!d.globalItemId&&draftComplete(d)&&merchantAuthed(d.merchantId)),skip=sel.filter(d=>!ok.includes(d))
  return modal('批量创建全球商品',`<p>调用 <code>global_product.add_global_item</code> 为 <b>${ok.length}</b> 份全球商品草稿创建全球商品（只创建、暂不上架）。普通商品 / 本土 / SIP 店铺走 <code>product.add_item</code>，没有全球商品层，不在此列：</p>${ok.length?`<ul>${ok.map(d=>`<li>${esc(d.name)} <small>${d.id} · merchant ${d.merchantId}</small></li>`).join('')}</ul>`:'<p class="muted">没有符合条件的草稿。</p>'}${skip.length?`<p class="hintTxt">跳过 ${skip.length} 份：${skip.map(d=>esc(d.name||d.id)+'（'+(d.type==='standard'?'普通商品 / 本土 / SIP 无需全球商品':d.globalItemId?'已创建 '+d.globalItemId:!draftComplete(d)?'预检未通过':'merchant 未授权')+'）').join('、')}</p>`:''}<div class="actions">${btn('取消','draftCancel')}${ok.length?`<button class="primary" data-act="batchGlobalDo">创建 ${ok.length} 个全球商品</button>`:''}</div>`,true)
 }
 if(act==='batchGlobalDo'){
  const list=[...picked].map(getDraft).filter(d=>d&&d.type==='global'&&!d.globalItemId&&draftComplete(d))
  picked.clear();dialog.close()
  if(!list.length){notify('没有可创建全球商品的草稿');return render()}
  return runBatchJob('批量创建全球商品（global_product.add_global_item）',list,d=>{const gid=createGlobalItem(d);return gid?{ok:true}:{ok:false,name:d.name||d.id,reason:lastGlobalErr||'创建失败'}})
 }
 if(act==='batchAssign'){
  const allSel=[...picked].map(getDraft).filter(Boolean)
  const sel=allSel.filter(d=>d.type==='global'),stdSkip=allSel.filter(d=>d.type!=='global')
  const rows=sel.map(d=>{const used=(d.targets||[]).filter(t=>t.status!=='失败').map(t=>t.shopIdx);const opts=stores.filter(s=>shopPipeline(s)==='global'&&s.merchantId===d.merchantId&&!db.disabled.includes(s.i)&&!used.includes(s.i)&&!shopPriceIssue(d,s));return {d,opts}})
  return modal('批量分配店铺（追加发布目标）',`<p class="hintTxt">只为<b>全球商品草稿</b>追加目标店铺（每个站点限 1 家已升级 CNSC 店铺，可多选同一草稿不同站点，且只能选同一 merchant 下的店）。分配后进入「待发布」，再到采集箱 / 发布弹窗提交任务。</p>${stdSkip.length?`<p class="hintTxt">跳过 ${stdSkip.length} 份普通商品草稿（${stdSkip.map(d=>esc(d.name||d.id)).join('、')}）：未升级 / 本土 / SIP 店铺没有全球商品层，草稿认领时已绑定店铺，发布直接走 <code>product.add_item</code>，无需分配店铺。</p>`:''}${rows.length?panel(['草稿','可追加的店铺（按草稿 merchant 归属）'],rows.map(({d,opts})=>[`<b>${esc(d.name)}</b><small>${d.id} · ${d.globalItemId||'未创建全球'} · merchant ${d.merchantId}</small>`,opts.length?opts.map(s=>`<label class="pick"><input type="checkbox" class="assignShop" data-draft="${d.id}" value="${s.i}">${storeLabel(s)}<small>${s.code} · ${esc(shopKindText(s))}${d.globalItemId?' · 追加为发布目标':' · 该站点目标'}</small></label>`).join(''):'<small class="muted">该 merchant 下没有可追加的店铺（均已分配 / 待授权 / 价格区间不符）</small>'])).replace(/<div class="wrap">/,'<div class="wrap assignWrap">'):(stdSkip.length?'':'<p>选中项里没有全球商品草稿。</p>')}<div class="actions">${btn('取消','draftCancel')}${rows.some(r=>r.opts.length)?`<button class="primary" data-act="batchAssignDo">确认分配</button>`:''}</div>`,true)
 }
 if(act==='batchAssignDo'){
  const boxes=[...dialog.querySelectorAll('.assignShop:checked')];if(!boxes.length)return notify('请至少勾选一个店铺')
  let n=0
  boxes.forEach(el=>{const d=getDraft(el.dataset.draft),si=+el.value,s=stores[si];if(!d||!s||d.type!=='global'||shopPipeline(s)!=='global'||s.merchantId!==d.merchantId)return;d.targets=d.targets||[];if(d.targets.some(t=>t.shopIdx===si))return;d.targets.push({shopIdx:si,shopRegion:s.code,taskId:null,status:'待发布',itemId:null,failReason:'',fromClaim:true});d.updatedAt=nowStr();log(si,'批量分配目标店铺 · '+(d.name||d.id)+' → '+s.name,{draftId:d.id});n++})
  picked.clear();save();dialog.close();notify('已为草稿追加 '+n+' 个目标店铺');return render()
 }
 if(act==='batchExport'){
  const sel=[...picked].map(getDraft).filter(Boolean)
  if(!sel.length)return
  const escCsv=v=>'"'+String(v??'').replace(/"/g,'""')+'"'
  const head=['草稿ID','商品名称','类型','发布链路','状态','全球商品ID','类目','merchant/店铺','认领人','负责人','SKU数','最低售价CNY','总库存','目标店铺','创建时间','更新时间']
  const lines=[head.map(escCsv).join(',')].concat(sel.map(d=>[d.id,d.name||'',d.type==='standard'?'普通商品草稿':'全球商品草稿',d.type==='standard'?'product.add_item（shop 级）':'add_global_item → create_publish_task（merchant 级）',draftState(d),d.globalItemId||'',d.categoryName||'',d.type==='standard'?stores[d.shopIdx].name:'merchant '+d.merchantId,userName(d.claimedBy),d.assignee?userName(d.assignee):'',(d.models||[]).length,d.models&&d.models.length?Math.min(...d.models.map(m=>+m.price||0)):'',(d.models||[]).reduce((a,m)=>a+(+m.stock||0),0),(d.targets||[]).map(t=>stores[t.shopIdx]?.code+' '+stores[t.shopIdx]?.name+'('+t.status+')').join(' / '),d.createdAt||'',d.updatedAt||''].map(escCsv).join(',')))
  try{const blob=new Blob(['\ufeff'+lines.join('\n')],{type:'text/csv;charset=utf-8'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='采集箱草稿_'+new Date().toISOString().slice(0,10)+'.csv';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);notify('已导出 '+sel.length+' 条草稿为 CSV')}catch(_){notify('导出失败：浏览器不支持 Blob 下载')}
  log(stores[0]?.i??0,'批量导出采集箱草稿 '+sel.length+' 条（'+sel.map(d=>d.id).join('、')+'）')
  save();return render()
 }
 if(act==='batchPublish'){
  const ids=[...picked],plan=batchPublishPlan(ids)
  const {globalGroups,productRows,skipped}=plan,totalTasks=plan.globalTasks+plan.productTasks
  const gBlock=globalGroups.length?`<h4 class="formSec">A 组 · 全球商品链路（merchant 级：add_global_item → create_publish_task → get_publish_task_result）</h4>${panel(['商品 / merchant','第 1 步 · 全球商品','第 2 步 · 目标店铺（shop_id_list）','任务数'],globalGroups.map(g=>[`<b>${esc(g.d.name)}</b><small>${g.d.id} · merchant ${g.merchantId} · ${esc(g.merchantName)}</small>`,g.createGlobal?`<span class="tag warn">新建 · add_global_item</span><small>该份失败只跳过本 merchant 组，不影响其他组</small>`:`<span class="tag">复用 ${esc(g.globalItemId)}</span><small>不重复创建全球商品</small>`,g.shops.map(s=>`${storeLabel(s)}<small>${s.code} · ${esc(shopKindText(s))}</small>`).join('<br>'),g.shops.length]))}`:'<p class="muted">A 组：本批没有需要走全球商品链路的草稿。</p>'
  const pBlock=productRows.length?`<h4 class="formSec">B 组 · 普通商品链路（shop 级：product.add_item，每店独立创建，无全球商品层）</h4>${panel(['商品','目标店铺 / 类型','说明'],productRows.map(r=>[`<b>${esc(r.d.name)}</b><small>${r.d.id}</small>`,`${storeLabel(r.shop)}<small>${r.shop.code} · ${esc(shopKindText(r.shop))}</small>`,'不创建全球商品，直接调用 <code>product.add_item</code> 在当前店铺上架']))}`:'<p class="muted">B 组：本批没有普通商品链路（未升级 / 本土 / SIP 店铺）的草稿。</p>'
  const sBlock=skipped.length?`<h4 class="formSec">C 组 · 跳过（不创建任务）</h4><ul class="pfList">${skipped.map(x=>`<li class="warn">⚠ ${esc(x.d.name||x.d.id)}（${x.d.id}）：${esc(x.reason)}</li>`).join('')}</ul>`:''
  return modal('批量发布 · 分批执行计划',`<div class="pubSummary"><b>${globalGroups.length+productRows.length}</b> 份草稿可发布 · 创建 <b>${plan.globalCreate}</b> 个全球商品 · 提交 <b>${totalTasks}</b> 个发布任务（A 全球链路 ${plan.globalTasks} + B 普通商品链路 ${plan.productTasks}）· 跳过 <b>${skipped.length}</b> 份</div>
   <p class="hintTxt">执行顺序：① A 组按 merchant 逐份 add_global_item（幂等，失败只阻塞该草稿）；② A 组按 global_item_id + shop_id_list 提交 create_publish_task，B 组逐店提交 product.add_item；③ 轮询结果写回发布记录，部分失败只重试失败的那一条，不影响其他分组。</p>
   ${gBlock}${pBlock}${sBlock}
   <div class="actions">${btn('取消','draftCancel')}${totalTasks?`<button class="primary" data-act="batchPublishConfirm">创建 ${totalTasks} 个发布任务${plan.globalCreate?'（含新建 '+plan.globalCreate+' 个全球商品）':''}</button>`:''}</div>`,true)
 }
 if(act==='batchPublishConfirm'){
  const plan=batchPublishPlan([...picked])
  const ids=[],fail=[];let gTasks=0,pTasks=0,gCreated=0,gFail=0
  // 阶段 1+2：A 组逐 merchant 创建全球商品 → 提交发布任务；单个 merchant 失败不影响其他组与 B 组
  plan.globalGroups.forEach(g=>{
   const d=g.d
   if(!d.globalItemId){const gid=createGlobalItem(d);if(!gid){gFail++;fail.push((d.name||d.id)+'：'+(lastGlobalErr||'add_global_item 失败'));return}gCreated++}
   g.shops.forEach(s=>{const t=createTaskForDraft(d,s.i);if(t){ids.push(t.taskId);gTasks++}})
  })
  // B 组：普通商品逐店 product.add_item 任务（与 A 组互不影响）
  plan.productRows.forEach(r=>{const t=createTaskForDraft(r.d,r.shop.i);if(t){ids.push(t.taskId);pTasks++}})
  picked.clear();save();dialog.close()
  if(ids.length)kickTasks(ids)
  const base=ids.length?('已创建 '+ids.length+' 个发布任务（A 全球链路 '+gTasks+' / B 普通商品链路 '+pTasks+'）'+(gCreated?'，新建全球商品 '+gCreated+' 个':'')):'没有创建发布任务'
  const skipN=plan.skipped.length
  notify(base+(skipN?'；跳过 '+skipN+' 份（'+plan.skipped.map(x=>(x.d.name||x.d.id)+'：'+x.reason).join('；')+'）':'')+(gFail?'；'+gFail+' 个全球商品创建失败已跳过（'+fail.join('；')+'），其余分组不受影响':''))
  render();return
 }
 if(act==='batchRemove'){
  const sel=[...picked].map(getDraft).filter(Boolean)
  const removable=sel.filter(canRemoveDraft),blocked=sel.filter(d=>!canRemoveDraft(d))
  return modal('批量移除草稿',`<p>将移除 ${removable.length} 条尚未创建全球商品、且没有发布任务的草稿${removable.length?'：'+removable.map(d=>`<b>${esc(d.name||d.id)}</b>（${d.id}）`).join('、'):''}</p>${blocked.length?`<p class="hintTxt">以下 ${blocked.length} 条不能草稿移除（已创建全球商品或已有发布任务）：${blocked.map(d=>`${esc(d.name||d.id)}（${d.id} · ${d.globalItemId?'已创建 '+d.globalItemId:'有发布任务'}）`).join('、')}；请到在线商品 / 发布记录处理。</p>`:''}<div class="actions">${btn('取消','draftCancel')}${removable.length?`<button class="primary" data-act="batchRemoveConfirm">确认移除 ${removable.length} 条</button>`:''}</div>`,true)
 }
 if(act==='batchRemoveConfirm'){
  let n=0
  ;[...picked].forEach(id=>{const d=getDraft(id);if(d&&canRemoveDraft(d)){log(d.shopIdx??(d.targets?.[0]?.shopIdx??stores.findIndex(s=>s.merchantId===d.merchantId)),'批量移除草稿 · '+(d.name||d.id),{draftId:id});db.drafts=db.drafts.filter(x=>x.id!==id);n++}})
  picked.clear();save();dialog.close();notify('已移除 '+n+' 条草稿');return render()
 }
 if(act==='taskRetry'){
  const t=db.publishTasks.find(x=>x.taskId===key);if(!t)return
  if(t.status==='待核实')return notify('该任务结果待核实，请先「重新查询结果」确认失败后再重新发布，避免重复创建 MPSKU')
  t.status='待发布';t.failReason='';t.updatedAt=nowStr();t.itemId=null;t.operator=state.user;t.attempt=(t.attempt||1)+1
  const d=getDraft(t.draftId),tgt=d&&(d.targets||[]).find(x=>x.taskId===t.taskId)
  if(tgt){tgt.status='待发布';tgt.failReason=''}
  log(t.shopIdx,'重新提交发布任务 '+t.taskId+'（第 '+t.attempt+' 次 · 复用 '+(t.globalItemId||'商品草稿')+'） · '+t.productName,{draftId:t.draftId,taskId:t.taskId})
  dialog.close();save();render();notify('已重新提交发布任务 '+t.taskId);kickTasks([t.taskId]);return
 }
 if(act==='taskQuery'){
  const t=db.publishTasks.find(x=>x.taskId===key);if(!t)return
  if(t.status!=='待核实')return notify('仅「待核实」任务需要重新查询结果')
  t.status='发布中';t.updatedAt=nowStr();t.operator=state.user
  const d=getDraft(t.draftId),tgt=d&&(d.targets||[]).find(x=>x.taskId===t.taskId)
  if(tgt)tgt.status='发布中'
  log(t.shopIdx,'重新查询发布任务结果 '+t.taskId+'（global_product.get_publish_task_result） · '+t.productName,{draftId:t.draftId,taskId:t.taskId})
  dialog.close();save();render();notify('已重新查询 '+t.taskId+'（get_publish_task_result），等待结果…')
  // 模拟轮询：先进入发布中，再按实际校验 settle
  setTimeout(()=>{const x=db.publishTasks.find(y=>y.taskId===t.taskId);if(x&&x.status==='发布中'){settleTask(t.taskId);save();render();const done=db.publishTasks.find(y=>y.taskId===t.taskId);notify('查询结果：'+t.taskId+' → '+(done?done.status:'—'))}},900)
  return
 }
 if(act==='viewShopItem'){
  const [shopIdx,itemId]=parseSiKey(key)
  state.tab='店铺商品';state.q=String(itemId);state.fShop=String(shopIdx);state.fSite='';state.fType='';state.fOrigin='';state.sTab='全部';state.pendingTab=''
  notify('已定位店铺商品 item_id '+itemId)
  return go('商品管理/在线商品')
 }
 if(act==='viewGlobalTab'){
  state.tab='全球商品';state.q=key||'';state.fSite='';state.fShop='';state.gTab='全部'
  if(current.id==='商品管理/在线商品')return render()
  state.pendingTab='全球商品';return go('商品管理/在线商品')
 }
 if(act==='siTab'){state.sTab=key||'全部';return render()}
 if(act==='gTab'){state.gTab=key||'全部';return render()}
 if(act==='onlineNew')return onlineNewModal()
 if(act==='fieldPerm')return fieldPermModal()
 if(act==='siDetail')return onlineShopItemDetail(key)
 if(act==='globalView')return openGlobalDetail(key)
 if(act==='globalDelete'){
  const d=getDraft(key);if(!d)return
  const pubs=(d.targets||[]).filter(t=>t.status==='成功'&&t.itemId)
  return modal('删除全球商品',`<p>确认删除全球商品 <b>${esc(d.name)}</b>（${d.globalItemId}）？</p>
   <p class="hintTxt">调用 <b>global_product.delete_global_item</b>。全球商品不支持上下架，只能删除；删除后会<b>级联删除</b>所有已发布的店铺商品（MPSKU），不可恢复。</p>
   ${pubs.length?`<div class="formErr"><b>将一并删除 ${pubs.length} 个店铺商品：</b><ul>${pubs.map(t=>`<li>${stores[t.shopIdx].name}（${stores[t.shopIdx].code}）· item_id ${t.itemId}</li>`).join('')}</ul></div>`:'<p class="muted">该全球商品尚未发布到任何店铺。</p>'}
   <div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="globalConfirmDelete" data-key="${d.id}">确认删除${pubs.length?'（级联 '+pubs.length+' 个）':''}</button></div>`,true)
 }
 if(act==='globalConfirmDelete'){
  const d=getDraft(key);if(!d)return
  const gid=d.globalItemId
  const cas=db.shopItems.filter(si=>gid&&si.globalItemId===gid)
  cas.forEach(si=>log(si.shopIdx,'级联删除店铺商品 · '+si.name+'（global_product.delete_global_item）'))
  db.shopItems=db.shopItems.filter(si=>!(gid&&si.globalItemId===gid))
  db.drafts=db.drafts.filter(x=>x.id!==key)
  save();dialog.close();notify('已删除全球商品'+(cas.length?'，级联删除 '+cas.length+' 个店铺商品':''));return render()
 }
 if(act==='siPrice')return sitePriceModal(key)
 if(act==='siPriceSave'){
  const [shopIdx,itemId]=parseSiKey(key),si=getShopItem(shopIdx,itemId),s=stores[shopIdx],cur=siteCurrency[s.code],hint=$('#spHint')
  if(!si)return
  const vals=[...dialog.querySelectorAll('.spPrice')].map(el=>+el.value)
  if(vals.length!==si.models.length||vals.some(p=>!p||p<s.priceLimit[0]||p>s.priceLimit[1]))return hint.textContent='售价必须在 '+fmtCur(s.priceLimit[0],cur)+' – '+fmtCur(s.priceLimit[1],cur)+' 之间（price_limit）。'
  const changed=si.models.map((m,i)=>m.price!==vals[i])
  if(!changed.some(Boolean)){dialog.close();notify('未检测到修改，未调用任何 API');if(gpCtx){const gid=gpCtx;render();return openGlobalDetail(gid)}return render()}
  si.models=si.models.map((m,i)=>changed[i]?{...m,price:vals[i]}:m);si.updatedAt=nowStr()
  const txt=si.models.filter((m,i)=>changed[i]).map(m=>`${m.label||'默认'} ${fmtCur(m.price,cur)}`).join('、')
  log(shopIdx,'单店改价 · '+si.name+'（product.update_price → '+txt+'；仅本店）')
  save();dialog.close();notify('已按 product.update_price 更新本店价格：'+txt+'（仅 '+s.name+'）')
  if(gpCtx){const gid=gpCtx;render();return openGlobalDetail(gid)}
  return render()
 }
 if(act==='globalStock'){
  const d=getDraft(key);if(!d){if(gpCtx)return openGlobalDetail(gpCtx);return render()}
  return globalStockModal(key)
 }
 if(act==='globalStockSave'){
  const d=getDraft(key),hint=$('#gsHint');if(!d)return
  const locs=merchantLocIds(d.merchantId),els=[...dialog.querySelectorAll('.gsLoc')]
  const vals=d.models.map(()=>null)
  let bad=els.length!==d.models.length*locs.length
  els.forEach(el=>{const v=+el.value,gi=+el.dataset.gi;if(el.value===''||isNaN(v)||v<0||v!==Math.floor(v))bad=true;if(!vals[gi])vals[gi]={};vals[gi][el.dataset.loc]=v})
  if(bad)return hint.textContent='每个仓库的库存都必须是不小于 0 的整数。'
  const changed=d.models.map((g,i)=>JSON.stringify(globalLocs(g))!==JSON.stringify(Object.fromEntries(locs.map(l=>[l,vals[i][l]??0]))))
  if(!changed.some(Boolean)){dialog.close();notify('未检测到修改，未调用任何 API');if(gpCtx){const gid=gpCtx;render();return openGlobalDetail(gid)}return render()}
  d.models=d.models.map((g,i)=>{if(!changed[i])return g;const loc=Object.fromEntries(locs.map(l=>[l,vals[i][l]??0]));return {...g,loc,stock:sumVals(loc)}});d.updatedAt=nowStr()
  let n=0
  ;(d.targets||[]).filter(t=>t.status==='成功'&&t.itemId).forEach(t=>{
   const s=stores[t.shopIdx],si=getShopItem(t.shopIdx,t.itemId);if(!si)return
   si.models=si.models.map((m,mi)=>{
    const g=globalModelOf(d,si,m)||d.models[mi];if(!g)return m
    const vis=shopVisibleLocs(s,g)
    return {...m,locStocks:vis,stock:sumVals(vis)}
   })
   si.updatedAt=nowStr();n++
   log(t.shopIdx,'同步多仓库存 · '+si.name+'（global_product.update_stock → '+si.models.map(m=>m.label+' '+Object.entries(m.locStocks||{}).map(([k,v])=>k+' '+v).join('+')+'='+m.stock).join('、')+'）')
  })
  log(stores.findIndex(s=>s.merchantId===d.merchantId),'更新全球多仓库存 · '+d.name+'（global_product.update_stock → '+d.models.map(g=>g.label+' '+Object.entries(globalLocs(g)).map(([k,v])=>k+' '+v).join('+')+'='+gTotal(g)).join('、')+'；同步 '+n+' 个站点）')
  save();dialog.close();notify('已通过 global_product.update_stock 按仓库更新 '+d.name+' 库存，同步 '+n+' 个站点（各店按绑定仓取库存）')
  if(gpCtx){const gid=gpCtx;render();return openGlobalDetail(gid)}
  return render()
 }
 if(act==='siEdit')return openShopItemEdit(key)
 if(act==='siSave'){
  const [shopIdx,itemId]=parseSiKey(key),si=getShopItem(shopIdx,itemId),s=stores[shopIdx],cur=siteCurrency[s.code]
  if(!si)return
  const name=($('#siName').value||'').trim(),desc=($('#siDesc')?.value||'').trim(),days=+$('#siDays')?.value||0
  const cod=$('#siCod')?$('#siCod').checked:siCod(si)
  const logi=[...dialog.querySelectorAll('.siLogi:checked')].map(el=>el.value)
  const prices=[...dialog.querySelectorAll('.smPrice')].map(el=>+el.value)
  const stockEls=[...dialog.querySelectorAll('.smStock')],stocks=stockEls.map(el=>+el.value)
  const locked=si.origin==='global',hint=$('#siHint')
  if(!name)return hint.textContent='请填写商品标题（item_name）。'
  if(name.length>120)return hint.textContent='商品标题不能超过 120 字符。'
  if(!(days>=1&&days<=10))return hint.textContent='发货天数 days_to_ship 需在 1–10 之间。'
  if(!logi.length)return hint.textContent='请至少选择一个物流渠道（logistic_info）。'
  if(prices.length!==si.models.length||prices.some(p=>!p||p<s.priceLimit[0]||p>s.priceLimit[1]))return hint.textContent='售价必须在 '+fmtCur(s.priceLimit[0],cur)+' – '+fmtCur(s.priceLimit[1],cur)+' 之间（price_limit）。'
  if(!locked&&stocks.some(q=>q<0||isNaN(q)))return hint.textContent='库存不能小于 0。'
  const calls=[]
  const oldInfo={name:si.name,desc:siDesc(si),days:siDays(si),logi:siLogi(si).join(','),cod:siCod(si)}
  if(oldInfo.name!==name||oldInfo.desc!==desc||oldInfo.days!==days||oldInfo.logi!==logi.join(',')||oldInfo.cod!==cod)calls.push('product.update_item（标题/描述/发货天数/logistic_info/cod）')
  if(si.models.some((m,i)=>m.price!==prices[i]))calls.push('product.update_price（'+si.models.length+' 个 model）')
  const stockChanged=!locked&&si.models.some((m,i)=>((s.fulfill&&m.sellerStock!=null?m.sellerStock:m.stock)!==stocks[i]))
  if(stockChanged)calls.push('product.update_stock（seller_stock）')
  if(!calls.length){dialog.close();notify('未检测到修改，未调用任何 API');return render()}
  si.name=name;si.description=desc;si.daysToShip=days;si.cod=cod;si.logistics=logi
  si.models=si.models.map((m,i)=>{
   const out={...m}
   if(m.price!==prices[i])out.price=prices[i]
   if(stockChanged){const v=stocks[i];if(s.fulfill&&m.sellerStock!=null){out.sellerStock=v;out.stock=v+(m.shopeeStock??0)}else out.stock=v}
   return out
  })
  si.updatedAt=nowStr()
  log(shopIdx,'更新店铺商品 · '+name+'（'+calls.join(' / ')+'）')
  save();dialog.close();notify('已更新店铺商品：'+calls.join(' + '))
  if(gpCtx){const gid=gpCtx;render();return openGlobalDetail(gid)}
  return render()
 }
 if(act==='siToggle'){
  const [shopIdx,itemId]=parseSiKey(key),si=getShopItem(shopIdx,itemId);if(!si)return
  const un=si.status!=='下架'
  si.status=un?'下架':'在售';si.updatedAt=nowStr()
  log(shopIdx,(un?'下架店铺商品 · ':'重新上架店铺商品 · ')+si.name+'（product.unlist_item unlist:'+un+'）');save();notify(un?'已下架（模拟 product.unlist_item unlist:true）':'已上架（模拟 product.unlist_item unlist:false）');
  if(gpCtx){const gid=gpCtx;render();return openGlobalDetail(gid)}
  return render()
 }
 if(act==='siDelete'){
  const [shopIdx,itemId]=parseSiKey(key),si=getShopItem(shopIdx,itemId);if(!si)return
  return modal('删除店铺商品',`<p>确认删除 <b>${esc(si.name)}</b>（item_id ${si.itemId} · ${stores[shopIdx].name}）？将调用 product.delete_item（本机模拟，不可恢复）。${si.origin==='global'?'<br><small>仅删除当前店铺的店铺商品（MPSKU），全球商品 '+si.globalItemId+' 仍保留，其他站点商品不受影响。</small>':''}</p><div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="siConfirmDelete" data-key="${key}">确认删除</button></div>`)
 }
 if(act==='siConfirmDelete'){
  const [shopIdx,itemId]=parseSiKey(key),si=getShopItem(shopIdx,itemId);if(!si)return
  db.shopItems=db.shopItems.filter(x=>!(x.shopIdx===shopIdx&&x.itemId===itemId));siPicked.delete(key);log(shopIdx,'删除店铺商品 · '+si.name+'（product.delete_item）');save();dialog.close();notify('已删除店铺商品，全球商品仍保留');
  if(gpCtx){const gid=gpCtx;render();return openGlobalDetail(gid)}
  return render()
 }
 if(act==='siBatch'){
  const items=pickedShopItems()
  if(!items.length)return
  const mode=key
  if(mode==='on'||mode==='off'){
   const up=mode==='on'
   return modal(up?'批量上架':'批量下架',`<p>对 ${items.length} 个店铺商品逐条调用 <b>product.unlist_item</b>（unlist: ${up?'false':'true'}）。${up?'':'<br><small>仅下架店铺商品（MPSKU），不影响全球商品。</small>'}</p>${batchItemList(items)}<div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="siBatchDo" data-key="${mode}">确认${up?'上架':'下架'}</button></div>`,true)
  }
  if(mode==='price'){
   return modal('批量改价',`<p>${items.length} 个商品统一设置售价：逐条调用 <b>product.update_price</b>（每次 1 个 item_id，覆盖该商品全部 model），按各店铺 price_limit 校验。</p>
    <label class="full">统一售价（站点币种）<input id="bPrice" type="number" min="0" step="0.01" placeholder="输入后按各店铺价格区间校验"></label>${batchItemList(items)}
    <p class="hintTxt">已升级 CNSC 的店铺商品可单店覆盖价格；若全球商品开启价格同步（set_sync_field），下次全球改价会重新覆盖本店。</p>
    <p id="bHint" class="danger"></p>
    <div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="siBatchDo" data-key="price">确认改价</button></div>`,true)
  }
  if(mode==='stock'){
   const locked=items.filter(si=>si.origin==='global'),ok=items.filter(si=>si.origin!=='global')
   return modal('批量改库存',`<p>${ok.length} 个商品统一设置库存：逐条调用 <b>product.update_stock</b>（仅 seller_stock）。</p>
    ${locked.length?`<div class="formErr"><b>以下 ${locked.length} 个商品来自全球商品，不能通过 product.update_stock 改库存：</b><ul>${locked.map(si=>`<li>${esc(si.name)} · ${stores[si.shopIdx].name} → 请到「全球商品」编辑库存（global_product.update_stock 会同步所有已发布 MPSKU）</li>`).join('')}</ul></div>`:''}
    <label class="full">统一库存（件）<input id="bStock" type="number" min="0" step="1" placeholder="仅对可改库存的商品生效"></label>
    ${batchItemList(ok)}
    <p id="bHint" class="danger"></p>
    <div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="siBatchDo" data-key="stock">确认改库存</button></div>`,true)
  }
  if(mode==='del'){
   return modal('批量删除店铺商品',`<p>将删除 ${items.length} 个店铺商品（逐条调用 <b>product.delete_item</b>，本机模拟，不可恢复）。${items.some(si=>si.origin==='global')?'<br><small>来自全球商品的店铺商品只删当前 MPSKU，全球商品仍保留。</small>':''}</p>${batchItemList(items)}<div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="siBatchDo" data-key="del">确认删除</button></div>`,true)
  }
 }
 if(act==='siBatchDo'){
  const items=pickedShopItems()
  if(!items.length){dialog.close();return render()}
  if(key==='on'||key==='off'){
   const up=key==='on'
   items.forEach(si=>{si.status=up?'在售':'下架';si.updatedAt=nowStr();log(si.shopIdx,(up?'批量上架':'批量下架')+'店铺商品 · '+si.name+'（product.unlist_item）')})
   siPicked.clear();save();dialog.close();notify('已'+(up?'上架':'下架')+' '+items.length+' 个店铺商品');return render()
  }
  if(key==='price'){
   const v=+$('#bPrice').value,hint=$('#bHint')
   if(!(v>0))return hint.textContent='请输入大于 0 的统一售价。'
   const bad=[]
   items.forEach(si=>{const s=stores[si.shopIdx];if(v<s.priceLimit[0]||v>s.priceLimit[1])bad.push(s.name+'（'+fmtPriceRange(s)+'）')})
   if(bad.length)return hint.textContent='以下店铺超出 price_limit，未执行：'+[...new Set(bad)].join('；')
   items.forEach(si=>{si.models=si.models.map(m=>({...m,price:v}));si.updatedAt=nowStr();log(si.shopIdx,'批量改价 · '+si.name+'（product.update_price → '+fmtCur(v,siteCurrency[stores[si.shopIdx].code])+'）')})
   siPicked.clear();save();dialog.close();notify('已更新 '+items.length+' 个店铺商品的价格');return render()
  }
  if(key==='stock'){
   const v=+$('#bStock').value,hint=$('#bHint'),ok=items.filter(si=>si.origin!=='global')
   if(isNaN(v)||v<0)return hint.textContent='请输入不小于 0 的库存。'
   ok.forEach(si=>{si.models=si.models.map(m=>{const out={...m,stock:v};if(stores[si.shopIdx].fulfill){out.sellerStock=v;out.stock=v+(m.shopeeStock??0)}return out});si.updatedAt=nowStr();log(si.shopIdx,'批量改库存 · '+si.name+'（product.update_stock）')})
   siPicked.clear();save();dialog.close();notify('已更新 '+ok.length+' 个店铺商品库存'+(items.length-ok.length?'；跳过 '+(items.length-ok.length)+' 个全球商品来源商品（请到全球商品改库存）':''));return render()
  }
  if(key==='del'){
   items.forEach(si=>{db.shopItems=db.shopItems.filter(x=>!(x.shopIdx===si.shopIdx&&x.itemId===si.itemId));log(si.shopIdx,'删除店铺商品 · '+si.name+'（product.delete_item）')})
   siPicked.clear();save();dialog.close();notify('已删除 '+items.length+' 个店铺商品');return render()
  }
 }
 if(act==='siNew'){
  const std=stores.filter(s=>!s.upgraded)
  if(!std.length)return modal('新建店铺商品','<p>当前没有未升级 / 本土 / SIP 店铺。全球商品请从「新建商品」创建并发布。</p>')
  return modal('新建店铺商品 · 选择店铺','<p>未升级全球商品 / 本土店 / SIP 店铺可直接调用 <b>product.add_item</b>；已升级 CNSC 的店铺请通过全球商品发布。</p>'+std.map(s=>`<button class="result" data-act="siNewForm" data-key="${s.i}">${s.name}<small>${s.code} · ${shopKind(s).label}</small></button>`).join(''))
 }
 if(act==='siNewForm'){
  const s=stores[+key],cur=siteCurrency[s.code]
  return modal('新建店铺商品 · '+s.name,
   `<p><small>product.add_item → ${s.code}（${shopKind(s).label}）· 价格使用站点币种 ${cur} · 区间 ${fmtCur(s.priceLimit[0],cur)} – ${fmtCur(s.priceLimit[1],cur)}</small></p>
    <label class="full">商品名称 *<input id="nsName" placeholder="站点语言商品名"></label>
    <div class="fld"><span class="fLbl">类目 <em>*</em></span>${catCascadeHTML('nsCat',null,false)}</div>
    <div class="formGrid"><label>SKU *<input id="nsSku" placeholder="如 SG-ITEM-01"></label><label>售价（${cur}）*<input id="nsPrice" type="number" min="0" step="0.01"></label><label>库存 *<input id="nsStock" type="number" min="0" step="1" value="0"></label></div>
    <p id="nsHint" class="danger"></p><div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="siCreate" data-key="${s.i}">创建商品</button></div>`,true)
 }
 if(act==='siCreate'){
  const s=stores[+key],cur=siteCurrency[s.code],hint=$('#nsHint')
  const name=$('#nsName').value.trim(),cat=catById(+$('#nsCat').value),sku=$('#nsSku').value.trim(),price=+$('#nsPrice').value,stock=+$('#nsStock').value
  if(!name||!cat||!cat.leaf||!sku)return hint.textContent='请填写商品名称、叶子类目和 SKU。'
  if(!price||price<s.priceLimit[0]||price>s.priceLimit[1])return hint.textContent='售价必须在 '+fmtCur(s.priceLimit[0],cur)+' – '+fmtCur(s.priceLimit[1],cur)+' 之间。'
  if(stock<0||isNaN(stock))return hint.textContent='库存不能小于 0。'
  const si={itemId:++db.seq.item,shopIdx:s.i,globalItemId:null,origin:'local',sourceProduct:null,name,categoryName:cat.path,images:['img_ear_1'],tier:[],status:'在售',models:[{modelId:++db.seq.model,label:'默认',sku,price,stock}],updatedAt:nowStr()}
  db.shopItems.push(si);log(s.i,'新建店铺商品 · '+name+'（product.add_item）');save();dialog.close();notify('已创建店铺商品 item_id '+si.itemId);return render()
 }
 if(act==='apply'){
  if(commit()===false)return
  dialog.close();save();render();notify('已更新本机演示数据');return
 }
 if(act==='task'||act==='review'){
  const shops=act==='review'?[stores[key]]:scoped()
  if(act==='review')key='平台活动复核'
  return confirmLocal('创建任务 · '+key,shops,shops.length,()=>{
   shops.forEach(s=>{db.tasks.unshift({name:$('#strategy').value,shop:s.i,done:false});log(s.i,'创建任务 · '+$('#strategy').value)})
   state.tab='任务中心';go('AI 自动化')
  },'<p>任务类型 <select id="strategy">'+[...new Set([key,'每日经营巡检','库存预警','广告余额巡检','物流异常识别','结算差异核对'])].map(v=>'<option>'+v+'</option>').join('')+'</select></p>')
 }
 if(act==='run'){
  const t=db.tasks[key]
  return confirmLocal(t.name,[stores[t.shop]],1,()=>{t.done=true;log(t.shop,'任务模拟完成 · '+t.name)})
 }
 if(act==='ad')return confirmLocal('调整广告计划',[stores[key]],1,()=>{db.paused??={};db.paused[key]=!db.paused[key];log(+key,db.paused[key]?'暂停广告':'恢复广告')})
 if(act==='ship'){
   const rows=pending().filter(o=>stage(o)===key),next=shipping[shipping.indexOf(key)+1]
   return confirmLocal(key+' → '+next,rows.map(o=>o.shop),rows.length,()=>{rows.forEach(o=>{db.steps[o.number]=next;log(o.shop.i,o.number+' · '+next)});state.tab=next})
 }
}
function finance(name){
 const rows=scoped().map(s=>({s,...report([s]).now}))
 const net=r=>r.sales-r.refundCost-r.shipping-r.fees
 const a=report(scoped()).now
 const header=title(name,period()+' · 结算扣除退款、物流及平台等费用，预估利润再扣除采购和广告费')
 if(name==='收入明细')return header+panel(['店铺','销售额','退款','物流费','平台等费用','结算收入'],rows.map(r=>[storeLabel(r.s),...[r.sales,r.refundCost,r.shipping,r.fees,net(r)].map(money)]))
 if(name==='结算对账')return header+panel(['结算单','店铺','应结算','账单金额','差异','核对状态'],rows.map(r=>['ST1216-'+r.s.i,storeLabel(r.s),money(net(r)),money(net(r)-(r.s.i===4?36:0)),money(r.s.i===4?36:0),status(r.s.i===4?'待核查':'一致',r.s.i===4)]))
 if(name==='利润分析'){
 const tab=state.tab||'店铺利润'
 const data=tab==='市场利润'?[...new Set(scoped().map(s=>s.market))].map(m=>[m,report(scoped().filter(s=>s.market===m)).now]):rows.map(r=>[storeLabel(r.s),r])
 return header+strip('店铺利润 市场利润 商品利润 费用结构')+(tab==='商品利润'?panel(['商品','销售额','按销售占比分摊预估利润'],products.map(p=>[p.name,money(a.sku[p.i]),money(a.sku[p.i]*a.margin)])):tab==='费用结构'?panel(['费用','金额','占成交额'],[['采购',a.goods],['物流',a.shipping],['广告',a.ads],['退款',a.refundCost],['平台佣金',a.commission],['交易手续费',a.txnFee],['服务费',a.serviceFee]].map(([k,v])=>[k,money(v),pct(v/a.sales)])):panel(['维度','结算收入','采购','广告','预估利润','实际利润'],data.map(([label,r])=>[label,...[net(r),r.goods,r.ads,r.profit].map(money),'待到账核销'])))
 }
 const line=report(scoped()).daily.map(net)
 return header+cards([['销售额',money(a.sales)],['结算收入',money(net(a))],['预估经营利润',money(a.profit)],['实际利润','待核销']])+section('结算收入趋势 · 虚线为上期',trend(line.slice(state.days),line.slice(0,state.days),money),link('财务管理/结算对账','核对账单 →'))
}
const pageTabs={
 平台活动:'活动中心 跨境卖家活动 报名管理 报名结果 活动效果',
 广告投放:'广告概览 广告计划 效果分析 账户管理 操作记录',
 联盟营销:'联盟概览 公开活动 定向活动 联盟伙伴 效果分析 转化与账单',
 直播管理:'直播概览 直播计划 直播控制台 直播记录 直播复盘',
 短视频管理:'视频概览 视频列表 草稿箱 发布计划 视频分析'
}
const toolsByType={'价格促销':'折扣促销 店铺秒杀 限时促销 运费促销','优惠与转化':'优惠券 套装优惠 加购优惠 满额优惠','店铺增长':'关注有礼 精选商品 店铺分类 其他营销工具'}
function growthPage(name){
 const a=report(scoped()).now
 const tab=state.tab||pageTabs[name]?.split(' ')[0]||name
 const header=title(name,['营销总览','店铺营销','平台活动'].includes(name)?'12/16 营销日历 · 时间为店铺当地时间':period()+' · 渠道成交按演示权重分摊',btn('创建巡检任务','task',name,'primary'))+(pageTabs[name]?strip(pageTabs[name]):'')
 if(name==='店铺营销')return header+'<div class="toolbox">'+Object.entries(toolsByType).map(([k,v])=>section(k,v.split(' ').map(t=>btn(t+icon('ChevronRight',15),'task',t)).join(''))).join('')+'</div>'
 if(name==='营销总览')return header+cards([['进行中',scoped().length],['即将开始',scoped().length],['即将截止',scoped().length]])+section('营销日历',table(['日期','活动','范围','进度','操作'],[['12/16 · 18:00','年终大促报名','平台','即将截止',link('活动营销/平台活动','查看报名')],['12/16 – 12/20','满额优惠','店铺','进行中',link('活动营销/店铺营销','查看工具')],['12/21 – 12/25','节日秒杀','店铺','即将开始',link('活动营销/店铺营销','查看工具')]]))
 if(name==='平台活动')return header+panel(['店铺','活动','截止日期','状态','操作'],scoped().map(s=>[storeLabel(s),['活动中心','跨境卖家活动'].includes(tab)?'跨境年终大促':'双十二返场',tab==='活动效果'?'12/12':tab.startsWith('报名')?'12/10':'12/16 18:00',tab==='活动效果'?'成交 '+money(s.base*.35):tab.startsWith('报名')?'已通过':'即将截止',btn('创建复核任务','review',s.i)]))
 const channels=['平台活动','广告投放','联盟营销','直播管理','短视频管理']
 const contributions=r=>split(r.sales,[18,30,12,11,9,20])
 const costs=r=>[r.sales*.04,r.ads,r.sales*.012,r.sales*.025,r.sales*.018]
 if(name==='营销分析')return header+panel(['渠道','归因成交','占总销售额','投入','投入产出比'],channels.map((c,i)=>[c,money(contributions(a)[i]),pct(contributions(a)[i]/a.sales),money(costs(a)[i]),(contributions(a)[i]/costs(a)[i]).toFixed(2)]))+'<p>模拟单一渠道归因，其余 20% 为其他来源。</p>'
 const i=channels.indexOf(name),sales=contributions(a)[i],cost=costs(a)[i]
 const rows=scoped().map(s=>{
   const r=report([s]).now,v=contributions(r)[i],c=costs(r)[i]
   return {s,v,c,r}
 })
 if(name==='广告投放'){
   if(tab==='操作记录')return header+historyTable('广告')
   if(tab==='账户管理')return header+panel(['店铺','余额','状态'],rows.map(({s})=>[storeLabel(s),money(s.i===1?12:800),status(s.i===1?'余额不足':'正常',s.i===1)]))
   if(tab==='广告计划')return header+panel(['店铺','广告计划','日预算','状态','操作'],rows.map(({s})=>[storeLabel(s),products[s.i].name,money(s.base*.12),db.paused?.[s.i]?'已暂停':'投放中',btn(db.paused?.[s.i]?'恢复':'暂停','ad',s.i)]))
   return header+cards([['广告花费',money(cost)],['广告成交额',money(sales)],['ROAS',(sales/cost).toFixed(2)],['ACOS',pct(cost/sales)]])+panel(['店铺',tab==='效果分析'?'推广商品':'市场','花费','广告成交额','ROAS','支付转化率'],rows.map(({s,r,v,c})=>[storeLabel(s),tab==='效果分析'?products[s.i].name:s.market,money(c),money(v),(v/c).toFixed(2),pct(r.orders[1]/r.traffic[1])]))
 }
 if(name==='联盟营销')return header+cards([['联盟成交额',money(sales)],['预估佣金',money(cost)],['佣金率','10%'],['活跃达人',rows.length]])+panel(['店铺',tab==='公开活动'?'推广商品':'合作达人','成交额','佣金','合作状态'],rows.map(({s,v,c})=>[storeLabel(s),tab==='公开活动'?products[s.i].name:'@'+s.code+'_Studio',money(v),money(c),tab==='转化与账单'?'待结算':tab==='定向活动'?'待邀请':'合作中']))
 const live=i===3,plan=/计划|草稿|控制台/.test(tab)
 return header+(plan?'':cards([['内容成交额',money(sales)],['制作投入',money(cost)],['投入产出比',(sales/cost).toFixed(2)]]))+panel(['店铺',live?'直播场次':'视频标题',plan?'排期':'观看量',plan?'状态':'归因成交','素材'],rows.map(({s,r,v})=>[storeLabel(s),products[s.i].name+(live?' · 新品专场':' · 开箱'),plan?(tab==='草稿箱'?'未排期':'12/18 19:00'):number(r.traffic[2]*(live?2:4)),plan?(tab==='草稿箱'?'草稿':'待开始'):money(v),link('公共/素材生成','素材简报')]))
}
function automation(){
 const tab=state.tab,list=queue(),done=list.filter(t=>t.done).length
 const head=title('AI 自动化','本机任务模拟 · 需人工确认，无后台调度或平台写入',btn('＋ 创建任务','task','每日经营巡检','primary'))+strip('自动化概览 任务中心 策略管理 执行记录 异常处理','任务中心')
 if(tab==='策略管理')return head+panel(['策略','触发方式','执行限制','操作'],['每日经营巡检','库存预警','广告余额巡检','物流异常识别','结算差异核对'].map(t=>[t,'手动','需人工确认',btn('创建任务','task',t)]))
 if(tab==='执行记录')return head+historyTable('任务')
 return head+(tab==='自动化概览'?cards([['任务总数',list.length],['待人工确认',list.length-done],['模拟完成',done],['诊断跟进中',jobs().filter(t=>!t.done).length]]):'')+
 section('经营诊断',taskView())+section(tab==='异常处理'?'待人工确认':'跨店任务',listPanel(['任务','店铺','状态','操作'],list.filter(t=>tab!=='异常处理'||!t.done).map(t=>[t.name,stores[t.shop].name,t.done?'模拟完成':'待人工确认',t.done?'—':btn('确认模拟执行','run',db.tasks.indexOf(t))])))
}