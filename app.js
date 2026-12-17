const $=s=>document.querySelector(s)
const dialog=$('dialog')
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
function sidebar(){
 const pub=current.public
 const item=r=>link(r.id,(r.public?icon(r.icon):'')+r.name+reminder(r.name),current===r||current.detail&&r.name==='经营看板'?'nav active':'nav')
 const nav=pub?common.map(([g])=>`<label>${g}</label>`+routes.filter(r=>r.group===g).map(item).join('')).join(''):
 groups.map(([ic,g,list,first])=>{
   const id=list?g+'/'+(first||list.split(' ')[0]):g
   const open=state.open===g
   return `<div class="branch ${current.group===g?'on':''}">${link(id,icon(ic)+g+reminder(g),'group '+(current.id===id&&!list?'active':''))}
   ${list?`<button aria-label="展开或收起${g}" data-group="${g}" aria-expanded="${open}">${icon('ChevronRight',15)}</button>`:''}</div>`+
   (open&&list?'<div class="sub">'+routes.filter(r=>r.group===g&&!r.detail).map(item).join('')+'</div>':'')
 }).join('')
 const pos=$('nav')?.scrollTop||0
 $('aside').innerHTML=`<div class="brand"><i><svg width="24" height="24" viewBox="0 0 24 24"><path fill="white" d="M3 4h20l-3 5H4zm6 7h6l-3 10H6z"/></svg></i>Tengo <small>跨境</small></div>
 <div class="switch">${link('公共/选品市场',icon('LayoutGrid',16)+'公共工作台',pub?'active':'')}${link('经营概览/经营看板','<b>S</b>Shopee',pub?'':'active')}</div>
 <nav>${nav}</nav><div class="user"><i>MC</i><div>Miles Chen<small>管理员 · 演示空间</small></div>${link('公共/工作空间',icon('Settings'))}</div>`
 $('nav').scrollTop=pos
}
function select(key,label,items){
 return `<select aria-label="${label}" data-scope="${key}"><option value="">全部${label}</option>${[...new Set(items.map(s=>s[key==='shop'?'name':key]))].map(v=>`<option ${state[key]===v?'selected':''}>${v}</option>`).join('')}</select>`
}
function render(){
 sidebar()
 const owners=stores.filter(s=>!state.owner||s.owner===state.owner)
 const markets=owners.filter(s=>!state.market||s.market===state.market)
 $('header').innerHTML=`<button data-action="toggle" aria-label="切换导航">${icon('PanelLeft')}</button>
 <span class="crumb">${current.public?'公共工作台':'Shopee'}　/　${current.group}</span>
 <div class="scope">${current.public&&current.name!=='平台店铺'&&current.name!=='订单管理'?'':select('owner','主体',stores)+select('market','市场',owners)+select('shop','店铺',markets)+scopeTools()}</div>
 <button class="search" data-action="search" aria-label="搜索菜单">${icon('Search',16)}<span>搜索菜单　⌘ K</span></button><small class="demo">演示数据</small>`

 $('#page').innerHTML=content(current)
 if(state._qFocus){state._qFocus=false;const qi=document.querySelector('#page input[data-q]');if(qi){qi.focus();try{qi.setSelectionRange(qi.value.length,qi.value.length)}catch(_){}}}
 if(state._tplFocus){state._tplFocus=false;const ti=document.querySelector('#page input[data-tplq]');if(ti){ti.focus();try{ti.setSelectionRange(ti.value.length,ti.value.length)}catch(_){}}}
 document.title=current.name+' · Tengo'
}
function route(){
 const hash=decodeURIComponent(location.hash.slice(1))
 current=routes.find(r=>r.id===(legacyRoutes[hash]||hash))||routes[0]
 gpCtx=null
 state.open=current.group
 state.tab=current.name==='AI 自动化'?'任务中心':(state.pendingTab||'')
 state.pendingTab=''
 state.page=1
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
 input.oninput=()=>$('#results').innerHTML=routes.filter(r=>(r.group+r.name).includes(input.value.trim())).map(r=>link(r.id,r.name+'<small>'+(r.public?'公共':'Shopee')+' / '+r.group+'</small>','result')).join('')||'未找到页面'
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
document.addEventListener('click',e=>{
 if(innerWidth<=850&&document.body.classList.contains('mobile')&&!e.target.closest('aside')){document.body.classList.remove('mobile');return}
 const button=e.target.closest('button')
 if(!button)return
 const d=button.dataset
 if(d.act)return action(d)
 if(d.op)return handleOps(d)
 if(d.go)return go(d.go)
 if(d.group){
   state.open=state.open===d.group?'':d.group
   sidebar()
   $('nav .sub')?.scrollIntoView({block:'nearest'})
   return
 }
 if(d.action==='toggle')return document.body.classList.toggle(innerWidth<=850?'mobile':'collapsed')
 if(d.action==='search')return search()
 if(d.action==='close')return dialog.close()
 if(d.claim)return claim(+d.claim)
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
 if(d.brief){
   const p=products[d.brief]
   return modal('素材简报 · 本地模板',`<p>${p.name} · ${p.category}</p><p>主图：居中展示商品全貌，使用浅色背景。<br>细节图：展示实际材质与结构。<br>场景图：展示使用方式，避免添加未经核实的功能。</p>`)
 }
 if(d.add){
   if(db.box.includes(+d.add))return go('公共/产品采集')
   db.box.push(+d.add);save();notify('已加入公共采集箱')
 }
 for(const key of ['box','library','auth']){
   if(!d[key])continue
   const list=db[key==='auth'?'disabled':key],at=list.indexOf(+d[key])
   if(at<0)list.push(+d[key])
   else list.splice(at,1)
   save();notify('已更新本地演示数据')
 }
 if('tab' in d){state.tab=d.tab;state.page=1}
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
// 模板管理：搜索（独立于采集箱的 state.q）与定价模板试算
document.addEventListener('input',e=>{
 const el=e.target;if(!el.dataset)return
 if(el.id==='calcCost'){const t=db.templates.find(x=>x.id===el.dataset.calc),out=$('#calcOut');if(t&&out)out.innerHTML=pricingCalcHTML(t,el.value);return}
 if(el.dataset.tplq!==undefined){const v=el.value;clearTimeout(qTimer);qTimer=setTimeout(()=>{if((state.fTplQ||'')===v)return;state.fTplQ=v;state._tplFocus=true;render()},180)}
})
document.addEventListener('change',e=>{
 if(e.target.id==='fileInput')return handleUpload(e.target.files)
 const pick=e.target.dataset.pick
 if(pick){if(e.target.checked)picked.add(pick);else picked.delete(pick);return render()}
 if(e.target.dataset.pickall){visibleDraftIds.forEach(id=>e.target.checked?picked.add(id):picked.delete(id));return render()}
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
 if(e.target.dataset.sipickall){document.querySelectorAll('[data-sipick]').forEach(el=>{if(el.checked)siPicked.add(el.dataset.sipick);else siPicked.delete(el.dataset.sipick)});return render()}
 const fkey=e.target.dataset.filter
 if(fkey){state[fkey]=e.target.value;state.page=1;return render()}
 if(e.target.dataset.q!==undefined){const v=e.target.value;if(state.q===v)return;state.q=v;state.page=1;state._qFocus=true;return render()}
 const key=e.target.dataset.scope
 if(!key)return
 state[key]=e.target.value
 if(key==='user')try{localStorage.setItem('tengo.user',state.user)}catch(_){}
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
document.addEventListener('keydown',e=>{if(e.key!=='Enter'||!e.target.classList||!e.target.classList.contains('tierOptInput'))return;e.preventDefault();const b=e.target.parentElement&&e.target.parentElement.querySelector('.valAdd');if(b)b.click()})
document.addEventListener('keydown',e=>{
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();search()}
 if(e.key==='Escape')document.body.classList.remove('mobile')
})
window.addEventListener('hashchange',route)
route()
