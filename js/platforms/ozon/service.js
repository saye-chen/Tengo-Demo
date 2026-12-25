// Ozon 客户运营：评价管理 / 买家问答 / 买家聊天
const ozCsKey=x=>`${x.shop}|${x.id}`
const ozCsProduct=x=>ozDb.products.find(p=>p.shop===x.shop&&p.offerId===x.offerId)
const ozCsPending=x=>['未回答','未回复','待回复'].includes(x.status)
const ozCsUnread=x=>x.unread??(x.status==='待回复')
const ozCsWrite=()=>['管理员','运营'].includes(roleOf())
const ozCsDraft=new Map()
const ozCsDraftKey=x=>`${state.user}|${ozCsKey(x)}`
const ozCsCount=v=>Array.isArray(v)?v.length:+v||0
const ozCsMedia=x=>!!(ozCsCount(x.photos)+ozCsCount(x.videos))
const ozCsContent=x=>!!(x.text?.trim()||ozCsMedia(x))
const ozCsDelay=x=>ozCsPending(x)&&Number.isFinite(x.waitHours)?` · 已等待 ${x.waitHours} 小时`:''
const ozCsLate=x=>ozCsPending(x)&&x.waitHours>=24
const ozCsPost=x=>x.posting&&ozDb.postings.find(p=>p.shop===x.shop&&p.no===x.posting)
const ozCsLow=x=>x.rating<=3&&!x.handled
const ozCsEditable=x=>ozCsWrite()&&ozCsPending(x)&&!x.reply&&!x.answer&&ozCsContent(x)
const ozCsStars=n=>`<span class="ozCsStars" aria-label="${n} 星">${'★'.repeat(n)}<span>${'★'.repeat(5-n)}</span></span>`
const ozCsBuyer=x=>x.buyer?` · 买家 ${esc(x.buyer)}`:''
const ozCsMediaTags=x=>ozCsMedia(x)?`<div class="ozCsMedia">${ozCsCount(x.photos)?ozTag('图片 '+ozCsCount(x.photos),'info'):''}${ozCsCount(x.videos)?ozTag('视频 '+ozCsCount(x.videos),'info'):''}</div>`:''
const ozCsProductBlock=x=>{const p=ozCsProduct(x);return `<div class="ozCsProduct">${ozShopCell(x.shop)}<b>${esc(p?.name||x.offerId)}</b><small>${esc(x.offerId)} · SKU ${esc(p?.sku||'—')}</small></div>`}

