// ================= 广告投放模块 =================
// 对齐 Shopee Open Platform v2.ads.*（Ads API）与卖家中心 Shopee Ads / Marketing Center → Campaigns（平台活动）。
// 基准日 2026-12-16；所有数据为本地演示（db.ads），写操作只改本地状态并记入操作记录，不发起真实请求。
const AD_TABS='广告概览 店铺广告 自建广告 平台活动 效果分析 账户管理 操作记录'
const AD_TYPES={
 item_gmv_max:{label:'全站推广 · 商品广告（Item GMV Max）',short:'商品全站推广',group:'商品广告',api:'v2.ads.create_manual_product_ads',apiNote:'bidding_method=auto；自定义 ROAS 时 roas_target>0，自动出价时 roas_target=0',manage:'v2.ads.edit_manual_product_ads / v2.ads.edit_manual_product_ad_keywords',perf:'v2.ads.get_product_level_campaign_id_list → get_product_level_campaign_setting_info → get_product_campaign_daily_performance',billing:'CPC（按点击计费）',elig:'全部店铺可创建；商品不能同时参加商品全站推广与店铺全站推广'},
 shop_gmv_max:{label:'全站推广 · 店铺广告（Shop GMV Max）',short:'店铺全站推广',group:'商品广告',api:'v2.ads.create_gms_product_campaign',apiNote:'roas_target=0 为自动出价，>0 为自定义 ROAS；每店限 1 个；创建前先 check_create_gms_product_campaign_eligibility',manage:'v2.ads.edit_gms_product_campaign / v2.ads.edit_gms_item_product_campaign / v2.ads.list_gms_user_deleted_item',perf:'v2.ads.get_gms_campaign_performance / v2.ads.get_gms_item_performance',billing:'CPC（按点击计费）',elig:'每店限 1 个；系统自动选品（自动排除已在商品全站推广中的商品），可手动调整商品清单'},
 manual_product:{label:'手动商品广告（关键词 / 关联位）',short:'手动商品广告',group:'商品广告',api:'v2.ads.create_manual_product_ads',apiNote:'bidding_method=manual；仅 Mall / 白名单卖家；单计划仅 1 个商品',manage:'v2.ads.edit_manual_product_ads / v2.ads.edit_manual_product_ad_keywords',perf:'v2.ads.get_product_campaign_daily_performance；选词推荐 v2.ads.get_recommended_keyword_list',billing:'CPC（按点击计费）',elig:'Mall / 白名单卖家；可分别设置搜索位关键词与发现位（关联广告）出价；增强竞价最多 +50%'},
 new_product:{label:'新商品广告',short:'新商品广告',group:'商品广告',api:'—（暂未开放 Open API）',billing:'CPC',elig:'卖家中心 Shopee Ads 创建'},
 shop_ads:{label:'店铺广告',short:'店铺广告',group:'店铺广告',api:'—（仅卖家中心）',billing:'CPC',elig:'Mall / Preferred / 高绩效卖家'},
 live_ads:{label:'直播广告',short:'直播广告',group:'内容广告',api:'—（仅卖家中心 / 直播控制台）',billing:'CPM',elig:'卖家中心创建'},
 brand_ads:{label:'品牌广告 / 展示广告（Brand Max、Banner）',short:'品牌广告',group:'品牌广告',api:'—（仅卖家中心，Mall 申请）',billing:'CPM / 预订',elig:'Mall 卖家；需提前预订并审核素材'},
 meta_ads:{label:'站外广告 · Meta（Facebook / Instagram）',short:'Meta 站外广告',group:'站外广告',api:'—（仅卖家中心）',billing:'CPM，独立广告余额',elig:'需在卖家中心单独开通 Meta 广告账户，站外广告金独立不可与站内互转'},
 google_ads:{label:'站外广告 · Google Shopping',short:'Google 站外广告',group:'站外广告',api:'—（仅卖家中心，部分站点）',billing:'CPM / CPC，独立余额',elig:'SG / MY / TH 等部分站点'}
}
const AD_API_TYPES=['item_gmv_max','shop_gmv_max','manual_product']
const AD_MALL_SHOPS=[0]
const AD_PLACEMENT={search:'搜索位（关键词）',discovery:'发现位（关联广告）',all:'全站流量位（搜索 + 发现）'}
const AD_KW_BANK={
 8801001:[['wireless earbuds','broad',1.0,8,12000],['noise cancelling headphones','exact',1.5,7,5400],['bluetooth earphone','broad',0.75,6,22000],['anc headphones','exact',1.2,7,3100]],
 8801002:[['bluetooth speaker','broad',0.9,7,8800],['portable speaker','broad',0.7,6,6600],['wireless speaker','exact',1.1,7,2900],['mini speaker','broad',0.55,6,4300]],
 8802001:[['wireless earbuds','broad',12,8,12000],['noise cancelling headphones','exact',18,7,5400],['bluetooth earphone','broad',8,6,22000]],
 8803001:[['desk lamp','broad',4.5,7,3100],['reading lamp','exact',5.2,7,1800],['led table lamp','broad',3.8,6,2400]],
 8806001:[['smart watch','broad',0.55,7,4200],['fitness watch','exact',0.65,7,1500],['sport watch','broad',0.45,6,2600]],
 8805001:[['bluetooth keyboard','broad',0.9,7,5600],['foldable keyboard','exact',1.1,7,1300],['wireless keyboard','broad',0.7,6,3800]],
 8809001:[['backpack','broad',4500,7,7800],['laptop backpack','exact',6200,7,2600],['travel backpack','broad',5200,6,3100]]
}
const AD_ACTIVITIES=[
 {id:'ACT1001',kind:'sales_boost',name:'年终大促增量包 · Campaign Sales Boost',tag:'大促',status:'报名中',enrollFrom:'12/13',enrollTo:'12/17',runFrom:'12/18',runTo:'12/24',shops:[0,1,2,3,4],
  brief:'报名后为店铺开启 Auto Top-Up (Sales) 与店铺全站推广（Shop GMV Max），大促期结束按达标情况发放免费广告金。',
  rules:['入口：卖家中心 Marketing Center → Campaigns → Available Campaigns（仅卖家中心，Open API 无报名接口）。','报名时需为每家店铺设置：Auto Top-Up (Sales) 费率（销售额的 1%–10%）、店铺全站推广每日预算、目标 ROAS（0 为自动出价）。','报名确认后不可取消；将覆盖该店铺现有的店铺全站推广设置（日预算 / 目标 ROAS），没有店铺全站推广的店铺会同时创建。','活动结束后可保留设置继续投放；达标奖励以免费广告金形式发放到店铺广告账户（有效期 180 天）。']},
 {id:'ACT1002',kind:'mission',name:'Shopee Ads Mission · 广告消费达标返广告金',tag:'广告任务',status:'进行中',runFrom:'12/01',runTo:'12/31',target:800,reward:80,shops:[0,1,2,3,4],
  brief:'活动期内店铺广告花费累计满 ¥800，可领取 ¥80 免费广告金（按店铺账户统计）。',
  rules:['入口：卖家中心 Shopee Ads → 广告任务 / Ads Mission（Open API 无接口）。','统计口径：活动期内该店铺全部自建广告的广告花费合计（含全站推广、手动商品广告、店铺广告、直播广告、品牌广告、站外广告）。','达标后需手动点击「领取奖励」，广告金发放至该店铺赠送广告金余额，有效期 180 天，不可提现。','每店铺账户限领取 1 次。']},
 {id:'ACT1003',kind:'roas_protection',name:'1:1 免费广告金 · ROAS 保障',tag:'自动生效',status:'自动生效',
  brief:'全站推广自定义 ROAS 计划实际 ROAS 低于目标 80%（开启大促竞价优化或 Rapid Boost 时为 70%）且当周转化 ≥25 单，按周返还 1:1 免费广告金；返款有效期 180 天。',
  rules:['适用范围：全站推广（商品全站推广 / 店铺全站推广）中设置了自定义 ROAS 目标且处于投放中的计划；自动出价计划不参与。','触发条件（按自然周统计）：当周转化 ≥25 单，且实际 ROAS < 目标 ROAS × 80%（开启 Campaign_Surge 大促竞价优化或使用 Rapid Boost 时为 × 70%）。','返款金额 = 当周广告花费 − 当周广告成交额 ÷（目标 ROAS × 80% 或 70%）；以 1:1 免费广告金形式返还至店铺广告账户。','返款自动发放，无需报名；有效期 180 天，不可提现；Open API 不提供返款查询接口，需在卖家中心 Shopee Ads 查看。']},
 {id:'ACT1004',kind:'incentive',name:'旺季广告金激励赛 · 广告花费目标赛',tag:'激励计划',status:'报名中',enrollFrom:'12/10',enrollTo:'12/20',runFrom:'12/10',runTo:'12/31',target:3000,reward:300,shops:[0,2,3,4],
  brief:'活动期店铺广告花费达到 ¥3,000，活动结束返 ¥300 广告金；需先报名，达标后领取。',
  rules:['入口：卖家中心 Marketing Center → Campaigns 激励计划页（Open API 无接口）。','须在报名截止（12/20）前报名；仅统计报名成功后活动期内的广告花费。','达标后在活动页领取，奖励为免费广告金（有效期 180 天），每店铺限 1 次。']},
 {id:'ACT1005',kind:'incentive',name:'旺季直播加投激励计划 · 直播场次广告达标返广告金',tag:'激励计划',status:'报名中',enrollFrom:'12/15',enrollTo:'12/26',runFrom:'12/15',runTo:'12/31',target:1500,reward:150,shops:[0,2,3,5],
  brief:'重点面向有直播场次的店铺：活动期店铺广告花费达到 ¥1,500，活动结束返 ¥150 广告金；需先报名，达标后领取。',
  rules:['入口：卖家中心 Marketing Center → Campaigns 激励计划页（Open API 无接口）。','统计口径：报名成功后、活动期内该店铺全部自建广告的广告花费合计（含直播广告与站内广告），与广告任务一致，按店铺账户统计。','须在报名截止（12/26）前报名；达标后在活动页领取，奖励为免费广告金（有效期 180 天，不可提现），每店铺限 1 次。']}
]
const adDb=()=>{if(!db.ads)db.ads=seedAds();return db.ads}
const adAcc=shopIdx=>adDb().accounts.find(a=>a.shop===shopIdx)||{shop:shopIdx,opened:false,status:'未开通',paid:0,free:0,autoTopUp:false,campaignSurge:false,atuSalesRate:0}
const adInScope=shopIdx=>scoped().some(s=>s.i===shopIdx)
const adCampaigns=()=>adDb().campaigns.filter(c=>adInScope(c.shop))
const adType=t=>AD_TYPES[t]||{label:t,short:t,group:'其他',api:'—',billing:'—',elig:'—'}
const adTypeShort=t=>adType(t).short
const adIsApi=t=>AD_API_TYPES.includes(t)
const adState=st=>status(st,['已暂停','余额不足','学习期'].includes(st))
const adItemName=id=>{const i=db.shopItems.find(x=>x.itemId===id);return i?i.name:'商品 '+id}
const adNow=()=>day(0).replace('/','-')+' '+new Date().toTimeString().slice(0,5)

// —— 确定性日序列：把计划近 30 天 perf 拆成 11/17 – 12/16 的 30 天日数据 ——
// 只在计划投放期 [startAt, endAt] 内分配权重，未开投 / 已结束的日期不产生数据；
// 投放期总权重归一化到 1，因此近 30 天合计仍等于 perf 总量。
const AD_DAYS=30,adDayDate=i=>'2026-'+day(i-29).replace('/','-')
function adWeights(c){
 let seed=0;for(const ch of String(c.id))seed=(seed*31+ch.charCodeAt(0))%97
 const raw=[]
 for(let i=0;i<AD_DAYS;i++){
  const d=adDayDate(i)
  const on=!(c.startAt&&d<c.startAt)&&!(c.endAt&&d>c.endAt)
  raw.push(on?0.78+((i*7+seed*13)%11)/22+(i>=24?0.18:0):0)
 }
 const sum=raw.reduce((a,b)=>a+b,0)
 return sum?raw.map(x=>x/sum):null
}
function adDaily(c){
 const p=c.perf||{impressions:0,clicks:0,spend:0,gmv:0,orders:0},w=adWeights(c)
 if(!w)return Array.from({length:AD_DAYS},(_,i)=>({date:adDayDate(i),spend:0,gmv:0,clicks:0,impressions:0,orders:0}))
 return w.map((x,i)=>({date:adDayDate(i),spend:+(p.spend*x).toFixed(2),gmv:+(p.gmv*x).toFixed(2),clicks:Math.round(p.clicks*x),impressions:Math.round(p.impressions*x),orders:Math.round(p.orders*x)}))
}
const AD_SUM_KEYS=['impressions','clicks','spend','gmv','orders']
function adSum(days){
 const t={impressions:0,clicks:0,spend:0,gmv:0,orders:0}
 days.forEach(d=>{for(const k of AD_SUM_KEYS)t[k]+=d[k]})
 t.spend=+t.spend.toFixed(2);t.gmv=+t.gmv.toFixed(2)
 t.ctr=t.impressions?t.clicks/t.impressions:0
 t.cpc=t.clicks?t.spend/t.clicks:0
 t.roas=t.spend?t.gmv/t.spend:0
 t.acos=t.gmv?t.spend/t.gmv:0
 t.cvr=t.clicks?t.orders/t.clicks:0
 return t
}
// 30 天窗口按日期聚合（含派生指标，供趋势图 / 分时 / 环比使用）
function adDailyAgg(cs){
 const out=Array.from({length:AD_DAYS},()=>({impressions:0,clicks:0,spend:0,gmv:0,orders:0}))
 cs.forEach(c=>adDaily(c).forEach((d,i)=>{for(const k of AD_SUM_KEYS)out[i][k]+=d[k]}))
 return out.map(d=>{
  const spend=+d.spend.toFixed(2),gmv=+d.gmv.toFixed(2)
  return {...d,spend,gmv,ctr:d.impressions?d.clicks/d.impressions:0,cpc:d.clicks?spend/d.clicks:0,roas:spend?gmv/spend:0,acos:gmv?spend/gmv:0,cvr:d.clicks?d.orders/d.clicks:0}
 })
}
function adAgg(cs,days){return adSum(adDailyAgg(cs).slice(-days))}
// 上期汇总：14 天内可用真实前一个窗口；30 天窗口没有更早的日样本，按确定性系数推算（页面标注「演示推算」）
function adPrevAgg(cs,days){
 const daily=adDailyAgg(cs)
 if(days*2<=AD_DAYS)return adSum(daily.slice(-2*days,-days))
 return adSum(daily.slice(-days).map(d=>({impressions:d.impressions*.92,clicks:d.clicks*.90,spend:d.spend*.88,gmv:d.gmv*.86,orders:d.orders*.84})))
}
const adRange=(c,days)=>adAgg([c],days)
const adDayLabels=days=>Array.from({length:days},(_,i)=>{const d=adDayDate(AD_DAYS-days+i);return d.slice(5).replace('-','/')})
// 单价类指标（CPC / 出价）保留两位小数，避免 money() 四舍五入成 ¥0
const adMoney2=v=>(v<0?'−':'')+rates[state.currency][0]+(Math.abs(v)*rates[state.currency][1]).toFixed(2)
// 指标定义（效果分析指标切换 / 趋势图 / KPI 环比共用）
const AD_METRICS={
 gmv:{label:'广告成交额',fmt:money,goodUp:true},
 spend:{label:'广告花费',fmt:money,goodUp:false},
 roas:{label:'ROAS',fmt:v=>v.toFixed(2),goodUp:true},
 acos:{label:'ACOS',fmt:pct,goodUp:false},
 orders:{label:'广告订单',fmt:number,goodUp:true},
 clicks:{label:'点击',fmt:number,goodUp:true},
 impressions:{label:'曝光',fmt:number,goodUp:true},
 ctr:{label:'CTR',fmt:pct,goodUp:true},
 cpc:{label:'CPC',fmt:adMoney2,goodUp:false},
 cvr:{label:'点击→订单转化率',fmt:pct,goodUp:true}
}
function adMetricSeries(cs,days,metric){
 const daily=adDailyAgg(cs),M=AD_METRICS[metric]||AD_METRICS.gmv
 const now=daily.slice(-days).map(d=>d[metric]||0)
 let prev
 if(days*2<=AD_DAYS)prev=daily.slice(-2*days,-days).map(d=>d[metric]||0)
 else{const cur=adSum(daily.slice(-days)),p=adPrevAgg(cs,days),k=(p[metric]||0)/(cur[metric]||1)||0.9;prev=now.map(v=>v*k)}
 return {now,prev}
}
function adPromoText(c){
 if(c.type==='shop_gmv_max')return c.productMode==='manual'&&(c.items||[]).length?c.items.map(adItemName).join('、'):'系统自动选品'
 if((c.items||[]).length)return c.items.map(adItemName).join('、')
 return c.type==='shop_ads'?'全店':'—'
}
function adBidText(c){
 if(c.bidding==='manual')return c.keywords&&c.keywords.length?`手动出价 · ${c.keywords.length} 个关键词`:'手动出价'
 if(c.bidding==='custom_roas')return`自定义 ROAS ${c.roasTarget}`
 if(c.bidding==='auto_roas')return c.type==='manual_product'?'手动出价':'自动出价（roas_target=0）'
 return'CPM'
}
const adRoasRec=(shopIdx,itemId)=>+(3.8+((shopIdx*7+itemId)%6)/10).toFixed(1)
const adBudgetRec=(shopIdx,itemId)=>Math.round(40+((itemId||shopIdx)%5)*15)
const adBusyItem=(shopIdx,itemId,excludeId)=>{
 const cs=adDb().campaigns.filter(c=>c.shop===shopIdx&&c.status!=='已结束'&&c.id!==excludeId)
 const sg=cs.find(c=>c.type==='shop_gmv_max')
 if(sg&&!(sg.productMode==='manual'&&!(sg.items||[]).includes(itemId)))return '已在店铺全站推广 '+sg.id
 const it=cs.find(c=>c.type==='item_gmv_max'&&(c.items||[]).includes(itemId))
 return it?'已在商品全站推广 '+it.id:''
}
function adKwRecs(shopIdx,itemId){return AD_KW_BANK[itemId]||[[adItemName(itemId).slice(0,20)+' keyword','broad',0.8,6,2000]]}
function adGmsEligibility(shop){
 const ex=adDb().campaigns.find(c=>c.shop===shop&&c.type==='shop_gmv_max'&&c.status!=='已结束')
 if(ex)return{ok:false,reason:`已有店铺全站推广 ${ex.id}（每店限 1 个）`}
 if(!adAcc(shop).opened)return{ok:false,reason:'广告账户未开通'}
 return{ok:true,reason:''}
}
function adDefaultName(type,shopIdx,itemId){
 const items=db.shopItems.filter(i=>i.shopIdx===shopIdx&&i.status==='在售')
 if(type==='shop_gmv_max')return stores[shopIdx].name+' · 店铺全站推广'
 const nm=(itemId&&items.find(i=>i.itemId===itemId)?.name)||(items.length?items[0].name:'商品')
 return type==='item_gmv_max'?nm+' · 全站推广':nm+' · 手动关键词广告'
}

// —— 平台活动：ROAS 保障 / 报名状态计算 ——
function adProtection(){
 const list=[]
 adCampaigns().filter(c=>(c.type==='item_gmv_max'||c.type==='shop_gmv_max')&&c.bidding==='custom_roas'&&c.roasTarget>0&&c.status!=='已暂停'&&c.status!=='已结束').forEach(c=>{
  const r=adRange(c,7),ac=adAcc(c.shop)
  const rate=ac.campaignSurge?0.7:0.8,threshold=+(c.roasTarget*rate).toFixed(2)
  const roas=r.spend?r.gmv/r.spend:0
  const ok=r.spend>0&&r.orders>=25&&roas<threshold
  list.push({c,spend:r.spend,gmv:r.gmv,orders:r.orders,roas,threshold,rate,ok,rebate:ok?+Math.max(0,r.spend-r.gmv/threshold).toFixed(2):0})
 })
 const rebate7=+list.reduce((n,x)=>n+x.rebate,0).toFixed(2)
 return{list,rebate7,total:+(rebate7*2).toFixed(2)}
}
function adSpendFrom(shop,fromMD){
 // fromMD 为 'MM/DD'（活动起止日按基准年 2026 记录），与日序列 date('YYYY-MM-DD') 的月日部分比较
 let sum=0
 adDb().campaigns.filter(c=>c.shop===shop).forEach(c=>adDaily(c).forEach(d=>{if(d.date.slice(5).replace('-','/')>=fromMD)sum+=d.spend}))
 return +sum.toFixed(2)
}
function adEnrollStatus(act,en){
 if(en.status==='已领取')return'已领取'
 if(act.kind==='mission'||act.kind==='incentive')return adSpendFrom(en.shop,act.runFrom)>=act.target?'可领取':(act.kind==='incentive'?'已报名':'进行中')
 return en.status||'已报名'
}
function adActivityFeed(){
 const out=[]
 AD_ACTIVITIES.forEach(act=>{
  if(act.kind==='roas_protection')return
  const open=act.shops.filter(i=>adInScope(i)&&!adDb().enrollments.some(e=>e.actId===act.id&&e.shop===i))
  const claim=adDb().enrollments.filter(e=>e.actId===act.id&&adInScope(e.shop)&&adEnrollStatus(act,e)==='可领取')
  if(!open.length&&!claim.length)return
  const parts=[]
  if(claim.length)parts.push(claim.length+' 家已达标可领取 '+money(act.reward)+' 免费广告金（'+claim.map(e=>stores[e.shop].name).join('、')+'）')
  if(open.length)parts.push(open.length+' 家店铺可报名')
  out.push({id:act.id,tag:act.tag,todo:`「${act.name}」${parts.join('；')}`,claim:claim.length})
 })
 return out
}

