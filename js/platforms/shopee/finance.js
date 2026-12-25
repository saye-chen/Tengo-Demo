// ================= 财务管理模块 =================
// 对齐 Shopee Open Platform v2.payment.*（Payment / 财务 API）与卖家中心「我的收入 My Income」口径。
// · 跨境店 CB：v2.payment.get_payout_detail（payout_info + escrow_list + offline_adjustment_list）、get_escrow_detail
// · 本土店 Local：v2.payment.get_wallet_transaction_list（钱包流水，钱包/提现仅卖家中心）
// · 通用：get_income_overview / get_income_detail / get_escrow_list / generate_income_statement + get_income_statement /
//         generate_income_report + get_income_report / get_billing_transaction_info
// 所有金额由 data.js dayData() 的同一份店铺日汇总派生：Σ订单 escrow_amount = report().now.net（订单结算金额），与经营看板同口径。
// 基准日 2026-12-16；写操作（核销 / 生成报表）只改本机 db.finance 并写入操作记录，不发起真实请求。

const FIN_TABS='财务概览 收入明细 打款与钱包 结算对账 利润分析'
const FIN_ST={pending:'待结算',release:'待放款',released:'已放款'}
const FIN_ST_EN={pending:'Pending',release:'To Release',released:'Released'}
const FIN_ST_PILL={pending:'finPill p-blue',release:'finPill p-amber',released:'finPill p-green'}
const FIN_SPAN=44 // 生成基准日前 44 天（共 45 天）的订单级收入：覆盖近 30 天周期 + 已放款回溯
const FIN_PM=['Online Payment','Online Payment','ShopeePay Balance','Cash on Delivery','Credit/Debit Card']
const FIN_COLORS=['#6051df','#3182d6','#e9853c','#10987a','#d54b59','#8b76e8','#5ba8e8','#f0a35e']

// 线下调整项（offline_adjustment_list）种子：按「店铺下标:payout 日期偏移」挂到具体拨款单，金额为原币。
const FIN_ADJ={
 '2:-9':[{module:'Commission Fee',scenario:'Commission Fee Adjustment',remark:'活动期佣金费率调整（多退少补）',orderIdx:0,adj:-144.00},{module:'Refund Amount',scenario:'Refund Compensation',remark:'退货退款平台补偿（系统退款失败后补发）',orderIdx:1,adj:96.00}],
 '0:-3':[{module:'Commission Fee',scenario:'Commission Fee Adjustment',remark:'免运活动服务费按日结算差异调整',orderIdx:0,adj:-12.40}],
 '1:-6':[{module:'Commission Fee',scenario:'Commission Fee Adjustment',remark:'跨境佣金费率调整（新费率追溯）',orderIdx:0,adj:-80.00}],
 '4:-12':[{module:'Adjustment',scenario:'Affiliate Fee Adjustment',remark:'联盟营销佣金补扣（AFFILIATE_FEE_DEDUCT）',orderIdx:2,adj:-9.00}]
}
// 账单金额与账面无法用 offline_adjustment 解释的差额（需人工核实）
const FIN_UNEXPLAINED={'3:-6':{amountLocal:6.50,note:'账单金额比账面多 S$6.50，且无对应 offline_adjustment 记录（疑似平台补款 / 汇率尾差），需人工核实'}}

// —— 基础工具 ——
const finISO=o=>new Date(Date.UTC(2026,11,16+o)).toISOString().slice(0,10)
const finMD=o=>finISO(o).slice(5).replace('-','/')
const finPad=(n,l=2)=>String(n).padStart(l,'0')
const finIsLocal=s=>s.type==='本土店'
const finIsCB=s=>!finIsLocal(s)
const finCBShops=()=>scoped().filter(finIsCB)
const finLocalShops=()=>scoped().filter(finIsLocal)
const finCur=(v,c)=>{const r=rates[c]||['',1],d=decFor(c);return (v<0?'−':'')+r[0]+Number(Math.abs(v)).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d})}
// 拨款的打款日：基准日及往前每 3 天一个批次（0,-3,-6,…）；订单完成+7 天后进入下一个批次
const finPayoutDay=r=>Math.ceil(r/3)*3
const finPayoutId=(s,p)=>'PY'+finISO(p).slice(2,4)+finISO(p).slice(5,7)+finISO(p).slice(8,10)+finPad(s.shopId%100,2)
const finStat=(label,val,foot)=>`<div class="card stat"><small>${label}</small><strong>${val}</strong>${foot||''}</div>`
function finCmp(cur,prev,goodUp=true){
 if(!(Number(prev)>0))return '<small class="hintTxt">上期无数据</small>'
 const d=(cur-prev)/prev,txt=(d>=0?'↑ ':'↓ ')+Math.abs(d*100).toFixed(1)+'%',good=(d>=0)===goodUp
 return `<small>较上期 <em class="${good?'':'negative'}">${txt}</em></small>`
}
const finApiTable=(head,rows)=>table(head,rows).replace('<table','<table class="finApiTbl"')
const finTable=(head,rows,cls='',rowAttrs=null)=>`<div class="wrap ${cls}"><table class="finTbl ${cls}"><thead><tr>${head.map(h=>'<th>'+h+'</th>').join('')}</tr></thead><tbody>${rows.map((r,i)=>'<tr '+(rowAttrs&&rowAttrs[i]?rowAttrs[i]:'')+'>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`
const finCard=(inner)=>`<article class="card finCard">${inner}</article>`
function finPager(pg,pages,total,act,per){
 const nums=[]
 for(let i=1;i<=pages;i++){if(i===1||i===pages||Math.abs(i-pg)<=1)nums.push(i);else if(nums[nums.length-1]!=='…')nums.push('…')}
 const numsHtml=nums.map(n=>n==='…'?'<span class="finPgDots">…</span>':`<button data-act="${act}" data-key="${n}" class="${n===pg?'active':''}" ${n===pg?'aria-current="page"':''}>${n}</button>`).join('')
 const perSel=`<select class="finPer" data-finper aria-label="每页条数">${[12,24,48].map(v=>`<option value="${v}" ${v===(per||12)?'selected':''}>${v} 条/页</option>`).join('')}</select>`
 return `<div class="pager finPager"><small>共 ${total} 条 · 第 ${pg} / ${pages} 页</small><span class="finPgs"><button data-act="${act}" data-key="${pg-1}" ${pg<=1?'disabled':''}>上一页</button>${numsHtml}<button data-act="${act}" data-key="${pg+1}" ${pg>=pages?'disabled':''}>下一页</button></span>${perSel}</div>`
}
const finStPill=st=>`<span class="${FIN_ST_PILL[st]||'finPill'}">${FIN_ST[st]||st} · ${FIN_ST_EN[st]||''}</span>`

// ================= 同源数据派生（订单收入 / 拨款单 / 钱包流水） =================
let _finCache=null
function finLedger(){
 if(_finCache)return _finCache
 const orders=[]
 stores.forEach(s=>{
  const cur=siteCurrency[s.code],lr=rates[cur][1]
  for(let o=-FIN_SPAN;o<=0;o++){
   const t=60+o,d=dayData(s,t),n=d.paid
   if(!(n>0))continue
   const w=orderWeights(s,t,n)
   const sales=split(d.sales,w),ship=split(d.shipping,w),comm=split(d.commission,w),txn=split(d.txnFee,w),svc=split(d.serviceFee,w),ads=split(d.ads,w),goods=split(d.goods,w)
   const r=Math.min(n,Math.max(d.refundCost>0?1:0,d.refunds))
   const refunds=r?split(d.refundCost,w.slice(0,r)):[]
   const mmdd=finISO(o).slice(5).replace('-','')
   for(let k=0;k<n;k++){
    const escrow=sales[k]-(refunds[k]||0)-comm[k]-txn[k]-svc[k]-ship[k]
    const sd=(k%3===0)?Math.round(sales[k]*0.05):0
    const pd=(k%4===1&&sales[k]>=80)?Math.round(sales[k]*0.03):0
    const age=-o
    const st=age<=2?'pending':age<=6?'release':'released'
    const code=(((s.i*7919+k*104729+((t*2654435761)>>>0)%1000003)>>>0)%4294967296).toString(36).toUpperCase().padStart(8,'0').slice(-8)
    orders.push({
     sn:age<=2?orderSNFor(s,mmdd,k):'26'+mmdd+code,shop:s.i,off:o,date:finISO(o),age,status:st,
     product:products[carriedProduct(s.i,k)].name,
     method:FIN_PM[(k*3+s.i+t)%FIN_PM.length],
     original:sales[k]+sd+pd,sellerDisc:sd,shopeeDisc:pd,
     refund:refunds[k]||0,ship:ship[k],comm:comm[k],txn:txn[k],svc:svc[k],
     fees:comm[k]+txn[k]+svc[k],
     escrow,cur,lRate:lr,escrowLocal:cur==='VND'?Math.round(escrow*lr):+(escrow*lr).toFixed(2),
     goods:goods[k],ads:ads[k],
     releasedOff:st==='released'?o+7:null
    })
   }
  }
 })
 // —— 跨境店：拨款单（get_payout_detail 口径）——
 const payouts=[]
 stores.filter(finIsCB).forEach(s=>{
  const cur=siteCurrency[s.code],lr=rates[cur][1]
  const groups={}
  orders.filter(o=>o.shop===s.i&&o.status==='released').forEach(o=>{const p=finPayoutDay(o.releasedOff);(groups[p]=groups[p]||[]).push(o)})
  Object.keys(groups).map(Number).sort((a,b)=>b-a).forEach(p=>{
   const os=groups[p].sort((a,b)=>a.sn<b.sn?-1:1)
   const fromCNY=os.reduce((n,o)=>n+o.escrow,0)
   const bookLocal=+(os.reduce((n,o)=>n+o.escrowLocal,0)).toFixed(2)
   const key=s.i+':'+p
   const adjs=(FIN_ADJ[key]||[]).map(a=>({...a,order_sn:os[Math.min(a.orderIdx||0,os.length-1)]?.sn||''}))
   const adjSum=+adjs.reduce((n,a)=>n+a.adj,0).toFixed(2)
   const unex=FIN_UNEXPLAINED[key]||null
   const billLocal=+(bookLocal+adjSum+(unex?unex.amountLocal:0)).toFixed(2)
   const payoutAmount=+(fromCNY*rates.USD[1]).toFixed(2)
   const id=finPayoutId(s,p)
   payouts.push({
    id,shop:s.i,off:p,date:finISO(p),time:finISO(p)+' 10:30',
    fromCurrency:cur,bookLocal,bookCNY:+fromCNY.toFixed(2),
    adjustments:adjs,unexplained:unex,unexplainedAmount:unex?unex.amountLocal:0,
    diffLocal:+(billLocal-bookLocal).toFixed(2),diffCNY:+((billLocal-bookLocal)/lr).toFixed(2),
    fromAmountLocal:billLocal,fromAmountCNY:+(billLocal/lr).toFixed(2),
    payoutCurrency:'USD',payoutAmount,exchangeRate:billLocal?(payoutAmount/billLocal).toFixed(6):'0.000000',
    payService:s.owner==='木棉贸易'?'WorldFirst':'Payoneer',payeeId:'P'+s.shopId+'88',
    orders:os
   })
  })
 })
 // —— 本土店：钱包流水（get_wallet_transaction_list 口径）——
 const wallets={}
 stores.filter(finIsLocal).forEach(s=>{
  const cur=siteCurrency[s.code],lr=rates[cur][1],isVnd=cur==='VND'
  const rd=v=>isVnd?Math.round(v):+(v.toFixed(2))
  const creditBy={}
  orders.filter(o=>o.shop===s.i&&o.status==='released').forEach(o=>{(creditBy[o.releasedOff]=creditBy[o.releasedOff]||[]).push(o)})
  const rows=[];let bal=0,seq=0
  const W=[-31,-24,-17,-10,-3,0]
  const push=(off,hm,type,code,desc,sn,delta,status,extra)=>{
   bal=rd(bal+delta);seq++
   rows.push({id:'WT26'+finPad(seq,5),off,time:finISO(off)+' '+hm,type,code,desc,sn,amount:rd(delta),balance:bal,status,...extra})
  }
  for(let o=-(FIN_SPAN-7);o<=0;o++){
   // 昨天创建的提现今天到账（WITHDRAWAL_COMPLETED：ongoing amount 减少，可用余额不变）
   if(o<0&&W.includes(o-1))push(o,'14:30','WITHDRAWAL_COMPLETED',202,'提现到账 · 银行账户 ****6789（VietinBank）','',0,'COMPLETED')
   ;(creditBy[o]||[]).forEach((od,i)=>push(o,'08:'+finPad(12+i%40),'ESCROW_VERIFIED_ADD',101,'订单结算入账 · '+od.product,od.sn,od.escrowLocal,'COMPLETED',{prod:od.product}))
   if(o%3===0){const amt=rd(dayData(s,60+o).ads*lr);if(amt>0)push(o,'07:30','PAID_ADS_CHARGE',450,'广告花费扣款（Ads API 账单按日扣费）','',-amt,'COMPLETED')}
   if(o===-6)push(o,'11:05','AFFILIATE_FEE_DEDUCT',460,'联盟营销佣金（AFFILIATE_FEE_DEDUCT）','',-rd(0.5*lr),'COMPLETED')
   if(o===-5)push(o,'11:10','ADJUSTMENT_MINUS',402,'订单调整 · 卖家承担退货运费','',-rd(0.8*lr),'COMPLETED')
   if(W.includes(o)&&bal>0){
    const amt=Math.floor(bal*0.55/100000)*100000
    if(amt>=100000)push(o,'09:15','WITHDRAWAL_CREATED',201,o===0?'提现申请 · 银行账户 ****6789（处理中）':'提现到银行账户 ****6789','',-amt,o===0?'PENDING':'COMPLETED')
   }
  }
  wallets[s.i]={shop:s.i,cur,lr,rows,balance:bal,pending:rows.filter(r=>r.type==='WITHDRAWAL_CREATED'&&r.status==='PENDING').reduce((n,r)=>n+Math.abs(r.amount),0)}
 })
 const bySn={};orders.forEach(o=>{bySn[o.sn]=o})
 _finCache={orders,bySn,payouts,wallets}
 return _finCache
}
const finWallet=si=>finLedger().wallets[si]||null
function finOrdersPeriod(shops,days){
 const ids=new Set(shops.map(s=>s.i)),lo=-(days-1)
 return finLedger().orders.filter(o=>ids.has(o.shop)&&o.off>=lo&&o.off<=0)
}
function finBatchesPeriod(shops,days){
 const ids=new Set(shops.map(s=>s.i)),lo=-(days-1)
 return finLedger().payouts.filter(p=>ids.has(p.shop)&&p.off>=lo&&p.off<=0)
}
function finWalletSummary(shops,days){
 const locals=shops.filter(finIsLocal);if(!locals.length)return null
 let bal=0,pend=0,inAmt=0,outAmt=0
 locals.forEach(s=>{const w=finWallet(s.i);if(!w)return;bal+=w.balance/w.lr;pend+=w.pending/w.lr;w.rows.filter(r=>r.off>=-(days-1)).forEach(r=>{r.amount>0?inAmt+=r.amount/w.lr:outAmt+=Math.abs(r.amount)/w.lr})})
 return {bal,pend,inAmt,outAmt}
}
// 对账状态：no diff → 一致；diff & 已核销 → 已核销；否则 待核查
function finReconCat(p){
 if(!p.diffLocal)return 'ok'
 return db.finance?.recon?.[p.id]?'done':'pending'
}
function finReconPill(p){
 const c=finReconCat(p)
 if(c==='ok')return '<span class="finPill p-green">一致</span>'
 if(c==='done')return '<span class="finPill p-violet">已核销</span>'
 return '<span class="finPill p-red">待核查</span>'
}
function finAgg(shops,days){
 const acc={sales:0,paid:0,refundCost:0,shipping:0,fees:0,commission:0,txnFee:0,serviceFee:0,ads:0,goods:0,profit:0}
 shops.forEach(s=>{for(let t=60-days+1;t<=60;t++){const d=dayData(s,t);for(const k in acc)acc[k]+=d[k]}})
 acc.net=acc.sales-acc.refundCost-acc.shipping-acc.fees
 return acc
}

