// Ozon · 营销活动（第 86 轮 UI 重设计，第 88 轮对齐 Shopee：批量策略改为「平台活动」页内第 5 个 tab，不再单独占菜单）
// 平台活动 / 我的促销 / 促销码 三个菜单页；批量策略（Tengo 自研）挂在平台活动页内
// 版式与在线商品同套：dxHead 标题行（无 KPI 大卡）→ dxPills 子页签 → ozOlBar 工具栏 → ozOlCard + ozOlTable → 行内 1 主按钮 + 1 次按钮 + 「⋯」更多
const OZ_MECHS=['折扣','订单总额折扣','促销码','多级满额','免息分期']
const OZ_MECH_API={'折扣':'/v1/seller-actions/create/discount','订单总额折扣':'/v1/seller-actions/create/discount-with-condition','促销码':'/v1/seller-actions/create/voucher','多级满额':'/v1/seller-actions/create/multi-level-discount','免息分期':'/v1/seller-actions/create/installment'}
const OZ_MECH_DESC={'折扣':'单品直接降价，如全场 9 折','订单总额折扣':'订单满额后按比例减','促销码':'买家输入促销码享折扣或立减','多级满额':'2–4 级阶梯，满得越多减得越多','免息分期':'指定期数免息，降低下单门槛'}
// 日期一律按「当年第几天」算，跨月 / 跨年（12 月 → 1 月）比较与天数才准确
const ozDD=s=>{const [m,d]=String(s||'01-01').split('-').map(Number),M=[31,28,31,30,31,30,31,31,30,31,30,31];let n=d||1;for(let i=0;i<(m||1)-1&&i<12;i++)n+=M[i];return n}
const OZ_TODAY=ozDD('12-16') // 演示基准日 12-16
const ozSpan=(f,t)=>{let a=ozDD(f),b=ozDD(t);if(b<a)b+=365;return [a,b]}
const ozDateOverlap=(f1,t1,f2,t2)=>{const [a1,b1]=ozSpan(f1,t1),[a2,b2]=ozSpan(f2,t2);return a1<=b2&&a2<=b1}
const ozDaysTxt=(from,to)=>{const [a,b]=ozSpan(from,to);if(a>OZ_TODAY)return '还有 '+(a-OZ_TODAY)+' 天';if(b<OZ_TODAY)return '已结束 '+(OZ_TODAY-b)+' 天';return '剩 '+(b-OZ_TODAY)+' 天'}
// 跨年促销（12-20 ~ 01-20）要标出「次年」，否则日期像倒着写
const ozRangeTxt=(f,t)=>`${esc(f)} ~ ${esc(t)}${ozDD(t)<ozDD(f)?'<span class="ozNextYr">次年</span>':''}`
const OZ_PROMO_MAX_DAYS=180 // 我的促销最长 6 个月（约 180 天，Ozon 卖家促销时限）
const OZ_CITIES=['莫斯科','圣彼得堡','新西伯利亚','叶卡捷琳堡','下诺夫哥罗德','喀山','车里雅宾斯克','萨马拉','鄂木斯克','罗斯托夫','乌法','克拉斯诺亚尔斯克']
const ozStatusByDate=(from,to)=>{const [a,b]=ozSpan(from,to);if(a>OZ_TODAY)return '待开始';if(b<OZ_TODAY)return '已结束';return '进行中'}
const ozStockOf=p=>Object.values(p.stocks||{}).reduce((a,v)=>a+(+v||0),0)
const ozProdsOf=si=>ozDb.products.filter(p=>p.shop===si&&p.audit==='已上架')

// —— 通用版式小件（对齐在线商品 ozOl 系列）——
const ozMkHead=(h,sub,right='')=>`<div class="dxHead"><div class="dxHeadL"><h1>${h}</h1><span class="dxSub">${sub}</span></div>${right?`<div class="dxHeadR">${right}</div>`:''}</div>`
const ozMkTab=(v,label,n,cur,warn)=>`<button type="button" data-act="ozFilter" data-f="ozMkTab" data-key="${esc(v)}" class="${cur===v?'on':''}${warn?' warn':''}"><i class="dot"></i>${label} <b>${n}</b></button>`
const ozMkMoreBtn=key=>`<button type="button" class="ozOlMoreBtn" data-act="ozMkMore" data-key="${esc(key)}" title="更多操作" aria-label="更多操作">⋯</button>`
const ozMkP=(label,act,key,kind)=>`<button type="button" class="ozOlEdit" data-act="${act}" data-key="${esc(key)}"${kind?` data-kind="${kind}"`:''}>${label}</button>`
const ozMkQ=(label,act,key,kind,extra='')=>`<button type="button" class="ozOlQuick" data-act="${act}" data-key="${esc(key)}"${kind?` data-kind="${kind}"`:''}${extra}>${label}</button>`

// —— 第 107 轮：Ozon 营销活动版式整套对齐 Shopee 营销页 UI 2.0（信息条 → 带占比的统计卡 → 统一筛选条 → 四段式卡片 → 分页）——
const ozM2Info=(tag,scene,details)=>`<div class="ozM2Info"><span class="ozM2ApiTag">${tag}</span><span class="ozM2Scene"><b>说明</b>${scene}</span>${details?`<details class="ozM2Details"><summary>接口与口径</summary><div class="ozM2DetailBody">${details}</div></details>`:''}</div>`
const ozM2StCls=s=>s==='进行中'?'on':(s==='待开始'||s==='即将开始')?'info':s==='已暂停'?'warn':'off'
// 统计卡：色条 + 状态点 + 占比 % + 占比条 + 副文案；传 stateKey 时可点击按状态筛选，再点取消
function ozM2Stats(items,stateKey){
 const tot=items.reduce((n,x)=>n+(typeof x[1]==='number'?x[1]:0),0)
 return `<div class="ozM2Stats">${items.map(([k,v,c,sub,fv])=>{
  const w=tot>0&&typeof v==='number'?Math.round(v/tot*100):0,on=!!stateKey&&(state[stateKey]||'')===(fv||'')
  const inner=`<span class="ozM2StatTop"><i class="ozM2Dot"></i><small>${esc(k)}</small><em>${w}%</em></span><b>${ozNum(v)}</b><span class="ozM2StatBar"><i style="width:${w}%"></i></span>${sub?`<span class="ozM2StatSub">${sub}</span>`:''}`
  return stateKey?`<button type="button" class="ozM2Stat ${c||''}${on?' active':''}" data-act="ozFilter" data-f="${stateKey}" data-key="${esc(fv||'')}" aria-pressed="${on}">${inner}</button>`:`<div class="ozM2Stat ${c||''}">${inner}</div>`
 }).join('')}</div>`
}
const ozM2Sel=(f,label,cur,opts)=>`<label class="ozM2Sel${cur?' on':''}"><span>${label}</span><select data-ozsortf="${f}" aria-label="${label}">${opts.map(([v,l])=>`<option value="${v}" ${cur===v?'selected':''}>${l}</option>`).join('')}</select><i>▾</i></label>`
const ozM2Search=ph=>`<input class="q" data-ozq value="${esc(state.ozQ||'')}" placeholder="${ph}" aria-label="${ph}">`
const ozM2Bar=(from,to,status)=>{const [a,b]=ozSpan(from,to),p=b>a?Math.round((Math.min(Math.max(OZ_TODAY,a),b)-a)/(b-a)*100):100;return `<div class="ozM2Bar"><i class="${ozM2StCls(status)}" style="width:${Math.max(0,Math.min(100,p))}%"></i></div>`}
const ozM2Time=(from,to,status)=>`<div class="ozM2Time"><span>${ozRangeTxt(from,to)}</span><em>${ozDaysTxt(from,to)}</em>${ozM2Bar(from,to,status)}</div>`
function ozM2Toolbar(o){
 return `<div class="ozM2Toolbar"><span class="ozM2FilterTag">筛选</span>${o.filters||''}${ozM2Search(o.ph)}${o.clear?`<button type="button" class="ozM2Clear" data-act="ozMkClear">✕ 清空筛选</button>`:''}${o.scope?`<span class="ozM2Scope">${o.scope}</span>`:''}<small class="ozM2Show">${o.show}</small></div>`
}
const ozM2Pager=r=>`<div class="ozM2Pager"><small>共 ${r.total} 条 · 每页 ${r.size} 条 · 第 ${r.pg} / ${r.pages} 页</small><button type="button" class="ozM2Pg" data-act="ozPg" data-key="${r.pg-1}" ${r.pg<=1?'disabled':''}>上一页</button><button type="button" class="ozM2Pg" data-act="ozPg" data-key="${r.pg+1}" ${r.pg>=r.pages?'disabled':''}>下一页</button></div>`
const ozM2Empty=(title,tip,act='')=>`<div class="ozM2Empty"><b>${title}</b><p>${tip}</p>${act}</div>`
const ozM2Op=(label,act,key,opt={})=>`<button type="button" class="ozM2Op${opt.danger?' danger':''}" data-act="${act}" data-key="${esc(key)}"${opt.kind?` data-kind="${opt.kind}"`:''}>${label}</button>`
const ozM2More=key=>`<button type="button" class="ozM2Op" data-act="ozMkMore" data-key="${esc(key)}" title="更多操作" aria-label="更多操作">⋯</button>`

function ozMarketingPage(name){
 const shops=ozScoped()
 if(!shops.length)return title('Ozon · '+name,'当前范围无已授权店铺')+empty('请调整顶部范围')
 if(name==='营销总览')return ozMktOverview()
 if(name==='我的促销')return ozPromoPage()
 if(name==='促销码')return ozCodePage()
 return ozActionPage()
}

// ================= 营销概览（营销结果 → 店铺 BI → 节奏与待办 → 结构分析 → 快捷新建） =================
const OZ_MD_LEN=[31,28,31,30,31,30,31,31,30,31,30,31]
const ozMdOfDay=n=>{n=((Math.round(n)-1)%365+365)%365+1;let m=0;while(n>OZ_MD_LEN[m]){n-=OZ_MD_LEN[m];m++}return String(m+1).padStart(2,'0')+'-'+String(n).padStart(2,'0')}
// 距结束还有几天（结束日期早于开始日期时按跨年处理）
const ozEndLeft=(from,to)=>{let b=ozDD(to);if(b<ozDD(from))b+=365;return b-OZ_TODAY}
const ozMvGo=(go,key)=>key?`data-act="ozMkGo" data-key="${esc(key)}" data-go="${go}"`:`data-go="${go}"`
const ozMvCell=(label,val,sub,go,key)=>`<button type="button" class="ozOvCell" ${ozMvGo(go,key)} title="点击查看"><small>${esc(label)}</small><strong>${val}</strong><em>${esc(sub)}</em></button>`
const ozMvBlk=(ic,name,note,cells)=>`<article class="card ozOvBlk"><h3 class="ozOvBlkH"><span><i>${icon(ic,15)}</i>${esc(name)}</span><small>${esc(note)}</small></h3><div class="ozOvCells">${cells.join('')}</div></article>`
function ozMktOverview(){
 const shops=ozScoped()
 const promos=ozDb.promos.filter(p=>ozInScope(p.shop))
 const acts=ozDb.actions
 const codes=ozCodeRows()
 const dtAll=(ozDb.discountTasks||[]).filter(t=>ozInScope(t.shop))
 const sts=ozDb.strategies.filter(x=>ozInScope(x.shop))
 const pCnt=s=>promos.filter(p=>p.status===s).length
 const aCnt=s=>acts.filter(a=>a.status===s).length
 const actsOn=acts.filter(a=>a.status==='进行中')
 const joinedOn=actsOn.reduce((n,a)=>n+ozScopedMembers(a).length,0)
 const autoTotal=acts.reduce((n,a)=>n+ozScopedAuto(a).length,0)
 const dtPend=dtAll.filter(t=>t.status==='待处理').length
 const codeOn=codes.filter(x=>ozCodeOwner(x).status==='进行中').length
 const used=codes.reduce((n,x)=>n+(x.c.used||0),0)
 const gmv=promos.reduce((n,p)=>n+((p.stats||{}).gmv||0),0)
 const orders=promos.reduce((n,p)=>n+((p.stats||{}).orders||0),0)
 const buyers=promos.reduce((n,p)=>n+((p.stats||{}).buyers||0),0)
 const goodsCnt=new Set(promos.flatMap(p=>p.items||[])).size
 const stRun=sts.filter(x=>ozStSt(x)==='运行中').length,stPause=sts.filter(x=>ozStSt(x)==='已暂停').length
 const endSoon=promos.filter(p=>p.status==='进行中'&&(()=>{const d=ozEndLeft(p.from,p.to);return d>=0&&d<=3})())
 const actEndSoon=acts.filter(a=>a.status==='进行中'&&(()=>{const d=ozEndLeft(a.from,a.to);return d>=0&&d<=7})())
 const paused=promos.filter(p=>p.status==='已暂停')
 // 1) 分组 KPI：促销结果 / 进行中 / 待处理与自动化（3 组 × 4 格，任何宽度都不会落单）
 const kpis=`<div class="ozOvKpis">
 ${ozMvBlk('TrendingUp','促销结果',`统计范围 ${shops.length} 家店 · 我的促销累计`,[
  ozMvCell('促销带动成交',ozMoney(gmv),`我的促销累计 · ${ozNum(orders)} 单`,'ozon/营销活动/我的促销'),
  ozMvCell('促销订单',ozNum(orders),`客单价 ${ozMoney(orders?gmv/orders:0)}`,'ozon/营销活动/我的促销'),
  ozMvCell('参与买家',ozNum(buyers),'促销成交买家数（汇总）','ozon/营销活动/我的促销'),
  ozMvCell('覆盖商品',ozNum(goodsCnt),'促销覆盖 offer 去重数','ozon/营销活动/我的促销')])}
 ${ozMvBlk('TicketPercent','进行中',`生效中 · 我的促销共 ${promos.length} 个`,[
  ozMvCell('进行中促销',ozNum(pCnt('进行中')),`待开始 ${pCnt('待开始')} · 已暂停 ${pCnt('已暂停')}`,'ozon/营销活动/我的促销'),
  ozMvCell('进行中平台活动',ozNum(aCnt('进行中')),`即将开始 ${aCnt('即将开始')} · 已结束 ${aCnt('已结束')}`,'ozon/营销活动/平台活动'),
  ozMvCell('已加入活动商品',ozNum(joinedOn),`自动加入清单 ${autoTotal} 个`,'ozon/营销活动/平台活动'),
  ozMvCell('生效中促销码',ozNum(codeOn),`共 ${codes.length} 张 · 累计核销 ${ozNum(used)} 次`,'ozon/营销活动/促销码')])}
 ${ozMvBlk('Zap','待处理与自动化','需要卖家处理或可自动跑',[
  ozMvCell('待处理折扣申请',ozNum(dtPend),dtPend?'待同意 / 拒绝后价生效':'当前没有待处理申请','ozon/营销活动/平台活动','折扣申请'),
  ozMvCell('3 天内结束的促销',ozNum(endSoon.length),endSoon.length?'结束后不可延长':'近期没有到期的促销','ozon/营销活动/我的促销'),
  ozMvCell('已暂停的促销',ozNum(paused.length),'暂停期间不生效 · 可恢复','ozon/营销活动/我的促销'),
  ozMvCell('运行中批量策略',ozNum(stRun),`已暂停 ${stPause} · 共 ${sts.length} 条`,'ozon/营销活动/平台活动','批量策略')])}
 </div>`
 // 2) 全部店铺营销 BI 板：按促销成交排序 + 占比条 + 合计行；每页 5 家分页（店铺多了也不堆长表）；单店范围不给合计
 const shopStat=s=>{
  const ps=promos.filter(p=>p.shop===s.i)
  const g=ps.reduce((n,p)=>n+((p.stats||{}).gmv||0),0),o=ps.reduce((n,p)=>n+((p.stats||{}).orders||0),0),b=ps.reduce((n,p)=>n+((p.stats||{}).buyers||0),0)
  const actN=actsOn.filter(a=>ozScopedMembers(a).some(m=>m.shop===s.i)).length
  const joined=actsOn.reduce((n,a)=>n+ozScopedMembers(a).filter(m=>m.shop===s.i).length,0)
  const auto=actsOn.reduce((n,a)=>n+ozScopedAuto(a).filter(m=>m.shop===s.i).length,0)
  const sc=codes.filter(x=>x.src==='seller'&&x.p.shop===s.i&&x.p.status==='进行中')
  return {s,gmv:g,orders:o,buyers:b,on:ps.filter(p=>p.status==='进行中').length,wait:ps.filter(p=>p.status==='待开始').length,total:ps.length,
   actN,joined,auto,codeOn:sc.length,used:sc.reduce((n,x)=>n+(x.c.used||0),0),dtPend:dtAll.filter(t=>t.shop===s.i&&t.status==='待处理').length}
 }
 const shopAll=shops.map(shopStat).sort((a,b)=>b.gmv-a.gmv||b.on-a.on)
 const totalG=shopAll.reduce((n,x)=>n+x.gmv,0)||1
 const MV_PS=5
 const mvPages=Math.max(1,Math.ceil(shopAll.length/MV_PS))
 const mvPg=Math.min(Math.max(1,+state.ozMvPage||1),mvPages)
 const mvRows=shopAll.slice((mvPg-1)*MV_PS,mvPg*MV_PS)
 const shopRows=mvRows.map(x=>[
  ozShopCell(x.s.i)+`<br><small>${esc(x.s.scheme||'')} · Client-Id ${esc(x.s.clientId)}</small>`,
  `<b>${ozMoney(x.gmv)}</b>${ozBar(x.gmv,totalG)}<small>占比 ${ozPct(x.gmv/totalG)}</small>`,
  `${ozNum(x.orders)} 单`,
  `${ozNum(x.buyers)} 人`,
  x.orders?ozMoney(x.gmv/x.orders):'—',
  `${ozNum(x.on)} 个<small>待开始 ${ozNum(x.wait)} · 共 ${ozNum(x.total)} 个</small>`,
  `${ozNum(x.actN)} 个<small>已加入 ${ozNum(x.joined)} · 自动 ${ozNum(x.auto)}</small>`,
  `${ozNum(x.codeOn)} 张<small>核销 ${ozNum(x.used)} 次</small>`,
  x.dtPend?ozTag(x.dtPend+' 条','warn'):'<span class="muted">—</span>',
  state.shop?'<span class="muted">当前范围</span>':`<button type="button" class="text ozOvAct" data-act="ozMvShop" data-key="${x.s.i}">看促销 →</button>`
 ])
 if(shops.length>1)shopRows.push([
  `<b>全部店铺合计</b><small>${shops.length} 家已授权店铺</small>`,
  `<b>${ozMoney(gmv)}</b>${ozBar(1,1)}<small>占比 100% · ${state.shop?'单店':'全部店铺'}</small>`,
  `${ozNum(orders)} 单`,ozNum(buyers)+' 人',orders?ozMoney(gmv/orders):'—',
  `${ozNum(pCnt('进行中'))} 个<small>待开始 ${ozNum(pCnt('待开始'))} · 共 ${ozNum(promos.length)} 个</small>`,
  `${ozNum(actsOn.filter(a=>ozScopedMembers(a).length).length)} 个<small>已加入 ${ozNum(joinedOn)} · 自动 ${ozNum(autoTotal)}</small>`,
  `${ozNum(codeOn)} 张<small>核销 ${ozNum(used)} 次</small>`,
  dtPend?ozTag(dtPend+' 条','warn'):'<span class="muted">—</span>',''
 ])
 const shopScope=state.shop?`<button type="button" class="ozMvOp" data-act="ozMvShopAll">查看全部店铺</button>`:''
 const shopPager=mvPages>1?`<div class="ozMvPager"><small>共 ${shopAll.length} 家店铺 · 每页 ${MV_PS} 家 · 第 ${mvPg} / ${mvPages} 页</small><button type="button" class="ozMvOp" data-act="ozMvPage" data-key="${mvPg-1}" ${mvPg<=1?'disabled':''}>上一页</button><button type="button" class="ozMvOp" data-act="ozMvPage" data-key="${mvPg+1}" ${mvPg>=mvPages?'disabled':''}>下一页</button></div>`:''
 const shopBoard=`<article class="card ozMvBoard"><div class="between"><h3>店铺营销表现 <small>当前范围 ${shops.length} 家${state.shop?'（'+esc(state.shop)+'）':'（全部已授权店铺）'} · 按促销成交降序 · 跟随顶部「主体 / 市场 / 店铺」范围${mvPages>1?` · 第 ${mvPg} / ${mvPages} 页，每页 ${MV_PS} 家`:''}</small></h3><div class="ozMvBoardOps">${shopScope}${link('ozon/营销活动/我的促销','我的促销 →','text ozOvLink')}</div></div><div class="ozOvTbl">${ozOrderGrid(['店铺','促销成交（占比）','促销订单','促销买家','客单价','进行中促销','进行中平台活动','生效中促销码','待处理折扣申请','操作'],shopRows)}</div>${shopPager}</article>`
 // 3) 未来 14 天：每天生效中的我的促销（进行中 / 待开始）+ 平台活动（进行中 / 即将开始）
 const dayOn=dn=>{
  let n=0
  promos.forEach(p=>{if(!['进行中','待开始'].includes(p.status))return;const [a,b]=ozSpan(p.from,p.to);if(a<=dn&&dn<=b)n++})
  acts.forEach(a=>{if(!['进行中','即将开始'].includes(a.status))return;const [a0,b0]=ozSpan(a.from,a.to);if(a0<=dn&&dn<=b0)n++})
  return n
 }
 const days=[];for(let k=0;k<14;k++)days.push({k,md:ozMdOfDay(OZ_TODAY+k),n:dayOn(OZ_TODAY+k)})
 const maxDay=Math.max(...days.map(d=>d.n),1)
 const rhythm=`<div class="ozMvRhythm">${days.map(d=>`<div class="ozMvDay${d.k===0?' today':''}${d.n?'':' zero'}" title="${d.md} · ${d.n} 个营销活动生效"><b>${d.n||''}</b><i style="height:${d.n?Math.max(8,Math.round(d.n/maxDay*96)):3}px"></i><small>${d.k===0?'今天':d.md}</small></div>`).join('')}</div>`
 const todoRow=(cls,t,d,n,go,btnLbl,key='')=>`<div class="ozMvTodo ${cls}"><span class="ozMvTodoDot"></span><div class="ozMvTodoT"><b>${esc(t)}</b><small>${esc(d)}</small></div><span class="ozMvTodoN">${n}</span><button type="button" class="ozMvOp" ${ozMvGo(go,key)}>${btnLbl}</button></div>`
 const brief=arr=>(arr.slice(0,2).map(x=>x.name).join('、')+(arr.length>2?' 等':''))
 const todos=[
  dtPend?todoRow('warn','折扣申请待处理','平台活动要求降价，同意 / 拒绝后价生效',dtPend+' 条','ozon/营销活动/平台活动','去处理','折扣申请'):'',
  endSoon.length?todoRow('warn','3 天内结束的促销',brief(endSoon),endSoon.length+' 个','ozon/营销活动/我的促销','查看'):'',
  actEndSoon.length?todoRow('info','7 天内结束的平台活动',brief(actEndSoon),actEndSoon.length+' 个','ozon/营销活动/平台活动','查看'):'',
  paused.length?todoRow('','已暂停的促销可恢复启用','暂停期间买家端不生效，可随时恢复',paused.length+' 个','ozon/营销活动/我的促销','查看'):''
 ].filter(Boolean).join('')
 // 4) 结构分析：促销成交 TOP 5 / 按机制分布
 const top=promos.filter(p=>((p.stats||{}).gmv||0)>0).sort((a,b)=>b.stats.gmv-a.stats.gmv).slice(0,5)
 const maxG=top.length?top[0].stats.gmv:1
 const ranks=top.map((p,i)=>{const st=p.stats||{};return `<button type="button" class="ozMvRank" data-act="ozDetail" data-kind="promo" data-key="${esc(p.id)}"><em class="ozMvRankNo${i<3?' top':''}">${i+1}</em><span class="ozMvRankMain"><b>${esc(p.name)}</b><span class="ozMvRankMeta">${ozMechTag(p.mech)}<i class="ozM2ShopPill">${esc(ozShop(p.shop).short)}</i>${esc(p.status)}</span></span><span class="ozMvRankBar"><i style="width:${Math.max(4,Math.round((st.gmv||0)/maxG*100))}%"></i></span><span class="ozMvRankVal"><b>${ozMoney(st.gmv||0)}</b><small>${ozNum(st.orders||0)} 单</small></span></button>`}).join('')
 const mechTotal=gmv||1
 const mechs=OZ_MECHS.map(m=>{
  const ps=promos.filter(p=>p.mech===m),g=ps.reduce((n,p)=>n+((p.stats||{}).gmv||0),0),on=ps.filter(p=>p.status==='进行中').length
  return `<div class="ozMvMech"><div class="ozMvMechTop"><b>${esc(m)}</b><small>进行中 ${on} / 共 ${ps.length}</small><em>${ozMoney(g)}</em></div><span class="ozMvMechBar"><i style="width:${Math.round(g/mechTotal*100)}%"></i></span></div>`
 }).join('')
 const tools=`<div class="ozMvTools">${OZ_MECHS.map(m=>`<button type="button" class="ozMvTool" data-act="ozPromoNewMech" data-key="${esc(m)}"><span class="ozMvToolPlus">${icon('Plus',14)}</span><span><b>${esc(m)}</b><small>${esc(OZ_MECH_DESC[m]||'')}</small></span></button>`).join('')}<button type="button" class="ozMvTool" data-go="ozon/营销活动/平台活动"><span class="ozMvToolPlus">${icon('TicketPercent',14)}</span><span><b>参加平台活动</b><small>Ozon 平台发起的活动，报名 / 自动加入</small></span></button></div>`
 const head=ozMkHead('营销总览',`基准 12-16 · 平台活动（/v1/actions）+ 我的促销（/v1/seller-actions）+ 促销码 · 数据范围 ${shops.length} 家已授权店铺${state.shop?'（'+esc(state.shop)+'）':''}`,
  `<button type="button" class="primary" data-act="ozPromoNew">${icon('Plus',14)} 新建促销</button>`+link('ozon/营销活动/平台活动','平台活动')+link('ozon/营销活动/我的促销','我的促销')+link('ozon/营销活动/促销码','促销码'))
 return '<div class="ozOv">'+head+kpis+shopBoard+
  `<div class="ozMvGrid">
   <section class="ozMvPanel"><div class="ozMvPanelH"><div><h3>未来 14 天营销节奏</h3><small>每天生效中的我的促销 + 平台活动数量（含待开始 / 即将开始）· 今天 12-16</small></div><div class="ozMvLegend"><span><i></i>活动数</span><span><i class="today"></i>今天</span></div></div>${rhythm}</section>
   <section class="ozMvPanel"><div class="ozMvPanelH"><div><h3>待办与提醒</h3><small>需要卖家处理的营销事项</small></div></div><div class="ozMvTodos">${todos||'<div class="ozMvEmpty">暂无待办，营销活动都在正常跑。</div>'}</div></section>
  </div>`+
  `<div class="ozMvGrid">
   <section class="ozMvPanel"><div class="ozMvPanelH"><div><h3>促销成交 TOP 5</h3><small>按我的促销累计成交额排序 · 点击查看促销详情</small></div>${link('ozon/营销活动/我的促销','全部促销')}</div>${ranks?`<div class="ozMvRanks">${ranks}</div>`:'<div class="ozMvEmpty">暂无促销成交数据。</div>'}</section>
   <section class="ozMvPanel"><div class="ozMvPanelH"><div><h3>按机制分布</h3><small>5 种促销机制的促销数与累计成交额</small></div></div><div class="ozMvMechs">${mechs}</div></section>
  </div>`+
  `<section class="ozMvPanel"><div class="ozMvPanelH"><div><h3>快捷新建</h3><small>5 种促销机制统一在「我的促销」创建，促销码是其中一种机制，不再单独设新建入口；平台活动由 Ozon 发起，卖家报名参加</small></div></div>${tools}</section>`+
  `<p class="hintTxt">口径：促销成交 / 促销订单 / 参与买家取自我的促销 stats（gmv / orders / buyers）；覆盖商品 = 当前范围促销涉及的 offer 去重数；进行中平台活动 = 店铺已加入且状态为进行中的活动数；生效中促销码只统计卖家促销码（平台活动码由 Ozon 统一发放，不归店铺）；待处理折扣申请为 /v2/actions/discounts-task 待处理条数。本页所有数字由 ozDb.actions / promos / discountTasks / strategies 与 ozCodeRows() 同源计算，不另存汇总；店铺表跟随顶部范围，单店范围不显示合计行；店铺超过 5 家按每页 5 家分页，合计行始终为当前范围全部店铺的汇总。</p>`+
  '</div>'
}

