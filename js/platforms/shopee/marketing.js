// ================= 活动营销：营销总览 / 平台活动 / 店铺营销 =================
// 店铺自建营销工具对齐 Shopee Open Platform v2 营销 API（均为 shop 级接口，需店铺授权）：
//   discount / shop_flash_sale / bundle_deal / add_on_deal / voucher / follow_prize / top_picks / shop_category
// 平台活动（活动报名：自主提报 / 商品议价 / 商品确认）没有完整的公开 Open API（CNSC 卖家中心 → 营销中心 → 活动报名），
// Open Platform 文档 offer 模块仅列出 v2.offer.accept_offer；本模块平台活动为本地模拟。
const MKT_NOW='2026-12-17 15:00'
const MKT_TABS='折扣促销 店铺秒杀 套装优惠 加购优惠 优惠券 关注有礼 精选商品 店铺分类'
const MKT_TAB_KEY={'折扣促销':'discounts','店铺秒杀':'flashSales','套装优惠':'bundleDeals','加购优惠':'addOnDeals','优惠券':'vouchers','关注有礼':'followPrizes','精选商品':'topPicks','店铺分类':'shopCategories'}
const MKT_TOOL={discounts:'折扣促销',flashSales:'店铺秒杀',bundleDeals:'套装优惠',addOnDeals:'加购优惠',vouchers:'优惠券',followPrizes:'关注有礼',topPicks:'精选商品',shopCategories:'店铺分类'}
const MKT_HAS_END=['discounts','flashSales','bundleDeals','addOnDeals','vouchers','followPrizes']
// 套装优惠 fix_price / discount_value 的站点合法区间（官方 FAQ 254：SG/MY 0.1 起，TH 1 起，PH 5 起，ID 99 起，VN 1000 起）
const MKT_BD_RANGE={SG:[0.1,1e9],MY:[0.1,1e9],TH:[1,1e9],PH:[5,1e6],VN:[1000,1e8],TW:[1,499999],ID:[99,1e9]}
const MKT_API={
 discounts:{prefix:'DC',scene:'清库存 / 推爆款：搜索与商品页显示折扣标签；折后价按 item × model 设置，折扣幅度 ≤90%。',list:'v2.discount.add_discount · add_discount_item · update_discount · update_discount_item · get_discount · get_discount_list · end_discount · delete_discount · delete_discount_item',note:'shop 级接口（需该店授权）。按 item_id × model_id 设置折后价 discount_price，折后价必须低于原价；purchase_limit 为每人限购；end_time 至少比 start_time 晚 1 小时；单活动最多 1000 个商品；进行中只能缩短结束时间，开始时间不可改；SIP 主店另有 get_sip_discounts / set_sip_discount / delete_sip_discount。',add:'v2.discount.add_discount',upd:'v2.discount.update_discount / update_discount_item',end:'v2.discount.end_discount',del:'v2.discount.delete_discount'},
 flashSales:{prefix:'FS',scene:'限时冲量：指定未来 2 周内的场次时段，店铺秒杀专区/搜索页显示倒计时与秒杀标。',list:'v2.shop_flash_sale.get_time_slot_id · get_item_criteria · create_shop_flash_sale · add_shop_flash_sale_items · get_shop_flash_sale_list · get_shop_flash_sale_items · update_shop_flash_sale · update_shop_flash_sale_items · delete_shop_flash_sale · delete_shop_flash_sale_items',note:'2024-09 上线的新接口组。先 get_time_slot_id 取可用时段（约未来 2 周，且开始时间须晚于当前时间）、get_item_criteria 校验商品；每个商品填秒杀价、秒杀库存、每人限购（必填）；「店铺秒杀」≠ Shopee 平台秒杀（平台秒杀走卖家中心活动报名，无公开 API）。',add:'v2.shop_flash_sale.create_shop_flash_sale',upd:'v2.shop_flash_sale.update_shop_flash_sale / update_shop_flash_sale_items',end:'v2.shop_flash_sale.delete_shop_flash_sale_items（无 end 接口，停止即移除商品/删除场次）',del:'v2.shop_flash_sale.delete_shop_flash_sale'},
 bundleDeals:{prefix:'BD',scene:'提客单：任选 N 件享固定套装价 / 折扣 / 立减，适合强关联商品与多件起售。',list:'v2.bundle_deal.add_bundle_deal · add_bundle_deal_item · get_bundle_deal_list · get_bundle_deal · get_bundle_deal_item · update_bundle_deal · update_bundle_deal_item · end_bundle_deal · delete_bundle_deal · delete_bundle_deal_item',note:'rule_type：1 FIX_PRICE 固定套装价 / 2 DISCOUNT_PERCENTAGE 折扣% / 3 DISCOUNT_VALUE 立减金额；名称 1–25 字符；min_amount 2–3000；end_time 至少比 start_time 晚 1 小时且活动时长 < 6 个月；purchase_limit 1–999999999；fix_price / discount_value 有站点下限（PH 5、TH 1、SG/MY 0.1、VN 1000）；进行中不可改开始时间、件数与优惠规则，结束时间不可延后。',add:'v2.bundle_deal.add_bundle_deal',upd:'v2.bundle_deal.update_bundle_deal / update_bundle_deal_item',end:'v2.bundle_deal.end_bundle_deal',del:'v2.bundle_deal.delete_bundle_deal'},
 addOnDeals:{prefix:'AO',scene:'主推品带滞销品 / 提客单：买主商品即可低价加购（可设 0 作赠品）。',list:'v2.add_on_deal.add_add_on_deal · add_add_on_deal_main_item · add_add_on_deal_sub_item · get_add_on_deal_list · get_add_on_deal · get_add_on_deal_main_item · get_add_on_deal_sub_item · update_add_on_deal · update_add_on_deal_main_item · update_add_on_deal_sub_item · end_add_on_deal · delete_add_on_deal · delete_add_on_deal_main_item · delete_add_on_deal_sub_item',note:'主商品（main_item）与加购商品（sub_item）分开接口维护；加购价必须低于加购商品当前价（可设 0 作赠品）；purchase_limit 为每单加购限购；进行中不可改开始时间，结束时间只能提前。',add:'v2.add_on_deal.add_add_on_deal',upd:'v2.add_on_deal.update_add_on_deal / update_add_on_deal_main_item / update_add_on_deal_sub_item',end:'v2.add_on_deal.end_add_on_deal',del:'v2.add_on_deal.delete_add_on_deal'},
 vouchers:{prefix:'VC',scene:'拉首单 / 满减提客单 / 隐藏券只发码：可设全店券或指定商品券，支持首页/FEED/直播展示。',list:'v2.voucher.add_voucher · get_voucher · get_voucher_list · update_voucher · end_voucher · delete_voucher',note:'voucher_type：1 店铺券 / 2 商品券（需 item_list）；reward_type：1 固定金额满减 / 2 折扣百分比 / 3 金币返现；折扣与金币返现用 percentage + max_price（0=不封顶）；代码 3–5 位 A-Z / 0-9 且同店有效券唯一；最长有效期 3 个月；display_channel_list [1 全部页面, 3 Feed, 4 直播]（空 = 隐藏）；已开始后 start_time 不可改。',add:'v2.voucher.add_voucher',upd:'v2.voucher.update_voucher',end:'v2.voucher.end_voucher',del:'v2.voucher.delete_voucher'},
 followPrizes:{prefix:'FP',scene:'涨粉：买家关注店铺即把优惠券发到券包，适合新店冷启动与老客沉淀。',list:'v2.follow_prize.add_follow_prize · get_follow_prize_list · get_follow_prize_detail · update_follow_prize · end_follow_prize · delete_follow_prize',note:'奖励类型当前仅为优惠券（买家关注即发到券包）；结束时间须比开始时间晚 ≥1 天、活动最长 90 天；名称 ≤20 字符；已开始后开始时间不可改。',add:'v2.follow_prize.add_follow_prize',upd:'v2.follow_prize.update_follow_prize',end:'v2.follow_prize.end_follow_prize',del:'v2.follow_prize.delete_follow_prize'},
 topPicks:{prefix:'TP',scene:'店铺首页精选位：手动挑选爆款排序展示，常换常新。',list:'v2.top_picks.add_top_picks · get_top_picks_list · update_top_picks · delete_top_picks',note:'店铺「精选商品」集合：集合名称 + 商品列表（顺序即展示顺序）；同店集合名唯一（top_pick_name_duplication）、同集合商品不可重复；Demo 限制每集合 1–8 个商品；无「结束」概念，直接改集合或删除。',add:'v2.top_picks.add_top_picks',upd:'v2.top_picks.update_top_picks',end:'',del:'v2.top_picks.delete_top_picks'},
 shopCategories:{prefix:'CT',scene:'店铺内导航与陈列：把商品归到自定义分类，按权重排序，提升逛店转化。',list:'v2.shop_category.add_shop_category · get_shop_category_list · update_shop_category · delete_shop_category · add_item_list · get_item_list · delete_item_list',note:'店铺分类与分类内商品分开维护：分类本身走 add/update/delete_shop_category；商品增减走 add_item_list / delete_item_list；同店分类名唯一，sort_weight 决定展示顺序。',add:'v2.shop_category.add_shop_category',upd:'v2.shop_category.update_shop_category',end:'',del:'v2.shop_category.delete_shop_category'}
}
let mkEdit=null,mkLastTab='',mkLastCampTab=''
const mktDb=()=>db.marketing
const mktList=tool=>(mktDb()[tool]||[])
const mktCur=i=>siteCurrency[stores[i].code]
const mktP=(v,i)=>fmtCur(v,mktCur(i))
const mktTs=s=>new Date(String(s).replace(' ','T')+':00').getTime()
const mktFmt=s=>String(s||'').slice(5,16)
const mktInput=s=>String(s||'').replace(' ','T')
const mktNorm=s=>String(s||'').replace('T',' ').slice(0,16)
const mktDtStr=ts=>{const d=new Date(ts),p=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+' '+p(d.getHours())+':'+p(d.getMinutes())}
const mktFindItem=(shopIdx,itemId)=>db.shopItems.find(si=>si.shopIdx===+shopIdx&&si.itemId===+itemId)
const mktModel=(si,modelId)=>si&&si.models?si.models.find(m=>m.modelId===+modelId):null
const mktOnSale=shopIdx=>db.shopItems.filter(si=>si.shopIdx===+shopIdx&&si.status==='在售')
const mktLowest=si=>Math.min(...si.models.map(m=>m.price))
const mktStock=si=>si.models.reduce((n,m)=>n+m.stock,0)
const mktTag=s=>status(s,['已停用','即将结束','即将截止','需改价','待处理','待确认','待审核','已报价','报名截止','未开始报名','已拒绝','已撤回','已放弃'].includes(s))
function mktStatus(r){
 if(r.ended)return '已停用'
 if(MKT_NOW<r.startAt)return '即将开始'
 if(MKT_NOW>r.endAt)return '已结束'
 if(mktTs(r.endAt)-mktTs(MKT_NOW)<48*3600*1000)return '即将结束'
 return '进行中'
}
function mktSlots(rec){
 // get_time_slot_id：只返回「可用」时段 —— 约未来 2 周、且开始时间晚于当前时间
 const out=[],spans=[['00:00','06:00'],['06:00','12:00'],['12:00','18:00'],['18:00','23:59']]
 for(let d=0;d<14;d++){
  const date=new Date(Date.UTC(2026,11,17+d)).toISOString().slice(0,10)
  spans.forEach(([a,b],k)=>{
   const startAt=date+' '+a,endAt=date+' '+b
   if(startAt>MKT_NOW)out.push({id:'TS'+date.replace(/-/g,'')+'-'+(k+1),startAt,endAt,label:date.slice(5)+' '+a+'–'+b})
  })
 }
 // 编辑已有场次时，把该记录当前的场次也列进来（可能已开始，标注「当前场次」）
 if(rec&&rec.slotId&&!out.some(x=>x.id===rec.slotId))out.unshift({id:rec.slotId,startAt:rec.startAt,endAt:rec.endAt,label:(rec.slotLabel||rec.slotId)+'（当前场次）',cur:true})
 return out
}
function mktRuleTxt(tool,r,shopIdx){
 if(tool==='bundleDeals'){
  if(r.ruleType===1)return `固定套装价 ${mktP(r.fixPrice,shopIdx)}（满 ${r.minAmount} 件）`
  if(r.ruleType===2)return `满 ${r.minAmount} 件 ${r.discountPercentage}% OFF`
  return `满 ${r.minAmount} 件立减 ${mktP(r.discountValue,shopIdx)}`
 }
 if(tool==='addOnDeals')return r.ruleType===1?'固定加购价（每个加购商品单独设价）':`加购商品 ${r.discountPercentage}% OFF`
 if(tool==='vouchers'){
  const rw=r.rewardType===1?`满 ${mktP(r.minBasketPrice,shopIdx)} 减 ${mktP(r.discountAmount,shopIdx)}`:r.rewardType===2?`${r.percentage}% OFF，最高减 ${r.maxPrice?mktP(r.maxPrice,shopIdx):'不封顶'}（门槛 ${mktP(r.minBasketPrice,shopIdx)}）`:`${r.percentage}% 金币返现，最高 ${r.maxPrice?mktP(r.maxPrice,shopIdx):'不封顶'}（门槛 ${mktP(r.minBasketPrice,shopIdx)}）`
  return (r.voucherType===1?'店铺券 · ':'商品券 · ')+rw
 }
 if(tool==='followPrizes'){
  return r.rewardType===1?`关注领 ${mktP(r.discountAmount,shopIdx)} 券（门槛 ${mktP(r.minBasketPrice,shopIdx)}）`:`关注领 ${r.percentage}% 折扣券，最高 ${r.maxPrice?mktP(r.maxPrice,shopIdx):'不封顶'}（门槛 ${mktP(r.minBasketPrice,shopIdx)}）`
 }
 return ''
}
const mktPanel=(head,rows,msg)=>rows.length?`<article class="card mktTbl mk2Tbl">${table(head,rows)}</article>`:empty(msg||'当前筛选条件下暂无记录。')
const mktRo=pairs=>'<div class="roGrid">'+pairs.map(([k,v])=>`<div><small>${k}</small><b>${String(v).replace(/(\d{4}-\d{2}-\d{2}(?: \d{2}:\d{2})?)/g,'<span class="nw">$1</span>')}</b></div>`).join('')+'</div>'

// ---------- UI 2.0 组件（仅活动营销使用，类名统一 mk2-*） ----------
const mk2Modal=(name,html,wide)=>modal(name,html,wide,'mk2Dlg')
const MK2_ST={'进行中':'on','即将结束':'warn','即将开始':'info','已结束':'off','已停用':'off'}
const mk2StCls=s=>MK2_ST[s]||'off'
const esc2=s=>String(s??'')
function mk2Head(name,desc,right){return `<div class="mk2Head"><div><h1>${name}</h1><p>${desc}</p></div><div class="mk2HeadAct">${right||''}</div></div>`}
const mk2TabBtn=(t,active,badge)=>t==='|'?'<i class="mk2TabsSep" aria-hidden="true"></i>':`<button type="button" role="tab" aria-selected="${active===t}" data-tab="${t}" class="${active===t?'active':''}">${t}${badge?badge(t):''}</button>`
function mk2Tabs(list,active,badge){return `<div class="mk2Tabs" role="tablist">${list.map(t=>mk2TabBtn(t,active,badge)).join('')}</div>`}
// 两行分组 tab：促销工具（含 merchant 级全球商品折扣）一行，店铺展示与效果一行；左侧组名等宽让两行按钮起点对齐
const MKT_SHOP_TAB_ROWS=[
 ['促销工具',['折扣促销','店铺秒杀','套装优惠','加购优惠','优惠券','关注有礼','全球商品折扣']],
 ['展示与效果',['精选商品','店铺分类','|','效果分析']]
]
function mk2GroupTabs(rows,active,badge){return `<div class="mk2GroupTabs">${rows.map(([lb,list])=>`<div class="mk2TabRow"><span class="mk2TabGroup">${lb}</span><div class="mk2Tabs" role="tablist">${list.map(t=>mk2TabBtn(t,active,badge)).join('')}</div></div>`).join('')}</div>`}
// tab 键盘左右切换（←/→/Home/End），焦点跟随
document.addEventListener('keydown',e=>{
 const b=e.target.closest&&e.target.closest('.mk2Tabs button[role=tab]');if(!b)return
 if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return
 const all=[...b.parentElement.querySelectorAll('button[role=tab]')];let i=all.indexOf(b)
 if(i<0)return
 e.preventDefault()
 i=e.key==='Home'?0:e.key==='End'?all.length-1:(i+(e.key==='ArrowRight'?1:-1)+all.length)%all.length
 all[i].click();const nb=document.querySelector('.mk2Tabs button[role=tab][aria-selected=true]');if(nb)try{nb.focus({preventScroll:true})}catch(_){}
})
// 表单内商品搜索：按商品名 / item_id 过滤可见行（不参与保存）
document.addEventListener('input',e=>{
 const el=e.target;if(!el.matches||!el.matches('input.mkItemQ')||e.isComposing)return
 let items=el.nextElementSibling;while(items&&!items.classList.contains('mkItems'))items=items.nextElementSibling
 if(!items)return
 const q=el.value.trim().toLowerCase()
 items.querySelectorAll(':scope > *').forEach(row=>{row.style.display=!q||row.textContent.toLowerCase().includes(q)?'':'none'})
})
// 统计卡：opt.meter 时显示占比条与百分比；opt.stateKey 时卡片可点击按状态筛选
function mk2StatRow(items,big,opt){
 opt=opt||{}
 const tot=opt.meter?items.reduce((n,x)=>n+(typeof x[1]==='number'?x[1]:0),0):0
 return `<div class="mk2StatRow${big?' big':''}${opt.meter?' meter':''}">${items.map(([k,v,c,sub,fk,fv])=>{
  const w=opt.meter&&tot>0&&typeof v==='number'?Math.round(v/tot*100):null
  const clickable=!!(opt.stateKey&&fk),on=clickable&&state[opt.stateKey]===fv
  const inner=`<span class="mk2StatTop"><i class="mk2StatDot"></i><small>${k}</small>${w!=null?`<em>${w}%</em>`:''}</span><b>${v}</b>${w!=null?`<span class="mk2StatBar"><i style="width:${w}%"></i></span>`:''}${sub?`<span class="mk2StatSub">${sub}</span>`:''}`
  return clickable?`<button type="button" class="mk2Stat ${c||''}${on?' active':''}" data-act="mktStatPick" data-key="${opt.stateKey}:${fv}" aria-pressed="${on}">${inner}</button>`:`<div class="mk2Stat ${c||''}">${inner}</div>`
 }).join('')}</div>`
}
const mk2TagCls=c=>c==='自主提报'?'k-self':c==='商品议价'?'k-nego':'k-confirm'
// 时间条：起止时间 + 剩余/倒计时 + 进度
function mk2Time(r,bare){
 const s=mktTs(r.startAt),e=mktTs(r.endAt),n=mktTs(MKT_NOW),st=mktStatus(r)
 const p=e>s?Math.round((Math.min(Math.max(n,s),e)-s)/(e-s)*100):100
 let tail=''
 if(st==='即将开始'){const h=(s-n)/3600000;tail=h>=24?`${Math.ceil(h/24)} 天后开始`:`${Math.max(1,Math.round(h))} 小时后开始`}
 else if(st==='进行中'||st==='即将结束'){const h=(e-n)/3600000;tail=h>=48?`剩 ${Math.floor(h/24)} 天 ${Math.round(h%24)} 小时`:`剩 ${Math.max(1,Math.round(h))} 小时`}
 return `<div class="mk2Time">${bare?'':`<span>${mktFmt(r.startAt)} → ${mktFmt(r.endAt)}</span>`}${tail?`<em>${tail}</em>`:''}<div class="mk2Bar"><i class="${mk2StCls(st)}" style="width:${Math.max(0,Math.min(100,p))}%"></i></div></div>`
}
// 商品名胶囊（集合 / 分类用）
// 可见筛选下拉：标签 + 当前值，已选高亮（data-filter 仍交给全局 change 监听写入 state）
function mk2Select(key,label,options){
 const cur=state[key]??''
 return `<label class="mk2Sel${cur!==''?' on':''}"><span>${label}</span><select aria-label="${label}" data-filter="${key}"><option value="">全部</option>${options.map(([v,t])=>`<option value="${v}" ${String(cur)===String(v)?'selected':''}>${t}</option>`).join('')}</select><i>▾</i></label>`
}
const MK2_FILTER_TAG='<span class="mk2FilterTag">筛选</span>'
const mk2ScopeHint=()=>`<span class="mk2Scope">数据范围：${scoped().length} 家店铺 · 跟随顶部「主体 / 市场 / 店铺」</span>`
// 分页：筛选条件（sig）变化时自动回到第 1 页；同一页内翻页保持其它状态
function mk2Slice(list,key,sig,size){
 state.mkPg=state.mkPg||{}
 const cur=state.mkPg[key]
 let pg=(cur&&cur.sig===sig)?cur.pg:1
 const pages=Math.max(1,Math.ceil(list.length/size));pg=Math.min(Math.max(1,pg),pages)
 state.mkPg[key]={sig,pg}
 return {items:list.slice((pg-1)*size,pg*size),pg,pages,total:list.length,size,key}
}
function mk2Pager(s){
 return `<div class="mk2Pager"><small>共 ${s.total} 条 · 每页 ${s.size} 条 · 第 ${s.pg} / ${s.pages} 页</small><button class="mk2Pg" data-act="mktPage" data-key="${s.key}:-1" ${s.pg<=1?'disabled':''}>上一页</button><button class="mk2Pg" data-act="mktPage" data-key="${s.key}:1" ${s.pg>=s.pages?'disabled':''}>下一页</button></div>`
}
const mk2PickOps=cls=>`<span class="mk2PickOps"><button type="button" data-act="mktPickAll" data-key="${cls}:1">全选</button><button type="button" data-act="mktPickAll" data-key="${cls}:0">清空</button></span>`
const mk2ItemFilter=()=>`<input class="q mkItemQ" placeholder="筛选商品名 / item_id" aria-label="筛选商品">`
const MK2_TOOL_DESC={discounts:'清库存 · 推爆款',flashSales:'限时冲量 · 秒杀专区',bundleDeals:'组合价 · 提客单',addOnDeals:'主推带滞销 / 赠品',vouchers:'拉首单 · 满减 / 折扣券',followPrizes:'涨粉 · 关注领券',topPicks:'店铺首页精选位',shopCategories:'店内导航与陈列'}

function mktAllPromos(){
 const out=[]
 MKT_TABS.split(' ').forEach(t=>{const tool=MKT_TAB_KEY[t];mktList(tool).forEach(r=>out.push({tool,label:t,r}))})
 return out
}
function mk2Rnd(seed){let h=2166136261;for(let i=0;i<seed.length;i++){h^=seed.charCodeAt(i);h=Math.imul(h,16777619)}return()=>{h=(Math.imul(h,1664525)+1013904223)>>>0;return h/4294967296}}
// 店铺营销活动效果（演示数据：以 工具|记录ID 为种子确定性生成；券 / 关注礼按真实演示字段 claimed、used 推导）
function mktPromoStat(tool,r){
 const st=mktStatus(r)
 if(st==='即将开始'||st==='已停用')return null
 const rnd=mk2Rnd(tool+'|'+r.id),si=r.shopIdx
 let exp,clk,ord,units,gmv
 if(tool==='vouchers'){
  exp=Math.round(r.claimed*(9+rnd()*5)+rnd()*900)
  clk=Math.round(r.claimed*(1.15+rnd()*0.35))
  ord=Math.min(r.used,clk);units=Math.max(ord,Math.round(ord*(1.05+rnd()*0.35)))
  gmv=ord*((r.minBasketPrice||0)||10)
 }else if(tool==='followPrizes'){
  exp=Math.round(r.claimed*(8+rnd()*5)+rnd()*700)
  clk=Math.round(r.claimed*(1.1+rnd()*0.3))
  ord=Math.min(Math.round(r.claimed*(0.32+rnd()*0.14)),clk)
  units=ord;gmv=ord*((r.minBasketPrice||0)||10)
 }else{
  let price=18
  if(tool==='discounts'&&r.items&&r.items[0]&&r.items[0].models&&r.items[0].models[0])price=r.items[0].models[0].price
  else if(tool==='flashSales'&&r.items&&r.items[0]&&r.items[0].models&&r.items[0].models[0])price=r.items[0].models[0].promoPrice
  else if(tool==='bundleDeals')price=r.ruleType===1?(r.fixPrice||24):24
  else if(tool==='addOnDeals'&&r.subItems&&r.subItems[0])price=r.subItems[0].addOnPrice||10
  else{const id=(r.items&&r.items[0])||(r.itemIds&&r.itemIds[0]);const si2=id?mktFindItem(si,id):null;price=si2?mktLowest(si2):20}
  exp=Math.round((6500+rnd()*17000)*(st==='进行中'?0.65:1))
  clk=Math.round(exp*(0.025+rnd()*0.04))
  ord=Math.round(clk*(0.03+rnd()*0.05))
  units=Math.round(ord*(1.1+rnd()*0.6))
  gmv=Math.round(units*price*100)/100
 }
 return {exposure:exp,clicks:clk,orders:ord,units,gmv}
}
function mk2HBars(list){ // [[主标题, 数值文本, 百分比, 副标题]]
 if(!list.length)return '<p class="muted">暂无数据</p>'
 return `<div class="mk2HBars">${list.map(([lb,val,pctv,sub])=>`<div class="mk2HBar"><span title="${esc(lb)}">${lb}</span><div><i style="width:${Math.max(2,Math.min(100,pctv))}%"></i></div><b>${val}</b><em>${sub||''}</em></div>`).join('')}</div>`
}
const mk2Chips=(shopIdx,ids)=>`<div class="mk2Chips">${(ids||[]).map(id=>{const si=mktFindItem(shopIdx,id);return `<span class="mk2ChipItem">${esc(si?.name||('item_id '+id))}</span>`}).join('')||'<span class="muted">未选择商品</span>'}</div>`
function mktItemsHtml(shopIdx,ids){
 return (ids||[]).map(id=>{const si=mktFindItem(shopIdx,id);return `<div class="skuMini"><b>${esc(si?.name||('item_id '+id))}</b> <small style="display:inline">item_id ${id} · 原价 ${si?mktP(mktLowest(si),shopIdx):'—'} 起</small></div>`}).join('')||'<span class="muted">未选择商品</span>'
}

// ---------- 页面入口 ----------
// 店铺营销列表的搜索框（独立于商品管理的 state.q，避免跨模块串词）
document.addEventListener('input',e=>{
 if(!e.target.matches||!e.target.matches('input[data-mkq]')||e.isComposing)return
 const v=e.target.value;if(state.mQ===v)return
 state.mQ=v;const pos=e.target.selectionStart;render()
 const el=document.querySelector('#page input[data-mkq]');if(el){el.focus();try{el.setSelectionRange(pos,pos)}catch(_){}}
})
// 平台活动 / 报名 / 活动效果 的模糊搜索：空格分词、全部命中才保留；重渲染后还原焦点与光标
document.addEventListener('input',e=>{
 const el=e.target;if(!el.matches||!el.matches('input[data-mkp]')||e.isComposing)return
 const k=el.dataset.mkp,v=el.value;if(state[k]===v)return
 state[k]=v;const pos=el.selectionStart;render()
 const el2=document.querySelector(`#page input[data-mkp="${k}"]`);if(el2){el2.focus();try{el2.setSelectionRange(pos,pos)}catch(_){}}
})
const mk2Kw=q=>(q||'').trim().toLowerCase().split(/\s+/).filter(Boolean)
const mk2Hit=(kw,...fields)=>{const hay=fields.filter(x=>x!=null).join(' ').toLowerCase();return kw.every(w=>hay.includes(w))}
const mk2Search=(key,ph)=>`<input class="q" data-mkp="${key}" value="${esc(state[key]||'')}" placeholder="${ph}" aria-label="${ph}">`
function marketingPage(name){
 const m=mktDb()
 if(name==='营销总览')return mktOverview(m)
 if(name==='平台活动')return mktCampaignPage()
 return mktShopPage(m)
}

