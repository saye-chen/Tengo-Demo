// 本地虚构样本。金额基准为人民币（按固定示例汇率折算），固定基准日 2026-12-16。
// 店铺类型与商品链路对齐 Shopee Open Platform 规则：
// - 跨境店且已升级 CNSC/KRSC：走 Merchant + GlobalProduct API（merchant 级授权）；一个全球商品在每个站点只能发布 1 家店铺。
// - 跨境店未升级 / 本土店：走普通 Product API（shop 级授权），不能调用 GlobalProduct API。
const siteMeta={
 MY:{ship:10.5,comm:.12},
 PH:{ship:8.5,comm:.105},
 TH:{ship:9,comm:.11},
 SG:{ship:13,comm:.13},
 VN:{ship:7.5,comm:.09}
}
const siteCurrency={MY:'MYR',PH:'PHP',TH:'THB',SG:'SGD',VN:'VND'}
const platformRates={txn:.02,service:.025}
const stores=[
 {name:'蓝鲸数码旗舰店',market:'马来西亚',owner:'蓝鲸跨境',code:'MY',base:3290,rating:4.8,i:0,shopId:600001,merchantId:'M1001',merchantName:'蓝鲸跨境',merchantRegion:'CN',type:'跨境店',upgraded:true,priceLimit:[1,30000]},
 {name:'橙光优选店',market:'菲律宾',owner:'蓝鲸跨境',code:'PH',base:2410,rating:4.7,i:1,shopId:600002,merchantId:'M1001',merchantName:'蓝鲸跨境',merchantRegion:'CN',type:'跨境店',upgraded:true,priceLimit:[1,500000]},
 {name:'暮光生活馆',market:'泰国',owner:'木棉贸易',code:'TH',base:1820,rating:4.6,i:2,shopId:600003,merchantId:'M1002',merchantName:'木棉贸易',merchantRegion:'CN',type:'跨境店',upgraded:true,fulfill:'PFF - 3PF Shop',priceLimit:[1,300000]},
 {name:'岛屿数码店',market:'新加坡',owner:'木棉贸易',code:'SG',base:1490,rating:4.9,i:3,shopId:600004,merchantId:null,merchantName:'',merchantRegion:'',type:'跨境店',upgraded:false,sip:'主店',priceLimit:[1,20000]},
 {name:'蓝鲸配件专营店',market:'马来西亚',owner:'蓝鲸跨境',code:'MY',base:1180,rating:4.5,i:4,shopId:600005,merchantId:'M1001',merchantName:'蓝鲸跨境',merchantRegion:'CN',type:'跨境店',upgraded:true,priceLimit:[1,30000]},
 {name:'木棉家居店',market:'越南',owner:'木棉贸易',code:'VN',base:920,rating:4.6,i:5,shopId:600006,merchantId:null,merchantName:'',merchantRegion:'',type:'本土店',upgraded:false,priceLimit:[1000,5000000]},
 // 2026-12-17 场景补齐：SIP 附属店（随主店自动上架，不走 get_publishable_shop）、3PF 非 PFF 店（Pure · 本地仓履约）、待授权店铺（db.disabled 默认含 8）
 {name:'岛屿数码店 · 马来附属店',market:'马来西亚',owner:'木棉贸易',code:'MY',base:640,rating:4.5,i:6,shopId:600007,merchantId:null,merchantName:'',merchantRegion:'',type:'SIP店',upgraded:false,sip:'附属店',sipMain:3,priceLimit:[1,30000]},
 {name:'澄海家居店',market:'泰国',owner:'木棉贸易',code:'TH',base:700,rating:4.4,i:7,shopId:600008,merchantId:null,merchantName:'',merchantRegion:'',type:'跨境店',upgraded:false,fulfill:'Pure - 3PF Shop',priceLimit:[1,300000]},
 {name:'晨星优品店',market:'菲律宾',owner:'蓝鲸跨境',code:'PH',base:520,rating:4.3,i:8,shopId:600010,merchantId:null,merchantName:'',merchantRegion:'',type:'跨境店',upgraded:false,priceLimit:[1,500000]},
 // 2026-12-18 演示数据补齐：木棉贸易（M1002）名下补齐马来、菲律宾两家已升级 CNSC 跨境店，与泰国暮光生活馆（1 店 2 仓 PFF）组成「同一全球商品 G1003 → 泰国双仓 + 马来单仓 + 菲律宾单仓」的父子级库存/价格示例
 {name:'木棉优选·马来店',market:'马来西亚',owner:'木棉贸易',code:'MY',base:1250,rating:4.6,i:9,shopId:600011,merchantId:'M1002',merchantName:'木棉贸易',merchantRegion:'CN',type:'跨境店',upgraded:true,priceLimit:[1,30000]},
 {name:'木棉优选·菲律宾店',market:'菲律宾',owner:'木棉贸易',code:'PH',base:980,rating:4.5,i:10,shopId:600012,merchantId:'M1002',merchantName:'木棉贸易',merchantRegion:'CN',type:'跨境店',upgraded:true,priceLimit:[1,500000]}
].map(s=>({...s,mode:s.upgraded?'global':'standard'}))
// 仓库维度（location_id）：CNZ=中国跨境仓（所有跨境/PFF 店共用）；3PF 本地仓按站点/店铺绑定，如 TH000001Z 仅暮光生活馆（PFF - 3PF Shop）可见
const warehouses=[
 {location_id:'CNZ',name:'中国跨境仓',kind:'cb',site:'CN'},
 {location_id:'TH000001Z',name:'泰国本地仓 A',kind:'local',site:'TH'}
]
stores[2].locations=['CNZ','TH000001Z']
// 模拟额度：merchant 级 get_global_item_limit（global_item_limit / stock_limit）；店铺级 product.get_item_limit.item_limit；活动预留库存（多仓合计需 ≥ 预留）
const merchantLimits={M1001:{globalItemLimit:5000,stockLimit:10000},M1002:{globalItemLimit:3000,stockLimit:10000}}
// 站点语言（本地化标题/描述用；留空走平台自动翻译）
const SITE_LANG={MY:'马来语 / 英语',PH:'英语',TH:'泰语',SG:'英语 / 中文',VN:'越南语'};stores.forEach(s=>s.lang=SITE_LANG[s.code]||'英语')
Object.assign(stores[0],{itemLimit:500,reservedStock:50})
Object.assign(stores[1],{itemLimit:800,reservedStock:50})
Object.assign(stores[2],{itemLimit:600,reservedStock:150})
Object.assign(stores[3],{itemLimit:300,reservedStock:0})
Object.assign(stores[4],{itemLimit:500,reservedStock:0})
Object.assign(stores[5],{itemLimit:200,reservedStock:0})
Object.assign(stores[6],{itemLimit:300,reservedStock:0})
Object.assign(stores[7],{itemLimit:400,reservedStock:120})
Object.assign(stores[8],{itemLimit:300,reservedStock:0})
Object.assign(stores[9],{itemLimit:350,reservedStock:0})
Object.assign(stores[10],{itemLimit:350,reservedStock:0})
// —— 跨平台店铺档案（公共/平台店铺）：Shopee 行由 stores 实时派生（授权状态走 db.disabled），
// Temu ×200、TikTok Shop ×25 为固定种子生成的演示档案，合计 236 家；授权模拟 / 编辑 / 新增只写 db.shopReg，不影响 Shopee 模块的 scoped() 范围 ——
const PLAT_MARKETS={
 Temu:{US:'美国',UK:'英国',DE:'德国',FR:'法国',IT:'意大利',ES:'西班牙',NL:'荷兰',PL:'波兰',SE:'瑞典',CH:'瑞士',JP:'日本',KR:'韩国',CA:'加拿大',AU:'澳大利亚',MX:'墨西哥',BR:'巴西',AE:'阿联酋',SA:'沙特',MY:'马来西亚',PH:'菲律宾',TH:'泰国',VN:'越南',SG:'新加坡'},
 'TikTok Shop':{US:'美国',UK:'英国',IE:'爱尔兰',DE:'德国',FR:'法国',IT:'意大利',ES:'西班牙',JP:'日本',MX:'墨西哥',BR:'巴西',ID:'印尼',MY:'马来西亚',PH:'菲律宾',TH:'泰国',VN:'越南',SG:'新加坡'}
}
// 市场名 → 站点代码（两平台同名市场代码一致，供新增 / 编辑店铺的下拉使用）
const SHOP_MARKET_CODES=Object.fromEntries(Object.values(PLAT_MARKETS).flatMap(m=>Object.entries(m).map(([c,n])=>[n,c])))
// Shopee 11 家店铺的创建人 / 创建时间 / 店长（按 stores 下标）
const SHOP_REG_META=[['陈晨','2026-11-18','王宁'],['陈晨','2026-11-20','王宁'],['林悦','2026-11-22','周晓'],['林悦','2026-11-25','周晓'],['陈晨','2026-12-01','王宁'],['林悦','2026-12-02','刘洋'],['林悦','2026-12-05','周晓'],['林悦','2026-12-06','刘洋'],['陈晨','2026-12-10','王宁'],['林悦','2026-12-12','刘洋'],['林悦','2026-12-13','刘洋']]
// 平台店铺的主体（9 家公司）；品牌池按主体区分，保证 236 家店铺名全局不重复
const SHOP_OWNERS=['义乌韵淼电子商务有限公司','顺洵电子商务有限公司','云凌商贸有限公司','泉州市解缆见月数字科技有限公司','安阳誉绰网络科技有限公司','杭州雷雨文化传播有限公司','杭州影子电子商务有限公司','杭州全天候网络科技有限公司','杭州诗或电子商务有限公司']
const SHOP_BRANDS=Object.fromEntries(SHOP_OWNERS.map(o=>{const key=o.replace(/^义乌|^泉州|^安阳|^杭州/g,'').replace(/(电子商务|商贸|网络科技|数字科技|文化传播)有限公司$/,'').replace('市解缆见月','见月');return [o,['优选','百货','家居','数码','户外','美妆','配件','运动'].map(x=>key+x)]}))
// Shopee 行仍由 stores 派生（内部主体是蓝鲸跨境 / 木棉贸易，供 Shopee 模块 scope 使用），在平台店铺页映射为公司名
const SHOP_OWNER_ALIAS={'蓝鲸跨境':'杭州雷雨文化传播有限公司','木棉贸易':'义乌韵淼电子商务有限公司'}
// 同一主体在同一平台下可开多个商家号（店群）：每个主体 Temu 6 个 / TikTok Shop 3 个
const SHOP_MERCHANTS=Object.fromEntries(SHOP_OWNERS.map((o,i)=>[o,{Temu:[0,1,2,3,4,5].map(k=>'TM'+(1001+i*6+k)),'TikTok Shop':[0,1,2].map(k=>'TT'+(1001+i*6+k))}]))
const SHOP_PEOPLE={by:['陈晨','林悦','周晓','王宁'],mgr:['王宁','刘洋','周晓','李萌','赵倩','孙航','陈璐','何昊','郑楠','冯雪']}
function seedPlatformShops(){
 let seed=20261216
 const rnd=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296),pick=a=>a[Math.floor(rnd()*a.length)]
 const used=new Set(),date=d=>new Date(Date.UTC(2026,11,15-d)).toISOString().slice(0,10)
 const mk=(platform,owner,id)=>{
  const markets=Object.entries(PLAT_MARKETS[platform]),brands=SHOP_BRANDS[owner]
  let code,market,name
  do{[code,market]=pick(markets);name=pick(brands)+'·'+market+'店'}while(used.has(name))
  used.add(name)
  const a=rnd(),st=rnd(),auth=a<.8?'已连接':a<.89?'即将到期':a<.95?'待授权':'已失效'
  // 授权维度按平台区分：TikTok Shop 与 Temu 均为店铺级授权（有 token 到期日；TikTok 另有授权范围，Temu 区分全托管 / 半托管）
  const r={id,platform,name,code,market,owner,merchant:pick(SHOP_MERCHANTS[owner][platform]),status:st<.93?'启用':'停用',auth,by:pick(SHOP_PEOPLE.by),at:date(Math.floor(rnd()*120)),mgr:pick(SHOP_PEOPLE.mgr)}
  if(platform==='TikTok Shop'){r.exp=auth==='已连接'?date(-(10+Math.floor(rnd()*50))):auth==='即将到期'?date(-(1+Math.floor(rnd()*3))):'';r.scopes=auth==='已连接'||auth==='即将到期'?'商品 / 订单 / 物流 / 财务':''}
  if(platform==='Temu'){r.mode=rnd()<.5?'全托管':'半托管';const h=parseInt(id.slice(2),10)||1;r.exp=auth==='已连接'?date(-(10+h%50)):auth==='即将到期'?date(-(1+h%3)):''}
  return r
 }
 const rows=[]
 for(let i=0;i<200;i++)rows.push(mk('Temu',SHOP_OWNERS[i%SHOP_OWNERS.length],'TM'+String(i+1).padStart(4,'0')))
 for(let i=0;i<25;i++)rows.push(mk('TikTok Shop',SHOP_OWNERS[i%SHOP_OWNERS.length],'TT'+String(i+1).padStart(4,'0')))
 return rows
}
// 平台店铺统一档案（按创建时间倒序）：Shopee 行带 shopee=店铺下标（走原有 data-auth 模拟授权 / 断开），其余行 shopee=null
function platformShops(){
 const reg=db.shopReg&&typeof db.shopReg==='object'?db.shopReg:{},off=db.disabled||[]
 const live=stores.map(s=>{const m=SHOP_REG_META[s.i]||['陈晨','2026-11-18','王宁'];return {id:'S'+s.i,platform:'Shopee',name:s.name,code:s.code,market:s.market,owner:SHOP_OWNER_ALIAS[s.owner]||s.owner,merchant:s.merchantId||'店铺级授权',status:'启用',auth:off.includes(s.i)?'待授权':'已连接',by:m[0],at:m[1],mgr:m[2],shopee:s.i}})
 const demo=seedPlatformShops().concat(Array.isArray(reg.custom)?reg.custom:[]).map(r=>{const o={...r,...((reg.edit||{})[r.id]||{})};return {...o,auth:((reg.auth||{})[r.id])||o.auth,shopee:null}})
 return live.concat(demo,pkWorkspace('ozon')?.archives?.()||[]).sort((a,b)=>String(b.at).localeCompare(String(a.at))||String(a.id).localeCompare(String(b.id)))
}
// 选品货源池（36 款 · 9 类目各 4 款）：公共工作台「选品市场 / 选品商城 / 素材库 / 素材创作 / 认领」共用同一份货源。
// 第 9 个元素是选品商城货源字段：供应商 / 发货地 / 起订量 / 发货时效(h) / 评分 / 月销 / 认证 / 规格 / 阶梯价(首档=采购价) / 上架日 / 角标；
// 老 13 款建议零售维持 cost×2.2（下标 0–12 不变，素材库与草稿 sourceProduct 均按此引用），新增 23 款按 1.9–3.3 倍率定价，
// 让毛利率在 47%–69% 之间有区分度，商城的「按毛利率排序」才有意义。
const products=[
 ['Headphones','云感无线降噪耳机','数码音频',68,2.6,'img_ear_1','1688','https://detail.1688.com/offer/7001001.html',{supplier:'深圳市声越数码科技',supLoc:'广东 深圳',moq:10,shipHours:48,rating:4.8,monthSales:'2,300+',certs:['CE','RoHS'],specs:[{name:'颜色',options:['曜石黑','云雾白']}],tiers:[[1,68],[100,64],[500,59]],listedAt:'2026-09-12',badge:'热销'}],
 ['Keyboard','便携折叠蓝牙键盘','电脑配件',36,2.4,'img_key_1','1688','https://detail.1688.com/offer/7001002.html',{supplier:'深圳市芯动智能科技',supLoc:'广东 深圳',moq:10,shipHours:48,rating:4.7,monthSales:'1,600+',certs:['CE','FCC','RoHS'],specs:[{name:'颜色',options:['深空灰','银白']}],tiers:[[1,36],[100,34],[500,31]],listedAt:'2026-09-20',badge:'热销'}],
 ['Watch','轻量运动智能手表','智能穿戴',52,2.8,'img_watch_1','TikTok Shop','https://shop.tiktok.com/view/product/7001003',{supplier:'深圳市芯动智能科技',supLoc:'广东 深圳',moq:10,shipHours:48,rating:4.6,monthSales:'1,800+',certs:['CE','RoHS'],specs:[{name:'颜色',options:['午夜黑','雾银']}],tiers:[[1,52],[100,49],[500,45]],listedAt:'2026-10-08',badge:'新品'}],
 ['Backpack','城市通勤双肩背包','户外箱包',39,2.3,'img_bag_1','1688','https://detail.1688.com/offer/7001004.html',{supplier:'厦门鹭岛箱包制造',supLoc:'福建 厦门',moq:10,shipHours:48,rating:4.8,monthSales:'2,900+',certs:['SGS','REACH'],specs:[{name:'颜色',options:['黑','藏青','灰']}],tiers:[[1,39],[100,36],[500,33]],listedAt:'2026-09-05',badge:'热销'}],
 ['Lamp','柔光阅读台灯','家居照明',24,3.0,'img_lamp_1','淘宝','https://item.taobao.com/item.htm?id=7001005',{supplier:'宁波海曙优品家居',supLoc:'浙江 宁波',moq:20,shipHours:48,rating:4.9,monthSales:'3,400+',certs:['CE','RoHS'],specs:[{name:'颜色',options:['象牙白']}],tiers:[[1,24],[200,22],[1000,19.5]],listedAt:'2026-08-18',badge:'热销'}],
 ['Camera','复古便携数码相机','摄影器材',106,2.5,'img_cam_1','1688','https://detail.1688.com/offer/7001006.html',{supplier:'汕头市澄海影像器材厂',supLoc:'广东 汕头',moq:2,shipHours:72,rating:4.6,monthSales:'480+',certs:['CE','FCC'],specs:[{name:'颜色',options:['黑','银']}],tiers:[[1,106],[50,101],[200,95]],listedAt:'2026-10-25',badge:'低起订'}],
 ['Box','POD 定制保温杯','家居厨房',22,2.2,'art_cup_1','1688','https://detail.1688.com/offer/7001007.html',{supplier:'义乌市辰光日用品厂',supLoc:'浙江 义乌',moq:50,shipHours:48,rating:4.7,monthSales:'4,200+',certs:['FDA','LFGB'],specs:[{name:'颜色',options:['雾白','墨绿','黑']}],tiers:[[1,22],[500,20],[2000,18]],listedAt:'2026-09-28',badge:'热销'}],
 ['Box','便携蓝牙音箱','数码音频',18,2.6,'img_speaker_1','1688','https://detail.1688.com/offer/7001008.html',{supplier:'深圳市声越数码科技',supLoc:'广东 深圳',moq:20,shipHours:48,rating:4.7,monthSales:'3,100+',certs:['CE','RoHS'],specs:[{name:'颜色',options:['曜石黑','海浪蓝']}],tiers:[[1,18],[200,17],[1000,15.5]],listedAt:'2026-09-30',badge:'热销'}],
 ['Box','20000mAh 移动电源','手机配件',42,2.4,'img_power_1','TikTok Shop','https://shop.tiktok.com/view/product/7001009',{supplier:'东莞市锐科电子厂',supLoc:'广东 东莞',moq:10,shipHours:48,rating:4.7,monthSales:'2,600+',certs:['CE','FCC','RoHS'],specs:[{name:'容量',options:['20000mAh']}],tiers:[[1,42],[100,40],[500,37]],listedAt:'2026-10-10',badge:'热销'}],
 ['Box','法式碎花连衣裙','女装服饰',58,2.8,'img_dress_1','1688','https://detail.1688.com/offer/7001010.html',{supplier:'广州锦瑟服饰有限公司',supLoc:'广东 广州',moq:2,shipHours:72,rating:4.6,monthSales:'1,900+',certs:['OEKO-TEX'],specs:[{name:'颜色',options:['米白','藏青']},{name:'尺码',options:['S','M','L']}],tiers:[[1,58],[50,55],[200,51]],listedAt:'2026-11-01',badge:'新品'}],
 ['Box','纯棉圆领女士T恤','女装服饰',22,2.6,'img_tshirt_1','1688','https://detail.1688.com/offer/7001011.html',{supplier:'杭州余杭织造工坊',supLoc:'浙江 杭州',moq:30,shipHours:48,rating:4.8,monthSales:'5,600+',certs:['OEKO-TEX','CPC'],specs:[{name:'颜色',options:['白色','黑色','麻灰']},{name:'尺码',options:['S','M','L','XL','XXL']}],tiers:[[1,22],[200,20.5],[1000,19]],listedAt:'2026-08-22',badge:'热销'}],
 ['Box','磁吸无线充电宝 10000mAh','手机配件',42,2.4,'img_power_1','TikTok Shop','https://shop.tiktok.com/view/product/7001012',{supplier:'东莞市锐科电子厂',supLoc:'广东 东莞',moq:10,shipHours:48,rating:4.6,monthSales:'1,400+',certs:['CE','FCC'],specs:[{name:'颜色',options:['星光白','暮光紫']}],tiers:[[1,42],[100,40],[500,37]],listedAt:'2026-10-18',badge:'新品'}],
 ['Box','氮化镓快充充电器 65W','手机配件',28,2.5,'img_power_1','1688','https://detail.1688.com/offer/7001013.html',{supplier:'东莞市锐科电子厂',supLoc:'广东 东莞',moq:20,shipHours:24,rating:4.8,monthSales:'3,800+',certs:['CE','3C','FCC'],specs:[{name:'插脚',options:['国标','欧标','英标']}],tiers:[[1,28],[200,26],[1000,23.5]],listedAt:'2026-09-15',badge:'热销'}],
 // 2026-12-21 选品商城扩池：每类目补到 4 款（下标 13–35，仅末尾追加，不动老下标）
 ['Zap','三合一编织快充数据线 1.2m','手机配件',9,2.8,'img_power_1','1688','https://detail.1688.com/offer/7001014.html',{supplier:'东莞市锐科电子厂',supLoc:'广东 东莞',moq:50,shipHours:24,rating:4.7,monthSales:'5,800+',certs:['CE','RoHS'],specs:[{name:'长度',options:['1m','1.5m','2m']}],tiers:[[1,9],[200,8.2],[1000,7.5]],gprice:29,listedAt:'2026-10-08',badge:'热销'}],
 ['ShoppingBag','冰丝防晒针织开衫','女装服饰',34,2.6,'img_dress_1','1688','https://detail.1688.com/offer/7001015.html',{supplier:'广州锦瑟服饰有限公司',supLoc:'广东 广州',moq:2,shipHours:48,rating:4.7,monthSales:'3,100+',certs:['OEKO-TEX'],specs:[{name:'颜色',options:['杏色','雾霾蓝','黑色']},{name:'尺码',options:['S','M','L','XL']}],tiers:[[1,34],[100,32],[300,29]],gprice:89,listedAt:'2026-11-02',badge:'新品'}],
 ['ShoppingBag','高腰显瘦阔腿牛仔裤','女装服饰',46,2.7,'img_model_1','TikTok Shop','https://shop.tiktok.com/view/product/7001016',{supplier:'杭州余杭织造工坊',supLoc:'浙江 杭州',moq:5,shipHours:72,rating:4.6,monthSales:'2,400+',certs:['OEKO-TEX'],specs:[{name:'颜色',options:['浅蓝','深蓝']},{name:'尺码',options:['26','28','30','32']}],tiers:[[1,46],[100,43],[300,39]],gprice:119,listedAt:'2026-09-20',badge:'热销'}],
 ['Lamp','磁吸感应夜灯 三只装','家居照明',16,3.0,'img_lamp_1','1688','https://detail.1688.com/offer/7001017.html',{supplier:'中山市朗途照明电器',supLoc:'广东 中山',moq:10,shipHours:48,rating:4.8,monthSales:'4,600+',certs:['CE','RoHS'],specs:[{name:'色温',options:['暖光','白光']}],tiers:[[1,16],[100,15],[500,13.5]],gprice:45,listedAt:'2026-08-15',badge:'热销'}],
 ['Lamp','充电式护眼夹子灯','家居照明',27,2.8,'img_lamp_1','1688','https://detail.1688.com/offer/7001018.html',{supplier:'宁波海曙优品家居',supLoc:'浙江 宁波',moq:5,shipHours:48,rating:4.7,monthSales:'1,800+',certs:['CE','FCC'],specs:[{name:'颜色',options:['象牙白','墨绿']}],tiers:[[1,27],[100,25.5],[500,23]],gprice:79,listedAt:'2026-11-08',badge:'新品'}],
 ['Lamp','日落氛围落地灯 160cm','家居照明',48,2.9,'img_lamp_1','淘宝','https://item.taobao.com/item.htm?id=7001019',{supplier:'中山市朗途照明电器',supLoc:'广东 中山',moq:2,shipHours:72,rating:4.6,monthSales:'950+',certs:['CE'],specs:[{name:'灯光',options:['三色变光']}],tiers:[[1,48],[50,45],[200,41]],gprice:139,listedAt:'2026-10-19',badge:'低起订'}],
 ['Headphones','骨传导运动蓝牙耳机','数码音频',59,2.6,'img_ear_1','1688','https://detail.1688.com/offer/7001020.html',{supplier:'深圳市声越数码科技',supLoc:'广东 深圳',moq:10,shipHours:48,rating:4.7,monthSales:'1,600+',certs:['CE','RoHS','FCC'],specs:[{name:'颜色',options:['黑','白']}],tiers:[[1,59],[100,56],[500,51]],gprice:149,listedAt:'2026-11-11',badge:'新品'}],
 ['Zap','迷你领夹无线麦克风','数码音频',31,2.7,'img_speaker_1','TikTok Shop','https://shop.tiktok.com/view/product/7001021',{supplier:'深圳市声越数码科技',supLoc:'广东 深圳',moq:10,shipHours:48,rating:4.5,monthSales:'2,900+',certs:['CE','FCC'],specs:[{name:'接口',options:['Type-C','Lightning']}],tiers:[[1,31],[100,29],[500,26.5]],gprice:89,listedAt:'2026-10-25',badge:'热销'}],
 ['Backpack','轻量防泼水旅行收纳包 5 件套','户外箱包',21,2.7,'img_bag_1','1688','https://detail.1688.com/offer/7001022.html',{supplier:'厦门鹭岛箱包制造',supLoc:'福建 厦门',moq:20,shipHours:48,rating:4.8,monthSales:'3,700+',certs:['SGS'],specs:[{name:'组合',options:['5 件套','7 件套']}],tiers:[[1,21],[200,19.8],[1000,18]],gprice:59,listedAt:'2026-09-30',badge:'热销'}],
 ['Backpack','大容量短途旅行双肩包 35L','户外箱包',44,2.5,'img_bag_1','1688','https://detail.1688.com/offer/7001023.html',{supplier:'厦门鹭岛箱包制造',supLoc:'福建 厦门',moq:10,shipHours:48,rating:4.7,monthSales:'1,200+',certs:['SGS','REACH'],specs:[{name:'颜色',options:['黑','军绿','灰']}],tiers:[[1,44],[100,41],[500,37]],gprice:109,listedAt:'2026-10-12',badge:'新品'}],
 ['ShoppingBag','斜挎水桶包 小号','户外箱包',29,2.9,'img_bag_1','淘宝','https://item.taobao.com/item.htm?id=7001024',{supplier:'金华市万象潮流饰品',supLoc:'浙江 金华',moq:5,shipHours:72,rating:4.5,monthSales:'860+',certs:[],specs:[{name:'颜色',options:['棕','黑','米白']}],tiers:[[1,29],[100,27],[500,24.5]],gprice:79,listedAt:'2026-11-16',badge:'低起订'}],
 ['Box','不锈钢真空吸管杯 800ml','家居厨房',19,2.6,'art_cup_1','1688','https://detail.1688.com/offer/7001025.html',{supplier:'佛山市顺德厨匠制品',supLoc:'广东 佛山',moq:20,shipHours:48,rating:4.8,monthSales:'6,200+',certs:['FDA','LFGB'],specs:[{name:'颜色',options:['海盐蓝','奶白','樱粉']}],tiers:[[1,19],[300,18],[1500,16]],gprice:49,listedAt:'2026-08-28',badge:'热销'}],
 ['Zap','硅胶折叠电热水壶 600ml','家居厨房',38,2.7,'art_cup_1','1688','https://detail.1688.com/offer/7001026.html',{supplier:'义乌市辰光日用品厂',supLoc:'浙江 义乌',moq:10,shipHours:48,rating:4.6,monthSales:'2,100+',certs:['CE','3C'],specs:[{name:'电压',options:['110V','220V']}],tiers:[[1,38],[100,35.5],[500,32]],gprice:99,listedAt:'2026-10-05',badge:'新品'}],
 ['Box','陶瓷不粘早餐煎锅 24cm','家居厨房',33,2.7,'art_cup_1','1688','https://detail.1688.com/offer/7001027.html',{supplier:'佛山市顺德厨匠制品',supLoc:'广东 佛山',moq:10,shipHours:72,rating:4.7,monthSales:'1,500+',certs:['FDA'],specs:[{name:'颜色',options:['奶油白','牛油果绿']}],tiers:[[1,33],[100,31],[500,28]],gprice:89,listedAt:'2026-09-08'}],
 ['Watch','蓝牙通话智能手环','智能穿戴',38,2.7,'img_watch_1','1688','https://detail.1688.com/offer/7001028.html',{supplier:'深圳市芯动智能科技',supLoc:'广东 深圳',moq:10,shipHours:48,rating:4.6,monthSales:'3,300+',certs:['CE','RoHS'],specs:[{name:'表带',options:['黑','粉','蓝']}],tiers:[[1,38],[100,36],[500,33]],gprice:99,listedAt:'2026-10-16',badge:'热销'}],
 ['Watch','儿童防水定位手表','智能穿戴',62,2.4,'img_watch_1','TikTok Shop','https://shop.tiktok.com/view/product/7001029',{supplier:'深圳市芯动智能科技',supLoc:'广东 深圳',moq:5,shipHours:72,rating:4.5,monthSales:'1,100+',certs:['CE','FCC','IP67'],specs:[{name:'颜色',options:['蓝','粉']}],tiers:[[1,62],[50,59],[300,54]],gprice:139,listedAt:'2026-09-25',badge:'新品'}],
 ['Watch','磁吸表带替换套装','智能穿戴',12,3.1,'img_watch_1','1688','https://detail.1688.com/offer/7001030.html',{supplier:'金华市万象潮流饰品',supLoc:'浙江 金华',moq:20,shipHours:24,rating:4.6,monthSales:'5,000+',certs:[],specs:[{name:'适配尺寸',options:['38/40mm','42/44mm','45/49mm']}],tiers:[[1,12],[500,11],[2000,9.8]],gprice:39,listedAt:'2026-11-01',badge:'热销'}],
 ['Keyboard','铝合金折叠笔记本支架','电脑配件',26,2.7,'img_key_1','1688','https://detail.1688.com/offer/7001031.html',{supplier:'深圳市芯动智能科技',supLoc:'广东 深圳',moq:10,shipHours:48,rating:4.7,monthSales:'2,700+',certs:['RoHS'],specs:[{name:'颜色',options:['银色','深空灰']}],tiers:[[1,26],[100,24.5],[500,22]],gprice:69,listedAt:'2026-09-18',badge:'热销'}],
 ['Keyboard','静音无线双模鼠标','电脑配件',22,2.7,'img_key_1','TikTok Shop','https://shop.tiktok.com/view/product/7001032',{supplier:'东莞市锐科电子厂',supLoc:'广东 东莞',moq:10,shipHours:48,rating:4.6,monthSales:'3,900+',certs:['CE','FCC'],specs:[{name:'颜色',options:['白','黑']}],tiers:[[1,22],[100,20.5],[500,18.5]],gprice:59,listedAt:'2026-10-22',badge:'新品'}],
 ['Zap','七合一 Type-C 扩展坞','电脑配件',49,2.6,'img_power_1','1688','https://detail.1688.com/offer/7001033.html',{supplier:'东莞市锐科电子厂',supLoc:'广东 东莞',moq:5,shipHours:48,rating:4.7,monthSales:'1,300+',certs:['CE','FCC'],specs:[{name:'接口',options:['HDMI + USB3.0×2 + PD']}],tiers:[[1,49],[100,46],[500,42]],gprice:129,listedAt:'2026-11-05',badge:'低起订'}],
 ['Camera','磁吸补光手机支架','摄影器材',18,2.7,'img_cam_1','1688','https://detail.1688.com/offer/7001034.html',{supplier:'金华市万象潮流饰品',supLoc:'浙江 金华',moq:20,shipHours:24,rating:4.5,monthSales:'4,400+',certs:['CE'],specs:[{name:'颜色',options:['黑','白']}],tiers:[[1,18],[200,17],[1000,15.5]],gprice:49,listedAt:'2026-10-02',badge:'热销'}],
 ['Camera','手持云台稳定器 三轴','摄影器材',128,2.4,'img_cam_1','TikTok Shop','https://shop.tiktok.com/view/product/7001035',{supplier:'汕头市澄海影像器材厂',supLoc:'广东 汕头',moq:2,shipHours:72,rating:4.6,monthSales:'620+',certs:['CE','FCC'],specs:[{name:'适配',options:['手机','运动相机']}],tiers:[[1,128],[50,122],[200,114]],gprice:299,listedAt:'2026-11-12',badge:'新品'}],
 ['Zap','便携补光灯棒 30cm','摄影器材',35,2.6,'img_cam_1','1688','https://detail.1688.com/offer/7001036.html',{supplier:'汕头市澄海影像器材厂',supLoc:'广东 汕头',moq:10,shipHours:48,rating:4.7,monthSales:'2,200+',certs:['CE','RoHS'],specs:[{name:'色温',options:['2500K–9000K']}],tiers:[[1,35],[100,33],[500,30]],gprice:89,listedAt:'2026-09-14'}]
].map(([icon,name,category,cost,k,cover,platform,sourceUrl,mall],i)=>{
 const m=mall||{}
 return {icon,name,category,cost,k,cover,platform,sourceUrl,i,gprice:Math.round(cost*2.2),...m,
  certs:m.certs||[],badge:m.badge||'',
  specs:m.specs||[{name:'规格',options:['标准款']}],
  tiers:(m.tiers||[[1,cost]]).map(([qty,price])=>({qty,price}))}
})
// 商品级经营漏斗画像（演示模拟，按 products 下标，必须与 products 一一对应）：ctr=点击率基准，arrive=点击→访客到达率，tilt=访客获取倾向（越大越费流量、转化越低），cart=加购率
const funnelTrait=[
 {ctr:.032,arrive:.72,tilt:.95,cart:.12}, // 0 耳机
 {ctr:.009,arrive:.70,tilt:1.55,cart:.08}, // 1 键盘：点击率低 + 转化偏低
 {ctr:.024,arrive:.68,tilt:1.15,cart:.10}, // 2 手表
 {ctr:.041,arrive:.75,tilt:.70,cart:.15}, // 3 背包
 {ctr:.048,arrive:.74,tilt:.55,cart:.16}, // 4 台灯：高点击高转化
 {ctr:.018,arrive:.62,tilt:1.80,cart:.06}, // 5 相机：访客多、转化低
 {ctr:.026,arrive:.70,tilt:1.00,cart:.12}, // 6 保温杯
 {ctr:.010,arrive:.66,tilt:1.20,cart:.09}, // 7 音箱：点击率低
 {ctr:.029,arrive:.71,tilt:1.05,cart:.13}, // 8 移动电源
 {ctr:.034,arrive:.69,tilt:1.25,cart:.11}, // 9 连衣裙
 {ctr:.043,arrive:.73,tilt:.80,cart:.14}, // 10 T恤
 {ctr:.021,arrive:.70,tilt:2.00,cart:.09}, // 11 充电宝：转化偏低
 {ctr:.030,arrive:.72,tilt:1.00,cart:.12}, // 12 充电器
 {ctr:.036,arrive:.74,tilt:.85,cart:.14}, // 13 数据线
 {ctr:.028,arrive:.71,tilt:1.05,cart:.12}, // 14 开衫
 {ctr:.022,arrive:.68,tilt:1.25,cart:.10}, // 15 牛仔裤
 {ctr:.045,arrive:.75,tilt:.60,cart:.16}, // 16 夜灯
 {ctr:.038,arrive:.73,tilt:.80,cart:.14}, // 17 夹子灯
 {ctr:.020,arrive:.66,tilt:1.40,cart:.08}, // 18 落地灯
 {ctr:.026,arrive:.70,tilt:1.25,cart:.10}, // 19 骨传导耳机
 {ctr:.033,arrive:.72,tilt:.95,cart:.13}, // 20 领夹麦克风
 {ctr:.042,arrive:.74,tilt:.70,cart:.16}, // 21 收纳包
 {ctr:.030,arrive:.70,tilt:1.00,cart:.12}, // 22 旅行双肩包
 {ctr:.034,arrive:.70,tilt:1.15,cart:.11}, // 23 水桶包
 {ctr:.044,arrive:.75,tilt:.65,cart:.17}, // 24 吸管杯
 {ctr:.024,arrive:.68,tilt:1.30,cart:.09}, // 25 折叠水壶
 {ctr:.027,arrive:.70,tilt:1.05,cart:.11}, // 26 煎锅
 {ctr:.031,arrive:.72,tilt:1.00,cart:.12}, // 27 手环
 {ctr:.019,arrive:.64,tilt:1.60,cart:.07}, // 28 儿童手表
 {ctr:.040,arrive:.74,tilt:.75,cart:.15}, // 29 表带
 {ctr:.032,arrive:.72,tilt:1.05,cart:.12}, // 30 支架
 {ctr:.025,arrive:.70,tilt:1.10,cart:.10}, // 31 鼠标
 {ctr:.021,arrive:.66,tilt:1.45,cart:.08}, // 32 扩展坞
 {ctr:.037,arrive:.73,tilt:.90,cart:.13}, // 33 补光支架
 {ctr:.016,arrive:.60,tilt:1.75,cart:.06}, // 34 稳定器
 {ctr:.029,arrive:.71,tilt:1.05,cart:.11}  // 35 补光灯棒
]
// 各渠道的曝光→点击、点击→访客画像（演示模拟）：自然搜索 / 付费广告 / 内容推荐 / 直接访问
const CH_ARRIVE=[.78,.62,.70,.90],CH_CTR=[.036,.052,.028,.16]
// 全球概览演示示例数据（外部市场大盘 · 本地虚构样本，不代表任何平台真实数据）；cats 类目名与 products 的 category 对齐，便于「去选品市场问问」直接命中
const marketOverview={
 updated:'2026-12-15',
 days:['12-02','12-03','12-04','12-05','12-06','12-07','12-08','12-09','12-10','12-11','12-12','12-13','12-14','12-15'],
 heatTrend:[72,74,73,76,78,77,80,79,82,83,85,84,86,88],
 sites:[
  {code:'MY',name:'马来西亚',growth:'+18%',index:82,orders:46,trend:[70,71,73,72,75,74,77,78,77,79,80,81,80,83],hot:'手机配件 · 家居照明',kw:'power bank / desk lamp',band:'RM 25–80',season:'双 12 · 开斋节（3 月）',ask:'马来站 手机配件 采购价 ≤ ¥45'},
  {code:'PH',name:'菲律宾',growth:'+24%',index:78,orders:52,trend:[64,65,66,68,67,70,72,71,73,74,76,75,77,79],hot:'数码音频 · 女装服饰',kw:'wireless earbuds / dress',band:'₱ 199–599',season:'双 12 · 圣诞季',ask:'菲律宾站 耳机 女装 采购价 ≤ ¥60'},
  {code:'TH',name:'泰国',growth:'+15%',index:71,orders:38,trend:[62,61,63,64,63,65,66,68,67,68,69,70,70,72],hot:'家居照明 · 家居厨房',kw:'lamps / tumbler',band:'฿ 129–450',season:'泼水节（4 月）· 双 12',ask:'泰国站 台灯 保温杯 采购价 ≤ ¥40'},
  {code:'SG',name:'新加坡',growth:'+11%',index:64,orders:21,trend:[56,57,56,58,59,58,60,60,61,62,61,63,63,65],hot:'摄影器材 · 电脑配件',kw:'digital camera / keyboard',band:'S$ 15–60',season:'双 12 · 农历新年',ask:'新加坡站 相机 键盘 采购价 ≤ ¥110'},
  {code:'VN',name:'越南',growth:'+27%',index:88,orders:61,trend:[66,69,71,70,73,75,77,76,79,81,82,84,86,89],hot:'女装服饰 · 户外箱包',kw:'t-shirt / backpack',band:'₫ 89k–299k',season:'Tet（1–2 月）· 双 12',ask:'越南站 女装 T恤 背包 采购价 ≤ ¥45'}
 ],
 // share 合计 100；size 为类目市场规模指数（亿元），大屏类目结构占比按 share、加权毛利率按 size×margin 计算
 cats:[
  {name:'手机配件',heat:94,trend:'↑ 升温',comp:'高',gross:'55%–65%',share:18,size:142,yoy:32,margin:60,note:'充电宝、快充头复购高，同质化竞争激烈，靠组合装与认证拉开差异',ask:'手机配件 充电宝 快充 采购价 ≤ ¥45'},
  {name:'女装服饰',heat:90,trend:'↑ 升温',comp:'中',gross:'60%–70%',share:17,size:128,yoy:41,margin:65,note:'T 恤、连衣裙上新快，旺季在双 12 与春节前',ask:'女装服饰 连衣裙 T恤 采购价 ≤ ¥60'},
  {name:'家居照明',heat:82,trend:'→ 平稳',comp:'低',gross:'65%–72%',share:12,size:86,yoy:22,margin:68.5,note:'台灯客单稳定、退货率低，适合新店起量',ask:'家居照明 台灯 高毛利'},
  {name:'数码音频',heat:80,trend:'→ 平稳',comp:'高',gross:'50%–58%',share:10,size:74,yoy:15,margin:54,note:'耳机、音箱需求稳定，注意 IPX5 防水等卖点表述',ask:'数码音频 耳机 音箱 采购价 ≤ ¥70'},
  {name:'户外箱包',heat:74,trend:'↑ 升温',comp:'中',gross:'52%–60%',share:10,size:68,yoy:38,margin:56,note:'通勤双肩包在越南、菲律宾增长明显',ask:'户外箱包 双肩背包 采购价 ≤ ¥45'},
  {name:'家居厨房',heat:70,trend:'→ 平稳',comp:'低',gross:'50%–58%',share:9,size:60,yoy:18,margin:54,note:'保温杯适合 POD 定制，节日礼品属性强',ask:'家居厨房 保温杯 采购价 ≤ ¥30'},
  {name:'智能穿戴',heat:66,trend:'↓ 降温',comp:'高',gross:'45%–52%',share:8,size:52,yoy:-6,margin:48.5,note:'手表同质化重，新品需要健康监测等明确卖点',ask:'智能穿戴 手表 采购价 ≤ ¥60'},
  {name:'电脑配件',heat:61,trend:'→ 平稳',comp:'中',gross:'48%–56%',share:8,size:44,yoy:12,margin:52,note:'便携键盘、支架属于低退货刚需品类',ask:'电脑配件 键盘 采购价 ≤ ¥40'},
  {name:'摄影器材',heat:48,trend:'→ 平稳',comp:'低',gross:'54%–62%',share:8,size:30,yoy:9,margin:58,note:'复古 CCD 相机小众但客单高，需注意运输时效',ask:'摄影器材 相机 采购价 ≤ ¥110'}
 ],
 // 多平台经营全貌（演示示例数据，仅用于全球概览；Shopee 数字不在此硬编码，由经营看板同源数据实时汇总）
 // 每个平台：近 14 天 GMV / 订单 / 广告花费 / 广告成交额 / 退款单 / 预估利润（CNY）与环比增速 %
 platforms:[
  {code:'AMZ',name:'Amazon',short:'AMZ',color:'#ff9900',gmv:312480,orders:1106,ads:28650,adSales:74300,refunds:48,profit:74180,growth:18.6,markets:8},
  {code:'TTS',name:'TikTok Shop',short:'TTS',color:'#25f4ee',gmv:168920,orders:2410,ads:22140,adSales:68500,refunds:142,profit:31620,growth:34.2,markets:7},
  {code:'TEMU',name:'Temu',short:'TEMU',color:'#fb7701',gmv:96340,orders:3020,ads:6820,adSales:18400,refunds:198,profit:12480,growth:21.5,markets:12},
  {code:'MELI',name:'Mercado Libre',short:'MELI',color:'#e6c200',gmv:94560,orders:640,ads:5980,adSales:16900,refunds:27,profit:18900,growth:9.8,markets:4},
  {code:'SHN',name:'SHEIN',short:'SHN',color:'#f472b6',gmv:58270,orders:1320,ads:4310,adSales:9600,refunds:88,profit:9840,growth:15.4,markets:9}
 ],
 // 国家 / 地区经营点位（演示示例数据；lon/lat 用于世界地图定位，platform 为该国主力平台，按 geo 合计不超过对应平台总额的样本）
 geo:[
  {code:'ID',name:'印尼',lon:113.5,lat:-1.5,gmv:48400,orders:1640,growth:26.1,platform:'SP'},
  {code:'VN',name:'越南',lon:106.3,lat:16.0,gmv:41180,orders:1250,growth:19.4,platform:'SP'},
  {code:'TH',name:'泰国',lon:101.0,lat:15.3,gmv:38920,orders:1180,growth:16.8,platform:'SP'},
  {code:'MY',name:'马来西亚',lon:101.9,lat:3.6,gmv:35640,orders:1090,growth:14.2,platform:'SP'},
  {code:'PH',name:'菲律宾',lon:121.6,lat:12.6,gmv:30510,orders:960,growth:22.6,platform:'SP'},
  {code:'SG',name:'新加坡',lon:103.8,lat:1.35,gmv:21400,orders:640,growth:11.3,platform:'SP'},
  {code:'US',name:'美国',lon:-98.5,lat:39.5,gmv:158300,orders:1720,growth:21.8,platform:'AMZ'},
  {code:'DE',name:'德国',lon:10.4,lat:51.1,gmv:52400,orders:610,growth:17.2,platform:'AMZ'},
  {code:'GB',name:'英国',lon:-1.5,lat:53.0,gmv:46800,orders:540,growth:13.5,platform:'AMZ'},
  {code:'JP',name:'日本',lon:138.2,lat:36.2,gmv:38900,orders:450,growth:9.6,platform:'AMZ'},
  {code:'BR',name:'巴西',lon:-51.9,lat:-10.5,gmv:53300,orders:520,growth:18.9,platform:'MELI'},
  {code:'MX',name:'墨西哥',lon:-102.5,lat:23.6,gmv:41260,orders:390,growth:12.4,platform:'MELI'},
  {code:'AE',name:'阿联酋',lon:54.4,lat:24.3,gmv:28760,orders:510,growth:31.5,platform:'TTS'},
  {code:'SA',name:'沙特',lon:45.1,lat:24.0,gmv:24320,orders:440,growth:28.7,platform:'TTS'},
  {code:'FR',name:'法国',lon:2.2,lat:46.6,gmv:26940,orders:310,growth:10.4,platform:'SHN'},
  {code:'AU',name:'澳大利亚',lon:134.0,lat:-25.5,gmv:19870,orders:230,growth:15.1,platform:'TEMU'}
 ]
}
// 演示用类目树（对齐官方 get_category：支持多级层级；类目 ID 为演示值）。
const categoryTree=[
 {id:10000,name:'手机与数码',children:[
  {id:10100,name:'音频设备',children:[{id:100001,name:'蓝牙耳机'},{id:100017,name:'便携音箱'}]},
  {id:10200,name:'电脑外设',children:[{id:100002,name:'键盘鼠标'},{id:100018,name:'支架与扩展坞'}]},
  {id:10300,name:'智能穿戴',children:[{id:100003,name:'智能手表'},{id:100019,name:'智能手环'}]},
  {id:10400,name:'摄影摄像',children:[{id:100004,name:'数码相机'}]},
  {id:10500,name:'手机配件',children:[{id:100007,name:'数据线'},{id:100008,name:'移动电源'}]}
 ]},
 {id:20000,name:'户外运动',children:[
  {id:20100,name:'运动服饰',children:[{id:100011,name:'运动T恤'}]},
  {id:20200,name:'箱包',children:[{id:100005,name:'双肩背包'},{id:100020,name:'斜挎包'}]}
 ]},
 {id:30000,name:'家居生活',children:[
  {id:30100,name:'灯具照明',children:[{id:100006,name:'阅读台灯'}]},
  {id:30200,name:'厨房餐具',children:[{id:100009,name:'马克杯'},{id:100021,name:'保温杯'}]},
  {id:30300,name:'收纳整理',children:[{id:100010,name:'收纳盒'}]}
 ]},
 {id:40000,name:'女装与服饰',children:[
  {id:40100,name:'女装',children:[{id:100022,name:'连衣裙'},{id:100023,name:'女士T恤'}]},
  {id:40200,name:'鞋包配饰',children:[{id:100024,name:'帆布鞋'},{id:100025,name:'斜挎小包'}]}
 ]},
 {id:50000,name:'美妆个护',children:[
  {id:50100,name:'面部护肤',children:[{id:100026,name:'面霜'},{id:100027,name:'洁面乳'}]},
  {id:50200,name:'彩妆',children:[{id:100028,name:'口红'}]},
  {id:50300,name:'个人护理',children:[{id:100029,name:'电动牙刷'}]}
 ]},
 {id:60000,name:'母婴玩具',children:[
  {id:60100,name:'婴童服饰',children:[{id:100030,name:'婴儿连体衣'}]},
  {id:60200,name:'益智玩具',children:[{id:100031,name:'积木'}]},
  {id:60300,name:'喂养用品',children:[{id:100032,name:'儿童吸管杯'}]}
 ]},
 {id:70000,name:'汽车摩托',children:[
  {id:70100,name:'汽车内饰',children:[{id:100033,name:'车载手机支架'}]},
  {id:70200,name:'电子配件',children:[{id:100034,name:'行车记录仪'}]}
 ]},
 {id:80000,name:'宠物用品',children:[
  {id:80100,name:'宠物出行',children:[{id:100035,name:'宠物牵引绳'}]},
  {id:80200,name:'猫狗玩具',children:[{id:100036,name:'猫爬架'}]}
 ]}
]
// 扁平化：categories 包含所有层级节点（level 1/2 非叶子，level 3 为可发布叶子）。
const categories=[]
;(function walkCat(nodes,parent,level,prefix){nodes.forEach(n=>{const path=(prefix?prefix+' / ':'')+n.name;categories.push({id:n.id,name:n.name,parent:parent,level:level,path:path,leaf:!n.children});if(n.children)walkCat(n.children,n.id,level+1,path)})})(categoryTree,null,1,'')
const catById=id=>categories.find(c=>c.id===+id)||null
const catChildren=id=>categories.filter(c=>c.parent===(id==null?null:+id))
const catLeaves=()=>categories.filter(c=>c.leaf)
const catPath=id=>catById(id)?.path||''
const catAncestors=id=>{const out=[];let c=catById(id);while(c){out.unshift(c.id);c=c.parent?catById(c.parent):null}return out}
const catInSubtree=(id,rootId)=>id!=null&&catAncestors(id).includes(+rootId)
const catLegacyMap={'数码音频':100001,'电脑配件':100002,'智能穿戴':100003,'摄影器材':100004,'户外箱包':100005,'家居照明':100006}
const catLeafByKeyword=kw=>{const k=String(kw||'');if(catLegacyMap[k])return catById(catLegacyMap[k]);return catLeaves().find(c=>c.name===k)||catLeaves().find(c=>c.name.includes(k)||k.includes(c.name)||c.path.split(' / ').includes(k))||null}
const brands=[{id:0,name:'Tengo'},{id:1,name:'无品牌'},{id:2,name:'OEM'}]
// 演示成员（认领人 / 负责人 / 操作人）。角色权限：管理员（全部）/ 运营（除删除、店铺授权、财务核销外）/ 只读（仅查看，写操作拦截）。
const members=[{id:'u1',name:'Miles Chen',role:'管理员',ini:'MC'},{id:'u2',name:'Nina Wu',role:'运营',ini:'NW'},{id:'u3',name:'Leo Zhang',role:'只读',ini:'LZ'}]
// 素材库 / 作品库 / 本地上传统一媒体索引（图片 image_id、视频 video_id 演示资源）。
const mediaAssets=[
 {id:'img_ear_1',name:'耳机主图',type:'image',lib:'素材库'},
 {id:'img_ear_2',name:'耳机场景图',type:'image',lib:'素材库'},
 {id:'img_ear_3',name:'耳机细节特写',type:'image',lib:'素材库'},
 {id:'img_key_1',name:'键盘主图',type:'image',lib:'素材库'},
 {id:'img_key_2',name:'键盘折叠展示',type:'image',lib:'素材库'},
 {id:'img_lamp_1',name:'台灯主图',type:'image',lib:'素材库'},
 {id:'img_lamp_2',name:'台灯场景图',type:'image',lib:'素材库'},
 {id:'img_watch_1',name:'手表主图',type:'image',lib:'素材库'},
 {id:'img_bag_1',name:'背包主图',type:'image',lib:'素材库'},
 {id:'img_cam_1',name:'相机主图',type:'image',lib:'素材库'},
 {id:'img_model_1',name:'模特场景图',type:'image',lib:'素材库'},
 {id:'img_blank_1',name:'白底主图模板',type:'image',lib:'作品库'},
 {id:'img_promo_1',name:'年终大促主图',type:'image',lib:'作品库'},
 {id:'art_cup_1',name:'POD 杯子图案 · 森林',type:'image',lib:'作品库'},
 {id:'art_bag_1',name:'POD 帆布袋图案 · 极简线条',type:'image',lib:'作品库'},
 {id:'vid_ear_1',name:'耳机佩戴演示',type:'video',lib:'素材库',dur:24,size:'8.4MB'},
 {id:'vid_key_1',name:'键盘折叠演示',type:'video',lib:'素材库',dur:18,size:'6.1MB'},
 {id:'vid_cup_1',name:'杯子印刷过程',type:'video',lib:'作品库',dur:35,size:'14.2MB'},
 {id:'img_speaker_1',name:'蓝牙音箱主图',type:'image',lib:'素材库'},
 {id:'img_speaker_2',name:'蓝牙音箱场景图',type:'image',lib:'素材库'},
 {id:'img_power_1',name:'移动电源主图',type:'image',lib:'素材库'},
 {id:'img_dress_1',name:'连衣裙主图',type:'image',lib:'素材库'},
 {id:'img_tshirt_1',name:'女士T恤主图',type:'image',lib:'素材库'},
 {id:'vid_speaker_1',name:'音箱播放演示',type:'video',lib:'素材库',dur:22,size:'7.2MB'}
]
// 类目属性演示配置（对应 get_attributes；required 为官方必填项示意）。
const categoryAttrs={
 100001:[{id:1001,name:'连接方式',type:'select',options:['蓝牙 5.3','2.4G 无线','有线'],required:true},{id:1002,name:'续航时间',type:'number',unit:'小时',required:false},{id:1033,name:'降噪类型',type:'select',options:['ANC 主动降噪','ENC 通话降噪','无'],required:false},{id:1034,name:'佩戴方式',type:'select',options:['入耳式','半入耳式','头戴式'],required:false},{id:1035,name:'蓝牙版本',type:'select',options:['5.0','5.2','5.3'],required:false},{id:1036,name:'防水等级',type:'select',options:['IPX4','IPX5','IPX7','不防水'],required:false},{id:1037,name:'充电时间',type:'number',unit:'小时',required:false},{id:1038,name:'单次续航',type:'number',unit:'小时',required:false},{id:1039,name:'麦克风',type:'select',options:['有','无'],required:false},{id:1040,name:'型号',type:'textcount',max:20,placeholder:'如 HX-EAR-001',required:false}],
 100017:[{id:1017,name:'蓝牙版本',type:'select',options:['5.0','5.2','5.3'],required:true},{id:1018,name:'防水等级',type:'select',options:['IPX4','IPX5','IPX7','不防水'],required:false}],
 100002:[{id:1003,name:'连接方式',type:'select',options:['蓝牙','2.4G 无线','有线'],required:true},{id:1004,name:'按键数',type:'number',unit:'键',required:false}],
 100018:[{id:1019,name:'适用机型',type:'select',options:['iPhone 15 / 16 系列','iPhone 13 / 14 系列','安卓通用'],required:true},{id:1032,name:'材质',type:'select',options:['铝合金','ABS','硅胶'],required:false}],
 100003:[{id:1005,name:'屏幕尺寸',type:'select',options:['1.6 英寸','1.8 英寸','2.0 英寸'],required:true},{id:1022,name:'表带材质',type:'select',options:['硅胶','尼龙','真皮','金属'],required:false}],
 100019:[{id:1023,name:'防水等级',type:'select',options:['5ATM','IP68','IP67'],required:true}],
 100004:[{id:1006,name:'电池容量',type:'number',unit:'mAh',required:false},{id:1024,name:'像素',type:'number',unit:'万像素',required:true}],
 100007:[{id:1009,name:'接口类型',type:'select',options:['Type-C','Lightning','Micro-USB'],required:true},{id:1010,name:'线长',type:'number',unit:'m',required:false}],
 100008:[{id:1011,name:'电池容量',type:'number',unit:'mAh',required:true},{id:1012,name:'输出功率',type:'number',unit:'W',required:false}],
 100011:[{id:1015,name:'尺码',type:'select',options:['S','M','L','XL','XXL'],required:true},{id:1016,name:'材质',type:'select',options:['纯棉','速干聚酯纤维','混纺'],required:false}],
 100005:[{id:1007,name:'容量',type:'number',unit:'L',required:true},{id:1025,name:'隔层数',type:'number',unit:'个',required:false}],
 100020:[{id:1026,name:'容量',type:'number',unit:'L',required:true}],
 100006:[{id:1008,name:'光源类型',type:'select',options:['LED','卤素','荧光'],required:true},{id:1027,name:'调光方式',type:'select',options:['旋钮','触控','APP 控制','不可调光'],required:false}],
 100009:[{id:1013,name:'容量',type:'number',unit:'ml',required:true},{id:1014,name:'材质',type:'select',options:['陶瓷','玻璃','不锈钢','骨瓷','塑料'],required:false}],
 100021:[{id:1028,name:'保温时长',type:'number',unit:'h',required:true},{id:1029,name:'容量',type:'number',unit:'ml',required:true}],
 100010:[{id:1030,name:'材质',type:'select',options:['PP 塑料','无纺布','棉麻','亚克力'],required:true},{id:1031,name:'尺寸',type:'text',placeholder:'如 30×20×15',required:false}]
}
// 追加属性控件类型：multiselect 多选、color 色块单选、date 日期、bool 开关、select+allowOther（“其他”自定义输入）、dep 属性依赖。
Object.assign(categoryAttrs,{
 100001:[...categoryAttrs[100001],
  {id:1041,name:'功能特性',type:'multiselect',options:['主动降噪','通透模式','低延迟游戏','快充','无线充电'],required:false},
  {id:1042,name:'是否支持无线充电',type:'bool',required:false,dep:{id:1001,in:['蓝牙 5.3','2.4G 无线']}},
  {id:1043,name:'上市时间',type:'date',required:false}],
 100022:[
  {id:1101,name:'领型',type:'select',options:['圆领','V 领','翻领','一字领','方领'],required:true},
  {id:1102,name:'袖长',type:'select',options:['无袖','短袖','五分袖','长袖'],required:true},
  {id:1103,name:'裙长',type:'select',options:['迷你','及膝','中长','长款'],required:true},
  {id:1104,name:'材质',type:'select',options:['棉','聚酯纤维','雪纺','亚麻','针织'],allowOther:true,required:true},
  {id:1105,name:'适用季节',type:'multiselect',options:['春','夏','秋','冬'],required:false},
  {id:1106,name:'主色',type:'color',options:[{name:'黑色',c:'#1f1f1f'},{name:'米白',c:'#efe7d7'},{name:'藏青',c:'#26324a'},{name:'豆沙粉',c:'#c98a92'}],required:true},
  {id:1107,name:'尺码范围',type:'text',placeholder:'如 S–XXL',required:false},
  {id:1108,name:'是否支持定制',type:'bool',required:false}],
 100023:[
  {id:1111,name:'领型',type:'select',options:['圆领','V 领','方领','POLO 领'],required:true},
  {id:1112,name:'袖长',type:'select',options:['短袖','五分袖','长袖'],required:true},
  {id:1113,name:'版型',type:'select',options:['修身','标准','宽松','Oversize'],required:true},
  {id:1114,name:'材质',type:'select',options:['纯棉','莫代尔','涤棉','莱赛尔'],allowOther:true,required:true},
  {id:1115,name:'印花类型',type:'select',options:['纯色','印花','字母','卡通','刺绣'],required:false},
  {id:1116,name:'适用季节',type:'multiselect',options:['春','夏','秋','冬'],required:false},
  {id:1117,name:'主色',type:'color',options:[{name:'白色',c:'#f4f4f4'},{name:'黑色',c:'#1f1f1f'},{name:'雾霾蓝',c:'#7d95a8'},{name:'奶杏',c:'#e6d3b8'}],required:false},
  {id:1118,name:'是否支持定制',type:'bool',required:false}],
 100024:[
  {id:1121,name:'闭合方式',type:'select',options:['系带','一脚蹬','魔术贴'],required:true},
  {id:1122,name:'鞋面材质',type:'select',options:['帆布','牛仔布','皮革'],required:true},
  {id:1123,name:'鞋底材质',type:'select',options:['橡胶','EVA','PU'],required:false},
  {id:1124,name:'尺码',type:'select',options:['35','36','37','38','39','40','41','42','43'],required:true},
  {id:1125,name:'适用场景',type:'select',options:['日常通勤','休闲','运动'],required:false},
  {id:1126,name:'主色',type:'color',options:[{name:'白色',c:'#f4f4f4'},{name:'黑色',c:'#1f1f1f'},{name:'军绿',c:'#4d5a3a'},{name:'姜黄',c:'#d9a531'}],required:true},
  {id:1127,name:'是否加绒',type:'bool',required:false},
  {id:1128,name:'上市时间',type:'date',required:false}],
 100025:[
  {id:1131,name:'材质',type:'select',options:['PU 皮','帆布','尼龙','真皮'],allowOther:true,required:true},
  {id:1132,name:'容量',type:'number',unit:'L',required:false},
  {id:1133,name:'肩带长度',type:'number',unit:'cm',required:false},
  {id:1134,name:'闭合方式',type:'select',options:['拉链','磁扣','翻盖','抽绳'],required:true},
  {id:1135,name:'适用场景',type:'select',options:['日常通勤','约会','旅行','运动'],required:false},
  {id:1136,name:'主色',type:'color',options:[{name:'黑色',c:'#1f1f1f'},{name:'焦糖棕',c:'#9b6a3f'},{name:'奶白',c:'#f1ead9'},{name:'酒红',c:'#7a2b3a'}],required:true},
  {id:1137,name:'是否支持定制',type:'bool',required:false}],
 100026:[
  {id:1141,name:'肤质',type:'multiselect',options:['干性','油性','混合性','敏感肌','中性'],required:true},
  {id:1142,name:'功效',type:'multiselect',options:['保湿','美白','抗皱','舒缓','控油','修护'],required:true},
  {id:1143,name:'净含量',type:'number',unit:'g',required:true},
  {id:1144,name:'保质期',type:'number',unit:'个月',required:true},
  {id:1145,name:'限期使用日期',type:'date',required:false},
  {id:1146,name:'质地',type:'select',options:['乳液','霜状','凝胶','啫喱'],required:false},
  {id:1147,name:'产地类型',type:'select',options:['国产','进口'],required:false},
  {id:1148,name:'是否含酒精',type:'bool',required:false},
  {id:1149,name:'批准文号',type:'textcount',max:30,placeholder:'如 国妆网备字…',required:false}],
 100027:[
  {id:1151,name:'肤质',type:'multiselect',options:['干性','油性','混合性','敏感肌','中性'],required:true},
  {id:1152,name:'清洁类型',type:'select',options:['氨基酸','皂基','APG'],required:true},
  {id:1153,name:'功效',type:'multiselect',options:['保湿','控油','深层清洁','温和舒缓'],required:false},
  {id:1154,name:'净含量',type:'number',unit:'ml',required:true},
  {id:1155,name:'质地',type:'select',options:['泡沫','膏状','啫喱'],required:false},
  {id:1156,name:'保质期',type:'number',unit:'个月',required:false},
  {id:1157,name:'是否含皂基',type:'bool',required:false}],
 100028:[
  {id:1161,name:'色号',type:'color',options:[{name:'正红',c:'#c2182b'},{name:'豆沙',c:'#a45a56'},{name:'枫叶棕',c:'#8a3b2a'},{name:'珊瑚橘',c:'#e0664a'},{name:'裸粉',c:'#d49a94'}],required:true},
  {id:1162,name:'质地',type:'select',options:['哑光','丝绒','水光','缎面'],required:true},
  {id:1163,name:'净含量',type:'number',unit:'g',required:true},
  {id:1164,name:'功效',type:'multiselect',options:['显白','持久','滋润','不沾杯'],required:false},
  {id:1165,name:'保质期',type:'number',unit:'个月',required:false},
  {id:1166,name:'是否防水',type:'bool',required:false},
  {id:1167,name:'限期使用日期',type:'date',required:false}],
 100029:[
  {id:1171,name:'电源方式',type:'select',options:['USB 充电','充电座','电池式'],required:true},
  {id:1172,name:'清洁模式数',type:'number',unit:'种',required:true},
  {id:1173,name:'续航时间',type:'number',unit:'天',required:false},
  {id:1174,name:'防水等级',type:'select',options:['IPX5','IPX6','IPX7','IPX7+'],required:false},
  {id:1175,name:'刷毛材质',type:'select',options:['杜邦尼龙','软毛','硅胶'],required:false},
  {id:1176,name:'适用人群',type:'select',options:['成人','儿童','通用'],required:false},
  {id:1177,name:'是否含电池',type:'bool',required:false}],
 100030:[
  {id:1181,name:'月龄',type:'select',options:['0-3 个月','3-6 个月','6-12 个月','12-24 个月'],required:true},
  {id:1182,name:'材质',type:'select',options:['纯棉','有机棉','莫代尔','竹纤维'],allowOther:true,required:true},
  {id:1183,name:'安全等级',type:'select',options:['A 类','B 类'],required:true},
  {id:1184,name:'适用季节',type:'multiselect',options:['春','夏','秋','冬'],required:false},
  {id:1185,name:'闭合方式',type:'select',options:['按扣','拉链','系带'],required:false},
  {id:1186,name:'主色',type:'color',options:[{name:'奶白',c:'#f1ead9'},{name:'浅蓝',c:'#a9c6e0'},{name:'浅粉',c:'#f0c4cd'},{name:'嫩黄',c:'#f4e08b'}],required:false},
  {id:1187,name:'是否支持定制',type:'bool',required:false}],
 100031:[
  {id:1191,name:'适用年龄',type:'select',options:['3-5 岁','6-8 岁','9-12 岁','12 岁以上'],required:true},
  {id:1192,name:'颗粒数',type:'number',unit:'颗',required:true},
  {id:1193,name:'材质',type:'select',options:['ABS 塑料','木质','硅胶'],required:true},
  {id:1194,name:'主题',type:'select',options:['城市','太空','动物','车辆','建筑'],allowOther:true,required:false},
  {id:1195,name:'认证',type:'multiselect',options:['3C 认证','CE','EN71'],required:false},
  {id:1196,name:'是否含电池',type:'bool',required:false},
  {id:1197,name:'主色',type:'color',options:[{name:'多色混装',c:'#e0664a'},{name:'单色',c:'#5b8def'},{name:'原木色',c:'#d6b98c'}],required:false},
  {id:1198,name:'包装尺寸',type:'text',placeholder:'如 30×20×15 cm',required:false}],
 100032:[
  {id:1201,name:'容量',type:'number',unit:'ml',required:true},
  {id:1202,name:'材质',type:'select',options:['Tritan','PP 塑料','不锈钢','硅胶'],required:true},
  {id:1203,name:'适用年龄',type:'select',options:['6 个月以上','1 岁以上','3 岁以上'],required:true},
  {id:1204,name:'耐温',type:'number',unit:'°C',required:false},
  {id:1205,name:'手柄类型',type:'select',options:['双手柄','单手柄','无手柄'],required:false},
  {id:1206,name:'是否防漏',type:'bool',required:false},
  {id:1207,name:'是否可高温消毒',type:'bool',required:false},
  {id:1208,name:'主色',type:'color',options:[{name:'天蓝',c:'#8ec1e6'},{name:'樱粉',c:'#f2b7c5'},{name:'草绿',c:'#9fd08a'},{name:'奶黄',c:'#f5e3a0'}],required:false}],
 100033:[
  {id:1211,name:'固定方式',type:'select',options:['出风口','仪表台','挡风玻璃','中控磁吸'],required:true},
  {id:1212,name:'材质',type:'select',options:['ABS','铝合金','硅胶+PC'],required:true},
  {id:1213,name:'适用手机宽度',type:'number',unit:'cm',required:false},
  {id:1214,name:'适配车型',type:'text',placeholder:'如 通用 / 特定车型',required:false},
  {id:1215,name:'是否磁吸',type:'bool',required:false},
  {id:1216,name:'是否支持无线充电',type:'bool',required:false},
  {id:1217,name:'主色',type:'color',options:[{name:'黑色',c:'#1f1f1f'},{name:'银色',c:'#b9bec7'},{name:'碳纤维纹',c:'#3a3a3a'}],required:false}],
 100034:[
  {id:1221,name:'分辨率',type:'select',options:['1080P','2K','4K'],required:true},
  {id:1222,name:'镜头数量',type:'select',options:['单镜头','双镜头','三镜头'],required:true},
  {id:1223,name:'安装方式',type:'select',options:['吸盘','粘贴','后视镜'],required:true},
  {id:1224,name:'屏幕尺寸',type:'number',unit:'英寸',required:false},
  {id:1225,name:'最大存储容量',type:'number',unit:'GB',required:false},
  {id:1226,name:'供电方式',type:'select',options:['点烟器','保险盒降压线','USB'],required:false},
  {id:1227,name:'是否带夜视',type:'bool',required:false},
  {id:1228,name:'是否带 GPS',type:'bool',required:false}],
 100035:[
  {id:1231,name:'适用宠物',type:'select',options:['小型犬','中型犬','大型犬','猫','通用'],required:true},
  {id:1232,name:'类型',type:'select',options:['胸背带','项圈+牵引绳','自动伸缩'],required:true},
  {id:1233,name:'材质',type:'select',options:['尼龙','涤纶','皮革'],required:true},
  {id:1234,name:'长度',type:'number',unit:'m',required:false},
  {id:1235,name:'可承受体重',type:'number',unit:'kg',required:false},
  {id:1236,name:'主色',type:'color',options:[{name:'红色',c:'#c0392b'},{name:'蓝色',c:'#3b6fb6'},{name:'黑色',c:'#1f1f1f'},{name:'荧光绿',c:'#8fd14f'}],required:false},
  {id:1237,name:'是否可伸缩',type:'bool',required:false},
  {id:1238,name:'是否反光',type:'bool',required:false}],
 100036:[
  {id:1241,name:'高度',type:'number',unit:'cm',required:true},
  {id:1242,name:'材质',type:'select',options:['剑麻+刨花板','绒布+剑麻','实木'],required:true},
  {id:1243,name:'层数',type:'number',unit:'层',required:false},
  {id:1244,name:'适用猫体重',type:'number',unit:'kg',required:false},
  {id:1245,name:'安装方式',type:'select',options:['落地组装','靠墙固定'],required:false},
  {id:1246,name:'是否可拆洗',type:'bool',required:false},
  {id:1247,name:'主色',type:'color',options:[{name:'米白',c:'#efe7d7'},{name:'灰色',c:'#9aa0a6'},{name:'咖色',c:'#8a6a4b'}],required:false}]
})
// 通用选填属性池：保证每个叶子类目至少有 8 个属性（不足时自动补齐）。
const genericAttrPool=[
 {name:'型号',type:'textcount',max:30,placeholder:'如 HX-001',required:false},
 {name:'主颜色',type:'color',options:[{name:'黑色',c:'#1f1f1f'},{name:'白色',c:'#f4f4f4'},{name:'灰色',c:'#9aa0a6'},{name:'蓝色',c:'#3b6fb6'},{name:'粉色',c:'#e3a6b4'}],required:false},
 {name:'原产地',type:'select',options:['中国','越南','泰国','马来西亚','印尼'],allowOther:true,required:false},
 {name:'是否支持定制',type:'bool',required:false},
 {name:'上市时间',type:'date',required:false},
 {name:'包装清单',type:'text',placeholder:'如 主机 ×1、说明书 ×1',required:false},
 {name:'材质',type:'select',options:['塑料','金属','木质','布料'],allowOther:true,required:false},
 {name:'净重',type:'number',unit:'g',required:false}
]
catLeaves().forEach(leaf=>{
 const list=categoryAttrs[leaf.id]||(categoryAttrs[leaf.id]=[])
 let k=1
 for(const g of genericAttrPool){
  if(list.length>=8)break
  if(list.some(a=>a.name===g.name))continue
  list.push({...g,id:leaf.id*100+k++})
 }
})
const wave=[.72,.79,.76,.95,.84,.91,.87,1.01,.89,.82,.96,1.12,1.03,1.07,1.21,.99,1.08,.95,1.04,1.14,1.23,1.08,1.15,1.02,1.17,1.29,1.19,1.34,1.28,1.46]
const split=(total,weights)=>{
 const base=weights.reduce((a,b)=>a+b,0)
 if(!base)return weights.map(()=>0)
 let last=weights.length-1
 for(let i=weights.length-1;i>=0;i--)if(weights[i]){last=i;break}
 let left=total
 return weights.map((w,i)=>{
   // 取整余数给最后一个有权重的项，避免余数落到权重为 0 的商品上
   const value=i===last?left:Math.floor(total*w/base)
   if(i!==last)left-=value
   return value
 })
}
// 每家店铺的在架商品（按 seedShopItems 的 sourceProduct 映射）：经营分摊、订单样本、商品分析都以此为口径，不随本机增删在线商品而变。
const shopCarried=(()=>{
 const m={}
 seedShopItems().forEach(si=>{if(si.sourceProduct==null)return;(m[si.shopIdx]=m[si.shopIdx]||[]).push(si.sourceProduct)})
 return m
})()
const carriedOf=shopIdx=>shopCarried[shopIdx]||products.map((_,i)=>i)
const carriedProduct=(shopIdx,k)=>{const l=carriedOf(shopIdx);return l[((k%l.length)+l.length)%l.length]}
// 广告花费 / 广告成交额与「广告投放」模块同源：取该店计划近 30 天日数据（adDailyAgg）；更早日期（t<31）按日均 ×0.88 推算，
// 保证看板 / 财务 / 营销分析引用的是同一份广告样本（广告模块增删改计划后，看板随之变化）。
let _adDaySig='',_adShopDaily={}
function adShopDay(si,t){
 if(typeof adDailyAgg!=='function'||typeof adDb!=='function')return null
 const cs=adDb().campaigns||[],sig=cs.map(c=>c.id+c.status+(c.perf?c.perf.spend+'/'+c.perf.gmv:'')).join('|')
 if(sig!==_adDaySig){_adDaySig=sig;_adShopDaily={}}
 if(!_adShopDaily[si])_adShopDaily[si]=adDailyAgg(cs.filter(c=>c.shop===si))
 const d=_adShopDaily[si],i=t-31
 if(i>=0&&i<d.length)return {ads:Math.round(d[i].spend*100)/100,adSales:Math.round(d[i].gmv*100)/100}
 const avg=d.reduce((o,x)=>({ads:o.ads+x.spend,adSales:o.adSales+x.gmv}),{ads:0,adSales:0}),k=t<31?.88:1
 return {ads:Math.round(avg.ads/d.length*k*100)/100,adSales:Math.round(avg.adSales/d.length*k*100)/100}
}
// t 为距基准日的倒序号（60 = 2026-12-16，59 = 12-15，依此类推）。
function dayData(shop,t){
 const meta=siteMeta[shop.code],aov=97+shop.i*9
 const gross=Math.round(shop.base*wave[t%30]*(t<30?.84:1)*(1+.055*Math.sin(t+shop.i))*(shop.i===2&&t>=46?.67:1))
 const paid=Math.max(1,Math.round(gross/aov))
 const adS=adShopDay(shop.i,t),ads=adS?adS.ads:Math.round(gross*.094),adSales=adS?adS.adSales:Math.round(gross*.30)
 const placed=paid+Math.ceil(paid*(shop.i===4?.30:.12))
 const refunds=Math.floor(paid*(shop.i===4?.15:.046)+.35)
 const refundCost=Math.round(refunds*aov*.9)
 const weights=products.map(p=>carriedOf(shop.i).includes(p.i)?8+((shop.i+p.i)%6)*4+4*Math.sin(t/5+p.i):0)
 const ws=weights.reduce((a,b)=>a+b,0)
 const goods=Math.round(gross*weights.reduce((a,w,i)=>a+w/ws/products[i].k,0))
 const shipping=Math.round(paid*meta.ship)
 const net=gross-refundCost
 const commission=Math.round(net*meta.comm),txnFee=Math.round(net*platformRates.txn),serviceFee=Math.round(net*platformRates.service)
 const fees=commission+txnFee+serviceFee
 const profit=net-goods-shipping-fees-ads
 const visits=Math.round(paid*(21+shop.i*2.1+2*Math.sin(t/3)+(shop.i===2&&t>=46?15:0)+(shop.i===5?5:0)))
 const channels=[48+7*Math.sin(t/3),shop.i===1?48:25,17,10]
 const traffic=split(visits,channels),orders=split(paid,channels.map((w,j)=>w*[1.3,.75,1.1,.85][j]))
 const sku=split(gross,weights),units=split(paid,weights)
 // 商品级漏斗（演示模拟）：曝光 → 点击 → 访客 → 加购 → 支付。Σ各商品 = 当日店铺合计，与渠道拆分同源。
 const vw=weights.map((w,i)=>w*funnelTrait[i].tilt*(.9+.2*Math.abs(Math.sin(t/6+i*1.7+shop.i))))
 const pv=split(visits,vw)
 const pclicks=pv.map((v,i)=>v?Math.ceil(v/(funnelTrait[i].arrive*(1+.1*Math.sin(t/4+i*.9+shop.i)))):0)
 const pimp=pclicks.map((c,i)=>c?Math.ceil(c/(funnelTrait[i].ctr*(1+.14*Math.sin(t/5+i*1.3+shop.i)))):0)
 const pcarts=pv.map((v,i)=>{const u=Math.min(units[i],v);return Math.round(u+(v-u)*funnelTrait[i].cart*(1+.18*Math.sin(t/3+i)))})
 const totClicks=pclicks.reduce((a,b)=>a+b,0),totImp=pimp.reduce((a,b)=>a+b,0)
 // 渠道级曝光 / 点击：与商品级共享当日总曝光、总点击（只换拆分维度），Σ渠道 = Σ商品 = 当日合计
 const cclicks=split(totClicks,traffic.map((v,j)=>v/CH_ARRIVE[j]))
 const cimp=split(totImp,traffic.map((v,j)=>v/(CH_ARRIVE[j]*CH_CTR[j])))
 return {sales:gross,paid,ads,adSales,profit,placed,refunds,refundCost,goods,shipping,fees,commission,txnFee,serviceFee,visits,carts:pcarts.reduce((a,b)=>a+b,0),
  sku,units,traffic,orders,pv,pclicks,pimp,pcarts,cclicks,cimp}
}
// 订单中心与经营看板同源：取近 3 天（12/16 待发货、12/15 运输中、12/14 已完成）的支付订单样本。
// 最近三天运营订单和收入台账共用原始支付金额、订单号和成交规格。
const orderSeedItems=seedShopItems()
const orderSNFor=(s,dayLabel,k)=>'SP26'+dayLabel+String(s.i+1).padStart(2,'0')+String(k+1).padStart(4,'0')
const orderWeights=(s,t,n)=>Array.from({length:n},(_,k)=>1+((k*37+(s.i*131+t*17)*13)%23)/10)
const orders=stores.flatMap(s=>[60,59,58].flatMap(t=>{
 const d=dayData(s,t),dayLabel='12'+String(16-(60-t)).padStart(2,'0'),statusByAge={60:'待发货',59:'运输中',58:'已完成'}[t]
 const amounts=split(d.sales,orderWeights(s,t,d.paid))
 return Array.from({length:d.paid},(_,k)=>{
  const seq=k+1,qty=seq===5?2:seq%4===1?3:1
  return {
   shop:s,number:orderSNFor(s,dayLabel,k),qty,
   product:products[carriedProduct(s.i,k)].name,status:statusByAge,amount:amounts[k],
   after:statusByAge==='已完成'&&k<d.refunds
  }
 })
}))
// —— 商品域种子数据（对齐官方实体：global_item / publish_task / shop item）——
function seedDraftsBase(){
 return [
  {id:'D1006',claimedBy:'u1',claimedAt:'2026-12-16 09:30',assignee:'u1',type:'global',owner:'蓝鲸跨境',merchantId:'M1001',sourceProduct:6,globalItemId:null,name:'POD 定制保温杯 450ml',categoryId:100021,categoryName:'家居生活 / 厨房餐具 / 保温杯',brand:'Tengo',description:'316 不锈钢内胆，12 小时长效保温，支持 POD 定制图案，400ml 轻量随行。',
   attributes:{1028:'12',1029:'450'},source:{type:'公共采集',platform:'1688',url:'https://detail.1688.com/offer/7001007.html',productId:6,cost:22,collectedAt:'2026-12-16 09:20'},
   images:['art_cup_1','img_blank_1'],tier:[{name:'颜色',options:['雾白','墨绿']}],models:[
    {globalModelId:null,label:'雾白',tiers:['雾白'],sku:'POD-CUP-WHT',price:49,stock:120,cost:22},
    {globalModelId:null,label:'墨绿',tiers:['墨绿'],sku:'POD-CUP-GRN',price:49,stock:80,cost:22}],
   weight:.32,dim:{l:9,w:9,h:20},daysToShip:2,condition:'NEW',video:'vid_cup_1',warranty:0,origin:'中国',remark:'POD-CUP-450',
   targets:[{shopIdx:0,shopRegion:'MY',taskId:null,status:'待发布',itemId:null,failReason:''},{shopIdx:1,shopRegion:'PH',taskId:null,status:'待发布',itemId:null,failReason:''}],
   createdAt:'2026-12-16 09:30',updatedAt:'2026-12-16 09:40'},
  {id:'D1001',claimedBy:'u1',claimedAt:'2026-12-14 10:12',assignee:'u1',type:'global',owner:'蓝鲸跨境',merchantId:'M1001',sourceProduct:0,globalItemId:'G1001',name:'云感无线降噪耳机',categoryId:100001,categoryName:'手机与数码 / 音频设备 / 蓝牙耳机',brand:'Tengo',description:'轻量主动降噪耳机，蓝牙 5.3，续航 30 小时。',
   attributes:{1001:'蓝牙 5.3',1002:'30 小时'},source:{type:'公共采集',platform:'1688',url:'https://detail.1688.com/offer/7001001.html',productId:0,cost:68,collectedAt:'2026-12-10 10:10'},
   images:['img_ear_1','img_ear_2','img_ear_3'],tier:[{name:'颜色',options:['曜石黑','云雾白']}],models:[
    {globalModelId:'GM1001-1',label:'曜石黑',tiers:['曜石黑'],sku:'BK-EAR-BLK',price:149,stock:220,loc:{CNZ:220},cost:68,siteCost:{MY:68,PH:68}},
    {globalModelId:'GM1001-2',label:'云雾白',tiers:['云雾白'],sku:'BK-EAR-WHT',price:149,stock:160,loc:{CNZ:160},cost:68,siteCost:{MY:68,PH:68}}],
   weight:.35,dim:{l:16,w:12,h:8},daysToShip:2,condition:'NEW',video:'vid_ear_1',warranty:12,origin:'中国',remark:'',
   targets:[{shopIdx:0,shopRegion:'MY',taskId:'PT1001',status:'成功',itemId:8801001,failReason:''},{shopIdx:1,shopRegion:'PH',taskId:'PT1002',status:'成功',itemId:8802001,failReason:''}],
   createdAt:'2026-12-10 10:20',updatedAt:'2026-12-14 16:05'},
  {id:'D1002',claimedBy:'u2',claimedAt:'2026-12-15 09:40',assignee:'u2',type:'global',owner:'蓝鲸跨境',merchantId:'M1001',sourceProduct:1,globalItemId:'G1002',name:'便携折叠蓝牙键盘',categoryId:100002,categoryName:'手机与数码 / 电脑外设 / 键盘鼠标',brand:'Tengo',description:'三折便携设计，支持三设备切换。',
   attributes:{1003:'蓝牙 + 2.4G'},source:{type:'公共采集',platform:'1688',url:'https://detail.1688.com/offer/7001002.html',productId:1,cost:36,collectedAt:'2026-12-11 14:00'},
   images:['img_key_1','img_key_2'],tier:[],models:[{globalModelId:'GM1002-1',label:'默认',tiers:[],sku:'BK-KEY-BLK',price:79,stock:300,loc:{CNZ:300},cost:36,siteCost:{MY:36,PH:36}}],
   weight:.28,dim:{l:15,w:9,h:2},daysToShip:2,condition:'NEW',video:'vid_key_1',warranty:6,origin:'中国',remark:'',
   targets:[{shopIdx:4,shopRegion:'MY',taskId:'PT1003',status:'成功',itemId:8805001,failReason:''},{shopIdx:1,shopRegion:'PH',taskId:'PT1004',status:'待核实',itemId:null,failReason:'发布结果待确认（RESULT_UNKNOWN）：轮询超时，请重新查询发布任务结果'}],
   createdAt:'2026-12-11 14:10',updatedAt:'2026-12-15 09:42'},
  {id:'D1003',claimedBy:'u1',claimedAt:'2026-12-12 15:20',assignee:'u1',type:'global',owner:'木棉贸易',merchantId:'M1002',sourceProduct:4,globalItemId:'G1003',name:'柔光阅读台灯',categoryId:100006,categoryName:'家居生活 / 灯具照明 / 阅读台灯',brand:'Tengo',description:'三档色温，无频闪阅读台灯。',
   attributes:{1008:'LED',1027:'触控'},source:{type:'公共采集',platform:'淘宝',url:'https://item.taobao.com/item.htm?id=7001005',productId:4,cost:24,collectedAt:'2026-12-09 10:50'},
   images:['img_lamp_1','img_lamp_2'],tier:[],models:[{globalModelId:'GM1003-1',label:'默认',tiers:[],sku:'BM-LAMP-WHT',price:53,stock:180,loc:{CNZ:60,TH000001Z:120},cost:24,siteCost:{TH:24,MY:24,PH:24}}],
   weight:.6,dim:{l:22,w:16,h:12},daysToShip:3,condition:'NEW',
   targets:[{shopIdx:2,shopRegion:'TH',taskId:'PT1005',status:'成功',itemId:8803001,failReason:''},{shopIdx:9,shopRegion:'MY',taskId:'PT1013',status:'成功',itemId:8811001,failReason:''},{shopIdx:10,shopRegion:'PH',taskId:'PT1011',status:'成功',itemId:8812001,failReason:''}],
   createdAt:'2026-12-09 11:05',updatedAt:'2026-12-14 10:20'},
  {id:'D1004',claimedBy:'u3',claimedAt:'2026-12-15 17:30',assignee:'u3',type:'global',owner:'木棉贸易',merchantId:'M1002',sourceProduct:3,globalItemId:null,name:'城市通勤双肩背包',categoryId:null,categoryName:'',brand:'Tengo',description:'',
   attributes:{},source:{type:'公共采集',platform:'1688',url:'https://detail.1688.com/offer/7001004.html',productId:3,cost:39,collectedAt:'2026-12-15 17:25'},
   images:[],tier:[],models:[{globalModelId:null,label:'默认',tiers:[],sku:'BM-BAG-BLK',price:86,stock:160,cost:39}],
   weight:.7,dim:{l:30,w:20,h:45},daysToShip:2,condition:'NEW',targets:[{shopIdx:2,shopRegion:'TH',taskId:null,status:'待发布',itemId:null,failReason:''},{shopIdx:9,shopRegion:'MY',taskId:null,status:'待发布',itemId:null,failReason:''},{shopIdx:10,shopRegion:'PH',taskId:null,status:'待发布',itemId:null,failReason:''}],createdAt:'2026-12-15 17:30',updatedAt:'2026-12-16 09:30'},
  {id:'D1005',claimedBy:'u2',claimedAt:'2026-12-15 18:00',assignee:'u3',type:'standard',owner:'木棉贸易',merchantId:null,sourceProduct:2,globalItemId:null,shopIdx:3,name:'轻量运动智能手表',categoryId:100003,categoryName:'手机与数码 / 智能穿戴 / 智能手表',brand:'Tengo',description:'1.6 英寸 AMOLED 屏，心率与睡眠监测。',
   attributes:{1005:'1.6 英寸'},source:{type:'本地新建',productId:null,collectedAt:'2026-12-15 18:00'},
   images:['img_watch_1'],tier:[{name:'颜色',options:['午夜黑','雾银']}],models:[
    {globalModelId:null,label:'午夜黑',tiers:['午夜黑'],sku:'IS-WATCH-BLK',price:114,stock:60,cost:52},
    {globalModelId:null,label:'雾银',tiers:['雾银'],sku:'IS-WATCH-SLV',price:114,stock:40,cost:52}],
   weight:.05,dim:{l:12,w:8,h:4},daysToShip:2,condition:'NEW',targets:[],createdAt:'2026-12-15 18:00',updatedAt:'2026-12-15 18:00'},
  // —— 以下为丰富演示场景的扩展草稿：覆盖 已创建未发布 / 发布失败 / 部分失败(失败) / 本土店待发布与已发布 / 未升级店待发布 / 另一份编辑中 ——
  {id:'D1014',claimedBy:'u3',claimedAt:'2026-12-15 16:00',assignee:'u3',type:'global',owner:'蓝鲸跨境',merchantId:'M1001',sourceProduct:9,globalItemId:null,name:'法式碎花连衣裙',categoryId:100022,categoryName:'女装与服饰 / 女装 / 连衣裙',brand:'',description:'',
   attributes:{},source:{type:'公共采集',platform:'1688',url:'https://detail.1688.com/offer/7001010.html',productId:9,cost:58,collectedAt:'2026-12-15 15:55'},
   images:[],tier:[{name:'颜色',options:['米白','藏青']}],models:[
    {globalModelId:null,label:'米白',tiers:['米白'],sku:'BK-DRESS-WHT',price:128,stock:80,cost:58},
    {globalModelId:null,label:'藏青',tiers:['藏青'],sku:'BK-DRESS-NVY',price:128,stock:60,cost:58}],
   weight:.28,dim:{l:30,w:22,h:3},daysToShip:3,condition:'NEW',warranty:0,origin:'中国',remark:'',
   targets:[{shopIdx:0,shopRegion:'MY',taskId:null,status:'待发布',itemId:null,failReason:''},{shopIdx:1,shopRegion:'PH',taskId:null,status:'待发布',itemId:null,failReason:''}],createdAt:'2026-12-15 16:00',updatedAt:'2026-12-16 09:35'},
  {id:'D1007',claimedBy:'u1',claimedAt:'2026-12-15 14:15',assignee:'u1',type:'global',owner:'蓝鲸跨境',merchantId:'M1001',sourceProduct:5,globalItemId:'G1004',name:'复古便携数码相机',categoryId:100004,categoryName:'手机与数码 / 摄影摄像 / 数码相机',brand:'Tengo',description:'1600 万像素复古 CCD 风格便携相机，支持 1080P 视频与 32GB 存储扩展。',
   attributes:{1024:'1600',1006:'1200'},source:{type:'公共采集',platform:'1688',url:'https://detail.1688.com/offer/7001006.html',productId:5,cost:106,collectedAt:'2026-12-15 14:10'},
   images:['img_cam_1'],tier:[],models:[{globalModelId:'GM1004-1',label:'默认',tiers:[],sku:'BK-CAM-RETRO',price:235,stock:90,loc:{CNZ:90},cost:106}],
   weight:.32,dim:{l:14,w:11,h:7},daysToShip:2,condition:'NEW',video:null,warranty:12,origin:'中国',remark:'BK-CAM-RETRO',
   targets:[{shopIdx:0,shopRegion:'MY',taskId:null,status:'待发布',itemId:null,failReason:''}],createdAt:'2026-12-15 14:15',updatedAt:'2026-12-15 14:20'},
  {id:'D1008',claimedBy:'u2',claimedAt:'2026-12-14 16:10',assignee:'u2',type:'global',owner:'木棉贸易',merchantId:'M1002',sourceProduct:7,globalItemId:'G1005',name:'便携蓝牙音箱',categoryId:100017,categoryName:'手机与数码 / 音频设备 / 便携音箱',brand:'Tengo',description:'10W 双单元便携蓝牙音箱，IPX5 防水，续航 12 小时。',
   attributes:{1017:'5.3',1018:'IPX5'},source:{type:'公共采集',platform:'1688',url:'https://detail.1688.com/offer/7001008.html',productId:7,cost:18,collectedAt:'2026-12-14 16:05'},
   images:['img_speaker_1','img_speaker_2'],tier:[],models:[{globalModelId:'GM1005-1',label:'默认',tiers:[],sku:'BM-SPK-BLK',price:45,stock:150,loc:{CNZ:150},cost:18}],
   weight:.34,dim:{l:15,w:10,h:8},daysToShip:3,condition:'NEW',video:'vid_speaker_1',warranty:6,origin:'中国',remark:'BM-SPK-BLK',
   targets:[{shopIdx:2,shopRegion:'TH',taskId:'PT1006',status:'失败',itemId:null,failReason:'系统繁忙，请稍后重试（CREATE_PUBLISH_TASK_FAILED）'}],createdAt:'2026-12-14 16:10',updatedAt:'2026-12-14 16:30'},
  {id:'D1009',claimedBy:'u2',claimedAt:'2026-12-14 11:05',assignee:'u2',type:'global',owner:'木棉贸易',merchantId:'M1002',sourceProduct:8,globalItemId:null,name:'20000mAh 移动电源',categoryId:100008,categoryName:'手机与数码 / 手机配件 / 移动电源',brand:'Tengo',description:'20000mAh 大容量移动电源，22.5W 双向快充，支持三设备同时充电。',
   attributes:{1011:'20000',1012:'22.5'},source:{type:'公共采集',platform:'TikTok Shop',url:'https://shop.tiktok.com/view/product/7001009',productId:8,cost:42,collectedAt:'2026-12-14 11:00'},
   images:['img_power_1'],tier:[{name:'颜色',options:['午夜黑','云雾白']}],models:[
    {globalModelId:null,label:'午夜黑',tiers:['午夜黑'],sku:'BM-POWER-BLK',price:92,stock:220,cost:42},
    {globalModelId:null,label:'云雾白',tiers:['云雾白'],sku:'BM-POWER-WHT',price:92,stock:180,cost:42}],
   weight:.42,dim:{l:15,w:10,h:3},daysToShip:3,condition:'NEW',warranty:12,origin:'中国',remark:'BM-POWER-20K',
   targets:[{shopIdx:2,shopRegion:'TH',taskId:null,status:'待发布',itemId:null,failReason:''},{shopIdx:9,shopRegion:'MY',taskId:null,status:'待发布',itemId:null,failReason:''},{shopIdx:10,shopRegion:'PH',taskId:null,status:'待发布',itemId:null,failReason:''}],createdAt:'2026-12-14 11:05',updatedAt:'2026-12-16 09:40'},
  {id:'D1015',claimedBy:'u1',claimedAt:'2026-12-14 09:45',assignee:'u1',type:'standard',owner:'木棉贸易',merchantId:null,sourceProduct:7,globalItemId:null,shopIdx:3,name:'便携蓝牙音箱（SG 店）',categoryId:100017,categoryName:'手机与数码 / 音频设备 / 便携音箱',brand:'Tengo',description:'10W 双单元便携蓝牙音箱，IPX5 防水，续航 12 小时。',
   attributes:{1017:'5.3',1018:'IPX5'},source:{type:'公共采集',platform:'1688',url:'https://detail.1688.com/offer/7001008.html',productId:7,cost:18,collectedAt:'2026-12-14 09:40'},
   images:['img_speaker_1'],tier:[],models:[{globalModelId:null,label:'默认',tiers:[],sku:'SG-SPK-BLK',price:45,stock:35,cost:18}],
   weight:.34,dim:{l:15,w:10,h:8},daysToShip:2,condition:'NEW',warranty:6,origin:'中国',remark:'',
   targets:[{shopIdx:3,shopRegion:'SG',taskId:'PT1019',status:'成功',itemId:8806008,failReason:''}],createdAt:'2026-12-14 09:45',updatedAt:'2026-12-14 10:10'},
  {id:'D1010',claimedBy:'u1',claimedAt:'2026-12-13 17:40',assignee:'u1',type:'standard',owner:'木棉贸易',merchantId:null,sourceProduct:10,globalItemId:null,shopIdx:5,name:'纯棉圆领女士T恤（VN 本土款）',categoryId:100023,categoryName:'女装与服饰 / 女装 / 女士T恤',brand:'Tengo',description:'100% 纯棉面料，宽松版型，透气亲肤，适合日常通勤与休闲穿搭。',
   attributes:{1111:'圆领',1112:'短袖',1113:'宽松',1114:'纯棉'},source:{type:'公共采集',platform:'1688',url:'https://detail.1688.com/offer/7001011.html',productId:10,cost:22,collectedAt:'2026-12-13 17:35'},
   images:['img_tshirt_1','img_model_1'],tier:[{name:'颜色',options:['白色','黑色']}],models:[
    {globalModelId:null,label:'白色',tiers:['白色'],sku:'VN-TSHIRT-WHT',price:48,stock:60,cost:22},
    {globalModelId:null,label:'黑色',tiers:['黑色'],sku:'VN-TSHIRT-BLK',price:48,stock:40,cost:22}],
   weight:.18,dim:{l:30,w:22,h:2},daysToShip:4,condition:'NEW',warranty:0,origin:'中国',remark:'',
   targets:[{shopIdx:5,shopRegion:'VN',taskId:'PT1020',status:'成功',itemId:8809005,failReason:''}],createdAt:'2026-12-13 17:40',updatedAt:'2026-12-13 18:05'},
  {id:'D1013',claimedBy:'u2',claimedAt:'2026-12-13 10:15',assignee:'u3',type:'global',owner:'蓝鲸跨境',merchantId:'M1001',sourceProduct:7,globalItemId:'G1007',name:'便携蓝牙音箱',categoryId:100017,categoryName:'手机与数码 / 音频设备 / 便携音箱',brand:'Tengo',description:'10W 双单元便携蓝牙音箱，IPX5 防水，续航 12 小时。',
   attributes:{1017:'5.3',1018:'IPX5'},source:{type:'公共采集',platform:'1688',url:'https://detail.1688.com/offer/7001008.html',productId:7,cost:18,collectedAt:'2026-12-13 10:10'},
   images:['img_speaker_1','img_speaker_2'],tier:[],models:[{globalModelId:'GM1007-1',label:'默认',tiers:[],sku:'BK-SPK-BLK',price:45,stock:80,loc:{CNZ:80},cost:18,siteCost:{MY:18,PH:18}}],
   weight:.34,dim:{l:15,w:10,h:8},daysToShip:2,condition:'NEW',video:'vid_speaker_1',warranty:6,origin:'中国',remark:'BK-SPK-BLK',
   targets:[{shopIdx:0,shopRegion:'MY',taskId:'PT1009',status:'成功',itemId:8801002,failReason:''},{shopIdx:1,shopRegion:'PH',taskId:'PT1010',status:'失败',itemId:null,failReason:'系统繁忙，请稍后重试（CREATE_PUBLISH_TASK_FAILED）'}],createdAt:'2026-12-13 10:15',updatedAt:'2026-12-13 10:25'},
  {id:'D1012',claimedBy:'u1',claimedAt:'2026-12-12 10:20',assignee:'u1',type:'global',owner:'木棉贸易',merchantId:'M1002',sourceProduct:10,globalItemId:'G1006',name:'纯棉圆领女士T恤',categoryId:100023,categoryName:'女装与服饰 / 女装 / 女士T恤',brand:'Tengo',description:'100% 纯棉面料，宽松版型，透气亲肤，适合日常通勤与休闲穿搭。',
   attributes:{1111:'圆领',1112:'短袖',1113:'宽松',1114:'纯棉'},source:{type:'公共采集',platform:'1688',url:'https://detail.1688.com/offer/7001011.html',productId:10,cost:22,collectedAt:'2026-12-12 10:15'},
   images:['img_tshirt_1','img_model_1'],tier:[],models:[{globalModelId:'GM1006-1',label:'默认',tiers:[],sku:'BM-TSHIRT-WHT',price:49,stock:200,loc:{CNZ:200},cost:22,siteCost:{TH:22,MY:22,PH:22}}],
   weight:.18,dim:{l:30,w:22,h:2},daysToShip:4,condition:'NEW',warranty:0,origin:'中国',remark:'BM-TSHIRT-WHT',
   targets:[{shopIdx:2,shopRegion:'TH',taskId:'PT1008',status:'成功',itemId:8803002,failReason:''},{shopIdx:9,shopRegion:'MY',taskId:'PT1015',status:'成功',itemId:8811002,failReason:''},{shopIdx:10,shopRegion:'PH',taskId:'PT1016',status:'成功',itemId:8812002,failReason:''}],createdAt:'2026-12-12 10:20',updatedAt:'2026-12-12 10:30'},
  {id:'D1011',claimedBy:'u2',claimedAt:'2026-12-11 08:55',assignee:'u2',type:'standard',owner:'木棉贸易',merchantId:null,sourceProduct:3,globalItemId:null,shopIdx:5,name:'城市通勤双肩背包（VN 本土款）',categoryId:100005,categoryName:'户外运动 / 箱包 / 双肩背包',brand:'Tengo',description:'防泼水尼龙面料，20L 容量，独立笔记本隔层。',
   attributes:{1007:'20',1025:'3'},source:{type:'公共采集',platform:'1688',url:'https://detail.1688.com/offer/7001004.html',productId:3,cost:39,collectedAt:'2026-12-11 08:50'},
   images:['img_bag_1'],tier:[],models:[{globalModelId:null,label:'默认',tiers:[],sku:'VN-BAG-BLK',price:86,stock:30,cost:39}],
   weight:.7,dim:{l:30,w:20,h:45},daysToShip:3,condition:'NEW',warranty:0,origin:'中国',remark:'',
   targets:[{shopIdx:5,shopRegion:'VN',taskId:'PT1007',status:'成功',itemId:8809001,failReason:''}],createdAt:'2026-12-11 08:55',updatedAt:'2026-12-11 09:05'},
  // 2026-12-21 数据完整性补齐：给只有 1 款在售商品的橙光优选店（1）与蓝鲸配件专营店（4）各补一个已发布的全球商品，套装 / 加购 / 选品不再缺样本
  {id:'D1016',claimedBy:'u2',claimedAt:'2026-12-15 10:20',assignee:'u2',type:'global',owner:'蓝鲸跨境',merchantId:'M1001',sourceProduct:7,globalItemId:'G1008',name:'便携蓝牙音箱',categoryId:100017,categoryName:'手机与数码 / 音频设备 / 便携音箱',brand:'Tengo',description:'10W 双单元便携蓝牙音箱，IPX5 防水，续航 12 小时。',
   attributes:{1017:'5.3',1018:'IPX5'},source:{type:'公共采集',platform:'1688',url:'https://detail.1688.com/offer/7001008.html',productId:7,cost:18,collectedAt:'2026-12-15 10:15'},
   images:['img_speaker_1','img_speaker_2'],tier:[],models:[{globalModelId:'GM1008-1',label:'默认',tiers:[],sku:'PH-SPK-BLK',price:45,stock:80,loc:{CNZ:80},cost:18,siteCost:{PH:18,MY:18}}],
   weight:.34,dim:{l:15,w:10,h:8},daysToShip:3,condition:'NEW',video:'vid_speaker_1',warranty:6,origin:'中国',remark:'PH-SPK-BLK',
   targets:[{shopIdx:1,shopRegion:'PH',taskId:'PT1017',status:'成功',itemId:8802101,failReason:''},{shopIdx:4,shopRegion:'MY',taskId:'PT1022',status:'成功',itemId:8804102,failReason:''}],createdAt:'2026-12-15 10:20',updatedAt:'2026-12-16 10:05'},
  {id:'D1017',claimedBy:'u1',claimedAt:'2026-12-15 10:25',assignee:'u1',type:'global',owner:'蓝鲸跨境',merchantId:'M1001',sourceProduct:11,globalItemId:'G1009',name:'磁吸无线充电宝 10000mAh',categoryId:100008,categoryName:'手机与数码 / 手机配件 / 移动电源',brand:'Tengo',description:'10000mAh 磁吸无线充电宝，支持 MagSafe 与 20W 快充。',
   attributes:{1011:'10000',1012:'20'},source:{type:'公共采集',platform:'1688',url:'https://detail.1688.com/offer/7001012.html',productId:11,cost:42,collectedAt:'2026-12-15 10:20'},
   images:['img_power_1'],tier:[],models:[{globalModelId:'GM1009-1',label:'默认',tiers:[],sku:'BK-PWR-10K-MY',price:68,stock:120,loc:{CNZ:120},cost:42,siteCost:{MY:42,PH:42}}],
   weight:.26,dim:{l:12,w:8,h:3},daysToShip:2,condition:'NEW',warranty:12,origin:'中国',remark:'BK-PWR-10K-MY',
   targets:[{shopIdx:4,shopRegion:'MY',taskId:'PT1018',status:'成功',itemId:8804101,failReason:''},{shopIdx:1,shopRegion:'PH',taskId:'PT1023',status:'成功',itemId:8802102,failReason:''}],createdAt:'2026-12-15 10:25',updatedAt:'2026-12-16 10:12'},
  // 2026-12-21 多站点发布演示补齐：未升级 / 本土 / 3PF 非 PFF 店铺走 product 单店链路（全球商品接口不返回这些店铺），各补一条发布成功样本
  {id:'D1018',claimedBy:'u2',claimedAt:'2026-12-15 12:20',assignee:'u2',type:'standard',owner:'木棉贸易',merchantId:null,sourceProduct:7,globalItemId:null,shopIdx:7,name:'便携蓝牙音箱（TH 3PF 店）',categoryId:100017,categoryName:'手机与数码 / 音频设备 / 便携音箱',brand:'Tengo',description:'10W 双单元便携蓝牙音箱，IPX5 防水，续航 12 小时，泰国本地仓发货。',
   attributes:{1017:'5.3',1018:'IPX5'},source:{type:'公共采集',platform:'1688',url:'https://detail.1688.com/offer/7001008.html',productId:7,cost:18,collectedAt:'2026-12-15 12:15'},
   images:['img_speaker_1'],tier:[],models:[{globalModelId:null,label:'默认',tiers:[],sku:'TH-SPK-BLK',price:45,stock:52,locStocks:{CNZ:40},shopeeStock:12,cost:18}],
   weight:.34,dim:{l:15,w:10,h:8},daysToShip:3,condition:'NEW',warranty:6,origin:'中国',remark:'TH-SPK-BLK',
   targets:[{shopIdx:7,shopRegion:'TH',taskId:'PT1021',status:'成功',itemId:8808001,failReason:''}],createdAt:'2026-12-15 12:20',updatedAt:'2026-12-15 12:30'},
  // 2026-12-24 演示数据补充（第 104 轮）：每个状态页签都能翻页看到完整形态 —— 发布中 / 发布失败（含待核实）/ 部分失败 / 编辑中（缺品牌 / 缺主图 / 缺重量）/ 待发布
  // —— 发布中 ——
  {id:'D1019',claimedBy:'u2',claimedAt:'2026-12-16 10:40',assignee:'u2',type:'global',owner:'蓝鲸跨境',merchantId:'M1001',sourceProduct:11,globalItemId:'G1010',name:'磁吸无线充电宝 10000mAh',categoryId:100008,categoryName:'手机与数码 / 手机配件 / 移动电源',brand:'Tengo',description:'10000mAh 磁吸无线充电宝，支持 MagSafe 与 20W 快充。',
   attributes:{1011:'10000',1012:'20'},source:{type:'公共采集',platform:'1688',url:'https://detail.1688.com/offer/7001012.html',productId:11,cost:42,collectedAt:'2026-12-16 10:35'},
   images:['img_power_1'],tier:[],models:[{globalModelId:'GM1010-1',label:'默认',tiers:[],sku:'BK-PWR-10K-PH',price:68,stock:100,loc:{CNZ:100},cost:42,siteCost:{PH:42,MY:42}}],
   weight:.26,dim:{l:12,w:8,h:3},daysToShip:2,condition:'NEW',warranty:12,origin:'中国',remark:'BK-PWR-10K-PH',
   targets:[{shopIdx:1,shopRegion:'PH',taskId:'PT1024',status:'发布中',itemId:null,failReason:''}],createdAt:'2026-12-16 10:40',updatedAt:'2026-12-16 11:05'},
  {id:'D1020',claimedBy:'u1',claimedAt:'2026-12-16 10:50',assignee:'u1',type:'global',owner:'木棉贸易',merchantId:'M1002',sourceProduct:4,globalItemId:'G1011',name:'柔光阅读台灯',categoryId:100006,categoryName:'家居生活 / 灯具照明 / 阅读台灯',brand:'Tengo',description:'三档色温，无频闪阅读台灯。',
   attributes:{1008:'LED',1027:'触控'},source:{type:'公共采集',platform:'淘宝',url:'https://item.taobao.com/item.htm?id=7001005',productId:4,cost:24,collectedAt:'2026-12-16 10:45'},
   images:['img_lamp_1','img_lamp_2'],tier:[],models:[{globalModelId:'GM1011-1',label:'默认',tiers:[],sku:'BM-LAMP-TH2',price:53,stock:180,loc:{CNZ:100,TH000001Z:80},cost:24,siteCost:{TH:24,MY:24}}],
   weight:.6,dim:{l:22,w:16,h:12},daysToShip:3,condition:'NEW',warranty:0,origin:'中国',remark:'BM-LAMP-TH2',
   targets:[{shopIdx:2,shopRegion:'TH',taskId:'PT1025',status:'发布中',itemId:null,failReason:''},{shopIdx:9,shopRegion:'MY',taskId:'PT1026',status:'发布中',itemId:null,failReason:''}],createdAt:'2026-12-16 10:50',updatedAt:'2026-12-16 11:10'},
  {id:'D1021',claimedBy:'u2',claimedAt:'2026-12-16 11:00',assignee:'u2',type:'global',owner:'蓝鲸跨境',merchantId:'M1001',sourceProduct:1,globalItemId:'G1012',name:'便携折叠蓝牙键盘',categoryId:100002,categoryName:'手机与数码 / 电脑外设 / 键盘鼠标',brand:'Tengo',description:'三折便携设计，支持三设备切换。',
   attributes:{1003:'蓝牙 + 2.4G'},source:{type:'公共采集',platform:'1688',url:'https://detail.1688.com/offer/7001002.html',productId:1,cost:36,collectedAt:'2026-12-16 10:55'},
   images:['img_key_1','img_key_2'],tier:[],models:[{globalModelId:'GM1012-1',label:'默认',tiers:[],sku:'BK-KEY-BLK2',price:79,stock:200,loc:{CNZ:200},cost:36,siteCost:{MY:36}}],
   weight:.28,dim:{l:15,w:9,h:2},daysToShip:2,condition:'NEW',warranty:6,origin:'中国',remark:'BK-KEY-BLK2',
   targets:[{shopIdx:0,shopRegion:'MY',taskId:'PT1027',status:'发布中',itemId:null,failReason:''}],createdAt:'2026-12-16 11:00',updatedAt:'2026-12-16 11:15'},
  {id:'D1022',claimedBy:'u1',claimedAt:'2026-12-16 11:10',assignee:'u1',type:'global',owner:'木棉贸易',merchantId:'M1002',sourceProduct:3,globalItemId:'G1013',name:'城市通勤双肩背包',categoryId:100005,categoryName:'户外运动 / 箱包 / 双肩背包',brand:'Tengo',description:'防泼水尼龙面料，20L 容量，独立笔记本隔层。',
   attributes:{1007:'20',1025:'3'},source:{type:'公共采集',platform:'1688',url:'https://detail.1688.com/offer/7001004.html',productId:3,cost:39,collectedAt:'2026-12-16 11:05'},
   images:['img_bag_1'],tier:[],models:[{globalModelId:'GM1013-1',label:'默认',tiers:[],sku:'BM-BAG-20L',price:86,stock:200,loc:{CNZ:200},cost:39,siteCost:{TH:39,PH:39}}],
   weight:.7,dim:{l:30,w:20,h:45},daysToShip:3,condition:'NEW',warranty:0,origin:'中国',remark:'BM-BAG-20L',
   targets:[{shopIdx:10,shopRegion:'PH',taskId:'PT1028',status:'发布中',itemId:null,failReason:''},{shopIdx:2,shopRegion:'TH',taskId:'PT1029',status:'发布中',itemId:null,failReason:''}],createdAt:'2026-12-16 11:10',updatedAt:'2026-12-16 11:20'},
  // —— 发布失败（含一条仅待核实，尚未确认失败）——
  {id:'D1023',claimedBy:'u1',claimedAt:'2026-12-16 09:50',assignee:'u1',type:'global',owner:'蓝鲸跨境',merchantId:'M1001',sourceProduct:0,globalItemId:'G1014',name:'云感无线降噪耳机',categoryId:100001,categoryName:'手机与数码 / 音频设备 / 蓝牙耳机',brand:'Tengo',description:'轻量主动降噪耳机，蓝牙 5.3，续航 30 小时。',
   attributes:{1001:'蓝牙 5.3',1002:'30 小时'},source:{type:'公共采集',platform:'1688',url:'https://detail.1688.com/offer/7001001.html',productId:0,cost:68,collectedAt:'2026-12-16 09:45'},
   images:['img_ear_1','img_ear_2'],tier:[{name:'颜色',options:['曜石黑','云雾白']}],models:[
    {globalModelId:'GM1014-1',label:'曜石黑',tiers:['曜石黑'],sku:'BK-EAR-BLK2',price:149,stock:120,loc:{CNZ:120},cost:68,siteCost:{MY:68}},
    {globalModelId:'GM1014-2',label:'云雾白',tiers:['云雾白'],sku:'BK-EAR-WHT2',price:149,stock:80,loc:{CNZ:80},cost:68,siteCost:{MY:68}}],
   weight:.35,dim:{l:16,w:12,h:8},daysToShip:2,condition:'NEW',warranty:12,origin:'中国',remark:'BK-EAR-2',
   targets:[{shopIdx:0,shopRegion:'MY',taskId:'PT1030',status:'失败',itemId:null,failReason:'平台系统繁忙，这次发布请求没有被受理'}],createdAt:'2026-12-16 09:50',updatedAt:'2026-12-16 09:52'},
  {id:'D1024',claimedBy:'u2',claimedAt:'2026-12-16 09:10',assignee:'u2',type:'global',owner:'蓝鲸跨境',merchantId:'M1001',sourceProduct:11,globalItemId:'G1015',name:'磁吸无线充电宝 10000mAh',categoryId:100008,categoryName:'手机与数码 / 手机配件 / 移动电源',brand:'Tengo',description:'10000mAh 磁吸无线充电宝，支持 MagSafe 与 20W 快充。',
   attributes:{1011:'10000',1012:'20'},source:{type:'公共采集',platform:'1688',url:'https://detail.1688.com/offer/7001012.html',productId:11,cost:42,collectedAt:'2026-12-16 09:05'},
   images:['img_power_1'],tier:[],models:[{globalModelId:'GM1015-1',label:'默认',tiers:[],sku:'BK-PWR-10K-MY2',price:68,stock:90,loc:{CNZ:90},cost:42,siteCost:{MY:42}}],
   weight:.26,dim:{l:12,w:8,h:3},daysToShip:2,condition:'NEW',warranty:12,origin:'中国',remark:'BK-PWR-10K-MY2',
   targets:[{shopIdx:4,shopRegion:'MY',taskId:'PT1031',status:'失败',itemId:null,failReason:'店铺授权失效，第 1 步「创建全球商品」没有提交成功'}],createdAt:'2026-12-16 09:10',updatedAt:'2026-12-16 09:12'},
  {id:'D1025',claimedBy:'u1',claimedAt:'2026-12-15 21:10',assignee:'u1',type:'global',owner:'木棉贸易',merchantId:'M1002',sourceProduct:10,globalItemId:'G1016',name:'纯棉圆领女士T恤',categoryId:100023,categoryName:'女装与服饰 / 女装 / 女士T恤',brand:'Tengo',description:'100% 纯棉面料，宽松版型，透气亲肤，适合日常通勤与休闲穿搭。',
   attributes:{1111:'圆领',1112:'短袖',1113:'宽松',1114:'纯棉'},source:{type:'公共采集',platform:'1688',url:'https://detail.1688.com/offer/7001011.html',productId:10,cost:22,collectedAt:'2026-12-15 21:05'},
   images:['img_tshirt_1','img_model_1'],tier:[],models:[{globalModelId:'GM1016-1',label:'默认',tiers:[],sku:'BM-TSHIRT-WHT2',price:49,stock:150,loc:{CNZ:150},cost:22,siteCost:{PH:22}}],
   weight:.18,dim:{l:30,w:22,h:2},daysToShip:4,condition:'NEW',warranty:0,origin:'中国',remark:'BM-TSHIRT-WHT2',
   targets:[{shopIdx:10,shopRegion:'PH',taskId:'PT1032',status:'失败',itemId:null,failReason:'平台系统繁忙，这次发布请求没有被受理'}],createdAt:'2026-12-15 21:10',updatedAt:'2026-12-15 21:12'},
  {id:'D1026',claimedBy:'u2',claimedAt:'2026-12-15 20:30',assignee:'u2',type:'global',owner:'木棉贸易',merchantId:'M1002',sourceProduct:7,globalItemId:'G1017',name:'便携蓝牙音箱',categoryId:100017,categoryName:'手机与数码 / 音频设备 / 便携音箱',brand:'Tengo',description:'10W 双单元便携蓝牙音箱，IPX5 防水，续航 12 小时。',
   attributes:{1017:'5.3',1018:'IPX5'},source:{type:'公共采集',platform:'1688',url:'https://detail.1688.com/offer/7001008.html',productId:7,cost:18,collectedAt:'2026-12-15 20:25'},
   images:['img_speaker_1'],tier:[],models:[{globalModelId:'GM1017-1',label:'默认',tiers:[],sku:'PH-SPK-BLK2',price:45,stock:60,loc:{CNZ:60},cost:18,siteCost:{PH:18}}],
   weight:.34,dim:{l:15,w:10,h:8},daysToShip:3,condition:'NEW',warranty:6,origin:'中国',remark:'PH-SPK-BLK2',
   targets:[{shopIdx:10,shopRegion:'PH',taskId:'PT1033',status:'待核实',itemId:null,failReason:'发布结果待确认（RESULT_UNKNOWN）：轮询超时，请重新查询发布任务结果'}],createdAt:'2026-12-15 20:30',updatedAt:'2026-12-15 20:31'},
  // —— 部分失败（一店成功 + 一店失败 / 待核实）——
  {id:'D1027',claimedBy:'u2',claimedAt:'2026-12-15 19:10',assignee:'u2',type:'global',owner:'木棉贸易',merchantId:'M1002',sourceProduct:8,globalItemId:'G1018',name:'20000mAh 移动电源',categoryId:100008,categoryName:'手机与数码 / 手机配件 / 移动电源',brand:'Tengo',description:'20000mAh 大容量移动电源，22.5W 双向快充，支持三设备同时充电。',
   attributes:{1011:'20000',1012:'22.5'},source:{type:'公共采集',platform:'TikTok Shop',url:'https://shop.tiktok.com/view/product/7001009',productId:8,cost:42,collectedAt:'2026-12-15 19:05'},
   images:['img_power_1'],tier:[],models:[{globalModelId:'GM1018-1',label:'默认',tiers:[],sku:'BM-POWER-20K',price:92,stock:220,loc:{CNZ:220},cost:42,siteCost:{TH:42,MY:42}}],
   weight:.42,dim:{l:15,w:10,h:3},daysToShip:3,condition:'NEW',warranty:12,origin:'中国',remark:'BM-POWER-20K',
   targets:[{shopIdx:2,shopRegion:'TH',taskId:'PT1034',status:'成功',itemId:8814001,failReason:''},{shopIdx:9,shopRegion:'MY',taskId:'PT1035',status:'失败',itemId:null,failReason:'平台系统繁忙，这次发布请求没有被受理'}],createdAt:'2026-12-15 19:10',updatedAt:'2026-12-15 19:15'},
  {id:'D1028',claimedBy:'u1',claimedAt:'2026-12-15 18:40',assignee:'u1',type:'global',owner:'蓝鲸跨境',merchantId:'M1001',sourceProduct:5,globalItemId:'G1019',name:'复古便携数码相机',categoryId:100004,categoryName:'手机与数码 / 摄影摄像 / 数码相机',brand:'Tengo',description:'1600 万像素复古 CCD 风格便携相机，支持 1080P 视频与 32GB 存储扩展。',
   attributes:{1024:'1600',1006:'1200'},source:{type:'公共采集',platform:'1688',url:'https://detail.1688.com/offer/7001006.html',productId:5,cost:106,collectedAt:'2026-12-15 18:35'},
   images:['img_cam_1'],tier:[],models:[{globalModelId:'GM1019-1',label:'默认',tiers:[],sku:'BK-CAM-RETRO2',price:235,stock:60,loc:{CNZ:60},cost:106,siteCost:{MY:106,PH:106}}],
   weight:.32,dim:{l:14,w:11,h:7},daysToShip:2,condition:'NEW',warranty:12,origin:'中国',remark:'BK-CAM-RETRO2',
   targets:[{shopIdx:4,shopRegion:'MY',taskId:'PT1036',status:'成功',itemId:8814002,failReason:''},{shopIdx:1,shopRegion:'PH',taskId:'PT1037',status:'待核实',itemId:null,failReason:'发布结果待确认（RESULT_UNKNOWN）：轮询超时，请重新查询发布任务结果'}],createdAt:'2026-12-15 18:40',updatedAt:'2026-12-15 18:45'},
  // —— 编辑中（预检不通过：缺品牌 / 缺主图 / 缺重量）——
  {id:'D1029',claimedBy:'u3',claimedAt:'2026-12-15 16:30',assignee:'u3',type:'global',owner:'木棉贸易',merchantId:'M1002',sourceProduct:4,globalItemId:null,name:'柔光阅读台灯',categoryId:100006,categoryName:'家居生活 / 灯具照明 / 阅读台灯',brand:'',description:'三档色温，无频闪阅读台灯。',
   attributes:{1008:'LED',1027:'触控'},source:{type:'公共采集',platform:'淘宝',url:'https://item.taobao.com/item.htm?id=7001005',productId:4,cost:24,collectedAt:'2026-12-15 16:25'},
   images:['img_lamp_1'],tier:[],models:[{globalModelId:null,label:'默认',tiers:[],sku:'BM-LAMP-WHT2',price:53,stock:100,cost:24}],
   weight:.6,dim:{l:22,w:16,h:12},daysToShip:3,condition:'NEW',targets:[{shopIdx:2,shopRegion:'TH',taskId:null,status:'待发布',itemId:null,failReason:''}],createdAt:'2026-12-15 16:30',updatedAt:'2026-12-16 09:38'},
  {id:'D1030',claimedBy:'u3',claimedAt:'2026-12-15 15:40',assignee:'u3',type:'global',owner:'木棉贸易',merchantId:'M1002',sourceProduct:8,globalItemId:null,name:'20000mAh 移动电源',categoryId:100008,categoryName:'手机与数码 / 手机配件 / 移动电源',brand:'Tengo',description:'20000mAh 大容量移动电源，22.5W 双向快充，支持三设备同时充电。',
   attributes:{1011:'20000',1012:'22.5'},source:{type:'公共采集',platform:'TikTok Shop',url:'https://shop.tiktok.com/view/product/7001009',productId:8,cost:42,collectedAt:'2026-12-15 15:35'},
   images:[],tier:[],models:[{globalModelId:null,label:'默认',tiers:[],sku:'BM-POWER-20K2',price:92,stock:120,cost:42}],
   weight:.42,dim:{l:15,w:10,h:3},daysToShip:3,condition:'NEW',warranty:12,origin:'中国',targets:[{shopIdx:9,shopRegion:'MY',taskId:null,status:'待发布',itemId:null,failReason:''}],createdAt:'2026-12-15 15:40',updatedAt:'2026-12-16 09:36'},
  {id:'D1031',claimedBy:'u2',claimedAt:'2026-12-15 14:50',assignee:'u2',type:'global',owner:'蓝鲸跨境',merchantId:'M1001',sourceProduct:7,globalItemId:null,name:'便携蓝牙音箱',categoryId:100017,categoryName:'手机与数码 / 音频设备 / 便携音箱',brand:'Tengo',description:'10W 双单元便携蓝牙音箱，IPX5 防水，续航 12 小时。',
   attributes:{1017:'5.3',1018:'IPX5'},source:{type:'公共采集',platform:'1688',url:'https://detail.1688.com/offer/7001008.html',productId:7,cost:18,collectedAt:'2026-12-15 14:45'},
   images:['img_speaker_1'],tier:[],models:[{globalModelId:null,label:'默认',tiers:[],sku:'BK-SPK-BLK2',price:45,stock:80,cost:18}],
   weight:0,dim:{l:15,w:10,h:8},daysToShip:3,condition:'NEW',warranty:6,origin:'中国',targets:[{shopIdx:0,shopRegion:'MY',taskId:null,status:'待发布',itemId:null,failReason:''}],createdAt:'2026-12-15 14:50',updatedAt:'2026-12-16 09:32'},
  // —— 待发布（资料齐全、已分配目标店铺，尚未提交任务）——
  {id:'D1032',claimedBy:'u1',claimedAt:'2026-12-15 11:30',assignee:'u1',type:'global',owner:'木棉贸易',merchantId:'M1002',sourceProduct:10,globalItemId:null,name:'纯棉圆领女士T恤',categoryId:100023,categoryName:'女装与服饰 / 女装 / 女士T恤',brand:'Tengo',description:'100% 纯棉面料，宽松版型，透气亲肤，适合日常通勤与休闲穿搭。',
   attributes:{1111:'圆领',1112:'短袖',1113:'宽松',1114:'纯棉'},source:{type:'公共采集',platform:'1688',url:'https://detail.1688.com/offer/7001011.html',productId:10,cost:22,collectedAt:'2026-12-15 11:25'},
   images:['img_tshirt_1','img_model_1'],tier:[],models:[{globalModelId:null,label:'默认',tiers:[],sku:'BM-TSHIRT-WHT3',price:49,stock:160,cost:22}],
   weight:.18,dim:{l:30,w:22,h:2},daysToShip:4,condition:'NEW',warranty:0,origin:'中国',targets:[{shopIdx:9,shopRegion:'MY',taskId:null,status:'待发布',itemId:null,failReason:''},{shopIdx:10,shopRegion:'PH',taskId:null,status:'待发布',itemId:null,failReason:''}],createdAt:'2026-12-15 11:30',updatedAt:'2026-12-16 09:42'},
  {id:'D1033',claimedBy:'u2',claimedAt:'2026-12-15 10:50',assignee:'u2',type:'global',owner:'蓝鲸跨境',merchantId:'M1001',sourceProduct:7,globalItemId:null,name:'便携蓝牙音箱',categoryId:100017,categoryName:'手机与数码 / 音频设备 / 便携音箱',brand:'Tengo',description:'10W 双单元便携蓝牙音箱，IPX5 防水，续航 12 小时。',
   attributes:{1017:'5.3',1018:'IPX5'},source:{type:'公共采集',platform:'1688',url:'https://detail.1688.com/offer/7001008.html',productId:7,cost:18,collectedAt:'2026-12-15 10:45'},
   images:['img_speaker_1','img_speaker_2'],tier:[],models:[{globalModelId:null,label:'默认',tiers:[],sku:'BK-SPK-BLK3',price:45,stock:90,cost:18}],
   weight:.34,dim:{l:15,w:10,h:8},daysToShip:3,condition:'NEW',warranty:6,origin:'中国',targets:[{shopIdx:0,shopRegion:'MY',taskId:null,status:'待发布',itemId:null,failReason:''}],createdAt:'2026-12-15 10:50',updatedAt:'2026-12-16 09:44'},
  {id:'D1034',claimedBy:'u1',claimedAt:'2026-12-14 17:20',assignee:'u1',type:'global',owner:'蓝鲸跨境',merchantId:'M1001',sourceProduct:3,globalItemId:null,name:'城市通勤双肩背包',categoryId:100005,categoryName:'户外运动 / 箱包 / 双肩背包',brand:'Tengo',description:'防泼水尼龙面料，20L 容量，独立笔记本隔层。',
   attributes:{1007:'20',1025:'3'},source:{type:'公共采集',platform:'1688',url:'https://detail.1688.com/offer/7001004.html',productId:3,cost:39,collectedAt:'2026-12-14 17:15'},
   images:['img_bag_1'],tier:[],models:[{globalModelId:null,label:'默认',tiers:[],sku:'BK-BAG-20L',price:86,stock:110,cost:39}],
   weight:.7,dim:{l:30,w:20,h:45},daysToShip:3,condition:'NEW',warranty:0,origin:'中国',targets:[{shopIdx:0,shopRegion:'MY',taskId:null,status:'待发布',itemId:null,failReason:''},{shopIdx:1,shopRegion:'PH',taskId:null,status:'待发布',itemId:null,failReason:''}],createdAt:'2026-12-14 17:20',updatedAt:'2026-12-16 09:46'}
 ]
}
// 第 107 轮：演示数据扩充（新增 D1035 ~ D1060 共 26 份，覆盖编辑中 / 待发布 / 发布中 / 部分失败 / 发布失败 / 已发布）
// 复制已有完整草稿的类目 / 属性 / 描述，只换货号 / 价格 / 库存 / 目标店 / 任务状态，保证预检口径与种子一致
function seedDrafts(){return seedDraftsBase().concat(seedDraftExtras(seedDraftsBase()))}
function seedDraftExtras(base){
 const tpl=id=>JSON.parse(JSON.stringify(base.find(d=>d.id===id)))
 const TG=(si,taskId,status,itemId)=>stores[si]?{shopIdx:si,shopRegion:stores[si].code,taskId:taskId||null,status,itemId:itemId||null,failReason:status==='待核实'?'发布结果待确认（RESULT_UNKNOWN）：轮询超时，请重新查询发布任务结果':status==='失败'?(taskId==='AUTH'?'店铺授权失效，发布请求没有提交成功':'平台系统繁忙，这次发布请求没有被受理'):''}:null
 const failTg=(si,taskId)=>TG(si,taskId,'失败'),pendTg=(si,taskId)=>TG(si,taskId,'待核实'),okTg=(si,taskId,itemId)=>TG(si,taskId,'成功',itemId),goTg=(si,taskId)=>TG(si,taskId,'发布中')
 // 单 SKU 覆盖：换货号 / 售价 / 库存（本地仓 CNZ），并清空规格维度避免与 SKU 行数校验冲突
 const one=(d,o)=>{const m=d.models[0];d.tier=[];d.models=[{...m,globalModelId:null,label:'默认',tiers:[],sku:o.sku,price:o.price,stock:o.stock,loc:{CNZ:o.stock},siteCost:{MY:m.cost??m.siteCost?.MY??0,PH:m.cost??m.siteCost?.PH??0,TH:m.cost??m.siteCost?.TH??0}}];d.remark=o.remark||o.sku}
 const mk=(id,tplId,o)=>{const d=tpl(tplId);Object.assign(d,{id,claimedBy:o.by||'u1',assignee:o.by||'u1',claimedAt:o.at,createdAt:o.at,updatedAt:o.up||o.at,globalItemId:o.g||null,targets:(o.tg||[]).filter(Boolean)})
  if(o.name)d.name=o.name;if(o.remark!==undefined)d.remark=o.remark
  if(o.sku)one(d,o)
  if(o.brand!==undefined)d.brand=o.brand
  if(o.images)d.images=o.images
  if(o.weight!==undefined)d.weight=o.weight
  if(o.attrs)d.attributes=o.attrs
  return d}
 return [
  // —— 编辑中 6（缺品牌 / 缺主图 / 缺重量 / 缺类目 / 缺必填属性 / SKU 售价为 0）——
  mk('D1035','D1029',{by:'u3',at:'2026-12-16 10:10',name:'柔光阅读台灯 · 升级款',sku:'BM-LAMP-WHT3',price:59,stock:90,brand:'',tg:[TG(2,null,'待发布'),TG(9,null,'待发布')]}),
  mk('D1036','D1030',{by:'u3',at:'2026-12-16 09:55',name:'20000mAh 移动电源 · 数显款',sku:'BM-POWER-20K3',price:99,stock:110,images:[],tg:[TG(9,null,'待发布')]}),
  mk('D1037','D1031',{by:'u2',at:'2026-12-16 09:40',name:'便携蓝牙音箱 · 户外款',sku:'BK-SPK-BLK4',price:49,stock:70,weight:0,tg:[TG(0,null,'待发布'),TG(1,null,'待发布')]}),
  mk('D1038','D1004',{by:'u2',at:'2026-12-16 09:20',name:'城市通勤双肩背包 · 15.6 寸',sku:'BM-BAG-15',price:92,stock:120,remark:'BM-BAG-15',tg:[TG(2,null,'待发布')]}),
  mk('D1039','D1034',{by:'u1',at:'2026-12-16 08:50',name:'轻量防泼水双肩包 18L',sku:'BK-BAG-18L',price:78,stock:100,attrs:{},tg:[TG(0,null,'待发布')]}),
  mk('D1040','D1032',{by:'u2',at:'2026-12-15 18:10',name:'纯棉圆领女士T恤 · 印花款',sku:'BM-TSHIRT-WHT4',price:0,stock:150,remark:'BM-TSHIRT-WHT4',tg:[TG(9,null,'待发布'),TG(10,null,'待发布')]}),
  // —— 待发布 6（预检通过、已分配目标店）——
  mk('D1041','D1033',{by:'u2',at:'2026-12-16 08:30',name:'便携蓝牙音箱 · 金属款',sku:'BK-SPK-SLV',price:55,stock:100,up:'2026-12-16 09:50',tg:[TG(4,null,'待发布')]}),
  mk('D1042','D1033',{by:'u1',at:'2026-12-16 08:15',name:'便携蓝牙音箱 · 迷你款',sku:'BK-SPK-MINI',price:39,stock:140,up:'2026-12-16 09:45',tg:[TG(0,null,'待发布'),TG(1,null,'待发布')]}),
  mk('D1043','D1034',{by:'u1',at:'2026-12-15 18:40',name:'城市通勤双肩背包 · 大容量 26L',sku:'BK-BAG-26L',price:98,stock:80,up:'2026-12-16 09:35',tg:[TG(0,null,'待发布')]}),
  mk('D1044','D1034',{by:'u2',at:'2026-12-15 18:25',name:'城市通勤双肩背包 · 轻量 16L',sku:'BK-BAG-16L',price:72,stock:130,up:'2026-12-16 09:30',tg:[TG(4,null,'待发布'),TG(1,null,'待发布')]}),
  mk('D1045','D1032',{by:'u1',at:'2026-12-15 17:40',name:'纯棉圆领女士T恤 · 加绒款',sku:'BM-TSHIRT-WHT5',price:59,stock:120,up:'2026-12-16 09:25',tg:[TG(9,null,'待发布'),TG(10,null,'待发布')]}),
  mk('D1046','D1032',{by:'u2',at:'2026-12-15 17:10',name:'纯棉圆领女士T恤 · 黑色款',sku:'BM-TSHIRT-BLK',price:52,stock:180,up:'2026-12-16 09:20',tg:[TG(2,null,'待发布')]}),
  // —— 发布中 4（任务处理中 / 待核实）——
  mk('D1047','D1021',{by:'u2',at:'2026-12-16 11:20',g:'G1020',up:'2026-12-16 11:28',name:'便携折叠蓝牙键盘 · 背光款',sku:'BK-KEY-BLK2',price:99,stock:110,remark:'BK-KEY-BLK2',tg:[goTg(0,'PT1038')]}),
  mk('D1048','D1022',{by:'u1',at:'2026-12-16 11:25',g:'G1021',up:'2026-12-16 11:32',name:'城市通勤双肩背包 · 商务款',sku:'BM-BAG-BIZ',price:106,stock:160,remark:'BM-BAG-BIZ',tg:[goTg(10,'PT1039'),goTg(2,'PT1040')]}),
  mk('D1049','D1019',{by:'u1',at:'2026-12-16 11:30',g:'G1022',up:'2026-12-16 11:38',name:'磁吸无线充电宝 10000mAh · 支架款',sku:'BK-PWR-10K2',price:129,stock:100,remark:'BK-PWR-10K2',tg:[goTg(1,'PT1041'),pendTg(0,'PT1061')]}),
  mk('D1050','D1020',{by:'u2',at:'2026-12-15 17:50',g:'G1023',up:'2026-12-15 18:06',name:'柔光阅读台灯 · 护眼款',sku:'BM-LAMP-WHT4',price:59,stock:150,remark:'BM-LAMP-WHT4',tg:[goTg(2,'PT1042'),pendTg(9,'PT1043')]}),
  // —— 部分失败 4（一店成功 + 一店失败 / 待核实）——
  mk('D1051','D1001',{by:'u2',at:'2026-12-15 15:10',g:'G1026',up:'2026-12-15 15:32',name:'云感无线降噪耳机 · 青春款',sku:'BK-EAR-YTH',price:109,stock:120,remark:'BK-EAR-YTH',tg:[okTg(4,'PT1044',8815001),failTg(0,'PT1045')]}),
  mk('D1052','D1001',{by:'u1',at:'2026-12-15 14:40',g:'G1027',up:'2026-12-15 15:05',name:'云感无线降噪耳机 · 运动款',sku:'BK-EAR-SPT',price:139,stock:90,remark:'BK-EAR-SPT',tg:[okTg(1,'PT1046',8815002),pendTg(4,'PT1047')]}),
  mk('D1053','D1003',{by:'u1',at:'2026-12-15 13:30',g:'G1028',up:'2026-12-15 13:52',name:'柔光阅读台灯 · 充电款',sku:'BM-LAMP-CHG',price:69,stock:150,remark:'BM-LAMP-CHG',tg:[okTg(2,'PT1048',8815003),failTg(9,'PT1049')]}),
  mk('D1054','D1003',{by:'u2',at:'2026-12-15 11:20',g:'G1029',up:'2026-12-15 11:45',name:'柔光阅读台灯 · 落地款',sku:'BM-LAMP-FLR',price:129,stock:60,remark:'BM-LAMP-FLR',tg:[okTg(9,'PT1050',8815004),failTg(10,'PT1051')]}),
  // —— 发布失败 4（全部站点失败；第 1 步未创建全球商品，globalItemId 为空）——
  mk('D1055','D1002',{by:'u2',at:'2026-12-15 10:40',up:'2026-12-15 10:58',name:'便携折叠蓝牙键盘 · 数字小键盘款',sku:'BK-KEY-NUM',price:69,stock:160,remark:'BK-KEY-NUM',tg:[failTg(0,'PT1052')]}),
  mk('D1056','D1002',{by:'u1',at:'2026-12-15 10:05',up:'2026-12-15 10:24',name:'便携折叠蓝牙键盘 · 太阳能款',sku:'BK-KEY-SOL',price:119,stock:80,remark:'BK-KEY-SOL',tg:[failTg(1,'PT1053'),failTg(4,'PT1054')]}),
  mk('D1057','D1003',{by:'u2',at:'2026-12-15 09:25',up:'2026-12-15 09:44',name:'柔光阅读台灯 · 磁吸款',sku:'BM-LAMP-MAG',price:55,stock:170,remark:'BM-LAMP-MAG',tg:[failTg(2,'PT1055')]}),
  mk('D1058','D1001',{by:'u1',at:'2026-12-14 16:15',up:'2026-12-14 16:36',name:'云感无线降噪耳机 · 头戴款',sku:'BK-EAR-HEAD',price:199,stock:60,remark:'BK-EAR-HEAD',tg:[failTg(0,'PT1056'),failTg(1,'PT1057')]}),
  // —— 已发布 2（全部站点成功，对应在线商品 8815005 ~ 8815007）——
  mk('D1059','D1002',{by:'u2',at:'2026-12-13 14:20',g:'G1024',up:'2026-12-13 14:35',name:'便携折叠蓝牙键盘 · 静音款',sku:'BK-KEY-SLN',price:89,stock:100,remark:'BK-KEY-SLN',tg:[okTg(4,'PT1058',8815005)]}),
  mk('D1060','D1003',{by:'u1',at:'2026-12-12 15:40',g:'G1025',up:'2026-12-12 16:02',name:'柔光阅读台灯 · 智能款',sku:'BM-LAMP-SMT',price:79,stock:160,remark:'BM-LAMP-SMT',tg:[okTg(2,'PT1059',8815006),okTg(9,'PT1060',8815007)]})
 ]
}
// 第 107 轮：与 D1047 ~ D1060 配套的发布任务 PT1038 ~ PT1061（23 条：发布中 6 / 待核实 4 / 失败 10 / 成功 3）
function seedPublishTasksExtra(){
 const P=(taskId,pipeline,draftId,productName,globalItemId,shopIdx,status,itemId,failReason,errorCode,createdAt,updatedAt,operator)=>stores[shopIdx]?{taskId,pipeline,draftId,productName,globalItemId,shopIdx,shopRegion:stores[shopIdx].code,status,itemId:itemId||null,failReason:failReason||'',errorCode:errorCode||'',attempt:1,createdAt:'2026-'+createdAt,updatedAt:'2026-'+updatedAt,operator}:null
 return [
  P('PT1038','global','D1047','便携折叠蓝牙键盘 · 背光款','G1020',0,'发布中',null,'','','12-16 11:27','12-16 11:28','u2'),
  P('PT1039','global','D1048','城市通勤双肩背包 · 商务款','G1021',10,'发布中',null,'','','12-16 11:31','12-16 11:32','u1'),
  P('PT1040','global','D1048','城市通勤双肩背包 · 商务款','G1021',2,'发布中',null,'','','12-16 11:31','12-16 11:32','u1'),
  P('PT1041','global','D1049','磁吸无线充电宝 10000mAh · 支架款','G1022',1,'待核实',null,'平台还没返回发布结果（查询超时）','RESULT_UNKNOWN','12-16 11:37','12-16 11:38','u1'),
  P('PT1042','global','D1050','柔光阅读台灯 · 护眼款','G1023',2,'发布中',null,'','','12-15 18:05','12-15 18:06','u2'),
  P('PT1043','global','D1050','柔光阅读台灯 · 护眼款','G1023',9,'待核实',null,'平台还没返回发布结果（查询超时）','RESULT_UNKNOWN','12-15 18:05','12-15 18:06','u2'),
  P('PT1044','global','D1051','云感无线降噪耳机 · 青春款','G1026',4,'成功',8815001,'','','12-15 15:30','12-15 15:32','u2'),
  P('PT1045','global','D1051','云感无线降噪耳机 · 青春款','G1026',0,'失败',null,'平台系统繁忙，这次发布请求没有被受理','CREATE_PUBLISH_TASK_FAILED','12-15 15:30','12-15 15:32','u2'),
  P('PT1046','global','D1052','云感无线降噪耳机 · 运动款','G1027',1,'成功',8815002,'','','12-15 15:03','12-15 15:05','u1'),
  P('PT1047','global','D1052','云感无线降噪耳机 · 运动款','G1027',4,'待核实',null,'平台还没返回发布结果（查询超时）','RESULT_UNKNOWN','12-15 15:03','12-15 15:05','u1'),
  P('PT1048','global','D1053','柔光阅读台灯 · 充电款','G1028',2,'成功',8815003,'','','12-15 13:50','12-15 13:52','u1'),
  P('PT1049','global','D1053','柔光阅读台灯 · 充电款','G1028',9,'失败',null,'平台系统繁忙，这次发布请求没有被受理','CREATE_PUBLISH_TASK_FAILED','12-15 13:50','12-15 13:52','u1'),
  P('PT1050','global','D1054','柔光阅读台灯 · 落地款','G1029',9,'成功',8815004,'','','12-15 11:43','12-15 11:45','u2'),
  P('PT1051','global','D1054','柔光阅读台灯 · 落地款','G1029',10,'失败',null,'店铺授权失效，发布请求没有提交成功','AUTH_TOKEN_INVALID','12-15 11:43','12-15 11:45','u2'),
  P('PT1052','global','D1055','便携折叠蓝牙键盘 · 数字小键盘款','',0,'失败',null,'平台系统繁忙，这次发布请求没有被受理','CREATE_PUBLISH_TASK_FAILED','12-15 10:56','12-15 10:58','u2'),
  P('PT1053','global','D1056','便携折叠蓝牙键盘 · 太阳能款','',1,'失败',null,'店铺授权失效，发布请求没有提交成功','AUTH_TOKEN_INVALID','12-15 10:22','12-15 10:24','u1'),
  P('PT1054','global','D1056','便携折叠蓝牙键盘 · 太阳能款','',4,'失败',null,'平台系统繁忙，这次发布请求没有被受理','CREATE_PUBLISH_TASK_FAILED','12-15 10:22','12-15 10:24','u1'),
  P('PT1055','global','D1057','柔光阅读台灯 · 磁吸款','',2,'失败',null,'平台系统繁忙，这次发布请求没有被受理','CREATE_PUBLISH_TASK_FAILED','12-15 09:42','12-15 09:44','u2'),
  P('PT1056','global','D1058','云感无线降噪耳机 · 头戴款','',0,'失败',null,'店铺授权失效，发布请求没有提交成功','AUTH_TOKEN_INVALID','12-14 16:34','12-14 16:36','u1'),
  P('PT1057','global','D1058','云感无线降噪耳机 · 头戴款','',1,'失败',null,'平台系统繁忙，这次发布请求没有被受理','CREATE_PUBLISH_TASK_FAILED','12-14 16:34','12-14 16:36','u1'),
  P('PT1058','global','D1059','便携折叠蓝牙键盘 · 静音款','G1024',4,'成功',8815005,'','','12-13 14:33','12-13 14:35','u2'),
  P('PT1059','global','D1060','柔光阅读台灯 · 智能款','G1025',2,'成功',8815006,'','','12-12 16:00','12-12 16:02','u1'),
  P('PT1060','global','D1060','柔光阅读台灯 · 智能款','G1025',9,'成功',8815007,'','','12-12 16:00','12-12 16:02','u1'),
  P('PT1061','global','D1049','磁吸无线充电宝 10000mAh · 支架款','G1022',0,'待核实',null,'平台还没返回发布结果（查询超时）','RESULT_UNKNOWN','12-16 11:37','12-16 11:38','u1')
 ].filter(Boolean)
}
// 第 107 轮：已发布 / 部分失败草稿的成功站点对应的在线商品（8815001 ~ 8815007）
function seedShopItemsExtra(){
 const R={0:.62,1:8,2:4.8,4:.62,9:.62,10:7.4}
 const it=(itemId,shopIdx,globalItemId,d,modelId,price,stock,sku,up)=>{const s=stores[shopIdx],sp=+(price*R[shopIdx]).toFixed(2);return {itemId,shopIdx,globalItemId,origin:'global',sourceProduct:d.sourceProduct,name:d.name,categoryName:d.categoryName,images:[...d.images],tier:[],status:'在售',models:[{modelId,globalModelId:'GM'+globalItemId.slice(1)+'-1',label:'默认',sku,price:sp,stock,locStocks:{CNZ:stock},ifSaleable:true}],updatedAt:'2026-'+up}}
 const d=id=>seedDrafts().find(x=>x.id===id)
 return [
  it(8815001,4,'G1026',d('D1051'),7109501,109,120,'BK-EAR-YTH','12-15 15:32'),
  it(8815002,1,'G1027',d('D1052'),7109502,139,90,'BK-EAR-SPT','12-15 15:05'),
  it(8815003,2,'G1028',d('D1053'),7109503,69,150,'BM-LAMP-CHG','12-15 13:52'),
  it(8815004,9,'G1029',d('D1054'),7109504,129,60,'BM-LAMP-FLR','12-15 11:45'),
  it(8815005,4,'G1024',d('D1059'),7109505,89,100,'BK-KEY-SLN','12-13 14:35'),
  it(8815006,2,'G1025',d('D1060'),7109506,79,160,'BM-LAMP-SMT','12-12 16:02'),
  it(8815007,9,'G1025',d('D1060'),7109507,79,160,'BM-LAMP-SMT','12-12 16:02')
 ]
}
function seedShopItems(){
 return [
  {itemId:8801001,shopIdx:0,globalItemId:'G1001',origin:'global',sourceProduct:0,name:'云感无线降噪耳机',categoryName:'手机与数码 / 音频设备 / 蓝牙耳机',images:['img_ear_1','img_ear_2','img_ear_3'],tier:['颜色'],status:'在售',
   models:[{modelId:7100101,globalModelId:'GM1001-1',label:'曜石黑',sku:'BK-EAR-BLK',price:92.38,stock:220,locStocks:{CNZ:220}},{modelId:7100102,globalModelId:'GM1001-2',label:'云雾白',sku:'BK-EAR-WHT',price:92.38,stock:160,locStocks:{CNZ:160}}],updatedAt:'2026-12-14 16:05'},
  {itemId:8802001,shopIdx:1,globalItemId:'G1001',origin:'global',sourceProduct:0,name:'云感无线降噪耳机',categoryName:'手机与数码 / 音频设备 / 蓝牙耳机',images:['img_ear_1','img_ear_2','img_ear_3'],tier:['颜色'],status:'在售',
   models:[{modelId:7100201,globalModelId:'GM1001-1',label:'曜石黑',sku:'BK-EAR-BLK',price:1192,stock:220,locStocks:{CNZ:220}},{modelId:7100202,globalModelId:'GM1001-2',label:'云雾白',sku:'BK-EAR-WHT',price:1192,stock:160,locStocks:{CNZ:160}}],updatedAt:'2026-12-14 16:05'},
  {itemId:8805001,shopIdx:4,globalItemId:'G1002',origin:'global',sourceProduct:1,name:'便携折叠蓝牙键盘',categoryName:'手机与数码 / 电脑外设 / 键盘鼠标',images:['img_key_1','img_key_2'],tier:[],status:'在售',
   models:[{modelId:7100301,globalModelId:'GM1002-1',label:'默认',sku:'BK-KEY-BLK',price:48.98,stock:300,locStocks:{CNZ:300}}],updatedAt:'2026-12-15 09:42'},
  {itemId:8803001,shopIdx:2,globalItemId:'G1003',origin:'global',sourceProduct:4,name:'柔光阅读台灯',categoryName:'家居生活 / 灯具照明 / 阅读台灯',images:['img_lamp_1','img_lamp_2'],tier:[],status:'在售',
   models:[{modelId:7100401,globalModelId:'GM1003-1',label:'默认',sku:'BM-LAMP-WHT',price:254.4,stock:180,locStocks:{CNZ:60,TH000001Z:120},ifSaleable:true}],updatedAt:'2026-12-12 15:20'},
  {itemId:8806001,shopIdx:3,globalItemId:null,origin:'local',sourceProduct:2,name:'轻量运动智能手表（SG 本地款）',categoryName:'手机与数码 / 智能穿戴 / 智能手表',images:['img_watch_1'],tier:['颜色'],status:'在售',
   models:[{modelId:7100501,label:'午夜黑',sku:'SG-WATCH-BLK',price:21.66,stock:45,cost:52},{modelId:7100502,label:'雾银',sku:'SG-WATCH-SLV',price:21.66,stock:20,cost:52}],updatedAt:'2026-12-13 10:15'},
  {itemId:8806002,shopIdx:3,globalItemId:null,origin:'local',sourceProduct:5,name:'复古便携数码相机（SG 本地款）',categoryName:'3C数码 / 摄影器材',images:['img_cam_1'],tier:[],status:'下架',
   models:[{modelId:7100601,label:'默认',sku:'SG-CAM-BLK',price:44.27,stock:12}],updatedAt:'2026-12-08 12:00'},
  {itemId:8809001,shopIdx:5,globalItemId:null,origin:'local',sourceProduct:3,name:'城市通勤双肩背包（VN 本地款）',categoryName:'户外运动 / 箱包 / 双肩背包',images:['img_bag_1'],tier:[],status:'在售',
   models:[{modelId:7100701,label:'默认',sku:'VN-BAG-BLK',price:301000,stock:30,cost:39}],updatedAt:'2026-12-11 09:00'},
  {itemId:8801002,shopIdx:0,globalItemId:'G1007',origin:'global',sourceProduct:7,name:'便携蓝牙音箱',categoryName:'手机与数码 / 音频设备 / 便携音箱',images:['img_speaker_1','img_speaker_2'],tier:[],status:'在售',
   models:[{modelId:7100801,globalModelId:'GM1007-1',label:'默认',sku:'BK-SPK-BLK',price:27.9,stock:80,locStocks:{CNZ:80}}],updatedAt:'2026-12-13 10:26'},
  {itemId:8803002,shopIdx:2,globalItemId:'G1006',origin:'global',sourceProduct:10,name:'纯棉圆领女士T恤',categoryName:'女装与服饰 / 女装 / 女士T恤',images:['img_tshirt_1','img_model_1'],tier:[],status:'在售',
   models:[{modelId:7100901,globalModelId:'GM1006-1',label:'默认',sku:'BM-TSHIRT-WHT',price:235.2,stock:200,locStocks:{CNZ:200}}],updatedAt:'2026-12-12 10:30'},
  // 2026-12-17 补充：给「新建广告」预留未在投商品（商品全站推广要求商品不与其它全站推广互斥）
  {itemId:8801003,shopIdx:0,origin:'local',sourceProduct:11,name:'磁吸无线充电宝 10000mAh',categoryName:'手机与数码 / 数码配件 / 移动电源',images:['img_power_1'],tier:[],status:'在售',
   models:[{modelId:7101101,label:'默认',sku:'BK-PWR-10K',price:59.9,stock:150,locStocks:{CNZ:150},cost:42}],updatedAt:'2026-12-15 11:20'},
  {itemId:8806003,shopIdx:3,origin:'local',sourceProduct:12,name:'氮化镓快充充电器 65W',categoryName:'手机与数码 / 数码配件 / 充电器',images:['img_power_1'],tier:[],status:'在售',
   models:[{modelId:7101201,label:'默认',sku:'SG-GAN-65W',price:29.9,stock:90}],updatedAt:'2026-12-15 11:25'},
  // 2026-12-17 数据充足度补充：让每家店都有多个在售商品，商品分析 / 联盟营销 / 营销工具 / 广告选品不再只有 1 个样本
  // 木棉贸易（M1002）跨境店的已升级 CNSC 商品：同一全球商品 G1003（台灯）/ G1006（T恤）→ 泰国双仓 + 马来单仓 + 菲律宾单仓
  {itemId:8811001,shopIdx:9,globalItemId:'G1003',origin:'global',sourceProduct:4,name:'柔光阅读台灯',categoryName:'家居生活 / 灯具照明 / 阅读台灯',images:['img_lamp_1','img_lamp_2'],tier:[],status:'在售',
   models:[{modelId:7102101,globalModelId:'GM1003-1',label:'默认',sku:'BM-LAMP-WHT',price:32.86,stock:60,locStocks:{CNZ:60},ifSaleable:true}],updatedAt:'2026-12-14 10:18'},
  {itemId:8812001,shopIdx:10,globalItemId:'G1003',origin:'global',sourceProduct:4,name:'柔光阅读台灯',categoryName:'家居生活 / 灯具照明 / 阅读台灯',images:['img_lamp_1','img_lamp_2'],tier:[],status:'在售',
   models:[{modelId:7102201,globalModelId:'GM1003-1',label:'默认',sku:'BM-LAMP-WHT',price:424,stock:60,locStocks:{CNZ:60},ifSaleable:true}],updatedAt:'2026-12-14 10:19'},
  {itemId:8811002,shopIdx:9,globalItemId:'G1006',origin:'global',sourceProduct:10,name:'纯棉圆领女士T恤',categoryName:'女装与服饰 / 女装 / 女士T恤',images:['img_tshirt_1','img_model_1'],tier:[],status:'在售',
   models:[{modelId:7102102,globalModelId:'GM1006-1',label:'默认',sku:'BM-TSHIRT-WHT',price:30.38,stock:200,locStocks:{CNZ:200}}],updatedAt:'2026-12-14 10:22'},
  {itemId:8812002,shopIdx:10,globalItemId:'G1006',origin:'global',sourceProduct:10,name:'纯棉圆领女士T恤',categoryName:'女装与服饰 / 女装 / 女士T恤',images:['img_tshirt_1','img_model_1'],tier:[],status:'在售',
   models:[{modelId:7102202,globalModelId:'GM1006-1',label:'默认',sku:'BM-TSHIRT-WHT',price:392,stock:200,locStocks:{CNZ:200}}],updatedAt:'2026-12-14 10:23'},
  // 2026-12-24 第 104 轮：部分失败草稿 D1027 / D1028 的成功站点对应在线商品
  {itemId:8814001,shopIdx:2,globalItemId:'G1018',origin:'global',sourceProduct:8,name:'20000mAh 移动电源',categoryName:'手机与数码 / 手机配件 / 移动电源',images:['img_power_1'],tier:[],status:'在售',
   models:[{modelId:7103001,globalModelId:'GM1018-1',label:'默认',sku:'BM-POWER-20K',price:441.6,stock:220,locStocks:{CNZ:220},ifSaleable:true}],updatedAt:'2026-12-15 19:13'},
  {itemId:8814002,shopIdx:4,globalItemId:'G1019',origin:'global',sourceProduct:5,name:'复古便携数码相机',categoryName:'手机与数码 / 摄影摄像 / 数码相机',images:['img_cam_1'],tier:[],status:'在售',
   models:[{modelId:7103002,globalModelId:'GM1019-1',label:'默认',sku:'BK-CAM-RETRO2',price:145.7,stock:60,locStocks:{CNZ:60}}],updatedAt:'2026-12-15 18:43'},
  {itemId:8806004,shopIdx:3,globalItemId:null,origin:'local',sourceProduct:0,name:'云感无线降噪耳机（SG 本地款）',categoryName:'手机与数码 / 音频设备 / 蓝牙耳机',images:['img_ear_1','img_ear_2'],tier:['颜色'],status:'在售',
   models:[{modelId:7101301,label:'曜石黑',sku:'SG-EAR-BLK',price:39.9,stock:40,cost:68},{modelId:7101302,label:'云雾白',sku:'SG-EAR-WHT',price:39.9,stock:25,cost:68}],updatedAt:'2026-12-15 09:10'},
  {itemId:8806005,shopIdx:3,globalItemId:null,origin:'local',sourceProduct:1,name:'便携折叠蓝牙键盘（SG 本地款）',categoryName:'手机与数码 / 电脑外设 / 键盘鼠标',images:['img_key_1'],tier:[],status:'在售',
   models:[{modelId:7101401,label:'默认',sku:'SG-KEY-BLK',price:16.9,stock:60,cost:36}],updatedAt:'2026-12-15 09:12'},
  {itemId:8809002,shopIdx:5,globalItemId:null,origin:'local',sourceProduct:11,name:'磁吸无线充电宝 10000mAh（VN 本地款）',categoryName:'手机与数码 / 数码配件 / 移动电源',images:['img_power_1'],tier:[],status:'在售',
   models:[{modelId:7101501,label:'默认',sku:'VN-PWR-10K',price:420000,stock:25,cost:42}],updatedAt:'2026-12-14 16:40'},
  {itemId:8809003,shopIdx:5,globalItemId:null,origin:'local',sourceProduct:4,name:'柔光阅读台灯（VN 本地款）',categoryName:'家居生活 / 灯具照明 / 阅读台灯',images:['img_lamp_1'],tier:[],status:'在售',
   models:[{modelId:7101601,label:'默认',sku:'VN-LAMP-WHT',price:165000,stock:18,cost:24}],updatedAt:'2026-12-14 16:45'},
  // 补齐 13 个商品池里此前没有任何在售映射的 3 款（保温杯 6 / 移动电源 8 / 连衣裙 9），商品分析不再有「零曝光」行
  {itemId:8806006,shopIdx:3,globalItemId:null,origin:'local',sourceProduct:6,name:'POD 定制保温杯 450ml（SG 本地款）',categoryName:'家居生活 / 厨房餐具 / 保温杯',images:['art_cup_1'],tier:['颜色'],status:'在售',
   models:[{modelId:7101701,label:'雾白',sku:'SG-CUP-WHT',price:18.9,stock:50,cost:22},{modelId:7101702,label:'墨绿',sku:'SG-CUP-GRN',price:18.9,stock:35,cost:22}],updatedAt:'2026-12-15 14:20'},
  {itemId:8806007,shopIdx:3,globalItemId:null,origin:'local',sourceProduct:8,name:'20000mAh 移动电源（SG 本地款）',categoryName:'手机与数码 / 手机配件 / 移动电源',images:['img_power_1'],tier:[],status:'在售',
   models:[{modelId:7101801,label:'默认',sku:'SG-POWER-20K',price:27.9,stock:70,cost:42}],updatedAt:'2026-12-15 14:22'},
  {itemId:8809004,shopIdx:5,globalItemId:null,origin:'local',sourceProduct:9,name:'法式碎花连衣裙（VN 本地款）',categoryName:'女装与服饰 / 女装 / 连衣裙',images:['img_dress_1'],tier:['颜色'],status:'在售',
   models:[{modelId:7101901,label:'米白',sku:'VN-DRESS-WHT',price:285000,stock:28,cost:58},{modelId:7101902,label:'藏青',sku:'VN-DRESS-NVY',price:285000,stock:22,cost:58}],updatedAt:'2026-12-15 14:25'},
  // 新场景店铺的在售商品：SIP 附属店（随主店同步上架）/ 3PF 非 PFF 店 / 待授权店
  {itemId:8807001,shopIdx:6,globalItemId:null,origin:'local',sourceProduct:0,name:'云感无线降噪耳机（SIP 附属店）',categoryName:'手机与数码 / 音频设备 / 蓝牙耳机',images:['img_ear_1'],tier:['颜色'],status:'在售',
   models:[{modelId:7102001,label:'曜石黑',sku:'MY-EAR-BLK',price:92.9,stock:36,cost:68},{modelId:7102002,label:'云雾白',sku:'MY-EAR-WHT',price:92.9,stock:20,cost:68}],updatedAt:'2026-12-15 10:05'},
  {itemId:8807002,shopIdx:6,globalItemId:null,origin:'local',sourceProduct:1,name:'便携折叠蓝牙键盘（SIP 附属店）',categoryName:'手机与数码 / 电脑外设 / 键盘鼠标',images:['img_key_1'],tier:[],status:'在售',
   models:[{modelId:7102003,label:'默认',sku:'MY-KEY-BLK',price:45.9,stock:44,cost:36}],updatedAt:'2026-12-15 10:08'},
  {itemId:8808001,shopIdx:7,globalItemId:null,origin:'local',sourceProduct:7,name:'便携蓝牙音箱（3PF 本地款）',categoryName:'手机与数码 / 音频设备 / 蓝牙音箱',images:['img_speaker_1'],tier:[],status:'在售',
   models:[{modelId:7102004,label:'默认',sku:'TH-SPK-BLK',price:590,stock:52,locStocks:{CNZ:40},shopeeStock:12,cost:18}],updatedAt:'2026-12-15 12:30'},
  {itemId:8808002,shopIdx:7,globalItemId:null,origin:'local',sourceProduct:2,name:'轻量运动智能手表（3PF 本地款）',categoryName:'手机与数码 / 智能穿戴 / 智能手表',images:['img_watch_1'],tier:[],status:'在售',
   models:[{modelId:7102005,label:'默认',sku:'TH-WATCH-BLK',price:1120,stock:34,locStocks:{CNZ:26},shopeeStock:8,cost:52}],updatedAt:'2026-12-15 12:35'},
  {itemId:8810001,shopIdx:8,globalItemId:null,origin:'local',sourceProduct:4,name:'柔光阅读台灯（待授权店铺）',categoryName:'家居生活 / 灯具照明 / 阅读台灯',images:['img_lamp_1'],tier:[],status:'在售',
   models:[{modelId:7102006,label:'默认',sku:'PH-LAMP-WHT',price:520,stock:30}],updatedAt:'2026-12-16 09:00'},
  {itemId:8810002,shopIdx:8,globalItemId:null,origin:'local',sourceProduct:0,name:'云感无线降噪耳机（待授权店铺）',categoryName:'手机与数码 / 音频设备 / 蓝牙耳机',images:['img_ear_1'],tier:['颜色'],status:'在售',
   models:[{modelId:7102007,label:'曜石黑',sku:'PH-EAR-BLK',price:1090,stock:22},{modelId:7102008,label:'云雾白',sku:'PH-EAR-WHT',price:1090,stock:14}],updatedAt:'2026-12-16 09:05'},
  // 2026-12-21 数据完整性补齐：橙光优选店（1）与蓝鲸配件专营店（4）第 2 款在售商品（对应草稿 D1016 G1008 / D1017 G1009），成本继承全球商品站点成本
  {itemId:8802101,shopIdx:1,globalItemId:'G1008',origin:'global',sourceProduct:7,name:'便携蓝牙音箱',categoryName:'手机与数码 / 音频设备 / 便携音箱',images:['img_speaker_1','img_speaker_2'],tier:[],status:'在售',
   models:[{modelId:7120001,globalModelId:'GM1008-1',label:'默认',sku:'PH-SPK-BLK',price:360,stock:80,locStocks:{CNZ:80}}],updatedAt:'2026-12-15 10:30'},
  {itemId:8804101,shopIdx:4,globalItemId:'G1009',origin:'global',sourceProduct:11,name:'磁吸无线充电宝 10000mAh',categoryName:'手机与数码 / 手机配件 / 移动电源',images:['img_power_1'],tier:[],status:'在售',
   models:[{modelId:7120002,globalModelId:'GM1009-1',label:'默认',sku:'BK-PWR-10K-MY',price:42.16,stock:120,locStocks:{CNZ:120}}],updatedAt:'2026-12-15 10:35'},
  // 2026-12-21 多站点发布演示补齐：G1008 追加 4 号店（MY）、G1009 追加 1 号店（PH）；3 / 5 / 7 号店（未升级 / 本土 / 3PF 非 PFF）走 product 单店发布
  {itemId:8804102,shopIdx:4,globalItemId:'G1008',origin:'global',sourceProduct:7,name:'便携蓝牙音箱',categoryName:'手机与数码 / 音频设备 / 便携音箱',images:['img_speaker_1','img_speaker_2'],tier:[],status:'在售',
   models:[{modelId:7120011,globalModelId:'GM1008-1',label:'默认',sku:'MY-SPK-BLK',price:27.9,stock:80,locStocks:{CNZ:80}}],updatedAt:'2026-12-16 10:05'},
  {itemId:8802102,shopIdx:1,globalItemId:'G1009',origin:'global',sourceProduct:11,name:'磁吸无线充电宝 10000mAh',categoryName:'手机与数码 / 手机配件 / 移动电源',images:['img_power_1'],tier:[],status:'在售',
   models:[{modelId:7120012,globalModelId:'GM1009-1',label:'默认',sku:'PH-PWR-10K',price:544,stock:120,locStocks:{CNZ:120}}],updatedAt:'2026-12-16 10:12'},
  {itemId:8806008,shopIdx:3,globalItemId:null,origin:'local',sourceProduct:7,name:'便携蓝牙音箱（SG 店）',categoryName:'手机与数码 / 音频设备 / 蓝牙音箱',images:['img_speaker_1'],tier:[],status:'在售',
   models:[{modelId:7120013,label:'默认',sku:'SG-SPK-BLK',price:45,stock:35,cost:18}],updatedAt:'2026-12-14 10:10'},
  {itemId:8809005,shopIdx:5,globalItemId:null,origin:'local',sourceProduct:10,name:'纯棉圆领女士T恤（VN 本土款）',categoryName:'女装与服饰 / 女装 / 女士T恤',images:['img_tshirt_1','img_model_1'],tier:['颜色'],status:'在售',
   models:[{modelId:7120014,label:'白色',sku:'VN-TSHIRT-WHT',price:168000,stock:60,cost:22},{modelId:7120015,label:'黑色',sku:'VN-TSHIRT-BLK',price:168000,stock:40,cost:22}],updatedAt:'2026-12-13 18:05'},
  // 2026-12-21 选品商城扩池：新增 23 款货源每款至少挂 1 家店在售（origin:'local'，不新增草稿 / 发布任务；商品分析不再出现零曝光行）
  {itemId:8813001,shopIdx:0,globalItemId:null,origin:'local',sourceProduct:13,name:'三合一编织快充数据线 1.2m',categoryName:'手机与数码 / 手机配件 / 数据线',images:['img_power_1'],tier:[],status:'在售',
   models:[{modelId:7123001,label:'默认',sku:'MY-CABLE-3IN1',price:17.9,stock:260,locStocks:{CNZ:260},cost:9}],updatedAt:'2026-12-18 10:00'},
  {itemId:8813002,shopIdx:3,globalItemId:null,origin:'local',sourceProduct:14,name:'冰丝防晒针织开衫',categoryName:'女装与服饰 / 女装 / 女士T恤',images:['img_dress_1'],tier:['颜色'],status:'在售',
   models:[{modelId:7123002,label:'杏色',sku:'SG-CARDIGAN-AP',price:16.9,stock:45,locStocks:{CNZ:45},cost:34},{modelId:7123003,label:'雾霾蓝',sku:'SG-CARDIGAN-BL',price:16.9,stock:45,locStocks:{CNZ:45},cost:34}],updatedAt:'2026-12-18 10:02'},
  {itemId:8813003,shopIdx:5,globalItemId:null,origin:'local',sourceProduct:15,name:'高腰显瘦阔腿牛仔裤',categoryName:'女装与服饰 / 女装 / 女士T恤',images:['img_model_1'],tier:['尺码'],status:'在售',
   models:[{modelId:7123004,label:'28 码',sku:'VN-JEANS-28',price:416500,stock:12,locStocks:{CNZ:12},cost:46},{modelId:7123005,label:'30 码',sku:'VN-JEANS-30',price:416500,stock:12,locStocks:{CNZ:12},cost:46}],updatedAt:'2026-12-18 10:05'},
  {itemId:8813004,shopIdx:2,globalItemId:null,origin:'local',sourceProduct:16,name:'磁吸感应夜灯 三只装',categoryName:'家居生活 / 灯具照明 / 阅读台灯',images:['img_lamp_1'],tier:[],status:'在售',
   models:[{modelId:7123006,label:'默认',sku:'TH-NIGHTLIGHT',price:216,stock:140,locStocks:{CNZ:140},cost:16}],updatedAt:'2026-12-18 10:08'},
  {itemId:8813005,shopIdx:0,globalItemId:null,origin:'local',sourceProduct:17,name:'充电式护眼夹子灯',categoryName:'家居生活 / 灯具照明 / 阅读台灯',images:['img_lamp_1'],tier:[],status:'在售',
   models:[{modelId:7123007,label:'默认',sku:'MY-CLIPLAMP',price:48.9,stock:70,locStocks:{CNZ:70},cost:27}],updatedAt:'2026-12-18 10:10'},
  {itemId:8813006,shopIdx:9,globalItemId:null,origin:'local',sourceProduct:18,name:'日落氛围落地灯 160cm',categoryName:'家居生活 / 灯具照明 / 阅读台灯',images:['img_lamp_1'],tier:[],status:'在售',
   models:[{modelId:7123008,label:'默认',sku:'BM-FLOORLAMP',price:85.9,stock:20,locStocks:{CNZ:20},cost:48}],updatedAt:'2026-12-18 10:12'},
  {itemId:8813007,shopIdx:1,globalItemId:null,origin:'local',sourceProduct:19,name:'骨传导运动蓝牙耳机',categoryName:'手机与数码 / 音频设备 / 蓝牙耳机',images:['img_ear_1'],tier:['颜色'],status:'在售',
   models:[{modelId:7123009,label:'黑',sku:'PH-BONE-EAR-BK',price:1192,stock:30,locStocks:{CNZ:30},cost:59},{modelId:7123010,label:'白',sku:'PH-BONE-EAR-WH',price:1192,stock:30,locStocks:{CNZ:30},cost:59}],updatedAt:'2026-12-18 10:15'},
  {itemId:8813008,shopIdx:4,globalItemId:null,origin:'local',sourceProduct:20,name:'迷你领夹无线麦克风',categoryName:'手机与数码 / 音频设备 / 蓝牙耳机',images:['img_speaker_1'],tier:[],status:'在售',
   models:[{modelId:7123011,label:'默认',sku:'BK-LAVMIC',price:54.9,stock:85,locStocks:{CNZ:85},cost:31}],updatedAt:'2026-12-18 10:18'},
  {itemId:8813009,shopIdx:9,globalItemId:null,origin:'local',sourceProduct:21,name:'轻量防泼水旅行收纳包 5 件套',categoryName:'户外运动 / 箱包 / 双肩背包',images:['img_bag_1'],tier:[],status:'在售',
   models:[{modelId:7123012,label:'默认',sku:'BM-PACKSET',price:35.9,stock:110,locStocks:{CNZ:110},cost:21}],updatedAt:'2026-12-18 10:20'},
  {itemId:8813010,shopIdx:2,globalItemId:null,origin:'local',sourceProduct:22,name:'大容量短途旅行双肩包 35L',categoryName:'户外运动 / 箱包 / 双肩背包',images:['img_bag_1'],tier:[],status:'在售',
   models:[{modelId:7123013,label:'默认',sku:'TH-BAG35L',price:519,stock:45,locStocks:{CNZ:45},cost:44}],updatedAt:'2026-12-18 10:22'},
  {itemId:8813011,shopIdx:5,globalItemId:null,origin:'local',sourceProduct:23,name:'斜挎水桶包 小号',categoryName:'户外运动 / 箱包 / 斜挎包',images:['img_bag_1'],tier:['颜色'],status:'在售',
   models:[{modelId:7123014,label:'棕',sku:'VN-BUCKET-BR',price:276500,stock:15,locStocks:{CNZ:15},cost:29},{modelId:7123015,label:'黑',sku:'VN-BUCKET-BK',price:276500,stock:15,locStocks:{CNZ:15},cost:29}],updatedAt:'2026-12-18 10:25'},
  {itemId:8813012,shopIdx:0,globalItemId:null,origin:'local',sourceProduct:24,name:'不锈钢真空吸管杯 800ml',categoryName:'家居生活 / 厨房餐具 / 保温杯',images:['art_cup_1'],tier:[],status:'在售',
   models:[{modelId:7123016,label:'默认',sku:'MY-CUP800',price:29.9,stock:130,locStocks:{CNZ:130},cost:19}],updatedAt:'2026-12-18 10:28'},
  {itemId:8813013,shopIdx:1,globalItemId:null,origin:'local',sourceProduct:25,name:'硅胶折叠电热水壶 600ml',categoryName:'家居生活 / 厨房餐具 / 马克杯',images:['art_cup_1'],tier:[],status:'在售',
   models:[{modelId:7123017,label:'默认',sku:'PH-KETTLE',price:792,stock:55,locStocks:{CNZ:55},cost:38}],updatedAt:'2026-12-18 10:30'},
  {itemId:8813014,shopIdx:10,globalItemId:null,origin:'local',sourceProduct:26,name:'陶瓷不粘早餐煎锅 24cm',categoryName:'家居生活 / 厨房餐具 / 马克杯',images:['art_cup_1'],tier:[],status:'在售',
   models:[{modelId:7123018,label:'默认',sku:'BM-PAN24',price:712,stock:40,locStocks:{CNZ:40},cost:33}],updatedAt:'2026-12-18 10:32'},
  {itemId:8813015,shopIdx:4,globalItemId:null,origin:'local',sourceProduct:27,name:'蓝牙通话智能手环',categoryName:'手机与数码 / 智能穿戴 / 智能手环',images:['img_watch_1'],tier:[],status:'在售',
   models:[{modelId:7123019,label:'默认',sku:'BK-BAND',price:59.9,stock:95,locStocks:{CNZ:95},cost:38}],updatedAt:'2026-12-18 10:35'},
  {itemId:8813016,shopIdx:1,globalItemId:null,origin:'local',sourceProduct:28,name:'儿童防水定位手表',categoryName:'手机与数码 / 智能穿戴 / 智能手表',images:['img_watch_1'],tier:[],status:'在售',
   models:[{modelId:7123020,label:'默认',sku:'PH-KIDWATCH',price:1112,stock:42,locStocks:{CNZ:42},cost:62}],updatedAt:'2026-12-18 10:38'},
  {itemId:8813017,shopIdx:0,globalItemId:null,origin:'local',sourceProduct:29,name:'磁吸表带替换套装',categoryName:'手机与数码 / 智能穿戴 / 智能手表',images:['img_watch_1'],tier:[],status:'在售',
   models:[{modelId:7123021,label:'默认',sku:'MY-STRAPSET',price:23.9,stock:180,locStocks:{CNZ:180},cost:12}],updatedAt:'2026-12-18 10:40'},
  {itemId:8813018,shopIdx:9,globalItemId:null,origin:'local',sourceProduct:30,name:'铝合金折叠笔记本支架',categoryName:'手机与数码 / 电脑外设 / 支架与扩展坞',images:['img_key_1'],tier:[],status:'在售',
   models:[{modelId:7123022,label:'默认',sku:'BM-LAPTOPSTD',price:42.9,stock:88,locStocks:{CNZ:88},cost:26}],updatedAt:'2026-12-18 10:42'},
  {itemId:8813019,shopIdx:3,globalItemId:null,origin:'local',sourceProduct:31,name:'静音无线双模鼠标',categoryName:'手机与数码 / 电脑外设 / 键盘鼠标',images:['img_key_1'],tier:[],status:'在售',
   models:[{modelId:7123023,label:'默认',sku:'SG-MOUSE',price:11.9,stock:64,locStocks:{CNZ:64},cost:22}],updatedAt:'2026-12-18 10:45'},
  {itemId:8813020,shopIdx:4,globalItemId:null,origin:'local',sourceProduct:32,name:'七合一 Type-C 扩展坞',categoryName:'手机与数码 / 电脑外设 / 支架与扩展坞',images:['img_power_1'],tier:[],status:'在售',
   models:[{modelId:7123024,label:'默认',sku:'BK-DOCK7',price:79.9,stock:48,locStocks:{CNZ:48},cost:49}],updatedAt:'2026-12-18 10:48'},
  {itemId:8813021,shopIdx:7,globalItemId:null,origin:'local',sourceProduct:33,name:'磁吸补光手机支架（3PF 本地款）',categoryName:'手机与数码 / 摄影摄像 / 数码相机',images:['img_cam_1'],tier:[],status:'在售',
   models:[{modelId:7123025,label:'默认',sku:'TH-PHONESTD',price:235,stock:46,locStocks:{CNZ:36},shopeeStock:10,cost:18}],updatedAt:'2026-12-18 10:50'},
  {itemId:8813022,shopIdx:10,globalItemId:null,origin:'local',sourceProduct:34,name:'手持云台稳定器 三轴',categoryName:'手机与数码 / 摄影摄像 / 数码相机',images:['img_cam_1'],tier:[],status:'在售',
   models:[{modelId:7123026,label:'默认',sku:'BM-GIMBAL',price:2392,stock:16,locStocks:{CNZ:16},cost:128}],updatedAt:'2026-12-18 10:52'},
  {itemId:8813023,shopIdx:2,globalItemId:null,origin:'local',sourceProduct:35,name:'便携补光灯棒 30cm',categoryName:'手机与数码 / 摄影摄像 / 数码相机',images:['img_cam_1'],tier:[],status:'在售',
   models:[{modelId:7123027,label:'默认',sku:'TH-LIGHTBAR',price:425,stock:52,locStocks:{CNZ:52},cost:35}],updatedAt:'2026-12-18 10:55'},
  ...seedShopItemsExtra()
 ]
}
function seedPublishTasks(){
 // failReason 一律写用户看得懂的说明（不含错误码）；errorCode 单独存，仅在详情技术信息 / 导出里出现
 return [
  {taskId:'PT1001',pipeline:'global',draftId:'D1001',productName:'云感无线降噪耳机',globalItemId:'G1001',shopIdx:0,shopRegion:'MY',status:'成功',itemId:8801001,failReason:'',errorCode:'',attempt:1,createdAt:'2026-12-11 09:30',updatedAt:'2026-12-11 09:31',operator:'u1'},
  {taskId:'PT1002',pipeline:'global',draftId:'D1001',productName:'云感无线降噪耳机',globalItemId:'G1001',shopIdx:1,shopRegion:'PH',status:'成功',itemId:8802001,failReason:'',errorCode:'',attempt:1,createdAt:'2026-12-11 09:30',updatedAt:'2026-12-11 09:32',operator:'u1'},
  {taskId:'PT1003',pipeline:'global',draftId:'D1002',productName:'便携折叠蓝牙键盘',globalItemId:'G1002',shopIdx:4,shopRegion:'MY',status:'成功',itemId:8805001,failReason:'',errorCode:'',attempt:1,createdAt:'2026-12-12 09:15',updatedAt:'2026-12-12 09:16',operator:'u2'},
  {taskId:'PT1004',pipeline:'global',draftId:'D1002',productName:'便携折叠蓝牙键盘',globalItemId:'G1002',shopIdx:1,shopRegion:'PH',status:'待核实',itemId:null,failReason:'平台还没返回发布结果（查询超时）',errorCode:'RESULT_UNKNOWN',attempt:1,createdAt:'2026-12-12 09:15',updatedAt:'2026-12-12 09:16',operator:'u2'},
  {taskId:'PT1005',pipeline:'global',draftId:'D1003',productName:'柔光阅读台灯',globalItemId:'G1003',shopIdx:2,shopRegion:'TH',status:'成功',itemId:8803001,failReason:'',errorCode:'',attempt:1,createdAt:'2026-12-10 15:20',updatedAt:'2026-12-10 15:21',operator:'u1'},
  {taskId:'PT1006',pipeline:'global',draftId:'D1008',productName:'便携蓝牙音箱',globalItemId:'G1005',shopIdx:2,shopRegion:'TH',status:'失败',itemId:null,failReason:'平台系统繁忙，这次发布请求没有被受理',errorCode:'CREATE_PUBLISH_TASK_FAILED',attempt:1,createdAt:'2026-12-14 16:20',updatedAt:'2026-12-14 16:21',operator:'u2',shopType:'跨境店'},
  {taskId:'PT1007',pipeline:'product',draftId:'D1011',productName:'城市通勤双肩背包（VN 本土款）',globalItemId:null,shopIdx:5,shopRegion:'VN',status:'成功',itemId:8809001,failReason:'',errorCode:'',attempt:1,createdAt:'2026-12-11 09:00',updatedAt:'2026-12-11 09:01',operator:'u2',shopType:'本土店'},
  {taskId:'PT1008',pipeline:'global',draftId:'D1012',productName:'纯棉圆领女士T恤',globalItemId:'G1006',shopIdx:2,shopRegion:'TH',status:'成功',itemId:8803002,failReason:'',errorCode:'',attempt:1,createdAt:'2026-12-12 10:25',updatedAt:'2026-12-12 10:26',operator:'u1',shopType:'跨境店'},
  {taskId:'PT1009',pipeline:'global',draftId:'D1013',productName:'便携蓝牙音箱',globalItemId:'G1007',shopIdx:0,shopRegion:'MY',status:'成功',itemId:8801002,failReason:'',errorCode:'',attempt:1,createdAt:'2026-12-13 10:20',updatedAt:'2026-12-13 10:21',operator:'u2',shopType:'跨境店'},
  {taskId:'PT1010',pipeline:'global',draftId:'D1013',productName:'便携蓝牙音箱',globalItemId:'G1007',shopIdx:1,shopRegion:'PH',status:'失败',itemId:null,failReason:'平台系统繁忙，这次发布请求没有被受理',errorCode:'CREATE_PUBLISH_TASK_FAILED',attempt:1,createdAt:'2026-12-13 10:20',updatedAt:'2026-12-13 10:22',operator:'u2',shopType:'跨境店'},
  {taskId:'PT1011',pipeline:'global',draftId:'D1003',productName:'柔光阅读台灯',globalItemId:'G1003',shopIdx:10,shopRegion:'PH',status:'成功',itemId:8812001,failReason:'',errorCode:'',attempt:1,createdAt:'2026-12-14 10:18',updatedAt:'2026-12-14 10:20',operator:'u1',shopType:'跨境店'},
  {taskId:'PT1012',pipeline:'global',draftId:'D1006',productName:'POD 定制保温杯 450ml',globalItemId:null,shopIdx:0,shopRegion:'MY',status:'失败',itemId:null,failReason:'店铺授权失效，第 1 步「创建全球商品」没有提交成功',errorCode:'AUTH_TOKEN_INVALID',attempt:1,createdAt:'2026-12-16 09:45',updatedAt:'2026-12-16 09:45',operator:'u1',shopType:'跨境店',merchantId:'M1001'},
  {taskId:'PT1013',pipeline:'global',draftId:'D1003',productName:'柔光阅读台灯',globalItemId:'G1003',shopIdx:9,shopRegion:'MY',status:'成功',itemId:8811001,failReason:'',errorCode:'',attempt:1,createdAt:'2026-12-14 10:17',updatedAt:'2026-12-14 10:18',operator:'u1',shopType:'跨境店'},
  {taskId:'PT1015',pipeline:'global',draftId:'D1012',productName:'纯棉圆领女士T恤',globalItemId:'G1006',shopIdx:9,shopRegion:'MY',status:'成功',itemId:8811002,failReason:'',errorCode:'',attempt:1,createdAt:'2026-12-12 10:21',updatedAt:'2026-12-12 10:22',operator:'u1',shopType:'跨境店'},
  {taskId:'PT1016',pipeline:'global',draftId:'D1012',productName:'纯棉圆领女士T恤',globalItemId:'G1006',shopIdx:10,shopRegion:'PH',status:'成功',itemId:8812002,failReason:'',errorCode:'',attempt:1,createdAt:'2026-12-12 10:22',updatedAt:'2026-12-12 10:23',operator:'u1',shopType:'跨境店'},
  {taskId:'PT1017',pipeline:'global',draftId:'D1016',productName:'便携蓝牙音箱',globalItemId:'G1008',shopIdx:1,shopRegion:'PH',status:'成功',itemId:8802101,failReason:'',errorCode:'',attempt:1,createdAt:'2026-12-15 10:26',updatedAt:'2026-12-15 10:28',operator:'u2',shopType:'跨境店'},
  {taskId:'PT1018',pipeline:'global',draftId:'D1017',productName:'磁吸无线充电宝 10000mAh',globalItemId:'G1009',shopIdx:4,shopRegion:'MY',status:'成功',itemId:8804101,failReason:'',errorCode:'',attempt:1,createdAt:'2026-12-15 10:31',updatedAt:'2026-12-15 10:33',operator:'u1',shopType:'跨境店'},
  {taskId:'PT1019',pipeline:'product',draftId:'D1015',productName:'便携蓝牙音箱（SG 店）',globalItemId:null,shopIdx:3,shopRegion:'SG',status:'成功',itemId:8806008,failReason:'',errorCode:'',attempt:1,createdAt:'2026-12-14 09:55',updatedAt:'2026-12-14 10:10',operator:'u1',shopType:'SIP 主店'},
  {taskId:'PT1020',pipeline:'product',draftId:'D1010',productName:'纯棉圆领女士T恤（VN 本土款）',globalItemId:null,shopIdx:5,shopRegion:'VN',status:'成功',itemId:8809005,failReason:'',errorCode:'',attempt:1,createdAt:'2026-12-13 17:50',updatedAt:'2026-12-13 18:05',operator:'u1',shopType:'本土店'},
  {taskId:'PT1021',pipeline:'product',draftId:'D1018',productName:'便携蓝牙音箱（TH 3PF 店）',globalItemId:null,shopIdx:7,shopRegion:'TH',status:'成功',itemId:8808001,failReason:'',errorCode:'',attempt:1,createdAt:'2026-12-15 12:24',updatedAt:'2026-12-15 12:30',operator:'u2',shopType:'3PF 店'},
  {taskId:'PT1022',pipeline:'global',draftId:'D1016',productName:'便携蓝牙音箱',globalItemId:'G1008',shopIdx:4,shopRegion:'MY',status:'成功',itemId:8804102,failReason:'',errorCode:'',attempt:1,createdAt:'2026-12-16 10:02',updatedAt:'2026-12-16 10:05',operator:'u2',shopType:'跨境店'},
  {taskId:'PT1023',pipeline:'global',draftId:'D1017',productName:'磁吸无线充电宝 10000mAh',globalItemId:'G1009',shopIdx:1,shopRegion:'PH',status:'成功',itemId:8802102,failReason:'',errorCode:'',attempt:1,createdAt:'2026-12-16 10:09',updatedAt:'2026-12-16 10:12',operator:'u1',shopType:'跨境店'},
  // 2026-12-24 第 104 轮：与新增草稿 D1019–D1028 配套的发布任务（发布中 / 失败 / 待核实 / 部分失败）
  {taskId:'PT1024',pipeline:'global',draftId:'D1019',productName:'磁吸无线充电宝 10000mAh',globalItemId:'G1010',shopIdx:1,shopRegion:'PH',status:'发布中',itemId:null,failReason:'',errorCode:'',attempt:1,createdAt:'2026-12-16 11:02',updatedAt:'2026-12-16 11:05',operator:'u2',shopType:'跨境店'},
  {taskId:'PT1025',pipeline:'global',draftId:'D1020',productName:'柔光阅读台灯',globalItemId:'G1011',shopIdx:2,shopRegion:'TH',status:'发布中',itemId:null,failReason:'',errorCode:'',attempt:1,createdAt:'2026-12-16 11:06',updatedAt:'2026-12-16 11:10',operator:'u1',shopType:'跨境店'},
  {taskId:'PT1026',pipeline:'global',draftId:'D1020',productName:'柔光阅读台灯',globalItemId:'G1011',shopIdx:9,shopRegion:'MY',status:'发布中',itemId:null,failReason:'',errorCode:'',attempt:1,createdAt:'2026-12-16 11:06',updatedAt:'2026-12-16 11:10',operator:'u1',shopType:'跨境店'},
  {taskId:'PT1027',pipeline:'global',draftId:'D1021',productName:'便携折叠蓝牙键盘',globalItemId:'G1012',shopIdx:0,shopRegion:'MY',status:'发布中',itemId:null,failReason:'',errorCode:'',attempt:1,createdAt:'2026-12-16 11:12',updatedAt:'2026-12-16 11:15',operator:'u2',shopType:'跨境店'},
  {taskId:'PT1028',pipeline:'global',draftId:'D1022',productName:'城市通勤双肩背包',globalItemId:'G1013',shopIdx:10,shopRegion:'PH',status:'发布中',itemId:null,failReason:'',errorCode:'',attempt:1,createdAt:'2026-12-16 11:16',updatedAt:'2026-12-16 11:20',operator:'u1',shopType:'跨境店'},
  {taskId:'PT1029',pipeline:'global',draftId:'D1022',productName:'城市通勤双肩背包',globalItemId:'G1013',shopIdx:2,shopRegion:'TH',status:'发布中',itemId:null,failReason:'',errorCode:'',attempt:1,createdAt:'2026-12-16 11:16',updatedAt:'2026-12-16 11:20',operator:'u1',shopType:'跨境店'},
  {taskId:'PT1030',pipeline:'global',draftId:'D1023',productName:'云感无线降噪耳机',globalItemId:'G1014',shopIdx:0,shopRegion:'MY',status:'失败',itemId:null,failReason:'平台系统繁忙，这次发布请求没有被受理',errorCode:'CREATE_PUBLISH_TASK_FAILED',attempt:1,createdAt:'2026-12-16 09:51',updatedAt:'2026-12-16 09:52',operator:'u1',shopType:'跨境店'},
  {taskId:'PT1031',pipeline:'global',draftId:'D1024',productName:'磁吸无线充电宝 10000mAh',globalItemId:'G1015',shopIdx:4,shopRegion:'MY',status:'失败',itemId:null,failReason:'店铺授权失效，第 1 步「创建全球商品」没有提交成功',errorCode:'AUTH_TOKEN_INVALID',attempt:1,createdAt:'2026-12-16 09:11',updatedAt:'2026-12-16 09:12',operator:'u2',shopType:'跨境店'},
  {taskId:'PT1032',pipeline:'global',draftId:'D1025',productName:'纯棉圆领女士T恤',globalItemId:'G1016',shopIdx:10,shopRegion:'PH',status:'失败',itemId:null,failReason:'平台系统繁忙，这次发布请求没有被受理',errorCode:'CREATE_PUBLISH_TASK_FAILED',attempt:1,createdAt:'2026-12-15 21:11',updatedAt:'2026-12-15 21:12',operator:'u1',shopType:'跨境店'},
  {taskId:'PT1033',pipeline:'global',draftId:'D1026',productName:'便携蓝牙音箱',globalItemId:'G1017',shopIdx:10,shopRegion:'PH',status:'待核实',itemId:null,failReason:'平台还没返回发布结果（查询超时）',errorCode:'RESULT_UNKNOWN',attempt:1,createdAt:'2026-12-15 20:30',updatedAt:'2026-12-15 20:31',operator:'u2',shopType:'跨境店'},
  {taskId:'PT1034',pipeline:'global',draftId:'D1027',productName:'20000mAh 移动电源',globalItemId:'G1018',shopIdx:2,shopRegion:'TH',status:'成功',itemId:8814001,failReason:'',errorCode:'',attempt:1,createdAt:'2026-12-15 19:11',updatedAt:'2026-12-15 19:13',operator:'u2',shopType:'跨境店'},
  {taskId:'PT1035',pipeline:'global',draftId:'D1027',productName:'20000mAh 移动电源',globalItemId:'G1018',shopIdx:9,shopRegion:'MY',status:'失败',itemId:null,failReason:'平台系统繁忙，这次发布请求没有被受理',errorCode:'CREATE_PUBLISH_TASK_FAILED',attempt:1,createdAt:'2026-12-15 19:11',updatedAt:'2026-12-15 19:14',operator:'u2',shopType:'跨境店'},
  {taskId:'PT1036',pipeline:'global',draftId:'D1028',productName:'复古便携数码相机',globalItemId:'G1019',shopIdx:4,shopRegion:'MY',status:'成功',itemId:8814002,failReason:'',errorCode:'',attempt:1,createdAt:'2026-12-15 18:41',updatedAt:'2026-12-15 18:43',operator:'u1',shopType:'跨境店'},
  {taskId:'PT1037',pipeline:'global',draftId:'D1028',productName:'复古便携数码相机',globalItemId:'G1019',shopIdx:1,shopRegion:'PH',status:'待核实',itemId:null,failReason:'平台还没返回发布结果（查询超时）',errorCode:'RESULT_UNKNOWN',attempt:1,createdAt:'2026-12-15 18:41',updatedAt:'2026-12-15 18:44',operator:'u1',shopType:'跨境店'},
  ...seedPublishTasksExtra()
 ]
}
// 商品模板 / 物流模板 / 定价模板均为 Tengo 本地模板（Shopee Open Platform 没有模板级 CRUD 接口）：
// 套用时把字段写回商品（add / update item），不回写已发布商品。type / status / scope / version 用于模板管理页的列表、作用域与停用。
function seedTemplates(){
 // 四类模板资产：商品模板（自有资料+属性+规格 SKU）通过引用槽组合物流模板、定价模板、平台尺码表，不存副本
 return [
  {id:'TPL1',type:'product',schema:2,name:'数码小件 · 标准跨境模板',status:'active',version:1,scope:{categoryId:null,categoryName:'不限类目',shopIdxs:[]},title:'便携数码小件',description:'轻小件数码配件，跨境标准包装发货。',brand:'Tengo',condition:'NEW',warranty:12,origin:'中国',tier:null,attributes:null,
   models:[{globalModelId:null,label:'默认',tiers:[],sku:'',price:0,stock:0,cost:35}],logisticsTplId:'TPL4',pricingTplId:'TPL6',sizeChartRef:null,updatedAt:'2026-12-12 10:00',by:'u1'},
  {id:'TPL2',type:'product',schema:2,name:'服饰轻小件 · 7 天发货模板',status:'active',version:1,scope:{categoryId:null,categoryName:'不限类目',shopIdxs:[]},title:'服饰轻小件',description:'轻小件服饰，7 天备货发货。',brand:'Tengo',condition:'NEW',warranty:0,origin:'中国',tier:null,attributes:null,
   models:[{globalModelId:null,label:'默认',tiers:[],sku:'',price:0,stock:0,cost:25}],logisticsTplId:'TPL5',pricingTplId:'TPL7',
   sizeChartRef:{type:'platform',scId:'SC1002',sizeChartId:1500008608,name:'女装连衣裙尺码表（cm）',categoryId:100022},updatedAt:'2026-12-13 15:30',by:'u2'},
  {id:'TPL3',type:'product',schema:2,name:'蓝牙耳机 · 含属性与颜色规格',status:'active',version:1,scope:{categoryId:100001,categoryName:'手机与数码 / 音频设备 / 蓝牙耳机',shopIdxs:[]},title:'TWS 蓝牙耳机 ANC 主动降噪',description:'蓝牙 5.3 入耳式耳机，支持 ANC 主动降噪。',brand:'Tengo',condition:'NEW',warranty:12,origin:'中国',
   tier:[{name:'颜色',options:['曜石黑','云雾白'],colors:{'曜石黑':'#2b2b2b','云雾白':'#efefef'}}],attributes:{1001:'蓝牙 5.3',1033:'ANC 主动降噪',1035:'5.3'},
   models:[{globalModelId:null,label:'曜石黑',tiers:['曜石黑'],sku:'TPL-EAR-BLK',price:0,stock:0,cost:48},{globalModelId:null,label:'云雾白',tiers:['云雾白'],sku:'TPL-EAR-WHT',price:0,stock:0,cost:48}],
   logisticsTplId:'TPL4',pricingTplId:'TPL6',sizeChartRef:null,updatedAt:'2026-12-14 09:20',by:'u1'},
  {id:'TPL4',type:'logistics',schema:2,name:'轻小件 · 标准跨境物流参数',status:'active',version:1,scope:{categoryId:null,categoryName:'不限类目',shopIdxs:[]},weight:.3,dim:{l:20,w:12,h:5},daysToShip:2,note:'重量 ≤ 0.5kg 的轻小件；写入 weight / dimension / days_to_ship',updatedAt:'2026-12-13 11:00',by:'u2'},
  {id:'TPL5',type:'logistics',schema:2,name:'大件 · 7 天备货物流参数',status:'active',version:1,scope:{categoryId:null,categoryName:'不限类目',shopIdxs:[]},weight:1.2,dim:{l:40,w:25,h:15},daysToShip:7,note:'家居 / 户外大件，备货 7 天',updatedAt:'2026-12-14 16:10',by:'u1'},
  {id:'TPL6',type:'pricing',schema:2,name:'数码小件 · 标准跨境定价',status:'active',version:1,scope:{categoryId:null,categoryName:'不限类目',shopIdxs:[]},cost:0,domesticShip:2,packaging:1,firstLeg:0,commissionPct:12,txnPct:2,servicePct:2.5,adsPct:5,profitMode:'margin',profitVal:20,discountPct:0,round:'2',note:'全球价 CNY =（采购成本 + 国内运费 2 + 包装 1）÷（1 − 佣金 12% − 交易 2% − 服务 2.5% − 广告 5% − 目标毛利 20%），保留 2 位小数',updatedAt:'2026-12-12 09:00',by:'u1'},
  {id:'TPL7',type:'pricing',schema:2,name:'家居大件 · 目标利润定价',status:'active',version:1,scope:{categoryId:null,categoryName:'不限类目',shopIdxs:[]},cost:0,domesticShip:8,packaging:3,firstLeg:15,commissionPct:12,txnPct:2,servicePct:2.5,adsPct:3,profitMode:'amount',profitVal:35,discountPct:5,round:'.99',note:'全球价 CNY =（采购成本 + 国内运费 8 + 包装 3 + 头程 15 + 目标利润 ¥35）÷（1 − 佣金 12% − 交易 2% − 服务 2.5% − 广告 3% − 折扣预留 5%），尾数 .99',updatedAt:'2026-12-15 10:20',by:'u2'}
 ]
}
// 尺码表限制（模拟 get_global_item_limit / product.get_item_limit 返回的 size_chart_limit）：
// mandatory=true → 该类目必须带尺码表（缺了不允许发布）；图片尺码表 size_chart 所有店铺可用。
// 模板尺码表 size_chart_id：官方 2025-01-08 更新的 global_product.update_global_item 文档写明「本土店与跨境店（CB）都支持，模板需先在 CBSC 创建」；
// 而 product.add_item 文档仍写「仅 local shops 支持 size_chart_id」。因此：已升级 CNSC（走 global_product）与本土店可用模板尺码表；未升级跨境店只能用图片。
const sizeChartRules={100011:{mandatory:true},100022:{mandatory:true},100023:{mandatory:false},100024:{mandatory:false}}
const sizeChartRule=cid=>cid?sizeChartRules[+cid]||null:null
const scCanUseTemplate=s=>!!s&&(s.type==='本土店'||(s.mode==='global'&&s.upgraded))
function sizeChartLimit(categoryId,s){
 if(!sizeChartRule(categoryId))return {supported:false,image:false,template:false,mandatory:false}
 return {supported:true,image:true,template:scCanUseTemplate(s),mandatory:!!sizeChartRule(categoryId).mandatory}
}
// 平台尺码表模板：卖家中心创建（模板尺码表）→ 通过 global_product.get_size_chart_list / get_size_chart_detail 只读同步到本地的快照。
function seedSizeCharts(){
 return [
  {id:'SC1001',shopIdx:0,categoryId:100011,categoryName:'户外运动 / 运动服饰 / 运动T恤',sizeChartId:1500008607,name:'运动T恤尺码表（cm）',unit:'cm',metrics:['肩宽','胸围','衣长'],rows:[['S','42','96','66'],['M','44','100','68'],['L','46','104','70'],['XL','48','108','72']],isDefault:true,syncedAt:'2026-12-17 09:00'},
  {id:'SC1002',shopIdx:0,categoryId:100022,categoryName:'女装与服饰 / 女装 / 连衣裙',sizeChartId:1500008608,name:'女装连衣裙尺码表（cm）',unit:'cm',metrics:['肩宽','胸围','裙长'],rows:[['S','36','84','104'],['M','38','88','106'],['L','40','92','108']],isDefault:false,syncedAt:'2026-12-17 09:00'},
  {id:'SC1003',shopIdx:2,categoryId:100023,categoryName:'女装与服饰 / 女装 / 女士T恤',sizeChartId:1500008610,name:'女士T恤尺码表（cm）',unit:'cm',metrics:['肩宽','胸围','衣长'],rows:[['S','37','86','60'],['M','39','90','62'],['L','41','94','64']],isDefault:false,syncedAt:'2026-12-17 09:00'},
  {id:'SC1004',shopIdx:5,categoryId:100022,categoryName:'女装与服饰 / 女装 / 连衣裙',sizeChartId:1500008612,name:'女装连衣裙尺码表（VN 站 · cm）',unit:'cm',metrics:['肩宽','胸围','裙长'],rows:[['S','36','84','104'],['M','38','88','106'],['L','40','92','108'],['XL','42','96','110']],isDefault:true,syncedAt:'2026-12-17 09:00'},
  {id:'SC1005',shopIdx:5,categoryId:100024,categoryName:'女装与服饰 / 鞋包配饰 / 帆布鞋',sizeChartId:1500008613,name:'帆布鞋尺码表（cm）',unit:'cm',metrics:['脚长','鞋内长'],rows:[['36','23.0','23.5'],['37','23.5','24.0'],['38','24.0','24.5'],['39','24.5','25.0']],isDefault:false,syncedAt:'2026-12-17 09:00'}
 ]
}
function seedLog(){
 return [
  {shop:0,name:'套用模板「蓝牙耳机 · 含属性与颜色规格」 · POD 定制保温杯 450ml',time:'2026-12-16 09:35',by:'u1',draftId:'D1006'},
  {shop:0,name:'认领创建全球商品草稿 D1006 · POD 定制保温杯 450ml',time:'2026-12-16 09:30',by:'u1',draftId:'D1006'},
  {shop:2,name:'更新商品资料 · 法式碎花连衣裙',time:'2026-12-15 16:05',by:'u3',draftId:'D1014'},
  {shop:2,name:'认领创建全球商品草稿 D1014 · 法式碎花连衣裙',time:'2026-12-15 16:00',by:'u3',draftId:'D1014'},
  {shop:2,name:'创建全球商品 G1004（global_product.add_global_item · 未发布） · 复古便携数码相机',time:'2026-12-15 14:21',by:'u1',draftId:'D1007'},
  {shop:2,name:'认领创建全球商品草稿 D1007 · 复古便携数码相机',time:'2026-12-15 14:15',by:'u1',draftId:'D1007'},
  {shop:3,name:'转交草稿给 Leo Zhang · 轻量运动智能手表',time:'2026-12-15 18:20',by:'u2',draftId:'D1005'},
  {shop:3,name:'认领创建普通商品草稿 D1005（product.add_item） · 轻量运动智能手表',time:'2026-12-15 18:00',by:'u2',draftId:'D1005'},
  {shop:2,name:'认领创建全球商品草稿 D1004 · 城市通勤双肩背包',time:'2026-12-15 17:30',by:'u3',draftId:'D1004'},
  {shop:5,name:'认领创建普通商品草稿 D1011（product.add_item） · 城市通勤双肩背包（VN 本土款）',time:'2026-12-11 08:55',by:'u2',draftId:'D1011'},
  // 广告投放演示样本（操作记录页预置历史；用户新的广告操作会排在最前）
  {shop:0,name:'优化广告计划（v2.ads.edit_manual_product_ads） · 降噪耳机 · 全站推广（AD1001）日预算 ¥150 → ¥180',time:'2026-12-15 09:10',by:'u1',adId:'AD1001'},
  {shop:3,name:'恢复广告计划（v2.ads.edit_manual_product_ads） · 智能手表 · 全站推广（AD1004）自动出价',time:'2026-12-16 08:30',by:'u2',adId:'AD1004'},
  {shop:0,name:'新建广告计划（v2.ads.create_manual_product_ads） · 充电宝 · 手动关键词广告（AD1017）',time:'2026-12-06 11:20',by:'u1',adId:'AD1017'},
  {shop:2,name:'修改广告计划（v2.ads.edit_gms_product_campaign） · 暮光生活馆 · 店铺全站推广（AD1003）日预算 ¥120 → ¥150 / 目标 ROAS 3.8',time:'2026-12-15 10:00',by:'u1',adId:'AD1003'},
  {shop:1,name:'暂停广告计划（v2.ads.edit_gms_product_campaign） · 橙光优选店 · 店铺全站推广（AD1019）· 广告余额不足',time:'2026-12-14 09:00',by:'u2',adId:'AD1019'},
  {shop:4,name:'新建广告计划（v2.ads.create_gms_product_campaign） · 蓝鲸配件专营店 · 店铺全站推广（AD1028）',time:'2026-12-01 10:30',by:'u1',adId:'AD1028'},
  {shop:3,name:'暂停广告计划（v2.ads.edit_manual_product_ads） · 复古数码相机 · 全站推广（AD1024）· ROAS 偏低观察',time:'2026-12-14 17:40',by:'u2',adId:'AD1024'},
  {shop:1,name:'暂停广告计划（v2.ads.edit_manual_product_ads） · 降噪耳机 · 全站推广（AD1005）',time:'2026-12-15 18:40',by:'u2',adId:'AD1005'},
  {shop:4,name:'广告账户充值（卖家中心 Ads Wallet，Open API 无接口） · +¥300.00（银行转账）',time:'2026-12-05 09:00',by:'u1'},
  {shop:4,name:'报名平台广告活动「年终大促增量包 · Campaign Sales Boost」（卖家中心，Open API 无接口）· Auto Top-Up (Sales) 3% / 日预算 ¥90 / 目标 ROAS 3.6',time:'2026-12-14 10:20',by:'u2',actId:'ACT1001'},
  {shop:2,name:'领取平台广告活动奖励（卖家中心，Open API 无接口） · Shopee Ads Mission 达标奖励 +¥80.00 免费广告金',time:'2026-12-14 09:10',by:'u2',actId:'ACT1002'},
  {shop:2,name:'报名平台广告活动「年终大促增量包 · Campaign Sales Boost」（卖家中心，Open API 无接口）· Auto Top-Up (Sales) 5% / 日预算 ¥150 / 目标 ROAS 3.8',time:'2026-12-13 15:10',by:'u1',actId:'ACT1001'},
  {shop:0,name:'模拟卖家中心修改广告账户设置（v2.ads.get_shop_toggle_info 仅查询） · 自动充值 开启',time:'2026-12-02 09:05',by:'u1'},
  {shop:5,name:'报名平台广告活动「旺季直播广告激励计划 · 直播成交达标返广告金」（卖家中心，Open API 无接口）',time:'2026-12-16 10:30',by:'u2',actId:'ACT1005'}
 ]
}
// ===== 活动营销（本地模拟，字段对齐 Shopee Open Platform 营销 API v2；演示基准时间 2026-12-17 15:00） =====
// 店铺自建营销工具均为 shop 级接口：discount / shop_flash_sale / bundle_deal / add_on_deal / voucher / follow_prize / top_picks / shop_category。
// 平台活动（活动报名）没有完整的公开 Open API，本 Demo 用本地 campaigns + registrations 模拟 CNSC 卖家中心的三类报名：自主提报 / 商品议价 / 商品确认。
function seedMarketing(){
 return {
  seq:{discount:5011,flash:6011,bundle:7012,addon:8012,voucher:9011,follow:3012,topPicks:4011,shopCat:1015,reg:2410,gd:5004,st:3120},
  discounts:[
   {id:'DC5001',shopIdx:0,name:'年终耳机直降 · 9 折',startAt:'2026-12-15 00:00',endAt:'2026-12-21 23:59',purchaseLimit:5,items:[{itemId:8801001,models:[{modelId:7100101,price:83.14},{modelId:7100102,price:83.14}]}],createdAt:'2026-12-14 10:20',ended:false},
   {id:'DC5002',shopIdx:2,name:'台灯暖冬 85 折',startAt:'2026-12-18 00:00',endAt:'2026-12-25 23:59',purchaseLimit:3,items:[{itemId:8803001,models:[{modelId:7100401,price:216.24}]}],createdAt:'2026-12-16 09:10',ended:false},
   {id:'DC5003',shopIdx:4,name:'键盘年末清仓 8 折',startAt:'2026-12-01 00:00',endAt:'2026-12-10 23:59',purchaseLimit:2,items:[{itemId:8805001,models:[{modelId:7100301,price:39.18}]}],createdAt:'2026-11-30 16:00',ended:false},
   {id:'DC5004',shopIdx:7,name:'蓝牙音箱本地仓直降 · 9 折',startAt:'2026-12-16 00:00',endAt:'2026-12-24 23:59',purchaseLimit:3,items:[{itemId:8808001,models:[{modelId:7102004,price:531}]}],createdAt:'2026-12-15 13:00',ended:false},
   {id:'DC5005',shopIdx:6,name:'SIP 附属店 · 耳机 85 折',startAt:'2026-12-16 00:00',endAt:'2026-12-23 23:59',purchaseLimit:5,items:[{itemId:8807001,models:[{modelId:7102001,price:78.97},{modelId:7102002,price:78.97}]}],createdAt:'2026-12-15 10:30',ended:false},
   // 木棉贸易跨境店（木棉优选·马来店 9 / 木棉优选·菲律宾店 10）
   {id:'DC5006',shopIdx:9,name:'台灯新品直降 · 9 折',startAt:'2026-12-15 00:00',endAt:'2026-12-24 23:59',purchaseLimit:3,items:[{itemId:8811001,models:[{modelId:7102101,price:29.57}]}],createdAt:'2026-12-14 11:00',ended:false},
   {id:'DC5007',shopIdx:10,name:'T恤新品直降 · 85 折',startAt:'2026-12-16 00:00',endAt:'2026-12-25 23:59',purchaseLimit:3,items:[{itemId:8812002,models:[{modelId:7102202,price:333.2}]}],createdAt:'2026-12-15 11:10',ended:false},
   // 2026-12-21 店铺营销覆盖补齐：橙光优选店（1）/ 岛屿数码店（3）/ 越南本土店（5）
   {id:'DC5008',shopIdx:1,name:'降噪耳机直降 · 9 折',startAt:'2026-12-15 00:00',endAt:'2026-12-24 23:59',purchaseLimit:3,items:[{itemId:8802001,models:[{modelId:7100201,price:1072.8},{modelId:7100202,price:1072.8}]}],createdAt:'2026-12-14 10:00',ended:false},
   {id:'DC5009',shopIdx:3,name:'本地款耳机年末直降 · 85 折',startAt:'2026-12-16 00:00',endAt:'2026-12-26 23:59',purchaseLimit:2,items:[{itemId:8806004,models:[{modelId:7101301,price:33.92},{modelId:7101302,price:33.92}]}],createdAt:'2026-12-15 15:20',ended:false},
   {id:'DC5010',shopIdx:5,name:'法式连衣裙直降 · 9 折',startAt:'2026-12-17 00:00',endAt:'2026-12-27 23:59',purchaseLimit:2,items:[{itemId:8809004,models:[{modelId:7101901,price:256500},{modelId:7101902,price:256500}]}],createdAt:'2026-12-16 09:00',ended:false}
  ],
  flashSales:[
   {id:'FS6001',shopIdx:0,slotId:'TS20261217-3',slotLabel:'12-17 12:00–18:00',startAt:'2026-12-17 12:00',endAt:'2026-12-17 18:00',items:[{itemId:8801002,models:[{modelId:7100801,promoPrice:22.9,promoStock:50,purchaseLimit:3}]}],createdAt:'2026-12-16 11:00',ended:false},
   {id:'FS6002',shopIdx:3,slotId:'TS20261218-2',slotLabel:'12-18 06:00–12:00',startAt:'2026-12-18 06:00',endAt:'2026-12-18 12:00',items:[{itemId:8806001,models:[{modelId:7100501,promoPrice:18.5,promoStock:20,purchaseLimit:2},{modelId:7100502,promoPrice:18.5,promoStock:20,purchaseLimit:2}]}],createdAt:'2026-12-16 17:20',ended:false},
   {id:'FS6003',shopIdx:2,slotId:'TS20261216-4',slotLabel:'12-16 18:00–23:59',startAt:'2026-12-16 18:00',endAt:'2026-12-17 00:00',items:[{itemId:8803001,models:[{modelId:7100401,promoPrice:199,promoStock:30,purchaseLimit:3}]}],createdAt:'2026-12-15 09:30',ended:false},
   {id:'FS6004',shopIdx:6,slotId:'TS20261218-3',slotLabel:'12-18 12:00–18:00',startAt:'2026-12-18 12:00',endAt:'2026-12-18 18:00',items:[{itemId:8807001,models:[{modelId:7102001,promoPrice:84.9,promoStock:12,purchaseLimit:2},{modelId:7102002,promoPrice:84.9,promoStock:8,purchaseLimit:2}]}],createdAt:'2026-12-16 15:10',ended:false},
   {id:'FS6005',shopIdx:7,slotId:'TS20261219-1',slotLabel:'12-19 06:00–12:00',startAt:'2026-12-19 06:00',endAt:'2026-12-19 12:00',items:[{itemId:8808001,models:[{modelId:7102004,promoPrice:520,promoStock:20,purchaseLimit:3}]}],createdAt:'2026-12-16 16:20',ended:false},
   {id:'FS6006',shopIdx:9,slotId:'TS20261219-2',slotLabel:'12-19 06:00–12:00',startAt:'2026-12-19 06:00',endAt:'2026-12-19 12:00',items:[{itemId:8811001,models:[{modelId:7102101,promoPrice:28.9,promoStock:20,purchaseLimit:2}]}],createdAt:'2026-12-16 09:30',ended:false},
   {id:'FS6007',shopIdx:10,slotId:'TS20261220-1',slotLabel:'12-20 06:00–12:00',startAt:'2026-12-20 06:00',endAt:'2026-12-20 12:00',items:[{itemId:8812001,models:[{modelId:7102201,promoPrice:379,promoStock:20,purchaseLimit:2}]}],createdAt:'2026-12-16 10:10',ended:false},
   // 2026-12-21：补齐 1 / 4 / 5 号店，并补一条「进行中 · 即将结束」场次（12-17 12:00–18:00）
   {id:'FS6008',shopIdx:1,slotId:'TS20261218-4',slotLabel:'12-18 18:00–23:59',startAt:'2026-12-18 18:00',endAt:'2026-12-18 23:59',items:[{itemId:8802101,models:[{modelId:7120001,promoPrice:299,promoStock:30,purchaseLimit:2}]}],createdAt:'2026-12-16 10:40',ended:false},
   {id:'FS6009',shopIdx:4,slotId:'TS20261217-3',slotLabel:'12-17 12:00–18:00',startAt:'2026-12-17 12:00',endAt:'2026-12-17 18:00',items:[{itemId:8804101,models:[{modelId:7120002,promoPrice:34.9,promoStock:40,purchaseLimit:3}]}],createdAt:'2026-12-16 11:00',ended:false},
   {id:'FS6010',shopIdx:5,slotId:'TS20261218-1',slotLabel:'12-18 06:00–12:00',startAt:'2026-12-18 06:00',endAt:'2026-12-18 12:00',items:[{itemId:8809004,models:[{modelId:7101901,promoPrice:249000,promoStock:15,purchaseLimit:2},{modelId:7101902,promoPrice:249000,promoStock:10,purchaseLimit:2}]}],createdAt:'2026-12-16 11:20',ended:false}
  ],
  bundleDeals:[
   {id:'BD7001',shopIdx:0,name:'耳机 + 音箱 满 2 件 85 折',ruleType:2,discountPercentage:15,minAmount:2,purchaseLimit:3,startAt:'2026-12-14 00:00',endAt:'2026-12-24 23:59',items:[8801001,8801002],createdAt:'2026-12-13 15:00',ended:false},
   {id:'BD7002',shopIdx:2,name:'任选 2 件立减 ฿40',ruleType:3,discountValue:40,minAmount:2,purchaseLimit:2,startAt:'2026-12-19 00:00',endAt:'2026-12-28 23:59',items:[8803001,8803002],createdAt:'2026-12-16 13:40',ended:false},
   {id:'BD7003',shopIdx:2,name:'台灯 + T 恤 固定套装价 ฿420',ruleType:1,fixPrice:420,minAmount:2,purchaseLimit:1,startAt:'2026-12-05 00:00',endAt:'2026-12-12 23:59',items:[8803001,8803002],createdAt:'2026-12-04 10:00',ended:true,endedAt:'2026-12-10 10:00'},
   {id:'BD7004',shopIdx:6,name:'耳机 + 键盘 满 2 件 9 折',ruleType:2,discountPercentage:10,minAmount:2,purchaseLimit:2,startAt:'2026-12-16 00:00',endAt:'2026-12-26 23:59',items:[8807001,8807002],createdAt:'2026-12-15 15:00',ended:false},
   {id:'BD7005',shopIdx:7,name:'音箱 + 手表 满 2 件 88 折',ruleType:2,discountPercentage:12,minAmount:2,purchaseLimit:2,startAt:'2026-12-17 00:00',endAt:'2026-12-27 23:59',items:[8808001,8808002],createdAt:'2026-12-16 11:00',ended:false},
   {id:'BD7006',shopIdx:9,name:'台灯 + T恤 满 2 件 9 折',ruleType:2,discountPercentage:10,minAmount:2,purchaseLimit:2,startAt:'2026-12-16 00:00',endAt:'2026-12-26 23:59',items:[8811001,8811002],createdAt:'2026-12-15 14:00',ended:false},
   {id:'BD7007',shopIdx:10,name:'台灯 + T恤 满 2 件 88 折',ruleType:2,discountPercentage:12,minAmount:2,purchaseLimit:2,startAt:'2026-12-17 00:00',endAt:'2026-12-27 23:59',items:[8812001,8812002],createdAt:'2026-12-16 12:00',ended:false},
   // 2026-12-21：补齐 1 / 3 / 4 / 5 号店（各含 2 个在售商品）
   {id:'BD7008',shopIdx:1,name:'耳机 + 音箱 满 2 件 88 折',ruleType:2,discountPercentage:12,minAmount:2,purchaseLimit:2,startAt:'2026-12-17 00:00',endAt:'2026-12-27 23:59',items:[8802001,8802101],createdAt:'2026-12-16 10:30',ended:false},
   {id:'BD7009',shopIdx:3,name:'本地款耳机 + 键盘 满 2 件 9 折',ruleType:2,discountPercentage:10,minAmount:2,purchaseLimit:3,startAt:'2026-12-16 00:00',endAt:'2026-12-26 23:59',items:[8806004,8806005],createdAt:'2026-12-15 15:30',ended:false},
   {id:'BD7010',shopIdx:4,name:'键盘 + 充电宝 固定套装价 RM85',ruleType:1,fixPrice:85,minAmount:2,purchaseLimit:2,startAt:'2026-12-15 00:00',endAt:'2026-12-25 23:59',items:[8805001,8804101],createdAt:'2026-12-14 16:00',ended:false},
   {id:'BD7011',shopIdx:5,name:'台灯 + 连衣裙 满 2 件立减 ₫30000',ruleType:3,discountValue:30000,minAmount:2,purchaseLimit:2,startAt:'2026-12-17 00:00',endAt:'2026-12-27 23:59',items:[8809003,8809004],createdAt:'2026-12-16 11:00',ended:false}
  ],
  addOnDeals:[
   {id:'AO8001',shopIdx:0,name:'买耳机加购音箱享 9 折',ruleType:2,discountPercentage:10,purchaseLimit:2,startAt:'2026-12-15 00:00',endAt:'2026-12-25 23:59',mainItems:[8801001],subItems:[{itemId:8801002,addOnPrice:25.11}],createdAt:'2026-12-14 14:10',ended:false},
   {id:'AO8002',shopIdx:2,name:'买 T 恤加购台灯 ฿199',ruleType:1,purchaseLimit:1,startAt:'2026-12-20 00:00',endAt:'2026-12-30 23:59',mainItems:[8803002],subItems:[{itemId:8803001,addOnPrice:199}],createdAt:'2026-12-16 10:30',ended:false},
   {id:'AO8003',shopIdx:0,name:'买音箱加购耳机 RM79',ruleType:1,purchaseLimit:1,startAt:'2026-12-02 00:00',endAt:'2026-12-12 23:59',mainItems:[8801002],subItems:[{itemId:8801001,addOnPrice:79}],createdAt:'2026-12-01 09:00',ended:true,endedAt:'2026-12-11 09:00'},
   {id:'AO8004',shopIdx:6,name:'买耳机加购键盘 RM32',ruleType:1,purchaseLimit:1,startAt:'2026-12-16 00:00',endAt:'2026-12-26 23:59',mainItems:[8807001],subItems:[{itemId:8807002,addOnPrice:32}],createdAt:'2026-12-15 16:00',ended:false},
   {id:'AO8005',shopIdx:7,name:'买音箱加购手表享 9 折',ruleType:2,discountPercentage:10,purchaseLimit:2,startAt:'2026-12-17 00:00',endAt:'2026-12-27 23:59',mainItems:[8808001],subItems:[{itemId:8808002,addOnPrice:1008}],createdAt:'2026-12-16 11:30',ended:false},
   {id:'AO8006',shopIdx:9,name:'买 T恤加购台灯 RM26.9',ruleType:1,purchaseLimit:1,startAt:'2026-12-16 00:00',endAt:'2026-12-26 23:59',mainItems:[8811002],subItems:[{itemId:8811001,addOnPrice:26.9}],createdAt:'2026-12-15 15:00',ended:false},
   {id:'AO8007',shopIdx:10,name:'买台灯加购 T恤享 9 折',ruleType:2,discountPercentage:10,purchaseLimit:2,startAt:'2026-12-17 00:00',endAt:'2026-12-27 23:59',mainItems:[8812001],subItems:[{itemId:8812002,addOnPrice:352.8}],createdAt:'2026-12-16 13:00',ended:false},
   // 2026-12-21：补齐 1 / 3 / 4 / 5 号店
   {id:'AO8008',shopIdx:1,name:'买耳机加购音箱 ₱299',ruleType:1,purchaseLimit:1,startAt:'2026-12-16 00:00',endAt:'2026-12-26 23:59',mainItems:[8802001],subItems:[{itemId:8802101,addOnPrice:299}],createdAt:'2026-12-15 11:00',ended:false},
   {id:'AO8009',shopIdx:3,name:'买本地款耳机加购键盘 S$12',ruleType:1,purchaseLimit:1,startAt:'2026-12-16 00:00',endAt:'2026-12-26 23:59',mainItems:[8806004],subItems:[{itemId:8806005,addOnPrice:12}],createdAt:'2026-12-15 15:40',ended:false},
   {id:'AO8010',shopIdx:4,name:'买键盘加购充电宝 RM29',ruleType:1,purchaseLimit:1,startAt:'2026-12-15 00:00',endAt:'2026-12-25 23:59',mainItems:[8805001],subItems:[{itemId:8804101,addOnPrice:29}],createdAt:'2026-12-14 16:20',ended:false},
   {id:'AO8011',shopIdx:5,name:'买连衣裙加购台灯享 85 折',ruleType:2,discountPercentage:15,purchaseLimit:2,startAt:'2026-12-17 00:00',endAt:'2026-12-27 23:59',mainItems:[8809004],subItems:[{itemId:8809003,addOnPrice:140250}],createdAt:'2026-12-16 11:10',ended:false}
  ],
  vouchers:[
   {id:'VC9001',shopIdx:0,name:'店铺满减 · 满 RM150 减 RM15',code:'TENGO',voucherType:1,rewardType:1,discountAmount:15,percentage:null,maxPrice:null,minBasketPrice:150,usageQuantity:500,claimed:312,used:88,startAt:'2026-12-10 00:00',endAt:'2026-12-31 23:59',displayChannels:[1],items:[],createdAt:'2026-12-09 10:00',ended:false},
   {id:'VC9002',shopIdx:1,name:'耳机商品券 · 9 折最高减 ₱100',code:'EAR10',voucherType:2,rewardType:2,discountAmount:null,percentage:10,maxPrice:100,minBasketPrice:500,usageQuantity:300,claimed:120,used:30,startAt:'2026-12-20 00:00',endAt:'2027-01-20 23:59',displayChannels:[1],items:[8802001],createdAt:'2026-12-15 09:20',ended:false},
   {id:'VC9003',shopIdx:2,name:'金币返现 5% · 最高 ฿60',code:'COIN5',voucherType:1,rewardType:3,discountAmount:null,percentage:5,maxPrice:60,minBasketPrice:200,usageQuantity:200,claimed:200,used:150,startAt:'2026-12-01 00:00',endAt:'2026-12-15 23:59',displayChannels:[1,3],items:[],createdAt:'2026-11-30 11:00',ended:false},
   {id:'VC9004',shopIdx:3,name:'店铺满减 · 满 S$60 减 S$5',code:'SG60',voucherType:1,rewardType:1,discountAmount:5,percentage:null,maxPrice:null,minBasketPrice:60,usageQuantity:100,claimed:40,used:12,startAt:'2026-12-16 00:00',endAt:'2026-12-31 23:59',displayChannels:[1],items:[],createdAt:'2026-12-15 16:40',ended:false},
   {id:'VC9005',shopIdx:6,name:'店铺满减 · 满 RM120 减 RM10',code:'SIP10',voucherType:1,rewardType:1,discountAmount:10,percentage:null,maxPrice:null,minBasketPrice:120,usageQuantity:150,claimed:26,used:5,startAt:'2026-12-15 00:00',endAt:'2026-12-31 23:59',displayChannels:[1],items:[],createdAt:'2026-12-14 14:20',ended:false},
   {id:'VC9006',shopIdx:7,name:'音箱商品券 · 9 折最高减 ฿80',code:'SPK10',voucherType:2,rewardType:2,discountAmount:null,percentage:10,maxPrice:80,minBasketPrice:500,usageQuantity:120,claimed:18,used:3,startAt:'2026-12-16 00:00',endAt:'2026-12-31 23:59',displayChannels:[1],items:[8808001],createdAt:'2026-12-15 17:00',ended:false},
   {id:'VC9007',shopIdx:9,name:'店铺满减 · 满 RM60 减 RM5',code:'MYM60',voucherType:1,rewardType:1,discountAmount:5,percentage:null,maxPrice:null,minBasketPrice:60,usageQuantity:150,claimed:24,used:6,startAt:'2026-12-15 00:00',endAt:'2026-12-31 23:59',displayChannels:[1],items:[],createdAt:'2026-12-14 16:00',ended:false},
   {id:'VC9008',shopIdx:10,name:'T恤商品券 · 9 折最高减 ₱40',code:'TEE10',voucherType:2,rewardType:2,discountAmount:null,percentage:10,maxPrice:40,minBasketPrice:300,usageQuantity:100,claimed:12,used:2,startAt:'2026-12-16 00:00',endAt:'2026-12-31 23:59',displayChannels:[1],items:[8812002],createdAt:'2026-12-15 16:30',ended:false},
   // 2026-12-21：补齐 4 / 5 号店
   {id:'VC9009',shopIdx:4,name:'店铺满减 · 满 RM80 减 RM8',code:'ACC8',voucherType:1,rewardType:1,discountAmount:8,percentage:null,maxPrice:null,minBasketPrice:80,usageQuantity:150,claimed:30,used:6,startAt:'2026-12-16 00:00',endAt:'2026-12-31 23:59',displayChannels:[1],items:[],createdAt:'2026-12-15 18:00',ended:false},
   {id:'VC9010',shopIdx:5,name:'连衣裙商品券 · 9 折最高减 ₫30000',code:'VNTE10',voucherType:2,rewardType:2,discountAmount:null,percentage:10,maxPrice:30000,minBasketPrice:200000,usageQuantity:120,claimed:18,used:4,startAt:'2026-12-17 00:00',endAt:'2026-12-31 23:59',displayChannels:[1],items:[8809004],createdAt:'2026-12-16 10:00',ended:false}
  ],
  followPrizes:[
   {id:'FP3001',shopIdx:0,name:'关注店铺领 RM5 券',rewardType:1,discountAmount:5,percentage:null,maxPrice:null,minBasketPrice:30,usageQuantity:200,claimed:145,startAt:'2026-12-12 00:00',endAt:'2027-02-28 23:59',createdAt:'2026-12-11 10:00',ended:false},
   {id:'FP3002',shopIdx:3,name:'关注领 8 折券（最高 S$15）',rewardType:2,discountAmount:null,percentage:20,maxPrice:15,minBasketPrice:20,usageQuantity:100,claimed:60,startAt:'2026-12-15 00:00',endAt:'2027-01-31 23:59',createdAt:'2026-12-14 15:00',ended:false},
   {id:'FP3003',shopIdx:6,name:'关注店铺领 RM5 券',rewardType:1,discountAmount:5,percentage:null,maxPrice:null,minBasketPrice:30,usageQuantity:100,claimed:22,startAt:'2026-12-15 00:00',endAt:'2027-02-28 23:59',createdAt:'2026-12-14 16:00',ended:false},
   {id:'FP3004',shopIdx:7,name:'关注领 9 折券（最高 ฿60）',rewardType:2,discountAmount:null,percentage:10,maxPrice:60,minBasketPrice:100,usageQuantity:80,claimed:11,startAt:'2026-12-16 00:00',endAt:'2027-01-31 23:59',createdAt:'2026-12-15 17:30',ended:false},
   {id:'FP3005',shopIdx:9,name:'关注店铺领 RM3 券',rewardType:1,discountAmount:3,percentage:null,maxPrice:null,minBasketPrice:20,usageQuantity:100,claimed:16,startAt:'2026-12-15 00:00',endAt:'2027-02-28 23:59',createdAt:'2026-12-14 17:00',ended:false},
   {id:'FP3006',shopIdx:10,name:'关注领 9 折券（最高 ₱40）',rewardType:2,discountAmount:null,percentage:10,maxPrice:40,minBasketPrice:100,usageQuantity:80,claimed:9,startAt:'2026-12-16 00:00',endAt:'2027-01-31 23:59',createdAt:'2026-12-15 17:40',ended:false},
   // 2026-12-21：补齐 1 / 2 / 4 / 5 号店，并补一条「即将开始」（FP3011）
   {id:'FP3007',shopIdx:1,name:'关注店铺领 ₱20 券',rewardType:1,discountAmount:20,percentage:null,maxPrice:null,minBasketPrice:200,usageQuantity:150,claimed:45,startAt:'2026-12-16 00:00',endAt:'2027-02-28 23:59',createdAt:'2026-12-15 11:00',ended:false},
   {id:'FP3008',shopIdx:2,name:'关注领 9 折券（最高 ฿50）',rewardType:2,discountAmount:null,percentage:10,maxPrice:50,minBasketPrice:100,usageQuantity:100,claimed:28,startAt:'2026-12-15 00:00',endAt:'2027-01-31 23:59',createdAt:'2026-12-14 12:00',ended:false},
   {id:'FP3009',shopIdx:4,name:'关注配件专营店领 RM3 券',rewardType:1,discountAmount:3,percentage:null,maxPrice:null,minBasketPrice:20,usageQuantity:100,claimed:12,startAt:'2026-12-17 00:00',endAt:'2027-02-28 23:59',createdAt:'2026-12-16 09:30',ended:false},
   {id:'FP3010',shopIdx:5,name:'关注领 95 折券（最高 ₫20000）',rewardType:2,discountAmount:null,percentage:5,maxPrice:20000,minBasketPrice:100000,usageQuantity:100,claimed:7,startAt:'2026-12-17 00:00',endAt:'2027-01-31 23:59',createdAt:'2026-12-16 10:20',ended:false},
   {id:'FP3011',shopIdx:3,name:'关注领 9 折券（圣诞专场 · 即将开始）',rewardType:2,discountAmount:null,percentage:10,maxPrice:12,minBasketPrice:30,usageQuantity:80,claimed:0,startAt:'2026-12-20 00:00',endAt:'2027-01-31 23:59',createdAt:'2026-12-16 16:00',ended:false}
  ],
  topPicks:[
   {id:'TP4001',shopIdx:0,name:'年末热卖精选',items:[8801001,8801002],updatedAt:'2026-12-15 10:00'},
   {id:'TP4002',shopIdx:2,name:'家居好物',items:[8803001,8803002],updatedAt:'2026-12-14 11:20'},
   {id:'TP4003',shopIdx:6,name:'SIP 附属店 · 耳机 + 键盘精选',items:[8807001,8807002],updatedAt:'2026-12-16 09:30'},
   {id:'TP4004',shopIdx:7,name:'本地仓好物',items:[8808001,8808002],updatedAt:'2026-12-16 10:00'},
   {id:'TP4005',shopIdx:9,name:'木棉优选·马来店 · 台灯 + T恤精选',items:[8811001,8811002],updatedAt:'2026-12-16 10:30'},
   {id:'TP4006',shopIdx:10,name:'木棉优选·菲律宾店 · 家居好物',items:[8812001,8812002],updatedAt:'2026-12-16 10:40'},
   // 2026-12-21：补齐 1 / 3 / 4 / 5 号店
   {id:'TP4007',shopIdx:1,name:'橙光优选 · 音频好物',items:[8802001,8802101],updatedAt:'2026-12-16 11:00'},
   {id:'TP4008',shopIdx:3,name:'新加坡站 · 穿戴与数码',items:[8806001,8806004,8806003],updatedAt:'2026-12-16 11:10'},
   {id:'TP4009',shopIdx:4,name:'配件专营 · 常用配件',items:[8805001,8804101],updatedAt:'2026-12-16 11:20'},
   {id:'TP4010',shopIdx:5,name:'越南站 · 家居与穿搭',items:[8809001,8809003,8809004],updatedAt:'2026-12-16 11:30'}
  ],
  shopCategories:[
   {id:'CT1001',shopIdx:0,name:'降噪耳机',sortWeight:1,itemIds:[8801001],updatedAt:'2026-12-12 09:00'},
   {id:'CT1002',shopIdx:0,name:'蓝牙音箱',sortWeight:2,itemIds:[8801002],updatedAt:'2026-12-12 09:05'},
   {id:'CT1003',shopIdx:2,name:'家居照明',sortWeight:1,itemIds:[8803001],updatedAt:'2026-12-13 10:00'},
   {id:'CT1004',shopIdx:3,name:'智能穿戴',sortWeight:1,itemIds:[8806001],updatedAt:'2026-12-14 15:30'},
   {id:'CT1005',shopIdx:6,name:'音频设备',sortWeight:1,itemIds:[8807001],updatedAt:'2026-12-16 11:00'},
   {id:'CT1006',shopIdx:7,name:'本地仓音箱',sortWeight:1,itemIds:[8808001],updatedAt:'2026-12-16 11:20'},
   {id:'CT1007',shopIdx:9,name:'家居照明',sortWeight:1,itemIds:[8811001],updatedAt:'2026-12-16 11:30'},
   {id:'CT1008',shopIdx:10,name:'家居照明',sortWeight:1,itemIds:[8812001],updatedAt:'2026-12-16 11:35'},
   // 2026-12-21：补齐 1 / 3 / 4 / 5 号店
   {id:'CT1009',shopIdx:1,name:'音频设备',sortWeight:1,itemIds:[8802001,8802101],updatedAt:'2026-12-16 11:40'},
   {id:'CT1010',shopIdx:3,name:'智能穿戴',sortWeight:1,itemIds:[8806001],updatedAt:'2026-12-16 11:45'},
   {id:'CT1013',shopIdx:3,name:'数码配件',sortWeight:2,itemIds:[8806003,8806007],updatedAt:'2026-12-16 11:50'},
   {id:'CT1011',shopIdx:4,name:'外设配件',sortWeight:1,itemIds:[8805001,8804101],updatedAt:'2026-12-16 11:55'},
   {id:'CT1012',shopIdx:5,name:'家居生活',sortWeight:1,itemIds:[8809003],updatedAt:'2026-12-16 12:00'},
   {id:'CT1014',shopIdx:5,name:'服饰箱包',sortWeight:2,itemIds:[8809004,8809001],updatedAt:'2026-12-16 12:05'}
  ],
  campaigns:[
   {id:'CP2001',name:'跨境年终大促返场 · 马来站',kind:'自主提报',site:'MY',signStart:'2026-12-10 10:00',signEnd:'2026-12-17 23:00',startAt:'2026-12-20 00:00',endAt:'2026-12-23 23:59',rule:'活动价 ≤ 近 30 天最低价 9 折；活动库存 ≥ 20；每人限购 1–5 件',minDiscount:10,minStock:20,maxLimit:5},
   {id:'CP2002',name:'12.12 年终大促返场 · 菲律宾站',kind:'自主提报',site:'PH',signStart:'2026-12-11 09:00',signEnd:'2026-12-19 18:00',startAt:'2026-12-20 00:00',endAt:'2026-12-23 23:59',rule:'活动价 ≤ 近 30 天最低价 9 折；活动库存 ≥ 20；每人限购 1–5 件',minDiscount:10,minStock:20,maxLimit:5},
   {id:'CP2003',name:'年终大促 · 泰国站 商品议价',kind:'商品议价',site:'TH',signStart:'2026-12-12 10:00',signEnd:'2026-12-17 20:00',startAt:'2026-12-20 00:00',endAt:'2026-12-22 23:59',rule:'平台已给出建议价与建议库存；卖家报价 ≤ 建议价更易通过，报价高于建议价会被要求改价',offers:[{shopIdx:2,itemId:8803001,suggestPrice:229,suggestStock:80,suggestLimit:5},{shopIdx:2,itemId:8803002,suggestPrice:199,suggestStock:120,suggestLimit:5}]},
   {id:'CP2004',name:'节日秒杀入选确认 · 泰国站',kind:'商品确认',site:'TH',signStart:'2026-12-15 09:00',signEnd:'2026-12-18 12:00',startAt:'2026-12-21 12:00',endAt:'2026-12-21 18:00',rule:'平台已锁定入选商品、价格与库存；请在确认期内确认参加，逾期视为放弃',offers:[{shopIdx:2,itemId:8803002,confirmPrice:209,confirmStock:60,confirmLimit:3}]},
   {id:'CP2005',name:'双十二返场 · 全站点',kind:'自主提报',site:'全站点',signStart:'2026-12-01 00:00',signEnd:'2026-12-09 18:00',startAt:'2026-12-12 00:00',endAt:'2026-12-14 23:59',rule:'活动价 ≤ 近 30 天最低价 9 折；活动库存 ≥ 20；每人限购 1–5 件',minDiscount:10,minStock:20,maxLimit:5},
   {id:'CP2006',name:'跨境年终大促 · 新加坡站',kind:'自主提报',site:'SG',signStart:'2026-12-14 09:00',signEnd:'2026-12-20 18:00',startAt:'2026-12-22 00:00',endAt:'2026-12-25 23:59',rule:'活动价 ≤ 近 30 天最低价 9 折；活动库存 ≥ 20；每人限购 1–5 件',minDiscount:10,minStock:20,maxLimit:5},
   {id:'CP2007',name:'年终大促 · 马来站 商品议价',kind:'商品议价',site:'MY',signStart:'2026-12-13 10:00',signEnd:'2026-12-19 18:00',startAt:'2026-12-20 00:00',endAt:'2026-12-23 23:59',rule:'平台已给出建议价与建议库存；卖家报价 ≤ 建议价更易通过',offers:[{shopIdx:4,itemId:8805001,suggestPrice:42,suggestStock:80,suggestLimit:3},{shopIdx:0,itemId:8801002,suggestPrice:24.9,suggestStock:60,suggestLimit:3}]},
   {id:'CP2008',name:'双十二返场 · 泰国站',kind:'自主提报',site:'TH',signStart:'2026-11-28 00:00',signEnd:'2026-12-08 18:00',startAt:'2026-12-12 00:00',endAt:'2026-12-14 23:59',rule:'活动价 ≤ 近 30 天最低价 9 折；活动库存 ≥ 20；每人限购 1–5 件',minDiscount:10,minStock:20,maxLimit:5},
   {id:'CP2009',name:'黑五大促 · 马来站',kind:'自主提报',site:'MY',signStart:'2026-11-10 10:00',signEnd:'2026-11-20 23:00',startAt:'2026-11-25 00:00',endAt:'2026-11-27 23:59',rule:'活动价 ≤ 近 30 天最低价 9 折；活动库存 ≥ 20；每人限购 1–5 件'},
   {id:'CP2010',name:'黑五大促 · 菲律宾站',kind:'自主提报',site:'PH',signStart:'2026-11-10 10:00',signEnd:'2026-11-20 23:00',startAt:'2026-11-25 00:00',endAt:'2026-11-27 23:59',rule:'活动价 ≤ 近 30 天最低价 9 折；活动库存 ≥ 20；每人限购 1–5 件'},
   {id:'CP2011',name:'黑五大促 · 新加坡站',kind:'自主提报',site:'SG',signStart:'2026-11-10 10:00',signEnd:'2026-11-20 23:00',startAt:'2026-11-25 00:00',endAt:'2026-11-27 23:59',rule:'活动价 ≤ 近 30 天最低价 9 折；活动库存 ≥ 20；每人限购 1–5 件'},
   {id:'CP2012',name:'11.11 大促 · 泰国站',kind:'自主提报',site:'TH',signStart:'2026-10-28 10:00',signEnd:'2026-11-06 23:00',startAt:'2026-11-08 00:00',endAt:'2026-11-11 23:59',rule:'活动价 ≤ 近 30 天最低价 9 折；活动库存 ≥ 20；每人限购 1–5 件'},
   {id:'CP2013',name:'11.11 大促 · 马来站',kind:'自主提报',site:'MY',signStart:'2026-10-28 10:00',signEnd:'2026-11-06 23:00',startAt:'2026-11-08 00:00',endAt:'2026-11-11 23:59',rule:'活动价 ≤ 近 30 天最低价 9 折；活动库存 ≥ 20；每人限购 1–5 件'},
   {id:'CP2014',name:'双十二 · 新加坡站',kind:'自主提报',site:'SG',signStart:'2026-12-01 00:00',signEnd:'2026-12-09 18:00',startAt:'2026-12-10 00:00',endAt:'2026-12-14 23:59',rule:'活动价 ≤ 近 30 天最低价 9 折；活动库存 ≥ 20；每人限购 1–5 件'},
   {id:'CP2015',name:'双十二 · 马来站',kind:'自主提报',site:'MY',signStart:'2026-12-01 00:00',signEnd:'2026-12-09 18:00',startAt:'2026-12-10 00:00',endAt:'2026-12-14 23:59',rule:'活动价 ≤ 近 30 天最低价 9 折；活动库存 ≥ 20；每人限购 1–5 件'},
   {id:'CP2016',name:'年末清仓 · 全站点',kind:'自主提报',site:'全站点',signStart:'2026-12-05 09:00',signEnd:'2026-12-13 18:00',startAt:'2026-12-15 00:00',endAt:'2026-12-16 23:59',rule:'活动价 ≤ 近 30 天最低价 9 折；活动库存 ≥ 20；每人限购 1–5 件'},
   {id:'CP2017',name:'圣诞节大促 · 全站点',kind:'自主提报',site:'全站点',signStart:'2026-12-16 09:00',signEnd:'2026-12-21 18:00',startAt:'2026-12-24 00:00',endAt:'2026-12-26 23:59',rule:'活动价 ≤ 近 30 天最低价 9 折；活动库存 ≥ 20；每人限购 1–5 件'},
   {id:'CP2018',name:'圣诞秒杀确认 · 泰国站',kind:'商品确认',site:'TH',signStart:'2026-12-17 09:00',signEnd:'2026-12-22 12:00',startAt:'2026-12-24 12:00',endAt:'2026-12-24 18:00',rule:'活动价 ≤ 近 30 天最低价 9 折；活动库存 ≥ 20；每人限购 1–5 件',offers:[{shopIdx:2,itemId:8803002,confirmPrice:209,confirmStock:60,confirmLimit:3}]},
   {id:'CP2019',name:'元旦跨年 · 马来站',kind:'自主提报',site:'MY',signStart:'2026-12-17 09:00',signEnd:'2026-12-28 18:00',startAt:'2026-12-30 00:00',endAt:'2027-01-02 23:59',rule:'活动价 ≤ 近 30 天最低价 9 折；活动库存 ≥ 20；每人限购 1–5 件'},
   {id:'CP2020',name:'元旦跨年 · 泰国站 商品议价',kind:'商品议价',site:'TH',signStart:'2026-12-16 09:00',signEnd:'2026-12-26 18:00',startAt:'2026-12-30 00:00',endAt:'2027-01-02 23:59',rule:'平台已给出建议价与建议库存；卖家报价 ≤ 建议价更易通过',offers:[{shopIdx:2,itemId:8803001,suggestPrice:229,suggestStock:80,suggestLimit:5},{shopIdx:2,itemId:8803002,suggestPrice:199,suggestStock:120,suggestLimit:5}]},
  ],
  registrations:[
   {id:'RG2100',campaignId:'CP2005',shopIdx:0,itemId:8801002,price:25.9,stock:60,purchaseLimit:3,status:'已通过',submittedAt:'2026-12-03 11:20',note:'审核通过，已参加活动',effect:{exposure:12800,clicks:640,orders:48,units:52,gmv:1346.8}},
   {id:'RG2101',campaignId:'CP2002',shopIdx:1,itemId:8802001,price:1090,stock:100,purchaseLimit:2,status:'已通过',submittedAt:'2026-12-14 10:05',note:'审核通过，待活动开始'},
   {id:'RG2102',campaignId:'CP2003',shopIdx:2,itemId:8803001,price:229,stock:80,purchaseLimit:5,status:'已报价',submittedAt:'2026-12-16 09:40',note:'已按建议价 ฿229 报价，等待平台审核'},
   {id:'RG2103',campaignId:'CP2004',shopIdx:2,itemId:8803002,price:209,stock:60,purchaseLimit:3,status:'待确认',submittedAt:'2026-12-15 14:00',note:'已入选，请在 12-18 12:00 前确认参加'},
   {id:'RG2104',campaignId:'CP2006',shopIdx:3,itemId:8806001,price:19.5,stock:30,purchaseLimit:2,status:'待审核',submittedAt:'2026-12-16 16:30',note:'已提交，等待平台审核'},
   {id:'RG2105',campaignId:'CP2001',shopIdx:4,itemId:8805001,price:46,stock:50,purchaseLimit:3,status:'需改价',submittedAt:'2026-12-15 11:00',note:'活动价需 ≤ RM44.08（原价 RM48.98 的 9 折）；请修改后重新提交'},
   {id:'RG2106',campaignId:'CP2008',shopIdx:2,itemId:8803002,price:209,stock:80,purchaseLimit:3,status:'已通过',submittedAt:'2026-11-29 15:10',note:'审核通过，活动已结束',effect:{exposure:8600,clicks:430,orders:36,units:41,gmv:8569}},
   {id:'RG2107',campaignId:'CP2001',shopIdx:6,itemId:8807001,price:83.61,stock:44,purchaseLimit:2,status:'待审核',submittedAt:'2026-12-16 10:20',note:'已提交，等待平台审核'},
   {id:'RG2108',campaignId:'CP2003',shopIdx:7,itemId:8808001,price:540,stock:52,purchaseLimit:3,status:'需改价',submittedAt:'2026-12-16 14:05',note:'活动价需 ≤ ฿531.00（原价 ฿590 的 9 折）；请修改后重新提交'},
   {id:'RG2109',campaignId:'CP2009',shopIdx:0,itemId:8801001,price:89.9,stock:30,purchaseLimit:5,status:'已通过',submittedAt:'2026-11-06 15:59',note:'审核通过，活动已结束',effect:{exposure:8502,clicks:328,orders:16,units:16,gmv:1438.4}},
   {id:'RG2110',campaignId:'CP2009',shopIdx:0,itemId:8801002,price:25.9,stock:50,purchaseLimit:2,status:'已通过',submittedAt:'2026-11-13 10:23',note:'审核通过，活动已结束',effect:{exposure:37277,clicks:1554,orders:103,units:107,gmv:2771.3}},
   {id:'RG2111',campaignId:'CP2009',shopIdx:4,itemId:8805001,price:46,stock:40,purchaseLimit:5,status:'已通过',submittedAt:'2026-11-12 10:51',note:'审核通过，活动已结束',effect:{exposure:30644,clicks:1333,orders:70,units:71,gmv:3266}},
   {id:'RG2112',campaignId:'CP2009',shopIdx:6,itemId:8807001,price:83.61,stock:40,purchaseLimit:2,status:'已通过',submittedAt:'2026-11-06 18:42',note:'审核通过，活动已结束',effect:{exposure:11577,clicks:540,orders:22,units:25,gmv:2090.25}},
   {id:'RG2113',campaignId:'CP2010',shopIdx:1,itemId:8802001,price:1090,stock:100,purchaseLimit:5,status:'已通过',submittedAt:'2026-11-04 17:34',note:'审核通过，活动已结束',effect:{exposure:10389,clicks:522,orders:44,units:47,gmv:51230}},
   {id:'RG2114',campaignId:'CP2011',shopIdx:3,itemId:8806001,price:19.5,stock:30,purchaseLimit:3,status:'已通过',submittedAt:'2026-11-02 20:42',note:'审核通过，活动已结束',effect:{exposure:41871,clicks:1960,orders:161,units:165,gmv:3217.5}},
   {id:'RG2115',campaignId:'CP2012',shopIdx:2,itemId:8803001,price:229,stock:100,purchaseLimit:3,status:'已通过',submittedAt:'2026-11-12 17:03',note:'审核通过，活动已结束',effect:{exposure:33011,clicks:1390,orders:85,units:91,gmv:20839}},
   {id:'RG2116',campaignId:'CP2012',shopIdx:2,itemId:8803002,price:209,stock:80,purchaseLimit:5,status:'已通过',submittedAt:'2026-11-01 16:12',note:'审核通过，活动已结束',effect:{exposure:31506,clicks:1623,orders:107,units:112,gmv:23408}},
   {id:'RG2117',campaignId:'CP2012',shopIdx:7,itemId:8808001,price:540,stock:80,purchaseLimit:3,status:'已通过',submittedAt:'2026-11-12 16:23',note:'审核通过，活动已结束',effect:{exposure:37631,clicks:1374,orders:58,units:61,gmv:32940}},
   {id:'RG2118',campaignId:'CP2012',shopIdx:7,itemId:8808002,price:129,stock:50,purchaseLimit:5,status:'已通过',submittedAt:'2026-11-11 10:06',note:'审核通过，活动已结束',effect:{exposure:41166,clicks:2166,orders:107,units:111,gmv:14319}},
   {id:'RG2119',campaignId:'CP2013',shopIdx:0,itemId:8801001,price:89.9,stock:30,purchaseLimit:2,status:'已通过',submittedAt:'2026-11-10 11:01',note:'审核通过，活动已结束',effect:{exposure:7993,clicks:442,orders:38,units:43,gmv:3865.7}},
   {id:'RG2120',campaignId:'CP2013',shopIdx:4,itemId:8805001,price:46,stock:80,purchaseLimit:3,status:'已通过',submittedAt:'2026-11-14 15:17',note:'审核通过，活动已结束',effect:{exposure:30935,clicks:1095,orders:92,units:96,gmv:4416}},
   {id:'RG2121',campaignId:'CP2013',shopIdx:6,itemId:8807002,price:59.9,stock:50,purchaseLimit:3,status:'已通过',submittedAt:'2026-11-12 13:07',note:'审核通过，活动已结束',effect:{exposure:37077,clicks:1592,orders:128,units:131,gmv:7846.9}},
   {id:'RG2122',campaignId:'CP2014',shopIdx:3,itemId:8806001,price:19.5,stock:50,purchaseLimit:3,status:'已通过',submittedAt:'2026-12-10 13:56',note:'审核通过，活动已结束',effect:{exposure:16522,clicks:723,orders:62,units:62,gmv:1209.0}},
   {id:'RG2123',campaignId:'CP2015',shopIdx:0,itemId:8801002,price:25.9,stock:80,purchaseLimit:2,status:'已通过',submittedAt:'2026-12-09 13:11',note:'审核通过，活动已结束',effect:{exposure:13031,clicks:639,orders:52,units:57,gmv:1476.3}},
   {id:'RG2124',campaignId:'CP2015',shopIdx:6,itemId:8807001,price:83.61,stock:30,purchaseLimit:2,status:'已通过',submittedAt:'2026-12-07 13:35',note:'审核通过，活动已结束',effect:{exposure:11094,clicks:512,orders:27,units:32,gmv:2675.52}},
   {id:'RG2125',campaignId:'CP2016',shopIdx:0,itemId:8801001,price:89.9,stock:100,purchaseLimit:5,status:'已通过',submittedAt:'2026-12-03 09:20',note:'审核通过，活动已结束',effect:{exposure:31007,clicks:1599,orders:98,units:101,gmv:9079.9}},
   {id:'RG2126',campaignId:'CP2016',shopIdx:1,itemId:8802001,price:1090,stock:40,purchaseLimit:5,status:'已通过',submittedAt:'2026-12-12 15:21',note:'审核通过，活动已结束',effect:{exposure:26400,clicks:1046,orders:63,units:63,gmv:68670}},
   {id:'RG2127',campaignId:'CP2016',shopIdx:2,itemId:8803002,price:209,stock:80,purchaseLimit:2,status:'已通过',submittedAt:'2026-12-09 11:15',note:'审核通过，活动已结束',effect:{exposure:6703,clicks:287,orders:13,units:17,gmv:3553}},
   {id:'RG2128',campaignId:'CP2016',shopIdx:3,itemId:8806001,price:19.5,stock:50,purchaseLimit:2,status:'已通过',submittedAt:'2026-12-12 16:33',note:'审核通过，活动已结束',effect:{exposure:19529,clicks:699,orders:43,units:46,gmv:897.0}},
   {id:'RG2129',campaignId:'CP2016',shopIdx:4,itemId:8805001,price:46,stock:80,purchaseLimit:5,status:'已通过',submittedAt:'2026-12-11 17:07',note:'审核通过，活动已结束',effect:{exposure:8395,clicks:386,orders:34,units:35,gmv:1610}},
   {id:'RG2130',campaignId:'CP2016',shopIdx:7,itemId:8808001,price:540,stock:50,purchaseLimit:3,status:'已通过',submittedAt:'2026-12-14 17:15',note:'审核通过，活动已结束',effect:{exposure:31089,clicks:1076,orders:59,units:60,gmv:32400}},
   {id:'RG2131',campaignId:'CP2017',shopIdx:0,itemId:8801001,price:89.9,stock:60,purchaseLimit:5,status:'已通过',submittedAt:'2026-12-15 16:17',note:'审核通过，待活动开始',strategyId:'ST3001'},
   {id:'RG2132',campaignId:'CP2017',shopIdx:2,itemId:8803001,price:229,stock:60,purchaseLimit:2,status:'已通过',submittedAt:'2026-12-16 16:21',note:'审核通过，待活动开始',strategyId:'ST3001'},
   {id:'RG2133',campaignId:'CP2017',shopIdx:6,itemId:8807001,price:83.61,stock:60,purchaseLimit:3,status:'已通过',submittedAt:'2026-12-15 12:43',note:'审核通过，待活动开始',strategyId:'ST3001'},
   {id:'RG2134',campaignId:'CP2017',shopIdx:3,itemId:8806001,price:19.5,stock:50,purchaseLimit:2,status:'待审核',submittedAt:'2026-12-15 09:49',note:'已提交，等待平台审核'},
   {id:'RG2135',campaignId:'CP2017',shopIdx:4,itemId:8805001,price:46,stock:50,purchaseLimit:5,status:'已撤回',submittedAt:'2026-12-16 14:49',note:'卖家主动撤回报名'},
   {id:'RG2136',campaignId:'CP2017',shopIdx:1,itemId:8802001,price:1090,stock:30,purchaseLimit:3,status:'已放弃',submittedAt:'2026-12-16 18:53',note:'超时未确认，视为放弃'},
   {id:'RG2137',campaignId:'CP2017',shopIdx:7,itemId:8808001,price:540,stock:40,purchaseLimit:5,status:'已拒绝',submittedAt:'2026-12-16 17:34',note:'活动价高于平台要求，审核未通过'},
   {id:'RG2138',campaignId:'CP2017',shopIdx:0,itemId:8801002,price:25.9,stock:50,purchaseLimit:2,status:'待审核',submittedAt:'2026-12-17 12:38',note:'已提交，等待平台审核'},
   {id:'RG2139',campaignId:'CP2019',shopIdx:4,itemId:8805001,price:46,stock:40,purchaseLimit:3,status:'已通过',submittedAt:'2026-12-17 17:34',note:'审核通过，待活动开始'},
   {id:'RG2140',campaignId:'CP2019',shopIdx:0,itemId:8801002,price:25.9,stock:60,purchaseLimit:2,status:'已通过',submittedAt:'2026-12-16 12:23',note:'审核通过，待活动开始'},
   {id:'RG2141',campaignId:'CP2019',shopIdx:6,itemId:8807002,price:59.9,stock:80,purchaseLimit:5,status:'待审核',submittedAt:'2026-12-17 15:08',note:'已提交，等待平台审核'},
   {id:'RG2142',campaignId:'CP2019',shopIdx:0,itemId:8801001,price:89.9,stock:60,purchaseLimit:2,status:'需改价',submittedAt:'2026-12-16 15:11',note:'活动价需 ≤ RM80.91（原价 RM89.90 的 9 折）；请修改后重新提交'},
   {id:'RG2143',campaignId:'CP2019',shopIdx:6,itemId:8807001,price:83.61,stock:30,purchaseLimit:2,status:'已撤回',submittedAt:'2026-12-15 09:42',note:'卖家主动撤回报名'},
   {id:'RG2144',campaignId:'CP2020',shopIdx:2,itemId:8803001,price:229,stock:40,purchaseLimit:2,status:'已报价',submittedAt:'2026-12-17 17:31',note:'已按建议价 ฿229 报价，等待平台审核'},
   {id:'RG2145',campaignId:'CP2020',shopIdx:2,itemId:8803002,price:209,stock:80,purchaseLimit:3,status:'已拒绝',submittedAt:'2026-12-17 09:16',note:'报价超出平台预算，未通过'},
   {id:'RG2146',campaignId:'CP2020',shopIdx:7,itemId:8808001,price:540,stock:40,purchaseLimit:5,status:'待审核',submittedAt:'2026-12-16 12:32',note:'已提交，等待平台议价'},
   {id:'RG2147',campaignId:'CP2020',shopIdx:7,itemId:8808002,price:129,stock:60,purchaseLimit:5,status:'已报价',submittedAt:'2026-12-16 12:10',note:'已报价 ฿129，等待平台审核'},
   {id:'RG2148',campaignId:'CP2018',shopIdx:2,itemId:8803002,price:209,stock:60,purchaseLimit:2,status:'已确认',submittedAt:'2026-12-17 11:22',note:'已确认参加秒杀活动'},
   {id:'RG2149',campaignId:'CP2001',shopIdx:9,itemId:8811001,price:29.5,stock:30,purchaseLimit:2,status:'待审核',submittedAt:'2026-12-16 15:20',note:'已提交，等待平台审核'},
   {id:'RG2150',campaignId:'CP2002',shopIdx:10,itemId:8812001,price:379,stock:25,purchaseLimit:2,status:'待审核',submittedAt:'2026-12-16 15:40',note:'已提交，等待平台审核'},
   // 2026-12-21：补齐越南本土店（5 号店）平台活动报名样本
   {id:'RG2151',campaignId:'CP2016',shopIdx:5,itemId:8809001,price:270000,stock:20,purchaseLimit:2,status:'已通过',submittedAt:'2026-12-06 10:30',note:'审核通过，活动已结束',effect:{exposure:9800,clicks:460,orders:39,units:41,gmv:11070000}},
   {id:'RG2152',campaignId:'CP2017',shopIdx:5,itemId:8809004,price:256500,stock:30,purchaseLimit:2,status:'待审核',submittedAt:'2026-12-16 16:10',note:'已提交，等待平台审核'},
   {id:'RG2153',campaignId:'CP2017',shopIdx:5,itemId:8809001,price:290000,stock:20,purchaseLimit:2,status:'需改价',submittedAt:'2026-12-16 16:20',note:'活动价需 ≤ ₫270,900（原价 ₫301,000 的 9 折）；请修改后重新提交'},
   {id:'RG2154',campaignId:'CP2005',shopIdx:5,itemId:8809003,price:145000,stock:15,purchaseLimit:3,status:'已通过',submittedAt:'2026-12-04 09:40',note:'审核通过，活动已结束',effect:{exposure:7200,clicks:310,orders:22,units:24,gmv:3480000}}
  ],
  // 批量活动策略：固定活动集合 + 价格底线 / 库存规则 + 轮询（CNSC 卖家中心本地模拟，无公开 Open API）
  strategies:[
   {id:'ST3001',name:'圣诞节 + 元旦 · 马来店铺底价策略',status:'运行中',campScope:'pick',campaignIds:['CP2017','CP2019'],shopIdxs:[0,4],minDiscount:7,minMargin:10,pricingTplId:'TPL6',stockRatio:40,stockCap:80,purchaseLimit:3,interval:30,createdAt:'2026-12-16 10:00',lastRunAt:'2026-12-17 14:30',
    rounds:[
     {at:'2026-12-17 14:30',campaigns:2,scanned:6,submitted:0,skipped:6,skips:[{campaignId:'CP2017',shopIdx:0,itemId:8801001,reason:'已报名（已通过）'},{campaignId:'CP2017',shopIdx:0,itemId:8801002,reason:'已报名（待审核）'},{campaignId:'CP2017',shopIdx:4,itemId:8805001,reason:'已报名（已撤回）'},{campaignId:'CP2019',shopIdx:0,itemId:8801001,reason:'已报名（需改价）'},{campaignId:'CP2019',shopIdx:0,itemId:8801002,reason:'已报名（已通过）'},{campaignId:'CP2019',shopIdx:4,itemId:8805001,reason:'已报名（已通过）'}]},
     {at:'2026-12-16 10:00',campaigns:2,scanned:6,submitted:4,skipped:2,skips:[{campaignId:'CP2017',shopIdx:0,itemId:8801001,reason:'已报名（已通过）'},{campaignId:'CP2017',shopIdx:4,itemId:8805001,reason:'已报名（已撤回）'}]}
    ]},
   {id:'ST3002',name:'泰国站秒杀确认 · 高底线保护',status:'已暂停',campScope:'pick',campaignIds:['CP2018','CP2020'],shopIdxs:[2,7],minDiscount:9.5,minMargin:15,pricingTplId:'TPL6',stockRatio:50,stockCap:60,purchaseLimit:2,interval:60,createdAt:'2026-12-16 16:20',lastRunAt:'2026-12-17 11:00',
    rounds:[
     {at:'2026-12-17 11:00',campaigns:2,scanned:3,submitted:0,skipped:3,skips:[{campaignId:'CP2018',shopIdx:2,itemId:8803002,reason:'已报名（已确认）'},{campaignId:'CP2020',shopIdx:2,itemId:8803001,reason:'底线冲突：平台价 ฿229 低于策略底价 ฿274.55'},{campaignId:'CP2020',shopIdx:7,itemId:8808001,reason:'商品不在该活动定向范围内'}]}
    ]},
   {id:'ST3003',name:'全量活动 · 东南亚通用底价兜底',status:'运行中',campScope:'all',campaignIds:[],shopIdxs:[0,1,2,4],minDiscount:6.5,minMargin:12,pricingTplId:'TPL6',stockRatio:30,stockCap:60,purchaseLimit:2,interval:60,createdAt:'2026-12-17 09:10',lastRunAt:'2026-12-17 14:00',
    rounds:[
     {at:'2026-12-17 14:00',campaigns:8,scanned:36,submitted:1,skipped:35,skips:[{campaignId:'CP2019',shopIdx:0,itemId:8801001,reason:'已报名（需改价）'},{campaignId:'CP2017',shopIdx:4,itemId:8805001,reason:'已报名（已撤回）'},{campaignId:'CP2016',shopIdx:1,itemId:8802001,reason:'活动不在报名期（已结束）'}]},
     {at:'2026-12-17 13:00',campaigns:8,scanned:36,submitted:2,skipped:34,skips:[{campaignId:'CP2019',shopIdx:0,itemId:8801001,reason:'已报名（需改价）'}]}
    ]},
   {id:'ST3004',name:'菲律宾 + 越南 · 全活动自动报名',status:'运行中',campScope:'all',campaignIds:[],shopIdxs:[1,5,6],minDiscount:7.5,minMargin:18,pricingTplId:'TPL6',stockRatio:35,stockCap:50,purchaseLimit:3,interval:30,createdAt:'2026-12-17 10:05',lastRunAt:'2026-12-17 14:30',
    rounds:[
     {at:'2026-12-17 14:30',campaigns:9,scanned:18,submitted:2,skipped:16,skips:[{campaignId:'CP2012',shopIdx:1,itemId:8802001,reason:'已报名（待审核）'},{campaignId:'CP2018',shopIdx:5,itemId:8809001,reason:'底线冲突：平台价 ฿209 低于最终底价 ฿301.89'},{campaignId:'CP2014',shopIdx:6,itemId:8807001,reason:'库存不足：可给 0 < 平台要求 5'}]},
     {at:'2026-12-17 14:00',campaigns:9,scanned:18,submitted:1,skipped:17,skips:[{campaignId:'CP2012',shopIdx:1,itemId:8802001,reason:'已报名（待审核）'}]}
    ]},
   {id:'ST3005',name:'新加坡站点 · 全店保毛利',status:'已暂停',campScope:'all',campaignIds:[],shopIdxs:[3],minDiscount:8.5,minMargin:22,stockRatio:25,stockCap:40,purchaseLimit:2,interval:60,createdAt:'2026-12-17 10:40',lastRunAt:'2026-12-17 12:00',
    rounds:[
     {at:'2026-12-17 12:00',campaigns:7,scanned:21,submitted:0,skipped:21,skips:[{campaignId:'CP2011',shopIdx:3,itemId:8806001,reason:'已报名（已通过）'},{campaignId:'CP2017',shopIdx:3,itemId:8806001,reason:'底线冲突：平台上限 S$32.91 < 最终底价 S$35.90'},{campaignId:'CP2020',shopIdx:3,itemId:8806001,reason:'商品不在该活动定向范围内'}]}
    ]},
   {id:'ST3006',name:'马来双店 · 秒杀确认专用',status:'已暂停',campScope:'pick',campaignIds:['CP2018','CP2019'],shopIdxs:[0,4,6],minDiscount:9,minMargin:14,stockRatio:45,stockCap:70,purchaseLimit:3,interval:30,createdAt:'2026-12-17 11:00',lastRunAt:'2026-12-17 11:30',
    rounds:[
     {at:'2026-12-17 11:30',campaigns:2,scanned:4,submitted:0,skipped:4,skips:[{campaignId:'CP2018',shopIdx:0,itemId:8801001,reason:'已报名（待审核）'},{campaignId:'CP2019',shopIdx:4,itemId:8805001,reason:'已报名（已通过）'}]}
    ]},
   {id:'ST3007',name:'全店铺 · 年末冲量激进版',status:'运行中',campScope:'all',campaignIds:[],shopIdxs:[0,1,2,3,4,5,6,7],minDiscount:6,minMargin:8,pricingTplId:'TPL6',stockRatio:60,stockCap:120,purchaseLimit:5,interval:180,createdAt:'2026-12-17 11:15',lastRunAt:'2026-12-17 13:00',
    rounds:[
     {at:'2026-12-17 13:00',campaigns:10,scanned:50,submitted:3,skipped:47,skips:[{campaignId:'CP2017',shopIdx:0,itemId:8801001,reason:'已报名（已通过）'},{campaignId:'CP2019',shopIdx:2,itemId:8803001,reason:'已报名（需改价）'},{campaignId:'CP2020',shopIdx:2,itemId:8803001,reason:'底线冲突：平台价 ฿229 低于最终底价 ฿305.33'}]}
    ]},
   {id:'ST3008',name:'大促返场 · 议价自动报价',status:'运行中',campScope:'pick',campaignIds:['CP2020'],shopIdxs:[2,7],minDiscount:9.2,minMargin:20,pricingTplId:'TPL7',stockRatio:40,stockCap:60,purchaseLimit:2,interval:30,createdAt:'2026-12-17 11:50',lastRunAt:'2026-12-17 14:30',
    rounds:[
     {at:'2026-12-17 14:30',campaigns:1,scanned:2,submitted:0,skipped:2,skips:[{campaignId:'CP2020',shopIdx:2,itemId:8803001,reason:'底线冲突：平台价 ฿229 低于最终底价 ฿274.55'},{campaignId:'CP2020',shopIdx:7,itemId:8808001,reason:'商品不在该活动定向范围内'}]}
    ]},
   {id:'ST3009',name:'越南 + 泰国 · 全量活动测试策略',status:'已暂停',campScope:'all',campaignIds:[],shopIdxs:[5,7],minDiscount:7,minMargin:10,stockRatio:30,stockCap:50,purchaseLimit:2,interval:60,createdAt:'2026-12-17 12:10',lastRunAt:'',
    rounds:[]},
   {id:'ST3010',name:'全站点 · 低毛利清仓活动',status:'已暂停',campScope:'all',campaignIds:[],shopIdxs:[1,3,5],minDiscount:5,minMargin:5,stockRatio:80,stockCap:150,purchaseLimit:5,interval:180,createdAt:'2026-12-17 13:20',lastRunAt:'2026-12-17 13:25',
    rounds:[
     {at:'2026-12-17 13:25',campaigns:8,scanned:24,submitted:0,skipped:24,skips:[{campaignId:'CP2018',shopIdx:5,itemId:8809001,reason:'库存不足：可给 24 < 平台要求 30'}]}
    ]},
   {id:'ST3011',name:'指定 SKU · 耳机清仓秒杀',status:'已完成',campScope:'pick',campaignIds:['CP2018'],shopIdxs:[0,1],itemIds:[8801001,8802001],minDiscount:8,minMargin:10,pricingTplId:'TPL6',stockRatio:50,stockCap:60,purchaseLimit:2,interval:30,createdAt:'2026-12-15 09:30',lastRunAt:'2026-12-16 18:00',
    rounds:[
     {at:'2026-12-16 18:00',campaigns:1,scanned:2,submitted:0,skipped:2,skips:[{campaignId:'CP2018',shopIdx:0,itemId:8801001,reason:'已报名（已通过）'},{campaignId:'CP2018',shopIdx:1,itemId:8802001,reason:'活动不在报名期（已结束）'}]},
     {at:'2026-12-16 17:30',campaigns:1,scanned:2,submitted:2,skipped:0,skips:[]}
    ]},
   {id:'ST3012',name:'指定 SKU · 键盘 + 台灯议价',status:'已完成',campScope:'pick',campaignIds:['CP2020'],shopIdxs:[4,2],itemIds:[8805001,8803001],minDiscount:9,minMargin:12,pricingTplId:'TPL6',stockRatio:40,stockCap:50,purchaseLimit:2,interval:60,createdAt:'2026-12-15 14:10',lastRunAt:'2026-12-16 20:00',
    rounds:[
     {at:'2026-12-16 20:00',campaigns:1,scanned:2,submitted:0,skipped:2,skips:[{campaignId:'CP2020',shopIdx:2,itemId:8803001,reason:'已报名（已报价）'},{campaignId:'CP2020',shopIdx:4,itemId:8805001,reason:'平台价 RM24.90 低于最终底价 RM27.16'}]},
     {at:'2026-12-16 19:00',campaigns:1,scanned:2,submitted:1,skipped:1,skips:[{campaignId:'CP2020',shopIdx:4,itemId:8805001,reason:'平台价 RM24.90 低于最终底价 RM27.16'}]}
    ]},
   {id:'ST3013',name:'指定 SKU · 马来三店爆款组合报名',status:'运行中',campScope:'all',campaignIds:[],shopIdxs:[0,1,6],itemIds:[8801001,8802001,8807001],minDiscount:7.2,minMargin:12,pricingTplId:'TPL6',stockRatio:35,stockCap:70,purchaseLimit:3,interval:45,createdAt:'2026-12-17 12:40',lastRunAt:'2026-12-17 14:45',
    rounds:[
     {at:'2026-12-17 14:45',campaigns:9,scanned:9,submitted:1,skipped:8,skips:[{campaignId:'CP2017',shopIdx:0,itemId:8801001,reason:'已报名（已通过）'},{campaignId:'CP2019',shopIdx:0,itemId:8801001,reason:'已报名（需改价）'},{campaignId:'CP2018',shopIdx:1,itemId:8802001,reason:'底线冲突：平台价 ฿169 低于最终底价 ฿178.42'}]},
     {at:'2026-12-17 14:00',campaigns:9,scanned:9,submitted:0,skipped:9,skips:[{campaignId:'CP2017',shopIdx:0,itemId:8801001,reason:'已报名（已通过）'}]}
    ]},
   {id:'ST3014',name:'指定 SKU · 新加坡耳机秒杀确认',status:'已暂停',campScope:'pick',campaignIds:['CP2018'],shopIdxs:[3],itemIds:[8806004,8806005],minDiscount:8.5,minMargin:10,pricingTplId:'TPL7',stockRatio:50,stockCap:40,purchaseLimit:2,interval:60,createdAt:'2026-12-17 15:10',lastRunAt:'',
    rounds:[]}
  ],
  // 全球商品折扣（merchant 级 · CNSC 卖家中心本地模拟；Open Platform 公开接口口径待核对，不调用真实接口）
  globalDiscounts:[
   {id:'GD5001',owner:'蓝鲸跨境',merchantId:'M1001',name:'年终大促 · 全球商品 85 折',startAt:'2026-12-15 00:00',endAt:'2026-12-31 23:59',discountPercentage:15,items:['G1001','G1002','G1004'],createdAt:'2026-12-14 18:00',ended:false},
   {id:'GD5002',owner:'木棉贸易',merchantId:'M1002',name:'暖冬家居 · 全球商品 9 折',startAt:'2026-12-18 00:00',endAt:'2026-12-28 23:59',discountPercentage:10,items:['G1003','G1005','G1006'],createdAt:'2026-12-16 11:20',ended:false},
   {id:'GD5003',owner:'蓝鲸跨境',merchantId:'M1001',name:'双旦预热 · 全球商品 9 折',startAt:'2026-12-20 00:00',endAt:'2026-12-30 23:59',discountPercentage:10,items:['G1007'],createdAt:'2026-12-17 09:00',ended:false}
  ]
 }
}

// ===== 广告投放（本地模拟；对齐 Shopee Open Platform v2.ads.* 与卖家中心 Shopee Ads / Marketing Center Campaigns；基准日 2026-12-16） =====
// 自建广告类型（type）：
// - item_gmv_max   全站推广·商品广告（Item GMV Max）    创建 create_manual_product_ads（bidding_method=auto）
// - shop_gmv_max   全站推广·店铺广告（Shop GMV Max）    创建 create_gms_product_campaign（每店限 1 个）
// - manual_product 手动商品广告（关键词 / 关联位）     创建 create_manual_product_ads（bidding_method=manual，Mall / 白名单）
// - new_product / shop_ads / live_ads / brand_ads / meta_ads / google_ads：仅卖家中心，Open API 暂未开放
// perf 为近 30 天总量（CNY），日序列与周期汇总由 ads.js 按确定性权重拆分；ads.accounts 为店铺级广告账户余额与开关快照。
// 广告策略种子（条件 → 动作）：预置 5 条，覆盖止损暂停 / 低效封顶 / 达标放量 / 余额保护 / 零曝光清理
function seedAdPolicies(){return [
 {id:'AP1001',name:'低 ROAS 止损暂停',status:'运行中',mode:'confirm',shops:'all',types:[],conds:[{k:'roas_tgt_pct',v:80}],act:{type:'pause',v:0},createdAt:'2026-12-14 10:00',createdBy:'u1',lastRun:'2026-12-15 09:30'},
 {id:'AP1002',name:'低效计划预算封顶',status:'运行中',mode:'confirm',shops:'all',types:[],conds:[{k:'roas_lt',v:3.5},{k:'budget_full',v:0}],act:{type:'budget_pct',v:-20},createdAt:'2026-12-14 10:05',createdBy:'u1',lastRun:'2026-12-15 09:30'},
 {id:'AP1003',name:'达标计划放量 +20%',status:'运行中',mode:'confirm',shops:'all',types:[],conds:[{k:'roas_gt',v:4}],act:{type:'budget_pct',v:20},createdAt:'2026-12-14 10:10',createdBy:'u1',lastRun:'2026-12-15 09:30'},
 {id:'AP1004',name:'余额不足保护',status:'运行中',mode:'auto',shops:'all',types:[],conds:[{k:'bal_days',v:2}],act:{type:'pause',v:0},createdAt:'2026-12-14 10:15',createdBy:'u1',lastRun:'2026-12-15 09:30'},
 {id:'AP1005',name:'零曝光计划清理',status:'已停用',mode:'notify',shops:'all',types:[],conds:[{k:'zero_expo',v:0}],act:{type:'close',v:0},createdAt:'2026-12-14 10:20',createdBy:'u1',lastRun:''}
]}
function seedAds(){
 return {
  policies:seedAdPolicies(),
  polSeq:1005,
  polRuns:[
   {id:'PR1002',polId:'AP1004',polName:'余额不足保护',at:'2026-12-15 09:30',mode:'auto',by:'自动',ok:1,skip:8,hitIds:['AD1007'],note:'演示样本：余额可用不足 2 天，自动暂停 1 个'},
   {id:'PR1001',polId:'AP1001',polName:'低 ROAS 止损暂停',at:'2026-12-15 09:30',mode:'confirm',by:'u1',ok:2,skip:8,hitIds:['AD1004','AD1013'],note:'演示样本：试算命中 2 个，确认后暂停'}
  ],
  accounts:[
   {shop:0,opened:true,status:'正常',paid:1280.00,free:200.00,autoTopUp:true,campaignSurge:false,atuSalesRate:0},
   {shop:1,opened:true,status:'余额不足',paid:8.00,free:4.00,autoTopUp:false,campaignSurge:false,atuSalesRate:0},
   {shop:2,opened:true,status:'正常',paid:620.00,free:150.00,autoTopUp:true,campaignSurge:true,atuSalesRate:5},
   {shop:3,opened:true,status:'正常',paid:430.00,free:60.00,autoTopUp:true,campaignSurge:true,atuSalesRate:0},
   {shop:4,opened:true,status:'正常',paid:260.00,free:0.00,autoTopUp:false,campaignSurge:false,atuSalesRate:3},
   {shop:5,opened:true,status:'正常',paid:90.00,free:20.00,autoTopUp:false,campaignSurge:false,atuSalesRate:0},
   {shop:6,opened:true,status:'正常',paid:60.00,free:10.00,autoTopUp:false,campaignSurge:false,atuSalesRate:0},
   {shop:7,opened:true,status:'正常',paid:40.00,free:0.00,autoTopUp:false,campaignSurge:false,atuSalesRate:0},
   {shop:8,opened:false,status:'未开通',paid:0,free:0,autoTopUp:false,campaignSurge:false,atuSalesRate:0},
   {shop:9,opened:true,status:'正常',paid:120.00,free:20.00,autoTopUp:true,campaignSurge:false,atuSalesRate:0},
   {shop:10,opened:true,status:'正常',paid:80.00,free:10.00,autoTopUp:false,campaignSurge:false,atuSalesRate:0}
  ],
  campaigns:[
   {id:'AD1001',shop:0,type:'item_gmv_max',name:'降噪耳机 · 全站推广',status:'投放中',items:[8801001],bidding:'custom_roas',roasTarget:4.5,dailyBudget:180,startAt:'2026-11-20',endAt:'',placements:['all'],learning:false,perf:{impressions:186000,clicks:4650,spend:1860,gmv:8184,orders:62},createdAt:'2026-11-20 10:05',updatedAt:'2026-12-15 09:10',createdBy:'u1',api:'create_manual_product_ads'},
   {id:'AD1002',shop:0,type:'item_gmv_max',name:'蓝牙音箱 · 全站推广',status:'投放中',items:[8801002],bidding:'custom_roas',roasTarget:4.5,dailyBudget:120,startAt:'2026-11-26',endAt:'',placements:['all'],learning:false,perf:{impressions:96000,clicks:2400,spend:960,gmv:3312,orders:38},createdAt:'2026-11-26 09:30',updatedAt:'2026-12-14 16:20',createdBy:'u1',api:'create_manual_product_ads'},
   {id:'AD1003',shop:2,type:'shop_gmv_max',name:'暮光生活馆 · 店铺全站推广',status:'投放中',items:[],productMode:'auto',bidding:'custom_roas',roasTarget:3.8,dailyBudget:150,startAt:'2026-11-25',endAt:'',placements:['all'],learning:false,perf:{impressions:142000,clicks:3550,spend:1420,gmv:5538,orders:71},createdAt:'2026-11-25 11:00',updatedAt:'2026-12-15 10:00',createdBy:'u1',api:'create_gms_product_campaign'},
   {id:'AD1004',shop:3,type:'item_gmv_max',name:'智能手表 · 全站推广',status:'学习期',items:[8806001],bidding:'auto_roas',roasTarget:0,dailyBudget:60,startAt:'2026-12-14',endAt:'',placements:['all'],learning:true,perf:{impressions:42000,clicks:1050,spend:380,gmv:1064,orders:19},createdAt:'2026-12-14 09:20',updatedAt:'2026-12-16 08:30',createdBy:'u2',api:'create_manual_product_ads'},
   {id:'AD1005',shop:1,type:'item_gmv_max',name:'降噪耳机 · 全站推广',status:'已暂停',items:[8802001],bidding:'auto_roas',roasTarget:0,dailyBudget:40,startAt:'2026-12-02',endAt:'',placements:['all'],learning:false,perf:{impressions:9000,clicks:225,spend:66,gmv:132,orders:3},createdAt:'2026-12-02 10:10',updatedAt:'2026-12-15 18:40',createdBy:'u2',api:'create_manual_product_ads',note:'广告余额不足，投放已受限'},
   {id:'AD1006',shop:0,type:'manual_product',name:'降噪耳机 · 手动关键词广告',status:'投放中',items:[8801001],bidding:'manual',roasTarget:0,dailyBudget:60,startAt:'2026-12-01',endAt:'',placements:['search'],enhancedBid:true,keywords:[
     {kw:'wireless earbuds',match:'broad',bid:0.85,suggest:1.0,quality:8,volume:12000,active:true},
     {kw:'noise cancelling headphones',match:'exact',bid:1.30,suggest:1.50,quality:7,volume:5400,active:true},
     {kw:'earphone',match:'broad',bid:0.60,suggest:0.75,quality:6,volume:22000,active:true},
     {kw:'bluetooth headset',match:'broad',bid:0.70,suggest:0.80,quality:7,volume:9800,active:false},
     {kw:'anc earbuds',match:'exact',bid:1.12,suggest:1.25,quality:7,volume:3600,active:true},
     {kw:'in-ear headphones',match:'broad',bid:0.66,suggest:0.72,quality:6,volume:15000,active:true},
     {kw:'sports earbuds',match:'broad',bid:0.72,suggest:0.90,quality:7,volume:8800,active:true}
    ],learning:false,perf:{impressions:52000,clicks:1300,spend:520,gmv:1612,orders:14},createdAt:'2026-12-01 09:00',updatedAt:'2026-12-15 14:00',createdBy:'u1',api:'create_manual_product_ads'},
   {id:'AD1007',shop:0,type:'manual_product',name:'蓝牙音箱 · 关联位广告',status:'已暂停',items:[8801002],bidding:'manual',roasTarget:0,dailyBudget:30,startAt:'2026-12-05',endAt:'',placements:['discovery'],enhancedBid:false,keywords:[],learning:false,perf:{impressions:12000,clicks:300,spend:120,gmv:260,orders:2},createdAt:'2026-12-05 10:30',updatedAt:'2026-12-12 18:00',createdBy:'u1',api:'create_manual_product_ads'},
   {id:'AD1008',shop:2,type:'new_product',name:'台灯新品 · 新商品广告',status:'投放中',items:[8803001],bidding:'auto_roas',dailyBudget:80,startAt:'2026-12-05',endAt:'',learning:true,perf:{impressions:20000,clicks:560,spend:210,gmv:688,orders:8},createdAt:'2026-12-05 09:00',updatedAt:'2026-12-15 09:00',createdBy:'u2'},
   {id:'AD1009',shop:3,type:'shop_ads',name:'岛屿数码店 · 店铺广告',status:'投放中',items:[],bidding:'auto_roas',dailyBudget:50,startAt:'2026-11-28',endAt:'',perf:{impressions:64000,clicks:1200,spend:300,gmv:920,orders:9},createdAt:'2026-11-28 10:00',updatedAt:'2026-12-15 09:00',createdBy:'u2'},
   {id:'AD1010',shop:2,type:'live_ads',name:'台灯直播专场 · 直播广告',status:'已结束',items:[8803001],bidding:'cpm',dailyBudget:75,startAt:'2026-12-10',endAt:'2026-12-12',perf:{impressions:90000,clicks:1800,spend:150,gmv:480,orders:5},createdAt:'2026-12-09 16:00',updatedAt:'2026-12-13 09:00',createdBy:'u3'},
   {id:'AD1011',shop:0,type:'brand_ads',name:'年终品牌展示 · 首页 Banner',status:'已结束',items:[],bidding:'cpm',dailyBudget:0,startAt:'2026-12-01',endAt:'2026-12-07',perf:{impressions:410000,clicks:4100,spend:900,gmv:2450,orders:21},createdAt:'2026-11-20 10:00',updatedAt:'2026-12-08 09:00',createdBy:'u1'},
   {id:'AD1012',shop:1,type:'meta_ads',name:'Meta 站外 · 年终礼遇',status:'投放中',items:[8802001],bidding:'cpm',dailyBudget:45,startAt:'2026-12-08',endAt:'2026-12-31',perf:{impressions:150000,clicks:2100,spend:260,gmv:610,orders:6},createdAt:'2026-12-07 15:00',updatedAt:'2026-12-15 09:00',createdBy:'u2'},
   {id:'AD1013',shop:4,type:'item_gmv_max',name:'折叠键盘 · 全站推广',status:'投放中',items:[8805001],bidding:'auto_roas',roasTarget:0,dailyBudget:50,startAt:'2026-12-03',endAt:'',placements:['all'],learning:false,perf:{impressions:38000,clicks:950,spend:260,gmv:884,orders:11},createdAt:'2026-12-03 10:00',updatedAt:'2026-12-15 09:00',createdBy:'u1',api:'create_manual_product_ads'},
   {id:'AD1014',shop:5,type:'item_gmv_max',name:'通勤背包 · 全站推广',status:'投放中',items:[8809001],bidding:'custom_roas',roasTarget:4.0,dailyBudget:25,startAt:'2026-12-08',endAt:'',placements:['all'],learning:false,perf:{impressions:26000,clicks:520,spend:96,gmv:318,orders:4},createdAt:'2026-12-08 09:20',updatedAt:'2026-12-15 09:20',createdBy:'u2',api:'create_manual_product_ads'},
   // 2026-12-17 场景补齐：新店铺的广告计划（SIP 附属店 · 投放中；3PF 非 PFF 店 · 学习期；待授权店铺 shop 8 广告未开通、不建计划）
   {id:'AD1015',shop:6,type:'item_gmv_max',name:'SIP 附属店 · 降噪耳机全站推广',status:'投放中',items:[8807001],bidding:'custom_roas',roasTarget:4.0,dailyBudget:30,startAt:'2026-12-12',endAt:'',placements:['all'],learning:false,perf:{impressions:21000,clicks:520,spend:82,gmv:254,orders:3},createdAt:'2026-12-12 10:10',updatedAt:'2026-12-15 09:10',createdBy:'u2',api:'create_manual_product_ads'},
   {id:'AD1016',shop:7,type:'item_gmv_max',name:'蓝牙音箱 · 全站推广（本地仓款）',status:'学习期',items:[8808001],bidding:'auto_roas',roasTarget:0,dailyBudget:45,startAt:'2026-12-15',endAt:'',placements:['all'],learning:true,perf:{impressions:12000,clicks:290,spend:54,gmv:136,orders:2},createdAt:'2026-12-15 09:30',updatedAt:'2026-12-15 09:30',createdBy:'u2',api:'create_manual_product_ads'},
   // 2026-12-18 演示数据补齐：9 种广告类型全覆盖（含 google_ads / 品牌 / 直播 / 站外 / 新商品 / 店铺广告），4 种状态 + 8 家店铺各有 2 个及以上计划
   {id:'AD1017',shop:0,type:'manual_product',name:'充电宝 · 手动关键词广告',status:'投放中',items:[8801003],bidding:'manual',roasTarget:0,dailyBudget:45,startAt:'2026-12-06',endAt:'',placements:['search'],enhancedBid:false,keywords:[
     {kw:'power bank',match:'broad',bid:0.62,suggest:0.70,quality:7,volume:18000,active:true},
     {kw:'magnetic power bank',match:'exact',bid:1.05,suggest:1.10,quality:8,volume:4200,active:true},
     {kw:'wireless charger',match:'broad',bid:0.48,suggest:0.60,quality:6,volume:26000,active:true},
     {kw:'portable charger 10000mah',match:'broad',bid:0.58,suggest:0.65,quality:6,volume:3300,active:false},
     {kw:'10000mah power bank',match:'exact',bid:0.92,suggest:0.95,quality:7,volume:5200,active:true},
     {kw:'magsafe battery pack',match:'broad',bid:0.85,suggest:1.00,quality:6,volume:2800,active:true}
    ],learning:false,perf:{impressions:24000,clicks:610,spend:196,gmv:742,orders:9},createdAt:'2026-12-06 11:20',updatedAt:'2026-12-15 09:40',createdBy:'u1',api:'create_manual_product_ads'},
   {id:'AD1018',shop:0,type:'google_ads',name:'Google Shopping · 年终数码专场',status:'投放中',items:[8801003],bidding:'cpm',dailyBudget:60,startAt:'2026-12-10',endAt:'2026-12-31',perf:{impressions:82000,clicks:1230,spend:310,gmv:806,orders:8},createdAt:'2026-12-09 16:30',updatedAt:'2026-12-15 09:00',createdBy:'u1'},
   {id:'AD1019',shop:1,type:'shop_gmv_max',name:'橙光优选店 · 店铺全站推广',status:'已暂停',items:[],productMode:'auto',bidding:'custom_roas',roasTarget:3.5,dailyBudget:60,startAt:'2026-12-04',endAt:'',placements:['all'],learning:false,perf:{impressions:68000,clicks:1520,spend:430,gmv:1180,orders:15},createdAt:'2026-12-04 09:10',updatedAt:'2026-12-14 09:00',createdBy:'u2',api:'create_gms_product_campaign',note:'广告余额不足，投放已受限'},
   {id:'AD1020',shop:10,type:'new_product',name:'木棉优选·菲律宾店 · 柔光阅读台灯新商品广告',status:'学习期',items:[8812001],bidding:'auto_roas',dailyBudget:35,startAt:'2026-12-14',endAt:'',learning:true,perf:{impressions:16000,clicks:360,spend:88,gmv:214,orders:2},createdAt:'2026-12-14 10:25',updatedAt:'2026-12-15 09:20',createdBy:'u2'},
   {id:'AD1021',shop:2,type:'item_gmv_max',name:'纯棉T恤 · 全站推广',status:'投放中',items:[8803002],bidding:'custom_roas',roasTarget:4.5,dailyBudget:70,startAt:'2026-11-28',endAt:'',placements:['all'],learning:false,perf:{impressions:146000,clicks:4300,spend:760,gmv:2300,orders:140},createdAt:'2026-11-28 10:20',updatedAt:'2026-12-15 09:30',createdBy:'u2',api:'create_manual_product_ads'},
   {id:'AD1022',shop:2,type:'google_ads',name:'Google Shopping · 台灯品类词',status:'已结束',items:[8803001],bidding:'cpm',dailyBudget:40,startAt:'2026-11-24',endAt:'2026-12-04',perf:{impressions:54000,clicks:640,spend:120,gmv:236,orders:3},createdAt:'2026-11-23 15:00',updatedAt:'2026-12-05 09:00',createdBy:'u2'},
   {id:'AD1023',shop:2,type:'shop_ads',name:'暮光生活馆 · 店铺广告',status:'已暂停',items:[],bidding:'auto_roas',dailyBudget:45,startAt:'2026-11-30',endAt:'',perf:{impressions:42000,clicks:760,spend:170,gmv:420,orders:4},createdAt:'2026-11-29 11:30',updatedAt:'2026-12-10 10:00',createdBy:'u3',note:'大促前临时暂停，预算让给全站推广'},
   {id:'AD1024',shop:3,type:'item_gmv_max',name:'复古数码相机 · 全站推广',status:'已暂停',items:[8806002],bidding:'auto_roas',roasTarget:0,dailyBudget:55,startAt:'2026-12-01',endAt:'',placements:['all'],learning:false,perf:{impressions:30000,clicks:690,spend:150,gmv:390,orders:4},createdAt:'2026-12-01 09:40',updatedAt:'2026-12-14 17:40',createdBy:'u2',api:'create_manual_product_ads',note:'ROAS 偏低，暂停观察'},
   {id:'AD1025',shop:3,type:'shop_gmv_max',name:'岛屿数码店 · 店铺全站推广',status:'已结束',items:[8806004,8806005,8806006],productMode:'manual',bidding:'custom_roas',roasTarget:4.2,dailyBudget:100,startAt:'2026-11-18',endAt:'2026-12-08',placements:['all'],learning:false,perf:{impressions:120000,clicks:2900,spend:980,gmv:3520,orders:44},createdAt:'2026-11-17 16:00',updatedAt:'2026-12-09 09:00',createdBy:'u2',api:'create_gms_product_campaign'},
   {id:'AD1026',shop:3,type:'live_ads',name:'充电器直播专场 · 直播广告',status:'投放中',items:[8806003],bidding:'cpm',dailyBudget:50,startAt:'2026-12-12',endAt:'',perf:{impressions:36000,clicks:720,spend:110,gmv:286,orders:5},createdAt:'2026-12-11 17:00',updatedAt:'2026-12-15 09:00',createdBy:'u3'},
   {id:'AD1027',shop:3,type:'google_ads',name:'Google Shopping · SG 年终冲刺',status:'投放中',items:[8806007],bidding:'cpm',dailyBudget:30,startAt:'2026-12-08',endAt:'2026-12-31',perf:{impressions:44000,clicks:520,spend:96,gmv:218,orders:2},createdAt:'2026-12-07 14:20',updatedAt:'2026-12-15 09:00',createdBy:'u2'},
   {id:'AD1028',shop:4,type:'shop_gmv_max',name:'蓝鲸配件专营店 · 店铺全站推广',status:'投放中',items:[],productMode:'auto',bidding:'custom_roas',roasTarget:3.6,dailyBudget:90,startAt:'2026-12-01',endAt:'',placements:['all'],learning:false,perf:{impressions:104000,clicks:2480,spend:2600,gmv:8580,orders:96},createdAt:'2026-12-01 10:30',updatedAt:'2026-12-15 10:10',createdBy:'u1',api:'create_gms_product_campaign'},
   {id:'AD1029',shop:4,type:'new_product',name:'折叠键盘新品 · 新商品广告',status:'学习期',items:[8805001],bidding:'auto_roas',dailyBudget:30,startAt:'2026-12-13',endAt:'',learning:true,perf:{impressions:14000,clicks:320,spend:62,gmv:168,orders:2},createdAt:'2026-12-13 10:00',updatedAt:'2026-12-15 09:00',createdBy:'u2'},
   {id:'AD1030',shop:5,type:'item_gmv_max',name:'磁吸充电宝 · 全站推广',status:'已暂停',items:[8809002],bidding:'auto_roas',roasTarget:0,dailyBudget:30,startAt:'2026-12-02',endAt:'',placements:['all'],learning:false,perf:{impressions:18000,clicks:380,spend:70,gmv:168,orders:2},createdAt:'2026-12-02 10:00',updatedAt:'2026-12-13 09:00',createdBy:'u2',api:'create_manual_product_ads',note:'本地仓库存不足，暂停投放'},
   {id:'AD1031',shop:5,type:'shop_gmv_max',name:'木棉家居店 · 店铺全站推广',status:'投放中',items:[8809003,8809004],productMode:'manual',bidding:'custom_roas',roasTarget:3.9,dailyBudget:45,startAt:'2026-12-05',endAt:'',placements:['all'],learning:false,perf:{impressions:46000,clicks:1050,spend:340,gmv:1156,orders:14},createdAt:'2026-12-05 09:30',updatedAt:'2026-12-15 09:00',createdBy:'u2',api:'create_gms_product_campaign'},
   {id:'AD1032',shop:6,type:'new_product',name:'SIP 附属店 · 键盘新品广告',status:'学习期',items:[8807002],bidding:'auto_roas',dailyBudget:20,startAt:'2026-12-14',endAt:'',learning:true,perf:{impressions:8000,clicks:150,spend:22,gmv:48,orders:1},createdAt:'2026-12-14 10:00',updatedAt:'2026-12-15 09:00',createdBy:'u2'},
   {id:'AD1033',shop:7,type:'new_product',name:'澄海家居店 · 手表新品广告',status:'投放中',items:[8808002],bidding:'auto_roas',dailyBudget:25,startAt:'2026-12-11',endAt:'',learning:false,perf:{impressions:20000,clicks:420,spend:66,gmv:158,orders:2},createdAt:'2026-12-11 09:00',updatedAt:'2026-12-15 09:00',createdBy:'u2'},
   // 2026-12-18 木棉贸易新增跨境店（木棉优选·马来店 9 / 菲律宾店 10）的广告计划
   {id:'AD1034',shop:9,type:'item_gmv_max',name:'柔光阅读台灯 · 全站推广（马来）',status:'投放中',items:[8811001],bidding:'custom_roas',roasTarget:4.2,dailyBudget:40,startAt:'2026-12-10',endAt:'',placements:['all'],learning:false,perf:{impressions:32000,clicks:820,spend:128,gmv:512,orders:7},createdAt:'2026-12-10 10:00',updatedAt:'2026-12-15 09:00',createdBy:'u2',api:'create_manual_product_ads'},
   {id:'AD1035',shop:9,type:'manual_product',name:'纯棉T恤 · 手动关键词广告',status:'学习期',items:[8811002],bidding:'manual',roasTarget:0,dailyBudget:20,startAt:'2026-12-15',endAt:'',placements:['search'],enhancedBid:false,keywords:[
     {kw:'cotton t-shirt women',match:'broad',bid:0.35,suggest:0.45,quality:7,volume:9000,active:true},
     {kw:'plain tee',match:'broad',bid:0.28,suggest:0.35,quality:6,volume:14000,active:true},
     {kw:'white t shirt',match:'exact',bid:0.42,suggest:0.50,quality:6,volume:5200,active:true}
    ],learning:true,perf:{impressions:8000,clicks:180,spend:24,gmv:60,orders:2},createdAt:'2026-12-15 11:30',updatedAt:'2026-12-15 11:30',createdBy:'u2',api:'create_manual_product_ads'},
   {id:'AD1036',shop:10,type:'item_gmv_max',name:'纯棉T恤 · 全站推广（菲律宾）',status:'投放中',items:[8812002],bidding:'custom_roas',roasTarget:4.0,dailyBudget:30,startAt:'2026-12-11',endAt:'',placements:['all'],learning:false,perf:{impressions:24000,clicks:600,spend:96,gmv:336,orders:5},createdAt:'2026-12-11 10:00',updatedAt:'2026-12-15 09:00',createdBy:'u2',api:'create_manual_product_ads'}
  ],
  enrollments:[
   {id:'EN1001',actId:'ACT1002',shop:0,status:'进行中',joinedAt:'2026-12-01 10:00',settings:{}},
   {id:'EN1002',actId:'ACT1002',shop:2,status:'进行中',joinedAt:'2026-12-01 11:20',settings:{}},
   {id:'EN1003',actId:'ACT1004',shop:0,status:'已报名',joinedAt:'2026-12-10 09:30',settings:{}},
   {id:'EN1004',actId:'ACT1001',shop:2,status:'已报名',joinedAt:'2026-12-13 15:10',settings:{atuRate:5,budget:150,roasTarget:3.8,keep:true}},
   {id:'EN1005',actId:'ACT1001',shop:4,status:'已报名',joinedAt:'2026-12-14 10:20',settings:{atuRate:3,budget:90,roasTarget:3.6,keep:true}},
   {id:'EN1006',actId:'ACT1002',shop:1,status:'进行中',joinedAt:'2026-12-02 09:40',settings:{}},
   {id:'EN1007',actId:'ACT1002',shop:3,status:'进行中',joinedAt:'2026-12-02 14:05',settings:{}},
   {id:'EN1008',actId:'ACT1004',shop:2,status:'已报名',joinedAt:'2026-12-11 09:15',settings:{}},
   {id:'EN1009',actId:'ACT1005',shop:3,status:'已报名',joinedAt:'2026-12-15 11:00',settings:{}},
   {id:'EN1010',actId:'ACT1005',shop:5,status:'已报名',joinedAt:'2026-12-16 10:30',settings:{}}
  ],
  ledger:[
   {time:'2026-12-16 08:30',shop:9,type:'广告消耗',amount:-4.20,balance:115.80,note:'12/15 广告消耗扣款（按日扣费，付费余额优先）'},
   {time:'2026-12-16 08:30',shop:10,type:'广告消耗',amount:-3.10,balance:76.90,note:'12/15 广告消耗扣款（按日扣费，付费余额优先）'},
   {time:'2026-12-14 09:30',shop:9,type:'充值',amount:120.00,balance:120.00,note:'卖家中心 Ads Wallet 充值（银行转账）'},
   {time:'2026-12-14 09:40',shop:10,type:'充值',amount:80.00,balance:80.00,note:'卖家中心 Ads Wallet 充值（ShopeePay）'},
   {time:'2026-12-16 08:30',shop:7,type:'广告消耗',amount:-3.20,balance:40.00,note:'12/15 广告消耗扣款（按日扣费，付费余额优先）'},
   {time:'2026-12-16 08:30',shop:6,type:'广告消耗',amount:-4.60,balance:70.00,note:'12/15 广告消耗扣款（按日扣费，付费余额优先）'},
   {time:'2026-12-16 08:30',shop:5,type:'广告消耗',amount:-11.20,balance:110.00,note:'12/15 广告消耗扣款（按日扣费，付费余额优先）'},
   {time:'2026-12-16 08:30',shop:4,type:'广告消耗',amount:-23.40,balance:260.00,note:'12/15 广告消耗扣款（按日扣费，付费余额优先）'},
   {time:'2026-12-16 08:30',shop:2,type:'广告消耗',amount:-61.80,balance:770.00,note:'12/15 广告消耗扣款（按日扣费，付费余额优先）'},
   {time:'2026-12-16 08:30',shop:0,type:'广告消耗',amount:-62.40,balance:1480.00,note:'12/15 广告消耗扣款（按日扣费，付费余额优先）'},
   {time:'2026-12-15 08:30',shop:7,type:'广告消耗',amount:-2.60,balance:43.20,note:'12/14 广告消耗扣款（按日扣费，付费余额优先）'},
   {time:'2026-12-15 08:30',shop:6,type:'广告消耗',amount:-4.20,balance:74.60,note:'12/14 广告消耗扣款（按日扣费，付费余额优先）'},
   {time:'2026-12-15 08:30',shop:4,type:'广告消耗',amount:-22.60,balance:283.40,note:'12/14 广告消耗扣款（按日扣费，付费余额优先）'},
   {time:'2026-12-15 08:30',shop:3,type:'广告消耗',amount:-30.20,balance:490.00,note:'12/14 广告消耗扣款（按日扣费，付费余额优先）'},
   {time:'2026-12-15 08:30',shop:2,type:'广告消耗',amount:-58.20,balance:831.80,note:'12/14 广告消耗扣款（按日扣费，付费余额优先）'},
   {time:'2026-12-15 08:30',shop:1,type:'广告消耗',amount:-13.80,balance:12.00,note:'12/14 广告消耗扣款（按日扣费，付费余额优先）'},
   {time:'2026-12-15 08:30',shop:0,type:'广告消耗',amount:-58.60,balance:1542.40,note:'12/14 广告消耗扣款（按日扣费，付费余额优先）'},
   {time:'2026-12-14 10:00',shop:0,type:'ROAS 保障返款',amount:40.00,balance:1601.00,note:'1:1 免费广告金 · AD1002 周返款（180 天有效）'},
   {time:'2026-12-14 09:10',shop:2,type:'任务奖励',amount:80.00,balance:890.00,note:'Shopee Ads Mission 达标奖励'},
   {time:'2026-12-14 09:00',shop:7,type:'充值',amount:40.00,balance:45.80,note:'卖家中心 Ads Wallet 充值（卖家余额）'},
   {time:'2026-12-14 08:30',shop:6,type:'广告消耗',amount:-3.80,balance:78.80,note:'12/13 广告消耗扣款（按日扣费，付费余额优先）'},
   {time:'2026-12-14 08:30',shop:5,type:'广告消耗',amount:-10.60,balance:121.20,note:'12/13 广告消耗扣款（按日扣费，付费余额优先）'},
   {time:'2026-12-14 08:30',shop:3,type:'广告消耗',amount:-29.80,balance:520.20,note:'12/13 广告消耗扣款（按日扣费，付费余额优先）'},
   {time:'2026-12-13 08:30',shop:4,type:'广告消耗',amount:-21.80,balance:306.00,note:'12/12 广告消耗扣款（按日扣费，付费余额优先）'},
   {time:'2026-12-13 08:30',shop:1,type:'广告消耗',amount:-14.60,balance:25.80,note:'12/12 广告消耗扣款（按日扣费，付费余额优先）'},
   {time:'2026-12-13 08:30',shop:0,type:'广告消耗',amount:-55.30,balance:1561.00,note:'12/12 广告消耗扣款（按日扣费，付费余额优先）'},
   {time:'2026-12-12 15:00',shop:0,type:'充值',amount:400.00,balance:1616.30,note:'卖家中心 Ads Wallet 充值（银行转账）'},
   {time:'2026-12-12 10:00',shop:6,type:'充值',amount:80.00,balance:82.60,note:'卖家中心 Ads Wallet 充值（ShopeePay）'},
   {time:'2026-12-12 08:30',shop:3,type:'广告消耗',amount:-27.60,balance:550.00,note:'12/11 广告消耗扣款（按日扣费，付费余额优先）'},
   {time:'2026-12-12 08:30',shop:2,type:'广告消耗',amount:-55.60,balance:810.00,note:'12/11 广告消耗扣款（按日扣费，付费余额优先）'},
   {time:'2026-12-11 11:00',shop:2,type:'赠送广告金',amount:100.00,balance:865.60,note:'大促激励广告金（180 天有效）'},
   {time:'2026-12-11 08:30',shop:5,type:'广告消耗',amount:-9.80,balance:131.80,note:'12/10 广告消耗扣款（按日扣费，付费余额优先）'},
   {time:'2026-12-11 08:30',shop:4,type:'广告消耗',amount:-20.40,balance:327.80,note:'12/10 广告消耗扣款（按日扣费，付费余额优先）'},
   {time:'2026-12-11 08:30',shop:1,type:'广告消耗',amount:-16.20,balance:40.40,note:'12/10 广告消耗扣款（按日扣费，付费余额优先）'},
   {time:'2026-12-11 08:30',shop:0,type:'广告消耗',amount:-52.80,balance:1216.30,note:'12/10 广告消耗扣款（按日扣费，付费余额优先）'},
   {time:'2026-12-10 08:30',shop:3,type:'广告消耗',amount:-28.40,balance:577.60,note:'12/09 广告消耗扣款（按日扣费，付费余额优先）'},
   {time:'2026-12-10 00:05',shop:4,type:'广告金过期',amount:-8.00,balance:348.20,note:'免费广告金到期失效'},
   {time:'2026-12-09 10:00',shop:0,type:'任务奖励',amount:80.00,balance:1269.10,note:'Shopee Ads Mission 达标奖励'},
   {time:'2026-12-09 08:30',shop:4,type:'广告消耗',amount:-19.20,balance:356.20,note:'12/08 广告消耗扣款（按日扣费，付费余额优先）'},
   {time:'2026-12-09 08:30',shop:2,type:'广告消耗',amount:-48.90,balance:765.60,note:'12/08 广告消耗扣款（按日扣费，付费余额优先）'},
   {time:'2026-12-09 08:30',shop:1,type:'广告消耗',amount:-17.80,balance:56.60,note:'12/08 广告消耗扣款（按日扣费，付费余额优先）'},
   {time:'2026-12-08 08:30',shop:5,type:'广告消耗',amount:-10.20,balance:141.60,note:'12/07 广告消耗扣款（按日扣费，付费余额优先）'},
   {time:'2026-12-08 08:30',shop:3,type:'广告消耗',amount:-26.20,balance:606.00,note:'12/07 广告消耗扣款（按日扣费，付费余额优先）'},
   {time:'2026-12-08 00:05',shop:1,type:'广告金过期',amount:-12.00,balance:74.40,note:'免费广告金到期失效'},
   {time:'2026-12-07 08:30',shop:4,type:'广告消耗',amount:-18.60,balance:375.40,note:'12/06 广告消耗扣款（按日扣费，付费余额优先）'},
   {time:'2026-12-07 08:30',shop:2,type:'广告消耗',amount:-44.60,balance:814.50,note:'12/06 广告消耗扣款（按日扣费，付费余额优先）'},
   {time:'2026-12-07 08:30',shop:0,type:'广告消耗',amount:-47.20,balance:1189.10,note:'12/06 广告消耗扣款（按日扣费，付费余额优先）'},
   {time:'2026-12-06 08:30',shop:3,type:'广告消耗',amount:-24.60,balance:632.20,note:'12/05 广告消耗扣款（按日扣费，付费余额优先）'},
   {time:'2026-12-06 08:30',shop:1,type:'广告消耗',amount:-19.20,balance:86.40,note:'12/05 广告消耗扣款（按日扣费，付费余额优先）'},
   {time:'2026-12-05 11:00',shop:2,type:'赠送广告金',amount:100.00,balance:859.10,note:'年终大促激励广告金（180 天有效）'},
   {time:'2026-12-05 09:10',shop:0,type:'赠送广告金',amount:100.00,balance:1236.30,note:'年终大促激励广告金（180 天有效）'},
   {time:'2026-12-05 09:00',shop:4,type:'充值',amount:300.00,balance:394.00,note:'卖家中心 Ads Wallet 充值（银行转账）'},
   {time:'2026-12-05 08:30',shop:5,type:'广告消耗',amount:-9.60,balance:151.80,note:'12/04 广告消耗扣款（按日扣费，付费余额优先）'},
   {time:'2026-12-04 08:30',shop:3,type:'广告消耗',amount:-22.40,balance:656.80,note:'12/03 广告消耗扣款（按日扣费，付费余额优先）'},
   {time:'2026-12-04 08:30',shop:1,type:'广告消耗',amount:-18.40,balance:105.60,note:'12/03 广告消耗扣款（按日扣费，付费余额优先）'},
   {time:'2026-12-03 09:00',shop:5,type:'充值',amount:100.00,balance:161.40,note:'卖家中心 Ads Wallet 充值（ShopeePay）'},
   {time:'2026-12-03 08:30',shop:2,type:'广告消耗',amount:-46.20,balance:759.10,note:'12/02 广告消耗扣款（按日扣费，付费余额优先）'},
   {time:'2026-12-03 08:30',shop:0,type:'广告消耗',amount:-41.50,balance:1136.30,note:'12/02 广告消耗扣款（按日扣费，付费余额优先）'},
   {time:'2026-12-02 10:00',shop:3,type:'充值',amount:300.00,balance:679.20,note:'卖家中心 Ads Wallet 充值（ShopeePay）'},
   {time:'2026-12-02 10:00',shop:1,type:'充值',amount:100.00,balance:124.00,note:'卖家中心 Ads Wallet 充值（卖家余额）'},
   {time:'2026-12-01 09:00',shop:2,type:'充值',amount:500.00,balance:805.30,note:'卖家中心 Ads Wallet 充值（ShopeePay）'},
   {time:'2026-12-01 09:00',shop:0,type:'充值',amount:300.00,balance:1177.80,note:'卖家中心 Ads Wallet 充值（ShopeePay）'},

  ]
 }
}

// —— 财务模块种子：只持久化「已核销记录」与「报表生成任务」，订单级收入 / 拨款单 / 钱包流水由 dayData() 同源派生（见 finance.js） ——
function seedFinance(){return {recon:{},statements:[],seq:{st:1000}}}
// 售后单处理状态样本（已完成且有售后的订单）：覆盖 待处理（默认）/ 争议处理 / 售后记录 三个筛选页
const seedOrderCases=()=>{const st=['售后记录','争议处理','待处理','售后记录','争议处理','待处理'],out={};orders.filter(o=>o.after).forEach((o,k)=>{if(st[k%st.length]!=='待处理')out[o.number]=st[k%st.length]});return out}
// 素材库种子（第 34 轮：选品库 + 产品采集合并为公共工作台「素材库」）：来源分 采集 / AI选品 / 商城选中
const seedMaterials=()=>[
 {pi:1,src:'采集',at:'2026-12-16 09:10',note:'1688 货源页采集 · 三折便携键盘'},
 {pi:3,src:'采集',at:'2026-12-16 09:25',note:'1688 货源页采集 · 城市通勤背包'},
 {pi:0,src:'AI选品',at:'2026-12-15 16:40',note:'马来站 降噪耳机 采购价 ≤ ¥70'},
 {pi:4,src:'AI选品',at:'2026-12-15 17:05',note:'家居照明 台灯 高毛利'},
 {pi:8,src:'商城选中',at:'2026-12-15 18:20',note:'选品商城 · 20000mAh 移动电源'},
 {pi:10,src:'商城选中',at:'2026-12-15 18:26',note:'选品商城 · 纯棉圆领女士T恤'}
]
const defaultDb=()=>({materials:seedMaterials(),pickAi:{msgs:[]},disabled:[8],drafts:seedDrafts(),shopItems:seedShopItems(),publishTasks:seedPublishTasks(),templates:seedTemplates(),sizeCharts:seedSizeCharts(),scSync:{},log:seedLog(),orderCases:seedOrderCases(),steps:{},tasks:[],marketing:seedMarketing(),ads:seedAds(),finance:seedFinance(),shopReg:{auth:{},edit:{},custom:[],token:{},seq:2400},seq:{task:2000,item:8820000,model:7123100,global:2000,draft:2000,tpl:100,ad:1100,en:1100}})
const state={days:14,metric:'sales',owner:'',market:'',shop:'',open:'经营中心',tab:'',query:'',q:'',fSite:'',fShop:'',fState:'',fCat:'',fSrc:'',fOwner:'',fTgt:'',fGlobal:'',fPlatform:'',fAssignee:'',fSort:'',fDir:'',page:1,user:'u1',pendingTab:'',fTplShop:'',fTplState:'',mSt:'',mShop:'',mQ:'',cType:'',cSite:'',cSt:'',rSt:'',eTool:'',eShop:'',eSt:'',efCamp:'',efShop:'',efSt:'',mkPg:{},adType:'',adStatus:'',adDim:'店铺',adQ:'',adLedger:'',adMetric:'gmv',adHour:'spend',adOpt:'',adSort:'',adSel:[],polSt:'',polQ:'',polPg:1,adPageSize:10,adPg:{},finSt:'',finQ:'',finPage:1,finWt:'',finWtPage:1,finReconSt:'',autoQ:'',autoSt:'',autoMode:'',autoTrg:'',autoRunQ:'',autoRunSt:'',autoRunRule:'',autoLibQ:'',autoLibMod:'',mallCat:'',mallQ:'',mallPlat:'',mallSite:'',mallSort:'',mallOnlyNew:false,mallPage:1,mallPs:12,mallPicked:[],fPSPlat:'',fPSAuth:'',fPSSt:'',shopQ:'',shopPs:20,shopView:'list',authQ:'',authPlat:'',authSt:'',authTodo:'',matTab:'library',platTabs:['shopee'],platActive:'shopee',platOpen:false,platLast:{},pubLast:''}
// Shopee 模块统一数据范围：已授权店铺（db.disabled = 未完成授权，不进入筛选 / 统计 / 列表，只用于公共/平台店铺授权）
function scoped(){const off=db.disabled||[];return stores.filter(s=>!off.includes(s.i)&&(!state.owner||state.owner===s.owner)&&(!state.market||state.market===s.market)&&(!state.shop||state.shop===s.name))}
const storageKey='tengo.shopee.v17'
try{const _u=localStorage.getItem('tengo.user');if(_u&&members.some(m=>m.id===_u))state.user=_u}catch(_){}
let db={...defaultDb(),...JSON.parse(localStorage.getItem(storageKey)||'{}')}
// 兼容旧版本地数据：选品库 + 产品采集（公共采集箱）合并为「素材库」——旧采集箱记为「采集」、旧选品库收藏记为「AI选品」，再按商品去重补齐种子素材；旧的 box / library 字段清理掉
if(!Array.isArray(db.materials)){
 db.materials=[]
 ;(Array.isArray(db.box)?db.box:[]).forEach((pi,i)=>db.materials.push({pi,src:'采集',at:'2026-12-16 09:1'+Math.min(9,i),note:'旧公共采集箱迁移'}))
 ;(Array.isArray(db.library)?db.library:[]).forEach((pi,i)=>{if(products[pi]&&!db.materials.some(m=>m.pi===pi))db.materials.push({pi,src:'AI选品',at:'2026-12-15 16:4'+Math.min(9,i),note:'旧选品库收藏迁移'})})
 seedMaterials().forEach(m=>{if(!db.materials.some(x=>x.pi===m.pi))db.materials.push({...m})})
}
delete db.box;delete db.library
if(!db.pickAi||!Array.isArray(db.pickAi.msgs))db.pickAi={msgs:[]}
// 兼容旧版本地数据：12-17 新增的 3 家店铺（SIP 附属店 / 3PF 非 PFF / 待授权店）补在售商品与待授权状态（老缓存里没有这些店铺商品）
if(!Array.isArray(db.shopItems))db.shopItems=[]
if(!db.shopItems.some(si=>si.itemId===8807001)){
 seedShopItems().filter(si=>si.itemId>=8807001&&si.itemId<8820000).forEach(si=>{if(!db.shopItems.some(x=>x.itemId===si.itemId))db.shopItems.push(si)})
 db.disabled=Array.isArray(db.disabled)?db.disabled:[]
 if(!db.disabled.includes(8))db.disabled.push(8)
}
// 兼容旧版本地数据：两条 12-17 补充的在线商品按名称补上 sourceProduct（商品经营维度与在线商品打通的映射键）。
;(db.shopItems||[]).forEach(si=>{if(si.sourceProduct==null){const pi=products.findIndex(p=>p.name===si.name);if(pi>=0)si.sourceProduct=pi}})
// 兼容旧版本地数据：补齐模板与尺码表字段；商品模板补引用槽（schema 2）；店铺商品库存统一到 locStocks（旧 sellerStock 迁到绑定仓）
;(()=>{const seed=seedTemplates();(db.templates||[]).forEach(t=>{const was2=t.schema===2;t.type=t.type||'product';t.status=t.status||'active';t.version=t.version||1;if(!t.scope)t.scope={categoryId:t.categoryId??null,categoryName:t.categoryName||'不限类目',shopIdxs:[]}
 if(t.type==='product'){t.logisticsTplId=t.logisticsTplId??null;t.pricingTplId=t.pricingTplId??null;t.sizeChartRef=t.sizeChartRef??null
  // 旧缓存（schema 1）没有引用槽：按 id 从种子恢复引用关系与 SKU 默认成本；用户自建模板只补空槽
  const sd=seed.find(s=>s.id===t.id&&s.type==='product')
  if(!was2&&sd){if(!t.title&&sd.title)t.title=sd.title;if(!t.description&&sd.description)t.description=sd.description;if(t.logisticsTplId==null)t.logisticsTplId=sd.logisticsTplId||null;if(t.pricingTplId==null)t.pricingTplId=sd.pricingTplId||null;if(t.sizeChartRef==null)t.sizeChartRef=sd.sizeChartRef?JSON.parse(JSON.stringify(sd.sizeChartRef)):null;if(Array.isArray(t.models)&&Array.isArray(sd.models))t.models.forEach(m=>{const sm=sd.models.find(x=>(x.sku&&x.sku===m.sku)||(x.label&&x.label===m.label));if(sm&&sm.cost&&!m.cost)m.cost=sm.cost})}
  if(Array.isArray(t.models))t.models.forEach(m=>{if(m.cost==null)m.cost=0})}
 t.schema=2})})()
;(db.shopItems||[]).forEach(si=>{const st=stores[si.shopIdx];if(!st)return;const locs=(st.locations&&st.locations.length)?st.locations:['CNZ']
 ;(si.models||[]).forEach(m=>{
  if(m.sellerStock!=null){if(!m.locStocks||!Object.keys(m.locStocks).length)m.locStocks={[locs[0]]:+m.sellerStock||0};delete m.sellerStock}
  if(!m.locStocks||!Object.keys(m.locStocks).length)m.locStocks={[locs[0]]:Math.max(0,(+m.stock||0)-(+m.shopeeStock||0))}
  m.stock=Object.values(m.locStocks).reduce((a,v)=>a+(+v||0),0)+(+m.shopeeStock||0)
 })})
// 发布任务补错误码 / 提交次数（旧任务从失败原因括号里提取错误码）
// 发布任务补发布人 / 提交次数 / 错误码；旧失败原因里夹带的错误码拆到 errorCode、原因改为人话；缺的种子任务按 id 补入
;(db.publishTasks||[]).forEach(t=>{t.operator=t.operator||'u1';if(t.attempt==null)t.attempt=1;if(t.errorCode==null){const mm=/[（(]([A-Z][A-Z0-9_]{3,})[）)]/.exec(t.failReason||'');t.errorCode=mm?mm[1]:''}
 if(t.failReason){t.failReason=t.failReason.replace(/\s*[（(][A-Z][A-Z0-9_]{3,}[）)]\s*/g,'').trim()}
 if(t.errorCode==='CREATE_PUBLISH_TASK_FAILED'&&/系统繁忙/.test(t.failReason||''))t.failReason='平台系统繁忙，这次发布请求没有被受理'
 if(t.status==='待核实'&&/待确认|轮询超时/.test(t.failReason||'')){t.failReason='平台还没返回发布结果（查询超时）';t.errorCode=t.errorCode||'RESULT_UNKNOWN'}
 if(t.status==='失败'&&/必填属性缺失：品牌/.test(t.failReason||''))t.failReason='商品资料缺少必填的品牌，平台拒绝了发布'
})
{const has=new Set((db.publishTasks||[]).map(t=>t.taskId));seedPublishTasks().forEach(t=>{if(!has.has(t.taskId))db.publishTasks.push(JSON.parse(JSON.stringify(t)))})}
if(!Array.isArray(db.sizeCharts))db.sizeCharts=seedSizeCharts()
if(!db.scSync)db.scSync={}
if(!db.seq)db.seq={task:2000,item:8820000,model:7120000,global:2000,draft:2000,tpl:100}
if(!db.seq.tpl)db.seq.tpl=100
// 2026-12-21 兼容旧缓存：D1016/D1017/D1018 与新增店铺商品按 id 补入；已有草稿按 shopIdx 补 targets；seq.model 抬到 7120100 避免新建 model_id 撞号
{const _sd=seedDrafts(),_si=seedShopItems();_sd.forEach(d=>{if(!(db.drafts||[]).some(x=>x.id===d.id))(db.drafts??=[]).push(JSON.parse(JSON.stringify(d)))})
 ;(db.drafts||[]).forEach(d=>{const sd=_sd.find(x=>x.id===d.id);if(!sd)return;(sd.targets||[]).forEach(st=>{d.targets=d.targets||[];const cur=d.targets.find(x=>x.shopIdx===st.shopIdx);if(!cur)d.targets.push({...st});else if(!cur.taskId&&st.taskId){cur.taskId=st.taskId;cur.status=st.status;cur.itemId=st.itemId;cur.failReason=st.failReason||''}})})
 _si.filter(si=>[8802101,8804101,8802102,8804102,8806008,8809005,8814001,8814002].includes(si.itemId)).forEach(si=>{if(!(db.shopItems||[]).some(x=>x.itemId===si.itemId))(db.shopItems??=[]).push(JSON.parse(JSON.stringify(si)))})
 // 2026-12-21 选品商城扩池：新增 23 款货源的店铺在售商品按 itemId 补入（8813001–8813023），seq.model 抬到 7123100 避免新建 model_id 撞号
 _si.filter(si=>si.itemId>=8813001&&si.itemId<=8813023).forEach(si=>{if(!(db.shopItems||[]).some(x=>x.itemId===si.itemId))(db.shopItems??=[]).push(JSON.parse(JSON.stringify(si)))})
 // 第 106 轮扩充：新增草稿 D1035–D1060 与在线商品 8815001–8815007 按 id 补入旧缓存
 _si.filter(si=>si.itemId>=8815001&&si.itemId<=8815010).forEach(si=>{if(!(db.shopItems||[]).some(x=>x.itemId===si.itemId))(db.shopItems??=[]).push(JSON.parse(JSON.stringify(si)))})
 // 在线商品成本绑定补种：全球商品草稿补 siteCost（按站点补缺、不覆盖已有站点价），店铺商品补本店成本 cost（只补空值，不覆盖用户已填写的成本）
 _sd.forEach(s=>{const d=(db.drafts||[]).find(x=>x.id===s.id);if(d)(d.models||[]).forEach(m=>{const sm=(s.models||[]).find(x=>x.sku===m.sku||(x.globalModelId&&x.globalModelId===m.globalModelId));if(sm&&sm.siteCost)m.siteCost={...sm.siteCost,...(m.siteCost||{})};if(sm&&+sm.cost>0&&!(+m.cost>0))m.cost=sm.cost})})
 _si.forEach(s=>{const si=(db.shopItems||[]).find(x=>x.itemId===s.itemId);if(si)(si.models||[]).forEach(m=>{const sm=(s.models||[]).find(x=>x.modelId===m.modelId);if(sm&&+sm.cost>0&&!(+m.cost>0))m.cost=sm.cost})})
 if(!db.seq.model||db.seq.model<7123100)db.seq.model=7123100
}
if(!db.orderCases)db.orderCases=seedOrderCases()
// 兼容旧缓存：平台店铺的授权模拟 / 编辑 / 新增记录（旧缓存没有 shopReg，补空对象即可，种子档案本身是固定生成的）
if(!db.shopReg||typeof db.shopReg!=='object')db.shopReg={auth:{},edit:{},custom:[],seq:2400}
if(!db.shopReg.auth||typeof db.shopReg.auth!=='object')db.shopReg.auth={}
if(!db.shopReg.edit||typeof db.shopReg.edit!=='object')db.shopReg.edit={}
if(!Array.isArray(db.shopReg.custom))db.shopReg.custom=[]
if(!db.shopReg.seq)db.shopReg.seq=2400
if(!db.shopReg.token||typeof db.shopReg.token!=='object')db.shopReg.token={}
if(!db.marketing||!Array.isArray(db.marketing.campaigns))db.marketing=seedMarketing()
if(!db.ads||!Array.isArray(db.ads.campaigns))db.ads=seedAds()
if(!db.seq.ad)db.seq.ad=1100
if(!db.seq.en)db.seq.en=1100
// 兼容旧缓存：12-18 广告演示数据补齐（新增计划 / 报名 / 流水 / 预置广告操作记录）按 id 去重补入，旧版 15 条流水换成新版连续余额流水
if(db.ads&&Array.isArray(db.ads.campaigns)){
 const _sa=seedAds(),_cIds=new Set(db.ads.campaigns.map(c=>c.id))
 _sa.campaigns.forEach(c=>{if(!_cIds.has(c.id))db.ads.campaigns.push(JSON.parse(JSON.stringify(c)))})
 db.ads.enrollments=Array.isArray(db.ads.enrollments)?db.ads.enrollments:[]
 const _eIds=new Set(db.ads.enrollments.map(e=>e.id))
 _sa.enrollments.forEach(e=>{if(!_eIds.has(e.id))db.ads.enrollments.push(JSON.parse(JSON.stringify(e)))})
 if(!Array.isArray(db.ads.ledger)||db.ads.ledger.length<=15)db.ads.ledger=JSON.parse(JSON.stringify(_sa.ledger))
 ;(db.ads.accounts||[]).forEach(a=>{if(a.shop===4&&!a.atuSalesRate)a.atuSalesRate=3})
 if(!Array.isArray(db.ads.policies))db.ads.policies=seedAdPolicies()
 seedAdPolicies().forEach(p=>{if(!db.ads.policies.some(x=>x.id===p.id))db.ads.policies.push(JSON.parse(JSON.stringify(p)))})
 if(!Array.isArray(db.ads.polRuns))db.ads.polRuns=[]
 if(!db.ads.polSeq||db.ads.polSeq<1000+db.ads.policies.length)db.ads.polSeq=1000+db.ads.policies.length
}
// 兼容旧缓存：12-18 木棉贸易新增跨境店（木棉优选·马来店 9 / 菲律宾店 10）——移除误挂到蓝鲸跨境橙光优选店的 8802002，补入新店商品与发布结果，并修正 G1003 的 PH 目标归属
{
 if(Array.isArray(db.shopItems)){
  const _old=db.shopItems.findIndex(si=>si.itemId===8802002);if(_old>=0)db.shopItems.splice(_old,1)
  seedShopItems().filter(si=>si.itemId>=8811001&&si.itemId<=8812002).forEach(si=>{if(!db.shopItems.some(x=>x.itemId===si.itemId))db.shopItems.push(JSON.parse(JSON.stringify(si)))})
 }
 const _sd=seedDrafts(),_sD1003=_sd.find(d=>d.id==='D1003'),_sD1012=_sd.find(d=>d.id==='D1012')
 ;(db.drafts||[]).forEach(d=>{
  if(d.id==='D1003'&&_sD1003)d.targets=JSON.parse(JSON.stringify(_sD1003.targets))
  if(d.id==='D1012'&&_sD1012)d.targets=JSON.parse(JSON.stringify(_sD1012.targets))
 })
 const _pt=(db.publishTasks||[]).find(t=>t.taskId==='PT1011');if(_pt){_pt.shopIdx=10;_pt.itemId=8812001;_pt.shopRegion='PH'}
 if(db.ads&&Array.isArray(db.ads.campaigns)){const _ad=db.ads.campaigns.find(c=>c.id==='AD1020');if(_ad&&_ad.shop===1){_ad.shop=10;_ad.items=[8812001];_ad.name='木棉优选·菲律宾店 · 柔光阅读台灯新商品广告';_ad.status='学习期';_ad.learning=true;_ad.startAt='2026-12-14';_ad.createdAt='2026-12-14 10:25';_ad.updatedAt='2026-12-15 09:20';delete _ad.note}}
 if(db.ads&&Array.isArray(db.ads.accounts)){const _sa=seedAds();_sa.accounts.forEach(a=>{if(!db.ads.accounts.some(x=>x.shop===a.shop))db.ads.accounts.push(JSON.parse(JSON.stringify(a)))})}
}
if(Array.isArray(db.log)){const _lg=new Set(db.log.map(t=>t.time+'|'+t.shop+'|'+t.name));seedLog().forEach(t=>{if(/广告/.test(t.name)&&!_lg.has(t.time+'|'+t.shop+'|'+t.name))db.log.push(JSON.parse(JSON.stringify(t)))})}
if(!db.finance||typeof db.finance!=='object')db.finance=seedFinance()
if(!db.finance.recon)db.finance.recon={}
if(!Array.isArray(db.finance.statements))db.finance.statements=[]
if(!db.finance.seq)db.finance.seq={st:1000}
// 兼容旧版本地数据：12-17 第二批为新店铺补的广告计划 / 钱包流水 / 营销活动（按 id 去重合并），并抬高营销序号避免新建时撞号
{
 const addById=(arr,seed)=>{if(!Array.isArray(arr))return seed.slice();const has=new Set(arr.map(x=>x.id));seed.forEach(x=>{if(!has.has(x.id))arr.push(x)});return arr}
 const sa=seedAds(),sm=seedMarketing()
 if(db.ads&&Array.isArray(db.ads.campaigns))db.ads.campaigns=addById(db.ads.campaigns,sa.campaigns)
 if(db.ads&&Array.isArray(db.ads.ledger)){const k=x=>x.time+'|'+x.shop+'|'+x.type;const has=new Set(db.ads.ledger.map(k));sa.ledger.forEach(x=>{if(!has.has(k(x)))db.ads.ledger.push(x)})}
 if(db.marketing){Object.keys(sm).forEach(f=>{if(f!=='seq'&&Array.isArray(sm[f]))db.marketing[f]=addById(db.marketing[f],sm[f])})
  if(Array.isArray(db.marketing.strategies))db.marketing.strategies.forEach(x=>{if(x.pricingTplId===undefined){const sd=sm.strategies.find(y=>y.id===x.id);x.pricingTplId=sd&&sd.pricingTplId||''}})
  if(db.marketing.seq)Object.keys(sm.seq).forEach(k=>{db.marketing.seq[k]=Math.max(db.marketing.seq[k]||0,sm.seq[k])})}
}
function save(){try{localStorage.setItem(storageKey,JSON.stringify(db))}catch(_){try{if(typeof notify==='function')notify('本地存储空间不足，本次改动仅保留在当前页面，请导出或清理浏览器本地数据')}catch(__){}}}