// 美客多 Mercado Libre 页面模块：经营概览（含卖家信誉）/ 商品管理 / 营销活动 / 广告投放 / 客户运营（问答·评价·会话）/ 订单与履约 / 财务对账
const ML='mercado'
const mlS=()=>pkS(ML)
const mlInput=(id,label,ph,val,type)=>`<label>${label}<input id="${id}" type="${type||'text'}" placeholder="${esc(ph||'')}" value="${esc(val??'')}"></label>`
const mlSelF=(id,label,opts,cur)=>`<label>${label}<select id="${id}">${opts.map(o=>{const [v,l]=Array.isArray(o)?o:[o,o];return `<option value="${esc(v)}" ${String(v)===String(cur??'')?'selected':''}>${esc(l)}</option>`}).join('')}</select></label>`
const mlBtn=(cmd,label,key,cls='text')=>`<button class="${cls}" data-act="pfDo" data-p="${ML}" data-k="${cmd}" ${key!==undefined?`data-key="${esc(key)}"`:''}>${label}</button>`
function mlShopCell(i){const s=mlShop(i);return `<div class="store"><i class="c${i%4}">${esc(s.code)}</i>${esc(s.short)}</div>`}
const mlRepTag=sh=>pkTag(sh.rep.level,sh.rep.level==='绿色'?'ok':sh.rep.level==='黄色'?'warn':sh.rep.level==='橙色'?'bad':'')

// —— 经营概览 ——
function mlOverview(n,sc){
 const b=mlBoard()
 if(n==='经营看板'){
  const trend=mlDays7.map(d=>[d,pkSum(mercadoDb.orders.filter(o=>sc.has(o.shop)&&o.date===d&&o.status!=='已取消'),o=>o.amount)])
  const shops=mlScoped().map(sh=>{const os=mercadoDb.orders.filter(o=>o.shop===sh.i&&o.status!=='已取消');return [mlShopCell(sh.i)+' '+mlRepTag(sh),pkNum(os.length),mlMoney(pkSum(os,o=>o.amount))]})
  return title('经营看板','美客多运营口径 · 金额折算 MXN · 广告花费与广告投放同源，未回答问答来自客户运营')+
   pkKpi([['成交金额',mlMoney(b.gmv),'近 14 天有效订单'],['订单数',pkNum(b.cnt)],['广告花费',mlMoney(b.spend),'7 天 · Mercado Ads'],['广告 ROAS',(b.spend?b.adGmv/b.spend:0).toFixed(2)],['未回答问答',b.unanswered],['绿色信誉店铺',b.green+' / '+mlScoped().length]])+
   pkCard('近 7 天成交金额',pkChart(trend,0,v=>v===Math.max(...trend.map(x=>x[1]))?'hi':''))+
   pkCard('按店铺',pkTable(['店铺','订单数','成交金额'],shops,'当前范围暂无店铺'))
 }
 if(n==='商品分析'){
  const s=mlS(),q=(s.q||'').trim().toLowerCase()
  const gmv={};mercadoDb.orders.forEach(o=>{if(!sc.has(o.shop)||o.status==='已取消'||o.status==='已退款')return;const m=gmv[o.productId]||(gmv[o.productId]={qty:0,gmv:0});m.qty+=o.qty;m.gmv+=o.amount})
  let list=mercadoDb.products.filter(p=>sc.has(p.shop))
  if(s.f.st)list=list.filter(p=>p.status===s.f.st)
  if(s.f.q)list=list.filter(p=>p.quality===s.f.q)
  if(q)list=list.filter(p=>(p.name+p.sku+p.cat).toLowerCase().includes(q))
  list=list.slice().sort((a,x)=>(gmv[x.id]?.gmv||0)-(gmv[a.id]?.gmv||0))
  const pg=pkPaged(ML,list)
  return title('商品分析','美客多商品表现与 Listing 质量')+
   `<div class="filters toolbar">${pkChips(ML,'st',[['','全部'],['在售','在售'],['审核中','审核中'],['下架','下架']],s.f.st)}${pkChips(ML,'q',[['','全部质量'],['优质','优质'],['良好','良好'],['一般','一般']],s.f.q)}${pkSearch(ML,'搜索商品 / SKU')}</div>`+
   pkCard('',pkTable(['商品','类目','店铺','价格','库存','销量','GMV','Listing 质量','状态'],pg.rows.map(p=>{const m=gmv[p.id]||{qty:0,gmv:0};return [`<b>${esc(p.name)}</b><small class="pkSub">${esc(p.sku)}</small>`,esc(p.cat),mlShopCell(p.shop),mlMoney(p.price),pkNum(p.stock),pkNum(m.qty),mlMoney(m.gmv),pkTag(p.quality,p.quality==='优质'?'ok':p.quality==='一般'?'warn':'info'),pkBadge(p.status)]}))+pkPager(ML,pg))
 }
 if(n==='流量分析'){
  const prods=mercadoDb.products.filter(p=>sc.has(p.shop))
  const rows=prods.slice(0,10).map((p,i)=>{const vis=Math.round(2000+pkRand(i+51)*48000),cli=Math.round(vis*(0.02+pkRand(i+53)*0.06)),ord=Math.max(1,Math.round(cli*(0.04+pkRand(i+55)*0.08)));return [esc(p.name),mlShopCell(p.shop),pkNum(vis),pkNum(cli),pkPct(cli/vis),pkNum(ord),pkPct(ord/cli)]})
  return title('流量分析','商品曝光 → 点击 → 成交漏斗（演示口径，按商品聚合）')+
   pkKpi([['总曝光',pkNum(pkSum(rows,r=>+String(r[2]).replace(/,/g,'')))],['平均点击率','4.9%','曝光 → 点击'],['平均转化率','7.6%','点击 → 成交']])+
   pkCard('商品流量 TOP 10',pkTable(['商品','店铺','曝光','点击','点击率','订单','转化率'],rows))
 }
 // 卖家信誉
 return title('卖家信誉','美客多 Reputation：投诉率 / 延迟发货率 / 取消率决定信誉颜色（绿色 = 优质卖家）')+
  pkKpi([['绿色店铺',b.green],['黄色店铺',b.yellow],['橙色店铺',mlScoped().filter(s=>s.rep.level==='橙色').length],['平均评分',(mlScoped().filter(s=>s.rep.score).reduce((a,s)=>a+s.rep.score,0)/Math.max(1,mlScoped().filter(s=>s.rep.score).length)).toFixed(2)]])+
  pkCard('',pkTable(['店铺','信誉等级','综合评分','投诉率','延迟发货率','取消率','指标判定'],mlScoped().map(sh=>{const r=sh.rep;const bad=r.claims>0.04||r.late>0.06||r.cancel>0.02;return [`${mlShopCell(sh.i)}`,mlRepTag(sh),r.score?r.score.toFixed(1):'—',pkPct(r.claims),pkPct(r.late),pkPct(r.cancel),bad?pkTag('需改善','warn'):pkTag('达标','ok')]}),'当前范围暂无店铺'))
}