// ================= 平台活动（/v1/actions · auto-add · discounts-task） =================
const ozScopedMembers=a=>(a.members||[]).filter(m=>ozInScope(m.shop))
const ozScopedAuto=a=>(a.autoAdd||[]).filter(m=>ozInScope(m.shop))
const ozActionMech=a=>a.mech||'折扣'
const OZ_ACT_RANK={'进行中':0,'即将开始':1,'已结束':2}
function ozActionPage(){
 const tab=state.ozMkTab||'活动'
 const all=ozDb.actions
 const joinedTotal=all.reduce((s,a)=>s+ozScopedMembers(a).length,0)
 const autoTotal=all.reduce((s,a)=>s+ozScopedAuto(a).length,0)
 const dts=(ozDb.discountTasks||[]).filter(t=>ozInScope(t.shop))
 const dtPend=dts.filter(t=>t.status==='待处理').length
 const sts=ozDb.strategies.filter(x=>ozInScope(x.shop))
 const stRun=sts.filter(x=>x.status==='运行中').length
 const cnt=s=>all.filter(a=>a.status===s).length
 const pills=`<div class="dxPills">${ozMkTab('活动','活动',all.length,tab)}${ozMkTab('已加入商品','已加入商品',joinedTotal,tab)}${ozMkTab('自动加入','自动加入',autoTotal,tab)}${ozMkTab('折扣申请','折扣申请',dtPend||dts.length,tab,dtPend>0)}${ozMkTab('批量策略','批量策略',sts.length,tab)}</div>`
 const isSt=tab==='批量策略'
 const sub=isSt
  ?`Tengo 自研的批量报名策略（非 Ozon 平台 API）· 共 ${sts.length} 条 · 运行中 ${stRun} · 已暂停 ${sts.length-stRun} · 按 SKU 校验库存区间与促销限制后提交`
  :`来自 Ozon 的促销活动 · 共 ${all.length} 个 · 进行中 ${cnt('进行中')} · 即将开始 ${cnt('即将开始')} · 已结束 ${cnt('已结束')} · 活动价不得低于促销限制（清仓活动除外）`
 const right=isSt?`<button type="button" class="primary" data-act="ozStNew">${icon('Plus',14)} 新建策略</button>`:''
 const body=isSt?ozStrategyBody(sts):tab==='已加入商品'?ozActionMembersTab():tab==='自动加入'?ozActionAutoTab():tab==='折扣申请'?ozDiscountTab(dts):ozActionListTab(all,cnt)
 return ozMkHead('平台活动',sub,right)+pills+body
}
function ozActionListTab(all,cnt){
 const st=state.ozSt||'',mech=state.ozStMech||'',q=(state.ozQ||'').trim().toLowerCase(),sort=state.ozStSort||''
 const kw=q.split(/\s+/).filter(Boolean)
 const hit=a=>!kw.length||kw.every(w=>[a.name,a.id,a.note,ozActionMech(a),a.pcode&&a.pcode.code].join(' ').toLowerCase().includes(w))
 const base=all.filter(a=>(!mech||ozActionMech(a)===mech)&&hit(a))
 const list=base.filter(a=>!st||a.status===st).slice()
 if(sort==='disc')list.sort((a,b)=>b.discount-a.discount)
 else if(sort==='joined')list.sort((a,b)=>ozScopedMembers(b).length-ozScopedMembers(a).length)
 else if(sort==='end')list.sort((a,b)=>ozDD(a.to)-ozDD(b.to))
 else list.sort((a,b)=>(OZ_ACT_RANK[a.status]-OZ_ACT_RANK[b.status])||(ozDD(a.to)-ozDD(b.to)))
 const pg=ozPage(list,9)
 const stats=ozM2Stats([['全部活动',all.length,'','共 '+all.length+' 个平台活动',''],['进行中',cnt('进行中'),'on','活动价生效中','进行中'],['即将开始',cnt('即将开始'),'info','尚未开跑，可先报名','即将开始'],['已结束',cnt('已结束'),'off','已结束仅可查看','已结束']],'ozSt')
 const cards=pg.rows.length?`<div class="ozM2CampGrid">${pg.rows.map(a=>{
  const m=ozActionMech(a),pc=a.pcode,joined=ozScopedMembers(a).length,stCls=ozM2StCls(a.status)
  const cdCls=a.status==='已结束'?'off':a.status==='即将开始'?'info':'warn'
  const ops=(a.status!=='已结束'?`<button type="button" class="primary" data-act="ozJoin" data-key="${esc(a.id)}">${pc?'报名商品':'报名 / 加入'}</button>`:'')+ozM2Op('详情','ozDetail',a.id,{kind:'action'})+ozM2More('act:'+a.id)
  const ticket=pc?`<div class="ozM2Ticket"><div class="ozM2TicketVal"><b>–${Math.round((+pc.discount||a.discount||0)*100)}%</b><small>Ozon 平台促销码</small></div><div class="ozM2TicketInfo"><div class="ozM2TicketRule">促销码由 <b>Ozon 平台生成并统一发放</b>，卖家只能报名商品、不能改码${+pc.threshold>0?' · 订单满 '+ozMoney(pc.threshold)+' 可用':''} · ${pc.once?'每位买家限用一次':'不限次数'}${pc.hidden?' · 不在商品卡展示':' · 商品卡展示'}</div><div class="ozM2TicketCode">码 <code>${esc(pc.code)}</code><button type="button" class="ozM2Copy" data-act="ozCopy" data-key="${esc(pc.code)}" title="复制促销码" aria-label="复制促销码">${icon('Copy',13)}</button><span class="ozM2Prog"><span class="ozM2Bar"><i style="width:${+pc.limit?Math.min(100,Math.round((pc.used||0)/pc.limit*100)):0}%"></i></span>已核销 ${ozNum(pc.used||0)}${+pc.limit?' / '+ozNum(pc.limit):' · 不限量'}</span></div></div></div>`:''
  return `<article class="ozM2Camp ${stCls}">
   <div class="ozM2CampTop"><span class="ozM2Kind ${m==='促销码'?'k-code':'k-disc'}">${esc(m)}</span><h3 title="${esc(a.name)}">${esc(a.name)}</h3><code>${esc(a.id)}</code><span class="ozM2Badge ${stCls}">${a.status}</span></div>
   <div class="ozM2CampTimes">
    <div class="ozM2CampTime"><small>活动时间</small><b>${ozRangeTxt(a.from,a.to)} <em class="ozM2Cd ${cdCls}">${ozDaysTxt(a.from,a.to)}</em></b>${ozM2Bar(a.from,a.to,a.status)}</div>
    <div class="ozM2CampSite"><small>折扣</small><b class="ozM2Big">–${Math.round(a.discount*100)}%</b></div>
   </div>
   <div class="ozM2Rule"><span>价格指数 ${ozTag(a.idx||'中等',a.idx==='有利'?'ok':a.idx==='不利'?'bad':'warn')}</span><span>加入方式 ${a.auto?'自动加入':'手动报名'}</span>${a.clear?'<span class="ozTag warn">清仓 · 不受促销限制</span>':'<span>活动价不低于促销限制</span>'}</div>
   ${ticket}
   <p class="ozM2Req"><span>活动说明</span>${esc(a.note||'—')}</p>
   <div class="ozM2Facts"><span>已加入 <b>${joined}</b> 个商品</span><span>自动加入 <b>${ozScopedAuto(a).length}</b> 个</span></div>
   <div class="ozM2CampOps">${ops}</div>
  </article>`
 }).join('')}</div>${pg.pages>1?ozM2Pager(pg):''}`
  :ozM2Empty(all.length?'暂无匹配的平台活动':'当前范围暂无平台活动',all.length?'换个筛选条件，或清空筛选查看全部活动。':'调整顶部「主体 / 市场 / 店铺」范围后再看。',(st||q||mech)?`<button type="button" class="primary" data-act="ozMkClear">清空筛选</button>`:'')
 const filters=`${ozM2Sel('ozStMech','机制',mech,[['','全部机制'],['折扣','折扣（大促 / 清仓）'],['促销码','促销码（平台发放）']])}${ozM2Sel('ozStSort','排序',sort,[['','默认：进行中优先'],['disc','折扣从高到低'],['joined','已加入商品从多到少'],['end','最早结束在前']])}`
 const info=ozM2Info('GET /v1/actions','参加 Ozon 官方发起的促销活动（来自 Ozon 的促销活动）：折扣 / 清仓类按活动价报名商品；「促销码」机制的活动由平台生成并统一发放促销码，卖家只报名商品、不能改码。','<b>/v1/actions · /v1/actions/candidates · /v1/actions/products/activate · /v1/actions/products/deactivate · /v1/actions/auto-add/products · /v1/actions/hot-sales · /v1/pricing-strategy</b> · <b>状态：</b>进行中 = 活动价生效中；即将开始 = 可提前报名；已结束仅可查看。<p>「促销码」机制的活动（如 OZONWINTER）由平台生成并统一发放促销码，卖家侧没有改码接口，只能报名商品或退出。</p>')
 return info+stats+ozM2Toolbar({filters,ph:'搜索活动名称 / ID / 促销码',clear:!!(st||q||mech||sort),scope:`数据范围：${ozScoped().length} 家已授权店铺（平台活动按已加入商品的店铺归属统计）`,show:`显示 ${list.length} / ${all.length} 个活动`})+cards+
  '<p class="hintTxt">「自动加入」开启后，价格指数有利 / 中等的商品会被平台按活动价自动加入；不想被自动降价，需设好促销限制（最低价）并每 30 天更新一次。同一商品同期参加多个同类活动时，买家端取最低价。</p>'
}
function ozActionModal(id){
 const a=ozDb.actions.find(x=>x.id===id);if(!a)return
 const rows=ozScopedMembers(a).map(m=>{
  const p=ozDb.products.find(x=>x.shop===m.shop&&x.offerId===m.offerId),low=p&&!a.clear&&m.price<p.minPrice
  return [`<b>${esc(p?p.name:m.offerId)}</b><br><small>${esc(m.offerId)}</small>`,ozShopCell(m.shop),p?ozMoney(p.price):'—',`<b>${ozMoney(m.price)}</b>`,ozNum(m.stock)+' 件',p?ozMoney(p.minPrice):'—',low?'<span class="ozTag bad">低于最低价</span>':'<span class="ozTag ok">通过</span>',`<small>${esc(m.at||'—')}</small>`]
 })
 const autos=ozScopedAuto(a).map(m=>{
  const p=ozDb.products.find(x=>x.shop===m.shop&&x.offerId===m.offerId)
  return [`<b>${esc(p?p.name:m.offerId)}</b><br><small>${esc(m.offerId)}</small>`,ozShopCell(m.shop),`<b>${ozMoney(m.price)}</b>`,p?ozIdxTag(p.idx):'—']
 })
 const pc=a.pcode
 const pcRow=pc?[['促销码（平台发放）',`<span class="ozMkCode">${esc(pc.code)}</span><button type="button" class="ozMkCopy" data-act="ozCopy" data-key="${esc(pc.code)}" title="复制促销码" aria-label="复制促销码">${icon('Copy',13)}</button> · 优惠 <b>–${Math.round((+pc.discount||a.discount||0)*100)}%</b>${pc.threshold>0?' · 订单满 '+ozMoney(pc.threshold)+' 可用':''} · ${pc.once?'每位买家限用一次':'不限次数'}${pc.hidden?' · 不在商品卡展示':' · 商品卡展示'}<br><small>已核销 ${ozNum(pc.used||0)}${pc.limit?' / '+ozNum(pc.limit):'（不限量）'} · 码由 Ozon 平台生成并统一发放，卖家不能改码</small>`]]:[]
 modal('平台活动 · '+esc(a.name),ozKvTable([
  ['活动 ID / 折扣',`${esc(a.id)} · <b>${Math.round(a.discount*100)}%</b>${a.clear?' <span class="ozTag warn">库存清仓（不受促销限制）</span>':''}`],
  ['活动时间',`${esc(a.from)} ~ ${esc(a.to)} · ${ozDaysTxt(a.from,a.to)} · ${ozBadge(a.status)}`],
  ['活动机制',pc?'<span class="ozTag warn">促销码</span>（Ozon 官方发起，卖家只能报名商品）':`<span class="ozTag info">折扣</span>${a.clear?' · 清仓':''}`],
  ['价格指数 / 加入方式',`${ozTag(a.idx||'中等',a.idx==='有利'?'ok':a.idx==='不利'?'bad':'warn')} · ${pc?'仅手动报名（勾选候选商品）':a.auto?'<span class="ozTag warn">自动加入</span>':'手动报名（勾选候选商品）'}`],
  ...pcRow,
  ['规则说明',esc(a.note||'—')]
 ])+(rows.length?`<h4 class="apiDocSec">已加入商品（${rows.length} 个 · /v1/actions/products）</h4>`+table(['商品卡','店铺','现价','活动价','活动库存','促销限制','校验','加入时间'],rows):'<p class="muted">还没有商品加入该活动。</p>')+
 (autos.length?`<h4 class="apiDocSec">自动加入清单（/v1/actions/auto-add/products/list）</h4>`+table(['商品卡','店铺','自动加入价','价格指数'],autos):'')+
 `<p class="hintTxt">接口：/v1/actions 查活动；/v1/actions/candidates 候选商品；/v1/actions/products/activate 加入；/v1/actions/products/deactivate 退出；/v1/actions/products 已加入商品。</p>`,true)
}
function ozActionCands(a){
 return ozDb.products.filter(p=>ozInScope(p.shop)&&p.audit==='已上架').sort((x,y)=>x.shop-y.shop||y.share-x.share).map(p=>{
  const ap=Math.round(p.price*(1-a.discount)),low=!a.clear&&ap<p.minPrice
  const joined=(a.members||[]).some(m=>m.shop===p.shop&&m.offerId===p.offerId)
  const others=ozDb.actions.filter(o=>o.id!==a.id&&o.status!=='已结束'&&ozDateOverlap(a.from,a.to,o.from,o.to)&&(o.members||[]).some(m=>m.shop===p.shop&&m.offerId===p.offerId)).map(o=>o.name)
  return {p,ap,low,joined,others}
 })
}
function ozJoinModal(a){
 if(a.status==='已结束')return notify('已结束的活动不可报名')
 const cands=ozActionCands(a),able=cands.filter(c=>!c.joined&&!c.low).length
 const rows=cands.map(c=>{
  const dis=c.joined||c.low
  return `<tr data-pk="${c.p.shop}|${esc(c.p.offerId)}"><td><label class="pick"><input type="checkbox" name="ozCand" ${c.joined?'checked disabled':dis?'disabled':''}> ${esc(c.p.name)} · ${esc(ozVariantTxt(c.p))}<small>${esc(c.p.offerId)}${c.joined?' · 已加入':c.low?' · 活动价低于最低价，不可加入':''}</small></label></td><td>${esc(ozShop(c.p.shop).short)}</td><td>${ozMoney(c.p.price)}</td><td>${ozMoney(c.p.minPrice)}</td><td><input type="number" data-ozp value="${Math.round(c.p.price*(1-a.discount))}" style="width:86px" ${dis?'disabled':''}></td><td><input type="number" data-ozs value="${Math.min(30,ozStockOf(c.p))}" style="width:66px" ${dis?'disabled':''}></td><td>${c.others.length?`<span class="ozTag warn">同期：${esc(c.others.join('、'))}</span>`:'—'}</td></tr>`
 }).join('')
 const pc=a.pcode
 modal((pc?'参加促销码活动 · ':'参加平台活动 · ')+esc(a.name),`<p class="muted">${pc?`平台促销码 <b>${esc(pc.code)}</b> · 优惠 –${Math.round((+pc.discount||a.discount||0)*100)}%${pc.threshold>0?' · 订单满 '+ozMoney(pc.threshold)+' 可用':''} · 码由 Ozon 发放、卖家不能改码；`:`折扣 ${Math.round(a.discount*100)}% · `}${esc(a.from)} ~ ${esc(a.to)} · ${a.clear?'清仓活动不受促销限制约束':'活动价不得低于促销限制（最低价）'}；共 ${cands.length} 个在售商品，${able} 个可报名（灰色行为已加入或活动价低于最低价）。</p>
 <p class="hintTxt">${esc(a.note||'')}</p>
 <div class="wrap" style="max-height:320px;overflow:auto"><table><thead><tr><th>商品</th><th>店铺</th><th>现价</th><th>促销限制</th><th>活动价</th><th>活动库存</th><th>重叠</th></tr></thead><tbody>${rows}</tbody></table></div>
 <input type="hidden" id="ozAct" value="${esc(a.id)}"><div class="actions"><button type="button" class="text" data-action="close">取消</button><button type="button" class="primary" data-act="ozJoinDo">加入活动</button></div>`,true)
}
function ozActionMembersTab(){
 const q=(state.ozQ||'').toLowerCase(),all=[]
 ozDb.actions.forEach(a=>(a.members||[]).forEach(m=>{if(ozInScope(m.shop)){const p=ozDb.products.find(x=>x.shop===m.shop&&x.offerId===m.offerId);all.push({a,m,p})}}))
 const base=all.filter(x=>!q||[x.m.offerId,x.p&&x.p.name,x.a.name,x.a.id].join(' ').toLowerCase().includes(q))
 const pg=ozPage(base,10)
 const rows=pg.rows.map(({a,m,p})=>[
  `<b class="ozMkName ozNS" title="${esc(p?p.name:m.offerId)}">${esc(p?p.name:m.offerId)}</b><div class="ozOlMeta ozNS"><code>${esc(m.offerId)}</code>${p?`<span class="ozOlCat">${esc(p.cat)}</span>`:''}</div>`,ozShopCell(m.shop),
  `<b class="ozMkName ozNS" title="${esc(a.name)}">${esc(a.name)}</b><div class="ozOlMeta ozNS"><code>${esc(a.id)}</code>${ozBadge(a.status)}</div>`,
  `<b class="ozOlBlue ozNS">${ozMoney(m.price)}</b><span class="ozOlSub ozNS" title="活动库存 ${ozNum(m.stock)} 件 · 最低 ${p?ozMoney(p.minPrice):'—'}">库存 ${ozNum(m.stock)} · 最低 ${p?ozMoney(p.minPrice):'—'}</span>`,
  `<div class="ozTagRow">${(p&&!a.clear&&m.price<p.minPrice)?ozTag('低于最低价','bad'):ozTag('通过','ok')}</div><span class="ozOlSub ozNS">${esc(m.at||'—')}</span>`,
  ozActs([ozMkQ('退出','ozLeave',a.id+'|'+m.shop+'|'+m.offerId,'',' aria-label="取消加入"')])
 ])
 return ozOlBar('','','搜索商品 / 活动')+
 (pg.rows.length?`<article class="card ozOlCard ozTidy">${ozOlTable(['auto','104px','186px','150px','126px','96px'],['商品卡','店铺','活动','活动价 · 库存','校验 · 加入时间','操作'],rows)}${ozPager(pg)}
 <p class="hintTxt">「退出」调用 /v1/actions/products/deactivate，活动价与库存随退出释放；已结束活动的商品只保留留痕。</p></article>`
 :empty('当前范围内没有已加入活动的商品'))
}
function ozActionAutoTab(){
 const q=(state.ozQ||'').toLowerCase(),all=[]
 ozDb.actions.forEach(a=>(a.autoAdd||[]).forEach(m=>{if(ozInScope(m.shop)){const p=ozDb.products.find(x=>x.shop===m.shop&&x.offerId===m.offerId);all.push({a,m,p})}}))
 const base=all.filter(x=>!q||[x.m.offerId,x.p&&x.p.name,x.a.name].join(' ').toLowerCase().includes(q))
 const pg=ozPage(base,10)
 const rows=pg.rows.map(({a,m,p})=>[
  `<b class="ozMkName ozNS" title="${esc(p?p.name:m.offerId)}">${esc(p?p.name:m.offerId)}</b><div class="ozOlMeta ozNS"><code>${esc(m.offerId)}</code>${p?`<span class="ozOlCat">${esc(p.cat)}</span>`:''}</div>`,ozShopCell(m.shop),
  `<b class="ozMkName ozNS" title="${esc(a.name)}">${esc(a.name)}</b><div class="ozOlMeta ozNS"><code>${esc(a.id)}</code><span>${Math.round(a.discount*100)}%</span>${ozBadge(a.status)}</div>`,
  `<b class="ozOlBlue ozNS">${ozMoney(m.price)}</b><span class="ozOlSub ozNS">最低 ${p?ozMoney(p.minPrice):'—'}</span>`,
  `<div class="ozTagRow">${p?ozIdxTag(p.idx):'—'}</div>`,
  ozActs([ozMkQ('取消自动加入','ozAutoAddDel',a.id+'|'+m.shop+'|'+m.offerId)])
 ])
 return `<div class="ozOlBar"><div class="ozOlChips"></div><div class="ozOlTools">${ozSearchBox('搜索商品 / 活动')}<button type="button" class="primary" data-act="ozAutoAdd">${icon('Plus',14)} 添加自动加入商品</button></div></div>`+
 (pg.rows.length?`<article class="card ozOlCard ozTidy">${ozOlTable(['auto','104px','200px','126px','92px','150px'],['商品卡','店铺','活动','自动加入价','价格指数','操作'],rows)}${ozPager(pg)}
 <p class="hintTxt">自动加入清单（/v1/actions/auto-add/products/list · candidates · update · delete）：价格指数有利 / 中等的商品才会被自动加入并按活动价改价；促销限制超过 30 天未更新的商品可能被自动降价。</p></article>`
 :empty('还没有自动加入商品，点右上角「添加自动加入商品」'))
}
function ozAutoAddModal(aid){
 const acts=ozDb.actions.filter(a=>a.status!=='已结束')
 if(!acts.length)return notify('当前没有进行中 / 即将开始的平台活动'),true
 const a=acts.find(x=>x.id===aid)||acts.find(x=>x.auto)||acts[0]
 const cands=ozDb.products.filter(p=>ozInScope(p.shop)&&p.audit==='已上架'&&p.idx&&p.idx<1.3)
  .filter(p=>!(a.autoAdd||[]).some(m=>m.shop===p.shop&&m.offerId===p.offerId)&&!(a.members||[]).some(m=>m.shop===p.shop&&m.offerId===p.offerId))
  .sort((x,y)=>x.shop-y.shop||y.share-x.share).map(p=>{const ap=Math.round(p.price*(1-a.discount));return {p,ap,low:!a.clear&&ap<p.minPrice}})
 modal('添加自动加入商品',`<p class="muted">自动加入只看价格指数有利 / 中等（&lt; 1.30）的商品，且自动加入价不得低于促销限制；已手动加入活动或已在清单里的商品不再重复出现。</p>
 <div class="ozModalRow"><label>目标活动<select id="ozAAS" data-ozas>${acts.map(x=>`<option value="${esc(x.id)}" ${x.id===a.id?'selected':''}>${esc(x.name)} · ${Math.round(x.discount*100)}% · ${esc(x.status)}</option>`).join('')}</select></label></div>
 <div class="ozMkPickList">${cands.length?cands.map(c=>`<label class="ozMkPick ${c.low?'off':''}"><input type="checkbox" name="ozAA" value="${c.p.shop}|${esc(c.p.offerId)}" ${c.low?'disabled':''}><div><b>${esc(c.p.name)}</b><small>${esc(ozShop(c.p.shop).short)} · ${esc(c.p.offerId)} · 现价 ${ozMoney(c.p.price)} → 自动加入价 ${ozMoney(c.ap)} · 最低 ${ozMoney(c.p.minPrice)}</small></div>${c.low?'<span class="ozTag bad">低于促销限制</span>':'<span class="ozTag ok">可加入</span>'}</label>`).join(''):'<p class="muted" style="padding:8px">该活动没有符合条件的候选商品。</p>'}</div>
 <div class="actions"><button type="button" class="text" data-action="close">取消</button><button type="button" class="primary" data-act="ozAutoAddDo">加入自动加入清单</button></div>`,true)
 return true
}
function ozDiscountTab(dts){
 const f=state.ozDtF||'',q=(state.ozQ||'').toLowerCase()
 const base=dts.filter(t=>!q||[t.id,t.offerId,t.note].join(' ').toLowerCase().includes(q))
 const list=base.filter(t=>!f||t.status===f)
 const pg=ozPage(list,10),cnt=s=>dts.filter(t=>t.status===s).length
 const rows=pg.rows.map(t=>{
  const p=ozDb.products.find(x=>x.shop===t.shop&&x.offerId===t.offerId)
  const cut=p&&p.price?Math.round((1-t.reqPrice/p.price)*100):0
  return [`<code>${esc(t.id)}</code><span class="ozOlSub">${esc(t.created)}</span>`,
   `<b class="ozMkName ozNS" title="${esc(p?p.name:t.offerId)}">${esc(p?p.name:t.offerId)}</b><div class="ozOlMeta ozNS"><code>${esc(t.offerId)}</code><span class="ozOlCat">${esc(ozShop(t.shop).short)}</span></div>`,
   p?ozMoney(p.price):'—',
   `<b class="ozOlBlue ozNS">${ozMoney(t.reqPrice)}</b><span class="ozOlSub ozNS">降幅 ${cut}%</span>`,
   `<span class="ozOlSub ozNS" style="margin-top:0" title="${esc(t.from)} ~ ${esc(t.to)}">${esc(t.from)} ~ ${esc(t.to)}</span>`,ozBadge(t.status),
   t.status==='待处理'?ozActs([ozMkP('同意','ozDtApprove',t.id),ozMkQ('驳回','ozDtDecline',t.id)]):`<span class="ozOlSub ozNS" style="margin-top:0" title="${esc(t.note||'—')}">${esc(t.note||'—')}</span>`
  ]
 })
 const chips=[['','全部 '+dts.length],['待处理','待处理 '+cnt('待处理')],['已同意','已同意 '+cnt('已同意')],['已拒绝','已拒绝 '+cnt('已拒绝')],['已过期','已过期 '+cnt('已过期')]].map(([v,l])=>ozChip('ozDtF',v,l,f)).join('')
 return ozOlBar(chips,'','搜索申请 ID / offer_id')+
 (pg.rows.length?`<article class="card ozOlCard ozTidy">${ozOlTable(['108px','auto','92px','112px','132px','84px','140px'],['申请','商品卡','现价','建议价','生效期','状态','处理'],rows)}${ozPager(pg)}
 <p class="hintTxt">折扣申请来自 Ozon 的降价邀约（/v2/actions/discounts-task/list）：同意即按建议价改价并写入调价记录（approve）；驳回需说明原因（decline）；超时未处理自动过期。</p></article>`
 :empty('当前筛选下没有折扣申请'))
}

