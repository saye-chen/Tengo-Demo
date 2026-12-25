// 跨平台共享组件层（platform-kit）：TikTok Shop / TEMU / SHEIN / 美客多 等后续接入的平台共用。
// 只放与平台无关的零件：标签 / KPI / 分页 / 搜索 / 筛选 / 持久化 / 动作分派；平台口径、字段、模块树留在各自 platforms/<key>/。
// 平台描述符统一挂到 window.TENGO_PLAT[<key>]（在 navigation.js 之前加载）：{ key, page(r), shops(), detail(k,sub), apiName }。

// 统一工作台边界。业务状态、接口及可执行条件仍由平台提供。
const pkWorkspaces={
 shopee:{dispatchSummary:()=>shDispatchSummary(),shops:()=>stores.filter(s=>!db.disabled.includes(s.i)),page:r=>business(r),nav:()=>groups},
 ozon:{dispatchSummary:()=>ozDispatchSummary(),shops:()=>ozonShops(),page:r=>ozonPage(r),nav:()=>ozonNav,ownScopeTools:true,archives:()=>ozShopArchives()}
}
function pkWorkspace(key){
 if(pkWorkspaces[key])return pkWorkspaces[key]
 const desc=window.TENGO_PLAT?.[key]
 if(desc)return {dispatchSummary:desc.dispatchSummary,shops:()=>desc.shops(),page:r=>pkPage(key,r),nav:()=>desc.nav}
 return null
}
function pkScopePool(r){
 if(r.id==='公共/平台店铺')return platformShops()
 return (pkWorkspace(r.platform)||pkWorkspaces.shopee).shops()
}
function pkDispatch(d,button){
 if(d.act.startsWith('oz'))return ozonAct(d,button)
 if(d.act.startsWith('pf'))return platAct(d,button)
 return action(d)
}
// 跨页仅保留当前筛选内的目标。平台定义哪些状态允许重试或查询。
function pkTaskSelection(rows,page,selected,policy){
 const visible=rows.map(policy.id),ids=new Set(visible)
 const picked=new Set([...selected].filter(id=>ids.has(id)))
 const targets=rows.filter(t=>picked.has(policy.id(t)))
 return {visible,pageIds:page.map(policy.id),picked,retry:targets.filter(policy.retry),query:targets.filter(policy.query)}
}
function pkTaskAllowed(t,policy,kind){
 return !!t&&roleOf()!=='只读'&&policy.inScope(t)&&policy[kind](t)
}

// 只读角色可用的共享动作（app.js 加载时并入 RO_ACTS；写操作统一走 pfDo，不在白名单内）
const PLAT_RO_ACTS=['pfPg','pfTab','pfSub','pfFilter','pfClear','pfSort','pfPickAll','pfDetail']

// —— 通用小工具（与 oz* / Shopee 工具同口径，命名加 pk 前缀避免冲突） ——
const PK_CUR={CNY:'¥',RUB:'₽',MXN:'MX$',BRL:'R$',USD:'$',PLN:'zł'}
const pkRand=n=>{const x=Math.sin(n*12.9898+78.233)*43758.5453;return x-Math.floor(x)}
const pkDay=off=>{const d=new Date(Date.UTC(2026,11,16+off));return String(d.getUTCMonth()+1).padStart(2,'0')+'-'+String(d.getUTCDate()).padStart(2,'0')}
const pkDays=n=>Array.from({length:n},(_,i)=>pkDay(i-(n-1)))
const pkNum=n=>Math.round(Number(n)||0).toLocaleString('en-US')
const pkMoney=(v,c='CNY')=>(PK_CUR[c]||'¥')+pkNum(v)
const pkPct=v=>(Number(v||0)*100).toFixed(1)+'%'
const pkAdd=(a,b)=>Math.round((Number(a||0)+Number(b||0))*100)/100
const pkSum=(list,fn)=>list.reduce((s,x)=>s+Number(fn(x)||0),0)
const pkUniq=a=>[...new Set(a.filter(Boolean))]

// —— 本地持久化：浅合并默认值，旧缓存缺字段自动补齐；平台自己的旧数据修复逻辑放 fix 回调 ——
function pkLoad(key,def,fix){
 let raw=null
 try{raw=JSON.parse(localStorage.getItem(key)||'null')}catch(_){}
 const db={...def,...(raw&&typeof raw==='object'?raw:{})}
 if(typeof fix==='function')fix(db,!!raw)
 return db
}
function pkSave(key,db){try{localStorage.setItem(key,JSON.stringify(db))}catch(_){try{notify('本地存储空间不足，本次改动仅保留在当前页面，请清理浏览器本地数据')}catch(__){}}}

