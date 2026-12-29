// TikTok Shop · 经营概览：经营看板 / 经营分析 / 商品分析 / 内容与达人分析 / 经营诊断
// 口径：所有数字由订单 / 商品 / 内容 / 广告 / 结算同源派生（data.js 的 ttBoard / ttProdStats / ttAdAgg / ttSettleAgg / ttProfitShop，
// 本文件的 ttOvAgg / ttOvSeries / ttOvProfit / ttOvContent / ttDiagnostics），不维护第二套数字；金额折算 USD。
// 图表沿用全局 adChart / adHBar（悬停浮层由全局监听接管），环图沿用 .adDonutBox 结构，配色为 TikTok 粉 / 青。
const TT_CH_LIST=['短视频','直播','商城','搜索']
const TT_CH_COLOR=['#fe2c55','#7a5af8','#0e9fb3','#e59400']
const TT_C={pink:'#fe2c55',cyan:'#0e9fb3',amber:'#e59400',violet:'#7a5af8',green:'#16896b',red:'#c2372b',bar:'#ffc7d3'}
const TT_METRICS={
 gmv:{label:'成交金额',fmt:ttMoney,axis:ttMoney},
 orders:{label:'订单数',fmt:v=>pkNum(v)+' 单',axis:pkNum},
 aov:{label:'客单价',fmt:ttMoney,axis:ttMoney},
 refund:{label:'退款金额',fmt:ttMoney,axis:ttMoney}
}
// 页内页签取值：只接受白名单内的页签值，默认回落到第一个
const ttOvTab=(s,allow,def)=>allow.includes(s.tab)?s.tab:def
// 带符号金额：负号放到货币符号前（−$70），避免 $-70
const ttOvSignMoney=v=>v<0?'−'+ttMoney(-v):ttMoney(v)
// —— 时间范围：今日 / 近7天 / 近30天，各带上一周期用于环比 ——
function ttOvRange(tab){
 const t=['今日','近7天','近30天'].includes(tab)?tab:'近7天'
 if(t==='今日')return {t,label:'今日',n:1,from:pkDay(0),to:pkDay(0),pFrom:pkDay(-1),pTo:pkDay(-1),hasPrev:true}
 if(t==='近30天')return {t,label:'近 30 天',n:30,from:pkDay(-29),to:pkDay(0),pFrom:pkDay(-59),pTo:pkDay(-30),hasPrev:true}
 return {t,label:'近 7 天',n:7,from:pkDay(-6),to:pkDay(0),pFrom:pkDay(-13),pTo:pkDay(-7),hasPrev:true}
}
// 经营分析 / 商品分析的通用时间窗：近 N 天，并带上一等长周期（环比）
function ttOvWindow(n){
 const t=[7,14,30].includes(+n)?+n:14
 return {t:String(t),label:'近 '+t+' 天',n:t,from:pkDay(-(t-1)),to:pkDay(0),pFrom:pkDay(-(2*t-1)),pTo:pkDay(-t),hasPrev:true}
}
const ttOvRanges=[['7','近 7 天'],['14','近 14 天'],['30','近 30 天']]
const ttOvRangeBar=(key,cur,n)=>{const r=ttOvWindow(n);return `<div class="filters toolbar ttOvRangeBar">${pkChips(TT,key,ttOvRanges,cur)}<small class="muted">${r.label}（${r.from} – ${r.to}）· 环比对比上一等长周期（${r.pFrom} – ${r.pTo}）</small></div>`}
// 区间订单聚合（与 ttBoard 同口径：排除已取消，退款 = 已退款订单金额，净成交 = 有效订单 − 已退款）
function ttOvAgg(sc,from,to){
 const os=tiktokDb.orders.filter(o=>sc.has(o.shop)&&o.date>=from&&o.date<=to),valid=os.filter(o=>o.status!=='已取消'),paid=valid.filter(o=>o.status!=='已退款')
 const gmv=pkSum(valid,o=>o.amount),refund=pkSum(valid.filter(o=>o.status==='已退款'),o=>o.amount),net=pkSum(paid,o=>o.amount),cnt=valid.length
 const contentGmv=pkSum(valid.filter(o=>o.channel==='短视频'||o.channel==='直播'),o=>o.amount)
 return {gmv,cnt,net,refund,refundRate:gmv?refund/gmv:0,contentGmv,contentShare:gmv?contentGmv/gmv:0,aov:cnt?gmv/cnt:0,cancelled:os.length-cnt}
}
function ttOvSeries(sc,R){
 const days=pkDays(R.n),pdays=R.hasPrev?pkDays(2*R.n).slice(0,R.n):[]
 return {cur:ttOvAgg(sc,R.from,R.to),prev:R.hasPrev?ttOvAgg(sc,R.pFrom,R.pTo):null,
  daily:days.map(d=>({d,...ttOvAgg(sc,d,d)})),
  prevDaily:pdays.map(d=>({d,...ttOvAgg(sc,d,d)}))}
}
function ttOvChannels(sc,from,to){
 const valid=tiktokDb.orders.filter(o=>sc.has(o.shop)&&o.date>=from&&o.date<=to&&o.status!=='已取消')
 return TT_CH_LIST.map((c,i)=>{const l=valid.filter(o=>o.channel===c),gmv=pkSum(l,o=>o.amount),refund=pkSum(l.filter(o=>o.status==='已退款'),o=>o.amount)
  return {c,gmv,cnt:l.length,refund,refundRate:gmv?refund/gmv:0,aov:l.length?gmv/l.length:0,color:TT_CH_COLOR[i]}})
}
// 利润汇总：Σ 店铺 ttProfitShop（净结算 − 广告花费 − 采购成本 + 已核销差异 = 预估利润），与财务对账 · 利润分析同源
function ttOvProfit(sc){
 const rs=ttScoped().map(sh=>ttProfitShop(sh.i,sc)),sum=k=>pkSum(rs,r=>r[k]),net=sum('net'),profit=sum('profit')
 return {shops:rs,gross:sum('gross'),platformFee:sum('platformFee'),creatorFee:sum('creatorFee'),refundDeduct:sum('refundDeduct'),net,adSpend:sum('adSpend'),cogs:sum('cogs'),diff:sum('diff'),profit,margin:net?profit/net:0,settleCnt:tiktokDb.settles.filter(x=>sc.has(x.shop)).length}
}
// 内容与达人（当前范围内容库累计，与内容运营 / 达人联盟同源）
function ttOvContent(sc){
 const creators=ttAffCreators(sc)
 const vids=ttInScopeList(tiktokDb.videos),lives=ttInScopeList(tiktokDb.lives),cs=ttInScopeList(tiktokDb.cSettles)
 const plays=pkSum(vids,v=>v.plays),likes=pkSum(vids,v=>v.likes),comments=pkSum(vids,v=>v.comments),shares=pkSum(vids,v=>v.shares)
 const vGmv=pkSum(vids,v=>v.gmv),vOrders=pkSum(vids,v=>v.orders)
 const viewers=pkSum(lives,l=>l.viewers),lLikes=pkSum(lives,l=>l.likes),lGmv=pkSum(lives,l=>l.gmv),lOrders=pkSum(lives,l=>l.orders)
 return {vids,lives,cs,plays,likes,comments,shares,interact:likes+comments+shares,vGmv,vOrders,vPub:vids.filter(v=>v.status==='已发布').length,viewers,lLikes,lGmv,lOrders,
  cGmv:pkSum(cs,x=>x.gmv),cAmt:pkSum(cs,x=>x.amount),active:creators.filter(c=>c.status==='合作中').length,creators}
}
// 履约与售后快照（当前范围）
function ttOvOps(sc){
 const os=tiktokDb.orders.filter(o=>sc.has(o.shop))
 return {
  toShip:os.filter(o=>o.status==='待发货').length,
  overdue:os.filter(o=>o.status==='待发货'&&o.date<=pkDay(-2)).length,
  toPick:os.filter(o=>o.status==='待揽收').length,
  retTodo:tiktokDb.returns.filter(r=>sc.has(r.shop)&&r.status==='待处理').length,
  reviewTodo:tiktokDb.reviews.filter(r=>sc.has(r.shop)&&r.status==='待回复').length,
  qaTodo:tiktokDb.questions.filter(q=>sc.has(q.shop)&&q.status==='待回答').length,
  chatTodo:tiktokDb.chats.filter(c=>sc.has(c.shop)&&c.status==='待回复').length,
  taskFail:tiktokDb.tasks.filter(t=>sc.has(t.shop)&&t.status==='失败').length,
  reconTodo:tiktokDb.recon.filter(x=>sc.has(x.shop)&&x.status==='待核销').length
 }
}
function ttOvTodo(sc){
 const o=ttOvOps(sc)
 return [
  ['待发货订单',o.toShip,'交接包裹并回传运单','tiktok/订单与履约/批量发货','Warehouse'],
  ['待揽收订单',o.toPick,'等待承运商扫描揽收','tiktok/订单与履约/订单管理','Clock'],
  ['退货待处理',o.retTodo,'同意 / 拒绝退货申请','tiktok/订单与履约/退货售后','Inbox'],
  ['评价待回复',o.reviewTodo,'回复买家评价','tiktok/客户运营/评价管理','ListChecks'],
  ['问答待回答',o.qaTodo,'回答商品咨询','tiktok/客户运营/买家问答','Search'],
  ['会话待回复',o.chatTodo,'回复买家消息','tiktok/客户运营/买家聊天','Users'],
  ['发布失败任务',o.taskFail,'修正后可重新发布','tiktok/商品管理/发布记录','TriangleAlert'],
  ['对账待核销',o.reconTodo,'核对差异并核销','tiktok/财务对账/对账中心','ReceiptText']
 ].filter(x=>x[1]>0)
}
// —— 展示零件 ——
function ttOvPill(cur,prev,opt={}){
 if(prev===null||prev===undefined)return '<em class="ttOvD flat">上期无可比</em>'
 if(!(prev>0))return cur>0?`<em class="ttOvD ${opt.badUp?'down':'up'}">新增</em>`:'<em class="ttOvD flat">持平</em>'
 const d=opt.pp?(cur-prev)*100:(cur/prev-1)*100
 if(!isFinite(d))return '<em class="ttOvD flat">上期无可比</em>'
 if(Math.abs(d)<.05)return '<em class="ttOvD flat">持平</em>'
 const up=d>0,good=opt.badUp?!up:up
 return `<em class="ttOvD ${good?'up':'down'}">${up?'▲':'▼'} ${Math.abs(d).toFixed(1)}${opt.pp?'pp':'%'}</em>`
}
function ttOvSpark(vals,color){
 const n=vals.length;if(n<2)return ''
 const w=96,h=26,p=3,mn=Math.min(...vals),mx=Math.max(...vals),sp=mx-mn||1
 const pt=i=>[(p+(w-2*p)*i/(n-1)).toFixed(1),(h-p-(h-2*p)*(vals[i]-mn)/sp).toFixed(1)]
 const pts=vals.map((_,i)=>pt(i).join(',')).join(' '),[lx,ly]=pt(n-1)
 return `<svg class="ttOvSpark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/><circle cx="${lx}" cy="${ly}" r="2.3" fill="${color}"/></svg>`
}
function ttOvDonut(items,centerVal,centerSub,fmt=ttMoney){
 const list=items.filter(x=>x.value>0),total=pkSum(list,x=>x.value)||1,r=52,C=2*Math.PI*r
 let acc=0
 const arcs=list.map((x,i)=>{const frac=x.value/total,len=Math.max(0,frac*C-(list.length>1?2:0)),col=x.color||AD_COLORS[i%AD_COLORS.length]
  const seg=`<circle class="adDonutSeg" data-i="${i}" cx="80" cy="80" r="${r}" fill="none" stroke="${col}" stroke-width="20" stroke-dasharray="${len.toFixed(2)} ${(C-len).toFixed(2)}" stroke-dashoffset="${(-acc*C).toFixed(2)}" transform="rotate(-90 80 80)" data-name="${esc(x.name)}" data-pct="${ttPct1(frac)}" data-val="${esc(ttMoney(x.value))}"></circle>`
  acc+=frac;return seg}).join('')
 return `<div class="adDonutBox" data-addonut data-v="${esc(centerVal)}" data-s="${esc(centerSub||'')}"><svg viewBox="0 0 160 160" class="adDonutSvg" role="img" aria-label="占比">${arcs}<text x="80" y="78" text-anchor="middle" class="adDonutV">${esc(centerVal)}</text><text x="80" y="96" text-anchor="middle" class="adDonutS">${esc(centerSub||'')}</text></svg><div class="adDonutLeg">${list.map((x,i)=>`<div data-dleg="${i}"><i style="background:${x.color||AD_COLORS[i%AD_COLORS.length]}"></i><span>${esc(x.name)}</span><b>${ttPct1(x.value/total)}</b><small>${fmt(x.value)}</small></div>`).join('')}</div></div>`
}
function ttOvSeg(items,cur){
 return `<div class="segment ttOvSeg">${items.map(([v,l])=>`<button type="button" class="${cur===v?'active':''}" data-act="pfTab" data-p="${TT}" data-k="${esc(v)}">${l}</button>`).join('')}</div>`
}
const ttOvKpi=({ico,color,label,value,pill,sub,spark})=>`<div class="card ttOvKpi" style="--c:${color}"><span class="ttOvKpiH"><i class="ttOvIco">${icon(ico,14)}</i><small>${label}</small>${pill||''}</span><strong>${value}</strong><span class="ttOvKpiF">${spark||''}${sub?`<small>${sub}</small>`:''}</span></div>`
const ttOvMini=({ico,color,label,value,pill,sub,hot})=>`<div class="ttOvMini${hot?' isHot':''}" style="--c:${color||TT_C.pink}"><span class="ttOvMiniH"><i class="ttOvIco">${icon(ico||'ChartNoAxesCombined',13)}</i><small>${label}</small>${pill||''}</span><strong>${value}</strong>${sub?`<em>${sub}</em>`:''}</div>`
const ttOvSignal=(html,links='')=>`<div class="signal ttOvSignal">${icon('Sparkles',18)}<div>${html}</div>${links?`<span class="ttOvSigLinks">${links}</span>`:''}</div>`
const ttOvGroup=(title,ico,color,note,cells)=>`<article class="card ttOvGroup" style="--c:${color}"><div class="ttOvGroupH"><i class="ttOvIco">${icon(ico,14)}</i>${title}<small>${note}</small></div><div class="ttOvMinis">${cells.map(ttOvMini).join('')}</div></article>`
function ttOvHealth(o){
 if(o.cnt<5)return {cls:'',txt:'样本较少'}
 if(o.refundRate>=.2||(o.growth!==null&&o.growth<=-.2))return {cls:'bad',txt:'需处理'}
 if(o.refundRate>=.12||(o.roas!==null&&o.roas<2))return {cls:'warn',txt:'需关注'}
 return {cls:'ok',txt:'健康'}
}
// 利润瀑布：净结算 → 减广告花费 → 减采购成本 → 加已核销差异 → 预估利润
function ttOvWaterfall(steps){
 const W=620,H=260,L=8,R=8,T=34,B=46,iw=W-L-R,ih=H-T-B
 const after=[];let run=steps[0].value
 after.push(run)
 for(let i=1;i<steps.length;i++){if(steps[i].kind==='final')after.push(steps[i].value);else{run+=steps[i].value;after.push(run)}}
 const allVals=[0,...after,...steps.map(s=>s.value)]
 const hi=Math.max(...allVals,1),lo=Math.min(...allVals,0),span=(hi-lo)||1
 const y=v=>T+ih-ih*(v-lo)/span
 const slot=iw/steps.length,bw=Math.min(52,slot*.52)
 const bars=steps.map((s,i)=>{
  let top,bot
  if(i===0||s.kind==='final'){top=Math.max(0,after[i]);bot=Math.min(0,after[i])}
  else if(s.value<0){top=after[i-1];bot=after[i]}
  else{top=after[i];bot=after[i-1]}
  const x=L+slot*i+(slot-bw)/2,y1=y(top),y2=y(bot)
  const fill=i===0?'#5b7cf7':s.kind==='final'?(after[i]<0?TT_C.red:TT_C.green):'#e2796c'
  const label=i===0||s.kind==='final'?ttMoney(Math.abs(s.value)):(s.value<0?'−':'+')+ttMoney(Math.abs(s.value))
  return `<g><rect x="${x.toFixed(1)}" y="${y1.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(2,y2-y1).toFixed(1)}" rx="4" fill="${fill}"><title>${esc(s.name)} · ${label}</title></rect><text x="${(x+bw/2).toFixed(1)}" y="${(y1-7).toFixed(1)}" text-anchor="middle" class="ttOvWfV">${label}</text><text x="${(x+bw/2).toFixed(1)}" y="${H-26}" text-anchor="middle" class="ttOvWfL">${esc(s.name)}</text></g>`
 }).join('')
 const conns=steps.slice(0,-1).map((s,i)=>{const x1=L+slot*i+(slot+bw)/2,x2=L+slot*(i+1)+(slot-bw)/2,yl=y(after[i]).toFixed(1);return `<line x1="${x1.toFixed(1)}" x2="${x2.toFixed(1)}" y1="${yl}" y2="${yl}" stroke="#b9c0d4" stroke-dasharray="3 3"/>`}).join('')
 const zero=y(0).toFixed(1)
 return `<svg class="ttOvWf" viewBox="0 0 ${W} ${H}" role="img" aria-label="利润拆解瀑布图"><line x1="${L}" x2="${W-R}" y1="${zero}" y2="${zero}" stroke="#e1e5f0"/>${conns}${bars}<text x="${L}" y="${H-6}" class="ttOvWfNote">蓝 = 阶段结果 · 红 = 扣减项 · 绿 = 预估利润（与下方公式链同源）</text></svg>`
}
// 帕累托：柱 = 各项成交额（左轴），线 = 累计占比（右轴 0–100%）
function ttOvPareto(items){
 const list=items.slice(0,12)
 if(!list.length)return ''
 const W=1080,H=250,L=64,R=52,T=20,B=34,n=list.length,iw=W-L-R,ih=H-T-B
 const total=pkSum(items,x=>x.value)||1,max=Math.max(1,...list.map(x=>x.value))
 let cum=0;const cums=list.map(x=>{cum+=x.value;return cum/total})
 const slot=iw/n,bw=Math.min(46,slot*.5),y=v=>T+ih-ih*v/max,yc=p=>T+ih-ih*p
 const grid=[0,.25,.5,.75,1].map(t=>`<line x1="${L}" x2="${L+iw}" y1="${(T+ih-ih*t).toFixed(1)}" y2="${(T+ih-ih*t).toFixed(1)}" stroke="#e9ebf3" stroke-dasharray="4 4"/><text x="${L-8}" y="${(T+ih-ih*t+4).toFixed(1)}" text-anchor="end" class="ttOvWfA">${ttMoney(max*t)}</text><text x="${L+iw+8}" y="${(T+ih-ih*t+4).toFixed(1)}" text-anchor="start" class="ttOvWfA">${Math.round(t*100)}%</text>`).join('')
 const bars=list.map((x,i)=>{const cx=L+slot*(i+.5),by=y(x.value),lb=x.name.length>7?x.name.slice(0,7)+'…':x.name;return `<g><rect x="${(cx-bw/2).toFixed(1)}" y="${by.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(2,T+ih-by).toFixed(1)}" rx="3" fill="${x.color||AD_COLORS[i%AD_COLORS.length]}"><title>#${i+1} ${esc(x.name)} · ${ttMoney(x.value)} · 占 ${ttPct1(x.value/total)} · 累计 ${ttPct1(cums[i])}</title></rect><text x="${cx.toFixed(1)}" y="${(H-12).toFixed(1)}" text-anchor="middle" class="ttOvWfA">${esc(lb)}</text></g>`}).join('')
 const pts=cums.map((p,i)=>`${(L+slot*(i+.5)).toFixed(1)},${yc(p).toFixed(1)}`).join(' ')
 const dots=cums.map((p,i)=>`<circle cx="${(L+slot*(i+.5)).toFixed(1)}" cy="${yc(p).toFixed(1)}" r="3.2" fill="#fff" stroke="${TT_C.pink}" stroke-width="1.8"><title>累计 ${ttPct1(p)}</title></circle>`).join('')
 return `<svg class="ttOvPareto" viewBox="0 0 ${W} ${H}" role="img" aria-label="成交额帕累托图">${grid}${bars}<polyline points="${pts}" fill="none" stroke="${TT_C.pink}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>${dots}</svg>`
}
// 店铺对比矩阵（经营看板 / 经营分析共用）：排名 · 占比条 · 环比 · 退款率 · 广告 · 利润 · 健康灯
function ttOvShopMatrix(shops,range,opt={}){
 const sc=new Set(shops.map(s=>s.i)),tot=ttOvAgg(sc,range.from,range.to),totalGmv=tot.gmv||1
 const rows=shops.map(sh=>{
  const one=new Set([sh.i]),cur=ttOvAgg(one,range.from,range.to),prev=range.hasPrev?ttOvAgg(one,range.pFrom,range.pTo):null
  const ad=ttAdAgg(one),pf=ttProfitShop(sh.i,one),growth=prev&&prev.gmv>0?cur.gmv/prev.gmv-1:null
  return {sh,cur,prev,ad,pf,growth,h:ttOvHealth({refundRate:cur.refundRate,growth,roas:ad.spend?ad.roas:null,cnt:cur.cnt})}
 }).sort((a,b)=>b.cur.gmv-a.cur.gmv)
 if(!rows.length)return `<article class="card">${empty('当前范围暂无已授权店铺，请调整顶部主体 / 市场 / 店铺范围')}</article>`
 const maxGmv=Math.max(1,...rows.map(r=>r.cur.gmv))
 const body=rows.map(({sh,cur,prev,ad,pf,growth,h},i)=>`<tr>
  <td><span class="ttOvRank${i<3?' top':''}">${i+1}</span><span class="store"><i class="c${sh.i%4}">${esc(sh.code)}</i>${esc(sh.short)}</span><small>${esc(sh.owner)} · ${esc(sh.market)}</small></td>
  <td class="num"><b>${ttMoney(cur.gmv)}</b>${pkBar(cur.gmv,maxGmv)}<small>占比 ${ttPct1(cur.gmv/totalGmv)} ${range.hasPrev?ttOvPill(cur.gmv,prev&&prev.gmv):''}</small></td>
  <td class="num">${pkNum(cur.cnt)}</td>
  <td class="num">${ttMoney(cur.aov)}</td>
  <td class="num">${ttPct1(cur.contentShare)}</td>
  <td class="num">${ttPct1(cur.refundRate)}</td>
  <td class="num">${ttMoney(ad.spend)}</td>
  <td class="num">${ad.spend?ad.roas.toFixed(2):'—'}</td>
  <td class="num"><b style="color:${pf.profit<0?TT_C.red:TT_C.green}">${ttMoney(pf.profit)}</b><small>利润率 ${ttPct1(pf.margin)}</small></td>
  <td><span class="ttOvHealth ${h.cls}"><i></i>${h.txt}</span></td>
 </tr>`).join('')
 const totRow=rows.length>1?(()=>{const ts=pkSum(rows,r=>r.ad.spend),tg=pkSum(rows,r=>r.ad.gmv);return `<tr><td><span class="ttOvRank">Σ</span><b>合计 · ${rows.length} 家</b><small>与顶部范围一致</small></td>
  <td class="num"><b>${ttMoney(tot.gmv)}</b><small>占比 100.0%${range.hasPrev&&tot.gmv?` ${ttOvPill(tot.gmv,ttOvAgg(sc,range.pFrom,range.pTo).gmv)}`:''}</small></td>
  <td class="num">${pkNum(tot.cnt)}</td>
  <td class="num">${ttMoney(tot.aov)}</td>
  <td class="num">${ttPct1(tot.contentShare)}</td>
  <td class="num">${ttPct1(tot.refundRate)}</td>
  <td class="num">${ttMoney(ts)}</td>
  <td class="num">${ts?(tg/ts).toFixed(2):'—'}</td>
  <td class="num"><b>${ttMoney(pkSum(rows,r=>r.pf.profit))}</b></td>
  <td>—</td></tr>`})():''
 return `<article class="card"><div class="between"><h3><i class="ttOvH" style="--c:${TT_C.pink}">${icon('Store',15)}</i>${opt.title||'店铺对比'} <small>${opt.note||'按成交金额降序 · 成交金额占比 · 内容成交占比 · 广告与利润为结算口径'}</small></h3>${opt.link||''}</div>
 <div class="wrap ttOvTbl"><table><thead><tr>${['店铺 / 国家','成交金额','订单','客单价','内容占比','退款率','广告花费','ROAS','预估利润','健康'].map((h,i)=>`<th class="${i?'num':''}">${h}</th>`).join('')}</tr></thead><tbody>${body}</tbody>${totRow?`<tfoot>${totRow}</tfoot>`:''}</table></div>
 <p class="hintTxt">${opt.foot||'成交金额 = 有效订单（排除已取消）金额；内容成交 = 短视频 + 直播渠道；退款率 = 已退款金额 ÷ 成交金额；广告花费 / ROAS 为近 7 天口径（ttAdAgg）；预估利润 = 净结算 − 广告花费 − 采购成本 + 已核销差异（ttProfitShop）。状态灯（演示阈值）：退款率 ≥ 20% 或成交环比下滑 ≥ 20% → 需处理；退款率 ≥ 12% 或 ROAS &lt; 2.0 → 需关注；订单少于 5 单显示「样本较少」。'}</p></article>`
}
function ttOverview(n,sc){
 const build={'经营看板':ttDashBoard,'经营分析':ttDashAnalysis,'商品分析':ttDashProducts,'内容与达人分析':ttDashContent,'经营诊断':ttDashDiag}[n]
 if(!build)return empty('页面建设中')
 if(!sc||!sc.size)return `<div class="ttOv">${title(n,'当前范围暂无已授权店铺 · 请在顶部切换主体 / 市场 / 店铺范围')}${empty('待授权店铺只保留授权入口与「未开通」展示，不进入经营统计；请在顶部范围选择器切换到已授权店铺，或前往平台店铺完成授权。<br>'+link('公共/平台店铺','前往平台店铺 →','text ttOvLink'))}</div>`
 return `<div class="ttOv">${build(sc)}</div>`
}
// —— 经营看板（BI 主看板）——
function ttDashBoard(sc){
 const s=ttS(),rng=ttOvRange(s.tab),R=rng,rd=ttOvSeries(sc,R),c=rd.cur,p=rd.prev
 const ad=ttAdAgg(sc),g7=ttOvAgg(sc,pkDay(-6),pkDay(0)),pf=ttOvProfit(sc),ct=ttOvContent(sc),chs=ttOvChannels(sc,R.from,R.to),ops=ttOvOps(sc)
 const shops=ttScoped(),todo=ttOvTodo(sc),diag=ttDiagnostics(sc),diagN=['商品','订单履约','内容','广告','财务'].reduce((n,k)=>n+diag[k].length,0)
 const mk=TT_METRICS[s.f.m]?s.f.m:'gmv',M=TT_METRICS[mk]
 // 经营信号：从同源数字里挑出最值得说的 4~5 句
 const sig=[]
 sig.push(`<b>${R.label}</b>成交 <b>${ttMoney(c.gmv)}</b>（环比 ${ttOvPill(c.gmv,p&&p.gmv)}），订单 <b>${pkNum(c.cnt)}</b> 单，客单价 <b>${ttMoney(c.aov)}</b>`)
 sig.push(`内容渠道（短视频 + 直播）成交占比 <b>${ttPct1(c.contentShare)}</b>，退款率 <b>${ttPct1(c.refundRate)}</b>`)
 if(shops.length>1&&p&&p.gmv>0){
  const deltas=shops.map(sh=>{const one=new Set([sh.i]),cur=ttOvAgg(one,R.from,R.to),prev=ttOvAgg(one,R.pFrom,R.pTo);return {sh,cur:cur.gmv,prev:prev.gmv}})
  const gain=deltas.slice().sort((a,b)=>b.cur-b.prev)[0]
  if(gain&&gain.cur>gain.prev)sig.push(`增量主要由 <b>${esc(gain.sh.short)}</b> 贡献（+${ttMoney(gain.cur-gain.prev)}）`)
 }
 sig.push(`广告花费（近 7 天）<b>${ttMoney(ad.spend)}</b>，ROAS <b>${ad.roas.toFixed(2)}</b>，CTR <b>${ttPct1(ad.ctr)}</b>`)
 sig.push(`净结算 <b>${ttMoney(pf.net)}</b>，预估利润 <b>${ttMoney(pf.profit)}</b>（利润率 ${ttPct1(pf.margin)}）`)
 sig.push(todo.length?`待办 <b>${todo.length}</b> 项：待发货 <b>${ops.toShip}</b> 单（超 48 小时 ${ops.overdue} 单）· 退货待处理 <b>${ops.retTodo}</b> 个 · 经营诊断异常 <b>${diagN}</b> 条`:'当前范围没有待办事项')
 const signal=ttOvSignal(sig.join('；')+'。',`${link('tiktok/经营概览/经营分析','经营分析 →','text ttOvLink')}${link('tiktok/经营概览/经营诊断','经营诊断 →','text ttOvLink')}${link('tiktok/财务对账/利润分析','利润分析 →','text ttOvLink')}`)
 // 1) 核心 KPI 大卡（环比 + 迷你趋势）
 const hero=`<div class="ttOvKpis">${[
  {ico:'ShoppingCart',color:TT_C.pink,label:'成交金额',value:ttMoney(c.gmv),pill:ttOvPill(c.gmv,p&&p.gmv),spark:ttOvSpark(rd.daily.map(d=>d.gmv),TT_C.pink),sub:`上期 ${ttMoney(p?p.gmv:0)}`},
  {ico:'PackageCheck',color:TT_C.cyan,label:'订单数',value:pkNum(c.cnt),pill:ttOvPill(c.cnt,p&&p.cnt),spark:ttOvSpark(rd.daily.map(d=>d.cnt),TT_C.cyan),sub:`上期 ${pkNum(p?p.cnt:0)} 单`},
  {ico:'ReceiptText',color:TT_C.violet,label:'客单价',value:ttMoney(c.aov),pill:ttOvPill(c.aov,p&&p.aov),spark:ttOvSpark(rd.daily.map(d=>d.aov),TT_C.violet),sub:`上期 ${ttMoney(p?p.aov:0)}`},
  {ico:'TriangleAlert',color:TT_C.red,label:'退款金额',value:ttMoney(c.refund),pill:ttOvPill(c.refundRate,p?p.refundRate:null,{pp:1,badUp:1}),spark:ttOvSpark(rd.daily.map(d=>d.refund),TT_C.red),sub:`退款率 ${ttPct1(c.refundRate)} · 上期 ${p?ttPct1(p.refundRate):'—'}`}
 ].map(ttOvKpi).join('')}</div>`
 // 2) 四组指标小卡（内容与成交 / 广告投放 / 履约与售后 / 费用与盈利）
 const groups=[ttOvGroup('内容与成交','Clapperboard',TT_C.pink,'当前范围内容库累计（不随上方时间范围变化） · 与内容运营同源',[
  {ico:'Clapperboard',color:TT_C.pink,label:'视频播放（累计）',value:pkNum(ct.plays),sub:`${ct.vids.length} 条视频（已发布 ${ct.vPub}）· 互动 ${pkNum(ct.interact)}`},
  {ico:'ShoppingBag',color:TT_C.pink,label:'视频成交（累计）',value:ttMoney(ct.vGmv),sub:`成交 ${pkNum(ct.vOrders)} 单 · 播放→成交率 ${ttPct1(ct.plays?ct.vOrders/ct.plays:0)}`},
  {ico:'Zap',color:TT_C.violet,label:'直播成交（累计）',value:ttMoney(ct.lGmv),sub:`${ct.lives.length} 场直播 · 观看 ${pkNum(ct.viewers)}`},
  {ico:'Users',color:TT_C.cyan,label:'达人带货 GMV（累计）',value:ttMoney(ct.cGmv),sub:`佣金 ${ttMoney(ct.cAmt)} · 合作达人 ${ct.active} 位`}
 ]),ttOvGroup('广告投放','Megaphone',TT_C.violet,'近 7 天口径（不随上方时间范围变化） · 与广告投放同源',[
  {ico:'Megaphone',color:TT_C.violet,label:'广告花费（7 天）',value:ttMoney(ad.spend),sub:`曝光 ${pkNum(ad.im)} · 点击 ${pkNum(ad.cl)}`},
  {ico:'Scale',color:TT_C.violet,label:'ROAS',value:ad.roas.toFixed(2),sub:'广告成交额 ÷ 广告花费'},
  {ico:'MousePointerClick',color:TT_C.violet,label:'点击率 CTR',value:ttPct1(ad.ctr),sub:`点击 ${pkNum(ad.cl)} ÷ 曝光 ${pkNum(ad.im)}`},
  {ico:'CircleDollarSign',color:TT_C.violet,label:'单次点击成本 CPC',value:'$'+(Number(ad.cpc)||0).toFixed(2),sub:`千次曝光成本 ${ttMoney(ad.im?ad.spend/ad.im*1000:0)}`}
 ]),ttOvGroup('履约与售后','PackageCheck',TT_C.cyan,'件数为当前快照 · 比率按上方时间范围',[
  {ico:'Warehouse',color:TT_C.cyan,label:'待发货',value:pkNum(ops.toShip)+' 单',sub:ops.overdue?`超 48 小时未发 ${ops.overdue} 单`:'无超时订单',hot:ops.overdue>0},
  {ico:'Clock',color:TT_C.cyan,label:'待揽收',value:pkNum(ops.toPick)+' 单',sub:'等待承运商扫描揽收'},
  {ico:'Inbox',color:TT_C.cyan,label:'退货待处理',value:pkNum(ops.retTodo)+' 个',sub:'同意 / 拒绝退货申请',hot:ops.retTodo>0},
  {ico:'TriangleAlert',color:TT_C.red,label:'退款率',value:ttPct1(c.refundRate),pill:ttOvPill(c.refundRate,p?p.refundRate:null,{pp:1,badUp:1}),sub:`退款 ${ttMoney(c.refund)}`}
 ]),ttOvGroup('费用与盈利','Wallet',TT_C.amber,'结算单口径（全量累计，不随上方时间范围变化） · 与财务对账同源',[
  {ico:'Wallet',color:TT_C.amber,label:'净结算',value:ttMoney(pf.net),sub:`${pf.settleCnt} 张结算单累计 · 平台佣金 ${ttMoney(pf.platformFee)}`},
  {ico:'CircleDollarSign',color:TT_C.amber,label:'达人佣金',value:ttMoney(pf.creatorFee),sub:'达人联盟 5% 演示费率'},
  {ico:'Box',color:TT_C.amber,label:'采购成本',value:ttMoney(pf.cogs),sub:'Σ 有效订单件数 × 商品成本（60 天订单）'},
  {ico:'TrendingUp',color:TT_C.amber,label:'预估利润',value:ttMoney(pf.profit),sub:`利润率 ${ttPct1(pf.margin)} · 核销差异 ${ttOvSignMoney(pf.diff)}`,hot:pf.profit<0}
 ])]
 // 3) 主趋势图（点指标切换）
 const trendCard=R.n===1
  ?`<article class="card"><div class="between"><h3><i class="ttOvH" style="--c:${TT_C.pink}">${icon('ChartNoAxesCombined',15)}</i>成交趋势 <small>按日看本期 vs 上期</small></h3><span class="ttOvLinks">${pkChips(TT,'m',[['gmv','成交金额'],['orders','订单数'],['aov','客单价'],['refund','退款金额']],mk)}</span></div><p class="muted">「今日」范围仅 1 天，不展示日趋势；切换到「近 7 天 / 近 30 天」查看每日走势与上期对比。</p></article>`
  :(()=>{const labels=rd.daily.map(d=>d.d.slice(3))
   const series=[{name:'本期'+M.label,values:rd.daily.map(d=>d[mk]),type:'bar',color:TT_C.bar,fmt:M.fmt}]
   if(rd.prev&&R.hasPrev)series.push({name:'上期'+M.label,values:rd.prevDaily.map(d=>d[mk]),type:'line',color:'#b4bccf',dash:true,fmt:M.fmt})
   if(mk==='gmv')series.push({name:'订单数',values:rd.daily.map(d=>d.cnt),type:'line',axis:'right',color:TT_C.cyan,fmt:v=>pkNum(v)+' 单'})
   const chart=adChart({w:1080,height:300,aria:`${M.label}趋势 · ${R.label}`,gid:'ttd',yFmt:M.axis,y2Fmt:pkNum,labels,series})
   return `<article class="card"><div class="between"><h3><i class="ttOvH" style="--c:${TT_C.pink}">${icon('ChartNoAxesCombined',15)}</i>${M.label}趋势 <small>${R.label}（${R.from} – ${R.to}） · 柱 = 本期当日，虚线 = 上期 · 悬停看每日明细</small></h3><span class="ttOvLinks">${pkChips(TT,'m',[['gmv','成交金额'],['orders','订单数'],['aov','客单价'],['refund','退款金额']],mk)}</span></div>
    <div class="ttOvTrendMeta"><span>本期 <b>${M.fmt(c[mk])}</b></span><span>上期 <b>${M.fmt(p?p[mk]:0)}</b></span><span>环比 ${ttOvPill(c[mk],p&&p[mk],mk==='refund'?{badUp:1}:{})}</span></div>${chart}</article>`
  })()
 // 4) 成交渠道构成（环图 + 明细） | 内容带货效率
 const chCard=`<article class="card"><div class="between"><h3><i class="ttOvH" style="--c:${TT_C.pink}">${icon('Layers',15)}</i>成交渠道构成 <small>${R.label} · 短视频 / 直播 / 商城 / 搜索</small></h3>${link('tiktok/经营概览/经营分析','渠道对比 →','text ttOvLink')}</div>
  ${ttOvDonut(chs.map(x=>({name:x.c,value:x.gmv,color:x.color})),ttMoney(c.gmv),'总成交金额')}
  ${pkTable(['渠道','订单','成交金额','占比','客单价','退款率'],chs.map(x=>[`<b>${x.c}</b>`,pkNum(x.cnt),ttMoney(x.gmv),`<div class="pkBarWrap">${pkBar(x.gmv,Math.max(1,...chs.map(y=>y.gmv)))}</div>${ttPct1(c.gmv?x.gmv/c.gmv:0)}`,ttMoney(x.aov),ttPct1(x.refundRate)]),'当前范围暂无成交')}
  <p class="hintTxt">渠道 = 订单来源（短视频挂车 / 直播间 / 商城 / 搜索）；内容成交 = 短视频 + 直播，占成交 <b>${ttPct1(c.contentShare)}</b>。</p></article>`
 const contentCard=`<article class="card"><div class="between"><h3><i class="ttOvH" style="--c:#7a5af8">${icon('TrendingUp',15)}</i>内容带货效率 <small>当前范围内容库累计 · 与内容运营同源</small></h3>${link('tiktok/经营概览/内容与达人分析','内容分析 →','text ttOvLink')}</div>
  ${pkTable(['形态','数量','曝光 / 互动','订单','成交金额','转化率'],[
   ['<b>短视频</b>',ct.vids.length+' 条',`<b>${pkNum(ct.plays)}</b><small class="pkSub">互动 ${pkNum(ct.interact)}</small>`,pkNum(ct.vOrders),ttMoney(ct.vGmv),ttPct1(ct.plays?ct.vOrders/ct.plays:0)],
   ['<b>直播</b>',ct.lives.length+' 场',`<b>${pkNum(ct.viewers)}</b><small class="pkSub">点赞 ${pkNum(ct.lLikes)}</small>`,pkNum(ct.lOrders),ttMoney(ct.lGmv),ttPct1(ct.viewers?ct.lOrders/ct.viewers:0)]
  ],'暂无内容数据')}
  <div class="ttOvFlow"><span>播放 <b>${pkNum(ct.plays)}</b></span><i>→</i><span>互动 <b>${pkNum(ct.interact+ct.lLikes)}</b></span><i>→</i><span>内容成交订单 <b>${pkNum(ct.vOrders+ct.lOrders)}</b></span><i>→</i><span>内容成交金额 <b>${ttMoney(ct.vGmv+ct.lGmv)}</b></span></div>
  <div class="ttOvFnFoot"><div><small>达人带货 GMV（结算口径）</small><b>${ttMoney(ct.cGmv)}</b></div><div><small>达人佣金</small><b>${ttMoney(ct.cAmt)}</b></div><div><small>合作中达人</small><b>${ct.active} 位</b></div></div>
  <p class="hintTxt">曝光 = 短视频播放量 / 直播观看人次，互动 = 点赞 + 评论 + 分享（直播为点赞），转化率 = 成交订单 ÷ 曝光。达人带货为达人结算口径，不重复计入上表。</p></article>`
 // 5) 店铺对比矩阵
 const shopCard=ttOvShopMatrix(shops,R,{title:'店铺对比',note:`${R.label} · 按成交金额降序 · 点指标卡切换上方趋势`,link:link('tiktok/经营概览/经营分析','多店对比分析 →','text ttOvLink')})
 // 6) 商品成交 TOP 8 | 待办事项
 const st=ttProdStats(sc,null,R.from,R.to),pm=new Map(tiktokDb.products.map(p=>[p.id,p]))
 const prods=Object.entries(st).map(([id,m])=>({p:pm.get(id),gmv:m.gmv,qty:m.qty})).filter(x=>x.p&&x.gmv>0).sort((a,b)=>b.gmv-a.gmv)
 const top=prods.slice(0,8),topGmv=pkSum(top,x=>x.gmv),allGmv=pkSum(prods,x=>x.gmv)||1
 const prodCard=`<article class="card"><div class="between"><h3><i class="ttOvH" style="--c:#7a5af8">${icon('ShoppingBag',15)}</i>商品成交额排行 <small>TOP ${top.length} · ${R.label}有效订单 · 悬停看占比与件数</small></h3>${link('tiktok/经营概览/商品分析','商品分析 →','text ttOvLink')}</div>
  ${top.length?adHBar(top.map((x,i)=>({label:`${esc(x.p.name)} <small class="ttOvSub">${esc(ttShop(x.p.shop).short)}</small>`,value:x.gmv,color:AD_COLORS[i%AD_COLORS.length],plain:`${x.p.name} · ${ttShop(x.p.shop).short} · ${x.qty} 件 · 占有效成交 ${ttPct1(allGmv?x.gmv/allGmv:0)}`})),ttMoney,8):empty('当前范围暂无商品成交')}
  <div class="ttOvFnFoot"><div><small>TOP ${top.length} 占有效成交</small><b>${ttPct1(allGmv?topGmv/allGmv:0)}</b></div><div><small>其余 ${Math.max(0,prods.length-top.length)} 个有成交商品</small><b>${ttPct1(allGmv?Math.max(0,allGmv-topGmv)/allGmv:0)}</b></div><div><small>有成交商品</small><b>${prods.length} 个</b></div></div>
  <p class="hintTxt">占比以「有成交商品的有效成交合计 ${ttMoney(allGmv)}（${R.label}，排除已取消 / 已退款）」为分母；长尾 ${Math.max(0,prods.length-top.length)} 个商品合计 ${ttMoney(Math.max(0,allGmv-topGmv))}，库存与动销见 ${link('tiktok/经营概览/商品分析','商品分析 · 库存诊断 →','text ttOvLink')}</p></article>`
 const todoCard=`<article class="card ttOvAlerts"><div class="between"><h3><i class="ttOvH" style="--c:${TT_C.red}">${icon('ListChecks',15)}</i>待办事项 <small>由订单 / 售后 / 客户运营 / 发布任务 / 对账同源计数 · 点击去处理</small></h3><small>${todo.length?todo.length+' 项待处理':'全部处理完毕'}</small></div>
  <div class="ttOvAlertList">${todo.length?todo.map(([l,n,d,to,ico])=>`<div class="ttOvAlert"><i class="ttOvAlertIco">${icon(ico,14)}</i><div><b>${l}</b><small>${d}</small></div><em class="ttOvAlertN">${pkNum(n)}</em><button type="button" class="ttOvAlertOp" data-go="${to}">去处理 →</button></div>`).join(''):'<p class="muted">当前范围没有待办事项。</p>'}</div>
  <p class="hintTxt">另有经营诊断异常 ${diagN} 条（商品 / 订单履约 / 内容 / 广告 / 财务），${link('tiktok/经营概览/经营诊断','查看经营诊断 →','text ttOvLink')}</p></article>`
 const head=title('经营看板',`TikTok Shop 内容电商口径 · ${R.label}（${R.from} – ${R.to}，演示基准 12-16） · ${shops.length} 家已授权店铺 · 金额折算 USD · 与商品 / 内容 / 广告 / 财务同源`,ttOvSeg([['今日','今日'],['近7天','近 7 天'],['近30天','近 30 天']],R.t))
 return `${head}${signal}${hero}<div class="ttOvGroups">${groups.join('')}</div>${trendCard}
 <div class="ttOvRow">${chCard}${contentCard}</div>
 ${shopCard}
 <div class="ttOvRow">${prodCard}${todoCard}</div>
 <p class="hintTxt">口径：成交金额 / 订单数 / 客单价 / 退款 / 内容成交占比由订单按时间范围同源汇总（ttOvAgg，与 ttBoard 同口径）；广告花费 / ROAS / CTR / CPC 恒为近 7 天口径（ttAdAgg）；净结算 / 佣金 / 采购成本 / 预估利润来自结算单与订单（ttProfitShop，结算单与采购成本为全量累计）；内容指标来自短视频 / 直播 / 达人结算（ttOvContent，内容库累计）；商品成交 TOP 按上方所选时间范围取有效订单（ttProdStats 带日期窗口）。待授权店不进入统计。状态灯与阈值为演示口径。</p>`
}
// —— 经营分析 ——
function ttDashAnalysis(sc){
 const s=ttS(),tab=ttOvTab(s,['店铺对比','成交与退款趋势','市场对比','客单价','店铺 × 渠道','订单结构','利润拆解'],'店铺对比')
 const rgN=[7,14,30].includes(+s.f.rg)?+s.f.rg:14,R=ttOvWindow(rgN)
 const rd=ttOvSeries(sc,R),c=rd.cur,p=rd.prev,shops=ttScoped(),chs=ttOvChannels(sc,R.from,R.to)
 const head=title('经营分析',`店铺对比 · 成交与退款趋势 · 市场对比 · 客单价 · 店铺 × 渠道 · 订单结构 · 利润拆解（${R.label} ${R.from} – ${R.to}，利润拆解为全量口径） · 金额折算 USD`)+
  ttOvRangeBar('rg',String(rgN),rgN)+
  `<div class="ttOvKpis n4">${[
   {ico:'ShoppingCart',color:TT_C.pink,label:'成交金额',value:ttMoney(c.gmv),pill:ttOvPill(c.gmv,p.gmv),sub:`有效订单 ${pkNum(c.cnt)} 单 · 上期 ${ttMoney(p.gmv)}`},
   {ico:'Wallet',color:TT_C.green,label:'净成交',value:ttMoney(c.net),pill:ttOvPill(c.net,p.net),sub:`成交 − 退款 · 上期 ${ttMoney(p.net)}`},
   {ico:'TriangleAlert',color:TT_C.red,label:'退款金额',value:ttMoney(c.refund),pill:ttOvPill(c.refundRate,p.refundRate,{pp:1,badUp:1}),sub:`退款率 ${ttPct1(c.refundRate)} · 上期 ${ttPct1(p.refundRate)}`},
   {ico:'ReceiptText',color:TT_C.cyan,label:'客单价',value:ttMoney(c.aov),pill:ttOvPill(c.aov,p.aov),sub:`上期 ${ttMoney(p.aov)} · 有退款记录 ${pkSum(rd.daily,d=>d.refund>0?1:0)} 天`}
  ].map(ttOvKpi).join('')}</div>`+
  ttTabs([['店铺对比','店铺对比'],['成交与退款趋势','成交与退款趋势'],['市场对比','市场对比'],['客单价','客单价'],['店铺 × 渠道','店铺 × 渠道'],['订单结构','订单结构'],['利润拆解','利润拆解']],tab)
 if(tab==='店铺对比')return head+ttOvShopMatrix(shops,R,{title:'店铺经营对比',note:`${R.label} · 按成交金额降序 · 占比条 + 退款率 + 利润 + 健康灯（环比对比上期）`})
 if(tab==='成交与退款趋势'){
  const labels=rd.daily.map(d=>d.d.slice(3))
  const chart=adChart({w:1080,height:290,aria:`${R.label}成交与退款趋势`,gid:'tta',yFmt:ttMoney,y2Fmt:pkNum,labels,series:[
   {name:'成交金额',values:rd.daily.map(d=>d.gmv),type:'bar',color:TT_C.bar,fmt:ttMoney},
   {name:'退款金额',values:rd.daily.map(d=>d.refund),type:'bar',color:'#e2796c',fmt:ttMoney},
   {name:'订单数',values:rd.daily.map(d=>d.cnt),type:'line',axis:'right',color:TT_C.cyan,fmt:v=>pkNum(v)+' 单'},
   {name:'上期成交金额',values:rd.prevDaily.map(d=>d.gmv),type:'line',color:'#b4bccf',dash:true,fmt:ttMoney}
  ]})
  const dayRows=rd.daily.map((d,i)=>({...d,prevGmv:rd.prevDaily[i]?rd.prevDaily[i].gmv:0})).reverse(),pg=pkPaged(TT,dayRows)
  return head+pkCard(`${R.label}成交与退款趋势 <small class="ttOvSub">柱 = 成交金额（浅粉）/ 退款金额（珊瑚），实线 = 订单数（右轴），虚线 = 上期成交金额 · 悬停看每日明细</small>`,chart)+
   pkCard('',pkTable(['日期','成交金额','上期成交金额','退款金额','退款率','订单数','净成交'],pg.rows.map(r=>[esc(r.d),ttMoney(r.gmv),ttMoney(r.prevGmv),ttMoney(r.refund),ttPct1(r.refundRate),pkNum(r.cnt),ttMoney(r.net)]),'暂无趋势数据')+pkPager(TT,pg))
 }
 if(tab==='客单价'){
  const list=shops.map(sh=>{const one=new Set([sh.i]),os=tiktokDb.orders.filter(o=>one.has(o.shop)&&o.status!=='已取消'&&o.date>=R.from&&o.date<=R.to),g=pkSum(os,o=>o.amount)
   return {sh,cnt:os.length,aov:os.length?g/os.length:0,ch:TT_CH_LIST.map(ch=>{const l=os.filter(o=>o.channel===ch);return l.length?pkSum(l,o=>o.amount)/l.length:null})}}).sort((a,b)=>b.aov-a.aov)
  const rows=list.map(r=>[`<span class="store"><i class="c${r.sh.i%4}">${esc(r.sh.code)}</i>${esc(r.sh.short)}</span>`,pkNum(r.cnt),`<b>${ttMoney(r.aov)}</b>`,...r.ch.map(v=>v===null?'—':ttMoney(v))])
  const all=tiktokDb.orders.filter(o=>sc.has(o.shop)&&o.status!=='已取消'&&o.date>=R.from&&o.date<=R.to),ag=pkSum(all,o=>o.amount)
  if(list.length>1)rows.push([`<span class="ttOvRank">Σ</span><b>合计 · ${list.length} 家</b>`,pkNum(all.length),`<b>${ttMoney(all.length?ag/all.length:0)}</b>`,...TT_CH_LIST.map(ch=>{const l=all.filter(o=>o.channel===ch);return l.length?ttMoney(pkSum(l,o=>o.amount)/l.length):'—'})])
  const aovChart=adChart({w:1080,height:250,aria:`${R.label}客单价趋势`,gid:'ttav',yFmt:ttMoney,y2Fmt:pkNum,labels:rd.daily.map(d=>d.d.slice(3)),series:[
   {name:'客单价',values:rd.daily.map(d=>d.aov),type:'bar',color:TT_C.bar,fmt:ttMoney},
   {name:'订单数',values:rd.daily.map(d=>d.cnt),type:'line',axis:'right',color:TT_C.cyan,fmt:v=>pkNum(v)+' 单'}]})
  return head+pkCard(`客单价趋势 <small class="ttOvSub">${R.label} · 柱 = 当日客单价（有效订单成交 ÷ 订单数），线 = 订单数（右轴）· 悬停看每日明细</small>`,aovChart)+
   pkCard('',pkTable(['店铺','订单数','整体客单价',...TT_CH_LIST.map(c=>c+'客单价')],rows,'当前范围暂无店铺')+`<p class="hintTxt">${R.label}口径：客单价 = 有效订单（排除已取消）成交金额 ÷ 订单数，含已退款订单；渠道客单价 = 该渠道有效订单成交金额 ÷ 订单数。</p>`)
 }
 if(tab==='店铺 × 渠道'){
  const maxCell=Math.max(1,...shops.flatMap(sh=>TT_CH_LIST.map(ch=>pkSum(tiktokDb.orders.filter(o=>o.shop===sh.i&&o.channel===ch&&o.status!=='已取消'&&o.date>=R.from&&o.date<=R.to),o=>o.amount))))
  const rows=shops.map(sh=>{const one=new Set([sh.i]),os=tiktokDb.orders.filter(o=>one.has(o.shop)&&o.status!=='已取消'&&o.date>=R.from&&o.date<=R.to),g=pkSum(os,o=>o.amount)
   return [`<span class="store"><i class="c${sh.i%4}">${esc(sh.code)}</i>${esc(sh.short)}</span><small class="pkSub">${esc(sh.market)}</small>`,...TT_CH_LIST.map(ch=>{const l=os.filter(o=>o.channel===ch),v=pkSum(l,o=>o.amount);return `<b>${ttMoney(v)}</b>${pkBar(v,maxCell)}<small class="pkSub">占本店 ${ttPct1(g?v/g:0)} · ${l.length} 单</small>`}),`<b>${ttMoney(g)}</b><small class="pkSub">${pkNum(os.length)} 单</small>`]})
  if(shops.length>1)rows.push([`<span class="ttOvRank">Σ</span><b>渠道合计</b>`,...chs.map(x=>`<b>${ttMoney(x.gmv)}</b><small class="pkSub">占成交 ${ttPct1(c.gmv?x.gmv/c.gmv:0)} · ${x.cnt} 单</small>`),`<b>${ttMoney(c.gmv)}</b><small class="pkSub">${pkNum(c.cnt)} 单</small>`])
  const minis=chs.map(x=>ttOvMini({ico:x.c==='短视频'?'Clapperboard':x.c==='直播'?'Zap':x.c==='商城'?'Store':'Search',color:x.color,label:x.c,value:ttMoney(x.gmv),sub:`${x.cnt} 单 · 客单价 ${ttMoney(x.aov)} · 退款率 ${ttPct1(x.refundRate)}`})).join('')
  const chChart=adChart({w:1080,height:270,aria:`${R.label}分渠道成交趋势`,gid:'ttcht',yFmt:ttMoney,labels:rd.daily.map(d=>d.d.slice(3)),series:TT_CH_LIST.map((c,i)=>({name:c,values:rd.daily.map(d=>pkSum(tiktokDb.orders.filter(o=>sc.has(o.shop)&&o.date===d.d&&o.status!=='已取消'&&o.channel===c),o=>o.amount)),type:'line',color:TT_CH_COLOR[i],fmt:ttMoney}))})
  return head+`<div class="ttOvMinis n4">${minis}</div>`+pkCard(`分渠道成交趋势 <small class="ttOvSub">${R.label} · 按日看短视频 / 直播 / 商城 / 搜索四条渠道的成交金额走势 · 悬停看每日明细</small>`,chChart)+
   pkCard(`店铺 × 渠道成交矩阵 <small class="ttOvSub">${R.label} · 单元格 = 该店该渠道成交金额与占本店比 · 进度条按全矩阵最高值缩放</small>`,
   pkTable(['店铺',...TT_CH_LIST.map(c=>c+'成交'),'本店合计'],rows,'当前范围暂无店铺'))
 }
 if(tab==='市场对比'){
  const mks=[...new Set(shops.map(sh=>sh.market))]
  const rows0=mks.map(m=>{const sub=new Set(shops.filter(sh=>sh.market===m).map(sh=>sh.i));return {m,sub,n:sub.size,a:ttOvAgg(sub,R.from,R.to),pv:ttOvAgg(sub,R.pFrom,R.pTo)}}).sort((x,y)=>y.a.gmv-x.a.gmv)
  const max=Math.max(1,...rows0.map(x=>x.a.gmv)),tot=c.gmv||1
  const rows=rows0.map(x=>[`<b>${esc(x.m)}</b><small class="pkSub">${x.n} 家店铺</small>`,`<b>${ttMoney(x.a.gmv)}</b>${pkBar(x.a.gmv,max)}<small class="pkSub">占 ${ttPct1(x.a.gmv/tot)}</small>`,pkNum(x.a.cnt),ttMoney(x.a.aov),ttPct1(x.a.refundRate),ttPct1(x.a.contentShare),ttOvPill(x.a.gmv,x.pv.gmv)])
  if(rows0.length>1)rows.push([`<span class="ttOvRank">Σ</span><b>合计 · ${rows0.length} 个市场</b>`,`<b>${ttMoney(c.gmv)}</b><small class="pkSub">${pkNum(c.cnt)} 单</small>`,pkNum(c.cnt),ttMoney(c.aov),ttPct1(c.refundRate),ttPct1(c.contentShare),ttOvPill(c.gmv,p.gmv)])
  const top=rows0[0],maxAov=rows0.slice().sort((a,b)=>b.a.aov-a.a.aov)[0],minRef=rows0.slice().sort((a,b)=>a.a.refundRate-b.a.refundRate)[0]
  const minis=[{ico:'Store',color:TT_C.pink,label:'覆盖市场',value:rows0.length+' 个',sub:`${shops.length} 家店铺 · 聚合自 ttShopSeed.market`},{ico:'Compass',color:TT_C.violet,label:'最大市场',value:top?esc(top.m):'—',sub:top?`成交 ${ttMoney(top.a.gmv)} · 占 ${ttPct1(top.a.gmv/tot)}`:'暂无成交'},{ico:'ReceiptText',color:TT_C.cyan,label:'客单价最高市场',value:maxAov?esc(maxAov.m):'—',sub:maxAov?ttMoney(maxAov.a.aov):'—'},{ico:'TriangleAlert',color:TT_C.green,label:'退款率最低市场',value:minRef?esc(minRef.m):'—',sub:minRef?ttPct1(minRef.a.refundRate):'—'}].map(ttOvMini).join('')
  return head+`<div class="ttOvMinis n4">${minis}</div>`+pkCard(`市场对比 <small class="ttOvSub">${R.label} · 按市场（国家）聚合当前范围内店铺 · 渠道归因为订单 channel</small>`,
   pkTable(['市场','成交金额','订单','客单价','退款率','内容成交占比','环比'],rows,'当前范围暂无市场成交')+`<p class="hintTxt">市场来自店铺档案（美国 / 英国 / 马来西亚）；内容成交占比 = 短视频 + 直播渠道成交 ÷ 成交金额；单店范围时只有 1 个市场。</p>`)
 }
 if(tab==='订单结构'){
  const os=tiktokDb.orders.filter(o=>sc.has(o.shop)&&o.date>=R.from&&o.date<=R.to)
  const osValid=os.filter(o=>o.status!=='已取消'),tot=osValid.length||1,totAmt=pkSum(osValid,o=>o.amount)||1
  const stKeys=['已完成','已发货','待发货','已退款','已取消']
  const stMap=stKeys.map(k=>{const l=os.filter(o=>o.status===k);return {k,n:l.length,amt:pkSum(l,o=>o.amount)}})
  const ship=[['TIKTOK','TikTok 平台物流'],['SELLER','卖家自发货']].map(([k,l])=>{const l2=osValid.filter(o=>o.shippingType===k),ref=pkSum(l2.filter(o=>o.status==='已退款'),o=>o.amount),g=pkSum(l2,o=>o.amount);return {k,l,n:l2.length,gmv:g,share:g/totAmt,refundRate:g?ref/g:0}})
  const wd=['周一','周二','周三','周四','周五','周六','周日']
  const wdRows=wd.map((l,i)=>{const l2=osValid.filter(o=>o.date&&(new Date('2026-'+o.date+'T00:00:00').getDay()+6)%7===i);return {l,gmv:pkSum(l2,o=>o.amount),cnt:l2.length}})
  const rets=tiktokDb.returns.filter(x=>sc.has(x.shop)&&x.date>=R.from&&x.date<=R.to)
  const rMap={};rets.forEach(x=>{const m=rMap[x.reason]||(rMap[x.reason]={n:0,amt:0});m.n++;m.amt+=x.amount})
  const rRows=Object.entries(rMap).map(([r,m])=>({r,...m})).sort((a,b)=>b.amt-a.amt),rMax=Math.max(1,...rRows.map(x=>x.amt)),rTot=pkSum(rRows,x=>x.amt)||1
  const wdChart=adChart({w:1080,height:260,aria:`${R.label}周内成交分布`,gid:'ttw',yFmt:ttMoney,y2Fmt:pkNum,labels:wdRows.map(x=>x.l),series:[{name:'成交金额',values:wdRows.map(x=>x.gmv),type:'bar',color:TT_C.bar,fmt:ttMoney},{name:'订单数',values:wdRows.map(x=>x.cnt),type:'line',axis:'right',color:TT_C.cyan,fmt:v=>pkNum(v)+' 单'}]})
  const wdTop=wdRows.slice().sort((a,b)=>b.gmv-a.gmv)[0]
  const chg=`<div class="ttOvFnFoot"><div><small>取消率（取消单 ÷ 全部下单）</small><b>${ttPct1(os.length?os.filter(o=>o.status==='已取消').length/os.length:0)}</b></div><div><small>成交高峰</small><b>${wdTop&&wdTop.gmv?wdTop.l+' · '+ttMoney(wdTop.gmv):'—'}</b></div><div><small>平台物流成交占比</small><b>${ttPct1(ship[0].share)}</b></div></div>`
  return head+pkCard(`订单状态结构 <small class="ttOvSub">${R.label} · 按订单快照状态（当前状态，非历史流转）· 占比分母为有效订单（不含已取消）</small>`,
    pkTable(['订单状态','订单数','单数占比','金额','金额占比'],stMap.map(x=>[`<b>${x.k}</b>`,pkNum(x.n),`<div class="pkBarWrap">${pkBar(x.n,tot)}</div>${ttPct1(x.n/tot)}`,ttMoney(x.amt),`<div class="pkBarWrap">${pkBar(x.k==='已取消'?x.amt:Math.max(0,x.amt),os.length?pkSum(os,o=>o.amount):1)}</div>${x.k==='已取消'?'不计入成交':ttPct1(x.amt/totAmt)}`]),'暂无订单')+chg+
    `<p class="hintTxt">状态是订单当前快照（待发货 / 已发货 / 已完成 / 已退款 / 已取消）；退款率与看板同口径（已退款金额 ÷ 有效订单成交金额）。</p>`)+
   `<div class="ttOvRow">`+
    `<article class="card"><div class="between"><h3><i class="ttOvH" style="--c:${TT_C.cyan}">${icon('Warehouse',15)}</i>物流责任拆分 <small>商家视角：平台物流 vs 自发货</small></h3></div>${pkTable(['责任方','订单','成交金额','成交占比','退款率'],ship.map(x=>[x.k==='TIKTOK'?'<b>TikTok 平台物流</b>':'<b>卖家自发货</b>',pkNum(x.n),ttMoney(x.gmv),`<div class="pkBarWrap">${pkBar(x.gmv,totAmt)}</div>${ttPct1(x.share)}`,ttPct1(x.refundRate)]),'暂无订单')}<p class="hintTxt">按订单 shippingType 拆分（TIKTOK = 平台履约，SELLER = 卖家自发货）；商家据此判断履约托管比例与自发货退款表现。</p></article>`+
    `<article class="card"><div class="between"><h3><i class="ttOvH" style="--c:${TT_C.amber}">${icon('ArrowDownLeft',15)}</i>退款原因 TOP <small>售后申请单 · ${R.label}共 ${rets.length} 单</small></h3></div>${rRows.length?pkTable(['退款原因','申请数','金额','金额占比'],rRows.map(x=>[`<b>${esc(x.r)}</b>`,pkNum(x.n),ttMoney(x.amt),`<div class="pkBarWrap">${pkBar(x.amt,rMax)}</div>${ttPct1(x.amt/rTot)}`]),'暂无退款'):'<p class="muted">当前范围暂无退款申请。</p>'}<p class="hintTxt">来自退货售后模块的售后申请（含待处理 / 已同意 / 已拒绝 / 已收退件），按申请日期归入所选窗口；与财务「已退款」口径不同，用于定位原因。</p></article>`+
   `</div>`+
   pkCard(`${R.label}周内成交分布 <small class="ttOvSub">柱 = 成交金额，线 = 订单数（右轴）· 用于安排直播排期与内容投放节奏 · 演示基准 12-16</small>`,wdChart)
 }
 // 利润拆解（全量结算口径，不随上方时间范围变化）
 const pf=ttOvProfit(sc),shopsPf=shops.map(sh=>({sh,r:ttProfitShop(sh.i,new Set([sh.i]))}))
 const wf=ttOvWaterfall([{name:'净结算',value:pf.net},{name:'广告花费',value:-pf.adSpend},{name:'采购成本',value:-pf.cogs},{name:'已核销差异',value:pf.diff},{name:'预估利润',value:pf.profit,kind:'final'}])
 return head+`<div class="ttOvRow ttOvRow--pf"><article class="card"><div class="between"><h3><i class="ttOvH" style="--c:${TT_C.amber}">${icon('ChartNoAxesCombined',15)}</i>利润拆解瀑布 <small>净结算 → 扣减项 → 预估利润 · 全量口径</small></h3>${link('tiktok/财务对账/利润分析','利润分析 →','text ttOvLink')}</div>${wf}
  <div class="ttOvFormula">净结算 <b>${ttMoney(pf.net)}</b> − 广告花费 <b>${ttMoney(pf.adSpend)}</b> − 采购成本 <b>${ttMoney(pf.cogs)}</b> + 已核销差异 <b>${ttOvSignMoney(pf.diff)}</b> = 预估利润 <b style="color:${pf.profit<0?TT_C.red:TT_C.green}">${ttMoney(pf.profit)}</b>（利润率 ${ttPct1(pf.margin)}）</div></article>
  <article class="card"><div class="between"><h3><i class="ttOvH" style="--c:${TT_C.amber}">${icon('Wallet',15)}</i>按店铺利润 <small>与财务对账 · 利润分析同源（ttProfitShop）</small></h3></div>
  ${pkTable(['店铺','净结算','广告花费','采购成本','核销差异','预估利润'],shopsPf.map(({sh,r})=> [`<span class="store"><i class="c${sh.i%4}">${esc(sh.code)}</i>${esc(sh.short)}</span><small class="pkSub">${esc(sh.market)}</small>`,`<b>${ttMoney(r.net)}</b>`,ttMoney(r.adSpend),ttMoney(r.cogs),ttOvSignMoney(r.diff),`<b style="color:${r.profit<0?TT_C.red:TT_C.green}">${ttMoney(r.profit)}</b><small class="pkSub">利润率 ${ttPct1(r.margin)}</small>`]),'当前范围暂无店铺')}</article></div>
  <p class="hintTxt">利润拆解为全量结算口径（16 张结算单覆盖近 60 天，不随上方时间范围变化）：净结算 = 结算总额 − 平台佣金（8%）− 达人佣金（5%）− 退款扣减（2%）；采购成本 = Σ 近 60 天有效订单（排除已取消 / 已退款）件数 × 商品成本；已核销差异来自对账中心已核销记录（实结 − 应结）；广告花费为近 7 天口径（ttAdAgg）。</p>`
}
// —— 商品分析 ——
function ttDashProducts(sc){
 const s=ttS(),tab=ttOvTab(s,['商品排行','类目分析','品牌与价格带','商品转化','库存诊断','商品趋势'],'商品排行')
 const rgN=[7,14,30].includes(+s.f.rg)?+s.f.rg:30,W=ttOvWindow(rgN)
 const st=ttProdStats(sc,null,W.from,W.to),list0=ttInScopeList(tiktokDb.products),q=(s.q||'').trim().toLowerCase()
 const onSale=list0.filter(p=>p.status==='在售'),unk=list0.filter(p=>p.status==='审核中'),off=list0.filter(p=>p.status==='下架')
 const qtyAll=pkSum(list0,p=>(st[p.id]||{}).qty||0),gmvAll=pkSum(list0,p=>(st[p.id]||{}).gmv||0)
 const soldOn=onSale.filter(p=>(st[p.id]||{}).qty>0).length,rate=onSale.length?soldOn/onSale.length:0
 const stockRows=list0.map(p=>{const q=(st[p.id]||{}).qty||0,daily=q/rgN,cover=daily>0?Math.floor(p.stock/daily):null,diag=p.stock===0?'缺货':daily===0?'滞销':cover<7?'缺货风险':cover<14?'偏低':'正常';return {id:p.id,p,qty:q,daily,cover,diag}})
 const warnN=stockRows.filter(r=>['缺货','缺货风险','偏低'].includes(r.diag)).length
 const topP=list0.map(p=>({p,g:(st[p.id]||{}).gmv||0})).sort((a,b)=>b.g-a.g)[0]
 // 退款：所选窗口内已退款订单按商品聚合（分母 = 有效成交 + 已退款 = 未取消订单成交，与看板退款率同口径）
 const refMap={}
 tiktokDb.orders.forEach(o=>{if(!sc.has(o.shop)||o.status!=='已退款'||o.date<W.from||o.date>W.to)return;const m=refMap[o.productId]||(refMap[o.productId]={amt:0,qty:0});m.amt+=o.amount;m.qty+=o.qty})
 const refOf=id=>refMap[id]||{amt:0,qty:0}
 const head=title('商品分析',`商品排行 / 类目分析 / 品牌与价格带 / 商品转化 / 库存诊断 / 商品趋势 · 销量与 GMV 由近 ${rgN} 天有效订单同源汇总（与在线商品同源）`)+
  ttOvRangeBar('rg',String(rgN),rgN)+
  `<div class="ttOvKpis n6">${[
   {ico:'ShoppingBag',color:TT_C.pink,label:'商品数',value:pkNum(list0.length),sub:`在售 ${onSale.length} · 审核中 ${unk.length} · 下架 ${off.length}`},
   {ico:'Box',color:TT_C.cyan,label:`近 ${rgN} 天销量`,value:pkNum(qtyAll),sub:'件（有效订单）'},
   {ico:'ShoppingCart',color:TT_C.violet,label:`近 ${rgN} 天成交`,value:ttMoney(gmvAll),sub:'排除已取消 / 已退款'},
   {ico:'TrendingUp',color:TT_C.green,label:'动销率',value:ttPct1(rate),sub:`在售有成交 ${soldOn} / ${onSale.length} 个`},
   {ico:'TriangleAlert',color:TT_C.red,label:'库存预警',value:pkNum(warnN)+' 个',sub:'缺货 / 缺货风险 / 偏低',hot:warnN>0},
   {ico:'Compass',color:TT_C.amber,label:'TOP1 集中度',value:ttPct1(gmvAll&&topP?topP.g/gmvAll:0),sub:topP&&topP.p?esc(topP.p.name):'暂无成交'}
  ].map(ttOvKpi).join('')}</div>`+
  ttTabs([['商品排行','商品排行'],['类目分析','类目分析'],['品牌与价格带','品牌与价格带'],['商品转化','商品转化'],['库存诊断','库存诊断'],['商品趋势','商品趋势']],tab)
 if(tab==='商品排行'){
  let list=list0.slice()
  if(s.f.st)list=list.filter(p=>p.status===s.f.st)
  if(s.f.sale==='有成交')list=list.filter(p=>(st[p.id]||{}).qty>0)
  if(s.f.sale==='无成交')list=list.filter(p=>!(st[p.id]||{}).qty>0)
  if(q)list=list.filter(p=>(p.name+p.sku+p.cat).toLowerCase().includes(q))
  const rr=p=>{const m=st[p.id]||{gmv:0},rf=refOf(p.id),all=m.gmv+rf.amt;return all?rf.amt/all:0}
  list.sort((a,x)=>(s.sort==='stock'?(x.stock-a.stock):s.sort==='price'?(x.price-a.price):s.sort==='qty'?((st[x.id]?.qty||0)-(st[a.id]?.qty||0)):s.sort==='refund'?(rr(x)-rr(a)):((st[x.id]?.gmv||0)-(st[a.id]?.gmv||0))))
  const pg=pkPaged(TT,list),total=pkSum(list,p=>st[p.id]?.gmv||0),maxG=Math.max(1,...list.map(p=>st[p.id]?.gmv||0))
  const topBar=adHBar(list.map((p,i)=>{const m=st[p.id]||{gmv:0};return {label:`${esc(p.name)} <small class="ttOvSub">${esc(ttShop(p.shop).short)}</small>`,value:m.gmv,color:AD_COLORS[i%AD_COLORS.length],plain:`${p.name} · ${ttShop(p.shop).short} · GMV ${ttMoney(m.gmv)} · 占当前筛选 ${ttPct1(total?m.gmv/total:0)}`}}),ttMoney,10)
  return head+ttTools(pkChips(TT,'st',[['','全部'],['在售','在售'],['审核中','审核中'],['下架','下架']],s.f.st)+pkChips(TT,'sale',[['','全部动销'],['有成交','有成交'],['无成交','无成交']],s.f.sale)+pkSearch(TT,'搜索商品 / SKU / 类目')+pkSel(TT,'sort',[['gmv','按 GMV 排序'],['qty','按销量排序'],['stock','按库存排序'],['price','按价格排序'],['refund','按退款率排序']],s.sort||'gmv')+pkBtn(TT,'clearF','清空筛选'))+
   pkCard(`商品成交额 TOP 10 <small class="ttOvSub">${W.label} · 跟随当前筛选与搜索 · 悬停看 GMV 与占比</small>`,topBar)+
   pkCard('',pkTable(['商品','类目','店铺','价格','库存','销量','GMV','GMV 占比','退款率','状态'],pg.rows.map(p=>{const m=st[p.id]||{qty:0,gmv:0},rf=refOf(p.id),all=m.gmv+rf.amt;return [`<b>${esc(p.name)}</b><small class="pkSub">${esc(p.sku)}</small>`,esc(p.cat),ttShopCell(p.shop),ttMoney(p.price),pkNum(p.stock),pkNum(m.qty),ttMoney(m.gmv),`<div class="pkBarWrap">${pkBar(m.gmv,maxG)}</div>${ttPct1(total?m.gmv/total:0)}`,`<b style="color:${all&&rf.amt/all>=0.2?TT_C.red:'inherit'}">${ttPct1(all?rf.amt/all:0)}</b>${rf.amt?'<small class="pkSub">'+ttMoney(rf.amt)+'</small>':''}`,pkBadge(p.status)]}),`该筛选下暂无商品`)+pkPager(TT,pg)+`<p class="hintTxt">退款率 = 所选窗口内该商品已退款订单金额 ÷（有效成交 + 已退款金额），与经营看板退款率同口径；≥ 20% 标红；可按退款率排序定位高退款商品。「无成交」= 所选窗口内没有有效成交（滞销候选）。</p>`)
 }
 if(tab==='类目分析'){
  const map={}
  list0.forEach(p=>{const m=map[p.cat]||(map[p.cat]={cnt:0,qty:0,gmv:0,orders:0,prices:[],ref:0});m.cnt++;m.qty+=st[p.id]?.qty||0;m.gmv+=st[p.id]?.gmv||0;m.orders+=st[p.id]?.orders||0;m.ref+=refOf(p.id).amt;m.prices.push(p.price)})
  const rows=Object.entries(map).map(([cat,m])=>({id:cat,cat,...m})).sort((a,b)=>b.gmv-a.gmv)
  const pg=pkPaged(TT,rows),max=Math.max(1,...rows.map(r=>r.gmv)),total=pkSum(rows,r=>r.gmv)||1,top3=pkSum(rows.slice(0,3),r=>r.gmv)
  const pareto=ttOvPareto(rows.map((r,i)=>({name:r.cat,value:r.gmv,color:AD_COLORS[i%AD_COLORS.length]})))
  return head+pkCard(`类目成交额帕累托 <small class="ttOvSub">${W.label} · 柱 = 类目 GMV，线 = 累计占比 · TOP1 ${esc(rows[0]?rows[0].cat:'—')} 占 ${ttPct1(rows[0]?rows[0].gmv/total:0)} · TOP3 合计占 ${ttPct1(top3/total)}</small>`,pareto||empty('暂无类目数据'))+
   pkCard('',pkTable(['类目','商品数','销量','GMV','GMV 占比','均价','客单价','退款率'],pg.rows.map(r=>[`<b>${esc(r.cat)}</b>`,r.cnt,pkNum(r.qty),ttMoney(r.gmv),`<div class="pkBarWrap">${pkBar(r.gmv,max)}</div>${ttPct1(total?r.gmv/total:0)}`,ttMoney(r.prices.reduce((a,b)=>a+b,0)/r.prices.length),ttMoney(r.orders?r.gmv/r.orders:0),ttPct1(r.gmv+r.ref?r.ref/(r.gmv+r.ref):0)]),'暂无类目数据')+pkPager(TT,pg))
 }
 if(tab==='品牌与价格带'){
  const bMap={}
  list0.forEach(p=>{const m=bMap[p.brand]||(bMap[p.brand]={cnt:0,qty:0,gmv:0,ref:0,prices:[]});m.cnt++;m.qty+=st[p.id]?.qty||0;m.gmv+=st[p.id]?.gmv||0;m.ref+=refOf(p.id).amt;m.prices.push(p.price)})
  const bRows=Object.entries(bMap).map(([b,m])=>({b,...m})).sort((a,b)=>b.gmv-a.gmv)
  const bTot=pkSum(bRows,b=>b.gmv)||1,bMax=Math.max(1,...bRows.map(b=>b.gmv)),bPg=pkPaged(TT,bRows)
  const bands=[['< $20',0,20],['$20–39',20,40],['$40–59',40,60],['≥ $60',60,Infinity]]
  const prRows=bands.map(([l,lo,hi])=>{const ps=list0.filter(p=>p.price>=lo&&p.price<hi),qty=pkSum(ps,p=>st[p.id]?.qty||0),gmv=pkSum(ps,p=>st[p.id]?.gmv||0),ref=pkSum(ps,p=>refOf(p.id).amt);return {l,cnt:ps.length,qty,gmv,ref}})
  const pTot=pkSum(prRows,r=>r.gmv)||1,pMax=Math.max(1,...prRows.map(r=>r.gmv))
  const topBand=prRows.slice().sort((a,b)=>b.gmv-a.gmv)[0]
  const avgP=b=>b.prices.reduce((x,y)=>x+y,0)/b.prices.length
  const hiBrand=bRows.slice().sort((a,b)=>avgP(b)-avgP(a))[0]
  const minis=[{ico:'Layers',color:TT_C.pink,label:'品牌数',value:bRows.length+' 个',sub:`TOP1 ${bRows[0]?esc(bRows[0].b):'—'} 占 ${ttPct1(bRows[0]?bRows[0].gmv/bTot:0)}`},{ico:'TrendingUp',color:TT_C.violet,label:'TOP3 品牌集中度',value:ttPct1(bTot?pkSum(bRows.slice(0,3),b=>b.gmv)/bTot:0),sub:'品牌 GMV 合计占比'},{ico:'ShoppingBag',color:TT_C.cyan,label:'主力价格带',value:topBand&&topBand.gmv?esc(topBand.l):'—',sub:topBand?`成交 ${ttMoney(topBand.gmv)} · 占 ${ttPct1(topBand.gmv/pTot)}`:'暂无成交'},{ico:'TicketPercent',color:TT_C.amber,label:'最高均价品牌',value:hiBrand?esc(hiBrand.b):'—',sub:hiBrand?`均价 ${ttMoney(avgP(hiBrand))}`:'—'}].map(ttOvMini).join('')
  return head+`<div class="ttOvMinis n4">${minis}</div>`+`<div class="ttOvRow"><article class="card"><div class="between"><h3><i class="ttOvH" style="--c:${TT_C.pink}">${icon('Layers',15)}</i>品牌成交排行 <small>${W.label}有效订单 · 按 GMV 降序</small></h3></div>${pkTable(['品牌','商品数 / 销量','GMV / 均价','GMV 占比','退款率'],bPg.rows.map(b=>[`<b>${esc(b.b)}</b>`,`${b.cnt}<small class="pkSub">销量 ${pkNum(b.qty)}</small>`,`<b>${ttMoney(b.gmv)}</b><small class="pkSub">均价 ${ttMoney(avgP(b))}</small>`,`<div class="pkBarWrap">${pkBar(b.gmv,bMax)}</div>${ttPct1(bTot?b.gmv/bTot:0)}`,ttPct1(b.gmv+b.ref?b.ref/(b.gmv+b.ref):0)]),'暂无品牌数据')+pkPager(TT,bPg)}</article><article class="card"><div class="between"><h3><i class="ttOvH" style="--c:${TT_C.amber}">${icon('TicketPercent',15)}</i>价格带成交分布 <small>${W.label} · 按商品售价分档</small></h3></div>${pkTable(['价格带','商品数 / 销量','GMV','GMV 占比','退款率'],prRows.map(r=>[`<b>${r.l}</b>`,`${r.cnt}<small class="pkSub">销量 ${pkNum(r.qty)}</small>`,ttMoney(r.gmv),`<div class="pkBarWrap">${pkBar(r.gmv,pMax)}</div>${ttPct1(pTot?r.gmv/pTot:0)}`,ttPct1(r.gmv+r.ref?r.ref/(r.gmv+r.ref):0)]),'暂无价格带数据')}<p class="hintTxt">价格带按在线商品当前售价分会：< $20 / $20–39 / $40–59 / ≥ $60；商家据此判断主力价格段与高价位段的退款表现。品牌来自商品档案（brand）。</p></article></div>`
 }
 if(tab==='商品转化'){
  const vs=tiktokDb.videos.filter(v=>sc.has(v.shop)&&v.status==='已发布')
  const rows=list0.map(p=>{
   const vv=vs.filter(v=>v.productId===p.id),plays=pkSum(vv,v=>v.plays),orders=pkSum(vv,v=>v.orders),gmv=pkSum(vv,v=>v.gmv)
   return {id:p.id,p,plays,orders,gmv,rate:plays?orders/plays:0,vids:vv.length}
  }).sort((a,b)=>b.gmv-a.gmv)
  const withV=rows.filter(r=>r.vids>0).length,pg=pkPaged(TT,rows)
  const minis=[{ico:'Clapperboard',color:TT_C.pink,label:'有视频商品',value:withV+' / '+rows.length,sub:'关联已发布短视频的商品数'},{ico:'TrendingUp',color:TT_C.violet,label:'视频播放量',value:pkNum(pkSum(rows,r=>r.plays)),sub:'关联视频累计播放'},{ico:'ShoppingCart',color:TT_C.green,label:'视频成交订单',value:pkNum(pkSum(rows,r=>r.orders)),sub:'挂车成交订单'},{ico:'ReceiptText',color:TT_C.cyan,label:'视频成交金额',value:ttMoney(pkSum(rows,r=>r.gmv)),sub:'挂车成交金额'}].map(ttOvMini).join('')
  const topBar=adHBar(rows.map((r,i)=>({label:`${esc(r.p.name)} <small class="ttOvSub">${esc(ttShop(r.p.shop).short)}</small>`,value:r.plays,color:AD_COLORS[i%AD_COLORS.length],plain:`${r.p.name} · 播放 ${pkNum(r.plays)} · 视频成交 ${pkNum(r.orders)} 单 · 播放→成交率 ${ttPct1(r.rate)}`})),pkNum,8)
  return head+`<div class="ttOvMinis n4">${minis}</div>`+pkCard(`视频播放量 TOP 8 商品 <small class="ttOvSub">当前范围已发布短视频挂车 · 悬停看播放 / 成交 / 转化率</small>`,topBar)+pkCard('',pkTable(['商品','店铺','关联视频','播放量','视频成交订单','播放→成交率','视频成交金额'],pg.rows.map(r=>[`<b>${esc(r.p.name)}</b><small class="pkSub">${esc(r.p.cat)}</small>`,ttShopCell(r.p.shop),r.vids,pkNum(r.plays),pkNum(r.orders),ttPct1(r.rate),ttMoney(r.gmv)]),'暂无转化数据')+pkPager(TT,pg)+'<p class="hintTxt">视频数据来自短视频模块（当前范围已发布视频，内容库累计，不随上方时间范围变化）；播放→成交率 = 视频成交订单 ÷ 视频播放量。</p>')
 }
 if(tab==='库存诊断'){
  const cnt=d=>stockRows.filter(r=>r.diag===d).length
  const minis=[{ico:'TriangleAlert',color:TT_C.red,label:'缺货',value:cnt('缺货')+' 个',sub:'可售库存 = 0',hot:cnt('缺货')>0},{ico:'Clock',color:TT_C.amber,label:'缺货风险',value:cnt('缺货风险')+' 个',sub:'可售天数 < 7 天',hot:cnt('缺货风险')>0},{ico:'Box',color:TT_C.cyan,label:'偏低',value:cnt('偏低')+' 个',sub:'可售天数 7–14 天'},{ico:'Inbox',color:TT_C.violet,label:'滞销',value:cnt('滞销')+' 个',sub:`近 ${rgN} 天无销量`}].map(ttOvMini).join('')
  const pg=pkPaged(TT,stockRows.slice().sort((a,b)=>(a.cover===null?1:a.cover)-(b.cover===null?1:b.cover)))
  const stockBar=adHBar([['缺货',TT_C.red],['缺货风险',TT_C.amber],['偏低',TT_C.cyan],['滞销',TT_C.violet],['正常',TT_C.green]].map(([d,c])=>({label:`<b>${d}</b>`,value:cnt(d),color:c,plain:`${d} · ${cnt(d)} 个商品`})),v=>pkNum(v)+' 个',5)
  return head+`<div class="ttOvMinis n4">${minis}</div>`+pkCard(`库存诊断分布 <small class="ttOvSub">当前范围 ${list0.length} 个商品 · 按诊断状态计数 · 悬停看数量</small>`,stockBar)+pkCard('',pkTable(['商品','店铺','可售库存',`近 ${rgN} 天销量`,'日均销量','可售天数','诊断'],pg.rows.map(r=>[`<b>${esc(r.p.name)}</b><small class="pkSub">${esc(r.p.sku)}</small>`,ttShopCell(r.p.shop),pkNum(r.p.stock),pkNum(r.qty),r.daily.toFixed(1),r.cover===null?'—':r.cover+' 天',pkTag(r.diag,r.diag==='缺货风险'||r.diag==='缺货'?'bad':r.diag==='偏低'?'warn':r.diag==='滞销'?'':'ok')]),'暂无商品')+pkPager(TT,pg)+`<p class="hintTxt">可售天数 = 可售库存 ÷（近 ${rgN} 天有效销量 ÷ ${rgN}）；无销量的商品记为滞销；按可售天数升序（最紧急在前）。库存为当前快照，不随上方时间范围变化。</p>`)
 }
 const days=pkDays(rgN)
 const trend=days.map(d=>{const os=tiktokDb.orders.filter(o=>sc.has(o.shop)&&o.date===d&&o.status!=='已取消'&&o.status!=='已退款');return {d,gmv:pkSum(os,o=>o.amount),cnt:os.length}})
 const chart=adChart({w:1080,height:280,aria:`近 ${rgN} 天商品成交趋势`,gid:'ttp',yFmt:ttMoney,y2Fmt:pkNum,labels:trend.map(t=>t.d.slice(3)),series:[{name:'商品成交金额',values:trend.map(t=>t.gmv),type:'bar',color:TT_C.bar,fmt:ttMoney},{name:'订单数',values:trend.map(t=>t.cnt),type:'line',axis:'right',color:TT_C.cyan,fmt:v=>pkNum(v)+' 单'}]})
 const top=list0.map(p=>({p,g:st[p.id]?.gmv||0,q:st[p.id]?.qty||0})).sort((a,b)=>b.g-a.g).slice(0,6)
 return head+pkCard(`近 ${rgN} 天商品成交趋势 <small class="ttOvSub">柱 = 当日有效成交金额，线 = 订单数（右轴） · 悬停看每日明细</small>`,chart)+
  pkCard(`商品成交 TOP 6 <small class="ttOvSub">${W.label}有效订单</small>`,pkTable(['#','商品','店铺','销量','GMV'],top.map((x,i)=>[`<span class="ttOvRank${i<3?' top':''}">${i+1}</span>`,`<b>${esc(x.p.name)}</b><small class="pkSub">${esc(x.p.cat)}</small>`,ttShopCell(x.p.shop),pkNum(x.q),ttMoney(x.g)]),'暂无成交'))
}
// —— 内容与达人分析 ——
function ttDashContent(sc){
 const s=ttS(),tab=ttOvTab(s,['短视频','直播','内容趋势','达人带货','佣金'],'短视频')
 const ct=ttOvContent(sc),cs=ttInScopeList(tiktokDb.cSettles),vids=ct.vids,lives=ct.lives,creators=ct.creators
 const vPub=vids.filter(v=>v.status==='已发布').length,vFail=vids.filter(v=>v.status==='发布失败').length,vAudit=vids.filter(v=>v.status==='审核中').length,vDraft=vids.filter(v=>v.status==='草稿').length
 const head=title('内容与达人分析','短视频 / 直播 / 内容趋势 / 达人带货 / 佣金 · 与内容运营、达人联盟同源（当前范围内容库累计）')+
  `<div class="ttOvKpis n6">${[
   {ico:'Clapperboard',color:TT_C.pink,label:'视频播放',value:pkNum(ct.plays),sub:`${vids.length} 条视频 · 已发布 ${vPub}`},
   {ico:'ShoppingBag',color:TT_C.pink,label:'视频成交',value:ttMoney(ct.vGmv),sub:`成交 ${pkNum(ct.vOrders)} 单 · 播放→成交 ${ttPct1(ct.plays?ct.vOrders/ct.plays:0)}`},
   {ico:'Zap',color:TT_C.violet,label:'直播成交',value:ttMoney(ct.lGmv),sub:`${lives.length} 场直播 · 观看 ${pkNum(ct.viewers)}`},
   {ico:'Users',color:TT_C.cyan,label:'达人带货 GMV',value:ttMoney(ct.cGmv),sub:'达人佣金结算口径'},
   {ico:'CircleDollarSign',color:TT_C.amber,label:'达人佣金',value:ttMoney(ct.cAmt),sub:`${cs.length} 条结算记录`},
   {ico:'Handshake',color:TT_C.green,label:'合作达人',value:ct.active+' 位',sub:`达人库 ${creators.length} 位`}
  ].map(ttOvKpi).join('')}</div>`+
  ttTabs([['短视频','短视频'],['直播','直播'],['内容趋势','内容趋势'],['达人带货','达人带货'],['佣金','佣金']],tab)
 if(tab==='短视频'){
  const minis=[{ico:'Clapperboard',color:TT_C.pink,label:'视频状态',value:`已发布 ${vPub} / ${vids.length}`,sub:`审核中 ${vAudit} · 发布失败 ${vFail} · 草稿 ${vDraft}`,hot:vFail>0},{ico:'TrendingUp',color:TT_C.violet,label:'互动率',value:ttPct1(ct.plays?ct.interact/ct.plays:0),sub:`点赞 ${pkNum(ct.likes)} · 评论 ${pkNum(ct.comments)} · 分享 ${pkNum(ct.shares)}`},{ico:'Search',color:TT_C.cyan,label:'播放 → 成交率',value:ttPct1(ct.plays?ct.vOrders/ct.plays:0),sub:`成交订单 ${pkNum(ct.vOrders)} 单`},{ico:'ReceiptText',color:TT_C.green,label:'视频成交金额',value:ttMoney(ct.vGmv),sub:`单均 ${ttMoney(ct.vOrders?ct.vGmv/ct.vOrders:0)}`}].map(ttOvMini).join('')
  let list=vids.slice().sort((a,b)=>b.gmv-a.gmv)
  if(s.f.vs)list=list.filter(v=>v.status===s.f.vs)
  const pg=pkPaged(TT,list)
  const topBar=adHBar(list.map((v,i)=>({label:`${esc(v.title)} <small class="ttOvSub">${esc(ttShop(v.shop).short)}</small>`,value:v.gmv,color:AD_COLORS[i%AD_COLORS.length],plain:`${v.title} · 播放 ${pkNum(v.plays)} · 成交 ${pkNum(v.orders)} 单 · ${ttPct1(v.plays?v.orders/v.plays:0)}`})),ttMoney,8)
  return head+`<div class="ttOvMinis n4">${minis}</div>`+ttTools(pkChips(TT,'vs',[['','全部'],['已发布','已发布'],['审核中','审核中'],['发布失败','发布失败'],['草稿','草稿']],s.f.vs)+pkSearch(TT,'搜索视频标题 / ID')+pkBtn(TT,'clearF','清空筛选'))+
   pkCard(`短视频成交 TOP 8 <small class="ttOvSub">当前筛选结果 · 内容库累计 · 悬停看播放 / 成交 / 转化率</small>`,topBar)+
   pkCard('',pkTable(['标题','店铺','播放','点赞','成交','订单','播放→成交率','状态'],pg.rows.map(v=>[`<b>${esc(v.title)}</b><small class="pkSub">${esc(v.id)} · ${esc(v.date)}</small>`,ttShopCell(v.shop),pkNum(v.plays),pkNum(v.likes),ttMoney(v.gmv),pkNum(v.orders),ttPct1(v.plays?v.orders/v.plays:0),pkBadge(v.status)]),'该筛选下暂无视频')+pkPager(TT,pg)+
   '<p class="hintTxt">仅「已发布」视频有播放 / 成交数据；草稿 / 审核中 / 发布失败的需要在「内容运营 · 视频管理」处理。搜索框为全页共享（切页签后如无结果可点「清空筛选」）。</p>')
 }
 if(tab==='直播'){
  const lOn=lives.filter(l=>l.status==='直播中').length,lPre=lives.filter(l=>l.status==='预告').length,lEnd=lives.filter(l=>l.status==='已结束').length
  const nLive=lives.length||1
  const minis=[{ico:'Zap',color:TT_C.violet,label:'直播场次',value:lives.length+' 场',sub:`直播中 ${lOn} · 预告 ${lPre} · 已结束 ${lEnd}`},{ico:'Users',color:TT_C.cyan,label:'累计观看',value:pkNum(ct.viewers),sub:`场均 ${pkNum(ct.viewers/nLive)} · 点赞 ${pkNum(ct.lLikes)}`},{ico:'ShoppingBag',color:TT_C.pink,label:'直播成交',value:ttMoney(ct.lGmv),sub:`成交 ${pkNum(ct.lOrders)} 单 · 场均 ${ttMoney(ct.lGmv/nLive)}`},{ico:'Search',color:TT_C.green,label:'观看 → 成交率',value:ttPct1(ct.viewers?ct.lOrders/ct.viewers:0),sub:'成交订单 ÷ 观看人次（场均口径）'}].map(ttOvMini).join('')
  let list=lives.slice().sort((a,b)=>b.gmv-a.gmv)
  if(s.f.ls)list=list.filter(l=>l.status===s.f.ls)
  const q=(s.q||'').trim().toLowerCase();if(q)list=list.filter(l=>(l.title+l.id).toLowerCase().includes(q))
  const pg=pkPaged(TT,list)
  const topBar=adHBar(list.map((l,i)=>({label:`${esc(l.title)} <small class="ttOvSub">${esc(ttShop(l.shop).short)}</small>`,value:l.gmv,color:AD_COLORS[i%AD_COLORS.length],plain:`${l.title} · 观看 ${pkNum(l.viewers)} · 成交 ${pkNum(l.orders)} 单 · ${ttPct1(l.viewers?l.orders/l.viewers:0)}`})),ttMoney,8)
  return head+`<div class="ttOvMinis n4">${minis}</div>`+ttTools(pkChips(TT,'ls',[['','全部'],['直播中','直播中'],['预告','预告'],['已结束','已结束']],s.f.ls)+pkSearch(TT,'搜索直播标题 / ID')+pkBtn(TT,'clearF','清空筛选'))+
   pkCard(`直播成交 TOP 8 <small class="ttOvSub">当前筛选结果 · 内容库累计 · 悬停看观看 / 成交 / 转化率</small>`,topBar)+
   pkCard('',pkTable(['场次','店铺','开播时间','观看','峰值在线','成交','订单','状态'],pg.rows.map(l=>[`<b>${esc(l.title)}</b><small class="pkSub">${esc(l.id)}</small>`,ttShopCell(l.shop),esc(l.start),pkNum(l.viewers),pkNum(l.peak),ttMoney(l.gmv),pkNum(l.orders),pkBadge(l.status)]),'该筛选下暂无直播')+pkPager(TT,pg)+
   '<p class="hintTxt">「预告」场次尚未开播，观看 / 成交为 0，按开播时间排在列表下方；按成交金额降序。</p>')
 }
 if(tab==='内容趋势'){
  const days=pkDays(14)
  const rows0=days.map(d=>{
   const os=tiktokDb.orders.filter(o=>sc.has(o.shop)&&o.date===d&&o.status!=='已取消'),g=pkSum(os,o=>o.amount)
   const vg=pkSum(os.filter(o=>o.channel==='短视频'),o=>o.amount),lg=pkSum(os.filter(o=>o.channel==='直播'),o=>o.amount)
   return {d,g,vg,lg,share:g?(vg+lg)/g:0,vids:vids.filter(v=>v.date===d&&v.status==='已发布').length}
  })
  const gAll=pkSum(rows0,r=>r.g),vAll=pkSum(rows0,r=>r.vg),lAll=pkSum(rows0,r=>r.lg),shareAll=gAll?(vAll+lAll)/gAll:0
  const vNew=pkSum(rows0,r=>r.vids)
  const chart=adChart({w:1080,height:290,aria:'近 14 天内容成交趋势',gid:'ttct',yFmt:ttMoney,y2Fmt:v=>ttPct1(v),labels:rows0.map(r=>r.d.slice(3)),series:[
   {name:'短视频成交',values:rows0.map(r=>r.vg),type:'bar',color:'#fe2c55',fmt:ttMoney},
   {name:'直播成交',values:rows0.map(r=>r.lg),type:'bar',color:'#7a5af8',fmt:ttMoney},
   {name:'内容成交占比',values:rows0.map(r=>r.share),type:'line',axis:'right',color:TT_C.cyan,fmt:v=>ttPct1(v)}
  ]})
  const minis=[{ico:'Clapperboard',color:TT_C.pink,label:'近 14 天内容成交占比',value:ttPct1(shareAll),sub:`内容成交 ${ttMoney(vAll+lAll)} ÷ 全店成交 ${ttMoney(gAll)}`},{ico:'ShoppingBag',color:TT_C.pink,label:'短视频成交',value:ttMoney(vAll),sub:`占内容成交 ${ttPct1(vAll+lAll?vAll/(vAll+lAll):0)}`},{ico:'Zap',color:TT_C.violet,label:'直播成交',value:ttMoney(lAll),sub:`占内容成交 ${ttPct1(vAll+lAll?lAll/(vAll+lAll):0)}`},{ico:'CalendarDays',color:TT_C.cyan,label:'近 14 天发布视频',value:vNew+' 条',sub:`日均 ${(vNew/14).toFixed(1)} 条 · 内容库共 ${vids.length} 条`}].map(ttOvMini).join('')
  const pg=pkPaged(TT,rows0.slice().reverse())
  return head+`<div class="ttOvMinis n4">${minis}</div>`+pkCard('近 14 天内容成交趋势 <small class="ttOvSub">柱 = 当日短视频 / 直播成交（订单 channel），线 = 内容成交占比（右轴，%）· 悬停看每日明细</small>',chart)+
   pkCard('',pkTable(['日期','短视频成交','直播成交','内容成交','内容占比','发布视频'],pg.rows.map(r=>[esc(r.d),ttMoney(r.vg),ttMoney(r.lg),ttMoney(r.vg+r.lg),ttPct1(r.share),r.vids+' 条']),'暂无趋势数据')+pkPager(TT,pg)+
   '<p class="hintTxt">内容成交 = 订单来源为「短视频 / 直播」的有效订单（与经营看板渠道构成同源）；占比随全店成交波动，「发布视频」按短视频发布日期统计已发布状态。内容趋势恒为近 14 天，不随其它页签筛选变化。</p>')
 }
 if(tab==='达人带货'){
  const inv=ttInScopeList(tiktokDb.invites)
  const minis=[{ico:'Handshake',color:TT_C.green,label:'合作中达人',value:ct.active+' 位',sub:`已邀约 ${creators.filter(c=>c.status==='已邀约').length} · 可邀约 ${creators.filter(c=>c.status==='可邀约').length}`},{ico:'Users',color:TT_C.cyan,label:'达人带货 GMV',value:ttMoney(ct.cGmv),sub:'达人佣金结算口径'},{ico:'ShoppingBag',color:TT_C.pink,label:'带货订单',value:pkNum(pkSum(creators,c=>c.orders)),sub:'Σ 达人近 30 天带货订单'},{ico:'MousePointerClick',color:TT_C.amber,label:'平均佣金率',value:ttPct1(creators.length?pkSum(creators,c=>c.commission)/(creators.length*100):0),sub:`邀约 ${inv.length} 条`}].map(ttOvMini).join('')
  const tiers=[...new Set(creators.map(c=>c.tier).filter(Boolean))]
  let list=creators.slice().sort((a,b)=>b.lastGmv-a.lastGmv)
  if(s.f.cs)list=list.filter(c=>c.status===s.f.cs)
  if(s.f.ctier)list=list.filter(c=>c.tier===s.f.ctier)
  const q=(s.q||'').trim().toLowerCase();if(q)list=list.filter(c=>(c.name+c.handle+c.cat).toLowerCase().includes(q))
  const pg=pkPaged(TT,list)
  // 达人分层（头部 / 腰部）与类目分布（达人近 30 天带货样本值，千美元 → USD）
  const tMap={};creators.forEach(c=>{const k=c.tier||'未分层';const m=tMap[k]||(tMap[k]={n:0,gmv:0,orders:0,rate:0});m.n++;m.gmv+=c.lastGmv*1000;m.orders+=c.orders;m.rate+=c.commission})
  const tRows=Object.entries(tMap).map(([k,m])=>({k,...m})).sort((a,b)=>b.gmv-a.gmv),tMax=Math.max(1,...tRows.map(x=>x.gmv)),tTot=pkSum(tRows,x=>x.gmv)||1
  const catMap={};creators.forEach(c=>{const m=catMap[c.cat]||(catMap[c.cat]={n:0,gmv:0,orders:0});m.n++;m.gmv+=c.lastGmv*1000;m.orders+=c.orders})
  const catRows=Object.entries(catMap).map(([k,m])=>({k,...m})).sort((a,b)=>b.gmv-a.gmv),cMax=Math.max(1,...catRows.map(x=>x.gmv))
  const topBar=adHBar(list.map((c,i)=>({label:`${esc(c.name)} <small class="ttOvSub">${esc(c.cat)} · ${c.tier||'—'}</small>`,value:c.lastGmv*1000,color:AD_COLORS[i%AD_COLORS.length],plain:`${c.name} · 近 30 天带货 ${ttMoney(c.lastGmv*1000)} · 订单 ${pkNum(c.orders)} · 佣金率 ${c.commission}%`})),ttMoney,8)
  return head+`<div class="ttOvMinis n4">${minis}</div>`+ttTools(pkChips(TT,'cs',[['','全部'],['合作中','合作中'],['已邀约','已邀约'],['可邀约','可邀约']],s.f.cs)+pkChips(TT,'ctier',[['','全部层级'],...tiers.map(t=>[t,t])],s.f.ctier)+pkSearch(TT,'搜索达人名 / 类目')+pkBtn(TT,'clearF','清空筛选'))+
   pkCard(`达人近 30 天带货 TOP 8 <small class="ttOvSub">当前筛选结果 · 达人样本值（千美元换算 USD）· 悬停看带货 / 订单 / 佣金率</small>`,topBar)+
   pkCard('',pkTable(['达人','类目','粉丝','近 30 天带货','订单','佣金率','合作状态'],pg.rows.map(c=>[`<b>${esc(c.name)}</b><small class="pkSub">${esc(c.handle)} · ${c.tier||'—'}</small>`,esc(c.cat),esc(c.fans),ttMoney(c.lastGmv*1000),pkNum(c.orders),c.commission+'%',pkBadge(c.status)]),'该筛选下暂无达人')+pkPager(TT,pg)+`<div class="ttOvRow"><article class="card"><div class="between"><h3><i class="ttOvH" style="--c:${TT_C.green}">${icon('Users',15)}</i>达人分层 <small>头部 / 腰部 · 达人近 30 天带货（样本值）</small></h3></div>${pkTable(['层级','达人数','近 30 天带货','GMV 占比'],tRows.map(x=>[`<b>${esc(x.k)}</b>`,`${x.n}<small class="pkSub">订单 ${pkNum(x.orders)}</small>`,ttMoney(x.gmv),`<div class="pkBarWrap">${pkBar(x.gmv,tMax)}</div>${ttPct1(x.gmv/tTot)}`]),'暂无达人')}</article><article class="card"><div class="between"><h3><i class="ttOvH" style="--c:${TT_C.violet}">${icon('Layers',15)}</i>达人类目分布 <small>按达人主营类目汇总近 30 天带货</small></h3></div>${pkTable(['类目','达人数','近 30 天带货','GMV 占比'],catRows.map(x=>[`<b>${esc(x.k)}</b>`,x.n,ttMoney(x.gmv),`<div class="pkBarWrap">${pkBar(x.gmv,cMax)}</div>${ttPct1(x.gmv/tTot)}`]),'暂无类目数据')}</article></div>`+
   '<p class="hintTxt">近 30 天带货 = 达人样本值（千美元换算 USD）；层级（头部 / 腰部）来自达人档案 tier，合作状态（合作中 / 已邀约 / 可邀约）由邀约记录派生，达人库为平台级全量（不随店铺范围变化）；邀约与样品明细见「达人联盟」模块。</p>')
 }
 const wait=cs.filter(x=>x.status==='待结算'),done=cs.filter(x=>x.status==='已结算'),bad=cs.filter(x=>x.status==='异常')
 const minis=[{ico:'CircleDollarSign',color:TT_C.amber,label:'佣金合计',value:ttMoney(ct.cAmt),sub:`${cs.length} 条结算记录`},{ico:'Clock',color:TT_C.cyan,label:'待结算',value:ttMoney(pkSum(wait,x=>x.amount)),sub:`${wait.length} 条`},{ico:'ShieldCheck',color:TT_C.green,label:'已结算',value:ttMoney(pkSum(done,x=>x.amount)),sub:`${done.length} 条`},{ico:'TriangleAlert',color:TT_C.red,label:'异常',value:ttMoney(pkSum(bad,x=>x.amount)),sub:`${bad.length} 条 · 待复核`,hot:bad.length>0}].map(ttOvMini).join('')
  let list=cs.slice().sort((a,b)=>a.date<b.date?1:-1)
  if(s.f.cst)list=list.filter(x=>x.status===s.f.cst)
  const q=(s.q||'').trim().toLowerCase();if(q)list=list.filter(x=>(x.id+x.creator).toLowerCase().includes(q))
  const pg=pkPaged(TT,list)
  const cBar=adHBar([{label:`<b>待结算</b>`,value:pkSum(wait,x=>x.amount),color:TT_C.cyan,plain:`待结算 · ${wait.length} 条 · ${ttMoney(pkSum(wait,x=>x.amount))}`},{label:`<b>已结算</b>`,value:pkSum(done,x=>x.amount),color:TT_C.green,plain:`已结算 · ${done.length} 条 · ${ttMoney(pkSum(done,x=>x.amount))}`},{label:`<b>异常</b>`,value:pkSum(bad,x=>x.amount),color:TT_C.red,plain:`异常 · ${bad.length} 条 · ${ttMoney(pkSum(bad,x=>x.amount))}`}],ttMoney,3)
  return head+`<div class="ttOvMinis n4">${minis}</div>`+ttTools(pkChips(TT,'cst',[['','全部'],['待结算','待结算'],['已结算','已结算'],['异常','异常']],s.f.cst)+pkSearch(TT,'搜索结算 ID / 达人')+pkBtn(TT,'clearF','清空筛选'))+
   pkCard(`佣金状态构成 <small class="ttOvSub">当前范围全部达人结算 · 按佣金金额对比 · 悬停看条数与金额</small>`,cBar)+
   pkCard('',pkTable(['结算 ID','达人','店铺','带货 GMV','佣金率','佣金','日期','状态'],pg.rows.map(x=>[esc(x.id),esc(x.creator),ttShopCell(x.shop),ttMoney(x.gmv),x.rate+'%',ttMoney(x.amount),esc(x.date),pkBadge(x.status)]),'该筛选下暂无佣金记录')+pkPager(TT,pg)+
   '<p class="hintTxt">佣金 = 带货 GMV × 佣金率（达人联盟结算同源）；「异常」记录需在「达人联盟 / 达人结算」重新核对。</p>')
}
// —— 经营诊断 ——
function ttDashDiag(sc){
 const s=ttS(),diag=ttDiagnostics(sc),keys=['商品','订单履约','内容','广告','财务']
 const tab=keys.includes(s.tab)?s.tab:'商品'
 const all=keys.reduce((n,k)=>n+diag[k].length,0),bad=keys.reduce((n,k)=>n+diag[k].filter(x=>x.level==='bad').length,0)
 const lv=s.f.lv||'',q=(s.q||'').trim().toLowerCase()
 const pick=list=>list.filter(x=>(!lv||x.level===lv)&&(!q||(x.title+x.obj+x.reason).toLowerCase().includes(q))).sort((a,b)=>(a.level==='bad'?0:1)-(b.level==='bad'?0:1))
 const list=pick(diag[tab]||[]),pg=pkPaged(TT,list)
 const hitKeys=keys.filter(k=>diag[k].length>0)
 const passKeys=keys.filter(k=>!diag[k].length)
 return title('经营诊断','五类异常由各模块数据同源派生（商品 / 订单履约 / 内容 / 广告 / 财务）· 按店铺分布 + 类别 / 级别图表 + 明细清单，点击处理跳转对应页面')+
  `<div class="ttOvKpis n4">${[
   {ico:'TriangleAlert',color:TT_C.red,label:'异常总数',value:pkNum(all)+' 条',sub:`涉及 ${hitKeys.length} / 5 类模块`},
   {ico:'Clock',color:TT_C.red,label:'高优先级',value:pkNum(bad)+' 条',sub:'缺货 / 发布失败 / 超时未发 / 广告低效',hot:bad>0},
   {ico:'Inbox',color:TT_C.amber,label:'中优先级',value:pkNum(all-bad)+' 条',sub:'待处理 / 待核销 / 审核中'},
   {ico:'CircleCheck',color:TT_C.green,label:'巡检通过',value:passKeys.length+' / 5 类',sub:passKeys.length?passKeys.join(' / ')+' 无异常':'各类均有异常'}
  ].map(ttOvKpi).join('')}</div>`+
  (()=>{const shops=ttScoped();if(shops.length<2)return '';const idShop={};
   ['products','tasks','orders','returns','videos','lives','vcomments','campaigns','adMaterials','settles','recon','cSettles'].forEach(k=>(tiktokDb[k]||[]).forEach(x=>{if(x&&x.id!==undefined)idShop[x.id]=x.shop}));
   const items=keys.flatMap(k=>diag[k]);
   const rows=shops.map(sh=>{const l=items.filter(x=>idShop[x.obj]===sh.i);return {sh,n:l.length,b:l.filter(x=>x.level==='bad').length}}).sort((a,b)=>b.n-a.n);
   return `<article class="card"><div class="between"><h3><i class="ttOvH" style="--c:${TT_C.red}">${icon('Store',15)}</i>异常 · 按店铺分布 <small>当前范围 ${shops.length} 家店铺 · 按异常数降序 · 在顶部店铺范围可切换到单店查看</small></h3></div><div class="ttOvAlertList">${rows.map(r=>`<div class="ttOvAlert"><i class="ttOvAlertIco">${icon('Store',14)}</i><div><b>${esc(r.sh.short)}</b><small>高优先级 ${r.b} 条 · 中优先级 ${r.n-r.b} 条 · 共 ${r.n} 条</small></div><em class="ttOvAlertN">${r.n}</em></div>`).join('')}</div><p class="hintTxt">按异常对象所属店铺归类，各店相加 = 上方异常总数 ${all} 条（同源 ttDiagnostics）；用于判断问题集中在哪家店。财务类对账 / 结算差异按所属店铺归入。</p></article>`})()+
  (all?`<div class="ttOvRow"><article class="card"><div class="between"><h3><i class="ttOvH" style="--c:${TT_C.pink}">${icon('ChartNoAxesCombined',15)}</i>异常 · 按类别分布 <small>当前范围 ${all} 条 · 悬停看高 / 中拆分</small></h3></div>${adHBar(keys.map(k=>({label:`<b>${k}</b>`,value:diag[k].length,color:diag[k].some(x=>x.level==='bad')?TT_C.red:TT_C.amber,plain:`${k} · 共 ${diag[k].length} 条（高 ${diag[k].filter(x=>x.level==='bad').length} / 中 ${diag[k].filter(x=>x.level==='warn').length}）`})),v=>pkNum(v)+' 条',5)}</article><article class="card"><div class="between"><h3><i class="ttOvH" style="--c:${TT_C.red}">${icon('TriangleAlert',15)}</i>异常 · 按级别构成 <small>高 / 中优先级占比</small></h3></div>${ttOvDonut([{name:'高优先级',value:bad,color:TT_C.red},{name:'中优先级',value:all-bad,color:TT_C.amber}],pkNum(all)+' 条','异常总数',v=>pkNum(v)+' 条')}<p class="hintTxt">高优先级 = 缺货 / 发布失败 / 超时未发 / 广告低效；中优先级 = 待处理 / 待核销 / 审核中；下方类别页签可查看明细。</p></article></div>`:'')+
  ttTabs(keys.map(k=>[k,k,diag[k].length]),tab)+
  ttTools(pkChips(TT,'lv',[['','全部'],['bad','高优先级'],['warn','中优先级']],lv)+pkSearch(TT,'搜索对象 / 问题')+pkBtn(TT,'clearF','清空筛选'))+
  pkCard('',pkTable(['级别','对象','问题','操作'],pg.rows.map(x=>[pkTag(x.level==='bad'?'高':'中',x.level==='bad'?'bad':'warn'),`<b>${esc(x.title)}</b><small class="pkSub">${esc(x.obj)}</small>`,esc(x.reason),`<span class="ttOps">${link(x.to,'去处理','text')}</span>`]),q||lv?'该筛选下暂无异常':'该类暂无异常')+pkPager(TT,pg))+
  (passKeys.length?`<div class="ttOvAlertList ttOvPass">${passKeys.map(k=>`<div class="ttOvAlert ok"><i class="ttOvAlertIco">${icon('CircleCheck',14)}</i><div><b>${k} · 巡检通过</b><small>当前范围未发现该类异常</small></div></div>`).join('')}</div>`:'')+
  '<p class="hintTxt">诊断规则（演示阈值）：商品审核中 / 库存 &lt; 20 件 / 发布失败；待发货超 48 小时 / 已发货无轨迹 / 退货待处理；视频发布失败 / 直播数据异常 / 视频评论待回复；广告 ROAS &lt; 1.5 / 素材审核拒绝或审核中；结算差异 / 对账待核销 / 达人佣金异常。列表默认高优先级在前；搜索框为全页共享，切页签后如无结果可点「清空筛选」。</p>'
}