// ================= 我的促销（/v1/seller-actions/*） =================
const ozPromoItemPrice=(p,o)=>{ // 该机制下单品促销价；不改单品价时返回 null
 if(o.mech==='折扣')return Math.round(p.price*(1-(+o.discount||0)))
 if(o.mech==='促销码'){if(+o.discount>0)return Math.round(p.price*(1-o.discount));if(+o.amount>0)return Math.round(p.price-o.amount)}
 return null
}
function ozPromoOffer(p){
 const d=Math.round((+p.discount||0)*100)
 if(p.mech==='折扣')return `–${d}%`
 if(p.mech==='订单总额折扣')return `满 ${ozMoney(p.threshold)} –${d}%`
 if(p.mech==='促销码'){const v=+p.amount>0?('立减 '+ozMoney(p.amount)):(d+'% 折扣');return `码 ${v}${+p.threshold>0?' · 满 '+ozMoney(p.threshold):''}`}
 if(p.mech==='多级满额'){const lv=p.levels||[];return `${lv.length} 级阶梯 · 最高 –${Math.round(Math.max(0,...lv.map(l=>+l.discount||0))*100)}%`}
 if(p.mech==='免息分期')return `${p.months||6} 期免息`
 return '—'
}
const ozMechTag=m=>ozTag(m,m==='促销码'?'warn':'info')
const ozPromoAud=p=>{const a=p.audience||{type:'all',val:''};return a.type==='all'?'所有买家':(a.type==='segments'?'人群分群：':'顾客名单：')+(a.val||'—')}
// 卖家促销（ozDb.promos）与平台活动（ozDb.actions）统一成「所属方」小对象，供促销码页复用
const ozPromoProvider=p=>({src:'seller',id:p.id,name:p.name,status:p.status,from:p.from,to:p.to,shop:p.shop})
function ozPromoPage(){
 const f=state.ozPromoF||'',mc=state.ozPromoMech||'',q=(state.ozQ||'').trim().toLowerCase(),sort=state.ozPromoSort||''
 const all=ozDb.promos.filter(p=>ozInScope(p.shop))
 const kw=q.split(/\s+/).filter(Boolean)
 const hit=p=>!kw.length||kw.every(w=>[p.name,p.id,p.mech,ozShop(p.shop).short,ozShop(p.shop).name,(p.items||[]).join(' '),...(p.codes||[]).map(c=>c.code)].join(' ').toLowerCase().includes(w))
 const base=all.filter(p=>(!mc||p.mech===mc)&&hit(p))
 const list=(f?base.filter(p=>p.status===f):base).slice().sort((a,b)=>sort==='gmv'?((b.stats||{}).gmv||0)-((a.stats||{}).gmv||0):sort==='end'?ozDD(a.to)-ozDD(b.to):0)
 const pg=ozPage(list,5),cnt=s=>all.filter(p=>p.status===s).length
 const stats=ozM2Stats([['进行中',cnt('进行中'),'on','买家端生效中','进行中'],['待开始',cnt('待开始'),'info','未到开始日期','待开始'],['已暂停',cnt('已暂停'),'warn','可恢复启用','已暂停'],['已结束',cnt('已结束'),'off','不可延长或重启','已结束'],['已归档',cnt('已归档'),'off','仅留痕，可删除','已归档']],'ozPromoF')
 const cards=pg.rows.length?`<div class="ozM2List">${pg.rows.map(p=>{
  const st=p.stats||{},nItems=(p.items||[]).length,nCodes=(p.codes||[]).length,stCls=ozM2StCls(p.status)
  const geo=p.geo||{},geoCnt=(geo.cities||[]).length,whCnt=(geo.warehouses||[]).length
  const editable=['待开始','进行中','已暂停'].includes(p.status)
  // 商品行：名称 + offer_id + 促销价（红）/ 划线原价 / –XX%（不按单品改价的机制只列现价）
  const goods=(p.items||[]).map(o=>ozDb.products.find(x=>x.shop===p.shop&&x.offerId===o)).filter(Boolean)
  const goodRow=x=>{const np=ozPromoItemPrice(x,p);const chip=np!=null?`<span class="ozM2Var"><i>促销价</i><em>${ozMoney(np)}</em><s>${ozMoney(x.price)}</s><b class="ozM2Off">–${Math.round((1-np/x.price)*100)}%</b></span>`:`<span class="ozM2Var"><i>${p.mech==='免息分期'?(p.months||6)+' 期免息 · 现价':'现价'}</i><em>${ozMoney(x.price)}</em></span>`
   return `<div class="ozM2Good"><div class="ozM2GoodTop"><b>${esc(x.name)}</b><code>offer_id ${esc(x.offerId)}</code></div><div class="ozM2Variants">${chip}<span class="ozM2Var"><i>底价</i>${ozMoney(x.minPrice)}</span></div></div>`}
  const goodsHtml=goods.length?`<div class="ozM2Goods">${goods.slice(0,2).map(goodRow).join('')}${goods.length>2?`<button type="button" class="ozM2MoreGoods" data-act="ozDetail" data-kind="promo" data-key="${esc(p.id)}">另有 ${goods.length-2} 个商品 · 查看详情</button>`:''}</div>`:''
  const codesHtml=nCodes?`<div class="ozM2Codes">${(p.codes||[]).slice(0,4).map(c=>`<span class="ozM2CodeChip"><code>${esc(c.code)}</code><small>已核销 ${ozNum(c.used||0)}</small><button type="button" class="ozM2Copy" data-act="ozCopy" data-key="${esc(c.code)}" title="复制促销码" aria-label="复制促销码">${icon('Copy',12)}</button></span>`).join('')}${nCodes>4?`<span class="ozM2CodeChip more">+${nCodes-4} 张</span>`:''}</div>`:''
  const ops=[
   ozM2Op('查看','ozDetail',p.id,{kind:'promo'}),
   editable?ozM2Op('编辑','ozPromoEdit',p.id):'',
   p.status==='进行中'?ozM2Op('暂停','ozPromoTgl',p.id):'',
   p.status==='已暂停'?ozM2Op('启用','ozPromoTgl',p.id):'',
   ['进行中','待开始'].includes(p.status)?ozM2Op('结束','ozPromoEndAsk',p.id,{danger:true}):'',
   ['待开始','已暂停','已结束'].includes(p.status)?ozM2Op('归档','ozPromoArchiveAsk',p.id):'',
   p.status==='已归档'?ozM2Op('删除','ozPromoDel',p.id,{danger:true}):'',
   ozM2More('promo:'+p.id)
  ].filter(Boolean).join('')
  return `<article class="ozM2Card ${stCls}" data-id="${esc(p.id)}">
   <div class="ozM2CardHead">
    <div class="ozM2CardTitle"><span class="ozM2Badge ${stCls}">${p.status}</span><h3 title="${esc(p.name)}">${esc(p.name)}</h3><code>${esc(p.id)}</code>${ozMechTag(p.mech)}</div>
    <div class="ozM2OpsRow">${ops}</div>
   </div>
   <div class="ozM2CardMeta"><span class="ozM2Shop" title="${esc(ozShop(p.shop).name)}"><i class="ozM2ShopPill">${esc(ozShop(p.shop).short)}</i>${esc(ozShop(p.shop).name)}</span>${ozM2Time(p.from,p.to,p.status)}</div>
   <div class="ozM2Rule"><b>${ozPromoOffer(p)}</b><span>受众 ${esc(ozPromoAud(p))}</span><span>${(geoCnt||whCnt)?('限 '+(geoCnt?geoCnt+' 城':'全部城市')+' · '+(whCnt?whCnt+' 仓':'全部仓库')):'全部城市 / 仓库'}</span></div>
   ${codesHtml}${goodsHtml}
   <div class="ozM2Facts"><span>商品 <b>${nItems}</b> 个</span>${nCodes?`<span>促销码 <b>${nCodes}</b> 张</span>`:''}${st.gmv?`<span>成交 <b>${ozMoney(st.gmv)}</b></span><span>订单 <b>${ozNum(st.orders||0)}</b></span><span>买家 <b>${ozNum(st.buyers||0)}</b></span>`:'<span>尚无成交</span>'}<span>创建于 <b>${esc(p.created||'—')}</b></span></div>
  </article>`
 }).join('')}</div>${pg.pages>1?ozM2Pager(pg):''}`
  :ozM2Empty('当前筛选下没有促销','换个筛选条件，或清空筛选查看全部促销；也可以直接新建一个促销。',(f||q||mc||sort)?`<button type="button" class="primary" data-act="ozMkClear">清空筛选</button>`:`<button type="button" class="primary" data-act="ozPromoNew">${icon('Plus',14)} 新建促销</button>`)
 const filters=`${ozM2Sel('ozPromoMech','机制',mc,[['','全部机制'],...OZ_MECHS.map(m=>[m,m])])}${ozM2Sel('ozPromoSort','排序',sort,[['','默认排序'],['gmv','促销成交从高到低'],['end','最早结束在前']])}`
 const info=ozM2Info('GET /v1/seller-actions/list','卖家自建的促销，独立于平台活动、可与平台活动叠加；创建后约 12 小时在买家端生效；单个促销最长 6 个月（约 180 天）。','<b>/v1/seller-actions/list · create/{discount, discount-with-condition, voucher, multi-level-discount, installment} · update/* · products/{add, delete, candidates} · change-activity</b><p>五类机制：折扣（单品降价）/ 订单总额折扣（满额减）/ 促销码（买家凭码享优惠）/ 多级满额（阶梯折扣）/ 免息分期（不改单品价）。促销价不得低于促销限制（最低价）。</p>')
 return ozMkHead('我的促销',`卖家自建的促销 · 共 ${all.length} 个 · 进行中 ${cnt('进行中')} · 待开始 ${cnt('待开始')} · 已暂停 ${cnt('已暂停')} · 已结束 ${cnt('已结束')} · 已归档 ${cnt('已归档')}`,`<button type="button" class="primary" data-act="ozPromoNew">${icon('Plus',14)} 新建促销</button>`)+
  info+stats+ozM2Toolbar({filters,ph:'搜索促销名称 / ID / 商品 / 促销码 / 店铺',clear:!!(f||q||mc||sort),scope:`数据范围：${ozScoped().length} 家已授权店铺（跟随顶部「主体 / 市场 / 店铺」）`,show:`显示 ${list.length} / ${all.length} 个促销`})+cards+
  '<p class="hintTxt">促销价不得低于促销限制（最低价）；结束后不可延长或重启；同一批商品与另一促销的购物清单完全一致且日期重叠时会被平台拦截，需改清单或日期。</p>'
}
function ozPromoModal(id){
 const p=ozDb.promos.find(x=>x.id===id);if(!p)return
 const items=(p.items||[]).map(o=>ozDb.products.find(x=>x.shop===p.shop&&x.offerId===o)).filter(Boolean)
 const itemRows=items.map(x=>{
  const np=ozPromoItemPrice(x,p),low=np!=null&&np<x.minPrice
  return [`<b>${esc(x.name)}</b><br><small>${esc(x.offerId)}</small>`,ozMoney(x.price),np!=null?`<b>${ozMoney(np)}</b>`:'—',ozMoney(x.minPrice),np==null?'<span class="ozTag info">不按单品改价</span>':low?'<span class="ozTag bad">低于最低价</span>':'<span class="ozTag ok">通过</span>']
 })
 const aud=p.audience||{type:'all',val:''}
 const audTxt=aud.type==='all'?'所有买家':aud.type==='segments'?`人群分群：${aud.val||'—'}`:`顾客名单：${aud.val||'—'}`
 const geo=p.geo||{cities:[],warehouses:[]},st=p.stats||{}
 const live=['待开始','进行中','已暂停'].includes(p.status)
 let right=''
 if(p.mech==='多级满额'&&(p.levels||[]).length)right+=`<h4 class="apiDocSec">阶梯门槛</h4>`+table(['级','订单金额门槛','折扣'],(p.levels||[]).map((l,i)=>[i+1,ozMoney(l.amount),Math.round(l.discount*100)+'%']))
 if((p.codes||[]).length)right+=`<h4 class="apiDocSec">促销码（${p.codes.length} 张 · 单促销最多 10 张）</h4>`+table(['促销码','已核销','激活次数','买家端展示'],p.codes.map(c=>[`<span class="ozMkCode">${esc(c.code)}</span><button type="button" class="ozMkCopy" data-act="ozCopy" data-key="${esc(c.code)}" title="复制促销码" aria-label="复制促销码">${icon('Copy',13)}</button>`,ozNum(c.used||0),c.once?'每位买家限 1 次':'不限次数',c.hidden?'<span class="ozTag">隐藏（仅定向发送）</span>':'商品卡展示']))
 right+=`<h4 class="apiDocSec">促销商品（${itemRows.length} 个）</h4>`+(itemRows.length?table(['商品卡','现价','促销价','促销限制','校验'],itemRows):'<p class="muted">还没有促销商品。</p>')
 right+=`<p class="hintTxt">接口：${esc(OZ_MECH_API[p.mech]||'/v1/seller-actions/list')} · /v1/seller-actions/update/*（编辑）· /v1/seller-actions/products/add · delete · /v1/seller-actions/change-activity（启停）· /v1/seller-actions/archive（归档）。</p>`
 const left=`<div class="ozMkDetL">
  <div class="ozMkCard"><h4>优惠与状态</h4><dl class="ozMkKv"><dt>机制</dt><dd>${ozMechTag(p.mech)}</dd><dt>优惠</dt><dd><b>${ozPromoOffer(p)}</b></dd><dt>时间</dt><dd>${ozRangeTxt(p.from,p.to)}<br><small>${ozDaysTxt(p.from,p.to)}</small></dd><dt>状态</dt><dd>${ozBadge(p.status)}</dd><dt>所属店铺</dt><dd>${esc(ozShop(p.shop).name)}</dd></dl></div>
  <div class="ozMkCard"><h4>受众与地理</h4><dl class="ozMkKv"><dt>受众</dt><dd>${esc(audTxt)}</dd><dt>城市</dt><dd>${esc((geo.cities||[]).join('、')||'全部城市')}</dd><dt>仓库</dt><dd>${esc((geo.warehouses||[]).join('、')||'全部仓库')}</dd></dl></div>
  <div class="ozMkCard"><h4>促销归因（演示）</h4><dl class="ozMkKv"><dt>成交</dt><dd><b>${ozMoney(st.gmv||0)}</b></dd><dt>订单 / 买家</dt><dd>${ozNum(st.orders||0)} / ${ozNum(st.buyers||0)}</dd></dl></div>
 </div>`
 const moreBtn=`<button type="button" data-act="ozMkMore" data-key="promo:${esc(p.id)}">更多操作</button>`
 const acts=live?`<div class="actions"><button type="button" class="text" data-action="close">关闭</button>${moreBtn}<button type="button" data-act="ozPromoItems" data-key="${esc(p.id)}">管理商品清单</button><button type="button" data-act="ozPromoTgl" data-key="${esc(p.id)}">${p.status==='进行中'?'暂停促销':'启用促销'}</button><button type="button" class="primary" data-act="ozPromoEdit" data-key="${esc(p.id)}">编辑促销</button></div>`:`<div class="actions">${moreBtn}<button type="button" class="primary" data-action="close">关闭</button></div>`
 modal('我的促销 · '+esc(p.name),`<div class="ozMkDet">${left}<div class="ozMkDetR">${right}</div></div>${acts}`,true)
}
let ozPiOrig=[]
function ozPromoItemsModal(id){
 const p=ozDb.promos.find(x=>x.id===id);if(!p)return
 if(!['待开始','进行中','已暂停'].includes(p.status))return notify('已结束 / 已归档的促销不可再改商品清单'),true
 ozPiOrig=[...(p.items||[])]
 const ps=ozProdsOf(p.shop),cuts=['折扣','促销码'].includes(p.mech)
 const rows=ps.map(x=>{const np=ozPromoItemPrice(x,p),low=cuts&&np!=null&&np<x.minPrice,on=(p.items||[]).includes(x.offerId)&&!low;return `<label class="ozMkPick ${low?'off':''}" data-q="${esc((x.name+' '+x.offerId).toLowerCase())}"><input type="checkbox" name="ozPi" value="${esc(x.offerId)}" ${low?'disabled':''} ${on?'checked':''}><div><b>${esc(x.name)}</b><small>${esc(x.offerId)} · ${esc(ozVariantTxt(x))} · 现价 ${ozMoney(x.price)}${np!=null?' → 促销价 '+ozMoney(Math.max(0,np)):''} · 最低 ${ozMoney(x.minPrice)}</small></div>${np==null?'<span class="ozTag info">不按单品改价</span>':low?'<span class="ozTag bad">低于最低价，不可选</span>':'<span class="ozTag ok">可选</span>'}</label>`}).join('')
 modal('管理商品 · '+esc(p.name),`<p class="muted">${esc(ozShop(p.shop).name)} 的在售商品卡；保存后按差异提交（/v1/seller-actions/products/add · delete）。</p>
 <div class="ozMkPickBar"><span class="ozSearchIco">${icon('Search',14)}<input id="ozPiSearch" placeholder="搜索商品名 / offer_id"></span><span class="ozMkSelCnt" id="ozPiCnt"></span></div>
 <div class="ozMkPickList" id="ozPiList" style="max-height:320px">${rows||'<p class="muted" style="padding:8px">该店铺暂无在售商品卡。</p>'}</div>
 <input type="hidden" id="ozPromoId" value="${esc(p.id)}">
 <div class="actions"><span class="ozMkDiff" id="ozPiDiff"></span><button type="button" class="text" data-action="close">取消</button><button type="button" class="primary" id="ozPiSave" data-act="ozPromoItemsDo" data-key="${esc(p.id)}">保存商品清单</button></div>`,true)
 ozPiPickSync()
 return true
}