// —— 每个平台的列表状态（分页 / 搜索 / 筛选 / 页签 / 勾选），按平台 key 隔离，挂在全局 state 上 ——
function pkS(p){
 state.pf=state.pf||{}
 return state.pf[p]||(state.pf[p]={route:'',pg:1,ps:10,q:'',f:{},tab:'',sub:'',pick:[],sort:'',pageIds:[]})
}
function pkInit(p,r){
 const s=pkS(p)
 if(s.route!==r.id){s.route=r.id;s.pg=1;s.q='';s.f={};s.pick=[];s.sort='';s.sub='';s.tab=''}
 return s
}
function pkPaged(p,list){
 const s=pkS(p),ps=Math.max(1,+s.ps||10)
 const pages=Math.max(1,Math.ceil(list.length/ps)),pg=Math.min(Math.max(1,+s.pg||1),pages)
 s.pageIds=list.slice((pg-1)*ps,pg*ps).map(x=>x&&x.id!==undefined?x.id:x).filter(x=>x!==undefined)
 return {pg,pages,total:list.length,size:ps,rows:list.slice((pg-1)*ps,pg*ps)}
}
function pkPager(p,r){
 const opts=[10,20,50].map(n=>`<option value="${n}" ${r.size===n?'selected':''}>${n}</option>`).join('')
 return `<div class="pager"><small>共 ${r.total} 条 · 每页 <select data-pfps="${p}" aria-label="每页条数">${opts}</select> 条 · 第 ${r.pg} / ${r.pages} 页</small><button type="button" class="text" data-act="pfPg" data-p="${p}" data-k="${r.pg-1}" ${r.pg<=1?'disabled':''}>上一页</button><button type="button" class="text" data-act="pfPg" data-p="${p}" data-k="${r.pg+1}" ${r.pg>=r.pages?'disabled':''}>下一页</button></div>`
}

// —— 展示零件 ——
const pkTag=(s,cls)=>`<span class="pkTag ${cls||''}">${esc(s)}</span>`
const PK_BADGE={'待发布':'info','待审核':'info','审核中':'info','已上架':'ok','在售':'ok','已发布':'ok','成功':'ok','已完成':'ok','已入库':'ok','已签收':'ok','已回复':'ok','已回答':'ok','已接受':'ok','已通过':'ok','运行中':'ok','已连接':'ok','正常':'ok','通过':'ok','发布中':'info','处理中':'info','进行中':'info','运输中':'info','待寄出':'info','待发货':'warn','待确认':'warn','待核价':'warn','核价中':'warn','需调价':'warn','编辑中':'warn','待回复':'warn','未回复':'warn','待回答':'warn','待提报':'warn','已提报':'info','待审核':'info','待处理':'warn','已暂停':'warn','发布失败':'bad','失败':'bad','已驳回':'bad','已拒绝':'bad','已取消':'bad','已下架':'bad','已结束':'','下架':'','已退款':'info','待核销':'warn','已核销':'ok','待结算':'warn','已结算':'ok','已归档':'','草稿 ':''}
const pkBadge=s=>`<span class="pkTag ${PK_BADGE[s]??'info'}">${esc(s)}</span>`
const pkKpi=items=>'<div class="stats pkStats">'+items.map(([k,v,sub])=>`<div class="card stat"><small>${k}</small><strong>${v}</strong>${sub?`<em class="pkSub">${sub}</em>`:''}</div>`).join('')+'</div>'
const pkBar=(v,max,cls='')=>`<div class="pkBar ${cls}"><i style="width:${Math.max(2,Math.min(100,((Number(v)||0)/(max||1))*100)).toFixed(1)}%"></i></div>`
const pkChart=(data,max,hi)=>{const m=max||Math.max(1,...data.map(d=>d[1]));return '<div class="pkChart">'+data.map(([l,v])=>`<div><b class="${hi&&hi(v)||''}" style="height:${Math.max(3,Math.round(v/m*78))}px"></b><small>${esc(l)}</small></div>`).join('')+'</div>'}
const pkTable=(head,rows,emptyText)=>'<div class="wrap"><table><thead><tr>'+head.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+(rows.length?rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join(''):`<tr><td colspan="${head.length}" class="muted">${esc(emptyText||'暂无数据')}</td></tr>`)+'</tbody></table></div>'
const pkCard=(t,body,tools='')=>`<article class="card"><div class="between"><div><h3>${t}</h3></div>${tools}</div>${body}</article>`
const pkChip=(p,f,val,label,on)=>`<button class="${on?'active':''}" data-act="pfFilter" data-p="${p}" data-f="${f}" data-k="${val}">${label}</button>`
const pkChips=(p,f,opts,cur)=>opts.map(([v,l])=>pkChip(p,f,v,l,(cur??'')===v)).join('')
const pkSel=(p,f,opts,cur)=>`<select data-pff="${f}" data-pfp="${p}" aria-label="筛选">${opts.map(([v,l])=>`<option value="${v}" ${(cur||'')===v?'selected':''}>${l}</option>`).join('')}</select>`
const pkSearch=(p,ph)=>`<span class="pkSearchIco">${icon('Search',14)}<input data-pfq="${p}" placeholder="${esc(ph||'搜索')}" value="${esc(pkS(p).q||'')}" aria-label="搜索"></span>`
const pkPick=(p,id)=>`<input type="checkbox" data-pfpick="${p}" data-k="${esc(id)}" ${(pkS(p).pick||[]).includes(id)?'checked':''} aria-label="勾选">`
const pkPickAll=(p,checked)=>`<input type="checkbox" data-pfpickall="${p}" ${checked?'checked':''} aria-label="全选">`
const pkBtn=(p,cmd,label,cls='text',extra='')=>`<button class="${cls}" data-act="pfDo" data-p="${p}" data-k="${cmd}" ${extra}>${label}</button>`
const pkGo=(p,cmd,label,key,cls='text')=>`<button class="${cls}" data-act="pfDo" data-p="${p}" data-k="${cmd}" data-key="${esc(key)}">${label}</button>`
const pkDetail=(p,kind,key,label)=>`<button class="text" data-act="pfDetail" data-p="${p}" data-sub="${esc(kind)}" data-k="${esc(key)}">${label||'详情'}</button>`
const pkRow=(k,v)=>`<tr><th style="text-align:left;width:150px;color:#5b6180;font-weight:500">${k}</th><td>${v}</td></tr>`
const pkKv=rows=>`<div class="wrap"><table><tbody>${rows.map(([k,v])=>pkRow(k,v)).join('')}</tbody></table></div>`
const pkOpt=(list,cur)=>list.map(x=>`<option value="${esc(x)}" ${x===cur?'selected':''}>${esc(x)}</option>`).join('')
const pkVal=id=>((document.getElementById(id)||{}).value||'').trim()
const pkStars=n=>'<span class="pkStars">'+'★'.repeat(Math.round(n))+'☆'.repeat(5-Math.round(n))+'</span>'

