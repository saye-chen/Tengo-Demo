const $=s=>document.querySelector(s)
const dialog=$('dialog')
// 用户按 Esc 关掉弹窗后，清除「从全球详情进入子弹窗、保存后返回详情」的上下文，避免下次无关保存误跳回旧全球详情
dialog.addEventListener('cancel',()=>{gpCtx=null})
const icon=(name,size=18)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" fill="none" aria-hidden="true">${symbols[name]}</svg>`
const link=(id,label,cls='text')=>`<button class="${cls}" data-go="${id}">${label}</button>`
const title=(name,desc,tools='')=>`<div class="between heading"><div><h1>${name}</h1><small>${desc}</small></div>${tools}</div>`
const empty=msg=>`<article class="card empty">${msg}</article>`
const status=(label,warn)=>`<span class="status ${warn?'warn':''}">${label}</span>`
const storeLabel=s=>`<div class="store"><i class="c${s.i%4}">${s.code}</i>${s.name}</div>`
const table=(head,rows)=>`<div class="wrap"><table><thead><tr>${head.map(h=>'<th>'+h+'</th>').join('')}</tr></thead><tbody>${rows.map(row=>'<tr>'+row.map(cell=>'<td>'+cell+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`
const panel=(head,rows)=>'<article class="card">'+table(head,rows)+'</article>'
const tabs=(list,active)=>`<div class="filters">${list.map(t=>`<button data-tab="${t}" class="${active===t?'active':''}">${t}</button>`).join('')}</div>`
let current,timer
function notify(msg){
 $('output').textContent=msg
 clearTimeout(timer)
 timer=setTimeout(()=>$('output').textContent='',2400)
}
function platOf(key){return platforms.find(p=>p.key===key)||platforms[0]}
let navCtx=''
function sidebar(){
 const curPlat=platOf(state.platActive)
 // 公共页只显示公共 8 项，不显示任何平台的专属菜单；平台菜单只在该平台标签下出现
 const isPub=!!current.public
 // 待办角标来自 Shopee 的 alerts，只在 Shopee 平台菜单显示
 const rem=curPlat.key==='shopee'?reminder:()=>''
 const item=r=>link(r.id,(r.public?icon(r.icon):'')+r.name+(r.public?reminder(r.name):rem(r.name)),current===r||current.detail&&r.name==='经营看板'?'nav active':'nav')
 // 公共页沿用原有分组：选品与采集 / 协作与管理 / 系统设置
 const pubNav=common.map(([g])=>`<label>${g}</label>`+routes.filter(r=>r.public&&r.group===g).map(item).join('')).join('')
 const pg=pkWorkspace(curPlat.key)?.nav()||curPlat.nav||groups
 const platNav=pg.map(([ic,g,list,first])=>{
   // Shopee 路由不带平台前缀；Ozon 等后接入平台带 <key>/ 前缀，避免与 Shopee 页面 id 冲突
   const pref=curPlat.key==='shopee'?'':curPlat.key+'/'
   const id=curPlat.live?pref+(list?g+'/'+(first||list.split(' ')[0]):g):(list?curPlat.key+'/'+g+'/'+(first||list.split(' ')[0]):curPlat.key+'/'+g)
   const open=state.open===g
   return `<div class="branch ${current.platform===curPlat.key&&current.group===g?'on':''}">${link(id,icon(ic)+g+(curPlat.key==='shopee'?reminder(g):''),'group '+(current.id===id&&!list?'active':''))}
   ${list?`<button aria-label="展开或收起${g}" data-group="${g}" aria-expanded="${open}">${icon('ChevronRight',15)}</button>`:''}</div>`+
   (open&&list?'<div class="sub">'+routes.filter(r=>r.platform===curPlat.key&&r.group===g&&!r.detail).map(item).join('')+'</div>':'')
 }).join('')
 // 切换平台 / 进出公共时侧栏回到顶部，避免沿用上一个菜单的滚动位置
 const ctx=isPub?'pub':curPlat.key
 const pos=ctx===navCtx?($('nav')?.scrollTop||0):0
 navCtx=ctx
 $('aside').innerHTML=`<div class="brand"><i><svg width="24" height="24" viewBox="0 0 24 24"><path fill="white" d="M3 4h20l-3 5H4zm6 7h6l-3 10H6z"/></svg></i>Tengo <small>跨境</small></div>
 <nav>${isPub?pubNav:`<label class="platLbl">平台<span class="platTag">${esc(curPlat.name)}</span></label>${platNav}`}</nav>${(()=>{const m=member(state.user)||members[0];return `<div class="user"><i>${m.ini}</i><div>${m.name}<small>${m.role} · 演示空间</small></div>${link('公共/工作空间',icon('Settings'))}</div>`})()}`
 $('nav').scrollTop=pos
}
// 顶部平台标签条（浏览器式）：公共固定在最左，平台标签可开 / 可关；标签区可横向滑动，＋ 固定在标签区右侧不随滚动移走
function platTabs(){
 const tabs=state.platTabs.filter(k=>platforms.some(p=>p.key===k))
 const onPub=!current.platform
 return `<button class="ptab ptabPub ${onPub?'on':''}" role="tab" aria-selected="${onPub}" data-pubtab="1" title="公共工作台：选品 / 素材 / 平台店铺 / 工作空间">${icon('LayoutGrid',13)}<span>公共</span></button>`+
  tabs.map(k=>{const p=platOf(k),on=current.platform===k;return `<div class="ptabWrap ${on?'on':''}"><button class="ptab" role="tab" aria-selected="${on}" data-plat="${k}" title="切换到 ${esc(p.name)}"><i class="platMark ${k}">${esc(p.mark)}</i><span>${esc(p.name)}</span></button><button class="ptabX" data-platclose="${k}" aria-label="关闭 ${esc(p.name)} 标签" title="关闭标签">${icon('X',11)}</button></div>`}).join('')
}
function platAdd(){
 const tabs=state.platTabs.filter(k=>platforms.some(p=>p.key===k))
 const pop=state.platOpen?`<div class="platPop" role="menu">${platforms.map(p=>{const isOpen=tabs.includes(p.key);return `<button class="platRow ${isOpen?'on':''}" role="menuitem" data-plat="${p.key}"><i class="platMark ${p.key}">${esc(p.mark)}</i><span><b>${esc(p.name)}</b><small>${esc(p.note?p.note():'')}</small></span>${isOpen?'<em>已打开</em>':icon('Plus',14)}</button>`}).join('')}</div>`:''
 return `<button class="ptabAdd" data-action="platAdd" aria-label="打开平台" aria-haspopup="menu" aria-expanded="${!!state.platOpen}" title="打开平台">${icon('Plus',14)}</button>${pop}`
}
function placePop(){const pop=document.querySelector('.platPop'),add=document.querySelector('.ptabAdd');if(!pop||!add)return;const r=add.getBoundingClientRect();pop.style.left=Math.max(8,Math.min(innerWidth-272,r.left-6))+'px';pop.style.top=(r.bottom+6)+'px'}
function drawTabs(){const el=document.querySelector('.platTabs'),add=document.querySelector('.ptabAddWrap');if(el)el.innerHTML=platTabs();if(add)add.innerHTML=platAdd();placePop()}
function select(key,label,items){
 return `<select aria-label="${label}" data-scope="${key}"><option value="">全部${label}</option>${[...new Set(items.map(s=>s[key==='shop'?'name':key]))].map(v=>`<option ${state[key]===v?'selected':''}>${v}</option>`).join('')}</select>`
}
function render(){
 sidebar()
 const isOz=pkWorkspace(current.platform)?.ownScopeTools
 const pool=pkScopePool(current)
 const owners=pool.filter(s=>!state.owner||s.owner===state.owner)
 const markets=owners.filter(s=>!state.market||s.market===state.market)
 const curPlat=platOf(current.platform)
 const hideScope=(current.platform&&!curPlat.live)||(current.public&&current.name!=='平台店铺'&&current.name!=='订单管理')
 $('header').innerHTML=`<div class="ptabRow"><div class="platTabs" role="tablist" aria-label="平台标签">${platTabs()}</div><div class="ptabAddWrap">${platAdd()}</div></div>
 <div class="hctl"><button data-action="toggle" aria-label="切换导航">${icon('PanelLeft')}</button>
 <span class="crumb">${current.public?'公共':esc(curPlat.name)}　/　${esc(current.group)}</span>
 <div class="scope">${hideScope?'':select('owner','主体',pool)+select('market','市场',owners)+select('shop','店铺',markets)+(isOz?'':scopeTools())}</div>
 <button class="search" data-action="search" aria-label="搜索菜单">${icon('Search',16)}<span>搜索菜单　⌘ K</span></button><small class="demo">演示数据</small></div>`

 placePop()
 $('#page').innerHTML=content(current)+(typeof apiDocButton==='function'?apiDocButton(current.id):'')
 document.body.classList.toggle('ovBig',!!state.ovBig&&current.id==='公共/全球概览')
 const pkChat=document.getElementById('pkChat');if(pkChat)pkChat.scrollTop=pkChat.scrollHeight
 // 表头全选 / 半选态：每个带勾选的表格按 tbody 已勾选比例设置 indeterminate
 document.querySelectorAll('#page thead input[type=checkbox]').forEach(h=>{
  const tbl=h.closest('table');if(!tbl)return
  const cbs=[...tbl.querySelectorAll('tbody input[type=checkbox]')].filter(c=>!c.disabled)
  const on=cbs.filter(c=>c.checked).length
  h.indeterminate=on>0&&on<cbs.length
 })
 if(state._qFocus){state._qFocus=false;const qi=document.querySelector('#page input[data-q]');if(qi){qi.focus();try{qi.setSelectionRange(qi.value.length,qi.value.length)}catch(_){}}}
 if(state._mallFocus){state._mallFocus=false;const mi=document.querySelector('#page input[data-mallq]');if(mi){mi.focus();try{mi.setSelectionRange(mi.value.length,mi.value.length)}catch(_){}}}
 if(state._tplFocus){state._tplFocus=false;const ti=document.querySelector('#page input[data-tplq]');if(ti){ti.focus();try{ti.setSelectionRange(ti.value.length,ti.value.length)}catch(_){}}}
 if(state._adFocus){state._adFocus=false;const ai=document.querySelector('#page input[data-adq]');if(ai){ai.focus();try{ai.setSelectionRange(ai.value.length,ai.value.length)}catch(_){}}}
 if(state._shopFocus){state._shopFocus=false;const si=document.querySelector('#page input[data-shopq]');if(si){si.focus();try{si.setSelectionRange(si.value.length,si.value.length)}catch(_){}}}
 if(state._authFocus){state._authFocus=false;const ai=document.querySelector('#page input[data-authq]');if(ai){ai.focus();try{ai.setSelectionRange(ai.value.length,ai.value.length)}catch(_){}}}
 document.title=current.name+' · Tengo'
}
function route(){
 const hash=decodeURIComponent(location.hash.slice(1))
 const mapped=legacyRoutes[hash]||hash
 const mtab=legacyTabs[mapped]
 const oztab=legacyOzonTabs[hash]
 if(oztab)state.ozMkPending=oztab
 if(mtab)state.matTab=mtab
 else if(hash!==mapped)state.matTab='library'
 current=routes.find(r=>r.id===(mtab?'公共/素材库':mapped))||routes[0]
 gpCtx=null
 state.open=current.group
 state.platOpen=false
 if(current.platform){
  if(!state.platTabs.includes(current.platform))state.platTabs.push(current.platform)
  state.platActive=current.platform
  state.platLast[current.platform]=current.id
 }else if(current.public)state.pubLast=current.id
 state.tab=current.name==='AI 自动化'?'自动化概览':(state.pendingTab||'')
 state.pendingTab=''
 if(current.id==='公共/选品市场'&&state.pendingAsk){const ask=state.pendingAsk;state.pendingAsk='';pickAsk(ask)}
 // 平台店铺页与 Shopee 页的主体口径不同（公司名 vs 蓝鲸跨境 / 木棉贸易），切换页面时清掉不匹配的范围选择
 const scopePool=pkScopePool(current)
 if(!scopePool.some(s=>(!state.owner||s.owner===state.owner)&&(!state.market||s.market===state.market)&&(!state.shop||s.name===state.shop)))state.owner=state.market=state.shop=''
 state.page=1
 if(current.id==='经营概览/营销分析')state.spRegPg=1
 // 选品商城：每次进入默认清空筛选（从全球概览「去商城找货 / 去商城看这个站」带条件进入时保留预设）；每页条数跨次保留
 if(current.id==='公共/选品商城'){
  if(state._mallPreset)state._mallPreset=false
  else{state.mallCat='';state.mallQ='';state.mallPlat='';state.mallSite='';state.mallSort='';state.mallOnlyNew=false;state.mallPicked=[];state.mallPage=1}
 }
 if(current.id!=='公共/全球概览'){state.ovBig=false;state.ovBigTab=''}
 document.body.classList.remove('mobile')
 render()
 $('nav .active')?.scrollIntoView({block:'nearest'})
 window.scrollTo(0,0)
}
function go(id){
 dialog.close()
 if(current.id===id)route()
 else location.hash=id
}
function modal(name,html,wide,cls){
 if(dialog.open)dialog.close()
 dialog.className=cls||''
 dialog.classList.toggle('wide',!!wide)
 dialog.innerHTML=`<div class="between"><h3>${name}</h3><button data-action="close" aria-label="关闭">${icon('X')}</button></div>${html}`
 dialog.showModal()
 const f=dialog.querySelector('input:not([type=hidden]):not([disabled]),select:not([disabled]),textarea:not([disabled])')
 if(f)try{f.focus({preventScroll:true})}catch(_){}
}
function openFormDlg(html){
 if(dialog.open)dialog.close()
 dialog.className='draftFormDlg'
 dialog.innerHTML=html
 dialog.showModal()
 const m=dialog.querySelector('.dfMain');if(m)m.scrollTop=0
 const f=dialog.querySelector('#dName');if(f)try{f.focus({preventScroll:true})}catch(_){}
}
function search(){
 modal('前往页面','<input autofocus placeholder="搜索功能或中心名称"><div id="results"></div>')
 const input=$('dialog input')
 input.oninput=()=>$('#results').innerHTML=routes.filter(r=>(r.group+r.name).includes(input.value.trim())).map(r=>link(r.id,r.name+'<small>'+(r.public?'公共':platOf(r.platform).name)+' / '+r.group+'</small>','result')).join('')||'未找到页面'
 input.oninput()
 input.focus()
 input.onkeydown=e=>{if(e.key==='Enter')$('#results button')?.click()}
}
function claim(id){
 const p=products[id],off=s=>db.disabled.includes(s.i)
 const existing=db.drafts.filter(d=>d.type==='global'&&d.sourceProduct===id)
 const merchants=[...new Set(stores.filter(s=>s.mode==='global').map(s=>s.merchantId))]
 const sameByMerchant={};merchants.forEach(m=>{sameByMerchant[m]=existing.filter(d=>d.merchantId===m)})
 modal('认领 · '+p.name,`<p>已升级全球商品的店铺按 merchant 归组（一个全球商品在每个站点仅可发布 1 家店铺）；未升级全球商品或本土店按普通商品草稿创建。</p>
 ${existing.length?'<h3 class="pickTitle">追加到已有全球商品草稿</h3>'+existing.map(d=>{
  const opts=eligibleTargets(d).filter(o=>!o.disabled&&!o.assigned)
  const mname=stores.find(s=>s.merchantId===d.merchantId)?.merchantName||''
  return `<div class="pickGroup"><b>${esc(d.name)} <small>${d.globalItemId||'未创建'} · ${mname} · 草稿 ${d.id}</small></b>${opts.length?opts.map(({s})=>`<label class="pick"><input type="checkbox" value="add:${d.id}:${s.i}">${storeLabel(s)}<small>${s.code} · 追加为发布目标</small></label>`).join(''):'<small class="muted">暂无可追加店铺（目标站点已占用、任务待核实或店铺待授权）</small>'}</div>`
 }).join(''):''}
 <h3 class="pickTitle">新建全球商品草稿（已升级 CNSC 的店铺 · merchant 级）</h3>
 ${merchants.map(m=>`<div class="pickGroup"><b>${stores.find(s=>s.merchantId===m).merchantName} <small>merchant ${m} · 已升级全球商品</small></b>${sameByMerchant[m].length?`<div class="dupWarn">⚠ 该商品在此 merchant 已有全球商品草稿 ${sameByMerchant[m].map(d=>d.id+'（'+(d.globalItemId||'未创建')+'）').join('、')}，建议在「追加到已有全球商品草稿」追加店铺；同一 merchant 一般只需一份全球商品。<label class="pick dupPick"><input type="checkbox" class="dupOk" value="${m}">如确需同站点第二家店，确认再新建一份全球商品</label></div>`:''}${stores.filter(s=>s.merchantId===m&&s.mode==='global').map(s=>`<label class="pick ${off(s)?'off':''}"><input type="checkbox" value="new:${m}:${s.i}" ${off(s)?'disabled':''}>${storeLabel(s)}<small>${s.code}${off(s)?' · 待授权':' · 同一 merchant 所选店铺合并为一份全球商品'}</small></label>`).join('')}</div>`).join('')}
 <h3 class="pickTitle">普通商品草稿（未升级全球商品 / 本土店 · product.add_item）</h3>
 ${stores.filter(s=>s.mode==='standard').map(s=>`<label class="pick ${off(s)?'off':''}"><input type="checkbox" value="std:${s.i}" ${off(s)?'disabled':''}>${storeLabel(s)}<small>${s.code} · ${s.type} · 未升级全球商品${off(s)?' · 待授权':''}</small></label>`).join('')}
 <div class="actions"><button class="primary" data-confirm="${id}">创建草稿</button></div><p id="hint"></p>`)
}
// —— 角色权限（软权限 · 本机演示）：管理员全部；运营不可删除 / 授权 / 财务核销；只读仅可查看与导航 ——
const roleOf=id=>(members.find(m=>m.id===(id||state.user))||members[0]).role||'只读'
const RO_ACTS=new Set(['apiDoc','shopPage','shopPs','shopClear','shopExport','shopView','shopAuthPlat','shopAuthClear','adApi','adRule','adDetail','adRoaDetail','adScope','adScopeReset','adClearF','adQClr','adShopGo','adTab','adOptimize','adPage','adPageSize','adSort','adPol','adPolExec','adPolMgSt','adPolMgPage','adPolMgClr','api','catClose','catL1','catL2','catOpen','catPick','clearFilter','clearFilters','clearPick','clearTplFilter','creGo','detail','draftHistory','draftSource','fCatL1','fCatL2','fCatOpen','fCatPick','fieldPerm','filter','finApi','finApiTab','finDownload','finExport','finGoShop','finGoStatus','finOrderDetail','finPage','finPayPage','finPayoutDetail','finReconPage','finReconSelAll','finReconSt','finStPreview','finWt','finWtPage','gTab','globalView','goPublishRecords','history','inOnline','logs','more','next','prev','page','scView','siDetail','siTab','taskDetail','tplPreview','tplCalc','tplCalcRef','tplCalcBack','tplBack','tplEditCancel','tplStep','tplStepNext','tplStepPrev','view','viewGlobalTab','viewShopItem','mktStratView','mktCampDetail','mktCampOffers','mktRegDetail','mktGoPending','mktGoTool','mktOvShop','mktView','mktPage','mktGdView','mktStatPick','mktNewAny','mktNewPick','mediaTab','mediaOpen','mediaBack','draftCancel','batchClose','batchExport','attrMs','toggleSku','formStepNext','formStepPrev','owMore','siMore','gMore','dMore','draftMore','tkChart','profitBreak','todoPage','schedPage','queuePage','rankPage','layout','week','channel','sort','nav','expand','mtab','mpage','mview','aiOut','aiKwOk','aiMode','autoRuleDetail','autoRunDetail','autoGoTab','autoGoPending','autoClearF'])
if(typeof OZON_RO_ACTS!=='undefined')OZON_RO_ACTS.forEach(a=>RO_ACTS.add(a))
if(typeof PLAT_RO_ACTS!=='undefined')PLAT_RO_ACTS.forEach(a=>RO_ACTS.add(a))
const RO_OPS=new Set(['inspect','info','rules','all','jobs','adPlan','adOpt','prodDrill','prodOnline'])
const RO_AMS=new Set(['api','back','campaignOrders','cancel','chart','day','detail','dim','drill','export','go','history','ledger','next','order','page','pending','pickShop','prev','profile','receipt','reset','scope','search','size','source','statement','tasks','trend','whole','ametric','asort'])
// 订单模块按钮统一 data-act="ord"，按 data-key 区分读写：详情 / 翻页 / 筛选 / 导出 / 总览分页切换属于只读可用的查看动作
const ORD_RO=/^(detail|prev|next|filter|reset|metric|jump|definitions|shop|logs|api|ordPg|ordExport|csv|rankPg|rankDim|clearPick)(:|$)/
const MUT_TEXT=/新建|创建|新增|添加|保存|发布|编辑|修改|删除|移除|提交|确认|撤回|取消|结束|停用|启用|上架|下架|改价|调价|批量|上传|生成|套用|转交|认领|接管|修复|重发|重试|同步|申请|报名|议价|报价|核销|提现|充值|授权|断开|转让|设为|置顶|完成|处理|跟进|指派|邀请|复制|重置|清空|刷新|重算|换绑|设为主图|开通|暂停|恢复|续投|优化|下线|上线|开始|存为|接入|加入|收藏|执行|同意|驳回|试运行|撤销/
const OPS_MUT=/(Delete|Remove|^finRecon|^ozFinRecon)/, OPS_MUT_TXT=/删除|移除|核销|同意|驳回/
document.addEventListener('click',e=>{
 const b=e.target.closest('button,[data-act],[data-op]')
 if(!b)return
 const d=b.dataset||{},act=d.act||d.op||d.studio||d.ams||'',label=((b.textContent||'')+' '+(b.getAttribute('aria-label')||'')).trim()
 const role=roleOf()
 if(role==='管理员')return
 let msg=''
 if(role==='运营'){
  if(d.auth!==undefined||SHOP_MUT_ACTS.has(act)||OPS_MUT.test(act)||((act==='adBulk'||act==='adBulkDo')&&d.key==='close')||(act==='adPolApply'&&(adPolById(d.key)||{}).act&&(adPolById(d.key).act.type==='close'))||OPS_MUT_TXT.test(label)||(act==='siBatchDo'&&/删除/.test(label))||d.action==='reset'||act==='wsReset'||act==='wsResetDo')msg='当前角色（运营）无权执行删除 / 店铺授权 / 财务核销 / 重置演示数据操作'
 }else{
  const viewOnly=RO_ACTS.has(act)||(act==='ord'&&ORD_RO.test(d.key||''))||!!d.adview||(d.op&&(Object.hasOwn(ops,d.op)||RO_OPS.has(d.op)))||d.days||d.metric||d.go||d.group||['toggle','search','close','platAdd'].includes(d.action)||(d.ams&&RO_AMS.has(d.ams))||d.tab!==undefined||d.plat!==undefined||d.platclose!==undefined||d.pubtab!==undefined||d.mattab!==undefined||d.ovbig!==undefined||d.ovbtab!==undefined||d.ovgo!==undefined||d.mallview!==undefined||d.mallask!==undefined||d.mallf!==undefined||d.mallpg!==undefined||d.mallps!==undefined||d.mallclear!==undefined||d.mallgo!==undefined||d.mallsitego!==undefined
  if(!viewOnly||d.confirm||d.mat||d.matdel||d.matdo||d.matnew||d.pick||d.ovask||d.auth!==undefined||SHOP_MUT_ACTS.has(act)||(MUT_TEXT.test(label)&&d.tab===undefined&&d.plat===undefined&&d.pubtab===undefined&&d.platclose===undefined&&d.mattab===undefined&&d.action!=='platAdd'&&!RO_ACTS.has(act)&&!(act==='ord'&&ORD_RO.test(d.key||''))&&!(d.ams&&RO_AMS.has(d.ams))))msg='当前角色（只读）仅可查看与导出，写操作已被拦截'
 }
 if(msg){e.preventDefault();e.stopPropagation();notify(msg+(label?'：'+label.split(/\s+/)[0]:''))}
},true)
document.addEventListener('click',e=>{
 if(state.platOpen&&!e.target.closest('.ptabAddWrap')){state.platOpen=false;drawTabs()}
 if(innerWidth<=850&&document.body.classList.contains('mobile')&&!e.target.closest('aside')){document.body.classList.remove('mobile');return}
 const button=e.target.closest('button')
 if(!button)return
 const d=button.dataset
 if(d.act==='creGo'){state.creKw=((document.getElementById('creKw')||{}).value||'').trim();return render()}
 if(d.ovbig!==undefined){state.ovBig=!state.ovBig;if(!state.ovBig)state.ovBigTab='';render();return}
 if(d.ovbtab!==undefined){state.ovBigTab=d.ovbtab;render();return}
 if(d.ovgo){state.ovBigTab=d.ovgo;state.ovBig=true;render();return}
 // 平台标签条：打开平台菜单 / 切平台 / 关标签 / 回公共 / 素材页内 tab
 if(d.action==='platAdd'){state.platOpen=!state.platOpen;drawTabs();return}
 if(d.plat){state.platOpen=false;const p=platOf(d.plat);if(!state.platTabs.includes(p.key))state.platTabs.push(p.key);return go(state.platLast[p.key]||p.defaultRoute)}
 if(d.platclose!==undefined){
  state.platOpen=false;const k=d.platclose;state.platTabs=state.platTabs.filter(x=>x!==k)
  if(current.platform===k){
   const nx=state.platTabs[state.platTabs.length-1]
   if(nx){state.platActive=nx;return go(state.platLast[nx]||platOf(nx).defaultRoute)}
   state.platActive=platforms[0].key;return go(state.pubLast||'公共/选品市场')
  }
  drawTabs();return
 }
 if(d.pubtab!==undefined){state.platOpen=false;return go(state.pubLast||'公共/选品市场')}
 if(d.mattab!==undefined){state.matTab=d.mattab;state.tab='';state.q='';state.page=1;return render()}
 if(d.act)return pkDispatch(d,button)
 if(d.op)return handleOps(d)
 if(d.go){if(d.go==='公共/素材库'){state.matTab='library';state.tab=''}if(d.ozv)state.ozOvNext=d.ozv;return go(d.go)}
 if(d.group){
   state.open=state.open===d.group?'':d.group
   sidebar()
   $('nav .sub')?.scrollIntoView({block:'nearest'})
   return
 }
 if(d.action==='toggle')return document.body.classList.toggle(innerWidth<=850?'mobile':'collapsed')
 if(d.action==='search')return search()
 if(d.action==='close'){gpCtx=null;return dialog.close()}
 if(d.claim)return claim(+d.claim)
 if(d.ozclaim!==undefined){if(typeof ozClaim==='function')return ozClaim(+d.ozclaim);return}
 if(d.confirm){
   // 只取店铺目标勾选框（add:/new:/std:），排除 dupOk「确认再新建一份」等辅助勾选框，避免 value 被误当成店铺解析
   const picks=[...dialog.querySelectorAll('input[type=checkbox]:checked')].filter(el=>/^(add|new|std):/.test(el.value))
   if(!picks.length)return $('#hint').textContent='请选择至少一个目标店铺。'
   const pid=+d.confirm,p=products[pid],cat=catLeafByKeyword(p.category)
   let added=0,created=0,skipped=0
   const newByMerchant={},stdByIdx={},dupWarn={}
   picks.forEach(el=>{
    const [kind,a,b]=el.value.split(':')
    if(kind==='add'){
     const dr=getDraft(a),s=stores[+b]
     if(!dr)return
     dr.targets=dr.targets||[]
     dr.targets.push({shopIdx:s.i,shopRegion:s.code,taskId:null,status:'待发布',itemId:null,failReason:'',fromClaim:true})
     dr.updatedAt=nowStr();added++
     log(s.i,'认领追加店铺 · '+dr.name+' → '+s.name,{draftId:dr.id})
    }else if(kind==='std'){stdByIdx[+a]=1}
    else{(newByMerchant[a]=newByMerchant[a]||[]).push(stores[+b])}
   })
   // 认领去重：同一 sourceProduct + merchant 已有全球商品草稿时，新建前需显式确认（推荐改为追加店铺）
   Object.keys(newByMerchant).forEach(m=>{
    const has=db.drafts.some(x=>x.type==='global'&&x.sourceProduct===pid&&x.merchantId===m)
    if(has&&!(dialog.querySelector('.dupOk[value="'+m+'"]')||{}).checked)dupWarn[m]=1
   })
   if(Object.keys(dupWarn).length){
    const existingTxt=Object.keys(dupWarn).map(m=>m+'（'+db.drafts.filter(x=>x.type==='global'&&x.sourceProduct===pid&&x.merchantId===m).map(x=>x.id).join('、')+'）').join('；')
    return $('#hint').textContent='merchant '+existingTxt+' 已有该商品的全球商品草稿：请在上方「追加到已有全球商品草稿」追加店铺，或勾选「确认再新建一份全球商品」。'
   }
   Object.entries(newByMerchant).forEach(([m,list])=>{
    const seen=new Set(),targets=[]
    list.forEach(s=>{if(seen.has(s.code)){skipped++;return}seen.add(s.code);targets.push({shopIdx:s.i,shopRegion:s.code,taskId:null,status:'待发布',itemId:null,failReason:''})})
    const nd={id:'D'+String(++db.seq.draft),claimedBy:state.user,claimedAt:nowStr(),assignee:state.user,type:'global',owner:stores.find(s=>s.merchantId===m).owner,merchantId:m,sourceProduct:pid,source:{type:'公共采集',platform:p.platform||'',url:p.sourceUrl||'',productId:pid,cost:p.cost,collectedAt:nowStr()},globalItemId:null,name:p.name,categoryId:cat?.id||null,categoryName:cat?.path||'',brand:'',description:'',attributes:{},images:p.cover?[p.cover]:[],tier:[],models:[{globalModelId:null,label:'默认',tiers:[],sku:'',price:p.gprice,stock:0,cost:p.cost}],weight:.3,dim:{l:10,w:10,h:10},daysToShip:2,condition:'NEW',targets,createdAt:nowStr(),updatedAt:nowStr()}
    db.drafts.push(nd)
    log(targets[0]?.shopIdx??stores.findIndex(s=>s.merchantId===m),'认领创建全球商品草稿 '+nd.id+' · '+nd.name,{draftId:nd.id})
    created++
   })
   Object.keys(stdByIdx).forEach(k=>{
    const s=stores[+k]
    const nd={id:'D'+String(++db.seq.draft),claimedBy:state.user,claimedAt:nowStr(),assignee:state.user,type:'standard',owner:s.owner,merchantId:null,sourceProduct:pid,source:{type:'公共采集',platform:p.platform||'',url:p.sourceUrl||'',productId:pid,cost:p.cost,collectedAt:nowStr()},globalItemId:null,shopIdx:s.i,name:p.name,categoryId:cat?.id||null,categoryName:cat?.path||'',brand:'',description:'',attributes:{},images:p.cover?[p.cover]:[],tier:[],models:[{globalModelId:null,label:'默认',tiers:[],sku:'',price:p.gprice,stock:0,cost:p.cost}],weight:.3,dim:{l:10,w:10,h:10},daysToShip:2,condition:'NEW',targets:[],createdAt:nowStr(),updatedAt:nowStr()}
    db.drafts.push(nd)
    log(s.i,'认领创建普通商品草稿 '+nd.id+'（product.add_item） · '+nd.name,{draftId:nd.id})
    created++
   })
   save()
   const chosen=stores.filter(s=>s.mode==='standard'?stdByIdx[s.i]:picks.some(el=>el.value.endsWith(':'+s.i)))
   if(chosen.some(s=>!scoped().includes(s)))state.owner=state.market=state.shop=''
   notify('草稿已更新：新建 '+created+' 份，追加 '+added+' 个店铺'+(skipped?'，跳过同站点重复 '+skipped+' 个':''))
   return go('商品管理/采集箱')
 }
 if(d.ask!==undefined){const ta=document.getElementById('pkInput');if(ta){ta.value=d.ask;ta.focus()}return}
 if(d.ovask){state.pendingAsk=d.ovask;return go('公共/选品市场')}
 // 选品商城：全球概览带条件进入 / 详情 / 筛选 / 分页 / 批量加入
 if(d.mallgo!==undefined){state.mallCat=d.mallgo;state.mallPage=1;state._mallPreset=true;return go('公共/选品商城')}
 if(d.mallsitego!==undefined){state.mallSite=d.mallsitego;state.mallPage=1;state._mallPreset=true;return go('公共/选品商城')}
 if(d.mallview!==undefined)return mallDetail(+d.mallview)
 if(d.mallask!==undefined){const p=products[+d.mallask];dialog.close();if(p){state.pendingAsk=p.category+' 采购价 ≤ ¥'+p.cost;return go('公共/选品市场')}return}
 if(d.mallf!==undefined){
  if(d.mallf==='clear'){state.mallCat='';state.mallQ='';state.mallPlat='';state.mallSite='';state.mallSort='';state.mallOnlyNew=false;state.mallPicked=[]}
  else state.mallCat=state.mallCat===d.mallf?'':d.mallf
  state.mallPage=1;return render()
 }
 if(d.mallpg!==undefined){state.mallPage=Math.max(1,+d.mallpg||1);return render()}
 if(d.mallps!==undefined){state.mallPs=+d.mallps||12;state.mallPage=1;return render()}
 if(d.mallclear!==undefined){state.mallPicked=[];return render()}
 if(d.malladdone!==undefined){
  const pi=+d.malladdone,p=products[pi]
  if(p&&matAdd(pi,'商城选中','选品商城 · '+p.name))notify('已加入素材库（来源：商城选中）');else notify('该货源已在素材库中')
  dialog.close();return render()
 }
 if(d.malladd!==undefined){
  const ids=(state.mallPicked||[]).slice();let ok=0,skip=0
  ids.forEach(pi=>{const p=products[pi];if(!p)return;if(matAdd(pi,'商城选中','选品商城 · '+p.name))ok++;else skip++})
  state.mallPicked=[];save();notify('已加入素材库 '+ok+' 款'+(skip?'，跳过已在库 '+skip+' 款':''));return render()
 }
 if(d.pick){
  if(d.pick==='clear'){db.pickAi={msgs:[]};save();return render()}
  if(d.pick==='send'){
   const ta=document.getElementById('pkInput'),text=((ta&&ta.value)||'').trim()
   if(!text){notify('先说说你想选什么品，例如：马来站 降噪耳机 采购价 ≤ ¥70');return}
   pickAsk(text);return render()
  }
 }
 if(d.mat){
  const [pi,src]=String(d.mat).split(':'),p=products[+pi]
  if(!p)return
  if(matAdd(+pi,src,d.note||''))notify('已加入素材库（来源：'+src+'）')
  else notify('该货源已在素材库中')
  return render()
 }
 if(d.matdel){
  const pi=+d.matdel,p=products[pi]
  db.materials=(db.materials||[]).filter(m=>m.pi!==pi);save()
  if(p)log(-1,'从素材库移除 · '+p.name)
  notify('已从素材库移除');return render()
 }
 if(d.matnew)return matNewModal()
 if(d.matdo){
  const pi=+document.getElementById('matProd').value,note=(document.getElementById('matNote').value||'').trim()
  matAdd(pi,'采集',note||'货源页模拟采集')
  dialog.close();notify('已采集并进入素材库');return render()
 }
 if(d.matmake){state.crePi=+d.matmake;state.tab='';state.creSite='';state.creKw='';state.matTab='create';dialog.close();if(current.id==='公共/素材库')return render();return go('公共/素材库')}
 if(d.crsel){state.crePi=+d.crsel;return render()}
 if(d.auth!==undefined)return shopAuthStart(+d.auth)
 if('tab' in d){if(state.tab!==d.tab&&current.id==='商品管理/在线商品'){siPicked.clear();gpPicked.clear()}state.tab=d.tab;state.page=1}
 if(d.days)state.days=+d.days
 if('metric' in d)state.metric=d.metric
 render()
})
// 搜索框：输入即筛选（防抖 180ms），重绘后把焦点与光标还回搜索框，避免“敲字没反应/一筛选就失焦”
let qTimer=null,qComposing=false
document.addEventListener('compositionstart',e=>{if(e.target.matches&&e.target.matches('input[data-q]'))qComposing=true})
document.addEventListener('compositionend',e=>{if(!e.target.matches||!e.target.matches('input[data-q]'))return;qComposing=false;clearTimeout(qTimer);const v=e.target.value;qTimer=setTimeout(()=>{state.q=v;state.page=1;state._qFocus=true;render()},60)})
document.addEventListener('input',e=>{
 if(!e.target.matches||!e.target.matches('input[data-q]')||qComposing||e.isComposing)return
 const v=e.target.value;clearTimeout(qTimer)
 qTimer=setTimeout(()=>{if(state.q===v)return;state.q=v;state.page=1;state._qFocus=true;render()},180)
})
// 选品商城搜索：与 data-q 同款防抖 / 输入法组合处理，但写入独立的 state.mallQ（不与素材库的 state.q 串）
let mqTimer=null,mqComposing=false
document.addEventListener('compositionstart',e=>{if(e.target.matches&&e.target.matches('input[data-mallq]'))mqComposing=true})
document.addEventListener('compositionend',e=>{if(!e.target.matches||!e.target.matches('input[data-mallq]'))return;mqComposing=false;clearTimeout(mqTimer);const v=e.target.value;mqTimer=setTimeout(()=>{state.mallQ=v;state.mallPage=1;state._mallFocus=true;render()},60)})
document.addEventListener('input',e=>{
 if(!e.target.matches||!e.target.matches('input[data-mallq]')||mqComposing||e.isComposing)return
 const v=e.target.value;clearTimeout(mqTimer)
 mqTimer=setTimeout(()=>{if((state.mallQ||'')===v)return;state.mallQ=v;state.mallPage=1;state._mallFocus=true;render()},180)
})
// 平台店铺搜索：与选品商城同款防抖 / 输入法组合处理，写入独立的 state.shopQ（不与素材库的 state.q 串）
let sqTimer=null,sqComposing=false
document.addEventListener('compositionstart',e=>{if(e.target.matches&&e.target.matches('input[data-shopq]'))sqComposing=true})
document.addEventListener('compositionend',e=>{if(!e.target.matches||!e.target.matches('input[data-shopq]'))return;sqComposing=false;clearTimeout(sqTimer);const v=e.target.value;sqTimer=setTimeout(()=>{state.shopQ=v;state.page=1;state._shopFocus=true;render()},60)})
document.addEventListener('input',e=>{
 if(!e.target.matches||!e.target.matches('input[data-shopq]')||sqComposing||e.isComposing)return
 const v=e.target.value;clearTimeout(sqTimer)
 sqTimer=setTimeout(()=>{if((state.shopQ||'')===v)return;state.shopQ=v;state.page=1;state._shopFocus=true;render()},180)
})
// 授权管理搜索：与平台店铺搜索同样防抖 / 输入法组合处理，写入独立的 state.authQ
let aqTimer=null,aqComposing=false
document.addEventListener('compositionstart',e=>{if(e.target.matches&&e.target.matches('input[data-authq]'))aqComposing=true})
document.addEventListener('compositionend',e=>{if(!e.target.matches||!e.target.matches('input[data-authq]'))return;aqComposing=false;clearTimeout(aqTimer);const v=e.target.value;aqTimer=setTimeout(()=>{state.authQ=v;state._authFocus=true;render()},60)})
document.addEventListener('input',e=>{
 if(!e.target.matches||!e.target.matches('input[data-authq]')||aqComposing||e.isComposing)return
 const v=e.target.value;clearTimeout(aqTimer)
 aqTimer=setTimeout(()=>{if((state.authQ||'')===v)return;state.authQ=v;state._authFocus=true;render()},180)
})
// 模板管理：搜索（独立于采集箱的 state.q）与定价模板试算
document.addEventListener('input',e=>{
 const el=e.target;if(!el.dataset)return
 if(el.id==='calcCost'){const t=db.templates.find(x=>x.id===el.dataset.calc),out=$('#calcOut');if(t&&out)out.innerHTML=pricingCalcHTML(t,el.value);return}
 if(el.dataset.tplq!==undefined){const v=el.value;clearTimeout(qTimer);qTimer=setTimeout(()=>{if((state.fTplQ||'')===v)return;state.fTplQ=v;state._tplFocus=true;render()},180)}
})
document.addEventListener('change',e=>{
 if(e.target.id==='fileInput')return handleUpload(e.target.files)
 // 选品商城：勾选对比 / 平台 / 站点视角 / 排序 / 只看未入库（筛选属于查看动作，只读可用；勾选对比会改变批量选中集，只读拦截）
 const md=e.target.dataset||{}
 if(md.mallsel!==undefined){
  if(roleOf()==='只读'){e.target.checked=!e.target.checked;notify('当前角色（只读）仅可查看与导出，写操作已被拦截：对比勾选');return}
  const pi=+md.mallsel;state.mallPicked=Array.isArray(state.mallPicked)?state.mallPicked:[]
  if(e.target.checked){if(!state.mallPicked.includes(pi))state.mallPicked.push(pi)}else state.mallPicked=state.mallPicked.filter(x=>x!==pi)
  return render()
 }
 if(md.mallplat!==undefined){state.mallPlat=e.target.value;state.mallPage=1;return render()}
 if(md.mallsite!==undefined){state.mallSite=e.target.value;state.mallPage=1;return render()}
 if(md.mallsort!==undefined){state.mallSort=e.target.value;state.mallPage=1;return render()}
 if(md.mallonlynew!==undefined){state.mallOnlyNew=e.target.checked;state.mallPage=1;return render()}
 const pick=e.target.dataset.pick
 if(pick){if(e.target.checked)picked.add(pick);else picked.delete(pick);return render()}
 if(e.target.dataset.pickall){currentPageDraftIds.forEach(id=>e.target.checked?picked.add(id):picked.delete(id));return render()}
 // 在线商品 · 店铺商品：表头全选直接写 siPicked（当前可见列表），不再依赖行 DOM 的 checked
 if(e.target.dataset.sipickall){const on=e.target.checked;siPageKeys.forEach(k=>on?siPicked.add(k):siPicked.delete(k));return render()}
 // 在线商品 · 全球商品
 if(e.target.dataset.gpick){const k=e.target.dataset.gpick;if(e.target.checked)gpPicked.add(k);else gpPicked.delete(k);return render()}
 if(e.target.dataset.gpickall){const on=e.target.checked;gpPageIds.forEach(id=>on?gpPicked.add(id):gpPicked.delete(id));return render()}
 // 发布记录
 if(e.target.dataset.tpick){const k=e.target.dataset.tpick;if(e.target.checked)taskPicked.add(k);else taskPicked.delete(k);return render()}
 if(e.target.dataset.tpickall){const on=e.target.checked;taskPageIds.forEach(id=>on?taskPicked.add(id):taskPicked.delete(id));return render()}
 // 模板管理（本地模板）
 if(e.target.dataset.tplpick){const k=e.target.dataset.tplpick;if(e.target.checked)tplPicked.add(k);else tplPicked.delete(k);return render()}
 if(e.target.dataset.tplpickall){const on=e.target.checked;tplPageIds.forEach(id=>on?tplPicked.add(id):tplPicked.delete(id));return render()}
 if(e.target.dataset.catlvl){catCascade(e.target);return}
 if(e.target.dataset.recat){readDraftForm();return openDraftForm()}
 if(e.target.classList&&e.target.classList.contains('attrInput')&&e.target.dataset.attrId&&editing&&(categoryAttrs[editing.categoryId]||[]).some(a=>a.dep&&a.dep.id===+e.target.dataset.attrId)){readDraftForm();return openDraftForm()}
 if(e.target.classList&&e.target.classList.contains('attrInput')&&e.target.dataset.allowOther){const ot=dialog.querySelector('.attrOther[data-other-for="'+e.target.dataset.attrId+'"]');if(ot){ot.hidden=e.target.value!=='其他';if(!ot.hidden)ot.focus()}}
 if(e.target.classList&&e.target.classList.contains('swIn')){const t=e.target.parentElement&&e.target.parentElement.querySelector('.swTxt');if(t)t.textContent=e.target.checked?'是':'否'}
 if(e.target.id==='bpMode'){const u=$('#bpUnit');if(u)u.textContent=e.target.value==='set'?'CNY':'%';return}
 if(e.target.name==='mainImg'){const cb=dialog.querySelector(`input[name=img][value="${e.target.value}"]`);if(cb)cb.checked=true}
 if(e.target.name==='img'&&!e.target.checked){const r=dialog.querySelector(`input[name=mainImg][value="${e.target.value}"]`);if(r)r.checked=false}
 if(e.target.dataset.puball){dialog.querySelectorAll('input[name=pubShop]:not(:disabled)').forEach(el=>el.checked=e.target.checked);return}
 const sp=e.target.dataset.sipick
 if(sp){if(e.target.checked)siPicked.add(sp);else siPicked.delete(sp);return render()}
 const fkey=e.target.dataset.filter
 if(fkey){state[fkey]=e.target.value;state.page=1;return render()}
 if(e.target.id==='shopPlatform'){if(e.target.value==='Shopee'){return shopeeNewAuth()}return}
 if(e.target.dataset.cresite!==undefined){state.creSite=e.target.value;return render()}
 if(e.target.dataset.q!==undefined){const v=e.target.value;if(state.q===v)return;state.q=v;state.page=1;state._qFocus=true;return render()}
 const key=e.target.dataset.scope
 if(!key)return
 state[key]=e.target.value
 if(key==='user'){try{localStorage.setItem('tengo.user',state.user)}catch(_){}picked.clear();siPicked.clear();gpPicked.clear();taskPicked.clear();tplPicked.clear()}
 if(key==='owner')state.market=''
 if(['owner','market'].includes(key))state.shop=''
 if(key==='days')state.days=+state.days
 render()
})