// 回款预测：在途订单（待放款 / 待结算）按预计拨款日（finPayoutDay）归集，未来 3 / 6 / 9 天
function finForecast(shops){
 const b={}
 finOrdersPeriod(shops,7).filter(o=>o.status!=='released').forEach(o=>{
  const p=finPayoutDay(o.off+7),s=stores[o.shop]
  const x=b[p]=b[p]||{p,cny:0,cnt:0,cb:0,cbCnt:0,local:0,localCnt:0}
  x.cny+=o.escrow;x.cnt++
  if(finIsCB(s)){x.cb+=o.escrow;x.cbCnt++}else{x.local+=o.escrow;x.localCnt++}
 })
 return Object.values(b).filter(x=>x.cny>0).sort((a,c)=>a.p-c.p)
}

// ================= 图表组件（内联 SVG） =================
// 财务概览 · 大号订单结算金额趋势图（约 1000×330，独立于全局 trend() 的 780×241）
function finTrendSvg(values,previous,labels){
 const W=1000,H=330,L=78,R=24,T=20,B=38,n=values.length
 const raw=Math.max(...values,...previous,1)*1.06
 const nice=x=>{const m=Math.pow(10,Math.floor(Math.log10(x))),v=x/m;return (v<=1?1:v<=2?2:v<=2.5?2.5:v<=3?3:v<=4?4:v<=5?5:v<=8?8:10)*m}
 const st=nice(raw/4),yMax=st*4
 const x=i=>L+(W-L-R)*i/(n-1),y=v=>T+(H-T-B)*(1-v/yMax)
 const path=data=>data.map((v,i)=>{if(!i)return 'M'+x(i).toFixed(1)+' '+y(v).toFixed(1);const mid=(x(i-1)+x(i))/2;return 'C'+mid.toFixed(1)+' '+y(data[i-1]).toFixed(1)+' '+mid.toFixed(1)+' '+y(v).toFixed(1)+' '+x(i).toFixed(1)+' '+y(v).toFixed(1)}).join(' ')
 const grid=[0,1,2,3,4].map(k=>{const gv=st*k,yy=y(gv).toFixed(1);return `<line x1="${L}" x2="${W-R}" y1="${yy}" y2="${yy}" stroke="${k?'#e9ebf3':'#dfe3ee'}" stroke-dasharray="${k?'4 4':''}"/><text x="${L-10}" y="${(y(gv)+4).toFixed(1)}" text-anchor="end" class="finTrAxis">${k?money(gv):'0'}</text>`}).join('')
 const stepN=n<=14?1:n<=21?2:Math.ceil(n/10)
 const xl=labels.map((lb,i)=>((i%stepN===0)||i===n-1)?`<text x="${x(i).toFixed(1)}" y="${H-10}" text-anchor="middle" class="finTrAxis">${lb}</text>`:'').join('')
 const hit=Math.max(18,(W-L-R)/(n-1))
 const dots=values.map((v,i)=>`<g class="finTrDot"><circle cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="4.5" stroke="#fff" stroke-width="2" fill="#6454ea"/><rect x="${(x(i)-hit/2).toFixed(1)}" y="${T}" width="${hit.toFixed(1)}" height="${H-T-B}" fill="transparent"><title>${labels[i]} 本期 ${money(v)} · 上期 ${money(previous[i])}</title></rect></g>`).join('')
 return `<svg class="finTr" viewBox="0 0 ${W} ${H}" role="img" aria-label="订单结算金额趋势图"><defs><linearGradient id="finTrFade" x2="0" y2="1"><stop stop-color="#6654ee" stop-opacity=".22"/><stop offset="1" stop-color="#6654ee" stop-opacity="0"/></linearGradient></defs>${grid}<path d="${path(previous)}" fill="none" stroke="#b4bccf" stroke-width="2" stroke-dasharray="6 6"/><path d="${path(values)}L${x(n-1).toFixed(1)} ${H-B}L${x(0).toFixed(1)} ${H-B}Z" fill="url(#finTrFade)"/><path d="${path(values)}" fill="none" stroke="#6454ea" stroke-width="3" stroke-linecap="round"/>${dots}${xl}</svg>`
}
function finWaterfall(items){
 const W=920,rowH=46,top=8,left=104,right=768,n=items.length,H=top*2+n*rowH+16
 let run=0
 const rows=items.map(it=>{
  const total=it.type==='total'||it.type==='sub'
  let s0,e0
  if(total){s0=0;e0=it.v}else{s0=run;e0=run+it.v}
  run=e0
  return {...it,a:Math.min(s0,e0),b:Math.max(s0,e0),after:e0}
 })
 const maxV=Math.max(...rows.map(r=>r.b),1),span=right-left
 const x=v=>left+span*v/maxV
 let out=''
 for(let g=0;g<=4;g++){const gx=left+span*g/4;out+=`<path d="M${gx.toFixed(1)} ${top-2}V${H-14}" stroke="#eef0f6"/><text x="${gx.toFixed(1)}" y="${H-2}" text-anchor="middle" class="finWfSm">${money(maxV*g/4)}</text>`}
 rows.forEach((r,i)=>{
  const y=top+i*rowH,cy=y+rowH/2-4
  out+=`<path d="M0 ${(y+rowH-2).toFixed(1)}H${W}" stroke="#f3f5f9"/>`
  out+=`<text x="0" y="${cy+4}" class="finWfLb">${esc(r.label)}</text>`
  // 连接线：上一行末端 → 本行起点
  if(i>0&&(r.type==='neg'||rows[i-1].type==='neg')){const px=x(rows[i-1].after);out+=`<path d="M${px.toFixed(1)} ${(top+(i-1)*rowH+rowH/2+6).toFixed(1)}V${(cy-9).toFixed(1)}" stroke="#b9c0d6" stroke-dasharray="3 4"/>`}
  const x1=x(r.a),x2=x(r.b),w=Math.max(3,x2-x1)
  const cls=r.type==='neg'?'finWfNeg':r.type==='sub'?'finWfSub':'finWfTot'
  out+=`<rect x="${x1.toFixed(1)}" y="${cy-9}" width="${w.toFixed(1)}" height="18" rx="5" class="${cls}"><title>${esc(r.label)} ${money(r.v)}（占成交额 ${(r.v/maxV*100).toFixed(1)}%）</title></rect>`
  out+=`<text x="${W}" y="${cy+4}" text-anchor="end" class="finWfVal">${r.v<0?'−':''}${money(Math.abs(r.v))}<tspan class="finWfSm" dx="7">${(r.v/maxV*100).toFixed(1)}%</tspan></text>`
 })
 return `<svg class="finWf" viewBox="0 0 ${W} ${H}" role="img" aria-label="利润形成瀑布图">${out}</svg>`
}

// ================= 页面入口 =================
function financePage(name){
 const fn=name==='收入明细'?finIncomePage:name==='打款与钱包'?finPayoutsPage:name==='结算对账'?finReconPage:name==='利润分析'?finProfitPage:finOverviewPage
 return fn()
}
const finToolsHtml=(expKey,expLabel)=>`<div class="finTools">${btn(icon('ShieldCheck',15)+' API 范围与口径','finApi','','finBtn')}${expKey?btn(icon('Download',15)+' '+(expLabel||'导出 CSV'),'finExport',expKey,'finBtn'):''}</div>`