// 搜索框防抖：写各自平台的 state，重绘后把焦点和光标还给搜索框
let pkQTimer=null,pkQComposing=false
document.addEventListener('compositionstart',e=>{if(e.target.dataset&&e.target.dataset.pfq!==undefined)pkQComposing=true})
document.addEventListener('compositionend',e=>{
 if(!e.target.dataset||e.target.dataset.pfq===undefined)return
 pkQComposing=false;clearTimeout(pkQTimer)
 const el=e.target,p=el.dataset.pfq,v=el.value
 pkQTimer=setTimeout(()=>{const s=pkS(p);if(s.q===v)return;s.q=v;s.pg=1;render();const i=document.querySelector('#page input[data-pfq]');if(i){i.focus();try{i.setSelectionRange(i.value.length,i.value.length)}catch(_){}}},60)
})
document.addEventListener('input',e=>{
 const el=e.target
 if(!el.dataset||el.dataset.pfq===undefined||pkQComposing||e.isComposing)return
 const p=el.dataset.pfq,v=el.value;clearTimeout(pkQTimer)
 pkQTimer=setTimeout(()=>{const s=pkS(p);if(s.q===v)return;s.q=v;s.pg=1;render();const i=document.querySelector('#page input[data-pfq]');if(i){i.focus();try{i.setSelectionRange(i.value.length,i.value.length)}catch(_){}}},180)
})

// 下拉筛选 / 每页条数 / 勾选：input 不是 button，走 change
document.addEventListener('change',e=>{
 const el=e.target,ds=el.dataset||{}
 if(ds.pfps!==undefined){const s=pkS(ds.pfps);s.ps=+el.value||10;s.pg=1;return render()}
 if(ds.pff!==undefined){const s=pkS(ds.pfp);s.f[ds.pff]=el.value;s.pg=1;return render()}
 if(ds.pfpick!==undefined){const s=pkS(ds.pfpick),set=new Set(s.pick||[]);el.checked?set.add(ds.k):set.delete(ds.k);s.pick=[...set];return render()}
 if(ds.pfpickall!==undefined){const s=pkS(ds.pfpickall),set=new Set(s.pick||[]);(s.pageIds||[]).forEach(id=>el.checked?set.add(id):set.delete(id));s.pick=[...set];return render()}
})

