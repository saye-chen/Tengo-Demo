// 内容运营原型。仅模拟本地状态，场次与媒体信号独立。
// 演示基准时间与活动营销模块一致：2026-12-17 15:00（UTC+8），泰国 / 越南按 UTC+7 为 14:00。
const STUDIO_NOW='2026-12-17T15:00'
const studio=(()=>{
 const items=i=>db.shopItems.filter(p=>p.shopIdx===i&&shopItemState(p)==='在售')
 const genStore=({i})=>{
   const p=items(i)[0]
   if(!p)return []
   const base=[true,false].flatMap(live=>[0,1,2].map(k=>{
     const age=[1+i,0,8+i][k],views=k===1?0:Math.round((4800+i*657)/(k+1)*(live?1:2.3))
     const onAir=live&&k===1&&i===0
     const rec={id:100+i*10+k+(live?0:5),live,i,item:p.itemId,name:p.name+' · '+(live?['新品体验夜','周末好物专场','人气返场']:['开箱实测','一分钟上手','日常使用指南'])[k],
      phase:k!==1?'done':live?(i===0?'on':'plan'):(i%2?'draft':'plan'),age,views,clicks:Math.floor(views*(.06+i*.008)),orders:Math.floor(views*(.003+i*.0005)),
      time:onAir?STUDIO_NOW:'2026-'+day(k===1&&(!live||i!==0)?1:-age).replace('/','-')+'T20:00',asset:clips[mediaIndex(p)],rights:true}
     // 进行中的演示场次（101）带开播以来的场中快照、1 个直播专属价与 1 张直播券，结束时原样沉淀为复盘数据
     if(onAir)Object.assign(rec,{views:1286,clicks:172,orders:19,special:[{id:p.itemId,price:Math.round(p.models[0].price*.82*100)/100,stock:30}],vouchers:[{name:'直播间满减券',type:'店铺券',amount:5,min:40,qty:100}]})
     return rec
   }))
   // 状态样本补齐（2026-12-21）：发布失败 / 待回查 / 已取消 各留若干条，分布在不同店铺，列表与统计不再只有 已发布 / 待发布 / 草稿
   const asset=clips[mediaIndex(p)]
   const extraDefs={2:[{key:'failed',live:false,phase:'failed',t:'开箱实测',age:2}],3:[{key:'cancel',live:true,phase:'cancel',t:'周末好物专场',age:2},{key:'failed',live:false,phase:'failed',t:'日常使用指南',age:4}],
     4:[{key:'pending',live:false,phase:'pending',t:'一分钟上手',age:0}],5:[{key:'failed',live:false,phase:'failed',t:'一分钟上手',age:2},{key:'cancel',live:false,phase:'cancel',t:'日常使用指南',age:3}],
     9:[{key:'pending',live:false,phase:'pending',t:'开箱实测',age:1}],10:[{key:'failed',live:false,phase:'failed',t:'日常使用指南',age:2}]}[i]||[]
   const extra=extraDefs.map((d,k)=>{
     const rec={id:100+i*10+8+k,live:d.live,i,item:p.itemId,name:p.name+' · '+d.t,phase:d.phase,age:d.age,views:0,clicks:0,orders:0,
      time:'2026-'+day(-Math.max(1,d.age)).replace('/','-')+'T20:00',asset,rights:true,_extra:true,
      rejected:d.phase==='failed'?[asset]:[],attempts:d.phase==='pending'?1:0,sentAt:d.phase==='pending'?Date.now()-90000:null,timeout:false,
      history:[{t:{failed:'回查失败：素材被平台拒绝，请更换素材后重新发布',pending:'已提交，等待回查结果',cancel:'取消排期'}[d.phase],at:'2026-12-'+String(17-Math.max(1,d.age)).padStart(2,'0')+' 20:05',actor:'u1'}]}
     return rec
   })
   return [...base,...extra]
 }
 // 旧缓存里已保存的 studioRows 只含旧店铺 / 旧状态：新店铺补全部内容行，已有店铺按 id 补入后加的状态样本（失败 / 待回查 / 已取消）
 const all=()=>{
   if(!Array.isArray(db.studioRows))db.studioRows=stores.flatMap(genStore)
   else{
     const have=new Set(db.studioRows.map(r=>r.id))
     stores.forEach(s=>{const hasStore=db.studioRows.some(r=>r.i===s.i);genStore(s).forEach(r=>{if((r._extra||!hasStore)&&!have.has(r.id)){db.studioRows.push(r);have.add(r.id)}})})
   }
   return db.studioRows
 }

 const L='直播管理',V='短视频管理'
 const ui={room:null,week:0,channel:'全部',dim:'类型',metric:'views',sort:'gmv',layout:'网格',search:'',filter:'全部',todoPage:0,schedPage:0,queuePage:0,rankPage:0,acctPage:0,acctRankPage:0}
 const ai={kw:'',si:null,item:'',mode:'视频',out:'短视频脚本',res:null,busy:false,chat:[]}
 // 本地上传素材：元数据（含缩略图）存 db.studioMedia，文件本体存 IndexedDB tengo-content/clips，仅本机可见
 const MEDIA_LIMIT={image:10*1024*1024,video:100*1024*1024,count:30}
 const mediaList=()=>{if(!Array.isArray(db.studioMedia))db.studioMedia=[];return db.studioMedia}
 const mediaById=id=>mediaList().find(m=>m.id===id)
 const mediaSize=n=>n>=1048576?(n/1048576).toFixed(1)+' MB':Math.max(1,Math.round(n/1024))+' KB'
 const shot=(d)=>String(Math.floor(d/60)).padStart(2,'0')+':'+String(Math.round(d%60||0)).padStart(2,'0')
 const clips=['云感耳机','蓝牙键盘','运动手表','通勤背包','阅读台灯','便携音箱','数码相机','纯棉短袖','移动电源','快充头','商品示意']
 const lookup=(i,id)=>db.shopItems.find(p=>p.shopIdx===i&&String(p.itemId)===String(id))
 // 每店引导成交客单价（演示）：新增的 SIP 附属店 / 3PF 非 PFF / 待授权店补齐，避免取到 undefined 变成 NaN
 const gUnit=i=>({0:129,1:98,2:74,3:148,4:115,5:86,6:92,7:118,8:104}[i]??99)
 const available=(i,id)=>items(i).includes(lookup(i,id))
 // Shopee 官方口径：直播关联商品最多 200 个、主推 / 专属价最多 50 个；单条 Shopee Video 最多 6 个商品标签、时长 3–60 秒
 const LIMIT={related:200,show:50,videoTags:6,voucher:10}
 const itemPrice=(i,id)=>lookup(i,id)?.models?.[0]?.price||0
 const itemStock=(i,id)=>sum(lookup(i,id)?.models||[],'stock')
 const blocked=i=>db.disabled.includes(i)
 const zone=i=>['TH','VN'].includes(stores[i].code)?'UTC+7':'UTC+8'
 const localNow=i=>'2026-12-17T'+(zone(i)==='UTC+7'?'14':'15')+':00'
 const iso=d=>new Date(Date.UTC(2026,11,17+d)).toISOString().slice(0,10)
 const weekday=d=>'日一二三四五六'[new Date(d+'T00:00:00').getDay()]
 const benchmark=`基准时间 2026-12-17 15:00（UTC+8）· 泰国 / 越南为 14:00`
 const stamp=t=>t?t.slice(5,16).replace('T',' '):'未排期'
 // 场中计时：相对模拟开播时刻的真实秒数，只用于时间轴与“已开播”展示
 const elapsed=r=>{const s=Math.max(0,Math.floor((Date.now()-(r.startedAt||Date.now()))/1000));return '+'+String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')}
 const fmt=n=>Math.round(n).toLocaleString('zh-CN')
 const ratio=(x,y)=>y?(100*x/y).toFixed(2)+'%':'—'
 const sum=(a,k)=>a.reduce((t,r)=>t+r[k],0)
 // 商品插画索引：13 款商品按 sourceProduct 对应 11 个插画（移动电源 → 8、快充头 → 9、保温杯 → 10）
 const mediaIndex=p=>({0:0,1:1,2:2,3:3,4:4,7:5,5:6,10:7,8:8,11:8,12:9,6:10}[p?.sourceProduct]??({8801003:8,8806003:9}[p?.itemId]??10))
 const artOf=p=>mediaIndex(p)
 const itemName=(i,id)=>lookup(i,id)?.name||String(id)
 const siteCur=i=>siteCurrency[stores[i]?.code]||'CNY'
 const priceText=(i,p)=>{const m=p?.models?.[0];return m?fmtCur(m.price,siteCur(i)):'—'}
 const cnyPrice=(i,p)=>{const m=p?.models?.[0];return m?m.price/(rates[siteCur(i)]?.[1]||1):gUnit(i)}
 // 成交额按关联商品当前在售价折算为人民币，商品改价后内容分析同步变化
 const unitPrice=(i,ids)=>{const ps=(ids||[]).map(id=>({id,p:lookup(i,id)})).filter(x=>x.p&&available(i,x.id)).map(x=>x.p);return ps.length?ps.reduce((t,p)=>t+cnyPrice(i,p),0)/ps.length:gUnit(i)}
 const coverMeta=r=>{const p=lookup(r.i,r.item??r.ids?.[0]);return {title:r.name||p?.name||'未命名内容',shop:stores[r.i]?.code||'',kind:r.live?'live':'video',sub:p?.name||''}}
 const imageURL=r=>r.photo&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(r.photo)?r.photo:r.file&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(r.frame||'')?r.frame:studioArt(r.art||0,r.cover||0,coverMeta(r))
 const img=(r,c='')=>`<img class="sx-img ${c}" src="${imageURL(r)}" alt="${esc(r.name||'内容封面')}">`
 const pimg=(i,p,c='')=>`<img class="sx-img ${c}" src="${studioArt(artOf(p),p?.itemId%3||0,{title:p?.name||'商品素材',shop:stores[i]?.code||'',kind:'product',sub:p?`${priceText(i,p)} · 库存 ${sum(p.models||[],'stock')}`:''})}" alt="${esc(p?.name||'商品素材')}">`
 const b=(a,t,id='',c='sx-btn',extra='')=>`<button type="button" class="${c}" data-studio="${a}" data-id="${esc(id)}" ${extra}>${t}</button>`
 const primary=(a,t,id='')=>b(a,t,id,'primary')
 const plain=(a,t,id='')=>b(a,t,id,'text')
 const flex=(...parts)=>`<div class="sx-row">${parts.join('')}</div>`
 const line=(...parts)=>`<div class="sx-line">${parts.join('')}</div>`
 const card=(t,body,tool='')=>`<section class="sx-box">${line(`<h3>${t}</h3>`,tool)}${body}</section>`
 const note=t=>`<small>${t}</small>`
 const phase=r=>({draft:'草稿',plan:r.live?'待开播':'已排期',on:'场次进行中',done:r.live?'已结束':'已发布',pending:'待回查',failed:'发布失败',cancel:'已取消'})[r.phase]
 const tag=r=>`<span class="sx-tag sx-${r.phase}">${phase(r)}</span>`
 const shop=r=>stores[r.i].name
 const kind=r=>r.live?'直播':'短视频'
 const date=r=>r.actual||r.time
 const isScoped=r=>scoped().some(s=>s.i===r.i)
 function rows(){
   for(const r of all()){
     r.ids??=r.live&&r.phase!=='done'?Array.from(new Set([r.item,...items(r.i).map(p=>p.itemId)].filter(Boolean))):[r.item].filter(Boolean)
     r.art??=mediaIndex(lookup(r.i,r.item))
     r.cover??=r.id%3
     if(/^示例素材 /.test(r.asset)){
       const old=r.asset;r.asset=clips[r.art]
       if(r.rejected?.includes(old))r.rejected.push(r.asset)
     }
     r.history??=[]
     r.special??=[];r.vouchers??=[];r.timeline??=[];r.pin??=null
     r.rejected??=r.phase==='failed'?[r.asset]:[]
     r.gmv=r.orders*unitPrice(r.i,r.ids)
     if(r.show&&!r.speaking)r.speaking=r.item
   }
   return all().filter(isScoped)
 }
 const issue=r=>blocked(r.i)?'店铺授权失效':!r.ids.length||r.ids.some(id=>!available(r.i,id))?'请更换缺货或下架商品':!r.rights?'请确认素材授权':!r.live&&(r.rejected.includes(r.asset)||db.studioRejected?.some(x=>x.i===r.i&&x.asset===r.asset)||all().some(x=>x.i===r.i&&x.rejected?.includes(r.asset)))?'请更换被拒素材':''
 const history=(r,t)=>{r.history.unshift({t,at:nowStr(),actor:state.user});log(r.i,kind(r)+' · '+t+' · '+r.name,{contentId:r.id})}
 const active=a=>a.filter(r=>!['done','cancel'].includes(r.phase)).sort((x,y)=>['on','failed','pending','plan','draft'].indexOf(x.phase)-['on','failed','pending','plan','draft'].indexOf(y.phase)||x.time.localeCompare(y.time))
 const count=(data,p)=>data.filter(r=>r.phase===p).length
 const labels={views:'观看次数',clicks:'商品点击',orders:'引导订单',gmv:'引导成交额'}
 const value=(v,k)=>k==='gmv'?money(v):fmt(v)
 const totals=(a,k)=>value(sum(a,k),k)
 const inPeriod=a=>a.filter(r=>r.phase==='done'&&date(r)?.slice(0,10)>=iso(1-state.days)&&date(r).slice(0,10)<=iso(0))
 function nav(name,tab=''){
   dialog.close()
   if(current.name!==name){state.pendingTab=tab;go('内容运营/'+name)}
   else{state.tab=tab;render();window.scrollTo(0,0)}
 }
 function entry(r){
   return `<div class="sx-entry">${img(r)}<div><b>${esc(r.name)}</b>${note(`${shop(r)} · ${stamp(date(r))}`)}</div></div>`
 }
 const inspect=r=>plain('view',r.phase==='on'?'进入中控':r.phase==='pending'?'回查结果':r.phase==='failed'?'处理失败':r.phase==='done'?'查看详情':'查看',r.id)
 const editable=r=>['draft','plan','failed','cancel'].includes(r.phase)
 const controls=r=>`<div class="sx-row" role="group" aria-label="${esc(r.name)}">${inspect(r)}${editable(r)?plain('edit','编辑',r.id):''}</div>`
 const blank=(t='当前范围暂无内容')=>`<div class="sx-blank">${icon('Inbox',28)}${t}</div>`
 const PER=8
 const pageOf=(list,key,size=PER)=>{const pages=Math.max(1,Math.ceil(list.length/size)),p=Math.min(Math.max(0,ui[key]||0),pages-1);ui[key]=p;return {items:list.slice(p*size,p*size+size),p,pages,total:list.length}}
 const pager=(r,act)=>r.pages>1?`<div class="sx-pager"><small>第 ${r.p+1} / ${r.pages} 页 · 共 ${r.total} 条</small><div class="sx-row">${b(act,'← 上一页',r.p-1,'sx-btn',r.p?'':'disabled')}${b(act,'下一页 →',r.p+1,'sx-btn',r.p<r.pages-1?'':'disabled')}</div></div>`:''
 const pill=(label,val,tone='')=>`<div class="sx-pill ${tone}"><small>${label}</small><b>${val}</b></div>`
 const pills=list=>`<div class="sx-pills">${list.map(([l,v,t])=>pill(l,v,t)).join('')}</div>`
 function queue(a){
   return a.length?a.map(r=>`<div class="sx-task">${entry(r)}<div>${tag(r)}${issue(r)?note(issue(r)):''}</div>${controls(r)}</div>`).join(''):blank('待办已清空')
 }
 // —— 店铺账号维度：内容账号 = 已授权店铺账号（Shopee seller 账号 / shop），直播与视频都归属该店铺账号 ——
 function acctList(a){
   const from=iso(-6),to=iso(0)
   return scoped().map(s=>{
     const rs=a.filter(r=>r.i===s.i),done=rs.filter(r=>r.phase==='done'&&date(r)?.slice(0,10)>=from&&date(r)?.slice(0,10)<=to)
     const liveDone=done.filter(r=>r.live),videoDone=done.filter(r=>!r.live)
     const auth=!blocked(s.i),week=done.length
     const health=!auth?'待授权':!week?'停更':week<2?'偏弱':'活跃'
     return {i:s.i,s,all:rs,on:rs.filter(r=>r.phase==='on').length,lplan:rs.filter(r=>r.live&&r.phase==='plan').length,vplan:rs.filter(r=>!r.live&&r.phase==='plan').length,
       draft:rs.filter(r=>r.phase==='draft').length,pending:rs.filter(r=>r.phase==='pending').length,failed:rs.filter(r=>r.phase==='failed').length,
       week,liveCnt:liveDone.length,videoCnt:videoDone.length,views:sum(done,'views'),clicks:sum(done,'clicks'),orders:sum(done,'orders'),gmv:sum(done,'gmv'),auth,health}
   })
 }
 const acctTag=x=>`<span class="sx-at sx-at-${x.health==='活跃'?'ok':x.health==='待授权'?'off':x.health==='停更'?'idle':'weak'}">${x.health}</span>`
 const acctMeta=x=>note(`${x.s.code} · ${x.s.type} · ${x.s.owner} · shop ${x.s.shopId}`)
 function accountCard(a){
   const list=acctList(a).sort((x,y)=>y.gmv-x.gmv||y.week-x.week||x.i-y.i),pg=pageOf(list,'acctPage',6)
   const body=table(['店铺账号','近 7 天直播 / 视频','进行中 / 待排期','观看','引导成交','转化率','健康度',''],
     pg.items.map(x=>[`<b>${esc(x.s.name)}</b>${acctMeta(x)}`,
       `直播 ${x.liveCnt} 场 · 视频 ${x.videoCnt} 条`,
       x.on?`<span class="sx-tag sx-on">直播中 ${x.on}</span>`:`待开播 ${x.lplan} · 待发布 ${x.vplan}`,
       fmt(x.views),money(x.gmv),ratio(x.orders,x.views),acctTag(x),
       flex(plain('acctGo','直播',x.i+':live'),plain('acctGo','视频',x.i+':video'))]))
   return card(`店铺账号表现 · ${list.length}`,body+pager(pg,'acctPage'),note('一个已授权店铺 = 一个 Shopee 内容账号（直播 + Shopee Video 共用店铺账号主页）；近 7 天无发布记「停更」，仅 1 条记「偏弱」'))
 }
 function acctStrip(a,live){
   const list=acctList(a).sort((x,y)=>x.i-y.i),cur=state.shop||''
   // 第一个位置放店铺筛选下拉：10+ 个账号时不用横向滑动找店铺，选中即筛选该账号
   const pick=`<label class="sx-achip sx-afilter"><span><b>${icon('Images',15)} 切换店铺账号</b><small>共 ${list.length} 个店铺授权账号</small></span><select id="sxAcctSel" aria-label="筛选店铺账号"><option value="">全部账号（${list.length} 家）</option>${list.map(x=>`<option value="${esc(x.s.name)}" ${x.s.name===cur?'selected':''}>${esc(x.s.name)} · ${x.s.code}</option>`).join('')}</select></label>`
   const chips=list.map(x=>{
     const on=x.s.name===cur
     const bits=live?[[x.on,`直播中 ${x.on}`],[x.lplan,`待开播 ${x.lplan}`],[x.draft,`草稿 ${x.draft}`]]:[[x.vplan,`待发布 ${x.vplan}`],[x.pending,`待回查 ${x.pending}`],[x.draft,`草稿 ${x.draft}`]]
     const stat=bits.filter(b=>b[0]).map(b=>b[1]).join(' · ')||'暂无待办'
     return `<button type="button" class="sx-achip${on?' on':''}${x.failed?' warn':''}" data-studio="acctPick" data-id="${x.i}" role="tab" aria-selected="${on}" title="${esc(x.s.name)} · ${x.s.code} · ${x.s.type} · shop ${x.s.shopId}"><b>${esc(x.s.name)}</b><span class="sx-acode">${x.s.code}</span>${acctTag(x)}<small>${stat}</small><small class="sx-aweek">近 7 天 ${x.week} 条 · 直播 ${x.liveCnt} / 视频 ${x.videoCnt}</small></button>`
   }).join('')
   return `<div class="sx-accts" role="tablist" aria-label="店铺账号">${pick}${chips}</div>`+note('店铺账号 = Shopee 店铺授权账号（seller 账号）；用左侧下拉直接切换店铺账号，或点账号卡片只看该账号的直播 / 视频')
 }
 function home(a){
   const done=inPeriod(a),todo=active(a),live=done.filter(r=>r.live),top=done.slice().sort((x,y)=>y.gmv-x.gmv)[0],tp=pageOf(todo,'todoPage')
   return `${pills([['进行中场次',count(a,'on'),'live'],['待开播 / 待发布',count(a,'plan'),'info'],['待回查',count(a,'pending'),'warn'],['发布失败',count(a,'failed'),'danger'],['草稿',count(a,'draft')]])}
     <section class="sx-summary">
     <div>${note('近 '+state.days+' 天完成的内容 · 累计引导成交')}<strong>${totals(done,'gmv')}</strong>
     ${flex('直播 '+totals(live,'gmv'),'短视频 '+totals(done.filter(r=>!r.live),'gmv'))}
     <div class="sx-split"><i style="width:${sum(live,'gmv')/(sum(done,'gmv')||1)*100}%"></i></div></div>
     ${['views','clicks','orders'].map(k=>`<div>${note(labels[k])}<b>${totals(done,k)}</b></div>`).join('')}
     ${plain('nav','深入分析 ↗','内容分析')}</section>
     <div class="sx-columns"><div>${card('运营待办 · '+todo.length,queue(tp.items)+pager(tp,'todoPage'),plain('nav','查看日历 →','内容日历'))}</div><div>
     ${card('快速开始',`<div class="sx-shortcuts">${b('liveNew',icon('Camera',23)+'策划直播')}${b('videoNew',icon('Clapperboard',23)+'制作视频')}${b('nav',icon('Images',23)+'选取素材','内容素材库')}${b('tab',icon('ChartNoAxesCombined',23)+'直播中控','直播控制台')}</div>`)}
     ${top?card('成交领先',`<div class="sx-winner">${img(top)}<div>${note(kind(top)+' · '+shop(top))}<h3>${esc(top.name)}</h3><strong>${money(top.gmv)}</strong>${plain('copy','复用内容 →',top.id)}</div></div>`):''}
     ${card('发布健康度',line('待回查',count(a,'pending')+' 条')+line('发布失败',count(a,'failed')+' 条')+line('待修复',todo.filter(issue).length+' 条')+line('可取消排期',count(a,'plan')+' 条')+line('草稿',count(a,'draft')+' 条'))}
     </div></div>
     ${accountCard(a)}`
 }
 function calendar(a){
   // 周一起始：2026-12-14（周一）— 12-20（周日）为本周
   const days=Array.from({length:7},(_,i)=>iso(ui.week*7-3+i))
   const dayList=d=>a.filter(r=>!['draft','cancel'].includes(r.phase)&&date(r)?.startsWith(d)).sort((x,y)=>date(x).localeCompare(date(y)))
   const all=days.flatMap(dayList),CAP=5
   return card(`${days[0]} — ${days[6].slice(5)}${ui.week?` · ${ui.week<0?'上':'下'} ${Math.abs(ui.week)} 周`:''}`,`<div class="sx-weekHead">${note(`本周共 ${all.length} 条 · 直播 ${all.filter(r=>r.live).length} 场 · 短视频 ${all.filter(r=>!r.live).length} 条 · 每格显示 ${CAP} 条，超出在格内上下滑动`)}<div class="sx-row">${b('week','← 上一周',-1)}${b('week','回到本周',0)}${b('week','下一周 →',1)}</div></div><div class="sx-week">${days.map(d=>{
     const events=dayList(d)
     return `<section class="${d===iso(0)?'today':''}${events.length?'':' empty'}"><strong>周${weekday(d)}<em>${d.slice(8)}${d===iso(0)?' · 今天':''}</em>${events.length?`<span>${events.length}</span>`:''}</strong><div class="sx-events" tabindex="0" aria-label="${d} 当日排期，可上下滑动">${events.map(r=>b('view',`<i>${date(r).slice(11,16)} · ${kind(r)}</i><b>${esc(r.name)}</b><small>${esc(shop(r))} · ${phase(r)}</small>`,r.id,'sx-event '+(r.live?'stream':''))).join('')||`<span class="sx-weekNone">无排期</span>`}</div>${b('day','＋ 排期',d,'text sx-add')}</section>`
   }).join('')}</div>`,note('店铺当地时间 · 紫色为短视频，珊瑚色为直播 · 周一为每周第一天 · 不含草稿和已取消记录'))
 }
 // —— 内容素材库：商品素材（在线商品自动聚合）+ 本地上传图片 / 视频 + AI 创作框 ——
 function aiShops(){return scoped().filter(s=>!blocked(s.i)&&items(s.i).length)}
 function aiPick(){
   const shops=aiShops();if(!shops.length)return null
   const s=shops.find(x=>x.i===ai.si)||shops[0];ai.si=s.i
   const list=items(s.i),p=list.find(x=>String(x.itemId)===String(ai.item))||list[0];ai.item=p.itemId
   return {s,p}
 }
 const AI_MODES=['视频','图片']
 function aiMake(si,p){
   const kw=ai.kw.trim()||'日常好用',name=p.name,short=name.replace(/[（(].*?[)）]/g,''),price=priceText(si,p),stock=sum(p.models||[],'stock')
   const mode=ai.mode==='图片'?'图片':'视频',out=mode==='图片'?'商品主图':'短视频脚本'
   const hook=mode==='图片'?`${short} · ${kw}`:`${short}，我最想先说的就是「${kw}」。`
   const points=[`场景：${stores[si].name} 在售的 ${short}，${price}，现货 ${stock} 件`,'细节：上手第一感受、做工与日常使用习惯',`体验：${kw} 在实际使用里到底解决什么问题`]
   const talk=`${hook} ${points[1]}。 ${points[2]}，这也是我推荐它的原因。想要的话点左下角商品卡，${short} 现在 ${price}，库存不多，先到先得。`
   const shots=[
     {t:'00–03s',scene:`${short} 特写，手持入镜`,sub:`${short}｜${kw}`,talk:`${short}，${kw}。`},
     {t:'03–08s',scene:'使用场景演示（桌面 / 通勤）',sub:'真实场景 · 细节实拍',talk:`${points[1]}。`},
     {t:'08–12s',scene:'痛点对比 + 效果特写',sub:kw,talk:`${points[2]}。`},
     {t:'12–15s',scene:'商品卡引导 + 价格字幕',sub:`${price} · 现货 ${stock} 件`,talk:`点左下角商品卡，${short} 现在 ${price}。`}
   ]
   const title=mode==='图片'?`${short} 商品主图｜${kw}`:`${short} 真实上手：${kw}`
   const tags=['#'+short.replace(/\s+/g,''),'#'+(kw.replace(/[\s#，。,.]+/g,'')||'好物推荐'),'#好物分享'].join(' ')
   const artNote=mode==='图片'
     ?[`构图：商品居中占画面约 60%，浅色渐变背景突出${short}`,`卖点文案：左上角利益点「${kw}」，底部价格角标 ${price}`,`规格：9:16 竖屏 1080×1920，可直接用作视频封面`]
     :[`节奏：前 3 秒抛出「${kw}」钩子，中段场景演示，尾段价格与商品卡引导`,`镜头：4 镜 × 15 秒竖屏，字幕随口播切换`,`素材：商品图为在线商品实时主图，可再上传本地图片 / 视频替换`]
   return {si,item:p.itemId,mode,out,title,hook,talk,points,shots,tags,artNote,art:artOf(p),cover:0}
 }
 function aiDraftRow(res,p,asset){
   const rec={id:Date.now()*100+(serial++%100),i:res.si,live:false,ids:[p.itemId],item:p.itemId,name:res.title,script:res.talk,host:'',local:'',time:iso(1)+'T20:00',art:res.art,cover:res.cover,asset,file:null,fileName:'',frame:null,photo:null,photoId:null,photoName:'',rights:true,phase:'draft',actual:'',views:0,clicks:0,orders:0,rejected:[],history:[],attempts:0,special:[],vouchers:[],timeline:[],pin:null}
   all().unshift(rec);return rec
 }
 function aiCard(){
   const pick=aiPick()
   if(!pick)return card('AI 创作',note('当前筛选范围没有可用的已授权店铺或商品，请调整顶部筛选'))
   const {s,p}=pick,res=ai.res,shops=aiShops(),mode=ai.mode==='图片'?'图片':'视频',busy=ai.busy,chat=ai.chat||[]
   const EX=['通勤路上降噪很稳','3 秒就能上手','装进背包就走','送人很有面']
   const bubbles=chat.length?chat.map(m=>m.role==='u'
       ?`<div class="sx-bubble me"><div>${esc(m.text)}</div></div>`
       :`<div class="sx-bubble ai"><span class="sx-bubbleIco">${icon('Sparkles',13)}</span><div>${esc(m.text)}${m.meta?`<small>${esc(m.meta)}</small>`:''}</div></div>`).join('')
     :`<div class="sx-bubble ai"><span class="sx-bubbleIco">${icon('Sparkles',13)}</span><div>你好，我是 AI 创作助手。说说商品的一个卖点或使用场景，选好店铺与商品，点「一键创作」—— 我会生成可实时预览的视频或图片方案。<small>例：通勤路上降噪很稳，续航 30 小时</small></div></div>`
   const chatPanel=`<div class="sx-aiPanel sx-aiChat">
     <div class="sx-aiChatHead">${line(`<h4>${icon('Sparkles',16)} AI 创作对话</h4>`,note(`已对话 ${chat.length} 条`))}</div>
     <div class="sx-chat" id="sxAiChat" aria-live="polite">${bubbles}</div>
     <div class="sx-aiExamples">${EX.map(x=>b('aiKwOk',x,x,'sx-chip'+(ai.kw===x?' on':''))).join('')}</div>
     <div class="sx-composer"><textarea id="sxAiKw" maxlength="120" rows="2" placeholder="输入卖点或使用场景，回车发送；例如：通勤路上降噪很稳">${esc(ai.kw)}</textarea>${b('aiSend',icon('ArrowRight',17),'','sx-send','aria-label="发送并一键创作" title="发送并一键创作"')}</div>
     <div class="sx-aiPick">
       <div class="sx-aiRow"><label><span>店铺</span><select id="sxAiShop">${shops.map(x=>`<option value="${x.i}" ${x.i===s.i?'selected':''}>${esc(x.name)}</option>`).join('')}</select></label>
       <label><span>主推商品</span><select id="sxAiItem">${items(s.i).map(x=>`<option value="${x.itemId}" ${x.itemId===p.itemId?'selected':''}>${esc(x.name)} · ${priceText(s.i,x)}</option>`).join('')}</select></label></div>
       <div class="sx-aiGo">
         <div class="sx-seg" role="group" aria-label="产出类型">${AI_MODES.map(x=>b('aiMode',`${icon(x==='视频'?'Clapperboard':'Images',15)}<b>${x}</b>`,x,x===mode?'on':'',`aria-pressed="${x===mode}"`)).join('')}</div>
         ${b('aiGen',busy?'创作中…':'✦ '+(res?'重新一键创作':'一键创作'),'','primary sx-go')}
       </div>
       ${note('本地模板生成：标题 · 口播文案 · 15 秒分镜 · 9:16 画面建议，不发起外部请求。')}
     </div>
   </div>`
   const steps=['解析卖点与商品信息','生成脚本与卖点结构','匹配商品构图与节奏','合成 9:16 竖屏预览']
   let stage
   if(busy){
     stage=`<div class="sx-stageIdle sx-rendering"><div class="sx-phone is-loading"><i></i></div><b>AI 正在实时渲染…</b><div class="sx-renderSteps">${steps.map((t,i)=>`<span style="--i:${i}"><i>${i+1}</i>${t}</span>`).join('')}</div><div class="sx-progress"><i></i></div>${note('本地模板模拟渲染，不发起外部请求')}</div>`
   }else if(!res){
     stage=`<div class="sx-stageIdle"><div class="sx-phone is-empty"><i>${icon('Sparkles',26)}</i><span>9:16</span></div><b>等待创作指令</b>${note('在左侧输入卖点、选好店铺与商品，选「视频 / 图片」后点击「一键创作」')}<div class="sx-stageChips"><span>${icon('Clapperboard',13)} 15 秒竖屏视频</span><span>${icon('Images',13)} 9:16 商品主图</span><span>${icon('Check',13)} 可带入编辑器 / 存草稿</span></div></div>`
   }else{
     const isImg=res.mode==='图片'
     stage=`<div class="sx-stageRes">
       <div class="sx-stageHead"><div><span class="sx-aiTag">${esc(res.out)} · 9:16</span><h3>${esc(res.title)}</h3></div><span class="sx-liveDot">● 渲染完成</span></div>
       <div class="sx-stageBody">
         <div class="sx-preview">
           <div class="sx-phone is-done">${pimg(s.i,p)}<span class="sx-phoneTime">${isImg?'1080×1920':'00:15'}</span>${isImg?'':'<span class="sx-phonePlay">▶</span>'}</div>
           <small>${isImg?'商品主图 · 9:16 竖屏':'视频封面 · 15 秒竖屏'}</small>
         </div>
         <div class="sx-stageInfo">
           <section><label>${isImg?'主图文案':'开场钩子'}</label><p>${esc(res.hook)}</p></section>
           ${isImg?`<section><label>画面构成</label><div class="sx-aiShots">${res.artNote.map((t,i)=>`<div><i>0${i+1}</i><span><b>${['构图','文案','规格'][i]}</b><small>${esc(t.split('：').slice(1).join('：')||t)}</small></span></div>`).join('')}</div></section>`
           :`<section><label>15 秒分镜</label><div class="sx-aiShots">${res.shots.map(x=>`<div><i>${x.t}</i><span><b>${esc(x.scene)}</b><small>字幕：${esc(x.sub)}</small></span></div>`).join('')}</div></section>
           <section><label>口播文案</label><p class="sx-clamp">${esc(res.talk)}</p></section>`}
           <section><label>话题</label><p class="sx-aiTags">${esc(res.tags)}</p></section>
         </div>
       </div>
       <div class="sx-aiActions">${primary('aiUse',isImg?'用作视频封面':'带入视频编辑器')}${b('aiDraft','存为草稿')}${isImg?'':primary('aiVideo',ai.busy?'生成中…':'▶ 一键生成视频草稿')}${plain('aiReset','清空重来')}</div>
     </div>`
   }
   return `<section class="sx-box sx-ai"><div class="sx-line"><h3>${icon('Sparkles',18)} AI 创作</h3><span class="sx-aiBeta">演示占位 · 不接外部模型</span></div><div class="sx-aiGrid">${chatPanel}<div class="sx-aiPanel sx-aiStage"><div class="sx-stageBar">${line(`<b>实时渲染框</b>`,note(busy?'渲染中':res?'已完成':'待创作'))}</div>${stage}</div></div></section>`
 }
 function mediaCard(m){
   const imgTag=`<img class="sx-img" src="${m.thumb}" alt="${esc(m.name)}">`
   if(m.kind==='image')return `<section class="sx-media"><div class="sx-mthumb">${b('mview',imgTag,m.id,'sx-open',`aria-label="查看 ${esc(m.name)}"`)}<span class="sx-tag sx-mtype">图片</span></div><h3>${esc(m.name)}</h3>${note(`图片 · ${m.w}×${m.h} · ${mediaSize(m.size)} · ${m.at} 本地上传`)}${line(plain('mview','查看',m.id),plain('mcover','用作视频封面',m.id),plain('mDel','删除',m.id))}</section>`
   const warn=m.dur<3||m.dur>60
   return `<section class="sx-media"><div class="sx-mthumb">${b('mview',imgTag,m.id,'sx-open',`aria-label="查看 ${esc(m.name)}"`)}<span class="sx-tag sx-mtype sx-mvideo">▶ 视频</span><span class="sx-mdur">${shot(m.dur)}</span></div><h3>${esc(m.name)}</h3>${note(`视频 · ${m.w}×${m.h} · ${shot(m.dur)} · ${mediaSize(m.size)}${warn?' · 非 Shopee Video 3–60 秒':''} · ${m.at} 本地上传`)}${line(plain('mview','查看',m.id),plain('muse','带入视频编辑器',m.id),plain('mDel','删除',m.id))}</section>`
 }
 function library(){
   const media=mediaList(),seen=new Set(),picks=[]
   for(const s of scoped())for(const p of items(s.i)){if(seen.has(p.name))continue;seen.add(p.name);picks.push({i:s.i,p})}
   const tabs=['全部','商品素材','我的图片','我的视频']
   const imgN=media.filter(m=>m.kind==='image').length,vidN=media.filter(m=>m.kind==='video').length
   const counts={全部:picks.length+media.length,商品素材:picks.length,我的图片:imgN,我的视频:vidN}
   if(!tabs.includes(ui.mtab))ui.mtab='全部'
   const list=ui.mtab==='商品素材'?picks.map(({i,p})=>({t:'p',i,p})):ui.mtab==='我的图片'?media.filter(m=>m.kind==='image').map(m=>({t:'m',m})):ui.mtab==='我的视频'?media.filter(m=>m.kind==='video').map(m=>({t:'m',m})):[...media.slice().reverse().map(m=>({t:'m',m})),...picks.map(({i,p})=>({t:'p',i,p}))]
   const pg=pageOf(list,'mpage',8)
   const grid=pg.items.length?`<div class="sx-gallery">${pg.items.map(x=>x.t==='m'?mediaCard(x.m):`<section><div class="sx-mthumb">${pimg(x.i,x.p)}<span class="sx-tag sx-mtype">商品</span></div><h3>${esc(x.p.name)}</h3>${note(stores[x.i].name+' · '+priceText(x.i,x.p)+' · 库存 '+sum(x.p.models,'stock'))}${line(plain('fromAsset','制作视频',x.i+':'+x.p.itemId),plain('fromLive','策划直播',x.i+':'+x.p.itemId))}</section>`).join('')}</div>`:blank(ui.mtab==='我的图片'||ui.mtab==='我的视频'?'还没有本地上传素材，点右上角上传试试':'当前分类暂无素材')
   const tools=flex(`<div class="sx-switch" role="tablist" aria-label="素材类型">${tabs.map(t=>b('mtab',`${t} ${counts[t]}`,t,t===ui.mtab?'chosen':'',`role="tab" aria-selected="${t===ui.mtab}"`)).join('')}</div>`,`<div class="sx-row">${b('upImg','＋ 上传图片')}${b('upVid','＋ 上传视频')}</div>`)+`<input type="file" id="sxUpImg" accept="image/jpeg,image/png,image/webp,image/gif" hidden><input type="file" id="sxUpVid" accept="video/mp4,video/quicktime,video/webm" hidden>`
   return `${aiCard()}${tools}${grid}${pager(pg,'mpage')}${note('商品素材取自「在线商品」在售店铺商品，同一商品跨店只展示一次；本地上传支持 JPG / PNG / WebP / GIF（≤10 MB）与 MP4 / MOV / WebM（≤100 MB），文件只保存在本机浏览器（IndexedDB），不上传平台、不发外部请求；本地上传素材最多 30 个。')}`
 }

 function chart(series,days,metric){
   const max=Math.max(1,...series.flatMap(s=>s.data)),X=i=>54+530*i/(days.length-1),Y=v=>194-v/max*160
   return `<svg class="sx-chart" viewBox="0 0 610 231" role="img" aria-label="${labels[metric]}趋势">${[0,.25,.5,.75,1].map(v=>`<path d="M54 ${Y(max*v)}H588" stroke="currentColor" opacity=".13" stroke-dasharray="4 4"/><text x="47" y="${Y(max*v)+4}" text-anchor="end">${value(max*v,metric)}</text>`).join('')}
   ${days.map((d,i)=>i%Math.ceil(days.length/7)?'':`<text x="${X(i)}" y="219" text-anchor="middle">${d}</text>`).join('')}
   ${series.map(({color,data,name})=>`<polyline points="${data.map((v,i)=>X(i)+','+Y(v)).join(' ')}" fill="none" stroke="${color}" stroke-width="3" stroke-linejoin="round"/>${data.map((v,i)=>`<circle tabindex="0" cx="${X(i)}" cy="${Y(v)}" r="4" fill="${color}" stroke="white" stroke-width="1.5"><title>${days[i]} ${name} · ${value(v,metric)}</title></circle>`).join('')}`).join('')}</svg>`
 }
 const switcher=(a,list,current)=>`<div class="sx-switch">${list.map(x=>b(a,x,x,x===current?'chosen':'',`aria-pressed="${x===current}"`)).join('')}</div>`

 function matrix(data,mean,avg){
   const points=data.filter(r=>r.views>0)
   if(!points.length)return blank('尚无观看数据')
   const xMax=Math.max(...points.map(r=>r.views)),yMax=Math.max(...points.map(r=>r.orders/r.views))
   const pos=(x,split,max)=>x<=split?12+38*x/(split||1):50+38*(x-split)/(max-split||1)
   return `<div class="sx-matrix"><div>高转化 · 可扩量</div><div>高转化 · 可复用</div><div>低转化 · 待验证</div><div>低转化 · 查挂品</div>
    ${points.map(r=>{
      const x=pos(r.views,mean,xMax),y=pos(r.orders/r.views,avg,yMax)
      const text=esc(r.name+' / '+shop(r)+' · '+fmt(r.views)+' 观看 · 下单 '+ratio(r.orders,r.views))
      return b('view','',r.id,'sx-dot '+(r.live?'isLive':''),`title="${text}" aria-label="${text}" style="left:${x}%;bottom:${y}%;width:${12+Math.sqrt(r.orders)*1.35}px"`)
    }).join('')}</div>${line(note('↑ 观看到下单率'),note('观看次数 →'))}${note('圆点大小代表订单量，点击看详情。分界为平均观看与整体下单率，两侧分别缩放。')}`
 }

 function analysis(data,channel){
   const mode=channel||ui.channel,done=inPeriod(data).filter(r=>mode==='全部'||mode===kind(r))
   const dim=channel?'类型':ui.dim,days=Array.from({length:state.days},(_,i)=>iso(i-state.days+1)),metric=ui.metric
   const colors=['#f27854','#6458df','#2fa89c','#d4973a','#4f86d9','#b45c9b']
   // 店铺账号维度：按 r.i 聚合，未设顶部店铺筛选时取所选指标前 5 个账号画趋势，其余折入下方账号对比表
   const acctAgg=(()=>{const m=new Map();for(const r of done){const x=m.get(r.i)||{i:r.i,name:stores[r.i].name,live:0,video:0,posts:0,views:0,clicks:0,orders:0,gmv:0};x[r.live?'live':'video']++;x.posts++;for(const k of ['views','clicks','orders','gmv'])x[k]+=r[k]||0;m.set(r.i,x)}return [...m.values()]})()
   const acctSorted=acctAgg.slice().sort((x,y)=>y[ui.sort]-x[ui.sort])
   const acctTop=dim==='账号'?acctSorted.slice(0,5):[]
   const series=dim==='账号'
     ?acctTop.map((acc,j)=>({name:acc.name,color:colors[j%colors.length],data:days.map(d=>sum(done.filter(r=>r.i===acc.i&&date(r).startsWith(d)),metric))}))
     :['直播','短视频'].map((name,j)=>({name,color:j?'#6458df':'#f27854',data:days.map(d=>sum(done.filter(r=>date(r).startsWith(d)&&kind(r)===name),metric))})).filter(s=>mode==='全部'||s.name===mode)
   const totalsBy=Object.fromEntries(Object.keys(labels).map(k=>[k,sum(done,k)]))
   const {views,clicks,orders}=totalsBy
   const ranked=done.slice().sort((x,y)=>y[ui.sort]-x[ui.sort]),rp=pageOf(ranked,'rankPage',8)
   const top=ranked[0],avg=views?orders/views:0,mean=views/(done.length||1)
   const potential=ranked.find(r=>r.views<mean&&r.views&&r.orders/r.views>avg)
   const header=line(note(`${days[0]} 至 ${days.at(-1)} · 按发布或开播日归组的已完成内容累计表现 · 模拟归因`),channel?'':flex(switcher('channel',['全部','直播','短视频'],ui.channel),switcher('dim',['类型','账号'],ui.dim)))
   if(!done.length)return header+blank('当前周期暂无完成记录')
   const kpis=Object.entries(labels).map(([k,l])=>b('metric',`${note(l)}<strong>${totals(done,k)}</strong>`,k,k===metric?'chosen':'')).join('')
   const funnel=[['观看',views],['商品点击',clicks],['订单',orders]]
   const productsBy=new Map()
   for(const r of done)r.ids.forEach((id,j)=>{
     const p=lookup(r.i,id),k=r.i+'-'+id,part=productsBy.get(k)||{p:p?.name||String(id),i:r.i,orders:0,clicks:0,gmv:0}
     for(const m of ['orders','clicks'])part[m]+=Math.floor(r[m]/r.ids.length)+(j<r[m]%r.ids.length?1:0)
     part.gmv=+(part.orders*cnyPrice(r.i,p)).toFixed(2);productsBy.set(k,part)
   })
   const ordered=[...productsBy.values()].sort((a,b)=>b.gmv-a.gmv)
   const apg=pageOf(acctSorted,'acctRankPage',6)
   const acctCard=card('店铺账号对比 · '+acctSorted.length,
     table(['店铺账号','发布数（直播 / 视频）','观看','点击率','订单','成交额','转化率',''],
       apg.items.map(x=>[`<b>${esc(x.name)}</b>${note(stores[x.i].code+' · '+stores[x.i].type+' · shop '+stores[x.i].shopId)}`,`${x.posts} 条（${x.live} / ${x.video}）`,fmt(x.views),ratio(x.clicks,x.views),x.orders,money(x.gmv),ratio(x.orders,x.views),plain('acctDrill','看该账号 →',x.i)]))
     +pager(apg,'acctRankPage'),switcher('sort',['成交额','观看量','订单量'],{views:'观看量',gmv:'成交额',orders:'订单量'}[ui.sort]))
   const trendNote=dim==='账号'?(ui.channel!=='全部'?`仅统计「${ui.channel}」内容 · 展示所选指标前 ${acctTop.length} 个账号 · 无发布计 0`:`展示所选指标前 ${acctTop.length} 个账号 · 其余账号见下方对比表 · 无发布计 0`):'选择上方指标切换趋势 · 无发布的日期计为 0'
   return `<div class="sx-analysis">${header}<div class="sx-columns"><div>
    ${card(dim==='账号'?'账号表现趋势':'内容表现',`<div class="sx-kpis">${kpis}</div>${chart(series,days.map(d=>d.slice(5)),metric)}${note(trendNote)}`,flex(...series.map(s=>`<span style="color:${s.color}">● ${esc(s.name)}</span>`)))}
    </div><div>${card('带货转化漏斗',`<div class="sx-funnel">${funnel.map(([name,n],j)=>`<div>${line(name,`<b>${fmt(n)}</b>`)}<div style="width:${[100,76,52][j]}%"></div>${j?note('上一步转化 '+ratio(n,funnel[j-1][1])):''}</div>`).join('')}</div>${line('千次观看成交',`<b>${views?money(totalsBy.gmv*1000/views):'—'}</b>`)}`)}</div></div>
    ${potential?`<div class="sx-advice">${icon('TrendingUp',21)}<div><b>值得扩大曝光 · ${esc(potential.name)}</b>${note(`观看低于作品均值，观看到下单 ${ratio(potential.orders,potential.views)}，高于整体 ${ratio(orders,views)}。可测试新封面。`)}</div>${b('copy','复用内容',potential.id)}</div>`:''}
    ${dim==='账号'?acctCard:''}
    <div class="sx-columns">${card('内容机会分布',matrix(done,mean,avg),flex(...series.map(s=>`<span style="color:${s.color}">● ${esc(s.name)}</span>`)))}
    ${card('重点作品',ranked.slice(0,3).map((r,i)=>`<div class="sx-leader">${entry(r)}${line('<b>'+value(r[ui.sort],ui.sort)+'</b>',inspect(r))}</div>`).join('')+line('前 3 条合计',`<b>${ui.sort==='views'||ui.sort==='orders'?fmt(sum(ranked.slice(0,3),ui.sort)):money(sum(ranked.slice(0,3),ui.sort))}</b>`)+note('按'+labels[ui.sort]+'排序 · 取前 3 条'),plain('tab','查看全部 '+done.length+' 条 →','作品表现'))}</div>
    ${card('作品表现 · '+done.length,table(['内容 / 店铺','观看','点击率','订单','成交额','表现分组',''],rp.items.map(r=>[entry(r),fmt(r.views),ratio(r.clicks,r.views),r.orders,money(r.gmv),r.views?(r.views>=mean?'高观看':'低观看')+' · '+(r.orders/r.views>=avg?'高转化':'低转化'):'待积累',inspect(r)]))+pager(rp,'rankPage'),switcher('sort',['成交额','观看量','订单量'],{views:'观看量',gmv:'成交额',orders:'订单量'}[ui.sort]))}
    <div class="sx-columns"><div>${card('商品带货排行 · '+ordered.length,ordered.map((p,i)=>line(`<b>${i+1}　${esc(p.p)}${note(stores[p.i].name)}</b>`,`${p.clicks} 点击 · ${p.orders} 单`,money(p.gmv))).join('')+note('按关联商品均分点击和订单（余数依次分配），成交额按商品当前在售价折人民币计算。'))}</div>
    <div>${card('分析口径',`<ul class="sx-rules">
      <li><b>观看</b><span>内容发布或开播后进入播放页的次数，按发布 / 开播日归组，只统计已完成内容。</span></li>
      <li><b>商品点击率</b><span>商品点击 ÷ 观看；商品点击指视频或直播中点击商品卡的次数。</span></li>
      <li><b>订单 / 成交额</b><span>归因订单按关联商品均分（余数依次分配），成交额 = 分摊订单 × 商品当前在售价折人民币，不能与其他渠道直接相加。</span></li>
      <li><b>转化率</b><span>订单 ÷ 观看；千次观看成交 = 成交额 × 1000 ÷ 观看。</span></li>
      <li><b>表现分组</b><span>观看以单条平均观看量为界，转化以整体订单 ÷ 观看为界，分为高观看 / 低观看 × 高转化 / 低转化。</span></li>
      <li><b>账号维度</b><span>以已授权店铺账号（Shopee seller 账号）为一行，直播与 Shopee Video 都归属店铺账号。</span></li>
      <li><b>本期</b><span>领先作品占所选指标 ${ratio(top[ui.sort],totalsBy[ui.sort])}；受众画像、平台实时归因待授权与字段验证，暂不纳入。</span></li>
    </ul>`)}</div></div></div>`
 }
 function room(data){
   const running=data.filter(x=>x.phase==='on'),r=running.find(x=>x.id===ui.room)||running[0]
   if(!r)return card('当前没有进行中的场次',queue(active(data).filter(r=>r.phase==='plan')),primary('liveNew','＋ 策划直播'))
   ui.room=r.id
   r.startedAt??=Date.now();r.pin??=null;r.timeline??=[]
   const speaker=r.speaking,focusId=speaker||r.ids[0],focus=lookup(r.i,focusId),focusSp=r.special.find(x=>x.id===focusId)
   r.comments??=[['Lina','这个商品有几种颜色？'],['Amin','能演示一下怎么使用吗？'],['Sarah','刚下单，期待收到！'],['Joey','还有库存吗？']]
   r.muted??=[]
   const productRows=r.ids.map((id,i)=>{
     const p=lookup(r.i,id),on=speaker===id,sp=r.special.find(x=>x.id===id)
     return `<section class="${on?'talking':''}">${pimg(r.i,p)}<div><b>${i+1}. ${esc(p?.name||'商品已移除')}</b>${note(p?`${priceText(r.i,p)} · ${available(r.i,id)?'可用库存 '+sum(p.models,'stock'):'不可售'}${p.models.length>1?' · '+p.models.length+' SKU':''}`:'不可售')}${sp?note('专属价 '+money(sp.price)+' · 专属库存 '+sp.stock):''}${b(on?'stop':'show',on?'■ 停止讲解':speaker?'切换讲解':'▶ 开始讲解',id,on?'sx-stop':'sx-go',!on&&(!available(r.i,id)||blocked(r.i))?'disabled':'')}</div></section>`
   }).join('')
   const pin=r.pin!=null?r.comments[+r.pin]:null
   const chat=r.comments.map(([name,msg],j)=>{const key=String(j);return `<div class="sx-chatline ${r.pin===key?'pinned':''}"><i>${esc(name[0])}</i><div>${line(`<b>${esc(name)}</b>`,name==='运营'?'':flex(plain('pin',r.pin===key?'取消置顶':'置顶',key),plain('mute',r.muted.includes(name)?'解除禁言':'禁言',name)))}${esc(msg)}</div></div>`}).join('')
   return `<div class="sx-room">${line(flex('<span class="sx-live">● 场次已开</span>',`<strong>${esc(r.name)}</strong>`,note(shop(r)+' · #'+r.id+' · 已开播 '+elapsed(r)),`<span class="sx-playsbar">专属价 ${r.special.length?r.special.length+' 个':'未设'} · 直播券 ${r.vouchers.length?r.vouchers.length+' 张':'未设'}</span>`),flex(running.length>1?`<select id="sxRooms" aria-label="切换场次">${running.map(x=>`<option value="${x.id}" ${r===x?'selected':''}>${shop(x)}</option>`).join('')}</select>`:'',b('expand','专注模式'),b('end','结束场次',r.id,'sx-danger')))}
   <div class="sx-broadcast">
   <div class="sx-tray">${line('<h3>商品队列 · '+r.ids.length+'</h3>',plain('pool','＋ 管理',r.id))}${productRows}</div>
   <div class="sx-stage"><div class="sx-monitor">${img({i:r.i,live:true,name:r.name,item:focusId,art:artOf(focus),cover:r.cover})}<div><span>场次封面 · 非实时画面</span><h2>${esc(focus?.name||'待选择商品')}</h2>${focusSp?`<em class="sx-sp">专属价 ${money(focusSp.price)} <s>${money(itemPrice(r.i,focusId))}</s> · 限量 ${focusSp.stock}</em>`:''}${speaker?'正在讲解':'尚未讲解'} · 推流未验证</div></div>
   ${line('<b>主播提示</b>',note('请在主播端确认画面与声音'))}<p>${esc(r.script||'欢迎新进入的观众，介绍商品使用场景，再演示核心功能。')}</p>
   <div class="sx-telemetry">${[['观看次数','views'],['商品点击','clicks'],['引导订单','orders']].map(([n,k])=>`<div>${note(n)}<strong>${fmt(r[k])}</strong></div>`).join('')}</div>
   ${note('场中快照 · 本地模拟，随讲解与互动累计，不代表平台实时信号')}
   ${r.timeline.length?`<div class="sx-timeline">${line('<b>场次时间轴</b>',note('共 '+r.timeline.length+' 条'))}${r.timeline.slice(-5).reverse().map(x=>`<div>${note(x.t)} ${esc(x.text)}</div>`).join('')}</div>`:''}</div>
   <div class="sx-chat">${line('<h3>直播互动</h3>',note('本地模拟'))}${pin?`<div class="sx-pinned"><b>置顶</b>${esc(pin[0])}：${esc(pin[1])}</div>`:''}<div id="sxComments">${chat}</div><div class="sx-compose"><input id="sxMessage" aria-label="发送直播评论" maxlength="150" placeholder="回复观众，按 Enter 发送">${primary('send','发送',r.id)}</div></div>
   </div></div>`
 }


 let editor=null,videoURL='',loading=false
 
 // Local files remain in IndexedDB, while JSON only references their content hashes.
 async function clipStore(id,file){
   const conn=await new Promise((ok,no)=>{
     const q=indexedDB.open('tengo-content',1)
     q.onupgradeneeded=()=>q.result.createObjectStore('clips')
     q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)
   })
   try{return await new Promise((ok,no)=>{
     const t=conn.transaction('clips',file?'readwrite':'readonly'),s=t.objectStore('clips'),req=file?s.put(file,id):s.get(id)
     t.oncomplete=()=>ok(req.result);t.onabort=()=>no(t.error)
   })}finally{conn.close()}
 }
 async function clipDel(id){
   try{
     const conn=await new Promise((ok,no)=>{const q=indexedDB.open('tengo-content',1);q.onupgradeneeded=()=>q.result.createObjectStore('clips');q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)})
     await new Promise(ok=>{const t=conn.transaction('clips','readwrite');t.objectStore('clips').delete(id);t.oncomplete=ok;t.onerror=ok});conn.close()
   }catch{}
 }
 // 本地上传校验：图片等比缩到宽 640 内，视频取首帧等比缩到宽 360 内作缩略图
 function probeMedia(file,kind){
   return new Promise((ok,no)=>{
     const url=URL.createObjectURL(file)
     if(kind==='image'){
       const im=new Image()
       im.onload=()=>{
         try{
           const scale=Math.min(1,640/im.naturalWidth),w=Math.max(1,Math.round(im.naturalWidth*scale)),h=Math.max(1,Math.round(im.naturalHeight*scale))
           const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(im,0,0,w,h)
           URL.revokeObjectURL(url);ok({w:im.naturalWidth,h:im.naturalHeight,dur:0,thumb:c.toDataURL('image/jpeg',.82)})
         }catch(e){URL.revokeObjectURL(url);no(e)}
       }
       im.onerror=()=>{URL.revokeObjectURL(url);no(Error('浏览器无法解码该图片'))};im.src=url
     }else{
       const v=document.createElement('video')
       const finish=good=>{clearTimeout(timer);if(!good){URL.revokeObjectURL(url);return no(Error('浏览器无法解码该视频'))}
         try{
           const scale=Math.min(1,360/v.videoWidth),w=Math.max(1,Math.round(v.videoWidth*scale)),h=Math.max(1,Math.round(v.videoHeight*scale))
           const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(v,0,0,w,h)
           const out={w:v.videoWidth,h:v.videoHeight,dur:Math.round(v.duration*10)/10,thumb:c.toDataURL('image/jpeg',.8)}
           URL.revokeObjectURL(url);ok(out)
         }catch(e){URL.revokeObjectURL(url);no(e)}
       }
       const timer=setTimeout(()=>finish(false),10000)
       v.onloadeddata=()=>finish(v.videoWidth>0&&isFinite(v.duration));v.onerror=()=>finish(false)
       v.muted=true;v.preload='metadata';v.src=url;v.load()
     }
   })
 }
 async function saveUpload(file,kind){
   if(mediaList().length>=MEDIA_LIMIT.count)return notify('本地上传素材最多 '+MEDIA_LIMIT.count+' 个，请先删除不用的素材')
   const okType=kind==='image'?['image/jpeg','image/png','image/webp','image/gif'].includes(file.type):file.type.startsWith('video/')
   if(!okType)return notify(kind==='image'?'仅支持 JPG / PNG / WebP / GIF 图片':'仅支持 MP4 / MOV / WebM 视频')
   if(!file.size||file.size>MEDIA_LIMIT[kind])return notify(kind==='image'?'图片需在 10 MB 以内':'视频需在 100 MB 以内')
   try{
     const meta=await probeMedia(file,kind),id='m'+Date.now().toString(36)+Math.random().toString(36).slice(2,7)
     mediaList().push({id,kind,name:file.name,size:file.size,mime:file.type,w:meta.w,h:meta.h,dur:meta.dur,thumb:meta.thumb,at:STUDIO_NOW.slice(5,16).replace('T',' ')})
     save();ui.mtab=kind==='image'?'我的图片':'我的视频';ui.mpage=0
     if(current.name==='内容素材库')render()
     notify('已上传'+(kind==='image'?'图片':'视频')+' · '+file.name)
     // 文件本体写入 IndexedDB（供预览 / 带入编辑器播放）；写入失败时保留缩略图，仅无法播放原文件
     clipStore(id,file).catch(()=>notify('本地存储不可用，素材已保留缩略图但无法播放原文件'))
   }catch(e){notify((e&&e.message)||'文件无法读取，请更换文件')}
 }
 async function playback(id,target){
   const vid=$(target)
   if(!vid)return
   try{
     const file=await clipStore(id)
     if(!file)throw Error()
     if(!vid.isConnected)return
     if(videoURL)URL.revokeObjectURL(videoURL)
     videoURL=URL.createObjectURL(file);vid.src=videoURL
     vid.onerror=()=>{if(vid.isConnected)vid.replaceWith('浏览器无法播放该文件，请更换编码')}
   }catch{vid.replaceWith('本地文件不可用，请重新选择')}
 }
 // 直播玩法（仅直播）：专属价与直播券由 Tengo 本地配置，开播后在中控展示
 function playsBlock(i,r,selected){
   const avail=selected.filter(id=>!r.special.some(x=>x.id===id))
   return `<div class="sx-plays" id="sxPlays">
    <div class="sx-play"><div class="sx-line"><b>直播专属价</b>${note('最多 50 个商品 · 需低于原价 · 库存不超过可用库存')}</div>
     ${r.special.length?r.special.map((x,k)=>line(`<b>${esc(lookup(i,x.id)?.name||x.id)}</b>`,`${money(x.price)} <s>${money(itemPrice(i,x.id))}</s> · 专属库存 ${x.stock}`,plain('specialDel','移除',k))).join(''):note('未设置专属价')}
     <div class="sx-row"><select id="sxSpecialItem" aria-label="专属价商品">${avail.map(id=>`<option value="${id}">${esc(lookup(i,id)?.name||id)} · 原价 ${money(itemPrice(i,id))}</option>`).join('')||'<option value="">先勾选要讲解的商品</option>'}</select><input id="sxSpecialPrice" type="number" min="1" step="0.01" placeholder="专属价" aria-label="专属价"><input id="sxSpecialStock" type="number" min="1" step="1" placeholder="专属库存" aria-label="专属库存">${b('specialAdd','＋ 添加专属价')}</div></div>
    <div class="sx-play"><div class="sx-line"><b>直播券</b>${note('店铺券 / 商品券 · 开播期间发放，最多 10 张')}</div>
     ${r.vouchers.length?r.vouchers.map((v,k)=>line(`<b>${esc(v.name)}</b>`,`${esc(v.type)} · 满 ${v.min} 减 ${v.amount} · ${v.qty} 张`,plain('voucherDel','移除',k))).join(''):note('未设置直播券')}
     <div class="sx-row"><input id="sxVoucherName" maxlength="20" placeholder="券名称，例：直播间满减券" aria-label="券名称"><select id="sxVoucherType" aria-label="券类型"><option>店铺券</option><option>商品券</option></select><input id="sxVoucherAmount" type="number" min="0.01" step="0.01" placeholder="面额" aria-label="券面额"><input id="sxVoucherMin" type="number" min="0" step="0.01" placeholder="使用门槛" aria-label="使用门槛"><input id="sxVoucherQty" type="number" min="1" step="1" placeholder="张数" aria-label="张数">${b('voucherAdd','＋ 添加直播券')}</div></div>
   </div>`
 }
 function refreshPlays(){
   const r=editor;if(!r||!r.live)return
   const old=dialog.querySelector('#sxPlays');if(!old)return
   const sec=old.closest('.sx-config')
   const selected=[...sec.querySelectorAll('.sx-products input:checked')].map(x=>+x.value)
   old.outerHTML=playsBlock(r.i,r,selected)
 }
 function fields(i,r){
   const s=stores[i],list=items(i),ids=r.i===i?r.ids:[],selected=ids||[]
   return `<section class="sx-target" data-store="${i}">
   <label class="sx-check"><input type="checkbox" class="sx-dest" ${i===r.i?'checked':''} ${editor.lock||r.live||blocked(i)?'disabled':''}>${s.code}　${s.name} ${note(blocked(i)?'授权失效':zone(i))}</label>
   <div class="sx-config" ${i!==r.i?'hidden':''}>
   <label>当地时间<input type="datetime-local" class="sx-time" value="${esc(r.time)}"></label>
   ${r.live?'':`<label>本地化文案 · ${s.lang}<input class="sx-local" maxlength="300" placeholder="留空使用主文案" value="${i===r.i?esc(r.local||''):''}"></label>`}
   <div class="sx-products">${list.map(p=>`<label class="sx-prod"><input type="checkbox" value="${p.itemId}" ${selected.includes(p.itemId)?'checked':''}>${pimg(i,p)}<span><b>${esc(p.name)}</b><small>${priceText(i,p)} · 库存 ${sum(p.models,'stock')}${p.models.length>1?' · '+p.models.length+' SKU':''}</small></span></label>`).join('')||note('暂无在售商品，当前仅可保存草稿')}</div>
   ${note(r.live?'关联商品最多 200 个':'每条视频最多添加 6 个商品标签 · 已选 '+selected.length+' 个')}
   ${selected.some(id=>!available(i,id))?note('原商品已不可售，请重新勾选'):''}
   ${r.live&&i===r.i?playsBlock(i,r,selected):''}</div></section>`
 }
 function preview(){
   const r=editor
   if(!r||!$('#sxPreview'))return
   const selected=[...dialog.querySelectorAll('.sx-target')].filter(e=>e.querySelector('.sx-dest').checked)
   const dest=selected.find(e=>+e.dataset.store===r.preview)||selected[0],i=dest?+dest.dataset.store:r.i
   const p=lookup(i,dest?.querySelector('.sx-products input:checked')?.value)
   $('#sxCaption').textContent=dest?.querySelector('.sx-local')?.value||$('#sxBody').value||'添加文案与话题'
   $('#sxTitle').textContent=$('#sxName').value||'为你的作品命名'
   $('#sxPreviewShop').textContent=stores[i].name
   $('#sxProduct').textContent=p?.name||'选择关联商品'
   const anyP=p||[...dialog.querySelectorAll('.sx-products input:checked')].map(x=>lookup(r.i,x.value)).find(Boolean)||items(r.i)[0]
   $('#sxPreview img').src=imageURL({...r,photo:r.photo,name:$('#sxName').value||r.name||anyP?.name||'未命名内容',item:anyP?.itemId??r.item,art:anyP?artOf(anyP):r.art})
   if(r.live&&$('#sxRunSheet')){
     const time=dest?.querySelector('.sx-time').value
     const conflict=all().some(x=>x.live&&x.i===i&&x.id!==r.id&&x.phase==='plan'&&x.time===time)
     const chosen=[...(dest?.querySelectorAll('.sx-products input:checked')||[])]
     $('#sxRunSheet').innerHTML=line('<b>开播准备</b>',note(zone(i)+' · '+stamp(time)))+
       [['店铺已授权',!blocked(i)],['排期有效且无冲突',time>localNow(i)&&!conflict],['已确认素材授权',$('#sxRights').checked],['已选商品',chosen.length]].map(([t,ok])=>`<div class="${ok?'ready':''}">${ok?'✓':'○'}　${t}</div>`).join('')+
       note('负责人 · '+esc($('#sxHost').value||'未设置'))+
       chosen.map((el,j)=>note((j+1)+'　'+esc(lookup(i,el.value)?.name))).join('')
   }
   $('#sxChecks').textContent=selected.length+' 家店铺 · '+selected.reduce((n,e)=>n+e.querySelectorAll('.sx-products input:checked').length,0)+' 个商品'
   if($('#sxNameCount'))$('#sxNameCount').textContent=$('#sxName').value.length+' / '+(r.live?200:70)
 }
 function choices(){
   const r=editor
   const goods=items(r.i),assetOn=p=>r.art===artOf(p)&&!r.file
   $('#sxAssets').innerHTML=goods.length?goods.map(p=>b('asset',pimg(r.i,p)+note(p.name),p.itemId,assetOn(p)?'chosen':'',`aria-pressed="${assetOn(p)}"`)).join(''):clips.map((name,i)=>b('asset',img({art:i})+note(name),'a'+i,i===r.art&&!r.file?'chosen':'',`aria-pressed="${i===r.art&&!r.file}"`)).join('')
   const coverRec={...r,name:$('#sxName').value||r.name||lookup(r.i,r.ids[0])?.name||'未命名内容',item:r.ids[0]}
   $('#sxCovers').innerHTML=r.file?flex(b('frame','选当前帧为封面'),b('poster','查看封面')):r.photo?flex(note('封面：本地上传图片'),b('coverClear','改用商品封面')):[0,1,2].map(i=>b('cover',img({...coverRec,cover:i}),i,i===r.cover?'chosen':'',`aria-label="构图 ${i+1}" aria-pressed="${i===r.cover}"`)).join('')
   $('#sxFileName').textContent=r.file?'本地视频 · '+r.fileName:r.photo?'本地上传图片 · '+(r.photoName||''):'商品素材 · '+(lookup(r.i,r.ids[0])?.name||clips[r.art]||'商品')
   $('#sxPlayer').hidden=false;$('#sxPlayer').innerHTML=r.file?'<video playsinline controls id="sxVideo"></video>':''
   if(r.file){
     $('#sxVideo').onloadeddata=()=>{if(!r.frame&&editor===r)captureFrame()}
     playback(r.file,'#sxVideo')
   }
   preview()
 }
 function captureFrame(){
   const v=$('#sxVideo')
   if(!v||v.readyState<2)return fail('请等待视频加载完成')
   const canvas=document.createElement('canvas')
   canvas.width=180;canvas.height=320
   const scale=Math.max(180/v.videoWidth,320/v.videoHeight),w=v.videoWidth*scale,h=v.videoHeight*scale
   canvas.getContext('2d').drawImage(v,(180-w)/2,(320-h)/2,w,h)
   editor.frame=canvas.toDataURL('image/jpeg',.78)
   v.poster=editor.frame
   preview()
 }
 function edit(live,source,copy=false,art,time,shopIdx,itemId){
   const lock=!!source&&!copy
   if(source&&blocked(source.i))return notify('原店铺授权失效，已锁定记录，请先重新授权')
   const allowed=scoped().filter(s=>!blocked(s.i))
   if(!scoped().length)return notify('当前筛选范围没有店铺，请调整顶部主体 / 市场 / 店铺筛选')
   if(!allowed.length)return notify('当前范围店铺均授权失效，请先重新授权')
   const i=source?.i??shopIdx??allowed.find(s=>items(s.i).some(p=>artOf(p)===art))?.i??allowed[0].i
   const first=lookup(i,itemId)||items(i)[0]
   const r=editor={i,live,ids:itemId?[+itemId]:[],name:'',cover:0,art:art??artOf(first),...source,lock,time:lock?source.time:(time||iso(1))+'T20:00',rights:lock&&source.rights}
   if(r.art==null)r.art=artOf(first)
   if(!lock)delete r.id
   if(!source)r.asset=first?.name||'商品素材'
   if(!source){r.photo=null;r.photoId=null;r.photoName=''}
   r.rejected=source?.rejected?.slice()||[]
   r.special=(source?.special||[]).map(x=>({...x}));r.vouchers=(source?.vouchers||[]).map(x=>({...x}))
   const targets=live||lock?[stores[i]]:scoped()
   modal(live?'策划直播':'视频制作',`<div class="sx-editor ${live?'sx-production':''}"><div class="sx-editorForm"><div class="sx-mobilePreview">${plain('preview','查看预览 ↓')}</div>
   <div class="sx-step"><b>01</b>${live?'直播主题与场次封面':'选择素材与封面'}${live?'':`<label class="sx-upload">＋ 选择本地视频<input type="file" accept="video/*" id="sxFile" hidden></label>`}</div>
   <div id="sxAssets"></div>${line('<div id="sxCovers"></div>','<small id="sxFileName"></small>')}
   <div class="sx-step"><b>02</b>${live?'直播准备':'作品信息'}</div>
   <label>${live?'场次名称（最多 200 字）':'视频标题'}<input id="sxName" maxlength="${live?200:70}" placeholder="${live?'例：周末新品体验夜':'例：通勤耳机开箱实测'}" value="${esc(r.name)}"><small id="sxNameCount"></small></label>
   <label>${live?'讲解脚本':'视频文案与话题'}<textarea id="sxBody" maxlength="500" rows="3" placeholder="${live?'开场、商品顺序、互动提醒':'描述亮点，添加 #话题'}">${esc(r.script||'')}</textarea></label>
   ${live?`<label>主播 / 运营负责人<input id="sxHost" maxlength="40" value="${esc(r.host||'')}" placeholder="填写负责人"></label>`:plain('template','＋ 插入商品文案模板')}
   <div class="sx-step"><b>03</b>${live?'安排场次与商品':'店铺分发与选品'}<small id="sxChecks"></small></div>
   ${live&&!lock?`<select id="sxLiveShop" aria-label="直播店铺">${allowed.map(s=>`<option value="${s.i}" ${s.i===i?'selected':''}>${s.name}</option>`).join('')}</select>`:''}
   <div id="sxTargets">${targets.map(s=>fields(s.i,r)).join('')}</div>
   <label class="sx-check"><input type="checkbox" id="sxRights" ${r.rights?'checked':''}>已获素材使用授权，确认可用于所选店铺</label>
   ${note('演示时钟 2026-12-17 15:00（UTC+8），泰国 / 越南为 14:00。逐店校验，排期需手动模拟执行。')}
   </div><div class="sx-previewSide">
   <div id="sxPreview">${img(r)}<div id="sxPlayer"></div><span>${live?'场次封面':'竖屏预览'}</span><div class="sx-overlay">
   <div id="sxPreviewShop"></div><strong id="sxTitle"></strong><div id="sxCaption"></div><div id="sxProduct"></div></div></div>
   ${live?'<div id="sxRunSheet"></div>':''}
   ${note(live?'封面示意 · 开播前请检查推流':'本地预览 · 示意封面不代表平台生成结果')}</div></div>
   <footer class="sx-foot"><div role="alert" id="sxError"></div>${flex(b('draft','保存草稿'),live?'':b('now','模拟立即发布'),primary('plan',live?'保存直播计划':'加入排期'))}</footer>`,true,'sx-modal sx-maker')
   choices()
 }
 function fail(msg){$('#sxError').textContent=msg}
 let serial=0
 function commit(a){
   if(loading)return fail('请等待视频校验完成')
   const r=editor,title=$('#sxName').value.trim(),script=$('#sxBody').value.trim()
   if(!title)return fail('请填写标题')
   if(r.live&&title.length>200)return fail('直播场次名称不超过 200 个字符')
   if(r.file&&a!=='draft'&&(!$('#sxVideo')||$('#sxVideo').readyState<2))return fail('本地视频不可用或尚未载入，请重新选择或等待加载')
   const targets=[...dialog.querySelectorAll('.sx-target')].filter(el=>el.querySelector('.sx-dest').checked)
   if(!targets.length)return fail('请选择目标店铺')
   const updates=[],errors=[]
   for(const el of targets){
     const i=+el.dataset.store,ids=[...el.querySelectorAll('.sx-products input:checked')].map(x=>+x.value),time=el.querySelector('.sx-time').value
     const old=rows().find(x=>x.id===r.id)
     const next={id:r.id||Date.now()*100+(serial++%100),i,live:r.live,ids,item:ids[0],name:title,script,host:$('#sxHost')?.value||'',local:el.querySelector('.sx-local')?.value||'',time,art:r.art,cover:r.cover,asset:r.asset,file:r.file,fileName:r.fileName,frame:r.frame,photo:r.photo||null,photoId:r.photoId||null,photoName:r.photoName||'',rights:$('#sxRights').checked,phase:a==='now'?'pending':a,actual:a==='now'?localNow(i):'',views:0,clicks:0,orders:0,rejected:r.rejected.slice(),history:old?.history||[],attempts:old?.attempts||0,special:r.live?r.special.map(x=>({...x})):[],vouchers:r.live?r.vouchers.map(x=>({...x})):[]}
     const limitErr=r.live?(ids.length>LIMIT.related?'每场直播最多关联 200 个商品':r.special.some(x=>!ids.includes(x.id))?'专属价商品需保留在讲解队列':'') :(ids.length>LIMIT.videoTags?'每条视频最多添加 6 个商品标签':'')
     const inner=a!=='draft'&&(issue(next)||(a==='plan'&&(!time||time<=localNow(i))?'请选择未来时间':r.live&&all().some(x=>x.id!==r.id&&x.i===i&&x.live&&x.phase==='plan'&&x.time===time)?'该时段已有直播':''))
     const error=(!isScoped(next)||blocked(i)||r.lock&&(!old||old.i!==i||!editable(old)))?'店铺或记录不可修改':limitErr||inner
     if(error)errors.push(shop(next)+' · '+error)
     else updates.push({next,old,el})
   }
   if(!updates.length)return fail(errors.join(' / '))
   for(const {next,old,el} of updates){
     if(a==='now'){next.time='';next.attempts++;next.sentAt=Date.now()}
     if(old)Object.assign(old,next,{timeout:false})
     else all().unshift(next)
     history(next,a==='now'?'已提交，等待回查':a==='draft'?'保存草稿':'保存排期')
     el.querySelector('.sx-dest').checked=false
     el.querySelector('.sx-dest').disabled=true
     el.querySelector('.sx-check').append(' · 已保存')
     el.querySelector('.sx-config').hidden=true
   }
   save()
   if(errors.length){preview();render();return fail(`${updates.length} 家已保存，未成功的店铺请修正后单独提交。`+errors.join(' / '))}
   nav(r.live?L:V,r.live?'直播计划':a==='draft'?'草稿箱':'发布计划')
   notify('已保存 '+updates.length+' 条 · '+(a==='now'?'等待模拟回查':phase(updates[0].next)))
 }


 function listing(data,grid){
   if(!data.some(r=>phase(r)===ui.filter))ui.filter='全部'
   const list=data.filter(r=>(ui.filter==='全部'||phase(r)===ui.filter)&&(r.name+shop(r)+r.id).toLowerCase().includes(ui.search.toLowerCase())).sort((a,b)=>date(b).localeCompare(date(a)))
   const plans=list.filter(r=>r.phase==='plan')
   const dirty=ui.search||ui.filter!=='全部'
   const tools=flex(`<input id="sxSearch" placeholder="搜索标题、店铺或编号" aria-label="搜索内容" value="${esc(ui.search)}">`,`<select id="sxFilter" aria-label="内容状态">${['全部',...new Set(data.map(phase))].map(v=>`<option ${v===ui.filter?'selected':''}>${v}</option>`).join('')}</select>`,grid?switcher('layout',['网格','列表'],ui.layout):'',dirty?b('clearF','清空筛选'):'',plans.length?`<label class="sx-check sx-pickAll"><input type="checkbox" data-studio="pickAll" aria-label="全选当前可取消排期">全选可取消排期 ${plans.length}</label>`:'',plans.length?b('bulk','批量取消排期'):'')
   const check=r=>r.phase==='plan'?`<input type="checkbox" class="sx-pick" value="${r.id}" aria-label="选择 ${esc(r.name)}">`:''
   return tools+(list.length?grid&&ui.layout==='网格'?`<div class="sx-gallery">${list.map(r=>`<section><div class="sx-poster">${b('view',img(r),r.id,'sx-open',`aria-label="查看 ${esc(r.name)}"`)}${tag(r)}${check(r)}</div><h3>${esc(r.name)}</h3>${note(shop(r)+' · '+stamp(date(r)))}${line(r.phase==='done'?fmt(r.views)+' 次观看':note(issue(r)||(r.file?'本地视频':esc(r.asset))),controls(r))}</section>`).join('')}</div>`:`<div class="sx-box">${list.map(r=>`<div class="sx-task">${flex(check(r),entry(r))}<div>${tag(r)}${note(editable(r)?issue(r):r.phase==='done'?fmt(r.views)+' 次观看':'')}</div>${controls(r)}</div>`).join('')}</div>`:blank(dirty?'没有匹配内容，试试清空筛选':'当前分类暂无内容'))
 }
 function overview(a,live){
   const todo=active(a),done=inPeriod(a),running=a.find(x=>x.phase==='on'),sched=pageOf(todo.filter(x=>x.phase!=='on'),'schedPage'),queuePage=pageOf(todo.filter(x=>x.phase!=='draft'),'queuePage')
   if(live){
     const liveDone=done.filter(r=>r.live),best=liveDone.slice().sort((x,y)=>y.gmv-x.gmv)[0]
     const recent=liveDone.slice().sort((x,y)=>date(y).localeCompare(date(x))).slice(0,3)
     const plan=a.filter(r=>r.live&&r.phase==='plan'),nextPlan=plan.slice().sort((x,y)=>x.time.localeCompare(y.time))[0]
     const avg=liveDone.length?sum(liveDone,'views')/liveDone.length:0,auth=scoped().filter(s=>!blocked(s.i)).length
     const ready=[
       [auth+' / '+scoped().length+' 家店铺已授权',auth===scoped().length&&auth>0],
       [plan.length?'待开播 '+plan.length+' 场'+(nextPlan?' · 最近 '+stamp(nextPlan.time):''):'暂无待开播场次',!!plan.length],
       [plan.some(issue)?'排班有 '+plan.filter(issue).length+' 场待修复（缺货 / 未授权素材）':'待开播商品均在售',!plan.some(issue)],
       [plan.filter(r=>r.special.length||r.vouchers.length).length?'待开播已配专属价 / 直播券 '+plan.filter(r=>r.special.length||r.vouchers.length).length+' / '+plan.length+' 场':'待开播场次尚未配置专属价 / 直播券',false]
     ]
     return `${pills([['进行中场次',count(a,'on'),'live'],['待开播',count(a,'plan'),'info'],['已结束 · 近 '+state.days+' 天',liveDone.length],['待回查 / 失败',count(a,'pending')+count(a,'failed'),count(a,'failed')?'danger':'']])}${acctStrip(a,true)}<div class="sx-columns"><div>${running?`<section class="sx-air">${img(running)}<div><span class="sx-live">● 场次进行中</span><h2>${esc(running.name)}</h2>${note(shop(running)+' · 推流待确认')}${primary('view','进入直播控制台 →',running.id)}</div></section>`:''}
    ${card('直播排班',queue(sched.items)+pager(sched,'schedPage'),plain('nav','按周查看','内容日历'))}</div>
    <div>
    ${card('近 '+state.days+' 天 · 直播表现',`<div class="sx-mini">${[['结束场次',liveDone.length],['场均观看',avg?fmt(avg):'—'],['观看次数',totals(liveDone,'views')],['引导成交',totals(liveDone,'gmv')]].map(([k,v])=>`<div>${note(k)}<b>${v}</b></div>`).join('')}</div>`+(best?`<div class="sx-best">${entry(best)}<div><b>${money(best.gmv)}</b>${note('最佳场次 · '+stamp(date(best)))}</div></div>`:note('近 '+state.days+' 天暂无已结束场次'))+plain('tab','查看直播复盘 →','直播复盘'))}
    ${recent.length?card('最近结束场次 · '+recent.length,recent.map(r=>`<div class="sx-recent">${entry(r)}${line('<b>'+fmt(r.views)+'</b> 观看',money(r.gmv))}</div>`).join(''),plain('tab','全部记录 →','直播记录')):''}
    ${card('开播准备',`<ul class="sx-ready">${ready.map(([t,ok])=>`<li class="${ok?'ok':''}">${ok?'✓':'○'}<span>${esc(t)}</span></li>`).join('')}</ul>${flex(primary('liveNew','＋ 策划新场次'),b('nav','查看内容日历','内容日历'))}`)}
    </div></div>`
   }
   return `${pills([['已排期',count(a,'plan'),'info'],['待回查',count(a,'pending'),'warn'],['发布失败',count(a,'failed'),'danger'],['已发布 · 近 '+state.days+' 天',done.filter(r=>!r.live).length],['草稿',count(a,'draft')]])}${acctStrip(a,false)}
   <div class="sx-videoShelf">${line('<h3>热门作品 · 近 '+state.days+' 天</h3>',plain('tab','全部作品 →','视频列表'))}<div>${done.filter(r=>!r.live).sort((a,b)=>b.views-a.views).slice(0,5).map(r=>b('view',`${img(r)}<div><b>${note('▶ '+fmt(r.views))}</b><small>${esc(shop(r))}</small></div>`,r.id,'sx-tile')).join('')||blank()}</div></div>
   <div class="sx-columns"><div>${card('发布队列',queue(queuePage.items)+pager(queuePage,'queuePage'),plain('tab','管理计划','发布计划'))}</div>
   <div>${card('继续创作 · '+count(a,'draft'),queue(todo.filter(x=>x.phase==='draft').slice(0,3)),plain('tab','草稿箱','草稿箱'))}</div></div>`
 }
 function page(name){
   const live=name===L,group=live||name===V,a=rows(),data=a.filter(x=>x.live===live),list=group?pageTabs[name].split(' '):[],tab=list.includes(state.tab)?state.tab:list[0]
   if(ui.route!==name+tab){ui.route=name+tab;ui.search='';ui.filter='全部'}
   const head=title(name,({'内容总览':'跨店经营与今日待办 · '+benchmark,'内容分析':'对比直播与短视频的带货表现 · '+benchmark,'内容日历':'按店铺当地时间统筹发布与开播 · '+benchmark,'内容素材库':'商品素材（在线商品实时同步）+ 本地上传图片 / 视频 + AI 创作'})[name]||benchmark+' · 店铺当地时间 · 周期适用于概览与分析',flex(plain('api','接口范围'),group?primary(live?'liveNew':'videoNew',live?'＋ 创建直播':'＋ 新建视频'):name==='内容分析'?b('nav','内容总览','内容总览'):flex(b('liveNew','＋ 直播'),primary('videoNew','＋ 视频'))))
   const body=()=>{
     if(name==='内容总览')return home(a)
     if(name==='内容分析')return analysis(a)
     if(name==='内容素材库')return library()
     if(name==='内容日历')return calendar(a)
     if(tab==='直播控制台')return room(data)
     if(tab==='直播复盘'||tab==='视频分析')return analysis(data,live?'直播':'短视频')
     if(tab===list[0])return overview(data,live)
     const phases={直播计划:['draft','plan','cancel'],直播记录:['done'],视频列表:['done'],草稿箱:['draft'],发布计划:['plan','pending','failed','cancel']}
     return listing(data.filter(r=>phases[tab].includes(r.phase)),!live&&tab!=='发布计划')
   }
   return `<div class="sx">${head}${group?tabs(list,tab):''}${body()}</div>`
 }
 function details(r){
   const acts=[]
   if(editable(r))acts.push(b('edit','编辑',r.id))
   if(r.phase==='plan')acts.push(b('cancel','取消排期',r.id),primary('run',r.live?'模拟开播':'模拟立即发布',r.id))
   if(r.phase==='pending')acts.push(b('wait','模拟超时',r.id),b('fail','模拟失败',r.id),primary('receipt','模拟成功回执',r.id))
   // v2.video.edit_video_info 仅可在发布前修改视频信息，已发布视频不可编辑；只保留删除（delete_video 支持草稿与已发布）
   if(r.phase==='done'&&!r.live)acts.push(b('delete','删除视频',r.id,'sx-danger'))
   if(r.phase==='draft')acts.push(b('delete','删除草稿',r.id,'sx-danger'))
   if(r.phase!=='pending')acts.push(b('copy','复制创建',r.id))
   modal(kind(r)+'详情 · #'+r.id,`<div class="sx-detail"><div>${r.file?'<video id="sxDetailVideo" controls playsinline></video>':img(r)}</div><div>
    ${line(tag(r),shop(r))}<h2>${esc(r.name)}</h2><p>${esc(r.local||r.script||'')}</p>
    ${note(`${zone(r.i)} · 原定 ${stamp(r.time)}${r.actual?' · 执行 '+stamp(r.actual):''}`)}
    ${r.host?note('负责人 '+esc(r.host)):''}
    <h3>关联商品</h3>${r.ids.map(id=>{const p=lookup(r.i,id);return line(esc(p?.name||'已移除'),note(p?`${priceText(r.i,p)} · 库存 ${sum(p.models,'stock')} · ${available(r.i,id)?'在售':'不可售'}`:'不可售'))}).join('')}
    ${r.live&&(r.special.length||r.vouchers.length)?`<h3>直播玩法</h3>${r.special.map(x=>line('专属价 · '+esc(lookup(r.i,x.id)?.name||x.id),`${money(x.price)} · 限量 ${x.stock}`)).join('')}${r.vouchers.map(v=>line('直播券 · '+esc(v.name),`${esc(v.type)} · 满 ${v.min} 减 ${v.amount} · ${v.qty} 张`)).join('')}`:''}
    ${r.phase==='done'?card('累计表现',flex(fmt(r.views)+' 观看',fmt(r.clicks)+' 点击',r.orders+' 单',money(r.gmv))):`<p role="alert">${esc(issue(r))}</p>`}
    ${r.phase==='pending'?`<p>第 ${r.attempts||1} 次提交 · ${r.timeout||Date.now()-r.sentAt>300000?'回查超时，保持待回查，勿重复提交':'等待结果，请勿重复提交'}</p>`:''}
    ${r.phase==='plan'&&r.live?note('开播仅切换场次状态，请在主播端确认推流。'):''}
    ${flex(...acts)}<details><summary>操作记录 · ${r.history.length}</summary>${r.history.map(x=>`<p>${esc(x.at)} · ${esc(x.actor)} · ${esc(x.t)}</p>`).join('')}</details></div></div>`,true,'sx-modal')
   if(r.file)playback(r.file,'#sxDetailVideo')
 }
 function api(){
   const groups=[
     ['直播场次','v2.livestream.upload_image / create_session / update_session / start_session / end_session / get_session_detail','创建（封面、标题、描述、type）、修改、开播、结束、查详情（含推流地址）。页面「策划直播 / 模拟开播 / 结束场次」对应 create_session / start_session / end_session。'],
     ['直播商品与讲解','v2.livestream.add_item_list / delete_item_list / update_item_list / get_item_list / get_item_count / get_show_item / update_show_item / delete_show_item / apply_item_set / get_item_set_list / get_item_set_item_list','「管理商品队列」对应 add / delete / update_item_list；「开始 / 停止讲解」对应 update_show_item / delete_show_item。'],
     ['直播互动','v2.livestream.get_latest_comment_list / post_comment / ban_user_comment / unban_user_comment','互动区评论、禁言与解除禁言；真实接入需轮询或接推送，页面评论为本地模拟。'],
     ['直播复盘','v2.livestream.get_session_metric / get_session_item_metric','场次级与商品级表现；页面「结束场次」沉淀的数据由本地模拟。'],
     ['视频上传','v2.media.init_video_upload / upload_video_part / complete_video_upload / get_video_upload_result / cancel_video_upload + video_upload_result_push','先分片上传得到 video_upload_id，再通过推送或查询拿最终状态（SUCCEEDED / FAILED / CANCELLED）。页面的本地视频只用于浏览器预览（IndexedDB），不发起上传。'],
     ['视频管理','v2.video.get_cover_list / edit_video_info / post_video / get_video_list / get_video_detail / delete_video','取帧选封面、发布前编辑信息、发布、列表 / 详情、删除草稿或已发布视频。「删除视频」对应 delete_video；edit_video_info 仅发布前可用，已发布视频不可编辑，故详情页不提供编辑入口。'],
     ['视频分析','v2.video.get_overview_performance / get_metric_trend / get_user_demographics / get_product_performance_list / get_video_performance_list / get_video_detail_performance / get_video_detail_metric_trend / get_video_detail_audience_distribution / get_video_detail_product_performance','整体与单条视频的互动、转化、趋势、受众与关联商品表现。官方说明表现数据至少延迟 1 天，页面里「今天」的数据为演示。']
   ]
   modal('接口范围 · Shopee Open Platform v2（Livestream / Video）',`<p>已对照官方开发者指南核对（Livestream API Guide、Shopee Video API Guide）。页面全部为本地模拟，未连接平台；正式接入需要 Livestream / Shopee Video Management 类型的应用，并按站点、店铺与账号完成授权。</p>
   ${groups.map(([n,t,d])=>`<h3>${n}</h3><p><code class="sx-api">${t}</code></p><p>${d}</p>`).join('')}
   <h3>本地管理（不在 Open Platform 范围）</h3><p>内容日历、排期、草稿、脚本、负责人、分店编排、本地视频文件、评论模拟、置顶评论、场次时间轴、直播专属价、直播券与推流画面 / 声音核验均由 Tengo 本地管理（直播专属价、直播券为卖家中心营销能力，不在 Livestream Open API 内）。素材库的本地上传图片 / 视频、AI 创作（文案 / 分镜 / 封面 / 生成视频演示）、素材标签与本地管理同样由 Tengo 本地提供：上传文件只保存在当前浏览器 IndexedDB，不上传平台、不发起外部请求；真实 AI 生视频由第三方模型提供，Shopee 内容 API 不含该能力。Livestream / Video 都是 User-type API：授权角色为卖家时 auth_type=seller，公共参数用 user_id + access_token（不是 shop_id）。</p>`,true,'sx-modal')
 }


 const currentRoom=()=>rows().find(x=>x.live&&x.id===ui.room&&x.phase==='on')
 const confirmBox=(text,act,id,ok='确认')=>modal('确认操作',`<p>${esc(text)}</p>${flex(b('close','返回'),primary(act,ok,id))}`,false,'sx-modal')
 function handle({studio:a,id}){
   const r=rows().find(x=>x.id===+id),s=currentRoom()
   switch(a){
     case 'close':return dialog.close()
     case 'dayMore':{
       const d=String(id),ev=rows().filter(r=>!['draft','cancel'].includes(r.phase)&&date(r)?.startsWith(d)).sort((x,y)=>date(x).localeCompare(date(y)))
       return modal(`当日安排 · ${d}（${ev.length} 条）`,ev.map(r=>`<div class="sx-task">${entry(r)}<div>${tag(r)}</div>${controls(r)}</div>`).join('')+note('按店铺当地时间排序')+flex(b('close','关闭'),primary('day','＋ 在该日排期',d)),true,'sx-modal')
     }
     case 'api':return api()
     case 'nav':return nav(id)
     case 'tab':return nav(id.startsWith('直播')?L:V,id)
     case 'week':ui.week=+id?ui.week+Number(id):0;return render()
     case 'day':return modal('安排 '+id,flex(b('liveNew','策划直播',id),primary('videoNew','制作视频',id)))
     case 'liveNew':case 'videoNew':return edit(a==='liveNew',null,false,undefined,id)
     case 'fromAsset':case 'fromLive':{
       const [si,item]=String(id).split(':'),p=lookup(+si,item)
       return edit(a==='fromLive',null,false,p?artOf(p):undefined,undefined,+si,p?.itemId)
     }
     case 'channel':case 'metric':ui[a]=id;ui.rankPage=0;ui.acctRankPage=0;return render()
     case 'dim':ui.dim=id;ui.acctRankPage=0;return render()
     case 'acctPage':case 'acctRankPage':ui[a]=+id;return render()
     case 'acctPick':state.shop=stores[+id].name;ui.schedPage=ui.queuePage=0;return render()
     case 'acctAll':state.shop='';return render()
     case 'acctGo':{
       const [si,which]=String(id).split(':');state.shop=stores[+si].name
       return nav(which==='live'?L:V,which==='live'?'直播概览':'视频概览')
     }
     case 'acctDrill':state.shop=stores[+id].name;ui.dim='类型';return render()
     case 'layout':ui.layout=id;return render()
     case 'sort':ui.sort={'成交额':'gmv','观看量':'views','订单量':'orders'}[id];ui.rankPage=0;return render()
     case 'todoPage':case 'schedPage':case 'queuePage':case 'rankPage':ui[a]=+id;return render()
     case 'asset':{
       if(loading)return
       const p=String(id).startsWith('a')?null:lookup(editor.i,id)
       Object.assign(editor,p?{art:artOf(p),file:null,frame:null,fileName:'',photo:null,photoId:null,photoName:'',asset:p.name}:{art:+String(id).slice(1),file:null,frame:null,fileName:'',photo:null,photoId:null,photoName:'',asset:clips[+String(id).slice(1)]})
       $('#sxRights').checked=false;return choices()
     }
     case 'frame':{
       if(!$('#sxVideo')||$('#sxVideo').readyState<2)return fail('视频尚未加载')
       captureFrame();$('#sxVideo').pause();$('#sxPlayer').hidden=true
       $('[data-studio="poster"]').textContent='返回视频';return fail('已更新竖屏封面')
     }
     case 'poster':{
       const player=$('#sxPlayer');player.hidden=!player.hidden
       if(player.hidden)$('#sxVideo')?.pause()
       $('[data-studio="poster"]').textContent=player.hidden?'返回视频':'查看封面';return
     }
     case 'cover':editor.cover=+id;return choices()
     case 'preview':return $('.sx-previewSide').scrollIntoView({block:'nearest'})
     case 'template':{
       const p=lookup(editor.i,editor.ids[0])||items(editor.i)[0]
       $('#sxBody').value=`${p?.name||'这款商品'}上手体验，看看哪些细节适合你的日常。 #开箱 #好物分享`;return preview()
     }
     case 'draft':case 'plan':case 'now':return commit(a)
     case 'bulk':{
       const ids=[...document.querySelectorAll('.sx-pick:checked')].map(el=>el.value)
       if(!ids.length)return notify('请先选择排期')
       return confirmBox('取消选中的 '+ids.length+' 条本地排期？','bulkYes',ids.join(','))
     }
     case 'pickAll':{
       const boxes=[...document.querySelectorAll('.sx-pick')],on=boxes.length&&boxes.every(el=>el.checked)
       boxes.forEach(el=>el.checked=!on);return
     }
     case 'clearF':ui.search='';ui.filter='全部';return render()
     case 'mtab':ui.mtab=id;ui.mpage=0;return render()
     case 'mpage':ui.mpage=+id;return render()
     case 'upImg':case 'upVid':return (a==='upImg'?$('#sxUpImg'):$('#sxUpVid'))?.click()
     case 'coverClear':editor.photo=null;editor.photoId=null;editor.photoName='';return choices()
     case 'mview':{
       const m=mediaById(id);if(!m)return notify('素材不存在或已删除')
       modal(m.kind==='image'?'图片素材预览':'视频素材预览',`<div class="sx-detail"><div>${m.kind==='video'?`<video id="sxMediaVideo" controls playsinline poster="${m.thumb}"></video>`:`<img class="sx-img" src="${m.thumb}" alt="${esc(m.name)}">`}</div><div><h2>${esc(m.name)}</h2>${note(`${m.kind==='image'?'图片':'视频'} · ${m.w}×${m.h}${m.kind==='video'?' · '+shot(m.dur):''} · ${mediaSize(m.size)} · ${m.at} 本地上传`)}<p>文件保存在当前浏览器本地（IndexedDB），仅本机可见，不上传平台。</p>${flex(m.kind==='video'?primary('muse','带入视频编辑器',m.id):primary('mcover','用作视频封面',m.id),b('close','关闭'))}</div></div>`,true,'sx-modal')
       if(m.kind==='video')playback(m.id,'#sxMediaVideo')
       return
     }
     case 'mcover':{
       const m=mediaById(id);if(!m||m.kind!=='image')return
       const allowed=scoped().filter(x=>!blocked(x.i)&&items(x.i).length)
       if(!allowed.length)return notify('当前筛选范围没有可用的已授权店铺或商品')
       const si=allowed[0],p=items(si.i)[0]
       edit(false,null,false,artOf(p),undefined,si.i,p.itemId)
       if(!editor)return
       Object.assign(editor,{photo:m.thumb,photoId:m.id,photoName:m.name,file:null,frame:null,fileName:'',asset:m.name})
       return choices()
     }
     case 'muse':{
       const m=mediaById(id);if(!m||m.kind!=='video')return
       const allowed=scoped().filter(x=>!blocked(x.i)&&items(x.i).length)
       if(!allowed.length)return notify('当前筛选范围没有可用的已授权店铺或商品')
       const si=allowed[0],p=items(si.i)[0]
       edit(false,null,false,artOf(p),undefined,si.i,p.itemId)
       if(!editor)return
       Object.assign(editor,{file:m.id,fileName:m.name,frame:m.thumb,photo:null,photoId:null,photoName:'',asset:m.name})
       return choices()
     }
     case 'mDel':{
       const m=mediaById(id);if(!m)return
       return confirmBox('删除本地上传素材「'+m.name+'」？删除后引用它的草稿或视频将无法播放本地文件。','mDelYes',id,'确认删除')
     }
     case 'mDelYes':{
       const m=mediaById(id);if(!m)return
       const used=all().find(x=>x.file===id||x.photoId===id)
       if(used)return notify('该素材已被「'+used.name+'」引用，请先删除或修改对应内容')
       clipDel(id);db.studioMedia=mediaList().filter(x=>x.id!==id)
       break
     }
     case 'aiMode':ai.mode=AI_MODES.includes(id)?id:'视频';ai.out=ai.mode==='图片'?'商品主图':'短视频脚本';ai.res=null;return render()
     case 'aiKwOk':ai.kw=id;return render()
     case 'aiReset':ai.res=null;ai.chat=[];ai.kw='';return render()
     case 'aiSend':{
       if(ai.busy)return
       const v=($('#sxAiKw')?.value??ai.kw).trim();ai.kw=v
       if(!v)return notify('先输入一句卖点或使用场景，再发送')
       const el=$('#sxAiKw');if(el)el.value=v
       return handle({studio:'aiGen'})
     }
     case 'aiGen':{
       if(ai.busy)return
       if(!aiPick())return notify('当前筛选范围没有可用的已授权店铺或商品')
       const pk=aiPick(),q=ai.kw.trim()
       ai.chat=(ai.chat||[]).concat({role:'u',text:(q||'（未填写卖点，按日常好用生成）')+' · '+(ai.mode==='图片'?'生成商品主图':'生成 15 秒短视频')}).slice(-6)
       ai.busy=true;render()
       const sc=()=>{const el=$('#sxAiChat');if(el)el.scrollTop=el.scrollHeight}
       sc()
       setTimeout(()=>{
         const now=aiPick()
         ai.busy=false
         if(!now)return render()
         ai.res=aiMake(now.s.i,now.p)
         ai.chat=ai.chat.concat({role:'ai',text:`已生成「${ai.res.out}」：${ai.res.title}`,meta:`${now.s.name} · ${now.p.name}`}).slice(-6)
         if(current.name==='内容素材库'){render();sc()}
         notify('已生成「'+ai.res.out+'」')
       },560)
       return
     }
     case 'aiUse':{
       const res=ai.res;if(!res)return
       const p=lookup(res.si,res.item);if(!p)return notify('主推商品已下架，请重新选择')
       edit(false,null,false,res.art,undefined,res.si,res.item)
       if(!editor)return
       Object.assign(editor,{name:res.title,script:res.talk})
       if($('#sxName'))$('#sxName').value=res.title
       if($('#sxBody'))$('#sxBody').value=res.talk
       preview();return
     }
     case 'aiDraft':{
       const res=ai.res;if(!res)return
       const p=lookup(res.si,res.item);if(!p)return notify('主推商品已下架，请重新选择')
       const rec=aiDraftRow(res,p,'AI 创作 · '+p.name)
       history(rec,'AI 创作存为草稿');save();notify('已存入草稿箱 · '+rec.name)
       return nav(V,'草稿箱')
     }
     case 'aiVideo':{
       if(ai.busy)return
       const res=ai.res;if(!res)return notify('请先生成创作方案')
       const p=lookup(res.si,res.item);if(!p)return notify('主推商品已下架，请重新选择')
       ai.busy=true;render()
       setTimeout(()=>{
         ai.busy=false
         const rec=aiDraftRow(res,p,'AI 生成视频 · 演示占位')
         history(rec,'AI 生成视频（演示）存入草稿');save();notify('模拟视频已生成并存入草稿箱 · '+rec.name)
         nav(V,'草稿箱')
       },900)
       return
     }
     case 'bulkYes':
       rows().filter(x=>id.split(',').includes(String(x.id))&&x.phase==='plan').forEach(x=>{x.phase='cancel';history(x,'批量取消排期')})
       break
     case 'expand':return $('.sx-room').classList.toggle('sx-focus')
     case 'pin':{
       if(!s)return
       s.pin=s.pin===String(id)?null:String(id);history(s,s.pin?'置顶评论':'取消置顶');save();return render()
     }
     case 'specialAdd':{
       if(!editor)return
       const i=editor.i,id=+$('#sxSpecialItem')?.value,price=+$('#sxSpecialPrice').value,stock=+$('#sxSpecialStock').value
       if(!lookup(i,id))return notify('请先勾选要讲解的商品')
       if(editor.special.length>=LIMIT.show)return notify('直播专属价最多 50 个商品')
       if(editor.special.some(x=>x.id===id))return notify('该商品已设置专属价')
       if(!(price>0)||price>=itemPrice(i,id))return notify('专属价需大于 0 且低于原价 '+money(itemPrice(i,id)))
       if(!(stock>0)||stock>itemStock(i,id))return notify('专属库存需在 1–'+itemStock(i,id)+' 之间')
       editor.special.push({id,price,stock});return refreshPlays()
     }
     case 'specialDel':editor.special.splice(+id,1);return refreshPlays()
     case 'voucherAdd':{
       if(!editor)return
       const name=$('#sxVoucherName').value.trim(),type=$('#sxVoucherType').value,amount=+$('#sxVoucherAmount').value,min=+$('#sxVoucherMin').value||0,qty=+$('#sxVoucherQty').value
       if(!name)return notify('请填写直播券名称')
       if(!(amount>0))return notify('请填写大于 0 的券面额')
       if(min>0&&amount>=min)return notify('券面额需小于使用门槛')
       if(!(qty>0)||qty%1)return notify('请填写整数张数')
       if(editor.vouchers.length>=LIMIT.voucher)return notify('直播券最多 10 张')
       editor.vouchers.push({name,type,amount,min,qty});return refreshPlays()
     }
     case 'voucherDel':editor.vouchers.splice(+id,1);return refreshPlays()
     case 'show':case 'stop':case 'send':case 'mute':{
       if(!s)return
       if(a!=='stop'&&blocked(s.i))return notify('店铺授权失效')
       if(a==='stop'||a==='show'){
         if(a==='show'&&(!s.ids.includes(+id)||!available(s.i,+id)))return notify('商品不可售')
         const prev=s.speaking
         s.show=a==='show';s.speaking=s.show?+id:null
         if(s.show){s.views+=5;s.timeline.push({t:elapsed(s),text:'开始讲解 '+(lookup(s.i,+id)?.name||id)})}
         else if(prev)s.timeline.push({t:elapsed(s),text:'停止讲解 '+(lookup(s.i,prev)?.name||prev)})
         history(s,s.show?'讲解商品 '+id:'停止讲解')
       }else if(a==='send'){
         const msg=$('#sxMessage').value.trim()
         if(!msg)return notify('请填写评论')
         s.comments.push(['运营',msg]);s.views+=3;s.clicks+=1;history(s,'发送模拟评论')
       }else{
         s.muted=s.muted.includes(id)?s.muted.filter(x=>x!==id):s.muted.concat(id)
         history(s,(s.muted.includes(id)?'禁言 ':'解除禁言 ')+id)
       }
       const focus=$('.sx-room').classList.contains('sx-focus')
       save();render()
       if(focus)$('.sx-room').classList.add('sx-focus')
       if(a==='send'){$('#sxComments').scrollTop=$('#sxComments').scrollHeight;$('#sxMessage').focus()}
       return
     }
     case 'pool':{
       const ids=[...new Set([...s.ids,...items(s.i).map(p=>p.itemId)])]
       return modal('管理商品队列',`<p>勾选要讲解的商品并按顺序排列；正在讲解的商品需先停止讲解才能移出队列。</p><div id="sxPool">${ids.map(x=>`<div>${line(`<label class="sx-check"><input type="checkbox" value="${x}" ${s.ids.includes(x)?'checked':''}>${esc(lookup(s.i,x)?.name||'已移除')}${s.speaking===x?note('正在讲解'):''}</label>`,plain('up','↑ 上移',x),plain('down','↓ 下移',x))}</div>`).join('')}</div>${primary('poolSave','更新队列',s.id)}`,false,'sx-modal')
     }
     case 'up':{
       const node=$('#sxPool input[value="'+id+'"]').closest('#sxPool > div')
       if(node.previousElementSibling)node.previousElementSibling.before(node)
       return
     }
     case 'down':{
       const node=$('#sxPool input[value="'+id+'"]').closest('#sxPool > div')
       if(node.nextElementSibling)node.nextElementSibling.after(node)
       return
     }
     case 'poolSave':{
       const ids=[...dialog.querySelectorAll('#sxPool input:checked')].map(el=>+el.value)
       if(!ids.length||ids.some(x=>!available(s.i,x))||blocked(s.i))return notify('请检查店铺授权并选择可售商品')
       if(s.speaking&&!ids.includes(s.speaking))return notify('请先停止讲解')
       s.ids=ids;s.item=ids[0];history(s,'更新商品队列');break
     }
     default:{
       if(!r)return
       if(a==='view'){
         if(r.phase==='on'){ui.room=r.id;return nav(L,'直播控制台')}
         return details(r)
       }
       if(a==='copy'||a==='edit')return edit(r.live,r,a==='copy')
       if(a==='cancel')return confirmBox('取消「'+r.name+'」的本地排期？','cancelYes',r.id)
       if(a==='end')return confirmBox('结束「'+r.name+'」？结束后将转入直播记录。','finish',r.id)
       if(a==='delete')return confirmBox('永久删除本地记录「'+r.name+'」？此操作无法撤销。','deleteYes',r.id,'确认删除')
       if(blocked(r.i)&&a!=='cancelYes')return notify('店铺授权失效，请先重新授权')
       if(a==='deleteYes'&&(r.phase==='draft'||!r.live&&r.phase==='done')){
         history(r,'删除记录');all().splice(all().indexOf(r),1)
       }else if(a==='run'&&r.phase==='plan'){
         if(issue(r))return notify(issue(r))
         if(r.file&&(!$('#sxDetailVideo')||$('#sxDetailVideo').readyState<2))return notify('请等待本地视频载入，文件缺失时请重新选择')
         if(r.live&&all().some(x=>x.live&&x.i===r.i&&x.phase==='on'))return notify('请先结束本店当前场次')
         r.actual=localNow(r.i);r.phase=r.live?'on':'pending';r.timeout=false;r.attempts=(r.attempts||0)+1;r.sentAt=Date.now()
         if(r.live){r.startedAt=Date.now();r.timeline=[];r.pin=null}
         history(r,r.live?'模拟开播':'已提交，等待回查');save()
         if(r.live){ui.room=r.id;return nav(L,'直播控制台')}
         render();return details(r)
       }else if(a==='cancelYes'&&r.phase==='plan'){r.phase='cancel';history(r,'取消排期')}
       else if(a==='finish'&&r.phase==='on'){
         // 场中累计的观看 / 点击 / 订单（讲解与互动会推进）直接沉淀为复盘数据
         r.phase='done';r.show=false;r.speaking=null;history(r,'结束场次');save();return nav(L,'直播记录')
       }else if(r.phase==='pending'){
         if(a==='wait'){r.timeout=true;history(r,'回查超时，等待再次查询');save();return details(r)}
         if(!['fail','receipt'].includes(a))return
         r.phase=a==='fail'?'failed':'done'
         if(a==='fail'){r.rejected.push(r.asset);(db.studioRejected??=[]).push({i:r.i,asset:r.asset})}
         history(r,a==='fail'?'模拟失败，素材被拒':'回查成功');save()
         return nav(V,a==='fail'?'发布计划':'视频列表')
       }
     }
   }
   dialog.close();save();render()
 }
 // 冒泡阶段处理：让 app.js 的捕获阶段角色拦截先生效，被拦的写操作不会进入内容模块
 document.addEventListener('click',e=>{
   const el=e.target.closest('[data-studio]')
   if(!el)return
   e.stopImmediatePropagation();handle(el.dataset)
 })
 document.addEventListener('keydown',e=>{
   if(e.key==='Enter'&&e.target.id==='sxMessage'&&!e.isComposing)handle({studio:'send'})
   if(e.key==='Enter'&&!e.shiftKey&&e.target.id==='sxAiKw'&&!e.isComposing){e.preventDefault();handle({studio:'aiSend'})}
   if(e.key==='Escape'&&!dialog.open)$('.sx-room')?.classList.remove('sx-focus')
 })
 document.addEventListener('input',e=>{
   if(e.target.closest('.sx-editor')){editor.preview=+(e.target.closest('.sx-target')?.dataset.store??editor.preview);preview()}
   if(e.target.id==='sxAiKw')ai.kw=e.target.value
   if(e.target.id==='sxSearch'&&!e.isComposing){
     ui.search=e.target.value;const pos=e.target.selectionStart;render();$('#sxSearch').focus();$('#sxSearch').setSelectionRange(pos,pos)
   }
 })
 document.addEventListener('change',async e=>{
   const el=e.target
   if(el.closest('.sx-editor'))preview()
   if(el.closest('.sx-editor')&&el.closest('.sx-products'))refreshPlays()
   if(el.id==='sxRooms'){ui.room=+el.value;render()}
   if(el.id==='sxFilter'){ui.filter=el.value;render()}
   if(el.id==='sxAcctSel'){state.shop=el.value;ui.schedPage=ui.queuePage=0;return render()}
   if(el.id==='sxAiShop'){ai.si=+el.value;ai.item='';ai.res=null;return render()}
   if(el.id==='sxAiItem'){ai.item=el.value;ai.res=null;return render()}
   if(el.id==='sxUpImg'||el.id==='sxUpVid'){const f=el.files[0],k=el.id==='sxUpImg'?'image':'video';el.value='';if(f)saveUpload(f,k);return}
   if(el.matches('.sx-dest')){el.closest('.sx-target').querySelector('.sx-config').hidden=!el.checked;$('#sxRights').checked=false;preview()}
   if(el.id==='sxLiveShop'){
     editor.i=+el.value;editor.ids=[];$('#sxTargets').innerHTML=fields(editor.i,editor);$('#sxRights').checked=false;preview()
   }
   if(el.id==='sxFile'&&el.files.length){
     const file=el.files[0],r=editor;el.value=''
     if(loading)return
     loading=true;fail('正在校验视频…')
     try{
       if(!file.type.startsWith('video/')||file.size>100*1024*1024||!file.size)throw Error('请选择 100 MB 以内、浏览器可播放的视频文件')
       const meta=await new Promise((resolve,reject)=>{
         const test=document.createElement('video'),url=URL.createObjectURL(file)
         const finish=ok=>{clearTimeout(timer);URL.revokeObjectURL(url);ok?resolve({w:test.videoWidth,h:test.videoHeight,d:test.duration}):reject(Error('浏览器无法解码该视频'))}
         const timer=setTimeout(()=>finish(false),10000)
         test.onloadeddata=()=>finish(test.videoWidth>0);test.onerror=()=>finish(false)
         test.muted=true;test.src=url;test.load()
       })
       // Shopee Video 规则：时长 3–60 秒，分辨率不超过 3840×2160
       if(!(meta.d>=3&&meta.d<=60)||Math.max(meta.w,meta.h)>3840)throw Error('Shopee Video 需 3–60 秒、分辨率不超过 3840×2160，当前 '+Math.round(meta.d||0)+' 秒 / '+meta.w+'×'+meta.h)
       const id=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer()))).join('-')
       await clipStore(id,file)
       if(r!==editor||!dialog.open||!$('#sxAssets'))return
       Object.assign(r,{asset:id,file:id,fileName:file.name,frame:null,photo:null,photoId:null,photoName:''});$('#sxRights').checked=false;fail('');choices()
     }catch(err){if($('#sxError'))fail((err&&err.message)||'请选择浏览器可播放的 100 MB 内视频，并允许本地存储')}finally{loading=false}
   }
 })
 document.addEventListener('close',e=>{
   if(e.target.tagName==='DIALOG'&&!e.target.open&&videoURL){e.target.querySelector('video')?.pause();URL.revokeObjectURL(videoURL);videoURL=''}
 },true)
 return {page}

})()