// ================= 图表组件（内联 SVG，无外部依赖） =================
const AD_COLORS=['#6454ea','#3182d6','#e9853c','#10987a','#d54b59','#8b76e8','#5ba8e8','#f0a35e']
const adNiceMax=v=>{if(!(v>0))return 1;const p=Math.pow(10,Math.floor(Math.log10(v))),n=v/p;return (n<=1?1:n<=2?2:n<=2.5?2.5:n<=5?5:10)*p}
function adChart(o){
 // 同一张图内柱状（type:'bar'）+ 折线（type:'line'）、左右双轴、上期虚线；悬停显示十字准线 + 浮层（数据由 data-adc 传给全局监听）
 const S=o.series,W=o.w||780,H=o.height||264,hasR=S.some(s=>s.axis==='right'),L=o.w?52:64,R=hasR?60:22,T=14,B=30
 const n=o.labels.length,iw=W-L-R,ih=H-T-B
 const axes={left:{max:0,fmt:o.yFmt||number},right:{max:0,fmt:o.y2Fmt||number}}
 S.forEach(s=>{const k=s.axis==='right'?'right':'left';const m=Math.max(0,...s.values.filter(v=>isFinite(v)));if(m>axes[k].max)axes[k].max=m;if(s.fmt&&!o[('y'+k[0]+'Fmt')])axes[k].fmt=s.fmt})
 for(const k in axes)axes[k].max=adNiceMax(axes[k].max*1.1)
 const x=i=>L+iw*(i+.5)/n,y=(v,ax)=>T+ih-ih*Math.min(1,Math.max(0,v/(axes[ax].max||1)))
 const grid=[0,1,2,3,4].map(t=>{const ay=T+ih-ih*t/4,lv=axes.left.max*t/4,rv=axes.right.max*t/4
  return `<path d="M${L} ${ay.toFixed(1)}H${L+iw}" stroke="#e9ebf3" stroke-dasharray="4 4"/><text x="${L-8}" y="${(ay+4).toFixed(1)}" text-anchor="end">${axes.left.fmt(lv)}</text>${hasR?`<text x="${L+iw+8}" y="${(ay+4).toFixed(1)}" text-anchor="start">${axes.right.fmt(rv)}</text>`:''}`}).join('')
 let marks='',defs=''
 const bw=Math.max(3,Math.min(24,iw/n*.56))
 S.filter(s=>s.type==='bar').forEach(s=>{
  const ax=s.axis==='right'?'right':'left'
  s.values.forEach((v,i)=>{const by=y(v,ax),bh=T+ih-by
   marks+=`<rect class="adBar" x="${(x(i)-bw/2).toFixed(1)}" y="${by.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(0,bh).toFixed(1)}" rx="3" fill="${s.color}"/>`})
 })
 S.filter(s=>s.type!=='bar').forEach((s,si)=>{
  const ax=s.axis==='right'?'right':'left',pts=s.values.map((v,i)=>[x(i),y(v,ax)])
  const d=pts.map((p,i)=>{if(!i)return'M'+p[0].toFixed(1)+' '+p[1].toFixed(1);const m=((pts[i-1][0]+p[0])/2).toFixed(1);return'C'+m+' '+pts[i-1][1].toFixed(1)+' '+m+' '+p[1].toFixed(1)+' '+p[0].toFixed(1)+' '+p[1].toFixed(1)}).join(' ')
  if(s.area){const gid=(o.gid||'adg')+si;defs+=`<linearGradient id="${gid}" x2="0" y2="1"><stop stop-color="${s.color}" stop-opacity=".22"/><stop offset="1" stop-color="${s.color}" stop-opacity="0"/></linearGradient>`
   marks+=`<path d="${d}L${pts[pts.length-1][0].toFixed(1)} ${T+ih}L${pts[0][0].toFixed(1)} ${T+ih}Z" fill="url(#${gid})"/>`}
  marks+=`<path d="${d}" fill="none" stroke="${s.color}" stroke-width="${s.dash?1.8:2.4}" ${s.dash?'stroke-dasharray="5 5"':''} stroke-linecap="round"/>`
  if(!s.dash)marks+=pts.map((p,i)=>`<circle class="adPt" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="2.6" fill="#fff" stroke="${s.color}" stroke-width="1.8"/>`).join('')
 })
 const step=Math.ceil(n/8)
 const xl=o.labels.map((lb,i)=>(i%step===0||i===n-1)?`<text x="${x(i).toFixed(1)}" y="${H-8}" text-anchor="middle">${lb}</text>`:'').join('')
 const hov=`<g class="adHovG" aria-hidden="true"><line class="adHovLine" x1="0" y1="${T}" x2="0" y2="${T+ih}"/>${S.map((s,si)=>`<circle class="adHovDot" data-si="${si}" r="5" fill="${s.color}" stroke="#fff" stroke-width="2.5"/>`).join('')}</g>`
 const zone=`<rect class="adHovZone" x="${L}" y="${T}" width="${iw}" height="${ih}" fill="transparent"/>`
 const pts=[]
 for(let i=0;i<n;i++)pts.push({x:+x(i).toFixed(1),ys:S.map(s=>+y(s.values[i],s.axis==='right'?'right':'left').toFixed(1))})
 const data={W,L,T,iw,n,labels:o.labels,pts,ser:S.map((s,si)=>({name:s.name,color:s.color,bar:s.type==='bar',texts:s.values.map(v=>(s.fmt||axes[s.axis==='right'?'right':'left'].fmt)(v))}))}
 const legend=`<div class="adLegend">${S.map(s=>`<span><i style="${s.dash?'background:none;border-top:2px dashed '+s.color:'background:'+s.color}"></i>${esc(s.name)}</span>`).join('')}<em class="adLegendHint">悬停查看每日明细</em></div>`
 return `<div class="adChartWrap" data-adc="${esc(JSON.stringify(data))}">${legend}<svg class="adChart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.aria||'图表')}">${defs?`<defs>${defs}</defs>`:''}${grid}${marks}${hov}${zone}${xl}</svg></div>`
}
function adHBar(items,fmt,limit=10){
 const list=items.filter(x=>x.value>1e-9).sort((a,b)=>b.value-a.value).slice(0,limit)
 if(!list.length)return empty('当前维度暂无可比较的数据')
 const max=Math.max(...list.map(x=>x.value))
 return `<div class="adHBar">${list.map((x,i)=>`<div class="adHBarRow" data-adtip="<b>${esc(x.plain||'')}</b><div class='adTipRow'><span>数值</span><em>${esc(fmt(x.value))}</em></div><div class='adTipRow'><span>占最高项</span><em>${pct(max?x.value/max:0)}</em></div>"><span class="adHBarLb"><em class="adHBarRank">${i+1}</em><span>${x.label}</span></span><div><i style="width:${Math.max(2,100*x.value/max).toFixed(1)}%;background:${x.color||AD_COLORS[i%AD_COLORS.length]}"></i></div><b>${fmt(x.value)}</b></div>`).join('')}</div>`
}
function adDonut(items,centerVal,centerSub){
 const list=items.filter(x=>x.value>0),total=list.reduce((n,x)=>n+x.value,0)||1,r=52,C=2*Math.PI*r
 let acc=0
 const arcs=list.map((x,i)=>{const frac=x.value/total,len=Math.max(0,frac*C-(list.length>1?2:0)),col=x.color||AD_COLORS[i%AD_COLORS.length]
  const seg=`<circle class="adDonutSeg" data-i="${i}" cx="80" cy="80" r="${r}" fill="none" stroke="${col}" stroke-width="20" stroke-dasharray="${len.toFixed(2)} ${(C-len).toFixed(2)}" stroke-dashoffset="${(-acc*C).toFixed(2)}" transform="rotate(-90 80 80)" data-name="${esc(x.name)}" data-pct="${pct(frac)}" data-val="${esc(money(x.value))}"></circle>`
  acc+=frac;return seg}).join('')
 return `<div class="adDonutBox" data-addonut data-v="${esc(centerVal)}" data-s="${esc(centerSub||'')}"><svg viewBox="0 0 160 160" class="adDonutSvg" role="img" aria-label="占比">${arcs}<text x="80" y="78" text-anchor="middle" class="adDonutV">${centerVal}</text><text x="80" y="96" text-anchor="middle" class="adDonutS">${centerSub||''}</text></svg><div class="adDonutLeg">${list.map((x,i)=>`<div data-dleg="${i}"><i style="background:${x.color||AD_COLORS[i%AD_COLORS.length]}"></i><span>${esc(x.name)}</span><b>${pct(x.value/total)}</b><small>${money(x.value)}</small></div>`).join('')}</div></div>`
}
function adFunnel(a){
 const stages=[{name:'曝光',v:a.impressions,fmt:number,color:'#6454ea',tip:'广告被展示的次数'},{name:'点击',v:a.clicks,fmt:number,color:'#3182d6',rate:a.impressions?a.clicks/a.impressions:0,rateName:'CTR',tip:'点击 ÷ 曝光'},{name:'广告订单',v:a.orders,fmt:number,color:'#10987a',rate:a.clicks?a.orders/a.clicks:0,rateName:'点击→订单 CVR',tip:'广告订单 ÷ 点击'}]
 const max=Math.max(a.impressions,1)
 return `<div class="adFunnel">${stages.map((s,i)=>`<div class="adFnRow" data-adtip="<b>${s.name}</b><div class='adTipRow'><span>数量</span><em>${esc(s.fmt(s.v))}</em></div><div class='adTipRow'><span>口径</span><em>${esc(s.tip)}</em></div>">${i?`<small class="adFnRate">${s.rateName} ${pct(s.rate)}</small>`:'<small class="adFnRate">漏斗起点</small>'}<div class="adFnMain"><div class="adFnTop"><span class="adFnName">${s.name}</span><b>${s.fmt(s.v)}</b></div><div class="adFnBarWrap"><i style="width:${Math.max(3,100*s.v/max).toFixed(1)}%;background:linear-gradient(90deg,${s.color},${s.color}bb)"></i></div></div></div>`).join('')}<p class="hintTxt">曝光 → 点击 → 广告订单；CTR = 点击 ÷ 曝光，CVR = 广告订单 ÷ 点击。悬停看口径，漏斗越往下收窄越快，说明该环节流失越高。</p></div>`
}
function adHourChart(cs){
 const last=adDailyAgg(cs)[AD_DAYS-1]
 const hw=[2,1.2,0.8,0.6,0.6,0.9,1.4,2.2,3,3.4,3.8,4.2,4.6,4.0,3.4,3.2,3.4,3.6,4.0,4.8,5.2,4.6,3.6,2.6],sum=hw.reduce((a,b)=>a+b,0)
 const m=['spend','clicks','gmv'].includes(state.adHour)?state.adHour:'spend',M=AD_METRICS[m]
 const vals=hw.map(w=>last[m]*w/sum),mx=Math.max(...vals,1e-9),peak=hw.indexOf(Math.max(...hw))
 const bars=vals.map((v,h)=>`<div class="adH${h===peak?' peak':''}" data-adtip="<b>${String(h).padStart(2,'0')}:00–${String(h+1).padStart(2,'0')}:00</b><div class='adTipRow'><span>${M.label}</span><em>${esc(M.fmt(v))}</em></div><div class='adTipRow'><span>占全天</span><em>${pct(last[m]?v/last[m]:0)}</em></div>"><i style="height:${Math.max(2,Math.round(100*v/mx))}%"></i><small>${h%3===0?h:''}</small></div>`).join('')
 return `<div class="adHourHead"><div class="adHourLegend"><span><i style="background:#c7c1fb"></i>各时段</span><span><i style="background:var(--accent)"></i>高峰 ${peak}:00</span></div><select data-adf="adHour" aria-label="分时指标">${[['spend','广告花费'],['clicks','点击'],['gmv','广告成交额']].map(([k,l])=>`<option value="${k}" ${m===k?'selected':''}>${l}</option>`).join('')}</select></div><div class="adHours" aria-label="分时表现">${bars}</div><p class="hintTxt">基准日 12/16（单日）· v2.ads.get_all_cpc_ads_hourly_performance · 高峰 <b>${peak}:00–${peak + 1}:00</b>（${M.label} ${M.fmt(vals[peak])}，占全天 ${pct(vals[peak]/(last[m]||1))}）；建议在高峰前 1 小时确认日预算与广告余额充足。</p>`
}
// 环比文案：goodUp=true 越高越好
function adCompare(cur,prev,goodUp=true){
 if(!(prev>0))return '<small class="hintTxt">上期无数据</small>'
 const d=(cur-prev)/prev,txt=(d>=0?'↑ ':'↓ ')+Math.abs(d*100).toFixed(1)+'%',good=(d>=0)===goodUp
 return `<small>较上期 <em class="${good?'':'negative'}">${txt}</em></small>`
}
const adStat=(label,val,foot,title)=>`<div class="adKpi"${title?` title="${esc(title)}"`:''}><small>${label}</small><strong>${val}</strong>${foot||''}</div>`
const adStatRow=(items,cls='')=>`<div class="adStats${cls?' '+cls:''}">${items.map(([k,v,f])=>adStat(k,v,f)).join('')}</div>`
// 带说明的按钮：title 悬停提示「这个按钮做什么」，屏幕阅读器同步读取
const AD_BTN_CLS={primary:'adBtn adBtnPri',text:'adBtn adBtnGhost',soft:'adBtn adBtnSoft',danger:'adBtn adBtnDanger',warn:'adBtn adBtnWarn',ok:'adBtn adBtnOk'}
const adBtn=(label,act,key='',cls='text',tip='')=>`<button class="${AD_BTN_CLS[cls]||cls}" data-act="${act}" data-key="${key}"${tip?` title="${esc(tip)}" aria-label="${esc(label)}：${esc(tip)}"`:''}>${label}</button>`
// —— 分页：每页条数由用户选择（10 / 20 / 50，记忆在 localStorage），每个列表独立页码（state.adPg[key]） ——
const AD_PAGE_SIZES=[10,20,50]
try{const ps=+localStorage.getItem('tengo.adPageSize');if(AD_PAGE_SIZES.includes(ps))state.adPageSize=ps}catch(_){}
const adPageSize=()=>AD_PAGE_SIZES.includes(+state.adPageSize)?+state.adPageSize:10
// 诊断与待办类列表：默认每页 5 条，可选 10 / 20，与其他列表的每页条数互不影响
const AD_INS_KEYS=['ovIns','shopIns'],AD_INS_SIZES=[5,10,20]
const adSizesFor=key=>AD_INS_KEYS.includes(key)?AD_INS_SIZES:AD_PAGE_SIZES
function adPageSizeFor(key){
 if(AD_INS_KEYS.includes(key)){const v=+(state.adPgSz&&state.adPgSz[key])||5;return AD_INS_SIZES.includes(v)?v:5}
 return adPageSize()
}
function adPageOf(key,total){
 const ps=adPageSizeFor(key),pages=Math.max(1,Math.ceil(total/ps))
 if(!state.adPg||typeof state.adPg!=='object')state.adPg={}
 const pg=Math.min(pages,Math.max(1,+state.adPg[key]||1))
 state.adPg[key]=pg
 return {ps,pg,pages,from:total?(pg-1)*ps+1:0,to:Math.min(total,pg*ps)}
}
// 取当前页数据并把页码夹回合法范围（筛选后总数变少不会停在空页）
function adSlice(list,key){const p=adPageOf(key,list.length);return {...p,total:list.length,rows:list.slice((p.pg-1)*p.ps,p.pg*p.ps)}}
function adPager(total,key,unit='条'){
 if(!total)return''
 const p=adPageOf(key,total)
 const nums=[]
 for(let i=1;i<=p.pages;i++){if(p.pages>7&&i>2&&i<p.pages-1&&Math.abs(i-p.pg)>1){if(nums[nums.length-1]!=='…')nums.push('…');continue}nums.push(i)}
 const pageBtn=(label,n,title,on,dis)=>`<button class="adPgBtn${on?' on':''}"${dis?' disabled':''} data-act="adPage" data-key="${key}:${n}" title="${esc(title)}" aria-label="${esc(title)}">${label}</button>`
 return `<div class="adPager" role="navigation" aria-label="分页">
  <span class="adPgInfo">共 <b>${total}</b> ${unit} · 第 <b>${p.from}–${p.to}</b> ${unit}</span>
  <div class="adPgNums">${pageBtn('‹',p.pg-1,'上一页',false,p.pg<=1)}${nums.map(n=>n==='…'?'<span class="adPgDots">…</span>':pageBtn(n,n,'第 '+n+' 页',n===p.pg,false)).join('')}${pageBtn('›',p.pg+1,'下一页',false,p.pg>=p.pages)}</div>
  <div class="adPgSize"><span>每页</span>${adSizesFor(key).map(n=>`<button class="adPgSz${n===p.ps?' on':''}" data-act="adPageSize" data-key="${AD_INS_KEYS.includes(key)?key+'#':''}${n}" aria-pressed="${n===p.ps}" title="${AD_INS_KEYS.includes(key)?'诊断建议每页显示 '+n+' 条':'每页显示 '+n+' '+unit+'（所有广告列表同步）'}">${n}</button>`).join('')}<span>${unit}</span></div>
 </div>`
}
// —— 表格表头排序（概览的「按广告类型 / 按店铺」）：点表头按该列升 / 降序，state.adSort = '表:列:方向' ——
function adSortState(key){const [k,by,dir]=String(state.adSort||'').split(':');return k===key&&by?{by,dir:dir==='asc'?'asc':'desc'}:null}
function adSortApply(arr,key,getters){
 const st=adSortState(key);if(!st||!getters[st.by])return arr
 const g=getters[st.by],mul=st.dir==='asc'?1:-1
 return [...arr].sort((a,b)=>{const x=g(a),y=g(b);return (typeof x==='string'?x.localeCompare(y,'zh'):(x||0)-(y||0))*mul})
}
const adSortTh=(key,label,by)=>{
 const st=adSortState(key),on=!!st&&st.by===by
 return `<button class="adThSort${on?' on':''}" data-act="adSort" data-key="${key}:${by}" title="按「${label}」排序（再点一次切换升序 / 降序）" aria-label="按${label}排序">${label}<i>${on?(st.dir==='asc'?'↑':'↓'):'↕'}</i></button>`
}

// 折叠式口径说明（默认收起，只占一行，不再把接口文案摊在页面顶部）
const adCal=html=>`<details class="adCal"><summary title="展开查看本页数据口径与对应的 Shopee Open Platform 接口"><i>i</i>数据口径与接口</summary><div class="adCalBody">${html}</div></details>`
// 商品选择卡片（新建 / 编辑表单共用）：显示售价（站点币种）、库存、在售状态与不可选原因
function adItemCards(shopIdx,selected=[],field='adItem',multi=true,excludeId=''){
 const shop=stores[shopIdx],cur=siteCurrency[shop.code]
 return db.shopItems.filter(i=>i.shopIdx===shopIdx).map(i=>{
  const busy=adBusyItem(shopIdx,i.itemId,excludeId),on=selected.includes(i.itemId),off=busy||i.status!=='在售'
  const stock=(i.models||[]).reduce((n,m)=>n+(m.stock||0),0),price=(i.models||[])[0]?.price
  const why=busy||(i.status!=='在售'?'商品已下架，不可推广':'')
  return `<label class="adPickCard${on?' on':''}${off?' off':''}" title="${esc(why||i.name)}"><input type="${multi?'checkbox':'radio'}"${multi?'':' name="'+field+'Sel"'} class="${field}" value="${i.itemId}" ${on?'checked':''} ${off?'disabled':''}>
   <span class="adPickTop"><b>${esc(i.name)}</b><small>${i.itemId} · ${cur} ${price!=null?fmtCur(price,cur):'—'} · 库存 ${stock} · ${esc((i.categoryName||'').split(' / ').slice(-1)[0])}</small><span class="adPickState">${status(i.status,i.status!=='在售')}${why?`<em class="adPickWhy">${esc(why)}</em>`:''}</span></span></label>`
 }).join('')
}

// ================= 诊断与优化建议 =================
function adInsights(onlyShop){
 const days=state.days,cs=adCampaigns().filter(c=>onlyShop==null||c.shop===onlyShop),out=[]
 const add=(lv,obj,issue,advice,btnHtml)=>out.push({lv,obj,issue,advice,btnHtml})
 const totalSpend=adAgg(cs,days).spend
 scoped().forEach(s=>{
  if(onlyShop!=null&&s.i!==onlyShop)return
  const ac=adAcc(s.i)
  if(!ac.opened)return
  if(ac.status==='余额不足')add('高',storeLabel(s),`广告余额仅 ${money(ac.paid+ac.free)}，投放已受限`,'充值后恢复投放；余额不足时系统会暂停扣费',adBtn('去充值','adTopUp',s.i,'text','打开充值弹窗：给该店铺广告钱包充值（仅卖家中心，本地模拟）'))
  const r=report([s]).now
  if(r.sales&&r.ads/r.sales>.12)add('高',storeLabel(s),`广告费率 TACOS ${pct(r.ads/r.sales)}（高于 12% 预警线）`,'复核低 ROAS 计划与毛利，压缩无效花费',adBtn('看店铺计划','adShopGo',s.i,'text','进入该店铺的广告详情页，查看计划与效果'))
 })
 cs.forEach(c=>{
  const x=adRange(c,days),roasTxt=x.roas.toFixed(2)
  if((c.status==='投放中'||c.status==='学习期')&&c.bidding==='custom_roas'&&c.roasTarget>0&&x.spend>0&&x.roas<c.roasTarget*.8){
   add('高',`<b>${esc(c.name)}</b><div class="hintTxt">${c.id} · ${adTypeShort(c.type)}</div>`,`近 ${days} 天 ROAS ${roasTxt}，低于目标 ${c.roasTarget} 的 80%`,`考虑下调目标 ROS、优化商品/素材；符合周条件时可获 ROAS 保障返款`,adBtn('去优化','adOptimize',c.id,'text','打开优化弹窗：一键调整预算 / 目标 ROAS / 状态'))
  }
  if(c.status==='投放中'&&c.dailyBudget>0&&x.impressions>0){
   const avg=x.spend/days
   if(avg>=c.dailyBudget*.95)add('中',`<b>${esc(c.name)}</b><div class="hintTxt">${c.id}</div>`,`日均花费 ${money(avg)} 已接近日预算 ${money(c.dailyBudget)}，计划受预算限制`,'确认 ROAS 达标后再追加预算，或把预算集中到高转化时段',adBtn('优化预算','adOptimize',c.id,'text','打开优化弹窗：按建议追加或收缩日预算'))
  }
  if(c.status==='投放中'&&totalSpend>0&&x.spend/totalSpend>=.12&&x.roas<2.5&&x.spend>0){
   add('中',`<b>${esc(c.name)}</b><div class="hintTxt">${c.id}</div>`,`花费占比 ${pct(x.spend/totalSpend)}，但 ROAS 仅 ${roasTxt}`,'建议下调预算或暂停，把预算让给 ROAS 更高的计划',adBtn('去优化','adOptimize',c.id,'text','打开优化弹窗：下调预算 / 暂停计划'))
  }
  if((c.status==='投放中'||c.status==='学习期')&&x.impressions>=20000&&x.ctr<.012){
   add('中',`<b>${esc(c.name)}</b><div class="hintTxt">${c.id}</div>`,`CTR ${pct(x.ctr)} 偏低（曝光 ${number(x.impressions)}）`,'优化主图 / 标题 / 价格锚点，或更换更精准的关键词与人群',adBtn('改关键词/设置','adEdit',c.id,'text','打开修改弹窗：调整关键词出价、广告位、预算等'))
  }
  if(c.status==='投放中'&&x.spend===0&&x.impressions===0)add('中',`<b>${esc(c.name)}</b><div class="hintTxt">${c.id}</div>`,'投放中但近周期无曝光、无花费','检查商品库存 / 审核状态 / 出价与日预算是否生效',adBtn('去优化','adOptimize',c.id,'text','打开优化弹窗：检查出价与预算并调整'))
  if(c.status==='学习期')add('低',`<b>${esc(c.name)}</b><div class="hintTxt">${c.id}</div>`,'处于学习期','7 天内避免频繁调整出价与预算，让系统完成冷启动',adBtn('看详情','adDetail',c.id,'text','查看计划字段与近周期效果'))
  if(c.type==='manual_product'&&(c.keywords||[]).length){
   const low=c.keywords.filter(k=>k.active&&k.bid<k.suggest*.9)
   if(low.length)add('低',`<b>${esc(c.name)}</b><div class="hintTxt">${c.id}</div>`,`${low.length} 个投放在投关键词出价低于建议价 10% 以上（${low.slice(0,2).map(k=>esc(k.kw)).join('、')}…）`,'出价过低可能拿不到曝光，建议调到建议出价附近观察 CTR / ROAS',adBtn('改关键词','adEdit',c.id,'text','打开修改弹窗：调整关键词出价 / 匹配方式 / 启停'))
  }
  if(c.status==='已暂停'&&c.note)add('低',`<b>${esc(c.name)}</b><div class="hintTxt">${c.id}</div>`,`已暂停：${esc(c.note)}`,'处理后可在计划详情中恢复投放',adBtn('看详情','adDetail',c.id,'text','查看计划详情；余额充足后可恢复投放'))
 })
 const prot=adProtection()
 if(prot.rebate7>0&&onlyShop==null)add('低','ROAS 保障',`本周预计返还 1:1 免费广告金 ${money(prot.rebate7)}（${prot.list.filter(x=>x.rebate>0).map(x=>x.c.id).join('、')}）`,'自动发放，无需报名；可在「平台活动」查看明细',adBtn('查看明细','adRoaDetail','','text','打开 ROAS 保障明细弹窗'))
 if(onlyShop==null)adActivityFeed().forEach(x=>add('中','平台活动',esc(x.todo),'前往平台活动查看并处理',adBtn('去平台活动','adTab','平台活动','text','切换到「平台活动」Tab')))
 const order={'高':0,'中':1,'低':2}
 return out.sort((a,b)=>order[a.lv]-order[b.lv])
}

// ================= 页面入口 =================
function adsPage(){
 const tabs=AD_TABS.split(' ')
 const tab=tabs.includes(state.tab)?state.tab:'广告概览'
 const pend=adActivityFeed().reduce((n,x)=>n+(x.claim||0),0)
 const counts={'自建广告':adCampaigns().length,'平台活动':pend||''}
 const tabbar=`<div class="adTabs" role="tablist" aria-label="广告投放子页">${tabs.map(t=>`<button class="adTab${t===tab?' on':''}" role="tab" aria-selected="${t===tab}" data-act="adTab" data-key="${t}" title="切换到「${t}」">${t}${counts[t]?`<em>${counts[t]}</em>`:''}</button>`).join('')}</div>`
 const daySeg=`<div class="segment adDays">${[7,14,30].map(i=>`<button data-days="${i}" class="${i===state.days?'active':''}" title="统计周期改为近 ${i} 天（全站同步）">近 ${i} 天</button>`).join('')}</div>`
 const ss=scoped()
 const scopeTxt=state.shop?('店铺：'+esc(state.shop)):('全部 '+ss.length+' 家店铺')
 const meta=`<div class="adMeta"><span title="统计周期（与顶部时间筛选同步，也可在右侧切换）">${period()}</span><i>·</i><span title="当前店铺范围：默认全部店铺；用顶部「店铺」下拉或店铺广告页的店铺页签筛选（两者同一状态）">${scopeTxt}</span><i>·</i><span>演示数据</span></div>`
 const header=`<div class="adTop">
  <div class="adTopMain"><div class="adTopTitle"><h1>广告投放</h1>${meta}</div><div class="adTopTools">${adBtn('接口与规则','adApi','','text','查看 v2.ads.* 接口清单、广告类型支持矩阵与接入规则')}${adBtn('＋ 新建广告','adNew','','primary','新建广告：选择类型 → 选择店铺 → 填写表单并创建')}</div></div>
  <div class="adTopBar">${tabbar}<div class="adTopRight" title="统计周期：近 7 / 14 / 30 天（全站同步）">${daySeg}</div></div>
  ${tab==='店铺广告'?'':adScopeBar(tab==='自建广告'?adStrategyBarBtns():'')}
 </div>`
 const body={广告概览:adOverview,店铺广告:adShopTab,自建广告:adCampaignsTab,平台活动:adActivitiesTab,效果分析:adEffectTab,账户管理:adAccountsTab,操作记录:adLogTab}[tab]()
 return `<div class="adWrap">${header}${body}</div>`
}

// 数据范围条：页内可见的店铺筛选（与顶部筛选栏「主体 / 市场 / 店铺」共用同一状态）
function adScopeBar(slot){
 const ss=scoped()
 const locked=!!(state.owner||state.market)
 const sel=ss.some(s=>s.name===state.shop)?state.shop:(state.shop?'': '')
 const opts=`<option value=""${!state.shop?' selected':''}>全部店铺（${ss.length} 家）</option>`+ss.map(s=>{const bad=adAcc(s.i).status==='余额不足'
  return `<option value="${esc(s.name)}"${state.shop===s.name?' selected':''}>${esc(s.name)} · ${s.code}${bad?' · 余额不足':''}</option>`}).join('')
 const extra=(state.owner||state.market)?`<span class="adScopeTag">主体：${esc(state.owner||'全部')} · 市场：${esc(state.market||'全部')}</span><button class="adScopeReset" data-act="adScopeReset" title="清空主体 / 市场 / 店铺筛选，回到全部店铺">清空范围</button>`:''
 return `<div class="adScope" role="group" aria-label="广告数据范围 · 店铺筛选">
  <span class="adScopeLb" title="与页面最顶部筛选栏的「主体 / 市场 / 店铺」是同一组状态：在这里改店铺，顶部「店铺」下拉会同步变化；在顶部改，这里也会同步。${locked?'已受顶部「主体 / 市场」限制。':'默认＝全部店铺；选某家店铺只统计该店，所有子页同时生效。'}">数据范围</span>
  <select class="adScopeSel" data-scope="shop" aria-label="按店铺筛选广告数据" title="选择只看某一家店铺的广告数据（与顶部「店铺」筛选同步）">${opts}</select>
  ${slot||''}
  ${extra}
  <span class="adScopeHint">${locked?'已按顶部主体 / 市场收窄':'与顶部「店铺」筛选同步 · 所有子页生效'}</span>
 </div>`
}

// ================= 广告概览 =================
function adOverview(){
 const days=state.days,cs=adCampaigns(),a=adAgg(cs,days),p=adPrevAgg(cs,days)
 const accs=scoped().map(s=>adAcc(s.i)),bal=accs.reduce((n,x)=>n+(x.opened?x.paid+x.free:0),0)
 const labels=adDayLabels(days),gmvS=adMetricSeries(cs,days,'gmv'),spendS=adMetricSeries(cs,days,'spend'),roasS=adMetricSeries(cs,days,'roas')
 const trendChart=adChart({labels,aria:'广告花费与成交额趋势',gid:'adt',yFmt:money,series:[
  {name:'广告花费（本期）',values:spendS.now,type:'bar',color:'#c7c1fb'},
  {name:'广告成交额（本期）',values:gmvS.now,type:'line',color:'#6454ea',area:true},
  {name:'广告成交额（上期）',values:gmvS.prev,type:'line',color:'#b4bcd1',dash:true}
 ]})
 const roasChart=adChart({labels,aria:'ROAS 趋势',gid:'adr',w:560,height:300,yFmt:v=>v.toFixed(1),series:[
  {name:'ROAS（本期）',values:roasS.now,type:'line',color:'#10987a',area:true,fmt:v=>v.toFixed(2)},
  {name:'ROAS（上期）',values:roasS.prev,type:'line',color:'#b4bcd1',dash:true,fmt:v=>v.toFixed(2)}
 ]})
 const typeList=Object.keys(AD_TYPES).map(t=>({t,list:cs.filter(c=>c.type===t)})).filter(g=>g.list.length).map(g=>({...g,x:adAgg(g.list,days)}))
 const donutItems=typeList.filter(g=>g.x.spend>0).map((g,i)=>({name:adTypeShort(g.t),value:g.x.spend,color:AD_COLORS[i%AD_COLORS.length]}))
 const byTypeRaw=typeList.map(g=>({name:adTypeShort(g.t),path:`${g.t} · ${AD_TYPES[g.t].api}`,cnt:g.list.length,spend:g.x.spend,gmv:g.x.gmv,roas:g.x.roas,acos:g.x.acos,share:a.spend?g.x.spend/a.spend:0}))
 const byTypeSorted=adSortApply(byTypeRaw,'ovType',{name:r=>r.name,cnt:r=>r.cnt,spend:r=>r.spend,gmv:r=>r.gmv,roas:r=>r.roas,acos:r=>r.acos,share:r=>r.share})
 const shopRaw=scoped().map(s=>{
  const x=adAgg(cs.filter(c=>c.shop===s.i),days),ac=adAcc(s.i),r=report([s]).now,cnt=cs.filter(c=>c.shop===s.i)
  return {s,ac,x,bal:ac.opened?ac.paid+ac.free:0,onCnt:cnt.filter(c=>c.status==='投放中'||c.status==='学习期').length,cnt:cnt.length,tacos:r.sales?x.spend/r.sales:0,accRank:ac.status==='余额不足'?0:(ac.opened?2:1)}
 })
 const shopSorted=adSortApply(shopRaw,'ovShop',{name:r=>r.s.name,acc:r=>r.accRank,bal:r=>r.bal,spend:r=>r.x.spend,gmv:r=>r.x.gmv,roas:r=>r.x.roas,acos:r=>r.x.acos,tacos:r=>r.tacos})
 const shopRows=shopSorted.map(r=>{const {s,ac,x}=r
  return [storeLabel(s),`${status(ac.status,ac.status!=='正常'&&ac.opened)}<div class="hintTxt">${r.onCnt} / ${r.cnt} 个计划在投</div>`,ac.opened?money(ac.paid+ac.free):'—',money(x.spend),money(x.gmv),x.roas.toFixed(2),pct(x.acos),pct(r.tacos),adBtn('店铺详情 →','adShopGo',s.i,'text','进入该店铺的广告详情页：KPI、趋势、计划、诊断与平台活动')]
 })
 const insights=adInsights(),lowBal=accs.filter(x=>x.opened&&x.status==='余额不足').length
 const insPg=adSlice(insights,'ovIns')
 const adviceHtml=insights.length?`<div class="adAdvice">${insPg.rows.map(x=>`<div class="adAdviceRow"><span class="status ${x.lv==='低'?'':'warn'}">${x.lv}</span><div class="adAdviceMain"><div class="adAdviceObj">${x.obj}</div><p>${x.issue}</p><small>建议：${x.advice}</small></div><div class="adAdviceOps">${x.btnHtml}</div></div>`).join('')}</div>`+adPager(insights.length,'ovIns','条建议'):empty('暂无异常，广告投放健康')
 const typePg=adSlice(byTypeSorted,'ovType'),shopPg=adSlice(shopRows,'ovShop')
 const typeHead=[adSortTh('ovType','广告类型','name'),adSortTh('ovType','计划数','cnt'),adSortTh('ovType','花费','spend'),adSortTh('ovType','广告成交额','gmv'),adSortTh('ovType','ROAS','roas'),adSortTh('ovType','ACOS','acos'),adSortTh('ovType','花费占比','share')]
 const shopHead=[adSortTh('ovShop','店铺','name'),adSortTh('ovShop','广告账户','acc'),adSortTh('ovShop','广告余额','bal'),adSortTh('ovShop','花费','spend'),adSortTh('ovShop','广告成交额','gmv'),adSortTh('ovShop','ROAS','roas'),adSortTh('ovShop','ACOS','acos'),adSortTh('ovShop','广告费率 TACOS','tacos'),'操作']
 const sortHint=k=>{const st=adSortState(k);return st?'当前按「'+esc(st.by)+'」'+(st.dir==='asc'?'升序':'降序')+' · 再点表头切换':'点表头可按该列升 / 降序'}
 const typeSortHint=sortHint('ovType'),shopSortHint=sortHint('ovShop')
 return adCal('<b>数据链路 · Shopee Open Platform v2.ads.*（店铺级授权）</b><span>余额 v2.ads.get_total_balance ｜ 设置查询 v2.ads.get_shop_toggle_info ｜ 店铺效果 v2.ads.get_all_cpc_ads_daily_performance ｜ 计划 v2.ads.get_product_level_campaign_id_list → get_product_level_campaign_setting_info → get_product_campaign_daily_performance ｜ 店铺全站推广 v2.ads.get_gms_campaign_performance ｜ 平台活动仅卖家中心（Open API 无接口）</span>')
 +`<div class="stats adStats">${adStat('广告花费',money(a.spend),adCompare(a.spend,p.spend,false))}${adStat('广告成交额',money(a.gmv),adCompare(a.gmv,p.gmv))}${adStat('ROAS',a.roas.toFixed(2),adCompare(a.roas,p.roas))}${adStat('ACOS',pct(a.acos),adCompare(a.acos,p.acos,false))}${adStat('广告订单',number(a.orders),adCompare(a.orders,p.orders))}${adStat('CTR / CPC',pct(a.ctr)+' / '+adMoney2(a.cpc),'<small>点击 '+number(a.clicks)+' · 曝光 '+number(a.impressions)+'</small>')}${adStat('店铺广告余额',money(bal),lowBal?`<small><em class="negative">余额不足 ${lowBal} 家</em></small>`:'<small>全部正常</small>')}${adStat('投放中 / 学习期',cs.filter(c=>c.status==='投放中').length+' / '+cs.filter(c=>c.status==='学习期').length,'<small>共 '+cs.length+' 个广告计划</small>')}</div>`
 +section('广告花费与成交额趋势',trendChart,`<small class="hintTxt">近 ${days} 天 · 柱 = 花费（本期）· 实线 = 成交额（本期）· 虚线 = 上期${days*2>AD_DAYS?'（演示推算）':''}</small>`)
 +`<div class="adGrid2">${section('花费结构 · 按广告类型',donutItems.length?adDonut(donutItems,number(a.spend),'总花费 '+money(a.spend)):empty('近周期暂无花费'))}${section('ROAS 趋势',roasChart)}</div>`
 +section('诊断与待办 · 优化建议',adviceHtml,insights.length?`<small class="hintTxt">共 ${insights.length} 条 · 按优先级排序</small>`:'')
 +section('按广告类型',typePg.rows.length?`<div class="adTbl">${table(typeHead,typePg.rows.map(r=>[`<b>${esc(r.name)}</b><div class="hintTxt">${esc(r.path)}</div>`,r.cnt,money(r.spend),money(r.gmv),r.roas.toFixed(2),pct(r.acos),pct(r.share)]))}</div>`+adPager(byTypeRaw.length,'ovType','种类型'):empty('暂无数据'),`<small class="hintTxt">${typeSortHint}</small>`+adBtn('效果分析 →','adTab','效果分析','text','切换到「效果分析」Tab'))
 +section('按店铺',shopPg.rows.length?`<div class="adTbl">${table(shopHead,shopPg.rows)}</div>`+adPager(shopRaw.length,'ovShop','家店铺'):empty('当前范围没有店铺'),`<small class="hintTxt">${shopSortHint}</small>`+adBtn('店铺广告详情 →','adTab','店铺广告','text','切换到「店铺广告」Tab，按店铺查看完整数据'))
}