// —— 共享动作分派：data-act 以 pf 开头，data-p 指明平台；写操作统一 data-act="pfDo" data-k="<命令>"，由平台 PLAT_DO[p][命令] 处理 ——
// 单页批次固定目标，提交时重新核对店铺、状态、责任与运单。
function pkFulDispatch(c,ids){
 const {db,policy,button}=c
 const rows=[...new Set(ids)].map(id=>pkById(db.orders,id)).filter(Boolean)
 const ready=rows.filter(o=>c.visible(o.shop)&&o.status==='待发货'&&policy(o).ship)
 if(!ready.length)return notify('没有当前可由卖家处理的订单')
 c.snapshot=ready.map(o=>({id:o.id,shop:o.shop,mode:policy(o).label}))
 const html=ready.map((o,i)=>{
  const a=policy(o)
  return `<section class="card"><b>${esc(o.id)} · ${esc(c.shop(o.shop).name)}</b><p>${esc(a.label)} · ${esc(o.product)} × ${esc(o.qty)}</p>
   <label>承运商 ID <input id="carrier${i}" value="${esc(a.carrier)}" ${a.assigned?'readonly':''}></label>
   <label>运单号 <input id="track${i}" value="${esc(c.prefix+'-DEMO-'+o.id)}" ${a.assigned?'readonly':''}></label></section>`
 }).join('')
 modal('核对发货 · '+ready.length+' 单','<p>本机模拟，每单一包。已排除 '+(rows.length-ready.length)+' 单。确认后等待物流扫描。</p>'+html+'<p role="alert" id="shipError"></p>'+button('ordConfirm','确认交接','','primary'))
}
function pkFulConfirm(c){
 const rows=c.snapshot||[],seen=new Set(c.db.orders.map(o=>String(o.tracking||'').trim().toUpperCase())),updates=[]
 const fail=msg=>{if($('#shipError'))$('#shipError').textContent=msg;else notify(msg)}
 if(!rows.length||roleOf()==='只读')return fail('无有效批次')
 for(const [i,x] of rows.entries()){
  const o=pkById(c.db.orders,x.id),a=o&&c.policy(o)
  const tracking=$('#track'+i)?.value.trim(),provider=$('#carrier'+i)?.value.trim()
  if(!o||o.shop!==x.shop||!c.visible(o.shop)||o.status!=='待发货'||!a.ship||a.label!==x.mode)return fail('范围或履约状态已变化，请重新选择')
  if(!provider||!tracking||tracking==='—'||seen.has(tracking.toUpperCase()))return fail('请逐单填写承运商与不重复的运单号')
  if(a.assigned&&(tracking!==c.prefix+'-DEMO-'+o.id||provider!==a.carrier))return fail('平台分配信息已变化')
  seen.add(tracking.toUpperCase())
  updates.push([o,{tracking,provider,status:'待揽收'}])
 }
 if(pkFulCommit(c,updates)){c.snapshot=null;dialog.close();render();notify('交接已登记，待承运商扫描')}
}
function pkFulCommit(c,updates){
 if(roleOf()==='只读'||!updates.length||updates.some(([row])=>!c.visible(row.shop)))return false
 const old=updates.map(([row])=>({...row}))
 updates.forEach(([row,next])=>Object.assign(row,next))
 try{localStorage.setItem(c.key,JSON.stringify(c.db));return true}
 catch(_){updates.forEach(([row],i)=>{for(const k of Object.keys(row))if(!(k in old[i]))delete row[k];Object.assign(row,old[i])});notify('保存失败，未改变状态');return false}
}
function pkFulReturn(c,id,action){
 const r=pkById(c.db.returns,id),o=r&&pkById(c.db.orders,r.orderId)
 if(!o||o.shop!==r.shop||!c.visible(o.shop)||!['已发货','已完成'].includes(o.status))return notify('原订单或履约状态不匹配，需核查')
 const policy=c.policy(o)
 if(!policy.decide&&['accept','refuse'].includes(action))return notify('等待平台处理')
 const step={accept:['待处理','已同意'],refuse:['待处理','已拒绝'],platform:['待处理','已同意'],received:['已同意','已收退件'],refund:['已收退件','已退款']}[action]
 if(!step||r.status!==step[0]||action==='platform'&&policy.decide)return notify('处理资格已变化')
 const updates=[[r,{status:step[1]}]]
 if(action==='refund'){
  if(!(r.amount>0&&r.amount<=o.amount))return notify('退款金额异常')
  updates.push([o,{status:r.amount===o.amount?'已退款':'部分退款',refund:r.amount}])
 }
 if(pkFulCommit(c,updates)){render();notify('退货 '+id+' · '+step[1])}
}
function pkFulReturnButtons(c,r){
 const o=pkById(c.db.orders,r.orderId),b=c.button
 if(!o||o.shop!==r.shop||['待发货','已取消','待揽收'].includes(o.status))return '核查原单'
 if(r.status==='待处理')return c.policy(o).decide?b('retAccept','同意退货',r.id)+b('retRefuse','拒绝',r.id):b('retPlatform','模拟平台同意',r.id)
 if(r.status==='已同意')return b('retReceive','模拟退件签收',r.id)
 if(r.status==='已收退件')return b('retRefund','模拟退款回执',r.id)
 return '—'
}
function pkFulOrderButton(c,o){
 const a=c.policy(o)
 if(o.status==='待揽收')return c.button('ordScan','模拟揽收',o.id)
 if(o.status!=='待发货')return ''
 return a.ship?c.button('ordShip',esc(a.label),o.id):'<small>'+esc(a.label)+'</small>'
}

