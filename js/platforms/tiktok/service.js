// TikTok Shop · 客户运营：评价管理 / 买家问答 / 买家聊天
// 服务绩效（回复率 / 回复时效 / 服务量）做页头指标，不单列页面；视频评论管理归内容运营（短视频详情内）。
function ttService(n,sc){
 if(n==='评价管理')return ttReviews(sc)
 if(n==='买家问答')return ttQuestions(sc)
 if(n==='买家聊天')return ttChats(sc)
 return empty('页面建设中')
}
const ttStars=r=>`<span class="ttStars">${'★'.repeat(r)}${'☆'.repeat(5-r)}</span>`
// —— 评价管理 ——
function ttReviews(sc){
 const s=ttS(),all=ttInScopeList(tiktokDb.reviews),st=s.f.st||''
 let list=st==='差评'?all.filter(r=>r.rating<=2):st?all.filter(r=>r.status===st):all.slice()
 const q=(s.q||'').trim().toLowerCase();if(q)list=list.filter(r=>(r.product+r.buyer+r.content+r.orderId).toLowerCase().includes(q))
 const pg=pkPaged(TT,list)
 const avg=all.length?all.reduce((a,r)=>a+r.rating,0)/all.length:0,bad=all.filter(r=>r.rating<=2).length
 return title('评价管理','TikTok Shop 商品评价 · 待回复 / 差评优先 · 店铺回复一次修改有效')+
  ttKpi([['平均评分',avg.toFixed(2)+' / 5'],['评价总数',all.length],['待回复',all.filter(r=>r.status==='待回复').length],['差评率',ttPct1(all.length?bad/all.length:0),bad+' 条差评']])+
  ttTabs([['','全部',all.length],['待回复','待回复',all.filter(r=>r.status==='待回复').length],['差评','差评',bad]],st)+
  ttTools(pkSearch(TT,'搜索商品 / 买家 / 评价内容'))+
  pkCard('',pkTable(['评价 ID','商品','店铺','买家','评分','评价内容','日期','状态','操作'],pg.rows.map(r=>{const ros=tiktokDb.orders.find(o=>o.id===r.orderId);return [esc(r.id),`<b>${esc(r.product)}</b><small class="pkSub">${esc(r.orderId)}</small>`,ttShopCell(r.shop),esc(r.buyer),`${ttStars(r.rating)} <small>${r.rating}</small>`,esc(r.content),esc(r.date),pkBadge(r.status),ttActCol(ttDetailBtn('review',r.id,'详情'),ttBtn('reviewReply','回复',r.id))]}),'该筛选下暂无评价')+pkPager(TT,pg))
}
function ttReviewDetail(r){
 modal('评价详情 · '+esc(r.id),pkKv([
  ['评价 ID',esc(r.id)],['商品',esc(r.product)],['店铺',ttShopCell(r.shop)],['买家',esc(r.buyer)],['关联订单',esc(r.orderId)],['评分',`${ttStars(r.rating)} ${r.rating} / 5`],['评价内容',esc(r.content)],['评价日期',esc(r.date)],['店铺回复',r.reply?esc(r.reply)+`<small class="pkSub">（${esc(r.replyAt||'—')}）</small>`:'—'],['状态',pkBadge(r.status)]
 ])+ttActs(ttBtn('reviewReply',r.reply?'修改回复':'回复评价',r.id,'primary')),true)
}
// —— 买家问答 ——
function ttQuestions(sc){
 const s=ttS(),all=ttInScopeList(tiktokDb.questions),st=s.f.st||''
 let list=all.filter(q=>!st||q.status===st)
 const q=(s.q||'').trim().toLowerCase();if(q)list=list.filter(x=>(x.product+x.question+x.asker).toLowerCase().includes(q))
 const pg=pkPaged(TT,list),ans=all.filter(x=>x.status==='已回答').length
 return title('买家问答','TikTok Shop 商品问答 · 待回答 / 已回答 · 店铺回答对所有买家可见')+
  ttKpi([['问题总数',all.length],['待回答',all.filter(q=>q.status==='待回答').length],['已回答',ans],['回答率',ttPct1(all.length?ans/all.length:0)]])+
  ttTabs([['','全部'],['待回答','待回答'],['已回答','已回答']].map(([v,l])=>[v,l,v?all.filter(x=>x.status===v).length:all.length]),st)+
  ttTools(pkSearch(TT,'搜索商品 / 问题 / 提问人'))+
  pkCard('',pkTable(['问答 ID','商品','店铺','提问人','问题','提问日期','状态','操作'],pg.rows.map(x=>[esc(x.id),`<b>${esc(x.product)}</b>`,ttShopCell(x.shop),esc(x.asker),esc(x.question),esc(x.date),pkBadge(x.status),ttActCol(ttDetailBtn('qa',x.id,'详情'),ttBtn('qaAnswer',x.status==='待回答'?'回答':'修改回答',x.id))]),'该筛选下暂无问答')+pkPager(TT,pg))
}
function ttQaDetail(q){
 modal('问答详情 · '+esc(q.id),pkKv([
  ['问答 ID',esc(q.id)],['商品',esc(q.product)],['店铺',ttShopCell(q.shop)],['提问人',esc(q.asker)],['提问日期',esc(q.date)],['问题',esc(q.question)],['回答',q.answer?esc(q.answer)+`<small class="pkSub">（${esc(q.answerAt||'—')}）</small>`:'—'],['状态',pkBadge(q.status)]
 ])+ttActs(ttBtn('qaAnswer',q.answer?'修改回答':'回答',q.id,'primary')),true)
}
// —— 买家聊天 ——
function ttChats(sc){
 const s=ttS(),all=ttInScopeList(tiktokDb.chats),st=s.f.st||''
 let list=all.filter(c=>!st||c.status===st)
 const q=(s.q||'').trim().toLowerCase();if(q)list=list.filter(c=>(c.buyer+c.id+c.product+c.orderId).toLowerCase().includes(q))
 list.sort((a,b)=>a.lastAt<b.lastAt?1:-1)
 const pg=pkPaged(TT,list),done=all.filter(c=>c.status==='已回复').length
 return title('买家聊天','TikTok Shop 买家会话 · 待回复 / 已回复 · 消息、订单卡片与内部备注')+
  ttKpi([['会话总数',all.length],['待回复',all.filter(c=>c.status==='待回复').length],['回复率',ttPct1(all.length?done/all.length:0)],['回复时效','12 分钟','近 7 天平均首响（演示）']])+
  ttTabs([['','全部'],['待回复','待回复'],['已回复','已回复']].map(([v,l])=>[v,l,v?all.filter(c=>c.status===v).length:all.length]),st)+
  ttTools(pkSearch(TT,'搜索买家 / 商品 / 订单号'))+
  pkCard('',pkTable(['会话 ID','买家','店铺','关联订单','商品','最近消息时间','未读','状态','操作'],pg.rows.map(c=>[esc(c.id),`<b>${esc(c.buyer)}</b>`,ttShopCell(c.shop),esc(c.orderId),esc(c.product),esc(c.lastAt),c.unread?pkTag(c.unread,'bad'):'0',pkBadge(c.status),ttActCol(ttBtn('chatOpen','进入会话',c.id),ttDetailBtn('chat',c.id,'详情'))]),'该筛选下暂无会话')+pkPager(TT,pg))
}
function ttChatDetail(c){
 const msgs=(c.msgs||[]).map(m=>`<div class="ttMsg ${esc(m.from)}">${esc(m.text)}<small>${esc(m.at)}</small></div>`).join('')
 modal('会话 · '+esc(c.id)+' · '+esc(c.buyer),`<div class="pkNotice">关联订单 ${esc(c.orderId)} · ${esc(c.product)} · 店铺 ${esc(ttShop(c.shop).short)} · 内部备注：${esc(c.note||'—')}</div>
  <div class="ttChat">${msgs||'<p class="muted">暂无消息</p>'}</div>
  <div class="pkRow" style="margin-top:8px"><input id="ttChatMsg" placeholder="输入回复内容"><button class="primary" data-act="pfDo" data-p="${TT}" data-k="chatSend" data-key="${esc(c.id)}">发送回复</button></div>
  <div class="pkRow">${ttInput('ttChatNote','内部备注','例如：已承诺补发配件',c.note||'')}<button data-act="pfDo" data-p="${TT}" data-k="chatNote" data-key="${esc(c.id)}">保存备注</button></div>`,true)
}
// —— 写操作 ——
Object.assign(TTD,{
 reviewReply(d){
  const r=ttFind(tiktokDb.reviews,d.key);if(!r||!ttIn(r.shop))return notify('评价不存在或不在授权范围')
  modal('回复评价 · '+esc(r.id),`<div class="pkNotice">${esc(r.product)} · ${ttStars(r.rating)} · ${esc(r.content)}</div><label>店铺回复<textarea id="ttRevReply" rows="3" placeholder="回复对买家和其他买家都可见">${esc(r.reply||'')}</textarea></label><p class="hintTxt">同一评价只保留一条店铺回复，再次提交为修改。</p>`+ttActs(ttBtn('reviewReplyDo','提交回复','','primary')),true)
  ttS().editKey=r.id
 },
 reviewReplyDo(){
  const r=ttFind(tiktokDb.reviews,ttS().editKey);if(!r||!ttIn(r.shop))return notify('评价不存在或不在授权范围')
  const v=ttVal('ttRevReply');if(v.length<2)return notify('请填写回复内容（至少 2 个字）')
  r.reply=v;r.replyAt=pkDay(0);r.status='已回复';ttSave();dialog.close();notify('已回复评价 '+r.id);render()
 },
 qaAnswer(d){
  const q=ttFind(tiktokDb.questions,d.key);if(!q||!ttIn(q.shop))return notify('问答不存在或不在授权范围')
  modal('回答提问 · '+esc(q.id),`<div class="pkNotice">${esc(q.product)} · 提问：${esc(q.question)}</div><label>店铺回答<textarea id="ttQaAnswer" rows="3" placeholder="回答对所有买家可见">${esc(q.answer||'')}</textarea></label>`+ttActs(ttBtn('qaAnswerDo','提交回答','','primary')),true)
  ttS().editKey=q.id
 },
 qaAnswerDo(){
  const q=ttFind(tiktokDb.questions,ttS().editKey);if(!q||!ttIn(q.shop))return notify('问答不存在或不在授权范围')
  const v=ttVal('ttQaAnswer');if(v.length<2)return notify('请填写回答内容（至少 2 个字）')
  q.answer=v;q.answerAt=pkDay(0);q.status='已回答';ttSave();dialog.close();notify('已回答提问 '+q.id);render()
 },
 chatOpen(d){const c=ttFind(tiktokDb.chats,d.key);if(!c||!ttIn(c.shop))return notify('会话不存在或不在授权范围');ttChatDetail(c)},
 chatSend(d){
  const c=ttFind(tiktokDb.chats,d.key);if(!c||!ttIn(c.shop))return notify('会话不存在或不在授权范围')
  const el=document.getElementById('ttChatMsg'),v=((el&&el.value)||'').trim()
  if(!v)return notify('请输入回复内容');if(v.length>500)return notify('回复不能超过 500 字')
  c.msgs.push({from:'seller',text:v,at:pkDay(0)+' 现在'});c.status='已回复';c.unread=0;c.lastAt=pkDay(0)+' 现在';ttSave();notify('已回复 '+c.buyer);render();ttChatDetail(c)
 },
 chatNote(d){
  const c=ttFind(tiktokDb.chats,d.key);if(!c||!ttIn(c.shop))return notify('会话不存在或不在授权范围')
  const el=document.getElementById('ttChatNote'),v=((el&&el.value)||'').trim()
  c.note=v;ttSave();notify('已保存内部备注');render();ttChatDetail(c)
 }
})