// ================= 店铺广告（店铺级数据：默认按店铺隔离，一店一视图） =================
function adShopTab(){
 const days=state.days,ss=scoped()
 if(!ss.length)return empty('当前筛选范围没有店铺，请调整顶部筛选')
 // 店铺页签＝本模块的店铺筛选（同一个 state.shop，与顶部「店铺」下拉同步），选中某店时下方展示该店详情
 const cur=state.shop?(ss.find(s=>s.name===state.shop)||ss[0]):ss[0]
 const s=cur,ac=adAcc(s.i),cs=adCampaigns().filter(c=>c.shop===s.i)
 const a=adAgg(cs,days),p=adPrevAgg(cs,days),r=report([s]).now,ac2=adAcc(s.i)
 const chips=`<div class="adShopPickBar" title="点击店铺即按该店铺筛选广告数据（与顶部「店铺」下拉同一状态，全部子页生效）；选「全部店铺」时下方默认展示「${esc(ss[0].name)}」"><div class="adShopChips" role="tablist" aria-label="按店铺筛选广告数据"><button class="adShopChip adShopAll${state.shop?'':' on'}" data-act="adScope" data-key="" role="tab" aria-selected="${!state.shop}" title="全部已授权店铺（不按店铺筛选）"><b>全部店铺</b></button>${ss.map(x=>{const xa=adAgg(adCampaigns().filter(c=>c.shop===x.i),days),bad=adAcc(x.i).status==='余额不足'
  return `<button class="adShopChip${state.shop===x.name?' on':''}${bad?' warn':''}" data-act="adScope" data-key="${esc(x.name)}" role="tab" aria-selected="${state.shop===x.name}" title="只看 ${esc(x.name)} 的广告数据 · ${x.code} · ROAS ${xa.roas.toFixed(2)}${bad?' · 余额不足':''}"><b>${esc(x.name)}</b>${bad?'<i class="adShopDot" aria-label="余额不足"></i>':''}</button>`}).join('')}</div></div>`
 const labels=adDayLabels(days),gmvS=adMetricSeries(cs,days,'gmv'),spendS=adMetricSeries(cs,days,'spend')
 const trend=cs.length?adChart({labels,aria:s.name+' 广告花费与成交额趋势',gid:'ads',yFmt:money,series:[
  {name:'广告花费',values:spendS.now,type:'bar',color:'#c7c1fb'},
  {name:'广告成交额',values:gmvS.now,type:'line',color:'#6454ea',area:true}
 ]}):empty('该店铺近周期暂无广告计划')
 const typeList=Object.keys(AD_TYPES).map(t=>({t,list:cs.filter(c=>c.type===t)})).filter(g=>g.list.length).map(g=>({...g,x:adAgg(g.list,days)}))
 const donut=typeList.filter(g=>g.x.spend>0).map((g,i)=>({name:adTypeShort(g.t),value:g.x.spend,color:AD_COLORS[i%AD_COLORS.length]}))
 const planRows=cs.map(c=>{const x=adAgg([c],days)
  return [`<b>${esc(c.name)}</b><div class="hintTxt">${c.id} · ${adTypeShort(c.type)}</div>`,adPromoText(c),`${esc(adBidText(c))}<div class="hintTxt">${c.dailyBudget>0?'日预算 '+money(c.dailyBudget):'预算不限额'}</div>`,adState(c.status),money(x.spend),money(x.gmv),x.roas.toFixed(2),adPlanOps(c,true)]
 })
 const ins=adInsights(s.i),insPg=adSlice(ins,'shopIns')
 const advice=ins.length?`<div class="adAdvice">${insPg.rows.map(x=>`<div class="adAdviceRow"><span class="status ${x.lv==='低'?'':'warn'}">${x.lv}</span><div class="adAdviceMain"><div class="adAdviceObj">${x.obj}</div><p>${x.issue}</p><small>建议：${x.advice}</small></div><div class="adAdviceOps">${x.btnHtml}</div></div>`).join('')}</div>`+adPager(ins.length,'shopIns','条建议'):empty('该店铺暂无异常，广告投放健康')
 const ens=adDb().enrollments.filter(e=>e.shop===s.i)
 const enRows=AD_ACTIVITIES.filter(act=>act.kind!=='roas_protection'&&act.shops.includes(s.i)).map(act=>{
  const e=ens.find(x=>x.actId===act.id);const st=e?adEnrollStatus(act,e):'未报名'
  return [`<b>${esc(act.name)}</b><div class="hintTxt adWrapTxt">${esc(adActMeta(act))}</div>`,e?status(st,st==='可领取'):status('未报名',true),e?e.joinedAt:'—',e?adEnrollProgress(act,e):'—',e?adEnrollOps(act,e,st):adBtn('去报名','adTab','平台活动','text','切换到「平台活动」Tab 报名')]
 })
 const planPg=adSlice(planRows,'shopPlan'),enPg=adSlice(enRows,'shopEn')
 const today=cs.reduce((n,c)=>n+adDaily(c)[29].spend,0),yest=cs.reduce((n,c)=>n+adDaily(c)[28].spend,0)
 const avg7=adAgg(cs,7).spend/7,bal=ac.paid+ac.free,runDays=avg7>0?Math.floor(bal/avg7):null
 return adCal('<b>店铺级广告数据 · 一店一视图</b><span>账户余额 v2.ads.get_total_balance ｜ 开关 v2.ads.get_shop_toggle_info（只读）｜ 店铺趋势 v2.ads.get_all_cpc_ads_daily_performance ｜ 计划列表 v2.ads.get_product_level_campaign_id_list → get_product_level_campaign_setting_info ｜ 全站推广 v2.ads.get_gms_campaign_performance ｜ 分时 v2.ads.get_all_cpc_ads_hourly_performance ｜ 广告费率 TACOS = 店铺广告花费 ÷ 店铺成交额（report 同源）</span>')
 +chips
 +`<div class="adGrid2 adShopHead">${section(esc(s.name)+' · 广告账户',`<div class="adKv">
   <div><small>店铺</small><span>${storeLabel(s)} <em>${s.code} · ${s.market} · ${esc(s.type||'')}</em></span></div>
   <div><small>广告账户</small><span>${ac.opened?status(ac.status,ac.status!=='正常'):status('未开通',true)}<em>${ac.opened?(avg7>0?'近 7 天日均 '+money(avg7):'近 7 天无消耗'):'需在卖家中心开通 Shopee Ads'}</em>${ac.opened&&avg7>0?`<em>${runDays==null?'预计可用 —':(runDays<1?'预计不足 1 天':'预计可用约 '+runDays+' 天')}</em>`:''}</span></div>
   <div><small>广告余额（付费 + 赠送）</small><span><b>${money(bal)}</b><em>付费 ${money(ac.paid)} + 赠送 ${money(ac.free)}</em></span></div>
   <div><small>今日消耗（12/16）</small><span><b>${money(today)}</b><em>${yest>0?'较昨日 '+(today>=yest?'↑':'↓')+' '+pct(Math.abs(today-yest)/yest):'昨日无消耗'} · ${bal<today?'余额已不足':'占余额 '+pct(bal>0?today/bal:0)}</em></span></div>
   <div class="adKvWide adKvSet"><div><small>账户设置</small><span><i class="adFlag ${ac.autoTopUp?'on':''}">自动充值 ${ac.autoTopUp?'已开启':'未开启'}</i><i class="adFlag ${ac.campaignSurge?'on':''}">大促竞价优化 ${ac.campaignSurge?'已开启':'未开启'}</i><i class="adFlag ${ac.atuSalesRate?'on':''}">Auto Top-Up (Sales) ${ac.atuSalesRate?ac.atuSalesRate+'%':'—'}</i></span></div>${adBtn('修改设置','adAccountSet',s.i,'text','修改自动充值 / 大促竞价优化 / Auto Top-Up (Sales)（本地模拟）')}</div>
  </div>`,adBtn('＋ 充值','adTopUp',s.i,'soft','给该店铺广告钱包充值（仅卖家中心，本地模拟）'))}${section('店铺广告结构 · 按广告类型',`<div class="adDonutFill">${donut.length?adDonut(donut,number(a.spend),'店铺花费 '+money(a.spend)):empty('该店铺暂无广告花费')}</div>`)}</div>`
 +`<div class="stats adStats">${adStat('广告花费',money(a.spend),adCompare(a.spend,p.spend,false),'店铺近 '+days+' 天广告计划花费合计')}${adStat('广告成交额',money(a.gmv),adCompare(a.gmv,p.gmv),'广告归因成交额')}${adStat('ROAS',a.roas.toFixed(2),adCompare(a.roas,p.roas),'广告成交额 ÷ 广告花费')}${adStat('ACOS',pct(a.acos),adCompare(a.acos,p.acos,false),'广告花费 ÷ 广告成交额')}${adStat('广告订单',number(a.orders),adCompare(a.orders,p.orders),'广告归因订单数')}${adStat('CTR / CPC',pct(a.ctr)+' / '+adMoney2(a.cpc),'<small>点击 '+number(a.clicks)+' · 曝光 '+number(a.impressions)+'</small>')}${adStat('广告费率 TACOS',pct(r.sales?a.spend/r.sales:0),'<small>店铺成交额 '+money(r.sales)+'</small>','广告花费 ÷ 店铺成交额（report 口径）')}${adStat('计划数',cs.filter(c=>c.status==='投放中'||c.status==='学习期').length+' 在投 / '+cs.length)}</div>`
 +section('店铺广告花费与成交额趋势',trend,`<small class="hintTxt">近 ${days} 天 · 近 30 天店铺合计 = 该店铺各计划近 30 天合计</small>`)
 +section('店铺广告计划',planRows.length?`<div class="adTbl">${table(['广告计划','推广商品','竞价 / 出价','状态',`近 ${days} 天 花费`,'广告成交额','ROAS','操作'],planPg.rows)}</div>`+adPager(planRows.length,'shopPlan','个计划'):empty('该店铺暂无广告计划')+adBtn('＋ 新建广告','adNew','','text','新建广告：选择类型 → 选择店铺 → 填写表单'),`<small class="hintTxt">蓝鲸数码旗舰店为 Mall 店铺，可新建全部 3 种类型；其余店铺可新建商品全站推广 / 店铺全站推广</small>`)
 +section('店铺诊断与优化建议',advice)
 +section('店铺广告分时表现 · 12/16',cs.length?adHourChart(cs):empty('暂无数据'))
 +section('店铺平台活动',enRows.length?table(['活动','状态','报名时间','我的设置 / 进度','操作'],enPg.rows)+adPager(enRows.length,'shopEn','个活动'):empty('该店铺暂无可参与的平台活动'))
}

// 计划操作列（列表页 / 店铺页共用）：所有按钮都有 title 说明；无 API 类型只读
function adPlanOps(c,compact){
 const api=adIsApi(c.type)
 if(!api)return '<span class="adOnlySeller" title="该广告类型由卖家中心管理，Open API 未开放创建 / 修改 / 暂停">仅卖家中心</span>'
 const paused=c.status==='已暂停',ended=c.status==='已结束'
 return `<span class="adOps">`
  +adBtn('详情','adDetail',c.id,'text','查看计划字段、近周期效果与 7 日趋势（只读）')
  +(ended?'':adBtn('优化','adOptimize',c.id,'soft','打开优化弹窗：按当前表现给出建议并一键应用（调整预算 / 目标 ROAS / 状态）'))
  +(ended?'':adBtn('修改','adEdit',c.id,'text','打开修改弹窗：编辑该类型允许修改的字段'))
  +(ended?'':adBtn(paused?'恢复投放':'暂停投放','adToggle',c.id,paused?'ok':'warn',paused?'把计划状态改回投放中（余额不足时会拦截）':'把计划状态改为已暂停，停止继续扣费（可恢复）'))
  +adBtn('删除','adDelete',c.id,'danger','删除计划：已暂停 / 已结束计划可删除，投放中需先暂停（本地移除，Open API 无 delete 接口）')
  +`</span>`
}

// ================= 自建广告 =================
const AD_ST_MAP={'投放中':'on','学习期':'learn','已暂停':'pause','已结束':'end'}
function adCampFiltered(){
 const q=(state.adQ||'').trim().toLowerCase()
 return adCampaigns().filter(c=>(!state.adType||c.type===state.adType)&&(!state.adStatus||c.status===state.adStatus)&&(!q||[c.name,c.id,adPromoText(c),adBidText(c)].concat((c.keywords||[]).map(k=>k.kw)).join(' ').toLowerCase().includes(q)))
}
// 顶部数据范围条右侧的策略入口：策略管理 + 按策略执行（有勾选时只作用于勾选项）
function adStrategyBarBtns(){
 const n=(adDb().policies||[]).length,selN=Array.isArray(state.adSel)?state.adSel.length:0
 return `<span class="adScopeActs"><button class="adScopeBtn" data-act="adPol" data-key="" title="打开策略管理中心：KPI、筛选搜索、新建 / 编辑 / 复制 / 停用 / 删除策略，逐条试算与运行">策略管理（${n}）</button><button class="adScopeBtn pri${selN?' on':''}" data-act="adPolExec" data-key="" title="${selN?'对已勾选的 '+selN+' 个计划逐条评估运行中的策略并执行':'对当前筛选结果逐条评估运行中的策略并执行；先在列表勾选计划可只针对选中项'}">按策略执行${selN?`（已选 ${selN}）`:''}</button></span>`
}
function adCampaignsTab(){
 const cs=adCampaigns(),days=state.days
 const types=[...new Set(cs.map(c=>c.type))]
 const dirty=!!(state.adType||state.adStatus||state.adQ)
 const list=adCampFiltered()
 const cntType=t=>cs.filter(c=>c.type===t).length,cntSt=t=>cs.filter(c=>c.status===t).length
 const chip=(act,val,label,n,on)=>`<button class="adChip${on?' on':''}" data-act="adFilter" data-key="${act}:${val}" title="${val?'只看「'+label+'」':'显示全部'}">${label}${n!=null?`<em>${n}</em>`:''}</button>`
 const typeRow=`<div class="adFilterRow"><span class="adFilterLb">类型</span><div class="adChips">${chip('adType','','全部',cs.length,!state.adType)}${types.map(t=>chip('adType',t,adTypeShort(t),cntType(t),state.adType===t)).join('')}</div></div>`
 const stRow=`<div class="adFilterRow"><span class="adFilterLb">状态</span><div class="adChips">${chip('adStatus','','全部',cs.length,!state.adStatus)}${['投放中','学习期','已暂停','已结束'].map(x=>chip('adStatus',x,x,cntSt(x),state.adStatus===x)).join('')}</div></div>`
 const search=`<div class="adSearch"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input id="adQ" data-adq placeholder="搜索计划名 / 商品 / 关键词" value="${esc(state.adQ||'')}" aria-label="搜索广告计划">${state.adQ?`<button class="adSearchX" data-act="adQClr" data-key="" title="清空搜索关键词" aria-label="清空搜索">×</button>`:''}</div>`
 const active=cs.filter(c=>c.status==='投放中'||c.status==='学习期')
 const kpi=adStatRow([['广告计划',cs.length,'<small>共 '+types.length+' 种类型</small>'],['投放中',cs.filter(c=>c.status==='投放中').length,'<small>学习期 '+cs.filter(c=>c.status==='学习期').length+' 个</small>'],['已暂停 / 已结束',cs.filter(c=>c.status==='已暂停').length+' / '+cs.filter(c=>c.status==='已结束').length,'<small>已暂停可恢复 · 已结束只读</small>'],['在投日预算合计',money(active.reduce((n,c)=>n+c.dailyBudget,0)),'<small>投放中 + 学习期计划</small>']])
 const sel=Array.isArray(state.adSel)?state.adSel:[]
 const campCard=c=>{
  const x=adAgg([c],days),api=adIsApi(c.type),roasCol=x.roas>=4?'good':x.roas>=2.5?'mid':'low'
  const tgt=c.bidding==='custom_roas'&&c.roasTarget>0?`<span class="adTgt ${x.roas<c.roasTarget*.8?'bad':''}" title="目标 ROAS ${c.roasTarget}：实际 ROAS 低于目标 80% 会触发高优先级建议">目标 ${c.roasTarget}</span>`:''
  const on=sel.includes(c.id)
  return `<article class="adCamp st-${AD_ST_MAP[c.status]||'on'}${on?' sel':''}">
   <label class="adCampChk" title="勾选后可批量暂停 / 恢复 / 关闭 / 调预算"><input type="checkbox" data-adsel="${c.id}" ${on?'checked':''} aria-label="选择计划 ${esc(c.name)}"><i></i></label>
   <div class="adCampTop">
    <div class="adCampId"><span class="adStDot" title="${c.status}"></span><div><b>${esc(c.name)}</b><div class="adCampTags"><span class="adTag">${c.id}</span><span class="adTag ty">${adTypeShort(c.type)}</span>${api?'<span class="adTag api">Open API 可管理</span>':'<span class="adTag ro" title="该类型 Open API 未开放，创建 / 修改 / 暂停均在卖家中心">仅卖家中心</span>'}</div></div></div>
    <div class="adCampRight">${adState(c.status)}<div class="adCampOps">${adPlanOps(c,true)}</div></div>
   </div>
   <div class="adCampBody">
    <div class="adCampCell"><small>店铺</small><div class="adCampVal">${storeLabel(stores[c.shop])}</div></div>
    <div class="adCampCell"><small>推广商品</small><div class="adCampVal strong">${esc(adPromoText(c))}</div></div>
    <div class="adCampCell"><small>竞价 / 预算</small><div class="adCampVal">${esc(adBidText(c))}<span class="adSep">·</span>${c.dailyBudget>0?money(c.dailyBudget)+' / 天':'不限额'}</div></div>
    <div class="adCampCell"><small>投放期</small><div class="adCampVal">${c.startAt.slice(5)} ${c.endAt?'– '+c.endAt.slice(5):'起'}${c.endAt?'':'<span class="adSep">·</span>不限结束'}</div></div>
    <div class="adCampCell adCampM"><small>近 ${days} 天花费</small><div class="adCampVal big">${money(x.spend)}</div></div>
    <div class="adCampCell adCampM"><small>广告成交额</small><div class="adCampVal big">${money(x.gmv)}</div></div>
    <div class="adCampCell adCampM"><small>ROAS ${tgt}</small><div class="adCampVal big"><span class="adRoas ${roasCol}">${x.roas.toFixed(2)}</span></div></div>
   </div>
  </article>`
 }
 const listPage=adSlice(list,'camp')
 const selAll=list.length>0&&list.every(c=>sel.includes(c.id))
 const selN=sel.length
 const bulkBar=selN?`<div class="adBulkBar" role="region" aria-label="批量操作"><span class="adBulkInfo"><b>已选 ${selN} 个计划</b><small>仅 Open API 可管理的计划会执行，其余在弹窗里列出跳过原因</small></span><span class="adBulkActs">${adBtn('批量暂停','adBulk','pause','warn','把选中的投放中 / 学习期计划批量改为已暂停（可恢复）')}${adBtn('批量恢复','adBulk','resume','ok','把选中的已暂停计划批量恢复投放（余额不足的店铺会被拦截）')}${adBtn('批量调预算','adBulk','budget','soft','批量按比例 / 统一设值 / 增减调整日预算，执行前可预览变更')}${adBtn('批量关闭','adBulk','close','danger','把选中计划批量置为已结束（不可恢复），仅管理员可执行')}${adBtn('清空选择','adSelAll','clear','text','取消当前所有勾选')}</span></div>`:''
 const listHtml=list.length?`<div class="adCampList">${listPage.rows.map(campCard).join('')}</div>`+adPager(list.length,'camp','个计划'):`<article class="card empty"><h3>当前筛选下没有广告计划</h3><p>试试清空筛选条件，或直接新建一个广告计划。</p><div class="filters" style="justify-content:center"><button data-act="adClearF" data-key="">清空筛选</button><button data-act="adNew" data-key="">＋ 新建广告</button></div></article>`
 return adCal('<b>自建广告 · 可创建类型（v2.ads.*）</b><span>① 商品全站推广 Item GMV Max：v2.ads.create_manual_product_ads（bidding_method=auto）｜ ② 店铺全站推广 Shop GMV Max：v2.ads.create_gms_product_campaign（每店限 1 个）｜ ③ 手动商品广告：v2.ads.create_manual_product_ads（bidding_method=manual，Mall / 白名单）｜ 自动商品广告 create_auto_product_ads 官方标注 coming offline soon，不再提供入口；其余类型仅卖家中心创建</span>')
 +kpi
 +`<div class="adToolbar"><div class="adFilterRows">${typeRow}${stRow}</div>${search}</div>`
 +`<div class="adListHead"><span>共 <b>${cs.length}</b> 个计划 · 当前筛选 <b>${list.length}</b> 个${list.length&&listPage.pages>1?` · 第 <b>${listPage.pg}</b> / ${listPage.pages} 页`:''}</span><span class="adListLegend">${list.length?`<button class="adSelAllBtn" data-act="adSelAll" data-key="${selAll?'clear':'all'}" title="${selAll?'取消全选':'勾选当前筛选结果的全部 '+list.length+' 个计划（跨页保留）'}">${selAll?'取消全选':'全选当前筛选（'+list.length+'）'}</button>`:''}${dirty?adBtn('清空筛选','adClearF','','text','重置类型 / 状态 / 搜索关键词'):''}<details class="adHelp"><summary title="展开查看每个操作按钮的说明">操作说明</summary><div class="adHelpBody"><b>批量操作</b>勾选计划后可批量暂停 / 恢复 / 调预算 / 关闭（仅管理员）；仅 Open API 可管理的计划会执行，其余列出跳过原因 · <b>广告策略</b>按条件（ROAS、预算打满、余额可用天数等）自动筛选命中计划，可试算后一键应用，或设为自动执行 · <b>详情</b>只读查看字段与效果 · <b>优化</b>按近周期表现给出建议并一键调整预算 / 目标 ROAS / 状态 · <b>修改</b>编辑该类型允许改的字段（含关键词） · <b>暂停 / 恢复</b>开关投放（余额不足时恢复会被拦截） · <b>删除</b>移除已暂停 / 已结束的计划（投放中需先暂停；Open API 无 delete 接口，为本地移除）</div></details></span></div>`
 +bulkBar+listHtml
}
// 操作记录（广告）
function adLogTab(){
 const rows=db.log.filter(t=>{try{return inScope(t)&&t.name.includes('广告')}catch(_){return false}}).sort((a,b)=>a.time<b.time?1:a.time>b.time?-1:0)
 const pg=adSlice(rows,'log')
 return adCal('<b>广告操作记录</b><span>记录本 Demo 内对广告计划 / 账户 / 平台活动的所有本地操作（新建、修改、优化、暂停恢复、删除、充值、报名、领取等），仅用于演示，不写回 Shopee 卖家中心。预置记录为演示样本。</span>')
 +section(`全部广告操作（${rows.length}）`,rows.length?`<div class="wrap"><table><thead><tr><th>时间</th><th>店铺</th><th>操作内容</th></tr></thead><tbody>${pg.rows.map(t=>`<tr><td class="adLogTime">${esc(t.time)}</td><td>${storeLabel(stores[t.shop])}</td><td class="adLogMsg">${esc(t.name)}</td></tr>`).join('')}</tbody></table></div>`+adPager(rows.length,'log','条记录'):empty('还没有广告操作记录'))
}