// ================= ① 财务概览 =================
function finOverviewPage(){
 const days=state.days,shops=scoped()
 if(!shops.length)return title('财务概览','当前筛选范围没有店铺')+empty('当前筛选范围没有店铺，请调整顶部的主体 / 市场 / 店铺筛选')
 const {now:a,prev:b,daily}=report(shops)
 const ords=finOrdersPeriod(shops,days)
 const by=st=>ords.filter(o=>o.status===st)
 const pO=by('pending'),rO=by('release'),dO=by('released')
 const S=list=>list.reduce((n,o)=>n+o.escrow,0)
 const pS=S(pO),rS=S(rO),dS=S(dO),tot=Math.max(pS+rS+dS,1)
 const g=b.net?a.net/b.net-1:0
 const batches=finBatchesPeriod(shops,days)
 const pendRecon=batches.filter(p=>finReconCat(p)==='pending')
 const wsum=finWalletSummary(shops,days)
 const stmts=(db.finance?.statements||[]).filter(x=>x.status==='READY').length
 const header=title('财务概览',`近 ${days} 天 · ${shops.length} 家店铺 · ${state.currency} 汇总 · 订单收入（get_escrow_detail）与拨款单（get_payout_detail）同源，口径与经营看板一致`,finToolsHtml('shops','导出店铺汇总'))
 const seg=v=>(100*v/tot).toFixed(1)+'%'
 const hero=`<article class="finHero">
  <div class="finHeroGlow"></div>
  <div class="finHeroMain">
   <small class="finHeroK">订单结算金额（含待结算） · 近 ${days} 天 · ${day(1-days)} – ${day(0)}</small>
   <div class="finHeroNum">${money(a.net)}</div>
   <div class="finHeroSub">
    <span class="finHeroChip ${g>=0?'up':'down'}">${g>=0?'▲':'▼'} ${Math.abs(g*100).toFixed(1)}% 较上期</span>
    <span>成交额 <b>${money(a.sales)}</b></span><span>退款扣减 <b>${money(a.refundCost)}</b></span><span>平台费用 <b>${money(a.fees)}</b></span><span>物流费 <b>${money(a.shipping)}</b></span>
   </div>
  </div>
  <div class="finHeroSide">
   <div class="finSegBar"><i class="segD" style="width:${seg(dS)}"></i><i class="segR" style="width:${seg(rS)}"></i><i class="segP" style="width:${seg(pS)}"></i></div>
   <div class="finSegLegend">
    <button class="segItem" data-act="finGoStatus" data-key="released" title="查看已放款订单"><i class="segD"></i><small>已放款 Released</small><b>${money(dS)}</b><em>${dO.length} 单 · ${seg(dS)} →</em></button>
    <button class="segItem" data-act="finGoStatus" data-key="release" title="查看待放款订单"><i class="segR"></i><small>待放款 To Release</small><b>${money(rS)}</b><em>${rO.length} 单 · ${seg(rS)} →</em></button>
    <button class="segItem" data-act="finGoStatus" data-key="pending" title="查看待结算订单"><i class="segP"></i><small>待结算 Pending</small><b>${money(pS)}</b><em>${pO.length} 单 · ${seg(pS)} →</em></button>
   </div>
  </div>
 </article>`
 const stats=`<div class="stats finStats">
  ${finStat('成交额',money(a.sales),finCmp(a.sales,b.sales))}
  ${finStat('订单结算金额',money(a.net),'<small>占成交额 '+pct(a.sales?a.net/a.sales:0)+'</small>'+finCmp(a.net,b.net))}
  ${finStat('退款扣减',money(a.refundCost),'<small>退款率 '+pct(a.refundRate)+'</small>'+finCmp(a.refundCost,b.refundCost,false))}
  ${finStat('平台费用',money(a.fees),'<small>占成交额 '+pct(a.sales?a.fees/a.sales:0)+' · 佣金 '+money(a.commission)+'</small>'+finCmp(a.fees,b.fees,false))}
  ${finStat('物流费',money(a.shipping),'<small>占成交额 '+pct(a.sales?a.shipping/a.sales:0)+'</small>'+finCmp(a.shipping,b.shipping,false))}
  ${finStat('广告花费',money(a.ads),'<small>来自 Ads API 口径</small>'+finCmp(a.ads,b.ads,false))}
  ${finStat('采购成本',money(a.goods),'<small>按商品成本系数估算，订单按权重分摊</small>')}
  ${finStat('预估利润',money(a.profit),'<small>利润率 '+pct(a.margin)+'</small>'+finCmp(a.profit,b.profit))}
 </div>`
 // 待处理事项
 const tasks=[]
 if(pendRecon.length)tasks.push(['c0','TriangleAlert','账单差异待核查',pendRecon.length,'财务管理/结算对账'])
 if(rO.length)tasks.push(['c1','Clock','待放款订单（To Release）',rO.length,'财务管理/收入明细'])
 if(pO.length)tasks.push(['c2','ReceiptText','待结算订单（Pending）',pO.length,'财务管理/收入明细'])
 if(wsum&&wsum.pend>0.5)tasks.push(['c3','Landmark','钱包提现中（处理中）',1,'财务管理/打款与钱包'])
 if(stmts)tasks.push(['c0','ClipboardList','已生成报表待下载',stmts,'财务管理/结算对账'])
 const taskHtml=tasks.length?tasks.map(([c,ic,label,n,id])=>`<button class="task" data-go="${id}"><i class="badge ${c}">${icon(ic)}</i>${label}<b>${n}</b>${icon('ChevronRight',15)}</button>`).join(''):'<p class="hintTxt">当前没有待处理的财务事项。</p>'
 // 订单结算金额趋势（整行大图）
 const line=daily.map(d=>d.net),curLine=line.slice(days),prevLine=line.slice(0,days),labels=curLine.map((_,i)=>day(i-(days-1)))
 const sumCur=curLine.reduce((a,b)=>a+b,0),sumPrev=prevLine.reduce((a,b)=>a+b,0),avg=sumCur/days
 const peakV=Math.max(...curLine),peakI=curLine.indexOf(peakV),mom=sumPrev?sumCur/sumPrev-1:0
 const trendCard=`<article class="card finCard finTrendCard">
  <div class="between finTrendHead">
   <h3>订单结算金额趋势 <small>近 ${days} 天 · 每日订单结算金额（net，含待结算）· 虚线为上期</small></h3>
   <div class="finTrendChips">
    <div><small>本期合计</small><b>${money(sumCur)}</b></div>
    <div><small>日均</small><b>${money(avg)}</b></div>
    <div><small>峰值日</small><b>${money(peakV)}<em>${labels[peakI]||''}</em></b></div>
    <div><small>较上期</small><b class="${mom>=0?'finIn':'finOut'}">${sumPrev?(mom>=0?'▲ ':'▼ ')+Math.abs(mom*100).toFixed(1)+'%':'—'}</b></div>
   </div>
  </div>
  ${finTrendSvg(curLine,prevLine,labels)}
  <div class="finTrendLegend"><span><i class="finLgLine"></i>本期订单结算金额</span><span><i class="finLgDash"></i>上期（前 ${days} 天）</span><span class="finMuted">${day(1-days)} – ${day(0)} · 悬停数据点看每日数值</span>${link('财务管理/收入明细','收入明细 →')}</div>
 </article>`
 const tasksCard=`<article class="card finCard finTasksCard"><div class="between"><h3>待处理事项 <small>本地演示 · 点击前往</small></h3></div><div class="finTasks finTasksRow">${taskHtml}</div>
   <div class="finMiniNote">${icon('Sparkles',15)}<span>回款三段：<b>待结算</b> → 订单完成/核销后进入 <b>待放款</b> → 进入拨款批次后为 <b>已放款</b>。提现与银行卡仅卖家中心操作。</span></div></article>`
 const panels=trendCard+tasksCard
 // 资金流向瀑布
 const wfItems=[{label:'成交额',v:a.sales,type:'total'},{label:'退款扣减',v:-a.refundCost,type:'neg'},{label:'平台费用',v:-a.fees,type:'neg'},{label:'物流费',v:-a.shipping,type:'neg'},{label:'订单结算金额',v:a.net,type:'sub'},{label:'采购成本',v:-a.goods,type:'neg'},{label:'广告花费',v:-a.ads,type:'neg'},{label:'预估利润',v:a.profit,type:'total'}]
 const wfSec=section('资金流向 · 从成交额到预估利润',finWaterfall(wfItems),`<small>订单结算金额 = 成交额 − 退款 − 平台费用 − 物流费 · 预估利润 = 订单结算金额 − 采购成本 − 广告花费</small>`)
 // 回款预测（未来 9 天）
 const fc=finForecast(shops),fcTotal=fc.reduce((n,x)=>n+x.cny,0),fcCnt=fc.reduce((n,x)=>n+x.cnt,0),fcMax=Math.max(...fc.map(x=>x.cny),1)
 const fcSec=fc.length?section('回款预测 · 未来 9 天预计到账',`<div class="finFcSum"><span>预计到账 <b>${money(fcTotal)}</b> · ${fcCnt} 单 · <span class="finPill p-amber">待放款按拨款批次日</span> <span class="finPill p-blue">待结算按回款周期 +7 天估算</span></span><span>CNY · 仅当前在途订单，不含后续新单</span></div><div class="finFc">${fc.map((x,i)=>`<div class="finFcCol ${i===0?'hot':''}"><div class="finFcTop"><b>${day(x.p)}</b><span class="finPill ${i===0?'p-violet':'p-blue'}">+${x.p} 天</span></div><div class="finFcAmt">${money(x.cny)}</div><div class="finFcBar"><i style="width:${(100*x.cny/fcMax).toFixed(1)}%"></i></div><div class="finFcMeta">${x.cnt} 单${x.cb?` · 跨境拨款 ${money(x.cb)}（${x.cbCnt} 单）`:''}${x.local?` · 本土入钱包 ${money(x.local)}（${x.localCnt} 单）`:''}</div></div>`).join('')}</div>`,`<small>按预计拨款日（跨境批次 / 本土入钱包）归集</small>`):''
 // 店铺回款与对账表
 const rows=shops.map(s=>{
  const r=report([s]).now,so=ords.filter(o=>o.shop===s.i),bs=batches.filter(p=>p.shop===s.i)
  const gs=st=>so.filter(o=>o.status===st).reduce((n,o)=>n+o.escrow,0)
  const pend=bs.filter(p=>finReconCat(p)==='pending').length
  const diff=bs.reduce((n,p)=>n+p.diffCNY,0)
  return [storeLabel(s),`<small>${s.type}${finIsCB(s)?' · '+(s.merchantName||'SIP 主店'):' · 钱包'}</small>`,money(r.sales),money(r.refundCost),money(r.fees),money(r.shipping),`<b>${money(r.net)}</b>`,`${money(gs('released'))}<div class="hintTxt">待放款 ${money(gs('release'))} · 待结算 ${money(gs('pending'))}</div>`,pend?`<span class="finPill p-red">待核查 ${pend}</span>`:(diff?`<span class="finPill p-violet">已核销</span>`:'<span class="finPill p-green">一致</span>')+(diff?`<div class="hintTxt">差异 ${money(diff)}</div>`:''),`<button class="finBtn" data-act="finGoShop" data-key="${s.i}">收入明细 →</button>`]
 })
 const storeSec=finCard(`<div class="between"><h3>店铺回款与对账 <small>${shops.length} 家店铺 · 点击行查看该店收入明细</small></h3>${link('财务管理/打款与钱包','打款与钱包 →')}</div>${finTable(['店铺','类型','成交额','退款','平台费用','物流费','订单结算金额','已放款 / 在途','对账','操作'],rows,'',shops.map(s=>`data-finrow="shop" data-finkey="${s.i}"`))}`)
 return header+hero+stats+panels+fcSec+wfSec+storeSec+`<p class="hintTxt">口径：金额为 CNY 演示口径；订单收入由 dayData() 同源派生，Σ escrow_amount = 订单结算金额；已放款 = 已进入拨款批次（跨境店）或已入钱包（本土店）。实际到账以平台拨款单 / 钱包流水为准，差异在「结算对账」核销。</p>`
}

// ================= ② 收入明细 =================
function finIncomePage(){
 const days=state.days,shops=scoped()
 if(!shops.length)return title('收入明细','当前筛选范围没有店铺')+empty('当前筛选范围没有店铺，请调整顶部筛选')
 const all=finOrdersPeriod(shops,days)
 const cnt={pending:0,release:0,released:0},sum={pending:0,release:0,released:0}
 all.forEach(o=>{cnt[o.status]++;sum[o.status]+=o.escrow})
 const st=state.finSt||'',q=(state.finQ||'').trim().toLowerCase()
 const list=all.filter(o=>(!st||o.status===st)&&(!q||o.sn.toLowerCase().includes(q)||o.product.toLowerCase().includes(q)||o.method.toLowerCase().includes(q)))
  .sort((a,b)=>b.off-a.off||(a.sn<b.sn?-1:1))
 const per=state.finPer||12,pages=Math.max(1,Math.ceil(list.length/per)),pg=Math.min(Math.max(1,state.finPage||1),pages)
 const pageRows=list.slice((pg-1)*per,pg*per)
 const rows=pageRows.map(o=>{
  const s=stores[o.shop],payDay=o.status==='released'?finPayoutDay(o.releasedOff):finPayoutDay(o.off+7)
  const payTxt=o.status==='released'?`<b>${finMD(o.releasedOff)}</b> 已放款<div class="hintTxt">${finIsCB(s)?'拨款 '+finMD(payDay):'入钱包 '+finMD(o.releasedOff)}</div>`:`<span class="finMuted">预计 ${finMD(payDay)}</span>`
  return [`<b class="finSn">${o.sn}</b><div class="hintTxt">${o.date}</div>`,storeLabel(s),esc(o.product),`<i class="finTag">${esc(o.method)}</i>`,finStPill(o.status),`<b class="${o.escrow<0?'negative':''}">${money(o.escrow)}</b><div class="hintTxt">${finCur(o.escrowLocal,o.cur)}</div>`,payTxt,`<button class="finBtn" data-act="finOrderDetail" data-key="${o.sn}">明细</button>`]
 })
 const header=title('收入明细',`订单级收入 · get_income_detail（My Income 口径）/ get_escrow_detail · 近 ${days} 天 · ${shops.length} 家店铺 · CNY`,'<div class="finTools">'+btn(icon('ShieldCheck',15)+' API 范围与口径','finApi','','finBtn')+btn(icon('Download',15)+' 导出筛选结果','finExport','orders','finBtn')+'</div>')
 const stats=`<div class="stats finStats">
  ${finStat('待结算 Pending',money(sum.pending),'<small>'+cnt.pending+' 单 · 下单 0–2 天，尚未完成/核销</small>')}
  ${finStat('待放款 To Release',money(sum.release),'<small>'+cnt.release+' 单 · 下单 3–6 天，等待拨款批次</small>')}
  ${finStat('已放款 Released',money(sum.released),'<small>'+cnt.released+' 单 · 已进入拨款单 / 钱包入账</small>')}
  ${finStat('本期合计',money(sum.pending+sum.release+sum.released),'<small>'+all.length+' 单 · 与财务概览订单结算金额一致</small>')}
 </div>`
 const segBtns=[['','全部 '+all.length],['pending','待结算 '+cnt.pending],['release','待放款 '+cnt.release],['released','已放款 '+cnt.released]].map(([k,l])=>`<button data-act="finStatus" data-key="${k}" class="${st===k?'active':''}">${l}</button>`).join('')
 const filters=`<div class="filters finFilters"><div class="segment finSeg">${segBtns}</div><input class="finSearch" data-finq placeholder="搜索订单号 / 商品 / 支付方式" value="${esc(state.finQ||'')}"><span class="scope">当前显示 ${rows.length} / ${list.length} 条</span></div>`
 const table=finCard(list.length?finTable(['订单号 / 下单日期','店铺','商品','支付方式','状态','结算金额（CNY）','打款时间','操作'],rows,'finScroll',pageRows.map(o=>`data-finrow="order" data-finkey="${o.sn}"`))+finPager(pg,pages,list.length,'finPage',per):empty('当前筛选条件下没有收入记录，试试切换状态或清空搜索'))
 const banner=`<div class="apiBanner"><b>收入明细 · v2.payment.get_income_detail / get_escrow_detail</b><span>收入状态：CB 0 To Release · 1 Released · 2 Pending；Local 1 Released · 2 Pending ｜ Released 状态才使用 date_from / date_to（跨度 ≤14 天），Pending / To Release 返回当前全部在途记录 ｜ 单笔明细走 get_escrow_detail(order_sn) ｜ 本 Demo 以「下单后 0–2 天待结算 · 3–6 天待放款 · 7 天+ 已放款」近似平台回款周期</span></div>`
 return header+banner+stats+filters+table
}

