// TikTok Shop · 内容运营：短视频 / 直播 / 发布记录 / 内容日历 / 素材库 / 内容分析
// 内容发布走「发布任务」四态；短视频评论、直播场次与经营概览「内容与达人分析」同源。
function ttContent(n,sc){
 if(n==='短视频')return ttVideos(sc)
 if(n==='直播')return ttLives(sc)
 if(n==='发布记录')return ttReleaseLog(sc,'内容')
 if(n==='内容日历')return ttCalendar(sc)
 if(n==='素材库')return ttAssets(sc)
 if(n==='内容分析')return ttContentAnalysis(sc)
 return empty('页面建设中')
}
function ttTaskDetail(t){
 if(!t)return
 modal('发布任务 · '+esc(t.id),pkKv([
  ['任务 ID',esc(t.id)],['类型',t.kind==='内容'?'内容发布':'商品发布'],['店铺',ttShopCell(t.shop)],['对象',esc(t.name)],['状态',pkBadge(t.status)],['提交人',esc(t.submittedBy)],['提交时间',esc(t.submittedAt)],['错误码',t.errorCode?esc(t.errorCode):'—'],['失败原因',t.failReason?esc(t.failReason):'—']
 ])+`<p class="hintTxt">${t.status==='待核实'?'结果未知时只能「重新查询结果」，确认失败后才可重新发布。':t.status==='失败'?'修正原因后可「重新发布」，只重试当前对象，不影响其他任务。':t.status==='处理中'?'平台处理中，可稍后查询结果。':'已成功，无需操作。'}</p>`+
 ttActs(t.status==='失败'?ttBtn('taskRetry','重新发布',t.id,'primary'):(t.status==='处理中'||t.status==='待核实')?ttBtn('taskQuery','重新查询结果',t.id,'primary'):''),true)
}
// —— 短视频 ——
function ttVideos(sc){
 const s=ttS(),all=ttInScopeList(tiktokDb.videos),st=s.f.st||''
 let list=all.filter(v=>!st||v.status===st)
 const q=(s.q||'').trim().toLowerCase();if(q)list=list.filter(v=>(v.title+v.id+v.product).toLowerCase().includes(q))
 const pg=pkPaged(TT,list),cm=tiktokDb.vcomments.filter(c=>ttInScope(c.shop)&&c.status==='待回复').length
 const head=title('短视频','TikTok Shop 短视频 · 发布 / 审核 / 挂车成交 · 评论在视频详情内回复')+
  ttKpi([['视频总数',all.length],['已发布',all.filter(v=>v.status==='已发布').length],['发布失败',all.filter(v=>v.status==='发布失败').length],['待回复评论',cm,'见视频详情内评论'],['视频成交',ttMoney(pkSum(all,v=>v.gmv)),'含挂车成交']])+
  ttTabs([['','全部'],['已发布','已发布'],['审核中','审核中'],['草稿','草稿'],['发布失败','发布失败']].map(([v,l])=>[v,l,v?all.filter(x=>x.status===v).length:all.length]),st)+
  ttTools(pkSearch(TT,'搜索视频 / 标题 / 关联商品')+ttBtn('videoNew','发布视频','','primary'))
 const rows=pg.rows.map(v=>[`<b>${esc(v.title)}</b><small class="pkSub">${esc(v.id)} · 挂车：${esc(v.product)}</small>`,ttShopCell(v.shop),pkBadge(v.status),pkNum(v.plays),pkNum(v.likes),pkNum(v.comments),pkNum(v.shares),ttMoney(v.gmv),pkNum(v.orders),esc(v.updatedAt),
  ttActCol(ttDetailBtn('video',v.id,'详情'),v.status==='发布失败'?ttBtn('videoRetry','重新发布',v.id):'',v.status==='草稿'?ttBtn('videoPubDraft','提交发布',v.id):'')])
 return head+pkCard('',pkTable(['视频','店铺','状态','播放','点赞','评论','分享','成交金额','订单数','更新时间','操作'],rows,'该筛选下暂无视频')+pkPager(TT,pg))
}
function ttVideoDetail(v){
 const cms=tiktokDb.vcomments.filter(c=>c.videoId===v.id)
 const cmHtml=cms.length?cms.map(c=>`<div class="pkNotice" style="margin-bottom:6px"><b>${esc(c.user)}</b> <small class="pkSub">${esc(c.date)} · ${esc(c.status)}</small><div>${esc(c.text)}</div>${c.reply?`<div class="muted" style="margin-top:4px">商家回复：${esc(c.reply)}</div>`:`<div class="pkRow" style="margin-top:6px"><input id="ttCR_${esc(c.id)}" placeholder="输入回复内容"><button class="primary" data-act="pfDo" data-p="${TT}" data-k="cmReply" data-key="${esc(c.id)}">回复</button></div>`}</div>`).join(''):'<p class="muted">该视频暂无评论。</p>'
 modal('视频详情 · '+esc(v.id),pkKv([
  ['标题',esc(v.title)],['店铺',ttShopCell(v.shop)],['状态',pkBadge(v.status)],['关联商品',esc(v.product)+' ('+esc(v.productId)+')'],['素材',esc(v.assetId||'—')],['发布时间',esc(v.date)],['更新时间',esc(v.updatedAt)],['播放 / 点赞 / 评论 / 分享',`${pkNum(v.plays)} / ${pkNum(v.likes)} / ${pkNum(v.comments)} / ${pkNum(v.shares)}`],['成交金额 / 订单数',`${ttMoney(v.gmv)} / ${pkNum(v.orders)}`],['发布失败原因',v.failReason?esc(v.failReason):'—']
 ])+`<h4>评论管理（${cms.length}）</h4>${cmHtml}`,true)
}
// —— 直播 ——
function ttLives(sc){
 const s=ttS(),all=ttInScopeList(tiktokDb.lives),st=s.f.st||''
 let list=all.filter(l=>!st||l.status===st)
 const q=(s.q||'').trim().toLowerCase();if(q)list=list.filter(l=>(l.title+l.id).toLowerCase().includes(q))
 const pg=pkPaged(TT,list),total=all.reduce((a,l)=>({v:a.v+l.viewers,g:a.g+l.gmv}),{v:0,g:0})
 const head=title('直播','TikTok Shop 直播场次 · 预告 / 直播中 / 已结束 · 开播、结束直播与场次数据')+
  ttKpi([['直播场次',all.length],['直播中',all.filter(l=>l.status==='直播中').length],['预告中',all.filter(l=>l.status==='预告').length],['累计观看',pkNum(total.v)],['直播成交',ttMoney(total.g),'已结束场次口径']])+
  ttTabs([['','全部'],['直播中','直播中'],['预告','预告中'],['已结束','已结束']].map(([v,l])=>[v,l,v?all.filter(x=>x.status===v).length:all.length]),st)+
  ttTools(pkSearch(TT,'搜索场次 / 标题')+ttBtn('liveNew','新建直播预告','','primary'))
 const rows=pg.rows.map(l=>[`<b>${esc(l.title)}</b><small class="pkSub">${esc(l.id)}${l.issue?' · ⚠ '+esc(l.issue):''}</small>`,ttShopCell(l.shop),esc(l.start),pkBadge(l.status),pkNum(l.viewers),pkNum(l.peak||0),pkNum(l.likes||0),ttMoney(l.gmv),pkNum(l.orders),l.goods||0,
  ttActCol(ttDetailBtn('live',l.id,'详情'),l.status==='预告'?ttBtn('liveStart','开始直播',l.id):l.status==='直播中'?ttBtn('liveEnd','结束直播',l.id):'')])
 return head+pkCard('',pkTable(['场次','店铺','开播时间','状态','观看','峰值在线','点赞','成交','订单','商品数','操作'],rows,'该筛选下暂无直播')+pkPager(TT,pg))
}
function ttLiveDetail(l){
 const sc=new Set([l.shop]),ps=tiktokDb.products.filter(p=>p.shop===l.shop).slice(0,3)
 modal('直播场次详情 · '+esc(l.id),pkKv([
  ['场次',esc(l.title)],['店铺',ttShopCell(l.shop)],['开播时间',esc(l.start)],['状态',pkBadge(l.status)],['观看人数',pkNum(l.viewers)],['峰值在线',pkNum(l.peak||0)],['点赞',pkNum(l.likes||0)],['成交金额 / 订单数',`${ttMoney(l.gmv)} / ${pkNum(l.orders)}`],['互动数据',`点赞 ${pkNum(l.likes||0)} · 商品点击 ${pkNum((l.likes||0)*0.08)}`],['异常诊断',l.issue?esc(l.issue):'无异常']
 ])+`<h4>当前商品（本店演示 ${ps.length} 款）</h4>`+pkTable(['商品','价格','库存','状态'],ps.map(p=>[esc(p.name),ttMoney(p.price),pkNum(p.stock),pkBadge(p.status)]),'暂无商品')+
 (l.status==='预告'?ttActs(ttBtn('liveStart','开始直播',l.id,'primary')):l.status==='直播中'?ttActs(ttBtn('liveEnd','结束直播',l.id,'primary')):''),true)
}
// —— 内容日历 ——
function ttCalendar(sc){
 const s=ttS(),tab=['周视图','月视图','发布计划'].includes(s.tab)?s.tab:'周视图'
 const all=ttInScopeList(tiktokDb.schedules)
 const head=title('内容日历','短视频与直播发布计划 · 周 / 月视图 · 新建排期与取消计划')+
  ttTabs([['周视图','周视图'],['月视图','月视图'],['发布计划','发布计划',all.length]],tab)
 const cell=(date)=>{const items=all.filter(x=>x.date===date);return `<div class="ttCalCell"><b>${esc(date)}</b>${items.length?items.map(it=>`<div class="ttCalItem ${it.type==='直播'?'live':'video'} ${it.status==='已取消'?'off':''}" title="${esc(it.title)} · ${esc(it.time)}"><span>${esc(it.time)} ${esc(it.type)}</span>${esc(it.title)}</div>`).join(''):'<small class="muted">—</small>'}</div>`}
 return head+
  (tab==='周视图'?`<article class="card"><h3>近 7 天排期</h3><div class="ttCalGrid">${pkDays(7).map(cell).join('')}</div></article>`
  :tab==='月视图'?`<article class="card"><h3>近 4 周排期</h3><div class="ttCalGrid month">${Array.from({length:28},(_,i)=>pkDay(i-14)).map(cell).join('')}</div></article>`
  :(()=>{
   let list=all;const q=(s.q||'').trim().toLowerCase()
   if(q)list=list.filter(x=>(x.title+x.product+x.id).toLowerCase().includes(q))
   const pg=pkPaged(TT,list)
   return ttTools(pkSearch(TT,'搜索排期 / 商品')+ttBtn('scheduleNew','新建发布计划','','primary'))+
    pkCard('',pkTable(['计划 ID','类型','标题','店铺','计划时间','关联商品','状态','操作'],pg.rows.map(x=>[esc(x.id),pkTag(x.type,x.type==='直播'?'bad':'info'),`<b>${esc(x.title)}</b>`,ttShopCell(x.shop),esc(x.date)+' '+esc(x.time),esc(x.product),pkBadge(x.status),x.status==='已排期'?ttBtn('scheduleCancel','取消计划',x.id):'—']),'暂无发布计划')+pkPager(TT,pg))
  })())
}
// —— 素材库 ——
function ttAssets(sc){
 const s=ttS(),tab=['视频素材','图片素材','使用记录'].includes(s.tab)?s.tab:'视频素材'
 const all=ttInScopeList(tiktokDb.assets)
 const head=title('素材库','TikTok 短视频 / 广告素材统一存放 · 使用记录可追溯（素材被视频、广告素材引用）')+
  ttTabs([['视频素材','视频素材',all.filter(a=>a.kind==='视频').length],['图片素材','图片素材',all.filter(a=>a.kind==='图片').length],['使用记录','使用记录']],tab)
 if(tab==='使用记录'){
  const uses=[];all.forEach(a=>(a.usedBy||[]).forEach(u=>uses.push({id:a.id+u,asset:a.name,assetId:a.id,kind:a.kind,target:u,shop:a.shop})))
  const pg=pkPaged(TT,uses)
  return head+pkCard('',pkTable(['素材','素材 ID','类型','使用位置','店铺'],pg.rows.map(u=>[`<b>${esc(u.asset)}</b>`,esc(u.assetId),pkTag(u.kind,u.kind==='视频'?'bad':'info'),esc(u.target),ttShopCell(u.shop)]),'暂无素材使用记录')+pkPager(TT,pg))
 }
 const kind=tab==='视频素材'?'视频':'图片'
 let list=all.filter(a=>a.kind===kind);const q=(s.q||'').trim().toLowerCase();if(q)list=list.filter(a=>a.name.toLowerCase().includes(q))
 const pg=pkPaged(TT,list)
 return head+ttTools(pkSearch(TT,'搜索素材名称')+ttBtn('assetNew','上传素材','','primary'))+
  pkCard('',pkTable(['素材','类型','店铺','大小','上传人','上传日期','引用次数','操作'],pg.rows.map(a=>[`<b>${esc(a.name)}</b><small class="pkSub">${esc(a.id)}</small>`,pkTag(a.kind,a.kind==='视频'?'bad':'info'),ttShopCell(a.shop),esc(a.size),esc(a.by),esc(a.date),(a.usedBy||[]).length,ttActCol(ttDetailBtn('asset',a.id,'详情'))]),'该分类暂无素材')+pkPager(TT,pg))
}
// —— 内容分析 ——
function ttContentAnalysis(sc){
 const s=ttS(),tab=['内容趋势','视频表现','直播表现','内容转化','内容排行'].includes(s.tab)?s.tab:'内容趋势'
 const vs=tiktokDb.videos.filter(v=>sc.has(v.shop))
 const ls=tiktokDb.lives.filter(l=>sc.has(l.shop)),os=tiktokDb.orders.filter(o=>sc.has(o.shop)&&o.status!=='已取消'&&o.status!=='已退款')
 const head=title('内容分析','内容趋势 / 视频表现 / 直播表现 / 内容转化 / 内容排行 · 与经营概览内容口径同源')+
  ttKpi([['视频播放',pkNum(pkSum(vs,v=>v.plays)),'已发布视频'],['视频成交',ttMoney(pkSum(vs,v=>v.gmv)),'挂车成交'],['直播成交',ttMoney(pkSum(ls,l=>l.gmv)),'已结束场次'],['内容渠道订单',pkNum(os.filter(o=>o.channel==='短视频'||o.channel==='直播').length),'短视频 + 直播'],['直播场次',ls.length],['发布视频数',vs.filter(v=>v.status==='已发布').length]])+
  ttTabs([['内容趋势','内容趋势'],['视频表现','视频表现'],['直播表现','直播表现'],['内容转化','内容转化'],['内容排行','内容排行']],tab)
 if(tab==='内容趋势'){
  const days=pkDays(14),trend=days.map(d=>[d.slice(3),pkSum(os.filter(o=>o.date===d&&(o.channel==='短视频'||o.channel==='直播')),o=>o.amount)])
  const rows=days.slice().reverse().map(d=>{
   const dv=os.filter(o=>o.date===d&&(o.channel==='短视频'||o.channel==='直播'))
   const lv=pkSum(ls.filter(l=>l.start.slice(0,5)===d&&l.status==='已结束'),l=>l.gmv)
   const vv=pkSum(vs.filter(v=>v.date===d),v=>v.gmv)
   return {id:d,date:d,vv,lv,gmv:pkSum(dv,o=>o.amount),orders:dv.length}
  })
  const pg=pkPaged(TT,rows)
  return head+pkCard('近 14 天内容渠道成交趋势',pkChart(trend))+ttBar(TT,['日期','视频成交','直播成交','内容渠道订单金额','订单数'],pg.rows.map(r=>[esc(r.date),ttMoney(r.vv),ttMoney(r.lv),ttMoney(r.gmv),pkNum(r.orders)]),pg,'暂无趋势数据')
 }
 if(tab==='视频表现'){
  const pg=pkPaged(TT,vs.slice().sort((a,b)=>b.plays-a.plays))
  return head+pkCard('',pkTable(['视频','店铺','状态','播放','点赞','评论','分享','播放→成交率','成交'],pg.rows.map(v=>[`<b>${esc(v.title)}</b><small class="pkSub">${esc(v.id)}</small>`,ttShopCell(v.shop),pkBadge(v.status),pkNum(v.plays),pkNum(v.likes),pkNum(v.comments),pkNum(v.shares),ttPct1(v.plays?v.orders/v.plays:0),ttMoney(v.gmv)]),'暂无视频')+pkPager(TT,pg))
 }
 if(tab==='直播表现'){
  const pg=pkPaged(TT,ls.slice().sort((a,b)=>b.gmv-a.gmv))
  return head+pkCard('',pkTable(['场次','店铺','状态','观看','峰值在线','点赞','成交','订单'],pg.rows.map(l=>[`<b>${esc(l.title)}</b><small class="pkSub">${esc(l.start)}</small>`,ttShopCell(l.shop),pkBadge(l.status),pkNum(l.viewers),pkNum(l.peak||0),pkNum(l.likes||0),ttMoney(l.gmv),pkNum(l.orders)]),'暂无直播')+pkPager(TT,pg))
 }
 if(tab==='内容转化'){
  const map={}
  vs.forEach(v=>{const m=map[v.productId]||(map[v.productId]={product:v.product,shop:v.shop,vids:0,plays:0,orders:0,gmv:0});m.vids++;m.plays+=v.plays;m.orders+=v.orders;m.gmv+=v.gmv})
  const rows=Object.entries(map).map(([id,m])=>({id,...m})).sort((a,b)=>b.gmv-a.gmv),pg=pkPaged(TT,rows)
  return head+pkCard('',pkTable(['商品','店铺','关联视频','总播放','成交订单','播放→成交率','视频成交金额'],pg.rows.map(r=>[`<b>${esc(r.product)}</b>`,ttShopCell(r.shop),r.vids,pkNum(r.plays),pkNum(r.orders),ttPct1(r.plays?r.orders/r.plays:0),ttMoney(r.gmv)]),'暂无转化数据')+pkPager(TT,pg))
 }
 const topV=vs.slice().sort((a,b)=>b.gmv-a.gmv).slice(0,8),topL=ls.slice().sort((a,b)=>b.gmv-a.gmv).slice(0,5)
 return head+pkCard('视频成交排行 TOP 8',pkTable(['排名','视频','店铺','播放','成交','订单'],topV.map((v,i)=>[i+1,esc(v.title),ttShopCell(v.shop),pkNum(v.plays),ttMoney(v.gmv),pkNum(v.orders)]),'暂无视频'))+
  pkCard('直播成交排行 TOP 5',pkTable(['排名','场次','店铺','观看','成交','订单'],topL.map((l,i)=>[i+1,esc(l.title),ttShopCell(l.shop),pkNum(l.viewers),ttMoney(l.gmv),pkNum(l.orders)]),'暂无直播'))
}
// —— 写操作 ——
Object.assign(TTD,{
 cmReply(d){
  const c=ttFind(tiktokDb.vcomments,d.key);if(!c||!ttIn(c.shop))return notify('评论不存在或不在授权范围')
  const el=document.getElementById('ttCR_'+c.id),text=((el&&el.value)||'').trim()
  if(!text)return notify('请填写回复内容')
  c.reply=text;c.replyAt=pkDay(0);c.status='已回复';ttSave();notify('已回复评论');render()
  const v=ttFind(tiktokDb.videos,c.videoId);if(v)ttVideoDetail(v)
 },
 videoNew(){
  if(!ttScoped().length)return notify('当前范围没有已授权店铺')
  const as=tiktokDb.assets.filter(a=>a.kind==='视频'&&ttIn(a.shop)),ps=ttScoped().flatMap(sh=>tiktokDb.products.filter(p=>p.shop===sh.i&&p.status==='在售').map(p=>[p.id,`${ttShop(sh.i).short} · ${p.name}`]))
  if(!as.length)return notify('素材库暂无视频素材，请先上传')
  if(!ps.length)return notify('没有在售商品可挂车')
  modal('发布视频',`<div class="pkRow">${ttShopSel('ttVShop')}${ttInput('ttVTitle','视频标题','例如：开箱实测｜磁吸充电宝')}</div>
   <div class="pkRow">${ttSelF('ttVAsset','视频素材',as.map(a=>[a.id,a.name]))}${ttSelF('ttVProd','关联商品（挂车）',ps)}</div>
   <div class="pkRow">${ttSelF('ttVWhen','发布时间',[['now','立即发布'],['plan','定时发布']])}${ttInput('ttVDate','定时日期（MM-DD，定时发布时填写）','例如：12-20')}</div>
   <p class="hintTxt">提交后生成「内容运营 / 发布记录」任务（处理中），可在发布记录查询结果。</p>`+ttActs(ttBtn('videoNewDo','提交发布','','primary')),true)
 },
 videoNewDo(){
  const shop=+ttVal('ttVShop'),title=ttVal('ttVTitle'),assetId=ttVal('ttVAsset'),pid=ttVal('ttVProd'),when=ttVal('ttVWhen'),date=ttVal('ttVDate')
  if(!ttIn(shop))return notify('请选择授权范围内的店铺')
  if(!title)return notify('请填写视频标题')
  const asset=ttFind(tiktokDb.assets,assetId),p=ttFind(tiktokDb.products,pid)
  if(!asset||!p)return notify('素材或关联商品不存在')
  if(when==='plan'&&!/^\d{2}-\d{2}$/.test(date))return notify('定时日期格式应为 MM-DD')
  const id='TTV-'+(++tiktokDb.seq.video)
  if(when==='plan'){
   tiktokDb.videos.unshift({id,shop,title,productId:p.id,product:p.name,status:'草稿',plays:0,likes:0,comments:0,shares:0,gmv:0,orders:0,date:pkDay(0),updatedAt:pkDay(0),assetId,failReason:''})
   tiktokDb.schedules.unshift({id:'TTSC-'+(++tiktokDb.seq.sc),shop,type:'短视频',title,date,time:'10:00',product:p.name,productId:p.id,status:'已排期'})
   ttSave();dialog.close();notify('已保存为草稿并加入内容日历（'+date+' 发布）');render();return
  }
  tiktokDb.videos.unshift({id,shop,title,productId:p.id,product:p.name,status:'审核中',plays:0,likes:0,comments:0,shares:0,gmv:0,orders:0,date:pkDay(0),updatedAt:pkDay(0),assetId,failReason:''})
  const tid='TTT-'+(++tiktokDb.seq.task)
  tiktokDb.tasks.unshift({id:tid,kind:'内容',shop,name:title,videoId:id,status:'处理中',submittedBy:ttProdNow(),submittedAt:pkDay(0),failReason:'',errorCode:''})
  ttSave();dialog.close();notify('已提交发布任务 '+tid+'，可到「发布记录」查询结果');render()
 },
 videoRetry(d){
  const v=ttFind(tiktokDb.videos,d.key);if(!v||!ttIn(v.shop))return notify('视频不存在或不在授权范围')
  if(v.status!=='发布失败')return notify('只有发布失败的视频可以重新发布')
  if(v.failReason)return notify('请先处理失败原因：'+v.failReason)
  v.status='审核中';v.updatedAt=pkDay(0)
  const tid='TTT-'+(++tiktokDb.seq.task)
  tiktokDb.tasks.unshift({id:tid,kind:'内容',shop:v.shop,name:v.title,videoId:v.id,status:'处理中',submittedBy:ttProdNow(),submittedAt:pkDay(0),failReason:'',errorCode:''})
  ttSave();notify('已重新提交发布任务 '+tid);render()
 },
 videoPubDraft(d){
  const v=ttFind(tiktokDb.videos,d.key);if(!v||!ttIn(v.shop)||v.status!=='草稿')return notify('只有草稿视频可以提交发布')
  v.status='审核中';v.updatedAt=pkDay(0)
  const tid='TTT-'+(++tiktokDb.seq.task)
  tiktokDb.tasks.unshift({id:tid,kind:'内容',shop:v.shop,name:v.title,videoId:v.id,status:'处理中',submittedBy:ttProdNow(),submittedAt:pkDay(0),failReason:'',errorCode:''})
  ttSave();notify('已提交发布任务 '+tid+'，可到「发布记录」查询结果');render()
 },
 liveNew(){
  if(!ttScoped().length)return notify('当前范围没有已授权店铺')
  modal('新建直播预告',`<div class="pkRow">${ttShopSel('ttLShop')}${ttInput('ttLTitle','直播标题','例如：周末家居好物专场')}</div>
   <div class="pkRow">${ttInput('ttLDate','开播日期（MM-DD）',pkDay(0))}${ttInput('ttLTime','开播时间','例如：19:30')}${ttInput('ttLGoods','预告商品数','例如：4','','number')}</div>`+ttActs(ttBtn('liveNewDo','创建预告','','primary')),true)
 },
 liveNewDo(){
  const shop=+ttVal('ttLShop'),title=ttVal('ttLTitle'),date=ttVal('ttLDate'),time=ttVal('ttLTime'),goods=Math.round(ttNum('ttLGoods'))
  if(!ttIn(shop))return notify('请选择授权范围内的店铺')
  if(!title)return notify('请填写直播标题')
  if(!/^\d{2}-\d{2}$/.test(date))return notify('开播日期格式应为 MM-DD')
  if(!/^\d{1,2}:\d{2}$/.test(time))return notify('开播时间格式应为 HH:MM')
  if(!(goods>0))return notify('预告商品数必须大于 0')
  tiktokDb.lives.unshift({id:'TTL-'+(++tiktokDb.seq.live),shop,title,start:date+' '+time,status:'预告',viewers:0,peak:0,likes:0,gmv:0,orders:0,goods,issue:''})
  ttSave();dialog.close();notify('已创建直播预告');render()
 },
 liveStart(d){
  const l=ttFind(tiktokDb.lives,d.key);if(!l||!ttIn(l.shop))return notify('场次不存在或不在授权范围')
  if(l.status!=='预告')return notify('只有预告中的场次可以开始直播')
  l.status='直播中';l.start=pkDay(0)+' '+l.start.slice(6);ttSave();notify('直播已开始：'+l.title);render()
 },
 liveEnd(d){
  const l=ttFind(tiktokDb.lives,d.key);if(!l||!ttIn(l.shop))return notify('场次不存在或不在授权范围')
  if(l.status!=='直播中')return notify('只有直播中的场次可以结束')
  modal('结束直播 · '+esc(l.title),'<p>结束后进入已结束状态，可回看本场成交与订单数据。</p>'+ttActs(ttBtn('liveEndDo','确认结束','','primary')),false)
  ttS().editKey=l.id
 },
 liveEndDo(){
  const l=ttFind(tiktokDb.lives,ttS().editKey);if(!l||!ttIn(l.shop))return notify('场次不存在或不在授权范围')
  if(l.status!=='直播中')return notify('只有直播中的场次可以结束')
  l.status='已结束';ttSave();dialog.close();notify('已结束直播：'+l.title);render()
 },
 scheduleNew(){
  if(!ttScoped().length)return notify('当前范围没有已授权店铺')
  const ps=ttScoped().flatMap(sh=>tiktokDb.products.filter(p=>p.shop===sh.i).map(p=>[p.id,`${ttShop(sh.i).short} · ${p.name}`]))
  modal('新建发布计划',`<div class="pkRow">${ttShopSel('ttSCShop')}${ttSelF('ttSCType','内容类型',['短视频','直播'])}${ttInput('ttSCTitle','计划标题','例如：新品种草短视频')}</div>
   <div class="pkRow">${ttInput('ttSCDate','发布日期（MM-DD）',pkDay(1))}${ttInput('ttSCTime','发布时间','例如：10:00')}${ttSelF('ttSCProd','关联商品',ps)}</div>`+ttActs(ttBtn('scheduleNewDo','创建计划','','primary')),true)
 },
 scheduleNewDo(){
  const shop=+ttVal('ttSCShop'),type=ttVal('ttSCType'),title=ttVal('ttSCTitle'),date=ttVal('ttSCDate'),time=ttVal('ttSCTime'),pid=ttVal('ttSCProd')
  if(!ttIn(shop))return notify('请选择授权范围内的店铺')
  if(!title)return notify('请填写计划标题')
  if(!/^\d{2}-\d{2}$/.test(date))return notify('发布日期格式应为 MM-DD')
  if(!/^\d{1,2}:\d{2}$/.test(time))return notify('发布时间格式应为 HH:MM')
  const p=ttFind(tiktokDb.products,pid);if(!p)return notify('请选择关联商品')
  tiktokDb.schedules.unshift({id:'TTSC-'+(++tiktokDb.seq.sc),shop,type,title,date,time,product:p.name,productId:p.id,status:'已排期'})
  ttSave();dialog.close();notify('已创建发布计划');render()
 },
 scheduleCancel(d){
  const x=ttFind(tiktokDb.schedules,d.key);if(!x||!ttIn(x.shop))return notify('计划不存在或不在授权范围')
  if(x.status!=='已排期')return notify('只有已排期的计划可以取消')
  x.status='已取消';ttSave();notify('已取消发布计划 '+x.id);render()
 },
 assetNew(){
  if(!ttScoped().length)return notify('当前范围没有已授权店铺')
  modal('上传素材',`<div class="pkRow">${ttShopSel('ttAShop')}${ttInput('ttAName','素材名称','例如：新品开箱_v2.mp4')}</div>
   <div class="pkRow">${ttSelF('ttAKind','素材类型',['视频','图片'])}<span class="muted">演示环境：保存后登记到素材库并记录上传人，不实际读取本地文件。</span></div>`+ttActs(ttBtn('assetNewDo','登记素材','','primary')),true)
 },
 assetNewDo(){
  const shop=+ttVal('ttAShop'),name=ttVal('ttAName'),kind=ttVal('ttAKind')||'图片'
  if(!ttIn(shop))return notify('请选择授权范围内的店铺')
  if(!name)return notify('请填写素材名称')
  tiktokDb.assets.unshift({id:'TTA-'+(++tiktokDb.seq.asset),shop,name,kind,size:kind==='视频'?'—':'—',by:ttProdNow(),date:pkDay(0),usedBy:[]})
  ttSave();dialog.close();notify('已登记素材：'+name);render()
 }
})