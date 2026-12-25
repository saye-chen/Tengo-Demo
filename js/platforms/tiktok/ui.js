// TikTok Shop 页面共用零件：只做展示与按钮拼装，业务口径在各模块文件；列表 / 分页 / 筛选 / 持久化沿用 platform-kit 的 pk* 组件。
const TT='tiktok'
const ttS=()=>pkS(TT)
const ttInput=(id,label,ph,val,type)=>`<label>${label}<input id="${id}" type="${type||'text'}" placeholder="${esc(ph||'')}" value="${esc(val??'')}"></label>`
const ttSelF=(id,label,opts,cur)=>`<label>${label}<select id="${id}">${opts.map(o=>{const [v,l]=Array.isArray(o)?o:[o,o];return `<option value="${esc(v)}" ${String(v)===String(cur??'')?'selected':''}>${esc(l)}</option>`}).join('')}</select></label>`
const ttBtn=(cmd,label,key,cls='text')=>`<button class="${cls}" data-act="pfDo" data-p="${TT}" data-k="${cmd}" ${key!==undefined?`data-key="${esc(key)}"`:''}>${label}</button>`
const ttDetailBtn=(kind,key,label)=>pkDetail(TT,kind,key,label||'详情')
const ttShopCell=i=>{const s=ttShop(i);return `<div class="store"><i class="c${i%4}">${esc(s.code)}</i>${esc(s.short)}</div>`}
const ttBar=(p,head,rows,page,empty)=>pkCard('',pkTable(head,rows,empty)+pkPager(p,page))
const ttTabs=(items,cur)=>`<div class="filters ttTabs">${items.map(([t,l,c])=>`<button class="${cur===t?'active':''}" data-act="pfTab" data-p="${TT}" data-k="${esc(t)}">${l}${c!==undefined?` <em class="ttCnt">${c}</em>`:''}</button>`).join('')}</div>`
const ttSubs=(items,cur)=>`<div class="filters">${items.map(([t,l])=>`<button class="${cur===t?'active':''}" data-act="pfSub" data-p="${TT}" data-k="${esc(t)}">${l}</button>`).join('')}</div>`
const ttTools=html=>`<div class="filters toolbar">${html}</div>`
const ttOps=(...xs)=>xs.filter(Boolean).join('')
const ttIn=i=>i==null||ttInScope(i)
const ttFind=(list,id)=>list.find(x=>x.id===id||x.no===id)||null
const ttShopSel=(id,cur)=>ttSelF(id,'店铺',ttScoped().map(s=>[s.i,s.name]),cur??ttScoped()[0]?.i)
const ttScopeNote=()=>`<div class="pkNotice">当前范围：${ttScoped().length} 家已授权店铺（顶部可切换主体 / 市场 / 店铺；待授权店不进入统计与列表）。</div>`
// 按范围取列表
const ttInScopeList=(list,key='shop')=>list.filter(x=>ttInScope(x[key]))
// 表格操作列按钮组（统一样式）
const ttActCol=(...xs)=>`<span class="ttOps">${ttOps(...xs)}</span>`
// 状态计数页签：tabs = [[值, 文案, 过滤函数?]...]
const ttCountTabs=(all,defs,cur)=>ttTabs(defs.map(([v,l])=>[v,l,v===''?all.length:all.filter(x=>v==='__'?true:(Array.isArray(v)?v.includes(x.status):x.status===v)).length]),cur)
// 单行 key-value 表
const ttKv=rows=>pkKv(rows)
// 安全数值
const ttFix=(v,n=2)=>Number(v||0).toFixed(n)
const ttInt=v=>Math.round(Number(v)||0)
// 履约责任策略（订单与履约模块与 platform-kit 的 pkFul* 共用以保持交接 / 退货流程一致）
const ttFulfillment=o=>{
 const own=o.shippingType==='SELLER',platform=o.shippingType==='TIKTOK'
 return {label:own?'卖家物流 · 填写运单':platform?'平台物流 · 核对包裹':'待同步物流方式',ship:own||platform,assigned:platform,carrier:platform?'TTS-DEMO':'',decide:true}
}
const ttFlow={db:tiktokDb,key:TT_STORE,prefix:TT,shop:ttShop,shops:ttShops,visible:ttInScope,policy:ttFulfillment,button:ttBtn}
// 写动作登记表：各模块用 Object.assign(PLAT_DO.tiktok||{}, {...}) 追加命令
const TTD=(PLAT_DO.tiktok=PLAT_DO.tiktok||{})
// 物流轨迹：由订单状态派生（演示），已交接待揽收 → 已发货 → 已完成
function ttTrack(o){
 const rows=[{at:o.date+' 10:00',text:'订单已支付，等待卖家处理'}]
 if(['待揽收','已发货','已完成','部分退款'].includes(o.status))rows.push({at:o.date+' 18:30',text:'卖家已交接包裹'+(o.tracking&&o.tracking!=='—'?'，运单号 '+o.tracking:'')})
 if(['已发货','已完成'].includes(o.status)){rows.push({at:pkDay(0)+' 08:15',text:'承运商已揽收'});rows.push({at:pkDay(0)+' 15:40',text:'运输中 · 离开始发仓'})}
 if(o.status==='已完成')rows.push({at:pkDay(0)+' 12:00',text:'已签收 · 收件人本人'})
 if(!o.tracking||o.tracking==='—')rows.push({at:'—',text:'暂无轨迹：运单号未回传，等待承运商首次扫描'})
 return rows
}
// 店铺范围选择（表单用）
function ttShopOptions(onlyIdx){const l=(onlyIdx!==undefined?[ttShop(onlyIdx)]:ttScoped());return l.map(s=>[s.i,s.name])}
// 从弹窗取值
const ttVal=id=>((document.getElementById(id)||{}).value||'').trim()
const ttNum=id=>{const raw=ttVal(id);const v=Number(raw);return raw!==''&&Number.isFinite(v)?v:NaN}
// 弹窗内底部按钮区
const ttActs=(...xs)=>`<div class="actions">${ttOps(...xs)}</div>`
const ttWarn=msg=>`<p class="hintTxt" role="alert" style="color:#c2372b">${esc(msg)}</p>`
// 着色 KPI 卡（左侧强调色条 + 副说明），避免黑字平铺
const TT_COLORS=['#4d6bfe','#2aa56a','#e59a1a','#8b5cf6','#0ea5e9','#e11d48','#0d9488']
const ttKpi=items=>'<div class="stats pkStats ttKpi">'+items.map(([k,v,sub,col],i)=>`<div class="card stat" style="border-left:3px solid ${col||TT_COLORS[i%TT_COLORS.length]}"><small>${k}</small><strong>${v}</strong>${sub?`<em class="pkSub">${sub}</em>`:''}</div>`).join('')+'</div>'
// 时间轴（物流轨迹 / 活动日历）
const ttTrackList=rows=>`<ul class="ttTrack">${rows.map(r=>`<li><b>${esc(r.text)}</b><small class="pkSub">${esc(r.at)}</small></li>`).join('')}</ul>`