const AD_TYPE_DESC={item_gmv_max:'单品跑量首选：系统自动出价 + 全站流量位，适合主推款、新品冲销量。',shop_gmv_max:'整店推广：系统自动选品（可改手动），每店限 1 个，适合全店动销。',manual_product:'手动出价 + 关键词 / 关联位：可控性最强，仅 Mall / 白名单卖家可创建。'}
const AD_TYPE_ICON={item_gmv_max:'◎',shop_gmv_max:'▣',manual_product:'✦'}
function adNewSteps(step){
 const st=['选择类型','选择店铺','填写配置']
 return `<div class="adSteps">${st.map((x,i)=>`<span class="${i+1===step?'on':i+1<step?'done':''}"><em>${i+1}</em>${x}</span>${i<2?'<i>›</i>':''}`).join('')}</div>`
}
function adNewTypeModal(){
 const cards=AD_API_TYPES.map(t=>{const d=AD_TYPES[t]
  return `<button class="adTypeCard" data-act="adNewShop" data-key="${t}" title="选择「${esc(d.label)}」并进入下一步选择店铺">
   <div class="adTypeTop"><span class="adTypeIco">${AD_TYPE_ICON[t]||'●'}</span><div class="adTypeName"><b>${esc(d.short)}</b><small>${esc(d.label)}</small></div><em class="adTypeGo">选择 →</em></div>
   <p>${esc(AD_TYPE_DESC[t]||'')}</p>
   <div class="adTypeApi" title="${esc(d.api)}">${esc(d.api).replace(/\./g,'.<wbr>')}</div></button>`}).join('')
 const rest=Object.keys(AD_TYPES).filter(t=>!AD_API_TYPES.includes(t))
 const no=rest.map(t=>`<div class="adTypeOff"><b>${esc(AD_TYPES[t].label)}</b><small>${esc(AD_TYPES[t].api)}</small></div>`).join('')
 modal('新建广告',`<div class="adForm">${adNewSteps(1)}
 <div class="adNote"><b>可创建类型来自 Shopee Open Platform v2.ads.*</b><span>计费方式、开通门槛与互斥规则见「接口与规则」。自动商品广告（create_auto_product_ads）官方标注即将下线，不提供入口。</span></div>
 <div class="adTypeGrid">${cards}</div>
 <details class="adTypeMore"><summary>查看仅卖家中心创建、暂未开放 Open API 的类型（${rest.length} 种）</summary><div class="adTypeOffGrid">${no}</div></details>
 </div>`,true)
}
function adNewShopModal(type){
 const t=AD_TYPES[type]
 let blockedN=0
 const rows=scoped().map(s=>{
  const ac=adAcc(s.i);let block=''
  if(!ac.opened)block='广告账户未开通（需在卖家中心开通 Shopee Ads）'
  else if(type==='manual_product'&&!AD_MALL_SHOPS.includes(s.i))block='非 Mall / 白名单卖家，仅可创建全站推广'
  else if(type==='shop_gmv_max'){const g=adGmsEligibility(s.i);if(!g.ok)block=g.reason}
  const inner=`<div class="adShopPickTop">${storeLabel(s)}</div><div class="adShopPickBal">广告余额 <b>${ac.opened?money(ac.paid+ac.free):'—'}</b>${ac.status==='余额不足'?' <em class="bad">余额不足</em>':''}</div><p class="adShopPickWhy${block?'':' ok'}">${block?'✗ '+esc(block):'✓ 可新建该类型'}</p>`
  if(block){blockedN++;return `<div class="adShopPick off" title="${esc(block)}">${inner}</div>`}
  return `<button class="adShopPick" data-act="adNewForm" data-key="${type}:${s.i}" title="在「${esc(s.name)}」创建「${esc(t.short)}」，进入第 3 步填写配置">${inner}<em class="adShopPickGo">下一步 →</em></button>`
 }).join('')
 modal('新建广告 · '+t.short,`<div class="adForm">${adNewSteps(2)}
 <div class="adFormHero"><div><b>${esc(t.label)}</b><small>${esc(t.api)} · ${t.billing}</small></div><div class="adFormShop">可选店铺 <b>${scoped().length-blockedN}</b> / ${scoped().length}</div></div>
 <div class="adNote"><b>第 2 步 · 选择要投放的店铺</b><span>${esc(t.elig||'')}${type==='manual_product'?'<br>Demo 中仅「蓝鲸数码旗舰店（MY）」为 Mall / 白名单卖家。':''}</span></div>
 <div class="adShopPickGrid">${rows||empty('当前筛选范围没有店铺，请先调整顶部筛选')}</div>
 <div class="adFoot"><span class="adFootSum">灰色店铺暂不满足条件（悬停可看原因）</span><span class="adFootActs">${adBtn('← 返回选类型','adNew','','text','返回第 1 步重新选择广告类型')}</span></div>
 </div>`,true)
}
function adKwRows(recs){
 return `<div class="adKwTbl"><table><thead><tr><th style="width:44px">投放</th><th>关键词</th><th style="width:118px">匹配方式</th><th>建议出价</th><th style="width:110px">我的出价</th><th>质量分</th><th>月搜索量</th></tr></thead><tbody>${recs.map((k,i)=>`<tr><td><input type="checkbox" class="adKwOn" ${i<3?'checked':''} aria-label="投放 ${esc(k[0])}"></td><td><b>${esc(k[0])}</b></td><td><select class="adKwMatch"><option value="broad" ${k[1]==='broad'?'selected':''}>广泛匹配</option><option value="exact" ${k[1]==='exact'?'selected':''}>精确匹配</option></select></td><td>${k[2].toFixed(2)}</td><td><input class="adKwBid" type="number" step="0.05" min="0.01" value="${k[2].toFixed(2)}"></td><td>${k[3]}</td><td>${number(k[4])}</td></tr>`).join('')}</tbody></table></div>`
}
function adNewFormModal(type,shopIdx,presetItemId){
 const t=AD_TYPES[type],s=stores[shopIdx],ac=adAcc(shopIdx)
 if(type==='shop_gmv_max'){const g=adGmsEligibility(shopIdx);if(!g.ok)return notify(g.reason)}
 if(!ac.opened)return notify('该店铺广告账户未开通，需在卖家中心开通 Shopee Ads')
 const items=db.shopItems.filter(i=>i.shopIdx===shopIdx&&i.status==='在售')
 if(!items.length)return notify('该店铺没有在售商品，无法创建推广')
 const isItem=type==='item_gmv_max',isShop=type==='shop_gmv_max',isManual=type==='manual_product'
 const freeItems=items.filter(i=>!adBusyItem(shopIdx,i.itemId))
 if(isManual&&!freeItems.length)return notify('该店铺没有可投的在售商品（全部已在其它广告中或被店铺全站推广占用）')
 const first=(presetItemId&&freeItems.find(i=>i.itemId===presetItemId))||freeItems[0]||items[0],roasRec=adRoasRec(shopIdx,first.itemId),budgetRec=adBudgetRec(shopIdx,first.itemId)
 const sec=(no,title,sub,body)=>`<section class="adSec"><header class="adSecHd"><i>${no}</i><div><b>${title}</b>${sub?`<small>${sub}</small>`:''}</div></header><div class="adSecBd">${body}</div></section>`
 const hero=`<div class="adFormHero"><div><b>${esc(t.label)}</b><small>${t.api}${isShop?' · check_create_gms_product_campaign_eligibility':''} · 计费 ${t.billing}</small></div><div class="adFormShop">${storeLabel(s)}<small>${s.code} · 广告余额 <b>${money(ac.paid+ac.free)}</b>${ac.status==='余额不足'?' · <span class="negative">余额不足，投放前需先充值</span>':''}</small></div></div>`
 const pre=isShop?`<div class="adPre"><b>创建前预检 · check_create_gms_product_campaign_eligibility</b><span class="ok">✓ 广告账户已开通</span><span class="ok">✓ 店铺无进行中的店铺全站推广（每店限 1 个）</span><span class="${items.length?'ok':'no'}">${items.length?'✓':'✗'} 有可推广的在售商品（${items.length} 个）</span><span class="${ac.paid+ac.free>=30?'ok':'no'}">${ac.paid+ac.free>=30?'✓':'✗'} 广告余额 ≥ ${money(30)}（当前 ${money(ac.paid+ac.free)}）</span></div>`:''
 const bidBlock=`<div class="adField"><label class="adFieldTitle">竞价方式 <em>v2.ads.create_manual_product_ads · bidding_method</em></label><div class="adOpts">
   <label class="adOpt"><input type="radio" name="adBid" value="auto" checked><span>自动出价<small>roas_target=0，系统按转化自动优化</small></span></label>
   <label class="adOpt"><input type="radio" name="adBid" value="custom"><span>自定义 ROAS 目标<small>手动设目标，可参与「ROAS 保障」返款</small></span></label></div>
   <div id="adRoasBox" hidden class="adSubBox"><label class="adLb">目标 ROAS（系统推荐 ${roasRec}）<input id="adRoas" type="number" step="0.1" min="0.1" value="${roasRec}"></label><p class="hintTxt">推荐值来自 v2.ads.get_product_recommended_roi_target；高于推荐值（${roasRec}）的 125% 会被拦截（演示校验）。</p></div></div>`
 const s1=sec(1,'基础信息','计划名称创建后可在「修改」中更改',`<label class="adLb">计划名称<input type="text" id="adName" value="${esc(adDefaultName(type,shopIdx,first.itemId))}" placeholder="例如：降噪耳机 · 全站推广"></label>`)
 let s2='',s3=''
 if(isItem){
  s2=sec(2,'推广商品与竞价','单计划仅 1 个商品；已在其它全站推广中的商品互斥不可选',`<div class="adPickGrid">${adItemCards(shopIdx,first&&!adBusyItem(shopIdx,first.itemId)?[first.itemId]:[])}</div>${bidBlock}`)
 }else if(isShop){
  s2=sec(2,'选品方式与竞价','系统自动选品每日更新；可改手动指定',`${pre}<div class="adOpts">
   <label class="adOpt"><input type="radio" name="adMode" value="auto" checked><span>系统自动选品<small>每日更新，自动排除正在商品全站推广的商品</small></span></label>
   <label class="adOpt"><input type="radio" name="adMode" value="manual"><span>手动指定商品<small>只推广勾选商品，可随时在「修改」中调整</small></span></label></div>
   <div class="adPickGrid" id="adItemBox" hidden>${adItemCards(shopIdx,[],'adItem',true)}</div>${bidBlock}`)
 }else{
  s2=sec(2,'推广商品','手动商品广告 / 关联广告 · 单计划仅 1 个商品',`<div class="adPickGrid">${adItemCards(shopIdx,[first.itemId],'adItem',false)}</div>`)
  s3=sec(3,'广告位与关键词','CPC 按点击计费 · 出价为站点币种',`<div class="adOpts">
    <label class="adOpt"><input type="checkbox" class="adPlace" value="search" checked><span>搜索位（关键词）<small>用户搜词时展示</small></span></label>
    <label class="adOpt"><input type="checkbox" class="adPlace" value="discovery" checked><span>发现位（关联广告）<small>商品详情页 / 相似推荐</small></span></label>
    <label class="adOpt"><input type="checkbox" id="adEnhanced"><span>增强竞价<small>发现位出价最多 +50%</small></span></label></div>
   <div id="adKwBox"><div class="adField"><label class="adFieldTitle">推荐关键词 <em>v2.ads.get_recommended_keyword_list · 默认勾选前 3 个</em></label><div id="adKwTable">${adKwRows(adKwRecs(shopIdx,first.itemId))}</div></div>
   <label class="adLb">自定义关键词（英文逗号分隔，默认广泛匹配、出价 0.60）<input type="text" id="adKwCustom" placeholder="e.g. cheap earbuds, headset"></label></div>`)
 }
 const sLast=sec(isManual?4:3,'预算与投放时间','v2.ads.get_create_product_ad_budget_suggestion 可查每日预算建议',`
  <div class="adFormGrid">
   <div class="adPlain"><label class="adFieldTitle">预算方式</label><div class="adOpts">
    <label class="adOpt"><input type="radio" name="adBudgetMode" value="daily" checked><span>每日预算<small>按天设上限，当日花完即停</small></span></label>
    ${isManual?'<label class="adOpt off" title="仅全站推广 / 白名单可设不限额"><input type="radio" name="adBudgetMode" value="unlimited" disabled><span>不限额<small>仅全站推广可用</small></span></label>':'<label class="adOpt"><input type="radio" name="adBudgetMode" value="unlimited"><span>不限额<small>不限制每日花费</small></span></label>'}</div></div>
   <label class="adLb">每日预算（CNY）<input id="adBudget" type="number" min="1" step="1" value="${budgetRec}"><small class="hintTxt">系统建议 ${money(budgetRec)} / 天（v2.ads.get_create_product_ad_budget_suggestion）</small></label>
  </div>
  <div class="adPlain"><label class="adFieldTitle">投放期</label><div class="adOpts">
    <label class="adOpt"><input type="radio" name="adDur" value="none" checked><span>不限结束日期</span></label>
    <label class="adOpt"><input type="radio" name="adDur" value="dates"><span>指定起止日期</span></label></div>
    <div id="adDateBox" class="adDateRow" hidden><label class="adLb">开始日期<input id="adStart" type="date" value="2026-12-17"></label><label class="adLb">结束日期<input id="adEnd" type="date" value="2026-12-31"></label></div></div>`)
 const foot=`<p id="adHint" class="danger adFormHint"></p><div class="adFoot"><div class="adFootSum"><b>${esc(t.short)}</b> · ${esc(s.name)}（${s.code}）<small>${isManual?'创建后进入「投放中」，立即按点击计费。':'创建后进入约 7 天学习期，期间不建议频繁调整预算 / 目标 ROAS。'} · 写入操作记录并跳回「自建广告」</small></div><span class="adFootActs">${adBtn('取消','adClose','','text','关闭弹窗，不创建计划')}<button class="adBtn adBtnPri" data-act="adCreate" data-key="${type}:${shopIdx}" title="提交创建请求：${t.api}">创建并发布</button></span></div>`
 modal('新建广告 · '+t.short+' · '+s.name,`<div class="adForm adNewDlgBody"><div class="adNewHead">${adNewSteps(3)}${hero}</div><div class="adNewBody">${s1}${s2}${s3}${sLast}</div><div class="adNewFoot">${foot}</div></div>`,true,'wide adNewDlg')
}
function adCreateAction(type,shopIdx){
 const hint=$('#adHint'),fail=m=>{if(hint){hint.textContent=m;hint.scrollIntoView({block:'nearest'})}}
 const s=stores[shopIdx],ac=adAcc(shopIdx),acc=adAcc(shopIdx)
 if(!acc.opened)return fail('该店铺广告账户未开通')
 const isItem=type==='item_gmv_max',isShop=type==='shop_gmv_max',isManual=type==='manual_product'
 const name=($('#adName')?.value||'').trim();if(!name)return fail('请填写计划名称')
 if(db.ads.campaigns.some(c=>c.shop===shopIdx&&c.name===name))return fail('该店铺已有同名广告计划，请换一个名称')
 // 商品
 let items=[]
 if(isItem)items=[...document.querySelectorAll('.adItem:checked')].map(x=>+x.value)
 if(isShop){const manual=document.querySelector('input[name=adMode]:checked')?.value==='manual';if(manual)items=[...document.querySelectorAll('.adItem:checked')].map(x=>+x.value)}
 if(isManual){items=[...document.querySelectorAll('.adItem:checked')].map(x=>+x.value);if(!items.length)return fail('请选择 1 个推广商品（单选卡片）')}
 if(isItem&&!items.length)return fail('请至少选择 1 个推广商品')
 if(isShop&&document.querySelector('input[name=adMode]:checked')?.value==='manual'&&!items.length)return fail('手动指定商品时请至少选择 1 个商品')
 if(isItem){const bad=items.find(id=>adBusyItem(shopIdx,id));if(bad)return fail(`「${adItemName(bad)}」${adBusyItem(shopIdx,bad)}，不能重复参加`)}
 // 竞价 / 广告位 / 关键词
 let bidding='auto_roas',roasTarget=0,placements=['all'],keywords=[],enhancedBid=false
 if(isManual){
  if(!AD_MALL_SHOPS.includes(shopIdx))return fail('手动商品广告仅对 Mall / 白名单卖家开放')
  bidding='manual'
  placements=[...document.querySelectorAll('.adPlace:checked')].map(x=>x.value)
  if(!placements.length)return fail('请至少选择一个广告位')
  enhancedBid=!!$('#adEnhanced').checked
  const recs=adKwRecs(shopIdx,items[0])
  ;[...document.querySelectorAll('#adKwTable tbody tr')].forEach((tr,i)=>{
   if(!placements.includes('search'))return
   if(tr.querySelector('.adKwOn').checked){const rec=recs[i];const bid=+tr.querySelector('.adKwBid').value||rec[2];keywords.push({kw:rec[0],match:tr.querySelector('.adKwMatch').value,bid:+bid.toFixed(2),suggest:rec[2],quality:rec[3],volume:rec[4],active:true})}
  })
  ;($('#adKwCustom').value||'').split(/[,，]/).map(x=>x.trim()).filter(Boolean).forEach(kw=>keywords.push({kw,match:'broad',bid:0.6,suggest:0.6,quality:6,volume:0,active:true}))
  if(placements.includes('search')&&!keywords.length)return fail('搜索位投放至少需要 1 个关键词：勾选系统推荐词或填写自定义关键词')
 }else{
  const b=document.querySelector('input[name=adBid]:checked')?.value||'auto'
  if(b==='custom'){
   bidding='custom_roas';roasTarget=+$('#adRoas').value
   if(!(roasTarget>0))return fail('自定义 ROAS 目标需大于 0')
   const rec=adRoasRec(shopIdx,items[0]||0)
   if(roasTarget>rec*1.25+0.0001)return fail(`目标 ROAS 高于系统推荐值（${rec}）的 125%，请下调后再创建`)
  }
 }
 // 预算
 const bm=document.querySelector('input[name=adBudgetMode]:checked')?.value||'daily'
 let dailyBudget=0
 if(bm==='daily'){dailyBudget=+$('#adBudget').value;if(!(dailyBudget>=1))return fail('每日预算需 ≥ 1')}
 else if(isManual)return fail('手动商品广告需设置每日预算')
 // 投放期
 const dm=document.querySelector('input[name=adDur]:checked')?.value||'none'
 let startAt='2026-12-17',endAt=''
 if(dm==='dates'){startAt=$('#adStart').value||'2026-12-17';endAt=$('#adEnd').value;if(!endAt)return fail('请选择结束日期');if(endAt<startAt)return fail('结束日期不能早于开始日期')}
 // 写入
 db.seq.ad=(db.seq.ad||1100)+1
 const id='AD'+db.seq.ad
 const c={id,shop:shopIdx,type,name,status:isManual?'投放中':'学习期',items,bidding,roasTarget,dailyBudget,startAt,endAt,placements,learning:!isManual,perf:{impressions:0,clicks:0,spend:0,gmv:0,orders:0},createdAt:nowStr(),updatedAt:nowStr(),createdBy:state.user,api:'create_manual_product_ads'}
 if(isShop){c.api='create_gms_product_campaign';c.productMode=items.length?'manual':'auto'}
 if(isManual){c.keywords=keywords;c.enhancedBid=enhancedBid}
 db.ads.campaigns.unshift(c)
 log(shopIdx,`新建广告计划（v2.ads.${c.api}） · ${name}（${id}）`,{adId:id})
 save();dialog.close();state.tab='自建广告';state.page=1;render();notify(`已创建广告计划 ${id}（${isManual?'投放中':'学习期'}）`)
}

function adDetailModal(id){
 const c=adDb().campaigns.find(x=>x.id===id);if(!c)return notify('未找到广告计划')
 const t=adType(c.type),x=adAgg([c],state.days),s=stores[c.shop],acc=adAcc(c.shop)
 const dmin=Math.min(state.days,14),labels=adDayLabels(dmin)
 const chart=(x.impressions||x.spend)?adChart({labels,aria:'计划日趋势',gid:'add',height:220,yFmt:money,series:[
  {name:'广告花费',values:adMetricSeries([c],dmin,'spend').now,type:'bar',color:'#c7c1fb'},
  {name:'广告成交额',values:adMetricSeries([c],dmin,'gmv').now,type:'line',color:'#6454ea',area:true}
 ]}):empty('该计划近周期暂无投放数据（新建 / 学习期起始日）')
 const prot=adProtection().list.find(p=>p.c.id===c.id)
 let html=`<div class="adNote"><b>${adIsApi(c.type)?'Open API 管理（v2.ads.*）':'仅卖家中心 · Open API 暂未开放'}</b><span>${adIsApi(c.type)?`创建 ${t.api} ｜ 管理 ${t.manage} ｜ 数据 ${t.perf}`:'该广告类型无 v2.ads.* 接口，创建 / 修改 / 暂停均在卖家中心完成；此处只读展示'}</span></div>`
 +`<div class="adFormHero"><div><b>${esc(c.name)}</b><small class="hintTxt">${c.id} · ${esc(t.label)}</small></div><div class="adFormShop">${storeLabel(s)}<small>${s.code} · 广告余额 ${money(acc.paid+acc.free)}${acc.status==='余额不足'?' · <span class="negative">余额不足</span>':''}</small></div></div>`
 html+=table(['字段','值'],[
  ['计划 ID',c.id],['广告类型',esc(t.label)],['店铺',storeLabel(s)],['推广商品',esc(adPromoText(c))],['竞价方式',esc(adBidText(c))],
  ['日预算',c.dailyBudget>0?money(c.dailyBudget)+' / 天':'不限额'],['投放期',c.startAt+(c.endAt?' – '+c.endAt:' 起（不限结束日期）')],['广告位',(c.placements||[]).map(p=>AD_PLACEMENT[p]||p).join('、')||'—'],
  ['状态',adState(c.status)+(prot?` <span class="hintTxt">ROAS 保障生效：阈值 ${prot.threshold}（目标 ×${Math.round(prot.rate*100)}%），近 7 天预计返 ${money(prot.rebate)}</span>`:'')],
  ['创建 / 更新',c.createdAt+' / '+(c.updatedAt||'—')+(c.note?`<div class="hintTxt">${esc(c.note)}</div>`:'')]
 ])
 if(c.type==='manual_product')html+=`<h4 class="formSec">关键词（${(c.keywords||[]).length} 个 · v2.ads.edit_manual_product_ad_keywords 维护）</h4>`+(c.keywords&&c.keywords.length?table(['关键词','匹配方式','我的出价（站点币种）','建议出价','质量分','月搜索量','状态'],c.keywords.map(k=>[esc(k.kw),k.match==='exact'?'精确匹配':'广泛匹配',k.bid.toFixed(2),k.suggest.toFixed(2),k.quality,k.volume?number(k.volume):'—',k.active?status('投放中'):status('已暂停',true)])):empty('该计划仅投放发现位（关联广告），未配置关键词'))
 if(c.type==='shop_gmv_max')html+=`<p class="hintTxt">选品方式：${c.productMode==='manual'?'手动指定（v2.ads.edit_gms_item_product_campaign）':'系统自动选品（每日更新，可在修改中改为手动）'}${c.productMode==='manual'&&(c.items||[]).length?' · 当前商品：'+esc(c.items.map(adItemName).join('、')):''}；被移出的商品可通过 v2.ads.list_gms_user_deleted_item 查询。</p>`
 html+=`<h4 class="formSec">近 ${state.days} 天表现（${c.type==='shop_gmv_max'?'v2.ads.get_gms_campaign_performance':'v2.ads.get_product_campaign_daily_performance'}）</h4>`
 +adStatRow([['曝光',number(x.impressions)],['点击',number(x.clicks)],['CTR',pct(x.ctr)],['CPC',adMoney2(x.cpc)],['花费',money(x.spend)],['广告成交额',money(x.gmv)],['广告订单',x.orders],['ROAS',x.roas.toFixed(2)]])
 +`<h4 class="formSec">近 ${dmin} 天花费与成交额</h4>`+chart
 +`<div class="actions">${adIsApi(c.type)?adBtn('优化广告','adOptimize',c.id,'primary','打开优化弹窗：查看诊断建议并一键调整预算 / 目标 ROAS / 状态'):''}${adIsApi(c.type)?adBtn('修改设置','adEdit',c.id,'text','打开修改弹窗：编辑该类型允许改的字段'):''}${adIsApi(c.type)?adBtn(c.status==='已暂停'?'恢复投放':'暂停投放','adToggle',c.id,'text',c.status==='已暂停'?'恢复为投放中（余额不足会被拦截）':'改为已暂停，停止继续扣费（可恢复）'):''}${adIsApi(c.type)?adBtn('删除计划','adDelete',c.id,'text','删除计划：已暂停 / 已结束可删除；投放中需先暂停（本地移除）'):''}<button data-action="close">关闭</button></div>`
 modal('广告计划详情 · '+c.id,html,true)
}
// 修改弹窗：按广告类型适配（手动商品广告重点是关键词；全站推广重点是竞价 / 预算 / 选品）
function adEditModal(id){
 const c=adDb().campaigns.find(x=>x.id===id);if(!c)return notify('未找到广告计划')
 if(!adIsApi(c.type))return modal('编辑受限','<p>该广告类型由卖家中心管理（Open API 暂未开放），不能在系统内修改；请前往卖家中心 Shopee Ads 操作。</p><div class="actions"><button data-action="close">知道了</button></div>')
 const isShop=c.type==='shop_gmv_max',isManual=c.type==='manual_product'
 const s=stores[c.shop],acc=adAcc(c.shop)
 const hero=`<div class="adFormHero"><div><b>${esc(c.name)}</b><small class="hintTxt">${c.id} · ${esc(adType(c.type).label)}</small></div><div class="adFormShop">${storeLabel(s)}<small>${s.code} · 广告余额 ${money(acc.paid+acc.free)}${acc.status==='余额不足'?' · <span class="negative">余额不足</span>':''}</small></div></div>`
 const statusSel=`<option value="__keep" selected>保持当前（${c.status}）</option>${['投放中','已暂停','已结束'].filter(x=>x!==c.status).map(x=>`<option value="${x}">${x}</option>`).join('')}`
 let body=''
 if(isManual){
  body+=`<div class="adNote"><b>v2.ads.edit_manual_product_ads + v2.ads.edit_manual_product_ad_keywords</b><span>手动商品广告可改：计划名称 / 每日预算 / 广告位 / 增强竞价 / 关键词（开启、匹配方式、出价、增删）/ 状态；推广商品不可更换。</span></div>`
  +`<h4 class="formSec">基础设置</h4><div class="adFormGrid"><label>计划名称<input id="aeName" value="${esc(c.name)}"></label><label>每日预算（CNY）<input id="aeBudget" type="number" min="1" value="${c.dailyBudget}"></label></div>`
  +`<div class="adField"><label class="adFieldTitle">广告位</label><div class="chkRow">${['search','discovery'].map(p=>`<label class="chk"><input type="checkbox" class="aePlace" value="${p}" ${(c.placements||[]).includes(p)?'checked':''}> ${AD_PLACEMENT[p]}</label>`).join('')}<label class="chk"><input type="checkbox" id="aeEnhanced" ${c.enhancedBid?'checked':''}> 增强竞价（最多 +50%）</label></div></div>`
  +`<div class="adFormGrid"><label>状态<select id="aeStatus">${statusSel}</select></label></div>`
  if(c.keywords&&c.keywords.length){
   body+=`<h4 class="formSec">关键词（${c.keywords.length} 个 · 修改后调用 v2.ads.edit_manual_product_ad_keywords）</h4><div class="wrap"><table><thead><tr><th>开启</th><th>关键词</th><th>匹配</th><th>建议出价</th><th>我的出价</th><th>质量分</th><th>月搜索量</th><th>移除</th></tr></thead><tbody>${c.keywords.map((k,i)=>`<tr class="aeKwRow" data-idx="${i}"><td><input type="checkbox" class="aeKwOn" ${k.active?'checked':''}></td><td>${esc(k.kw)}</td><td><select class="aeKwMatch"><option value="broad" ${k.match==='broad'?'selected':''}>广泛</option><option value="exact" ${k.match==='exact'?'selected':''}>精确</option></select></td><td>${k.suggest.toFixed(2)}</td><td><input class="aeKwBid" type="number" step="0.05" min="0.01" value="${k.bid.toFixed(2)}" style="width:84px"></td><td>${k.quality}</td><td>${k.volume?number(k.volume):'—'}</td><td>${adBtn('移除','adKwDel',i,'text','从本计划移除该关键词（点击底部「保存修改」后生效）')}</td></tr>`).join('')}</tbody></table></div><label>新增关键词（英文逗号分隔，广泛匹配，出价 0.60）<input id="aeKwNew" placeholder="e.g. cheap earbuds"></label>`
  }else body+=`<h4 class="formSec">关键词</h4>`+empty('该计划仅投放发现位（关联广告），未配置关键词；如需关键词请开启搜索位并新增')
 }else{
  const rec=adRoasRec(c.shop,(c.items||[])[0]||0)
  body+=`<div class="adNote"><b>${isShop?'v2.ads.edit_gms_product_campaign + edit_gms_item_product_campaign':'v2.ads.edit_manual_product_ads'}</b><span>${isShop?'可改：计划名称 / 竞价方式与目标 ROAS / 每日预算 / 结束日期 / 选品方式 / 状态。':'可改：计划名称 / 竞价方式与目标 ROAS / 每日预算 / 结束日期 / 状态；推广商品创建后不可更换，需换商品请暂停后新建。'}</span></div>`
  +`<h4 class="formSec">基础设置</h4><div class="adFormGrid"><label>计划名称<input id="aeName" value="${esc(c.name)}"></label><label>竞价方式<select id="aeBid"><option value="auto_roas" ${c.bidding!=='custom_roas'?'selected':''}>自动出价（roas_target=0）</option><option value="custom_roas" ${c.bidding==='custom_roas'?'selected':''}>自定义 ROAS 目标</option></select></label></div>`
  +`<div class="adFormGrid"><label id="aeRoasBox" ${c.bidding==='custom_roas'?'':'hidden'}>目标 ROAS（系统推荐 ${rec}）<input id="aeRoas" type="number" step="0.1" min="0.1" value="${c.roasTarget||rec}"><small class="hintTxt">仅「自定义 ROAS 目标」生效；高于推荐值 125% 会被拦截</small></label><label>每日预算（CNY，0 = 不限额）<input id="aeBudget" type="number" min="0" value="${c.dailyBudget}"></label></div>`
  +`<div class="adFormGrid"><label>结束日期（留空 = 不限）<input id="aeEnd" type="date" value="${c.endAt||''}"></label><label>状态<select id="aeStatus">${statusSel}</select></label></div>`
  if(isShop)body+=`<h4 class="formSec">选品方式（v2.ads.edit_gms_item_product_campaign）</h4><div class="chkRow"><label class="chk"><input type="radio" name="aeMode" value="auto" ${c.productMode!=='manual'?'checked':''}> 系统自动选品（每日更新）</label><label class="chk"><input type="radio" name="aeMode" value="manual" ${c.productMode==='manual'?'checked':''}> 手动指定商品</label></div><div class="adPickGrid" id="aeItemBox" ${c.productMode==='manual'?'':'hidden'}>${adItemCards(c.shop,c.items||[],'aeItem',true,c.id)}</div><p class="hintTxt">改为手动后只推广勾选商品；被移除的商品进入 v2.ads.list_gms_user_deleted_item。</p>`
  else body+=`<div class="adField"><label class="adFieldTitle">推广商品</label><p class="hintTxt">${esc(adPromoText(c))} · 商品清单创建后不可修改，如需更换请暂停后新建计划。</p></div>`
 }
 body+=`<p id="adHint" class="danger"></p><div class="actions">${adBtn('取消','adClose','','text','关闭弹窗，不保存修改')}<button class="adBtn adBtnPri" data-act="adSave" data-key="${c.id}" title="按该类型对应的 v2.ads.* 编辑接口保存修改并写操作记录">保存修改</button></div>`
 modal('修改广告计划 · '+c.id,`<div class="adForm">${hero}${body}</div>`,true)
}
function adSaveAction(id){
 const c=adDb().campaigns.find(x=>x.id===id);if(!c)return
 const hint=$('#adHint'),fail=m=>{if(hint)hint.textContent=m}
 const name=$('#aeName').value.trim();if(!name)return fail('请填写计划名称')
 if(db.ads.campaigns.some(x=>x.shop===c.shop&&x.id!==c.id&&x.name===name))return fail('该店铺已有同名广告计划，请换一个名称')
 const statusSel=$('#aeStatus').value,changes=[]
 if(name!==c.name){c.name=name;changes.push('名称')}
 if(statusSel!=='__keep'&&statusSel!==c.status){
  if(c.status==='已结束')return fail('已结束的计划不可重新开启，请新建计划')
  if(statusSel==='投放中'&&adAcc(c.shop).status==='余额不足')return fail('广告余额不足，请先充值后再恢复投放')
  c.status=statusSel;changes.push('状态→'+statusSel)
 }
 let api='edit_manual_product_ads'
 if(c.type==='manual_product'){
  const budget=+$('#aeBudget').value;if(!(budget>=1))return fail('每日预算需 ≥ 1')
  if(budget!==c.dailyBudget){c.dailyBudget=budget;changes.push('日预算')}
  const places=[...document.querySelectorAll('.aePlace:checked')].map(x=>x.value)
  if(!places.length)return fail('请至少选择一个广告位')
  if(places.slice().sort().join()!==(c.placements||[]).slice().sort().join()){c.placements=places;changes.push('广告位')}
  const en=!!$('#aeEnhanced').checked
  if(en!==!!c.enhancedBid){c.enhancedBid=en;changes.push('增强竞价')}
  const rows=[...document.querySelectorAll('.aeKwRow')]
  let kwChanged=rows.length!==(c.keywords||[]).length,kwErr=''
  const nextKws=[]
  rows.forEach(tr=>{
   const k=c.keywords[+tr.dataset.idx];if(!k)return
   const box=tr.querySelector('.aeKwOn'),bid=+tr.querySelector('.aeKwBid').value||k.bid,match=tr.querySelector('.aeKwMatch').value
   if(!(bid>0)){kwErr='关键词「'+k.kw+'」出价需大于 0';return}
   if(box.checked!==k.active||Math.abs(bid-k.bid)>1e-9||match!==k.match)kwChanged=true
   nextKws.push({...k,active:box.checked,bid:+bid.toFixed(2),match})
  })
  if(kwErr)return fail(kwErr)
  const nw=($('#aeKwNew')?.value||'').split(/[,，]/).map(x=>x.trim()).filter(Boolean)
  if(nw.length){nextKws.push(...nw.map(kw=>({kw,match:'broad',bid:0.6,suggest:0.6,quality:6,volume:0,active:true})));kwChanged=true}
  if(kwChanged){c.keywords=nextKws;changes.push('关键词（'+nextKws.length+' 个）');api='edit_manual_product_ad_keywords'}
 }else{
  const bid=$('#aeBid').value,roas=+$('#aeRoas').value,budget=+$('#aeBudget').value,end=$('#aeEnd').value||''
  if(bid==='custom_roas'&&!(roas>0))return fail('自定义 ROAS 目标需大于 0')
  if(!(budget>=0))return fail('每日预算不合法')
  const rec=adRoasRec(c.shop,(c.items||[])[0]||0)
  if(bid==='custom_roas'&&roas>rec*1.25+0.0001)return fail(`目标 ROAS 高于系统推荐值（${rec}）的 125%，请下调`)
  const newRoas=bid==='custom_roas'?roas:0
  if(c.bidding!==bid||Math.abs((c.roasTarget||0)-newRoas)>1e-9||c.dailyBudget!==budget||(c.endAt||'')!==end){c.bidding=bid;c.roasTarget=newRoas;c.dailyBudget=budget;c.endAt=end;changes.push('竞价 / 预算 / 投放期')}
  api=c.type==='shop_gmv_max'?'edit_gms_product_campaign':'edit_manual_product_ads'
  if(c.type==='shop_gmv_max'){
   const mode=document.querySelector('input[name=aeMode]:checked')?.value||'auto'
   const items=[...document.querySelectorAll('.aeItem:checked')].map(x=>+x.value)
   if(mode==='manual'&&!items.length)return fail('手动指定商品时请至少选择 1 个商品')
   const changed=mode!==(c.productMode||'auto')||(mode==='manual'&&items.slice().sort().join()!==(c.items||[]).slice().sort().join())
   if(changed){c.productMode=mode;c.items=mode==='manual'?items:[];changes.push('选品');api='edit_gms_item_product_campaign'}
  }
 }
 if(!changes.length)return fail('没有改动')
 c.updatedAt=nowStr()
 log(c.shop,`修改广告计划（v2.ads.${api}） · ${c.name}（${c.id}）：${changes.join('、')}`,{adId:c.id})
 save();dialog.close();render();notify('已保存：'+changes.join('、'))
}
// ================= 优化广告（诊断建议 → 一键应用） =================
function adOptPlan(c){
 // 根据近周期表现给出可执行的优化动作；返回 {budget, bid, roas, status, notes[]}
 const days=state.days,x=adRange(c,days),roas=x.roas
 const rec=adRoasRec(c.shop,(c.items||[])[0]||0)
 const out={budget:c.dailyBudget,bid:c.bidding,roas:c.roasTarget,status:c.status,notes:[],api:'edit_manual_product_ads'}
 const avg=x.spend/days
 if(c.status==='学习期'){out.notes.push('计划处于学习期（约 7 天）：不建议频繁调整预算或目标 ROAS，系统需要时间完成冷启动。');return out}
 if(c.status==='已暂停'||c.status==='已结束'){out.notes.push('计划已'+(c.status==='已暂停'?'暂停':'结束')+'：'+(c.status==='已暂停'?'确认问题已处理后可直接「恢复投放」。':'已结束计划不可恢复，只能查看或删除。'));return out}
 // 余额不足：先充值
 if(adAcc(c.shop).status==='余额不足'){out.notes.push('店铺广告余额不足（'+money(adAcc(c.shop).paid+adAcc(c.shop).free)+'）：先充值，投放才能恢复。');out.status='已暂停';return out}
 if(c.bidding==='custom_roas'&&c.roasTarget>0&&roas<c.roasTarget*.8){
  out.roas=Math.max(1,+(roas*1.1).toFixed(1));out.notes.push(`实际 ROAS ${roas.toFixed(2)} 低于目标 ${c.roasTarget} 的 80%：把目标 ROAS 下调到 ${out.roas}（当前实际 ×1.1，先让计划稳定拿量；若改回自动出价则 roas_target=0）。`)
  if(c.dailyBudget>0&&avg>=c.dailyBudget*.95){out.budget=Math.max(1,Math.round(c.dailyBudget*.8));out.notes.push(`日均花费已打满日预算，同步把日预算从 ${money(c.dailyBudget)} 下调到 ${money(out.budget)}，控制亏损。`)}
 }else if(c.bidding==='custom_roas'&&c.roasTarget>0&&roas<c.roasTarget){
  out.roas=+Math.max(1,roas*.95).toFixed(1);out.notes.push(`实际 ROAS ${roas.toFixed(2)} 略低于目标 ${c.roasTarget}（≥ 目标 ×80%）：把目标 ROAS 小幅校准到 ${out.roas}（实际 ×0.95），避免系统为追高目标持续压量；通常只需小幅调整，不建议一次下调超过 20%。`)
 }else if(c.dailyBudget>0&&avg>=c.dailyBudget*.95&&roas>=(c.roasTarget||2.5)*.9){
  out.budget=Math.round(c.dailyBudget*1.2);out.notes.push(`日均花费 ${money(avg)} 已接近日预算 ${money(c.dailyBudget)} 且 ROAS ${roas.toFixed(2)} 达标：把日预算上调到 ${money(out.budget)}（+20%）争取更多成交。`)
 }else if(roas<2.5&&x.spend>0){
  out.budget=c.dailyBudget>0?Math.max(1,Math.round(c.dailyBudget*.8)):c.dailyBudget;out.bid='custom_roas';out.roas=rec;out.notes.push(`ROAS ${roas.toFixed(2)} 偏低：日预算下调到 ${money(out.budget)}（−20%），竞价改为自定义 ROAS（目标 ${rec}，系统推荐值），让系统按成交额优化。`)
 }else if(x.impressions>=20000&&x.ctr<.012){
  out.notes.push(`CTR ${pct(x.ctr)} 偏低：素材与关键词问题为主，建议先到「修改」优化主图 / 标题或关键词出价；这里可先下载为暂停观察。`);out.api='edit_manual_product_ads'
 }else{
  out.notes.push('近期表现正常，暂无参数需要调整；可保持观察或到「修改」微调预算。')
 }
 if(c.type==='shop_gmv_max')out.api='edit_gms_product_campaign'
 return out
}
function adOptimizeModal(id){
 const c=adDb().campaigns.find(x=>x.id===id);if(!c)return notify('未找到广告计划')
 if(!adIsApi(c.type))return notify('该广告类型无 Open API，请到卖家中心优化')
 const o=adOptPlan(c),days=state.days,x=adRange(c,days)
 const diff=[c.dailyBudget!==o.budget?`日预算 ${c.dailyBudget>0?money(c.dailyBudget):'不限额'} → <b>${o.budget>0?money(o.budget):'不限额'}</b>`:'',c.bidding!==o.bid?`竞价方式 ${adBidText(c)} → <b>${o.bid==='custom_roas'?'自定义 ROAS 目标 '+o.roas:'自动出价'}</b>`:(o.bid==='custom_roas'&&Math.abs((c.roasTarget||0)-o.roas)>1e-9?`目标 ROAS ${c.roasTarget||'—'} → <b>${o.roas}</b>`:''),c.status!==o.status?`状态 ${c.status} → <b>${o.status}</b>`:''].filter(Boolean)
 const cur=table(['当前表现','值'],[['近 '+days+' 天花费',money(x.spend)],['广告成交额',money(x.gmv)],['ROAS / 目标',x.roas.toFixed(2)+' / '+(c.roasTarget>0?c.roasTarget:'自动')],['CTR / CPC',pct(x.ctr)+' / '+adMoney2(x.cpc)],['日均花费 / 日预算',money(x.spend/days)+' / '+(c.dailyBudget>0?money(c.dailyBudget):'不限额')]])
 const body=`<div class="adNote"><b>优化广告 · 基于近 ${days} 天表现</b><span>所有调整都按该类型对应的 v2.ads.* 编辑接口落库并写入操作记录；应用前请确认。需要加余额时先「去充值」，其余参数可随时在「修改」里再改。</span></div>
 ${cur}
 <h4 class="formSec">诊断与建议</h4>
 <ul class="adOptNotes">${o.notes.map(n=>`<li>${esc(n)}</li>`).join('')}</ul>
 <h4 class="formSec">将应用的变更</h4>
 ${diff.length?`<ul class="adOptNotes adOptDiff"><li>${diff.join('</li><li>')}</li></ul>`:'<p class="hintTxt">当前没有需要应用的参数变更。</p>'}
 ${adAcc(c.shop).status==='余额不足'?`<p class="hintTxt">店铺广告余额不足，建议先充值再恢复投放。</p>`:''}
 <div class="actions">${adAcc(c.shop).status==='余额不足'?adBtn('去充值','adTopUp',c.shop,'primary','打开充值弹窗'):''}${diff.length?`<button class="adBtn adBtnPri" data-act="adOptimizeApply" data-key="${c.id}" title="把上面的变更按 ${o.api} 口径一次性保存">应用建议</button>`:''}${adIsApi(c.type)?adBtn('去修改','adEdit',c.id,'text','打开完整修改弹窗，可手动改任意可改字段'):''}<button data-action="close">关闭</button></div>`
 modal('优化广告 · '+c.id+' · '+c.name,body,true)
}
function adOptimizeApplyAction(id){
 const c=adDb().campaigns.find(x=>x.id===id);if(!c)return notify('未找到广告计划')
 const o=adOptPlan(c),ch=[]
 if(c.dailyBudget!==o.budget){c.dailyBudget=o.budget;ch.push('日预算→'+(o.budget>0?money(o.budget):'不限额'))}
 if(c.bidding!==o.bid||Math.abs((c.roasTarget||0)-o.roas)>1e-9){c.bidding=o.bid;c.roasTarget=o.roas;ch.push('竞价→'+(o.bid==='custom_roas'?'自定义 ROAS '+o.roas:'自动出价'))}
 if(c.status!==o.status){if(o.status==='投放中'&&adAcc(c.shop).status==='余额不足')return notify('广告余额不足，无法恢复投放');c.status=o.status;ch.push('状态→'+o.status)}
 if(!ch.length)return notify('没有需要应用的变更')
 c.updatedAt=nowStr()
 log(c.shop,`优化广告计划（v2.ads.${o.api}） · ${c.name}（${c.id}）：${ch.join('、')}`,{adId:c.id})
 save();dialog.close();render();notify('已应用优化：'+ch.join('、'))
}
// ================= 删除广告计划（本地移除；Open API 无 delete 接口） =================
function adDeleteModal(id){
 const c=adDb().campaigns.find(x=>x.id===id);if(!c)return notify('未找到广告计划')
 if(!adIsApi(c.type))return modal('删除受限','<p>该广告类型由卖家中心管理，不能在系统内删除。</p><div class="actions"><button data-action="close">知道了</button></div>')
 const active=['投放中','学习期'].includes(c.status)
 const body=`<div class="adNote"><b>删除广告计划 · 本地移除</b><span>Shopee Open Platform v2.ads.* 没有删除 / 撤销计划的接口，真实场景只能在卖家中心暂停或结束投放。本 Demo 的「删除」仅从本地演示数据中移除该计划（同时不再出现在列表、效果分析、诊断与 ROAS 保障中），并写入操作记录。</span></div>
 <p>计划：<b>${esc(c.name)}</b>（${c.id} · ${adTypeShort(c.type)} · ${c.status}）</p>
 ${active?`<p class="negative">该计划当前为「${c.status}」，正在投放或处于学习期：请先在列表中「暂停投放」，再执行删除。</p><div class="actions">${adBtn('去暂停','adToggle',c.id,'primary','先把计划改为已暂停，再回来删除')}<button data-action="close">关闭</button></div>`:`<p class="hintTxt">删除后不可恢复（本地演示；不影响卖家中心真实计划）。</p><div class="actions">${adBtn('取消','adClose','','text','不删除，关闭弹窗')}<button class="adBtn adBtnDanger" data-act="adDeleteDo" data-key="${c.id}" title="从本地演示数据中移除该计划并写操作记录">确认删除</button></div>`}`
 modal('删除广告计划 · '+c.id,body,true)
}
function adDeleteDoAction(id){
 const c=adDb().campaigns.find(x=>x.id===id);if(!c)return
 if(!adIsApi(c.type))return notify('该广告类型无 Open API，请到卖家中心处理')
 if(['投放中','学习期'].includes(c.status))return notify('投放中 / 学习期计划需先暂停再删除')
 db.ads.campaigns=db.ads.campaigns.filter(x=>x.id!==id)
 log(c.shop,`删除广告计划（本地移除；Open API 无 delete 接口） · ${c.name}（${c.id}）`,{adId:c.id})
 save();dialog.close();render();notify('已移除广告计划 '+id)
}
function adToggleAction(id){
 const c=adDb().campaigns.find(x=>x.id===id);if(!c)return
 if(!adIsApi(c.type))return notify('该类型无 Open API，请在卖家中心操作')
 if(c.status==='已结束')return notify('已结束的计划不可恢复，请新建计划')
 const acc=adAcc(c.shop)
 if(c.status==='已暂停'&&acc.status==='余额不足')return modal('无法恢复投放',`<p>${esc(stores[c.shop].name)} 广告余额不足（${money(acc.paid+acc.free)}），系统会在余额不足时暂停扣费。请先充值，再恢复投放。</p><div class="actions">${adBtn('去充值','adTopUp',c.shop,'primary','给该店铺广告钱包充值')}<button data-action="close">取消</button></div>`)
 const to=c.status==='已暂停'?'投放中':'已暂停'
 c.status=to;c.updatedAt=nowStr()
 const api=c.type==='shop_gmv_max'?'edit_gms_product_campaign':'edit_manual_product_ads'
 log(c.shop,`${to==='已暂停'?'暂停':'恢复'}广告计划（v2.ads.${api}） · ${c.name}（${c.id}）`,{adId:c.id})
 save();try{dialog.close()}catch(_){};render();notify(`已${to==='已暂停'?'暂停':'恢复'} ${c.id}`)
}