// ================= ③ 打款与钱包 =================
function finPayoutsPage(){
 const tab=['拨款记录','钱包流水'].includes(state.tab)?state.tab:'拨款记录'
 const header=title('打款与钱包',`跨境店：拨款记录（get_payout_detail）· 本土店：钱包流水（get_wallet_transaction_list）· 近 ${state.days} 天 · CNY 折算`,finToolsHtml(tab==='拨款记录'?'payouts':'wallet',tab==='拨款记录'?'导出拨款记录':'导出钱包流水'))
 return header+strip('拨款记录 钱包流水',tab)+(tab==='拨款记录'?finPayoutTab():finWalletTab())
}
function finPayoutTab(){
 const days=state.days,shops=finCBShops()
 const banner=`<div class="apiBanner"><b>拨款记录 · v2.payment.get_payout_detail（仅跨境店 CB）</b><span>payout_time_from / payout_time_to 跨度 ≤15 天 ｜ page_no · page_size ≤100 ｜ 返回 payout_info（原币结算 → 打款币种、汇率、服务商、收款账户）+ escrow_list（本批次订单）+ offline_adjustment_list（线下调整）｜ 本土店不适用，请切换「钱包流水」</span></div>`
 if(!shops.length)return banner+empty('当前筛选范围没有跨境店（CB），请切换范围或查看「钱包流水」')
 const batches=finBatchesPeriod(shops,days)
 const tot=b=>b.orders.reduce((n,o)=>n+o.escrow,0)
 const usdTotal=batches.reduce((n,p)=>n+p.fromAmountCNY,0)
 const pend=batches.filter(p=>finReconCat(p)==='pending').length
 const stats=`<div class="stats finStats">
  ${finStat('拨款批次',batches.length+' 笔','<small>近 '+days+' 天 · '+shops.length+' 家跨境店</small>')}
  ${finStat('折算结算总额',money(usdTotal),'<small>原币结算合计按固定汇率折算 CNY</small>')}
  ${finStat('含调整批次',batches.filter(p=>p.diffLocal).length+' 笔','<small>offline_adjustment_list 或未解释差额</small>')}
  ${finStat('待核查',pend+' 笔',pend?'<small><em class="negative">存在未核销差异</em></small>':'<small>全部已核销或一致</small>')}
 </div>`
 const per=state.finPer||12,pages=Math.max(1,Math.ceil(batches.length/per)),pg=Math.min(Math.max(1,state.finPayoutPage||1),pages)
 const pageRows=batches.slice((pg-1)*per,pg*per)
 const rows=pageRows.map(p=>{
  const s=stores[p.shop],adj=p.adjustments,adjSum=adj.reduce((n,a)=>n+a.adj,0)
  return [`<b class="finSn">${p.id}</b>`,`${storeLabel(s)}<div class="hintTxt">${p.payService} · ${p.payeeId}</div>`,p.time,`<b>${finCur(p.payoutAmount,'USD')}</b><div class="hintTxt">${finCur(p.bookLocal,p.fromCurrency)} · 汇率 ${p.exchangeRate}</div>`,p.orders.length+' 单',adj.length?`${adj.length} 笔 · <span class="${adjSum<0?'negative':''}">${finCur(adjSum,p.fromCurrency)}</span>`:(p.unexplained?'<span class="negative">未解释差额</span>':'—'),finReconPill(p),`<button class="finBtn" data-act="finPayoutDetail" data-key="${p.id}">查看拨款单</button>`]
 })
 const table=finCard(batches.length?finTable(['拨款单号','店铺 / 收款账户','打款时间','打款金额 payout_amount','订单数','线下调整','状态','操作'],rows,'finScroll',pageRows.map(p=>`data-finrow="payout" data-finkey="${p.id}"`))
  +finPager(pg,pages,batches.length,'finPayPage',per)
  +`<p class="hintTxt">打款金额按 payout_currency=USD 演示，下方小字为原币结算 from_amount 与 exchange_rate；pay_service / payee_id 对应 payout_info 字段。点击行或「查看拨款单」查看 escrow_list 与 offline_adjustment_list。</p>`:empty('近周期内没有已放款的拨款批次（订单完成后约 7 天进入拨款批次）'))
 return banner+stats+table
}
function finWalletTab(){
 const days=state.days,locals=finLocalShops()
 const banner=`<div class="apiBanner"><b>钱包流水 · v2.payment.get_wallet_transaction_list（仅本土店 Local）</b><span>create_time_from / create_time_to 跨度 ≤15 天 ｜ page_size ≤100 ｜ transaction_type：101 ESCROW_VERIFIED_ADD · 201 WITHDRAWAL_CREATED · 202 WITHDRAWAL_COMPLETED · 402 ADJUSTMENT_MINUS · 450 PAID_ADS_CHARGE · 460 AFFILIATE_FEE_DEDUCT ｜ 提现、绑卡仅卖家中心支持（Payment API 无提现接口），本页流水只读</span></div>`
 if(!locals.length)return banner+empty('当前筛选范围没有本土店（Local）。钱包流水仅适用本土店；跨境店请查看「拨款记录」')
 const wt=state.finWt||''
 const group=t=>t==='ESCROW_VERIFIED_ADD'?'订单入账':t.startsWith('WITHDRAWAL')?'提现':t==='PAID_ADS_CHARGE'?'广告扣费':'调整'
 let html=''
 locals.forEach(s=>{
  const w=finWallet(s.i);if(!w)return
  const lo=-(days-1)
  const inAmt=w.rows.filter(r=>r.off>=lo&&r.amount>0).reduce((n,r)=>n+r.amount,0)
  const outAmt=w.rows.filter(r=>r.off>=lo&&r.amount<0).reduce((n,r)=>n+Math.abs(r.amount),0)
  const allRows=w.rows.filter(r=>r.off>=lo)
  const list=allRows.filter(r=>!wt||group(r.type)===wt).slice().reverse()
  const per=state.finPer||12,pages=Math.max(1,Math.ceil(list.length/per)),pg=Math.min(Math.max(1,state.finWtPage||1),pages)
  const pageRows=list.slice((pg-1)*per,pg*per).map(r=>{
   const sign=r.amount>0?'+':r.amount<0?'−':''
   const stCls=r.status==='COMPLETED'?'p-green':'p-amber'
   return [r.time,`<b>${group(r.type)}</b><div class="hintTxt">${r.type} · ${r.code}</div>`,esc(r.desc)+(r.sn?`<div class="hintTxt">订单 ${r.sn}</div>`:''),`<b class="${r.amount>0?'finIn':r.amount<0?'finOut':''}">${sign}${finCur(Math.abs(r.amount),w.cur)}</b>`,finCur(r.balance,w.cur),`<span class="finPill ${stCls}">${r.status==='COMPLETED'?'已完成':'处理中'}</span>`]
  })
  const segBtns=[['','全部'],['订单入账','订单入账'],['提现','提现'],['调整','调整'],['广告扣费','广告扣费']].map(([k,l])=>`<button data-act="finWt" data-key="${k}" class="${wt===k?'active':''}">${l}</button>`).join('')
  html+=`<article class="finWallet">
   <div class="finWalletMain">
    <small>钱包可用余额 · ${esc(s.name)}（${s.code} 本土店 · wallet ${w.cur}）</small>
    <div class="finWalletNum">${finCur(w.balance,w.cur)}</div>
    <div class="finWalletSub">
     <span>≈ ${money(w.balance/w.lr)} CNY 折算</span>
     <span>提现中 <b>${finCur(w.pending,w.cur)}</b></span>
     <span>近 ${days} 天入账 <b class="finIn">+${finCur(inAmt,w.cur)}</b></span>
     <span>出账 <b class="finOut">−${finCur(outAmt,w.cur)}</b></span>
    </div>
   </div>
   <div class="finWalletSide"><i>${icon('Landmark',22)}</i><span>提现、银行卡与收款账户管理仅<b>卖家中心</b>支持<br><small>Payment API 无提现 / 绑卡接口 · 本页流水只读</small></span></div>
  </article>
  <div class="filters finFilters"><div class="segment finSeg">${segBtns}</div><span class="scope">共 ${list.length} 条流水 · 按时间倒序</span></div>
  ${finCard(list.length?finTable(['时间','流水类型','说明','金额','余额','状态'],pageRows,'finScroll')+finPager(pg,pages,list.length,'finWtPage',per):empty('当前筛选条件下没有钱包流水'))}`
 })
 return banner+html
}

