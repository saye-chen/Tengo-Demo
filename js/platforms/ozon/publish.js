// Ozon · 商品管理 / 发布记录：一份草稿 = 一家店一次 /v3/product/import 提交 = 一条发布任务（PB-xxxx）
// 口径：Ozon 没有「全球商品」层，不存在跨店子任务；任务状态 处理中 / 成功 / 失败 / 待核实（RESULT_UNKNOWN 查询超时，先重新查询再决定是否重新发布）
// 列表只展示「发生了什么 + 怎么处理」，error_code 等技术信息在详情里折叠查看。
const ozPubTimers=new Set()
const ozTaskById=id=>ozDb.publishTasks.find(t=>t.id===id)
const ozTaskOffers=t=>t.offerIds?.length?t.offerIds:[t.offerId]
const ozTaskCards=t=>t.status==='成功'?ozTaskOffers(t).map(id=>ozP(t.shop+'|'+id)).filter(Boolean):[]
const ozPbCard=t=>{const cards=ozTaskCards(t);return cards.find(p=>p.audit==='被拒')||cards.find(p=>p.audit==='审核中')||cards[0]}
function ozBindDraft(t,dr){
 Object.assign(t,{groupMode:dr.groupMode||'create',anchorOffer:dr.groupMode==='create'?dr.anchorOffer||'':'',shop:dr.shop,offerId:dr.offerId,offerIds:ozOfferRows(dr).map(x=>x.offerId),name:dr.name,cat:dr.cat})
}
const ozRetryAllowed=(t,dr)=>!t.results&&dr&&ozOfferRows(dr).length===1&&!ozOfferRows(dr).some(r=>ozP(dr.shop+'|'+r.offerId))&&ozInScope(dr.shop)&&dr.shop===t.shop&&(!dr.taskId||dr.taskId===t.id)&&!['发布中','已发布'].includes(dr.pubState)
// 有效状态：任务成功后以商品卡当前审核态为准（在线商品里的审核动作同源生效，发布记录不再存审核快照）
function ozPbState(t){
 if(t.status!=='成功')return {key:t.status,card:null,sku:0,reject:''}
 const card=ozPbCard(t)
 return {key:(card&&card.audit)||t.audit||'已上架',card,sku:(card?card.sku:t.sku)||0,reject:card?(card.reject||''):''}
}
function ozTaskDur(t){
 const minutes=value=>Date.parse(String(value||'').trim().replaceAll('/','-').replace(' ','T').slice(0,16)+'Z')/60000
 const m=minutes(t.updatedAt||t.createdAt)-minutes(t.createdAt)
 if(!Number.isFinite(m)||m<0)return '—'
 return m>=60?Math.floor(m/60)+' 小时 '+(m%60)+' 分钟':m+' 分钟'
}
// 结果列文案：先告诉用户发生了什么，再给下一步；技术原因收进详情
function ozTaskReason(t){
 if(t.status==='待核实')return {text:t.failReason||'平台超时未返回结果',tip:'先点「重新查询结果」确认商品卡有没有建好（RESULT_UNKNOWN）；确认失败后再重新发布，避免重复创建商品卡。'}
 if(t.status==='失败'){
  const r=t.failReason||'平台返回发布失败'
  const code=t.errorCode||''
  let tip='回到采集箱「修复并发布」修复后，点「重新发布」（只重发这一条任务）。'
  if(/^ATTR_/.test(code))tip='回到采集箱「修复并发布」改掉属性值（按类目字典选值），通过预检后再「重新发布」。'
  else if(/^IMAGE_/.test(code))tip='回到采集箱「修复并发布」换一张无水印、尺寸 ≥ 300×300 的主图后再「重新发布」。'
  else if(/^REQUIRED_/.test(code))tip='回到采集箱「修复并发布」补齐该类目的必填属性（如认证证书）后再「重新发布」。'
  else if(/^WEIGHT_/.test(code))tip='回到采集箱「修复并发布」核对重量（≤ 25 kg）、包装尺寸或更换发货仓后再「重新发布」。'
  return {text:r,tip}
 }
 return null
}
const ozSkuFail=t=>t.results?.filter(r=>r.status==='失败')||[]
const ozSkuLive=t=>t.results?.filter(r=>r.status==='处理中'||r.status==='待核实')||[]
const ozSkuSummary=t=>!t?.results?'结果待核实':['成功','失败','处理中','待核实'].map(k=>[k,t.results.filter(r=>r.status===k).length]).filter(([,n])=>n).map(([k,n])=>k+' '+n).join(' · ')
function ozImportBatches(t,rows){
 t.batches=[]
 for(let i=0;i<rows.length;i+=100){
  const part=rows.slice(i,i+100),batch=t.batches.length+1
  part.forEach(r=>r.batch=batch)
  t.batches.push({id:t.id+'-'+t.attempt+'-'+batch,offers:part.map(r=>r.offerId)})
 }
}
function ozSkuStart(t,d){
 t.results=ozOfferRows(d).map(x=>({offerId:x.offerId,spec:x.spec||x.tiers?.join(' / ')||'',barcode:x.barcode||'',price:x.price,stock:x.stock,status:'处理中',attempt:1}))
 ozImportBatches(t,t.results)
}
function ozSkuIssue(t,r,barcode){
 if(!r||r.status!=='失败')return '只有已确认失败的变体可以重发'
 const d=ozDraftById(t.draftId)
 if(!d||d.taskId!==t.id||d.shop!==t.shop||!ozInScope(t.shop))return '草稿或店铺范围已变化'
 if(!ozDraftWh(d))return '发货仓不可用'
 const row=ozOfferRows(d).find(x=>x.offerId===r.offerId)
 if(!row)return '草稿中找不到该变体'
 if(+row.price!==+r.price||+row.stock!==+r.stock||!Number.isFinite(+r.price)||+r.price<=0||+r.price<(+d.minPrice||0)||!Number.isSafeInteger(+r.stock)||+r.stock<0)return '变体报价或库存已变化或不合法，请核实'
 if(ozP(t.shop+'|'+r.offerId))return '已有同货号商品卡，请核实'
 if(r.code==='DEMO_BARCODE'&&!barcode)return '请填写新条码'
 if(barcode&&(t.results.some(x=>x!==r&&x.barcode===barcode)||ozDb.products.some(x=>x.shop===t.shop&&x.barcode===barcode&&x.offerId!==r.offerId)))return '条码与其他变体重复'
 return ''
}
// Restore existing object identities on storage failure; no simulated submission is committed without local persistence.
function ozRestorePublish(target,snapshot){Object.keys(target).forEach(k=>{if(!Object.hasOwn(snapshot,k))delete target[k]});Object.assign(target,snapshot)}
function ozSkuSettle(t,d,queried=false){
 const oldT=JSON.parse(JSON.stringify(t)),oldD=JSON.parse(JSON.stringify(d)),oldCards=ozDb.products.slice()
 const now=nowStr().slice(0,16)
 const live=ozSkuLive(t)
 if(!t.batches?.length)ozImportBatches(t,live)
 for(const batch of t.batches)for(const r of live.filter(x=>batch.offers.includes(x.offerId))){
  if(r.status==='待核实'&&!queried)continue
  const row=ozOfferRows(d).find(x=>x.offerId===r.offerId)
  if(row?.demoUnknown&&r.attempt===1&&!queried){r.status='待核实';r.reason='模拟结果未返回，需重新查询';r.code='DEMO_UNKNOWN';continue}
  const exists=ozP(t.shop+'|'+r.offerId)
  const dup=r.barcode&&t.results.slice(0,t.results.indexOf(r)).some(x=>x.barcode===r.barcode)
  if(exists){r.status='待核实';r.reason='已有同店同货号卡片，尚不能确认属于本次提交';r.code='LOCAL_UNKNOWN';continue}
  const error=!row||!ozDraftWh(d)?'变体或仓库不可用':dup?'条码与其他变体重复，请修改':row.demoBusy&&r.attempt===1?'模拟服务繁忙，可直接重试':''
  r.status=error?'失败':'成功';r.reason=error;r.code=error?(dup?'DEMO_BARCODE':error.startsWith('模拟')?'DEMO_BUSY':'LOCAL_CHECK'):''
  if(!error)ozCreateCard(d,row)
 }
 const failed=ozSkuFail(t).length,success=t.results.filter(x=>x.status==='成功')
 const unresolved=ozSkuLive(t).length
 t.status=unresolved?'待核实':failed?(success.length?'部分成功':'失败'):'成功'
 t.updatedAt=now;t.failReason=failed?failed+' 个变体导入失败':''
 Object.assign(d,{pubState:unresolved?'发布中':failed?(success.length?'部分成功':'发布失败'):'已发布',productOfferId:success[0]?.offerId||'',updatedAt:now.slice(5),failReason:t.failReason})
 ozDraftHistory(d,t.id+' · '+ozSkuSummary(t))
 const job=t.status==='成功'?ozVVerify(t,false,true):null
 if(!ozSave()){
  if(job?.publication){ozDb.mergeLog.shift();ozDb.seq.merge--}
  ozRestorePublish(t,oldT);ozRestorePublish(d,oldD);ozDb.products.splice(0,ozDb.products.length,...oldCards);notify('本地保存失败，导入结果未确认，请重新查询');return false}
 ozFollowPlan(job)
 return true
}
const ozBatchReady=t=>ozSkuFail(t).filter(r=>!ozSkuIssue(t,r,r.barcode)).map(r=>({r,barcode:r.barcode}))
// 资料类退回必须先纠正，只有确认失败、通过预检的原任务可直接重试。
function ozRetryCount(t,d=ozDraftById(t.draftId)){
 if(!d||ozBoxTask(d)!==t||!['部分成功','失败'].includes(t.status)||ozSkuLive(t).length||!ozInScope(t.shop))return 0
 if(t.results)return ozBatchReady(t).length
 if(/^(ATTR_|IMAGE_|REQUIRED_|WEIGHT_|PREFLIGHT_|RESULT_UNKNOWN)/.test(t.errorCode||''))return 0
 return ozRetryAllowed(t,d)&&!ozDraftErrors(d).length?1:0
}
function ozRetryButton(t){
 const d=ozDraftById(t.draftId)
 if(!d||ozBoxTask(d)!==t||roleOf()==='只读')return ''
 if(ozRetryCount(t,d))return btn('重新发布','ozTaskRetry',t.id,'primary')
 return ozDraftLocked(d)?'':btn('修复资料','ozDEdit',d.id,'primary')
}
function ozSkuRetry(t,selected){
 if(!t?.results||roleOf()==='只读'||!ozInScope(t.shop)||!['失败','部分成功'].includes(t.status)||ozSkuLive(t).length||!selected.length||new Set(selected.map(x=>x.r)).size!==selected.length)return 0
 const d=ozDraftById(t.draftId)
 for(const {r,barcode} of selected){
  if(!ozSkuFail(t).includes(r)||ozSkuIssue(t,r,barcode)||barcode&&selected.some(x=>x.r!==r&&x.barcode===barcode))return 0
 }
 const oldT=JSON.parse(JSON.stringify(t)),oldD=JSON.parse(JSON.stringify(d))
 const now=nowStr().slice(0,16)
 t.tries=[...(t.tries||[]),{at:t.createdAt,by:t.operator,n:t.attempt,rows:t.results.filter(x=>(t.lastOffers||t.offerIds).includes(x.offerId)).map(x=>({...x}))}]
 t.firstAt=t.firstAt||t.createdAt
 t.lastOffers=selected.map(x=>x.r.offerId)
 t.attempt++;ozImportBatches(t,selected.map(x=>x.r));t.status='处理中';t.operator=state.user;t.updatedAt=t.createdAt=now
 for(const {r,barcode} of selected){
  ozOfferRows(d).find(x=>x.offerId===r.offerId).barcode=barcode
  Object.assign(r,{barcode,status:'处理中',reason:'',code:'',attempt:r.attempt+1})
 }
 d.pubState='发布中';d.updatedAt=now.slice(5)
 ozDraftHistory(d,'仅重发 '+selected.map(x=>x.r.offerId).join('、'))
 if(!ozSave()){ozRestorePublish(t,oldT);ozRestorePublish(d,oldD);notify('本地保存失败，未提交重发');return 0}
 return selected.length
}
function ozSkuSubmit(id){
 const t=ozTaskById(id)
 if(!t?.results||!ozInScope(t.shop)||dialog.querySelector('[data-sku-task]')?.dataset.skuTask!==id)return
 const rows=[...dialog.querySelectorAll('[data-sku-index]')].filter(el=>el.checked).map(el=>({r:t.results[+el.dataset.skuIndex],barcode:el.closest('tr').querySelector('input[type=text]').value.trim()}))
 const problem=rows.map(x=>ozSkuIssue(t,x.r,x.barcode)).find(Boolean)
 if(rows.length&&!problem&&!confirm('仅重发 '+rows.length+' 个失败货号（含跨页勾选）：'+rows.slice(0,8).map(x=>x.r.offerId).join('、')+(rows.length>8?' 等':'')+'。继续？'))return
 if(!rows.length||problem||!ozSkuRetry(t,rows)){
  dialog.querySelector('.ozSkuFeedback').textContent=problem||(!rows.length?'请先勾选需要重发的失败项':'请检查条码是否重复，或刷新任务状态')
  return
 }
 ozSave();render();ozSkuModal(t);ozPubKick([id])
}
function ozSkuModal(t,failedOnly=false){
 if(!ozInScope(t.shop))return notify('任务不在当前店铺范围')
 const busy=ozSkuLive(t).length>0||['处理中','待核实'].includes(t.status),write=roleOf()!=='只读',retry=write&&!busy&&ozSkuFail(t).length
 const source=ozDraftById(t.draftId)
 const online=source&&ozBoxTask(source)===t&&ozBoxOffers(source).length?btn('查看在线商品','ozBoxOnline',source.id):''
 const rows=t.results.map((r,i)=>{
  const card=r.status==='成功'&&ozP(t.shop+'|'+r.offerId),edit=retry&&r.status==='失败'
  const pick=edit? `<input type="checkbox" data-sku-index="${i}" aria-label="重发 ${esc(r.offerId)}" ${ozSkuIssue(t,r,r.barcode)?'':'checked'}>`:''
  const field=edit?`<input type="text" maxlength="64" aria-label="${esc(r.offerId)} 条码" value="${esc(r.barcode||'')}" oninput="this.closest('tr').querySelector('input[type=checkbox]').checked=true">`:esc(r.barcode||'—')
  return `<tr data-sku-result="${esc(r.status)}"><td>${pick}第 ${r.batch||1} 批</td><td><b>${esc(r.spec||'单规格')}</b><br><code>${esc(r.offerId)}</code></td><td>${ozMoney(r.price)}<br><small>库存 ${ozNum(r.stock)}</small></td><td>${field}</td><td>${ozBadge(r.status)}<br><small>提交 ${r.attempt} 次</small></td><td>${card?'<span data-plan-audit="'+esc(r.offerId)+'">'+esc(card.audit)+(card.sku?' · '+esc(card.sku):'')+'</span><br>'+btn('查看商品','ozDetail',ozPk(card)).replace('data-act=', 'data-kind="product" data-act='):esc(r.reason||(r.status==='成功'?'商品卡待核实':'等待查询'))}<small>${esc(r.code||'')}</small></td></tr>`
 }).join('')
 const history=(t.tries||[]).map(x=>`<p>第 ${x.n} 次 · ${esc(x.at)} · ${esc(ozMember(x.by).name)}<br>${(x.rows||[]).map(r=>esc(r.offerId+' '+r.status+' '+(r.reason||''))).join(' ｜ ')}</p>`).join('')
 modal('SKU 发布结果 · '+esc(t.id),`<section class="ozSkuResult" data-sku-task="${esc(t.id)}">
 <header><div><b>${esc(t.name)}</b><br>${esc(ozShop(t.shop).name)} · ${esc(t.draftId)} · 第 ${t.attempt} 次提交</div><strong>${esc(ozSkuSummary(t))}</strong></header>
 <p>${retry?'只勾选确认失败的变体。修改条码会自动勾选该行，演示可将末位改为 9。':'成功表示导入完成，商品审核状态单独显示。'} 成功项已锁定 · 本次 ${t.batches?.length||Math.ceil(t.results.length/100)} 批（模拟）。<span class="ozPlanProgress">${ozGroupCheckButton(t)}</span></p>
 ${ozSkuFail(t).length?`<label class="ozBoxOnly"><input type="checkbox" id="ozFailedOnly" ${failedOnly?'checked':''}> 只看失败货号（${ozSkuFail(t).length}）</label>`:''}
 <input class="ozVSearch" data-vfilter=".ozSkuResult tbody" placeholder="搜索货号、规格或导入状态，跨页勾选会保留">
 <div class="wrap"><table><thead><tr><th>批次</th><th>规格 / 卖家货号</th><th>报价 / 库存</th><th>条码</th><th>导入结果</th><th>审核 / 处理建议</th></tr></thead><tbody>${rows}</tbody></table></div>
 <details><summary>提交记录与本次货号 · ${esc(t.updatedAt)}</summary>${history}<p>本次提交 · ${esc((t.lastOffers||t.offerIds).join('、'))}</p><small>本地模拟 /v3/product/import → /v1/product/import/info，DEMO 错误码仅用于演示。</small></details>
 ${retry?'<div class="ozVSummary">仅重发已勾选的失败货号，包含筛选隐藏项。提交前请核对清单。</div>':''}
 <div class="ozSkuFeedback"  role="alert"></div>
 <div class="actions">${btn('关闭','draftCancel')}${online}${busy&&write?btn('查询结果','ozTaskQuery',t.id,'primary'):retry?btn('仅重发勾选的失败项','ozSkuRetry',t.id,'primary'):''}</div></section>`,true,'ozSkuDialog')
 const filter=document.getElementById('ozFailedOnly')
 if(filter){
  const apply=()=>ozVFilter(dialog.querySelector('.ozSkuResult .ozVSearch'))
  filter.onchange=apply
  if(failedOnly)queueMicrotask(()=>{if(filter.isConnected)apply()})
 }
}
function ozCreateCard(dr,row){
 const price=+row.price,kind=ozDraftWh(dr).kind,draftCost=+row.cost||+((dr.source||{}).cost)||0
 // 仅记录目标分组，审核与分组核验通过后才写入确认型号。
 const model=''
 const va=(row.variantAttrs&&Object.keys(row.variantAttrs).length)?{...row.variantAttrs}:Object.fromEntries((dr.tier||[]).map((t,i)=>[t.name,(row.tiers||[])[i]||'']))
 // 草稿 / 货源带入的采购成本随建卡带入，在线商品「成本价 · 毛利」与财务对账可直接使用；无成本时由 ozProductFull 回退演示值
 ozDb.products.unshift(ozProductFull({offerId:row.offerId,sku:0,shop:dr.shop,name:dr.name,cat:dr.cat,brand:dr.brand,model,main:false,intendedModel:dr.groupMode==="solo"||!dr.skus?.length||dr.groupMode!=="join"&&!dr.anchorOffer&&ozOfferRows(dr).length===1?"":dr.model||"",barcode:row.barcode||"",mediaDraftId:dr.id,imageIndex:row.imageIndex||0,video:row.video||"",variantAttrs:va,attrs:{...dr.attrs,...va},desc:dr.desc||'',skus:row===dr?[]:[{...row}],weight:row.weight||dr.weight,dim:row.packing?Object.fromEntries(row.packing.split(/[x×*]/i).map((v,i)=>[['l','w','h'][i],+v])):{...dr.dim},price,oldPrice:Math.max(price,row.oldPrice||dr.oldPrice||0),minPrice:row.minPrice||dr.minPrice||0,stocks:{[kind]:ozStockWritable(kind)?+row.stock:0},idx:0,audit:'审核中',images:dr.images.length,rating:0,reviews:0,share:0,cost:draftCost,costSrc:draftCost>0?'draft':undefined}))
}
function ozPubSettle(t,queried=false){
 const now=nowStr().slice(5,16)
 if(t.status!=='处理中'&&t.status!=='待核实')return
 const dr=t.draftId?ozDraftById(t.draftId):null
 if(!dr||dr.shop!==t.shop||dr.taskId!==t.id){t.status='待核实';t.failReason='缺少同店原草稿或提交关联，无法确认结果';return}
 const oldT=JSON.parse(JSON.stringify(t)),oldD=JSON.parse(JSON.stringify(dr)),oldCards=ozDb.products.slice()
 t.updatedAt=nowStr().slice(0,16)
 if(t.results){
  if(!dr||dr.taskId!==t.id||dr.shop!==t.shop){t.status='待核实';t.failReason='草稿与原提交关系缺失，无法确认导入结果';return}
  return ozSkuSettle(t,dr,queried)
 }
 if(ozOfferRows(dr).some(r=>ozP(dr.shop+'|'+r.offerId))){t.status='待核实';t.failReason='旧任务已有同货号商品卡，缺逐条回执需人工核对';return}
 if(ozOfferRows(dr).length>1){t.status='待核实';t.failReason='旧多规格任务缺逐条提交回执，请人工核对，不自动续发';return}
 const errs=dr?ozDraftErrors(dr):[]
 if(dr&&errs.length){
  t.status='失败';t.audit='';t.failReason=errs[0].label+(errs[0].hint?'（'+errs[0].hint+'）':'');t.errorCode='PREFLIGHT_FAILED'
  dr.pubState='发布失败';dr.failReason=t.failReason;dr.taskId=t.id;dr.updatedAt=now;ozDraftHistory(dr,'发布任务 '+t.id+' 结果：失败 · '+t.failReason)
  if(!ozSave()){ozRestorePublish(t,oldT);ozRestorePublish(dr,oldD);return false}
  return true
 }
 t.status='成功';t.failReason='';t.errorCode='';t.audit='审核中';t.sku=0
 if(dr){
  ozBindDraft(t,dr)
  for(const row of ozOfferRows(dr)){
   ozCreateCard(dr,row)
  }
  dr.pubState='已发布';dr.productOfferId=t.offerIds[0];dr.failReason='';dr.taskId=t.id;dr.updatedAt=now;ozDraftHistory(dr,'发布任务 '+t.id+' 结果：成功，商品卡进入审核中')
 }
 if(!ozSave()){ozRestorePublish(t,oldT);ozRestorePublish(dr,oldD);ozDb.products.splice(0,ozDb.products.length,...oldCards);return false}
 return true
}
// 提交后 1.5 秒模拟平台处理完成（处理中 → 成功 / 失败），期间列表显示「处理中」
function ozPubKick(ids,delay=1500){
 ids.forEach(id=>{
  const t=ozTaskById(id)
  if(!t||t.status!=='处理中'||ozPubTimers.has(id))return
  ozPubTimers.add(id)
  setTimeout(()=>{
   ozPubTimers.delete(id)
   const tt=ozTaskById(id);if(!tt||tt.status!=='处理中')return
   if(tt.resumeImport&&(roleOf()==='只读'||!ozInScope(tt.shop)))return
   const saved=ozPubSettle(tt);if(saved===false){notify('本地保存失败，导入结果未确认，请重新查询');return}
   if(!ozSave()){notify('本地保存失败，请重新查询');return}
   if(tt.results&&dialog.open&&dialog.querySelector('[data-sku-task]')?.dataset.skuTask===id)ozSkuModal(tt)
   if(['ozon/商品管理/在线商品','ozon/商品管理/发布记录','ozon/商品管理/采集箱'].includes(state.ozRoute))render()
   notify('发布任务 '+id+' 结果：'+tt.status+(tt.status==='失败'?' · '+tt.failReason:''))
  },delay)
 })
}
// 采集箱发布入口：一份草稿建一条任务（PB-xxxx），草稿置「发布中」
function ozPubSubmit(drs){
 if(roleOf()==='只读')return []
 const now=nowStr().slice(0,16),ids=[],originals=[],oldSeq=ozDb.seq.task
 drs.forEach(dr=>{
  if(ozDraftLocked(dr)||!ozInScope(dr.shop)||!['待发布','发布失败'].includes(ozDraftState(dr))||ozDraftErrors(dr).length)return
  originals.push([dr,JSON.parse(JSON.stringify(dr))])
  const id='PB-'+(++ozDb.seq.task)
  ozDb.publishTasks.unshift({id,shop:dr.shop,draftId:dr.id,offerId:dr.offerId,name:dr.name||'',cat:dr.cat||'',status:'处理中',audit:'',sku:0,attempt:1,operator:state.user,createdAt:now,updatedAt:now,failReason:'',errorCode:''})
  ozBindDraft(ozTaskById(id),dr)
  if(dr.skus?.length){ozTaskById(id).resumeImport=true;ozSkuStart(ozTaskById(id),dr)}
  dr.taskId=id;dr.pubState='发布中';dr.failReason='';dr.updatedAt=now.slice(5,16);ozDraftHistory(dr,'提交 /v3/product/import，生成发布任务 '+id)
  ids.push(id)
 })
 if(ids.length&&!ozSave()){ozDb.publishTasks=ozDb.publishTasks.filter(t=>!ids.includes(t.id));ozDb.seq.task=oldSeq;originals.forEach(([dr,snap])=>ozRestorePublish(dr,snap));notify('本地保存失败，未提交发布');return []}
 ozPubKick(ids)
 return ids
}

