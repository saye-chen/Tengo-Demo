// Ozon · 商品管理 / 模板管理：商品模板（引用物流 + 定价 + 尺码表）、尺码表模板、物流模板、定价模板 四类本地模板
// Ozon Seller API 没有模板级 CRUD；模板是商品骨架 —— 按模板「创建商品」生成采集箱草稿（每店 1 份），不回写已发布商品卡。
// 商品模板只存引用槽（logisticsTplId / pricingTplId / sizeChartTplId），不存副本；采集箱草稿可「存为模板」沉淀为通用模板。
const OZ_TPL_TYPES={product:'商品模板',sizechart:'尺码表模板',logistics:'物流模板',pricing:'定价模板'}
const OZ_FX=13.33 // 演示固定汇率：1 ¥ ≈ 13.33 ₽（1 ₽ ≈ ¥0.075）
const ozTplById=id=>ozDb.templates.find(t=>t.id===id)
const ozTplName=t=>OZ_TPL_TYPES[t&&t.type||'product']
const ozTplStateTag=t=>(t.status||'active')==='disabled'?'<span class="status warn">已停用</span>':'<span class="status">启用中</span>'
const ozTplShops=t=>((t.scope||{}).shops||[])
function ozTplScopeTxt(t){const sc=t.scope||{};return '适用：'+(sc.cat||'不限类目')+' / '+(ozTplShops(t).length?ozTplShops(t).map(i=>ozShop(i).short).join('、'):'全部店铺')}
const ozDimTxt=d=>d&&(+d.l>0||+d.w>0||+d.h>0)?`${d.l}×${d.w}×${d.h} cm`:'—'
const ozDimEmpty=d=>!(d&&(+d.l>0||+d.w>0||+d.h>0))
const ozTplRefLogi=t=>t&&t.logisticsTplId?ozDb.templates.find(x=>x.id===t.logisticsTplId&&x.type==='logistics')||null:null
const ozTplRefPrice=t=>t&&t.pricingTplId?ozDb.templates.find(x=>x.id===t.pricingTplId&&x.type==='pricing')||null:null
const ozTplRefSc=t=>t&&t.sizeChartTplId?ozDb.templates.find(x=>x.id===t.sizeChartTplId&&x.type==='sizechart')||null:null
function ozTplRefUsers(id){return ozDb.templates.filter(t=>t.type==='product'&&(t.logisticsTplId===id||t.pricingTplId===id||t.sizeChartTplId===id))}
const ozTplCreated=(id)=>ozDb.drafts.filter(d=>d.tplId===id).length
// —— 定价公式：售价 ₽ =（采购成本 ¥ + 固定成本 + 国内运费 + 包装 + 头程 + [目标利润]）× 汇率 13.33 ÷（1 − 佣金 − 收单 − 广告 − 折扣预留 − 目标毛利）→ 取整 ——
function ozRound(v,mode){if(mode==='.90')return Math.max(0,Math.floor(v)+0.9);if(mode==='1')return Math.max(1,Math.round(v));return Math.max(10,Math.round(v/10)*10)}
function ozRoundTxt(mode){return mode==='.90'?'尾数 .90':mode==='1'?'取整到 1 ₽':'取整到 10 ₽'}
function ozPricingFormula(t){
 const num=(v,d)=>(v==null||v==='')?d:+v
 const comm=num(t.commissionPct,11.5),txn=num(t.txnPct,1.5),ads=num(t.adsPct,0),disc=num(t.discountPct,0)
 const margin=(t.profitMode||'margin')==='amount'?0:num(t.profitVal,0),profitAmt=(t.profitMode||'margin')==='amount'?num(t.profitVal,0):0
 const extra=num(t.domesticShip,0)+num(t.packaging,0)+num(t.firstLeg,0),fixed=num(t.cost,0)
 const denom=1-(comm+txn+ads+disc+margin)/100
 const desc=`(采购成本${fixed?' + 固定 '+fixed:''}${extra?' + 运费包装头程 '+extra:''}${profitAmt?' + 目标利润 '+profitAmt:''}) × ${OZ_FX} ÷ (1 − 佣金 ${comm}% − 收单 ${txn}% − 广告 ${ads}% − 折扣预留 ${disc}%${margin?' − 毛利 '+margin+'%':''}) · ${ozRoundTxt(t.round)}`
 return {valid:comm+txn+ads+disc+margin<95&&[comm,txn,ads,disc,margin,profitAmt,extra,fixed].every(v=>Number.isFinite(v)&&v>=0),comm,txn,ads,disc,margin,profitAmt,extra,fixed,denom,desc,rates:comm+txn+ads+disc,
  calc:cny=>comm+txn+ads+disc+margin>=95?0:ozRound(((+cny||0)+fixed+extra+profitAmt)*OZ_FX/denom,t.round)}
}
// 列表摘要：商品模板只列引用链（物流 / 定价 / 尺码表），其余细节在编辑器里看
function ozTplBrief(t){
 if(t.type!=='product')return ozTplSummary(t)
 const nm=(x,r)=>{return r?r.name+(r.status==='disabled'?'（已停用）':''):(x?'引用失效':'未引用')}
 return '物流：'+nm(t.logisticsTplId,ozTplRefLogi(t))+' · 定价：'+nm(t.pricingTplId,ozTplRefPrice(t))+' · 尺码表：'+nm(t.sizeChartTplId,ozTplRefSc(t))
}
function ozTplSummary(t){
 if(t.type==='logistics'){const w=ozWarehouses.find(x=>x.id===t.warehouseId);return `${t.weight}kg · ${ozDimTxt(t.dim)} · ${w?'发货仓 '+w.name:'不绑仓'}`}
 if(t.type==='pricing')return ozPricingFormula(t).desc
 if(t.type==='sizechart')return `${(t.scope||{}).cat||'不限类目'} · ${(t.cols||[]).length} 列 × ${(t.rows||[]).length} 行`
 return ozTplBrief(t)
}

// —— 弹窗通用件：左右分栏（.ozEd）+ 左侧「保存校验」卡实时刷新 + 二次确认 ——
const ozTplChecksHtml=checks=>checks.map(x=>`<li class="${x.ok?'ok':'bad'}">${x.ok?'✓':'✗'} ${esc(x.label)}${x.hint?`<small>${esc(x.hint)}</small>`:''}</li>`).join('')
const ozTplCheckBox=(id,checks)=>{const n=checks.filter(x=>!x.ok).length;return `<div class="ozEdCard"><h4>保存校验 <b class="${n?'bad':'ok'}">${n?n+' 项待完善':'全部通过'}</b></h4><ul class="ozEdCheck" id="${id}">${ozTplChecksHtml(checks)}</ul><small class="hintTxt">随表单实时更新</small></div>`}
function ozTplCheckRefresh(id,checks){
 const box=document.getElementById(id);if(!box)return
 box.innerHTML=ozTplChecksHtml(checks)
 const b=box.closest('.ozEdCard')&&box.closest('.ozEdCard').querySelector('h4 b')
 if(b){const n=checks.filter(x=>!x.ok).length;b.className=n?'bad':'ok';b.textContent=n?n+' 项待完善':'全部通过'}
}
function ozTplSetText(id,txt,color){
 const el=document.getElementById(id);if(!el)return
 el.textContent=txt;if(color!==undefined)el.style.color=color
}
function ozTplDlg(title,side,main,o){
 o=o||{}
 modal(title,`<div class="ozEd">${side}${main}</div><div class="actions">${o.tip?`<small class="ozEdFootTip">${esc(o.tip)}</small>`:''}${btn(o.cancelLabel||'取消',o.cancelAct||'draftCancel',o.cancelKey||'')}${o.okLabel?`<button class="${o.okClass||'primary'}" data-act="${o.okAct}"${o.okKey?` data-key="${esc(o.okKey)}"`:''}>${esc(o.okLabel)}</button>`:''}</div>`,true,'ozEdDlg')
}
function ozTplConfirm(title,html,okLabel,okAct,key,danger){
 modal(title,`${html}<div class="actions">${btn('取消','draftCancel')}<button class="${danger?'danger':'primary'}" data-act="${okAct}" data-key="${esc(key)}">${esc(okLabel)}</button></div>`,true)
}
const ozTplShopChecks=(name,sel,list)=>{
 const set=new Set(sel||[])
 const ss=(list||ozonShops()).map(s=>`<label class="pick" style="display:block;margin:4px 0"><input type="checkbox" name="${name}" value="${s.i}" ${set.has(s.i)?'checked':''}> ${esc(s.short)} <small>${esc(s.scheme)}</small></label>`).join('')
 return ss||'<small class="muted">当前没有已授权店铺</small>'
}
const ozTplCatOptions=cur=>`<option value="">不限类目</option>${ozCategoryAttr.map(c=>`<option value="${esc(c.cat)}" ${cur===c.cat?'selected':''}>${esc(c.cat)}</option>`).join('')}`

// —— 模板管理页 ——
const ozTplPanel=(head,rows)=>'<div class="tplTbl">'+panel(head,rows)+'</div>'
function ozTemplateCenter(){
 const tab=state.ozTplType||'product'
 const cnt=ty=>ozDb.templates.filter(t=>t.type===ty).length
 const segs=[['product','商品模板',cnt('product'),'商品骨架 · 引用物流 / 定价 / 尺码表'],['sizechart','尺码表模板',cnt('sizechart'),'尺码维度 · 尺码行'],['logistics','物流模板',cnt('logistics'),'重量 · 包装尺寸 · 发货仓'],['pricing','定价模板',cnt('pricing'),'按采购成本算售价']]
 const tabsHtml=`<div class="tpTabs" style="grid-template-columns:repeat(4,minmax(0,1fr))">${segs.map(([k,l,n,note])=>`<button type="button" class="tpTab ${tab===k?'on':''}" data-act="ozTplTab" data-key="${k}"><span class="tpTabT">${l}</span><b>${n}</b><small>${note}</small></button>`).join('')}</div>`
 const primary=btn('＋ 新建'+OZ_TPL_TYPES[tab],'ozTplNew',tab,'primary')
 const head=`<div class="tpHead">
  <div class="tpHeadL"><h1>模板管理</h1><span class="tpSub">模板是商品骨架：按商品模板创建采集箱草稿（每店 1 份），草稿可存为模板；模板不改已发布商品卡</span></div>
  <div class="tpHeadR">${primary}</div>
 </div>`
 return `<div class="tpWrap">${head}${tabsHtml}${ozTplListTab(tab)}</div>`
}
function ozTplListTab(type){
 const all=ozDb.templates.filter(t=>t.type===type)
 let list=all.slice()
 if(state.ozTplSt)list=list.filter(t=>(t.status||'active')===state.ozTplSt)
 if(state.ozQ){const q=state.ozQ.toLowerCase();list=list.filter(t=>(t.id+t.name+((t.scope||{}).cat||'')+ozTplSummary(t)).toLowerCase().includes(q))}
 list.sort((a,b)=>String(b.updatedAt||'').localeCompare(String(a.updatedAt||'')))
 const pg=ozPage(list,10)
 state.ozTplPageIds=pg.rows.map(t=>t.id)
 const picked=(state.ozTplpick||[]).filter(id=>list.some(t=>t.id===id));state.ozTplpick=picked
 const canPick=roleOf()!=='只读'
 const toolbar=`<div class="tpBar"><div class="tpSearch">${icon('Search',15)}<input class="q" data-ozq value="${esc(state.ozQ||'')}" placeholder="搜索模板名称 / ID / 适用类目 / 摘要" aria-label="搜索模板"></div>
  <select data-oztplst aria-label="模板状态"><option value="">全部状态</option><option value="active" ${state.ozTplSt==='active'?'selected':''}>启用中</option><option value="disabled" ${state.ozTplSt==='disabled'?'selected':''}>已停用</option></select>
  <small>共 ${list.length} / ${all.length} 个${OZ_TPL_TYPES[type]}</small>${(state.ozQ||state.ozTplSt)?'<button type="button" class="tpClear" data-act="ozTplClear">清空筛选</button>':''}</div>`
 const pickCell=t=>canPick?`<input type="checkbox" data-oztplpick="${esc(t.id)}" ${picked.includes(t.id)?'checked':''} aria-label="选择${esc(t.name)}">`:''
 const allChecked=pg.rows.length&&pg.rows.every(t=>picked.includes(t.id))
 const pickHead=canPick?(pg.rows.length?`<input type="checkbox" data-act="ozTplPickAll" ${allChecked?'checked':''} aria-label="全选当前页">`:''):''
 const bulk=canPick&&picked.length?`<div class="bulkDock"><small>已选 <b>${picked.length}</b> 项${pg.pages>1?'（跨页保留）':''}</small><span class="bulkSep"></span><button type="button" class="bulkBtn primary" data-act="ozTplBatchOn">批量启用</button><button type="button" class="bulkBtn" data-act="ozTplBatchOffAsk">批量停用</button><button type="button" class="bulkBtn" data-act="ozTplBatchCopy">批量复制</button><button type="button" class="bulkBtn danger" data-act="ozTplBatchDelAsk">批量删除</button><button type="button" class="bulkBtn ghost" data-act="ozTplClearPick">取消选择</button><small class="bulkHint">模板只作用于草稿，不回写已发布商品卡</small></div>`:''
 const meta=t=>`<div class="tpName"><b>${esc(t.name)}</b><div class="tpMeta"><code>${esc(t.id)}</code><span>v${t.version||1}</span><span>${esc(String(t.updatedAt||'—').slice(5,16))} · ${esc(ozMember(t.by).name||'—')}</span></div></div>`
 const sumCell=t=>{const tx=ozTplSummary(t);return `<div class="ozTplSum" title="${esc(tx)}">${esc(ozTplBrief(t))}</div>`}
 const skuCell=t=>{const chips=[];if(t.attrs&&Object.keys(t.attrs).length>2)chips.push('属性 '+(Object.keys(t.attrs).length-2)+' 项');if((t.tier||[]).length)chips.push('规格 '+t.tier.map(x=>x.name).filter(Boolean).join(' × '));if((t.skus||[]).length&&(t.tier||[]).length)chips.push('SKU '+t.skus.length+' 个');if((t.images||[]).length)chips.push('主图 '+t.images.length+' 张');return chips.length?chips.map(x=>`<span class="ozMini">${esc(x)}</span>`).join(''):'<small class="muted">—</small>'}
 const scopeCell=t=>`<b>${esc((t.scope||{}).cat||'不限类目')}</b><br><small>${ozTplShops(t).length?ozTplShops(t).map(i=>esc(ozShop(i).short)).join('、'):'全部店铺'}</small>`
 const moreBtn=t=>`<button type="button" class="dxMoreBtn" data-act="ozTplMore" data-key="${esc(t.id)}" title="更多操作" aria-label="更多操作">⋯</button>`
 const acts=t=>{
  const primary=t.type==='product'?btn('创建商品','ozTplCreate',t.id,'primary'):t.type==='pricing'?btn('试算','ozTplCalc',t.id,'primary'):btn('编辑','ozTplEdit',t.id,'primary')
  const edit=(t.type==='product'||t.type==='pricing')?btn('编辑','ozTplEdit',t.id):''
  return `<div class="tpActs">${primary}${edit}${moreBtn(t)}</div>`
 }
 let banner='',cols=[],rows=[]
 if(type==='product'){
  banner=`<div class="apiBanner"><b>商品模板 · 商品骨架（本地模板，Ozon Seller API 无模板级 CRUD）· 通过引用组合物流模板 / 定价模板 / 尺码表模板</b><span>编辑器与采集箱「编辑商品」同一套左右分栏：基本信息与类目（两级类目树）/ 类目属性 / 商品规格与 SKU（规格维度 → 自动生成 SKU 组合 · 采购成本 ¥）/ 媒体主图 / 价格 / 物流与库存 / 尺码表 / 商品详情。引用只存 id 不存副本：改一次被引用模板，引用它的商品模板与下次创建的商品自动生效。点「创建商品」选目标店铺（可多选）→ 每店生成 1 份采集箱草稿（展开物流 / 定价 / 尺码表、按货号前缀生成不重复 offer_id）；模板不写入已有草稿（只新建草稿），草稿反过来可「存为模板」。</span></div>`
  rows=pg.rows.map(t=>[pickCell(t),meta(t),scopeCell(t),sumCell(t),skuCell(t),`<span class="ozNowrap"><b>${ozTplCreated(t.id)}</b> <small>份</small></span>`,ozTplStateTag(t),acts(t)])
  cols=[pickHead,'模板 / 更新','适用类目 / 店铺','字段摘要 · 引用链（物流 / 定价 / 尺码表）','规格 / SKU / 主图','已创建商品','状态','操作']
 }else if(type==='sizechart'){
  banner=`<div class="apiBanner"><b>尺码表模板 · 服装 / 鞋靴类目尺码表（本地模板；Ozon 商品侧按尺码表属性随 /v3/product/import 提交）</b><span>自有区块：适用类目 × 适用店铺、尺码维度列（如 胸围 / 衣长 / 肩宽 cm）、尺码行（尺码值 RU / EU → 各维度数值 / 区间）、说明。服装 / 鞋靴叶子类目（服装 / T恤、鞋靴 / 运动鞋）的草稿在「编辑商品 → 尺码表」选择本表并参与预检；商品模板通过引用槽 sizeChartTplId 引用，创建商品时自动写入草稿。被商品模板引用时删除保护（可停用）。</span></div>`
  rows=pg.rows.map(t=>{const refs=ozTplRefUsers(t.id);return [pickCell(t),meta(t),scopeCell(t),`${(t.cols||[]).map(c=>`<span class="ozMini">${esc(c)}</span>`).join('')||'<small class="muted">—</small>'}`,`<b>${(t.rows||[]).length}</b> <small>行</small><br><small>${esc((t.rows||[]).slice(0,2).map(r=>r.size).join(' / ')||'—')}${(t.rows||[]).length>2?' …':''}</small>`,refs.length?`<span class="ozNowrap"><b>${refs.length}</b> <small>个商品模板</small></span><br><small>${esc(refs.map(x=>x.id).join('、'))}</small>`:'<small class="muted">未被引用</small>',ozTplStateTag(t),acts(t)]})
  cols=[pickHead,'模板 / 更新','适用类目 / 店铺','尺码维度列','尺码行','被商品模板引用','状态','操作']
 }else if(type==='logistics'){
  banner=`<div class="apiBanner"><b>物流模板 · 本地模板（Ozon Seller API 无物流模板接口）</b><span>只保存商品侧物流字段：重量 weight（0–25 kg）/ 包装尺寸 dim（cm）/ 发货仓 warehouseId。仓库由「仓储与供货 → 仓库与配送」维护（FBO / FBS / rFBS / FBP），模板只引用仓库 id：创建商品时仓库不属于目标店铺则改用该店默认仓并提示；不绑仓库的模板只写重量尺寸。</span></div>`
  rows=pg.rows.map(t=>{const w=ozWarehouses.find(x=>x.id===t.warehouseId),refs=ozTplRefUsers(t.id);return [pickCell(t),meta(t),scopeCell(t),`<b>${t.weight} kg</b><br><small>${ozDimTxt(t.dim)}</small>`,`${w?esc(w.name)+' <small>（'+esc(w.kind)+'）</small>':'<small class="muted">不绑仓（用各店默认仓）</small>'}`,`<small>${esc(t.note||'—')}</small>`,refs.length?`<span class="ozNowrap"><b>${refs.length}</b> <small>个商品模板</small></span><br><small>${esc(refs.map(x=>x.id).join('、'))}</small>`:'<small class="muted">未被引用</small>',ozTplStateTag(t),acts(t)]})
  cols=[pickHead,'模板 / 更新','适用类目 / 店铺','重量 / 包装尺寸','发货仓','说明','被商品模板引用','状态','操作']
 }else{
  banner=`<div class="apiBanner"><b>定价模板 · 本地模板（Ozon Seller API 无定价模板 API）</b><span>公式：售价 ₽ =（采购成本 ¥ + 固定成本 + 国内运费 + 包装 + 头程 + [目标利润]）× 汇率 ${OZ_FX} ÷（1 − 佣金 − 收单 − 广告 − 折扣预留 − 目标毛利）→ 取整。创建商品时按每个 SKU 的采购成本算售价，并写划线价 oldPrice（1.3×）/ 最低价 minPrice（0.85×）；发布后改价走 /v1/product/import/prices（同商品每小时最多 10 次）。点「试算」按采购成本看售价与毛利估算。</span></div>`
  rows=pg.rows.map(t=>{const fm=ozPricingFormula(t);const base='采购成本'+(fm.fixed?' + 固定 '+fm.fixed:'')+(fm.extra?' + 费用 '+fm.extra:'')+(fm.profitAmt?' + 利润 '+fm.profitAmt:'');const rate=['佣金 '+fm.comm+'%','收单 '+fm.txn+'%',fm.ads?'广告 '+fm.ads+'%':'',fm.disc?'折扣 '+fm.disc+'%':'',fm.margin?'毛利 '+fm.margin+'%':'','利润 ¥'+fm.profitAmt].filter(Boolean).join(' · ');const refs=ozTplRefUsers(t.id);return [pickCell(t),meta(t),scopeCell(t),`<b>(${esc(base)}) × ${OZ_FX} ÷ (1 − ${(fm.rates+fm.margin).toFixed(1)}%)</b><br><small>→ ${ozRoundTxt(t.round)}</small>`,`费合计 ${(fm.rates+fm.margin).toFixed(1)}%<br><small>${esc(rate)}</small>`,refs.length?`<span class="ozNowrap"><b>${refs.length}</b> <small>个商品模板</small></span><br><small>${esc(refs.map(x=>x.id).join('、'))}</small>`:'<small class="muted">未被引用</small>',ozTplStateTag(t),acts(t)]})
  cols=[pickHead,'模板 / 更新','适用类目 / 店铺','公式','费率 / 说明','被商品模板引用','状态','操作']
 }
 return `<details class="tpNote"><summary>口径与引用关系说明</summary>${banner}</details>${toolbar}${pg.rows.length?ozTplPanel(cols,rows):empty('暂无符合条件的'+OZ_TPL_TYPES[type]+'，点右上角「＋ 新建'+OZ_TPL_TYPES[type]+'」。')}${bulk}${ozPager(pg)}`
}

