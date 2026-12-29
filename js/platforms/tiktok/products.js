// TikTok Shop · 商品管理：采集箱 / 在线商品 / 发布记录 / 模板管理
// 商品发布按「店铺 × 商品」拆任务；四态：处理中 / 成功 / 失败 / 待核实（待核实只能重新查询结果，失败才可重新发布）。
// 页面统一：信号条 + 着色 KPI + 状态页签 + 工具栏（搜索 / 店铺 / 类目 / 清空）+ 固定列宽表格 + 分页；写操作弹窗：左右分栏 + 字段级校验 + 实时预览。
const TT_CATS=['3C 数码','家居日用','女士服饰','美妆个护','运动户外','小家电','家居收纳','宠物用品','母婴玩具']
const ttProdNow=()=>(member(state.user)||members[0]).name
const TTPM_TPL_TYPES=['商品','尺码表','物流','定价']
// 商品类目视觉：图标 + 主色（列表缩略块 / 详情头像共用）
const TTPM_CAT={'3C 数码':['Headphones','#4d6bfe'],'家居日用':['Lamp','#e59400'],'女士服饰':['ShoppingBag','#fe2c55'],'美妆个护':['Sparkles','#7a5af8'],'运动户外':['Compass','#16896b'],'小家电':['Zap','#0e9fb3'],'家居收纳':['Layers','#8b5cf6'],'宠物用品':['Bookmark','#b45309'],'母婴玩具':['Keyboard','#c9184a']}
// 旧模板种子只存名称 / 说明：默认字段按 id 兜底；新建 / 编辑后的模板直接写回 db.templates
const TTPM_TPL_META={
 'TTTPL-1':{cat:'3C 数码',brand:'无品牌',price:39.9,stock:100,logisticsId:'TTTL-1',pricingId:'TTPT-1',sizeId:'',updatedAt:pkDay(-12)},
 'TTTPL-2':{cat:'家居日用',brand:'无品牌',price:29.9,stock:80,logisticsId:'TTTL-2',pricingId:'TTPT-1',sizeId:'',updatedAt:pkDay(-9)},
 'TTTPL-3':{cat:'家居收纳',brand:'无品牌',price:79.9,stock:30,logisticsId:'TTTL-2',pricingId:'TTPT-1',sizeId:'',updatedAt:pkDay(-15)},
 'TTTL-1':{market:'美国',warehouse:'US 海外仓（洛杉矶）',days:'2–4 天',updatedAt:pkDay(-30)},
 'TTTL-2':{market:'英国 / 马来西亚',warehouse:'华南仓（东莞）',days:'4–8 天',updatedAt:pkDay(-25)},
 'TTPT-1':{ship:4.5,rate:15,updatedAt:pkDay(-30)},
 'TTPT-2':{ship:2.8,rate:22,updatedAt:pkDay(-22)}
}
function ttDraftIssues(d){
 const out=[]
 if(!d.name)out.push('缺少商品名称')
 if(!(d.price>0))out.push('价格必须大于 0')
 if(!(d.stock>=0))out.push('库存不能为负')
 if(!d.cat||d.cat==='未分类')out.push('未选择类目')
 if(d.failReason)out.push(d.failReason)
 return out
}
const ttDraftReady=d=>['待发布','编辑中','发布失败'].includes(d.status)&&!ttDraftIssues(d).length
const ttDraftProduct=d=>tiktokDb.products.find(p=>p.shop===d.shop&&p.name===d.name)||null
// —— 商品口径：最低价 / 库存诊断 / 可售天数 / 挂车内容（与经营概览同源） ——
const ttPmFloor=p=>Math.round((p.cost||0)/(1-TT_MIN_MARGIN)*100)/100
const ttPmDiag=p=>p.stock<=0?'缺货':p.stock<20?'偏低':'正常'
const ttPmCover=(p,qty30)=>{const daily=qty30/30;return daily>0?Math.floor(p.stock/daily):null}
const ttPmVids=p=>tiktokDb.videos.filter(v=>v.productId===p.id&&v.shop===p.shop)
const ttPmVidAgg=p=>{const vs=ttPmVids(p);return {n:vs.length,gmv:pkSum(vs,v=>v.gmv),orders:pkSum(vs,v=>v.orders)}}
// —— 展示零件 ——
const ttPmR=v=>`<div class="ttR">${v}</div>`
const ttPmOpts=(list,cur)=>list.map(v=>`<option value="${esc(v)}" ${String(v)===String(cur??'')?'selected':''}>${esc(v)}</option>`).join('')
const ttPmEll=(txt,tip)=>`<span class="ttPmEll" title="${esc(tip||txt||'')}">${esc(txt||'—')}</span>`
const ttPmThumb=p=>{const m=TTPM_CAT[p.cat]||['Box','#64748b'];return `<span class="ttPmThumb" style="--c:${m[1]}">${icon(m[0],17)}</span>`}
const ttPmProd=(p,sub)=>`<div class="ttPmProd">${ttPmThumb(p)}<div class="ttPmProdTx"><b title="${esc(p.name)}">${esc(p.name)}</b><small title="${esc(sub||'')}">${esc(sub||'')}</small></div></div>`
const ttPmKpis=items=>`<div class="ttOvKpis">${items.map(ttOvKpi).join('')}</div>`
const ttPmFoot=txt=>`<p class="ttPmFoot">${txt}</p>`
const ttPmCancel='<button data-action="close">取消</button>'
// 批量操作条（商家后台样式：已选 N 项 | 批量动作 | 取消选择）
const ttPmBulkBar=(n,acts)=>`<div class="ttPmBulk">${icon('CircleCheck',15)}<span>已选择 <b>${n}</b> 项</span><i class="ttPmSep"></i><span class="ttPmBulkActs">${acts}</span><button class="text ttPmBulkX" data-act="pfDo" data-p="${TT}" data-k="prodClearPick">取消选择</button></div>`
// 维度分析：每个面板 = 标题 + 副标题 + 横条列表（label / 横条 / 值）
const ttPmDimPanel=(title,sub,rows)=>`<section class="ttPmDim"><header><b>${title}</b>${sub?`<small>${sub}</small>`:''}</header>${rows.length?`<ul>${rows.map(r=>`<li><span class="ttPmDimL" title="${esc(r.label)}">${esc(r.label)}</span><i class="ttPmDimBar"><em style="width:${Math.max(2,Math.round((r.val/(r.max||1))*100))}%;background:${r.color||'#fe2c55'}"></em></i><b>${esc(r.text)}</b></li>`).join('')}</ul>`:'<p class="ttPmMuted">暂无数据</p>'}</section>`
const ttPmDims=panels=>`<div class="ttPmDims">${panels.map(p=>ttPmDimPanel(p[0],p[1],p[2])).join('')}</div>`
// 按 key 聚合计数 / 求和，降序取 TOP N，并带 max 供横条归一
function ttPmAgg(list,keyFn,valFn,top){
 const m=new Map()
 list.forEach(x=>{const k=keyFn(x);if(k===undefined||k===null||k==='')return;m.set(k,(m.get(k)||0)+(valFn?valFn(x):1))})
 const max=Math.max(1,...m.values())
 return [...m.entries()].sort((a,b)=>b[1]-a[1]).slice(0,top||5).map(([label,val])=>({label,val,max}))
}
const ttPmDim=(rows,color,textFn)=>rows.map(r=>({...r,color,text:textFn?textFn(r.val):String(r.val)}))
// 字段级校验：.ttFld 下挂 .ttFldErr；返回是否出错
function ttPmErr(id,msg){
 const el=document.getElementById(id);if(!el)return !!msg
 const box=el.closest('.ttFld');if(!box)return !!msg
 let e=box.querySelector('.ttFldErr')
 // 错误态用 ttBad 而不是 bad：Ozon 的全局 input 委托会清掉任意 label.bad
 if(msg){box.classList.add('ttBad');if(!e){e=document.createElement('span');e.className='ttFldErr';box.appendChild(e)}e.textContent=msg}
 else{box.classList.remove('ttBad');if(e)e.textContent=''}
 return !!msg
}
const ttPmFld=(id,label,control,hint)=>`<label class="ttFld"><span class="ttFldH">${label}${hint?`<em>${hint}</em>`:''}</span>${control}<span class="ttFldErr"></span></label>`
const ttPmDlg=(side,main,ops)=>`<div class="ttDlg${side?'':' one'}">${side?`<div class="ttDlgSide">${side}</div>`:''}<div class="ttDlgMain">${main}</div></div><div class="actions">${ops}</div>`
const ttPmSide=(title,body,badge)=>`<section class="ttDlgCard"><h4>${title}${badge||''}</h4>${body}</section>`
const ttPmSec=(title,sub,body)=>`<section class="ttDlgSec"><h4>${title}${sub?`<small>${sub}</small>`:''}</h4>${body}</section>`
const ttPmChkHtml=items=>items.map(([ok,txt,sub])=>`<li class="${ok?'ok':'bad'}">${icon(ok?'CircleCheck':'TriangleAlert',13)}<span>${esc(txt)}${sub?`<small>${esc(sub)}</small>`:''}</span></li>`).join('')
// 页内店铺筛选：顶部已收窄到单店时隐藏（按当前有效范围返回选中值）
const ttPmShopCur=()=>{const shops=ttScoped();return shops.length>1&&shops.some(x=>String(x.i)===String(ttS().f.shop))?String(ttS().f.shop):''}
const ttPmShopSel=()=>ttScoped().length>1?pkSel(TT,'shop',[['','全部店铺'],...ttScoped().map(x=>[String(x.i),x.short])],ttPmShopCur()):''
const ttPmClearBtn=()=>{const s=ttS(),f=s.f||{};return (s.q||f.st||f.shop||f.cat||f.src||f.todo)?ttBtn('clearF','清空筛选'):''}
function ttProducts(n,sc){
 if(n==='采集箱')return ttDraftBox(sc)
 if(n==='在线商品')return ttOnlineProducts(sc)
 if(n==='发布记录')return ttReleaseLog(sc,'商品')
 return ttTemplates()
}
// ============ 采集箱 ============
function ttDraftBox(sc){
 const s=ttS(),db=tiktokDb
 const all=ttInScopeList(db.drafts)
 const STATUS_OK=['编辑中','待发布','发布中','发布失败','已发布']
 const st=STATUS_OK.includes(s.tab)?s.tab:''
 const curShop=ttPmShopCur(),curSrc=['公共采集','手工新建','模板创建'].includes(s.f.src)?s.f.src:'',curCat=TT_CATS.includes(s.f.cat)?s.f.cat:''
 // 待办筛选：预检未通过 / 未绑物流模板 / 发布失败待修正（发布中、已发布不在补全范围内）
 const todoDefs=[
  ['pre','预检未通过',d=>ttDraftIssues(d).length&&!['发布中','已发布'].includes(d.status)],
  ['nologi','未绑物流模板',d=>!d.logisticsId&&!['发布中','已发布'].includes(d.status)],
  ['failed','发布失败待修正',d=>d.status==='发布失败']
 ]
 const todoOpts=todoDefs.map(([v,l,fn])=>[v,l,all.filter(fn).length])
 const curTodo=todoOpts.some(t=>t[0]===s.f.todo)?s.f.todo:''
 let list=all.filter(x=>!st||x.status===st)
 if(curTodo)list=list.filter(d=>todoDefs.find(t=>t[0]===curTodo)[2](d))
 if(curShop)list=list.filter(x=>x.shop===+curShop)
 if(curSrc)list=list.filter(x=>(x.source||'公共采集')===curSrc)
 if(curCat)list=list.filter(x=>x.cat===curCat)
 const q=(s.q||'').trim().toLowerCase()
 if(q)list=list.filter(d=>(d.id+d.name+d.cat+(d.brand||'')).toLowerCase().includes(q))
 const pg=pkPaged(TT,list),pick=(s.pick||[]).filter(id=>all.some(d=>d.id===id))
 const n=k=>all.filter(x=>x.status===k).length
 const ready=all.filter(ttDraftReady).length
 const badList=all.filter(d=>ttDraftIssues(d).length&&!['发布中','已发布'].includes(d.status))
 // ① 发布队列条（按状态点击筛选，替代千篇一律的 4 张 KPI 卡）
 const queue=[['', '全部草稿', all.length, '含各状态', '#fe2c55'],['待发布','待发布',n('待发布'),'预检通过可发布','#0e9fb3'],['编辑中','编辑中',n('编辑中'),'补全信息后可发布','#e59400'],['发布失败','发布失败',n('发布失败'),'修正后重新发布','#c2372b'],['发布中','发布中',n('发布中'),'到发布记录查结果','#4d6bfe'],['已发布','已发布',n('已发布'),'已回写店铺商品','#17864a']]
 const queueHtml=`<div class="ttCbQueue">${queue.map(([v,l,c,sub,color])=>`<button class="ttCbQ${st===v?' active':''}" style="--c:${color}" data-act="pfTab" data-p="${TT}" data-k="${esc(v)}"><b>${c}</b><small>${esc(l)}</small><small style="color:#8a90a6;font-size:11px">${esc(sub)}</small></button>`).join('')}</div>`
 // ② 左侧筛选栏：待办（预检未过 / 未绑物流模板 / 失败待修正）/ 类目 / 店铺（带计数，点击即筛）；来源是入口渠道属性，放工具栏下拉
 const catCounts=ttPmAgg(all,x=>x.cat||'未分类',null,6)
 const shopList=ttScoped()
 const rail=`<aside class="ttCbRail">
  <h5>待办筛选</h5>${todoOpts.map(([v,l,c])=>`<button class="ttCbF ttCbTd${curTodo===v?' active':''}" data-act="pfFilter" data-p="${TT}" data-f="todo" data-k="${curTodo===v?'':esc(v)}" title="再次点击取消"><span>${esc(l)}</span><i>${c}</i></button>`).join('')}
  <h5>按类目</h5>${catCounts.map(c=>`<button class="ttCbF${curCat===c.label?' active':''}" data-act="pfFilter" data-p="${TT}" data-f="cat" data-k="${esc(c.label)}"><span>${esc(c.label)}</span><i>${c.val}</i></button>`).join('')}${curCat&&!catCounts.some(c=>c.label===curCat)?`<button class="ttCbF active" data-act="pfFilter" data-p="${TT}" data-f="cat" data-k="${esc(curCat)}"><span>${esc(curCat)}</span><i>1</i></button>`:''}
  ${shopList.length>1?`<h5>按店铺</h5><button class="ttCbF${!curShop?' active':''}" data-act="pfFilter" data-p="${TT}" data-f="shop" data-k=""><span>全部店铺</span><i>${all.length}</i></button>${shopList.map(sh=>`<button class="ttCbF${curShop===String(sh.i)?' active':''}" data-act="pfFilter" data-p="${TT}" data-f="shop" data-k="${sh.i}"><span>${esc(sh.short)}</span><i>${all.filter(x=>x.shop===sh.i).length}</i></button>`).join('')}`:''}
 </aside>`
 // ③ 草稿卡片清单（一行 = 一份草稿：勾选 / 缩略 / 名称与来源 / 售价库存 / 预检 / 操作）
 const bulk=pick.length?ttPmBulkBar(pick.length,ttBtn('draftBulkPub','批量发布',undefined,'lnk')+ttBtn('draftBulkCat','批量设类目')+ttBtn('draftBulkDel','批量删除')):''
 const srcCls=src=>src==='模板创建'?'tpl':src==='公共采集'?'src':''
 const items=pg.rows.map(d=>{
  const issues=ttDraftIssues(d),prod=ttDraftProduct(d)
  let op
  if(d.status==='发布中')op=d.taskId?`<button class="text" data-act="pfDetail" data-p="${TT}" data-sub="task" data-k="${esc(d.taskId)}">查看任务</button>`:'<span class="ttPmMuted">等待提交</span>'
  else if(d.status==='已发布')op=prod?`<button class="text" data-act="pfDetail" data-p="${TT}" data-sub="prod" data-k="${esc(prod.id)}">查看商品</button>`:'<span class="ttPmMuted">已回写店铺</span>'
  else op=ttBtn('draftEdit','编辑',d.id)+(ttDraftReady(d)?ttBtn('draftPub','发布',d.id,'lnk'):`<button class="text" disabled title="${esc(issues[0]||('当前状态「'+d.status+'」不可发布'))}">发布</button>`)+ttBtn('draftDel','删除',d.id,'danger')
  const pre=issues.length?`<div class="ttCbPre"><span class="bad" title="${esc(issues.join('；'))}">${icon('TriangleAlert',13)}<span>${esc(issues[0])}</span></span><small>预检未通过</small></div>`:`<div class="ttCbPre"><span class="okk">${icon('CircleCheck',13)}<span>预检通过</span></span><small title="${esc(d.logisticsId?'已绑物流模板 '+ttTplName(d.logisticsId):'未绑物流模板')}">${d.logisticsId?'已绑物流模板 '+esc(ttTplName(d.logisticsId)):'未绑物流模板'}</small></div>`
  return `<div class="ttCbItem${pick.includes(d.id)?' on':''}">
   ${pkPick(TT,d.id)}${ttPmThumb(d)}
   <div class="ttCbTx"><b title="${esc(d.name)}"><span>${esc(d.name)}</span>${pkBadge(d.status)}</b><small title="${esc(d.cat+' · '+(d.brand||'无品牌'))}"><span class="ttCbTag ${srcCls(d.source||'公共采集')}">${esc(d.source||'公共采集')}</span> ${esc(d.id)} · ${esc(d.cat||'未分类')} · ${esc(d.brand||'无品牌')} · ${d.updatedAt}</small></div>
   <div class="ttCbNums"><div><small>售价</small><b>${ttMoney(d.price)}</b></div><div><small>库存</small><b>${pkNum(d.stock)}</b></div></div>
   ${pre}
   <div class="ttCbAct">${op}</div>
  </div>`
 }).join('')
 const listHtml=items?`<div class="ttCbList">${items}</div>`:`<div class="ttCbEmpty">${icon('Inbox',22)}<b>该筛选下暂无草稿</b><small>换个筛选条件，或点右上角「新建草稿」补一份</small></div>`
 const main=`<div class="ttCbMain">
   ${ttTools(pkSearch(TT,'搜索草稿 ID / 商品名称 / 类目 / 品牌')+`<select class="ttCbSrcSel" data-pff="src" data-pfp="${TT}" aria-label="按来源筛选"><option value=""${!curSrc?' selected':''}>全部来源</option>${['公共采集','手工新建','模板创建'].map(v=>`<option value="${v}"${curSrc===v?' selected':''}>来源：${v}</option>`).join('')}</select>`+ttPmClearBtn()+ttBtn('draftNew','新建草稿','','primary'))}
   ${bulk}
   ${listHtml}
   ${pkPager(TT,pg)}
   ${ttPmFoot('发布前按「名称 / 价格 / 库存 / 类目 / 物流模板 / 失败原因」预检（左侧「待办筛选」可一键筛出需补全的草稿），未通过不可发布；发布按店铺 × 商品拆条生成发布任务，可到「发布记录」查询结果或重新发布。')}
 </div>`
 return `<div class="ttPm ttCb">${title('采集箱','TikTok Shop 商品草稿池 · 按待办 / 类目补全信息后批量发布（按店铺 × 商品拆任务）',`${link('tiktok/商品管理/发布记录','发布记录 →','text ttOvLink')}${link('tiktok/商品管理/模板管理','模板管理 →','text ttOvLink')}`)}
  ${queueHtml}
  <div class="ttCbWrap">${rail}${main}</div>
 </div>`
}
// ============ 采集箱 · 商品发布表单（对齐 TikTok Shop 卖家中心「发布商品」分区：商品信息 → 模板带值 → 规格价格库存 → 物流履约） ============
const ttPmLogiOpts=(cur)=>'<option value="">不使用物流模板（走店铺默认）</option>'+ttTplAll().filter(t=>t.type==='物流'&&(t.status==='启用'||t.id===cur)).map(t=>`<option value="${esc(t.id)}"${t.id===cur?' selected':''}>${esc(t.name)}（${esc(t.id)}）</option>`).join('')
const ttPmSizeOpts=(cur)=>'<option value="">不引用尺码表</option>'+ttTplAll().filter(t=>t.type==='尺码表'&&(t.status==='启用'||t.id===cur)).map(t=>`<option value="${esc(t.id)}"${t.id===cur?' selected':''}>${esc(t.name)}（${esc(t.id)}）</option>`).join('')
const ttPmDraftFormBody=(isNew,dr)=>{
 const P=isNew?'ttD':'ttE'
 const tpls=isNew?ttTplAll().filter(t=>t.type==='商品'&&t.status==='启用'):[]
 const v=(k,dv)=>dr&&dr[k]!==undefined&&dr[k]!==null?dr[k]:dv
 const shopCtl=isNew?`<select id="ttDShop" onchange="ttPmDraftLive(1)">${ttScoped().map(x=>`<option value="${x.i}">${esc(x.name)}</option>`).join('')}</select>`:`<input id="ttEShop" type="hidden" value="${dr.shop}"><div class="ttPmRo">${ttShopCell(dr.shop)}</div>`
 return `<div class="ttFrm">
  ${ttPmSec('商品信息','按 TikTok Shop 商品发布字段填写，必填项缺一不可',`<div class="ttFormGrid">
    ${ttPmFld(P+'Name','商品名称',`<input id="${P}Name" maxlength="80" placeholder="品牌 + 商品名 + 规格，例如：便携榨汁杯 400ml 白色" value="${esc(v('name',''))}" oninput="ttPmDraftLive(${isNew?1:0})">`,'必填 · ≤ 80 字')}
    ${ttPmFld(P+'Shop','发布店铺',shopCtl,'店铺级发布')}
    ${ttPmFld(P+'Cat','商品类目',`<select id="${P}Cat" onchange="ttPmDraftLive(${isNew?1:0})"><option value="">请选择类目</option>${ttPmOpts(TT_CATS,v('cat',''))}</select>`,'必选')}
    ${ttPmFld(P+'Brand','品牌',`<select id="${P}Brand">${ttPmOpts(ttBrands,v('brand','无品牌'))}</select>`,'未登记品牌会被平台驳回')}
    ${ttPmFld(P+'Sell','商品卖点',`<input id="${P}Sell" maxlength="60" placeholder="一句话卖点，例如：充电 10 分钟可用 8 小时" value="${esc(v('sellPoint',''))}">`,'选填')}
    ${ttPmFld(P+'Desc','商品描述',`<textarea id="${P}Desc" rows="2" placeholder="材质、尺寸、使用场景等，买家详情页展示">${esc(v('desc',''))}</textarea>`,'选填')}
   </div>`)}
  ${isNew?ttPmSec('模板带值','可选：用商品模板带入默认类目 / 品牌 / 售价 / 库存 / 物流与尺码表',`<div class="ttFormGrid one">${ttPmFld('ttDTpl','商品模板',`<select id="ttDTpl" onchange="ttPmDraftTplFill()"><option value="">不使用模板，手动填写</option>${tpls.map(t=>`<option value="${esc(t.id)}">${esc(t.name)}（${esc(t.id)}）</option>`).join('')}</select>`,'只带入默认值，不直接创建商品')}</div>`):''}
  ${ttPmSec('销售规格 · 价格与库存','单规格商品：维护 1 个 SKU 的货号 / 售价 / 库存',`<div class="ttSkuWrap"><table class="ttSkuT"><thead><tr><th>规格</th><th style="width:158px">SKU 货号</th><th style="width:118px">售价 (USD)</th><th style="width:100px">库存</th><th style="width:96px">最低价参考</th></tr></thead><tbody><tr>
     <td><b>默认规格</b><small class="ttPmRoSm">单规格</small></td>
     <td><input id="${P}Sku" maxlength="32" placeholder="如 TTSKU-001" value="${esc(v('sku',''))}"></td>
     <td><input id="${P}Price" type="number" step="0.01" min="0" placeholder="29.9" value="${esc(v('price',''))}" oninput="ttPmDraftLive(${isNew?1:0})"></td>
     <td><input id="${P}Stock" type="number" step="1" min="0" placeholder="100" value="${esc(v('stock',''))}" oninput="ttPmDraftLive(${isNew?1:0})"></td>
     <td class="num" id="${P}Floor">—</td>
   </tr></tbody></table></div>`)}
  ${ttPmSec('物流与履约','发货后按物流模板计算运费与时效',`<div class="ttFormGrid">
    ${ttPmFld(P+'Logi','物流模板',`<select id="${P}Logi">${ttPmLogiOpts(v('logisticsId',''))}</select>`,'不选则用店铺默认物流')}
    ${ttPmFld(P+'Size','尺码表模板',`<select id="${P}Size">${ttPmSizeOpts(v('sizeId',''))}</select>`,'服装鞋靴建议引用')}
   </div>`)}
 </div>`
}
const ttPmDraftChk=(isNew)=>{
 const P=isNew?'ttD':'ttE'
 const g=id=>{const el=document.getElementById(id);return el?String(el.value||'').trim():''}
 const name=g(P+'Name'),priceRaw=g(P+'Price'),price=Number(priceRaw),stockRaw=g(P+'Stock'),cat=g(P+'Cat'),logi=g(P+'Logi'),sku=g(P+'Sku')
 const eN=!name?'请填写商品名称':'',eC=!cat?'请选择商品类目':'',eP=priceRaw===''||!(price>0)?'售价必须大于 0':(price>9999?'售价不能超过 9,999':''),eS=!(stockRaw!==''&&/^\d+$/.test(stockRaw))?'库存必须为非负整数':''
 ttPmErr(P+'Name',eN);ttPmErr(P+'Cat',eC);ttPmErr(P+'Price',eP);ttPmErr(P+'Stock',eS)
 const fl=document.getElementById(P+'Floor');if(fl)fl.textContent=price>0?ttMoney(Math.round(price*0.9*100)/100):'—'
 const ul=document.getElementById(isNew?'ttDNPre':'ttDEPre')
 if(ul)ul.innerHTML=ttPmChkHtml([[!!name,'商品名称',name||'未填写'],[!!cat,'商品类目',cat||'未选择'],[priceRaw!==''&&price>0&&price<=9999,'售价在 0 – 9,999 之间',price>0?ttMoney(price):'未填写'],[stockRaw!==''&&/^\d+$/.test(stockRaw),'库存为非负整数',stockRaw===''?'未填写':pkNum(stockRaw)+' 件']])+
  `<li class="${logi?'ok':'warn'}">${icon(logi?'CircleCheck':'TriangleAlert',13)}<span>物流模板<small>${logi?esc(ttTplName(logi)):'未选择，发布时走店铺默认物流'}</small></span></li>`+
  `<li class="ok">${icon('CircleCheck',13)}<span>SKU 货号<small>${esc(sku||'保存时自动生成')}</small></span></li>`
 const bad=!!(eN||eC||eP||eS)
 ;['ttDNGo','ttDNGoPub','ttEEGo','ttEEGoPub'].forEach(id=>{const b=document.getElementById(id);if(b)b.disabled=bad})
 return !bad
}
function ttPmDraftLive(isNew){if(!document.getElementById(isNew?'ttDName':'ttEName'))return false;return ttPmDraftChk(!!isNew)}
// 新建草稿：卖家中心「发布商品」式分区表单 + 左侧发布检查清单
function ttDraftNew(){
 if(!ttScoped().length)return notify('当前范围没有已授权店铺')
 const side=`<div class="ttChkBox"><h4>${icon('ListChecks',15)}发布检查清单<em>必填 4 项</em></h4><ul id="ttDNPre"></ul></div>`+
  ttPmSide('发布规则',`<p class="hintTxt">保存草稿后状态为「待发布」；点「保存并发布」会再弹一次发布确认。<br>发布按「店铺 × 商品」生成 1 条发布任务，处理中 / 待核实不会重复提交，可到「发布记录」查询结果。</p>`)
 modal('发布商品 · 新建草稿',ttPmDlg(side,ttPmDraftFormBody(true),ttPmCancel+`<button id="ttDNGo" data-act="pfDo" data-p="${TT}" data-k="draftNewDo">保存草稿</button><button class="primary" id="ttDNGoPub" data-act="pfDo" data-p="${TT}" data-k="draftNewDo" data-go="pub">保存并发布</button>`),true,'ttDlgBox ttWide')
 ttPmDraftLive(true)
}
function ttPmDraftTplFill(){
 const t=ttTplById(ttVal('ttDTpl'));if(!t)return ttPmDraftLive(true)
 const set=(id,v)=>{const el=document.getElementById(id);if(el&&v!==undefined&&v!==null&&v!=='')el.value=v}
 set('ttDCat',t.cat);set('ttDBrand',t.brand);set('ttDPrice',t.price);set('ttDStock',t.stock);set('ttDLogi',t.logisticsId);set('ttDSize',t.sizeId)
 ttPmDraftLive(true)
}
// 编辑草稿：同一套分区表单；失败原因置顶提示
function ttDraftEdit(d){
 const dr=ttFind(tiktokDb.drafts,d.key);if(!dr)return
 if(!ttIn(dr.shop))return notify('对象已不在授权范围')
 if(['发布中','已发布'].includes(dr.status))return notify('「'+dr.status+'」草稿不可编辑，请到发布记录查看结果')
 ttS().editKey=dr.id
 const notice=dr.failReason?`<div class="ttWarnBox">${icon('TriangleAlert',14)}<span>上次发布失败：<b>${esc(dr.failReason)}</b>。按原因修正后保存，状态会回到「待发布」，再到「发布记录」重新提交。</span></div>`:''
 const side=`<div class="ttChkBox"><h4>${icon('ListChecks',15)}发布检查清单<em>必填 4 项</em></h4><ul id="ttDEPre"></ul></div>`+
  ttPmSide('草稿信息',pkKv([['草稿 ID',esc(dr.id)],['状态',pkBadge(dr.status)],['来源',esc(dr.source||'公共采集')],['模板',esc(dr.templateId||'—')],['更新时间',esc(dr.updatedAt)]]))
 modal('编辑商品 · '+esc(dr.id),ttPmDlg(side,notice+ttPmDraftFormBody(false,dr),ttPmCancel+`<button id="ttEEGo" data-act="pfDo" data-p="${TT}" data-k="draftEditDo">保存草稿</button><button class="primary" id="ttEEGoPub" data-act="pfDo" data-p="${TT}" data-k="draftEditDo" data-go="pub">保存并发布</button>`),true,'ttDlgBox ttWide')
 ttPmDraftLive(false)
}
function ttPmDraftNewLive(){return ttPmDraftLive(true)}
function ttPmDraftEditLive(){return ttPmDraftLive(false)}
// ============ 在线商品 ============
function ttOnlineProducts(sc){
 const s=ttS(),db=tiktokDb,all=ttInScopeList(db.products)
 const sub=['商品资料','价格','库存'].includes(s.sub)?s.sub:'商品资料'
 const st=['在售','审核中','下架'].includes(s.f.st)?s.f.st:''
 const curShop=ttPmShopCur(),curCat=TT_CATS.includes(s.f.cat)?s.f.cat:''
 let list=all.filter(x=>!st||x.status===st)
 if(curShop)list=list.filter(x=>x.shop===+curShop)
 if(curCat)list=list.filter(x=>x.cat===curCat)
 const q=(s.q||'').trim().toLowerCase()
 if(q)list=list.filter(p=>(p.name+p.sku+p.cat+(p.brand||'')).toLowerCase().includes(q))
 const stats=ttProdStats(sc,'近30天'),pg=pkPaged(TT,list),pick=(s.pick||[]).filter(id=>all.some(p=>p.id===id))
 const low=all.filter(p=>p.status!=='下架'&&p.stock<20),oos=all.filter(p=>p.status!=='下架'&&p.stock<=0)
 const gmv30=pkSum(all,p=>(stats[p.id]||{}).gmv||0)
 // 顶部一条指标带（点击状态即筛选，替代 4 张大卡）
 const onCnt=all.filter(p=>p.status==='在售').length,rvCnt=all.filter(p=>p.status==='审核中').length,offCnt=all.filter(p=>p.status==='下架').length
 const statStrip=`<div class="ttOlStat">
  ${[['在售',onCnt,`商品总数 ${all.length} · 下架 ${offCnt}`,'PackageCheck','#fe2c55',true],
     ['审核中',rvCnt,'审核通过前不可上架','ShieldCheck','#0e9fb3',true],
     ['库存预警',low.length,`缺货 ${oos.length} · 偏低 ${low.length-oos.length}（<20）`,'TriangleAlert','#e59400',false],
     ['近 30 天成交',ttMoney(gmv30),`店均 ${ttMoney(all.length?gmv30/all.length:0)} · 同源`,'TrendingUp','#7a5af8',false]].map(([l,v,subTxt,ico,color,clickable])=>{
   const inner=`<span class="ttOlIco">${icon(ico,15)}</span><span class="tx"><b>${v}</b><small>${esc(l)} · ${esc(subTxt)}</small></span>`
   return clickable?`<button class="ttOlSt${st===l?' on':''}" style="--c:${color}" data-act="pfFilter" data-p="${TT}" data-f="st" data-k="${esc(l)}">${inner}</button>`:`<div class="ttOlSt" style="--c:${color}">${inner}</div>`
  }).join('')}
 </div>`
 // 右侧经营洞察栏：类目成交 TOP5 / 店铺成交分布 / 库存健康分布
 const catGmv=ttPmDim(ttPmAgg(all,p=>p.cat,p=>(stats[p.id]||{}).gmv||0,5),'#fe2c55',v=>ttMoney(v))
 const shopRows=ttScoped().map(sh=>{const ps=all.filter(p=>p.shop===sh.i);return {label:sh.short,val:pkSum(ps,p=>(stats[p.id]||{}).gmv||0)}})
 const shopMax=Math.max(1,...shopRows.map(r=>r.val))
 const shopAgg=shopRows.sort((a,b)=>b.val-a.val).slice(0,4).map(r=>({label:r.label,val:r.val,max:shopMax,color:'#0e9fb3',text:ttMoney(r.val)}))
 const active=all.filter(p=>p.status!=='下架')
 const hOk=active.filter(p=>ttPmDiag(p)==='正常').length,hLow=active.filter(p=>ttPmDiag(p)==='偏低').length,hOos=active.filter(p=>ttPmDiag(p)==='缺货').length
 const hMax=Math.max(1,active.length)
 const healthAgg=[['正常（≥ 20 件）',hOk,'#16896b'],['偏低（1–19 件）',hLow,'#e59400'],['缺货（0 件）',hOos,'#c2372b']].map(([label,val,c])=>({label,val,max:hMax,color:c,text:val+' 个'}))
 const aside=`<aside class="ttOlAside">
  ${ttPmDims([['类目成交 TOP5','近 30 天',catGmv],['店铺成交分布','按店铺',shopAgg],['库存健康分布','在架 '+active.length+' 个',healthAgg]])}
  <p class="ttOlNote">口径：近 30 天成交与「经营概览 · 商品分析」同源（ttProdStats）；可售天数 = 库存 ÷（近 30 天销量 ÷ 30）；最低价 = 成本 ÷ (1 − 10%)；改价 / 改库存为店铺级操作。</p>
 </aside>`
 const head=title('在线商品','TikTok Shop 店铺商品 · 左侧按资料 / 价格 / 库存三视图管理，右侧看类目、店铺与库存结构')+
  statStrip+
  ttSubs([['商品资料',`商品资料 <em class="ttCnt">${all.length}</em>`],['价格',`价格 <em class="ttCnt">${all.length}</em>`],['库存',`库存 <em class="ttCnt">${all.length}</em>`]],sub)+
  ttTools(pkChips(TT,'st',[['','全部'],['在售','在售'],['审核中','审核中'],['下架','下架']],st)+ttPmShopSel()+
   pkSel(TT,'cat',[['','全部类目'],...TT_CATS.map(c=>[c,c])],curCat)+pkSearch(TT,'搜索商品 / SKU / 品牌')+ttPmClearBtn())
 const bulk=pick.length?ttPmBulkBar(pick.length,ttBtn('prodBulkPrice','批量改价',undefined,'lnk')+ttBtn('prodBulkStock','批量调库存')+ttBtn('prodBulkOn','批量上架')+ttBtn('prodBulkOff','批量下架')):''
 const pickAll=`<input type="checkbox" data-pfpickall="${TT}" ${pg.rows.length&&pg.rows.every(p=>pick.includes(p.id))?'checked':''} aria-label="全选当前页">`
 let tbl,cls
 if(sub==='价格'){
  cls='ttPmPrice'
  const rows=pg.rows.map(p=>{const gp=p.price-(p.cost||0),gm=p.price?gp/p.price:0
   return [pkPick(TT,p.id),ttPmProd(p,p.sku),ttShopCell(p.shop),ttPmR(`<b>${ttMoney(p.price)}</b><small class="pkSub">最低 ${ttMoney(ttPmFloor(p))}</small>`),ttPmR(ttMoney(p.cost||0)),ttPmR(`<b style="color:${gp<0?'#c2372b':'#17864a'}">${ttMoney(gp)}</b>`),ttPmR(ttPct1(gm)),pkBadge(p.status),ttActCol(ttBtn('prodPrice','改价',p.id),ttDetailBtn('prod',p.id,'详情'))]
  })
  tbl=pkTable([pickAll,'商品','店铺','售价','成本','单件毛利','毛利率','状态','操作'],rows,'该筛选下暂无商品')
 }else if(sub==='库存'){
  cls='ttPmStock'
  const rows=pg.rows.map(p=>{const qty=(stats[p.id]||{}).qty||0,cover=ttPmCover(p,qty),diag=ttPmDiag(p)
   return [pkPick(TT,p.id),ttPmProd(p,`${p.cat} · ${p.brand||'无品牌'}`),ttShopCell(p.shop),esc(p.sku),ttPmR(`<b style="color:${p.stock<20?'#c2372b':'inherit'}">${pkNum(p.stock)}</b>`),ttPmR(pkNum(qty)),ttPmR(cover===null?'—':cover+' 天'),pkTag(diag,diag==='正常'?'ok':diag==='缺货'?'bad':'warn'),ttActCol(ttBtn('prodStock','改库存',p.id),ttDetailBtn('prod',p.id,'详情'))]
  })
  tbl=pkTable([pickAll,'商品','店铺','SKU','可售库存','近 30 天销量','可售天数','诊断','操作'],rows,'该筛选下暂无商品')
 }else{
  cls='ttPmOnline'
  const rows=pg.rows.map(p=>{const m=stats[p.id]||{qty:0,gmv:0,orders:0},gp=p.price-(p.cost||0)
   return [pkPick(TT,p.id),ttPmProd(p,`${p.sku} · ${p.cat} · ${p.brand||'无品牌'}`),ttShopCell(p.shop),ttPmR(`<b>${ttMoney(p.price)}</b><small class="pkSub">毛利率 ${ttPct1(p.price?gp/p.price:0)}</small>`),ttPmR(`<b style="color:${p.stock<20?'#c2372b':'inherit'}">${pkNum(p.stock)}</b><small class="pkSub">${ttPmDiag(p)}</small>`),ttPmR(`<b>${ttMoney(m.gmv)}</b><small class="pkSub">${pkNum(m.qty)} 件 · ${pkNum(m.orders)} 单</small>`),pkBadge(p.status),ttActCol(ttDetailBtn('prod',p.id,'详情'),ttBtn('prodPrice','改价',p.id),p.status==='在售'?ttBtn('prodOff','下架',p.id):p.status==='下架'?ttBtn('prodOn','上架',p.id):'')]
  })
  tbl=pkTable([pickAll,'商品','店铺','售价','库存','近 30 天成交','状态','操作'],rows,'该筛选下暂无商品')
 }
 return `<div class="ttPm ttOl">${head}<div class="ttOlWrap"><div class="ttOlMain">${bulk}<div class="ttPmTbl ${cls}"><div class="ttOlTbl">${pkCard('',tbl+pkPager(TT,pg))}</div></div></div>${aside}</div></div>`
}
// 改价（卖家中心「编辑价格与库存」式：SKU 表逐行维护 新售价，实时校验最低价与毛利）
function ttProdPrice(d){
 const p=ttFind(tiktokDb.products,d.key);if(!p)return;if(!ttIn(p.shop))return notify('对象已不在授权范围')
 const floor=ttPmFloor(p),gp=p.price-(p.cost||0)
 ttS().editKey=p.id
 const side=ttPmSide('商品信息',`<div class="ttPmProd">${ttPmThumb(p)}<div class="ttPmProdTx"><b>${esc(p.name)}</b><small>${esc(p.sku)} · ${ttShop(p.shop).short}</small></div></div>`+pkKv([['当前售价',ttMoney(p.price)],['成本',ttMoney(p.cost||0)],['最低价',`<b>${ttMoney(floor)}</b>`],['当前毛利',`${ttMoney(gp)}（${ttPct1(p.price?gp/p.price:0)}）`]]))+
  ttPmSide('改价规则',`<p class="hintTxt">店铺级改价，保存后立即回写在线商品。<br>新售价须在 <b>0 – 9,999</b> 之间，且不得低于最低价（成本 ÷ (1 − 10%)），否则会击穿毛利红线。</p>`)
 const main=ttPmSec('SKU 价格','只改售价，不影响库存',`<table class="ttSkuT"><thead><tr><th>规格 / SKU</th><th class="num">成本</th><th class="num">最低价</th><th class="num">当前售价</th><th style="width:136px">新售价 (USD)</th></tr></thead><tbody><tr>
   <td><b>默认规格</b><small class="ttPmRoSm">${esc(p.sku)}</small></td><td class="num">${ttMoney(p.cost||0)}</td><td class="num">${ttMoney(floor)}</td><td class="num">${ttMoney(p.price)}</td>
   <td><input id="ttPPrice" type="number" step="0.01" min="0" value="${esc(p.price)}" oninput="ttPmPriceLive()"></td>
  </tr></tbody></table><div class="ttPv" id="ttPPricePv" style="margin-top:10px"></div>`)
 modal('编辑价格 · '+esc(p.name),ttPmDlg(side,main,ttPmCancel+`<button class="primary" id="ttPPGo" data-act="pfDo" data-p="${TT}" data-k="prodPriceDo">保存改价</button>`),true,'ttDlgBox')
 ttPmPriceLive()
}
function ttPmPriceLive(){
 const el=document.getElementById('ttPPrice');if(!el)return false
 const p=ttFind(tiktokDb.products,ttS().editKey);if(!p)return false
 const raw=String(el.value||'').trim(),v=Number(raw),floor=ttPmFloor(p)
 let msg=''
 if(raw===''||!Number.isFinite(v)||!(v>0))msg='售价必须大于 0'
 else if(v>9999)msg='售价不能超过 9,999'
 else if(v<floor)msg='不得低于最低价 '+ttMoney(floor)+'（成本 ÷ (1 − 10%)）'
 ttPmErr('ttPPrice',msg)
 const pv=document.getElementById('ttPPricePv')
 if(pv){
  if(!msg){
   const gp=v-(p.cost||0),rate=v?gp/v:0,diff=v-p.price,pct=p.price?diff/p.price:0
   pv.innerHTML=`<b>改价预览</b><span>${ttMoney(p.price)} → <b>${ttMoney(v)}</b>（${diff>=0?'+':'−'}${ttMoney(Math.abs(diff))} · ${diff>=0?'+':'−'}${Math.abs(pct*100).toFixed(1)}%）</span><span>新单件毛利 <b>${ttMoney(gp)}</b> · 毛利率 <b>${ttPct1(rate)}</b> · 最低价 ${ttMoney(floor)}</span>`
  }else pv.innerHTML=`<b>改价预览</b><span class="bad">${esc(msg)}</span>`
 }
 const b=document.getElementById('ttPPGo');if(b)b.disabled=!!msg
 return !msg
}
function ttProdPriceDo(){
 const p=ttFind(tiktokDb.products,ttS().editKey);if(!p)return;if(!ttIn(p.shop))return notify('对象已不在授权范围')
 if(!ttPmPriceLive())return notify('请先修正新售价：售价为空、超过 9,999 或低于最低价')
 const v=ttNum('ttPPrice');p.price=Math.round(v*100)/100;p.updatedAt=pkDay(0);ttSave();dialog.close();notify('已改价：'+p.name+' → '+ttMoney(p.price));render()
}
// 批量改价（卖家后台「批量调价」：调整方式 + 表格预览 旧价 → 新价 / 调幅 / 毛利 / 结果）
function ttPmBulkPriceRows(){
 const s=ttS(),way=ttVal('ttBPWay')||'pct',raw=ttVal('ttBPVal'),val=ttNum('ttBPVal')
 return (s.pick||[]).map(id=>ttFind(tiktokDb.products,id)).filter(p=>p&&ttIn(p.shop)).map(p=>{
  const floor=ttPmFloor(p),next=Math.round((way==='set'?val:p.price*(1+val/100))*100)/100
  let why=''
  if(raw===''||!Number.isFinite(val))why='调整值无效'
  else if(way==='pct'&&val===0)why='百分比不能为 0'
  else if(way==='set'&&!(val>0))why='统一售价必须大于 0'
  else if(!(next>0))why='调整后售价 ≤ 0'
  else if(next>9999)why='超过 9,999'
  else if(next<floor)why='低于最低价 '+ttMoney(floor)
  return {p,next:Number.isFinite(next)?next:NaN,why,floor}
 })
}
function ttProdBulkPrice(){
 const s=ttS(),rows=(s.pick||[]).map(id=>ttFind(tiktokDb.products,id)).filter(p=>p&&ttIn(p.shop))
 if(!rows.length)return notify('请先勾选商品')
 const side=ttPmSide('已选',`<ul class="ttChk">${rows.slice(0,6).map(p=>`<li class="ok">${icon('CircleCheck',13)}<span>${esc(p.name)}<small>${ttShop(p.shop).short} · ${ttMoney(p.price)} · 最低 ${ttMoney(ttPmFloor(p))}</small></span></li>`).join('')}${rows.length>6?`<li><span class="muted">…等 ${rows.length} 个</span></li>`:''}</ul>`)+
  ttPmSide('调价规则',`<p class="hintTxt">按百分比：正数涨价、负数降价（如 -5 表示降价 5%）；统一设为：全部改为同一售价。<br>新价在 0 – 9,999 且不低于最低价才有资格提交，其余在预览表最后一列标红跳过。</p>`)
 const main=ttPmSec('批量调价','先设规则，再核对预览表',`<div class="ttFormGrid">
  ${ttPmFld('ttBPWay','调整方式',`<select id="ttBPWay" onchange="ttPmBulkPriceLive()"><option value="pct">按百分比调整</option><option value="set">统一设为</option></select>`)}
  ${ttPmFld('ttBPVal','调整值',`<input id="ttBPVal" type="number" step="0.01" placeholder="例如：-5 或 29.9" oninput="ttPmBulkPriceLive()">`,'百分比或统一售价')}
 </div><div class="ttPv" id="ttBPPv" style="margin:4px 0 8px"></div><div class="ttPvScroll" id="ttBPTable"></div>`)
 modal('批量改价 · '+rows.length+' 个商品',ttPmDlg(side,main,ttPmCancel+`<button class="primary" id="ttBPGo" data-act="pfDo" data-p="${TT}" data-k="prodBulkPriceDo">确认调整</button>`),true,'ttDlgBox')
 ttPmBulkPriceLive()
}
function ttPmBulkPriceLive(){
 const pv=document.getElementById('ttBPPv');if(!pv)return false
 const rows=ttPmBulkPriceRows(),ok=rows.filter(r=>!r.why),skip=rows.filter(r=>r.why)
 const way=ttVal('ttBPWay')||'pct',raw=ttVal('ttBPVal'),val=ttNum('ttBPVal')
 let valErr=''
 if(raw===''||!Number.isFinite(val))valErr='请输入有效的调整值'
 else if(way==='pct'&&val===0)valErr='百分比不能为 0'
 else if(way==='set'&&!(val>0))valErr='统一售价必须大于 0'
 ttPmErr('ttBPVal',valErr)
 pv.innerHTML=`<b>调整预览</b><span>可提交 <b style="color:#17864a">${ok.length}</b> 个${skip.length?` · 将跳过 <b style="color:#c2372b">${skip.length}</b> 个`:''}${valErr?'':'（'+(way==='pct'?'按百分比调整':'统一设为 '+ttMoney(val))+'）'}</span>`
 const tb=document.getElementById('ttBPTable')
 if(tb)tb.innerHTML=`<table class="ttSkuT"><thead><tr><th>商品 / SKU</th><th class="num">当前价</th><th class="num">新价</th><th class="num">调幅</th><th class="num">新毛利率</th><th>结果</th></tr></thead><tbody>${rows.map(r=>{
  const diff=r.next-r.p.price,pct=r.p.price?diff/r.p.price:0,gp=r.next-(r.p.cost||0),rate=r.next&&Number.isFinite(r.next)?gp/r.next:0
  return `<tr><td><b title="${esc(r.p.name)}">${esc(r.p.name)}</b><small class="ttPmRoSm">${esc(r.p.sku)}</small></td><td class="num">${ttMoney(r.p.price)}</td><td class="num">${Number.isFinite(r.next)?ttMoney(r.next):'—'}</td><td class="num">${r.why||!Number.isFinite(r.next)?'—':`${diff>=0?'+':'−'}${Math.abs(pct*100).toFixed(1)}%`}</td><td class="num">${r.why?'—':ttPct1(rate)}</td><td>${r.why?`<span style="color:#c2372b">${esc(r.why)}</span>`:`<span style="color:#17864a">${icon('CircleCheck',12)} 可提交</span>`}</td></tr>`
 }).join('')}</tbody></table>`
 const b=document.getElementById('ttBPGo');if(b)b.disabled=!!(valErr||!ok.length)
 return !valErr&&ok.length>0
}
function ttProdBulkPriceDo(){
 if(!ttPmBulkPriceLive())return notify('请先修正调整值或确认有可调整的商品')
 const rows=ttPmBulkPriceRows(),ok=rows.filter(r=>!r.why)
 ok.forEach(r=>{r.p.price=r.next;r.p.updatedAt=pkDay(0)})
 ttS().pick=[];ttSave();dialog.close();notify('批量改价完成：成功 '+ok.length+' 个'+(rows.length-ok.length?'，跳过 '+(rows.length-ok.length)+' 个':''));render()
}
// 改库存（卖家中心「库存」编辑：SKU 表看 当前库存 / 近 30 天销量 / 可售天数，再填新库存）
function ttProdStock(d){
 const p=ttFind(tiktokDb.products,d.key);if(!p)return;if(!ttIn(p.shop))return notify('对象已不在授权范围')
 ttS().editKey=p.id
 const sc=ttScope(),m=ttProdStats(sc,'近30天')[p.id]||{qty:0},cover=ttPmCover(p,m.qty||0)
 const days=m.qty>0?(p.stock/(m.qty/30)):null
 const side=ttPmSide('商品信息',`<div class="ttPmProd">${ttPmThumb(p)}<div class="ttPmProdTx"><b>${esc(p.name)}</b><small>${esc(p.sku)} · ${ttShop(p.shop).short}</small></div></div>`+pkKv([['可售库存',`<b style="color:${p.stock<20?'#c2372b':'inherit'}">${pkNum(p.stock)}</b> 件`],['库存诊断',pkTag(ttPmDiag(p),ttPmDiag(p)==='正常'?'ok':ttPmDiag(p)==='缺货'?'bad':'warn')],['近 30 天销量',pkNum(m.qty)+' 件'],['日均销量',(m.qty/30).toFixed(1)+' 件/天'],['可售天数',cover===null?'销量为 0，无法估算':days.toFixed(0)+' 天']]))+
  ttPmSide('补货规则',`<p class="hintTxt">库存为非负整数，保存后立即回写在线商品；低于 20 件记为「偏低」，0 件记为「缺货」。<br>建议按「日均销量 × 备货周期（建议 14 天） − 当前库存」补货。</p>`)
 const suggest=Math.max(0,Math.ceil(m.qty/30*14)-p.stock)
 const main=ttPmSec('SKU 库存','只改库存，不影响售价',`<table class="ttSkuT"><thead><tr><th>规格 / SKU</th><th class="num">当前库存</th><th class="num">近 30 天销量</th><th class="num">可售天数</th><th class="num">建议补货</th><th style="width:126px">新库存（件）</th></tr></thead><tbody><tr>
   <td><b>默认规格</b><small class="ttPmRoSm">${esc(p.sku)}</small></td><td class="num">${pkNum(p.stock)}</td><td class="num">${pkNum(m.qty)}</td><td class="num">${days===null?'—':days.toFixed(0)+' 天'}</td><td class="num">${suggest>0?'+'+pkNum(suggest):'充足'}</td>
   <td><input id="ttPStock" type="number" step="1" min="0" value="${esc(p.stock)}" oninput="ttPmStockLive()"></td>
  </tr></tbody></table><div class="ttPv" id="ttPStockPv" style="margin-top:10px"></div>`)
 modal('编辑库存 · '+esc(p.name),ttPmDlg(side,main,ttPmCancel+`<button class="primary" id="ttPSGo" data-act="pfDo" data-p="${TT}" data-k="prodStockDo">保存库存</button>`),true,'ttDlgBox')
 ttPmStockLive()
}
function ttPmStockLive(){
 const el=document.getElementById('ttPStock');if(!el)return false
 const p=ttFind(tiktokDb.products,ttS().editKey);if(!p)return false
 const raw=String(el.value||'').trim(),v=Number(raw)
 let msg=''
 if(!/^\d+$/.test(raw)||!Number.isSafeInteger(v))msg='库存必须为非负整数'
 ttPmErr('ttPStock',msg)
 const pv=document.getElementById('ttPStockPv')
 if(pv){
  if(!msg){const oldD=ttPmDiag(p),newD=v<=0?'缺货':v<20?'偏低':'正常';pv.innerHTML=`<b>库存预览</b><span>${pkNum(p.stock)} → <b>${pkNum(v)}</b>（${v-p.stock>=0?'+':'−'}${pkNum(Math.abs(v-p.stock))} 件）</span><span>库存诊断：${esc(oldD)} → <b>${esc(newD)}</b>${newD==='正常'?'':'（低于 20 件预警线）'}</span>`}
  else pv.innerHTML=`<b>库存预览</b><span class="bad">${esc(msg)}</span>`
 }
 const b=document.getElementById('ttPSGo');if(b)b.disabled=!!msg
 return !msg
}
function ttProdStockDo(){
 const p=ttFind(tiktokDb.products,ttS().editKey);if(!p)return;if(!ttIn(p.shop))return notify('对象已不在授权范围')
 if(!ttPmStockLive())return notify('库存必须为非负整数')
 const v=Number(ttVal('ttPStock'));p.stock=v;p.updatedAt=pkDay(0);ttSave();dialog.close();notify('已更新库存：'+p.name+' → '+v);render()
}
// 批量调库存（统一设为 / 增减量 + 表格预览：当前 → 调整后 / 诊断 / 结果）
function ttPmBulkStockRows(){
 const s=ttS(),way=ttVal('ttBSWay')||'set',raw=ttVal('ttBSVal'),v=Number(raw),okInt=/^-?\d+$/.test(raw)
 return (s.pick||[]).map(id=>ttFind(tiktokDb.products,id)).filter(p=>p&&ttIn(p.shop)).map(p=>{
  const bad=!okInt||!Number.isSafeInteger(v)
  const rawNext=way==='set'?v:p.stock+v
  const next=bad?NaN:Math.max(0,rawNext)
  return {p,next,clamped:!bad&&rawNext<0,why:bad?'请输入有效整数':''}
 })
}
function ttProdBulkStock(){
 const s=ttS(),rows=(s.pick||[]).map(id=>ttFind(tiktokDb.products,id)).filter(p=>p&&ttIn(p.shop))
 if(!rows.length)return notify('请先勾选商品')
 const side=ttPmSide('已选',`<ul class="ttChk">${rows.slice(0,6).map(p=>`<li class="ok">${icon('CircleCheck',13)}<span>${esc(p.name)}<small>${ttShop(p.shop).short} · 当前 ${pkNum(p.stock)} 件</small></span></li>`).join('')}${rows.length>6?`<li><span class="muted">…等 ${rows.length} 个</span></li>`:''}</ul>`)+
  ttPmSide('调整规则',`<p class="hintTxt">统一设为：全部改为同一库存；按增量增减：正数补货、负数扣减，结果小于 0 时按 0 处理并在预览表标黄。<br>调整后逐行给出库存诊断（正常 / 偏低 / 缺货）。</p>`)
 const main=ttPmSec('批量调库存','先设规则，再核对预览表',`<div class="ttFormGrid">
  ${ttPmFld('ttBSWay','调整方式',`<select id="ttBSWay" onchange="ttPmBulkStockLive()"><option value="set">统一设为</option><option value="add">按增量增减</option></select>`)}
  ${ttPmFld('ttBSVal','数值',`<input id="ttBSVal" type="number" step="1" placeholder="例如：100 或 -10" oninput="ttPmBulkStockLive()">`,'整数')}
 </div><div class="ttPv" id="ttBSPv" style="margin:4px 0 8px"></div><div class="ttPvScroll" id="ttBSTable"></div>`)
 modal('批量调库存 · '+rows.length+' 个商品',ttPmDlg(side,main,ttPmCancel+`<button class="primary" id="ttBSGo" data-act="pfDo" data-p="${TT}" data-k="prodBulkStockDo">确认调整</button>`),true,'ttDlgBox')
 ttPmBulkStockLive()
}
function ttPmBulkStockLive(){
 const pv=document.getElementById('ttBSPv');if(!pv)return false
 const rows=ttPmBulkStockRows(),raw=ttVal('ttBSVal'),okInt=/^-?\d+$/.test(raw)
 const valErr=raw===''?'请输入调整值':(!okInt?'请输入整数（如 100 或 -10）':'')
 ttPmErr('ttBSVal',valErr)
 const oldSum=pkSum(rows,r=>r.p.stock),newSum=valErr?oldSum:pkSum(rows,r=>r.next||0),clamp=rows.filter(r=>r.clamped).length
 pv.innerHTML=`<b>调整预览</b><span>合计库存 ${pkNum(oldSum)} → <b>${pkNum(newSum)}</b>（${newSum-oldSum>=0?'+':'−'}${pkNum(Math.abs(newSum-oldSum))} 件）${clamp?` · ${clamp} 个商品扣减后小于 0 按 0 处理`:''}</span>`
 const tb=document.getElementById('ttBSTable')
 if(tb)tb.innerHTML=valErr?'':`<table class="ttSkuT"><thead><tr><th>商品 / SKU</th><th class="num">当前库存</th><th class="num">调整后</th><th>诊断</th></tr></thead><tbody>${rows.map(r=>{
  const d=r.next<=0?'缺货':r.next<20?'偏低':'正常'
  return `<tr><td><b title="${esc(r.p.name)}">${esc(r.p.name)}</b><small class="ttPmRoSm">${esc(r.p.sku)}</small></td><td class="num">${pkNum(r.p.stock)}</td><td class="num"><b style="color:${r.next<20?'#c2372b':'inherit'}">${pkNum(r.next)}</b>${r.clamped?'<small style="color:#c27a00"> 已按 0 处理</small>':''}</td><td>${pkTag(d,d==='正常'?'ok':d==='缺货'?'bad':'warn')}</td></tr>`
 }).join('')}</tbody></table>`
 const b=document.getElementById('ttBSGo');if(b)b.disabled=!!valErr
 return !valErr
}
function ttProdBulkStockDo(){
 if(!ttPmBulkStockLive())return notify('请输入有效的整数')
 const rows=ttPmBulkStockRows()
 rows.forEach(r=>{r.p.stock=r.next;r.p.updatedAt=pkDay(0)})
 ttS().pick=[];ttSave();dialog.close();notify('批量调库存完成：'+rows.length+' 个商品');render()
}
// ============ 发布记录（商品 / 内容共用，按 kind 过滤） ============
function ttReleaseLog(sc,kind){
 const s=ttS(),db=tiktokDb
 const all=ttInScopeList(db.tasks).filter(t=>(t.kind||'商品')===kind),st=['处理中','成功','失败','待核实'].includes(s.tab)?s.tab:''
 let list=all.filter(t=>!st||t.status===st)
 const curShop=ttPmShopCur()
 if(curShop)list=list.filter(t=>t.shop===+curShop)
 const q=(s.q||'').trim().toLowerCase()
 if(q)list=list.filter(t=>(t.id+t.name+(t.draftId||'')+(t.videoId||'')+(t.submittedBy||'')+(t.errorCode||'')).toLowerCase().includes(q))
 const pg=pkPaged(TT,list)
 if(kind==='内容'){
  return title('内容发布记录','按任务核实发布回执 · 点击状态查看对应任务')+
   ttTaskQueue(all,st)+
   ttCountTabs(all,['','处理中','成功','失败','待核实'].map(k=>[k,k||'全部']),st)+ttContentSearch('搜索任务 / 视频 / 提交人 / 错误码')+
   ttContentTable(['视频 / 任务 ID','店铺','状态','提交人 / 日期','处理建议','操作'],pg.rows.map(t=>[
    `<b class="ttClip" title="${esc(t.name)}">${esc(t.name)}</b><small class="pkSub">${esc(t.id)}</small>`,ttShopCell(t.shop),pkBadge(t.status),esc(t.submittedBy)+' · '+esc(t.submittedAt),
    t.status==='失败'?'替换修订版素材':t.status==='成功'?'已同步视频':t.status==='待核实'?'检查回执，勿重复提交':'等待发布结果',
    ttActCol(ttDetailBtn('task',t.id),t.status==='失败'?ttBtn('taskRetry','修订重发',t.id):t.status==='成功'?'':ttBtn('taskQuery','查询结果',t.id))
   ]),pg,'暂无匹配的内容任务')
 }
 const n=k=>all.filter(t=>t.status===k).length
 const okN=n('成功'),rate=all.length?okN/all.length:0
 const pick=(s.pick||[]).filter(id=>all.some(t=>t.id===id))
 // ① 状态分布条：宽度 = 各状态占比，点击即按状态筛选（替代 4 张 KPI 卡 + 页签）
 const segDefs=[['成功',okN,'#17864a','CircleCheck'],['失败',n('失败'),'#c2372b','TriangleAlert'],['待核实',n('待核实'),'#e59400','Search'],['处理中',n('处理中'),'#4d6bfe','Clock']]
 const segBar=`<div class="ttRlSeg">${segDefs.map(([k,c,color])=>`<button class="${st&&st!==k?'off':''}${st===k?' on':''}" style="--c:${color};flex:${Math.max(1,c)} 1 0" data-act="pfTab" data-p="${TT}" data-k="${esc(st===k?'':k)}" title="${esc(k+' '+c+' 条 · 点击筛选')}">${esc(k)} <span>${c}</span></button>`).join('')}</div>`
 // ② 失败原因筛选（点击按原因收窄；再次点击取消）
 const whyKey=t=>(t.failReason||t.errorCode||'未返回原因').split(/[，,（(]/)[0]
 const whyMap=new Map();all.filter(t=>t.status==='失败').forEach(t=>{const k=whyKey(t);whyMap.set(k,(whyMap.get(k)||0)+1)})
 const whyList=[...whyMap.entries()].sort((x,y)=>y[1]-x[1]).slice(0,4)
 const curWhy=whyList.some(w=>w[0]===s.f.why)?s.f.why:''
 const whyHtml=whyList.length?`<div class="ttRlReason">${icon('TriangleAlert',14)}<span>失败原因：</span>${whyList.map(([k,c])=>`<button class="${curWhy===k?'active':''}" data-act="pfFilter" data-p="${TT}" data-f="why" data-k="${esc(k)}">${esc(k)} × ${c}</button>`).join('')}</div>`:''
 // ③ 列表：按提交日期分组的时间线
 if(curWhy)list=list.filter(t=>t.status==='失败'&&whyKey(t)===curWhy)
 list=list.slice().sort((x,y)=>String(y.submittedAt||'').localeCompare(String(x.submittedAt||'')))
 const pg2=pkPaged(TT,list)
 const bulk=pick.length?ttPmBulkBar(pick.length,ttBtn('taskBulkQuery','批量查询结果',undefined,'lnk')+ttBtn('taskBulkRetry','批量重新发布')):''
 const NODE={成功:['CircleCheck','#17864a'],失败:['TriangleAlert','#c2372b'],待核实:['Search','#e59400'],处理中:['Clock','#4d6bfe']}
 let curDay='',dayHtml=''
 pg2.rows.forEach(t=>{
  const day=t.submittedAt||'—'
  if(day!==curDay){
   const cnt=list.filter(x=>(x.submittedAt||'—')===day).length
   curDay=day
   dayHtml+=`<div class="ttRlDayH">${icon('CalendarDays',13)}<span>${esc(day)}</span><small>${cnt} 条</small></div>`
  }
  const nd=NODE[t.status]||['Clock','#8a90a6']
  let meta,act
  if(t.status==='失败'){meta=`<div class="ttRlMeta"><span class="bad">${icon('TriangleAlert',13)}<span>${esc(t.failReason||'平台未返回具体原因')}</span></span>${t.errorCode?`<span class="code">错误码 ${esc(t.errorCode)} · 修正草稿后可重新提交</span>`:`<span class="code">修正草稿后可重新提交</span>`}</div>`;act=ttBtn('taskRetry','修正并重发',t.id,'lnk')}
  else if(t.status==='待核实'){meta=`<div class="ttRlMeta"><span>结果未知：平台回执超时，未确认是否受理</span><span class="code">只能重新查询结果，不要重复提交</span></div>`;act=ttBtn('taskQuery','查询结果',t.id,'lnk')}
  else if(t.status==='处理中'){meta=`<div class="ttRlMeta"><span>已提交，等待平台返回回执</span><span class="code">可重新查询结果</span></div>`;act=ttBtn('taskQuery','查询结果',t.id)}
  else {meta=`<div class="ttRlMeta"><span>已发布成功，已回写店铺商品</span></div>`;act=''}
  const sub=t.draftId?'草稿 '+t.draftId:''
  dayHtml+=`<div class="ttRlItem">
    ${pkPick(TT,t.id)}
    <span class="ttRlNode" style="--c:${nd[1]}">${icon(nd[0],15)}</span>
    <div class="ttRlObj"><b title="${esc(t.name)}">${esc(t.name)}</b><small>${esc(t.id)}${sub?' · '+esc(sub):''} · ${ttShop(t.shop).short}</small></div>
    ${meta}
    <div class="ttRlFacts" style="flex-direction:column;align-items:flex-end;gap:4px"><span>${pkBadge(t.status)}</span><span>${esc(t.submittedBy||'—')} · ${esc(t.submittedAt||'—')}</span><span class="ttRlAct">${ttDetailBtn('task',t.id,'详情')}${act}</span></div>
  </div>`
 })
 const listHtml=pg2.rows.length?`<div class="ttRlDays">${dayHtml}</div>`:`<div class="ttCbEmpty">${icon('Inbox',22)}<b>暂无匹配的发布任务</b><small>换个状态 / 失败原因，或清空筛选</small></div>`
 return `<div class="ttPm ttRl">${title('商品发布记录','发布任务按店铺 × 商品拆条：在时间线上看回执、失败原因与处理动作',`${link('tiktok/商品管理/采集箱','采集箱 →','text ttOvLink')}${link('tiktok/商品管理/在线商品','在线商品 →','text ttOvLink')}`)}
  <div class="ttRlSum">
   <div class="ttRlKp"><b>${all.length}</b><small>商品发布任务</small></div>
   <div class="ttRlKp"><b>${ttPct1(rate)}</b><small>成功率 · 成功 ${okN} 条</small></div>
   ${segBar}
  </div>
  ${whyHtml}
  ${ttTools(pkSearch(TT,'搜索任务 / 商品 / 草稿 / 提交人 / 错误码')+ttPmShopSel()+ttPmClearBtn())}
  ${bulk}
  ${listHtml}
  ${pkPager(TT,pg2)}
  ${ttPmFoot('状态机：处理中 → 成功 / 失败 / 待核实；「待核实」只能重新查询结果；失败必须先修正草稿再重新提交，重试只重跑当前对象，不重跑已成功任务。')}
 </div>`
}
// ============ 模板管理 ============
const TTPM_TPL_DEF={商品:{cat:'3C 数码',brand:'无品牌',price:39.9,stock:100,logisticsId:'',pricingId:'',sizeId:''},物流:{market:'',warehouse:'',days:''},定价:{ship:0,rate:0},尺码表:{cat:'女士服饰',system:'US',sizes:''}}
function ttTplAll(){
 return tiktokDb.templates.map(t=>({...TTPM_TPL_DEF[t.type],...(TTPM_TPL_META[t.id]||{}),...t,updatedAt:t.updatedAt||pkDay(-7)}))
}
const ttTplById=id=>id?ttTplAll().find(t=>t.id===id)||null:null
const ttTplPrice=(cost,t)=>Math.round(((Number(cost)||0)+(Number(t.ship)||0))/(1-(Number(t.rate)||0)/100)*100)/100
const ttTplTypePrefix=type=>({'商品':'TTTPL','尺码表':'TTSZ','物流':'TTTL','定价':'TTPT'}[type]||'TTTPL')
function ttTplNextId(type){
 const prefix=ttTplTypePrefix(type),used=new Set(tiktokDb.templates.map(t=>t.id));let n=1
 while(used.has(prefix+'-'+n))n++
 return prefix+'-'+n
}
const ttTplName=id=>{const t=ttTplById(id);return t?t.name:''}
const TTPM_TPL_TYPE_META={
 商品:{ico:'PackageCheck',c:'#fe2c55',desc:'商品骨架：默认类目 / 品牌 / 售价 / 库存 + 引用物流、定价、尺码表'},
 尺码表:{ico:'Scale',c:'#0e9fb3',desc:'服装鞋靴尺码表，按市场尺码体系维护，供商品模板引用'},
 物流:{ico:'Warehouse',c:'#e59400',desc:'按市场 / 发货仓 / 时效维护的运费模板，商品发布时选择'},
 定价:{ico:'CircleDollarSign',c:'#7a5af8',desc:'售价 =（成本 + 运费）÷（1 − 毛利率），创建商品时试算参考价'}
}
function ttTemplates(){
 const s=ttS()
 const tab=TTPM_TPL_TYPES.includes(s.tab)?s.tab:'商品'
 const all=ttTplAll(),list0=all.filter(t=>t.type===tab)
 const curSt=['启用','停用'].includes(s.f.st)?s.f.st:''
 let list=curSt?list0.filter(t=>t.status===curSt):list0
 const q=(s.q||'').trim().toLowerCase()
 if(q)list=list.filter(t=>(t.id+t.name+(t.note||'')+(t.cat||'')+(t.market||'')).toLowerCase().includes(q))
 // 卡片网格：每页 9 张（3 × 3）
 const PS=9,pages=Math.max(1,Math.ceil(list.length/PS)),page=Math.min(Math.max(1,+s.pg||1),pages),rowsList=list.slice((page-1)*PS,page*PS)
 s.pageIds=rowsList.map(t=>t.id)
 const pick=(s.pick||[]).filter(id=>list0.some(t=>t.id===id))
 const usedSum=pkSum(all,t=>t.used||0)
 const refsBy=id=>all.filter(t=>t.type==='商品'&&(t.logisticsId===id||t.pricingId===id||t.sizeId===id)).length
 // ① 模板类型入口（大卡，带数量与说明，点击切换类型）
 const typesHtml=`<div class="ttTpTypes">${TTPM_TPL_TYPES.map(tp=>{const m=TTPM_TPL_TYPE_META[tp],ts=all.filter(t=>t.type===tp),on=ts.filter(t=>t.status==='启用').length
  return `<button class="ttTpType${tab===tp?' active':''}" style="--c:${m.c}" data-act="pfTab" data-p="${TT}" data-k="${tp}"><span class="ico">${icon(m.ico,18)}</span><span class="tx"><b>${tp}模板</b><small title="启用 ${on} / 共 ${ts.length} · ${esc(m.desc)}">启用 ${on} / 共 ${ts.length} · ${esc(m.desc)}</small></span><em>${ts.length}</em></button>`
 }).join('')}</div>`
 const grid=rowsList.map(t=>{
  const m=TTPM_TPL_TYPE_META[t.type]||TTPM_TPL_TYPE_META['商品'],on=t.status==='启用'
  let facts='',refs=''
  if(t.type==='商品'){
   const rf=[t.logisticsId?['物流',ttTplName(t.logisticsId)]:null,t.pricingId?['定价',ttTplName(t.pricingId)]:null,t.sizeId?['尺码',ttTplName(t.sizeId)]:null].filter(Boolean)
   facts=[['默认类目',t.cat||'—'],['参考售价',ttMoney(t.price)],['默认库存',pkNum(t.stock)]]
   refs=rf.length?rf.map(([k,n])=>`<span class="ttTpRef${k==='定价'?' pink':''}" title="${esc(k+'：'+n)}">${esc(k)} · ${esc(n)}</span>`).join(''):'<span class="ttTpRef">未引用物流 / 定价 / 尺码表</span>'
  }else if(t.type==='尺码表'){
   facts=[['适用类目',t.cat||'—'],['尺码体系',t.system||'—'],['尺码',t.sizes||'—']]
   const rc=refsBy(t.id);refs=`<span class="ttTpRef">${rc?`被 ${rc} 个商品模板引用`:'未被商品模板引用'}</span>`
  }else if(t.type==='物流'){
   facts=[['适用市场',t.market||'—'],['发货仓',t.warehouse||'—'],['时效',t.days||'—']]
   const rc=refsBy(t.id);refs=`<span class="ttTpRef">${rc?`被 ${rc} 个商品模板引用`:'未被商品模板引用'}</span>`
  }else{
   facts=[['毛利率',(Number(t.rate)||0)+'%'],['运费',ttMoney(t.ship||0)],['试算 $10 →',ttMoney(ttTplPrice(10,t))]]
   refs=`<span class="ttTpRef pink">售价 =（成本 + 运费）÷（1 − 毛利率）</span>`
  }
  const ops=ttBtn('tplEdit','编辑',t.id)+(t.type==='商品'?(on?ttBtn('tplFrom','创建商品',t.id,'lnk'):`<button class="text" disabled title="停用模板不可创建商品">创建商品</button>`):'')+ttBtn('tplMore','⋯',t.id)
  return `<article class="ttTpCard${pick.includes(t.id)?' on':''}${on?'':' off'}">
   <div class="ttTpH"><span class="ttTpIco" style="--c:${m.c}">${icon(m.ico,18)}</span><div class="ttTpName"><b title="${esc(t.name)}">${esc(t.name)}</b><small>${esc(t.id)} · ${on?'启用中':'已停用'} · 更新 ${esc(t.updatedAt)}</small></div><label class="ttTpChk">${pkPick(TT,t.id)}</label></div>
   <p class="ttTpNote" title="${esc(t.note||'')}">${esc(t.note||'—')}</p>
   <div class="ttTpFacts">${facts.map(([k,v])=>`<div><small>${esc(k)}</small><b title="${esc(v)}">${esc(v)}</b></div>`).join('')}</div>
   <div class="ttTpRefs">${refs}</div>
   <div class="ttTpFt"><span class="ttTpUsed">被引用 ${t.used||0} 次</span><span class="ttOps">${ops}</span></div>
  </article>`
 }).join('')
 const pager=`<div class="pager"><small>共 ${list.length} 个模板 · 第 ${page} / ${pages} 页</small><button type="button" class="text" data-act="pfPg" data-p="${TT}" data-k="${page-1}" ${page<=1?'disabled':''}>上一页</button><button type="button" class="text" data-act="pfPg" data-p="${TT}" data-k="${page+1}" ${page>=pages?'disabled':''}>下一页</button></div>`
 const bulk=pick.length?ttPmBulkBar(pick.length,ttBtn('tplBulkOn','批量启用',undefined,'lnk')+ttBtn('tplBulkOff','批量停用')+ttBtn('tplBulkDel','批量删除')):''
 const body=rowsList.length?`<div class="ttTpGrid">${grid}</div>`:`<div class="ttCbEmpty">${icon('Inbox',22)}<b>该筛选下暂无模板</b><small>换个状态 / 关键词，或点右上角「新建模板」</small></div>`
 return `<div class="ttPm ttTp">${title('模板管理','TikTok Shop 本地模板库：按类型维护模板，商品模板通过「创建商品」在采集箱生成待发布草稿',`${link('tiktok/商品管理/采集箱','采集箱 →','text ttOvLink')}`)}
  ${typesHtml}
  ${ttTools(pkChips(TT,'st',[['','全部状态'],['启用','启用'],['停用','停用']],curSt)+pkSearch(TT,'搜索模板名称 / ID / 说明 / 类目')+ttPmClearBtn()+ttBtn('tplNew','新建模板','','primary'))}
  ${bulk}
  ${body}
  ${pager}
  ${ttPmFoot(`全部模板 ${all.length} 个（启用 ${all.filter(t=>t.status==='启用').length} · 停用 ${all.filter(t=>t.status==='停用').length}），累计被引用 ${usedSum} 次；停用后不可再用于创建商品，已被引用的模板删除前需先解除引用。`)}
 </div>`
}
const ttTplOpts=(type,cur,none)=>{
 const list=ttTplAll().filter(t=>t.type===type&&(t.status==='启用'||t.id===cur))
 return (none?'<option value="">不引用</option>':'')+list.map(t=>`<option value="${esc(t.id)}" ${t.id===cur?'selected':''}>${esc(t.name)}（${esc(t.id)}）</option>`).join('')
}
function ttTplFormHtml(pfx,type,t){
 const live=`oninput="ttPmTplLive('${pfx}','${type}')" onchange="ttPmTplLive('${pfx}','${type}')"`
 const common=`${ttPmFld(pfx+'Name','模板名称',`<input id="${pfx}Name" maxlength="60" value="${esc(t.name||'')}" placeholder="例如：美国站女装模板" ${live}>`,'必填')}
  ${ttPmFld(pfx+'Note','说明',`<input id="${pfx}Note" maxlength="80" value="${esc(t.note||'')}" placeholder="模板用途 / 口径说明">`)}`
 if(type==='商品')return `<div class="ttFormGrid">${common}
  ${ttPmFld(pfx+'Cat','默认类目',`<select id="${pfx}Cat" ${live}>${ttPmOpts(TT_CATS,t.cat||TT_CATS[0])}</select>`,'创建草稿时带入')}
  ${ttPmFld(pfx+'Brand','默认品牌',`<select id="${pfx}Brand" ${live}>${ttPmOpts(ttBrands,t.brand||'无品牌')}</select>`)}
  ${ttPmFld(pfx+'Price','参考售价 (USD)',`<input id="${pfx}Price" type="number" step="0.01" min="0" value="${esc(t.price??'')}" ${live}>`,'> 0')}
  ${ttPmFld(pfx+'Stock','默认库存',`<input id="${pfx}Stock" type="number" step="1" min="0" value="${esc(t.stock??'')}" ${live}>`,'非负整数')}
  ${ttPmFld(pfx+'Logi','物流模板',`<select id="${pfx}Logi" ${live}>${ttTplOpts('物流',t.logisticsId)}</select>`,'引用槽')}
  ${ttPmFld(pfx+'Pric','定价模板',`<select id="${pfx}Pric" ${live}>${ttTplOpts('定价',t.pricingId)}</select>`,'引用槽')}
  ${ttPmFld(pfx+'Size','尺码表模板',`<select id="${pfx}Size" ${live}>${ttTplOpts('尺码表',t.sizeId,true)}</select>`,'服装鞋靴类引用')}
 </div><div class="ttPv" id="${pfx}Pv"></div>`
 if(type==='定价')return `<div class="ttFormGrid">${common}
  ${ttPmFld(pfx+'Rate','毛利率 (%)',`<input id="${pfx}Rate" type="number" step="1" min="1" max="89" value="${esc(t.rate??'')}" ${live}>`,'0–90')}
  ${ttPmFld(pfx+'Ship','运费 (USD)',`<input id="${pfx}Ship" type="number" step="0.1" min="0" value="${esc(t.ship??'')}" ${live}>`,'≥ 0')}
  ${ttPmFld(pfx+'Cost','试算成本 (USD)',`<input id="${pfx}Cost" type="number" step="0.1" min="0" value="10" ${live}>`,'仅用于试算，不保存')}
 </div><div class="ttPv" id="${pfx}Pv"></div>`
 if(type==='物流')return `<div class="ttFormGrid">${common}
  ${ttPmFld(pfx+'Market','适用市场',`<input id="${pfx}Market" maxlength="40" value="${esc(t.market||'')}" placeholder="例如：美国 / 英国 / 马来西亚" ${live}>`,'必填')}
  ${ttPmFld(pfx+'Warehouse','发货仓',`<input id="${pfx}Warehouse" maxlength="40" value="${esc(t.warehouse||'')}" placeholder="例如：US 海外仓（洛杉矶）" ${live}>`,'必填')}
  ${ttPmFld(pfx+'Days','时效',`<input id="${pfx}Days" maxlength="20" value="${esc(t.days||'')}" placeholder="例如：2–4 天" ${live}>`,'必填')}
 </div><div class="ttPv" id="${pfx}Pv"></div>`
 return `<div class="ttFormGrid">${common}
  ${ttPmFld(pfx+'SzCat','适用类目',`<select id="${pfx}SzCat" ${live}>${ttPmOpts(['女士服饰','运动户外','母婴玩具'],t.cat||'女士服饰')}</select>`,'服装鞋靴类')}
  ${ttPmFld(pfx+'SzSys','尺码体系',`<select id="${pfx}SzSys" ${live}>${ttPmOpts(['US','UK','EU','亚洲码'],t.system||'US')}</select>`)}
  ${ttPmFld(pfx+'Sizes','尺码',`<input id="${pfx}Sizes" maxlength="60" value="${esc(t.sizes||'')}" placeholder="例如：S / M / L / XL" ${live}>`,'必填 · 用 / 分隔')}
 </div><div class="ttPv" id="${pfx}Pv"></div>`
}
function ttPmTplLive(pfx,type){
 if(!document.getElementById(pfx+'Name'))return false
 const g=k=>{const el=document.getElementById(pfx+k);return el?String(el.value||'').trim():''}
 let ok=true
 const chk=(k,msg)=>{if(document.getElementById(pfx+k)&&ttPmErr(pfx+k,msg))ok=false}
 chk('Name',!g('Name')?'请填写模板名称':'')
 const pv=document.getElementById(pfx+'Pv')
 if(type==='商品'){
  const price=Number(g('Price')),stock=g('Stock')
  chk('Price',g('Price')===''||!(price>0)?'参考售价必须大于 0':'')
  chk('Stock',!(/^\d+$/.test(stock))?'默认库存必须为非负整数':'')
  const lg=ttTplById(g('Logi')),pr=ttTplById(g('Pric')),sz=ttTplById(g('Size'))
  if(pv)pv.innerHTML=`<b>引用与试算预览</b><span>物流：${lg?esc(lg.name):'未引用'} · 定价：${pr?esc(pr.name):'未引用'} · 尺码表：${sz?esc(sz.name):'未引用'}</span><span>定价试算：成本 $10 → 建议售价 <b>${pr?ttMoney(ttTplPrice(10,pr)):'—'}</b>${pr?`（运费 ${ttMoney(pr.ship||0)} · 毛利率 ${Number(pr.rate)||0}%）`:''}</span>`
 }
 if(type==='定价'){
  const rate=Number(g('Rate')),ship=Number(g('Ship')),cost=Number(g('Cost')||10)
  chk('Rate',g('Rate')===''||!(rate>0&&rate<90)?'毛利率需在 0–90% 之间':'')
  chk('Ship',g('Ship')===''||!(ship>=0)?'运费不能为负':'')
  if(pv)pv.innerHTML=(rate>0&&rate<90&&ship>=0)?`<b>试算预览</b><span>售价 =（成本 + 运费）÷（1 − 毛利率）</span><span>成本 ${ttMoney(cost)} + 运费 ${ttMoney(ship)}，毛利率 ${rate}% → 建议售价 <b>${ttMoney(ttTplPrice(cost,{ship,rate}))}</b></span>`:`<b>试算预览</b><span class="bad">请先填写有效的毛利率与运费</span>`
 }
 if(type==='物流'){
  chk('Market',!g('Market')?'请填写适用市场':'')
  chk('Warehouse',!g('Warehouse')?'请填写发货仓':'')
  chk('Days',!g('Days')?'请填写时效':'')
  if(pv)pv.innerHTML=g('Market')&&g('Warehouse')?`<b>物流模板预览</b><span>${esc(g('Market'))} · ${esc(g('Warehouse'))} · ${esc(g('Days')||'—')}</span>`:''
 }
 if(type==='尺码表'){
  chk('Sizes',!g('Sizes')?'请填写尺码':'')
  if(pv)pv.innerHTML=g('Sizes')?`<b>尺码表预览</b><span>${esc(g('SzCat')||'')} · ${esc(g('SzSys')||'')} 码 · ${esc(g('Sizes'))}</span>`:''
 }
 const b=document.getElementById(pfx+'Go');if(b)b.disabled=!ok
 return ok
}
function ttTplRead(type,pfx){
 if(!ttPmTplLive(pfx,type))return null
 const g=k=>ttVal(pfx+k),base={name:g('Name'),note:g('Note')||'—'}
 if(type==='商品')return {...base,cat:g('Cat'),brand:g('Brand'),price:Math.round(ttNum(pfx+'Price')*100)/100,stock:Math.round(ttNum(pfx+'Stock')),logisticsId:g('Logi'),pricingId:g('Pric'),sizeId:g('Size')}
 if(type==='定价')return {...base,rate:ttNum(pfx+'Rate'),ship:ttNum(pfx+'Ship')}
 if(type==='物流')return {...base,market:g('Market'),warehouse:g('Warehouse'),days:g('Days')}
 return {...base,cat:g('SzCat'),system:g('SzSys'),sizes:g('Sizes')}
}
function ttDraftMakeTask(dr){
 const tid='TTT-'+(++tiktokDb.seq.task)
 dr.status='发布中';dr.taskId=tid;dr.updatedAt=pkDay(0)
 tiktokDb.tasks.unshift({id:tid,kind:'商品',shop:dr.shop,name:dr.name,draftId:dr.id,status:'处理中',submittedBy:ttProdNow(),submittedAt:pkDay(0),failReason:'',errorCode:''})
 return tid
}
function ttPmTplFromLive(){
 if(!document.getElementById('ttTfName'))return false
 const g=id=>{const el=document.getElementById(id);return el?String(el.value||'').trim():''}
 const name=g('ttTfName'),priceRaw=g('ttTfPrice'),price=Number(priceRaw),stockRaw=g('ttTfStock')
 const eN=!name?'请填写商品名称':''
 const eP=priceRaw===''||!(price>0)?'售价必须大于 0':''
 const eS=!(/^\d+$/.test(stockRaw))?'库存必须为非负整数':''
 ttPmErr('ttTfName',eN);ttPmErr('ttTfPrice',eP);ttPmErr('ttTfStock',eS)
 const pv=document.getElementById('ttTfPv'),tpl=ttTplById(ttS().editKey)
 if(pv)pv.innerHTML=`<b>将写入采集箱草稿</b><span>店铺：${esc((ttScoped().find(s=>String(s.i)===g('ttTfShop'))||{}).short||'—')} · 状态：待发布 · 来源：模板创建（${esc(ttS().editKey||'—')}）</span><span>类目 ${esc(g('ttTfCat'))} · 品牌 ${esc((tpl||{}).brand||'无品牌')} · 售价 ${price>0?ttMoney(price):'—'} · 库存 ${esc(stockRaw||'—')}</span>`
 const b=document.getElementById('ttTfGo');if(b)b.disabled=!!(eN||eP||eS)
 return !(eN||eP||eS)
}
// —— 写操作 ——
Object.assign(TTD,{
 clearF(){const s=ttS();s.q='';s.f={};s.pg=1;render()},
 prodClearPick(){ttS().pick=[];render()},
 // —— 采集箱 ——
 draftNew(){if(!ttScoped().length)return notify('当前范围没有已授权店铺');ttDraftNew()},
 draftNewDo(d){
  if(!ttScoped().length)return notify('当前范围没有已授权店铺')
  if(!ttPmDraftNewLive())return notify('请先修正弹窗中标红的字段')
  const shop=+ttVal('ttDShop'),name=ttVal('ttDName'),cat=ttVal('ttDCat'),brand=ttVal('ttDBrand'),tplId=ttVal('ttDTpl'),price=ttNum('ttDPrice'),stock=ttNum('ttDStock')
  const tpl=tplId?ttTplById(tplId):null
  if(tpl&&tpl.status!=='启用')return notify('所选模板已停用，请换一个启用模板')
  const id='TTD-'+(++tiktokDb.seq.draft)
  const sku=ttVal('ttDSku')||('TTSKU-'+String(tiktokDb.seq.draft).padStart(4,'0'))
  tiktokDb.drafts.unshift({id,shop,name,cat:cat||'未分类',brand:brand||'无品牌',price:Math.round(price*100)/100,stock:Math.round(stock),sku,
   sellPoint:ttVal('ttDSell'),desc:ttVal('ttDDesc'),status:'待发布',failReason:'',taskId:null,source:'手工新建',templateId:tpl?tpl.id:'',
   logisticsId:ttVal('ttDLogi')||(tpl?tpl.logisticsId||'':''),pricingId:tpl?tpl.pricingId||'':'',sizeId:ttVal('ttDSize')||(tpl?tpl.sizeId||'':''),updatedAt:pkDay(0)})
  if(tpl){const raw=tiktokDb.templates.find(x=>x.id===tpl.id);if(raw)raw.used=(raw.used||0)+1}
  ttSave();dialog.close()
  if(d&&d.go==='pub'){notify('已保存草稿 '+id+'，继续确认发布');return TTD.draftPub({key:id})}
  notify('已保存草稿 '+id);render()
 },
 draftEdit:ttDraftEdit,
 draftEditDo(d){
  const dr=ttFind(tiktokDb.drafts,ttS().editKey);if(!dr)return;if(!ttIn(dr.shop))return notify('对象已不在授权范围')
  if(['发布中','已发布'].includes(dr.status))return notify('「'+dr.status+'」草稿不可编辑')
  if(!ttPmDraftEditLive())return notify('请先修正弹窗中标红的字段')
  dr.name=ttVal('ttEName');dr.cat=ttVal('ttECat')||dr.cat;dr.brand=ttVal('ttEBrand')||dr.brand;dr.price=Math.round(ttNum('ttEPrice')*100)/100;dr.stock=Math.round(ttNum('ttEStock'))
  dr.sku=ttVal('ttESku')||dr.sku||('TTSKU-'+String(tiktokDb.seq.draft).padStart(4,'0'));dr.sellPoint=ttVal('ttESell');dr.desc=ttVal('ttEDesc')
  dr.logisticsId=ttVal('ttELogi');dr.sizeId=ttVal('ttESize')
  if(dr.status==='发布失败'){dr.status='待发布';dr.failReason=''}
  dr.updatedAt=pkDay(0);ttSave();dialog.close()
  if(d&&d.go==='pub'){notify('已保存草稿 '+dr.id+'，继续确认发布');return TTD.draftPub({key:dr.id})}
  notify('已保存草稿 '+dr.id);render()
 },
 draftPub(d){
  const dr=ttFind(tiktokDb.drafts,d.key);if(!dr)return;if(!ttIn(dr.shop))return notify('对象已不在授权范围')
  if(['发布中','已发布'].includes(dr.status))return notify('该草稿'+dr.status+'，不可重复发布')
  const issues=ttDraftIssues(dr);if(issues.length)return notify('发布预检未通过：'+issues[0])
  ttS().editKey=dr.id
  modal('发布草稿 · '+esc(dr.id),ttPmDlg('',
   `<p class="hintTxt">确认后按「店铺 × 商品」生成 <b>1 条</b>发布任务（状态：处理中），可到「发布记录」查询结果；处理中 / 待核实的草稿不会重复提交。</p>`+
   pkKv([['草稿',esc(dr.id)+' · '+esc(dr.name)],['店铺',ttShopCell(dr.shop)],['售价 / 库存',ttMoney(dr.price)+' / '+pkNum(dr.stock)],['类目 / 品牌',esc(dr.cat)+' / '+esc(dr.brand||'无品牌')]]),
   ttPmCancel+`<button class="primary" data-act="pfDo" data-p="${TT}" data-k="draftPubDo">确认发布</button>`),true,'ttDlgBox tsm')
 },
 draftPubDo(){
  const dr=ttFind(tiktokDb.drafts,ttS().editKey);if(!dr)return;if(!ttIn(dr.shop))return notify('对象已不在授权范围')
  if(['发布中','已发布'].includes(dr.status))return notify('该草稿'+dr.status+'，不可重复发布')
  const issues=ttDraftIssues(dr);if(issues.length)return notify('发布预检未通过：'+issues[0])
  const tid=ttDraftMakeTask(dr);ttSave();dialog.close();notify('已提交发布任务 '+tid+'，到「发布记录」查询结果');render()
 },
 draftDel(d){
  const dr=ttFind(tiktokDb.drafts,d.key);if(!dr)return;if(!ttIn(dr.shop))return notify('对象已不在授权范围')
  if(['发布中','已发布'].includes(dr.status))return notify('「'+dr.status+'」草稿不可删除')
  ttS().editKey=dr.id
  modal('删除草稿 · '+esc(dr.id),ttPmDlg('',
   `<div class="ttDlgNote warn">${icon('TriangleAlert',15)}<span>删除后草稿不可恢复；关联的发布任务记录会保留，便于追溯。</span></div>`+
   pkKv([['草稿',esc(dr.id)+' · '+esc(dr.name)],['店铺',ttShopCell(dr.shop)],['状态',pkBadge(dr.status)],['预检',ttDraftIssues(dr).length?esc(ttDraftIssues(dr)[0]):'通过']]),
   ttPmCancel+`<button class="primary" data-act="pfDo" data-p="${TT}" data-k="draftDelDo">确认删除</button>`),true,'ttDlgBox tsm')
 },
 draftDelDo(){
  const dr=ttFind(tiktokDb.drafts,ttS().editKey);if(!dr)return;if(!ttIn(dr.shop))return notify('对象已不在授权范围')
  if(['发布中','已发布'].includes(dr.status))return notify('「'+dr.status+'」草稿不可删除')
  tiktokDb.drafts=tiktokDb.drafts.filter(x=>x.id!==dr.id);ttSave();dialog.close();notify('已删除草稿 '+dr.id);render()
 },
 draftBulkPub(){
  const s=ttS(),ids=(s.pick||[]).slice();if(!ids.length)return notify('请先勾选草稿')
  const rows=ids.map(id=>ttFind(tiktokDb.drafts,id)).filter(Boolean),ok=[],skip=[]
  rows.filter(dr=>ttIn(dr.shop)).forEach(dr=>{
   if(['发布中','已发布'].includes(dr.status))return skip.push(dr.id+'（'+dr.status+'）')
   const issues=ttDraftIssues(dr);if(issues.length)return skip.push(dr.id+'（'+issues[0]+'）')
   ok.push(dr)
  })
  if(!ok.length)return notify('没有可发布的草稿：'+(skip[0]||'请检查勾选'))
  modal('批量发布 · '+ok.length+' 个草稿',`<p class="hintTxt">将为每个店铺 × 商品各生成一条发布任务；预检未通过或状态不允许的草稿自动跳过。</p>${skip.length?`<div class="ttDlgNote warn">${icon('TriangleAlert',15)}<span>跳过 ${skip.length} 个：${esc(skip.slice(0,4).join('；'))}${skip.length>4?' 等':''}</span></div>`:''}
   <div class="wrap"><table><thead><tr><th>草稿</th><th>店铺</th><th>商品</th></tr></thead><tbody>${ok.map(dr=>`<tr><td>${esc(dr.id)}</td><td>${ttShopCell(dr.shop)}</td><td>${esc(dr.name)}</td></tr>`).join('')}</tbody></table></div>`+ttActs(ttBtn('draftBulkPubDo','确认发布 '+ok.length+' 个','','primary')),true,'ttDlgBox')
 },
 draftBulkPubDo(){
  const s=ttS(),ids=(s.pick||[]).slice(),ok=[]
  ids.forEach(id=>{
   const dr=ttFind(tiktokDb.drafts,id)
   if(!dr||!ttIn(dr.shop)||['发布中','已发布'].includes(dr.status)||ttDraftIssues(dr).length)return
   ttDraftMakeTask(dr);ok.push(id)
  })
  s.pick=[];ttSave();dialog.close();notify('已提交 '+ok.length+' 条发布任务，到「发布记录」查询结果');render()
 },
 // —— 发布记录 ——
 taskQuery(d){
  const t=ttFind(tiktokDb.tasks,d.key);if(!t||!ttIn(t.shop)||!['处理中','待核实'].includes(t.status))return notify('只有当前店铺的处理中或待核实任务可查询结果')
  if(t.kind==='内容')return ttTaskDetail(t)
  ttS().editKey=t.id
  const dr=ttFind(tiktokDb.drafts,t.draftId),issues=dr?ttDraftIssues(dr):['未找到关联草稿']
  const side=ttPmSide('任务回执',pkKv([['任务 ID',esc(t.id)],['商品',esc(t.name)],['店铺',ttShopCell(t.shop)],['当前状态',pkBadge(t.status)],['提交时间',esc(t.submittedAt||'—')],['提交人',esc(t.submittedBy||'—')]]))
  const main=`<p class="hintTxt">重新查询只读取平台回执，<b>不会重复提交</b>，也不会重复扣减库存或改动价格。</p><div class="ttChkBox" style="margin-top:8px"><h4>${icon('ListChecks',15)}关联草稿 ${esc(dr?dr.id:'—')} · 复核依据<em>${issues.length?'有 '+issues.length+' 项问题':'预检通过'}</em></h4><ul class="ttChk">${issues.length?issues.map(x=>`<li class="bad">${icon('TriangleAlert',13)}<span>${esc(x)}</span></li>`).join(''):`<li class="ok">${icon('CircleCheck',13)}<span>草稿预检通过，平台复核通过即转为「成功」并回写在售商品</span></li>`}</ul></div>`
  modal('查询发布结果 · '+esc(t.id),ttPmDlg(side,main,ttPmCancel+`<button class="primary" data-act="pfDo" data-p="${TT}" data-k="taskQueryDo">重新查询</button>`),true,'ttDlgBox tsm')
 },
 taskQueryDo(){
  const t=ttFind(tiktokDb.tasks,ttS().editKey);if(!t||!ttIn(t.shop)||t.kind!=='商品'||!['处理中','待核实'].includes(t.status))return notify('任务不存在、不在授权范围或状态不可查询')
  const dr=ttFind(tiktokDb.drafts,t.draftId),issues=dr?ttDraftIssues(dr):['未找到关联草稿']
  t.checkedAt=pkDay(0)
  if(!dr||issues.length){
   const why='平台复核未通过：'+(dr?issues[0]:'未找到关联草稿')
   t.status='失败';t.failReason=why;t.errorCode='1205201'
   if(dr){dr.status='发布失败';dr.failReason=why;dr.updatedAt=pkDay(0)}
   ttSave();dialog.close();notify('查询结果：'+t.id+' 发布失败（'+why+'），修正草稿后可重新提交');render();return
  }
  t.status='成功';t.failReason='';t.errorCode=''
  dr.status='已发布';dr.failReason='';dr.updatedAt=pkDay(0)
  const p=tiktokDb.products.find(x=>x.name===dr.name&&x.shop===dr.shop);if(p){p.status='在售';p.price=dr.price;p.stock=dr.stock;p.updatedAt=pkDay(0)}
  ttSave();dialog.close();notify('查询结果：'+t.id+' 发布成功，已回写店铺商品');render()
 },
 taskRetry(d){
  const t=ttFind(tiktokDb.tasks,d.key);if(!t||!ttIn(t.shop)||t.errorCode==='RESULT_UNKNOWN')return notify('请先核实店铺和原任务结果')
  if(t.status!=='失败')return notify('只有「失败」的发布任务可以重新发布')
  if(t.kind==='内容'){
   const v=ttFind(tiktokDb.videos,t.videoId)
   if(!v||v.shop!==t.shop||v.status!=='发布失败')return notify('关联视频状态或店铺不匹配')
   return ttCompose(v)
  }
  const dr=ttFind(tiktokDb.drafts,t.draftId)
  if(!dr)return notify('未找到关联草稿，无法重新提交')
  const issues=ttDraftIssues(dr),can=!issues.length
  ttS().editKey=t.id
  const side=ttPmSide('失败回执',pkKv([['任务 ID',esc(t.id)],['商品',esc(t.name)],['店铺',ttShopCell(t.shop)],['错误码',t.errorCode?esc(t.errorCode):'—'],['失败原因',`<span style="color:#c2372b">${esc(t.failReason||'—')}</span>`],['提交时间',esc(t.submittedAt||'—')]]))
  const main=`<div class="ttChkBox"><h4>${icon('ListChecks',15)}关联草稿 ${esc(dr.id)} · 重新提交前核对<em>${can?'已修正 · 可提交':'仍有 '+issues.length+' 项问题'}</em></h4><ul class="ttChk">${can?`<li class="ok">${icon('CircleCheck',13)}<span>草稿预检通过，失败原因相关字段已修正</span></li>`:issues.map(x=>`<li class="bad">${icon('TriangleAlert',13)}<span>${esc(x)}</span></li>`).join('')}</ul></div>`+
   (can?`<p class="hintTxt" style="margin-top:8px">仅对当前失败对象重新提交（同一店铺 × 商品），不重跑已成功任务；提交后状态回到「处理中」，稍后到本页查询结果。</p>`:`<div class="ttWarnBox" style="margin-top:8px">${icon('TriangleAlert',14)}<span>平台要求先修正失败原因再重新提交。点「去编辑草稿」按上方问题修改，保存后草稿回到「待发布」，再回到本条任务重新提交。</span></div>`)
  modal('重新提交发布 · '+esc(t.id),ttPmDlg(side,main,can?ttPmCancel+`<button class="primary" data-act="pfDo" data-p="${TT}" data-k="taskRetryDo">确认重新提交</button>`:ttPmCancel+`<button class="primary" data-act="pfDo" data-p="${TT}" data-key="${esc(dr.id)}" data-k="draftEditGo">去编辑草稿</button>`),true,'ttDlgBox')
 },
 draftEditGo(d){const dr=ttFind(tiktokDb.drafts,d.key);if(dr)ttDraftEdit({key:dr.id})},
 taskRetryDo(){
  const t=ttFind(tiktokDb.tasks,ttS().editKey);if(!t||!ttIn(t.shop))return notify('任务不存在或不在授权范围')
  if(t.kind!=='商品'||t.status!=='失败')return notify('只有「失败」的商品发布任务可以重新发布')
  const dr=ttFind(tiktokDb.drafts,t.draftId)
  if(dr){if(ttDraftIssues(dr).length)return notify('草稿预检未通过：'+ttDraftIssues(dr)[0]);dr.status='发布中';dr.updatedAt=pkDay(0)}
  t.status='处理中';t.failReason='';t.errorCode='';t.submittedAt=pkDay(0);t.submittedBy=ttProdNow();ttSave();dialog.close();notify('已重新提交发布任务 '+t.id);render()
 },
 // —— 在线商品 ——
 prodPrice:ttProdPrice,
 prodPriceDo:ttProdPriceDo,
 prodBulkPrice:ttProdBulkPrice,
 prodBulkPriceDo:ttProdBulkPriceDo,
 prodStock:ttProdStock,
 prodStockDo:ttProdStockDo,
 prodBulkStock:ttProdBulkStock,
 prodBulkStockDo:ttProdBulkStockDo,
 prodOn(d){
  const p=ttFind(tiktokDb.products,d.key);if(!p)return;if(!ttIn(p.shop))return notify('对象已不在授权范围')
  if(p.status==='审核中')return notify('审核中的商品不可上架，请先等待复审')
  if(p.status==='在售')return notify('商品已在售')
  p.status='在售';p.updatedAt=pkDay(0);ttSave();notify('已上架 '+p.name);render()
 },
 prodOff(d){
  const p=ttFind(tiktokDb.products,d.key);if(!p)return;if(!ttIn(p.shop))return notify('对象已不在授权范围')
  if(p.status==='下架')return notify('商品已下架')
  p.status='下架';p.updatedAt=pkDay(0);ttSave();notify('已下架 '+p.name);render()
 },
 // —— 模板管理 ——
 tplNew(d){
  const cur=TTPM_TPL_TYPES.includes(ttS().tab)?ttS().tab:'商品'
  const type=d&&TTPM_TPL_TYPES.includes(d.key)?d.key:cur
  ttS().tplType=type
  const side=ttPmSide('模板类型',[['商品','商品模板','引用物流 / 定价 / 尺码表模板，可「创建商品」生成草稿'],['尺码表','尺码表模板','服装鞋靴类目引用，按市场维护尺码体系'],['物流','物流模板','适用市场 / 发货仓 / 时效，被商品模板引用'],['定价','定价模板','售价 =（成本 + 运费）÷（1 − 毛利率）']].map(([v,l,h])=>`<button class="${type===v?'active':''}" data-act="pfDo" data-p="${TT}" data-k="tplNew" data-key="${v}">${l}<small>${h}</small></button>`).join(''))+
   ttPmSide('命名规则',`<p class="hintTxt">新模板编号按类型自动顺延（${ttTplTypePrefix(type)}-N）；创建后为「启用」，可随时停用 / 复制 / 删除。</p>`)
  const main=ttPmSec(type+'模板信息','',ttTplFormHtml('ttTp',type,{status:'启用'}))
  modal('新建模板',ttPmDlg(side,main,ttPmCancel+`<button class="primary" id="ttTpGo" data-act="pfDo" data-p="${TT}" data-k="tplNewDo" disabled>创建模板</button>`),true,'ttDlgBox')
  ttPmTplLive('ttTp',type)
 },
 tplNewDo(){
  const type=TTPM_TPL_TYPES.includes(ttS().tplType)?ttS().tplType:'商品'
  const data=ttTplRead(type,'ttTp');if(!data)return notify('请先修正弹窗中标红的字段')
  const id=ttTplNextId(type)
  tiktokDb.templates.push({id,type,...data,status:'启用',used:0,updatedAt:pkDay(0)})
  ttSave();dialog.close();notify('已创建'+type+'模板 '+id);render()
 },
 tplEdit(d){
  const t=ttTplById(d.key);if(!t)return notify('模板不存在')
  ttS().editKey=t.id
  const refDrafts=tiktokDb.drafts.filter(x=>x.templateId===t.id).length
  const side=ttPmSide('模板信息',pkKv([['模板 ID',esc(t.id)],['类型',esc(t.type)],['状态',pkBadge(t.status)],['引用次数',(t.used||0)+' 次'],['草稿引用',refDrafts+' 份'],['更新时间',esc(t.updatedAt)]]))+
   ttPmSide('修改影响',`<p class="hintTxt">修改只影响后续「新建草稿 / 创建商品」带入的默认值，不会改写已存在的草稿与在线商品。</p>`)
  const main=ttPmSec(t.type+'模板信息','',ttTplFormHtml('ttTe',t.type,t))
  modal('编辑模板 · '+esc(t.id),ttPmDlg(side,main,ttPmCancel+`<button class="primary" id="ttTeGo" data-act="pfDo" data-p="${TT}" data-k="tplEditDo">保存</button>`),true,'ttDlgBox')
  ttPmTplLive('ttTe',t.type)
 },
 tplEditDo(){
  const raw=tiktokDb.templates.find(x=>x.id===ttS().editKey);if(!raw)return notify('模板不存在')
  const data=ttTplRead(raw.type,'ttTe');if(!data)return notify('请先修正弹窗中标红的字段')
  Object.assign(raw,data,{updatedAt:pkDay(0)});ttSave();dialog.close();notify('已保存模板 '+raw.id);render()
 },
 tplMore(d){
  const t=ttTplById(d.key);if(!t)return
  const refDrafts=tiktokDb.drafts.filter(x=>x.templateId===t.id).length
  const info=pkKv([['模板 ID',esc(t.id)],['类型',esc(t.type)],['名称',esc(t.name)],['状态',pkBadge(t.status)],['引用次数',(t.used||0)+' 次 · 草稿引用 '+refDrafts+' 份']])
  modal('更多操作 · '+esc(t.id),ttPmDlg('',
   info+`<div class="ttMore">
    ${ttBtn('tplCopy','复制模板',t.id,'primary')}
    ${t.status==='启用'?ttBtn('tplToggle','停用模板',t.id):ttBtn('tplToggle','启用模板',t.id)}
    ${ttBtn('tplDel','删除模板',t.id)}
   </div><p class="hintTxt">复制会生成「停用」状态的新模板（引用次数归零）；停用后不可用于创建商品，已被引用的模板不可删除。</p>`,
   `<button data-action="close">关闭</button>`),true,'ttDlgBox tsm')
 },
 tplCopy(d){
  const t=ttTplById(d.key);if(!t)return notify('模板不存在')
  const id=ttTplNextId(t.type)
  const copy={id,type:t.type,name:t.name+' 副本',note:t.note||'—',status:'停用',used:0,updatedAt:pkDay(0)}
  if(t.type==='商品')Object.assign(copy,{cat:t.cat,brand:t.brand,price:t.price,stock:t.stock,logisticsId:t.logisticsId||'',pricingId:t.pricingId||'',sizeId:t.sizeId||''})
  if(t.type==='物流')Object.assign(copy,{market:t.market||'',warehouse:t.warehouse||'',days:t.days||''})
  if(t.type==='定价')Object.assign(copy,{rate:t.rate,ship:t.ship})
  if(t.type==='尺码表')Object.assign(copy,{cat:t.cat||'',system:t.system||'US',sizes:t.sizes||''})
  tiktokDb.templates.push(copy);ttSave();dialog.close();notify('已复制为 '+id+'（停用状态，确认后再启用）');render()
 },
 tplToggle(d){
  const t=tiktokDb.templates.find(x=>x.id===d.key);if(!t)return notify('模板不存在')
  if(t.status!=='启用'){t.status='启用';t.updatedAt=pkDay(0);ttSave();dialog.close();notify('模板 '+t.name+' 已启用');render();return}
  ttS().editKey=t.id
  modal('停用模板 · '+esc(t.id),ttPmDlg('',
   `<div class="ttDlgNote warn">${icon('TriangleAlert',15)}<span>停用后，新建草稿 / 创建商品将无法选择该模板；已被引用的草稿与在线商品不受影响，可随时重新启用。</span></div>`+
   pkKv([['模板',esc(t.name)],['类型',esc(t.type)],['引用次数',(t.used||0)+' 次'],['草稿引用',tiktokDb.drafts.filter(x=>x.templateId===t.id).length+' 份']]),
   ttPmCancel+`<button class="primary" data-act="pfDo" data-p="${TT}" data-k="tplToggleDo">确认停用</button>`),true,'ttDlgBox tsm')
 },
 tplToggleDo(){
  const t=tiktokDb.templates.find(x=>x.id===ttS().editKey);if(!t)return notify('模板不存在')
  t.status='停用';t.updatedAt=pkDay(0);ttSave();dialog.close();notify('模板 '+t.name+' 已停用');render()
 },
 tplDel(d){
  const t=ttTplById(d.key);if(!t)return notify('模板不存在')
  const refDrafts=tiktokDb.drafts.filter(x=>x.templateId===t.id).length
  if((t.used||0)>0||refDrafts>0)return notify('该模板已被引用 '+(t.used||0)+' 次'+(refDrafts?'（草稿 '+refDrafts+' 份）':'')+'，不可删除；可改为停用，保留历史引用')
  ttS().editKey=t.id
  modal('删除模板 · '+esc(t.id),ttPmDlg('',
   `<div class="ttDlgNote warn">${icon('TriangleAlert',15)}<span>删除后不可恢复；仅未被引用的模板可删除。</span></div>`+
   pkKv([['模板',esc(t.name)],['类型',esc(t.type)],['状态',pkBadge(t.status)],['引用次数','0 次']]),
   ttPmCancel+`<button class="primary" data-act="pfDo" data-p="${TT}" data-k="tplDelDo">确认删除</button>`),true,'ttDlgBox tsm')
 },
 tplDelDo(){
  const t=tiktokDb.templates.find(x=>x.id===ttS().editKey);if(!t)return notify('模板不存在')
  if((t.used||0)>0||tiktokDb.drafts.some(x=>x.templateId===t.id))return notify('该模板已被引用，不可删除')
  tiktokDb.templates=tiktokDb.templates.filter(x=>x.id!==t.id);ttSave();dialog.close();notify('已删除模板 '+t.id);render()
 },
 tplFrom(d){
  const t=ttTplById(d.key);if(!t)return notify('模板不存在')
  if(t.type!=='商品')return notify('只有商品模板可以创建商品')
  if(t.status!=='启用')return notify('停用模板不可创建商品，请先启用')
  const shops=ttScoped();if(!shops.length)return notify('当前范围没有已授权店铺')
  ttS().editKey=t.id
  const side=ttPmSide('模板概要',pkKv([['模板',esc(t.name)+'（'+esc(t.id)+'）'],['默认类目 / 品牌',esc(t.cat||'—')+' / '+esc(t.brand||'无品牌')],['参考售价 / 库存',ttMoney(t.price)+' / '+pkNum(t.stock)],['物流模板',esc(ttTplName(t.logisticsId)||'未引用')],['定价模板',esc(ttTplName(t.pricingId)||'未引用')],['尺码表',esc(ttTplName(t.sizeId)||'未引用')]]))+
   ttPmSide('创建结果',`<p class="hintTxt">将在采集箱生成 1 份「待发布」草稿（来源：模板创建），带入默认类目 / 品牌 / 售价 / 库存与引用槽；确认后可在采集箱继续编辑并发布。</p>`)
  const main=ttPmSec('创建商品草稿','',`<div class="ttFormGrid">
   ${ttPmFld('ttTfShop','目标店铺',`<select id="ttTfShop" onchange="ttPmTplFromLive()">${shops.map(x=>`<option value="${x.i}">${esc(x.name)}</option>`).join('')}</select>`,'店铺级')}
   ${ttPmFld('ttTfName','商品名称',`<input id="ttTfName" maxlength="80" value="${esc(t.name+' · 新品')}" oninput="ttPmTplFromLive()">`,'必填')}
   ${ttPmFld('ttTfPrice','售价 (USD)',`<input id="ttTfPrice" type="number" step="0.01" min="0" value="${esc(t.price)}" oninput="ttPmTplFromLive()">`,'> 0')}
   ${ttPmFld('ttTfStock','库存',`<input id="ttTfStock" type="number" step="1" min="0" value="${esc(t.stock)}" oninput="ttPmTplFromLive()">`,'非负整数')}
   ${ttPmFld('ttTfCat','类目',`<select id="ttTfCat">${ttPmOpts(TT_CATS,t.cat||TT_CATS[0])}</select>`,`默认：${esc(t.cat||'—')}`)}
  </div><div class="ttPv" id="ttTfPv"></div>`)
  modal('根据模板创建商品 · '+esc(t.id),ttPmDlg(side,main,ttPmCancel+`<button class="primary" id="ttTfGo" data-act="pfDo" data-p="${TT}" data-k="tplFromDo">创建商品草稿</button>`),true,'ttDlgBox')
  ttPmTplFromLive()
 },
 tplFromDo(){
  const t=tiktokDb.templates.find(x=>x.id===ttS().editKey);if(!t)return notify('模板不存在')
  if(t.status!=='启用')return notify('停用模板不可创建商品，请先启用')
  if(!ttPmTplFromLive())return notify('请先修正弹窗中标红的字段')
  const shop=+ttVal('ttTfShop');if(!ttScoped().some(s=>s.i===shop))return notify('店铺不在当前授权范围')
  const info=ttTplById(t.id),id='TTD-'+(++tiktokDb.seq.draft)
  tiktokDb.drafts.unshift({id,shop,name:ttVal('ttTfName'),cat:ttVal('ttTfCat')||'未分类',brand:info.brand||'无品牌',price:Math.round(ttNum('ttTfPrice')*100)/100,stock:Math.round(ttNum('ttTfStock')),status:'待发布',failReason:'',taskId:null,source:'模板创建',templateId:t.id,logisticsId:info.logisticsId||'',pricingId:info.pricingId||'',sizeId:info.sizeId||'',updatedAt:pkDay(0)})
  t.used=(t.used||0)+1;ttSave();dialog.close();notify('已根据模板创建草稿 '+id+'（状态：待发布，已回写采集箱）');render()
 }
,
 // —— 批量操作（采集箱 / 在线商品 / 发布记录 / 模板） ——
 draftBulkDel(){
  const ids=(ttS().pick||[]).slice();if(!ids.length)return notify('请先勾选草稿')
  const rows=ids.map(id=>ttFind(tiktokDb.drafts,id)).filter(Boolean),ok=[],skip=[]
  rows.forEach(dr=>{if(!ttIn(dr.shop))return skip.push(dr.id+'（不在授权范围）');if(['发布中','已发布'].includes(dr.status))return skip.push(dr.id+'（'+dr.status+'不可删除）');ok.push(dr)})
  if(!ok.length)return notify('没有可删除的草稿：'+(skip[0]||'请检查勾选'))
  modal('批量删除 · '+ok.length+' 份草稿',`<div class="ttDlgNote warn">${icon('TriangleAlert',15)}<span>删除后草稿不可恢复，关联的发布任务记录会保留；发布中 / 已发布的草稿自动跳过。</span></div>${skip.length?`<div class="ttDlgNote warn">${icon('TriangleAlert',15)}<span>跳过 ${skip.length} 个：${esc(skip.slice(0,4).join('；'))}${skip.length>4?' 等':''}</span></div>`:''}
   <div class="wrap"><table><thead><tr><th>草稿</th><th>商品</th><th>店铺</th><th>状态</th></tr></thead><tbody>${ok.map(dr=>`<tr><td>${esc(dr.id)}</td><td>${esc(dr.name)}</td><td>${ttShopCell(dr.shop)}</td><td>${pkBadge(dr.status)}</td></tr>`).join('')}</tbody></table></div>`+
   ttActs(ttBtn('draftBulkDelDo','确认删除 '+ok.length+' 份','','primary')),true,'ttDlgBox')
 },
 draftBulkDelDo(){
  const ids=(ttS().pick||[]).slice(),del=[]
  ids.forEach(id=>{const dr=ttFind(tiktokDb.drafts,id);if(!dr||!ttIn(dr.shop)||['发布中','已发布'].includes(dr.status))return;del.push(id)})
  tiktokDb.drafts=tiktokDb.drafts.filter(d=>!del.includes(d.id));ttS().pick=[];ttSave();dialog.close();notify('已删除 '+del.length+' 份草稿');render()
 },
 draftBulkCat(){
  const ids=(ttS().pick||[]).slice();if(!ids.length)return notify('请先勾选草稿')
  const rows=ids.map(id=>ttFind(tiktokDb.drafts,id)).filter(Boolean),ok=rows.filter(dr=>ttIn(dr.shop)&&!['发布中','已发布'].includes(dr.status))
  if(!ok.length)return notify('勾选的草稿均为发布中 / 已发布，不可修改类目')
  const side=ttPmSide('批量设类目',`<p class="hintTxt">只修改所选草稿的类目，不改名称 / 价格 / 库存；发布中 / 已发布草稿自动跳过。发布失败的草稿改类目后仍需到「发布记录」重新发布。</p>`)
  const main=ttPmSec('目标类目','',`<div class="ttFormGrid">
   ${ttPmFld('ttBCCat','类目',`<select id="ttBCCat" onchange="ttPmDraftCatLive()"><option value="">请选择类目</option>${TT_CATS.map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join('')}</select>`,'必选')}
  </div><div class="ttPv" id="ttBCPv"></div>`)
  modal('批量设类目 · '+ok.length+' 份草稿',ttPmDlg(side,main,ttPmCancel+`<button class="primary" id="ttBCGo" data-act="pfDo" data-p="${TT}" data-k="draftBulkCatDo" disabled>确认修改</button>`),true,'ttDlgBox tsm')
  ttPmDraftCatLive()
 },
 draftBulkCatDo(){
  const cat=ttVal('ttBCCat');if(!cat)return notify('请选择目标类目')
  const ids=(ttS().pick||[]).slice(),ok=[]
  ids.forEach(id=>{const dr=ttFind(tiktokDb.drafts,id);if(!dr||!ttIn(dr.shop)||['发布中','已发布'].includes(dr.status))return;dr.cat=cat;dr.updatedAt=pkDay(0);ok.push(id)})
  ttS().pick=[];ttSave();dialog.close();notify('已把 '+ok.length+' 份草稿的类目设为「'+cat+'」');render()
 },
 prodBulkOn(){
  const rows=(ttS().pick||[]).map(id=>ttFind(tiktokDb.products,id)).filter(p=>p&&ttIn(p.shop))
  if(!rows.length)return notify('请先勾选商品')
  const ok=[],skip=[];rows.forEach(p=>{if(p.status==='在售')skip.push(p.name+'（已在售）');else if(p.status==='审核中')skip.push(p.name+'（审核中不可上架）');else ok.push(p)})
  if(!ok.length)return notify('没有可上架的商品：'+skip[0])
  modal('批量上架 · '+ok.length+' 个商品',`<p class="hintTxt">上架后商品状态变为「在售」，立即回写店铺；审核中 / 已在售的商品自动跳过。</p>${skip.length?`<div class="ttDlgNote warn">${icon('TriangleAlert',15)}<span>跳过 ${skip.length} 个：${esc(skip.slice(0,4).join('；'))}${skip.length>4?' 等':''}</span></div>`:''}
   <div class="wrap"><table><thead><tr><th>商品</th><th>店铺</th><th>售价</th><th>库存</th><th>当前状态</th></tr></thead><tbody>${ok.map(p=>`<tr><td>${esc(p.name)}</td><td>${ttShopCell(p.shop)}</td><td>${ttMoney(p.price)}</td><td>${pkNum(p.stock)}</td><td>${pkBadge(p.status)}</td></tr>`).join('')}</tbody></table></div>`+
   ttActs(ttBtn('prodBulkOnDo','确认上架 '+ok.length+' 个','','primary')),true,'ttDlgBox')
 },
 prodBulkOnDo(){
  const ids=(ttS().pick||[]).slice(),ok=[]
  ids.forEach(id=>{const p=ttFind(tiktokDb.products,id);if(!p||!ttIn(p.shop)||p.status!=='下架')return;p.status='在售';p.updatedAt=pkDay(0);ok.push(id)})
  ttS().pick=[];ttSave();dialog.close();notify('已上架 '+ok.length+' 个商品');render()
 },
 prodBulkOff(){
  const rows=(ttS().pick||[]).map(id=>ttFind(tiktokDb.products,id)).filter(p=>p&&ttIn(p.shop))
  if(!rows.length)return notify('请先勾选商品')
  const ok=rows.filter(p=>p.status!=='下架'),skip=rows.filter(p=>p.status==='下架').map(p=>p.name+'（已下架）')
  if(!ok.length)return notify('没有可下架的商品：'+skip[0])
  modal('批量下架 · '+ok.length+' 个商品',`<div class="ttDlgNote warn">${icon('TriangleAlert',15)}<span>下架后买家不可见、不可下单，可随时重新上架；已下架的商品自动跳过。</span></div>${skip.length?`<div class="ttDlgNote">${icon('CircleCheck',15)}<span>跳过 ${skip.length} 个：${esc(skip.slice(0,4).join('；'))}${skip.length>4?' 等':''}</span></div>`:''}
   <div class="wrap"><table><thead><tr><th>商品</th><th>店铺</th><th>售价</th><th>库存</th><th>当前状态</th></tr></thead><tbody>${ok.map(p=>`<tr><td>${esc(p.name)}</td><td>${ttShopCell(p.shop)}</td><td>${ttMoney(p.price)}</td><td>${pkNum(p.stock)}</td><td>${pkBadge(p.status)}</td></tr>`).join('')}</tbody></table></div>`+
   ttActs(ttBtn('prodBulkOffDo','确认下架 '+ok.length+' 个','','primary')),true,'ttDlgBox')
 },
 prodBulkOffDo(){
  const ids=(ttS().pick||[]).slice(),ok=[]
  ids.forEach(id=>{const p=ttFind(tiktokDb.products,id);if(!p||!ttIn(p.shop)||p.status==='下架')return;p.status='下架';p.updatedAt=pkDay(0);ok.push(id)})
  ttS().pick=[];ttSave();dialog.close();notify('已下架 '+ok.length+' 个商品');render()
 },
 taskBulkQuery(){
  const rows=(ttS().pick||[]).map(id=>ttFind(tiktokDb.tasks,id)).filter(t=>t&&ttIn(t.shop)&&t.kind==='商品')
  if(!rows.length)return notify('请先勾选商品发布任务')
  const ok=rows.filter(t=>['处理中','待核实'].includes(t.status)),skip=rows.filter(t=>!['处理中','待核实'].includes(t.status)).map(t=>t.id+'（'+t.status+'不可查询）')
  if(!ok.length)return notify('没有可查询的任务：'+skip[0])
  modal('批量查询结果 · '+ok.length+' 条',`<p class="hintTxt">按平台复核结果回写：草稿预检通过的转为「成功」并回写在线商品；草稿仍有问题或找不到草稿的转为「失败」并记录原因；只读回执，不重新提交。</p>${skip.length?`<div class="ttDlgNote warn">${icon('TriangleAlert',15)}<span>跳过 ${skip.length} 条：${esc(skip.slice(0,4).join('；'))}${skip.length>4?' 等':''}</span></div>`:''}
   <div class="wrap"><table><thead><tr><th>任务</th><th>商品</th><th>店铺</th><th>状态</th><th>草稿</th></tr></thead><tbody>${ok.map(t=>`<tr><td>${esc(t.id)}</td><td>${esc(t.name)}</td><td>${ttShopCell(t.shop)}</td><td>${pkBadge(t.status)}</td><td>${esc(t.draftId||'—')}</td></tr>`).join('')}</tbody></table></div>`+
   ttActs(ttBtn('taskBulkQueryDo','确认查询 '+ok.length+' 条','','primary')),true,'ttDlgBox')
 },
 taskBulkQueryDo(){
  const ids=(ttS().pick||[]).slice(),ok=[]
  let bad=0
  ids.forEach(id=>{const t=ttFind(tiktokDb.tasks,id);if(!t||!ttIn(t.shop)||t.kind!=='商品'||!['处理中','待核实'].includes(t.status))return
   t.checkedAt=pkDay(0)
   const dr=ttFind(tiktokDb.drafts,t.draftId),issues=dr?ttDraftIssues(dr):['未找到关联草稿']
   if(!dr||issues.length){const why='平台复核未通过：'+(dr?issues[0]:'未找到关联草稿');t.status='失败';t.failReason=why;t.errorCode='1205201';if(dr){dr.status='发布失败';dr.failReason=why;dr.updatedAt=pkDay(0)}bad++;ok.push(id);return}
   t.status='成功';t.failReason='';t.errorCode=''
   dr.status='已发布';dr.failReason='';dr.updatedAt=pkDay(0);const p=tiktokDb.products.find(x=>x.name===dr.name&&x.shop===dr.shop);if(p){p.status='在售';p.price=dr.price;p.stock=dr.stock;p.updatedAt=pkDay(0)}
   ok.push(id)})
  ttS().pick=[];ttSave();dialog.close();notify('批量查询完成：'+ok.length+' 条，成功 '+(ok.length-bad)+' 条'+(bad?'，失败 '+bad+' 条（需修正草稿）':''));render()
 },
 taskBulkRetry(){
  const rows=(ttS().pick||[]).map(id=>ttFind(tiktokDb.tasks,id)).filter(t=>t&&ttIn(t.shop)&&t.kind==='商品')
  if(!rows.length)return notify('请先勾选商品发布任务')
  const ok=[],skip=[]
  rows.forEach(t=>{
   if(t.status!=='失败')return skip.push(t.id+'（'+t.status+'不可重发）')
   const dr=ttFind(tiktokDb.drafts,t.draftId)
   if(dr&&ttDraftIssues(dr).length)return skip.push(t.id+'（草稿预检未通过：'+ttDraftIssues(dr)[0]+'）')
   ok.push(t)
  })
  if(!ok.length)return notify('没有可重新发布的任务：'+(skip[0]||'请检查勾选'))
  modal('批量重新发布 · '+ok.length+' 条',`<p class="hintTxt">仅对勾选的失败任务重新提交（同一店铺 × 商品），不重跑已成功任务；提交后状态回到「处理中」，可稍后查询结果。</p>${skip.length?`<div class="ttDlgNote warn">${icon('TriangleAlert',15)}<span>跳过 ${skip.length} 条：${esc(skip.slice(0,4).join('；'))}${skip.length>4?' 等':''}</span></div>`:''}
   <div class="wrap"><table><thead><tr><th>任务</th><th>商品</th><th>店铺</th><th>原失败原因</th></tr></thead><tbody>${ok.map(t=>`<tr><td>${esc(t.id)}</td><td>${esc(t.name)}</td><td>${ttShopCell(t.shop)}</td><td>${esc(t.failReason||t.errorCode||'—')}</td></tr>`).join('')}</tbody></table></div>`+
   ttActs(ttBtn('taskBulkRetryDo','确认重新发布 '+ok.length+' 条','','primary')),true,'ttDlgBox')
 },
 taskBulkRetryDo(){
  const ids=(ttS().pick||[]).slice(),ok=[]
  ids.forEach(id=>{const t=ttFind(tiktokDb.tasks,id);if(!t||!ttIn(t.shop)||t.kind!=='商品'||t.status!=='失败')return
   const dr=ttFind(tiktokDb.drafts,t.draftId);if(dr){if(ttDraftIssues(dr).length)return;dr.status='发布中';dr.updatedAt=pkDay(0)}
   t.status='处理中';t.failReason='';t.errorCode='';t.submittedAt=pkDay(0);t.submittedBy=ttProdNow();ok.push(id)})
  ttS().pick=[];ttSave();dialog.close();notify('已重新提交 '+ok.length+' 条发布任务');render()
 },
 tplBulkOn(){
  const ids=(ttS().pick||[]).slice();if(!ids.length)return notify('请先勾选模板')
  const ok=[]
  ids.forEach(id=>{const t=tiktokDb.templates.find(x=>x.id===id);if(!t||t.status==='启用')return;t.status='启用';t.updatedAt=pkDay(0);ok.push(id)})
  ttS().pick=[];ttSave();notify(ok.length?'已启用 '+ok.length+' 个模板':'所选模板均为启用状态');render()
 },
 tplBulkOff(){
  const ids=(ttS().pick||[]).slice();if(!ids.length)return notify('请先勾选模板')
  const rows=ids.map(id=>ttTplById(id)).filter(Boolean),ok=rows.filter(t=>t.status==='启用'),skip=rows.filter(t=>t.status!=='启用').map(t=>t.id+'（已是停用）')
  if(!ok.length)return notify('所选模板均为停用状态')
  modal('批量停用 · '+ok.length+' 个模板',`<div class="ttDlgNote warn">${icon('TriangleAlert',15)}<span>停用后，新建草稿 / 创建商品将无法选择这些模板；已被引用的草稿与在线商品不受影响，可随时重新启用。</span></div>${skip.length?`<div class="ttDlgNote">${icon('CircleCheck',15)}<span>跳过 ${skip.length} 个：${esc(skip.slice(0,5).join('；'))}</span></div>`:''}
   <div class="wrap"><table><thead><tr><th>模板</th><th>类型</th><th>引用次数</th></tr></thead><tbody>${ok.map(t=>`<tr><td>${esc(t.id)} · ${esc(t.name)}</td><td>${esc(t.type)}</td><td>${t.used||0} 次</td></tr>`).join('')}</tbody></table></div>`+
   ttActs(ttBtn('tplBulkOffDo','确认停用 '+ok.length+' 个','','primary')),true,'ttDlgBox')
 },
 tplBulkOffDo(){
  const ids=(ttS().pick||[]).slice(),ok=[]
  ids.forEach(id=>{const t=tiktokDb.templates.find(x=>x.id===id);if(!t||t.status!=='启用')return;t.status='停用';t.updatedAt=pkDay(0);ok.push(id)})
  ttS().pick=[];ttSave();dialog.close();notify('已停用 '+ok.length+' 个模板');render()
 },
 tplBulkDel(){
  const ids=(ttS().pick||[]).slice();if(!ids.length)return notify('请先勾选模板')
  const rows=ids.map(id=>ttTplById(id)).filter(Boolean),ok=[],skip=[]
  rows.forEach(t=>{if((t.used||0)>0||tiktokDb.drafts.some(x=>x.templateId===t.id))return skip.push(t.id+'（已被引用）');ok.push(t)})
  if(!ok.length)return notify('所选模板均已被引用，不可删除：'+skip[0])
  modal('批量删除 · '+ok.length+' 个模板',`<div class="ttDlgNote warn">${icon('TriangleAlert',15)}<span>删除后不可恢复；仅未被引用的模板可删除，已被引用的自动跳过（可改为停用）。</span></div>${skip.length?`<div class="ttDlgNote warn">${icon('TriangleAlert',15)}<span>跳过 ${skip.length} 个：${esc(skip.slice(0,5).join('；'))}</span></div>`:''}
   <div class="wrap"><table><thead><tr><th>模板</th><th>类型</th><th>状态</th></tr></thead><tbody>${ok.map(t=>`<tr><td>${esc(t.id)} · ${esc(t.name)}</td><td>${esc(t.type)}</td><td>${pkBadge(t.status)}</td></tr>`).join('')}</tbody></table></div>`+
   ttActs(ttBtn('tplBulkDelDo','确认删除 '+ok.length+' 个','','primary')),true,'ttDlgBox')
 },
 tplBulkDelDo(){
  const ids=(ttS().pick||[]).slice(),del=[]
  ids.forEach(id=>{const t=tiktokDb.templates.find(x=>x.id===id);if(!t||(t.used||0)>0||tiktokDb.drafts.some(x=>x.templateId===t.id))return;del.push(id)})
  tiktokDb.templates=tiktokDb.templates.filter(t=>!del.includes(t.id));ttS().pick=[];ttSave();dialog.close();notify('已删除 '+del.length+' 个模板');render()
 }
})
// 批量设类目：实时命中 / 跳过预览
function ttPmDraftCatLive(){
 const pv=document.getElementById('ttBCPv');if(!pv)return false
 const cat=ttVal('ttBCCat'),ids=(ttS().pick||[])
 const ok=[],skip=[];ids.forEach(id=>{const dr=ttFind(tiktokDb.drafts,id);if(!dr)return;(ttIn(dr.shop)&&!['发布中','已发布'].includes(dr.status)?ok:skip).push(dr)})
 pv.innerHTML=`<b>修改预览</b><span>命中 <b>${ok.length}</b> 份${skip.length?' · 跳过 <b>'+skip.length+'</b> 份（发布中 / 已发布）':''}${cat?'：类目统一改为「<b>'+esc(cat)+'</b>」':''}</span>`+
  (ok.length?`<div class="ttPvRows">${ok.slice(0,8).map(dr=>`<span class="ok">${esc(dr.id)} · ${esc(dr.name)}：${esc(dr.cat||'未分类')} → ${esc(cat||'—')}</span>`).join('')}${ok.length>8?`<span>…等 ${ok.length} 份</span>`:''}</div>`:'')
 const b=document.getElementById('ttBCGo');if(b)b.disabled=!cat||!ok.length
 return !!cat&&ok.length>0
}
// 新建草稿弹窗里切换商品模板 → 带入模板默认值
document.addEventListener('change',e=>{if(e.target&&e.target.id==='ttDTpl')ttPmDraftTplFill()})