// —— 商品管理 ——
function mlProducts(n,sc){
 const s=mlS(),db=mercadoDb,q=(s.q||'').trim().toLowerCase()
 if(n==='采集箱'){
  let list=db.drafts.filter(d=>sc.has(d.shop))
  if(s.f.st)list=list.filter(d=>d.status===s.f.st)
  if(q)list=list.filter(d=>(d.name+d.id).toLowerCase().includes(q))
  const pg=pkPaged(ML,list)
  return title('采集箱','美客多商品草稿 · 发布走店铺级商品接口口径')+
   `<div class="filters toolbar">${pkChips(ML,'st',[['','全部'],['编辑中','编辑中'],['待发布','待发布'],['发布中','发布中'],['发布失败','发布失败'],['已发布','已发布']],s.f.st)}${pkSearch(ML,'搜索草稿 / 商品名称')}<button class="primary" data-act="pfDo" data-p="${ML}" data-k="draftNew">新建草稿</button></div>`+
   pkCard('',pkTable(['草稿 ID','商品','店铺','价格','库存','状态','更新时间','操作'],pg.rows.map(d=>[esc(d.id),`<b>${esc(d.name)}</b><small class="pkSub">${esc(d.cat||'未分类')}</small>`,mlShopCell(d.shop),mlMoney(d.price),pkNum(d.stock),`${pkBadge(d.status)}${d.failReason?`<small class="pkSub">${esc(d.failReason)}</small>`:''}`,esc(d.updatedAt),mlBtn('draftEdit','编辑',d.id)+mlBtn('draftPub','发布',d.id)+mlBtn('draftDel','删除',d.id)]),pg))
 }
 if(n==='在线商品'){
  let list=db.products.filter(p=>sc.has(p.shop))
  if(s.f.st)list=list.filter(p=>p.status===s.f.st)
  if(q)list=list.filter(p=>(p.name+p.sku+p.cat).toLowerCase().includes(q))
  const pg=pkPaged(ML,list)
  return title('在线商品','美客多店铺商品 · 改价 / 改库存 / 上下架')+
   `<div class="filters toolbar">${pkChips(ML,'st',[['','全部'],['在售','在售'],['审核中','审核中'],['下架','下架']],s.f.st)}${pkSearch(ML,'搜索商品 / SKU')}</div>`+
   pkCard('',pkTable(['商品','店铺','价格','库存','Listing 质量','状态','操作'],pg.rows.map(p=>[`<b>${esc(p.name)}</b><small class="pkSub">${esc(p.sku)} · ${esc(p.cat)}</small>`,mlShopCell(p.shop),mlMoney(p.price),pkNum(p.stock),pkTag(p.quality,p.quality==='优质'?'ok':p.quality==='一般'?'warn':'info'),pkBadge(p.status),mlBtn('prodPrice','改价',p.id)+mlBtn('prodStock','改库存',p.id)+(p.status==='下架'?mlBtn('prodOn','上架',p.id):p.status==='在售'?mlBtn('prodOff','下架',p.id):'')]),pg))
 }
 if(n==='发布记录'){
  let list=db.tasks.filter(t=>sc.has(t.shop))
  if(s.f.st)list=list.filter(t=>t.status===s.f.st)
  const pg=pkPaged(ML,list)
  return title('发布记录','发布任务按店铺拆条：处理中 / 成功 / 失败 / 待核实')+
   `<div class="filters toolbar">${pkChips(ML,'st',[['','全部'],['处理中','处理中'],['成功','成功'],['失败','失败'],['待核实','待核实']],s.f.st)}</div>`+
   pkCard('',pkTable(['任务 ID','商品','店铺','状态','提交人','提交时间','失败原因','操作'],pg.rows.map(t=>[esc(t.id),esc(t.name),mlShopCell(t.shop),pkBadge(t.status),esc(t.submittedBy),esc(t.submittedAt),t.failReason?esc(t.failReason)+(t.errorCode?`<small class="pkSub">错误码 ${esc(t.errorCode)}</small>`:''):'—',(t.status==='失败'?mlBtn('taskRetry','重新发布',t.id):'')+(t.status==='处理中'||t.status==='待核实'?mlBtn('taskQuery','查询结果',t.id):'')||'—']),pg))
 }
 const tab=s.tab||'商品'
 return title('模板管理','美客多本地模板：商品模板引用物流 / 定价模板')+
  `<div class="filters">${['商品','物流','定价'].map(t=>`<button class="${tab===t?'active':''}" data-act="pfTab" data-p="${ML}" data-k="${t}">${t}模板</button>`).join('')}</div>`+
  pkCard('',pkTable(['模板 ID','名称','说明','引用','状态','操作'],db.templates.filter(t=>t.type===tab).map(t=>[esc(t.id),esc(t.name),esc(t.note),t.used+' 次',pkBadge(t.status),mlBtn('tplToggle',t.status==='启用'?'停用':'启用',t.id)])))
}