// ================= 物流 / 定价模板编辑器（左右分栏 · 实时校验 · 实时试算） =================
let ozTplForm=null
// 编号按类型分段：商品 TP-1xx / 物流 TP-2xx / 定价 TP-3xx / 尺码表 TP-4xx
function ozTplNextId(type){
 const base=type==='product'?100:type==='logistics'?200:type==='sizechart'?400:300
 const max=ozDb.templates.filter(t=>t.type===type).reduce((m,t)=>Math.max(m,(+String(t.id).slice(3)||0)-base),0)
 return 'TP-'+(base+max+1)
}
function ozTplFormRead(){
 if(!ozTplForm)return null
 const v=id=>{const el=document.getElementById(id);return el?String(el.value==null?'':el.value).trim():''}
 const f=ozTplForm
 f.name=v('ozTName');f.status=v('ozTSt')||'active'
 f.scope={cat:v('ozTCat'),shops:[...document.querySelectorAll('dialog input[name="ozTShops"]:checked')].map(x=>+x.value)}
 const noteEl=document.getElementById('ozTNote');f.note=noteEl?noteEl.value:''
 if(f.type==='logistics'){
  f.weight=+v('ozTWeight')||0;f.dim={l:+v('ozTL')||0,w:+v('ozTW')||0,h:+v('ozTH')||0}
  const chk=document.querySelector('dialog input[name="ozTPlWhPick"]:checked');f.warehouseId=chk?chk.value:''
 }else if(f.type==='pricing'){
  ;['cost','domesticShip','packaging','firstLeg','commissionPct','txnPct','adsPct','profitVal','discountPct'].forEach(k=>{f[k]=+v('ozP_'+k)||0})
  f.profitMode=v('ozP_mode')||'margin';f.round=v('ozP_round')||'10'
 }
 return f
}
function ozTplLogiChecks(f){
 const out=[],add=(ok,label,hint='')=>out.push({ok:!!ok,label,hint})
 add(!!(f.name||'').trim(),'模板名称')
 add(!f.scope.cat||ozCategoryAttr.some(c=>c.cat===f.scope.cat),'适用类目',f.scope.cat||'不限类目')
 add(f.weight>0&&f.weight<=25,'重量（kg · 0–25）',f.weight>0?f.weight+' kg':'未填写')
 add(f.dim.l>0&&f.dim.w>0&&f.dim.h>0,'包装尺寸（长 × 宽 × 高 cm）',f.dim.l>0?`${f.dim.l}×${f.dim.w}×${f.dim.h} cm`:'未填写完整')
 const w=f.warehouseId?ozWarehouses.find(x=>x.id===f.warehouseId):null
 add(!f.warehouseId||!!w,'发货仓',f.warehouseId?(w?w.name+' · '+w.kind:'仓库不存在'):'不绑仓（创建时用各店默认仓）')
 return out
}
function ozTplPriceChecks(f){
 const fm=ozPricingFormula(f),out=[],add=(ok,label,hint='')=>out.push({ok:!!ok,label,hint})
 add(!!(f.name||'').trim(),'模板名称')
 add(!f.scope.cat||ozCategoryAttr.some(c=>c.cat===f.scope.cat),'适用类目',f.scope.cat||'不限类目')
 add(fm.valid,'费率与成本参数',fm.valid?'费率与毛利合计 '+(fm.rates+fm.margin).toFixed(1)+'%（须 < 95%）· 各项非负':'费率与毛利合计须 < 95%，且各项不得为负')
 add((f.profitMode||'margin')!=='margin'||f.profitVal>0,'目标毛利率',(f.profitMode||'margin')==='margin'?(f.profitVal>0?f.profitVal+'%':'须大于 0'):'固定利润模式 ¥'+(+f.profitVal||0))
 return out
}
function ozTplWhPickHtml(cur){
 const list=ozWarehouses.filter(w=>((w.active!==false&&(w.status||'active')!=='archived')||w.id===cur))
 const pick=(id,title,sub)=>`<label class="ozWhPick"><input type="radio" name="ozTPlWhPick" value="${esc(id)}" ${cur===id?'checked':''}><span><b>${esc(title)}</b><small>${esc(sub)}</small></span></label>`
 return `<div class="ozWhList">${pick('','不绑仓','创建商品时保留各店默认仓，只写重量与尺寸')}${list.map(w=>pick(w.id,w.name,`${w.kind} · ${ozShop(w.shop).short}${w.cutoff?' · 截单 '+w.cutoff:''}${w.city?' · '+w.city:''}`)).join('')}</div>`
}
function ozTplEditModal(type,id){
 let t=id?ozTplById(id):null
 if(!t)t={id:'',type,name:'',status:'active',version:1,scope:{cat:'',shops:[]},weight:.3,dim:{l:20,w:12,h:5},warehouseId:'',note:'',cost:0,domesticShip:2,packaging:1,firstLeg:0,commissionPct:11.5,txnPct:1.5,adsPct:5,profitMode:'margin',profitVal:20,discountPct:0,round:'10'}
 ozTplForm=JSON.parse(JSON.stringify(t));ozTplForm._new=!id
 const f=ozTplForm,isNew=f._new,isLogi=type==='logistics'
 const rec=isNew?f:(ozTplById(id)||f),refs=rec.id?ozTplRefUsers(rec.id):[]
 const meta=`<dl class="ozEdMeta"><dt>模板</dt><dd>${rec.id?esc(rec.id)+' v'+(rec.version||1):'新建'}</dd><dt>更新时间</dt><dd>${esc(rec.updatedAt||'—')}${rec.by?' · '+esc(ozMember(rec.by).name||''):''}</dd><dt>被引用</dt><dd>${refs.length?refs.length+' 个商品模板（'+esc(refs.map(x=>x.id).join('、'))+'）':'未被引用'}</dd></dl>`
 const side=`<aside class="ozEdSide">
  <div class="ozEdCard"><h4>模板信息</h4>
   <label class="ozTlFld">模板名称<input id="ozTName" value="${esc(f.name||'')}" placeholder="${isLogi?'如：轻小件 · FBS 标准仓':'如：数码小件 · 标准定价'}"></label>
   <label class="ozTlFld">状态<select id="ozTSt"><option value="active" ${(f.status||'active')==='active'?'selected':''}>启用中</option><option value="disabled" ${f.status==='disabled'?'selected':''}>已停用</option></select></label>
   ${meta}
  </div>
  <div class="ozEdCard"><h4>适用范围 <small>不勾店铺 = 全部店铺</small></h4>
   <label class="ozTlFld">适用类目<select id="ozTCat">${ozTplCatOptions((f.scope||{}).cat)}</select></label>
   <div class="ozEdShops">${ozTplShopChecks('ozTShops',(f.scope||{}).shops)}</div>
  </div>
  ${isLogi?ozTplCheckBox('ozLogiChecks',ozTplLogiChecks(f)):`<div class="ozEdCard"><h4>公式摘要</h4><p class="hintTxt" id="ozPrSideDesc">${esc(ozPricingFormula(f).desc)}</p><small class="hintTxt">汇率固定 ${OZ_FX}（1 ¥ ≈ ¥0.075 的反向口径 · 1 ₽ ≈ ¥0.075）；右侧改参数实时刷新。</small></div>${ozTplCheckBox('ozPrChecks',ozTplPriceChecks(f))}`}
 </aside>`
 let main=''
 if(isLogi){
  main=`<section class="ozEdMain">
   <div class="ozEdSec"><h4>1 · 重量与包装尺寸<small>随 /v3/product/import 写入草稿 weight / 重量尺寸 · 体积重 = 长×宽×高 ÷ 6000</small></h4>
    <div class="ozEdRow"><label>重量 (kg) <em>上限 25 kg</em><input id="ozTWeight" type="number" step="0.01" min="0" max="25" value="${f.weight||0}"></label><label>包装长 (cm)<input id="ozTL" type="number" min="0" step="1" value="${(f.dim||{}).l||0}"></label><label>宽 (cm)<input id="ozTW" type="number" min="0" step="1" value="${(f.dim||{}).w||0}"></label><label>高 (cm)<input id="ozTH" type="number" min="0" step="1" value="${(f.dim||{}).h||0}"></label></div>
    <div class="ozDlgMeta"><span>包装尺寸 <b id="ozLogiDim">${ozDimTxt(f.dim)}</b></span><span>体积重 <b id="ozLogiVol">—</b></span><span>计费重（取实重与体积重较大者）<b id="ozLogiBill">—</b></span></div>
   </div>
   <div class="ozEdSec"><h4>2 · 发货仓<small>引用仓库 id · 创建商品时仓库不属于目标店铺会改用该店默认仓并提示</small></h4>
    ${ozTplWhPickHtml(f.warehouseId||'')}
    <p class="hintTxt">仓库由「仓储与供货 → 仓库与配送」维护（FBO / FBS / rFBS / FBP）；不绑仓时创建商品保留该店默认仓，只写重量与尺寸。</p>
   </div>
   <div class="ozEdSec"><h4>3 · 说明<small>给同事看的模板用途 / 注意事项，不写入商品</small></h4>
    <textarea id="ozTNote" class="ozDDesc" rows="3" placeholder="如：重量 ≤ 0.5kg 的轻小件，使用 FBS 莫斯科一号仓。">${esc(f.note||'')}</textarea>
   </div>
  </section>`
 }else{
  const fm=ozPricingFormula(f),unit=(f.profitMode||'margin')==='amount'?'¥':'%'
  main=`<section class="ozEdMain">
   <div class="ozEdSec"><h4>1 · 成本构成（¥）<small>采购成本在创建商品时取每个 SKU 的 cost；这里只填加在采购成本之外的费用</small></h4>
    <div class="ozEdRow">
     <label>固定成本 ¥ <em>加在采购成本外</em><input id="ozP_cost" data-ozp="1" type="number" step="0.01" min="0" value="${+f.cost||0}"></label>
     <label>国内运费 ¥<input id="ozP_domesticShip" data-ozp="1" type="number" step="0.01" min="0" value="${f.domesticShip??0}"></label>
     <label>包装费 ¥<input id="ozP_packaging" data-ozp="1" type="number" step="0.01" min="0" value="${f.packaging??0}"></label>
     <label>头程运费 ¥<input id="ozP_firstLeg" data-ozp="1" type="number" step="0.01" min="0" value="${f.firstLeg??0}"></label>
    </div>
   </div>
   <div class="ozEdSec"><h4>2 · 平台费率（%）<small>从售价（折人民币）中扣除的平台与营销费用</small></h4>
    <div class="ozEdRow">
     <label>平台佣金 %<input id="ozP_commissionPct" data-ozp="1" type="number" step="0.1" min="0" value="${f.commissionPct??11.5}"></label>
     <label>收单费 %<input id="ozP_txnPct" data-ozp="1" type="number" step="0.1" min="0" value="${f.txnPct??1.5}"></label>
     <label>广告预留 %<input id="ozP_adsPct" data-ozp="1" type="number" step="0.1" min="0" value="${f.adsPct??0}"></label>
     <label>活动折扣预留 %<input id="ozP_discountPct" data-ozp="1" type="number" step="0.1" min="0" value="${f.discountPct??0}"></label>
    </div>
    <div class="ozDlgMeta"><span>费率合计 <b id="ozPrRateSum">${fm.rates.toFixed(1)}%</b></span><span>分母剩余（含毛利）<b id="ozPrDenom">${(100-fm.rates-fm.margin).toFixed(1)}%</b></span></div>
   </div>
   <div class="ozEdSec"><h4>3 · 利润与取整<small>目标利润作用在分子（¥）或分母（毛利 %）</small></h4>
    <div class="ozEdRow">
     <label>目标利润方式<select id="ozP_mode" data-ozp="1"><option value="margin" ${(f.profitMode||'margin')!=='amount'?'selected':''}>目标毛利率（%）</option><option value="amount" ${f.profitMode==='amount'?'selected':''}>固定利润（¥）</option></select></label>
     <label>目标值 <em id="ozPrValUnit">${unit}</em><input id="ozP_profitVal" data-ozp="1" type="number" step="0.1" min="0" value="${f.profitVal??0}"></label>
     <label>取整方式<select id="ozP_round" data-ozp="1"><option value="10" ${f.round==='10'?'selected':''}>取整到 10 ₽</option><option value="1" ${f.round==='1'?'selected':''}>取整到 1 ₽</option><option value=".90" ${f.round==='.90'?'selected':''}>尾数 .90</option></select></label>
    </div>
   </div>
   <div class="ozEdSec"><h4>4 · 实时试算<small>按采购成本 3 档预览售价与预期净利 · 粗算以财务结算为准</small></h4>
    <div id="ozPrLive">${ozTplPriceLiveHtml(f)}</div>
    <p class="ozPrBad" id="ozPrWarn"></p>
   </div>
   <div class="ozEdSec"><h4>5 · 说明<small>给同事看的模板用途 / 定价策略，不写入商品</small></h4>
    <textarea id="ozTNote" class="ozDDesc" rows="3" placeholder="如：数码小件标准定价，目标毛利 20%，取整到 10 ₽。">${esc(f.note||'')}</textarea>
   </div>
  </section>`
 }
 ozTplDlg((isNew?'新建':'编辑')+' · '+OZ_TPL_TYPES[type]+(isNew?'':'「'+esc(t.name)+'」v'+(t.version||1)),side,main,{tip:'模板只作用于采集箱草稿，不回写已发布商品卡',okLabel:'保存模板',okAct:'ozTplSave'})
 if(isLogi)ozTplLogiLive();else ozTplPriceLive(false)
}
function ozTplLogiLive(){
 if(!ozTplForm||!document.getElementById('ozLogiChecks'))return
 const f=ozTplFormRead();if(!f)return
 const vol=f.dim.l>0&&f.dim.w>0&&f.dim.h>0?f.dim.l*f.dim.w*f.dim.h/6000:0
 ozTplSetText('ozLogiDim',ozDimTxt(f.dim))
 ozTplSetText('ozLogiVol',vol>0?vol.toFixed(2)+' kg':'—')
 const bill=vol>0||f.weight>0?Math.max(vol,f.weight||0):0
 ozTplSetText('ozLogiBill',bill>0?bill.toFixed(2)+' kg':'—',vol>f.weight?'#b45309':'')
 ozTplCheckRefresh('ozLogiChecks',ozTplLogiChecks(f))
}
function ozTplPriceLiveHtml(f){
 const fm=ozPricingFormula(f)
 if(!fm.valid)return '<p class="hintTxt" style="color:#c2372b">参数无效：费率与毛利合计须低于 95%，且成本 / 费率 / 利润不得为负。</p>'
 const tiers=[20,50,100]
 return `<table class="ozTplMini ozPrLive"><thead><tr><th>采购成本</th><th>售价（₽）</th><th>折合人民币</th><th>预期净利（¥）</th><th>净利率</th></tr></thead><tbody>${tiers.map(cny=>{const price=fm.calc(cny),rub=price/OZ_FX,fee=rub*fm.rates/100,profit=rub-(cny+fm.fixed+fm.extra)-fee;return `<tr><td>¥${cny.toFixed(2)}</td><td><b style="color:#3f2fd0">${ozMoney(price)}</b></td><td>¥${rub.toFixed(2)}</td><td style="color:${profit>=0?'#137a4b':'#c2372b'};font-weight:600">¥${profit.toFixed(2)}</td><td>${rub?(profit/rub*100).toFixed(1):'0.0'}%</td></tr>`}).join('')}</tbody></table>
  <p class="hintTxt">售价 ₽ = ${esc(fm.desc)}（汇率 ${OZ_FX}）· 划线价 = 售价 × 1.3，最低价 = 售价 × 0.85</p>`
}
function ozTplPriceLive(snap=true){
 if(!ozTplForm||!document.getElementById('ozPrChecks'))return
 const f=ozTplFormRead();if(!f)return
 const fm=ozPricingFormula(f),rest=100-fm.rates-fm.margin
 ozTplSetText('ozPrRateSum',fm.rates.toFixed(1)+'%')
 ozTplSetText('ozPrDenom',rest.toFixed(1)+'%',rest<5?'#c2372b':'')
 ozTplSetText('ozPrValUnit',(f.profitMode||'margin')==='amount'?'¥':'%')
 const live=document.getElementById('ozPrLive');if(live)live.innerHTML=ozTplPriceLiveHtml(f)
 const warn=document.getElementById('ozPrWarn');if(warn)warn.textContent=fm.valid?'':'当前参数算不出有效售价，请先修正费率 / 利润。'
 const sd=document.getElementById('ozPrSideDesc');if(sd)sd.textContent=fm.desc
 if(snap)ozTplCheckRefresh('ozPrChecks',ozTplPriceChecks(f))
}
function ozTplSaveDo(){
 const f=ozTplFormRead();if(!f)return
 const type=f.type||'logistics'
 if(!(f.name||'').trim())return notify('请填写模板名称')
 if(f.scope.cat&&!ozCategoryAttr.some(c=>c.cat===f.scope.cat))return notify('请选择有效的 Ozon 类目，或改为不限类目')
 if(type==='logistics'){
  if(!(f.weight>0&&f.weight<=25))return notify('重量需在 0–25 kg 之间')
  if(!(f.dim.l>0&&f.dim.w>0&&f.dim.h>0))return notify('请填写完整的包装尺寸（长 × 宽 × 高 cm）')
  if(f.warehouseId&&!ozWarehouses.some(w=>w.id===f.warehouseId))return notify('所选发货仓不存在，请重新选择')
 }else if(type==='pricing'){
  if(!ozPricingFormula(f).valid)return notify('费用和利润须非负，费率、折扣与毛利合计须低于 95%')
  if((f.profitMode||'margin')==='margin'&&!(f.profitVal>0))return notify('目标毛利率必须大于 0')
 }
 const now=nowStr().slice(5,16)
 const rec={...f,by:state.user,updatedAt:now};delete rec._new
 if(f._new){
  rec.id=ozTplNextId(type);rec.version=1;rec.status=rec.status||'active'
  ozDb.templates.unshift({...rec,type})
  ozSave();dialog.close();notify('已新建'+OZ_TPL_TYPES[type]+' '+rec.id+' · '+rec.name);ozTplForm=null;return render()
 }
 const old=ozTplById(f.id);if(!old)return
 delete rec.id
 Object.assign(old,rec);old.version=(old.version||1)+1;ozTplForm=null
 ozSave();dialog.close();notify('已保存'+OZ_TPL_TYPES[type]+' '+old.id+'（v'+old.version+'）：被引用的商品模板与下次创建商品自动生效');render()
}