function handleUpload(files){
 const list=[...files||[]]
 if(!list.length||!editing)return
 if(mediaPick&&mediaPick.target==='video'){
  const f=list[0],size=(f.size/1048576).toFixed(1)+'MB'
  if(f.size>30*1048576){notify('视频文件超过 30MB，请压缩后再上传（本地视频仅作演示，官方发布需另走视频上传接口）');return}
  const finish=dur=>{editing.video={id:'local_'+Date.now(),name:f.name,lib:'本地上传',dur,size};openDraftForm();notify('已添加本地视频：'+f.name+(dur?' · '+dur+'s':'')+' · '+size)}
  try{const url=URL.createObjectURL(f),v=document.createElement('video');v.preload='metadata';v.onloadedmetadata=()=>finish(Math.round(v.duration)||0);v.onerror=()=>finish(0);v.src=url}catch(_){finish(0)}
  return
 }
 let left=list.length
 const done=()=>{if(--left<=0){openDraftForm();notify('已添加 '+list.length+' 张本地图片')}}
 list.forEach(f=>{
  if((editing.images||[]).length>=9){done();return}
  if(f.size>10*1048576){notify('图片「'+f.name+'」超过 10MB，已跳过（支持 JPG/PNG/WEBP，单张 ≤10MB）');done();return}
  const push=src=>editing.images.push({id:'local_'+Date.now()+'_'+Math.random().toString(36).slice(2,6),name:f.name.replace(/\.[^.]+$/,''),lib:'本地上传',src})
  const fr=new FileReader()
  fr.onload=()=>{
   const img=new Image()
   img.onload=()=>{
    try{const c=document.createElement('canvas'),k=Math.min(1,480/Math.max(img.width,img.height));c.width=Math.max(1,Math.round(img.width*k));c.height=Math.max(1,Math.round(img.height*k));c.getContext('2d').drawImage(img,0,0,c.width,c.height);push(c.toDataURL('image/jpeg',.72))}catch(_){push()}
    done()
   }
   img.onerror=()=>{push();done()}
   img.src=fr.result
  }
  fr.onerror=()=>{push();done()}
  fr.readAsDataURL(f)
 })
}
document.addEventListener('input',e=>{const c=e.target.dataset.count;if(!c)return;const t=dialog.querySelector('[data-cnt="'+c+'"]');if(t)t.textContent=e.target.value.length})
document.addEventListener('keydown',e=>{
 if(e.target.classList&&e.target.classList.contains('tierOptInput')&&e.key==='Enter'){e.preventDefault();const b=e.target.parentElement&&e.target.parentElement.querySelector('.valAdd');if(b)b.click()}
 // 选品对话 / 素材创作：回车提交（Shift+Enter 换行）
 if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&e.target.id==='pkInput'){e.preventDefault();const b=document.querySelector('[data-pick="send"]');if(b)b.click()}
 if(e.key==='Enter'&&!e.isComposing&&e.target.id==='creKw'){e.preventDefault();const b=document.querySelector('[data-act="creGo"]');if(b)b.click()}
})
document.addEventListener('keydown',e=>{
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();search()}
 if(e.key==='Escape'){document.body.classList.remove('mobile');if(state.ovBig&&!dialog.open){state.ovBig=false;state.ovBigTab='';render()}}
})
// 平台标签条：滚轮映射为横向滚动 + 按住拖动滑动（类似浏览器标签条）；拖动后松开不触发标签点击
document.addEventListener('wheel',e=>{const t=e.target.closest&&e.target.closest('.platTabs');if(!t||Math.abs(e.deltaY)<=Math.abs(e.deltaX))return;t.scrollLeft+=e.deltaY;e.preventDefault()},{passive:false})
let tabDrag=null,tabMoved=false
document.addEventListener('pointerdown',e=>{const t=e.target.closest&&e.target.closest('.platTabs');if(!t||e.button!==0)return;tabDrag={t,x:e.clientX,sl:t.scrollLeft};tabMoved=false})
document.addEventListener('pointermove',e=>{if(!tabDrag||tabMoved&&!e.buttons)return;const dx=e.clientX-tabDrag.x;if(Math.abs(dx)>6){if(!tabMoved){tabDrag.t.classList.add('dragging');document.body.classList.add('tabDragging')}tabMoved=true;tabDrag.t.scrollLeft=tabDrag.sl-dx}})
const endTabDrag=()=>{if(!tabDrag)return;tabDrag.t.classList.remove('dragging');document.body.classList.remove('tabDragging');tabDrag=null}
document.addEventListener('pointerup',endTabDrag)
document.addEventListener('pointercancel',endTabDrag)
document.addEventListener('click',e=>{if(!tabMoved)return;tabMoved=false;e.preventDefault();e.stopPropagation()},true)
window.addEventListener('hashchange',route)
route()