// —— 我的促销 · 新建 / 编辑向导（3 步：基本信息与机制 → 受众与地理 → 选择商品）——
let ozPromoWiz=null,ozPwInit='',ozPwConfirm=false
const ozPromoBlank=()=>{const ps=ozScoped().length?ozScoped():ozonShops();return {step:0,id:'',shop:ps[0].i,name:'',from:'12-16',to:'12-31',mech:'折扣',cmode:'pct',discount:10,amount:0,threshold:0,months:6,levels:[{amount:2000,discount:5},{amount:4000,discount:10}],codes:'',once:false,hide:false,audience:'all',audienceVal:'',cities:[],wh:[],items:[],err:null}}
const ozPwCodes=t=>String(t||'').split(/[\s,，;；]+/).map(x=>x.trim().toUpperCase()).filter(Boolean)
const ozPwSnap=w=>JSON.stringify({...w,step:0,err:null})
// 含促销 ID 的向导入口统一记初始快照，用来判断关闭时是否要提醒「内容不会保存」
const ozPwOpen=w=>{ozPromoWiz=w;ozPwInit=ozPwSnap(w);ozPwConfirm=false;ozPromoWizardModal()}
const ozPwPm=w=>({mech:w.mech,discount:(w.mech==='促销码'&&w.cmode==='amt')?0:(+w.discount||0)/100,amount:(w.mech==='促销码'&&w.cmode==='amt')?(+w.amount||0):0})
const ozPwCuts=w=>['折扣','促销码'].includes(w.mech)
const ozPwPriceOf=(w,p)=>ozPromoItemPrice(p,ozPwPm(w))
const ozPwOffer=w=>ozPromoOffer({mech:w.mech,discount:ozPwPm(w).discount,amount:ozPwPm(w).amount,threshold:+w.threshold||0,levels:(w.levels||[]).map(l=>({amount:+l.amount||0,discount:(+l.discount||0)/100})),months:+w.months||6})
// 日期控件的年份：基准年 2026；结束月日早于开始（跨年）时用 2027，避免出现「结束早于开始」
const ozPwDateVal=(w,which)=>{const y=which==='to'&&ozDD(w.to)<ozDD(w.from)?2027:2026;return y+'-'+(which==='from'?w.from:w.to)}
// 已选里促销价低于促销限制的商品名（保存前兜底校验）
function ozPwLowList(w){
 if(!ozPwCuts(w))return []
 const set=new Set(w.items||[])
 return ozProdsOf(+w.shop).filter(x=>set.has(x.offerId)).filter(x=>{const np=ozPwPriceOf(w,x);return np!=null&&np<x.minPrice}).map(x=>x.name)
}
// 平台拦截规则：同店 + 商品清单完全相同 + 日期重叠（已结束 / 已归档不占位）
function ozPwOverlap(w){
 const key=[...(w.items||[])].sort().join('|');if(!key||!w.from||!w.to)return null
 return ozDb.promos.find(p=>p.id!==w.id&&p.shop===+w.shop&&!['已结束','已归档'].includes(p.status)&&[...(p.items||[])].sort().join('|')===key&&ozDateOverlap(w.from,w.to,p.from,p.to))||null
}
const ozCodeErr=(shop,pid,raw)=>{
 const cs=ozPwCodes(raw)
 if(!cs.length)return '至少填写 1 张促销码'
 if(cs.length>10)return '同一促销最多 10 张促销码'
 if(cs.some(c=>!/^[A-Z0-9]{6,12}$/.test(c)))return '促销码需为 6–12 位字母或数字'
 if(new Set(cs).size!==cs.length)return '促销码不能重复'
 const dup=cs.find(c=>ozDb.promos.some(p=>p.id!==pid&&p.shop===shop&&(p.codes||[]).some(x=>x.code===c)))
 return dup?'该店铺已有相同促销码：'+dup:''
}
function ozPwRead(){
 const w=ozPromoWiz;if(!w)return
 const g=id=>{const el=document.getElementById(id);return el?el.value:null}
 const set=(k,id)=>{const v=g(id);if(v!==null)w[k]=v}
 if(g('ozPwShop')!==null)w.shop=+g('ozPwShop')
 set('name','ozPwName')
 const fd=g('ozPwFrom'),td=g('ozPwTo')
 if(fd!==null)w.from=fd?String(fd).slice(5):''
 if(td!==null)w.to=td?String(td).slice(5):''
 set('discount','ozPwDisc');set('amount','ozPwAmt');set('threshold','ozPwThr');set('months','ozPwMonths');set('codes','ozPwCodes');set('audienceVal','ozPwAudVal')
 if(g('ozPwOnce')!==null)w.once=g('ozPwOnce')==='1'
 if(g('ozPwHideSel')!==null)w.hide=g('ozPwHideSel')==='1'
 if(document.getElementById('ozPwLevels'))w.levels=[...document.querySelectorAll('#ozPwLevels [data-lv]')].map(row=>({amount:+row.querySelector('[data-lva]').value||0,discount:+row.querySelector('[data-lvd]').value||0}))
 if(w.mech==='促销码'){if(w.cmode==='pct')w.amount=0;else w.discount=0}
 const box=document.getElementById('ozPwItems')
 if(box){const valid=new Set(ozProdsOf(+w.shop).map(p=>p.offerId));w.items=[...box.querySelectorAll('input[name=ozPwItem]:checked')].map(x=>x.value).filter(x=>valid.has(x))}
}
function ozPwDaysTxt(w){
 if(!/^\d{2}-\d{2}$/.test(w.from||'')||!/^\d{2}-\d{2}$/.test(w.to||''))return ''
 const [a,b]=ozSpan(w.from,w.to);return `共 ${b-a} 天 · 最长 6 个月（约 ${OZ_PROMO_MAX_DAYS} 天）`
}
const ozPwErrHtml=(w,f)=>w.err&&w.err.field===f?`<p class="ozPwErr">${esc(w.err.msg)}</p>`:''
// 返回 {field,msg}：field 对应字段 id，用来做内联报错 + 聚焦
function ozPwErr(w,scope){
 if(scope===0){
  if(!String(w.name||'').trim())return {field:'name',msg:'请填写促销名称'}
  if(!/^\d{2}-\d{2}$/.test(w.from||'')||!/^\d{2}-\d{2}$/.test(w.to||''))return {field:'dates',msg:'请选择开始与结束日期'}
  const [a,b]=ozSpan(w.from,w.to);if(b-a>OZ_PROMO_MAX_DAYS)return {field:'dates',msg:`促销最长 6 个月（约 ${OZ_PROMO_MAX_DAYS} 天），当前共 ${b-a} 天`}
  const d=+w.discount||0,amt=+w.amount||0
  if(w.mech==='折扣'&&!(d>0&&d<90))return {field:'discount',msg:'折扣需在 1%–89% 之间'}
  if(w.mech==='订单总额折扣'){if(!(d>0&&d<90))return {field:'discount',msg:'折扣需在 1%–89% 之间'};if(!(+w.threshold>0))return {field:'threshold',msg:'请填写最低订单金额'}}
  if(w.mech==='促销码'){
   if(w.cmode==='pct'&&!(d>0&&d<90))return {field:'discount',msg:'折扣需在 1%–89% 之间'}
   if(w.cmode==='amt'&&!(amt>0))return {field:'amount',msg:'请填写固定立减金额'}
   const ce=ozCodeErr(+w.shop,w.id,w.codes);if(ce)return {field:'codes',msg:ce}
  }
  if(w.mech==='多级满额'){
   const lv=w.levels||[]
   if(lv.length<2||lv.length>4)return {field:'levels',msg:'多级满额需 2–4 级门槛'}
   for(let i=0;i<lv.length;i++){if(!(lv[i].amount>0))return {field:'levels',msg:'第 '+(i+1)+' 级门槛需大于 0'};if(!(lv[i].discount>0&&lv[i].discount<90))return {field:'levels',msg:'第 '+(i+1)+' 级折扣需在 1%–89%'}}
   for(let i=1;i<lv.length;i++){if(lv[i].amount<=lv[i-1].amount)return {field:'levels',msg:'阶梯门槛需逐级递增'};if(lv[i].discount<=lv[i-1].discount)return {field:'levels',msg:'阶梯折扣需逐级递增'}}
  }
 }
 if(scope===1&&w.audience!=='all'&&!String(w.audienceVal||'').trim())return {field:'audience',msg:w.audience==='segments'?'请填写人群分群名称':'请填写顾客名单说明'}
 if(scope===2){
  if(!(w.items||[]).length)return {field:'items',msg:'请至少选择 1 个促销商品'}
  const low=ozPwLowList(w);if(low.length)return {field:'items',msg:'以下商品促销价低于促销限制（最低价），请取消勾选或降低折扣：'+low.join('、')}
 }
 if(scope===3){const o=ozPwOverlap(w);if(o)return {field:'overlap',msg:`与促销「${o.name}」（${o.id}）商品清单完全相同且日期重叠，平台会拦截；请调整商品清单或日期`}}
 return null
}
function ozPwMechFields(w){
 const eh=f=>ozPwErrHtml(w,f)
 const dq=`<div class="ozMkQuickAdd" style="margin:0 0 4px">${[5,10,15,20,30,50].map(n=>`<button type="button" data-act="ozPwDiscQ" data-key="${n}">${n}%</button>`).join('')}<small class="ozMkHint">填 10 即 –10%（约 9 折）</small></div>`
 if(w.mech==='折扣')return `<div class="ozModalRow narrow"><label>折扣 (%)<input id="ozPwDisc" type="number" min="1" max="89" value="${esc(w.discount)}">${eh('discount')}</label></div>${dq}`
 if(w.mech==='订单总额折扣')return `<div class="ozModalRow narrow"><label>折扣 (%)<input id="ozPwDisc" type="number" min="1" max="89" value="${esc(w.discount)}">${eh('discount')}</label><label>最低订单金额 (₽)<input id="ozPwThr" type="number" min="0" value="${esc(w.threshold)}">${eh('threshold')}</label></div>${dq}`
 if(w.mech==='促销码')return `<p class="ozMkFieldLbl">优惠方式</p>
  <div class="ozSeg"><button type="button" class="${w.cmode==='pct'?'on':''}" data-act="ozPwCm" data-key="pct">按折扣 %</button><button type="button" class="${w.cmode==='amt'?'on':''}" data-act="ozPwCm" data-key="amt">固定立减 ₽</button></div>
  <div class="ozModalRow narrow">${w.cmode==='pct'?`<label>折扣 (%)<input id="ozPwDisc" type="number" min="1" max="89" value="${esc(w.discount)}">${eh('discount')}</label>`:`<label>固定立减 (₽)<input id="ozPwAmt" type="number" min="1" value="${esc(w.amount)}">${eh('amount')}</label>`}<label>订单门槛 (₽，0 = 无门槛)<input id="ozPwThr" type="number" min="0" value="${esc(w.threshold)}"></label></div>
  <div class="ozModalRow narrow"><label>激活次数<select id="ozPwOnce"><option value="0" ${!w.once?'selected':''}>不限次数（所有买家可多次使用）</option><option value="1" ${w.once?'selected':''}>每位买家限用一次</option></select></label><label>买家端展示<select id="ozPwHideSel"><option value="0" ${!w.hide?'selected':''}>展示在商品卡</option><option value="1" ${w.hide?'selected':''}>隐藏（仅定向发送）</option></select></label></div>
  <p class="ozMkFieldLbl">促销码（6–12 位字母或数字，每行一个，最多 10 张；小写会自动转大写）</p>
  <textarea id="ozPwCodes" rows="3" placeholder="例如 WINTER15">${esc(w.codes)}</textarea>${eh('codes')}`
 if(w.mech==='多级满额')return `<div id="ozPwLevels">${(w.levels||[]).map((l,i)=>`<div class="ozModalRow narrow" data-lv><label>第 ${i+1} 级门槛 (₽)<input ${i===0?'id="ozPwLv0" ':''}data-lva type="number" value="${esc(l.amount)}"></label><label>第 ${i+1} 级折扣 (%)<input data-lvd type="number" value="${esc(l.discount)}"></label></div>`).join('')}</div>${eh('levels')}
  <div class="ozMkQuickAdd" style="margin-top:0">${(w.levels||[]).length<4?`<button type="button" data-act="ozPwLvAdd">+ 添加一级</button>`:''}${(w.levels||[]).length>2?`<button type="button" data-act="ozPwLvDel">− 减少一级</button>`:''}</div>`
 return `<div class="ozModalRow narrow"><label>分期期数<select id="ozPwMonths">${[3,6,12].map(n=>`<option value="${n}" ${+w.months===n?'selected':''}>${n} 期免息</option>`).join('')}</select></label></div>`
}
const OZ_AUD=[['all','所有买家'],['segments','人群分群'],['list','顾客名单']]
function ozPromoWizardModal(){
 const w=ozPromoWiz;if(!w)return
 const ps=ozScoped().length?ozScoped():ozonShops()
 if(!ps.some(s=>s.i===+w.shop))w.shop=ps[0].i
 w.shop=+w.shop
 const eh=f=>ozPwErrHtml(w,f)
 const STEP_NAMES=['基本信息与机制','受众与地理','选择商品']
 const steps=`<div class="ozStep">${STEP_NAMES.map((s,i)=>`<button type="button" class="${i===w.step?'on':''}${i<w.step?' done':''}" ${i<w.step?`data-act="ozPwGo" data-key="${i}"`:'disabled'}>${i+1}. ${s}</button>${i<STEP_NAMES.length-1?'<span class="ozStepArrow">→</span>':''}`).join('')}</div>`
 const banner=w.err&&w.err.scope===w.step?`<div class="ozFormErr">${esc(w.err.msg)}</div>`:''
 let body=''
 const foot=(left,right)=>`<div class="ozMkFoot"><span>${left}</span><div class="ozMkFootBtns">${right}</div></div>`
 const footNote=w.id?'保存后约 12 小时在买家端生效；结束后不可延长或重启。':'创建后约 12 小时在买家端生效；结束后不可延长或重启。'
 if(w.step===0){
  const locked=!!w.id
  const shopField=locked?`<label>店铺<input value="${esc(ozShop(w.shop).name)}" disabled></label>`:`<label>店铺${ozShopSelect('ozPwShop',w.shop)}</label>`
  body=`${banner}<div class="ozModalRow"><label>促销名称<input id="ozPwName" value="${esc(w.name)}" placeholder="例如 冬季耳机 9 折" maxlength="60">${eh('name')}</label>${shopField}</div>
   <p class="ozMkFieldLbl">促销机制${locked?'<span class="ozMkLockTip">机制创建后不可更换，如需改机制请新建促销</span>':''}</p>
   <div class="ozMechCards">${OZ_MECHS.map(m=>`<button type="button" class="ozMechCard ${w.mech===m?'on':''}${locked&&w.mech!==m?' locked':''}" ${locked?'disabled':''} data-act="ozPwMech" data-key="${esc(m)}"><b>${esc(m)}</b><small>${esc(OZ_MECH_DESC[m]||'')}</small></button>`).join('')}</div>
   <div class="ozModalRow narrow"><label>开始日期<input type="date" id="ozPwFrom" value="${ozPwDateVal(w,'from')}"></label><label>结束日期<input type="date" id="ozPwTo" value="${ozPwDateVal(w,'to')}"></label></div>
   <p class="hintTxt" id="ozPwDays">${ozPwDaysTxt(w)}</p>${eh('dates')}
   ${ozPwMechFields(w)}
   ${foot(footNote,`<button type="button" class="text" data-act="ozPwCloseAsk">取消</button><button type="button" class="primary" data-act="ozPwStep" data-key="1">下一步：受众与地理</button>`)}`
 }else if(w.step===1){
  const cityCand=OZ_CITIES.filter(c=>!(w.cities||[]).includes(c))
  const whAll=[...new Set(ozWarehouses.map(x=>x.name))],whCand=whAll.filter(c=>!(w.wh||[]).includes(c))
  const cityBox=`<div class="ozChipIn" id="ozPwCityBox">${(w.cities||[]).map(c=>`<span class="ozTag info">${esc(c)}<button type="button" class="ozChipX" data-act="ozPwCityDel" data-key="${esc(c)}" aria-label="取消该城市">×</button></span>`).join('')}<input id="ozPwCityIn" list="ozPwCityList" placeholder="输入或选择城市名后回车" autocomplete="off"></div>
   <datalist id="ozPwCityList">${cityCand.map(c=>`<option value="${esc(c)}"></option>`).join('')}</datalist>
   <div class="ozMkQuickAdd">${cityCand.map(c=>`<button type="button" data-act="ozPwCityAdd" data-key="${esc(c)}">+ ${esc(c)}</button>`).join('')}</div>`
  const whBox=`<div class="ozChipIn" id="ozPwWhBox">${(w.wh||[]).map(c=>`<span class="ozTag warn">${esc(c)}<button type="button" class="ozChipX" data-act="ozPwWhDel" data-key="${esc(c)}" aria-label="取消该仓库">×</button></span>`).join('')}<input id="ozPwWhIn" list="ozPwWhList" placeholder="输入或选择仓库名后回车" autocomplete="off"></div>
   <datalist id="ozPwWhList">${whCand.map(c=>`<option value="${esc(c)}"></option>`).join('')}</datalist>
   <div class="ozMkQuickAdd">${whCand.map(c=>`<button type="button" data-act="ozPwWhAdd" data-key="${esc(c)}">+ ${esc(c)}</button>`).join('')}</div>`
  body=`${banner}<p class="ozMkFieldLbl">受众</p>
   <div class="ozSeg">${OZ_AUD.map(([v,l])=>`<button type="button" class="${w.audience===v?'on':''}" data-act="ozPwAud" data-key="${v}">${l}</button>`).join('')}</div>
   ${w.audience!=='all'?`<div class="ozModalRow narrow"><label>${w.audience==='segments'?'分群名称':'名单说明'}<input id="ozPwAudVal" value="${esc(w.audienceVal)}" placeholder="${w.audience==='segments'?'例如 美妆工具复购人群':'例如 老客名单 · 12 月家居专场'}">${eh('audience')}</label></div>`:''}
   <p class="ozMkFieldLbl">地理范围 · 城市（留空 = 全部城市；仅支持 Ozon 主要城市，从候选中选）</p>${cityBox}
   <p class="ozMkFieldLbl">发货仓库（留空 = 全部仓库；从本店仓库中选）</p>${whBox}
   ${foot('受众与地理只决定哪些买家、哪些地区的商品能用上该促销；留空即全量生效。',`<button type="button" class="text" data-act="ozPwStep" data-key="0">上一步</button><button type="button" class="primary" data-act="ozPwStep" data-key="2">下一步：选择商品</button>`)}`
 }else{
  const cuts=ozPwCuts(w)
  const rows=psAll=>psAll.map(x=>{
   const np=ozPwPriceOf(w,x),low=cuts&&np!=null&&np<x.minPrice,on=(w.items||[]).includes(x.offerId)&&!low
   return `<label class="ozMkPick ${low?'off':''}" data-q="${esc((x.name+' '+x.offerId).toLowerCase())}"><input type="checkbox" name="ozPwItem" value="${esc(x.offerId)}" ${low?'disabled':''} ${on?'checked':''} data-np="${np!=null?Math.max(0,np):''}"><div><b>${esc(x.name)}</b><small>${esc(x.offerId)} · 现价 ${ozMoney(x.price)}${np!=null?' → 促销价 '+ozMoney(Math.max(0,np)):''} · 最低 ${ozMoney(x.minPrice)}</small></div>${np==null?'<span class="ozTag info">不按单品改价</span>':low?'<span class="ozTag bad">低于最低价，不可选</span>':'<span class="ozTag ok">可选</span>'}</label>`
  }).join('')
  const sum=`<div class="ozPwSum" id="ozPwSum"><span>店铺 <b>${esc(ozShop(w.shop).name)}</b></span><span>机制 <b>${esc(w.mech)}</b></span><span>优惠 <b>${esc(ozPwOffer(w))}</b></span><span>时间 <b>${ozRangeTxt(w.from,w.to)}</b></span>${w.mech==='促销码'?`<span>促销码 <b>${ozPwCodes(w.codes).length} 张</b></span>`:''}<span id="ozPwSumPick">已选 <b>0</b> 个商品</span></div>`
  body=`${banner}<p class="muted">${esc(ozShop(w.shop).name)} 的在售商品卡；${cuts?'促销价低于促销限制（最低价）的不可选。':'该机制不按单品改价，全部在售商品可选。'}</p>
   <div class="ozMkPickBar"><span class="ozSearchIco">${icon('Search',14)}<input id="ozPwSearch" placeholder="搜索商品名 / offer_id"></span><button type="button" class="ozOlQuick" id="ozPwAllBtn" data-act="ozPwAll">全选可选</button><button type="button" class="ozOlQuick" data-act="ozPwClear">清空已选</button><span class="ozMkSelCnt" id="ozPwSelCnt"></span></div>
   <div class="ozMkPickList" id="ozPwItems">${rows(ozProdsOf(w.shop))||'<p class="muted" style="padding:8px">该店铺暂无在售商品卡。</p>'}</div>
   ${eh('items')}
   ${sum}${eh('overlap')}
   <p class="hintTxt">保存后按差异提交 /v1/seller-actions/products/add 与 delete；结束后商品会以促销价在买家端生效。</p>
   ${foot('核对上方摘要后提交；同一批商品与另一清单完全相同的促销日期重叠会被平台拦截。',`<button type="button" class="text" data-act="ozPwStep" data-key="1">上一步</button><button type="button" class="primary" data-act="ozPwSave">${w.id?'保存修改':'创建促销'}</button>`)}`
 }
 modal((w.id?'编辑促销 · '+esc(w.id)+' · ':'新建促销 · ')+esc(w.name||w.mech),steps+body,true)
 if(w.step===2)ozPwPickSync()
 if(w.err&&w.err.scope===w.step){
  const fid={name:'ozPwName',dates:'ozPwFrom',discount:'ozPwDisc',amount:'ozPwAmt',threshold:'ozPwThr',codes:'ozPwCodes',levels:'ozPwLv0',audience:'ozPwAudVal'}[w.err.field]
  const el=fid&&document.getElementById(fid)
  if(el)try{el.focus({preventScroll:true});el.scrollIntoView({block:'nearest'})}catch(_){}
 }
}
function ozPwPickSync(){
 const box=document.getElementById('ozPwItems');if(!box)return
 const all=[...box.querySelectorAll('input[name=ozPwItem]')],enAll=all.filter(x=>!x.disabled)
 const vis=all.filter(x=>x.closest('.ozMkPick').style.display!=='none'),en=vis.filter(x=>!x.disabled),selVis=en.filter(x=>x.checked)
 const c=document.getElementById('ozPwSelCnt');if(c)c.innerHTML=`当前筛选：已选 <b>${selVis.length}</b> / 可选 ${en.length}`
 const b=document.getElementById('ozPwAllBtn');if(b)b.textContent=(en.length&&en.every(x=>x.checked))?'取消全选':'全选可选'
 const s=document.getElementById('ozPwSumPick')
 if(s){
  const selAll=enAll.filter(x=>x.checked),nps=selAll.map(x=>x.dataset.np).filter(v=>v!==''&&v!==undefined).map(Number)
  s.innerHTML=!selAll.length?'已选 <b>0</b> 个商品':(nps.length?`已选 <b>${selAll.length}</b> 个商品 · 促销价 <b>${ozMoney(Math.min(...nps))} ~ ${ozMoney(Math.max(...nps))}</b>`:`已选 <b>${selAll.length}</b> 个商品 · 不按单品改价`)
 }
}

