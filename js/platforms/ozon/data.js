// Ozon 平台本地演示数据（纯虚构样本，基准日 2026-12-16，结算币种 RUB ₽；1 ₽ ≈ ¥0.075 示例固定汇率）
// 口径：Shopee 之外的首个 live 平台。Seller API 用 Client-Id + Api-Key（一店一 Client-Id，密钥约 3 个月过期），
// Performance API 用 Client-Id + Client Secret 单独授权；FBO（Ozon 仓）/ FBS（俄境内卖家仓）/ rFBS（中国直发）/ FBP（国内合作仓）四种履约模式并存。
const OZ_STORE='tengo.ozon.v1'
const OZ_DAYS=14
const OZ_HIST=28 // 日序列覆盖两期 × 14 天（前 14 天 + 近 14 天），用于环比；广告模块只取近 14 天
const OZ_RATE={RUB:['₽',1],CNY:['¥',0.075]}
const ozSeed=n=>{const x=Math.sin(n*12.9898+78.233)*43758.5453;return x-Math.floor(x)}
const ozDay=off=>{const d=new Date(Date.UTC(2026,11,16+off));return String(d.getUTCMonth()+1).padStart(2,'0')+'-'+String(d.getUTCDate()).padStart(2,'0')}
const ozLastDays=n=>Array.from({length:n},(_,i)=>ozDay(i-(n-1)))
const ozMoney=(v,c='RUB')=>{const [sym,r]=OZ_RATE[c]||OZ_RATE.RUB;const n=Math.round(Number(v||0)*r);return sym+n.toLocaleString('en-US')}
const ozNum=n=>Math.round(Number(n||0)).toLocaleString('en-US')
const ozPct=v=>(Number(v||0)*100).toFixed(1)+'%'

// —— 店铺（一家店铺 = 一个 Client-Id = 一份 Seller API Key；待授权店不进 scoped 范围） ——
const ozShopSeed=[
 {i:0,name:'蓝鲸跨境·Ozon 旗舰店',short:'蓝鲸旗舰',owner:'蓝鲸跨境',market:'俄罗斯',code:'RU',clientId:'1001',scheme:'FBO + FBS',rating:4.8,errIndex:.021,delayRate:.034,shipHours:4,apiKey:'AK-1001••••9f3c',keyExpire:'2027-02-18',perf:true,perfKey:'PF-1001••••2a71',balance:184230},
 {i:1,name:'木棉优选·Ozon 店',short:'木棉优选',owner:'木棉贸易',market:'俄罗斯',code:'RU',clientId:'1002',scheme:'rFBS 直发',rating:4.6,errIndex:.036,delayRate:.058,shipHours:6,apiKey:'AK-1002••••4bd0',keyExpire:'2027-01-09',perf:true,perfKey:'PF-1002••••7c33',balance:96140},
 {i:2,name:'蓝鲸跨境·Ozon 家居店',short:'蓝鲸家居',owner:'蓝鲸跨境',market:'哈萨克斯坦',code:'KZ',clientId:'1003',scheme:'FBP 合作仓',rating:4.7,errIndex:.008,delayRate:.019,shipHours:3,apiKey:'AK-1003••••e118',keyExpire:'2027-03-02',perf:true,perfKey:'PF-1003••••5d19',balance:43780},
 {i:3,name:'澄海家居·Ozon 店',short:'澄海家居',owner:'木棉贸易',market:'俄罗斯',code:'RU',clientId:'1004',scheme:'—',rating:0,errIndex:0,delayRate:0,shipHours:0,apiKey:'',keyExpire:'',perf:false,perfKey:'',balance:0}
]

// —— 商品卡（offer_id 为卖家货号，sku 为 Ozon 分配；priceIndex：favorable 有利 / moderate 中等 / unfavorable 不利） ——
const ozProductSeed=[
 {offerId:'BL-TWS-A1',sku:1620114901,shop:0,name:'TWS 蓝牙耳机 Pro 降噪版',cat:'电子 / 耳机',price:2190,oldPrice:2990,minPrice:1750,stocks:{FBO:120,FBS:36},idx:.94,audit:'已上架',images:7,rating:4.8,reviews:214,share:24},
 {offerId:'BL-TWS-A2',sku:1620114902,shop:0,name:'TWS 蓝牙耳机 青春版',cat:'电子 / 耳机',price:1290,oldPrice:1790,minPrice:1050,stocks:{FBO:64,FBS:18},idx:.98,audit:'已上架',images:6,rating:4.7,reviews:163,share:17},
 {offerId:'BL-CHG-65W',sku:1620114903,shop:0,name:'65W 氮化镓快充头 三口',cat:'电子 / 充电器',price:990,oldPrice:1390,minPrice:820,stocks:{FBO:230,FBS:40},idx:1.08,audit:'已上架',images:6,rating:4.7,reviews:96,share:13},
 {offerId:'BL-CBL-C1',sku:1620114904,shop:0,name:'USB-C 编织快充线 2 米',cat:'电子 / 线材',price:390,oldPrice:590,minPrice:330,stocks:{FBO:410,FBS:0},idx:1.31,audit:'已上架',images:5,rating:4.5,reviews:71,share:6},
 {offerId:'BL-PWB-20K',sku:1620114905,shop:0,name:'20000mAh 磁吸充电宝',cat:'电子 / 移动电源',price:2490,oldPrice:3290,minPrice:2100,stocks:{FBO:0,FBS:72},idx:.96,audit:'已上架',images:8,rating:4.8,reviews:142,share:14},
 {offerId:'BL-HUB-7',sku:1620114906,shop:0,name:'七合一 Type-C 扩展坞',cat:'电子 / 扩展坞',price:1890,oldPrice:2490,minPrice:1600,stocks:{FBO:88,FBS:12},idx:1.05,audit:'已上架',images:6,rating:4.6,reviews:58,share:9},
 {offerId:'BL-KBD-M1',sku:1620114907,shop:0,name:'双模机械键盘 87 键',cat:'电子 / 键盘',price:3290,oldPrice:4190,minPrice:2800,stocks:{FBO:42,FBS:6},idx:.97,audit:'审核中',images:7,rating:0,reviews:0,share:0},
 {offerId:'BL-MSE-W1',sku:1620114908,shop:0,name:'静音无线鼠标 充电款',cat:'电子 / 鼠标',price:690,oldPrice:990,minPrice:560,stocks:{FBO:13,FBS:4},idx:1.02,audit:'已上架',images:5,rating:4.6,reviews:88,share:8},
 {offerId:'BL-TWS-A3',sku:1620114909,shop:0,name:'TWS 蓝牙耳机 儿童版',cat:'电子 / 耳机',price:890,oldPrice:1290,minPrice:700,stocks:{FBO:0,FBS:0},idx:1.36,audit:'被拒',reject:'主图含水印与促销文案，不符合 Ozon 主图规范；必填属性「适用人群」未填写',images:3,rating:0,reviews:0,share:0},
 {offerId:'BL-STD-N1',sku:0,shop:0,name:'铝合金笔记本支架',cat:'电子 / 支架',price:1390,oldPrice:1890,minPrice:1150,stocks:{FBO:0,FBS:0},idx:0,audit:'草稿',images:2,rating:0,reviews:0,share:0},
 {offerId:'BL-FAN-U3',sku:1620114910,shop:0,name:'桌面 USB 小风扇',cat:'电子 / 小家电',price:590,oldPrice:890,minPrice:480,stocks:{FBO:0,FBS:0},idx:.99,audit:'归档',images:4,rating:4.4,reviews:37,share:0},
 {offerId:'MT-HOM-A1',sku:1720382111,shop:1,name:'北欧风陶瓷花瓶 三件套',cat:'家居 / 装饰',price:2790,oldPrice:3590,minPrice:2200,stocks:{rFBS:60},idx:.95,audit:'已上架',images:8,rating:4.8,reviews:121,share:26},
 {offerId:'MT-HOM-A2',sku:1720382112,shop:1,name:'可折叠收纳箱 60L',cat:'家居 / 收纳',price:1490,oldPrice:1990,minPrice:1150,stocks:{rFBS:120},idx:1.01,audit:'已上架',images:6,rating:4.7,reviews:84,share:18},
 {offerId:'MT-HOM-A3',sku:1720382113,shop:1,name:'加厚珊瑚绒毛毯 150×200',cat:'家居 / 家纺',price:1690,oldPrice:2290,minPrice:1300,stocks:{rFBS:85},idx:1.09,audit:'已上架',images:6,rating:4.6,reviews:66,share:16},
 {offerId:'MT-KIT-A1',sku:1720382114,shop:1,name:'不锈钢厨房置物架 三层',cat:'家居 / 厨房收纳',price:2390,oldPrice:3090,minPrice:1850,stocks:{rFBS:34},idx:1.34,audit:'已上架',images:7,rating:4.5,reviews:49,share:12},
 {offerId:'MT-KIT-A2',sku:1720382115,shop:1,name:'硅胶厨具十件套',cat:'家居 / 厨具',price:1990,oldPrice:2690,minPrice:1550,stocks:{rFBS:52},idx:.92,audit:'已上架',images:7,rating:4.8,reviews:73,share:17},
 {offerId:'MT-HOM-A4',sku:1720382116,shop:1,name:'自动感应垃圾桶 12L',cat:'家居 / 清洁收纳',price:2590,oldPrice:3390,minPrice:2000,stocks:{rFBS:0},idx:1.06,audit:'已上架',images:6,rating:4.6,reviews:31,share:11},
 {offerId:'BL-LED-D1',sku:1820743301,shop:2,name:'LED 化妆镜带灯',cat:'美妆 / 美妆工具',price:1890,oldPrice:2390,minPrice:1500,stocks:{FBP:48},idx:.97,audit:'已上架',images:7,rating:4.7,reviews:54,share:34},
 {offerId:'BL-SNH-S1',sku:1820743302,shop:2,name:'智能温湿度计 蓝牙款',cat:'家居 / 仪表',price:790,oldPrice:1090,minPrice:620,stocks:{FBP:130},idx:1.00,audit:'已上架',images:5,rating:4.7,reviews:92,share:38},
 {offerId:'BL-LMP-R1',sku:1820743303,shop:2,name:'充电式护眼台灯',cat:'家居 / 灯具',price:2290,oldPrice:2990,minPrice:1800,stocks:{FBP:26},idx:1.07,audit:'已上架',images:6,rating:4.6,reviews:27,share:28},
 {offerId:'BL-KBD-M3',sku:1620114911,shop:0,name:'三模机械键盘 75 键',cat:'电子 / 键盘',price:4590,oldPrice:5790,minPrice:3800,stocks:{FBO:36,FBS:8},idx:.99,audit:'已上架',images:8,rating:4.7,reviews:41,share:6},
 {offerId:'BL-EAR-ANC2',sku:0,shop:0,name:'主动降噪头戴耳机',cat:'电子 / 耳机',price:6990,oldPrice:8990,minPrice:5900,stocks:{FBO:0,FBS:40},idx:0,audit:'审核中',images:6,rating:0,reviews:0,share:0},
 {offerId:'MT-KTR-A1',sku:1720382117,shop:1,name:'陶瓷花器摆件 大号',cat:'家居 / 装饰',price:3290,oldPrice:4290,minPrice:2600,stocks:{rFBS:44},idx:1.04,audit:'已上架',images:6,rating:4.8,reviews:38,share:9},
 {offerId:'MT-HOM-A6',sku:1720382118,shop:1,name:'可折叠布艺收纳筐 40L',cat:'家居 / 收纳',price:1290,oldPrice:1690,minPrice:1000,stocks:{rFBS:96},idx:.96,audit:'已上架',images:5,rating:4.6,reviews:22,share:7},
 {offerId:'MT-HOM-A7',sku:0,shop:1,name:'珊瑚绒抱枕套 45×45',cat:'家居 / 家纺',price:690,oldPrice:990,minPrice:540,stocks:{rFBS:0},idx:0,audit:'审核中',images:5,rating:0,reviews:0,share:0},
 {offerId:'BL-SNH-S2',sku:1820743304,shop:2,name:'迷你温湿度计 桌面款',cat:'家居 / 仪表',price:690,oldPrice:890,minPrice:540,stocks:{FBP:9},idx:1.03,audit:'已上架',images:4,rating:4.6,reviews:19,share:9},
 {offerId:'BL-KIT-C1',sku:0,shop:2,name:'陶瓷餐具十六件套',cat:'家居 / 厨具',price:3690,oldPrice:4690,minPrice:2900,stocks:{FBP:60},idx:0,audit:'审核中',images:7,rating:0,reviews:0,share:0},
 {offerId:'BL-LMP-R2',sku:0,shop:2,name:'充电式夹子阅读灯',cat:'家居 / 照明',price:1190,oldPrice:1590,minPrice:920,stocks:{FBP:0},idx:0,audit:'被拒',reject:'主图尺寸小于 300×300 像素；属性「色温」为选填但提交了不存在的字典值',images:3,rating:0,reviews:0,share:0},
 // 第 95 轮补充：已发布草稿对应的商品卡（OD-1069 ~ OD-1075：已上架 4 / 审核中 2 / 被拒 1）；部分成功样本的成功变体商品卡在 ozSkuDraftSeed 同源生成
 {offerId:'BL-EAR-LITE',sku:1620114912,shop:0,name:'轻量入耳式蓝牙耳机',cat:'电子 / 耳机',price:1490,oldPrice:1990,minPrice:1200,stocks:{FBO:54,FBS:12},idx:.99,audit:'已上架',images:6,rating:4.7,reviews:23,share:6},
 {offerId:'BL-CHG-33W',sku:1620114913,shop:0,name:'33W 氮化镓充电头 单口',cat:'电子 / 充电器',price:890,oldPrice:1190,minPrice:700,stocks:{FBO:90,FBS:20},idx:1.04,audit:'已上架',images:5,rating:4.6,reviews:17,share:5},
 {offerId:'MT-HOM-A11',sku:1720382119,shop:1,name:'可折叠储物柜 三层',cat:'家居 / 收纳',price:2190,oldPrice:2790,minPrice:1750,stocks:{rFBS:38},idx:.97,audit:'已上架',images:6,rating:4.8,reviews:14,share:7},
 {offerId:'BL-MIR-L2',sku:1820743305,shop:2,name:'LED 补光化妆镜 大号',cat:'美妆 / 美妆工具',price:2590,oldPrice:3290,minPrice:2100,stocks:{FBP:22},idx:.96,audit:'已上架',images:7,rating:4.7,reviews:11,share:6},
 {offerId:'MT-KIT-R3',sku:0,shop:1,name:'厨房多层置物架 加厚款',cat:'家居 / 厨具',price:2390,oldPrice:2990,minPrice:1900,stocks:{rFBS:34},idx:0,audit:'审核中',images:5,rating:0,reviews:0,share:0},
 {offerId:'BL-EAR-SP1',sku:0,shop:0,name:'开放式运动耳机 S1',cat:'电子 / 耳机',price:1990,oldPrice:2590,minPrice:1600,stocks:{FBO:0,FBS:36},idx:0,audit:'被拒',reject:'主图含水印与促销文案，不符合 Ozon 主图规范；必填属性「蓝牙版本」未填写',images:3,rating:0,reviews:0,share:0},
 {offerId:'BL-HOM-V4',sku:0,shop:2,name:'陶瓷花瓶摆件 两件套',cat:'家居 / 装饰',price:1590,oldPrice:2090,minPrice:1250,stocks:{FBP:40},idx:0,audit:'审核中',images:4,rating:0,reviews:0,share:0}
]

// —— 广告（Performance API）：daily 为近 14 天花费（下标 0 = 最早，13 = 今日），看板广告花费与广告模块同源 ——
const ozCampaignSeed=[
 {id:'PC-8801',created:'2026-11-06',started:'2026-11-06',offers:['BL-TWS-A1','BL-TWS-A2'],shop:0,name:'TWS 耳机 · 搜索竞价',type:'搜索竞价 (CPC)',status:'运行中',budget:1800,bid:23,roas:3.6,aov:2190,base:820},
 {id:'PC-8802',created:'2026-11-08',offers:['BL-CHG-65W','BL-CBL-C1'],shop:0,name:'充电配件 · 按订单付费',type:'按订单付费 (CPO)',status:'运行中',budget:1200,bid:68,roas:4.2,aov:1180,base:520},
 {id:'PC-8803',created:'2026-11-04',started:'2026-11-04',offers:['BL-HUB-7'],shop:0,name:'扩展坞 · 搜索竞价',type:'搜索竞价 (CPC)',status:'已暂停',budget:600,bid:19,roas:2.4,aov:1890,base:310},
 {id:'PC-8804',created:'2026-10-20',shop:0,name:'旧版大词推广 · 双十一',type:'搜索竞价 (CPC)',status:'已结束',budget:500,bid:15,roas:1.6,aov:1650,base:170},
 {id:'PC-8805',created:'2026-11-28',started:'2026-11-28',offers:['BL-PWB-20K','BL-MSE-W1'],shop:0,name:'充电宝 · 搜索和推荐',type:'搜索竞价 (CPC)',status:'运行中',budget:800,bid:18,roas:3.4,aov:1490,base:420,place:'搜索和推荐'},
 {id:'PC-8806',created:'2026-11-12',started:'2026-11-12',offers:['BL-KBD-M3'],shop:0,name:'机械键盘 · 搜索竞价',type:'搜索竞价 (CPC)',status:'运行中',budget:500,bid:19,roas:2.1,aov:3690,base:300},
 {id:'PC-8807',created:'2026-12-01',started:'2026-12-01',offers:['BL-EAR-LITE','BL-CHG-33W'],shop:0,name:'轻量耳机 · 搜索和推荐',type:'搜索竞价 (CPC)',status:'运行中',budget:600,bid:12,roas:0,aov:1090,base:260,place:'搜索和推荐'},
 {id:'PC-8808',created:'2026-11-22',started:'2026-11-22',offers:['BL-EAR-SP1'],shop:0,name:'运动耳机 · 搜索竞价',type:'搜索竞价 (CPC)',status:'运行中',budget:300,bid:15,roas:1.5,aov:1890,base:180},
 {id:'PC-8809',created:'2026-12-10',started:'2026-12-10',offers:['BL-CBL-C1'],shop:0,name:'快充线 · 搜索竞价',type:'搜索竞价 (CPC)',status:'运行中',budget:457,bid:9,roas:3.4,aov:390,base:520,log:[{at:'2026-12-10 09:30',by:'u1',text:'创建活动 · 周预算 ₽3,199 · 1 件商品'}]},
 {id:'PC-8810',created:'2026-11-02',started:'2026-11-02',offers:['BL-MSE-W1'],shop:0,name:'旧客召回 · 搜索竞价',type:'搜索竞价 (CPC)',status:'已结束',budget:200,bid:8,roas:2.0,aov:690,base:120},
 {id:'PC-8811',created:'2026-11-07',started:'2026-11-07',offers:['MT-HOM-A2'],shop:1,name:'家居收纳 · 搜索竞价',type:'搜索竞价 (CPC)',status:'运行中',budget:1400,bid:17,roas:2.9,aov:1620,base:640,log:[{at:'2026-12-14 16:20',by:'u1',text:'周预算 ₽8,400 → ₽9,800'},{at:'2026-12-12 09:40',by:'u2',text:'创建活动 · 周预算 ₽8,400 · 1 件商品'}]},
 {id:'PC-8812',created:'2026-11-10',offers:['MT-KIT-A1'],shop:1,name:'厨房置物架 · 按订单付费',type:'按订单付费 (CPO)',status:'已暂停',budget:900,bid:52,roas:2.2,aov:2390,base:360},
 {id:'PC-8813',created:'2026-11-03',started:'2026-11-03',offers:['MT-HOM-A3'],shop:1,name:'毛毯 · 搜索竞价',type:'搜索竞价 (CPC)',status:'运行中',budget:1100,bid:14,roas:3.1,aov:1690,base:480},
 {id:'PC-8814',created:'2026-11-20',started:'2026-11-20',offers:['MT-HOM-A1','MT-KTR-A1'],shop:1,name:'花瓶摆件 · 搜索和推荐',type:'搜索竞价 (CPC)',status:'运行中',budget:700,bid:16,roas:3.8,aov:2720,base:520,place:'搜索和推荐',log:[{at:'2026-12-13 11:05',by:'u1',text:'商品 MT-HOM-A1、MT-KTR-A1'}]},
 {id:'PC-8815',created:'2026-11-25',started:'2026-11-25',offers:['MT-HOM-A6','MT-HOM-A11'],shop:1,name:'收纳筐 · 搜索竞价',type:'搜索竞价 (CPC)',status:'运行中',budget:480,bid:13,roas:2.6,aov:1730,base:380},
 {id:'PC-8816',created:'2026-11-15',started:'2026-11-15',offers:['MT-KIT-A2'],shop:1,name:'硅胶厨具 · 搜索竞价',type:'搜索竞价 (CPC)',status:'已暂停',budget:300,bid:14,roas:2.7,aov:1990,base:220},
 {id:'PC-8817',created:'2026-10-28',started:'2026-10-28',offers:['MT-HOM-A4'],shop:1,name:'节日礼盒 · 搜索竞价',type:'搜索竞价 (CPC)',status:'已结束',budget:180,bid:10,roas:1.9,aov:2590,base:150},
 // —— 第 113 轮：蓝鲸家居（哈萨克斯坦 · FBP）接入 Performance API 后补齐多店铺广告样本 ——
 {id:'PC-8818',created:'2026-11-18',started:'2026-11-18',offers:['BL-LED-D1','BL-MIR-L2'],shop:2,name:'化妆镜 · 搜索竞价',type:'搜索竞价 (CPC)',status:'运行中',budget:900,bid:21,roas:3.2,aov:2050,base:360,log:[{at:'2026-12-12 10:15',by:'u2',text:'创建活动 · 周预算 ₽6,300 · 2 件商品'}]},
 {id:'PC-8819',created:'2026-11-30',started:'2026-11-30',offers:['BL-SNH-S1'],shop:2,name:'温湿度计 · 搜索和推荐',type:'搜索竞价 (CPC)',status:'运行中',budget:600,bid:14,roas:4.6,aov:790,base:300,place:'搜索和推荐'},
 {id:'PC-8820',created:'2026-12-03',started:'2026-12-03',offers:['BL-LMP-R1'],shop:2,name:'护眼台灯 · 搜索竞价',type:'搜索竞价 (CPC)',status:'运行中',budget:500,bid:16,roas:1.9,aov:2290,base:250},
 {id:'PC-8821',created:'2026-11-21',started:'2026-11-21',offers:['BL-SNH-S2'],shop:2,name:'桌面温湿度计 · 搜索竞价',type:'搜索竞价 (CPC)',status:'已暂停',budget:300,bid:11,roas:2.6,aov:690,base:150},
 {id:'PC-8822',created:'2026-11-12',offers:['BL-MIR-L2'],shop:2,name:'大号化妆镜 · 按订单付费',type:'按订单付费 (CPO)',status:'运行中',budget:800,bid:56,roas:4.0,aov:2590,base:250},
 {id:'PC-8823',created:'2026-10-25',started:'2026-10-25',offers:['BL-LMP-R1'],shop:2,name:'冬季灯具 · 搜索竞价',type:'搜索竞价 (CPC)',status:'已结束',budget:200,bid:10,roas:2.2,aov:2290,base:110}
]
function ozSpendSeries(seed,base){return Array.from({length:OZ_DAYS},(_,k)=>Math.round(base*(.72+.56*ozSeed(seed*31+k))*[.9,1,1.08,1.04,1.14,1.2,.96][(k+seed)%7]))}
const ozCampaigns=ozCampaignSeed.map((c,i)=>{
 const daily=ozSpendSeries(i+1,c.base), hist=ozSpendSeries(i+101,c.base)
 const spend=daily.reduce((a,b)=>a+b,0), revenue=Math.round(spend*c.roas), orders=Math.max(1,Math.round(revenue/c.aov))
 const clicks=Math.round(spend/Math.max(1,Math.round(c.bid*.7))), imp=clicks*18
 return {...c,daily,hist,spend,revenue,orders,impressions:imp,clicks,ctr:imp?clicks/imp:0,cpc:clicks?spend/clicks:0,drr:revenue?spend/revenue:0}
})

// —— 日序列（看板 / 商品分析 / 财务同源）：广告花费取广告活动当日花费合计 ——
const OZ_BASE={
 0:{gmv:186000,orders:62,aov:3000,cancel:.030,ret:.026,comm:.115,ship:92,stor:2400,other:900},
 1:{gmv:96500,orders:41,aov:2350,cancel:.022,ret:.034,comm:.115,ship:330,stor:0,other:520},
 2:{gmv:54800,orders:26,aov:2100,cancel:.012,ret:.018,comm:.115,ship:126,stor:1600,other:300}
}
const ozShopsAll=()=>ozShopSeed
function ozDaily(){
 const rows=[]
 for(let k=0;k<OZ_HIST;k++){
  const w=[.92,1.02,1.08,1.16,1.05,.98,1.1][k%7]
  ozShopsAll().forEach(s=>{
   const b=OZ_BASE[s.i];if(!b)return
   const j=.9+.2*ozSeed(s.i*97+k*13), gmv=Math.round(b.gmv*w*j), orders=Math.round(b.orders*w*j)
   let adSpend=0,adRevenue=0
   ozDb.campaigns.filter(c=>s.perf&&c.shop===s.i).forEach(c=>{
    const v=(k<OZ_HIST-OZ_DAYS?(c.hist||c.daily)[k]:c.daily[k-(OZ_HIST-OZ_DAYS)])||0
    adSpend+=v;adRevenue+=Math.round(v*c.roas)
   })
   const commission=Math.round(gmv*b.comm), logistics=Math.round(orders*b.ship)
   const returnFee=Math.round(orders*b.ret*(b.ship+240)), storage=Math.round(b.stor*w)
   const returns=Math.round(orders*b.ret), refund=Math.round(returns*(orders?gmv/orders:0)), acquiring=Math.round(gmv*.015)
   rows.push({day:ozDay(k-(OZ_HIST-1)),d:k,shop:s.i,gmv,orders,aov:orders?gmv/orders:0,cancels:Math.round(orders*b.cancel),returns,refund,adSpend,adRevenue,commission,logistics,returnFee,storage,acquiring,other:b.other})
  })
 }
 return rows
}

// —— 货件（FBS / rFBS / FBO / FBP 货件统一列表） ——
// markedRequired 表示商品需强制标记（Честный Знак），未写标记码不能打包；act 为已生成的 FBS 交接单号
const OZ_STATUS={awaiting_packaging:'待组装',awaiting_deliver:'待交运',awaiting_approve:'待审核',delivering:'配送中',delivered:'已送达',cancelled:'已取消',returned:'已退货'}
const ozPostingSeed=[
 {no:'FBS-5510012-0001',shop:0,scheme:'FBS',status:'awaiting_packaging',off:0,created:'12-16 09:12',shipBy:'剩余 3 小时 40 分',marked:false,markedRequired:true,items:[{offerId:'BL-TWS-A1',name:'TWS 蓝牙耳机 Pro 降噪版',qty:2,price:2190}]},
 {no:'FBS-5510012-0002',shop:0,scheme:'FBS',status:'awaiting_packaging',off:0,created:'12-16 08:40',shipBy:'剩余 2 小时 10 分',marked:true,markCode:'RU-4A9K-22',items:[{offerId:'BL-CHG-65W',name:'65W 氮化镓快充头 三口',qty:3,price:990}]},
 {no:'FBS-5510012-0003',shop:0,scheme:'FBS',status:'awaiting_deliver',off:-1,created:'12-15 17:05',shipBy:'剩余 5 小时',marked:false,label:'LK-880012',items:[{offerId:'BL-HUB-7',name:'七合一 Type-C 扩展坞',qty:1,price:1890}]},
 {no:'FBS-5510012-0004',shop:0,scheme:'FBS',status:'awaiting_deliver',off:-1,created:'12-15 11:20',shipBy:'已逾期 2 小时 15 分',overdue:true,marked:true,markCode:'RU-7C2M-08',label:'LK-880013',items:[{offerId:'BL-MSE-W1',name:'静音无线鼠标 充电款',qty:1,price:690}]},
 {no:'FBS-5510012-0005',shop:0,scheme:'FBS',status:'delivering',off:-2,created:'12-14 15:02',shipBy:'—',label:'LK-879901',tracking:'OZN-77120044',act:'ACT-790001',items:[{offerId:'BL-PWB-20K',name:'20000mAh 磁吸充电宝',qty:1,price:2490}]},
 {no:'FBO-3301882-0011',shop:0,scheme:'FBO',status:'delivering',off:-2,created:'12-14 09:30',shipBy:'平台仓发货',tracking:'OZN-77100318',items:[{offerId:'BL-TWS-A2',name:'TWS 蓝牙耳机 青春版',qty:2,price:1290}]},
 {no:'FBO-3301882-0010',shop:0,scheme:'FBO',status:'delivered',off:-4,created:'12-12 10:15',shipBy:'平台仓发货',tracking:'OZN-77099852',items:[{offerId:'BL-CBL-C1',name:'USB-C 编织快充线 2 米',qty:4,price:390}]},
 {no:'FBO-3301882-0009',shop:0,scheme:'FBO',status:'cancelled',off:-5,created:'12-11 14:44',shipBy:'平台仓发货',cancelReason:'平台仓缺货（FBO 卖家不可控）',items:[{offerId:'BL-KBD-M1',name:'双模机械键盘 87 键',qty:1,price:3290}]},
 {no:'FBS-5510012-0006',shop:0,scheme:'FBS',status:'delivered',off:-6,created:'12-10 12:08',shipBy:'—',tracking:'OZN-77081107',items:[{offerId:'BL-TWS-A1',name:'TWS 蓝牙耳机 Pro 降噪版',qty:1,price:2190}]},
 {no:'FBS-5510012-0007',shop:0,scheme:'FBS',status:'cancelled',off:-3,created:'12-13 18:31',shipBy:'—',cancelReason:'卖家取消：库存不足',sellerFault:true,items:[{offerId:'BL-MSE-W1',name:'静音无线鼠标 充电款',qty:1,price:690}]},
 {no:'rFBS-7700211-0001',shop:1,scheme:'rFBS',status:'awaiting_approve',off:0,created:'12-16 07:50',shipBy:'剩余 19 小时',items:[{offerId:'MT-HOM-A1',name:'北欧风陶瓷花瓶 三件套',qty:1,price:2790}]},
 {no:'rFBS-7700211-0002',shop:1,scheme:'rFBS',status:'awaiting_packaging',off:0,created:'12-16 10:02',shipBy:'剩余 4 小时 30 分',items:[{offerId:'MT-HOM-A2',name:'可折叠收纳箱 60L',qty:2,price:1490}]},
 {no:'rFBS-7700211-0003',shop:1,scheme:'rFBS',status:'awaiting_deliver',off:-1,created:'12-15 16:26',shipBy:'剩余 6 小时',label:'LK-880021',tracking:'CN-EX-99120',items:[{offerId:'MT-KIT-A2',name:'硅胶厨具十件套',qty:1,price:1990}]},
 {no:'rFBS-7700211-0004',shop:1,scheme:'rFBS',status:'delivering',off:-3,created:'12-13 09:14',shipBy:'—',tracking:'CN-EX-98873',items:[{offerId:'MT-HOM-A3',name:'加厚珊瑚绒毛毯 150×200',qty:1,price:1690}]},
 {no:'rFBS-7700211-0005',shop:1,scheme:'rFBS',status:'delivered',off:-7,created:'12-09 11:05',shipBy:'—',tracking:'CN-EX-98102',items:[{offerId:'MT-KIT-A1',name:'不锈钢厨房置物架 三层',qty:1,price:2390}]},
 {no:'rFBS-7700211-0006',shop:1,scheme:'rFBS',status:'cancelled',off:-4,created:'12-12 13:40',shipBy:'—',cancelReason:'买家取消：配送时间过长',items:[{offerId:'MT-HOM-A4',name:'自动感应垃圾桶 12L',qty:1,price:2590}]},
 {no:'rFBS-7700211-0007',shop:1,scheme:'rFBS',status:'delivered',off:-9,created:'12-07 15:22',shipBy:'—',tracking:'CN-EX-97611',items:[{offerId:'MT-KIT-A2',name:'硅胶厨具十件套',qty:1,price:1990}]},
 {no:'FBP-6600431-0001',shop:2,scheme:'FBP',status:'delivering',off:-2,created:'12-14 10:05',shipBy:'合作仓发货',tracking:'OZN-77110199',items:[{offerId:'BL-LED-D1',name:'LED 化妆镜带灯',qty:1,price:1890}]},
 {no:'FBP-6600431-0002',shop:2,scheme:'FBP',status:'delivered',off:-5,created:'12-11 09:22',shipBy:'合作仓发货',tracking:'OZN-77100013',items:[{offerId:'BL-SNH-S1',name:'智能温湿度计 蓝牙款',qty:3,price:790}]},
 {no:'FBP-6600431-0003',shop:2,scheme:'FBP',status:'delivering',off:-1,created:'12-15 14:48',shipBy:'合作仓已发货',tracking:'OZN-77110234',items:[{offerId:'BL-LMP-R1',name:'充电式护眼台灯',qty:1,price:2290}]},
 {no:'FBP-6600431-0004',shop:2,scheme:'FBP',status:'returned',off:-8,created:'12-08 12:10',shipBy:'合作仓发货',tracking:'OZN-77090228',items:[{offerId:'BL-LED-D1',name:'LED 化妆镜带灯',qty:1,price:1890}]}
]

// 第 117 轮：扩池货件（22 条，补齐列表多页 / 多店铺 / 批量样本；原 21 条不动）
ozPostingSeed.push(
 {no:'FBS-5510012-0008',shop:0,scheme:'FBS',status:'delivering',off:-3,created:'12-13 16:40',shipBy:'—',label:'LK-879944',tracking:'OZN-77094512',items:[{offerId:'BL-CHG-65W',name:'65W 氮化镓快充头 三口',qty:2,price:990}]},
 {no:'FBS-5510012-0009',shop:0,scheme:'FBS',status:'delivered',off:-8,created:'12-08 10:26',shipBy:'—',tracking:'OZN-77078410',items:[{offerId:'BL-TWS-A1',name:'TWS 蓝牙耳机 Pro 降噪版',qty:1,price:2190}]},
 {no:'FBS-5510012-0010',shop:0,scheme:'FBS',status:'awaiting_packaging',off:0,created:'12-16 10:35',shipBy:'剩余 5 小时 20 分',marked:true,markCode:'RU-9K3D-41',items:[{offerId:'BL-HUB-7',name:'七合一 Type-C 扩展坞',qty:1,price:1890}]},
 {no:'FBS-5510012-0011',shop:0,scheme:'FBS',status:'awaiting_deliver',off:-1,created:'12-15 09:18',shipBy:'已逾期 1 小时 5 分',overdue:true,marked:true,markCode:'RU-2B7X-55',label:'LK-880014',items:[{offerId:'BL-PWB-20K',name:'20000mAh 磁吸充电宝',qty:1,price:2490}]},
 {no:'FBS-5510012-0012',shop:0,scheme:'FBS',status:'cancelled',off:-6,created:'12-10 19:05',shipBy:'—',cancelReason:'买家取消：不想要了',items:[{offerId:'BL-CBL-C1',name:'USB-C 编织快充线 2 米',qty:2,price:390}]},
 {no:'FBS-5510012-0013',shop:0,scheme:'FBS',status:'awaiting_packaging',off:0,created:'12-16 11:08',shipBy:'剩余 6 小时 40 分',marked:false,markedRequired:true,items:[{offerId:'BL-KBD-M1',name:'双模机械键盘 87 键',qty:1,price:3290}]},
 {no:'FBS-5510012-0014',shop:0,scheme:'FBS',status:'delivered',off:-4,created:'12-12 08:55',shipBy:'—',tracking:'OZN-77088106',items:[{offerId:'BL-MSE-W1',name:'静音无线鼠标 充电款',qty:1,price:690}]},
 {no:'FBS-5510012-0015',shop:0,scheme:'FBS',status:'delivered',off:-12,created:'12-04 13:40',shipBy:'—',tracking:'OZN-77043725',items:[{offerId:'BL-TWS-A2',name:'TWS 蓝牙耳机 青春版',qty:1,price:1290}]},
 {no:'FBS-5510012-0016',shop:0,scheme:'FBS',status:'delivered',off:-13,created:'12-03 18:12',shipBy:'—',tracking:'OZN-77039518',items:[{offerId:'BL-HUB-7',name:'七合一 Type-C 扩展坞',qty:1,price:1490}]},
 {no:'FBO-3301882-0008',shop:0,scheme:'FBO',status:'delivered',off:-3,created:'12-13 08:50',shipBy:'平台仓发货',tracking:'OZN-77093320',items:[{offerId:'BL-CBL-C1',name:'USB-C 编织快充线 2 米',qty:3,price:390}]},
 {no:'FBO-3301882-0007',shop:0,scheme:'FBO',status:'delivering',off:-1,created:'12-15 07:15',shipBy:'平台仓发货',tracking:'OZN-77113402',items:[{offerId:'BL-TWS-A2',name:'TWS 蓝牙耳机 青春版',qty:1,price:1290}]},
 {no:'FBO-3301882-0006',shop:0,scheme:'FBO',status:'delivered',off:-10,created:'12-06 11:32',shipBy:'平台仓发货',tracking:'OZN-77062118',items:[{offerId:'BL-KBD-M1',name:'双模机械键盘 87 键',qty:1,price:3290}]},
 {no:'rFBS-7700211-0008',shop:1,scheme:'rFBS',status:'delivered',off:-11,created:'12-05 14:20',shipBy:'—',tracking:'CN-EX-97012',items:[{offerId:'MT-KIT-A1',name:'不锈钢厨房置物架 三层',qty:1,price:2390}]},
 {no:'rFBS-7700211-0009',shop:1,scheme:'rFBS',status:'delivered',off:-13,created:'12-03 09:46',shipBy:'—',tracking:'CN-EX-96775',items:[{offerId:'MT-KIT-A2',name:'硅胶厨具十件套',qty:1,price:1990}]},
 {no:'rFBS-7700211-0010',shop:1,scheme:'rFBS',status:'awaiting_approve',off:0,created:'12-16 08:12',shipBy:'剩余 21 小时',items:[{offerId:'MT-HOM-A2',name:'可折叠收纳箱 60L',qty:1,price:1490}]},
 {no:'rFBS-7700211-0011',shop:1,scheme:'rFBS',status:'delivering',off:-2,created:'12-14 13:05',shipBy:'—',tracking:'CN-EX-99034',items:[{offerId:'MT-HOM-A3',name:'加厚珊瑚绒毛毯 150×200',qty:2,price:1690}]},
 {no:'rFBS-7700211-0012',shop:1,scheme:'rFBS',status:'cancelled',off:-7,created:'12-09 17:30',shipBy:'—',cancelReason:'买家取消：地址填写错误',items:[{offerId:'MT-HOM-A4',name:'自动感应垃圾桶 12L',qty:1,price:2590}]},
 {no:'rFBS-7700211-0013',shop:1,scheme:'rFBS',status:'delivered',off:-15,created:'12-01 10:30',shipBy:'—',tracking:'CN-EX-96008',items:[{offerId:'MT-HOM-A1',name:'北欧风陶瓷花瓶 三件套',qty:1,price:2790}]},
 {no:'FBP-6600431-0005',shop:2,scheme:'FBP',status:'delivered',off:-6,created:'12-10 09:40',shipBy:'合作仓发货',tracking:'OZN-77080125',items:[{offerId:'BL-SNH-S1',name:'智能温湿度计 蓝牙款',qty:2,price:790}]},
 {no:'FBP-6600431-0006',shop:2,scheme:'FBP',status:'delivered',off:-10,created:'12-06 15:10',shipBy:'合作仓发货',tracking:'OZN-77060311',items:[{offerId:'BL-LMP-R1',name:'充电式护眼台灯',qty:1,price:2290}]},
 {no:'FBP-6600431-0007',shop:2,scheme:'FBP',status:'returned',off:-5,created:'12-11 10:22',shipBy:'合作仓发货',tracking:'OZN-77090078',items:[{offerId:'BL-LED-D1',name:'LED 化妆镜带灯',qty:1,price:1890}]},
 {no:'FBP-6600431-0008',shop:2,scheme:'FBP',status:'delivering',off:-1,created:'12-15 11:50',shipBy:'合作仓已发货',tracking:'OZN-77110566',items:[{offerId:'BL-LMP-R1',name:'充电式护眼台灯',qty:1,price:2290}]}
)