// —— 试算弹窗（快捷成本档位 + 费用明细） ——
function ozTplCalcHtml(t,cost){
 const fm=ozPricingFormula(t),price=fm.calc(cost),cny=Math.max(0,+cost||0)
 if(!fm.valid||!(+cost>0))return '<p class="hintTxt">请检查模板参数并输入正数采购成本。</p>'
 const rubToCny=price/OZ_FX,fee=rubToCny*fm.rates/100,profit=rubToCny-(cny+fm.fixed+fm.extra)-fee
 return `<div class="wrap"><table><tbody>
  ${ozRow('采购成本（¥）',`<b>¥${cny}</b>`)}
  ${ozRow('售价（₽）',`<b style="font-size:16px;color:#3f2fd0">${ozMoney(price)}</b>`)}
  ${ozRow('折合人民币',`¥${rubToCny.toFixed(2)}（1 ₽ ≈ ¥0.075）`)}
  ${ozRow('成本合计',`采购 ¥${cny} + 固定/运费/包装/头程 ¥${(fm.fixed+fm.extra).toFixed(2)}${fm.profitAmt?' · 目标利润另计 ¥'+fm.profitAmt:''}`)}
  ${ozRow('费用估算',`佣金 ${fm.comm}% · 收单 ${fm.txn}% · 广告 ${fm.ads}% · 折扣预留 ${fm.disc}% ≈ ¥${fee.toFixed(2)}`)}
  ${ozRow('预期净利',`<b style="color:${profit>=0?'#137a4b':'#c2372b'}">¥${profit.toFixed(2)}</b>（占售价 ${price?(profit/rubToCny*100).toFixed(1):'0.0'}%）`)}
 </tbody></table></div>`
}
function ozTplCalcModal(id){
 const t=ozTplById(id);if(!t)return
 const cost=(products[0]&&products[0].cost)||40
 modal('定价试算 · '+esc(t.name),`<p class="hintTxt">本地模板，不调用 Ozon 接口。公式：售价 ₽ = ${esc(ozPricingFormula(t).desc)}（汇率 ${OZ_FX}）。仅作定价参考，实际利润以财务模块结算为准。</p>
  <label class="ozTlFld">采购成本（¥）<input id="ozCalcCost" type="number" min="0" step="0.01" data-ozcalccost="${esc(t.id)}" value="${cost}"></label>
  <div class="ozTplQuick">${[20,50,100,200].map(c=>`<button type="button" data-act="ozCalcQuick" data-key="${esc(t.id)}:${c}">采购成本 ¥${c}</button>`).join('')}</div>
  <div id="ozCalcOut" style="margin-top:10px">${ozTplCalcHtml(t,cost)}</div>
  <div class="actions">${btn('关闭','draftCancel')}</div>`,true)
}