// ================= 促销码（我的促销 · 促销码机制） =================
// 促销码 = 卖家「我的促销 · 促销码机制」自建码 + Ozon 平台活动里「促销码」机制发放的码（平台码只读，不能改码）
function ozCodeRows(){
 const out=[]
 // 平台活动码排在前面，第一页就能看到「平台发放、只读」的对照样本
 ozDb.actions.filter(a=>a.mech==='促销码'&&a.pcode).forEach(a=>{const c=a.pcode;out.push({src:'platform',a,c:{code:c.code,used:c.used||0,once:!!c.once,hidden:!!c.hidden}})})
 ozDb.promos.filter(p=>p.mech==='促销码'&&ozInScope(p.shop)).forEach(p=>(p.codes||[]).forEach(c=>out.push({src:'seller',p,c})))
 return out
}
const ozCodeOwner=x=>x.src==='seller'?x.p:x.a
const ozCodeOffer=x=>x.src==='seller'?ozPromoOffer(x.p):`–${Math.round((+x.a.pcode.discount||x.a.discount||0)*100)}%${+x.a.pcode.threshold>0?' · 满 '+ozMoney(x.a.pcode.threshold):''}`
const OZ_CODE_SRC=[['seller','卖家促销码'],['platform','平台活动码']]
function ozCodePage(){
 const f=state.ozCpF||'',src=state.ozCpSrc||'',q=(state.ozQ||'').trim().toLowerCase()
 const all=ozCodeRows()
 const kw=q.split(/\s+/).filter(Boolean)
 const hit=x=>{const o=ozCodeOwner(x);return !kw.length||kw.every(w=>[x.c.code,o.name,o.id,x.src==='platform'?'平台活动码 platform':(ozShop(o.shop).short+' 卖家促销码')].join(' ').toLowerCase().includes(w))}
 const list=all.filter(x=>(!src||x.src===src)&&hit(x)).filter(x=>!f||ozCodeOwner(x).status===f)
 const pg=ozPage(list,5),cnt=s=>all.filter(x=>ozCodeOwner(x).status===s).length
 const nSeller=all.filter(x=>x.src==='seller').length,nPlat=all.length-nSeller
 const used=all.reduce((a,x)=>a+(x.c.used||0),0)
 const stats=ozM2Stats([['进行中',cnt('进行中'),'on','买家端生效中','进行中'],['待开始',cnt('待开始'),'info','未到开始日期','待开始'],['已暂停',cnt('已暂停'),'warn','暂停期间不可核销','已暂停'],['已结束',cnt('已结束'),'off','已过期，不可再改码','已结束'],['已归档',cnt('已归档'),'off','随所属促销留痕','已归档']],'ozCpF')
 const cards=pg.rows.length?`<div class="ozM2List">${pg.rows.map(x=>{
  const o=ozCodeOwner(x),isSeller=x.src==='seller',stCls=ozM2StCls(o.status)
  const editable=isSeller&&['待开始','进行中','已暂停'].includes(o.status)
  const pc=isSeller?null:(o.pcode||{}),limit=isSeller?0:(+pc.limit||0),usedN=x.c.used||0
  // 票面面值：卖家码按机制取立减金额或折扣 %；平台码取平台配置的折扣
  const val=isSeller?(o.mech==='促销码'&&+o.amount>0?ozMoney(o.amount):Math.round((+o.discount||0)*100)+'%'):Math.round((+pc.discount||o.discount||0)*100)+'%'
  const rule=x.src==='seller'
   ?`所属促销 <b>${esc(o.name)}</b> · ${ozPromoOffer(o)} · ${x.c.once?'每位买家限用一次':'不限次数'}${x.c.hidden?' · 隐藏（不在商品卡展示）':' · 商品卡公开展示'}`
   :`所属平台活动 <b>${esc(o.name)}</b> · 平台生成并统一发放 · ${x.c.once?'每位买家限用一次':'不限次数'}${x.c.hidden?' · 隐藏（不在商品卡展示）':' · 商品卡公开展示'} · 卖家只读（不能改码）`
  const prog=limit?`<span class="ozM2Prog"><span class="ozM2Bar"><i class="on" style="width:${Math.min(100,Math.round(usedN/limit*100))}%"></i></span>已核销 ${ozNum(usedN)} / ${ozNum(limit)}</span>`:`<span class="ozM2Used">已核销 <b>${ozNum(usedN)}</b> 次</span>`
  const ops=[
   editable?ozM2Op('改码','ozCodeEdit',o.id):'',
   isSeller?ozM2Op('查看','ozDetail',o.id,{kind:'promo'}):ozM2Op('查看活动','ozDetail',o.id,{kind:'action'}),
   ozM2More((isSeller?'code:':'pcode:')+o.id)
  ].filter(Boolean).join('')
  const meta=isSeller
   ?`<span class="ozM2Shop" title="${esc(ozShop(o.shop).name)}"><i class="ozM2ShopPill">${esc(ozShop(o.shop).short)}</i>${esc(ozShop(o.shop).name)}</span><span class="ozM2Owner"><b>${esc(o.name)}</b><code>${esc(o.id)}</code></span>${ozM2Time(o.from,o.to,o.status)}`
   :`<span class="ozM2Shop"><i class="ozM2ShopPill platform">OZ</i>Ozon 平台发放</span><span class="ozM2Owner"><b>${esc(o.name)}</b><code>${esc(o.id)}</code></span>${ozM2Time(o.from,o.to,o.status)}`
  return `<article class="ozM2Card ${stCls}">
   <div class="ozM2CardHead">
    <div class="ozM2CardTitle"><span class="ozM2Badge ${stCls}">${o.status}</span><span class="ozM2Kind ${isSeller?'k-seller':'k-platform'}">${isSeller?'卖家促销码':'平台活动码'}</span><h3 class="ozM2CodeTitle">${esc(x.c.code)}</h3><button type="button" class="ozM2Copy" data-act="ozCopy" data-key="${esc(x.c.code)}" title="复制促销码" aria-label="复制促销码">${icon('Copy',13)}</button></div>
    <div class="ozM2OpsRow">${ops}</div>
   </div>
   <div class="ozM2CardMeta">${meta}</div>
   <div class="ozM2Ticket"><div class="ozM2TicketVal"><b>${val}</b><small>${isSeller?'卖家促销码':'平台活动码'}</small></div><div class="ozM2TicketInfo"><div class="ozM2TicketRule">${rule}</div><div class="ozM2TicketCode">${prog}</div></div></div>
  </article>`
 }).join('')}</div>${pg.pages>1?ozM2Pager(pg):''}`
  :ozM2Empty('当前筛选下没有促销码','换个筛选条件，或清空筛选查看全部；新建促销码请在「我的促销」新建促销并选择促销码机制。',(f||q||src)?`<button type="button" class="primary" data-act="ozMkClear">清空筛选</button>`:link('ozon/营销活动/我的促销','去我的促销新建','primary'))
 const filters=ozM2Sel('ozCpSrc','来源',src,[['','全部来源'],...OZ_CODE_SRC])
 const info=ozM2Info('GET /v1/seller-actions/list · /v1/actions','促销码页聚合两类码：卖家在「我的促销 → 促销码」机制里自建的码（可改码 / 加码 / 启停），以及 Ozon 平台活动里「促销码」机制由平台生成并统一发放的码（只能查看活动，不能改码）。新建统一走「我的促销 → 新建促销 → 促销码」。','<b>卖家促销码 /v1/seller-actions/create/voucher · update/voucher · change-activity；平台活动码 /v1/actions · /v1/actions/products/activate</b><p>卖家「改码」走 /v1/seller-actions/update/voucher：旧码立即失效，同码的已核销次数保留；平台活动码没有改码接口，只能查看活动与报名商品。</p>')
 return ozMkHead('促销码',`共 ${all.length} 张（卖家促销码 ${nSeller} · 平台活动码 ${nPlat}）· 进行中 ${cnt('进行中')} · 累计核销 ${ozNum(used)} 次`,link('ozon/营销活动/我的促销','去我的促销新建'))+
  info+stats+ozM2Toolbar({filters,ph:'搜索促销码 / 所属促销 / ID',clear:!!(f||q||src),scope:`数据范围：${ozScoped().length} 家已授权店铺（平台活动码由 Ozon 平台统一发放）`,show:`显示 ${list.length} / ${all.length} 张码`})+cards+
  '<p class="hintTxt">券后价不得低于促销限制（最低价）；同一批商品与另一促销的码、时间重叠会被平台拦截；卖家「改码」走 /v1/seller-actions/update/voucher，旧码立即失效、同码的已核销次数保留；平台活动码只能查看与报名商品。</p>'
}
function ozCodeEditModal(pid){
 const p=ozDb.promos.find(x=>x.id===pid);if(!p||p.mech!=='促销码')return
 if(!['待开始','进行中','已暂停'].includes(p.status))return notify('已结束 / 已归档的促销不可再改码'),true
 const c0=(p.codes||[])[0]||{}
 modal('管理促销码 · '+esc(p.name),`<p class="muted">${esc(ozShop(p.shop).name)} · ${esc(p.id)}。删掉旧码即失效；相同促销码的已核销次数保留。</p>
 <div class="ozModalRow"><label>促销码（6–12 位字母或数字，每行一个，最多 10 张；小写自动转大写）<textarea id="ozCdCodes" rows="4">${esc((p.codes||[]).map(c=>c.code).join('\n'))}</textarea></label></div>
 <p class="ozPwErr" id="ozCdErr" hidden></p><p class="hintTxt" id="ozCdPrev"></p>
 <div class="ozModalRow"><label>激活次数<select id="ozCdOnce"><option value="0" ${!c0.once?'selected':''}>不限次数（所有买家可多次使用）</option><option value="1" ${c0.once?'selected':''}>每位买家限用一次</option></select></label><label>买家端展示<select id="ozCdHide"><option value="0" ${!c0.hidden?'selected':''}>展示在商品卡</option><option value="1" ${c0.hidden?'selected':''}>隐藏（仅定向发送）</option></select></label></div>
 <p class="hintTxt">以上两项对本次提交的全部促销码统一生效。</p>
 <input type="hidden" id="ozCdPid" value="${esc(p.id)}">
 <div class="actions"><button type="button" class="text" data-action="close">取消</button><button type="button" class="primary" id="ozCdSave" data-act="ozCodeDo">保存促销码</button></div>`,true)
 ozCdLive()
 return true
}
function ozCdLive(){
 const p=ozDb.promos.find(x=>x.id===((document.getElementById('ozCdPid')||{}).value));if(!p)return
 const raw=(document.getElementById('ozCdCodes')||{}).value||'',err=ozCodeErr(p.shop,p.id,raw),cs=ozPwCodes(raw)
 const e=document.getElementById('ozCdErr');if(e){e.hidden=!err;e.textContent=err||''}
 const pv=document.getElementById('ozCdPrev');if(pv)pv.textContent=err?'':('解析到 '+cs.length+' 张：'+cs.join('、'))
 const sb=document.getElementById('ozCdSave');if(sb)sb.disabled=!!err
}

