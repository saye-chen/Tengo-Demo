// 内容运营原型。仅模拟本地状态，场次与媒体信号独立。
// 演示基准时间与活动营销模块一致：2026-12-17 15:00（UTC+8），泰国 / 越南按 UTC+7 为 14:00。
const STUDIO_NOW='2026-12-17T15:00'
const studio=(()=>{
 const items=i=>db.shopItems.filter(p=>p.shopIdx===i&&shopItemState(p)==='在售')
 const genStore=({i})=>{
   const p=items(i)[0]
   if(!p)return []
   return [true,false].flatMap(live=>[0,1,2].map(k=>{
     const age=[1+i,0,8+i][k],views=k===1?0:Math.round((4800+i*657)/(k+1)*(live?1:2.3))
     const onAir=live&&k===1&&i===0
     const rec={id:100+i*10+k+(live?0:5),live,i,item:p.itemId,name:p.name+' · '+(live?['新品体验夜','周末好物专场','人气返场']:['开箱实测','一分钟上手','日常使用指南'])[k],
      phase:k!==1?'done':live?(i===0?'on':'plan'):(i%2?'draft':'plan'),age,views,clicks:Math.floor(views*(.06+i*.008)),orders:Math.floor(views*(.003+i*.0005)),
      time:onAir?STUDIO_NOW:'2026-'+day(k===1&&(!live||i!==0)?1:-age).replace('/','-')+'T20:00',asset:clips[mediaIndex(p)],rights:true}
     // 进行中的演示场次（101）带开播以来的场中快照，结束时原样沉淀为复盘数据
     if(onAir)Object.assign(rec,{views:1286,clicks:172,orders:19})
     return rec
   }))
 }
 // 旧缓存里已保存的 studioRows 只含 6 家店铺：新店铺（SIP 附属店 / 3PF 非 PFF / 待授权店）补生成内容行
 const all=()=>{
   if(!Array.isArray(db.studioRows))db.studioRows=stores.flatMap(genStore)
   else if(stores.some(({i})=>!db.studioRows.some(r=>r.i===i))){
     const have=new Set(db.studioRows.map(r=>r.i))
     stores.filter(({i})=>!have.has(i)).forEach(s=>db.studioRows.push(...genStore(s)))
   }
   return db.studioRows
 }

 const L='直播管理',V='短视频管理'
 const ui={room:null,week:0,channel:'全部',metric:'views',sort:'gmv',layout:'网格',search:'',filter:'全部',todoPage:0,schedPage:0,queuePage:0,rankPage:0}
 const clips=['云感耳机','蓝牙键盘','运动手表','通勤背包','阅读台灯','便携音箱','数码相机','纯棉短袖','移动电源','快充头','商品示意']
 const lookup=(i,id)=>db.shopItems.find(p=>p.shopIdx===i&&String(p.itemId)===String(id))
 // 每店引导成交客单价（演示）：新增的 SIP 附属店 / 3PF 非 PFF / 待授权店补齐，避免取到 undefined 变成 NaN
 const gUnit=i=>({0:129,1:98,2:74,3:148,4:115,5:86,6:92,7:118,8:104}[i]??99)
 const available=(i,id)=>items(i).includes(lookup(i,id))
 const blocked=i=>db.disabled.includes(i)
 const zone=i=>['TH','VN'].includes(stores[i].code)?'UTC+7':'UTC+8'
 const localNow=i=>'2026-12-17T'+(zone(i)==='UTC+7'?'14':'15')+':00'
 const iso=d=>new Date(Date.UTC(2026,11,17+d)).toISOString().slice(0,10)
 const weekday=d=>'日一二三四五六'[new Date(d+'T00:00:00').getDay()]
 const benchmark=`基准时间 2026-12-17 15:00（UTC+8）· 泰国 / 越南为 14:00`
 const stamp=t=>t?t.slice(5,16).replace('T',' '):'未排期'
 const fmt=n=>Math.round(n).toLocaleString('zh-CN')
 const ratio=(x,y)=>y?(100*x/y).toFixed(2)+'%':'—'
 const sum=(a,k)=>a.reduce((t,r)=>t+r[k],0)
 const mediaIndex=p=>({0:0,1:1,2:2,3:3,4:4,7:5,5:6,10:7}[p?.sourceProduct]??({8801003:8,8806003:9}[p?.itemId]??10))
 const imageURL=r=>r.file&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(r.frame||'')?r.frame:studioArt(r.art||0,r.cover||0)
 const img=(r,c='')=>`<img class="sx-img ${c}" src="${imageURL(r)}" alt="${clips[r.art||0]}示意封面">`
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
     r.rejected??=r.phase==='failed'?[r.asset]:[]
     r.gmv=r.orders*gUnit(r.i)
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
     </div></div>`
 }
 function calendar(a){
   // 周一起始：2026-12-14（周一）— 12-20（周日）为本周
   const days=Array.from({length:7},(_,i)=>iso(ui.week*7-3+i))
   return card(`${days[0]} — ${days[6].slice(5)}${ui.week?` · ${ui.week<0?'上':'下'} ${Math.abs(ui.week)} 周`:''}`,`<div class="sx-week">${days.map((d,i)=>{
     const events=a.filter(r=>!['draft','cancel'].includes(r.phase)&&date(r)?.startsWith(d)).sort((x,y)=>date(x).localeCompare(date(y)))
     return `<section class="${d===iso(0)?'today':''}"><strong>周${weekday(d)}　${d.slice(8)}${d===iso(0)?' · 今天':''}</strong>${events.map(r=>b('view',`<b>${date(r).slice(11)} · ${kind(r)}</b>${esc(r.name)}${note(shop(r)+' · '+phase(r))}`,r.id,'sx-event '+(r.live?'stream':''))).join('')}${b('day','＋ 排期',d,'text')}</section>`
   }).join('')}</div>`+note('店铺当地时间 · 紫色为视频，珊瑚色为直播 · 周一为每周第一天 · 不含草稿和已取消记录'),flex(b('week','← 上一周',-1),b('week','回到本周',0),b('week','下一周 →',1)))
 }
 function library(){
   return `<div class="sx-gallery">${clips.map((name,i)=>`<section>${img({art:i})}<h3>${name}</h3>${note('原创示意封面 · 3 种构图')}${line(plain('fromAsset','制作视频',i),plain('fromLive','策划直播',i))}</section>`).join('')}</div>`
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
   const days=Array.from({length:state.days},(_,i)=>iso(i-state.days+1)),metric=ui.metric
   const series=['直播','短视频'].map((name,j)=>({name,color:j?'#6458df':'#f27854',data:days.map(d=>sum(done.filter(r=>date(r).startsWith(d)&&kind(r)===name),metric))})).filter(s=>mode==='全部'||s.name===mode)
   const totalsBy=Object.fromEntries(Object.keys(labels).map(k=>[k,sum(done,k)]))
   const {views,clicks,orders}=totalsBy
   const ranked=done.slice().sort((x,y)=>y[ui.sort]-x[ui.sort]),rp=pageOf(ranked,'rankPage',8)
   const top=ranked[0],avg=views?orders/views:0,mean=views/(done.length||1)
   const potential=ranked.find(r=>r.views<mean&&r.views&&r.orders/r.views>avg)
   const header=line(note(`${days[0]} 至 ${days.at(-1)} · 按发布或开播日归组的已完成内容累计表现 · 模拟归因`),channel?'':switcher('channel',['全部','直播','短视频'],ui.channel))
   if(!done.length)return header+blank('当前周期暂无完成记录')
   const kpis=Object.entries(labels).map(([k,l])=>b('metric',`${note(l)}<strong>${totals(done,k)}</strong>`,k,k===metric?'chosen':'')).join('')
   const funnel=[['观看',views],['商品点击',clicks],['订单',orders]]
   const productsBy=new Map()
   for(const r of done)r.ids.forEach((id,j)=>{
     const k=r.i+'-'+id,part=productsBy.get(k)||{p:lookup(r.i,id)?.name||String(id),i:r.i,orders:0,clicks:0,gmv:0}
     for(const m of ['orders','clicks'])part[m]+=Math.floor(r[m]/r.ids.length)+(j<r[m]%r.ids.length?1:0)
     part.gmv=part.orders*gUnit(r.i);productsBy.set(k,part)
   })
   const ordered=[...productsBy.values()].sort((a,b)=>b.gmv-a.gmv)
   return `<div class="sx-analysis">${header}<div class="sx-columns"><div>
    ${card('内容表现',`<div class="sx-kpis">${kpis}</div>${chart(series,days.map(d=>d.slice(5)),metric)}${note('选择上方指标切换趋势 · 无发布的日期计为 0')}`,flex(...series.map(s=>`<span style="color:${s.color}">● ${s.name}</span>`)))}
    </div><div>${card('带货转化漏斗',`<div class="sx-funnel">${funnel.map(([name,n],j)=>`<div>${line(name,`<b>${fmt(n)}</b>`)}<div style="width:${[100,76,52][j]}%"></div>${j?note('上一步转化 '+ratio(n,funnel[j-1][1])):''}</div>`).join('')}</div>${line('千次观看成交',`<b>${views?money(totalsBy.gmv*1000/views):'—'}</b>`)}`)}</div></div>
    ${potential?`<div class="sx-advice">${icon('TrendingUp',21)}<div><b>值得扩大曝光 · ${esc(potential.name)}</b>${note(`观看低于作品均值，观看到下单 ${ratio(potential.orders,potential.views)}，高于整体 ${ratio(orders,views)}。可测试新封面。`)}</div>${b('copy','复用内容',potential.id)}</div>`:''}
    <div class="sx-columns">${card('内容机会分布',matrix(done,mean,avg),flex(...series.map(s=>`<span style="color:${s.color}">● ${s.name}</span>`)))}
    ${card('重点作品',ranked.slice(0,3).map((r,i)=>`<div class="sx-leader">${entry(r)}${line('<b>'+value(r[ui.sort],ui.sort)+'</b>',inspect(r))}</div>`).join(''),note('按'+labels[ui.sort]))}</div>
    ${card('作品表现 · '+done.length,table(['内容 / 店铺','观看','点击率','订单','成交额','表现分组',''],rp.items.map(r=>[entry(r),fmt(r.views),ratio(r.clicks,r.views),r.orders,money(r.gmv),r.views?(r.views>=mean?'高观看':'低观看')+' · '+(r.orders/r.views>=avg?'高转化':'低转化'):'待积累',inspect(r)]))+pager(rp,'rankPage'),switcher('sort',['成交额','观看量','订单量'],{views:'观看量',gmv:'成交额',orders:'订单量'}[ui.sort]))}
    <div class="sx-columns">${card('商品带货排行',ordered.map((p,i)=>line(`<b>${i+1}　${esc(p.p)}${note(stores[p.i].name)}</b>`,`${p.clicks} 点击 · ${p.orders} 单`,money(p.gmv))).join('')+note('演示按关联商品均分点击和订单，余数依次分配。'))}
    ${card('分析口径',`<p>观看分组以单条平均观看量为界，转化分组以整体订单 / 观看为界。成交为模拟客单价 × 引导订单，不能与其他渠道直接相加。</p><p>领先作品占所选指标 ${ratio(top[ui.sort],totalsBy[ui.sort])}。受众画像、平台实时归因待授权与字段验证。</p>`)}</div></div>`
 }
 function room(data){
   const running=data.filter(x=>x.phase==='on'),r=running.find(x=>x.id===ui.room)||running[0]
   if(!r)return card('当前没有进行中的场次',queue(active(data).filter(r=>r.phase==='plan')),primary('liveNew','＋ 策划直播'))
   ui.room=r.id
   const speaker=r.speaking,focus=lookup(r.i,speaker||r.ids[0])
   r.comments??=[['Lina','这个商品有几种颜色？'],['Amin','能演示一下怎么使用吗？'],['Sarah','刚下单，期待收到！'],['Joey','还有库存吗？']]
   r.muted??=[]
   const productRows=r.ids.map((id,i)=>{
     const p=lookup(r.i,id),on=speaker===id
     return `<section class="${on?'talking':''}">${img({art:mediaIndex(p)})}<div><b>${i+1}. ${esc(p?.name||'商品已移除')}</b>${note(available(r.i,id)?'可用库存 '+sum(p.models,'stock'):'不可售')}${b(on?'stop':'show',on?'■ 停止讲解':speaker?'切换讲解':'▶ 开始讲解',id,on?'sx-stop':'sx-go',!on&&(!available(r.i,id)||blocked(r.i))?'disabled':'')}</div></section>`
   }).join('')
   const chat=r.comments.map(([name,msg])=>`<div class="sx-chatline"><i>${esc(name[0])}</i><div>${line(`<b>${esc(name)}</b>`,name==='运营'?'':plain('mute',r.muted.includes(name)?'解除禁言':'禁言',name))}${esc(msg)}</div></div>`).join('')
   return `<div class="sx-room">${line(flex('<span class="sx-live">● 场次已开</span>',`<strong>${esc(r.name)}</strong>`,note(shop(r)+' · #'+r.id)),flex(running.length>1?`<select id="sxRooms" aria-label="切换场次">${running.map(x=>`<option value="${x.id}" ${r===x?'selected':''}>${shop(x)}</option>`).join('')}</select>`:'',b('expand','专注模式'),b('end','结束场次',r.id,'sx-danger')))}
   <div class="sx-broadcast">
   <div class="sx-tray">${line('<h3>商品队列 · '+r.ids.length+'</h3>',plain('pool','＋ 管理',r.id))}${productRows}</div>
   <div class="sx-stage"><div class="sx-monitor">${img({art:mediaIndex(focus),cover:r.cover})}<div><span>场次封面 · 非实时画面</span><h2>${esc(focus?.name||'待选择商品')}</h2>${speaker?'正在讲解':'尚未讲解'} · 推流未验证</div></div>
   ${line('<b>主播提示</b>',note('请在主播端确认画面与声音'))}<p>${esc(r.script||'欢迎新进入的观众，介绍商品使用场景，再演示核心功能。')}</p>
   <div class="sx-telemetry">${[['观看次数','views'],['商品点击','clicks'],['引导订单','orders']].map(([n,k])=>`<div>${note(n)}<strong>${fmt(r[k])}</strong></div>`).join('')}</div>
   ${note('场中快照 · 本地模拟，随讲解与互动累计，不代表平台实时信号')}</div>
   <div class="sx-chat">${line('<h3>直播互动</h3>',note('本地模拟'))}<div id="sxComments">${chat}</div><div class="sx-compose"><input id="sxMessage" aria-label="发送直播评论" maxlength="150" placeholder="回复观众，按 Enter 发送">${primary('send','发送',r.id)}</div></div>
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
 function fields(i,r){
   const s=stores[i],list=items(i),ids=r.i===i?r.ids:[],selected=ids||[]
   return `<section class="sx-target" data-store="${i}">
   <label class="sx-check"><input type="checkbox" class="sx-dest" ${i===r.i?'checked':''} ${editor.lock||r.live||blocked(i)?'disabled':''}>${s.code}　${s.name} ${note(blocked(i)?'授权失效':zone(i))}</label>
   <div class="sx-config" ${i!==r.i?'hidden':''}>
   <label>当地时间<input type="datetime-local" class="sx-time" value="${esc(r.time)}"></label>
   ${r.live?'':`<label>本地化文案 · ${s.lang}<input class="sx-local" maxlength="300" placeholder="留空使用主文案" value="${i===r.i?esc(r.local||''):''}"></label>`}
   <div class="sx-products">${list.map(p=>`<label class="sx-check"><input type="checkbox" value="${p.itemId}" ${selected.includes(p.itemId)?'checked':''}>${esc(p.name)} ${note('库存 '+sum(p.models,'stock'))}</label>`).join('')||note('暂无在售商品，当前仅可保存草稿')}</div>
   ${selected.some(id=>!available(i,id))?note('原商品已不可售，请重新勾选'):''}</div></section>`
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
   $('#sxPreview img').src=imageURL(r)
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
 }
 function choices(){
   const r=editor
   $('#sxAssets').innerHTML=clips.map((name,i)=>b('asset',img({art:i})+note(name),i,i===r.art&&!r.file?'chosen':'',`aria-pressed="${i===r.art&&!r.file}"`)).join('')
   $('#sxCovers').innerHTML=r.file?flex(b('frame','选当前帧为封面'),b('poster','查看封面')):[0,1,2].map(i=>b('cover',img({...r,cover:i}),i,i===r.cover?'chosen':'',`aria-label="构图 ${i+1}" aria-pressed="${i===r.cover}"`)).join('')
   $('#sxFileName').textContent=r.file?'本地视频 · '+r.fileName:'示意素材 · '+clips[r.art]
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
 function edit(live,source,copy=false,art,time){
   const lock=!!source&&!copy
   if(source&&blocked(source.i))return notify('原店铺授权失效，已锁定记录，请先重新授权')
   const allowed=scoped().filter(s=>!blocked(s.i))
   if(!scoped().length)return notify('当前筛选范围没有店铺，请调整顶部主体 / 市场 / 店铺筛选')
   if(!allowed.length)return notify('当前范围店铺均授权失效，请先重新授权')
   const i=source?.i??allowed.find(s=>items(s.i).some(p=>mediaIndex(p)===art))?.i??allowed[0].i
   const r=editor={i,live,ids:[],name:'',cover:0,art:art??mediaIndex(items(i)[0]),...source,lock,time:lock?source.time:(time||iso(1))+'T20:00',rights:lock&&source.rights}
   if(!lock)delete r.id
   if(!source)r.asset=clips[r.art]
   r.rejected=source?.rejected?.slice()||[]
   const targets=live||lock?[stores[i]]:scoped()
   modal(live?'策划直播':'视频制作',`<div class="sx-editor ${live?'sx-production':''}"><div class="sx-editorForm"><div class="sx-mobilePreview">${plain('preview','查看预览 ↓')}</div>
   <div class="sx-step"><b>01</b>${live?'直播主题与场次封面':'选择素材与封面'}${live?'':`<label class="sx-upload">＋ 选择本地视频<input type="file" accept="video/*" id="sxFile" hidden></label>`}</div>
   <div id="sxAssets"></div>${line('<div id="sxCovers"></div>','<small id="sxFileName"></small>')}
   <div class="sx-step"><b>02</b>${live?'直播准备':'作品信息'}</div>
   <label>${live?'场次名称':'视频标题'}<input id="sxName" maxlength="70" placeholder="${live?'例：周末新品体验夜':'例：通勤耳机开箱实测'}" value="${esc(r.name)}"></label>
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
   if(r.file&&a!=='draft'&&(!$('#sxVideo')||$('#sxVideo').readyState<2))return fail('本地视频不可用或尚未载入，请重新选择或等待加载')
   const targets=[...dialog.querySelectorAll('.sx-target')].filter(el=>el.querySelector('.sx-dest').checked)
   if(!targets.length)return fail('请选择目标店铺')
   const updates=[],errors=[]
   for(const el of targets){
     const i=+el.dataset.store,ids=[...el.querySelectorAll('.sx-products input:checked')].map(x=>+x.value),time=el.querySelector('.sx-time').value
     const old=rows().find(x=>x.id===r.id)
     const next={id:r.id||Date.now()*100+(serial++%100),i,live:r.live,ids,item:ids[0],name:title,script,host:$('#sxHost')?.value||'',local:el.querySelector('.sx-local')?.value||'',time,art:r.art,cover:r.cover,asset:r.asset,file:r.file,fileName:r.fileName,frame:r.frame,rights:$('#sxRights').checked,phase:a==='now'?'pending':a,actual:a==='now'?localNow(i):'',views:0,clicks:0,orders:0,rejected:r.rejected.slice(),history:old?.history||[],attempts:old?.attempts||0}
     const error=(!isScoped(next)||blocked(i)||r.lock&&(!old||old.i!==i||!editable(old)))?'店铺或记录不可修改':a!=='draft'&&(issue(next)||(a==='plan'&&(!time||time<=localNow(i))?'请选择未来时间':r.live&&all().some(x=>x.id!==r.id&&x.i===i&&x.live&&x.phase==='plan'&&x.time===time)?'该时段已有直播':''))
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
   if(live)return `${pills([['进行中场次',count(a,'on'),'live'],['待开播',count(a,'plan'),'info'],['已结束 · 近 '+state.days+' 天',done.length],['待回查 / 失败',count(a,'pending')+count(a,'failed'),count(a,'failed')?'danger':'']])}<div class="sx-columns"><div>${running?`<section class="sx-air">${img(running)}<div><span class="sx-live">● 场次进行中</span><h2>${esc(running.name)}</h2>${note(shop(running)+' · 推流待确认')}${primary('view','进入直播控制台 →',running.id)}</div></section>`:''}
    ${card('直播排班',queue(sched.items)+pager(sched,'schedPage'),plain('nav','按周查看','内容日历'))}</div>
    <div>${card('近 '+state.days+' 天 · 直播表现',line('结束场次',done.length)+line('观看次数',totals(done,'views'))+line('引导成交',totals(done,'gmv'))+plain('tab','查看直播复盘 →','直播复盘'))}
    ${card('开播准备',`<ol><li>核对店铺授权和当地时间</li><li>检查商品库存与讲解顺序</li><li>在主播端确认画面与声音</li></ol>`+b('liveNew','＋ 策划新场次'))}</div></div>`
   return `${pills([['已排期',count(a,'plan'),'info'],['待回查',count(a,'pending'),'warn'],['发布失败',count(a,'failed'),'danger'],['已发布 · 近 '+state.days+' 天',done.filter(r=>!r.live).length],['草稿',count(a,'draft')]])}
   <div class="sx-videoShelf">${line('<h3>热门作品 · 近 '+state.days+' 天</h3>',plain('tab','全部作品 →','视频列表'))}<div>${done.filter(r=>!r.live).sort((a,b)=>b.views-a.views).slice(0,5).map(r=>b('view',`${img(r)}<div>${note('▶ '+fmt(r.views))}<b>${esc(r.name)}</b></div>`,r.id,'sx-tile')).join('')||blank()}</div></div>
   <div class="sx-columns"><div>${card('发布队列',queue(queuePage.items)+pager(queuePage,'queuePage'),plain('tab','管理计划','发布计划'))}</div>
   <div>${card('继续创作 · '+count(a,'draft'),queue(todo.filter(x=>x.phase==='draft').slice(0,3)),plain('tab','草稿箱','草稿箱'))}</div></div>`
 }
 function page(name){
   const live=name===L,group=live||name===V,a=rows(),data=a.filter(x=>x.live===live),list=group?pageTabs[name].split(' '):[],tab=list.includes(state.tab)?state.tab:list[0]
   if(ui.route!==name+tab){ui.route=name+tab;ui.search='';ui.filter='全部'}
   const head=title(name,({'内容总览':'跨店经营与今日待办 · '+benchmark,'内容分析':'对比直播与短视频的带货表现 · '+benchmark,'内容日历':'按店铺当地时间统筹发布与开播 · '+benchmark,'内容素材库':'示意素材可复用至不同店铺，实际视频在制作页选择'})[name]||benchmark+' · 店铺当地时间 · 周期适用于概览与分析',flex(plain('api','接口范围'),group?primary(live?'liveNew':'videoNew',live?'＋ 创建直播':'＋ 新建视频'):name==='内容分析'?b('nav','内容总览','内容总览'):flex(b('liveNew','＋ 直播'),primary('videoNew','＋ 视频'))))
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
    <h3>关联商品</h3>${r.ids.map(id=>line(esc(lookup(r.i,id)?.name||'已移除'),note(available(r.i,id)?'在售':'不可售'))).join('')}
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
   <h3>本地管理（不在 Open Platform 范围）</h3><p>内容日历、排期、草稿、脚本、负责人、分店编排、本地视频文件、评论模拟与推流画面 / 声音核验均由 Tengo 本地管理。Livestream / Video 都是 User-type API：授权角色为卖家时 auth_type=seller，公共参数用 user_id + access_token（不是 shop_id）。</p>`,true,'sx-modal')
 }


 const currentRoom=()=>rows().find(x=>x.live&&x.id===ui.room&&x.phase==='on')
 const confirmBox=(text,act,id)=>modal('确认操作',`<p>${esc(text)}</p>${flex(b('close','返回'),primary(act,'确认',id))}`,false,'sx-modal')
 function handle({studio:a,id}){
   const r=rows().find(x=>x.id===+id),s=currentRoom()
   switch(a){
     case 'close':return dialog.close()
     case 'api':return api()
     case 'nav':return nav(id)
     case 'tab':return nav(id.startsWith('直播')?L:V,id)
     case 'week':ui.week=+id?ui.week+Number(id):0;return render()
     case 'day':return modal('安排 '+id,flex(b('liveNew','策划直播',id),primary('videoNew','制作视频',id)))
     case 'liveNew':case 'videoNew':return edit(a==='liveNew',null,false,undefined,id)
     case 'fromAsset':case 'fromLive':return edit(a==='fromLive',null,false,+id)
     case 'channel':case 'metric':ui[a]=id;ui.rankPage=0;return render()
     case 'layout':ui.layout=id;return render()
     case 'sort':ui.sort={'成交额':'gmv','观看量':'views','订单量':'orders'}[id];ui.rankPage=0;return render()
     case 'todoPage':case 'schedPage':case 'queuePage':case 'rankPage':ui[a]=+id;return render()
     case 'asset':
       if(loading)return
       Object.assign(editor,{art:+id,file:null,frame:null,fileName:'',asset:clips[+id]})
       $('#sxRights').checked=false;return choices()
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
     case 'template':$('#sxBody').value=`${clips[editor.art]}上手体验，看看哪些细节适合你的日常。 #开箱 #好物分享`;return preview()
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
     case 'bulkYes':
       rows().filter(x=>id.split(',').includes(String(x.id))&&x.phase==='plan').forEach(x=>{x.phase='cancel';history(x,'批量取消排期')})
       break
     case 'expand':return $('.sx-room').classList.toggle('sx-focus')
     case 'show':case 'stop':case 'send':case 'mute':{
       if(!s)return
       if(a!=='stop'&&blocked(s.i))return notify('店铺授权失效')
       if(a==='stop'||a==='show'){
         if(a==='show'&&(!s.ids.includes(+id)||!available(s.i,+id)))return notify('商品不可售')
         s.show=a==='show';s.speaking=s.show?+id:null
         if(s.show)s.views+=5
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
       if(a==='delete')return confirmBox('永久删除本地记录「'+r.name+'」？此操作无法撤销。','deleteYes',r.id)
       if(blocked(r.i)&&a!=='cancelYes')return notify('店铺授权失效，请先重新授权')
       if(a==='deleteYes'&&(r.phase==='draft'||!r.live&&r.phase==='done')){
         history(r,'删除记录');all().splice(all().indexOf(r),1)
       }else if(a==='run'&&r.phase==='plan'){
         if(issue(r))return notify(issue(r))
         if(r.file&&(!$('#sxDetailVideo')||$('#sxDetailVideo').readyState<2))return notify('请等待本地视频载入，文件缺失时请重新选择')
         if(r.live&&all().some(x=>x.live&&x.i===r.i&&x.phase==='on'))return notify('请先结束本店当前场次')
         r.actual=localNow(r.i);r.phase=r.live?'on':'pending';r.timeout=false;r.attempts=(r.attempts||0)+1;r.sentAt=Date.now()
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
 document.addEventListener('click',e=>{
   const el=e.target.closest('[data-studio]')
   if(!el)return
   e.stopImmediatePropagation();handle(el.dataset)
 },true)
 document.addEventListener('keydown',e=>{
   if(e.key==='Enter'&&e.target.id==='sxMessage'&&!e.isComposing)handle({studio:'send'})
   if(e.key==='Escape'&&!dialog.open)$('.sx-room')?.classList.remove('sx-focus')
 })
 document.addEventListener('input',e=>{
   if(e.target.closest('.sx-editor')){editor.preview=+(e.target.closest('.sx-target')?.dataset.store??editor.preview);preview()}
   if(e.target.id==='sxSearch'&&!e.isComposing){
     ui.search=e.target.value;const pos=e.target.selectionStart;render();$('#sxSearch').focus();$('#sxSearch').setSelectionRange(pos,pos)
   }
 })
 document.addEventListener('change',async e=>{
   const el=e.target
   if(el.closest('.sx-editor'))preview()
   if(el.id==='sxRooms'){ui.room=+el.value;render()}
   if(el.id==='sxFilter'){ui.filter=el.value;render()}
   if(el.matches('.sx-dest')){el.closest('.sx-target').querySelector('.sx-config').hidden=!el.checked;$('#sxRights').checked=false;preview()}
   if(el.id==='sxLiveShop'){
     editor.i=+el.value;editor.ids=[];$('#sxTargets').innerHTML=fields(editor.i,editor);$('#sxRights').checked=false;preview()
   }
   if(el.id==='sxFile'&&el.files.length){
     const file=el.files[0],r=editor;el.value=''
     if(loading)return
     loading=true;fail('正在校验视频…')
     try{
       if(!file.type.startsWith('video/')||file.size>100*1024*1024||!file.size)throw Error()
       await new Promise((resolve,reject)=>{
         const test=document.createElement('video'),url=URL.createObjectURL(file)
         const finish=ok=>{clearTimeout(timer);URL.revokeObjectURL(url);ok?resolve():reject(Error())}
         const timer=setTimeout(()=>finish(false),10000)
         test.onloadeddata=()=>finish(test.videoWidth>0);test.onerror=()=>finish(false)
         test.muted=true;test.src=url;test.load()
       })
       const id=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer()))).join('-')
       await clipStore(id,file)
       if(r!==editor||!dialog.open||!$('#sxAssets'))return
       Object.assign(r,{asset:id,file:id,fileName:file.name,frame:null});$('#sxRights').checked=false;fail('');choices()
     }catch{if($('#sxError'))fail('请选择浏览器可播放的 100 MB 内视频，并允许本地存储')}finally{loading=false}
   }
 })
 document.addEventListener('close',e=>{
   if(e.target.tagName==='DIALOG'&&!e.target.open&&videoURL){e.target.querySelector('video')?.pause();URL.revokeObjectURL(videoURL);videoURL=''}
 },true)
 return {page}

})()
