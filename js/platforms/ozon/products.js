// Ozon · 商品管理（采集箱 / 在线商品：商品资料 · 价格 · 库存 / 发布记录 / 模板管理）
function ozProductPage(name){
 if(name==='采集箱')return ozDraftBox()
 if(name==='发布记录')return ozPublishPage()
 if(name==='模板管理')return ozTemplateCenter()
 const shops=ozScoped()
 if(!shops.length)return title('Ozon · '+name,'当前范围无已授权店铺')+empty('请调整顶部范围')
 return ozOnlinePage(shops)
}

// ================= 采集箱：认领 → 编辑完善（类目必填属性 / 售价 ₽ / 发货仓）→ 预检 → 发布（/v3/product/import）→ 发布记录 → 商品卡审核 =================
// 与 Shopee 的差异：Ozon 没有「全球商品」层（一店一 Client-Id、offer_id 店内唯一），一份草稿只归属一家店铺，没有 merchant 归组 / 站点占用。
const ozDraftById=id=>ozDb.drafts.find(d=>d.id===id)
const ozDraftsOfProduct=pi=>ozDb.drafts.filter(d=>d.sourceProduct===pi)
const ozDraftName=d=>d.name||'未命名商品'
const ozMember=id=>members.find(m=>m.id===id)||{}
const ozDraftHistory=(d,text)=>{(d.history=d.history||[]).unshift([nowStr().slice(5,16),text])}
const ozStockWritable=kind=>['FBS','rFBS'].includes(kind)
const ozDraftWh=d=>ozWarehouses.find(w=>w.id===d.warehouseId&&w.shop===d.shop&&w.active!==false)
const ozOfferRows=d=>d.skus?.length?d.skus.filter(x=>x.enabled!==false):[d]
function ozDraftPreflight(d){
 const items=[],add=(ok,label,hint='')=>items.push({ok:!!ok,label,hint})
 const shop=ozShop(d.shop),off=(ozDb.disabled||[]).includes(d.shop)
 add(!off&&ozonShops().some(s=>s.i===d.shop),'店铺已授权',off?shop.name+' · 待授权':shop.name+' · Client-Id '+shop.clientId)
 add(!!(d.name||'').trim(),'商品名称（name）')
 add(/^[A-Za-z0-9_.-]{1,50}$/.test(d.offerId||''),'卖家货号 offer_id（≤50 · 字母 / 数字 / _ - .）',d.offerId?'当前 '+d.offerId:'未填写')
 if(d.offerId){
  const dupP=ozDb.products.some(p=>p.shop===d.shop&&p.offerId===d.offerId&&d.productOfferId!==d.offerId)
  const dupD=ozDb.drafts.some(x=>x.id!==d.id&&x.shop===d.shop&&(x.offerId===d.offerId||ozOfferRows(x).some(r=>r.offerId===d.offerId))&&x.pubState!=='已发布')
  add(!dupP&&!dupD,'offer_id 在店铺内唯一',dupP?'与商品卡 '+d.offerId+' 重复':dupD?'与采集箱其他草稿重复':'')
 }
 add(ozCategoryAttr.some(c=>c.cat===d.cat),'Ozon 类目',d.cat||'未选择类目')
 // 名称 / 品牌已在基本信息单独校验，这里不再重复计入必填属性
 ozCatAttrs(d.cat).forEach(([n,t,req,hint])=>{if(d.skus?.length&&d.tier?.some(t=>t.name===n))return;if(req!=='必填'||n==='名称'||n==='品牌')return;const v=(d.attrs||{})[n];add(String(v||'').trim(),'必填属性：'+n+'（'+t+'）',hint||'')})
 // 属性字典值校验（/v1/description-category/attribute/values）：有字典的属性值必须命中字典，否则平台返回 ATTR_DICT_VALUE_NOT_FOUND
 ozCatAttrs(d.cat).forEach(([n])=>{if(d.skus?.length&&d.tier?.some(t=>t.name===n))return;const vals=OZ_ATTR_VALUES[n],v=String((d.attrs||{})[n]||'').trim();if(!vals||!v)return;add(vals.includes(v),'属性「'+n+'」属于属性字典',vals.includes(v)?'':'当前值「'+v+'」不在字典中')})
 add((d.images||[]).length>=1,'主图（至少 1 张 · 无水印 / 促销文案）',(d.images||[]).length?'已添加 '+d.images.length+' 张':'未添加图片')
 add(+d.price>0,'售价 (₽)',+d.price>0?ozMoney(d.price):'未填写')
 add(!(+d.oldPrice>0)||+d.oldPrice>=+d.price,'划线价 ≥ 售价',+d.oldPrice&&+d.oldPrice<+d.price?'划线价不能低于售价':'选填')
 add(!(+d.minPrice>0)||+d.price>=+d.minPrice,'售价 ≥ 促销限制（最低价）',+d.minPrice>+d.price?'售价低于最低价 '+ozMoney(d.minPrice):'选填')
 add(!!ozDraftWh(d),'发货仓（仓库与配送方式）',(ozWarehouses.find(w=>w.id===d.warehouseId)||{}).name||'未选择仓库')
 add(Number.isInteger(+d.stock)&&+d.stock>=0,'库存（非负整数）',+d.stock<0?'库存不能为负':'')
 add(+d.weight>0&&+d.weight<=25,'重量（kg · 0–25）',+d.weight>0?'当前 '+d.weight+' kg':'未填写')
 add(!!(d.dim&&+d.dim.l>0&&+d.dim.w>0&&+d.dim.h>0),'包装尺寸（cm · 长 × 宽 × 高）',d.dim&&+d.dim.l>0?`${d.dim.l}×${d.dim.w}×${d.dim.h}`:'未填写')
 add(!!String(d.brand||'').trim(),'品牌（品牌字典 · 非品牌填「Нет бренда」）')
 if(ozCatNeedsSizeChart(d.cat)){
  const sc=(ozDb.templates||[]).find(t=>t.id===d.sizeChartTplId&&t.type==='sizechart')
  add(!!(sc&&(sc.status||'active')!=='disabled'&&(!(sc.scope||{}).cat||sc.scope.cat===d.cat)),'尺码表（服装 / 鞋靴类目）',sc?'已选 '+sc.name+(sc.status==='disabled'?' · 已停用':''):'请在「编辑商品 → 尺码表」选择')
 }
 if((d.skus||[]).length){
  const active=ozOfferRows(d),issue=ozMatrixIssue(d)
  add(!issue,'规格与分组校验',issue)
  const ids=active.map(x=>x.offerId||'')
  add(ids.every(x=>/^[A-Za-z0-9_.-]{1,50}$/.test(x)),'SKU 货号 offer_id（每条 ≤50 · 字母 / 数字 / _ - .）','已选 '+active.length+' 个 SKU')
  add(new Set(ids).size===ids.length,'SKU 货号互不重复',new Set(ids).size!==ids.length?'存在重复的 SKU 货号':'')
  const taken=ozDb.products.some(p=>p.shop===d.shop&&ids.includes(p.offerId))||ozDb.drafts.some(x=>x.id!==d.id&&x.shop===d.shop&&x.pubState!=='已发布'&&[x.offerId,...ozOfferRows(x).map(r=>r.offerId)].some(id=>ids.includes(id)))
  add(active.every(s=>+s.price>=(+d.minPrice||0)),'每个变体售价均不得低于最低价')
  add(!taken,'变体货号不能与同店商品或其他草稿重复')
  add(active.every(x=>+x.price>0&&Number.isSafeInteger(+x.stock)&&+x.stock>=0),'每个 SKU 售价 > 0 且库存 ≥ 0')
  // 共用商品卡：类目必须有平台预设的变体特征；同一型号名称才合并为一张卡，规格名必须取自类目变体特征
  const va=ozCatVariantAttrs(d.cat)
  add(ozCatCanMerge(d.cat),'类目支持变体特征（可合并为一张商品卡）',ozCatCanMerge(d.cat)?'类目变体特征：'+va.join(' / '):'「'+(d.cat||'未选类目')+'」没有平台预设的变体特征，不能按型号合并为一张商品卡（可改用套装 / 相似商品）')
  add(d.groupMode==='solo'||!!String(d.model||'').trim(),'商品卡型号',String(d.model||'').trim()?'当前 '+d.model:'同一型号的变体填完全相同的值，才会合并为一张商品卡')
  const badT=(d.tier||[]).filter(t=>t.name&&va.length&&!va.includes(t.name)).map(t=>t.name)
  add(!va.length||!badT.length,'规格名取自类目变体特征',badT.length?'「'+badT.join('、')+'」不在类目变体特征（'+va.join(' / ')+'）中':'')
 }
 return items
}
const ozDraftErrors=d=>ozDraftPreflight(d).filter(x=>!x.ok)
const ozDraftLocked=d=>['处理中','待核实'].includes(ozBoxTask(d)?.status)||['部分成功','发布中','已发布'].includes(d.pubState)||!!ozBoxTask(d)?.results||!!(d.taskId&&d.skus?.length>1)
const ozDraftState=d=>['处理中','待核实'].includes(ozBoxTask(d)?.status)?'发布中':d.pubState||(ozDraftErrors(d).length?'编辑中':'待发布')
const ozDraftCard=d=>d.productOfferId?ozP(d.shop+'|'+d.productOfferId):null
// 采集箱弹窗统一摘要条（与在线商品 ozProdHero 同骨架）：缩略图 / 名称 / 草稿与货号 / 店铺 / 状态
function ozDraftHero(d){
 const src=d.sourceProduct!=null?products[d.sourceProduct]:null
 return `<div class="ozDlgHero"><span class="ozOlThumb">${icon((src&&src.icon)||'Box',20)}</span><div class="ozDlgHeroTx"><b>${esc(ozDraftName(d))}</b><div class="ozOlMeta"><code>${esc(d.id)}</code><code>${esc(d.offerId||'—')}</code><span>${esc(ozShop(d.shop).name)}</span></div></div><span class="ozDlgHeroSt">${ozBadge(ozDraftState(d))}</span></div>`
}
// 草稿负责准备商品，任务负责导入结果，商品按店铺和成功货号定位。
function ozBoxTask(d){
 const t=d.taskId&&ozTaskById(d.taskId)
 return t&&t.shop===d.shop&&t.draftId===d.id?t:null
}
function ozBoxOffers(d){
 const t=ozBoxTask(d)
 const ids=t?.results?t.results.filter(r=>r.status==='成功').map(r=>r.offerId):t?.status==='成功'?ozTaskOffers(t):[d.productOfferId]
 return ids.filter(id=>id&&ozP(d.shop+'|'+id))
}
function ozBoxRules(d){
 const st=ozDraftState(d),t=ozBoxTask(d),failed=st==='发布失败',partial=st==='部分成功'
 const live=st==='发布中'||!!(t&&(['处理中','待核实'].includes(t.status)||ozSkuLive(t).length))
 const edit=!live&&!ozDraftLocked(d),check=edit||failed
 const retry=!live&&(partial||failed)&&t?ozRetryCount(t,d):0
 return {st,t,edit,check,live,retry,query:live&&!!t&&['待核实','处理中'].includes(t.status),
  publish:edit&&st==='待发布'&&!ozDraftErrors(d).length,price:edit&&ozOfferRows(d).length>0&&ozOfferRows(d).every(x=>+x.price>0),stock:edit&&ozOfferRows(d).length>0&&!!ozDraftWh(d)&&ozStockWritable(ozDraftWh(d).kind),
  copy:!live&&!partial&&(!failed||edit),cross:!live&&(!failed||edit||!!t?.results)&&ozonShops().some(x=>x.i!==d.shop)}
}
const ozBoxPicked=()=>[...new Set(state.ozDpick||[])].map(ozDraftById).filter(d=>d&&ozInScope(d.shop))
function ozDraftActs(d,detail=false){
 const {st,t,edit,query,retry}=ozBoxRules(d),ro=roleOf()==='只读'
 const action=(label,act,id=d.id)=>[label,act,id]
 const record=t?action(ro?'任务详情':'发布记录',ro?'ozTaskDetail':'ozBoxRecord',ro?t.id:d.id):null
 const info=action('草稿详情','ozBoxInfo')
 const online=ozBoxOffers(d).length?action('查看在线商品','ozBoxOnline'):null
 const check=action('预检','ozBoxCheck')
 let pair
 if(ro)pair=[online||record||info,online?record:null]
 else if(st==='编辑中')pair=[action('编辑商品','ozDEdit'),check]
 else if(st==='待发布')pair=[action('发布商品','ozDPublish'),action('编辑商品','ozDEdit')]
 else if(st==='发布中')pair=[t?action('查看进度','ozTaskDetail',t.id):info,query?action('刷新结果','ozTaskQuery',t.id):null]
 else if(st==='部分成功')pair=[t?.results?action('处理失败变体','ozBoxFailed'):info,record?action('查看结果','ozTaskDetail',t.id):online]
 else if(st==='发布失败'){
  const next=t?.results?action('处理失败变体','ozBoxFailed'):retry?action('重新发布','ozBoxRetry'):edit?action('修复并发布','ozDEdit'):info
  pair=[next,t?.results?action('查看原因','ozBoxReason'):t?action('查看原因','ozTaskDetail',t.id):check]
 }else pair=[online||info,record]
 const buttons=pair.filter(a=>a&&(!detail||a!==info)).map(([label,act,id],i)=>btn(label,act,id,i?'':'primary')).join('')
 return detail?buttons:`<div class="dxActs">${buttons}<button type="button" class="dxMoreBtn" data-act="ozDMore" data-key="${esc(d.id)}" aria-label="更多操作" title="更多操作">⋯</button></div>`
}
const OZ_DRAFT_TIP={'编辑中':'编辑商品，按预检清单补齐资料','待发布':'核对货号与报价后确认发布','发布中':'处理中或待核实，只查询不重发','部分成功':'保留成功货号，只处理失败变体','发布失败':'先看原因，修复资料或重试确认失败项','已发布':'导入已完成，审核、分组及可售情况请查看在线商品'}
function ozBoxDock(){
 const rows=ozBoxPicked().map(ozBoxRules)
 const actions=[['publish','批量发布','ozDBatchPub'],['check','批量预检','ozBoxChecks'],['query','批量查询','ozBoxQuery'],['retry','重试失败项','ozBoxRetry'],['price','批量改价','ozDBatchPrice'],['stock','批量改库存','ozDBatchStock'],['cross','跨店复制','ozDRepub'],['export','导出','ozDBatchExport'],['edit','删除','ozDBatchDel']]
 return `<div class="ozBoxDock"><strong>已选 ${rows.length} 份（跨页）</strong>${actions.map(([key,label,act])=>{
  const n=rows.filter(r=>key==='export'||r[key]).length
  return n?`<button type="button" data-act="${act}" class="${key==='edit'?'risk':''}" title="对勾选中符合条件的 ${n} 份草稿执行">${label} <b>${n}</b></button>`:''
 }).join('')}${btn('取消选择','ozDClearPick')}</div>`
}
// 复制时按目标店铺检查占用，后缀与原货号合计不超过 50 位。
const ozOfferTaken=(shop,oid,self)=>!!oid&&((self&&self.shop===shop&&(self.offerId===oid||ozOfferRows(self).some(r=>r.offerId===oid)))||ozDb.products.some(p=>p.shop===shop&&p.offerId===oid)||ozDb.drafts.some(x=>x.id!==(self&&self.id)&&x.shop===shop&&x.pubState!=='已发布'&&(x.offerId===oid||ozOfferRows(x).some(r=>r.offerId===oid))))
function ozOfferNext(shop,base,self,reserved){
 if(!base||!ozOfferValid(base))return ''
 for(let i=1;i<=999;i++){
  const suffix=i===1?'':'-'+i,code=base.slice(0,50-suffix.length)+suffix
  if(!reserved?.has(shop+'|'+code)&&!ozOfferTaken(shop,code,self))return code
 }
 return ''
}
function ozRepubPlan(d,shop,reserved){
 const base=d.offerId||('OZ-'+d.id),offerId=ozOfferNext(shop,base,d,reserved)
 const used=new Set(reserved);used.add(shop+'|'+offerId)
 const skus=(d.skus||[]).map(x=>{
  const code=ozOfferNext(shop,x.offerId||base,d,used)
  used.add(shop+'|'+code)
  return {...x,offerId:code}
 })
 const ids=skus.length?skus.map(x=>x.offerId):[offerId]
 return {shop,offerId,skus,changed:offerId!==base||skus.some((x,i)=>x.offerId!==(d.skus||[])[i].offerId),ok:!!offerId&&ids.every(Boolean)&&new Set(ids).size===ids.length}
}