// —— 退货（rFBS /v2/returns/rfbs/list · FBO / FBS /v1/returns/list）——
// rFBS：待决策 →（verify 接受）运输中 →（receive-return 确认收货）已入库 →（return-money 退款）已退款；拒绝 → 已拒绝
// FBS：运输中 →（确认入库，可选回补库存）已入库 →（退款）已退款；FBO / FBP 由平台仓 / 合作仓入库后自动退款
const ozReturnSeed=[
 {id:'RET-900112',posting:'rFBS-7700211-0005',shop:1,scheme:'rFBS',reason:'买家七天无理由',status:'待决策',amount:2390,day:'12-15'},
 {id:'RET-900115',posting:'rFBS-7700211-0007',shop:1,scheme:'rFBS',reason:'与描述不符',status:'待决策',amount:1990,day:'12-16'},
 {id:'RET-900108',posting:'FBP-6600431-0004',shop:2,scheme:'FBP',reason:'商品破损（运输）',status:'已入库',amount:1890,day:'12-12',restock:true,note:'平台仓入库后自动退款，已回补库存'},
 {id:'RET-900101',posting:'FBS-5510012-0006',shop:0,scheme:'FBS',reason:'买家不想要了',status:'已入库',amount:2190,day:'12-14',note:'退货已到仓，待确认回补库存并退款'},
 {id:'RET-900097',posting:'rFBS-7700211-0004',shop:1,scheme:'rFBS',reason:'与描述不符',status:'已退款',amount:1690,day:'12-10'},
 {id:'RET-900090',posting:'FBS-5510012-0005',shop:0,scheme:'FBS',reason:'买家七天无理由',status:'运输中',amount:2490,day:'12-16'},
 {id:'RET-900085',posting:'rFBS-7700211-0002',shop:1,scheme:'rFBS',reason:'买家七天无理由',status:'已拒绝',amount:1490,day:'12-09',note:'拒绝原因：商品已使用 / 影响二次销售'}
]

// 第 117 轮：扩池退货（9 条 → 共 16 条，补齐待决策 / 运输中 / 已入库 / 已退款 / 已拒绝多页样本）
ozReturnSeed.push(
 {id:'RET-900121',posting:'rFBS-7700211-0008',shop:1,scheme:'rFBS',reason:'买家七天无理由',status:'待决策',amount:2390,day:'12-15'},
 {id:'RET-900122',posting:'rFBS-7700211-0009',shop:1,scheme:'rFBS',reason:'与描述不符',status:'待决策',amount:1990,day:'12-16'},
 {id:'RET-900123',posting:'FBS-5510012-0009',shop:0,scheme:'FBS',reason:'商品有瑕疵',status:'已入库',amount:2190,day:'12-11',restock:true,note:'退货已到仓，已回补库存，待登记退款'},
 {id:'RET-900124',posting:'FBS-5510012-0014',shop:0,scheme:'FBS',reason:'买家七天无理由',status:'运输中',amount:690,day:'12-16'},
 {id:'RET-900120',posting:'FBS-5510012-0015',shop:0,scheme:'FBS',reason:'尺寸不合适',status:'已退款',amount:1290,day:'12-08'},
 {id:'RET-900119',posting:'FBP-6600431-0006',shop:2,scheme:'FBP',reason:'商品破损（运输）',status:'已入库',amount:2290,day:'12-09',restock:true,note:'平台仓入库后自动退款，已回补库存'},
 {id:'RET-900117',posting:'FBP-6600431-0007',shop:2,scheme:'FBP',reason:'买家不想要了',status:'已退款',amount:1890,day:'12-12'},
 {id:'RET-900114',posting:'FBS-5510012-0016',shop:0,scheme:'FBS',reason:'买家拍错',status:'已拒绝',amount:1490,day:'12-05',note:'拒绝原因：商品已使用 / 影响二次销售'},
 {id:'RET-900111',posting:'rFBS-7700211-0013',shop:1,scheme:'rFBS',reason:'与描述不符',status:'已退款',amount:2790,day:'12-06'}
)

// —— 仓库与配送方式 ——
// FBO 平台仓来自 /v1/warehouse/fbo/list（集群 /v1/cluster/list）；FBS / rFBS 卖家仓来自 /v2/warehouse/list，配送方式 /v2/delivery-method/list；
// FBP 合作仓来自 /v1/fbp/warehouse/list。FBO 仓库存由平台管理（只读），补货走 FBO 供货单；截单时间只对 FBS / rFBS 卖家仓有意义。
const ozWarehouseSeed=[
 {id:'WH-HOR',shop:0,name:'Хоругвино 平台仓',kind:'FBO',city:'莫斯科州',address:'Московская обл., г. Хоругвино（Ozon 平台仓）',active:true,methods:['Ozon 物流 · 标准','Ozon 物流 · 大件']},
 {id:'WH-ELU',shop:0,name:'Электроугли 平台仓',kind:'FBO',city:'莫斯科州',address:'Московская обл., г. Электроугли（Ozon 平台仓）',active:true,methods:['Ozon 物流 · 标准']},
 {id:'WH-FBS1',shop:0,name:'FBS 莫斯科一号仓',kind:'FBS',city:'莫斯科',address:'Москва, ул. Складская 12',active:true,cutoff:'14:00',methods:['自送分拣中心','快递揽收（Courier）']},
 {id:'WH-FBS2',shop:0,name:'FBS 圣彼得堡二号仓',kind:'FBS',city:'圣彼得堡',address:'Санкт-Петербург, пр. Обуховской Обороны 76',active:true,cutoff:'12:00',methods:['自送分拣中心']},
 {id:'WH-CN1',shop:1,name:'中国直发仓（义乌）',kind:'rFBS',city:'浙江义乌',address:'浙江省义乌市福田街道物流园 3 号库',active:true,cutoff:'18:00',methods:['Ozon 合作物流 · 邮政小包','Ozon 合作物流 · CDEK']},
 {id:'WH-FBP1',shop:2,name:'FBP 东莞合作仓',kind:'FBP',city:'广东东莞',address:'广东省东莞市虎门镇（Ozon 合作仓）',active:true,methods:['Ozon 跨境物流 · 标准']}
]

// —— FBO / FBP 供货单（草稿 → 供货单 → 货位 → 时间窗 → 通行证 / 运输 → 交接） ——
// lines 为供货商品清单（offerId + 件数，units / sku 由 lines 派生）；cargo 为货位数（箱 / 托盘，/v1/cargoes/create）；
// driver 为进仓司机与车辆信息（/v1/supply-order/pass/create，预约后提交）
const ozSupplySeed=[
 {id:'OW-3001',shop:0,wh:'WH-HOR',status:'待预约时间窗',cargo:2,created:'12-15',timeslot:'—',note:'冬季耳机 + 充电配件补货',lines:[{offerId:'BL-TWS-A1',qty:120},{offerId:'BL-TWS-A2',qty:60},{offerId:'BL-CHG-65W',qty:90},{offerId:'BL-CBL-C1',qty:60},{offerId:'BL-PWB-20K',qty:50},{offerId:'BL-MSE-W1',qty:40}]},
 {id:'OW-3002',shop:0,wh:'WH-ELU',status:'已预约',cargo:1,created:'12-13',timeslot:'12-18 10:00–12:00',note:'扩展坞 + 线材小批补货',lines:[{offerId:'BL-HUB-7',qty:80},{offerId:'BL-MSE-W1',qty:60},{offerId:'BL-CBL-C1',qty:40}]},
 {id:'OW-3003',shop:0,wh:'WH-HOR',status:'运输中',cargo:3,created:'12-08',timeslot:'12-11 09:00–11:00',note:'12 月常规补货',driver:{name:'Сергей Иванов',plate:'М123ОР77',phone:'+7 916 000-12-34'},lines:[{offerId:'BL-TWS-A1',qty:160},{offerId:'BL-TWS-A2',qty:80},{offerId:'BL-CHG-65W',qty:120},{offerId:'BL-CBL-C1',qty:100},{offerId:'BL-PWB-20K',qty:60},{offerId:'BL-HUB-7',qty:80},{offerId:'BL-MSE-W1',qty:40}]},
 {id:'OW-3004',shop:0,wh:'WH-HOR',status:'草稿',cargo:1,created:'12-16',timeslot:'—',note:'备选草稿：耳机补货',lines:[{offerId:'BL-TWS-A1',qty:100},{offerId:'BL-TWS-A2',qty:60},{offerId:'BL-CHG-65W',qty:60},{offerId:'BL-MSE-W1',qty:40}]},
 {id:'OW-3011',shop:2,wh:'WH-FBP1',status:'已交接',cargo:2,created:'12-05',timeslot:'12-07 14:00–16:00',note:'美妆工具合作仓补货',lines:[{offerId:'BL-LED-D1',qty:120},{offerId:'BL-SNH-S1',qty:100},{offerId:'BL-LMP-R1',qty:80}]},
 // 第 109 轮：已取消样本（/v1/supply-order/cancel，取消后不计入在途、不再推进）
 {id:'OW-3012',shop:0,wh:'WH-ELU',status:'已取消',cargo:1,created:'12-06',timeslot:'12-09 10:00–12:00',cancelledAt:'12-07 16:20',note:'原时间窗与到仓车辆冲突，已取消后重新建草稿',lines:[{offerId:'BL-HUB-7',qty:40},{offerId:'BL-MSE-W1',qty:30}]}
]

// —— 平台活动（来自 Ozon 的促销 · /v1/actions）：members = 已加入商品（/v1/actions/products），autoAdd = 自动加入清单（/v1/actions/auto-add/products/*） ——
const ozActionSeed=[
 {id:'ACT-6901',name:'冬季大促 · 12.12 返场',discount:.20,from:'12-15',to:'12-22',status:'进行中',auto:true,idx:'有利',note:'自动加入已开启：价格指数有利 / 中等的商品会被平台自动加入并改价（活动价不低于促销限制）',
  members:[{shop:0,offerId:'BL-TWS-A1',price:1752,stock:40,at:'12-15 10:02'},{shop:0,offerId:'BL-TWS-A2',price:1050,stock:30,at:'12-15 10:02'},{shop:1,offerId:'MT-HOM-A1',price:2232,stock:40,at:'12-15 11:20'},{shop:1,offerId:'MT-KIT-A2',price:1592,stock:35,at:'12-15 11:20'},{shop:2,offerId:'BL-LED-D1',price:1512,stock:20,at:'12-15 14:08'}],
  autoAdd:[{shop:0,offerId:'BL-PWB-20K',price:2100},{shop:1,offerId:'MT-HOM-A6',price:1032},{shop:1,offerId:'MT-HOM-A2',price:1192},{shop:2,offerId:'BL-SNH-S1',price:632},{shop:2,offerId:'BL-SNH-S2',price:552}]},
 {id:'ACT-6902',name:'新年家居季',discount:.15,from:'12-20',to:'01-10',status:'即将开始',auto:false,idx:'中等',note:'报名需勾选候选商品，活动价不得低于促销限制（清仓活动除外）',members:[],autoAdd:[]},
 {id:'ACT-6903',name:'黑五 11.28',discount:.35,from:'11-24',to:'12-01',status:'已结束',auto:true,idx:'有利',note:'已结束活动仅可查看结果，不可再报名或修改',clear:true,
  members:[{shop:0,offerId:'BL-TWS-A1',price:1424,stock:20,at:'11-24 09:30'},{shop:1,offerId:'MT-HOM-A1',price:1814,stock:25,at:'11-24 09:30'},{shop:2,offerId:'BL-LED-D1',price:1229,stock:12,at:'11-24 10:15'}],autoAdd:[]},
 {id:'ACT-6904',name:'电子品类周',discount:.15,from:'12-16',to:'12-19',status:'进行中',auto:true,idx:'中等',note:'部分类目限购 2 件；与冬季大促返场同期，重叠商品买家端取最低价',
  members:[{shop:0,offerId:'BL-CHG-65W',price:841,stock:20,at:'12-16 09:10'},{shop:0,offerId:'BL-MSE-W1',price:586,stock:10,at:'12-16 09:10'},{shop:0,offerId:'BL-HUB-7',price:1606,stock:15,at:'12-16 09:12'},{shop:0,offerId:'BL-TWS-A2',price:1096,stock:20,at:'12-16 09:14'},{shop:1,offerId:'MT-KIT-A2',price:1691,stock:20,at:'12-16 09:20'},{shop:2,offerId:'BL-SNH-S1',price:671,stock:30,at:'12-16 09:25'}],
  autoAdd:[{shop:0,offerId:'BL-TWS-A1',price:1862},{shop:0,offerId:'BL-KBD-M3',price:3902}]},
 {id:'ACT-6905',name:'清仓特卖 · 库存清仓',discount:.40,from:'12-10',to:'12-31',status:'进行中',auto:false,idx:'不利',clear:true,note:'清仓活动不受促销限制约束，活动价可低于最低价',
  members:[{shop:0,offerId:'BL-CBL-C1',price:234,stock:60,at:'12-10 15:40'},{shop:1,offerId:'MT-HOM-A3',price:1014,stock:30,at:'12-10 16:05'},{shop:2,offerId:'BL-LMP-R1',price:1374,stock:26,at:'12-10 16:22'}],autoAdd:[]}
]
// —— 我的促销（卖家自建 · /v1/seller-actions/*）：5 种机制 = 折扣 / 订单总额折扣 / 促销码 / 多级满额 / 免息分期 ——
// audience: {type:'all'|'segments'|'list', val}；geo 空数组 = 全部城市 / 全部仓库；codes 仅「促销码」机制使用
const ozPromoSeed=[
 {id:'SP-5001',shop:0,name:'TWS 耳机限时 12% 折扣',mech:'折扣',discount:.12,from:'12-16',to:'12-23',status:'进行中',items:['BL-TWS-A1','BL-TWS-A2'],audience:{type:'all',val:''},geo:{cities:[],warehouses:[]},stats:{gmv:184200,orders:96,buyers:88},created:'12-15'},
 {id:'SP-5002',shop:0,name:'充电配件 8% 折扣',mech:'折扣',discount:.08,from:'12-10',to:'12-20',status:'进行中',items:['BL-PWB-20K','BL-HUB-7','BL-CHG-65W'],audience:{type:'all',val:''},geo:{cities:[],warehouses:[]},stats:{gmv:96300,orders:41,buyers:39},created:'12-09'},
 {id:'SP-5011',shop:1,name:'家居摆设 9 折',mech:'折扣',discount:.10,from:'12-14',to:'12-24',status:'进行中',items:['MT-HOM-A1','MT-HOM-A2','MT-HOM-A6'],audience:{type:'all',val:''},geo:{cities:[],warehouses:[]},stats:{gmv:132800,orders:58,buyers:55},created:'12-13'},
 {id:'SP-5012',shop:1,name:'满 3000 ₽ 再减 10%',mech:'订单总额折扣',discount:.10,amount:0,threshold:3000,from:'12-15',to:'12-31',status:'进行中',items:['MT-HOM-A3','MT-KTR-A1'],audience:{type:'all',val:''},geo:{cities:[],warehouses:[]},stats:{gmv:74500,orders:22,buyers:21},created:'12-14'},
 {id:'SP-5013',shop:2,name:'美妆工具 5% 促销码',mech:'促销码',discount:.05,amount:0,threshold:0,from:'12-15',to:'12-30',status:'进行中',items:['BL-LED-D1','BL-SNH-S1','BL-LMP-R1'],codes:[{code:'BEAUTY5',used:8,once:false,hidden:false}],audience:{type:'segments',val:'美妆工具复购人群'},geo:{cities:[],warehouses:[]},stats:{gmv:21300,orders:11,buyers:10},created:'12-14'},
 {id:'SP-5014',shop:0,name:'冬季满 2000 ₽ 减 15%',mech:'促销码',discount:.15,amount:0,threshold:2000,from:'12-10',to:'12-31',status:'进行中',items:['BL-TWS-A1','BL-KBD-M3'],codes:[{code:'WINTER15',used:37,once:false,hidden:false}],audience:{type:'all',val:''},geo:{cities:[],warehouses:[]},stats:{gmv:118600,orders:34,buyers:33},created:'12-09'},
 {id:'SP-5015',shop:1,name:'家居专享 9 折码',mech:'促销码',discount:.10,amount:0,threshold:0,from:'12-01',to:'12-20',status:'进行中',items:['MT-HOM-A1','MT-HOM-A2'],codes:[{code:'HOME10',used:112,once:true,hidden:false}],audience:{type:'list',val:'老客名单 · 12 月家居专场'},geo:{cities:[],warehouses:[]},stats:{gmv:208900,orders:102,buyers:102},created:'11-30'},
 {id:'SP-5016',shop:0,name:'年末阶梯满减',mech:'多级满额',discount:.15,from:'12-16',to:'12-31',status:'进行中',items:['BL-TWS-A1','BL-KBD-M3','BL-PWB-20K'],levels:[{amount:2000,discount:.05},{amount:4000,discount:.10},{amount:7000,discount:.15}],audience:{type:'all',val:''},geo:{cities:['莫斯科','圣彼得堡'],warehouses:['Хоругвино 平台仓']},stats:{gmv:152400,orders:47,buyers:45},created:'12-15'},
 {id:'SP-5017',shop:1,name:'大件家居 6 期免息',mech:'免息分期',discount:0,months:6,from:'12-20',to:'01-20',status:'待开始',items:['MT-KTR-A1','MT-HOM-A1'],audience:{type:'all',val:''},geo:{cities:[],warehouses:[]},stats:{gmv:0,orders:0,buyers:0},created:'12-16'},
 {id:'SP-5018',shop:2,name:'12.12 美妆预热 85 折',mech:'折扣',discount:.15,from:'12-01',to:'12-10',status:'已结束',items:['BL-LED-D1','BL-SNH-S1'],audience:{type:'all',val:''},geo:{cities:[],warehouses:[]},stats:{gmv:89300,orders:52,buyers:48},created:'11-29'},
 {id:'SP-5019',shop:0,name:'鼠标线材 9 折（暂停）',mech:'折扣',discount:.10,from:'12-10',to:'12-31',status:'已暂停',items:['BL-MSE-W1','BL-CBL-C1'],audience:{type:'all',val:''},geo:{cities:[],warehouses:[]},stats:{gmv:12400,orders:19,buyers:19},created:'12-09'},
 {id:'SP-5020',shop:1,name:'黑五预热 8 折',mech:'折扣',discount:.20,from:'11-15',to:'11-23',status:'已归档',items:['MT-HOM-A3','MT-HOM-A6'],audience:{type:'all',val:''},geo:{cities:[],warehouses:[]},stats:{gmv:42600,orders:24,buyers:23},created:'11-14'},
 {id:'SP-5021',shop:2,name:'美妆节满 1500 ₽ 立减 200 ₽',mech:'促销码',discount:0,amount:200,threshold:1500,from:'12-16',to:'12-31',status:'进行中',items:['BL-LED-D1','BL-LMP-R1'],codes:[{code:'BEAUTY200',used:14,once:false,hidden:false}],audience:{type:'all',val:''},geo:{cities:['莫斯科','圣彼得堡','新西伯利亚'],warehouses:[]},stats:{gmv:64200,orders:28,buyers:27},created:'12-15'},
 {id:'SP-5022',shop:1,name:'新春礼遇码（隐藏 · 仅定向）',mech:'促销码',discount:.12,amount:0,threshold:0,from:'12-12',to:'12-31',status:'已暂停',items:['MT-HOM-A2','MT-HOM-A6'],codes:[{code:'SPRING12',used:3,once:true,hidden:true}],audience:{type:'list',val:'VIP 老客名单 · 12 月定向'},geo:{cities:[],warehouses:[]},stats:{gmv:8600,orders:3,buyers:3},created:'12-11'},
 {id:'SP-5023',shop:2,name:'美妆工具 12% 折扣',mech:'折扣',discount:.12,from:'12-10',to:'12-25',status:'已暂停',items:['BL-LED-D1','BL-LMP-R1'],audience:{type:'all',val:''},geo:{cities:[],warehouses:[]},stats:{gmv:31400,orders:16,buyers:15},created:'12-09'},
 {id:'SP-5024',shop:2,name:'美妆个护 3 期免息',mech:'免息分期',discount:0,months:3,from:'12-25',to:'01-15',status:'待开始',items:['BL-LED-D1','BL-SNH-S1'],audience:{type:'all',val:''},geo:{cities:[],warehouses:[]},stats:{gmv:0,orders:0,buyers:0},created:'12-16'},
 {id:'SP-5025',shop:1,name:'家居阶梯满减',mech:'多级满额',discount:.15,from:'12-16',to:'12-31',status:'进行中',items:['MT-HOM-A1','MT-HOM-A3','MT-KTR-A1'],levels:[{amount:3000,discount:.05},{amount:6000,discount:.10},{amount:9000,discount:.15}],audience:{type:'all',val:''},geo:{cities:[],warehouses:[]},stats:{gmv:98400,orders:31,buyers:30},created:'12-15'},
 {id:'SP-5026',shop:0,name:'双 11 预热码（已结束）',mech:'促销码',discount:.15,amount:0,threshold:0,from:'11-05',to:'11-12',status:'已结束',items:['BL-TWS-A1','BL-CHG-65W'],codes:[{code:'DOUBLE11',used:86,once:false,hidden:false}],audience:{type:'all',val:''},geo:{cities:[],warehouses:[]},stats:{gmv:236500,orders:134,buyers:128},created:'11-04'},
 // —— 第 105 轮扩充：18 → 30（进行中 +4 / 待开始 +2 / 已暂停 +2 / 已结束 +2 / 已归档 +2；促销码 6 → 10）——
 {id:'SP-5027',shop:0,name:'键鼠配件 12% 折扣',mech:'折扣',discount:.12,from:'12-16',to:'12-28',status:'进行中',items:['BL-KBD-M3','BL-MSE-W1'],audience:{type:'all',val:''},geo:{cities:[],warehouses:[]},stats:{gmv:48200,orders:21,buyers:20},created:'12-15'},
 {id:'SP-5028',shop:0,name:'年末礼遇 满 2500 ₽ 减 500 ₽',mech:'促销码',discount:0,amount:500,threshold:2500,from:'12-16',to:'12-31',status:'进行中',items:['BL-TWS-A1','BL-KBD-M3','BL-CHG-65W'],codes:[{code:'GIFT10',used:22,once:false,hidden:false}],audience:{type:'all',val:''},geo:{cities:['莫斯科','圣彼得堡'],warehouses:[]},stats:{gmv:88400,orders:19,buyers:19},created:'12-15'},
 {id:'SP-5029',shop:1,name:'厨具阶梯满减',mech:'多级满额',discount:.15,from:'12-16',to:'12-31',status:'进行中',items:['MT-KIT-A1','MT-KIT-A2'],levels:[{amount:2000,discount:.05},{amount:5000,discount:.10},{amount:8000,discount:.15}],audience:{type:'all',val:''},geo:{cities:[],warehouses:[]},stats:{gmv:61200,orders:24,buyers:23},created:'12-15'},
 {id:'SP-5030',shop:2,name:'灯具台灯 15% 折扣',mech:'折扣',discount:.15,from:'12-14',to:'12-27',status:'进行中',items:['BL-LMP-R1','BL-LED-D1'],audience:{type:'all',val:''},geo:{cities:[],warehouses:[]},stats:{gmv:39800,orders:17,buyers:16},created:'12-13'},
 {id:'SP-5031',shop:1,name:'家居 1 月焕新码（预告）',mech:'促销码',discount:.10,amount:0,threshold:0,from:'12-28',to:'01-20',status:'待开始',items:['MT-HOM-A1','MT-HOM-A2'],codes:[{code:'HOME2027',used:0,once:false,hidden:false}],audience:{type:'all',val:''},geo:{cities:[],warehouses:[]},stats:{gmv:0,orders:0,buyers:0},created:'12-16'},
 {id:'SP-5032',shop:0,name:'数码 6 期免息（预告）',mech:'免息分期',discount:0,months:6,from:'12-26',to:'01-26',status:'待开始',items:['BL-TWS-A1','BL-KBD-M3'],audience:{type:'all',val:''},geo:{cities:[],warehouses:[]},stats:{gmv:0,orders:0,buyers:0},created:'12-16'},
 {id:'SP-5033',shop:0,name:'配件 12% 定向码（暂停）',mech:'促销码',discount:.12,amount:0,threshold:0,from:'12-12',to:'12-31',status:'已暂停',items:['BL-PWB-20K','BL-HUB-7'],codes:[{code:'TOOLS12',used:6,once:true,hidden:false}],audience:{type:'segments',val:'配件加购未下单人群'},geo:{cities:[],warehouses:[]},stats:{gmv:12600,orders:5,buyers:5},created:'12-11'},
 {id:'SP-5034',shop:2,name:'美妆仪表 10% 折扣（暂停）',mech:'折扣',discount:.10,from:'12-11',to:'12-26',status:'已暂停',items:['BL-LMP-R1','BL-SNH-S1'],audience:{type:'all',val:''},geo:{cities:[],warehouses:[]},stats:{gmv:18400,orders:9,buyers:9},created:'12-10'},
 {id:'SP-5035',shop:0,name:'12.12 返场码（已结束）',mech:'促销码',discount:.15,amount:0,threshold:0,from:'12-08',to:'12-14',status:'已结束',items:['BL-TWS-A1','BL-TWS-A2'],codes:[{code:'END15',used:128,once:false,hidden:false}],audience:{type:'all',val:''},geo:{cities:[],warehouses:[]},stats:{gmv:198000,orders:104,buyers:99},created:'12-07'},
 {id:'SP-5036',shop:1,name:'双 11 家居 8 折（已结束）',mech:'折扣',discount:.20,from:'11-08',to:'11-14',status:'已结束',items:['MT-HOM-A1','MT-HOM-A3','MT-KTR-A1'],audience:{type:'all',val:''},geo:{cities:[],warehouses:[]},stats:{gmv:156000,orders:88,buyers:84},created:'11-07'},
 {id:'SP-5037',shop:2,name:'黑五美妆 8 折（已归档）',mech:'折扣',discount:.20,from:'11-20',to:'11-30',status:'已归档',items:['BL-LED-D1','BL-LMP-R1'],audience:{type:'all',val:''},geo:{cities:[],warehouses:[]},stats:{gmv:77200,orders:46,buyers:44},created:'11-19'},
 {id:'SP-5038',shop:1,name:'满 5000 ₽ 减 12%（已归档）',mech:'订单总额折扣',discount:.12,amount:0,threshold:5000,from:'11-01',to:'11-12',status:'已归档',items:['MT-HOM-A2','MT-HOM-A4'],audience:{type:'all',val:''},geo:{cities:[],warehouses:[]},stats:{gmv:54300,orders:16,buyers:16},created:'10-31'}
]