// ================= 平台活动 =================
function adActMeta(act){
 const sn=act.shops.map(i=>stores[i].name).join('、')
 if(act.kind==='sales_boost')return`报名 ${act.enrollFrom}–${act.enrollTo} · 生效 ${act.runFrom}–${act.runTo} · 适用店铺：${sn} · 报名确认后不可取消，将开启 Auto Top-Up (Sales) 并覆盖 / 创建店铺全站推广`
 if(act.kind==='mission')return`活动期 ${act.runFrom}–${act.runTo} · 达标线 ${money(act.target)} 广告花费 → 奖励 ${money(act.reward)} 免费广告金 · 适用店铺：${sn}`
 return`报名 ${act.enrollFrom}–${act.enrollTo} · 活动期 ${act.runFrom}–${act.runTo} · 目标 ${money(act.target)} 广告花费 → 奖励 ${money(act.reward)} 广告金 · 适用店铺：${sn}`
}
function adProgressBar(ratio){
 const p=Math.max(0,Math.min(100,Math.round(ratio*100)))
 return`<div class="adProg" role="progressbar" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100"><i style="width:${p}%"></i></div>`
}
function adEnrollProgress(act,e){
 if(act.kind==='sales_boost'){
  const st=e.settings||{}
  return`Auto Top-Up (Sales) ${st.atuRate??adAcc(e.shop).atuSalesRate??0}% · 店铺全站推广日预算 ${money(st.budget||0)} / 天 · 目标 ROAS ${st.roasTarget>0?st.roasTarget:'自动'}${st.keep?' · 活动后续用':''}`
 }
 const spend=adSpendFrom(e.shop,act.runFrom),ratio=act.target?spend/act.target:0
 return`已花费 ${money(spend)} / 目标 ${money(act.target)}（${Math.min(100,Math.round(ratio*100))}%）${adProgressBar(ratio)}`
}
function adEnrollOps(act,e,st){
 if(act.kind==='sales_boost')return adBtn('调整设置','adAdjust',e.id,'soft','调整大促增量包：Auto Top-Up (Sales) 费率、店铺全站推广预算与目标 ROAS')
 if(st==='可领取')return adBtn('领取奖励','adClaim',e.id,'primary','领取达标奖励：发放免费广告金到赠送余额并写流水')
 if(st==='已领取')return'<span class="hintTxt">已发放至赠送广告金</span>'
 return'<span class="hintTxt">达标后可领取</span>'
}
function adEnrollSection(act){
 const ens=adDb().enrollments.filter(e=>e.actId===act.id&&adInScope(e.shop))
 const avail=act.shops.filter(i=>adInScope(i)&&!adDb().enrollments.some(e=>e.actId===act.id&&e.shop===i))
 let meta=esc(adActMeta(act));act.shops.forEach(i=>{const nm=esc(stores[i].name);meta=meta.split(nm).join(`<span class="adSn">${nm}</span>`)})
 let body=`<p class="hintTxt">${esc(act.brief)}</p><p class="hintTxt adActMeta">${meta}</p>`
 const ePg=adSlice(ens,'act_'+act.id)
 body+=ens.length?table(['报名 ID','店铺','状态','报名时间','我的设置 / 进度','操作'],ePg.rows.map(e=>{const st=adEnrollStatus(act,e);return[e.id,storeLabel(stores[e.shop]),status(st,st==='可领取'),e.joinedAt,`<div class="adWrapTxt">${adEnrollProgress(act,e)}</div>`,adEnrollOps(act,e,st)]}))+adPager(ens.length,'act_'+act.id,'条报名'):empty('当前范围暂无报名记录'+(avail.length?'，可点击「报名参加」模拟卖家中心报名':''))
 return section(act.name,body,`<span class="adCardOps">${avail.length?adBtn('报名参加','adJoin',act.id,'primary','打开报名弹窗（仅卖家中心，本地模拟）'):''}${adBtn('活动规则','adRule',act.id,'text','查看该活动的报名时间、生效时间与规则')}</span>`)
}
function adRoaSection(act){
 const prot=adProtection()
 const rows=prot.list.map(x=>{
  const short=x.orders<25
  return[`<b>${esc(x.c.name)}</b><div class="hintTxt">${x.c.id} · ${adTypeShort(x.c.type)}</div>`,storeLabel(stores[x.c.shop]),x.c.roasTarget,x.roas.toFixed(2),`${(x.threshold).toFixed(2)}（目标 ×${Math.round(x.rate*100)}%）${short?'<div class="hintTxt">周转化 '+x.orders+' 单（需 ≥25）</div>':''}`,x.rebate>0?money(x.rebate):'—',x.rebate>0?status('本周可返',true):(short?status('转化不足',true):status('未触发'))]
 })
 const body=adStatRow([['保障生效计划',prot.list.length],['近 7 天应返 1:1 广告金',money(prot.rebate7)],['累计已返（演示）',money(prot.total)],['返款有效期','180 天']])
 +`<p class="hintTxt">${esc(act.brief)}</p>`
 +(rows.length?table(['广告计划','店铺','目标 ROAS','近 7 天实际 ROAS','保障阈值','近 7 天返款','状态'],adSlice(rows,'roa').rows)+adPager(rows.length,'roa','个计划'):empty('当前没有处于投放中的全站推广自定义 ROAS 计划'))
 return section(act.name,body,adBtn('返款公式与规则','adRule',act.id,'text','查看 ROAS 保障的计算公式、阈值与条件'))
}
function adActivitiesTab(){
 let html=adCal('<b>平台活动 · 仅卖家中心参与（Open API 无接口）</b><span>大促增量包：Marketing Center → Campaigns → Available Campaigns ｜ 广告任务：Shopee Ads → 广告任务 / Ads Mission ｜ ROAS 保障（1:1 免费广告金）：对符合条件的全站推广自定义 ROAS 计划自动生效 ｜ v2.ads.* 只能查询余额、开关、计划与效果，不能报名、领奖或修改活动设置</span>')
 AD_ACTIVITIES.forEach(act=>{html+=act.kind==='roas_protection'?adRoaSection(act):adEnrollSection(act)})
 return html
}
function adJoinModal(actId){
 const act=AD_ACTIVITIES.find(a=>a.id===actId);if(!act)return
 const avail=act.shops.filter(i=>adInScope(i)&&!adDb().enrollments.some(e=>e.actId===act.id&&e.shop===i))
 if(!avail.length)return notify('当前范围没有可报名的店铺')
 const blocked=[]
 const opts=avail.map(i=>{
  const ac=adAcc(i)
  if(act.kind==='sales_boost'&&ac.status==='余额不足'){blocked.push(stores[i].name);return''}
  const extra=act.kind==='mission'||act.kind==='incentive'?` · 目前已花费 ${money(adSpendFrom(i,act.runFrom))}`:''
  return`<option value="${i}">${esc(stores[i].name)}（${stores[i].code}${extra}）</option>`
 }).join('')
 if(!opts)return modal('暂不可报名',`<p>${esc(blocked.join('、'))} 广告余额不足，请先充值后再报名。</p><div class="actions"><button data-action="close">关闭</button></div>`)
 let fields=''
 if(act.kind==='sales_boost'){
  fields=`<label>店铺<select id="ajShop">${opts}</select></label>
  <label>Auto Top-Up (Sales) 费率（销售额的 1%–10%）<input id="ajAtu" type="number" min="1" max="10" step="1" value="5"></label>
  <label>店铺全站推广 · 每日预算（CNY）<input id="ajBudget" type="number" min="1" step="1" value="150"></label>
  <label>店铺全站推广 · 目标 ROAS（0 = 自动出价）<input id="ajRoas" type="number" step="0.1" min="0" value="4.0"></label>
  <label class="chk"><input type="checkbox" id="ajKeep" checked> 活动结束后保留设置继续投放</label>
  <p class="hintTxt">报名确认后不可取消；若店铺已有店铺全站推广（如暮光生活馆 AD1003），其日预算与目标 ROAS 将被覆盖；没有的会自动创建（调用 v2.ads.create_gms_product_campaign 口径）。</p>`
 }else{
  fields=`<label>店铺<select id="ajShop">${opts}</select></label>
  <p class="hintTxt">${act.kind==='incentive'?'活动期':'活动期'} ${act.runFrom}–${act.runTo} · 目标 ${money(act.target)} 广告花费，达标后奖励 ${money(act.reward)} 广告金。</p>`
 }
 modal('报名平台活动 · '+act.tag,`<div class="adNote"><b>仅卖家中心 · Open API 无报名接口</b><span>${act.kind==='sales_boost'?'报名入口：Marketing Center → Campaigns → Available Campaigns。报名会同时设置 Auto Top-Up (Sales) 与店铺全站推广（Shop GMV Max）。':'报名入口：Marketing Center → Campaigns。本 Demo 本地模拟报名结果。'}</span></div>
 <p class="hintTxt">${esc(act.name)}</p>${fields}${blocked.length?`<p class="hintTxt">以下店铺因广告余额不足暂不可报名：${esc(blocked.join('、'))}</p>`:''}<p id="adHint" class="danger"></p>
 <div class="actions">${adBtn('取消','adClose','','text','关闭弹窗')}<button class="adBtn adBtnPri" data-act="adJoinDo" data-key="${act.id}" title="确认报名：按卖家中心口径创建报名并写入操作记录">确认报名</button></div>`,true)
}
function adJoinDoAction(actId){
 const act=AD_ACTIVITIES.find(a=>a.id===actId);if(!act)return
 const shopIdx=+$('#ajShop').value
 if(adDb().enrollments.some(e=>e.actId===actId&&e.shop===shopIdx))return notify('该店铺已报名此活动')
 db.seq.en=(db.seq.en||1100)+1
 const en={id:'EN'+db.seq.en,actId,shop:shopIdx,status:act.kind==='sales_boost'?'已报名':'进行中',joinedAt:nowStr(),settings:{}}
 if(act.kind==='sales_boost'){
  const atu=+$('#ajAtu').value,budget=+$('#ajBudget').value,roas=+$('#ajRoas').value,keep=!!$('#ajKeep').checked
  if(!(atu>=1&&atu<=10))return $('#adHint').textContent='Auto Top-Up (Sales) 费率需在 1%–10%'
  if(!(budget>=1))return $('#adHint').textContent='店铺全站推广每日预算需 ≥ 1'
  if(!(roas>=0))return $('#adHint').textContent='ROAS 目标不合法'
  en.settings={atuRate:atu,budget,roasTarget:roas,keep}
  const acc=adAcc(shopIdx);acc.atuSalesRate=atu;acc.autoTopUp=true
  const ex=adDb().campaigns.find(c=>c.shop===shopIdx&&c.type==='shop_gmv_max'&&c.status!=='已结束')
  if(ex){
   ex.dailyBudget=budget;ex.bidding=roas>0?'custom_roas':'auto_roas';ex.roasTarget=roas;ex.updatedAt=nowStr()
   log(shopIdx,`大促增量包覆盖店铺全站推广设置（v2.ads.edit_gms_product_campaign） · ${ex.name}（${ex.id}）日预算 ${money(budget)} / 目标 ROAS ${roas>0?roas:'自动'}`,{adId:ex.id})
  }else{
   db.seq.ad=(db.seq.ad||1100)+1;const nid='AD'+db.seq.ad
   db.ads.campaigns.unshift({id:nid,shop:shopIdx,type:'shop_gmv_max',name:stores[shopIdx].name+' · 店铺全站推广（大促增量包）',status:'学习期',items:[],productMode:'auto',bidding:roas>0?'custom_roas':'auto_roas',roasTarget:roas,dailyBudget:budget,startAt:'2026-12-18',endAt:'',placements:['all'],learning:true,perf:{impressions:0,clicks:0,spend:0,gmv:0,orders:0},createdAt:nowStr(),updatedAt:nowStr(),createdBy:state.user,api:'create_gms_product_campaign'})
   log(shopIdx,`大促增量包创建店铺全站推广（v2.ads.create_gms_product_campaign） · ${stores[shopIdx].name}（${nid}）`,{adId:nid})
  }
 }
 adDb().enrollments.unshift(en)
 log(shopIdx,`报名平台广告活动「${act.name}」（卖家中心，Open API 无接口）`,{actId:act.id})
 save();dialog.close();state.tab='平台活动';state.page=1;render();notify('已报名：'+act.name)
}
function adAdjustModal(enId){
 const e=adDb().enrollments.find(x=>x.id===enId);if(!e)return
 const act=AD_ACTIVITIES.find(a=>a.id===e.actId)
 if(!act||act.kind!=='sales_boost')return notify('仅大促增量包报名支持调整设置')
 const s=e.settings||{},acc=adAcc(e.shop)
 modal('调整大促增量包设置 · '+stores[e.shop].name,`<div class="adNote"><b>仅卖家中心 · Open API 无活动设置接口</b><span>调整后将同步修改该店铺 Auto Top-Up (Sales) 费率与店铺全站推广（Shop GMV Max）的日预算 / 目标 ROAS（对应 v2.ads.edit_gms_product_campaign 口径）。</span></div>
 <label>Auto Top-Up (Sales) 费率（1%–10%）<input id="ajAtu" type="number" min="1" max="10" step="1" value="${s.atuRate??acc.atuSalesRate??5}"></label>
 <label>店铺全站推广 · 每日预算（CNY）<input id="ajBudget" type="number" min="1" step="1" value="${s.budget||150}"></label>
 <label>店铺全站推广 · 目标 ROAS（0 = 自动出价）<input id="ajRoas" type="number" step="0.1" min="0" value="${s.roasTarget??0}"></label>
 <label class="chk"><input type="checkbox" id="ajKeep" ${s.keep?'checked':''}> 活动结束后保留设置继续投放</label>
 <p id="adHint" class="danger"></p><div class="actions">${adBtn('取消','adClose','','text','关闭弹窗')}<button class="adBtn adBtnPri" data-act="adAdjustSave" data-key="${e.id}" title="保存活动设置并同步到店铺全站推广">保存设置</button></div>`,true)
}
function adAdjustSaveAction(enId){
 const e=adDb().enrollments.find(x=>x.id===enId);if(!e)return
 const atu=+$('#ajAtu').value,budget=+$('#ajBudget').value,roas=+$('#ajRoas').value,keep=!!$('#ajKeep').checked
 if(!(atu>=1&&atu<=10))return $('#adHint').textContent='Auto Top-Up (Sales) 费率需在 1%–10%'
 if(!(budget>=1))return $('#adHint').textContent='店铺全站推广每日预算需 ≥ 1'
 if(!(roas>=0))return $('#adHint').textContent='ROAS 目标不合法'
 e.settings={atuRate:atu,budget,roasTarget:roas,keep}
 const acc=adAcc(e.shop);acc.atuSalesRate=atu
 const g=adDb().campaigns.find(c=>c.shop===e.shop&&c.type==='shop_gmv_max'&&c.status!=='已结束')
 if(g){g.dailyBudget=budget;g.bidding=roas>0?'custom_roas':'auto_roas';g.roasTarget=roas;g.updatedAt=nowStr()}
 log(e.shop,`调整大促增量包设置（卖家中心 + v2.ads.edit_gms_product_campaign） · Auto Top-Up (Sales) ${atu}% / 预算 ${money(budget)} / ROAS ${roas>0?roas:'自动'}`)
 save();dialog.close();render();notify('已保存活动设置')
}
function adClaimAction(enId){
 const e=adDb().enrollments.find(x=>x.id===enId);if(!e)return
 const act=AD_ACTIVITIES.find(a=>a.id===e.actId)
 const st=adEnrollStatus(act,e)
 if(st!=='可领取')return notify('当前不可领取（'+st+'）')
 e.status='已领取'
 const acc=adAcc(e.shop);acc.free=+(acc.free+act.reward).toFixed(2)
 adDb().ledger.unshift({time:nowStr(),shop:e.shop,type:'任务奖励',amount:act.reward,balance:+(acc.paid+acc.free).toFixed(2),note:act.name+' 达标奖励（180 天有效）'})
 log(e.shop,`领取平台广告活动奖励（卖家中心，Open API 无接口） · ${act.name} +${money(act.reward)} 免费广告金`,{actId:act.id})
 save();render();notify('已领取 '+money(act.reward)+' 免费广告金（已计入赠送广告金）')
}
function adRuleModal(actId){
 const act=AD_ACTIVITIES.find(a=>a.id===actId);if(!act)return
 modal('活动规则 · '+act.tag,`<p class="hintTxt">${esc(act.name)}</p><p>${esc(act.brief)}</p><ol>${(act.rules||[]).map(r=>`<li style="margin:6px 0;font-size:13px;color:#44506a">${esc(r)}</li>`).join('')}</ol><div class="actions"><button data-action="close">知道了</button></div>`,true)
}
function adRoaDetailModal(){
 const prot=adProtection()
 const rows=prot.list.map(x=>[`<b>${esc(x.c.name)}</b><div class="hintTxt">${x.c.id} · ${adTypeShort(x.c.type)}</div>`,storeLabel(stores[x.c.shop]),x.c.roasTarget,`${x.threshold}（×${Math.round(x.rate*100)}%）`,x.roas.toFixed(2),x.orders,x.spend?money(x.spend):'—',x.rebate>0?`<b>${money(x.rebate)}</b>`:'—'])
 modal('ROAS 保障 · 1:1 免费广告金',`<div class="adNote"><b>自动生效 · 无报名 · Open API 无返款查询接口</b><span>条件：全站推广自定义 ROAS 计划 · 当周转化 ≥25 单 · 实际 ROAS < 目标 × 80%（开启 Campaign_Surge 大促竞价优化时为 × 70%）｜ 返款 = 当周花费 − 当周广告成交额 ÷ 阈值 ROAS</span></div>
 `+adStatRow([['保障生效计划',prot.list.length],['近 7 天应返',money(prot.rebate7)],['累计已返（演示）',money(prot.total)],['返款有效期','180 天']])
 +(rows.length?table(['广告计划','店铺','目标 ROAS','保障阈值','近 7 天实际 ROAS','近 7 天转化','近 7 天花费','预计返款'],rows):empty('当前没有处于投放中的全站推广自定义 ROAS 计划'))
 +`<div class="actions">${adBtn('规则说明','adRule','ACT1003','text','查看 ROAS 保障规则')}<button data-action="close">关闭</button></div>`,true)
}