function ozCsQueue(rv,chat){
 const pool=chat?ozDb.chats:rv?ozDb.reviews:ozDb.questions
 const q=(state.ozQ||'').trim().toLowerCase(),rate=rv?+state.ozRvRate||0:0
 const all=pool.filter(x=>ozInScope(x.shop))
 const base=all.filter(x=>{
  const p=ozCsProduct(x),post=ozCsPost(x)
  return (!rate||rate===x.rating)&&[x.id,ozShop(x.shop).short,x.offerId,p?.name,p?.sku,x.text,x.reply,x.answer,x.buyer,x.topic,x.posting,post?.tracking,...(post?.items||[]).map(i=>i.name+' '+i.offerId),...(x.msgs||[]).flatMap(m=>m)].join(' ').toLowerCase().includes(q)
 })
 const field=chat?'ozChatF':rv?'ozRv':'ozSv',st=state[field]||''
 const filters=[['全部',()=>true],[chat?'待回复':rv?'未回复':'未回答',ozCsPending],[rv||chat?'已回复':'已回答',x=>!ozCsPending(x)]]
 if(rv)filters.push(['低分待跟进',ozCsLow],['已处理',x=>x.handled],['含媒体',ozCsMedia])
 else filters.push(['等待 ≥24h',ozCsLate])
 if(chat)filters.push(['未读',ozCsUnread])
 const list=base.filter((filters.find(([s])=>s===st)||filters[0])[1])
 const priority=x=>rv?(x.handled?-1:(ozCsLow(x)?4:0)+Number(ozCsPending(x))):Number(ozCsPending(x))
 list.sort((a,b)=>priority(b)-priority(a)||(rv?a.rating-b.rating:(b.waitHours||0)-(a.waitHours||0)))
 const ph=chat?'买家 / 货件 / 物流单号':rv?'商品 / SKU / 编号 / 买家 / 内容':'商品 / SKU / 编号 / 买家 / 提问'
 const tools=`<div class="filters ozCsTools">${filters.map(([s,f],i)=>ozChip(field,i?s:'',s+' '+base.filter(f).length,st)).join('')}${ozSearchBox(ph)}${q||st||rate?btn('清空筛选','ozCsClear'):''}</div>`
 return {all,list,tools,rate}
}
function ozCsScale(all,rate){
 const n=all.length,avg=n?all.reduce((s,x)=>s+x.rating,0)/n:0
 const good=n?all.filter(x=>x.rating>=4).length/n:0,pending=all.filter(ozCsPending).length,replied=n-pending,low=all.filter(ozCsLow).length
 return `<div class="ozCsScale card">
 <div class="ozCsScore"><small>平均评分</small><div class="ozCsScoreV"><strong>${n?avg.toFixed(2):'—'}</strong><em>★</em></div>${ozCsStars(Math.round(avg))}<span class="ozCsSub">共 ${n} 条评价 · 4–5 星占比 ${n?ozPct(good):'—'}</span></div>
 <div class="ozCsHist" role="group" aria-label="按星级筛选">${[5,4,3,2,1].map(v=>{const c=all.filter(x=>x.rating===v).length,w=n?100*c/n:0;return `<button type="button" aria-pressed="${rate===v}" data-act="ozFilter" data-f="ozRvRate" data-key="${v}"><span>${v} 星</span><span class="ozCsHistBar"><i style="width:${w}%"></i></span><b>${c}</b><em>${n?Math.round(w)+'%':'—'}</em></button>`}).join('')}</div>
 <div class="ozCsScaleSide">
  <div><small>待回复</small><b>${pending}</b><span>占全部 ${n?ozPct(pending/n):'—'}</span></div>
  <div><small>低分待跟进</small><b>${low}</b><span>1–3 星且未处理</span></div>
  <div><small>回复率</small><b>${n?ozPct(replied/n):'—'}</b><span>已回复 ${replied} 条</span></div>
 </div></div>`
}
// 问答摘要：复用营销页带占比的统计卡（ozM2Stat），四格分别表示全部 / 待回答 / 超 24h / 回答率
function ozCsSummary(all,pending,shopCount){
 const n=all.length,late=all.filter(ozCsLate).length,answered=n-pending,sh=v=>n?Math.round(v/n*100):0
 const tile=(cls,label,em,val,bar,sub)=>`<div class="ozM2Stat ${cls}"><span class="ozM2StatTop"><i class="ozM2Dot"></i><small>${label}</small>${em?`<em>${em}</em>`:''}</span><b>${val}</b><span class="ozM2StatBar"><i style="width:${bar}%"></i></span><span class="ozM2StatSub">${sub}</span></div>`
 return `<div class="ozM2Stats">${[
  tile('off','全部提问','',n,n?100:0,`${shopCount} 家授权店铺`),
  tile('warn','待回答',sh(pending)+'%',pending,sh(pending),`其中超 24 小时 ${late} 条`),
  tile('bad','等待 ≥24h',sh(late)+'%',late,sh(late),`占待回答 ${pending?ozPct(late/pending):'—'}`),
  tile('on','回答率',`${answered} / ${n}`,n?ozPct(answered/n):'—',sh(answered),`已回答 ${answered} 条`)
 ].join('')}</div>`
}
function ozCsReviewCard(x){
 const key=esc(ozCsKey(x)),drafted=ozCsDraft.has(ozCsDraftKey(x))
 const body=`<div class="ozCsBody">
 <div class="ozCsMeta">${ozCsStars(x.rating)} ${ozBadge(x.status)}${x.handled?' '+ozTag('已处理',''):''}<small>${esc(x.id)} · ${esc(x.day)}${ozCsBuyer(x)}</small></div>
 <h3>${esc(x.text||(ozCsMedia(x)?'买家未填写文字，仅上传了图片或视频':'仅评分，未填写文字'))}</h3>${ozCsMediaTags(x)}
 ${x.reply?`<div class="ozCsQuote"><b>店铺回应</b>${esc(x.reply)}</div>`:''}</div>`
 return `<article class="card ozCsRow">${ozCsProductBlock(x)}${body}
 <div class="ozCsActions">${ozCsEditable(x)?btn(drafted?'继续编辑':'回复评价','ozCsOpen',key,'primary'):btn('查看详情','ozCsOpen',key)}${ozCsWrite()?`<button class="text" data-act="ozCsHandle" data-key="${key}">${x.handled?'重新跟进':'标记处理'}</button>`:''}</div></article>`
}
function ozCsQuestionRow(x){
 const key=esc(ozCsKey(x)),drafted=ozCsDraft.has(ozCsDraftKey(x))
 const wait=ozCsPending(x)&&Number.isFinite(x.waitHours)?`${x.waitHours}h`:'—'
 const age=`<div class="ozCsAge ${ozCsLate(x)?'late':''}"><b>${x.answer?'✓':wait}</b><small>${x.answer?'已回答':'已等待'}</small></div>`
 const body=`<div class="ozCsBody"><div class="ozCsMeta">${ozBadge(x.status)}${ozCsLate(x)?' '+ozTag('超 24h','bad'):''}<small>${esc(x.id)} · ${esc(x.day)}${ozCsBuyer(x)}</small></div>
 <h3>${esc(x.text)}</h3>${x.answer?`<div class="ozCsQuote"><b>店铺回答</b>${esc(x.answer)}</div>`:''}</div>`
 return `<article class="ozCsQuestion">${age}${body}${ozCsProductBlock(x)}<div class="ozCsActions">${ozCsEditable(x)?btn(drafted?'继续编辑':'核对并回答','ozCsOpen',key,'primary'):btn('查看详情','ozCsOpen',key)}</div></article>`
}
function ozServicePage(name){
 const shops=ozScoped()
 if(!shops.length)return ozHead('Ozon · '+name,'当前范围无已授权店铺')+empty('请调整顶部范围')
 const chat=name==='买家聊天',rv=name==='评价管理'
 const {all,list,tools,rate}=ozCsQueue(rv,chat)
 const pg=ozPage(list),pending=all.filter(ozCsPending).length
 if(chat)return ozChatPage(all,pg,tools)
 const head=rv?ozHead('评价管理',`优先跟进 1–3 星评价 · 标记处理仅供内部跟进，不会公开回复 · 共 ${all.length} 条评价`)
  :ozHead('买家问答',`未回答的问题按等待时长排序 · 回答将公开展示，请先核对商品参数 · 共 ${all.length} 个提问`)
 const stats=rv?ozCsScale(all,rate):ozCsSummary(all,pending,shops.length)
 const body=!pg.rows.length?empty('没有匹配的记录，请调整筛选'):rv?pg.rows.map(ozCsReviewCard).join(''):`<div class="card ozCsQuestions">${pg.rows.map(ozCsQuestionRow).join('')}</div>`
 return head+stats+tools+body+ozPager(pg)+(rv?ozCsRanking(shops):'')
}
function ozCsRanking(shops){
 const products=ozDb.products.filter(p=>shops.some(s=>s.i===p.shop)&&p.audit==='已上架'&&p.reviews>0).sort((a,b)=>b.reviews-a.reviews).slice(0,8)
 return `<details class="card ozCsRank"><summary>商品累计评价排行 · 按评价数取前 8 款（独立于列表筛选）</summary>${link('ozon/经营概览/商品分析','商品分析 →')}${table(['店铺','商品','评分','累计评价'],products.map(p=>[ozShopCell(p.shop),esc(p.name),p.rating.toFixed(1),ozNum(p.reviews)]))}</details>`
}
const OZ_CS_PHRASES=[
 ['问候','Здравствуйте! Спасибо за обращение.'],
 ['核实信息','Уточним информацию и вернёмся с ответом.'],
 ['确认型号','Уточните, пожалуйста, модель устройства.'],
 ['发货时效','Заказ передан в доставку, ориентировочный срок 5–10 дней.'],
 ['退货指引','Возврат можно оформить в личном кабинете в разделе «Заказы».']
]
function ozCsEditor(x,chat,next){
 const k=esc(ozCsKey(x)),key=ozCsDraftKey(x)
 return `<div class="ozCsEditor">
 ${chat?`<div class="ozCsPhrases"><small>俄语短语</small>${OZ_CS_PHRASES.map(([label,t],i)=>`<button data-act="ozCsPhrase" data-key="${k}" data-index="${i}" title="${esc(t)}">${label}</button>`).join('')}</div>`:''}
 <textarea id="ozCsText" data-cs-draft="${esc(key)}" aria-label="${chat?'回复买家':'公开回应'}" placeholder="${chat?'输入站内消息，短语插入后可编辑':'请勿包含私人联系方式或订单信息'}">${esc(ozCsDraft.get(key)||'')}</textarea>
 <div class="ozCsFooter"><small>草稿仅保留至刷新 · ⌘ / Ctrl + Enter 发送</small>${next?btn('提交并处理下一条','ozCsNext',k):''}${btn(chat?'模拟发送':'模拟公开提交','ozCsSend',k,'primary')}</div></div>`
}
function ozCsShipment(c){
 const p=ozCsPost(c)
 const returns=ozDb.returns.filter(r=>c.posting&&r.shop===c.shop&&r.posting===c.posting)
 return `<div class="ozCsShipment"><h3>关联货件</h3><small>${esc(c.posting||'无关联货件')}</small>
 ${p?`<div>${ozTag(p.scheme,'info')} ${ozBadge(OZ_STATUS[p.status]||p.status)}</div>
 ${p.items.map(i=>`<div><b>${esc(i.name)} × ${esc(i.qty)}</b><small>${esc(i.offerId)}</small></div>`).join('')}
 <div><small>${p.tracking?'物流单号':'交运信息'}</small>${esc(p.tracking||p.shipBy||'—')}</div>
 <button class="text" data-act="ozDetail" data-kind="posting" data-key="${esc(p.no)}">查看货件详情 →</button>`:''}
 ${returns.map(r=>`<div class="ozCsReturn"><b>退货 · ${esc(r.status)}</b><small>${esc(r.id)}</small>${esc(r.reason)}</div>`).join('')}</div>`
}
function ozChatPage(all,pg,tools){
 const c=pg.rows.find(x=>ozCsKey(x)===state.ozCsChat)||pg.rows[0]
 const head=ozHead('买家聊天',`${all.length} 个会话 · ${all.filter(ozCsUnread).length} 未读 · ${all.filter(ozCsPending).length} 待回复 · ${all.reduce((n,x)=>n+x.msgs.length,0)} 条消息 · 已读与回复独立记录，仅模拟站内沟通`)
 if(!c)return head+tools+empty('没有匹配的会话')
 const key=esc(ozCsKey(c))
 requestAnimationFrame(()=>{
  const thread=document.querySelector('.ozCsThread')
  if(thread)thread.scrollTop=thread.scrollHeight
  const active=document.querySelector('.ozCsContact[aria-pressed=true]')
  if(active){
   const list=active.parentElement
   const offset=active.getBoundingClientRect().top-list.getBoundingClientRect().top
   if(offset<0||offset+active.offsetHeight>list.clientHeight)list.scrollTop+=offset-8
  }
 })
 const canSend=ozCsWrite()&&c.canSend===true
 const contacts=pg.rows.map(x=>{
  const last=x.msgs.at(-1)||[],draft=ozCsDraft.get(ozCsDraftKey(x))
  return `<button class="ozCsContact" data-act="ozCsSelect" data-key="${esc(ozCsKey(x))}" aria-pressed="${x===c}">
  <span class="ozCsAv" aria-hidden="true">${esc((x.buyer||'?').slice(0,1).toUpperCase())}</span>
  <span class="ozCsWho"><b>${esc(x.buyer)}</b><small>${esc(ozShop(x.shop).short)} · ${esc(x.topic)}</small></span>
  <span class="ozCsSideTag">${ozCsUnread(x)?'<strong>未读</strong>':''}<small>${esc(last[2]||'')}</small></span>
  <span class="ozCsPreview">${draft?'[草稿] '+esc(draft):esc(last[1]||'暂无消息')}</span></button>`
 }).join('')
 return head+tools+`<div class="ozCsInbox card"><div class="ozCsList">${contacts}${ozPager(pg)}</div>
 <section><div class="between"><h3>${esc(c.buyer)} · ${esc(c.topic)}</h3>${ozCsWrite()&&ozCsUnread(c)?btn('标为已读','ozCsRead',key):''}</div>
 <small class="ozCsChatSub">${esc(ozShop(c.shop).name)} · ${esc(c.id)} · ${c.msgs.length} 条消息${ozCsDelay(c)}${c.canSend===true?'':' · 未开放发送'}</small>
 <div class="ozCsThread" role="log" aria-label="消息历史">${c.msgs.map(([who,t,at])=>`<div class="${who==='卖家'?'mine':''}"><small>${esc(who)}${at?` · ${esc(at)}`:''}</small><div>${esc(t)}</div></div>`).join('')}</div>
 ${canSend?ozCsEditor(c,true):`<p class="ozCsNoSend">${ozCsWrite()?'此会话未开放发送，请前往卖家后台核实。':'只读角色可查看完整历史'}</p>`}</section>${ozCsShipment(c)}</div>`
}
document.addEventListener('input',e=>{
 const key=e.target.dataset.csDraft
 if(!key)return
 if(e.target.value.trim())ozCsDraft.set(key,e.target.value)
 else ozCsDraft.delete(key)
 if(dialog.open&&dialog.contains(e.target)){
  const id=dialog.querySelector('[data-act="ozCsSend"]')?.dataset.key
  const opener=[...document.querySelectorAll('#page [data-act="ozCsOpen"]')].find(b=>b.dataset.key===id)
  if(opener)opener.textContent=ozCsDraft.has(key)?'继续编辑':current.name==='评价管理'?'回复评价':'核对并回答'
 }
})
document.addEventListener('keydown',e=>{
 const el=e.target
 if(el.id!=='ozCsText'||e.key!=='Enter'||!(e.metaKey||e.ctrlKey))return
 const send=el.closest('dialog')?dialog.querySelector('[data-act="ozCsSend"]'):document.querySelector('#page [data-act="ozCsSend"]')
 if(send){e.preventDefault();send.click()}
})
function ozCsFacts(p){
 // 商品描述来自富文本编辑器，仅提取文字，不挂载原始节点。
 const tpl=document.createElement('template')
 tpl.innerHTML=p?.desc||''
 tpl.content.querySelectorAll('script,style').forEach(el=>el.remove())
 tpl.content.querySelectorAll('p,li,br,div').forEach(el=>el.after('\n'))
 const lines=tpl.content.textContent.split('\n').map(t=>t.trim()).filter(Boolean)
 const attrs=Object.entries(p?.attrs||{}).filter(([,v])=>v!=null&&v!=='')
 return `<div class="ozCsQuote">${lines.map(t=>esc(t)).join('<br>')||'暂无描述，请向供应商核实'}${attrs.map(([k,v])=>`<br><b>${esc(k)}</b>　${esc(v)}`).join('')}</div>`
}
function ozCsAct(d){
 const chat=current.id==='ozon/客户运营/买家聊天',rv=current.id==='ozon/客户运营/评价管理'
 if(!chat&&!rv&&current.id!=='ozon/客户运营/买家问答')return
 if(d.act==='ozCsClear'){
  state.ozQ=state.ozRv=state.ozRvRate=state.ozSv=state.ozChatF=''
  state.ozPg=1
  return render()
 }
 const pool=chat?ozDb.chats:rv?ozDb.reviews:ozDb.questions
 const x=pool.find(r=>ozCsKey(r)===d.key&&ozInScope(r.shop))
 if(!x)return notify('记录已不在当前店铺范围')
 if(chat&&d.act==='ozCsSelect'){state.ozCsChat=d.key;return render()}
 const next=()=>ozCsQueue(rv,false).list.find(r=>r!==x&&ozCsEditable(r)&&!r.handled)
 if(!chat&&d.act==='ozCsOpen'){
  const p=ozCsProduct(x),answer=rv?x.reply:x.answer,editable=ozCsEditable(x)
  return modal((rv?'评价':'商品提问')+' · '+esc(x.id),`<div class="ozCsPanel">${ozShopCell(x.shop)}<h3>${esc(p?.name||x.offerId)}</h3><small>${esc(x.offerId)} · SKU ${esc(p?.sku||'—')} · ${esc(p?.brand||'—')}</small>
  <div class="ozCsMeta">${rv?ozCsStars(x.rating)+' ':''}${ozBadge(x.status)}${rv&&x.handled?' '+ozTag('已处理',''):''}<small>${esc(x.day)}${ozCsBuyer(x)}</small></div>
  <details ${rv?'':'open'}><summary>商品资料</summary>${ozCsFacts(p)}</details>
  <div class="ozCsQuote">${esc(x.text||(ozCsMedia(x)?'买家未填写文字，仅上传了图片或视频':'仅评分，无法公开回复'))}</div>${ozCsMediaTags(x)}
  ${editable?ozCsEditor(x,false,next()):answer?`<div class="ozCsQuote"><b>店铺回应</b>${esc(answer)}</div>`:'<p class="muted">暂无公开回应。</p>'}</div>`)
 }
 if(!ozCsWrite())return notify('当前角色仅可查看')
 const input=document.getElementById('ozCsText')
 if(chat&&d.act==='ozCsPhrase'){
  const phrase=OZ_CS_PHRASES[d.index]?.[1]
  if(!phrase||!x.canSend||input?.dataset.csDraft!==ozCsDraftKey(x))return
  const start=input.selectionStart
  input.setRangeText((start?' ':'')+phrase,start,input.selectionEnd,'end')
  input.dispatchEvent(new Event('input',{bubbles:true}))
  return input.focus()
 }
 const persist=ozCheckpoint([x])
 const advance=!chat&&d.act==='ozCsNext'
 if(rv&&d.act==='ozCsHandle')x.handled=!x.handled
 else if(chat&&d.act==='ozCsRead')x.unread=false
 else if(d.act==='ozCsSend'||advance){
  const t=input?.value.trim()
  if(!t)return notify('请先填写内容')
  if(chat){
   if(x.canSend!==true||input.dataset.csDraft!==ozCsDraftKey(x))return notify('当前会话无法发送')
   x.msgs.push(['卖家',t,'刚刚'])
   x.status='已回复'
   x.unread=false
  }else{
   if(!dialog.open||dialog.querySelector('[data-act="ozCsSend"]')?.dataset.key!==d.key||!ozCsEditable(x)||input.dataset.csDraft!==ozCsDraftKey(x))return notify('请重新核实记录')
   x[rv?'reply':'answer']=t
   x.status=rv?'已回复':'已回答'
  }
 }else return
 if(!persist())return
 if(d.act==='ozCsSend'||advance){
  if(!chat)dialog.close()
  ozCsDraft.delete(ozCsDraftKey(x))
 }
 // 标为已读或回复后，避免筛选变化将编辑器切换到另一位买家。
 if(chat){
  state.ozCsChat=d.key
  let {list}=ozCsQueue(false,true)
  if(!list.includes(x)){
   state.ozChatF=''
   list=ozCsQueue(false,true).list
  }
  state.ozPg=1+Math.floor(list.indexOf(x)/ozPage(list).size)
 }
 render()
 notify('已更新本地演示记录 · '+x.id)
 const target=advance&&next()
 if(target)ozCsAct({act:'ozCsOpen',key:ozCsKey(target)})
}