// —— 发布任务（采集箱 → /v3/product/import 异步任务：提交 → task_id → /v1/product/import/info 查询 → 商品卡审核）
// Ozon 没有全球商品层：一份草稿归属一家店，一次提交 = 一条发布任务（一店一任务），没有 Shopee 的按店拆子任务。
// status: 处理中 / 成功 / 失败 / 待核实（查询超时 RESULT_UNKNOWN，先重查再决定是否重发）；audit 为成功后的商品卡审核态。
// draftId 为空 = 当时是已发布草稿，进入发布记录后草稿已清理（只留任务留痕）。
const ozPublishSeed=[
 // 12-16 处理中 / 待核实（对应采集箱 4 份「发布中」草稿）
 {id:'PB-7101',shop:0,draftId:'OD-1004',offerId:'BL-KBD-M2',name:'68 键热插拔机械键盘',cat:'电子 / 键盘',status:'处理中',audit:'',sku:0,attempt:1,operator:'u2',createdAt:'2026-12-16 11:19',updatedAt:'2026-12-16 11:20',failReason:'',errorCode:''},
 {id:'PB-7102',shop:0,draftId:'OD-1009',offerId:'BL-EAR-S1',name:'运动挂耳式蓝牙耳机',cat:'电子 / 音频',status:'待核实',audit:'',sku:0,attempt:1,operator:'u2',createdAt:'2026-12-16 13:04',updatedAt:'2026-12-16 13:05',failReason:'',errorCode:'RESULT_UNKNOWN'},
 {id:'PB-7103',shop:0,draftId:'OD-1010',offerId:'BL-HOM-T3',name:'桌面抽屉收纳盒 三层',cat:'家居 / 收纳',status:'待核实',audit:'',sku:0,attempt:1,operator:'u1',createdAt:'2026-12-16 13:04',updatedAt:'2026-12-16 13:05',failReason:'',errorCode:'RESULT_UNKNOWN'},
 {id:'PB-7104',shop:1,draftId:'OD-1011',offerId:'MT-KIT-P2',name:'麦饭石不粘炒锅 28cm',cat:'家居 / 厨具',status:'处理中',audit:'',sku:0,attempt:1,operator:'u1',createdAt:'2026-12-16 13:06',updatedAt:'2026-12-16 13:07',failReason:'',errorCode:''},
 // 12-15 失败（对应采集箱 5 份「发布失败」草稿）
 {id:'PB-7111',shop:1,draftId:'OD-1005',offerId:'MT-HOM-A5',name:'北欧风陶瓷花瓶 五件套',cat:'家居 / 装饰',status:'失败',audit:'',sku:0,attempt:1,operator:'u1',createdAt:'2026-12-15 17:19',updatedAt:'2026-12-15 17:36',failReason:'属性「材质」字典值不存在；主图含水印与促销文案',errorCode:'ATTR_DICT_VALUE_NOT_FOUND'},
 {id:'PB-7112',shop:0,draftId:'OD-1012',offerId:'BL-EAR-BC1',name:'骨传导运动耳机',cat:'电子 / 耳机',status:'失败',audit:'',sku:0,attempt:1,operator:'u2',createdAt:'2026-12-15 18:09',updatedAt:'2026-12-15 18:10',failReason:'属性「蓝牙版本」字典值不存在',errorCode:'ATTR_DICT_VALUE_NOT_FOUND'},
 {id:'PB-7113',shop:0,draftId:'OD-1013',offerId:'BL-KBD-W2',name:'无线薄膜键盘 104 键',cat:'电子 / 键盘',status:'失败',audit:'',sku:0,attempt:1,operator:'u1',createdAt:'2026-12-15 18:09',updatedAt:'2026-12-15 18:10',failReason:'主图尺寸小于 300×300 像素',errorCode:'IMAGE_TOO_SMALL'},
 {id:'PB-7114',shop:1,draftId:'OD-1014',offerId:'MT-HOM-A8',name:'北欧陶瓷花瓶 单只',cat:'家居 / 装饰',status:'失败',audit:'',sku:0,attempt:1,operator:'u2',createdAt:'2026-12-15 16:18',updatedAt:'2026-12-15 16:20',failReason:'缺失 EAC 认证文件（类目必填属性「认证证书」）',errorCode:'REQUIRED_ATTR_MISSING'},
 {id:'PB-7115',shop:2,draftId:'OD-1015',offerId:'BL-MIR-S2',name:'LED 补光化妆镜 小号',cat:'美妆 / 美妆工具',status:'失败',audit:'',sku:0,attempt:1,operator:'u1',createdAt:'2026-12-15 14:58',updatedAt:'2026-12-15 15:02',failReason:'重量 28.4 kg 超过所选物流方式上限；包装尺寸超限',errorCode:'WEIGHT_LIMIT_EXCEEDED'},
 // 成功（对应采集箱 5 份「已发布」草稿，审核态与在线商品商品卡一致）
 {id:'PB-7121',shop:2,draftId:'OD-1006',offerId:'BL-LED-D1',name:'LED 化妆镜带灯',cat:'美妆 / 美妆工具',status:'成功',audit:'已上架',sku:1820743301,attempt:1,operator:'u1',createdAt:'2026-12-12 16:09',updatedAt:'2026-12-13 15:05',failReason:'',errorCode:''},
 {id:'PB-7122',shop:0,draftId:'OD-1016',offerId:'BL-EAR-ANC2',name:'主动降噪头戴耳机',cat:'电子 / 耳机',status:'成功',audit:'审核中',sku:0,attempt:1,operator:'u2',createdAt:'2026-12-14 16:38',updatedAt:'2026-12-14 16:40',failReason:'',errorCode:''},
 {id:'PB-7123',shop:1,draftId:'OD-1017',offerId:'MT-HOM-A6',name:'可折叠布艺收纳筐 40L',cat:'家居 / 收纳',status:'成功',audit:'已上架',sku:1720382118,attempt:1,operator:'u1',createdAt:'2026-12-14 15:10',updatedAt:'2026-12-14 15:12',failReason:'',errorCode:''},
 {id:'PB-7124',shop:2,draftId:'OD-1018',offerId:'BL-KIT-C1',name:'陶瓷餐具十六件套',cat:'家居 / 厨具',status:'成功',audit:'审核中',sku:0,attempt:1,operator:'u1',createdAt:'2026-12-13 11:28',updatedAt:'2026-12-13 11:30',failReason:'',errorCode:''},
 {id:'PB-7125',shop:2,draftId:'OD-1019',offerId:'BL-LMP-R2',name:'充电式夹子阅读灯',cat:'家居 / 照明',status:'成功',audit:'被拒',sku:0,attempt:1,operator:'u1',createdAt:'2026-12-12 17:42',updatedAt:'2026-12-12 17:45',failReason:'',errorCode:''},
 // 历史留痕（草稿已清理，draftId 为空；覆盖 12-10 ~ 12-16 每天有量、3 家店、2 位提交人）
 {id:'PB-7131',shop:0,draftId:'',offerId:'BL-TWS-A1',name:'TWS 蓝牙耳机 Pro 降噪版',cat:'电子 / 耳机',status:'成功',audit:'已上架',sku:1620114901,attempt:1,operator:'u2',createdAt:'2026-12-10 09:40',updatedAt:'2026-12-10 09:44',failReason:'',errorCode:''},
 {id:'PB-7132',shop:1,draftId:'',offerId:'MT-HOM-A1',name:'北欧风陶瓷花瓶 三件套',cat:'家居 / 装饰',status:'成功',audit:'已上架',sku:1720382111,attempt:1,operator:'u1',createdAt:'2026-12-10 14:02',updatedAt:'2026-12-10 14:05',failReason:'',errorCode:''},
 {id:'PB-7133',shop:2,draftId:'',offerId:'BL-LMP-R1',name:'充电式护眼台灯',cat:'家居 / 照明',status:'成功',audit:'已上架',sku:1820743303,attempt:1,operator:'u1',createdAt:'2026-12-11 10:12',updatedAt:'2026-12-11 10:16',failReason:'',errorCode:''},
 {id:'PB-7134',shop:0,draftId:'',offerId:'BL-TWS-A2',name:'TWS 蓝牙耳机 青春版',cat:'电子 / 耳机',status:'成功',audit:'已上架',sku:1620114902,attempt:1,operator:'u2',createdAt:'2026-12-11 15:18',updatedAt:'2026-12-11 15:20',failReason:'',errorCode:''},
 {id:'PB-7135',shop:0,draftId:'',offerId:'BL-CHG-65W',name:'65W 氮化镓快充头 三口',cat:'电子 / 充电器',status:'成功',audit:'已上架',sku:1620114903,attempt:1,operator:'u2',createdAt:'2026-12-12 08:55',updatedAt:'2026-12-12 08:58',failReason:'',errorCode:''},
 {id:'PB-7136',shop:1,draftId:'',offerId:'MT-HOM-A2',name:'可折叠收纳箱 60L',cat:'家居 / 收纳',status:'成功',audit:'已上架',sku:1720382112,attempt:1,operator:'u1',createdAt:'2026-12-13 09:30',updatedAt:'2026-12-13 09:33',failReason:'',errorCode:''},
 {id:'PB-7137',shop:2,draftId:'',offerId:'BL-SNH-S1',name:'智能温湿度计 蓝牙款',cat:'家居 / 仪表',status:'成功',audit:'已上架',sku:1820743302,attempt:1,operator:'u1',createdAt:'2026-12-13 14:10',updatedAt:'2026-12-13 14:12',failReason:'',errorCode:''},
 {id:'PB-7138',shop:0,draftId:'',offerId:'BL-PWB-20K',name:'20000mAh 磁吸充电宝',cat:'电子 / 移动电源',status:'成功',audit:'已上架',sku:1620114905,attempt:1,operator:'u2',createdAt:'2026-12-14 08:38',updatedAt:'2026-12-14 08:40',failReason:'',errorCode:''},
 {id:'PB-7139',shop:1,draftId:'',offerId:'MT-KIT-A2',name:'硅胶厨具十件套',cat:'家居 / 厨具',status:'成功',audit:'已上架',sku:1720382115,attempt:1,operator:'u1',createdAt:'2026-12-14 16:20',updatedAt:'2026-12-14 16:22',failReason:'',errorCode:''},
 {id:'PB-7140',shop:2,draftId:'',offerId:'BL-SNH-S2',name:'迷你温湿度计 桌面款',cat:'家居 / 仪表',status:'成功',audit:'已上架',sku:1820743304,attempt:1,operator:'u1',createdAt:'2026-12-15 09:28',updatedAt:'2026-12-15 09:30',failReason:'',errorCode:''},
 {id:'PB-7141',shop:0,draftId:'',offerId:'BL-KBD-M3',name:'三模机械键盘 75 键',cat:'电子 / 键盘',status:'成功',audit:'已上架',sku:1620114911,attempt:2,operator:'u2',createdAt:'2026-12-15 11:02',updatedAt:'2026-12-15 14:40',failReason:'',errorCode:''},
 {id:'PB-7142',shop:1,draftId:'',offerId:'MT-KIT-A1',name:'不锈钢厨房置物架 三层',cat:'家居 / 厨房收纳',status:'成功',audit:'已上架',sku:1720382114,attempt:1,operator:'u1',createdAt:'2026-12-15 15:44',updatedAt:'2026-12-15 15:47',failReason:'',errorCode:''},
 {id:'PB-7143',shop:0,draftId:'',offerId:'BL-HUB-7',name:'七合一 Type-C 扩展坞',cat:'电子 / 扩展坞',status:'成功',audit:'已上架',sku:1620114906,attempt:1,operator:'u2',createdAt:'2026-12-16 09:10',updatedAt:'2026-12-16 09:12',failReason:'',errorCode:''},
 {id:'PB-7144',shop:1,draftId:'',offerId:'MT-KTR-A1',name:'陶瓷花器摆件 大号',cat:'家居 / 装饰',status:'成功',audit:'已上架',sku:1720382117,attempt:1,operator:'u1',createdAt:'2026-12-16 10:02',updatedAt:'2026-12-16 10:05',failReason:'',errorCode:''},
 {id:'PB-7145',shop:0,draftId:'',offerId:'BL-MSE-W1',name:'静音无线鼠标 充电款',cat:'电子 / 鼠标',status:'成功',audit:'已上架',sku:1620114908,attempt:1,operator:'u2',createdAt:'2026-12-16 10:40',updatedAt:'2026-12-16 10:42',failReason:'',errorCode:''},
 {id:'PB-7147',shop:2,draftId:'',offerId:'BL-MIR-S3',name:'LED 补光化妆镜 大号',cat:'美妆 / 美妆工具',status:'失败',audit:'',sku:0,attempt:1,operator:'u1',createdAt:'2026-12-13 11:08',updatedAt:'2026-12-13 11:10',failReason:'属性「色环」字典值不存在',errorCode:'ATTR_DICT_VALUE_NOT_FOUND'},
 {id:'PB-7148',shop:0,draftId:'',offerId:'BL-CBL-C2',name:'USB-C 编织快充线 1.5 米',cat:'电子 / 线材',status:'失败',audit:'',sku:0,attempt:1,operator:'u2',createdAt:'2026-12-12 13:20',updatedAt:'2026-12-12 13:22',failReason:'主图含水印与促销文案',errorCode:'IMAGE_POLICY_VIOLATION'},
 {id:'PB-7149',shop:1,draftId:'',offerId:'MT-HOM-A10',name:'折叠收纳凳',cat:'家居 / 收纳',status:'失败',audit:'',sku:0,attempt:1,operator:'u1',createdAt:'2026-12-11 11:05',updatedAt:'2026-12-11 11:07',failReason:'重量 26.5 kg 超过所选物流方式上限',errorCode:'WEIGHT_LIMIT_EXCEEDED'},
 // 第 95 轮补充：发布中（对应 OD-1044 ~ OD-1050，另 OD-1051 多规格由 ozSkuDraftSeed 生成 PB-7158）
 {id:'PB-7151',shop:0,draftId:'OD-1044',offerId:'BL-EAR-AN5',name:'半入耳降噪蓝牙耳机',cat:'电子 / 耳机',status:'处理中',audit:'',sku:0,attempt:1,operator:'u2',createdAt:'2026-12-16 13:09',updatedAt:'2026-12-16 13:10',failReason:'',errorCode:''},
 {id:'PB-7152',shop:0,draftId:'OD-1045',offerId:'BL-HOM-S6',name:'可叠加鞋盒 六只装',cat:'家居 / 收纳',status:'处理中',audit:'',sku:0,attempt:1,operator:'u1',createdAt:'2026-12-16 13:11',updatedAt:'2026-12-16 13:12',failReason:'',errorCode:''},
 {id:'PB-7153',shop:1,draftId:'OD-1046',offerId:'MT-HOM-V5',name:'几何玻璃花瓶 小号',cat:'家居 / 装饰',status:'处理中',audit:'',sku:0,attempt:1,operator:'u2',createdAt:'2026-12-16 13:07',updatedAt:'2026-12-16 13:08',failReason:'',errorCode:''},
 {id:'PB-7154',shop:2,draftId:'OD-1047',offerId:'BL-MKP-10',name:'便携睫毛夹 不锈钢款',cat:'美妆 / 美妆工具',status:'处理中',audit:'',sku:0,attempt:1,operator:'u1',createdAt:'2026-12-16 12:19',updatedAt:'2026-12-16 12:20',failReason:'',errorCode:''},
 {id:'PB-7155',shop:0,draftId:'OD-1048',offerId:'BL-CHG-22W',name:'22.5W 双口快充头',cat:'电子 / 充电器',status:'待核实',audit:'',sku:0,attempt:1,operator:'u2',createdAt:'2026-12-16 13:13',updatedAt:'2026-12-16 13:14',failReason:'',errorCode:'RESULT_UNKNOWN'},
 {id:'PB-7156',shop:1,draftId:'OD-1049',offerId:'MT-KIT-T1',name:'硅胶隔热垫 四件套',cat:'家居 / 厨具',status:'待核实',audit:'',sku:0,attempt:1,operator:'u1',createdAt:'2026-12-16 13:04',updatedAt:'2026-12-16 13:05',failReason:'',errorCode:'RESULT_UNKNOWN'},
 {id:'PB-7157',shop:2,draftId:'OD-1050',offerId:'BL-HOM-B4',name:'壁挂收纳袋 四格',cat:'家居 / 收纳',status:'待核实',audit:'',sku:0,attempt:1,operator:'u2',createdAt:'2026-12-16 12:30',updatedAt:'2026-12-16 12:31',failReason:'',errorCode:'RESULT_UNKNOWN'},
 // 第 95 轮补充：失败（对应 OD-1062 ~ OD-1068；前 3 条草稿仍有待完善项，重新发布前需先编辑）
 {id:'PB-7171',shop:0,draftId:'OD-1062',offerId:'BL-EAR-GM2',name:'电竞游戏耳机 7.1 声道',cat:'电子 / 耳机',status:'失败',audit:'',sku:0,attempt:1,operator:'u2',createdAt:'2026-12-15 18:18',updatedAt:'2026-12-15 18:20',failReason:'属性「蓝牙版本」字典值不存在',errorCode:'ATTR_DICT_VALUE_NOT_FOUND'},
 {id:'PB-7172',shop:0,draftId:'OD-1063',offerId:'BL-KBD-W5',name:'无线机械键盘 87 键',cat:'电子 / 键盘',status:'失败',audit:'',sku:0,attempt:1,operator:'u1',createdAt:'2026-12-15 18:12',updatedAt:'2026-12-15 18:15',failReason:'主图含水印与促销文案',errorCode:'IMAGE_POLICY_VIOLATION'},
 {id:'PB-7173',shop:1,draftId:'OD-1064',offerId:'MT-HOM-A14',name:'折叠收纳箱 100L',cat:'家居 / 收纳',status:'失败',audit:'',sku:0,attempt:1,operator:'u2',createdAt:'2026-12-15 16:38',updatedAt:'2026-12-15 16:40',failReason:'重量 26.8 kg 超过所选物流方式上限',errorCode:'WEIGHT_LIMIT_EXCEEDED'},
 {id:'PB-7174',shop:2,draftId:'OD-1065',offerId:'BL-CHG-65W3',name:'65W 三口氮化镓充电头',cat:'电子 / 充电器',status:'失败',audit:'',sku:0,attempt:1,operator:'u1',createdAt:'2026-12-15 15:08',updatedAt:'2026-12-15 15:10',failReason:'缺失 EAC 认证文件（类目必填属性「认证证书」）',errorCode:'REQUIRED_ATTR_MISSING'},
 {id:'PB-7175',shop:2,draftId:'OD-1066',offerId:'BL-MIR-T1',name:'LED 补光化妆镜 台式',cat:'美妆 / 美妆工具',status:'失败',audit:'',sku:0,attempt:1,operator:'u2',createdAt:'2026-12-15 14:42',updatedAt:'2026-12-15 14:45',failReason:'主图尺寸小于 300×300 像素',errorCode:'IMAGE_TOO_SMALL'},
 {id:'PB-7176',shop:1,draftId:'OD-1067',offerId:'MT-HOM-A15',name:'仿陶花瓶 高款',cat:'家居 / 装饰',status:'失败',audit:'',sku:0,attempt:1,operator:'u1',createdAt:'2026-12-15 14:26',updatedAt:'2026-12-15 14:30',failReason:'属性「材质」字典值不存在',errorCode:'ATTR_DICT_VALUE_NOT_FOUND'},
 {id:'PB-7177',shop:0,draftId:'OD-1068',offerId:'BL-SPK-P1',name:'蓝牙音箱 桌面款',cat:'电子 / 音频',status:'失败',audit:'',sku:0,attempt:1,operator:'u2',createdAt:'2026-12-15 16:28',updatedAt:'2026-12-15 16:30',failReason:'平台限流，任务未受理，请稍后重新发布',errorCode:'TOO_MANY_REQUESTS'},
 // 第 95 轮补充：成功（对应 OD-1069 ~ OD-1075；审核态与在线商品商品卡一致：已上架 4 / 审核中 2 / 被拒 1）
 {id:'PB-7181',shop:0,draftId:'OD-1069',offerId:'BL-EAR-LITE',name:'轻量入耳式蓝牙耳机',cat:'电子 / 耳机',status:'成功',audit:'已上架',sku:1620114912,attempt:1,operator:'u2',createdAt:'2026-12-13 15:16',updatedAt:'2026-12-13 15:20',failReason:'',errorCode:''},
 {id:'PB-7182',shop:0,draftId:'OD-1070',offerId:'BL-CHG-33W',name:'33W 氮化镓充电头 单口',cat:'电子 / 充电器',status:'成功',audit:'已上架',sku:1620114913,attempt:1,operator:'u1',createdAt:'2026-12-12 16:26',updatedAt:'2026-12-12 16:30',failReason:'',errorCode:''},
 {id:'PB-7183',shop:1,draftId:'OD-1071',offerId:'MT-HOM-A11',name:'可折叠储物柜 三层',cat:'家居 / 收纳',status:'成功',audit:'已上架',sku:1720382119,attempt:1,operator:'u1',createdAt:'2026-12-12 14:02',updatedAt:'2026-12-12 14:05',failReason:'',errorCode:''},
 {id:'PB-7184',shop:2,draftId:'OD-1072',offerId:'BL-MIR-L2',name:'LED 补光化妆镜 大号',cat:'美妆 / 美妆工具',status:'成功',audit:'已上架',sku:1820743305,attempt:1,operator:'u2',createdAt:'2026-12-11 16:40',updatedAt:'2026-12-11 16:45',failReason:'',errorCode:''},
 {id:'PB-7185',shop:1,draftId:'OD-1073',offerId:'MT-KIT-R3',name:'厨房多层置物架 加厚款',cat:'家居 / 厨具',status:'成功',audit:'审核中',sku:0,attempt:1,operator:'u1',createdAt:'2026-12-15 11:27',updatedAt:'2026-12-15 11:30',failReason:'',errorCode:''},
 {id:'PB-7186',shop:0,draftId:'OD-1074',offerId:'BL-EAR-SP1',name:'开放式运动耳机 S1',cat:'电子 / 耳机',status:'成功',audit:'被拒',sku:0,attempt:1,operator:'u2',createdAt:'2026-12-14 13:36',updatedAt:'2026-12-14 13:40',failReason:'',errorCode:''},
 {id:'PB-7187',shop:2,draftId:'OD-1075',offerId:'BL-HOM-V4',name:'陶瓷花瓶摆件 两件套',cat:'家居 / 装饰',status:'成功',audit:'审核中',sku:0,attempt:1,operator:'u1',createdAt:'2026-12-15 17:15',updatedAt:'2026-12-15 17:20',failReason:'',errorCode:''}
]

// —— 模板（本地模板，Ozon Seller API 无模板级 CRUD）：商品模板按引用槽组合 物流 / 定价 / 尺码表模板，只存 id 不存副本
// 作用域 scope = 适用类目（空 = 不限）× 适用店铺（空 = 全部店铺）；模板是商品骨架，只能「创建商品」生成采集箱草稿（每店 1 份），不回写已发布商品卡
const ozTplSeed=[
 // 商品模板 9（TP-101 ~ TP-109：1 条停用做对照，TP-109 为服装类目 + 尺码表演示）
 {id:'TP-101',type:'product',name:'数码配件 · 标准跨境模板',status:'active',version:2,scope:{cat:'',shops:[]},title:'便携数码配件',desc:'<p>轻小件数码配件，Ozon 标准包装发货。</p>',brand:'Нет бренда',attrs:{},tier:[],skus:[{spec:'',offerId:'',cost:35,price:0}],images:['img_tpl_digi_1','img_tpl_digi_2'],price:0,oldPrice:0,minPrice:0,stock:0,weight:.3,dim:{l:20,w:12,h:5},warehouseId:'',logisticsTplId:'TP-201',pricingTplId:'TP-301',sizeChartTplId:'',offerPrefix:'DIGI',updatedAt:'2026-12-12 10:00',by:'u1'},
 {id:'TP-102',type:'product',name:'家居小件 · 标准物流+定价',status:'active',version:1,scope:{cat:'',shops:[]},title:'家居小件',desc:'<p>家居收纳 / 装饰小件，FBS 仓发货。</p>',brand:'Нет бренда',attrs:{},tier:[],skus:[{spec:'',offerId:'',cost:28,price:0}],images:['img_tpl_home_1'],price:0,oldPrice:0,minPrice:0,stock:0,weight:.3,dim:{l:20,w:12,h:5},warehouseId:'',logisticsTplId:'TP-201',pricingTplId:'TP-301',sizeChartTplId:'',offerPrefix:'HOME',updatedAt:'2026-12-13 15:30',by:'u2'},
 {id:'TP-103',type:'product',name:'蓝牙耳机 · 含属性与颜色规格',status:'active',version:1,scope:{cat:'电子 / 耳机',shops:[]},title:'TWS 蓝牙耳机 ANC 主动降噪',desc:'<p>蓝牙 5.3 入耳式耳机，支持主动降噪。</p><ul><li>颜色：曜石黑 / 云雾白</li><li>含充电盒与三副耳塞</li></ul>',brand:'Нет бренда',attrs:{'适用人群':'成人','蓝牙版本':'蓝牙 5.3'},tier:[{name:'颜色',options:['曜石黑','云雾白']}],skus:[{tiers:['曜石黑'],spec:'曜石黑',offerId:'',cost:48,price:0},{tiers:['云雾白'],spec:'云雾白',offerId:'',cost:48,price:0}],images:['img_tpl_tws_1','img_tpl_tws_2','img_tpl_tws_3'],price:0,oldPrice:0,minPrice:0,stock:0,weight:.3,dim:{l:20,w:12,h:5},warehouseId:'',logisticsTplId:'TP-201',pricingTplId:'TP-301',sizeChartTplId:'',offerPrefix:'TWS',updatedAt:'2026-12-14 09:20',by:'u1'},
 {id:'TP-104',type:'product',name:'氮化镓充电器 · 含认证属性',status:'active',version:1,scope:{cat:'电子 / 充电器',shops:[]},title:'氮化镓快充头',desc:'<p>带 EAC 认证的氮化镓充电头，附接口数量与功率。</p>',brand:'Нет бренда',attrs:{'功率 (W)':'30','接口数量':'2','认证证书':'EAC-2026-0418'},tier:[],skus:[{spec:'',offerId:'',cost:22,price:0}],images:[],price:0,oldPrice:0,minPrice:0,stock:0,weight:.3,dim:{l:20,w:12,h:5},warehouseId:'',logisticsTplId:'TP-201',pricingTplId:'TP-301',sizeChartTplId:'',offerPrefix:'CHG',updatedAt:'2026-12-14 11:05',by:'u2'},
 {id:'TP-105',type:'product',name:'机械键盘 · 含布局与规格',status:'active',version:1,scope:{cat:'电子 / 键盘',shops:[]},title:'热插拔机械键盘',desc:'<p>客制化机械键盘，支持俄语 / 英语布局。</p>',brand:'Нет бренда',attrs:{'连接方式':'蓝牙 / 无线 2.4G','布局':'俄语 / 英语'},tier:[{name:'配列',options:['68 键','104 键']}],skus:[{tiers:['68 键'],spec:'68 键',offerId:'',cost:72,price:0},{tiers:['104 键'],spec:'104 键',offerId:'',cost:68,price:0}],images:[],price:0,oldPrice:0,minPrice:0,stock:0,weight:.3,dim:{l:20,w:12,h:5},warehouseId:'',logisticsTplId:'TP-201',pricingTplId:'TP-301',sizeChartTplId:'',offerPrefix:'KBD',updatedAt:'2026-12-15 10:10',by:'u1'},
 {id:'TP-106',type:'product',name:'家居收纳 · 大件模板',status:'active',version:1,scope:{cat:'家居 / 收纳',shops:[]},title:'家居收纳大件',desc:'<p>折叠 / 大容量收纳家居，按大件物流发货。</p>',brand:'Нет бренда',attrs:{'材质':'PP','容量 (L)':'60'},tier:[],skus:[{spec:'',offerId:'',cost:42,price:0}],images:['img_tpl_box_1'],price:0,oldPrice:0,minPrice:0,stock:0,weight:1.2,dim:{l:40,w:25,h:15},warehouseId:'',logisticsTplId:'TP-203',pricingTplId:'TP-302',sizeChartTplId:'',offerPrefix:'BOX',updatedAt:'2026-12-15 14:22',by:'u2'},
 {id:'TP-107',type:'product',name:'家居照明 · USB 充电模板',status:'disabled',version:1,scope:{cat:'家居 / 照明',shops:[0,1]},title:'USB 充电家居灯',desc:'<p>USB 充电台灯 / 氛围灯，限蓝鲸跨境两店。</p>',brand:'Нет бренда',attrs:{'光源类型':'LED','功率 (W)':'6'},tier:[],skus:[{spec:'',offerId:'',cost:26,price:0}],images:[],price:0,oldPrice:0,minPrice:0,stock:0,weight:.3,dim:{l:20,w:12,h:5},warehouseId:'',logisticsTplId:'TP-201',pricingTplId:'TP-301',sizeChartTplId:'',offerPrefix:'LAMP',updatedAt:'2026-12-15 16:40',by:'u1'},
 {id:'TP-108',type:'product',name:'美妆工具 · 通用走量模板',status:'active',version:1,scope:{cat:'',shops:[]},title:'美妆工具',desc:'<p>美妆个护小工具通用骨架，不限类目。</p>',brand:'Нет бренда',attrs:{},tier:[],skus:[{spec:'',offerId:'',cost:18,price:0}],images:[],price:0,oldPrice:0,minPrice:0,stock:0,weight:.5,dim:{l:24,w:18,h:5},warehouseId:'',logisticsTplId:'TP-204',pricingTplId:'TP-303',sizeChartTplId:'',offerPrefix:'BEAUTY',updatedAt:'2026-12-16 09:05',by:'u2'},
 {id:'TP-109',type:'product',name:'服装 · 基础 T 恤（含尺码表）',status:'active',version:1,scope:{cat:'服装 / T恤',shops:[]},title:'基础纯棉圆领 T 恤',desc:'<p>100% 纯棉圆领短袖 T 恤，男女同款。</p><ul><li>颜色：白色 / 黑色 / 藏青</li><li>尺码：M / L / XL（以尺码表为准）</li></ul>',brand:'Нет бренда',attrs:{'适用人群':'成人','材质':'棉','尺码':'M'},tier:[{name:'颜色',options:['白色','黑色','藏青']},{name:'尺码',options:['M','L','XL']}],skus:[
  {tiers:['白色','M'],spec:'白色 / M',offerId:'',cost:22,price:0},{tiers:['白色','L'],spec:'白色 / L',offerId:'',cost:23,price:0},{tiers:['白色','XL'],spec:'白色 / XL',offerId:'',cost:24,price:0},
  {tiers:['黑色','M'],spec:'黑色 / M',offerId:'',cost:22,price:0},{tiers:['黑色','L'],spec:'黑色 / L',offerId:'',cost:23,price:0},{tiers:['黑色','XL'],spec:'黑色 / XL',offerId:'',cost:24,price:0},
  {tiers:['藏青','M'],spec:'藏青 / M',offerId:'',cost:22,price:0},{tiers:['藏青','L'],spec:'藏青 / L',offerId:'',cost:23,price:0},{tiers:['藏青','XL'],spec:'藏青 / XL',offerId:'',cost:24,price:0}],images:['img_tpl_tshirt_1','img_tpl_tshirt_2'],price:0,oldPrice:0,minPrice:0,stock:0,weight:.22,dim:{l:28,w:22,h:3},warehouseId:'',logisticsTplId:'TP-201',pricingTplId:'TP-301',sizeChartTplId:'TP-401',offerPrefix:'TSHIRT',updatedAt:'2026-12-16 10:20',by:'u1'},
 // 尺码表模板 4（TP-401 ~ TP-404：本地可编辑表格；商品模板引用 sizeChartTplId，创建商品时写入草稿）
 {id:'TP-401',type:'sizechart',name:'服装 · T恤尺码表（RU）',status:'active',version:1,scope:{cat:'服装 / T恤',shops:[]},cols:['胸围 (cm)','衣长 (cm)','肩宽 (cm)'],rows:[{size:'44 (S)',vals:['88-92','62','40']},{size:'46 (M)',vals:['92-96','64','42']},{size:'48 (L)',vals:['96-100','66','44']},{size:'50 (XL)',vals:['100-104','68','46']},{size:'52 (XXL)',vals:['104-108','70','48']}],note:'俄罗斯尺码 RU：胸围为净胸围区间（cm），测量误差 ±1–2 cm，介于两码之间建议选大一码。',updatedAt:'2026-12-14 10:30',by:'u1'},
 {id:'TP-402',type:'sizechart',name:'鞋靴 · 运动鞋尺码表（EU）',status:'active',version:1,scope:{cat:'鞋靴 / 运动鞋',shops:[]},cols:['脚长 (cm)','鞋内长 (cm)'],rows:[{size:'36',vals:['23.0','23.5']},{size:'37',vals:['23.5','24.0']},{size:'38',vals:['24.0','24.5']},{size:'39',vals:['24.5','25.0']},{size:'40',vals:['25.0','25.5']},{size:'41',vals:['25.5','26.0']},{size:'42',vals:['26.0','26.5']},{size:'43',vals:['26.5','27.0']},{size:'44',vals:['27.0','27.5']},{size:'45',vals:['27.5','28.0']}],note:'脚长 = 脚后跟到最长脚趾的距离（cm）；建议按脚长选码，宽脚取大一码。',updatedAt:'2026-12-15 09:40',by:'u2'},
 {id:'TP-403',type:'sizechart',name:'服装 · 中性上衣通用尺码表',status:'disabled',version:1,scope:{cat:'',shops:[]},cols:['胸围 (cm)','衣长 (cm)'],rows:[{size:'S',vals:['84-88','64']},{size:'M',vals:['88-92','66']},{size:'L',vals:['92-96','68']},{size:'XL',vals:['96-100','70']},{size:'XXL',vals:['100-104','72']}],note:'不限类目通用上衣尺码表（已停用做对照）。',updatedAt:'2026-12-15 11:20',by:'u1'},
 {id:'TP-404',type:'sizechart',name:'服装 · 童装 T 恤尺码表',status:'active',version:1,scope:{cat:'服装 / T恤',shops:[0]},cols:['胸围 (cm)','衣长 (cm)','建议身高 (cm)'],rows:[{size:'110',vals:['56-60','44','105-115']},{size:'120',vals:['60-64','47','115-125']},{size:'130',vals:['64-68','50','125-135']},{size:'140',vals:['68-72','53','135-145']},{size:'150',vals:['72-76','56','145-155']}],note:'仅蓝鲸跨境旗舰店（shop 0）使用；童装按身高选码。',updatedAt:'2026-12-15 15:10',by:'u2'},
 // 物流模板 5（重量 / 包装尺寸 / 发货仓；仓库决定仓位类型 FBO/FBS/rFBS/FBP，不绑仓库时只写重量尺寸）
 {id:'TP-201',type:'logistics',name:'轻小件 · FBS 标准仓',status:'active',version:1,scope:{cat:'',shops:[]},weight:.3,dim:{l:20,w:12,h:5},warehouseId:'WH-FBS1',note:'重量 ≤ 0.5kg 的轻小件；创建商品时写入草稿重量 / 包装尺寸 / 发货仓（店铺不匹配时用该店默认仓）',updatedAt:'2026-12-13 11:00',by:'u2'},
 {id:'TP-202',type:'logistics',name:'直发小件 · 义乌 rFBS',status:'active',version:1,scope:{cat:'',shops:[1]},weight:.25,dim:{l:16,w:10,h:4},warehouseId:'WH-CN1',note:'仅木棉优选 rFBS 直发仓（义乌）',updatedAt:'2026-12-14 09:40',by:'u1'},
 {id:'TP-203',type:'logistics',name:'家居大件 · FBS 仓',status:'active',version:1,scope:{cat:'',shops:[0]},weight:1.2,dim:{l:40,w:25,h:15},warehouseId:'WH-FBS1',note:'家居 / 收纳大件，备货 2 天；仅蓝鲸旗舰店',updatedAt:'2026-12-14 16:10',by:'u1'},
 {id:'TP-204',type:'logistics',name:'FBP 合作仓 · 标准件',status:'active',version:1,scope:{cat:'',shops:[2]},weight:.5,dim:{l:24,w:18,h:5},warehouseId:'WH-FBP1',note:'仅蓝鲸家居 FBP 东莞合作仓',updatedAt:'2026-12-15 09:15',by:'u2'},
 {id:'TP-205',type:'logistics',name:'超轻小件 · ≤0.1kg（不绑仓）',status:'active',version:1,scope:{cat:'',shops:[]},weight:.08,dim:{l:10,w:8,h:3},warehouseId:'',note:'不绑定发货仓：创建商品时保留该店默认仓，只写重量与尺寸',updatedAt:'2026-12-15 11:30',by:'u1'},
 // 定价模板 4（售价 ₽ =（采购成本 ¥ + 国内运费 + 包装 + 头程）÷ 汇率 ÷（1 − 费率合计）取整）
 {id:'TP-301',type:'pricing',name:'数码小件 · 标准定价',status:'active',version:1,scope:{cat:'',shops:[]},cost:0,domesticShip:2,packaging:1,firstLeg:0,commissionPct:11.5,txnPct:1.5,adsPct:5,profitMode:'margin',profitVal:20,discountPct:0,round:'10',note:'售价 ₽ =（采购成本 + 国内运费 2 + 包装 1）÷ 13.33 ÷（1 − 佣金 11.5% − 收单 1.5% − 广告 5% − 目标毛利 20%），取整到 10 ₽',updatedAt:'2026-12-12 09:00',by:'u1'},
 {id:'TP-302',type:'pricing',name:'家居大件 · 目标利润定价',status:'active',version:1,scope:{cat:'',shops:[]},cost:0,domesticShip:8,packaging:3,firstLeg:15,commissionPct:11.5,txnPct:1.5,adsPct:3,profitMode:'amount',profitVal:35,discountPct:5,round:'10',note:'售价 ₽ =（采购成本 + 国内运费 8 + 包装 3 + 头程 15 + 目标利润 ¥35）÷ 13.33 ÷（1 − 佣金 11.5% − 收单 1.5% − 广告 3% − 折扣预留 5%），取整到 10 ₽',updatedAt:'2026-12-15 10:20',by:'u2'},
 {id:'TP-303',type:'pricing',name:'美妆小件 · 走量定价',status:'active',version:1,scope:{cat:'',shops:[]},cost:0,domesticShip:1.5,packaging:.8,firstLeg:0,commissionPct:11.5,txnPct:1.5,adsPct:6,profitMode:'margin',profitVal:15,discountPct:0,round:'10',note:'低毛利走量：目标毛利 15%，取整到 10 ₽',updatedAt:'2026-12-16 09:10',by:'u2'},
 {id:'TP-304',type:'pricing',name:'活动预留 · 尾数 .90',status:'active',version:1,scope:{cat:'',shops:[]},cost:0,domesticShip:2,packaging:1,firstLeg:0,commissionPct:11.5,txnPct:1.5,adsPct:4,profitMode:'margin',profitVal:18,discountPct:10,round:'.90',note:'预留 10% 活动折扣，尾数取 .90',updatedAt:'2026-12-16 09:30',by:'u1'}
]

