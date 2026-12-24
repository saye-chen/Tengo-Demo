// TikTok Shop 平台本地演示数据（虚构样本，基准日 2026-12-16；金额统一折算 USD 展示；授权模型为店铺级）
// 经营模式：内容电商 —— 短视频 / 直播 / 达人联盟是一级前台模块，订单与财务围绕内容成交展开。
const TT_STORE='tengo.tiktok.v1'
const TT_CUR='USD'
const ttShopSeed=[
 {i:0,name:'蓝鲸跨境·TikTok 旗舰店',short:'蓝鲸旗舰',owner:'蓝鲸跨境',market:'美国',code:'US',shopId:'TT8801',auth:'已连接'},
 {i:1,name:'木棉优选·TikTok 店',short:'木棉优选',owner:'木棉贸易',market:'英国',code:'UK',shopId:'TT8802',auth:'已连接'},
 {i:2,name:'蓝鲸跨境·TikTok 东南亚店',short:'蓝鲸东南亚',owner:'蓝鲸跨境',market:'马来西亚',code:'MY',shopId:'TT8803',auth:'已连接'},
 {i:3,name:'云凌商贸·TikTok 店',short:'云凌商贸',owner:'云凌商贸',market:'美国',code:'US',shopId:'TT8804',auth:'已连接'},
 {i:4,name:'木棉优选·TikTok 待授权店',short:'木棉待授权',owner:'木棉贸易',market:'英国',code:'UK',shopId:'TT8805',auth:'待授权'}
]
const ttProductPool=[
 ['磁吸无线充电宝 10000mAh','3C 数码'],['无线降噪耳机 Pro','3C 数码'],['便携榨汁杯 400ml','家居日用'],['法式碎花连衣裙','女士服饰'],
 ['不粘早餐煎蛋锅','家居日用'],['冷萃咖啡随行杯','家居日用'],['LED 化妆镜带灯','美妆个护'],['瑜伽弹力带三件套','运动户外'],
 ['桌面氛围灯','家居日用'],['便携式挂烫机','小家电'],['防晒冰袖两件装','运动户外'],['多层抽屉收纳盒','家居收纳'],
 ['猫抓板瓦楞纸屋','宠物用品'],['香薰蜡烛礼盒','家居日用'],['无线领夹麦克风','3C 数码'],['儿童益智拼图','母婴玩具']
]
const ttBuyers=['Emily R.','Jack M.','Aisha K.','Liam O.','宋小雨','Nora T.','陈一鸣','Mila P.','周舟','Ethan W.']
const ttCreatorsPool=[['Mia_House','家居好物',82.4],['TechDad','3C 开箱',136.2],['Lily_Fit','运动穿搭',54.8],['小鹿严选','日用百货',210.5],['Coco_Beauty','美妆护肤',98.1],['GadgetGuy','数码测评',61.3],['Amy_Home','厨房神器',45.7],['PetPal','宠物日常',73.9]]
const ttDefaults=()=>{
 const P=ttProductPool,prod=P.map(([name,cat],i)=>({id:'TTP-'+String(i+1).padStart(3,'0'),shop:i%4,name,cat,sku:'TT-'+String(8100+i),price:Math.round((12.9+pkRand(i+3)*80)*10)/10,stock:Math.round(20+pkRand(i+9)*380),status:i%11===9?'审核中':i%13===12?'下架':'在售',rating:Math.round((4.2+pkRand(i+21)*0.7)*10)/10,created:pkDay(-(i%20+3))}))
 const orders=Array.from({length:64},(_,i)=>{
  const p=prod[i%prod.length],qty=1+(i%3),ch=['短视频','直播','商城','搜索'][i%4]
  return {id:'TTO-'+String(20101+i),shop:i%4,buyer:ttBuyers[i%ttBuyers.length],product:p.name,productId:p.id,qty,amount:Math.round(p.price*qty*100)/100,status:i%9===8?'已取消':i%7===6?'已退款':i<8?'待发货':i<30?'已发货':'已完成',channel:ch,date:pkDay(-(i%14)),tracking:i<30?'—':'TT'+String(900000+i*13)}
 })
 const videos=Array.from({length:18},(_,i)=>{
  const p=prod[i%prod.length]
  return {id:'TTV-'+String(301+i),shop:i%4,title:['开箱实测','3 个隐藏用法','使用 7 天后的真实感受','平价好物分享','厨房里的效率神器','直播间同款'][i%6]+'｜'+p.name,productId:p.id,product:p.name,status:i%8===7?'审核中':i%9===6?'发布失败':'已发布',plays:Math.round(1200+pkRand(i+31)*48000),likes:Math.round(60+pkRand(i+41)*3200),gmv:Math.round((80+pkRand(i+51)*4200)*100)/100,orders:Math.round(2+pkRand(i+61)*90),date:pkDay(-(i%10))}
 })
 const lives=Array.from({length:8},(_,i)=>({id:'TTL-'+String(401+i),shop:i%4,title:['新品首发专场','家居好物专场','周末闪购','美妆清仓专场'][i%4]+' #'+(i+1),start:pkDay(-(i<2?0:i%6))+' '+(['10:00','14:00','19:30','21:00'][i%4]),status:i===0?'直播中':i<3?'预告':'已结束',viewers:Math.round(800+pkRand(i+71)*26000),gmv:Math.round((200+pkRand(i+81)*8600)*100)/100,orders:Math.round(5+pkRand(i+91)*160)}))
 const assets=Array.from({length:10},(_,i)=>({id:'TTA-'+String(501+i),shop:i%4,name:['主图','细节图','场景图','开箱视频','直播切片','口播素材'][i%6]+'_'+String(i+1).padStart(2,'0')+(i%3===0?'.mp4':'.jpg'),kind:i%3===0?'视频':'图片',size:(i%3===0?'18.4 MB':(0.6+i*0.3).toFixed(1)+' MB'),by:i%2?'Nina Wu':'Miles Chen',date:pkDay(-(i%8))}))
 const creators=ttCreatorsPool.map(([name,cat,fans],i)=>({id:'TTC-'+String(601+i),name,handle:'@'+name.toLowerCase().replace(/[^a-z]/g,'')+String(10+i),cat,fans:fans+'万',commission:8+(i%5)*2,status:i<3?'合作中':i%4===3?'已邀约':'可邀约',lastGmv:Math.round((0.6+pkRand(i+101)*9.2)*10)/10}))
 const invites=Array.from({length:8},(_,i)=>{const c=creators[i%creators.length],p=prod[i%prod.length];return {id:'TTI-'+String(701+i),creatorId:c.id,creator:c.name,product:p.name,productId:p.id,shop:i%4,rate:c.commission,status:['待回复','已接受','已接受','已拒绝'][i%4],sample:['待寄出','已寄出','已签收','—'][i%4],date:pkDay(-(i%7))}})
 const samples=Array.from({length:6},(_,i)=>{const inv=invites[i%invites.length];return {id:'TTS-'+String(801+i),creator:inv.creator,product:inv.product,shop:inv.shop,tracking:i<2?'—':'SF'+String(7100000+i*97),status:i<2?'待寄出':i<4?'已寄出':'已签收',date:pkDay(-(i%5))}})
 const plans=Array.from({length:4},(_,i)=>({id:'TTCP-'+String(901+i),shop:i%4,name:['新品带货计划','达人橱窗通用计划','家居类目加佣计划','大促冲刺计划'][i],rate:10+i*3,scope:'全部商品',from:pkDay(-12),to:pkDay(14),status:i===3?'已结束':'进行中',creators:12+i*8}))
 const cSettles=Array.from({length:8},(_,i)=>{const c=creators[i%creators.length];return {id:'TTCS-'+String(1001+i),creator:c.name,shop:i%4,gmv:Math.round((600+pkRand(i+111)*5200)*100)/100,rate:c.commission,amount:0,status:i<3?'待结算':'已结算',date:pkDay(-(i%12))}}).map((x,i)=>({...x,amount:Math.round(x.gmv*x.rate)/100}))
 const activities=Array.from({length:6},(_,i)=>({id:'TTACT-'+String(1101+i),name:['黑五延长场','圣诞礼遇季','新年焕新周','超级品牌日','周末闪购日','冬季保暖专场'][i],from:pkDay(-3+i),to:pkDay(5+i*2),discount:10+i*3,status:i===0?'已报名':i>3?'已结束':'可报名',note:'活动商品到手价不得低于成本价 + 最低毛利 10%'}))
 const promos=Array.from({length:5},(_,i)=>({id:'TTPR-'+String(1201+i),shop:i%4,name:['限时秒杀','满减折扣','直播间专享价','新客立减','清仓特惠'][i],type:i%2?'限时秒杀':'折扣',discount:10+i*5,sku:i===4?0:3+i*2,from:pkDay(-2),to:pkDay(3+i),status:i===4?'已结束':'进行中'}))
 const coupons=Array.from({length:6},(_,i)=>({id:'TTCN-'+String(1301+i),shop:i%4,name:['新客券','满 $30 减 $5','直播间专属券','复购券','节日礼券','店铺关注券'][i],rule:['无门槛 $3','满 $30 减 $5','满 $20 减 $4','满 $50 减 $8','满 $40 减 $6','无门槛 $2'][i],claimed:Math.round(60+pkRand(i+121)*900),used:Math.round(10+pkRand(i+131)*200),from:pkDay(-5),to:pkDay(6+i),status:i===5?'已停用':'进行中'}))
 const campaigns=Array.from({length:8},(_,i)=>{const daily=Array.from({length:7},(_,d)=>Math.round(12+pkRand(i*7+d+141)*68));const spend=daily.reduce((a,b)=>a+b,0);return {id:'TTAD-'+String(1401+i),shop:i%4,name:['短视频起量','直播间引流','商品卡搜索','达人视频加热','大促冲刺','新品冷启动','爆款放量','清仓引流'][i]+' '+(i+1),type:['短视频推广','直播推广','商品广告'][i%3],status:i<5?'运行中':i===5?'已暂停':'已结束',budget:Math.round((40+i*20)),spend7:spend,gmv7:Math.round(spend*(1.8+pkRand(i+151)*2.6)),daily,roas:0}}).map(c=>({...c,roas:Math.round(c.gmv7/c.spend7*10)/10}))
 const returns=Array.from({length:6},(_,i)=>{const o=orders[i*5%orders.length];return {id:'TTRE-'+String(1501+i),orderId:o.id,shop:o.shop,product:o.product,reason:['尺码不合适','收到货有瑕疵','与描述不符','多拍了','物流太慢','不想要了'][i],amount:o.amount,status:i<2?'待处理':i<4?'已同意':'已拒绝',date:pkDay(-(i%6))}})
 const settles=Array.from({length:10},(_,i)=>({id:'TTSET-'+String(1601+i),shop:i%4,period:pkDay(-(i%14+1)),gross:Math.round((1200+pkRand(i+161)*18000)*100)/100,fee:0,net:0,status:i<3?'待结算':i<6?'已结算':'已打款'})).map((x,i)=>({...x,fee:Math.round(x.gross*0.08*100)/100,net:Math.round((x.gross*0.92)*100)/100}))
 const recon=Array.from({length:8},(_,i)=>({id:'TTRC-'+String(1701+i),shop:i%4,type:['订单结算','平台佣金','达人佣金','达人佣金','物流费','订单结算','退款扣回','平台佣金'][i],expect:Math.round((80+pkRand(i+171)*3200)*100)/100,actual:0,status:i<5?'已核销':'待核销',date:pkDay(-(i%10))})).map((x,i)=>({...x,actual:Math.round((x.expect+(i%3===1?0:(pkRand(i+181)>0.5?1:-1)*Math.round(pkRand(i+191)*90)*100/100))*100)/100}))
 return {
  disabled:[4],seq:{draft:2010,task:2100,prod:2000,video:340,live:410,asset:520,creator:620,invite:710,sample:810,plan:910,cs:1010,promo:1200,coupon:1300,ad:1400,settle:1600,recon:1700},
  products:prod,drafts:Array.from({length:14},(_,i)=>{const p=prod[(i*3)%prod.length];return {id:'TTD-'+String(1+i),shop:i%4,name:p.name,cat:p.cat,price:p.price,stock:Math.round(20+pkRand(i+201)*300),status:['编辑中','待发布','发布失败','发布中','已发布','待发布'][i%6],failReason:i%6===2?'主图尺寸不足 600×600，需替换后重发':'',taskId:null,source:'公共采集',updatedAt:pkDay(-(i%6))}}),
  tasks:Array.from({length:10},(_,i)=>({id:'TTT-'+String(1+i),shop:i%4,name:prod[(i*2)%prod.length].name,draftId:'TTD-'+(i+1),status:['成功','处理中','失败','待核实','成功','成功','失败','成功','处理中','成功'][i],submittedBy:i%2?'Nina Wu':'Miles Chen',submittedAt:pkDay(-(i%8)),failReason:i===2?'类目属性「材质」缺失，平台返回 1205201':i===6?'品牌未在 TikTok 品牌库登记，需补充授权':'',errorCode:i===2?'1205201':i===6?'1203900':''})),
  templates:[{id:'TTTPL-1',type:'商品',name:'TikTok 跨境默认商品模板',note:'引用 物流模板 TTTL-1 + 定价模板 TTPT-1',status:'启用',used:18},{id:'TTTPL-2',type:'商品',name:'东南亚站点商品模板',note:'引用 物流模板 TTTL-2 + 定价模板 TTPT-1',status:'启用',used:7},{id:'TTTPL-3',type:'商品',name:'大件商品模板',note:'引用 物流模板 TTTL-2 + 定价模板 TTPT-2',status:'停用',used:2},{id:'TTTL-1',type:'物流',name:'美国站海外仓',note:'US 本地仓发货 · 2–4 日达',status:'启用',used:12},{id:'TTTL-2',type:'物流',name:'跨境直发（华南仓）',note:'4–8 日达 · 支持英国 / 马来西亚',status:'启用',used:15},{id:'TTPT-1',type:'定价',name:'默认定价模板',note:'成本 + 运费 + 15% 毛利',status:'启用',used:16},{id:'TTPT-2',type:'定价',name:'轻小件定价模板',note:'成本 + 运费 + 22% 毛利',status:'启用',used:6}],
  orders,videos,lives,assets,creators,invites,samples,plans,cSettles,activities,promos,coupons,campaigns,returns,settles,recon
 }
}
const tiktokDb=pkLoad(TT_STORE,ttDefaults(),(db,hasRaw)=>{
 if(!hasRaw)return
 // 旧缓存兼容：缺数组的补齐、计数序号抬高，避免新建撞号
 const d=ttDefaults()
 ;['products','drafts','tasks','templates','orders','videos','lives','assets','creators','invites','samples','plans','cSettles','activities','promos','coupons','campaigns','returns','settles','recon'].forEach(k=>{if(!Array.isArray(db[k]))db[k]=d[k]})
 db.disabled=Array.isArray(db.disabled)?db.disabled:[4]
 db.seq={...d.seq,...(db.seq||{})}
})
function ttSave(){pkSave(TT_STORE,tiktokDb)}
const ttShop=i=>ttShopSeed[i]||ttShopSeed[0]
const ttShops=()=>ttShopSeed.filter(s=>!(tiktokDb.disabled||[]).includes(s.i))
const ttScoped=()=>{const set=pkScopeSet(ttShops());return ttShopSeed.filter(s=>set.has(s.i))}
const ttInScope=i=>pkScopeSet(ttShops()).has(i)
const ttMoney=v=>pkMoney(v,TT_CUR)
const ttScope=()=>pkScopeSet(ttShops())
// 经营看板派生：订单 / 广告同源聚合（悬停提示与表格同源）
function ttBoard(){
 const sc=ttScope(),os=tiktokDb.orders.filter(o=>sc.has(o.shop))
 const valid=os.filter(o=>o.status!=='已取消')
 const gmv=pkSum(valid,o=>o.amount),cnt=valid.length
 const contentGmv=pkSum(valid.filter(o=>o.channel==='短视频'||o.channel==='直播'),o=>o.amount)
 const ads=tiktokDb.campaigns.filter(c=>sc.has(c.shop))
 const spend=pkSum(ads,c=>c.spend7),adGmv=pkSum(ads,c=>c.gmv7)
 const refund=pkSum(os.filter(o=>o.status==='已退款'),o=>o.amount)
 const activeCreators=tiktokDb.creators.filter(c=>c.status==='合作中').length
 return {gmv,cnt,contentGmv,contentShare:gmv?contentGmv/gmv:0,spend,adGmv,roas:spend?adGmv/spend:0,refundRate:gmv?refund/gmv:0,activeCreators}
}
const ttDays7=pkDays(7)