// ================= 批量策略（Tengo 自研，非平台 API） =================
// 策略绑定明确的「报名目标」：平台活动（activityId）/ 我的促销（promoId）；运行前先确认，轮次记录写入目标与新增数
function ozStTargetInfo(s){
 if(s.target==='平台活动'){
  const a=s.activityId?ozDb.actions.find(x=>x.id===s.activityId):null
  if(!a)return {name:s.activityName||'未指定目标活动',missing:true,ended:false}
  return {obj:a,name:a.name,ended:a.status==='已结束',clear:!!a.clear,disc:a.discount,idx:a.idx,note:`${a.from} ~ ${a.to} · ${a.status}`}
 }
 const p=s.promoId?ozDb.promos.find(x=>x.id===s.promoId):null
 if(!p)return {name:'未指定目标促销',missing:true,ended:false}
 return {obj:p,name:p.name,ended:['已结束','已归档'].includes(p.status),clear:false,disc:p.discount||0,status:p.status,note:`${p.from} ~ ${p.to} · ${p.status}`}
}
const ozStSt=s=>s.status==='已完成'||ozStTargetInfo(s).ended?'已完成':s.status
const ozStTag2=cur=>ozTag(cur,cur==='运行中'?'ok':cur==='已暂停'?'warn':'')
// 试算口径对齐 Ozon 活动规则：已上架 → 是否已在清单 → 库存区间 → 活动价 ≥ 促销限制（清仓活动不受限）→ 同期重叠提示
function ozStEval(s){
 const t=ozStTargetInfo(s),disc=+s.discount||0
 return (s.skus||[]).map(o=>{
  const p=ozDb.products.find(x=>x.shop===s.shop&&x.offerId===o)
  if(!p)return {offerId:o,p:null,ok:false,why:'商品卡不存在'}
  const base={offerId:o,p,stk:ozStockOf(p),ap:Math.round(p.price*(1-disc))}
  if(t.missing)return {...base,ok:false,why:t.name}
  if(t.ended)return {...base,ok:false,why:(s.target==='平台活动'?'目标活动':'目标促销')+'已结束'}
  if(p.audit!=='已上架')return {...base,ok:false,why:'未上架（'+p.audit+'）'}
  if(s.target==='平台活动'&&(t.obj.members||[]).some(m=>m.shop===s.shop&&m.offerId===o))return {...base,ok:false,joined:true,why:'已在目标活动，无需重复加入'}
  if(s.target==='我的促销'&&(t.obj.items||[]).includes(o))return {...base,ok:false,joined:true,why:'已在促销商品清单'}
  if(base.stk<(+s.minStock||0))return {...base,ok:false,why:'库存低于下限（'+base.stk+' < '+s.minStock+'）'}
  if(base.stk>(+s.stockCap||9999))return {...base,ok:false,why:'库存超上限（'+base.stk+' > '+s.stockCap+'）'}
  if(!t.clear&&base.ap<p.minPrice)return {...base,ok:false,why:'活动价低于促销限制（'+ozMoney(base.ap)+' < '+ozMoney(p.minPrice)+'）'}
  let warn=''
  if(s.target==='平台活动'){
   const hit=ozDb.actions.find(o=>o.id!==t.obj.id&&o.status!=='已结束'&&ozDateOverlap(t.obj.from,t.obj.to,o.from,o.to)&&(o.members||[]).some(m=>m.shop===s.shop&&m.offerId===o))
   if(hit)warn='同期「'+hit.name+'」时间重叠，买家端取最低价'
  }
  return {...base,ok:true,warn,why:'可报名'}
 })
}
function ozStrategyBody(all){
 const f=state.ozStF||'',q=(state.ozQ||'').toLowerCase()
 const base=all.filter(s=>!q||[s.name,s.id,s.skus.join(' '),ozStTargetInfo(s).name].join(' ').toLowerCase().includes(q))
 const list=f?base.filter(s=>ozStSt(s)===f):base
 const pg=ozPage(list,10),cnt=s=>base.filter(x=>ozStSt(x)===s).length
 const rows=pg.rows.map(s=>{
  const r=(s.rounds||[])[0],ev=ozStEval(s),ok=ev.filter(x=>x.ok).length,on=s.status==='运行中',cur=ozStSt(s),t=ozStTargetInfo(s)
  const rTxt=r?`${esc(r.at)} · 提交 ${r.submitted} / 跳过 ${r.skipped}`:'尚未运行'
  return [
   `<b class="ozMkName ozNS" title="${esc(s.name)}">${esc(s.name)}</b><div class="ozOlMeta ozNS"><code>${esc(s.id)}</code><span>每 ${s.interval} 分钟</span></div>`,
   ozShopCell(s.shop),
   `<div class="ozOlMeta ozNS" style="margin-top:0"><span class="ozTag ${s.target==='平台活动'?'info':'warn'}">${esc(s.target)}</span><b class="ozStTgtName" title="${esc(t.name)}">${esc(t.name)}</b></div><span class="ozOlSub ozNS" title="折扣 ${Math.round(s.discount*100)}%${t.clear?' · 清仓不检查最低价':''}">折扣 ${Math.round(s.discount*100)}%${t.clear?' · 清仓':''}${t.missing?' · 目标缺失':''}</span>`,
   `<b class="ozNS">${s.minStock}–${s.stockCap}</b><span class="ozOlSub ozNS">指定 SKU ${s.skus.length} 个</span>`,
   `<span class="ozOlSub ozNS" style="margin-top:0" title="${esc(rTxt)}">${rTxt}</span><span class="ozOlSub ozNS">试算可报名 <b>${ok}</b> / ${ev.length}</span>`,
   `<div class="ozMkSwWrap"><button type="button" class="ozSwitch ${on?'on':''}" data-act="ozStTgl" data-key="${esc(s.id)}" aria-label="${on?'暂停策略':'恢复策略'}" title="${on?'暂停策略':cur==='已完成'?'策略已完成':'恢复策略'}" ${cur==='已完成'?'disabled':''}><i></i></button>${ozTag(cur,cur==='运行中'?'ok':cur==='已暂停'?'warn':'')}</div>`,
   ozActs([...(cur==='运行中'?[ozMkP('运行一轮','ozStRun',s.id)]:[]),ozMkQ('编辑','ozStEdit',s.id),ozMkMoreBtn('st:'+s.id)])
  ]
 })
 const chips=[['','全部 '+base.length],['运行中','运行中 '+cnt('运行中')],['已暂停','已暂停 '+cnt('已暂停')],['已完成','已完成 '+cnt('已完成')]].map(([v,l])=>ozChip('ozStF',v,l,f)).join('')
 return ozOlBar(chips,'','搜索策略名称 / ID / 目标 / SKU')+
 (pg.rows.length?`<article class="card ozOlCard ozTidy">${ozOlTable(['auto','112px','200px','120px','180px','122px','184px'],['策略','店铺','报名目标 · 折扣','库存区间 · SKU','最近一轮 · 试算','状态','操作'],rows)}${ozPager(pg)}
 <p class="hintTxt">策略驱动：只投策略绑定的目标（平台活动走 /v1/actions/products/activate，我的促销走 /v1/seller-actions/products/add）；逐个校验「已上架 → 已在清单 → 库存区间 → 活动价 ≥ 促销限制（清仓活动例外）」，确认后提交，跳过原因写入轮次记录；目标结束后自动置「已完成」。</p></article>`
 :empty('当前筛选下没有批量策略'))
}
function ozStrategyModal(id){
 const s=ozDb.strategies.find(x=>x.id===id);if(!s)return
 const ev=ozStEval(s),t=ozStTargetInfo(s),cur=ozStSt(s),ok=ev.filter(x=>x.ok).length
 const act=cur==='运行中'?`<button type="button" class="primary" data-act="ozStRun" data-key="${esc(s.id)}">运行一轮</button>`:''
 const tgl=cur==='已完成'?'':`<button type="button" data-act="ozStTgl" data-key="${esc(s.id)}">${cur==='运行中'?'暂停策略':'恢复策略'}</button>`
 modal('批量策略 · '+esc(s.name),ozKvTable([
  ['策略 ID / 店铺',`${esc(s.id)} · ${esc(ozShop(s.shop).name)} · ${ozTag(cur,cur==='运行中'?'ok':cur==='已暂停'?'warn':'')}`],
  ['报名目标',`${ozTag(s.target,s.target==='平台活动'?'info':'warn')} <b>${esc(t.name)}</b>${t.note?' · '+esc(t.note):''}${t.clear?' · 清仓（活动价可低于最低价）':''}${t.idx?' · 价格指数'+esc(t.idx):''}${t.missing?' · 目标缺失':''}`],
  ['折扣 / 库存 / 间隔',`<b>${Math.round(s.discount*100)}%</b> · 库存 ${s.minStock}–${s.stockCap} · 每 ${s.interval} 分钟`],
  ['指定 SKU',(s.skus||[]).map(x=>esc(x)).join('、')||'—']
  ])+`<h4 class="apiDocSec">当前试算（可提交 ${ok} / ${ev.length}）</h4>`+table(['商品卡','店铺','现价','活动价','可售库存','促销限制','判定'],ev.map(x=>[`<b>${esc(x.p?x.p.name:x.offerId)}</b><br><small>${esc(x.offerId)}</small>`,ozShopCell(s.shop),x.p?ozMoney(x.p.price):'—',x.p&&x.ap?`<b>${ozMoney(x.ap)}</b>`:'—',x.p?ozNum(x.stk):'—',x.p?ozMoney(x.p.minPrice):'—',x.ok?(x.warn?`<span class="ozTag warn" title="${esc(x.warn)}">可报名 · 同期重叠</span>`:ozTag('可报名','ok')):ozTag(x.why,x.joined?'warn':'bad')]))+
 `<h4 class="apiDocSec">最近轮次</h4>`+((s.rounds||[]).length?table(['时间','目标','扫描','提交','跳过','跳过原因'],s.rounds.slice(0,5).map(r=>[esc(r.at),esc(r.target||t.name),r.scanned,r.submitted,r.skipped,esc((r.reasons||[]).join('、')||'—')])):'<p class="muted">尚未运行。</p>')+
 `<p class="hintTxt">接口：${s.target==='平台活动'?'平台活动走 /v1/actions/products/activate':'我的促销走 /v1/seller-actions/products/add'}；策略与轮询由 Tengo 编排，非 Ozon 原生能力。</p>
 <div class="actions"><button type="button" class="text" data-action="close">关闭</button><button type="button" data-act="ozStEdit" data-key="${esc(s.id)}">编辑策略</button>${tgl}<button type="button" data-act="ozStCopy" data-key="${esc(s.id)}">复制为新策略</button>${act}</div>`,true)
}
function ozStTglAsk(id){
 const s=ozDb.strategies.find(x=>x.id===id);if(!s)return
 const cur=ozStSt(s)
 if(cur==='已完成')return notify('目标已结束，策略已完成为「已完成」，无需切换状态')
 const t=ozStTargetInfo(s),n=(s.rounds||[])[0]?(s.rounds[0].submitted||0):0
 const pausing=cur==='运行中'
 modal((pausing?'暂停策略':'恢复策略')+' · '+esc(s.name),`${ozKvTable([
   ['策略 / 状态',`${esc(s.id)} · ${ozTag(cur,cur==='运行中'?'ok':'warn')}`],
   ['报名目标',`${ozTag(s.target,s.target==='平台活动'?'info':'warn')} <b>${esc(t.name)}</b>`],
   ['最近一轮',(s.rounds||[])[0]?`${esc(s.rounds[0].at)} · 提交 ${n}`:'尚未运行']
  ])}<p>${pausing?'暂停后不再轮询提交；已加入目标活动 / 促销的商品<b>不会</b>退出（需到「已加入商品」或「我的促销」里单独退出）。恢复后重新开始轮询。':'恢复后按策略规则继续轮询提交（每 '+s.interval+' 分钟）；本轮会先弹「运行确认」再改活动数据。'}</p>
 <div class="actions"><button type="button" class="text" data-action="close">取消</button><button type="button" class="${pausing?'primary':'primary'}" data-act="ozStTglDo" data-key="${esc(s.id)}">${pausing?'确认暂停':'确认恢复运行'}</button></div>`);return
}
function ozStDelAsk(id){
 const s=ozDb.strategies.find(x=>x.id===id);if(!s)return
 const t=ozStTargetInfo(s),joined=ozStEval(s).filter(x=>x.joined).length,n=(s.rounds||[]).length
 modal('删除策略 · '+esc(s.name),`${ozKvTable([
   ['策略 / 状态',`${esc(s.id)} · ${ozTag(ozStSt(s),'')}`],
   ['报名目标',`${ozTag(s.target,s.target==='平台活动'?'info':'warn')} <b>${esc(t.name)}</b>`],
   ['已运行轮次',`${n} 轮${n?' · 最近 '+(s.rounds[0].at||''):''}`]
  ])}<div class="ozDlgNote warn">${icon('TriangleAlert',15)}<span>删除后：策略规则与 ${n} 条轮次记录一并删除；已通过策略加入目标活动 / 促销的 <b>${joined}</b> 个商品<b>不会</b>退回，需到目标里单独退出；不可恢复。</span></div>
 <div class="actions"><button type="button" class="text" data-action="close">取消</button><button type="button" class="danger" data-act="ozStDelDo" data-key="${esc(s.id)}">确认删除策略</button></div>`);return
}
// 运行一轮：先确认（目标 / 扫描 / 提交 / 跳过原因 / 将写入的接口），确认后才改活动数据
function ozStRunAsk(id){
 const s=ozDb.strategies.find(x=>x.id===id);if(!s)return
 const cur=ozStSt(s)
 if(cur==='已完成')return notify('目标已结束，策略已完成，不能再运行')
 if(cur!=='运行中')return notify('策略已暂停，请先恢复后再运行')
 const t=ozStTargetInfo(s),ev=ozStEval(s),ok=ev.filter(x=>x.ok),bad=ev.filter(x=>!x.ok),rg={}
 bad.forEach(x=>{const k=x.why.split('（')[0];rg[k]=(rg[k]||0)+1})
 const api=s.target==='平台活动'?'/v1/actions/products/activate':'/v1/seller-actions/products/add'
 const tgtLine=s.target==='平台活动'?`${t.name}（${t.note||''}${t.clear?' · 清仓':''}）`:`${t.name}（${t.note||''}）`
 modal('运行一轮 · '+esc(s.name),`${ozKvTable([
   ['报名目标',`${ozTag(s.target,s.target==='平台活动'?'info':'warn')} <b>${esc(tgtLine)}</b>`],
   ['折扣 / 库存',`<b>${Math.round(s.discount*100)}%</b> · 库存 ${s.minStock}–${s.stockCap} · 每 ${s.interval} 分钟`],
   ['本轮扫描',`<b>${ev.length}</b> 个指定 SKU · 可提交 <b>${ok.length}</b> · 跳过 <b>${bad.length}</b>`],
   ['写入接口',`<code>${api}</code>`]
  ])}${ok.length?`<h4 class="apiDocSec">将提交（${ok.length}）</h4>${table(['商品卡','现价','活动价','可售库存','促销限制','备注'],ok.map(x=>[`<b>${esc(x.p.name)}</b><br><small>${esc(x.offerId)}</small>`,ozMoney(x.p.price),`<b>${ozMoney(x.ap)}</b>`,ozNum(x.stk),ozMoney(x.p.minPrice),x.warn?`<span class="ozTag warn" title="${esc(x.warn)}">同期重叠</span>`:'—']))}`:'<p class="muted">本轮没有可提交的 SKU。</p>'}${bad.length?`<h4 class="apiDocSec">跳过（${bad.length}）</h4><p class="muted">${Object.entries(rg).map(([k,v])=>esc(k)+' '+v).join('、')}</p>`:''}
 <div class="actions"><button type="button" class="text" data-action="close">取消</button><button type="button" class="primary" data-act="ozStRunDo" data-key="${esc(s.id)}">确认运行一轮</button></div>`,true)
}
function ozStrategyRun(s){
 const t=ozStTargetInfo(s),ev=ozStEval(s),ok=ev.filter(x=>x.ok),bad=ev.filter(x=>!x.ok)
 let joined=0
 if(ok.length&&t.obj){
  if(s.target==='平台活动'){
   t.obj.members=t.obj.members||[]
   ok.forEach(x=>{if(!t.obj.members.some(m=>m.shop===x.p.shop&&m.offerId===x.p.offerId)){t.obj.members.push({shop:x.p.shop,offerId:x.p.offerId,price:x.ap,stock:Math.min(Math.max(1,Math.round(+s.stockCap||30)),ozStockOf(x.p),30),at:nowStr().slice(5,16)});joined++}})
  }else{
   t.obj.items=t.obj.items||[]
   ok.forEach(x=>{if(!t.obj.items.includes(x.offerId)){t.obj.items.push(x.offerId);joined++}})
  }
 }
 const reasons={};bad.forEach(x=>{const k=x.why.split('（')[0];reasons[k]=(reasons[k]||0)+1})
 s.rounds=(s.rounds||[]).slice(0,4)
 s.rounds.unshift({at:nowStr().slice(5,16),target:t.name,scanned:ev.length,submitted:joined,skipped:bad.length+(ok.length-joined),reasons:Object.entries(reasons).map(([k,v])=>k+' '+v)})
 if(ozStTargetInfo(s).ended)s.status='已完成'
 ozSave();return {scanned:ev.length,joined,skipped:bad.length+(ok.length-joined)}
}

// —— 批量策略 · 新建 / 编辑（ozEdDlg 左右分栏：左 策略信息 + 保存校验，右 目标 / 折扣 / SKU 试算）——
let ozStForm=null
const ozStBlank=()=>({id:'',name:'',shop:String((ozScoped()[0]||{i:0}).i),target:'平台活动',activityId:(ozDb.actions.find(a=>a.status!=='已结束')||{}).id||'',promoId:'',discount:15,minStock:20,stockCap:200,interval:30,skus:[],orig:[]})
const ozStActsFor=()=>ozDb.actions.filter(a=>a.status!=='已结束')
const ozStPromosFor=shop=>ozDb.promos.filter(p=>p.shop===+shop&&['进行中','待开始','已暂停'].includes(p.status))
function ozStFormErr(f){
 if(!String(f.name||'').trim())return {field:'name',msg:'请填写策略名称'}
 const shop=+f.shop
 if(!ozonShops().some(s=>s.i===shop))return {field:'name',msg:'请选择店铺'}
 if(f.target==='平台活动'&&!ozDb.actions.some(a=>a.id===f.activityId&&a.status!=='已结束'))return {field:'tgt',msg:'请选择进行中 / 即将开始的平台活动'}
 if(f.target==='我的促销'&&!ozDb.promos.some(p=>p.id===f.promoId&&p.shop===shop&&['进行中','待开始','已暂停'].includes(p.status)))return {field:'tgt',msg:'请选择该店铺可加入的促销'}
 const d=+f.discount
 if(!(d>0&&d<=89))return {field:'discount',msg:'折扣需在 1%–89% 之间'}
 const a=+f.minStock,b=+f.stockCap
 if(!(Number.isFinite(a)&&a>=0))return {field:'stock',msg:'库存下限不能为负数'}
 if(!(Number.isFinite(b)&&b>a))return {field:'stock',msg:'库存上限必须大于下限'}
 const iv=+f.interval
 if(!(iv>=5&&iv<=1440))return {field:'interval',msg:'轮询间隔需在 5–1440 分钟'}
 if(!(f.skus||[]).length)return {field:'skus',msg:'请至少勾选 1 个指定 SKU'}
 if((f.skus||[]).some(o=>!ozDb.products.some(x=>x.shop===shop&&x.offerId===o)))return {field:'skus',msg:'有 SKU 不属于所选店铺，请重新勾选'}
 return null
}
function ozStChecks(f){
 const e=ozStFormErr(f),ok=k=>!e||e.field!==k,shop=+f.shop,t=ozStTargetInfo({...f,shop})
 const ev=ozStEval({...f,shop}),good=ev.filter(x=>x.ok).length,bad=ev.length-good
 return [
  {ok:ok('name'),label:'策略名称：'+(String(f.name||'').trim()||'未填写')},
  {ok:ok('tgt'),label:(f.target==='平台活动'?'平台活动':'我的促销')+'：'+(t.missing?'未选择':t.name)+(t.ended?'（已结束）':'')},
  {ok:ok('discount'),label:'折扣：'+(+f.discount||0)+'%'},
  {ok:ok('stock'),label:'库存区间：'+f.minStock+'–'+f.stockCap},
  {ok:ok('interval'),label:'轮询间隔：每 '+(+f.interval||0)+' 分钟'},
  {ok:ok('skus'),label:'指定 SKU：'+(f.skus||[]).length+' 个'},
  {ok:ev.length>0&&good>0,label:`试算：可提交 ${good} · 跳过 ${bad}`,hint:ev.length?'':'先在下方勾选 SKU'}
 ]
}
function ozStTgtHint(f){
 const t=ozStTargetInfo(f);if(t.missing)return ''
 if(f.target==='平台活动')return `<div class="ozDlgNote">${icon('ShieldCheck',15)}<span>活动折扣 <b>${Math.round(t.disc*100)}%</b> · ${esc(t.note||'')} · 价格指数 ${esc(t.idx||'—')}${t.clear?' · 清仓活动不受促销限制约束':' · 活动价不得低于促销限制（最低价）'}；策略按自己的折扣算活动价。</span></div>`
 return `<div class="ozDlgNote">${icon('ShieldCheck',15)}<span>${esc(t.note||'')}${t.disc?' · 促销折扣 '+Math.round(t.disc*100)+'%':''}；加入走 /v1/seller-actions/products/add。</span></div>`
}
function ozStEditModal(id){
 const ps=ozScoped();if(!ps.length)return
 const ss=id?ozDb.strategies.find(x=>x.id===id):null
 if(id&&!ss)return
 if(!ozStForm||(ozStForm.id||'')!==(id||'')){
  ozStForm=ss?{id:ss.id,name:ss.name,shop:String(ss.shop),target:ss.target,activityId:ss.activityId||'',promoId:ss.promoId||'',discount:Math.round((+ss.discount||0)*1000)/10,minStock:ss.minStock,stockCap:ss.stockCap,interval:ss.interval,skus:[...(ss.skus||[])],orig:[...(ss.skus||[])],
   status:ozStSt(ss),created:ss.created,lastRound:(ss.rounds||[])[0]?ss.rounds[0].at:'尚未运行'}:ozStBlank()
 }
 const f=ozStForm,shop=+f.shop
 const prods=ozDb.products.filter(p=>p.inScope!==false&&ozInScope(p.shop)&&p.audit==='已上架').sort((a,b)=>a.shop-b.shop||b.share-a.share)
 const acts=ozStActsFor(),promos=ozStPromosFor(shop)
 const rows=prods.map(p=>`<label class="ozMkPick" data-shop="${p.shop}" data-q="${esc((p.name+' '+p.offerId).toLowerCase())}"><input type="checkbox" name="ozStSku" value="${esc(p.offerId)}" ${f.skus.includes(p.offerId)?'checked':''}><div><b>${esc(p.name)}</b><small>${esc(ozShop(p.shop).short)} · ${esc(p.offerId)} · 现价 ${ozMoney(p.price)} · 最低 ${ozMoney(p.minPrice)} · 可售 ${ozStockOf(p)}</small></div><span class="ozTag" data-st></span></label>`).join('')
 const side=`<aside class="ozEdSide">
  <div class="ozEdCard"><h4>策略信息</h4><dl class="ozEdMeta"><dt>策略编号</dt><dd>${f.id?esc(f.id):'新建'}</dd><dt>状态</dt><dd>${f.id?ozTag(f.status,f.status==='运行中'?'ok':f.status==='已暂停'?'warn':''):'创建后为运行中'}</dd><dt>创建时间</dt><dd>${esc(f.created||nowStr().slice(5,10))}</dd><dt>最近一轮</dt><dd>${esc(f.lastRound||'尚未运行')}</dd></dl></div>
  ${ozTplCheckBox('ozStChecks',ozStChecks(f))}
  <div class="ozEdCard"><h4>说明</h4><p class="hintTxt">策略与轮询由 Tengo 编排，非 Ozon 原生能力。运行一轮前会先弹确认：列出将提交 / 跳过的 SKU 与写入接口，确认后才改活动数据；目标结束后策略自动置「已完成」。</p></div>
 </aside>`
 const actOpts=acts.length?acts.map(a=>`<option value="${esc(a.id)}" ${a.id===f.activityId?'selected':''}>${esc(a.name)} · ${Math.round(a.discount*100)}% · ${esc(a.from)}~${esc(a.to)} · ${esc(a.status)}${a.clear?' · 清仓':''}</option>`).join(''):'<option value="">当前没有进行中 / 即将开始的活动</option>'
 const promoOpts=promos.length?promos.map(x=>`<option value="${esc(x.id)}" ${x.id===f.promoId?'selected':''}>${esc(x.name)} · ${esc(x.id)} · ${esc(x.status)} · ${esc(ozPromoOffer(x))}</option>`).join(''):'<option value="">该店铺暂无可加入的促销</option>'
 const main=`<section class="ozEdMain">
  <div class="ozEdSec"><h4>1 · 基本信息<small>策略归属一家店铺；每 N 分钟跑一轮</small></h4>
   <div class="ozEdRow"><label class="grow" id="ozStFName">策略名称<input id="ozStName" value="${esc(f.name)}" placeholder="例如 冬季耳机活动批量报名"><em class="ozFldErr"></em></label><label>店铺<select id="ozStS">${ps.map(s=>`<option value="${s.i}" ${s.i===shop?'selected':''}>${esc(s.name)}</option>`).join('')}</select></label></div></div>
  <div class="ozEdSec"><h4>2 · 报名目标<small>目标写进策略，运行一轮只投这个目标</small></h4>
   <div class="ozStSeg">${['平台活动','我的促销'].map(t=>`<button type="button" data-act="ozStTgt" data-key="${t}" class="${f.target===t?'on':''}">${t}</button>`).join('')}</div>
   ${f.target==='平台活动'
    ? `<div class="ozEdRow"><label class="grow" id="ozStFTgt">目标活动<select id="ozStAct">${actOpts}</select><em class="ozFldErr"></em></label></div>`
    : `<div class="ozEdRow"><label class="grow" id="ozStFTgt">目标促销<select id="ozStPromo">${promoOpts}</select><em class="ozFldErr"></em></label></div>`}
   <div id="ozStTgtHint">${ozStTgtHint(f)}</div></div>
  <div class="ozEdSec"><h4>3 · 折扣与库存区间<small>活动价 = 现价 × (1 − 折扣)；按可售库存过滤</small></h4>
   <div class="ozEdRow">
    <label id="ozStFDisc">折扣 (%) <em>1–89</em><input id="ozStDisc" type="number" min="1" max="89" value="${f.discount}"><em class="ozFldErr"></em></label>
    <label id="ozStFStock">活动库存下限<input id="ozStMin" type="number" min="0" value="${f.minStock}"><em class="ozFldErr"></em></label>
    <label id="ozStFCap">库存上限<input id="ozStCap" type="number" min="1" value="${f.stockCap}"><em class="ozFldErr"></em></label>
    <label id="ozStFInt">轮询间隔（分钟） <em>≥ 5</em><input id="ozStInt" type="number" min="5" max="1440" value="${f.interval}"><em class="ozFldErr"></em></label>
   </div></div>
  <div class="ozEdSec"><h4>4 · 指定 SKU<small>只对勾选的 SKU 试算与提交；已在目标清单的不可重复勾选</small></h4>
   <div class="ozMkPickBar"><span class="ozSearchIco">${icon('Search',14)}<input id="ozStSearch" placeholder="搜索商品名 / offer_id"></span><span class="ozMkSelCnt" id="ozStSelCnt"></span></div>
   <div class="ozMkPickList" id="ozStSkus" style="max-height:250px">${rows||'<p class="muted" style="padding:8px">当前范围没有已上架商品卡。</p>'}</div>
   <em class="ozFldErr" id="ozStSkuErr"></em>
   <p class="hintTxt" id="ozStDry"></p></div>
 </section>`
 ozTplDlg((id?'编辑批量策略 · ':'新建批量策略')+'Tengo 自研',side,main,{okLabel:id?'保存修改':'创建策略',okAct:'ozStSave',cancelAct:'draftCancel',tip:id?'保存后下一轮起按新规则执行':'创建后为运行中，首次运行前会弹确认'})
 const btn=document.getElementById('ozStSaveBtn')||dialog.querySelector('[data-act="ozStSave"]');if(btn)btn.id='ozStSaveBtn'
 ozStSync()
 return true
}
function ozStReadForm(){
 const f=ozStForm;if(!f)return
 const g=id=>document.getElementById(id)
 if(g('ozStName'))f.name=g('ozStName').value
 if(g('ozStS'))f.shop=g('ozStS').value
 if(g('ozStAct'))f.activityId=g('ozStAct').value
 if(g('ozStPromo'))f.promoId=g('ozStPromo').value
 if(g('ozStDisc'))f.discount=+g('ozStDisc').value||0
 if(g('ozStMin'))f.minStock=g('ozStMin').value===''?0:+g('ozStMin').value
 if(g('ozStCap'))f.stockCap=g('ozStCap').value===''?0:+g('ozStCap').value
 if(g('ozStInt'))f.interval=g('ozStInt').value===''?0:+g('ozStInt').value
}
// 实时刷新：SKU 试算标签 / 勾选禁用 / 汇总 / 左侧校验清单 / 字段错误 / 保存按钮
function ozStSync(){
 const f=ozStForm;if(!f)return
 const g=id=>document.getElementById(id)
 f.shop=g('ozStS')?g('ozStS').value:f.shop
 if(g('ozStAct'))f.activityId=g('ozStAct').value
 if(g('ozStPromo'))f.promoId=g('ozStPromo').value
 if(g('ozStName'))f.name=g('ozStName').value
 if(g('ozStDisc'))f.discount=+g('ozStDisc').value||0
 if(g('ozStMin'))f.minStock=+g('ozStMin').value||0
 if(g('ozStCap'))f.stockCap=+g('ozStCap').value||0
 if(g('ozStInt'))f.interval=+g('ozStInt').value||0
 const box=g('ozStSkus');if(!box)return
 const shop=+f.shop
 const tmp={shop,target:f.target,activityId:f.activityId,promoId:f.promoId,discount:(+f.discount||0)/100,minStock:+f.minStock||0,stockCap:+f.stockCap||0}
 let sel=0,ok=0,joined=0;const reasons={},skus=[]
 ;[...box.querySelectorAll('input[name=ozStSku]')].forEach(chk=>{
  const row=chk.closest('.ozMkPick'),inShop=+row.dataset.shop===shop
  row.style.display=inShop?'':'none'
  const tag=row.querySelector('[data-st]')
  if(!inShop){chk.checked=false;if(tag){tag.textContent='';tag.className='ozTag'};return}
  const r=ozStEval({...tmp,skus:[chk.value]})[0]
  const keep=r.joined&&(f.orig||[]).includes(chk.value)
  if(r.joined&&!keep){chk.checked=false;chk.disabled=true;if(tag){tag.textContent='已在清单';tag.className='ozTag warn'}}
  else{chk.disabled=false;if(tag){tag.textContent=r.ok?'可报名':r.why.split('（')[0];tag.className='ozTag '+(r.ok?(r.warn?'warn':'ok'):'bad')}}
  if(chk.checked){skus.push(chk.value);if(r.ok){sel++;ok++}else{const k=r.joined?'已在清单':r.why.split('（')[0];reasons[k]=(reasons[k]||0)+1}}
 })
 f.skus=skus
 const c=g('ozStSelCnt');if(c)c.innerHTML=`已选 <b>${sel}</b>`
 const d=g('ozStDry');if(d)d.textContent=sel?`按当前折扣（${(+f.discount||0)}%）试算：已选 ${sel} 个 · 可提交 ${ok} 个 · 跳过 ${sel-ok} 个${Object.keys(reasons).length?'（'+Object.entries(reasons).map(([k,v])=>k+' '+v).join('、')+'）':''}`:'按当前折扣试算：先在下面勾选 SKU'
 const hint=g('ozStTgtHint');if(hint)hint.innerHTML=ozStTgtHint(f)
 const err=ozStFormErr(f)
 const mark=(elId,field,msg)=>{const el=g(elId);if(!el)return;el.classList.toggle('bad',!!err&&err.field===field);const e=el.querySelector('.ozFldErr');if(e)e.textContent=err&&err.field===field?msg:''}
 mark('ozStFName','name',err&&err.field==='name'?err.msg:'')
 mark('ozStFTgt','tgt',err&&err.field==='tgt'?err.msg:'')
 mark('ozStFDisc','discount',err&&err.field==='discount'?err.msg:'')
 mark('ozStFStock','stock',err&&err.field==='stock'?err.msg:'')
 mark('ozStFCap','stock',err&&err.field==='stock'?err.msg:'')
 mark('ozStFInt','interval',err&&err.field==='interval'?err.msg:'')
 const se=g('ozStSkuErr');if(se){se.textContent=err&&err.field==='skus'?err.msg:'';se.style.display=err&&err.field==='skus'?'block':'none'}
 const box2=g('ozStChecks');if(box2){box2.innerHTML=ozTplChecksHtml(ozStChecks(f));const b=box2.closest('.ozEdCard')&&box2.closest('.ozEdCard').querySelector('h4 b');if(b){const n=ozStChecks(f).filter(x=>!x.ok).length;b.className=n?'bad':'ok';b.textContent=n?n+' 项待完善':'全部通过'}}
 const sb=g('ozStSaveBtn');if(sb)sb.disabled=!!err
}