// —— 采集箱草稿：Ozon 没有「全球商品」层（一店一 Client-Id、offer_id 店内唯一），一份草稿只归属一家店铺，
// 认领 → 编辑完善（类目属性 / 售价 ₽ / 发货仓）→ 发布（/v3/product/import）→ 发布记录轮询 → 商品卡审核 ——
const ozDraftSeed=[
 {id:'OD-1001',shop:0,offerId:'BL-EAR-P1',name:'云感无线降噪耳机',cat:'电子 / 耳机',brand:'',attrs:{},images:[],price:8990,oldPrice:11990,minPrice:7200,warehouseId:'WH-FBS1',stock:60,weight:.18,dim:{l:12,w:10,h:6},sourceProduct:0,source:{type:'公共采集',productId:0,platform:'1688',url:'https://detail.1688.com/offer/7001001.html',cost:68},claimedBy:'u2',claimedAt:'12-15 10:20',assignee:'u2',taskId:null,pubState:'',failReason:'',productOfferId:'',createdAt:'12-15 10:20',updatedAt:'12-15 11:02',history:[['12-15 10:20','从公共素材库认领，创建草稿'],['12-15 11:02','保存草稿（尚未补全类目属性 / 主图）']]},
 {id:'OD-1002',shop:0,offerId:'OZ-KBD-001',name:'便携折叠蓝牙键盘',cat:'电子 / 键盘',brand:'Нет бренда',attrs:{'名称':'便携折叠蓝牙键盘','连接方式':'蓝牙 5.3','布局':'俄语 / 英语'},images:['img_key_1','img_key_2','img_key_3'],price:2990,oldPrice:3990,minPrice:2400,warehouseId:'WH-FBS1',stock:80,weight:.28,dim:{l:32,w:14,h:2},sourceProduct:1,source:{type:'公共采集',productId:1,platform:'1688',url:'https://detail.1688.com/offer/7001002.html',cost:36},claimedBy:'u2',claimedAt:'12-14 16:08',assignee:'u2',taskId:null,pubState:'',failReason:'',productOfferId:'',createdAt:'12-14 16:08',updatedAt:'12-15 09:40',history:[['12-14 16:08','从公共素材库认领，创建草稿'],['12-15 09:40','补全类目属性与主图，校验通过待发布']]},
 {id:'OD-1003',shop:1,offerId:'MT-LMP-P1',name:'柔光阅读台灯',cat:'家居 / 照明',brand:'Нет бренда',attrs:{'名称':'柔光阅读台灯','光源类型':'LED','功率 (W)':'6'},images:['img_lamp_1','img_lamp_2'],price:2290,oldPrice:2990,minPrice:1850,warehouseId:'WH-CN1',stock:40,weight:.45,dim:{l:18,w:18,h:30},sourceProduct:4,source:{type:'公共采集',productId:4,platform:'淘宝',url:'https://item.taobao.com/item.htm?id=7001005',cost:24},claimedBy:'u1',claimedAt:'12-14 11:15',assignee:'u1',taskId:null,pubState:'',failReason:'',productOfferId:'',createdAt:'12-14 11:15',updatedAt:'12-15 10:05',history:[['12-14 11:15','从公共素材库认领，创建草稿'],['12-15 10:05','补全售价与发货仓（rFBS 义乌直发仓），校验通过待发布']]},
 {id:'OD-1004',shop:0,offerId:'BL-KBD-M2',name:'68 键热插拔机械键盘',cat:'电子 / 键盘',brand:'Нет бренда',attrs:{'名称':'68 键热插拔机械键盘','连接方式':'有线 Type-C','布局':'俄语 / 英语'},images:['img_keyboard_1','img_keyboard_2','img_keyboard_3'],price:3690,oldPrice:4590,minPrice:3000,warehouseId:'WH-FBS1',stock:30,weight:.62,dim:{l:34,w:13,h:4},sourceProduct:1,source:{type:'公共采集',productId:1,platform:'1688',cost:72},claimedBy:'u2',claimedAt:'12-16 09:48',assignee:'u2',taskId:'PB-7101',pubState:'发布中',failReason:'',productOfferId:'',createdAt:'12-16 09:48',updatedAt:'12-16 11:20',history:[['12-16 09:48','从公共素材库认领，创建草稿'],['12-16 11:18','校验通过'],['12-16 11:20','提交 /v3/product/import，生成发布任务 PB-7101']]},
 {id:'OD-1005',shop:1,offerId:'MT-HOM-A5',name:'北欧风陶瓷花瓶 五件套',cat:'家居 / 装饰',brand:'Нет бренда',attrs:{'名称':'北欧风陶瓷花瓶 五件套','材质':'树脂仿陶','数量（件）':'5'},images:['img_vase_1'],price:3490,oldPrice:4390,minPrice:2800,warehouseId:'WH-CN1',stock:25,weight:.9,dim:{l:26,w:16,h:34},sourceProduct:null,source:{type:'公共采集',platform:'1688',cost:58},claimedBy:'u1',claimedAt:'12-15 14:22',assignee:'u1',taskId:'PB-7111',pubState:'发布失败',failReason:'属性「材质」字典值不存在；主图含水印与促销文案',productOfferId:'',createdAt:'12-15 14:22',updatedAt:'12-15 17:36',history:[['12-15 14:22','从公共素材库认领，创建草稿'],['12-15 17:19','提交 /v3/product/import，生成发布任务 PB-7111'],['12-15 17:36','任务结果：失败 · 属性「材质」字典值不存在；主图含水印与促销文案']]},
 {id:'OD-1006',shop:2,offerId:'BL-LED-D1',name:'LED 化妆镜带灯',cat:'美妆 / 美妆工具',brand:'Нет бренда',attrs:{'名称':'LED 化妆镜带灯','电源方式':'USB 充电'},images:['img_mirror_1','img_mirror_2'],price:1890,oldPrice:2390,minPrice:1500,warehouseId:'WH-FBP1',stock:48,weight:.55,dim:{l:24,w:18,h:5},sourceProduct:null,source:{type:'公共采集',platform:'1688',cost:26},claimedBy:'u1',claimedAt:'12-10 10:02',assignee:'u1',taskId:'PB-7121',pubState:'已发布',failReason:'',productOfferId:'BL-LED-D1',createdAt:'12-10 10:02',updatedAt:'12-13 15:05',history:[['12-10 10:02','从公共素材库认领，创建草稿'],['12-12 16:09','提交 /v3/product/import，生成发布任务 PB-7121'],['12-13 15:05','发布成功，商品卡已创建（审核通过，sku 1820743301）']]},
 {id:'OD-1007',shop:2,offerId:'BL-ORG-01',name:'',cat:'',brand:'',attrs:{},images:[],price:0,oldPrice:0,minPrice:0,warehouseId:'WH-FBP1',stock:0,weight:0,dim:{l:0,w:0,h:0},sourceProduct:null,source:{type:'手工新建'},claimedBy:'u1',claimedAt:'12-16 10:40',assignee:'u1',taskId:null,pubState:'',failReason:'',productOfferId:'',createdAt:'12-16 10:40',updatedAt:'12-16 10:40',history:[['12-16 10:40','手工新建空白草稿']]},
 {id:'OD-1008',shop:0,offerId:'OZ-CHG-30W',name:'30W 迷你氮化镓充电头',cat:'电子 / 充电器',brand:'Нет бренда',attrs:{'名称':'30W 迷你氮化镓充电头','功率 (W)':'30','接口数量':'1','认证证书':'EAC-2026-0418'},images:['img_charger_1','img_charger_2'],price:790,oldPrice:1090,minPrice:620,warehouseId:'WH-FBS1',stock:120,weight:.08,dim:{l:5,w:5,h:4},sourceProduct:null,source:{type:'手工新建'},claimedBy:'u1',claimedAt:'12-15 09:12',assignee:'u1',taskId:null,pubState:'',failReason:'',productOfferId:'',createdAt:'12-15 09:12',updatedAt:'12-15 09:30',history:[['12-15 09:12','手工新建草稿'],['12-15 09:30','补全认证证书与售价，校验通过待发布']]}
]
// 采集箱草稿状态：编辑中 / 待发布 / 发布中 / 发布失败 / 已发布（发布中 = 发布任务处理中或待核实）
const OZ_DRAFT_ST={'导入中':'发布中','导入失败':'发布失败','已导入':'已发布'}
// 扩展样本（短字段 → 完整草稿对象）：覆盖 3 家已授权店铺 / 9 个 Ozon 类目 / 5 种状态 / 公共采集与手工新建两类来源
const OZ_ATTR_FILL={'适用人群':'成人','蓝牙版本':'蓝牙 5.3','连接方式':'蓝牙 / 无线 2.4G','布局':'俄语 / 英语','功率 (W)':'20','接口数量':'1','认证证书':'EAC-2026-1001','续航 (小时)':'24','材质':'ABS','数量（件）':'3','光源类型':'LED','容量 (L)':'40','件数':'10','电源方式':'USB 充电','色温':'暖白 / 自然光','尺码':'M','鞋面材质':'网布'}
function ozDraftFrom(o){
 const wh=(ozWarehouseSeed.find(w=>w.shop===o.sh)||{}).id||'',cat=o.cat||'',attrs={}
 if(cat)ozCatAttrs(cat).forEach(([n,t,req])=>{
  if(n==='名称')attrs[n]=o.name||''
  else if(n==='品牌')attrs[n]=o.brand||''
  else if((o.att||{})[n]!==undefined)attrs[n]=o.att[n]
  else if(req==='必填'&&o.ready)attrs[n]=OZ_ATTR_FILL[n]||'—'
 })
 const st=OZ_DRAFT_ST[o.st]||o.st||'',hist=[[o.at,o.pi!=null?'从公共素材库认领，创建草稿':'手工新建草稿']]
 if(o.up)hist.push([o.up,o.ready?'补全类目属性与主图，校验通过待发布':'保存草稿（待完善）'])
 if(st==='发布中'&&o.pb)hist.push([o.up||o.at,'提交 /v3/product/import，生成发布任务 '+o.pb])
 if(st==='发布失败')hist.push([o.up||o.at,'任务结果：失败 · '+(o.fail||'')])
 if(st==='已发布')hist.push([o.up||o.at,'发布成功，商品卡 '+o.po+' 已创建（审核中）'])
 hist.reverse()
 const imgs=Array.from({length:o.img||0},(_,k)=>'图 '+(k+1)+' · '+((o.name||'商品').slice(0,6)))
 const desc=o.name?`<p>${o.name}，适用于 Ozon ${cat||'全类目'} 场景。</p><ul><li>货源：${o.pi!=null?'公共采集 · '+(o.plat||'1688'):'手工新建'}</li><li>发货方式按所选仓库执行，出单后按平台时效发货。</li></ul>`:''
 return {id:o.id,shop:o.sh,offerId:o.off||'',name:o.name||'',cat,brand:o.brand||'',attrs,images:imgs,desc,price:o.price||0,oldPrice:o.old||0,minPrice:o.min||0,warehouseId:o.wh||wh,stock:o.stk||0,weight:o.w||0,dim:o.dim||{l:0,w:0,h:0},sourceProduct:o.pi!=null?o.pi:null,source:o.pi!=null?{type:'公共采集',productId:o.pi,platform:o.plat||'1688',cost:o.cost||0}:{type:'手工新建'},claimedBy:o.by||'u1',claimedAt:o.at,assignee:o.by||'u1',taskId:o.pb||null,pubState:st,failReason:o.fail||'',productOfferId:o.po||'',createdAt:o.at,updatedAt:o.up||o.at,history:hist}
}
const ozDraftExtra=[
 // —— 发布中 3（与 OD-1004 合计 4）——
 {id:'OD-1009',sh:0,off:'BL-EAR-S1',name:'运动挂耳式蓝牙耳机',cat:'电子 / 音频',brand:'Нет бренда',img:3,price:1990,old:2590,min:1600,stk:70,w:.09,dim:{l:9,w:7,h:4},pi:19,by:'u2',at:'12-16 11:40',up:'12-16 13:05',ready:1,st:'发布中',pb:'PB-7102'},
 {id:'OD-1010',sh:0,off:'BL-HOM-T3',name:'桌面抽屉收纳盒 三层',cat:'家居 / 收纳',brand:'Нет бренда',img:2,price:890,old:1190,min:720,stk:45,w:.4,dim:{l:24,w:18,h:14},by:'u1',at:'12-16 11:52',up:'12-16 13:05',ready:1,st:'发布中',pb:'PB-7103'},
 {id:'OD-1011',sh:1,off:'MT-KIT-P2',name:'麦饭石不粘炒锅 28cm',cat:'家居 / 厨具',brand:'Нет бренда',img:4,price:2690,old:3490,min:2100,stk:30,w:1.1,dim:{l:32,w:32,h:9},pi:26,by:'u1',at:'12-16 11:30',up:'12-16 13:07',ready:1,st:'发布中',pb:'PB-7104'},
 // —— 发布失败 4（与 OD-1005 合计 5）——
 {id:'OD-1012',sh:0,off:'BL-EAR-BC1',name:'骨传导运动耳机',cat:'电子 / 耳机',brand:'Нет бренда',img:3,price:4290,old:5490,min:3500,stk:35,w:.12,dim:{l:14,w:11,h:6},pi:19,by:'u2',at:'12-15 15:10',up:'12-15 18:10',ready:1,att:{'蓝牙版本':'蓝牙 9.9（旧字典）'},st:'发布失败',pb:'PB-7112',fail:'属性「蓝牙版本」字典值不存在'},
 {id:'OD-1013',sh:0,off:'BL-KBD-W2',name:'无线薄膜键盘 104 键',cat:'电子 / 键盘',brand:'Нет бренда',img:1,price:1590,old:1990,min:1250,stk:90,w:.55,dim:{l:44,w:14,h:3},by:'u1',at:'12-15 14:05',up:'12-15 18:10',ready:1,st:'发布失败',pb:'PB-7113',fail:'主图尺寸小于 300×300 像素'},
 {id:'OD-1014',sh:1,off:'MT-HOM-A8',name:'北欧陶瓷花瓶 单只',cat:'家居 / 装饰',brand:'Нет бренда',img:2,price:1890,old:2490,min:1500,stk:50,w:.6,dim:{l:14,w:14,h:24},by:'u2',at:'12-15 13:20',up:'12-15 16:20',ready:1,st:'发布失败',pb:'PB-7114',fail:'缺失 EAC 认证文件（类目必填属性「认证证书」）'},
 {id:'OD-1015',sh:2,off:'BL-MIR-S2',name:'LED 补光化妆镜 小号',cat:'美妆 / 美妆工具',brand:'Нет бренда',img:2,price:1490,old:1890,min:1180,stk:40,w:28.4,dim:{l:30,w:24,h:8},by:'u1',at:'12-15 10:40',up:'12-15 15:02',ready:1,st:'发布失败',pb:'PB-7115',fail:'重量 28.4 kg 超过所选物流方式上限；包装尺寸超限'},
 // —— 已发布 4（与 OD-1006 合计 5；对应商品卡 BL-EAR-ANC2 / MT-HOM-A6 / BL-KIT-C1 / BL-LMP-R2）——
 {id:'OD-1016',sh:0,off:'BL-EAR-ANC2',name:'主动降噪头戴耳机',cat:'电子 / 耳机',brand:'Нет бренда',img:5,price:6990,old:8990,min:5900,stk:40,w:.26,dim:{l:20,w:18,h:9},pi:0,by:'u2',at:'12-14 10:25',up:'12-14 16:40',ready:1,st:'已发布',pb:'PB-7122',po:'BL-EAR-ANC2'},
 {id:'OD-1017',sh:1,off:'MT-HOM-A6',name:'可折叠布艺收纳筐 40L',cat:'家居 / 收纳',brand:'Нет бренда',img:4,price:1290,old:1690,min:1000,stk:96,w:.35,dim:{l:40,w:30,h:30},by:'u1',at:'12-14 09:50',up:'12-14 15:12',ready:1,st:'已发布',pb:'PB-7123',po:'MT-HOM-A6'},
 {id:'OD-1018',sh:2,off:'BL-KIT-C1',name:'陶瓷餐具十六件套',cat:'家居 / 厨具',brand:'Нет бренда',img:6,price:3690,old:4690,min:2900,stk:60,w:2.4,dim:{l:38,w:28,h:16},by:'u1',at:'12-13 09:15',up:'12-13 11:30',ready:1,st:'已发布',pb:'PB-7124',po:'BL-KIT-C1'},
 {id:'OD-1019',sh:2,off:'BL-LMP-R2',name:'充电式夹子阅读灯',cat:'家居 / 照明',brand:'Нет бренда',img:2,price:1190,old:1590,min:920,stk:80,w:.11,dim:{l:12,w:5,h:4},pi:17,by:'u1',at:'12-12 14:40',up:'12-12 17:45',ready:1,st:'已发布',pb:'PB-7125',po:'BL-LMP-R2'},
 // —— 待发布 7（与 OD-1002 / OD-1003 / OD-1008 合计 10）——
 {id:'OD-1020',sh:0,off:'BL-EAR-AIR',name:'半入耳式蓝牙耳机 Air',cat:'电子 / 耳机',brand:'Нет бренда',img:3,price:1790,old:2390,min:1400,stk:110,w:.08,dim:{l:8,w:6,h:3},pi:0,by:'u2',at:'12-15 09:05',up:'12-15 10:12',ready:1},
 {id:'OD-1021',sh:0,off:'BL-CHG-65W2',name:'65W 氮化镓充电头 双口',cat:'电子 / 充电器',brand:'Нет бренда',img:2,price:1290,old:1690,min:1020,stk:140,w:.11,dim:{l:6,w:5,h:4},pi:12,by:'u1',at:'12-15 08:40',up:'12-15 09:05',ready:1},
 {id:'OD-1022',sh:1,off:'MT-HOM-A9',name:'可折叠收纳箱 80L',cat:'家居 / 收纳',brand:'Нет бренда',img:2,price:1790,old:2290,min:1420,stk:70,w:.8,dim:{l:48,w:36,h:30},by:'u1',at:'12-14 17:30',up:'12-15 09:20',ready:1},
 {id:'OD-1023',sh:1,off:'MT-KIT-A9',name:'硅胶厨具十二件套',cat:'家居 / 厨具',brand:'Нет бренда',img:3,price:2190,old:2890,min:1720,stk:55,w:.9,dim:{l:36,w:14,h:12},by:'u2',at:'12-14 15:05',up:'12-15 09:30',ready:1},
 {id:'OD-1024',sh:2,off:'BL-MKP-08',name:'便携化妆刷八件套',cat:'美妆 / 美妆工具',brand:'Нет бренда',img:2,price:990,old:1390,min:760,stk:88,w:.16,dim:{l:18,w:9,h:4},by:'u1',at:'12-14 11:20',up:'12-14 16:00',ready:1},
 {id:'OD-1025',sh:2,off:'BL-HOM-V3',name:'干花陶瓶摆件三件套',cat:'家居 / 装饰',brand:'Нет бренда',img:2,price:1590,old:1990,min:1250,stk:64,w:.7,dim:{l:22,w:16,h:20},by:'u1',at:'12-14 10:05',up:'12-14 15:40',ready:1},
 {id:'OD-1026',sh:0,off:'BL-EAR-KID',name:'儿童早教故事机',cat:'电子 / 音频',brand:'Нет бренда',img:3,price:2290,old:2990,min:1800,stk:0,w:.3,dim:{l:15,w:12,h:8},by:'u2',at:'12-16 10:05',up:'12-16 10:50',ready:1},
 // —— 编辑中 10（与 OD-1001 / OD-1007 合计 12）——
 {id:'OD-1027',sh:0,off:'BL-EAR-GH1',name:'头戴式游戏耳机',cat:'电子 / 耳机',brand:'',img:2,price:4590,old:5990,min:3800,stk:20,w:.32,dim:{l:21,w:19,h:10},pi:0,by:'u2',at:'12-16 09:10',up:'12-16 09:40',att:{'适用人群':'','蓝牙版本':''}},
 {id:'OD-1028',sh:0,off:'BL-KBD-L68',name:'矮轴机械键盘 68 键',cat:'电子 / 键盘',brand:'Нет бренда',img:0,price:3890,old:4890,min:3200,stk:25,w:.5,dim:{l:32,w:12,h:3},pi:1,by:'u2',at:'12-16 08:55',up:'12-16 09:10',ready:1},
 {id:'OD-1029',sh:0,off:'BL-CHG-PD20',name:'20W PD 快充头',cat:'电子 / 充电器',brand:'Нет бренда',img:2,price:690,old:890,min:540,stk:12,w:0,dim:{l:0,w:0,h:0},by:'u1',at:'12-15 17:02',up:'12-15 17:20',ready:1,att:{'认证证书':''}},
 {id:'OD-1030',sh:1,off:'MT-HOM-V1',name:'玻璃花瓶 圆柱款',cat:'家居 / 装饰',brand:'Нет бренда',img:0,price:1390,old:1790,min:1100,stk:48,w:.55,dim:{l:0,w:0,h:0},by:'u1',at:'12-15 16:30',up:'12-15 16:50',ready:1},
 {id:'OD-1031',sh:1,off:'MT-LMP-F1',name:'落地阅读灯 遥控款',cat:'家居 / 照明',brand:'',img:2,price:3990,old:4990,min:3200,stk:18,w:0,dim:{l:30,w:30,h:160},by:'u2',at:'12-15 15:45',up:'12-15 16:10',ready:1},
 {id:'OD-1032',sh:1,off:'MT-HOM-B1',name:'藤编脏衣篮 60L',cat:'家居 / 收纳',brand:'Нет бренда',img:0,price:1990,old:2590,min:1580,stk:36,w:.95,dim:{l:40,w:40,h:55},by:'u1',at:'12-15 14:50',up:'12-15 15:05',ready:1,att:{'材质':''}},
 {id:'OD-1033',sh:1,off:'MT-KIT-K7',name:'304 不锈钢刀具七件套',cat:'家居 / 厨具',brand:'Нет бренда',img:2,price:2890,old:3690,min:2300,stk:24,w:1.3,dim:{l:0,w:0,h:0},by:'u2',at:'12-15 13:40',up:'12-15 14:00',ready:1,att:{'件数':''}},
 {id:'OD-1034',sh:2,off:'BL-BRW-E1',name:'电动修眉刀',cat:'美妆 / 美妆工具',brand:'',img:0,price:790,old:1090,min:620,stk:52,w:.08,dim:{l:14,w:4,h:3},by:'u1',at:'12-15 11:25',up:'12-15 11:45',ready:1},
 {id:'OD-1035',sh:2,off:'BL-ORG-M3',name:'化妆品桌面收纳架',cat:'家居 / 收纳',brand:'Нет бренда',img:0,price:0,old:0,min:0,stk:40,w:.45,dim:{l:26,w:16,h:22},by:'u1',at:'12-16 10:20',up:'12-16 10:35',ready:1},
 {id:'OD-1036',sh:2,off:'BL-SPK-M1',name:'迷你蓝牙音箱',cat:'电子 / 音频',brand:'',img:0,price:1690,old:2190,min:1320,stk:60,w:.22,dim:{l:9,w:9,h:6},pi:7,by:'u2',at:'12-16 09:35',up:'12-16 09:55',att:{'蓝牙版本':'','续航 (小时)':''}},
 // ===== 第 95 轮补充：让 6 种状态各有 12–15 份草稿（每个状态页签都能翻页），覆盖 3 店 / 9 类目 / 公共采集与手工新建 =====
 // —— 编辑中 2（OD-1037 ~ OD-1038）——
 {id:'OD-1037',sh:0,off:'BL-CHG-20S',name:'20W 快充套装（插头 + 线）',cat:'电子 / 充电器',brand:'Нет бренда',img:2,price:890,old:1190,min:700,stk:60,w:.12,dim:{l:8,w:6,h:4},pi:12,by:'u1',at:'12-16 11:10',up:'12-16 11:25',ready:1,att:{'认证证书':''}},
 {id:'OD-1038',sh:2,off:'BL-HOM-V9',name:'北欧陶瓷花器 大号',cat:'家居 / 装饰',brand:'',img:0,price:1290,old:1690,min:1000,stk:36,w:0,dim:{l:0,w:0,h:0},by:'u2',at:'12-16 08:40',up:'12-16 09:05'},
 // —— 待发布 5（OD-1039 ~ OD-1043）——
 {id:'OD-1039',sh:0,off:'BL-SPK-W2',name:'迷你蓝牙音箱 防水款',cat:'电子 / 音频',brand:'Нет бренда',img:3,price:1490,old:1990,min:1180,stk:80,w:.24,dim:{l:9,w:9,h:6},pi:7,by:'u2',at:'12-15 10:15',up:'12-15 11:40',ready:1},
 {id:'OD-1040',sh:0,off:'BL-KBD-W4',name:'无线机械键盘 104 键',cat:'电子 / 键盘',brand:'Нет бренда',img:3,price:2790,old:3590,min:2200,stk:34,w:.72,dim:{l:45,w:15,h:4},pi:1,by:'u1',at:'12-15 09:30',up:'12-15 10:20',ready:1,att:{'连接方式':'无线 2.4G','布局':'俄英双语'}},
 {id:'OD-1041',sh:1,off:'MT-HOM-A13',name:'布艺折叠收纳盒 30L',cat:'家居 / 收纳',brand:'Нет бренда',img:3,price:990,old:1290,min:780,stk:120,w:.3,dim:{l:36,w:26,h:26},by:'u1',at:'12-15 11:05',up:'12-15 13:20',ready:1,att:{'材质':'PP','容量 (L)':'30'}},
 {id:'OD-1042',sh:2,off:'BL-MKP-09',name:'美妆蛋清洁晾晒架',cat:'美妆 / 美妆工具',brand:'Нет бренда',img:2,price:590,old:790,min:460,stk:140,w:.09,dim:{l:12,w:8,h:5},by:'u2',at:'12-14 16:20',up:'12-15 09:10',ready:1},
 {id:'OD-1043',sh:2,off:'BL-LMP-W3',name:'充电式壁灯 免打孔',cat:'家居 / 照明',brand:'Нет бренда',img:3,price:1690,old:2190,min:1350,stk:44,w:.32,dim:{l:14,w:10,h:8},pi:17,by:'u1',at:'12-14 09:45',up:'12-14 14:30',ready:1},
 // —— 发布中 7 单规格（OD-1044 ~ OD-1050；OD-1051 为多规格待核实，在 ozSkuDraftSeed）——
 {id:'OD-1044',sh:0,wh:'WH-FBS1',off:'BL-EAR-AN5',name:'半入耳降噪蓝牙耳机',cat:'电子 / 耳机',brand:'Нет бренда',img:3,price:2390,old:2990,min:1900,stk:42,w:.1,dim:{l:10,w:8,h:4},pi:0,by:'u2',at:'12-16 11:55',up:'12-16 13:10',ready:1,st:'发布中',pb:'PB-7151'},
 {id:'OD-1045',sh:0,wh:'WH-FBS1',off:'BL-HOM-S6',name:'可叠加鞋盒 六只装',cat:'家居 / 收纳',brand:'Нет бренда',img:2,price:1290,old:1690,min:1000,stk:66,w:.9,dim:{l:34,w:24,h:12},by:'u1',at:'12-16 12:10',up:'12-16 13:12',ready:1,att:{'材质':'PP','容量 (L)':'36'},st:'发布中',pb:'PB-7152'},
 {id:'OD-1046',sh:1,off:'MT-HOM-V5',name:'几何玻璃花瓶 小号',cat:'家居 / 装饰',brand:'Нет бренда',img:2,price:1090,old:1490,min:860,stk:64,w:.35,dim:{l:12,w:12,h:20},by:'u2',at:'12-16 11:25',up:'12-16 13:08',ready:1,att:{'材质':'玻璃'},st:'发布中',pb:'PB-7153'},
 {id:'OD-1047',sh:2,off:'BL-MKP-10',name:'便携睫毛夹 不锈钢款',cat:'美妆 / 美妆工具',brand:'Нет бренда',img:2,price:490,old:690,min:380,stk:180,w:.04,dim:{l:12,w:4,h:2},by:'u1',at:'12-16 10:30',up:'12-16 12:20',ready:1,st:'发布中',pb:'PB-7154'},
 {id:'OD-1048',sh:0,wh:'WH-FBS1',off:'BL-CHG-22W',name:'22.5W 双口快充头',cat:'电子 / 充电器',brand:'Нет бренда',img:2,price:990,old:1290,min:790,stk:96,w:.08,dim:{l:6,w:5,h:4},by:'u2',at:'12-16 12:25',up:'12-16 13:14',ready:1,st:'发布中',pb:'PB-7155'},
 {id:'OD-1049',sh:1,off:'MT-KIT-T1',name:'硅胶隔热垫 四件套',cat:'家居 / 厨具',brand:'Нет бренда',img:2,price:690,old:890,min:540,stk:110,w:.22,dim:{l:18,w:18,h:3},by:'u1',at:'12-16 11:15',up:'12-16 13:05',ready:1,att:{'材质':'硅胶','件数':'4'},st:'发布中',pb:'PB-7156'},
 {id:'OD-1050',sh:2,off:'BL-HOM-B4',name:'壁挂收纳袋 四格',cat:'家居 / 收纳',brand:'Нет бренда',img:2,price:1190,old:1590,min:950,stk:56,w:.38,dim:{l:30,w:22,h:4},by:'u2',at:'12-16 11:50',up:'12-16 12:31',ready:1,att:{'材质':'PP','容量 (L)':'12'},st:'发布中',pb:'PB-7157'},
 // —— 发布失败 7（OD-1062 ~ OD-1068；OD-1062 / 1063 / 1064 / 1065 / 1067 仍有预检待完善项，重新发布前先「编辑」；OD-1066 / 1068 可直接重发）——
 {id:'OD-1062',sh:0,wh:'WH-FBS1',off:'BL-EAR-GM2',name:'电竞游戏耳机 7.1 声道',cat:'电子 / 耳机',brand:'Нет бренда',img:3,price:3290,old:4190,min:2600,stk:28,w:.34,dim:{l:21,w:19,h:10},by:'u2',at:'12-15 15:40',up:'12-15 18:20',ready:1,att:{'蓝牙版本':'蓝牙 5.4（旧字典）'},st:'发布失败',pb:'PB-7171',fail:'属性「蓝牙版本」字典值不存在'},
 {id:'OD-1063',sh:0,wh:'WH-FBS1',off:'BL-KBD-W5',name:'无线机械键盘 87 键',cat:'电子 / 键盘',brand:'Нет бренда',img:2,price:3190,old:3990,min:2500,stk:30,w:.68,dim:{l:36,w:14,h:4},by:'u1',at:'12-15 14:50',up:'12-15 18:15',ready:1,att:{'连接方式':'蓝牙 / 无线 2.4G','布局':'俄语 / 英语'},st:'发布失败',pb:'PB-7172',fail:'主图含水印与促销文案'},
 {id:'OD-1064',sh:1,off:'MT-HOM-A14',name:'折叠收纳箱 100L',cat:'家居 / 收纳',brand:'Нет бренда',img:3,price:1990,old:2590,min:1580,stk:48,w:26.8,dim:{l:56,w:40,h:34},by:'u2',at:'12-15 13:35',up:'12-15 16:40',ready:1,att:{'材质':'PP','容量 (L)':'100'},st:'发布失败',pb:'PB-7173',fail:'重量 26.8 kg 超过所选物流方式上限'},
 {id:'OD-1065',sh:2,off:'BL-CHG-65W3',name:'65W 三口氮化镓充电头',cat:'电子 / 充电器',brand:'Нет бренда',img:3,price:1590,old:1990,min:1280,stk:70,w:.12,dim:{l:7,w:6,h:4},by:'u1',at:'12-15 11:50',up:'12-15 15:10',ready:1,att:{'认证证书':''},st:'发布失败',pb:'PB-7174',fail:'缺失 EAC 认证文件（类目必填属性「认证证书」）'},
 {id:'OD-1066',sh:2,off:'BL-MIR-T1',name:'LED 补光化妆镜 台式',cat:'美妆 / 美妆工具',brand:'Нет бренда',img:1,price:1790,old:2290,min:1400,stk:52,w:.48,dim:{l:26,w:20,h:8},by:'u2',at:'12-15 10:20',up:'12-15 14:45',ready:1,st:'发布失败',pb:'PB-7175',fail:'主图尺寸小于 300×300 像素'},
 {id:'OD-1067',sh:1,off:'MT-HOM-A15',name:'仿陶花瓶 高款',cat:'家居 / 装饰',brand:'Нет бренда',img:2,price:1590,old:2090,min:1250,stk:42,w:.7,dim:{l:16,w:16,h:32},by:'u1',at:'12-15 09:55',up:'12-15 14:30',ready:1,att:{'材质':'仿陶瓷','数量（件）':'1'},st:'发布失败',pb:'PB-7176',fail:'属性「材质」字典值不存在'},
 {id:'OD-1068',sh:0,wh:'WH-FBS1',off:'BL-SPK-P1',name:'蓝牙音箱 桌面款',cat:'电子 / 音频',brand:'Нет бренда',img:3,price:1890,old:2490,min:1500,stk:50,w:.46,dim:{l:16,w:10,h:9},by:'u2',at:'12-15 16:05',up:'12-15 16:30',ready:1,st:'发布失败',pb:'PB-7177',fail:'平台限流，任务未受理，请稍后重新发布'},
 // —— 已发布 7（OD-1069 ~ OD-1075；商品卡与审核态见 ozProductSeed / PB-7181 ~ PB-7187）——
 {id:'OD-1069',sh:0,wh:'WH-FBS1',off:'BL-EAR-LITE',name:'轻量入耳式蓝牙耳机',cat:'电子 / 耳机',brand:'Нет бренда',img:4,price:1490,old:1990,min:1200,stk:54,w:.08,dim:{l:8,w:6,h:4},pi:0,by:'u2',at:'12-13 10:15',up:'12-13 15:20',ready:1,st:'已发布',pb:'PB-7181',po:'BL-EAR-LITE'},
 {id:'OD-1070',sh:0,wh:'WH-FBS1',off:'BL-CHG-33W',name:'33W 氮化镓充电头 单口',cat:'电子 / 充电器',brand:'Нет бренда',img:3,price:890,old:1190,min:700,stk:90,w:.07,dim:{l:5,w:5,h:4},by:'u1',at:'12-12 11:05',up:'12-12 16:30',ready:1,st:'已发布',pb:'PB-7182',po:'BL-CHG-33W'},
 {id:'OD-1071',sh:1,off:'MT-HOM-A11',name:'可折叠储物柜 三层',cat:'家居 / 收纳',brand:'Нет бренда',img:5,price:2190,old:2790,min:1750,stk:38,w:.85,dim:{l:42,w:32,h:28},by:'u1',at:'12-12 09:20',up:'12-12 14:05',ready:1,st:'已发布',pb:'PB-7183',po:'MT-HOM-A11'},
 {id:'OD-1072',sh:2,off:'BL-MIR-L2',name:'LED 补光化妆镜 大号',cat:'美妆 / 美妆工具',brand:'Нет бренда',img:4,price:2590,old:3290,min:2100,stk:22,w:.6,dim:{l:30,w:24,h:6},by:'u2',at:'12-11 10:30',up:'12-11 16:45',ready:1,st:'已发布',pb:'PB-7184',po:'BL-MIR-L2'},
 {id:'OD-1073',sh:1,off:'MT-KIT-R3',name:'厨房多层置物架 加厚款',cat:'家居 / 厨具',brand:'Нет бренда',img:5,price:2390,old:2990,min:1900,stk:34,w:1.6,dim:{l:52,w:28,h:38},by:'u1',at:'12-15 09:10',up:'12-15 11:30',ready:1,att:{'材质':'不锈钢','件数':'1'},st:'已发布',pb:'PB-7185',po:'MT-KIT-R3'},
 {id:'OD-1074',sh:0,wh:'WH-FBS1',off:'BL-EAR-SP1',name:'开放式运动耳机 S1',cat:'电子 / 耳机',brand:'Нет бренда',img:3,price:1990,old:2590,min:1600,stk:36,w:.1,dim:{l:13,w:10,h:5},by:'u2',at:'12-14 09:00',up:'12-14 13:40',ready:1,st:'已发布',pb:'PB-7186',po:'BL-EAR-SP1'},
 {id:'OD-1075',sh:2,off:'BL-HOM-V4',name:'陶瓷花瓶摆件 两件套',cat:'家居 / 装饰',brand:'Нет бренда',img:4,price:1590,old:2090,min:1250,stk:40,w:.8,dim:{l:20,w:14,h:26},by:'u1',at:'12-15 13:10',up:'12-15 17:20',ready:1,st:'已发布',pb:'PB-7187',po:'BL-HOM-V4'}
]

// —— 类目与必填属性（/v1/description-category/*：类目树 + 属性字典） ——
const ozCategoryAttr=[
 {cat:'电子 / 耳机',typeId:17028922,attrs:[['名称','文本','必填'],['品牌','品牌字典','必填','从 Ozon 品牌库选择，非品牌选「Нет бренда」'],['适用人群','字典','必填','成人 / 儿童 / 通用'],['蓝牙版本','字典','必填'],['降噪','布尔','选填'],['电池容量 (mAh)','数值','选填']]},
 {cat:'电子 / 充电器',typeId:17028955,attrs:[['名称','文本','必填'],['品牌','品牌字典','必填'],['功率 (W)','数值','必填'],['接口数量','数值','必填'],['认证证书','文件','必填','俄罗斯 EAC 认证，无证书不可上架']]},
 {cat:'电子 / 键盘',typeId:17028931,attrs:[['名称','文本','必填'],['品牌','品牌字典','必填'],['连接方式','字典','必填','蓝牙 / 无线 2.4G / 有线 Type-C'],['布局','字典','必填','英语 / 俄语 / 俄英双语'],['背光','布尔','选填']]},
 {cat:'电子 / 音频',typeId:17028948,attrs:[['名称','文本','必填'],['品牌','品牌字典','必填'],['蓝牙版本','字典','必填'],['续航 (小时)','数值','必填']]},
 {cat:'家居 / 装饰',typeId:17029903,attrs:[['名称','文本','必填'],['品牌','品牌字典','必填'],['材质','字典','必填'],['数量（件）','数值','必填'],['尺寸 (cm)','文本','选填']]},
 {cat:'家居 / 照明',typeId:17029918,attrs:[['名称','文本','必填'],['品牌','品牌字典','必填'],['光源类型','字典','必填','LED / 卤素'],['功率 (W)','数值','必填'],['色温','字典','选填']]},
 {cat:'家居 / 收纳',typeId:17029927,attrs:[['名称','文本','必填'],['品牌','品牌字典','必填'],['材质','字典','必填'],['容量 (L)','数值','必填']]},
 {cat:'家居 / 厨具',typeId:17029935,attrs:[['名称','文本','必填'],['品牌','品牌字典','必填'],['材质','字典','必填'],['件数','数值','必填']]},
 {cat:'美妆 / 美妆工具',typeId:17031002,attrs:[['名称','文本','必填'],['品牌','品牌字典','必填'],['电源方式','字典','必填','USB 充电 / 电池 / 插电']]},
 {cat:'服装 / T恤',typeId:17034011,attrs:[['名称','文本','必填'],['品牌','品牌字典','必填'],['适用人群','字典','必填','成人 / 儿童 / 通用'],['材质','字典','必填'],['尺码','字典','选填','S / M / L / XL / XXL']]},
 {cat:'鞋靴 / 运动鞋',typeId:17035021,attrs:[['名称','文本','必填'],['品牌','品牌字典','必填'],['适用人群','字典','必填','成人 / 儿童 / 通用'],['鞋面材质','字典','选填','网布 / 皮革 / 合成革 / 帆布'],['尺码','字典','必填','36–45']]}
]
// 需要尺码表的服装 / 鞋靴叶子类目（演示：仅这两个类目展示尺码表区块并参与预检）
const OZ_SIZECHART_CATS=['服装 / T恤','鞋靴 / 运动鞋']
const ozCatNeedsSizeChart=cat=>OZ_SIZECHART_CATS.includes(cat)
// —— 类目变体特征（Ozon 按类目预设，卖家不能自定义；空数组 = 该类目不支持变体，不能按型号合并为一张商品卡） ——
const OZ_VARIANT_ATTRS={
 '电子 / 耳机':['颜色'],
 '电子 / 充电器':['颜色'],
 '电子 / 键盘':['颜色','规格'],
 '电子 / 音频':[],
 '家居 / 装饰':['颜色','规格'],
 '家居 / 照明':['颜色','色温','规格'],
 '家居 / 收纳':['颜色','容量','规格'],
 '家居 / 厨具':['颜色','规格'],
 '美妆 / 美妆工具':['颜色'],
 '服装 / T恤':['颜色','尺码'],
 '鞋靴 / 运动鞋':['颜色','尺码']
}
const OZ_MERGE_KEY='型号名称'
const ozCatVariantAttrs=cat=>OZ_VARIANT_ATTRS[cat]||[]
const ozCatCanMerge=cat=>ozCatVariantAttrs(cat).length>0
// 公共货源类目 → Ozon 类目（仅演示映射；实际以 /v1/description-category/tree 逐级选择）
const OZ_CAT_MAP={'数码音频':'电子 / 音频','电脑配件':'电子 / 键盘','家居照明':'家居 / 照明','家居厨房':'家居 / 厨具','家居收纳':'家居 / 收纳','美妆个护':'美妆 / 美妆工具'}
const ozCatAttrs=cat=>((ozCategoryAttr.find(c=>c.cat===cat)||{}).attrs||[])
// 类目树（/v1/description-category/tree 口径）：一级 → 叶子（带 type_id），编辑弹窗按层级展开选择
const ozCatTree=()=>{const t=[];ozCategoryAttr.forEach(c=>{const [p,l]=c.cat.split(' / ');let g=t.find(x=>x.name===p);if(!g){g={name:p,leaves:[]};t.push(g)}g.leaves.push({name:l,cat:c.cat,typeId:c.typeId})});return t}
// 属性字典候选值（/v1/description-category/attribute/values；演示覆盖常用值，允许输入其他值）
const OZ_ATTR_VALUES={'蓝牙版本':['蓝牙 5.0','蓝牙 5.1','蓝牙 5.2','蓝牙 5.3'],'材质':['ABS','PP','树脂仿陶','玻璃','陶瓷','不锈钢','硅胶','藤编','棉'],'布局':['英语','俄语','俄英双语'],'连接方式':['蓝牙','无线 2.4G','有线 Type-C'],'适用人群':['成人','儿童','通用'],'光源类型':['LED','卤素'],'色温':['暖白','自然光','冷白'],'电源方式':['USB 充电','电池','插电'],'尺码':['S','M','L','XL','XXL','3XL','36','37','38','39','40','41','42','43','44','45'],'鞋面材质':['网布','皮革','合成革','帆布']}
const OZ_BRANDS=['Нет бренда','Baseus','Ugreen','Xiaomi','Anker','Hoco']