// ================= ④ 结算对账 =================
function finReconPage(){
 const days=state.days,shops=scoped()
 const cbs=shops.filter(finIsCB)
 const locals=shops.filter(finIsLocal)
 const header=title('结算对账',`平台拨款单 vs Tengo 账面 · 按拨款批次核对 · 近 ${days} 天 · ${shops.length} 家店铺`,'<div class="finTools">'+btn(icon('ShieldCheck',15)+' API 范围与口径','finApi','','finBtn')+btn(icon('Download',15)+' 导出对账单','finExport','recon','finBtn')+'</div>')
 const banner=`<div class="apiBanner"><b>结算对账 · 平台拨款单 vs Tengo 账面</b><span>账面应结算 = 本批次订单 escrow_amount 之和（get_escrow_detail）｜ 账单金额 = payout_info.from_amount（原币）｜ 差异 = offline_adjustment_list 调整项之和 + 未解释差额（需人工核实）｜ 核销只写本机记录并记操作日志，不会修改平台账单</span></div>`
 if(!cbs.length)return header+banner+empty('当前筛选范围内没有跨境店，对账按跨境店拨款批次核对'+(locals.length?'；本土店钱包流水见「打款与钱包 → 钱包流水」':'')+ '。')
 const all=finBatchesPeriod(cbs,days)
 const cat=p=>finReconCat(p)
 const counts={pending:all.filter(p=>cat(p)==='pending').length,done:all.filter(p=>cat(p)==='done').length,ok:all.filter(p=>cat(p)==='ok').length}
 const st=state.finReconSt||''
 const list=st?all.filter(p=>cat(p)===st):all
 const billCNY=all.reduce((n,p)=>n+p.fromAmountCNY,0),bookCNY=all.reduce((n,p)=>n+p.bookCNY,0),diffCNY=all.reduce((n,p)=>n+p.diffCNY,0)
 const stats=`<div class="stats finStats">
  ${finStat('对账单数',all.length+' 笔','<small>近 '+days+' 天 · '+cbs.length+' 家跨境店</small>')}
  ${finStat('账单金额合计',money(billCNY),'<small>payout_info.from_amount 折算 CNY</small>')}
  ${finStat('账面应结算合计',money(bookCNY),'<small>订单 escrow_amount 之和</small>')}
  ${finStat('差异合计',money(diffCNY),counts.pending?'<small><em class="negative">待核查 '+counts.pending+' 笔</em></small>':'<small>全部已核销或一致</small>')}
 </div>`
 const segBtns=[['','全部 '+all.length],['pending','待核查 '+counts.pending],['done','已核销 '+counts.done],['ok','一致 '+counts.ok]].map(([k,l])=>`<button data-act="finReconSt" data-key="${k}" class="${st===k?'active':''}">${l}</button>`).join('')
 const per=state.finPer||12,pages=Math.max(1,Math.ceil(list.length/per)),pg=Math.min(Math.max(1,state.finReconPage||1),pages)
 const pageRows=list.slice((pg-1)*per,pg*per)
 const sel=state.finSel||{},pendAll=all.filter(p=>cat(p)==='pending'),selIds=pendAll.filter(p=>sel[p.id]).map(p=>p.id),allSel=pendAll.length>0&&selIds.length===pendAll.length
 const rows=pageRows.map(p=>{
  const reason=p.adjustments.length?p.adjustments.map(a=>a.module).join('、'):(p.unexplained?'未解释差额':'—')
  const rc=cat(p),rec=db.finance?.recon?.[p.id]
  const ck=rc==='pending'?`<label class="finCk" title="勾选后可批量核销"><input type="checkbox" data-finsel="${p.id}" ${sel[p.id]?'checked':''} aria-label="勾选 ${p.id}"></label>`:''
  const pill=finReconPill(p)+(rc==='done'&&rec?`<div class="hintTxt">核销：${esc(userName(rec.by))} · ${esc(rec.time)}</div>`:'')
  const ops=`<div class="finOps"><button class="finBtn" data-act="finPayoutDetail" data-key="${p.id}">差异明细</button>`+(rc==='pending'?`<button class="finBtn finBtnP" data-act="finReconMark" data-key="${p.id}">核销</button>`:rc==='done'?`<button class="finBtn" data-act="finReconUndo" data-key="${p.id}">撤销</button>`:'')+'</div>'
  return [ck,`<b class="finSn">${p.id}</b>`,storeLabel(stores[p.shop]),p.date,finCur(p.fromAmountLocal,p.fromCurrency),finCur(p.bookLocal,p.fromCurrency),`<b class="${p.diffLocal<0?'negative':p.diffLocal>0?'finIn':''}">${p.diffLocal?finCur(p.diffLocal,p.fromCurrency):'—'}</b>${p.diffLocal?`<div class="hintTxt">≈ ${money(p.diffCNY)}</div>`:''}`,`<div class="finWrw">${esc(reason)}</div>`,pill,ops]
 })
 const table=finCard(list.length?finTable(['','对账单号','店铺','打款日期','账单金额','账面应结算','差异','差异原因','状态','操作'],rows,'finScroll',pageRows.map(p=>`data-finrow="payout" data-finkey="${p.id}"`))+finPager(pg,pages,list.length,'finReconPage',per)+`<p class="hintTxt">${locals.length?'本土店（'+locals.map(s=>s.name).join('、')+'）走钱包流水，不进入拨款对账。':'当前范围不含本土店。'} 对账口径：差异 = 账单金额 − 账面应结算；核销只写本机记录（操作人 / 时间）并记操作日志，可撤销。</p>`:empty('当前筛选条件下没有对账单'))
 // 收入报表
 const stmts=db.finance?.statements||[]
 const sRows=stmts.map(x=>[`<b class="finSn">${x.id}</b>`,esc(x.name),esc(x.kind==='report'?'Income Report · 按放款时间':'Income Statement · '+(x.kind==='weekly'?'周报':'月报')),esc(x.range),x.createdAt,x.status==='READY'?'<span class="finPill p-green">已生成</span>':'<span class="finPill p-amber">生成中…</span>',x.status==='READY'?`<button class="finBtn" data-act="finStPreview" data-key="${x.id}">预览</button><button class="finBtn" data-act="finDownload" data-key="${x.id}">下载 CSV</button>`:'—'])
 const reportSec=section('收入报表 · Income Statement / Income Report',`<div class="finReportBar">
   <button class="finBtn finBtnP" data-act="finGen" data-key="weekly">${icon('ReceiptText',15)} 生成周报（statement_type=1）</button>
   <button class="finBtn" data-act="finGen" data-key="monthly">${icon('ReceiptText',15)} 生成月报（statement_type=2）</button>
   <button class="finBtn" data-act="finGen" data-key="report">${icon('Download',15)} 生成收入报告（按放款时间）</button>
   <small class="hintTxt">generate_income_statement / get_income_statement · generate_income_report / get_income_report —— 异步生成后凭 ID 取文件链接（Demo 1.2s 后变为已生成）</small>
  </div>`+(stmts.length?finTable(['报表编号','报表名称','类型 / 接口','覆盖范围','生成时间','状态','操作'],sRows):'<p class="hintTxt">还没有生成过报表。点击上方按钮生成，常用于财务归档 / 代账 / 税务核对。</p>'))
 const batchBtns=pendAll.length?`<button class="finBtn finBtnP" data-act="finReconBatch" ${selIds.length?'':'disabled'}>批量核销${selIds.length?'（'+selIds.length+'）':''}</button><button class="finBtn" data-act="finReconSelAll" ${(!st||st==='pending')?'':'disabled'}>${allSel?'取消全选':'全选待核查'}</button>`:''
 return header+banner+stats+`<div class="filters finFilters"><div class="segment finSeg">${segBtns}</div>${batchBtns}<span class="scope">筛选 ${list.length} / ${all.length} 笔</span></div>`+table+reportSec
}

// ================= ⑤ 利润分析 =================
function finProfitPage(){
 const days=state.days,shops=scoped()
 if(!shops.length)return title('利润分析','当前筛选范围没有店铺')+empty('当前筛选范围没有店铺，请调整顶部筛选')
 const {now:a,prev:b}=report(shops)
 const tab=['店铺利润','市场利润','商品利润','费用结构'].includes(state.tab)?state.tab:'店铺利润'
 const batches=finBatchesPeriod(shops.filter(finIsCB),days)
 const pendingB=batches.filter(p=>finReconCat(p)==='pending')
 const adjDone=batches.filter(p=>finReconCat(p)!=='pending').reduce((n,p)=>n+p.diffCNY,0)
 const real=a.profit+adjDone
 const header=title('利润分析',`近 ${days} 天 · ${shops.length} 家店铺 · CNY · 预估利润 = 成交额 − 退款 − 平台费用 − 物流费 − 采购成本 − 广告花费；调整后利润 = 预估利润 + 已核销账单差异`,finToolsHtml('profit:'+tab,'导出'+tab))+strip('店铺利润 市场利润 商品利润 费用结构',tab)
 const statPct=c=>c.sales?c.goods/c.sales:0
 const stats=`<div class="spBizKpis finProfitKpis">
  ${spStat({ico:'ShoppingBag',color:'#6454ea',label:'成交额',value:money(a.sales),pill:spPill(a.sales,b.sales),sub:`退款扣减 ${money(a.refundCost)} · 退款率 ${pct(a.refundRate)}`})}
  ${spStat({ico:'Wallet',color:'#3182d6',label:'订单结算金额',value:money(a.net),pill:spPill(a.net,b.net),sub:`占成交额 ${pct(a.sales?a.net/a.sales:0)}`})}
  ${spStat({ico:'TrendingUp',color:'#0e9384',label:'预估利润',value:money(a.profit),pill:spPill(a.profit,b.profit),sub:`利润率 ${pct(a.margin)}`})}
  ${spStat({ico:'Scale',color:'#7a5af8',label:'调整后利润',value:money(real),sub:`已核销调整 ${money(adjDone)}${pendingB.length?' · 待核销 '+pendingB.length+' 笔':''}`})}
  ${spStat({ico:'Box',color:'#d9822b',label:'采购成本率',value:pct(statPct(a,b)),pill:spPill(statPct(a),statPct(b),{pp:1,badUp:1}),sub:`采购成本 ${money(a.goods)}`})}
  ${spStat({ico:'Megaphone',color:'#d9534f',label:'广告费率',value:pct(a.adRate),pill:spPill(a.adRate,b.adRate,{pp:1,badUp:1}),sub:`广告花费 ${money(a.ads)} · 广告成交额 ${money(a.adSales)}`})}
 </div>`
 let body=''
 if(tab==='店铺利润'){
  const wf=finWaterfall([{label:'成交额',v:a.sales,type:'total'},{label:'退款扣减',v:-a.refundCost,type:'neg'},{label:'平台费用',v:-a.fees,type:'neg'},{label:'物流费',v:-a.shipping,type:'neg'},{label:'订单结算金额',v:a.net,type:'sub'},{label:'采购成本',v:-a.goods,type:'neg'},{label:'广告花费',v:-a.ads,type:'neg'},{label:'预估利润',v:a.profit,type:'total'}])
  body=section('利润形成 · 从成交额到预估利润',wf,'<small>未含账单差异；差异在「结算对账」核销后计入调整后利润</small>')
   +finCard(`<div class="between"><h3>店铺利润 <small>按预估利润排序</small></h3>${link('财务管理/结算对账','对账核销 →')}</div>`+finTable(['店铺','市场','成交额','订单结算金额','采购成本','广告花费','预估利润','利润率','环比','账单调整','调整后利润'],shops.map(s=>{
    const rep=report([s]),bs=batches.filter(p=>p.shop===s.i)
    const done=bs.filter(p=>finReconCat(p)!=='pending').reduce((n,p)=>n+p.diffCNY,0),pend=bs.filter(p=>finReconCat(p)==='pending').length
    return {s,r:rep.now,pr:rep.prev,done,pend}
   }).sort((x,y)=>y.r.profit-x.r.profit).map(({s,r,pr,done,pend})=>[storeLabel(s),s.market,money(r.sales),money(r.net),money(r.goods),money(r.ads),`<b>${money(r.profit)}</b>`,pct(r.margin),finCmp(r.profit,pr.profit),pend?`<span class="finPill p-red">待核销 ${pend}</span>`:(done?money(done):'—'),`<b>${money(r.profit+done)}</b>`]),'finScroll')+`<p class="hintTxt">利润率 = 预估利润 ÷ 成交额；账单调整为已核销的账单差异（CNY），待核销差异未计入调整后利润。</p>`)
 }
 if(tab==='市场利润'){
  const markets=[...new Set(shops.map(s=>s.market))]
  const rows=markets.map(m=>{const sub=shops.filter(s=>s.market===m),r=report(sub).now;return {m,n:sub.length,r}}).sort((x,y)=>y.r.profit-x.r.profit)
  const totProfit=Math.max(rows.reduce((n,x)=>n+Math.max(x.r.profit,0),0),1)
  body=finCard(`<div class="between"><h3>市场利润 <small>${markets.length} 个市场</small></h3><small>按预估利润排序</small></div>`+finTable(['市场','店铺数','成交额','订单结算金额','采购成本','广告花费','预估利润','利润率','利润占比'],rows.map(x=>{
   const r=x.r,pctP=Math.max(0,r.profit)/totProfit
   return [`<b>${esc(x.m)}</b>`,x.n+' 家',money(r.sales),money(r.net),money(r.goods),money(r.ads),`<b>${money(r.profit)}</b>`,pct(r.margin),`<div class="finMiniBar"><i style="width:${(100*pctP).toFixed(1)}%"></i><span>${pct(pctP)}</span></div>`]
  }))+`<p class="hintTxt">市场维度按店铺所在站点归并；利润占比 = 各市场正向预估利润 ÷ 正向利润合计。</p>`)
 }
 if(tab==='商品利润'){
  const list=products.map((p,i)=>{
   const sku=a.sku[i]||0,share=a.sales?sku/a.sales:0,units=Math.round(a.paid*share)
   const goodsA=units*(p.cost||0),otherA=(a.refundCost+a.fees+a.shipping)*share,adsA=a.ads*share
   const prof=sku-goodsA-otherA-adsA
   return {p,sku,units,share,goodsA,otherA,adsA,prof,margin:sku?prof/sku:0}
  }).sort((x,y)=>y.prof-x.prof)
  body=finCard(`<div class="between"><h3>商品利润 <small>${products.length} 个商品</small></h3><small>费用按销售额占比分摊</small></div>`+finTable(['商品','销售额','销量','销售占比','采购成本分摊','平台/退款/物流分摊','广告分摊','预估利润','利润率'],list.map(x=>[
   `<b>${esc(x.p.name)}</b><div class="hintTxt">${esc(x.p.category)}</div>`,money(x.sku),number(x.units)+' 单',pct(x.share),money(x.goodsA),money(x.otherA),money(x.adsA),`<b class="${x.prof<0?'negative':''}">${money(x.prof)}</b>`,`<span class="${x.margin<0?'negative':''}">${pct(x.margin)}</span>`
  ]),'finScroll')+`<p class="hintTxt">销量按销售额占比折算（单量 = 支付订单 × 销售占比）；采购成本 = 销量 × 商品成本价（来自商品成本表，合计与全店采购成本口径略有差异）；平台费用、退款、物流、广告按销售额占比分摊，用于定位亏损商品。</p>`)
 }
 if(tab==='费用结构'){
  const cost=[['采购成本',a.goods],['平台佣金',a.commission],['交易手续费',a.txnFee],['服务费',a.serviceFee],['物流费',a.shipping],['退款扣减',a.refundCost],['广告花费',a.ads]]
  const items=cost.map(([name,v],i)=>({name,value:v,color:FIN_COLORS[i%FIN_COLORS.length]}))
  const rows=cost.map(([name,v])=>[`<i class="finDot" style="background:${FIN_COLORS[cost.findIndex(c=>c[0]===name)%FIN_COLORS.length]}"></i> <b>${name}</b>`,money(v),pct(a.sales?v/a.sales:0),pct(a.net?v/a.net:0)])
  rows.push([`<div class="finWrw"><b>订单结算金额（成交额 − 退款 − 平台费用 − 物流费）</b></div>`,`<b>${money(a.net)}</b>`,pct(a.sales?a.net/a.sales:0),'100.0%'])
  rows.push([`<div class="finWrw"><b>预估利润（订单结算金额 − 采购成本 − 广告）</b></div>`,`<b>${money(a.profit)}</b>`,pct(a.sales?a.profit/a.sales:0),pct(a.net?a.profit/a.net:0)])
  body=`<div class="finGrid2">
   ${finCard(`<div class="between"><h3>费用构成</h3><small>占成交额 ${money(a.sales)}</small></div>${adDonut(items,money(a.sales),'成交额')}<p class="hintTxt">采购成本为本地维护（商品成本价加权）；广告花费取 Ads API 口径；平台费用按站点费率正向计算。</p>`)}
   ${finCard(`<div class="between"><h3>费用明细</h3><small>占成交额 / 占订单结算金额</small></div>${finTable(['费用项','金额','占成交额','占订单结算金额'],rows)}`)}
  </div>`
 }
 return header+stats+body
}

