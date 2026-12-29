// Ozon · 订单与履约（履约总览 / 货件列表 / 发货交接 / 退货管理）
function ozOrderPage(name){
 const shops=ozScoped()
 if(!shops.length)return title('Ozon · '+name,'当前范围无已授权店铺')+empty('请调整顶部范围')
 const content=name==='履约总览'?ozFulOverview():name==='货件列表'?ozPostingList():name==='发货交接'?ozShippingDesk():ozReturnPage()
 return '<section class="ozFul">'+content+'</section>'
}
function ozOrderGrid(headers,rows){
 return '<div class="ozFulGrid">'+table(headers,rows.map(row=>row.map((cell,i)=>`<span class="ozFulKey">${!headers[i]||String(headers[i]).startsWith('<')?'':esc(headers[i])}</span><div>${cell}</div>`)))+'</div>'
}
function ozOrderMetrics(items){
 return '<div class="ozFulMetrics">'+items.map(([label,value,caption],i)=>`<div><i>${icon(['Box','ListChecks','PackageCheck','Clock'][i],18)}</i><div><small>${esc(label)}</small><strong>${esc(value)}</strong><small>${esc(caption||'')}</small></div></div>`).join('')+'</div>'
}
const ozFulReset=()=>btn('清除筛选','ozFulReset')
const ozFulPosting=r=>ozPostingVisible().find(p=>p.shop===r.shop&&p.no===r.posting)
// 多店铺：列表页按店铺 chips 过滤（顶部范围选单店时只剩一家，不显示 chips）
function ozFulShopChips(list){
 const shops=ozScoped();if(shops.length<2)return ''
 const cur=state.ozFShop||''
 return ozChip('ozFShop','','全部店铺',cur)+shops.map(s=>ozChip('ozFShop',String(s.i),esc(s.name)+' '+list.filter(x=>x.shop===s.i).length,cur)).join('')
}
// 批量处理：货件 / 退货勾选框（只读角色不渲染；勾选状态按 state.ozOrdPick / ozRetPick 保存）
const ozOrdPickList=()=>state.ozOrdPick||[],ozRetPickList=()=>state.ozRetPick||[]
const ozOrdCk=no=>`<input type="checkbox" data-act="ozOrdPick" data-key="${esc(no)}" ${ozOrdPickList().includes(no)?'checked':''} aria-label="选择货件 ${esc(no)}">`
const ozOrdCkAll=on=>`<input type="checkbox" data-act="ozOrdPickAll" ${on?'checked':''} aria-label="全选当前页">`
const ozRetCk=id=>`<input type="checkbox" data-act="ozRetPick" data-key="${esc(id)}" ${ozRetPickList().includes(id)?'checked':''} aria-label="选择退货 ${esc(id)}">`
const ozRetCkAll=on=>`<input type="checkbox" data-act="ozRetPickAll" ${on?'checked':''} aria-label="全选当前页">`
const ozPickClear=act=>`<button class="bulkBtn" data-act="${act}">清空选择</button>`
// 发货交接两张表各自分页（页次 / 每页条数按 key 独立存 state，互不影响）
function ozFulPage(list,key,size=10){
 const sz=+state['ozFpgN_'+key]||size
 const pages=Math.max(1,Math.ceil(list.length/sz)),pg=Math.min(Math.max(1,+state['ozFpg_'+key]||1),pages)
 return {key,pg,pages,total:list.length,rows:list.slice((pg-1)*sz,pg*sz),size:sz}
}
function ozFulPager(r){
 if(r.pages<=1)return ''
 const opts=[10,20,50].map(n=>`<option value="${n}" ${r.size===n?'selected':''}>${n}</option>`).join('')
 return `<div class="pager"><small>共 ${r.total} 条 · 每页 <select data-ozfps="${r.key}" aria-label="每页条数">${opts}</select> 条 · 第 ${r.pg} / ${r.pages} 页</small><button type="button" class="text" data-act="ozFulPg" data-pg="${r.key}" data-key="${r.pg-1}" ${r.pg<=1?'disabled':''}>上一页</button><button type="button" class="text" data-act="ozFulPg" data-pg="${r.key}" data-key="${r.pg+1}" ${r.pg>=r.pages?'disabled':''}>下一页</button></div>`
}
function ozFulPick(){
 const groups=new Map()
 for(const p of ozJobs().filter(p=>p.status==='awaiting_packaging'&&ozSellerJob(p))){
  for(const item of p.items){
   const id=JSON.stringify([p.shop,p.scheme,item.offerId])
   if(!groups.has(id))groups.set(id,{shop:p.shop,scheme:p.scheme,item,qty:0,postings:[]})
   const row=groups.get(id)
   row.qty+=item.qty
   row.postings.push(esc(p.no)+' × '+esc(item.qty)+(ozNeedsMark(p)?' · 待标记':''))
  }
 }
 if(!groups.size)return notify('当前范围无待组装货件')
 const rows=[...groups.values()].map(g=>[ozShopCell(g.shop),esc(g.scheme),esc(g.item.name)+'<br>'+esc(g.item.offerId),'<b>'+esc(g.qty)+'</b>',g.postings.join('<br>')])
 modal('拣货清单 · '+rows.length+' 组','<p class="muted">按店铺、履约模式和货号汇总。待标记商品可拣货，补齐标记后才能打包。</p>'+ozOrderGrid(['店铺','模式','商品 / 货号','数量','分配至货件'],rows),true)
}
const ozPostingVisible=()=>ozDb.postings.filter(p=>ozInScope(p.shop))
const OZ_SCHEMES=['FBS','rFBS','FBO','FBP']
function ozPostingList(){
 const st=state.ozSt||'', sch=state.ozSch||'', f=state.ozOrdF||'', sort=state.ozOrdSort||'time'
 const scoped=ozPostingVisible(),canPick=roleOf()!=='只读'
 const base=ozJobs()
 const list=base.filter(p=>!f||(f==='overdue'?p.overdue:f==='fault'?p.sellerFault:f==='active'?ozSellerJob(p):f==='valid'?p.status!=='cancelled':true))
 const sorts={urgent:(a,b)=>Number(ozSellerJob(b))-Number(ozSellerJob(a))||ozUrgency(a)-ozUrgency(b),time:(a,b)=>String(b.created).localeCompare(String(a.created)),amount:(a,b)=>ozPostingAmount(b)-ozPostingAmount(a)}
 const sorted=list.filter(p=>!st||p.status===st).sort(sorts[sort]||sorts.time)
 const pg=ozPage(sorted,10)
 state.ozOrdPageIds=pg.rows.map(p=>p.no)
 const picked=ozOrdPickList().filter(no=>sorted.some(p=>p.no===no));state.ozOrdPick=picked
 const cnt=s=>list.filter(p=>p.status===s).length
 const chips=[['','全部 '+list.length],['awaiting_packaging','待组装 '+cnt('awaiting_packaging')],['awaiting_deliver','待交运 '+cnt('awaiting_deliver')],['awaiting_approve','待审核 '+cnt('awaiting_approve')],['delivering','配送中 '+cnt('delivering')],['delivered','已送达 '+cnt('delivered')],['cancelled','已取消 '+cnt('cancelled')],['returned','已退货 '+cnt('returned')]]
 const flags=[['','全部标记'],['valid','有效订单'],['active','待处理'],['overdue','逾期'],['fault','卖家责任']]
 const head=[...(canPick?[ozOrdCkAll(pg.rows.length&&pg.rows.every(p=>picked.includes(p.no)))]:[]),'货件 / 店铺','模式 / 状态','商品 / 货号','金额','创建 / 时效','物流 / 原因','操作']
 const rows=pg.rows.map(p=>{
  const no=esc(p.no)
  const items=p.items.map(i=>`${esc(i.name)} × ${esc(i.qty)}<br><small>${esc(i.offerId)} ${esc(ozVariantTxt(ozP(p.shop+"|"+i.offerId)||{}))}</small>`).join('<br>')
  const related=ozDb.returns.filter(r=>r.shop===p.shop&&r.posting===p.no)
  const actions=(ozSellerJob(p)?btn('去履约','ozFulGo',no):'')+related.map(r=>`<button class="text" data-act="ozDetail" data-kind="return" data-key="${esc(r.id)}">退货详情</button>`).join('')
  return [...(canPick?[ozOrdCk(p.no)]:[]),
   `<button class="text" data-act="ozDetail" data-kind="posting" data-key="${no}">${no}</button>${ozShopCell(p.shop)}`,
   ozTag(p.scheme,'info')+' '+ozBadge(OZ_STATUS[p.status])+(p.sellerFault?'<br>'+ozTag('卖家责任','bad'):''),
   items,'<b>'+ozMoney(ozPostingAmount(p))+'</b>',esc(p.created)+'<br>'+(p.overdue?ozTag(p.shipBy,'bad'):esc(p.shipBy||'—')),
   [p.tracking,p.act,p.cancelReason].filter(Boolean).map(x=>esc(x)).join('<br>')||'—',actions||`<button class="text" data-act="ozDetail" data-kind="posting" data-key="${no}">详情</button>`]
 })
 const amt=scoped.reduce((a,p)=>a+ozPostingAmount(p),0),active=scoped.filter(p=>ozSellerJob(p))
 const shopRow=ozFulShopChips(scoped)
 const bulk=canPick&&picked.length?`<div class="bulkDock"><small>已选 <b>${picked.length}</b> 件</small><span class="bulkSep"></span><button class="bulkBtn primary" data-act="ozOrdExport">导出 CSV</button>${ozPickClear('ozOrdPickClear')}<span class="bulkHint">待处理货件请到「发货交接」批量执行</span></div>`:''
 return title('Ozon · 货件列表','跨店查询 · 待处理仅统计卖家发货 · 下方筛选不影响顶部汇总',
  `<button class="text" data-act="ozDetail" data-kind="postingStat">货件状态分布</button>`)+
 ozOrderMetrics([['货件总数',ozNum(scoped.length),`金额 ${ozMoney(amt)}`],['待处理',ozNum(active.length),'待组装 / 待审核 / 待交运'],['待交运',ozNum(active.filter(p=>p.status==='awaiting_deliver').length),'卖家待交接'],['逾期货件',ozNum(scoped.filter(p=>p.overdue).length),'时效风险']])+
 (shopRow?`<div class="filters">${shopRow}</div>`:'')+
 `<div class="filters">${chips.map(([v,l])=>ozChip('ozSt',v,l,st)).join('')}</div>
 <div class="filters">${['',...OZ_SCHEMES].map(v=>`<button class="${sch===v?'active':''}" data-act="ozFilter" data-f="ozSch" data-key="${v}">${v||'全部模式'}</button>`).join('')}${flags.map(([v,l])=>`<button class="${f===v?'active':''}" data-act="ozFilter" data-f="ozOrdF" data-key="${v}">${l}</button>`).join('')}${ozSearchBox('货件 / 商品 / 运单 / 交接单')}
 ${ozFulReset()}</div><div class="filters">${[['time','创建时间'],['amount','金额 ↓'],['urgent','交件优先']].map(([v,l])=>`<button class="${sort===v?'active':''}" data-act="ozSort" data-f="ozOrdSort" data-key="${v}">${l}</button>`).join('')}</div>`+
 (pg.rows.length?`<article class="card">${ozOrderGrid(head,rows)}${bulk}${ozPager(pg)}
 <p class="hintTxt">rFBS 货件先进入「待审核」由卖家接受或拒绝；FBO / FBP 由平台仓 / 合作仓发货，卖家只读。取消原因区分买家取消与卖家责任。</p></article>`
 :empty('当前筛选下没有货件'))
}
function ozPostingModal(no){
 const p=ozPostingVisible().find(x=>x.no===no);if(!p)return
 const steps=[...(p.scheme==='rFBS'?['待审核']:[]),'待组装','待交运','配送中','已送达']
 const cur=steps.indexOf(OZ_STATUS[p.status])
 modal('货件 · '+esc(p.no),ozKvTable([
  ['店铺 / 模式',ozShopCell(p.shop)+' '+ozTag(p.scheme,'info')],
  ['状态',ozBadge(OZ_STATUS[p.status])+(p.overdue?' <span class="ozTag bad">已逾期</span>':'')],
  ['商品',p.items.map(i=>`${esc(i.name)}（${esc(i.offerId)} ${esc(ozVariantTxt(ozP(p.shop+"|"+i.offerId)||{}))}）× ${i.qty} · ${ozMoney(i.price)}`).join('<br>')],
  ['金额',`<b>${ozMoney(ozPostingAmount(p))}</b>`],
  ['创建 / 时效',`${esc(p.created)} · ${esc(p.shipBy||'—')}`],
  ['标签 / 标记码',`${p.label?esc(p.label):'—'}${p.marked?' · 标记码 '+esc(p.markCodes?.join('、')||p.markCode||'已写入'):''}`],
  ['物流 / 交接单',`${p.tracking?esc(p.tracking):'—'}${p.act?' · '+esc(p.act):''}`],
  ['交接进度',p.actPending?'制单中':p.handed?(p.lateHandoff?'逾期交运':'已交运'):p.act?'单据就绪':'—'],
  ['取消原因',p.cancelReason?esc(p.cancelReason)+(p.sellerFault?'（卖家责任）':''):'—']
 ])+`<h4 class="apiDocSec">状态流转（演示）</h4>${cur<0?'<p class="muted">已取消 / 已退货货件不再流转。</p>':ozSteps(steps,cur)}`
 +`<p class="hintTxt">状态为本地演示快照，实际交运以物流回执为准。</p>`,true)
}
function ozPostingStatModal(){
 const list=ozPostingVisible(),scoped=ozScoped()
 const rows=OZ_SCHEMES.map(sc=>{
  const ps=list.filter(p=>p.scheme===sc)
  const cells=Object.keys(OZ_STATUS).map(k=>{const n=ps.filter(p=>p.status===k).length;return n?`<span class="ozTag info">${OZ_STATUS[k]} ${n}</span>`:'<span class="muted">—</span>'}).join(' ')
  return [ozTag(sc,'info'),ozNum(ps.length),ozMoney(ps.reduce((a,p)=>a+ozPostingAmount(p),0)),`<span style="line-height:2">${cells}</span>`]
 })
 modal('货件状态分布 · 按履约模式',table(['模式','货件数','金额','各状态分布'],rows)+
  `<p class="hintTxt">含平台仓和合作仓货件。卖家待办仅统计 FBS 与 rFBS。</p>`,true)
}
const ozSellerJob=p=>(p.scheme==='rFBS'||p.scheme==='FBS'&&p.status!=='awaiting_approve')&&['awaiting_packaging','awaiting_deliver','awaiting_approve'].includes(p.status)
const ozCanDecide=r=>r&&ozInScope(r.shop)&&r.scheme==='rFBS'&&r.status==='待决策'
const ozNeedsMark=p=>p.markedRequired&&!p.marked
function ozNextJob(p){
 if(!ozSellerJob(p))return ''
 if(p.status==='awaiting_approve')return p.scheme==='rFBS'?'ozApprove':''
 if(p.status==='awaiting_packaging')return ozNeedsMark(p)?'ozMark':'ozPack'
 if(p.scheme==='rFBS')return p.tracking?'ozShip':'ozTrack'
 return !p.label?'ozLabel':!p.act?'ozActStart':p.actPending?'ozActCheck':'ozShip'
}
const OZ_JOB_NAMES={ozApprove:'接受货件',ozPack:'确认打包',ozMark:'录入标记码',ozTrack:'填写运单',ozLabel:'生成标签',ozActStart:'申请交接单',ozActCheck:'查询制单结果',ozShip:'确认已交运'}
function ozDispatchSummary(){
 const ids=new Set(ozonShops().map(s=>s.i))
 return {count:ozDb.postings.filter(p=>ids.has(p.shop)&&ozSellerJob(p)).length,unit:'货件',label:'卖家待操作',route:'ozon/订单与履约/发货交接'}
}
function ozJobs(){
 const q=(state.ozQ||'').trim().toLowerCase(),fs=state.ozFShop
 return ozPostingVisible().filter(p=>(!fs||p.shop===+fs)&&(!state.ozSch||state.ozSch===p.scheme)&&[p.no,p.tracking,p.act,...p.items.map(i=>i.offerId+' '+i.name)].join(' ').toLowerCase().includes(q))
}
function ozUrgency(p){
 const t=p.shipBy||''
 return p.overdue?-1:t.includes('剩余')?Number((t.match(/(\d+) 小时/)||[])[1]||0)*60+Number((t.match(/(\d+) 分/)||[])[1]||0):Infinity
}
function ozShippingDesk(){
 const all=ozJobs(),list=all.filter(ozSellerJob).sort((a,b)=>ozUrgency(a)-ozUrgency(b))
 const pack=list.filter(p=>ozNextJob(p)==='ozPack'),history=all.filter(p=>p.tracking||p.act||p.handed||['delivering','delivered','returned'].includes(p.status)),canPick=roleOf()!=='只读'
 const pgQ=ozFulPage(list,'dsk',10),pgH=ozFulPage(history,'his',10)
 state.ozOrdPageIds=pgQ.rows.map(p=>p.no)
 const picked=ozOrdPickList().filter(no=>list.some(p=>p.no===no));state.ozOrdPick=picked
 const shopRow=ozFulShopChips(ozPostingVisible().filter(ozSellerJob))
 const head=[...(canPick?[ozOrdCkAll(pgQ.rows.length&&pgQ.rows.every(p=>picked.includes(p.no)))]:[]),'货件 / 店铺','模式 / 状态','交件时限','拣货清单','单据 / 标记','下一步']
 const rows=pgQ.rows.map(p=>{
  const next=ozNextJob(p),no=esc(p.no)
  return [...(canPick?[ozOrdCk(p.no)]:[]),
   `<button class="text" data-act="ozDetail" data-kind="posting" data-key="${no}">${no}</button><br>${ozShopCell(p.shop)}`,
   ozTag(p.scheme,'info')+' '+ozBadge(OZ_STATUS[p.status]),ozTag(p.shipBy||'—',p.overdue?'bad':ozUrgency(p)<=180?'warn':'info'),
   p.items.map(i=>esc(i.name)+' × '+esc(i.qty)+'<br><small>'+esc(i.offerId)+'</small>').join('<br>'),
   p.scheme==='rFBS'?esc(p.tracking||'自配送'):p.act?esc(p.act)+(p.actPending?' · 制单中':' · 已就绪'):p.label?esc(p.label):ozNeedsMark(p)?'缺少必填标记':p.marked?'标记已录入':'—',
   btn(OZ_JOB_NAMES[next],next,no,'primary')+(next==='ozShip'&&p.scheme==='rFBS'?btn('更正运单','ozTrack',no):'')+(next==='ozApprove'?btn('拒绝','ozReject',no):'')]
 })
 const bulk=canPick&&picked.length?`<div class="bulkDock"><small>已选 <b>${picked.length}</b> 件</small><span class="bulkSep"></span><button class="bulkBtn primary" data-act="ozOrdBatchGo">批量执行（${picked.length}）</button>${ozPickClear('ozOrdPickClear')}<span class="bulkHint">按店铺 × 下一步动作分组核对；需逐件填运单号 / 标记码的请单独处理</span></div>`:''
 return title('Ozon · 发货交接','按交件时限排序 · FBO 和 FBP 在货件列表跟踪 · 标签、制单和物流回执均为本地模拟',
  `<div class="ozFulTools">${list.some(p=>p.status==='awaiting_packaging')?btn('拣货清单','ozFulPick','','secondary'):''}${pack.length?btn('批量打包（'+pack.length+'）','ozPackAll','','primary'):''}</div>`)+
 (shopRow?`<div class="filters">${shopRow}</div>`:'')+
 `<div class="filters">${[['','全部卖家发货'],['FBS','FBS'],['rFBS','rFBS']].map(([v,l])=>ozChip('ozSch',v,l,state.ozSch||'')).join('')}${ozSearchBox('货件 / 货号 / 运单 / 交接单')}${ozFulReset()}</div>`+
 ozOrderMetrics([['卖家待办',list.length,'当前筛选'],['待标记',list.filter(p=>ozNextJob(p)==='ozMark').length,'打包前补齐'],['可打包',pack.length,'已排除缺少标记的货件'],['已逾期',list.filter(p=>p.overdue).length,'优先交接']])+
 `<article class="card ozDispatch"><div class="between"><h3>交件队列</h3><small>逾期优先 · 其次按剩余时间升序</small></div>${rows.length?ozOrderGrid(head,rows)+bulk+ozFulPager(pgQ):empty('当前筛选下没有卖家待办')}</article>
 <article class="card"><div class="between"><h3>交接与物流记录</h3><small>已交运 / 配送中 / 已送达的货件 · 共 ${history.length} 条</small></div>${history.length?ozOrderGrid(['货件','店铺','模式','交接单','运单','进度'],pgH.rows.map(p=>[esc(p.no),ozShopCell(p.shop),esc(p.scheme),esc(p.act||'—'),esc(p.tracking||'—'),p.actPending?'制单中':p.handed?'已交运':p.status==='delivering'?'配送中':p.status==='delivered'?'已送达':p.status==='returned'?'已退货':p.act?'待交运':'—']))+ozFulPager(pgH):'<p class="muted">暂无交接记录</p>'}</article>`
}
function ozJobAction(act,key){
 if(roleOf()==='只读')return
 const persist=ozCheckpoint(ozJobs())
 const batch=act==='ozPackAll'||act==='ozPackConfirm'
 const jobs=ozJobs().filter(p=>ozNextJob(p)==='ozPack')
 const ids=jobs.map(p=>p.no).join('|')
 if(batch){
  if(!jobs.length||act==='ozPackConfirm'&&key!==ids)return notify('范围已变化，请重新核对')
  if(act==='ozPackAll')return modal('核对打包清单 · '+jobs.length+' 件',ozOrderGrid(['店铺','货件','商品'],jobs.map(p=>[ozShopCell(p.shop),esc(p.no),p.items.map(i=>esc(i.offerId)+' × '+esc(i.qty)).join('<br>')]))+btn('确认批量打包','ozPackConfirm',esc(ids),'primary'),true)
  jobs.forEach(p=>p.status='awaiting_deliver')
 }else{
  const p=ozJobs().find(x=>x.no===key)
  const step=act.replace(/Do$/,'')
  const correcting=p&&step==='ozTrack'&&p.scheme==='rFBS'&&ozNextJob(p)==='ozShip'
  if(!p||!correcting&&ozNextJob(p)!==step)return notify('请刷新并核对货件进度')
  if(act==='ozMark'){
   const fields=p.items.flatMap(i=>Array.from({length:i.qty},(_,index)=>`<label>${esc(i.offerId)} · 第 ${index+1} 件<input data-oz-unit maxlength="160" autocomplete="off"></label>`))
   return modal('逐件录入标记 · '+esc(key),'<p class="muted">本地检查缺失与重复，平台校验结果待接入。</p><div class="ozModalRow">'+fields.join('')+'</div>'+btn('确认录入','ozMarkDo',esc(key),'primary'),true)
  }
  if(['ozTrack','ozShip'].includes(act)){
   const field=act==='ozShip'?'<p>请确认承运商已实际收件。生成单据不会自动交运。</p>':'<label>'+OZ_JOB_NAMES[act]+'<input id="ozJobValue" maxlength="100" value="'+esc(correcting?p.tracking:'')+'"></label>'
   return modal(OZ_JOB_NAMES[act]+' · '+esc(key),field+btn('确认',act+'Do',esc(key),'primary'),true)
  }
  if(step==='ozMark'){
   const codes=[...dialog.querySelectorAll('[data-oz-unit]')].map(el=>el.value.trim())
   if(codes.length!==p.items.reduce((n,i)=>n+i.qty,0)||codes.some(v=>!v))return notify('请为每件商品录入标记')
   const used=ozDb.postings.filter(x=>x!==p&&x.shop===p.shop).flatMap(x=>x.markCodes||[x.markCode])
   if(new Set(codes).size!==codes.length||codes.some(v=>used.includes(v)))return notify('标记重复，请逐件核对')
   p.markCodes=codes;p.marked=true
  }
  if(step==='ozTrack'){
   const v=$('#ozJobValue').value.trim()
   if(!v)return notify('请填写运单号')
   if(ozDb.postings.some(x=>x!==p&&x.shop===p.shop&&x.tracking&&x.tracking.toUpperCase()===v.toUpperCase()))return notify('同店已有该运单，请核对')
   p.tracking=v
  }
  ozApplyJob(p,step)
 }
 if(!persist())return
 dialog.close();render();notify('已更新本地履约记录')
}
function ozApplyJob(p,step){
 if(step==='ozApprove')p.status='awaiting_packaging'
 if(step==='ozPack')p.status='awaiting_deliver'
 if(step==='ozLabel')p.label='LK-'+p.no
 if(step==='ozActStart'){p.act='ACT-'+p.no;p.actPending=true}
 if(step==='ozActCheck')p.actPending=false
 if(step==='ozShip'){p.handed=true;p.status='delivering';p.shipBy='已交运';p.lateHandoff=!!p.overdue;p.overdue=false}
}
// —— 批量处理：发货交接按「店铺 × 下一步动作」分组；需逐件填写的（标记码 / 运单号）不进批量 ——
const OZ_BATCH_STEPS=['ozApprove','ozPack','ozLabel','ozActStart','ozActCheck','ozShip']
function ozOrdBatchPlan(){
 const picked=ozOrdPickList(),jobs=ozJobs().filter(p=>picked.includes(p.no)&&ozSellerJob(p))
 const hit=jobs.filter(p=>OZ_BATCH_STEPS.includes(ozNextJob(p)))
 return {hit,skip:jobs.filter(p=>!hit.includes(p)),ids:hit.map(p=>p.no).join('|')}
}
function ozOrdBatchGo(){
 const {hit,skip,ids}=ozOrdBatchPlan()
 if(!hit.length)return notify(skip.length?'所选货件需逐件处理（标记码 / 运单号），请单独操作':'请先勾选要批量处理的货件')
 const groups=new Map()
 hit.forEach(p=>{const k=p.shop+'|'+ozNextJob(p);if(!groups.has(k))groups.set(k,{shop:p.shop,step:ozNextJob(p),ps:[]});groups.get(k).ps.push(p)})
 const rows=[...groups.values()].map(g=>[ozShopCell(g.shop),'<b>'+esc(OZ_JOB_NAMES[g.step])+'</b>','<b>'+g.ps.length+'</b>',g.ps.map(p=>esc(p.no)).join('<br>')])
 modal('批量执行 · '+hit.length+' 件 · '+groups.size+' 组',
  `<p class="muted">按「店铺 × 下一步动作」分组执行；只推进本地演示状态，不调用平台接口。</p>`+
  ozOrderGrid(['店铺','动作','件数','货件'],rows)+
  (skip.length?`<p class="hintTxt">另有 ${skip.length} 件需逐件处理，已跳过：${skip.map(p=>esc(p.no)).join('、')}</p>`:'')+
  `<div class="actions">${btn('确认执行 '+hit.length+' 件','ozOrdBatchDo',esc(ids),'primary')}</div>`,true)
}
function ozOrdBatchDo(ids){
 const plan=ozOrdBatchPlan()
 if(roleOf()==='只读'||!plan.hit.length||plan.ids!==ids)return notify('范围已变化，请重新核对')
 const persist=ozCheckpoint(plan.hit)
 plan.hit.forEach(p=>ozApplyJob(p,ozNextJob(p)))
 if(!persist())return
 state.ozOrdPick=[]
 dialog.close();render();notify('已批量更新 '+plan.hit.length+' 件货件')
}
function ozOrdCsv(){
 const picked=ozOrdPickList(),ps=ozPostingVisible().filter(p=>picked.includes(p.no))
 if(!ps.length)return notify('请先勾选要导出的货件')
 const cell=v=>'"'+String(v??'').replace(/"/g,'""')+'"'
 const lines=[['货件号','店铺','履约模式','状态','商品','件数','金额(RUB)','创建时间','交件时限','是否逾期','标签号','交接单','运单号','取消原因'].join(',')]
 ps.forEach(p=>lines.push([p.no,ozonShops().find(s=>s.i===p.shop)?.name||'',p.scheme,OZ_STATUS[p.status],p.items.map(i=>i.name+' × '+i.qty).join('；'),p.items.reduce((n,i)=>n+i.qty,0),ozPostingAmount(p).toFixed(2),p.created,p.shipBy||'',p.overdue?'是':'否',p.label||'',p.act||'',p.tracking||'',p.cancelReason||''].map(cell).join(',')))
 try{const blob=new Blob(['\ufeff'+lines.join('\n')],{type:'text/csv;charset=utf-8'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='Ozon_货件列表_'+ps.length+'件.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}catch(e){}
 notify('已导出 '+ps.length+' 件货件')
}
// —— 批量处理：退货管理（仅 rFBS 待决策可批量接受 / 拒绝） ——
function ozRetBatchGo(mode){
 const ids=ozRetPickList(),rs=ozDb.returns.filter(r=>ids.includes(r.id)&&ozCanDecide(r))
 if(!rs.length)return notify('请先勾选待决策的 rFBS 退货单')
 const list=ozOrderGrid(['店铺','退货单','货件','申请金额'],rs.map(r=>[ozShopCell(r.shop),esc(r.id),esc(r.posting),'<b>'+ozMoney(r.amount)+'</b>']))
 if(mode==='accept')return modal('批量接受退货 · '+rs.length+' 单',`<p class="muted">接受后进入「等待寄回」，等待买家实际寄回；仅更新本机记录，不触发平台退款或库存变动。</p>`+list+`<div class="actions">${btn('确认接受 '+rs.length+' 单','ozRetBatchDo','accept|'+rs.map(r=>r.id).join('|'),'primary')}</div>`,true)
 modal('批量拒绝退货 · '+rs.length+' 单',`<p class="muted">拒绝需给出理由，买家可发起平台仲裁；仅更新本机记录。</p><div class="ozModalRow"><label>拒绝原因<select id="ozRetWhyB"><option value="">请选择</option><option>商品已使用 / 影响二次销售</option><option>退回商品与订单不符</option><option>超过退货期限</option></select></label></div>`+list+`<div class="actions">${btn('确认拒绝 '+rs.length+' 单','ozRetBatchDo','refuse|'+rs.map(r=>r.id).join('|'),'danger')}</div>`,true)
}
function ozRetBatchDo(key){
 const [mode,...ids]=String(key).split('|')
 const rs=ozDb.returns.filter(r=>ids.includes(r.id)&&ozCanDecide(r))
 if(roleOf()==='只读'||!['accept','refuse'].includes(mode)||!rs.length||rs.length!==ids.length)return notify('退货状态已变化，请重新核对')
 const persist=ozCheckpoint(rs)
 if(mode==='accept')rs.forEach(r=>{r.status='等待寄回';r.note='接受退货 · 批量接受 · 等待买家寄回'})
 else{const why=$('#ozRetWhyB')?.value;if(!why)return notify('请选择拒绝原因');rs.forEach(r=>{r.status='已拒绝';r.note='拒绝原因：'+why})}
 if(!persist())return
 state.ozRetPick=[]
 dialog.close();render();notify('已'+(mode==='accept'?'接受':'拒绝')+' '+rs.length+' 单退货')
}
const ozReturnView=r=>r.status==='待决策'&&!ozCanDecide(r)?{...r,status:'平台处理中'}:r
const OZ_RETURN_PROGRESS={
 '等待寄回':['登记寄回','退货运单号','运输中'],
 '运输中':['登记验收','验收结果与凭证','已入库'],
 '已入库':['登记退款结果','平台退款凭证号','已退款']
}
function ozReturnProgress(r){
 return r&&ozInScope(r.shop)&&['FBS','rFBS'].includes(r.scheme)&&OZ_RETURN_PROGRESS[r.status]
}
function ozReturnRecord(id,submit){
 const r=ozDb.returns.find(x=>x.id===id),step=ozReturnProgress(r)
 if(!step)return notify('退货进度已变化，请刷新')
 const [name,label,next]=step
 if(!submit)return modal(name+' · '+esc(id),`<p>${esc(r.posting)} · ${esc(r.reason)} · 申请金额 ${ozMoney(r.amount)}</p>
 <p class="muted">核对实际凭证后再登记。仅更新本机记录，不发起平台退款或回补库存。</p>
 <div class="ozModalRow"><label>${esc(label)}<input id="ozRetEvidence" maxlength="120" data-stage="${esc(r.status)}" autocomplete="off"></label></div>
 <div class="actions">${btn('确认登记','ozRetRecordDo',esc(id),'primary')}</div>`,true)
 const input=$('#ozRetEvidence')
 if(!input||input.dataset.stage!==r.status)return notify('进度已变化，请重新核对')
 const evidence=input.value.trim()
 if(!evidence)return notify('请填写'+label)
 if(next==='运输中'&&ozDb.returns.some(x=>x.shop===r.shop&&x.returnTracking===evidence))return notify('该运单已登记，请核对')
 if(roleOf()==='只读'||!ozInScope(r.shop))return
 const persist=ozCheckpoint([r])
 if(next==='运输中')r.returnTracking=evidence
 r.note=[r.note,label+'：'+evidence].filter(Boolean).join('；')
 r.status=next
 if(!persist())return
 dialog.close();render();notify('已登记 · '+next)
}
function ozReturnPage(){
 const st=state.ozRa||'',q=(state.ozQ||'').trim().toLowerCase(),fs=state.ozFShop,canPick=roleOf()!=='只读'
 const inScope=ozDb.returns.filter(r=>ozInScope(r.shop)&&(!fs||r.shop===+fs))
 const all=inScope.map(ozReturnView).sort((a,b)=>Number(ozCanDecide(b))-Number(ozCanDecide(a)))
 const base=all.filter(r=>!q||[r.id,r.posting,r.reason,r.returnTracking,...(ozFulPosting(r)?.items||[]).map(i=>i.name+' '+i.offerId)].join(' ').toLowerCase().includes(q))
 const list=base.filter(r=>!st||r.status===st)
 const pg=ozPage(list,10)
 state.ozRetPageIds=pg.rows.filter(ozCanDecide).map(r=>r.id)
 const picked=ozRetPickList().filter(id=>base.some(r=>r.id===id&&ozCanDecide(r)));state.ozRetPick=picked
 const cnt=s=>base.filter(r=>r.status===s).length
 // 退货原因分布
 const reasons={}
 base.forEach(r=>{const k=r.reason.replace(/（.*/,'');reasons[k]=(reasons[k]||0)+1})
 const reasonMax=Math.max(1,...Object.values(reasons))
 const pickable=pg.rows.filter(ozCanDecide)
 const head=[...(canPick?[ozRetCkAll(pickable.length&&pickable.every(r=>picked.includes(r.id)))]:[]),'退货 / 店铺','模式 / 申请日','原单商品 / 货件','原因','申请金额','状态','操作']
 const rows=pg.rows.map(r=>{
  const p=ozFulPosting(r)
  return [...(canPick?[ozCanDecide(r)?ozRetCk(r.id):'']:[]),
   `<b>${esc(r.id)}</b>${ozShopCell(r.shop)}`,ozTag(r.scheme,'info')+'<br>'+esc(r.day),
   p?`${p.items.map(i=>esc(i.name)).join('、')}<br><button class="text" data-act="ozDetail" data-kind="posting" data-key="${esc(r.posting)}">${esc(r.posting)}</button>`:esc(r.posting)+' · 未关联',
   esc(r.reason),'<b>'+ozMoney(r.amount)+'</b>',ozBadge(r.status)+(r.restock?ozTag('已回补','ok'):''),
   (ozReturnProgress(r)?btn(ozReturnProgress(r)[0],'ozRetRecord',esc(r.id)):'')+(ozCanDecide(r)?btn('接受退货','ozRetAccept',esc(r.id))+' '+btn('拒绝退货','ozRetRefuse',esc(r.id))+' ':'')+`<button class="text" data-act="ozDetail" data-kind="return" data-key="${esc(r.id)}">详情</button>`
  ]
 })
 const amt=picked.reduce((n,id)=>n+((base.find(r=>r.id===id)||{}).amount||0),0)
 const shopRow=ozFulShopChips(ozDb.returns.filter(r=>ozInScope(r.shop)))
 const bulk=canPick&&picked.length?`<div class="bulkDock"><small>已选 <b>${picked.length}</b> 单 · 申请金额 ${ozMoney(amt)}</small><span class="bulkSep"></span><button class="bulkBtn primary" data-act="ozRetBatchAccept">批量接受</button><button class="bulkBtn danger" data-act="ozRetBatchRefuse">批量拒绝</button>${ozPickClear('ozRetPickClear')}<span class="bulkHint">仅 rFBS 待决策可批量；确认前按单核对金额</span></div>`:''
 return title('Ozon · 退货管理','优先处理 rFBS 申请 · 其他模式跟踪平台进度 · 金额为退货申请金额')+
 ozOrderMetrics([['退货单',ozNum(base.length),'搜索结果'],['待决策',ozNum(cnt('待决策')),'rFBS 需处理'],['运输中',ozNum(cnt('运输中')),'等待到仓'],['退货金额',ozMoney(base.reduce((a,r)=>a+r.amount,0)),`已退款 ${ozNum(cnt('已退款'))} 单`]])+
 (shopRow?`<div class="filters">${shopRow}</div>`:'')+
 `<div class="filters">${[['','全部 '+base.length],['待决策','待决策 '+cnt('待决策')],['等待寄回','等待寄回 '+cnt('等待寄回')],['平台处理中','平台处理中 '+cnt('平台处理中')],['运输中','运输中 '+cnt('运输中')],['已入库','已入库 '+cnt('已入库')],['已退款','已退款 '+cnt('已退款')],['已拒绝','已拒绝 '+cnt('已拒绝')]].map(([v,l])=>ozChip('ozRa',v,l,st)).join('')}${ozSearchBox('退货 / 商品 / 运单 / 原因')}${ozFulReset()}</div>`+
 (pg.rows.length?`<article class="card">${ozOrderGrid(head,rows)}${bulk}${ozPager(pg)}
 <p class="hintTxt">退货申请、入库和实际退款分别核对。库存和结算以平台记录为准。</p></article>`:empty('当前筛选下没有退货单'))+
 `<article class="card"><div class="between"><h3>退货原因分布 <small>${base.length} 单 · 搜索结果</small></h3></div>
 <div class="ozGrid2">${Object.entries(reasons).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<div class="ozCell"><span style="flex:0 0 130px;font-size:12px">${esc(k)}</span>${ozBar(v,reasonMax)}<b>${v}</b></div>`).join('')}</div></article>`
}
function ozReturnModal(id){
 const source=ozDb.returns.find(x=>x.id===id&&ozInScope(x.shop));if(!source)return
 const r=ozReturnView(source)
 const p=ozFulPosting(r)
 const steps=r.scheme==='rFBS'?['待决策','等待寄回','运输中','已入库','已退款']:['平台处理中','运输中','已入库','已退款']
 const cur=steps.indexOf(r.status)
 modal('退货 · '+esc(r.id),ozKvTable([
  ['店铺 / 模式',ozShopCell(r.shop)+' '+ozTag(r.scheme,'info')],
  ['原货件',p?`${esc(r.posting)} · ${ozBadge(OZ_STATUS[p.status])}`:esc(r.posting)],
  ['商品',p?p.items.map(i=>`${esc(i.name)}（${esc(i.offerId)}）× ${i.qty}`).join('<br>'):'—'],
  ['原因',esc(r.reason)],
  ['金额',`<b>${ozMoney(r.amount)}</b>`],
  ['申请日期',esc(r.day)],
  ['状态',ozBadge(r.status)+(r.restock?' · 已回补库存':'')],
  ['备注与凭证',r.note?esc(r.note):'—']
 ])+(cur<0?'':'<h4 class="apiDocSec">退货流转（演示）</h4>'+ozSteps(steps,cur))+
 `<p class="hintTxt">决策仅保存在本机，不触发退款或库存变动。</p>`,true)
}
// —— 履约总览：BI 看板（数据：订单 / 履约 / 售后 分组 KPI + 趋势 + 漏斗 → 待办 → 结构分析：模式分布 / 店铺表现），全部由 ozPostingVisible / ozSellerJob / ozReturnView 同源派生，不另存数字 ——
const OZ_OV_MODE={FBS:'卖家仓发货',rFBS:'中国直发',FBO:'Ozon 平台仓',FBP:'合作仓'}
// 总览按钮跳转：[目标路由, 路由切换后写入的 state 键, 值]；ozonPage 重置路由状态后应用 *Next，让筛选落在目标页
const OZ_OV_GO={
 all:['ozon/订单与履约/货件列表'],valid:['ozon/订单与履约/货件列表','ozOrdF','valid'],cancelled:['ozon/订单与履约/货件列表','ozSt','cancelled'],
 active:['ozon/订单与履约/货件列表','ozOrdF','active'],overdue:['ozon/订单与履约/货件列表','ozOrdF','overdue'],delivering:['ozon/订单与履约/货件列表','ozSt','delivering'],delivered:['ozon/订单与履约/货件列表','ozSt','delivered'],
 pack:['ozon/订单与履约/发货交接'],mark:['ozon/订单与履约/发货交接'],rfb:['ozon/订单与履约/发货交接'],deliver:['ozon/订单与履约/发货交接'],act:['ozon/订单与履约/发货交接'],
 retdec:['ozon/订单与履约/退货管理','ozRa','待决策'],rettrans:['ozon/订单与履约/退货管理','ozRa','运输中'],refunded:['ozon/订单与履约/退货管理','ozRa','已退款'],returns:['ozon/订单与履约/退货管理']
}
const ozOvCell=(label,val,sub,key)=>`<button type="button" class="ozOvCell" data-act="ozOvGo" data-key="${key}" title="点击查看明细"><small>${esc(label)}</small><strong>${val}</strong><em>${sub}</em></button>`
const ozOvBlk=(ic,name,note,cells)=>`<article class="card ozOvBlk"><h3 class="ozOvBlkH"><span><i>${icon(ic,15)}</i>${esc(name)}</span><small>${esc(note)}</small></h3><div class="ozOvCells">${cells.join('')}</div></article>`
function ozFulOverview(){
 const shops=ozScoped(),postings=ozPostingVisible()
 const rets=ozDb.returns.filter(r=>ozInScope(r.shop)).map(ozReturnView)
 const jobs=postings.filter(ozSellerJob)
 const cnt=(arr,fn)=>arr.filter(fn).length,sum=(arr,fn)=>arr.reduce((n,x)=>n+fn(x),0)
 const bySt=Object.fromEntries(Object.keys(OZ_STATUS).map(k=>[k,cnt(postings,p=>p.status===k)]))
 const total=postings.length
 const cancelled=bySt.cancelled,valid=total-cancelled
 const validAmt=sum(postings.filter(p=>p.status!=='cancelled'),ozPostingAmount),aov=valid?validAmt/valid:0
 const cancelRate=total?cancelled/total:0,retRate=total?rets.length/total:0,delivRate=total?bySt.delivered/total:0
 const overdue=postings.filter(p=>p.overdue),fault=cnt(postings,p=>p.sellerFault)
 const pack=cnt(jobs,p=>ozNextJob(p)==='ozPack'),mark=cnt(jobs,p=>ozNextJob(p)==='ozMark'),deliver=cnt(jobs,p=>p.status==='awaiting_deliver'),act=cnt(jobs,p=>p.actPending)
 const retTodo=rets.filter(ozCanDecide),retTransit=cnt(rets,r=>r.status==='运输中'),retRefunded=rets.filter(r=>r.status==='已退款')
 const retAmt=sum(rets,r=>r.amount),refundAmt=sum(retRefunded,r=>r.amount),todoAmt=sum(retTodo,r=>r.amount)
 const shipped=bySt.delivering+bySt.delivered+bySt.returned
 const head=`<div class="segment">${link('ozon/订单与履约/货件列表','货件列表')}${link('ozon/订单与履约/发货交接','发货交接')}${link('ozon/订单与履约/退货管理','退货管理')}</div>`
 // 1) 数据：3 组 KPI（订单 / 履约 / 售后），每格可点击并带筛选直达对应页
 const kpis=`<div class="ozOvKpis">
 ${ozOvBlk('ClipboardList','订单',`${shops.length} 家店 · 快照`,[
  ozOvCell('订单数',ozNum(total),`货件 = 订单（posting）`,'all'),
  ozOvCell('成交金额',ozMoney(validAmt),`不含已取消 ${cancelled} 件`,'valid'),
  ozOvCell('客单价',ozMoney(aov),`成交金额 ÷ 有效订单 ${valid}`,'valid'),
  ozOvCell('取消率',ozPct(cancelRate),`已取消 ${cancelled} · 卖家责任 ${fault}`,'cancelled')])}
 ${ozOvBlk('Box','履约','卖家待办 + 配送',[
  ozOvCell('待处理货件',ozNum(jobs.length),`审核 ${bySt.awaiting_approve} · 组装 ${pack+mark} · 交运 ${deliver}`,'active'),
  ozOvCell('逾期货件',ozNum(overdue.length),overdue.length?'交件时限已过 · 影响错误指数':'当前无逾期货件','overdue'),
  ozOvCell('配送中',ozNum(bySt.delivering),'已交运 · 在途','delivering'),
  ozOvCell('已送达',ozNum(bySt.delivered),`送达率 ${ozPct(delivRate)}`,'delivered')])}
 ${ozOvBlk('ArrowDownLeft','售后','退货与退款',[
  ozOvCell('退货单',ozNum(rets.length),`申请金额 ${ozMoney(retAmt)}`,'returns'),
  ozOvCell('退货率',ozPct(retRate),`退货单 ÷ 订单数 ${total}`,'returns'),
  ozOvCell('退货待决策',ozNum(retTodo.length),`rFBS 申请 · ${ozMoney(todoAmt)}`,'retdec'),
  ozOvCell('已退款',ozMoney(refundAmt),`${retRefunded.length} 单已退款`,'refunded')])}
 </div>`
 // 2) 数据：近 7 天订单与履约趋势（左轴单数 / 右轴成交额）+ 订单履约漏斗（下单 → 有效 → 交运 → 送达）
 const days=ozLastDays(7),dayOf=p=>String(p.created||'').slice(0,5)
 const trend=adChart({w:600,height:286,aria:'近 7 天订单数 / 取消 / 退货申请 / 成交金额',gid:'ozov',yFmt:ozNum,y2Fmt:ozMoney,labels:days,series:[
  {name:'订单数',values:days.map(d=>cnt(postings,p=>dayOf(p)===d)),type:'bar',color:OZ_BAR,fmt:v=>ozNum(v)+' 单'},
  {name:'取消订单',values:days.map(d=>cnt(postings,p=>p.status==='cancelled'&&dayOf(p)===d)),type:'bar',color:'#f0b3ae',fmt:v=>ozNum(v)+' 单'},
  {name:'退货申请',values:days.map(d=>cnt(rets,r=>r.day===d)),type:'line',color:'#e9853c',fmt:v=>ozNum(v)+' 单'},
  {name:'成交金额',values:days.map(d=>sum(postings.filter(p=>p.status!=='cancelled'&&dayOf(p)===d),ozPostingAmount)),type:'line',axis:'right',color:OZ_BLUE,area:true,fmt:ozMoney}
 ]})
 // 7 天合计条：贴在趋势卡底部，与右侧漏斗卡等高对齐
 const w7=postings.filter(p=>days.includes(dayOf(p))),w7a=w7.filter(p=>p.status!=='cancelled')
 const trendSum=`<div class="ozOvSum"><span>7 天订单 <b>${ozNum(w7.length)}</b> 单</span><span>取消 <b>${ozNum(cnt(w7,p=>p.status==='cancelled'))}</b> 单</span><span>退货申请 <b>${ozNum(rets.filter(r=>days.includes(r.day)).length)}</b> 单</span><span>成交金额 <b>${ozMoney(sum(w7a,ozPostingAmount))}</b></span></div>`
 const funnel=ozFunnel([
  {name:'下单',v:total,fmt:ozNum,color:OZ_BLUE,tip:'当前范围全部订单 / 货件（FBS / rFBS / FBO / FBP）'},
  {name:'有效订单',v:valid,fmt:ozNum,color:'#3182d6',rateName:'有效率',tip:`扣除已取消 ${cancelled} 件（其中卖家责任 ${fault} 件）`},
  {name:'已交运 / 出库',v:shipped,fmt:ozNum,color:'#5b8fe0',rateName:'交运率',tip:'配送中 + 已送达 + 已退货；FBO / FBP 由平台仓 / 合作仓发货'},
  {name:'已送达',v:bySt.delivered,fmt:ozNum,color:'#10987a',rateName:'送达率',tip:'状态为已送达（不含已退货）'}
 ],`当前快照：已取消 ${cancelled} 件（卖家责任 ${fault} 件）、已退货 ${bySt.returned} 件不进入「已送达」；取消率 ${ozPct(cancelRate)}、退货率 ${ozPct(retRate)}。`)
 const insight=`<div class="signal">${icon('Sparkles')}<div>当前 ${shops.length} 家已授权店铺共 <b>${ozNum(total)}</b> 笔订单 / 货件，成交 <b>${ozMoney(validAmt)}</b>（客单价 ${ozMoney(aov)}，取消率 ${ozPct(cancelRate)}）；待处理 <b>${jobs.length}</b> 件（逾期 ${overdue.length} 件、缺标记 ${mark} 件），配送中 ${bySt.delivering} 件、已送达 ${bySt.delivered} 件（送达率 ${ozPct(delivRate)}）；退货 ${rets.length} 单（退货率 ${ozPct(retRate)}），待决策 <b>${retTodo.length}</b> 单（${ozMoney(todoAmt)}）。${overdue.length?`建议先处理逾期货件与缺标记货件（${mark} 件）。`:'当前无逾期货件，继续保持交件时限与标记码完整。'}</div></div>`
 // 3) 要处理的事：优先处理队列（紧凑单行，只列有待办的事项）
 const todos=[
  ['P0','逾期货件',overdue.length,`最早 ${esc(overdue[0]?.no||'—')} · 拖延会抬高错误指数`,'overdue'],
  ['P0','待审核 rFBS 货件',bySt.awaiting_approve,'买家下单后需先接受或拒绝，超时计入发货时长','rfb'],
  ['P1','缺标记待组装',mark,'Честный Знак 标记码未补齐，不能打包','mark'],
  ['P1','待组装货件',pack,'标记已补齐，可直接打包','pack'],
  ['P1','待交运货件',deliver,'已打包，待生成标签 / 交接单并确认交运','deliver'],
  ['P1','退货待决策',retTodo.length,'rFBS 退货申请需接受或拒绝','retdec'],
  ['P2','交接单制单中',act,'已申请交接单，等待平台返回单号后再确认交运','act'],
  ['P2','退货运输中',retTransit,'等待寄回到仓，到仓后登记验收','rettrans']
 ]
 const todoRows=todos.filter(t=>t[2]>0).map(([p,label,n,desc,key])=>[`<span class="ozPri ozPri${p}">${p}</span>`,`<b>${esc(label)}</b>`,`<b>${ozNum(n)}</b>`,desc,`<button class="text ozOvAct" data-act="ozOvGo" data-key="${key}">去处理 →</button>`])
 // 4) 结构分析：按履约模式分布 / 店铺订单与履约表现
 const modeRows=OZ_SCHEMES.map(sc=>{
  const ps=postings.filter(p=>p.scheme===sc),a=sum(ps,p=>p.status!=='cancelled'?ozPostingAmount(p):0),t=ps.length,d=cnt(ps,p=>p.status==='delivered'),od=cnt(ps,p=>p.overdue)
  return [`${ozTag(sc,'info')} <small>${OZ_OV_MODE[sc]}</small>`,`<b>${ozNum(t)}</b>${ozBar(t,total)}<small>占比 ${ozPct(total?t/total:0)}</small>`,ozMoney(a),ozNum(cnt(ps,ozSellerJob)),od?ozTag(od+' 件','bad'):'<span class="muted">—</span>',ozNum(cnt(ps,p=>p.status==='cancelled')),`${ozNum(d)} <small>${ozPct(t?d/t:0)}</small>`]
 })
 const shopRows=shops.map(s=>{
  const ps=postings.filter(p=>p.shop===s.i),rs=rets.filter(r=>r.shop===s.i)
  const t=ps.length,c=cnt(ps,p=>p.status==='cancelled'),v=t-c,va=sum(ps.filter(p=>p.status!=='cancelled'),ozPostingAmount),od=cnt(ps,p=>p.overdue)
  return [ozShopCell(s.i)+`<br><small>${esc(s.scheme||'')} · Client-Id ${esc(s.clientId)}</small>`,
   `<b>${ozNum(t)}</b> 单<small>${ozMoney(va)}</small>`,v?ozMoney(va/v):'—',ozNum(cnt(ps,ozSellerJob)),od?ozTag(od+' 件','bad'):'<span class="muted">—</span>',ozPct(t?c/t:0),
   `${ozNum(rs.length)} 单<small>${ozPct(t?rs.length/t:0)}</small>`,ozPct(s.errIndex||0)+ozBar(s.errIndex||0,.06,ozErrCls(s.errIndex||0)),btn('看货件','ozOvShop',s.i)]
 })
 return '<div class="ozOv">'+title('Ozon · 履约总览',`订单与履约 BI 看板 · 订单 / 货件 / 交接 / 退货同源汇总 · ${shops.length} 家已授权店铺 · 演示基准日 12-16`,head)+
  kpis+
  `<div class="panels duo">
   <article class="card ozOvTrendCard"><div class="between"><h3>近 7 天订单与履约趋势 <small>柱 = 订单数 / 取消 · 线 = 成交金额（右轴）/ 退货申请</small></h3>${link('ozon/订单与履约/货件列表','货件列表 →','text ozOvLink')}</div>${trend}${trendSum}</article>
   <article class="card ozOvFunnelCard"><div class="between"><h3>订单履约漏斗 <small>当前快照 · 下单 → 有效 → 交运 → 送达</small></h3></div>${funnel}</article>
  </div>`+
  insight+
  `<article class="card"><div class="between"><h3>优先处理 <small>按紧急程度排序 · 仅统计当前范围 · 点击带筛选直达对应页面</small></h3>${link('ozon/订单与履约/发货交接','发货交接 →')}</div>${todoRows.length?`<div class="ozOvTbl ozOvTodo">${table(['优先级','待办事项','数量','说明','操作'],todoRows)}</div>`:'<p class="muted">当前范围没有待处理的履约事项。</p>'}</article>`+
  `<article class="card"><div class="between"><h3>按履约模式分布 <small>FBO / FBP 由平台仓 / 合作仓发货，卖家待办只统计 FBS 与 rFBS</small></h3></div><div class="ozOvTbl">${ozOrderGrid(['履约模式','订单数','成交金额','待处理','逾期','已取消','已送达（送达率）'],modeRows)}</div></article>`+
  `<article class="card"><div class="between"><h3>店铺订单与履约表现 <small>错误率 4% 为免罚线 · 点击「看货件」切换店铺范围并直达货件列表</small></h3></div><div class="ozOvTbl">${ozOrderGrid(['店铺','订单数 / 成交金额','客单价','待处理','逾期','取消率','退货单 / 退货率','错误指数','操作'],shopRows)}</div></article>`+
  `<p class="hintTxt">口径：订单 = 货件（Ozon posting），当前范围快照（演示基准日 12-16）；订单数含已取消；成交金额不含已取消；客单价 = 成交金额 ÷ 有效订单；取消率 = 已取消 ÷ 订单数；退货率 = 退货单 ÷ 订单数；待处理 = 待审核 + 待组装 + 待交运，仅统计 FBS 与 rFBS 卖家发货。本页按货件快照汇总，不与经营看板日度报表混算；只做汇总与跳转，不改变货件 / 退货状态。</p>`+'</div>'
}