// —— 多规格（SKU）演示样本（第 95 轮）：一份草稿 + 一条发布任务 + 成功变体的商品卡同源生成 ——
// rows: [货号后缀, 规格值, 售价, 库存, 条码, 结果(成功/失败/待核实), 错误场景('' / busy / barcode / unknown), 原因]
const ozSkuDraftSeed=[
 // 发布中（待核实）：成功 1 / 待核实 2；点「查询结果」后 冷白 → 成功、樱花粉 → 服务繁忙失败 → 部分成功
 {id:'OD-1051',sh:1,off:'MT-LMP-N3',name:'氛围小夜灯 三色款',cat:'家居 / 照明',img:3,price:1290,old:1690,min:1020,w:.12,dim:{l:9,w:9,h:9},at:'12-16 11:48',up:'12-16 13:02',pb:'PB-7158',by:'u2',st:'发布中',
  tier:['颜色',['暖白','冷白','樱花粉']],rows:[['WW','暖白',1290,20,'29103001','成功','',''],['CW','冷白',1290,18,'29103002','待核实','unknown','模拟结果未返回，需重新查询'],['PK','樱花粉',1390,15,'29103003','待核实','busy','模拟结果未返回，需重新查询']]},
 // 部分成功 10（OD-1052 ~ OD-1061）：条码重复（改条码重发）/ 模拟服务繁忙（可直接重试）/ 1 成功 2 失败（2 个成功商品卡）
 {id:'OD-1052',sh:0,wh:'WH-FBS1',off:'BL-EAR-SPT',name:'入耳式蓝牙耳机 运动款',cat:'电子 / 耳机',img:3,price:1690,old:2190,min:1320,w:.08,dim:{l:9,w:7,h:4},at:'12-16 09:20',up:'12-16 11:50',pb:'PB-7161',by:'u2',tier:['颜色',['曜石黑','云雾白']],
  rows:[['BK','曜石黑',1690,30,'29102101','成功','',''],['WH','云雾白',1690,26,'29102101','失败','barcode','条码与曜石黑款重复，请修改']]},
 {id:'OD-1053',sh:0,wh:'WH-FBS1',off:'BL-KBD-C68',name:'客制化机械键盘 68 键',cat:'电子 / 键盘',img:3,price:3390,old:4190,min:2700,w:.58,dim:{l:34,w:13,h:4},at:'12-16 08:55',up:'12-16 11:35',pb:'PB-7162',by:'u1',att:{'连接方式':'蓝牙','布局':'俄英双语'},tier:['颜色',['深空灰','奶白']],
  rows:[['DG','深空灰',3390,24,'29102201','成功','',''],['WH','奶白',3390,22,'29102202','失败','busy','模拟服务繁忙，可直接重试']]},
 {id:'OD-1054',sh:0,wh:'WH-FBS1',off:'BL-CHG-45W',name:'45W 双口氮化镓充电头',cat:'电子 / 充电器',img:2,price:1390,old:1790,min:1120,w:.09,dim:{l:6,w:6,h:4},at:'12-15 17:20',up:'12-15 19:05',pb:'PB-7163',by:'u2',tier:['颜色',['白色','黑色']],
  rows:[['WH','白色',1390,60,'29102301','成功','',''],['BK','黑色',1390,55,'29102302','失败','busy','模拟服务繁忙，可直接重试']]},
 {id:'OD-1055',sh:0,wh:'WH-FBS1',off:'BL-HOM-D4',name:'桌面收纳抽屉 四层',cat:'家居 / 收纳',img:2,price:1090,old:1490,min:860,w:.65,dim:{l:24,w:18,h:22},at:'12-15 16:10',up:'12-15 18:50',pb:'PB-7164',by:'u1',att:{'材质':'PP','容量 (L)':'18'},tier:['颜色',['象牙白','雾灰']],
  rows:[['IV','象牙白',1090,42,'29102401','成功','',''],['GY','雾灰',1090,40,'29102401','失败','barcode','条码与象牙白款重复，请修改']]},
 {id:'OD-1056',sh:1,off:'MT-HOM-S1',name:'可折叠收纳凳 加厚款',cat:'家居 / 收纳',img:3,price:1590,old:2090,min:1250,w:.8,dim:{l:32,w:32,h:32},at:'12-15 14:40',up:'12-15 17:30',pb:'PB-7165',by:'u2',att:{'材质':'ABS','容量 (L)':'40'},tier:['颜色',['卡其','深灰','墨绿']],
  rows:[['KH','卡其',1590,40,'29102501','成功','',''],['DG','深灰',1590,38,'29102502','成功','',''],['GN','墨绿',1590,36,'29102503','失败','busy','模拟服务繁忙，可直接重试']]},
 {id:'OD-1057',sh:1,off:'MT-HOM-V2',name:'轻奢陶瓷花瓶 两件套',cat:'家居 / 装饰',img:3,price:1990,old:2590,min:1580,w:.9,dim:{l:22,w:15,h:28},at:'12-15 10:35',up:'12-15 13:10',pb:'PB-7166',by:'u1',att:{'材质':'陶瓷','数量（件）':'2'},tier:['颜色',['米白','墨黑']],
  rows:[['IV','米白',1990,26,'29102601','成功','',''],['BK','墨黑',1990,24,'29102601','失败','barcode','条码与米白款重复，请修改']]},
 {id:'OD-1058',sh:1,off:'MT-KIT-F26',name:'麦饭石煎锅 26cm',cat:'家居 / 厨具',img:4,price:2290,old:2890,min:1820,w:1.1,dim:{l:28,w:28,h:8},at:'12-14 15:30',up:'12-14 18:05',pb:'PB-7167',by:'u2',att:{'材质':'不锈钢','件数':'1'},tier:['规格',['26cm','28cm']],
  rows:[['26','26cm',2290,30,'29102701','成功','',''],['28','28cm',2490,28,'29102702','失败','busy','模拟服务繁忙，可直接重试']]},
 {id:'OD-1059',sh:2,off:'BL-MIR-P1',name:'便携化妆镜 带灯款',cat:'美妆 / 美妆工具',img:2,price:1290,old:1690,min:1020,w:.28,dim:{l:20,w:15,h:5},at:'12-14 11:10',up:'12-14 14:35',pb:'PB-7168',by:'u1',tier:['颜色',['樱花粉','象牙白']],
  rows:[['PK','樱花粉',1290,44,'29102801','成功','',''],['IV','象牙白',1290,40,'29102802','失败','busy','模拟服务繁忙，可直接重试']]},
 {id:'OD-1060',sh:2,off:'BL-HOM-V8',name:'干花陶瓷花瓶 三件套',cat:'家居 / 装饰',img:3,price:1490,old:1990,min:1180,w:.75,dim:{l:24,w:16,h:22},at:'12-13 16:20',up:'12-13 18:40',pb:'PB-7169',by:'u2',att:{'材质':'陶瓷','数量（件）':'3'},tier:['颜色',['白瓷','陶土']],
  rows:[['WC','白瓷',1490,36,'29102901','成功','',''],['TC','陶土',1490,34,'29102901','失败','barcode','条码与白瓷款重复，请修改']]},
 {id:'OD-1061',sh:2,off:'BL-BRW-F1',name:'电动洁面仪 硅胶款',cat:'美妆 / 美妆工具',img:2,price:1590,old:2090,min:1250,w:.14,dim:{l:12,w:8,h:5},at:'12-13 10:40',up:'12-13 13:50',pb:'PB-7170',by:'u1',tier:['颜色',['薄荷绿','珊瑚粉']],
  rows:[['MT','薄荷绿',1590,48,'29103101','成功','',''],['CR','珊瑚粉',1590,44,'29103102','失败','busy','模拟服务繁忙，可直接重试']]}
]
function ozSkuDraftBuild(o){
 const d=ozDraftFrom({...o,ready:1,st:o.st,pb:o.pb})
 const skus=o.rows.map(([code,spec,price,stock,barcode,status,err])=>({offerId:o.off+'-'+code,spec,tiers:[spec],variantAttrs:{[o.tier[0]]:spec},price,stock,barcode,demoBusy:err==='busy'?true:undefined,demoUnknown:err==='unknown'?true:undefined}))
 const results=o.rows.map(([code,spec,price,stock,barcode,status,err,reason])=>({offerId:o.off+'-'+code,spec,barcode,price,stock,status,attempt:1,reason:status==='成功'?'':reason,code:status==='成功'?'':{barcode:'DEMO_BARCODE',busy:'DEMO_BUSY',unknown:'DEMO_UNKNOWN'}[err]||''}))
 const ok=results.filter(r=>r.status==='成功'),pend=results.some(r=>r.status==='待核实'),failN=results.filter(r=>r.status==='失败').length
 const kind=(ozWarehouseSeed.find(w=>w.id===d.warehouseId)||{}).kind||'',writable=['FBS','rFBS'].includes(kind)
 const task={id:o.pb,shop:o.sh,draftId:o.id,offerId:o.off,offerIds:skus.map(x=>x.offerId),name:o.name,cat:o.cat,results,status:pend?'待核实':ok.length?'部分成功':'失败',attempt:1,operator:o.by||'u1',createdAt:'2026-'+o.at,updatedAt:'2026-'+o.up,failReason:pend?'':(failN?failN+' 个变体导入失败':'')}
 Object.assign(d,{skus,tier:[{name:o.tier[0],options:o.tier[1]}],model:o.name,stock:skus.reduce((a,x)=>a+x.stock,0),pubState:pend?'发布中':'部分成功',taskId:o.pb,productOfferId:ok[0]?ok[0].offerId:'',failReason:task.failReason,updatedAt:o.up})
 d.history=[[o.up,pend?o.pb+' · 待核实 '+results.filter(r=>r.status==='待核实').length+' 个变体未返回结果':o.pb+' · 成功 '+ok.length+' · 失败 '+failN],[o.up,'提交 /v3/product/import，生成发布任务 '+o.pb],[o.at,'创建多规格草稿（'+o.tier[0]+'：'+o.tier[1].join(' / ')+'）']]
 const cards=ok.map((r,ci)=>{const row=skus.find(x=>x.offerId===r.offerId);return {offerId:r.offerId,sku:0,shop:o.sh,name:o.name,cat:o.cat,brand:'Нет бренда',model:o.name,main:ci===0,variantAttrs:{[o.tier[0]]:row.spec},attrs:{...d.attrs},weight:d.weight,dim:{...d.dim},price:row.price,oldPrice:o.old||0,minPrice:o.min||0,stocks:{[kind]:writable?row.stock:0},idx:0,audit:'审核中',images:o.img||0,rating:0,reviews:0,share:0,skus:[{...row}]}})
 return {draft:d,task,cards}
}
const ozSkuDrafts=[]
ozSkuDraftSeed.forEach(o=>{const b=ozSkuDraftBuild(o);ozSkuDrafts.push(b.draft);ozPublishSeed.push(b.task);b.cards.forEach(c=>ozProductSeed.push(c))})

// —— 共用商品卡（按同一「型号名称」合并为一张商品卡 · 同一店铺 / 类目 / 品牌）与疑似重复卡演示样本 ——
// 每个变体仍是独立商品（独立 offer_id / Ozon SKU），型号名称完全一致才合并到同一张卡；卡级评价挂在主 SKU 上
const ozCardMergeSeed=[
 // 服装 / T恤 · 4 个变体（颜色 × 尺码）共用一张卡
 {offerId:'MT-TSH-100-BK-M',sku:1720382131,shop:1,name:'Sun-100 纯棉圆领T恤',cat:'服装 / T恤',brand:'Нет бренда',model:'Sun-100 纯棉圆领T恤',main:true,variantAttrs:{'颜色':'黑色','尺码':'M'},price:1290,oldPrice:1690,minPrice:1000,stocks:{rFBS:40},idx:.96,audit:'已上架',images:5,rating:4.7,reviews:38,share:3},
 {offerId:'MT-TSH-100-BK-L',sku:1720382132,shop:1,name:'Sun-100 纯棉圆领T恤',cat:'服装 / T恤',brand:'Нет бренда',model:'Sun-100 纯棉圆领T恤',variantAttrs:{'颜色':'黑色','尺码':'L'},price:1290,oldPrice:1690,minPrice:1000,stocks:{rFBS:35},idx:.97,audit:'已上架',images:5,rating:4.7,reviews:0,share:0},
 {offerId:'MT-TSH-100-WH-M',sku:1720382133,shop:1,name:'Sun-100 纯棉圆领T恤',cat:'服装 / T恤',brand:'Нет бренда',model:'Sun-100 纯棉圆领T恤',variantAttrs:{'颜色':'白色','尺码':'M'},price:1290,oldPrice:1690,minPrice:1000,stocks:{rFBS:32},idx:.95,audit:'已上架',images:5,rating:4.7,reviews:0,share:0},
 {offerId:'MT-TSH-100-WH-L',sku:1720382134,shop:1,name:'Sun-100 纯棉圆领T恤',cat:'服装 / T恤',brand:'Нет бренда',model:'Sun-100 纯棉圆领T恤',variantAttrs:{'颜色':'白色','尺码':'L'},price:1290,oldPrice:1690,minPrice:1000,stocks:{rFBS:28},idx:.98,audit:'已上架',images:5,rating:4.7,reviews:0,share:0},
 // 鞋靴 / 运动鞋 · 3 个变体共用一张卡（其中一个库存偏低，演示卡级库存汇总）
 {offerId:'BL-SHOE-RL-BK42',sku:1620114921,shop:0,name:'RunLite 轻量缓震跑鞋',cat:'鞋靴 / 运动鞋',brand:'Нет бренда',model:'RunLite 轻量缓震跑鞋',main:true,variantAttrs:{'颜色':'黑色','尺码':'42'},price:3490,oldPrice:4290,minPrice:2800,stocks:{FBO:26,FBS:8},idx:1.01,audit:'已上架',images:6,rating:4.6,reviews:22,share:3},
 {offerId:'BL-SHOE-RL-BK43',sku:1620114922,shop:0,name:'RunLite 轻量缓震跑鞋',cat:'鞋靴 / 运动鞋',brand:'Нет бренда',model:'RunLite 轻量缓震跑鞋',variantAttrs:{'颜色':'黑色','尺码':'43'},price:3490,oldPrice:4290,minPrice:2800,stocks:{FBO:18,FBS:6},idx:1.02,audit:'已上架',images:6,rating:4.6,reviews:0,share:0},
 {offerId:'BL-SHOE-RL-WH42',sku:1620114923,shop:0,name:'RunLite 轻量缓震跑鞋',cat:'鞋靴 / 运动鞋',brand:'Нет бренда',model:'RunLite 轻量缓震跑鞋',variantAttrs:{'颜色':'白色','尺码':'42'},price:3590,oldPrice:4390,minPrice:2880,stocks:{FBO:0,FBS:5},idx:1.05,audit:'已上架',images:6,rating:4.6,reviews:0,share:0},
 // 家居 / 照明 · 3 个变体（颜色 × 色温，店 1）
 {offerId:'MT-LMP-N1-WH30',sku:1720382201,shop:1,name:'Nordic 护眼台灯 N1',cat:'家居 / 照明',brand:'Нет бренда',model:'Nordic 护眼台灯 N1',main:true,variantAttrs:{'颜色':'白色','色温':'3000K'},price:1990,oldPrice:2590,minPrice:1590,stocks:{rFBS:28},idx:.94,audit:'已上架',images:5,rating:4.8,reviews:31,share:2},
 {offerId:'MT-LMP-N1-WH60',sku:1720382202,shop:1,name:'Nordic 护眼台灯 N1',cat:'家居 / 照明',brand:'Нет бренда',model:'Nordic 护眼台灯 N1',variantAttrs:{'颜色':'白色','色温':'6000K'},price:1990,oldPrice:2590,minPrice:1590,stocks:{rFBS:24},idx:.96,audit:'已上架',images:5,rating:4.8,reviews:0,share:0},
 {offerId:'MT-LMP-N1-BK30',sku:1720382203,shop:1,name:'Nordic 护眼台灯 N1',cat:'家居 / 照明',brand:'Нет бренда',model:'Nordic 护眼台灯 N1',variantAttrs:{'颜色':'黑色','色温':'3000K'},price:2090,oldPrice:2690,minPrice:1670,stocks:{rFBS:19},idx:1.03,audit:'已上架',images:5,rating:4.8,reviews:0,share:0},
 // 家居 / 收纳 · 4 个变体（颜色 × 容量，店 1）
 {offerId:'MT-BOX-60G',sku:1720382211,shop:1,name:'FoldMax 可折叠收纳箱',cat:'家居 / 收纳',brand:'Нет бренда',model:'FoldMax 可折叠收纳箱',main:true,variantAttrs:{'颜色':'雾灰','容量':'60L'},price:2490,oldPrice:2990,minPrice:1990,stocks:{rFBS:46},idx:.92,audit:'已上架',images:5,rating:4.6,reviews:27,share:2},
 {offerId:'MT-BOX-60W',sku:1720382212,shop:1,name:'FoldMax 可折叠收纳箱',cat:'家居 / 收纳',brand:'Нет бренда',model:'FoldMax 可折叠收纳箱',variantAttrs:{'颜色':'米白','容量':'60L'},price:2490,oldPrice:2990,minPrice:1990,stocks:{rFBS:38},idx:.95,audit:'已上架',images:5,rating:4.6,reviews:0,share:0},
 {offerId:'MT-BOX-40G',sku:1720382213,shop:1,name:'FoldMax 可折叠收纳箱',cat:'家居 / 收纳',brand:'Нет бренда',model:'FoldMax 可折叠收纳箱',variantAttrs:{'颜色':'雾灰','容量':'40L'},price:1990,oldPrice:2490,minPrice:1590,stocks:{rFBS:33},idx:.97,audit:'已上架',images:5,rating:4.6,reviews:0,share:0},
 {offerId:'MT-BOX-40W',sku:1720382214,shop:1,name:'FoldMax 可折叠收纳箱',cat:'家居 / 收纳',brand:'Нет бренда',model:'FoldMax 可折叠收纳箱',variantAttrs:{'颜色':'米白','容量':'40L'},price:1990,oldPrice:2490,minPrice:1590,stocks:{rFBS:12},idx:1.08,audit:'已上架',images:5,rating:4.6,reviews:0,share:0},
 // 电子 / 键盘 · 4 个变体（颜色 × 规格，店 0）
 {offerId:'BL-KB-K1-WH87',sku:1620114951,shop:0,name:'KeyPro 机械键盘 K1',cat:'电子 / 键盘',brand:'Нет бренда',model:'KeyPro 机械键盘 K1',main:true,variantAttrs:{'颜色':'奶白','规格':'87键'},price:3590,oldPrice:4390,minPrice:2880,stocks:{FBS:18},idx:.98,audit:'已上架',images:6,rating:4.8,reviews:41,share:3},
 {offerId:'BL-KB-K1-BK87',sku:1620114952,shop:0,name:'KeyPro 机械键盘 K1',cat:'电子 / 键盘',brand:'Нет бренда',model:'KeyPro 机械键盘 K1',variantAttrs:{'颜色':'深空灰','规格':'87键'},price:3590,oldPrice:4390,minPrice:2880,stocks:{FBS:15},idx:1.00,audit:'已上架',images:6,rating:4.8,reviews:0,share:0},
 {offerId:'BL-KB-K1-WH104',sku:1620114953,shop:0,name:'KeyPro 机械键盘 K1',cat:'电子 / 键盘',brand:'Нет бренда',model:'KeyPro 机械键盘 K1',variantAttrs:{'颜色':'奶白','规格':'104键'},price:3990,oldPrice:4790,minPrice:3200,stocks:{FBS:12},idx:1.02,audit:'已上架',images:6,rating:4.8,reviews:0,share:0},
 {offerId:'BL-KB-K1-BK104',sku:1620114954,shop:0,name:'KeyPro 机械键盘 K1',cat:'电子 / 键盘',brand:'Нет бренда',model:'KeyPro 机械键盘 K1',variantAttrs:{'颜色':'深空灰','规格':'104键'},price:3990,oldPrice:4790,minPrice:3200,stocks:{FBO:9,FBS:6},idx:1.04,audit:'已上架',images:6,rating:4.8,reviews:0,share:0},
 // 家居 / 厨具 · 3 个变体（颜色 × 规格，店 1）
 {offerId:'MT-POT-20W',sku:1720382231,shop:1,name:'ChefLite 不粘炒锅',cat:'家居 / 厨具',brand:'Нет бренда',model:'ChefLite 不粘炒锅',main:true,variantAttrs:{'颜色':'奶白','规格':'20cm'},price:2190,oldPrice:2790,minPrice:1750,stocks:{rFBS:30},idx:.93,audit:'已上架',images:5,rating:4.7,reviews:24,share:2},
 {offerId:'MT-POT-24W',sku:1720382232,shop:1,name:'ChefLite 不粘炒锅',cat:'家居 / 厨具',brand:'Нет бренда',model:'ChefLite 不粘炒锅',variantAttrs:{'颜色':'奶白','规格':'24cm'},price:2490,oldPrice:3090,minPrice:1990,stocks:{rFBS:22},idx:.96,audit:'已上架',images:5,rating:4.7,reviews:0,share:0},
 {offerId:'MT-POT-24B',sku:1720382233,shop:1,name:'ChefLite 不粘炒锅',cat:'家居 / 厨具',brand:'Нет бренда',model:'ChefLite 不粘炒锅',variantAttrs:{'颜色':'曜黑','规格':'24cm'},price:2490,oldPrice:3090,minPrice:1990,stocks:{rFBS:16},idx:1.01,audit:'已上架',images:5,rating:4.7,reviews:0,share:0},
 // 美妆 / 美妆工具 · 2 个变体（颜色，店 2）
 {offerId:'BL-BRS-8PK',sku:1730182261,shop:2,name:'SoftGlow 化妆刷 8 支装',cat:'美妆 / 美妆工具',brand:'Нет бренда',model:'SoftGlow 化妆刷 8 支装',main:true,variantAttrs:{'颜色':'樱花粉'},price:1190,oldPrice:1590,minPrice:950,stocks:{FBP:60},idx:.91,audit:'已上架',images:5,rating:4.5,reviews:18,share:2},
 {offerId:'BL-BRS-8MT',sku:1730182262,shop:2,name:'SoftGlow 化妆刷 8 支装',cat:'美妆 / 美妆工具',brand:'Нет бренда',model:'SoftGlow 化妆刷 8 支装',variantAttrs:{'颜色':'薄荷绿'},price:1190,oldPrice:1590,minPrice:950,stocks:{FBP:48},idx:.94,audit:'已上架',images:5,rating:4.5,reviews:0,share:0},
 // 电子 / 耳机 · 2 个变体（颜色，店 0）
 {offerId:'BL-TWS-P2-BK',sku:1620114971,shop:0,name:'SoundAir P2 降噪耳机',cat:'电子 / 耳机',brand:'Нет бренда',model:'SoundAir P2 降噪耳机',main:true,variantAttrs:{'颜色':'曜石黑'},price:2790,oldPrice:3490,minPrice:2230,stocks:{FBO:34,FBS:10},idx:.99,audit:'已上架',images:6,rating:4.6,reviews:29,share:3},
 {offerId:'BL-TWS-P2-WH',sku:1620114972,shop:0,name:'SoundAir P2 降噪耳机',cat:'电子 / 耳机',brand:'Нет бренда',model:'SoundAir P2 降噪耳机',variantAttrs:{'颜色':'云雾白'},price:2790,oldPrice:3490,minPrice:2230,stocks:{FBO:22,FBS:8},idx:1.03,audit:'已上架',images:6,rating:4.6,reviews:0,share:0},
 // 电子 / 音频 · 类目无变体特征（不可合并，无型号、无变体）——演示非所有类目都能合并
 {offerId:'BL-SPK-M1',sku:1620114981,shop:0,name:'SoundBox 便携蓝牙音箱',cat:'电子 / 音频',brand:'Нет бренда',price:2990,oldPrice:3690,minPrice:2390,stocks:{FBO:15},idx:1.00,audit:'已上架',images:5,rating:4.5,reviews:12,share:1},
 // 疑似重复商品卡（同店 / 同类目 / 同品牌 + 名称完全一致，且都未填型号名称）：列表顶部据此提示合并
 {offerId:'MT-HOM-A1X',sku:1720382141,shop:1,name:'北欧风陶瓷花瓶 三件套',cat:'家居 / 装饰',brand:'Нет бренда',price:2690,oldPrice:3490,minPrice:2150,stocks:{rFBS:22},idx:1.02,audit:'已上架',images:6,rating:4.7,reviews:19,share:2},
 // 第二组疑似重复卡（家居 / 装饰，演示多组提示与分别去合并）
 {offerId:'MT-HOM-C1',sku:1720382240,shop:1,name:'原木风桌面收纳架',cat:'家居 / 装饰',brand:'Нет бренда',price:1690,oldPrice:2190,minPrice:1350,stocks:{rFBS:17},idx:1.04,audit:'已上架',images:5,rating:4.4,reviews:0,share:0},
 {offerId:'MT-HOM-C1X',sku:1720382241,shop:1,name:'原木风桌面收纳架',cat:'家居 / 装饰',brand:'Нет бренда',price:1690,oldPrice:2190,minPrice:1350,stocks:{rFBS:21},idx:.99,audit:'已上架',images:5,rating:4.4,reviews:8,share:1}
]
// 置顶展示，在线商品首屏按商品卡分组即可看到共用商品卡与疑似重复卡
ozCardMergeSeed.slice().reverse().forEach(c=>ozProductSeed.unshift(c))

// —— 搜索词（/v1/search-queries/top-russian 口径，需 Premium Pro；覆盖 3 家已授权店铺，offerId 关联商品卡）——
const ozSearchQueries=[
 {q:'tws 蓝牙耳机',offerId:'BL-TWS-A1',shop:0,imp:48200,clicks:1720,orders:64,note:'有利指数 + 搜索加权 7.5%，流量主力词'},
 {q:'降噪 蓝牙耳机',offerId:'BL-TWS-A1',shop:0,imp:26400,clicks:780,orders:31,note:'长尾词 CTR 3.0%，转化稳定'},
 {q:'蓝牙耳机 青春版',offerId:'BL-TWS-A2',shop:0,imp:18900,clicks:500,orders:24,note:'价格带偏低，适合活动期放量'},
 {q:'氮化镓 65w 快充',offerId:'BL-CHG-65W',shop:0,imp:21600,clicks:610,orders:22,note:'中等指数 1.08，排名第 4 页'},
 {q:'充电器 三口 快充',offerId:'BL-CHG-65W',shop:0,imp:11200,clicks:250,orders:9,note:'CTR 2.2% 偏弱，主图缺功率卖点'},
 {q:'磁吸充电宝 20000',offerId:'BL-PWB-20K',shop:0,imp:15800,clicks:520,orders:18,note:'FBO 缺货，FBS 发货转化受限'},
 {q:'充电宝 磁吸 快充',offerId:'BL-PWB-20K',shop:0,imp:8600,clicks:210,orders:7,note:'FBO 零库存，建议走供货单补货'},
 {q:'usb-c 快充线',offerId:'BL-CBL-C1',shop:0,imp:33400,clicks:470,orders:9,note:'价格指数不利（1.31），点击率偏低'},
 {q:'扩展坞 type-c',offerId:'BL-HUB-7',shop:0,imp:9700,clicks:240,orders:6,note:'中等指数，类目词竞争激烈'},
 {q:'无线鼠标 静音',offerId:'BL-MSE-W1',shop:0,imp:14300,clicks:350,orders:12,note:'指数 1.02 踩线，可小幅让价拿加权'},
 {q:'陶瓷花瓶 三件套',offerId:'MT-HOM-A1',shop:1,imp:12400,clicks:390,orders:11,note:'rFBS 直发时效 15–22 天，转化受限'},
 {q:'折叠收纳箱 60l',offerId:'MT-HOM-A2',shop:1,imp:9800,clicks:280,orders:8,note:'指数 1.01，稳定出单'},
 {q:'收纳箱 可折叠 加厚',offerId:'MT-HOM-A2',shop:1,imp:5200,clicks:130,orders:4,note:'长尾词，CTR 2.5%'},
 {q:'珊瑚绒毛毯 加厚',offerId:'MT-HOM-A3',shop:1,imp:15600,clicks:420,orders:12,note:'冬季词曝光上升，中等指数 1.09'},
 {q:'不锈钢 厨房置物架',offerId:'MT-KIT-A1',shop:1,imp:8600,clicks:190,orders:5,note:'价格指数不利（1.34），建议降幅到 1.02'},
 {q:'硅胶厨具 十件套',offerId:'MT-KIT-A2',shop:1,imp:10500,clicks:310,orders:10,note:'有利指数 0.92，点击→下单 3.2%'},
 {q:'感应垃圾桶 12l',offerId:'MT-HOM-A4',shop:1,imp:7300,clicks:160,orders:5,note:'零库存，货件中断中'},
 {q:'led 化妆镜 带灯',offerId:'BL-LED-D1',shop:2,imp:16800,clicks:520,orders:19,note:'FBP 合作仓发货，转化最好'},
 {q:'带灯化妆镜 桌面',offerId:'BL-LED-D1',shop:2,imp:9200,clicks:260,orders:9,note:'长尾词，CTR 2.8%'},
 {q:'温湿度计 蓝牙',offerId:'BL-SNH-S1',shop:2,imp:21400,clicks:640,orders:26,note:'指数 1.00，搜索排名第 2 位'},
 {q:'室内温湿度计 智能',offerId:'BL-SNH-S1',shop:2,imp:12800,clicks:350,orders:12,note:'CTR 2.7%，可补场景主图'},
 {q:'护眼台灯 充电',offerId:'BL-LMP-R1',shop:2,imp:13500,clicks:380,orders:11,note:'中等指数 1.07，台灯词竞争低'},
 {q:'充电台灯 学习',offerId:'BL-LMP-R1',shop:2,imp:6800,clicks:170,orders:5,note:'长尾词，库存 26 件偏紧'}
]
const ozQueryPrice=q=>{const p=ozProductSeed.find(x=>x.offerId===q.offerId);return p?p.price:0}
// 商品卡完整形态（详情 / 编辑用）：按类目属性字典补品牌与必填属性、按 offer_id 稳定派生重量与包装尺寸、生成 description
function ozProductFull(p){
 const dict=ozCatAttrs(p.cat),attrs={...(p.attrs||{})}
 dict.forEach(([n,t,req])=>{if(attrs[n]!==undefined&&String(attrs[n]).trim()!=='')return;if(n==='名称')attrs[n]=p.name;else if(n==='品牌')attrs[n]=p.brand||'Нет бренда';else if(req==='必填')attrs[n]=OZ_ATTR_FILL[n]||''})
 const brand=p.brand||attrs['品牌']||'Нет бренда',h=ozQHash(p.offerId)
 const weight=p.weight||+(0.08+(h%40)/100).toFixed(2),dim=(p.dim&&p.dim.l)?p.dim:{l:8+h%26,w:6+h%18,h:3+h%10}
 const spec=dict.filter(([n])=>n!=='名称'&&attrs[n]).map(([n])=>`<li>${n}：${attrs[n]}</li>`).join('')
 const desc=p.desc||`<p>${p.name}，Ozon「${p.cat}」类目商品，品牌 ${brand}，卖家货号 ${p.offerId}。</p><ul>${spec||'<li>按所选物流方式与仓库时效发货</li>'}<li>包装清单以实物为准，支持 Ozon 物流配送。</li></ul>`
 // 商品卡识别与维护信息：条码（EAN-13，460 开头为俄罗斯 GS1 前缀）、库存警戒线、上架 / 最后更新时间，均按 offer_id 稳定派生
 const barcode=p.barcode||String(4600000000000+(h*7919)%900000000)
 const stockWarn=+p.stockWarn||20
 const createdAt=p.createdAt||`2026-11-${String(5+h%20).padStart(2,'0')} ${String(9+h%9).padStart(2,'0')}:${String(h%6)}0`
 const updatedAt=p.updatedAt||`2026-12-${String(2+h%13).padStart(2,'0')} ${String(9+(h*3)%10).padStart(2,'0')}:${String((h*7)%6)}0`
 // 采购成本（CNY，利润分析用）：商品卡无 cost 时按 offer_id 稳定派生，已有 cost（模板 / 草稿带入）保留
 const cost=+p.cost||18+h%56
 return {...p,cost,brand,attrs,desc,weight,dim,barcode,stockWarn,createdAt,updatedAt,skus:(p.skus||[])}
}
const ozQHash=s=>{let h=0;for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;return h%997}
// 累计取整分配：保证按天合计 = 种子总量（尾日吃余数）
const ozAlloc=(total,w,W)=>{let run=0,prev=0;return w.map((x,j)=>{run+=total*x/W;const cur=j===w.length-1?total:Math.round(run);const v=cur-prev;prev=cur;return v})}
// 搜索词按天拆分（只落在近 14 天），供流量趋势 / 漏斗与店铺范围过滤使用
const ozQueryDaily=ozSearchQueries.map((q,qi)=>{
 const w=Array.from({length:OZ_DAYS},(_,j)=>.7+.6*ozSeed(ozQHash(q.q)+qi*17+j*5)),W=w.reduce((a,b)=>a+b,0),price=ozQueryPrice(q)
 const aI=ozAlloc(q.imp,w,W),aC=ozAlloc(q.clicks,w,W),aO=ozAlloc(q.orders,w,W)
 return {q,rows:Array.from({length:OZ_DAYS},(_,j)=>({d:OZ_HIST-OZ_DAYS+j,imp:aI[j],clicks:aC[j],orders:aO[j],gmv:aO[j]*price}))}
})
function ozTraffic(shops,days){
 const n=Math.min(days||OZ_DAYS,OZ_DAYS),from=OZ_HIST-n,ids=shops.map(s=>s.i)
 const daily=Array.from({length:n},(_,j)=>({d:from+j,day:ozDay(from+j-(OZ_HIST-1)),imp:0,clicks:0,orders:0,gmv:0}))
 const queries=[]
 ozQueryDaily.forEach(({q,rows})=>{
  if(!ids.includes(q.shop))return
  const r={imp:0,clicks:0,orders:0,gmv:0}
  rows.forEach(x=>{if(x.d<from)return;const t=daily[x.d-from];t.imp+=x.imp;t.clicks+=x.clicks;t.orders+=x.orders;t.gmv+=x.gmv;r.imp+=x.imp;r.clicks+=x.clicks;r.orders+=x.orders;r.gmv+=x.gmv})
  queries.push({...q,...r,ctr:r.imp?r.clicks/r.imp:0,cvr:r.clicks?r.orders/r.clicks:0})
 })
 const tot=daily.reduce((a,x)=>({imp:a.imp+x.imp,clicks:a.clicks+x.clicks,orders:a.orders+x.orders,gmv:a.gmv+x.gmv}),{imp:0,clicks:0,orders:0,gmv:0})
 return {daily,tot:{...tot,ctr:tot.imp?tot.clicks/tot.imp:0,cvr:tot.clicks?tot.orders/tot.clicks:0},queries}
}
// 商品卡维度的搜索流量（按 offer_id 汇总搜索词）
function ozOfferTraffic(shops,days){
 const map={}
 ozTraffic(shops,days).queries.forEach(q=>{
  const o=map[q.offerId]||(map[q.offerId]={imp:0,clicks:0,orders:0,gmv:0})
  o.imp+=q.imp;o.clicks+=q.clicks;o.orders+=q.orders;o.gmv+=q.gmv
 })
 Object.values(map).forEach(o=>{o.ctr=o.imp?o.clicks/o.imp:0;o.cvr=o.clicks?o.orders/o.clicks:0})
 return map
}

