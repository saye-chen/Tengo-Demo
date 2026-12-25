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
const ozOfferRows=d=>d.skus?.length?d.skus:[d]
function ozDraftPreflight(d){
 const items=[],add=(ok,label,hint='')=>items.push({ok:!!ok,label,hint})
 const shop=ozShop(d.shop),off=(ozDb.disabled||[]).includes(d.shop)
 add(!off&&ozonShops().some(s=>s.i===d.shop),'目标店铺（Client-Id + Api-Key）',off?shop.name+' · 待授权':shop.name+' · Client-Id '+shop.clientId)
 add(!!(d.name||'').trim(),'商品名称（name）')
 add(/^[A-Za-z0-9_.-]{1,50}$/.test(d.offerId||''),'卖家货号 offer_id（≤50 · 字母 / 数字 / _ - .）',d.offerId?'当前 '+d.offerId:'未填写')
 if(d.offerId){
  const dupP=ozDb.products.some(p=>p.shop===d.shop&&p.offerId===d.offerId&&d.productOfferId!==d.offerId)
  const dupD=ozDb.drafts.some(x=>x.id!==d.id&&x.shop===d.shop&&(x.offerId===d.offerId||ozOfferRows(x).some(r=>r.offerId===d.offerId))&&x.pubState!=='已发布')
  add(!dupP&&!dupD,'offer_id 在店铺内唯一',dupP?'与商品卡 '+d.offerId+' 重复':dupD?'与采集箱其他草稿重复':'')
 }
 add(ozCategoryAttr.some(c=>c.cat===d.cat),'Ozon 类目（/v1/description-category/tree）',d.cat||'未选择类目')
 // 名称 / 品牌已在基本信息单独校验，这里不再重复计入必填属性
 ozCatAttrs(d.cat).forEach(([n,t,req,hint])=>{if(req!=='必填'||n==='名称'||n==='品牌')return;const v=(d.attrs||{})[n];add(String(v||'').trim(),'必填属性：'+n+'（'+t+'）',hint||'')})
 // 属性字典值校验（/v1/description-category/attribute/values）：有字典的属性值必须命中字典，否则平台返回 ATTR_DICT_VALUE_NOT_FOUND
 ozCatAttrs(d.cat).forEach(([n])=>{const vals=OZ_ATTR_VALUES[n],v=String((d.attrs||{})[n]||'').trim();if(!vals||!v)return;add(vals.includes(v),'属性「'+n+'」属于属性字典',vals.includes(v)?'':'当前值「'+v+'」不在字典中')})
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
  const ids=d.skus.map(x=>x.offerId||'')
  add(ids.every(x=>/^[A-Za-z0-9_.-]{1,50}$/.test(x)),'SKU 货号 offer_id（每条 ≤50 · 字母 / 数字 / _ - .）','已选 '+d.skus.length+' 个 SKU')
  add(new Set(ids).size===ids.length,'SKU 货号互不重复',new Set(ids).size!==ids.length?'存在重复的 SKU 货号':'')
  const taken=ozDb.products.some(p=>p.shop===d.shop&&ids.includes(p.offerId))||ozDb.drafts.some(x=>x.id!==d.id&&x.shop===d.shop&&x.pubState!=='已发布'&&[x.offerId,...ozOfferRows(x).map(r=>r.offerId)].some(id=>ids.includes(id)))
  add(d.skus.every(s=>+s.price>=(+d.minPrice||0)),'每个变体售价均不得低于最低价')
  add(!taken,'变体货号不能与同店商品或其他草稿重复')
  add(d.skus.every(x=>+x.price>0&&Number.isSafeInteger(+x.stock)&&+x.stock>=0),'每个 SKU 售价 > 0 且库存 ≥ 0')
 }
 return items
}
const ozDraftErrors=d=>ozDraftPreflight(d).filter(x=>!x.ok)
const ozDraftLocked=d=>['部分成功','发布中','已发布'].includes(d.pubState)||!!ozTaskById(d.taskId)?.results||!!(d.taskId&&d.skus?.length>1)
const ozDraftState=d=>d.pubState||(ozDraftErrors(d).length?'编辑中':'待发布')
const ozDraftCard=d=>d.productOfferId?ozP(d.shop+'|'+d.productOfferId):null
const ozDraftDetailBtn=d=>`<button type="button" data-act="ozDetail" data-kind="draft" data-key="${esc(d.id)}">详情</button>`
const ozDraftCardBtn=card=>card?`<button type="button" data-act="ozDetail" data-kind="product" data-key="${esc(ozPk(card))}">商品卡</button>`:''
// 采集箱弹窗统一摘要条（与在线商品 ozProdHero 同骨架）：缩略图 / 名称 / 草稿与货号 / 店铺 / 状态
function ozDraftHero(d){
 const src=d.sourceProduct!=null?products[d.sourceProduct]:null
 return `<div class="ozDlgHero"><span class="ozOlThumb">${icon((src&&src.icon)||'Box',20)}</span><div class="ozDlgHeroTx"><b>${esc(ozDraftName(d))}</b><div class="ozOlMeta"><code>${esc(d.id)}</code><code>${esc(d.offerId||'—')}</code><span>${esc(ozShop(d.shop).name)}</span></div></div><span class="ozDlgHeroSt">${ozBadge(ozDraftState(d))}</span></div>`
}
// 操作列固定三段：主操作（按状态给下一步）+ 次操作（编辑 / 任务 / 商品卡 / 详情）+ ⋯（低频与危险动作）
// 已发布不再只给一个「商品卡详情」文字链：主操作「再发布」→ 选店生成新草稿，次操作「商品卡」→ 在线商品详情
function ozDraftActs(d){
 const st=ozDraftState(d),card=ozDraftCard(d)
 let main='',sub=''
 if(st==='编辑中'){main=btn('完善','ozDEdit',d.id,'primary');sub=ozDraftDetailBtn(d)}
 else if(st==='待发布'){main=btn('发布','ozDPublish',d.id,'primary');sub=btn('编辑','ozDEdit',d.id)}
 else if(st==='发布中'){main=btn('查询结果','ozTaskQuery',d.taskId||'','primary');sub=btn('任务','ozTaskDetail',d.taskId||'')}
 else if(st==='部分成功'){main=btn('SKU 结果','ozTaskDetail',d.taskId||'','primary');sub=card?ozDraftCardBtn(card):ozDraftDetailBtn(d)}
 else if(st==='发布失败'){main=btn('重新发布','ozDPublish',d.id,'primary');sub=btn('编辑','ozDEdit',d.id)}
 else if(st==='已发布'){main=btn('再发布','ozDRepub',d.id,'primary');sub=card?ozDraftCardBtn(card):ozDraftDetailBtn(d)}
 return `<div class="dxActs">${main}${sub}<button type="button" class="dxMoreBtn" data-act="ozDMore" data-key="${esc(d.id)}" aria-label="更多操作" title="更多操作">⋯</button></div>`
}
const OZ_DRAFT_TIP={'编辑中':'资料未通过预检：点「完善」补齐必填项','待发布':'预检已通过：点「发布」提交 /v3/product/import','发布中':'任务处理中 / 待核实：点「查询结果」刷新结果','部分成功':'部分变体失败：点「SKU 结果」只重发失败项','发布失败':'任务失败：点「重新发布」；需改资料先「编辑」','已发布':'商品卡已创建：点「再发布」上其他店铺或同店新货号，点「商品卡」进在线商品'}
// 再次发布：已发布草稿复制成新草稿 —— 其他店可直接沿用 offer_id；同店或已有同货号的店自动顺延 -2、-3
const ozOfferTaken=(shop,oid,self)=>!!oid&&((self&&self.shop===shop&&(self.offerId===oid||ozOfferRows(self).some(r=>r.offerId===oid)))||ozDb.products.some(p=>p.shop===shop&&p.offerId===oid)||ozDb.drafts.some(x=>x.id!==(self&&self.id)&&x.shop===shop&&x.pubState!=='已发布'&&(x.offerId===oid||ozOfferRows(x).some(r=>r.offerId===oid))))
function ozOfferNext(shop,base,self){
 if(!base)return ''
 if(!ozOfferTaken(shop,base,self))return base
 for(let k=2;k<100;k++){const s=base+'-'+k;if(!ozOfferTaken(shop,s,self))return s}
 return ''
}
function ozRepubPlan(d,shop){
 const base=d.offerId||('OZ-'+d.id),offerId=ozOfferNext(shop,base,d)
 const skus=(d.skus||[]).map(x=>({...x,offerId:ozOfferNext(shop,(x.offerId||base),d)}))
 const ids=skus.length?skus.map(x=>x.offerId):[offerId]
 return {shop,offerId,skus,changed:offerId!==base||skus.some((x,i)=>x.offerId!==(d.skus||[])[i].offerId),ok:!!offerId&&ids.every(Boolean)&&new Set(ids).size===ids.length}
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
 const head=`<div class="dxHead">
  <div class="dxHeadL"><h1>采集箱</h1><span class="dxSub">共 ${base.length} 份草稿 · 完善预检后「发布」；已发布可「再发布」到其他店铺或同店新货号</span></div>
  <div class="dxHeadR">${link('公共/素材库','从素材库认领')}<button class="primary" data-act="ozDNew">${icon('Plus',14)} 新建草稿</button></div>
 </div>`
 const tabCls=k=>k==='已发布'?' ok':k==='编辑中'||k==='发布失败'?' bad':k==='待发布'||k==='部分成功'?' warn':''
 const tabBar=`<div class="dxPills">${['全部',...states].map(k=>{const v=k==='全部'?'':k;return `<button type="button" data-act="ozFilter" data-f="ozDs" data-key="${v}" class="${cur===v?'on':''}${tabCls(k)}" title="${esc(OZ_DRAFT_TIP[k]||'全部状态的草稿')}"><i class="dot"></i>${k} <b>${k==='全部'?base.length:cnt(k)}</b></button>`}).join('')}</div>`
 const shopOrder=[...new Set(all.map(d=>d.shop))]
 const filters=`<div class="dxFilters">
  <div class="dxSearch">${icon('Search',15)}<input class="q" data-ozq value="${esc(state.ozQ||'')}" placeholder="搜索商品名称 / offer_id / 草稿 ID / 类目"></div>
  <select data-ozdshop aria-label="店铺筛选"><option value="">全部店铺</option>${shopOrder.map(i=>`<option value="${i}" ${String(dsh)===String(i)?'selected':''}>${esc(ozShop(i).name)}</option>`).join('')}</select>
  <select data-ozdsrc aria-label="来源筛选"><option value="">全部来源</option>${['公共采集','手工新建','模板创建'].map(t=>`<option value="${t}" ${dsrc===t?'selected':''}>${t}</option>`).join('')}</select>
 </div>`
 const ST_CLS={'编辑中':'warn','待发布':'info','部分成功':'warn','发布中':'info','发布失败':'bad','已发布':'ok'}
 const rows=pg.rows.map(d=>{
  const st=ozDraftState(d),errs=ozDraftErrors(d),src=d.source||{},sh=ozShop(d.shop),wh=ozWarehouses.find(w=>w.id===d.warehouseId)
  const p=d.sourceProduct!=null?products[d.sourceProduct]:null,srcType=src.type||'公共采集',imgs=(d.images||[]),av=(d.images||[]).length&&ozImgIsFile(d.images[0])
  const claimed=ozMember(d.claimedBy).name||'—',assignee=ozMember(d.assignee).name||'—',card=ozDraftCard(d)
  const priceSub=d.price?`划 ${d.oldPrice?ozNum(d.oldPrice):'—'} · 低 ${d.minPrice?ozNum(d.minPrice):'—'}`:'待定价'
  const priceTip=d.price?`划线价 ${d.oldPrice?ozMoney(d.oldPrice):'—'} · 促销限制（最低价）${d.minPrice?ozMoney(d.minPrice):'—'}`:'尚未定价'
  const stSub=st==='部分成功'?ozSkuSummary(ozTaskById(d.taskId)):st==='编辑中'?`待完善 ${errs.length} 项`:st==='发布中'?`${d.taskId||'—'}${ozTaskById(d.taskId)&&ozTaskById(d.taskId).status==='待核实'?' · 待核实':''}`:st==='已发布'&&card?`商品卡${card.audit}`:st==='发布失败'?(d.failReason||'任务未受理'):''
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
 const widths=[...(canPick?['40px']:[]),'auto','128px','136px','126px','96px','132px','196px']
 const body=pg.rows.length?`<article class="card ozOlCard ozDkCard ozTidy"><div class="wrap"><table class="ozOlTbl ozDkTbl"><colgroup>${widths.map(w=>`<col style="width:${w}">`).join('')}</colgroup><thead><tr>${[...(canPick?[`<th>${headPick}</th>`]:[]),...cols.map(c=>`<th>${c}</th>`)].join('')}</tr></thead><tbody>${rows.map(r=>'<tr>'+r.map(c=>`<td>${c}</td>`).join('')+'</tr>').join('')}</tbody></table></div></article>`
  :empty('当前筛选下没有采集箱草稿 · '+link('公共/素材库','去公共素材库认领')+' 或点右上角「新建草稿」')
 const pend=picked.filter(id=>{const d=ozDraftById(id);return d&&ozDraftState(d)==='待发布'}).length
 const bulk=canPick&&picked.length?`<div class="bulkDock"><small>已选 <b>${picked.length}</b> 项${pg.pages>1?'（跨页保留）':''}</small><span class="bulkSep"></span><button type="button" class="bulkBtn primary" data-act="ozDBatchPub">批量发布（${pend}）</button><button type="button" class="bulkBtn" data-act="ozDBatchPrice">批量改价</button><button type="button" class="bulkBtn" data-act="ozDBatchStock">批量改库存</button><button type="button" class="bulkBtn" data-act="ozDBatchExport">批量导出</button><button type="button" class="bulkBtn danger" data-act="ozDBatchDel">批量删除</button><button type="button" class="bulkBtn ghost" data-act="ozDClearPick">取消选择</button></div>`:''
 return `<div class="dxWrap">${head}${tabBar}${filters}${body}${bulk}${ozPager(pg)}</div>`
}
// 采集箱行内 ⋯ 菜单：只放低频与危险动作；高频动作（主操作 / 编辑 / 任务 / 商品卡 / 详情）都直接摆在操作列
function ozDraftMoreModal(id){
 const d=ozDraftById(id);if(!d)return
 const st=ozDraftState(d),src=d.source||{},card=ozDraftCard(d)
 const it=(ic,title,desc,act,cls='',extra='')=>`<button type="button" class="ozMoreIt${cls?' '+cls:''}" data-act="${act}" data-key="${esc(d.id)}"${extra}><i>${icon(ic,15)}</i><span><b>${title}</b><small>${desc}</small></span></button>`
 const grp=(t,items)=>items.filter(Boolean).length?`<div class="ozMoreGrp"><h5>${t}</h5><div>${items.filter(Boolean).join('')}</div></div>`:''
 const view=[]
 if(src.url||src.productId!=null||src.platform)view.push(it('Link','查看货源','来源 '+esc(src.type||'公共采集')+(src.platform?' · '+esc(src.platform):'')+(src.cost>0?' · 采购成本 ¥'+src.cost:''),'ozDSource'))
 view.push(it('ListChecks','草稿详情','发布预检 '+ozDraftPreflight(d).filter(x=>x.ok).length+' / '+ozDraftPreflight(d).length+' 通过 · 完整流转记录','ozDetail','',' data-kind="draft"'))
 const flow=[]
 if(st==='已发布'||st==='部分成功')flow.push(it('Copy','再次发布（选店铺）','复制成新草稿发到其他店铺或同店新货号，自动分配唯一 offer_id','ozDRepub'))
 else if(st==='发布中')flow.push(it('Copy','复制为新草稿','发布中结果未定，先「查询结果」；确认失败后再复制或重发','ozDCopy'))
 else flow.push(it('Copy','复制为新草稿','同店铺复制一份，填新 offer_id 后独立编辑发布','ozDCopy'))
 const del=ozDraftLocked(d)?'':it('TriangleAlert','删除草稿','不可恢复；'+(d.taskId?'关联任务 '+esc(d.taskId)+' 保留留痕但无法再重发':'删除后不保留任务与流转'),'ozDDelete','ozMoreIt--danger')
 const tip=st==='已发布'?'已发布：资料 / 价格 / 库存到「在线商品」维护；要上其他店铺或同店再建一条新链接，用「再次发布」。':st==='部分成功'?'部分成功：点「SKU 结果」改条码 / 重试失败变体；不想在原任务上继续，可复制为新草稿换货号重发。':st==='发布中'?'发布中：结果未定，先「查询结果」，不要删除。':''
 modal('更多操作 · '+esc(ozDraftName(d)),`${ozDraftHero(d)}${tip?`<div class="ozDlgNote">${icon('ShieldCheck',15)}<span>${esc(tip)}</span></div>`:''}<div class="ozMoreMenu">${grp('查看',view)}${grp('流转',flow)}${grp('危险操作',[del])}</div><div class="actions">${btn('关闭','draftCancel')}</div>`,true,'ozOlMoreDlg')
}
// 再次发布弹窗：已发布草稿选目标店铺 → 复制成新草稿（其他店沿用 offer_id，同店 / 已占用自动顺延 -2、-3）
function ozDRepublishModal(id){
 const d=ozDraftById(id);if(!d)return
 const st=ozDraftState(d)
 if(st!=='已发布'&&st!=='部分成功')return notify('只有「已发布」或「部分成功」的草稿可以再次发布')
 const base=d.offerId||('OZ-'+d.id)
 const partial=st==='部分成功',card=ozDraftCard(d)
 const intro=partial
  ?`该草稿已部分成功${card?'（成功变体已生成商品卡 '+esc(card.offerId)+'）':''}。只重发失败变体请用「SKU 结果」；要在其他店铺上同款、或在同店另起一条新链接：勾选目标店铺，复制一份新草稿（已成功变体的货号在该店已占用会自动顺延，失败变体沿用原货号），到采集箱确认后提交 <code>/v3/product/import</code>。`
  :`商品卡已在「${esc(ozShop(d.shop).name)}」创建，资料 / 价格 / 库存请到「在线商品」维护。要在别的店铺上同款、或在同店再建一条新链接：勾选目标店铺，系统会复制一份新草稿（类目属性、主图、价格、规格一并带上，清空任务与商品卡关联，自动分配唯一 offer_id），到采集箱确认后提交 <code>/v3/product/import</code>。`
 const plans=ozonShops().map(s=>({s,plan:ozRepubPlan(d,s.i)}))
 const list=plans.map(({s,plan})=>{
  const own=s.i===d.shop,keep=plan.offerId===base
  const note=!plan.ok?'该店无法分配唯一 offer_id，请先在采集箱 / 在线商品清理同货号':keep?`offer_id 沿用 ${esc(base)}`:`${own?'本店已占用':'该店已有同货号'} → 自动改为 ${esc(plan.offerId)}`
  return `<label class="ozRepubRow"><input type="checkbox" name="ozRepubShop" value="${s.i}" ${plan.ok?'':'disabled'}><span class="ozRepubSh"><b>${esc(s.name)}</b><small>${esc(s.scheme)} · Client-Id ${esc(s.clientId||'—')}${own?' · 当前店铺':''}</small></span><span class="ozRepubNote${plan.ok?'':' bad'}">${note}</span></label>`
 }).join('')
 modal('再次发布 · '+esc(ozDraftName(d)),`<p class="hintTxt">${intro}</p>
  <div class="ozRepubList">${list}</div>
  <p class="hintTxt">可多选；新草稿创建后置顶在「全部」第一页，预检通过后直接点「发布」。</p>
  <div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="ozDRepubDo" data-key="${esc(d.id)}">创建新草稿</button></div>`)
}
function ozDRepubDo(id){
 const d=ozDraftById(id);if(!d)return
 const st=ozDraftState(d)
 if(st!=='已发布'&&st!=='部分成功')return notify('只有「已发布」或「部分成功」的草稿可以再次发布')
 const picks=[...dialog.querySelectorAll('input[name=ozRepubShop]:checked')].map(x=>+x.value)
 if(!picks.length)return notify('请至少勾选 1 家目标店铺')
 const now=nowStr().slice(5,16),base=d.offerId||('OZ-'+d.id),made=[],bad=[]
 picks.forEach(si=>{
  const shop=ozonShops().find(s=>s.i===si);if(!shop)return
  const plan=ozRepubPlan(d,si);if(!plan.ok){bad.push(shop.short);return}
  const nid='OD-'+(++ozDb.seq.draft),cl=JSON.parse(JSON.stringify(d))
  // 目标店铺没有原发货仓时换成该店默认仓，避免新草稿一出预检就挂在「发货仓不属于店铺」
  const whId=ozWarehouses.some(w=>w.id===cl.warehouseId&&w.shop===si)?cl.warehouseId:((ozWarehouses.find(w=>w.shop===si)||{}).id||'')
  ozDb.drafts.unshift({...cl,id:nid,shop:si,warehouseId:whId,offerId:plan.offerId,skus:plan.skus,
   taskId:null,pubState:'',failReason:'',productOfferId:'',
   claimedBy:state.user,claimedAt:now,assignee:state.user,createdAt:now,updatedAt:now,
   history:[[now,'由 '+d.id+'（'+ozDraftState(d)+'）再次发布至 '+shop.name+'，offer_id '+plan.offerId+(plan.offerId!==base?'（原货号 '+base+' 在该店已占用，自动顺延）':'')]]})
  made.push(nid+(plan.offerId!==base?'（'+plan.offerId+'）':''))
 })
 if(!made.length)return notify('未生成草稿'+(bad.length?'：'+bad.join('、')+' 无法分配唯一 offer_id':''))
 if(!ozSave()){ozDb.drafts.splice(0,made.length);ozDb.seq.draft-=made.length;return notify('保存失败，未创建草稿，请重试')}
 dialog.close();Object.assign(state,{ozDs:'',ozQ:'',ozDsh:'',ozDsrc:'',ozDpg:1,ozDpick:[]})
 notify('已生成 '+made.length+' 份新草稿：'+made.join('、')+'（置顶，确认后即可点「发布」）');render()
}
// —— 新建 / 复制 / 删除 / 批量改价 / 批量改库存 / 批量发布 / 批量删除：统一弹窗表单（摘要条 + 指标 + 字段级校验 + 影响清单） ——
const ozOfferValid=v=>/^[A-Za-z0-9_.-]{1,50}$/.test(v||'')
// 新建草稿：先填目标店铺 / 名称 / 货号 / 类目（选填），创建后再进编辑弹窗补全其余资料；取消不产生空草稿
function ozDraftNewModal(){
 const shops=ozonShops()
 if(!shops.length)return notify('当前没有已授权的 Ozon 店铺')
 const leaves=ozCatTree().flatMap(g=>g.leaves.map(l=>l.cat))
 modal('新建草稿 · Ozon 采集箱',`<p class="hintTxt">Ozon 没有「全球商品」层：一店一 Client-Id、offer_id 店内唯一。填写基本信息创建草稿，再在编辑弹窗补全类目属性、主图、价格 / 规格与发货仓，预检通过后提交 <code>/v3/product/import</code>。</p>
  <div class="ozFormGrid">
   <label class="ozFld full">目标店铺<em>发布到哪家店</em><select id="ozDNShop">${shops.map(s=>`<option value="${s.i}">${esc(s.name)} · ${esc(s.scheme)} · Client-Id ${esc(s.clientId)}</option>`).join('')}</select><span class="ozFldErr"></span></label>
   <label class="ozFld full">商品名称<em>name · 必填</em><input id="ozDNName" maxlength="120" placeholder="如：TWS 蓝牙耳机 Pro 降噪版"><span class="ozFldErr"></span></label>
   <label class="ozFld">卖家货号 offer_id<em>字母 / 数字 / _ - . · ≤50 · 店内唯一</em><input id="ozDNOffer" maxlength="50" placeholder="如 OZ-EAR-001"><span class="ozFldErr"></span></label>
   <label class="ozFld">Ozon 类目<em>选填，也可稍后在编辑弹窗选择</em><select id="ozDNCat"><option value="">暂不选择类目</option>${leaves.map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join('')}</select><span class="ozFldErr"></span></label>
  </div>
  <div class="ozDlgNote">${icon('ShieldCheck',15)}<span>创建后草稿为「编辑中」，在编辑弹窗补齐必填项并通过预检后变为「待发布」；未创建前取消不会留下空草稿。</span></div>
  <div class="actions">${btn('取消','draftCancel')}<button class="primary" id="ozDNGo" data-act="ozDNewDo">创建草稿并编辑</button></div>`,true)
 ozDraftNewLive()
}
// 新建草稿：名称 / 店铺 / 货号格式与店铺内唯一性实时校验
function ozDraftNewLive(){
 if(!document.getElementById('ozDNShop'))return
 const g=i=>((document.getElementById(i)||{}).value||'').trim()
 const si=+g('ozDNShop'),name=g('ozDNName'),oid=g('ozDNOffer'),cat=g('ozDNCat')
 const eS=ozonShops().some(s=>s.i===si)?'':'请选择已授权店铺'
 const eN=!name?'请填写商品名称':''
 const eO=!oid?'请填写卖家货号 offer_id':(!ozOfferValid(oid)?'offer_id 只能由字母 / 数字 / _ - . 组成，1–50 位':(ozOfferTaken(si,oid,null)?'该店铺内已存在 offer_id '+oid+'（草稿或商品卡），请换一个':''))
 const eC=cat&&!ozCategoryAttr.some(c=>c.cat===cat)?'未登记的类目':''
 ozMarkErr('ozDNShop',eS);ozMarkErr('ozDNName',eN);ozMarkErr('ozDNOffer',eO);ozMarkErr('ozDNCat',eC)
 const b=document.getElementById('ozDNGo');if(b)b.disabled=!!(eS||eN||eO||eC)
}
// 复制为新草稿：同店铺复制，新 offer_id 自动按占用顺延且可修改，创建后直接进编辑弹窗
let ozDraftCopySrc=''
function ozDraftCopyModal(id){
 const d=ozDraftById(id);if(!d)return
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
 const src=ozDraftById(id);if(!src)return
 const g=i=>((document.getElementById(i)||{}).value||'').trim()
 const name=g('ozDCName'),offerId=g('ozDCOffer')
 if(!name){ozFldErr('ozDCName','请填写商品名称');return notify('请填写商品名称')}
 if(!ozOfferValid(offerId)){ozFldErr('ozDCOffer','offer_id 只能由字母 / 数字 / _ - . 组成，1–50 位');return notify('offer_id 只能由字母 / 数字 / _ - . 组成，1–50 位')}
 if(ozOfferTaken(src.shop,offerId,null)){ozFldErr('ozDCOffer','该店铺内已存在 offer_id '+offerId+'（草稿或商品卡），请换一个');return notify('该店铺内已存在 offer_id '+offerId+'，请换一个')}
 const now=nowStr().slice(5,16),nid='OD-'+(++ozDb.seq.draft),cl=JSON.parse(JSON.stringify(src))
 const used=new Set([offerId])
 const skus=(cl.skus||[]).map(x=>{const b=x.offerId||cl.offerId||offerId;let o=ozOfferNext(cl.shop,b,null)||b;for(let k=2;used.has(o)||o===offerId;k++)o=b+'-'+k;used.add(o);return {...x,offerId:o}})
 ozDb.drafts.unshift({...cl,id:nid,name,offerId,skus,taskId:null,pubState:'',failReason:'',productOfferId:'',claimedBy:state.user,claimedAt:now,assignee:state.user,createdAt:now,updatedAt:now,history:[[now,'复制自 '+src.id+'（新 offer_id '+offerId+'，店内唯一）']]})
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
 const all=(state.ozDpick||[]).map(ozDraftById).filter(Boolean)
 const del=all.filter(d=>!ozDraftLocked(d)),lock=all.filter(d=>ozDraftLocked(d))
 if(!del.length)return notify('所选草稿均为「发布中 / 部分成功 / 已发布」，不可删除')
 modal('批量删除草稿 · '+del.length+' 份',`<div class="ozDlgMeta"><span>已选 <b>${all.length}</b> 项</span><span>将删除 <b>${del.length}</b></span><span>跳过 <b>${lock.length}</b>${lock.length?'（锁定状态）':''}</span></div>
  <div class="ozDlgPicks">${del.map(d=>`<span class="skip">${esc(d.id)} ${esc(ozDraftName(d).slice(0,10))} · ${esc(ozDraftState(d))}</span>`).join('')}${lock.map(d=>`<span>${esc(d.id)} 保留 · ${esc(ozDraftState(d))}</span>`).join('')}</div>
  <div class="ozDlgNote warn">${icon('TriangleAlert',15)}<span>删除后不可恢复；关联发布任务保留留痕但无法再重发。锁定状态（发布中 / 部分成功 / 已发布）的草稿会跳过并保留勾选。</span></div>
  <div class="actions">${btn('取消','draftCancel')}<button class="dangerBtn" data-act="ozDBatchDelDo">确认删除（${del.length}）</button></div>`,true)
}
// 批量改价：同一套规则同时驱动实时预览与提交（比例 / 统一售价，含全部变体，低于最低价跳过）
function ozDraftBpPricePlan(){
 const picked=(state.ozDpick||[]).map(ozDraftById).filter(Boolean)
 const mode=((document.getElementById('ozBPmode')||{}).value)||'pct'
 const raw=((document.getElementById('ozBPval')||{}).value||'').trim(),v=raw===''?NaN:+raw
 const rows=picked.map(dr=>{
  if(ozDraftLocked(dr))return {dr,ok:false,lock:true,why:'锁定（发布中 / 部分成功 / 已发布）'}
  if(!(+dr.price>0))return {dr,ok:false,noprice:true,why:'未填写售价'}
  if(raw===''||!Number.isFinite(v))return {dr,ok:false,need:true,why:'待填写数值'}
  if(mode==='pct'&&(!v||v<=-100))return {dr,ok:false,bad:true,why:'调整比例不能为 0 或 ≤ -100%'}
  if(mode==='fixed'&&!(v>0))return {dr,ok:false,bad:true,why:'固定售价必须大于 0'}
  const prices=[dr,...(dr.skus||[])].map(x=>mode==='pct'?Math.max(10,Math.round((+x.price||0)*(1+v/100)/10)*10):Math.round(v))
  if(prices.some(x=>!Number.isFinite(x)||x<=0))return {dr,ok:false,bad:true,why:'新售价 ≤ 0'}
  if(prices.some(x=>x<(+dr.minPrice||0)))return {dr,ok:false,low:true,why:'低于最低价 '+ozMoney(dr.minPrice)}
  return {dr,ok:true,from:+dr.price,to:prices[0],prices}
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
 box.innerHTML=pl.rows.map(r=>r.ok?`<span class="chg">${esc(r.dr.id)} ${ozMoney(r.from)} → ${ozMoney(r.to)}</span>`:`<span class="skip">${esc(r.dr.id)} · ${esc(r.why)}</span>`).join('')||'<span>未选择草稿</span>'
 const go=document.getElementById('ozBPgo');if(go){go.textContent='确认改价（'+pl.ok.length+'）';go.disabled=!pl.ok.length}
}
function ozDraftBpPriceModal(){
 const all=(state.ozDpick||[]).map(ozDraftById).filter(Boolean);if(!all.length)return
 modal('批量改价 · '+all.length+' 份草稿',`<div class="ozDlgMeta" id="ozBPmeta"></div>
  <div class="ozFormGrid">
   <label class="ozFld">调价方式<em>含主商品与全部变体 SKU</em><select id="ozBPmode"><option value="pct">按比例调整（%）</option><option value="fixed">统一设置固定售价（₽）</option></select></label>
   <label class="ozFld">数值<em id="ozBPunit">如 -10 表示降 10%</em><input id="ozBPval" type="number" step="0.01" placeholder="如 -10"><span class="ozFldErr"></span></label>
  </div>
  <div id="ozBPprev" class="ozDlgPicks"></div>
  <div class="ozDlgNote">${icon('ShieldCheck',15)}<span>只改采集箱草稿售价，发布时随 <code>/v3/product/import</code> 生效；每份草稿的主商品与全部变体按同一规则计算，划线价自动抬到不低于最高新售价。低于促销限制（最低价）的草稿会跳过并保留勾选，锁定 / 未定价的草稿直接跳过。</span></div>
  <div class="actions">${btn('取消','draftCancel')}<button class="primary" id="ozBPgo" data-act="ozDBatchPriceDo">确认改价</button></div>`,true)
 ozDraftBpPricePreview()
}
// 批量改库存：只处理有效 FBS / rFBS 仓且未锁定的草稿，逐份显示发货仓与现有库存
function ozDraftBpStockPlan(){
 const picked=(state.ozDpick||[]).map(ozDraftById).filter(Boolean)
 const raw=((document.getElementById('ozBSqty')||{}).value||'').trim()
 const rows=picked.map(dr=>{
  const wh=ozDraftWh(dr)
  if(ozDraftLocked(dr))return {dr,wh,ok:false,lock:true,why:'锁定（发布中 / 部分成功 / 已发布）'}
  if(!wh)return {dr,wh,ok:false,why:'发货仓不可用'}
  if(!ozStockWritable(wh.kind))return {dr,wh,ok:false,readonlyWh:true,why:wh.kind+' 仓只读（FBO / FBP 由平台管理）'}
  return {dr,wh,ok:true}
 })
 const qty=raw!==''&&/^\d+$/.test(raw)?+raw:NaN
 return {rows,raw,qty,ok:rows.filter(r=>r.ok)}
}
function ozDraftBpStockPreview(){
 const box=document.getElementById('ozBSprev');if(!box)return
 const pl=ozDraftBpStockPlan(),qy=Number.isFinite(pl.qty)?pl.qty:null
 const f=document.getElementById('ozBSqty'),fl=f&&f.closest('.ozFld'),msg=pl.raw!==''&&!Number.isFinite(pl.qty)?'库存必须为非负整数':''
 if(fl){fl.classList.toggle('bad',!!msg);const e=fl.querySelector('.ozFldErr');if(e)e.textContent=msg}
 const m=document.getElementById('ozBSmeta');if(m)m.innerHTML=`<span>已选 <b>${pl.rows.length}</b> 项</span><span>可改 <b>${pl.ok.length}</b></span><span>跳过 <b>${pl.rows.length-pl.ok.length}</b></span>`
 box.innerHTML=pl.rows.map(r=>r.ok?`<span class="chg">${esc(r.dr.id)} · ${esc(r.wh.name)}（${esc(r.wh.kind)}）· ${ozNum(r.dr.stock)} → ${qy==null?'待填数量':qy}</span>`:`<span class="skip">${esc(r.dr.id)} · ${esc(r.why)}</span>`).join('')||'<span>未选择草稿</span>'
 const go=document.getElementById('ozBSgo');if(go){go.textContent='确认改库存（'+(qy==null?0:pl.ok.length)+'）';go.disabled=qy==null||!pl.ok.length}
}
function ozDraftBpStockModal(){
 const all=(state.ozDpick||[]).map(ozDraftById).filter(Boolean);if(!all.length)return
 modal('批量改库存 · '+all.length+' 份草稿',`<div class="ozDlgMeta" id="ozBSmeta"></div>
  <div class="ozFormGrid"><label class="ozFld">统一库存数量（件）<em>写入各草稿当前发货仓 · 变体 SKU 同步设置</em><input id="ozBSqty" type="number" min="0" step="1" placeholder="如 50"><span class="ozFldErr"></span></label></div>
  <div id="ozBSprev" class="ozDlgPicks"></div>
  <div class="ozDlgNote">${icon('Warehouse',15)}<span>只处理配置了有效 <b>FBS / rFBS</b> 卖家仓且未锁定的草稿：写入各自草稿当前发货仓（按仓库维度走 <code>/v2/products/stocks</code>），FBO / FBP 仓库存由平台管理不可改，会跳过并保留勾选。</span></div>
  <div class="actions">${btn('取消','draftCancel')}<button class="primary" id="ozBSgo" data-act="ozDBatchStockDo">确认改库存</button></div>`,true)
 ozDraftBpStockPreview()
}
const ozDraftSkipWhy=d=>{const st=ozDraftState(d);return st==='编辑中'?'编辑中 · 待完善 '+ozDraftErrors(d).length+' 项':st==='发布失败'?'发布失败 · 请在行内「重新发布」':st==='已发布'?'已发布 · 可「再发布」':st==='发布中'?'发布中 · 等待结果':st==='部分成功'?'部分成功 · 用「SKU 结果」重发失败变体':st}
function ozDraftBpPubModal(){
 const all=(state.ozDpick||[]).map(ozDraftById).filter(Boolean)
 const ready=all.filter(d=>ozDraftState(d)==='待发布'),skip=all.filter(d=>ozDraftState(d)!=='待发布')
 if(!ready.length)return notify('所选草稿里没有「待发布」项（编辑中请先「完善」通过预检，发布中 / 已发布不可重复发布）')
 modal('批量发布 · '+ready.length+' 份待发布草稿',`<div class="ozDlgMeta"><span>已选 <b>${all.length}</b> 项</span><span>将提交 <b>${ready.length}</b> 条发布任务</span><span>跳过 <b>${skip.length}</b></span></div>
  <div class="ozDlgPicks">${ready.map(d=>`<span class="chg">${esc(d.id)} ${esc(ozDraftName(d).slice(0,12))} · ${esc(ozShop(d.shop).short)}</span>`).join('')}${skip.map(d=>`<span class="skip">${esc(d.id)} · ${esc(ozDraftSkipWhy(d))}</span>`).join('')}</div>
  <div class="ozDlgNote">${icon('ShieldCheck',15)}<span>每份草稿生成一条发布任务（PB-xxxx）并提交 <code>/v3/product/import</code>，草稿进入「发布中」；结果在「发布记录」或采集箱「查询结果」查看。只提交预检已通过的「待发布」草稿，其余跳过并保留勾选。</span></div>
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
// 商品规格与 SKU：先维护规格维度（规格名 + 规格值，如 颜色 / 尺码，最多 2 个），按组合自动生成 SKU 行；每条 SKU 对应 /v3/product/import items[] 的一个 offer_id
// 规格维度 + SKU 组合的通用读写（采集箱 / 商品模板共用，pre 区分 DOM id 前缀：采集箱 'oz'、商品模板 'ozTf'）
function ozTierReadDom(tiers,pre){
 return (tiers||[]).map((t,i)=>{const el=document.getElementById(pre+'TierName_'+i);return {name:(el?el.value:t.name||'').trim(),options:[...(t.options||[])]}})
}
function ozTierRead(){return ozTierReadDom(ozEditTiers,'oz')}
function ozSkuComboGen(tiers,old,pre,basePrice=0,baseCost=0){
 if(!tiers.length||tiers.some(t=>!t.name||!t.options.length))return null
 let combos=[[]];tiers.forEach(dim=>{combos=combos.flatMap(c=>dim.options.map(o=>[...c,o]))})
 if(combos.length>60){notify('SKU 组合超过 60 个，请减少规格值');return null}
 old=old||[];const base=old[0]||{},used=new Set(old.map(m=>m.offerId).filter(Boolean)),taken=new Set();let n=1,next=()=>{let id;do{id=(pre||'SKU')+'-'+(n++)}while(used.has(id));used.add(id);return id}
 return combos.map(c=>{
  let ex=old.find(m=>!taken.has(m)&&(m.tiers||[]).join('|')===c.join('|'))
  if(!ex)ex=old.find(m=>!taken.has(m)&&(m.tiers||[]).length&&m.tiers.every((v,k)=>c[k]===v))
  if(ex){taken.add(ex);return {...ex,tiers:c,spec:c.join(' / ')}}
  return {tiers:c,spec:c.join(' / '),offerId:next(),price:+base.price||+basePrice||0,stock:0,barcode:'',cost:+base.cost||+baseCost||0}
 })
}
function ozSkuGen(){
 const dr=ozDraftById(ozEditSkusId)||{},res=ozSkuComboGen(ozEditTiers,ozEditSkus,dr.offerId||'SKU',+dr.price||0,+(dr.source||{}).cost||0)
 if(!res)return false
 ozEditSkus=res;return true
}
function ozSkuRead(){
 const tb=document.getElementById('ozSkuBody');if(!tb)return ozEditSkus
 return [...tb.querySelectorAll('tr[data-i]')].map(tr=>{
  const o=ozEditSkus[+tr.dataset.i]||{},g=f=>{const el=tr.querySelector('[data-f="'+f+'"]');return el?el.value.trim():''}
  return {...o,tiers:o.tiers||[],spec:o.spec||'',offerId:g('offerId'),price:+g('price')||0,stock:+g('stock')||0,barcode:g('barcode')}
 })
}
function ozSkuRowsInner(){
 if(!ozEditSkus.length)return `<tr class="ozSkuEmpty"><td colspan="6">还没有 SKU 组合：先给规格填写「规格名」，再在规格值里输入并回车添加（至少 1 个），SKU 行会自动生成。</td></tr>`
 const many=ozEditSkus.length>1
 return ozEditSkus.map((s,i)=>`<tr data-i="${i}"><td class="ozSkuSpec">${esc((s.tiers||[]).join(' / ')||s.spec||'—')}</td><td><input data-f="offerId" value="${esc(s.offerId||'')}" placeholder="店内唯一货号"></td><td><input data-f="price" type="number" value="${+s.price||0}"></td><td><input data-f="stock" type="number" min="0" value="${+s.stock||0}"></td><td><input data-f="barcode" value="${esc(s.barcode||'')}" placeholder="选填"></td><td>${many?`<button type="button" class="text" data-act="ozDSkuDel" data-key="${i}">删除</button>`:''}</td></tr>`).join('')
}
function ozSkuTableHtml(){
 if(!ozEditTiers.length)return ''
 return `<div class="ozSkuBar">SKU 列表 · 共 <b id="ozSkuCnt">${ozEditSkus.length}</b> 个变体 SKU</div><div class="ozSkuScroll"><table class="ozSkuTbl"><thead><tr><th>规格值（组合）</th><th>SKU 货号 offer_id</th><th>价格（₽）</th><th>库存</th><th>条码</th><th></th></tr></thead><tbody id="ozSkuBody">${ozSkuRowsInner()}</tbody></table></div>`
}
function ozTierEditorHtml(tiers,pre,acts){
 return `<div class="tierHead"><span class="fLbl">商品规格 <span class="fCnt">${tiers.length}/2 个规格 · 每个规格最多 20 个值 · SKU 组合 ≤60</span></span><div class="fRowBtns">${btn('按规格重新生成 SKU',acts.gen)}${tiers.length<2?btn('＋ 再添加一个规格',acts.add):''}${btn('删除全部规格',acts.clear)}</div></div>`+
  tiers.map((t,i)=>`<div class="tierCard"><div class="tierTop"><span class="tierTag">规格 ${i+1}</span><input class="tdName" id="${pre}TierName_${i}" value="${esc(t.name||'')}" placeholder="规格名称，如 颜色 / 尺码"><button type="button" class="tierDel" data-act="${acts.del}" data-key="${i}">删除</button></div><div class="tierVals">${(t.options||[]).map((o,j)=>`<span class="valChip"><span class="vTxt">${esc(o)}</span><button type="button" data-act="${acts.optDel}" data-key="${i}:${j}" aria-label="删除规格值">${icon('X',11)}</button></span>`).join('')}<input class="tierOptInput" data-ti="${i}" data-pre="${pre}" placeholder="输入规格值，回车添加（可逗号分隔多个）"><button type="button" class="valAdd" data-act="${acts.optAdd}" data-key="${i}">${icon('Plus',13)} 添加</button></div></div>`).join('')
}
function ozTierInner(){
 return ozTierEditorHtml(ozEditTiers,'oz',{gen:'ozDSkuGen',add:'ozDTierAdd',clear:'ozDTierClear',del:'ozDTierDel',optDel:'ozDTierOptDel',optAdd:'ozDTierOptAdd'})
}
function ozTierSectionHtml(){
 return ozEditTiers.length
  ?`<div class="tierBlock" id="ozTierBox">${ozTierInner()}</div>`
  :`<div class="tierBlock" id="ozTierBox"><button type="button" class="tierEnable" data-act="ozDTierAdd">${icon('Plus',16)} 开启商品规格</button><p class="hintTxt">不开启即单规格商品：直接按上方「卖家货号 offer_id / 售价 / 库存」发布；有颜色、尺码等变体时开启，按规格名 + 规格值自动生成 SKU 组合。</p></div>`
}
function ozSkuRefresh(){
 const box=document.getElementById('ozTierBox');if(box)box.innerHTML=ozTierInner()
 const w=document.getElementById('ozSkuWrap');if(w)w.innerHTML=ozSkuTableHtml()
}
// 读取编辑弹窗当前已填内容（不落库），供类目面板展开 / 收起后重绘时回填
function ozDraftFormSnap(dr){
 const g=id=>((document.getElementById(id)||{}).value||'').trim()
 const attrs={};ozCatAttrs(dr.cat).forEach(([n],ix)=>{const el=document.getElementById('ozDA_'+ix);if(el)attrs[n]=n==='品牌'?g('ozDBrand'):n==='名称'?g('ozDName'):el.value.trim()})
 return {id:dr.id,name:g('ozDName'),offerId:g('ozDOffer'),brand:g('ozDBrand'),attrs,price:+g('ozDPrice')||0,oldPrice:+g('ozDOld')||0,minPrice:+g('ozDMin')||0,stock:Math.round(+g('ozDStock')||0),weight:+g('ozDWeight')||0,dim:{l:+g('ozDL')||0,w:+g('ozDW')||0,h:+g('ozDH')||0},desc:g('ozDDesc'),sizeChartTplId:ozCatNeedsSizeChart(dr.cat)?(g('ozDSc')||''):'',warehouseId:g('ozDWh')||dr.warehouseId}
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
  <div class="ozEdCard"><h4>发布目标</h4><div class="ozEdShop">${ozShopCell(d.shop)}<small>Client-Id ${esc(sh.clientId)} · ${esc(sh.scheme)}</small></div>
   <dl class="ozEdMeta"><dt>草稿</dt><dd>${esc(d.id)} ${ozBadge(ozDraftState(d))}</dd><dt>offer_id</dt><dd>${esc(d.offerId||'—')}</dd><dt>来源</dt><dd>${esc((d.source||{}).type||'公共采集')}${d.source&&d.source.platform?' · '+esc(d.source.platform):''}</dd><dt>认领 / 负责</dt><dd>${esc(ozMember(d.claimedBy).name||'—')} / ${esc(ozMember(d.assignee).name||'—')}</dd><dt>更新时间</dt><dd>${esc(d.updatedAt||'—')}</dd></dl></div>
  <div class="ozEdCard"><h4>发布预检 <b class="${errN?'bad':'ok'}">${errN?errN+' 项待完善':'全部通过'}</b></h4><ul class="ozEdCheck">${pf.map(x=>`<li class="${x.ok?'ok':'bad'}">${x.ok?'✓':'✗'} ${esc(x.label)}${!x.ok&&x.hint?`<small>${esc(x.hint)}</small>`:''}</li>`).join('')}</ul><small class="hintTxt">按已保存内容校验，保存后刷新</small></div>
  <div class="ozEdCard"><h4>模板</h4><div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center"><button type="button" class="text" data-act="ozDSaveTpl" data-key="${esc(d.id)}">存为模板</button><small class="hintTxt">${d.tplId?'基于模板 '+esc(d.tplId)+'「'+esc(d.tplName||'')+'」创建；可再次存为模板':'把当前草稿存成商品模板，之后可在「模板管理 → 商品模板」按模板创建商品'}</small></div></div>
  ${d.taskId?`<div class="ozEdCard"><h4>发布任务</h4><p class="hintTxt">${esc(d.taskId)} · ${d.failReason?`<span style="color:#c2372b">${esc(d.failReason)}</span>`:ozDraftState(d)} ${btn('查看任务','ozTaskDetail',d.taskId)}</p></div>`:''}
  <div class="ozEdCard"><h4>流转记录</h4><ul class="ozEdHist">${(d.history||[]).slice(0,8).map(([t,x])=>`<li><small>${esc(t)}</small> ${esc(x)}</li>`).join('')||'<li>暂无记录</li>'}</ul></div>
 </aside>`
 const main=`<section class="ozEdMain">
  <div class="ozEdSec"><h4>1 · 基本信息与类目</h4>
   <div class="ozEdRow"><label class="grow">商品名称 <em>name · 必填</em><input id="ozDName" value="${esc(d.name||'')}" placeholder="如：TWS 蓝牙耳机 Pro 降噪版"></label></div>
   <div class="ozEdRow"><label>卖家货号 offer_id <em>店内唯一</em><input id="ozDOffer" value="${esc(d.offerId||'')}" placeholder="如 OZ-KBD-001"></label><label>品牌 <em>品牌字典 · 非品牌选 Нет бренда</em><input id="ozDBrand" list="ozBrandList" value="${esc(d.brand||'')}" placeholder="从品牌列表选择或输入">${ozBrandList}</label></div>
   <div class="ozEdRow"><div class="ozEdCatFld"><label>Ozon 类目 <em>/v1/description-category/tree · 逐级选择到叶子</em></label>${ozCatPickerHtml({cat:d.cat,open:ozCatPick.open,l1:ozCatPick.l1,key:d.id,acts:{open:'ozCatOpen',l1:'ozCatL1',pick:'ozDCatPick',close:'ozCatClose'}})}</div></div>
  </div>
  <div class="ozEdSec"><h4>2 · 类目属性<small>${d.cat?esc(d.cat)+' · 必填项由类目字典决定（/v1/description-category/attribute）· 名称 / 品牌见上方':'未选类目'}</small></h4>
   ${!attrs.length?'<p class="hintTxt">未选类目：先从上方类目选择叶子类目，属性会随类目自动加载。</p>':attrRows?`<div class="ozEdAttrs">${attrRows}</div>`:'<p class="hintTxt">该类目除 名称 / 品牌（已在上方基本信息填写）外没有其他类目属性。</p>'}
  </div>
  <div class="ozEdSec"><h4>3 · 商品规格与 SKU<small>变体规格（如 颜色 / 尺码）→ 自动生成 SKU 组合 · 每个 SKU 一个 offer_id</small></h4>
   ${ozTierSectionHtml()}
   <div id="ozSkuWrap">${ozSkuTableHtml()}</div>
   <div class="ozSkuFoot"><small class="hintTxt">规格名 / 规格值写入 Ozon 商品属性（如 颜色、尺码），每条变体对应 /v3/product/import items[] 中独立 offer_id；每个 SKU 的 offer_id 在店铺内唯一，价格 / 库存按行单独维护。</small></div>
  </div>
  <div class="ozEdSec"><h4>4 · 媒体（主图）<small>第 1 张为主图 · 支持本地上传（自动压缩）· <span id="ozDImgCnt">${ozEditImgs.length} / 10</span></small></h4>
   <div class="ozImgGrid" id="ozDImgGrid">${ozDraftImgsInner()}</div>
  </div>
  <div class="ozEdSec"><h4>5 · 价格（₽）</h4>
   <div class="ozEdRow"><label>售价<input id="ozDPrice" type="number" value="${d.price||0}"></label><label>划线价<input id="ozDOld" type="number" value="${d.oldPrice||0}"></label><label>促销限制 / 最低价<input id="ozDMin" type="number" value="${d.minPrice||0}"></label></div>
   <p class="hintTxt">划线价 ≥ 售价；售价不得低于最低价（促销限制）。演示汇率 1 ₽ ≈ ¥0.075。${ozEditSkus.length?`当前有 ${ozEditSkus.length} 个变体 SKU：各 SKU 售价 / 库存以第 3 块 SKU 列表为准，此处为主商品卡的默认售价与库存。`:''}</p>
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
 modal('编辑商品 · '+esc(ozDraftName(d)),`<div class="ozEd">${side}${main}</div><input type="hidden" id="ozDId" value="${esc(d.id)}"><div class="actions"><small class="ozEdFootTip">${esc(d.id)} · ${esc(sh.name)} · offer_id 店内唯一，无全球商品层</small>${btn('取消','draftCancel')}<button class="primary" data-act="ozDSave">保存草稿</button></div>`,true,'ozEdDlg')
}
function ozDraftDetailModal(id){
 const d=ozDraftById(id);if(!d)return
 const pf=ozDraftPreflight(d),sh=ozShop(d.shop),st=ozDraftState(d),card=ozDraftCard(d)
 const next=st==='编辑中'?btn('去完善','ozDEdit',d.id,'primary')
  :st==='待发布'?btn('发布','ozDPublish',d.id,'primary')
  :st==='发布中'?btn('查询结果','ozTaskQuery',d.taskId||'','primary')
  :st==='部分成功'?btn('SKU 结果','ozTaskDetail',d.taskId||'','primary')
  :st==='发布失败'?btn('重新发布','ozDPublish',d.id,'primary')
  :btn('再发布','ozDRepub',d.id,'primary')
 modal('草稿详情 · '+esc(ozDraftName(d)),ozDraftHero(d)+ozKvTable([
  ['草稿 / 状态',`${esc(d.id)} · ${ozBadge(ozDraftState(d))}`],
  ['店铺',ozShopCell(d.shop)+` <small>Client-Id ${esc(sh.clientId)} · ${esc(sh.scheme)}</small>`],
  ['offer_id / 类目',`${esc(d.offerId||'—')} / ${esc(d.cat||'未选类目')}`],
  ['售价',d.price?`${ozMoney(d.price)}（划线 ${ozMoney(d.oldPrice)} · 最低 ${ozMoney(d.minPrice)}）`:'—'],
  ['库存 / 发货仓',`${ozNum(d.stock)} · ${esc((ozWarehouses.find(w=>w.id===d.warehouseId)||{}).name||'—')}`],
  ['主图 / 重量尺寸',`${(d.images||[]).length} 张 · ${d.weight||0} kg · ${(d.dim||{}).l||0}×${(d.dim||{}).w||0}×${(d.dim||{}).h||0} cm`],
  ['来源',esc((d.source||{}).type||'公共采集')+(d.source&&d.source.platform?' · '+esc(d.source.platform):'')+(d.sourceProduct!=null&&products[d.sourceProduct]?' · 货源 '+esc(products[d.sourceProduct].name):'')],
  ['认领人 / 负责人',`${esc(ozMember(d.claimedBy).name||'—')} → ${esc(ozMember(d.assignee).name||'—')}`],
  ['发布任务',d.taskId?`${esc(d.taskId)}${d.failReason?' · <span style="color:#c2372b">'+esc(d.failReason)+'</span>':''} ${btn('查看任务','ozTaskDetail',d.taskId)}`:'—']
 ])+`<p class="hintTxt">${st==='已发布'?'已发布：改资料 / 改价 / 改库存 / 重新提交审核到「在线商品」；要上其他店铺或同店再建一条新链接，用行内「再发布」。':st==='部分成功'?'部分成功：在「SKU 结果」里只重发失败变体；要上其他店铺用行内「再发布」。':''}</p><h4 class="formSec">发布预检（${pf.filter(x=>x.ok).length} / ${pf.length} 通过）</h4><ul class="ozPlainList">${pf.map(x=>`<li style="color:${x.ok?'#17864a':'#c2372b'}">${x.ok?'✓':'✗'} ${esc(x.label)}${x.hint?' <small>'+esc(x.hint)+'</small>':''}</li>`).join('')}</ul>
 <h4 class="formSec">流转记录</h4><ul class="ozPlainList">${(d.history||[]).map(([t,x])=>`<li><small>${esc(t)}</small> ${esc(x)}</li>`).join('')||'<li>暂无记录</li>'}</ul>
 <div class="actions">${card?ozDraftCardBtn(card):''}${next}${btn('关闭','draftCancel')}</div>`,true)
}
function ozDraftPublishModal(id){
 const d=ozDraftById(id);if(!d)return
 if(ozDraftLocked(d))return ozTaskDetailModal(d.taskId)
 const errs=ozDraftErrors(d)
 if(errs.length)return modal('发布预检未通过 · '+esc(ozDraftName(d)),`<p class="hintTxt">还需完善 ${errs.length} 项才能提交 /v3/product/import：</p><ul class="ozPlainList">${errs.map(x=>`<li style="color:#c2372b">✗ ${esc(x.label)}${x.hint?' <small>'+esc(x.hint)+'</small>':''}</li>`).join('')}</ul><div class="actions">${btn('去完善资料','ozDEdit',d.id,'primary')}${btn('关闭','draftCancel')}</div>`,true)
 const sh=ozShop(d.shop)
 modal('发布到 Ozon · '+esc(ozDraftName(d)),ozDraftHero(d)+`<p class="muted">提交 <code>/v3/product/import</code> 生成一条发布任务（记录在「发布记录」）：商品先进入「审核中」，审核通过后由 Ozon 分配 SKU 才能销售；多规格按货号返回结果，成功项锁定，失败项可单独修复重发。${d.skus?.some(x=>x.demoBusy)?'演示样本含服务繁忙与条码重复两种失败。':''}</p>`+
  ozKvTable([['店铺',ozShopCell(d.shop)+` <small>Client-Id ${esc(sh.clientId)}</small>`],['offer_id / 类目',`${esc(d.offerId)} / ${esc(d.cat)}`],...(d.skus||[]).length?[['商品规格',`${(d.tier||[]).map(t=>esc(t.name)+'：'+t.options.map(esc).join(' / ')).join('；')}`],['变体 SKU',`${d.skus.length} 个（items[] 各占一个 offer_id）：`+d.skus.map(x=>esc(x.offerId)+' '+esc(x.spec)+' '+ozMoney(x.price)+' × '+ozNum(x.stock)).join('；')]]:[],['售价 / 划线 / 最低',`${ozMoney(d.price)} / ${ozMoney(d.oldPrice)} / ${ozMoney(d.minPrice)}`],['库存 / 发货仓',`${ozNum(d.stock)} · ${esc((ozWarehouses.find(w=>w.id===d.warehouseId)||{}).name||'—')}`],['主图',(d.images||[]).length+' 张']])+
  `<div class="actions"><button class="primary" data-act="ozDPublishDo" data-key="${esc(d.id)}">确认发布</button>${btn('取消','draftCancel')}</div>`,true)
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
const ozPickedIn=all=>(state.ozPick||[]).filter(id=>all.some(p=>ozPk(p)===id))
let ozOlPageIds=[]
const ozOlPickAll=checked=>`<input type="checkbox" data-act="ozOlPickAll" ${checked?'checked':''} aria-label="全选当前页" title="全选当前页">`
const ozPriceOr=v=>v?ozMoney(v):'—'
const ozStockWarn=p=>{const v=p.stockWarn;return v!==undefined&&v!==null&&v!==''&&Number.isFinite(+v)?+v:20}
const ozIsLow=p=>{const v=sumStock(p);return v>0&&v<ozStockWarn(p)}
const ozMissingAttrs=p=>(ozCatAttrs(p.cat)||[]).filter(([n,t,req])=>req==='必填'&&!String((p.attrs||{})[n]??'').trim()).map(([n])=>n)
function ozOnlinePage(shops){
 const all=ozDb.products.filter(p=>ozInScope(p.shop))
 const view=state.ozOv||'资料'
 const cnt={资料:all.length,价格:all.filter(p=>p.audit==='已上架').length,库存:all.filter(p=>['已上架','审核中'].includes(p.audit)).length}
 const tabs=`<div class="dxPills">${[['资料','商品资料'],['价格','价格'],['库存','库存']].map(([k,l])=>`<button type="button" data-act="ozOv" data-key="${k}" class="${view===k?'on':''}"><i class="dot"></i>${l} <b>${cnt[k]}</b></button>`).join('')}</div>`
 const body=view==='价格'?ozOnlinePriceView(all):view==='库存'?ozOnlineStockView(all):ozOnlineProfileView(all)
 const head=`<div class="dxHead">
  <div class="dxHeadL"><h1>在线商品</h1><span class="dxSub">共 ${all.length} 张商品卡 · 审核通过后检查售价和可售库存</span></div>
  <div class="dxHeadR"><button class="primary" data-go="ozon/商品管理/采集箱">${icon('Plus',14)} 去采集箱发布</button></div>
 </div>`
 return head+tabs+body
}

const ozActs=arr=>`<div class="ozOps">${arr.join('')}</div>`
// 批量条按钮：计数为 0 时禁用，避免点了才提示「没有可处理的项」
const ozBulkBtn=(label,act,n,cls='bulkBtn')=>`<button type="button" class="${cls}" data-act="${act}"${n===0?' disabled title="所选商品里没有可处理的项"':''}>${label}</button>`
const ozSortSel=(f,cur,opts)=>`<label class="ozSortSel"><select data-ozsortf="${f}" aria-label="排序">${opts.map(([v,l])=>`<option value="${v}" ${cur===v?'selected':''}>${l}</option>`).join('')}</select></label>`
const ozOlBar=(chips,sel,ph)=>`<div class="ozOlBar"><div class="ozOlChips">${chips}</div><div class="ozOlTools">${sel}${ozSearchBox(ph)}</div></div>`
const ozOlTable=(widths,head,rows,cls='')=>`<div class="wrap"><table class="ozOlTbl ${cls}"><colgroup>${widths.map(w=>`<col style="width:${w}">`).join('')}</colgroup><thead><tr>${head.map((h,i)=>`<th${String(h).includes('ozOlPickAll')?' class="ozCk"':''}>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>'<tr>'+r.map((c,i)=>`<td${i===0&&String(c).includes('type="checkbox"')?' class="ozCk"':''}>${c}</td>`).join('')+'</tr>').join('')}</tbody></table></div>`
// 商品卡缩略图：商品卡只有图片数量没有真实文件，按类目给配色 + 线性图标，避免 28 张全是一模一样的方块
const OZ_CAT_ICON=[[/耳机|音频/,'Headphones'],[/键盘|鼠标/,'Keyboard'],[/充电|线材|移动电源|扩展坞|小家电|支架/,'Zap'],[/灯|照明|灯具/,'Lamp'],[/美妆/,'Sparkles']]
const ozCatIcon=cat=>{const i=OZ_CAT_ICON.findIndex(([re])=>re.test(cat||''));return i<0?null:{ic:OZ_CAT_ICON[i][1],c:i}}
const ozOlProd=p=>{const ci=ozCatIcon(p.cat);return `<div class="ozOlProd"><span class="ozOlThumb ozCi${ci?ci.c:5}">${icon(ci?ci.ic:'Box',20)}</span><div class="ozOlProdTx"><b title="${esc(p.name)}">${esc(p.name)}</b><div class="ozOlMeta"><code>offer_id ${esc(p.offerId)}</code>${p.sku?`<span class="ozTag info">SKU ${p.sku}</span>`:'<span class="ozTag">SKU 未分配</span>'}<span class="ozOlCat">${esc(p.cat)}</span></div></div></div>`}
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
}
// 编辑弹窗保存校验项（左侧清单与实时刷新共用）：资料 / 价格 / 属性 / 物流包装 / 条码
function ozOEChecks(o){
 const dict=ozCatAttrs(o.cat||''),miss=dict.filter(([n,t,req])=>req==='必填'&&!String((o.attrs||{})[n]??'').trim()).map(([n])=>n)
 const dm=o.dim||{}
 return [
  {ok:!!o.name,label:'商品名称 name'},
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
 const checks=ozOEChecks({name,price,oldPrice:old,minPrice:min,attrs,cat,weight,dim,barcode:g('ozOEBarcode'),warnOk:/^\d+$/.test(whf.warnRaw),whBad:whf.bad.join('、')})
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
 const picked=ozPickedIn(all),allPicked=pg.rows.length&&pg.rows.every(p=>picked.includes(ozPk(p)))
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
 const logs=(ozDb.priceLog||[]).filter(l=>ozInScope(l.shop)).slice(0,8)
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
 `<article class="card"><div class="between"><h3>价格调整记录 <small>最近 ${logs.length} 条 · 手动改价 / 采纳建议价 / 批量调价均写入</small></h3></div>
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
 const picked=ozPickedIn(sell),allPicked=pg.rows.length&&pg.rows.every(p=>picked.includes(ozPk(p))),pickPs=picked.map(ozP).filter(Boolean)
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
 return (zero.length?`<div class="ozAlert">${icon('TriangleAlert',16)}<span class="ozAlertTx"><b>${zero.length} 个在售商品可售库存为 0</b>：${zero.map(p=>esc(p.offerId)).join('、')}。FBO 缺货按销速算的补货量见 ${link('ozon/仓储与供货/补货计划','补货计划')}，建单走 ${link('ozon/仓储与供货/FBO供货单','FBO 供货单')}；卖家仓直接点「改库存」或勾选后批量设置；审核中商品卡不计入。</span></div>`:'')+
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
function ozOnlineProfileView(all){
 const q=(state.ozQ||'').toLowerCase()
 const aud=state.ozAu||'',sort=state.ozPfSort||''
 const sorts={price:(a,b)=>b.price-a.price,stock:(a,b)=>sumStock(b)-sumStock(a),idx:(a,b)=>(b.idx||0)-(a.idx||0),audit:(a,b)=>(OZ_AUD_RANK[a.audit]||9)-(OZ_AUD_RANK[b.audit]||9)}
 const filtered=all.filter(p=>!aud||p.audit===aud).filter(p=>!q||[p.name,p.offerId,String(p.sku),p.cat].join(' ').toLowerCase().includes(q))
 const list=sort&&sorts[sort]?filtered.slice().sort(sorts[sort]):filtered
 const pg=ozPage(list,10)
 ozOlPageIds=pg.rows.map(p=>ozPk(p))
 const picked=ozPickedIn(all),allPicked=pg.rows.length&&pg.rows.every(p=>picked.includes(ozPk(p))),canPick=roleOf()!=='只读',ro=!canPick,pickPs=picked.map(ozP).filter(Boolean)
 const cnt=s=>all.filter(p=>p.audit===s).length
 const rows=pg.rows.map(p=>{
  const key=ozPk(p)
  const stock=Object.entries(p.stocks||{}).filter(([,v])=>v>=0).map(([k,v])=>`<div class="ozOlSku"><b>${esc(k)}</b><span>${ozNum(v)}</span></div>`).join('')||'<small class="muted">—</small>'
  // 卖家仓（FBS / rFBS）可改的商品卡在行内直接给「改库存」；只有 FBO / FBP 只读仓的在「⋯」里说明原因
  const stkBtn=Object.keys(p.stocks||{}).some(ozStockWritable)?[ozPBtn('改库存','ozStock',key,'sec')]:[]
  const ops=ro?[ozPBtn('查看详情','ozDetail',key,'pri',' data-kind="product"')]:(p.audit==='归档'?[ozPBtn('恢复上架','ozUnarchive',key,'pri')]
   :p.audit==='已上架'?[ozPBtn('编辑','ozOnlineEdit',key,'pri'),ozPBtn('改价','ozPrice',key,'sec'),...stkBtn]
   :p.audit==='审核中'?[ozPBtn('编辑','ozOnlineEdit',key,'pri'),ozPBtn('查询','ozAuditPoll',key,'sec',' title="查询审核结果 /v3/product/info/list"'),...stkBtn]
   :p.audit==='被拒'?[ozPBtn('编辑','ozOnlineEdit',key,'pri'),ozPBtn('重新提交','ozReaudit',key,'sec')]
   :[ozPBtn('编辑','ozOnlineEdit',key,'pri'),ozPBtn('提交审核','ozReaudit',key,'sec')]).concat(ozOlMore(key))
  return [
   ...(canPick?[`<input type="checkbox" data-act="ozPfPick" data-key="${esc(key)}" ${picked.includes(key)?'checked':''} aria-label="选择${esc(p.name)}">`]:[]),
   ozOlProd(p),ozOlShop(p),
   `<div class="ozOlPrice"><b>${ozMoney(p.price)}</b>${ozIdxTag(p.idx)}</div><span class="ozOlSub">划线 ${ozPriceOr(p.oldPrice)} · 最低 ${ozPriceOr(p.minPrice)}</span>`,
   ozCostCell(p,ro),
   `<div class="ozOlSkus">${stock}</div>`,
   ozOlState(p.audit)+(p.audit==='被拒'&&p.reject?`<span class="ozOlSub danger">${esc(p.reject)}</span>`:''),
   ozActs(ops)
  ]
 })
 const pBack=pickPs.filter(p=>p.audit==='归档').length,pPrice=pickPs.filter(p=>['已上架','审核中','被拒'].includes(p.audit)).length,pStock=pickPs.filter(p=>['已上架','审核中'].includes(p.audit)).length,pRe=pickPs.filter(p=>['被拒','草稿'].includes(p.audit)).length,pArc=pickPs.filter(p=>['已上架','被拒','草稿'].includes(p.audit)).length
 const bulk=canPick&&picked.length?`<div class="bulkDock"><small>已选 <b>${picked.length}</b> 项</small><span class="bulkSep"></span>${ozBulkBtn('批量提交审核（'+pRe+'）','ozPfBulkReaudit',pRe,'bulkBtn primary')}${ozBulkBtn('批量归档（'+pArc+'）','ozPfBulkArchive',pArc)}${ozBulkBtn('批量恢复上架（'+pBack+'）','ozOlBulkUnarchive',pBack)}${ozBulkBtn('批量改价（'+pPrice+'）','ozOlBulkPrice',pPrice)}${ozBulkBtn('批量改成本（'+picked.length+'）','ozOlBulkCost',picked.length)}${ozBulkBtn('批量改库存（'+pStock+'）','ozSBulk',pStock)}<button type="button" class="bulkBtn" data-act="ozOlBulkExport">批量导出</button><button type="button" class="bulkBtn ghost" data-act="ozPfClearPick">取消选择</button></div>`:''
 const chips=[['','全部 '+all.length],['已上架','已上架 '+cnt('已上架')],['审核中','审核中 '+cnt('审核中')],['被拒','被拒 '+cnt('被拒')],['草稿','草稿 '+cnt('草稿')],['归档','归档 '+cnt('归档')]].map(([v,l])=>ozChip('ozAu',v,l,aud)).join('')
 const sel=ozSortSel('ozPfSort',sort,[['','默认排序'],['price','售价从高到低'],['stock','库存从高到低'],['idx','价格指数从高到低'],['audit','审核状态']])
 return ozOlBar(chips,sel,'搜索商品名 / offer_id / SKU')+
 (pg.rows.length?`<article class="card ozOlCard">${ozOlTable([...(canPick?['40px']:[]),'auto','120px','132px','112px','94px','98px','210px'],[...(canPick?[ozOlPickAll(allPicked)]:[]),'商品','店铺 / 类型','售价 · 指数','成本价 · 毛利','库存 · 分仓','状态','操作'],rows)}${ozPager(pg)}
 <p class="hintTxt">审核被拒的常见原因：主图含水印或促销文案、必填属性缺失、属性字典值不存在、超尺寸超重。修改后走 /v3/product/import 更新并重新进入「审核中」；行内只直接给出当前状态最常用的 2 个操作（主操作 + 次操作），改库存 / 归档 / 查询审核结果 / 查看完整详情等收在「⋯」里。<br><b>成本价</b>是 Tengo 内部经营字段，不调用 Ozon API、不回写平台：草稿 / 货源带入（演示样本带入成本），可点「改成本」或勾选后「批量改成本」维护，立即用于毛利率与财务对账 · 利润分析；修改成本不会让商品重新进入审核。</p></article>`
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
 if(roleOf()==='只读'){ops.length=0;state.length=0}
 const view=[it('ListChecks','查看完整详情','主图 · 类目属性 · SKU · 物流包装 · 调价记录','ozDetail','',' data-kind="product"')]
 modal('更多操作 · '+esc(p.name),`${ozProdHero(p)}<div class="ozMoreMenu">${grp('商品维护',ops)}${grp('审核与状态',state)}${grp('查看',view)}</div><div class="actions">${btn('关闭','draftCancel')}</div>`,true,'ozOlMoreDlg')
}
// 在线商品详情：与编辑弹窗同一套左右分栏骨架 —— 左侧概况 / 价格 / 库存 / 调价记录，右侧主图、基础信息、类目属性、SKU、商品详情、物流包装
function ozProductModal(key){
 const p=ozP(key);if(!p)return
 const sh=ozShop(p.shop),catRec=ozCategoryAttr.find(c=>c.cat===p.cat),dict=ozCatAttrs(p.cat),attrs=p.attrs||{},brand=p.brand||'Нет бренда'
 const imgs=Array.isArray(p.images)?p.images:Array.from({length:+p.images||0},(_,i)=>'主图 '+(i+1))
 const stocks=Object.entries(p.stocks||{}),sum=stocks.reduce((a,[,v])=>a+(+v||0),0)
 const sug=ozSuggestPrice(p),age=ozMinAge(p),disc=p.oldPrice>p.price?Math.round((1-p.price/p.oldPrice)*100):0
 const logs=(ozDb.priceLog||[]).filter(l=>l.shop===p.shop&&l.offerId===p.offerId).slice(0,4)
 const w=+p.weight||0,dim=p.dim||{l:0,w:0,h:0},vol=dim.l&&dim.w&&dim.h?dim.l*dim.w*dim.h/6000:0,bill=Math.max(w,vol)
 const names=dict.map(([n])=>n)
 const hintHtml=h=>esc(h).replace(/Нет бренда/g,'<span style="white-space:nowrap">Нет бренда</span>')
 const attrCells=dict.map(([n,t,req,hint])=>{const v=attrs[n],empty=v===undefined||String(v).trim()==='';return `<div><dt>${esc(n)} <em>${esc(t)}${req==='必填'?' · 必填':' · 选填'}</em></dt><dd>${empty?(req==='必填'?ozTag('必填未填写','bad'):'<span class="muted">—</span>'):esc(v)}${hint?`<small class="ozDetHint">${hintHtml(hint)}</small>`:''}</dd></div>`}).join('')
  +Object.keys(attrs).filter(n=>!names.includes(n)&&String(attrs[n]||'').trim()).map(n=>`<div><dt>${esc(n)}</dt><dd>${esc(attrs[n])}</dd></div>`).join('')
 const skus=p.skus||[]
 const skuHtml=skus.length
  ?`<div class="ozSkuScroll"><table class="ozSkuTbl"><thead><tr><th>规格值</th><th>SKU 货号 offer_id</th><th>条码</th><th>价格（₽）</th><th>库存</th></tr></thead><tbody>${skus.map(x=>`<tr><td>${esc(x.spec||'—')}</td><td>${esc(x.offerId||'—')}</td><td>${esc(x.barcode||'—')}</td><td>${ozMoney(x.price)}</td><td>${ozNum(x.stock)}</td></tr>`).join('')}</tbody></table></div>`
  :`<dl class="ozDetGrid"><div><dt>规格</dt><dd>单规格商品（1 个 SKU）</dd></div><div><dt>卖家货号 offer_id</dt><dd><b>${esc(p.offerId)}</b></dd></div><div><dt>Ozon SKU</dt><dd>${p.sku?esc(p.sku):'<span class="muted">未分配（审核通过后由 Ozon 分配）</span>'}</dd></div><div><dt>售价 / 可售库存</dt><dd>${ozMoney(p.price)} / ${ozNum(sum)} 件</dd></div></dl>`
 const side=`<aside class="ozEdSide">
  <div class="ozEdCard"><h4>商品卡概况</h4><div class="ozEdShop">${ozShopCell(p.shop)}<small>Client-Id ${esc(sh.clientId)} · ${esc(sh.scheme)}</small></div>
   <dl class="ozEdMeta"><dt>审核状态</dt><dd>${ozBadge(p.audit)}</dd><dt>offer_id</dt><dd>${esc(p.offerId)}</dd><dt>SKU</dt><dd>${p.sku?esc(p.sku):'未分配'}</dd><dt>条码</dt><dd>${esc(p.barcode||'—')}</dd><dt>类目</dt><dd>${esc(p.cat)}${catRec?`<br><small>type_id ${catRec.typeId}</small>`:''}</dd><dt>品牌</dt><dd>${esc(brand)}</dd><dt>评价</dt><dd>${p.rating?p.rating+'★ · '+ozNum(p.reviews)+' 条':'暂无评价'}</dd><dt>上架时间</dt><dd>${esc(p.createdAt||'—')}</dd><dt>最近更新</dt><dd>${esc(p.updatedAt||'—')}</dd></dl></div>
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
  <div class="ozEdSec"><h4>4 · SKU 规格<small>/v3/product/import items[].offers${skus.length?' · 共 '+skus.length+' 个 SKU':''}</small></h4>${skuHtml}</div>
  <div class="ozEdSec"><h4>5 · 商品详情 description<small>随 /v3/product/import 提交 · 支持 &lt;p&gt; &lt;ul&gt; &lt;li&gt; &lt;b&gt;</small></h4>
   <div class="ozDescPrev">${p.desc&&String(p.desc).trim()?ozDescHtml(p.desc):'<span class="muted">暂无商品描述，点下方「编辑商品」补充卖点、参数与包装清单。</span>'}</div></div>
  <div class="ozEdSec"><h4>6 · 物流与包装</h4>
   ${w||dim.l?`<dl class="ozDetGrid"><div><dt>重量</dt><dd>${w?w+' kg':'—'}</dd></div><div><dt>包装尺寸（长×宽×高）</dt><dd>${dim.l?`${dim.l}×${dim.w}×${dim.h} cm`:'—'}</dd></div><div><dt>体积重 <small>长×宽×高 ÷ 6000</small></dt><dd>${vol?vol.toFixed(2)+' kg':'—'}</dd></div><div><dt>计费重 <small>取实重与体积重较大者</small></dt><dd><b>${bill?bill.toFixed(2)+' kg':'—'}</b></dd></div></dl>`:'<p class="hintTxt">尚未维护重量与包装尺寸，可在「编辑商品」中补充；超过物流方式上限会在发布记录里返回失败原因。</p>'}</div>
 </section>`
 const pk=esc(ozPk(p)),canWh=Object.keys(p.stocks||{}).some(ozStockWritable)
 let acts=`<button data-act="draftCancel">关闭</button>`
 if(roleOf()!=='只读'){
  if(['已上架','审核中'].includes(p.audit))acts+=` <button data-act="ozPrice" data-key="${pk}">改价</button>`+(canWh?` <button data-act="ozStock" data-key="${pk}">改库存</button>`:'')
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
 if(state.ozOEImgsFor!==state.ozOEOffer){ozOEImgs=Array.isArray(p0.images)?p0.images.slice():Array.from({length:+p0.images||0},()=>'');state.ozOEImgsFor=state.ozOEOffer}
 const sn=state.ozOESnap||{},p={...p0,...sn,stocks:p0.stocks}
 const sh=ozShop(p.shop),cat=state.ozOECat||p.cat,catRec=ozCategoryAttr.find(c=>c.cat===cat),catChanged=cat!==p0.cat
 const attrs=ozCatAttrs(cat).filter(([n])=>n!=='名称'&&n!=='品牌')
 const attrRows=attrs.map(([n,t,req,hint])=>`<div class="ozEdAttr ${req==='必填'?'req':''}"><label>${esc(n)} <em>${esc(t)}${req==='必填'?' · 必填':' · 选填'}</em>${hint?`<small>${esc(hint)}</small>`:''}${ozAttrControl('',n,t,hint,catChanged?((sn.attrs||{})[n]||''):((p.attrs||{})[n]||''),true)}<span class="ozFldErr"></span></label></div>`).join('')
 const stkRows=Object.entries(p.stocks||{}).map(([wh,q])=>!ozStockWritable(wh)
  ?`<label>${esc(wh)} <em>只读</em><input value="${ozNum(q)} 件" disabled></label>`
  :`<label>${esc(wh)} 仓位库存 <em>卖家仓 · 可改</em><input data-ozwh="${esc(wh)}" type="number" min="0" step="1" value="${q}"><span class="ozFldErr"></span></label>`).join('')
 const skus=p.skus||[]
 const skuHtml=skus.length?`<div class="ozSkuScroll"><table class="ozSkuTbl"><thead><tr><th>规格值</th><th>SKU 货号</th><th>价格（₽）</th><th>库存</th></tr></thead><tbody>${skus.map(x=>`<tr><td>${esc(x.spec||'—')}</td><td>${esc(x.offerId||'—')}</td><td>${ozMoney(x.price)}</td><td>${ozNum(x.stock)}</td></tr>`).join('')}</tbody></table></div><p class="hintTxt">变体 SKU 在采集箱 / 导入阶段维护（/v3/product/import items[].offers）；此处只读展示。</p>`
  :`<p class="hintTxt">单规格商品：当前商品卡只对应 offer_id <b>${esc(p.offerId)}</b> 一个 SKU。变体 SKU 在采集箱 / 导入阶段维护（/v3/product/import items[].offers）。</p>`
 // 左侧保存校验：按已保存值 + 当前快照预检，保存时以最新输入为准
 const curAttrs=catChanged?{}:(p.attrs||{})
 const initAttrs={...curAttrs}
 if(ozCatAttrs(cat).some(([n])=>n==='名称'))initAttrs['名称']=p.name
 if(ozCatAttrs(cat).some(([n])=>n==='品牌'))initAttrs['品牌']=p.brand||'Нет бренда'
 const checks=ozOEChecks({name:p.name,price:p.price,oldPrice:p.oldPrice,minPrice:p.minPrice,attrs:initAttrs,cat,weight:p.weight,dim:p.dim,barcode:p.barcode})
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
   <div class="ozEdRow"><label class="grow">品牌 <em>品牌字典 · 非品牌选 Нет бренда</em><input id="ozOEBrand" list="ozBrandList" value="${esc(p.brand||'')}" placeholder="非品牌选 Нет бренда">${ozBrandList}</label><label class="ozEdWhFld">条形码 barcode <em>8–13 位数字 · 可留空</em><input id="ozOEBarcode" inputmode="numeric" value="${esc(p.barcode||'')}" placeholder="如：4601234567890"><span class="ozFldErr"></span></label></div>
   <div class="ozEdRow"><div class="ozEdCatFld"><label>类目 category <em>/v1/description-category/tree · 可逐级更换${catRec?' · 当前 type_id '+catRec.typeId:' · 未登记'}${catChanged?' · 已更换，保存后重新进入审核中':''}</em></label>${ozCatPickerHtml({cat,open:state.ozOECatOpen,l1:state.ozOECatL1,key:state.ozOEOffer,acts:{open:'ozOECatOpen',l1:'ozOECatL1',pick:'ozOECatPick',close:'ozOECatClose'}})}</div></div>
  </div>
  <div class="ozEdSec"><h4>2 · 类目属性<small>${esc(cat)} · 必填项由类目字典决定（/v1/description-category/attribute）· 名称 / 品牌见上方</small></h4>
   ${attrs.length?`<div class="ozEdAttrs">${attrRows}</div>`:'<p class="hintTxt">该类目属性字典未登记（演示覆盖 9 个常用类目），仅可修改名称 / 品牌 / 价格 / 库存。</p>'}
   ${catChanged?'<p class="hintTxt">已更换类目：属性按新类目重新填写，原类目属性值不会保留。</p>':''}
  </div>
  <div class="ozEdSec"><h4>3 · SKU 规格<small>/v3/product/import items[].offers${skus.length?' · 共 '+skus.length+' 个 SKU':''}</small></h4>${skuHtml}</div>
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
