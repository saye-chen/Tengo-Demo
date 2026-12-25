// TikTok Shop · 广告投放：单页七页签（广告概览 / 广告计划 / 广告组 / 广告素材 / 广告规则 / 效果报表 / 账户与同步）
// 下钻：广告计划 → 广告组 → 广告素材；花费 / 成交 / ROAS 为 7 天口径，与经营看板同源（data.js ttAdAgg）。
function ttAds(sc){
 const s=ttS(),tab=['广告概览','广告计划','广告组','广告素材','广告规则','效果报表','账户与同步'].includes(s.tab)?s.tab:'广告概览'
 const ad=ttAdAgg(sc),camp=ad.list,gs=ttInScopeList(tiktokDb.adGroups),ms=ttInScopeList(tiktokDb.adMaterials)
 const head=title('广告投放','TikTok Ads · 广告账户 → 广告计划 → 广告组 → 广告素材 · 7 天口径与经营看板同源')+
  ttTabs([['广告概览','广告概览'],['广告计划','广告计划',camp.length],['广告组','广告组',gs.length],['广告素材','广告素材',ms.length],['广告规则','广告规则',tiktokDb.adRules.length],['效果报表','效果报表'],['账户与同步','账户与同步']],tab)
 if(tab==='广告概览'){
  const trend=pkDays(7).map((d,i)=>[d.slice(3),pkSum(camp,c=>c.daily?.[i]||0)])
  const top=camp.slice().sort((a,b)=>b.spend7-a.spend7).slice(0,5)
  const rules=tiktokDb.adRules.filter(r=>r.status==='启用').length
  return head+ttKpi([['7 天花费',ttMoney(ad.spend)],['广告成交',ttMoney(ad.gmv)],['ROAS',ad.roas.toFixed(2),'广告成交 / 花费'],['展示',pkNum(ad.im)],['点击',pkNum(ad.cl)],['CTR',ttPct1(ad.ctr),'点击 / 展示'],['CPC',ttMoney(ad.cpc),'花费 / 点击'],['运行中计划',camp.filter(c=>c.status==='运行中').length],`启用规则 ${rules} 条`])+
   `<div class="pkGrid2"><article class="card"><h3>近 7 天花费趋势</h3>${pkChart(trend)}</article><article class="card"><h3>花费 TOP 5 计划</h3>${pkTable(['计划','状态','花费','ROAS'],top.map(c=>[esc(c.name),pkBadge(c.status),ttMoney(c.spend7),c.roas.toFixed(2)]),'暂无计划')}</article></div>`+
   pkCard('异常提醒',pkTable(['计划','店铺','问题','处理'],camp.filter(c=>c.status==='运行中'&&c.roas<1.5).map(c=>[`<b>${esc(c.name)}</b>`,ttShopCell(c.shop),`ROAS ${c.roas.toFixed(2)} 低于 1.5 警戒线`,link('tiktok/广告投放','去处理')]).concat(ms.filter(m=>m.audit==='审核拒绝').map(m=>[`<b>${esc(m.name)}</b>`,ttShopCell(m.shop),'素材审核拒绝：'+esc(m.rejectReason),link('tiktok/广告投放','去处理')])),'当前没有异常提醒'))
 }
 if(tab==='广告计划'){
  const st=s.f.st||''
  let list=camp.filter(c=>!st||c.status===st);if(s.f.type)list=list.filter(c=>c.type===s.f.type)
  const q=(s.q||'').trim().toLowerCase();if(q)list=list.filter(c=>(c.name+c.id).toLowerCase().includes(q))
  const pg=pkPaged(TT,list)
  return head+ttTools(pkChips(TT,'st',[['','全部'],['运行中','运行中'],['已暂停','已暂停'],['已结束','已结束']],st)+pkSel(TT,'type',[['','全部类型'],['短视频推广','短视频推广'],['直播推广','直播推广'],['商品广告','商品广告']],s.f.type||'')+pkSearch(TT,'搜索计划名称 / 计划 ID')+ttBtn('adNew','新建计划','','primary'))+
   pkCard('',pkTable(['计划 ID','计划名称','店铺','类型','状态','日预算','总预算','7 天花费','7 天成交','ROAS','操作'],pg.rows.map(c=>[esc(c.id),`<b>${esc(c.name)}</b>`,ttShopCell(c.shop),esc(c.type),pkBadge(c.status),ttMoney(c.budget),ttMoney(c.totalBudget),ttMoney(c.spend7),ttMoney(c.gmv7),c.roas?c.roas.toFixed(2):'—',ttActCol(ttDetailBtn('ad',c.id,'详情'),c.status!=='已结束'?ttBtn('adEdit','编辑',c.id):'',c.status==='运行中'?ttBtn('adPause','暂停',c.id):c.status==='已暂停'?ttBtn('adResume','恢复',c.id):'')]),'该筛选下暂无广告计划')+pkPager(TT,pg))
 }
 if(tab==='广告组'){
  const st=s.f.st||''
  let list=gs.filter(g=>!st||g.status===st);if(s.f.cid)list=list.filter(g=>g.cid===s.f.cid)
  const q=(s.q||'').trim().toLowerCase();if(q)list=list.filter(g=>(g.name+g.id).toLowerCase().includes(q))
  const pg=pkPaged(TT,list)
  return head+ttTools(pkChips(TT,'st',[['','全部'],['运行中','运行中'],['已暂停','已暂停'],['已结束','已结束']],st)+pkSel(TT,'cid',[['','全部计划'],...camp.map(c=>[c.id,c.name])],s.f.cid||'')+pkSearch(TT,'搜索广告组 / 广告组 ID'))+
   pkCard('',pkTable(['广告组 ID','广告组名称','所属计划','店铺','状态','出价','日预算','7 天花费','7 天成交','ROAS','操作'],pg.rows.map(g=>[esc(g.id),`<b>${esc(g.name)}</b>`,esc(g.cname),ttShopCell(g.shop),pkBadge(g.status),ttMoney(g.bid),ttMoney(g.budget),ttMoney(g.spend7),ttMoney(g.gmv7),g.spend7?(g.gmv7/g.spend7).toFixed(2):'—',ttActCol(ttDetailBtn('adg',g.id,'详情'),g.status!=='已结束'?ttBtn('adgEdit','编辑',g.id):'',g.status==='运行中'?ttBtn('adgPause','暂停',g.id):g.status==='已暂停'?ttBtn('adgResume','恢复',g.id):'')]),'该筛选下暂无广告组')+pkPager(TT,pg))
 }
 if(tab==='广告素材'){
  const st=s.f.st||''
  let list=ms.filter(m=>!st||m.audit===st)
  const q=(s.q||'').trim().toLowerCase();if(q)list=list.filter(m=>(m.name+m.id+m.gid).toLowerCase().includes(q))
  const pg=pkPaged(TT,list)
  return head+ttTools(pkChips(TT,'st',[['','全部'],['审核通过','审核通过'],['审核中','审核中'],['审核拒绝','审核拒绝']],st)+pkSearch(TT,'搜索素材名称 / 广告组')+ttBtn('admNew','上传广告素材','','primary'))+
   pkCard('',pkTable(['素材 ID','素材名称','类型','所属广告组','店铺','审核状态','7 天花费','7 天成交','播放','操作'],pg.rows.map(m=>[esc(m.id),`<b>${esc(m.name)}</b>${m.rejectReason?`<small class="pkSub" style="color:#c2372b">${esc(m.rejectReason)}</small>`:''}`,pkTag(m.kind,m.kind==='视频'?'bad':'info'),esc(m.gid),ttShopCell(m.shop),pkBadge(m.audit),ttMoney(m.spend7),ttMoney(m.gmv7),pkNum(m.plays),ttActCol(ttDetailBtn('adm',m.id,'详情'),m.audit==='审核拒绝'?ttBtn('admResubmit','重新提交审核',m.id):'')]),'该筛选下暂无素材')+pkPager(TT,pg))
 }
 if(tab==='广告规则'){
  const list=tiktokDb.adRules,logs=tiktokDb.adLogs.slice().sort((a,b)=>a.at<b.at?1:-1).slice(0,6)
  return head+ttKpi([['规则总数',list.length],['启用',list.filter(r=>r.status==='启用').length],['停用',list.filter(r=>r.status==='停用').length],['累计命中',list.reduce((a,r)=>a+(r.hits||0),0)]])+
   ttTools(`<span class="muted">规则命中后自动改状态 / 预算，并写入执行记录；与 AI 自动化对同一对象当日互斥。</span>`+ttBtn('adRuleNew','新建规则','','primary'))+
   pkCard('',pkTable(['规则 ID','规则名称','触发条件','动作','状态','最近执行','命中次数','操作'],list.map(r=>[esc(r.id),`<b>${esc(r.name)}</b>`,`${esc(r.metric)} ${esc(r.op)} ${r.metric==='CTR'?(r.threshold*100).toFixed(1)+'%':r.metric==='ROAS'?(+r.threshold).toFixed(1):ttMoney(r.threshold)}，持续 ${r.days} 天`,pkTag(r.action,r.action==='暂停计划'?'bad':r.action==='仅提醒'?'info':'warn'),pkBadge(r.status),esc(r.lastRun),pkNum(r.hits||0),ttActCol(ttBtn('adRuleRun','立即执行',r.id),ttBtn('adRuleToggle',r.status==='启用'?'停用':'启用',r.id))]),'暂无规则'))+
   pkCard('规则执行记录',pkTable(['时间','对象','变更字段','变更前','变更后','执行人'],logs.map(l=>[esc(l.at),`<b>${esc(l.objName)}</b><small class="pkSub">${esc(l.obj)}</small>`,esc(l.field),esc(l.from),esc(l.to),esc(l.by)]),'暂无执行记录'))
 }
 if(tab==='效果报表'){
  const sub=['账户','计划','组','素材','日期'].includes(s.sub)?s.sub:'账户'
  const body=()=>{
   if(sub==='账户'){
    const rows=ttScoped().map(sh=>{const a=ttAdAgg(new Set([sh.i]));return [`<b>${esc(sh.short)}</b>`,ttMoney(a.spend),ttMoney(a.gmv),a.roas.toFixed(2),pkNum(a.im),pkNum(a.cl),ttPct1(a.ctr),ttMoney(a.cpc)]})
    const pg=pkPaged(TT,rows)
    return pkCard('',pkTable(['店铺','7 天花费','广告成交','ROAS','展示','点击','CTR','CPC'],pg.rows,'暂无账户数据')+pkPager(TT,pg))
   }
   if(sub==='计划'){const pg=pkPaged(TT,camp.map(c=>({id:c.id,name:c.name,shop:c.shop,spend:c.spend7,gmv:c.gmv7,im:c.impressions,cl:c.clicks})));return pkCard('',pkTable(['计划','店铺','花费','成交','ROAS','展示','点击','CTR'],pg.rows.map(r=>[esc(r.name),ttShopCell(r.shop),ttMoney(r.spend),ttMoney(r.gmv),r.spend?(r.gmv/r.spend).toFixed(2):'—',pkNum(r.im),pkNum(r.cl),ttPct1(r.im?r.cl/r.im:0)]),'暂无计划')+pkPager(TT,pg))}
   if(sub==='组'){const pg=pkPaged(TT,gs);return pkCard('',pkTable(['广告组','所属计划','花费','成交','ROAS','展示','点击','CTR'],pg.rows.map(g=>[esc(g.name),esc(g.cname),ttMoney(g.spend7),ttMoney(g.gmv7),g.spend7?(g.gmv7/g.spend7).toFixed(2):'—',pkNum(g.impressions),pkNum(g.clicks),ttPct1(g.impressions?g.clicks/g.impressions:0)]),'暂无广告组')+pkPager(TT,pg))}
   if(sub==='素材'){const pg=pkPaged(TT,ms);return pkCard('',pkTable(['素材','所属广告组','类型','审核','花费','成交','播放','点击'],pg.rows.map(m=>[esc(m.name),esc(m.gid),esc(m.kind),pkBadge(m.audit),ttMoney(m.spend7),ttMoney(m.gmv7),pkNum(m.plays),pkNum(m.clicks)]),'暂无素材')+pkPager(TT,pg))}
   const rows=pkDays(7).map((d,i)=>({id:d,date:d,spend:pkSum(camp,c=>c.daily?.[i]||0),gmv:pkSum(camp,c=>(c.daily?.[i]||0)*(c.roas||0))}))
   return pkCard('近 7 天花费趋势',pkChart(rows.map(r=>[r.date.slice(3),r.spend])))+pkCard('',pkTable(['日期','花费','成交','ROAS'],rows.slice().reverse().map(r=>[esc(r.date),ttMoney(r.spend),ttMoney(r.gmv),r.spend?(r.gmv/r.spend).toFixed(2):'—']),'暂无数据'))
  }
  return head+ttSubs([['账户','账户'],['计划','计划'],['组','广告组'],['素材','素材'],['日期','日期']],sub)+body()
 }
 // 账户与同步
 const st=s.f.st||''
 let jobs=tiktokDb.syncJobs.filter(j=>ttIn(j.shop)).filter(j=>!st||j.status===st)
 const pg=pkPaged(TT,jobs)
 return head+pkCard('广告账户',pkTable(['店铺','广告账户 ID','连接状态','账户余额','账户状态'],ttScoped().map(sh=>{const a=ttAdAgg(new Set([sh.i])),bal=Math.round(a.spend*0.6+80);return [`<b>${esc(sh.short)}</b>`,esc('TTADC-'+sh.shopId),pkTag('已连接','ok'),ttMoney(bal),bal<100?pkTag('余额不足','bad'):pkTag('正常','ok')]}),'当前范围暂无广告账户'))+
  ttTools(pkChips(TT,'st',[['','全部状态'],['成功','成功'],['失败','失败'],['处理中','处理中']],st)+`<button class="primary" data-act="pfDo" data-p="${TT}" data-k="adSync">立即同步</button>`)+
  pkCard('同步记录',pkTable(['同步 ID','类型','店铺','状态','同步时间','同步条数','耗时','说明'],pg.rows.map(j=>[esc(j.id),pkTag(j.type,j.type==='广告同步'?'bad':'info'),ttShopCell(j.shop),pkBadge(j.status),esc(j.at),pkNum(j.rows),esc(j.duration||'—'),esc(j.note||'—')]),'暂无同步记录')+pkPager(TT,pg))+
  pkCard('状态变更记录',pkTable(['时间','对象','字段','变更前','变更后','操作人'],tiktokDb.adLogs.slice().sort((a,b)=>a.at<b.at?1:-1).map(l=>[esc(l.at),`<b>${esc(l.objName)}</b><small class="pkSub">${esc(l.obj)}</small>`,esc(l.field),esc(l.from),esc(l.to),esc(l.by)]),'暂无状态变更记录'))
}
// 记录一条广告对象变更
function ttAdLog(obj,name,field,from,to,by){
 tiktokDb.adLogs.unshift({id:'TTAL-'+(++tiktokDb.seq.al),obj,objName:name,field,from,to,by:by||ttProdNow(),at:pkDay(0)+' 现在'})
}
function ttAdDetail(c){
 const gs=tiktokDb.adGroups.filter(g=>g.cid===c.id),logs=tiktokDb.adLogs.filter(l=>l.obj===c.id).slice(0,6)
 modal('广告计划详情 · '+esc(c.id),pkKv([
  ['计划',esc(c.name)],['店铺',ttShopCell(c.shop)],['类型',esc(c.type)],['状态',pkBadge(c.status)],['日预算',ttMoney(c.budget)],['总预算',ttMoney(c.totalBudget)],['7 天花费 / 成交',`${ttMoney(c.spend7)} / ${ttMoney(c.gmv7)}`],['ROAS',c.roas?c.roas.toFixed(2):'—'],['展示 / 点击 / CTR',`${pkNum(c.impressions)} / ${pkNum(c.clicks)} / ${ttPct1(c.impressions?c.clicks/c.impressions:0)}`]
 ])+`<h4>广告组（${gs.length}）</h4>`+pkTable(['广告组','状态','出价','日预算','7 天花费','ROAS','操作'],gs.map(g=>[`<b>${esc(g.name)}</b>`,pkBadge(g.status),ttMoney(g.bid),ttMoney(g.budget),ttMoney(g.spend7),g.spend7?(g.gmv7/g.spend7).toFixed(2):'—',ttDetailBtn('adg',g.id,'下钻')]),'暂无广告组')+
 `<h4>状态变更记录</h4>`+(logs.length?pkTable(['时间','字段','变更前','变更后','操作人'],logs.map(l=>[esc(l.at),esc(l.field),esc(l.from),esc(l.to),esc(l.by)]),''):'<p class="muted">暂无变更记录。</p>')+
 ttActs(c.status!=='已结束'?ttBtn('adBudget','调整预算',c.id,'primary'):'',c.status==='运行中'?ttBtn('adPause','暂停',c.id):c.status==='已暂停'?ttBtn('adResume','恢复',c.id):'',true))
}
function ttAdgDetail(g){
 const ms=tiktokDb.adMaterials.filter(m=>m.gid===g.id)
 modal('广告组详情 · '+esc(g.id),pkKv([
  ['广告组',esc(g.name)],['所属计划',esc(g.cname)],['店铺',ttShopCell(g.shop)],['状态',pkBadge(g.status)],['定向',esc(g.audience)],['版位',esc(g.placement)],['出价',ttMoney(g.bid)],['日预算',ttMoney(g.budget)],['7 天花费 / 成交',`${ttMoney(g.spend7)} / ${ttMoney(g.gmv7)}`],['ROAS',g.spend7?(g.gmv7/g.spend7).toFixed(2):'—']
 ])+`<h4>广告素材（${ms.length}）</h4>`+pkTable(['素材','类型','审核状态','7 天花费','操作'],ms.map(m=>[`<b>${esc(m.name)}</b>`,esc(m.kind),pkBadge(m.audit),ttMoney(m.spend7),ttDetailBtn('adm',m.id,'素材详情')]),'暂无素材'),true)
}
// —— 写操作 ——
Object.assign(TTD,{
 adNew(){
  if(!ttScoped().length)return notify('当前范围没有已授权店铺')
  modal('新建广告计划',`<div class="pkRow">${ttShopSel('ttADShop')}${ttInput('ttADName','计划名称','例如：圣诞短视频起量')}</div>
   <div class="pkRow">${ttSelF('ttADType','推广类型',['短视频推广','直播推广','商品广告'])}${ttInput('ttADBudget','日预算 (USD)','50','','number')}${ttInput('ttADTotal','总预算 (USD)','500','','number')}</div>`+ttActs(ttBtn('adNewDo','创建计划','','primary')),true)
 },
 adNewDo(){
  const shop=+ttVal('ttADShop'),name=ttVal('ttADName'),type=ttVal('ttADType'),budget=ttNum('ttADBudget'),total=ttNum('ttADTotal')
  if(!ttIn(shop))return notify('请选择授权范围内的店铺')
  if(!name)return notify('请填写计划名称')
  if(!(budget>0))return notify('日预算必须大于 0');if(!(total>=budget))return notify('总预算不能小于日预算')
  const id='TTAD-'+(++tiktokDb.seq.ad)
  tiktokDb.campaigns.unshift({id,shop,name,type,status:'运行中',budget:Math.round(budget),totalBudget:Math.round(total),spend7:0,gmv7:0,daily:[0,0,0,0,0,0,0],roas:0,impressions:0,clicks:0})
  ttAdLog(id,name,'状态','—','运行中');ttSave();dialog.close();notify('已创建广告计划 '+id);render()
 },
 adEdit(d){
  const c=ttFind(tiktokDb.campaigns,d.key);if(!c||!ttIn(c.shop))return notify('计划不存在或不在授权范围')
  if(c.status==='已结束')return notify('已结束的计划不可编辑')
  modal('编辑广告计划 · '+esc(c.id),`<div class="pkRow">${ttInput('ttAE1','计划名称','',c.name)}${ttSelF('ttAE2','推广类型',['短视频推广','直播推广','商品广告'],c.type)}</div><div class="pkRow">${ttInput('ttAE3','日预算 (USD)','',c.budget,'number')}${ttInput('ttAE4','总预算 (USD)','',c.totalBudget,'number')}</div>`+ttActs(ttBtn('adEditDo','保存','','primary')),true)
  ttS().editKey=c.id
 },
 adEditDo(){
  const c=ttFind(tiktokDb.campaigns,ttS().editKey);if(!c||!ttIn(c.shop))return notify('计划不存在或不在授权范围')
  if(c.status==='已结束')return notify('已结束的计划不可编辑')
  const name=ttVal('ttAE1'),type=ttVal('ttAE2'),budget=ttNum('ttAE3'),total=ttNum('ttAE4')
  if(!name)return notify('计划名称不能为空');if(!(budget>0))return notify('日预算必须大于 0');if(!(total>=budget))return notify('总预算不能小于日预算')
  if(c.budget!==Math.round(budget))ttAdLog(c.id,name,'日预算',ttMoney(c.budget),ttMoney(Math.round(budget)))
  c.name=name;c.type=type;c.budget=Math.round(budget);c.totalBudget=Math.round(total);ttSave();dialog.close();notify('已保存广告计划 '+c.id);render()
 },
 adBudget(d){
  const c=ttFind(tiktokDb.campaigns,d.key);if(!c||!ttIn(c.shop))return notify('计划不存在或不在授权范围')
  if(c.status==='已结束')return notify('已结束的计划不可调整预算')
  modal('调整预算 · '+esc(c.id),`<div class="pkRow">${ttInput('ttABV','日预算 (USD)','',c.budget,'number')}</div><p class="hintTxt">当前日预算 ${ttMoney(c.budget)} · 总预算 ${ttMoney(c.totalBudget)}；调整会记录到状态变更记录。</p>`+ttActs(ttBtn('adBudgetDo','确认调整','','primary')),true)
  ttS().editKey=c.id
 },
 adBudgetDo(){
  const c=ttFind(tiktokDb.campaigns,ttS().editKey);if(!c||!ttIn(c.shop))return notify('计划不存在或不在授权范围')
  if(c.status==='已结束')return notify('已结束的计划不可调整预算')
  const v=ttNum('ttABV');if(!(v>0))return notify('日预算必须大于 0')
  ttAdLog(c.id,c.name,'日预算',ttMoney(c.budget),ttMoney(Math.round(v)));c.budget=Math.round(v);c.totalBudget=Math.max(c.totalBudget,c.budget);ttSave();dialog.close();notify('已调整日预算：'+ttMoney(c.budget));render()
 },
 adPause(d){
  const c=ttFind(tiktokDb.campaigns,d.key);if(!c||!ttIn(c.shop))return notify('计划不存在或不在授权范围')
  if(c.status!=='运行中')return notify('只有运行中的计划可以暂停')
  modal('暂停计划 · '+esc(c.name),'<p>暂停后停止投放，已有数据保留，可随时恢复。</p>'+ttActs(ttBtn('adPauseDo','确认暂停','','primary')),false)
  ttS().editKey=c.id
 },
 adPauseDo(){
  const c=ttFind(tiktokDb.campaigns,ttS().editKey);if(!c||!ttIn(c.shop))return notify('计划不存在或不在授权范围')
  if(c.status!=='运行中')return notify('只有运行中的计划可以暂停')
  c.status='已暂停';ttAdLog(c.id,c.name,'状态','运行中','已暂停');ttSave();dialog.close();notify('已暂停计划 '+c.name);render()
 },
 adResume(d){
  const c=ttFind(tiktokDb.campaigns,d.key);if(!c||!ttIn(c.shop))return notify('计划不存在或不在授权范围')
  if(c.status!=='已暂停')return notify('只有已暂停的计划可以恢复')
  c.status='运行中';ttAdLog(c.id,c.name,'状态','已暂停','运行中');ttSave();notify('已恢复投放：'+c.name);render()
 },
 adgEdit(d){
  const g=ttFind(tiktokDb.adGroups,d.key);if(!g||!ttIn(g.shop))return notify('广告组不存在或不在授权范围')
  if(g.status==='已结束')return notify('已结束的广告组不可编辑')
  modal('编辑广告组 · '+esc(g.id),`<div class="pkRow">${ttInput('ttAGE1','出价 (USD)','',g.bid,'number')}${ttInput('ttAGE2','日预算 (USD)','',g.budget,'number')}</div><p class="hintTxt">${esc(g.name)} · 定向与版位：${esc(g.audience)} / ${esc(g.placement)}（只读）</p>`+ttActs(ttBtn('adgEditDo','保存','','primary')),true)
  ttS().editKey=g.id
 },
 adgEditDo(){
  const g=ttFind(tiktokDb.adGroups,ttS().editKey);if(!g||!ttIn(g.shop))return notify('广告组不存在或不在授权范围')
  if(g.status==='已结束')return notify('已结束的广告组不可编辑')
  const bid=ttNum('ttAGE1'),budget=ttNum('ttAGE2')
  if(!(bid>0))return notify('出价必须大于 0');if(!(budget>0))return notify('日预算必须大于 0')
  g.bid=Math.round(bid*100)/100;g.budget=Math.round(budget);ttSave();dialog.close();notify('已保存广告组 '+g.id);render()
 },
 adgPause(d){
  const g=ttFind(tiktokDb.adGroups,d.key);if(!g||!ttIn(g.shop))return notify('广告组不存在或不在授权范围')
  if(g.status!=='运行中')return notify('只有运行中的广告组可以暂停')
  g.status='已暂停';ttAdLog(g.id,g.name,'状态','运行中','已暂停');ttSave();notify('已暂停广告组 '+g.id);render()
 },
 adgResume(d){
  const g=ttFind(tiktokDb.adGroups,d.key);if(!g||!ttIn(g.shop))return notify('广告组不存在或不在授权范围')
  if(g.status!=='已暂停')return notify('只有已暂停的广告组可以恢复')
  g.status='运行中';ttAdLog(g.id,g.name,'状态','已暂停','运行中');ttSave();notify('已恢复广告组 '+g.id);render()
 },
 admNew(){
  const gs=ttInScopeList(tiktokDb.adGroups).filter(g=>g.status!=='已结束'),as=tiktokDb.assets.filter(a=>ttIn(a.shop))
  if(!gs.length)return notify('没有可用的广告组')
  if(!as.length)return notify('素材库暂无可选素材')
  modal('上传广告素材',`<div class="pkRow">${ttSelF('ttAMGroup','所属广告组',gs.map(g=>[g.id,g.name]))}${ttSelF('ttAMAsset','选择素材库素材',as.map(a=>[a.id,a.name+'（'+a.kind+'）']))}</div><div class="pkRow">${ttInput('ttAMName','投放素材名称','例如：口播版 · 圣诞促销')}</div><p class="hintTxt">提交后素材审核状态为「审核中」，审核通过后方可投放。</p>`+ttActs(ttBtn('admNewDo','提交素材','','primary')),true)
 },
 admNewDo(){
  const gid=ttVal('ttAMGroup'),aid=ttVal('ttAMAsset'),name=ttVal('ttAMName')
  const g=ttFind(tiktokDb.adGroups,gid),a=ttFind(tiktokDb.assets,aid)
  if(!g||!ttIn(g.shop))return notify('广告组不存在或不在授权范围')
  if(!a)return notify('请选择素材')
  if(!name)return notify('请填写素材名称')
  tiktokDb.adMaterials.unshift({id:'TTAM-'+(++tiktokDb.seq.am),gid:g.id,cid:g.cid,shop:g.shop,name,assetId:a.id,kind:a.kind,audit:'审核中',rejectReason:'',spend7:0,gmv7:0,plays:0,clicks:0})
  ttSave();dialog.close();notify('已提交广告素材，等待审核');render()
 },
 admResubmit(d){
  const m=ttFind(tiktokDb.adMaterials,d.key);if(!m||!ttIn(m.shop))return notify('素材不存在或不在授权范围')
  if(m.audit!=='审核拒绝')return notify('只有审核拒绝的素材可以重新提交')
  if(!m.rejectReason)return notify('请先替换素材')
  return notify('请先替换违规画面后再提交：'+m.rejectReason)
 },
 adRuleNew(){
  modal('新建广告规则',`<div class="pkRow">${ttInput('ttARName','规则名称','例如：ROAS 低于 1.8 暂停')}</div>
   <div class="pkRow">${ttSelF('ttARMetric','监控指标',['ROAS','7 天花费','CTR','成交金额'])}${ttSelF('ttAROp','条件',[['<','小于'],['>','大于'],['=','等于']])}${ttInput('ttARThreshold','阈值','1.5','','number')}</div>
   <div class="pkRow">${ttInput('ttARDays','持续天数','3','','number')}${ttSelF('ttARAction','命中动作',['暂停计划','降预算 20%','提预算 20%','仅提醒'])}</div>
   <p class="hintTxt">CTR 阈值按小数填（0.01 = 1%）；演示环境按当前 7 天数据即时评估，与 AI 自动化当日互斥。</p>`+ttActs(ttBtn('adRuleNewDo','创建规则','','primary')),true)
 },
 adRuleNewDo(){
  const name=ttVal('ttARName'),metric=ttVal('ttARMetric'),op=ttVal('ttAROp'),th=ttNum('ttARThreshold'),days=Math.round(ttNum('ttARDays')),action=ttVal('ttARAction')
  if(!name)return notify('请填写规则名称');if(!Number.isFinite(th))return notify('请输入有效阈值');if(!(days>0))return notify('持续天数必须大于 0')
  tiktokDb.adRules.unshift({id:'TTAR-'+(++tiktokDb.seq.ar),name,metric,op,threshold:th,days,action,status:'启用',lastRun:pkDay(0),hits:0})
  ttSave();dialog.close();notify('已创建广告规则：'+name);render()
 },
 adRuleToggle(d){
  const r=ttFind(tiktokDb.adRules,d.key);if(!r)return notify('规则不存在')
  r.status=r.status==='启用'?'停用':'启用';ttSave();notify('规则 '+r.name+' → '+r.status);render()
 },
 adRuleRun(d){
  const r=ttFind(tiktokDb.adRules,d.key);if(!r)return notify('规则不存在')
  if(r.status!=='启用')return notify('请先启用规则')
  const hit=ttInScopeList(tiktokDb.campaigns).filter(c=>c.status==='运行中').filter(c=>{const v=r.metric==='ROAS'?c.roas:r.metric==='7 天花费'?c.spend7:r.metric==='CTR'?(c.impressions?c.clicks/c.impressions:0):c.gmv7;return r.op==='<'?v<r.threshold:r.op==='>'?v>r.threshold:v===r.threshold})
  if(!hit.length)return notify('当前没有命中条件的运行中计划')
  modal('执行广告规则 · '+esc(r.name),`<p>命中 ${hit.length} 个运行中计划，动作：<b>${esc(r.action)}</b>。执行后写入状态变更记录。</p>`+pkTable(['计划','店铺','ROAS','7 天花费','当前日预算'],hit.map(c=>[esc(c.name),ttShopCell(c.shop),c.roas.toFixed(2),ttMoney(c.spend7),ttMoney(c.budget)]),'')+ttActs(ttBtn('adRuleRunDo','确认执行','','primary')),true)
  ttS().editKey=r.id
 },
 adRuleRunDo(){
  const r=ttFind(tiktokDb.adRules,ttS().editKey);if(!r)return notify('规则不存在')
  if(r.status!=='启用')return notify('请先启用规则')
  const hit=ttInScopeList(tiktokDb.campaigns).filter(c=>c.status==='运行中').filter(c=>{const v=r.metric==='ROAS'?c.roas:r.metric==='7 天花费'?c.spend7:r.metric==='CTR'?(c.impressions?c.clicks/c.impressions:0):c.gmv7;return r.op==='<'?v<r.threshold:r.op==='>'?v>r.threshold:v===r.threshold})
  if(!hit.length)return notify('当前没有命中条件的运行中计划')
  hit.forEach(c=>{
   if(r.action==='暂停计划'){c.status='已暂停';ttAdLog(c.id,c.name,'状态','运行中','已暂停','AI 规则 · '+r.name)}
   else if(r.action==='降预算 20%'){const nb=Math.max(1,Math.round(c.budget*0.8));ttAdLog(c.id,c.name,'日预算',ttMoney(c.budget),ttMoney(nb),'AI 规则 · '+r.name);c.budget=nb}
   else if(r.action==='提预算 20%'){const nb=Math.round(c.budget*1.2);ttAdLog(c.id,c.name,'日预算',ttMoney(c.budget),ttMoney(nb),'AI 规则 · '+r.name);c.budget=nb}
   else ttAdLog(c.id,c.name,'提醒','—','命中：'+r.metric+' '+r.op+' '+r.threshold,'AI 规则 · '+r.name)
  })
  r.hits=(r.hits||0)+hit.length;r.lastRun=pkDay(0);ttSave();dialog.close();notify('规则已执行，处理 '+hit.length+' 个计划');render()
 },
 adSync(){
  tiktokDb.syncJobs.unshift({id:'TTSY-'+(++tiktokDb.seq.sy),type:'广告同步',shop:ttScoped()[0]?.i??0,status:'处理中',at:pkDay(0)+' 现在',rows:0,note:'手动触发',duration:'—'})
  ttSave();notify('已提交广告同步，稍后查看同步记录');render()
 }
})