// 客户运营：waitHours 和 canSend 是演示快照，不代表接口字段；photos / videos 为买家晒图数量，仅用于展示标签
// 评价 37 条（5★ 18 / 4★ 7 / 3★ 5 / 2★ 4 / 1★ 3；未回复 18 / 已回复 19；低分待跟进 11 / 已处理 1）
const ozReviewSeed=[
 {id:'RV-3001',shop:0,offerId:'BL-TWS-A1',rating:5,buyer:'Алена К.',text:'降噪效果好，物流 3 天到莫斯科。',day:'12-15',status:'未回复',reply:'',photos:1},
 {id:'RV-3002',shop:0,offerId:'BL-TWS-A1',rating:3,buyer:'Дмитрий С.',text:'续航不如描述，充电盒有划痕。',day:'12-14',status:'未回复',reply:'',photos:2},
 {id:'RV-3003',shop:0,offerId:'BL-CBL-C1',rating:2,buyer:'Ирина П.',text:'线太硬，价格比别家贵。',day:'12-13',status:'未回复',reply:''},
 {id:'RV-3004',shop:1,offerId:'MT-HOM-A1',rating:4,buyer:'Мария Ж.',text:'花瓶不错，但是等了两周多。',day:'12-12',status:'已回复',reply:'感谢反馈，rFBS 直发预计 15–22 天，已备注物流时效。'},
 {id:'RV-3005',shop:1,offerId:'MT-KIT-A2',rating:5,buyer:'Татьяна Г.',text:'硅胶质量很好，没有异味。',day:'12-11',status:'已回复',reply:'感谢支持！'},
 {id:'RV-3006',shop:2,offerId:'BL-LED-D1',rating:5,buyer:'Айгуль К.',text:'镜子亮度很合适，包装完好。',day:'12-10',status:'已回复',reply:'感谢好评！'},
 // —— 第 108 轮扩充：6 → 37 条（覆盖 3 家已授权店铺、含晒图 / 仅评分 / 已处理样本）——
 {id:'RV-3007',shop:0,offerId:'BL-TWS-A1',rating:5,buyer:'Дмитрий С.',text:'第二次回购，降噪比上一代更稳，地铁上通话也清楚。',day:'12-16',status:'未回复',reply:'',photos:2},
 {id:'RV-3008',shop:0,offerId:'BL-TWS-A2',rating:4,buyer:'Ирина П.',text:'音质不错，就是充电盒容易沾指纹。',day:'12-16',status:'未回复',reply:''},
 {id:'RV-3009',shop:0,offerId:'BL-PWB-20K',rating:5,buyer:'Сергей В.',text:'磁吸吸力够，能给手机充两次半。',day:'12-15',status:'已回复',reply:'感谢反馈！磁吸充电宝建议搭配 20W 以上充电头给本体补电。',photos:1},
 {id:'RV-3010',shop:0,offerId:'BL-PWB-20K',rating:2,buyer:'Ольга М.',text:'用了两周容量明显下降，客服说正常。',day:'12-15',status:'未回复',reply:''},
 {id:'RV-3011',shop:0,offerId:'BL-CHG-65W',rating:5,buyer:'Павел Т.',text:'一个头同时给笔记本和手机充电，出差只带它。',day:'12-15',status:'已回复',reply:'感谢支持！三口同时使用时会自动分配功率，属正常现象。'},
 {id:'RV-3012',shop:0,offerId:'BL-CHG-65W',rating:1,buyer:'Наталья Р.',text:'收到就是坏的，插上没反应。',day:'12-14',status:'未回复',reply:'',photos:3},
 {id:'RV-3013',shop:0,offerId:'BL-HUB-7',rating:4,buyer:'Екатерина Л.',text:'接口够用，4K 60Hz 点亮正常，线有点短。',day:'12-14',status:'已回复',reply:'感谢反馈，扩展坞自带线长约 15 厘米，可配合延长线使用。'},
 {id:'RV-3014',shop:0,offerId:'BL-HUB-7',rating:1,buyer:'Дмитрий С.',text:'接显示器偶尔闪屏，换了两个屏都一样。',day:'12-13',status:'未回复',reply:'',handled:true},
 {id:'RV-3015',shop:0,offerId:'BL-MSE-W1',rating:3,buyer:'Ирина П.',text:'静音确实静音，滚轮手感一般。',day:'12-12',status:'已回复',reply:'感谢建议，滚轮阻尼偏紧属于出厂设定，使用一周后会顺滑一些。'},
 {id:'RV-3016',shop:0,offerId:'BL-KBD-M3',rating:5,buyer:'Сергей В.',text:'三模切换很快，75 配列不占桌面。',day:'12-12',status:'未回复',reply:'',photos:2,videos:1},
 {id:'RV-3017',shop:0,offerId:'BL-CBL-C1',rating:5,buyer:'Ольга М.',text:'',day:'12-11',status:'未回复',reply:''},
 {id:'RV-3018',shop:0,offerId:'BL-EAR-LITE',rating:4,buyer:'Павел Т.',text:'轻，跑步不掉，低音偏少。',day:'12-11',status:'已回复',reply:'感谢反馈，可在手机均衡器里适当提升低频。'},
 {id:'RV-3019',shop:0,offerId:'BL-CHG-33W',rating:3,buyer:'Наталья Р.',text:'充电速度可以，发热比想象中大。',day:'12-10',status:'已回复',reply:'氮化镓充电头高负载时表面温度约 45–55℃，属于正常范围。'},
 {id:'RV-3020',shop:0,offerId:'BL-TWS-A1',rating:5,buyer:'Екатерина Л.',text:'降噪和戴感都不错，物流 5 天到圣彼得堡。',day:'12-09',status:'已回复',reply:'感谢好评！'},
 {id:'RV-3021',shop:1,offerId:'MT-HOM-A2',rating:5,buyer:'Мария Ж.',text:'收纳箱很能装，折叠后不占地方，已回购第二个。',day:'12-16',status:'未回复',reply:'',photos:1},
 {id:'RV-3022',shop:1,offerId:'MT-KIT-A1',rating:4,buyer:'Владимир Н.',text:'架子挺稳，安装说明是中文的，看图也能装。',day:'12-15',status:'已回复',reply:'感谢反馈，安装页已补充图示步骤，后续批次会附中俄双语说明。'},
 {id:'RV-3023',shop:1,offerId:'MT-HOM-A1',rating:2,buyer:'Анна Б.',text:'第二件有磕碰，包装里没有缓冲棉。',day:'12-15',status:'未回复',reply:'',photos:2},
 {id:'RV-3024',shop:1,offerId:'MT-KIT-A2',rating:5,buyer:'Татьяна Г.',text:'十件套齐全，硅胶没有异味，耐高温。',day:'12-14',status:'已回复',reply:'感谢支持，硅胶可耐 230℃ 高温，可放心进烤箱。'},
 {id:'RV-3025',shop:1,offerId:'MT-HOM-A3',rating:4,buyer:'Игорь Д.',text:'毛毯很软，颜色比图片深一点。',day:'12-13',status:'未回复',reply:''},
 {id:'RV-3026',shop:1,offerId:'MT-HOM-A4',rating:1,buyer:'Елена Ф.',text:'感应不灵敏，手伸过去两秒才开盖。',day:'12-12',status:'未回复',reply:'',photos:1},
 {id:'RV-3027',shop:1,offerId:'MT-KTR-A1',rating:5,buyer:'Мария Ж.',text:'',day:'12-12',status:'已回复',reply:'感谢支持！'},
 {id:'RV-3028',shop:1,offerId:'MT-HOM-A6',rating:3,buyer:'Владимир Н.',text:'收纳筐偏软，装重物会变形。',day:'12-11',status:'已回复',reply:'布艺收纳筐建议单筐承重不超过 8 公斤，重物可搭配内衬使用。'},
 {id:'RV-3029',shop:1,offerId:'MT-HOM-A11',rating:5,buyer:'Анна Б.',text:'三层储物柜刚好放进衣帽间，推拉顺畅。',day:'12-10',status:'未回复',reply:'',photos:2},
 {id:'RV-3030',shop:1,offerId:'MT-HOM-A3',rating:5,buyer:'Татьяна Г.',text:'给父母买的，说盖着不扎皮肤。',day:'12-09',status:'已回复',reply:'感谢信任！'},
 {id:'RV-3031',shop:2,offerId:'BL-SNH-S1',rating:5,buyer:'Айгуль К.',text:'和手机 App 连上很快，数据准确。',day:'12-16',status:'已回复',reply:'感谢反馈，温湿度计每 30 秒同步一次数据。'},
 {id:'RV-3032',shop:2,offerId:'BL-SNH-S1',rating:3,buyer:'Ерлан А.',text:'蓝牙连久了会断，重新打开 App 又好了。',day:'12-15',status:'未回复',reply:''},
 {id:'RV-3033',shop:2,offerId:'BL-LMP-R1',rating:4,buyer:'Данияр С.',text:'亮度三档可调，夹在床头很稳，充电口有点紧。',day:'12-14',status:'已回复',reply:'感谢反馈，Type-C 接口为防尘做了偏紧设计，多插拔几次会顺滑。'},
 {id:'RV-3034',shop:2,offerId:'BL-MIR-L2',rating:5,buyer:'Жанна Т.',text:'补光够亮，大号尺寸化全妆很合适。',day:'12-13',status:'未回复',reply:'',photos:2},
 {id:'RV-3035',shop:2,offerId:'BL-SNH-S2',rating:2,buyer:'Виктор К.',text:'屏幕数字在亮处看不清。',day:'12-12',status:'未回复',reply:''},
 {id:'RV-3036',shop:2,offerId:'BL-LED-D1',rating:5,buyer:'Айгуль К.',text:'灯光柔和，不刺眼，底座稳重。',day:'12-11',status:'已回复',reply:'感谢好评！'},
 {id:'RV-3037',shop:2,offerId:'BL-LMP-R1',rating:5,buyer:'Ерлан А.',text:'护眼效果不错，孩子写作业用。',day:'12-10',status:'已回复',reply:'感谢支持！'}
]
// 买家问答 25 条（未回答 15 / 已回答 10；等待 ≥24h 8 条）
const ozQuestionSeed=[
 {id:'Q-2001',waitHours:3,shop:0,offerId:'BL-PWB-20K',buyer:'Дмитрий С.',text:'支持华为 66W 快充吗？',day:'12-16',status:'未回答',answer:''},
 {id:'Q-2002',waitHours:26,shop:0,offerId:'BL-HUB-7',buyer:'Сергей В.',text:'能外接 4K 60Hz 显示器吗？',day:'12-15',status:'未回答',answer:''},
 {id:'Q-2003',waitHours:0,shop:1,offerId:'MT-HOM-A3',buyer:'Игорь Д.',text:'毛毯会掉毛吗？',day:'12-13',status:'已回答',answer:'已做防掉毛处理，首次使用建议冷水轻洗。'},
 {id:'Q-2004',waitHours:96,shop:2,offerId:'BL-SNH-S1',buyer:'Айгуль К.',text:'温湿度计支持米家吗？',day:'12-12',status:'未回答',answer:''},
 // —— 第 108 轮扩充：4 → 25 条 ——
 {id:'Q-2005',waitHours:1,shop:0,offerId:'BL-TWS-A1',buyer:'Алена К.',text:'支持同时连接两台设备吗？',day:'12-16',status:'未回答',answer:''},
 {id:'Q-2006',waitHours:5,shop:0,offerId:'BL-TWS-A1',buyer:'Павел Т.',text:'单耳续航多久？充电盒能充几次？',day:'12-16',status:'未回答',answer:''},
 {id:'Q-2007',waitHours:9,shop:0,offerId:'BL-CHG-65W',buyer:'Екатерина Л.',text:'可以给 MacBook Air 充电吗？',day:'12-16',status:'未回答',answer:''},
 {id:'Q-2008',waitHours:14,shop:0,offerId:'BL-KBD-M3',buyer:'Ирина П.',text:'三模是蓝牙 + 2.4G + 有线吗？',day:'12-15',status:'未回答',answer:''},
 {id:'Q-2009',waitHours:30,shop:0,offerId:'BL-TWS-A2',buyer:'Ольга М.',text:'耳机是入耳式还是半入耳？',day:'12-15',status:'未回答',answer:''},
 {id:'Q-2010',waitHours:52,shop:0,offerId:'BL-CBL-C1',buyer:'Наталья Р.',text:'线支持 100W 快充吗？',day:'12-14',status:'未回答',answer:''},
 {id:'Q-2011',waitHours:72,shop:0,offerId:'BL-EAR-LITE',buyer:'Дмитрий С.',text:'跑步出汗多，防水等级多少？',day:'12-13',status:'未回答',answer:''},
 {id:'Q-2012',waitHours:0,shop:0,offerId:'BL-PWB-20K',buyer:'Сергей В.',text:'充电宝能带上飞机吗？',day:'12-12',status:'已回答',answer:'额定能量 74Wh，低于民航 100Wh 限制，可随身携带。'},
 {id:'Q-2013',waitHours:0,shop:0,offerId:'BL-HUB-7',buyer:'Ольга М.',text:'Windows 和 Mac 都能用吗？',day:'12-14',status:'已回答',answer:'支持 Windows 10/11、macOS 12 及以上，即插即用。'},
 {id:'Q-2014',waitHours:0,shop:0,offerId:'BL-CHG-33W',buyer:'Павел Т.',text:'头里附带充电线吗？',day:'12-12',status:'已回答',answer:'包装仅含充电头，线材需另购。'},
 {id:'Q-2015',waitHours:0,shop:0,offerId:'BL-MSE-W1',buyer:'Екатерина Л.',text:'鼠标是静音的吗？',day:'12-11',status:'已回答',answer:'左右键为静音微动，滚轮为普通编码器。'},
 {id:'Q-2016',waitHours:2,shop:1,offerId:'MT-HOM-A1',buyer:'Мария Ж.',text:'花瓶可以装水养花吗？',day:'12-16',status:'未回答',answer:''},
 {id:'Q-2017',waitHours:38,shop:1,offerId:'MT-HOM-A2',buyer:'Владимир Н.',text:'箱子单只承重多少？能叠放吗？',day:'12-14',status:'未回答',answer:''},
 {id:'Q-2018',waitHours:60,shop:1,offerId:'MT-KIT-A1',buyer:'Анна Б.',text:'三层架子每层能放多重？',day:'12-13',status:'未回答',answer:''},
 {id:'Q-2019',waitHours:0,shop:1,offerId:'MT-KIT-A2',buyer:'Татьяна Г.',text:'硅胶铲可以进洗碗机吗？',day:'12-13',status:'已回答',answer:'可进洗碗机，建议放上层，避免和刀具紧贴清洗。'},
 {id:'Q-2020',waitHours:0,shop:1,offerId:'MT-HOM-A4',buyer:'Игорь Д.',text:'垃圾桶质保多久？',day:'12-12',status:'已回答',answer:'整机质保 1 年，感应模块非人为损坏免费换新。'},
 {id:'Q-2021',waitHours:0,shop:1,offerId:'MT-HOM-A11',buyer:'Елена Ф.',text:'柜子需要自己组装吗？',day:'12-11',status:'已回答',answer:'需要简易组装，包装内附安装图示和螺丝包。'},
 {id:'Q-2022',waitHours:20,shop:2,offerId:'BL-LED-D1',buyer:'Жанна Т.',text:'镜子可以 USB 供电吗？',day:'12-15',status:'未回答',answer:''},
 {id:'Q-2023',waitHours:45,shop:2,offerId:'BL-SNH-S2',buyer:'Виктор К.',text:'适合放冰箱里测温度吗？',day:'12-14',status:'未回答',answer:''},
 {id:'Q-2024',waitHours:0,shop:2,offerId:'BL-LMP-R1',buyer:'Данияр С.',text:'台灯有电池吗？拔电能用多久？',day:'12-12',status:'已回答',answer:'内置 1800mAh 电池，满电中档亮度可用约 4 小时。'},
 {id:'Q-2025',waitHours:0,shop:2,offerId:'BL-LED-D1',buyer:'Айгуль К.',text:'灯光色温可以调吗？',day:'12-11',status:'已回答',answer:'支持三档色温（3000K / 4200K / 6000K）。'}
]
// 买家聊天 18 个会话（待回复 10 / 已回复 8；未读 8）；msgs 第三项为演示时间，可缺省
const ozChatSeed=[
 {id:'CH-4101',waitHours:0,canSend:true,shop:0,buyer:'Айгуль К.',posting:'FBS-5510012-0004',topic:'发货进度咨询',msgs:[['买家','订单什么时候交运？','12-15 09:12'],['卖家','今天 14:00 前送达分拣中心。','12-15 09:40']],status:'已回复'},
 {id:'CH-4102',waitHours:8,canSend:true,shop:0,buyer:'Дмитрий',posting:'FBO-3301882-0011',topic:'商品疑问',msgs:[['买家','耳机有俄语说明书吗？','12-16 08:10']],status:'待回复'},
 {id:'CH-4103',waitHours:30,canSend:true,shop:1,buyer:'Мария',posting:'rFBS-7700211-0004',topic:'退货咨询',msgs:[['买家','不合适可以退吗？','12-15 11:05'],['买家','包装已经拆了，还能退吗？','12-15 11:06']],status:'待回复'},
 {id:'CH-4104',waitHours:0,canSend:false,shop:2,buyer:'Ерлан',posting:'FBP-6600431-0001',topic:'物流查询',msgs:[['买家','物流一直没更新','12-14 18:20'],['卖家','已联系合作仓核实。','12-14 19:02']],status:'已回复'},
 // —— 第 108 轮扩充：4 → 18 个会话（3 店 9 / 5 / 4）——
 {id:'CH-4105',waitHours:3,canSend:true,shop:0,buyer:'Ольга М.',posting:'FBS-5510012-0003',topic:'物流查询',msgs:[['买家','物流显示已揽收，为什么三天没更新？','12-16 11:20'],['买家','收件地址是莫斯科州，需要自提吗？','12-16 11:22']],status:'待回复'},
 {id:'CH-4106',waitHours:0,canSend:true,shop:0,buyer:'Сергей В.',posting:'FBO-3301882-0011',topic:'商品疑问',msgs:[['买家','这款耳机可以同时连手机和电脑吗？','12-15 14:20'],['卖家','支持双设备连接，在 App 里打开「多点连接」即可。','12-15 14:36'],['买家','好的，说明书里没看到这一项，谢谢。','12-15 14:40'],['卖家','不客气，有需要随时联系。','12-15 14:42']],status:'已回复'},
 {id:'CH-4107',waitHours:18,canSend:true,shop:0,buyer:'Ирина П.',posting:'FBS-5510012-0002',topic:'订单改址',msgs:[['买家','地址填错了，可以改成圣彼得堡的地址吗？','12-15 17:30']],status:'待回复'},
 {id:'CH-4108',waitHours:0,canSend:true,shop:0,buyer:'Павел Т.',posting:'FBO-3301882-0010',topic:'发票咨询',msgs:[['买家','可以提供电子发票吗？','12-14 10:15'],['卖家','Ozon 订单可在个人中心「订单 → 下载单据」获取电子凭证。','12-14 10:40']],status:'已回复'},
 {id:'CH-4109',waitHours:46,canSend:true,shop:0,buyer:'Наталья Р.',posting:'FBS-5510012-0006',topic:'商品故障',msgs:[['买家','充电头用了三天就不工作了，怎么处理？','12-14 09:50'],['买家','包装盒还在，可以换新吗？','12-14 09:52']],status:'待回复'},
 {id:'CH-4110',waitHours:0,canSend:true,shop:0,buyer:'Екатерина Л.',posting:'FBS-5510012-0005',topic:'退货咨询',msgs:[['买家','充电宝容量和描述不符，想退货','12-13 16:05'],['卖家','非常抱歉，可在「订单 → 申请退货」提交，运费由我们承担。','12-13 16:30'],['买家','已经提交申请了','12-13 16:44']],status:'已回复'},
 {id:'CH-4111',waitHours:26,canSend:true,shop:0,buyer:'Дмитрий С.',posting:'FBO-3301882-0010',topic:'包装破损',msgs:[['买家','外包装被压扁了，数据线会不会断？','12-15 08:40']],status:'待回复',unread:false},
 {id:'CH-4112',waitHours:0,canSend:true,shop:1,buyer:'Владимир Н.',posting:'rFBS-7700211-0002',topic:'发货进度咨询',msgs:[['买家','收纳箱什么时候发货？','12-14 12:10'],['卖家','rFBS 直发 48 小时内出库，运单号出来后会在订单里更新。','12-14 12:25'],['买家','好的，谢谢','12-14 12:30']],status:'已回复'},
 {id:'CH-4113',waitHours:5,canSend:true,shop:1,buyer:'Анна Б.',posting:'rFBS-7700211-0001',topic:'订单改址',msgs:[['买家','收件人电话写错了，怎么修改？','12-16 10:02']],status:'待回复'},
 {id:'CH-4114',waitHours:0,canSend:true,shop:1,buyer:'Татьяна Г.',posting:'rFBS-7700211-0005',topic:'商品疑问',msgs:[['买家','置物架需要自己打孔安装吗？','12-13 13:15'],['卖家','免打孔，配件含免钉胶和膨胀螺丝两种方案。','12-13 13:40']],status:'已回复'},
 {id:'CH-4115',waitHours:12,canSend:true,shop:1,buyer:'Игорь Д.',posting:'rFBS-7700211-0003',topic:'物流查询',msgs:[['买家','运单 CN-EX-99120 一直显示在义乌','12-15 20:10']],status:'待回复',unread:false},
 {id:'CH-4116',waitHours:0,canSend:true,shop:2,buyer:'Айгуль К.',posting:'FBP-6600431-0002',topic:'商品疑问',msgs:[['买家','温湿度计可以挂在墙上吗？','12-13 09:20'],['卖家','背面有挂孔，也可用附带的磁吸贴吸附在冰箱上。','12-13 09:45']],status:'已回复'},
 {id:'CH-4117',waitHours:22,canSend:true,shop:2,buyer:'Жанна Т.',posting:'FBP-6600431-0004',topic:'退货咨询',msgs:[['买家','化妆镜灯光偏黄，可以换货吗？','12-15 15:10']],status:'待回复'},
 {id:'CH-4118',waitHours:40,canSend:true,shop:2,buyer:'Виктор К.',posting:'FBP-6600431-0003',topic:'发票咨询',msgs:[['买家','公司采购需要发票，怎么开？','12-14 16:40']],status:'待回复'}
]

// 结算单与银行回单样本（一店一期一张）。结算单 = 期初未结 + 本期应计 + 调整项；
// 2026-12A 的本期应计由 ozDaily() 派生（derive:true，见 ozFinNormalize），其余账期超出 28 天本地日表，用静态样本。
const OZ_PAY_FIELDS=([code,period,payDate,status,rows,derive])=>rows.map(([shop,opening,accrual,adjust,status2])=>({
 id:'PAY-'+code+(shop?'-'+shop:''),shop,period,payDate,status:status2||status,opening,accrual,adjust,amount:derive?0:opening+accrual+adjust,...(derive?{derive:true}:{})
}))
const ozPayoutSeed=[
 ...OZ_PAY_FIELDS(['2026-12A','2026-12-01 ~ 2026-12-15','2026-12-25','等待付款',[[0,0,0,0],[1,0,0,0],[2,0,0,0]],true]),
 ...OZ_PAY_FIELDS(['2026-11B','2026-11-16 ~ 2026-11-30','2026-12-16','已付款',[[0,0,299900,-1200],[1,0,146220,0],[2,0,83700,0]]]),
 ...OZ_PAY_FIELDS(['2026-11A','2026-11-01 ~ 2026-11-15','2026-11-25','已付款',[[0,0,271500,0],[1,0,133650,150],[2,0,81240,0]]]),
 ...OZ_PAY_FIELDS(['2026-10B','2026-10-16 ~ 2026-10-31','2026-11-10','已付款',[[0,0,263800,0],[1,0,128400,0],[2,0,79800,0]]])
]
// 已付款 7 张：已匹配 5 / 有差异 2（11A-1 −74.50、11B-2 +60）/ 待核对 2（11B、11B-1 未登记回单）；等待付款 3 张不可登记回单
const ozReceiptSeed=[
 ['PAY-2026-11A',0,271500,'2026-11-26','BK-1126-01'],
 ['PAY-2026-11A-1',1,133725.50,'2026-11-27','BK-1127-02'],
 ['PAY-2026-11A-2',2,81240,'2026-11-26','BK-1126-03'],
 ['PAY-2026-11B-2',2,83760,'2026-12-16','BK-1216-03'],
 ['PAY-2026-10B',0,263800,'2026-11-10','BK-1110-01'],
 ['PAY-2026-10B-1',1,128400,'2026-11-11','BK-1111-02'],
 ['PAY-2026-10B-2',2,79800,'2026-11-10','BK-1110-03']
].map(([id,shop,amount,date,ref])=>({id,shop,amount,date,ref,note:'演示回单',user:'u1'}))
// 账户余额快照（待结算 / 可提现，合计 = 店铺 balance）；提现流水为本地模拟，不向平台发起提现
const ozBalanceSeed=[
 {shop:0,pending:124560,available:59670},
 {shop:1,pending:61280,available:34860},
 {shop:2,pending:24940,available:18840}
]
const ozWithdrawSeed=[
 {id:'WD-2101',shop:0,at:'2026-12-08 10:20',amount:100000,acct:'结算账户 · RUB ••4821',status:'已到账',done:'2026-12-09'},
 {id:'WD-2102',shop:0,at:'2026-12-14 16:05',amount:60000,acct:'结算账户 · RUB ••4821',status:'处理中',done:''},
 {id:'WD-2103',shop:1,at:'2026-12-05 09:40',amount:50000,acct:'结算账户 · RUB ••7730',status:'已到账',done:'2026-12-06'},
 {id:'WD-2104',shop:1,at:'2026-12-12 11:15',amount:28000,acct:'结算账户 · RUB ••7730',status:'已到账',done:'2026-12-13'},
 {id:'WD-2105',shop:1,at:'2026-12-15 14:30',amount:20000,acct:'结算账户 · RUB ••7730',status:'处理中',done:''},
 {id:'WD-2106',shop:2,at:'2026-12-02 10:00',amount:40000,acct:'结算账户 · RUB ••9056',status:'已到账',done:'2026-12-03'},
 {id:'WD-2107',shop:2,at:'2026-12-11 15:20',amount:15000,acct:'结算账户 · RUB ••9056',status:'已到账',done:'2026-12-12'}
]
// 平台应计与本地账面日表的差异样本（模拟 /v1/finance/accrual/by-day 返回的调整项）：平台应计净额 = 账面应计净额 + diff
const ozAccrualDiffSeed=[
 {d:27,shop:0,type:'时点差（退款本金）',diff:5980,note:'退货 RET-900101 平台 12-16 才确认退款，账面按退货入库日已冲减'},
 {d:26,shop:0,type:'罚款 / 扣款',diff:-3000,note:'逾期发货扣款（错误指数超 4% 的附加费用）'},
 {d:25,shop:1,type:'广告补偿',diff:1200,note:'CPC 曝光不足返还，平台计入应计调整'},
 {d:23,shop:0,type:'平台调整',diff:1460,note:'平台价格指数修正差价补偿'},
 {d:22,shop:1,type:'罚款 / 扣款',diff:-500,note:'货件逾期交接扣款'},
 {d:21,shop:2,type:'平台调整',diff:860,note:'平台价差补偿，尚未映射到本地费用分类'},
 {d:19,shop:1,type:'未映射类型',diff:-240,note:'应计类型「配送延迟赔付」不在映射表中'},
 {d:18,shop:2,type:'时点差（退款本金）',diff:1180,note:'退货确认跨日，账面早 1 天冲减'},
 {d:17,shop:0,type:'平台调整',diff:1500,note:'促销差价补偿'},
 {d:16,shop:1,type:'广告补偿',diff:640,note:'CPC 活动提前结束返还'}
]
const OZ_FIN_REASONS=['时点差（退款本金）','广告补偿','平台调整','罚款 / 扣款','未映射类型','汇率尾差','其他']
const ozReportSeed=[
 {id:'daily',name:'每日收支汇总',desc:'按店铺和日期列出成交、退款本金、六类费用与应计净额'},
 {id:'lines',name:'费用分类明细',desc:'逐项列出正负金额，适合透视分析'},
 {id:'types',name:'应计按类型汇总',desc:'按收支类型汇总所选天数的金额与占成交额比例'},
 {id:'payments',name:'结算核对表',desc:'逐单列出结算单构成、银行实收、差额与流水号'},
 {id:'recon',name:'对账差异表',desc:'平台应计与账面日表的逐笔差异、差异类型与核销状态'},
 {id:'profit',name:'利润表',desc:'按店铺列出应计净额、广告花费、采购成本与预估利润'}
]

// —— 价格调整记录（手动改价 / 采纳建议价 / 批量调价写入；同一商品每小时最多 10 次） ——
const ozPriceLogSeed=[
 {id:'PL-7001',offerId:'BL-TWS-A1',shop:0,from:2390,to:2190,by:'Nina Wu',at:'12-16 10:12',src:'采纳建议价'},
 {id:'PL-7002',offerId:'BL-CBL-C1',shop:0,from:450,to:390,by:'Nina Wu',at:'12-15 16:40',src:'手动改价'},
 {id:'PL-7003',offerId:'MT-KIT-A1',shop:1,from:2590,to:2390,by:'陈晨',at:'12-15 11:05',src:'手动改价'},
 {id:'PL-7004',offerId:'BL-LMP-R1',shop:2,from:2490,to:2290,by:'陈晨',at:'12-14 09:30',src:'采纳建议价'}
]

// —— 折扣申请（Ozon 邀请卖家降价 · /v1/actions/discounts-task/*）：同意即按建议价改价，拒绝需说明 ——
const ozDiscountSeed=[
 {id:'DT-8001',shop:0,offerId:'BL-PWB-20K',reqPrice:2100,from:'12-23',to:'12-29',status:'待处理',created:'12-16 09:12',note:'价格指数中等，平台邀请参加 12 月大促'},
 {id:'DT-8002',shop:1,offerId:'MT-HOM-A3',reqPrice:1290,from:'12-23',to:'12-31',status:'待处理',created:'12-16 10:05',note:'家居类目活动邀约，走量款建议参降'},
 {id:'DT-8003',shop:0,offerId:'BL-HUB-7',reqPrice:1500,from:'12-18',to:'12-25',status:'已同意',created:'12-15 08:40',note:'已按 ₽1,500 参加冬季大促返场'},
 {id:'DT-8004',shop:2,offerId:'BL-SNH-S1',reqPrice:520,from:'12-15',to:'12-20',status:'已拒绝',created:'12-14 16:20',note:'低于促销限制 ₽620，利润不达标'},
 {id:'DT-8005',shop:1,offerId:'MT-KIT-A1',reqPrice:1850,from:'12-10',to:'12-16',status:'已过期',created:'12-09 11:00',note:'超时未处理，平台自动关闭'},
 {id:'DT-8006',shop:2,offerId:'BL-LMP-R1',reqPrice:2050,from:'12-24',to:'12-30',status:'待处理',created:'12-16 11:30',note:'灯具类目活动邀约，建议价高于促销限制 ₽1,800'},
 // —— 第 105 轮扩充：6 → 16（待处理 7 / 已同意 3 / 已拒绝 3 / 已过期 3）——
 {id:'DT-8007',shop:0,offerId:'BL-MSE-W1',reqPrice:590,from:'12-24',to:'12-30',status:'待处理',created:'12-16 09:40',note:'鼠标类目年末活动邀约，建议价接近促销限制 ₽560'},
 {id:'DT-8008',shop:1,offerId:'MT-HOM-A2',reqPrice:1250,from:'12-23',to:'12-31',status:'待处理',created:'12-16 10:20',note:'收纳类目冬季活动邀约，走量款建议参降'},
 {id:'DT-8009',shop:2,offerId:'BL-LMP-R1',reqPrice:1990,from:'12-24',to:'12-30',status:'待处理',created:'12-16 11:05',note:'灯具类目活动邀约，建议价接近最低价，利润空间有限'},
 {id:'DT-8010',shop:2,offerId:'BL-SNH-S2',reqPrice:690,from:'12-22',to:'12-28',status:'已同意',created:'12-15 14:20',note:'已按 ₽690 参加家居仪表专场'},
 {id:'DT-8011',shop:0,offerId:'BL-KBD-M3',reqPrice:4190,from:'12-20',to:'12-26',status:'已同意',created:'12-15 09:30',note:'已按 ₽4,190 参加键盘品类日'},
 {id:'DT-8012',shop:1,offerId:'MT-KIT-A2',reqPrice:1690,from:'12-21',to:'12-27',status:'已拒绝',created:'12-15 16:10',note:'按建议价后毛利不足 8%，不参降'},
 {id:'DT-8013',shop:0,offerId:'BL-CHG-65W',reqPrice:1790,from:'12-19',to:'12-25',status:'已拒绝',created:'12-14 15:40',note:'现价已有 12% 活动折扣，暂不重复参降'},
 {id:'DT-8014',shop:2,offerId:'BL-LED-D1',reqPrice:1590,from:'12-09',to:'12-15',status:'已过期',created:'12-08 10:15',note:'超时未处理，平台自动关闭'},
 {id:'DT-8015',shop:1,offerId:'MT-HOM-A6',reqPrice:1050,from:'12-08',to:'12-14',status:'已过期',created:'12-07 16:30',note:'超时未处理，平台自动关闭'},
 {id:'DT-8016',shop:0,offerId:'BL-TWS-A2',reqPrice:1190,from:'12-24',to:'12-31',status:'待处理',created:'12-16 11:50',note:'耳机类目年末活动邀约，建议价高于促销限制 ₽1,180'}
]
// —— 批量策略（Tengo 自研，非平台 API）：按策略对指定 SKU 试算底价 / 库存并批量报名平台活动或我的促销 ——
// activityId 绑定平台活动（target='平台活动'），promoId 绑定我的促销（target='我的促销'）；rounds[].target 为当轮目标名称快照
const ozStrategySeed=[
 {id:'MS-4001',shop:0,name:'冬季耳机活动批量报名',target:'平台活动',activityId:'ACT-6901',promoId:'',status:'运行中',interval:30,discount:.15,minStock:30,stockCap:200,skus:['BL-TWS-A1','BL-TWS-A2'],created:'12-14',rounds:[{at:'12-16 14:00',target:'TWS 蓝牙耳机大促',scanned:2,submitted:2,skipped:0,reasons:[]}]},
 {id:'MS-4002',shop:1,name:'家居厨房促销周',target:'我的促销',activityId:'',promoId:'SP-5011',status:'运行中',interval:60,discount:.10,minStock:20,stockCap:150,skus:['MT-KIT-A1','MT-KIT-A2','MT-HOM-A1'],created:'12-13',rounds:[{at:'12-16 13:00',target:'家居摆设 9 折',scanned:3,submitted:3,skipped:0,reasons:[]}]},
 {id:'MS-4003',shop:0,name:'清仓 · 线材配件报名',target:'平台活动',activityId:'ACT-6905',promoId:'',status:'已暂停',interval:30,discount:.20,minStock:5,stockCap:50,skus:['BL-CBL-C1'],created:'12-12',rounds:[{at:'12-15 18:00',target:'黑五清仓专场',scanned:1,submitted:0,skipped:1,reasons:['库存超上限 1']}]},
 {id:'MS-4004',shop:2,name:'美妆节促销码报名',target:'我的促销',activityId:'',promoId:'SP-5021',status:'运行中',interval:30,discount:.10,minStock:10,stockCap:150,skus:['BL-LED-D1','BL-LMP-R1','BL-SNH-S2'],created:'12-15',rounds:[{at:'12-16 15:00',target:'美妆节满 1500 ₽ 立减 200 ₽',scanned:3,submitted:2,skipped:1,reasons:['库存低于活动库存下限 1']}]},
 {id:'MS-4005',shop:1,name:'家居新势力限时报名',target:'平台活动',activityId:'ACT-6907',promoId:'',status:'已暂停',interval:60,discount:.18,minStock:20,stockCap:80,skus:['MT-KIT-A1','MT-HOM-A4','MT-HOM-A1'],created:'12-12',rounds:[{at:'12-15 20:00',target:'家居收纳季',scanned:3,submitted:2,skipped:1,reasons:['库存低于活动库存下限 1']}]},
 {id:'MS-4006',shop:0,name:'配件促销 8% 折扣报名',target:'我的促销',activityId:'',promoId:'SP-5002',status:'运行中',interval:45,discount:.08,minStock:20,stockCap:150,skus:['BL-PWB-20K','BL-HUB-7','BL-MSE-W1'],created:'12-15',rounds:[{at:'12-16 14:30',target:'充电配件 8% 折扣',scanned:3,submitted:2,skipped:1,reasons:['库存低于活动库存下限 1']}]},
 // —— 第 105 轮扩充：6 → 12（运行中 8 / 已暂停 3 / 已完成 1 为存储态，另 2 条随目标活动结束自动判为已完成）——
 {id:'MS-4007',shop:2,name:'美妆个护周批量报名',target:'平台活动',activityId:'ACT-6908',promoId:'',status:'运行中',interval:30,discount:.25,minStock:10,stockCap:120,skus:['BL-LED-D1','BL-LMP-R1','BL-SNH-S2'],created:'12-15',rounds:[{at:'12-16 15:10',target:'美妆个护周',scanned:3,submitted:2,skipped:1,reasons:['售价低于活动价上限 1']},{at:'12-16 14:40',target:'美妆个护周',scanned:3,submitted:3,skipped:0,reasons:[]}]},
 {id:'MS-4008',shop:0,name:'工具焕新 · 数码配件报名',target:'平台活动',activityId:'ACT-6906',promoId:'',status:'运行中',interval:30,discount:.22,minStock:20,stockCap:180,skus:['BL-KBD-M3','BL-PWB-20K','BL-HUB-7'],created:'12-14',rounds:[{at:'12-16 14:20',target:'岁末工具焕新',scanned:3,submitted:3,skipped:0,reasons:[]}]},
 {id:'MS-4009',shop:1,name:'厨具焕新 · 12% 报名',target:'平台活动',activityId:'ACT-6909',promoId:'',status:'运行中',interval:60,discount:.12,minStock:20,stockCap:150,skus:['MT-KIT-A1','MT-KIT-A2'],created:'12-16',rounds:[{at:'12-16 15:20',target:'厨具焕新计划',scanned:2,submitted:1,skipped:1,reasons:['价格指数偏高（>1.3）1']}]},
 {id:'MS-4010',shop:2,name:'美妆工具 5% 码补量',target:'我的促销',activityId:'',promoId:'SP-5013',status:'已暂停',interval:45,discount:.05,minStock:15,stockCap:100,skus:['BL-LED-D1','BL-LMP-R1','BL-SNH-S1'],created:'12-13',rounds:[{at:'12-15 11:10',target:'美妆工具 5% 促销码',scanned:3,submitted:3,skipped:0,reasons:[]}]},
 {id:'MS-4011',shop:0,name:'双 11 正式场报名（已收尾）',target:'平台活动',activityId:'ACT-6916',promoId:'',status:'运行中',interval:60,discount:.30,minStock:20,stockCap:200,skus:['BL-TWS-A1','BL-CHG-65W'],created:'11-10',rounds:[{at:'11-12 10:00',target:'双 11 正式场',scanned:2,submitted:1,skipped:1,reasons:['库存超上限 1']},{at:'11-11 10:00',target:'双 11 正式场',scanned:2,submitted:2,skipped:0,reasons:[]}]},
 {id:'MS-4012',shop:1,name:'秋季家居焕新报名（已收尾）',target:'平台活动',activityId:'ACT-6917',promoId:'',status:'运行中',interval:60,discount:.20,minStock:20,stockCap:120,skus:['MT-HOM-A1','MT-HOM-A3'],created:'10-14',rounds:[{at:'10-20 09:30',target:'秋季家居焕新',scanned:2,submitted:2,skipped:0,reasons:[]}]}
]
// —— 广告策略（Tengo 自研）：按条件筛选未结束活动并执行暂停 / 调预算 / 调出价 ——
const ozAdStrategySeed=[
 {id:'AS-9001',name:'ROAS 低于 3 先降预算',status:'运行中',auto:true,lastAuto:'2026-12-16',minSpend:1000,cond:{metric:'roas',op:'<',val:3},act:{type:'budget_pct',val:-20},runs:[{at:'12-16 14:00',trigger:'手动',operator:'u1',rule:'ROAS < 3 → 周预算 −20%',matched:4,applied:3,skipped:['PC-8815 已达下限或取整后无变化'],changes:['PC-8806 ₽3,500 → ₽2,800','PC-8807 ₽4,200 → ₽4,000','PC-8811 ₽9,800 → ₽7,840','PC-8815 跳过 · 已达下限']}]},
 {id:'AS-9002',name:'高 ROAS 放量 +20%',status:'运行中',auto:true,lastAuto:'2026-12-16',minSpend:1000,cond:{metric:'roas',op:'>=',val:3.5},act:{type:'budget_pct',val:20},runs:[{at:'12-16 14:00',trigger:'手动',operator:'u1',rule:'ROAS ≥ 3.5 → 周预算 +20%',matched:2,applied:2,skipped:[],changes:['PC-8801 ₽12,600 → ₽15,120','PC-8814 ₽4,900 → ₽5,880']},{at:'12-16 00:30',trigger:'自动',rule:'ROAS ≥ 3.5 → 周预算 +20%',matched:2,applied:2,skipped:[],changes:['PC-8801 ₽12,600 → ₽15,120','PC-8814 ₽4,900 → ₽5,880']}]},
 {id:'AS-9003',name:'低效活动直接暂停',status:'已暂停',auto:false,lastAuto:'',minSpend:0,cond:{metric:'roas',op:'<',val:2.5},act:{type:'pause',val:0},runs:[]},
 {id:'AS-9004',name:'ДРР 高于 34% 收紧点击目标',status:'运行中',auto:true,lastAuto:'2026-12-16',minSpend:1000,cond:{metric:'drr',op:'>',val:.34},act:{type:'bid_pct',val:-15},runs:[{at:'12-15 10:30',trigger:'手动',operator:'u2',rule:'ДРР > 34% → 点击目标 −15%',matched:3,applied:3,skipped:[],changes:['PC-8806 ₽19 → ₽16','PC-8811 ₽17 → ₽14','PC-8815 ₽13 → ₽11']}]},
 {id:'AS-9005',name:'单活动花费超 ₽9,000 暂停复核',status:'运行中',auto:false,lastAuto:'',minSpend:0,cond:{metric:'spend',op:'>=',val:9000},act:{type:'pause',val:0},runs:[]},
 {id:'AS-9006',name:'ROAS 低于 2 直接暂停',status:'已暂停',auto:false,lastAuto:'',minSpend:1000,cond:{metric:'roas',op:'<',val:2},act:{type:'pause',val:0},runs:[]}
]