// —— 营销活动 ——
function mlMarketing(n,sc){
 const s=mlS(),db=mercadoDb
 if(n==='平台活动'){
  let list=db.activities
  if(s.f.st)list=list.filter(a=>a.status===s.f.st)
  return title('平台活动','美客多平台活动报名（Hot Sale / Buen Fin 等）')+
   `<div class="filters toolbar">${pkChips(ML,'st',[['','全部'],['可报名','可报名'],['已报名','已报名'],['已结束','已结束']],s.f.st)}</div>`+
   pkCard('',pkTable(['活动 ID','活动名称','生效期','让利要求','状态','说明','操作'],list.map(a=>[esc(a.id),esc(a.name),esc(a.from)+' ~ '+esc(a.to),'≥ '+a.discount+'%',pkBadge(a.status),esc(a.note),a.status==='可报名'?mlBtn('actJoin','报名',a.id):'—'])))
 }
 if(n==='卖家促销'){
  const pg=pkPaged(ML,db.promos.filter(x=>sc.has(x.shop)))
  return title('卖家促销','折扣 / 满减')+
   `<div class="filters toolbar"><button class="primary" data-act="pfDo" data-p="${ML}" data-k="promoNew">新建促销</button></div>`+
   pkCard('',pkTable(['促销 ID','名称','店铺','类型','折扣','商品数','生效期','状态','操作'],pg.rows.map(x=>[esc(x.id),esc(x.name),mlShopCell(x.shop),esc(x.type),x.discount+'%',pkNum(x.sku),esc(x.from)+' ~ '+esc(x.to),pkBadge(x.status),x.status==='进行中'?mlBtn('promoEnd','结束',x.id):'—']),pg))
 }
 const pg=pkPaged(ML,db.coupons.filter(x=>sc.has(x.shop)))
 return title('优惠券','店铺优惠券')+
  `<div class="filters toolbar"><button class="primary" data-act="pfDo" data-p="${ML}" data-k="couponNew">新建优惠券</button></div>`+
  pkCard('',pkTable(['券 ID','名称','店铺','规则','领取','使用','生效期','状态','操作'],pg.rows.map(x=>[esc(x.id),esc(x.name),mlShopCell(x.shop),esc(x.rule),pkNum(x.claimed),pkNum(x.used),esc(x.from)+' ~ '+esc(x.to),pkBadge(x.status),x.status==='进行中'?mlBtn('couponOff','停用',x.id):'—']),pg))
}

// —— 广告投放 ——
function mlAds(sc){
 const s=mlS(),db=mercadoDb
 let list=db.campaigns.filter(c=>sc.has(c.shop))
 if(s.f.st)list=list.filter(c=>c.status===s.f.st)
 const pg=pkPaged(ML,list),all=db.campaigns.filter(c=>sc.has(c.shop))
 const spend=pkSum(all,c=>c.spend7),gmv=pkSum(all,c=>c.gmv7)
 return title('广告投放','Mercado Ads（商品广告 / 品牌广告）· 7 天口径')+
  pkKpi([['7 天花费',mlMoney(spend)],['7 天成交',mlMoney(gmv)],['ROAS',(spend?gmv/spend:0).toFixed(2)],['运行中',all.filter(c=>c.status==='运行中').length+' 个']])+
  `<div class="filters toolbar">${pkChips(ML,'st',[['','全部'],['运行中','运行中'],['已暂停','已暂停'],['已结束','已结束']],s.f.st)}<button class="primary" data-act="pfDo" data-p="${ML}" data-k="adNew">新建广告</button></div>`+
  pkCard('',pkTable(['广告 ID','名称','店铺','类型','状态','日预算','7 天花费','7 天成交','ROAS','操作'],pg.rows.map(c=>[esc(c.id),esc(c.name),mlShopCell(c.shop),esc(c.type),pkBadge(c.status),mlMoney(c.budget),mlMoney(c.spend7),mlMoney(c.gmv7),c.roas.toFixed(2),pkDetail(ML,'ad',c.id,'明细')+(c.status==='运行中'?mlBtn('adToggle','暂停',c.id):c.status==='已暂停'?mlBtn('adToggle','恢复',c.id):'')+mlBtn('adBudget','调预算',c.id)]),pg))
}