// ================= 弹窗：API 范围与口径 =================
let _finApiTab=0
function finApiModal(tab){
 if(tab!==undefined)_finApiTab=Math.min(Math.max(0,+tab||0),3)
 const T=_finApiTab
 const apiRows=[
  ['v2.payment.get_income_overview','收入概览：待结算 / 待放款 / 已放款（Pending / To Release / Released）汇总，对应卖家中心「我的收入」顶部卡','全部','新接口（2025-10 上线）；按状态返回汇总金额与单量','财务概览 · 资金三段'],
  ['v2.payment.get_income_detail','订单级收入列表（My Income「收入明细」同源）','全部','Local：1 Released / 2 Pending；CB：0 To Release / 1 Released / 2 Pending；仅 Released 状态用 date_from / date_to（≤14 天）；cursor + page_size 翻页','收入明细列表'],
  ['v2.payment.get_escrow_detail','单笔订单收入明细（order_income 全部字段）','全部','入参 order_sn；先有 order_sn 再查（get_order_list / get_income_detail）','收入明细 → 明细弹窗'],
  ['v2.payment.get_escrow_detail_batch','批量订单收入明细','全部','一次多订单，用于列表批量刷新（Demo 未单独展开）','收入明细 → 可批量刷新'],
  ['v2.payment.get_escrow_list','已放款订单清单：order_sn、payout_amount、escrow_release_time','全部','release_time_from / release_time_to；page_no / page_size ≤100','已放款订单口径'],
  ['v2.payment.get_payout_detail','拨款单：payout_info + escrow_list + offline_adjustment_list','仅跨境店 CB','payout_time_from/to 跨度 ≤15 天；page_no / page_size ≤100；起始时间不早于 2022-05-01','打款与钱包 → 拨款记录'],
  ['v2.payment.get_payout_info','拨款信息（服务商 / 收款账户）','仅 CB','—','拨款单 pay_service / payee_id'],
  ['v2.payment.get_wallet_transaction_list','钱包流水：余额、交易类型、状态','仅本土店 Local','create_time_from/to ≤15 天；page_size ≤100；transaction_type（101 / 102 / 201 / 202 / 203 / 401 / 402 / 450 / 455 / 460 …）','打款与钱包 → 钱包流水'],
  ['v2.payment.generate_income_statement + get_income_statement','生成 / 获取财务周报、月报（Income Statement）','全部','statement_type=1 周报 / 2 月报；先 generate 再凭 statement_id 轮询 get 取文件链接（异步）','结算对账 → 收入报表'],
  ['v2.payment.generate_income_report + get_income_report','生成 / 获取收入报告（按放款时间，Income Report）','全部（含 Mart）','release_time_from / release_time_to；凭 income_report_id 取文件链接（异步）','结算对账 → 收入报表'],
  ['v2.payment.get_billing_transaction_info','账单交易信息（广告 / 服务类扣费流水）','视站点','演示口径：与 Ads API 花费对账','钱包流水 PAID_ADS_CHARGE'],
  ['v2.payment.get_payment_method_list · get_shop_installment_status / set_shop_installment_status · 商品分期','支付方式与分期设置','视站点','属于收款设置，不产生结算金额，本 Demo 不展开','—']
 ]
 const notApi=[
  '提现 / 转账到银行卡：无 Open API，仅卖家中心「我的余额 → 提现」；本 Demo 的提现流水为历史记录演示',
  '银行卡、Payoneer / 万里汇等收款账户的绑定与变更：卖家中心操作',
  '采购成本、头程运费、包材、国内运费：无 API，Tengo 本地维护（成本表 / 定价模板），是「预估利润」与「实际到账」的差额来源',
  '广告花费明细：走 v2.ads.*（广告模块）；结算侧仅以 PAID_ADS_CHARGE 扣费或 offline_adjustment 形式出现',
  '税务发票 / VAT / 代扣代缴：无 API，需卖家中心或税务代理处理',
  '退款原因 / 争议进度：Returns API（售后模块），财务只拿到退款金额与扣减',
  '实时汇率：财务 API 只返回该笔拨款的 exchange_rate；Demo 使用固定演示汇率'
 ]
 const scenes=[
  ['每日看账（老板 / 运营主管）','财务概览：订单结算金额、待放款 / 待结算资金三段、环比与异常待办 → 点进对应页面','财务概览'],
  ['查单笔订单到手多少（运营 / 客服）','收入明细搜索订单号 → 明细弹窗看 escrow 明细（原价 / 折扣 / 退款 / 佣金 / 手续费 / 物流 / 订单结算金额）','收入明细'],
  ['周度对账（财务专员）','打款与钱包看拨款批次 payout_info（原币 → USD、汇率、服务商）→ 逐单核对 escrow_list 与 offline_adjustment_list → 结算对账核销差异、导出对账单','打款与钱包 · 结算对账'],
  ['本土店钱包管理（VN 本土店）','钱包流水看余额、订单入账、广告扣费、提现创建 / 完成；提现只能去卖家中心','打款与钱包 → 钱包流水'],
  ['月度经营复盘（老板 / 运营）','利润分析按店铺 / 市场 / 商品拆费用结构，对比预估利润与调整后利润，定位亏损商品','利润分析'],
  ['报表归档（财务 / 代账）','生成周报 / 月报 Income Statement 与按放款时间的 Income Report，下载 CSV 归档','结算对账 → 收入报表'],
  ['接入确认（研发 / 产品）','对照本弹窗：哪些字段走接口、哪些本地维护、哪些只能卖家中心；核对授权粒度与时间窗口限制','API 范围与口径']
 ]
 const tabs=['接口清单（'+apiRows.length+'）','用户场景（'+scenes.length+'）','不在 Open API 范围（'+notApi.length+'）','授权与边界口径']
 const tabsHtml=`<div class="finApiTabs" role="tablist">${tabs.map((l,i)=>`<button role="tab" aria-selected="${i===T}" class="${i===T?'active':''}" data-act="finApiTab" data-key="${i}">${l}</button>`).join('')}</div>`
 const bodies=[
  `<h4 class="formSec">一、接口清单（本模块关联的 Payment API）</h4>${finApiTable(['接口','用途','适用店铺','关键参数 / 限制','Demo 对应位置'],apiRows)}`,
  `<h4 class="formSec">二、用户场景 → 模块映射</h4>${finApiTable(['使用场景','操作路径','对应页面'],scenes)}`,
  `<h4 class="formSec">三、不在 Open API 范围（仅卖家中心 / 本地维护）</h4><ul class="finApiList">${notApi.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`,
  `<h4 class="formSec">四、授权与边界口径</h4>
 <ol class="finApiList">
  <li><b>授权粒度</b>：Payment API 为店铺级（shop_id + access_token），一个店铺 token 只能查该店财务数据；Tengo 的跨店汇总由服务端按已授权店铺聚合，本 Demo 用顶部「主体 / 市场 / 店铺」筛选模拟。App 类型需为 Accounting and Finance、ERP System 或 Seller In-house System（商家自研）。</li>
  <li><b>店铺类型分流</b>：跨境店 CB → get_payout_detail（拨款单）+ get_escrow_detail；本土店 Local → get_wallet_transaction_list（钱包流水）；SIP 主店按主站点币种结算（escrow_amount_aff / exchange_rate）；Mart 店查 get_income_detail 需用 outlet shop_id。</li>
  <li><b>时间窗口</b>：get_payout_detail、get_wallet_transaction_list 单次跨度 ≤15 天；get_income_detail 仅 Released 状态需要日期且 ≤14 天，Pending / To Release 返回当前全部在途记录。Demo 用「近 7 / 14 / 30 天」统一近似，超窗口在真实接入时需分段拉取。</li>
  <li><b>分页与限流</b>：单页 ≤100 条（默认 40），按 more / cursor / next_page 判断继续；跨店循环调用需做限流与重试。</li>
  <li><b>异步报表</b>：Income Statement / Income Report 先 generate 再轮询 get 取文件链接，不是实时文件；Demo 1.2 秒后变为「已生成」。</li>
  <li><b>对账口径</b>：escrow_amount 是订单预期收入；实际到账 = payout_info.from_amount + offline_adjustment_list。两者差额即线下调整（佣金调整 / 退款补偿 / 广告扣费等），Tengo「结算对账」对这笔差额核销；无法用调整项解释的差额标「待核查」。</li>
  <li><b>金额精度</b>：接口为 float + 原币种；Demo 统一换算 CNY（固定演示汇率），真实接入应保留原币并使用定点数计算。</li>
 </ol>`
 ]
 modal('财务管理 · API 范围与口径',`<div class="apiBanner"><b>对齐口径 · Shopee Open Platform v2.payment.*（Payment / 财务 API）+ 卖家中心「我的收入 My Income」</b><span>资料核对日期 2026-12-17；官方文档持续更新，接入前以 Shopee Open Platform 最新文档与站点限制为准。本 Demo 所有金额为 CNY 演示口径，不代表真实账单。</span></div>
 ${tabsHtml}
 <div class="finApiBody" role="tabpanel">${bodies[T]}</div>
 <div class="actions"><button data-action="close">关闭</button></div>`,true,'finDlg')
}

// ================= 弹窗：订单收入明细 =================
function finOrderModal(sn){
 const o=finLedger().bySn[sn]
 if(!o)return notify('未找到该订单收入记录')
 const source=orders.find(x=>x.number===sn)
 const s=stores[o.shop],st=FIN_ST[o.status]
 const payDay=o.status==='released'?finPayoutDay(o.releasedOff):finPayoutDay(o.off+7)
 const batchId=finIsCB(s)&&o.status==='released'?finPayoutId(s,payDay):null
 const line=(sign,label,field,v)=>v?`<div class="finRRow"><span><i class="finSign">${sign}</i>${label}<code>${field}</code></span><b>${sign==='−'?'−':''}${money(Math.abs(v))}</b></div>`:''
 const html=`<div class="finRcpt">
  <div class="finRcptTop">
   <div><small>订单号 order_sn</small><b class="finSn">${esc(o.sn)}</b>${source?'<small>'+esc(odLine(source).sku)+' · 成交 '+source.qty+' 件 · '+(odQty(source)===source.qty?'原始支付快照':'取消变更待平台入账')+'</small>':''}</div>
   <div><small>店铺</small>${storeLabel(s)}</div>
   <div><small>商品</small><b>${esc(o.product)}</b></div>
   <div><small>支付方式</small><i class="finTag">${esc(o.method)}</i></div>
   <div><small>下单日期</small><b>${o.date}</b></div>
   <div><small>状态</small>${finStPill(o.status)}</div>
  </div>
  <div class="finRcptBody">
   ${line('+','商品原价','original_price',o.original)}
   ${line('−','卖家折扣','seller_discount',o.sellerDisc)}
   ${line('−','平台补贴','shopee_discount',o.shopeeDisc)}
   ${line('−','退款扣减','seller_return_refund',o.refund)}
   ${line('−','平台佣金','commission_fee',o.comm)}
   ${line('−','交易手续费','transaction_fee',o.txn)}
   ${line('−','服务费','service_fee',o.svc)}
   ${line('−','物流费','actual_shipping_fee',o.ship)}
   <div class="finRRow total"><span>订单订单结算金额 <code>escrow_amount</code></span><b class="${o.escrow<0?'negative':''}">${money(o.escrow)}</b></div>
  </div>
  <div class="finMetaGrid">
   <div><small>放款状态</small><b>${o.status==='released'?'已放款 · '+finMD(o.releasedOff):o.status==='release'?'已完成，等待拨款批次':'订单未完成，暂未结算'}</b></div>
   <div><small>${o.status==='released'?'实际打款日':'预计打款日'}</small><b>${finMD(payDay)}</b></div>
   <div><small>${finIsCB(s)?'拨款单号':'钱包流水'}</small><b>${batchId||(o.status==='released'?'已入钱包 '+finMD(o.releasedOff):'—')}</b></div>
   <div><small>原币结算（${o.cur}）</small><b>${finCur(o.escrowLocal,o.cur)}</b></div>
  </div>
  <div class="finRcptLocal"><small>本地经营口径补充（非 Shopee 字段）</small><span>采购成本 <b>${money(o.goods)}</b></span><span>广告分摊 <b>${money(o.ads)}</b></span><span>单笔预估利润 <b class="${o.escrow-o.goods-o.ads<0?'negative':''}">${money(o.escrow-o.goods-o.ads)}</b></span></div>
  <p class="hintTxt">字段映射：v2.payment.get_escrow_detail → response.order_income（Demo 为简化字段）；金额单位 CNY，原币按固定演示汇率折算。</p>
  <div class="actions">${batchId?`<button class="finBtn" data-act="finPayoutDetail" data-key="${batchId}">查看所属拨款单</button>`:''}<button data-action="close">关闭</button></div>
 </div>`
 modal('订单收入明细 · '+st+' · '+o.sn,html,true,'finDlg')
}