// ================= 商品模板编辑器（与采集箱「编辑商品」同一套左右分栏骨架） =================
let ozTplProd=null // {rec, catOpen, catL1}
const ozTplProdBlank=()=>({id:'',type:'product',name:'',status:'active',version:1,scope:{cat:'',shops:[]},title:'',desc:'',brand:'Нет бренда',attrs:{},tier:[],skus:[{spec:'',offerId:'',cost:0,price:0}],images:[],price:0,oldPrice:0,minPrice:0,stock:0,weight:.3,dim:{l:20,w:12,h:5},warehouseId:'',logisticsTplId:'',pricingTplId:'',sizeChartTplId:'',offerPrefix:'SKU',note:''})
function ozTplProdOpen(id){
 const t=id?ozTplById(id):null
 ozTplProd={rec:JSON.parse(JSON.stringify(t||ozTplProdBlank())),catOpen:false,catL1:null}
 if(!Array.isArray(ozTplProd.rec.tier))ozTplProd.rec.tier=[]
 if(!Array.isArray(ozTplProd.rec.skus)||!ozTplProd.rec.skus.length)ozTplProd.rec.skus=[{spec:'',offerId:'',cost:0,price:0}]
 if(!Array.isArray(ozTplProd.rec.images))ozTplProd.rec.images=[]
 if(!ozTplProd.rec.dim)ozTplProd.rec.dim={l:20,w:12,h:5}
 if(!ozTplProd.rec.scope)ozTplProd.rec.scope={cat:'',shops:[]}
 ozTplProdModal()
}
function ozTplProdRerender(){const dl=document.querySelector('dialog[open]'),sc=dl?dl.scrollTop:0;ozTplProdModal();const d2=document.querySelector('dialog[open]');if(d2)d2.scrollTop=sc}
const ozTfHasTier=rec=>(rec.tier||[]).some(t=>(t.options||[]).length)
function ozTfSkuRead(){
 const tb=document.getElementById('ozTfSkuBody');if(!tb)return (ozTplProd.rec.skus||[]).slice()
 return [...tb.querySelectorAll('tr[data-i]')].map(tr=>{
  const o=(ozTplProd.rec.skus||[])[+tr.dataset.i]||{},g=f=>{const el=tr.querySelector('[data-f="'+f+'"]');return el?el.value.trim():''}
  return {...o,tiers:o.tiers||[],spec:o.spec||'',offerId:g('offerId'),cost:+g('cost')||0,price:+g('price')||0}
 })
}
function ozTfSkuRowsInner(){
 const skus=ozTplProd.rec.skus||[]
 if(!skus.length)return `<tr class="ozSkuEmpty"><td colspan="5">还没有 SKU 组合：先给规格填写「规格名」，再在规格值里输入并回车添加（至少 1 个），SKU 行会自动生成。</td></tr>`
 const many=skus.length>1
 return skus.map((s,i)=>`<tr data-i="${i}"><td class="ozSkuSpec">${esc((s.tiers||[]).join(' / ')||s.spec||'—')}</td><td><input data-f="offerId" value="${esc(s.offerId||'')}" placeholder="留空则创建时自动生成"></td><td><input data-f="cost" type="number" step="0.01" min="0" value="${+s.cost||0}"></td><td><input data-f="price" type="number" value="${+s.price||0}"></td><td>${many?`<button type="button" class="text" data-act="ozTfSkuDel" data-key="${i}">删除</button>`:''}</td></tr>`).join('')
}
function ozTfSkuTableHtml(){
 const rec=ozTplProd.rec
 if(!ozTfHasTier(rec))return ''
 return `<div class="ozSkuBar">SKU 列表 · 共 <b>${(rec.skus||[]).length}</b> 个变体 SKU</div><div class="ozSkuScroll"><table class="ozSkuTbl"><thead><tr><th>规格值（组合）</th><th>SKU 货号 offer_id（预设）</th><th>采购成本（¥）</th><th>售价（₽ · 可留 0）</th><th></th></tr></thead><tbody id="ozTfSkuBody">${ozTfSkuRowsInner()}</tbody></table></div>`
}
function ozTplImgsInner(){
 const imgs=ozTplProd.rec.images||[],n=imgs.length
 return imgs.map((s,i)=>`<div class="ozImgT ${i===0?'main':''}">${ozImgThumb(s)}${i===0?'<b class="ozImgMain">主图</b>':''}<div class="ozImgActs">${i>0?`<button type="button" data-act="ozTfImgMain" data-key="${i}" title="设为第一张主图">设为主图</button>`:''}<button type="button" data-act="ozTfImgDel" data-key="${i}" title="移除这张图">移除</button></div></div>`).join('')
  +(n<10?`<label class="ozImgAdd" title="上传本地图片，创建商品时带到草稿">${icon('Plus',18)}<small>上传图片</small><input type="file" accept="image/*" multiple data-oztfimg hidden></label>`:'')
  +(!n?'<p class="ozImgEmpty">模板主图选填：上传后创建商品时带到草稿；草稿也可自行上传。</p>':'')
}
function ozTplImgsRefresh(){
 const g=document.getElementById('ozTfImgGrid');if(!g)return
 g.innerHTML=ozTplImgsInner()
 const c=document.getElementById('ozTfImgCnt');if(c)c.textContent=(ozTplProd.rec.images||[]).length+' / 10'
}
function ozTplImgAdd(files){
 if(!ozTplProd)return
 ozDraftImgAdd(files,ozTplProd.rec.images,ozTplImgsRefresh)
}
function ozTplProdRefChange(field,val){
 if(!ozTplProd)return
 ozTplProdSnapDom()
 const rec=ozTplProd.rec
 if(field==='logisticsTplId'){
  rec.logisticsTplId=val
  const lg=ozTplById(val)
  if(lg){if(lg.weight>0)rec.weight=lg.weight;if(lg.dim&&+lg.dim.l>0)rec.dim={...lg.dim}}
 }else if(field==='pricingTplId')rec.pricingTplId=val
 else if(field==='sizeChartTplId')rec.sizeChartTplId=val
 ozTplProdRerender()
}
function ozTplProdSnapDom(){
 const st=ozTplProd;if(!st)return
 const rec=st.rec,g=id=>((document.getElementById(id)||{}).value||'').trim()
 rec.name=g('ozTName');rec.status=g('ozTSt')||'active'
 rec.title=g('ozTTitle');rec.brand=g('ozTBrand')||'Нет бренда';rec.offerPrefix=g('ozTPrefix')||'SKU'
 rec.desc=(document.getElementById('ozTDesc')||{}).value||''
 rec.scope.shops=[...document.querySelectorAll('dialog input[name="ozTShops"]:checked')].map(x=>+x.value)
 if(rec.scope.cat){
  const attrs={...(rec.attrs||{}),'名称':rec.title||'','品牌':rec.brand||''}
  ozCatAttrs(rec.scope.cat).forEach(([n],ix)=>{if(n==='名称'||n==='品牌')return;const el=document.getElementById('ozTfA_'+ix);if(el)attrs[n]=el.value.trim()})
  rec.attrs=attrs
 }else rec.attrs={}
 rec.logisticsTplId=((document.getElementById('ozTLg')||{}).value||'')
 rec.pricingTplId=((document.getElementById('ozTPr')||{}).value||'')
 rec.sizeChartTplId=((document.getElementById('ozTSc')||{}).value||'')
 rec.price=+g('ozTPrice')||0;rec.oldPrice=+g('ozTOld')||0;rec.minPrice=+g('ozTMin')||0;rec.stock=Math.round(+g('ozTStock')||0)
 rec.tier=ozTierReadDom(rec.tier,'ozTf');rec.skus=ozTfSkuRead()
 if(!(rec.tier||[]).length){
  rec.skus=[{spec:'',offerId:'',cost:+g('ozTfCost')||0,price:rec.price}]
 }else if(!ozTfHasTier(rec))rec.skus=[]
 if(!rec.logisticsTplId){rec.warehouseId=g('ozTWh')||'';rec.weight=+g('ozTWeight')||0;rec.dim={l:+g('ozTL')||0,w:+g('ozTW')||0,h:+g('ozTH')||0}}
 rec.note=(document.getElementById('ozTNote')||{}).value||''
}
function ozTfRegen(){
 const rec=ozTplProd.rec
 const res=ozSkuComboGen(rec.tier,rec.skus,rec.offerPrefix||'SKU',+rec.price||0,+((rec.skus||[])[0]||{}).cost||0)
 if(!res)return false
 rec.skus=res;return true
}
function ozTplProdChecks(rec){
 const out=[],add=(ok,label,hint='')=>out.push({ok:!!ok,label,hint})
 add(!!(rec.name||'').trim(),'模板名称')
 add(!!(rec.title||'').trim(),'商品名称（创建到草稿的 name）')
 add(!rec.scope.cat||ozCategoryAttr.some(c=>c.cat===rec.scope.cat),'适用类目',rec.scope.cat||'不限类目（属性随草稿类目填写）')
 if(rec.scope.cat){
  const miss=ozCatAttrs(rec.scope.cat).filter(([n,t,req])=>req==='必填'&&n!=='名称'&&n!=='品牌'&&!String((rec.attrs||{})[n]||'').trim()).map(([n])=>n)
  add(!miss.length,'必填属性',miss.length?'待填写：'+miss.join('、'):'已填写')
 }
 if((rec.tier||[]).length){
  const bad=rec.tier.some(t=>!(t.name||'').trim()||!(t.options||[]).length)
  add(!bad,'规格维度',bad?'每个规格需填写规格名并至少 1 个规格值':rec.tier.map(t=>t.name+'（'+t.options.length+' 值）').join(' × '))
 }
 const ids=(rec.skus||[]).map(s=>s.offerId||'').filter(Boolean)
 add(new Set(ids).size===ids.length,'SKU 预设货号不重复',ids.length?ids.length+' 个预设':'创建时自动生成')
 const lg=rec.logisticsTplId?ozTplRefLogi(rec):null
 add(!rec.logisticsTplId||!!(lg&&lg.status!=='disabled'),'引用物流模板',rec.logisticsTplId?(lg?(lg.status==='disabled'?'已停用，创建商品将跳过':'已引用 · '+lg.name):'引用失效'):'未引用（用模板自带物流字段）')
 const pr=rec.pricingTplId?ozTplRefPrice(rec):null
 add(!rec.pricingTplId||!!(pr&&pr.status!=='disabled'),'引用定价模板',rec.pricingTplId?(pr?(pr.status==='disabled'?'已停用，创建商品将跳过':'已引用 · '+pr.name):'引用失效'):'未引用（用模板预设售价）')
 const sc=rec.sizeChartTplId?ozTplRefSc(rec):null
 const scBad=sc&&rec.scope.cat&&sc.scope.cat&&sc.scope.cat!==rec.scope.cat
 add(!rec.sizeChartTplId||!!(sc&&sc.status!=='disabled'&&!scBad),'引用尺码表模板',rec.sizeChartTplId?(sc?(sc.status==='disabled'?'已停用，创建商品将跳过':scBad?'类目与尺码表不匹配（'+sc.scope.cat+'）':'已引用 · '+sc.name):'引用失效'):'未引用')
 return out
}
function ozTplProdModal(){
 const st=ozTplProd;if(!st)return
 const rec=st.rec,isNew=!rec.id
 const attrs=ozCatAttrs(rec.scope.cat)
 const attrRows=attrs.map(([n,t,req,hint],ix)=>({n,t,req,hint,ix})).filter(x=>x.n!=='名称'&&x.n!=='品牌').map(({n,t,req,hint,ix})=>`<div class="ozEdAttr ${req==='必填'?'req':''}"><label>${esc(n)} <em>${esc(t)}${req==='必填'?' · 必填':' · 选填'}</em>${hint?`<small>${esc(hint)}</small>`:''}${ozAttrControl('ozTfA_'+ix,n,t,hint,((rec.attrs||{})[n]||''),false)}</label></div>`).join('')
 const lgList=ozDb.templates.filter(x=>x.type==='logistics'),prList=ozDb.templates.filter(x=>x.type==='pricing'),scList=ozDb.templates.filter(x=>x.type==='sizechart')
 const opt=(list,cur)=>list.map(x=>`<option value="${esc(x.id)}" ${cur===x.id?'selected':''}>${esc(x.id)} · ${esc(x.name)}${(x.status||'active')==='disabled'?'（已停用）':''}</option>`).join('')
 const lg=ozTplRefLogi(rec),pr=ozTplRefPrice(rec),sc=ozTplRefSc(rec)
 const lgWh=lg&&lg.warehouseId?ozWarehouses.find(w=>w.id===lg.warehouseId):null
 const lgActive=lg&&(lg.status||'active')!=='disabled'
 const prActive=pr&&(pr.status||'active')!=='disabled'
 const whAll=ozWarehouses.map(w=>`<option value="${esc(w.id)}" ${rec.warehouseId===w.id?'selected':''}>${esc(w.name)} · ${esc(w.kind)} · ${esc(ozShop(w.shop).short)}</option>`).join('')
 const checks=ozTplProdChecks(rec)
 const hasTier=ozTfHasTier(rec),tierOn=(rec.tier||[]).length>0
 const shops=ozonShops().map(s=>`<label class="pick" style="display:block;margin:4px 0"><input type="checkbox" name="ozTShops" value="${s.i}" ${(rec.scope.shops||[]).includes(s.i)?'checked':''}> ${esc(s.short)} <small>${esc(s.scheme)}</small></label>`).join('')
 const side=`<aside class="ozEdSide">
  <div class="ozEdCard"><h4>模板信息</h4>
   <label class="ozTlFld">模板名称<input id="ozTName" value="${esc(rec.name||'')}" placeholder="如：蓝牙耳机 · 含属性与规格"></label>
   <label class="ozTlFld">状态<select id="ozTSt"><option value="active" ${(rec.status||'active')==='active'?'selected':''}>启用中</option><option value="disabled" ${rec.status==='disabled'?'selected':''}>已停用</option></select></label>
   <dl class="ozEdMeta"><dt>模板</dt><dd>${rec.id?esc(rec.id)+' v'+(rec.version||1):'新建'}</dd><dt>更新时间</dt><dd>${esc(rec.updatedAt||'—')}${rec.by?' · '+esc(ozMember(rec.by).name||''):''}</dd><dt>已创建商品</dt><dd>${rec.id?ozTplCreated(rec.id)+' 份草稿':'—'}</dd></dl>
  </div>
  <div class="ozEdCard"><h4>适用店铺 <small>不勾 = 全部店铺</small></h4><div class="ozEdShops">${shops||'<small class="muted">当前没有已授权店铺</small>'}</div></div>
  <div class="ozEdCard"><h4>引用模板 <small>只存 id · 创建商品时展开</small></h4>
   <label class="ozTlFld">物流模板<select id="ozTLg" data-oztfref="logisticsTplId"><option value="">不引用（用下方物流字段）</option>${opt(lgList,rec.logisticsTplId)}</select></label>
   <label class="ozTlFld">定价模板<select id="ozTPr" data-oztfref="pricingTplId"><option value="">不引用（用预设售价）</option>${opt(prList,rec.pricingTplId)}</select></label>
   <label class="ozTlFld">尺码表模板<select id="ozTSc" data-oztfref="sizeChartTplId"><option value="">不引用</option>${opt(scList,rec.sizeChartTplId)}</select></label>
   <p class="hintTxt">${lg?(lgActive?'物流解析：'+lg.weight+' kg · '+ozDimTxt(lg.dim)+' · '+(lgWh?esc(lgWh.name):'不绑仓（用各店默认仓）'):'物流模板已停用，创建商品将跳过该引用'):''}${lg&&pr?'<br>':''}${pr?(pr.status==='disabled'?'定价模板已停用，创建商品将跳过该引用':'定价：按每个 SKU 采购成本套公式算售价'):''}${(lg||pr)&&sc?'<br>':''}${sc?(sc.status==='disabled'?'尺码表已停用，创建商品将跳过该引用':'尺码表：'+esc(sc.name)+'（'+(sc.cols||[]).length+' 列 × '+(sc.rows||[]).length+' 行）'):''}</p>
  </div>
  ${ozTplCheckBox('ozTplChecks',checks)}
 </aside>`
 const main=`<section class="ozEdMain">
  <div class="ozEdSec"><h4>1 · 基本信息与类目<small>创建商品时写入草稿 name / offer_id 前缀 / 品牌 / 类目</small></h4>
   <div class="ozEdRow"><label class="grow">商品名称 <em>name · 必填</em><input id="ozTTitle" value="${esc(rec.title||'')}" placeholder="如：TWS 蓝牙耳机 Pro 降噪版"></label></div>
   <div class="ozEdRow"><label>货号前缀 <em>创建商品时拼店铺内唯一序号</em><input id="ozTPrefix" value="${esc(rec.offerPrefix||'SKU')}" placeholder="如 TWS"></label><label>品牌 <em>品牌字典 · 非品牌选 Нет бренда</em><input id="ozTBrand" list="ozBrandList" value="${esc(rec.brand||'')}" placeholder="从品牌列表选择或输入">${ozBrandList}</label></div>
   <div class="ozEdRow"><div class="ozEdCatFld"><label>Ozon 类目 <em>可留空 = 不限类目（属性随草稿类目填写）；选了类目则属性随类目加载</em></label>${ozCatPickerHtml({cat:rec.scope.cat,open:st.catOpen,l1:st.catL1,key:'tplprod',acts:{open:'ozTfCatOpen',l1:'ozTfCatL1',pick:'ozTfCatPick',close:'ozTfCatClose'}})}${rec.scope.cat?`<div class="ozDescBar"><button type="button" class="text" data-act="ozTfCatClear">清空类目（改为不限类目）</button><small class="hintTxt">清空后类目属性一并清空，由草稿按实际类目填写</small></div>`:''}</div></div>
  </div>
  <div class="ozEdSec"><h4>2 · 类目属性<small>${rec.scope.cat?esc(rec.scope.cat)+' · 必填项由类目字典决定（/v1/description-category/attribute）· 名称 / 品牌见上方':'未限定类目'}</small></h4>
   ${!rec.scope.cat?'<p class="hintTxt">未限定类目：模板只带基本信息 / 规格 SKU / 媒体 / 价格 / 物流 / 详情；类目属性在草稿里按实际类目填写。</p>':attrRows?`<div class="ozEdAttrs">${attrRows}</div>`:'<p class="hintTxt">该类目除 名称 / 品牌（已在上方基本信息填写）外没有其他类目属性。</p>'}
  </div>
  <div class="ozEdSec"><h4>3 · 商品规格与 SKU<small>变体规格（如 颜色 / 尺码）→ 自动生成 SKU 组合 · 每个 SKU 一个 offer_id（留空则创建商品时自动生成）</small></h4>
   ${tierOn?`<div class="tierBlock" id="ozTierBox">${ozTierEditorHtml(rec.tier,'ozTf',{gen:'ozTfSkuGen',add:'ozTfTierAdd',clear:'ozTfTierClear',del:'ozTfTierDel',optDel:'ozTfTierOptDel',optAdd:'ozTfTierOptAdd'},ozCatVariantAttrs(rec.scope.cat))}</div>${hasTier?`<div id="ozTfSkuWrap">${ozTfSkuTableHtml()}</div>`:''}`:`<div class="tierBlock" id="ozTierBox"><button type="button" class="tierEnable" data-act="ozTfTierAdd">${icon('Plus',16)} 开启商品规格</button><p class="hintTxt">不开启即单规格商品：按单规格预设（第 5 块采购成本 / 售价）创建草稿；有颜色、尺码等变体时开启，按规格名 + 规格值自动生成 SKU 组合。</p></div>`}
   <div class="ozSkuFoot"><small class="hintTxt">每条 SKU 的采购成本（¥）用于引用定价模板算售价；创建商品时若未引用定价模板，则用此处的预设售价（可留 0，到草稿里补价）。</small></div>
  </div>
  <div class="ozEdSec"><h4>4 · 媒体（主图）<small>选填 · 第 1 张为主图 · 支持本地上传（自动压缩）· <span id="ozTfImgCnt">${(rec.images||[]).length} / 10</span></small></h4>
   <div class="ozImgGrid" id="ozTfImgGrid">${ozTplImgsInner()}</div>
  </div>
  <div class="ozEdSec"><h4>5 · 价格（₽）${prActive?'<small>已引用定价模板 · 下方价格仅作未引用时的备份，创建商品会被定价模板重算覆盖</small>':''}</h4>
   <div class="ozEdRow">${!tierOn?`<label>采购成本（¥） <em>单规格 · 定价模板用</em><input id="ozTfCost" type="number" step="0.01" min="0" value="${+((rec.skus||[])[0]||{}).cost||0}"></label>`:''}<label>预设售价<input id="ozTPrice" type="number" value="${rec.price||0}"${prActive?' style="opacity:.65" title="引用定价模板时会被重算覆盖"':''}></label><label>划线价<input id="ozTOld" type="number" value="${rec.oldPrice||0}"${prActive?' style="opacity:.65"':''}></label><label>促销限制 / 最低价<input id="ozTMin" type="number" value="${rec.minPrice||0}"${prActive?' style="opacity:.65"':''}></label></div>
   <p class="hintTxt">${prActive?'已引用定价模板「'+esc(pr.name)+'」：创建商品时按采购成本自动重算售价，划线价 = 售价 × 1.3、最低价 = 售价 × 0.85（有变体时按各 SKU 成本算）；如需手改价格请把左侧定价模板改为「不引用」。':'未引用定价模板（或引用的模板已停用）：创建商品时使用此处预设售价 / 划线价 / 最低价（有变体时各 SKU 售价以第 3 块 SKU 列表为准）。'}划线价 ≥ 售价；售价 ≥ 最低价。</p>
  </div>
  <div class="ozEdSec"><h4>6 · 物流与库存${lg?'<small>已引用物流模板「'+esc(lg.name)+'」· 以下为解析值（只读）</small>':'<small>未引用物流模板：模板自带物流字段</small>'}</h4>
   <div class="ozEdRow"><label class="ozEdWhFld">发货仓 <em>仓库与配送方式</em>${lgActive?`<select disabled><option>${lgWh?esc(lgWh.name)+'（'+esc(lgWh.kind)+' · '+esc(ozShop(lgWh.shop).short)+'）':'不绑仓（创建时用各店默认仓）'}</option></select>`:`<select id="ozTWh"><option value="">创建时用各店默认仓</option>${whAll}</select>`}</label><label>库存<input id="ozTStock" type="number" value="${rec.stock||0}"></label>${lgActive?`<label>重量 (kg)<input value="${lg.weight||0}" disabled></label>`:`<label>重量 (kg)<input id="ozTWeight" type="number" step="0.01" value="${rec.weight||0}"></label>`}</div>
   <div class="ozEdRow">${lgActive?`<label>包装长 (cm)<input value="${(lg.dim||{}).l||0}" disabled></label><label>宽 (cm)<input value="${(lg.dim||{}).w||0}" disabled></label><label>高 (cm)<input value="${(lg.dim||{}).h||0}" disabled></label>`:`<label>包装长 (cm)<input id="ozTL" type="number" value="${(rec.dim||{}).l||0}"></label><label>宽 (cm)<input id="ozTW" type="number" value="${(rec.dim||{}).w||0}"></label><label>高 (cm)<input id="ozTH" type="number" value="${(rec.dim||{}).h||0}"></label>`}</div>
   <p class="hintTxt">${lg?(lgActive?'物流模板绑定的仓库若不属于目标店铺，创建时自动改用该店默认仓并在结果里提示；如需改重量 / 尺寸 / 仓库请编辑物流模板或改选「不引用」。':'引用的物流模板已停用：创建商品时跳过物流引用，使用模板自带物流字段。'):'重量上限 25 kg；发货仓决定库存落到 FBO / FBS / rFBS / FBP 哪类仓位。'}</p>
  </div>
  <div class="ozEdSec"><h4>7 · 尺码表<small>服装 / 鞋靴类目用 · 引用尺码表模板，创建商品时写入草稿</small></h4>
   ${sc?`<p class="hintTxt">当前引用 <b>${esc(sc.id)} · ${esc(sc.name)}</b>（${(sc.cols||[]).length} 个维度 × ${(sc.rows||[]).length} 行）· 适用类目 ${esc((sc.scope||{}).cat||'不限类目')}${(sc.status==='disabled')?' · <span style="color:#c2372b">已停用</span>':''}。可在左侧「引用模板 → 尺码表模板」更换或取消；草稿若为服装 / 鞋靴类目，未带尺码表时会在草稿里提示补选。</p>`:'<p class="hintTxt">未引用尺码表：创建服装 / 鞋靴类目商品时，草稿的「尺码表」区块需要再选择；可在左侧「引用模板 → 尺码表模板」选择。</p>'}
  </div>
  <div class="ozEdSec"><h4>${tierOn?8:7} · 商品详情<small>description · 支持简单 HTML（&lt;p&gt; &lt;ul&gt; &lt;li&gt; &lt;b&gt;）</small></h4>
   <textarea id="ozTDesc" class="ozDDesc" rows="5" placeholder="<p>商品卖点…</p><ul><li>参数…</li></ul>">${esc(rec.desc||'')}</textarea>
   <div class="ozDescBar"><button type="button" class="text" data-act="ozTfDescPreview">预览渲染效果</button><small class="hintTxt">创建商品时写入草稿 description。</small></div>
   <div id="ozTfDescPrev" class="ozDescPrev" hidden></div>
  </div>
 </section>`
 ozTplDlg((isNew?'新建':'编辑')+' · 商品模板'+(isNew?'':'「'+esc(rec.name)+'」v'+(rec.version||1)),side,main,{tip:'模板只作用于采集箱草稿，不回写已发布商品卡',okLabel:'保存模板',okAct:'ozTplSaveProd'})
}
function ozTplProdLive(){
 if(!ozTplProd||!document.getElementById('ozTplChecks'))return
 ozTplProdSnapDom()
 ozTplCheckRefresh('ozTplChecks',ozTplProdChecks(ozTplProd.rec))
}
function ozTplProdSave(){
 const st=ozTplProd;if(!st)return
 ozTplProdSnapDom()
 const rec=st.rec
 if(!(rec.name||'').trim())return notify('请填写模板名称')
 if(!(rec.title||'').trim())return notify('请填写商品名称（创建到草稿的 name）')
 if(rec.scope.cat&&!ozCategoryAttr.some(c=>c.cat===rec.scope.cat))return notify('请选择有效的 Ozon 类目，或清空为不限类目')
 if(rec.scope.cat){
  const miss=ozCatAttrs(rec.scope.cat).filter(([n,t,req])=>req==='必填'&&n!=='名称'&&n!=='品牌'&&!String((rec.attrs||{})[n]||'').trim()).map(([n])=>n)
  if(miss.length)return notify('请填写必填属性：'+miss.join('、'))
 }
 if([rec.price,rec.oldPrice,rec.minPrice].some(v=>v<0))return notify('价格不能为负')
 if(rec.oldPrice&&rec.price&&rec.oldPrice<rec.price)return notify('划线价不能低于售价')
 if(rec.minPrice&&rec.price<rec.minPrice)return notify('售价不能低于促销限制（最低价）')
 if(!Number.isSafeInteger(rec.stock)||rec.stock<0)return notify('库存须为非负整数')
 if(rec.logisticsTplId){if(!ozTplById(rec.logisticsTplId))return notify('引用的物流模板不存在，请重新选择')}
 else{
  if(!(rec.weight>0&&rec.weight<=25))return notify('未引用物流模板时，重量需在 0–25 kg 之间')
  if(!(rec.dim.l>0&&rec.dim.w>0&&rec.dim.h>0))return notify('未引用物流模板时，请填写完整的包装尺寸（长 × 宽 × 高 cm）')
 }
 if((rec.tier||[]).length&&rec.tier.some(t=>!t.name||!t.options.length))return notify('规格维度需填写规格名并至少 1 个规格值')
 if(ozTfHasTier(rec)){
  const names=rec.tier.map(t=>t.name),allowed=ozCatVariantAttrs(rec.scope.cat)
  if(new Set(names).size!==names.length||names.some(n=>!allowed.includes(n)))return notify('请按当前类目选择不重复的规格维度')
  if(!rec.skus.some(r=>r.enabled!==false))return notify('请保留至少一个启用组合')
  if(rec.skus.some(r=>r.tiers?.length!==names.length||rec.tier.some((t,i)=>!t.options.includes(r.tiers[i]))))return notify('规格已变化，请重新生成组合')
 }
 if(ozTfHasTier(rec)&&!rec.skus.length)return notify('请按规格生成 SKU 组合')
 const ids=(rec.skus||[]).map(s=>s.offerId||'').filter(Boolean)
 if(new Set(ids).size!==ids.length)return notify('SKU 预设货号不能重复')
 if((rec.images||[]).length>10)return notify('主图最多 10 张')
 if(rec.offerPrefix&&!/^[A-Za-z0-9_-]{1,20}$/.test(rec.offerPrefix))return notify('货号前缀只能用字母 / 数字 / _ -，≤20 位')
 const now=nowStr().slice(5,16)
 if(!rec.id){
  rec.id=ozTplNextId('product');rec.version=1;rec.type='product';rec.by=state.user;rec.updatedAt=now
  ozDb.templates.unshift(JSON.parse(JSON.stringify(rec)))
  ozSave();dialog.close();ozTplProd=null;notify('已新建商品模板 '+rec.id+' · '+rec.name);return render()
 }
 const old=ozTplById(rec.id);if(!old)return
 const id=rec.id;delete rec.id
 Object.assign(old,rec);old.id=id;old.version=(old.version||1)+1;old.by=state.user;old.updatedAt=now
 ozTplProd=null;ozSave();dialog.close();notify('已保存商品模板 '+id+'（v'+old.version+'）：按模板创建商品时生效');render()
}