function ozBoxTable(head,rows){
 return `<div class="wrap"><table class="ozBoxTable"><thead><tr>${head.map(x=>'<th>'+esc(x)+'</th>').join('')}</tr></thead><tbody class="ozVRows">${rows.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`
}
function ozBoxReport(id,kind,previous){
 const rows=ozBoxSources(id)
 if(!rows.length)return notify('请选择当前范围内的草稿')
 const check=kind==='check',retry=kind==='retry',title=check?'发布预检':retry?'重试失败项':'查询发布结果'
 const allowed=[],lines=rows.map(d=>{
  const rule=ozBoxRules(d),t=rule.t
  const ok=rule[kind]
  if(ok)allowed.push(d)
  let reason=OZ_DRAFT_TIP[rule.st],action=''
  if(check&&ok){
   const errors=ozDraftErrors(d)
   reason=errors.length?errors.map(x=>esc(x.label+(x.hint?' · '+x.hint:''))).join('<br>'):'资料预检通过'
   if(rule.st==='发布失败')reason=esc(d.failReason||t?.failReason||'上次导入失败')+'<br>'+reason
   if(roleOf()!=='只读')action=rule.edit?btn(errors.length?'去完善':'编辑商品','ozDEdit',d.id):t?btn('查看结果','ozTaskDetail',t.id):''
  }else if(retry&&ok){
   const ids=t.results?ozBatchReady(t).map(x=>x.r.offerId):[d.offerId]
   reason='仅重试 '+ids.length+' 个货号 · '+esc(ids.slice(0,4).join('、'))+(ids.length>4?' 等':'')
   if(t.results&&ozSkuFail(t).length>ids.length)reason+='<br>另有 '+(ozSkuFail(t).length-ids.length)+' 项需先修复'
  }else if(ok)reason=esc(t.id+' · '+t.status+'，查询原任务，不重复提交')
  else reason='跳过 · '+esc(retry&&t?.results&&ozSkuFail(t).length&&!rule.live?'失败项需先修复，请查看变体结果':reason)
  return [esc(d.id)+'<br>'+esc(ozShop(d.shop).short),esc(ozDraftName(d)),ozBadge(rule.st),reason,action||(!check&&t?btn('任务详情','ozTaskDetail',t.id):'')]
 })
 const ids=allowed.map(d=>ozBoxTask(d)?.id)
 const signature=JSON.stringify(allowed.map(d=>{
  const t=ozBoxTask(d)
  return [d.id,t?.id,t?.status,t?.attempt,retry&&t?.results?ozBatchReady(t).map(x=>x.r.offerId):d.offerId]
 }))
 if(previous&&signature===previous.signature&&ids.length)return ozPubAct({act:kind==='retry'?'ozTaskBatchRetryDo':'ozTaskBatchQueryDo'},ids)
 if(previous)notify('勾选或任务状态已变化，请重新核对')
 const submit=!check&&allowed.length?btn(retry?'确认重试':'确认查询','ozBoxRun',kind,'primary'):''
 modal(title,`<div class="ozVHero"><b>${id?'当前':'已选'} ${rows.length} 份 · ${check?'检查':'可执行'} ${allowed.length} 份</b><span>跳过 ${rows.length-allowed.length} 份${retry?' · 不重复提交成功货号':''}</span></div>
 ${ozBoxTable(['草稿 / 店铺','商品','状态',check?'预检结果':'执行范围','操作'],lines)}
 <div class="actions">${btn('关闭','draftCancel')}${submit}</div>`,true,'ozMgDlg')
 if(submit)dialog.ozBoxRun={id,kind,signature}
}
function ozBoxAct(act,id){
 if(act==='ozBoxClear'){
  state.ozBoxFocus=null;state.ozQ='';state.ozAu='';state.ozPg=1;state.ozPick=[];return render()
 }
 if(act==='ozBoxRun'){
  const prev=dialog.ozBoxRun
  if(roleOf()==='只读'||!prev||prev.kind!==id||!dialog.querySelector('[data-act=ozBoxRun]'))return
  dialog.ozBoxRun=null
  return ozBoxReport(prev.id,id,prev)
 }
 const d=id?ozDraftById(id):null
 if(id&&(!d||!ozInScope(d.shop)))return notify('草稿已移除或不在当前店铺范围')
 const t=d&&ozBoxTask(d)
 if(act==='ozBoxInfo')return ozDraftDetailModal(id)
 if(act==='ozBoxPreview')return ozDraftPublishModal(id,true)
 if(act==='ozBoxCheck'||act==='ozBoxChecks')return ozBoxReport(id,'check')
 if(act==='ozBoxOnline'){
  const offers=ozBoxOffers(d)
  if(!offers.length)return notify('未找到已导入的货号，请查看任务详情')
  state.ozBoxFocus={id,shop:d.shop,offers}
  state.ozOvNext='资料'
  return go('ozon/商品管理/在线商品')
 }
 if(act==='ozBoxRecord'&&t){
  state.ozBoxRecord=t.id
  return go('ozon/商品管理/发布记录')
 }
 if(act==='ozBoxReason'&&t?.results){
  return modal('失败原因 · '+esc(t.id),ozBoxTable(['货号','规格','失败原因'],ozSkuFail(t).map(r=>[esc(r.offerId),esc(r.spec),esc(r.reason||'请核对变体信息')]))+
   `<div class="actions">${btn('关闭','draftCancel')}${btn('处理失败变体','ozBoxFailed',id,'primary')}</div>`,true,'ozMgDlg')
 }
 if(roleOf()==='只读')return
 if(act==='ozBoxFailed'&&t?.results)return ozSkuModal(t,true)
 if(act==='ozBoxQuery'||act==='ozBoxRetry')return ozBoxReport(id,act==='ozBoxRetry'?'retry':'query')
}
let ozDraftPageIds=[]
function ozDraftBox(){
 const all=ozDb.drafts.filter(d=>ozInScope(d.shop))
 const states=['编辑中','待发布','发布中','部分成功','发布失败','已发布']
 const cur=state.ozDs||'',q=(state.ozQ||'').toLowerCase(),dsh=state.ozDsh||'',dsrc=state.ozDsrc||''
 const base=all.filter(d=>!dsh||d.shop===+dsh).filter(d=>!dsrc||((d.source||{}).type||'公共采集')===dsrc)
 const cnt=s=>base.filter(d=>ozDraftState(d)===s).length
 const list=base.filter(d=>!cur||ozDraftState(d)===cur)
  .filter(d=>!q||[d.id,d.offerId,...ozOfferRows(d).map(x=>x.offerId),d.name,d.cat,d.sourceProduct!=null?((products[d.sourceProduct]||{}).name||''):''].join(' ').toLowerCase().includes(q))
  .sort((a,b)=>String(b.updatedAt||'').localeCompare(String(a.updatedAt||'')))
 const pg=ozPage(list,10)
 ozDraftPageIds=pg.rows.map(d=>d.id)
 const picked=(state.ozDpick||[]).filter(id=>list.some(d=>d.id===id));state.ozDpick=picked
 const canPick=roleOf()!=='只读'
 const canCreate=canPick&&ozScoped().length>0
 const head=`<div class="dxHead">
  <div class="dxHeadL"><h1>采集箱</h1><span class="dxSub">共 ${base.length} 份草稿 · 新建商品或认领素材，完善规格后预览发布</span></div>
  <div class="dxHeadR">${link('公共/素材库','从素材库认领')}${canCreate?`<button data-act="ozDNewTpl" title="按商品模板创建草稿 · 每店 1 份">${icon('Layers',14)} 按模板创建</button><button class="primary" data-act="ozDNew">${icon('Plus',14)} 新建商品</button>`:''}</div>
 </div>`
 const tabCls=k=>k==='已发布'?' ok':k==='编辑中'||k==='发布失败'?' bad':k==='待发布'||k==='部分成功'?' warn':''
 const tabBar=`<div class="dxPills">${['全部',...states].map(k=>{const v=k==='全部'?'':k;return `<button type="button" data-act="ozFilter" data-f="ozDs" data-key="${v}" class="${cur===v?'on':''}${tabCls(k)}" title="${esc(OZ_DRAFT_TIP[k]||'全部状态的草稿')}"><i class="dot"></i>${k} <b>${k==='全部'?base.length:cnt(k)}</b></button>`}).join('')}</div>`
 const shopOrder=[...new Set(all.map(d=>d.shop))]
 const filters=`<div class="dxFilters">
  <div class="dxSearch">${icon('Search',15)}<input class="q" data-ozq value="${esc(state.ozQ||'')}" placeholder="搜索商品名称 / offer_id / 草稿 ID / 类目"></div>
  <select data-ozdshop aria-label="店铺筛选" ${ozScoped().length<2?'hidden':''}><option value="">全部店铺</option>${shopOrder.map(i=>`<option value="${i}" ${String(dsh)===String(i)?'selected':''}>${esc(ozShop(i).name)}</option>`).join('')}</select>
  <select data-ozdsrc aria-label="来源筛选"><option value="">全部来源</option>${['公共采集','手工新建','模板创建'].map(t=>`<option value="${t}" ${dsrc===t?'selected':''}>${t}</option>`).join('')}</select>
 </div>`
 const ST_CLS={'编辑中':'warn','待发布':'info','部分成功':'warn','发布中':'info','发布失败':'bad','已发布':'ok'}
 const rows=pg.rows.map(d=>{
  const st=ozDraftState(d),errs=st==='编辑中'?ozDraftErrors(d):[],src=d.source||{},sh=ozShop(d.shop),wh=ozWarehouses.find(w=>w.id===d.warehouseId)
  const p=d.sourceProduct!=null?products[d.sourceProduct]:null,srcType=src.type||'公共采集',imgs=(d.images||[]),av=(d.images||[]).length&&ozImgIsFile(d.images[0])
  const claimed=ozMember(d.claimedBy).name||'—',assignee=ozMember(d.assignee).name||'—',card=ozDraftCard(d)
  const priceSub=d.price?`划 ${d.oldPrice?ozNum(d.oldPrice):'—'} · 低 ${d.minPrice?ozNum(d.minPrice):'—'}`:'待定价'
  const priceTip=d.price?`划线价 ${d.oldPrice?ozMoney(d.oldPrice):'—'} · 促销限制（最低价）${d.minPrice?ozMoney(d.minPrice):'—'}`:'尚未定价'
  const stSub=st==='已发布'&&ozBoxTask(d)?.results?ozBoxOffers(d).length+' 个已导入':st==='部分成功'?ozSkuSummary(ozTaskById(d.taskId)):st==='编辑中'?`待完善 ${errs.length} 项`:st==='发布中'?`${d.taskId||'—'}${ozTaskById(d.taskId)&&ozTaskById(d.taskId).status==='待核实'?' · 待核实':''}`:st==='已发布'&&card?`商品卡${card.audit}`:st==='发布失败'?(d.failReason||'任务未受理'):''
  const stTitle=st==='发布失败'?`${d.taskId||''} ${d.failReason||''}`.trim():stSub
  return [
   ...(canPick?[`<input type="checkbox" data-act="ozDPick" data-key="${esc(d.id)}" ${picked.includes(d.id)?'checked':''} aria-label="选择${esc(ozDraftName(d))}">`]:[]),
   `<div class="ozOlProd"><span class="ozOlThumb${imgs.length&&!av?' no':''}">${av?`<img src="${esc(d.images[0])}" alt="">`:icon((p&&p.icon)||'Box',20)}</span><div class="ozOlProdTx"><b title="${esc(ozDraftName(d))}">${esc(ozDraftName(d))}</b><div class="ozOlMeta ozNS"><code>${esc(d.id)}</code><code title="offer_id">${esc(d.offerId||'—')}</code><span class="ozTag ${srcType==='手工新建'?'':'info'}"${p?` title="货源：${esc(p.name)}"`:''}>${esc(srcType)}</span></div><div class="ozOlMeta ozNS"><span class="ozOlCat" title="${esc(d.cat||'未选类目')}">${esc(d.cat||'未选类目')}</span>${imgs.length?'':'<span class="ozDkMiss" title="至少上传 1 张主图">缺主图</span>'}</div></div></div>`,
   `<div class="ozOlShop">${ozShopCell(d.shop)}<div class="ozOlMeta ozNS"><span class="ozTag ${/FBO/.test(sh.scheme)?'info':'warn'}" title="履约方式">${esc(sh.scheme)}</span></div></div>`,
   `<b class="ozOlNum">${d.price?ozMoney(d.price):'—'}</b><span class="ozOlSub ozNS" title="${esc(priceTip)}">${priceSub}</span>`,
   `<b class="ozOlNum">${ozNum(d.stock)}</b><span class="ozOlSub ozNS" title="${esc(wh?wh.name:'未选仓库')}">${esc(wh?wh.name:'未选仓库')}</span>`,
   `<b class="ozOlNum ozNS" title="${esc(assignee)}">${esc(assignee)}</b>${claimed===assignee?'':`<span class="ozOlSub ozNS" title="认领人 ${esc(claimed)}">认领 ${esc(claimed)}</span>`}`,
   `<div class="ozDraftSt"><span class="ozOlState ${ST_CLS[st]||'gray'}">${esc(st)}</span>${stSub?(st==='发布失败'?`<button type="button" class="ozDkWhy" title="${esc(stTitle)}" data-act="ozTaskDetail" data-key="${esc(d.taskId||'')}">${esc(stSub)}</button>`:`<span class="ozOlSub ozNS${st==='编辑中'?' danger':''}" title="${esc(stTitle)}">${esc(stSub)}</span>`):''}</div>`,
   ozDraftActs(d)
  ]
 })
 const allChecked=pg.rows.length&&pg.rows.every(d=>picked.includes(d.id))
 const headPick=canPick?`<input type="checkbox" data-act="ozDPickAll" ${allChecked?'checked':''} aria-label="全选当前页">`:''
 const cols=['商品 / 来源','店铺 / 履约','售价（₽）','库存 / 发货仓','负责人','状态','操作']
 const widths=[...(canPick?['40px']:[]),'auto','108px','96px','96px','76px','110px','230px']
 const body=pg.rows.length?`<article class="card ozOlCard ozDkCard ozTidy"><div class="wrap"><table class="ozOlTbl ozDkTbl"><colgroup>${widths.map(w=>`<col style="width:${w}">`).join('')}</colgroup><thead><tr>${[...(canPick?[`<th>${headPick}</th>`]:[]),...cols.map(c=>`<th>${c}</th>`)].join('')}</tr></thead><tbody>${rows.map(r=>'<tr>'+r.map(c=>`<td>${c}</td>`).join('')+'</tr>').join('')}</tbody></table></div></article>`
  :empty('当前筛选下没有采集箱草稿 · '+link('公共/素材库','去公共素材库认领')+(canCreate?' 或点右上角「新建商品」/「按模板创建」':''))
 const bulk=canPick&&picked.length?ozBoxDock():''
 return `<div class="dxWrap">${head}${tabBar}${filters}${bulk}${body}${ozPager(pg)}</div>`
}
// 采集箱行内 ⋯ 菜单：只放低频与危险动作；高频动作（主操作 / 编辑 / 任务 / 商品卡 / 详情）都直接摆在操作列
function ozDraftMoreModal(id){
 const d=ozDraftById(id);if(!d||!ozInScope(d.shop))return
 const st=ozDraftState(d),src=d.source||{}
 const it=(ic,title,desc,act,cls='',extra='')=>`<button type="button" class="ozMoreIt${cls?' '+cls:''}" data-act="${act}" data-key="${esc(d.id)}"${extra}><i>${icon(ic,15)}</i><span><b>${title}</b><small>${desc}</small></span></button>`
 const grp=(t,items)=>items.filter(Boolean).length?`<div class="ozMoreGrp"><h5>${t}</h5><div>${items.filter(Boolean).join('')}</div></div>`:''
 const view=[]
 if(src.url||src.productId!=null||src.platform)view.push(it('Link','查看货源','来源 '+esc(src.type||'公共采集')+(src.platform?' · '+esc(src.platform):'')+(src.cost>0?' · 采购成本 ¥'+src.cost:''),'ozDSource'))
 view.push(it('ListChecks','草稿详情','查看原始资料、提交记录和流转历史','ozDetail','',' data-kind="draft"'))
 const flow=[],rules=ozBoxRules(d),write=roleOf()!=='只读'
 if(st==='待发布')view.push(it('ListChecks','商品预览','查看规格、图片、定价和库存','ozBoxPreview'))
 if(st==='部分成功'&&ozBoxOffers(d).length)view.push(it('ListChecks','查看在线商品','仅查看已成功的货号','ozBoxOnline'))
 if(rules.t&&['发布中','发布失败','部分成功'].includes(st))view.push(it('ListChecks','任务记录','查看当前任务及提交记录','ozBoxRecord'))
 if(write&&rules.copy)flow.push(it('Copy','复制为新商品','在本店生成新草稿，使用新货号','ozDCopy'))
 if(write&&rules.cross)flow.push(it('Copy','复制到其他店铺','创建新草稿，不会直接发布','ozDRepub'))
 const del=write&&rules.edit?it('TriangleAlert','删除草稿','删除后无法恢复，已有发布记录保留','ozDDelete','ozMoreIt--danger'):''
 const tip=OZ_DRAFT_TIP[st]
 modal('更多操作 · '+esc(ozDraftName(d)),`${ozDraftHero(d)}${tip?`<div class="ozDlgNote">${icon('ShieldCheck',15)}<span>${esc(tip)}</span></div>`:''}<div class="ozMoreMenu">${grp('查看',view)}${grp('流转',flow)}${grp('危险操作',[del])}</div><div class="actions">${btn('关闭','draftCancel')}</div>`,true,'ozOlMoreDlg')
}
// 复制产生独立草稿，不沿用原任务、平台商品或跨店库存。
function ozBoxSources(id){
 const items=id?[ozDraftById(id)]:ozBoxPicked()
 return items.filter(d=>d&&ozInScope(d.shop))
}
function ozDRepublishModal(id){
 const sources=ozBoxSources(id)
 if(!sources.some(d=>ozBoxRules(d).cross))return notify('当前没有可跨店复制的草稿')
 const targets=ozonShops().filter(x=>sources.some(d=>x.i!==d.shop))
 modal('复制到其他店铺',`<p class="ozMergeTip">已选 ${sources.length} 份 · 可多选已授权的目标店铺。跳过原店，不提交发布。新草稿保留规格和价格，清空条码、库存及原分组关联。部分成功会复制整份草稿，重试请回原任务。</p>
 <div class="ozBoxStores">${targets.map(x=>`<label><input type="checkbox" name="ozRepubShop" value="${x.i}">${esc(x.name)} · ${esc(x.scheme)}</label>`).join('')}</div>
 <div id="ozBoxPlan"></div><div class="actions">${btn('取消','draftCancel')}${btn('创建草稿','ozDRepubDo',id,'primary')}</div>`,true,'ozMgDlg')
 dialog.querySelectorAll('[name=ozRepubShop]').forEach(el=>el.onchange=()=>ozBoxPlan(id))
 ozBoxPlan(id)
}
function ozBoxPlan(id,commit=false){
 const box=document.getElementById('ozBoxPlan')
 if(!box||roleOf()==='只读')return
 const picks=[...dialog.querySelectorAll('[name=ozRepubShop]:checked')].map(el=>+el.value)
 const targets=ozonShops().filter(s=>picks.includes(s.i))
 const reserved=new Set(),plans=[]
 for(const d of ozBoxSources(id)){
  const rule=ozBoxRules(d)
  for(const shop of targets){
   const wh=ozWarehouses.find(w=>w.shop===shop.i&&w.active!==false)
   const plan=ozRepubPlan(d,shop.i,reserved)
   const why=d.shop===shop.i?'跳过原店':!rule.cross?'当前状态不可复制':!wh?'无可用发货仓':!plan.ok?'无法分配唯一货号':''
   if(!why)for(const row of [plan,...plan.skus])reserved.add(shop.i+'|'+row.offerId)
   plans.push({d,shop,wh,plan,why})
  }
 }
 const ready=plans.filter(x=>!x.why)
 const signature=JSON.stringify(plans.map(x=>[x.d.id,x.d.updatedAt,x.shop.i,x.wh?.id,x.why,x.plan.offerId,x.plan.skus.map(r=>r.offerId)]))
 if(!commit||box.dataset.plan!==signature){
  box.dataset.plan=signature
  box.innerHTML=plans.length?ozBoxTable(['来源草稿','目标店铺','新货号 / 跳过原因'],plans.map(({d,shop,plan,why})=>[esc(d.id)+' · '+esc(ozDraftName(d)),esc(shop.name),esc(why||plan.offerId+(plan.changed?' · 已调整货号':''))])):'<p class="hintTxt">请选择目标店铺查看货号分配。</p>'
  const b=dialog.querySelector('[data-act=ozDRepubDo]')
  b.disabled=!ready.length;b.textContent='创建 '+ready.length+' 份草稿'
  if(commit)notify('店铺或草稿发生变化，请重新确认')
  return
 }
 if(!ready.length)return
 const now=nowStr().slice(5,16)
 if(ozVCommit(()=>{
  for(const {d,shop,wh,plan} of ready){
   const clone=JSON.parse(JSON.stringify(d))
   const skus=plan.skus.map(x=>({...x,stock:0,barcode:'',demoBusy:false,demoUnknown:false}))
   ozDb.drafts.unshift({...clone,id:'OD-'+(++ozDb.seq.draft),shop:shop.i,warehouseId:wh.id,offerId:plan.offerId,skus,stock:0,barcode:'',anchorOffer:'',groupMode:d.groupMode==='solo'?'solo':'create',model:d.groupMode==='solo'||!skus.length?'':plan.offerId,
    taskId:null,pubState:'',failReason:'',productOfferId:'',claimedBy:state.user,claimedAt:now,assignee:state.user,createdAt:now,updatedAt:now,
    history:[[now,'从 '+d.id+' 复制到 '+shop.name+'，请核对仓库、价格、尺码表和库存']]})
  }
 })){
  Object.assign(state,{ozDs:'',ozQ:'',ozDsh:'',ozDsrc:'',ozPg:1,ozDpick:[]})
  render();notify('已复制 '+ready.length+' 份草稿，跳过 '+(plans.length-ready.length)+' 份。请在目标店铺范围核对库存后发布')
 }
}
// —— 新建 / 复制 / 删除 / 批量改价 / 批量改库存 / 批量发布 / 批量删除：统一弹窗表单（摘要条 + 指标 + 字段级校验 + 影响清单） ——
const ozOfferValid=v=>/^[A-Za-z0-9_.-]{1,50}$/.test(v||'')
// 新建草稿：先填目标店铺 / 名称 / 货号 / 类目（选填），创建后再进编辑弹窗补全其余资料；取消不产生空草稿
function ozDraftNewModal(){
 const shops=ozScoped()
 if(!shops.length)return notify('当前没有已授权的 Ozon 店铺')
 const leaves=ozCatTree().flatMap(g=>g.leaves.map(l=>l.cat))
 modal('新建商品',`<p class="hintTxt">先填写基本信息，下一步选择单规格或多规格。已有同款只需在「管理变体」里新增颜色或尺码。</p>
  <div class="ozFormGrid">
   <label class="ozFld full">目标店铺<em>发布到哪家店</em><select id="ozDNShop">${shops.map(s=>`<option value="${s.i}">${esc(s.name)} · ${esc(s.scheme)}</option>`).join('')}</select><span class="ozFldErr"></span></label>
   <label class="ozFld full">商品名称<em>name · 必填</em><input id="ozDNName" maxlength="120" placeholder="如：TWS 蓝牙耳机 Pro 降噪版"><span class="ozFldErr"></span></label>
   <label class="ozFld">卖家货号 offer_id<em>字母 / 数字 / _ - . · ≤50 · 店内唯一</em><input id="ozDNOffer" maxlength="50" placeholder="如 OZ-EAR-001"><span class="ozFldErr"></span></label>
   <label class="ozFld">Ozon 类目<em>选填，也可稍后在编辑弹窗选择</em><select id="ozDNCat"><option value="">暂不选择类目</option>${leaves.map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join('')}</select><span class="ozFldErr"></span></label>
  </div>
  <div class="ozDlgNote">${icon('ShieldCheck',15)}<span>创建后草稿为「编辑中」，在编辑弹窗补齐必填项并通过预检后变为「待发布」；未创建前取消不会留下空草稿。</span></div>
  <div class="actions">${btn('取消','draftCancel')}<button class="primary" id="ozDNGo" data-act="ozDNewDo">下一步，完善商品信息</button></div>`,true)
 ozDraftNewLive()
}
// 新建草稿：名称 / 店铺 / 货号格式与店铺内唯一性实时校验
function ozDraftNewLive(){
 if(!document.getElementById('ozDNShop'))return
 const g=i=>((document.getElementById(i)||{}).value||'').trim()
 const si=+g('ozDNShop'),name=g('ozDNName'),oid=g('ozDNOffer'),cat=g('ozDNCat')
 const eS=ozScoped().some(s=>s.i===si)?'':'请选择已授权店铺'
 const eN=!name?'请填写商品名称':''
 const eO=!oid?'请填写卖家货号 offer_id':(!ozOfferValid(oid)?'offer_id 只能由字母 / 数字 / _ - . 组成，1–50 位':(ozOfferTaken(si,oid,null)?'该店铺内已存在 offer_id '+oid+'（草稿或商品卡），请换一个':''))
 const eC=cat&&!ozCategoryAttr.some(c=>c.cat===cat)?'未登记的类目':''
 ozMarkErr('ozDNShop',eS);ozMarkErr('ozDNName',eN);ozMarkErr('ozDNOffer',eO);ozMarkErr('ozDNCat',eC)
 const b=document.getElementById('ozDNGo');if(b)b.disabled=!!(eS||eN||eO||eC)
}
// 复制为新草稿：同店铺复制，新 offer_id 自动按占用顺延且可修改，创建后直接进编辑弹窗
let ozDraftCopySrc=''
function ozDraftCopyModal(id){
 const d=ozDraftById(id);if(!d||!ozInScope(d.shop)||!ozBoxRules(d).copy)return notify('草稿当前不可复制')
 ozDraftCopySrc=id
 const sh=ozShop(d.shop),base=d.offerId||('OZ-'+d.id),sug=ozOfferNext(d.shop,base,null)||(base+'-2')
 modal('复制为新草稿 · '+esc(ozDraftName(d)),`${ozDraftHero(d)}
  <div class="ozFormGrid">
   <label class="ozFld full">新商品名称<em>默认沿用原名</em><input id="ozDCName" maxlength="120" value="${esc(ozDraftName(d))}"><span class="ozFldErr"></span></label>
   <label class="ozFld full">新卖家货号 offer_id<em>同店铺唯一 · 已按占用自动顺延，可自行修改</em><input id="ozDCOffer" maxlength="50" value="${esc(sug)}"><span class="ozFldErr"></span></label>
  </div>
  <div class="ozDlgMeta"><span>目标店铺 <b>${esc(sh.name)}</b></span><span>Client-Id <b>${esc(sh.clientId||'—')}</b></span><span>规格 <b>${(d.skus||[]).length>1?(d.skus.length+' 个变体'):'单规格'}</b></span><span>主图 <b>${(d.images||[]).length}</b> 张</span></div>
  <div class="ozDlgNote">${icon('Copy',15)}<span>复制到同一店铺：带类目、属性、规格 SKU、主图、价格、库存与详情；清空发布任务、商品卡与失败原因，变体货号一并重新分配，创建后进入编辑弹窗确认再发布。</span></div>
  <div class="actions">${btn('取消','draftCancel')}<button class="primary" id="ozDCCopyDo" data-act="ozDCopyDo" data-key="${esc(d.id)}">创建草稿并编辑</button></div>`,true)
 ozDraftCopyLive()
}
// 复制为新草稿：新名称 / 新 offer_id 实时校验（格式 + 同店铺唯一）
function ozDraftCopyLive(){
 const src=ozDraftById(ozDraftCopySrc);if(!src||!document.getElementById('ozDCOffer'))return
 const g=i=>((document.getElementById(i)||{}).value||'').trim()
 const name=g('ozDCName'),oid=g('ozDCOffer')
 const eN=!name?'请填写商品名称':''
 const eO=!oid?'请填写卖家货号 offer_id':(!ozOfferValid(oid)?'offer_id 只能由字母 / 数字 / _ - . 组成，1–50 位':(ozOfferTaken(src.shop,oid,null)?'该店铺内已存在 offer_id '+oid+'（草稿或商品卡），请换一个':''))
 ozMarkErr('ozDCName',eN);ozMarkErr('ozDCOffer',eO)
 const b=document.getElementById('ozDCCopyDo');if(b)b.disabled=!!(eN||eO)
}
function ozDraftCopyDo(id){
 const src=ozDraftById(id);if(!src||!ozInScope(src.shop)||!ozBoxRules(src).copy)return notify('草稿当前不可复制')
 const g=i=>((document.getElementById(i)||{}).value||'').trim()
 const name=g('ozDCName'),offerId=g('ozDCOffer')
 if(!name){ozFldErr('ozDCName','请填写商品名称');return notify('请填写商品名称')}
 if(!ozOfferValid(offerId)){ozFldErr('ozDCOffer','offer_id 只能由字母 / 数字 / _ - . 组成，1–50 位');return notify('offer_id 只能由字母 / 数字 / _ - . 组成，1–50 位')}
 if(ozOfferTaken(src.shop,offerId,null)){ozFldErr('ozDCOffer','该店铺内已存在 offer_id '+offerId+'（草稿或商品卡），请换一个');return notify('该店铺内已存在 offer_id '+offerId+'，请换一个')}
 const now=nowStr().slice(5,16),nid='OD-'+(++ozDb.seq.draft),cl=JSON.parse(JSON.stringify(src))
 const used=new Set([cl.shop+'|'+offerId])
 const skus=(cl.skus||[]).map(x=>{
  const code=ozOfferNext(cl.shop,x.offerId||offerId,src,used)
  used.add(cl.shop+'|'+code)
  return {...x,offerId:code,barcode:'',demoUnknown:false,demoBusy:false}
 })
 if(skus.some(x=>!x.offerId)){ozDb.seq.draft--;return notify('无法分配唯一货号，请换一个货号后重试')}
 ozDb.drafts.unshift({...cl,id:nid,name,offerId,skus,anchorOffer:'',groupMode:cl.groupMode==='solo'?'solo':'create',model:cl.groupMode==='solo'||!skus.length?'':offerId,taskId:null,pubState:'',failReason:'',productOfferId:'',claimedBy:state.user,claimedAt:now,assignee:state.user,createdAt:now,updatedAt:now,history:[[now,'复制自 '+src.id+'（新 offer_id '+offerId+'，店内唯一）']]})
 if(!ozSave()){ozDb.drafts.splice(0,1);ozDb.seq.draft-=1;return notify('保存失败，未创建草稿，请重试')}
 dialog.close();notify('已复制为新草稿 '+nid+'（offer_id '+offerId+'），确认后即可发布')
 render();return ozDraftEditModal(nid)
}
// 删除草稿（单个 / 批量）：统一走弹窗确认，不用浏览器 confirm
function ozDraftDeleteModal(id){
 const d=ozDraftById(id);if(!d)return
 if(ozDraftLocked(d))return notify('「'+ozDraftState(d)+'」草稿不可删除')
 modal('删除草稿 · '+esc(ozDraftName(d)),`${ozDraftHero(d)}
  <div class="ozDlgMeta"><span>offer_id <b>${esc(d.offerId||'—')}</b></span><span>发布任务 <b>${esc(d.taskId||'无')}</b></span><span>流转记录 <b>${(d.history||[]).length}</b> 条</span></div>
  <div class="ozDlgNote warn">${icon('TriangleAlert',15)}<span>删除后不可恢复，草稿的类目属性、主图、规格 SKU 与流转记录一并移除${d.taskId?'；发布任务 '+esc(d.taskId)+' 保留在「发布记录」但无法再重发':''}。${d.sourceProduct!=null?'需要重新上架可从公共素材库重新认领。':''}</span></div>
  <div class="actions">${btn('取消','draftCancel')}<button class="dangerBtn" data-act="ozDDeleteDo" data-key="${esc(d.id)}">确认删除</button></div>`,true)
}
function ozDraftBpDeleteModal(){
 const all=ozBoxPicked()
 const del=all.filter(d=>ozBoxRules(d).edit),lock=all.filter(d=>!del.includes(d))
 if(!del.length)return notify('所选草稿均为「发布中 / 部分成功 / 已发布」，不可删除')
 modal('批量删除草稿 · '+del.length+' 份',`<div class="ozDlgMeta"><span>已选 <b>${all.length}</b> 项</span><span>将删除 <b>${del.length}</b></span><span>跳过 <b>${lock.length}</b>${lock.length?'（锁定状态）':''}</span></div>
  <div class="ozDlgPicks">${del.map(d=>`<span class="skip">${esc(d.id)} ${esc(ozDraftName(d).slice(0,10))} · ${esc(ozDraftState(d))}</span>`).join('')}${lock.map(d=>`<span>${esc(d.id)} 保留 · ${esc(ozDraftState(d))}</span>`).join('')}</div>
  <div class="ozDlgNote warn">${icon('TriangleAlert',15)}<span>删除后不可恢复；关联发布任务保留留痕但无法再重发。已关联导入结果或仍在处理的草稿会跳过并保留勾选。</span></div>
  <div class="actions">${btn('取消','draftCancel')}<button class="dangerBtn" data-act="ozDBatchDelDo">确认删除（${del.length}）</button></div>`,true)
}
// 批量改价：同一套规则同时驱动实时预览与提交（比例 / 统一售价，含全部变体，低于最低价跳过）
function ozDraftBpPricePlan(){
 const picked=ozBoxPicked()
 const mode=((document.getElementById('ozBPmode')||{}).value)||'pct'
 const raw=((document.getElementById('ozBPval')||{}).value||'').trim(),v=raw===''?NaN:+raw
 const rows=picked.map(dr=>{
  if(ozDraftLocked(dr))return {dr,ok:false,why:ozDraftState(dr)+' · 关联任务锁定'}
  if(!ozBoxRules(dr).price)return {dr,ok:false,noprice:true,why:'未填写售价'}
  if(raw===''||!Number.isFinite(v))return {dr,ok:false,need:true,why:'待填写数值'}
  if(mode==='pct'&&(!v||v<=-100))return {dr,ok:false,bad:true,why:'调整比例不能为 0 或 ≤ -100%'}
  if(mode==='fixed'&&!(v>0))return {dr,ok:false,bad:true,why:'固定售价必须大于 0'}
  const active=ozOfferRows(dr)
  const prices=active.map(x=>+((mode==='pct'?+x.price*(1+v/100):v).toFixed(2)))
  if(prices.some(x=>!Number.isFinite(x)||x<=0))return {dr,ok:false,bad:true,why:'新售价须大于零'}
  if(prices.some((x,i)=>x<Math.max(+dr.minPrice||0,+active[i].minPrice||0)))return {dr,ok:false,low:true,why:'低于商品或变体最低价'}
  if(prices.some((x,i)=>{const old=+active[i].oldPrice||+dr.oldPrice;return old>0&&old<x}))return {dr,ok:false,low:true,why:'高于划线价，请先核对报价'}
  const range=a=>[...new Set([Math.min(...a),Math.max(...a)])].map(x=>ozMoney(x)).join(' – ')
  return {dr,ok:true,from:range(active.map(x=>+x.price)),to:range(prices),prices}
 })
 return {rows,mode,raw,v,ok:rows.filter(r=>r.ok)}
}
function ozDraftBpPricePreview(){
 const box=document.getElementById('ozBPprev');if(!box)return
 const pl=ozDraftBpPricePlan(),bad=pl.rows.find(r=>r.bad)
 const f=document.getElementById('ozBPval'),fl=f&&f.closest('.ozFld')
 if(fl){fl.classList.toggle('bad',!!bad);const e=fl.querySelector('.ozFldErr');if(e)e.textContent=bad?bad.why:''}
 const unit=document.getElementById('ozBPunit');if(unit)unit.textContent=pl.mode==='pct'?'如 -10 表示降 10%，5 表示涨 5%':'统一设为该售价（₽）'
 const m=document.getElementById('ozBPmeta');if(m)m.innerHTML=`<span>已选 <b>${pl.rows.length}</b> 项</span><span>可改价 <b>${pl.ok.length}</b></span><span>跳过 <b>${pl.rows.length-pl.ok.length}</b></span>`
 box.innerHTML=pl.rows.map(r=>r.ok?`<span class="chg">${esc(r.dr.id)} ${esc(r.from)} → ${esc(r.to)}</span>`:`<span class="skip">${esc(r.dr.id)} · ${esc(r.why)}</span>`).join('')||'<span>未选择草稿</span>'
 const go=document.getElementById('ozBPgo');if(go){go.textContent='确认改价（'+pl.ok.length+'）';go.disabled=!pl.ok.length}
}
function ozDraftBpPriceModal(){
 const all=ozBoxPicked();if(!all.length)return
 modal('批量改价 · '+all.length+' 份草稿',`<div class="ozDlgMeta" id="ozBPmeta"></div>
  <div class="ozFormGrid">
   <label class="ozFld">调价方式<em>仅调整启用的货号</em><select id="ozBPmode"><option value="pct">按比例调整（%）</option><option value="fixed">统一设置固定售价（₽）</option></select></label>
   <label class="ozFld">数值<em id="ozBPunit">如 -10 表示降 10%</em><input id="ozBPval" type="number" step="0.01" placeholder="如 -10"><span class="ozFldErr"></span></label>
  </div>
  <div id="ozBPprev" class="ozDlgPicks"></div>
  <div class="ozDlgNote">${icon('ShieldCheck',15)}<span>只改采集箱草稿售价，发布时随 <code>/v3/product/import</code> 生效；仅对启用货号按同一规则计算，不修改划线价。低于最低价、高于划线价、已锁定或未定价的草稿会跳过并保留勾选。</span></div>
  <div class="actions">${btn('取消','draftCancel')}<button class="primary" id="ozBPgo" data-act="ozDBatchPriceDo">确认改价</button></div>`,true)
 ozDraftBpPricePreview()
}
// 批量改库存：只处理有效 FBS / rFBS 仓且未锁定的草稿，逐份显示发货仓与现有库存
function ozDraftBpStockPlan(){
 const picked=ozBoxPicked()
 const raw=((document.getElementById('ozBSqty')||{}).value||'').trim()
 const rows=picked.map(dr=>{
  const wh=ozDraftWh(dr)
  if(ozDraftLocked(dr))return {dr,wh,ok:false,why:ozDraftState(dr)+' · 关联任务锁定'}
  if(!ozOfferRows(dr).length)return {dr,wh,ok:false,why:'没有启用的货号'}
  if(!wh)return {dr,wh,ok:false,why:'发货仓不可用'}
  if(!ozStockWritable(wh.kind))return {dr,wh,ok:false,readonlyWh:true,why:wh.kind+' 仓只读（FBO / FBP 由平台管理）'}
  return {dr,wh,ok:true}
 })
 const qty=raw!==''&&/^\d+$/.test(raw)&&rows.every(x=>!x.ok||Number.isSafeInteger(+raw*ozOfferRows(x.dr).length))?+raw:NaN
 return {rows,raw,qty,ok:rows.filter(r=>r.ok)}
}
function ozDraftBpStockPreview(){
 const box=document.getElementById('ozBSprev');if(!box)return
 const pl=ozDraftBpStockPlan(),qy=Number.isFinite(pl.qty)?pl.qty:null
 const f=document.getElementById('ozBSqty'),fl=f&&f.closest('.ozFld'),msg=pl.raw!==''&&!Number.isFinite(pl.qty)?'库存必须为非负整数':''
 if(fl){fl.classList.toggle('bad',!!msg);const e=fl.querySelector('.ozFldErr');if(e)e.textContent=msg}
 const m=document.getElementById('ozBSmeta');if(m)m.innerHTML=`<span>已选 <b>${pl.rows.length}</b> 项</span><span>可改 <b>${pl.ok.length}</b></span><span>跳过 <b>${pl.rows.length-pl.ok.length}</b></span>`
 box.innerHTML=pl.rows.map(r=>r.ok?`<span class="chg">${esc(r.dr.id)} · ${esc(r.wh.name)}（${esc(r.wh.kind)}）· ${ozNum(r.dr.stock)} → ${qy==null?'待填数量':ozOfferRows(r.dr).length+' × '+qy+' = '+ozNum(ozOfferRows(r.dr).length*qy)}</span>`:`<span class="skip">${esc(r.dr.id)} · ${esc(r.why)}</span>`).join('')||'<span>未选择草稿</span>'
 const go=document.getElementById('ozBSgo');if(go){go.textContent='确认改库存（'+(qy==null?0:pl.ok.length)+'）';go.disabled=qy==null||!pl.ok.length}
}
function ozDraftBpStockModal(){
 const all=ozBoxPicked();if(!all.length)return
 modal('批量改库存 · '+all.length+' 份草稿',`<div class="ozDlgMeta" id="ozBSmeta"></div>
  <div class="ozFormGrid"><label class="ozFld">每个启用货号的库存（件）<em>草稿总库存按启用货号合计</em><input id="ozBSqty" type="number" min="0" step="1" placeholder="如 50"><span class="ozFldErr"></span></label></div>
  <div id="ozBSprev" class="ozDlgPicks"></div>
  <div class="ozDlgNote">${icon('Warehouse',15)}<span>只处理配置了有效 <b>FBS / rFBS</b> 卖家仓且未锁定的草稿：写入各自草稿当前发货仓（按仓库维度走 <code>/v2/products/stocks</code>），FBO / FBP 仓库存由平台管理不可改，会跳过并保留勾选。</span></div>
  <div class="actions">${btn('取消','draftCancel')}<button class="primary" id="ozBSgo" data-act="ozDBatchStockDo">确认改库存</button></div>`,true)
 ozDraftBpStockPreview()
}
const ozDraftSkipWhy=d=>{const st=ozDraftState(d);return st==='编辑中'?'编辑中 · 待完善 '+ozDraftErrors(d).length+' 项':st+' · '+OZ_DRAFT_TIP[st]}
function ozDraftBpPubModal(){
 const all=ozBoxPicked()
 const ready=all.filter(d=>ozBoxRules(d).publish),skip=all.filter(d=>!ready.includes(d))
 if(!ready.length)return notify('没有通过预检的待发布草稿')
 modal('批量发布 · '+ready.length+' 份待发布草稿',`<div class="ozDlgMeta"><span>已选 <b>${all.length}</b> 项</span><span>将提交 <b>${ready.length}</b> 条发布任务</span><span>跳过 <b>${skip.length}</b></span></div>
  <div class="ozDlgPicks">${ready.map(d=>`<span class="chg">${esc(d.id)} ${esc(ozDraftName(d).slice(0,12))} · ${esc(ozShop(d.shop).short)}</span>`).join('')}${skip.map(d=>`<span class="skip">${esc(d.id)} · ${esc(ozDraftSkipWhy(d))}</span>`).join('')}</div>
  <div class="ozDlgNote">${icon('ShieldCheck',15)}<span>每份草稿生成一条发布任务（PB-xxxx）并提交 <code>/v3/product/import</code>，草稿进入「发布中」；结果在「发布记录」或采集箱「查看进度」查看。只提交预检已通过的「待发布」草稿，其余跳过并保留勾选。</span></div>
  <div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="ozDBatchPubDo">确认发布（${ready.length}）</button></div>`,true)
}
function ozDraftSourceModal(id){
 const d=ozDraftById(id);if(!d)return
 const src=d.source||{},p=d.sourceProduct!=null?products[d.sourceProduct]:null
 modal('货源来源 · '+esc(ozDraftName(d)),ozKvTable([
  ['来源类型',esc(src.type||'公共采集')+(src.platform?' · '+esc(src.platform):'')],
  ['货源商品',p?esc(p.name)+'（#'+p.i+'）':'—'],
  ['货源链接',src.url?`<small style="word-break:break-all">${esc(src.url)}</small>`:'—'],
  ['采购成本 / 建议零售',src.cost!=null?`¥${src.cost}${p?' · 建议零售 ¥'+p.gprice:''}`:'—'],
  ['认领时间',esc(d.claimedAt||'—')]
 ])+`<div class="actions">${link('公共/素材库','去公共素材库')}${btn('关闭','draftCancel')}</div>`)
}
// 从公共素材库 / 选品商城认领到 Ozon（app.js 的 data-ozclaim 调入口）
function ozClaim(pi){
 const p=products[+pi];if(!p)return
 const shops=ozonShops()
 if(!shops.length)return notify('当前没有已授权的 Ozon 店铺')
 const rub=Math.max(10,Math.round((+p.gprice||0)/0.075/10)*10)
 modal('认领至 Ozon · '+esc(p.name),`<p class="hintTxt">Ozon 没有「全球商品」层：一店一 Client-Id、offer_id 在店铺内唯一。每个勾选的店铺各生成一份采集箱草稿，随后在 Ozon 采集箱补全类目属性、售价（₽）与发货仓，再提交 /v3/product/import。</p>
 ${shops.map(s=>{const ex=ozDraftsOfProduct(+pi).filter(d=>d.shop===s.i&&d.pubState!=='已发布');return `<label class="pick"><input type="checkbox" name="ozClaimShop" value="${s.i}"> ${esc(s.name)} <small>Client-Id ${esc(s.clientId)} · ${esc(s.scheme)}${ex.length?' · 已有草稿 '+ex.map(d=>d.id).join('、'):''}</small></label>`}).join('')}
 <p class="hintTxt">建议零售 ¥${p.gprice} → 约 ₽${rub}（固定演示汇率 1 ₽ ≈ ¥0.075）；采购成本 ¥${p.cost} 带入草稿。</p>
 <div class="actions"><button class="primary" data-act="ozClaimDo" data-key="${+pi}">创建草稿</button></div>`,true)
}
// —— 类目树 / 属性控件 / SKU / 详情：草稿编辑与在线商品编辑共用 ——
// 类目选择面板：与 Shopee 采集箱同款交互（点击展开，选一级 → 叶子两级；叶子带 type_id），走 catBox / catPanel 全局样式
function ozCatPickerHtml(o){
 const groups=ozCatTree(),cur=o.cat||'',rec=ozCategoryAttr.find(c=>c.cat===cur),anc=rec?rec.cat.split(' / ')[0]:null
 const open=!!o.open,l1=o.l1||anc
 const c1=groups,c2=l1?(groups.find(g=>g.name===l1)||{leaves:[]}).leaves:[]
 return `<div class="catFld"><button type="button" class="catBox${open?' on':''}" data-act="${o.acts.open}" data-key="${esc(o.key)}" aria-expanded="${open}">
   ${rec?`<span class="catBoxTxt">${esc(cur)}</span><span class="tag gray">type_id ${rec.typeId}</span>`:`<span class="catBoxTxt ph">点击选择类目（一级 → 叶子类目）</span>`}${icon('ChevronDown',16)}
  </button>
  ${open?`<div class="catPanel">
   <div class="catCols ozCatCols">
    <div class="catCol"><div class="catColH">一级类目</div>${c1.map(g=>`<button type="button" class="catOpt${g.name===l1?' on':''}" data-act="${o.acts.l1}" data-key="${esc(o.key)}" data-l1="${esc(g.name)}"><span>${esc(g.name)}</span>${icon('ChevronRight',14)}</button>`).join('')}</div>
    <div class="catCol"><div class="catColH">叶子类目（带 type_id）</div>${l1?c2.map(l=>`<button type="button" class="catOpt leaf${l.cat===cur?' on':''}" data-act="${o.acts.pick}" data-key="${esc(o.key)}" data-cat="${esc(l.cat)}"><span>${esc(l.name)} <small class="ozCatTid">${l.typeId}</small></span>${l.cat===cur?icon('Check',14):icon('ChevronRight',14)}</button>`).join(''):'<div class="catEmpty">先选择左侧一级类目</div>'}</div>
   </div>
   <div class="catPanelF"><small>发布必须选到最末级类目；选定后自动加载该类目的必填 / 选填属性（/v1/description-category/attribute）</small><button type="button" class="catCancel" data-act="${o.acts.close}" data-key="${esc(o.key)}">收起</button></div>
  </div>`:''}
  <div class="catPath">${rec?`<span class="muted">已选叶子类目</span><b>${esc(cur)}</b><span class="tag gray">type_id ${rec.typeId}</span>`:'<span class="muted">逐级选择到叶子类目（发布必需）；不同叶子类目的必填属性不同</span>'}</div></div>`
}
// 属性控件按属性类型渲染：字典 / 品牌字典 → 下拉（候选来自属性字典，历史值兜底），布尔 → 是/否，数值 → 数字，文件 / 文本 → 输入框
function ozAttrControl(id,name,t,hint,v,useDataAttr){
 const val=String(v||''),a=useDataAttr?` data-ozattr="${esc(name)}"`:` id="${id}"`
 if(t==='布尔')return `<select${a}><option value="">未选择</option>${['是','否'].map(o=>`<option ${val===o?'selected':''}>${o}</option>`).join('')}</select>`
 if(t==='字典'||t==='品牌字典'){
  const base=t==='品牌字典'?OZ_BRANDS:[...(OZ_ATTR_VALUES[name]||[]),...(hint&&hint.includes('/')?hint.split('/').map(x=>x.trim()):[])]
  const opts=[...new Set([...base,...(val?[val]:[])])]
  return `<select${a}><option value="">请选择</option>${opts.map(o=>`<option ${val===o?'selected':''}>${esc(o)}</option>`).join('')}</select>`
 }
 if(t==='数值')return `<input${a} type="number" step="any" min="0" value="${esc(val)}" placeholder="数字">`
 if(t==='文件')return `<input${a} value="${esc(val)}" placeholder="证书 / 文件编号，如 EAC-2026-0418">`
 return `<input${a} value="${esc(val)}" placeholder="请输入">`
}
const ozBrandList=`<datalist id="ozBrandList">${OZ_BRANDS.map(b=>`<option value="${esc(b)}"></option>`).join('')}</datalist>`
const ozDescHtml=s=>esc(s||'').replace(/&lt;(\/?)(p|br|b|strong|em|ul|ol|li)&gt;/gi,'<$1$2>').replace(/\n/g,'<br>')