// ---------- 营销总览 ----------
function mktOverview(m){
 const sc=scoped()
 const promos=[]
 ;['discounts','flashSales','bundleDeals','addOnDeals','vouchers','followPrizes'].forEach(tool=>mktList(tool).filter(r=>sc.some(s=>s.i===r.shopIdx)).forEach(r=>promos.push({tool,label:MKT_TOOL[tool],r})))
 mktGDScope().forEach(r=>promos.push({tool:'globalDiscounts',label:'全球商品折扣',r,gd:true}))
 promos.forEach(p=>{p.st=mktStatus(p.r);p.eff=mktPromoStat(p.tool,p.r);p.shopIdx=p.gd?mktGdOwnerShop(p.r.owner):p.r.shopIdx;p.cny=p.eff&&stores[p.shopIdx]?localToCny(p.eff.gmv,stores[p.shopIdx].code):0})
 const sts=promos.map(x=>x.st),cnt=s=>sts.filter(x=>x===s).length
 const pending=mkPendingCount()
 const effPromos=promos.filter(p=>p.eff)
 const effTot=effPromos.reduce((o,p)=>{const e=p.eff;o.cny+=p.cny;o.orders+=e.orders;o.exp+=e.exposure;o.clk+=e.clicks;return o},{cny:0,orders:0,exp:0,clk:0})
 const camps=(m.campaigns||[]).filter(c=>sc.some(s=>c.site==='全站点'||s.code===c.site))
 const campLive=camps.filter(c=>['报名中','即将截止','活动中'].includes(mktCampStatus(c))).length
 const campSigning=camps.filter(c=>['报名中','即将截止'].includes(mktCampStatus(c))).length
 const regsAll=mktRegs().filter(r=>sc.some(s=>s.i===r.shopIdx))
 const activePromos=promos.filter(p=>['进行中','即将结束'].includes(p.st))
 const head=mk2Head('营销总览','基准 '+MKT_NOW+' · 店铺自建营销（shop 级 Open API）+ 平台活动报名（CNSC 卖家中心）',link('活动营销/店铺营销','前往店铺营销','primary')+link('活动营销/平台活动','平台活动'))
 // —— KPI：进行中 / 待处理（沿用大数字卡） ——
 const endCnt=cnt('即将结束'),soonCnt=cnt('即将开始')
 const kpis=mk2StatRow([
  ['进行中活动',activePromos.length,'on','店铺营销 + 全球商品折扣生效中'],
  ['即将开始',soonCnt,'info','尚未到开始时间'],
  ['48 小时内结束',endCnt,'warn','需留意结束时间'],
  ['平台活动待处理',pending,pending?'warn':'','待确认 / 需改价 / 待报名']
 ],true)
 // —— 促销结果条：活动效果一行摘要 ——
 const effStats=[
  ['活动带动成交',money(effTot.cny),`${effPromos.length} 个活动有成交`],
  ['活动订单',number(effTot.orders),effTot.orders?`客单价 ${money(effTot.cny/effTot.orders)}`:'—'],
  ['活动曝光',number(effTot.exp),effTot.exp?`点击率 ${pct(effTot.clk/effTot.exp)}`:'—'],
  ['活动点击',number(effTot.clk),effTot.clk?`点击转化 ${pct(effTot.orders/effTot.clk)}`:'—'],
  ['平台活动进行中',campLive,`报名中 / 即将截止 ${campSigning} 个`],
  ['覆盖店铺',`${new Set(activePromos.map(p=>p.shopIdx)).size} / ${sc.length}`,'有生效中活动的店铺']
 ]
 const effStrip=`<article class="card spMkEff"><div class="spMkEffTitle"><span class="t"><i class="spAdH">${icon('TrendingUp',15)}</i><b>促销结果</b></span><small>店铺自建营销 + 全球商品折扣 · 折 CNY · 演示效果</small></div><div class="spMkEffItems">${effStats.map(([k,v,sub])=>`<div><small>${k}</small><b>${v}</b><em>${sub}</em></div>`).join('')}</div></article>`
 // —— 店铺营销表现（BI 表：占比条 + 合计行 + 每页 5 家 + 看活动下钻） ——
 const shopRows=sc.map(s=>{
  const mine=promos.filter(p=>p.shopIdx===s.i),eff=mine.filter(p=>p.eff)
  const gmv=eff.reduce((n,p)=>n+p.cny,0),orders=eff.reduce((n,p)=>n+p.eff.orders,0),exp=eff.reduce((n,p)=>n+p.eff.exposure,0),clk=eff.reduce((n,p)=>n+p.eff.clicks,0)
  const myRegs=regsAll.filter(r=>r.shopIdx===s.i)
  let offerPend=0
  camps.forEach(c=>{
   if(!['报名中','即将截止'].includes(mktCampStatus(c))||!['商品议价','商品确认'].includes(c.kind))return
   ;(c.offers||[]).forEach(o=>{if(o.shopIdx!==s.i)return;const rg=mktRegOf(c.id,s.i,o.itemId);if(!rg||rg.status==='需改价')offerPend++})
  })
  return {s,gmv,orders,exp,ctr:exp?clk/exp:0,active:mine.filter(p=>['进行中','即将结束'].includes(p.st)).length,soon:mine.filter(p=>p.st==='即将开始').length,pend:myRegs.filter(r=>['需改价','待确认'].includes(r.status)).length+offerPend}
 }).sort((a,b)=>b.gmv-a.gmv)
 const maxG=Math.max(...shopRows.map(r=>r.gmv),1),totG=effTot.cny||1
 const shopSig=sc.map(s=>s.i).join(',')
 const shopPg=mk2Slice(shopRows,'ovShop',shopSig+'|shop',5)
 const shopTrs=shopPg.items.map(o=>`<tr><td>${storeLabel(o.s)}<small>${esc(o.s.code)} · ${esc(o.s.market)}</small></td><td>${spNum(`<b>${money(o.gmv)}</b>`)}${spBar(o.gmv,maxG)}<small>占 ${pct(o.gmv/totG)}</small></td><td>${spNum(number(o.orders))}</td><td>${spNum(fmtN(o.exp))}</td><td>${spNum(o.exp?pct(o.ctr):'—')}</td><td>${spNum(o.active)}</td><td>${spNum(o.soon)}</td><td>${spNum(o.pend?`<b class="negative">${o.pend}</b>`:'0')}</td><td><button class="mk2Op" data-act="mktOvShop" data-key="${o.s.i}">看活动 →</button></td></tr>`).join('')
 const shopFoot=shopRows.length>1?`<tfoot><tr><td>合计 · ${shopRows.length} 家</td><td>${spNum(`<b>${money(effTot.cny)}</b>`)}${spBar(1,1)}</td><td>${spNum(number(effTot.orders))}</td><td>${spNum(fmtN(effTot.exp))}</td><td>${spNum(effTot.exp?pct(effTot.clk/effTot.exp):'—')}</td><td>${spNum(activePromos.length)}</td><td>${spNum(soonCnt)}</td><td>${spNum(pending)}</td><td></td></tr></tfoot>`:''
 const shopCard=`<article class="card"><div class="between"><h3><i class="spAdH">${icon('Store',15)}</i>店铺营销表现 <small>${shopRows.length} 家店铺 · 按活动带动成交排序 · 每页 5 家 · 「看活动 →」跳到该店店铺营销</small></h3><small>折 CNY · 演示效果</small></div>
  <div class="wrap"><table class="spBizTbl"><thead><tr><th>店铺</th><th>活动带动成交</th><th class="num">活动订单</th><th class="num">活动曝光</th><th class="num">点击率</th><th class="num">进行中</th><th class="num">即将开始</th><th class="num">待处理</th><th>操作</th></tr></thead><tbody>${shopTrs}</tbody>${shopFoot}</table></div>${mk2Pager(shopPg)}</article>`
 // —— 平台活动报名效果：报名 → 通过 → 出成交（与「平台活动 · 活动效果」页签同源） ——
 const campRegs=regsAll.slice()
 const campEffRegs=campRegs.filter(r=>r.effect)
 const campSum=k=>campEffRegs.reduce((n,r)=>n+(r.effect[k]||0),0)
 const campGmv=campEffRegs.reduce((n,r)=>n+localToCny(r.effect.gmv,stores[r.shopIdx].code),0)
 const campPass=campRegs.filter(r=>['已通过','已确认','已报价'].includes(r.status)).length
 const campPend=campRegs.filter(r=>['待审核','需改价','待确认'].includes(r.status)).length
 const campFail=campRegs.filter(r=>['已撤回','已放弃','已拒绝'].includes(r.status)).length
 const campClk=campSum('clicks'),campOrd=campSum('orders'),campExp=campSum('exposure'),campUnits=campSum('units')
 const campAll=[...new Set(campRegs.map(r=>r.campaignId))].length,campShopN=new Set(campRegs.map(r=>r.shopIdx)).size
 const campBy={}
 campEffRegs.forEach(r=>{const c=mktCamp(r.campaignId)||{},k=r.campaignId,o=campBy[k]=campBy[k]||{name:c.name||k,gmv:0,orders:0,regs:0};o.gmv+=localToCny(r.effect.gmv,stores[r.shopIdx].code);o.orders+=r.effect.orders||0;o.regs++})
 const campList=Object.values(campBy).sort((a,b)=>b.gmv-a.gmv)
 const campMax=Math.max(...campList.map(x=>x.gmv),1)
 const campPg=mk2Slice(campList,'ovCamp',shopSig+'|camp',5)
 const campBars=campPg.total?mk2HBars(campPg.items.map(x=>[esc(x.name),money(x.gmv),x.gmv/campMax*100,`${x.orders} 单 · ${x.regs} 条`]))+mk2Pager(campPg):'<p class="muted">当前范围暂无已出成交效果的平台活动报名。</p>'
 const campTot=campGmv+effTot.cny
 const fnRow=(lb,n,base,cls)=>`<div class="spMkFnRow ${cls}"><small>${lb}</small><i><em style="width:${base?Math.max(4,Math.round(n/base*100)):0}%"></em></i><b>${n} 条<small>${base?pct(n/base):'—'}</small></b></div>`
 const campCard=`<section class="card mk2Panel spMkCamp">
  <div class="mk2PanelHead"><div><h3><i class="spAdH">${icon('Megaphone',15)}</i>平台活动报名效果 <small>${campRegs.length} 条报名 · ${campAll} 个平台活动 · ${campShopN} 家店铺 · ${campEffRegs.length} 条已出成交 · 折 CNY · 演示数据</small></h3></div>${link('活动营销/平台活动','平台活动 →')}</div>
  <div class="spMkCampGrid">
   <div class="spMkCampL">
    ${mk2StatRow([['活动带动成交',money(campGmv),'on',`占营销活动总成交 ${campTot?pct(campGmv/campTot):'—'}（店铺自建 ${money(effTot.cny)}）`],['成交件数',number(campUnits),'',`活动订单 ${number(campOrd)}`],['点击→成交转化',campClk?pct(campOrd/campClk):'—',`曝光 ${fmtN(campExp)} · 点击 ${fmtN(campClk)}`],['报名通过率',campRegs.length?pct(campPass/campRegs.length):'—',`待审核 / 议价 ${campPend} 条 · 未通过 ${campFail} 条`]])}
    <div class="spMkFn">${fnRow('提交报名',campRegs.length,campRegs.length,'')}${fnRow('审核通过 / 已报价',campPass,campRegs.length,'b')}${fnRow('已出成交效果',campEffRegs.length,campRegs.length,'c')}</div>
   </div>
   <div class="spMkCampR"><h4>带动成交排行 · ${campList.length} 个已出成交平台活动</h4>${campBars}</div>
  </div></section>`
 // 未来 14 天营销节奏（每天进行中 / 即将开始的活动数）
 const pad=n=>String(n).padStart(2,'0')
 const ymd=k=>{const [yy,mm,dd]=MKT_NOW.slice(0,10).split('-').map(Number);const d=new Date(yy,mm-1,dd+k);return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`}
 const days=[]
 for(let k=0;k<14;k++){
  const day=ymd(k),s0=day+' 00:00',e0=day+' 23:59'
  const n=promos.filter(x=>x.r.startAt<=e0&&x.r.endAt>=s0&&mktStatus(x.r)!=='已停用').length
  days.push({day,label:day.slice(5),n,k})
 }
 const maxN=Math.max(...days.map(d=>d.n),1)
 const rhythm=days.map(d=>`<div class="mk2RDay${d.k===0?' today':''}${d.n?'':' zero'}" title="${d.day} · ${d.n} 个活动"><b>${d.n||''}</b><i style="height:${d.n?Math.max(6,Math.round(d.n/maxN*108)):2}px"></i><small>${d.k===0?'今天':d.label}</small></div>`).join('')
 const hero=`<section class="card mk2RhythmCard">
  <div class="mk2PanelHead"><div><h3>未来 14 天营销节奏</h3><small>每天处于进行中 / 即将开始的店铺营销活动数量 · 含秒杀场次与优惠券有效期</small></div><div class="mk2Legend"><span><i class="on"></i>活动数</span><span><i class="today"></i>今天</span></div></div>
  <div class="mk2Rhythm">${rhythm}</div>
 </section>`
 // 快捷新建：工具卡片磁贴
 const tools=`<section class="card mk2ToolsCard"><div class="mk2PanelHead"><div><h3>快捷新建</h3><small>9 种营销工具 · 店铺工具直接选店创建，全球商品折扣按主体创建</small></div>${pending?`<button class="primary mk2PendingBtn" data-act="mktGoPending">平台活动待处理 ${pending} 条 →</button>`:''}</div>
  <div class="mk2Tools">${MKT_TABS.split(' ').map(t=>{const k=MKT_TAB_KEY[t];return `<button class="mk2Tool" data-act="mktNew" data-key="${k}"><span class="mk2ToolPlus">＋</span><span class="mk2ToolTxt"><b>${t}</b><small>${MK2_TOOL_DESC[k]||''}</small></span></button>`}).join('')}<button class="mk2Tool" data-act="mktNewPick" data-key="globalDiscount"><span class="mk2ToolPlus">＋</span><span class="mk2ToolTxt"><b>全球商品折扣</b><small>全球商品统一打折 · merchant 级</small></span></button></div></section>`
 // 活动成交排行 + 按营销工具分布（均分页，每页 5 条）
 const effList=effPromos.slice().sort((a,b)=>b.cny-a.cny)
 const topPg=mk2Slice(effList,'ovTop',shopSig+'|top',5)
 const topHtml=topPg.total?mk2HBars(topPg.items.map(p=>[`${p.label} · ${esc(p.r.name||p.r.slotLabel||p.r.id)}`,money(p.cny),p.cny/(effList[0].cny||1)*100,`${p.eff.orders} 单`]))+mk2Pager(topPg):'<p class="muted">当前范围暂无活动效果数据。</p>'
 const byTool={}
 effPromos.forEach(p=>{(byTool[p.label]=byTool[p.label]||{n:0,cny:0});byTool[p.label].n++;byTool[p.label].cny+=p.cny})
 const toolList=Object.entries(byTool).sort((a,b)=>b[1].cny-a[1].cny)
 const toolPg=mk2Slice(toolList,'ovTool',shopSig+'|tool',5)
 const toolHtml=toolPg.total?mk2HBars(toolPg.items.map(([lb,t])=>[lb,money(t.cny),t.cny/(toolList[0][1].cny||1)*100,`${t.n} 个活动`]))+mk2Pager(toolPg):'<p class="muted">当前范围暂无活动效果数据。</p>'
 const rankGrid=`<div class="mk2OvGrid">
  <section class="card mk2Panel"><div class="mk2PanelHead"><div><h3>活动成交排行</h3><small>按活动带动成交（折 CNY）· ${effPromos.length} 个有成交效果的活动 · 每页 5 条</small></div></div>${topHtml}</section>
  <section class="card mk2Panel"><div class="mk2PanelHead"><div><h3>按营销工具分布</h3><small>活动带动成交（折 CNY）· 共 ${toolList.length} 种工具 · 每页 5 条</small></div></div>${toolHtml}</section>
 </div>`
 // 营销日历：自建活动开始/结束 + 平台活动报名截止/开始
 const ev=[]
 promos.forEach(({tool,label,r,gd})=>{
  const s=stores[r.shopIdx],st=mktStatus(r)
  if(!['进行中','即将开始','即将结束'].includes(st))return
  const scop=gd?`${r.owner} · merchant ${r.merchantId||'—'}`:`${s.name}（${s.code}）`
  ev.push({t:r.startAt,kind:st==='即将开始'?'活动开始':'活动进行中',txt:`${label} · ${r.name||r.slotLabel||r.id}`,scope:scop,st,tool:tool==='globalDiscounts'?'globalDiscount':tool})
  ev.push({t:r.endAt,kind:'活动结束',txt:`${label} · ${r.name||r.slotLabel||r.id}`,scope:scop,st,tool:tool==='globalDiscounts'?'globalDiscount':tool})
 })
 ;(m.campaigns||[]).filter(c=>sc.some(s=>c.site==='全站点'||s.code===c.site)).forEach(c=>{
  const cst=mktCampStatus(c);if(cst==='已结束')return
  if(cst!=='未开始报名')ev.push({t:c.signEnd,kind:'报名截止',txt:'平台活动 · '+c.name,scope:c.site,st:cst})
  if(cst==='未开始报名'||cst==='报名中'||cst==='即将截止'||cst==='报名截止')ev.push({t:c.startAt,kind:'活动开始',txt:'平台活动 · '+c.name,scope:c.site,st:cst})
 })
 ev.sort((a,b)=>a.t.localeCompare(b.t))
 const sig=shopSig
 const calS=mk2Slice(ev,'ovCal',sig+'|cal',5)
 const calItems=calS.items.map(e=>{
  const op=e.tool?`<button class="mk2Op" data-act="mktGoTool" data-key="${e.tool}">查看</button>`:`<button class="mk2Op" data-go="活动营销/平台活动">查看平台活动</button>`
  return `<div class="mk2Row"><div class="mk2CalDate"><b>${mktFmt(e.t).slice(0,5)}</b><small>${mktFmt(e.t).slice(6)}</small></div><div class="mk2RowMain"><b>${e.kind} · ${esc(e.txt)}</b><small>${esc(e.scope)}</small></div><span class="mk2Badge ${mk2StCls(e.st)}">${e.st}</span>${op}</div>`
 }).join('')||'<p class="muted">当前范围暂无临近的营销节点。</p>'
 // 店铺营销活动列表（进行中 / 即将开始）
 const live=promos.filter(x=>['进行中','即将开始','即将结束'].includes(mktStatus(x.r))).sort((a,b)=>a.r.startAt.localeCompare(b.r.startAt))
 const liveS=mk2Slice(live,'ovLive',sig+'|live',5)
 const liveRows=liveS.items.map(({tool,label,r,gd})=>{const st=mktStatus(r);return `<div class="mk2Row"><span class="mk2Type">${label}</span><div class="mk2RowMain"><b>${esc(r.name||r.slotLabel||r.id)}</b><small>${gd?esc(r.owner)+' · merchant '+esc(r.merchantId||'—'):storeLabel(stores[r.shopIdx])} ${mktFmt(r.startAt)} → ${mktFmt(r.endAt)}</small></div><span class="mk2Badge ${mk2StCls(st)}">${st}</span><button class="mk2Op" data-act="mktView" data-key="${tool}:${r.id}">查看</button></div>`}).join('')||'<p class="muted">当前范围暂无进行中或即将开始的店铺营销活动。</p>'
 const matrix=[
  ['折扣促销','v2.discount.*','add_discount + add_discount_item','update_discount / update_discount_item','end_discount','delete_discount','清库存 / 推爆款（搜索页折扣标）','折后价必须低于原价（≤90% off）；按 item × model 设 discount_price；可设每人限购；≥1 小时、≤1000 个商品'],
  ['店铺秒杀','v2.shop_flash_sale.*','create_shop_flash_sale + add_shop_flash_sale_items','update_shop_flash_sale / update_shop_flash_sale_items','无 end（delete_shop_flash_sale_items / delete_shop_flash_sale）','delete_shop_flash_sale','限时冲量（秒杀专区倒计时）','先 get_time_slot_id（未来 2 周）/ get_item_criteria；每人限购必填（建议 ≤3）；秒杀库存、限购逐规格填'],
  ['套装优惠','v2.bundle_deal.*','add_bundle_deal + add_bundle_deal_item','update_bundle_deal / update_bundle_deal_item','end_bundle_deal','delete_bundle_deal','提客单（任选 N 件组合价）','rule_type 1 固定价 / 2 折扣% / 3 立减额；名称 ≤25 字；件数 2–3000；≥1 小时且 <6 个月；固定价/立减有站点下限'],
  ['加购优惠','v2.add_on_deal.*','add_add_on_deal + main_item + sub_item','update_add_on_deal / *_item','end_add_on_deal','delete_add_on_deal','主推品带滞销品 / 赠品','主商品与加购商品分开维护；加购价必须低于当前价（0 = 赠品）'],
  ['优惠券','v2.voucher.*','add_voucher','update_voucher','end_voucher','delete_voucher','拉首单 / 满减提客单 / 隐藏券发码','voucher_type 1 店铺券 / 2 商品券；reward_type 1 满减 / 2 折扣 / 3 金币返现；代码 3–5 位；最长 3 个月'],
  ['关注有礼','v2.follow_prize.*','add_follow_prize','update_follow_prize','end_follow_prize','delete_follow_prize','涨粉（关注即发券）','奖励为优惠券；结束须晚于开始 ≥1 天；最长 90 天；名称 ≤20 字符'],
  ['精选商品','v2.top_picks.*','add_top_picks','update_top_picks','—','delete_top_picks','店铺首页精选位','集合名 + 商品列表（顺序即展示顺序）；同店集合名唯一'],
  ['店铺分类','v2.shop_category.*','add_shop_category + add_item_list','update_shop_category','—','delete_shop_category / delete_item_list','店铺内导航与陈列','分类与分类内商品分开接口；同店分类名唯一，sort_weight 排序'],
  ['全球商品折扣','公开接口待核对 · CNSC 本地模拟','CNSC 卖家中心 → 营销中心 → 全球商品折扣','同左','支持提前结束','同左','对全球商品统一打折（merchant 级）','按主体选择全球商品；发布到站点后按站点币种生效；同一商品同时间段不可叠加'],
  ['平台活动','无公开列表 / 报名 API','—（CNSC 卖家中心 → 营销中心 → 活动报名）','—','—','—','跟平台大促（平台流量）','自主提报 / 商品议价 / 商品确认；Open Platform 仅 offer.accept_offer（接受平台 Offer）']
 ]
 return `<div class="mk2Page">${head}${kpis}${effStrip}${hero}${tools}${shopCard}${campCard}${rankGrid}
  <div class="mk2OvGrid">
   <section class="card mk2Panel mk2PanelList"><div class="mk2PanelHead"><div><h3>营销日历</h3><small>活动开始 / 结束 · 平台报名截止 · 共 ${calS.total} 条</small></div></div><div class="mk2Rows">${calItems}</div>${mk2Pager(calS)}</section>
   <section class="card mk2Panel mk2PanelList"><div class="mk2PanelHead"><div><h3>进行中 / 即将开始</h3><small>店铺营销活动 ${liveS.total} 个</small></div></div><div class="mk2Rows">${liveRows}</div>${mk2Pager(liveS)}</section>
  </div>
  <details class="card mk2Matrix"><summary><b>营销工具 × 官方 API 能力矩阵</b><small>8 个店铺营销工具 + 全球商品折扣 + 平台活动 · 新建 / 修改 / 结束 / 删除 对应接口与校验要点</small><span class="mk2MatrixArrow">展开</span></summary>${table(['工具','API 组','新建','修改','提前结束','删除','典型场景','官方要点'],matrix)}</details>
  <p class="hintTxt">店铺自建营销工具全部为 shop 级接口：调用前需该店铺授权（shop_id + access_token），作用于已发布的店铺商品（MPSKU）；全球商品折扣为 merchant 级（CNSC 卖家中心本地模拟，公开接口待核对）；平台活动报名无公开 API，Demo 中为本地模拟。活动效果为本地演示数据：以活动记录 ID 确定性生成，真实数据以 Shopee 卖家中心营销报表为准（Open Platform 无活动效果接口）。</p></div>`
}

// ---------- 店铺营销（8 个自建工具） ----------
function mktShopPage(m){
 const shopTabsRaw=['折扣促销','店铺秒杀','套装优惠','加购优惠','优惠券','关注有礼','|','精选商品','店铺分类','全球商品折扣','|','效果分析']
 const shopTabs=shopTabsRaw.filter(x=>x!=='|')
 const tabName=shopTabs.includes(state.tab)?state.tab:'折扣促销'
 if(tabName==='效果分析'){
  if(mkLastTab!==tabName){mkLastTab=tabName;state.mSt='';state.mShop='';state.mQ='';state.eTool='';state.eShop='';state.eSt=''}
  const head=mk2Head('店铺营销','卖家自建营销工具 · 效果分析（曝光 / 点击 / 订单 / 成交额）')
  return `<div class="mk2Page">${head}${mk2GroupTabs(MKT_SHOP_TAB_ROWS,tabName)}${mktShopEffectView()}</div>`
 }
 if(tabName==='全球商品折扣')return mktGlobalDiscountView(shopTabsRaw)
 const tool=MKT_TAB_KEY[tabName]
 if(mkLastTab!==tabName){mkLastTab=tabName;state.mSt='';state.mShop='';state.mQ=''} // 切换工具 tab 时清空筛选，避免上一个工具的状态/店铺条件残留
 const timeBased=MKT_HAS_END.includes(tool)
 const base=mktList(tool).filter(r=>scoped().some(s=>s.i===r.shopIdx))
 const q=(state.mQ||'').trim().toLowerCase()
 const hitQ=r=>!q||[r.name,r.slotLabel,r.id].concat((r.items||[]).map(it=>{const si=mktFindItem(r.shopIdx,it.itemId||it);return si?si.name:''})).some(x=>String(x||'').toLowerCase().includes(q))
 const list=base.filter(r=>hitQ(r)&&(!state.mShop||r.shopIdx===+state.mShop)&&(!timeBased||!state.mSt||mktStatus(r)===state.mSt))
 if(timeBased){ // 进行中 / 即将结束 优先，其次即将开始，已停用 / 已结束沉底；同状态按开始时间倒序
  const rk={'进行中':0,'即将结束':1,'即将开始':2,'已停用':3,'已结束':4}
  list.sort((a,b)=>(rk[mktStatus(a)]-rk[mktStatus(b)])||String(b.startAt).localeCompare(String(a.startAt)))
 }
 const cnt=s=>base.filter(r=>mktStatus(r)===s).length
 const api=MKT_API[tool],apiGrp=String(api.list).split(' ')[0].split('.').slice(0,2).join('.')+'.*'
 const toolBadge=t=>{const k=MKT_TAB_KEY[t];const rows=k?mktList(k).filter(r=>scoped().some(s=>s.i===r.shopIdx)):t==='全球商品折扣'?mktGDScope():[];const n=rows.filter(r=>['进行中','即将结束','即将开始'].includes(mktStatus(r))).length;return n?`<i class="mk2TabN">${n}</i>`:''}
 const head=mk2Head('店铺营销','卖家自建营销工具 · 对齐 Shopee Open Platform 营销 API（shop 级授权）',`<button class="primary" data-act="mktNewAny">＋ 新建营销</button>`)
 const info=`<div class="mk2Info"><span class="mk2ApiTag">${apiGrp}</span><span class="mk2Scene"><b>适用场景</b>${api.scene}</span><details class="mk2Details"><summary>接口与口径</summary><div class="mk2DetailBody"><b>官方接口 · ${api.list}</b><p>${api.note}</p></div></details></div>`
 const search=`<input class="q" data-mkq value="${esc(state.mQ||'')}" placeholder="搜索活动名称 / 记录ID / 商品名">`
 const hasFilter=state.mShop||state.mQ||(timeBased&&state.mSt)
 let stats,toolbar
 if(timeBased){
  stats=mk2StatRow([['进行中',cnt('进行中'),'on','正在生效','mSt','进行中'],['即将开始',cnt('即将开始'),'info','尚未开始','mSt','即将开始'],['即将结束',cnt('即将结束'),'warn','48 小时内结束','mSt','即将结束'],['已结束',cnt('已结束'),'off','已过结束时间','mSt','已结束'],['已停用',cnt('已停用'),'off','已提前结束','mSt','已停用']],false,{meter:true,stateKey:'mSt'})
  toolbar=`<div class="filters toolbar mk2Toolbar">${MK2_FILTER_TAG}${mk2Select('mSt','状态',[['进行中','进行中'],['即将开始','即将开始'],['即将结束','即将结束'],['已结束','已结束'],['已停用','已停用']])}${mk2Select('mShop','店铺',scoped().map(s=>[s.i,s.name]))}${search}${hasFilter?btn('✕ 清空筛选','mktClear'):''}${mk2ScopeHint()}<small>显示 ${list.length} / ${base.length} 条</small></div>`
 }else{
  // 精选商品 / 店铺分类无时间与启停概念：不显示状态统计与状态筛选
  const goods=new Set();base.forEach(r=>((tool==='topPicks'?r.items:r.itemIds)||[]).forEach(id=>goods.add(r.shopIdx+':'+id)))
  const avg=base.length?(goods.size/base.length).toFixed(1):'—'
  const unit=tool==='topPicks'?'集合':'分类'
  stats=mk2StatRow([[tabName,base.length,'info',`${unit}总数`],['包含商品',goods.size,'on','去重后商品数'],['覆盖店铺',new Set(base.map(r=>r.shopIdx)).size,'',`平均每${unit} ${avg} 个商品`]])
  toolbar=`<div class="filters toolbar mk2Toolbar">${MK2_FILTER_TAG}${mk2Select('mShop','店铺',scoped().map(s=>[s.i,s.name]))}${search}${hasFilter?btn('✕ 清空筛选','mktClear'):''}${mk2ScopeHint()}<small>显示 ${list.length} / ${base.length} 条</small></div>`
 }
 const sl=mk2Slice(list,'shop',`${tabName}|${state.mSt}|${state.mShop}|${state.mQ}|${scoped().map(s=>s.i).join(',')}`,5)
 return `<div class="mk2Page">${head}${mk2GroupTabs(MKT_SHOP_TAB_ROWS,tabName,toolBadge)}${info}${stats}${toolbar}${mktCardList(tool,sl.items,()=>`<button class="primary" data-act="mktNew" data-key="${tool}">＋ 新建${tabName}</button>`)}${mk2Pager(sl)}</div>`
}
// ---------- 全球商品折扣（merchant 级 · CNSC 卖家中心本地模拟；Open API 公开接口口径待核对） ----------
const MKT_GD_INFO={tag:'官方接口待核对 · 本地模拟',scene:'对全球商品统一打折（merchant 级），发布到各站点店铺后按站点币种生效；在 CNSC 卖家中心 → 营销中心 → 全球商品折扣 操作。Shopee Open Platform 是否提供公开接口待核对，本页不调用真实接口。'}
const mktGDList=()=>mktDb().globalDiscounts||[]
const mktGDScope=()=>mktGDList().filter(g=>!state.owner||g.owner===state.owner)
const mktGlobalProd=owner=>{const out=[],has=new Set();(db.drafts||[]).forEach(d=>{if(d.type==='global'&&d.globalItemId&&(!owner||d.owner===owner)&&!has.has(d.globalItemId)){has.add(d.globalItemId);out.push({id:d.globalItemId,owner:d.owner,merchantId:d.merchantId,name:d.name})}});return out}
const mktGdOwnerShop=owner=>{const s=stores.find(x=>x.owner===owner);return s?s.i:0}
function mktGlobalDiscountView(shopTabsRaw){
 if(mkLastTab!=='全球商品折扣'){mkLastTab='全球商品折扣';state.mSt='';state.mQ=''}
 const tabName='全球商品折扣'
 const all=mktGDScope()
 const q=(state.mQ||'').trim().toLowerCase()
 const hit=r=>!q||[r.name,r.id,r.owner].concat(r.items||[]).some(x=>String(x||'').toLowerCase().includes(q))
 const list=all.filter(r=>hit(r)&&(!state.mSt||mktStatus(r)===state.mSt))
 const rk={'进行中':0,'即将结束':1,'即将开始':2,'已停用':3,'已结束':4}
 list.sort((a,b)=>(rk[mktStatus(a)]-rk[mktStatus(b)])||String(a.startAt).localeCompare(String(b.startAt)))
 const cnt=s=>all.filter(r=>mktStatus(r)===s).length
 const hasFilter=state.mSt||state.mQ
 const toolBadge=t=>{const rows=t==='全球商品折扣'?all:mktList(MKT_TAB_KEY[t]||'').filter(r=>scoped().some(s=>s.i===r.shopIdx));const n=rows.filter(r=>['进行中','即将结束','即将开始'].includes(mktStatus(r))).length;return n?`<i class="mk2TabN">${n}</i>`:''}
 const head=mk2Head('店铺营销','卖家自建营销工具 · 全球商品折扣（merchant 级 · 对全球商品统一打折）',`<button class="primary" data-act="mktNewAny">＋ 新建营销</button>`)
 const info=`<div class="mk2Info warnTag"><span class="mk2ApiTag">${MKT_GD_INFO.tag}</span><span class="mk2Scene"><b>适用场景</b>${MKT_GD_INFO.scene}</span></div>`
 const stats=mk2StatRow([['进行中',cnt('进行中'),'on','正在生效','mSt','进行中'],['即将开始',cnt('即将开始'),'info','尚未开始','mSt','即将开始'],['即将结束',cnt('即将结束'),'warn','48 小时内结束','mSt','即将结束'],['已结束',cnt('已结束'),'off','已过结束时间','mSt','已结束'],['已停用',cnt('已停用'),'off','已提前结束','mSt','已停用']],false,{meter:true,stateKey:'mSt'})
 const toolbar=`<div class="filters toolbar mk2Toolbar">${MK2_FILTER_TAG}${mk2Select('mSt','状态',[['进行中','进行中'],['即将开始','即将开始'],['即将结束','即将结束'],['已结束','已结束'],['已停用','已停用']])}<input class="q" data-mkq value="${esc(state.mQ||'')}" placeholder="搜索活动名称 / 记录ID / 主体 / 全球商品 ID">${hasFilter?btn('✕ 清空筛选','mktClear'):''}<span class="mk2Scope">数据范围：跟随顶部「主体」· 全球商品折扣为 merchant 级，市场 / 店铺筛选不影响本页</span><small>显示 ${list.length} / ${all.length} 条</small></div>`
 const sl=mk2Slice(list,'globalDisc',`${state.mSt}|${state.mQ}|${state.owner}`,5)
 const body=sl.items.length?`<div class="mk2List">${sl.items.map(mktGdCard).join('')}</div>`:`<div class="card mk2Empty"><b>暂无匹配的全球商品折扣</b><p>${all.length?'可以换个关键词或清空筛选；':'当前主体还没有全球商品折扣。'}</p><button class="primary" data-act="mktGdNew">＋ 新建全球商品折扣</button></div>`
 return `<div class="mk2Page">${head}${mk2GroupTabs(MKT_SHOP_TAB_ROWS,tabName,toolBadge)}${info}${stats}${toolbar}${body}${mk2Pager(sl)}</div>`
}
function mktGdCard(g){
 const st=mktStatus(g),cls=MK2_ST[st]||'off'
 const items=(g.items||[]).map(id=>{const pr=mktGlobalProd().find(x=>x.id===id);return `<span class="mk2GdItem"><code>${esc(id)}</code>${esc(pr?pr.name:'（全球商品已删除）')}</span>`}).join('')
 const o=(l,a,k,c='')=>`<button class="mk2Op ${c}" data-act="${a}" data-key="${k}">${l}</button>`
 let ops=o('查看','mktGdView',g.id)
 if(!g.ended&&st!=='已结束')ops+=o('编辑','mktGdEdit',g.id)
 ops+=o('复制新建','mktGdCopy',g.id)
 if(st==='进行中'||st==='即将开始'||st==='即将结束')ops+=o('提前结束','mktGdEnd',g.id)
 ops+=o('删除','mktGdDel',g.id,'danger')
 return `<article class="mk2Card mk2GdCard ${cls}" data-id="${g.id}">
  <div class="mk2CardHead"><div class="mk2CardTitle"><span class="mk2Badge ${cls}">${st}</span><h3>${esc(g.name)}</h3><code>${g.id}</code></div><div class="mk2OpsRow">${ops}</div></div>
  <div class="mk2CardMeta"><span class="mk2Shop"><i class="c2">${esc(g.owner.slice(0,1))}</i>${esc(g.owner)} · merchant ${esc(g.merchantId||'—')}</span>${mk2Time(g)}</div>
  <div class="mk2GdRule"><b>全球商品统一 ${100-g.discountPercentage} 折</b><span>折后价 = 各站点原价 × (1 − ${g.discountPercentage}%) · 覆盖 ${g.items.length} 个全球商品</span></div>
  <div class="mk2GdItems">${items||'<span class="muted">未选择全球商品</span>'}</div>
 </article>`
}
function mktGdForm(rec,isCopy){
 const editing=!!rec&&!isCopy
 const cur=rec&&!isCopy?rec:isCopy?Object.assign({},rec,{id:null,name:((rec.name||'')+'（副本）').slice(0,60)}):null
 const owners=[...new Set((db.drafts||[]).filter(d=>d.type==='global'&&d.globalItemId).map(d=>d.owner))]
 const selItems=cur?.items||[]
 const allowed=cur&&cur.owner?[cur.owner]:owners
 const itemHtml=allowed.map(o=>{const prods=mktGlobalProd(o);if(!prods.length)return '';return `<div class="mkGdOwner"><small>${esc(o)} · merchant ${esc(prods[0].merchantId||'—')}</small>${prods.map(pr=>`<label class="chk"><input type="checkbox" class="mkGdChk" data-owner="${esc(o)}" data-mid="${esc(pr.merchantId||'')}" value="${esc(pr.id)}" ${selItems.includes(pr.id)?'checked':''}><code>${esc(pr.id)}</code> ${esc(pr.name)}</label>`).join('')}</div>`}).join('')
 const lock=cur&&mktOngoing(cur)
 return `<div class="apiBanner warnBanner"><b>${MKT_GD_INFO.tag}</b><span>${MKT_GD_INFO.scene}</span></div>
  <div class="fGrid"><label class="full">活动名称 *<input id="mkName" maxlength="60" value="${esc(cur?.name||'')}" placeholder="例如：年终大促 · 全球商品 85 折"></label>
   <label>开始时间 *<input id="mkStart" type="datetime-local" value="${cur?mktInput(cur.startAt):'2027-01-04T00:00'}" ${lock?'disabled':''}></label>
   <label>结束时间 *<input id="mkEnd" type="datetime-local" value="${cur?mktInput(cur.endAt):'2027-01-18T23:59'}"></label>
   <label>折扣 %（1–90）*<input id="mkGdPct" type="number" min="1" max="90" step="1" value="${cur?.discountPercentage??''}" placeholder="15 = 85 折"></label></div>
  ${lock?'<p class="hintTxt">活动已开始：按演示口径，开始时间不可改，结束时间只能提前。</p>':''}
  <h4 class="formSec">参与全球商品 ${mk2PickOps('mkGdChk')}<small>merchant 级 · 同一活动只能选同一主体名下的全球商品；只列出已生成 global_item_id 的全球商品</small></h4>
  ${mk2ItemFilter()}
  <div class="mkItems mkGdPick">${itemHtml||'<p class="muted">当前没有可用于全球商品折扣的全球商品（需先在「商品管理 → 采集箱」发布生成 global_item_id）。</p>'}</div>
  <p id="mkHint" class="danger"></p>
  <div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="mktGdSave">${editing?'保存修改':'创建'}</button></div>`
}
function mktGdOpen(rec,isCopy,view){
 if(view)return mk2Modal('全球商品折扣 · '+esc(rec.name),mktRo([['记录 ID',rec.id],['主体 / merchant',esc(rec.owner)+' · '+esc(rec.merchantId||'—')],['状态',mktTag(mktStatus(rec))],['开始 → 结束',rec.startAt+' → '+rec.endAt],['折扣',`${100-rec.discountPercentage} 折（${rec.discountPercentage}% OFF）`],['全球商品数',(rec.items||[]).length+' 个'],['创建时间',rec.createdAt||'—']])+`<h4 class="formSec">参与全球商品</h4><div class="mkGdItems">${(rec.items||[]).map(id=>{const pr=mktGlobalProd().find(x=>x.id===id);return `<span class="mkGdItem"><code>${esc(id)}</code>${esc(pr?pr.name:'（已删除）')}</span>`}).join('')}</div><p class="hintTxt">全球商品折扣为 merchant 级，在 CNSC 卖家中心 → 营销中心 → 全球商品折扣 操作；Open Platform 公开接口口径待核对，此处为本地模拟。</p><div class="actions">${btn('关闭','draftCancel')}</div>`,true)
 mkEdit={tool:'globalDiscounts',id:rec&&!isCopy?rec.id:null}
 mk2Modal((rec&&!isCopy?'编辑':'新建')+(isCopy?'（复制）':'')+' · 全球商品折扣',mktGdForm(rec,isCopy),true)
}
function mktGdSave(){
 const hint=$('#mkHint'),name=($('#mkName')?.value||'').trim()
 if(!name)return hint.textContent='请填写活动名称。'
 if(name.length>60)return hint.textContent='活动名称最多 60 个字符。'
 const startAt=mktNorm($('#mkStart').value),endAt=mktNorm($('#mkEnd').value)
 if(!startAt||!endAt)return hint.textContent='请填写开始时间与结束时间。'
 if(startAt>=endAt)return hint.textContent='结束时间必须晚于开始时间。'
 if(endAt<=MKT_NOW)return hint.textContent='结束时间必须晚于当前演示时间 '+MKT_NOW+'。'
 const pctRaw=$('#mkGdPct').value,pct=pctRaw===''?null:+pctRaw
 if(pct==null||!Number.isInteger(pct)||pct<1||pct>90)return hint.textContent='折扣 % 须为 1–90 的整数（如 15 表示 85 折）。'
 const chks=[...document.querySelectorAll('.mkGdChk:checked')]
 if(!chks.length)return hint.textContent='请至少选择 1 个全球商品。'
 const owners=new Set(chks.map(c=>c.dataset.owner))
 if(owners.size>1)return hint.textContent='同一活动只能选择同一主体（merchant）名下的全球商品，请分开创建。'
 const owner=[...owners][0],merchantId=chks[0].dataset.mid||'',items=chks.map(c=>c.value)
 const list=mktGDList(),id=mkEdit?.id,rec=id?list.find(x=>x.id===id):null
 if(rec&&mktOngoing(rec)){if(startAt!==rec.startAt)return hint.textContent='活动已开始：开始时间不可修改。';if(endAt>rec.endAt)return hint.textContent='进行中的活动结束时间只能提前，不能延后。'}
 else if(startAt<MKT_NOW)return hint.textContent='开始时间不能早于当前演示时间 '+MKT_NOW+'。'
 const clash=list.find(g=>g.id!==id&&g.owner===owner&&!g.ended&&mktStatus(g)!=='已结束'&&mktStatus(g)!=='已停用'&&g.startAt<=endAt&&g.endAt>=startAt&&(g.items||[]).some(x=>items.includes(x)))
 if(clash)return hint.textContent=`全球商品 ${clash.items.find(x=>items.includes(x))} 在 ${clash.startAt} → ${clash.endAt} 已参与「${clash.name}」（${clash.id}），同一商品同一时段不能叠加两个全球商品折扣。`
 if(rec){Object.assign(rec,{name,startAt,endAt,discountPercentage:pct,items});log(mktGdOwnerShop(owner),'编辑全球商品折扣 · '+name+'（本地模拟）')}
 else{const nid='GD'+(mktDb().seq.gd++);list.unshift({id:nid,owner,merchantId,name,startAt,endAt,discountPercentage:pct,items,createdAt:nowStr(),ended:false});log(mktGdOwnerShop(owner),'新建全球商品折扣 · '+name+'（'+nid+'，本地模拟）');notify('已创建：全球商品折扣 '+nid)}
 save();dialog.close();render()
}
const MKT_EFFECT_TABS=MKT_TABS.split(' ').concat(['全球商品折扣'])
function mktShopEffectView(){
 const sc=scoped(),allRows=[]
 const addRow=(tool,label,r)=>{const e=mktPromoStat(tool,r);if(!e)return;const si=tool==='globalDiscounts'?mktGdOwnerShop(r.owner):r.shopIdx;allRows.push({tool,label,r,e,st:mktStatus(r),shopIdx:si,cny:localToCny(e.gmv,stores[si].code)})}
 mktAllPromos().forEach(({tool,label,r})=>{if(sc.some(s=>s.i===r.shopIdx))addRow(tool,label,r)})
 mktGDScope().forEach(r=>addRow('globalDiscounts','全球商品折扣',r))
 const hasFilter=state.eTool||state.eShop||state.eSt
 const toolbar=`<div class="filters toolbar mk2Toolbar">${MK2_FILTER_TAG}${mk2Select('eTool','营销工具',MKT_EFFECT_TABS.map(t=>[t,t]))}${mk2Select('eShop','店铺',scoped().map(s=>[s.i,s.name]))}${mk2Select('eSt','状态',[['进行中','进行中'],['即将结束','即将结束'],['已结束','已结束']])}${hasFilter?btn('✕ 清空筛选','mktClear'):''}${mk2ScopeHint()}<small>显示 ${allRows.filter(x=>(!state.eTool||x.label===state.eTool)&&(!state.eShop||x.shopIdx===+state.eShop)&&(!state.eSt||x.st===state.eSt)).length} / ${allRows.length} 个活动</small></div>`
 const data=allRows.filter(x=>(!state.eTool||x.label===state.eTool)&&(!state.eShop||x.shopIdx===+state.eShop)&&(!state.eSt||x.st===state.eSt))
 data.sort((a,b)=>b.cny-a.cny)
 const sum=k=>data.reduce((n,x)=>n+x.e[k],0)
 const exp=sum('exposure'),clk=sum('clicks'),ord=sum('orders'),gmv=data.reduce((n,x)=>n+x.cny,0)
 const stats=mk2StatRow([['活动曝光',number(exp)],['点击 · 点击率 '+(exp?pct(clk/exp):'—'),number(clk),'info'],['活动订单 · 转化 '+(clk?pct(ord/clk):'—'),number(ord),'on'],['活动成交额（折 CNY）',money(gmv),'on']])
 const byTool={};data.forEach(x=>{byTool[x.label]=byTool[x.label]||{n:0,cny:0};byTool[x.label].n++;byTool[x.label].cny+=x.cny})
 const tArr=Object.entries(byTool).sort((a,b)=>b[1].cny-a[1].cny),maxT=Math.max(...tArr.map(x=>x[1].cny),1)
 const effSig=`${state.eTool}|${state.eShop}|${state.eSt}|${sc.map(s=>s.i).join(',')}`
 const tPg=mk2Slice(tArr,'shopEffTool',effSig,6),topAll=data.slice(),maxA=Math.max(...topAll.map(x=>x.cny),1)
 const topPg=mk2Slice(topAll,'shopEffTop',effSig,6)
 const grid=`<div class="mk2OvGrid">
  <section class="card mk2Panel"><div class="mk2PanelHead"><h3>按营销工具汇总</h3><small>活动成交额（折 CNY）· ${data.length} 个活动 · 每页 6 种</small></div>${tPg.total?mk2HBars(tPg.items.map(([lb,v])=>[lb,money(v.cny),v.cny/maxT*100,v.n+' 个']))+mk2Pager(tPg):'<p class="muted">当前范围暂无活动效果数据。</p>'}</section>
  <section class="card mk2Panel"><div class="mk2PanelHead"><h3>活动成交排行</h3><small>共 ${topPg.total} 个活动 · 折 CNY · 每页 6 条</small></div>${topPg.total?mk2HBars(topPg.items.map(x=>[x.label+' · '+esc(x.r.name||x.r.slotLabel||x.r.id),money(x.cny),x.cny/maxA*100,x.e.orders+' 单']))+mk2Pager(topPg):'<p class="muted">当前范围暂无活动效果数据。</p>'}</section>
 </div>`
 const effPg=mk2Slice(data,'shopEff',`${state.eTool}|${state.eShop}|${state.eSt}|${sc.map(s=>s.i).join(',')}`,8)
 const rows=effPg.items.map(x=>{const {label,r,e,shopIdx}=x;return [`<b>${label}</b><small>${esc(r.name||r.slotLabel||r.id)} · ${r.id}</small>`,storeLabel(stores[shopIdx]),mktTag(mktStatus(r)),number(e.exposure),number(e.clicks)+`<small>点击率 ${e.exposure?pct(e.clicks/e.exposure):'—'}</small>`,e.orders,e.units,mktP(e.gmv,shopIdx),e.clicks?pct(e.orders/e.clicks):'—']})
 const tbl=data.length?mktPanel(['活动','店铺','状态','曝光','点击','订单','成交件数','成交额','转化率'],rows)+mk2Pager(effPg):`<div class="card mk2Empty"><b>当前筛选条件下暂无活动效果数据</b><p>可以换个筛选条件，或清空筛选查看全部。</p>${hasFilter?btn('✕ 清空筛选','mktClear'):''}</div>`
 return toolbar+stats+grid+tbl+`<p class="hintTxt">活动效果为本地演示数据：以活动记录 ID 确定性生成（同一活动每次打开数值一致），优惠券 / 关注礼按已领、已用推导；真实数据以 Shopee 卖家中心营销报表为准（Open Platform 无活动效果接口）。</p>`
}
function mktRowActions(tool,r){
 const st=mktStatus(r)
 const o=(label,act,key,cls='')=>`<button class="mk2Op ${cls}" data-act="${act}" data-key="${key}">${label}</button>`
 const acts=[o('查看','mktView',tool+':'+r.id)]
 if(!r.ended&&st!=='已结束')acts.push(o('编辑','mktEdit',tool+':'+r.id))
 if(tool==='vouchers')acts.push(o('复制券码','mktCopyCode',r.id))
 acts.push(o('复制新建','mktCopy',tool+':'+r.id))
 if(MKT_HAS_END.includes(tool)&&(st==='进行中'||st==='即将开始'||st==='即将结束'))acts.push(o('提前结束','mktEnd',tool+':'+r.id))
 acts.push(o('删除','mktDel',tool+':'+r.id,'danger'))
 return '<div class="mk2OpsRow">'+acts.join('')+'</div>'
}
// 活动卡片列表（替代宽表）
function mktCardList(tool,list,newBtn){
 if(!list.length)return `<div class="card mk2Empty"><b>暂无匹配的${MKT_TOOL[tool]}活动</b><p>可以换个关键词或清空筛选；也可以直接新建一个活动。</p>${newBtn?newBtn():''}</div>`
 return `<div class="mk2List">${list.map(r=>mk2Card(tool,r)).join('')}</div>`
}
function mk2Card(tool,r){
 const st=mktStatus(r),cls=mk2StCls(st)
 const name=tool==='flashSales'?(r.slotLabel||r.name||r.id):(r.name||r.id)
 return `<article class="mk2Card ${cls}" data-id="${r.id}">
  <div class="mk2CardHead"><div class="mk2CardTitle"><span class="mk2Badge ${cls}">${st}</span><h3>${esc(name)}</h3><code>${r.id}${tool==='flashSales'&&r.slotId?' · slot '+r.slotId:''}</code></div>${mktRowActions(tool,r)}</div>
  <div class="mk2CardMeta"><span class="mk2Shop">${storeLabel(stores[r.shopIdx])}</span>${['topPicks','shopCategories'].includes(tool)?`<small class="mk2Upd">最近更新 ${r.updatedAt||'—'}</small>`:mk2Time(r,tool==='flashSales')}</div>
  ${mk2Body(tool,r)}</article>`
}
function mk2Body(tool,r){
 const si_=r.shopIdx
 if(tool==='discounts'){
  const g=r.items.map(it=>{const si=mktFindItem(si_,it.itemId);return `<div class="mk2Good"><div class="mk2GoodTop"><b>${esc(si?.name||it.itemId)}</b><code>item_id ${it.itemId}</code></div><div class="mk2Variants">${it.models.map(mm=>{const mo=mktModel(si,mm.modelId),off=mo&&mo.price?Math.round((1-mm.price/mo.price)*100):0;return `<span class="mk2Var"><i>${esc(mo?.label||('model '+mm.modelId))}</i><em>${mktP(mm.price,si_)}</em><s>${mktP(mo?.price||0,si_)}</s>${off>0?`<b class="mk2Off">-${off}%</b>`:''}</span>`}).join('')}</div></div>`}).join('')
  return `<div class="mk2Goods">${g}</div><div class="mk2Facts"><span>限购 <b>${r.purchaseLimit??'不限'}</b> 件/人</span><span>商品 <b>${r.items.length}</b> 个</span><span>规格 <b>${r.items.reduce((n,it)=>n+it.models.length,0)}</b> 个</span></div>`
 }
 if(tool==='flashSales'){
  const g=r.items.map(it=>{const si=mktFindItem(si_,it.itemId);return `<div class="mk2Good"><div class="mk2GoodTop"><b>${esc(si?.name||it.itemId)}</b><code>item_id ${it.itemId}</code></div><div class="mk2Variants">${it.models.map(mm=>{const mo=mktModel(si,mm.modelId);return `<span class="mk2Var"><i>${esc(mo?.label||('model '+mm.modelId))}</i><em>${mktP(mm.promoPrice,si_)}</em><s>${mktP(mo?.price||0,si_)}</s><b class="mk2Stock">库存 ${mm.promoStock} · 限购 ${mm.purchaseLimit}</b></span>`}).join('')}</div></div>`}).join('')
  return `<div class="mk2Goods">${g}</div><div class="mk2Facts"><span>秒杀场次 <b>${r.slotId}</b></span><span>商品 <b>${r.items.length}</b> 个</span></div>`
 }
 if(tool==='bundleDeals')return `<div class="mk2Rule"><b>${mktRuleTxt(tool,r,si_)}</b><span>限购 ${r.purchaseLimit} 次</span></div>${mk2Chips(si_,r.items)}`
 if(tool==='addOnDeals'){
  const subs=(r.subItems||[]).map(x=>{const si=mktFindItem(si_,x.itemId);return `${esc(si?.name||x.itemId)} <em>${mktP(x.addOnPrice,si_)}</em>`}).join('、')
  return `<div class="mk2Rule"><b>${mktRuleTxt(tool,r,si_)}</b><span>限购 ${r.purchaseLimit} 件</span></div><div class="mk2Addon"><div><small>主商品</small>${mk2Chips(si_,r.mainItems)}</div><div class="mk2AddonArrow">→</div><div><small>加购商品</small><div class="mk2Chips">${subs||'<span class="muted">—</span>'}</div></div></div>`
 }
 if(tool==='vouchers'){
  const val=r.rewardType===1?mktP(r.discountAmount,si_):r.percentage+'%'
  const pct=r.usageQuantity?Math.min(100,Math.round(r.claimed/r.usageQuantity*100)):0
  return `<div class="mk2Ticket"><div class="mk2TicketVal"><b>${val}</b><small>${r.voucherType===1?'店铺券':'商品券'} · ${r.rewardType===1?'满减':r.rewardType===2?'折扣':'金币返现'}</small></div><div class="mk2TicketInfo"><div class="mk2TicketRule">${mktRuleTxt(tool,r,si_)}</div><div class="mk2TicketCode">券码 <code>${esc(r.code)}</code><span>${(r.displayChannels||[]).map(x=>x===1?'全部页面':x===3?'Feed':'直播').join(' / ')||'隐藏'}</span></div><div class="mk2Progress"><div class="mk2Bar"><i class="on" style="width:${pct}%"></i></div><small>已领 ${r.claimed} / ${r.usageQuantity} · 已用 ${r.used}</small></div></div></div>`
 }
 if(tool==='followPrizes'){
  const pct=r.usageQuantity?Math.min(100,Math.round(r.claimed/r.usageQuantity*100)):0
  return `<div class="mk2Ticket"><div class="mk2TicketVal"><b>${r.rewardType===1?mktP(r.discountAmount,si_):r.percentage+'%'}</b><small>关注礼 · 优惠券</small></div><div class="mk2TicketInfo"><div class="mk2TicketRule">${mktRuleTxt(tool,r,si_)}</div><div class="mk2Progress"><div class="mk2Bar"><i class="on" style="width:${pct}%"></i></div><small>已领 ${r.claimed} / ${r.usageQuantity}</small></div></div></div>`
 }
 if(tool==='topPicks')return mk2Chips(si_,r.items)
 return `<div class="mk2Rule"><b>排序权重 sort_weight：${r.sortWeight}</b></div>${mk2Chips(si_,r.itemIds)}`
}

function mktOpenNewAny(){
 const rows=MKT_TABS.split(' ').map(t=>({t,k:MKT_TAB_KEY[t],d:MK2_TOOL_DESC[MKT_TAB_KEY[t]]||'',api:MKT_API[MKT_TAB_KEY[t]].list.split(' ')[0].split('.').slice(0,2).join('.')+'.*'}))
 mk2Modal('新建营销 · 选择类型',
  `<p class="mk2PickIntro">先选营销类型，下一步选择店铺并填写活动内容；创建完成后会落到对应工具列表。</p>
  <div class="mk2PickGrid">${rows.map(x=>`<button class="mk2Pick" data-act="mktNewPick" data-key="${x.k}"><b>${x.t}<em>shop 级</em></b><small>${x.d}</small><code>${x.api}</code></button>`).join('')}
  <button class="mk2Pick gd" data-act="mktNewPick" data-key="globalDiscount"><b>全球商品折扣<em class="warn">merchant 级</em></b><small>对全球商品统一打折，发布到站点后按站点币种生效</small><code>官方接口待核对 · 本地模拟</code></button></div>
  <div class="actions">${btn('关闭','draftCancel')}</div>`,true)
}
function mktOpenNew(tool){
 const shops=scoped().filter(s=>!db.disabled.includes(s.i))
 const a=MKT_API[tool]
 mk2Modal('新建 · '+MKT_TOOL[tool]+' · 选择店铺',`<details class="mk2Details"><summary>接口与口径 · ${a.add}</summary><div class="mk2DetailBody"><b>${a.list}</b><p>${a.note}</p></div></details>`+
  (shops.length?shops.map(s=>`<button class="result" data-act="mktNewShop" data-key="${tool}:${s.i}">${s.name}<small>${s.code} · ${shopKind(s).label} · ${siteCurrency[s.code]} · 在售 ${mktOnSale(s.i).length} 个商品</small></button>`).join(''):'<p class="muted">当前范围没有可用店铺（或店铺待授权）。</p>')+
  `<div class="actions">${btn('关闭','draftCancel')}</div>`)
}
const mktOngoing=r=>!!r&&['进行中','即将结束'].includes(mktStatus(r))
const mktTimeInputs=(rec,ds,de)=>{const lock=mktOngoing(rec);return `<label>开始时间 *<input id="mkStart" type="datetime-local" value="${rec?mktInput(rec.startAt):ds}" ${lock?'disabled title="活动已开始：开始时间不可修改"':''}></label><label>结束时间 *<input id="mkEnd" type="datetime-local" value="${rec?mktInput(rec.endAt):de}" ${lock?'title="进行中的活动结束时间只能提前"':''}></label>`}
const mktBulkDisc=(mode,cur)=>mode==='discounts'
 ?`<div class="mkBulk"><b>批量填充</b><label>折扣 %<input id="mkBulkPct" type="number" min="1" max="90" step="1" placeholder="如 15 = 85 折"></label><button type="button" data-act="mktBulkFill" data-key="discounts">应用到已勾选商品</button><small>按「原价 × (1 − 折扣%)」写入折后价，可再逐规格微调（${cur}）。</small></div>`
 :`<div class="mkBulk"><b>批量填充</b><label>折扣 %<input id="mkBulkPct" type="number" min="1" max="90" step="1" placeholder="如 20 = 8 折"></label><label>秒杀库存<input id="mkBulkStock" type="number" min="1" step="1" placeholder="每规格"></label><label>每人限购<input id="mkBulkLimit" type="number" min="1" max="10" step="1" placeholder="1–10"></label><button type="button" data-act="mktBulkFill" data-key="flashSales">应用到已勾选商品</button><small>秒杀价按「原价 × (1 − 折扣%)」，秒杀库存不超过该规格库存（${cur}）。</small></div>`
const mktItemChk=(si,cls,checked)=>`<label class="chk"><input type="checkbox" class="${cls}" data-item="${si.itemId}" ${checked?'checked':''}>${esc(si.name)} <small>item_id ${si.itemId} · ${mktP(mktLowest(si),si.shopIdx)} 起</small></label>`
function mktFormDiscount(rec,s,items){
 const cur=siteCurrency[s.code]
 const rows=items.map(si=>{
  const sel=rec&&rec.items?rec.items.find(x=>x.itemId===si.itemId):null
  return `<div class="mkItemBox"><label class="chk"><input type="checkbox" class="mkChk" data-item="${si.itemId}" ${sel?'checked':''}>${esc(si.name)} <small>item_id ${si.itemId}</small></label>${si.models.map(m=>{const v=sel?.models.find(x=>x.modelId===m.modelId)?.price;return `<div class="mkPriceRow"><span>${esc(m.label)} <small style="display:inline">model ${m.modelId} · 原价 ${mktP(m.price,s.i)}</small></span><input class="mkPrice" data-item="${si.itemId}" data-model="${m.modelId}" type="number" step="0.01" min="0" placeholder="折后价（${cur}）" value="${v??''}"></div>`}).join('')}</div>`
 }).join('')
 return `<div class="fGrid"><label class="full">活动名称 *<input id="mkName" maxlength="60" value="${esc(rec?.name||'')}" placeholder="仅卖家可见，例如：年终耳机直降"></label>${mktTimeInputs(rec,'2026-12-18T00:00','2026-12-24T23:59')}<label>每人限购（purchase_limit）<input id="mkLimit" type="number" min="1" step="1" value="${rec?.purchaseLimit??5}"></label></div>${mktOngoing(rec)?'<p class="hintTxt">活动已开始：按官方 update 规则，开始时间不可修改，结束时间只能提前。</p>':''}${mktBulkDisc('discounts',cur)}<h4 class="formSec">折扣商品与折后价 ${mk2PickOps('mkChk')}<small>model_list[].discount_price · 站点币种 ${cur}；折后价必须低于原价，折扣幅度 ≤90%</small></h4>${mk2ItemFilter()}<div class="mkItems">${rows||'<p class="muted">该店铺暂无在售商品，请先在「在线商品」上架商品。</p>'}</div>`
}
function mktFormFlash(rec,s,items){
 const cur=siteCurrency[s.code],slots=mktSlots(rec)
 const selId=rec&&rec.slotId?rec.slotId:slots[0]?.id
 const rows=items.map(si=>{
  const sel=rec&&rec.items?rec.items.find(x=>x.itemId===si.itemId):null
  return `<div class="mkItemBox"><label class="chk"><input type="checkbox" class="mkChk" data-item="${si.itemId}" ${sel?'checked':''}>${esc(si.name)} <small>item_id ${si.itemId} · 在售库存 ${mktStock(si)}</small></label>${si.models.map(m=>{const v=sel?.models.find(x=>x.modelId===m.modelId);return `<div class="mkPriceRow"><span>${esc(m.label)} <small style="display:inline">model ${m.modelId} · 原价 ${mktP(m.price,s.i)} · 库存 ${m.stock}</small></span><input class="mkFPrice" data-item="${si.itemId}" data-model="${m.modelId}" type="number" step="0.01" min="0" placeholder="秒杀价" value="${v?.promoPrice??''}"><input class="mkFStock" data-item="${si.itemId}" data-model="${m.modelId}" type="number" step="1" min="0" placeholder="秒杀库存" value="${v?.promoStock??''}"><input class="mkFLimit" data-item="${si.itemId}" data-model="${m.modelId}" type="number" step="1" min="1" placeholder="每人限购" value="${v?.purchaseLimit??''}"></div>`}).join('')}</div>`
 }).join('')
 return `<div class="fGrid"><label class="full">秒杀时段（get_time_slot_id）*<select id="mkSlot">${slots.map(x=>`<option value="${x.id}" ${selId===x.id?'selected':''}>${x.label}（${x.id}）</option>`).join('')}</select></label></div><p class="hintTxt">时段仅可选未来 2 周内、尚未开始的档位（get_time_slot_id）；每个秒杀商品需填秒杀价、秒杀库存、每人限购（必填），秒杀价须低于原价；演示校验：单商品秒杀库存合计 ≥10、每人限购 1–10（实际门槛以 get_item_criteria 返回为准）。</p>${mktBulkDisc('flashSales',cur)}<h4 class="formSec">秒杀商品 ${mk2PickOps('mkChk')}<small>add_shop_flash_sale_items · 站点币种 ${cur}</small></h4>${mk2ItemFilter()}<div class="mkItems">${rows||'<p class="muted">该店铺暂无在售商品。</p>'}</div>`
}
function mktFormBundle(rec,s,items){
 const cur=siteCurrency[s.code],lock=mktOngoing(rec),dis=lock?'disabled':''
 return `<div class="fGrid"><label class="full">活动名称 *（≤25 字符）<input id="mkName" maxlength="25" value="${esc(rec?.name||'')}"></label>${mktTimeInputs(rec,'2026-12-18T00:00','2026-12-28T23:59')}<label>优惠类型（rule_type）*<select id="mkRule" ${dis}><option value="1" ${rec&&rec.ruleType===1?'selected':''}>1 · 固定套装价 FIX_PRICE</option><option value="2" ${rec&&rec.ruleType===2?'selected':''}>2 · 折扣百分比 DISCOUNT_PERCENTAGE</option><option value="3" ${rec&&rec.ruleType===3?'selected':''}>3 · 立减金额 DISCOUNT_VALUE</option></select></label><label>组合件数（min_amount 2–3000）*<input id="mkMinAmount" type="number" min="2" max="3000" step="1" value="${rec?.minAmount??2}" ${dis}></label><label>固定套装价（rule_type=1）<input id="mkFixPrice" type="number" step="0.01" min="0" placeholder="${cur}" value="${rec?.fixPrice??''}" ${dis}></label><label>折扣 %（rule_type=2）<input id="mkDiscPct" type="number" step="1" min="1" max="99" value="${rec?.discountPercentage??''}" ${dis}></label><label>立减金额（rule_type=3）<input id="mkDiscVal" type="number" step="0.01" min="0" placeholder="${cur}" value="${rec?.discountValue??''}" ${dis}></label><label>每人限购（purchase_limit）*<input id="mkLimit" type="number" min="1" step="1" value="${rec?.purchaseLimit??3}"></label></div>${lock?'<p class="hintTxt">活动已开始：按官方 update 限制，开始时间、组合件数与优惠规则不可修改，结束时间不可延后（可提前结束）。</p>':''}<h4 class="formSec">套装商品（至少 2 个） ${mk2PickOps('mkChk')}<small>add_bundle_deal_item · item_list[]</small></h4>${mk2ItemFilter()}<div class="mkItems">${items.map(si=>mktItemChk(si,'mkChk',rec&&rec.items?rec.items.includes(si.itemId):false)).join('')||'<p class="muted">该店铺暂无在售商品。</p>'}</div>`
}
function mktFormAddon(rec,s,items){
 const mainSel=rec?.mainItems||[],subSel=rec?.subItems||[]
 return `<div class="fGrid"><label class="full">活动名称 *<input id="mkName" maxlength="60" value="${esc(rec?.name||'')}"></label>${mktTimeInputs(rec,'2026-12-18T00:00','2026-12-28T23:59')}<label>优惠类型（rule_type）*<select id="mkRule"><option value="1" ${!rec||rec.ruleType!==2?'selected':''}>1 · 固定加购价 FIX_PRICE</option><option value="2" ${rec&&rec.ruleType===2?'selected':''}>2 · 加购折扣 DISCOUNT_PERCENTAGE</option></select></label><label>加购折扣 %（rule_type=2）<input id="mkDiscPct" type="number" min="1" max="99" step="1" value="${rec?.discountPercentage??''}"></label><label>每人限购（purchase_limit）*<input id="mkLimit" type="number" min="1" step="1" value="${rec?.purchaseLimit??2}"></label></div><h4 class="formSec">主商品（main_item） ${mk2PickOps('mkMain')}<small>add_add_on_deal_main_item</small></h4>${mk2ItemFilter()}<div class="mkItems">${items.map(si=>`<label class="chk"><input type="checkbox" class="mkMain" data-item="${si.itemId}" ${mainSel.includes(si.itemId)?'checked':''}>${esc(si.name)} <small>item_id ${si.itemId}</small></label>`).join('')||'<p class="muted">该店铺暂无在售商品。</p>'}</div><h4 class="formSec">加购商品（sub_item） ${mk2PickOps('mkSub')}<small>add_add_on_deal_sub_item · 固定加购价须低于该商品当前最低价</small></h4>${mk2ItemFilter()}<div class="mkItems">${items.map(si=>{const sub=subSel.find(x=>x.itemId===si.itemId);return `<div class="mkPriceRow"><label class="chk"><input type="checkbox" class="mkSub" data-item="${si.itemId}" ${sub?'checked':''}>${esc(si.name)} <small style="display:inline">item_id ${si.itemId} · 当前最低价 ${mktP(mktLowest(si),s.i)}</small></label><input class="mkSubPrice" data-item="${si.itemId}" type="number" step="0.01" min="0" placeholder="加购价 ${siteCurrency[s.code]}" value="${sub?.addOnPrice??''}"></div>`}).join('')||'<p class="muted">该店铺暂无在售商品。</p>'}</div>`
}
function mktFormVoucher(rec,s,items){
 const ch=rec?.displayChannels||[1]
 return `<div class="fGrid"><label>优惠券名称 *<input id="mkName" maxlength="60" value="${esc(rec?.name||'')}"></label><label>优惠券代码 *<input id="mkCode" maxlength="5" placeholder="3–5 位 A-Z / 0-9" value="${esc(rec?.code||'')}"></label><label>券类型（voucher_type）*<select id="mkVType"><option value="1" ${!rec||rec.voucherType!==2?'selected':''}>1 · 店铺券（全店可用）</option><option value="2" ${rec&&rec.voucherType===2?'selected':''}>2 · 商品券（指定商品）</option></select></label><label>奖励类型（reward_type）*<select id="mkRType"><option value="1" ${!rec||rec.rewardType===1?'selected':''}>1 · 固定金额满减</option><option value="2" ${rec&&rec.rewardType===2?'selected':''}>2 · 折扣百分比</option><option value="3" ${rec&&rec.rewardType===3?'selected':''}>3 · 金币返现百分比</option></select></label><label>固定减免金额（reward_type=1）<input id="mkAmt" type="number" step="0.01" min="0" value="${rec?.discountAmount??''}"></label><label>折扣 / 返现 %（reward_type=2/3）<input id="mkPct" type="number" step="1" min="1" max="99" value="${rec?.percentage??''}"></label><label>最高减免（max_price，0=不封顶）<input id="mkMax" type="number" step="0.01" min="0" value="${rec?.maxPrice??''}"></label><label>最低消费门槛（min_basket_price）*<input id="mkMinBasket" type="number" step="0.01" min="0" value="${rec?.minBasketPrice??''}"></label><label>发放数量（usage_quantity）*<input id="mkQty" type="number" step="1" min="1" value="${rec?.usageQuantity??''}"></label>${mktTimeInputs(rec,'2026-12-18T00:00','2027-01-17T23:59')}</div><h4 class="formSec">展示渠道（display_channel_list）<small>1 全部页面 / 3 Feed / 4 直播；不勾选 = 隐藏（hidden）</small></h4><div class="chkRow">${[[1,'全部页面'],[3,'Feed'],[4,'直播']].map(([v,l])=>`<label class="chk"><input type="checkbox" class="mkCh" value="${v}" ${ch.includes(v)?'checked':''}>${l}</label>`).join('')}</div><h4 class="formSec">指定商品（voucher_type=2 商品券时必选） ${mk2PickOps('mkChk')}<small>add_voucher.item_list</small></h4>${mk2ItemFilter()}<div class="mkItems">${items.map(si=>mktItemChk(si,'mkChk',rec&&rec.items?rec.items.includes(si.itemId):false)).join('')||'<p class="muted">该店铺暂无在售商品。</p>'}</div>`
}
function mktFormFollow(rec){
 return `<div class="fGrid"><label class="full">活动名称 *（≤20 字符）<input id="mkName" maxlength="20" value="${esc(rec?.name||'')}"></label><label>奖励类型（reward_type）*<select id="mkRType"><option value="1" ${!rec||rec.rewardType!==2?'selected':''}>1 · 固定金额券</option><option value="2" ${rec&&rec.rewardType===2?'selected':''}>2 · 折扣百分比券</option></select></label><label>固定金额（reward_type=1）<input id="mkAmt" type="number" step="0.01" min="0" value="${rec?.discountAmount??''}"></label><label>折扣 %（reward_type=2）<input id="mkPct" type="number" step="1" min="1" max="99" value="${rec?.percentage??''}"></label><label>最高减免（max_price，0=不封顶）<input id="mkMax" type="number" step="0.01" min="0" value="${rec?.maxPrice??''}"></label><label>最低消费门槛（min_basket_price）*<input id="mkMinBasket" type="number" step="0.01" min="0" value="${rec?.minBasketPrice??''}"></label><label>发放数量（usage_quantity）*<input id="mkQty" type="number" step="1" min="1" value="${rec?.usageQuantity??''}"></label>${mktTimeInputs(rec,'2026-12-18T00:00','2027-01-31T23:59')}</div><p class="hintTxt">关注礼当前仅支持「优惠券」奖励：买家关注店铺即发券到券包；结束时间须比开始时间晚 ≥1 天，活动最长 90 天。</p>`
}
function mktFormPicks(rec,items){
 return `<div class="fGrid"><label class="full">精选集合名称 *<input id="mkName" maxlength="40" value="${esc(rec?.name||'')}"></label></div><h4 class="formSec">集合商品（1–8 个） ${mk2PickOps('mkChk')}<small>add_top_picks.top_picks_item_list · 勾选顺序即展示顺序</small></h4>${mk2ItemFilter()}<div class="mkItems">${items.map(si=>mktItemChk(si,'mkChk',rec&&rec.items?rec.items.includes(si.itemId):false)).join('')||'<p class="muted">该店铺暂无在售商品。</p>'}</div>`
}
function mktFormCats(rec,items){
 return `<div class="fGrid"><label>分类名称 *<input id="mkName" maxlength="30" value="${esc(rec?.name||'')}"></label><label>排序权重（sort_weight）<input id="mkWeight" type="number" min="0" step="1" value="${rec?.sortWeight??1}"></label></div><h4 class="formSec">分类下商品 ${mk2PickOps('mkChk')}<small>add_item_list / get_item_list / delete_item_list（可不选，稍后再加）</small></h4>${mk2ItemFilter()}<div class="mkItems">${items.map(si=>mktItemChk(si,'mkChk',rec&&rec.itemIds?rec.itemIds.includes(si.itemId):false)).join('')||'<p class="muted">该店铺暂无在售商品。</p>'}</div>`
}
function mktOpenForm(tool,shopIdx,rec,isCopy){
 const s=stores[shopIdx];if(!s)return
 const editing=!!rec&&!isCopy // isCopy：用原记录回填表单，但按「新建」保存（mkEdit.id = null）
 mkEdit={tool,id:editing?rec.id:null,shopIdx}
 let items=mktOnSale(shopIdx)
 if(rec){
  const ids=tool==='addOnDeals'?[...(rec.mainItems||[]),...(rec.subItems||[]).map(x=>x.itemId)]:tool==='shopCategories'?(rec.itemIds||[]):tool==='topPicks'?(rec.items||[]):(rec.items||[]).map(x=>x.itemId)
  ids.forEach(id=>{const si=mktFindItem(shopIdx,id);if(si&&!items.some(x=>x.itemId===si.itemId))items.push(si)})
 }
 let html=''
 if(tool==='discounts')html=mktFormDiscount(rec,s,items)
 else if(tool==='flashSales')html=mktFormFlash(rec,s,items)
 else if(tool==='bundleDeals')html=mktFormBundle(rec,s,items)
 else if(tool==='addOnDeals')html=mktFormAddon(rec,s,items)
 else if(tool==='vouchers')html=mktFormVoucher(rec,s,items)
 else if(tool==='followPrizes')html=mktFormFollow(rec)
 else if(tool==='topPicks')html=mktFormPicks(rec,items)
 else html=mktFormCats(rec,items)
 const a=MKT_API[tool]
 mk2Modal((editing?'编辑':'新建')+(isCopy?'（复制）':'')+' · '+MKT_TOOL[tool]+' · '+s.name,`<div class="apiBanner"><b>${a.add}${editing?' / '+a.upd:''}</b><span>${a.note}</span></div>${html}<p id="mkHint" class="danger"></p><div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="mktSave" data-key="${tool}">${editing?'保存修改':'创建'}</button></div>`,true)
}
// 复制新建（同店）：沿用原记录的商品与设置，按「新建」保存；副本 id 由 seq 重新生成
function mktCopy(tool,id){
 const r=mktList(tool).find(x=>x.id===id);if(!r)return
 const c=JSON.parse(JSON.stringify(r));c.id=null;delete c.endedAt;delete c.createdAt;c.ended=false
 if(tool==='flashSales'){delete c.slotId;delete c.slotLabel;delete c.name} // 秒杀场次需重新选未来时段
 else if(tool==='topPicks'||tool==='shopCategories'){
  const lim=tool==='topPicks'?40:30
  c.name=((r.name||'')+'（副本）').slice(0,lim)
 }else{
  // 时间平移到 2026-12-18 00:00 起、保持原时长，避免副本落在过去或已开始（被进行中锁定）
  const dur=Math.max(mktTs(r.endAt)-mktTs(r.startAt),3600000)
  c.startAt='2026-12-18 00:00';c.endAt=mktDtStr(mktTs(c.startAt)+dur)
  const lim=tool==='bundleDeals'?25:tool==='followPrizes'?20:60
  c.name=((r.name||'')+'（副本）').slice(0,lim)
  if(tool==='vouchers')c.code='' // 同店有效券代码唯一，副本需重新填代码
 }
 mktOpenForm(tool,r.shopIdx,c,true)
}

// ---------- 保存（校验 + 写入本机） ----------
const MKT_NEXT={
 discounts:()=>'DC'+(mktDb().seq.discount++),
 flashSales:()=>'FS'+(mktDb().seq.flash++),
 bundleDeals:()=>'BD'+(mktDb().seq.bundle++),
 addOnDeals:()=>'AO'+(mktDb().seq.addon++),
 vouchers:()=>'VC'+(mktDb().seq.voucher++),
 followPrizes:()=>'FP'+(mktDb().seq.follow++),
 topPicks:()=>'TP'+(mktDb().seq.topPicks++),
 shopCategories:()=>'CT'+(mktDb().seq.shopCat++)
}
const MKT_BUILD={
 discounts(cand,e){
  const limit=$('#mkLimit').value===''?null:+$('#mkLimit').value
  if(limit!=null&&(!Number.isInteger(limit)||limit<1))return '每人限购须为 ≥1 的整数（或留空）。'
  const items=[];let bad=''
  ;[...document.querySelectorAll('.mkChk:checked')].forEach(cb=>{
   const itemId=+cb.dataset.item,si=mktFindItem(e.shopIdx,itemId),ms=[]
   ;[...document.querySelectorAll('.mkPrice[data-item="'+itemId+'"]')].forEach(inp=>{
    const raw=inp.value,v=raw===''?null:+raw,mo=mktModel(si,+inp.dataset.model)
    if(v==null||!(v>0)){bad=bad||`请填写「${si.name}」所有规格的折后价。`;return}
    if(!(v<mo.price)){bad=bad||`「${si.name}」折后价必须低于原价 ${mktP(mo.price,e.shopIdx)}。`;return}
    if(v<+(mo.price*0.1).toFixed(2)){bad=bad||`「${si.name}」折后价不能低于原价的 10%（折扣幅度上限 90%）。`;return}
    ms.push({modelId:+inp.dataset.model,price:v})
   })
   if(bad)return
   if(ms.length)items.push({itemId,models:ms})
  })
  if(bad)return bad
  if(!items.length)return '请至少勾选 1 个折扣商品并填写全部规格折后价。'
  if(items.length>1000)return '单个折扣活动最多 1000 个商品（discount.item_in_promotion_too_many）。'
  if(new Date(cand.endAt.replace(' ','T'))-new Date(cand.startAt.replace(' ','T'))<3600000)return '结束时间至少比开始时间晚 1 小时（discount 规则）。'
  cand.items=items;cand.purchaseLimit=limit;return null
 },
 flashSales(cand,e,rec){
  const slot=mktSlots(rec).find(x=>x.id===$('#mkSlot').value)
  if(!slot)return '请选择可用的秒杀时段（get_time_slot_id）。'
  const items=[];let bad=''
  ;[...document.querySelectorAll('.mkChk:checked')].forEach(cb=>{
   const itemId=+cb.dataset.item,si=mktFindItem(e.shopIdx,itemId),ms=[];let stockSum=0
   ;[...document.querySelectorAll('.mkFPrice[data-item="'+itemId+'"]')].forEach(inp=>{
    const modelId=+inp.dataset.model,m0=mktModel(si,modelId)
    const p=inp.value===''?null:+inp.value
    const stEl=document.querySelector('.mkFStock[data-item="'+itemId+'"][data-model="'+modelId+'"]')
    const lmEl=document.querySelector('.mkFLimit[data-item="'+itemId+'"][data-model="'+modelId+'"]')
    const ps=stEl&&stEl.value!==''?+stEl.value:null,lm=lmEl&&lmEl.value!==''?+lmEl.value:null
    if(p==null||!(p>0)){bad=bad||`请填写「${si.name}」全部规格的秒杀价。`;return}
    if(!(p<m0.price)){bad=bad||`「${si.name}」秒杀价必须低于原价 ${mktP(m0.price,e.shopIdx)}。`;return}
    if(ps==null||!Number.isInteger(ps)||ps<1){bad=bad||`请填写「${si.name}」的秒杀库存（≥1 整数）。`;return}
    if(ps>m0.stock){bad=bad||`「${si.name}」秒杀库存不能超过当前库存 ${m0.stock}。`;return}
    if(lm==null||!Number.isInteger(lm)||lm<1||lm>10){bad=bad||'请填写每人限购（必填，1–10 的整数，建议 ≤3）。';return}
    stockSum+=ps;ms.push({modelId,promoPrice:p,promoStock:ps,purchaseLimit:lm})
   })
   if(bad)return
   if(stockSum<10){bad=`「${si.name}」秒杀库存合计需 ≥10（get_item_criteria 商品门槛）。`;return}
   items.push({itemId,models:ms})
  })
  if(bad)return bad
  if(!items.length)return '请至少勾选 1 个秒杀商品并填写全部规格的秒杀价、秒杀库存与限购。'
  cand.slotId=slot.id;cand.slotLabel=slot.label;cand.name=slot.label+' 店铺秒杀';cand.startAt=slot.startAt;cand.endAt=slot.endAt;cand.items=items;return null
 },
 bundleDeals(cand,e,rec){
  const ruleType=+$('#mkRule').value,minAmount=$('#mkMinAmount').value===''?0:+$('#mkMinAmount').value,limit=$('#mkLimit').value===''?0:+$('#mkLimit').value
  const fixPrice=$('#mkFixPrice').value===''?null:+$('#mkFixPrice').value,pct=$('#mkDiscPct').value===''?null:+$('#mkDiscPct').value,val=$('#mkDiscVal').value===''?null:+$('#mkDiscVal').value
  const ids=[...document.querySelectorAll('.mkChk:checked')].map(cb=>+cb.dataset.item)
  const s=stores[e.shopIdx],cur=siteCurrency[s.code],rg=MKT_BD_RANGE[s.code]||[0.1,1e9]
  if(cand.name.length>25)return '套装优惠名称限 1–25 个字符（bundle_deal 规则）。'
  if(!Number.isInteger(minAmount)||minAmount<2||minAmount>3000)return '组合件数 min_amount 须为 2–3000 的整数。'
  if(!Number.isInteger(limit)||limit<1||limit>999999999)return '每人限购 purchase_limit 须为 1–999999999 的整数。'
  if(ids.length<2)return '套装优惠至少选择 2 个商品。'
  const ds=new Date(cand.startAt.replace(' ','T')),de=new Date(cand.endAt.replace(' ','T'))
  if(de-ds<3600000)return '结束时间至少比开始时间晚 1 小时（bundle_deal 规则）。'
  const lim6=new Date(ds);lim6.setMonth(lim6.getMonth()+6)
  if(de>=lim6)return '活动时长须小于 6 个月（bundle_deal 规则）。'
  const sum=ids.reduce((n,id)=>n+mktLowest(mktFindItem(e.shopIdx,id)),0)
  if(ruleType===1){
   if(fixPrice==null||!(fixPrice>0))return '固定套装价须大于 0。'
   if(fixPrice<rg[0]||fixPrice>rg[1])return `固定套装价须在 ${cur} ${rg[0]}–${rg[1]} 之间（${s.code} 站点 fix_price 合法区间）。`
   if(fixPrice>=sum)return `固定套装价须低于所选商品原价合计 ${mktP(sum,e.shopIdx)}。`
  }
  else if(ruleType===2){if(pct==null||!Number.isInteger(pct)||pct<1||pct>99)return '折扣百分比须为 1–99 的整数。'}
  else{
   if(val==null||!(val>0))return '立减金额须大于 0。'
   if(val<rg[0]||val>rg[1])return `立减金额须在 ${cur} ${rg[0]}–${rg[1]} 之间（${s.code} 站点 discount_value 合法区间）。`
   if(val>=sum)return `立减金额须低于所选商品原价合计 ${mktP(sum,e.shopIdx)}。`
  }
  if(mktOngoing(rec)){
   const nv=ruleType===1?fixPrice:ruleType===2?pct:val,ov=ruleType===1?rec.fixPrice:ruleType===2?rec.discountPercentage:rec.discountValue
   if(ruleType!==rec.ruleType||minAmount!==rec.minAmount||nv!==ov)return '进行中的套装优惠不可修改组合件数与优惠规则（仅可修改结束时间与每人限购）。'
  }
  Object.assign(cand,{ruleType,minAmount,purchaseLimit:limit,items:ids})
  delete cand.fixPrice;delete cand.discountPercentage;delete cand.discountValue
  if(ruleType===1)cand.fixPrice=fixPrice;else if(ruleType===2)cand.discountPercentage=pct;else cand.discountValue=val
  return null
 },
 addOnDeals(cand,e){
  const ruleType=+$('#mkRule').value,pct=$('#mkDiscPct').value===''?null:+$('#mkDiscPct').value,limit=$('#mkLimit').value===''?0:+$('#mkLimit').value
  const mains=[...document.querySelectorAll('.mkMain:checked')].map(cb=>+cb.dataset.item),subs=[...document.querySelectorAll('.mkSub:checked')].map(cb=>+cb.dataset.item)
  if(!Number.isInteger(limit)||limit<1)return '每人限购 purchase_limit 须为 ≥1 的整数。'
  if(!mains.length)return '请至少选择 1 个主商品。'
  if(!subs.length)return '请至少选择 1 个加购商品。'
  if(subs.some(id=>mains.includes(id)))return '同一商品不能既是主商品又是加购商品。'
  if(ruleType===2&&(pct==null||!Number.isInteger(pct)||pct<1||pct>99))return '加购折扣须为 1–99 的整数。'
  const subItems=[];let bad=''
  subs.forEach(id=>{
   const si=mktFindItem(e.shopIdx,id),inp=document.querySelector('.mkSubPrice[data-item="'+id+'"]'),p=inp&&inp.value!==''?+inp.value:null
   if(ruleType===1){
    if(p==null||!(p>0)){bad=bad||`请填写加购商品「${si.name}」的加购价。`;return}
    if(p>=mktLowest(si)){bad=bad||`「${si.name}」加购价须低于当前最低价 ${mktP(mktLowest(si),e.shopIdx)}。`;return}
   }
   subItems.push({itemId:id,addOnPrice:ruleType===1?p:+(mktLowest(si)*(1-(pct||0)/100)).toFixed(2)})
  })
  if(bad)return bad
  Object.assign(cand,{ruleType,purchaseLimit:limit,mainItems:mains,subItems})
  if(ruleType===2)cand.discountPercentage=pct;else delete cand.discountPercentage
  return null
 },
 vouchers(cand,e){
  const code=($('#mkCode').value||'').trim().toUpperCase()
  if(!/^[A-Z0-9]{3,5}$/.test(code))return '优惠券代码须为 3–5 位大写字母或数字（卖家自定义后缀）。'
  const vType=+$('#mkVType').value,rType=+$('#mkRType').value
  const amt=$('#mkAmt').value===''?null:+$('#mkAmt').value,pct=$('#mkPct').value===''?null:+$('#mkPct').value,maxP=$('#mkMax').value===''?0:+$('#mkMax').value
  const minB=$('#mkMinBasket').value===''?null:+$('#mkMinBasket').value,qty=$('#mkQty').value===''?null:+$('#mkQty').value
  if(minB==null||isNaN(minB)||minB<0)return '请填写最低消费门槛（≥0）。'
  if(qty==null||!Number.isInteger(qty)||qty<1)return '发放数量 usage_quantity 须为 ≥1 的整数。'
  if(rType===1){if(amt==null||!(amt>0))return '请填写固定减免金额（>0）。';if(minB>0&&amt>=minB)return '减免金额须小于最低消费门槛。'}
  else if(pct==null||!Number.isInteger(pct)||pct<1||pct>99)return '折扣 / 返现百分比须为 1–99 的整数。'
  else if(isNaN(maxP)||maxP<0)return '最高减免 max_price 不能小于 0（0=不封顶）。'
  const ds=new Date(cand.startAt.replace(' ','T')),de=new Date(cand.endAt.replace(' ','T')),lim=new Date(ds);lim.setMonth(lim.getMonth()+3)
  if(de>lim)return '优惠券最长有效期为 3 个月（从 start_time 起算）。'
  if(mktList('vouchers').some(v=>v.shopIdx===e.shopIdx&&v.code===code&&v.id!==(e.id||'')&&!v.ended&&mktStatus(v)!=='已结束'))return '该店铺已有同代码的有效优惠券。'
  const chans=[...document.querySelectorAll('.mkCh:checked')].map(x=>+x.value),ids=[...document.querySelectorAll('.mkChk:checked')].map(cb=>+cb.dataset.item)
  if(vType===2&&!ids.length)return '商品券（voucher_type=2）必须至少选择 1 个商品。'
  Object.assign(cand,{code,voucherType:vType,rewardType:rType,minBasketPrice:minB,usageQuantity:qty,displayChannels:chans,items:vType===2?ids:[]})
  delete cand.discountAmount;delete cand.percentage;delete cand.maxPrice
  if(rType===1)cand.discountAmount=amt;else{cand.percentage=pct;cand.maxPrice=maxP}
  if(!e.id){cand.claimed=0;cand.used=0}
  return null
 },
 followPrizes(cand,e){
  const dur=(new Date(cand.endAt.replace(' ','T'))-new Date(cand.startAt.replace(' ','T')))/86400000
  if(dur<1)return '结束时间须比开始时间晚至少 1 天（follow_prize 规则）。'
  if(dur>90)return '关注礼最长持续 90 天。'
  const rType=+$('#mkRType').value
  const amt=$('#mkAmt').value===''?null:+$('#mkAmt').value,pct=$('#mkPct').value===''?null:+$('#mkPct').value,maxP=$('#mkMax').value===''?0:+$('#mkMax').value
  const minB=$('#mkMinBasket').value===''?null:+$('#mkMinBasket').value,qty=$('#mkQty').value===''?null:+$('#mkQty').value
  if(minB==null||isNaN(minB)||minB<0)return '请填写最低消费门槛（≥0）。'
  if(qty==null||!Number.isInteger(qty)||qty<1)return '发放数量 usage_quantity 须为 ≥1 的整数。'
  delete cand.discountAmount;delete cand.percentage;delete cand.maxPrice
  if(rType===1){if(amt==null||!(amt>0))return '请填写固定金额（>0）。';if(minB>0&&amt>=minB)return '券金额须小于最低消费门槛。';cand.discountAmount=amt}
  else{if(pct==null||!Number.isInteger(pct)||pct<1||pct>99)return '折扣百分比须为 1–99 的整数。';cand.percentage=pct;cand.maxPrice=maxP}
  Object.assign(cand,{rewardType:rType,minBasketPrice:minB,usageQuantity:qty})
  if(!e.id)cand.claimed=0
  return null
 },
 topPicks(cand,e){
  cand.name=($('#mkName').value||'').trim()
  if(!cand.name)return '请填写精选集合名称。'
  if(mktList('topPicks').some(c=>c.shopIdx===e.shopIdx&&c.name===cand.name&&c.id!==(e.id||'')))return '该店铺已存在同名精选集合（top_pick_name_duplication）。'
  const ids=[...document.querySelectorAll('.mkChk:checked')].map(cb=>+cb.dataset.item)
  if(!ids.length)return '请至少选择 1 个商品。'
  if(ids.length>8)return '每个精选集合最多 8 个商品（演示上限）。'
  cand.items=ids;cand.updatedAt=nowStr();return null
 },
 shopCategories(cand,e){
  cand.name=($('#mkName').value||'').trim()
  if(!cand.name)return '请填写分类名称。'
  if(mktList('shopCategories').some(c=>c.shopIdx===e.shopIdx&&c.name===cand.name&&c.id!==(e.id||'')))return '该店铺已有同名分类（同店分类名唯一）。'
  const w=$('#mkWeight').value===''?1:+$('#mkWeight').value
  if(!Number.isInteger(w)||w<0)return '排序权重须为 ≥0 的整数。'
  cand.sortWeight=w;cand.itemIds=[...document.querySelectorAll('.mkChk:checked')].map(cb=>+cb.dataset.item);cand.updatedAt=nowStr();return null
 }
}
function shDiscountWindow(start,end){
 const hour=3600000,from=mktTs(start),duration=mktTs(end)-from
 if(!Number.isFinite(duration)||from-mktTs(MKT_NOW)<hour)return '新折扣至少提前 1 小时设置，演示时间 '+MKT_NOW
 if(duration<hour||duration>=180*24*hour)return '折扣时长须至少 1 小时且不足 180 天'
 return ''
}
function mktDoSave(tool){
 const e=mkEdit;if(!e||e.tool!==tool)return
 const hint=$('#mkHint'),list=mktList(tool),rec=e.id?list.find(x=>x.id===e.id):null,cand={}
 const needTime=!['flashSales','topPicks','shopCategories'].includes(tool)
 if(needTime){
  cand.name=($('#mkName')?.value||'').trim()
  if(!cand.name)return hint.textContent='请填写活动名称。'
  if(cand.name.length>60)return hint.textContent='活动名称最多 60 个字符。'
  if(tool==='followPrizes'&&cand.name.length>20)return hint.textContent='关注礼名称最多 20 个字符。'
  cand.startAt=mktNorm($('#mkStart').value);cand.endAt=mktNorm($('#mkEnd').value)
  if(!cand.startAt||!cand.endAt)return hint.textContent='请填写开始时间与结束时间。'
  if(cand.startAt>=cand.endAt)return hint.textContent='结束时间必须晚于开始时间。'
  if(cand.endAt<=MKT_NOW)return hint.textContent='结束时间必须晚于当前演示时间 '+MKT_NOW+'。'
  if(tool==='discounts'&&!rec){
   const issue=shDiscountWindow(cand.startAt,cand.endAt)
   if(issue)return hint.textContent=issue
  }
  if(mktOngoing(rec)){
   if(cand.startAt!==rec.startAt)return hint.textContent='活动已开始：开始时间不可修改（官方 update 规则）。'
   if(cand.endAt>rec.endAt)return hint.textContent='进行中的活动结束时间只能提前，不能延后。'
  }else if(cand.startAt<MKT_NOW)return hint.textContent='开始时间不能早于当前演示时间（add_* 接口要求开始时间晚于当前时间）。'
 }
 const err=MKT_BUILD[tool](cand,e,rec)
 if(err)return hint.textContent=err
 let rid
 if(rec){Object.assign(rec,cand);rid=rec.id;log(e.shopIdx,'编辑'+MKT_TOOL[tool]+' · '+(rec.name||rec.slotLabel||rec.id)+'（'+MKT_API[tool].upd+'）')}
 else{cand.id=MKT_NEXT[tool]();cand.shopIdx=e.shopIdx;cand.createdAt=nowStr();if(needTime)cand.ended=false;list.unshift(cand);rid=cand.id;log(e.shopIdx,'新建'+MKT_TOOL[tool]+' · '+(cand.name||cand.slotLabel||cand.id)+'（'+MKT_API[tool].add+'）')}
 save();dialog.close();notify((rec?'已保存：':'已创建：')+MKT_TOOL[tool]+' '+rid);render()
}
// 批量填充：把折扣 % / 秒杀库存 / 每人限购一键写入已勾选商品的全部规格，减少逐 SKU 输入
function mktBulkFill(tool){
 const toast=$('#mkHint'),pctIn=$('#mkBulkPct'),pct=pctIn&&pctIn.value!==''?+pctIn.value:null
 const chks=[...document.querySelectorAll('.mkChk:checked')]
 if(!chks.length)return toast.textContent='请先勾选要填充的商品。'
 if(pct==null||!(pct>=1&&pct<=90))return toast.textContent='请填写 1–90 的折扣百分比（如 15 表示 85 折）。'
 let n=0
 if(tool==='flashSales'){
  const stIn=$('#mkBulkStock'),lmIn=$('#mkBulkLimit')
  const bs=stIn&&stIn.value!==''?+stIn.value:null,bl=lmIn&&lmIn.value!==''?+lmIn.value:null
  if(bs!=null&&(!Number.isInteger(bs)||bs<1))return toast.textContent='秒杀库存须为 ≥1 的整数。'
  if(bl!=null&&(!Number.isInteger(bl)||bl<1||bl>10))return toast.textContent='每人限购须为 1–10 的整数。'
  chks.forEach(cb=>{
   const itemId=+cb.dataset.item,si=mktFindItem(mkEdit.shopIdx,itemId);if(!si)return
   si.models.forEach(m=>{
    const root='[data-item="'+itemId+'"][data-model="'+m.modelId+'"]'
    const pi=document.querySelector('.mkFPrice'+root);if(pi){pi.value=Math.max(0.01,Math.floor(m.price*(1-pct/100)*100)/100);n++}
    const sti=document.querySelector('.mkFStock'+root);if(sti&&bs!=null)sti.value=Math.min(m.stock,bs)
    const li=document.querySelector('.mkFLimit'+root);if(li&&bl!=null)li.value=bl
   })
  })
 }else{
  chks.forEach(cb=>{
   const itemId=+cb.dataset.item,si=mktFindItem(mkEdit.shopIdx,itemId);if(!si)return
   si.models.forEach(m=>{
    const pi=document.querySelector('.mkPrice[data-item="'+itemId+'"][data-model="'+m.modelId+'"]');if(pi){pi.value=Math.max(0.01,Math.floor(m.price*(1-pct/100)*100)/100);n++}
   })
  })
 }
 toast.textContent=''
 notify(n?`已按 ${100-pct} 折填充 ${n} 个规格${tool==='flashSales'?'的秒杀价 / 库存 / 限购':'的折后价'}，提交前可再微调`:'未找到可填充的规格输入框')
}

// ---------- 详情 ----------
function mktDetail(tool,r){
 const s=stores[r.shopIdx],a=MKT_API[tool]
 let grid='',body=''
 if(tool==='discounts'){
  grid=mktRo([['记录 ID',r.id+' · discount_id'],['店铺 / 站点',s.name+' · '+s.code],['状态',mktTag(mktStatus(r))],['开始 → 结束',r.startAt+' → '+r.endAt],['每人限购 purchase_limit',r.purchaseLimit??'不限'],['创建时间',r.createdAt||'—']])
  const rows=[];[].concat(...r.items.map(it=>{const si=mktFindItem(r.shopIdx,it.itemId);return it.models.map(mm=>{const mo=mktModel(si,mm.modelId);return [esc(si?.name||it.itemId),esc(mo?.label||'')+' · model '+mm.modelId,mktP(mo?.price||0,r.shopIdx),mktP(mm.price,r.shopIdx),mo&&mo.price?pct(1-mm.price/mo.price):'—']})})).forEach(x=>rows.push(x))
  body=`<h4 class="formSec">折扣商品 · discount.item_list[].model_list</h4>${table(['商品','规格 model_id','原价','折后价 discount_price','折扣'],rows)}`
 }
 if(tool==='flashSales'){
  grid=mktRo([['记录 ID',r.id+' · shop_flash_sale_id'],['店铺 / 站点',s.name+' · '+s.code],['状态',mktTag(mktStatus(r))],['时段 slot',(r.slotLabel||r.name)+' · '+r.slotId],['开始 → 结束',r.startAt+' → '+r.endAt],['创建时间',r.createdAt||'—']])
  const rows=[];[].concat(...r.items.map(it=>{const si=mktFindItem(r.shopIdx,it.itemId);return it.models.map(mm=>{const mo=mktModel(si,mm.modelId);return [esc(si?.name||it.itemId),esc(mo?.label||'')+' · model '+mm.modelId,mktP(mo?.price||0,r.shopIdx),mktP(mm.promoPrice,r.shopIdx),mm.promoStock,mm.purchaseLimit]})})).forEach(x=>rows.push(x))
  body=`<h4 class="formSec">秒杀商品 · get_shop_flash_sale_items</h4>${table(['商品','规格','原价','秒杀价','秒杀库存','每人限购'],rows)}`
 }
 if(tool==='bundleDeals'){
  grid=mktRo([['记录 ID',r.id+' · bundle_deal_id'],['店铺 / 站点',s.name+' · '+s.code],['状态',mktTag(mktStatus(r))],['规则',mktRuleTxt(tool,r,r.shopIdx)],['开始 → 结束',r.startAt+' → '+r.endAt],['每人限购 purchase_limit',r.purchaseLimit+' 次'],['创建时间',r.createdAt||'—']])
  body=`<h4 class="formSec">套装商品 · get_bundle_deal_item</h4><div class="mkItems">${mktItemsHtml(r.shopIdx,r.items)}</div>`
 }
 if(tool==='addOnDeals'){
  grid=mktRo([['记录 ID',r.id+' · add_on_deal_id'],['店铺 / 站点',s.name+' · '+s.code],['状态',mktTag(mktStatus(r))],['规则',mktRuleTxt(tool,r,r.shopIdx)],['开始 → 结束',r.startAt+' → '+r.endAt],['每人限购 purchase_limit',r.purchaseLimit+' 件'],['创建时间',r.createdAt||'—']])
  const rows=(r.subItems||[]).map(x=>{const si=mktFindItem(r.shopIdx,x.itemId);return [esc(si?.name||x.itemId),'item_id '+x.itemId,si?mktP(mktLowest(si),r.shopIdx):'—',mktP(x.addOnPrice,r.shopIdx),si&&mktLowest(si)?(100*(1-x.addOnPrice/mktLowest(si))).toFixed(1)+'%':'—']})
  body=`<h4 class="formSec">主商品 · get_add_on_deal_main_item</h4><div class="mkItems">${mktItemsHtml(r.shopIdx,r.mainItems)}</div><h4 class="formSec">加购商品 · get_add_on_deal_sub_item</h4>${table(['加购商品','item_id','当前最低价','加购价','加购折扣'],rows)}`
 }
 if(tool==='vouchers'){
  grid=mktRo([['记录 ID',r.id+' · voucher_id'],['店铺 / 站点',s.name+' · '+s.code],['状态',mktTag(mktStatus(r))],['优惠券代码',esc(r.code)],['券类型 voucher_type',r.voucherType===1?'1 · 店铺券':'2 · 商品券'],['奖励类型 reward_type',r.rewardType===1?'1 · 固定金额':r.rewardType===2?'2 · 折扣百分比':'3 · 金币返现'],['生效 → 失效',r.startAt+' → '+r.endAt],['已领取 / 已使用 / 总量',r.claimed+' / '+r.used+' / '+r.usageQuantity],['展示渠道 display_channel_list',(r.displayChannels||[]).map(x=>x===1?'1 全部页面':x===3?'3 Feed':'4 直播').join('、')||'[] 隐藏']])
  body=`<h4 class="formSec">奖励规则</h4><p>${mktRuleTxt(tool,r,r.shopIdx)}</p>${r.voucherType===2?`<h4 class="formSec">指定商品 item_list</h4><div class="mkItems">${mktItemsHtml(r.shopIdx,r.items)}</div>`:''}`
 }
 if(tool==='followPrizes'){
  grid=mktRo([['记录 ID',r.id+' · follow_prize_id'],['店铺 / 站点',s.name+' · '+s.code],['状态',mktTag(mktStatus(r))],['奖励',mktRuleTxt(tool,r,r.shopIdx)],['开始 → 结束',r.startAt+' → '+r.endAt],['已领取 / 总量',r.claimed+' / '+r.usageQuantity],['创建时间',r.createdAt||'—']])
 }
 if(tool==='topPicks'){
  grid=mktRo([['记录 ID',r.id],['店铺 / 站点',s.name+' · '+s.code],['集合名称',esc(r.name)],['商品数',(r.items||[]).length+' 个'],['最近更新',r.updatedAt||'—']])
  body=`<h4 class="formSec">集合商品（顺序即展示顺序）</h4><div class="mkItems">${mktItemsHtml(r.shopIdx,r.items)}</div>`
 }
 if(tool==='shopCategories'){
  grid=mktRo([['记录 ID',r.id],['店铺 / 站点',s.name+' · '+s.code],['分类名称',esc(r.name)],['排序权重 sort_weight',r.sortWeight],['最近更新',r.updatedAt||'—']])
  body=`<h4 class="formSec">分类下商品 · get_item_list</h4><div class="mkItems">${mktItemsHtml(r.shopIdx,r.itemIds)}</div>`
 }
 const foot=`<p class="hintTxt">对应接口：${a.list}。新建 ${a.add}；修改 ${a.upd}；${a.end?'提前结束 '+a.end+'；':''}删除 ${a.del}。</p>`
 return grid+body+foot
}

// ---------- 平台活动（本地模拟：CNSC 卖家中心 → 营销中心 → 活动报名） ----------
const mktCamp=id=>mktDb().campaigns.find(c=>c.id===id)
const mktRegs=()=>mktDb().registrations
function mktCampStatus(c){
 if(MKT_NOW<c.signStart)return '未开始报名'
 if(MKT_NOW<=c.signEnd)return (mktTs(c.signEnd)-mktTs(MKT_NOW)<24*3600*1000)?'即将截止':'报名中'
 if(MKT_NOW<c.startAt)return '报名截止'
 if(MKT_NOW<=c.endAt)return '活动中'
 return '已结束'
}
const mktSignOpen=c=>['报名中','即将截止'].includes(mktCampStatus(c))
const mktRegOf=(cid,shopIdx,itemId)=>mktRegs().find(r=>r.campaignId===cid&&r.shopIdx===+shopIdx&&r.itemId===+itemId&&!['已撤回','已放弃'].includes(r.status))
const mktCampInScope=c=>scoped().some(s=>c.site==='全站点'||s.code===c.site)
function mkPendingCount(){
 const m=mktDb();if(!m||!m.campaigns)return 0
 let n=0
 ;(m.registrations||[]).forEach(r=>{if(scoped().some(s=>s.i===r.shopIdx)&&['需改价','待确认'].includes(r.status))n++})
 ;(m.campaigns||[]).forEach(c=>{
  if(!mktSignOpen(c))return
  if(c.kind==='商品议价'||c.kind==='商品确认')(c.offers||[]).forEach(o=>{
   if(!scoped().some(s=>s.i===o.shopIdx))return
   const rg=mktRegOf(c.id,o.shopIdx,o.itemId)
   if(!rg||rg.status==='需改价')n++
  })
 })
 return n
}
let mkStPick=new Set(),mkStEdit=null
const mktStrategies=()=>mktDb().strategies||[]
const mktStrat=id=>mktStrategies().find(x=>x.id===id)
document.addEventListener('change',e=>{
 const el=e.target;if(!el.matches)return
 if(el.matches('input[data-stratpick]')){
  if(el.checked)mkStPick.add(el.dataset.stratpick);else mkStPick.delete(el.dataset.stratpick)
  return render()
 }
 if(el.matches('input[name=stCampScope]')){mktStratScopeUI();return mktStratPreview()}
 if(el.matches('#stTpl')){mktStratTplDesc();return mktStratPreview()}
 if(el.matches('input[name=stSkuMode]')){mktStratScopeUI();mktStratSkuRebuild();return mktStratPreview()}
 if(el.closest&&el.closest('dialog')){
  if(el.name==='stShop'){mktStratSkuRebuild();return mktStratPreview()}
  if(el.name==='stSku'){if(el.checked)stSkuSel.add(+el.value);else stSkuSel.delete(+el.value);mktStratSkuPicked();return mktStratPreview()}
  if(el.name==='stCamp')return mktStratPreview()
 }
})
document.addEventListener('input',e=>{
 if(e.target.id==='stSkuQ'){stSkuQ=e.target.value;return mktStratSkuRefresh()}
 if(e.target.closest&&e.target.closest('dialog')&&/^st(Disc|Margin|Cap|Ratio|Limit)$/.test(e.target.id||''))mktStratPreview()
})
// 成本底价：优先取在线商品已绑定的真实 SKU 成本（本店填写 / 继承全球商品站点成本，见 siCostInfo），未绑定再回退草稿 / 选品库采购成本；按站点汇率折算，再按最低毛利率反推底价
function mktItemCostCny(si){
 if(typeof siCostInfo==='function'){
  const real=(si.models||[]).map(m=>siCostInfo(si,m).cost).filter(v=>v>0)
  if(real.length)return Math.min(...real)
 }
 const gs=(db.drafts||[]).filter(d=>d.type==='global')
 const g=(si.globalItemId&&gs.find(d=>d.globalItemId===si.globalItemId))||gs.find(d=>d.sourceProduct===si.sourceProduct)
 if(g){
  const mc=(si.models||[]).map(m=>{const dm=(g.models||[]).find(x=>x.globalModelId===m.globalModelId);return dm&&dm.cost}).filter(v=>v>0)
  if(mc.length)return Math.min(...mc)
  const cs=(g.models||[]).map(m=>m.cost).filter(v=>v>0)
  if(cs.length)return Math.min(...cs)
  if(g.source&&g.source.cost>0)return g.source.cost
 }
 const sp=(typeof products!=='undefined'?products:[])[si.sourceProduct]
 return sp&&sp.cost>0?sp.cost:null
}
function mktCostFloor(si,shIdx,minMargin){
 const cost=mktItemCostCny(si);if(!cost||!minMargin)return null
 const rate=(rates[siteCurrency[stores[shIdx].code]]||[])[1]||1
 return Math.round(cost*rate/(1-minMargin/100)*100)/100
}
// 定价模板联动：沿用商品管理「定价模板」同源公式（pricingFormula）算出全球价 CNY，再折算到店铺本币，作为模板保底价
const mktPricingTpls=()=>(db.templates||[]).filter(t=>t.type==='pricing'&&t.status!=='disabled')
const mktPricingTpl=id=>mktPricingTpls().find(t=>t.id===id)||null
function mktTplFloor(si,shIdx,tpl){
 if(!tpl)return null
 const cost=mktItemCostCny(si);if(!cost)return null
 const fm=pricingFormula(tpl);if(!fm.valid)return null
 const cny=fm.calc(cost);if(!(cny>0))return null
 return +cnyToLocal(cny,stores[shIdx].code).toFixed(2)
}
// 试算（不写库）：按策略扫描 活动 × 店铺 × 商品，得出可报名与跳过原因；执行首轮复用同一套判定
function mktStratPlan(s){
 const campScope=s.campScope||'pick',minMargin=s.minMargin||0,tpl=mktPricingTpl(s.pricingTplId)
 const campList=campScope==='all'?mktDb().campaigns.filter(c=>mktCampInScope(c)&&mktCampStatus(c)!=='已结束'&&mktSignOpen(c)):(s.campaignIds||[]).map(cid=>mktCamp(cid)).filter(c=>c&&mktCampInScope(c))
 const shops=(s.shopIdxs||[]).filter(sh=>stores[sh]&&scoped().some(x=>x.i===sh))
 const round={at:mktDtStr(Date.now()),campaigns:campList.length,scanned:0,submitted:0,skipped:0,skips:[]},rows=[]
 campList.forEach(c=>{
  const open=mktSignOpen(c)
  shops.forEach(sh=>{
   if(!(c.site==='全站点'||stores[sh].code===c.site))return
   const allow=s.itemIds||[]
   const raw=c.kind==='自主提报'?mktOnSale(sh):(c.offers||[]).filter(o=>o.shopIdx===sh)
   const list=allow.length?raw.filter(o=>allow.includes(o.itemId)):raw
   list.forEach(x=>{
    round.scanned++
    const itemId=x.itemId,cur=mktCur(sh),rec={cid:c.id,sh,itemId,camp:c,ok:false,reason:''}
    const skip=r=>{rec.reason=r;round.skipped++;round.skips.push({campaignId:c.id,shopIdx:sh,itemId,reason:r});rows.push(rec)}
    if(!open)return skip('活动不在报名期（'+mktCampStatus(c)+'）')
    const row=mktFindItem(sh,itemId);if(!row)return skip('商品不在该店铺')
    const rg=mktRegOf(c.id,sh,itemId);if(rg)return skip('已报名（'+rg.status+'）')
    const lowest=mktLowest(row),dFloor=Math.round(lowest*(s.minDiscount||10)/10*100)/100,cFloor=mktCostFloor(row,sh,minMargin),tFloor=mktTplFloor(row,sh,tpl),floor=Math.max(dFloor,cFloor||0,tFloor||0)
    rec.lowest=lowest;rec.dFloor=dFloor;rec.cFloor=cFloor;rec.tFloor=tFloor;rec.floor=floor
    if(c.kind==='自主提报'){
     const pmax=Math.round(lowest*(100-(c.minDiscount||0))/100*100)/100;rec.pmax=pmax
     if(pmax<floor)return skip(`底线冲突：平台上限 ${fmtCur(pmax,cur)} < 最终底价 ${fmtCur(floor,cur)}`)
     rec.price=pmax;rec.limit=Math.min(s.purchaseLimit||1,c.maxLimit||10);rec.status='待审核';rec.note='批量策略 '+s.id+' 自动提交，等待平台审核'
    }else{
     const p=c.kind==='商品议价'?x.suggestPrice:x.confirmPrice;rec.pmax=p
     if(p<floor)return skip(`底线冲突：平台价 ${fmtCur(p,cur)} < 最终底价 ${fmtCur(floor,cur)}`)
     rec.price=p;rec.limit=Math.min(s.purchaseLimit||1,x.confirmLimit||x.suggestLimit||10);rec.status=c.kind==='商品议价'?'待审核':'已确认';rec.note='批量策略 '+s.id+(c.kind==='商品议价'?' 自动报价，等待平台审核':' 自动确认')
    }
    rec.stock=Math.min(Math.floor(mktStock(row)*(s.stockRatio||100)/100),s.stockCap||99999)
    if(rec.stock<(c.minStock||1))return skip(`库存不足：可给 ${rec.stock} < 平台要求 ${c.minStock||1}`)
    rec.ok=true;rows.push(rec);round.submitted++
   })
  })
 })
 return {rows,round}
}
function mktStratRun(s){
 const {rows,round}=mktStratPlan(s),seq=mktDb().seq
 rows.filter(r=>r.ok).forEach(r=>{
  mktRegs().unshift({id:'RG'+(seq.reg++),campaignId:r.cid,shopIdx:r.sh,itemId:r.itemId,price:r.price,stock:r.stock,purchaseLimit:r.limit,status:r.status,submittedAt:mktDtStr(Date.now()),note:r.note,strategyId:s.id})
 })
 s.lastRunAt=round.at;s.rounds=Array.isArray(s.rounds)?s.rounds:[]
 s.rounds.unshift(round);if(s.rounds.length>20)s.rounds.length=20
 return round
}
function mktStratCampTxt(s){
 if((s.campScope||'pick')==='all')return '全部活动（当前范围 · 新开放活动自动纳入）'
 return (s.campaignIds||[]).map(cid=>{const c=mktCamp(cid);return esc(c?c.name:cid)}).join('、')
}
function mktStrategyPage(){
 const all=mktStrategies()
 const kw=mk2Kw(state.stQ)
 const list=all.filter(s=>(!state.stSt||s.status===state.stSt)&&(!kw.length||mk2Hit(kw,s.name,s.id,s.status,mktStratCampTxt(s),s.rounds&&s.rounds[0]?s.rounds[0].at:'')))
 const cnt=st=>all.filter(s=>s.status===st).length
 const autoN=mktRegs().filter(r=>r.strategyId&&scoped().some(x=>x.i===r.shopIdx)).length
 const stats=mk2StatRow([['策略总数',all.length,'info','批量策略'],['运行中',cnt('运行中'),'on','自动轮询中'],['已暂停',cnt('已暂停'),'warn','暂停轮询'],['已完成',cnt('已完成'),'done','归档只读'],['累计自动报名',autoN,'on','由策略提交']])
 const hasFilter=state.stQ||state.stSt
 const toolbar=`<div class="filters toolbar mk2Toolbar">${MK2_FILTER_TAG}${mk2Search('stQ','搜索策略名称 / ID / 活动')}${mk2Select('stSt','状态',[['运行中','运行中'],['已暂停','已暂停'],['已完成','已完成']])}${hasFilter?btn('✕ 清空筛选','mktClear'):''}<button class="primary" data-act="mktStratNew">＋ 新建策略</button>${mk2ScopeHint()}<small>显示 ${list.length} / ${all.length} 个策略 · 每页 5 条</small></div>`
 const sp=mk2Slice(list,'strat',`${state.stQ}|${state.stSt}|${all.length}`,5)
 const rows=sp.items.map(s=>{
  const done=s.status==='已完成'
  const isAll=(s.campScope||'pick')==='all'
  const camps=isAll?'<span class="stAllTag">全部活动</span><div class="stCampNames">当前范围报名中 / 即将截止的活动全部纳入，新开放活动自动跟进</div>':`<div class="stCampNames" title="${esc((s.campaignIds||[]).map(cid=>mktCamp(cid)?.name||cid).join('、'))}">${esc((s.campaignIds||[]).map(cid=>mktCamp(cid)?.name||cid).join('、'))||'—'}</div><small>${(s.campaignIds||[]).length} 个活动</small>`
  const shopNames=(s.shopIdxs||[]).map(sh=>stores[sh]?stores[sh].name:'').filter(Boolean)
  const skuN=(s.itemIds||[]).length
  const shops=`<div class="stShopNames" title="${esc(shopNames.join('、'))}">${esc(shopNames.join('、'))||'—'}</div><small>${shopNames.length} 家店铺</small>${skuN?`<div class="stRuleTag"><span class="stSkuTag" title="${esc((s.itemIds||[]).map(id=>{const it=scoped().map(x=>mktFindItem(x.i,id)).find(Boolean);return it?it.name:('item_id '+id)}).join('、'))}">限定 SKU ${skuN} 个</span></div>`:''}`
  const last=s.rounds&&s.rounds[0]
  const subN=mktRegs().filter(r=>r.strategyId===s.id).length
  const links=done?btn('复制','mktStratCopy',s.id)+btn('删除','mktStratDel',s.id):btn('查看','mktStratView',s.id)+btn('编辑','mktStratEdit',s.id)+(s.status==='运行中'?btn('暂停','mktStratToggle',s.id):'')+btn('复制','mktStratCopy',s.id)+btn('删除','mktStratDel',s.id)
  const main=done?`<button class="primary stViewBtn" data-act="mktStratView" data-key="${s.id}">查看结果</button>`:s.status==='运行中'?`<button class="primary" data-act="mktStratRun" data-key="${s.id}">▶ 执行一轮</button>`:`<button class="primary" data-act="mktStratToggle" data-key="${s.id}">▶ 恢复运行</button>`
  return [`<b>${esc(s.name)}</b><small>${s.id} · 创建 ${s.createdAt}</small>`,`<span class="stStat ${s.status==='运行中'?'run':done?'done':'pause'}"><i></i>${s.status}</span><small>${done?'已归档 · 不再轮询':'每 '+s.interval+' 分钟轮询'}</small>`,camps,shops,`最低 ${s.minDiscount} 折${s.minMargin?' · 毛利 ≥ '+s.minMargin+'%':''}${s.pricingTplId&&mktPricingTpl(s.pricingTplId)?'<div class="stRuleTag"><span class="stTplTag">定价模板 '+esc(s.pricingTplId)+'</span></div>':''}<small>库存 ${s.stockRatio}% · 上限 ${s.stockCap} · 限购 ${s.purchaseLimit}</small>`,`<small>${s.lastRunAt||'尚未执行'}</small><small>${last?`本轮提交 ${last.submitted} · 跳过 ${last.skipped}`:'—'} · 累计 ${subN} 条</small>`,`<div class="stOpsWrap"><div class="stOpsMain">${main}</div><div class="stOpsLinks">${links}</div></div>`]
 })
 const body=list.length?`<div class="stTbl">${mktPanel(['策略','状态','覆盖活动','适用店铺','底价 / 库存规则','上次执行 / 累计','操作'],rows)}</div>`+mk2Pager(sp):`<div class="card mk2Empty"><b>${all.length?'当前筛选条件下暂无策略':'还没有批量策略'}</b><p>可选一批平台活动，设置价格底线与活动库存，让系统按轮询自动报名；冲突或已报名的商品会跳过并记录原因。</p>${all.length?btn('清空筛选','mktClear'):'<button class="primary" data-act="mktStratNew">＋ 新建策略</button>'}</div>`
 return stats+toolbar+body
}
let stSkuSel=new Set(),stSkuQ=''
// 货号：取所属全球商品的「全球商品货号 item_sku」（draft.remark）
function mktItemSn(si){
 const g=(db.drafts||[]).find(d=>d.type==='global'&&si.globalItemId&&d.globalItemId===si.globalItemId)
 return (g&&g.remark)||''
}
function mktStratSkuItems(){
 if(!dialog||!dialog.open)return []
 const ids=[...dialog.querySelectorAll('input[name=stShop]:checked')].map(x=>+x.value)
 return ids.flatMap(sh=>stores[sh]?mktOnSale(sh).map(it=>({it,sh:stores[sh]})):[])
}
function mktStratSkuRow(it,sh,sel){
 const skus=(it.models||[]).map(m=>m.sku).filter(Boolean),sn=mktItemSn(it)
 const hay=[it.name,it.itemId,skus.join(' '),sn,sh.name,sh.code].join(' ').toLowerCase()
 return `<label class="pick stSkuPick" data-q="${esc(hay)}"><input type="checkbox" name="stSku" value="${it.itemId}" ${sel?'checked':''}><span class="stSkuName">${esc(it.name)}</span><small><span class="stSkuMeta">ID ${it.itemId}${skus.length?' · SKU '+esc(skus.join(' / ')):''}${sn?' · 货号 '+esc(sn):''}</span> · ${esc(sh.name)}</small></label>`
}
function mktStratSkuPicked(){
 if(!dialog||!dialog.open)return
 const box=dialog.querySelector('#stSkuPickedBox');if(!box)return
 const picked=mktStratSkuItems().filter(x=>stSkuSel.has(x.it.itemId))
 if(!picked.length){box.innerHTML='<p class="muted stPickedEmpty">已选 0 个商品：在上方搜索并勾选（可单选 / 多选），选中的商品会在这里展开核对。</p>';return}
 const shopN=new Set(picked.map(x=>x.it.shopIdx)).size
 box.innerHTML=`<div class="between stPickedHead"><b>已选 ${picked.length} 个商品</b><small>覆盖 ${shopN} 家店铺 · 保存后只对这些商品试算与报名</small><button type="button" class="stPickedClear" data-act="mktStratSkuClear">清空已选</button></div><div class="stPickedChips">${picked.map(({it,sh})=>`<span class="stChip" title="${esc(it.name)} · ${esc(sh.name)}"><span class="stChipTxt"><b>${esc(it.name)}</b><small>ID ${it.itemId} · ${esc(sh.name)}</small></span><button type="button" class="stChipDel" data-act="mktStratSkuDel" data-key="${it.itemId}" aria-label="移除 ${esc(it.name)}">×</button></span>`).join('')}</div>`
}
function mktStratSkuRefresh(){
 if(!dialog||!dialog.open)return
 const rows=dialog.querySelectorAll('#stSkuList .stSkuPick')
 const tokens=stSkuQ.trim().toLowerCase().split(/\s+/).filter(Boolean)
 let shown=0
 rows.forEach(row=>{const hit=!tokens.length||tokens.every(t=>row.dataset.q.includes(t));row.style.display=hit?'':'none';if(hit)shown++})
 const c=dialog.querySelector('#stSkuShown');if(c)c.textContent=shown
 const all=dialog.querySelector('#stSkuTotal');if(all)all.textContent=rows.length
 const nohit=dialog.querySelector('#stSkuNoHit');if(nohit)nohit.style.display=rows.length&&!shown?'':'none'
 const empty=dialog.querySelector('#stSkuEmpty');if(empty){empty.style.display=rows.length?'none':'';if(!rows.length)empty.textContent=dialog.querySelector('input[name=stShop]:checked')?'所选店铺暂无可选的在售商品，请调整上方适用店铺。':'请先在上方勾选适用店铺，这里会列出对应店铺的在售商品。'}
 mktStratSkuPicked()
}
function mktStratSkuRebuild(){
 if(!dialog||!dialog.open)return
 const list=dialog.querySelector('#stSkuList');if(!list)return
 const items=mktStratSkuItems()
 const ids=new Set(items.map(x=>x.it.itemId))
 ;[...stSkuSel].forEach(id=>{if(!ids.has(id))stSkuSel.delete(id)})
 list.innerHTML=items.length?items.map(({it,sh})=>mktStratSkuRow(it,sh,stSkuSel.has(it.itemId))).join(''):''
 if(stSkuQ&&dialog.querySelector('#stSkuQ'))dialog.querySelector('#stSkuQ').value=stSkuQ
 mktStratSkuRefresh()
}
function mktStratReadForm(){
 const val=id=>dialog.querySelector('#'+id)?.value||''
 const campScope=dialog.querySelector('input[name=stCampScope]:checked')?.value||'pick'
 return {name:val('stName').trim(),campScope,camps:[...dialog.querySelectorAll('input[name=stCamp]:checked')].map(x=>x.value),shops:[...dialog.querySelectorAll('input[name=stShop]:checked')].map(x=>+x.value),skuMode:dialog.querySelector('input[name=stSkuMode]:checked')?.value||'all',skus:mktStratSkuItems().filter(x=>stSkuSel.has(x.it.itemId)).map(x=>x.it.itemId),minDiscount:+val('stDisc'),minMargin:+val('stMargin'),pricingTplId:val('stTpl'),stockRatio:+val('stRatio'),stockCap:+val('stCap'),purchaseLimit:+val('stLimit'),interval:+val('stInt')}
}
function mktStratScopeUI(){
 if(!dialog||!dialog.open)return
 const all=dialog.querySelector('input[name=stCampScope]:checked')?.value==='all'
 const wrap=dialog.querySelector('.stCampWrap'),note=dialog.querySelector('.stAllNote')
 if(wrap)wrap.style.display=all?'none':''
 if(note)note.style.display=all?'':'none'
 const skuPick=dialog.querySelector('input[name=stSkuMode]:checked')?.value==='pick'
 const sw=dialog.querySelector('.stSkuWrap'),sn=dialog.querySelector('.stSkuNote')
 if(sw)sw.style.display=skuPick?'':'none'
 if(sn)sn.style.display=skuPick?'none':''
}
function mktStratPreview(){
 if(!dialog||!dialog.open)return
 const box=dialog.querySelector('#stPreview');if(!box)return
 const s=mktStratReadForm();s.id=mkStEdit?mkStEdit.id:'ST-NEW'
 const activeCount=mktDb().campaigns.filter(c=>mktCampInScope(c)&&mktCampStatus(c)!=='已结束'&&mktSignOpen(c)).length
 if(!s.shops.length||(s.campScope==='pick'&&!s.camps.length)){box.innerHTML=`<p class="muted">勾选${s.campScope==='pick'?'活动与':''}店铺后，这里会实时试算可报名商品、最终底价与跳过原因${s.campScope==='all'?`（当前范围可报名的活动 ${activeCount} 个）`:''}。</p>`;return}
 if(!(s.minDiscount>=1&&s.minDiscount<=10)||!(s.minMargin>=0&&s.minMargin<100)){box.innerHTML='<p class="muted">填写有效的折扣（1–10 折）与最低毛利率（0–99%）后显示试算。</p>';return}
 const {rows,round}=mktStratPlan({...s,shopIdxs:s.shops,campaignIds:s.campScope==='all'?[]:s.camps,itemIds:s.skuMode==='pick'?s.skus:[]})
 const oks=rows.filter(r=>r.ok),bad=rows.filter(r=>!r.ok),counts={}
 bad.forEach(r=>{const k=r.reason.split('：')[0];counts[k]=(counts[k]||0)+1})
 const chips=`<div class="stPvChips"><span class="ok">可报名 <b>${oks.length}</b></span><span>跳过 <b>${bad.length}</b></span>${Object.keys(counts).map(k=>`<span>${esc(k)} <b>${counts[k]}</b></span>`).join('')}</div>`
 const sample=(oks.length?oks:bad).slice(0,6).map(r=>{const c=r.camp,cur=mktCur(r.sh),row=mktFindItem(r.sh,r.itemId),multi=(s.campScope==='all'||s.camps.length>1||s.shops.length>1)
  return `<tr><td>${esc(c.name)}<small>${c.kind}</small></td><td>${esc(stores[r.sh].name)}</td><td>${esc(row?row.name:r.itemId)}</td><td>${fmtCur(r.lowest??0,cur)}</td><td>${r.pmax!=null?fmtCur(r.pmax,cur):'—'}</td><td>${r.cFloor!=null?fmtCur(r.cFloor,cur):'—'}</td><td>${r.tFloor!=null?fmtCur(r.tFloor,cur):'—'}</td><td><b>${fmtCur(r.floor??0,cur)}</b></td><td>${r.ok?'<span class="status on">可报</span>':'<span class="status">'+esc(r.reason)+'</span>'}</td></tr>`}).join('')
 box.innerHTML=chips+`<div class="stPvScroll"><table class="stPvTbl"><thead><tr><th>活动</th><th>店铺</th><th>商品</th><th>原价</th><th>平台上限</th><th>成本底价</th><th>模板底价</th><th>最终底价</th><th>判定</th></tr></thead><tbody>${sample||'<tr><td colspan="9">暂无可试算商品</td></tr>'}</tbody></table></div><small class="muted">试算 ${round.campaigns} 个活动 · 扫描 ${round.scanned} 项 · 最终底价 = max(原价×折扣, 成本价÷(1−最低毛利率), 定价模板保底价)；保存后按此规则执行首轮并写入「我的报名」。</small>`
}
function mktStratOpen(s,pickIds){
 mkStEdit=s||null
 const camps=mktDb().campaigns.filter(c=>mktCampInScope(c)&&mktCampStatus(c)!=='已结束').sort((a,b)=>(MKT_CAMP_RANK[mktCampStatus(a)]-MKT_CAMP_RANK[mktCampStatus(b)])||String(a.signEnd).localeCompare(String(b.signEnd)))
 const pre=s?(s.campaignIds||[]):(pickIds&&pickIds.length?pickIds:[])
 const scope=s&&s.campScope==='all'?'all':'pick'
 const shops=scoped()
 const preShops=s?s.shopIdxs:(()=>{const chosen=camps.filter(c=>pre.includes(c.id));const ok=new Set();shops.forEach(sh=>{if(chosen.some(c=>c.site==='全站点'||c.site===sh.code))ok.add(sh.i)});return [...ok]})()
 const activeCount=camps.filter(mktSignOpen).length
 const campBoxes=camps.map(c=>`<label class="pick"><input type="checkbox" name="stCamp" value="${c.id}" ${pre.includes(c.id)?'checked':''}>${esc(c.name)}<small>${c.kind} · ${c.site} · ${mktCampStatus(c)}</small></label>`).join('')
 const shopBoxes=shops.map(x=>`<label class="pick"><input type="checkbox" name="stShop" value="${x.i}" ${preShops.includes(x.i)?'checked':''}>${storeLabel(x)}<small>${x.code} · ${esc(x.name)}${x.sip==='附属店'?' · SIP 附属店（随主店同步）':''}</small></label>`).join('')
 const preSkus=s?(s.itemIds||[]):[]
 const skuMode=preSkus.length?'pick':'all'
 stSkuSel=new Set(preSkus);stSkuQ=''
 const html=`<div class="apiBanner"><b>批量活动策略 · 本地模拟</b><span>按所选活动与店铺定时轮询；平台活动报名无公开 Open API（仅 <code>v2.offer.accept_offer</code>），由 Tengo 编排 CNSC 活动报名。</span></div>
 <div class="fGrid"><label class="full">策略名称 *<input id="stName" type="text" maxlength="40" value="${esc(s?s.name:'')}" placeholder="例如：圣诞 + 元旦 · 马来底价策略"></label></div>
 <div class="stSec">
  <div class="stSecHead"><b>覆盖活动</b><span class="stSeg"><label><input type="radio" name="stCampScope" value="all" ${scope==='all'?'checked':''}>全部活动（当前范围）</label><label><input type="radio" name="stCampScope" value="pick" ${scope==='pick'?'checked':''}>指定活动</label></span><span class="stSecOps"><button type="button" data-act="mktStratAll" data-key="stCamp:1">全选</button><button type="button" data-act="mktStratAll" data-key="stCamp:0">清空</button></span></div>
  <p class="stAllNote" style="display:${scope==='all'?'':'none'}">自动纳入当前范围所有报名中 / 即将截止的活动（当前 ${activeCount} 个），后续新开放报名或新上架商品会在下一轮轮询自动提交，无需改策略。</p>
  <div class="stCampWrap" style="display:${scope==='all'?'none':''}"><div class="stPickBox">${campBoxes||'<span class="muted">当前范围暂无可选活动</span>'}</div></div>
 </div>
 <div class="stSec">
  <div class="stSecHead"><b>适用店铺</b><span class="stSecOps"><button type="button" data-act="mktStratAll" data-key="stShop:1">全选</button><button type="button" data-act="mktStratAll" data-key="stShop:0">清空</button></span></div>
  <small class="muted">全部已授权店铺均可勾选（支持单选 / 多选）；站点不符的活动会自动跳过；SIP 附属店随主店同步，单独勾选时会按策略独立提交。下方「限定商品 / SKU」的候选范围随这里勾选的店铺实时联动。</small>
  <div class="stPickBox stShopBox">${shopBoxes}</div>
 </div>
 <div class="stSec">
  <div class="stSecHead"><b>限定商品 / SKU</b><span class="stSeg"><label><input type="radio" name="stSkuMode" value="all" ${skuMode==='all'?'checked':''}>全部商品</label><label><input type="radio" name="stSkuMode" value="pick" ${skuMode==='pick'?'checked':''}>指定 SKU</label></span><span class="stSecOps"><button type="button" data-act="mktStratAll" data-key="stSku:1">全选</button><button type="button" data-act="mktStratAll" data-key="stSku:0">清空</button></span></div>
  <p class="stSkuNote muted" style="display:${skuMode==='pick'?'none':''}">不限定 SKU：所选店铺下符合活动要求的全部在售商品都会参与试算与报名。</p>
  <div class="stSkuWrap" style="display:${skuMode==='pick'?'':'none'}">
   <small class="muted">候选商品 = 上方勾选店铺的在售商品（item_id 级），与适用店铺联动；支持按 SKU、商品 ID、货号、商品名模糊搜索（空格分词全部命中），可单选 / 多选。</small>
   <div class="stSkuTools"><input id="stSkuQ" class="q" type="search" autocomplete="off" placeholder="搜索 SKU / 商品 ID / 货号 / 商品名，例如 BK-EAR 或 8801001" aria-label="搜索 SKU 商品" value=""><span class="stSkuCount">当前显示 <b id="stSkuShown">0</b> / <b id="stSkuTotal">0</b> 件</span></div>
   <div class="stPickBox stSkuBox" id="stSkuList"></div>
   <p class="muted stSkuEmpty" id="stSkuEmpty">请先在上方勾选适用店铺，这里会列出对应店铺的在售商品。</p>
   <p class="muted stSkuEmpty" id="stSkuNoHit" style="display:none">没有匹配的商品，换个 SKU、商品 ID、货号或品名关键词试试。</p>
   <div class="stSkuPicked" id="stSkuPickedBox"></div>
  </div>
 </div>
 <div class="stSec stPriceCard">
  <div class="stSecHead"><b>价格策略（底价保护）</b><small class="muted">与成本、定价模板联动：最终底价 = max(原价 × 折扣, 采购成本 × 汇率 ÷ (1 − 最低毛利率), 定价模板保底价)</small></div>
  <div class="stTplBar">
   <label>定价模板<select id="stTpl"><option value="">不绑定模板（仅用折扣 + 毛利率）</option>${mktPricingTpls().map(t=>`<option value="${t.id}" ${s&&s.pricingTplId===t.id?'selected':''}>${t.id} · ${esc(t.name)}</option>`).join('')}</select></label>
   <div class="stTplDesc" id="stTplDesc"></div>
  </div>
  <div class="stPriceGrid">
   <label>折扣底线（折）*<input id="stDisc" type="number" step="0.1" min="1" max="10" value="${s&&s.minDiscount!=null?s.minDiscount:7}"><small class="muted">折扣底价 = 原价 × 折扣</small></label>
   <label>最低毛利率（%）*<input id="stMargin" type="number" step="1" min="0" max="99" value="${s&&s.minMargin!=null?s.minMargin:15}"><small class="muted">成本底价 = 成本 × 汇率 ÷ (1 − 毛利率)；无成本时只看折扣</small></label>
   <label>库存比例（%）*<input id="stRatio" type="number" step="1" min="1" max="100" value="${s?s.stockRatio:40}"><small class="muted">活动库存 = 可售库存 × 比例，再取上限</small></label>
   <label>活动库存上限 *<input id="stCap" type="number" step="1" min="1" value="${s?s.stockCap:80}"></label>
   <label>每人限购 *<input id="stLimit" type="number" step="1" min="1" max="10" value="${s?s.purchaseLimit:3}"></label>
   <label>轮询间隔 *<select id="stInt"><option value="15" ${s&&s.interval===15?'selected':''}>每 15 分钟</option><option value="30" ${!s||s.interval===30?'selected':''}>每 30 分钟</option><option value="60" ${s&&s.interval===60?'selected':''}>每 60 分钟</option><option value="180" ${s&&s.interval===180?'selected':''}>每 3 小时</option></select></label>
  </div>
  <div id="stPreview" class="stPreview"></div>
 </div>
 <p class="hintTxt">保存后立即执行首轮：平台上限低于最终底价（底线冲突）、已报名、库存不足、活动未开放报名的商品会跳过并记录原因；只提交符合条件项，结果写入「我的报名」。</p>
 <p id="stHint" class="danger"></p>
 <div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="mktStratSave">${s?'保存策略':'保存并执行首轮'}</button></div>`
 mk2Modal((s?'编辑':'新建')+'批量策略',html,true)
 mktStratScopeUI();mktStratTplDesc();mktStratSkuRebuild();mktStratPreview()
}
function mktStratTplDesc(){
 if(!dialog||!dialog.open)return
 const box=dialog.querySelector('#stTplDesc');if(!box)return
 const t=mktPricingTpl(dialog.querySelector('#stTpl')?.value)
 if(!t){box.innerHTML='<span class="muted">未绑定定价模板：只用「折扣底线 + 最低毛利率」校验活动价；绑定后会按《模板管理 → 定价模板》的费率与目标利润算出每项商品的模板保底价，低于它会被跳过。</span>';return}
 const fm=pricingFormula(t)
 box.innerHTML=`<b>${esc(t.name)}</b><span>${fm.valid?'公式：'+esc(fm.desc):'<span class="danger">模板参数无效，需到《模板管理 → 定价模板》调整</span>'}</span><span class="muted">保底价 = 模板算出的全球价 CNY 按站点汇率折算为店铺本币；与毛利率底价同时生效、取更高者。模板修改后本策略下一轮轮询自动生效。</span>`
}
function mktStratSave(){
 if(!dialog||!dialog.open)return
 const f=mktStratReadForm(),hint=dialog.querySelector('#stHint')
 const fail=m=>{if(hint)hint.textContent=m;return}
 if(!f.name)return fail('请填写策略名称')
 if(f.campScope==='pick'&&!f.camps.length)return fail('至少选择 1 个平台活动，或改为「全部活动」')
 if(!f.shops.length)return fail('至少选择 1 家适用店铺')
 if(f.skuMode==='pick'&&!f.skus.length)return fail('至少选择 1 个 SKU，或改为「全部商品」')
 if(!(f.minDiscount>=1&&f.minDiscount<=10))return fail('折扣底线需在 1–10 折之间')
 if(!(f.minMargin>=0&&f.minMargin<100))return fail('最低毛利率需在 0–99% 之间')
 if(!(f.stockRatio>=1&&f.stockRatio<=100))return fail('库存比例需在 1–100% 之间')
 if(!(f.stockCap>=1))return fail('活动库存上限需 ≥ 1')
 if(!(f.purchaseLimit>=1&&f.purchaseLimit<=10))return fail('每人限购需在 1–10 之间')
 const dbm=mktDb();dbm.strategies=dbm.strategies||[]
 let s=mkStEdit?mktStrat(mkStEdit.id):null
 const patch={name:f.name,campScope:f.campScope,campaignIds:f.campScope==='all'?[]:f.camps,shopIdxs:f.shops,itemIds:f.skuMode==='pick'?f.skus:[],minDiscount:f.minDiscount,minMargin:f.minMargin,pricingTplId:f.pricingTplId,stockRatio:f.stockRatio,stockCap:f.stockCap,purchaseLimit:f.purchaseLimit,interval:f.interval}
 if(s)Object.assign(s,patch)
 else{s=Object.assign({id:'ST'+(dbm.seq.st=(dbm.seq.st||3100)+1),status:'运行中',createdAt:mktDtStr(Date.now()),lastRunAt:'',rounds:[]},patch);dbm.strategies.unshift(s)}
 const round=mktStratRun(s)
 save();dialog.close();mkStPick.clear()
 state.tab='批量策略';state.stQ='';state.stSt='';render()
 notify(`策略 ${s.id} 已保存并执行首轮：提交 ${round.submitted} 条 · 跳过 ${round.skipped} 条`)
 mktStratDetail(s.id)
}
function mktStratDetail(id){
 const s=mktStrat(id);if(!s)return
 const shops=(s.shopIdxs||[]).map(sh=>stores[sh]?esc(stores[sh].name):sh).join('、')
 const regs=mktRegs().filter(r=>r.strategyId===id).slice().sort((a,b)=>String(b.submittedAt).localeCompare(String(a.submittedAt)))
 const last=s.rounds&&s.rounds[0]
 const subRows=regs.map(r=>{const c=mktCamp(r.campaignId)||{},si=mktFindItem(r.shopIdx,r.itemId);return [r.id,esc(c.name||r.campaignId),stores[r.shopIdx]?storeLabel(stores[r.shopIdx]):r.shopIdx,esc(si?.name||('item_id '+r.itemId)),`${mktP(r.price,r.shopIdx)} / ${r.stock} / ${r.purchaseLimit}`,mktTag(r.status),r.submittedAt]})
 const skipRows=(last?.skips||[]).map(k=>{const c=mktCamp(k.campaignId)||{},si=mktFindItem(k.shopIdx,k.itemId);return [`${esc(c.name||k.campaignId)}<small>${k.campaignId}</small>`,stores[k.shopIdx]?storeLabel(stores[k.shopIdx]):k.shopIdx,esc(si?.name||('item_id '+k.itemId)),esc(k.reason)]})
 const roundRows=(s.rounds||[]).slice(0,8).map(x=>[x.at,`${x.campaigns} 个`,`${x.scanned} 个`,`<b>${x.submitted}</b>`,`${x.skipped}`,esc((x.skips||[]).slice(0,2).map(k=>k.reason).join('；')+((x.skips||[]).length>2?' 等':''))])
 const html=`${mktRo([['策略 ID',s.id],['状态',s.status],['覆盖活动',mktStratCampTxt(s)||'—'],['适用店铺',shops||'—'],['限定商品',(s.itemIds||[]).length?`指定 SKU（${s.itemIds.length} 个）：`+s.itemIds.map(id=>{const it=scoped().map(x=>mktFindItem(x.i,id)).find(Boolean);return esc(it?it.name:('item_id '+id))}).join('、'):'全部在售商品'],['折扣底线','原价 × '+((s.minDiscount||10)/10)],['最低毛利率',(s.minMargin||0)+'%（成本底价 = 成本 × 汇率 ÷ (1 − 毛利率)）'],['定价模板',(s.pricingTplId&&mktPricingTpl(s.pricingTplId))?esc(s.pricingTplId+' · '+mktPricingTpl(s.pricingTplId).name):'未绑定'],['最终底价','取折扣底价、成本底价、模板保底价三者更高者'],['活动库存','可售库存 × '+s.stockRatio+'%，上限 '+s.stockCap],['每人限购',s.purchaseLimit],['轮询','每 '+s.interval+' 分钟'+(s.lastRunAt?' · 上次 '+s.lastRunAt:'')]])}
 <h4 class="formSec">当前状态</h4>
 <div class="stSum"><span>上次执行 <b>${last?last.at:'尚未执行'}</b></span><span>扫描 <b>${last?last.scanned:0}</b></span><span>本轮提交 <b>${last?last.submitted:0}</b></span><span>本轮跳过 <b>${last?last.skipped:0}</b></span><span>累计自动报名 <b>${regs.length}</b></span></div>
 <h4 class="formSec">已自动报名（${regs.length}）</h4>
 ${subRows.length?table(['报名ID','活动','店铺','商品','活动价 / 库存 / 限购','状态','提交时间'],subRows):'<p class="muted">暂无自动报名记录。</p>'}
 <h4 class="formSec">最近一轮跳过原因（${skipRows.length}）</h4>
 ${skipRows.length?table(['活动','店铺','商品','跳过原因'],skipRows):'<p class="muted">最近一轮没有跳过项。</p>'}
 <h4 class="formSec">轮询执行记录</h4>
 ${roundRows.length?table(['执行时间','活动数','扫描商品','提交','跳过','跳过摘要'],roundRows):'<p class="muted">尚未执行任何轮询。</p>'}
 <p class="hintTxt">轮询为本地模拟：策略只扫描覆盖的活动与适用店铺，命中新上架商品 / 新报名期会自动提交；平台活动报名无公开 Open API（仅 <code>v2.offer.accept_offer</code>）。</p>
 <div class="actions">${btn('关闭','draftCancel')}</div>`
 mk2Modal('批量策略 · '+esc(s.name),html,true)
}
function mktCampaignPage(){
 const tabs='活动中心 我的报名 活动效果 批量策略'
 const tab=tabs.split(' ').includes(state.tab)?state.tab:'活动中心'
 if(mkLastCampTab!==tab){mkLastCampTab=tab;state.cQ='';state.cType='';state.cSite='';state.cSt='';state.rQ='';state.rSt='';state.efQ='';state.efCamp='';state.efShop='';state.efSt='';state.stQ='';state.stSt='';mkStPick.clear()}
 const pend=mkPendingCount()
 const badge=t=>t==='我的报名'&&pend?`<i class="mk2TabN warn">${pend}</i>`:''
 const head=mk2Head('平台活动','平台活动报名（Shopee Campaigns / 跨境活动报名）· 基准时间 '+MKT_NOW)
 const info=`<div class="mk2Info"><span class="mk2ApiTag">CNSC 卖家中心 · 本地模拟</span><span class="mk2Scene"><b>说明</b>自主提报 / 商品议价 / 商品确认 在 CNSC 中国卖家中心 → 营销中心 → 活动报名 操作；Open Platform 仅 <b>v2.offer.accept_offer</b>。</span><details class="mk2Details"><summary>接口与口径</summary><div class="mk2DetailBody"><b>平台活动报名 · 无完整公开 Open API</b><p>活动中心与活动报名（自主提报 / 商品议价 / 商品确认）在 CNSC 中国卖家中心 → 营销中心 → 活动报名 操作；Shopee Open Platform 文档中 offer 模块仅列出 v2.offer.accept_offer（接受平台 Offer），没有活动列表 / 报名接口。本模块为本地模拟，不调用真实接口；店铺自建营销工具（折扣 / 秒杀 / 套装 / 加购 / 优惠券 / 关注有礼 / 精选 / 分类）才走 shop 级 Open API。</p></div></details></div>`
 let body
 if(tab==='我的报名')body=mktRegView()
 else if(tab==='活动效果')body=mktCampEffect()
 else if(tab==='批量策略')body=mktStrategyPage()
 else body=mktCampList()
 return `<div class="mk2Page">${head}${mk2Tabs(tabs.split(' '),tab,badge)}${info}${body}</div>`
}
const MKT_CAMP_RANK={'报名中':0,'即将截止':1,'未开始报名':2,'报名截止':3,'活动中':4,'已结束':5}
function mktCampCard(c){
 const st=mktCampStatus(c),cls=MK2_ST[st]||(st==='报名中'||st==='活动中'?'on':st==='即将截止'?'warn':st==='报名截止'?'danger':'info')
 const open=mktSignOpen(c)
 const left=mktTs(c.signEnd)-mktTs(MKT_NOW)
 const due=open?(left<86400000?`剩 ${Math.max(1,Math.round(left/3600000))} 小时截止`:`剩 ${Math.ceil(left/86400000)} 天截止`):''
 let ops=''
 if(open){
  if(c.kind==='自主提报')ops+=`<button class="primary" data-act="mktCampSign" data-key="${c.id}">立即报名</button>`
  else ops+=`<button class="primary" data-act="mktCampOffers" data-key="${c.id}">查看${c.kind==='商品议价'?'议价':'待确认'}商品</button>`
 }
 ops+=`<button class="mk2Op" data-act="mktCampDetail" data-key="${c.id}">详情</button>`
 return `<article class="mk2Camp ${cls==='on'?'on':cls}${mkStPick.has(c.id)?' picked':''}" data-id="${c.id}">
  <div class="mk2CampTop"><label class="mkStChk" title="勾选后可创建批量策略"><input type="checkbox" data-stratpick="${c.id}" ${mkStPick.has(c.id)?'checked':''} aria-label="选择活动 ${esc(c.name)}"><i></i></label><span class="mk2Kind ${mk2TagCls(c.kind)}">${c.kind}</span><h3>${esc(c.name)}</h3><code>${c.id}</code><span class="mk2Badge ${cls}">${st}</span></div>
  <div class="mk2CampTimes">
   <div><small>报名时间${due?` · <em>${due}</em>`:''}</small><b>${mktFmt(c.signStart)} → ${mktFmt(c.signEnd)}</b></div>
   <div><small>活动时间</small><b>${mktFmt(c.startAt)} → ${mktFmt(c.endAt)}</b></div>
   <div class="mk2CampSite"><small>站点</small><b>${c.site}</b></div>
  </div>
  <p class="mk2Req"><span>报名要求</span>${esc(c.rule)}</p>
  <div class="mk2CampOps">${ops}</div>
 </article>`
}
function mktCampFiltered(){
 const all=mktDb().campaigns.filter(mktCampInScope)
 const kinds=[...new Set(all.map(c=>c.kind))],sites=[...new Set(all.map(c=>c.site))]
 const kw=mk2Kw(state.cQ)
 const list=all.filter(c=>(!state.cType||c.kind===state.cType)&&(!state.cSite||c.site===state.cSite)&&(!state.cSt||mktCampStatus(c)===state.cSt)&&(!kw.length||mk2Hit(kw,c.name,c.id,c.kind,c.site,c.rule,mktCampStatus(c),c.signStart,c.signEnd)))
  .slice().sort((a,b)=>(MKT_CAMP_RANK[mktCampStatus(a)]-MKT_CAMP_RANK[mktCampStatus(b)])||String(a.signEnd).localeCompare(String(b.signEnd)))
 return {all,kinds,sites,list}
}
function mktCampList(){
 const {all,kinds,sites,list}=mktCampFiltered()
 const cntSt=s=>all.filter(c=>mktCampStatus(c)===s).length
 const stats=mk2StatRow([['报名中',cntSt('报名中'),'on','可立即报名','cSt','报名中'],['即将截止',cntSt('即将截止'),'warn','24 小时内截止','cSt','即将截止'],['未开始报名',cntSt('未开始报名'),'info','尚未开放报名','cSt','未开始报名'],['已结束',cntSt('已结束'),'off','活动已结束','cSt','已结束']],false,{meter:true,stateKey:'cSt'})
 const hasFilter=state.cQ||state.cType||state.cSite||state.cSt
 const toolbar=`<div class="filters toolbar mk2Toolbar">${MK2_FILTER_TAG}${mk2Search('cQ','搜索活动名称 / ID / 站点 / 类型')}${mk2Select('cSt','状态',['报名中','即将截止','未开始报名','报名截止','活动中','已结束'].map(x=>[x,x]))}${mk2Select('cType','类型',kinds.map(x=>[x,x]))}${mk2Select('cSite','站点',sites.map(x=>[x,x]))}${hasFilter?btn('✕ 清空筛选','mktClear'):''}${list.length?`<button class="mk2Op" data-act="mktStratPickAll">全选当前 ${list.length} 个</button>`:''}${mk2ScopeHint()}<small>显示 ${list.length} / ${all.length} 个活动 · 报名中 / 即将截止优先</small></div>`
 const cp=mk2Slice(list,'camp',`${state.cQ}|${state.cSt}|${state.cType}|${state.cSite}|${all.length}`,6)
 const selBar=mkStPick.size?`<div class="mkStBar"><span>已选 <b>${mkStPick.size}</b> 个活动</span><button class="mk2Op" data-act="mktStratClearPick">清空选择</button><button class="primary" data-act="mktStratNew" data-key="pick">用已选活动创建批量策略</button></div>`:''
 const body=list.length?`<div class="mk2CampGrid">${cp.items.map(mktCampCard).join('')}</div>`+mk2Pager(cp):`<div class="card mk2Empty"><b>暂无匹配的平台活动</b><p>${all.length?'可以换个筛选条件，或清空筛选查看全部活动。':'当前范围暂无平台活动。'}</p>${all.length&&hasFilter?btn('清空筛选','mktClear'):''}</div>`
 return stats+toolbar+selBar+body
}
function mktCampDetail(cid){
 const c=mktCamp(cid);if(!c)return
 const st=mktCampStatus(c)
 let extra=''
 if(c.offers&&c.offers.length){
  extra=`<h4 class="formSec">平台定向商品（${c.kind}）</h4>${table(['店铺','商品','平台价','建议 / 锁定库存','建议 / 锁定限购'],c.offers.filter(o=>scoped().some(s=>s.i===o.shopIdx)).map(o=>{const si=mktFindItem(o.shopIdx,o.itemId);return [stores[o.shopIdx].name,esc(si?.name||o.itemId),mktP(o.suggestPrice??o.confirmPrice,o.shopIdx),o.suggestStock??o.confirmStock,o.suggestLimit??o.confirmLimit]}))}`
 }
 const regs=mktRegs().filter(r=>r.campaignId===cid&&scoped().some(s=>s.i===r.shopIdx))
 if(regs.length)extra+=`<h4 class="formSec">当前范围报名记录（${regs.length}）</h4>${table(['报名ID','店铺','商品','活动价 / 库存 / 限购','状态'],regs.map(r=>{const si=mktFindItem(r.shopIdx,r.itemId);return [r.id,stores[r.shopIdx].name,esc(si?.name||r.itemId),`${mktP(r.price,r.shopIdx)} / ${r.stock} / ${r.purchaseLimit}`,mktTag(r.status)]}))}`
 return mk2Modal('平台活动 · '+esc(c.name),mktRo([['活动ID',c.id],['活动类型',c.kind],['站点',c.site],['状态',mktTag(st)],['报名时间',c.signStart+' → '+c.signEnd],['活动时间',c.startAt+' → '+c.endAt],['报名要求',esc(c.rule)]])+extra+`<p class="hintTxt">平台活动报名无公开 Open API：在 CNSC 卖家中心 → 营销中心 → 活动报名 操作（自主提报 / 商品议价 / 商品确认）；Open Platform 仅 offer.accept_offer。</p><div class="actions">${btn('关闭','draftCancel')}</div>`,true)
}
function mktCampOffers(cid){
 const c=mktCamp(cid);if(!c)return
 const offers=(c.offers||[]).filter(o=>scoped().some(s=>s.i===o.shopIdx))
 const open=mktSignOpen(c)
 const rows=offers.map(o=>{
  const si=mktFindItem(o.shopIdx,o.itemId),rg=mktRegOf(c.id,o.shopIdx,o.itemId),st=rg?rg.status:'未处理'
  const key=`${c.id}:${o.shopIdx}:${o.itemId}`
  let ops=rg?btn('查看报名','mktRegDetail',rg.id):''
  if(open){
   if(c.kind==='商品议价'){
    if(!rg||rg.status==='需改价')ops=`<button class="primary" data-act="mktCampQuote" data-key="${key}">${rg?'改价重报':'报价'}</button>`+ops
   }else{
    if(!rg||rg.status==='待确认'){
     if(!rg)ops=`<button class="primary" data-act="mktCampConfirm" data-key="${key}">确认参加</button>`+btn('放弃','mktCampConfirm',key)
     else ops=`<button class="primary" data-act="mktCampConfirm" data-key="${key}">确认参加</button>`+ops
    }
   }
  }
  return [storeLabel(stores[o.shopIdx]),`${esc(si?.name||o.itemId)}<small>item_id ${o.itemId} · 原价 ${si?mktP(mktLowest(si),o.shopIdx):'—'}</small>`,mktP(o.suggestPrice??o.confirmPrice,o.shopIdx),o.suggestStock??o.confirmStock,o.suggestLimit??o.confirmLimit,mktTag(st),`<div class="rowActions">${ops||'—'}</div>`]
 })
 return mk2Modal((c.kind==='商品议价'?'商品议价':'商品确认')+' · '+esc(c.name),`${mktRo([['活动类型',c.kind],['站点',c.site],['报名截止',c.signEnd],['活动时间',c.startAt+' → '+c.endAt],['报名状态',mktTag(mktCampStatus(c))]])}<p class="hintTxt">${esc(c.rule)}</p>${rows.length?table(['店铺','商品','平台建议 / 锁定价','库存','限购','我的报名','操作'],rows):'<p class="muted">当前范围没有该活动的定向商品。</p>'}<p class="hintTxt">本地模拟（CNSC 卖家中心活动报名）；报价 ≤ 建议价更易通过，高于建议价会标记「需改价」。</p><div class="actions">${btn('关闭','draftCancel')}</div>`,true)
}
function mktCampSign(cid){
 const c=mktCamp(cid);if(!c)return
 const shops=scoped().filter(s=>!db.disabled.includes(s.i)&&(c.site==='全站点'||s.code===c.site))
 const signed=shopIdx=>mktRegs().filter(r=>r.campaignId===c.id&&r.shopIdx===shopIdx&&!['已撤回','已放弃'].includes(r.status)).length
 mk2Modal('平台活动报名 · '+esc(c.name),`${mktRo([['活动类型',c.kind],['站点',c.site],['报名截止',c.signEnd],['活动时间',c.startAt+' → '+c.endAt],['报名要求',esc(c.rule)]])}<p class="hintTxt">选择要报名的店铺（仅显示当前范围、站点匹配且已授权店铺）：</p>${shops.length?shops.map(s=>{const on=mktOnSale(s.i).length,sg=signed(s.i);return `<button class="result" data-act="mktCampSignForm" data-key="${c.id}:${s.i}">${s.name}<small>${s.code} · ${siteCurrency[s.code]} · 在售商品 ${on} 个${sg?` · 已报 ${sg} 个`:''}${sg>=on&&on?'（已全部报名）':''}</small></button>`}).join(''):'<p class="muted">没有符合条件的店铺（站点不符 / 待授权 / 不在当前范围）。</p>'}<div class="actions">${btn('关闭','draftCancel')}</div>`)
}
function mktCampSignForm(cid,shopIdx,regId,presetItemId){
 const c=mktCamp(cid);if(!c)return
 const s=stores[+shopIdx];if(!s)return
 const reg=regId?mktRegs().find(x=>x.id===regId):null
 let items=mktOnSale(shopIdx)
 if(reg&&!items.some(x=>x.itemId===reg.itemId)){const si=mktFindItem(shopIdx,reg.itemId);if(si)items=items.concat([si])}
 // 已有有效报名（待审核 / 已通过 …）的商品不再出现在可提报下拉里，避免选完才被拦截
 if(!regId)items=items.filter(si=>!mktRegOf(cid,shopIdx,si.itemId))
 if(!items.length){
  if(regId)return notify('商品不存在或已下架。')
  return mk2Modal('平台活动报名 · '+esc(c.name)+' · '+s.name,`<p class="muted">该店铺的 ${mktOnSale(shopIdx).length} 个在售商品均已报名此活动（或已被平台锁定，不可重复提报）。</p><p class="hintTxt">如需改价 / 撤回，请在「活动营销 → 平台活动 → 我的报名」操作；如需提前结束报名再重报，请先撤回原报名。</p><div class="actions">${btn('查看我的报名','mktGoPending')}${btn('关闭','draftCancel')}</div>`)
 }
 const cur=siteCurrency[s.code]
 mk2Modal('平台活动报名 · '+esc(c.name)+' · '+s.name,`${mktRo([['活动类型',c.kind],['站点',s.code],['报名截止',c.signEnd],['活动时间',c.startAt+' → '+c.endAt]])}<p class="hintTxt">报名要求：${esc(c.rule)}（校验：活动价 ≤ 原价 ${100-(c.minDiscount||0)} 折、活动库存 ≥ ${c.minStock||1}、每人限购 1–${c.maxLimit||10}）<br>已有效报名的商品不再列在下拉中（避免重复提报）；改价 / 撤回请到「我的报名」。</p><div class="fGrid"><label class="full">提报商品 *<select id="mkCItem" ${regId?'disabled':''}>${items.map(si=>`<option value="${si.itemId}" ${(reg&&reg.itemId===si.itemId)||(!reg&&presetItemId&&si.itemId===+presetItemId)?'selected':''}>${esc(si.name)}（item_id ${si.itemId} · 原价 ${mktP(mktLowest(si),shopIdx)} · 库存 ${mktStock(si)}）</option>`).join('')}</select></label><label>活动价（${cur}）*<input id="mkCPrice" type="number" step="0.01" min="0" value="${reg?.price??''}"></label><label>活动库存 *<input id="mkCStock" type="number" step="1" min="1" value="${reg?.stock??''}"></label><label>每人限购 *<input id="mkCLimit" type="number" step="1" min="1" value="${reg?.purchaseLimit??''}"></label></div><p id="mkHint" class="danger"></p><div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="mktCampSignDo" data-key="${c.id}:${shopIdx}${regId?':'+regId:''}">${regId?'重新提交报名':'提交报名'}</button></div>`,true)
}
function mktCampQuote(cid,shopIdx,itemId){
 const c=mktCamp(cid);if(!c)return
 const o=(c.offers||[]).find(x=>x.shopIdx===+shopIdx&&x.itemId===+itemId),si=mktFindItem(shopIdx,itemId)
 if(!o||!si)return
 const reg=mktRegOf(cid,shopIdx,itemId),cur=siteCurrency[stores[shopIdx].code]
 mk2Modal('商品议价 · '+esc(si.name),`${mktRo([['店铺',stores[shopIdx].name],['原价',mktP(mktLowest(si),shopIdx)],['平台建议价',mktP(o.suggestPrice,shopIdx)],['建议库存 / 限购',o.suggestStock+' / '+o.suggestLimit],['报名截止',c.signEnd]])}<div class="fGrid"><label>报价（活动价，${cur}）*<input id="mkCPrice" type="number" step="0.01" min="0" value="${reg&&reg.status==='需改价'?reg.price:o.suggestPrice}"></label><label>活动库存 *<input id="mkCStock" type="number" step="1" min="1" value="${reg?.stock??o.suggestStock}"></label><label>每人限购 *<input id="mkCLimit" type="number" step="1" min="1" value="${reg?.purchaseLimit??o.suggestLimit}"></label></div><p class="hintTxt">报价 ≤ 建议价 ${mktP(o.suggestPrice,shopIdx)} 更易通过；高于建议价会标记「需改价」。</p><p id="mkHint" class="danger"></p><div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="mktCampQuoteDo" data-key="${cid}:${shopIdx}:${itemId}">提交报价</button></div>`,true)
}
function mktCampConfirm(cid,shopIdx,itemId){
 const c=mktCamp(cid);if(!c)return
 const o=(c.offers||[]).find(x=>x.shopIdx===+shopIdx&&x.itemId===+itemId),si=mktFindItem(shopIdx,itemId)
 if(!o||!si)return
 const reg=mktRegOf(cid,shopIdx,itemId),key=`${cid}:${shopIdx}:${itemId}`
 mk2Modal('商品确认 · '+esc(si.name),`${mktRo([['店铺',stores[shopIdx].name],['商品','item_id '+si.itemId+' · 原价 '+mktP(mktLowest(si),shopIdx)],['锁定活动价',mktP(o.confirmPrice,shopIdx)],['锁定库存 / 限购',o.confirmStock+' / '+o.confirmLimit],['报名截止',c.signEnd],['当前状态',reg?mktTag(reg.status):'未处理']])}<p class="hintTxt">平台已锁定入选商品、价格与库存；确认后按锁定条件上线，放弃或逾期视为不参加。</p><div class="actions">${btn('取消','draftCancel')}<button data-act="mktCampConfirmDo" data-key="${key}:no">放弃参加</button><button class="primary" data-act="mktCampConfirmDo" data-key="${key}:yes">${reg?'确认参加':'确认参加'}</button></div>`,true)
}
function mktRegDetail(regId){
 const r=mktRegs().find(x=>x.id===regId);if(!r)return
 const c=mktCamp(r.campaignId)||{},si=mktFindItem(r.shopIdx,r.itemId)
 const eff=r.effect?`<h4 class="formSec">活动效果（演示）</h4>${mktRo([['曝光',number(r.effect.exposure)],['点击',number(r.effect.clicks)],['订单',r.effect.orders],['成交件数',r.effect.units],['成交额',mktP(r.effect.gmv,r.shopIdx)],['点击→成交转化',pct(r.effect.orders/r.effect.clicks)]])}`:''
 return mk2Modal('平台活动报名 · '+r.id,mktRo([['报名 ID',r.id],['活动',esc(c.name||r.campaignId)],['活动类型',c.kind||'—'],['站点',(c.site||'—')+' · '+stores[r.shopIdx].code],['店铺',stores[r.shopIdx].name],['商品',esc(si?.name||('item_id '+r.itemId))+' · item_id '+r.itemId],['活动价 / 库存 / 限购',`${mktP(r.price,r.shopIdx)} / ${r.stock} / ${r.purchaseLimit}`],['提交时间',r.submittedAt],['状态',mktTag(r.status)],['备注',esc(r.note||'—')]])+eff+`<p class="hintTxt">平台活动报名无公开 Open API（CNSC 卖家中心 → 营销中心 → 活动报名）；此处状态为本机模拟。</p><div class="actions">${btn('关闭','draftCancel')}</div>`,true)
}
function mktRegView(){
 const all=mktRegs().filter(r=>scoped().some(s=>s.i===r.shopIdx)).slice().sort((a,b)=>String(b.submittedAt).localeCompare(String(a.submittedAt)))
 const cnt=s=>all.filter(r=>s.includes(r.status)).length
 const stats=mk2StatRow([['全部报名',all.length],['待审核 / 待确认 / 需改价',cnt(['待审核','待确认','需改价']),'warn'],['已通过 / 已确认 / 已报价',cnt(['已通过','已确认','已报价']),'on'],['已撤回 / 已放弃 / 已拒绝',cnt(['已撤回','已放弃','已拒绝'])]])
 const kw=mk2Kw(state.rQ)
 const regHay=r=>{const c=mktCamp(r.campaignId)||{},si=mktFindItem(r.shopIdx,r.itemId),sh=stores[r.shopIdx]||{};return [r.id,r.campaignId,c.name,c.kind,c.site,sh.name,sh.code,si?.name,r.itemId,r.status,r.note,r.submittedAt]}
 const regs=all.filter(r=>(!state.rSt||r.status===state.rSt)&&(!kw.length||mk2Hit(kw,...regHay(r))))
 const hasR=state.rQ||state.rSt
 const toolbar=`<div class="filters toolbar mk2Toolbar">${MK2_FILTER_TAG}${mk2Search('rQ','搜索报名ID / 活动 / 商品 / 店铺')}${mk2Select('rSt','状态',['待审核','已报价','需改价','待确认','已通过','已确认','已撤回','已放弃','已拒绝'].map(x=>[x,x]))}${hasR?btn('✕ 清空筛选','mktClear'):''}${mk2ScopeHint()}<small>显示 ${regs.length} / ${all.length} 条报名</small></div>`
 const rp=mk2Slice(regs,'reg',`${state.rQ}|${state.rSt}|${scoped().map(s=>s.i).join(',')}`,8)
 const rows=rp.items.map(r=>{
  const c=mktCamp(r.campaignId)||{},si=mktFindItem(r.shopIdx,r.itemId)
  let ops=btn('查看','mktRegDetail',r.id)
  if(['待审核','已报价','需改价','待确认'].includes(r.status))ops+=btn('撤回','mktRegWithdraw',r.id)
  if(r.status==='需改价')ops+=`<button class="primary" data-act="mktRegResubmit" data-key="${r.id}">修改重报</button>`
  if(r.status==='待确认'&&c.signEnd&&mktSignOpen(c))ops+=`<button class="primary" data-act="mktCampConfirm" data-key="${r.campaignId}:${r.shopIdx}:${r.itemId}">去确认</button>`
  const due=c.signEnd&&['待审核','已报价','需改价','待确认'].includes(r.status)?`<small>报名截止 ${mktFmt(c.signEnd)}${mktSignOpen(c)?'':'（已截止）'}</small>`:`<small>${c.kind||''}</small>`
  return [`<b>${r.id}</b>`,`${esc(c.name||r.campaignId)}${due}`,storeLabel(stores[r.shopIdx]),`${esc(si?.name||('item_id '+r.itemId))}<small>item_id ${r.itemId}</small>`,`${mktP(r.price,r.shopIdx)} / ${r.stock} / ${r.purchaseLimit}`,`<small class="mk2When">${r.submittedAt}</small>`,mktTag(r.status),`<div class="rowActions">${ops}</div>`]
 })
 return stats+toolbar+(regs.length?mktPanel(['报名ID','活动','店铺','商品','活动价 / 库存 / 限购','提交时间','状态','操作'],rows)+mk2Pager(rp):mktPanel([], [], all.length?'当前筛选条件下暂无报名记录。'+btn('清空筛选','mktClear'):'当前范围暂无平台活动报名记录。'+link('活动营销/平台活动','去活动中心报名')))
}
function mktCampEffect(){
 const sc=scoped()
 const baseRegs=mktRegs().filter(r=>sc.some(s=>s.i===r.shopIdx)&&(r.effect||['已通过','已确认'].includes(r.status))).sort((a,b)=>String(b.submittedAt).localeCompare(String(a.submittedAt)))
 const campOpts=[...new Set(baseRegs.map(r=>r.campaignId))].map(id=>{const c=mktCamp(id)||{};return [id,c.name||id]})
 const stOf=r=>{const c=mktCamp(r.campaignId)||{};return r.effect?'已结束':(c&&mktCampStatus(c)==='活动中'?'活动中':'待开始')}
 const kw=mk2Kw(state.efQ)
 const effHay=r=>{const c=mktCamp(r.campaignId)||{},si=mktFindItem(r.shopIdx,r.itemId),sh=stores[r.shopIdx]||{};return [r.id,r.campaignId,c.name,sh.name,sh.code,si?.name,r.itemId,r.status,r.submittedAt,stOf(r)]}
 const hasFilter=state.efQ||state.efCamp||state.efShop||state.efSt
 const regs=baseRegs.filter(r=>(!state.efCamp||r.campaignId===state.efCamp)&&(!state.efShop||r.shopIdx===+state.efShop)&&(!state.efSt||stOf(r)===state.efSt)&&(!kw.length||mk2Hit(kw,...effHay(r))))
 const toolbar=`<div class="filters toolbar mk2Toolbar">${MK2_FILTER_TAG}${mk2Search('efQ','搜索活动 / 店铺 / 商品 / 报名ID')}${mk2Select('efCamp','活动',campOpts)}${mk2Select('efShop','店铺',scoped().map(s=>[s.i,s.name]))}${mk2Select('efSt','状态',[['已结束','已结束'],['活动中','活动中'],['待开始','待开始']])}${hasFilter?btn('✕ 清空筛选','mktClear'):''}<small>显示 ${regs.length} / ${baseRegs.length} 条报名</small>${mk2ScopeHint()}</div>`
 const we=regs.filter(r=>r.effect),sum=k=>we.reduce((n,r)=>n+(r.effect[k]||0),0)
 const gmvCny=we.reduce((n,r)=>n+localToCny(r.effect.gmv,stores[r.shopIdx].code),0)
 const stats=mk2StatRow([['活动成交额（折 CNY）',money(gmvCny),'on'],['成交件数',sum('units')],['活动订单',sum('orders')],['点击→成交转化',sum('clicks')?pct(sum('orders')/sum('clicks')):'—']])
 const ep=mk2Slice(regs,'campEff',`${state.efQ}|${state.efCamp}|${state.efShop}|${state.efSt}|${sc.map(s=>s.i).join(',')}`,8)
 const rows=ep.items.map(r=>{
  const c=mktCamp(r.campaignId)||{},si=mktFindItem(r.shopIdx,r.itemId),e=r.effect,st=e?'已结束':(c&&mktCampStatus(c)==='活动中'?'活动中':'待开始')
  return [`${esc(c.name||r.campaignId)}<small>${r.id}</small>`,storeLabel(stores[r.shopIdx]),esc(si?.name||('item_id '+r.itemId)),mktP(r.price,r.shopIdx),e?number(e.exposure):'—',e?number(e.clicks)+`<small>点击率 ${e.exposure?pct(e.clicks/e.exposure):'—'}</small>`:'—',e?e.orders:'—',e?e.units:'—',e?mktP(e.gmv,r.shopIdx):'—',mktTag(st)]
 })
 const topAll=we.slice().sort((a,b)=>localToCny(b.effect.gmv,stores[b.shopIdx].code)-localToCny(a.effect.gmv,stores[a.shopIdx].code))
 const maxG=Math.max(...topAll.map(r=>localToCny(r.effect.gmv,stores[r.shopIdx].code)),1)
 const topPg=mk2Slice(topAll,'campEffTop',`${state.efQ}|${state.efCamp}|${state.efShop}|${state.efSt}|${sc.map(s=>s.i).join(',')}`,6)
 const bars=topPg.total?`<section class="card mk2Panel"><div class="mk2PanelHead"><h3>活动成交排行</h3><small>共 ${topPg.total} 条已出效果报名 · 折 CNY · 每页 6 条</small></div>${mk2HBars(topPg.items.map(r=>{const c=mktCamp(r.campaignId)||{},cny=localToCny(r.effect.gmv,stores[r.shopIdx].code);return [esc(c.name||r.campaignId)+' · '+stores[r.shopIdx].name,money(cny),cny/maxG*100,r.effect.orders+' 单']}))}${mk2Pager(topPg)}</section>`:''
 return toolbar+stats+bars+(regs.length?mktPanel(['活动','店铺','商品','活动价','曝光','点击','订单','成交件数','成交额','状态'],rows)+mk2Pager(ep):`<div class="card mk2Empty"><b>当前筛选条件下暂无活动效果数据</b><p>可以换个筛选条件，或清空筛选查看全部。</p>${hasFilter?btn('✕ 清空筛选','mktClear'):''}</div>`)+`<p class="hintTxt">活动效果为本地演示数据；平台活动数据需在 CNSC 营销中心 / 活动报表查看（无公开 Open API）。</p>`
}

// ---------- 动作分发 ----------
function mktAction(d){
 const {act,key}=d
 if(act==='mktPage'){const [k,dir]=key.split(':');const c=state.mkPg&&state.mkPg[k];if(c){c.pg=Math.max(1,c.pg+(+dir));render()}return}
 if(act==='mktStratView')return mktStratDetail(key)
 if(act==='mktStratNew')return mktStratOpen(null,key==='pick'?[...mkStPick]:null)
 if(act==='mktStratEdit'){const s=mktStrat(key);if(!s)return;if(s.status==='已完成')return notify('策略已完成归档，不可编辑；可复制为新策略。');return mktStratOpen(s,null)}
 if(act==='mktStratCopy'){
  const s=mktStrat(key);if(!s)return
  const dbm=mktDb();dbm.strategies=dbm.strategies||[]
  const cp=JSON.parse(JSON.stringify(s));cp.id='ST'+(dbm.seq.st=(dbm.seq.st||3100)+1);cp.name=s.name+'（副本）';cp.status='已暂停';cp.createdAt=mktDtStr(Date.now());cp.lastRunAt='';cp.rounds=[]
  ;(cp.campaignIds||[]).forEach(()=>{});dbm.strategies.unshift(cp);save();notify('已复制策略：'+cp.id+'（默认暂停，可编辑后启动）');return render()
 }
 if(act==='mktStratRun'){
  const s=mktStrat(key);if(!s)return
  if(s.status==='已完成')return notify('策略已完成归档，不可执行；可复制为新策略。')
  if(s.status==='已暂停')return notify('策略已暂停，请先恢复运行再执行。')
  const r=mktStratRun(s);save();notify(`已执行一轮：提交 ${r.submitted} 条 · 跳过 ${r.skipped} 条`);return render()
 }
 if(act==='mktStratToggle'){
  const s=mktStrat(key);if(!s)return
  if(s.status==='已完成')return notify('策略已完成归档，不可恢复。')
  s.status=s.status==='运行中'?'已暂停':'运行中';save();notify('策略 '+s.id+' 已'+(s.status==='运行中'?'恢复运行':'暂停'));return render()
 }
 if(act==='mktStratDel'){
  const s=mktStrat(key);if(!s)return
  return mk2Modal('删除批量策略 · '+esc(s.name),`<p>将删除策略 <b>${s.id}</b>（${esc(s.name)}）及其轮询记录；<b>已生成的报名记录保留在「我的报名」</b>，不会撤回。</p><div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="mktStratDelDo" data-key="${s.id}">确认删除</button></div>`)
 }
 if(act==='mktStratDelDo'){
  const arr=mktDb().strategies||[],at=arr.findIndex(x=>x.id===key);if(at<0)return
  arr.splice(at,1);save();dialog.close();notify('已删除策略：'+key);return render()
 }
 if(act==='mktStratPickAll'){
  const {list}=mktCampFiltered();list.forEach(c=>mkStPick.add(c.id));notify('已选中当前 '+list.length+' 个活动');return render()
 }
 if(act==='mktStratClearPick'){mkStPick.clear();return render()}
 if(act==='mktStratAll'){
  const [nm,on]=key.split(':');if(dialog&&dialog.open){
   if(nm==='stSku'){
    dialog.querySelectorAll('#stSkuList .stSkuPick').forEach(row=>{if(row.style.display==='none')return;const cb=row.querySelector('input');cb.checked=on==='1';if(on==='1')stSkuSel.add(+cb.value);else stSkuSel.delete(+cb.value)})
    mktStratSkuPicked();mktStratPreview()
   }else if(nm==='stShop'){
    dialog.querySelectorAll('input[name="stShop"]').forEach(cb=>cb.checked=on==='1')
    mktStratSkuRebuild();mktStratPreview()
   }else{
    dialog.querySelectorAll(`input[name="${nm}"]`).forEach(cb=>cb.checked=on==='1')
    mktStratPreview()
   }
  }return
 }
 if(act==='mktStratSkuDel'){
  stSkuSel.delete(+key)
  const cb=dialog&&dialog.querySelector('#stSkuList input[name=stSku][value="'+key+'"]');if(cb)cb.checked=false
  mktStratSkuPicked();return mktStratPreview()
 }
 if(act==='mktStratSkuClear'){
  stSkuSel.clear()
  if(dialog)dialog.querySelectorAll('#stSkuList input[name=stSku]').forEach(cb=>cb.checked=false)
  mktStratSkuPicked();return mktStratPreview()
 }
 if(act==='mktStratSave')return mktStratSave()
 if(act==='mktClear'){state.mSt='';state.mShop='';state.mQ='';state.cQ='';state.cType='';state.cSite='';state.cSt='';state.rQ='';state.rSt='';state.eTool='';state.eShop='';state.eSt='';state.efQ='';state.efCamp='';state.efShop='';state.efSt='';state.stQ='';state.stSt='';return render()}
 if(act==='mktPickAll'){
  const [cls,on]=key.split(':');let n=0
  dialog.querySelectorAll('.mkItems .'+cls).forEach(cb=>{const row=cb.closest('.mkItemBox')||cb.closest('.mkPriceRow')||cb.closest('label');if(row&&row.style.display==='none')return;cb.checked=on==='1';n++})
  if(!n)return
  notify((on==='1'?'已全选 ':'已清空 ')+n+' 个可见项');return
 }
 if(act==='mktBulkFill')return mktBulkFill(key)
 if(act==='mktGoPending'){state.pendingTab='我的报名';return go('活动营销/平台活动')}
 if(act==='mktOvShop'){const s=stores[+key];if(!s)return;state.owner='';state.market=s.market;state.shop=s.name;state.mSt='';state.mShop='';state.mQ='';return go('活动营销/店铺营销')}
 if(act==='mktCopy'){const [tool,id]=key.split(':');return mktCopy(tool,id)}
 if(act==='mktCopyCode'){
  const r=mktList('vouchers').find(x=>x.id===key);if(!r)return
  try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(r.code).then(()=>notify('已复制券码：'+r.code),()=>notify('券码：'+r.code+'（请手动复制）'));return}}catch(_){}
  return notify('券码：'+r.code+'（请手动复制）')
 }
 if(act==='mktNewAny')return mktOpenNewAny()
 if(act==='mktNewPick'){
  if(key==='globalDiscount'){state.tab='全球商品折扣';render();return mktGdOpen(null,false)}
  const tb=MKT_TOOL[key];if(!tb)return
  state.tab=tb;render();return mktOpenNew(key)
 }
 if(act==='mktNew')return mktOpenNew(key)
 if(act==='mktNewShop'){const [tool,idx]=key.split(':');return mktOpenForm(tool,+idx,null)}
 if(act==='mktEdit'){
  const [tool,id]=key.split(':'),r=mktList(tool).find(x=>x.id===id);if(!r)return
  if(r.ended||mktStatus(r)==='已结束')return notify('已结束 / 已停用的活动不能修改，请新建活动。')
  return mktOpenForm(tool,r.shopIdx,r)
 }
 if(act==='mktSave')return mktDoSave(key)
 if(act==='mktView'){
  const [tool,id]=key.split(':')
  if(tool==='globalDiscounts'){const g=mktGDList().find(x=>x.id===id);return g?mktGdOpen(g,false,true):undefined}
  const r=mktList(tool).find(x=>x.id===id);if(!r)return
  return mk2Modal(MKT_TOOL[tool]+' · '+r.id,mktDetail(tool,r)+`<div class="actions">${btn('关闭','draftCancel')}</div>`,true)
 }
 if(act==='mktEnd'){
  const [tool,id]=key.split(':'),r=mktList(tool).find(x=>x.id===id);if(!r)return
  return mk2Modal('提前结束 · '+MKT_TOOL[tool],`<p>将调用 <b>${MKT_API[tool].end}</b> 提前结束「${esc(r.name||r.slotLabel||r.id)}」；结束后买家不可再参与，且不能恢复为进行中（如需继续请重新创建）。</p><p class="muted">仅修改本机演示数据。</p><div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="mktEndDo" data-key="${key}">确认结束</button></div>`)
 }
 if(act==='mktEndDo'){
  const [tool,id]=key.split(':'),r=mktList(tool).find(x=>x.id===id);if(!r)return
  r.ended=true;r.endedAt=nowStr();log(r.shopIdx,'提前结束'+MKT_TOOL[tool]+' · '+(r.name||r.slotLabel||r.id)+'（'+MKT_API[tool].end+'）');save();dialog.close();notify('已提前结束：'+MKT_TOOL[tool]+' '+r.id);return render()
 }
 if(act==='mktDel'){
  const [tool,id]=key.split(':'),r=mktList(tool).find(x=>x.id===id);if(!r)return
  return mk2Modal('删除 · '+MKT_TOOL[tool],`<p>将调用 <b>${MKT_API[tool].del}</b> 删除「${esc(r.name||r.slotLabel||r.id)}」（${r.id}），删除后不可恢复；进行中的活动建议先「提前结束」。</p><p class="muted">仅修改本机演示数据。</p><div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="mktDelDo" data-key="${key}">确认删除</button></div>`)
 }
 if(act==='mktDelDo'){
  const [tool,id]=key.split(':'),arr=mktList(tool),at=arr.findIndex(x=>x.id===id);if(at<0)return
  const r=arr[at];arr.splice(at,1);log(r.shopIdx,'删除'+MKT_TOOL[tool]+' · '+(r.name||r.slotLabel||r.id)+'（'+MKT_API[tool].del+'）');save();dialog.close();notify('已删除：'+MKT_TOOL[tool]+' '+id);return render()
 }
 if(act==='mktGdNew'){return mktGdOpen(null,false)}
 if(act==='mktGdView'){const g=mktGDList().find(x=>x.id===key);if(g)return mktGdOpen(g,false,true);return}
 if(act==='mktGdEdit'){const g=mktGDList().find(x=>x.id===key);if(!g)return;if(g.ended||mktStatus(g)==='已结束')return notify('已结束的全球商品折扣不能修改，请新建。');return mktGdOpen(g,false)}
 if(act==='mktGdCopy'){const g=mktGDList().find(x=>x.id===key);if(!g)return;const dur=Math.max(mktTs(g.endAt)-mktTs(g.startAt),3600000),c=Object.assign({},g,{id:null,startAt:'2026-12-18 00:00',endAt:mktDtStr(mktTs('2026-12-18 00:00')+dur),ended:false});return mktGdOpen(c,true)}
 if(act==='mktGdSave')return mktGdSave()
 if(act==='mktGdEnd'){const g=mktGDList().find(x=>x.id===key);if(!g)return;return mk2Modal('提前结束 · 全球商品折扣',`<p>将提前结束「${esc(g.name)}」（${g.id}）；结束后买家不再享受该全球商品折扣，且不能恢复。</p><p class="muted">全球商品折扣口径待核对，此处仅修改本机演示数据。</p><div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="mktGdEndDo" data-key="${g.id}">确认结束</button></div>`)}
 if(act==='mktGdEndDo'){const g=mktGDList().find(x=>x.id===key);if(!g)return;g.ended=true;log(mktGdOwnerShop(g.owner),'提前结束全球商品折扣 · '+g.name+'（本地模拟）');save();dialog.close();notify('已提前结束：'+g.id);return render()}
 if(act==='mktGdDel'){const g=mktGDList().find(x=>x.id===key);if(!g)return;return mk2Modal('删除 · 全球商品折扣',`<p>将删除全球商品折扣「${esc(g.name)}」（${g.id}），删除后不可恢复；进行中的活动建议先「提前结束」。</p><p class="muted">仅修改本机演示数据。</p><div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="mktGdDelDo" data-key="${g.id}">确认删除</button></div>`)}
 if(act==='mktGdDelDo'){const arr=mktGDList(),at=arr.findIndex(x=>x.id===key);if(at<0)return;const g=arr[at];arr.splice(at,1);log(mktGdOwnerShop(g.owner),'删除全球商品折扣 · '+g.name+'（本地模拟）');save();dialog.close();notify('已删除：'+g.id);return render()}
 if(act==='mktStatPick'){const i=key.indexOf(':'),k=key.slice(0,i),v=key.slice(i+1);state[k]=state[k]===v?'':v;return render()}
 if(act==='mktGoTool'){state.pendingTab=key==='globalDiscount'||key==='globalDiscounts'?'全球商品折扣':(MKT_TOOL[key]||'折扣促销');state.mSt='';state.mShop='';state.mQ='';return go('活动营销/店铺营销')}
 // ---- 平台活动 ----
 if(act==='mktCampSign')return mktCampSign(key)
 if(act==='mktCampSignForm'){const [cid,shopIdx,regId]=key.split(':');return mktCampSignForm(cid,+shopIdx,regId)}
 if(act==='mktCampSignDo'){
  const [cid,shopStr,regId]=key.split(':'),shopIdx=+shopStr,c=mktCamp(cid),hint=$('#mkHint')
  const itemId=+$('#mkCItem').value,si=mktFindItem(shopIdx,itemId),price=+$('#mkCPrice').value,stock=+$('#mkCStock').value,limit=+$('#mkCLimit').value
  if(!c||!si)return hint.textContent='商品不存在。'
  const lowest=mktLowest(si),maxPrice=+(lowest*(1-(c.minDiscount||0)/100)).toFixed(2)
  if(!(price>0))return hint.textContent='请填写活动价（>0）。'
  if(!(price<lowest))return hint.textContent='活动价必须低于原价 '+mktP(lowest,shopIdx)+'。'
  if(price>maxPrice)return hint.textContent='活动价需 ≤ '+mktP(maxPrice,shopIdx)+'（原价 '+mktP(lowest,shopIdx)+' 的 '+(100-(c.minDiscount||0))+' 折）。'
  if(!Number.isInteger(stock)||stock<(c.minStock||1))return hint.textContent='活动库存须为 ≥'+(c.minStock||1)+' 的整数。'
  if(stock>mktStock(si))return hint.textContent='活动库存不能超过商品当前总库存 '+mktStock(si)+'。'
  if(!Number.isInteger(limit)||limit<1||limit>(c.maxLimit||10))return hint.textContent='每人限购须为 1–'+(c.maxLimit||10)+' 的整数。'
  let reg=regId?mktRegs().find(x=>x.id===regId):null
  if(!reg){
   // 同活动 × 同店铺 × 同商品已有有效报名（待审核/已通过等）→ 阻止重复提报
   const dup=mktRegs().find(x=>x.campaignId===cid&&x.shopIdx===shopIdx&&x.itemId===itemId)
   if(dup&&!['已撤回','已放弃'].includes(dup.status))return hint.textContent=`该商品已报名此活动（报名 ${dup.id} · ${dup.status}），可在「我的报名」查看；如需改价请先撤回后重新报名。`
   if(dup)reg=dup // 已撤回 / 已放弃 → 复用原报名记录，避免同商品留下多条重复记录
  }
  if(reg){Object.assign(reg,{itemId,price,stock,purchaseLimit:limit,status:'待审核',submittedAt:nowStr(),note:'已修改并重新提交，等待平台审核（CNSC 活动报名 · 自主提报）'})}
  else{reg={id:'RG'+(mktDb().seq.reg++),campaignId:cid,shopIdx,itemId,price,stock,purchaseLimit:limit,status:'待审核',submittedAt:nowStr(),note:'已提交，等待平台审核（CNSC 活动报名 · 自主提报）'};mktRegs().unshift(reg)}
  log(shopIdx,'平台活动报名 · '+c.name+' · '+si.name+'（CNSC 活动报名 · 自主提报，本地模拟）');save();dialog.close();notify('报名已提交：'+reg.id+'（待审核）');return render()
 }
 if(act==='mktCampOffers')return mktCampOffers(key)
 if(act==='mktCampDetail')return mktCampDetail(key)
 if(act==='mktCampQuote'){const [cid,shopIdx,itemId]=key.split(':');return mktCampQuote(cid,+shopIdx,+itemId)}
 if(act==='mktCampQuoteDo'){
  const [cid,shopStr,itemStr]=key.split(':'),shopIdx=+shopStr,itemId=+itemStr,c=mktCamp(cid),hint=$('#mkHint')
  const o=(c?.offers||[]).find(x=>x.shopIdx===shopIdx&&x.itemId===itemId),si=mktFindItem(shopIdx,itemId)
  if(!o||!si)return hint.textContent='该商品不在平台议价清单中。'
  const price=+$('#mkCPrice').value,stock=+$('#mkCStock').value,limit=+$('#mkCLimit').value,lowest=mktLowest(si)
  if(!(price>0))return hint.textContent='请填写报价（>0）。'
  if(!(price<lowest))return hint.textContent='报价必须低于原价 '+mktP(lowest,shopIdx)+'。'
  if(!Number.isInteger(stock)||stock<1)return hint.textContent='活动库存须为 ≥1 的整数。'
  if(stock>mktStock(si))return hint.textContent='活动库存不能超过商品当前总库存 '+mktStock(si)+'。'
  if(!Number.isInteger(limit)||limit<1||limit>10)return hint.textContent='每人限购须为 1–10 的整数。'
  const needFix=price>o.suggestPrice
  const status=needFix?'需改价':'已报价',note=needFix?`报价 ${mktP(price,shopIdx)} 高于平台建议价 ${mktP(o.suggestPrice,shopIdx)}，请调整至 ≤ 建议价后重报`:`已报价 ${mktP(price,shopIdx)}（建议价 ${mktP(o.suggestPrice,shopIdx)}），等待平台审核`
  let reg=mktRegOf(cid,shopIdx,itemId)
  if(reg){Object.assign(reg,{price,stock,purchaseLimit:limit,status,note,submittedAt:nowStr()})}
  else{reg={id:'RG'+(mktDb().seq.reg++),campaignId:cid,shopIdx,itemId,price,stock,purchaseLimit:limit,status,note,submittedAt:nowStr()};mktRegs().unshift(reg)}
  log(shopIdx,'平台活动议价 · '+c.name+' · '+si.name+'（报价 '+mktP(price,shopIdx)+'，本地模拟）');save();dialog.close();notify(needFix?'报价高于建议价，已标记需改价：'+reg.id:'已提交报价：'+reg.id+'（'+status+'）');return render()
 }
 if(act==='mktCampConfirm'){const [cid,shopIdx,itemId]=key.split(':');return mktCampConfirm(cid,+shopIdx,+itemId)}
 if(act==='mktCampConfirmDo'){
  const [cid,shopStr,itemStr,yn]=key.split(':'),shopIdx=+shopStr,itemId=+itemStr,c=mktCamp(cid)
  const o=(c?.offers||[]).find(x=>x.shopIdx===shopIdx&&x.itemId===itemId),si=mktFindItem(shopIdx,itemId);if(!c||!o||!si)return
  const yes=yn==='yes',reg=mktRegOf(cid,shopIdx,itemId)
  const fields=yes?{price:o.confirmPrice,stock:o.confirmStock,purchaseLimit:o.confirmLimit,status:'已确认',note:'已确认参加，平台按锁定价格/库存上线'}:{price:o.confirmPrice,stock:o.confirmStock,purchaseLimit:o.confirmLimit,status:'已放弃',note:'卖家放弃参加'}
  if(reg)Object.assign(reg,fields,{submittedAt:nowStr()})
  else mktRegs().unshift({id:'RG'+(mktDb().seq.reg++),campaignId:cid,shopIdx,itemId,...fields,submittedAt:nowStr()})
  log(shopIdx,'平台活动确认 · '+c.name+' · '+si.name+'（'+(yes?'确认参加':'放弃参加')+'，本地模拟）');save();dialog.close();notify(yes?'已确认参加：'+(reg?reg.id:'新报名已记录'):'已放弃参加');return render()
 }
 if(act==='mktRegDetail')return mktRegDetail(key)
 if(act==='mktRegWithdraw'){
  const r=mktRegs().find(x=>x.id===key);if(!r)return
  if(!['待审核','已报价','需改价','待确认'].includes(r.status))return notify('当前状态（'+r.status+'）不可撤回。')
  return mk2Modal('撤回报名 · '+r.id,`<p>撤回后该报名状态变为「已撤回」，可重新报名（需在报名截止前）。</p><div class="actions">${btn('取消','draftCancel')}<button class="primary" data-act="mktRegWithdrawDo" data-key="${r.id}">确认撤回</button></div>`)
 }
 if(act==='mktRegWithdrawDo'){
  const r=mktRegs().find(x=>x.id===key);if(!r)return
  r.status='已撤回';r.note='卖家已撤回报名';log(r.shopIdx,'撤回平台活动报名 · '+r.id+'（本地模拟）');save();dialog.close();notify('已撤回报名：'+r.id);return render()
 }
 if(act==='mktRegResubmit'){
  const r=mktRegs().find(x=>x.id===key);if(!r)return
  const c=mktCamp(r.campaignId);if(!c)return
  if(c.kind==='自主提报')return mktCampSignForm(c.id,r.shopIdx,r.id)
  if(c.kind==='商品议价')return mktCampQuote(c.id,r.shopIdx,r.itemId)
  return mktCampConfirm(c.id,r.shopIdx,r.itemId)
 }
}