// ================= 尺码表模板编辑器 =================
let ozScForm=null
const ozScParseCols=v=>String(v||'').split(/[,，]/).map(x=>x.trim()).filter(Boolean)
function ozScOpen(id){
 const t=id?ozTplById(id):null
 ozScForm=t?JSON.parse(JSON.stringify(t)):{id:'',type:'sizechart',name:'',status:'active',version:1,scope:{cat:'',shops:[]},cols:['胸围 (cm)','衣长 (cm)'],rows:[{size:'',vals:['','']}],note:''}
 ozScForm._new=!id
 if(!Array.isArray(ozScForm.cols)||!ozScForm.cols.length)ozScForm.cols=['胸围 (cm)','衣长 (cm)']
 if(!Array.isArray(ozScForm.rows))ozScForm.rows=[]
 if(!ozScForm.scope)ozScForm.scope={cat:'',shops:[]}
 ozScModal()
}
function ozScSnapDom(){
 const f=ozScForm;if(!f)return
 const g=id=>((document.getElementById(id)||{}).value||'').trim()
 f.name=g('ozSCName');f.status=g('ozSCSt')||'active';f.scope={cat:g('ozSCCat'),shops:[...document.querySelectorAll('dialog input[name="ozSCShops"]:checked')].map(x=>+x.value)}
 f.note=(document.getElementById('ozSCNote')||{}).value||''
 document.querySelectorAll('dialog tr[data-scrow]').forEach(tr=>{
  const i=+tr.dataset.scrow,row=f.rows[i];if(!row)return
  row.size=((tr.querySelector('[data-scf="size"]')||{}).value||'').trim()
  const vals=[...tr.querySelectorAll('[data-scf]:not([data-scf="size"])')].map(x=>(x.value||'').trim())
  row.vals=f.cols.map((_,j)=>vals[j]||'')
 })
}
function ozScChecks(f){
 const rows=f.rows||[],cols=f.cols||[]
 const blankSize=rows.filter(r=>!(r.size||'').trim()).length
 let blankVal=0;rows.forEach(r=>cols.forEach((_,j)=>{if(!String((r.vals||[])[j]||'').trim())blankVal++}))
 return [
  {ok:!!(f.name||'').trim(),label:'模板名称'},
  {ok:!!f.scope.cat,label:'适用类目',hint:f.scope.cat||'请选择服装 / 鞋靴类目'},
  {ok:cols.length>0&&cols.length<=8,label:'尺码维度列',hint:cols.length+' 列（最多 8 列）'},
  {ok:rows.length>0&&rows.length<=60,label:'尺码行',hint:rows.length?rows.length+' 行（最多 60 行）':'至少 1 行'},
  {ok:rows.length>0&&!blankSize,label:'尺码值完整',hint:rows.length?(blankSize?blankSize+' 行未填尺码值':'每行均已填写'):'—'},
  {ok:rows.length>0&&!blankVal,label:'维度数值完整',hint:rows.length?(blankVal?blankVal+' 个单元格为空':'已填写'):'—'}
 ]
}
function ozScLive(){
 if(!ozScForm||!document.getElementById('ozScChecks'))return
 ozScSnapDom()
 ozTplCheckRefresh('ozScChecks',ozScChecks(ozScForm))
}
function ozScColsChange(val){
 if(!ozScForm)return
 const inp=document.getElementById('ozSCCols')
 const restore=()=>{if(inp)inp.value=(ozScForm.cols||[]).join(', ')}
 ozScSnapDom()
 const raw=ozScParseCols(val)
 if(!raw.length){restore();return notify('至少保留 1 个尺码维度列，如 胸围 (cm)')}
 if(raw.length>8){restore();return notify('尺码维度列最多 8 列，当前输入了 '+raw.length+' 列')}
 ozScForm.cols=raw;ozScForm.rows=(ozScForm.rows||[]).map(r=>({size:r.size||'',vals:raw.map((_,j)=>(r.vals||[])[j]||'')}))
 const dl=document.querySelector('dialog[open]'),sc=dl?dl.scrollTop:0
 ozScModal();const d2=document.querySelector('dialog[open]');if(d2)d2.scrollTop=sc
}
function ozScModal(){
 const f=ozScForm;if(!f)return
 const isNew=!!f._new
 const rec=isNew?f:ozTplById(f.id)||f
 // 尺码表只服务服装 / 鞋靴叶子类目：下拉限定这两个类目 + 不限类目（通用）；历史数据里的其他类目保留显示避免丢失
 const scCats=OZ_SIZECHART_CATS.slice();if(f.scope.cat&&!scCats.includes(f.scope.cat))scCats.push(f.scope.cat)
 const shops=ozonShops().map(s=>`<label class="pick" style="display:block;margin:4px 0"><input type="checkbox" name="ozSCShops" value="${s.i}" ${(f.scope.shops||[]).includes(s.i)?'checked':''}> ${esc(s.short)} <small>${esc(s.scheme)}</small></label>`).join('')
 const rowsHtml=(f.rows||[]).map((r,i)=>`<tr data-scrow="${i}"><td><input data-scf="size" value="${esc(r.size||'')}" placeholder="如 46 (M) / 39"></td>${f.cols.map((c,j)=>`<td><input data-scf="${j}" value="${esc((r.vals||[])[j]||'')}" placeholder="数值 / 区间"></td>`).join('')}<td>${(f.rows||[]).length>1?`<button type="button" class="text" data-act="ozScRowDel" data-key="${i}">删除</button>`:''}</td></tr>`).join('')
 const refs=rec.id?ozTplRefUsers(rec.id):[]
 const checks=ozScChecks(f)
 const side=`<aside class="ozEdSide">
  <div class="ozEdCard"><h4>模板信息</h4>
   <label class="ozTlFld">模板名称<input id="ozSCName" value="${esc(f.name||'')}" placeholder="如：服装 · T恤尺码表（RU）"></label>
   <label class="ozTlFld">状态<select id="ozSCSt"><option value="active" ${(f.status||'active')==='active'?'selected':''}>启用中</option><option value="disabled" ${f.status==='disabled'?'selected':''}>已停用</option></select></label>
   <dl class="ozEdMeta"><dt>模板</dt><dd>${rec.id?esc(rec.id)+' v'+(rec.version||1):'新建'}</dd><dt>更新时间</dt><dd>${esc(rec.updatedAt||'—')}${rec.by?' · '+esc(ozMember(rec.by).name||''):''}</dd><dt>被引用</dt><dd>${refs.length?refs.length+' 个商品模板（'+esc(refs.map(x=>x.id).join('、'))+'）':'未被引用'}</dd></dl>
  </div>
  <div class="ozEdCard"><h4>适用店铺 <small>不勾 = 全部店铺</small></h4><div class="ozEdShops">${shops||'<small class="muted">当前没有已授权店铺</small>'}</div></div>
  ${ozTplCheckBox('ozScChecks',checks)}
 </aside>`
 const main=`<section class="ozEdMain">
  <div class="ozEdSec"><h4>1 · 适用类目<small>服装 / 鞋靴叶子类目 · 商品模板与草稿按类目筛选可用尺码表</small></h4>
   <div class="ozEdRow"><label class="ozEdWhFld">适用类目<select id="ozSCCat"><option value="">不限类目（通用）</option>${scCats.map(c=>`<option value="${esc(c)}" ${f.scope.cat===c?'selected':''}>${esc(c)}${OZ_SIZECHART_CATS.includes(c)?'':'（非服装鞋靴）'}</option>`).join('')}</select></label></div>
   <p class="hintTxt">尺码表模板只服务服装 / 鞋靴类目（${esc(OZ_SIZECHART_CATS.join('、'))}），下拉仅列这两个类目；「不限类目」作为通用尺码表（仅兜底，不自动挂到服装预检）。</p>
  </div>
  <div class="ozEdSec"><h4>2 · 尺码维度列<small>逗号分隔，最多 8 列 · 修改后回车或失焦自动重建表格列</small></h4>
   <div class="ozEdRow"><label class="grow">维度列<input id="ozSCCols" data-ozsccols="1" value="${esc((f.cols||[]).join(', '))}" placeholder="如 胸围 (cm), 衣长 (cm), 肩宽 (cm)"></label></div>
   <p class="hintTxt">当前 ${(f.cols||[]).length} 列：${esc((f.cols||[]).join(' / '))}（最多 8 列，超出会提示并恢复原值）。</p>
  </div>
  <div class="ozEdSec"><h4>3 · 尺码行<small>尺码值（如 RU 44 (S) / EU 36）→ 各维度数值 / 区间 · 最多 60 行</small></h4>
   <div class="ozSkuScroll"><table class="ozSkuTbl"><thead><tr><th>尺码值</th>${f.cols.map(c=>`<th>${esc(c)}</th>`).join('')}<th></th></tr></thead><tbody>${rowsHtml||`<tr class="ozSkuEmpty"><td colspan="${f.cols.length+2}">还没有尺码行，点下方「＋ 添加尺码行」。</td></tr>`}</tbody></table></div>
   <div class="ozDescBar" style="margin-top:8px"><button type="button" class="text" data-act="ozScRowAdd">${icon('Plus',13)} 添加尺码行</button><small class="hintTxt">共 ${(f.rows||[]).length} 行；每行尺码值与各维度数值都要填写，保存时校验。</small></div>
  </div>
  <div class="ozEdSec"><h4>4 · 说明<small>测量方式 / 选码建议，随尺码表展示</small></h4>
   <textarea id="ozSCNote" class="ozDDesc" rows="3" placeholder="如：胸围为净胸围区间（cm），介于两码之间建议选大一码。">${esc(f.note||'')}</textarea>
  </div>
 </section>`
 ozTplDlg((isNew?'新建':'编辑')+' · 尺码表模板'+(isNew?'':'「'+esc(f.name)+'」v'+(rec.version||1)),side,main,{tip:'尺码表模板只作用于商品模板引用与采集箱草稿，不改已发布商品卡',okLabel:'保存模板',okAct:'ozScSave'})
}
function ozScSave(){
 if(!ozScForm)return
 ozScSnapDom()
 const f=ozScForm
 if(!(f.name||'').trim())return notify('请填写尺码表模板名称')
 if(!f.scope.cat)return notify('请选择适用类目（服装 / 鞋靴叶子类目）')
 if(!(f.cols||[]).length)return notify('至少填写 1 个尺码维度列')
 if((f.cols||[]).length>8)return notify('尺码维度列最多 8 列')
 if(!(f.rows||[]).length)return notify('至少添加 1 行尺码行')
 if(f.rows.length>60)return notify('尺码行最多 60 行')
 const bi=f.rows.findIndex(r=>!(r.size||'').trim())
 if(bi>=0)return notify('第 '+(bi+1)+' 行未填写尺码值')
 const badRow=f.rows.findIndex(r=>(f.cols||[]).some((_,j)=>!String((r.vals||[])[j]||'').trim()))
 if(badRow>=0){
  const j=(f.cols||[]).findIndex((_,jj)=>!String((f.rows[badRow].vals||[])[jj]||'').trim())
  return notify('第 '+(badRow+1)+' 行「'+f.cols[j]+'」数值未填写')
 }
 const now=nowStr().slice(5,16)
 if(f._new){
  f.id=ozTplNextId('sizechart');f.version=1;f.type='sizechart';f.by=state.user;f.updatedAt=now;delete f._new
  ozDb.templates.unshift(JSON.parse(JSON.stringify(f)))
  ozSave();dialog.close();ozScForm=null;notify('已新建尺码表模板 '+f.id+' · '+f.name);return render()
 }
 const old=ozTplById(f.id);if(!old)return
 const id=f.id;delete f._new;delete f.id
 Object.assign(old,f);old.id=id;old.version=(old.version||1)+1;old.by=state.user;old.updatedAt=now
 ozScForm=null;ozSave();dialog.close();notify('已保存尺码表模板 '+id+'（v'+old.version+'）');render()
}

// ================= 采集箱「按模板创建」入口：一个弹窗选目标店铺 + 商品模板，确认后直接进入商品编辑表单 =================
// 店铺 = 当前账号下全部已授权店铺（不受顶部范围限制）；模板适用范围 / 停用状态实时约束可选性
const OZ_NEW_TPL_PS=5 // 弹窗内店铺 / 模板列表每页 5 条
let ozNewTplPg={shop:1,tpl:1}
function ozDraftTplModal(){
 const shops=ozonShops()
 if(!shops.length)return notify('当前账号下没有已授权的 Ozon 店铺，请先到「公共 → 平台店铺」完成 Ozon 授权')
 ozNewTplPg={shop:1,tpl:1}
 const tpls=ozDb.templates.filter(t=>t.type==='product').sort((a,b)=>(((a.status||'active')==='disabled')-((b.status||'active')==='disabled'))||String(b.updatedAt||'').localeCompare(String(a.updatedAt||'')))
 const tplRows=tpls.map(t=>{
  const dis=(t.status||'active')==='disabled',hasTier=ozTfHasTier(t),skus=(t.skus||[]).filter(s=>s.spec||s.offerId||s.cost||s.price),lim=ozTplShops(t)
  const q=[t.id,t.name,t.title||'',(t.scope||{}).cat||'',lim.map(i=>ozShop(i).name+' '+ozShop(i).short).join(' ')].join(' ').toLowerCase()
  return `<label class="ozWhPick ozNewTplRow" data-q="${esc(q)}" style="margin-bottom:6px;${dis?'opacity:.55;cursor:not-allowed':''}"><input type="radio" name="ozDTplTpl" value="${esc(t.id)}" ${dis?'disabled':''}><span><b>${esc(t.name)} ${ozTplStateTag(t)}</b><small><code>${esc(t.id)}</code> · v${t.version||1} · ${esc((t.scope||{}).cat||'不限类目')} / ${lim.length?esc(lim.map(i=>ozShop(i).short).join('、')):'全部店铺'} · ${hasTier?'规格 '+esc((t.tier||[]).map(x=>x.name).filter(Boolean).join(' × '))+' → '+skus.length+' 个 SKU':'单规格'} · 已创建 ${ozTplCreated(t.id)} 份${dis?' · 已停用，启用后才能创建商品':''}</small></span></label>`
 }).join('')
 const shopRows=shops.map(s=>`<label class="ozWhPick ozNewTplShop" data-q="${esc([s.name,s.short,s.clientId,s.scheme,s.owner].join(' ').toLowerCase())}" style="margin-bottom:6px"><input type="checkbox" name="ozDTplShop" value="${s.i}" checked><span><b>${esc(s.name)}</b><small>Client-Id ${esc(s.clientId)} · ${esc(s.scheme)}<i class="why" style="font-style:normal;color:#b45309"></i></small></span></label>`).join('')
 const side=`<aside class="ozEdSide">
  <div class="ozEdCard"><h4>目标店铺 <small>已授权 ${shops.length} 家 · <b id="ozNewTplShopSel">已选 ${shops.length}</b> 家 · 每店 1 份草稿</small></h4>
   <div class="dxSearch" style="margin:0 0 6px">${icon('Search',14)}<input id="ozNewTplShopQ" placeholder="搜索店铺名称 / 简称 / Client-Id" aria-label="搜索店铺"></div>
   <div class="ozDescBar" style="margin:0 0 6px"><button type="button" class="text" data-act="ozDNewTplAll">全选当前结果</button><button type="button" class="text" data-act="ozDNewTplNone">清空当前结果</button></div>
   <div class="ozEdShops">${shopRows}<p class="hintTxt" id="ozNewTplShopEmpty" hidden>没有匹配的店铺，换个关键词试试。</p></div>
   <div class="pager" id="ozNewTplShopPg" style="margin-top:6px"></div>
  </div>
  ${ozTplCheckBox('ozDNewTplChecks',[{ok:false,label:'加载中…'}])}
 </aside>`
 const main=`<section class="ozEdMain">
  <div class="ozEdSec"><h4>1 · 选择商品模板<small>启用中靠前；停用模板不可选</small></h4>
   <div class="dxSearch" style="margin:0 0 6px">${icon('Search',14)}<input id="ozNewTplTplQ" placeholder="搜索模板名称 / 编号 / 适用类目 / 适用店铺" aria-label="搜索商品模板"></div>
   <div id="ozNewTplTplBox">${tplRows||'<p class="hintTxt">还没有商品模板，请先到「模板管理 → 商品模板」新建。</p>'}<p class="hintTxt" id="ozNewTplTplEmpty" hidden>没有匹配的商品模板，换个关键词试试。</p></div>
   <div class="pager" id="ozNewTplTplPg" style="margin-top:6px"></div>
  </div>
  <div class="ozEdSec"><h4>2 · 各店生成预览<small>offer_id / 售价 / SKU / 发货仓 / 尺码表为确认后的实际写入值</small></h4>
   <div class="wrap"><table class="ozTplMini" style="font-size:12.5px"><thead><tr><th>店铺</th><th>offer_id</th><th>售价（₽）</th><th>SKU</th><th>发货仓</th><th>尺码表</th></tr></thead><tbody id="ozNewTplPrev"></tbody></table></div>
   <p class="hintTxt">确认后每店生成 1 份采集箱草稿，并直接打开第 1 份的商品编辑表单（与采集箱「编辑商品」一致）：完善后点「保存草稿」留在采集箱，或「保存并预览发布」进入发布流程。</p>
  </div>
  <div class="ozEdSec"><h4>3 · 跳过与提示</h4><div id="ozNewTplNotes"></div></div>
 </section>`
 ozTplDlg('按模板创建商品',side,main,{tip:'确认后进入商品编辑表单，可保存草稿或预览发布',okLabel:'确认并编辑商品',okAct:'ozDNewTplGo'})
 const dlg=document.querySelector('dialog[open]')
 if(dlg){
  dlg.querySelectorAll('[name=ozDTplTpl]').forEach(el=>el.onchange=()=>ozDNewTplLive())
  dlg.querySelectorAll('[name=ozDTplShop]').forEach(el=>el.onchange=()=>{delete el.dataset.keep;ozDNewTplLive()})
  const sq=dlg.querySelector('#ozNewTplShopQ'),tq=dlg.querySelector('#ozNewTplTplQ')
  if(sq)sq.oninput=()=>{ozNewTplPg.shop=1;ozNewTplRender('shop')}
  if(tq)tq.oninput=()=>{ozNewTplPg.tpl=1;ozNewTplRender('tpl')}
 }
 ozNewTplRender('shop');ozNewTplRender('tpl')
 ozDNewTplLive()
}
// 列表模糊搜索 + 分页：按空格拆关键词，全部命中即入选；每页 5 条，仅显示当前页；勾选 / 选中状态保留在 DOM 上跨页有效
function ozNewTplRender(kind){
 const dlg=document.querySelector('dialog[open]');if(!dlg)return
 const isShop=kind==='shop'
 const inp=dlg.querySelector(isShop?'#ozNewTplShopQ':'#ozNewTplTplQ')
 const toks=String((inp&&inp.value)||'').trim().toLowerCase().split(/\s+/).filter(Boolean)
 const rows=[...dlg.querySelectorAll(isShop?'.ozNewTplShop':'.ozNewTplRow')]
 const hits=rows.filter(r=>{const ok=!toks.length||toks.every(tk=>(r.dataset.q||'').includes(tk));r.classList.toggle('ft',!ok);return ok})
 const pages=Math.max(1,Math.ceil(hits.length/OZ_NEW_TPL_PS)),pg=Math.min(Math.max(1,ozNewTplPg[kind]),pages)
 ozNewTplPg[kind]=pg
 const show=new Set(hits.slice((pg-1)*OZ_NEW_TPL_PS,pg*OZ_NEW_TPL_PS))
 rows.forEach(r=>{r.style.display=show.has(r)?'':'none'})
 const em=document.getElementById(isShop?'ozNewTplShopEmpty':'ozNewTplTplEmpty');if(em)em.hidden=hits.length>0
 const pager=document.getElementById(isShop?'ozNewTplShopPg':'ozNewTplTplPg')
 if(pager){
  pager.innerHTML=hits.length?`<small>共 ${hits.length} ${isShop?'家':'个模板'} · 第 ${pg} / ${pages} 页</small><button type="button" class="text" data-ozpg="${kind}" data-dir="-1" ${pg<=1?'disabled':''}>上一页</button><button type="button" class="text" data-ozpg="${kind}" data-dir="1" ${pg>=pages?'disabled':''}>下一页</button>`:''
  pager.querySelectorAll('button[data-ozpg]').forEach(b=>b.onclick=()=>{ozNewTplPg[kind]+=+b.dataset.dir;ozNewTplRender(kind)})
 }
}
function ozDNewTplLive(){
 const dlg=document.querySelector('dialog[open]');if(!dlg||!document.getElementById('ozNewTplPrev'))return
 const tsel=dlg.querySelector('[name=ozDTplTpl]:checked'),t=tsel&&ozTplById(tsel.value)
 const lim=t?ozTplShops(t):[]
 // 选模板不改已有勾选：只把模板适用店铺以外的店禁用并临时取消勾选，切换模板后按原勾选恢复
 dlg.querySelectorAll('.ozNewTplShop').forEach(lb=>{
  const inp=lb.querySelector('input'),i=+inp.value,ok=!lim.length||lim.includes(i)
  if(!ok){
   if(!inp.disabled)inp.dataset.keep=inp.checked?'1':'0'
   inp.disabled=true;inp.checked=false
  }else{
   inp.disabled=false
   if(inp.dataset.keep!==undefined){inp.checked=inp.dataset.keep==='1';delete inp.dataset.keep}
  }
  lb.style.opacity=ok?'':'0.55';lb.style.cursor=ok?'':'not-allowed'
  const why=lb.querySelector('.why');if(why)why.textContent=ok?'':' · 模板适用店铺不含本店，已跳过'
 })
 const selEl=document.getElementById('ozNewTplShopSel');if(selEl)selEl.textContent='已选 '+dlg.querySelectorAll('[name=ozDTplShop]:checked').length
 const shops=[...dlg.querySelectorAll('[name=ozDTplShop]:checked')].map(x=>+x.value)
 const prefix=t?String(t.offerPrefix||'SKU').trim().toUpperCase():''
 const prefOk=/^[A-Za-z0-9_-]{1,20}$/.test(prefix)
 const plans=t?shops.map(si=>({si,plan:ozTplPlan(t,si,prefix||'SKU')})):[]
 const allOffer=shops.length>0&&plans.every(p=>p.plan.offer)
 const ready=!!t&&(t.status||'active')!=='disabled'&&shops.length>0&&prefOk&&allOffer
 const checks=[
  {ok:!!t,label:'商品模板',hint:t?('已选 '+t.id+' · '+t.name):'请选择一个启用中的商品模板'},
  {ok:shops.length>0,label:'目标店铺',hint:shops.length?shops.map(i=>ozShop(i).short).join('、'):'至少勾选 1 家店铺'},
  {ok:!!t&&prefOk,label:'货号前缀（模板 offerPrefix）',hint:t?(prefOk?prefix:'前缀不合规，请到模板管理修改'):'—'},
  {ok:!t?false:allOffer,label:'货号可用',hint:!t?'—':(allOffer?'所选店铺均可生成唯一 offer_id':'部分店铺该前缀已用尽，请到模板管理调整前缀')},
  {ok:ready,label:'可创建并编辑',hint:ready?'将创建 '+shops.length+' 份草稿并打开第 1 份编辑表单':'先完善上方条件'}
 ]
 ozTplCheckRefresh('ozDNewTplChecks',checks)
 const prev=document.getElementById('ozNewTplPrev')
 if(prev)prev.innerHTML=!t?'<tr class="ozSkuEmpty"><td colspan="6">请先在上方选择一个商品模板。</td></tr>':!shops.length?'<tr class="ozSkuEmpty"><td colspan="6">请先在左侧勾选目标店铺。</td></tr>':plans.map(({si,plan})=>`<tr><td><b>${esc(ozShop(si).short)}</b><br><small>${esc(ozShop(si).clientId)}</small></td><td>${plan.offer?'<code>'+esc(plan.offer)+'</code>':'<span class="ozPrBad">前缀已用尽</span>'}${plan.hasTier?'<br><small>SKU × '+plan.skuN+'</small>':''}</td><td>${plan.price>0?ozMoney(plan.price)+(plan.oldPrice?'<br><small>划线 '+ozMoney(plan.oldPrice)+' · 最低 '+ozMoney(plan.minPrice)+'</small>':''):'<span style="color:#b45309">未设价</span>'}</td><td>${plan.skuN} 个</td><td>${plan.whName?esc(plan.whName):'<span class="ozPrBad">无可用仓</span>'}</td><td>${plan.scId?'<code>'+esc(plan.scId)+'</code>':'<small class="muted">'+(plan.scSkip?'跳过':'—')+'</small>'}</td></tr>`).join('')
 const notes=[],push=m=>{if(m&&!notes.includes(m))notes.push(m)}
 if(t){
  const lg=ozTplRefLogi(t),pr=ozTplRefPrice(t),sc=ozTplRefSc(t)
  if(lg&&lg.status==='disabled')push('物流模板 '+lg.id+' 已停用，已改用模板自带物流字段')
  if(pr&&pr.status==='disabled')push('定价模板 '+pr.id+' 已停用，已改用模板预设售价')
  if(sc&&sc.status==='disabled')push('尺码表模板 '+sc.id+' 已停用，草稿未写入尺码表')
  plans.forEach(({si,plan})=>{const sn=ozShop(si).short;push(plan.whSkip);push(plan.scSkip);push(plan.prSkip);if(plan.skuMissingCost)push(sn+'：模板有 SKU 缺少采购成本，已保留预设售价');if(plan.costSkip)push(sn+'：'+plan.costSkip)})
 }
 const nb=document.getElementById('ozNewTplNotes')
 if(nb)nb.innerHTML=notes.length?'<ul class="ozTplNotes">'+notes.map(m=>`<li>${esc(m)}</li>`).join('')+'</ul>':'<p class="hintTxt">未发现需要跳过的引用或字段。</p>'
 const ok=dlg.querySelector('[data-act=ozDNewTplGo]');if(ok)ok.disabled=!ready
}
function ozDraftTplGo(){
 const dlg=document.querySelector('dialog[open]')
 const tsel=dlg&&dlg.querySelector('[name=ozDTplTpl]:checked')
 const t=tsel&&ozTplById(tsel.value)
 if(!t||t.type!=='product')return notify('请先选择一个商品模板')
 if((t.status||'active')==='disabled')return notify('模板已停用，启用后才能创建商品')
 const shops=dlg?[...dlg.querySelectorAll('[name=ozDTplShop]:checked')].map(x=>+x.value):[]
 if(!shops.length)return notify('请至少勾选 1 家目标店铺')
 const lim=ozTplShops(t)
 if(shops.some(i=>lim.length&&!lim.includes(i)))return notify('勾选了不在模板适用店铺内的店铺')
 const prefix=String(t.offerPrefix||'SKU').trim().toUpperCase()
 if(!/^[A-Za-z0-9_-]{1,20}$/.test(prefix))return notify('模板货号前缀不合规，请到模板管理修改')
 const {created,skips}=ozTplGenerate(t,shops,prefix)
 if(!created.length)return notify(skips[0]||'未生成草稿')
 // 回到采集箱默认视图，生成后的草稿不会被当前页签 / 搜索 / 筛选挡住
 Object.assign(state,{ozDs:'',ozQ:'',ozDsh:'',ozDsrc:'',ozDpick:[],ozPg:1})
 ozSave();dialog.close()
 notify('已创建 '+created.length+' 份采集箱草稿'+(skips.length?'（另有 '+skips.length+' 条提示）':'')+'，正在编辑 '+created[0])
 render()
 ozEditImgsId='';ozEditSkusId='';ozEditSnap=null;ozCatPick={open:false,l1:null}
 ozDraftEditModal(created[0])
}

