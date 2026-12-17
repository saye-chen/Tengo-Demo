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
 {name:'木棉家居店',market:'越南',owner:'木棉贸易',code:'VN',base:920,rating:4.6,i:5,shopId:600006,merchantId:null,merchantName:'',merchantRegion:'',type:'本土店',upgraded:false,priceLimit:[1000,5000000]}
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
const products=[
 ['Headphones','云感无线降噪耳机','数码音频',68,2.6,'img_ear_1','1688','https://detail.1688.com/offer/7001001.html'],
 ['Keyboard','便携折叠蓝牙键盘','电脑配件',36,2.4,'img_key_1','1688','https://detail.1688.com/offer/7001002.html'],
 ['Watch','轻量运动智能手表','智能穿戴',52,2.8,'img_watch_1','TikTok Shop','https://shop.tiktok.com/view/product/7001003'],
 ['Backpack','城市通勤双肩背包','户外箱包',39,2.3,'img_bag_1','1688','https://detail.1688.com/offer/7001004.html'],
 ['Lamp','柔光阅读台灯','家居照明',24,3.0,'img_lamp_1','淘宝','https://item.taobao.com/item.htm?id=7001005'],
 ['Camera','复古便携数码相机','摄影器材',106,2.5,'img_cam_1','1688','https://detail.1688.com/offer/7001006.html'],
 ['Box','POD 定制保温杯','家居厨房',22,2.2,'art_cup_1','1688','https://detail.1688.com/offer/7001007.html'],
 ['Box','便携蓝牙音箱','数码音频',18,2.6,'img_speaker_1','1688','https://detail.1688.com/offer/7001008.html'],
 ['Box','20000mAh 移动电源','手机配件',42,2.4,'img_power_1','TikTok Shop','https://shop.tiktok.com/view/product/7001009'],
 ['Box','法式碎花连衣裙','女装服饰',58,2.8,'img_dress_1','1688','https://detail.1688.com/offer/7001010.html'],
 ['Box','纯棉圆领女士T恤','女装服饰',22,2.6,'img_tshirt_1','1688','https://detail.1688.com/offer/7001011.html']
].map(([icon,name,category,cost,k,cover,platform,sourceUrl],i)=>({icon,name,category,cost,k,cover,platform,sourceUrl,i,gprice:Math.round(cost*2.2)}))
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
// 演示成员（认领人 / 负责人 / 操作人；权限管理落地前先用当前操作人模拟）
const members=[{id:'u1',name:'Miles Chen',role:'管理员',ini:'MC'},{id:'u2',name:'Nina Wu',role:'运营',ini:'NW'},{id:'u3',name:'Leo Zhang',role:'运营',ini:'LZ'}]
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
 let left=total
 return weights.map((w,i)=>{
   const value=i===weights.length-1?left:Math.floor(total*w/base)
   left-=value
   return value
 })
}
// t 为距基准日的倒序号（60 = 2026-12-16，59 = 12-15，依此类推）。
function dayData(shop,t){
 const meta=siteMeta[shop.code],aov=97+shop.i*9
 const gross=Math.round(shop.base*wave[t%30]*(t<30?.84:1)*(1+.055*Math.sin(t+shop.i))*(shop.i===2&&t>=46?.67:1))
 const paid=Math.max(1,Math.round(gross/aov))
 const adRate=(shop.i===1&&t>=46)?.19:.094,ads=Math.round(gross*adRate),adSales=Math.round(gross*.30)
 const placed=paid+Math.ceil(paid*(shop.i===4?.30:.12))
 const refunds=Math.floor(paid*(shop.i===4?.15:.046)+.35)
 const refundCost=Math.round(refunds*aov*.9)
 const weights=products.map(p=>8+((shop.i+p.i)%6)*4+4*Math.sin(t/5+p.i))
 const ws=weights.reduce((a,b)=>a+b,0)
 const goods=Math.round(gross*weights.reduce((a,w,i)=>a+w/ws/products[i].k,0))
 const shipping=Math.round(paid*meta.ship)
 const net=gross-refundCost
 const commission=Math.round(net*meta.comm),txnFee=Math.round(net*platformRates.txn),serviceFee=Math.round(net*platformRates.service)
 const fees=commission+txnFee+serviceFee
 const profit=net-goods-shipping-fees-ads
 const visits=Math.round(paid*(21+shop.i*2.1+2*Math.sin(t/3)+(shop.i===2&&t>=46?15:0)+(shop.i===5?5:0)))
 const channels=[48+7*Math.sin(t/3),shop.i===1?48:25,17,10]
 return {sales:gross,paid,ads,adSales,profit,placed,refunds,refundCost,goods,shipping,fees,commission,txnFee,serviceFee,visits,carts:Math.round(visits*.14),
  sku:split(gross,weights),units:split(paid,weights),traffic:split(visits,channels),orders:split(paid,channels.map((w,j)=>w*[1.3,.75,1.1,.85][j]))}
}
// 订单中心与经营看板同源：取近 3 天（12/16 待发货、12/15 运输中、12/14 已完成）的支付订单样本。
const orders=stores.flatMap(s=>[60,59,58].flatMap(t=>{
 const d=dayData(s,t),aov=97+s.i*9,dayLabel='12'+String(16-(60-t)).padStart(2,'0'),statusByAge={60:'待发货',59:'运输中',58:'已完成'}[t]
 return Array.from({length:d.paid},(_,k)=>({
  shop:s,number:'SP26'+dayLabel+String(s.i+1).padStart(2,'0')+String(k+1).padStart(4,'0'),
  product:products[(k+s.i*2)%6].name,status:statusByAge,amount:aov+((k*13+s.i*5)%7-3)*3,
  after:statusByAge==='已完成'&&k<d.refunds
 }))
}))
// —— 商品域种子数据（对齐官方实体：global_item / publish_task / shop item）——
function seedDrafts(){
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
    {globalModelId:'GM1001-1',label:'曜石黑',tiers:['曜石黑'],sku:'BK-EAR-BLK',price:149,stock:220,loc:{CNZ:220},cost:68},
    {globalModelId:'GM1001-2',label:'云雾白',tiers:['云雾白'],sku:'BK-EAR-WHT',price:149,stock:160,loc:{CNZ:160},cost:68}],
   weight:.35,dim:{l:16,w:12,h:8},daysToShip:2,condition:'NEW',video:'vid_ear_1',warranty:12,origin:'中国',remark:'',
   targets:[{shopIdx:0,shopRegion:'MY',taskId:'PT1001',status:'成功',itemId:8801001,failReason:''},{shopIdx:1,shopRegion:'PH',taskId:'PT1002',status:'成功',itemId:8802001,failReason:''}],
   createdAt:'2026-12-10 10:20',updatedAt:'2026-12-14 16:05'},
  {id:'D1002',claimedBy:'u2',claimedAt:'2026-12-15 09:40',assignee:'u2',type:'global',owner:'蓝鲸跨境',merchantId:'M1001',sourceProduct:1,globalItemId:'G1002',name:'便携折叠蓝牙键盘',categoryId:100002,categoryName:'手机与数码 / 电脑外设 / 键盘鼠标',brand:'Tengo',description:'三折便携设计，支持三设备切换。',
   attributes:{1003:'蓝牙 + 2.4G'},source:{type:'公共采集',platform:'1688',url:'https://detail.1688.com/offer/7001002.html',productId:1,cost:36,collectedAt:'2026-12-11 14:00'},
   images:['img_key_1','img_key_2'],tier:[],models:[{globalModelId:'GM1002-1',label:'默认',tiers:[],sku:'BK-KEY-BLK',price:79,stock:300,loc:{CNZ:300},cost:36}],
   weight:.28,dim:{l:15,w:9,h:2},daysToShip:2,condition:'NEW',video:'vid_key_1',warranty:6,origin:'中国',remark:'',
   targets:[{shopIdx:4,shopRegion:'MY',taskId:'PT1003',status:'成功',itemId:8805001,failReason:''},{shopIdx:1,shopRegion:'PH',taskId:'PT1004',status:'待核实',itemId:null,failReason:'发布结果待确认（RESULT_UNKNOWN）：轮询超时，请重新查询发布任务结果'}],
   createdAt:'2026-12-11 14:10',updatedAt:'2026-12-15 09:42'},
  {id:'D1003',claimedBy:'u1',claimedAt:'2026-12-12 15:20',assignee:'u1',type:'global',owner:'木棉贸易',merchantId:'M1002',sourceProduct:4,globalItemId:'G1003',name:'柔光阅读台灯',categoryId:100006,categoryName:'家居生活 / 灯具照明 / 阅读台灯',brand:'Tengo',description:'三档色温，无频闪阅读台灯。',
   attributes:{1008:'LED',1027:'触控'},source:{type:'公共采集',platform:'淘宝',url:'https://item.taobao.com/item.htm?id=7001005',productId:4,cost:24,collectedAt:'2026-12-09 10:50'},
   images:['img_lamp_1','img_lamp_2'],tier:[],models:[{globalModelId:'GM1003-1',label:'默认',tiers:[],sku:'BM-LAMP-WHT',price:53,stock:180,loc:{CNZ:60,TH000001Z:120},cost:24}],
   weight:.6,dim:{l:22,w:16,h:12},daysToShip:3,condition:'NEW',
   targets:[{shopIdx:2,shopRegion:'TH',taskId:'PT1005',status:'成功',itemId:8803001,failReason:''}],
   createdAt:'2026-12-09 11:05',updatedAt:'2026-12-12 15:20'},
  {id:'D1004',claimedBy:'u3',claimedAt:'2026-12-15 17:30',assignee:'u3',type:'global',owner:'木棉贸易',merchantId:'M1002',sourceProduct:3,globalItemId:null,name:'城市通勤双肩背包',categoryId:null,categoryName:'',brand:'Tengo',description:'',
   attributes:{},source:{type:'公共采集',platform:'1688',url:'https://detail.1688.com/offer/7001004.html',productId:3,cost:39,collectedAt:'2026-12-15 17:25'},
   images:[],tier:[],models:[{globalModelId:null,label:'默认',tiers:[],sku:'BM-BAG-BLK',price:86,stock:160,cost:39}],
   weight:.7,dim:{l:30,w:20,h:45},daysToShip:2,condition:'NEW',targets:[{shopIdx:2,shopRegion:'TH',taskId:null,status:'待发布',itemId:null,failReason:''}],createdAt:'2026-12-15 17:30',updatedAt:'2026-12-15 17:30'},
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
   targets:[{shopIdx:0,shopRegion:'MY',taskId:null,status:'待发布',itemId:null,failReason:''}],createdAt:'2026-12-15 16:00',updatedAt:'2026-12-15 16:05'},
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
   targets:[{shopIdx:2,shopRegion:'TH',taskId:null,status:'待发布',itemId:null,failReason:''}],createdAt:'2026-12-14 11:05',updatedAt:'2026-12-14 11:10'},
  {id:'D1015',claimedBy:'u1',claimedAt:'2026-12-14 09:45',assignee:'u1',type:'standard',owner:'木棉贸易',merchantId:null,sourceProduct:7,globalItemId:null,shopIdx:3,name:'便携蓝牙音箱（SG 店）',categoryId:100017,categoryName:'手机与数码 / 音频设备 / 便携音箱',brand:'Tengo',description:'10W 双单元便携蓝牙音箱，IPX5 防水，续航 12 小时。',
   attributes:{1017:'5.3',1018:'IPX5'},source:{type:'公共采集',platform:'1688',url:'https://detail.1688.com/offer/7001008.html',productId:7,cost:18,collectedAt:'2026-12-14 09:40'},
   images:['img_speaker_1'],tier:[],models:[{globalModelId:null,label:'默认',tiers:[],sku:'SG-SPK-BLK',price:45,stock:35,cost:18}],
   weight:.34,dim:{l:15,w:10,h:8},daysToShip:2,condition:'NEW',warranty:6,origin:'中国',remark:'',
   targets:[],createdAt:'2026-12-14 09:45',updatedAt:'2026-12-14 09:50'},
  {id:'D1010',claimedBy:'u1',claimedAt:'2026-12-13 17:40',assignee:'u1',type:'standard',owner:'木棉贸易',merchantId:null,sourceProduct:10,globalItemId:null,shopIdx:5,name:'纯棉圆领女士T恤（VN 本土款）',categoryId:100023,categoryName:'女装与服饰 / 女装 / 女士T恤',brand:'Tengo',description:'100% 纯棉面料，宽松版型，透气亲肤，适合日常通勤与休闲穿搭。',
   attributes:{1111:'圆领',1112:'短袖',1113:'宽松',1114:'纯棉'},source:{type:'公共采集',platform:'1688',url:'https://detail.1688.com/offer/7001011.html',productId:10,cost:22,collectedAt:'2026-12-13 17:35'},
   images:['img_tshirt_1','img_model_1'],tier:[{name:'颜色',options:['白色','黑色']}],models:[
    {globalModelId:null,label:'白色',tiers:['白色'],sku:'VN-TSHIRT-WHT',price:48,stock:60,cost:22},
    {globalModelId:null,label:'黑色',tiers:['黑色'],sku:'VN-TSHIRT-BLK',price:48,stock:40,cost:22}],
   weight:.18,dim:{l:30,w:22,h:2},daysToShip:4,condition:'NEW',warranty:0,origin:'中国',remark:'',
   targets:[],createdAt:'2026-12-13 17:40',updatedAt:'2026-12-13 17:45'},
  {id:'D1013',claimedBy:'u2',claimedAt:'2026-12-13 10:15',assignee:'u3',type:'global',owner:'蓝鲸跨境',merchantId:'M1001',sourceProduct:7,globalItemId:'G1007',name:'便携蓝牙音箱',categoryId:100017,categoryName:'手机与数码 / 音频设备 / 便携音箱',brand:'Tengo',description:'10W 双单元便携蓝牙音箱，IPX5 防水，续航 12 小时。',
   attributes:{1017:'5.3',1018:'IPX5'},source:{type:'公共采集',platform:'1688',url:'https://detail.1688.com/offer/7001008.html',productId:7,cost:18,collectedAt:'2026-12-13 10:10'},
   images:['img_speaker_1','img_speaker_2'],tier:[],models:[{globalModelId:'GM1007-1',label:'默认',tiers:[],sku:'BK-SPK-BLK',price:45,stock:80,loc:{CNZ:80},cost:18}],
   weight:.34,dim:{l:15,w:10,h:8},daysToShip:2,condition:'NEW',video:'vid_speaker_1',warranty:6,origin:'中国',remark:'BK-SPK-BLK',
   targets:[{shopIdx:0,shopRegion:'MY',taskId:'PT1009',status:'成功',itemId:8801002,failReason:''},{shopIdx:1,shopRegion:'PH',taskId:'PT1010',status:'失败',itemId:null,failReason:'系统繁忙，请稍后重试（CREATE_PUBLISH_TASK_FAILED）'}],createdAt:'2026-12-13 10:15',updatedAt:'2026-12-13 10:25'},
  {id:'D1012',claimedBy:'u1',claimedAt:'2026-12-12 10:20',assignee:'u1',type:'global',owner:'木棉贸易',merchantId:'M1002',sourceProduct:10,globalItemId:'G1006',name:'纯棉圆领女士T恤',categoryId:100023,categoryName:'女装与服饰 / 女装 / 女士T恤',brand:'Tengo',description:'100% 纯棉面料，宽松版型，透气亲肤，适合日常通勤与休闲穿搭。',
   attributes:{1111:'圆领',1112:'短袖',1113:'宽松',1114:'纯棉'},source:{type:'公共采集',platform:'1688',url:'https://detail.1688.com/offer/7001011.html',productId:10,cost:22,collectedAt:'2026-12-12 10:15'},
   images:['img_tshirt_1','img_model_1'],tier:[],models:[{globalModelId:'GM1006-1',label:'默认',tiers:[],sku:'BM-TSHIRT-WHT',price:49,stock:200,loc:{CNZ:200},cost:22}],
   weight:.18,dim:{l:30,w:22,h:2},daysToShip:4,condition:'NEW',warranty:0,origin:'中国',remark:'BM-TSHIRT-WHT',
   targets:[{shopIdx:2,shopRegion:'TH',taskId:'PT1008',status:'成功',itemId:8803002,failReason:''}],createdAt:'2026-12-12 10:20',updatedAt:'2026-12-12 10:30'},
  {id:'D1011',claimedBy:'u2',claimedAt:'2026-12-11 08:55',assignee:'u2',type:'standard',owner:'木棉贸易',merchantId:null,sourceProduct:3,globalItemId:null,shopIdx:5,name:'城市通勤双肩背包（VN 本土款）',categoryId:100005,categoryName:'户外运动 / 箱包 / 双肩背包',brand:'Tengo',description:'防泼水尼龙面料，20L 容量，独立笔记本隔层。',
   attributes:{1007:'20',1025:'3'},source:{type:'公共采集',platform:'1688',url:'https://detail.1688.com/offer/7001004.html',productId:3,cost:39,collectedAt:'2026-12-11 08:50'},
   images:['img_bag_1'],tier:[],models:[{globalModelId:null,label:'默认',tiers:[],sku:'VN-BAG-BLK',price:86,stock:30,cost:39}],
   weight:.7,dim:{l:30,w:20,h:45},daysToShip:3,condition:'NEW',warranty:0,origin:'中国',remark:'',
   targets:[{shopIdx:5,shopRegion:'VN',taskId:'PT1007',status:'成功',itemId:8809001,failReason:''}],createdAt:'2026-12-11 08:55',updatedAt:'2026-12-11 09:05'}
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
   models:[{modelId:7100501,label:'午夜黑',sku:'SG-WATCH-BLK',price:21.66,stock:45},{modelId:7100502,label:'雾银',sku:'SG-WATCH-SLV',price:21.66,stock:20}],updatedAt:'2026-12-13 10:15'},
  {itemId:8806002,shopIdx:3,globalItemId:null,origin:'local',sourceProduct:5,name:'复古便携数码相机（SG 本地款）',categoryName:'3C数码 / 摄影器材',images:['img_cam_1'],tier:[],status:'下架',
   models:[{modelId:7100601,label:'默认',sku:'SG-CAM-BLK',price:44.27,stock:12}],updatedAt:'2026-12-08 12:00'},
  {itemId:8809001,shopIdx:5,globalItemId:null,origin:'local',sourceProduct:3,name:'城市通勤双肩背包（VN 本地款）',categoryName:'户外运动 / 箱包 / 双肩背包',images:['img_bag_1'],tier:[],status:'在售',
   models:[{modelId:7100701,label:'默认',sku:'VN-BAG-BLK',price:301000,stock:30}],updatedAt:'2026-12-11 09:00'},
  {itemId:8801002,shopIdx:0,globalItemId:'G1007',origin:'global',sourceProduct:7,name:'便携蓝牙音箱',categoryName:'手机与数码 / 音频设备 / 便携音箱',images:['img_speaker_1','img_speaker_2'],tier:[],status:'在售',
   models:[{modelId:7100801,globalModelId:'GM1007-1',label:'默认',sku:'BK-SPK-BLK',price:27.9,stock:80,locStocks:{CNZ:80}}],updatedAt:'2026-12-13 10:26'},
  {itemId:8803002,shopIdx:2,globalItemId:'G1006',origin:'global',sourceProduct:10,name:'纯棉圆领女士T恤',categoryName:'女装与服饰 / 女装 / 女士T恤',images:['img_tshirt_1','img_model_1'],tier:[],status:'在售',
   models:[{modelId:7100901,globalModelId:'GM1006-1',label:'默认',sku:'BM-TSHIRT-WHT',price:235.2,stock:200,locStocks:{CNZ:200}}],updatedAt:'2026-12-12 10:30'}
 ]
}
function seedPublishTasks(){
 return [
  {taskId:'PT1001',pipeline:'global',draftId:'D1001',productName:'云感无线降噪耳机',globalItemId:'G1001',shopIdx:0,shopRegion:'MY',status:'成功',itemId:8801001,failReason:'',createdAt:'2026-12-11 09:30',updatedAt:'2026-12-11 09:31',operator:'u1'},
  {taskId:'PT1002',pipeline:'global',draftId:'D1001',productName:'云感无线降噪耳机',globalItemId:'G1001',shopIdx:1,shopRegion:'PH',status:'成功',itemId:8802001,failReason:'',createdAt:'2026-12-11 09:30',updatedAt:'2026-12-11 09:32',operator:'u1'},
  {taskId:'PT1003',pipeline:'global',draftId:'D1002',productName:'便携折叠蓝牙键盘',globalItemId:'G1002',shopIdx:4,shopRegion:'MY',status:'成功',itemId:8805001,failReason:'',createdAt:'2026-12-12 09:15',updatedAt:'2026-12-12 09:16',operator:'u2'},
  {taskId:'PT1004',pipeline:'global',draftId:'D1002',productName:'便携折叠蓝牙键盘',globalItemId:'G1002',shopIdx:1,shopRegion:'PH',status:'待核实',itemId:null,failReason:'发布结果待确认（RESULT_UNKNOWN）：轮询超时，请重新查询发布任务结果',createdAt:'2026-12-12 09:15',updatedAt:'2026-12-12 09:16',operator:'u2'},
  {taskId:'PT1005',pipeline:'global',draftId:'D1003',productName:'柔光阅读台灯',globalItemId:'G1003',shopIdx:2,shopRegion:'TH',status:'成功',itemId:8803001,failReason:'',createdAt:'2026-12-10 15:20',updatedAt:'2026-12-10 15:21'},
  {taskId:'PT1006',pipeline:'global',draftId:'D1008',productName:'便携蓝牙音箱',globalItemId:'G1005',shopIdx:2,shopRegion:'TH',status:'失败',itemId:null,failReason:'系统繁忙，请稍后重试（CREATE_PUBLISH_TASK_FAILED）',createdAt:'2026-12-14 16:20',updatedAt:'2026-12-14 16:21',operator:'u2',shopType:'跨境店'},
  {taskId:'PT1007',pipeline:'product',draftId:'D1011',productName:'城市通勤双肩背包（VN 本土款）',globalItemId:null,shopIdx:5,shopRegion:'VN',status:'成功',itemId:8809001,failReason:'',createdAt:'2026-12-11 09:00',updatedAt:'2026-12-11 09:01',operator:'u2',shopType:'本土店'},
  {taskId:'PT1008',pipeline:'global',draftId:'D1012',productName:'纯棉圆领女士T恤',globalItemId:'G1006',shopIdx:2,shopRegion:'TH',status:'成功',itemId:8803002,failReason:'',createdAt:'2026-12-12 10:25',updatedAt:'2026-12-12 10:26',operator:'u1',shopType:'跨境店'},
  {taskId:'PT1009',pipeline:'global',draftId:'D1013',productName:'便携蓝牙音箱',globalItemId:'G1007',shopIdx:0,shopRegion:'MY',status:'成功',itemId:8801002,failReason:'',createdAt:'2026-12-13 10:20',updatedAt:'2026-12-13 10:21',operator:'u2',shopType:'跨境店'},
  {taskId:'PT1010',pipeline:'global',draftId:'D1013',productName:'便携蓝牙音箱',globalItemId:'G1007',shopIdx:1,shopRegion:'PH',status:'失败',itemId:null,failReason:'系统繁忙，请稍后重试（CREATE_PUBLISH_TASK_FAILED）',createdAt:'2026-12-13 10:20',updatedAt:'2026-12-13 10:22',operator:'u2',shopType:'跨境店'}
 ]
}
// 商品模板 / 物流模板 / 定价模板均为 Tengo 本地模板（Shopee Open Platform 没有模板级 CRUD 接口）：
// 套用时把字段写回商品（add / update item），不回写已发布商品。type / status / scope / version 用于模板管理页的列表、作用域与停用。
function seedTemplates(){
 return [
  {id:'TPL1',type:'product',name:'数码小件 · 标准跨境模板',status:'active',version:1,scope:{categoryId:null,categoryName:'不限类目',shopIdxs:[]},brand:'Tengo',weight:.3,dim:{l:15,w:10,h:5},daysToShip:2,condition:'NEW',warranty:12,origin:'中国',tier:null,attributes:null,updatedAt:'2026-12-12 10:00',by:'u1'},
  {id:'TPL2',type:'product',name:'服饰轻小件 · 7 天发货模板',status:'active',version:1,scope:{categoryId:null,categoryName:'不限类目',shopIdxs:[]},brand:'Tengo',weight:.2,dim:{l:30,w:20,h:3},daysToShip:5,condition:'NEW',warranty:0,origin:'中国',tier:null,attributes:null,updatedAt:'2026-12-13 15:30',by:'u2'},
  {id:'TPL3',type:'product',name:'蓝牙耳机 · 含属性与颜色规格',status:'active',version:1,scope:{categoryId:100001,categoryName:'手机与数码 / 音频设备 / 蓝牙耳机',shopIdxs:[]},brand:'Tengo',weight:.35,dim:{l:16,w:12,h:8},daysToShip:2,condition:'NEW',warranty:12,origin:'中国',tier:[{name:'颜色',options:['曜石黑','云雾白'],colors:{'曜石黑':'#2b2b2b','云雾白':'#efefef'}}],attributes:{1001:'蓝牙 5.3',1033:'ANC 主动降噪',1035:'5.3'},updatedAt:'2026-12-14 09:20',by:'u1'},
  {id:'TPL4',type:'logistics',name:'轻小件 · 标准跨境物流参数',status:'active',version:1,scope:{categoryId:null,categoryName:'不限类目',shopIdxs:[]},weight:.3,dim:{l:20,w:12,h:5},daysToShip:2,note:'重量 ≤ 0.5kg 的轻小件；写入 weight / dimension / days_to_ship',updatedAt:'2026-12-13 11:00',by:'u2'},
  {id:'TPL5',type:'logistics',name:'大件 · 7 天备货物流参数',status:'active',version:1,scope:{categoryId:null,categoryName:'不限类目',shopIdxs:[]},weight:1.2,dim:{l:40,w:25,h:15},daysToShip:7,note:'家居 / 户外大件，备货 7 天',updatedAt:'2026-12-14 16:10',by:'u1'},
  {id:'TPL6',type:'pricing',name:'数码小件 · 标准跨境定价',status:'active',version:1,scope:{categoryId:null,categoryName:'不限类目',shopIdxs:[]},cost:0,domesticShip:2,packaging:1,firstLeg:0,commissionPct:12,txnPct:2,servicePct:2.5,adsPct:5,profitMode:'margin',profitVal:20,discountPct:0,round:'2',note:'全球价 CNY =（采购成本 + 国内运费 2 + 包装 1）÷（1 − 佣金 12% − 交易 2% − 服务 2.5% − 广告 5% − 目标毛利 20%），保留 2 位小数',updatedAt:'2026-12-12 09:00',by:'u1'},
  {id:'TPL7',type:'pricing',name:'家居大件 · 目标利润定价',status:'active',version:1,scope:{categoryId:null,categoryName:'不限类目',shopIdxs:[]},cost:0,domesticShip:8,packaging:3,firstLeg:15,commissionPct:12,txnPct:2,servicePct:2.5,adsPct:3,profitMode:'amount',profitVal:35,discountPct:5,round:'.99',note:'全球价 CNY =（采购成本 + 国内运费 8 + 包装 3 + 头程 15 + 目标利润 ¥35）÷（1 − 佣金 12% − 交易 2% − 服务 2.5% − 广告 3% − 折扣预留 5%），尾数 .99',updatedAt:'2026-12-15 10:20',by:'u2'}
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
  {shop:5,name:'认领创建普通商品草稿 D1011（product.add_item） · 城市通勤双肩背包（VN 本土款）',time:'2026-12-11 08:55',by:'u2',draftId:'D1011'}
 ]
}
// ===== 活动营销（本地模拟，字段对齐 Shopee Open Platform 营销 API v2；演示基准时间 2026-12-17 15:00） =====
// 店铺自建营销工具均为 shop 级接口：discount / shop_flash_sale / bundle_deal / add_on_deal / voucher / follow_prize / top_picks / shop_category。
// 平台活动（活动报名）没有完整的公开 Open API，本 Demo 用本地 campaigns + registrations 模拟 CNSC 卖家中心的三类报名：自主提报 / 商品议价 / 商品确认。
function seedMarketing(){
 return {
  seq:{discount:5004,flash:6004,bundle:7004,addon:8004,voucher:9005,follow:3003,topPicks:4003,shopCat:1005,reg:2110},
  discounts:[
   {id:'DC5001',shopIdx:0,name:'年终耳机直降 · 9 折',startAt:'2026-12-15 00:00',endAt:'2026-12-21 23:59',purchaseLimit:5,items:[{itemId:8801001,models:[{modelId:7100101,price:83.14},{modelId:7100102,price:83.14}]}],createdAt:'2026-12-14 10:20',ended:false},
   {id:'DC5002',shopIdx:2,name:'台灯暖冬 85 折',startAt:'2026-12-18 00:00',endAt:'2026-12-25 23:59',purchaseLimit:3,items:[{itemId:8803001,models:[{modelId:7100401,price:216.24}]}],createdAt:'2026-12-16 09:10',ended:false},
   {id:'DC5003',shopIdx:4,name:'键盘年末清仓 8 折',startAt:'2026-12-01 00:00',endAt:'2026-12-10 23:59',purchaseLimit:2,items:[{itemId:8805001,models:[{modelId:7100301,price:39.18}]}],createdAt:'2026-11-30 16:00',ended:false}
  ],
  flashSales:[
   {id:'FS6001',shopIdx:0,slotId:'TS20261217-3',slotLabel:'12-17 12:00–18:00',startAt:'2026-12-17 12:00',endAt:'2026-12-17 18:00',items:[{itemId:8801002,models:[{modelId:7100801,promoPrice:22.9,promoStock:50,purchaseLimit:3}]}],createdAt:'2026-12-16 11:00',ended:false},
   {id:'FS6002',shopIdx:3,slotId:'TS20261218-2',slotLabel:'12-18 06:00–12:00',startAt:'2026-12-18 06:00',endAt:'2026-12-18 12:00',items:[{itemId:8806001,models:[{modelId:7100501,promoPrice:18.5,promoStock:20,purchaseLimit:2},{modelId:7100502,promoPrice:18.5,promoStock:20,purchaseLimit:2}]}],createdAt:'2026-12-16 17:20',ended:false},
   {id:'FS6003',shopIdx:2,slotId:'TS20261216-4',slotLabel:'12-16 18:00–23:59',startAt:'2026-12-16 18:00',endAt:'2026-12-17 00:00',items:[{itemId:8803001,models:[{modelId:7100401,promoPrice:199,promoStock:30,purchaseLimit:3}]}],createdAt:'2026-12-15 09:30',ended:false}
  ],
  bundleDeals:[
   {id:'BD7001',shopIdx:0,name:'耳机 + 音箱 满 2 件 85 折',ruleType:2,discountPercentage:15,minAmount:2,purchaseLimit:3,startAt:'2026-12-14 00:00',endAt:'2026-12-24 23:59',items:[8801001,8801002],createdAt:'2026-12-13 15:00',ended:false},
   {id:'BD7002',shopIdx:2,name:'任选 2 件立减 ฿40',ruleType:3,discountValue:40,minAmount:2,purchaseLimit:2,startAt:'2026-12-19 00:00',endAt:'2026-12-28 23:59',items:[8803001,8803002],createdAt:'2026-12-16 13:40',ended:false},
   {id:'BD7003',shopIdx:2,name:'台灯 + T 恤 固定套装价 ฿420',ruleType:1,fixPrice:420,minAmount:2,purchaseLimit:1,startAt:'2026-12-05 00:00',endAt:'2026-12-12 23:59',items:[8803001,8803002],createdAt:'2026-12-04 10:00',ended:true,endedAt:'2026-12-10 10:00'}
  ],
  addOnDeals:[
   {id:'AO8001',shopIdx:0,name:'买耳机加购音箱享 9 折',ruleType:2,discountPercentage:10,purchaseLimit:2,startAt:'2026-12-15 00:00',endAt:'2026-12-25 23:59',mainItems:[8801001],subItems:[{itemId:8801002,addOnPrice:25.11}],createdAt:'2026-12-14 14:10',ended:false},
   {id:'AO8002',shopIdx:2,name:'买 T 恤加购台灯 ฿199',ruleType:1,purchaseLimit:1,startAt:'2026-12-20 00:00',endAt:'2026-12-30 23:59',mainItems:[8803002],subItems:[{itemId:8803001,addOnPrice:199}],createdAt:'2026-12-16 10:30',ended:false},
   {id:'AO8003',shopIdx:0,name:'买音箱加购耳机 RM79',ruleType:1,purchaseLimit:1,startAt:'2026-12-02 00:00',endAt:'2026-12-12 23:59',mainItems:[8801002],subItems:[{itemId:8801001,addOnPrice:79}],createdAt:'2026-12-01 09:00',ended:true,endedAt:'2026-12-11 09:00'}
  ],
  vouchers:[
   {id:'VC9001',shopIdx:0,name:'店铺满减 · 满 RM150 减 RM15',code:'TENGO',voucherType:1,rewardType:1,discountAmount:15,percentage:null,maxPrice:null,minBasketPrice:150,usageQuantity:500,claimed:312,used:88,startAt:'2026-12-10 00:00',endAt:'2026-12-31 23:59',displayChannels:[1],items:[],createdAt:'2026-12-09 10:00',ended:false},
   {id:'VC9002',shopIdx:1,name:'耳机商品券 · 9 折最高减 ₱100',code:'EAR10',voucherType:2,rewardType:2,discountAmount:null,percentage:10,maxPrice:100,minBasketPrice:500,usageQuantity:300,claimed:120,used:30,startAt:'2026-12-20 00:00',endAt:'2027-01-20 23:59',displayChannels:[1],items:[8802001],createdAt:'2026-12-15 09:20',ended:false},
   {id:'VC9003',shopIdx:2,name:'金币返现 5% · 最高 ฿60',code:'COIN5',voucherType:1,rewardType:3,discountAmount:null,percentage:5,maxPrice:60,minBasketPrice:200,usageQuantity:200,claimed:200,used:150,startAt:'2026-12-01 00:00',endAt:'2026-12-15 23:59',displayChannels:[1,3],items:[],createdAt:'2026-11-30 11:00',ended:false},
   {id:'VC9004',shopIdx:3,name:'店铺满减 · 满 S$60 减 S$5',code:'SG60',voucherType:1,rewardType:1,discountAmount:5,percentage:null,maxPrice:null,minBasketPrice:60,usageQuantity:100,claimed:40,used:12,startAt:'2026-12-16 00:00',endAt:'2026-12-31 23:59',displayChannels:[1],items:[],createdAt:'2026-12-15 16:40',ended:false}
  ],
  followPrizes:[
   {id:'FP3001',shopIdx:0,name:'关注店铺领 RM5 券',rewardType:1,discountAmount:5,percentage:null,maxPrice:null,minBasketPrice:30,usageQuantity:200,claimed:145,startAt:'2026-12-12 00:00',endAt:'2027-02-28 23:59',createdAt:'2026-12-11 10:00',ended:false},
   {id:'FP3002',shopIdx:3,name:'关注领 8 折券（最高 S$15）',rewardType:2,discountAmount:null,percentage:20,maxPrice:15,minBasketPrice:20,usageQuantity:100,claimed:60,startAt:'2026-12-15 00:00',endAt:'2027-01-31 23:59',createdAt:'2026-12-14 15:00',ended:false}
  ],
  topPicks:[
   {id:'TP4001',shopIdx:0,name:'年末热卖精选',items:[8801001,8801002],updatedAt:'2026-12-15 10:00'},
   {id:'TP4002',shopIdx:2,name:'家居好物',items:[8803001,8803002],updatedAt:'2026-12-14 11:20'}
  ],
  shopCategories:[
   {id:'CT1001',shopIdx:0,name:'降噪耳机',sortWeight:1,itemIds:[8801001],updatedAt:'2026-12-12 09:00'},
   {id:'CT1002',shopIdx:0,name:'蓝牙音箱',sortWeight:2,itemIds:[8801002],updatedAt:'2026-12-12 09:05'},
   {id:'CT1003',shopIdx:2,name:'家居照明',sortWeight:1,itemIds:[8803001],updatedAt:'2026-12-13 10:00'},
   {id:'CT1004',shopIdx:3,name:'智能穿戴',sortWeight:1,itemIds:[8806001],updatedAt:'2026-12-14 15:30'}
  ],
  campaigns:[
   {id:'CP2001',name:'跨境年终大促返场 · 马来站',kind:'自主提报',site:'MY',signStart:'2026-12-10 10:00',signEnd:'2026-12-17 23:00',startAt:'2026-12-20 00:00',endAt:'2026-12-23 23:59',rule:'活动价 ≤ 近 30 天最低价 9 折；活动库存 ≥ 20；每人限购 1–5 件',minDiscount:10,minStock:20,maxLimit:5},
   {id:'CP2002',name:'12.12 年终大促返场 · 菲律宾站',kind:'自主提报',site:'PH',signStart:'2026-12-11 09:00',signEnd:'2026-12-19 18:00',startAt:'2026-12-20 00:00',endAt:'2026-12-23 23:59',rule:'活动价 ≤ 近 30 天最低价 9 折；活动库存 ≥ 20；每人限购 1–5 件',minDiscount:10,minStock:20,maxLimit:5},
   {id:'CP2003',name:'年终大促 · 泰国站 商品议价',kind:'商品议价',site:'TH',signStart:'2026-12-12 10:00',signEnd:'2026-12-17 20:00',startAt:'2026-12-20 00:00',endAt:'2026-12-22 23:59',rule:'平台已给出建议价与建议库存；卖家报价 ≤ 建议价更易通过，报价高于建议价会被要求改价',offers:[{shopIdx:2,itemId:8803001,suggestPrice:229,suggestStock:80,suggestLimit:5},{shopIdx:2,itemId:8803002,suggestPrice:199,suggestStock:120,suggestLimit:5}]},
   {id:'CP2004',name:'节日秒杀入选确认 · 泰国站',kind:'商品确认',site:'TH',signStart:'2026-12-15 09:00',signEnd:'2026-12-18 12:00',startAt:'2026-12-21 12:00',endAt:'2026-12-21 18:00',rule:'平台已锁定入选商品、价格与库存；请在确认期内确认参加，逾期视为放弃',offers:[{shopIdx:2,itemId:8803002,confirmPrice:209,confirmStock:60,confirmLimit:3}]},
   {id:'CP2005',name:'双十二返场 · 全站点',kind:'自主提报',site:'全站点',signStart:'2026-12-01 00:00',signEnd:'2026-12-09 18:00',startAt:'2026-12-12 00:00',endAt:'2026-12-14 23:59',rule:'活动价 ≤ 近 30 天最低价 9 折；活动库存 ≥ 20；每人限购 1–5 件',minDiscount:10,minStock:20,maxLimit:5},
   {id:'CP2006',name:'跨境年终大促 · 新加坡站',kind:'自主提报',site:'SG',signStart:'2026-12-14 09:00',signEnd:'2026-12-20 18:00',startAt:'2026-12-22 00:00',endAt:'2026-12-25 23:59',rule:'活动价 ≤ 近 30 天最低价 9 折；活动库存 ≥ 20；每人限购 1–5 件',minDiscount:10,minStock:20,maxLimit:5},
   {id:'CP2007',name:'年终大促 · 马来站 商品议价',kind:'商品议价',site:'MY',signStart:'2026-12-13 10:00',signEnd:'2026-12-19 18:00',startAt:'2026-12-20 00:00',endAt:'2026-12-23 23:59',rule:'平台已给出建议价与建议库存；卖家报价 ≤ 建议价更易通过',offers:[{shopIdx:4,itemId:8805001,suggestPrice:42,suggestStock:80,suggestLimit:3},{shopIdx:0,itemId:8801002,suggestPrice:24.9,suggestStock:60,suggestLimit:3}]},
   {id:'CP2008',name:'双十二返场 · 泰国站',kind:'自主提报',site:'TH',signStart:'2026-11-28 00:00',signEnd:'2026-12-08 18:00',startAt:'2026-12-12 00:00',endAt:'2026-12-14 23:59',rule:'活动价 ≤ 近 30 天最低价 9 折；活动库存 ≥ 20；每人限购 1–5 件',minDiscount:10,minStock:20,maxLimit:5}
  ],
  registrations:[
   {id:'RG2100',campaignId:'CP2005',shopIdx:0,itemId:8801002,price:25.9,stock:60,purchaseLimit:3,status:'已通过',submittedAt:'2026-12-03 11:20',note:'审核通过，已参加活动',effect:{exposure:12800,clicks:640,orders:48,units:52,gmv:1346.8}},
   {id:'RG2101',campaignId:'CP2002',shopIdx:1,itemId:8802001,price:1090,stock:100,purchaseLimit:2,status:'已通过',submittedAt:'2026-12-14 10:05',note:'审核通过，待活动开始'},
   {id:'RG2102',campaignId:'CP2003',shopIdx:2,itemId:8803001,price:229,stock:80,purchaseLimit:5,status:'已报价',submittedAt:'2026-12-16 09:40',note:'已按建议价 ฿229 报价，等待平台审核'},
   {id:'RG2103',campaignId:'CP2004',shopIdx:2,itemId:8803002,price:209,stock:60,purchaseLimit:3,status:'待确认',submittedAt:'2026-12-15 14:00',note:'已入选，请在 12-18 12:00 前确认参加'},
   {id:'RG2104',campaignId:'CP2006',shopIdx:3,itemId:8806001,price:19.5,stock:30,purchaseLimit:2,status:'待审核',submittedAt:'2026-12-16 16:30',note:'已提交，等待平台审核'},
   {id:'RG2105',campaignId:'CP2001',shopIdx:4,itemId:8805001,price:46,stock:50,purchaseLimit:3,status:'需改价',submittedAt:'2026-12-15 11:00',note:'活动价需 ≤ RM44.08（原价 RM48.98 的 9 折）；请修改后重新提交'},
   {id:'RG2106',campaignId:'CP2008',shopIdx:2,itemId:8803002,price:209,stock:80,purchaseLimit:3,status:'已通过',submittedAt:'2026-11-29 15:10',note:'审核通过，活动已结束',effect:{exposure:8600,clicks:430,orders:36,units:41,gmv:8569}}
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
function seedAds(){
 return {
  accounts:[
   {shop:0,opened:true,status:'正常',paid:1280.00,free:200.00,autoTopUp:true,campaignSurge:false,atuSalesRate:0},
   {shop:1,opened:true,status:'余额不足',paid:8.00,free:4.00,autoTopUp:false,campaignSurge:false,atuSalesRate:0},
   {shop:2,opened:true,status:'正常',paid:620.00,free:150.00,autoTopUp:true,campaignSurge:true,atuSalesRate:5},
   {shop:3,opened:true,status:'正常',paid:430.00,free:60.00,autoTopUp:false,campaignSurge:true,atuSalesRate:0},
   {shop:4,opened:true,status:'正常',paid:260.00,free:0.00,autoTopUp:false,campaignSurge:false,atuSalesRate:0},
   {shop:5,opened:true,status:'正常',paid:90.00,free:20.00,autoTopUp:false,campaignSurge:false,atuSalesRate:0}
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
     {kw:'bluetooth headset',match:'broad',bid:0.70,suggest:0.80,quality:7,volume:9800,active:false}
    ],learning:false,perf:{impressions:52000,clicks:1300,spend:520,gmv:1612,orders:14},createdAt:'2026-12-01 09:00',updatedAt:'2026-12-15 14:00',createdBy:'u1',api:'create_manual_product_ads'},
   {id:'AD1007',shop:0,type:'manual_product',name:'蓝牙音箱 · 关联位广告',status:'已暂停',items:[8801002],bidding:'manual',roasTarget:0,dailyBudget:30,startAt:'2026-12-05',endAt:'',placements:['discovery'],enhancedBid:false,keywords:[],learning:false,perf:{impressions:12000,clicks:300,spend:120,gmv:260,orders:2},createdAt:'2026-12-05 10:30',updatedAt:'2026-12-12 18:00',createdBy:'u1',api:'create_manual_product_ads'},
   {id:'AD1008',shop:2,type:'new_product',name:'台灯新品 · 新商品广告',status:'投放中',items:[8803001],bidding:'auto_roas',dailyBudget:80,startAt:'2026-12-05',endAt:'',learning:true,perf:{impressions:20000,clicks:560,spend:210,gmv:688,orders:8},createdAt:'2026-12-05 09:00',updatedAt:'2026-12-15 09:00',createdBy:'u2'},
   {id:'AD1009',shop:3,type:'shop_ads',name:'岛屿数码店 · 店铺广告',status:'投放中',items:[],bidding:'auto_roas',dailyBudget:50,startAt:'2026-11-28',endAt:'',perf:{impressions:64000,clicks:1200,spend:300,gmv:920,orders:9},createdAt:'2026-11-28 10:00',updatedAt:'2026-12-15 09:00',createdBy:'u2'},
   {id:'AD1010',shop:2,type:'live_ads',name:'台灯直播专场 · 直播广告',status:'已结束',items:[8803001],bidding:'cpm',dailyBudget:75,startAt:'2026-12-10',endAt:'2026-12-12',perf:{impressions:90000,clicks:1800,spend:150,gmv:480,orders:5},createdAt:'2026-12-09 16:00',updatedAt:'2026-12-13 09:00',createdBy:'u3'},
   {id:'AD1011',shop:0,type:'brand_ads',name:'年终品牌展示 · 首页 Banner',status:'已结束',items:[],bidding:'cpm',dailyBudget:0,startAt:'2026-12-01',endAt:'2026-12-07',perf:{impressions:410000,clicks:4100,spend:900,gmv:2450,orders:21},createdAt:'2026-11-20 10:00',updatedAt:'2026-12-08 09:00',createdBy:'u1'},
   {id:'AD1012',shop:1,type:'meta_ads',name:'Meta 站外 · 年终礼遇',status:'投放中',items:[8802001],bidding:'cpm',dailyBudget:45,startAt:'2026-12-08',endAt:'2026-12-31',perf:{impressions:150000,clicks:2100,spend:260,gmv:610,orders:6},createdAt:'2026-12-07 15:00',updatedAt:'2026-12-15 09:00',createdBy:'u2'},
   {id:'AD1013',shop:4,type:'item_gmv_max',name:'折叠键盘 · 全站推广',status:'投放中',items:[8805001],bidding:'auto_roas',roasTarget:0,dailyBudget:50,startAt:'2026-12-03',endAt:'',placements:['all'],learning:false,perf:{impressions:38000,clicks:950,spend:260,gmv:884,orders:11},createdAt:'2026-12-03 10:00',updatedAt:'2026-12-15 09:00',createdBy:'u1',api:'create_manual_product_ads'},
   {id:'AD1014',shop:5,type:'item_gmv_max',name:'通勤背包 · 全站推广',status:'学习期',items:[8809001],bidding:'custom_roas',roasTarget:4.0,dailyBudget:25,startAt:'2026-12-16',endAt:'',placements:['all'],learning:true,perf:{impressions:0,clicks:0,spend:0,gmv:0,orders:0},createdAt:'2026-12-16 09:20',updatedAt:'2026-12-16 09:20',createdBy:'u2',api:'create_manual_product_ads'}
  ],
  enrollments:[
   {id:'EN1001',actId:'ACT1002',shop:0,status:'进行中',joinedAt:'2026-12-01 10:00',settings:{}},
   {id:'EN1002',actId:'ACT1002',shop:2,status:'进行中',joinedAt:'2026-12-01 11:20',settings:{}},
   {id:'EN1003',actId:'ACT1004',shop:0,status:'已报名',joinedAt:'2026-12-10 09:30',settings:{}}
  ],
  ledger:[
   {time:'2026-12-16 08:30',shop:0,type:'广告消耗',amount:-62.40,balance:1480.00,note:'12/15 广告消耗扣款（按日扣费，付费余额优先）'},
   {time:'2026-12-15 10:00',shop:0,type:'ROAS 保障返款',amount:40.00,balance:1542.40,note:'1:1 免费广告金 · AD1002 周返款（180 天有效）'},
   {time:'2026-12-14 09:10',shop:2,type:'任务奖励',amount:80.00,balance:770.00,note:'Shopee Ads Mission 达标奖励'},
   {time:'2026-12-13 14:20',shop:0,type:'充值',amount:500.00,balance:1502.40,note:'卖家中心 Ads Wallet 充值（ShopeePay）'},
   {time:'2026-12-12 08:30',shop:2,type:'广告消耗',amount:-55.60,balance:690.00,note:'12/11 广告消耗扣款'},
   {time:'2026-12-11 11:00',shop:2,type:'赠送广告金',amount:100.00,balance:745.60,note:'大促激励广告金（180 天有效）'},
   {time:'2026-12-10 08:30',shop:3,type:'广告消耗',amount:-28.40,balance:490.00,note:'12/09 广告消耗扣款'},
   {time:'2026-12-09 00:05',shop:1,type:'广告金过期',amount:-12.00,balance:12.00,note:'免费广告金到期失效'},
   {time:'2026-12-08 16:00',shop:4,type:'充值',amount:300.00,balance:260.00,note:'卖家中心 Ads Wallet 充值（银行转账）'},
   {time:'2026-12-07 08:30',shop:4,type:'广告消耗',amount:-19.20,balance:-40.00,note:'12/06 广告消耗扣款'},
   {time:'2026-12-05 09:40',shop:1,type:'充值',amount:100.00,balance:24.00,note:'卖家中心 Ads Wallet 充值（卖家余额）'},
   {time:'2026-12-03 08:30',shop:5,type:'广告消耗',amount:-9.60,balance:110.00,note:'12/02 广告消耗扣款'},
   {time:'2026-12-01 09:00',shop:2,type:'充值',amount:500.00,balance:600.00,note:'卖家中心 Ads Wallet 充值（ShopeePay）'}
  ]
 }
}

const defaultDb=()=>({library:[0,1,3],box:[1,3],disabled:[],drafts:seedDrafts(),shopItems:seedShopItems(),publishTasks:seedPublishTasks(),templates:seedTemplates(),sizeCharts:seedSizeCharts(),scSync:{},log:seedLog(),steps:{},tasks:[],marketing:seedMarketing(),ads:seedAds(),seq:{task:2000,item:8820000,model:7120000,global:2000,draft:2000,tpl:100,ad:1100,en:1100}})
const state={days:14,metric:'sales',owner:'',market:'',shop:'',open:'经营中心',tab:'',query:'',q:'',fSite:'',fShop:'',fState:'',fCat:'',fSrc:'',fOwner:'',fTgt:'',fGlobal:'',fPlatform:'',fAssignee:'',fSort:'',fDir:'',page:1,user:'u1',pendingTab:'',fTplShop:'',fTplState:'',mSt:'',mShop:'',adType:'',adStatus:'',adDim:'店铺',adQ:'',adLedger:''}
function scoped(){return stores.filter(s=>(!state.owner||state.owner===s.owner)&&(!state.market||state.market===s.market)&&(!state.shop||state.shop===s.name))}
const storageKey='tengo.shopee.v16'
try{const _u=localStorage.getItem('tengo.user');if(_u&&members.some(m=>m.id===_u))state.user=_u}catch(_){}
let db={...defaultDb(),...JSON.parse(localStorage.getItem(storageKey)||'{}')}
// 兼容旧版本地数据：补齐模板与尺码表字段。
;(db.templates||[]).forEach(t=>{t.type=t.type||'product';t.status=t.status||'active';t.version=t.version||1;if(!t.scope)t.scope={categoryId:t.categoryId??null,categoryName:t.categoryName||'不限类目',shopIdxs:[]}})
if(!Array.isArray(db.sizeCharts))db.sizeCharts=seedSizeCharts()
if(!db.scSync)db.scSync={}
if(!db.seq)db.seq={task:2000,item:8820000,model:7120000,global:2000,draft:2000,tpl:100}
if(!db.seq.tpl)db.seq.tpl=100
if(!db.marketing||!Array.isArray(db.marketing.campaigns))db.marketing=seedMarketing()
if(!db.ads||!Array.isArray(db.ads.campaigns))db.ads=seedAds()
if(!db.seq.ad)db.seq.ad=1100
if(!db.seq.en)db.seq.en=1100
function save(){try{localStorage.setItem(storageKey,JSON.stringify(db))}catch(_){try{if(typeof notify==='function')notify('本地存储空间不足，本次改动仅保留在当前页面，请导出或清理浏览器本地数据')}catch(__){}}}