// ================= 弹窗：拨款单 / 差异明细 =================
function finPayoutModal(id){
 const p=finLedger().payouts.find(x=>x.id===id)
 if(!p)return notify('未找到该拨款单')
 const s=stores[p.shop],cat=finReconCat(p)
 const adjSum=+p.adjustments.reduce((n,a)=>n+a.adj,0).toFixed(2)
 const adjRows=p.adjustments.map(a=>[`<b>${esc(a.module)}</b>`,esc(a.scenario),`<span class="finSn">${esc(a.order_sn)}</span>`,`<b class="${a.adj<0?'negative':''}">${finCur(a.adj,p.fromCurrency)}</b>`,esc(a.remark)])
 const shown=p.orders.slice(0,12)
 const orderRows=shown.map(o=>[`<span class="finSn">${o.sn}</span>`,o.date,esc(o.product),finCur(o.escrowLocal,p.fromCurrency),money(o.escrow),`<button class="finBtn" data-act="finOrderDetail" data-key="${o.sn}">明细</button>`])
 const html=`<div class="apiBanner"><b>v2.payment.get_payout_detail · shop_id ${s.shopId} · ${p.id}</b><span>payout_time_from / payout_time_to 跨度 ≤15 天 ｜ page_no · page_size ≤100 ｜ 返回 payout_info + escrow_list + offline_adjustment_list</span></div>
 <div class="finInfoGrid">
  <div><small>打款时间 payout_time</small><b>${p.time}</b></div>
  <div><small>收款服务商 pay_service</small><b>${p.payService}</b></div>
  <div><small>收款账户 payee_id</small><b>${p.payeeId}</b></div>
  <div><small>原币结算 from_amount</small><b>${finCur(p.fromAmountLocal,p.fromCurrency)} <span class="finMuted">${p.fromCurrency}</span></b></div>
  <div><small>打款金额 payout_amount</small><b>${finCur(p.payoutAmount,'USD')} <span class="finMuted">USD</span></b></div>
  <div><small>汇率 exchange_rate</small><b>${p.exchangeRate}</b></div>
 </div>
 <div class="finReconBar ${cat==='pending'?'isPending':cat==='done'?'isDone':'isOk'}">
  <div><small>账面应结算（订单 escrow 合计）</small><b>${finCur(p.bookLocal,p.fromCurrency)}</b></div>
  <div><small>账单金额（from_amount）</small><b>${finCur(p.fromAmountLocal,p.fromCurrency)}</b></div>
  <div><small>差异</small><b class="${p.diffLocal<0?'negative':p.diffLocal>0?'finIn':''}">${p.diffLocal?finCur(p.diffLocal,p.fromCurrency):'0.00'}</b></div>
  <div><small>状态</small>${finReconPill(p)}</div>
 </div>
 ${cat==='done'?`<p class="hintTxt">已于 ${esc(db.finance.recon[p.id].time)} 由 ${esc(userName(db.finance.recon[p.id].by))} 核销。</p>`:''}
 <h4 class="formSec">offline_adjustment_list · 线下调整（${p.adjustments.length} 笔，合计 ${p.adjustments.length?finCur(adjSum,p.fromCurrency):'—'}）</h4>
 ${p.adjustments.length?finTable(['module 模块','scenario 场景','order_sn 关联订单','调整金额','remark 备注'],adjRows):'<p class="hintTxt">本批次没有线下调整项。</p>'}
 ${p.unexplained?`<div class="dupWarn">⚠ 未解释差额 ${finCur(p.unexplainedAmount,p.fromCurrency)}：${esc(p.unexplained.note)}</div>`:''}
 <h4 class="formSec">escrow_list · 本批次订单（${p.orders.length} 单，合计 ${finCur(p.bookLocal,p.fromCurrency)}）</h4>
 ${finTable(['订单号','下单日期','商品','订单订单结算金额（原币）','折算 CNY','操作'],orderRows)}
 ${p.orders.length>shown.length?`<p class="hintTxt">仅展示前 ${shown.length} 单（共 ${p.orders.length} 单）；真实接口 page_size ≤100，按 more / cursor 分页拉取。</p>`:''}
 <p class="hintTxt">对账口径：差异 = 账单金额 − 账面应结算 = 线下调整合计${p.unexplained?' + 未解释差额':''}。核销只写本机记录并记操作日志，不会修改平台账单。</p>
 <div class="actions">${cat==='pending'?`<button class="primary" data-act="finReconMark" data-key="${p.id}">标记已核销</button>`:cat==='done'?`<button class="finBtn" data-act="finReconUndo" data-key="${p.id}">撤销核销</button>`:''}<button data-action="close">关闭</button></div>`
 modal('拨款单 · '+p.id+' · '+s.name,html,true,'finDlg')
}

// ================= 弹窗：报表预览 =================
function finStPreview(id){
 const rec=(db.finance?.statements||[]).find(x=>x.id===id)
 if(!rec)return notify('报表不存在或已删除')
 const s=rec.snap
 const rows=[
  ['商品成交（买家实付）','sales',s.sales,'+'],
  ['退款扣减','refundCost',-s.refundCost,'−'],
  ['平台佣金','commission',-s.commission,'−'],
  ['交易手续费','txnFee',-s.txnFee,'−'],
  ['服务费','serviceFee',-s.serviceFee,'−'],
  ['物流费','shipping',-s.shipping,'−'],
  ['= 已放款订单结算金额 Payout Released','net',s.net,'='],
  ['广告花费（钱包 / 账单扣款）','ads',-s.ads,'−'],
  ['采购成本（本地维护）','goods',-s.goods,'−'],
  ['= 预估利润','profit',s.profit,'=']
 ]
 const html=`<div class="apiBanner"><b>${esc(rec.name)} · ${rec.id}</b><span>${rec.kind==='report'?'v2.payment.generate_income_report → get_income_report':'v2.payment.generate_income_statement → get_income_statement'} ｜ 覆盖范围 ${esc(rec.range)} ｜ 生成人 ${esc(userName(rec.by))} ｜ ${esc(rec.doneAt||rec.createdAt)}</span></div>
 <div class="finRcpt"><div class="finRcptBody">${rows.map(([label,key,v,sign])=>`<div class="finRRow ${sign==='='?'total':''}"><span><i class="finSign">${sign}</i>${label}</span><b class="${v<0?'negative':''}">${sign==='−'?'−':''}${money(Math.abs(v))}</b></div>`).join('')}</div></div>
 <p class="hintTxt">演示口径：覆盖 ${esc((rec.snap.shops||[]).join('、'))}；收入报表字段对齐卖家中心 Income Statement 的 Merchandise / Vouchers / Shipping / Fees &amp; Charges 分组（Demo 做了归并）。</p>
 <div class="actions"><button class="finBtn" data-act="finDownload" data-key="${rec.id}">下载 CSV</button><button data-action="close">关闭</button></div>`
 modal('报表预览 · '+rec.name,html,true,'finDlg')
}