// ================= 按模板创建商品（选店铺 → 每店 1 份采集箱草稿） =================
let ozTplCreateX=null // {id}
const ozTplOfferTaken=(si,off)=>ozDb.drafts.some(d=>d.shop===si&&(d.offerId===off||(d.skus||[]).some(s=>s.offerId===off)))||ozDb.products.some(p=>p.shop===si&&p.offerId===off)
function ozTplNextOffer(si,prefix){
 let n=1,off
 do{off=prefix+'-'+String(n++).padStart(2,'0')}while(ozTplOfferTaken(si,off)&&n<1000)
 return ozTplOfferTaken(si,off)?'':off
}
// 每店创建结果预览（与实际创建共用同一口径：offer_id 避让 / 定价公式 / 仓库归属 / 尺码表归属）
const ozVariantPreset=s=>({enabled:s.enabled!==false,imageIndex:s.imageIndex||0,video:s.video||'',packing:s.packing||'',weight:s.weight||0,oldPrice:s.oldPrice||0,minPrice:s.minPrice||0})
function ozTplPlan(t,si,prefix){
 const cat=t.scope.cat||'',lg=ozTplRefLogi(t),pr=ozTplRefPrice(t),sc=ozTplRefSc(t),hasTier=ozTfHasTier(t)
 const tplSkus=(t.skus||[]).filter(s=>s.spec||s.offerId||s.cost||s.price)
 let lgSkip='',prSkip='',costSkip='',skuMissingCost=false
 const lgActive=!!(lg&&lg.status!=='disabled'),prActive=!!(pr&&pr.status!=='disabled')
 let fm=prActive?ozPricingFormula(pr):null
 if(fm&&!fm.valid){fm=null;prSkip='定价模板 '+pr.id+' 参数无效，已改用模板预设售价'}
 let price=+t.price||0,oldPrice=+t.oldPrice||0,minPrice=+t.minPrice||0,cost0=0
 if(fm){
  if(hasTier){
   const priced=tplSkus.filter(s=>(+s.cost||0)>0).length
   if(priced){skuMissingCost=priced<tplSkus.length;const ps=tplSkus.map(s=>(+s.cost||0)>0?fm.calc(+s.cost):(+s.price||0)),pos=ps.filter(p=>p>0);if(pos.length)price=Math.max(...pos)}
   else if(!price)costSkip='模板没有采购成本，定价模板未生效'
  }else{
   cost0=+(tplSkus[0]||{}).cost||0
   if(cost0>0)price=fm.calc(cost0);else costSkip='模板缺少采购成本，定价模板未生效'
  }
  if(price>0){oldPrice=Math.max(price,Math.round(price*1.3/10)*10);minPrice=Math.round(price*.85/10)*10}
 }else if(hasTier&&!price&&tplSkus.length)price=Math.max(...tplSkus.map(s=>+s.price||0),0)
 let weight=+t.weight||.3,dim={...(t.dim||{l:0,w:0,h:0})},whId='',whSkip=''
 const defWh=(ozWarehouses.find(w=>w.shop===si&&w.active!==false&&(w.status||'active')!=='archived')||{}).id||''
 if(lgActive){
  if(lg.weight>0)weight=lg.weight
  if(lg.dim&&+lg.dim.l>0)dim={...lg.dim}
  if(lg.warehouseId){
   const w=ozWarehouses.find(x=>x.id===lg.warehouseId)
   if(w&&w.shop===si)whId=w.id
   else{whId=defWh;if(w)whSkip='物流模板绑定的仓库「'+w.name+'」不属于 '+ozShop(si).short+'，已改用该店默认仓'}
  }
 }
 if(!whId)whId=(t.warehouseId&&ozWarehouses.some(w=>w.id===t.warehouseId&&w.shop===si))?t.warehouseId:defWh
 const wh=ozWarehouses.find(w=>w.id===whId)
 let scId='',scSkip=''
 if(sc&&sc.status!=='disabled'){
  if(!ozCatNeedsSizeChart(cat))scSkip='尺码表模板仅适用于服装 / 鞋靴类目，当前商品未写入'
  else if(sc.scope.cat&&sc.scope.cat!==cat)scSkip='尺码表模板 '+sc.id+' 与模板类目不匹配，草稿未写入'
  else if((sc.scope.shops||[]).length&&!sc.scope.shops.includes(si))scSkip='尺码表模板 '+sc.id+' 不适用 '+ozShop(si).short+'，草稿未写入'
  else scId=sc.id
 }
 return {offer:ozTplNextOffer(si,prefix),price,oldPrice,minPrice,cost0,hasTier,skuN:hasTier?tplSkus.length:1,tplSkus,fm,lgSkip,prSkip,costSkip,skuMissingCost,weight,dim,whId,whName:wh?wh.name+'（'+wh.kind+'）':'',whSkip,scId,scSkip}
}
function ozTplCreateModal(id){
 const t=ozTplById(id);if(!t||t.type!=='product')return
 if((t.status||'active')==='disabled')return notify('模板已停用，启用后才能创建商品')
 ozTplCreateX={id}
 const lim=ozTplShops(t),shops=ozonShops()
 const lg=ozTplRefLogi(t),pr=ozTplRefPrice(t),sc=ozTplRefSc(t)
 const shopRows=shops.map(s=>{
  const okScope=!lim.length||lim.includes(s.i)
  return `<label class="ozWhPick" style="margin-bottom:6px;${okScope?'':'opacity:.55;cursor:not-allowed'}"><input type="checkbox" name="ozTplCShop" value="${s.i}" ${okScope?'checked':''} ${okScope?'':'disabled'}><span><b>${esc(s.name)}</b><small>Client-Id ${esc(s.clientId)} · ${esc(s.scheme)}${okScope?'':' · 模板限定适用店铺，不含本店'}</small></span></label>`
 }).join('')
 const hasTier=ozTfHasTier(t)
 const side=`<aside class="ozEdSide">
  <div class="ozEdCard"><h4>模板摘要</h4>
   <dl class="ozEdMeta"><dt>模板</dt><dd><b>${esc(t.id)}</b> · ${esc(t.name)}</dd><dt>适用范围</dt><dd>${esc((t.scope||{}).cat||'不限类目')} / ${lim.length?lim.map(i=>esc(ozShop(i).short)).join('、'):'全部店铺'}</dd><dt>引用</dt><dd>物流 ${lg?esc(lg.id):'—'} · 定价 ${pr?esc(pr.id):'—'} · 尺码表 ${sc?esc(sc.id):'—'}</dd><dt>已创建</dt><dd>${ozTplCreated(t.id)} 份草稿</dd></dl>
  </div>
  <div class="ozEdCard"><h4>目标店铺 <small>可多选 · 每店 1 份草稿</small></h4>
   <div class="ozDescBar" style="margin:0 0 6px"><button type="button" class="text" data-act="ozTplCAll">全选</button><button type="button" class="text" data-act="ozTplCNone">清空</button></div>
   <div class="ozEdShops">${shopRows||'<small class="muted">当前没有已授权店铺，请先到「公共 → 平台店铺」完成 Ozon 授权</small>'}</div>
  </div>
  <div class="ozEdCard"><h4>货号前缀</h4>
   <label class="ozTlFld">前缀<input id="ozTplCPrefix" value="${esc(t.offerPrefix||'SKU')}" maxlength="20" placeholder="如 TWS"></label>
   <small class="hintTxt">每店按「${esc((t.offerPrefix||'SKU').toUpperCase())}-01」「-02」顺延避让；店铺内已有同货号自动跳到下一个序号；仅字母 / 数字 / _ -，≤20 位。</small>
  </div>
  ${ozTplCheckBox('ozTplCChecks',[{ok:true,label:'加载中…'}])}
 </aside>`
 const main=`<section class="ozEdMain">
  <div class="ozEdSec"><h4>1 · 各店生成预览<small>offer_id / 售价 / SKU / 发货仓 / 尺码表均为创建后的实际写入值</small></h4>
   <div class="wrap"><table class="ozTplMini" style="font-size:12.5px"><thead><tr><th>店铺</th><th>offer_id</th><th>售价（₽）</th><th>SKU</th><th>发货仓</th><th>尺码表</th></tr></thead><tbody id="ozTplCPrev"></tbody></table></div>
   <p class="hintTxt">每店生成 1 份采集箱草稿，落到「编辑中 / 待发布」，生成后可继续编辑再发布；不回写已发布商品卡。</p>
  </div>
  <div class="ozEdSec"><h4>2 · 跳过与提示<small>停用引用 / 仓库不属目标店铺 / 尺码表不匹配等会在这里列出</small></h4>
   <div id="ozTplCNotes"></div>
  </div>
  <div class="ozEdSec"><h4>3 · 将写入草稿的字段<small>来自商品模板与引用模板的解析口径</small></h4>
   <div class="wrap"><table><tbody>
    ${ozRow('商品名称',esc(t.title||t.name||'—'))}
    ${ozRow('类目 / 属性',(t.scope.cat?esc(t.scope.cat)+' · '+ozCatAttrs(t.scope.cat).filter(([n])=>n!=='名称'&&n!=='品牌').length+' 项属性':'不限类目（草稿里再选类目）'))}
    ${ozRow('规格 / SKU',(hasTier?esc((t.tier||[]).map(x=>x.name).join(' × '))+' → '+(t.skus||[]).length+' 个 SKU（货号 前缀-01-01…）':'单规格 · 1 个 offer_id（前缀-01）'))}
    ${ozRow('主图 / 详情',(t.images||[]).length+' 张主图 · 详情 '+(t.desc?t.desc.replace(/<[^>]+>/g,'').length+' 字':'空'))}
    ${ozRow('价格',(pr?(pr.status==='disabled'?'<span style="color:#c2372b">定价模板「'+esc(pr.name)+'」已停用，将用模板预设价</span>':'定价模板「'+esc(pr.name)+'」：按采购成本自动算售价 + 划线价 1.3× + 最低价 0.85×'):esc('预设售价 '+(+t.price?ozMoney(t.price):'未设（需到草稿补价）'))))}
    ${ozRow('物流',(lg?(lg.status==='disabled'?'<span style="color:#c2372b">物流模板「'+esc(lg.name)+'」已停用，将用模板自带物流字段</span>':esc('物流模板「'+lg.name+'」：'+lg.weight+' kg · '+ozDimTxt(lg.dim)+' · '+(lg.warehouseId?((ozWarehouses.find(w=>w.id===lg.warehouseId)||{}).name||lg.warehouseId)+'（不属目标店铺时改用该店默认仓）':'用各店默认仓'))):esc(t.weight+' kg · '+ozDimTxt(t.dim)+' · 用各店默认仓')))}
    ${ozRow('尺码表',(sc?(sc.status==='disabled'?'<span style="color:#c2372b">尺码表「'+esc(sc.name)+'」已停用，将跳过</span>':esc('尺码表模板「'+sc.name+'」（'+(sc.cols||[]).length+' 列 × '+(sc.rows||[]).length+' 行）· 仅服装 / 鞋靴类目写入草稿')):'未引用（服装 / 鞋靴类目草稿需自行补选）'))}
   </tbody></table></div>
  </div>
 </section>`
 ozTplDlg('创建商品 · 模板「'+esc(t.name)+'」',side,main,{tip:'每店 1 份采集箱草稿；生成后可继续编辑再发布',okLabel:'生成草稿',okAct:'ozTplCreateDo',okKey:t.id})
 ozTplCreateRefresh()
}
function ozTplCreateRefresh(){
 const x=ozTplCreateX;if(!x)return
 const t=ozTplById(x.id);if(!t||!document.getElementById('ozTplCPrev'))return
 const dlg=document.querySelector('dialog[open]')
 const shops=dlg?[...dlg.querySelectorAll('input[name="ozTplCShop"]:checked')].map(v=>+v.value):[]
 const pe=dlg?dlg.querySelector('#ozTplCPrefix'):null
 const prefix=String((pe&&pe.value)||'').trim().toUpperCase()
 const prefOk=/^[A-Za-z0-9_-]{1,20}$/.test(prefix)
 const plans=shops.map(si=>({si,plan:ozTplPlan(t,si,prefix||'SKU')}))
 const allOffer=shops.length>0&&plans.every(p=>p.plan.offer)
 const checks=[
  {ok:(t.status||'active')!=='disabled',label:'模板启用中',hint:(t.status||'active')==='disabled'?'模板已停用，启用后才能创建商品':'已启用'},
  {ok:shops.length>0,label:'目标店铺',hint:shops.length?shops.map(i=>ozShop(i).short).join('、'):'至少勾选 1 家店铺'},
  {ok:prefOk,label:'货号前缀',hint:prefOk?prefix:'字母 / 数字 / _ -，1–20 位'},
  {ok:!shops.length?false:prefOk&&allOffer,label:'货号可用',hint:!shops.length||!prefOk?'—':(allOffer?'所选店铺均可生成唯一 offer_id':'部分店铺该前缀已用尽，请更换前缀')},
  {ok:(t.status||'active')!=='disabled'&&shops.length>0&&prefOk&&allOffer,label:'可生成草稿',hint:(t.status||'active')!=='disabled'&&shops.length>0&&prefOk&&allOffer?'将创建 '+shops.length+' 份草稿':'先完善上方条件'}
 ]
 ozTplCheckRefresh('ozTplCChecks',checks)
 const prev=document.getElementById('ozTplCPrev')
 if(prev)prev.innerHTML=!shops.length?'<tr class="ozSkuEmpty"><td colspan="6">请先在左侧勾选目标店铺。</td></tr>':plans.map(({si,plan})=>`<tr><td><b>${esc(ozShop(si).short)}</b><br><small>${esc(ozShop(si).clientId)}</small></td><td>${plan.offer?'<code>'+esc(plan.offer)+'</code>':'<span class="ozPrBad">前缀已用尽</span>'}${plan.hasTier?'<br><small>SKU × '+plan.skuN+'</small>':''}</td><td>${plan.price>0?ozMoney(plan.price)+(plan.oldPrice?'<br><small>划线 '+ozMoney(plan.oldPrice)+' · 最低 '+ozMoney(plan.minPrice)+'</small>':''):'<span style="color:#b45309">未设价</span>'}</td><td>${plan.skuN} 个</td><td>${plan.whName?esc(plan.whName):'<span class="ozPrBad">无可用仓</span>'}${plan.whSkip?'<br><small style="color:#b45309">已改用默认仓</small>':''}</td><td>${plan.scId?'<code>'+esc(plan.scId)+'</code>':'<small class="muted">'+(plan.scSkip?'跳过':'—')+'</small>'}</td></tr>`).join('')
 const notes=[],push=m=>{if(m&&!notes.includes(m))notes.push(m)}
 if((t.status||'active')==='disabled')push('模板已停用，启用后才能创建商品')
 const lg=ozTplRefLogi(t),pr=ozTplRefPrice(t),sc=ozTplRefSc(t)
 if(lg&&lg.status==='disabled')push('物流模板 '+lg.id+' 已停用，已改用模板自带物流字段')
 if(pr&&pr.status==='disabled')push('定价模板 '+pr.id+' 已停用，已改用模板预设售价')
 if(sc&&sc.status==='disabled')push('尺码表模板 '+sc.id+' 已停用，草稿未写入尺码表')
 plans.forEach(({si,plan})=>{const sn=ozShop(si).short;push(plan.whSkip);push(plan.scSkip);push(plan.prSkip);if(plan.skuMissingCost)push(sn+'：模板有 SKU 缺少采购成本，已保留预设售价');if(plan.costSkip)push(sn+'：'+plan.costSkip)})
 const nb=document.getElementById('ozTplCNotes')
 if(nb)nb.innerHTML=notes.length?'<ul class="ozTplNotes">'+notes.map(m=>`<li>${esc(m)}</li>`).join('')+'</ul>':'<p class="hintTxt">未发现需要跳过的引用或字段。</p>'
}
// 按模板生成采集箱草稿（模板管理「创建商品」与采集箱「按模板创建」共用）
function ozTplGenerate(t,shops,prefix){
 const lg=ozTplRefLogi(t),pr=ozTplRefPrice(t),sc=ozTplRefSc(t)
 const now=nowStr(),ts=now.slice(5,16),created=[],skips=[],skipOnce=m=>{if(m&&!skips.includes(m))skips.push(m)}
 if(lg&&lg.status==='disabled')skipOnce('物流模板 '+lg.id+' 已停用，已改用模板自带物流字段')
 if(pr&&pr.status==='disabled')skipOnce('定价模板 '+pr.id+' 已停用，已改用模板预设售价')
 if(sc&&sc.status==='disabled')skipOnce('尺码表模板 '+sc.id+' 已停用，草稿未写入尺码表')
 const hasTier=ozTfHasTier(t)
 shops.forEach(si=>{
  const plan=ozTplPlan(t,si,prefix)
  const sn=ozShop(si).short
  if(!plan.offer){skipOnce(sn+' 货号前缀 '+prefix+' 已用尽，请更换前缀');return}
  skipOnce(plan.lgSkip);skipOnce(plan.prSkip);skipOnce(plan.whSkip);skipOnce(plan.scSkip)
  if(plan.skuMissingCost)skipOnce('模板有 SKU 缺少采购成本，已保留预设售价')
  if(plan.costSkip)skipOnce(sn+'：'+plan.costSkip)
  const cat=t.scope.cat||'',name=t.title||t.name||'未命名商品',brand=t.brand||'Нет бренда'
  const attrs={}
  if(cat){Object.assign(attrs,t.attrs||{});if(ozCatAttrs(cat).some(([x])=>x==='名称'))attrs['名称']=name;if(ozCatAttrs(cat).some(([x])=>x==='品牌'))attrs['品牌']=brand}
  const mainOffer=plan.offer
  let price=plan.price,oldPrice=plan.oldPrice,minPrice=plan.minPrice
  const tier=hasTier?JSON.parse(JSON.stringify(t.tier)):[]
  let skus=[],cost0=plan.cost0
  if(hasTier){
   let sn2=0;const usedSku=new Set([mainOffer])
   const nextSku=()=>{let x,guard=0;do{x=mainOffer+'-'+String(++sn2).padStart(2,'0')}while((usedSku.has(x)||ozTplOfferTaken(si,x))&&++guard<1000);usedSku.add(x);return x}
   skus=plan.tplSkus.map(s=>({...ozVariantPreset(s),tiers:[...(s.tiers||[])],spec:s.spec||(s.tiers||[]).join(' / '),offerId:s.offerId&&!ozTplOfferTaken(si,s.offerId)&&!usedSku.has(s.offerId)?(usedSku.add(s.offerId),s.offerId):nextSku(),price:+s.price||0,stock:0,barcode:'',cost:+s.cost||0}))
   cost0=+(skus[0]||{}).cost||0
   if(plan.fm){let priced=0;skus.forEach(s=>{if(s.cost>0){s.price=plan.fm.calc(s.cost);priced++}});if(priced){const pos=skus.filter(s=>s.price>0).map(s=>s.price);if(pos.length)price=Math.max(...pos)}}
  }
  const d={id:'OD-'+(++ozDb.seq.draft),shop:si,offerId:mainOffer,name,cat,brand,attrs,images:JSON.parse(JSON.stringify(t.images||[])),
   price,oldPrice,minPrice,warehouseId:plan.whId,stock:hasTier?0:Math.max(0,Math.round(+t.stock||0)),weight:plan.weight,dim:plan.dim,desc:t.desc||'',
   tier,skus,model:hasTier?mainOffer:'',groupMode:'create',skuName:'',sourceProduct:null,source:{type:'模板创建',cost:cost0,tplId:t.id,tplName:t.name},
   claimedBy:state.user,claimedAt:now,assignee:state.user,taskId:null,pubState:'',failReason:'',productOfferId:'',
   tplId:t.id,tplName:t.name,sizeChartTplId:plan.scId,createdAt:now,updatedAt:ts,
   history:[[ts,'基于商品模板 '+t.id+'「'+t.name+'」创建'+(refNote(lg,pr,plan.scId)?'（展开引用：'+refNote(lg,pr,plan.scId)+'）':'')]]}
  ozDb.drafts.unshift(d);created.push(d.id)
 })
 return {created,skips}
}
function ozTplCreateDo(id){
 const t=ozTplById(id);if(!t||t.type!=='product')return
 if((t.status||'active')==='disabled')return notify('模板已停用，启用后才能创建商品')
 const dlg=document.querySelector('dialog[open]')
 const shops=dlg?[...dlg.querySelectorAll('input[name="ozTplCShop"]:checked')].map(x=>+x.value):[]
 if(!shops.length)return notify('请至少勾选 1 家目标店铺')
 const prefix=String((((dlg&&dlg.querySelector('#ozTplCPrefix'))||{}).value||t.offerPrefix||'SKU')).trim().toUpperCase()
 if(!/^[A-Za-z0-9_-]{1,20}$/.test(prefix))return notify('货号前缀只能用字母 / 数字 / _ -，≤20 位')
 const lim=ozTplShops(t)
 if(shops.some(i=>lim.length&&!lim.includes(i)))return notify('勾选了不在模板适用店铺内的店铺')
 const {created,skips}=ozTplGenerate(t,shops,prefix)
 if(!created.length)return notify(skips[0]||'未生成草稿')
 state.ozDpick=[];ozSave();dialog.close()
 notify('已基于模板创建 '+created.length+' 份采集箱草稿：'+created.join('、')+(skips.length?'；另有 '+skips.length+' 条提示':''))
 render()
 ozTplCreatedModal(created,skips)
}
const refNote=(lg,pr,scId)=>[lg&&'物流 '+lg.id,pr&&'定价 '+pr.id,scId&&'尺码表 '+scId].filter(Boolean).join(' / ')
function ozTplCreatedModal(ids,skips){
 const rows=ids.map(id=>ozDraftById(id)).filter(Boolean)
 const body=`<p class="hintTxt">草稿已进入采集箱（来源：模板创建），可继续编辑完善后发布；预检未通过的会显示「编辑中」，补齐后即可 /v3/product/import。</p>
  <div class="wrap"><table><thead><tr><th>草稿</th><th>店铺</th><th>offer_id</th><th>商品名称</th><th>售价 / SKU</th><th>状态</th><th></th></tr></thead><tbody>${rows.map(d=>`<tr><td><code>${esc(d.id)}</code></td><td>${esc(ozShop(d.shop).short)}</td><td>${esc(d.offerId)}</td><td>${esc(d.name)}</td><td>${d.price?ozMoney(d.price):'—'} · ${d.skus.length||1} SKU</td><td>${ozBadge(ozDraftState(d))}</td><td><button type="button" class="text" data-act="ozDEdit" data-key="${esc(d.id)}">继续编辑</button></td></tr>`).join('')}</tbody></table></div>
  ${skips.length?`<p class="hintTxt" style="color:#b45309">提示：${esc(skips.slice(0,4).join('；'))}${skips.length>4?' 等 '+skips.length+' 条':''}</p>`:''}
  <div class="actions">${link('ozon/商品管理/采集箱','去采集箱查看')}${btn('关闭','draftCancel')}</div>`
 modal('已创建 '+rows.length+' 份草稿',body,true)
}