// —— 客户运营 ——
function mlService(n,sc){
 const s=mlS(),db=mercadoDb,q=(s.q||'').trim().toLowerCase()
 if(n==='买家问答'){
  let list=db.questions.filter(x=>sc.has(x.shop))
  if(s.f.st)list=list.filter(x=>x.status===s.f.st)
  if(q)list=list.filter(x=>(x.product+x.text).toLowerCase().includes(q))
  const pg=pkPaged(ML,list)
  return title('买家问答','美客多 Q&A · 未回答会影响转化与信誉，建议 24 小时内回复')+
   `<div class="filters toolbar">${pkChips(ML,'st',[['','全部'],['未回答','未回答'],['已回答','已回答']],s.f.st)}${pkSearch(ML,'搜索商品 / 提问')}</div>`+
   pkCard('',pkTable(['问题 ID','商品','店铺','买家','提问','回答','状态','日期','操作'],pg.rows.map(x=>[esc(x.id),esc(x.product),mlShopCell(x.shop),esc(x.buyer),esc(x.text),x.answer?esc(x.answer):'—',pkBadge(x.status),esc(x.date),x.status==='未回答'?mlBtn('ans','回答',x.id):'—']),pg))
 }
 if(n==='评价管理'){
  let list=db.reviews.filter(x=>sc.has(x.shop))
  if(s.f.st)list=list.filter(x=>x.status===s.f.st)
  const pg=pkPaged(ML,list)
  return title('评价管理','商品评价与卖家回复')+
   `<div class="filters toolbar">${pkChips(ML,'st',[['','全部'],['未回复','未回复'],['已回复','已回复']],s.f.st)}</div>`+
   pkCard('',pkTable(['评价 ID','商品','店铺','买家','评分','评价','回复','状态','操作'],pg.rows.map(x=>[esc(x.id),esc(x.product),mlShopCell(x.shop),esc(x.buyer),pkStars(x.rating),esc(x.text),x.reply?esc(x.reply):'—',pkBadge(x.status),x.status==='未回复'?mlBtn('reply','回复',x.id):'—']),pg))
 }
 const pg=pkPaged(ML,db.chats.filter(x=>sc.has(x.shop)))
 return title('会话','买家会话（售前 / 售后）')+
  pkCard('',pkTable(['会话 ID','店铺','买家','主题','最近消息','状态','日期','操作'],pg.rows.map(x=>[esc(x.id),mlShopCell(x.shop),esc(x.buyer),esc(x.topic),esc(x.msgs[x.msgs.length-1][1]),pkBadge(x.status),esc(x.date),mlBtn('chatSend',x.status==='待回复'?'回复':'继续沟通',x.id)]),pg))
}

// —— 订单与履约 ——
function mlOrders(n,sc){
 const s=mlS(),db=mercadoDb,q=(s.q||'').trim().toLowerCase()
 const base=db.orders.filter(o=>sc.has(o.shop))
 if(n==='订单'){
  let list=base.filter(o=>!s.f.st||o.status===s.f.st)
  if(q)list=list.filter(o=>(o.id+o.buyer+o.product).toLowerCase().includes(q))
  const pg=pkPaged(ML,list)
  return title('订单','美客多订单 · 物流方式 Mercado Envíos / 自发货')+
   `<div class="filters toolbar">${pkChips(ML,'st',[['','全部'],['待发货','待发货'],['待揽收','待揽收'],['已发货','已发货'],['部分退款','部分退款'],['已完成','已完成'],['已退款','已退款']],s.f.st)}${pkSearch(ML,'搜索订单 / 买家 / 商品')}</div>`+
   pkCard('',pkTable(['订单号','店铺','买家','商品','数量','金额','物流','状态','日期','操作'],pg.rows.map(o=>[esc(o.id),mlShopCell(o.shop),esc(o.buyer),esc(o.product),o.qty,mlMoney(o.amount),esc(o.ship),pkBadge(o.status),esc(o.date),pkDetail(ML,'order',o.id,'详情')+pkFulOrderButton(mlFlow,o)]),pg))
 }
 if(n==='发货'){
  const list=base.filter(o=>o.status==='待发货'),pg=pkPaged(ML,list)
  return title('发货','待交接订单 · 仅处理卖家可操作的包裹，交接后到订单页模拟揽收')+
   `<div class="filters toolbar"><span class="muted">待发货 ${list.length} 单</span><button class="primary" data-act="pfDo" data-p="${ML}" data-k="ordBulkShip">核对当前页发货</button></div>`+
   pkCard('',pkTable(['订单号','店铺','买家','商品','数量','金额','物流','日期','操作'],pg.rows.map(o=>[esc(o.id),mlShopCell(o.shop),esc(o.buyer),esc(o.product),o.qty,mlMoney(o.amount),esc(o.ship),esc(o.date),pkFulOrderButton(mlFlow,o)]),pg))
 }
 let list=db.returns.filter(r=>sc.has(r.shop))
 if(s.f.st)list=list.filter(r=>r.status===s.f.st)
 const pg=pkPaged(ML,list)
 return title('退货','美客多退货 / 售后')+
  `<div class="filters toolbar">${pkChips(ML,'st',[['','全部'],['待处理','待处理'],['已同意','已同意'],['已收退件','已收退件'],['已退款','已退款'],['已拒绝','已拒绝']],s.f.st)}</div>`+
  pkCard('',pkTable(['退货 ID','订单号','店铺','商品','原因','金额','状态','日期','操作'],pg.rows.map(r=>[esc(r.id),esc(r.orderId),mlShopCell(r.shop),esc(r.product),esc(r.reason),mlMoney(r.amount),pkBadge(r.status),esc(r.date),pkFulReturnButtons(mlFlow,r)]),pg))
}