// ================= 效果分析 =================
// 关键词级数据：把所属手动商品广告的效果按（开启权重 × 月搜索量 × 出价）分摊到每个关键词
function adKeywordStats(cs,days){
 const out=[]
 cs.filter(c=>c.type==='manual_product'&&c.keywords&&c.keywords.length).forEach(c=>{
  const kws=c.keywords,weights=kws.map(k=>(k.active?1:0.05)*Math.max(1,k.volume||500)*k.bid)
  const sum=weights.reduce((p,q)=>p+q,0)||1,r=adRange(c,days)
  kws.forEach((k,i)=>{
   const sh=weights[i]/sum
   out.push({kw:k.kw,camp:c,shop:c.shop,match:k.match,bid:k.bid,suggest:k.suggest,quality:k.quality,volume:k.volume,active:k.active,
    impressions:Math.round(r.impressions*sh),clicks:Math.round(r.clicks*sh),spend:+(r.spend*sh).toFixed(2),gmv:+(r.gmv*sh).toFixed(2),orders:Math.round(r.orders*sh)})
  })
 })
 return out
}
const adKwRoas=k=>k.spend?k.gmv/k.spend:0,adKwCtr=k=>k.impressions?k.clicks/k.impressions:0,adKwCpc=k=>k.clicks?k.spend/k.clicks:0
function adEffectTab(){
 const days=state.days,cs=adCampaigns(),a=adAgg(cs,days),p=adPrevAgg(cs,days)
 const metric=AD_METRICS[state.adMetric]?state.adMetric:'gmv',M=AD_METRICS[metric]
 const dims=['店铺','广告类型','广告计划','商品','关键词'],dim=dims.includes(state.adDim)?state.adDim:'店铺'
 const labels=adDayLabels(days),ms=adMetricSeries(cs,days,metric)
 const chart=adChart({labels,aria:M.label+'趋势',gid:'ade',yFmt:M.fmt,series:[
  {name:M.label+'（本期）',values:ms.now,type:'line',color:'#6454ea',area:true,fmt:M.fmt},
  {name:M.label+'（上期）',values:ms.prev,type:'line',color:'#b4bcd1',dash:true,fmt:M.fmt}
 ]})
 const metricCells=x=>[number(x.impressions),number(x.clicks),pct(x.ctr),money(x.spend),money(x.gmv),number(x.orders),x.roas.toFixed(2),pct(x.acos),adMoney2(x.cpc)]
 const kws=adKeywordStats(cs,days)
 let items=[],head=['维度','曝光','点击','CTR','花费','广告成交额','订单','ROAS','ACOS','CPC']
 if(dim==='店铺'){
  items=scoped().map(s=>{const x=adAgg(cs.filter(c=>c.shop===s.i),days);return{plain:stores[s.i].name,label:storeLabel(s),x}}).filter(r=>r.x.impressions||r.x.spend)
 }else if(dim==='广告类型'){
  items=Object.keys(AD_TYPES).map(t=>({plain:adTypeShort(t),label:`<b>${adTypeShort(t)}</b><div class="hintTxt">${t}</div>`,x:adAgg(cs.filter(c=>c.type===t),days)})).filter(r=>r.x.impressions||r.x.spend)
 }else if(dim==='广告计划'){
  items=cs.map(c=>({plain:c.name,label:`<b>${esc(c.name)}</b><div class="hintTxt">${c.id} · ${storeLabel(stores[c.shop])}</div>`,x:adAgg([c],days)})).filter(r=>r.x.impressions||r.x.spend)
 }else if(dim==='商品'){
  const map=new Map()
  cs.forEach(c=>{
   const keys=(c.items&&c.items.length)?c.items:(c.type==='shop_gmv_max'?['auto'+c.shop]:[])
   keys.forEach(k=>{const key=String(k);const arr=map.get(key)||[];arr.push(c);map.set(key,arr)})
  })
  items=[...map.entries()].map(([k,arr])=>{const x=adAgg(arr,days);const plain=k.startsWith('auto')?stores[+k.slice(4)].name+' · 自动选品商品':adItemName(+k);const label=k.startsWith('auto')?`<b>${esc(plain)}</b>`:`<b>${esc(plain)}</b><div class="hintTxt">${k}</div>`;return{plain,label,x}}).filter(r=>r.x.impressions||r.x.spend)
 }else{
  items=kws.map(k=>({plain:k.kw,label:`<b>${esc(k.kw)}</b><div class="hintTxt">${esc(k.camp.name)} · ${k.match==='exact'?'精确匹配':'广泛匹配'}</div>`,x:{impressions:k.impressions,clicks:k.clicks,ctr:adKwCtr(k),spend:k.spend,gmv:k.gmv,orders:k.orders,roas:adKwRoas(k),acos:k.gmv?k.spend/k.gmv:0,cpc:adKwCpc(k)}}))
 }
 // 计划 / 商品 / 关键词：按选定指标从高到低排序（花费、ACOS、CPC 越低越好，按越低越靠前）
 if(dim==='广告计划'||dim==='商品'||dim==='关键词'){
  const score=r=>{const x=r.x;return metric==='acos'?-(x.acos||0):metric==='cpc'?-(x.cpc||0):(x[metric]||0)}
  items.sort((p,q)=>score(q)-score(p))
 }
 const effPg=adSlice(items,'eff')
 const effRows=effPg.rows.map(r=>[r.label,...metricCells(r.x)])
 const rankBar=adHBar(items.map(r=>({plain:r.plain,label:esc(r.plain),value:metric==='acos'?(r.x.acos||0):(r.x[metric]||0)})),M.fmt)
 const kwPg=adSlice(kws,'kw')
 const kwTable=kws.length?`<div class="adTbl">`+table(['关键词','广告计划 / 店铺','匹配','我的出价 / 建议价','质量分','状态',`近 ${days} 天花费`,'广告成交额','ROAS'],kwPg.rows.map(k=>{const low=k.active&&k.bid<k.suggest*.9
  return [`<b title="月搜索量 ${k.volume?number(k.volume):'—'} · 点击 ${k.clicks} · 订单 ${k.orders}">${esc(k.kw)}</b>`,`<b>${esc(k.camp.name)}</b><div class="hintTxt">${storeLabel(stores[k.shop])}</div>`,k.match==='exact'?'精确匹配':'广泛匹配',`<b class="${low?'negative':''}">${k.bid.toFixed(2)}</b> <span class="hintTxt">/ ${k.suggest.toFixed(2)}</span>`,k.quality,k.active?status('投放中'):status('已暂停',true),money(k.spend),money(k.gmv),adKwRoas(k).toFixed(2)]}))+`</div>`+adPager(kws.length,'kw','个关键词'):empty('当前范围没有配置关键词的手动商品广告')
 const stats=`<div class="stats adStats">${adStat('曝光',number(a.impressions),adCompare(a.impressions,p.impressions))}${adStat('点击',number(a.clicks),adCompare(a.clicks,p.clicks))}${adStat('CTR',pct(a.ctr),adCompare(a.ctr,p.ctr))}${adStat('CPC',adMoney2(a.cpc),adCompare(a.cpc,p.cpc,false))}${adStat('广告花费',money(a.spend),adCompare(a.spend,p.spend,false))}${adStat('广告成交额',money(a.gmv),adCompare(a.gmv,p.gmv))}${adStat('广告订单',number(a.orders),adCompare(a.orders,p.orders))}${adStat('ROAS / ACOS',a.roas.toFixed(2)+' / '+pct(a.acos),adCompare(a.roas,p.roas))}</div>`
 return adCal('<b>效果数据 · v2.ads.*</b><span>店铺维度 v2.ads.get_all_cpc_ads_daily_performance（shop-level CPC 汇总）｜ 计划维度 v2.ads.get_product_level_campaign_id_list → get_product_level_campaign_setting_info → get_product_campaign_daily_performance ｜ 店铺全站推广 v2.ads.get_gms_campaign_performance / get_gms_item_performance ｜ 分时 v2.ads.get_all_cpc_ads_hourly_performance ｜ ROAS = 广告成交额 ÷ 广告花费；ACOS = 广告花费 ÷ 广告成交额；CPC = 花费 ÷ 点击；关键词数据按计划内权重分摊（演示）</span>')
 +`<div class="adToolbar adFxBar"><div class="adFilterRows"><div class="adFilterRow"><span class="adFilterLb">指标</span><div class="adChips">${Object.entries(AD_METRICS).map(([k,d])=>`<button class="adChip${metric===k?' on':''}" data-act="adFilter" data-key="adMetric:${k}" title="切换趋势图 / 排名 / 表格的指标为「${d.label}」">${d.label}</button>`).join('')}</div></div><div class="adFilterRow"><span class="adFilterLb">维度</span><div class="adChips">${dims.map(d=>`<button class="adChip${dim===d?' on':''}" data-act="adFilter" data-key="adDim:${d}" title="按「${d}」拆分排名与表现表">${d}</button>`).join('')}</div></div></div><span class="adScopeNote">近 ${days} 天 · ${period()} · 口径：全部自建广告（含仅卖家中心类型）</span></div>`
 +stats
 +section('「'+M.label+'」日趋势',chart,`<small class="hintTxt">近 ${days} 天 · 实线 本期 · 虚线 上期${days*2>AD_DAYS?'（演示推算）':''}</small>`)
 +`<div class="adGrid2">${section('转化漏斗 · 曝光 → 点击 → 广告订单',adFunnel(a))}${section('分时表现 · 单日 12/16',adHourChart(cs))}</div>`
 +section('按「'+dim+'」'+M.label+'排名',rankBar,`<small class="hintTxt">按「${esc(M.label)}」排序 · 仅显示前 10 项${items.length>10?'（共 '+items.length+' 项，完整明细见下表）':''}</small>`)
 +section('按「'+dim+'」表现',items.length?`<div class="adTbl">${table(head,effRows)}</div>`+adPager(items.length,'eff','项'):empty('当前维度暂无投放数据'))
 +(dim==='关键词'?'':section('关键词表现（手动商品广告）',kwTable))
}

// ================= 账户管理 =================
function adAccountsTab(){
 const days=state.days,cs=adCampaigns()
 const accs=scoped().map(s=>adAcc(s.i))
 const rows=scoped().map(s=>{
  const ac=adAcc(s.i),x=adAgg(cs.filter(c=>c.shop===s.i),days)
  const today=cs.filter(c=>c.shop===s.i).reduce((n,c)=>n+adDaily(c)[29].spend,0)
  const ops=ac.opened?`<span class="adOps">${adBtn('充值','adTopUp',s.i,'soft','给该店铺广告钱包充值（本地模拟）')}${adBtn('设置','adAccountSet',s.i,'text','修改自动充值 / 大促竞价优化 / Auto Top-Up (Sales)')}</span>`:'<span class="hintTxt">需在卖家中心开通 Shopee Ads</span>'
  return [storeLabel(s),ac.opened?status(ac.status,ac.status!=='正常'):status('未开通',true),money(ac.paid),money(ac.free),`<b>${money(ac.paid+ac.free)}</b>`,money(today),ac.autoTopUp?status('已开启'):status('未开启',true),ac.campaignSurge?status('已开启'):'<span class="hintTxt">未开启</span>',ac.atuSalesRate?ac.atuSalesRate+'%':'—',ops]
 })
 const types=['充值','广告消耗','赠送广告金','ROAS 保障返款','任务奖励','广告金过期']
 const led=adDb().ledger.filter(l=>adInScope(l.shop)&&(!state.adLedger||l.type===state.adLedger))
 const accPg=adSlice(rows,'acc'),ledPg=adSlice(led,'led')
 const ledRows=ledPg.rows.map(l=>[l.time,storeLabel(stores[l.shop]),status(l.type,/消耗|过期/.test(l.type)?false:true),`<b class="${l.amount<0?'negative':''}">${l.amount<0?'−':'+'}${money(Math.abs(l.amount))}</b>`,money(l.balance),esc(l.note)])
 return adCal('<b>广告账户 · v2.ads.get_total_balance / v2.ads.get_shop_toggle_info</b><span>get_total_balance 返回店铺广告总余额（付费余额 + 赠送广告金）；get_shop_toggle_info 只读返回 Top_Up Toggle（自动充值）与 Campaign_Surge（大促竞价优化）。Open API 不提供充值、开关写入、自动充值设置接口，相关操作需在卖家中心 Shopee Ads 完成（本页为本地模拟）</span>')
 +adStatRow([['可用余额合计',money(accs.reduce((n,x)=>n+(x.opened?x.paid+x.free:0),0))],['付费余额',money(accs.reduce((n,x)=>n+x.paid,0))],['赠送广告金',money(accs.reduce((n,x)=>n+x.free,0))],['余额不足店铺',accs.filter(x=>x.status==='余额不足').length],['自动充值已开启',accs.filter(x=>x.autoTopUp).length],['大促竞价优化已开启',accs.filter(x=>x.campaignSurge).length]],'adStats6')
 +section('店铺广告账户',`<div class="adAccTbl">${table(['店铺','广告账户','付费余额','赠送广告金','合计','今日消耗','<span title="v2.ads.get_shop_toggle_info · top_up_toggle（自动充值开关，只读）">自动充值</span>','<span title="v2.ads.get_shop_toggle_info · campaign_surge（大促竞价优化，只读）">大促竞价优化</span>','<span title="Auto Top-Up (Sales)：按销售额一定比例自动充值广告钱包">销售自动充值</span>','操作'],accPg.rows)}</div>`+adPager(rows.length,'acc','家店铺'))
 +section('广告钱包流水（广告金 / 充值 / 返款）',`<div class="adToolbar adLgBar"><div class="adFilterRow"><span class="adFilterLb">类型</span><div class="adChips"><button class="adChip${!state.adLedger?' on':''}" data-act="adFilter" data-key="adLedger:" title="显示全部流水类型">全部</button>${types.map(t=>`<button class="adChip${state.adLedger===t?' on':''}" data-act="adFilter" data-key="adLedger:${t}" title="只看「${t}」流水">${t}</button>`).join('')}</div></div><span class="adScopeNote">赠送广告金不可提现 · 有效期 180 天 · 扣费顺序：付费余额优先，赠送广告金随后</span></div>`+(ledRows.length?table(['时间','店铺','类型','金额','变动后余额','备注'],ledRows)+adPager(led.length,'led','条流水'):empty('当前筛选下没有流水记录')))
}
function adTopUpModal(shopIdx){
 const ac=adAcc(shopIdx)
 modal('广告充值 · '+stores[shopIdx].name,`<div class="adNote"><b>仅卖家中心 · Open API 无充值接口</b><span>v2.ads.get_total_balance 只读返回店铺广告余额（付费 + 赠送）；充值、自动充值（Top_Up Toggle）与 ROAS 保障设置需在卖家中心 Shopee Ads → 广告钱包操作。</span></div>
 <p class="hintTxt">当前余额：付费 ${money(ac.paid)} + 赠送广告金 ${money(ac.free)} = <b>${money(ac.paid+ac.free)}</b></p>
 <label>充值金额（CNY）<input id="atAmt" type="number" min="1" step="1" value="300"></label>
 <label>支付方式<select id="atWay"><option>ShopeePay</option><option>银行转账</option><option>卖家余额</option></select></label>
 <p class="hintTxt">广告金充值后不可退款；赠送广告金不可提现，有效期 180 天。</p><p id="adHint" class="danger"></p>
 <div class="actions"><button data-action="close">取消</button><button class="adBtn adBtnPri" data-act="adTopUpDo" data-key="${shopIdx}">确认充值</button></div>`,true)
}
function adTopUpDoAction(shopIdx){
 const amt=+$('#atAmt').value
 if(!(amt>=1))return $('#adHint').textContent='充值金额需 ≥ 1'
 const ac=adAcc(shopIdx),way=$('#atWay').value
 ac.paid=+(ac.paid+amt).toFixed(2)
 if(ac.status==='余额不足'&&ac.paid+ac.free>=30)ac.status='正常'
 adDb().ledger.unshift({time:nowStr(),shop:shopIdx,type:'充值',amount:amt,balance:+(ac.paid+ac.free).toFixed(2),note:'卖家中心 Ads Wallet 充值（'+way+'）'})
 log(shopIdx,`广告账户充值（卖家中心 Ads Wallet，Open API 无接口） · +${money(amt)}（${way}）`)
 save();dialog.close();render();notify('已充值 '+money(amt)+'，当前余额 '+money(ac.paid+ac.free))
}
function adAccountSetModal(shopIdx){
 const ac=adAcc(shopIdx)
 modal('广告账户设置 · '+stores[shopIdx].name,`<div class="adNote"><b>v2.ads.get_shop_toggle_info 仅支持查询</b><span>Top_Up Toggle（自动充值）、Campaign_Surge（大促竞价优化）在 Open API 中只读；修改需在卖家中心 Shopee Ads → Shop Level Settings 操作，此处为本地模拟。</span></div>
 <label class="chk"><input type="checkbox" id="asAuto" ${ac.autoTopUp?'checked':''}> 自动充值 Top_Up Toggle（余额低于阈值时自动充值，每日最多 1 次）</label>
 <label class="chk"><input type="checkbox" id="asSurge" ${ac.campaignSurge?'checked':''}> 大促竞价优化 Campaign_Surge（大促期间系统自动优化竞价；开启后 ROAS 保障阈值放宽为目标 × 70%）</label>
 <label>Auto Top-Up (Sales) 费率 %（销售额的 1%–10%，0 = 关闭）<input id="asAtu" type="number" min="0" max="10" step="1" value="${ac.atuSalesRate||0}"></label>
 <p class="hintTxt">Auto Top-Up (Sales) 从每笔订单销售额中按比例划入广告钱包，常用于大促增量包报名后的持续补血。</p>
 <p id="adHint" class="danger"></p><div class="actions"><button data-action="close">取消</button><button class="adBtn adBtnPri" data-act="adAccSave" data-key="${shopIdx}">保存设置</button></div>`,true)
}
function adAccSaveAction(shopIdx){
 const ac=adAcc(shopIdx),ch=[]
 const auto=!!$('#asAuto').checked,surge=!!$('#asSurge').checked,atu=Math.max(0,Math.min(10,+$('#asAtu').value||0))
 if(auto!==ac.autoTopUp){ac.autoTopUp=auto;ch.push('自动充值 '+(auto?'开启':'关闭'))}
 if(surge!==ac.campaignSurge){ac.campaignSurge=surge;ch.push('大促竞价优化 '+(surge?'开启':'关闭'))}
 if(atu!==ac.atuSalesRate){ac.atuSalesRate=atu;ch.push('Auto Top-Up (Sales) '+atu+'%')}
 if(!ch.length)return $('#adHint').textContent='没有改动'
 log(shopIdx,`模拟卖家中心修改广告账户设置（v2.ads.get_shop_toggle_info 仅查询） · ${ch.join('、')}`)
 save();dialog.close();render();notify('已保存（本地模拟）：'+ch.join('、'))
}

// ================= 接口与规则 =================
function adApiModal(){
 const typeRows=Object.keys(AD_TYPES).map(t=>{
  const d=AD_TYPES[t]
  return[`<b>${esc(d.short)}</b><div class="hintTxt">${t}</div>`,`${esc(d.api)}${d.apiNote?`<div class="hintTxt">${esc(d.apiNote)}</div>`:''}`,d.manage?esc(d.manage):'—',d.perf?esc(d.perf):'—',`${esc(d.billing)}<div class="hintTxt">${esc(d.elig||'')}</div>`]
 })
 const apiRows=[
  ['创建 / 编辑','v2.ads.create_manual_product_ads · edit_manual_product_ads · edit_manual_product_ad_keywords · create_gms_product_campaign · edit_gms_product_campaign · edit_gms_item_product_campaign · list_gms_user_deleted_item'],
  ['创建前校验 / 推荐','v2.ads.check_create_gms_product_campaign_eligibility · get_recommended_item_list · get_recommended_keyword_list · get_product_recommended_roi_target · get_create_product_ad_budget_suggestion'],
  ['账户','v2.ads.get_total_balance（付费 + 赠送余额）· v2.ads.get_shop_toggle_info（Top_Up Toggle / Campaign_Surge，只读）'],
  ['效果','v2.ads.get_all_cpc_ads_daily_performance · get_all_cpc_ads_hourly_performance · get_product_level_campaign_id_list · get_product_level_campaign_setting_info · get_product_campaign_daily_performance · get_product_campaign_hourly_performance · get_gms_campaign_performance · get_gms_item_performance'],
  ['站点差异','v2.ads.get_ads_facil_shop_rate 仅巴西（Ads Fácil）站点；其余接口适用范围以官方文档站点限制为准'],
  ['即将下线','v2.ads.create_auto_product_ads · edit_auto_product_ads（自动商品广告，官方标注 coming offline soon，不建议新接入）']
 ]
 const noApi=['新商品广告（卖家中心 Shopee Ads）','店铺广告（Mall / Preferred / 高绩效卖家）','直播广告（卖家中心 / 直播控制台）','品牌广告 / 展示广告 Brand Max、Banner（Mall 申请、提前预订）','站外广告 Meta / Google Shopping（独立广告账户与余额）','平台活动：大促增量包 Campaign Sales Boost、Shopee Ads Mission、ROAS 保障 1:1 免费广告金、旺季激励赛（全部仅卖家中心）','广告充值、自动充值 Top_Up Toggle、Campaign_Surge 开关写入、Auto Top-Up (Sales) 费率设置（仅卖家中心）']
 modal('广告投放 · 接口与规则',`<div class="adNote"><b>对齐口径 · Shopee Open Platform v2.ads.*（Ads API）+ 卖家中心 Shopee Ads / Marketing Center Campaigns</b><span>资料核对日期 2026-12-17；官方文档持续更新，接入前以 Shopee Open Platform 最新文档与站点限制为准</span></div>
 <h4 class="formSec">一、广告类型 × Open API 支持矩阵</h4>
 ${table(['广告类型','Open API 创建','管理 / 设置','效果 / 查询','计费 · 开通条件'],typeRows)}
 <h4 class="formSec">二、v2.ads.* 接口清单（本 Demo 关联的接口）</h4>
 ${table(['能力','接口'],apiRows)}
 <h4 class="formSec">三、仅卖家中心（无 Open API，本 Demo 本地模拟）</h4>
 <ul style="margin:6px 0 0 18px;padding:0">${noApi.map(x=>`<li style="margin:5px 0;font-size:13px;color:#44506a">${esc(x)}</li>`).join('')}</ul>
 <h4 class="formSec">四、接入与使用规则</h4>
 <ol style="margin:6px 0 0 18px;padding:0">
  <li style="margin:5px 0;font-size:13px;color:#44506a">Ads API 仅面向 Shopee 官方合作 ISV / 服务商，需完成服务商入驻与店铺授权（卖家在授权页同意，scope 含店铺级广告权限）；本 Demo 仅模拟已授权店铺。</li>
  <li style="margin:5px 0;font-size:13px;color:#44506a">授权粒度为店铺（shop_id + access_token），广告账户、余额、计划、效果均按店铺隔离；跨店汇总由服务端聚合，不能用一个店铺 token 查其它店铺。</li>
  <li style="margin:5px 0;font-size:13px;color:#44506a">计费口径：全站推广（商品 / 店铺）与手动商品广告、店铺广告为 CPC；直播广告、品牌 / 展示广告、站外广告为 CPM 或预订制；全站推广按广告成交额计费 / 归因规则以官方最新公告为准。</li>
  <li style="margin:5px 0;font-size:13px;color:#44506a">互斥规则：同一商品不能同时参加商品全站推广（Item GMV Max）与店铺全站推广（Shop GMV Max）；店铺全站推广每店限 1 个。</li>
  <li style="margin:5px 0;font-size:13px;color:#44506a">ROAS 与预算建议：创建前调用 get_product_recommended_roi_target 与 get_create_product_ad_budget_suggestion；Demo 中「目标 ROAS 不得超过推荐值 125%」为演示校验，不代表官方硬限制。</li>
  <li style="margin:5px 0;font-size:13px;color:#44506a">新建全站推广计划进入约 7 天学习期，期间避免频繁调整预算 / 目标 ROAS；修改后立即生效但数据有延迟。</li>
  <li style="margin:5px 0;font-size:13px;color:#44506a">平台活动（大促增量包、广告任务、ROAS 保障、激励赛）没有 Open API，报名 / 领取 / 规则以卖家中心页面为准；大促增量包报名确认后不可取消。</li>
  <li style="margin:5px 0;font-size:13px;color:#44506a">本 Demo 所有金额为 CNY 演示口径，出价数字为站点币种原值，均不代表真实汇率与账单。</li>
 </ol>
 <div class="actions"><button data-action="close">关闭</button></div>`,true)
}