// ================= 写操作（ozMktDo） =================
function ozMktDo(kind){
 const val=id=>((document.getElementById(id)||{}).value||'').trim()
 if(kind==='join'){
  const a=ozDb.actions.find(x=>x.id===val('ozAct'));if(!a)return
  const trs=[...dialog.querySelectorAll('tr[data-pk]')]
  const picks=trs.map(tr=>({tr,chk:tr.querySelector('input[name=ozCand]')})).filter(o=>o.chk&&o.chk.checked&&!o.chk.disabled)
  if(!picks.length)return notify('请至少勾选 1 个候选商品')
  const add=[]
  for(const {tr} of picks){
   const [sh,o]=tr.dataset.pk.split('|'),shop=+sh,p=ozDb.products.find(x=>x.shop===shop&&x.offerId===o)
   const price=Math.round(+((tr.querySelector('[data-ozp]')||{}).value||0)),stock=+((tr.querySelector('[data-ozs]')||{}).value||0)
   if(!p||p.audit!=='已上架'||!ozInScope(shop)||roleOf()==='只读')return notify('请重新核对店铺与上架状态：'+o)
   if(stock>ozStockOf(p))return notify(o+' 的活动库存超过当前可售数，请重新确认')
   if(!(price>0))return notify(o+' 的活动价必须大于 0')
   if(!a.clear&&price<p.minPrice)return notify(o+' 的活动价低于促销限制（最低价 '+ozMoney(p.minPrice)+'）')
   if(!Number.isFinite(stock)||stock<0||stock%1)return notify(o+' 的活动库存必须为非负整数')
   if((a.members||[]).some(m=>m.shop===shop&&m.offerId===o))continue
   add.push({shop,offerId:o,price,stock:Math.min(stock,ozStockOf(p)),at:nowStr().slice(5,16)})
  }
  if(!add.length)return notify('所选商品都已在活动中')
  const persist=ozCheckpoint([a])
  a.members=(a.members||[]).concat(add);a.autoAdd=(a.autoAdd||[]).filter(m=>!add.some(x=>x.shop===m.shop&&x.offerId===m.offerId))
  if(!persist())return
  dialog.close();notify('已加入活动「'+a.name+'」'+add.length+' 个商品（/v1/actions/products/activate）');render();return
 }
 if(kind==='autoAdd'){
  const a=ozDb.actions.find(x=>x.id===val('ozAAS'));if(!a)return
  const picks=[...dialog.querySelectorAll('input[name=ozAA]:checked:not(:disabled)')].map(x=>x.value)
  if(!picks.length)return notify('请至少勾选 1 个候选商品')
  const add=picks.map(pk=>{const [sh,o]=pk.split('|'),p=ozDb.products.find(x=>x.shop===+sh&&x.offerId===o);return p?{shop:p.shop,offerId:o,price:Math.round(p.price*(1-a.discount))}:null}).filter(Boolean)
  a.autoAdd=(a.autoAdd||[]).concat(add);ozSave();dialog.close();notify('已加入自动加入清单：'+a.name+' +'+add.length+' 个商品（/v1/actions/auto-add/products/update）');render();return
 }
 if(kind==='dtApprove'){
  const t=(ozDb.discountTasks||[]).find(x=>x.id===val('ozDtId'));if(!t)return
  const p=ozDb.products.find(x=>x.shop===t.shop&&x.offerId===t.offerId);if(!p)return notify('商品卡不存在')
  const from=p.price;p.price=t.reqPrice;ozPriceLogAdd(p,from,t.reqPrice,'同意折扣申请');t.status='已同意';t.note='已按 '+ozMoney(t.reqPrice)+' 同意参加 '+t.from+' ~ '+t.to+' 活动'
  ozSave();dialog.close();notify('已同意折扣申请 '+t.id+'：'+t.offerId+' 改价 '+ozMoney(from)+' → '+ozMoney(t.reqPrice)+'（/v1/actions/discounts-task/approve）');render();return
 }
 if(kind==='dtDecline'){
  const t=(ozDb.discountTasks||[]).find(x=>x.id===val('ozDtId'));if(!t)return
  const why=val('ozDtWhy');if(!why)return notify('请填写拒绝原因')
  t.status='已拒绝';t.note='拒绝原因：'+why
  ozSave();dialog.close();notify('已驳回折扣申请 '+t.id+'（/v1/actions/discounts-task/decline）');render();return
 }
 if(kind==='promoItems'){
  const p=ozDb.promos.find(x=>x.id===val('ozPromoId'));if(!p)return
  const picks=[...dialog.querySelectorAll('input[name=ozPi]:checked:not(:disabled)')].map(x=>x.value)
  if(!picks.length)return notify('请至少保留 1 个促销商品')
  const before=new Set(p.items||[]),after=new Set(picks)
  const add=[...after].filter(x=>!before.has(x)).length,del=[...before].filter(x=>!after.has(x)).length
  p.items=picks;ozSave();dialog.close();notify('商品清单已更新：新增 '+add+' · 移除 '+del+'（/v1/seller-actions/products/add · delete）');render();return
 }
 if(kind==='codeSave'){
  const p=ozDb.promos.find(x=>x.id===val('ozCdPid'));if(!p||p.mech!=='促销码')return
  const raw=val('ozCdCodes'),err=ozCodeErr(p.shop,p.id,raw);if(err)return notify(err)
  const used={};(p.codes||[]).forEach(c=>used[c.code]=c.used||0)
  const once=val('ozCdOnce')==='1',hidden=val('ozCdHide')==='1'
  const before=(p.codes||[]).map(c=>c.code)
  p.codes=ozPwCodes(raw).map(c=>({code:c,used:used[c]||0,once,hidden}))
  const now=p.codes.map(c=>c.code)
  ozSave();dialog.close();notify('促销码已更新：+'+(now.length-before.filter(x=>now.includes(x)).length)+' / −'+(before.length-now.filter(x=>before.includes(x)).length)+' 张（/v1/seller-actions/update/voucher）');render();return
 }
 if(kind==='stNew'){
  const shop=+val('ozStS'),name=val('ozStName'),target=val('ozStT')||'平台活动',promoId=target==='我的促销'?val('ozStPromo'):''
  const skus=[...document.querySelectorAll('#ozStSkus input[name=ozStSku]:checked')].map(x=>x.value)
  if(!name)return notify('请填写策略名称')
  if(!skus.length)return notify('请至少选择 1 个指定 SKU')
  if(target==='我的促销'&&!promoId)return notify('请选择要加入的促销')
  const disc=(+val('ozStDisc')||0)/100
  if(!(disc>0&&disc<.9))return notify('折扣需在 1%–89% 之间')
  const minStock=Math.max(0,Math.round(+val('ozStMin')||0)),stockCap=Math.max(minStock+1,Math.round(+val('ozStCap')||0))
  const wrongSku=skus.filter(o=>{const p=ozDb.products.find(x=>x.offerId===o);return !p||p.shop!==shop})
  if(wrongSku.length)return notify('以下 SKU 不属于所选店铺：'+wrongSku.join('、'))
  const id='MS-'+(++ozDb.seq.strategy)
  ozDb.strategies.unshift({id,shop,name,target,promoId,status:'运行中',interval:Math.max(5,Math.round(+val('ozStInt')||30)),discount:disc,minStock,stockCap,skus,created:'12-16',rounds:[]})
  ozSave();dialog.close();notify('已创建批量策略 '+id+'（'+skus.length+' 个指定 SKU）');render();return
 }
}

