// Ozon 平台公共组件、页面分派与操作处理（页面模块：dashboard / products / publish / templates / orders / supplies / marketing / ads / finance / service）
// 只读角色可用的 Ozon 动作（app.js 加载时并入 RO_ACTS）
const OZON_RO_ACTS=['ozBoxInfo','ozBoxCheck','ozBoxPreview','ozBoxOnline','ozBoxClear','ozBoxRecord','ozVView','ozVTab','ozVHistory','ozVFocus','ozVPage','ozVTasks','ozVTask','ozFinExport','ozFinClear','ozFinView','ozFinDrill','ozFinPayTab','ozFinReconSt','ozFinPTab','ozFinReconPickAll','ozFinReconClearPick','ozFulPick','ozFulGo','ozFulReset','ozCsOpen','ozCsClear','ozCsSelect','ozPg','ozFulPg','ozFilter','ozDetail','ozSort','ozOv','ozDMore','ozDSource','ozCatOpen','ozCatL1','ozCatClose','ozOECatOpen','ozOECatL1','ozOECatClose','ozDTierAdd','ozDTierDel','ozDTierOptAdd','ozDTierOptDel','ozDTierClear','ozDSkuGen','ozDSkuDel','ozPTab','ozPubClear','ozTaskDetail','ozTaskClearPick','ozTplTab','ozTplClear','ozTplClearPick','ozTplCalc','ozTplMore','ozCalcQuick','ozTfCatOpen','ozTfCatL1','ozTfCatClose','ozTfDescPreview','ozProdMore','ozATab','ozAClear','ozARuleDetail','ozARunDetail','ozAdTab','ozAdRange','ozAdExport','ozAdClear','ozMkTab','ozMkMore','ozBizScope','ozCopy','ozStDry','ozASDry','ozTaskBatchExport','ozTkChart','ozOvGo','ozOvShop','ozMkGo','ozMvPage','ozMvShop','ozMvShopAll','ozGrpMode','ozGrpToggle']

const OZ_BADGE={'部分成功':'warn','待组装':'warn','待交运':'warn','待审核':'info','配送中':'info','已送达':'ok','已取消':'bad','已退货':'warn','已接受':'ok','已拒绝':'bad','待决策':'warn','待处理':'warn','已同意':'ok','已过期':'','已入库':'ok','已退款':'info','已完成':'ok','部分失败':'warn','处理中':'info','成功':'ok','待核实':'warn','失败':'bad','已上架':'ok','审核中':'info','被拒':'bad','草稿':'','归档':'','已归档':'','编辑中':'warn','待发布':'info','发布中':'info','发布失败':'bad','已发布':'ok','运行中':'ok','已暂停':'warn','已结束':'','进行中':'ok','即将开始':'info','待开始':'info','等待付款':'warn','已付款':'ok','需 Premium 订阅':'warn','可下载':'ok','未回复':'warn','已回复':'ok','未回答':'warn','已回答':'ok','待回复':'warn','待预约时间窗':'warn','已预约':'info','运输中':'info','已交接':'ok','售罄':'bad'}
const ozBadge=s=>`<span class="ozTag ${OZ_BADGE[s]??'info'}">${esc(s)}</span>`
const ozTag=(s,cls)=>`<span class="ozTag ${cls||''}">${esc(s)}</span>`
const OZ_IDX_LABEL={favorable:'有利',moderate:'中等',unfavorable:'不利'}
const ozIdxTag=v=>{
 if(!v)return '<span class="muted">无指数</span>'
 const k=v<=1.02?'favorable':v>=1.3?'unfavorable':'moderate'
 return `<div class="ozIdxCell"><span class="ozTag ${k==='favorable'?'ok':k==='unfavorable'?'bad':'warn'}">${OZ_IDX_LABEL[k]} ${v.toFixed(2)}</span></div>`
}
const ozKpi=items=>'<div class="stats">'+items.map(([k,v,sub])=>`<div class="card stat"><small>${k}</small><strong>${v}</strong>${sub?`<em class="ozSub">${sub}</em>`:''}</div>`).join('')+'</div>'
const ozBar=(v,max,cls='')=>`<div class="ozBar ${cls}"><i style="width:${Math.max(2,Math.min(100,(v/(max||1))*100)).toFixed(1)}%"></i></div>`
const ozShopCell=i=>{const s=ozShop(i);return `<div class="store"><i class="c${i%4}">${s.code}</i>${esc(s.short)}</div>`}
const ozShopSelect=(id,cur)=>{const list=ozScoped().length?ozScoped():ozonShops();return `<select id="${id}">${list.map(s=>`<option value="${s.i}" ${s.i===cur?'selected':''}>${esc(s.name)}</option>`).join('')}</select>`}
const ozRow=(k,v)=>`<tr><th style="text-align:left;width:150px;color:#5b6180;font-weight:500">${k}</th><td>${v}</td></tr>`
const ozKvTable=rows=>`<div class="wrap"><table><tbody>${rows.map(([k,v])=>ozRow(k,v)).join('')}</tbody></table></div>`

// offer_id 只在店铺内唯一：商品卡操作 / 勾选 / 调价记录统一用「店铺|offer_id」组合键；纯 offer_id 仍兼容
const ozPk=p=>p.shop+'|'+p.offerId
const ozP=k=>{const s=String(k??''),i=s.indexOf('|');if(i>0){const sh=+s.slice(0,i),o=s.slice(i+1);return ozDb.products.find(p=>p.shop===sh&&p.offerId===o)||null}return ozDb.products.find(p=>p.offerId===s)||null}
// 审核通过（/v3/product/info/list）：分配 SKU 并上架；在线商品「查询审核结果」与发布记录「查询审核结果 / 批量重查」共用
function ozCardAuditApprove(p){
 if(!p||p.audit!=='审核中')return false
 p.audit='已上架';p.sku=p.sku||Math.max(1620115000,...ozDb.products.map(x=>+x.sku||0))+1;p.idx=p.idx||1.0;p.share=p.share||0;p.updatedAt=nowStr()
 return true
}
function ozPage(list,size=10){
 const sz=+state.ozPs||size
 const pages=Math.max(1,Math.ceil(list.length/sz)), pg=Math.min(Math.max(1,+state.ozPg||1),pages)
 return {pg,pages,total:list.length,rows:list.slice((pg-1)*sz,pg*sz),size:sz}
}
function ozPager(r){
 if(!r.total)return ''
 const opts=[10,20,50].map(n=>`<option value="${n}" ${r.size===n?'selected':''}>${n}</option>`).join('')
 return `<div class="pager"><small>共 ${r.total} 条 · 每页 <select data-ozps aria-label="每页条数">${opts}</select> 条 · 第 ${r.pg} / ${r.pages} 页</small><button type="button" class="text" data-act="ozPg" data-key="${r.pg-1}" ${r.pg<=1?'disabled':''}>上一页</button><button type="button" class="text" data-act="ozPg" data-key="${r.pg+1}" ${r.pg>=r.pages?'disabled':''}>下一页</button></div>`
}
const ozChip=(f,val,label,cur)=>`<button class="${cur===val?'active':''}" data-act="ozFilter" data-f="${f}" data-key="${val}">${label}</button>`
const ozSearchBox=(ph='搜索商品卡 / 货号 / SKU')=>`<span class="ozSearchIco">${icon('Search',14)}<input data-ozq placeholder="${ph}" value="${esc(state.ozQ||'')}" aria-label="搜索"></span>`
const ozSteps=(steps,cur)=>`<div class="ozStep">${steps.map((s,i)=>`<b class="${i<cur?'done':i===cur?'on':''}">${i+1}. ${s}</b>${i<steps.length-1?'→':''}`).join('')}</div>`
// 表格内用的紧凑步骤（不带序号，可折行，避免把行高撑成三行）
const ozMiniSteps=(steps,cur)=>`<div class="ozStep mini">${steps.map((s,i)=>`${i? '<i>→</i>':''}<b class="${i<cur?'done':i===cur?'on':''}">${s}</b>`).join('')}</div>`
const ozHead=(h,sub,right='')=>`<div class="dxHead"><div class="dxHeadL"><h1>${h}</h1><span class="dxSub">${sub}</span></div>${right?`<div class="dxHeadR">${right}</div>`:''}</div>`

// 搜索框防抖（独立于 Shopee 的 data-q）
let ozQTimer=null
document.addEventListener('input',e=>{
 const el=e.target
 if(!el.dataset||el.dataset.ozq===undefined||e.isComposing)return
 clearTimeout(ozQTimer);const v=el.value
 ozQTimer=setTimeout(()=>{
  if(!el.isConnected||state.ozQ===v)return
  state.ozQ=v;state.ozPg=1
  if(state.ozRoute==='ozon/商品管理/在线商品'&&(state.ozPick||[]).length){state.ozPick=[];notify('已按搜索词筛选，原勾选已清空')}
  render()
  const i=document.querySelector('#page input[data-ozq]')
  if(i){i.focus();try{i.setSelectionRange(i.value.length,i.value.length)}catch(_){}}
 },200)
})

// 列表勾选框（input 不是 button，主点击分派只处理 button；勾选改走 change）
// 在线商品三个视图共用一份勾选集 ozPick（切视图保留选择，按「店铺|offer_id」记录）
const OZ_PICK_ACTS={ozDPick:'ozDpick',ozPfPick:'ozPick',ozPPick:'ozPick',ozStkPick:'ozPick',ozAdPick:'ozAdpick',ozOrdPick:'ozOrdPick',ozRetPick:'ozRetPick'}
document.addEventListener('change',e=>{
 const el=e.target,ds=el.dataset||{},sk=OZ_PICK_ACTS[ds.act]
 if(ds.ozps!==undefined){state.ozPs=+el.value||10;state.ozPg=1;return render()}
 if(ds.ozfps!==undefined){state['ozFpgN_'+el.dataset.ozfps]=+el.value||10;state['ozFpg_'+el.dataset.ozfps]=1;return render()}
 if(ds.ozsortf!==undefined){state[el.dataset.ozsortf]=el.value;state.ozPg=1;return render()}
 if(ds.ozdimg!==undefined){const inp=el;ozDraftImgAdd(inp.files);inp.value='';return}
 if(ds.oztfimg!==undefined){const inp=el;ozTplImgAdd(inp.files);inp.value='';return}
 if(ds.oztfref!==undefined){ozTplProdRefChange(ds.oztfref,el.value);return}
 if(ds.ozsccols!==undefined){ozScColsChange(el.value);return}
 if(ds.oeimg!==undefined){const inp=el;ozDraftImgAdd(inp.files,ozOEImgs,ozOEImgsRefresh);inp.value='';return}
 if(ds.ozdshop!==undefined)return ozonAct({act:'ozFilter',f:'ozDsh',key:el.value},el)
 if(ds.ozdsrc!==undefined)return ozonAct({act:'ozFilter',f:'ozDsrc',key:el.value},el)
 if(ds.ozwhsel!==undefined){const p=ozP(ds.ozwhsel),q=document.getElementById('ozQty');if(p&&q)q.value=(+((p.stocks||{})[el.value])||0);ozStockLive();return}
 if(ds.ozsbm!==undefined){state.ozSBWh=el.value;return ozVFormIds()?ozVRunBulk(ozVFormIds(),ozSBulkModal):ozSBulkModal()}
 if(ds.ozpshop!==undefined)return ozonAct({act:'ozFilter',f:'ozPShop',key:el.value},el)
 if(ds.ozpuser!==undefined)return ozonAct({act:'ozFilter',f:'ozPUser',key:el.value},el)
 if(ds.ozprange!==undefined)return ozonAct({act:'ozFilter',f:'ozPRange',key:el.value},el)
 if(ds.oztplst!==undefined)return ozonAct({act:'ozFilter',f:'ozTplSt',key:el.value},el)
 if(ds.oztpick!==undefined){const set=new Set(state.ozTPpick||[]);el.checked?set.add(ds.oztpick):set.delete(ds.oztpick);state.ozTPpick=[...set];return render()}
 if(ds.ozreconpick!==undefined){
  if(roleOf()!=='管理员'){el.checked=!el.checked;notify('当前角色不可核销对账差异');return}
  const set=new Set(state.ozReconPick||[]);el.checked?set.add(ds.ozreconpick):set.delete(ds.ozreconpick);state.ozReconPick=[...set];return render()
 }
 if(ds.oztplpick!==undefined){const set=new Set(state.ozTplpick||[]);el.checked?set.add(ds.oztplpick):set.delete(ds.oztplpick);state.ozTplpick=[...set];return render()}
 if(ds.act==='ozTPickAll'){
  const set=new Set(state.ozTPpick||[]);(state.ozTPageIds||[]).forEach(id=>el.checked?set.add(id):set.delete(id))
  state.ozTPpick=[...set];return render()
 }
 if(ds.act==='ozTplPickAll'){
  const set=new Set(state.ozTplpick||[]);(state.ozTplPageIds||[]).forEach(id=>el.checked?set.add(id):set.delete(id))
  state.ozTplpick=[...set];return render()
 }
 if(ds.act==='ozDPickAll'){
  const set=new Set(state.ozDpick||[]);(typeof ozDraftPageIds!=='undefined'?ozDraftPageIds:[]).forEach(id=>el.checked?set.add(id):set.delete(id))
  state.ozDpick=[...set];return render()
 }
 if(ds.act==='ozOlPickAll'){
  const set=new Set(state.ozPick||[]);(typeof ozOlPageIds!=='undefined'?ozOlPageIds:[]).forEach(id=>el.checked?set.add(id):set.delete(id))
  state.ozPick=[...set];return render()
 }
 if(ds.act==='ozOrdPickAll'||ds.act==='ozRetPickAll'){
  const ord=ds.act==='ozOrdPickAll',sk=ord?'ozOrdPick':'ozRetPick',ids=(ord?state.ozOrdPageIds:state.ozRetPageIds)||[]
  const set=new Set(state[sk]||[]);ids.forEach(id=>el.checked?set.add(id):set.delete(id))
  state[sk]=[...set];return render()
 }
 if(!sk)return
 const set=new Set(state[sk]||[]);set.has(el.dataset.key)?set.delete(el.dataset.key):set.add(el.dataset.key);state[sk]=[...set]
 render()
})

// 页面分派
function ozonPage(r){
 if(r.id!=='ozon/商品管理/在线商品')state.ozBoxFocus=null
 if(r.id.startsWith('ozon/商品管理/')&&roleOf()!=='只读'){
  ozVJobs().forEach(ozFollowPlan)
  ozPubKick(ozDb.publishTasks.filter(t=>t.resumeImport&&t.status==='处理中'&&ozInScope(t.shop)).map(t=>t.id))
 }
 if(state.ozRoute!==r.id){clearTimeout(ozQTimer);state.ozRoute=r.id;state.ozQ=r.id==='ozon/订单与履约/发货交接'?state.ozFulTarget||'':'';state.ozFulTarget='';state.ozPg=1;state.ozSt='';state.ozAu='';state.ozCa='';state.ozAdS='';state.ozAdDays=14;state.ozAdRisk='';state.ozRv='';state.ozSr='';state.ozRa='';state.ozPl='';state.ozIdxF='';state.ozPSort='gmv';state.ozQSort='imp';state.ozDs='';state.ozDsh='';state.ozDsrc='';state.ozDpick=[];state.ozSch='';state.ozFShop='';state.ozOrdPick=[];state.ozRetPick=[];state.ozFpg_dsk=1;state.ozFpg_his=1;state.ozFpgN_dsk=10;state.ozFpgN_his=10;state.ozPIdx='';state.ozPrSort='idx';state.ozStkF='';state.ozStkSort='asc';state.ozPick=[];state.ozPfSort='';state.ozOv=state.ozOvNext||'资料';state.ozOvNext='';state.ozOrdSort='time';state.ozOrdF='';state.ozSupF='';state.ozSupSort='time';state.ozWhF='';state.ozPromoF='';state.ozPromoMech='';state.ozAdF='';state.ozAdSort='spend';state.ozAdpick=[];state.ozFinF='';state.ozFinView='daily';state.ozFinFee='';state.ozPayF='';state.ozPayTab='';state.ozFinSort='date';state.ozReconSt='';state.ozReconPick=[];state.ozProfitTab='shop';state.ozPfShop='';state.ozRvRate='';state.ozSv='';state.ozChatF='';state.ozPt='';state.ozPShop='';state.ozPUser='';state.ozPRange='';state.ozTPpick=[];state.ozTplType='';state.ozTplSt='';state.ozTplpick=[];state.ozTplDraft='';'';state.ozATab='自动化概览';state.ozASt='';state.ozAMode='';state.ozARunSt='';state.ozALibCap='';state.ozALibMod='';state.ozAWiz=null;state.ozATrg='';state.ozARunRule='';state.ozANticeSt='';state.ozCpF='';state.ozCpSrc='';state.ozStMech='';state.ozStF='';state.ozAdTab='总览';state.ozAsF='';state.ozMkTab='';state.ozDtF='';state.ozStSort='';state.ozPromoSort='';state.ozMvPage=1}
 else if(state.ozOvNext){state.ozOv=state.ozOvNext;state.ozOvNext=''}
 if(state.ozBoxRecord&&r.id==='ozon/商品管理/发布记录'){
  state.ozQ=state.ozBoxRecord;state.ozBoxRecord='';state.ozPg=1
 }
 if(state.ozOrdFNext){state.ozOrdF=state.ozOrdFNext;state.ozOrdFNext=''}
 if(state.ozStNext){state.ozSt=state.ozStNext;state.ozStNext=''}
 if(state.ozRaNext){state.ozRa=state.ozRaNext;state.ozRaNext=''}
 if(state.ozMkPending){state.ozMkTab=state.ozMkPending;state.ozMkPending=''}
 const n=r.name,g=r.group
 if(typeof ozAutoTick==='function')ozAutoTick()
 if(g==='经营概览')return ozOverviewPage(n)
 if(g==='AI自动化')return ozAutomationPage()
 if(g==='商品管理')return ozProductPage(n)
 if(g==='订单与履约')return ozOrderPage(n)
 if(g==='仓储与供货')return ozSupplyPage(n)
 if(g==='营销活动')return ozMarketingPage(n)
 if(g==='广告投放')return ozAdsPage()
 if(g==='财务对账')return ozFinancePage(n)
 if(g==='客户运营')return ozServicePage(n)
 return empty('页面建设中')
}