// —— 发布记录页 ——
function ozPubChart(base){
 if(typeof adChart!=='function')return ''
 const mode=state.ozTkChart==='user'?'user':'day'
 const dateOf=t=>String(t.createdAt||'').slice(5,10)
 const days=ozLastDays(7)
 const labels=days.map(d=>d.replace('-','/'))
 const cnt=(pred,d)=>base.filter(t=>dateOf(t)===d&&pred(t)).length
 let series
 if(mode==='user'){
  const colors=['#5b4bdb','#16a36a','#e09a2b','#3182d6']
  const ops=[...new Set(base.map(t=>t.operator||'u1'))]
  series=ops.map((op,i)=>({name:ozMember(op).name||op,color:colors[i%colors.length],type:'line',area:i===0,values:days.map(d=>cnt(t=>(t.operator||'u1')===op,d))}))
 }else series=[{name:'发布任务数',color:'#5b4bdb',type:'line',area:true,values:days.map(d=>cnt(()=>true,d))}]
 const chart=adChart({w:680,height:104,aria:'发布量趋势 · 近 7 天',gid:'oztk',yFmt:v=>String(Math.round(v)),labels,series})
 return `<div class="tkChartBox"><div class="tkChartHead"><span>${mode==='user'?'各提交人每日发布量 · 近 7 天':'发布量 · 近 7 天'}</span><div class="tkChartSeg"><button type="button" class="${mode==='day'?'on':''}" data-act="ozTkChart" data-key="day">按天</button><button type="button" class="${mode==='user'?'on':''}" data-act="ozTkChart" data-key="user">按人</button></div></div>${chart}</div>`
}
const ozTaskPolicy={
 id:t=>t.id,inScope:t=>ozInScope(t.shop),
 query:t=>['处理中','待核实','审核中'].includes(ozPbState(t).key),
 retry:t=>ozRetryCount(t)>0
}
function ozPublishPage(){
 const all=ozDb.publishTasks.filter(t=>ozInScope(t.shop))
 const shopList=[...new Set(all.map(t=>t.shop))]
 const ops=[...new Set(all.map(t=>t.operator||'u1'))]
 const q=(state.ozQ||'').toLowerCase(),fSh=state.ozPShop||'',fOp=state.ozPUser||'',fRg=state.ozPRange||''
 const tab=state.ozPt||''
 const base=all
  .filter(t=>!fSh||t.shop===+fSh).filter(t=>!fOp||(t.operator||'u1')===fOp)
  .filter(t=>{if(!fRg)return true;const d=String(t.createdAt||'').slice(0,10);return fRg==='1'?d==='2026-12-16':fRg==='3'?d>='2026-12-14':d>='2026-12-10'})
 const PB_KEYS=['部分成功','处理中','待核实','失败','审核中','已上架','被拒']
 const cnt={全部:base.length};PB_KEYS.forEach(k=>cnt[k]=0)
 base.forEach(t=>{const k=ozPbState(t).key;if(cnt[k]!=null)cnt[k]++})
 let list=base.filter(t=>!tab||ozPbState(t).key===tab)
 if(q&&base.some(t=>t.id.toLowerCase()===q))list=list.filter(t=>t.id.toLowerCase()===q)
 else if(q)list=list.filter(t=>[t.id,...ozTaskOffers(t),t.offerId,t.name,t.cat,t.draftId||'',t.failReason||'',(ozPbCard(t)||{}).reject||'',ozShop(t.shop).name,ozMember(t.operator||'u1').name||''].join(' ').toLowerCase().includes(q))
 list.sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||'')))
 const pg=ozPage(list,10)
 const selection=pkTaskSelection(list,pg.rows,state.ozTPpick||[],ozTaskPolicy)
 state.ozTPageIds=selection.pageIds
 const picked=state.ozTPpick=[...selection.picked]
 const canPick=roleOf()!=='只读'
 const selN=picked.length,failedSel=selection.retry.length,pendSel=selection.query.length
 const rows=pg.rows.map(t=>{
  const ur=ozTaskReason(t),sh=ozShop(t.shop),st=ozPbState(t)
  let res
  if(t.results&&t.status!=='成功')res=ozBadge(t.status)+'<div class="okId">'+esc(ozSkuSummary(t))+'</div>'
  else if(ur)res=`<div>${ozBadge(t.status)}</div><div class="reasonTxt">${esc(ur.text)}</div><button type="button" class="failLink" data-act="ozTaskDetail" data-key="${esc(t.id)}">怎么处理 →</button>`
  else if(t.status==='处理中')res=`<div>${ozBadge('处理中')}</div><div class="okId muted">等待平台处理…</div>`
  else if(st.key==='审核中')res=`<div>${ozBadge('审核中')}</div><div class="okId muted">商品卡已创建，等待平台审核</div>`
  else if(st.key==='被拒')res=`<div>${ozBadge('被拒')}</div><div class="reasonTxt">${esc(st.reject||'平台审核未通过')}</div><button type="button" class="failLink" data-act="ozTaskDetail" data-key="${esc(t.id)}">怎么处理 →</button>`
  else if(st.key==='已上架')res=`<div>${ozBadge('已上架')}</div><div class="okId">${st.sku?'SKU <b>'+esc(st.sku)+'</b>':'商品卡已上架'}</div>`
  else res=`<div>${ozBadge(st.key)}</div><div class="okId muted">${st.key==='归档'?'商品卡已归档，未在售':'商品卡未提交审核'}</div>`
  const grouping=t.results&&t.status==='成功'&&ozTaskCards(t).some(p=>p.intendedModel||p.model)
  let main=''
  if(grouping){
   const plan=ozVJobs().find(x=>x.publication===t.id)
   if(plan&&!plan.undone)res+='<div class="okId">商品卡 · '+esc(plan.status)+'</div>'
   main=btn('变体进度','ozTaskDetail',t.id,'primary')
  }
  else if(t.results&&t.status!=='成功')main=btn('SKU 结果','ozTaskDetail',t.id,'primary')
  else if(!canPick)main=''
  else if(t.status==='待核实'||t.status==='处理中')main=btn('查询结果','ozTaskQuery',t.id,'primary')
  else if(t.status==='失败')main=ozRetryButton(t)
  else if(st.key==='审核中'&&st.card)main=btn('查询审核','ozAuditPoll',ozPk(st.card),'primary')
  else if(st.key==='被拒'&&st.card)main=btn('重新提交','ozReaudit',ozPk(st.card),'primary')
  const source=ozDraftById(t.draftId)
  const linked=source&&ozBoxTask(source)===t
  const acts=`<div class="ozTkActs">${main}${linked&&ozBoxOffers(source).length?btn('查看在线商品','ozBoxOnline',source.id):st.card?`<button class="text" data-act="ozDetail" data-kind="product" data-key="${esc(ozPk(st.card))}">查看商品</button>`:''}${t.results&&main?'':btn(t.results?'SKU 结果':'详情','ozTaskDetail',t.id)}</div>`
  return [
   ...(canPick?[`<input type="checkbox" data-oztpick="${esc(t.id)}" ${picked.includes(t.id)?'checked':''} aria-label="选择任务${esc(t.id)}">`]:[]),
   `<span title="提交 ${esc(t.createdAt||'—')} · 更新 ${esc(t.updatedAt||'—')}">${esc(String(t.createdAt||'').slice(5,16))}</span><br><small>耗时 ${esc(ozTaskDur(t))}</small>`,
   `<b>${esc(t.id)}</b><br><small>第 ${t.attempt||1} 次${t.draftId?' · '+esc(t.draftId):' · 草稿已清理'}</small>`,
   `<b>${esc(t.name||'—')}</b><br><small>${esc(t.offerId||'—')}${t.offerIds?.length>1?' · '+t.offerIds.length+' 个变体':''}${t.cat?' · '+esc(t.cat):''}</small>`,
   `<div class="ozTkShop">${ozShopCell(t.shop)}<small>${esc(sh.clientId)} · ${esc(sh.scheme)}</small></div>`,
   `<small style="white-space:nowrap">${esc(ozMember(t.operator||'u1').name||'—')}</small>`,
   res,
   acts
  ]
 })
 const allChecked=pg.rows.length&&pg.rows.every(t=>picked.includes(t.id))
 const tkTile=(k,l,n,c,cls='')=>`<button type="button" class="tkTile ${c} ${cls} ${tab===k?'on':''}" data-act="ozPTab" data-key="${k}"><small>${l}</small><b>${n}</b></button>`
 const tkHead=`<div class="tkHead">
  <div class="tkHeadL"><h1>发布记录</h1><span class="tkSub">按卖家货号核对导入结果。待核实先查询，审核被拒请修改商品资料。</span></div>
  <details class="tkInfo"><summary>口径说明</summary><div class="tkInfoBody">提交 /v3/product/import 返回 task_id 为「处理中」；轮询 /v1/product/import/info 返回逐条结果：全部成功 → 任务成功，商品卡进入「审核中」；部分失败 → 部分成功（查看 SKU 结果并仅重发失败项）；查询超时 → 待核实（RESULT_UNKNOWN），必须先「重新查询结果」确认商品有没有建好，再决定是否重新发布，避免重复创建商品卡。成功后的状态取自商品卡当前审核态（/v3/product/info/list）：审核中 → 已上架（分配 SKU）/ 被拒，与「在线商品」同一份数据，在任一页操作都会同步。新提交约 1.5 秒后模拟返回，历史任务：「处理中 / 待核实 / 审核中」需点「查询结果」推进。Ozon 没有全球商品层，所以没有跨店子任务。</div></details>
 </div>
 <div class="tkBand">${tkTile('','全部任务',cnt.全部,'all','tkTileMain')}<div class="tkGrid">${tkTile('处理中','处理中',cnt.处理中,'warn')}${tkTile('待核实','待核实',cnt.待核实,'pend')}${tkTile('失败','失败',cnt.失败,'bad')}${tkTile('审核中','审核中',cnt.审核中,'info')}${tkTile('已上架','已上架',cnt.已上架,'ok')}${tkTile('被拒','被拒',cnt.被拒,'bad')}</div><div class="tkBandCh">${ozPubChart(all)}</div></div>
 <div class="tkFilters">
  <div class="tkSearch">${icon('Search',15)}<input class="q" data-ozq value="${esc(state.ozQ||'')}" placeholder="搜索任务ID / 商品 / offer_id / 草稿ID" aria-label="搜索发布任务"></div>
  <select data-ozpshop aria-label="店铺筛选"><option value="">全部店铺</option>${shopList.map(i=>`<option value="${i}" ${String(fSh)===String(i)?'selected':''}>${esc(ozShop(i).name)}</option>`).join('')}</select>
  <select data-ozpuser aria-label="提交人筛选"><option value="">全部提交人</option>${ops.map(u=>`<option value="${u}" ${fOp===u?'selected':''}>${esc(ozMember(u).name||u)}</option>`).join('')}</select>
  <select data-ozprange aria-label="时间范围"><option value="">全部时间</option><option value="1" ${fRg==='1'?'selected':''}>今天（12-16）</option><option value="3" ${fRg==='3'?'selected':''}>近 3 天</option><option value="7" ${fRg==='7'?'selected':''}>近 7 天</option></select>
  ${(state.ozQ||fSh||fOp||fRg||tab)?'<button type="button" class="tkClear" data-act="ozPubClear">清空筛选</button>':''}
 </div>`
 const bulk=canPick&&selN?`<div class="bulkDock"><small>已选 <b>${selN}</b> 项${pg.pages>1?'（跨页保留）':''}</small><span class="bulkSep"></span><button type="button" class="bulkBtn primary" data-act="ozTaskBatchRetry">批量重新发布${failedSel?' ('+failedSel+')':''}</button><button type="button" class="bulkBtn" data-act="ozTaskBatchQuery">批量重新查询结果${pendSel?' ('+pendSel+')':''}</button><button type="button" class="bulkBtn" data-act="ozTaskBatchExport">批量导出</button><button type="button" class="bulkBtn ghost" data-act="ozTaskClearPick">取消选择</button><small class="bulkHint">只重试失败；重查覆盖待核实 / 处理中 / 审核中；已上架任务不重复提交</small></div>`:''
 const cols=[...(canPick?(pg.rows.length?[`<input type="checkbox" data-act="ozTPickAll" ${allChecked?'checked':''} aria-label="全选当前页">`]:[]):[]),'提交时间 / 耗时','任务ID / 次数','商品 / offer_id','目标店铺 / Client-Id','提交人','结果 / 下一步','操作']
 const body=pg.rows.length?`<div class="tkTable">${panel(cols,rows)}</div>`:empty('暂无发布任务记录 · '+link('商品管理/采集箱','前往采集箱发布'))
 return `<div class="tkWrap ozPubWrap">${tkHead}${ozTaskStrip()}${cnt.部分成功?`<div class="ozPartial">${tkTile('部分成功','部分成功',cnt.部分成功,'warn')}<span>已导入的 SKU 继续审核，剩余 <b>${base.filter(t=>t.status==='部分成功').reduce((n,t)=>n+ozSkuFail(t).length,0)}</b> 个失败项可在「SKU 结果」处理</span>${btn(tab==='部分成功'?'返回全部':'只看部分成功','ozPTab','部分成功')}</div>`:''}${body}${bulk}${ozPager(pg)}</div>`
}