// —— 编辑弹窗：左侧发布目标 / 预检 / 流转，右侧按 Ozon 卖家后台商品编辑分块 ——
// 基本信息（类目树）→ 类目属性（跟随类目）→ 商品规格与 SKU → 媒体 → 价格 → 物流与库存 → 商品详情
let ozEditImgs=[],ozEditImgsId='',ozEditSkus=[],ozEditSkusId='',ozEditTiers=[],ozEditSnap=null,ozCatPick={open:false,l1:null}
const ozImgIsFile=s=>/^(data:|https?:|blob:)/.test(String(s||''))
const ozImgThumb=s=>ozImgIsFile(s)?`<img src="${esc(s)}" alt="商品图">`:`<span class="ozImgPh">${icon('Images',18)}<small>${esc(String(s||'').slice(0,12))}</small></span>`
function ozDraftImgsInner(){
 const n=ozEditImgs.length
 return ozEditImgs.map((s,i)=>`<div class="ozImgT ${i===0?'main':''}">${ozImgThumb(s)}${i===0?'<b class="ozImgMain">主图</b>':''}<div class="ozImgActs">${i>0?`<button type="button" data-act="ozDImgMain" data-key="${i}" title="设为第一张主图">设为主图</button>`:''}<button type="button" data-act="ozDImgDel" data-key="${i}" title="移除这张图">移除</button></div></div>`).join('')
  +(n<10?`<label class="ozImgAdd" title="上传本地图片，自动压缩后存入草稿">${icon('Plus',18)}<small>上传图片</small><input type="file" accept="image/*" multiple data-ozdimg hidden></label>`:'')
  +(!n?'<p class="ozImgEmpty">还没有主图：至少上传 1 张。Ozon 要求主图 ≥ 300×300 像素，不能带水印与促销文案。</p>':'')
}
function ozDraftImgsRefresh(){
 const g=document.getElementById('ozDImgGrid');if(!g)return
 g.innerHTML=ozDraftImgsInner()
 if(document.getElementById('ozSkuBody')){
  ozEditSkus=ozSkuRead().map(r=>({...r,imageIndex:r.imageIndex?Math.max(0,ozEditImgs.indexOf(ozVMedia[r.imageIndex-1])+1):0}))
  ozEditTiers=ozTierRead();ozSkuRefresh()
 }
 const c=document.getElementById('ozDImgCnt');if(c)c.textContent=ozEditImgs.length+' / 10'
}
// 本地上传：FileReader 读文件 → canvas 压缩（长边 640px · JPEG 0.72）→ dataURL 存草稿，不产生外部请求
function ozDraftImgAdd(files,target=ozEditImgs,refresh=ozDraftImgsRefresh){
 const fs=[...(files||[])].filter(f=>/^image\//.test(f.type))
 if(!fs.length)return notify('只支持图片文件（jpg / png / webp）')
 const room=10-target.length
 if(room<=0)return notify('主图最多 10 张')
 const use=fs.slice(0,room);let pending=use.length
 if(fs.length>room)notify('最多 10 张，只取前 '+room+' 张')
 use.forEach(f=>{
  const done=()=>{if(--pending<=0)refresh()}
  const r=new FileReader()
  r.onload=()=>{
   const img=new Image()
   img.onload=()=>{
    const scale=Math.min(1,640/Math.max(img.width,img.height)),w=Math.max(1,Math.round(img.width*scale)),h=Math.max(1,Math.round(img.height*scale))
    const cv=document.createElement('canvas');cv.width=w;cv.height=h;cv.getContext('2d').drawImage(img,0,0,w,h)
    target.push(cv.toDataURL('image/jpeg',.72));done()
   }
   img.onerror=done;img.src=r.result
  }
  r.onerror=done;r.readAsDataURL(f)
 })
}
// 商品规格与 SKU：先维护规格维度（规格名 + 规格值，如 颜色 / 尺码，按类目选择），按组合自动生成 SKU 行；每条 SKU 对应 /v3/product/import items[] 的一个 offer_id
// 规格维度 + SKU 组合的通用读写（采集箱 / 商品模板共用，pre 区分 DOM id 前缀：采集箱 'oz'、商品模板 'ozTf'）
function ozTierReadDom(tiers,pre){
 return (tiers||[]).map((t,i)=>{const el=document.getElementById(pre+'TierName_'+i);return {name:(el?el.value:t.name||'').trim(),options:[...(t.options||[])]}})
}
function ozTierRead(){return ozTierReadDom(ozEditTiers,'oz')}
function ozSkuComboGen(tiers,old,pre,basePrice=0,baseCost=0){
 if(!tiers.length||tiers.some(t=>!t.name||!t.options.length))return null
 if(new Set(tiers.map(t=>t.name)).size!==tiers.length){notify('规格维度不能重复');return null}
 if(tiers.reduce((n,t)=>n*t.options.length,1)>1500){notify('本地编辑上限 1500 个组合，请拆分草稿');return null}
 let combos=[[]];tiers.forEach(dim=>{combos=combos.flatMap(c=>dim.options.map(o=>[...c,o]))})

 old=old||[];const base=old[0]||{},used=new Set(old.map(m=>m.offerId).filter(Boolean)),taken=new Set();let n=1,next=()=>{let id;do{id=(pre||'SKU')+'-'+(n++)}while(used.has(id));used.add(id);return id}
 return combos.map(c=>{
  let ex=old.find(m=>!taken.has(m)&&tiers.every((t,i)=>m.variantAttrs?.[t.name]===c[i]))
  if(!ex)ex=old.find(m=>!taken.has(m)&&JSON.stringify(m.tiers||[])===JSON.stringify(c))
  if(!ex)ex=old.find(m=>!taken.has(m)&&(m.tiers||[]).length&&m.tiers.every((v,k)=>c[k]===v))
  if(ex){taken.add(ex);return {...ex,tiers:c,spec:c.join(' / ')}}
  return {tiers:c,spec:c.join(' / '),offerId:next(),price:+base.price||+basePrice||0,stock:0,barcode:'',cost:+base.cost||+baseCost||0}
 })
}
function ozSkuGen(){
 const dr=ozDraftById(ozEditSkusId)||{},res=ozSkuComboGen(ozEditTiers,ozEditSkus,ozOvEl('ozDOffer')||dr.offerId||'SKU',+ozOvEl('ozDPrice')||+dr.price||0,+(dr.source||{}).cost||0)
 if(!res)return false
 ozEditSkus=res.map(r=>({...r,variantAttrs:Object.fromEntries(ozEditTiers.map((t,i)=>[t.name,r.tiers[i]]))}));return true
}
function ozSkuRead(){
 const tb=document.getElementById('ozSkuBody');if(!tb)return ozEditSkus
 return [...tb.querySelectorAll('tr[data-i]')].map(tr=>{
  const o=ozEditSkus[+tr.dataset.i]||{},g=f=>{const el=tr.querySelector('[data-f="'+f+'"]');return el?el.value.trim():''}
  return {...o,tiers:o.tiers||[],spec:o.spec||'',offerId:g('offerId'),price:+g('price')||0,stock:+g('stock')||0,barcode:g('barcode'),enabled:tr.querySelector('[data-on]').checked,cost:+g('cost'),oldPrice:+g('oldPrice'),minPrice:+g('minPrice'),imageIndex:+g('imageIndex'),video:g('video'),weight:+g('weight'),packing:g('packing')}
 })
}
function ozSkuRowsInner(){
 if(!ozEditSkus.length)return `<tr class="ozSkuEmpty"><td colspan="6">还没有 SKU 组合：先给规格填写「规格名」，再在规格值里输入并回车添加（至少 1 个），SKU 行会自动生成。</td></tr>`
 const writable=ozStockWritable(ozWarehouses.find(w=>String(w.id)===(document.getElementById('ozDWh')?.value||ozDraftById(ozEditSkusId)?.warehouseId))?.kind)
 return ozEditSkus.map((s,i)=>{
  const input=(f,label,type='number')=>`<input aria-label="${label}" placeholder="${label}" type="${type}" data-f="${f}" value="${esc(s[f]??'')}" ${type==='number'?'min="0" step="any"':''} ${f==='stock'&&!writable?'disabled title="平台仓只读"':''}>`
  return `<tr data-i="${i}"><td><input type="checkbox" data-vpick aria-label="选择行"></td><td><b>${esc(s.tiers.join(' / '))}</b><br><label><input type="checkbox" data-on ${s.enabled===false?'':'checked'}> 发布</label></td><td>${input('offerId','货号','text')}</td><td>${input('price','售价')}</td><td>${input('stock','库存')}</td><td>${input('barcode','条码','text')}</td><td><details><summary>更多</summary><div class="ozVExtra">${[['cost','采购成本 ¥'],['oldPrice','划线价'],['minPrice','最低价'],['weight','重量 kg'],['packing','长×宽×高 cm','text'],['video','视频素材编号','text']].map(a=>`<label>${a[1]}${input(...a)}</label>`).join('')}<label>主图<select data-f="imageIndex"><option value="0">继承公共图</option>${ozEditImgs.map((_,j)=>`<option value="${j+1}" ${s.imageIndex===j+1?'selected':''}>素材 ${j+1}</option>`).join('')}</select></label></div></details></td></tr>`
 }).join('')
}
let ozVMedia=[]
function ozSkuTableHtml(){
 ozVMedia=[...ozEditImgs]
 if(!ozEditTiers.length)return ''
 if(!ozEditSkus.length)return '<p class="hintTxt">为每个规格添加至少一个值，再设置各货号的价格、库存和图片。</p>'
 return `<div class="ozVMedia">${ozEditImgs.map((m,i)=>`<span>${ozImgThumb(m)}<b>素材 ${i+1}</b></span>`).join('')}<small>按颜色批量分配主图，单行可在「更多」覆盖</small></div><div class="ozVBar"><b>规格矩阵 · ${ozEditSkus.length} 组合</b><select id="ozVField">${Object.entries({price:'售价 ₽',delta:'售价加减 ₽',pct:'售价调整 %',oldPrice:'划线价',minPrice:'最低价',cost:'成本 ¥',stock:'库存',prefix:'货号前缀',imageIndex:'主图序号',weight:'重量 kg',packing:'包装长×宽×高',enable:'启用发布',disable:'暂停发布',copy:'复制首选行报价与素材'}).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select><input id="ozVValue" placeholder="输入值"><select id="ozVRange"><option value="pick">跨页已勾选</option><option value="all">全部组合</option>${(ozEditTiers.find(t=>t.name==='颜色')?.options||[]).map(c=>`<option value="c${esc(c)}">同色 · ${esc(c)}</option>`).join('')}</select>${btn('批量应用','ozVBatch')}</div><div id="ozVCount" class="ozVSummary" aria-live="polite"></div><div class="ozSkuScroll"><table class="ozSkuTbl ozVTable"><thead><tr><th><input type="checkbox" id="ozVAll" aria-label="选择当前页" title="选择当前页"></th><th>规格</th><th>货号</th><th>售价 ₽</th><th>库存</th><th>条码</th><th>素材 / 包装</th></tr></thead><tbody id="ozSkuBody">${ozSkuRowsInner()}</tbody></table></div>`
}
function ozAspectOptions(name,cat){
 if(name==='尺码')return cat==='鞋靴 / 运动鞋'?Array.from({length:10},(_,i)=>String(36+i)):['XS','S','M','L','XL','XXL','3XL']
 if(name==='颜色')return ['黑色','白色','蓝色','红色','灰色','米白','墨黑','雾蓝','浅绿']
 return OZ_ATTR_VALUES[name]||[]
}
const ozGroupTargets=d=>[...new Set(ozDb.products.filter(x=>x.shop===d.shop&&x.cat===d.cat&&x.brand===d.brand&&x.audit!=='归档'&&x.model).map(x=>x.model))]
const ozComboKey=v=>JSON.stringify(Object.entries(v||{}).filter(([,x])=>x).map(([k,x])=>[k,String(x).trim().normalize('NFKC').toLowerCase()]).sort(([a],[b])=>a.localeCompare(b)))
const ozCommonDiff=(a,b)=>{const skip=['名称','品牌',...ozCatVariantAttrs(a.cat)];return [...new Set([...Object.keys(a.attrs||{}),...Object.keys(b.attrs||{})])].filter(k=>!skip.includes(k)&&String(a.attrs?.[k]||'')!==String(b.attrs?.[k]||''))}
function ozTargetChoices(d,selected){
 const groups=new Map()
 for(const x of ozDb.products){
  if(x.shop!==d.shop||x.brand!==d.brand||x.cat!==d.cat||!x.model||x.audit==='归档')continue
  if(!groups.has(x.model))groups.set(x.model,[])
  groups.get(x.model).push(x)
 }
 return `<option value="">${groups.size?'选择商品卡':'暂无可加入的商品卡'}</option>`+[...groups].map(([model,rows])=>{
  const main=ozCardMain(rows)
  return `<option value="${esc(model)}" ${model===selected?'selected':''}>${esc(main.name)}${main.name===model?'':' · '+esc(model)} · ${rows.length} 个货号</option>`
 }).join('')
}
function ozMatrixIssue(d){
 const rows=ozOfferRows(d),names=(d.tier||[]).map(t=>t.name)
 if(!rows.length)return '至少启用一个组合'
 const parked=new Set(d.skus.filter(x=>x.enabled===false).map(x=>x.offerId))
 if(rows.some(r=>r.offerId&&parked.has(r.offerId)))return '启用与停用组合不能共用货号'
 if(d.tier?.reduce((n,t)=>n*t.options.length,1)>1500)return '超过本地组合上限，请拆分草稿'
 if(d.groupMode!=='solo'&&d.model&&ozDb.drafts.some(x=>x.id!==d.id&&x.shop===d.shop&&x.cat===d.cat&&x.brand===d.brand&&x.pubState==='发布中'&&x.model===d.model))return '同型号正在发布，请先核实结果'
 if(!names.length||new Set(names).size!==names.length)return '请核对规格维度'
 const join=d.groupMode==='join',solo=d.groupMode==='solo'
 const anchor=d.anchorOffer&&!solo&&!join?ozP(d.shop+'|'+d.anchorOffer):null
 if(d.anchorOffer&&!solo&&!join&&(!anchor||anchor.model||anchor.intendedModel||anchor.audit!=='已上架'||anchor.brand!==d.brand||anchor.cat!==d.cat||ozVBusy(anchor)))return '原商品已变化，请核对原分组或改为独立发布'
 if(!solo&&ozDb.products.some(x=>x.shop===d.shop&&x.brand===d.brand&&x.cat===d.cat&&x.intendedModel===d.model&&d.model&&!rows.some(r=>r.offerId===x.offerId)))return '同型号已有商品待核验，请先在发布记录处理'
 const existing=solo?[]:ozDb.products.filter(p=>p.shop===d.shop&&d.model&&p.model===d.model&&p.cat===d.cat&&p.brand===d.brand)
 if(join&&!existing.length)return '请选择现有型号'
 if(!join&&existing.length)return '型号已存在，请改选加入已有分组'
 if(anchor)existing.push(anchor)
 if(existing.some(p=>p.audit==='归档'||ozVBusy(p)))return '目标分组有归档或正在处理的商品，请先核实'
 const keys=new Set(existing.map(p=>ozComboKey(p.variantAttrs))),codes=new Set()
 for(const p of existing){
  const diff=ozCommonDiff(d,p)
  if(diff.length)return '与目标分组不一致：'+diff.join('、')
  if(Object.keys(p.variantAttrs||{}).some(k=>!names.includes(k))||names.some(k=>!p.variantAttrs?.[k]))return '请使用目标组的规格维度：'+Object.keys(p.variantAttrs||{}).join(' / ')
 }
 for(const r of rows){
  const v=Object.fromEntries(names.map((n,i)=>[n,r.tiers?.[i]])),key=ozComboKey(v)
  if(names.some((n,i)=>!v[n]||!d.tier[i].options.includes(v[n]))||r.tiers?.length!==names.length)return r.offerId+' 请重新生成规格组合'
  if(keys.has(key))return r.offerId+' 规格组合重复'
  keys.add(key)
  if(d.cat==='鞋靴 / 运动鞋'&&!v['尺码']&&!d.attrs?.['尺码'])return r.offerId+' 请填尺码'
  if(r.barcode&&(codes.has(r.barcode)||ozDb.products.some(p=>p.shop===d.shop&&p.barcode===r.barcode&&p.offerId!==r.offerId)))return r.offerId+' 条码重复'
  if(r.barcode)codes.add(r.barcode)
  if(+r.cost<0||+r.oldPrice<0||+r.minPrice<0||+r.weight<0||+r.weight>25||r.imageIndex>d.images.length||r.oldPrice&&+r.oldPrice<+r.price||+r.minPrice>+r.price)return r.offerId+' 请核对报价、重量及图片'
  if(r.packing&&!/^\d+(\.\d+)?([x×*]\d+(\.\d+)?){2}$/i.test(r.packing)||r.packing&&r.packing.split(/[x×*]/i).some(n=>+n<=0))return r.offerId+' 请填写正数长×宽×高'
 }
 return ''
}
function ozVBatch(){
 const f=ozOvEl('ozVField'),v=ozOvEl('ozVValue'),range=ozOvEl('ozVRange'),rows=ozSkuRead(),ci=ozEditTiers.findIndex(t=>t.name==='颜色')
 const body=document.getElementById('ozSkuBody'),checked=[...body.querySelectorAll('[data-vpick]')].map(x=>x.checked)
 const picks=rows.filter((r,i)=>range==='all'||(range==='pick'?checked[i]:r.tiers[ci]===range.slice(1)))
 if(!picks.length)return notify('请先选择目标组合')
 if(f==='stock'&&document.querySelector('#ozSkuBody [data-f="stock"]:disabled'))return notify('平台仓库存只读')
 if(!['enable','disable','copy'].includes(f)&&(!v||!['prefix','packing'].includes(f)&&(!Number.isFinite(+v)||+v<0&&!['delta','pct'].includes(f))))return notify('请填写有效值')
 if(['stock','imageIndex'].includes(f)&&(!Number.isSafeInteger(+v)||f==='imageIndex'&&+v>ozEditImgs.length))return notify('请核对库存或素材序号')
 if(f==='prefix'&&!/^[A-Za-z0-9_.-]{1,44}$/.test(v))return notify('货号前缀请用 1–44 位字母、数字、点、横线或下划线')
 if(['price','delta','pct'].includes(f)&&picks.some(r=>(f==='price'?+v:f==='delta'?r.price+Number(v):r.price*(1+v/100))<=0))return notify('批量调整后售价必须大于零')
 if(f==='copy'&&picks.length<2)return notify('至少选择两行，以表格顺序第一行为来源')
 const label=document.getElementById('ozVField').selectedOptions[0].textContent
 if(!confirm(label+' · '+picks.length+' 个组合'+(f==='copy'?' · 来源 '+picks[0].offerId:v?' · '+v:'')+'。保存草稿后生效，是否继续？'))return
 picks.forEach((r,i)=>{
  if(f==='prefix'){
   const token=r.tiers.map(x=>({'黑色':'BK','白色':'WH','蓝色':'BL','红色':'RD'}[x]||x)).join('-')
   const code=v+'-'+token
   r.offerId=/^[A-Za-z0-9_.-]{1,50}$/.test(code)?code:v+'-'+String(i+1).padStart(3,'0')
  }
  else if(f==='enable'||f==='disable')r.enabled=f==='enable'
  else if(f==='copy')for(const k of ['price','cost','oldPrice','minPrice','video','imageIndex'])r[k]=picks[0][k]
  else if(f==='pct'||f==='delta')r.price=+(f==='pct'?r.price*(1+v/100):r.price+Number(v)).toFixed(2)
  else r[f]=f==='packing'?v:+v
 })
 ozEditSkus=rows
 ;[...body.querySelectorAll('tr[data-i]')].forEach((tr,i)=>{
  const r=rows[i]
  if(!picks.includes(r))return
  tr.querySelector('[data-on]').checked=r.enabled!==false
  tr.querySelectorAll('[data-f]').forEach(el=>el.value=r[el.dataset.f]??'')
 })
 ozMatrixReview();notify('已调整 '+picks.length+' 个组合')
}
function ozTierEditorHtml(tiers,pre,acts,names){
 const nmCtrl=(t,i)=>{
  if(!names||!names.length)return `<input class="tdName" id="${pre}TierName_${i}" value="${esc(t.name||'')}" placeholder="规格名称，如 颜色 / 尺码">`
  const legacy=t.name&&!names.includes(t.name)
  return `<select class="tdName" id="${pre}TierName_${i}" aria-label="规格名称（类目变体特征）">${legacy?`<option value="${esc(t.name)}" selected>${esc(t.name)}（旧规格名，不在类目特征中）</option>`:''}${!t.name?'<option value="" selected disabled>选择变体特征</option>':''}${names.map(n=>`<option value="${esc(n)}" ${n===t.name?'selected':''}>${esc(n)}</option>`).join('')}</select>`
 }
 return `<div class="tierHead"><span class="fLbl">商品规格 <span class="fCnt">${tiers.length} 个维度 · ${tiers.map(t=>t.options.length).join(" × ")} · 按类目选择</span></span><div class="fRowBtns">${btn(pre==='oz'?'重新生成':'按规格重新生成 SKU',acts.gen)}${tiers.length<(names?.length||2)?btn('＋ 再添加一个规格',acts.add):''}${pre==='oz'?'':btn('删除全部规格',acts.clear)}</div></div>`+
  tiers.map((t,i)=>`<div class="tierCard"><div class="tierTop"><span class="tierTag">规格 ${i+1}</span>${nmCtrl(t,i)}<button type="button" class="tierDel" data-act="${acts.del}" data-key="${i}">删除</button></div><div class="tierVals">${(t.options||[]).map((o,j)=>`<span class="valChip"><span class="vTxt">${esc(o)}</span><button type="button" data-act="${acts.optDel}" data-key="${i}:${j}" aria-label="删除规格值">${icon('X',11)}</button></span>`).join('')}<input class="tierOptInput" list="${pre}Dict${i}" data-ti="${i}" data-pre="${pre}" placeholder="输入规格值，回车添加（可逗号分隔多个）"><datalist id="${pre}Dict${i}">${ozAspectOptions(t.name,pre==='oz'?ozEditingCat():ozTplProd.rec.scope.cat).map(v=>`<option value="${esc(v)}"></option>`).join('')}</datalist><button type="button" class="valAdd" data-act="${acts.optAdd}" data-key="${i}">${icon('Plus',13)} 添加</button></div></div>`).join('')
}
const ozEditingCat=()=>ozEditSnap?.id===ozEditSkusId?ozEditSnap.cat:ozDraftById(ozEditSkusId)?.cat
const ozEditVariantNames=()=>ozCatVariantAttrs(ozEditingCat())
function ozTierInner(){
 return ozTierEditorHtml(ozEditTiers,'oz',{gen:'ozDSkuGen',add:'ozDTierAdd',clear:'ozDTierClear',del:'ozDTierDel',optDel:'ozDTierOptDel',optAdd:'ozDTierOptAdd'},ozEditVariantNames())
}
// 采集箱第 3 块：型号名称（合并键）+ 按类目变体特征开启规格
function ozTierSectionHtml(cat,model){
 const va=ozCatVariantAttrs(cat),can=ozCatCanMerge(cat)
 const dr=ozEditSnap?.id===ozEditSkusId?{...ozDraftById(ozEditSkusId),...ozEditSnap}:ozDraftById(ozEditSkusId)||{}
 if(!can)return '<p class="hintTxt">当前类目按单规格发布。选择支持颜色、尺码等规格的类目后，可添加变体。</p>'
 const mode=ozEditTiers.length?dr.groupMode||'create':'create'
 return `<div class="ozTypeRow"><div class="ozSpecSwitch" role="group" aria-label="商品规格">
 <button type="button" data-act="ozDTierClear">单规格</button><button type="button" data-act="ozDTierAdd">多规格</button></div>
 <span>可选规格 · ${va.map(esc).join(' / ')}</span></div>
 <div class="tierBlock" id="ozTierBox">${ozEditTiers.length?ozTierInner():''}</div>
 <div class="ozCardPlan">
 <div class="ozVBand"><label>商品卡<select id="ozVMode">${[['create',dr.anchorOffer?'与原商品一起展示':'创建新商品卡'],['join','加入已有商品卡'],['solo','每个规格独立展示']].map(([k,v])=>`<option value="${k}" ${mode===k?'selected':''}>${v}</option>`).join('')}</select></label>
 <label>型号名称<input id="ozDModel" ${mode==='join'?'readonly':''} maxlength="80" value="${esc(model||'')}" placeholder="按货号自动生成"></label>
 <label>同店同类目同品牌<select id="ozVTarget">${ozTargetChoices(dr,model)}</select></label>
 <small id="ozPlanHint"></small></div></div>`
}
function ozPlanText(n,mode,model,anchor){
 if(!n)return '请填写规格值并启用至少一个组合'
 if(mode==='solo')return n+' 个货号 · 各自独立展示'
 if(mode==='join')return model?'新增 '+n+' 个变体 · 加入 '+model:'请选择要加入的商品卡'
 if(anchor)return '新增 '+n+' 个变体 · 与 '+anchor+' 一起展示'
 return n===1?'1 个货号 · 独立展示':'预计 '+n+' 个变体 · 1 张商品卡'
}
function ozPlanRefresh(count){
 const mode=document.getElementById('ozVMode'),model=document.getElementById('ozDModel')
 if(!mode||!model)return
 const multi=!!ozEditTiers.length,join=mode.value==='join',solo=mode.value==='solo'
 const dr=ozEditSnap?.id===ozEditSkusId?ozEditSnap:ozDraftById(ozEditSkusId)
 const box=document.getElementById('ozTierBox')
 box.hidden=!multi
 dialog.querySelectorAll('.ozSpecSwitch button').forEach((b,i)=>{
  b.disabled=multi===!!i;b.setAttribute('aria-pressed',String(b.disabled))
 })
 mode.closest('.ozCardPlan').hidden=!multi
 document.getElementById('ozVTarget').parentElement.hidden=!join
 model.parentElement.hidden=solo||join
 if(!join&&!solo&&(!model.value||model.dataset.auto==='1')&&document.activeElement!==model){
  model.value=ozOvEl('ozDOffer')||dr.id
  model.dataset.auto='1'
 }
 if(join)model.value=ozOvEl('ozVTarget')
 const names=multi?ozTierRead().map(t=>t.name):[]
 ozCatAttrs(ozEditingCat()).forEach(([name],i)=>{
  const item=document.getElementById('ozDA_'+i)?.closest('.ozEdAttr')
  if(item)item.hidden=names.includes(name)
 })
 const price=document.getElementById('ozDPrice')
 if(price){
  price.readOnly=!!ozEditSkus.length
  document.getElementById('ozPriceLabel').textContent=price.readOnly?'最低启用售价 · 随规格更新':'售价'
 }
 const n=count??ozSkuRead().filter(x=>x.enabled!==false).length
 const text=multi?ozPlanText(n,mode.value,model.value,dr.anchorOffer):'单规格 · 1 个货号'
 const target=join&&model.value?ozDb.products.find(x=>x.shop===ozDraftById(ozEditSkusId)?.shop&&x.brand===ozOvEl('ozDBrand')&&x.cat===ozEditingCat()&&x.model===model.value&&x.audit!=='归档'):null
 const dims=target?Object.keys(target.variantAttrs||{}):[]
 const hint=join&&!target?'未找到时，请核对店铺、类目和品牌':dims.length?'目标规格 · '+dims.join(' / '):''
 document.getElementById('ozPlanHint').textContent=[text,hint,!solo&&n&&(target||dr.anchorOffer||n>1)?'展示以 Ozon 为准':''].filter(Boolean).join(' · ')
 document.getElementById('ozPlanTotal').textContent=text
}
function ozSkuRefresh(){
 const box=document.getElementById('ozTierBox');if(box)box.innerHTML=ozEditTiers.length?ozTierInner():''
 const w=document.getElementById('ozSkuWrap');if(w)w.innerHTML=ozSkuTableHtml()
 ozStockMode();ozPlanRefresh()
}
// 读取编辑弹窗当前已填内容（不落库），供类目面板展开 / 收起后重绘时回填
function ozDraftFormSnap(dr){
 if(ozEditSnap?.id===dr.id)dr={...dr,...ozEditSnap}
 const g=id=>((document.getElementById(id)||{}).value||'').trim()
 const attrs={};ozCatAttrs(dr.cat).forEach(([n],ix)=>{const el=document.getElementById('ozDA_'+ix);if(el)attrs[n]=n==='品牌'?g('ozDBrand'):n==='名称'?g('ozDName'):el.value.trim()})
 const snap={id:dr.id,cat:dr.cat,anchorOffer:dr.anchorOffer||'',name:g('ozDName'),offerId:g('ozDOffer'),brand:g('ozDBrand'),attrs,price:+g('ozDPrice')||0,oldPrice:+g('ozDOld')||0,minPrice:+g('ozDMin')||0,stock:Math.round(+g('ozDStock')||0),weight:+g('ozDWeight')||0,dim:{l:+g('ozDL')||0,w:+g('ozDW')||0,h:+g('ozDH')||0},desc:g('ozDDesc'),sizeChartTplId:ozCatNeedsSizeChart(dr.cat)?(g('ozDSc')||''):'',warehouseId:g('ozDWh')||dr.warehouseId}
 if(document.getElementById('ozDModel')){snap.model=g('ozDModel');snap.groupMode=g('ozVMode')}
 return snap
}
function ozDraftEditModal(id){
 const base=ozDraftById(id);if(!base)return
 const d=ozEditSnap&&ozEditSnap.id===id?{...base,...ozEditSnap}:base
 if(ozEditImgsId!==id){ozEditImgsId=id;ozEditImgs=[...(d.images||[])]}
 if(ozEditSkusId!==id){
  ozEditSkusId=id;ozEditSkus=[...(d.skus||[])];ozEditTiers=(d.tier||[]).map(t=>({name:t.name||'',options:[...(t.options||[])]}))
  // 旧缓存只有 skuName + skus[].spec，按规格值反推一个规格维度
  if(!ozEditTiers.length&&ozEditSkus.some(s=>(s.tiers&&s.tiers.length)||s.spec)){
   const opts=[...new Set(ozEditSkus.map(s=>(s.tiers||[]).length?s.tiers.join(' / '):(s.spec||'')).filter(Boolean))]
   if(opts.length){ozEditTiers=[{name:d.skuName||'规格',options:opts}];ozEditSkus=ozEditSkus.map((s,i)=>({...s,tiers:[opts[i]||s.spec],spec:opts[i]||s.spec}))}
  }
 }
 const sh=ozShop(d.shop),whs=ozWarehouses.filter(w=>w.shop===d.shop),attrs=ozCatAttrs(d.cat),pf=ozDraftPreflight(d),errN=pf.filter(x=>!x.ok).length
 const curCat=ozCategoryAttr.find(c=>c.cat===d.cat)
 const scNeeds=ozCatNeedsSizeChart(d.cat)
 const scOpts=scNeeds?(ozDb.templates||[]).filter(t=>t.type==='sizechart'&&(t.status||'active')!=='disabled'&&(!(t.scope||{}).cat||t.scope.cat===d.cat)&&(!((t.scope||{}).shops||[]).length||t.scope.shops.includes(d.shop))):[]
 // 名称 / 品牌已放在「基本信息与类目」，属性区不再重复出控件；ix 保留原始下标，表单快照与保存仍按 ozCatAttrs 顺序取 ozDA_ix
 const attrRows=attrs.map(([n,t,req,hint],ix)=>({n,t,req,hint,ix})).filter(x=>x.n!=='名称'&&x.n!=='品牌').map(({n,t,req,hint,ix})=>`<div class="ozEdAttr ${req==='必填'?'req':''}"><label>${esc(n)} <em>${esc(t)}${req==='必填'?' · 必填':' · 选填'}</em>${hint?`<small>${esc(hint)}</small>`:''}${ozAttrControl('ozDA_'+ix,n,t,hint,((d.attrs||{})[n]||''),false)}</label></div>`).join('')
 const side=`<aside class="ozEdSide">
  <div class="ozEdCard"><h4>发布目标</h4><div class="ozEdShop">${ozShopCell(d.shop)}<small>${esc(sh.scheme)}</small></div>
   <dl class="ozEdMeta"><dt>草稿</dt><dd>${esc(d.id)} ${ozBadge(ozDraftState(d))}</dd><dt>offer_id</dt><dd>${esc(d.offerId||'—')}</dd><dt>来源</dt><dd>${esc((d.source||{}).type||'公共采集')}${d.source&&d.source.platform?' · '+esc(d.source.platform):''}</dd><dt>认领 / 负责</dt><dd>${esc(ozMember(d.claimedBy).name||'—')} / ${esc(ozMember(d.assignee).name||'—')}</dd><dt>更新时间</dt><dd>${esc(d.updatedAt||'—')}</dd></dl></div>
  <div class="ozEdCard"><h4>上次保存时的预检 <b class="${errN?'bad':'ok'}">${errN?errN+' 项待完善':'全部通过'}</b></h4><ul class="ozEdCheck">${pf.map(x=>`<li class="${x.ok?'ok':'bad'}">${x.ok?'✓':'✗'} ${esc(x.label)}${!x.ok&&x.hint?`<small>${esc(x.hint)}</small>`:''}</li>`).join('')}</ul><small class="hintTxt">按已保存内容校验，保存后刷新</small></div>
  <div class="ozEdCard"><h4>模板</h4><div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center"><button type="button" class="text" data-act="ozDSaveTpl" data-key="${esc(d.id)}">存为模板</button><small class="hintTxt">${d.tplId?'基于模板 '+esc(d.tplId)+'「'+esc(d.tplName||'')+'」创建；可再次存为模板':'把当前草稿存成商品模板，之后可在「模板管理 → 商品模板」按模板创建商品'}</small></div></div>
  ${d.taskId?`<div class="ozEdCard"><h4>发布任务</h4><p class="hintTxt">${esc(d.taskId)} · ${d.failReason?`<span style="color:#c2372b">${esc(d.failReason)}</span>`:ozDraftState(d)} ${btn('查看任务','ozTaskDetail',d.taskId)}</p></div>`:''}
  <div class="ozEdCard"><h4>流转记录</h4><ul class="ozEdHist">${(d.history||[]).slice(0,8).map(([t,x])=>`<li><small>${esc(t)}</small> ${esc(x)}</li>`).join('')||'<li>暂无记录</li>'}</ul></div>
 </aside>`
 const main=`<section class="ozEdMain">
  ${d.pubState==='发布失败'?`<p class="ozMergeTip"><b>上次发布失败</b> · ${esc(d.failReason||ozBoxTask(d)?.failReason||'请核对商品资料')}。修复后保存并预览，确认后才会重新提交。</p>`:''}
  <div class="ozEdSec"><h4>1 · 基本信息与类目</h4>
   <div class="ozEdRow"><label class="grow">商品名称 <em>name · 必填</em><input id="ozDName" value="${esc(d.name||'')}" placeholder="如：TWS 蓝牙耳机 Pro 降噪版"></label></div>
   <div class="ozEdRow"><label>卖家货号 offer_id <em>店内唯一</em><input id="ozDOffer" value="${esc(d.offerId||'')}" placeholder="如 OZ-KBD-001"></label><label>品牌 <em>品牌字典 · 非品牌选 Нет бренда</em><input id="ozDBrand" list="ozBrandList" value="${esc(d.brand||'')}" placeholder="从品牌列表选择或输入">${ozBrandList}</label></div>
   <div class="ozEdRow"><div class="ozEdCatFld"><label>Ozon 类目 <em>选择最具体的类目</em></label>${ozCatPickerHtml({cat:d.cat,open:ozCatPick.open,l1:ozCatPick.l1,key:d.id,acts:{open:'ozCatOpen',l1:'ozCatL1',pick:'ozDCatPick',close:'ozCatClose'}})}</div></div>
  </div>
  <div class="ozEdSec"><h4>2 · 类目属性<small>${d.cat?esc(d.cat)+' · 规格中已填写的属性无需重复填写':'未选类目'}</small></h4>
   ${!attrs.length?'<p class="hintTxt">未选类目：先从上方类目选择叶子类目，属性会随类目自动加载。</p>':attrRows?`<div class="ozEdAttrs">${attrRows}</div>`:'<p class="hintTxt">该类目除 名称 / 品牌（已在上方基本信息填写）外没有其他类目属性。</p>'}
  </div>
  <div class="ozEdSec"><h4>3 · 规格与变体<small>输入多个值可用逗号分隔，自动生成货号</small></h4>
   ${ozTierSectionHtml(d.cat,d.model)}
   <div id="ozSkuWrap">${ozSkuTableHtml()}</div>
  </div>
  <div class="ozEdSec"><h4>4 · 媒体（主图）<small>第 1 张为主图 · 支持本地上传（自动压缩）· <span id="ozDImgCnt">${ozEditImgs.length} / 10</span></small></h4>
   <div class="ozImgGrid" id="ozDImgGrid">${ozDraftImgsInner()}</div>
  </div>
  <div class="ozEdSec"><h4>5 · 价格（₽）</h4>
   <div class="ozEdRow"><label><span id="ozPriceLabel">售价</span><input id="ozDPrice" type="number" value="${d.price||0}"></label><label>划线价<input id="ozDOld" type="number" value="${d.oldPrice||0}"></label><label>促销限制 / 最低价<input id="ozDMin" type="number" value="${d.minPrice||0}"></label></div>
   <p class="hintTxt">划线价 ≥ 售价；售价不得低于最低价（促销限制）。多规格商品请在上方规格矩阵中设置各货号售价与库存。</p>
  </div>
  <div class="ozEdSec"><h4>6 · 物流与库存</h4>
   <div class="ozEdRow"><label class="ozEdWhFld">发货仓 <em>仓库与配送方式</em><select id="ozDWh">${whs.length?whs.map(w=>`<option value="${w.id}" ${w.id===d.warehouseId?'selected':''}>${esc(w.name)}（${w.kind}）</option>`).join(''):'<option value="">该店铺暂无可用仓库</option>'}</select></label><label>库存<input id="ozDStock" type="number" value="${d.stock||0}"></label><label>重量 (kg)<input id="ozDWeight" type="number" step="0.01" value="${d.weight||0}"></label></div>
   <div class="ozEdRow"><label>包装长 (cm)<input id="ozDL" type="number" value="${(d.dim||{}).l||0}"></label><label>宽 (cm)<input id="ozDW" type="number" value="${(d.dim||{}).w||0}"></label><label>高 (cm)<input id="ozDH" type="number" value="${(d.dim||{}).h||0}"></label></div>
   <p class="hintTxt">FBS / rFBS 模拟同步库存。FBO / FBP 数量仅作计划，发布后等待仓库回传。演示重量上限 25 kg。</p>
  </div>
  ${scNeeds?`<div class="ozEdSec"><h4>7 · 尺码表<small>服装 / 鞋靴类目 · 随商品属性提交尺码表模板</small></h4>
   <div class="ozEdRow"><label class="ozEdWhFld">尺码表模板<select id="ozDSc"><option value="">不使用尺码表</option>${scOpts.map(x=>`<option value="${esc(x.id)}" ${d.sizeChartTplId===x.id?'selected':''}>${esc(x.name)}（${(x.cols||[]).length} 维度 · ${(x.rows||[]).length} 行）</option>`).join('')}</select></label>${d.sizeChartTplId&&!scOpts.some(x=>x.id===d.sizeChartTplId)?`<small class="hintTxt" style="color:#c2372b">已选尺码表当前不可用（已停用 / 类目或店铺不匹配），请重新选择</small>`:''}</div>
   <p class="hintTxt">${scOpts.length?'服装 / 鞋靴类目需要尺码表，未选择时发布预检不通过；尺码表模板在「模板管理 → 尺码表模板」维护。':'当前类目 / 店铺没有可用尺码表模板，请到「模板管理 → 尺码表模板」新建。'}</p>
  </div>`:''}
  <div class="ozEdSec"><h4>${scNeeds?8:7} · 商品详情<small>description · 支持简单 HTML（&lt;p&gt; &lt;ul&gt; &lt;li&gt; &lt;b&gt;），写清卖点、参数与包装清单</small></h4>
   <textarea id="ozDDesc" class="ozDDesc" rows="6" placeholder="<p>商品卖点…</p><ul><li>参数…</li></ul>">${esc(d.desc||'')}</textarea>
   <div class="ozDescBar"><button type="button" class="text" id="ozDDescPrevBtn" data-act="ozDDescPreview">预览渲染效果</button><small class="hintTxt">保存后随 /v3/product/import 的 description 提交；平台会再做敏感词与长度校验。</small></div>
   <div id="ozDDescPrev" class="ozDescPrev" hidden></div>
  </div>
 </section>`
 modal('编辑商品 · '+esc(ozDraftName(d)),`<div class="ozEd">${side}${main}</div><input type="hidden" id="ozDId" value="${esc(d.id)}"><div class="actions"><small class="ozEdFootTip" id="ozPlanTotal">单规格 · 1 个货号</small>${btn('取消','draftCancel')}${btn('保存草稿','ozDSave')}<button class="primary" data-act="ozDReview">保存并预览发布</button></div>`,true,'ozEdDlg')
 ozStockMode();ozPlanRefresh()
}
function ozDraftDetailModal(id){
 const d=ozDraftById(id);if(!d||!ozInScope(d.shop))return
 const pf=ozDraftLocked(d)?[]:ozDraftErrors(d),sh=ozShop(d.shop),st=ozDraftState(d)
 const next=ozDraftActs(d,true)
 modal('草稿详情 · '+esc(ozDraftName(d)),ozDraftHero(d)+ozKvTable([
  ['草稿 / 状态',`${esc(d.id)} · ${ozBadge(ozDraftState(d))}`],
  ['店铺',ozShopCell(d.shop)+` <small>Client-Id ${esc(sh.clientId)} · ${esc(sh.scheme)}</small>`],
  ['offer_id / 类目',`${esc(d.offerId||'—')} / ${esc(d.cat||'未选类目')}`],
  ['售价',d.price?`${ozMoney(d.price)}（划线 ${ozMoney(d.oldPrice)} · 最低 ${ozMoney(d.minPrice)}）`:'—'],
  ['库存 / 发货仓',`${ozNum(d.stock)} · ${esc((ozWarehouses.find(w=>w.id===d.warehouseId)||{}).name||'—')}`],
  ['主图 / 重量尺寸',`${(d.images||[]).length} 张 · ${d.weight||0} kg · ${(d.dim||{}).l||0}×${(d.dim||{}).w||0}×${(d.dim||{}).h||0} cm`],
  ['来源',esc((d.source||{}).type||'公共采集')+(d.source&&d.source.platform?' · '+esc(d.source.platform):'')+(d.sourceProduct!=null&&products[d.sourceProduct]?' · 货源 '+esc(products[d.sourceProduct].name):'')],
  ['认领人 / 负责人',`${esc(ozMember(d.claimedBy).name||'—')} → ${esc(ozMember(d.assignee).name||'—')}`],
  ['发布任务',ozBoxTask(d)?`${esc(d.taskId)}${d.failReason?' · <span style="color:#c2372b">'+esc(d.failReason)+'</span>':''} ${btn('查看任务','ozTaskDetail',d.taskId)}`:'—']
 ])+`<p class="hintTxt">${esc(OZ_DRAFT_TIP[st])}</p>
 ${pf.length?ozBoxTable(['待完善项目','建议'],pf.map(x=>[esc(x.label),esc(x.hint||'请核对商品资料')])):''}
 <h4 class="formSec">流转记录</h4>${d.history?.length?ozBoxTable(['时间','操作'],d.history.map(([t,x])=>[esc(t),esc(x)])):'暂无记录'}
 <div class="actions">${next}${btn('关闭','draftCancel')}</div>`,true)
}
function ozDraftPublishModal(id,preview=false){
 const d=ozDraftById(id);if(!d||!ozInScope(d.shop))return
 if(ozDraftLocked(d))return ozTaskDetailModal(d.taskId)
 const errs=ozDraftErrors(d)
 if(errs.length)return modal('发布预检未通过 · '+esc(ozDraftName(d)),`<p class="hintTxt">还需完善 ${errs.length} 项才能发布：</p><ul class="ozPlainList">${errs.map(x=>`<li style="color:#c2372b">✗ ${esc(x.label)}${x.hint?' <small>'+esc(x.hint)+'</small>':''}</li>`).join('')}</ul><div class="actions">${btn('去完善资料','ozDEdit',d.id,'primary')}${btn('关闭','draftCancel')}</div>`,true)
 const rows=ozOfferRows(d),prices=rows.map(x=>+x.price)
 const range=[...new Set([Math.min(...prices),Math.max(...prices)])].map(x=>ozMoney(x)).join(' – ')
 modal((preview?'商品预览 · ':'发布到 Ozon · ')+esc(ozDraftName(d)),ozDraftHero(d)+(preview?'<div class="ozVMedia">'+d.images.map((m,i)=>'<span>'+ozImgThumb(m)+'<b>'+(i?'图片 '+(i+1):'主图')+'</b></span>').join('')+'</div>':'')+`<div class="ozVHero"><b>${esc(ozPlanText(rows.length,d.groupMode,d.model,d.anchorOffer))}</b><span>${range} · ${Math.ceil(rows.length/100)} 批提交</span>${d.skus?.some(x=>x.enabled===false)?'<span>已排除停用组合</span>':''}</div>
 <p class="muted">每个货号独立审核，失败可单独重试。${d.skus?.length&&d.groupMode!=='solo'&&(rows.length>1||d.anchorOffer||d.groupMode==='join')?'全部导入成功后自动跟进商品卡，不必再次合并。买家端展示以 Ozon 为准。':''}</p>`+
  ozKvTable([['店铺',ozShopCell(d.shop)],['类目',esc(d.cat)],...(d.skus?.length&&d.groupMode!=='solo'&&(rows.length>1||d.anchorOffer||d.groupMode==='join')?[['商品卡型号',esc(d.model)]]:[]),...(d.skus||[]).length?[['商品规格',`${(d.tier||[]).map(t=>esc(t.name)+'：'+t.options.map(esc).join(' / ')).join('；')}`],['启用 SKU',ozOfferRows(d).length+' 个 · 每个货号独立提交']]:[],['售价',range],['库存 / 发货仓',`${ozNum(d.stock)} · ${esc((ozWarehouses.find(w=>w.id===d.warehouseId)||{}).name||'—')}`],['主图',(d.images||[]).length+' 张']])+
  (d.skus?.length?`<div class="wrap"><table><thead><tr><th>卖家货号</th><th>规格</th><th>售价</th><th>库存</th></tr></thead><tbody class="ozVRows">${ozOfferRows(d).map(x=>`<tr><td>${esc(x.offerId)}</td><td>${esc(x.spec)}</td><td>${ozMoney(x.price)}</td><td>${ozNum(x.stock)}</td></tr>`).join('')}</tbody></table></div>`:'')+
  (preview?`<div class="actions">${btn('关闭','draftCancel')}${roleOf()==='只读'?'':btn('编辑商品','ozDEdit',id)+btn('发布商品','ozDPublish',id,'primary')}</div>`:`<div class="actions"><button class="primary" data-act="ozDPublishDo" data-key="${esc(d.id)}">确认发布</button>${btn('返回编辑','ozDEdit',d.id)}${btn('取消','draftCancel')}</div>`),true)
}
// ================= 在线商品（Ozon 商品卡）：同一批商品卡的三个视图 —— 商品资料 / 价格 / 库存 =================
// Ozon 没有全球商品层，发布成功生成的商品卡就是在售商品本体，价格与库存不另拆一级菜单
const ozPriceLogAdd=(p,from,to,src)=>{(ozDb.priceLog=ozDb.priceLog||[]).unshift({id:'PL-'+(++ozDb.seq.plog),offerId:p.offerId,shop:p.shop,from,to,by:(member(state.user)||{}).name||'—',at:nowStr().slice(5,16),src})}
// 建议价：把价格指数拉回 1.00（有利线）后取整到 10 ₽；不得低于促销限制（最低价），兜底后仍不低于现价则不给建议
const ozSuggestRaw=p=>Math.max(10,Math.round(p.price/p.idx/10)*10)
const ozSuggestPrice=p=>{
 if(!p.idx||p.idx<=1.02)return null
 const v=p.minPrice?Math.max(ozSuggestRaw(p),p.minPrice):ozSuggestRaw(p)
 return v<p.price?v:null
}
const ozSuggestFloored=p=>{const v=ozSuggestPrice(p);return !!(v&&p.minPrice&&v===p.minPrice&&v>ozSuggestRaw(p))}
// 促销限制（最低价）距今天数：按 offer_id 稳定派生（演示 5–45 天），超过 30 天会被平台自动加入大促且不考虑最低价
const ozMinAge=p=>ozQHash(p.offerId)%41+5
const ozIdxBucket=v=>!v?'none':v<=1.02?'fav':v>=1.3?'bad':'mod'

const sumStock=p=>['FBO','FBS','rFBS','FBP'].reduce((a,k)=>a+(+((p.stocks||{})[k])||0),0)
// —— 共用商品卡（第 116 轮）：同一店铺 + 同类目 + 同品牌 + 相同「型号名称」的多个独立商品（各自 offer_id / SKU）合并为一张商品卡 ——
// 没有型号名称 = 独立商品卡；类目没有变体特征（ozCatCanMerge）不能合并；卡级评价 / 评分本地默认展示 上
const ozCardKey=p=>p.model?JSON.stringify([p.shop,p.cat,p.brand||'Нет бренда',p.model]):''
const ozCardGroup=p=>{const k=ozCardKey(p);if(!k)return [p];const g=ozDb.products.filter(x=>ozCardKey(x)===k);return g.length?g:[p]}
const ozCardMain=g=>g.find(p=>p.main&&p.audit!=='归档')||g.find(p=>p.audit!=='归档')||g[0]
const ozCardAggOf=g=>{
 const main=ozCardMain(g),visible=g.filter(x=>x.audit!=='归档'),reviews=visible.reduce((a,x)=>a+(+x.reviews||0),0),rt=visible.filter(x=>(+x.rating||0)>0)
 const rating=rt.length?Math.round(rt.reduce((a,x)=>a+(+x.rating||0)*(+x.reviews||0),0)/Math.max(1,reviews)*10)/10:(visible.length?+main.rating||0:0)
 return {group:g,main,len:g.length,reviews,rating}
}
const ozCardAgg=p=>ozCardAggOf(ozCardGroup(p))
const ozCardVariantPairs=p=>{const a=ozCatVariantAttrs(p.cat),e=Object.entries(p.variantAttrs||{}).filter(([,v])=>String(v).trim());return e.length?e.map(([k,v])=>k+'='+v):[]}
const ozCardAttrKey=(attr,val)=>attr+'='+val
const ozVariantTxt=p=>Object.entries(p.variantAttrs||{}).filter(([,v])=>String(v).trim()).map(([k,v])=>k+'：'+v).join(' · ')||'单规格'
const ozNormName=s=>String(s||'').toLowerCase().replace(/[\s·\-_/（）()【】\[\]，,。.：:]/g,'')
// 疑似重复卡：同店 / 同类目 / 同品牌 + 名称一致，都未填型号名称，且类目支持变体（可合并）
const ozDupGroups=all=>{const map={};all.forEach(p=>{if(p.model||p.intendedModel||ozVBusy(p)||p.audit==='归档'||!ozCatCanMerge(p.cat))return;const k=[p.shop,p.cat,p.brand||'Нет бренда',ozNormName(p.name)].join('|');(map[k]=map[k]||[]).push(p)});return Object.values(map).filter(g=>g.length>1)}
const ozPickedIn=all=>(state.ozPick||[]).filter(id=>all.some(p=>ozPk(p)===id))
let ozOlPageIds=[]
const ozOlPickAll=checked=>`<input type="checkbox" data-act="ozOlPickAll" ${checked?'checked':''} aria-label="全选当前页" title="全选当前页">`
const ozPriceOr=v=>v?ozMoney(v):'—'
const ozStockWarn=p=>{const v=p.stockWarn;return v!==undefined&&v!==null&&v!==''&&Number.isFinite(+v)?+v:20}
const ozIsLow=p=>{const v=sumStock(p);return v>0&&v<ozStockWarn(p)}
const ozMissingAttrs=p=>(ozCatAttrs(p.cat)||[]).filter(([n,t,req])=>req==='必填'&&!String((p.attrs||{})[n]??'').trim()).map(([n])=>n)
function ozOnlinePage(shops){
 if(state.ozBoxFocus&&!ozInScope(state.ozBoxFocus.shop))state.ozBoxFocus=null
 const focus=state.ozBoxFocus
 const all=ozDb.products.filter(p=>ozInScope(p.shop)&&(!focus||focus.shop===p.shop&&focus.offers.includes(p.offerId)))
 const banner=focus?`<div class="ozVBar"><b>来自采集箱 · ${esc(focus.id)}</b><span>仅显示本次成功导入的 ${all.length} 个货号</span>${btn('查看全部商品','ozBoxClear')}</div>`:''
 const view=state.ozOv||'资料'
 const cnt={资料:all.length,价格:all.filter(p=>p.audit==='已上架').length,库存:all.filter(p=>['已上架','审核中'].includes(p.audit)).length}
 const tabs=`<div class="dxPills">${[['资料','商品资料'],['价格','价格'],['库存','库存']].map(([k,l])=>`<button type="button" data-act="ozOv" data-key="${k}" class="${view===k?'on':''}"><i class="dot"></i>${l} <b>${cnt[k]}</b></button>`).join('')}</div>`
 const body=view==='价格'?ozOnlinePriceView(all):view==='库存'?ozOnlineStockView(all):ozOnlineProfileView(all)
 const head=`<div class="dxHead">
  <div class="dxHeadL"><h1>在线商品</h1><span class="dxSub">${new Set(all.map(x=>ozCardKey(x)||ozPk(x))).size} 张商品卡 · ${all.length} 个货号</span></div>
  <div class="dxHeadR">${link('ozon/商品管理/发布记录','发布记录')}</div>
 </div>`
 return head+banner+tabs+body
}

const ozActs=arr=>`<div class="ozOps">${arr.join('')}</div>`
// 批量条按钮：计数为 0 时禁用，避免点了才提示「没有可处理的项」
const ozBulkBtn=(label,act,n,cls='bulkBtn')=>`<button type="button" class="${cls}" data-act="${act}"${n===0?' disabled title="所选商品里没有可处理的项"':''}>${label}</button>`
const ozSortSel=(f,cur,opts)=>`<label class="ozSortSel"><select data-ozsortf="${f}" aria-label="排序">${opts.map(([v,l])=>`<option value="${v}" ${cur===v?'selected':''}>${l}</option>`).join('')}</select></label>`
const ozOlBar=(chips,sel,ph)=>`<div class="ozOlBar"><div class="ozOlChips">${chips}</div><div class="ozOlTools">${sel}${ozSearchBox(ph)}</div></div>`
const ozOlTable=(widths,head,rows,cls='')=>`<div class="wrap"><table class="ozOlTbl ${cls}"><colgroup>${widths.map(w=>`<col style="width:${w}">`).join('')}</colgroup><thead><tr>${head.map((h,i)=>`<th${String(h).includes('ozOlPickAll')?' class="ozCk"':''}>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>Array.isArray(r)?'<tr>'+r.map((c,i)=>`<td${i===0&&String(c).includes('type="checkbox"')?' class="ozCk"':''}>${c}</td>`).join('')+'</tr>':r).join('')}</tbody></table></div>`
// 商品卡缩略图：商品卡只有图片数量没有真实文件，按类目给配色 + 线性图标，避免 28 张全是一模一样的方块
const OZ_CAT_ICON=[[/耳机|音频/,'Headphones'],[/键盘|鼠标/,'Keyboard'],[/充电|线材|移动电源|扩展坞|小家电|支架/,'Zap'],[/灯|照明|灯具/,'Lamp'],[/美妆/,'Sparkles']]
const ozCatIcon=cat=>{const i=OZ_CAT_ICON.findIndex(([re])=>re.test(cat||''));return i<0?null:{ic:OZ_CAT_ICON[i][1],c:i}}
const ozOlProd=p=>{const ci=ozCatIcon(p.cat);return `<div class="ozOlProd"><span class="ozOlThumb ozCi${ci?ci.c:5}">${icon(ci?ci.ic:'Box',20)}</span><div class="ozOlProdTx"><b title="${esc(p.name)}">${esc(p.name)}</b><div class="ozOlMeta"><code>offer_id ${esc(p.offerId)}</code>${p.sku?`<span class="ozTag info">SKU ${p.sku}</span>`:'<span class="ozTag">SKU 未分配</span>'}<span class="ozOlCat">${esc(p.cat)}</span></div></div></div>`}
function ozVariantMedia(p,primary=true){
 const source=Array.isArray(p.images)?p.images:ozDraftById(p.mediaDraftId)?.images
 const imgs=source?[...source]:Array.from({length:+p.images||0},()=> '')
 if(primary&&p.imageIndex>1&&p.imageIndex<=imgs.length)imgs.unshift(imgs.splice(p.imageIndex-1,1)[0])
 return imgs
}
const ozImgTile=(s,i,cat)=>{
 if(ozImgIsFile(s))return `<img src="${esc(s)}" alt="商品图">`
 const ci=ozCatIcon(cat)
 return `<span class="ozImgPh ozCi${ci?ci.c:5}">${icon(ci?ci.ic:'Images',24)}<small>${i===0?'主图':'附图 '+i}</small></span>`
}
let ozOEImgs=[]
function ozOEImgsInner(){
 const n=ozOEImgs.length,cat=state.ozOECat||((ozP(state.ozOEOffer)||{}).cat||'')
 return ozOEImgs.map((s,i)=>`<div class="ozImgT ${i===0?'main':''}">${ozImgTile(s,i,cat)}${i===0?'<b class="ozImgMain">主图</b>':''}<div class="ozImgActs">${i>0?`<button type="button" data-act="ozOEImgMain" data-key="${i}" title="设为第一张主图">设为主图</button>`:''}<button type="button" data-act="ozOEImgDel" data-key="${i}" title="移除这张图">移除</button></div></div>`).join('')
  +(n<10?`<label class="ozImgAdd" title="上传本地图片，自动压缩后保存">${icon('Plus',18)}<small>上传图片</small><input type="file" accept="image/*" multiple data-oeimg hidden></label>`:'')
  +(!n?'<p class="ozImgEmpty">还没有主图：至少上传 1 张。Ozon 要求主图 ≥ 300×300 像素，不能带水印与促销文案。</p>':'')
}
function ozOEImgsRefresh(){
 const g=document.getElementById('ozOEImgGrid');if(g)g.innerHTML=ozOEImgsInner()
 const c=document.getElementById('ozOEImgCnt');if(c)c.textContent=ozOEImgs.length+' / 10'
 if(typeof ozOESideCheck==='function')ozOESideCheck()
}
// 编辑弹窗保存校验项（左侧清单与实时刷新共用）：资料 / 价格 / 属性 / 物流包装 / 条码
function ozOEChecks(o){
 const dict=ozCatAttrs(o.cat||''),miss=dict.filter(([n,t,req])=>req==='必填'&&!String((o.attrs||{})[n]??'').trim()).map(([n])=>n)
 const dm=o.dim||{}
 return [
  {ok:!!o.name,label:'商品名称 name'},
  {ok:o.images===undefined||o.images>=1,label:o.images===0?'主图至少 1 张（无水印 / 促销文案）':'主图（至少 1 张 · 无水印 / 促销文案）'},
  {ok:o.price>0,label:'售价大于 0'},
  {ok:!(o.oldPrice&&o.oldPrice<o.price),label:'划线价 ≥ 售价'},
  {ok:!(o.minPrice&&o.price<o.minPrice),label:'售价 ≥ 促销限制（最低价）'},
  {ok:!miss.length,label:miss.length?'必填属性待填写：'+miss.join('、'):'必填属性齐全'},
  {ok:(+o.weight||0)>0,label:'重量大于 0'},
  {ok:(+dm.l||0)>0&&(+dm.w||0)>0&&(+dm.h||0)>0,label:'包装尺寸（长×宽×高）大于 0'},
  {ok:!o.barcode||/^\d{8,13}$/.test(String(o.barcode)),label:'条码为 8–13 位数字（可留空）'},
  {ok:o.warnOk!==false,label:'库存警戒线为非负整数'},
  {ok:!o.whBad,label:o.whBad?'仓位库存需为非负整数：'+o.whBad:'分仓库存为非负整数'}
 ]
}
// 编辑弹窗当前 DOM 里的仓位库存 / 警戒线 / 重量尺寸（侧栏校验与保存共用一份读取）
function ozOEEditFormWh(){
 const bad=[]
 ;[...document.querySelectorAll('dialog [data-ozwh]')].forEach(el=>{if(!/^\d+$/.test(String(el.value||'').trim()))bad.push(el.dataset.ozwh)})
 return {bad,warnRaw:((document.getElementById('ozOEWarn')||{}).value||'').trim()}
}
// 左侧保存校验随输入实时刷新（名称 / 属性 / 价格 / 重量尺寸 / 条码任一变化都重算）
function ozOESideCheck(){
 const list=document.getElementById('ozOECheckList');if(!list)return
 const g=(id=>((document.getElementById(id)||{}).value||'').trim())
 const cat=list.dataset.cat,name=g('ozOEName'),brand=g('ozOEBrand')||'Нет бренда',price=+g('ozOEPrice')||0,old=g('ozOEOld')===''?0:+g('ozOEOld'),min=g('ozOEMin')===''?0:+g('ozOEMin')
 const attrs={};[...document.querySelectorAll('dialog [data-ozattr]')].forEach(el=>{attrs[el.dataset.ozattr]=el.value.trim()})
 const dict=ozCatAttrs(cat)
 if(dict.some(([n])=>n==='名称'))attrs['名称']=name
 if(dict.some(([n])=>n==='品牌'))attrs['品牌']=brand
 const weight=+g('ozOEWeight')||0,dim={l:+g('ozOEL')||0,w:+g('ozOEW')||0,h:+g('ozOEH')||0}
 const vol=dim.l&&dim.w&&dim.h?dim.l*dim.w*dim.h/6000:0,bill=Math.max(weight,vol)
 const vEl=document.getElementById('ozOEVol'),bEl=document.getElementById('ozOEBill')
 if(vEl)vEl.textContent=vol?vol.toFixed(2)+' kg':'—'
 if(bEl)bEl.textContent=bill?bill.toFixed(2)+' kg':'—'
 const whf=ozOEEditFormWh()
 const checks=ozOEChecks({name,price,oldPrice:old,minPrice:min,attrs,cat,weight,dim,barcode:g('ozOEBarcode'),images:ozOEImgs.length,warnOk:/^\d+$/.test(whf.warnRaw),whBad:whf.bad.join('、')})
 list.innerHTML=checks.map(x=>`<li class="${x.ok?'ok':'bad'}">${x.ok?'✓':'✗'} ${esc(x.label)}</li>`).join('')
 const b=document.getElementById('ozOECheckBadge');if(b){const badN=checks.filter(x=>!x.ok).length;b.className=badN?'bad':'ok';b.textContent=badN?badN+' 项待完善':'全部通过'}
}
document.addEventListener('input',e=>{if(e.target.closest&&e.target.closest('dialog.ozEdDlg')&&document.getElementById('ozOECheckList'))ozOESideCheck()})
document.addEventListener('change',e=>{if(e.target.closest&&e.target.closest('dialog.ozEdDlg')&&document.getElementById('ozOECheckList'))ozOESideCheck()})
const ozOlShop=p=>{const sc=ozShop(p.shop).scheme;return `<div class="ozOlShop">${ozShopCell(p.shop)}<div class="ozOlMeta"><span class="ozTag ${/FBO/.test(sc)?'info':'warn'}">${esc(sc)}</span></div></div>`}
const OZ_OL_ST={'已上架':'ok','审核中':'info','被拒':'bad','草稿':'gray','归档':'gray','售罄':'bad','低库存':'warn','正常':'ok'}
const ozOlState=a=>`<span class="ozOlState ${OZ_OL_ST[a]||'gray'}">${esc(a)}</span>`
const ozPBtn=(label,act,key,kind='pri',extra='')=>`<button type="button" class="ozOpr ozOpr--${kind}" data-act="${act}" data-key="${esc(key)}"${extra}>${label}</button>`
const ozOlMore=key=>`<button type="button" class="ozOpr ozOpr--more" data-act="ozProdMore" data-key="${esc(key)}" title="更多操作" aria-label="更多操作">⋯</button>`
// 弹窗统一头部：缩略图 + 商品名 + offer_id / 店铺 / 类目 + 状态胶囊
const ozProdHero=p=>{const ci=ozCatIcon(p.cat);return `<div class="ozDlgHero"><span class="ozOlThumb ozCi${ci?ci.c:5}">${icon(ci?ci.ic:'Box',20)}</span><div class="ozDlgHeroTx"><b title="${esc(p.name)}">${esc(p.name)}</b><div class="ozOlMeta"><code>offer_id ${esc(p.offerId)}</code><span>${esc(ozShop(p.shop).name)}</span><span class="ozOlCat">${esc(p.cat)}</span></div></div><div class="ozDlgHeroSt">${ozOlState(p.audit)}</div></div>`}

function ozOnlinePriceView(scoped){
 const all=scoped.filter(p=>p.audit==='已上架')
 const good=all.filter(p=>ozIdxBucket(p.idx)==='fav').length,mid=all.filter(p=>ozIdxBucket(p.idx)==='mod').length,bad=all.filter(p=>ozIdxBucket(p.idx)==='bad').length,none=all.filter(p=>!p.idx).length
 const stale=all.filter(p=>ozMinAge(p)>30).length,adj=all.filter(p=>ozSuggestPrice(p)).length
 const f=state.ozPIdx||'',q=(state.ozQ||'').toLowerCase(),sort=state.ozPrSort||'idx'
 const filtered=all.filter(p=>!f||ozIdxBucket(p.idx)===f).filter(p=>!q||[p.name,p.offerId,String(p.sku),p.cat].join(' ').toLowerCase().includes(q))
 const sorts={idx:p=>-(p.idx||0),price:p=>-p.price,age:p=>-ozMinAge(p),offer:p=>p.offerId}
 const list=filtered.slice().sort((a,b)=>(sorts[sort]||sorts.idx)(a)-(sorts[sort]||sorts.idx)(b))
 const pg=ozPage(list,10)
 ozOlPageIds=pg.rows.map(p=>ozPk(p))
 const picked=ozPickedIn(filtered);state.ozPick=picked
 const allPicked=pg.rows.length&&pg.rows.every(p=>picked.includes(ozPk(p)))
 const canPick=roleOf()!=='只读',ro=!canPick
 const rows=pg.rows.map(p=>{
  const key=ozPk(p),sug=ozSuggestPrice(p),age=ozMinAge(p)
  return [
   ...(canPick?[`<input type="checkbox" data-act="ozPPick" data-key="${esc(key)}" ${picked.includes(key)?'checked':''} aria-label="选择${esc(p.name)}">`]:[]),
   ozOlProd(p),ozOlShop(p),
   `<div class="ozOlPrice"><b>${ozMoney(p.price)}</b>${ozIdxTag(p.idx)}</div><span class="ozOlSub">划线 ${ozPriceOr(p.oldPrice)} · 最低 ${ozPriceOr(p.minPrice)}</span>`,
   age>30?`<span class="ozTag warn">${age} 天未更新</span><span class="ozOlSub">或被自动降价</span>`:`<span class="ozOlSub">${age} 天前更新</span>`,
   sug?`<b class="ozOlBlue">${ozMoney(sug)}</b><span class="ozOlSub">较现价 ${p.price-sug>0?'−':'+'}${ozMoney(Math.abs(p.price-sug))}</span>${ozSuggestFloored(p)?'<span class="ozTag warn">最低价兜底</span>':''}`:'<span class="muted">无需调价</span>',
   ozActs(ro?[ozPBtn('查看详情','ozDetail',key,'pri',' data-kind="product"')]:[ozPBtn('改价','ozPrice',key,'pri'),...(sug?[ozPBtn('采纳建议价','ozPAdopt',key,'sec')]:[ozPBtn('查看详情','ozDetail',key,'sec',' data-kind="product"')]),ozOlMore(key)])
  ]
 })
 const allLogs=(ozDb.priceLog||[]).filter(l=>ozInScope(l.shop)),logs=allLogs.slice(0,8)
 const pickPs=picked.map(ozP).filter(p=>p&&p.audit==='已上架')
 const adoptN=pickPs.filter(p=>ozSuggestPrice(p)).length,prN=pickPs.length
 const bulk=canPick&&picked.length?`<div class="bulkDock"><small>已选 <b>${picked.length}</b> 项</small><span class="bulkSep"></span>${ozBulkBtn('批量采纳建议价（'+adoptN+'）','ozPBulkAdopt',adoptN,'bulkBtn primary')}${ozBulkBtn('批量改价（'+prN+'）','ozOlBulkPrice',prN)}<button type="button" class="bulkBtn" data-act="ozOlBulkExport">批量导出</button><button type="button" class="bulkBtn ghost" data-act="ozPClearPick">取消选择</button></div>`:''
 const chips=[['','全部 '+all.length],['fav','有利 '+good],['mod','中等 '+mid],['bad','不利 '+bad],['none','无指数 '+none]].map(([v,l])=>ozChip('ozPIdx',v,l,f)).join('')
 const sel=ozSortSel('ozPrSort',sort,[['idx','价格指数从高到低'],['price','售价从高到低'],['age','促销限制最久未更新'],['offer','货号']])
 return ozOlBar(chips,sel,'搜索商品名 / offer_id / SKU')+
 (stale?`<div class="ozAlert">${icon('TriangleAlert',16)}<span class="ozAlertTx"><b>${stale} 个商品促销限制超过 30 天未更新</b>：开启自动加入的平台活动时，这些商品可能被自动降价且不考虑最低价，建议先更新促销限制。</span></div>`:'')+
 (pg.rows.length?`<article class="card ozOlCard">${ozOlTable([...(canPick?['40px']:[]),'auto','132px','168px','104px','132px','192px'],[...(canPick?[ozOlPickAll(allPicked)]:[]),'商品','店铺 / 类型','售价 · 指数','促销限制','建议价','操作'],rows)}${ozPager(pg)}
 <p class="hintTxt">建议价按「售价 ÷ 指数」取整到 10 ₽，且不低于促销限制（最低价）；最低价兜底后不低于现价则不给建议。改价提交 /v1/product/import/prices，同一商品每小时最多 10 次。当前建议调价 ${adj} 个 · 有利指数占比 ${ozPct(all.length?good/all.length:0)}。</p></article>`
 :empty('当前筛选下没有商品卡'))+bulk+
 `<article class="card"><div class="between"><h3>价格调整记录 <small>共 ${allLogs.length} 条${allLogs.length>logs.length?' · 显示最近 '+logs.length+' 条':''} · 手动改价 / 采纳建议价 / 批量调价均写入</small></h3></div>
 ${logs.length?table(['时间','商品卡','店铺','原价 → 新价','方式','操作人'],logs.map(l=>[esc(l.at),`<b>${esc(l.offerId)}</b><span class="ozOlSub">${esc((ozDb.products.find(p=>p.shop===l.shop&&p.offerId===l.offerId)||{}).name||'—')}</span>`,ozShopCell(l.shop),`${ozMoney(l.from)} → <b>${ozMoney(l.to)}</b>`,ozTag(l.src,'info'),esc(l.by)])):'<p class="muted">暂无改价记录</p>'}</article>`
}

function ozOnlineStockView(scoped){
 // 已上架 + 审核中商品卡都列出来（审核中也要备货），但「可售库存 / 零库存提醒」只统计已上架
 const sell=scoped.filter(p=>['已上架','审核中'].includes(p.audit))
 const onSale=sell.filter(p=>p.audit==='已上架')
 const cols=['FBO','FBS','rFBS','FBP']
 const total=k=>sell.reduce((a,p)=>a+(+((p.stocks||{})[k])||0),0)
 const sumAll=sell.reduce((a,p)=>a+sumStock(p),0),sumOnSale=onSale.reduce((a,p)=>a+sumStock(p),0)
 const zero=onSale.filter(p=>sumStock(p)===0),low=onSale.filter(ozIsLow)
 const f=state.ozStkF||'',q=(state.ozQ||'').toLowerCase(),sort=state.ozStkSort||'asc'
 const filtered=sell.filter(p=>{
  if(!f)return true
  if(f==='zero')return p.audit==='已上架'&&sumStock(p)===0
  if(f==='low')return p.audit==='已上架'&&ozIsLow(p)
  return (p.stocks||{})[f]!==undefined
 }).filter(p=>!q||[p.name,p.offerId,p.cat].join(' ').toLowerCase().includes(q))
 const sorts={asc:(a,b)=>sumStock(a)-sumStock(b),desc:(a,b)=>sumStock(b)-sumStock(a),offer:(a,b)=>a.offerId.localeCompare(b.offerId)}
 const list=filtered.slice().sort(sorts[sort]||sorts.asc)
 const pg=ozPage(list,10)
 ozOlPageIds=pg.rows.map(p=>ozPk(p))
 const picked=ozPickedIn(filtered);state.ozPick=picked
 const allPicked=pg.rows.length&&pg.rows.every(p=>picked.includes(ozPk(p))),pickPs=picked.map(ozP).filter(Boolean)
 const canPick=roleOf()!=='只读',ro=!canPick
 const rows=pg.rows.map(p=>{
  const sum=sumStock(p),key=ozPk(p),live=p.audit==='已上架'
  return [
   ...(canPick?[`<input type="checkbox" data-act="ozStkPick" data-key="${esc(key)}" ${picked.includes(key)?'checked':''} aria-label="选择${esc(p.name)}">`]:[]),
   ozOlProd(p),ozOlShop(p),
   ...cols.map(k=>(p.stocks||{})[k]===undefined?'<span class="ozNum muted">—</span>':`<span class="ozNum ${p.stocks[k]===0?'ozZero':''}">${ozNum(p.stocks[k])}</span>`),
   `<b class="ozOlNum ozNum">${ozNum(sum)}</b>`,
   live?(sum===0?ozOlState('售罄'):ozIsLow(p)?ozOlState('低库存'):ozOlState('正常')):ozOlState(p.audit)+'<span class="ozOlSub">不计入可售</span>',
   ozActs(ro?[ozPBtn('查看详情','ozDetail',key,'pri',' data-kind="product"')]:(Object.keys(p.stocks||{}).some(ozStockWritable)?[ozPBtn('改库存','ozStock',key,'pri'),ozPBtn('查看详情','ozDetail',key,'sec',' data-kind="product"')]:[ozPBtn('查看详情','ozDetail',key,'pri')]).concat(ozOlMore(key)))
  ]
 })
 const pStock=pickPs.filter(p=>['已上架','审核中'].includes(p.audit)).length
 const bulk=canPick&&picked.length?`<div class="bulkDock"><small>已选 <b>${picked.length}</b> 个商品</small><span class="bulkSep"></span>${ozBulkBtn('批量设置仓位库存（'+pStock+'）','ozSBulk',pStock,'bulkBtn primary')}<button type="button" class="bulkBtn" data-act="ozOlBulkExport">批量导出</button><button type="button" class="bulkBtn ghost" data-act="ozSClearPick">取消选择</button></div>`:''
 const chips=[['','全部 '+sell.length],['FBO','FBO '+sell.filter(p=>(p.stocks||{}).FBO!==undefined).length],['FBS','FBS '+sell.filter(p=>(p.stocks||{}).FBS!==undefined).length],['rFBS','rFBS '+sell.filter(p=>(p.stocks||{}).rFBS!==undefined).length],['FBP','FBP '+sell.filter(p=>(p.stocks||{}).FBP!==undefined).length],['zero','零库存 '+zero.length],['low','低库存 '+low.length]].map(([v,l])=>ozChip('ozStkF',v,l,f)).join('')
 const sel=ozSortSel('ozStkSort',sort,[['asc','库存从低到高'],['desc','库存从高到低'],['offer','货号']])
 return (zero.length?`<div class="ozAlert">${icon('TriangleAlert',16)}<span class="ozAlertTx"><b>${zero.length} 个在售商品可售库存为 0</b>：${zero.slice(0,5).map(p=>esc(p.offerId)).join('、')}${zero.length>5?` 等 ${zero.length} 个`:''}。FBO 缺货按销速算的补货量见 ${link('ozon/仓储与供货/补货计划','补货计划')}，建单走 ${link('ozon/仓储与供货/FBO供货单','FBO 供货单')}；卖家仓直接点「改库存」或勾选后批量设置；审核中商品卡不计入。</span></div>`:'')+
 ozOlBar(chips,sel,'搜索商品名 / offer_id')+
 (pg.rows.length?`<article class="card ozOlCard">${ozOlTable([...(canPick?['40px']:[]),'auto','124px','52px','52px','52px','52px','60px','100px','192px'],[...(canPick?[ozOlPickAll(allPicked)]:[]),'商品','店铺 / 类型','<span class="ozNum">FBO</span>','<span class="ozNum">FBS</span>','<span class="ozNum">rFBS</span>','<span class="ozNum">FBP</span>','<span class="ozNum">合计</span>','状态','操作'],rows,'ozStkTbl')}${ozPager(pg)}
 <p class="hintTxt">在售可售库存合计 ${ozNum(sumOnSale)} · 含审核中商品卡 ${ozNum(sumAll)} · FBO ${ozNum(total('FBO'))} / FBP ${ozNum(total('FBP'))}（只读）· 卖家仓 ${ozNum(total('FBS')+total('rFBS'))}（可改）。本页按履约模式汇总，实际写入需指定仓库并逐条核对结果。</p></article>`
 :empty('当前筛选下没有商品卡'))+bulk
}

const OZ_AUD_RANK={'审核中':1,'被拒':2,'草稿':3,'已上架':4,'归档':5}
// —— 采购成本绑定（Tengo 内部经营字段，不写 Ozon）：成本价 · 毛利率 · 单卡 / 批量改成本 ——
// 毛利率估算口径：佣金 11.5% + 收单 1.5%（演示费率，未扣物流、退货与广告，完整利润见 财务对账 · 利润分析）
const OZ_COST_FEE=.13
const ozPriceCny=price=>Math.round((+price||0)*OZ_RATE.CNY[1]*100)/100
const ozCostOf=p=>+((p||{}).cost)||0
const ozCostSrcTxt=p=>p.costSrc==='user'?'本店填写':p.costSrc==='draft'?'草稿 / 货源带入':'带入成本'
const ozPct1=v=>(Math.round(v*1000)/10).toFixed(1)+'%'
function ozCostMargin(p,c){
 const cny=ozPriceCny(p.price);if(!(cny>0)||!(c>0))return null
 return {cny,rate:OZ_COST_FEE,pct:(cny*(1-OZ_COST_FEE)-c)/cny}
}
function ozCostCell(p,ro){
 const c=ozCostOf(p),mg=c?ozCostMargin(p,c):null,src=ozCostSrcTxt(p),pt=mg?ozPct1(mg.pct):''
 const tip=mg?`售价折合 ¥${mg.cny.toFixed(2)} − 采购成本 ¥${c.toFixed(2)} − 平台费用 ${(mg.rate*100).toFixed(1)}% → 毛利率 ${pt}（${src}）\n未扣物流、广告与退货；完整利润见 财务对账 · 利润分析`:'尚未绑定采购成本（Tengo 内部字段，不写 Ozon）'
 return `<div class="ozOlCost" title="${esc(tip)}"><b class="${c?'':'ozCostNone'}">${c?'¥'+c.toFixed(2):'待绑定'}</b>${mg?`<small class="${mg.pct<0?'danger':''}">毛利率 ${pt}</small>`:''}${ro?'':`<button type="button" class="ozCostBtn" data-act="ozCostEdit" data-key="${esc(ozPk(p))}">${c?'改成本':'绑定成本'}</button>`}</div>`
}
function ozGroupCost(group){
 const costs=group.map(ozCostOf).filter(c=>c>0)
 if(!costs.length)return '待绑定'
 const low=Math.min(...costs),high=Math.max(...costs)
 return `<b>¥${low.toFixed(2)}</b><span class="ozOlSub">${costs.length<group.length?'部分未绑定':high===low?'同成本':'至 ¥'+high.toFixed(2)}</span>`
}
function ozOnlineProfileView(all){
 const q=(state.ozQ||'').toLowerCase()
 const aud=state.ozAu||'',sort=state.ozPfSort||''
 const mode=state.ozGrpMode==='sku'?'sku':'card'
 const sorts={price:(a,b)=>b.price-a.price,stock:(a,b)=>sumStock(b)-sumStock(a),idx:(a,b)=>(b.idx||0)-(a.idx||0),audit:(a,b)=>(OZ_AUD_RANK[a.audit]||9)-(OZ_AUD_RANK[b.audit]||9)}
 const match=p=>[p.name,p.offerId,String(p.sku),p.cat,p.model||'',p.barcode||'',ozVariantTxt(p)].join(' ').toLowerCase().includes(q)
 const filtered=all.filter(p=>!aud||p.audit===aud).filter(p=>!q||match(p))
 const picked=ozPickedIn(filtered),canPick=roleOf()!=='只读',ro=!canPick,pickPs=picked.map(ozP).filter(Boolean)
 const cnt=s=>all.filter(p=>p.audit===s).length
 // 按商品卡分组：同店 / 同类目 / 同品牌 + 相同型号名称归为一张卡（默认展示项 代表）；按 SKU 平铺：每个变体一行
 let entries
 if(mode==='sku')entries=filtered.map(p=>({key:ozPk(p),main:p,group:[p],len:1}))
 else{
  // 分组只在当前筛选结果内计算：按状态筛选后，变体数 / 展开列表 / 卡级评价都只统计可见成员
  const byKey=new Map()
  filtered.forEach(p=>{const k=ozCardKey(p)||ozPk(p);if(!byKey.has(k))byKey.set(k,[]);byKey.get(k).push(p)})
  entries=[...byKey.entries()].map(([k,g])=>{const agg=ozCardAggOf(g);return {key:ozPk(agg.main),main:agg.main,group:g,len:g.length,agg}})
 }
 const sortValue=e=>sort==='stock'?-e.group.reduce((n,x)=>n+sumStock(x),0):sort==='price'?-Math.max(...e.group.map(x=>x.price)):sorts[sort](e.main)
 const list=sort&&sorts[sort]?entries.slice().sort((a,b)=>sortValue(a)-sortValue(b)):entries
 const visible=new Set(entries.map(e=>e.key))
 state.ozPick=picked.filter(id=>visible.has(id))
 picked.splice(0,picked.length,...state.ozPick)
 pickPs.splice(0,pickPs.length,...picked.map(ozP))
 const pg=ozPage(list,10)
 ozOlPageIds=pg.rows.map(e=>ozPk(e.main))
 const allPicked=pg.rows.length&&pg.rows.every(e=>picked.includes(ozPk(e.main)))
 const rows=[]
 pg.rows.forEach(e=>{
  const p=e.main,key=ozPk(p),isGroup=e.len>1,exp=isGroup&&(state.ozGrpExp||[]).includes(e.key),agg=isGroup?e.agg:null
  const ci=ozCatIcon(p.cat)||{}
  const meta=isGroup?p.model:ozVariantTxt(p)
  const thumb=ozVariantMedia(p)[0]
  const prodCell=`<div class="ozOlProd"><span class="ozOlThumb ozCi${ci.c??5}">${String(thumb||'').startsWith('data:image/')?ozImgTile(thumb,0,p.cat):icon(ci.ic||'Box',20)}</span><div class="ozOlProdTx"><b title="${esc(p.name)}">${esc(p.name)}</b>
   <div class="ozVRef" title="${esc([p.offerId,p.sku||'未分配 SKU',p.cat,meta].join(' · '))}">${esc(p.offerId)} · ${esc(p.sku||'未分配 SKU')}</div>
   ${isGroup?`<button type="button" class="ozLinkBtn" data-act="ozGrpToggle" data-key="${esc(e.key)}">${exp?'收起':'展开'} ${e.len} 个变体</button>`:`<div class="ozVRef">${esc(meta)}</div>`}
   ${p.intendedModel?(ozVBusy(p)?'<small> · 分组处理中</small>':'<small> · 待核验分组</small>'):''}</div></div>`
  const prices=e.group.map(x=>x.price),lo=Math.min(...prices),hi=Math.max(...prices)
  const priceHtml=isGroup?`<b>${ozMoney(lo)}</b><span class="ozOlSub">${lo===hi?'同价':('至 '+ozMoney(hi))}</span>`:`<div class="ozOlPrice"><b>${ozMoney(p.price)}</b>${ozIdxTag(p.idx)}</div><span class="ozOlSub">划线 ${ozPriceOr(p.oldPrice)} · 最低 ${ozPriceOr(p.minPrice)}</span>`
  const stockHtml=isGroup?`<b class="ozOlNum ozNum">${ozNum(e.group.reduce((a,x)=>a+sumStock(x),0))}</b><span class="ozOlSub">${e.len} 个变体合计</span>`
   :`<div class="ozOlSkus">${Object.entries(p.stocks||{}).filter(([,v])=>v>=0).map(([k,v])=>`<div class="ozOlSku"><b>${esc(k)}</b><span>${ozNum(v)}</span></div>`).join('')||'<small class="muted">—</small>'}</div>`
  const canManage=ozCatCanMerge(p.cat)&&p.audit!=='归档'
  const ops=canManage?[ozPBtn('管理变体','ozVView',key),ro?ozPBtn('详情','ozDetail',key,'sec',' data-kind="product"'):ozPBtn('编辑','ozOnlineEdit',key,'sec'),...(ro?[]:[ozOlMore(key)])]:ro?[ozPBtn('查看详情','ozDetail',key,'pri',' data-kind="product"')]:(p.audit==='归档'?[ozPBtn('恢复上架','ozUnarchive',key,'pri')]
   :p.audit==='已上架'?[ozPBtn('编辑','ozOnlineEdit',key,'pri'),ozPBtn('改价','ozPrice',key,'sec')]
   :p.audit==='审核中'?[ozPBtn('编辑','ozOnlineEdit',key,'pri'),ozPBtn('查询','ozAuditPoll',key,'sec',' title="查询审核结果 /v3/product/info/list"')]
   :p.audit==='被拒'?[ozPBtn('编辑','ozOnlineEdit',key,'pri'),ozPBtn('重新提交','ozReaudit',key,'sec')]
   :[ozPBtn('编辑','ozOnlineEdit',key,'pri'),ozPBtn('提交审核','ozReaudit',key,'sec')]).concat(ozOlMore(key))
  rows.push([
   ...(canPick?[`<input type="checkbox" data-act="ozPfPick" data-key="${esc(key)}" ${picked.includes(key)?'checked':''} aria-label="选择${esc(p.name)}">`]:[]),
   prodCell,ozOlShop(p),priceHtml,isGroup?ozGroupCost(e.group):ozCostCell(p,ro),stockHtml,
   isGroup&&e.group.some(x=>x.audit!==p.audit)?`<span class="ozTag warn">多种状态</span><small class="ozOlSub">上架 ${e.group.filter(x=>x.audit==='已上架').length} / ${e.len}</small>`:ozOlState(p.audit)+(p.audit==='被拒'&&p.reject?`<span class="ozOlSub danger">${esc(p.reject)}</span>`:''),
   ozActs(ops)
  ])
  if(exp){
   const vrows=e.group.map(x=>`<div class="ozVarRow"><span class="ozVarAttr">${esc(ozVariantTxt(x))}</span><code>${esc(x.offerId)}</code><span class="ozVarSku">${x.sku?esc(x.sku):'SKU 未分配'}</span><b>${ozMoney(x.price)}</b><span>${ozNum(sumStock(x))} 件</span>${ozOlState(x.audit)}${x.main?'<span class="ozTag ok">默认展示项</span>':'<span class="ozTag gray">变体</span>'}${`<button type="button" class="ozLinkBtn" data-act="ozDetail" data-kind="product" data-key="${esc(ozPk(x))}">查看该变体</button>`}</div>`).join('')
   rows.push(`<tr class="ozGrpSub"><td></td><td colspan="7"><div class="ozVarBox"><div class="ozVarHead"><b>共用商品卡的变体 SKU</b><span>型号名称 <b>${esc(p.model||'—')}</b> · 同店 / 同类目 / 同品牌才可合并 · 卡级评价 ${agg.rating?agg.rating+'★ '+ozNum(agg.reviews)+' 条':'暂无'}（本地默认展示 <code>${esc(agg.main.offerId)}</code>）</span></div>${vrows}</div></td></tr>`)
  }
 })
 const dups=ozDupGroups(all)
 const dupHtml=dups.length?`<div class="ozAlert ozDupAlert">${icon('TriangleAlert',16)}<span class="ozAlertTx"><b>发现 ${dups.length} 组疑似重复商品卡</b><span class="ozDupHint">（同店 / 同类目 / 同品牌 + 名称一致且都未填型号名称）</span>
 <span class="ozDupList">${dups.map(g=>`<span class="ozDupRow"><span class="ozDupInfo"><b>${esc(g[0].name)}</b><code>${g.map(x=>esc(x.offerId)).join('、')}</code></span>${ro?'':`<button type="button" class="ozDupBtn" data-act="ozDupMerge" data-key="${esc(encodeURIComponent([g[0].shop,g[0].cat,ozNormName(g[0].name)].join('|')))}">去合并</button>`}</span>`).join('')}</span>
 <span class="ozDupFoot">推荐仅基于名称与基础属性，请确认同款；实际合并和评价展示以平台为准。</span></span></div>`:''
 const guideHtml=`<div class="ozVOverview">${ozTaskStrip()}${ozVariantSignals(all)}${dups.length?`<details class="ozVSuggestions"><summary>可合并候选 · ${dups.length} 组</summary>${dupHtml}</details>`:''}</div>`
 const modeTgl=`<div class="ozGrpTgl"><span>列表视角</span><button type="button" data-act="ozGrpMode" data-key="card" class="${mode==='card'?'on':''}">按商品卡分组</button><button type="button" data-act="ozGrpMode" data-key="sku" class="${mode==='sku'?'on':''}">按 SKU 平铺</button><small>${mode==='card'?'卡片汇总当前筛选结果，管理变体查看全组。勾选、编辑只针对行内货号':'每个变体 SKU 独立一行（独立 offer_id），顶部按型号分组查看'}</small></div>`
 const pBack=pickPs.filter(p=>p.audit==='归档').length,pPrice=pickPs.filter(p=>['已上架','审核中','被拒'].includes(p.audit)).length,pStock=pickPs.filter(p=>['已上架','审核中'].includes(p.audit)).length,pRe=pickPs.filter(p=>['被拒','草稿'].includes(p.audit)).length,pArc=pickPs.filter(p=>['已上架','被拒','草稿'].includes(p.audit)).length
 const bulk=canPick&&picked.length?`<div class="bulkDock"><small>已选 <b>${picked.length}</b> 项</small><span class="bulkSep"></span>${picked.length>1?`<button class="bulkBtn primary" data-act="ozVMerge" data-ids="${esc(JSON.stringify(picked))}">合并商品卡</button>`:''}${ozBulkBtn('批量提交审核（'+pRe+'）','ozPfBulkReaudit',pRe,'bulkBtn primary')}${ozBulkBtn('批量归档（'+pArc+'）','ozPfBulkArchive',pArc)}${ozBulkBtn('批量恢复上架（'+pBack+'）','ozOlBulkUnarchive',pBack)}${ozBulkBtn('批量改价（'+pPrice+'）','ozOlBulkPrice',pPrice)}${ozBulkBtn('批量改成本（'+picked.length+'）','ozOlBulkCost',picked.length)}${ozBulkBtn('批量改库存（'+pStock+'）','ozSBulk',pStock)}<button type="button" class="bulkBtn" data-act="ozOlBulkExport">批量导出</button><button type="button" class="bulkBtn ghost" data-act="ozPfClearPick">取消选择</button></div>`:''
 const chips=[['','全部 '+all.length],['已上架','已上架 '+cnt('已上架')],['审核中','审核中 '+cnt('审核中')],['被拒','被拒 '+cnt('被拒')],['草稿','草稿 '+cnt('草稿')],['归档','归档 '+cnt('归档')]].map(([v,l])=>ozChip('ozAu',v,l,aud)).join('')
 const sel=ozSortSel('ozPfSort',sort,[['','默认排序'],['price','售价从高到低'],['stock','库存从高到低'],['idx','价格指数从高到低'],['audit','审核状态']])
 return guideHtml+modeTgl+ozOlBar(chips,sel,'搜索名称 / 货号 / 条码 / 规格')+
 (pg.rows.length?`<article class="card ozOlCard ozVList">${ozOlTable([...(canPick?['40px']:[]),'auto','108px','112px','100px','86px','90px','184px'],[...(canPick?[ozOlPickAll(allPicked)]:[]),'商品','店铺 / 类型','售价 · 指数','成本价 · 毛利','库存 · 分仓','状态','操作'],rows)}${ozPager(pg)}
 <p class="hintTxt">新增颜色或尺码请选「管理变体」。整理已发布的同款商品时，勾选多个货号后选择「合并商品卡」。</p></article>`
 :empty('当前筛选下没有商品卡'+(aud?`（${aud}）`:'')))+bulk
}
// 商品卡行内「⋯」更多操作：按用途分组（商品维护 / 审核与状态 / 查看），每项带当前值或后果说明
function ozProductMoreModal(key){
 const p=ozP(key);if(!p)return
 const k=esc(ozPk(p)),whtxt=Object.entries(p.stocks||{}).filter(([,v])=>v>=0).map(([w,v])=>w+' '+ozNum(v)+' 件').join(' · ')||'暂无仓位'
 const it=(ic,title,desc,act,cls='',extra='')=>`<button type="button" class="ozMoreIt${cls?' '+cls:''}" data-act="${act}" data-key="${k}"${extra}><i>${icon(ic,15)}</i><span><b>${title}</b><small>${desc}</small></span></button>`
 const grp=(t,items)=>items.length?`<div class="ozMoreGrp"><h5>${t}</h5><div>${items.join('')}</div></div>`:''
 const ops=[],state=[]
 {const c=ozCostOf(p),mg=c?ozCostMargin(p,c):null
  ops.push(it('CircleDollarSign','改成本',c?('现成本 ¥'+c.toFixed(2)+'（'+esc(ozCostSrcTxt(p))+'）'+(mg?' · 毛利率 '+ozPct1(mg.pct):'')+' · Tengo 内部字段，不写 Ozon'):'待绑定成本 · 只写 Tengo 工作台，不写 Ozon','ozCostEdit'))}
 if(['已上架','审核中','被拒'].includes(p.audit)){
  const sug=ozSuggestPrice(p)
  ops.push(it('Wallet','改价','现价 '+ozMoney(p.price)+(sug?' · 建议价 '+ozMoney(sug):'')+' · /v1/product/import/prices','ozPrice'))
 }
 if(['已上架','审核中'].includes(p.audit)){
  const canStk=Object.keys(p.stocks||{}).some(ozStockWritable)
  ops.push(canStk?it('Warehouse','改库存',whtxt+' · 卖家仓可改，FBO / FBP 只读','ozStock'):it('Warehouse','改库存','只读：'+whtxt+' · 该商品只有 FBO / FBP 仓，库存由平台管理，无卖家仓可改','ozStock','isOff',' disabled'))
 }
 if(p.audit==='审核中')state.push(it('Clock','查询审核结果','向 /v3/product/info/list 查询审核进度','ozAuditPoll'))
 if(['被拒','草稿'].includes(p.audit))state.push(it('RotateCcw',p.audit==='被拒'?'重新提交审核':'提交审核','先做保存校验（必填属性 / 主图 / 价格 / 物流），通过后走 /v3/product/import 进入审核中','ozReaudit'))
 if(['已上架','被拒','草稿'].includes(p.audit))state.push(it('Box','归档','归档后不再对买家展示，可在「归档」状态里恢复上架','ozArchive','ozMoreIt--danger'))
 // 共用商品卡：同店 / 同类目 / 同品牌 + 相同型号名称合并为一张卡
 if(p.audit!=='归档'&&ozCatCanMerge(p.cat))ops.push(it('Layers','合并商品卡',ozCardAgg(p).len>1?('已并入型号「'+esc(p.model||'')+'」· 可继续并入或转移其他商品'):'按型号名称与同店同类目同品牌的商品合并为一张卡，共用评价','ozCardMerge'))
 if(p.audit!=='归档'&&ozCardAgg(p).len>1)ops.push(it('Scissors','拆分 / 移出变体','从型号「'+esc(p.model||'')+'」商品卡中移出变体，恢复为独立商品卡','ozCardSplit'))
 if(roleOf()==='只读'){ops.length=0;state.length=0}
 const view=[it('ListChecks','查看完整详情','主图 · 类目属性 · SKU · 物流包装 · 调价记录','ozDetail','',' data-kind="product"')]
 modal('更多操作 · '+esc(p.name),`${ozProdHero(p)}<div class="ozMoreMenu">${grp('商品维护',ops)}${grp('审核与状态',state)}${grp('查看',view)}</div><div class="actions">${btn('关闭','draftCancel')}</div>`,true,'ozOlMoreDlg')
}
// —— 共用商品卡：合并 / 拆分 / 撤销（本地模拟 Ozon 后台「商品列表 → 合并商品」，Seller API 对应能力待核对）——
const ozOvEl=id=>((document.getElementById(id)||{}).value||'')
function ozMergeState(){
 const p0=ozP(ozOvEl('ozMgMain'));if(!p0)return null
 const baseG=ozCardGroup(p0),p=baseG.length>1?ozCardMain(baseG):p0
 const model=ozOvEl('ozMgModel').trim(),attrs=ozCatVariantAttrs(p.cat)
 const picks=[...dialog.querySelectorAll('[data-mgpick]')].filter(el=>el.checked&&!el.disabled).map(el=>ozP(el.value)).filter(Boolean)
 const fields=new Map([...dialog.querySelectorAll('[data-mgatt]')].map(el=>[JSON.stringify([el.dataset.mgatt,el.dataset.att]),el]))
 const rows=[p,...picks].map(x=>{
  const k=ozPk(x),vals={...x.variantAttrs}
  attrs.forEach(a=>{const el=fields.get(JSON.stringify([k,a]));const v=el?el.value.trim():(x.variantAttrs||{})[a]||'';if(v)vals[a]=v;else delete vals[a]})
  return {p:x,key:k,vals}
 })
 const errs=[]
 if(!model)errs.push('请填写型号名称')
 const confirmed=!!document.getElementById('ozSameItem')?.checked
 for(const r of rows){
  if(r.p.intendedModel)errs.push(r.p.offerId+' 待核验，请先查看发布记录')
  if(r.p.audit==='被拒'||r.p.audit==='草稿')errs.push(r.p.offerId+' 请先提交商品审核')
  if(ozVBusy(r.p))errs.push(r.p.offerId+' 有进行中的变更')
  if(r.p.audit==='归档')errs.push(r.p.offerId+' 已归档')
  if(p.cat==='鞋靴 / 运动鞋'&&!r.vals['尺码']&&!r.p.attrs?.['尺码'])errs.push(r.p.offerId+' 请补齐尺码')
 }
 if(!picks.length&&(model===p.model||!ozGroupTargets(p).includes(model)))errs.push('请至少勾选 1 个要并入的商品')
 rows.forEach(r=>{if(!Object.keys(r.vals).length)errs.push(r.p.offerId+' 至少填写 1 个变体特征值')})
 const comboKey=ozComboKey
 const seen=new Set()
 rows.forEach(r=>{if(!Object.keys(r.vals).length)return;const c=comboKey(r.vals);if(seen.has(c))errs.push('变体特征重复：'+attrs.filter(a=>r.vals[a]).map(a=>a+'='+r.vals[a]).join(' / '));seen.add(c)})
 // 已在卡内的其他变体不参与本次编辑，但特征组合不能与新选变体撞车
 const others=ozDb.products.filter(x=>x.shop===p.shop&&x.model===model&&model&&x.cat===p.cat&&x.brand===p.brand).filter(x=>x!==p&&!picks.includes(x))
 others.forEach(x=>{const c=comboKey(x.variantAttrs||{});if(c&&seen.has(c))errs.push('变体特征与卡内已有变体重复：'+x.offerId);seen.add(c)})
 rows.forEach(r=>{const diff=ozCommonDiff(r.p,p);if(diff.length)errs.push(r.p.offerId+' 公共属性不符：'+diff.join('、'))})
 const affected=[...rows.map(r=>r.p),...others]
 const dims=new Set([...rows.map(r=>r.vals),...others.map(x=>x.variantAttrs||{})].flatMap(x=>Object.keys(x)))
 for(const r of rows)for(const n of dims)if(!r.vals[n])errs.push(r.p.offerId+' 缺少'+n)
 for(const x of others){
  const diff=ozCommonDiff(x,p)
  if(diff.length)errs.push(x.offerId+' 与目标型号属性不符：'+diff.join('、'))
  if(ozVBusy(x)||x.audit==='归档')errs.push(x.offerId+' 暂不可变更')
 }
 const prices=affected.map(x=>x.price)
 const preview=ozMoney(Math.min(...prices))+' – '+ozMoney(Math.max(...prices))+' · 库存 '+ozNum(affected.reduce((n,x)=>n+sumStock(x),0))
 return {p,model,rows,errs,confirmed,total:affected.length,preview,locked:baseG.length>1}
}
function ozMergePreview(){
 const st=ozMergeState();if(!st)return
 ozMarkErr('ozMgModel',st.model?'':'请填写型号名称')
 const prev=document.getElementById('ozMgPrev'),b=document.getElementById('ozMgDo')
 if(prev)prev.innerHTML=st.errs.length?`<div class="ozMgErr">${st.errs.slice(0,3).map(esc).join('<br>')}</div>`:`<span>预计 <b>1</b> 张商品卡</span><span>变体 SKU <b>${st.total}</b> 个</span><span>型号 <b>${esc(st.model)}</b></span><span>${esc(st.preview)}</span>`
 if(b){b.disabled=!!st.errs.length||!st.confirmed;b.textContent=st.errs.length?'确认合并':'确认合并（'+st.total+' 个变体）'}
}
function ozCardMergeModal(key,pre){
 const p0=ozP(key);if(!p0||!ozInScope(p0.shop)||p0.audit==='归档')return
 if(roleOf()==='只读')return notify('当前角色仅可查看')
 if(!ozCatCanMerge(p0.cat))return notify('「'+(p0.cat||'未选类目')+'」类目没有平台预设的变体特征，不能合并为一张商品卡（可改用套装 / 相似商品）')
 const g0=ozCardGroup(p0),p=g0.length>1?ozCardMain(g0):p0,locked=g0.length>1
 const curSet=new Set(g0.map(ozPk)),attrs=ozCatVariantAttrs(p.cat),preSet=new Set(pre||[])
 const cands=ozDb.products.filter(x=>x.shop===p.shop&&x.cat===p.cat&&(x.brand||'Нет бренда')===(p.brand||'Нет бренда')&&x.audit!=='归档'&&!curSet.has(ozPk(x)))
 const rank=x=>preSet.has(ozPk(x))?0:ozNormName(x.name)===ozNormName(p.name)?1:x.model||x.intendedModel||ozVBusy(x)?3:2
 cands.sort((a,b)=>rank(a)-rank(b))
 const attrInputs=(x,dis)=>attrs.map(a=>`<label class="ozMgA"><span>${esc(a)}</span><input data-mgatt="${esc(ozPk(x))}" data-att="${esc(a)}" ${dis?'disabled':''} maxlength="30" value="${esc((x.variantAttrs||{})[a]||'')}" placeholder="选填"></label>`).join('')
 const rowMain=`<div class="ozMgRow ozMgMain"><span class="ozMgPick"><b>${esc(p.name)}</b><code>${esc(p.offerId)}</code><span class="ozTag ok">默认展示项</span>${g0.length>1?`<em>现有 ${g0.length} 个变体</em>`:''}</span><span class="ozMgAttr">${attrInputs(p,!!ozVLocked(p))}</span></div>`
 const rows=cands.map(x=>{
  const reason=x.audit==='被拒'||x.audit==='草稿'?'请先提交审核':x.model&&x.model!==p.model?'请先从原卡移出':x.intendedModel||ozVBusy(x)?'有待处理任务':''
  const blocked=!!reason,ck=!blocked&&preSet.has(ozPk(x))
  return `<div data-vsearch="${esc(x.sku||'')}" class="ozMgRow ${blocked?'blocked':''}"><label class="ozMgPick"><input type="checkbox" data-mgpick value="${esc(ozPk(x))}" ${ck?'checked':''} ${blocked?'disabled':''}><span><b>${esc(x.name)}</b><code>${esc(x.offerId)}</code>${x.model?`<em>型号：${esc(x.model)}</em>`:''}${x.rating?`<em>${x.rating}★ ${ozNum(x.reviews)} 条评价</em>`:''}${blocked?'<span class="ozTag warn">'+esc(reason)+'</span>':''}</span></label><span class="ozMgAttr">${attrInputs(x,blocked||ozVLocked(x))}</span></div>`
 }).join('')
 const modelTip=locked?`已有 ${g0.length} 个变体，型号名称不可修改（改名会把原卡拆散；如需改名请先拆分再合并）`:'已为选中商品统一填写，可修改后再确认'
 const inputHtml=locked
  ?`<input id="ozMgModel" maxlength="80" value="${esc(p.model)}" readonly><small class="ozMgLock">${modelTip}</small>`
  :`<input id="ozMgModel" list="ozExistingGroups" maxlength="80" value="${esc(p.model||p.name)}" placeholder="如：Sun-100 纯棉圆领T恤"><em>${modelTip}</em>`
 modal('合并商品卡 · '+esc(p.name),`${ozProdHero(p)}
  <div class="ozDlgMeta"><span>店铺 / 类目 / 品牌 <b>${esc(ozShop(p.shop).name)} · ${esc(p.cat)} · ${esc(p.brand||'Нет бренда')}</b></span><span>类目变体特征 <b>${attrs.map(esc).join(' / ')}</b></span></div>
  <p class="ozMergeTip">只合并已经发布的同款商品。新增颜色、尺码请在「管理变体」选择「新增变体」。</p><div class="ozFormGrid"><label class="ozFld">${locked?'加入当前分组':'新建型号或选择已有分组'}${inputHtml}<datalist id="ozExistingGroups">${ozGroupTargets(p).map(n=>`<option value="${esc(n)}"></option>`).join('')}</datalist><span class="ozFldErr"></span></label></div>
  <input class="ozVSearch" data-vfilter=".ozMgList" placeholder="搜索商品名称、货号或 SKU · 跨页保留勾选"><div class="ozMgList"><div class="ozMgHead"><span>选择要并入本卡的商品（只列同店 / 同类目 / 同品牌）</span><span>变体特征（类目预设 ${esc(attrs.join(' / '))}，组合不能重复，未用到的可留空）</span></div>${rowMain}${rows||'<p class="hintTxt">没有可合并的同店 / 同类目 / 同品牌商品。</p>'}</div>
  <div class="ozDlgNote">${icon('ShieldCheck',15)}<span>合并后所选商品（各自 offer_id / SKU）共用一张商品卡，预计买家可切换 ${esc(attrs.join(' / '))}；评价由平台决定。模拟属性更新和分组核验，可在变更记录中发起恢复。</span></div>
  <input type="hidden" id="ozMgMain" value="${esc(ozPk(p))}">
  <div class="actions ozMergeActions"><div class="ozMgPrev" id="ozMgPrev" aria-live="polite"></div><label><input type="checkbox" id="ozSameItem">已核对同款且公共属性一致</label>${btn('取消','draftCancel')}<button class="primary" id="ozMgDo" data-act="ozCardMergeDo" disabled>确认合并</button></div>`,true,'ozMgDlg')
 ozMergePreview()
}
const ozVSnapshot=p=>({shop:p.shop,offerId:p.offerId,model:p.model||'',main:!!p.main,variantAttrs:{...p.variantAttrs},imageIndex:p.imageIndex||0,video:p.video||'',intendedModel:p.intendedModel||''})
const ozVLocked=p=>!!(p.aspectLocked||p.sold||p.delivered||Object.keys(p.stocks||{}).some(k=>!ozStockWritable(k)&&p.stocks[k]>0)||ozDb.postings?.some(o=>o.shop===p.shop&&['delivered','returned'].includes(o.status)&&o.items?.some(i=>i.offerId===p.offerId)))
const ozVJobs=()=>ozDb.mergeLog.filter(t=>ozInScope(t.shop))
const ozVBusy=(p,skip)=>ozDb.mergeLog.some(t=>t!==skip&&t.shop===p.shop&&t.after&&!['已完成','失败'].includes(t.status)&&t.offers.includes(p.offerId))
function ozVConflict(after,skip){
 const live=after.map(a=>ozP(ozPk(a)))
 const seen=new Map()
 for(const a of after){
  if(!a.model)continue
  const key=ozCardKey({...ozP(ozPk(a)),model:a.model})
  if(!seen.has(key))seen.set(key,[])
  seen.get(key).push(a)
 }
 const changed=new Set(live)
 for(const [i,a] of after.entries()){
  const p=live[i]
  if(!p||!ozInScope(a.shop)||p.audit==='归档')return a.offerId+' 已归档或不可用'
  if(p.intendedModel&&a.intendedModel&&p.model!==a.model)return a.offerId+' 请先在发布记录核验分组'
  if(Object.keys(p.variantAttrs||{}).some(k=>p.variantAttrs[k]&&!a.variantAttrs[k]))return a.offerId+' 不能清空已有规格'
  if(ozVBusy(p,skip))return a.offerId+' 有进行中的变更'
  if(ozVLocked(p)&&ozComboKey(p.variantAttrs)!==ozComboKey(a.variantAttrs))return a.offerId+' 已入仓或售出，规格锁定'
  if(!a.model)continue
  const key=ozCardKey({...p,model:a.model})
  const same=b=>ozCardKey(b)===key
  const group=seen.get(key)
  if(!group.checked){
   const others=ozDb.products.filter(x=>!changed.has(x)&&same(x)&&x.audit!=='归档')
   if(others.some(x=>ozVBusy(x,skip)))return '同组商品正在变更，请先核验'
   const combined=group.map(b=>({...ozP(ozPk(b)),...b})).concat(others)
   if(others.length&&group.some(x=>x.main)&&others.some(x=>x.main))return '目标组已变化，请重新核对默认项'
   if(combined.some(x=>x.cat!==p.cat||x.brand!==p.brand||ozCommonDiff(x,p).length))return a.offerId+' 与目标型号的类目、品牌或公共属性不符'
   if(new Set(combined.map(x=>ozComboKey(x.variantAttrs))).size!==combined.length)return a.offerId+' 与目标组规格重复'
   const names=new Set(combined.flatMap(x=>Object.keys(x.variantAttrs||{})))
   for(const x of combined)if([...names].some(k=>!x.variantAttrs[k]))return x.offerId+' 缺少组内规格值'
   group.checked=true
  }

 }
 return ''
}
function ozVCommit(fn,background=false){
 const old=JSON.stringify(ozDb)
 fn()
 if(!ozSave()){ozDb=JSON.parse(old);ozWarehouses=ozDb.warehouses;notify('保存失败，已还原本次操作');return false}
 if(!background){dialog.close();render()}
 return true
}
function ozVQueue(action,after,model,source='',publication){
 if(!after.length||roleOf()==='只读')return
 if(new Set(after.map(a=>a.shop)).size!==1||new Set(after.map(ozPk)).size!==after.length)return notify('请检查店铺或重复商品')
 const error=ozVConflict(after);if(error)return notify(error)
 const snap=after.map(a=>ozVSnapshot(ozP(ozPk(a))))
 if(snap.every((a,i)=>JSON.stringify(a)===JSON.stringify(after[i])))return notify('没有需要提交的变化')
 const id='MR-'+(ozDb.seq.merge+1)
 const job={id,source,action,after,model,shop:after[0].shop,at:nowStr().slice(5,16),by:publication?.operator||state.user,offers:after.map(a=>a.offerId),snap,status:'处理中'}
 const enqueue=()=>{ozDb.seq.merge++;ozDb.mergeLog.unshift(job)}
 if(publication){
  job.publication=publication.id
  enqueue()
  return job
 }
 if(!confirm(action+' · 将核验 '+after.length+' 个商品。保留货号、库存与价格，评价展示由平台决定。确认提交模拟任务？'))return
 if(ozVCommit(enqueue))ozVTask(id)
}
// 只跟进已确认发布的任务。刷新、切店或切换角色时从已保存的进度继续。
const ozPlanTimers=new Set()
function ozFollowPlan(job){
 if(!job?.publication||!['处理中','待审核','待核验分组'].includes(job.status)||ozPlanTimers.has(job.id)||roleOf()==='只读'||!ozInScope(job.shop))return
 const id=job.id
 ozPlanTimers.add(id)
 setTimeout(()=>{
  ozPlanTimers.delete(id)
  const task=ozVJobs().find(x=>x.id===id)
  if(!task||roleOf()==='只读'||!['处理中','待审核','待核验分组'].includes(task.status))return
  if(!ozVAdvance(task,true))return
  if(dialog.open){
   if(dialog.querySelector('[data-sku-task]')?.dataset.skuTask===task.publication){
    const record=ozTaskById(task.publication)
    const summary=dialog.querySelector('.ozPlanProgress')
    if(record&&summary){
     summary.innerHTML=ozGroupCheckButton(record)
     if(task.status==='已完成')dialog.querySelectorAll('[data-plan-audit]').forEach(el=>{
      const item=ozP(task.shop+'|'+el.dataset.planAudit)
      if(item)el.textContent=item.audit+(item.sku?' · '+item.sku:'')
     })
    }
   }
   else if(dialog.querySelector('[data-plan-job]')?.dataset.planJob===id)ozVTask(id)
  }
  if(['ozon/商品管理/在线商品','ozon/商品管理/发布记录','ozon/商品管理/采集箱'].includes(state.ozRoute))render()
  ozFollowPlan(task)
 },1200)
}
function ozVAdvance(t,background=false){
 if(roleOf()==='只读'||!t?.after||!['处理中','待审核','待核验分组','失败'].includes(t.status)||!ozInScope(t.shop))return
 const stale=t.snap.find(a=>{const p=ozP(ozPk(a));return !p||JSON.stringify(ozVSnapshot(p))!==JSON.stringify(a)})
 const err=stale?'商品已变化，请重新生成方案':ozVConflict(t.after,t)
 const items=t.after.map(a=>ozP(ozPk(a)))
 if(ozVCommit(()=>{
  t.error=err
  if(err){t.status='失败';return}
  if(t.status==='失败'){t.status='处理中';return}
  const draft=items.find(p=>p.audit==='草稿')
  if(draft){t.status='失败';t.error=draft.offerId+' 仍是草稿，请先提交审核';return}
  const reject=items.find(p=>p.audit==='被拒')
  if(reject){t.status='失败';t.error=reject.offerId+' 审核被拒，请先修正商品';return}
  if(t.status==='待审核')items.forEach(p=>ozCardAuditApprove(p))
  if(items.some(p=>p.audit!=='已上架')){t.status='待审核';t.error='再次查询模拟审核结果；未提交审核的商品请先在在线商品处理';return}
  if(t.status!=='待核验分组'){t.status='待核验分组';return}
  t.after.forEach((a,i)=>{
   const p=items[i]
   Object.assign(p,a,{updatedAt:nowStr()})
   p.attrs={...p.attrs,...a.variantAttrs}
   if(p.skus?.length===1)Object.assign(p.skus[0],{variantAttrs:{...a.variantAttrs},tiers:Object.values(a.variantAttrs),spec:Object.values(a.variantAttrs).join(' / ')})
  })
  t.status='已完成';t.finishedAt=nowStr();t.storefront='待人工核对'
  if(t.source){const prev=ozDb.mergeLog.find(x=>x.id===t.source);if(prev)prev.undone=true}
 },background)){if(!background)ozVTask(t.id);return true}
}
function ozVTask(id){
 const t=ozVJobs().find(x=>x.id===id);if(!t)return
 const done=t.status==='已完成',ro=roleOf()==='只读'
 const unchanged=done&&t.after?.every(a=>ozP(ozPk(a))&&JSON.stringify(a)===JSON.stringify(ozVSnapshot(ozP(ozPk(a)))))
 modal('商品变更 · '+esc(id),`<div class="ozVHero" data-plan-job="${esc(id)}"><b>${esc(t.action)} · ${esc(t.status||'历史记录')}</b><span>${esc(t.at)} · ${esc(ozShop(t.shop).name)} · ${t.offers.length} 项</span></div>
 ${done?`<div class="ozVBar"><b>买家端 · ${esc(t.storefront||'待人工核对')}</b><small>卖家分组与买家展示可能不同，按实际检查结果手动记录</small>${ro||!unchanged||t.undone?'':ozPBtn('展示一致','ozVConfirm',id,'sec')+ozPBtn('展示不一致','ozVMismatch',id,'sec')}${t.checkedAt?`<small>${esc(t.checkedAt)} · ${esc(ozMember(t.checkedBy)?.name||'—')}</small>`:''}</div>`:''}
 <p>${esc(t.error||'本地模拟 · 属性处理 → 商品审核 → 分组核验。买家端展示请以平台为准。')}</p>
 <div class="wrap"><table><thead><tr><th>货号</th><th>原型号</th><th>目标型号</th><th>规格</th><th>商品审核</th></tr></thead><tbody class="ozVRows">${(t.after||[]).map((a,i)=>`<tr><td>${esc(a.offerId)}</td><td>${esc(t.snap[i].model||'独立')}</td><td>${esc(a.model||'独立')}</td><td>${esc(ozVariantTxt(a))}</td><td>${esc(ozP(ozPk(a))?.audit||'不可用')}</td></tr>`).join('')}</tbody></table></div>
 <div class="actions">${btn('全部变更','ozVTasks')}${!t.after||ro?'':done?t.undone?'已恢复':!unchanged?'后续已有调整':btn('恢复原方案','ozCardUndo',id):btn(t.status==='失败'?'重新预检并提交':'查询处理结果','ozVCheck',id)}</div>`,true,'ozMgDlg')
}
function ozCardUndo(id){
 const t=ozVJobs().find(x=>x.id===id)
 if(t?.status!=='已完成'||!t.after||t.undone)return
 if(t.after.some(a=>!ozP(ozPk(a))||JSON.stringify(ozVSnapshot(ozP(ozPk(a))))!==JSON.stringify(a)))return notify('后续已有变更，请重新核对当前分组')
 ozVQueue('恢复',t.snap,t.model,id)
}
function ozTaskStrip(){
 const jobs=ozVJobs()
 return `<div class="ozVBar"><b>商品卡变更</b><span>进行中 ${jobs.filter(t=>t.after&&!['已完成','失败'].includes(t.status)).length} · 失败 ${jobs.filter(t=>t.status==='失败').length} · 展示不一致 ${jobs.filter(t=>!t.undone&&t.storefront==='展示不一致').length}</span>${btn('变更记录 · '+jobs.length,'ozVTasks')}</div>`
}
function ozVTasks(filter='',card){
 const jobs=(card?ozVRelated(ozCardGroup(card)):ozVJobs()).filter(x=>!filter||x.action===filter)
 modal(card?'本组变更记录':'商品变更记录',`<div class="ozVBar">${card?ozPBtn('返回变体列表','ozVView',ozPk(card),'sec'):['',...new Set(ozVJobs().map(x=>x.action))].map(k=>btn(k||'全部','ozVTasks',k)).join('')}</div>${jobs.length?`<table><thead><tr><th>时间</th><th>操作</th><th>型号</th><th>涉及商品</th><th>结果</th><th></th></tr></thead><tbody class="ozVRows">${jobs.map(t=>`<tr><td>${esc(t.at)}</td><td>${esc(t.action)}</td><td>${esc(t.model||'—')}</td><td>${t.offers.length}</td><td>${esc(t.status||'历史记录')}${t.undone?' · 已恢复':t.storefront?' · '+esc(t.storefront):''}</td><td>${btn('详情','ozVTask',t.id)}</td></tr>`).join('')}</tbody></table>`:'<p>暂无变更，可从在线商品选择合并或拆分。</p>'}`,true,'ozMgDlg')
}
function ozCardMergeApply(){
 const st=ozMergeState();if(!st||!st.confirmed||st.errs.length)return ozMergePreview()
 const group=[...new Set([...ozDb.products.filter(x=>x.shop===st.p.shop&&x.model===st.model&&x.cat===st.p.cat&&x.brand===st.p.brand),...st.rows.map(r=>r.p)])]
 const display=group.find(x=>x.model===st.model&&x.main)||st.p
 ozVQueue('合并',group.map(p=>({...ozVSnapshot(p),model:st.model,main:p===display,variantAttrs:st.rows.find(r=>r.p===p)?.vals||p.variantAttrs})),st.model)
}
function ozCardSplitModal(key){
 const p=ozP(key);if(!p||!ozInScope(p.shop))return
 if(roleOf()==='只读')return notify('当前角色仅可查看')
 const agg=ozCardAgg(p);if(agg.len<2)return notify('该商品是独立商品卡，没有可拆分的变体')
 const main=agg.main
 const rows=agg.group.map(x=>`<div class="ozMgRow"><label class="ozMgPick"><input type="checkbox" data-spick value="${esc(ozPk(x))}" ><span><b>${esc(ozVariantTxt(x))}</b><code>${esc(x.offerId)}</code>${x===main?'<span class="ozTag ok">默认展示</span>':`<em>${ozNum(sumStock(x))} 件 · ${ozMoney(x.price)}</em>`}</span></label></div>`).join('')
 modal('拆分商品卡 · '+esc(main.name),`${ozProdHero(main)}
  <div class="ozDlgMeta"><span>当前型号 <b>${esc(main.model||'—')}</b></span><span>卡内变体 <b>${agg.len}</b> 个</span><span>卡级评价 <b>${agg.rating?agg.rating+'★ '+ozNum(agg.reviews)+' 条':'暂无'}</b></span></div>
  <div class="ozVBand"><label>移出方式<select id="ozSplitMode"><option value="one">所选恢复独立</option><option value="new">所选建立新组</option><option value="all">解散整组</option></select></label><label>新组型号<input id="ozSplitName"></label></div>
  <div id="ozSpSummary" class="ozVSummary"></div><input class="ozVSearch" data-vfilter=".ozMgList" placeholder="搜索货号、颜色或尺码 · 跨页保留勾选"><div class="ozMgList">${rows}</div><p>保留商品颜色、尺码、货号及库存。解散整组会影响所有成员，评价展示由平台决定。</p>
  <input type="hidden" id="ozSpMain" value="${esc(ozPk(main))}">
  <div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="ozCardSplitDo">确认拆分</button></div>`,true,'ozMgDlg')
}
function ozCardSplitApply(){
 const p=ozP(ozOvEl('ozSpMain'));if(!p||!ozInScope(p.shop))return
 const group=ozCardGroup(p),mode=ozOvEl('ozSplitMode'),model=mode==='new'?ozOvEl('ozSplitName').trim():''
 const picks=mode==='all'?group:[...dialog.querySelectorAll('[data-spick]:checked')].map(el=>ozP(el.value))
 if(!picks.length||picks.some(x=>!group.includes(x)))return notify('请重新核对需要移出的商品')
 if(mode==='new'&&(!model||picks.length<2||ozGroupTargets(p).includes(model)))return notify('请至少选两项并使用新型号')
 const left=group.filter(x=>!picks.includes(x))
 ozVQueue('拆分',group.map(x=>({...ozVSnapshot(x),model:picks.includes(x)?model:left.length>1?p.model:'',main:picks.includes(x)?!!model&&x===picks[0]:left.length>1&&x===ozCardMain(left)})),p.model)
}
function ozGroupCheckButton(t){
 const pending=ozTaskOffers(t).map(id=>ozP(t.shop+'|'+id)).filter(p=>p?.intendedModel)
 if(!pending.length){
  const last=ozVJobs().find(x=>['发布分组','保留独立展示'].includes(x.action)&&x.shop===t.shop&&x.offers.some(id=>ozTaskOffers(t).includes(id)))
  const card=last?.status==='已完成'&&!last.undone&&ozTaskCards(t).find(p=>p.model)
  return last?btn('分组记录 · '+(last.undone?'已恢复':last.status),'ozVTask',last.id)+(card?btn('查看变体','ozVView',ozPk(card)):''):''
 }
 const running=ozVJobs().find(x=>x.after&&!['已完成','失败'].includes(x.status)&&x.shop===t.shop&&pending.some(p=>x.offers.includes(p.offerId)))
 if(running)return btn((running.publication?'自动跟进 · ':'查看进度 · ')+running.status,'ozVTask',running.id)
 if(ozSkuLive(t).length)return '等待全部货号返回结果'
 const failed=ozVJobs().find(x=>x.publication===t.id&&x.status==='失败')
 if(failed)return btn('分组异常 · 查看原因','ozVTask',failed.id)+(roleOf()==='只读'?'':btn('保留独立展示','ozVIndependent',t.id))
 return roleOf()==='只读'?'待核验分组':btn('核验分组 · '+pending.length,'ozVVerify',t.id)+(ozSkuLive(t).length?'':btn('待核验商品保留独立展示','ozVIndependent',t.id))
}
function ozVVerify(t,independent=false,auto=false){
 if(!t||!ozInScope(t.shop)||roleOf()==='只读')return
 const members=ozTaskOffers(t).map(id=>ozP(t.shop+'|'+id)).filter(p=>p?.intendedModel)
 if(!members.length)return auto?null:notify('无待核验商品')
 if(ozSkuLive(t).length)return notify('等待全部货号返回结果')
 if(independent){
  if(ozSkuLive(t).length||members.some(x=>x.model))return notify('请先核对发布结果和现有分组')
  return ozVQueue('保留独立展示',members.map(x=>({...ozVSnapshot(x),intendedModel:''})),'')
 }
 const model=members[0].intendedModel,brand=members[0].brand
 if(members.some(x=>x.brand!==brand||x.cat!==t.cat||x.intendedModel!==model))return notify('商品或目标型号已变化，请人工核对')
 const existing=ozDb.products.filter(x=>x.shop===t.shop&&x.model===model&&x.cat===t.cat&&x.brand===brand)
 if(auto&&t.groupMode==='create'&&existing.length&&!existing.some(x=>ozTaskOffers(t).includes(x.offerId)))return notify('已有同型号商品，请人工核对后再加入')
 if(t.anchorOffer){
  const original=ozP(t.shop+'|'+t.anchorOffer)
  if(!original||original.brand!==brand||original.cat!==t.cat||original.model&&original.model!==model||original.intendedModel)return notify('原商品已变化，不能自动并入')
  existing.unshift(original)
 }
 if(t.groupMode==='join'&&!existing.length)return notify('原分组已解散，请人工核对')
 const all=[...new Set([...existing,...members])]
 if(all.length<2)return notify('合并需要至少两个商品，请等待其他变体或改为独立发布')
 const main=ozCardMain(existing.length?existing:all)
 return ozVQueue('发布分组',all.map(x=>({...ozVSnapshot(x),main:x===main,model,intendedModel:''})),model,'',auto?t:null)
}
const ozVRelated=group=>ozVJobs().filter(t=>t.shop===group[0].shop&&group.some(x=>t.offers.includes(x.offerId)))
const ozVSelected=()=>[...dialog.querySelectorAll('[data-vsel]:checked')].map(el=>el.value)
function ozVSelection(){
 const all=dialog.querySelector('#ozVSelectPage')
 if(!all)return
 const visible=[...dialog.querySelectorAll('tr:not([hidden]) [data-vsel]')]
 const n=ozVSelected().length
 all.checked=!!visible.length&&visible.every(el=>el.checked)
 all.indeterminate=!all.checked&&visible.some(el=>el.checked)
 dialog.querySelector('#ozVTools').hidden=!n
 dialog.querySelector('#ozVCount').textContent='跨页已选 '+n+' 款'
}
function ozVView(p){
 const group=ozCardGroup(p),ro=roleOf()==='只读',k=ozPk(p),jobs=ozVRelated(group)
 const pending=jobs.find(t=>t.after&&!['已完成','失败'].includes(t.status))
 const review=group.some(x=>x.intendedModel),editable=!ro&&!pending&&!review
 const source=group.find(x=>x.audit==='已上架'),canAdd=editable&&source
 const keys=ozCatVariantAttrs(p.cat).filter(a=>group.some(x=>x.variantAttrs?.[a]))
 const axes=keys.map(a=>[...new Set(group.map(x=>x.variantAttrs?.[a]).filter(Boolean))])
 const gmv=new Map(ozProductGmv([ozShop(p.shop)],OZ_DAYS).map(x=>[x.p.offerId,x.gmv]))
 const prices=group.map(x=>x.price),min=Math.min(...prices),max=Math.max(...prices)
 const sales=x=>gmv.has(x.offerId)?ozMoney(gmv.get(x.offerId)):'—'
 const info=x=>ozPBtn(esc(x.offerId),'ozDetail',ozPk(x),'sec',' data-kind="product" title="'+esc(x.offerId)+'"')
 const jump=(x,label,act,ok)=>ozPBtn(label,ok&&!ro?act:'ozDetail',ozPk(x),'sec',' data-kind="product" data-variant="1"')
 const status=pending?esc(pending.action+' · '+pending.status):review?'待核实分组':group.length>1?'同组 '+group.length+' 款':'独立商品'
 const latest=jobs.find(t=>t.after&&!['编辑变体','批量主图'].includes(t.action)&&!t.undone)
 const note=latest?.status==='失败'?'上次变更失败':latest?.storefront||''
 const combos=new Map(group.map(x=>[ozComboKey(x.variantAttrs),x]))
 const matrix=keys.length===2&&axes[1].length<=15&&combos.size===group.length&&group.every(x=>keys.every(a=>x.variantAttrs?.[a])&&Object.keys(x.variantAttrs).length===2)
 const grid=matrix?`<div id="ozVGrid" hidden><div class="ozVBar"><select id="ozVMetric" aria-label="矩阵指标"><option>库存</option><option>售价</option><option>近 ${OZ_DAYS} 天成交额</option><option>商品状态</option></select>按${esc(keys[0])}分页 · 点击数值查看对应变体</div>
 <div class="wrap"><table><thead><tr><th>${esc(keys.join(' / '))}</th>${axes[1].map(v=>`<th>${esc(v)}</th>`).join('')}</tr></thead><tbody class="ozVRows ozVAxes">${axes[0].map(a=>`<tr><th>${esc(a)}</th>${axes[1].map(b=>{
  const values={[keys[0]]:a,[keys[1]]:b},x=combos.get(ozComboKey(values))
  if(!x)return '<td>'+(canAdd?ozPBtn('＋ 新增','ozVNew',ozPk(source),'sec',' data-values="'+esc(JSON.stringify(values))+'"'):'未创建')+'</td>'
  const metrics=[sumStock(x)+' 件',ozMoney(x.price),sales(x),x.audit]
  return `<td>${ozPBtn(metrics[0],'ozVFocus',ozPk(x),'sec',' data-metrics="'+esc(JSON.stringify(metrics))+'"')}</td>`
 }).join('')}</tr>`).join('')}</tbody></table></div></div>`:''
 const options=values=>values.map(v=>`<option>${esc(v)}</option>`).join('')
 const bulk=(label,op)=>ozPBtn(label,'ozVApply',k,'sec',' data-bulk="'+op+'"')
 const rows=group.map(x=>{
  const id=ozPk(x),qty=sumStock(x),active=x.audit!=='归档',modify=editable&&active
  const cost=ozCostOf(x),warehouses=Object.entries(x.stocks||{}).map(([w,q])=>w+' '+q+(ozStockWritable(w)?'':' 只读')).join(' · ')
  return `<tr data-vsearch="${esc([x.sku,x.barcode,x.offerId,ozVariantTxt(x)].join(' '))}" data-audit="${esc(x.audit)}" data-qty="${qty}" data-vid="${esc(id)}">
  ${ro?'':`<td><input type="checkbox" data-vsel aria-label="选择 ${esc(x.offerId)}" value="${esc(id)}"></td>`}
  <td><div class="ozVIdentity">${jump(x,'<span class="ozVThumb">'+ozImgTile(ozVariantMedia(x)[0],0,x.cat)+'</span>','ozVEdit',modify)}<div><b title="${esc(ozVariantTxt(x))}">${esc(ozVariantTxt(x))}</b>${x.main&&group.length>1?'<small title="仅影响 Tengo 展示">默认</small>':''}<br>${info(x)}</div></div></td>
  <td>${jump(x,ozMoney(x.price),'ozPrice',['已上架','审核中','被拒'].includes(x.audit))}</td>
  <td title="${esc(warehouses)}">${jump(x,qty?qty+' 件':'缺货','ozStock',['已上架','审核中'].includes(x.audit)&&Object.keys(x.stocks||{}).some(ozStockWritable))}</td>
  <td>${sales(x)}</td><td>${cost?'¥'+Number(cost).toFixed(2):'—'}</td><td>${esc(x.audit)}${ozVBusy(x)?' · 变更中':''}</td>
  <td>${modify?ozPBtn('编辑','ozVEdit',id,'sec')+(x.audit==='已上架'?ozPBtn('复制','ozVNew',id,'sec'):'')+(!x.main&&x.model?ozPBtn('设默认','ozVDefault',id,'sec',' title="仅影响 Tengo 展示"'):''):ozPBtn('详情','ozDetail',id,'sec',' data-kind="product"')}</td></tr>`
 }).join('')
 modal('变体管理 · '+esc(p.model||p.name),`<div class="ozVContext">${esc([ozShop(p.shop).name,p.cat,p.brand||'无品牌'].join(' / '))} · ${status} ${esc(note)}
 ${pending?btn('查看进度','ozVTask',pending.id):review?link('ozon/商品管理/发布记录','核实分组'):''}${ozPBtn('变更记录','ozVHistory',k,'sec')}</div>
 <div class="ozVHero"><b>${group.length} 个 SKU</b><span>库存 ${ozNum(group.reduce((n,x)=>n+sumStock(x),0))} 件 · 低于 10 件 ${group.filter(x=>sumStock(x)<10).length} 款</span><span>售价 ${ozMoney(min)}${max!==min?' – '+ozMoney(max):''}${max>min*1.3?' · 请核对价差':''}</span><span>近 ${OZ_DAYS} 天成交 ${ozMoney(group.reduce((n,x)=>n+(gmv.get(x.offerId)||0),0))}</span></div>
 <div class="ozVBar">${matrix?'<button data-act="ozVTab" aria-pressed="true">变体列表</button><button data-act="ozVTab" data-key="grid" aria-pressed="false">规格矩阵</button>':'<b>变体列表</b>'}<span style="flex:1"></span>
 ${editable&&p.audit!=='归档'?ozPBtn('添加已有商品','ozCardMerge',k,'sec')+(canAdd?ozPBtn('＋ 新增变体','ozVNew',ozPk(source)):'<small>上架后可新增变体</small>'):''}</div>
 ${grid}<div id="ozVList"><div class="ozVBar"><input class="ozVSearch" data-vfilter="#ozVBody" placeholder="搜索规格、货号、SKU 或条码"><select id="ozVAudit" aria-label="商品状态"><option value="">全部状态</option>${options([...new Set(group.map(x=>x.audit))])}</select><select id="ozVQty" aria-label="库存"><option value="">全部库存</option><option value="zero">缺货</option><option value="low">低于 10 件</option><option value="normal">10 件及以上</option></select>${ro?'':'<small>勾选后可批量操作</small>'}</div>
 ${ro?'':`<div class="ozVBar" id="ozVTools" hidden><b id="ozVCount"></b>${bulk('批量改价','ozOlBulkPrice')+bulk('批量改库存','ozSBulk')+bulk('批量主图','media')+bulk('导出','ozOlBulkExport')+bulk('归档','ozPfBulkArchive')+(editable&&group.length>1?bulk('移出商品卡','split'):'')+bulk('取消选择','clear')}</div>`}
 <div class="wrap"><table><thead><tr>${ro?'':'<th><input type="checkbox" id="ozVSelectPage" aria-label="选择本页"></th>'}<th>规格 / 卖家货号</th><th>售价</th><th>库存</th><th>${OZ_DAYS} 天成交额</th><th>成本 / 件</th><th>状态</th><th>操作</th></tr></thead><tbody class="ozVRows" id="ozVBody">${rows}</tbody></table></div></div>`,true,'ozMgDlg ozVManager')
}
function ozVSwitch(grid,id){
 dialog.querySelector('#ozVGrid').hidden=!grid
 dialog.querySelector('#ozVList').hidden=grid
 dialog.querySelectorAll('[data-act="ozVTab"]').forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.key==='grid')===grid)))
 if(!id)return
 const body=dialog.querySelector('#ozVBody'),bar=body.ozPager
 const row=bar.ozAll.find(r=>r.dataset.vid===id)
 if(!row)return
 if(!bar.ozRows.includes(row)){
  dialog.querySelectorAll('#ozVList .ozVBar input,#ozVList .ozVBar select').forEach(x=>x.value='')
  ozVFilter(dialog.querySelector('.ozVSearch'))
 }
 ozVPage({key:bar.id,page:1+Math.floor(bar.ozRows.indexOf(row)/+bar.querySelector('select').value)})
 bar.ozAll.forEach(r=>r.classList.toggle('ozVTarget',r===row))
 row.querySelector('button').focus()
}
function ozVApply(p,op){
 const ids=ozVSelected(),group=ozCardGroup(p),items=ids.map(ozP)
 if(!ids.length||items.some(x=>!group.includes(x)))return notify('请重新选择当前组内的变体')
 if(op==='clear'){
  dialog.querySelectorAll('[data-vsel]').forEach(el=>el.checked=false)
  return ozVSelection()
 }
 if(op==='split'){
  const busy=group.filter(x=>ozVBusy(x)||x.intendedModel)
  if(busy.length)return notify('有进行中的商品卡变更，请先核验结果：'+busy.map(x=>x.offerId).join('、'))
  ozCardSplitModal(ozPk(p))
  dialog.querySelectorAll('[data-spick]').forEach(el=>el.checked=ids.includes(el.value))
  return ozSplitSummary()
 }
 if(op==='media'){
  const blocked=items.filter(x=>x.audit==='归档'||x.intendedModel||ozVBusy(x))
  if(blocked.length)return notify('请先取消勾选归档或分组未完成的货号：'+blocked.map(x=>x.offerId).join('、'))
  const count=Math.min(...items.map(x=>ozVariantMedia(x,false).length))
  modal('批量设置主图 · '+items.length+' 款',`<p>按各自素材顺序选图，提交前请核对每个颜色。</p><div class="ozVBand"><label>主图<select id="ozVMediaIndex">${Array.from({length:count+1},(_,i)=>`<option value="${i}">${i?'素材 '+i:'继承公共图'}</option>`).join('')}</select></label></div>
  <table><tbody class="ozVRows">${items.map(x=>`<tr data-media-id="${esc(ozPk(x))}"><td>${esc(x.offerId)}</td><td>${esc(ozVariantTxt(x))}</td><td class="ozVThumb">${ozImgTile(ozVariantMedia(x,false)[0],0,x.cat)}</td></tr>`).join('')}</tbody></table>
  <div class="actions">${ozPBtn('确认提交','ozVMediaSave',ozPk(p))}</div>`,true,'ozMgDlg')
  return
 }
 if(!['ozOlBulkPrice','ozSBulk','ozPfBulkArchive','ozOlBulkExport'].includes(op))return
 const skipped=items.filter(x=>op==='ozSBulk'?!['已上架','审核中'].includes(x.audit)||!Object.keys(x.stocks||{}).some(ozStockWritable):op==='ozOlBulkPrice'?!['已上架','审核中','被拒'].includes(x.audit):op==='ozPfBulkArchive'&&!['已上架','被拒','草稿'].includes(x.audit))
 if(skipped.length===items.length)return notify('当前状态或仓位不允许此操作')
 if(skipped.length&&!confirm('将跳过以下变体，继续处理其余 '+(items.length-skipped.length)+' 款？\n'+skipped.map(x=>x.offerId+' · '+x.audit+(op==='ozSBulk'?' / '+Object.keys(x.stocks||{}).join('、'):'')).join('\n')))return
 ozVRunBulk(items.filter(x=>!skipped.includes(x)).map(ozPk),()=>ozonAct({act:op}))
}
function ozVNew(p,values){
 if(!p||!ozInScope(p.shop)||p.audit!=='已上架'||ozVBusy(p)||p.intendedModel)return notify('请先核对原商品的上架和分组状态')
 const id='OD-'+(ozDb.seq.draft+1),offerId=p.offerId.slice(0,34)+'-'+id,keys=Object.keys(p.variantAttrs||{})
 if(!keys.length&&ozVLocked(p))return notify('已锁定商品缺少规格，请先在卖家后台核对')
 if(!keys.length){notify('请先补齐原商品规格，再新增变体');return ozVEdit(p)}
 if(keys.some(a=>!ozCatVariantAttrs(p.cat).includes(a)))return notify('规格与当前类目不匹配，请核对类目属性')
 if(!values){
  modal('新变体 · '+esc(p.name),`<p>${p.model?'加入现有分组 · '+esc(p.model):'原商品 '+esc(p.offerId)+' 将与新变体一起申请分组'}。多个值用中文逗号分隔，按组合生成新货号。请勿包含已有组合。类目规格为演示配置，实际以平台属性为准。</p><div class="ozVBand">${keys.map((a,i)=>`<label>${esc(a)}<input data-new-spec="${esc(a)}" list="ozNew${i}" value="${esc(p.variantAttrs[a])}"><datalist id="ozNew${i}">${ozAspectOptions(a,p.cat).map(v=>`<option value="${esc(v)}"></option>`).join('')}</datalist></label>`).join('')}</div><div class="actions">${ozPBtn('创建草稿并完善','ozVBuild',ozPk(p))}</div>`,true,'ozMgDlg')
  return
 }
 const proposed=JSON.parse(values)
 if(keys.some(k=>!proposed[k]))return notify('请补齐规格，不能与现有变体重复')
 const tier=keys.map(name=>({name,options:[...new Set(proposed[name].split('，').map(v=>v.trim()).filter(Boolean))]}))
 const skus=ozSkuComboGen(tier,[],offerId,p.price,p.cost)
 if(!skus)return notify('请检查规格值与组合数量（本地上限 1500）')
 const used=new Set(ozCardGroup(p).map(x=>ozComboKey(x.variantAttrs)))
 for(const row of skus){
  const combo=ozComboKey(Object.fromEntries(keys.map((k,i)=>[k,row.tiers[i]])))
  if(used.has(combo))return notify('规格重复：'+row.spec)
  used.add(combo)
  row.video=p.video||''
 }
 if(skus.length===1)skus[0].offerId=offerId
 else if(!confirm('将创建 '+skus.length+' 个新变体，库存初始为 0。继续完善草稿？'))return
 const chart=ozDb.templates.find(t=>t.type==='sizechart'&&t.scope.cat===p.cat&&t.status!=='disabled'&&(!t.scope.shops?.length||t.scope.shops.includes(p.shop)))
 const draft={id,offerId,anchorOffer:p.model?'':p.offerId,sizeChartTplId:chart?.id||'',assignee:state.user,claimedBy:state.user,claimedAt:nowStr(),name:p.name,shop:p.shop,cat:p.cat,attrs:{...p.attrs},brand:p.brand,model:p.model||(ozGroupTargets(p).includes(p.name)?offerId:p.name),groupMode:p.model?'join':'create',price:p.price,minPrice:p.minPrice,oldPrice:p.oldPrice,stock:0,desc:p.desc||'',weight:p.weight,dim:{...p.dim},warehouseId:ozWarehouses.find(w=>w.shop===p.shop&&w.active!==false&&Object.hasOwn(p.stocks||{},w.kind))?.id||ozWarehouses.find(w=>w.shop===p.shop&&w.active!==false)?.id,images:ozVariantMedia(p).map((s,i)=>s||'示例素材 '+(i+1)),tier,skus,source:{type:'手工',cost:p.cost},createdAt:nowStr().slice(5,16),updatedAt:nowStr().slice(5,16),history:[[nowStr().slice(5,16),'复制变体 · 请调整规格并核对素材']]}

 if(ozVCommit(()=>{ozDb.seq.draft++;ozDb.drafts.unshift(draft)})){ozEditSnap=null;ozDraftEditModal(id);document.querySelector('.ozTypeRow')?.scrollIntoView({block:'start'});notify('已保存为草稿，请核对价格、库存与图片')}
}
function ozVEdit(p){
 const locked=ozVLocked(p)
 modal('规格与素材 · '+esc(p.offerId),`<div class="ozVBand">${ozCatVariantAttrs(p.cat).map(a=>`<label>${esc(a)}<input data-va="${esc(a)}" value="${esc(p.variantAttrs?.[a]||'')}" ${locked?'readonly':''}></label>`).join('')}<label>主图序号（0 继承）<input type="number" id="ozVImage" min="0" max="${ozVariantMedia(p).length}" value="${+p.imageIndex||0}"></label><label>视频素材编号<input id="ozVVideo" value="${esc(p.video||'')}"></label></div><div class="ozVMedia">${ozVariantMedia(p,false).map((m,i)=>`<span>${ozImgTile(m,i,p.cat)}<b>素材 ${i+1}</b></span>`).join('')}</div><p>${locked?'已入仓或售出，规格锁定':'请按实际商品填写，入仓或售出后规格可能锁定'} · 可选素材 ${ozVariantMedia(p).length} 张</p><div class="actions">${ozPBtn('提交变更','ozVUpdate',ozPk(p))}</div>`,true,'ozMgDlg')
}
function ozVariantAct(d){
 const k=d.key||'',p=ozP(k)
 if(d.act==='ozVTab'||d.act==='ozVFocus'){if(dialog.querySelector('#ozVGrid'))ozVSwitch(k==='grid',d.act==='ozVFocus'?k:'');return true}
 if(d.act==='ozVHistory'){if(p&&ozInScope(p.shop))ozVTasks('',p);return true}
 if(d.act==='ozVPage'){ozVPage(d);return true}
 if(d.act==='ozVTasks'){ozVTasks(k);return true}
 if(d.act==='ozVTask'){ozVTask(k);return true}
 if(d.act==='ozVView'){if(p&&ozInScope(p.shop))ozVView(p);return true}
 if(roleOf()==='只读')return true
 if(['ozVConfirm','ozVMismatch'].includes(d.act)){
  const task=ozVJobs().find(t=>t.id===k&&t.status==='已完成')
  if(task&&!task.undone&&task.after?.every(a=>ozP(ozPk(a))&&JSON.stringify(a)===JSON.stringify(ozVSnapshot(ozP(ozPk(a)))))&&confirm('仅记录本次人工核对结果，不更改平台商品。继续？')&&ozVCommit(()=>{
   task.storefront=d.act==='ozVConfirm'?'已人工确认':'展示不一致'
   task.checkedBy=state.user;task.checkedAt=nowStr()
  }))ozVTask(k)
 }
 else if(d.act==='ozVBatch')ozVBatch()
 else if(d.act==='ozVCheck')ozVAdvance(ozVJobs().find(t=>t.id===k))
 else if(d.act==='ozVVerify'||d.act==='ozVIndependent')ozVVerify(ozTaskById(k),d.act==='ozVIndependent')
 else if(d.act==='ozVMerge'){
  const list=JSON.parse(d.ids).map(ozP).filter(x=>x&&ozInScope(x.shop))
  const base=list.find(x=>x.model)||list[0]
  if(!base||list.length<2||list.some(x=>x.shop!==base.shop||x.brand!==base.brand||x.cat!==base.cat||x.audit==='归档'||x.model&&x.model!==base.model))notify('请勾选同店、同品牌、同类目、未归档商品，已有分组最多一个')
  else ozCardMergeModal(ozPk(base),list.filter(x=>x!==base).map(ozPk))
 }
 else if(!p||!ozInScope(p.shop))return false
 else if(d.act==='ozVApply')ozVApply(p,d.bulk)
 else if(p.audit==='归档')return false
 else if(d.act==='ozVMediaSave'){
  const i=Number(ozOvEl('ozVMediaIndex')),group=ozCardGroup(p)
  const items=[...dialog.querySelectorAll('[data-media-id]')].map(el=>ozP(el.dataset.mediaId))
  if(items.some(x=>!group.includes(x)||x.intendedModel||i>ozVariantMedia(x,false).length)||!Number.isInteger(i)||i<0)notify('请重新核对商品与素材')
  else ozVQueue('批量主图',items.map(x=>({...ozVSnapshot(x),imageIndex:i})),p.model)
 }
 else if(d.act==='ozVNew')ozVNew(p,d.values)
 else if(d.act==='ozVBuild')ozVNew(p,JSON.stringify(Object.fromEntries([...dialog.querySelectorAll('[data-new-spec]')].map(el=>[el.dataset.newSpec,el.value.trim()]))))
 else if(d.act==='ozVEdit')ozVEdit(p)
 else if(d.act==='ozVDefault'){
  const g=ozCardGroup(p)
  if(g.some(x=>ozVBusy(x)))notify('请先完成商品卡变更')
  else if(ozVCommit(()=>g.forEach(x=>x.main=x===p)))ozVView(p)
 }
 else if(d.act==='ozVUpdate'){
  const imageIndex=+ozOvEl('ozVImage'),variantAttrs=Object.fromEntries([...dialog.querySelectorAll('[data-va]')].map(el=>[el.dataset.va,el.value.trim()]).filter(a=>a[1]))
  if(!Number.isInteger(imageIndex)||imageIndex<0||imageIndex>ozVariantMedia(p).length||!Object.keys(variantAttrs).length)notify('请核对规格和主图序号')
  else ozVQueue('编辑变体',[{...ozVSnapshot(p),variantAttrs,imageIndex,video:ozOvEl('ozVVideo')}],p.model)
 }
 else return false
 return true
}
document.addEventListener('input',e=>{if(e.target.closest&&e.target.closest('dialog.ozMgDlg'))ozMergePreview()})
document.addEventListener('change',e=>{if(e.target.closest&&e.target.closest('dialog.ozMgDlg'))ozMergePreview()})
// 在线商品详情：与编辑弹窗同一套左右分栏骨架 —— 左侧概况 / 价格 / 库存 / 调价记录，右侧主图、基础信息、类目属性、SKU、商品详情、物流包装
function ozProductModal(key){
 const p=ozP(key);if(!p)return
 const sh=ozShop(p.shop),catRec=ozCategoryAttr.find(c=>c.cat===p.cat),dict=ozCatAttrs(p.cat),attrs=p.attrs||{},brand=p.brand||'Нет бренда'
 const imgs=ozVariantMedia(p)
 const stocks=Object.entries(p.stocks||{}),sum=stocks.reduce((a,[,v])=>a+(+v||0),0)
 const sug=ozSuggestPrice(p),age=ozMinAge(p),disc=p.oldPrice>p.price?Math.round((1-p.price/p.oldPrice)*100):0
 const logs=(ozDb.priceLog||[]).filter(l=>l.shop===p.shop&&l.offerId===p.offerId).slice(0,4)
 const w=+p.weight||0,dim=p.dim||{l:0,w:0,h:0},vol=dim.l&&dim.w&&dim.h?dim.l*dim.w*dim.h/6000:0,bill=Math.max(w,vol)
 const names=dict.map(([n])=>n)
 const hintHtml=h=>esc(h).replace(/Нет бренда/g,'<span style="white-space:nowrap">Нет бренда</span>')
 const attrCells=dict.map(([n,t,req,hint])=>{const v=attrs[n],empty=v===undefined||String(v).trim()==='';return `<div><dt>${esc(n)} <em>${esc(t)}${req==='必填'?' · 必填':' · 选填'}</em></dt><dd>${empty?(req==='必填'?ozTag('必填未填写','bad'):'<span class="muted">—</span>'):esc(v)}${hint?`<small class="ozDetHint">${hintHtml(hint)}</small>`:''}</dd></div>`}).join('')
  +Object.keys(attrs).filter(n=>!names.includes(n)&&String(attrs[n]||'').trim()).map(n=>`<div><dt>${esc(n)}</dt><dd>${esc(attrs[n])}</dd></div>`).join('')
 const skus=p.skus||[]
 const agg=ozCardAgg(p),isGroup=agg.len>1
 const skuHtml=skus.length
  ?`<div class="ozSkuScroll"><table class="ozSkuTbl"><thead><tr><th>规格值</th><th>SKU 货号 offer_id</th><th>条码</th><th>价格（₽）</th><th>库存</th></tr></thead><tbody>${skus.map(x=>`<tr><td>${esc(x.spec||'—')}</td><td>${esc(x.offerId||'—')}</td><td>${esc(x.barcode||'—')}</td><td>${ozMoney(x.price)}</td><td>${ozNum(x.stock)}</td></tr>`).join('')}</tbody></table></div>`
  :`<dl class="ozDetGrid"><div><dt>规格</dt><dd>单规格商品（1 个 SKU）</dd></div><div><dt>卖家货号 offer_id</dt><dd><b>${esc(p.offerId)}</b></dd></div><div><dt>Ozon SKU</dt><dd>${p.sku?esc(p.sku):'<span class="muted">未分配（审核通过后由 Ozon 分配）</span>'}</dd></div><div><dt>售价 / 可售库存</dt><dd>${ozMoney(p.price)} / ${ozNum(sum)} 件</dd></div></dl>`
 const side=`<aside class="ozEdSide">
  <div class="ozEdCard"><h4>商品卡概况</h4><div class="ozEdShop">${ozShopCell(p.shop)}<small>Client-Id ${esc(sh.clientId)} · ${esc(sh.scheme)}</small></div>
   <dl class="ozEdMeta"><dt>审核状态</dt><dd>${ozBadge(p.audit)}</dd><dt>offer_id</dt><dd>${esc(p.offerId)}</dd><dt>SKU</dt><dd>${p.sku?esc(p.sku):'未分配'}</dd><dt>条码</dt><dd>${esc(p.barcode||'—')}</dd><dt>类目</dt><dd>${esc(p.cat)}${catRec?`<br><small>type_id ${catRec.typeId}</small>`:''}</dd><dt>品牌</dt><dd>${esc(brand)}</dd><dt>型号名称</dt><dd>${p.model?esc(p.model):'<span class="muted">未填</span>'}</dd><dt>共用商品卡</dt><dd>${isGroup?`${agg.len} 个变体 · 默认展示项 ${esc(agg.main.offerId)}`:'独立商品卡'}</dd><dt>评价</dt><dd>${p.rating?p.rating+'★ · '+ozNum(p.reviews)+' 条':'暂无评价'}</dd><dt>上架时间</dt><dd>${esc(p.createdAt||'—')}</dd><dt>最近更新</dt><dd>${esc(p.updatedAt||'—')}</dd></dl></div>
  <div class="ozEdCard"><h4>价格（₽）</h4>
   <dl class="ozEdMeta"><dt>售价</dt><dd><b style="font-size:15px">${ozMoney(p.price)}</b>${disc?` <span class="ozTag ok">−${disc}%</span>`:''}</dd><dt>划线价</dt><dd>${ozPriceOr(p.oldPrice)}</dd><dt>促销限制</dt><dd>${ozPriceOr(p.minPrice)}<br><small>${age} 天前更新${age>30?' · 已超 30 天':''}</small></dd><dt>价格指数</dt><dd>${ozIdxTag(p.idx)}</dd><dt>建议价</dt><dd>${sug?`<b class="ozBlue">${ozMoney(sug)}</b>${ozSuggestFloored(p)?'<br><small>已按最低价兜底</small>':''}`:'<span class="muted">无需调价</span>'}</dd><dt>成本价 · 毛利</dt><dd>${(()=>{const c=ozCostOf(p),mg=c?ozCostMargin(p,c):null;return c?`<b>¥${c.toFixed(2)}</b>${mg?` · 毛利率 <span class="${mg.pct<0?'danger':''}">${ozPct1(mg.pct)}</span>`:''}<br><small>${esc(ozCostSrcTxt(p))}${p.costAt?' · '+esc(p.costAt):''}</small>`:'<span class="muted">待绑定</span>'})()}${roleOf()==='只读'?'':` <button type="button" class="ozCostBtn" data-act="ozCostEdit" data-key="${esc(key)}">${ozCostOf(p)?'改成本':'绑定成本'}</button>`}</dd></dl></div>
  <div class="ozEdCard"><h4>库存 <b class="${sum===0?'bad':ozIsLow(p)?'warn':'ok'}">${sum===0?'售罄':ozIsLow(p)?'低库存':'正常'}</b></h4>
   <dl class="ozEdMeta">${stocks.map(([k,v])=>`<dt>${esc(k)}${k==='FBO'?' 仓':''}</dt><dd>${ozNum(v)} 件${!ozStockWritable(k)?' <small>只读</small>':''}</dd>`).join('')||'<dt>合计</dt><dd>—</dd>'}<dt>合计</dt><dd><b>${ozNum(sum)}</b> 件</dd><dt>低库存警戒线</dt><dd>${ozStockWarn(p)} 件<small> 固定件数提醒，可在「编辑商品」修改；按日均销量的可售天数见「补货计划」</small></dd></dl></div>
  <div class="ozEdCard"><h4>价格调整记录 <b>${logs.length?'最近 '+logs.length+' 条':''}</b></h4>
   ${logs.length?`<ul class="ozEdHist">${logs.map(l=>`<li><small>${esc(l.at)}</small> ${ozMoney(l.from)} → ${ozMoney(l.to)} <span class="ozTag info">${esc(l.src)}</span><br><small>${esc(l.by)}</small></li>`).join('')}</ul>`:'<p class="hintTxt">暂无改价记录</p>'}</div>
 </aside>`
 const main=`<section class="ozEdMain">
  ${p.audit==='被拒'?`<div class="ozAlert">${icon('TriangleAlert',16)}<div><b>审核被拒原因</b>：${esc(p.reject||'—')}。修改商品资料后重新提交审核。</div></div>`:''}
  <div class="ozEdSec"><h4>1 · 主图与媒体<small>${imgs.length} 张 · 第 1 张为主图 · Ozon 要求主图 ≥ 300×300 像素，禁水印与促销文案</small></h4>
   ${imgs.length?`<div class="ozImgGrid">${imgs.map((s,i)=>`<div class="ozImgT ${i===0?'main':''}">${ozImgTile(s,i,p.cat)}${i===0?'<b class="ozImgMain">主图</b>':''}</div>`).join('')}</div>`:'<p class="hintTxt">暂无主图，点下方「编辑商品」上传。</p>'}</div>
  <div class="ozEdSec"><h4>2 · 基础信息</h4>
   <dl class="ozDetGrid"><div><dt>商品名称 name</dt><dd><b>${esc(p.name)}</b></dd></div><div><dt>品牌 brand</dt><dd>${esc(brand)}</dd></div><div><dt>类目 category</dt><dd>${esc(p.cat)}${catRec?` <small>type_id ${catRec.typeId}</small>`:''}</dd></div><div><dt>卖家货号 / Ozon SKU</dt><dd>${esc(p.offerId)} / ${p.sku?esc(p.sku):'未分配'}</dd></div><div><dt>条形码 barcode</dt><dd>${esc(p.barcode||'—')}</dd></div><div><dt>上架 / 最近更新</dt><dd>${esc(p.createdAt||'—')} / ${esc(p.updatedAt||'—')}</dd></div></dl></div>
  <div class="ozEdSec"><h4>3 · 类目属性<small>${esc(p.cat)} · 按 /v1/description-category/attribute 字典 · ${dict.length?'共 '+dict.length+' 项':'该类目属性字典未登记'}</small></h4>
   ${dict.length?`<dl class="ozDetGrid">${attrCells}</dl>`:`<p class="hintTxt">演示环境属性字典覆盖 9 个常用类目；当前类目未登记字典${Object.keys(attrs).length?`，已保存属性：${esc(Object.entries(attrs).map(([k,v])=>k+'='+v).join('、'))}`:'，仅维护名称 / 品牌 / 价格 / 库存'}。</p>`}</div>
  <div class="ozEdSec"><h4>4 · 共用商品卡<small>Ozon 按「型号名称」把同店 / 同类目 / 同品牌的独立商品合并为一张卡${isGroup?' · 当前卡 '+agg.len+' 个变体':''}</small></h4>
   ${isGroup?`<div class="ozDlgMeta"><span>型号名称 <b>${esc(p.model)}</b></span><span>默认展示项 <b>${esc(agg.main.offerId)}</b></span><span>卡级评价 <b>${agg.rating?agg.rating+'★ '+ozNum(agg.reviews)+' 条':'暂无'}</b></span></div>
   <div class="ozSkuScroll"><table class="ozSkuTbl"><thead><tr><th>角色</th><th>变体特征（类目预设）</th><th>货号 offer_id</th><th>Ozon SKU</th><th>价格</th><th>库存</th><th>审核</th><th>操作</th></tr></thead><tbody>${agg.group.map(x=>`<tr class="${x===p?'cur':''}"><td>${x.main?'<span class="ozTag ok">默认展示项</span>':'<span class="ozTag gray">变体</span>'}</td><td>${esc(ozVariantTxt(x))}</td><td><code>${esc(x.offerId)}</code></td><td>${x.sku?esc(x.sku):'未分配'}</td><td>${ozMoney(x.price)}</td><td>${ozNum(sumStock(x))}</td><td>${ozBadge(x.audit)}</td><td>${x===p?'<span class="ozOlSub">当前查看</span>':`<button type="button" class="ozLinkBtn" data-act="ozDetail" data-kind="product" data-key="${esc(ozPk(x))}">查看</button>`}</td></tr>`).join('')}</tbody></table></div>
   <p class="hintTxt">同一型号名称的所有变体必须同店 / 同类目 / 同品牌，变体特征值不能重复；评价与评分以平台实际展示为准。</p>`
   :`<dl class="ozDetGrid"><div><dt>型号名称</dt><dd>${p.model?esc(p.model):'<span class="muted">未填（独立商品卡）</span>'}</dd></div><div><dt>变体特征</dt><dd>${p.model?esc(ozVariantTxt(p)):(ozCatCanMerge(p.cat)?'可合并本类目变体特征：'+esc(ozCatVariantAttrs(p.cat).join(' / ')):'该类目无变体特征，不能合并')}</dd></div><div><dt>卖家货号 / Ozon SKU</dt><dd>${esc(p.offerId)} / ${p.sku?esc(p.sku):'未分配'}</dd></div><div><dt>售价 / 可售库存</dt><dd>${ozMoney(p.price)} / ${ozNum(sum)} 件</dd></div></dl>${skuHtml&&skus.length?skuHtml:''}`}
   ${roleOf()==='只读'?'':`<div class="ozCardActs">${ozCatCanMerge(p.cat)?`<button type="button" class="ozOpr ozOpr--sec" data-act="ozCardMerge" data-key="${esc(key)}">${isGroup?'并入其他商品 / 转移':'合并商品卡'}</button>`:'<span class="ozTag warn">该类目没有平台预设的变体特征，不能合并为一张商品卡</span>'}${isGroup?`<button type="button" class="ozOpr ozOpr--sec" data-act="ozCardSplit" data-key="${esc(key)}">拆分 / 移出变体</button>`:''}</div>`}</div>
  <div class="ozEdSec"><h4>5 · 商品详情 description<small>随 /v3/product/import 提交 · 支持 &lt;p&gt; &lt;ul&gt; &lt;li&gt; &lt;b&gt;</small></h4>
   <div class="ozDescPrev">${p.desc&&String(p.desc).trim()?ozDescHtml(p.desc):'<span class="muted">暂无商品描述，点下方「编辑商品」补充卖点、参数与包装清单。</span>'}</div></div>
  <div class="ozEdSec"><h4>6 · 物流与包装</h4>
   ${w||dim.l?`<dl class="ozDetGrid"><div><dt>重量</dt><dd>${w?w+' kg':'—'}</dd></div><div><dt>包装尺寸（长×宽×高）</dt><dd>${dim.l?`${dim.l}×${dim.w}×${dim.h} cm`:'—'}</dd></div><div><dt>体积重 <small>长×宽×高 ÷ 6000</small></dt><dd>${vol?vol.toFixed(2)+' kg':'—'}</dd></div><div><dt>计费重 <small>取实重与体积重较大者</small></dt><dd><b>${bill?bill.toFixed(2)+' kg':'—'}</b></dd></div></dl>`:'<p class="hintTxt">尚未维护重量与包装尺寸，可在「编辑商品」中补充；超过物流方式上限会在发布记录里返回失败原因。</p>'}</div>
 </section>`
 const pk=esc(ozPk(p)),canWh=Object.keys(p.stocks||{}).some(ozStockWritable)
 let acts=`<button data-act="draftCancel">关闭</button>`
 if(roleOf()!=='只读'){
  if(['已上架','审核中','被拒'].includes(p.audit))acts+=` <button data-act="ozPrice" data-key="${pk}">改价</button>`
  if(['已上架','审核中'].includes(p.audit)&&canWh)acts+=` <button data-act="ozStock" data-key="${pk}">改库存</button>`
  if(p.audit==='审核中')acts+=` <button data-act="ozAuditPoll" data-key="${pk}">查询审核结果</button>`
  if(['被拒','草稿'].includes(p.audit))acts+=` <button data-act="ozReaudit" data-key="${pk}">${p.audit==='被拒'?'重新提交审核':'提交审核'}</button>`
  if(['已上架','被拒','草稿'].includes(p.audit))acts+=` <button data-act="ozArchive" data-key="${pk}">归档</button>`
  acts+=p.audit==='归档'?` <button class="primary" data-act="ozUnarchive" data-key="${pk}">恢复上架</button>`:` <button class="primary" data-act="ozOnlineEdit" data-key="${pk}">编辑商品</button>`
 }
 modal('商品详情 · '+esc(p.name),`<div class="ozEd">${side}${main}</div><div class="actions"><small class="ozEdFootTip">${esc(p.offerId)} · ${esc(sh.name)} · 数据来自 /v3/product/info/list（演示种子）</small>${acts}</div>`,true,'ozEdDlg')
}
// 成本绑定弹窗（单卡）：Tengo 内部字段，不调用 Ozon API；售价折合毛利率实时预览
function ozCostModal(key){
 const p=ozP(key);if(!p)return
 const c=ozCostOf(p),mg=c?ozCostMargin(p,c):null,src=ozCostSrcTxt(p)
 const logs=(ozDb.costLog||[]).filter(l=>l.shop===p.shop&&l.offerId===p.offerId).slice(0,3)
 const hist=logs.length?`<div class="ozCostHist"><h5>最近成本修改</h5><ul class="ozEdHist">${logs.map(l=>`<li><small>${esc(l.at)}</small> ${l.from?'¥'+(+l.from).toFixed(2)+' → ':''}¥${(+l.to).toFixed(2)} · ${esc((ozMember(l.by)||{}).name||'—')}</li>`).join('')}</ul></div>`:''
 modal('成本绑定 · '+esc(p.name),`${ozProdHero(p)}
  <div class="ozDlgMeta"><span>当前成本 <b>${c?'¥'+c.toFixed(2):'待绑定'}</b></span><span>来源 <b>${esc(src)}</b></span><span>售价折合 <b>¥${ozPriceCny(p.price).toFixed(2)}</b></span>${mg?`<span>毛利率 <b class="${mg.pct<0?'danger':''}">${ozPct1(mg.pct)}</b></span>`:''}</div>
  <div class="ozFormGrid">
   <label class="ozFld">采购成本（CNY / 单件）<em>必填 · 大于 0 · 可按采购 + 关税 + 头程核算</em><input id="ozCostVal" type="number" min="0.01" step="0.01" value="${c||''}" placeholder="如：68"><span class="ozFldErr"></span></label>
   <label class="ozFld">单件毛利（CNY）<em>售价折合 − 平台费用 13.0% − 采购成本</em><input id="ozCostMargin" disabled value="${mg?('¥'+(mg.cny*(1-mg.rate)-c).toFixed(2)+' · 毛利率 '+ozPct1(mg.pct)):'—'}"></label>
  </div>
  <div class="ozDlgMeta" id="ozCostAfter"></div>
  <div class="ozDlgNote">${icon('ShieldCheck',15)}<span>采购成本是 <b>Tengo 内部经营字段</b>，只存本机工作台，不调用 Ozon API、不回写平台。保存后立即用于在线商品「成本价 · 毛利」与「财务对账 · 利润分析」（利润分析按固定演示汇率 1 ₽ ≈ ¥0.075 把成本折算为卢布，销量 = 成交额 ÷ 售价）；毛利率为估算值，未扣物流、退货与广告。改成本不会让商品重新进入审核，也不写价格调整记录。</span></div>
  ${hist}
  <input type="hidden" id="ozOffer" value="${esc(ozPk(p))}">
  <div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="ozCostSave">保存成本</button></div>`,true,'ozCostDlg')
 ozCostLive()
}
// 编辑在线商品（商品卡）：资料走 /v3/product/import（改后重新进审核），价格走 /v1/product/import/prices，库存走 /v2/products/stocks
function ozOnlineEditSnap(){
 const g=id=>((document.getElementById(id)||{}).value||'').trim(),attrs={}
 ;[...document.querySelectorAll('dialog [data-ozattr]')].forEach(el=>{attrs[el.dataset.ozattr]=el.value.trim()})
 const num=id=>g(id)===''?0:+g(id)
 return {name:g('ozOEName'),brand:g('ozOEBrand'),price:num('ozOEPrice'),oldPrice:num('ozOEOld'),minPrice:num('ozOEMin'),desc:g('ozDDescOE'),attrs,
  weight:num('ozOEWeight'),dim:{l:num('ozOEL'),w:num('ozOEW'),h:num('ozOEH')},barcode:g('ozOEBarcode'),stockWarn:g('ozOEWarn')===''?undefined:+g('ozOEWarn')}
}
function ozOnlineEditModal(key){
 const p0=ozP(key);if(!p0)return
 state.ozOEOffer=ozPk(p0)
 if(state.ozOEImgsFor!==state.ozOEOffer){ozOEImgs=ozVariantMedia(p0);state.ozOEImgsFor=state.ozOEOffer}
 const sn=state.ozOESnap||{},p={...p0,...sn,stocks:p0.stocks}
 const sh=ozShop(p.shop),cat=state.ozOECat||p.cat,catRec=ozCategoryAttr.find(c=>c.cat===cat),catChanged=cat!==p0.cat
 const grp=!!(p.model||p.intendedModel),vaAttrs=ozCatVariantAttrs(cat)
 const attrs=ozCatAttrs(cat).filter(([n])=>n!=='名称'&&n!=='品牌')
 const attrRows=attrs.map(([n,t,req,hint])=>`<div class="ozEdAttr ${req==='必填'?'req':''}"><label>${esc(n)} <em>${esc(t)}${req==='必填'?' · 必填':' · 选填'}</em>${hint?`<small>${esc(hint)}</small>`:''}${ozAttrControl('',n,t,hint,catChanged?((sn.attrs||{})[n]||''):((p.attrs||{})[n]||''),true)}<span class="ozFldErr"></span></label></div>`).join('')
 const stkRows=Object.entries(p.stocks||{}).map(([wh,q])=>!ozStockWritable(wh)
  ?`<label>${esc(wh)} <em>只读</em><input value="${ozNum(q)} 件" disabled></label>`
  :`<label>${esc(wh)} 仓位库存 <em>卖家仓 · 可改</em><input data-ozwh="${esc(wh)}" type="number" min="0" step="1" value="${q}"><span class="ozFldErr"></span></label>`).join('')
 const skus=p.skus||[]
 const skuHtml=skus.length?`<div class="ozSkuScroll"><table class="ozSkuTbl"><thead><tr><th>规格值</th><th>SKU 货号</th><th>价格（₽）</th><th>库存</th></tr></thead><tbody>${skus.map(x=>`<tr><td>${esc(x.spec||'—')}</td><td>${esc(x.offerId||'—')}</td><td>${ozMoney(x.price)}</td><td>${ozNum(x.stock)}</td></tr>`).join('')}</tbody></table></div><p class="hintTxt">在「管理变体」中维护规格、素材与商品卡关系；此处只读展示。</p>`
  :`<p class="hintTxt">单规格商品：当前商品卡只对应 offer_id <b>${esc(p.offerId)}</b> 一个 SKU。在「管理变体」中维护规格、素材与商品卡关系。</p>`
 // 左侧保存校验：按已保存值 + 当前快照预检，保存时以最新输入为准
 const curAttrs=catChanged?{}:(p.attrs||{})
 const initAttrs={...curAttrs}
 if(ozCatAttrs(cat).some(([n])=>n==='名称'))initAttrs['名称']=p.name
 if(ozCatAttrs(cat).some(([n])=>n==='品牌'))initAttrs['品牌']=p.brand||'Нет бренда'
 const checks=ozOEChecks({name:p.name,price:p.price,oldPrice:p.oldPrice,minPrice:p.minPrice,attrs:initAttrs,cat,weight:p.weight,dim:p.dim,barcode:p.barcode,images:ozOEImgs.length})
 const badN=checks.filter(x=>!x.ok).length
 const stocks=Object.entries(p.stocks||{}),sum=stocks.reduce((a,[,v])=>a+(+v||0),0)
 const wInit=+p.weight||0,dimInit=p.dim||{l:0,w:0,h:0},volInit=dimInit.l&&dimInit.w&&dimInit.h?dimInit.l*dimInit.w*dimInit.h/6000:0,billInit=Math.max(wInit,volInit)
 const sug=ozSuggestPrice(p),logs=(ozDb.priceLog||[]).filter(l=>l.shop===p.shop&&l.offerId===p.offerId).slice(0,4)
 const side=`<aside class="ozEdSide">
  <div class="ozEdCard"><h4>商品卡概况</h4><div class="ozEdShop">${ozShopCell(p.shop)}<small>Client-Id ${esc(sh.clientId)} · ${esc(sh.scheme)}</small></div>
   <dl class="ozEdMeta"><dt>审核状态</dt><dd>${ozBadge(p.audit)}${p.audit==='被拒'&&p.reject?`<br><small style="color:#c2372b">${esc(p.reject)}</small>`:''}</dd><dt>offer_id</dt><dd>${esc(p.offerId)}</dd><dt>SKU</dt><dd>${p.sku?esc(p.sku):'未分配'}</dd><dt>类目</dt><dd>${esc(cat)}${catRec?`<br><small>type_id ${catRec.typeId}</small>`:''}</dd><dt>品牌</dt><dd>${esc(p.brand||'Нет бренда')}</dd><dt>评价</dt><dd>${p.rating?p.rating+'★ · '+ozNum(p.reviews)+' 条':'暂无评价'}</dd></dl></div>
  <div class="ozEdCard"><h4>保存校验 <b id="ozOECheckBadge" class="${badN?'bad':'ok'}">${badN?badN+' 项待完善':'全部通过'}</b></h4><ul class="ozEdCheck" id="ozOECheckList" data-cat="${esc(cat)}">${checks.map(x=>`<li class="${x.ok?'ok':'bad'}">${x.ok?'✓':'✗'} ${esc(x.label)}</li>`).join('')}</ul>
   <p class="hintTxt" style="margin:6px 0 0">随输入实时校验；保存时以最新输入为准。修改商品资料 / 媒体后重新进入「审核中」。</p></div>
  <div class="ozEdCard"><h4>价格与库存</h4><dl class="ozEdMeta"><dt>售价</dt><dd><b>${ozMoney(p.price)}</b></dd><dt>划线 / 最低</dt><dd>${ozPriceOr(p.oldPrice)} / ${ozPriceOr(p.minPrice)}</dd><dt>价格指数</dt><dd>${ozIdxTag(p.idx)}</dd><dt>建议价</dt><dd>${sug?`<b class="ozBlue">${ozMoney(sug)}</b>${ozSuggestFloored(p)?' <small>兜底</small>':''}`:'<span class="muted">无需调价</span>'}</dd><dt>分仓库存</dt><dd>${stocks.map(([k,v])=>`${esc(k)} ${ozNum(v)}`).join(' · ')||'—'}<br><small>合计 ${ozNum(sum)} 件 · 警戒线 ${ozStockWarn(p)} 件</small></dd></dl></div>
  <div class="ozEdCard"><h4>调价记录 <b>${logs.length?'最近 '+logs.length+' 条':''}</b></h4>${logs.length?`<ul class="ozEdHist">${logs.map(l=>`<li><small>${esc(l.at)}</small> ${ozMoney(l.from)} → ${ozMoney(l.to)} <span class="ozTag info">${esc(l.src)}</span></li>`).join('')}</ul>`:'<p class="hintTxt">暂无改价记录</p>'}</div>
 </aside>`
 const main=`<section class="ozEdMain">
  <div class="ozEdSec"><h4>1 · 基本信息与类目<small>/v3/product/import</small></h4>
   <div class="ozEdRow"><label class="grow">商品名称 <em>name · 必填</em><input id="ozOEName" value="${esc(p.name)}" placeholder="如：TWS 蓝牙耳机 Pro 降噪版"><span class="ozFldErr"></span></label></div>
   <div class="ozEdRow"><label class="grow">品牌 <em>${grp?'已并入共用商品卡 · 品牌整组维护，不可单独修改':'品牌字典 · 非品牌选 Нет бренда'}</em><input id="ozOEBrand" list="ozBrandList" value="${esc(p.brand||'')}" placeholder="非品牌选 Нет бренда"${grp?' disabled':''}>${ozBrandList}</label><label class="ozEdWhFld">条形码 barcode <em>8–13 位数字 · 可留空</em><input id="ozOEBarcode" inputmode="numeric" value="${esc(p.barcode||'')}" placeholder="如：4601234567890"><span class="ozFldErr"></span></label></div>
   <div class="ozEdRow"><div class="ozEdCatFld"><label>类目 category <em>${grp?'已并入共用商品卡 · 类目整组维护，不可单独更换':`/v1/description-category/tree · 可逐级更换${catRec?' · 当前 type_id '+catRec.typeId:' · 未登记'}${catChanged?' · 已更换，保存后重新进入审核中':''}`}</em></label>${grp?`<div class="ozEdCatRO"><b>${esc(cat)}</b>${catRec?` <small>type_id ${catRec.typeId}</small>`:''}</div>`:ozCatPickerHtml({cat,open:state.ozOECatOpen,l1:state.ozOECatL1,key:state.ozOEOffer,acts:{open:'ozOECatOpen',l1:'ozOECatL1',pick:'ozOECatPick',close:'ozOECatClose'}})}</div></div>
  </div>
  <div class="ozEdSec"><h4>2 · 类目属性<small>${esc(cat)} · 必填项由类目字典决定（/v1/description-category/attribute）· 名称 / 品牌见上方</small></h4>
   ${attrs.length?`<div class="ozEdAttrs">${attrRows}</div>`:'<p class="hintTxt">该类目属性字典未登记（演示覆盖 9 个常用类目），仅可修改名称 / 品牌 / 价格 / 库存。</p>'}
   ${catChanged?'<p class="hintTxt">已更换类目：属性按新类目重新填写，原类目属性值不会保留。</p>':''}
   ${grp?`<p class="hintTxt">已并入共用商品卡：变体特征属性（${esc(vaAttrs.join(' / ')||'—')}）与公共属性需整组维护，单独修改公共属性会被拦截，请在「管理变体」中处理。</p>`:''}
  </div>
  <div class="ozEdSec"><h4>3 · SKU 规格<small>/v3/product/import items[].offer_id${skus.length?' · 共 '+skus.length+' 个 SKU':''}</small></h4>${skuHtml}</div>
  <div class="ozEdSec"><h4>4 · 媒体（主图）<small>第 1 张为主图 · 支持本地上传（自动压缩）· <span id="ozOEImgCnt">${ozOEImgs.length} / 10</span></small></h4>
   <div class="ozImgGrid" id="ozOEImgGrid">${ozOEImgsInner()}</div></div>
  <div class="ozEdSec"><h4>5 · 价格（₽）<small>/v1/product/import/prices</small></h4>
   <div class="ozFormGrid ozFormGrid--3"><label class="ozFld">售价 <em>必填</em><input id="ozOEPrice" type="number" value="${p.price}"><span class="ozFldErr"></span></label><label class="ozFld">划线价 <em>≥ 售价</em><input id="ozOEOld" type="number" value="${p.oldPrice}"><span class="ozFldErr"></span></label><label class="ozFld">促销限制 / 最低价 <em>≤ 售价</em><input id="ozOEMin" type="number" value="${p.minPrice}"><span class="ozFldErr"></span></label></div>
   <p class="hintTxt">划线价 ≥ 售价；售价不得低于最低价（促销限制）。同一商品每小时最多改价 10 次，改价写入价格调整记录。</p>
  </div>
  <div class="ozEdSec"><h4>6 · 库存（分仓）<small>/v2/products/stocks</small></h4>
   <div class="ozEdRow">${stkRows}<label class="ozEdWhFld">库存警戒线 <em>低于该值在列表 / 库存视图标为低库存</em><input id="ozOEWarn" type="number" min="0" step="1" value="${ozStockWarn(p)}"><span class="ozFldErr"></span></label></div>
   <p class="hintTxt">Ozon 库存按仓库维度维护：FBO / FBP 在本演示只读，卖家仓可改；实际限频以平台返回为准。</p>
  </div>
  <div class="ozEdSec"><h4>7 · 物流与包装<small>随 /v3/product/import 提交 · 体积重 = 长×宽×高 ÷ 6000，计费重取实重与体积重较大者</small></h4>
   <div class="ozEdRow"><label>重量（kg）<em>必填</em><input id="ozOEWeight" type="number" min="0" step="0.01" value="${wInit||''}" placeholder="如：0.35"><span class="ozFldErr"></span></label><label>长（cm）<em>必填</em><input id="ozOEL" type="number" min="0" step="1" value="${dimInit.l||''}"><span class="ozFldErr"></span></label><label>宽（cm）<em>必填</em><input id="ozOEW" type="number" min="0" step="1" value="${dimInit.w||''}"><span class="ozFldErr"></span></label><label>高（cm）<em>必填</em><input id="ozOEH" type="number" min="0" step="1" value="${dimInit.h||''}"><span class="ozFldErr"></span></label></div>
   <div class="ozDlgMeta"><span>体积重 <b id="ozOEVol">${volInit?volInit.toFixed(2)+' kg':'—'}</b></span><span>计费重 <b id="ozOEBill">${billInit?billInit.toFixed(2)+' kg':'—'}</b></span></div>
   <p class="hintTxt">超过所选物流方式（FBO / FBS / rFBS / FBP）的尺寸或重量上限，会在发布记录里返回失败原因。</p>
  </div>
  <div class="ozEdSec"><h4>8 · 商品详情<small>description · 支持简单 HTML（&lt;p&gt; &lt;ul&gt; &lt;li&gt; &lt;b&gt;），写清卖点、参数与包装清单</small></h4>
   <textarea id="ozDDescOE" class="ozDDesc" rows="6" placeholder="<p>商品卖点…</p><ul><li>参数…</li></ul>">${esc(p.desc||'')}</textarea>
   <p class="hintTxt">保存后随 /v3/product/import 的 description 提交。</p>
  </div>
 </section>`
 modal('编辑商品 · '+esc(p.name),`<div class="ozEd">${side}${main}</div><div class="actions"><small class="ozEdFootTip">${esc(p.offerId)} · ${esc(sh.name)} · 资料变更重进审核中 · 改价 /v1/product/import/prices · 库存 /v2/products/stocks</small>${btn('取消','draftCancel')}<button class="primary" data-act="ozOnlineEditDo" data-key="${esc(state.ozOEOffer)}">保存修改</button></div>`,true,'ozEdDlg')
}

// 编辑行保持挂载，跨页切换不丢输入和选择。
function ozVPage(d){
 const bar=document.getElementById(d.key),list=bar?.ozRows
 if(!list)return
 if(!list.length){ozVSelection();bar.innerHTML='<span>没有匹配项，请修改搜索条件</span>';return}
 const size=+(bar.querySelector('select')?.value||10),max=Math.ceil(list.length/size),page=Math.min(max,Math.max(1,+d.page||1))
 list.forEach((el,i)=>{el.hidden=i<(page-1)*size||i>=page*size})
 bar.ozPage=page
 if(list[0].dataset.vid)ozVSelection()
 const all=bar.ozRows[0].closest('#ozSkuBody')&&document.getElementById('ozVAll')
 if(all)ozMatrixReview()
 bar.innerHTML=`共 ${list.length} ${list[0].closest('.ozVAxes')?'行':list[0].dataset.vid?'个 SKU':'条'} · 第 ${page} / ${max} 页 <select aria-label="每页条数">${[10,20,50].map(n=>`<option ${n===size?'selected':''}>${n}</option>`).join('')}</select>${[-1,1].map(n=>`<button type="button" data-act="ozVPage" data-key="${d.key}" data-page="${page+n}" ${page+n<1||page+n>max?'disabled':''}>${n<0?'上一页':'下一页'}</button>`).join('')}`
}
// 保留跨页勾选，筛选和定位只改变可见行。
function ozMatrixReview(focus=false){
 const box=document.getElementById('ozSkuBody')
 if(!box)return true
 const list=[...box.querySelectorAll('tr[data-i]')],ids=new Set(),barcodes=new Set()
 let selected=0,active=0,total=0,first=null,lowest=Infinity
 const min=+ozOvEl('ozDMin')||0
 for(const row of list){
  const input=k=>row.querySelector('[data-f="'+k+'"]')
  const enabled=row.querySelector('[data-on]').checked
  const id=input('offerId').value.trim(),barcode=input('barcode').value.trim()
  const price=+input('price').value,stock=+input('stock').value
  const old=+input('oldPrice').value||+ozOvEl('ozDOld'),floor=+input('minPrice').value||min
  if(row.querySelector('[data-vpick]').checked)selected++
  row.classList.toggle('ozVOff',!enabled)
  row.querySelectorAll('[aria-invalid]').forEach(x=>{x.removeAttribute('aria-invalid');x.removeAttribute('title')})
  if(!enabled)continue
  active++
  lowest=Math.min(lowest,price)
  const fail=(field,message)=>{
   const el=input(field);el.setAttribute('aria-invalid','true');el.title=message
   if(!first)first={el,row,message}
  }
  if(!ozOfferValid(id)||ids.has(id))fail('offerId',ids.has(id)?'货号重复':'请填写有效货号')
  if(barcode&&barcodes.has(barcode))fail('barcode','条码重复')
  if(!(price>0)||price<floor||price<min)fail('price','售价须大于零且不低于最低价')
  if(old&&old<price)fail('oldPrice','划线价低于售价')
  if(!input('stock').disabled&&(!input('stock').value||!Number.isSafeInteger(stock)||stock<0))fail('stock','请填写非负整数库存')
  if(!input('stock').disabled)total+=stock
  ids.add(id);if(barcode)barcodes.add(barcode)
 }
 const info=document.getElementById('ozVCount')
 const stock=document.getElementById('ozDStock')
 if(stock&&list.length){stock.readOnly=true;stock.value=total;stock.title='按启用的 SKU 库存合计，卖家仓请在矩阵中修改'}
 const visible=list.filter(r=>!r.hidden),pickAll=document.getElementById('ozVAll')
 if(pickAll){
  const count=visible.filter(r=>r.querySelector('[data-vpick]').checked).length
  pickAll.checked=!!count&&count===visible.length
  pickAll.indeterminate=!!count&&!pickAll.checked
 }
 const basePrice=document.getElementById('ozDPrice')
 if(basePrice&&Number.isFinite(lowest))basePrice.value=lowest
 ozPlanRefresh(active)
 if(info)info.textContent='启用 '+active+' / '+list.length+' · 跨页已选 '+selected+' · '+(box.querySelector('[data-f="stock"]:disabled')?'平台仓不写库存':'库存 '+total)+(first?' · '+first.message:'')
 if(first&&focus){
  const bar=box.ozPager
  if(bar)ozVPage({key:bar.id,page:1+Math.floor(list.indexOf(first.row)/Number(bar.querySelector('select').value))})
  const details=first.el.closest('details');if(details)details.open=true
  first.el.focus();first.el.scrollIntoView({block:'center'});notify(first.message)
 }
 return !first
}
function ozVFilter(el){
 const box=dialog.querySelector(el.dataset.vfilter),bar=box?.ozPager
 if(!bar)return
 const q=el.value.trim().toLowerCase()
 const audit=dialog.querySelector('#ozVAudit')?.value,qty=dialog.querySelector('#ozVQty')?.value
 bar.ozRows=bar.ozAll.filter(x=>{
  const match=(!document.getElementById('ozFailedOnly')?.checked||x.dataset.skuResult==='失败')&&(x.textContent+' '+(x.dataset.vsearch||'')).toLowerCase().includes(q)
  const n=Number(x.dataset.qty)
  const visible=match&&(!audit||x.dataset.audit===audit)&&(!qty||(qty==='zero'?n===0:qty==='low'?n<10:n>=10))
  x.hidden=!visible
  if(!visible&&x.querySelector('[data-vsel]'))x.querySelector('[data-vsel]').checked=false
  return visible
 })
 ozVPage({key:bar.id})
}
function ozSplitSummary(){
 const mode=ozOvEl('ozSplitMode'),box=document.getElementById('ozSpSummary')
 if(!box)return
 const rows=[...dialog.querySelectorAll('[data-spick]')],n=mode==='all'?rows.length:rows.filter(x=>x.checked).length
 rows.forEach(x=>x.disabled=mode==='all')
 const name=document.getElementById('ozSplitName')
 name.disabled=mode!=='new'
 const remain=rows.length-n
 const msg=mode==='new'?'新组 '+n+' 件':n+' 件独立展示'
 box.textContent=remain===1?msg+' · 余下 1 件也将独立展示':msg+' · 原组保留 '+remain+' 件'
 dialog.querySelector('[data-act="ozCardSplitDo"]').disabled=!n||mode==='new'&&(n<2||!name.value.trim())
}
document.addEventListener('input',e=>{
 const el=e.target
 if(el.dataset.vfilter)ozVFilter(el)
 if(el.id==='ozMgModel'||el.hasAttribute('data-mgpick')||el.hasAttribute('data-mgatt')){
  const ack=document.getElementById('ozSameItem');if(ack){ack.checked=false;ozMergePreview()}
 }
 if(el.closest('#ozSkuBody')||el.id==='ozDMin'||el.id==='ozDOld')ozMatrixReview()
 if(el.id==='ozSplitMode'||el.id==='ozSplitName'||el.hasAttribute('data-spick'))ozSplitSummary()
 if(el.id==='ozDModel'){el.dataset.auto='0';ozPlanRefresh()}
 if(el.id==='ozDOffer')ozPlanRefresh()
 if(el.id==='ozDBrand'){
  const target=document.getElementById('ozVTarget'),dr=ozDraftById(ozEditSkusId)
  if(!target||!dr)return
  target.innerHTML=ozTargetChoices({...dr,cat:ozEditingCat(),brand:el.value.trim()},'')
  if(ozOvEl('ozVMode')==='join'){document.getElementById('ozDModel').value='';ozPlanRefresh()}
 }
})
function ozStockMode(){
 const stock=document.getElementById('ozDStock')
 if(!stock)return
 const wh=ozWarehouses.find(w=>String(w.id)===ozOvEl('ozDWh'))
 const locked=!ozStockWritable(wh?.kind)
 stock.readOnly=locked||!!document.querySelector('#ozSkuBody tr[data-i]')
 stock.title=locked?'平台仓库存不可在此写入':stock.readOnly?'启用组合合计':'卖家仓库存'
 if(locked)stock.value=0
 dialog.querySelectorAll('#ozSkuBody [data-f="stock"]').forEach(el=>{
  el.disabled=locked
  el.title=locked?'平台仓只读':''
 })
 ozMatrixReview()
}
let ozVPageSeq=0
new MutationObserver(()=>{
 document.querySelectorAll('dialog[open] :is(.ozDlgPicks,#ozSkuBody,#ozTfSkuBody,.ozSkuResult tbody,.ozVRows,.ozMgList,.ozSkuTbl tbody),.ozVarBox').forEach(box=>{
  const rows=[...box.children].filter(x=>x.matches('tr:not(.ozSkuEmpty),.ozMgRow:not(.ozMgMain),.ozVarRow,.ozDlgPicks>span'))
  if(!rows.length||box.ozFirst===rows[0]||box.matches('.ozDlgPicks')&&rows.length<=10&&!box.ozPager)return
  box.ozFirst=rows[0];box.ozPager?.remove()
  const bar=document.createElement('div');bar.className='ozVPager';bar.id='ozVP'+(++ozVPageSeq);bar.ozRows=bar.ozAll=rows;box.ozPager=bar
  if(box.querySelector('[data-spick]'))ozSplitSummary()
  ;(box.closest('table')||box).after(bar);ozVPage({key:bar.id})
 })
}).observe(document.body,{childList:true,subtree:true})
document.addEventListener('change',e=>{
 const el=e.target
 if(el.id==='ozVSelectPage')dialog.querySelectorAll('tr:not([hidden]) [data-vsel]').forEach(x=>x.checked=el.checked)
 if(el.matches('#ozVSelectPage,[data-vsel]'))ozVSelection()
 if(el.matches('#ozVAudit,#ozVQty'))ozVFilter(dialog.querySelector('.ozVSearch'))
 if(el.id==='ozVMetric')dialog.querySelectorAll('[data-metrics]').forEach(b=>b.textContent=JSON.parse(b.dataset.metrics)[el.selectedIndex])
 if(el.id==='ozVMediaIndex')dialog.querySelectorAll('[data-media-id]').forEach(row=>{
  const x=ozP(row.dataset.mediaId)
  row.querySelector('.ozVThumb').innerHTML=ozImgTile(ozVariantMedia(x,false)[Math.max(0,+el.value-1)],0,x.cat)
 })
 if(el.id==='ozVAll'){
  dialog.querySelectorAll('#ozSkuBody tr[data-i]:not([hidden]) [data-vpick]').forEach(x=>x.checked=el.checked)
  ozMatrixReview()
 }
 if(el.id==='ozVField'){
  const val=document.getElementById('ozVValue')
  val.disabled=['copy','enable','disable'].includes(el.value)
  val.placeholder=({prefix:'例 MT-26',pct:'例 -10',packing:'30×20×3',imageIndex:'0 继承主图'})[el.value]||'输入值'
  val.value=''
 }
 if(el.closest('.ozVPager'))ozVPage({key:el.parentNode.id})
 if(el.id==='ozVMode'){
  const model=document.getElementById('ozDModel')
  if(!model.readOnly&&!model.disabled)model.dataset.created=model.value
  model.disabled=el.value==='solo';model.readOnly=el.value==='join'
  model.value=model.disabled?'':model.readOnly?ozOvEl('ozVTarget'):model.dataset.created||''
  ozPlanRefresh()
 }
 if(el.id==='ozVTarget'){
  const mode=document.getElementById('ozVMode')
  mode.value='join';mode.dispatchEvent(new Event('change',{bubbles:true}))
 }
 if(el.id?.startsWith('ozTierName_')){
  ozEditSkus=ozSkuRead();ozEditTiers=ozTierRead()
  ozSkuGen();ozSkuRefresh()
 }
 if(el.id==='ozDWh')ozStockMode()
})

function ozVariantSignals(products){
 const groups=new Map()
 products.filter(p=>p.model&&p.audit!=='归档').forEach(p=>{
  const key=ozCardKey(p)
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(p)
 })
 const alerts=[]
 groups.forEach(g=>{
  const p=g[0],axes=ozCatVariantAttrs(p.cat).map(k=>new Set(g.map(x=>x.variantAttrs?.[k]).filter(Boolean)).size).filter(Boolean)
  const distinct=new Set(g.map(x=>ozComboKey(x.variantAttrs))).size
  const missing=Math.max(0,axes.reduce((n,a)=>n*a,1)-distinct)
  const low=g.filter(x=>x.audit==='已上架'&&sumStock(x)<10).length,prices=g.map(x=>x.price)
  const issues=[missing?'缺 '+missing+' 种组合':'',low?low+' 款低库存':'',Math.max(...prices)>Math.min(...prices)*1.3?'价差超过 30%':'',distinct<g.length?'规格重叠':''].filter(Boolean)
  if(issues.length)alerts.push(ozPBtn(esc(p.model)+' · '+issues.join(' / '),'ozVView',ozPk(p),'sec',' title="'+esc(ozShop(p.shop).name+' · '+p.model+' · '+issues.join(' / '))+'"'))
 })
 return alerts.length?`<div class="ozVBar"><b>变体巡检 · ${alerts.length} 组</b><small>所选店铺完整分组 · 低库存 &lt;10 件</small>${alerts.slice(0,3).join('')}${alerts.length>3?`<details><summary>其余 ${alerts.length-3} 组</summary><div class="ozVMore">${alerts.slice(3).join('')}</div></details>`:''}</div>`:''
}