// —— 财务对账 ——
function mlFinance(n,sc){
 const s=mlS(),db=mercadoDb
 if(n==='财务概览'){
  const list=db.settles.filter(x=>sc.has(x.shop))
  const trend=mlDays7.map(d=>[d,pkSum(list.filter(x=>x.period===d),x=>x.net)])
  return title('财务概览','美客多结算口径 · 金额折算 MXN')+
   pkKpi([['交易总额',mlMoney(pkSum(list,x=>x.gross))],['平台费用',mlMoney(pkSum(list,x=>x.fee))],['净结算',mlMoney(pkSum(list,x=>x.net))],['待结算',mlMoney(pkSum(list.filter(x=>x.status==='待结算'),x=>x.net))],['已打款',mlMoney(pkSum(list.filter(x=>x.status==='已打款'),x=>x.net))]])+
   pkCard('近 7 天净结算',pkChart(trend,0,v=>v===Math.max(...trend.map(x=>x[1]))?'hi':''))+
   pkCard('按店铺',pkTable(['店铺','交易额','平台费用','净结算'],mlScoped().map(sh=>{const l=list.filter(x=>x.shop===sh.i);return [mlShopCell(sh.i),mlMoney(pkSum(l,x=>x.gross)),mlMoney(pkSum(l,x=>x.fee)),mlMoney(pkSum(l,x=>x.net))]}),'当前范围暂无店铺'))
 }
 if(n==='结算'){
  let list=db.settles.filter(x=>sc.has(x.shop))
  if(s.f.st)list=list.filter(x=>x.status===s.f.st)
  const pg=pkPaged(ML,list)
  return title('结算','结算单列表')+
   `<div class="filters toolbar">${pkChips(ML,'st',[['','全部'],['待结算','待结算'],['已结算','已结算'],['已打款','已打款']],s.f.st)}</div>`+
   pkCard('',pkTable(['结算单号','店铺','账期','交易额','平台费用','净结算','状态','操作'],pg.rows.map(x=>[esc(x.id),mlShopCell(x.shop),esc(x.period),mlMoney(x.gross),mlMoney(x.fee),mlMoney(x.net),pkBadge(x.status),pkDetail(ML,'settle',x.id,'明细')]),pg))
 }
 let list=db.recon.filter(x=>sc.has(x.shop))
 if(s.f.st)list=list.filter(x=>x.status===s.f.st)
 const pg=pkPaged(ML,list)
 return title('对账','平台账单与应结差异对账')+
  `<div class="filters toolbar">${pkChips(ML,'st',[['','全部'],['待核销','待核销'],['已核销','已核销']],s.f.st)}</div>`+
  pkCard('',pkTable(['对账 ID','店铺','类型','应结金额','实结金额','差异','状态','日期','操作'],pg.rows.map(x=>[esc(x.id),mlShopCell(x.shop),esc(x.type),mlMoney(x.expect),mlMoney(x.actual),x.expect===x.actual?'0':mlMoney(x.actual-x.expect),pkBadge(x.status),esc(x.date),x.status==='待核销'?mlBtn('reconDo','核销',x.id):'—']),pg))
}

// —— 详情弹窗 ——
function mlDetail(kind,key){
 const db=mercadoDb
 if(kind==='order'){const o=pkById(db.orders,key);if(!o)return;return modal('订单详情 · '+esc(o.id),pkKv([['订单号',esc(o.id)],['店铺',mlShopCell(o.shop)],['买家',esc(o.buyer)],['商品',esc(o.product)+' × '+o.qty],['金额',mlMoney(o.amount)],['物流方式',esc(o.ship)],['状态',pkBadge(o.status)],['下单日期',esc(o.date)],['运单号',esc(o.tracking||'—')]]))}
 if(kind==='ad'){const c=pkById(db.campaigns,key);if(!c)return;return modal('广告明细 · '+esc(c.name),pkKv([['广告 ID',esc(c.id)],['店铺',mlShopCell(c.shop)],['类型',esc(c.type)],['状态',pkBadge(c.status)],['日预算',mlMoney(c.budget)],['7 天花费',mlMoney(c.spend7)],['7 天成交',mlMoney(c.gmv7)],['ROAS',c.roas.toFixed(2)]])+pkCard('近 7 天花费',pkChart(mlDays7.map((d,i)=>[d,c.daily[i]]))))}
 if(kind==='settle'){const x=pkById(db.settles,key);if(!x)return;return modal('结算明细 · '+esc(x.id),pkKv([['结算单号',esc(x.id)],['店铺',mlShopCell(x.shop)],['账期',esc(x.period)],['交易额',mlMoney(x.gross)],['平台费用（11%）',mlMoney(x.fee)],['净结算',mlMoney(x.net)],['状态',pkBadge(x.status)]]))}
}

// —— 写操作 ——
const mlFulfillment=o=>{
 if(o.logisticType==='custom')return {label:'自发货 · 录入运单',ship:true,carrier:'',decide:true}
 const kind=o.logisticType,ship=['drop_off','cross_docking'].includes(kind)
 return {label:ship?(kind==='drop_off'?'网点交寄 · 核对面单':'上门收件 · 核对面单'):kind==='fulfillment'?'Full · 平台履约':'待核实配送类型',ship,assigned:true,carrier:'ME2-DEMO',decide:ship}
}
const mlFlow={db:mercadoDb,key:ML_STORE,prefix:ML,shop:mlShop,shops:mlShops,visible:mlInScope,policy:mlFulfillment,button:mlBtn}