// —— 持久层 ——
const ozDefaults=()=>({
 products:ozProductSeed.map(p=>ozProductFull(p)),
 postings:ozPostingSeed.map(p=>({...p,items:p.items.map(i=>({...i}))})),
 returns:ozReturnSeed.map(r=>({...r})),
 supplies:ozSupplySeed.map(s=>({...s,lines:s.lines.map(l=>({...l}))})),
 warehouses:ozWarehouseSeed.map(w=>({...w,methods:[...w.methods]})),
 actions:ozActionSeed.map(a=>({...a})),
 promos:ozPromoSeed.map(p=>({...p})),
 campaigns:ozCampaigns.map(c=>({...c})),
 publishTasks:ozPublishSeed.map(t=>({...t})),
 templates:ozTplSeed.map(t=>JSON.parse(JSON.stringify(t))),
 reviews:ozReviewSeed.map(r=>({...r})),
 questions:ozQuestionSeed.map(q=>({...q})),
 chats:ozChatSeed.map(c=>({...c,msgs:c.msgs.map(m=>m.slice())})),
 receipts:ozReceiptSeed.map(r=>({...r})),
 payouts:ozPayoutSeed.map(p=>({...p})),
 reports:ozReportSeed.map(r=>({...r})),
 withdraws:ozWithdrawSeed.map(w=>({...w})),
 finRecon:{},
 priceLog:ozPriceLogSeed.map(x=>({...x})),
 costLog:[],
 mergeLog:[],
 discountTasks:ozDiscountSeed.map(x=>({...x})),
 strategies:ozStrategySeed.map(x=>JSON.parse(JSON.stringify(x))),
 adStrategies:ozAdStrategySeed.map(x=>JSON.parse(JSON.stringify(x))),
 drafts:ozDraftSeed.concat(ozDraftExtra.map(ozDraftFrom),ozSkuDrafts).map(d=>({desc:'',skus:[],tier:[],skuName:'',tplId:'',tplName:'',sizeChartTplId:'',model:'',...d,attrs:{...(d.attrs||{})},dim:{...d.dim},images:[...(d.images||[])],history:(d.history||[]).map(h=>[...h])})),
 seq:{task:7240,supply:3020,promo:5045,review:3010,draft:1135,plog:7010,dt:8025,strategy:4030,adst:9005,wh:20,merge:6100},
 // 补货计划参数（第 109 轮）：lead = 备货提前期（天），safe = 安全天数；可售天数 ≤ lead 为紧急、≤ lead + safe 为预警
 restockCfg:{lead:7,safe:7}
})
// 旧缓存迁移（导入任务版 → 发布记录版）：imports 逐行展开为 publishTasks（保留原 id），草稿 importState / importId 改为 pubState / taskId
function ozMigrateLegacy(raw){
 if(Array.isArray(raw.imports)&&raw.imports.length){
  raw.publishTasks=raw.publishTasks||[]
  raw.imports.forEach(im=>{
   const lines=(im.lines&&im.lines.length)?im.lines:[{draftId:'',offerId:'',name:im.file||''}]
   lines.forEach(ln=>{
    if(raw.publishTasks.some(t=>t.id===im.id&&t.offerId===ln.offerId))return
    const er=(im.errors||[]).find(e=>e.offerId===ln.offerId),at='2026-'+String(im.created||'12-16 00:00')
    const st=im.status==='处理中'?'处理中':er?'失败':'成功'
    raw.publishTasks.push({id:im.id,shop:im.shop,draftId:ln.draftId||'',offerId:ln.offerId||'',name:ln.name||im.file||'',cat:'',status:st,audit:st==='成功'?'审核中':'',sku:0,attempt:1,operator:'u1',createdAt:at,updatedAt:at,failReason:er?er.reason:'',errorCode:''})
   })
  })
  delete raw.imports
 }
 const stMap={'导入中':'发布中','导入失败':'发布失败','已导入':'已发布'}
 // 低库存样本：老缓存的这两款还是原高库存值，补成低库存（<20），库存视图「低库存」筛选才不是空开关
 ;(raw.products||[]).forEach(p=>{if(p.offerId==='BL-MSE-W1'&&p.stocks&&p.stocks.FBO===150&&p.stocks.FBS===20)p.stocks={FBO:13,FBS:4};if(p.offerId==='BL-SNH-S2'&&p.stocks&&p.stocks.FBP===160)p.stocks={FBP:9}})
 raw.drafts=(raw.drafts||[]).map(d=>{
  const n={...d}
  if(n.importState!==undefined){if(!n.pubState)n.pubState=stMap[n.importState]||n.importState||'';delete n.importState}
  if(n.importId!==undefined){if(!n.taskId)n.taskId=n.importId||null;delete n.importId}
  return n
 })
 return raw
}
// 旧缓存迁移（营销活动）：优惠券并入「我的促销」的促销码机制；卖家促销补 mech / items；平台活动 joined 计数 → members / autoAdd
function ozMigrateMkt(raw){
 const prods=raw.products||[]
 const shopItems=(si,n)=>prods.filter(p=>p.shop===si&&p.audit==='已上架').sort((a,b)=>(b.share||0)-(a.share||0)).slice(0,n).map(p=>p.offerId)
 ;(raw.promos||[]).forEach(p=>{
  if(p.mech)return
  p.mech=p.type==='积分'?'免息分期':'折扣'
  if(!Array.isArray(p.items))p.items=shopItems(p.shop,Math.min(+p.skus||2,4))
  if(p.mech==='免息分期')p.months=p.months||6
  p.from=p.from||'12-16';p.to=p.to||'12-31';p.status=p.status||'进行中';p.discount=+p.discount||0
  p.audience=p.audience||{type:'all',val:''}
  p.geo=p.geo||{cities:[],warehouses:[]}
  p.stats=p.stats||{gmv:0,orders:0,buyers:0}
  delete p.type;delete p.skus
 })
 ;(raw.actions||[]).forEach(a=>{
  a.discount=+a.discount||0;a.from=a.from||'12-16';a.to=a.to||'12-31'
  if(Array.isArray(a.members))return
  const up=prods.filter(p=>p.audit==='已上架').sort((x,y)=>(y.share||0)-(x.share||0))
  const picks=Array.isArray(a.joined)?a.joined.map(j=>typeof j==='string'?up.find(p=>p.offerId===j):j).filter(Boolean):up.slice(0,Math.max(0,Math.min(+a.joined||0,up.length)))
  a.members=picks.map(p=>({shop:p.shop,offerId:p.offerId,price:Math.max(p.minPrice||0,Math.round(p.price*(1-a.discount))),stock:30,at:'12-15 10:00'}))
  a.autoAdd=a.autoAdd||[]
  a.idx=a.idx||'中等'
  delete a.joined
 })
 if(Array.isArray(raw.coupons)&&raw.coupons.length){
  raw.promos=raw.promos||[]
  raw.coupons.forEach(c=>{
   if(raw.promos.some(p=>p.id===c.id))return
   raw.promos.push({id:c.id,shop:c.shop,name:c.name,mech:'促销码',discount:c.discount||0,amount:c.amount||0,threshold:c.threshold||0,from:c.from,to:c.to,
    status:c.status==='已停用'?'已暂停':c.status,items:shopItems(c.shop,3),
    codes:[{code:c.code,used:c.used||0,once:false,hidden:false}],
    audience:{type:'all',val:''},geo:{cities:[],warehouses:[]},stats:{gmv:0,orders:0,buyers:0}})
  })
 }
 if(Array.isArray(raw.strategies))raw.strategies.forEach(s=>{if(s.target==='卖家促销')s.target='我的促销'})
 ;(raw.discountTasks||[]).forEach(t=>{if(!t.status)t.status='待处理'})
 delete raw.coupons
 return raw
}
// 旧缓存迁移（仓储履约）：FBO 供货单补 lines（旧的只有 units / sku 数字，按 share 拆成商品清单）、仓库补地址 / 截单格式、
// 退货把 FBS 的「待决策」改成「运输中」（FBS 退货由卖家入库处理，不走 rFBS 接受 / 拒绝），货件补标记要求与交接单样本
function ozLegacySupplyLines(s,prods){
 const ps=(prods||[]).filter(p=>p.shop===s.shop&&p.audit==='已上架').sort((a,b)=>(b.share||0)-(a.share||0)).slice(0,Math.max(1,+s.sku||1))
 const tot=ps.reduce((a,p)=>a+(+p.share||0),0)||1,units=Math.max(1,+s.units||1)
 let used=0
 return ps.map((p,i)=>{const last=i===ps.length-1,qty=last?Math.max(1,units-used):Math.max(1,Math.round(units*(+p.share||0)/tot));used+=qty;return {offerId:p.offerId,qty}})
}
function ozMigrateOps(raw,def){
 const prods=raw.products||[]
 ;(raw.warehouses||[]).forEach(w=>{
  if(w.cutoff&&w.cutoff.includes(' · '))w.cutoff=w.cutoff.split(' · ')[0]
  if(w.address===undefined){const s=(def.warehouses||[]).find(x=>x.id===w.id);w.address=s?s.address:''}
  delete w.limit;delete w.stockSku
 })
 ;(raw.supplies||[]).forEach(s=>{
  if(!Array.isArray(s.lines))s.lines=ozLegacySupplyLines(s,prods)
  if(!s.cargo||s.cargo<1)s.cargo=1
  delete s.units;delete s.sku
 })
 ;(raw.returns||[]).forEach(r=>{
  if(r.scheme==='FBS'&&r.status==='待决策')r.status='运输中'
  if(r.id==='RET-900101'&&r.status==='运输中'){r.status='已入库';r.note=r.note||'退货已到仓，待确认回补库存并退款'}
 })
 ;(raw.postings||[]).forEach(p=>{
  if(p.no==='FBS-5510012-0001'&&p.status==='awaiting_packaging')p.markedRequired=true
  if(p.no==='FBS-5510012-0005'&&p.status==='delivering'&&!p.act)p.act='ACT-790001'
  if(p.no==='FBP-6600431-0003'&&p.status==='awaiting_deliver'&&!p.tracking){p.status='delivering';p.shipBy='合作仓已发货';p.tracking='OZN-77110234'}
 })
 return raw
}
function ozLoad(){
 let raw=null;try{raw=JSON.parse(localStorage.getItem(OZ_STORE)||'null')}catch(_){}
 const def=ozDefaults()
 if(!raw||raw.v!==1)return {...def,v:1}
 raw=ozMigrateOps(ozMigrateMkt(ozMigrateLegacy(raw)),def)
 // 旧缓存按 id 补齐新增种子，已持久化的改动保留
 const merge=(key,idKey='id')=>{
  const have=new Set((raw[key]||[]).map(x=>x[idKey]));const add=def[key].filter(x=>!have.has(x[idKey]))
  raw[key]=(raw[key]||[]).concat(add)
 }
 ;['products','postings','returns','supplies','warehouses','actions','promos','campaigns','publishTasks','templates','reviews','questions','chats','payouts','reports','withdraws','drafts','priceLog','discountTasks','strategies','adStrategies','mergeLog'].forEach(k=>merge(k,k==='products'?'offerId':k==='postings'?'no':'id'))
 // 旧版 reports 是无店铺归属的静态文件标签，改用本地导出模板。
 raw.reports=def.reports
 if(!raw.restockCfg||typeof raw.restockCfg!=='object')raw.restockCfg={...def.restockCfg}
 if(!Array.isArray(raw.receipts))raw.receipts=def.receipts
 // 旧缓存的 4 笔回单按「结算单|流水号」补齐新账期样本；旧 payout 补结算单构成（期初 / 本期应计 / 调整项）
 const recKey=r=>r.id+'|'+r.ref,haveRec=new Set(raw.receipts.map(recKey))
 raw.receipts=raw.receipts.concat(def.receipts.filter(r=>!haveRec.has(recKey(r))))
 raw.payouts=raw.payouts.map(p=>{const s=def.payouts.find(x=>x.id===p.id);return s?{...p,opening:p.opening??s.opening,accrual:p.accrual??s.accrual,adjust:p.adjust??s.adjust,derive:p.derive??s.derive}:p})
 if(!raw.finRecon||typeof raw.finRecon!=='object'||Array.isArray(raw.finRecon))raw.finRecon={}
 if(!Array.isArray(raw.costLog))raw.costLog=[]
 for(const key of ['questions','chats','reviews'])raw[key].forEach(x=>{
  const seed=def[key].find(r=>r.id===x.id&&r.shop===x.shop)
  if(key==='reviews'){if(seed&&!x.buyer){x.buyer=seed.buyer;x.photos=seed.photos||0;x.videos=seed.videos||0;if(seed.handled)x.handled=true}return}
  x.waitHours??=seed?.waitHours
  if(key==='chats'){x.canSend??=seed?.canSend??false;delete x.window}
 })
 raw.products=(raw.products||[]).map(p=>{if(p.attrs!==undefined&&p.desc!==undefined)return {brand:'',attrs:{},desc:'',weight:0,dim:{l:0,w:0,h:0},skus:[],...p};return {...ozProductFull(p),...p,attrs:{...ozProductFull(p).attrs,...(p.attrs||{})}}})
 // 旧缓存的商品卡没有条码 / 库存警戒线 / 上架与更新时间 / 采购成本，按种子派生值补齐（不覆盖已有修改）
 raw.products.forEach(p=>{const f=ozProductFull(p);p.barcode=p.barcode||f.barcode;p.stockWarn=+p.stockWarn||f.stockWarn;p.createdAt=p.createdAt||f.createdAt;p.updatedAt=p.updatedAt||f.updatedAt;p.cost=+p.cost||f.cost})
 // 共用商品卡（第 116 轮）：旧缓存商品卡补 型号名称 / 变体特征 / 主 SKU 标记；多规格草稿发布的旧商品卡按草稿名称归为同一型号
 raw.products.forEach(p=>{p.model=p.model||'';p.variantAttrs=p.variantAttrs||{};if(p.main===undefined)p.main=false})
 raw.products.forEach(p=>{if(!('intendedModel' in p)&&!p.model&&p.skus&&p.skus.length&&p.name){p.model=p.name;const s=p.skus[0]||{};if(!Object.keys(p.variantAttrs).length)p.variantAttrs={'规格':s.spec||(s.tiers||[]).join(' / ')||''}}})
 // 共用商品卡 / 疑似重复卡演示样本固定排在商品列表最前，旧缓存合并种子后也能在在线商品首屏看到
 const mergeFront=[],mergeIds=new Set()
 ozCardMergeSeed.forEach(s=>{const p=raw.products.find(x=>x.offerId===s.offerId);if(p){mergeFront.push(p);mergeIds.add(p)}})
 if(mergeFront.length)raw.products=mergeFront.concat(raw.products.filter(p=>!mergeIds.has(p)))
 if(!Array.isArray(raw.mergeLog))raw.mergeLog=[]
 raw.drafts=(raw.drafts||[]).map(d=>{
  d={attrs:{},images:[],dim:{l:0,w:0,h:0},history:[],desc:'',skus:[],tier:[],skuName:'',tplId:'',tplName:'',sizeChartTplId:'',pubState:'',model:'',...(d)}
  if(!Array.isArray(d.tier))d.tier=[]
  const tn=(d.tier[0]||{}).name||d.skuName||'规格'
  d.skus=(d.skus||[]).map(s=>{const m={...s};if(!m.variantAttrs||!Object.keys(m.variantAttrs).length){const v=(m.tiers||[]).length?m.tiers.join(' / '):(m.spec||'');m.variantAttrs=d.tier.length&&m.tiers?.length===d.tier.length?Object.fromEntries(d.tier.map((t,i)=>[t.name,m.tiers[i]])):v?{[tn]:v}:{}}return m})
  if(!d.groupMode&&d.skus.length&&!d.model&&d.name)d.model=d.name
  return d
 })
 raw.templates=(raw.templates||[]).map(t=>{
  const sd=ozTplSeed.find(x=>x.id===t.id)||{}
  const n={scope:{cat:'',shops:[]},version:1,status:'active',...(sd||{}),...(t||{})}
  n.scope={cat:'',shops:[],...(n.scope||{})}
  if(n.type==='product'){
   if(!Array.isArray(n.tier))n.tier=[]
   if(!n.tier.length&&(n.skus||[]).some(s=>(s.tiers||[]).length||s.spec)){
    const opts=[...new Set((n.skus||[]).map(s=>(s.tiers||[]).length?s.tiers.join(' / '):(s.spec||'')).filter(Boolean))]
    if(opts.length){n.tier=[{name:n.skuName||'规格',options:opts}];n.skus=n.skus.map((s,i)=>({...s,tiers:[opts[i]||s.spec],spec:opts[i]||s.spec}))}
   }
   n.attrs=n.attrs||{};n.images=Array.isArray(n.images)?n.images:[]
   for(const k of ['title','desc','brand','offerPrefix','sizeChartTplId','logisticsTplId','pricingTplId'])if(n[k]===undefined)n[k]=''
   for(const k of ['price','oldPrice','minPrice','stock'])if(n[k]===undefined)n[k]=0
   if(n.brand==='')n.brand='Нет бренда'
   if(!(n.weight>0))n.weight=sd.weight||.3
   if(!(n.dim&&+n.dim.l>0))n.dim=sd.dim?{...sd.dim}:{l:20,w:12,h:5}
  }else if(n.type==='sizechart'){
   n.cols=Array.isArray(n.cols)&&n.cols.length?n.cols:['尺码','围度 (cm)'];n.rows=Array.isArray(n.rows)?n.rows:[]
  }
  return n
 })
 // 旧缓存的广告活动没有前 14 天花费（hist），按 id 从种子补齐，环比才不会算成 0
 ;(raw.campaigns||[]).forEach(c=>{if(!Array.isArray(c.hist)){const s=ozCampaigns.find(x=>x.id===c.id);c.hist=s?s.hist:Array(OZ_DAYS).fill(0)}})
 ;(raw.strategies||[]).forEach(st=>{if(!st.promoId){const seed=ozStrategySeed.find(x=>x.id===st.id);if(seed&&seed.promoId)st.promoId=seed.promoId}})
 raw.seq={...def.seq,...(raw.seq||{})}
 // 序号不能小于已有数据 / 新种子，避免旧缓存新建时撞号
 const maxNo=(arr,re)=>(arr||[]).reduce((m,x)=>{const t=String(x.id||'').match(re);return t?Math.max(m,+t[1]):m},0)
 raw.seq.draft=Math.max(+raw.seq.draft||0,def.seq.draft,maxNo(raw.drafts,/^OD-(\d+)$/))
 raw.seq.task=Math.max(+raw.seq.task||0,def.seq.task,maxNo(raw.publishTasks,/^PB-(\d+)$/),maxNo(raw.publishTasks,/^IMP-(\d+)$/))
 raw.seq.promo=Math.max(+raw.seq.promo||0,def.seq.promo,maxNo(raw.promos,/^SP-(\d+)$/))
 raw.seq.dt=Math.max(+raw.seq.dt||0,def.seq.dt,maxNo(raw.discountTasks,/^DT-(\d+)$/))
 raw.seq.wh=Math.max(+raw.seq.wh||0,def.seq.wh,maxNo(raw.warehouses,/^WH-F(\d+)$/))
 raw.seq.merge=Math.max(+raw.seq.merge||0,def.seq.merge,maxNo(raw.mergeLog,/^MR-(\d+)$/))
 return raw
}
const ozCpc=c=>c.type.includes('CPC')
const ozAdAccess=c=>!!c&&ozShopSeed.some(s=>s.i===c.shop&&s.perf)&&ozInScope(c.shop)
const ozAdMin=c=>2000*Math.max(1,c.offers?.length||0)
function ozAdNormalize(db){
 for(const c of db.campaigns){
  const seed=ozCampaignSeed.find(x=>x.id===c.id&&x.shop===c.shop)
  if(!c.started&&seed?.started)c.started=seed.started
  if(!c.created)c.created=seed?.created||c.started||'2026-12-16'
  if(!c.offers?.length)c.offers=c.offerId?[c.offerId]:[...(seed?.offers||[])]
  if(!c.period){
   c.legacyBudget=c.budget;c.legacyBid=c.bid
   c.period=ozCpc(c)?'week':'order'
   c.budget=ozCpc(c)?Math.max(ozAdMin(c),Math.round(c.budget*7)):0
   if(!ozCpc(c))c.bid=0
  }
  c.spend=c.daily.reduce((a,v)=>a+v,0)
  c.revenue=c.daily.reduce((a,v)=>a+Math.round(v*c.roas),0)
  c.drr=c.revenue?c.spend/c.revenue:0
 }
 // 旧缓存的策略没有执行方式：运行中的按自动补齐，并把今天标为已检查，避免打开页面就改数据
 for(const s of db.adStrategies||[])if(s.auto===undefined){s.auto=s.status==='运行中';s.lastAuto=s.auto?'2026-12-16':''}
 return db
}
// 两套固定演示货号，旧缓存按整组补入，避免覆盖卖家已修复的结果。
function ozVariantDemo(db){
 if(db.variantDemo)return db
 db.variantDemo=1
 for(const submitted of [true,false]){
  const prefix=submitted?'MT-ARC':'MT-LOFT',id=submitted?'OD-ARC':'OD-LOFT',at='12-16 17:45'
  if(db.drafts.some(d=>d.id===id)||db.products.some(p=>p.shop===1&&p.offerId.startsWith(prefix+'-'))||submitted&&db.publishTasks.some(t=>t.id==='PB-ARC'))continue
  const source=ozDraftSeed.find(d=>d.id==='OD-1003'),name=submitted?'弧光阅读台灯 · 四色款':'云影床头灯 · 四色款'
  const options=['米白','墨黑','雾蓝','浅绿']
  const skus=options.map((spec,i)=>({offerId:prefix+'-'+['WH','BK','BL','GN'][i],spec,tiers:[spec],variantAttrs:{'颜色':spec},price:2290+i*50,stock:10+i,barcode:String((submitted?29101000:29102000)+(i===3?0:i)),demoBusy:i===2,demoUnknown:!submitted&&i===2}))
  const d={...JSON.parse(JSON.stringify(source)),id,name,model:name,attrs:{...source.attrs,'名称':name},offerId:prefix,skus,tier:[{name:'颜色',options}],stock:46,createdAt:at,updatedAt:at,history:[[at,'创建四色演示草稿']],sourceProduct:null,source:{type:'手工',cost:24},claimedAt:at}
  db.drafts.unshift(d)
  if(!submitted)continue
  const results=skus.map((x,i)=>({...x,status:i<2?'成功':'失败',attempt:1,reason:i===2?'模拟服务繁忙，可直接重试':i===3?'条码与米白款重复，请修改':'',code:i===2?'DEMO_BUSY':i===3?'DEMO_BARCODE':''}))
  Object.assign(d,{taskId:'PB-ARC',pubState:'部分成功',productOfferId:skus[0].offerId,failReason:'2 个变体导入失败'})
  d.history.unshift([at,'PB-ARC · 2 个成功，2 个失败'])
  db.publishTasks.unshift({id:d.taskId,shop:1,draftId:id,name,cat:d.cat,offerId:prefix,offerIds:skus.map(x=>x.offerId),results,status:'部分成功',attempt:1,operator:'u1',createdAt:'2026-'+at,updatedAt:'2026-'+at,failReason:d.failReason})
  skus.slice(0,2).forEach((x,i)=>db.products.push(ozProductFull({shop:1,name,cat:d.cat,brand:d.brand,model:name,main:i===0,variantAttrs:{'颜色':x.spec},attrs:{...d.attrs},weight:d.weight,dim:{...d.dim},offerId:x.offerId,price:x.price,minPrice:d.minPrice,oldPrice:d.oldPrice,stocks:{rFBS:x.stock},sku:i?0:9123456701,audit:i?'审核中':'已上架',images:2,skus:[{...x}],idx:0,share:0,reviews:0,rating:0})))
 }
 return db
}
// ============================================================
// 第 105 轮 · 演示数据扩充：让每个状态页签、每个筛选条件下都有足量且互不相同的样本
// 采集箱 77 → 124（编辑中 24 / 待发布 24 / 发布中 18 / 部分成功 18 / 发布失败 24 / 已发布 16）
// 平台活动 5 → 20 · 已加入商品 17 → 70 · 自动加入 7 → 30
// ============================================================
(function ozExpandDemo(){
 // ---------- 1. 平台活动 5 → 20（进行中 8 / 即将开始 5 / 已结束 7），已加入 / 自动加入同步生成 ----------
 // [id, 名称, 折扣, 开始, 结束, 状态, 自动加入, 价格指数, 清仓, 类目前缀, [已加入数, 自动加入数], 备注]
 const ACT_EXTRA=[
  ['ACT-6906','岁末工具焕新',.22,'12-14','12-28','进行中',true,'有利',false,['电子'],[4,4],'数码配件专场：键盘 / 充电器 / 扩展坞，自动加入开启'],
  ['ACT-6907','家居收纳季',.18,'12-13','12-26','进行中',false,'中等',false,['家居'],[4,3],'收纳 / 装饰 / 厨具类目报名制，需逐款确认活动价'],
  ['ACT-6908','美妆个护周',.25,'12-15','12-25','进行中',true,'中等',false,['美妆','家居'],[4,3],'美妆工具 + 家居仪表类目，自动加入开启'],
  ['ACT-6909','厨具焕新计划',.12,'12-16','12-30','进行中',false,'有利',false,['家居'],[3,3],'厨房收纳 / 厨具类目，价格指数有利'],
  ['ACT-6910','加购满减专场',.10,'12-16','12-24','进行中',false,'中等',false,['电子','家居','美妆'],[3,3],'跨类目加购专场，折扣力度较低'],
  ['ACT-6911','元旦焕新',.20,'12-28','01-05','即将开始',false,'中等',false,['电子','家居'],[3,2],'元旦跨年活动，12-28 开跑，可先报名'],
  ['ACT-6912','冬季保暖家居',.30,'12-26','01-15','即将开始',true,'有利',false,['家居'],[2,2],'家纺 / 保暖类目，自动加入开启'],
  ['ACT-6913','开学季数码',.15,'01-08','01-20','即将开始',false,'中等',false,['电子'],[2,2],'开学季数码专场，1 月初开跑'],
  ['ACT-6914','情人节礼遇',.18,'01-25','02-14','即将开始',false,'有利',false,['美妆','家居'],[2,1],'情人节礼赠专场，美妆 + 装饰类目'],
  ['ACT-6915','双 11 预热',.18,'11-01','11-10','已结束',true,'中等',false,['电子','家居'],[4,0],'已结束：预热期，仅可查看历史报名'],
  ['ACT-6916','双 11 正式场',.30,'11-11','11-13','已结束',true,'有利',false,['电子','家居','美妆'],[5,0],'已结束：全类目大促，参考去年同期报名结构'],
  ['ACT-6917','秋季家居焕新',.20,'10-15','10-31','已结束',false,'中等',false,['家居'],[4,0],'已结束：秋季家居专场'],
  ['ACT-6918','黑五返场清仓',.45,'12-02','12-08','已结束',false,'不利',true,['电子','家居','美妆'],[5,0],'已结束：清仓活动不受促销限制约束'],
  ['ACT-6919','美妆 12.12 主会场',.28,'12-10','12-14','已结束',true,'有利',false,['美妆','家居'],[4,0],'已结束：美妆主会场，活动价低于促销限制的按限制价执行'],
  ['ACT-6920','电子配件闪购',.22,'12-08','12-12','已结束',false,'中等',false,['电子'],[4,0],'已结束：限时闪购，每店限报名 4 款']
 ]
 const onSale=ozProductSeed.filter(p=>p.audit==='已上架')
 ACT_EXTRA.forEach((row,k)=>{
  const [id,name,discount,from,to,status,auto,idx,clear,cats,counts,note]=row
  const pool=onSale.filter(p=>cats.some(c=>String(p.cat).startsWith(c))),total=pool.length||1
  const act={id,name,discount,from,to,status,auto,idx,note,members:[],autoAdd:[]}
  if(clear)act.clear=true
  const used=new Set()
  for(let i=0,tries=0;i<counts[0]&&tries<total*2;tries++){
   const p=pool[(k*5+i*3+tries)%total],key=p.shop+'|'+p.offerId
   if(used.has(key))continue
   used.add(key);i++
   const act5=Math.round(p.price*(1-discount)/10)*10
   act.members.push({shop:p.shop,offerId:p.offerId,price:clear?act5:Math.max(p.minPrice||0,act5),stock:16+((k*11+i*9)%48),at:from+' '+String(9+((k+i)%9)).padStart(2,'0')+':'+String((i*17+k*7)%60).padStart(2,'0')})
  }
  const autoPool=pool.filter(p=>p.idx>0&&p.idx<=1.3&&!used.has(p.shop+'|'+p.offerId))
  for(let i=0,tries=0;i<counts[1]&&autoPool.length&&tries<autoPool.length;i++,tries++){
   const p=autoPool[(k*3+i*2)%autoPool.length],key=p.shop+'|'+p.offerId
   if(used.has(key))continue
   used.add(key)
   act.autoAdd.push({shop:p.shop,offerId:p.offerId,price:Math.max(p.minPrice||0,Math.round(p.price*(1-discount)/10)*10)})
  }
  ozActionSeed.push(act)
 })

 // ---------- 2. 采集箱：编辑中 +9（缺主图 / 缺品牌 / 缺重量 / 缺类目 / 未定价 / 类目不在字典） ----------
 ozDraftExtra.push(
  {id:'OD-1076',sh:0,off:'BL-CHG-20W',name:'20W 迷你充电头',cat:'电子 / 充电器',brand:'Нет бренда',img:0,price:690,old:890,min:520,stk:160,w:.05,dim:{l:4,w:4,h:3},pi:31,by:'u2',at:'12-16 15:10',up:'12-16 15:22',ready:0},
  {id:'OD-1077',sh:1,off:'MT-HOM-Z1',name:'折叠翼型晾衣架',cat:'家居 / 收纳',brand:'Нет бренда',img:0,price:1690,old:2190,min:1320,stk:58,w:.9,dim:{l:40,w:12,h:8},pi:33,by:'u1',at:'12-16 14:48',up:'12-16 15:02',ready:0},
  {id:'OD-1078',sh:2,off:'BL-LED-M2',name:'补光化妆镜 台式',cat:'美妆 / 美妆工具',brand:'Нет бренда',img:0,price:2090,old:2690,min:1650,stk:36,w:.42,dim:{l:22,w:16,h:6},pi:35,by:'u2',at:'12-16 14:20',up:'12-16 14:35',ready:0},
  {id:'OD-1079',sh:0,off:'BL-KBD-M4',name:'机械键盘 104 键',cat:'电子 / 键盘',brand:'',img:4,price:3690,old:4590,min:2950,stk:28,w:.86,dim:{l:44,w:14,h:4},by:'u1',at:'12-16 13:50',up:'12-16 14:05',ready:0},
  {id:'OD-1080',sh:1,off:'MT-KIT-C1',name:'陶瓷餐具六件套',cat:'家居 / 厨具',brand:'',img:3,price:2590,old:3290,min:2050,stk:42,w:1.4,dim:{l:30,w:26,h:12},pi:36,by:'u2',at:'12-16 13:25',up:'12-16 13:40',ready:0},
  {id:'OD-1081',sh:2,off:'BL-EAR-W3',name:'半入耳无线耳机',cat:'电子 / 耳机',brand:'Нет бренда',img:3,price:1490,old:1990,min:1180,stk:74,w:0,dim:{l:8,w:6,h:3},pi:37,by:'u1',at:'12-16 12:40',up:'12-16 12:55',ready:0},
  {id:'OD-1082',sh:0,off:'BL-ACC-C1',name:'编织数据线 Type-C 1m',cat:'',brand:'Нет бренда',img:2,price:390,old:590,min:300,stk:240,w:.04,dim:{l:12,w:8,h:2},pi:38,by:'u2',at:'12-16 12:10',up:'12-16 12:18',ready:0},
  {id:'OD-1083',sh:1,off:'MT-HOM-K5',name:'桌面静音加湿器 300ml',cat:'家居 / 装饰',brand:'Нет бренда',img:2,price:0,old:0,min:0,stk:50,w:.32,dim:{l:12,w:12,h:16},by:'u1',at:'12-16 11:30',up:'12-16 11:36',ready:0},
  {id:'OD-1084',sh:2,off:'BL-SNH-S5',name:'温湿度计 圆形款',cat:'家居 / 仪表',brand:'Нет бренда',img:2,price:690,old:890,min:540,stk:88,w:.06,dim:{l:8,w:8,h:2},by:'u2',at:'12-16 10:50',up:'12-16 10:58',ready:0},
  // ---------- 3. 待发布 +9（预检通过，等待提交） ----------
  {id:'OD-1085',sh:0,off:'BL-CHG-100W',name:'100W 三口氮化镓充电头',cat:'电子 / 充电器',brand:'Нет бренда',img:4,price:2690,old:3390,min:2150,stk:90,w:.14,dim:{l:8,w:6,h:4},pi:40,by:'u1',at:'12-16 10:20',up:'12-16 10:45',ready:1},
  {id:'OD-1086',sh:0,off:'BL-KBD-L75',name:'矮轴机械键盘 68 键',cat:'电子 / 键盘',brand:'Нет бренда',img:4,price:4290,old:5290,min:3450,stk:34,w:.62,dim:{l:34,w:13,h:3},pi:41,by:'u2',at:'12-16 09:55',up:'12-16 10:18',ready:1,att:{'连接方式':'蓝牙','布局':'俄英双语'}},
  {id:'OD-1087',sh:0,off:'BL-AUD-M1',name:'头戴式有线耳机',cat:'电子 / 音频',brand:'Нет бренда',img:3,price:1990,old:2590,min:1600,stk:46,w:.22,dim:{l:19,w:17,h:8},pi:42,by:'u1',at:'12-16 09:20',up:'12-16 09:42',ready:1},
  {id:'OD-1088',sh:1,off:'MT-HOM-Z2',name:'加厚防滑衣架 20 支装',cat:'家居 / 收纳',brand:'Нет бренда',img:5,price:1290,old:1690,min:1000,stk:76,w:.6,dim:{l:40,w:24,h:6},pi:43,by:'u2',at:'12-16 09:05',up:'12-16 09:30',ready:1},
  {id:'OD-1089',sh:1,off:'MT-KIT-A3',name:'麦饭石煎炒锅 30cm',cat:'家居 / 厨具',brand:'Нет бренда',img:4,price:2990,old:3890,min:2400,stk:32,w:1.3,dim:{l:34,w:30,h:9},pi:44,by:'u1',at:'12-15 20:10',up:'12-15 20:35',ready:1},
  {id:'OD-1090',sh:1,off:'MT-HOM-L1',name:'暖光床头台灯',cat:'家居 / 照明',brand:'Нет бренда',img:3,price:1890,old:2490,min:1500,stk:44,w:.48,dim:{l:18,w:18,h:26},by:'u2',at:'12-15 19:20',up:'12-15 19:48',ready:1,att:{'色温':'暖白'}},
  {id:'OD-1091',sh:2,off:'BL-LED-D2',name:'LED 台式化妆镜 触控款',cat:'美妆 / 美妆工具',brand:'Нет бренда',img:4,price:2390,old:3090,min:1900,stk:40,w:.46,dim:{l:24,w:18,h:6},pi:45,by:'u1',at:'12-15 18:15',up:'12-15 18:40',ready:1},
  {id:'OD-1092',sh:2,off:'BL-LMP-R5',name:'夹子护眼台灯 可充电',cat:'家居 / 照明',brand:'Нет бренда',img:3,price:1690,old:2190,min:1350,stk:52,w:.3,dim:{l:14,w:10,h:22},pi:46,by:'u2',at:'12-15 17:30',up:'12-15 17:58',ready:1,att:{'色温':'自然光'}},
  {id:'OD-1093',sh:2,off:'MT-HOM-Z3',name:'香薰加湿器 木纹款',cat:'家居 / 装饰',brand:'Нет бренда',img:3,price:1590,old:2090,min:1250,stk:48,w:.5,dim:{l:12,w:12,h:18},by:'u1',at:'12-15 16:10',up:'12-15 16:38',ready:1},
  // ---------- 4. 发布中 +6（任务处理中） ----------
  {id:'OD-1094',sh:0,off:'BL-CHG-140W',name:'140W 氮化镓充电站',cat:'电子 / 充电器',brand:'Нет бренда',img:4,price:4590,old:5790,min:3800,stk:40,w:.24,dim:{l:10,w:8,h:5},pi:47,by:'u1',at:'12-16 14:50',up:'12-16 15:40',ready:1,st:'发布中',pb:'PB-7191'},
  {id:'OD-1095',sh:0,off:'BL-HUB-8U',name:'八合一 USB-C 扩展坞',cat:'电子 / 音频',brand:'Нет бренда',img:3,price:2890,old:3690,min:2350,stk:56,w:.12,dim:{l:12,w:5,h:2},pi:48,by:'u2',at:'12-16 14:35',up:'12-16 15:35',ready:1,st:'发布中',pb:'PB-7192'},
  {id:'OD-1096',sh:1,off:'MT-KIT-P5',name:'不粘奶锅 18cm',cat:'家居 / 厨具',brand:'Нет бренда',img:3,price:1790,old:2390,min:1420,stk:60,w:.86,dim:{l:22,w:20,h:9},pi:49,by:'u1',at:'12-16 14:05',up:'12-16 15:20',ready:1,st:'发布中',pb:'PB-7193'},
  {id:'OD-1097',sh:1,off:'MT-HOM-Z4',name:'加厚衣架 30 支装',cat:'家居 / 收纳',brand:'Нет бренда',img:4,price:1690,old:2190,min:1320,stk:68,w:.82,dim:{l:42,w:26,h:7},by:'u2',at:'12-16 13:40',up:'12-16 14:50',ready:1,st:'发布中',pb:'PB-7194'},
  {id:'OD-1098',sh:2,off:'BL-MIR-L3',name:'台式放大化妆镜 带灯',cat:'美妆 / 美妆工具',brand:'Нет бренда',img:3,price:2190,old:2890,min:1740,stk:38,w:.5,dim:{l:24,w:18,h:8},pi:50,by:'u1',at:'12-16 13:15',up:'12-16 14:30',ready:1,st:'发布中',pb:'PB-7195'},
  {id:'OD-1099',sh:2,off:'BL-HOM-W2',name:'电子香薰机 木纹款',cat:'家居 / 装饰',brand:'Нет бренда',img:3,price:1890,old:2490,min:1500,stk:44,w:.42,dim:{l:12,w:12,h:16},by:'u2',at:'12-16 12:55',up:'12-16 14:10',ready:1,st:'发布中',pb:'PB-7196'},
  // ---------- 5. 发布失败 +12（6 类错误码各 2 条） ----------
  {id:'OD-1107',sh:0,off:'BL-EAR-GM3',name:'电竞游戏耳机 7.1 声道',cat:'电子 / 耳机',brand:'Нет бренда',img:3,price:3290,old:4190,min:2680,stk:30,w:.28,dim:{l:20,w:18,h:9},pi:51,by:'u2',at:'12-15 16:40',up:'12-15 16:58',ready:1,st:'发布失败',pb:'PB-7211',fail:'主图含水印与促销文案'},
  {id:'OD-1108',sh:1,off:'MT-HOM-Z5',name:'木纹置物托盘 大号',cat:'家居 / 装饰',brand:'Нет бренда',img:3,price:1190,old:1590,min:920,stk:66,w:.68,dim:{l:36,w:24,h:4},pi:52,by:'u1',at:'12-15 15:55',up:'12-15 16:12',ready:1,st:'发布失败',pb:'PB-7212',fail:'主图含水印与促销文案'},
  {id:'OD-1109',sh:2,off:'BL-CHG-65W4',name:'65W 双口氮化镓充电头',cat:'电子 / 充电器',brand:'Нет бренда',img:3,price:1790,old:2390,min:1420,stk:72,w:.1,dim:{l:6,w:6,h:4},pi:53,by:'u2',at:'12-15 15:10',up:'12-15 15:28',ready:1,st:'发布失败',pb:'PB-7213',fail:'缺失 EAC 认证文件（类目必填属性「认证证书」）'},
  {id:'OD-1110',sh:2,off:'BL-MIR-T2',name:'LED 补光化妆镜 台式',cat:'美妆 / 美妆工具',brand:'Нет бренда',img:3,price:2290,old:2990,min:1820,stk:40,w:.44,dim:{l:22,w:16,h:6},pi:54,by:'u1',at:'12-15 14:30',up:'12-15 14:48',ready:1,st:'发布失败',pb:'PB-7214',fail:'缺失 EAC 认证文件（类目必填属性「认证证书」）'},
  {id:'OD-1111',sh:1,off:'MT-KIT-Z9',name:'仿陶花瓶 哑光白',cat:'家居 / 装饰',brand:'Нет бренда',img:3,price:1990,old:2590,min:1580,stk:54,w:.8,dim:{l:16,w:16,h:30},pi:55,by:'u2',at:'12-15 13:50',up:'12-15 14:08',ready:1,st:'发布失败',pb:'PB-7215',fail:'属性「材质」字典值不存在'},
  {id:'OD-1112',sh:0,off:'BL-TWS-P4',name:'TWS 蓝牙耳机 半入耳',cat:'电子 / 耳机',brand:'Нет бренда',img:3,price:1290,old:1690,min:1020,stk:88,w:.07,dim:{l:8,w:6,h:3},pi:56,by:'u1',at:'12-15 13:10',up:'12-15 13:26',ready:1,st:'发布失败',pb:'PB-7216',fail:'属性「蓝牙版本」字典值不存在'},
  {id:'OD-1113',sh:0,off:'BL-KBD-W6',name:'无线薄膜键盘 104 键',cat:'电子 / 键盘',brand:'Нет бренда',img:3,price:1690,old:2190,min:1340,stk:60,w:.7,dim:{l:44,w:14,h:4},pi:57,by:'u2',at:'12-15 11:45',up:'12-15 12:02',ready:1,st:'发布失败',pb:'PB-7217',fail:'offer_id 与店内已有商品重复，请修改货号'},
  {id:'OD-1114',sh:1,off:'MT-HOM-Z6',name:'折叠收纳凳 加厚',cat:'家居 / 收纳',brand:'Нет бренда',img:3,price:1490,old:1990,min:1180,stk:50,w:.9,dim:{l:32,w:32,h:32},pi:58,by:'u1',at:'12-15 11:05',up:'12-15 11:22',ready:1,st:'发布失败',pb:'PB-7218',fail:'offer_id 与店内已有商品重复，请修改货号'},
  {id:'OD-1115',sh:2,off:'BL-LMP-R6',name:'磁吸护眼台灯',cat:'家居 / 照明',brand:'Нет бренда',img:2,price:1990,old:2590,min:1580,stk:46,w:.36,dim:{l:16,w:12,h:24},pi:59,by:'u2',at:'12-15 10:30',up:'12-15 10:48',ready:1,st:'发布失败',pb:'PB-7219',fail:'主图尺寸小于 300×300 像素'},
  {id:'OD-1116',sh:2,off:'BL-HOM-Z7',name:'陶瓷花瓶 磨砂白',cat:'家居 / 装饰',brand:'Нет бренда',img:2,price:1490,old:1990,min:1180,stk:52,w:.72,dim:{l:14,w:14,h:26},by:'u1',at:'12-15 09:50',up:'12-15 10:08',ready:1,st:'发布失败',pb:'PB-7220',fail:'主图尺寸小于 300×300 像素'},
  {id:'OD-1117',sh:0,off:'BL-MKP-11',name:'便携睫毛夹 玫瑰金',cat:'美妆 / 美妆工具',brand:'Нет бренда',img:3,price:590,old:790,min:450,stk:180,w:.03,dim:{l:11,w:4,h:3},pi:60,by:'u2',at:'12-15 09:15',up:'12-15 09:30',ready:1,st:'发布失败',pb:'PB-7221',fail:'重量 28.6 kg 超过所选物流方式上限'},
  {id:'OD-1118',sh:1,off:'MT-KIT-P6',name:'整套餐具沥水架 大号',cat:'家居 / 厨具',brand:'Нет бренда',img:3,price:2290,old:2990,min:1820,stk:38,w:1.8,dim:{l:42,w:30,h:14},by:'u1',at:'12-14 17:20',up:'12-14 17:40',ready:1,st:'发布失败',pb:'PB-7222',fail:'重量 28.6 kg 超过所选物流方式上限'},
  // ---------- 6. 已发布 +4（同步创建商品卡） ----------
  {id:'OD-1119',sh:0,off:'BL-CHG-33W2',name:'33W 氮化镓充电头 双口',cat:'电子 / 充电器',brand:'Нет бренда',img:3,price:1490,old:1890,min:1180,stk:80,w:.07,dim:{l:5,w:5,h:4},by:'u2',at:'12-14 14:10',up:'12-14 14:30',ready:1,st:'已发布',pb:'PB-7231',po:'BL-CHG-33W2'},
  {id:'OD-1120',sh:1,off:'MT-KIT-C3',name:'陶瓷砂锅 24cm',cat:'家居 / 厨具',brand:'Нет бренда',img:4,price:3290,old:4190,min:2620,stk:36,w:2.1,dim:{l:28,w:28,h:16},pi:61,by:'u1',at:'12-13 16:20',up:'12-13 16:45',ready:1,st:'已发布',pb:'PB-7232',po:'MT-KIT-C3'},
  {id:'OD-1121',sh:2,off:'BL-LED-D4',name:'LED 吸顶化妆镜 带灯',cat:'美妆 / 美妆工具',brand:'Нет бренда',img:4,price:2690,old:3490,min:2160,stk:34,w:.56,dim:{l:26,w:20,h:7},pi:62,by:'u2',at:'12-13 11:15',up:'12-13 11:40',ready:1,st:'已发布',pb:'PB-7233',po:'BL-LED-D4'},
  {id:'OD-1122',sh:0,off:'BL-KBD-104',name:'静音薄膜键盘 104 键',cat:'电子 / 键盘',brand:'Нет бренда',img:4,price:1890,old:2490,min:1500,stk:64,w:.72,dim:{l:44,w:14,h:4},pi:63,by:'u1',at:'12-12 15:30',up:'12-12 15:58',ready:1,st:'已发布',pb:'PB-7234',po:'BL-KBD-104'}
 )
 // 上述任务的发布记录（处理中 / 失败 / 成功）
 const DRAFT_TASK_EXTRA=[
  ['PB-7191','OD-1094',0,'BL-CHG-140W','140W 氮化镓充电站','电子 / 充电器','处理中','',0,'u1','12-16 15:39','12-16 15:40','',''],
  ['PB-7192','OD-1095',0,'BL-HUB-8U','八合一 USB-C 扩展坞','电子 / 音频','处理中','',0,'u2','12-16 15:34','12-16 15:35','',''],
  ['PB-7193','OD-1096',1,'MT-KIT-P5','不粘奶锅 18cm','家居 / 厨具','处理中','',0,'u1','12-16 15:19','12-16 15:20','',''],
  ['PB-7194','OD-1097',1,'MT-HOM-Z4','加厚衣架 30 支装','家居 / 收纳','处理中','',0,'u2','12-16 14:49','12-16 14:50','',''],
  ['PB-7195','OD-1098',2,'BL-MIR-L3','台式放大化妆镜 带灯','美妆 / 美妆工具','处理中','',0,'u1','12-16 14:29','12-16 14:30','',''],
  ['PB-7196','OD-1099',2,'BL-HOM-W2','电子香薰机 木纹款','家居 / 装饰','处理中','',0,'u2','12-16 14:09','12-16 14:10','',''],
  ['PB-7211','OD-1107',0,'BL-EAR-GM3','电竞游戏耳机 7.1 声道','电子 / 耳机','失败','',0,'u2','12-15 16:57','12-15 16:58','主图含水印与促销文案','IMAGE_POLICY_VIOLATION'],
  ['PB-7212','OD-1108',1,'MT-HOM-Z5','木纹置物托盘 大号','家居 / 装饰','失败','',0,'u1','12-15 16:11','12-15 16:12','主图含水印与促销文案','IMAGE_POLICY_VIOLATION'],
  ['PB-7213','OD-1109',2,'BL-CHG-65W4','65W 双口氮化镓充电头','电子 / 充电器','失败','',0,'u2','12-15 15:27','12-15 15:28','缺失 EAC 认证文件（类目必填属性「认证证书」）','REQUIRED_ATTR_MISSING'],
  ['PB-7214','OD-1110',2,'BL-MIR-T2','LED 补光化妆镜 台式','美妆 / 美妆工具','失败','',0,'u1','12-15 14:47','12-15 14:48','缺失 EAC 认证文件（类目必填属性「认证证书」）','REQUIRED_ATTR_MISSING'],
  ['PB-7215','OD-1111',1,'MT-KIT-Z9','仿陶花瓶 哑光白','家居 / 装饰','失败','',0,'u2','12-15 14:07','12-15 14:08','属性「材质」字典值不存在','ATTR_DICT_VALUE_NOT_FOUND'],
  ['PB-7216','OD-1112',0,'BL-TWS-P4','TWS 蓝牙耳机 半入耳','电子 / 耳机','失败','',0,'u1','12-15 13:25','12-15 13:26','属性「蓝牙版本」字典值不存在','ATTR_DICT_VALUE_NOT_FOUND'],
  ['PB-7217','OD-1113',0,'BL-KBD-W6','无线薄膜键盘 104 键','电子 / 键盘','失败','',0,'u2','12-15 12:01','12-15 12:02','offer_id 与店内已有商品重复，请修改货号','OFFER_ID_DUPLICATE'],
  ['PB-7218','OD-1114',1,'MT-HOM-Z6','折叠收纳凳 加厚','家居 / 收纳','失败','',0,'u1','12-15 11:21','12-15 11:22','offer_id 与店内已有商品重复，请修改货号','OFFER_ID_DUPLICATE'],
  ['PB-7219','OD-1115',2,'BL-LMP-R6','磁吸护眼台灯','家居 / 照明','失败','',0,'u2','12-15 10:47','12-15 10:48','主图尺寸小于 300×300 像素','IMAGE_TOO_SMALL'],
  ['PB-7220','OD-1116',2,'BL-HOM-Z7','陶瓷花瓶 磨砂白','家居 / 装饰','失败','',0,'u1','12-15 10:07','12-15 10:08','主图尺寸小于 300×300 像素','IMAGE_TOO_SMALL'],
  ['PB-7221','OD-1117',0,'BL-MKP-11','便携睫毛夹 玫瑰金','美妆 / 美妆工具','失败','',0,'u2','12-15 09:29','12-15 09:30','重量 28.6 kg 超过所选物流方式上限','WEIGHT_LIMIT_EXCEEDED'],
  ['PB-7222','OD-1118',1,'MT-KIT-P6','整套餐具沥水架 大号','家居 / 厨具','失败','',0,'u1','12-14 17:39','12-14 17:40','重量 28.6 kg 超过所选物流方式上限','WEIGHT_LIMIT_EXCEEDED'],
  ['PB-7231','OD-1119',0,'BL-CHG-33W2','33W 氮化镓充电头 双口','电子 / 充电器','成功','审核中',1620114914,'u2','12-14 14:28','12-14 14:30','',''],
  ['PB-7232','OD-1120',1,'MT-KIT-C3','陶瓷砂锅 24cm','家居 / 厨具','成功','已上架',1720382120,'u1','12-13 16:43','12-13 16:45','',''],
  ['PB-7233','OD-1121',2,'BL-LED-D4','LED 吸顶化妆镜 带灯','美妆 / 美妆工具','成功','已上架',1820743306,'u2','12-13 11:38','12-13 11:40','',''],
  ['PB-7234','OD-1122',0,'BL-KBD-104','静音薄膜键盘 104 键','电子 / 键盘','成功','审核中',1620114915,'u1','12-12 15:56','12-12 15:58','','']
 ]
 DRAFT_TASK_EXTRA.forEach(([id,draftId,shop,offerId,name,cat,status,audit,sku,operator,createdAt,updatedAt,failReason,errorCode])=>{
  ozPublishSeed.push({id,shop,draftId,offerId,name,cat,status,audit,sku,attempt:1,operator,createdAt:'2026-'+createdAt,updatedAt:'2026-'+updatedAt,failReason,errorCode})
 })
 // 已发布 4 条对应商品卡（审核态与发布记录一致）
 ;[['BL-CHG-33W2',0,1620114914,'33W 氮化镓充电头 双口','电子 / 充电器',1490,1890,1180,'审核中',{FBO:24},3,4],
   ['MT-KIT-C3',1,1720382120,'陶瓷砂锅 24cm','家居 / 厨具',3290,4190,2620,'已上架',{rFBS:36},4,5],
   ['BL-LED-D4',2,1820743306,'LED 吸顶化妆镜 带灯','美妆 / 美妆工具',2690,3490,2160,'已上架',{FBP:34},4,4],
   ['BL-KBD-104',0,1620114915,'静音薄膜键盘 104 键','电子 / 键盘',1890,2490,1500,'审核中',{FBO:30,FBS:8},4,3]
 ].forEach(([offerId,shop,sku,name,cat,price,oldPrice,minPrice,audit,stocks,images,share])=>{
  ozProductSeed.push({offerId,sku,shop,name,cat,price,oldPrice,minPrice,stocks,idx:0,audit,images,rating:audit==='已上架'?4.6:0,reviews:audit==='已上架'?18:0,share:audit==='已上架'?share:0})
 })
 // ---------- 7. 部分成功 +7（多规格样本：一成功一失败 / 一成功两失败，同源生成草稿 + 任务 + 商品卡） ----------
 const SKU_EXTRA=[
  {id:'OD-1100',sh:0,wh:'WH-FBS1',off:'BL-TWS-P3',name:'TWS 蓝牙耳机 触控款',cat:'电子 / 耳机',img:3,price:1590,old:2090,min:1260,w:.08,dim:{l:9,w:7,h:4},at:'12-16 10:05',up:'12-16 12:30',pb:'PB-7201',by:'u2',tier:['颜色',['曜石黑','云雾白']],
   rows:[['BK','曜石黑',1590,36,'29201001','成功','',''],['WH','云雾白',1590,32,'29201002','失败','busy','模拟服务繁忙，可直接重试']]},
  {id:'OD-1101',sh:0,wh:'WH-FBS1',off:'BL-KBD-G75',name:'机械键盘 75 配列',cat:'电子 / 键盘',img:4,price:4290,old:5190,min:3450,w:.7,dim:{l:33,w:14,h:4},at:'12-16 09:40',up:'12-16 12:05',pb:'PB-7202',by:'u1',att:{'连接方式':'蓝牙','布局':'俄英双语'},tier:['规格',['75 配列 有线','75 配列 三模']],
   rows:[['W1','75 配列 有线',3690,26,'29202001','成功','',''],['W3','75 配列 三模',4290,20,'29202002','失败','barcode','条码与「75 配列 有线」重复，请修改']]},
  {id:'OD-1102',sh:1,off:'MT-HOM-Q2',name:'棉麻抱枕套 两件套',cat:'家居 / 装饰',img:3,price:1290,old:1690,min:1000,w:.35,dim:{l:45,w:45,h:6},at:'12-15 16:30',up:'12-15 18:50',pb:'PB-7203',by:'u2',att:{'材质':'棉','数量（件）':'2'},tier:['颜色',['燕麦','灰蓝','墨绿']],
   rows:[['OT','燕麦',1290,44,'29203001','成功','',''],['GY','灰蓝',1290,40,'29203002','成功','',''],['GN','墨绿',1290,38,'29203003','失败','busy','模拟服务繁忙，可直接重试']]},
  {id:'OD-1103',sh:1,off:'MT-KIT-B2',name:'硅胶铲勺三件套',cat:'家居 / 厨具',img:3,price:1190,old:1590,min:950,w:.42,dim:{l:30,w:10,h:6},at:'12-15 14:20',up:'12-15 16:35',pb:'PB-7204',by:'u1',att:{'材质':'硅胶','件数':'3'},tier:['颜色',['奶白','深灰']],
   rows:[['CR','奶白',1190,52,'29204001','成功','',''],['DG','深灰',1190,48,'29204002','失败','busy','模拟服务繁忙，可直接重试']]},
  {id:'OD-1104',sh:2,off:'BL-LED-D3',name:'LED 感应小夜灯',cat:'家居 / 照明',img:3,price:790,old:1090,min:620,w:.1,dim:{l:9,w:9,h:4},at:'12-15 11:15',up:'12-15 13:40',pb:'PB-7205',by:'u1',att:{'色温':'暖白'},tier:['色温',['暖白','冷白']],
   rows:[['WW','暖白',790,64,'29205001','成功','',''],['CW','冷白',790,58,'29205002','失败','barcode','条码与暖白款重复，请修改']]},
  {id:'OD-1105',sh:2,off:'BL-SNH-S4',name:'迷你温湿度计',cat:'家居 / 装饰',img:2,price:690,old:890,min:540,w:.05,dim:{l:6,w:6,h:2},at:'12-14 15:10',up:'12-14 17:25',pb:'PB-7206',by:'u2',att:{'材质':'ABS','数量（件）':'1'},tier:['颜色',['白色','灰色','粉色']],
   rows:[['WH','白色',690,80,'29206001','成功','',''],['GY','灰色',690,74,'29206002','失败','barcode','条码与白色款重复，请修改'],['PK','粉色',690,68,'29206003','失败','busy','模拟服务繁忙，可直接重试']]},
  {id:'OD-1106',sh:0,wh:'WH-FBS1',off:'BL-CHG-20C',name:'20W 磁吸无线充电器',cat:'电子 / 充电器',img:3,price:1290,old:1690,min:1040,w:.07,dim:{l:8,w:8,h:2},at:'12-14 10:30',up:'12-14 12:50',pb:'PB-7207',by:'u1',att:{'功率 (W)':'20','接口数量':'1','认证证书':'EAC-2026-2301'},tier:['颜色',['白色','黑色','蓝色']],
   rows:[['WH','白色',1290,54,'29207001','成功','',''],['BK','黑色',1290,48,'29207002','失败','busy','模拟服务繁忙，可直接重试'],['BL','蓝色',1290,42,'29207003','失败','busy','模拟服务繁忙，可直接重试']]}
 ]
 SKU_EXTRA.forEach(o=>{const b=ozSkuDraftBuild(o);ozSkuDrafts.push(b.draft);ozPublishSeed.push(b.task);b.cards.forEach(c=>ozProductSeed.push(c))})
})();