// ================= 采集箱「存为模板」 =================
const ozTplOfferPrefix=offerId=>{const m=String(offerId||'').trim().match(/^([A-Za-z0-9]+(?:-[A-Za-z0-9]+){0,1})/);return (m?m[1]:'SKU').toUpperCase()}
let ozDsTpl=null // {draftId}
function ozDsChecks(d,name){
 const out=[],add=(ok,label,hint='')=>out.push({ok:!!ok,label,hint})
 add(!!(name||'').trim(),'模板名称')
 add(!!(d.name||'').trim(),'商品名称（草稿 name）',d.name||'草稿未填名称')
 add(!d.cat||ozCategoryAttr.some(c=>c.cat===d.cat),'适用类目',d.cat||'不限类目（模板属性随草稿类目填写）')
 const pref=ozTplOfferPrefix(d.offerId)
 add(/^[A-Za-z0-9_-]{1,20}$/.test(pref),'货号前缀（由草稿 offer_id 推导）',d.offerId?pref+'（原货号 '+d.offerId+'）':'无 offer_id，将用 SKU')
 return out
}
// 从采集箱编辑弹窗进入：先保存尚未提交的表单 / 图片 / SKU 到内存快照，返回编辑或创建模板后原样恢复，不丢未保存修改
function ozDSaveTplOpen(id){
 const d=ozDraftById(id);if(!d)return
 if(!(d.name||'').trim())return notify('请先完善商品名称并保存草稿，再存为模板')
 if(typeof ozDraftFormSnap==='function'&&document.getElementById('ozDName')){ozEditSkus=ozSkuRead();ozEditTiers=ozTierRead();ozEditSnap=ozDraftFormSnap(d)}
 ozDSaveTplModal(id)
}
function ozDSaveTplModal(id){
 const d=ozDraftById(id);if(!d)return
 if(!(d.name||'').trim())return notify('请先完善商品名称并保存草稿，再存为模板')
 ozDsTpl={draftId:id}
 const hasTier=(d.tier||[]).some(t=>(t.options||[]).length)
 const cost0=+(d.source||{}).cost||0
 const skus=hasTier?(d.skus||[]):[{cost:cost0,price:+d.price||0}]
 const missCost=skus.filter(s=>!(+s.cost>0)).length
 const pref=ozTplOfferPrefix(d.offerId)
 const defName=(d.name||'商品')+' · 模板'
 const side=`<aside class="ozEdSide">
  <div class="ozEdCard"><h4>模板信息</h4>
   <label class="ozTlFld">模板名称<input id="ozDSTName" value="${esc(defName)}" maxlength="40" placeholder="如：TWS 蓝牙耳机 Pro · 模板"></label>
   <label class="ozTlFld">状态<select id="ozDSTSt"><option value="active" selected>启用中</option><option value="disabled">已停用</option></select></label>
   <dl class="ozEdMeta"><dt>来源草稿</dt><dd><code>${esc(d.id)}</code> · ${esc(ozShop(d.shop).short)}</dd><dt>草稿状态</dt><dd>${esc(ozDraftState(d))}</dd><dt>模板编号</dt><dd>保存时分配（商品模板 TP-1xx）</dd></dl>
  </div>
  <div class="ozEdCard"><h4>适用范围 <small>存为通用模板</small></h4>
   <dl class="ozEdMeta"><dt>适用类目</dt><dd>${esc(d.cat||'不限类目')}</dd><dt>适用店铺</dt><dd>全部店铺（创建商品时再选目标店）</dd><dt>货号前缀</dt><dd><code>${esc(pref)}</code></dd></dl>
  </div>
  ${ozTplCheckBox('ozDSChecks',ozDsChecks(d,defName))}
 </aside>`
 const main=`<section class="ozEdMain">
  <div class="ozEdSec"><h4>1 · 将存为模板的内容<small>以草稿已保存内容为准；草稿里先保存最新修改再存模板</small></h4>
   <div class="wrap"><table><tbody>
    ${ozRow('商品名称 / 品牌',esc(d.name||'—')+' · '+esc(d.brand||'Нет бренда'))}
    ${ozRow('类目 / 属性',(d.cat?esc(d.cat)+' · '+Object.keys(d.attrs||{}).filter(k=>!['名称','品牌'].includes(k)).length+' 项属性':'不限类目（属性随草稿类目填写）'))}
    ${ozRow('规格 / SKU',(hasTier?esc((d.tier||[]).map(x=>x.name).join(' × '))+' → '+(d.skus||[]).length+' 个 SKU（预设货号不带入，创建时按前缀重排）':'单规格')+(missCost?`<span style="color:#b45309"> · ${missCost} 条 SKU 采购成本为 0（引用定价模板时需补）</span>`:''))}
    ${ozRow('主图 / 详情',(d.images||[]).length+' 张主图（第 1 张为主图）· 详情 '+(d.desc?String(d.desc).replace(/<[^>]+>/g,'').length+' 字':'空'))}
    ${ozRow('价格（₽）',`售价 ${d.price?ozMoney(d.price):'—'} · 划线 ${d.oldPrice?ozMoney(d.oldPrice):'—'} · 最低 ${d.minPrice?ozMoney(d.minPrice):'—'}`)}
    ${ozRow('物流与库存',`${d.weight||0} kg · ${ozDimTxt(d.dim)} · 库存 ${d.stock||0} · 发货仓不带入（创建时用各店默认仓）`)}
    ${ozRow('尺码表',d.sizeChartTplId?'引用 '+esc(d.sizeChartTplId):'未选（服装 / 鞋靴类目草稿需补选）')}
    ${ozRow('详情说明',d.note?esc(d.note):'—')}
   </tbody></table></div>
  </div>
  <div class="ozEdSec"><h4>2 · 模板化规则<small>生成模板后的默认行为</small></h4>
   <ul class="ozTplNotes">
    <li>适用店铺 = 全部店铺；之后按模板创建商品时再选目标店铺（每店 1 份草稿）。</li>
    <li>草稿的 SKU 预设货号不带入模板：创建时按货号前缀 <code>${esc(pref)}</code> + 店铺内唯一序号重排。</li>
    <li>物流引用 / 定价引用不自动挂载：模板保存草稿的重量尺寸与预设价格，需要引用请到「模板管理 → 编辑」选择。</li>
    <li>模板只作用于之后创建的草稿，不回写本草稿与已发布商品卡。</li>
   </ul>
  </div>
 </section>`
 ozTplDlg('存为商品模板 · '+esc(ozDraftName(d)),side,main,{tip:'模板只作用于采集箱草稿，不回写已发布商品卡；返回编辑或创建模板后回到编辑弹窗，未保存的修改保留',cancelLabel:'返回编辑',cancelAct:'ozDSaveTplBack',cancelKey:d.id,okLabel:'创建模板',okAct:'ozDSaveTplDo',okKey:d.id})
}
function ozDsLive(){
 const d=ozDsTpl?ozDraftById(ozDsTpl.draftId):null;if(!d||!document.getElementById('ozDSChecks'))return
 ozTplCheckRefresh('ozDSChecks',ozDsChecks(d,((document.getElementById('ozDSTName')||{}).value||'').trim()))
}
function ozDSaveTplDo(id){
 const d=ozDraftById(id);if(!d)return
 const nm=(((document.getElementById('ozDSTName')||{}).value)||'').trim()
 if(!nm)return notify('请填写模板名称')
 const st=(((document.getElementById('ozDSTSt')||{}).value)||'active')
 const hasTier=(d.tier||[]).some(t=>(t.options||[]).length)
 const cost0=+(d.source||{}).cost||0
 const skus=hasTier?(d.skus||[]).map(s=>({...ozVariantPreset(s),spec:s.spec||(s.tiers||[]).join(' / '),tiers:[...(s.tiers||[])],offerId:'',cost:+s.cost||cost0,price:+s.price||0})):[{spec:'',offerId:'',cost:cost0,price:+d.price||0}]
 const rec={id:ozTplNextId('product'),type:'product',name:nm,status:st==='disabled'?'disabled':'active',version:1,scope:{cat:d.cat||'',shops:[]},
  title:d.name||'',desc:d.desc||'',brand:d.brand||'Нет бренда',attrs:d.cat?{...(d.attrs||{})}:{},
  tier:hasTier?JSON.parse(JSON.stringify(d.tier)):[],skus,images:[...(d.images||[])],
  price:+d.price||0,oldPrice:+d.oldPrice||0,minPrice:+d.minPrice||0,stock:Math.max(0,Math.round(+d.stock||0)),
  weight:+d.weight||.3,dim:{...(d.dim||{l:20,w:12,h:5})},warehouseId:'',logisticsTplId:'',pricingTplId:'',sizeChartTplId:d.sizeChartTplId||'',offerPrefix:ozTplOfferPrefix(d.offerId),note:'',updatedAt:nowStr().slice(5,16),by:state.user}
 ozDb.templates.unshift(rec)
 ozDraftHistory(d,'存为商品模板 '+rec.id+'「'+nm+'」（'+ozTplScopeTxt(rec)+'）')
 ozDsTpl=null;ozSave();notify('已存为商品模板 '+rec.id+' · '+nm+'（已返回编辑弹窗，可在「模板管理 → 商品模板」查看或按模板创建商品）');render();return ozDraftEditModal(d.id)
}