PLAT_DO.mercado={
 clearF(){const s=mlS();s.q='';s.f={};s.pg=1;render()},
 draftNew(){modal('新建草稿',`<div class="pkRow">${mlSelF('mlDShop','店铺',mlScoped().map(x=>[x.i,x.name]),mlScoped()[0]?.i)}${mlInput('mlDName','商品名称','例如：磁吸无线充电宝')}${mlInput('mlDPrice','价格 (MXN)','399','399','number')}${mlInput('mlDStock','库存','80','80','number')}</div><div class="actions">${mlBtn('draftNewDo','创建草稿','','primary')}</div>`,true)},
 draftNewDo(){const shop=+pkVal('mlDShop'),name=pkVal('mlDName'),price=+pkVal('mlDPrice')||0,stock=Math.round(+pkVal('mlDStock')||0);if(!name)return notify('请填写商品名称');if(!(price>0))return notify('价格必须大于 0');mercadoDb.drafts.unshift({id:'MLD-'+(++mercadoDb.seq.draft),shop,name,cat:'电子',price,stock,status:'编辑中',failReason:'',taskId:null,source:'手工新建',updatedAt:pkDay(0)});mlSave();dialog.close();notify('已创建草稿');render()},
 draftEdit(d){const dr=pkById(mercadoDb.drafts,d.key);if(!dr)return;if(dr.shop!=null&&!mlInScope(dr.shop))return notify('对象已不在授权范围');modal('编辑草稿 · '+esc(dr.id),`<div class="pkRow">${mlInput('mlEName','商品名称','',dr.name)}${mlInput('mlEPrice','价格 (MXN)','',dr.price,'number')}${mlInput('mlEStock','库存','',dr.stock,'number')}</div><div class="actions">${mlBtn('draftEditDo','保存','','primary')}</div>`,true);mlS().editKey=dr.id},
 draftEditDo(){const dr=pkById(mercadoDb.drafts,mlS().editKey);if(!dr)return;if(dr.shop!=null&&!mlInScope(dr.shop))return notify('对象已不在授权范围');const name=pkVal('mlEName'),price=+pkVal('mlEPrice')||0,stock=Math.round(+pkVal('mlEStock')||0);if(!name)return notify('商品名称不能为空');if(!(price>0))return notify('价格必须大于 0');dr.name=name;dr.price=price;dr.stock=stock;dr.status=dr.status==='发布失败'?'待发布':dr.status;dr.failReason='';dr.updatedAt=pkDay(0);mlSave();dialog.close();notify('已保存草稿 '+dr.id);render()},
 draftPub(d){const dr=pkById(mercadoDb.drafts,d.key);if(!dr)return;if(dr.shop!=null&&!mlInScope(dr.shop))return notify('对象已不在授权范围');if(dr.status==='发布中'||dr.status==='已发布')return notify('该草稿'+dr.status+'，不可重复发布');if(!dr.name||!(dr.price>0))return notify('发布预检未通过：请先补全名称与价格');dr.status='发布中';const tid='MLT-'+(++mercadoDb.seq.task);mercadoDb.tasks.unshift({id:tid,shop:dr.shop,name:dr.name,draftId:dr.id,status:'处理中',submittedBy:(member(state.user)||members[0]).name,submittedAt:pkDay(0),failReason:'',errorCode:''});dr.taskId=tid;mlSave();notify('已提交发布任务 '+tid+'，到「发布记录」查询结果');render()},
 draftDel(d){const dr=pkById(mercadoDb.drafts,d.key);if(!dr)return;if(dr.shop!=null&&!mlInScope(dr.shop))return notify('对象已不在授权范围');if(dr.status==='发布中'||dr.status==='已发布')return notify('「'+dr.status+'」草稿不可删除');mercadoDb.drafts=mercadoDb.drafts.filter(x=>x.id!==dr.id);mlSave();notify('已删除草稿 '+dr.id);render()},
 taskQuery(d){const t=pkById(mercadoDb.tasks,d.key);if(!t||!mlInScope(t.shop)||!['处理中','待核实'].includes(t.status))return notify('只有当前店铺的处理中或待核实任务可查询');t.status='成功';t.failReason='';t.errorCode='';const dr=mercadoDb.drafts.find(x=>x.id===t.draftId);if(dr){dr.status='已发布';dr.failReason='';const p=mercadoDb.products.find(x=>x.name===dr.name&&x.shop===dr.shop);if(p){p.status='在售';p.price=dr.price;p.stock=dr.stock}}mlSave();notify('查询结果：'+t.id+' 发布成功');render()},
 taskRetry(d){const t=pkById(mercadoDb.tasks,d.key);if(!t||!mlInScope(t.shop)||t.errorCode==='RESULT_UNKNOWN')return notify('请先核实店铺和原任务结果');if(t.status!=='失败')return notify('只有「失败」的发布任务可以重新发布');const dr=mercadoDb.drafts.find(x=>x.id===t.draftId);if(dr&&dr.failReason)return notify('草稿预检未通过：'+dr.failReason+'，请先编辑草稿');t.status='处理中';t.failReason='';t.errorCode='';t.submittedAt=pkDay(0);if(dr)dr.status='发布中';mlSave();notify('已重新提交发布任务 '+t.id);render()},
 tplToggle(d){const t=pkById(mercadoDb.templates,d.key);if(!t)return;if(t.shop!=null&&!mlInScope(t.shop))return notify('对象已不在授权范围');t.status=t.status==='启用'?'停用':'启用';mlSave();notify('模板 '+t.name+' → '+t.status);render()},
 prodPrice(d){const p=pkById(mercadoDb.products,d.key);if(!p)return;if(p.shop!=null&&!mlInScope(p.shop))return notify('对象已不在授权范围');modal('改价 · '+esc(p.name),`<div class="pkRow">${mlInput('mlPPrice','售价 (MXN)','',p.price,'number')}</div><div class="actions">${mlBtn('prodPriceDo','提交改价','','primary')}</div>`,true);mlS().editKey=p.id},
 prodPriceDo(){const p=pkById(mercadoDb.products,mlS().editKey);if(!p)return;if(p.shop!=null&&!mlInScope(p.shop))return notify('对象已不在授权范围');const v=+pkVal('mlPPrice');if(!(v>0))return notify('售价必须大于 0');p.price=v;mlSave();dialog.close();notify('已改价：'+p.name+' → '+mlMoney(v));render()},
 prodStock(d){const p=pkById(mercadoDb.products,d.key);if(!p)return;if(p.shop!=null&&!mlInScope(p.shop))return notify('对象已不在授权范围');modal('改库存 · '+esc(p.name),`<div class="pkRow">${mlInput('mlPStock','可售库存','',p.stock,'number')}</div><div class="actions">${mlBtn('prodStockDo','提交库存','','primary')}</div>`,true);mlS().editKey=p.id},
 prodStockDo(){const p=pkById(mercadoDb.products,mlS().editKey);if(!p)return;if(p.shop!=null&&!mlInScope(p.shop))return notify('对象已不在授权范围');const raw=pkVal('mlPStock'),v=Number(raw);if(!/^\d+$/.test(raw)||!Number.isSafeInteger(v))return notify('库存必须为非负整数');p.stock=v;mlSave();dialog.close();notify('已更新库存：'+p.name+' → '+v);render()},
 prodOn(d){const p=pkById(mercadoDb.products,d.key);if(!p)return;if(p.shop!=null&&!mlInScope(p.shop))return notify('对象已不在授权范围');p.status='在售';mlSave();notify('已上架 '+p.name);render()},
 prodOff(d){const p=pkById(mercadoDb.products,d.key);if(!p)return;if(p.shop!=null&&!mlInScope(p.shop))return notify('对象已不在授权范围');p.status='下架';mlSave();notify('已下架 '+p.name);render()},
 actJoin(d){const a=pkById(mercadoDb.activities,d.key);if(!a)return;if(a.shop!=null&&!mlInScope(a.shop))return notify('对象已不在授权范围');modal('报名平台活动 · '+esc(a.name),`<p class="muted">${esc(a.from)} ~ ${esc(a.to)} · 让利要求 ≥ ${a.discount}% · ${esc(a.note)}</p><div class="actions">${mlBtn('actJoinDo','确认报名','','primary')}</div>`,true);mlS().editKey=a.id},
 actJoinDo(){const a=pkById(mercadoDb.activities,mlS().editKey);if(!a)return;if(a.shop!=null&&!mlInScope(a.shop))return notify('对象已不在授权范围');a.status='已报名';mlSave();dialog.close();notify('已报名活动：'+a.name);render()},
 promoNew(){modal('新建卖家促销',`<div class="pkRow">${mlSelF('mlPRShop','店铺',mlScoped().map(x=>[x.i,x.name]),mlScoped()[0]?.i)}${mlInput('mlPRName','促销名称','例如：周末折扣')}${mlSelF('mlPRType','类型',['折扣','满减'])}${mlInput('mlPRDisc','折扣 (%)','15','15','number')}</div><div class="actions">${mlBtn('promoNewDo','创建促销','','primary')}</div>`,true)},
 promoNewDo(){const shop=+pkVal('mlPRShop'),name=pkVal('mlPRName'),type=pkVal('mlPRType')||'折扣',disc=+pkVal('mlPRDisc')||10;if(!name)return notify('请填写促销名称');if(!(disc>0&&disc<90))return notify('折扣需在 1%–89% 之间');mercadoDb.promos.unshift({id:'MLPR-'+String(++mercadoDb.seq.promo).padStart(3,'0'),shop,name,type,discount:disc,sku:1,from:pkDay(0),to:pkDay(7),status:'进行中'});mlSave();dialog.close();notify('已创建促销：'+name);render()},
 promoEnd(d){const x=pkById(mercadoDb.promos,d.key);if(!x)return;if(x.shop!=null&&!mlInScope(x.shop))return notify('对象已不在授权范围');x.status='已结束';mlSave();notify('已结束促销 '+x.id);render()},
 couponNew(){modal('新建优惠券',`<div class="pkRow">${mlSelF('mlCNShop','店铺',mlScoped().map(x=>[x.i,x.name]),mlScoped()[0]?.i)}${mlInput('mlCNName','券名称','例如：满 $300 减 $40')}${mlInput('mlCNRule','规则','满 $300 减 $40')}</div><div class="actions">${mlBtn('couponNewDo','创建优惠券','','primary')}</div>`,true)},
 couponNewDo(){const shop=+pkVal('mlCNShop'),name=pkVal('mlCNName'),rule=pkVal('mlCNRule')||'无门槛 $20';if(!name)return notify('请填写券名称');mercadoDb.coupons.unshift({id:'MLCN-'+String(++mercadoDb.seq.coupon).padStart(3,'0'),shop,name,rule,claimed:0,used:0,from:pkDay(0),to:pkDay(7),status:'进行中'});mlSave();dialog.close();notify('已创建优惠券：'+name);render()},
 couponOff(d){const x=pkById(mercadoDb.coupons,d.key);if(!x)return;if(x.shop!=null&&!mlInScope(x.shop))return notify('对象已不在授权范围');x.status='已停用';mlSave();notify('已停用优惠券 '+x.id);render()},
 adNew(){modal('新建广告',`<div class="pkRow">${mlSelF('mlADShop','店铺',mlScoped().map(x=>[x.i,x.name]),mlScoped()[0]?.i)}${mlInput('mlADName','广告名称','例如：新品冷启动')}${mlSelF('mlADType','类型',['商品广告','品牌广告'])}${mlInput('mlADBudget','日预算 (MXN)','300','300','number')}</div><div class="actions">${mlBtn('adNewDo','创建广告','','primary')}</div>`,true)},
 adNewDo(){const shop=+pkVal('mlADShop'),name=pkVal('mlADName'),type=pkVal('mlADType')||'商品广告',budget=+pkVal('mlADBudget')||300;if(!name)return notify('请填写广告名称');if(!(budget>0))return notify('日预算必须大于 0');mercadoDb.campaigns.unshift({id:'MLAD-'+String(++mercadoDb.seq.ad).padStart(3,'0'),shop,name,type,status:'运行中',budget,spend7:0,gmv7:0,daily:Array.from({length:7},()=>0),roas:0});mlSave();dialog.close();notify('已创建广告：'+name);render()},
 adToggle(d){const c=pkById(mercadoDb.campaigns,d.key);if(!c)return;if(c.shop!=null&&!mlInScope(c.shop))return notify('对象已不在授权范围');if(c.status==='已结束')return notify('已结束的广告不可恢复');c.status=c.status==='运行中'?'已暂停':'运行中';mlSave();notify('广告 '+c.id+' → '+c.status);render()},
 adBudget(d){const c=pkById(mercadoDb.campaigns,d.key);if(!c)return;if(c.shop!=null&&!mlInScope(c.shop))return notify('对象已不在授权范围');modal('调整日预算 · '+esc(c.name),`<div class="pkRow">${mlInput('mlADB','日预算 (MXN)','',c.budget,'number')}</div><div class="actions">${mlBtn('adBudgetDo','保存','','primary')}</div>`);mlS().editKey=c.id},
 adBudgetDo(){const c=pkById(mercadoDb.campaigns,mlS().editKey);if(!c)return;if(c.shop!=null&&!mlInScope(c.shop))return notify('对象已不在授权范围');const v=+pkVal('mlADB');if(!(v>0))return notify('日预算必须大于 0');c.budget=Math.round(v);mlSave();dialog.close();notify('已调整日预算：'+c.id+' → '+mlMoney(c.budget));render()},
 ans(d){const x=pkById(mercadoDb.questions,d.key);if(!x)return;if(x.shop!=null&&!mlInScope(x.shop))return notify('对象已不在授权范围');modal('回答提问 · '+esc(x.id),`<p class="muted">${esc(x.product)} · 买家 ${esc(x.buyer)}</p><p>「${esc(x.text)}」</p><div class="pkRow"><label>回答<textarea id="mlAns" rows="3">${esc(x.answer||'')}</textarea></label></div><div class="actions">${mlBtn('ansDo','发布回答','','primary')}</div>`,true);mlS().editKey=x.id},
 ansDo(){const x=pkById(mercadoDb.questions,mlS().editKey);if(!x)return;if(x.shop!=null&&!mlInScope(x.shop))return notify('对象已不在授权范围');const v=pkVal('mlAns');if(!v)return notify('请填写回答');x.answer=v;x.status='已回答';mlSave();dialog.close();notify('已回答提问 '+x.id);render()},
 reply(d){const x=pkById(mercadoDb.reviews,d.key);if(!x)return;if(x.shop!=null&&!mlInScope(x.shop))return notify('对象已不在授权范围');modal('回复评价 · '+esc(x.id),`<p class="muted">${esc(x.product)} · ${x.rating}★</p><p>「${esc(x.text)}」</p><div class="pkRow"><label>回复<textarea id="mlRep" rows="3">${esc(x.reply||'')}</textarea></label></div><div class="actions">${mlBtn('replyDo','发布回复','','primary')}</div>`,true);mlS().editKey=x.id},
 replyDo(){const x=pkById(mercadoDb.reviews,mlS().editKey);if(!x)return;if(x.shop!=null&&!mlInScope(x.shop))return notify('对象已不在授权范围');const v=pkVal('mlRep');if(!v)return notify('请填写回复内容');x.reply=v;x.status='已回复';mlSave();dialog.close();notify('已回复评价 '+x.id);render()},
 chatSend(d){const c=pkById(mercadoDb.chats,d.key);if(!c)return;if(c.shop!=null&&!mlInScope(c.shop))return notify('对象已不在授权范围');modal('发送消息 · '+esc(c.buyer),`<p class="muted">${esc(c.topic)}</p>${c.msgs.map(([who,t])=>`<p><b>${esc(who)}：</b>${esc(t)}</p>`).join('')}<div class="pkRow"><label>新消息<textarea id="mlChat" rows="2"></textarea></label></div><div class="actions">${mlBtn('chatSendDo','发送','','primary')}</div>`,true);mlS().editKey=c.id},
 chatSendDo(){const c=pkById(mercadoDb.chats,mlS().editKey);if(!c)return;if(c.shop!=null&&!mlInScope(c.shop))return notify('对象已不在授权范围');const v=pkVal('mlChat');if(!v)return notify('请填写消息内容');c.msgs.push(['卖家',v]);c.status='已回复';mlSave();dialog.close();notify('已发送消息');render()},
 ...pkFulActions(mlFlow),
 reconDo(d){if(roleOf()!=='管理员')return notify('仅管理员可核销');const x=pkById(mercadoDb.recon,d.key);if(!x)return;if(x.shop!=null&&!mlInScope(x.shop))return notify('对象已不在授权范围');if(x.status!=='待核销')return notify('该对账记录已核销');x.status='已核销';mlSave();notify('已核销 '+x.id);render()}
}

function mlPage(r){
 const g=r.group,n=r.name,sc=mlScope()
 if(g==='经营概览')return mlOverview(n,sc)
 if(g==='商品管理')return mlProducts(n,sc)
 if(g==='营销活动')return mlMarketing(n,sc)
 if(g==='广告投放')return mlAds(sc)
 if(g==='客户运营')return mlService(n,sc)
 if(g==='订单与履约')return mlOrders(n,sc)
 if(g==='财务对账')return mlFinance(n,sc)
 return empty('页面建设中')
}