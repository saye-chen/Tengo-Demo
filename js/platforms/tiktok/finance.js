// TikTok Shop · 财务对账：财务概览 / 结算单 / 交易明细 / 对账中心 / 利润分析
// 同源口径：财务概览 = Σ 结算单（ttSettleAgg）；交易明细由结算单 + 广告计划派生（ttTxns）；利润 = 净结算 − 广告花费 − 采购成本 + 已核销差异（ttProfitShop）。
const ttLogFee=gross=>Math.round(gross*0.03*100)/100
function ttFinance(n,sc){
 if(n==='财务概览')return ttFinOverview(sc)
 if(n==='结算单')return ttSettleList(sc)
 if(n==='交易明细')return ttTxnsPage(sc)
 if(n==='对账中心')return ttReconCenter(sc)
 if(n==='利润分析')return ttProfitPage(sc)
 return empty('页面建设中')
}
// —— 财务概览 ——
function ttFinOverview(sc){
 const a=ttSettleAgg(sc),ad=ttAdAgg(sc),logFee=ttLogFee(a.gross)
 const wait=pkSum(a.list.filter(x=>x.status==='待结算'),x=>x.net),paid=pkSum(a.list.filter(x=>x.status==='已打款'),x=>x.net)
 const max=Math.max(1,a.gross,a.platformFee,a.creatorFee,a.refundDeduct,logFee,ad.spend)
 const rows=ttScoped().map(sh=>{const x=ttSettleAgg(new Set([sh.i]));return [`<b>${esc(sh.short)}</b>`,ttMoney(x.gross),ttMoney(x.platformFee),ttMoney(x.creatorFee),ttMoney(x.refundDeduct),ttMoney(x.net),x.list.length]})
 return title('财务概览','TikTok Shop 财务总览 · 交易总额 / 平台费用 / 达人佣金 / 退款扣回 / 净结算 · 与结算单、交易明细同源')+
  ttKpi([['交易总额',ttMoney(a.gross),'结算单口径'],['平台费用',ttMoney(a.platformFee),'平台佣金 8%'],['达人佣金',ttMoney(a.creatorFee),'达人联盟 5%'],['退款扣回',ttMoney(a.refundDeduct),'退款交易'],['净结算',ttMoney(a.net),'应结净额'],['待结算',ttMoney(wait),'未到结算日'],['已打款',ttMoney(paid),'已到账']])+
  `<div class="pkGrid2"><article class="card"><h3>费用结构</h3>${pkTable(['费用项','金额','说明'],[['平台佣金',ttMoney(a.platformFee),`<div class="pkBarWrap">${pkBar(a.platformFee,max)}</div>`],['达人佣金',ttMoney(a.creatorFee),`<div class="pkBarWrap">${pkBar(a.creatorFee,max)}</div>`],['退款扣回',ttMoney(a.refundDeduct),`<div class="pkBarWrap">${pkBar(a.refundDeduct,max)}</div>`],['广告花费（7 天）',ttMoney(ad.spend),`<div class="pkBarWrap">${pkBar(ad.spend,max)}</div>`],['物流费（3%）',ttMoney(logFee),`<div class="pkBarWrap">${pkBar(logFee,max)}</div>`]],'暂无费用')}</article>
   <article class="card"><h3>结算状态</h3>${pkTable(['状态','单数','净结算金额'],[['待结算',a.list.filter(x=>x.status==='待结算').length,ttMoney(pkSum(a.list.filter(x=>x.status==='待结算'),x=>x.net))],['已结算',a.list.filter(x=>x.status==='已结算').length,ttMoney(pkSum(a.list.filter(x=>x.status==='已结算'),x=>x.net))],['已打款',a.list.filter(x=>x.status==='已打款').length,ttMoney(pkSum(a.list.filter(x=>x.status==='已打款'),x=>x.net))]],'暂无结算')}<p class="hintTxt">${link('tiktok/财务对账/结算单','查看结算单')}　${link('tiktok/财务对账/交易明细','查看交易明细')}　${link('tiktok/财务对账/利润分析','查看利润分析')}</p></article></div>`+
  pkCard('店铺财务分布',pkTable(['店铺','交易总额','平台佣金','达人佣金','退款扣回','净结算','结算单数'],rows,'当前范围暂无店铺'))
}
// —— 结算单 ——
function ttSettleList(sc){
 const s=ttS(),all=ttInScopeList(tiktokDb.settles),st=s.f.st||''
 let list=all.filter(x=>!st||x.status===st)
 const q=(s.q||'').trim().toLowerCase();if(q)list=list.filter(x=>(x.id+x.period).toLowerCase().includes(q))
 list=list.slice().sort((a,b)=>a.period<b.period?1:-1)
 const pg=pkPaged(TT,list)
 return title('结算单','TikTok Shop 周期结算单 · 交易总额 = 平台佣金 + 达人佣金 + 退款扣回 + 净结算 · 账单差异单列')+
  ttKpi([['结算单数',all.length],['待结算',ttMoney(pkSum(all.filter(x=>x.status==='待结算'),x=>x.net))],['已结算',ttMoney(pkSum(all.filter(x=>x.status==='已结算'),x=>x.net))],['已打款',ttMoney(pkSum(all.filter(x=>x.status==='已打款'),x=>x.net))],['存在差异',all.filter(x=>x.diff).length+' 单']])+
  ttTabs([['','全部'],['待结算','待结算'],['已结算','已结算'],['已打款','已打款']].map(([v,l])=>[v,l,v?all.filter(x=>x.status===v).length:all.length]),st)+
  ttTools(pkSearch(TT,'搜索结算单号 / 账期'))+
  pkCard('',pkTable(['结算单号','店铺','账期','交易总额','平台佣金','达人佣金','退款扣回','净结算','账单差异','状态','操作'],pg.rows.map(x=>[esc(x.id),ttShopCell(x.shop),esc(x.period),ttMoney(x.gross),ttMoney(x.platformFee),ttMoney(x.creatorFee),ttMoney(x.refundDeduct),`<b>${ttMoney(x.net)}</b>`,x.diff?`<span style="color:${x.diff<0?'#c2372b':'#17864a'}">${(x.diff>0?'+':'')+ttMoney(x.diff)}</span>`:'—',pkBadge(x.status),ttActCol(ttDetailBtn('settle',x.id,'详情'))]),'该筛选下暂无结算单')+pkPager(TT,pg))
}
function ttSettleDetail(x){
 const tx=ttTxns(new Set([x.shop])).filter(t=>t.settleId===x.id&&t.type!=='广告费')
 const paid=x.status==='已打款'
 modal('结算单详情 · '+esc(x.id),pkKv([
  ['结算单号',esc(x.id)],['店铺',ttShopCell(x.shop)],['账期',esc(x.period)],['状态',pkBadge(x.status)],
  ['交易总额',ttMoney(x.gross)],['平台佣金',ttMoney(x.platformFee)],['达人佣金',ttMoney(x.creatorFee)],['退款扣回',ttMoney(x.refundDeduct)],['净结算（应结）',`<b>${ttMoney(x.net)}</b>`],['账单差异（实结 − 应结）',x.diff?ttMoney(x.diff):'0（无差异）']
 ])+`<h4>账单明细</h4>`+(x.diff?`<div class="pkNotice">平台账单实结与应结净额相差 ${ttMoney(x.diff)}，请到「对账中心」核查并核销。</div>`:'<p class="muted">平台账单实结与应结净额一致。</p>')+
 `<h4>打款记录</h4>`+(paid?pkTable(['打款流水号','打款日期','打款金额','状态'],[['PAY-'+esc(x.payRef||x.id),esc(x.paidAt||x.period),ttMoney(x.net),pkTag('已到账','ok')]],''):`<p class="muted">尚未打款（${x.status==='已结算'?'已结算待打款':'待结算'}）。</p>`),true)
}
// —— 交易明细 ——
function ttTxnsPage(sc){
 const s=ttS(),all=ttTxns(sc),tab=['订单交易','退款交易','平台费用'].includes(s.tab)?s.tab:'订单交易'
 let list=all.filter(t=>t.tab===tab);if(s.f.type)list=list.filter(t=>t.type===s.f.type)
 const q=(s.q||'').trim().toLowerCase();if(q)list=list.filter(t=>(t.id+t.settleId+t.note+t.type).toLowerCase().includes(q))
 list=list.slice().sort((a,b)=>a.date<b.date?1:-1)
 const pg=pkPaged(TT,list),inc=pkSum(list.filter(t=>t.amount>0),t=>t.amount),exp=pkSum(list.filter(t=>t.amount<0),t=>-t.amount)
 const types=tab==='平台费用'?[['','全部费用'],['平台佣金','平台佣金'],['达人佣金','达人佣金'],['物流费','物流费'],['广告费','广告费']]:[]
 return title('交易明细','通过结算单与广告花费同源派生 · 订单交易 / 退款交易 / 平台费用（平台佣金、达人佣金、物流费、广告费）')+
  ttKpi([['收入合计',ttMoney(inc)],['支出合计',ttMoney(exp)],['净额',ttMoney(inc-exp)],['明细条数',list.length]])+
  ttTabs([['订单交易','订单交易',all.filter(t=>t.tab==='订单交易').length],['退款交易','退款交易',all.filter(t=>t.tab==='退款交易').length],['平台费用','平台费用',all.filter(t=>t.tab==='平台费用').length]],tab)+
  ttTools(pkSearch(TT,'搜索明细 ID / 结算单号 / 说明')+(types.length?pkSel(TT,'type',types,s.f.type||''):''))+
  pkCard('',pkTable(['明细 ID','店铺','类型','金额','账期','关联结算单','说明'],pg.rows.map(t=>[esc(t.id),ttShopCell(t.shop),pkTag(t.type,t.amount<0&&t.type!=='退款交易'?'warn':'info'),`<b style="color:${t.amount<0?'#c2372b':'#17864a'}">${(t.amount>0?'+':'')+ttMoney(t.amount)}</b>`,esc(t.date),esc(t.settleId||'—'),esc(t.note)]),'暂无明细')+pkPager(TT,pg))
}
// —— 对账中心 ——
function ttReconCenter(sc){
 const s=ttS(),all=ttInScopeList(tiktokDb.recon),tab=['待核销','已核销','差异','核销记录'].includes(s.tab)?s.tab:'待核销'
 const diffOf=x=>x.actual-x.expect
 let list=tab==='待核销'?all.filter(x=>x.status==='待核销'):tab==='已核销'?all.filter(x=>x.status==='已核销'):tab==='差异'?all.filter(x=>diffOf(x)!==0):all.filter(x=>x.status==='已核销').slice().sort((a,b)=>a.date<b.date?1:-1)
 const q=(s.q||'').trim().toLowerCase();if(q)list=list.filter(x=>(x.id+x.settleId+x.type).toLowerCase().includes(q))
 const pg=pkPaged(TT,list),diffList=all.filter(x=>diffOf(x)!==0)
 return title('对账中心','TikTok 平台账单对账 · 应结 vs 实结 · 差异核查 · 核销仅管理员可执行')+
  ttKpi([['对账记录',all.length],['待核销',all.filter(x=>x.status==='待核销').length],['存在差异',diffList.length],['差异金额',ttMoney(pkSum(diffList,diffOf))],['已核销',all.filter(x=>x.status==='已核销').length]])+
  ttTabs([['待核销','待核销',all.filter(x=>x.status==='待核销').length],['已核销','已核销',all.filter(x=>x.status==='已核销').length],['差异','差异',diffList.length],['核销记录','核销记录',all.filter(x=>x.status==='已核销').length]],tab)+
  ttTools(pkSearch(TT,'搜索对账 ID / 结算单 / 费用类型'))+
  pkCard('',pkTable(['对账 ID','店铺','关联结算单','类型','应结','实结','差异','日期','状态','操作'],pg.rows.map(x=>{const d=diffOf(x);return [esc(x.id),ttShopCell(x.shop),esc(x.settleId||'—'),esc(x.type),ttMoney(x.expect),ttMoney(x.actual),d?`<b style="color:${d<0?'#c2372b':'#17864a'}">${(d>0?'+':'')+ttMoney(d)}</b>`:'0',esc(x.date),pkBadge(x.status),ttActCol(ttDetailBtn('recon',x.id,'详情'),x.status==='待核销'?ttBtn('finRecon','核销',x.id):'')]}),'暂无对账记录')+pkPager(TT,pg))
}
function ttReconDetail(x){
 const d=x.actual-x.expect
 modal('对账详情 · '+esc(x.id),pkKv([
  ['对账 ID',esc(x.id)],['店铺',ttShopCell(x.shop)],['关联结算单',esc(x.settleId||'—')],['费用类型',esc(x.type)],['应结',ttMoney(x.expect)],['实结',ttMoney(x.actual)],['差异',d?ttMoney(d):'0'],['对账日期',esc(x.date)],['状态',pkBadge(x.status)],['差异原因',esc(x.diffReason||'无差异')]
 ])+`<p class="hintTxt">${x.status==='待核销'?'核销后将写入核销记录，并计入利润分析的「已核销差异」。仅管理员可核销。':'已完成核销。'}</p>`+ttActs(x.status==='待核销'?ttBtn('finRecon','核销',x.id,'primary'):'',true))
}
// —— 利润分析 ——
function ttProfitPage(sc){
 const shops=ttScoped(),rows=shops.map(sh=>ttProfitShop(sh.i,sc))
 const t=rows.reduce((a,r)=>({gross:a.gross+r.gross,net:a.net+r.net,platformFee:a.platformFee+r.platformFee,creatorFee:a.creatorFee+r.creatorFee,refundDeduct:a.refundDeduct+r.refundDeduct,adSpend:a.adSpend+r.adSpend,cogs:a.cogs+r.cogs,diff:a.diff+r.diff,profit:a.profit+r.profit}),{gross:0,net:0,platformFee:0,creatorFee:0,refundDeduct:0,adSpend:0,cogs:0,diff:0,profit:0})
 const st=ttProdStats(sc),pm=new Map(tiktokDb.products.map(p=>[p.id,p]))
 const prods=Object.entries(st).map(([id,m])=>{const p=pm.get(id);return {id,p,gmv:m.gmv,qty:m.qty,cost:m.qty*(p?.cost||0)}}).filter(x=>x.p).sort((a,b)=>b.gmv-a.gmv)
 const ppg=pkPaged(TT,prods)
 return title('利润分析','利润公式链：净结算 − 广告花费 − 采购成本 ± 已核销差异 = 预估利润 · 采购成本 = Σ 有效订单件数 × 商品成本')+
  ttKpi([['净结算',ttMoney(t.net),'结算单口径'],['广告花费（7 天）',ttMoney(t.adSpend),'广告投放口径'],['采购成本',ttMoney(t.cogs),'件数 × 商品成本'],['已核销差异',ttMoney(t.diff),'对账中心口径'],['预估利润',ttMoney(t.profit),'净结算 − 广告 − 成本 + 差异',t.profit<0?'#c2372b':'#17864a'],['利润率',ttPct1(t.net?t.profit/t.net:0),'预估利润 / 净结算']])+
  pkCard('利润公式链',`<div class="pkNotice" style="font-size:13px">净结算 <b>${ttMoney(t.net)}</b> − 广告花费 <b>${ttMoney(t.adSpend)}</b> − 采购成本 <b>${ttMoney(t.cogs)}</b> ＋ 已核销差异 <b>${ttMoney(t.diff)}</b> ＝ 预估利润 <b>${ttMoney(t.profit)}</b></div>`)+
  pkCard('按店铺利润',pkTable(['店铺','交易总额','净结算','平台佣金','达人佣金','退款扣回','广告花费','采购成本','核销差异','预估利润','利润率'],shops.map((sh,i)=>{const r=rows[i];return [`<b>${esc(sh.short)}</b>`,ttMoney(r.gross),ttMoney(r.net),ttMoney(r.platformFee),ttMoney(r.creatorFee),ttMoney(r.refundDeduct),ttMoney(r.adSpend),ttMoney(r.cogs),ttMoney(r.diff),`<b style="color:${r.profit<0?'#c2372b':'#17864a'}">${ttMoney(r.profit)}</b>`,ttPct1(r.margin)]}),'当前范围暂无店铺'))+
  pkCard('按商品下钻（成交额 − 采购成本 = 商品毛利）',pkTable(['商品','店铺','销量','成交金额','采购成本','商品毛利','毛利率'],ppg.rows.map(r=>[`<b>${esc(r.p.name)}</b>`,ttShopCell(r.p.shop),pkNum(r.qty),ttMoney(r.gmv),ttMoney(r.cost),ttMoney(r.gmv-r.cost),ttPct1(r.gmv?(r.gmv-r.cost)/r.gmv:0)]),'暂无商品成交')+pkPager(TT,ppg))
}
// —— 写操作 ——
Object.assign(TTD,{
 finRecon(d){
  if(roleOf()!=='管理员')return notify('仅管理员可执行核销')
  const x=ttFind(tiktokDb.recon,d.key);if(!x||!ttIn(x.shop))return notify('对账记录不存在或不在授权范围')
  if(x.status!=='待核销')return notify('只有待核销记录可以核销')
  const df=x.actual-x.expect
  modal('核销确认 · '+esc(x.id),pkKv([
   ['店铺',ttShopCell(x.shop)],['关联结算单',esc(x.settleId||'—')],['费用类型',esc(x.type)],['应结',ttMoney(x.expect)],['实结',ttMoney(x.actual)],['差异',df?ttMoney(df):'0'],['差异原因',esc(x.diffReason||'无差异')]
  ])+'<p class="hintTxt">核销后状态变为「已核销」，差异计入利润分析的已核销差异，不可撤回。</p>'+ttActs(ttBtn('finReconDo','确认核销','','primary')),true)
  ttS().editKey=x.id
 },
 finReconDo(){
  if(roleOf()!=='管理员')return notify('仅管理员可执行核销')
  const x=ttFind(tiktokDb.recon,ttS().editKey);if(!x||!ttIn(x.shop))return notify('对账记录不存在或不在授权范围')
  if(x.status!=='待核销')return notify('只有待核销记录可以核销')
  x.status='已核销';x.date=pkDay(0);ttSave();dialog.close();notify('已核销 '+x.id);render()
 }
})