// ================= 动作分发 =================
// ================= 批量操作（暂停 / 恢复 / 关闭 / 调预算） =================
const AD_BULK_META={pause:{label:'批量暂停',unit:'个'},resume:{label:'批量恢复'},close:{label:'批量关闭'},budget:{label:'批量调预算'}}
const adApiName=c=>c.type==='shop_gmv_max'?'edit_gms_product_campaign':'edit_manual_product_ads'
function adBulkTargets(kind){
 const sel=Array.isArray(state.adSel)?state.adSel:[]
 const all=adDb().campaigns
 return sel.map(id=>all.find(c=>c.id===id)).filter(Boolean).map(c=>{
  if(!adIsApi(c.type))return {c,ok:false,why:'仅卖家中心管理（无 Open API），不可批量操作'}
  if(kind==='pause'){if(!['投放中','学习期'].includes(c.status))return {c,ok:false,why:'当前为「'+c.status+'」，无需暂停'};return {c,ok:true}}
  if(kind==='resume'){if(c.status!=='已暂停')return {c,ok:false,why:'当前为「'+c.status+'」，仅「已暂停」可恢复'};if(adAcc(c.shop).status==='余额不足')return {c,ok:false,why:'店铺广告余额不足（'+money(adAcc(c.shop).paid+adAcc(c.shop).free)+'），需先充值'};return {c,ok:true}}
  if(kind==='close'){if(c.status==='已结束')return {c,ok:false,why:'已结束，无需重复关闭'};if(c.status==='学习期')return {c,ok:false,why:'学习期计划暂不建议关闭，请先暂停观察'};return {c,ok:true}}
  if(!['投放中','学习期','已暂停'].includes(c.status))return {c,ok:false,why:'当前为「'+c.status+'」，不可调预算'}
  if(!(c.dailyBudget>0))return {c,ok:false,why:'不限额计划不参与批量调预算'}
  return {c,ok:true}
 })
}
function adBudgetNew(c,mode,val){
 if(mode==='set')return Math.max(1,Math.round(val*100)/100)
 if(mode==='delta')return Math.max(1,Math.round((c.dailyBudget+val)*100)/100)
 return Math.max(1,Math.round(c.dailyBudget*(1+val/100)*100)/100)
}
function adBulkModal(kind){
 const m=AD_BULK_META[kind];if(!m)return
 const tg=adBulkTargets(kind),okL=tg.filter(x=>x.ok),badL=tg.filter(x=>!x.ok)
 if(!tg.length)return notify('请先勾选要批量操作的广告计划')
 const rowT=x=>`<tr><td><b>${esc(x.c.name)}</b><div class="hintTxt">${x.c.id} · ${adTypeShort(x.c.type)}</div></td><td>${storeLabel(stores[x.c.shop])}</td><td>${adState(x.c.status)}</td><td>${x.ok?'<span class="adBulkWill">将执行</span>':'<span class="hintTxt">'+esc(x.why)+'</span>'}</td></tr>`
 const head=`<div class="adNote"><b>${m.label} · 已选 ${tg.length} 个，可执行 ${okL.length} 个</b><span>${kind==='close'?'关闭＝把计划置为「已结束」，不可恢复；Shopee Open API 没有删除 / 关闭计划接口，真实场景只能在卖家中心暂停或结束投放，这里是本地状态变更并写操作记录。':'按每个计划类型逐条调用 v2.ads.edit_manual_product_ads / edit_gms_product_campaign（Shopee 无批量接口，Tengo 逐条执行并汇总结果）；每条执行都会写入操作记录。'}</span></div>`
 const tableHtml=`<div class="wrap adBulkTbl"><table><thead><tr><th>计划</th><th>店铺</th><th>当前状态</th><th>执行判断</th>${kind==='budget'?'<th>变更预览</th>':''}</tr></thead><tbody>${tg.map(x=>kind==='budget'&&x.ok?rowT(x).replace('</tr>','<td class="adBkPrev" data-cid="'+x.c.id+'">—</td></tr>'):rowT(x)).join('')}</tbody></table></div>`
 let extra=''
 if(kind==='budget'){
  extra=`<div class="adBkBox"><div class="adBkModes">
   <label class="adBkMode"><input type="radio" name="adBkMode" value="pct" checked><span>按比例</span></label>
   <label class="adBkMode"><input type="radio" name="adBkMode" value="set"><span>统一设为</span></label>
   <label class="adBkMode"><input type="radio" name="adBkMode" value="delta"><span>统一增减</span></label>
  </div>
  <div class="adBkLine"><span id="adBkUnit">调整比例</span><div class="adBkQuick"><button type="button" data-act="adBkQuick" data-key="-20">−20%</button><button type="button" data-act="adBkQuick" data-key="-10">−10%</button><button type="button" data-act="adBkQuick" data-key="10">+10%</button><button type="button" data-act="adBkQuick" data-key="20">+20%</button></div><input id="adBkVal" type="number" step="1" value="-20" aria-label="批量调预算数值"><span id="adBkSuf">%</span></div>
  <p class="hintTxt">日预算下限 ¥1；不限额计划不参与；执行前请核对上方逐条预览。</p></div>`
 }
 if(kind==='close')extra=`<label class="chk adBkAck"><input type="checkbox" id="adBkConfirm"> 我确认把以上 ${okL.length} 个计划关闭为「已结束」，关闭后不可恢复（只能重新新建）</label>`
 const body=`${head}${extra}${tableHtml}${badL.length?`<p class="hintTxt">另有 ${badL.length} 个计划不会执行，原因已在上表「执行判断」列标出。</p>`:''}<p id="adHint" class="danger"></p><div class="actions">${adBtn('取消','adClose','','text','关闭弹窗，不做任何修改')}<button class="adBtn ${kind==='close'?'adBtnDanger':'adBtnPri'}" data-act="adBulkDo" data-key="${kind}" ${okL.length?'':'disabled'} title="按上表判断逐条执行并写入操作记录">确认${m.label.replace('批量','')}（${okL.length} 个）</button></div>`
 modal(m.label+' · 已选 '+tg.length+' 个计划',body,true)
 if(kind==='budget')adBkPreview()
}
function adBkPreview(){
 if(!dialog.open)return
 const modeEl=dialog.querySelector('input[name="adBkMode"]:checked'),valEl=$('#adBkVal');if(!modeEl||!valEl)return
 const mode=modeEl.value,val=+valEl.value||0
 const unit=$('#adBkUnit'),suf=$('#adBkSuf'),quick=dialog.querySelector('.adBkQuick')
 if(unit)unit.textContent=mode==='pct'?'调整比例':mode==='set'?'统一日预算':'增减金额'
 if(suf)suf.textContent=mode==='pct'?'%':'元'
 if(quick)quick.hidden=mode!=='pct'
 dialog.querySelectorAll('.adBkPrev').forEach(td=>{const c=adDb().campaigns.find(x=>x.id===td.dataset.cid);if(!c)return;const nv=adBudgetNew(c,mode,val);td.innerHTML=c.dailyBudget+' → <b>'+nv+'</b><div class="hintTxt">'+money(c.dailyBudget)+' → '+money(nv)+'（'+(nv>=c.dailyBudget?'+':'−')+pct(c.dailyBudget?Math.abs(nv-c.dailyBudget)/c.dailyBudget:0)+'）</div>'})
}
const adBkQuickAction=v=>{const el=$('#adBkVal');if(el){el.value=v;adBkPreview()}return}
// 统一执行器：批量操作与策略共用（校验余额不足 / 状态前置条件，逐条写操作记录）
function adExecOps(ops,tag){
 const ok=[],skip=[],fail=[]
 ops.forEach(o=>{const c=o.c,ch=o.change||{};try{
  if(!adIsApi(c.type)){skip.push({c,why:'仅卖家中心管理（无 Open API）'});return}
  if(ch.status==='投放中'){if(c.status!=='已暂停'){skip.push({c,why:'当前为「'+c.status+'」，仅已暂停可恢复'});return}if(adAcc(c.shop).status==='余额不足'){skip.push({c,why:'店铺广告余额不足，需先充值'});return}}
  if(ch.status==='已暂停'&&!['投放中','学习期'].includes(c.status)){skip.push({c,why:'当前为「'+c.status+'」，无需暂停'});return}
  if(ch.status==='已结束'&&c.status==='已结束'){skip.push({c,why:'已结束，无需重复关闭'});return}
  const msgs=[],api=adApiName(c)
  if(ch.status&&ch.status!==c.status){
   const from=c.status;c.status=ch.status
   msgs.push(ch.status==='投放中'?`恢复广告计划（v2.ads.${api}） · ${c.name}（${c.id}）`:ch.status==='已暂停'?`暂停广告计划（v2.ads.${api}） · ${c.name}（${c.id}）`:`关闭广告计划（置为已结束；Open API 无关闭 / 删除接口，本地终态） · ${c.name}（${c.id}）`)
   if(ch.status==='已暂停'&&from==='学习期')msgs.push('（学习期暂停）')
  }
  if(ch.budget!=null&&Math.abs(ch.budget-c.dailyBudget)>1e-9){const old=c.dailyBudget;c.dailyBudget=Math.round(ch.budget*100)/100;msgs.push(`调整日预算（v2.ads.${api}，daily_budget ${old}→${c.dailyBudget}） · ${c.name}（${c.id}）`)}
  if(ch.roasTarget!=null||ch.bidding){const oldB=c.bidding,oldR=c.roasTarget;if(ch.bidding)c.bidding=ch.bidding;if(ch.roasTarget!=null)c.roasTarget=ch.roasTarget;msgs.push(`调整竞价 / 目标 ROAS（v2.ads.${api}，${oldB==='custom_roas'?oldR:'自动'}→${c.bidding==='custom_roas'?c.roasTarget:'自动'}） · ${c.name}（${c.id}）`)}
  if(!msgs.length){skip.push({c,why:'无实际变更'});return}
  c.updatedAt=nowStr()
  msgs.forEach(m=>log(c.shop,(tag||'')+m,{adId:c.id}))
  ok.push({c,change:ch,desc:o.desc||msgs.map(m=>m.split('（')[0]).join('、')})
 }catch(e){fail.push({c,why:e.message})}})
 save()
 return {ok,skip,fail}
}
function adBulkResultModal(title,res,extraSkip,back){
 const li=(x,cls)=>`<li class="${cls||''}"><b>${esc(x.c.name)}</b> <span class="hintTxt">${x.c.id} · ${esc(stores[x.c.shop].name)}</span>${x.desc?'<em>'+esc(x.desc)+'</em>':x.why?'<em>'+esc(x.why)+'</em>':''}</li>`
 const allSkip=(res.skip||[]).concat(extraSkip||[])
 modal(title+' · 执行结果',`<div class="adNote"><b>成功 ${res.ok.length} 个 · 跳过 ${allSkip.length} 个 · 失败 ${res.fail.length} 个</b><span>每次成功变更都已逐条写入「操作记录」；跳过项没有修改任何数据。</span></div>
 ${res.ok.length?`<h4 class="formSec">已执行（${res.ok.length}）</h4><ul class="adResList">${res.ok.map(x=>li(x,'ok')).join('')}</ul>`:''}
 ${allSkip.length?`<h4 class="formSec">跳过（${allSkip.length}）</h4><ul class="adResList">${allSkip.map(x=>li(x,'sk')).join('')}</ul>`:''}
 ${res.fail.length?`<h4 class="formSec">失败（${res.fail.length}）</h4><ul class="adResList">${res.fail.map(x=>li(x,'bad')).join('')}</ul>`:''}
 <div class="actions"><button class="adBtn adBtnPri" ${back?`data-act="${back==='exec'?'adPolExec':'adPol'}" data-key=""`:'data-action="close"'}>${back==='exec'?'返回按策略执行':'完成'}</button></div>`,true)
}
function adBulkDoAction(kind){
 const m=AD_BULK_META[kind];if(!m)return
 const tg=adBulkTargets(kind),okL=tg.filter(x=>x.ok)
 if(!okL.length)return ($('#adHint')&&($('#adHint').textContent='没有可执行的计划（原因见上表「执行判断」）'))
 const hint=$('#adHint')
 if(kind==='close'){const ack=$('#adBkConfirm');if(!ack||!ack.checked){if(hint)hint.textContent='请先勾选下方「我确认…」后再执行批量关闭';return}}
 let mode='',val=0
 if(kind==='budget'){
  const me=dialog.querySelector('input[name="adBkMode"]:checked');mode=me?me.value:'pct';val=+$('#adBkVal').value
  if(!isFinite(val)||val===0){if(hint)hint.textContent='请输入非 0 的调整数值';return}
  if(mode==='set'&&val<1){if(hint)hint.textContent='统一日预算不能低于 ¥1';return}
  if(mode==='pct'&&Math.abs(val)>90){if(hint)hint.textContent='按比例调整范围须在 −90% ~ +90% 之间';return}
 }
 const ops=okL.map(({c})=>{
  if(kind==='pause')return {c,change:{status:'已暂停'},desc:'投放中 / 学习期 → 已暂停'}
  if(kind==='resume')return {c,change:{status:'投放中'},desc:'已暂停 → 投放中'}
  if(kind==='close')return {c,change:{status:'已结束'},desc:c.status+' → 已结束（不可恢复）'}
  const nv=adBudgetNew(c,mode,val);return {c,change:{budget:nv},desc:'日预算 '+money(c.dailyBudget)+' → '+money(nv)}
 })
 const res=adExecOps(ops,'【'+m.label+'】')
 render()
 adBulkResultModal(m.label,res,tg.filter(x=>!x.ok).map(x=>({c:x.c,why:x.why})))
 notify(`${m.label}完成：成功 ${res.ok.length} 个，跳过 ${res.skip.length+tg.filter(x=>!x.ok).length} 个`)
}
// ================= 广告策略（条件 → 动作，复用批量执行器） =================
const AD_POL_COND={
 roas_lt:{label:'近 7 天 ROAS <',unit:'',def:2.5,hasV:true},
 roas_gt:{label:'近 7 天 ROAS ≥',unit:'',def:4,hasV:true},
 roas_tgt_pct:{label:'近 7 天 ROAS < 目标 ROAS 的',unit:'%',def:80,hasV:true},
 budget_full:{label:'日均花费 ≥ 日预算 × 95%（预算打满）',hasV:false},
 bal_days:{label:'广告余额预计可用 <',unit:'天',def:2,hasV:true},
 zero_expo:{label:'近 7 天 0 曝光且 0 花费',hasV:false},
 ctr_lt:{label:'近 7 天 CTR <',unit:'%',def:1.2,hasV:true},
 tacos_gt:{label:'近 7 天广告费率 TACOS >',unit:'%',def:12,hasV:true}
}
const AD_POL_ACT={
 pause:{label:'暂停计划',hasV:false,def:0,unit:''},
 close:{label:'关闭计划（置为已结束，不可恢复）',hasV:false,def:0,unit:''},
 budget_pct:{label:'日预算按比例调整',hasV:true,def:-20,unit:'%',min:-50,max:50},
 budget_set:{label:'日预算统一设为',hasV:true,def:100,unit:'元',min:1},
 roas_set:{label:'目标 ROAS 改为',hasV:true,def:3.5,unit:'',min:1},
 notify:{label:'仅提醒（不修改任何参数）',hasV:false,def:0,unit:''}
}
const AD_POL_MODES={notify:'仅提醒',confirm:'需确认',auto:'自动执行'}
const adPolById=id=>(adDb().policies||[]).find(p=>p.id===id)
function adPolScopeTxt(p){
 const sh=(p.shops==='all'||!Array.isArray(p.shops)||!p.shops.length)?'全部店铺':p.shops.map(i=>stores[i]?stores[i].name:'').filter(Boolean).join('、')
 const ty=(!p.types||!p.types.length)?'全部类型':p.types.map(t=>adTypeShort(t)).join(' / ')
 const it=(!Array.isArray(p.items)||!p.items.length)?'全部商品':'指定商品 '+p.items.length+' 个（'+p.items.slice(0,2).map(adItemName).join('、')+(p.items.length>2?' 等':'')+'）'
 return sh+' · '+ty+' · '+it
}
function adPolCondTxt(p){return (p.conds||[]).map(k=>{const d=AD_POL_COND[k.k];return d?d.label+(d.hasV?' '+k.v+(d.unit||''):''):''}).filter(Boolean).join(' 且 ')||'（未设置条件）'}
function adPolActTxt(p){const a=p.act||{},d=AD_POL_ACT[a.type];if(!d)return'—';if(!d.hasV)return d.label;return d.label+' '+(a.type==='budget_pct'&&+a.v>0?'+':'')+a.v+(d.unit||'')}
function adPolChange(p,c,x){
 const act=p.act||{},t=act.type
 if(t==='notify')return {desc:'仅提醒（不改参数）'}
 if(t==='pause'){if(c.status!=='投放中')return {skip:'当前为「'+c.status+'」，仅投放中可暂停（学习期已被护栏跳过）'};return {change:{status:'已暂停'},desc:'暂停（投放中 → 已暂停）'}}
 if(t==='close'){if(p.mode==='auto')return {skip:'护栏：自动执行不允许关闭计划，请改为需确认后手动确认'};return {change:{status:'已结束'},desc:'关闭（'+c.status+' → 已结束，不可恢复）'}}
 if(t==='budget_pct'){if(!(c.dailyBudget>0))return {skip:'不限额计划不参与预算调整'};const v=Math.max(-50,Math.min(50,+act.v||0));const nv=Math.max(1,Math.round(c.dailyBudget*(1+v/100)*100)/100);return {change:{budget:nv},desc:'日预算 '+money(c.dailyBudget)+' → '+money(nv)+'（'+(v>=0?'+':'')+v+'%）'}}
 if(t==='budget_set'){if(!(c.dailyBudget>0))return {skip:'不限额计划不参与预算调整'};let nv=Math.max(1,Math.round((+act.v||0)*100)/100);const lo=c.dailyBudget*.5,hi=c.dailyBudget*1.5,cl=Math.max(lo,Math.min(hi,nv));let note='';if(Math.abs(cl-nv)>0.005){note='（护栏：单次幅度≤50%，按 '+money(cl)+' 执行）';nv=Math.round(cl*100)/100}return {change:{budget:nv},desc:'日预算 '+money(c.dailyBudget)+' → '+money(nv)+note}}
 if(t==='roas_set'){const v=Math.max(1,Math.round((+act.v||1)*100)/100);if(c.bidding==='custom_roas'&&Math.abs((c.roasTarget||0)-v)<1e-9)return {skip:'目标 ROAS 已是 '+v+'，无变化'};return {change:{bidding:'custom_roas',roasTarget:v},desc:c.bidding==='custom_roas'?('目标 ROAS '+(c.roasTarget||'—')+' → '+v):('竞价 自动出价 → 自定义 ROAS '+v)}}
 return {skip:'未知动作'}
}
let adPolFilter=null,adPolFilterLabel=''
function adPolCondPass(p,x,tacos,ctx){
 if(!(p.conds||[]).length)return false
 return p.conds.every(k=>{const v=+k.v
  switch(k.k){
   case 'roas_lt':return x.roas<v
   case 'roas_gt':return x.roas>=v
   case 'roas_tgt_pct':return ctx.tgt>0&&x.roas<ctx.tgt*v/100
   case 'budget_full':return ctx.budget>0&&(x.spend/7)>=ctx.budget*.95
   case 'bal_days':return x.spend/7>0&&ctx.bal/(x.spend/7)<v
   case 'zero_expo':return x.impressions===0&&x.spend===0
   case 'ctr_lt':return x.ctr<v/100
   case 'tacos_gt':return tacos>v/100
  }return false})
}
function adPolEval(p,ids){
 if(ids===undefined)ids=adPolFilter
 const days=7
 let cs=adCampaigns().filter(c=>(p.shops==='all'||!Array.isArray(p.shops)||!p.shops.length||p.shops.includes(c.shop))&&(!p.types||!p.types.length||p.types.includes(c.type)))
 if(Array.isArray(ids))cs=cs.filter(c=>ids.includes(c.id))
 const today=day(0).replace('/','-'),runs=(adDb().polRuns||[]).filter(r=>r.polId===p.id&&String(r.at||'').slice(0,5)===today)
 const cool=new Set();runs.forEach(r=>(r.hitIds||[]).forEach(id=>cool.add(id)))
 const hits=[],skips=[]
 const blocked=c=>{
  if(!adIsApi(c.type))return '仅卖家中心管理（无 Open API）'
  if(c.status==='已结束')return '已结束计划不可操作'
  if(c.status==='学习期')return '学习期跳过（避免打断冷启动）'
  if(cool.has(c.id))return '今日已命中并执行（24h 冷却）'
  return ''
 }
 const polItems=Array.isArray(p.items)?p.items.filter(Boolean):[]
 if(polItems.length){
  // 商品维度：先按指定商品聚合「推广该商品的范围内计划」的广告表现判定条件，命中后再逐个计划应用动作
  const anyShop=(scoped()[0]||{}).i||0
  polItems.forEach(pid=>{
   const list=cs.filter(c=>(c.items||[]).includes(pid))
   if(!list.length){skips.push({c:{id:'商品 '+pid,shop:list[0]?list[0].shop:anyShop,name:adItemName(pid)},why:'当前范围内没有推广该商品的计划'});return}
   const x=adAgg(list,days),shops=[...new Set(list.map(c=>c.shop))],rep=report(shops.map(k=>stores[k])).now
   const tgts=list.filter(c=>c.bidding==='custom_roas'&&c.roasTarget>0).map(c=>c.roasTarget)
   const ctx={budget:list.reduce((n,c)=>n+(c.dailyBudget||0),0),bal:shops.reduce((n,k)=>n+adAcc(k).paid+adAcc(k).free,0),tgt:tgts.length?Math.max.apply(null,tgts):0}
   const tacos=rep.sales?x.spend/rep.sales:0
   if(!adPolCondPass(p,x,tacos,ctx))return
   list.forEach(c=>{
    const b=blocked(c);if(b)return skips.push({c,why:b})
    if(hits.some(h=>h.c.id===c.id))return
    const out=adPolChange(p,c,x)
    if(out.skip)return skips.push({c,why:out.skip})
    hits.push({c,x,change:out.change||null,desc:out.desc+'（商品「'+adItemName(pid)+'」广告汇总命中：近 7 天 ROAS '+x.roas.toFixed(2)+'）',act:p.act.type})
   })
  })
  return {hits,skips,scopeN:cs.length,itemMode:polItems.length}
 }
 cs.forEach(c=>{
  const b=blocked(c);if(b)return skips.push({c,why:b})
  const x=adAgg([c],days),rep=report([stores[c.shop]]).now,bal=adAcc(c.shop).paid+adAcc(c.shop).free,tacos=rep.sales?x.spend/rep.sales:0
  const pass=adPolCondPass(p,x,tacos,{budget:c.dailyBudget||0,bal,tgt:c.bidding==='custom_roas'&&c.roasTarget>0?c.roasTarget:0})
  if(!pass)return
  const out=adPolChange(p,c,x)
  if(out.skip)return skips.push({c,why:out.skip})
  hits.push({c,x,change:out.change||null,desc:out.desc,act:p.act.type})
 })
 return {hits,skips,scopeN:cs.length}
}
function adPolRecord(p,res,skips,note){
 const d=adDb();if(!Array.isArray(d.polRuns))d.polRuns=[]
 if(!d.polSeq)d.polSeq=1000
 d.polSeq++
 const run={id:'PR'+d.polSeq,polId:p.id,polName:p.name,at:adNow(),mode:p.mode,by:p.mode==='auto'?'自动':state.user,ok:res.ok.length,skip:(res.skip||[]).length+(skips||[]).length,hitIds:res.ok.map(o=>o.c.id),note:note||''}
 d.polRuns.unshift(run);if(d.polRuns.length>40)d.polRuns=d.polRuns.slice(0,40)
 p.lastRun=run.at
 save();return run
}
function adPolResultModal(p,ev,res){
 if(res){return adBulkResultModal('策略「'+p.name+'」',res,ev.skips.map(x=>({c:x.c,why:x.why})),adPolFilter?'exec':true)}
 const backAct=adPolFilter?'adPolExec':'adPol',backLb=adPolFilter?'返回按策略执行':'返回策略管理'
 const li=(x,cls)=>`<li class="${cls||''}"><b>${esc(x.c.name)}</b> <span class="hintTxt">${x.c.id} · ${esc(stores[x.c.shop].name)}</span><em>${esc(x.desc||x.why||'')}</em></li>`
 modal('策略试算 · '+p.name,`<div class="adNote"><b>${esc(adPolCondTxt(p))} → ${esc(adPolActTxt(p))}</b><span>范围：${esc(adPolScopeTxt(p))}（${ev.scopeN} 个计划）${adPolFilter?' · 执行对象：'+esc(adPolFilterLabel):''}${ev.itemMode?' · 商品维度：条件按指定商品的广告汇总（近 7 天）判定，命中后作用于该商品在范围内的可执行计划':''} · 执行模式：${AD_POL_MODES[p.mode]} · 命中 ${ev.hits.length} 个 · 跳过 ${ev.skips.length} 个。试算只做计算，不会修改任何计划。</span></div>
 ${ev.hits.length?`<h4 class="formSec">命中计划（${ev.hits.length}）</h4><ul class="adResList">${ev.hits.map(x=>li(x,'ok')).join('')}</ul>`:empty('没有计划命中该策略条件')}
 ${ev.skips.length?`<h4 class="formSec">跳过（${ev.skips.length}）</h4><ul class="adResList">${ev.skips.map(x=>li(x,'sk')).join('')}</ul>`:''}
 <div class="actions"><button data-act="${backAct}" data-key="" title="${backLb}">${backLb}</button>${ev.hits.length&&p.mode!=='notify'&&p.act.type!=='notify'?`<button class="adBtn adBtnPri" data-act="adPolApply" data-key="${p.id}" title="把命中的计划按策略动作执行并写入操作记录">应用并执行（${ev.hits.length} 个）</button>`:''}</div>`,true)
}
function adPolCalcModal(id){const p=adPolById(id);if(!p)return notify('未找到策略');adPolResultModal(p,adPolEval(p))}
function adPolApplyAction(id){
 const p=adPolById(id);if(!p)return notify('未找到策略')
 const ev=adPolEval(p),ops=ev.hits.filter(h=>h.change).map(h=>({c:h.c,change:h.change,desc:h.desc}))
 if(!ops.length){render();return adPolResultModal(p,ev)}
 const res=adExecOps(ops,'【策略·'+p.name+'】')
 adPolRecord(p,res,ev.skips,'应用执行')
 render();adPolResultModal(p,ev,res)
 notify('策略「'+p.name+'」执行完成：成功 '+res.ok.length+' 个')
}
function adPolRunAction(id){
 const p=adPolById(id);if(!p)return notify('未找到策略')
 if(p.status!=='运行中')return notify('策略「'+p.name+'」已停用，请先启用')
 const ev=adPolEval(p)
 if(p.mode==='notify'||p.act.type==='notify'){
  adPolRecord(p,{ok:[],skip:[]},ev.skips,'仅提醒')
  render();notify('策略「'+p.name+'」命中 '+ev.hits.length+' 个计划（仅提醒，未修改任何计划）')
  return adPolResultModal(p,ev)
 }
 if(p.mode==='confirm')return adPolResultModal(p,ev)
 adPolApplyAction(id)
}
// 按策略执行：对「已勾选计划」（未勾选＝当前筛选结果）逐条评估运行中的策略并执行
function adPolExecModal(){
 const base=adCampaigns()
 const sel=(Array.isArray(state.adSel)?state.adSel:[]).filter(id=>base.some(c=>c.id===id))
 const ids=sel.length?sel:adCampFiltered().map(c=>c.id)
 adPolFilter=ids
 adPolFilterLabel=sel.length?('已勾选 '+ids.length+' 个计划'):('当前筛选 '+ids.length+' 个计划'+(state.adType||state.adStatus||state.adQ?'（已按类型 / 状态 / 搜索过滤）':'（全部计划）'))
 const pols=(adDb().policies||[]).slice().sort((a,b)=>(b.status==='运行中')-(a.status==='运行中'))
 const rows=pols.map(p=>{const on=p.status==='运行中',ev=adPolEval(p);return {p,on,ev,canGo:on&&ev.hits.length&&p.mode!=='notify'&&p.act.type!=='notify'}})
 const execN=rows.filter(r=>r.canGo).length,hitAll=rows.reduce((n,r)=>n+r.ev.hits.filter(h=>h.change).length,0)
 const li=({p,on,ev})=>`<li class="adPolExItem${on?'':' off'}"><div class="adPolExMain"><b>${esc(p.name)}</b><span class="adPolExTag${on?'':' gray'}">${on?'运行中':'已停用'}</span><span class="adPolExTag mode">${AD_POL_MODES[p.mode]}</span><small>${p.id} · ${esc(adPolCondTxt(p))} → ${esc(adPolActTxt(p))}</small></div><div class="adPolExStat">${ev.hits.length?`<b class="hit">命中 ${ev.hits.length}</b>`:'<b class="none">命中 0</b>'}<small>评估 ${ev.scopeN} 个 · 跳过 ${ev.skips.length}</small></div><div class="adPolRowOps">${adBtn('试算','adPolCalc',p.id,'text','只看命中清单与将执行的动作，不改任何数据')}${on?(p.mode==='notify'||p.act.type==='notify'?adBtn('记录提醒','adPolRun',p.id,'soft','记录一次提醒，不修改计划'):(p.mode==='auto'?adBtn('执行','adPolRun',p.id,'primary','自动执行：直接应用并写入运行记录'):adBtn('执行…','adPolRun',p.id,'primary','需确认：先列出命中清单，确认后再应用'))):''}</div></li>`
 return modal('按策略执行',`<div class="adNote"><b>对「执行对象」逐条评估运行中的策略，命中后走与批量操作相同的执行器</b><span>执行对象：${esc(adPolFilterLabel)}${sel.length?'（点「清空选择」后改为对当前筛选的 '+adCampFiltered().length+' 个计划评估）':''} · 仅 Open API 可管理的 3 类计划参与，学习期 / 已结束 / 今日已执行（24h 冷却）会列入跳过；「需确认」先给命中清单再点「应用并执行」，「自动执行」直接应用并写运行记录。</span></div>
 <div class="adPolExSum"><span>评估策略 <b>${rows.length}</b> 条 · 运行中 <b>${rows.filter(r=>r.on).length}</b></span><span>预计可执行 <b>${execN}</b> 条</span><span>计划级变更 <b>${hitAll}</b> 个</span></div>
 ${rows.length?`<ul class="adPolExList">${rows.map(li).join('')}</ul>`:empty('还没有策略，请先到「策略管理」新建一条')}
 <div class="actions"><button data-action="close">关闭</button></div>`,true)
}
const AD_POL_PAGE=5
function adPolModal(){
 adPolFilter=null;adPolFilterLabel=''
 const d=adDb(),all=d.policies||[],runs=d.polRuns||[]
 state.polMg=true
 const q=(state.polQ||'').trim().toLowerCase(),st=state.polSt||''
 const kw=q?q.split(/\s+/).filter(Boolean):[]
 const hitP=p=>!kw.length||kw.every(k=>[p.name,p.id,AD_POL_MODES[p.mode]||'',adPolCondTxt(p),adPolActTxt(p),adPolScopeTxt(p)].join(' ').toLowerCase().includes(k))
 const list=all.filter(p=>(!st||p.status===st)&&hitP(p))
 const ps=AD_POL_PAGE,total=list.length,pages=Math.max(1,Math.ceil(total/ps)),pg=Math.min(Math.max(1,state.polPg||1),pages)
 const rows=list.slice((pg-1)*ps,pg*ps)
 const okSum=runs.reduce((a,r)=>a+(+r.ok||0),0),skipSum=runs.reduce((a,r)=>a+(+r.skip||0),0)
 const kpi=(l,v,cls,tip)=>`<div class="adPolKpi ${cls||''}" title="${esc(tip||'')}"><small>${l}</small><b>${v}</b><span>${esc(tip||'')}</span></div>`
 const kpis=`<div class="adPolKpis">${kpi('策略总数',all.length,'','全部广告策略')}${kpi('运行中',all.filter(p=>p.status==='运行中').length,'on','可试算 / 立即运行')}${kpi('已停用',all.filter(p=>p.status==='已停用').length,'off','不参与运行，可随时启用')}${kpi('累计运行',runs.length,'','含预置历史样本')}${kpi('累计成功变更',okSum,'ok','策略执行成功修改的计划数（跳过 '+skipSum+'）')}</div>`
 const chips=[['','全部 '+all.length],['运行中','运行中 '+all.filter(p=>p.status==='运行中').length],['已停用','已停用 '+all.filter(p=>p.status==='已停用').length]].map(([k,l])=>`<button class="adPolChip ${st===k?'on':''}" data-act="adPolMgSt" data-key="${k}">${l}</button>`).join('')
 const rowHtml=p=>{
  const on=p.status==='运行中'
  return `<tr><td><b>${esc(p.name)}</b><div class="hintTxt">${p.id}${p.updatedAt?' · 更新 '+esc(String(p.updatedAt).slice(0,16)):' · 创建 '+esc(p.createdAt||'—')}</div></td>
  <td>${status(p.status,!on)}</td>
  <td><span class="adTag ${p.mode==='auto'?'api':p.mode==='confirm'?'ty':''}">${AD_POL_MODES[p.mode]}</span></td>
  <td><div class="adPolCell"><small>条件</small>${esc(adPolCondTxt(p))}</div><div class="adPolCell"><small>动作</small><b>${esc(adPolActTxt(p))}</b></div></td>
  <td>${esc(adPolScopeTxt(p))}</td>
  <td>${p.lastRun?esc(p.lastRun):'—'}</td>
  <td><div class="adPolRowOps">${adBtn('试算','adPolCalc',p.id,'text','按近 7 天数据试算命中计划，不改任何数据')}${on?adBtn('运行','adPolRun',p.id,'primary','按策略模式执行：需确认先看命中清单，自动执行直接应用并写记录'):''}${adBtn('编辑','adPolEdit',p.id,'text','修改策略范围、条件、动作与执行模式')}${adBtn('复制','adPolCopy',p.id,'text','复制该策略为一条新的已停用策略，便于改阈值后再启用')}${adBtn(on?'停用':'启用','adPolToggle',p.id,on?'warn':'ok',on?'停用后不再参与运行':'重新启用该策略')}${adBtn('删除','adPolDel',p.id,'danger','删除该策略（不影响已命中的计划）')}</div></td></tr>`
 }
 const pager=`<div class="adPolPager"><span>共 <b>${total}</b> 个策略 · 每页 ${ps} 条 · 第 <b>${pg}</b> / ${pages} 页</span><span class="adPolPgBtns"><button data-act="adPolMgPage" data-key="${pg-1}" ${pg<=1?'disabled':''}>上一页</button>${Array.from({length:pages},(_,i)=>`<button class="${i+1===pg?'on':''}" data-act="adPolMgPage" data-key="${i+1}">${i+1}</button>`).join('')}<button data-act="adPolMgPage" data-key="${pg+1}" ${pg>=pages?'disabled':''}>下一页</button></span></div>`
 const hasF=!!(q||st)
 const table=rows.length?`<div class="wrap adPolTbl"><table><thead><tr><th>策略</th><th>状态</th><th>模式</th><th>触发条件 → 执行动作</th><th>适用范围</th><th>最近运行</th><th>操作</th></tr></thead><tbody>${rows.map(rowHtml).join('')}</tbody></table></div>${pager}`
  :`<div class="adPolEmpty"><b>${all.length?'没有符合筛选条件的策略':'还没有广告策略'}</b><p>${all.length?'换个关键词或状态再试。':'广告策略＝条件 → 动作：按近 7 天 ROAS、预算打满、余额可用天数等条件筛选命中计划，再批量暂停 / 关闭 / 调预算 / 仅提醒，支持试算后应用或自动执行。'}</p>${all.length?`<button data-act="adPolMgClr">清空筛选</button>`:`<button class="adBtn adBtnPri" data-act="adPolNew">＋ 新建策略</button>`}</div>`
 const recs=runs.slice().sort((a,b)=>a.at<b.at?1:a.at>b.at?-1:0).slice(0,8)
 const runRows=recs.map(r=>[`<b>${esc(r.polName||r.polId)}</b><div class="hintTxt">${esc(r.polId)} · ${esc(r.id||'')}</div>`,esc(r.at),AD_POL_MODES[r.mode]||esc(r.mode),`成功 ${r.ok} · 跳过 ${r.skip}`,esc(r.by||'—'),esc(r.note||'—')])
 modal('策略管理（'+all.length+'）',`<div class="adNote"><b>策略＝条件 → 动作，命中后走与「批量操作」相同的执行器</b><span>统一护栏：仅 Open API 可管理的 3 类计划参与；学习期跳过；同一计划 24 小时冷却；预算单次幅度 ≤ 50%、下限 ¥1；余额不足不能恢复；「关闭」只允许「需确认」模式手动确认。策略命中与执行都会写入「操作记录」。</span></div>
 ${kpis}
 <div class="adPolBar"><div class="adPolChips">${chips}</div><div class="adPolSearch"><input id="polMgQ" type="search" placeholder="搜索策略名称 / ID / 条件 / 动作" value="${esc(state.polQ||'')}" aria-label="搜索策略"><button data-act="adPolNew" class="adBtn adBtnPri" title="新建广告策略：设置范围、条件、动作和执行模式">＋ 新建策略</button></div></div>
 ${hasF?`<div class="adPolFbar"><span>当前筛选命中 <b>${total}</b> / ${all.length} 个策略</span><button data-act="adPolMgClr" title="清空搜索与状态筛选">✕ 清空筛选</button></div>`:''}
 ${table}
 <h4 class="formSec">最近运行记录（近 ${recs.length} 条）</h4>
 ${runRows.length?`<div class="wrap adPolTbl"><table><thead><tr><th>策略</th><th>运行时间</th><th>模式</th><th>结果</th><th>操作人</th><th>备注</th></tr></thead><tbody>${runRows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`:empty('尚未运行过策略')}
 <div class="actions"><button data-action="close">关闭</button></div>`,true,'wide adPolMgDlg')
 if(state._polFocus){state._polFocus=false;const qi=$('#polMgQ');if(qi){qi.focus();try{qi.setSelectionRange(qi.value.length,qi.value.length)}catch(_){}}}
}
function adPolCopyAction(id){
 const p=adPolById(id);if(!p)return notify('未找到策略')
 const d=adDb();if(!Array.isArray(d.policies))d.policies=[]
 if(!d.polSeq)d.polSeq=1000;d.polSeq++
 const np=JSON.parse(JSON.stringify(p));np.id='AP'+d.polSeq;np.name=(p.name+'（副本）').slice(0,30);np.status='已停用';np.createdAt=nowStr();np.updatedAt=nowStr();np.createdBy=state.user;np.lastRun=''
 d.policies.push(np)
 log(scoped()[0].i,`广告策略：复制策略「${p.name}」（${p.id}）→「${np.name}」（${np.id}），状态已停用`)
 save();render();adPolModal();notify('已复制为 '+np.id+'（已停用，可编辑后启用）')
}
function adPolEditModal(id){
 const p=id?adPolById(id):null
 const shSel=(!p||p.shops==='all'||!Array.isArray(p.shops)||!p.shops.length)?null:p.shops
 const tySel=(!p||!p.types||!p.types.length)?null:p.types
 const c1=(p&&p.conds&&p.conds[0])||{k:'roas_tgt_pct',v:80},c2=(p&&p.conds&&p.conds[1])||{k:'',v:''}
 const condOpts=(cur)=>`<option value="">（不使用）</option>`+Object.keys(AD_POL_COND).map(k=>`<option value="${k}" ${cur===k?'selected':''}>${esc(AD_POL_COND[k].label)}</option>`).join('')
 const act=p?(p.act||{type:'pause'}):{type:'pause',v:''}
 const actOpts=Object.keys(AD_POL_ACT).map(k=>`<option value="${k}" ${act.type===k?'selected':''}>${esc(AD_POL_ACT[k].label)}</option>`).join('')
 const mode=p?p.mode:'confirm'
 const shops=scoped()
 const itemSel=(p&&Array.isArray(p.items))?p.items:[]
 const itemOpts=[...new Set(adDb().campaigns.flatMap(c=>c.items||[]))].map(id=>({id,name:adItemName(id),cnt:adDb().campaigns.filter(c=>(c.items||[]).includes(id)).length}))
 const hasV1=c1.k&&AD_POL_COND[c1.k]&&AD_POL_COND[c1.k].hasV,hasV2=c2.k&&AD_POL_COND[c2.k]&&AD_POL_COND[c2.k].hasV
 const condRow=(n,c)=>`<div class="adPolCondRow"><select class="adPolK" data-n="${n}" aria-label="策略条件 ${n}">${condOpts(c.k)}</select><input class="adPolV" id="polV${n}" type="number" step="any" value="${c.v!==''&&c.v!=null&&c.k&&AD_POL_COND[c.k]&&AD_POL_COND[c.k].hasV?esc(c.v):''}" aria-label="条件 ${n} 阈值" ${c.k&&AD_POL_COND[c.k]&&!AD_POL_COND[c.k].hasV?'hidden':''}><span class="adPolU" id="polU${n}">${c.k&&AD_POL_COND[c.k]?esc(AD_POL_COND[c.k].unit||''):''}</span></div>`
 const body=`<div class="adForm adPolForm"><div class="adPolScroll">
 <div class="adFormGrid"><label>策略名称<input id="polName" value="${esc(p?p.name:'')}" placeholder="例如：低 ROAS 止损暂停" maxlength="30"></label>${p?`<label>状态<select id="polStatus"><option value="运行中" ${p.status==='运行中'?'selected':''}>运行中</option><option value="已停用" ${p.status==='已停用'?'selected':''}>已停用</option></select></label>`:''}</div>
 <div class="adSec"><h4>适用范围</h4><div class="adPolPick"><small>店铺（不勾选＝全部已授权店铺）</small><div class="adPolChks">${shops.map(s=>`<label class="chk"><input type="checkbox" class="polShop" value="${s.i}" ${!shSel||shSel.includes(s.i)?'checked':''}> ${esc(s.name)}</label>`).join('')}</div></div>
 <div class="adPolPick"><small>广告类型（不勾选＝全部类型；仅 Open API 3 类可被执行）</small><div class="adPolChks">${AD_API_TYPES.map(t=>`<label class="chk"><input type="checkbox" class="polType" value="${t}" ${!tySel||tySel.includes(t)?'checked':''}> ${adTypeShort(t)}</label>`).join('')}</div></div>
 <div class="adPolPick"><small>商品维度（不勾选＝全部商品；指定商品后按「该商品在范围内的广告汇总表现」判定条件，命中后作用于推广该商品的计划）</small><div class="adPolItemBar"><input id="polItemQ" type="search" placeholder="搜索商品名 / 商品 ID" aria-label="搜索商品" autocomplete="off"><span id="polItemSum" class="adPolItemSum">${itemSel.length?'已指定 '+itemSel.length+' 个商品':'当前：全部商品'}</span></div><div class="adPolChks adPolItems" id="polItems">${itemOpts.map(o=>`<label class="chk" data-q="${esc((o.name+' '+o.id).toLowerCase())}"><input type="checkbox" class="polItem" value="${o.id}" ${itemSel.includes(o.id)?'checked':''}> ${esc(o.name)} <i>${o.id} · ${o.cnt} 个计划</i></label>`).join('')}</div></div></div>
 <div class="adSec"><h4>触发条件（近 7 天数据，可设 1–2 条，同时满足才命中）</h4>${condRow(1,c1)}${condRow(2,c2)}<p class="hintTxt">ROAS < 目标 ROAS 的 % 只对「自定义 ROAS」竞价的计划生效；预算打满＝近 7 天日均花费 ≥ 日预算 × 95%；余额可用天数 = 余额 ÷ 近 7 天日均花费。指定商品时，条件按该商品在范围内全部计划的近 7 天汇总计算（预算打满＝日均花费 ≥ 这些计划日预算合计 × 95%，余额可用天数按涉及店铺余额合计）。</p></div>
 <div class="adSec"><h4>执行动作与模式</h4><div class="adPolActRow"><select id="polAct">${actOpts}</select><input id="polActV" type="number" step="any" value="${act.v!==''&&act.v!=null?esc(act.v):(AD_POL_ACT[act.type]&&AD_POL_ACT[act.type].hasV?AD_POL_ACT[act.type].def:'')}" aria-label="动作参数"><span class="adPolU" id="polActU">${AD_POL_ACT[act.type]?esc(AD_POL_ACT[act.type].unit||''):''}</span></div>
 <div class="adPolModeGrid">${Object.keys(AD_POL_MODES).map(k=>`<label class="adOpt"><input type="radio" name="polMode" value="${k}" ${mode===k?'checked':''}><span><b>${AD_POL_MODES[k]}</b><small>${k==='notify'?'只记录命中与提醒，不修改计划':k==='confirm'?'先列出命中计划，确认后一键应用':'立即应用并写记录（受护栏约束，不允许关闭）'}</small></span></label>`).join('')}</div></div>
 </div><p id="adHint" class="danger adPolHint"></p><div class="adNewFoot"><span class="adFootSum">保存后可在「策略管理」或「按策略执行」里试算 / 运行</span><span class="adFootActs"><button data-action="close">取消</button><button class="adBtn adBtnPri" data-act="adPolSave" data-key="${p?p.id:''}" title="保存策略">保存策略</button></span></div></div>`
 modal((p?'编辑广告策略 · '+p.id:'新建广告策略'),body,true,'wide adPolDlg')
}
function adPolSaveAction(id){
 const name=($('#polName')?.value||'').trim(),mode=(dialog.querySelector('input[name="polMode"]:checked')||{}).value||'confirm',st=$('#polStatus')?.value||'运行中'
 const hint=$('#adHint')
 if(!name){if(hint)hint.textContent='请填写策略名称';return}
 const sh=[...dialog.querySelectorAll('.polShop:checked')].map(x=>+x.value),shops=sh.length===scoped().length?'all':sh
 const types=[...dialog.querySelectorAll('.polType:checked')].map(x=>x.value)
 const conds=[]
 for(const n of [1,2]){const k=dialog.querySelector('.adPolK[data-n="'+n+'"]')?.value;if(!k)continue;const d=AD_POL_COND[k];let v=0;if(d.hasV){v=+$('#polV'+n).value;if(!isFinite(v)||v<=0){if(hint)hint.textContent='条件 '+(conds.length+1)+'「'+d.label+'」请填写大于 0 的数值';return}}conds.push({k,v})}
 if(!conds.length){if(hint)hint.textContent='至少设置 1 条触发条件';return}
 const at=$('#polAct')?.value,ad=AD_POL_ACT[at]
 if(!ad){if(hint)hint.textContent='请选择执行动作';return}
 let av=0
 if(ad.hasV){av=+$('#polActV').value;if(!isFinite(av)||av===0){if(hint)hint.textContent='请填写动作参数（非 0）';return}
  if(at==='budget_pct'&&(av<-50||av>50)){if(hint)hint.textContent='日预算按比例调整范围 −50% ~ +50%';return}
  if(at==='budget_set'&&av<1){if(hint)hint.textContent='统一日预算不能低于 ¥1';return}
  if(at==='roas_set'&&av<1){if(hint)hint.textContent='目标 ROAS 不能低于 1';return}}
 if(at==='close'&&mode==='auto'){if(hint)hint.textContent='「关闭计划」不允许自动执行，请改为「需确认」或「仅提醒」';return}
 if(at==='notify'&&mode!=='notify'){mode='notify'}
 const d=adDb();if(!Array.isArray(d.policies))d.policies=[]
 const items=[...dialog.querySelectorAll('.polItem:checked')].map(x=>+x.value)
 const old=id?adPolById(id):null
 if(old){Object.assign(old,{name,status:st,mode,shops,types,items,conds,act:{type:at,v:av},updatedAt:nowStr()})}
 else{if(!d.polSeq)d.polSeq=1000;d.polSeq++;d.policies.push({id:'AP'+d.polSeq,name,status:st,mode,shops,types,items,conds,act:{type:at,v:av},createdAt:nowStr(),createdBy:state.user,lastRun:''})}
 log(scoped()[0].i,`广告策略：${old?'修改':'新建'}策略「${name}」（${old?old.id:'AP'+d.polSeq}） · ${items.length?'指定商品 '+items.length+' 个':'全部商品'} · 条件：${adPolCondTxt({conds})} → ${adPolActTxt({act:{type:at,v:av}})} · ${AD_POL_MODES[mode]}`)
 save();dialog.close();render();adPolModal();notify('已保存策略「'+name+'」')
}
function adPolToggleAction(id){
 const p=adPolById(id);if(!p)return
 p.status=p.status==='运行中'?'已停用':'运行中'
 log(scoped()[0].i,`广告策略：${p.status==='运行中'?'启用':'停用'}策略「${p.name}」（${p.id}）`)
 save();render();adPolModal();notify('已'+(p.status==='运行中'?'启用':'停用')+'策略「'+p.name+'」')
}
function adPolDelModal(id){
 const p=adPolById(id);if(!p)return
 modal('删除广告策略 · '+p.id,`<div class="adNote"><b>只删除策略本身，不影响已被命中的计划</b><span>历史运行记录保留在最近运行记录里，已执行的变更仍可在「操作记录」查到。</span></div><p>策略：<b>${esc(p.name)}</b>（${p.id} · ${AD_POL_MODES[p.mode]} · ${p.status}）</p><p class="hintTxt">${esc(adPolCondTxt(p))} → ${esc(adPolActTxt(p))}</p><div class="actions"><button data-action="close">取消</button><button class="adBtn adBtnDanger" data-act="adPolDelDo" data-key="${p.id}">确认删除</button></div>`,true)
}
function adPolDelDoAction(id){
 const p=adPolById(id);if(!p)return
 db.ads.policies=(db.ads.policies||[]).filter(x=>x.id!==id)
 log(scoped()[0].i,`广告策略：删除策略「${p.name}」（${p.id}）`)
 save();dialog.close();render();adPolModal();notify('已删除策略 '+id)
}

function adAction(d){
 const {act,key}=d
 if(act==='adTab'){state.tab=key;state.page=1;return render()}
 if(act==='adScope'){const nm=key||'';state.shop=nm;state.adPg={};state.page=1;return render()}
 if(act==='adScopeReset'){state.owner='';state.market='';state.shop='';state.adPg={};state.page=1;return render()}
 if(act==='adFilter'){const i=key.indexOf(':');state[key.slice(0,i)]=key.slice(i+1);state.adPg={};state.page=1;return render()}
 if(act==='adQClr'){state.adQ='';state.adPg={};state.page=1;return render()}
 if(act==='adPage'){const i=key.lastIndexOf(':');const k=key.slice(0,i),n=Math.max(1,+key.slice(i+1)||1);if(!state.adPg||typeof state.adPg!=='object')state.adPg={};state.adPg[k]=n;return render()}
 if(act==='adPageSize'){const [k,ns]=String(key).split('#'),n=+ns
  if(k&&AD_INS_KEYS.includes(k)){if(AD_INS_SIZES.includes(n)){if(!state.adPgSz||typeof state.adPgSz!=='object')state.adPgSz={};state.adPgSz[k]=n;delete state.adPg[k]}}
  else if(AD_PAGE_SIZES.includes(n)){state.adPageSize=n;state.adPg={};try{localStorage.setItem('tengo.adPageSize',String(n))}catch(_){}}
  return render()}
 if(act==='adSort'){const parts=String(key||'').split(':');if(parts.length<2)return;const [k,by]=parts,cur=String(state.adSort||'').split(':');state.adSort=(cur[0]===k&&cur[1]===by)?`${k}:${by}:${cur[2]==='desc'?'asc':'desc'}`:`${k}:${by}:${by==='name'?'asc':'desc'}`;delete state.adPg[k];return render()}
 if(act==='adShopGo'){const st=scoped().find(s=>String(s.i)===String(key));state.shop=st?st.name:state.shop;state.adPg={};state.tab='店铺广告';state.page=1;return render()}
 if(act==='adClose')return dialog.close()
 if(act==='adClearF'){state.adType='';state.adStatus='';state.adQ='';state.adPg={};state.page=1;return render()}
 if(act==='adApi')return adApiModal()
 if(act==='adNew')return adNewTypeModal()
 if(act==='adNewShop')return adNewShopModal(key)
 if(act==='adNewForm'){const[type,shop]=key.split(':');return adNewFormModal(type,+shop)}
 if(act==='adCreate'){const[type,shop]=key.split(':');return adCreateAction(type,+shop)}
 if(act==='adDetail')return adDetailModal(key)
 if(act==='adEdit')return adEditModal(key)
 if(act==='adKwDel'){const tr=dialog.querySelector('.aeKwRow[data-idx="'+key+'"]');if(tr){tr.remove();const h=$('#adHint');if(h)h.textContent='已移除该关键词，点击「保存修改」后生效';}return}
 if(act==='adSave')return adSaveAction(key)
 if(act==='adToggle')return adToggleAction(key)
 if(act==='adOptimize')return adOptimizeModal(key)
 if(act==='adOptimizeApply')return adOptimizeApplyAction(key)
 if(act==='adDelete')return adDeleteModal(key)
 if(act==='adDeleteDo')return adDeleteDoAction(key)
 if(act==='adSelAll'){if(roleOf()==='只读')return notify('当前角色（只读）仅可查看与导出，写操作已被拦截');const cs=adCampaigns(),q=(state.adQ||'').trim().toLowerCase(),list=cs.filter(c=>(!state.adType||c.type===state.adType)&&(!state.adStatus||c.status===state.adStatus)&&(!q||[c.name,c.id,adPromoText(c),adBidText(c)].concat((c.keywords||[]).map(k=>k.kw)).join(' ').toLowerCase().includes(q)));const cur=Array.isArray(state.adSel)?state.adSel:[];state.adSel=key==='clear'?[]:(list.every(c=>cur.includes(c.id))?cur.filter(id=>!list.some(c=>c.id===id)):[...new Set(cur.concat(list.map(c=>c.id)))]);return render()}
 if(act==='adBulk')return adBulkModal(key)
 if(act==='adBulkDo')return adBulkDoAction(key)
 if(act==='adBkQuick')return adBkQuickAction(key)
 if(act==='adPol')return adPolModal()
 if(act==='adPolExec')return adPolExecModal()
 if(act==='adPolCalc')return adPolCalcModal(key)
 if(act==='adPolRun')return adPolRunAction(key)
 if(act==='adPolApply')return adPolApplyAction(key)
 if(act==='adPolNew')return adPolEditModal('')
 if(act==='adPolEdit')return adPolEditModal(key)
 if(act==='adPolSave')return adPolSaveAction(key)
 if(act==='adPolToggle')return adPolToggleAction(key)
 if(act==='adPolDel')return adPolDelModal(key)
 if(act==='adPolDelDo')return adPolDelDoAction(key)
 if(act==='adPolCopy')return adPolCopyAction(key)
 if(act==='adPolMgSt'){state.polSt=key||'';state.polPg=1;return adPolModal()}
 if(act==='adPolMgPage'){state.polPg=Math.max(1,+key||1);return adPolModal()}
 if(act==='adPolMgClr'){state.polSt='';state.polQ='';state.polPg=1;return adPolModal()}
 if(act==='adJoin')return adJoinModal(key)
 if(act==='adJoinDo')return adJoinDoAction(key)
 if(act==='adAdjust')return adAdjustModal(key)
 if(act==='adAdjustSave')return adAdjustSaveAction(key)
 if(act==='adClaim')return adClaimAction(key)
 if(act==='adRule')return adRuleModal(key)
 if(act==='adRoaDetail')return adRoaDetailModal()
 if(act==='adTopUp')return adTopUpModal(+key)
 if(act==='adTopUpDo')return adTopUpDoAction(+key)
 if(act==='adAccountSet')return adAccountSetModal(+key)
 if(act==='adAccSave')return adAccSaveAction(+key)
}

// ================= 筛选与弹窗联动 =================
document.addEventListener('change',e=>{
 const t=e.target
 if(t.dataset&&t.dataset.adf){state[t.dataset.adf]=t.value;state.page=1;return render()}
 if(t.dataset&&t.dataset.adsel){if(roleOf()==='只读'){t.checked=!t.checked;return}const id=t.dataset.adsel,cur=Array.isArray(state.adSel)?state.adSel:[];state.adSel=t.checked?[...new Set(cur.concat(id))]:cur.filter(x=>x!==id);return render()}
 if(t.name==='adBkMode'){adBkPreview();return}
 if(t.classList&&t.classList.contains('adPolK')){const n=t.dataset.n,u=$('#polU'+n),v=$('#polV'+n),d=AD_POL_COND[t.value];if(u)u.textContent=d?d.unit||'':'';if(v){v.hidden=!(d&&d.hasV);if(d&&d.hasV&&!v.value)v.value=d.def}}
 if(t.id==='polAct'){const d=AD_POL_ACT[t.value],u=$('#polActU'),v=$('#polActV');if(u)u.textContent=d?d.unit||'':'';if(v){v.hidden=!(d&&d.hasV);if(d&&d.hasV)v.value=d.def}}
 if(t.classList&&t.classList.contains('polItem')){const n=dialog.querySelectorAll('.polItem:checked').length,sm=$('#polItemSum');if(sm)sm.textContent=n?'已指定 '+n+' 个商品':'当前：全部商品'}
 if(!dialog.open)return
 if(t.name==='adMode'){const b=dialog.querySelector('#adItemBox');if(b)b.hidden=t.value!=='manual'}
 if(t.name==='adBid'){const b=dialog.querySelector('#adRoasBox');if(b)b.hidden=t.value!=='custom'}
 if(t.name==='adDur'){const b=dialog.querySelector('#adDateBox');if(b)b.hidden=t.value!=='dates'}
 if(t.name==='aeMode'){const b=dialog.querySelector('#aeItemBox');if(b)b.hidden=t.value!=='manual'}
 if(t.id==='aeBid'){const b=dialog.querySelector('#aeRoasBox');if(b)b.hidden=t.value!=='custom_roas'}
 if(t.classList&&t.classList.contains('adPlace')){const b=dialog.querySelector('#adKwBox');if(b)b.hidden=!dialog.querySelector('.adPlace[value=search]').checked}
})

// ================= 图表悬停：十字准线 + 浮层（折线/柱状/横条/漏斗/分时/环形图） =================
let adTipEl=null,adHoverChart=null
function adTipNode(){
 if(!adTipEl||!document.body.contains(adTipEl)){adTipEl=document.createElement('div');adTipEl.className='adTip';adTipEl.setAttribute('role','tooltip');document.body.appendChild(adTipEl)}
 return adTipEl
}
function adTipShow(html,x,y){
 const el=adTipNode();el.innerHTML=html;el.style.opacity='1'
 const r=el.getBoundingClientRect();let left=x+16,top=y-r.height-14
 if(left+r.width>innerWidth-10)left=x-r.width-16
 if(top<8)top=y+18
 if(top+r.height>innerHeight-8)top=innerHeight-r.height-8
 el.style.left=Math.max(8,left)+'px';el.style.top=Math.max(8,top)+'px'
}
function adTipHide(){if(adTipEl)adTipEl.style.opacity='0'}
function adChartOff(){if(adHoverChart&&adHoverChart.isConnected)adHoverChart.classList.remove('hovering');adHoverChart=null}
document.addEventListener('mousemove',e=>{
 const wrap=e.target.closest&&e.target.closest('.adChartWrap[data-adc]')
 if(wrap){
  const svg=wrap.querySelector('svg.adChart');if(!svg)return
  let d;try{d=JSON.parse(wrap.dataset.adc)}catch(_){return}
  if(adHoverChart&&adHoverChart!==wrap)adChartOff()
  adHoverChart=wrap;wrap.classList.add('hovering')
  const r=svg.getBoundingClientRect(),vx=(e.clientX-r.left)/r.width*d.W
  let i=Math.floor((vx-d.L)/d.iw*d.n);i=Math.max(0,Math.min(d.n-1,i))
  const pt=d.pts[i],g=wrap.querySelector('.adHovG')
  if(g&&pt){
   g.style.opacity='1'
   const ln=g.querySelector('.adHovLine');if(ln){ln.setAttribute('x1',pt.x);ln.setAttribute('x2',pt.x)}
   g.querySelectorAll('.adHovDot').forEach((c,si)=>{c.setAttribute('cx',pt.x);c.setAttribute('cy',pt.ys[si])})
  }
  adTipShow(`<b>${esc(d.labels[i])}</b>`+d.ser.map((s,si)=>`<div class="adTipRow"><i style="background:${s.color}"></i><span>${esc(s.name)}</span><em>${esc(s.texts[i])}</em></div>`).join(''),e.clientX,e.clientY)
  return
 }
 const tip=e.target.closest&&e.target.closest('[data-adtip]')
 if(tip){adChartOff();adTipShow(tip.dataset.adtip,e.clientX,e.clientY);return}
 const leg=e.target.closest&&e.target.closest('[data-addonut] .adDonutLeg>div,[data-addonut] .adDonutSeg')
 if(leg){adChartOff();return}
 if(!e.target.closest||!e.target.closest('[data-addonut]'))adTipHide()
})
document.addEventListener('mouseout',e=>{
 const wrap=e.target.closest&&e.target.closest('.adChartWrap[data-adc]')
 if(wrap&&!(e.relatedTarget&&wrap.contains(e.relatedTarget))){adChartOff();adTipHide()}
 const tip=e.target.closest&&e.target.closest('[data-adtip]')
 if(tip&&!(e.relatedTarget&&tip.contains(e.relatedTarget)))adTipHide()
})
// 环形图：悬停扇区 / 图例时高亮并切换中心文字
function adDonutHover(target,on){
 const box=target.closest&&target.closest('[data-addonut]');if(!box)return
 const seg=target.closest('.adDonutSeg'),legRow=target.closest('[data-dleg]')
 const i=seg?seg.dataset.i:legRow?legRow.dataset.dleg:null
 const v=box.querySelector('.adDonutV'),sb=box.querySelector('.adDonutS')
 box.querySelectorAll('.adDonutSeg.on').forEach(x=>x.classList.remove('on'))
 box.querySelectorAll('.adDonutLeg>div.on').forEach(x=>x.classList.remove('on'))
 if(i==null||!on){if(v)v.textContent=box.dataset.v;if(sb)sb.textContent=box.dataset.s;return}
 const c=box.querySelector('.adDonutSeg[data-i="'+i+'"]'),row=box.querySelector('[data-dleg="'+i+'"]')
 if(c)c.classList.add('on');if(row)row.classList.add('on')
 if(v)v.textContent=c?c.dataset.pct:''
 if(sb)sb.textContent=c?c.dataset.name+' '+c.dataset.val:''
}
document.addEventListener('mouseover',e=>{
 const t=e.target.closest&&e.target.closest('[data-addonut] .adDonutSeg,[data-addonut] [data-dleg]')
 if(t)adDonutHover(t,true)
})
document.addEventListener('mouseout',e=>{
 const t=e.target.closest&&e.target.closest('[data-addonut] .adDonutSeg,[data-addonut] [data-dleg]')
 if(t&&!(e.relatedTarget&&t.contains(e.relatedTarget)))adDonutHover(t,false)
})
let adQTimer=null
document.addEventListener('input',e=>{
 if(e.target.id==='adBkVal'){adBkPreview();return}
 if(e.target.id==='polItemQ'){const q=e.target.value.trim().toLowerCase(),box=$('#polItems');if(box)[...box.querySelectorAll('label')].forEach(l=>{l.style.display=!q||(l.dataset.q||'').includes(q)?'':'none'});return}
 if(e.target.id==='polMgQ'){state.polQ=e.target.value;state.polPg=1;state._polFocus=true;clearTimeout(window.__polTimer);window.__polTimer=setTimeout(()=>{if(dialog.open&&$('#polMgQ'))adPolModal()},180);return}
 if(!e.target.dataset||e.target.dataset.adq===undefined)return
 const v=e.target.value
 clearTimeout(adQTimer)
 adQTimer=setTimeout(()=>{state.adQ=v;state._adFocus=true;state.adPg={};state.page=1;render()},200)
})