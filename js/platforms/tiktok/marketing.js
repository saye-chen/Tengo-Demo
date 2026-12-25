// TikTok Shop · 营销活动：平台活动 / 店铺促销 / 优惠券
// 平台活动报名走四态（可报名 / 已报名 / 报名失败 / 待核实）；报名活动价不得低于成本底线（成本 ÷ (1 − 10%)）。
function ttMarketing(n,sc){
 if(n==='平台活动')return ttActivities(sc)
 if(n==='店铺促销')return ttPromos(sc)
 if(n==='优惠券')return ttCoupons(sc)
 return empty('页面建设中')
}
const ttFloor=p=>Math.round(((p.cost||0)/(1-TT_MIN_MARGIN))*100)/100
// —— 平台活动 ——
function ttActivities(sc){
 const s=ttS(),all=tiktokDb.activities,sub=s.sub==='日历'?'日历':'列表',st=s.f.st||''
 const q=(s.q||'').trim().toLowerCase()
 const head=title('平台活动','TikTok Shop 平台大促报名 · 可报名 / 已报名 / 报名失败 / 待核实 · 列表与日历视图')+
  ttKpi([['可报名',all.filter(a=>a.status==='可报名').length],['已报名',all.filter(a=>a.status==='已报名').length],['报名失败',all.filter(a=>a.status==='报名失败').length],['待核实',all.filter(a=>a.status==='待核实').length],['已结束',all.filter(a=>a.status==='已结束').length]])+
  ttSubs([['列表','列表'],['日历','日历']],sub)
 if(sub==='日历'){
  const list=all.slice().sort((a,b)=>a.from<b.from?-1:1)
  return head+`<article class="card"><h3>平台活动日历</h3>${pkTable(['活动','开始','结束','持续','报名状态','叠加提示'],list.map(a=>{const d=Math.max(1,Math.round((new Date('2026-'+a.to)-new Date('2026-'+a.from))/86400000)+1);return [`<b>${esc(a.name)}</b>`,esc(a.from),esc(a.to),d+' 天',pkBadge(a.status),a.status==='已报名'||a.status==='可报名'?'活动期内店铺促销 / 优惠券可叠加，报名时按活动价核对毛利':'—']}),'暂无活动')}</article>`
 }
 let list=all.filter(a=>!st||a.status===st);if(q)list=list.filter(a=>(a.name+a.id).toLowerCase().includes(q))
 const pg=pkPaged(TT,list)
 return head+ttTabs([['','全部'],['可报名','可报名'],['已报名','已报名'],['报名失败','报名失败'],['待核实','待核实'],['已结束','已结束']].map(([v,l])=>[v,l,v?all.filter(a=>a.status===v).length:all.length]),st)+
  ttTools(pkSearch(TT,'搜索活动名称 / 活动 ID'))+
  pkCard('',pkTable(['活动 ID','活动名称','活动周期','折扣力度','已报名商品','报名店铺数','状态','操作'],pg.rows.map(a=>[esc(a.id),`<b>${esc(a.name)}</b>${a.failReason?`<small class="pkSub" style="color:#c2372b">${esc(a.failReason)}</small>`:''}`,esc(a.from)+' ~ '+esc(a.to),'最高 '+a.discount+'% OFF',esc(a.products),pkNum(a.joined),pkBadge(a.status),ttActCol(ttDetailBtn('act',a.id,'详情'),a.status==='可报名'||a.status==='报名失败'?ttBtn('actJoin',a.status==='报名失败'?'重新报名':'报名',a.id):'',a.status==='待核实'?ttBtn('actQuery','查询结果',a.id):'')]),'该筛选下暂无活动')+pkPager(TT,pg))
}
function ttActDetail(a){
 const joined=a.status==='已报名'
 const ev=joined?pkTable(['商品','活动价','成本底线','校验'],tiktokDb.products.slice(0,3).map(p=>[esc(p.name),ttMoney(Math.round(p.price*(1-a.discount/100)*100)/100),ttMoney(ttFloor(p)),pkTag('通过','ok')]),''):'<p class="muted">尚未报名，无活动商品。</p>'
 modal('活动详情 · '+esc(a.id),pkKv([
  ['活动',esc(a.name)],['活动周期',esc(a.from)+' ~ '+esc(a.to)],['折扣力度','最高 '+a.discount+'% OFF'],['报名资格','店铺评分 ≥ 4.2 · 近 30 天无严重违规（演示）'],['活动价规则',esc(a.note)],['报名状态',pkBadge(a.status)],['已报名商品',esc(a.products)],['报名店铺数',pkNum(a.joined)],['说明',a.failReason?esc(a.failReason):a.status==='待核实'?'报名已提交，平台审核超时，结果未知：请先查询结果，确认失败后再重新报名。':'—']
 ])+`<h4>活动商品</h4>${ev}`+
 ttActs(a.status==='可报名'||a.status==='报名失败'?ttBtn('actJoin',a.status==='报名失败'?'重新报名':'报名活动',a.id,'primary'):a.status==='待核实'?ttBtn('actQuery','重新查询结果',a.id,'primary'):'',true))
}
// —— 店铺促销 ——
function ttPromos(sc){
 const s=ttS(),all=ttInScopeList(tiktokDb.promos),st=s.f.st||''
 let list=all.filter(p=>!st||p.status===st)
 const q=(s.q||'').trim().toLowerCase();if(q)list=list.filter(p=>(p.name+p.id).toLowerCase().includes(q))
 const pg=pkPaged(TT,list)
 return title('店铺促销','TikTok Shop 店铺自建促销：限时秒杀 / 折扣促销 · 草稿 / 进行中 / 已结束 · 新建、编辑、发布、结束')+
  ttKpi([['促销总数',all.length],['进行中',all.filter(p=>p.status==='进行中').length],['草稿',all.filter(p=>p.status==='草稿').length],['已结束',all.filter(p=>p.status==='已结束').length],['参与 SKU',pkNum(pkSum(all.filter(p=>p.status==='进行中'),p=>p.sku))]])+
  ttTabs([['','全部'],['草稿','草稿'],['进行中','进行中'],['已结束','已结束']].map(([v,l])=>[v,l,v?all.filter(p=>p.status===v).length:all.length]),st)+
  ttTools(pkSearch(TT,'搜索促销名称 / 促销 ID')+ttBtn('promoNew','新建促销','','primary'))+
  pkCard('',pkTable(['促销 ID','促销名称','店铺','类型','折扣','SKU 数','已售','周期','状态','操作'],pg.rows.map(p=>[esc(p.id),`<b>${esc(p.name)}</b>`,ttShopCell(p.shop),pkTag(p.type,p.type==='限时秒杀'?'bad':'info'),p.discount+'% OFF',pkNum(p.sku),pkNum(p.sold),esc(p.from)+' ~ '+esc(p.to),pkBadge(p.status),ttActCol(ttDetailBtn('promo',p.id,'详情'),p.status==='草稿'?ttBtn('promoPub','发布',p.id):'',p.status!=='已结束'?ttBtn('promoEdit','编辑',p.id):'',p.status==='进行中'?ttBtn('promoEnd','结束',p.id):'')]),'该筛选下暂无促销')+pkPager(TT,pg))
}
function ttPromoDetail(p){
 const ps=tiktokDb.products.filter(x=>x.shop===p.shop).slice(0,Math.max(1,Math.min(p.sku||1,6)))
 modal('促销详情 · '+esc(p.id),pkKv([
  ['促销',esc(p.name)],['店铺',ttShopCell(p.shop)],['类型',esc(p.type)],['折扣',p.discount+'% OFF'],['周期',esc(p.from)+' ~ '+esc(p.to)],['SKU 数',pkNum(p.sku)],['已售',pkNum(p.sold)],['状态',pkBadge(p.status)]
 ])+`<h4>参与 SKU（展示前 ${ps.length} 个）</h4>`+pkTable(['商品','原价','促销价','库存'],ps.map(x=>[esc(x.name),ttMoney(x.price),ttMoney(Math.round(x.price*(1-p.discount/100)*100)/100),pkNum(x.stock)]),'暂无参与商品'),true)
}
// —— 优惠券 ——
function ttCoupons(sc){
 const s=ttS(),all=ttInScopeList(tiktokDb.coupons),st=s.f.st||''
 let list=all.filter(c=>!st||c.status===st)
 const q=(s.q||'').trim().toLowerCase();if(q)list=list.filter(c=>(c.name+c.id+c.rule).toLowerCase().includes(q))
 const pg=pkPaged(TT,list),claimed=pkSum(all,c=>c.claimed),used=pkSum(all,c=>c.used)
 return title('优惠券','TikTok Shop 店铺优惠券 · 进行中 / 已停用 / 已结束 · 门槛、面额、总量与核销率')+
  ttKpi([['优惠券总数',all.length],['进行中',all.filter(c=>c.status==='进行中').length],['已领取',pkNum(claimed)],['已使用',pkNum(used)],['核销率',ttPct1(claimed?used/claimed:0)]])+
  ttTabs([['','全部'],['进行中','进行中'],['已停用','已停用'],['已结束','已结束']].map(([v,l])=>[v,l,v?all.filter(c=>c.status===v).length:all.length]),st)+
  ttTools(pkSearch(TT,'搜索券名称 / 规则 / 券 ID')+ttBtn('couponNew','新建优惠券','','primary'))+
  pkCard('',pkTable(['券 ID','券名称','店铺','规则','总量','已领取','已使用','核销率','有效期','状态','操作'],pg.rows.map(c=>[esc(c.id),`<b>${esc(c.name)}</b>`,ttShopCell(c.shop),esc(c.rule),pkNum(c.total),pkNum(c.claimed),pkNum(c.used),ttPct1(c.claimed?c.used/c.claimed:0),esc(c.from)+' ~ '+esc(c.to),pkBadge(c.status),ttActCol(ttDetailBtn('coupon',c.id,'明细'),c.status==='进行中'?ttBtn('couponEdit','编辑',c.id):'',c.status==='进行中'?ttBtn('couponStop','停用',c.id):'')]),'该筛选下暂无优惠券')+pkPager(TT,pg))
}
function ttCouponDetail(c){
 modal('优惠券明细 · '+esc(c.id),pkKv([
  ['券名称',esc(c.name)],['店铺',ttShopCell(c.shop)],['规则',esc(c.rule)],['使用门槛',c.minSpend?('满 '+ttMoney(c.minSpend)+' 可用'):'无门槛'],['面额',ttMoney(c.amount)],['发放总量',pkNum(c.total)],['每人限领',c.perUser+' 张'],['已领取',pkNum(c.claimed)],['已使用',pkNum(c.used)],['核销率',ttPct1(c.claimed?c.used/c.claimed:0)],['有效期',esc(c.from)+' ~ '+esc(c.to)],['状态',pkBadge(c.status)]
 ])+`<h4>效果明细（演示：按领取量生成的近 5 条领取记录）</h4>`+pkTable(['买家','领取时间','状态'],tiktokDb.orders.slice(0,5).map((o,i)=>[esc(o.buyer),esc(pkDay(-i)),pkTag(i<3?'已使用':'已领取',i<3?'ok':'info')]),''),true)
}
// —— 写操作 ——
Object.assign(TTD,{
 actJoin(d){
  const a=ttFind(tiktokDb.activities,d.key);if(!a)return notify('活动不存在')
  if(!['可报名','报名失败'].includes(a.status))return notify('该活动当前状态为「'+a.status+'」，不可报名')
  if(!ttScoped().length)return notify('当前范围没有已授权店铺')
  const ps=ttScoped().flatMap(sh=>tiktokDb.products.filter(p=>p.shop===sh.i&&p.status==='在售').map(p=>[p.id,`${ttShop(sh.i).short} · ${p.name}（底线 ${ttMoney(ttFloor(p))}）`]))
  if(!ps.length)return notify('没有在售商品可报名')
  modal('报名活动 · '+esc(a.name),`<div class="pkRow">${ttShopSel('ttAShop')}${ttSelF('ttAProd','报名商品',ps)}${ttInput('ttAPrice','活动价 (USD)','','','number')}</div>
   <p class="hintTxt">${esc(a.note)}；当前活动最高 ${a.discount}% OFF。提交时按所选商品成本底线校验，低于底线不可报名。</p>`+ttActs(ttBtn('actJoinDo','提交报名','','primary')),true)
  ttS().editKey=a.id
 },
 actJoinDo(){
  const a=ttFind(tiktokDb.activities,ttS().editKey);if(!a)return notify('活动不存在')
  if(!['可报名','报名失败'].includes(a.status))return notify('该活动当前状态为「'+a.status+'」，不可报名')
  const shop=+ttVal('ttAShop'),pid=ttVal('ttAProd'),price=ttNum('ttAPrice')
  if(!ttIn(shop))return notify('请选择授权范围内的店铺')
  const p=ttFind(tiktokDb.products,pid);if(!p)return notify('报名商品不存在')
  if(!(price>0))return notify('活动价必须大于 0')
  const floor=ttFloor(p)
  if(price<floor)return notify(`活动价 ${ttMoney(price)} 低于成本底线 ${ttMoney(floor)}（成本 ÷ 0.9），不可报名`)
  a.status='已报名';a.products='1 款';a.joined=(a.joined||0)+1;a.failReason=''
  ttSave();dialog.close();notify('已报名「'+a.name+'」，报名商品：'+p.name+' @ '+ttMoney(price));render()
 },
 actQuery(d){
  const a=ttFind(tiktokDb.activities,d.key);if(!a)return notify('活动不存在')
  if(a.status!=='待核实')return notify('只有待核实状态可以查询报名结果')
  a.status='已报名';a.failReason='';ttSave();notify('查询结果：活动「'+a.name+'」报名成功');render()
 },
 promoNew(){
  if(!ttScoped().length)return notify('当前范围没有已授权店铺')
  modal('新建促销',`<div class="pkRow">${ttShopSel('ttPRShop')}${ttInput('ttPRName','促销名称','例如：圣诞限时秒杀')}</div>
   <div class="pkRow">${ttSelF('ttPRType','促销类型',['限时秒杀','折扣'])}${ttInput('ttPRDisc','折扣 (%)','15','','number')}${ttInput('ttPRSku','参与 SKU 数','3','','number')}</div>
   <div class="pkRow">${ttInput('ttPRFrom','开始日期 (MM-DD)',pkDay(0))}${ttInput('ttPRTo','结束日期 (MM-DD)',pkDay(5))}${ttSelF('ttPRGo','创建后',[['进行中','立即开始'],['草稿','保存为草稿']])}</div>`+ttActs(ttBtn('promoNewDo','创建促销','','primary')),true)
 },
 promoNewDo(){
  const shop=+ttVal('ttPRShop'),name=ttVal('ttPRName'),type=ttVal('ttPRType'),disc=ttNum('ttPRDisc'),sku=Math.round(ttNum('ttPRSku')),from=ttVal('ttPRFrom'),to=ttVal('ttPRTo'),go=ttVal('ttPRGo')
  if(!ttIn(shop))return notify('请选择授权范围内的店铺')
  if(!name)return notify('请填写促销名称')
  if(!(disc>0&&disc<90))return notify('折扣应在 1–89% 之间')
  if(!(sku>0))return notify('参与 SKU 数必须大于 0')
  if(!/^\d{2}-\d{2}$/.test(from)||!/^\d{2}-\d{2}$/.test(to))return notify('起止日期格式应为 MM-DD')
  if(to<from)return notify('结束日期不能早于开始日期')
  tiktokDb.promos.unshift({id:'TTPR-'+(++tiktokDb.seq.promo),shop,name,type,discount:Math.round(disc),sku,from,to,status:go==='草稿'?'草稿':'进行中',sold:0})
  ttSave();dialog.close();notify('已创建促销：'+name);render()
 },
 promoEdit(d){
  const p=ttFind(tiktokDb.promos,d.key);if(!p||!ttIn(p.shop))return notify('促销不存在或不在授权范围')
  if(p.status==='已结束')return notify('已结束的促销不可编辑')
  modal('编辑促销 · '+esc(p.id),`<div class="pkRow">${ttInput('ttPE1','促销名称','',p.name)}${ttInput('ttPE2','折扣 (%)','',p.discount,'number')}</div><div class="pkRow">${ttInput('ttPE3','参与 SKU 数','',p.sku,'number')}${ttInput('ttPE4','结束日期 (MM-DD)','',p.to)}</div>`+ttActs(ttBtn('promoEditDo','保存','','primary')),true)
  ttS().editKey=p.id
 },
 promoEditDo(){
  const p=ttFind(tiktokDb.promos,ttS().editKey);if(!p||!ttIn(p.shop))return notify('促销不存在或不在授权范围')
  if(p.status==='已结束')return notify('已结束的促销不可编辑')
  const name=ttVal('ttPE1'),disc=ttNum('ttPE2'),sku=Math.round(ttNum('ttPE3')),to=ttVal('ttPE4')
  if(!name)return notify('请填写促销名称');if(!(disc>0&&disc<90))return notify('折扣应在 1–89% 之间');if(!(sku>0))return notify('参与 SKU 数必须大于 0');if(!/^\d{2}-\d{2}$/.test(to))return notify('结束日期格式应为 MM-DD')
  p.name=name;p.discount=Math.round(disc);p.sku=sku;p.to=to;ttSave();dialog.close();notify('已保存促销 '+p.id);render()
 },
 promoPub(d){
  const p=ttFind(tiktokDb.promos,d.key);if(!p||!ttIn(p.shop))return notify('促销不存在或不在授权范围')
  if(p.status!=='草稿')return notify('只有草稿可以发布')
  if(!(p.sku>0))return notify('参与 SKU 数为 0，请先编辑补充')
  p.status='进行中';ttSave();notify('已发布促销：'+p.name);render()
 },
 promoEnd(d){
  const p=ttFind(tiktokDb.promos,d.key);if(!p||!ttIn(p.shop))return notify('促销不存在或不在授权范围')
  if(p.status!=='进行中')return notify('只有进行中的促销可以结束')
  modal('结束促销 · '+esc(p.id),'<p>结束后促销价恢复为商品原价，活动期间已成交订单不受影响。</p>'+ttActs(ttBtn('promoEndDo','确认结束','','primary')),false)
  ttS().editKey=p.id
 },
 promoEndDo(){
  const p=ttFind(tiktokDb.promos,ttS().editKey);if(!p||!ttIn(p.shop))return notify('促销不存在或不在授权范围')
  if(p.status!=='进行中')return notify('只有进行中的促销可以结束')
  p.status='已结束';ttSave();dialog.close();notify('已结束促销 '+p.id);render()
 },
 couponNew(){
  if(!ttScoped().length)return notify('当前范围没有已授权店铺')
  modal('新建优惠券',`<div class="pkRow">${ttShopSel('ttCNShop')}${ttInput('ttCNName','券名称','例如：圣诞满减券')}</div>
   <div class="pkRow">${ttInput('ttCNMin','使用门槛满 (USD，0 为无门槛)','30','0','number')}${ttInput('ttCNAmt','面额 (USD)','5','','number')}</div>
   <div class="pkRow">${ttInput('ttCNTotal','发放总量','500','','number')}${ttInput('ttCNPer','每人限领','1','','number')}</div>
   <div class="pkRow">${ttInput('ttCNFrom','开始日期 (MM-DD)',pkDay(0))}${ttInput('ttCNTo','结束日期 (MM-DD)',pkDay(10))}</div>`+ttActs(ttBtn('couponNewDo','创建优惠券','','primary')),true)
 },
 couponNewDo(){
  const shop=+ttVal('ttCNShop'),name=ttVal('ttCNName'),min=ttNum('ttCNMin'),amt=ttNum('ttCNAmt'),total=Math.round(ttNum('ttCNTotal')),per=Math.round(ttNum('ttCNPer')),from=ttVal('ttCNFrom'),to=ttVal('ttCNTo')
  if(!ttIn(shop))return notify('请选择授权范围内的店铺')
  if(!name)return notify('请填写券名称')
  if(!(min>=0))return notify('使用门槛不能为负')
  if(!(amt>0))return notify('面额必须大于 0')
  if(min>0&&amt>=min)return notify('面额应小于使用门槛')
  if(!(total>0)||!(per>0))return notify('发放总量与每人限领必须大于 0')
  if(!/^\d{2}-\d{2}$/.test(from)||!/^\d{2}-\d{2}$/.test(to))return notify('起止日期格式应为 MM-DD')
  if(to<from)return notify('结束日期不能早于开始日期')
  tiktokDb.coupons.unshift({id:'TTCN-'+(++tiktokDb.seq.coupon),shop,name,rule:min>0?('满 $'+min+' 减 $'+amt):('无门槛 $'+amt),minSpend:min,amount:amt,total,perUser:per,claimed:0,used:0,from,to,status:'进行中'})
  ttSave();dialog.close();notify('已创建优惠券：'+name);render()
 },
 couponEdit(d){
  const c=ttFind(tiktokDb.coupons,d.key);if(!c||!ttIn(c.shop))return notify('优惠券不存在或不在授权范围')
  if(c.status!=='进行中')return notify('只有进行中的优惠券可以编辑')
  modal('编辑优惠券 · '+esc(c.id),`<div class="pkRow">${ttInput('ttCE1','券名称','',c.name)}${ttInput('ttCE2','面额 (USD)','',c.amount,'number')}</div><div class="pkRow">${ttInput('ttCE3','发放总量','',c.total,'number')}${ttInput('ttCE4','结束日期 (MM-DD)','',c.to)}</div><p class="hintTxt">已领取 ${c.claimed} 张，修改面额不影响已领取的券。</p>`+ttActs(ttBtn('couponEditDo','保存','','primary')),true)
  ttS().editKey=c.id
 },
 couponEditDo(){
  const c=ttFind(tiktokDb.coupons,ttS().editKey);if(!c||!ttIn(c.shop))return notify('优惠券不存在或不在授权范围')
  if(c.status!=='进行中')return notify('只有进行中的优惠券可以编辑')
  const name=ttVal('ttCE1'),amt=ttNum('ttCE2'),total=Math.round(ttNum('ttCE3')),to=ttVal('ttCE4')
  if(!name)return notify('请填写券名称');if(!(amt>0))return notify('面额必须大于 0');if(c.minSpend>0&&amt>=c.minSpend)return notify('面额应小于使用门槛');if(!(total>0))return notify('发放总量必须大于 0');if(!/^\d{2}-\d{2}$/.test(to))return notify('结束日期格式应为 MM-DD')
  c.name=name;c.amount=amt;c.rule=c.minSpend>0?('满 $'+c.minSpend+' 减 $'+amt):('无门槛 $'+amt);c.total=total;c.to=to;ttSave();dialog.close();notify('已保存优惠券 '+c.id);render()
 },
 couponStop(d){
  const c=ttFind(tiktokDb.coupons,d.key);if(!c||!ttIn(c.shop))return notify('优惠券不存在或不在授权范围')
  if(c.status!=='进行中')return notify('只有进行中的优惠券可以停用')
  modal('停用优惠券 · '+esc(c.id),'<p>停用后买家无法再领取，已领取的券同步失效。</p>'+ttActs(ttBtn('couponStopDo','确认停用','','primary')),false)
  ttS().editKey=c.id
 },
 couponStopDo(){
  const c=ttFind(tiktokDb.coupons,ttS().editKey);if(!c||!ttIn(c.shop))return notify('优惠券不存在或不在授权范围')
  if(c.status!=='进行中')return notify('只有进行中的优惠券可以停用')
  c.status='已停用';ttSave();dialog.close();notify('已停用优惠券 '+c.id);render()
 }
})