// 定价试算与公式预览实时刷新（商品模板 / 尺码表编辑的联动在 templates.js 处理）
document.addEventListener('input',e=>{
 const el=e.target,ds=el.dataset||{}
 if(ds.ozcalccost!==undefined){
  const t=ozTplById(ds.ozcalccost),out=document.getElementById('ozCalcOut')
  if(t&&out)out.innerHTML=ozTplCalcHtml(t,+el.value||0)
  return
 }
})

// 字段级校验：把错误写到字段下方（.ozFld 或 label 包一层 .ozFldErr）；msg 为空即清除。返回是否有错
function ozMarkErr(target,msg){
 const el=typeof target==='string'?document.getElementById(target):target;if(!el)return !!msg
 const box=el.closest('.ozFld')||el.closest('label');if(!box)return !!msg
 let e=box.querySelector('.ozFldErr')
 if(msg){box.classList.add('bad');if(!e){e=document.createElement('span');e.className='ozFldErr';box.appendChild(e)}e.textContent=msg}
 else{box.classList.remove('bad');if(e)e.textContent=''}
 return !!msg
}
const ozFldErr=(id,msg)=>ozMarkErr(id,msg)
// 弹窗内任意字段输入：先清该字段红字，再按弹窗类型重算实时校验 / 预览
document.addEventListener('input',e=>{
 const el=e.target
 if(el.closest&&el.closest('.ozFld.bad,label.bad'))ozMarkErr(el,'')
 if(['ozPrice','ozOld','ozMin'].includes(el.id))ozPriceLive()
 if(['ozQty','ozWh'].includes(el.id))ozStockLive()
 if(['ozBPVal','ozBPOld','ozBPMin'].includes(el.id))ozBulkPricePreview()
 if(el.id==='ozCostVal')ozCostLive()
 if(el.id==='ozBCVal')ozOlBulkCostPreview()
 if(el.id==='ozSBQ')ozSBulkPreview()
 if(el.id==='ozBPval')ozDraftBpPricePreview()
 if(el.id==='ozBSqty')ozDraftBpStockPreview()
 if(el.id==='ozDCName'||el.id==='ozDCOffer')ozDraftCopyLive()
 if(el.id==='ozDNName'||el.id==='ozDNOffer'||el.id==='ozDNShop')ozDraftNewLive()
})
document.addEventListener('change',e=>{
 const el=e.target
 if(el.id==='ozBPMode')return ozBulkPricePreview()
 if(el.id==='ozBPmode')return ozDraftBpPricePreview()
 if(el.id==='ozQty')ozStockLive()
 if(el.id==='ozDNShop')ozDraftNewLive()
})
// 改价弹窗三字段实时校验 + 改价后预览：售价 > 0、划线价 ≥ 售价、售价 ≥ 促销限制
function ozPriceLive(){
 if(!document.getElementById('ozPrice'))return
 const g=id=>((document.getElementById(id)||{}).value||'').trim()
 const p=ozP((document.getElementById('ozOffer')||{}).value)||{}
 const price=g('ozPrice')===''?0:+g('ozPrice'),o=g('ozOld')===''?0:+g('ozOld'),m=g('ozMin')===''?0:+g('ozMin')
 const eP=!price||price<=0?'售价必须大于 0':(m&&price<m?'售价不能低于促销限制（最低价）'+ozMoney(m):'')
 const eO=o<0?'划线价不能为负数':(o&&price>0&&o<price?'划线价不能低于售价':'')
 const eM=m<0?'促销限制不能为负数':''
 ozMarkErr('ozPrice',eP);ozMarkErr('ozOld',eO);ozMarkErr('ozMin',eM)
 const after=document.getElementById('ozPriceAfter')
 if(after&&p.price){
  if(!eP&&!eO&&!eM){
   const diff=price-p.price,rate=Math.abs(diff/p.price*100).toFixed(1),idx=p.idx?p.idx*price/p.price:0
   after.innerHTML=`<span>改价后售价 <b>${ozMoney(price)}</b></span><span>较现价 <b>${diff===0?'不变':(diff>0?'+':'−')+rate+'%'}</b>${diff?'（'+(diff>0?'+':'−')+ozMoney(Math.abs(diff))+'）':''}</span>${idx?`<span>预计价格指数 <b>${idx.toFixed(2)}</b><em>按当前指数线性估算</em></span>`:''}`
  }else after.innerHTML='<span class="ozOlSub">修正上方标红字段后显示改价结果</span>'
 }
 const b=document.getElementById('ozPriceDo');if(b)b.disabled=!!(eP||eO||eM)
}
// 改库存弹窗：数量实时校验 + 修改后合计 / 低库存状态预览
function ozStockLive(){
 const q=document.getElementById('ozQty');if(!q)return
 const wh=(document.getElementById('ozWh')||{}).value||'',p=ozP((document.getElementById('ozOffer')||{}).value)||{}
 const raw=String(q.value||'').trim(),msg=/^\d+$/.test(raw)?'':'库存必须为非负整数'
 ozMarkErr(q,msg)
 const cur=+((p.stocks||{})[wh])||0,d=document.getElementById('ozStockDelta');if(d)d.textContent='当前 '+ozNum(cur)+' 件'
 const a=document.getElementById('ozStockAfter')
 if(a){
  if(msg)a.innerHTML='<span class="ozOlSub">填写 0 或正整数后显示修改结果</span>'
  else{const next=+raw,total=Object.entries(p.stocks||{}).reduce((s,[k,v])=>s+(k===wh?next:(+v||0)),0),warn=ozStockWarn(p),st=total===0?'售罄':total<warn?'低库存':'正常'
   a.innerHTML=`<span>${esc(wh)} 仓位 <b>${ozNum(cur)} → ${ozNum(next)}</b> 件</span><span>修改后合计 <b>${ozNum(total)}</b> 件</span><span>警戒线 ${warn} 件 → <b>${st}</b></span>`}
 }
 const b=document.getElementById('ozStockDo');if(b)b.disabled=!!msg
}
// 批量改价：同一份计划供弹窗实时预览与提交共用（避免预览与落库两套算法）
// 弹窗重绘时将变体选择传给新表单，不覆盖在线商品列表的勾选。
let ozVOpeningIds
const ozVFormIds=()=>ozVOpeningIds||(dialog.open&&dialog.firstElementChild?.ozVariantIds)
const ozBulkIds=()=>ozVFormIds()||state.ozPick||[]
function ozVRunBulk(ids,open){
 const prior=dialog.firstElementChild
 ozVOpeningIds=ids
 try{open()}finally{
  ozVOpeningIds=null
  if(dialog.open&&prior!==dialog.firstElementChild)dialog.firstElementChild.ozVariantIds=ids
 }
}
function ozReturnToVariants(done){
 const ids=dialog.firstElementChild?.ozVariantIds
 render()
 if(!ids)return
 const p=ozP(ids[0])
 if(!p||!ozInScope(p.shop))return
 ozVView(p)
 dialog.querySelectorAll('[data-vsel]').forEach(el=>el.checked=!!done&&ids.includes(el.value)&&!done.has(el.value))
 ozVSelection()
}
function ozBulkPriceCand(){return ozBulkIds().map(ozP).filter(p=>p&&['已上架','审核中','被拒'].includes(p.audit))}
function ozBulkPriceState(){
 const v=id=>((document.getElementById(id)||{}).value||'').trim()
 const mode=v('ozBPMode')||'fixed',raw=v('ozBPVal'),rawOld=v('ozBPOld'),rawMin=v('ozBPMin')
 const e={}
 let num=NaN,hasNum=false
 if(raw!==''){if(!/^-?\d+(\.\d+)?$/.test(raw))e.val='请输入数字';else{num=+raw;hasNum=true;if(mode==='fixed'&&!(num>0))e.val='统一售价必须大于 0';else if(mode==='pct'&&num<=-100)e.val='调整比例不能小于等于 -100%';else if(mode==='pct'&&num===0)e.val='调整比例不能为 0；只改划线价 / 最低价请留空本项'}}
 if(rawOld!==''&&!/^\d+(\.\d+)?$/.test(rawOld))e.old='划线价必须为非负数'
 if(rawMin!==''&&!/^\d+(\.\d+)?$/.test(rawMin))e.min='促销限制最低价必须为非负数'
 if(raw===''&&rawOld===''&&rawMin==='')e.val='请填写调价数值（或填写划线价 / 促销限制只改这两项）'
 const fmtBad=!!(e.val||e.old||e.min),oldSet=!e.old&&rawOld!=='',minSet=!e.min&&rawMin!==''
 const oldVal=oldSet?Math.round(+rawOld):0,minVal=minSet?Math.round(+rawMin):0
 const rows=ozBulkPriceCand().map(p=>{
  const r={p,cur:p.price,np:p.price,no:oldSet?oldVal:(p.oldPrice||0),nm:minSet?minVal:(p.minPrice||0),ok:true,why:''}
  if(fmtBad){r.ok=false;r.why='先修正表单';return r}
  if(hasNum){r.np=mode==='fixed'?Math.round(num):Math.round(p.price*(1+num/100));if(!(r.np>0)){r.ok=false;r.why='新价 ≤ 0';return r}}
  if(r.no&&r.no<r.np){r.ok=false;r.why='划线价低于新售价';return r}
  if(r.nm&&r.np<r.nm){r.ok=false;r.why='新售价低于最低价';return r}
  if(r.np===p.price&&r.no===(p.oldPrice||0)&&r.nm===(p.minPrice||0)){r.ok=false;r.why='无变化';return r}
  return r
 })
 return {mode,num,hasNum,e,fmtBad,rows,ok:rows.filter(r=>r.ok),bad:rows.filter(r=>!r.ok)}
}
function ozBulkPricePreview(){
 if(!document.getElementById('ozBPMode'))return
 const st=ozBulkPriceState(),v=id=>((document.getElementById(id)||{}).value||'').trim()
 ozMarkErr('ozBPVal',st.e.val||'');ozMarkErr('ozBPOld',st.e.old||'');ozMarkErr('ozBPMin',st.e.min||'')
 const unit=document.getElementById('ozBPValUnit'),inp=document.getElementById('ozBPVal')
 if(unit)unit.textContent=st.mode==='fixed'?'₽ · 统一定价（取整到 1 ₽）':'% · 正数加价 / 负数降价'
 if(inp)inp.placeholder=st.mode==='fixed'?'如：1990':'如：-10 表示降价 10%'
 const meta=document.getElementById('ozBPMeta'),picks=document.getElementById('ozBPPicks')
 const chg=st.ok.filter(r=>r.np!==r.p.price).length,oldChg=st.ok.filter(r=>r.np===r.p.price).length
 if(meta)meta.innerHTML=`<span>将改价 <b>${st.ok.length}</b> 个</span><span>售价变化 <b>${chg}</b> 个${oldChg?'（另 '+oldChg+' 个仅改划线 / 最低价）':''}</span><span>跳过 <b>${st.bad.length}</b> 个</span>`
 if(picks)picks.innerHTML=st.rows.map(r=>r.ok
  ?`<span class="chg">${esc(r.p.offerId)} ${ozMoney(r.cur)} → ${ozMoney(r.np)}${r.no!==(r.p.oldPrice||0)?' · 划线 '+ozPriceOr(r.no):''}${r.nm!==(r.p.minPrice||0)?' · 最低 '+ozPriceOr(r.nm):''}</span>`
  :`<span class="skip">${esc(r.p.offerId)} · ${esc(r.why)}</span>`).join('')
 const b=document.getElementById('ozBPDo');if(b)b.disabled=st.fmtBad||!st.ok.length
}
// 批量设置仓位库存弹窗：切换仓位时按该仓位重算命中 / 跳过与「当前 → 新值」预览
function ozSBulkModal(){
 const ps=ozBulkIds().map(ozP).filter(p=>p&&['已上架','审核中'].includes(p.audit))
 if(!ps.length)return notify('请先勾选「已上架 / 审核中」的商品')
 const modes=[...new Set(ps.flatMap(p=>Object.keys(p.stocks||{}).filter(ozStockWritable)))]
 if(!modes.length)return notify('所选商品没有可修改的卖家仓位（FBO 只读）')
 if(!modes.includes(state.ozSBWh))state.ozSBWh=modes[0]
 modal('批量设置仓位库存 · '+ps.length+' 个商品',
  `<div class="ozDlgMeta" id="ozSBMeta"></div>
   <div class="ozFormGrid">
    <label class="ozFld">仓位<em>FBO / FBP 只读，不提供修改</em><select id="ozSBM" data-ozsbm="1">${modes.map(m=>`<option ${m===state.ozSBWh?'selected':''}>${esc(m)}</option>`).join('')}</select></label>
    <label class="ozFld">库存数量（件）<em>写入所选仓位，覆盖原值</em><input id="ozSBQ" type="number" min="0" step="1" value="50"><span class="ozFldErr"></span></label>
   </div>
   <div class="ozDlgPicks" id="ozSBPicks"></div>
   <div class="ozDlgNote">${icon('Warehouse',15)}<span>按仓库维度批量写入 <code>/v2/products/stocks</code>；切换仓位会按该仓位重新判断命中与跳过，没有该仓位的商品保留勾选。</span></div>
   <div class="actions">${btn('取消','draftCancel')}<button class="primary" id="ozSBDo" data-act="ozSBulkDo">提交批量库存</button></div>`,true)
 ozSBulkPreview()
}
function ozSBulkPreview(){
 if(!document.getElementById('ozSBM'))return
 const wh=((document.getElementById('ozSBM')||{}).value)||'',raw=String(((document.getElementById('ozSBQ')||{}).value)||'').trim()
 const badQty=!/^\d+$/.test(raw),qty=badQty?0:+raw
 const ps=ozBulkIds().map(ozP).filter(p=>p&&['已上架','审核中'].includes(p.audit))
 const hit=ps.filter(p=>wh in (p.stocks||{})),skip=ps.filter(p=>!(wh in (p.stocks||{})))
 ozMarkErr('ozSBQ',badQty?'库存数量必须为非负整数':'')
 const meta=document.getElementById('ozSBMeta')
 if(meta)meta.innerHTML=`<span>已选 <b>${ps.length}</b> 个</span><span>命中 ${esc(wh)} 仓位 <b>${hit.length}</b> 个</span><span>无该仓位跳过 <b>${skip.length}</b> 个</span>${badQty?'':'<span>写入后 <b>'+esc(wh)+'</b> = <b>'+ozNum(qty)+'</b> 件</span>'}`
 const box=document.getElementById('ozSBPicks')
 if(box)box.innerHTML=hit.map(p=>{const cur=+((p.stocks||{})[wh])||0;return `<span class="${!badQty&&cur===qty?'':'chg'}">${esc(p.offerId)} ${ozNum(cur)} → ${badQty?'?':ozNum(qty)}</span>`}).join('')+skip.map(p=>`<span class="skip">${esc(p.offerId)} · 无 ${esc(wh)} 仓位</span>`).join('')
 const b=document.getElementById('ozSBDo');if(b)b.disabled=badQty||!hit.length
}
// 成本绑定实时校验与预览：单卡（ozCostVal）与批量（ozBCVal）共用毛利率口径
function ozCostLive(){
 if(!document.getElementById('ozCostVal'))return
 const raw=String(document.getElementById('ozCostVal').value||'').trim()
 const p=ozP((document.getElementById('ozOffer')||{}).value)
 const bad=raw===''||!/^\d+(\.\d{1,2})?$/.test(raw)||!(+raw>0)||+raw>99999
 ozMarkErr('ozCostVal',raw===''?'请填写采购成本（CNY）':bad?'采购成本须为大于 0 且不超过 99999 的数字（最多 2 位小数）':'')
 const after=document.getElementById('ozCostAfter'),out=document.getElementById('ozCostMargin')
 const v=bad?0:Math.round(+raw*100)/100
 if(bad){if(out)out.value='—';if(after)after.innerHTML='';return}
 const mg=p?ozCostMargin(p,v):null,old=ozCostOf(p),omg=old?ozCostMargin(p,old):null
 if(out)out.value=mg?('¥'+(mg.cny*(1-mg.rate)-v).toFixed(2)+' · 毛利率 '+ozPct1(mg.pct)):'—'
 if(after)after.innerHTML=mg?`<span>成本 <b>${old?'¥'+old.toFixed(2):'待绑定'} → ¥${v.toFixed(2)}</b></span><span>毛利率 <b class="${mg.pct<0?'danger':''}">${omg?ozPct1(omg.pct)+' → ':''}${ozPct1(mg.pct)}</b></span><span>单件毛利 <b>¥${(mg.cny*(1-mg.rate)-v).toFixed(2)}</b></span>${mg.pct<0?'<span style="color:#b93a2e">毛利为负：成本高于售价折合扣费后收入，请核对</span>':''}`:`<span>售价为 0，无法估算毛利率（商品卡尚未定价）</span>`
}
function ozOlBulkCostModal(){
 const all=(state.ozPick||[]).map(ozP).filter(Boolean)
 if(!all.length)return notify('请先勾选要绑定成本的商品')
 if(roleOf()==='只读')return notify('当前角色仅可查看')
 modal('批量改成本 · '+all.length+' 个商品',
  `<div class="ozDlgMeta" id="ozBCMeta"></div>
   <div class="ozFormGrid">
    <label class="ozFld">统一采购成本（CNY / 单件）<em>必填 · 大于 0 · 覆盖所选商品现有成本</em><input id="ozBCVal" type="number" min="0.01" step="0.01" placeholder="如：68"><span class="ozFldErr"></span></label>
   </div>
   <div class="ozDlgPicks" id="ozBCPicks"></div>
   <div class="ozDlgNote">${icon('ShieldCheck',15)}<span>采购成本是 <b>Tengo 内部经营字段</b>，不调用 Ozon API、不回写平台，只用于在线商品「成本价 · 毛利」与「财务对账 · 利润分析」；批量绑定不会改变审核状态，也不写价格调整记录。毛利率按 售价折合人民币 − 平台费用 13.0% − 采购成本 估算，未扣物流、广告与退货。</span></div>
   <div class="actions">${btn('取消','draftCancel')}<button class="primary" id="ozBCDo" data-act="ozOlBulkCostDo" disabled>确认绑定</button></div>`,true)
 ozOlBulkCostPreview()
}
function ozOlBulkCostPreview(){
 const inp=document.getElementById('ozBCVal');if(!inp)return
 const raw=String(inp.value||'').trim()
 const bad=raw===''||!/^\d+(\.\d{1,2})?$/.test(raw)||!(+raw>0)||+raw>99999
 ozMarkErr('ozBCVal',raw===''?'请填写采购成本（CNY）':bad?'采购成本须为大于 0 且不超过 99999 的数字（最多 2 位小数）':'')
 const ps=(state.ozPick||[]).map(ozP).filter(Boolean),v=bad?0:Math.round(+raw*100)/100
 const meta=document.getElementById('ozBCMeta')
 if(meta)meta.innerHTML=`<span>已选 <b>${ps.length}</b> 个商品</span><span>统一成本 <b>${bad?'—':'¥'+v.toFixed(2)}</b></span>${bad?'':'<span>成本变化 <b>'+ps.filter(p=>ozCostOf(p)!==v).length+'</b> 个</span>'}`
 const box=document.getElementById('ozBCPicks')
 if(box)box.innerHTML=ps.map(p=>{const c=ozCostOf(p),mg=bad?null:ozCostMargin(p,v);return `<span class="${!bad&&c!==v?(mg&&mg.pct<0?'neg':'chg'):''}">${esc(p.offerId)} ${c?'¥'+c.toFixed(2):'待绑定'} → ${bad?'?':'¥'+v.toFixed(2)}${mg?' · 毛利率 '+ozPct1(mg.pct):''}</span>`}).join('')
 const b=document.getElementById('ozBCDo')
 if(b){b.disabled=bad;b.textContent=bad?'确认绑定':'确认绑定（'+ps.length+'）'}
}
// 弹窗表单提交入口
function ozDo(kind,preview=false){
 const val=id=>((document.getElementById(id)||{}).value||'').trim()
 if(kind==='price'){
  const p=ozP(val('ozOffer'));if(!p||!ozInScope(p.shop)||roleOf()==='只读')return
  const price=+val('ozPrice'),old=val('ozOld')===''?0:+val('ozOld'),min=val('ozMin')===''?0:+val('ozMin')
  if(!(price>0)){ozFldErr('ozPrice','售价必须大于 0');return notify('售价必须大于 0')}
  if(old<0){ozFldErr('ozOld','划线价不能为负数');return notify('划线价不能为负数')}
  if(min<0){ozFldErr('ozMin','促销限制不能为负数');return notify('促销限制不能为负数')}
  if(old&&old<price){ozFldErr('ozOld','划线价不能低于售价');return notify('划线价不能低于售价')}
  if(min&&price<min){ozFldErr('ozPrice','售价不能低于促销限制（最低价）'+ozMoney(min));return notify('售价不能低于促销限制（最低价）'+ozMoney(min))}
  const persist=ozCheckpoint([p],true),from=p.price
  p.price=price;p.oldPrice=old;p.minPrice=min;p.updatedAt=nowStr()
  if(from!==price)ozPriceLogAdd(p,from,price,'手动改价')
  if(!persist())return
  dialog.close();notify('已提交改价：'+p.offerId+' → '+ozMoney(p.price)+'（/v1/product/import/prices，同一商品每小时最多 10 次）');ozReturnToVariants();return
 }
 if(kind==='stock'){
  const p=ozP(val('ozOffer'));if(!p||!ozInScope(p.shop)||roleOf()==='只读')return
  const wh=val('ozWh'),rawQty=val('ozQty')
  if(!ozStockWritable(wh))return notify('FBO / FBP 在本演示只读，卖家只能查看，不能通过 API 修改')
  if(!/^\d+$/.test(rawQty)){ozFldErr('ozQty','库存必须为非负整数');return notify('库存必须为非负整数')}
  const qty=+rawQty
  if(!(wh in p.stocks))return notify('该商品没有 '+wh+' 仓的库存槽位')
  if(!Number.isSafeInteger(qty))return notify('库存数量超出范围')
  const persist=ozCheckpoint([p])
  p.stocks[wh]=qty;p.updatedAt=nowStr();if(!persist())return
  dialog.close();notify('已提交库存更新：'+p.offerId+' · '+wh+' = '+qty+'（/v2/products/stocks，本地模拟）');ozReturnToVariants();return
 }
 if(kind==='draftSave'){
  const original=ozDraftById(val('ozDId'));if(!original||!ozInScope(original.shop))return
  const d={...original,...(ozEditSnap?.id===original.id?ozEditSnap:{}),history:[...(original.history||[])]};ozEditTiers=ozTierRead()
  if(ozDraftLocked(d))return notify('发布中或已发布的草稿不可修改')
  if(!Number.isSafeInteger(+val('ozDStock'))||+val('ozDStock')<0)return notify('库存须为非负整数')
  const pending=dialog.querySelectorAll('.tierOptInput[data-pre="oz"]')
  for(const el of pending)if(el.value.trim()){el.focus();return notify('请先按回车添加规格值，或清空未添加的内容')}
  if(ozEditTiers.some(t=>!t.options.length))return notify('请为每个规格添加至少一个值')
  if(ozEditTiers.length&&!ozMatrixReview(true))return
  const price=+val('ozDPrice')||0,old=+val('ozDOld')||0,min=+val('ozDMin')||0
  if([price,old,min].some(v=>v<0))return notify('价格不能为负')
  if(old&&price&&old<price)return notify('划线价不能低于售价')
  if(min&&price<min)return notify('售价不能低于促销限制（最低价）'+ozMoney(min))
  d.name=val('ozDName');d.offerId=val('ozDOffer');d.brand=val('ozDBrand')
  const sel=(document.getElementById('ozDCatSel')||{}).value;if(sel)d.cat=sel
  const attrs={};if(d.cat){const keep=(d.attrs||{});ozCatAttrs(d.cat).forEach(([n],ix)=>{const el=document.getElementById('ozDA_'+ix);attrs[n]=n==='品牌'?d.brand:n==='名称'?d.name:(el?el.value.trim():(keep[n]||''))})}
  d.attrs=attrs
  d.price=price;d.oldPrice=old;d.minPrice=min;d.stock=Math.round(+val('ozDStock')||0)
  d.warehouseId=val('ozDWh')||d.warehouseId;if(!ozStockWritable(ozDraftWh(d)?.kind))d.stock=0;d.weight=+val('ozDWeight')||0;d.dim={l:+val('ozDL')||0,w:+val('ozDW')||0,h:+val('ozDH')||0}
  d.images=[...ozEditImgs]
  d.desc=val('ozDDesc');d.sizeChartTplId=ozCatNeedsSizeChart(d.cat)?(val('ozDSc')||''):'';d.skuName='';d.tier=ozEditTiers.map(t=>({name:t.name,options:[...t.options]}))
  const tnames=d.tier.map(t=>t.name)
  d.skus=ozEditTiers.length?ozSkuRead().map(x=>({...x,variantAttrs:Object.fromEntries(tnames.map((n,i)=>[n,(x.tiers||[])[i]||'']))})):[]
  d.groupMode=d.skus.length?val('ozVMode')||'create':'solo'
  if(d.groupMode!=='create')d.anchorOffer=''
  ozPlanRefresh()
  d.model=d.groupMode==='solo'?'':d.groupMode==='join'?val('ozVTarget'):val('ozDModel')||d.offerId||d.id
  if(ozEditTiers.length&&!d.skus.length)return notify('请先生成规格组合')
  if(d.groupMode==='join'&&!d.skus.length)return notify('请先添加目标组规格')
  // 多 SKU（共用商品卡）：类目必须有变体特征、规格名必须来自类目变体特征、型号名称必填，否则不保存
  if(d.skus.length){
   const va=ozCatVariantAttrs(d.cat)
   if(!va.length){return notify('「'+(d.cat||'未选类目')+'」没有平台预设的变体特征，不能开启商品规格 / 合并为一张商品卡')}
   const bad=d.tier.find(t=>!t.name||!va.includes(t.name))
   if(bad){return notify('请从类目变体特征（'+va.join(' / ')+'）中选择规格名称')}
   if(d.groupMode!=='solo'&&!String(d.model||'').trim()){return notify('请填写「型号名称（合并为一张卡片）」：同店同类目同品牌且型号完全一致的变体才会合并为一张商品卡')}
  }
  if(d.skus.length){
   const issue=ozMatrixIssue(d);if(issue)return notify(issue)
   if(!ozStockWritable(ozDraftWh(d)?.kind))d.skus.forEach(x=>x.stock=0)
   d.stock=ozOfferRows(d).reduce((n,x)=>n+x.stock,0)
  }
  if(d.stock<0)return notify('库存不能为负')
  if(d.pubState==='发布失败'){d.pubState='';d.failReason='';d.taskId=null}
  d.updatedAt=nowStr().slice(5,16);const errs=ozDraftErrors(d)
  const snapshot={...original,history:[...(original.history||[])]}
  ozDraftHistory(d,errs.length?'保存草稿（仍待完善 '+errs.length+' 项）':'保存草稿，校验通过待发布')
  Object.assign(original,d);if(!ozSave()){ozRestorePublish(original,snapshot);return notify('本地保存失败，请重试')}
  ozEditSkusId='';dialog.close();ozEditImgsId='';ozEditSnap=null;ozCatPick={open:false,l1:null};if(preview){render();return ozDraftPublishModal(d.id)}notify(errs.length?'已保存草稿：仍待完善 '+errs.length+' 项（'+errs[0].label+'）':'已保存草稿：校验通过，可以发布');render();return
 }
 if(kind==='draftBpPrice'){
  const pl=ozDraftBpPricePlan()
  const bad=pl.rows.find(r=>r.bad)
  if(bad){ozFldErr('ozBPval',bad.why);return notify(bad.why)}
  if(pl.raw===''||!Number.isFinite(pl.v)){ozFldErr('ozBPval','请填写调价数值');return notify('请填写调价数值')}
  if(!pl.ok.length)return notify('所选草稿均不可改价：'+pl.rows.slice(0,3).map(r=>r.dr.id+'（'+r.why+'）').join('、'))
  if(!ozVCommit(()=>pl.ok.forEach(({dr,from,to,prices})=>{
   ozOfferRows(dr).forEach((row,i)=>{row.price=prices[i]})
   dr.price=Math.min(...prices);dr.updatedAt=nowStr().slice(5,16)
   ozDraftHistory(dr,'批量改价：'+from+' → '+to)
  }),true))return
  state.ozDpick=pl.rows.filter(r=>!r.ok).map(r=>r.dr.id)
  dialog.close();notify('已调整 '+pl.ok.length+' 份草稿的启用货号，跳过 '+state.ozDpick.length+' 份');render();return
 }
 if(kind==='draftBpStock'){
  const pl=ozDraftBpStockPlan()
  if(pl.raw===''||!Number.isFinite(pl.qty)){ozFldErr('ozBSqty','库存必须为非负整数');return notify('库存必须为非负整数')}
  if(!pl.ok.length)return notify('所选草稿里没有可改库存的项：'+pl.rows.slice(0,3).map(r=>r.dr.id+'（'+r.why+'）').join('、'))
  const qty=pl.qty
  if(!ozVCommit(()=>pl.ok.forEach(({dr})=>{
   const from=dr.stock,rows=ozOfferRows(dr)
   rows.forEach(row=>row.stock=qty)
   dr.stock=rows.length*qty;dr.updatedAt=nowStr().slice(5,16)
   ozDraftHistory(dr,'批量改库存：'+from+' → '+dr.stock+'（'+rows.length+' 个货号，每个 '+qty+' 件）')
  }),true))return
  state.ozDpick=pl.rows.filter(r=>!r.ok).map(r=>r.dr.id)
  dialog.close();notify('已调整 '+pl.ok.length+' 份草稿，每个启用货号 '+qty+' 件，跳过 '+state.ozDpick.length+' 份');render();return
 }
 if(kind==='olBulkPrice'){
  const st=ozBulkPriceState()
  if(!st.rows.length){ozBulkPricePreview();return notify('所选商品里没有可改价的商品')}
  if(st.fmtBad){ozBulkPricePreview();return notify(st.e.val||st.e.old||st.e.min||'请修正标红字段')}
  if(!st.ok.length){ozBulkPricePreview();return notify('没有可改价的商品：'+st.bad.slice(0,3).map(r=>r.p.offerId+'（'+r.why+'）').join('、')+(st.bad.length>3?' 等':''))}
  if(roleOf()==='只读'||st.ok.some(x=>!ozInScope(x.p.shop)))return notify('请核对店铺范围')
  const persist=ozCheckpoint(st.ok.map(x=>x.p),true)
  let chg=0
  st.ok.forEach(r=>{const p=r.p;if(r.np!==p.price){ozPriceLogAdd(p,p.price,r.np,'批量改价');p.price=r.np;chg++}p.oldPrice=r.no;p.minPrice=r.nm;p.updatedAt=nowStr()})
  if(!persist())return
  const done=new Set(st.ok.map(r=>ozPk(r.p)));if(!ozVFormIds())state.ozPick=(state.ozPick||[]).filter(id=>!done.has(id))
  dialog.close();notify('已批量改价 '+st.ok.length+' 个商品（'+chg+' 个售价变化，/v1/product/import/prices）'+(st.bad.length?'；跳过 '+st.bad.length+' 个（已保留勾选）：'+st.bad.slice(0,3).map(r=>r.p.offerId+'（'+r.why+'）').join('、')+(st.bad.length>3?' 等':''):''));ozReturnToVariants(done);return
 }
 if(kind==='cost'){
  const p=ozP(val('ozOffer'));if(!p||!ozInScope(p.shop)||roleOf()==='只读')return
  const raw=val('ozCostVal')
  if(!/^\d+(\.\d{1,2})?$/.test(raw)||!(+raw>0)||+raw>99999){ozFldErr('ozCostVal','采购成本须为大于 0 且不超过 99999 的数字（CNY，最多 2 位小数）');return notify('采购成本须为大于 0 且不超过 99999 的数字（CNY，最多 2 位小数）')}
  const cost=Math.round(+raw*100)/100,from=ozCostOf(p)
  if(from===cost){dialog.close();return notify('成本价未修改')}
  const persist=ozCheckpoint([p]),log=ozDb.costLog=ozDb.costLog||[],rec={at:nowStr().slice(5,16),shop:p.shop,offerId:p.offerId,from,to:cost,by:state.user}
  Object.assign(p,{cost,costSrc:'user',costAt:rec.at,costBy:state.user})
  log.unshift(rec);if(log.length>200)log.length=200
  if(!persist()){const ix=log.indexOf(rec);if(ix>=0)log.splice(ix,1);return}
  dialog.close();notify('已保存成本价：'+p.offerId+' '+(from?'¥'+from.toFixed(2):'待绑定')+' → ¥'+cost.toFixed(2)+'（Tengo 内部字段，不写 Ozon；毛利率与利润分析已更新）');render();return
 }
 if(kind==='olBulkCost'){
  const ps=(state.ozPick||[]).map(ozP).filter(Boolean)
  if(!ps.length)return notify('请先勾选要绑定成本的商品')
  if(roleOf()==='只读'||ps.some(p=>!ozInScope(p.shop)))return notify('请核对权限与店铺范围')
  const raw=val('ozBCVal')
  if(!/^\d+(\.\d{1,2})?$/.test(raw)||!(+raw>0)||+raw>99999){ozFldErr('ozBCVal','采购成本须为大于 0 且不超过 99999 的数字（CNY，最多 2 位小数）');return notify('采购成本须为大于 0 且不超过 99999 的数字（CNY，最多 2 位小数）')}
  const cost=Math.round(+raw*100)/100,persist=ozCheckpoint(ps),at=nowStr().slice(5,16),log=ozDb.costLog=ozDb.costLog||[],added=[]
  ps.forEach(p=>{const from=ozCostOf(p);if(from===cost)return;Object.assign(p,{cost,costSrc:'user',costAt:at,costBy:state.user});const rec={at,shop:p.shop,offerId:p.offerId,from,to:cost,by:state.user};log.unshift(rec);added.push(rec)})
  if(log.length>200)log.length=200
  if(!persist()){added.forEach(r=>{const ix=log.indexOf(r);if(ix>=0)log.splice(ix,1)});return}
  state.ozPick=[];dialog.close();notify('已为 '+ps.length+' 个商品绑定采购成本 ¥'+cost.toFixed(2)+'（Tengo 内部字段，不写 Ozon；其中 '+added.length+' 个成本变化，已同步在线商品毛利与利润分析）');render();return
 }
 if(kind==='stockbulk'){
  const mode=val('ozSBM'),rawQty=val('ozSBQ')
  if(!/^\d+$/.test(rawQty)){ozSBulkPreview();return notify('库存必须为非负整数')}
  const qty=+rawQty
  if(!ozStockWritable(mode))return notify('FBO / FBP 在本演示只读，不可批量修改')
  if(roleOf()==='只读'||!Number.isSafeInteger(qty))return notify('请检查权限与数量')
  const targets=ozBulkIds().map(ozP).filter(Boolean)
  if(targets.some(p=>!ozInScope(p.shop)))return notify('店铺范围已变化')
  const persist=ozCheckpoint(targets)
  const hit=[],skip=[]
  ;ozBulkIds().forEach(id=>{const p=ozP(id);if(!p||!['已上架','审核中'].includes(p.audit)||!(mode in (p.stocks||{}))){const q=ozP(id);if(q)skip.push(q.offerId);return}const from=+((p.stocks||{})[mode])||0;p.stocks[mode]=qty;p.updatedAt=nowStr();hit.push({id,from})})
  if(!hit.length){ozSBulkPreview();return notify('所选商品都没有 '+mode+' 仓位')}
  if(!persist())return
  const done=new Set(hit.map(h=>h.id));if(!ozVFormIds())state.ozPick=(state.ozPick||[]).filter(id=>!done.has(id));dialog.close();notify('已批量更新 '+hit.length+' 个商品的 '+mode+' 仓位库存为 '+qty+'（/v2/products/stocks，'+hit.slice(0,3).map(h=>h.from+' → '+qty).join('、')+(hit.length>3?' 等':'')+'）'+(skip.length?'；跳过 '+skip.length+' 个无该仓位或状态不可改的商品（已保留勾选）：'+skip.slice(0,3).join('、')+(skip.length>3?' 等':''):''));ozReturnToVariants(done);return
 }
 if(kind==='whcutoff'){
  const w=ozWarehouses.find(x=>x.id===val('ozWId'));if(!w)return
  if(!['FBS','rFBS'].includes(w.kind))return notify('只有 FBS / rFBS 卖家仓能设置截单时间')
  const t=val('ozWTime');if(!/^\d{2}:\d{2}$/.test(t))return notify('请填写 HH:MM 格式的截单时间')
  w.cutoff=t;ozSave();dialog.close();notify('已更新仓库截单时间：'+w.name+' → '+t+' 截单（截单后 6 小时内交件；/v1/warehouse/fbs/first-mile/update，接入前按官方文档核对）');return render()
 }
 if(kind==='retaccept'){
  const r=ozDb.returns.find(x=>x.id===val('ozRetId'));if(!ozCanDecide(r))return notify('当前退货不可决策')
  r.status='等待寄回';r.note='接受退货 · '+(val('ozRetNote')||'等待买家寄回');ozSave();dialog.close();notify('已接受退货 '+r.id+'，等待买家寄回');render();return
 }
 if(kind==='retrefuse'){
  const r=ozDb.returns.find(x=>x.id===val('ozRetId'));if(!ozCanDecide(r))return notify('当前退货不可决策')
  const why=val('ozRetWhy');if(!why)return notify('请选择拒绝原因')
  r.status='已拒绝';r.note='拒绝原因：'+why;ozSave();dialog.close();notify('已拒绝退货 '+r.id+'');render();return
 }
 if(kind==='reject'){
  const p=ozJobs().find(x=>x.no===val('ozNo'));if(!p||ozNextJob(p)!=='ozApprove')return
  const why=val('ozRejWhy');if(!why)return notify('请选择拒绝原因')
  p.status='cancelled';p.cancelReason='卖家拒绝（'+why+'）';p.sellerFault=true;ozSave();dialog.close();notify('已拒绝货件 '+p.no+'');render();return
 }

}

