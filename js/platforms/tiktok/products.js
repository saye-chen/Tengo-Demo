// TikTok Shop · 商品管理：采集箱 / 在线商品 / 发布记录 / 模板管理
// 商品发布按「店铺 × 商品」拆分任务；四态：处理中 / 成功 / 失败 / 待核实（待核实只能重新查询结果，失败才可重新发布）。
const TT_CATS=['3C 数码','家居日用','女士服饰','美妆个护','运动户外','小家电','家居收纳','宠物用品','母婴玩具']
const ttProdNow=()=>(member(state.user)||members[0]).name
function ttDraftIssues(d){
 const out=[]
 if(!d.name)out.push('缺少商品名称')
 if(!(d.price>0))out.push('价格必须大于 0')
 if(!(d.stock>=0))out.push('库存不能为负')
 if(!d.cat||d.cat==='未分类')out.push('未选择类目')
 if(d.failReason)out.push(d.failReason)
 return out
}
function ttProducts(n,sc){
 const s=ttS(),db=tiktokDb
 if(n==='采集箱')return ttDraftBox(sc)
 if(n==='在线商品')return ttOnlineProducts(sc)
 if(n==='发布记录')return ttReleaseLog(sc,'商品')
 return ttTemplates()
}
// —— 采集箱 ——
function ttDraftBox(sc){
 const s=ttS(),db=tiktokDb
 const all=ttInScopeList(db.drafts),st=s.f.st||''
 const defs=[['','全部'],['编辑中','编辑中'],['待发布','待发布'],['发布中','发布中'],['发布失败','发布失败'],['已发布','已发布']]
 let list=all.filter(x=>!st||x.status===st)
 const q=(s.q||'').trim().toLowerCase()
 if(q)list=list.filter(d=>(d.name+d.id+(d.cat||'')).toLowerCase().includes(q))
 const pg=pkPaged(TT,list),pick=(s.pick||[]).filter(id=>all.some(d=>d.id===id))
 const rows=pg.rows.map(d=>{
  const issues=ttDraftIssues(d),canPub=['待发布','编辑中','发布失败'].includes(d.status)&&!issues.length
  return [pkPick(TT,d.id),esc(d.id),`<b>${esc(d.name)}</b><small class="pkSub">${esc(d.cat||'未分类')} · ${esc(d.brand||'无品牌')}</small>`,ttShopCell(d.shop),ttMoney(d.price),pkNum(d.stock),pkBadge(d.status),
   issues.length?`<small style="color:#c2372b">${esc(issues[0])}</small>`:pkTag('通过','ok'),esc(d.updatedAt),
   ttActCol(ttBtn('draftEdit','编辑',d.id),canPub?ttBtn('draftPub','发布',d.id):'',d.status!=='发布中'&&d.status!=='已发布'?ttBtn('draftDel','删除',d.id):'')]
 })
 return title('采集箱','TikTok Shop 商品草稿 · 发布前预检（名称 / 价格 / 库存 / 类目）· 发布按店铺 × 商品生成任务')+
  ttKpi([['草稿总数',all.length],['待发布',all.filter(x=>x.status==='待发布').length],['发布失败',all.filter(x=>x.status==='发布失败').length],['已发布',all.filter(x=>x.status==='已发布').length]])+
  ttTabs(defs.map(([v,l])=>[v,l,v?all.filter(x=>x.status===v).length:all.length]),st)+
  ttTools(pkSearch(TT,'搜索草稿 / 商品名称 / 类目')+ttBtn('draftNew','新建草稿','','primary')+(pick.length?ttBtn('draftBulkPub','批量发布所选（'+pick.length+'）','','primary'):''))+
  pkCard('',pkTable(['','草稿 ID','商品','店铺','价格','库存','状态','预检','更新时间','操作'],rows,'该筛选下暂无草稿')+pkPager(TT,pg))
}
// —— 在线商品 ——
function ttOnlineProducts(sc){
 const s=ttS(),db=tiktokDb
 const sub=['商品资料','价格','库存'].includes(s.sub)?s.sub:'商品资料'
 const all=ttInScopeList(db.products),st=s.f.st||''
 let list=all.filter(x=>!st||x.status===st)
 const q=(s.q||'').trim().toLowerCase()
 if(q)list=list.filter(p=>(p.name+p.sku+p.cat+(p.brand||'')).toLowerCase().includes(q))
 const stats=ttProdStats(sc,'近30天'),pg=pkPaged(TT,list)
 const head=title('在线商品','TikTok Shop 店铺商品 · 资料 / 价格 / 库存三视图 · 上架 / 下架 / 改价 / 改库存（店铺级）')+
  ttSubs([['商品资料','商品资料'],['价格','价格'],['库存','库存']],sub)+
  ttTools(pkChips(TT,'st',[['','全部'],['在售','在售'],['审核中','审核中'],['下架','下架']],st)+pkSearch(TT,'搜索商品 / SKU / 品牌'))
 if(sub==='价格'){
  const pick=(s.pick||[]).filter(id=>all.some(p=>p.id===id))
  return head+(pick.length?`<div class="filters toolbar"><span class="muted">已勾选 ${pick.length} 个商品</span>${ttBtn('prodBulkPrice','批量改价','','primary')}</div>`:'')+
   pkCard('',pkTable(['', '商品','店铺','售价','成本','单件毛利','毛利率','状态','操作'],pg.rows.map(p=>{const gp=p.price-(p.cost||0),gm=p.price?gp/p.price:0;return [pkPick(TT,p.id),`<b>${esc(p.name)}</b><small class="pkSub">${esc(p.sku)}</small>`,ttShopCell(p.shop),ttMoney(p.price),ttMoney(p.cost||0),`<span style="color:${gp<0?'#c2372b':'#17864a'}">${ttMoney(gp)}</span>`,ttPct1(gm),pkBadge(p.status),ttActCol(ttBtn('prodPrice','改价',p.id),ttDetailBtn('prod',p.id,'详情'))]}),'该筛选下暂无商品')+pkPager(TT,pg))
 }
 if(sub==='库存'){
  const pick=(s.pick||[]).filter(id=>all.some(p=>p.id===id))
  return head+(pick.length?`<div class="filters toolbar"><span class="muted">已勾选 ${pick.length} 个商品</span>${ttBtn('prodBulkStock','批量调库存','','primary')}</div>`:'')+
   pkCard('',pkTable(['','商品','店铺','SKU','可售库存','近 30 天销量','可售天数','诊断','操作'],pg.rows.map(p=>{const qty=(stats[p.id]||{}).qty||0,daily=qty/30,cover=daily?Math.floor(p.stock/daily):null,diag=p.stock<20?'偏低':p.stock===0?'缺货':'正常';return [pkPick(TT,p.id),`<b>${esc(p.name)}</b><small class="pkSub">${esc(p.cat)}</small>`,ttShopCell(p.shop),esc(p.sku),`<b style="color:${p.stock<20?'#c2372b':'inherit'}">${pkNum(p.stock)}</b>`,pkNum(qty),cover===null?'—':cover+' 天',pkTag(diag,diag==='正常'?'ok':diag==='缺货'?'bad':'warn'),ttActCol(ttBtn('prodStock','改库存',p.id),ttDetailBtn('prod',p.id,'详情'))]}),'该筛选下暂无商品')+pkPager(TT,pg))
 }
 return head+pkCard('',pkTable(['商品','类目','店铺','价格','成本','库存','近 30 天 GMV','状态','操作'],pg.rows.map(p=>{const m=stats[p.id]||{qty:0,gmv:0};return [`<b>${esc(p.name)}</b><small class="pkSub">${esc(p.sku)} · ${esc(p.brand||'无品牌')}</small>`,esc(p.cat),ttShopCell(p.shop),ttMoney(p.price),ttMoney(p.cost||0),pkNum(p.stock),ttMoney(m.gmv),pkBadge(p.status),ttActCol(ttDetailBtn('prod',p.id,'详情'),ttBtn('prodPrice','改价',p.id),ttBtn('prodStock','改库存',p.id),p.status==='在售'?ttBtn('prodOff','下架',p.id):p.status==='下架'?ttBtn('prodOn','上架',p.id):'')]}),'该筛选下暂无商品')+pkPager(TT,pg))
}
// —— 发布记录（商品 / 内容共用，按 kind 过滤） ——
function ttReleaseLog(sc,kind){
 const s=ttS(),db=tiktokDb
 const all=ttInScopeList(db.tasks).filter(t=>(t.kind||'商品')===kind),st=s.f.st||''
 let list=all.filter(t=>!st||t.status===st)
 const q=(s.q||'').trim().toLowerCase()
 if(q)list=list.filter(t=>(t.id+t.name).toLowerCase().includes(q))
 const pg=pkPaged(TT,list)
 const label=kind==='内容'?'内容发布记录':'商品发布记录'
 return title(label,kind==='内容'?'短视频发布任务按店铺拆条：处理中 / 成功 / 失败 / 待核实；待核实只能重新查询结果':'发布任务按店铺 × 商品拆条：处理中 / 成功 / 失败 / 待核实；待核实只能重新查询结果')+
  ttTabs([['','全部'],['处理中','处理中'],['成功','成功'],['失败','失败'],['待核实','待核实']].map(([v,l])=>[v,l,v?all.filter(t=>t.status===v).length:all.length]),st)+
  ttTools(pkSearch(TT,'搜索任务 / '+(kind==='内容'?'视频标题':'商品')))+
  pkCard('',pkTable(['任务 ID',kind==='内容'?'视频标题':'商品','店铺','状态','提交人','提交时间','失败原因','操作'],pg.rows.map(t=>[esc(t.id),esc(t.name),ttShopCell(t.shop),pkBadge(t.status),esc(t.submittedBy),esc(t.submittedAt),t.failReason?esc(t.failReason)+(t.errorCode?`<small class="pkSub">错误码 ${esc(t.errorCode)}</small>`:''):'—',
   ttActCol(ttDetailBtn('task',t.id,'详情'),t.status==='失败'?ttBtn('taskRetry','重新发布',t.id):'',(t.status==='处理中'||t.status==='待核实')?ttBtn('taskQuery','查询结果',t.id):'')]),pg,'暂无发布任务')+pkPager(TT,pg))
}
// —— 模板管理 ——
function ttTemplates(){
 const s=ttS(),db=tiktokDb
 const tab=['商品','物流','定价'].includes(s.tab)?s.tab:'商品'
 const list=db.templates.filter(t=>t.type===tab)
 return title('模板管理','TikTok Shop 本地模板：商品模板引用物流 / 定价模板 · 启用 / 停用 / 新建 / 编辑')+
  ttTabs([['商品','商品模板',db.templates.filter(t=>t.type==='商品').length],['物流','物流模板',db.templates.filter(t=>t.type==='物流').length],['定价','定价模板',db.templates.filter(t=>t.type==='定价').length]],tab)+
  ttTools(`<span class="muted">${tab}模板 ${list.length} 个</span>`+ttBtn('tplNew','新建模板','','primary'))+
  pkCard('',pkTable(['模板 ID','名称','说明','引用次数','状态','操作'],list.map(t=>[esc(t.id),`<b>${esc(t.name)}</b>`,esc(t.note),t.used+' 次',pkBadge(t.status),ttActCol(ttBtn('tplEdit','编辑',t.id),ttBtn('tplToggle',t.status==='启用'?'停用':'启用',t.id))]),'暂无模板'))
}
// —— 写操作 ——
Object.assign(TTD,{
 clearF(){const s=ttS();s.q='';s.f={};s.pg=1;render()},
 draftNew(){
  const tpls=tiktokDb.templates.filter(t=>t.type==='商品'&&t.status==='启用')
  modal('新建草稿',`<div class="pkRow">${ttShopSel('ttDShop')}${ttInput('ttDName','商品名称','例如：便携榨汁杯 400ml')}</div>
   <div class="pkRow">${ttSelF('ttDCat','类目',TT_CATS)}${ttSelF('ttDBrand','品牌',ttBrands)}${ttSelF('ttDTpl','商品模板',tpls.map(t=>[t.id,t.name]))}</div>
   <div class="pkRow">${ttInput('ttDPrice','价格 (USD)','29.9','','number')}${ttInput('ttDStock','库存','100','','number')}</div>
   <p class="hintTxt">发布前会按「名称 / 价格 / 库存 / 类目」预检；商品模板仅带入品牌与默认类目参考，不套用草稿内容。</p>`+ttActs(ttBtn('draftNewDo','创建草稿','','primary')),true)
 },
 draftNewDo(){
  if(!ttScoped().length)return notify('当前范围没有已授权店铺')
  const shop=+ttVal('ttDShop'),name=ttVal('ttDName'),cat=ttVal('ttDCat'),brand=ttVal('ttDBrand'),tpl=ttVal('ttDTpl'),price=ttNum('ttDPrice'),stock=ttNum('ttDStock')
  if(!name)return notify('请填写商品名称')
  if(!(price>0))return notify('价格必须大于 0')
  if(!(stock>=0)||!/^\d+$/.test(ttVal('ttDStock')||'0'))return notify('库存必须为非负整数')
  const id='TTD-'+(++tiktokDb.seq.draft)
  tiktokDb.drafts.unshift({id,shop,name,cat,brand,price,stock:Math.round(stock),status:'待发布',failReason:'',taskId:null,source:'手工新建',templateId:tpl||'',updatedAt:pkDay(0)})
  ttSave();dialog.close();notify('已创建草稿 '+id);render()
 },
 draftEdit(d){
  const dr=ttFind(tiktokDb.drafts,d.key);if(!dr)return;if(!ttIn(dr.shop))return notify('对象已不在授权范围')
  modal('编辑草稿 · '+esc(dr.id),`<div class="pkRow">${ttInput('ttEName','商品名称','',dr.name)}${ttSelF('ttECat','类目',TT_CATS,dr.cat)}${ttSelF('ttEBrand','品牌',ttBrands,dr.brand)}</div>
   <div class="pkRow">${ttInput('ttEPrice','价格 (USD)','',dr.price,'number')}${ttInput('ttEStock','库存','',dr.stock,'number')}</div>
   ${dr.failReason?`<div class="pkNotice">上次失败原因：${esc(dr.failReason)}。补全后保存即可重新发布。</div>`:''}`+ttActs(ttBtn('draftEditDo','保存','','primary')),true)
  ttS().editKey=dr.id
 },
 draftEditDo(){
  const dr=ttFind(tiktokDb.drafts,ttS().editKey);if(!dr)return;if(!ttIn(dr.shop))return notify('对象已不在授权范围')
  const name=ttVal('ttEName'),price=ttNum('ttEPrice'),stock=ttNum('ttEStock')
  if(!name)return notify('商品名称不能为空')
  if(!(price>0))return notify('价格必须大于 0')
  if(!(stock>=0))return notify('库存必须为非负整数')
  dr.name=name;dr.cat=ttVal('ttECat')||dr.cat;dr.brand=ttVal('ttEBrand')||dr.brand;dr.price=price;dr.stock=Math.round(stock)
  if(dr.status==='发布失败'){dr.status='待发布';dr.failReason=''}
  dr.updatedAt=pkDay(0);ttSave();dialog.close();notify('已保存草稿 '+dr.id);render()
 },
 draftPub(d){
  const dr=ttFind(tiktokDb.drafts,d.key);if(!dr)return;if(!ttIn(dr.shop))return notify('对象已不在授权范围')
  if(['发布中','已发布'].includes(dr.status))return notify('该草稿'+dr.status+'，不可重复发布')
  const issues=ttDraftIssues(dr);if(issues.length)return notify('发布预检未通过：'+issues[0])
  const tid='TTT-'+(++tiktokDb.seq.task)
  dr.status='发布中';dr.taskId=tid
  tiktokDb.tasks.unshift({id:tid,kind:'商品',shop:dr.shop,name:dr.name,draftId:dr.id,status:'处理中',submittedBy:ttProdNow(),submittedAt:pkDay(0),failReason:'',errorCode:''})
  ttSave();notify('已提交发布任务 '+tid+'，到「发布记录」查询结果');render()
 },
 draftDel(d){
  const dr=ttFind(tiktokDb.drafts,d.key);if(!dr)return;if(!ttIn(dr.shop))return notify('对象已不在授权范围')
  if(['发布中','已发布'].includes(dr.status))return notify('「'+dr.status+'」草稿不可删除')
  modal('删除草稿 · '+esc(dr.id),'<p>删除后草稿不可恢复，关联的发布任务记录保留。</p>'+ttActs(ttBtn('draftDelDo','确认删除','','primary')),false)
  ttS().editKey=dr.id
 },
 draftDelDo(){
  const dr=ttFind(tiktokDb.drafts,ttS().editKey);if(!dr)return;if(!ttIn(dr.shop))return notify('对象已不在授权范围')
  if(['发布中','已发布'].includes(dr.status))return notify('「'+dr.status+'」草稿不可删除')
  tiktokDb.drafts=tiktokDb.drafts.filter(x=>x.id!==dr.id);ttSave();dialog.close();notify('已删除草稿 '+dr.id);render()
 },
 draftBulkPub(){
  const s=ttS(),ids=(s.pick||[]).slice();if(!ids.length)return notify('请先勾选草稿')
  const rows=ids.map(id=>ttFind(tiktokDb.drafts,id)).filter(Boolean)
  const inScope=rows.filter(dr=>ttIn(dr.shop))
  const ok=[],skip=[]
  inScope.forEach(dr=>{
   if(['发布中','已发布'].includes(dr.status))return skip.push(dr.id+'（'+dr.status+'）')
   const issues=ttDraftIssues(dr);if(issues.length)return skip.push(dr.id+'（'+issues[0]+'）')
   ok.push(dr)
  })
  if(!ok.length)return notify('没有可发布的草稿：'+(skip[0]||'请检查勾选'))
  modal('批量发布 · '+ok.length+' 个草稿',`<p>将为每个店铺 × 商品各生成一条发布任务；预检未通过或状态不允许的草稿自动跳过。</p>${skip.length?`<div class="pkNotice">跳过 ${skip.length} 个：${esc(skip.slice(0,4).join('；'))}${skip.length>4?' 等':''}</div>`:''}
   <div class="wrap"><table><thead><tr><th>草稿</th><th>店铺</th><th>商品</th></tr></thead><tbody>${ok.map(dr=>`<tr><td>${esc(dr.id)}</td><td>${ttShopCell(dr.shop)}</td><td>${esc(dr.name)}</td></tr>`).join('')}</tbody></table></div>`+ttActs(ttBtn('draftBulkPubDo','确认发布 '+ok.length+' 个','','primary')),true)
 },
 draftBulkPubDo(){
  const s=ttS(),ids=(s.pick||[]).slice(),ok=[],skip=[]
  ids.forEach(id=>{
   const dr=ttFind(tiktokDb.drafts,id);if(!dr||!ttIn(dr.shop)||['发布中','已发布'].includes(dr.status)||ttDraftIssues(dr).length)return skip.push(id)
   const tid='TTT-'+(++tiktokDb.seq.task)
   dr.status='发布中';dr.taskId=tid
   tiktokDb.tasks.unshift({id:tid,kind:'商品',shop:dr.shop,name:dr.name,draftId:dr.id,status:'处理中',submittedBy:ttProdNow(),submittedAt:pkDay(0),failReason:'',errorCode:''})
   ok.push(id)
  })
  s.pick=[];ttSave();dialog.close();notify('已提交 '+ok.length+' 条发布任务'+(skip.length?'，跳过 '+skip.length+' 个':'')+'，到「发布记录」查询结果');render()
 },
 taskQuery(d){
  const t=ttFind(tiktokDb.tasks,d.key);if(!t||!ttIn(t.shop)||!['处理中','待核实'].includes(t.status))return notify('只有当前店铺的处理中或待核实任务可查询')
  t.status='成功';t.failReason='';t.errorCode=''
  if(t.kind==='内容'){
   const v=ttFind(tiktokDb.videos,t.videoId);if(v){v.status='已发布';v.failReason='';v.updatedAt=pkDay(0)}
  }else{
   const dr=ttFind(tiktokDb.drafts,t.draftId)
   if(dr){dr.status='已发布';dr.failReason='';const p=tiktokDb.products.find(x=>x.name===dr.name&&x.shop===dr.shop);if(p){p.status='在售';p.price=dr.price;p.stock=dr.stock;p.updatedAt=pkDay(0)}}
  }
  ttSave();notify('查询结果：'+t.id+' 发布成功，已回写店铺'+(t.kind==='内容'?'视频':'商品'));render()
 },
 taskRetry(d){
  const t=ttFind(tiktokDb.tasks,d.key);if(!t||!ttIn(t.shop)||t.errorCode==='RESULT_UNKNOWN')return notify('请先核实店铺和原任务结果')
  if(t.status!=='失败')return notify('只有「失败」的发布任务可以重新发布')
  if(t.kind==='内容'){
   const v=ttFind(tiktokDb.videos,t.videoId);if(v&&v.failReason&&v.status==='发布失败')return notify('视频预检未通过：'+v.failReason+'，请重新剪辑后发布')
  }else{
   const dr=ttFind(tiktokDb.drafts,t.draftId);if(dr&&ttDraftIssues(dr).length)return notify('草稿预检未通过：'+ttDraftIssues(dr)[0])
   if(dr)dr.status='发布中'
  }
  t.status='处理中';t.failReason='';t.errorCode='';t.submittedAt=pkDay(0);t.submittedBy=ttProdNow();ttSave();notify('已重新提交发布任务 '+t.id);render()
 },
 prodPrice(d){
  const p=ttFind(tiktokDb.products,d.key);if(!p)return;if(!ttIn(p.shop))return notify('对象已不在授权范围')
  const floor=Math.round((p.cost||0)/(1-TT_MIN_MARGIN)*100)/100
  modal('改价 · '+esc(p.name),`<div class="pkRow">${ttInput('ttPPrice','售价 (USD)','',p.price,'number')}</div><p class="hintTxt">${esc(p.sku)} · 成本 ${ttMoney(p.cost||0)} · 保本底线 ${ttMoney(floor)}（成本 + 最低毛利 10%）· 店铺级改价</p>`+ttActs(ttBtn('prodPriceDo','提交改价','','primary')),true)
  ttS().editKey=p.id
 },
 prodPriceDo(){
  const p=ttFind(tiktokDb.products,ttS().editKey);if(!p)return;if(!ttIn(p.shop))return notify('对象已不在授权范围')
  const v=ttNum('ttPPrice');if(!(v>0))return notify('售价必须大于 0')
  p.price=Math.round(v*100)/100;p.updatedAt=pkDay(0);ttSave();dialog.close();notify('已改价：'+p.name+' → '+ttMoney(p.price));render()
 },
 prodBulkPrice(){
  const s=ttS(),rows=(s.pick||[]).map(id=>ttFind(tiktokDb.products,id)).filter(p=>p&&ttIn(p.shop))
  if(!rows.length)return notify('请先勾选商品')
  modal('批量改价 · '+rows.length+' 个商品',`<div class="pkRow">${ttSelF('ttBPWay','方式',[['pct','按百分比调整'],['set','统一设为']])}${ttInput('ttBPVal','调整值','例如：-5 或 29.9','','number')}</div>
   <p class="hintTxt">按百分比：正数涨价、负数降价（如 -5 表示降价 5%）；统一设为：全部商品改为同一售价。低于成本底线的商品会被跳过。</p>`+ttActs(ttBtn('prodBulkPriceDo','确认调整','','primary')),true)
 },
 prodBulkPriceDo(){
  const s=ttS(),rows=(s.pick||[]).map(id=>ttFind(tiktokDb.products,id)).filter(p=>p&&ttIn(p.shop))
  const way=ttVal('ttBPWay'),val=ttNum('ttBPVal');if(!rows.length)return notify('请先勾选商品')
  if(!Number.isFinite(val)||(way==='pct'&&!val)||(way==='set'&&!(val>0)))return notify('请输入有效的调整值')
  let ok=0,skip=0
  rows.forEach(p=>{
   const floor=(p.cost||0)/(1-TT_MIN_MARGIN),next=Math.round((way==='set'?val:p.price*(1+val/100))*100)/100
   if(!(next>0)||next<floor){skip++;return}
   p.price=next;p.updatedAt=pkDay(0);ok++
  })
  s.pick=[];ttSave();dialog.close();notify('批量改价完成：成功 '+ok+' 个'+(skip?'，跳过 '+skip+' 个（低于成本底线）':''));render()
 },
 prodStock(d){
  const p=ttFind(tiktokDb.products,d.key);if(!p)return;if(!ttIn(p.shop))return notify('对象已不在授权范围')
  modal('改库存 · '+esc(p.name),`<div class="pkRow">${ttInput('ttPStock','可售库存','',p.stock,'number')}</div><p class="hintTxt">${esc(p.sku)} · 库存为非负整数，保存后立即回写在线商品</p>`+ttActs(ttBtn('prodStockDo','提交库存','','primary')),true)
  ttS().editKey=p.id
 },
 prodStockDo(){
  const p=ttFind(tiktokDb.products,ttS().editKey);if(!p)return;if(!ttIn(p.shop))return notify('对象已不在授权范围')
  const raw=ttVal('ttPStock'),v=Number(raw);if(!/^\d+$/.test(raw)||!Number.isSafeInteger(v))return notify('库存必须为非负整数')
  p.stock=v;p.updatedAt=pkDay(0);ttSave();dialog.close();notify('已更新库存：'+p.name+' → '+v);render()
 },
 prodBulkStock(){
  const s=ttS(),rows=(s.pick||[]).map(id=>ttFind(tiktokDb.products,id)).filter(p=>p&&ttIn(p.shop))
  if(!rows.length)return notify('请先勾选商品')
  modal('批量调库存 · '+rows.length+' 个商品',`<div class="pkRow">${ttSelF('ttBSWay','方式',[['set','统一设为'],['add','按增量增减']])}${ttInput('ttBSVal','数值','例如：100 或 -10','','number')}</div><p class="hintTxt">按增量增减：正数补货、负数扣减，结果小于 0 时按 0 处理。</p>`+ttActs(ttBtn('prodBulkStockDo','确认调整','','primary')),true)
 },
 prodBulkStockDo(){
  const s=ttS(),rows=(s.pick||[]).map(id=>ttFind(tiktokDb.products,id)).filter(p=>p&&ttIn(p.shop))
  const way=ttVal('ttBSWay'),val=Math.round(ttNum('ttBSVal'));if(!rows.length)return notify('请先勾选商品')
  if(!Number.isFinite(val))return notify('请输入有效的整数')
  rows.forEach(p=>{p.stock=Math.max(0,way==='set'?val:p.stock+val);p.updatedAt=pkDay(0)})
  s.pick=[];ttSave();dialog.close();notify('批量调库存完成：'+rows.length+' 个商品');render()
 },
 prodOn(d){
  const p=ttFind(tiktokDb.products,d.key);if(!p)return;if(!ttIn(p.shop))return notify('对象已不在授权范围')
  if(p.status==='审核中')return notify('审核中的商品不可上架，请先等待复审')
  p.status='在售';p.updatedAt=pkDay(0);ttSave();notify('已上架 '+p.name);render()
 },
 prodOff(d){
  const p=ttFind(tiktokDb.products,d.key);if(!p)return;if(!ttIn(p.shop))return notify('对象已不在授权范围')
  p.status='下架';p.updatedAt=pkDay(0);ttSave();notify('已下架 '+p.name);render()
 },
 tplNew(){
  const tab=['商品','物流','定价'].includes(ttS().tab)?ttS().tab:'商品'
  modal('新建模板',`<div class="pkRow">${ttSelF('ttTplType','模板类型',['商品','物流','定价'],tab)}${ttInput('ttTplName','模板名称','例如：欧洲站轻小件模板')}</div><div class="pkRow">${ttInput('ttTplNote','说明','例如：成本 + 运费 + 18% 毛利')}</div>`+ttActs(ttBtn('tplNewDo','创建模板','','primary')),true)
 },
 tplNewDo(){
  const type=ttVal('ttTplType')||'商品',name=ttVal('ttTplName'),note=ttVal('ttTplNote')
  if(!name)return notify('请填写模板名称')
  const prefix=type==='商品'?'TTTPL':type==='物流'?'TTTL':'TTPT'
  const id=prefix+'-'+Date.now().toString().slice(-5)
  tiktokDb.templates.push({id,type,name,note:note||'—',status:'启用',used:0});ttSave();dialog.close();notify('已创建'+type+'模板：'+name);render()
 },
 tplEdit(d){
  const t=ttFind(tiktokDb.templates,d.key);if(!t)return
  modal('编辑模板 · '+esc(t.id),`<div class="pkRow">${ttInput('ttTplName2','模板名称','',t.name)}</div><div class="pkRow">${ttInput('ttTplNote2','说明','',t.note)}</div><p class="hintTxt">${esc(t.type)}模板 · 已被引用 ${t.used} 次，修改只影响后续新建草稿 / 促销。</p>`+ttActs(ttBtn('tplEditDo','保存','','primary')),true)
  ttS().editKey=t.id
 },
 tplEditDo(){
  const t=ttFind(tiktokDb.templates,ttS().editKey);if(!t)return
  const name=ttVal('ttTplName2'),note=ttVal('ttTplNote2');if(!name)return notify('请填写模板名称')
  t.name=name;t.note=note||'—';ttSave();dialog.close();notify('已保存模板 '+t.id);render()
 },
 tplToggle(d){
  const t=ttFind(tiktokDb.templates,d.key);if(!t)return
  t.status=t.status==='启用'?'停用':'启用';ttSave();notify('模板 '+t.name+' → '+t.status);render()
 }
})