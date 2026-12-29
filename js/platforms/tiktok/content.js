// TikTok Shop · 内容运营：短视频 / 直播 / 发布记录 / 内容日历 / 素材库 / 内容分析
// 内容发布走「发布任务」四态；短视频评论、直播场次与经营概览「内容与达人分析」同源。
const ttContentMoney=v=>fmtCur(v,TT_CUR)
function ttContentSearch(label,action=''){
 const s=ttS()
 return ttTools(pkSearch(TT,label)+(s.q?'<button class="text" data-act="pfClear" data-p="tiktok">清除搜索</button>':'')+action)
}
function ttRememberForm(prefix){
 const key=state.user+'_'+prefix
 const drafts=ttS().contentForms||(ttS().contentForms={})
 const read=()=>[...dialog.querySelectorAll('input[id],select[id]')]
 const saved=drafts[key]
 if(saved&&ttInScope(+saved[prefix+'Shop'])){
  read().forEach(el=>{
   if(saved[el.id]===undefined)return
   el.value=saved[el.id]
   if(el.onchange)el.onchange()
  })
  dialog.querySelectorAll('#ttLineup input').forEach(el=>el.checked=saved.ids.includes(el.value))
 }
 const remember=()=>{
  const values=Object.fromEntries(read().map(el=>[el.id,el.value]))
  values.ids=Array.from(dialog.querySelectorAll('#ttLineup input:checked'),el=>el.value)
  drafts[key]=values
 }
 dialog.querySelectorAll('.pkRow,.ttLineup').forEach(el=>{
  el.addEventListener('input',remember)
  el.addEventListener('change',remember)
 })
}
function ttForgetForm(prefix){
 if(ttS().contentForms)delete ttS().contentForms[state.user+'_'+prefix]
}
const ttContentClip=(name)=>`<b class="ttClip" title="${esc(name)}">${esc(name)}</b>`
const ttContentLink=(kind,row)=>ttDetailBtn(kind,row.id,ttContentClip(row.title))
const ttVideoTask=v=>tiktokDb.tasks.find(t=>t.kind==='内容'&&t.shop===v.shop&&t.videoId===v.id)
function ttContent(n,sc){
 if(!sc.size)return title(n,'TikTok Shop · 内容运营')+empty('当前范围没有已授权店铺，请切换店铺或市场')
 const page={'短视频':ttVideos,'直播':ttLives,'发布记录':()=>ttReleaseLog(sc,'内容'),'内容日历':ttCalendar,'素材库':ttAssets,'内容分析':ttContentAnalysis}[n]
 return page?`<div class="ttContent" data-view="${esc(n)}">${page(sc)}</div>`:empty('页面建设中')
}
function ttPostingResult(t,status){
 const v=ttFind(tiktokDb.videos,t.videoId)
 if(!v||v.shop!==t.shop||!ttInScope(v.shop)||v.status!=='审核中'||ttVideoTask(v)!==t||!['待核实','处理中'].includes(t.status))return notify('当前任务不可查询')
 const map={SUCCESS:['成功','已发布','已发布'],FAIL:['失败','发布失败','发布失败'],PROCESSING:['处理中','审核中','已提交'],UNKNOWN:['待核实','审核中','已提交']}
 if(!Object.hasOwn(map,status))return notify('请选择演示回执')
 const [result,video,slot]=map[status]
 const reason=status==='FAIL'?'模拟发布失败，请核对视频与商品信息后修订':''
 Object.assign(t,{status:result,postStatus:status==='UNKNOWN'?'':status,checkedAt:pkDay(0),failReason:reason,errorCode:status==='UNKNOWN'?'RESULT_UNKNOWN':''})
 Object.assign(v,{status:video,updatedAt:pkDay(0),failReason:reason})
 if(status==='SUCCESS')v.date=pkDay(0)
 tiktokDb.schedules.filter(x=>x.videoId===v.id&&x.shop===v.shop&&x.status==='已提交').forEach(x=>x.status=slot)
 ttSave();dialog.close();render();ttTaskDetail(t)
}
function ttTaskDetail(t){
 if(!t||!ttIn(t.shop))return
 if(t.kind==='内容'){
  const v=ttFind(tiktokDb.videos,t.videoId)
  const linked=v&&v.shop===t.shop&&ttVideoTask(v)===t
  const open=['处理中','待核实'].includes(t.status)
  const last=t.previous
  const detail=pkKv([['任务编号',esc(t.id)],['店铺',ttShopCell(t.shop)],['视频',esc(t.name)],['提交',esc(t.submittedBy+' · '+t.submittedAt)],['状态',pkBadge(t.status)],['尝试次数',pkNum(t.attempt||1)],['结果说明',esc(t.failReason||t.errorCode||'—')],['最近查询',esc(t.checkedAt||'—')],['发布回执',esc(t.postStatus||'暂无明确结果')]])
  const sample=open&&linked&&roleOf()!=='只读'?ttSelF('ttReceipt','模拟查询返回值（仅用于演示）',[['PROCESSING','处理中 · 继续等待'],['SUCCESS','成功 · 回写视频和排期'],['FAIL','失败 · 允许修订'],['UNKNOWN','无明确回执 · 保持待核实']]):''
  const hint=t.status==='待核实'?'尚无明确回执，请重新查询。不要重复发布。':t.status==='失败'?'请更换素材，再提交本条视频。':open?'等待审核结果，查询不会重复提交。':'结果已同步。'
  return modal('内容发布任务',detail+(last?`<p class="pkNotice">上次失败 · ${esc(last.date)} · ${esc(last.asset)} · ${esc(last.reason)}</p>`:'')+
   `<p class="hintTxt">本地模拟 · ${hint}</p>`+sample+ttActs(linked?ttDetailBtn('video',v.id,'查看视频')+(sample?ttBtn('videoReceipt','模拟查询',t.id,'primary'):t.status==='失败'?ttBtn('taskRetry','修订重发',t.id,'primary'):''):'未匹配当前视频，请核实任务'),true)
 }
 modal('发布任务 · '+esc(t.id),pkKv([
  ['任务 ID',esc(t.id)],['类型',t.kind==='内容'?'内容发布':'商品发布'],['店铺',ttShopCell(t.shop)],['对象',esc(t.name)],['状态',pkBadge(t.status)],['提交人',esc(t.submittedBy)],['提交时间',esc(t.submittedAt)],['错误码',t.errorCode?esc(t.errorCode):'—'],['失败原因',t.failReason?esc(t.failReason):'—']
 ])+`<p class="hintTxt">${t.status==='待核实'?'结果未知时只能「重新查询结果」，确认失败后才可重新发布。':t.status==='失败'?'修正原因后可「重新发布」，只重试当前对象，不影响其他任务。':t.status==='处理中'?'平台处理中，可稍后查询结果。':'已成功，无需操作。'}</p>`+
 ttActs(t.status==='失败'?ttBtn('taskRetry','重新发布',t.id,'primary'):(t.status==='处理中'||t.status==='待核实')?ttBtn('taskQuery','重新查询结果',t.id,'primary'):''),true)
}
function ttContentTable(cols,rows,pg,msg){
 return pkCard('',pkTable(cols,rows,msg)+(pg.total?pkPager(TT,pg):''))
}
function ttContentMetrics(items){
 return `<section class="tcMetrics">${items.map(([label,value,ico,color,tab])=>{
  const body=`<i style="--tone:${color}">${icon(ico,18)}</i><span>${esc(label)}<b>${esc(value)}</b></span>`
  return tab===undefined?`<div>${body}</div>`:`<button data-act="pfTab" data-p="tiktok" data-k="${esc(tab)}">${body}${icon('ChevronRight',14)}</button>`
 }).join('')}</section>`
}
function ttVideoCell(v){
 const icons=['Headphones','Watch','Camera','ShoppingBag','Lamp','Box']
 const i=Math.abs(parseInt(v.productId?.split('-').pop(),10)||0)%icons.length
 return `<div class="tcVideo"><i class="tcPoster tcP${i}">${icon(icons[i],20)}<span>▶</span></i><div>${ttContentClip(v.title)}<small class="pkSub ttClip" title="${esc(v.product)}">${esc(v.id)} · ${esc(v.product)}</small></div></div>`
}
function ttTaskQueue(tasks,st){
 return `<section class="tcQueue">${[['待核实','核实回执','Search'],['处理中','等待发布','Clock'],['失败','修订后重发','TriangleAlert'],['成功','已同步','CircleCheck']].map(([status,hint,symbol])=>
  `<button data-act="pfTab" data-p="tiktok" data-k="${status}" aria-pressed="${st===status}">${icon(symbol,20)}<span>${status}<small>${hint}</small></span><strong>${tasks.filter(t=>t.status===status).length}</strong></button>`).join('')}</section>`
}
function ttLiveStage(l,all){
 const next=all.filter(x=>x.status==='预告').sort((a,b)=>a.start.localeCompare(b.start))[0]
 const item=l||next
 if(!item)return ''
 return `<section class="tcStage"><div><small><b>${l?'●  直播中':'即将开播'}</b> ${esc(ttShop(item.shop).short)} · ${esc(item.start)}</small>
  <h3>${esc(item.title)}</h3><span>${item.goods} 款商品 · ${l?'模拟场次数据':'开播前复核库存'}</span></div>
  ${l?`<div><small>累计观看</small><strong>${pkNum(l.viewers)}</strong></div><div><small>峰值在线</small><strong>${pkNum(l.peak)}</strong></div><div><small>场次成交</small><strong>${ttContentMoney(l.gmv)}</strong></div>`:''}
  ${ttDetailBtn('live',item.id,l?'进入场次 →':'检查选品 →')}</section>`
}
// —— 短视频 ——
function ttVideos(sc){
 const s=ttS(),all=ttInScopeList(tiktokDb.videos),st=s.tab||''
 const pending=ttInScopeList(tiktokDb.vcomments).filter(c=>c.status==='待回复'&&all.some(v=>v.id===c.videoId&&v.shop===c.shop&&v.status==='已发布'))
 const count=v=>pending.filter(c=>c.videoId===v.id).length
 let list=all.filter(v=>st==='待回复'?count(v):!st||v.status===st)
 const q=(s.q||'').trim().toLowerCase();if(q)list=list.filter(v=>(v.title+v.id+v.product+v.productId+ttShop(v.shop).name).toLowerCase().includes(q))
 const pg=pkPaged(TT,list),cm=pending.length
 const head=title('短视频','视频表现按内容累计 · 点击待办指标筛选视频',ttBtn('videoNew',icon('Plus',16)+' 发布视频','','primary'))+
  ttContentMetrics([['挂车成交',ttContentMoney(pkSum(all,v=>v.gmv)),'ShoppingBag','#6554db'],['播放量',pkNum(pkSum(all,v=>v.plays)),'Clapperboard','#127d83'],['审核中',all.filter(v=>v.status==='审核中').length,'Clock','#3c6adc','审核中'],['发布失败',all.filter(v=>v.status==='发布失败').length,'TriangleAlert','#c63159','发布失败'],['待回复',cm,'Inbox','#b56016','待回复']])+
  ttTabs([['','全部'],['已发布','已发布'],['审核中','审核中'],['草稿','草稿'],['发布失败','发布失败'],['待回复','有待回复']].map(([v,l])=>[v,l,v==='待回复'?all.filter(count).length:v?all.filter(x=>x.status===v).length:all.length]),st)+
  ttContentSearch('视频标题、编号、商品或店铺')
 const max=Math.max(1,...all.map(v=>v.plays))
 const rows=pg.rows.map(v=>[ttVideoCell(v),ttShopCell(v.shop),pkBadge(v.status),`${pkNum(v.plays)}<span class="ttPlayBar"><i style="width:${100*v.plays/max}%"></i></span>`,`${pkNum(v.likes)} / ${pkNum(v.comments)} / ${pkNum(v.shares)}`,ttContentMoney(v.gmv),pkNum(v.orders),
  ttActCol(ttDetailBtn('video',v.id,count(v)?'待回复 '+count(v):'详情'),v.status==='发布失败'?ttBtn('videoRetry','更换素材',v.id):'',v.status==='草稿'?ttBtn('videoPubDraft','提交发布',v.id):v.status==='审核中'&&ttVideoTask(v)?ttDetailBtn('task',ttVideoTask(v).id,'看进度'):'')])
 return head+pkCard('',pkTable(['视频','店铺','状态','播放','赞 / 评 / 分享','成交金额','订单数','操作'],rows,'该筛选下暂无视频')+(pg.total?pkPager(TT,pg):''))
}
function ttVideoDetail(v,page=1){
 const cms=tiktokDb.vcomments.filter(c=>c.videoId===v.id&&c.shop===v.shop)
 const pages=Math.max(1,Math.ceil(cms.length/5))
 page=Math.min(pages,Math.max(1,page))
 const task=ttVideoTask(v),asset=tiktokDb.assets.find(a=>a.id===v.assetId&&a.shop===v.shop&&a.kind==='视频')
 const pager=pages>1?`<div class="pager">第 ${page} / ${pages} 页 ${page>1?ttDetailBtn('videoComments',v.id+'|'+(page-1),'上一页'):''}${page<pages?ttDetailBtn('videoComments',v.id+'|'+(page+1),'下一页'):''}</div>`:''
 const draft=c=>ttS().replyDrafts?.[state.user+'_'+c.id]||''
 const cmHtml=cms.length?cms.slice((page-1)*5,page*5).map(c=>`<div class="pkNotice" style="margin-bottom:6px"><b>${esc(c.user)}</b> <small class="pkSub">${esc(c.date)} · ${esc(c.status)}</small><div>${esc(c.text)}</div>${c.reply?`<div class="muted" style="margin-top:4px">商家回复：${esc(c.reply)}</div>`:`<div class="pkRow ttReply"><input id="ttCR_${esc(c.id)}" data-comment="${esc(c.id)}" data-cpage="${page}" value="${esc(draft(c))}" aria-label="回复 ${esc(c.user)}" placeholder="输入模拟回复"><button class="primary" data-act="pfDo" data-p="${TT}" data-k="cmReply" data-key="${esc(c.id)}">回复</button></div>`}</div>`).join(''):'<p class="muted">该视频暂无评论。</p>'
 modal('视频详情 · '+esc(v.id),pkKv([
  ['标题',esc(v.title)],['店铺',ttShopCell(v.shop)],['状态',pkBadge(v.status)],['关联商品',esc(v.product)+' ('+esc(v.productId)+')'],['商品锚点',esc(v.anchor||v.product)],['AI 生成标记',v.aiGenerated===true?'是':v.aiGenerated===false?'否':'未记录'],['素材',asset?ttDetailBtn('asset',asset.id,esc(asset.name)):'未匹配本店素材'],['发布时间',v.status==='已发布'?esc(v.date):'—'],['更新时间',esc(v.updatedAt)],['播放 / 点赞 / 评论 / 分享',`${pkNum(v.plays)} / ${pkNum(v.likes)} / ${pkNum(v.comments)} / ${pkNum(v.shares)}`],['成交金额 / 订单数',`${ttContentMoney(v.gmv)} / ${pkNum(v.orders)}`],['发布失败原因',v.failReason?esc(v.failReason):'—']
 ])+(task?ttDetailBtn('task',task.id,'发布任务 · '+esc(task.status)):'')+
  (v.status==='已发布'&&ttShop(v.shop).code==='US'&&v.sourceType==='SELF'?ttDetailBtn('videoSearch',v.id,'看后搜设置 →'):'')+
  (v.status==='已发布'?`<h4>买家评论样本 · ${cms.length} 条（累计 ${pkNum(v.comments)} 条）</h4><small>回复仅保存在本地，未接入平台买家评论。</small>${cmHtml}${pager}`:''),true)
 dialog.querySelectorAll('[data-comment]').forEach(el=>{el.oninput=()=>{
  const drafts=ttS().replyDrafts||(ttS().replyDrafts={})
  drafts[state.user+'_'+el.dataset.comment]=el.value
 }})
}
// —— 直播 ——
function ttLives(sc){
 const s=ttS(),all=ttInScopeList(tiktokDb.lives),st=s.tab||''
 let list=all.filter(l=>!st||l.status===st)
 const q=(s.q||'').trim().toLowerCase();if(q)list=list.filter(l=>(l.title+l.id+ttShop(l.shop).name).toLowerCase().includes(q))
 const pg=pkPaged(TT,list),total=ttOvContent(sc)
 const onAir=all.filter(l=>l.status==='直播中')
 const head=title('直播','本地场次演示 · 不控制真实直播间',ttBtn('liveNew',icon('Plus',16)+' 新建预告','','primary'))+
  (!st&&!q?ttLiveStage(onAir[0],all):'')+
  `<div class="tcTotals">共 ${all.length} 场<span>累计观看 <b>${pkNum(total.viewers)}</b></span><span>累计成交 <b>${ttContentMoney(total.lGmv)}</b></span></div>`+
  ttTabs([['','全部'],['直播中','直播中'],['预告','预告中'],['已结束','已结束']].map(([v,l])=>[v,l,v?all.filter(x=>x.status===v).length:all.length]),st)+
  ttContentSearch('场次、标题或店铺')
 const rows=pg.rows.map(l=>[`${ttContentClip(l.title)}<small class="pkSub ttClip">${esc(l.id)}${l.issue?' · ⚠ '+esc(l.issue):''}</small>`,ttShopCell(l.shop),esc(l.start),pkBadge(l.status),pkNum(l.viewers)+' / '+pkNum(l.peak||0),ttContentMoney(l.gmv),pkNum(l.orders),
  ttActCol(ttDetailBtn('live',l.id,'详情'),l.status==='预告'?ttBtn('liveStart','模拟开播',l.id):l.status==='直播中'?ttBtn('liveEnd','模拟结束',l.id):'')])
 return head+pkCard('',pkTable(['场次','店铺','开播时间','状态','观看 / 峰值','成交','订单','操作'],rows,'该筛选下暂无直播')+(pg.total?pkPager(TT,pg):''))
}
function ttSearchVideo(id){
 const v=ttFind(tiktokDb.videos,id)
 return v&&ttInScope(v.shop)&&v.sourceType==='SELF'&&v.status==='已发布'&&ttShop(v.shop).code==='US'?v:null
}
function ttSearchConfig(id){
 const v=ttSearchVideo(id)
 if(!v)return notify('仅支持本店美国站自发视频样本')
 const comments=(v.searchComments||[]).slice(0,50)
 modal('看后搜 · '+esc(v.title),`<p class="pkNotice">美国站自发视频 · 本地演示。此处是作者留言，与买家评论分开。真实操作还需验证数据窗口和权限。</p>
 <section class="tcSearchForm">${ttInput('ttKeywords','配置关键词 · 最多 5 个，用半角分号分隔','例如：无线充电;旅行配件',(v.searchKeywords||[]).join(';'))}
 ${ttActs(ttBtn('videoKeywords','预览替换',v.id))}
 <label>作者留言 · 最多 500 个字符<textarea id="ttAuthorText" rows="3" placeholder="作者身份新增一条留言，不会回复买家"></textarea></label>
 ${ttActs(ttBtn('videoAuthor','预览留言',v.id))}
 <h4>近期作者留言 · 最多展示 50 条</h4>${comments.length?comments.slice(0,5).map(c=>`<p>${esc(c.date)} · ${esc(c.text)}</p>`).join(''):'<small>暂无本地留言</small>'}
 <div id="ttSearchConfirm"></div></section>`,true)
 const form=dialog.querySelector('.tcSearchForm')
 form.oninput=()=>{document.getElementById('ttSearchConfirm').replaceChildren()}
}
function ttSearchPreview(d,confirm=false){
 const v=ttSearchVideo(d.key),kw=d.k==='videoKeywords'||d.k==='videoKeywordsDo'
 if(!v)return notify('视频不可用')
 const value=ttVal(kw?'ttKeywords':'ttAuthorText')
 const list=value?value.split(/[;\n]/).map(x=>x.trim()):[]
 if(kw&&(list.length>5||list.some(x=>!x||/[,，\p{Cc}]/u.test(x))||new Set(list).size!==list.length))return ttInvalid('ttKeywords','最多五个不重复的关键词，不含逗号、控制字符或空项')
 if(!kw&&(!value||Array.from(value).length>500))return ttInvalid('ttAuthorText','留言必须为 1 至 500 个字符')
 const box=document.getElementById('ttSearchConfirm')
 if(!confirm){
  box.innerHTML=`<p class="pkNotice">${kw?(list.length?'替换全部关键词为 '+esc(list.join('、')):'将清空全部关键词'):'新增作者留言：'+esc(value)}</p>`+ttActs(ttBtn(kw?'videoKeywordsDo':'videoAuthorDo','确认本地修改',v.id,'primary'))
  box.scrollIntoView({block:'nearest'});return
 }
 if(!box.querySelector('[data-k="'+d.k+'"]'))return
 if(kw)v.searchKeywords=list
 else (v.searchComments||(v.searchComments=[])).unshift({text:value,date:pkDay(0),by:ttProdNow()})
 v.updatedAt=pkDay(0);ttSave();render();ttSearchConfig(v.id);notify('已保存本地看后搜设置')
}
function ttLiveDetail(l){
 const ps=tiktokDb.products.filter(p=>p.shop===l.shop&&l.productIds.includes(p.id))
 modal('直播场次详情 · '+esc(l.id),pkKv([
  ['场次',esc(l.title)],['店铺',ttShopCell(l.shop)],[l.status==='预告'?'计划开播':'开播时间',esc(l.start)],['商品数',pkNum(l.goods)],['状态',pkBadge(l.status)],['观看人数',pkNum(l.viewers)],['峰值在线',pkNum(l.peak||0)],['点赞',pkNum(l.likes||0)],['成交金额 / 订单数',`${ttContentMoney(l.gmv)} / ${pkNum(l.orders)}`],['异常诊断',l.issue?esc(l.issue):'无异常']
 ])+`<h4>场次选品（${ps.length} 款）</h4>`+pkTable(['商品','价格','库存','状态'],ps.map(p=>[esc(p.name),ttContentMoney(p.price),pkNum(p.stock),pkBadge(p.status)]),'暂无商品')+
 (l.status==='预告'?ttActs(ttBtn('liveStart','模拟开播',l.id,'primary')):l.status==='直播中'?ttActs(ttBtn('liveEnd','模拟结束',l.id,'primary')):''),true)
}
// —— 内容日历 ——
function ttCalendar(sc){
 const s=ttS(),tab=['周视图','月视图','发布计划'].includes(s.tab)?s.tab:'周视图'
 const all=ttInScopeList(tiktokDb.schedules).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))
 const head=title('内容日历','2026 年 12 月 · 各店当地时间 · 排期需手动执行',ttBtn('scheduleNew',icon('Plus',16)+' 新建计划','','primary'))+
  ttTabs([['周视图','未来 7 天'],['月视图','整月'],['发布计划','发布计划',all.length]],tab)
 if(tab==='发布计划'){
  const q=s.q.trim().toLowerCase(),pg=pkPaged(TT,all.filter(x=>(x.title+x.product+x.id+x.date+ttShop(x.shop).name).toLowerCase().includes(q)))
  return head+ttContentSearch('搜索排期 / 商品 / 日期 / 店铺')+ttContentTable(['类型','标题 / 计划 ID','店铺','计划时间','关联商品','状态','操作'],pg.rows.map(x=>[pkTag(x.type,x.type==='直播'?'bad':'info'),`<b class="ttClip" title="${esc(x.title)}">${esc(x.title)}</b><small class="pkSub">${esc(x.id)}</small>`,ttShopCell(x.shop),esc(x.date)+' '+esc(x.time),esc(x.product),pkBadge(x.status),ttPlanAction(x)]),pg,'暂无发布计划')
 }
 const month=tab==='月视图',days=Array.from({length:month?31:7},(_,i)=>pkDay(i-(month?15:0)))
 const cell=date=>{
  const items=all.filter(x=>x.date===date),today=date===pkDay(0)
  return `<div class="ttCalCell ${today?'ttToday':''}"><b>${today?'今天 · ':''}${esc(date)}</b>${items.slice(0,3).map(x=>ttDetailBtn('schedule',x.id,`<span class="ttCalItem ${x.type==='直播'?'live':'video'} ${x.status==='已取消'?'off':''}" title="${esc(x.title)}"><span>${esc(x.time)} · ${esc(x.type)}</span>${esc(x.title)}<span>${esc(ttShop(x.shop).short)} · ${esc(x.status)}</span></span>`)).join('')}${items.length>3?morePlans(items.length-3,date):''}</div>`
 }
 const morePlans=(n,date)=>ttDetailBtn('scheduleDay',date,'另有 '+n+' 条')
 const upcoming=all.filter(x=>x.status==='已排期'&&days.includes(x.date))
 const agenda=month||!upcoming.length?'':`<section class="tcAgenda"><h3>下一步 <small>按排期时间排列 · 共 ${upcoming.length} 条</small></h3>${upcoming.slice(0,3).map(x=>`<div><time>${esc(x.date+' '+x.time)}</time>${pkTag(x.type,x.type==='直播'?'bad':'info')}${ttContentClip(x.title)}${ttShopCell(x.shop)}${ttDetailBtn('schedule',x.id,'查看安排 →')}</div>`).join('')}</section>`
 return head+pkCard(month?'12 月排期':'12 月 16 日 — 22 日',`<div class="ttCalGrid">${[...'一二三四五六日'].map((_,i)=>'<small>周'+'一二三四五六日'[(i+(month?0:2))%7]+'</small>').join('')}${month?'<div></div>':''}${days.map(cell).join('')}</div>`)+agenda
}
function ttPlanAction(x){
 const related=x.liveId?ttDetailBtn('live',x.liveId,'场次'):x.videoId?ttDetailBtn('video',x.videoId,'视频'):''
 if(x.status!=='已排期')return related||'—'
 return (x.videoId?ttBtn('videoPubDraft','提交草稿',x.videoId):related||ttBtn('scheduleDone','标记完成',x.id))+ttBtn('scheduleCancel','取消提醒',x.id)
}
function ttScheduleDetail(id){
 const x=ttFind(tiktokDb.schedules,id)
 if(!x||!ttIn(x.shop))return
 modal('排期详情',pkKv([['标题',esc(x.title)],['店铺',ttShopCell(x.shop)],['时间',esc(x.date+' '+x.time)],['类型',esc(x.type)],['商品',esc(x.product)],['来源',x.liveId?'直播预告':x.videoId?'短视频草稿':'独立提醒'],['完成人',esc(x.doneBy||'—')],['状态',pkBadge(x.status)]])+ttActs(ttPlanAction(x)))
}
// —— 素材库 ——
function ttAssets(sc){
 const s=ttS(),tab=['视频素材','图片素材','使用记录'].includes(s.tab)?s.tab:'视频素材'
 const all=ttInScopeList(tiktokDb.assets)
 const head=title('素材库','按店铺管理素材及引用 · 仅登记文件信息，不上传文件',ttBtn('assetNew',icon('Plus',16)+' 登记素材','','primary'))+
  ttTabs([['视频素材','视频素材',all.filter(a=>a.kind==='视频').length],['图片素材','图片素材',all.filter(a=>a.kind==='图片').length],['使用记录','使用记录']],tab)
 if(tab==='使用记录'){
  const uses=[];all.forEach(a=>(a.usedBy||[]).forEach(u=>uses.push({id:a.id+u,asset:a.name,assetId:a.id,kind:a.kind,target:u,shop:a.shop})))
  const pg=pkPaged(TT,uses.filter(u=>(u.asset+u.assetId+u.target+ttShop(u.shop).name).toLowerCase().includes(s.q.trim().toLowerCase())))
  return head+ttContentSearch('搜索素材 / 引用位置 / 店铺')+pkCard('',pkTable(['素材','素材 ID','类型','使用位置','店铺'],pg.rows.map(u=>[`<b>${esc(u.asset)}</b>`,esc(u.assetId),pkTag(u.kind,u.kind==='视频'?'bad':'info'),u.target.startsWith('短视频 ')?ttDetailBtn('video',u.target.slice(4),esc(u.target)):esc(u.target),ttShopCell(u.shop)]),'暂无素材使用记录')+(pg.total?pkPager(TT,pg):''))
 }
 const kind=tab==='视频素材'?'视频':'图片'
 let list=all.filter(a=>a.kind===kind);const q=(s.q||'').trim().toLowerCase();if(q)list=list.filter(a=>(a.name+a.id+ttShop(a.shop).name).toLowerCase().includes(q))
 const pg=pkPaged(TT,list)
 return head+ttContentSearch('素材名称、编号或店铺')+
  (pg.total?`<div class="ttMediaGrid">${pg.rows.map((a,i)=>`<article class="card">
   <div class="tcAsset tcP${i%6}"><b>${esc(a.name.split('.').pop().slice(0,6).toUpperCase())}</b>${icon(kind==='视频'?'Clapperboard':'Images',34)}<small>${kind} · ${esc(a.size)}</small></div>
   <header><div><strong title="${esc(a.name)}">${esc(a.name)}</strong><small>${esc(a.id)}</small></div></header>
   <div>${ttShopCell(a.shop)}<span>引用 ${(a.usedBy||[]).length} 次</span></div>
   <footer><small>${esc(a.by)} · ${esc(a.date)}</small>${ttActCol(ttDetailBtn('asset',a.id,'详情'),kind==='视频'?ttBtn('videoNew','用此发布',a.id):'')}</footer>
  </article>`).join('')}</div>`+pkPager(TT,pg):empty('没有匹配素材，请更换搜索词或登记素材'))
}
// —— 内容分析 ——
function ttContentAnalysis(sc){
 const s=ttS(),tab=['内容趋势','视频表现','直播表现','内容转化','内容排行'].includes(s.tab)?s.tab:'内容趋势'
 const {vids:vs,lives:ls,plays,vGmv,lGmv}=ttOvContent(sc)
 const n=Math.max(1,Math.min(60,Number(state.days)||14)),days=pkDays(n)
 const orders=tiktokDb.orders.filter(o=>sc.has(o.shop)&&days.includes(o.date)&&['短视频','直播'].includes(o.channel)&&!['已取消','已退款'].includes(o.status))
 const rows=days.map(date=>{
  const daily=orders.filter(o=>o.date===date)
  const cents=channel=>daily.filter(o=>o.channel===channel).reduce((sum,o)=>sum+Math.round(o.amount*100),0)
  const video=cents('短视频'),live=cents('直播')
  return {id:date,date,vv:video/100,lv:live/100,gmv:(video+live)/100,orders:daily.length}
 })
 const video=pkSum(rows,r=>r.vv),live=pkSum(rows,r=>r.lv),sum=video+live
 const head=title('内容分析','净成交剔除取消与退款 · 累计归因金额与订单金额不可相加')+
  ttContentMetrics([['近 '+n+' 天净成交',ttContentMoney(sum),'CircleDollarSign','#5747d3'],['同周期订单',pkNum(orders.length),'ReceiptText','#157866'],['累计播放',pkNum(plays),'Clapperboard','#2978af'],['视频累计成交',ttContentMoney(vGmv),'ShoppingBag','#ba335c'],['直播累计成交',ttContentMoney(lGmv),'Camera','#6054c0']])+
  ttTabs([['内容趋势','内容趋势'],['视频表现','视频表现'],['直播表现','直播表现'],['内容转化','内容转化'],['内容排行','内容排行']],tab)
 if(tab==='内容趋势'){
  const pg=pkPaged(TT,rows.slice().reverse()),max=Math.max(1,...rows.map(r=>r.gmv))
  const chart=rows.map((r,i)=>{
   const tip=r.date+' · 短视频 '+ttContentMoney(r.vv)+' · 直播 '+ttContentMoney(r.lv)+' · '+r.orders+' 单'
   return `<div class="ttDay" tabindex="0" aria-label="${esc(tip)}" title="${esc(tip)}"><div><i style="height:${100*r.vv/max}%"></i><i style="height:${100*r.lv/max}%"></i></div><small>${i%Math.ceil(n/14)===0?esc(r.date):'&nbsp;'}</small></div>`
  }).join('')
  return head+pkCard('近 '+n+' 天渠道净成交 · USD',sum?`<div class="ttMix"><strong>短视频 ${ttContentMoney(video)} · ${ttPct1(video/sum)}</strong><div><i style="width:${100*video/sum}%"></i></div><strong>直播 ${ttContentMoney(live)} · ${ttPct1(live/sum)}</strong></div><div class="ttDaily">${chart}</div>`:empty('当前时段没有有效内容订单，请调整顶部时间或店铺范围'))+
   ttContentTable(['日期','短视频订单金额','直播订单金额','净成交','订单数'],pg.rows.map(r=>[esc(r.date),ttContentMoney(r.vv),ttContentMoney(r.lv),ttContentMoney(r.gmv),pkNum(r.orders)]),pg,'暂无趋势数据')
 }
 if(tab==='视频表现'){
  const pg=pkPaged(TT,vs.filter(v=>v.status==='已发布').sort((a,b)=>b.plays-a.plays))
  return head+pkCard('',pkTable(['视频','店铺','状态','播放','点赞','评论','分享','订单 / 播放','成交'],pg.rows.map(v=>[`${ttContentLink('video',v)}<small class="pkSub">${esc(v.id)}</small>`,ttShopCell(v.shop),pkBadge(v.status),pkNum(v.plays),pkNum(v.likes),pkNum(v.comments),pkNum(v.shares),v.plays?ttPct1(v.orders/v.plays):'—',ttContentMoney(v.gmv)]),'暂无视频')+(pg.total?pkPager(TT,pg):''))
 }
 if(tab==='直播表现'){
  const pg=pkPaged(TT,ls.filter(l=>l.status!=='预告').sort((a,b)=>b.gmv-a.gmv))
  return head+pkCard('',pkTable(['场次','店铺','状态','观看','峰值在线','点赞','成交','订单'],pg.rows.map(l=>[`${ttContentLink('live',l)}<small class="pkSub">${esc(l.start)}</small>`,ttShopCell(l.shop),pkBadge(l.status),pkNum(l.viewers),pkNum(l.peak||0),pkNum(l.likes||0),ttContentMoney(l.gmv),pkNum(l.orders)]),'暂无直播')+(pg.total?pkPager(TT,pg):''))
 }
 if(tab==='内容转化'){
  const map={}
  vs.filter(v=>v.status==='已发布').forEach(v=>{const m=map[v.shop+'|'+v.productId]||(map[v.shop+'|'+v.productId]={product:v.product,shop:v.shop,vids:0,plays:0,orders:0,gmv:0});m.vids++;m.plays+=v.plays;m.orders+=v.orders;m.gmv+=v.gmv})
  const rows=Object.entries(map).map(([id,m])=>({id,...m})).sort((a,b)=>b.gmv-a.gmv),pg=pkPaged(TT,rows)
  return head+pkCard('',pkTable(['商品','店铺','关联视频','总播放','成交订单','订单 / 播放','视频成交金额'],pg.rows.map(r=>[`<b>${esc(r.product)}</b>`,ttShopCell(r.shop),r.vids,pkNum(r.plays),pkNum(r.orders),r.plays?ttPct1(r.orders/r.plays):'—',ttContentMoney(r.gmv)]),'暂无转化数据')+(pg.total?pkPager(TT,pg):''))
 }
 const topV=vs.filter(v=>v.status==='已发布').sort((a,b)=>b.gmv-a.gmv).slice(0,8),topL=ls.filter(l=>l.status!=='预告').sort((a,b)=>b.gmv-a.gmv).slice(0,5)
 return head+pkCard('视频成交排行 TOP 8',pkTable(['排名','视频','店铺','播放','成交','订单'],topV.map((v,i)=>[i+1,ttContentLink('video',v),ttShopCell(v.shop),pkNum(v.plays),ttContentMoney(v.gmv),pkNum(v.orders)]),'暂无视频'))+
  pkCard('直播成交排行 TOP 5',pkTable(['排名','场次','店铺','观看','成交','订单'],topL.map((l,i)=>[i+1,ttContentLink('live',l),ttShopCell(l.shop),pkNum(l.viewers),ttContentMoney(l.gmv),pkNum(l.orders)]),'暂无直播'))
}
function ttInvalid(id,msg){
 const el=document.getElementById(id)
 el.focus();el.setCustomValidity(msg);el.reportValidity();el.oninput=()=>el.setCustomValidity('')
 notify(msg)
 return false
}
function ttSlotTaken(shop,type,date,time){
 return tiktokDb.schedules.some(x=>x.shop===shop&&x.type===type&&x.date===date&&x.time===time&&x.status==='已排期')
}
function ttCheckSlot(prefix){
 const date=ttVal(prefix+'Date'),time=ttVal(prefix+'Time')
 if(!/^12-(1[6-9]|2[0-9]|3[01])$/.test(date))return ttInvalid(prefix+'Date','演示排期范围为 12-16 至 12-31')
 if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))return ttInvalid(prefix+'Time','请输入有效时间，例如 19:30')
 return true
}
function ttBindGoods(prefix,v,a){
 const shop=document.getElementById(prefix+'Shop')
 const update=()=>{
  const fill=(id,rows,cur)=>{
   const el=document.getElementById(prefix+id)
   el.replaceChildren(...rows.map(x=>new Option(id==='Prod'?x.name+' · 库存 '+x.stock:x.name+' · '+x.id,x.id,false,x.id===cur)))
   if(cur&&rows.length&&!rows.some(x=>x.id===cur)){el.prepend(new Option('原选择不可用，请重新选择',''));el.value=''}
   if(!rows.length)el.add(new Option(id==='Prod'?'暂无可售商品':'请先登记视频素材',''))
  }
  fill('Prod',tiktokDb.products.filter(p=>p.shop===+shop.value&&p.status==='在售'&&p.stock>0),v?.productId)
  if(prefix==='ttV')fill('Asset',tiktokDb.assets.filter(x=>x.shop===+shop.value&&x.kind==='视频'),a?.id||v?.assetId)
 }
 shop.onchange=update
 shop.disabled=!!v||!!a
 update()
}
function ttCompose(v,a){
 if(!ttScoped().length)return notify('当前范围没有已授权店铺')
 const retry=v?.status==='发布失败'
 const key=[state.user,v?.id||a?.id||'new'].join('|')
 const drafts=ttS().composeDrafts||(ttS().composeDrafts={})
 const saved=drafts[key]
 const planRow=v&&tiktokDb.schedules.find(x=>x.videoId===v.id&&x.status==='已排期'&&x.shop===v.shop)
 modal(retry?'修订后重新发布':v?'提交草稿':'发布视频',`<div class="ttCompose"><section><h4>01　选择店铺与挂车商品</h4>
 ${ttShopSel('ttVShop',v?.shop??a?.shop)}${ttSelF('ttVProd','在售商品',[])}
 ${ttInput('ttVAnchor','商品锚点标题 · 最多 30 个字符','简明商品名称')}
 <div class="tcAnchor">${icon('ShoppingBag',16)}<span id="ttAnchorPreview"></span></div>
 <p class="hintTxt">本地模拟绑定店铺的官方账号。上线需创作者单独授权并核验商品资格。</p></section><section><h4>02　内容与发布方式</h4>
 ${retry?'<p class="pkNotice">'+esc(v.failReason)+' · 请选择修订后的素材</p>':''}
 <label>视频文案<textarea id="ttVTitle" rows="3" placeholder="描述商品使用体验">${esc(v?.title||'')}</textarea><small id="ttCaptionCount"></small></label>
 ${ttSelF('ttVAsset','视频素材',[])}<small id="ttUploadHint"></small>
 ${ttSelF('ttVAI','AI 生成内容标记',[['no','否'],['yes','是 · 标为 AI 生成']],v?.aiGenerated?'yes':'no')}
 ${v?`<p>${planRow?'原排期 '+esc(planRow.date+' '+planRow.time)+'，提交后不再提醒。':''}确认后立即提交模拟审核。</p>`:ttSelF('ttVWhen','发布方式',[['now','立即提交审核'],['plan','保存草稿并排期']])+
 '<div id="ttSlot" hidden>'+ttInput('ttVDate','日期（12-16 至 12-31）','',pkDay(1))+ttInput('ttVTime','时间','','10:00','time')+'<small>到时需手动提交，不会自动发布。</small></div>'}</section></div>`+ttActs(ttBtn('videoNewDo','提交审核',v?.id||'','primary')),true)
 ttBindGoods('ttV',v,a)
 dialog.querySelector('.ttCompose').dataset.draft=key
 if(!v)document.getElementById('ttVWhen').onchange=()=>{
  const plan=ttVal('ttVWhen')==='plan'
  document.getElementById('ttSlot').hidden=!plan
  dialog.querySelector('[data-k="videoNewDo"]').textContent=plan?'保存排期':'提交审核'
 }
 const fields=[...dialog.querySelectorAll('.ttCompose input,.ttCompose select,.ttCompose textarea')]
 const anchor=document.getElementById('ttVAnchor')
 const suggest=()=>{
  const p=ttFind(tiktokDb.products,ttVal('ttVProd'))
  anchor.value=p?.id===v?.productId&&v?.anchor?v.anchor:(p?.name||'').replace(/[\p{P}\p{Extended_Pictographic}]/gu,'').slice(0,30)
 }
 const preview=()=>{
  const a=ttFind(tiktokDb.assets,ttVal('ttVAsset'))
  document.getElementById('ttCaptionCount').textContent=ttVal('ttVTitle').length+' / 4000'
  document.getElementById('ttAnchorPreview').textContent=anchor.value||'请填写商品锚点'
  document.getElementById('ttUploadHint').textContent=a?(a.size+' · '+(parseFloat(a.size)>10?'大文件分片上传':'发布前核实文件大小与比例')):'请先登记视频素材'
 }
 suggest()
 for(const id of ['ttVShop','ttVProd'])document.getElementById(id).addEventListener('change',suggest)
 if(saved&&ttInScope(+saved.ttVShop)){
  fields.forEach(el=>{
   if(el.disabled||saved[el.id]===undefined)return
   el.value=saved[el.id]
   if(el.onchange)el.onchange()
  })
 }
 preview()
 const remember=()=>{preview();drafts[key]=Object.fromEntries(fields.map(el=>[el.id,el.value]))}
 fields.forEach(el=>{el.addEventListener('input',remember);el.addEventListener('change',remember)})
}
// —— 写操作 ——
Object.assign(TTD,{
 videoKeywords(d){ttSearchPreview(d)},
 videoAuthor(d){ttSearchPreview(d)},
 videoKeywordsDo(d){ttSearchPreview(d,true)},
 videoAuthorDo(d){ttSearchPreview(d,true)},
 videoReceipt(d){
  const t=ttFind(tiktokDb.tasks,d.key)
  if(t?.kind==='内容')ttPostingResult(t,ttVal('ttReceipt'))
 },
 cmReply(d){
  const c=ttFind(tiktokDb.vcomments,d.key);if(!c||!ttIn(c.shop))return notify('评论不存在或不在授权范围')
  const el=document.getElementById('ttCR_'+c.id),text=((el&&el.value)||'').trim()
  if(!tiktokDb.videos.some(v=>v.id===c.videoId&&v.shop===c.shop&&v.status==='已发布'))return notify('无法匹配已发布视频')
  if(c.status!=='待回复')return notify('评论已回复')
  if(!text)return notify('请填写回复内容')
  if(ttS().replyDrafts)delete ttS().replyDrafts[state.user+'_'+c.id]
  c.reply=text;c.replyAt=pkDay(0);c.status='已回复';ttSave();notify('已回复评论');render()
  const v=ttFind(tiktokDb.videos,c.videoId);if(v)ttVideoDetail(v,+el.dataset.cpage)
 },
 videoNew(d){
  const a=d.key&&ttFind(tiktokDb.assets,d.key)
  if(d.key&&(!a||!ttInScope(a.shop)||a.kind!=='视频'))return notify('素材不可用或已超出店铺范围')
  ttCompose(null,a)
 },
 videoRetry(d){
  const v=ttFind(tiktokDb.videos,d.key)
  if(v&&ttInScope(v.shop)&&v.status==='发布失败')ttCompose(v)
 },
 videoPubDraft(d){
  const v=ttFind(tiktokDb.videos,d.key)
  if(v&&ttInScope(v.shop)&&v.status==='草稿')ttCompose(v)
 },
 videoNewDo(d){
  const shop=ttNum('ttVShop'),title=ttVal('ttVTitle'),asset=ttFind(tiktokDb.assets,ttVal('ttVAsset')),p=ttFind(tiktokDb.products,ttVal('ttVProd'))
  const plan=!d.key&&ttVal('ttVWhen')==='plan',date=ttVal('ttVDate'),time=ttVal('ttVTime')
  const old=d.key&&ttFind(tiktokDb.videos,d.key)
  if(!ttInScope(shop)||d.key&&(!old||old.shop!==shop||!['草稿','发布失败'].includes(old.status)))return notify('店铺或视频状态已变化')
  const anchor=ttVal('ttVAnchor'),aiGenerated=ttVal('ttVAI')==='yes'
  if(!title||title.length>4000)return ttInvalid('ttVTitle','视频文案不能为空，最多 4000 个 UTF-16 单元')
  if(!anchor||Array.from(anchor).length>30||/[\p{P}\p{Extended_Pictographic}]/u.test(anchor))return ttInvalid('ttVAnchor','请填写不超过 30 个字符的商品名称，避免标点和表情')
  if(!asset||asset.shop!==shop||asset.kind!=='视频')return ttInvalid('ttVAsset','请先登记本店视频素材')
  if(old&&old.status==='发布失败'&&old.assetId===asset.id)return ttInvalid('ttVAsset','请先在素材库登记修订版，选择不同素材')
  if(!p||p.shop!==shop||p.status!=='在售'||p.stock<=0)return ttInvalid('ttVProd','请选择本店有库存的在售商品')
  if(plan&&!ttCheckSlot('ttV'))return
  if(plan&&ttSlotTaken(shop,'短视频',date,time))return ttInvalid('ttVTime','本店同一时间已有短视频计划，请调整时间')
  const tasks=old?tiktokDb.tasks.filter(t=>t.kind==='内容'&&t.videoId===old.id):[]
  if(tasks.some(t=>t.shop!==shop||t.status!=='失败'||t.errorCode==='RESULT_UNKNOWN'))return notify('请先核实原任务结果，禁止重复提交')
  const v=old||{sourceType:'SELF',id:'TTV-'+(++tiktokDb.seq.video),shop,plays:0,likes:0,comments:0,shares:0,gmv:0,orders:0,date:pkDay(0)}
  const key=dialog.querySelector('.ttCompose').dataset.draft
  delete ttS().composeDrafts[key]
  if(tasks.length){
   const task=tasks[0]
   task.previous={date:task.submittedAt,reason:task.failReason||v.failReason,asset:v.assetId}
   task.attempt=(task.attempt||1)+1
   task.checkedAt='';task.postStatus=''
  }
  const ref='短视频 '+v.id
  const prior=ttFind(tiktokDb.assets,v.assetId)
  if(prior&&prior.shop===shop)prior.usedBy=(prior.usedBy||[]).filter(x=>x!==ref)
  asset.usedBy=[...new Set([...(asset.usedBy||[]),ref])]
  Object.assign(v,{title,anchor,aiGenerated,productId:p.id,product:p.name,assetId:asset.id,status:plan?'草稿':'审核中',updatedAt:pkDay(0),failReason:''})
  if(!old)tiktokDb.videos.unshift(v)
  if(plan){
   tiktokDb.schedules.unshift({id:'TTSC-'+(++tiktokDb.seq.sc),shop,type:'短视频',videoId:v.id,title,date,time,product:p.name,productId:p.id,status:'已排期'})
  }else{
   const task=tasks[0]||{id:'TTT-'+(++tiktokDb.seq.task),kind:'内容',shop,videoId:v.id}
   Object.assign(task,{name:title,status:'处理中',submittedBy:ttProdNow(),submittedAt:pkDay(0),failReason:'',errorCode:''})
   if(!tasks.length)tiktokDb.tasks.unshift(task)
   tiktokDb.schedules.filter(x=>x.videoId===v.id&&x.shop===shop&&['已排期','发布失败'].includes(x.status)).forEach(x=>Object.assign(x,{status:'已提交',title,product:p.name,productId:p.id}))
  }
  Object.assign(ttS(),{q:'',pg:1,tab:current.name==='短视频'?(plan?'草稿':'审核中'):current.name==='发布记录'?'处理中':current.name==='内容日历'?'发布计划':'视频素材'})
  ttSave();dialog.close();render();notify(plan?'草稿已加入内容日历，到时需手动提交':'已提交审核，请在发布记录中查询结果')
 },
 liveNew(){
  if(!ttScoped().length)return notify('当前范围没有已授权店铺')
  modal('新建直播预告',`<div class="pkRow">${ttShopSel('ttLShop')}${ttInput('ttLTitle','直播标题','例如：周末家居好物专场')}</div>
   <div class="pkRow">${ttInput('ttLDate','开播日期（12-16 至 12-31）','',pkDay(0))}${ttInput('ttLTime','开播时间','','19:30','time')}</div><h4>场次选品 · 勾选本店有库存的在售商品</h4><div class="ttLineup" id="ttLineup"></div><p class="hintTxt">创建后加入内容日历，按店铺当地时间提醒。实际开播需前往 TikTok。</p>`+ttActs(ttBtn('liveNewDo','创建预告','','primary')),true)
  const shop=document.getElementById('ttLShop')
  shop.onchange=()=>{
   const pool=tiktokDb.products.filter(p=>p.shop===+shop.value&&p.status==='在售'&&p.stock>0)
   document.getElementById('ttLineup').innerHTML=pool.map(p=>`<label><input type="checkbox" value="${esc(p.id)}"><span>${esc(p.name)}<small>${ttContentMoney(p.price)} · 库存 ${pkNum(p.stock)}</small></span></label>`).join('')||'本店暂无可售商品'
  }
  shop.onchange()
  ttRememberForm('ttL')
 },
 liveNewDo(){
  const shop=ttNum('ttLShop'),title=ttVal('ttLTitle'),date=ttVal('ttLDate'),time=ttVal('ttLTime'),productIds=Array.from(dialog.querySelectorAll('#ttLineup input:checked'),el=>el.value)
  if(!ttInScope(shop))return notify('请选择授权范围内的店铺')
  if(!title)return ttInvalid('ttLTitle','请填写直播标题')
  if(!ttCheckSlot('ttL'))return
  const ps=tiktokDb.products.filter(p=>p.shop===shop&&p.status==='在售'&&p.stock>0&&productIds.includes(p.id))
  if(!ps.length||ps.length!==productIds.length)return notify('请选至少一件本店有库存的在售商品')
  if(ttSlotTaken(shop,'直播',date,time))return ttInvalid('ttLTime','本店同一时间已排直播，请调整时间')
  ttForgetForm('ttL')
  const id='TTL-'+(++tiktokDb.seq.live)
  tiktokDb.lives.unshift({id,shop,title,start:date+' '+time,status:'预告',viewers:0,peak:0,likes:0,gmv:0,orders:0,goods:ps.length,productIds,issue:''})
  tiktokDb.schedules.unshift({id:'TTSC-'+(++tiktokDb.seq.sc),liveId:id,shop,type:'直播',title,date,time,product:ps[0].name,productId:ps[0].id,status:'已排期'})
  Object.assign(ttS(),{tab:'预告',pg:1,q:''})
  ttSave();dialog.close();notify('已创建直播预告');render()
 },
 liveStart(d){
  const l=ttFind(tiktokDb.lives,d.key);if(!l||!ttIn(l.shop))return notify('场次不存在或不在授权范围')
  if(l.status!=='预告')return notify('只有预告中的场次可以模拟开播')
  if(tiktokDb.lives.some(x=>x.shop===l.shop&&x.status==='直播中'))return notify('本店已有模拟直播，请先结束当前场次')
  const ready=l.productIds.filter(id=>tiktokDb.products.some(p=>p.id===id&&p.shop===l.shop&&p.status==='在售'&&p.stock>0))
  if(!ready.length)return notify('本场没有可售商品，请先恢复上架或库存')
  modal('确认模拟开播',`<p>${esc(l.title)} · 原计划 ${esc(l.start)}</p><p>模拟日期为 ${pkDay(0)}，保留计划时刻。可售 ${ready.length} 款，跳过不可售 ${l.productIds.length-ready.length} 款。不会向平台推流。</p>`+ttActs(ttBtn('liveStartDo','确认模拟开播',l.id,'primary')))
 },
 liveStartDo(d){
  const l=ttFind(tiktokDb.lives,d.key)
  if(!l||!ttInScope(l.shop)||l.status!=='预告'||tiktokDb.lives.some(x=>x.shop===l.shop&&x.status==='直播中'))return notify('场次状态已变化')
  const ids=l.productIds.filter(id=>tiktokDb.products.some(p=>p.id===id&&p.shop===l.shop&&p.status==='在售'&&p.stock>0))
  if(!ids.length)return notify('没有可售商品')
  Object.assign(l,{status:'直播中',plannedStart:l.start,start:pkDay(0)+' '+l.start.slice(6),productIds:ids,goods:ids.length})
  tiktokDb.schedules.filter(x=>x.liveId===l.id&&x.shop===l.shop&&x.status==='已排期').forEach(x=>x.status='已开播')
  if(current.name==='直播')Object.assign(ttS(),{tab:'直播中',pg:1,q:''})
  ttSave();dialog.close();render();notify('本地场次已开播')
 },
 liveEnd(d){
  const l=ttFind(tiktokDb.lives,d.key);if(!l||!ttIn(l.shop))return notify('场次不存在或不在授权范围')
  if(l.status!=='直播中')return notify('只有直播中的场次可以结束')
  modal('模拟结束 · '+esc(l.title),'<p>结束后进入已结束状态，可回看本场成交与订单数据。</p>'+ttActs(ttBtn('liveEndDo','确认结束','','primary')),false)
  ttS().editKey=l.id
 },
 liveEndDo(){
  const l=ttFind(tiktokDb.lives,ttS().editKey);if(!l||!ttIn(l.shop))return notify('场次不存在或不在授权范围')
  if(l.status!=='直播中')return notify('只有直播中的场次可以结束')
  l.status='已结束'
  tiktokDb.schedules.filter(x=>x.liveId===l.id&&x.shop===l.shop&&x.status==='已开播').forEach(x=>x.status='已结束')
  if(current.name==='直播')Object.assign(ttS(),{tab:'已结束',pg:1,q:''})
  ttSave();dialog.close();notify('已模拟结束：'+l.title);render()
 },
 scheduleNew(){
  if(!ttScoped().length)return notify('当前范围没有已授权店铺')
  modal('新建发布计划',`<div class="pkRow">${ttShopSel('ttSCShop')}${ttSelF('ttSCType','内容类型',['短视频','直播'])}${ttInput('ttSCTitle','计划标题','例如：新品种草短视频')}</div>
   <div class="pkRow">${ttInput('ttSCDate','发布日期（12-16 至 12-31）','',pkDay(1))}${ttInput('ttSCTime','发布时间','','10:00','time')}${ttSelF('ttSCProd','关联商品',[])}</div>`+ttActs(ttBtn('scheduleNewDo','创建计划','','primary')),true)
  ttBindGoods('ttSC')
  ttRememberForm('ttSC')
 },
 scheduleNewDo(){
  const shop=ttNum('ttSCShop'),type=ttVal('ttSCType'),title=ttVal('ttSCTitle'),date=ttVal('ttSCDate'),time=ttVal('ttSCTime'),pid=ttVal('ttSCProd')
  if(!ttInScope(shop))return notify('请选择授权范围内的店铺')
  if(!title)return ttInvalid('ttSCTitle','请填写计划标题')
  if(!ttCheckSlot('ttSC'))return
  if(ttSlotTaken(shop,type,date,time))return ttInvalid('ttSCTime','本店同时间已有同类计划，请调整时间')
  const p=ttFind(tiktokDb.products,pid)
  if(!p||p.shop!==shop||p.status!=='在售'||p.stock<=0)return notify('请选择本店有库存的在售商品')
  ttForgetForm('ttSC')
  tiktokDb.schedules.unshift({id:'TTSC-'+(++tiktokDb.seq.sc),shop,type,title,date,time,product:p.name,productId:p.id,status:'已排期'})
  Object.assign(ttS(),{tab:'发布计划',q:title,pg:1})
  ttSave();dialog.close();notify('已创建发布计划');render()
 },
 scheduleDone(d){
  const x=ttFind(tiktokDb.schedules,d.key)
  if(!x||!ttInScope(x.shop)||x.status!=='已排期'||x.liveId||x.videoId)return notify('该提醒已变化')
  Object.assign(x,{status:'已完成',doneBy:ttProdNow(),doneAt:pkDay(0)})
  ttSave();dialog.close();render();notify('已完成本地提醒，不代表平台发布成功')
 },
 scheduleCancel(d){
  const x=ttFind(tiktokDb.schedules,d.key);if(!x||!ttIn(x.shop))return notify('计划不存在或不在授权范围')
  if(x.status!=='已排期')return notify('只有已排期的计划可以取消')
  modal('取消发布计划',`<p>${esc(x.title)} · ${esc(x.date+' '+x.time)}</p><p>取消后不再提醒，已保存的草稿或直播预告会保留。</p>`+ttActs(ttBtn('scheduleCancelDo','确认取消',x.id,'primary')))
 },
 scheduleCancelDo(d){
  const x=ttFind(tiktokDb.schedules,d.key)
  if(!x||!ttInScope(x.shop)||x.status!=='已排期')return notify('计划已变化')
  x.status='已取消';dialog.close();ttSave();notify('已取消发布计划 '+x.id);render()
 },

 assetNew(){
  if(!ttScoped().length)return notify('当前范围没有已授权店铺')
  modal('登记素材',`<div class="pkRow">${ttShopSel('ttAShop')}${ttInput('ttAName','素材名称','例如：新品开箱_v2.mp4')}</div>
   <div class="pkRow">${ttSelF('ttAKind','素材类型',['视频','图片'],ttS().tab==='图片素材'?'图片':'视频')}<span class="muted">演示环境：保存后登记到素材库并记录上传人，不实际读取本地文件。</span></div>`+ttActs(ttBtn('assetNewDo','登记素材','','primary')),true)
  ttRememberForm('ttA')
 },
 assetNewDo(){
  const shop=ttNum('ttAShop'),name=ttVal('ttAName'),kind=ttVal('ttAKind')||'图片'
  if(!ttInScope(shop))return notify('请选择授权范围内的店铺')
  if(!name)return ttInvalid('ttAName','请填写素材名称')
  if(tiktokDb.assets.some(a=>a.shop===shop&&a.kind===kind&&a.name.toLowerCase()===name.toLowerCase()))return ttInvalid('ttAName','同店已有同名素材，请标明修订版本')
  if(name.includes('.')&&!(kind==='视频'?/\.(mp4|mov|mkv|wmv|webm|avi|3gp|flv|mpeg)$/i:/\.(jpe?g|png|webp|heic|bmp)$/i).test(name))return ttInvalid('ttAName','文件后缀与素材类型不一致')
  ttForgetForm('ttA')
  tiktokDb.assets.unshift({id:'TTA-'+(++tiktokDb.seq.asset),shop,name,kind,size:'—',by:ttProdNow(),date:pkDay(0),usedBy:[]})
  Object.assign(ttS(),{tab:kind+'素材',pg:1,q:''});ttSave();dialog.close();notify('已登记素材：'+name);render()
 }
})