// 读写动作分派（data-act 以 oz 开头）
function ozonAct(d,b){
 if(d.variant&&['ozPrice','ozStock'].includes(d.act))return ozVRunBulk([d.key],()=>ozonAct({act:d.act,key:d.key}))
 if(d.act?.startsWith('ozFin'))return ozFinAct(d)
 if(d.act?.startsWith('ozCs'))return ozCsAct(d)
 const k=d.key||''
 if(d.act?.startsWith('ozBox'))return ozBoxAct(d.act,k)
 if(d.act?.startsWith('ozV')&&ozVariantAct(d))return
 if(ozPubAct(d))return
 if(ozTplAct(d))return
 if(ozAutoAct(d))return
 if(ozAdAct(d))return
 if(ozMktAct(d))return
 if(d.act==='ozPg'){state.ozPg=+k||1;return render()}
 if(d.act==='ozFulPg'){state['ozFpg_'+d.pg]=+k||1;return render()}
 if(d.act==='ozFilter'){state[d.f]=state[d.f]===k?'':k;state.ozPg=1;if(['ozAu','ozPIdx','ozStkF'].includes(d.f)&&(state.ozPick||[]).length){state.ozPick=[];notify('已切换筛选条件，原勾选已清空')}return render()}
 if(d.act==='ozSort'){state[d.f]=k;state.ozPg=1;return render()}
 if(d.act==='ozOv'){if(state.ozOv===k)return;state.ozOv=k;state.ozQ='';state.ozPg=1;state.ozAu='';state.ozPIdx='';state.ozStkF='';state.ozPfSort='';state.ozPick=[];return render()}
 // 共用商品卡：列表视角切换（只读白名单）、展开变体（只读白名单）、合并 / 拆分 / 撤销（写操作，只读被拦截）
 if(d.act==='ozGrpMode'){if(state.ozGrpMode===k)return;state.ozGrpMode=k;state.ozGrpExp=[];state.ozPg=1;state.ozPick=[];return render()}
 if(d.act==='ozGrpToggle'){const s=new Set(state.ozGrpExp||[]);s.has(k)?s.delete(k):s.add(k);state.ozGrpExp=[...s];return render()}
 if(d.act==='ozCardMerge')return ozCardMergeModal(k)
 if(d.act==='ozCardMergeDo')return ozCardMergeApply()
 if(d.act==='ozCardSplit')return ozCardSplitModal(k)
 if(d.act==='ozCardSplitDo')return ozCardSplitApply()
 if(d.act==='ozCardUndo')return ozCardUndo(k)
 if(d.act==='ozDupMerge'){
  let s='';try{s=decodeURIComponent(k)}catch(_){s=k}
  const [sh,cat,nm]=s.split('|'),g=ozDupGroups(ozDb.products.filter(p=>ozInScope(p.shop))).find(x=>x[0].shop===+sh&&x[0].cat===cat&&ozNormName(x[0].name)===nm)
  if(!g||g.length<2)return notify('疑似重复商品卡已不存在')
  return ozCardMergeModal(ozPk(g[0]),g.slice(1).map(ozPk))
 }
 if(d.act==='ozDetail'){
  const kind=d.kind
  if(kind==='posting')return ozPostingModal(k)
  if(kind==='product')return ozProductModal(k)
  if(kind==='return')return ozReturnModal(k)
  if(kind==='supply')return ozSupplyModal(k)
  if(kind==='campaign')return ozCampaignModal(k)
  if(kind==='draft')return ozDraftDetailModal(k)
  if(kind==='payout')return ozPayoutModal(k)
  if(kind==='postingStat')return ozPostingStatModal()
  if(kind==='warehouse')return ozWarehouseModal(k)
  if(kind==='accrual')return ozAccrualModal(k)
  if(kind==='recon')return ozReconModal(k)
  if(kind==='adstrategy')return ozAdStrategyModal(k)
  return
 }
 // —— 采集箱动作 ——
 if(d.act==='ozDNew')return ozDraftNewModal()
 if(d.act==='ozDNewDo'){
  const g=i=>((document.getElementById(i)||{}).value||'').trim()
  const si=+g('ozDNShop'),shop=ozScoped().find(s=>s.i===si),name=g('ozDNName'),offerId=g('ozDNOffer'),cat=g('ozDNCat')
  if(!shop){ozFldErr('ozDNShop','请选择已授权店铺');return notify('请选择已授权店铺')}
  if(!name){ozFldErr('ozDNName','请填写商品名称');return notify('请填写商品名称')}
  if(!offerId){ozFldErr('ozDNOffer','请填写卖家货号 offer_id');return notify('请填写卖家货号 offer_id')}
  if(!ozOfferValid(offerId)){ozFldErr('ozDNOffer','offer_id 只能由字母 / 数字 / _ - . 组成，1–50 位');return notify('offer_id 只能由字母 / 数字 / _ - . 组成，1–50 位')}
  if(ozOfferTaken(si,offerId,null)){ozFldErr('ozDNOffer','该店铺内已存在 offer_id '+offerId+'（草稿或商品卡），请换一个');return notify('该店铺内已存在 offer_id '+offerId+'，请换一个')}
  if(cat&&!ozCategoryAttr.some(c=>c.cat===cat)){ozFldErr('ozDNCat','未登记的类目');return notify('未登记的类目')}
  const now=nowStr().slice(5,16),id='OD-'+(++ozDb.seq.draft)
  ozDb.drafts.unshift({id,shop:si,offerId,name,cat,brand:cat?'Нет бренда':'',attrs:cat?{'名称':name}:{},images:[],price:0,oldPrice:0,minPrice:0,warehouseId:(ozWarehouses.find(w=>w.shop===si)||{}).id||'',stock:0,weight:.3,dim:{l:0,w:0,h:0},sourceProduct:null,source:{type:'手工新建'},claimedBy:state.user,claimedAt:now,assignee:state.user,taskId:null,pubState:'',failReason:'',productOfferId:'',createdAt:now,updatedAt:now,history:[[now,'手工新建草稿（'+ozShop(si).name+' · offer_id '+offerId+'）']]})
  if(!ozSave()){ozDb.drafts.shift();ozDb.seq.draft--;return notify('未能保存草稿，请重试')}
  ozEditImgsId='';ozEditSkusId='';ozEditSnap=null;ozCatPick={open:false,l1:null};render();return ozDraftEditModal(id)
 }
 if(d.act==='ozDEdit'){const draft=ozDraftById(k);if(draft&&ozDraftLocked(draft))return ozTaskDetailModal(draft.taskId);ozEditImgsId='';ozEditSkusId='';ozEditSnap=null;ozCatPick={open:false,l1:null};return ozDraftEditModal(k)}
 if(d.act==='ozDSave'||d.act==='ozDReview')return ozDo('draftSave',d.act==='ozDReview')
 if(d.act==='ozCatOpen'||d.act==='ozCatL1'||d.act==='ozCatClose'){
  const dr=ozDraftById(k);if(!dr)return
  ozEditSkus=ozSkuRead();ozEditTiers=ozTierRead()
  ozEditSnap=ozDraftFormSnap(dr)
  if(d.act==='ozCatOpen'){const rec=ozCategoryAttr.find(c=>c.cat===ozEditSnap.cat);ozCatPick={open:!ozCatPick.open,l1:rec?rec.cat.split(' / ')[0]:null}}
  else if(d.act==='ozCatL1'){ozCatPick={open:true,l1:d.l1||k}}
  else ozCatPick={...ozCatPick,open:false}
  return ozDraftEditModal(dr.id)
 }
 if(d.act==='ozOECatOpen'||d.act==='ozOECatL1'||d.act==='ozOECatClose'){
  const p=ozP(k);if(!p)return
  state.ozOESnap=ozOnlineEditSnap()
  if(d.act==='ozOECatOpen'){const cat=state.ozOECat||p.cat,rec=ozCategoryAttr.find(c=>c.cat===cat);state.ozOECatOpen=!state.ozOECatOpen;state.ozOECatL1=rec?rec.cat.split(' / ')[0]:null}
  else if(d.act==='ozOECatL1'){state.ozOECatOpen=true;state.ozOECatL1=d.l1||k}
  else state.ozOECatOpen=false
  return ozOnlineEditModal(k)
 }
 if(d.act==='ozDCatPick'||d.act==='ozOECatPick'){
  const sel=d.cat
  if(!sel||!ozCategoryAttr.some(c=>c.cat===sel))return notify('未登记的类目：'+(sel||'—'))
  if(d.act==='ozOECatPick'){
  const p=ozP(k);if(!p)return
  const cur=state.ozOECat||p.cat,snap=ozOnlineEditSnap()
  if(sel!==cur)snap.attrs={}
  state.ozOESnap=snap;state.ozOECat=sel;state.ozOECatOpen=false;return ozOnlineEditModal(k)
 }
  const dr=ozDraftById(k);if(!dr)return
  const snap=ozDraftFormSnap(dr),changed=sel!==snap.cat
  ozEditSkus=ozSkuRead();ozEditTiers=ozTierRead()
  if(changed){
   const va=ozCatVariantAttrs(sel)
   const clear=!va.length||ozEditTiers.some(t=>!va.includes(t.name))
   if(snap.cat&&!confirm('切换类目会重置公共属性、型号关联和尺码表。'+(clear?'不适用的规格和组合也会清除。':'保留兼容规格，请核对字典值。')+'保存后生效，继续？'))return
   Object.assign(snap,{cat:sel,attrs:{名称:snap.name,品牌:snap.brand},anchorOffer:'',model:'',groupMode:'create',sizeChartTplId:''})
   if(clear){ozEditTiers=[];ozEditSkus=[]}
  }
  ozEditSnap={...snap,tier:ozEditTiers,skus:ozEditSkus};ozCatPick={open:false,l1:null}
  return ozDraftEditModal(dr.id)
 }
 if(d.act==='ozDTierAdd'){
  ozEditSkus=ozSkuRead();ozEditTiers=ozTierRead()
  if(ozEditTiers.length>=ozEditVariantNames().length)return notify('已使用全部可选维度')
  const va=ozEditVariantNames()
  if(!va.length)return notify('当前类目没有平台预设的变体特征，不能开启商品规格（因此也不能合并为一张商品卡）')
  const used=ozEditTiers.map(t=>t.name)
  ozEditTiers.push({name:va.find(n=>!used.includes(n))||'',options:[]});return ozSkuRefresh()
 }
 if(['ozDTierDel','ozDTierClear','ozDTierOptDel'].includes(d.act)&&ozEditSkus.length&&!confirm('移除规格会删除关联组合，继续？'))return
 if(d.act==='ozDTierDel'){
  ozEditSkus=ozSkuRead();ozEditTiers=ozTierRead();ozEditTiers.splice(+k,1)
  if(!ozEditTiers.length)ozEditSkus=[];else ozSkuGen()
  return ozSkuRefresh()
 }
 if(d.act==='ozDTierClear'){
  const mode=document.getElementById('ozVMode')
  if(mode){mode.value='create';mode.dispatchEvent(new Event('change',{bubbles:true}))}
  ozEditSkus=[];ozEditTiers=[];return ozSkuRefresh()}
 if(d.act==='ozDTierOptAdd'){
  ozEditSkus=ozSkuRead();ozEditTiers=ozTierRead();const i=+d.key,t=ozEditTiers[i]
  const inp=document.querySelector('.tierOptInput[data-ti="'+i+'"][data-pre="oz"]'),vals=String((inp&&inp.value)||'').split(/[,，]/).map(x=>x.trim()).filter(Boolean)
  if(!t)return
  if(!vals.length)return notify('请输入规格值，如 黑色')
  const count=new Set([...t.options,...vals]).size*ozEditTiers.reduce((n,x)=>n*(x===t?1:Math.max(1,x.options.length)),1)
  if(count>1500)return notify('预计 '+count+' 个组合，超过本地编辑上限 1500，请拆分草稿')
  vals.forEach(v=>{if(!t.options.includes(v))t.options.push(v)})

  if(ozSkuGen())ozSkuRefresh();else{ozSkuRefresh();const ni=document.getElementById('ozTierName_'+i);if(ni)ni.focus()}
  return
 }
 if(d.act==='ozDTierOptDel'){
  ozEditSkus=ozSkuRead();ozEditTiers=ozTierRead();const [i,j]=String(k).split(':').map(Number),t=ozEditTiers[i]
  if(!t)return
  t.options.splice(j,1)
  if(ozEditTiers.every(x=>x.options.length))ozSkuGen();else ozEditSkus=[]
  return ozSkuRefresh()
 }
 if(d.act==='ozDSkuGen'){
  ozEditSkus=ozSkuRead();ozEditTiers=ozTierRead()
  if(!ozSkuGen())return notify('请先填写规格名并至少添加 1 个规格值')
  return ozSkuRefresh()
 }

 if(d.act==='ozDDescPreview'){
  const pv=document.getElementById('ozDDescPrev');if(!pv)return
  const ta=document.getElementById('ozDDesc'),b=document.getElementById('ozDDescPrevBtn')
  pv.hidden=!pv.hidden;if(!pv.hidden)pv.innerHTML=String((ta&&ta.value)||'').trim()?ozDescHtml(ta.value):'<span class="muted">暂无内容</span>'
  if(b)b.textContent=pv.hidden?'预览渲染效果':'收起预览'
  return
 }
 if(d.act==='ozDDelete')return ozDraftDeleteModal(k)
 if(d.act==='ozDDeleteDo'){
  const dr=ozDraftById(k);if(!dr||!ozInScope(dr.shop))return
  if(ozDraftLocked(dr))return notify('「'+ozDraftState(dr)+'」草稿不可删除')
  if(!ozVCommit(()=>{ozDb.drafts=ozDb.drafts.filter(x=>x.id!==k)},true))return
  state.ozDpick=(state.ozDpick||[]).filter(x=>x!==k)
  dialog.close();notify('已删除采集箱草稿 '+k+'（「'+ozDraftName(dr)+'」）');return render()
 }
 if(d.act==='ozOEImgDel'){ozOEImgs.splice(+k,1);return ozOEImgsRefresh()}
 if(d.act==='ozOEImgMain'){const i=+k;if(i>0){ozOEImgs.unshift(ozOEImgs.splice(i,1)[0]);ozOEImgsRefresh()}return}
 if(d.act==='ozDImgDel'){ozEditImgs.splice(+k,1);return ozDraftImgsRefresh()}
 if(d.act==='ozDImgMain'){const i=+k;if(i>0){ozEditImgs.unshift(ozEditImgs.splice(i,1)[0]);ozDraftImgsRefresh()}return}
 if(d.act==='ozDMore')return ozDraftMoreModal(k)
 if(d.act==='ozDRepub')return ozDRepublishModal(k)
 if(d.act==='ozDRepubDo')return ozBoxPlan(k,true)
 if(d.act==='ozDSource')return ozDraftSourceModal(k)
 if(d.act==='ozDCopy')return ozDraftCopyModal(k)
 if(d.act==='ozDCopyDo')return ozDraftCopyDo(k)
 if(d.act==='ozDClearPick'){state.ozDpick=[];return render()}
 if(d.act==='ozDBatchPrice')return ozDraftBpPriceModal()
 if(d.act==='ozDBatchPriceDo')return ozDo('draftBpPrice')
 if(d.act==='ozDBatchStock')return ozDraftBpStockModal()
 if(d.act==='ozDBatchStockDo')return ozDo('draftBpStock')
 if(d.act==='ozDBatchExport'){
  const sel=ozBoxPicked();if(!sel.length)return
  const escCsv=v=>'"'+String(v??'').replace(/"/g,'""')+'"'
  const head=['草稿ID','商品名称','状态','店铺','Client-Id','offer_id','Ozon类目','售价₽','划线价₽','最低价₽','库存','发货仓','认领人','负责人','发布任务','失败原因','来源','创建时间','更新时间']
  const lines=[head.map(escCsv).join(',')].concat(sel.map(dr=>[dr.id,dr.name||'',ozDraftState(dr),ozShop(dr.shop).name,ozShop(dr.shop).clientId,dr.offerId||'',dr.cat||'',dr.price||0,dr.oldPrice||0,dr.minPrice||0,dr.stock||0,(ozWarehouses.find(w=>w.id===dr.warehouseId)||{}).name||'',ozMember(dr.claimedBy).name||'',ozMember(dr.assignee).name||'',dr.taskId||'',dr.failReason||'',(dr.source||{}).type||'',dr.createdAt||'',dr.updatedAt||''].map(escCsv).join(',')))
  try{const blob=new Blob(['\ufeff'+lines.join('\n')],{type:'text/csv;charset=utf-8'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='ozon_采集箱草稿_'+new Date().toISOString().slice(0,10)+'.csv';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);notify('已导出 '+sel.length+' 条 Ozon 采集箱草稿为 CSV')}catch(_){notify('导出失败：浏览器不支持 Blob 下载')}
  return
 }
 if(d.act==='ozDBatchDel')return ozDraftBpDeleteModal()
 if(d.act==='ozDBatchDelDo'){
  const ids=ozBoxPicked().filter(dr=>ozBoxRules(dr).edit).map(dr=>dr.id)
  if(!ids.length)return notify('所选草稿均为「发布中 / 部分成功 / 已发布」，不可删除')
  const lockN=(state.ozDpick||[]).length-ids.length
  if(!ozVCommit(()=>{ozDb.drafts=ozDb.drafts.filter(x=>!ids.includes(x.id))},true))return
  state.ozDpick=state.ozDpick.filter(id=>!ids.includes(id));dialog.close()
  notify('已删除 '+ids.length+' 份采集箱草稿'+(lockN?'；跳过 '+lockN+' 份锁定状态草稿':''));return render()
 }
 if(d.act==='ozDBatchPub')return ozDraftBpPubModal()
 if(d.act==='ozDBatchPubDo'){
  const pickedAll=ozBoxPicked()
  const drs=pickedAll.filter(dr=>ozBoxRules(dr).publish),skipN=pickedAll.length-drs.length
  if(!drs.length)return notify('所选草稿里没有「待发布」项（编辑中请先编辑商品并通过预检，发布中 / 已发布不可重复发布）')
  const ids=ozPubSubmit(drs)
  if(!ids.length)return notify('未提交任何任务，请重新检查草稿')
  state.ozDpick=pickedAll.filter(dr=>!ids.includes(dr.taskId)).map(dr=>dr.id);dialog.close();notify('已提交 '+ids.length+' 条发布任务：'+ids.slice(0,6).join('、')+(ids.length>6?' 等':'')+(skipN?'；跳过 '+skipN+' 份非「待发布」草稿':'')+'，到「发布记录」查看结果');return render()
 }
 if(d.act==='ozDPublish')return ozDraftPublishModal(k)
 if(d.act==='ozDPublishDo'){
  const dr=ozDraftById(k);if(!dr||!ozInScope(dr.shop)||!ozBoxRules(dr).publish)return notify('仅可提交当前范围内预检通过的待发布草稿')
  const ids=ozPubSubmit([dr]);if(!ids.length)return notify('草稿不可重复提交或已超出当前范围')
  dialog.close();render();notify('发布已提交，可在发布记录中继续查看')
  const task=ozTaskById(ids[0])
  if(task.results)ozSkuModal(task)
  return
 }
 if(d.act==='ozClaimDo'){
  const pi=+k,p=products[pi];if(!p)return
  const picks=[...dialog.querySelectorAll('input[name=ozClaimShop]:checked')].map(x=>+x.value)
  if(!picks.length)return notify('请至少勾选 1 家 Ozon 店铺')
  const now=nowStr().slice(5,16),cat=OZ_CAT_MAP[p.category]||''
  const rub=Math.max(10,Math.round((+p.gprice||0)/0.075/10)*10),ids=[]
  picks.forEach(si=>{
   const shop=ozonShops().find(s=>s.i===si);if(!shop)return
   const id='OD-'+(++ozDb.seq.draft),wh=(ozWarehouses.find(w=>w.shop===si)||{}).id||''
   ozDb.drafts.unshift({id,shop:si,offerId:'OZP-'+String((+p.i||0)+1).padStart(3,'0'),name:p.name,cat,brand:'',attrs:cat?{'名称':p.name}:{},images:p.cover?[p.cover]:[],price:rub,oldPrice:Math.round(rub*1.3/10)*10,minPrice:Math.round(rub*.85/10)*10,warehouseId:wh,stock:0,weight:.3,dim:{l:10,w:10,h:6},sourceProduct:pi,source:{type:'公共采集',productId:pi,platform:p.platform||'',url:p.sourceUrl||'',cost:p.cost},claimedBy:state.user,claimedAt:now,assignee:state.user,taskId:null,pubState:'',failReason:'',productOfferId:'',createdAt:now,updatedAt:now,history:[[now,'从公共素材库认领至 '+shop.name+'，创建草稿']]})
   ids.push(id)
  })
  ozSave();dialog.close();notify('已认领 '+ids.length+' 家 Ozon 店铺：'+ids.join('、')+'，进入采集箱编辑完善');state.ozDs='';state.ozDpick=[];return go('ozon/商品管理/采集箱')
 }
 if(d.act==='ozPAdopt'){
  const p=ozP(k);if(!p)return
  const sug=ozSuggestPrice(p);if(!sug)return notify('该商品价格指数已有利或暂无指数，无需调价')
  const diff=sug-p.price,rate=Math.abs(diff/p.price*100).toFixed(1)
  modal('采纳建议价 · '+esc(p.name),`${ozProdHero(p)}
   <div class="ozDlgMeta"><span>现价 <b>${ozMoney(p.price)}</b></span><span>建议价 <b class="ozOlBlue">${ozMoney(sug)}</b></span><span>${diff<0?'降价':'提价'} <b>${ozMoney(Math.abs(diff))}</b>（${rate}%）</span><span>价格指数 ${ozIdxTag(p.idx)}</span></div>
   ${ozSuggestFloored(p)?`<div class="ozDlgNote warn">${icon('TriangleAlert',15)}<span>按「售价 ÷ 指数」计算的建议价为 ${ozMoney(ozSuggestRaw(p))}，低于促销限制 ${ozMoney(p.minPrice)}，已按最低价兜底。</span></div>`:''}
   <div class="ozDlgNote">${icon('ShieldCheck',15)}<span>提交走 <code>/v1/product/import/prices</code>，写入价格调整记录；同一商品每小时最多 10 次。</span></div>
   <div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="ozPAdoptDo" data-key="${esc(ozPk(p))}">确认采纳（${ozMoney(sug)}）</button></div>`,true);return
 }
 if(d.act==='ozPAdoptDo'){
  const p=ozP(k);if(!p)return
  const sug=ozSuggestPrice(p);if(!sug){dialog.close();return notify('该商品价格指数已有利或暂无指数，无需调价')}
  const from=p.price;p.price=sug;p.updatedAt=nowStr();ozPriceLogAdd(p,from,sug,'采纳建议价');ozSave();dialog.close();notify('已按建议价调价：'+p.offerId+' '+ozMoney(from)+' → '+ozMoney(sug)+'（/v1/product/import/prices）');return render()
 }
 if(d.act==='ozOlBulkPrice'){
  const all=ozBulkIds().map(ozP).filter(Boolean),ps=all.filter(p=>['已上架','审核中','被拒'].includes(p.audit)),skip=all.length-ps.length
  if(!ps.length)return notify('所选商品里没有可改价的商品（已上架 / 审核中 / 被拒）')
  modal('批量改价 · '+ps.length+' 个商品',
   `<div class="ozDlgMeta" id="ozBPMeta"></div>
   <div class="ozFormGrid">
    <label class="ozFld">调价方式<select id="ozBPMode"><option value="fixed">统一售价（₽）</option><option value="pct">按比例调整（%）</option></select></label>
    <label class="ozFld">数值 <em id="ozBPValUnit">₽ · 统一定价（取整到 1 ₽）</em><input id="ozBPVal" type="number" step="0.01" placeholder="如：1990"><span class="ozFldErr"></span></label>
    <label class="ozFld">划线价（留空不改）<em>填 0 表示清除</em><input id="ozBPOld" type="number" min="0" step="0.01" placeholder="留空不改"><span class="ozFldErr"></span></label>
    <label class="ozFld">促销限制最低价（留空不改）<em>填 0 表示清除</em><input id="ozBPMin" type="number" min="0" step="0.01" placeholder="留空不改"><span class="ozFldErr"></span></label>
   </div>
   <div class="ozDlgPicks" id="ozBPPicks"></div>
   <div class="ozDlgNote">${icon('ShieldCheck',15)}<span>批量改价走 <code>/v1/product/import/prices</code>，同一商品每小时最多 10 次；不满足「售价 &gt; 0、划线价 ≥ 售价、售价 ≥ 促销限制」或没有变化的商品会跳过并保留勾选。只改划线价 / 最低价时留空「数值」即可。</span></div>
   <div class="actions">${btn('取消','draftCancel')}<button class="primary" id="ozBPDo" data-act="ozOlBulkPriceDo">确认改价</button></div>`,true)
  ozBulkPricePreview();return
 }
 if(d.act==='ozOlBulkPriceDo')return ozDo('olBulkPrice')
 if(d.act==='ozPFBulkUnarchive'||d.act==='ozOlBulkUnarchive'){
  const all=(state.ozPick||[]).map(ozP).filter(Boolean),ps=all.filter(p=>p.audit==='归档'),skip=all.length-ps.length
  if(!ps.length)return notify('所选商品里没有「归档」状态、可恢复上架的商品')
  modal('恢复上架 · '+ps.length+' 个归档商品',
   `<div class="ozDlgMeta"><span>已选 <b>${all.length}</b> 项</span><span>可恢复 <b>${ps.length}</b></span><span>跳过 <b>${skip}</b>${skip?'（非归档状态）':''}</span></div>
   <div class="ozDlgPicks">${all.map(p=>`<span class="${p.audit==='归档'?'chg':'skip'}">${esc(p.offerId)}</span>`).join('')}</div>
   <div class="ozDlgNote warn">${icon('TriangleAlert',15)}<span>恢复上架走 <code>/v1/product/unarchive</code>，恢复后重新进入「审核中」，审核通过才会重新对买家展示。</span></div>
   <div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="ozOlBulkUnarchiveDo">确认恢复上架（${ps.length}）</button></div>`,true);return
 }
 if(d.act==='ozOlBulkUnarchiveDo'){
  const all=(state.ozPick||[]).map(ozP).filter(Boolean),ps=all.filter(p=>p.audit==='归档'),skip=all.length-ps.length
  if(!ps.length){dialog.close();return notify('所选商品里没有「归档」状态、可恢复上架的商品')}
  ps.forEach(p=>{p.audit='审核中';p.reject='';p.updatedAt=nowStr()})
  const done=new Set(ps.map(ozPk));state.ozPick=(state.ozPick||[]).filter(id=>!done.has(id));ozSave();dialog.close()
  notify('已恢复上架 '+ps.length+' 个归档商品卡（/v1/product/unarchive），重新进入「审核中」'+(skip?'；跳过 '+skip+' 个非归档商品（已保留勾选）':''));return render()
 }
 if(d.act==='ozOlBulkExport'){
  const sel=ozBulkIds().map(ozP).filter(Boolean);if(!sel.length)return notify('请先勾选要导出的商品')
  const escCsv=v=>'"'+String(v??'').replace(/"/g,'""')+'"'
  const total=p=>Object.values(p.stocks||{}).reduce((a,b)=>a+b,0)
  const head=['商品名称','offer_id','SKU','条形码','店铺','Client-Id','类目','审核状态','售价₽','划线价₽','促销限制最低价₽','建议价₽','价格指数','促销限制未更新天数','成本价CNY','毛利率估算','FBO','FBS','rFBS','FBP','可售合计','低库存警戒线','上架时间','最近更新']
  const lines=[head.map(escCsv).join(',')].concat(sel.map(p=>{const c=ozCostOf(p),mg=c?ozCostMargin(p,c):null;return [p.name,p.offerId,p.sku||'',p.barcode||'',ozShop(p.shop).name,ozShop(p.shop).clientId,p.cat||'',p.audit,p.price||0,p.oldPrice||0,p.minPrice||0,ozSuggestPrice(p)||'',p.idx??'',ozMinAge(p),c||'',mg?ozPct1(mg.pct):'',...['FBO','FBS','rFBS','FBP'].map(k=>(p.stocks||{})[k]??''),total(p),ozStockWarn(p),p.createdAt||'',p.updatedAt||''].map(escCsv).join(',')}))
  try{const blob=new Blob(['\ufeff'+lines.join('\n')],{type:'text/csv;charset=utf-8'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='ozon_在线商品_'+(state.ozOv||'资料')+'_'+new Date().toISOString().slice(0,10)+'.csv';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);notify('已导出 '+sel.length+' 个在线商品为 CSV')}catch(_){notify('导出失败：浏览器不支持 Blob 下载')}
  return
 }
 if(d.act==='ozPBulkAdopt'){
  const all=(state.ozPick||[]).map(ozP).filter(Boolean)
  const ps=all.filter(p=>p.audit==='已上架'&&ozSuggestPrice(p)),sk=all.filter(p=>!ps.includes(p))
  if(!ps.length)return notify('所选商品无需调价（非已上架、指数有利、暂无指数或建议价受最低价兜底）')
  const down=ps.filter(p=>ozSuggestPrice(p)<p.price).length,sum=ps.reduce((a,p)=>a+Math.abs(ozSuggestPrice(p)-p.price),0)
  const why=p=>p.audit!=='已上架'?'当前 '+p.audit+'，仅已上架可采纳':'无需调价'
  modal('批量采纳建议价 · '+ps.length+' 个商品',
   `<div class="ozDlgMeta"><span>已选 <b>${all.length}</b> 项</span><span>将调价 <b>${ps.length}</b> 个</span><span>降价 <b>${down}</b></span><span>提价 <b>${ps.length-down}</b></span><span>调价幅度合计 <b>${ozMoney(sum)}</b></span>${sk.length?`<span>跳过 <b>${sk.length}</b> 个</span>`:''}</div>
   <div class="ozDlgPicks">${ps.map(p=>{const s=ozSuggestPrice(p);return `<span class="chg">${esc(p.offerId)} ${ozMoney(p.price)} → ${ozMoney(s)}（${p.price>s?'−':'+'}${Math.abs((s-p.price)/p.price*100).toFixed(1)}%）</span>`}).join('')}${sk.map(p=>`<span class="skip">${esc(p.offerId)} · ${esc(why(p))}</span>`).join('')}</div>
   <div class="ozDlgNote">${icon('ShieldCheck',15)}<span>建议价按「售价 ÷ 价格指数」取整到 10 ₽，且不低于促销限制（最低价）。提交走 <code>/v1/product/import/prices</code>，受 10 次/小时/商品限流，并写入价格调整记录；跳过的商品保留勾选。</span></div>
   <div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="ozPBulkAdoptDo">确认采纳（${ps.length}）</button></div>`,true);return
 }
 if(d.act==='ozPBulkAdoptDo'){
  const ps=(state.ozPick||[]).map(ozP).filter(p=>p&&p.audit==='已上架'&&ozSuggestPrice(p))
  if(!ps.length){dialog.close();return notify('所选商品已无需调价')}
  ps.forEach(p=>{const sug=ozSuggestPrice(p),from=p.price;p.price=sug;p.updatedAt=nowStr();ozPriceLogAdd(p,from,sug,'批量采纳建议价')})
  const done=new Set(ps.map(ozPk));state.ozPick=(state.ozPick||[]).filter(id=>!done.has(id));ozSave();dialog.close();notify('已批量采纳建议价：'+ps.length+' 个商品（/v1/product/import/prices，受 10 次/小时/商品限流）');return render()
 }
 if(d.act==='ozPClearPick'||d.act==='ozSClearPick'||d.act==='ozPfClearPick'){state.ozPick=[];return render()}
 if(d.act==='ozPfBulkArchive'){
  const pending=ozBulkIds().map(ozP).filter(p=>p&&(ozVBusy(p)||p.intendedModel))
  if(pending.length)return notify('请先完成变更或取消勾选：'+pending.map(p=>p.offerId).join('、'))
  const all=ozBulkIds().map(ozP).filter(Boolean),ps=all.filter(p=>['已上架','被拒','草稿'].includes(p.audit)),skip=all.length-ps.length
  if(!ps.length)return notify('所选商品均已归档或处于「审核中」，不可归档')
  modal('归档商品卡 · '+ps.length+' 个商品',
   `<div class="ozDlgMeta"><span>已选 <b>${all.length}</b> 项</span><span>可归档 <b>${ps.length}</b></span><span>跳过 <b>${skip}</b>${skip?'（审核中 / 已归档）':''}</span></div>
   <div class="ozDlgPicks">${all.map(p=>`<span class="${['已上架','被拒','草稿'].includes(p.audit)?'chg':'skip'}">${esc(p.offerId)}</span>`).join('')}</div>
   <div class="ozDlgNote warn">${icon('TriangleAlert',15)}<span>归档走 <code>/v1/product/archive</code>：归档后不再对买家展示，价格 / 库存 / 活动报名同时失效；可在「归档」状态里恢复上架，恢复后需重新审核。</span></div>
   <div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="ozPfBulkArchiveDo">确认归档（${ps.length}）</button></div>`,true);return
 }
 if(d.act==='ozPfBulkArchiveDo'){
  const pending=ozBulkIds().map(ozP).filter(p=>p&&(ozVBusy(p)||p.intendedModel))
  if(pending.length)return notify('请先完成变更或取消勾选：'+pending.map(p=>p.offerId).join('、'))
  const all=ozBulkIds().map(ozP).filter(Boolean),ps=all.filter(p=>['已上架','被拒','草稿'].includes(p.audit)),skip=all.length-ps.length
  if(!ps.length){dialog.close();return notify('所选商品均已归档或处于「审核中」，不可归档')}
  const persist=ozCheckpoint(ps)
  ps.forEach(p=>{p.audit='归档';p.updatedAt=nowStr()})
  if(!persist())return
  const done=new Set(ps.map(ozPk));if(!ozVFormIds())state.ozPick=(state.ozPick||[]).filter(id=>!done.has(id));dialog.close()
  notify('已归档 '+ps.length+' 个商品卡（/v1/product/archive）'+(skip?'；跳过 '+skip+' 个审核中商品（已保留勾选）':''));return render()
 }
 if(d.act==='ozPfBulkReaudit'){
  const cand=(state.ozPick||[]).map(ozP).filter(p=>p&&['被拒','草稿'].includes(p.audit))
  if(!cand.length)return notify('所选商品里没有「被拒 / 草稿」待提交审核的商品')
  const ps=cand.filter(p=>!ozMissingAttrs(p).length),bad=cand.filter(p=>ozMissingAttrs(p).length)
  if(!ps.length)return notify('所选商品缺少必填属性，请先点「编辑」补齐：'+bad.map(p=>p.offerId+'（'+ozMissingAttrs(p).join('、')+'）').join('；'))
  modal('提交审核 · '+ps.length+' 个商品卡',
   `<div class="ozDlgMeta"><span>可提交 <b>${ps.length}</b></span><span>必填缺失跳过 <b>${bad.length}</b></span></div>
   <div class="ozDlgPicks">${ps.map(p=>`<span class="chg">${esc(p.offerId)}</span>`).join('')}${bad.map(p=>`<span class="skip">${esc(p.offerId)} · 缺 ${esc(ozMissingAttrs(p).join('、'))}</span>`).join('')}</div>
   <div class="ozDlgNote">${icon('ShieldCheck',15)}<span>提交走 <code>/v3/product/import</code> 更新，商品卡重新进入「审核中」，演示环境将直接模拟审核通过。缺失必填属性的商品会保留勾选，编辑补齐后可再提交。</span></div>
   <div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="ozPfBulkReauditDo">确认提交审核（${ps.length}）</button></div>`,true);return
 }
 if(d.act==='ozPfBulkReauditDo'){
  const cand=(state.ozPick||[]).map(ozP).filter(p=>p&&['被拒','草稿'].includes(p.audit))
  const ps=cand.filter(p=>!ozMissingAttrs(p).length),bad=cand.filter(p=>ozMissingAttrs(p).length)
  if(!ps.length){dialog.close();return notify('所选商品缺少必填属性，请先点「编辑」补齐')}
  ps.forEach(p=>{p.audit='审核中';p.reject='';p.updatedAt=nowStr()});state.ozPick=bad.map(ozPk);ozSave();dialog.close()
  notify('已提交 '+ps.length+' 个商品卡审核（/v3/product/import 更新，演示环境将直接模拟审核通过）'+(bad.length?'；跳过 '+bad.length+' 个缺少必填属性的商品（已保留勾选）：'+bad.map(p=>p.offerId).join('、'):''));return render()
 }
 if(d.act==='ozSBulk')return ozSBulkModal()
 if(d.act==='ozSBulkDo')return ozDo('stockbulk')
 if(d.act==='ozPrice'){
  const p=ozP(k);if(!p)return
  const sug=ozSuggestPrice(p),age=ozMinAge(p)
  modal('改价 · '+esc(p.name),`${ozProdHero(p)}
   <div class="ozDlgMeta"><span>当前售价 <b>${ozMoney(p.price)}</b></span><span>价格指数 ${ozIdxTag(p.idx)}</span><span>促销限制 <em>${age} 天前更新${age>30?' · 已超 30 天':''}</em></span>${sug?`<span>建议价 <b class="ozOlBlue">${ozMoney(sug)}</b><button type="button" data-act="ozPriceFill" data-key="${esc(ozPk(p))}">填入建议价</button></span>`:'<span>建议价 <b>—</b> <em>无需调价</em></span>'}</div>
   <div class="ozFormGrid ozFormGrid--3">
    <label class="ozFld">售价（₽）<em>必填</em><input id="ozPrice" type="number" value="${p.price}"><span class="ozFldErr"></span></label>
    <label class="ozFld">划线价（₽）<em>≥ 售价</em><input id="ozOld" type="number" value="${p.oldPrice}"><span class="ozFldErr"></span></label>
    <label class="ozFld">促销限制（₽）<em>≤ 售价</em><input id="ozMin" type="number" value="${p.minPrice}"><span class="ozFldErr"></span></label>
   </div>
   <div class="ozDlgMeta" id="ozPriceAfter"></div>
   <div class="ozDlgNote">${icon('ShieldCheck',15)}<span>促销限制超过 30 天未更新，商品可能被自动加入平台大促并按最低价成交；售价低于最低价会失败，划线价不能低于售价；划线价 / 促销限制填 0 表示清除。<code>/v1/product/import/prices</code> 同一商品每小时最多 10 次。</span></div>
   <input type="hidden" id="ozOffer" value="${esc(ozPk(p))}">
   <div class="actions">${btn('取消','draftCancel')}<button class="primary" id="ozPriceDo" data-act="ozPriceDo">提交改价</button></div>`,true)
  ozPriceLive();return
 }
 if(d.act==='ozPriceFill'){
  const p=ozP(k),sug=p&&ozSuggestPrice(p),el=document.getElementById('ozPrice')
  if(sug&&el){el.value=sug;ozPriceLive();notify('已填入建议价 '+ozMoney(sug)+'，确认后提交')}
  return
 }
 if(d.act==='ozPriceDo')return ozDo('price')
 if(d.act==='ozCostEdit'){if(roleOf()==='只读')return notify('当前角色仅可查看');return ozCostModal(k)}
 if(d.act==='ozCostSave')return ozDo('cost')
 if(d.act==='ozOlBulkCost')return ozOlBulkCostModal()
 if(d.act==='ozOlBulkCostDo')return ozDo('olBulkCost')
 if(d.act==='ozOnlineEdit'){state.ozOECat='';state.ozOESnap=null;state.ozOECatOpen=false;state.ozOECatL1=null;state.ozOEImgsFor='';return ozOnlineEditModal(k)}
 if(d.act==='ozProdMore')return ozProductMoreModal(k)
 if(d.act==='ozOnlineEditDo'){
  const p=ozP(k);if(!p)return
  if(!ozInScope(p.shop)||roleOf()==='只读')return notify('请核对权限与店铺范围')
  if(p.audit==='归档')return notify('该商品已归档，请先恢复上架后再编辑')
  const val=id=>((document.getElementById(id)||{}).value||'').trim()
  const name=val('ozOEName'),brand=val('ozOEBrand')||'Нет бренда'
  const price=+val('ozOEPrice'),old=val('ozOEOld')===''?0:+val('ozOEOld'),min=val('ozOEMin')===''?0:+val('ozOEMin')
  const weight=+val('ozOEWeight'),dl=+val('ozOEL'),dw=+val('ozOEW'),dh=+val('ozOEH'),barcode=val('ozOEBarcode'),warnRaw=val('ozOEWarn')
  let firstBad=null
  const bad=(sel,msg)=>{const el=typeof sel==='string'?document.getElementById(sel):sel;if(!el)return;ozMarkErr(el,msg||'');if(msg&&!firstBad)firstBad=el}
  const bail=()=>{if(!firstBad)return false;try{firstBad.scrollIntoView({block:'center'})}catch(_){}try{firstBad.focus({preventScroll:true})}catch(_){}const lb=firstBad.closest('label');notify((lb&&lb.querySelector('.ozFldErr')&&lb.querySelector('.ozFldErr').textContent)||'请修正标红字段后再保存');return true}
  bad('ozOEName',!name?'商品名称不能为空':'')
  bad('ozOEPrice',!(price>0)?'售价必须大于 0':(min&&price<min?'售价不能低于促销限制（最低价）'+ozMoney(min):''))
  bad('ozOEOld',val('ozOEOld')!==''&&old<0?'划线价不能为负数':(old&&price>0&&old<price?'划线价不能低于售价':''))
  bad('ozOEMin',val('ozOEMin')!==''&&min<0?'促销限制不能为负数':'')
  bad('ozOEWeight',!(weight>0)?'重量必须大于 0（kg）':'')
  bad('ozOEL',!(dl>0)?'长必须大于 0（cm）':'')
  bad('ozOEW',!(dw>0)?'宽必须大于 0（cm）':'')
  bad('ozOEH',!(dh>0)?'高必须大于 0（cm）':'')
  bad('ozOEBarcode',barcode&&!/^\d{8,13}$/.test(barcode)?'条码必须为 8–13 位数字，可留空':'')
  bad('ozOEWarn',!/^\d+$/.test(warnRaw)?'库存警戒线必须为非负整数':'')
  const whVals=[]
  for(const el of document.querySelectorAll('dialog [data-ozwh]')){
   const v=String(el.value||'').trim()
   if(!/^\d+$/.test(v))bad(el,'仓位库存必须为非负整数（0 或正整数）')
   else if(!ozStockWritable(el.dataset.ozwh))bad(el,'只读仓位不可写入')
   else{ozMarkErr(el,'');whVals.push([el.dataset.ozwh,+v])}
  }
  const cat=state.ozOECat||p.cat,catChanged=cat!==p.cat
  const attrs=catChanged?{}:{...(p.attrs||{})}
  const attrEls=[...document.querySelectorAll('dialog [data-ozattr]')]
  attrEls.forEach(el=>{attrs[el.dataset.ozattr]=el.value.trim();ozMarkErr(el,'')})
  const dict=ozCatAttrs(cat)
  if(dict.some(([n])=>n==='名称'))attrs['名称']=name
  if(dict.some(([n])=>n==='品牌'))attrs['品牌']=brand
  dict.forEach(([n,t,req])=>{if(req!=='必填'||String(attrs[n]??'').trim())return;const el=attrEls.find(x=>x.dataset.ozattr===n);if(el)bad(el,'必填属性未填写')})
  if(bail())return
  const desc=val('ozDDescOE'),oldAttrs=p.attrs||{}
  const attrsChanged=Object.keys(attrs).some(n=>String(oldAttrs[n]||'')!==attrs[n])||Object.keys(oldAttrs).some(n=>attrs[n]===undefined)
  const oldImgs=ozVariantMedia(p)
  const imgsChanged=ozOEImgs.length!==oldImgs.length||ozOEImgs.some((s,i)=>s!==oldImgs[i])
  const od=p.dim||{},physChanged=+(p.weight||0)!==weight||+(od.l||0)!==dl||+(od.w||0)!==dw||+(od.h||0)!==dh||String(p.barcode||'')!==barcode
  const infoChanged=catChanged||name!==p.name||brand!==(p.brand||'Нет бренда')||desc!==(p.desc||'')||attrsChanged||imgsChanged||physChanged
  if(infoChanged&&ozVBusy(p))return notify('有进行中的商品卡变更，请先核验结果')
  if(infoChanged&&!ozOEImgs.length)return notify('至少保留 1 张主图后再保存（Ozon 主图规范：≥300×300 像素、无水印与促销文案）')
  if((p.model||p.intendedModel)&&(catChanged||brand!==(p.brand||'Нет бренда')||ozCommonDiff(p,{attrs}).length))return notify('请先核对分组关系，不能单独修改分组类目、品牌或公共属性')
  if(ozCatVariantAttrs(p.cat).some(n=>String(attrs[n]||'')!==String(oldAttrs[n]||''))&&(p.model||ozVLocked(p)))return notify('规格受限，请在管理变体中核对可编辑项')
  const from=p.price,prevAudit=p.audit
  p.name=name;p.brand=brand;p.attrs=attrs;p.cat=cat;p.desc=desc;if(imgsChanged){p.images=ozOEImgs.slice();p.imageIndex=0}
  p.weight=weight;p.dim={l:dl,w:dw,h:dh};p.barcode=barcode;p.stockWarn=+warnRaw
  state.ozOECat='';state.ozOESnap=null;state.ozOECatOpen=false;state.ozOECatL1=null
  if(infoChanged){p.audit='审核中';p.reject=''}
  if(price!==p.price||old!==p.oldPrice||min!==p.minPrice){p.oldPrice=old;p.minPrice=min;p.price=price;if(from!==price)ozPriceLogAdd(p,from,price,'编辑商品改价')}
  const chg=[]
  whVals.forEach(([wh,q])=>{if((p.stocks[wh]||0)!==q){p.stocks[wh]=q;chg.push(wh)}})
  p.updatedAt=nowStr();ozSave();dialog.close()
  const auditTip=infoChanged?(prevAudit==='审核中'?' · 资料已提交 /v3/product/import，保持审核中':prevAudit==='已上架'?' · 资料已提交 /v3/product/import，重新进入审核中':' · 资料已提交 /v3/product/import，进入审核中'):''
  notify('已保存 '+p.offerId+auditTip+(from!==price?' · 改价 '+ozMoney(from)+' → '+ozMoney(price):'')+(chg.length?' · 库存 '+chg.join('/')+' 已更新':''));return render()
 }
 if(d.act==='ozStock'){
  const p=ozP(k);if(!p)return
  const whs=Object.keys(p.stocks||{}).filter(ozStockWritable)
  if(!whs.length)return notify('该商品仅有只读仓位，没有可修改的卖家仓位')
  const stkChips=Object.entries(p.stocks||{}).map(([w,q])=>`<span class="${ozStockWritable(w)?'chg':''}">${esc(w)} ${ozNum(q)} 件${ozStockWritable(w)?'':' · 只读'}</span>`).join('')
  const cur0=+((p.stocks||{})[whs[0]])||0
  modal('改库存 · '+esc(p.name),`${ozProdHero(p)}
   <div class="ozDlgPicks">${stkChips}</div>
   <div class="ozFormGrid" style="margin-top:8px">
    <label class="ozFld">卖家仓位<em>FBO / FBP 只读，不可改</em><select id="ozWh" data-ozwhsel="${esc(ozPk(p))}">${whs.map(w=>`<option value="${esc(w)}">${esc(w)}</option>`).join('')}</select></label>
    <label class="ozFld">可售库存（件）<em id="ozStockDelta">当前 ${ozNum(cur0)} 件</em><input id="ozQty" type="number" min="0" step="1" value="${cur0}"><span class="ozFldErr"></span></label>
   </div>
   <div class="ozDlgMeta" id="ozStockAfter"></div>
   <div class="ozDlgNote">${icon('Warehouse',15)}<span>库存按仓库分别维护，写入走 <code>/v2/products/stocks</code>；FBO 平台仓由 Ozon 管理，修改会被拒绝。合计低于库存警戒线（${ozStockWarn(p)} 件）会在列表与库存视图标为「低库存」。实际限频以平台返回为准。</span></div>
   <input type="hidden" id="ozOffer" value="${esc(ozPk(p))}">
   <div class="actions">${btn('取消','draftCancel')}<button class="primary" id="ozStockDo" data-act="ozStockDo">提交库存</button></div>`,true)
  ozStockLive();return
 }
 if(d.act==='ozStockDo')return ozDo('stock')
 if(d.act==='ozReaudit'){
  const p=ozP(k);if(!p)return
  if(!['被拒','草稿'].includes(p.audit))return notify('商品卡 '+p.offerId+' 当前状态：'+p.audit+'，无需提交审核')
  const dict=ozCatAttrs(p.cat)||[],attrs={...(p.attrs||{})}
  if(dict.some(([n])=>n==='名称'))attrs['名称']=p.name
  if(dict.some(([n])=>n==='品牌'))attrs['品牌']=p.brand||'Нет бренда'
  const cks=ozOEChecks({name:p.name,price:p.price,oldPrice:p.oldPrice,minPrice:p.minPrice,attrs,cat:p.cat,weight:p.weight,dim:p.dim,barcode:p.barcode,images:ozVariantMedia(p).length})
  const bad=cks.filter(x=>!x.ok),rej=p.audit==='被拒'
  modal((rej?'重新提交审核 · ':'提交审核 · ')+esc(p.name),`${ozProdHero(p)}
   ${rej&&p.reject?`<div class="ozAlert">${icon('TriangleAlert',16)}<span class="ozAlertTx"><b>上次审核被拒原因</b>：${esc(p.reject)}</span></div>`:''}
   <div class="ozDlgMeta"><span>提交前校验 <b class="${bad.length?'':'ozOlBlue'}">${cks.length-bad.length} / ${cks.length}</b> 通过</span><span>接口 <code>/v3/product/import</code></span><span>提交后状态 <b>审核中</b></span></div>
   <ul class="ozEdCheck ozDlgCheck">${cks.map(x=>`<li class="${x.ok?'ok':'bad'}">${x.ok?'✓':'✗'} ${esc(x.label)}</li>`).join('')}</ul>
   <div class="ozDlgNote${bad.length?' warn':''}">${icon(bad.length?'TriangleAlert':'ShieldCheck',15)}<span>${bad.length?'有 '+bad.length+' 项未通过：必填属性缺失 / 主图或物流信息不完整会被平台拒绝，请先「去编辑补齐」后保存（资料变更保存即重新提交）。':(rej?'资料未改动，将按当前资料重新提交 /v3/product/import 更新，商品卡重新进入「审核中」。':'提交后商品卡进入「审核中」（/v3/product/import 更新），审核通过后分配 SKU 并对买家展示。')}</span></div>
   <div class="actions">${btn('取消','draftCancel')}${bad.length?btn('去编辑补齐','ozOnlineEdit',ozPk(p),'primary'):`<button class="primary" data-act="ozReauditDo" data-key="${esc(ozPk(p))}">${rej?'确认重新提交':'确认提交审核'}</button>`}</div>`,true);return
 }
 if(d.act==='ozReauditDo'){
  const p=ozP(k);if(!p)return
  if(!['被拒','草稿'].includes(p.audit)){dialog.close();return notify('商品卡 '+p.offerId+' 当前状态：'+p.audit+'，无需提交审核')}
  const miss=ozMissingAttrs(p)
  if(miss.length){dialog.close();return notify('必填属性未填写：'+miss.join('、')+'，请先点「编辑」补齐后再提交审核')}
  const was=p.audit;p.audit='审核中';p.reject='';p.updatedAt=nowStr();ozSave();dialog.close();notify((was==='草稿'?'已提交商品卡审核：':'已重新提交商品卡审核：')+p.offerId+'（/v3/product/import 更新，演示环境将直接模拟审核通过）');return render()
 }
 if(d.act==='ozArchive'){
  const p=ozP(k);if(!p)return
  if(!['已上架','被拒','草稿'].includes(p.audit))return notify('商品卡 '+p.offerId+' 当前状态：'+p.audit+'，不可归档')
  modal('归档商品卡 · '+esc(p.name),`${ozProdHero(p)}
   <div class="ozDlgMeta"><span>当前状态 ${ozOlState(p.audit)}</span><span>售价 <b>${ozMoney(p.price)}</b></span><span>库存合计 <b>${ozNum(sumStock(p))}</b> 件</span><span>SKU <b>${p.sku||'未分配'}</b></span></div>
   <div class="ozDlgNote warn">${icon('TriangleAlert',15)}<span>归档走 <code>/v1/product/archive</code>：归档后不再对买家展示，价格 / 库存 / 活动报名同时失效；之后可在「归档」状态里恢复上架，恢复后需重新审核。</span></div>
   <div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="ozArchiveDo" data-key="${esc(ozPk(p))}">确认归档</button></div>`,true);return
 }
 if(d.act==='ozArchiveDo'){
  const p=ozP(k);if(!p||!ozInScope(p.shop))return
  if(ozVBusy(p)||p.intendedModel)return notify('请先完成分组核验，再归档')
  if(!['已上架','被拒','草稿'].includes(p.audit)){dialog.close();return notify('商品卡 '+p.offerId+' 当前状态：'+p.audit+'，不可归档')}
  p.audit='归档';p.updatedAt=nowStr();ozSave();dialog.close();notify('已归档商品卡 '+p.offerId+'（/v1/product/archive，可在「归档」状态里恢复上架）');return render()
 }
 if(d.act==='ozUnarchive'){
  const p=ozP(k);if(!p)return
  if(p.audit!=='归档')return notify('商品卡 '+p.offerId+' 当前状态：'+p.audit+'，无需恢复')
  modal('恢复上架 · '+esc(p.name),`${ozProdHero(p)}
   <div class="ozDlgMeta"><span>当前状态 ${ozOlState(p.audit)}</span><span>SKU <b>${p.sku||'未分配'}</b></span><span>售价 <b>${ozMoney(p.price)}</b></span><span>库存合计 <b>${ozNum(sumStock(p))}</b> 件</span></div>
   <div class="ozDlgNote warn">${icon('TriangleAlert',15)}<span>恢复上架走 <code>/v1/product/unarchive</code>，恢复后重新进入「审核中」，审核通过才会重新对买家展示；期间不会产生曝光与订单。</span></div>
   <div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="ozUnarchiveDo" data-key="${esc(ozPk(p))}">确认恢复上架</button></div>`,true);return
 }
 if(d.act==='ozUnarchiveDo'){
  const p=ozP(k);if(!p)return
  if(p.audit!=='归档'){dialog.close();return notify('商品卡 '+p.offerId+' 当前状态：'+p.audit+'，无需恢复')}
  p.audit='审核中';p.reject='';p.updatedAt=nowStr();ozSave();dialog.close();notify('已恢复上架归档商品卡 '+p.offerId+'（/v1/product/unarchive），重新进入「审核中」');return render()
 }
 if(d.act==='ozAuditPoll'){
  const p=ozP(k);if(!p)return
  const inDetail=dialog.open&&!!dialog.querySelector('.ozEd .ozDetGrid')
  if(!ozCardAuditApprove(p))return notify('商品卡 '+p.offerId+' 当前状态：'+p.audit)
  ozSave();notify('审核结果：已上架（/v3/product/info/list 返回审核通过，Ozon 分配 SKU '+p.sku+'；演示：平台直接审核通过）')
  if(inDetail)return ozProductModal(ozPk(p))
  return render()
 }
 if(d.act==='ozBizScope'){
  // 经营总览 / 经营分析下钻：收窄到某店、某国家或回到全部范围（只改顶部范围，不改数据）
  const raw=String(k||'')
  if(raw==='all'){state.owner='';state.market='';state.shop=''}
  else{const ci=raw.indexOf(':'),kind=raw.slice(0,ci),val=raw.slice(ci+1)
   if(kind==='shop'){const s=ozShop(+val);if(!ozonShops().some(x=>x.i===s.i))return notify('店铺已不在授权范围');state.owner='';state.market='';state.shop=s.name}
   else if(kind==='market'){state.owner='';state.shop='';state.market=val}
   else return}
  state.ozPg=1;return render()
 }
 if(d.act==='ozOvGo'){
  const t=OZ_OV_GO[k];if(!t)return
  if(t[1])state[t[1]+'Next']=t[2]
  return go(t[0])
 }
 if(d.act==='ozOvShop'){
  const s=ozonShops().find(x=>x.i===+k);if(!s)return notify('店铺已不在授权范围')
  state.shop=s.name;return go('ozon/订单与履约/货件列表')
 }
 if(d.act==='ozFulGo'){
  if(!ozPostingVisible().some(p=>p.no===k&&ozSellerJob(p)))return notify('货件已不在待办范围')
  state.ozFulTarget=k;location.hash='ozon/订单与履约/发货交接';return
 }
 if(d.act==='ozFulReset'){
  clearTimeout(ozQTimer);Object.assign(state,{ozQ:'',ozSch:'',ozSt:'',ozOrdF:'',ozOrdSort:'time',ozRa:'',ozFShop:'',ozPg:1,ozFpg_dsk:1,ozFpg_his:1});return render()
 }
 if(d.act==='ozOrdPickClear'){state.ozOrdPick=[];return render()}
 if(d.act==='ozRetPickClear'){state.ozRetPick=[];return render()}
 if(d.act==='ozOrdBatchGo')return ozOrdBatchGo()
 if(d.act==='ozOrdBatchDo')return ozOrdBatchDo(k)
 if(d.act==='ozOrdExport')return ozOrdCsv()
 if(d.act==='ozRetBatchAccept')return ozRetBatchGo('accept')
 if(d.act==='ozRetBatchRefuse')return ozRetBatchGo('refuse')
 if(d.act==='ozRetBatchDo')return ozRetBatchDo(k)
 if(d.act==='ozFulPick')return ozFulPick()
 if(Object.hasOwn(OZ_JOB_NAMES,d.act.replace(/Do$/,''))||['ozPackAll','ozPackConfirm'].includes(d.act))return ozJobAction(d.act,k)
 if(d.act==='ozReject'){
  const p=ozDb.postings.find(x=>x.no===k);if(!p)return
  modal('拒绝货件 · '+esc(p.no),`<p class="muted">rFBS 货件接受前可拒绝；本次模拟记为卖家责任取消。</p>
   <div class="ozModalRow"><label>拒绝原因<select id="ozRejWhy"><option value="">请选择</option><option>商品无库存</option><option>无法按承诺时效配送</option><option>商品存在质量 / 描述问题</option></select></label></div>
   <input type="hidden" id="ozNo" value="${esc(p.no)}"><div class="actions"><button class="primary" data-act="ozRejectDo">确认拒绝</button></div>`,true);return
 }
 if(d.act==='ozRejectDo')return ozDo('reject')
 if(d.act==='ozRetRecord'||d.act==='ozRetRecordDo')return ozReturnRecord(k,d.act==='ozRetRecordDo')
 if(d.act==='ozRetAccept'){
  const r=ozDb.returns.find(x=>x.id===k);if(!ozCanDecide(r))return
  modal('接受退货 · '+esc(r.id),`<p class="muted">${esc(r.posting)} · ${esc(r.reason)} · ${ozMoney(r.amount)}。接受后等待买家实际寄回。</p>
   <div class="ozModalRow"><label>备注<input id="ozRetNote" placeholder="选填，按平台退货指引核对"></label></div>
   <input type="hidden" id="ozRetId" value="${esc(r.id)}"><div class="actions"><button class="primary" data-act="ozRetAcceptDo">接受退货</button></div>`,true);return
 }
 if(d.act==='ozRetAcceptDo')return ozDo('retaccept')
 if(d.act==='ozRetRefuse'){
  const r=ozDb.returns.find(x=>x.id===k);if(!ozCanDecide(r))return
  modal('拒绝退货 · '+esc(r.id),`<p class="muted">${esc(r.posting)} · ${esc(r.reason)} · ${ozMoney(r.amount)}。拒绝需给出理由，买家可发起平台仲裁。</p>
   <div class="ozModalRow"><label>拒绝原因<select id="ozRetWhy"><option value="">请选择</option><option>商品已使用 / 影响二次销售</option><option>退回商品与订单不符</option><option>超过退货期限</option></select></label></div>
   <input type="hidden" id="ozRetId" value="${esc(r.id)}"><div class="actions"><button class="primary" data-act="ozRetRefuseDo">确认拒绝</button></div>`,true);return
 }
 if(d.act==='ozRetRefuseDo')return ozDo('retrefuse')
 if(d.act==='ozWhCutoff'){
  const w=ozWarehouses.find(x=>x.id===k);if(!w)return
  if(!['FBS','rFBS'].includes(w.kind))return notify('只有 FBS / rFBS 卖家仓能设置截单时间（FBO / FBP 按入库预约时间窗收货）')
  modal('修改截单时间 · '+esc(w.name),`<p class="muted">截单时间决定承诺交件时长：截单后需在 6 小时内送达分拣中心 / 快递揽收点，超 6 小时以上按货值加收 0.25%–3%。</p>
   <div class="ozModalRow"><label>截单时间 (HH:MM)<input id="ozWTime" value="${esc(w.cutoff||'14:00')}" placeholder="14:00"></label></div>
   <input type="hidden" id="ozWId" value="${esc(w.id)}"><div class="actions"><button class="primary" data-act="ozWhCutoffDo">保存</button></div>`,true);return
 }
 if(d.act==='ozWhCutoffDo')return ozDo('whcutoff')
 if(d.act==='ozWhNew'){const sid=ozSupShopVal(ozScoped(),'ozWhShop');return ozWarehouseForm(null,sid!==''?{shop:+sid}:null)}
 if(d.act==='ozWhEdit'){const w=ozWarehouses.find(x=>x.id===k);if(w)ozWarehouseForm(w);return}
 if(d.act==='ozWhSave')return ozWhSave()
 if(d.act==='ozWhMore'){
  const w=ozWarehouses.find(x=>x.id===k);if(!w)return
  modal('仓库操作 · '+esc(w.name),`<p class="muted">${esc(w.id)} · ${OZ_WH_LABEL[w.kind]} · ${w.active?'运行中':'已归档'}。归档（/v1/warehouse/archive）前置校验：该店铺同模式还有待处理货件时禁止归档；归档后不再接新货件，历史货件照常处理，可随时恢复。</p>
   <div class="ozModalRow" style="gap:10px;flex-wrap:wrap">
    <button class="text" data-act="ozWhEdit" data-key="${esc(w.id)}">编辑资料</button>
    <button class="text" data-act="ozWhCutoff" data-key="${esc(w.id)}">改截单时间</button>
    <button class="primary" data-act="ozWhArchive" data-key="${esc(w.id)}">${w.active?'归档仓库':'恢复仓库'}</button>
   </div>`,true);return
 }
 if(d.act==='ozWhArchive'){
  const w=ozWarehouses.find(x=>x.id===k);if(!w||!['FBS','rFBS'].includes(w.kind))return
  if(w.active){
   const busy=ozDb.postings.filter(p=>p.shop===w.shop&&p.scheme===w.kind&&typeof ozSellerJob==='function'&&ozSellerJob(p)).length
   // 归档前置校验：同店铺同模式还有待处理货件时禁止归档（避免货件发货仓失效）
   if(busy){dialog.close();return notify('该店铺还有 '+busy+' 个待处理 '+w.kind+' 货件，不能归档（/v1/warehouse/archive 前置校验）：请先到「订单与履约 / 发货交接」处理完再归档')}
   w.active=false;ozSave();dialog.close();notify('已归档仓库 '+w.name+'（/v1/warehouse/archive），恢复走 /v1/warehouse/unarchive');return render()
  }
  w.active=true;ozSave();dialog.close();notify('已恢复仓库 '+w.name+'（/v1/warehouse/unarchive）');return render()
 }
 if(d.act==='ozRplCfg')return ozRplCfgModal()
 if(d.act==='ozRplCfgDo')return ozRplCfgDo()
 if(d.act==='ozRplGo'){
  const r=ozRestockRowByKey(k);if(!r)return notify('该行已不在当前补货计划中，请刷新后重试')
  if(!r.whId)return notify('该店铺没有可用的 '+r.whKind+' 目的仓，无法生成供货单草稿')
  if(!r.suggest)return notify('没有补货缺口，请复核在途和到货日期')
  const existing=ozDb.supplies.find(s=>s.shop===r.shop.i&&s.wh===r.whId&&s.status==='草稿'&&s.lines?.some(l=>l.offerId===r.p.offerId))
  if(existing)return ozSupNewModal(null,null,existing.id)
  return ozSupNewModal(r.whId,{[r.p.offerId]:r.suggest})
 }
 if(d.act==='ozSupFill')return ozSupFill()
 if(d.act==='ozSupNew')return ozSupNewModal()
 if(d.act==='ozSupEdit'){
  const s=ozDb.supplies.find(x=>x.id===k);if(!s)return
  if(!['草稿','待预约时间窗','已预约'].includes(s.status))return notify('「'+s.status+'」的供货单不能再改清单（已到仓 / 已取消）')
  return ozSupNewModal(null,null,s.id)
 }
 if(d.act==='ozSupNewDo'){
  const f=ozSupplyOrderFormRead(),w=ozWarehouses.find(x=>x.id===f.whId)
  const badQty=f.lines.find(l=>!Number.isFinite(l.qty)||l.qty<1||l.qty>99999)
  if(f.editId){
   const s=ozDb.supplies.find(x=>x.id===f.editId);if(!s)return
   if(!['草稿','待预约时间窗','已预约'].includes(s.status))return notify('「'+s.status+'」的供货单不能再改清单')
   if(!f.lines.length)return notify('至少保留一个在售商品的补货数量；要清空请删除草稿')
   if(badQty)return notify('补货数量需为 1–99999 的整数')
   const total=ozSupTotalUnits(f.lines)
   if(f.hasCargo&&(f.cargo<1||f.cargo>Math.min(total,50)))return notify('货位数需在 1–'+Math.min(total,50)+' 之间（不超过总件数）')
   if(f.hasCargo)s.cargo=f.cargo
   s.lines=f.lines;s.note=f.note
   ozSave();dialog.close()
   notify(s.status==='草稿'?'已保存草稿 '+s.id+'（'+f.lines.length+' SKU · '+ozNum(total)+' 件）':'已提交供货清单修改 '+s.id+'（'+f.lines.length+' SKU · '+ozNum(total)+' 件，/v1/supply-order/content/update/validation → /v1/supply-order/content/update）')
   return render()
  }
  if(!w||!(w.kind==='FBO'||w.kind==='FBP')||!ozInScope(w.shop))return notify('请选择当前范围内的 FBO / FBP 目的仓')
  if(!f.lines.length)return notify('至少为一个在售商品填写补货数量')
  if(badQty)return notify('补货数量需为 1–99999 的整数')
  const total=ozSupTotalUnits(f.lines)
  if(f.hasCargo&&(f.cargo<1||f.cargo>Math.min(total,50)))return notify('货位数需在 1–'+Math.min(total,50)+' 之间（不超过总件数）')
  const id='OW-'+(++ozDb.seq.supply)
  ozDb.supplies.unshift({id,shop:w.shop,wh:w.id,status:'草稿',cargo:w.kind==='FBP'?1:f.cargo,created:nowStr().slice(5,10),timeslot:'—',note:f.note,lines:f.lines})
  ozSave();dialog.close();notify('已创建供货单草稿 '+id+'（'+f.lines.length+' SKU · '+ozNum(total)+' 件，'+ozSupApi(w.kind,'draft')+'）');return render()
 }
 if(d.act==='ozSupToOrder'){
  const s=ozDb.supplies.find(x=>x.id===k);if(!s)return
  if(s.status!=='草稿')return notify('只有草稿可以转供货单')
  if(!(s.lines||[]).length)return notify('草稿没有商品清单，无法转供货单')
  const kind=ozSupWh(s).kind
  s.status='待预约时间窗';ozSave()
  notify('已转为供货单 '+s.id+'（'+ozSupApi(kind,'toOrder')+'），下一步'+(kind==='FBP'?'在草稿上选配送时间窗（/v1/fbp/draft/direct/timeslot/get · edit）':'设货位（/v1/cargoes/create）并预约时间窗（/v2/supply-order/timeslot/list）'))
  return render()
 }
 if(d.act==='ozSupCargo'){
  const s=ozDb.supplies.find(x=>x.id===k);if(!s)return
  if(ozSupWh(s).kind==='FBP')return notify('FBP 合作仓不走 FBO 货位（/v1/cargoes/create 仅 FBO），请直接预约时间窗')
  if(!['草稿','待预约时间窗'].includes(s.status))return notify('已预约时间窗后不能再改货位；需改清单走 /v1/supply-order/content/update')
  const total=ozSupUnits(s),lines=(s.lines||[]).map(l=>{const p=ozSupProd(s.shop,l.offerId);return `<li>${esc(p?p.name:l.offerId)} × ${ozNum(l.qty)}</li>`}).join('')
  modal('货位设置 · '+esc(s.id),`<p class="muted">货位 = 一个箱子或托盘（/v1/cargoes/create）。共 ${ozNum(total)} 件 / ${ozSupSku(s)} SKU，按箱均装；箱唛与货位清单在预约时间窗后打印。</p>
   <ul style="margin:6px 0 10px 18px;font-size:12px">${lines}</ul>
   <div class="ozModalRow"><label>货位数（1–${Math.min(total,50)}）<input id="ozSCargo" type="number" min="1" max="${Math.min(total,50)}" value="${Math.max(1,Math.min(+s.cargo||1,Math.min(total,50)))}"></label></div>
   <input type="hidden" id="ozSId" value="${esc(s.id)}"><div class="actions"><button class="primary" data-act="ozSupCargoDo">保存货位</button></div>`,true);return
 }
 if(d.act==='ozSupCargoDo'){
  const sid=k||(((document.getElementById('ozSId')||{}).value)||'');const s=ozDb.supplies.find(x=>x.id===sid);if(!s)return
  const total=ozSupUnits(s),n=Math.round(+(document.getElementById('ozSCargo')||{}).value||0)
  if(!(n>=1)||n>Math.min(total,50))return notify('货位数需在 1–'+Math.min(total,50)+' 之间')
  s.cargo=n;ozSave();dialog.close();notify('已设置 '+s.id+' 货位数为 '+n+' 个（/v1/cargoes/create）');return render()
 }
 if(d.act==='ozSupSlot'){
  const s=ozDb.supplies.find(x=>x.id===k);if(!s)return
  const resv=s.status==='已预约'
  if(!resv&&s.status!=='待预约时间窗')return notify('只有待预约时间窗 / 已预约的供货单能预约或改约时间窗')
  const w=ozSupWh(s),slots=ozTimeslots(s.wh,s.timeslot)
  modal((resv?'改约时间窗 · ':'预约时间窗 · ')+esc(s.id),`<p class="muted">${esc(w.name)}（${esc(s.wh)}）· 可用时段来自 ${ozSupApi(w.kind,'slot')}（按 warehouse_id 与日期返回），只能选系统返回的时段；${resv?'改约':'预约'}走 ${ozSupApi(w.kind,'slotUpd')}。</p>
   <div class="ozModalRow"><label>可用时间窗<select id="ozSlot">${slots.map(x=>`<option ${s.timeslot===x?'selected':''}>${x}</option>`).join('')}</select></label></div>
   <div class="ozDlgNote">${icon('Clock',15)}<span>${resv?'改约后原时间窗自动释放，需要按新到仓时间重新确认司机 / 车辆通行证（/v1/supply-order/pass/create）。':'确认后占用时间窗并进入「已预约」，下一步提交司机与车辆信息换取通行证（/v1/supply-order/pass/create）。'}</span></div>
   <input type="hidden" id="ozSId" value="${esc(s.id)}"><div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="ozSupSlotDo">${resv?'确认改约':'确认预约'}</button></div>`,true);return
 }
 if(d.act==='ozSupSlotDo'){
  const sid=k||(((document.getElementById('ozSId')||{}).value)||'');const s=ozDb.supplies.find(x=>x.id===sid);if(!s)return
  const resv=s.status==='已预约'
  if(!resv&&s.status!=='待预约时间窗')return dialog.close()
  const pick=(document.getElementById('ozSlot')||{}).value||''
  if(!pick)return notify('请选择时间窗')
  if(resv&&pick===s.timeslot){dialog.close();return notify('时间窗未变化')}
  const kind=ozSupWh(s).kind,from=s.timeslot
  s.timeslot=pick;s.status='已预约'
  ozSave();dialog.close();notify((resv?'已改约时间窗':'已预约时间窗')+'：'+s.id+' '+from+' → '+pick+'（'+ozSupApi(kind,'slotUpd')+'）');return render()
 }
 if(d.act==='ozSupPass'){
  const s=ozDb.supplies.find(x=>x.id===k);if(!s)return
  if(s.status!=='已预约')return notify('只有已预约时间窗的供货单能提交司机通行证')
  const dr=s.driver||{}
  if(ozSupWh(s).kind==='FBP'){
   modal('确认交付合作仓 · '+esc(s.id),`<p class="muted">${esc(s.timeslot)} 到仓 · FBP 合作仓不走 FBO 司机通行证（/v1/supply-order/pass/create 仅 FBO）；供货单在 /v1/fbp/draft/direct/registrate 后按合作仓要求送货，确认交付后进入「运输中」。</p>
    <input type="hidden" id="ozSId" value="${esc(s.id)}"><div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="ozSupPassDo">确认交付</button></div>`,true);return
  }
  modal('司机与车辆通行证 · '+esc(s.id),`<p class="muted">${esc(s.timeslot)} 进仓 · 预约已提交后填写司机与车辆信息，提交后供货单进入「运输中」（/v1/supply-order/pass/create）；改约时间窗后需按新时段重新提交。</p>
   <div class="ozModalRow"><label>司机姓名<input id="ozSDriver" value="${esc(dr.name||'')}" placeholder="例如 Сергей Иванов"></label><label>车牌号<input id="ozSPlate" value="${esc(dr.plate||'')}" placeholder="例如 М123ОР77"></label></div>
   <div class="ozModalRow"><label>联系电话<input id="ozSPhone" value="${esc(dr.phone||'')}" placeholder="+7 ..."></label></div>
   <input type="hidden" id="ozSId" value="${esc(s.id)}"><div class="actions"><button class="primary" data-act="ozSupPassDo">提交并进入运输中</button></div>`,true);return
 }
 if(d.act==='ozSupPassDo'){
  const sid=k||(((document.getElementById('ozSId')||{}).value)||'');const s=ozDb.supplies.find(x=>x.id===sid);if(!s||s.status!=='已预约')return
  if(ozSupWh(s).kind==='FBP'){s.status='运输中';ozSave();dialog.close();notify('已确认 '+s.id+' 交付合作仓 → 运输中（FBP 无司机通行证接口）');return render()}
  const name=(((document.getElementById('ozSDriver')||{}).value)||'').trim(),plate=(((document.getElementById('ozSPlate')||{}).value)||'').trim(),phone=(((document.getElementById('ozSPhone')||{}).value)||'').trim()
  if(!name||!plate)return notify('请填写司机姓名与车牌号')
  s.driver={name,plate,phone};s.status='运输中'
  ozSave();dialog.close();notify('已提交通行证：'+name+' · '+plate+'，供货单 '+s.id+' → 运输中（/v1/supply-order/pass/create）');return render()
 }
 if(d.act==='ozSupHand'){
  const s=ozDb.supplies.find(x=>x.id===k);if(!s)return
  if(s.status!=='运输中')return notify('只有运输中的供货单可以确认交接')
  s.status='已交接';s.handedAt=nowStr().slice(5,16);ozSave();dialog.close();notify('已确认 '+s.id+' 交接完成（平台仓 / 合作仓签收；演示为本地确认，交接后数量按实际签收为准）');return render()
 }
 if(d.act==='ozSupCancel'){
  const s=ozDb.supplies.find(x=>x.id===k);if(!s)return
  if(!['待预约时间窗','已预约','运输中'].includes(s.status))return notify('「'+s.status+'」的供货单不能取消（草稿请直接删除）')
  modal('取消供货单 · '+esc(s.id),`<p class="muted">取消走 /v1/supply-order/cancel（结果查询 /v1/supply-order/cancel/status），取消后释放时间窗与货位、不再计入在途，不可恢复；需要补货请重新建草稿。</p>
   <div class="ozDlgMeta"><span>当前状态 <b>${esc(s.status)}</b></span><span>数量 <b>${ozNum(ozSupUnits(s))}</b> 件</span><span>目的仓 <b>${esc(ozSupWh(s).name)}</b></span></div>
   <input type="hidden" id="ozSId" value="${esc(s.id)}"><div class="actions">${btn('再想想','draftCancel')}<button class="primary" data-act="ozSupCancelDo">确认取消供货单</button></div>`,true);return
 }
 if(d.act==='ozSupCancelDo'){
  const sid=k||(((document.getElementById('ozSId')||{}).value)||'');const s=ozDb.supplies.find(x=>x.id===sid);if(!s)return
  if(!['待预约时间窗','已预约','运输中'].includes(s.status))return dialog.close()
  s.status='已取消';s.cancelledAt=nowStr().slice(5,16);ozSave();dialog.close()
  notify('已取消供货单 '+s.id+'（/v1/supply-order/cancel），时间窗与货位已释放，不再计入在途');return render()
 }
 if(d.act==='ozSupMore'){
  const s=ozDb.supplies.find(x=>x.id===k);if(!s)return
  const ops=[]
  if(s.status==='待预约时间窗'&&ozSupWh(s).kind==='FBO')ops.push(`<button class="text" data-act="ozSupCargo" data-key="${esc(s.id)}">设置货位（/v1/cargoes/create）</button>`)
  if(['待预约时间窗','已预约'].includes(s.status))ops.push(`<button class="text" data-act="ozSupEdit" data-key="${esc(s.id)}">改清单（/v1/supply-order/content/update）</button>`)
  if(s.status==='已预约')ops.push(`<button class="text" data-act="ozSupSlot" data-key="${esc(s.id)}">改约时间窗（/v1/supply-order/timeslot/update）</button>`)
  if(['待预约时间窗','已预约','运输中'].includes(s.status))ops.push(`<button class="text" data-act="ozSupCancel" data-key="${esc(s.id)}">取消供货单（/v1/supply-order/cancel）</button>`)
  ops.push(`<button class="text" data-act="ozDetail" data-key="${esc(s.id)}" data-kind="supply">查看详情</button>`)
  modal('供货单操作 · '+esc(s.id),`<p class="muted">${esc(ozSupWh(s).name)}（${esc(s.wh)}）· ${esc(s.status)} · ${ozNum(ozSupUnits(s))} 件。供应链路中的写操作都走 Ozon 官方接口，取消不可恢复。</p>
   <div class="ozModalRow" style="gap:10px;flex-wrap:wrap">${ops.join('')}</div>`,true);return
 }
 if(d.act==='ozSupDel'){
  const s=ozDb.supplies.find(x=>x.id===k);if(!s)return
  if(s.status!=='草稿')return notify('只有草稿可以删除；已转供货单的需按平台流程取消（/v1/supply-order/cancel）')
  modal('删除供货单草稿 · '+esc(s.id),`<p class="muted">仅删除本地演示草稿（未创建货位、未占时间窗），不影响平台侧数据。</p>
   <input type="hidden" id="ozSId" value="${esc(s.id)}"><div class="actions"><button class="primary" data-act="ozSupDelDo">确认删除</button></div>`,true);return
 }
 if(d.act==='ozSupDelDo'){
  const sid=k||(((document.getElementById('ozSId')||{}).value)||'');const i=ozDb.supplies.findIndex(x=>x.id===sid);if(i<0)return
  if(ozDb.supplies[i].status!=='草稿')return notify('只有草稿可以删除')
  ozDb.supplies.splice(i,1);ozSave();dialog.close();notify('已删除供货单草稿 '+sid);return render()
 }
 if(d.act==='ozReset'){ozDb=ozVariantUpgrade(ozVariantDemo(ozDefaults()));ozWarehouses=ozDb.warehouses;ozSave();notify('已重置 Ozon 演示数据');return render()}
}