// ============================================================
// 第 106 轮 · 平台活动补齐 Ozon 官方「促销码」机制（来自 Ozon 的促销活动）：码由平台生成并统一发放，
// 卖家只能报名商品、不能改码；促销码页「来源」列同时聚合卖家促销码与平台活动码（只读）。
// ============================================================
(function ozPlatformPromoCode(){
 if(ozActionSeed.some(a=>a.id==='ACT-6921'))return
 const onSale=ozProductSeed.filter(p=>p.audit==='已上架')
 const picks=[[0,'BL-TWS-A1',30],[0,'BL-KBD-M3',20],[1,'MT-HOM-A1',24],[1,'MT-HOM-A6',40],[2,'BL-LED-D1',18],[2,'BL-SNH-S1',36]]
 const members=[]
 picks.forEach(([shop,offerId,stock])=>{
  const p=onSale.find(x=>x.shop===shop&&x.offerId===offerId);if(!p)return
  members.push({shop,offerId,price:Math.max(p.minPrice||0,Math.round(p.price*.15/10)*10),stock,at:'12-16 10:30'})
 })
 ozActionSeed.push({id:'ACT-6921',name:'Ozon 冬季促销码 · 满 2,000 ₽ 减 15%',discount:.15,mech:'促销码',from:'12-16',to:'12-31',status:'进行中',auto:false,idx:'中等',
  note:'Ozon 官方发起的促销码活动：促销码由平台生成并统一发放，卖家只能报名商品、不能改码；买家结算时输入促销码后按活动价成交，可与卖家自己的「我的促销」叠加，买家端取最低价。',
  pcode:{code:'OZONWINTER',discount:.15,amount:0,threshold:2000,once:true,hidden:false,used:428,limit:1000},
  members,autoAdd:[]})
})()

function ozVariantUpgrade(db){
 db.mergeLog ||= []
 // 只修正原始演示样本的通用填充值，保留商家维护的规格、描述与价格。
 if(!db.variantCatalogV2){
  for(const p of db.products){
   if(p.shop!==1||p.model&&p.model!==p.name)continue
   const tee=p.offerId.startsWith('MT-TSH-100-')&&p.name==='Sun-100 纯棉圆领T恤'
   const vase=/^MT-HOM-A1X?$/.test(p.offerId)&&p.name==='北欧风陶瓷花瓶 三件套'
   const shelf=/^MT-HOM-C1X?$/.test(p.offerId)&&p.name==='原木风桌面收纳架'
   if(!tee&&!vase&&!shelf)continue
   if(p.attrs?.['材质']==='ABS'&&(tee||vase)&&p.desc?.includes('材质：ABS</li>')){
    p.attrs['材质']=tee?'棉':'陶瓷'
    p.desc=p.desc.replace('材质：ABS</li>','材质：'+p.attrs['材质']+'</li>')
   }
   if(!tee&&!Object.keys(p.variantAttrs||{}).length&&!db.mergeLog.some(t=>t.shop===p.shop&&t.offers?.includes(p.offerId))){
    p.variantAttrs={颜色:p.offerId.endsWith('X')?'米白':'雾蓝'}
   }
  }
  db.variantCatalogV2=true
 }
 const arc=db.publishTasks.find(t=>t.id==='PB-ARC'&&t.draftId==='OD-ARC')
 if(arc?.results?.some(r=>r.status==='成功'&&!db.products.some(x=>x.shop===arc.shop&&x.offerId===r.offerId))){
  const sample=ozVariantDemo({drafts:[],products:[],publishTasks:[]})
  sample.products.filter(p=>arc.results.some(r=>r.status==='成功'&&r.offerId===p.offerId)&&!db.products.some(x=>x.shop===p.shop&&x.offerId===p.offerId)).forEach(p=>db.products.push(p))
 }
 db.seq.merge=Math.max(+db.seq.merge||0,...db.mergeLog.map(x=>+x.id.split('-').pop()||0))
 if(!db.matrixDemo){
  const base=ozDraftSeed.find(d=>d.id==='OD-1003')
  const images=['#253044','#ffffff','#2160cf'].map(fill=>'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320"><rect width="320" height="320" fill="#eef2fa"/><path d="M123 48Q160 83 197 48L241 64 296 130 250 170 222 143V275H98V143L70 170 24 130 79 64Z" fill="${fill}" stroke="#afbcd2" stroke-width="2"/><path d="M117 51Q160 109 203 51M99 260H221M83 68L98 143M237 68L222 143" stroke="#93a6c3" stroke-width="3" fill="none"/><path fill="#ff9954" d="M180 114h24v6h-24z"/></svg>`))
  const colors=['黑色','白色','蓝色'],sizes=['S','M','L','XL'],name='海岸系列 · 纯棉短袖'
  const skus=colors.flatMap((颜色,i)=>sizes.map((尺码,j)=>({tiers:[颜色,尺码],spec:颜色+' / '+尺码,variantAttrs:{颜色,尺码},imageIndex:i+1,offerId:'COAST-'+['BK','WH','BL'][i]+'-'+尺码,stock:18+j,price:1290+j*50,cost:32,barcode:''})))
  if(!db.drafts.some(x=>x.id==='OD-COAST'||x.offerId==='COAST')&&!db.products.some(x=>x.shop===1&&x.offerId.startsWith('COAST-')))
   db.drafts.unshift({...JSON.parse(JSON.stringify(base)),id:'OD-COAST',images,shop:1,claimedBy:'u1',assignee:'u1',claimedAt:'12-16 17:46',sourceProduct:null,source:{type:'手工',cost:32},desc:'纯棉短袖 · 三色四码',name,offerId:'COAST',cat:'服装 / T恤',brand:'Coast',model:'COAST-26',attrs:{名称:name,品牌:'Coast',适用人群:'成人',材质:'棉'},sizeChartTplId:'TP-401',price:1290,oldPrice:1690,minPrice:1000,weight:0.3,dim:{l:30,w:22,h:3},tier:[{name:'颜色',options:colors},{name:'尺码',options:sizes}],skus,stock:234,taskId:null,pubState:'',productOfferId:'',history:[['12-16 17:46','建立三色四码草稿']],updatedAt:'12-16 17:46'})
  db.matrixDemo=true
 }
 return db
}
let ozDb=ozVariantUpgrade(ozVariantDemo(ozAdNormalize(ozLoad())))
// 结算单 2026-12A 的本期应计由 ozDaily() 派生（与账面日表同源，结算单对账恒等），须在 ozDb 就绪后计算
const ozNetOf=r=>r.gmv-r.refund-(r.commission+r.logistics+r.returnFee+r.storage+r.acquiring+r.other)
function ozFinNormalize(db){
 const rows=ozDaily()
 db.payouts.forEach(p=>{
  if(!p.derive)return
  const [from,to]=p.period.split(' ~ ').map(x=>x.slice(5))
  p.accrual=Math.round(rows.filter(r=>r.shop===p.shop&&r.day>=from&&r.day<=to).reduce((n,r)=>n+ozNetOf(r),0))
  p.amount=(p.opening||0)+p.accrual+(p.adjust||0)
 })
 return db
}
ozFinNormalize(ozDb)
let ozWarehouses=ozDb.warehouses
// 同步提交前保存受影响的记录，失败时原地恢复，避免旧引用带出未保存结果。
function ozCheckpoint(rows,price=false){
 const snapshots=rows.map(x=>[x,JSON.parse(JSON.stringify(x))])
 const seq=ozDb.seq.plog,history=price?ozDb.priceLog?.slice():null
 return ()=>{
  if(ozSave())return true
  for(const [x,old] of snapshots){for(const key of Object.keys(x))delete x[key];Object.assign(x,old)}
  if(price){ozDb.seq.plog=seq;ozDb.priceLog=history||[]}
  notify('保存失败，已还原变更，请重试')
  return false
 }
}
function ozSave(){try{localStorage.setItem(OZ_STORE,JSON.stringify({...ozDb,v:1}));return true}catch(_){return false}}

// 公共档案从平台授权状态派生，不把 Client-Id 写入 Shopee 店铺池。
function ozShopArchives(){
 return ozShopSeed.map(s=>{
  const connected=!ozDisabled().includes(s.i)
  return {id:'OZ'+s.clientId,platform:'Ozon',ozIndex:s.i,name:s.name,owner:SHOP_OWNER_ALIAS[s.owner]||s.owner,
   merchant:'Client-Id '+s.clientId,code:s.code,market:s.market,mode:s.scheme,perf:s.perf,
   status:connected?'启用':'停用',auth:connected?'已连接':'待授权',by:'系统',mgr:'—',at:'2026-12-16'}
 })
}
const ozonShops=()=>ozShopSeed.filter(s=>!(ozDb.disabled||[]).includes(s.i))
const ozDisabled=()=>ozDb.disabled||[3]
ozDb.disabled=ozDisabled()

// 范围过滤：主体 / 市场 / 店铺（与顶部范围条共用 state.owner / market / shop）
function ozScoped(){
 const off=ozDb.disabled||[]
 return ozShopSeed.filter(s=>!off.includes(s.i)&&(!state.owner||state.owner===s.owner)&&(!state.market||state.market===s.market)&&(!state.shop||state.shop===s.name))
}
const ozShop=i=>ozShopSeed[i]||ozShopSeed[0]
const ozInScope=i=>ozScoped().some(s=>s.i===i)
const ozPostingAmount=p=>(p.items||[]).reduce((a,x)=>a+x.qty*x.price,0)

// 统一派生量：日序列聚合 → 本期 / 上期 / 按天（看板、商品分析、流量、财务同源）
// 应计净额 = 成交额 − 退款本金 − 六类费用（销售佣金 / 物流服务 / 退货服务 / 仓储 / 收单手续费 / 其他服务）
function ozAggValues(rows){
 const sum=k=>rows.reduce((a,r)=>a+r[k],0)
 const gmv=sum('gmv'),orders=sum('orders'),cancels=sum('cancels'),returns=sum('returns'),refund=sum('refund'),adSpend=sum('adSpend'),adRevenue=sum('adRevenue')
 const commission=sum('commission'),logistics=sum('logistics'),returnFee=sum('returnFee'),storage=sum('storage'),acquiring=sum('acquiring'),other=sum('other'),fees=commission+logistics+returnFee+storage+acquiring+other
 return {gmv,orders,aov:orders?gmv/orders:0,cancels,returns,refund,cancelRate:orders?cancels/orders:0,returnRate:orders?returns/orders:0,
  adSpend,adRevenue,roas:adSpend?adRevenue/adSpend:0,drr:gmv?adSpend/gmv:0,
  commission,logistics,returnFee,storage,acquiring,other,fees,revenue:gmv-refund-fees}
}
function ozReport(shops,days){
 const n=Math.min(days||OZ_DAYS,OZ_DAYS),ids=shops.map(s=>s.i)
 const rows=ozDaily().filter(r=>ids.includes(r.shop)&&r.d>=OZ_HIST-2*n)
 const cur=rows.filter(r=>r.d>=OZ_HIST-n)
 const daily=Array.from({length:n},(_,j)=>{const k=OZ_HIST-n+j;return {...ozAggValues(rows.filter(r=>r.d===k)),d:k,day:ozDay(k-(OZ_HIST-1))}})
 const prevDaily=Array.from({length:n},(_,j)=>{const k=OZ_HIST-2*n+j;return ozAggValues(rows.filter(r=>r.d===k))})
 const meta={errIndex:shops.length?Math.max(...shops.map(s=>s.errIndex||0)):0,delayRate:shops.length?Math.max(...shops.map(s=>s.delayRate||0)):0,balance:shops.reduce((a,s)=>a+(s.balance||0),0)}
 return {now:{...ozAggValues(cur),...meta},prev:ozAggValues(rows.filter(r=>r.d<OZ_HIST-n)),daily,prevDaily}
}
function ozKpis(shops,days){
 const n=Math.min(days||OZ_DAYS,OZ_DAYS),r=ozReport(shops,n),ids=shops.map(s=>s.i)
 return {...r.now,daily:ozDaily().filter(x=>ids.includes(x.shop)&&x.d>=OZ_HIST-n)}
}
// 商品在范围内的成交额（按店铺商品 share 归一分配店铺 GMV，与看板同源；gmvPrev 为前一期）
// 演示历史按成交日、店铺与初始商品固化。后续上下架、调价不重算历史。
const ozHistoryCards=ozVariantDemo({drafts:[],products:ozProductSeed.slice(),publishTasks:[]}).products.filter(p=>p.audit==='已上架').map(p=>ozProductFull(JSON.parse(JSON.stringify(p))))
function ozProductGmv(shops,days){
 const n=Math.min(days||OZ_DAYS,OZ_DAYS)
 const curRows=ozDaily().filter(r=>shops.some(s=>s.i===r.shop)&&r.d>=OZ_HIST-n)
 const prevRows=ozDaily().filter(r=>shops.some(s=>s.i===r.shop)&&r.d>=OZ_HIST-2*n&&r.d<OZ_HIST-n)
 const out=[]
 shops.forEach(s=>{
  const ps=ozHistoryCards.filter(p=>p.shop===s.i)
  const tot=ps.reduce((a,p)=>a+p.share,0)||1
  const sums=rows=>{
   const amounts=ps.map(()=>0)
   rows.filter(r=>r.shop===s.i).forEach(r=>{
    let weight=0,allocated=0
    ps.forEach((p,i)=>{
     weight+=p.share
     const cumulative=Math.round(r.gmv*weight/tot)
     amounts[i]+=cumulative-allocated;allocated=cumulative
    })
   })
   return amounts
  }
  const cur=sums(curRows),prev=sums(prevRows)
  ps.forEach((p,i)=>out.push({p,shop:s,gmv:cur[i],gmvPrev:prev[i]}))
 })
 return out
}
// 按类目汇总成交额（一级类目：电子 / 家居 / 美妆）
function ozCategoryGmv(list){
 const m={}
 list.forEach(x=>{const c=(x.p.cat||'其他').split(' / ')[0];m[c]=(m[c]||0)+x.gmv})
 return Object.entries(m).map(([name,value])=>({name,value})).sort((a,b)=>b.value-a.value)
}