// ================= 动作 =================
function finReconMark(key){
 const p=finLedger().payouts.find(x=>x.id===key)
 if(!p)return notify('未找到该拨款单')
 if(!p.diffLocal)return notify('该批次无差异，无需核销')
 const fin=db.finance=db.finance||seedFinance()
 fin.recon[key]={by:state.user,time:nowStr()}
 log(p.shop,'核销账单差异 · '+key+' · 差异 '+finCur(p.diffLocal,p.fromCurrency)+'（≈'+money(p.diffCNY)+'）')
 save()
 try{dialog.close()}catch(_){}
 render()
 notify('已核销 '+key+'（本地记录，已写入操作日志）')
}
function finReconUndo(key){
 const fin=db.finance
 if(!fin||!fin.recon||!fin.recon[key])return notify('该批次没有核销记录')
 const p=finLedger().payouts.find(x=>x.id===key)
 delete fin.recon[key]
 if(p)log(p.shop,'撤销核销账单差异 · '+key)
 state.finSel={}
 save()
 try{dialog.close()}catch(_){}
 render()
 notify('已撤销核销 '+key+'，状态恢复为待核查')
}
function finReconBatch(){
 const sel=state.finSel||{}
 const list=finBatchesPeriod(scoped().filter(finIsCB),state.days).filter(p=>sel[p.id]&&finReconCat(p)==='pending')
 if(!list.length)return notify('请先勾选待核查的拨款单')
 const fin=db.finance=db.finance||seedFinance()
 list.forEach(p=>{fin.recon[p.id]={by:state.user,time:nowStr()};log(p.shop,'核销账单差异 · '+p.id+' · 差异 '+finCur(p.diffLocal,p.fromCurrency)+'（≈'+money(p.diffCNY)+'）')})
 state.finSel={};state.finReconPage=1
 save();render()
 notify('已批量核销 '+list.length+' 笔（本地记录，已写入操作日志）')
}
function finReconSelAll(){
 const pend=finBatchesPeriod(scoped().filter(finIsCB),state.days).filter(p=>finReconCat(p)==='pending')
 const sel=state.finSel||{},allSel=pend.length>0&&pend.every(p=>sel[p.id])
 const next={}
 if(!allSel)pend.forEach(p=>next[p.id]=true)
 state.finSel=next
 render()
}
function finGen(kind){
 const fin=db.finance=db.finance||seedFinance()
 if(!fin.seq)fin.seq={st:1000}
 const days=kind==='weekly'?7:kind==='monthly'?30:state.days
 const shops=scoped()
 if(!shops.length)return notify('当前筛选范围没有店铺')
 fin.seq.st=(fin.seq.st||1000)+1
 const id=(kind==='report'?'IR':'IS')+fin.seq.st
 const name=kind==='weekly'?('周报 · '+day(-6)+'–'+day(0)):kind==='monthly'?('月报 · 近 30 天'):('收入报告 · 放款 '+day(1-days)+'–'+day(0))
 const range=kind==='weekly'?`近 7 天（${day(-6)} – ${day(0)}）`:kind==='monthly'?`近 30 天（${day(-29)} – ${day(0)}）`:`放款时间 ${day(1-days)} – ${day(0)}`
 const snap={...finAgg(shops,days),shops:shops.map(s=>s.name)}
 const rec={id,kind,name,range,createdAt:nowStr(),by:state.user,status:'GENERATING',snap}
 fin.statements.unshift(rec)
 log(shops[0].i,`生成收入${kind==='report'?'报告':'报表'} · ${rec.name}（${kind==='report'?'generate_income_report':'generate_income_statement · statement_type='+(kind==='weekly'?1:2)}）`)
 save();render()
 notify('已提交生成任务：'+name+'（异步，约 1 秒后完成）')
 setTimeout(()=>{
  const x=(db.finance?.statements||[]).find(z=>z.id===id)
  if(!x||x.status==='READY')return
  x.status='READY';x.doneAt=nowStr();save()
  if(typeof current!=='undefined'&&current.group==='财务管理'&&(!dialog.open||dialog.classList.contains('finDlg')))render()
  notify('报表已生成：'+name)
 },1200)
}
function finStDownloadCSV(rec){
 const s=rec.snap
 const lines=['报表编号,报表名称,类型,覆盖范围,店铺,成交额,退款扣减,平台佣金,交易手续费,服务费,物流费,订单结算金额,广告花费,采购成本,预估利润']
 lines.push([rec.id,rec.name,rec.kind,rec.range,(s.shops||[]).join(' / '),s.sales,s.refundCost,s.commission,s.txnFee,s.serviceFee,s.shipping,s.net,s.ads,s.goods,s.profit].map(v=>`"${String(v).replace(/"/g,'""')}"`).join(','))
 return lines
}
function finDownload(key){
 const rec=(db.finance?.statements||[]).find(x=>x.id===key)
 if(!rec)return notify('报表不存在')
 try{
  const blob=new Blob(['\ufeff'+finStDownloadCSV(rec).join('\n')],{type:'text/csv;charset=utf-8'})
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=rec.name.replace(/[\\/:*?"<>|\s]+/g,'_')+'.csv'
  document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),800)
  notify('已导出 '+rec.id+' 为 CSV（演示数据）')
 }catch(_){notify('导出失败：浏览器不支持 Blob 下载')}
}
function finExport(key){
 try{
  let lines=[],name=''
  const q=v=>`"${String(v==null?'':v).replace(/"/g,'""')}"`
  const days=state.days,shops=scoped()
  const st=state.finSt||'',kw=(state.finQ||'').trim().toLowerCase()
  const orders=finOrdersPeriod(shops,days)
  const cbBatches=finBatchesPeriod(shops.filter(finIsCB),days)
  if(key==='recon'){
   if(!cbBatches.length)return notify('当前范围没有可导出的对账单')
   lines=['对账单号,店铺,打款日期,原币,账单金额,账面应结算,差异,差异CNY,差异原因,状态']
   cbBatches.forEach(p=>lines.push([p.id,stores[p.shop].name,p.date,p.fromCurrency,p.fromAmountLocal,p.bookLocal,p.diffLocal,p.diffCNY,(p.adjustments.map(a=>a.module).join(' / ')||(p.unexplained?'未解释差额':'')),{ok:'一致',done:'已核销',pending:'待核查'}[finReconCat(p)]].map(q).join(',')))
   name='财务对账单'
  }else if(key==='shops'){
   if(!shops.length)return notify('当前范围没有店铺')
   lines=['店铺,站点,类型,成交额CNY,退款CNY,平台费用CNY,物流费CNY,订单结算金额CNY,已放款CNY,待放款CNY,待结算CNY,待核查批次,差异CNY']
   shops.forEach(s=>{
    const r=report([s]).now,so=orders.filter(o=>o.shop===s.i),gs=k=>+so.filter(o=>o.status===k).reduce((n,o)=>n+o.escrow,0).toFixed(2),bs=cbBatches.filter(p=>p.shop===s.i)
    lines.push([s.name,s.code,s.type,+r.sales.toFixed(2),+r.refundCost.toFixed(2),+r.fees.toFixed(2),+r.shipping.toFixed(2),+r.net.toFixed(2),gs('released'),gs('release'),gs('pending'),bs.filter(p=>finReconCat(p)==='pending').length,+bs.reduce((n,p)=>n+p.diffCNY,0).toFixed(2)].map(q).join(','))
   })
   name='店铺回款汇总'
  }else if(key==='payouts'){
   if(!cbBatches.length)return notify('当前范围没有可导出的拨款记录')
   lines=['拨款单号,店铺,打款时间,原币,原币结算from_amount,打款金额USD,汇率,订单数,线下调整笔数,线下调整金额,未解释差额,状态,服务商,收款账户']
   cbBatches.forEach(p=>{const adj=+p.adjustments.reduce((n,a)=>n+a.adj,0).toFixed(2);lines.push([p.id,stores[p.shop].name,p.time,p.fromCurrency,p.fromAmountLocal,p.payoutAmount,p.exchangeRate,p.orders.length,p.adjustments.length,adj,p.unexplainedAmount,{ok:'一致',done:'已核销',pending:'待核查'}[finReconCat(p)],p.payService,p.payeeId].map(q).join(','))})
   name='拨款记录'
  }else if(key==='wallet'){
   const out=[]
   shops.filter(finIsLocal).forEach(s=>{const w=finWallet(s.i);if(!w)return;w.rows.filter(r=>r.off>=-(days-1)).forEach(r=>out.push([s.name,r.time,r.id,r.type,r.code,r.desc,r.sn,r.amount,r.balance,r.status==='COMPLETED'?'已完成':'处理中']))})
   if(!out.length)return notify('当前范围没有可导出的钱包流水')
   lines=['店铺,时间,流水号,交易类型代码,类型,说明,订单号,金额,余额,状态'].concat(out.map(r=>r.map(q).join(',')))
   name='钱包流水'
  }else if(key.indexOf('profit')===0){
   const tab=key.split(':')[1]||'店铺利润',a=report(shops).now
   if(tab==='市场利润'){
    const ms=[...new Set(shops.map(s=>s.market))],rs=ms.map(m=>({m,sub:shops.filter(s=>s.market===m)})).map(x=>({m:x.m,n:x.sub.length,r:report(x.sub).now})).sort((x,y)=>y.r.profit-x.r.profit)
    lines=['市场,店铺数,成交额,订单结算金额,采购成本,广告花费,预估利润,利润率']
    rs.forEach(x=>lines.push([x.m,x.n,+x.r.sales.toFixed(2),+x.r.net.toFixed(2),+x.r.goods.toFixed(2),+x.r.ads.toFixed(2),+x.r.profit.toFixed(2),(x.r.sales?x.r.profit/x.r.sales*100:0).toFixed(2)+'%'].map(q).join(',')))
    name='市场利润'
   }else if(tab==='商品利润'){
    lines=['商品,类目,销售额,销量,销售占比,采购成本分摊,平台退款物流分摊,广告分摊,预估利润,利润率']
    products.forEach((p,i)=>{
     const sku=a.sku[i]||0,share=a.sales?sku/a.sales:0,units=Math.round(a.paid*share),goodsA=units*(p.cost||0),otherA=(a.refundCost+a.fees+a.shipping)*share,adsA=a.ads*share,prof=sku-goodsA-otherA-adsA
     lines.push([p.name,p.category,+sku.toFixed(2),units,(share*100).toFixed(2)+'%',+goodsA.toFixed(2),+otherA.toFixed(2),+adsA.toFixed(2),+prof.toFixed(2),(sku?prof/sku*100:0).toFixed(2)+'%'].map(q).join(','))
    })
    name='商品利润'
   }else if(tab==='费用结构'){
    const cost=[['采购成本',a.goods],['平台佣金',a.commission],['交易手续费',a.txnFee],['服务费',a.serviceFee],['物流费',a.shipping],['退款扣减',a.refundCost],['广告花费',a.ads]]
    lines=['费用项,金额,占成交额,占订单结算金额']
    cost.forEach(([n,v])=>lines.push([n,+v.toFixed(2),(a.sales?v/a.sales*100:0).toFixed(2)+'%',(a.net?v/a.net*100:0).toFixed(2)+'%'].map(q).join(',')))
    lines.push(['订单结算金额',+a.net.toFixed(2),(a.sales?a.net/a.sales*100:0).toFixed(2)+'%','100.00%'].map(q).join(','))
    lines.push(['预估利润',+a.profit.toFixed(2),(a.sales?a.profit/a.sales*100:0).toFixed(2)+'%',(a.net?a.profit/a.net*100:0).toFixed(2)+'%'].map(q).join(','))
    name='费用结构'
   }else{
    lines=['店铺,市场,成交额,退款,平台费用,物流费,订单结算金额,采购成本,广告花费,预估利润,利润率,调整后利润']
    shops.map(s=>({s,rep:report([s]),bs:cbBatches.filter(p=>p.shop===s.i)})).sort((x,y)=>y.rep.now.profit-x.rep.now.profit).forEach(({s,rep,bs})=>{
     const r=rep.now,done=bs.filter(p=>finReconCat(p)!=='pending').reduce((n,p)=>n+p.diffCNY,0)
     lines.push([s.name,s.market,+r.sales.toFixed(2),+r.refundCost.toFixed(2),+r.fees.toFixed(2),+r.shipping.toFixed(2),+r.net.toFixed(2),+r.goods.toFixed(2),+r.ads.toFixed(2),+r.profit.toFixed(2),(r.sales?r.profit/r.sales*100:0).toFixed(2)+'%',+(r.profit+done).toFixed(2)].map(q).join(','))
    })
    name='店铺利润'
   }
  }else{
   const list=orders.filter(o=>(!st||o.status===st)&&(!kw||o.sn.toLowerCase().includes(kw)||o.product.toLowerCase().includes(kw)||o.method.toLowerCase().includes(kw)))
   if(!list.length)return notify('当前筛选条件下没有可导出的收入明细')
   lines=['订单号,店铺,商品,支付方式,下单日期,状态,订单结算金额CNY,原币种,原币结算']
   list.forEach(o=>lines.push([o.sn,stores[o.shop].name,o.product,o.method,o.date,FIN_ST[o.status],+o.escrow.toFixed(2),o.cur,o.escrowLocal].map(q).join(',')))
   name='收入明细'
  }
  const blob=new Blob(['\ufeff'+lines.join('\n')],{type:'text/csv;charset=utf-8'})
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name+'_'+new Date().toISOString().slice(0,10)+'.csv'
  document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),800)
  notify('已导出 '+(lines.length-1)+' 条 '+name+' CSV')
 }catch(_){notify('导出失败：浏览器不支持 Blob 下载')}
}
function finAction(d){
 const {act,key}=d
 if(act==='finApi')return finApiModal(0)
 if(act==='finApiTab')return finApiModal(+key)
 if(act==='finGoStatus'){state.finSt=key||'';state.finQ='';state.finPage=1;go('财务管理/收入明细');return}
 if(act==='finStatus'){state.finSt=key;state.finPage=1;return render()}
 if(act==='finPage'){state.finPage=+key||1;return render()}
 if(act==='finPayPage'){state.finPayoutPage=+key||1;return render()}
 if(act==='finReconPage'){state.finReconPage=+key||1;return render()}
 if(act==='finWt'){state.finWt=key;state.finWtPage=1;return render()}
 if(act==='finWtPage'){state.finWtPage=+key||1;return render()}
 if(act==='finReconSt'){state.finReconSt=key;state.finSel={};state.finReconPage=1;return render()}
 if(act==='finReconUndo')return finReconUndo(key)
 if(act==='finReconBatch')return finReconBatch()
 if(act==='finReconSelAll')return finReconSelAll()
 if(act==='finOrderDetail')return finOrderModal(key)
 if(act==='finPayoutDetail')return finPayoutModal(key)
 if(act==='finReconMark')return finReconMark(key)
 if(act==='finGen')return finGen(key)
 if(act==='finStPreview')return finStPreview(key)
 if(act==='finDownload')return finDownload(key)
 if(act==='finExport')return finExport(key)
 if(act==='finGoShop'){
  const s=stores[+key]
  if(s){state.owner='';state.market='';state.shop=s.name;state.finSt='';state.finQ='';state.finPage=1;state.tab='';go('财务管理/收入明细')}
  return
 }
}

// ================= 搜索框（防抖 + 焦点恢复） =================
let finQTimer=null,finComposing=false
function finSetQ(v){
 state.finQ=v;state.finPage=1
 render()
 const el=document.querySelector('#page input[data-finq]')
 if(el&&document.activeElement!==el){el.focus();try{el.setSelectionRange(el.value.length,el.value.length)}catch(_){}}
}
// 表格整行可点（行内按钮 / 勾选框 / 下拉不触发） + 批量勾选 + 每页条数
document.addEventListener('click',e=>{
 if(e.target.closest&&e.target.closest('button,input,select,textarea,a,label'))return
 const tr=e.target.closest&&e.target.closest('tr[data-finrow]')
 if(!tr)return
 const t=tr.dataset.finrow,k=tr.dataset.finkey
 if(t==='order')return finOrderModal(k)
 if(t==='payout')return finPayoutModal(k)
 if(t==='shop')return action({act:'finGoShop',key:k})
})
document.addEventListener('change',e=>{
 const t=e.target
 if(!t||!t.matches)return
 if(t.matches('input[data-finsel]')){state.finSel=state.finSel||{};if(t.checked)state.finSel[t.dataset.finsel]=true;else delete state.finSel[t.dataset.finsel];render();return}
 if(t.matches('select[data-finper]')){state.finPer=+t.value||12;state.finPage=1;state.finWtPage=1;state.finPayoutPage=1;state.finReconPage=1;render()}
})
document.addEventListener('compositionstart',e=>{if(e.target.matches&&e.target.matches('input[data-finq]'))finComposing=true})
document.addEventListener('compositionend',e=>{if(!e.target.matches||!e.target.matches('input[data-finq]'))return;finComposing=false;clearTimeout(finQTimer);finQTimer=setTimeout(()=>finSetQ(e.target.value),60)})
document.addEventListener('input',e=>{
 if(!e.target.matches||!e.target.matches('input[data-finq]')||finComposing||e.isComposing)return
 const v=e.target.value;clearTimeout(finQTimer)
 finQTimer=setTimeout(()=>{if((state.finQ||'')===v)return;finSetQ(v)},180)
})