// —— 任务详情 / 重新查询 / 重新发布 ——
function ozTaskDetailModal(id){
 const t=ozTaskById(id);if(!t||!ozInScope(t.shop))return
 if(t.results)return ozSkuModal(t)
 const sh=ozShop(t.shop),dr=t.draftId?ozDraftById(t.draftId):null,ur=ozTaskReason(t),st=ozPbState(t),card=st.card
 const auditTxt=t.status==='成功'?` · 当前 ${st.key}${st.key==='被拒'&&st.reject?'（'+st.reject+'）':''}${st.sku?' · SKU '+st.sku:''}`:''
 const stg=[['提交任务','POST /v3/product/import · 请求体 items[]（offer_id / name / 属性 / 图片 / 价格 / 重量尺寸，库存另行同步）→ 返回 task_id',true,''],
  ['轮询任务','POST /v1/product/import/info · task_id → 逐条 items[].status（imported / failed / pending）'+(t.status!=='成功'?' · 当前 '+t.status:''),t.status!=='处理中',t.status==='失败'||t.status==='待核实'?'bad':''],
  ['商品卡审核','POST /v3/product/info/list · offer_id → product_id / sku / state（审核中 / 已上架 / 被拒）'+auditTxt,['已上架','归档'].includes(st.key),st.key==='被拒'?'bad':'']]
 const cards=ozTaskCards(t)
 const steps=(cards.length>1?'<div class="ozVariants">'+cards.map(p=>'<button data-act="ozDetail" data-kind="product" data-key="'+esc(ozPk(p))+'">'+esc(p.offerId)+' · '+esc(p.audit)+'</button>').join('')+'</div>':'')+stg.map(([title,desc,done,cls],i)=>`<div class="pubStep ${done?'done':(cls||'')}"><span class="psNo">${done?'✓':i+1}</span><div class="psBody"><b>${title}</b><p>${esc(desc)}</p></div></div>`).join('')
 const pre=t.errorCode==='PREFLIGHT_FAILED'
 const fails=ur?`<div class="failBox"><b>${t.status==='待核实'?'平台处理超时，结果待核实':(pre?'本地预检未通过（未真正提交到平台）':'发布失败 · '+esc(t.failReason))}</b><p>${esc(ur.tip)}</p></div>`:''
 const okBox=t.status!=='成功'?'':st.key==='被拒'
  ?`<div class="failBox"><b>审核被拒${st.reject?' · '+esc(st.reject):''}</b><p>资料没问题点「重新提交审核」重新进入审核；资料要改先到「在线商品」编辑商品卡或「编辑草稿」改完再提交。</p></div>`
  :st.key==='已上架'?`<div class="failBox" style="background:#f2fbf6;border-color:#cdeedb"><b style="color:#137a4b">商品卡已上架</b><p>${st.sku?'Ozon 已分配 SKU '+esc(st.sku)+'，商品可在「在线商品」查看并销售。':'商品可在「在线商品」查看并销售。'}</p></div>`
  :st.key==='审核中'?`<div class="failBox" style="background:#f4f7ff;border-color:#d6e2fb"><b style="color:#0b57d0">发布成功 · 商品卡审核中</b><p>商品卡已创建，等待平台审核；点「查询审核结果」刷新（/v3/product/info/list），通过后分配 SKU 并上架。</p></div>`
  :`<div class="failBox" style="background:#f1f3f8;border-color:#e3e7f0"><b>商品卡${esc(st.key)}</b><p>${st.key==='归档'?'商品卡已归档，可在「在线商品」恢复上架。':'商品卡为草稿状态，可在「在线商品」提交审核。'}</p></div>`
 const tryList=(t.tries||[]).map(x=>`<li>第 ${x.n} 次 · ${esc(x.at||'—')} · ${esc(x.by?ozMember(x.by).name||x.by:'—')} · ${esc(x.result||'—')}${x.reason?' · '+esc(x.reason):''}</li>`).join('')
  +`<li>第 ${t.attempt||1} 次（当前）· ${esc(t.createdAt||'—')} · ${esc(ozMember(t.operator||'u1').name||'—')} · ${esc(t.status)}${t.failReason?' · '+esc(t.failReason):''}</li>`
 const trySec=(t.attempt||1)>1?`<h4 class="formSec">历次提交记录 <small class="muted">首次提交 ${esc(t.firstAt||'未记录')}</small></h4><ul class="ozPlainList">${tryList}</ul>`:''
 const snap=dr?ozKvTable([['商品名称',esc(dr.name||'—')],['offer_id / 类目',`${esc(dr.offerId||'—')} / ${esc(dr.cat||'—')}`],['售价 / 划线 / 最低',`${ozMoney(dr.price)} / ${ozMoney(dr.oldPrice)} / ${ozMoney(dr.minPrice)}`],['库存 / 发货仓',`${ozNum(dr.stock)} · ${esc((ozWarehouses.find(w=>w.id===dr.warehouseId)||{}).name||'—')}`],['重量 / 包装尺寸',`${dr.weight||0} kg · ${(dr.dim||{}).l||0}×${(dr.dim||{}).w||0}×${(dr.dim||{}).h||0} cm`],['主图 / SKU 行',`${(dr.images||[]).length} 张 / ${(dr.skus||[]).length} 个`]])
  :'<p class="hintTxt">原草稿已清理（只保留任务留痕），可通过「在线商品」按 offer_id 核对商品卡状态。</p>'
 const acts=roleOf()==='只读'?btn('关闭','draftCancel'):`${t.status==='待核实'||t.status==='处理中'?`<button class="primary" data-act="ozTaskQuery" data-key="${esc(t.id)}">重新查询结果</button>`:''}${t.status==='失败'?ozRetryButton(t):''}${t.status==='成功'&&st.key==='审核中'&&card?`<button class="primary" data-act="ozAuditPoll" data-key="${esc(ozPk(card))}">查询审核结果</button>`:''}${t.status==='成功'&&st.key==='被拒'&&card?`<button class="primary" data-act="ozReaudit" data-key="${esc(ozPk(card))}">重新提交审核</button>`:''}${card?`<button data-act="ozDetail" data-kind="product" data-key="${esc(ozPk(st.card))}">查看商品卡</button>`:''}${dr&&t.status!=='失败'&&!ozDraftLocked(dr)&&roleOf()!=='只读'?btn('编辑草稿','ozDEdit',dr.id):''}${btn('关闭','draftCancel')}`
 modal('发布任务 · '+esc(t.id),`
  <div class="wrap"><table><tbody>
   ${ozRow('任务 / 状态',`<b>${esc(t.id)}</b> ${ozBadge(t.status)}${t.status==='成功'?' '+ozBadge(st.key):''}${st.sku?' <small class="muted">SKU '+esc(st.sku)+'</small>':''}${st.key==='被拒'&&st.reject?' <small style="color:#c2372b">'+esc(st.reject)+'</small>':''}`)}
   ${ozRow('目标店铺',`${ozShopCell(t.shop)} <small>Client-Id ${esc(sh.clientId)} · ${esc(sh.scheme)} · 履约 ${esc(sh.fulfill||sh.scheme)}</small>`)}
   ${ozRow('商品 / offer_id',`${esc(t.name||'—')} · <code>${esc(t.offerId||'—')}</code>${t.cat?' <small class="muted">'+esc(t.cat)+'</small>':''}`)}
   ${ozRow('提交 / 更新',`${esc(t.createdAt||'—')} → ${esc(t.updatedAt||'—')} <small class="muted">耗时 ${esc(ozTaskDur(t))}</small>`)}
   ${ozRow('提交人 / 次数',`${esc(ozMember(t.operator||'u1').name||'—')} · 第 ${t.attempt||1} 次提交${t.firstAt?' <small class="muted">首次 '+esc(t.firstAt)+'</small>':''}`)}
   ${ozRow('来源草稿',dr?`${esc(dr.id)} ${ozBadge(ozDraftState(dr))}`:(t.draftId?esc(t.draftId)+'（已清理）':'草稿已清理，仅留任务留痕'))}
  </tbody></table></div>
  ${fails}${okBox}
  <h4 class="formSec">处理进度 <small class="muted">Ozon Seller API · /v3/product/import → /v1/product/import/info → /v3/product/info/list</small></h4>${steps}
  ${trySec}
  <h4 class="formSec">请求参数快照 <small class="muted">/v3/product/import items[0]</small></h4>${snap}
  <p class="hintTxt">全局限额：商品相关接口 30,000 项/分钟（/v4/product/info/limit 可查剩余额度）；同一 offer_id 重复提交会更新原商品卡而不是新建。</p>
  <details class="ozTech" style="margin-top:8px"><summary>技术信息（错误码 / 平台返回）</summary>
   <div class="wrap" style="margin-top:8px"><table><tbody>
    ${ozRow('error_code',t.errorCode?`<code>${esc(t.errorCode)}</code>`:'—')}
    ${ozRow('task_id',`<code>${esc(t.id)}</code>`)}
    ${ozRow('平台原始返回',t.status==='成功'?'<code>{"result":{"items":[{"status":"imported","errors":[]}]}}</code>':t.status==='待核实'?'<code>{"result":{"items":[{"status":"pending"}]}}</code>':t.failReason?`<code>${esc(JSON.stringify({status:'failed',code:t.errorCode||'ERROR',message:t.failReason}))}</code>`:'—')}
   </tbody></table></div>
  </details>
  <div class="actions">${acts}</div>`,true)
}
function ozTaskQuery(id){
 const t=ozTaskById(id);if(!t||!ozInScope(t.shop)||roleOf()==='只读')return
 if(t.status!=='待核实'&&t.status!=='处理中')return notify('任务 '+t.id+' 已是终态：'+t.status)
 const saved=ozPubSettle(t,true);if(saved===false||!ozSave())return notify('本地保存失败，导入结果未确认，请重新查询')
 if(t.results){render();return ozSkuModal(t)}
 notify('任务 '+t.id+' 重新查询 /v1/product/import/info：'+t.status+(t.status==='成功'?' → 商品卡进入审核中':t.failReason?' · '+t.failReason:''))
 render()
}
function ozTaskRetry(id){
 const t=ozTaskById(id);if(!t||!ozInScope(t.shop))return
 if(roleOf()==='只读')return
 if(t.results)return ozSkuModal(t)
 if(t.status!=='失败')return notify('只有「失败」的任务可以重新发布；待核实请先「重新查询结果」')
 const dr=t.draftId?ozDraftById(t.draftId):null
 if(!dr)return notify('原草稿已清理（'+t.id+'），无法重新发布：请到采集箱重新认领 / 新建草稿后再发布')
 if(!ozRetryAllowed(t,dr))return notify('草稿已进入其他任务或超出当前店铺范围，请刷新记录')
 const errs=ozDraftErrors(dr)
 if(errs.length)return modal('草稿还没修好 · '+esc(t.id),`<p class="hintTxt">重新发布前草稿要通过发布预检，当前还有 ${errs.length} 项待完善：</p><ul class="ozPlainList">${errs.map(x=>`<li style="color:#c2372b">✗ ${esc(x.label)}${x.hint?' <small>'+esc(x.hint)+'</small>':''}</li>`).join('')}</ul><div class="actions">${btn('去编辑草稿','ozDEdit',dr.id,'primary')}${btn('关闭','draftCancel')}</div>`,true)
 if(!ozRetryCount(t,dr))return notify('请先修复退回的商品资料')
 if(!confirm('重新提交失败货号 '+dr.offerId+'？'))return
 const now=nowStr().slice(0,16),oldT=JSON.parse(JSON.stringify(t)),oldD=JSON.parse(JSON.stringify(dr))
 ozBindDraft(t,dr)
 t.firstAt=t.firstAt||t.createdAt
 t.tries=[...(t.tries||[]),{n:t.attempt||1,at:t.createdAt,by:t.operator,result:t.status,reason:t.failReason||''}]
 t.attempt=(t.attempt||1)+1;t.status='处理中';t.failReason='';t.errorCode='';t.audit='';t.sku=0;t.createdAt=now;t.updatedAt=now;t.operator=state.user
 dr.pubState='发布中';dr.failReason='';dr.taskId=t.id;dr.updatedAt=now.slice(5,16);ozDraftHistory(dr,'重新提交 /v3/product/import（第 '+t.attempt+' 次），任务 '+t.id)
 if(!ozSave()){ozRestorePublish(t,oldT);ozRestorePublish(dr,oldD);return notify('本地保存失败，未提交重发')}
 notify('已重新提交任务 '+t.id+'（第 '+t.attempt+' 次），只重发这一条');render();ozPubKick([t.id],1200)
}
function ozTaskExport(sel){
 const escCsv=v=>'"'+String(v??'').replace(/"/g,'""')+'"'
 const head=['任务ID','店铺','Client-Id','草稿ID','商品名称','offer_id','类目','状态','审核状态','SKU','提交次数','提交人','提交时间','更新时间','失败原因','错误码']
 head.push('规格','条码','任务汇总')
 const lines=[head.map(escCsv).join(',')]
 for(const t of sel){
  for(const r of t.results||ozTaskOffers(t).map(offerId=>({...t,offerId,reason:t.failReason,code:t.errorCode}))){
   const card=r.status==='成功'?ozP(t.shop+'|'+r.offerId):null
   lines.push([t.id,ozShop(t.shop).name,ozShop(t.shop).clientId,t.draftId,t.name,r.offerId,t.cat,r.status,card?.audit||t.audit||'',card?.sku||t.sku||'',r.attempt||1,ozMember(t.operator||'u1').name,t.createdAt,t.updatedAt,r.reason||card?.reject,r.code,r.spec,r.barcode,t.status].map(escCsv).join(','))
  }
 }
 try{const blob=new Blob(['\ufeff'+lines.join('\n')],{type:'text/csv;charset=utf-8'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='ozon_发布记录_'+new Date().toISOString().slice(0,10)+'.csv';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);notify('已导出 '+sel.length+' 条 Ozon 发布任务为 CSV')}catch(_){notify('导出失败：浏览器不支持 Blob 下载')}
}
// 发布记录动作分派：返回 true 表示已处理
function ozPubAct(d,boxTasks=null){
 const k=d.key||''
 if(d.act==='ozPTab'){state.ozPt=state.ozPt===k?'':k;state.ozPg=1;render();return true}
 if(d.act==='ozPubClear'){state.ozPt='';state.ozPShop='';state.ozPUser='';state.ozPRange='';state.ozQ='';state.ozPg=1;render();return true}
 if(d.act==='ozTkChart'){state.ozTkChart=k==='user'?'user':'day';render();return true}
 if(d.act==='ozSkuRetry'){ozSkuSubmit(k);return true}
 if(d.act==='ozTaskDetail'){ozTaskDetailModal(k);return true}
 if(d.act==='ozTaskQuery'){ozTaskQuery(k);return true}
 if(d.act==='ozTaskRetry'){ozTaskRetry(k);return true}
 if(d.act==='ozTaskClearPick'){state.ozTPpick=[];render();return true}
 if(d.act==='ozTaskBatchExport'){
  const sel=(state.ozTPpick||[]).map(ozTaskById).filter(t=>t&&ozInScope(t.shop))
  if(!sel.length)return notify('请先勾选要导出的发布任务'),true
  ozTaskExport(sel);return true
 }
 if(d.act==='ozTaskBatchQuery'){
  const ts=(state.ozTPpick||[]).map(ozTaskById).filter(t=>pkTaskAllowed(t,ozTaskPolicy,'query'))
  if(!ts.length)return notify('所选任务里没有「处理中 / 待核实 / 审核中」项'),true
  return modal('批量重新查询结果 · '+ts.length+' 条',`<p class="muted">处理中 / 待核实逐条调用 <code>/v1/product/import/info</code> 重新查询，审核中调用 <code>/v3/product/info/list</code> 刷新审核态；已上架的任务不会重复提交。</p>
   <ul class="ozPlainList">${ts.map(t=>`<li><b>${esc(t.id)}</b> · ${esc(t.name||'—')} · ${esc(ozShop(t.shop).short)} · 当前 ${esc(ozPbState(t).key)} · 第 ${t.attempt||1} 次提交</li>`).join('')}</ul>
   <div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="ozTaskBatchQueryDo">确认重新查询</button></div>`,true),true
 }
 if(d.act==='ozTaskBatchQueryDo'){
  if(roleOf()==='只读')return true
  const ts=(boxTasks||state.ozTPpick||[]).map(ozTaskById).filter(t=>pkTaskAllowed(t,ozTaskPolicy,'query'))
  let ok=0,fail=0,partial=0,unknown=0,up=0
  ts.forEach(t=>{
   if(t.status==='成功'){ozTaskCards(t).forEach(p=>{if(ozCardAuditApprove(p))up++});return}
   const saved=ozPubSettle(t,true);if(saved===false||['待核实','处理中'].includes(t.status))unknown++;else if(t.status==='成功')ok++;else if(t.status==='部分成功')partial++;else fail++
  })
  if(boxTasks)state.ozDpick=ozBoxPicked().filter(d=>!boxTasks.includes(d.taskId)).map(d=>d.id)
  else state.ozTPpick=[]
  ozSave();dialog.close();notify('已重新查询 '+ts.length+' 条任务：发布成功 '+ok+' / 部分成功 '+partial+' / 待核实 '+unknown+' / 失败 '+fail+(up?' / 审核通过 '+up:''));render();return true
 }
 if(d.act==='ozTaskBatchRetry'){
  const ts=(state.ozTPpick||[]).map(ozTaskById).filter(t=>pkTaskAllowed(t,ozTaskPolicy,'retry'))
  if(!ts.length)return notify('所选任务里没有「失败」项（待核实请先重新查询结果）'),true
  const rows=ts.map(t=>{
   if(t.results){
    const ready=ozBatchReady(t)
    return `<li><b>${esc(t.id)}</b> · ${esc(t.name)} · 仅重发 ${esc(ready.map(x=>x.r.offerId).join('、')||'无')} · ${ozSkuFail(t).length-ready.length} 项需修复 ${btn('SKU 结果','ozTaskDetail',t.id)}</li>`
   }
   const dr=t.draftId?ozDraftById(t.draftId):null,errs=dr?ozDraftErrors(dr):null
   const why=!dr?'原草稿已清理，无法重发':!ozRetryAllowed(t,dr)?'草稿已流转或超出范围':errs.length?'草稿还有 '+errs.length+' 项待完善（'+errs[0].label+'）':'可重新发布'
   return `<li><b>${esc(t.id)}</b> · ${esc(t.name||'—')} · ${esc(ozShop(t.shop).short)} · <small style="color:${dr&&!errs.length?'#17864a':'#c2372b'}">${esc(why)}</small>${dr?` ${btn('编辑草稿','ozDEdit',dr.id)}`:''}</li>`
  }).join('')
  return modal('批量重新发布 · '+ts.length+' 条失败任务',`<p class="muted">多规格仅重发下列可重试的失败货号，已成功和待修正项会跳过。单规格仅在草稿预检通过后重新提交 <code>/v3/product/import</code>（提交次数 +1）；不可重发的会跳过并保留勾选。</p><ul class="ozPlainList">${rows}</ul><div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="ozTaskBatchRetryDo">确认重新发布</button></div>`,true),true
 }
 if(d.act==='ozTaskBatchRetryDo'){
  if(roleOf()==='只读')return true
  const now=nowStr().slice(0,16),ids=[],skip=[]
  ;(boxTasks||state.ozTPpick||[]).map(ozTaskById).filter(t=>pkTaskAllowed(t,ozTaskPolicy,'retry')).forEach(t=>{
   const dr=t.draftId?ozDraftById(t.draftId):null
   if(t.results){
    const n=ozSkuRetry(t,ozBatchReady(t))
    if(n)ids.push(t.id)
    if(!n||ozSkuFail(t).length)skip.push(t.id)
    return
   }
   if(!ozRetryAllowed(t,dr)||ozDraftErrors(dr).length){if(t.id)skip.push(t.id);return}
   const oldT=JSON.parse(JSON.stringify(t)),oldD=JSON.parse(JSON.stringify(dr))
   ozBindDraft(t,dr)
   t.firstAt=t.firstAt||t.createdAt
   t.tries=[...(t.tries||[]),{n:t.attempt||1,at:t.createdAt,by:t.operator,result:t.status,reason:t.failReason||''}]
   t.attempt=(t.attempt||1)+1;t.status='处理中';t.failReason='';t.errorCode='';t.audit='';t.sku=0;t.createdAt=now;t.updatedAt=now;t.operator=state.user
   dr.pubState='发布中';dr.failReason='';dr.taskId=t.id;dr.updatedAt=now.slice(5,16);ozDraftHistory(dr,'批量重新提交 /v3/product/import（第 '+t.attempt+' 次），任务 '+t.id)
   if(!ozSave()){ozRestorePublish(t,oldT);ozRestorePublish(dr,oldD);skip.push(t.id);return}
   ids.push(t.id)
  })
  if(boxTasks)state.ozDpick=ozBoxPicked().filter(d=>!ids.includes(d.taskId)||skip.includes(d.taskId)).map(d=>d.id)
  else state.ozTPpick=skip
  ozSave();dialog.close()
  if(!ids.length){notify('所选失败任务的草稿未通过预检或已清理，均未重发：'+skip.join('、'));return render(),true}
  notify('已批量重新提交 '+ids.length+' 条发布任务：'+ids.join('、')+(skip.length?'；跳过 '+skip.length+' 条（草稿待修复 / 已清理，保留勾选）':''));render();ozPubKick(ids,1200);return true
 }
 return false
}