// ================= 读写动作分派 =================
const OZ_MK_FILTERS=['ozMkTab','ozSt','ozStMech','ozPromoF','ozPromoMech','ozCpF','ozCpSrc','ozStF','ozDtF','ozStSort','ozPromoSort']
function ozMktAct(d){
 const k=d.key||''
 if(d.act==='ozFilter'&&OZ_MK_FILTERS.includes(d.f)){
  if(d.f==='ozMkTab'){state.ozMkTab=k;state.ozQ='';state.ozPg=1;return render(),true}
  if(d.f==='ozStSort'||d.f==='ozPromoSort'){state[d.f]=k;state.ozPg=1;return render(),true}
  state[d.f]=state[d.f]===k?'':k;state.ozPg=1;return render(),true
 }
 return ozMktDoAct(d,k)
}
function ozMktDoAct(d,k){
 if(d.act==='ozDetail'){
  if(d.kind==='action'){ozActionModal(k);return true}
  if(d.kind==='promo'||d.kind==='coupon'){ozPromoModal(k);return true}
  if(d.kind==='strategy'){ozStrategyModal(k);return true}
  return false
 }
 if(d.act==='ozMkMore')return ozMkMoreModal(k),true
 if(d.act==='ozMkClear'){
  const rt=state.ozRoute||''
  if(rt.includes('我的促销')){state.ozQ='';state.ozPromoF='';state.ozPromoMech='';state.ozPromoSort=''}
  else if(rt.includes('促销码')){state.ozQ='';state.ozCpF='';state.ozCpSrc=''}
  else{state.ozQ='';state.ozSt='';state.ozStMech='';state.ozStSort=''}
  state.ozPg=1;render();return true
 }
 if(d.act==='ozCopy'){
  try{if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(k).catch(()=>{})}catch(_){}
  notify('已复制促销码 '+k);return true
 }
 if(d.act==='ozJoin'){const a=ozDb.actions.find(x=>x.id===k);if(a)ozJoinModal(a);return true}
 if(d.act==='ozJoinDo'){ozMktDo('join');return true}
 if(d.act==='ozAutoToggle'){
  const a=ozDb.actions.find(x=>x.id===k);if(!a)return true
  if(a.status==='已结束'){notify('已结束的活动不可修改自动加入');return true}
  a.auto=!a.auto;ozSave();notify('活动「'+a.name+'」自动加入已'+(a.auto?'启用：自动加入清单里的商品会被平台按活动价加入（/v1/actions/auto-add/products/list · update）':'停用'));return render(),true
 }
 if(d.act==='ozLeave'){
  const [aid,sh,o]=String(k).split('|'),a=ozDb.actions.find(x=>x.id===aid)
  if(!a)return true
  const n=(a.members||[]).length;a.members=(a.members||[]).filter(m=>!(m.shop===+sh&&m.offerId===o))
  if((a.members||[]).length===n){notify('该商品不在活动「'+a.name+'」中');return true}
  ozSave();notify('已退出活动「'+a.name+'」：'+o+'（/v1/actions/products/deactivate）');return render(),true
 }
 if(d.act==='ozAutoAdd')return ozAutoAddModal('')
 if(d.act==='ozAutoAddDo'){ozMktDo('autoAdd');return true}
 if(d.act==='ozAutoAddDel'){
  const [aid,sh,o]=String(k).split('|'),a=ozDb.actions.find(x=>x.id===aid);if(!a)return true
  a.autoAdd=(a.autoAdd||[]).filter(m=>!(m.shop===+sh&&m.offerId===o))
  ozSave();notify('已移出自动加入清单：'+o+'（/v1/actions/auto-add/products/delete）');return render(),true
 }
 if(d.act==='ozDtApprove'){
  const t=(ozDb.discountTasks||[]).find(x=>x.id===k);if(!t)return true
  const p=ozDb.products.find(x=>x.shop===t.shop&&x.offerId===t.offerId)
  const cut=p&&p.price?Math.round((1-t.reqPrice/p.price)*100):0
  modal('同意折扣申请 · '+esc(t.id),`<p>同意后按平台建议价 <b>${ozMoney(t.reqPrice)}</b> 改价（现价 ${p?ozMoney(p.price):'—'}，降幅 ${cut}%），并参加 ${esc(t.from)} ~ ${esc(t.to)} 的活动。</p>${p&&t.reqPrice<p.minPrice?`<p class="hintTxt">注意：建议价低于促销限制 ${ozMoney(p.minPrice)}，同意后将按建议价销售。</p>`:''}<input type="hidden" id="ozDtId" value="${esc(t.id)}"><div class="actions"><button type="button" class="text" data-action="close">取消</button><button type="button" class="primary" data-act="ozDtApproveDo">同意并按建议价改价</button></div>`);return true
 }
 if(d.act==='ozDtApproveDo'){ozMktDo('dtApprove');return true}
 if(d.act==='ozDtDecline'){
  const t=(ozDb.discountTasks||[]).find(x=>x.id===k);if(!t)return true
  modal('驳回折扣申请 · '+esc(t.id),`<p>${esc(t.offerId)} 建议价 ${ozMoney(t.reqPrice)}（${esc(t.from)} ~ ${esc(t.to)}）。驳回需说明原因，平台会记录并可能调低后续邀约力度。</p>
   <div class="ozModalRow"><label>拒绝原因<select id="ozDtWhy"><option>低于促销限制 / 利润不达标</option><option>库存不足，无法放量</option><option>价格指数有利，无需降价</option><option>活动期与现有促销冲突</option></select></label></div>
   <input type="hidden" id="ozDtId" value="${esc(t.id)}"><div class="actions"><button type="button" class="text" data-action="close">取消</button><button type="button" class="primary" data-act="ozDtDeclineDo">驳回申请</button></div>`);return true
 }
 if(d.act==='ozDtDeclineDo'){ozMktDo('dtDecline');return true}
 if(d.act==='ozMkGo'){if(k)state.ozMkPending=k;go(d.go);return true}
 if(d.act==='ozMvPage'){state.ozMvPage=+k||1;render();return true}
 if(d.act==='ozMvShop'){const s=ozonShops().find(x=>x.i===+k);if(!s)return true;state.shop=s.name;state.ozMkPending='';go('ozon/营销活动/我的促销');return true}
 if(d.act==='ozMvShopAll'){state.shop='';state.ozMvPage=1;render();return true}
 if(d.act==='ozPromoNew'){ozPwOpen(ozPromoBlank());return true}
 // 5 种机制用同一入口，营销概览的快捷新建按机制预选向导
 if(d.act==='ozPromoNewMech'){if(!OZ_MECHS.includes(k))return true;ozPwOpen({...ozPromoBlank(),mech:k});return true}
 if(d.act==='ozPromoEdit'){
  const p=ozDb.promos.find(x=>x.id===k);if(!p)return true
  const c0=(p.codes||[])[0]||{}
  ozPwOpen({step:0,id:p.id,shop:p.shop,name:p.name,from:p.from,to:p.to,mech:p.mech,cmode:(+p.amount>0&&!(+p.discount>0))?'amt':'pct',discount:Math.round((+p.discount||0)*1000)/10,amount:p.amount||0,threshold:p.threshold||0,months:p.months||6,
   levels:(p.levels&&p.levels.length?p.levels:[{amount:2000,discount:5},{amount:4000,discount:10}]).map(l=>({amount:l.amount,discount:Math.round((+l.discount||0)*1000)/10})),
   codes:(p.codes||[]).map(c=>c.code).join('\n'),once:!!c0.once,hide:!!c0.hidden,
   audience:(p.audience||{}).type||'all',audienceVal:(p.audience||{}).val||'',cities:[...((p.geo||{}).cities||[])],wh:[...((p.geo||{}).warehouses||[])],items:[...(p.items||[])],err:null})
  return true
 }
 if(d.act==='ozPwMech'){if(!ozPromoWiz)return true;if(ozPromoWiz.id)return notify('促销机制创建后不可更换，如需修改请新建促销'),true;ozPwRead();ozPromoWiz.mech=k;ozPromoWiz.err=null;ozPromoWizardModal();return true}
 if(d.act==='ozPwCm'){if(!ozPromoWiz)return true;ozPwRead();ozPromoWiz.cmode=k;ozPromoWiz.err=null;if(k==='pct')ozPromoWiz.amount=0;else ozPromoWiz.discount=0;ozPromoWizardModal();return true}
 if(d.act==='ozPwDiscQ'){if(!ozPromoWiz)return true;ozPwRead();ozPromoWiz.discount=+k||0;ozPromoWiz.err=null;ozPromoWizardModal();return true}
 if(d.act==='ozPwAud'){if(!ozPromoWiz)return true;ozPwRead();ozPromoWiz.audience=k;ozPromoWiz.err=null;ozPromoWizardModal();return true}
 if(d.act==='ozPwGo'){if(!ozPromoWiz)return true;ozPwRead();ozPromoWiz.step=Math.max(0,Math.min(2,+k||0));ozPromoWiz.err=null;ozPromoWizardModal();return true}
 if(d.act==='ozPwCityAdd'||d.act==='ozPwWhAdd'){
  if(!ozPromoWiz)return true;ozPwRead()
  const isCity=d.act==='ozPwCityAdd',arr=isCity?ozPromoWiz.cities:ozPromoWiz.wh,cand=isCity?OZ_CITIES:[...new Set(ozWarehouses.map(x=>x.name))]
  const v=(k||((document.getElementById(isCity?'ozPwCityIn':'ozPwWhIn')||{}).value||'')).trim()
  if(!v)return true
  if(arr.includes(v)){notify((isCity?'城市':'仓库')+'「'+v+'」已添加');return true}
  if(!cand.includes(v)){notify('请从候选'+(isCity?'城市':'仓库')+'中选择：'+v+' 不在 Ozon '+(isCity?'支持城市':'仓库')+'列表内');return true}
  arr.push(v);ozPromoWiz.err=null;ozPromoWizardModal();return true
 }
 if(d.act==='ozPwCityDel'||d.act==='ozPwWhDel'){
  if(!ozPromoWiz)return true;ozPwRead()
  if(d.act==='ozPwCityDel')ozPromoWiz.cities=ozPromoWiz.cities.filter(x=>x!==k);else ozPromoWiz.wh=ozPromoWiz.wh.filter(x=>x!==k)
  ozPromoWizardModal();return true
 }
 if(d.act==='ozPwAll'){
  const box=document.getElementById('ozPwItems');if(!box)return true
  const en=[...box.querySelectorAll('input[name=ozPwItem]:not(:disabled)')].filter(x=>x.closest('.ozMkPick').style.display!=='none')
  const allOn=en.length&&en.every(x=>x.checked);en.forEach(x=>x.checked=!allOn);ozPwPickSync();return true
 }
 if(d.act==='ozPwClear'){
  const box=document.getElementById('ozPwItems');if(!box)return true
  box.querySelectorAll('input[name=ozPwItem]:not(:disabled)').forEach(x=>{x.checked=false});ozPwPickSync();return true
 }
 if(d.act==='ozPwCloseAsk'){ozPwCloseAsk();return true}
 if(d.act==='ozPwResume'){ozPwConfirm=false;ozPromoWizardModal();return true}
 if(d.act==='ozPwCloseDo'){ozPwConfirm=false;ozPromoWiz=null;dialog.close();return true}
 if(d.act==='ozPwStep'){
  if(!ozPromoWiz)return true
  ozPwRead();const cur=+ozPromoWiz.step||0,to=k==='next'?cur+1:k==='prev'?cur-1:+k
  if(to>cur){const err=ozPwErr(ozPromoWiz,cur);if(err){ozPromoWiz.err={...err,scope:cur};ozPromoWizardModal();notify(err.msg);return true}}
  ozPromoWiz.err=null;ozPromoWiz.step=Math.max(0,Math.min(2,to));ozPromoWizardModal();return true
 }
 if(d.act==='ozPwLvAdd'){if(!ozPromoWiz)return true;ozPwRead();if(ozPromoWiz.levels.length>=4){notify('最多 4 级门槛');return true}ozPromoWiz.levels.push({amount:0,discount:0});ozPromoWizardModal();return true}
 if(d.act==='ozPwLvDel'){if(!ozPromoWiz)return true;ozPwRead();if(ozPromoWiz.levels.length<=2){notify('至少保留 2 级门槛');return true}ozPromoWiz.levels.pop();ozPromoWizardModal();return true}
 if(d.act==='ozPwSave'){
  if(!ozPromoWiz)return true
  ozPwRead();const w=ozPromoWiz
  const err=ozPwErr(w,0)||ozPwErr(w,1)||ozPwErr(w,2)||ozPwErr(w,3)
  if(err){const sc=err.field==='overlap'||err.field==='items'?2:(err.field==='audience'?1:0);w.err={...err,scope:sc};if(sc!==w.step){w.step=sc}ozPromoWizardModal();notify(err.msg);return true}
  const mech=w.mech,shop=+w.shop,disc=+(+w.discount||0)/100,amt=Math.round(+w.amount||0),thr=Math.max(0,Math.round(+w.threshold||0))
  const base={shop,name:String(w.name).trim(),mech,discount:(mech==='免息分期'||mech==='多级满额'||(mech==='促销码'&&w.cmode==='amt'))?0:disc,amount:(mech==='促销码'&&w.cmode==='amt')?amt:0,threshold:(mech==='订单总额折扣'||mech==='促销码')?thr:0,
   from:w.from,to:w.to,items:[...w.items],
   audience:{type:w.audience||'all',val:(w.audience&&w.audience!=='all')?String(w.audienceVal||'').trim():''},
   geo:{cities:[...(w.cities||[])],warehouses:[...(w.wh||[])]}}
  if(mech==='多级满额')base.levels=(w.levels||[]).map(l=>({amount:Math.round(+l.amount||0),discount:(+l.discount||0)/100}))
  if(mech==='免息分期')base.months=+w.months||6
  if(mech==='促销码')base.codes=ozPwCodes(w.codes).map(c=>({code:c,used:0,once:!!w.once,hidden:!!w.hide}))
  let id=w.id
  if(id){
   const p=ozDb.promos.find(x=>x.id===id);if(!p)return true
   const used={};((p.codes)||[]).forEach(c=>used[c.code]=c.used||0)
   Object.assign(p,base)
   if(mech==='促销码')p.codes=base.codes.map(c=>({...c,used:used[c.code]||0}))
   else delete p.codes
   if(mech!=='多级满额')delete p.levels
   if(mech!=='免息分期')delete p.months
   if(!['已暂停'].includes(p.status))p.status=ozStatusByDate(w.from,w.to)
  }else{
   id='SP-'+(++ozDb.seq.promo)
   ozDb.promos.unshift({id,...base,status:ozStatusByDate(w.from,w.to),stats:{gmv:0,orders:0,buyers:0},created:nowStr().slice(5,10)})
  }
  ozPromoWiz=null;ozPwConfirm=false;ozSave();dialog.close();notify((w.id?'已保存促销 ':'已创建促销 ')+id+'（'+(OZ_MECH_API[mech]||'')+'）');render();return true
 }
 if(d.act==='ozPromoTgl'){
  const p=ozDb.promos.find(x=>x.id===k);if(!p)return true
  if(!['进行中','已暂停'].includes(p.status)){notify('只有进行中 / 已暂停的促销可以启停');return true}
  p.status=p.status==='进行中'?'已暂停':'进行中';ozSave();notify('促销 '+p.id+' 已'+(p.status==='进行中'?'启用':'暂停')+'（/v1/seller-actions/change-activity）');return render(),true
 }
 if(d.act==='ozPromoEndAsk'){
  const p=ozDb.promos.find(x=>x.id===k);if(!p)return true
  if(!['进行中','待开始'].includes(p.status))return true
  modal('结束促销 · '+esc(p.name),`<p>确认结束促销 <b>${esc(p.id)}</b>（${esc(p.name)}）？</p>
   <p class="hintTxt">结束后不可延长或重启；买家端立即停止展示该促销价，促销码同时失效；已产生的成交与核销记录保留。</p>
   <div class="actions"><button type="button" class="text" data-action="close">取消</button><button type="button" class="dangerBtn" data-act="ozPromoEnd" data-key="${esc(p.id)}">确认结束促销</button></div>`);return true
 }
 if(d.act==='ozPromoEnd'){
  const p=ozDb.promos.find(x=>x.id===k);if(!p)return true
  if(!['进行中','待开始'].includes(p.status))return true
  p.status='已结束';ozSave();dialog.close();notify('已结束促销 '+p.id+'：结束后不可延长或重启（/v1/seller-actions/change-activity）');return render(),true
 }
 if(d.act==='ozPromoArchiveAsk'){
  const p=ozDb.promos.find(x=>x.id===k);if(!p)return true
  if(!['待开始','已暂停','已结束'].includes(p.status)){notify('进行中的促销请先暂停或结束，再归档');return true}
  modal('归档促销 · '+esc(p.name),`<p>确认归档促销 <b>${esc(p.id)}</b>（${esc(p.name)}）？</p>
   <p class="hintTxt">归档后不可恢复、不可再编辑或启用；促销码与商品清单留痕，仅在「已归档」筛选下查看，可进一步删除。</p>
   <div class="actions"><button type="button" class="text" data-action="close">取消</button><button type="button" class="dangerBtn" data-act="ozPromoArchive" data-key="${esc(p.id)}">确认归档</button></div>`);return true
 }
 if(d.act==='ozPromoArchive'){
  const p=ozDb.promos.find(x=>x.id===k);if(!p)return true
  if(!['待开始','已暂停','已结束'].includes(p.status)){notify('进行中的促销请先暂停或结束，再归档');return true}
  p.status='已归档';ozSave();dialog.close();notify('已归档促销 '+p.id+'（/v1/seller-actions/archive）');return render(),true
 }
 if(d.act==='ozPromoDel'){
  const p=ozDb.promos.find(x=>x.id===k);if(!p)return true
  if(p.status!=='已归档'){notify('仅已归档的促销可删除');return true}
  modal('删除促销',`<p>确认删除已归档促销 <b>${esc(p.name)}</b>（${p.id}）？删除后不可恢复，促销码与统计一并移除。</p><div class="actions"><button type="button" class="text" data-action="close">取消</button><button type="button" class="dangerBtn" data-act="ozPromoDelDo" data-key="${esc(p.id)}">确认删除</button></div>`);return true
 }
 if(d.act==='ozPromoDelDo'){ozDb.promos=ozDb.promos.filter(p=>p.id!==k);ozSave();dialog.close();notify('促销已删除');return render(),true}
 if(d.act==='ozPromoItems'){ozPromoItemsModal(k);return true}
 if(d.act==='ozPromoItemsDo'){ozMktDo('promoItems');return true}
 if(d.act==='ozCodeEdit'){ozCodeEditModal(k);return true}
 if(d.act==='ozCodeDo'){ozMktDo('codeSave');return true}
 if(d.act==='ozStDry'){ozStrategyModal(k);return true}
 if(d.act==='ozStNew'){ozStForm=null;ozStEditModal('');return true}
 if(d.act==='ozStEdit'){ozStForm=null;ozStEditModal(k);return true}
 if(d.act==='ozStTgt'){
  if(!ozStForm)return true
  ozStReadForm()
  if(ozStForm.target===k)return true
  ozStForm.target=k
  if(k==='我的促销')ozStForm.promoId=(ozStPromosFor(ozStForm.shop)[0]||{}).id||''
  else ozStForm.activityId=(ozStActsFor()[0]||{}).id||''
  ozStEditModal(ozStForm.id||'');return true
 }
 if(d.act==='ozStSave'){
  if(!ozStForm)return true
  ozStReadForm();const f=ozStForm,err=ozStFormErr(f)
  if(err){
   ozStSync()
   const el=document.getElementById(err.field==='name'?'ozStName':err.field==='tgt'?(f.target==='平台活动'?'ozStAct':'ozStPromo'):err.field==='discount'?'ozStDisc':err.field==='stock'?'ozStMin':err.field==='interval'?'ozStInt':'ozStSkus')
   if(el&&el.focus&&el.tagName!=='DIV')el.focus()
   return notify(err.msg)
  }
  const shop=+f.shop
  const base={shop,name:String(f.name).trim(),target:f.target,activityId:f.target==='平台活动'?f.activityId:(f.id?((ozDb.strategies.find(x=>x.id===f.id)||{}).activityId||''):''),promoId:f.target==='我的促销'?f.promoId:'',interval:Math.round(+f.interval),discount:(+f.discount)/100,minStock:Math.round(+f.minStock),stockCap:Math.round(+f.stockCap),skus:[...f.skus]}
  let id=f.id
  if(id){
   const s=ozDb.strategies.find(x=>x.id===id);if(!s)return true
   Object.assign(s,base);if(s.status==='已完成'&&!ozStTargetInfo(s).ended)s.status='运行中'
   notify('已保存策略 '+id+'：下一轮起按新规则执行')
  }else{
   id='MS-'+(++ozDb.seq.strategy)
   ozDb.strategies.unshift({id,...base,status:'运行中',created:nowStr().slice(5,10),rounds:[]})
   notify('已创建批量策略 '+id+'：'+f.skus.length+' 个指定 SKU · 目标 '+ozStTargetInfo(base).name)
  }
  ozStForm=null;ozSave();dialog.close();render();return true
 }
 if(d.act==='ozStRun'){ozStRunAsk(k);return true}
 if(d.act==='ozStRunDo'){
  const s=ozDb.strategies.find(x=>x.id===k);if(!s)return true
  const r=ozStrategyRun(s);dialog.close();render();notify('已运行一轮：扫描 '+r.scanned+' · 提交 '+r.joined+' · 跳过 '+r.skipped);return true
 }
 if(d.act==='ozStTgl'){ozStTglAsk(k);return true}
 if(d.act==='ozStTglDo'){
  const s=ozDb.strategies.find(x=>x.id===k);if(!s)return true
  if(ozStSt(s)==='已完成'){dialog.close();notify('目标已结束，策略已完成为「已完成」，无需切换');return true}
  s.status=s.status==='运行中'?'已暂停':'运行中';ozSave();dialog.close();notify('策略「'+s.name+'」已'+(s.status==='运行中'?'恢复运行':'暂停：不再轮询提交，已加入活动的商品不会退出'));return render(),true
 }
 if(d.act==='ozStDel'){ozStDelAsk(k);return true}
 if(d.act==='ozStDelDo'){ozDb.strategies=ozDb.strategies.filter(s=>s.id!==k);ozSave();dialog.close();notify('策略已删除');return render(),true}
 if(d.act==='ozStCopy'){
  const s=ozDb.strategies.find(x=>x.id===k);if(!s)return true
  const id='MS-'+(++ozDb.seq.strategy)
  ozDb.strategies.unshift({...s,id,name:s.name+'（副本）',status:'已暂停',created:nowStr().slice(5,10),rounds:[],skus:[...s.skus]})
  ozSave();dialog.close();notify('已复制为 '+id+'（默认暂停；改好折扣 / 目标后再恢复）');return render(),true
 }
 return false
}
// 「⋯」更多操作弹窗：按对象状态收敛可执行动作
function ozMkMoreModal(key){
 const i=String(key).indexOf(':'),kind=i>0?key.slice(0,i):key,k=i>0?key.slice(i+1):''
 let title='',sub='',btns=[]
 if(kind==='act'){
  const a=ozDb.actions.find(x=>x.id===k);if(!a)return
  const pc=a.pcode
  title=a.name;sub=`${a.id} · ${ozBadge(a.status)} · ${pc?'平台促销码 '+esc(pc.code):'折扣 '+Math.round(a.discount*100)+'%'}`
  if(a.status!=='已结束')btns.push(`<button type="button" class="primary" data-act="ozJoin" data-key="${esc(a.id)}">${pc?'报名商品':'报名 / 加入商品'}</button>`)
  btns.push(`<button type="button" data-act="ozDetail" data-kind="action" data-key="${esc(a.id)}">查看活动详情</button>`)
  if(pc&&a.status!=='已结束')btns.push(`<button type="button" data-act="ozCopy" data-key="${esc(pc.code)}">复制平台促销码</button>`)
  if(a.status!=='已结束'&&!pc)btns.push(`<button type="button" data-act="ozAutoToggle" data-key="${esc(a.id)}">${a.auto?'停用自动加入':'启用自动加入'}</button>`)
 }else if(kind==='pcode'){
  const a=ozDb.actions.find(x=>x.id===k);if(!a||!a.pcode)return
  title=a.name;sub=`${a.id} · ${ozBadge(a.status)} · 平台促销码 ${esc(a.pcode.code)}`
  if(a.status!=='已结束')btns.push(`<button type="button" class="primary" data-act="ozJoin" data-key="${esc(a.id)}">报名商品</button>`)
  btns.push(`<button type="button" data-act="ozDetail" data-kind="action" data-key="${esc(a.id)}">查看活动详情</button>`,`<button type="button" data-act="ozCopy" data-key="${esc(a.pcode.code)}">复制平台促销码</button>`)
 }else if(kind==='promo'){
  const p=ozDb.promos.find(x=>x.id===k);if(!p)return
  title=p.name;sub=`${p.id} · ${ozBadge(p.status)} · ${ozPromoOffer(p)}`
  const editable=['待开始','进行中','已暂停'].includes(p.status)
  btns.push(`<button type="button" data-act="ozDetail" data-kind="promo" data-key="${esc(p.id)}">查看促销详情</button>`)
  if(editable)btns.push(`<button type="button" data-act="ozPromoEdit" data-key="${esc(p.id)}">编辑促销</button>`)
  if(p.mech==='促销码'&&editable)btns.push(`<button type="button" data-act="ozCodeEdit" data-key="${esc(p.id)}">管理促销码</button>`)
  if(p.status==='进行中')btns.push(`<button type="button" data-act="ozPromoTgl" data-key="${esc(p.id)}">暂停促销</button>`)
  if(p.status==='已暂停')btns.push(`<button type="button" data-act="ozPromoTgl" data-key="${esc(p.id)}">启用促销</button>`)
  if(['进行中','待开始'].includes(p.status))btns.push(`<button type="button" class="dangerBtn" data-act="ozPromoEndAsk" data-key="${esc(p.id)}">结束促销</button>`)
  if(['待开始','已暂停','已结束'].includes(p.status))btns.push(`<button type="button" data-act="ozPromoArchiveAsk" data-key="${esc(p.id)}">归档促销</button>`)
  if(p.status==='已归档')btns.push(`<button type="button" class="dangerBtn" data-act="ozPromoDel" data-key="${esc(p.id)}">删除促销</button>`)
 }else if(kind==='code'){
  const p=ozDb.promos.find(x=>x.id===k);if(!p)return
  title=p.name;sub=`${p.id} · 促销码促销 · ${ozBadge(p.status)}`
  const editable=['待开始','进行中','已暂停'].includes(p.status)
  btns.push(`<button type="button" data-act="ozDetail" data-kind="promo" data-key="${esc(p.id)}">查看所属促销</button>`)
  if(editable)btns.push(`<button type="button" data-act="ozCodeEdit" data-key="${esc(p.id)}">改码 / 加码</button>`,`<button type="button" data-act="ozPromoEdit" data-key="${esc(p.id)}">编辑所属促销</button>`)
  if(p.status==='进行中')btns.push(`<button type="button" data-act="ozPromoTgl" data-key="${esc(p.id)}">暂停促销</button>`)
  if(p.status==='已暂停')btns.push(`<button type="button" data-act="ozPromoTgl" data-key="${esc(p.id)}">启用促销</button>`)
  if(['进行中','待开始'].includes(p.status))btns.push(`<button type="button" class="dangerBtn" data-act="ozPromoEndAsk" data-key="${esc(p.id)}">结束促销</button>`)
  if(['待开始','已暂停','已结束'].includes(p.status))btns.push(`<button type="button" data-act="ozPromoArchiveAsk" data-key="${esc(p.id)}">归档促销</button>`)
  if(p.status==='已归档')btns.push(`<button type="button" class="dangerBtn" data-act="ozPromoDel" data-key="${esc(p.id)}">删除促销</button>`)
 }else if(kind==='st'){
  const s=ozDb.strategies.find(x=>x.id===k);if(!s)return
  const cur=ozStSt(s),t=ozStTargetInfo(s)
  title=s.name;sub=`${s.id} · ${ozStTag2(cur)} · ${esc(ozShop(s.shop).name)} · ${esc(s.target)}：${esc(t.name)}`
  const g1=[{a:'ozDetail',d:'查看详情与试算',kind:'strategy'}]
  const g2=[]
  if(cur==='运行中')g2.push({a:'ozStRun',d:'先预览将提交 / 跳过的 SKU，确认后才写入'})
  g2.push({a:'ozStEdit',d:'改名称、目标活动 / 促销、折扣、库存区间、SKU'})
  g2.push({a:'ozStCopy',d:'复制一条同规则的新策略（默认暂停）'})
  if(cur!=='已完成')g2.push({a:'ozStTgl',d:cur==='运行中'?'暂停轮询提交（已加入商品不退出）':'按策略规则继续轮询'})
  const g3=[{a:'ozStDel',d:'删除策略与全部轮次记录，不可恢复',danger:true}]
  const grp=(tt,arr)=>arr.length?`<div class="ozMoreGrp"><h5>${tt}</h5><div>${arr.map(x=>`<button type="button" class="ozMoreIt${x.danger?' ozMoreIt--danger':''}" data-act="${x.a}" data-key="${esc(s.id)}"${x.kind?` data-kind="${x.kind}"`:''}><i>${icon(x.danger?'TriangleAlert':x.a==='ozStRun'?'Play':x.a==='ozStEdit'?'Pencil':x.a==='ozStCopy'?'Copy':x.a==='ozStTgl'?(cur==='运行中'?'Pause':'Play'):'Eye',15)}</i><span><b>${x.t}</b><small>${x.d}</small></span></button>`).join('')}</div></div>`:''
  g1[0].t='查看详情与试算';g2.forEach(x=>x.t={'ozStRun':'运行一轮','ozStEdit':'编辑策略','ozStCopy':'复制为新策略','ozStTgl':cur==='运行中'?'暂停策略':'恢复策略'}[x.a]);g3[0].t='删除策略'
  modal('更多操作 · '+esc(title),`<p class="muted">${sub}</p><div class="ozMoreMenu">${grp('查看',g1)}${grp('流转',g2)}${grp('危险操作',g3)}</div><div class="actions">${btn('关闭','draftCancel')}</div>`,true,'ozOlMoreDlg')
  return
 }
 if(!btns.length)return
 modal('更多操作 · '+esc(title),`<p class="muted">${sub}</p><div class="ozMoreActs">${btns.join('')}</div><div class="actions"><button type="button" class="text" data-action="close">关闭</button></div>`)
}

// ================= 弹窗内联动 =================
const ozPiPickSync=()=>{
 const box=document.getElementById('ozPiList');if(!box)return
 const all=[...box.querySelectorAll('input[name=ozPi]')],en=all.filter(x=>!x.disabled),picked=en.filter(x=>x.checked).map(x=>x.value)
 const c=document.getElementById('ozPiCnt');if(c)c.innerHTML=`已选 <b>${picked.length}</b> / 可选 ${en.length}`
 const add=picked.filter(x=>!ozPiOrig.includes(x)).length,del=ozPiOrig.filter(x=>!picked.includes(x)).length
 const df=document.getElementById('ozPiDiff');if(df)df.textContent=!picked.length?'至少保留 1 个促销商品':(add+del?`待保存：新增 ${add} · 移除 ${del}`:'未做改动')
 const sb=document.getElementById('ozPiSave');if(sb)sb.disabled=!picked.length||(!add&&!del)
}
document.addEventListener('change',e=>{
 const t=e.target
 if(!t||!t.dataset&&!t.id)return
 if(t.name==='ozPwItem')ozPwPickSync()
 if(t.name==='ozPi')ozPiPickSync()
 if(t.id==='ozStS'){if(!ozStForm)return;ozStReadForm();const shop=ozStForm.shop;ozStForm.skus=ozStForm.skus.filter(o=>ozDb.products.some(p=>p.offerId===o&&p.shop===+shop));ozStForm.orig=(ozStForm.orig||[]).filter(o=>ozDb.products.some(p=>p.offerId===o&&p.shop===+shop));if(ozStForm.target==='平台活动'){const a=ozStActsFor()[0];if(a&&!ozDb.actions.some(x=>x.id===ozStForm.activityId&&x.status!=='已结束'))ozStForm.activityId=a.id}else{const p=ozStPromosFor(shop)[0];ozStForm.promoId=p?p.id:''};ozStEditModal(ozStForm.id||'');return}
 if(t.id==='ozStAct'||t.id==='ozStPromo'||t.name==='ozStSku')ozStSync()
 if(t.dataset.ozas!==undefined)ozAutoAddModal(t.value)
})
document.addEventListener('input',e=>{
 const t=e.target,id=t&&t.id
 if(!id)return
 if(id==='ozPwFrom'||id==='ozPwTo'){
  if(!ozPromoWiz)return;ozPwRead();const d=document.getElementById('ozPwDays');if(d)d.textContent=ozPwDaysTxt(ozPromoWiz)
 }
 if(id==='ozPwSearch'&&ozPromoWiz){
  const v=t.value.trim().toLowerCase();document.querySelectorAll('#ozPwItems .ozMkPick').forEach(x=>{x.style.display=!v||(x.dataset.q||'').includes(v)?'':'none'});ozPwPickSync()
 }
 if(id==='ozCdCodes')ozCdLive()
 if(id==='ozPiSearch'){const v=t.value.trim().toLowerCase();document.querySelectorAll('#ozPiList .ozMkPick').forEach(x=>{x.style.display=!v||(x.dataset.q||'').includes(v)?'':'none'})}
 if(id==='ozStSearch'){const v=t.value.trim().toLowerCase();document.querySelectorAll('#ozStSkus .ozMkPick').forEach(x=>{x.style.display=(x.dataset.shop===(document.getElementById('ozStS')||{}).value)&&(!v||(x.dataset.q||'').includes(v))?'':'none'})}
 if(id==='ozStDisc'||id==='ozStMin'||id==='ozStCap'||id==='ozStInt'||id==='ozStName')ozStSync()
})
document.addEventListener('keydown',e=>{
 const t=e.target;if(!t||!t.id||e.key!=='Enter')return
 if(t.id==='ozPwCityIn'){e.preventDefault();ozMktAct({act:'ozPwCityAdd',key:''})}
 if(t.id==='ozPwWhIn'){e.preventDefault();ozMktAct({act:'ozPwWhAdd',key:''})}
 if(t.id==='ozPwSearch'||t.id==='ozStSearch'||t.id==='ozPiSearch')e.preventDefault()
})

// 促销向导关闭保护：X / 取消 / Esc 先确认，避免已填内容直接丢失
function ozPwCloseAsk(){
 if(!ozPromoWiz)return
 ozPwRead() // 输入框里的改动还没写回 w，先同步再判断是否脏
 if(ozPwSnap(ozPromoWiz)===ozPwInit){ozPromoWiz=null;dialog.close();return}
 ozPwConfirm=true
 modal('关闭促销向导','<p>已填写的内容不会保存，确认关闭向导？</p><div class="actions"><button type="button" data-act="ozPwResume">继续编辑</button><button type="button" class="dangerBtn" data-act="ozPwCloseDo">确认关闭</button></div>')
}
const ozDlgEl=()=>document.querySelector('dialog') // app.js 在平台脚本之后加载，不能在这里顶层引用 dialog
ozDlgEl().addEventListener('click',e=>{
 if(!ozPromoWiz||ozPwConfirm)return
 const b=e.target.closest('[data-action="close"]')
 if(b&&ozDlgEl().contains(b)){e.preventDefault();e.stopPropagation();ozPwCloseAsk()}
},true)
ozDlgEl().addEventListener('cancel',e=>{
 if(!ozPromoWiz)return
 e.preventDefault()
 if(ozPwConfirm){ozPwConfirm=false;ozPromoWizardModal()}else ozPwCloseAsk()
})