// ================= 二次确认 + 更多操作 =================
function ozTplMoreModal(id){
 const t=ozTplById(id);if(!t)return
 const refs=ozTplRefUsers(id),cnt=ozTplCreated(id),dis=(t.status||'active')==='disabled'
 modal('更多操作 · '+esc(t.name)+' '+esc(t.id),`<div class="pickGroup">
  <button type="button" class="result" data-act="ozTplCopy" data-key="${esc(t.id)}"><span>复制模板</span><small>生成一份「${esc(t.name)} · 副本」（新编号、启用中），不影响原模板与已创建草稿</small></button>
  <button type="button" class="result" data-act="ozTplToggleAsk" data-key="${esc(t.id)}"><span>${dis?'启用模板':'停用模板'}</span><small>${dis?'启用后可重新用于创建商品 / 被商品模板引用':(refs.length?'正被 '+refs.length+' 个商品模板引用：停用后这些模板创建商品时会跳过对应区块':'停用后不可创建商品；已创建的草稿不受影响')}</small></button>
  <button type="button" class="result" data-act="ozTplDelAsk" data-key="${esc(t.id)}"><span style="color:#c2372b">删除模板</span><small>${refs.length?'正被商品模板 '+esc(refs.map(x=>x.id).join('、'))+' 引用，需先解除引用（可改为停用）':'删除后不可恢复'+(cnt?'；已由本模板创建的 '+cnt+' 份草稿保留':'')}</small></button>
 </div><div class="actions">${btn('关闭','draftCancel')}</div>`,true)
}
function ozTplToggleAsk(id){
 const t=ozTplById(id);if(!t)return
 const dis=(t.status||'active')==='disabled',refs=ozTplRefUsers(id),cnt=ozTplCreated(id)
 const html=dis
  ?`<p>确定<b>启用</b>模板 <b>${esc(t.id)} · ${esc(t.name)}</b>？</p><ul class="ozTplNotes"><li>启用后可重新用于「创建商品」，并被商品模板引用。</li><li>不影响已创建的 ${cnt} 份草稿与已发布商品卡。</li></ul>`
  :`<p>确定<b>停用</b>模板 <b>${esc(t.id)} · ${esc(t.name)}</b>？</p><ul class="ozTplNotes"><li>停用后「创建商品」会被拦截，需重新启用。</li>${refs.length?`<li>正被 ${refs.length} 个商品模板引用（${esc(refs.map(x=>x.id).join('、'))}）：这些模板创建商品时会跳过对应区块并提示。</li>`:''}<li>已由本模板创建的 ${cnt} 份草稿与已发布商品卡不受影响；之后可随时重新启用。</li></ul>`
 ozTplConfirm('确认'+(dis?'启用':'停用')+'模板',html,dis?'启用模板':'停用模板','ozTplToggle',t.id,!dis)
}
function ozTplDelAsk(id){
 const t=ozTplById(id);if(!t)return
 const refs=ozTplRefUsers(id)
 if(refs.length)return notify('模板 '+t.id+' 正被商品模板 '+refs.map(x=>x.id).join('、')+' 引用，请先解除引用再删除（可改为停用）')
 const cnt=ozTplCreated(id)
 const html=`<p>确定<b>删除</b>模板 <b>${esc(t.id)} · ${esc(t.name)}</b>？删除后不可恢复。</p><ul class="ozTplNotes"><li>已由本模板创建的 ${cnt} 份采集箱草稿会保留，不受影响。</li><li>当前未被任何商品模板引用，可安全删除。</li><li>如只是暂时不用，建议在「更多操作」里改为停用。</li></ul>`
 ozTplConfirm('确认删除模板',html,'删除模板','ozTplDel',t.id,true)
}
function ozTplBatchOffAsk(){
 const ids=state.ozTplpick||[];if(!ids.length)return
 const list=ids.map(ozTplById).filter(Boolean)
 const refMap=[];ids.forEach(id=>{const r=ozTplRefUsers(id);if(r.length)refMap.push(id+' ← '+r.map(x=>x.id).join('、'))})
 const html=`<p>确定<b>停用</b>所选 <b>${list.length}</b> 个模板？</p><ul class="ozTplNotes"><li>停用后不可用于「创建商品」；已创建草稿与已发布商品卡不受影响，可随时重新启用。</li>${refMap.length?`<li>其中 ${refMap.length} 个正被商品模板引用：${esc(refMap.join('；'))}；这些模板创建商品时会跳过对应区块并提示。</li>`:''}</ul>`
 ozTplConfirm('确认批量停用',html,'停用所选模板','ozTplBatchOff','',true)
}
function ozTplBatchDelAsk(){
 const ids=state.ozTplpick||[];if(!ids.length)return
 const blocked=[],ok=[]
 ids.forEach(id=>{const t=ozTplById(id);if(!t)return;if(ozTplRefUsers(id).length){blocked.push(id);return}ok.push(id)})
 if(!ok.length)return notify('所选模板均被商品模板引用，未删除：'+blocked.join('、'))
 const cnt=ok.reduce((n,id)=>n+ozTplCreated(id),0)
 const html=`<p>确定<b>删除</b>所选中的 <b>${ok.length}</b> 个模板？删除后不可恢复。</p><ul class="ozTplNotes"><li>将删除：${esc(ok.join('、'))}${cnt?'（已由这些模板创建的 '+cnt+' 份草稿保留）':''}</li>${blocked.length?`<li>被商品模板引用、本次跳过：${esc(blocked.join('、'))}（删除后仍保留勾选，可先解除引用或改为停用）</li>`:''}</ul>`
 ozTplConfirm('确认批量删除',html,'删除所选模板','ozTplBatchDel','',true)
}

// ================= 模板动作分派 =================
function ozTplAct(d){
 const k=d.key||''
 const isProdAct=String(d.act).startsWith('ozTf')||d.act==='ozTplSaveProd'
 if(d.act==='ozTplTab'){state.ozTplType=k||'product';state.ozQ='';state.ozTplSt='';state.ozPg=1;state.ozTplpick=[];ozTplProd=null;ozScForm=null;render();return true}
 if(d.act==='ozTplClear'){state.ozQ='';state.ozTplSt='';state.ozPg=1;render();return true}
 if(d.act==='ozTplClearPick'){state.ozTplpick=[];render();return true}
 if(d.act==='ozTplNew'){
  if(k==='product'){ozTplProdOpen('');return true}
  if(k==='sizechart'){ozScOpen('');return true}
  ozTplEditModal(k||'logistics','');return true
 }
 if(d.act==='ozTplEdit'){
  const t=ozTplById(k);if(!t)return true
  if(t.type==='product'){ozTplProdOpen(k);return true}
  if(t.type==='sizechart'){ozScOpen(k);return true}
  ozTplEditModal(t.type,k);return true
 }
 if(d.act==='ozTplSave')return ozTplSaveDo(),true
 if(d.act==='ozTplCalc')return ozTplCalcModal(k),true
 if(d.act==='ozCalcQuick'){
  const [tid,cost]=String(k).split(':')
  const inp=document.getElementById('ozCalcCost'),t=ozTplById(tid),out=document.getElementById('ozCalcOut')
  if(inp)inp.value=cost
  if(t&&out)out.innerHTML=ozTplCalcHtml(t,+cost||0)
  return true
 }
 if(d.act==='ozDNewTpl')return ozDraftTplModal(),true
 if(d.act==='ozDNewTplGo')return ozDraftTplGo(),true
 if(d.act==='ozDNewTplAll'||d.act==='ozDNewTplNone'){document.querySelectorAll('dialog .ozNewTplShop:not(.ft) input:not(:disabled)').forEach(c=>{c.checked=d.act==='ozDNewTplAll';delete c.dataset.keep});ozDNewTplLive();return true}
 if(d.act==='ozTplCreate')return ozTplCreateModal(k),true
 if(d.act==='ozTplCAll'||d.act==='ozTplCNone'){document.querySelectorAll('dialog input[name="ozTplCShop"]:not(:disabled)').forEach(c=>c.checked=d.act==='ozTplCAll');ozTplCreateRefresh();return true}
 if(d.act==='ozTplCreateDo')return ozTplCreateDo(k),true
 if(d.act==='ozTplMore')return ozTplMoreModal(k),true
 if(d.act==='ozTplToggleAsk')return ozTplToggleAsk(k),true
 if(d.act==='ozTplDelAsk')return ozTplDelAsk(k),true
 if(d.act==='ozTplBatchOffAsk')return ozTplBatchOffAsk(),true
 if(d.act==='ozTplBatchDelAsk')return ozTplBatchDelAsk(),true
 if(d.act==='ozDSaveTpl')return ozDSaveTplOpen(k),true
 if(d.act==='ozDSaveTplBack')return ozDraftEditModal(k),true
 if(d.act==='ozDSaveTplDo')return ozDSaveTplDo(k),true
 // —— 商品模板编辑器交互 ——
 if(isProdAct){
  if(!ozTplProd)return true
  const st=ozTplProd,rec=st.rec
  if(d.act==='ozTplSaveProd')return ozTplProdSave(),true
  if(d.act==='ozTfCatOpen'){ozTplProdSnapDom();st.catOpen=!st.catOpen;ozTplProdRerender();return true}
  if(d.act==='ozTfCatL1'){ozTplProdSnapDom();st.catOpen=true;st.catL1=d.l1||k;ozTplProdRerender();return true}
  if(d.act==='ozTfCatClose'){ozTplProdSnapDom();st.catOpen=false;ozTplProdRerender();return true}
  if(d.act==='ozTfCatClear'){
   ozTplProdSnapDom();rec.scope.cat='';rec.attrs={};rec.sizeChartTplId='';st.catOpen=false;st.catL1=null;ozTplProdRerender();return true
  }
  if(d.act==='ozTfCatPick'){
   ozTplProdSnapDom()
   const cat=d.cat||k
   if(cat&&cat!==rec.scope.cat){rec.scope.cat=cat;rec.attrs={'名称':rec.title||'','品牌':rec.brand||'Нет бренда'};if(rec.sizeChartTplId){const sc=ozTplRefSc(rec);if(sc&&sc.scope.cat&&sc.scope.cat!==cat)rec.sizeChartTplId=''}}
   st.catOpen=false;ozTplProdRerender();return true
  }
  if(d.act==='ozTfTierAdd'){
   ozTplProdSnapDom()
   const available=ozCatVariantAttrs(rec.scope.cat).filter(n=>!rec.tier.some(t=>t.name===n));if(!available.length)return notify('请检查适用类目及剩余规格'),true
   rec.tier.push({name:available[0],options:[]});ozTplProdRerender();return true
  }
  if(d.act==='ozTfTierDel'){ozTplProdSnapDom();rec.tier.splice(+k,1);if(!rec.tier.length)rec.skus=[{spec:'',offerId:'',cost:+((rec.skus||[])[0]||{}).cost||0,price:rec.price||0}];ozTplProdRerender();return true}
  if(d.act==='ozTfTierClear'){ozTplProdSnapDom();rec.tier=[];rec.skus=[{spec:'',offerId:'',cost:+((rec.skus||[])[0]||{}).cost||0,price:rec.price||0}];ozTplProdRerender();return true}
  if(d.act==='ozTfTierOptAdd'){
   ozTplProdSnapDom();const i=+k,t=rec.tier[i]
   const inp=document.querySelector('.tierOptInput[data-ti="'+i+'"][data-pre="ozTf"]'),vals=String((inp&&inp.value)||'').split(/[,，]/).map(x=>x.trim()).filter(Boolean)
   if(!t)return true
   if(!vals.length)return notify('请输入规格值，如 黑色'),true
   vals.forEach(v=>{if(!t.options.includes(v))t.options.push(v)})

   if(!ozTfRegen()){const ni=document.getElementById('ozTfTierName_'+i);if(ni)ni.focus()}
   ozTplProdRerender();return true
  }
  if(d.act==='ozTfTierOptDel'){
   ozTplProdSnapDom();const [i,j]=String(k).split(':').map(Number),t=rec.tier[i]
   if(!t)return true
   t.options.splice(j,1)
   if(rec.tier.some(x=>x.options.length))ozTfRegen()
   else rec.skus=[{spec:'',offerId:'',cost:+((rec.skus||[])[0]||{}).cost||0,price:rec.price||0}]
   ozTplProdRerender();return true
  }
  if(d.act==='ozTfSkuGen'){ozTplProdSnapDom();if(!ozTfRegen())return notify('请先填写规格名并至少添加 1 个规格值'),true;ozTplProdRerender();return true}
  if(d.act==='ozTfSkuDel'){ozTplProdSnapDom();rec.skus.splice(+k,1);ozTplProdRerender();return true}
  if(d.act==='ozTfImgDel'){rec.images.splice(+k,1);ozTplImgsRefresh();return true}
  if(d.act==='ozTfImgMain'){const i=+k;if(i>0){rec.images.unshift(rec.images.splice(i,1)[0]);ozTplImgsRefresh()}return true}
  if(d.act==='ozTfDescPreview'){
   const pv=document.getElementById('ozTfDescPrev');if(!pv)return true
   const ta=document.getElementById('ozTDesc');pv.hidden=!pv.hidden
   if(!pv.hidden)pv.innerHTML=String((ta&&ta.value)||'').trim()?ozDescHtml(ta.value):'<span class="muted">暂无内容</span>'
   return true
  }
 }
 // —— 尺码表编辑器交互 ——
 if(['ozScRowAdd','ozScRowDel','ozScSave'].includes(d.act)){
  if(!ozScForm)return true
  if(d.act==='ozScSave')return ozScSave(),true
  ozScSnapDom()
  if(d.act==='ozScRowAdd'){if(ozScForm.rows.length>=60)return notify('尺码行最多 60 行'),true;ozScForm.rows.push({size:'',vals:ozScForm.cols.map(()=>'')})}
  if(d.act==='ozScRowDel'){if(ozScForm.rows.length<=1)return notify('至少保留 1 行尺码行'),true;ozScForm.rows.splice(+k,1)}
  const dl=document.querySelector('dialog[open]'),sc=dl?dl.scrollTop:0
  ozScModal();const d2=document.querySelector('dialog[open]');if(d2)d2.scrollTop=sc
  return true
 }
 if(d.act==='ozTplToggle'){const t=ozTplById(k);if(!t)return true;t.status=(t.status||'active')==='disabled'?'active':'disabled';t.updatedAt=nowStr().slice(5,16);t.by=state.user;ozSave();dialog.close();notify('已'+(t.status==='disabled'?'停用':'启用')+'模板 '+t.id+' · '+t.name+(t.status==='disabled'&&ozTplRefUsers(t.id).length?'：引用的商品模板创建商品时会跳过对应区块':''));render();return true}
 if(d.act==='ozTplCopy'){
  const t=ozTplById(k);if(!t)return true
  const cl=JSON.parse(JSON.stringify(t)),id=ozTplNextId(t.type)
  ozDb.templates.unshift({...cl,id,name:t.name+' · 副本',version:1,status:'active',updatedAt:nowStr().slice(5,16),by:state.user})
  ozSave();dialog.close();notify('已复制模板 '+t.id+' → '+id+'（启用中 · 可在模板管理里继续编辑）');render();return true
 }
 if(d.act==='ozTplDel'){
  const t=ozTplById(k);if(!t)return true
  const users=ozTplRefUsers(k)
  if(users.length)return notify('模板 '+t.id+' 正被商品模板 '+users.map(x=>x.id).join('、')+' 引用，请先解除引用再删除（可改为停用）'),true
  ozDb.templates=ozDb.templates.filter(x=>x.id!==k);state.ozTplpick=(state.ozTplpick||[]).filter(x=>x!==k)
  ozSave();dialog.close();notify('已删除模板 '+k);render();return true
 }
 if(d.act==='ozTplBatchOn'||d.act==='ozTplBatchOff'){
  const on=d.act==='ozTplBatchOn',ids=state.ozTplpick||[];if(!ids.length)return true
  ids.forEach(id=>{const t=ozTplById(id);if(t){t.status=on?'active':'disabled';t.updatedAt=nowStr().slice(5,16);t.by=state.user}})
  state.ozTplpick=[];ozSave();dialog.close();notify('已批量'+(on?'启用':'停用')+' '+ids.length+' 个模板'+(on?'':'：引用停用模板的商品模板创建商品时将跳过对应区块'));render();return true
 }
 if(d.act==='ozTplBatchCopy'){
  const ids=state.ozTplpick||[];if(!ids.length)return true
  const made=ids.map(ozTplById).filter(Boolean).map(t=>{const cl=JSON.parse(JSON.stringify(t)),id=ozTplNextId(t.type);ozDb.templates.unshift({...cl,id,name:t.name+' · 副本',version:1,status:'active',updatedAt:nowStr().slice(5,16),by:state.user});return id})
  state.ozTplpick=[];ozSave();notify('已批量复制 '+made.length+' 个模板（'+made.join('、')+'）');render();return true
 }
 if(d.act==='ozTplBatchDel'){
  const ids=state.ozTplpick||[],blocked=[],ok=[]
  ids.forEach(id=>{const t=ozTplById(id);if(!t)return;if(ozTplRefUsers(id).length){blocked.push(id);return}ok.push(id)})
  if(ok.length)ozDb.templates=ozDb.templates.filter(x=>!ok.includes(x.id))
  state.ozTplpick=blocked;ozSave();dialog.close()
  notify(ok.length?'已删除 '+ok.length+' 个模板'+(blocked.length?'；'+blocked.length+' 个被商品模板引用未删除（'+blocked.join('、')+'，已保留勾选）':''):'所选模板均被商品模板引用，未删除：'+blocked.join('、'))
  render();return true
 }
 return false
}

// —— 模板编辑器表单实时联动（保存校验 / 试算 / 每个店铺的生成预览） ——
document.addEventListener('input',e=>{
 const el=e.target,dlg=document.querySelector('dialog[open]')
 if(!el||!dlg||!dlg.contains(el))return
 if(el.id==='ozTplCPrefix')return ozTplCreateRefresh()
 if(ozTplProd&&document.getElementById('ozTplChecks'))return ozTplProdLive()
 if(ozScForm&&document.getElementById('ozScChecks'))return ozScLive()
 if(ozTplForm&&document.getElementById('ozLogiChecks'))return ozTplLogiLive()
 if(ozTplForm&&document.getElementById('ozPrChecks'))return ozTplPriceLive()
 if(ozDsTpl&&document.getElementById('ozDSChecks'))return ozDsLive()
})
document.addEventListener('change',e=>{
 const el=e.target,dlg=document.querySelector('dialog[open]')
 if(!el||!dlg||!dlg.contains(el))return
 if(el.name==='ozTplCShop')return ozTplCreateRefresh()
 if(el.name==='ozTPlWhPick')return ozTplLogiLive()
 if(ozTplProd&&String(el.id||'').startsWith('ozTfA_'))return ozTplProdLive()
})