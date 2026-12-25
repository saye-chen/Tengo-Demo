// TikTok Shop · 达人联盟：达人广场 / 合作邀约 / 样品管理 / 佣金计划 / 达人结算
// 达人带货是内容电商的独立前台；佣金结算在达人联盟为操作主场，财务对账只做总账引用。
function ttAffiliate(n,sc){
 if(n==='达人广场')return ttCreators(sc)
 if(n==='合作邀约')return ttInvites(sc)
 if(n==='样品管理')return ttSamples(sc)
 if(n==='佣金计划')return ttPlans(sc)
 if(n==='达人结算')return ttCreatorSettles(sc)
 return empty('页面建设中')
}
// —— 达人广场 ——
function ttCreators(sc){
 const s=ttS(),all=tiktokDb.creators,st=s.f.st||''
 let list=all.filter(c=>!st||c.status===st)
 if(s.f.cat)list=list.filter(c=>c.cat===s.f.cat)
 const q=(s.q||'').trim().toLowerCase();if(q)list=list.filter(c=>(c.name+c.handle+c.cat).toLowerCase().includes(q))
 const pg=pkPaged(TT,list),cats=pkUniq(all.map(c=>c.cat))
 return title('达人广场','TikTok 达人分层：可邀约 / 已邀约 / 合作中 · 详情查看画像、带货数据与合作记录')+
  ttKpi([['达人总数',all.length],['合作中',all.filter(c=>c.status==='合作中').length],['已邀约',all.filter(c=>c.status==='已邀约').length],['可邀约',all.filter(c=>c.status==='可邀约').length],['平均佣金率',(all.reduce((a,c)=>a+c.commission,0)/(all.length||1)).toFixed(1)+'%']])+
  ttTabs([['','全部'],['可邀约','可邀约'],['已邀约','已邀约'],['合作中','合作中']].map(([v,l])=>[v,l,v?all.filter(c=>c.status===v).length:all.length]),st)+
  ttTools(pkSearch(TT,'搜索达人 / 账号 / 类目')+pkSel(TT,'cat',[['','全部类目'],...cats.map(c=>[c,c])],s.f.cat||''))+
  pkCard('',pkTable(['达人','类目','粉丝','分层','近 30 天带货','订单','佣金率','状态','操作'],pg.rows.map(c=>[`<b>${esc(c.name)}</b><small class="pkSub">${esc(c.handle)}</small>`,esc(c.cat),esc(c.fans),pkTag(c.tier,c.tier==='头部'?'warn':'info'),ttMoney(c.lastGmv*1000),pkNum(c.orders),c.commission+'%',pkBadge(c.status),ttActCol(ttDetailBtn('creator',c.id,'详情'),c.status==='可邀约'?ttBtn('creatorInvite','邀约',c.id):'')]),'暂无达人')+pkPager(TT,pg))
}
// —— 合作邀约 ——
function ttInvites(sc){
 const s=ttS(),all=ttInScopeList(tiktokDb.invites),st=s.f.st||''
 let list=all.filter(x=>!st||x.status===st)
 const q=(s.q||'').trim().toLowerCase();if(q)list=list.filter(x=>(x.creator+x.product+x.id).toLowerCase().includes(q))
 const pg=pkPaged(TT,list)
 return title('合作邀约','达人合作邀约状态：待回复 / 已接受 / 已拒绝 / 已取消 · 邀约详情与取消确认')+
  ttTabs([['','全部'],['待回复','待回复'],['已接受','已接受'],['已拒绝','已拒绝'],['已取消','已取消']].map(([v,l])=>[v,l,v?all.filter(x=>x.status===v).length:all.length]),st)+
  ttTools(pkSearch(TT,'搜索达人 / 商品 / 邀约 ID'))+
  pkCard('',pkTable(['邀约 ID','达人','商品','店铺','佣金率','寄样','发起日期','状态','操作'],pg.rows.map(x=>[esc(x.id),`<b>${esc(x.creator)}</b>`,esc(x.product),ttShopCell(x.shop),x.rate+'%',pkBadge(x.sample),esc(x.date),pkBadge(x.status),ttActCol(ttDetailBtn('invite',x.id,'详情'),x.status==='待回复'?ttBtn('inviteCancel','取消邀约',x.id):'')]),'暂无邀约')+pkPager(TT,pg))
}
// —— 样品管理 ——
function ttSamples(sc){
 const s=ttS(),all=ttInScopeList(tiktokDb.samples),st=s.f.st||''
 let list=all.filter(x=>!st||x.status===st)
 const q=(s.q||'').trim().toLowerCase();if(q)list=list.filter(x=>(x.creator+x.product+x.tracking+x.id).toLowerCase().includes(q))
 const pg=pkPaged(TT,list)
 return title('样品管理','达人寄样状态：待寄出 / 已寄出 / 已签收 / 异常 · 登记运单、确认签收、异常登记')+
  ttKpi([['样品总数',all.length],['待寄出',all.filter(x=>x.status==='待寄出').length],['已寄出',all.filter(x=>x.status==='已寄出').length],['已签收',all.filter(x=>x.status==='已签收').length],['异常',all.filter(x=>x.status==='异常').length]])+
  ttTabs([['','全部'],['待寄出','待寄出'],['已寄出','已寄出'],['已签收','已签收'],['异常','异常']].map(([v,l])=>[v,l,v?all.filter(x=>x.status===v).length:all.length]),st)+
  ttTools(pkSearch(TT,'搜索达人 / 商品 / 运单号'))+
  pkCard('',pkTable(['样品 ID','达人','商品','店铺','承运商','运单号','状态','寄出日期','操作'],pg.rows.map(x=>[esc(x.id),`<b>${esc(x.creator)}</b>`,esc(x.product),ttShopCell(x.shop),esc(x.carrier||'—'),esc(x.tracking||'—'),pkBadge(x.status),esc(x.date),ttActCol(ttDetailBtn('sample',x.id,'详情'),x.status==='待寄出'?ttBtn('sampleShip','登记运单',x.id):x.status==='已寄出'?ttBtn('sampleSign','确认签收',x.id):x.status==='异常'?ttBtn('sampleFix','登记异常跟进',x.id):'')]),'暂无样品')+pkPager(TT,pg))
}
// —— 佣金计划 ——
function ttPlans(sc){
 const s=ttS(),all=ttInScopeList(tiktokDb.plans),tab=['通用','商品'].includes(s.tab)?s.tab:'通用',st=s.f.st||''
 const base=all.filter(x=>(x.type||'通用')===tab),list=base.filter(x=>!st||x.status===st),pg=pkPaged(TT,list)
 return title('佣金计划','TikTok 达人佣金计划：通用计划 / 商品计划 · 新建、编辑、结束计划')+
  ttKpi([['计划总数',all.length],['进行中',all.filter(x=>x.status==='进行中').length],['平均佣金率',(all.reduce((a,x)=>a+x.rate,0)/(all.length||1)).toFixed(1)+'%'],['参与达人',all.reduce((a,x)=>a+(x.creators||0),0)]])+
  ttTabs([['通用','通用计划',all.filter(x=>(x.type||'通用')==='通用').length],['商品','商品计划',all.filter(x=>x.type==='商品').length]],tab)+
  ttTools(pkChips(TT,'st',[['','全部'],['进行中','进行中'],['已结束','已结束']],st)+pkSearch(TT,'搜索计划 / 店铺')+ttBtn('planNew','新建佣金计划','','primary'))+
  pkCard('',pkTable(['计划 ID','计划名称','店铺','类型','佣金率','商品范围','周期','参与达人','状态','操作'],pg.rows.map(x=>[esc(x.id),`<b>${esc(x.name)}</b>`,ttShopCell(x.shop),pkTag(x.type,x.type==='通用'?'info':'warn'),x.rate+'%',esc(x.scope)+' · '+esc(x.goods||'—'),esc(x.from)+' ~ '+esc(x.to),pkNum(x.creators||0),pkBadge(x.status),ttActCol(ttDetailBtn('plan',x.id,'详情'),x.status==='进行中'?ttBtn('planEdit','编辑',x.id):'',x.status==='进行中'?ttBtn('planEnd','结束计划',x.id):'')]),'该分类下暂无计划')+pkPager(TT,pg))
}
function ttPlanDetail(x){
 const ps=tiktokDb.products.filter(p=>p.shop===x.shop).slice(0,5)
 const cs=tiktokDb.creators.slice(0,4)
 modal('佣金计划详情 · '+esc(x.id),pkKv([
  ['计划',esc(x.name)],['店铺',ttShopCell(x.shop)],['类型',esc(x.type)],['佣金率',x.rate+'%'],['商品范围',esc(x.scope)+' · '+esc(x.goods||'—')],['周期',esc(x.from)+' ~ '+esc(x.to)],['参与达人',pkNum(x.creators||0)],['状态',pkBadge(x.status)]
 ])+`<h4>合作商品状态</h4>`+pkTable(['商品','类目','价格','佣金率','合作状态'],ps.map((p,i)=>[esc(p.name),esc(p.cat),ttMoney(p.price),x.rate+'%',pkTag(i%4===3?'已暂停':'进行中',i%4===3?'warn':'ok')]),'暂无合作商品')+
 `<h4>达人清单（最近邀约）</h4>`+pkTable(['达人','类目','粉丝','佣金率','合作状态'],cs.map((c,i)=>[esc(c.name),esc(c.cat),esc(c.fans),x.rate+'%',pkBadge(c.status)]),'暂无达人'),true)
}
// —— 达人结算 ——
function ttCreatorSettles(sc){
 const s=ttS(),all=ttInScopeList(tiktokDb.cSettles),st=s.f.st||''
 let list=all.filter(x=>!st||x.status===st)
 const q=(s.q||'').trim().toLowerCase();if(q)list=list.filter(x=>(x.creator+x.id).toLowerCase().includes(q))
 const pg=pkPaged(TT,list)
 const wait=pkSum(all.filter(x=>x.status==='待结算'),x=>x.amount),done=pkSum(all.filter(x=>x.status==='已结算'),x=>x.amount)
 return title('达人结算','达人佣金结算：待结算 / 已结算 / 异常 · 确认结算与异常核对（金额 = 带货 GMV × 佣金率）')+
  ttKpi([['待结算金额',ttMoney(wait)],['已结算金额',ttMoney(done)],['佣金合计',ttMoney(pkSum(all,x=>x.amount))],['异常笔数',all.filter(x=>x.status==='异常').length]])+
  ttTabs([['','全部'],['待结算','待结算'],['已结算','已结算'],['异常','异常']].map(([v,l])=>[v,l,v?all.filter(x=>x.status===v).length:all.length]),st)+
  ttTools(pkSearch(TT,'搜索达人 / 结算 ID'))+
  pkCard('',pkTable(['结算 ID','达人','店铺','带货 GMV','佣金率','佣金金额','关联订单','结算日期','状态','操作'],pg.rows.map(x=>[esc(x.id),`<b>${esc(x.creator)}</b>`,ttShopCell(x.shop),ttMoney(x.gmv),x.rate+'%',ttMoney(x.amount),esc(x.orderId||'—'),esc(x.date),pkBadge(x.status),ttActCol(ttDetailBtn('cs',x.id,'明细'),x.status==='待结算'?ttBtn('csConfirm','确认结算',x.id):x.status==='异常'?ttBtn('csRecheck','重新核对',x.id):'')]),'暂无结算记录')+pkPager(TT,pg))
}
// —— 写操作 ——
Object.assign(TTD,{
 creatorInvite(d){
  const c=ttFind(tiktokDb.creators,d.key);if(!c)return notify('达人不存在')
  if(c.status!=='可邀约')return notify('该达人当前状态为「'+c.status+'」，不可发起邀约')
  if(!ttScoped().length)return notify('当前范围没有已授权店铺')
  const ps=ttScoped().flatMap(sh=>tiktokDb.products.filter(p=>p.shop===sh.i&&p.status==='在售').map(p=>[p.id,`${ttShop(sh.i).short} · ${p.name}`]))
  if(!ps.length)return notify('没有在售商品可邀约')
  modal('发起邀约 · '+esc(c.name),`<div class="pkRow">${ttShopSel('ttIShop')}${ttSelF('ttIProd','邀约商品',ps)}</div>
   <div class="pkRow">${ttInput('ttIRate','佣金率 (%)','',c.commission,'number')}${ttSelF('ttISample','是否寄样',[['是','寄样'],['否','不寄样']])}</div>
   <p class="hintTxt">${esc(c.name)} · ${esc(c.cat)} · 粉丝 ${esc(c.fans)}；邀约提交后进入「合作邀约」待回复。</p>`+ttActs(ttBtn('creatorInviteDo','提交邀约','','primary')),true)
  ttS().editKey=c.id
 },
 creatorInviteDo(){
  const c=ttFind(tiktokDb.creators,ttS().editKey);if(!c)return;if(c.status!=='可邀约')return notify('该达人当前状态为「'+c.status+'」，不可发起邀约')
  const shop=+ttVal('ttIShop'),pid=ttVal('ttIProd'),rate=ttNum('ttIRate'),sample=ttVal('ttISample')
  if(!ttIn(shop))return notify('请选择授权范围内的店铺')
  if(!(rate>0&&rate<=50))return notify('佣金率应在 0–50% 之间')
  const p=ttFind(tiktokDb.products,pid);if(!p)return notify('邀约商品不存在')
  tiktokDb.invites.unshift({id:'TTI-'+(++tiktokDb.seq.invite),creatorId:c.id,creator:c.name,product:p.name,productId:p.id,shop,rate,status:'待回复',sample:sample==='是'?'待寄出':'—',date:pkDay(0),note:''})
  if(sample==='是')tiktokDb.samples.unshift({id:'TTS-'+(++tiktokDb.seq.sample),creator:c.name,product:p.name,shop,carrier:'',tracking:'',status:'待寄出',date:pkDay(0),note:''})
  c.status='已邀约';ttSave();dialog.close();notify('已向 '+c.name+' 发起邀约'+(sample==='是'?'，并生成待寄出样品':''));render()
 },
 inviteCancel(d){
  const x=ttFind(tiktokDb.invites,d.key);if(!x||!ttIn(x.shop))return notify('邀约不存在或不在授权范围')
  if(x.status!=='待回复')return notify('只有待回复的邀约可以取消')
  modal('取消邀约 · '+esc(x.id),`<p>取消后达人 ${esc(x.creator)} 的邀约将标记为「已取消」，达人侧不可恢复。</p>`+ttActs(ttBtn('inviteCancelDo','确认取消','','primary')),false)
  ttS().editKey=x.id
 },
 inviteCancelDo(){
  const x=ttFind(tiktokDb.invites,ttS().editKey);if(!x||!ttIn(x.shop))return notify('邀约不存在或不在授权范围')
  if(x.status!=='待回复')return notify('只有待回复的邀约可以取消')
  x.status='已取消'
  const c=tiktokDb.creators.find(k=>k.id===x.creatorId);if(c&&c.status==='已邀约')c.status='可邀约'
  ttSave();dialog.close();notify('已取消邀约 '+x.id);render()
 },
 sampleShip(d){
  const x=ttFind(tiktokDb.samples,d.key);if(!x||!ttIn(x.shop))return notify('样品不存在或不在授权范围')
  if(x.status!=='待寄出')return notify('只有待寄出的样品可以登记运单')
  modal('登记运单 · '+esc(x.id),`<div class="pkRow">${ttSelF('ttSCarrier','承运商',ttCarriers.map(c=>[c[0],c[0]+' · '+c[1]]))}${ttInput('ttSTrack','运单号','例如：SF7123456')}</div>`+ttActs(ttBtn('sampleShipDo','确认寄出','','primary')),true)
  ttS().editKey=x.id
 },
 sampleShipDo(){
  const x=ttFind(tiktokDb.samples,ttS().editKey);if(!x||!ttIn(x.shop))return notify('样品不存在或不在授权范围')
  if(x.status!=='待寄出')return notify('只有待寄出的样品可以登记运单')
  const carrier=ttVal('ttSCarrier'),tracking=ttVal('ttSTrack')
  if(!carrier)return notify('请选择承运商');if(tracking.length<6)return notify('运单号至少 6 位')
  x.carrier=carrier;x.tracking=tracking;x.status='已寄出';x.date=pkDay(0);ttSave();dialog.close();notify('已登记运单 '+tracking+'，样品标记为已寄出');render()
 },
 sampleSign(d){
  const x=ttFind(tiktokDb.samples,d.key);if(!x||!ttIn(x.shop))return notify('样品不存在或不在授权范围')
  if(x.status!=='已寄出')return notify('只有已寄出的样品可以确认签收')
  x.status='已签收';x.note='';ttSave();notify('已确认签收 '+x.id);render()
 },
 sampleFix(d){
  const x=ttFind(tiktokDb.samples,d.key);if(!x||!ttIn(x.shop))return notify('样品不存在或不在授权范围')
  if(x.status!=='异常')return notify('只有异常样品需要跟进')
  modal('异常跟进 · '+esc(x.id),`<p>${esc(x.note||'承运商显示异常')}</p><p class="hintTxt">确认已签收后恢复为「已签收」；仍异常则保留异常状态并补充跟进说明。</p>`+ttActs(ttBtn('sampleFixDo','确认已签收','','primary')),false)
  ttS().editKey=x.id
 },
 sampleFixDo(){
  const x=ttFind(tiktokDb.samples,ttS().editKey);if(!x||!ttIn(x.shop))return notify('样品不存在或不在授权范围')
  if(x.status!=='异常')return notify('只有异常样品可以跟进')
  x.status='已签收';x.note='已人工核实签收';ttSave();dialog.close();notify('样品 '+x.id+' 已恢复正常');render()
 },
 planNew(){
  if(!ttScoped().length)return notify('当前范围没有已授权店铺')
  const tab=['通用','商品'].includes(ttS().tab)?ttS().tab:'通用'
  modal('新建佣金计划',`<div class="pkRow">${ttShopSel('ttPLShop')}${ttInput('ttPLName','计划名称','例如：圣诞礼遇带货计划')}</div>
   <div class="pkRow">${ttSelF('ttPLType','计划类型',['通用','商品'],tab)}${ttInput('ttPLRate','佣金率 (%)','10','','number')}</div>
   <div class="pkRow">${ttSelF('ttPLScope','商品范围',['全部商品','指定商品'])}${ttInput('ttPLGoods','商品数 / 范围说明','例如：6 款')}</div>
   <div class="pkRow">${ttInput('ttPLFrom','开始日期 (MM-DD)',pkDay(0))}${ttInput('ttPLTo','结束日期 (MM-DD)',pkDay(14))}</div>`+ttActs(ttBtn('planNewDo','创建计划','','primary')),true)
 },
 planNewDo(){
  const shop=+ttVal('ttPLShop'),name=ttVal('ttPLName'),type=ttVal('ttPLType')||'通用',rate=ttNum('ttPLRate'),scope=ttVal('ttPLScope'),goods=ttVal('ttPLGoods'),from=ttVal('ttPLFrom'),to=ttVal('ttPLTo')
  if(!ttIn(shop))return notify('请选择授权范围内的店铺')
  if(!name)return notify('请填写计划名称')
  if(!(rate>0&&rate<=50))return notify('佣金率应在 0–50% 之间')
  if(!/^\d{2}-\d{2}$/.test(from)||!/^\d{2}-\d{2}$/.test(to))return notify('起止日期格式应为 MM-DD')
  if(to<from)return notify('结束日期不能早于开始日期')
  tiktokDb.plans.unshift({id:'TTCP-'+(++tiktokDb.seq.plan),shop,name,type,rate,scope:type==='通用'?'全部商品':scope,goods:type==='通用'?'全店':(goods||'指定商品'),from,to,status:'进行中',creators:0})
  ttSave();dialog.close();notify('已创建佣金计划：'+name);render()
 },
 planEdit(d){
  const x=ttFind(tiktokDb.plans,d.key);if(!x||!ttIn(x.shop))return notify('计划不存在或不在授权范围')
  if(x.status!=='进行中')return notify('已结束的计划不可编辑')
  modal('编辑佣金计划 · '+esc(x.id),`<div class="pkRow">${ttInput('ttPE1','计划名称','',x.name)}${ttInput('ttPE2','佣金率 (%)','',x.rate,'number')}</div><div class="pkRow">${ttInput('ttPE3','商品范围说明','',x.goods)}${ttInput('ttPE4','结束日期 (MM-DD)','',x.to)}</div>`+ttActs(ttBtn('planEditDo','保存','','primary')),true)
  ttS().editKey=x.id
 },
 planEditDo(){
  const x=ttFind(tiktokDb.plans,ttS().editKey);if(!x||!ttIn(x.shop))return notify('计划不存在或不在授权范围')
  if(x.status!=='进行中')return notify('已结束的计划不可编辑')
  const name=ttVal('ttPE1'),rate=ttNum('ttPE2'),goods=ttVal('ttPE3'),to=ttVal('ttPE4')
  if(!name)return notify('计划名称不能为空');if(!(rate>0&&rate<=50))return notify('佣金率应在 0–50% 之间');if(!/^\d{2}-\d{2}$/.test(to))return notify('结束日期格式应为 MM-DD')
  x.name=name;x.rate=rate;x.goods=goods||x.goods;x.to=to;ttSave();dialog.close();notify('已保存佣金计划 '+x.id);render()
 },
 planEnd(d){
  const x=ttFind(tiktokDb.plans,d.key);if(!x||!ttIn(x.shop))return notify('计划不存在或不在授权范围')
  if(x.status!=='进行中')return notify('只有进行中的计划可以结束')
  modal('结束计划 · '+esc(x.id),`<p>结束后达人不再获得该计划的佣金，已有待结算佣金不受影响。</p>`+ttActs(ttBtn('planEndDo','确认结束','','primary')),false)
  ttS().editKey=x.id
 },
 planEndDo(){
  const x=ttFind(tiktokDb.plans,ttS().editKey);if(!x||!ttIn(x.shop))return notify('计划不存在或不在授权范围')
  if(x.status!=='进行中')return notify('只有进行中的计划可以结束')
  x.status='已结束';ttSave();dialog.close();notify('已结束佣金计划 '+x.id);render()
 },
 csConfirm(d){
  const x=ttFind(tiktokDb.cSettles,d.key);if(!x||!ttIn(x.shop))return notify('结算记录不存在或不在授权范围')
  if(x.status!=='待结算')return notify('只有待结算记录可以确认结算')
  const amt=Math.round(x.gmv*x.rate)/100
  if(Math.abs(amt-x.amount)>0.01)return notify('佣金金额与带货 GMV × 佣金率不一致，请先核对')
  x.status='已结算';x.date=pkDay(0);ttSave();notify('已确认结算 '+x.id+'：'+ttMoney(x.amount));render()
 },
 csRecheck(d){
  const x=ttFind(tiktokDb.cSettles,d.key);if(!x||!ttIn(x.shop))return notify('结算记录不存在或不在授权范围')
  if(x.status!=='异常')return notify('只有异常记录可以重新核对')
  modal('重新核对 · '+esc(x.id),`<p>${esc(x.note||'结算异常')}</p><p class="hintTxt">提交后按当前带货 GMV 重新计算佣金金额，回到待结算队列。</p>`+ttActs(ttBtn('csRecheckDo','重新核对','','primary')),false)
  ttS().editKey=x.id
 },
 csRecheckDo(){
  const x=ttFind(tiktokDb.cSettles,ttS().editKey);if(!x||!ttIn(x.shop))return notify('结算记录不存在或不在授权范围')
  if(x.status!=='异常')return notify('只有异常记录可以重新核对')
  x.amount=Math.round(x.gmv*x.rate)/100;x.status='待结算';x.note='已重新核对，待确认结算';ttSave();dialog.close();notify('已重新核对 '+x.id+'，回到待结算');render()
 }
})