function pkFulSummary(c){
 const shops=new Set(c.shops().map(s=>s.i))
 const count=c.db.orders.filter(o=>shops.has(o.shop)&&o.status==='待发货'&&c.policy(o).ship).length
 return {count,unit:'单',label:'待交接',route:c.prefix+'/订单与履约/发货'}
}
function pkFulActions(c){
 return {
  ordShip(d){pkFulDispatch(c,[d.key])},
  ordBulkShip(){pkFulDispatch(c,pkS(c.prefix).pageIds||[])},
  ordConfirm(){pkFulConfirm(c)},
  ordScan(d){
   const o=pkById(c.db.orders,d.key)
   if(o?.status==='待揽收'&&o.tracking&&c.policy(o).ship&&pkFulCommit(c,[[o,{status:'已发货'}]]))render()
  },
  retAccept(d){pkFulReturn(c,d.key,'accept')},
  retRefuse(d){pkFulReturn(c,d.key,'refuse')},
  retPlatform(d){pkFulReturn(c,d.key,'platform')},
  retReceive(d){pkFulReturn(c,d.key,'received')},
  retRefund(d){pkFulReturn(c,d.key,'refund')}
 }
}
const PLAT_DO={}
function platAct(d,b){
 const p=d.p,k=d.k||'',desc=window.TENGO_PLAT&&window.TENGO_PLAT[p]
 if(!desc)return
 const s=pkS(p)
 if(d.act==='pfPg'){s.pg=Math.max(1,+k||1);return render()}
 if(d.act==='pfTab'){s.tab=k;s.pg=1;s.pick=[];return render()}
 if(d.act==='pfSub'){s.sub=k;s.pg=1;s.pick=[];return render()}
 if(d.act==='pfFilter'){s.f[d.f]=s.f[d.f]===k?'':k;s.pg=1;return render()}
 if(d.act==='pfSort'){s.sort=s.sort===k?'':k;s.pg=1;return render()}
 if(d.act==='pfClear'){s.q='';s.f={};s.pg=1;return render()}
 if(d.act==='pfPickAll'){
  const ids=s.pageIds||[],pick=new Set(s.pick||[]),all=ids.every(id=>pick.has(id))
  ids.forEach(id=>all?pick.delete(id):pick.add(id));s.pick=[...pick];return render()
 }
 if(d.act==='pfDetail'){return desc.detail&&desc.detail(k,d.sub||'')}
 if(d.act==='pfDo'){
  if(roleOf()==='只读'||current.platform!==p)return notify('角色或平台已变化，无法执行')
  const fn=(PLAT_DO[p]||{})[k];return fn?fn(d):notify('未登记的操作：'+k)}
}

// 平台模块通用小流程：从列表里按 id 找记录
const pkById=(list,id)=>list.find(x=>x.id===id||x.no===id||x.sku===id)||null

// 范围（主体 / 市场 / 店铺）：按顶部筛选把店铺列表收窄成下标集合，平台页面用它过滤记录
const pkScopeSet=shops=>new Set(shops.filter(s=>(!state.owner||s.owner===state.owner)&&(!state.market||s.market===state.market)&&(!state.shop||s.name===state.shop)).map(s=>s.i))

// 平台页统一出口：路由切换时重置该平台的列表状态
function pkPage(p,r,first){
 pkInit(p,r)
 const desc=window.TENGO_PLAT[p]
 if(!desc)return empty('平台未注册')
 return desc.page(r,first)
}