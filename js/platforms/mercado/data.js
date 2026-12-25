// 美客多 Mercado Libre 平台本地演示数据（虚构样本，基准日 2026-12-16；金额折算 MXN MX$；店铺级授权）
// 经营模式：多店运营型 —— 独有运营抓手是「卖家信誉（Reputation）」与「买家问答（Q&A）」；物流走 Mercado Envíos。
const ML_STORE='tengo.mercado.v1'
const ML_CUR='MXN'
const mlShopSeed=[
 {i:0,name:'蓝鲸跨境·美客多墨西哥店',short:'蓝鲸墨西哥',owner:'蓝鲸跨境',market:'墨西哥',code:'MX',shopId:'ML8801',auth:'已连接',rep:{level:'绿色',score:4.8,claims:.012,late:.018,cancel:.006}},
 {i:1,name:'木棉优选·美客多巴西店',short:'木棉巴西',owner:'木棉贸易',market:'巴西',code:'BR',shopId:'ML8802',auth:'已连接',rep:{level:'绿色',score:4.6,claims:.021,late:.031,cancel:.011}},
 {i:2,name:'蓝鲸跨境·美客多智利店',short:'蓝鲸智利',owner:'蓝鲸跨境',market:'智利',code:'CL',shopId:'ML8803',auth:'已连接',rep:{level:'黄色',score:4.2,claims:.048,late:.062,cancel:.024}},
 {i:3,name:'木棉优选·美客多墨西哥店',short:'木棉墨西哥',owner:'木棉贸易',market:'墨西哥',code:'MX',shopId:'ML8804',auth:'已连接',rep:{level:'绿色',score:4.7,claims:.016,late:.024,cancel:.009}},
 {i:4,name:'云凌商贸·美客多墨西哥店',short:'云凌墨西哥',owner:'云凌商贸',market:'墨西哥',code:'MX',shopId:'ML8805',auth:'待授权',rep:{level:'—',score:0,claims:0,late:0,cancel:0}}
]
const mlPool=[
 ['磁吸无线充电宝 10000mAh','电子'],['无线降噪耳机 Pro','电子'],['便携榨汁杯 400ml','家居'],['可折叠收纳箱 60L','家居'],
 ['LED 化妆镜带灯','美妆'],['防晒冰袖两件装','运动'],['串珠手链','配饰'],['不锈钢厨房置物架','家居'],
 ['智能温湿度计','家居'],['迷你温湿度计 桌面款','家居'],['桌面 USB 小风扇','家居'],['宠物梳毛刷','宠物']
]
const mlDefaults=()=>{
 const products=mlPool.map(([name,cat],i)=>({id:'MLP-'+String(i+1).padStart(3,'0'),shop:i%4,sku:'ML-'+String(5100+i),name,cat,price:Math.round((199+pkRand(i+3)*900)*10)/10,stock:Math.round(20+pkRand(i+7)*360),status:i%9===8?'审核中':i%11===10?'下架':'在售',quality:['优质','良好','良好','一般'][i%4],created:pkDay(-(i%18+2))}))
 const orders=Array.from({length:60},(_,i)=>{const p=products[i%products.length],qty=1+(i%3);return {id:'MLO-'+String(50101+i),shop:i%4,logisticType:['custom','fulfillment','cross_docking','drop_off'][i%4],buyer:['Carlos M.','Ana P.','João S.','Lucía R.','María G.','Pedro L.'][i%6],product:p.name,productId:p.id,qty,amount:Math.round(p.price*qty*100)/100,status:i<6?'待发货':i<24?'已发货':i%10===9?'已退款':'已完成',ship:['自发货','Full','Mercado Envíos · 揽收','Mercado Envíos · 网点'][i%4],date:pkDay(-(i%14)),tracking:i<24?'—':'ML'+String(930000+i*11)}})
 const drafts=Array.from({length:12},(_,i)=>{const p=products[(i*3)%products.length];return {id:'MLD-'+String(1+i),shop:i%4,name:p.name,cat:p.cat,price:p.price,stock:Math.round(20+pkRand(i+11)*200),status:['编辑中','待发布','发布失败','发布中','已发布','待发布'][i%6],failReason:i%6===2?'商品类目属性「品牌」未填写':'',taskId:null,source:'公共采集',updatedAt:pkDay(-(i%6))}})
 const tasks=Array.from({length:9},(_,i)=>({id:'MLT-'+String(1+i),shop:i%4,name:products[(i*2)%products.length].name,draftId:'MLD-'+(i+1),status:['成功','处理中','失败','待核实','成功','成功','失败','成功','成功'][i],submittedBy:i%2?'Nina Wu':'Miles Chen',submittedAt:pkDay(-(i%8)),failReason:i===2?'品牌未在平台品牌库登记':i===6?'必填属性「型号」缺失':'',errorCode:i===2||i===6?'ML-4001':''}))
 const templates=[{id:'MLTL-1',type:'商品',name:'美客多跨境默认商品模板',note:'引用 物流模板 MLTL-L1 + 定价模板 MLTL-P1',status:'启用',used:15},{id:'MLTL-2',type:'商品',name:'墨西哥站轻小件模板',note:'引用 物流模板 MLTL-L1 + 定价模板 MLTL-P2',status:'启用',used:6},{id:'MLTL-L1',type:'物流',name:'Mercado Envíos 跨境直发',note:'华南仓直发 · 8–15 日达',status:'启用',used:14},{id:'MLTL-L2',type:'物流',name:'Full 仓入仓',note:'备货入平台仓 · 2–4 日达',status:'停用',used:3},{id:'MLTL-P1',type:'定价',name:'美客多默认定价模板',note:'售价 = 成本 × 1.9 + 跨境运费 + 15% 毛利',status:'启用',used:13},{id:'MLTL-P2',type:'定价',name:'轻小件定价模板',note:'售价 = 成本 × 2.2 + 运费',status:'启用',used:5}]
 const activities=Array.from({length:5},(_,i)=>({id:'MLACT-'+String(1+i).padStart(2,'0'),name:['Hot Sale 预热','Buen Fin 黑五','圣诞礼遇','新年促销','冬季清仓'][i],from:pkDay(-2+i),to:pkDay(5+i*2),discount:i*5+10,status:i===0?'已报名':i>2?'已结束':'可报名',note:'活动价不得低于成本 + 最低毛利 10%'}))
 const promos=Array.from({length:5},(_,i)=>({id:'MLPR-'+String(1+i).padStart(3,'0'),shop:i%4,name:['周末折扣','满减活动','新客优惠','直播间同款价','清仓特惠'][i],type:i%2?'满减':'折扣',discount:10+i*5,sku:3+i*2,from:pkDay(-2),to:pkDay(3+i),status:i===4?'已结束':'进行中'}))
 const coupons=Array.from({length:5},(_,i)=>({id:'MLCN-'+String(1+i).padStart(3,'0'),shop:i%4,name:['新客券','满 $300 减 $40','复购券','节日礼券','关注店铺券'][i],rule:['无门槛 $30','满 $300 减 $40','满 $500 减 $60','满 $400 减 $50','无门槛 $20'][i],claimed:Math.round(50+pkRand(i+13)*700),used:Math.round(8+pkRand(i+17)*150),from:pkDay(-5),to:pkDay(6+i),status:i===4?'已停用':'进行中'}))
 const campaigns=Array.from({length:7},(_,i)=>{const daily=Array.from({length:7},(_,d)=>Math.round(80+pkRand(i*7+d+19)*420));const spend=daily.reduce((a,b)=>a+b,0);return {id:'MLAD-'+String(1+i).padStart(3,'0'),shop:i%4,name:['商品广告 · 充电配件','品牌广告 · 店铺曝光','商品广告 · 家居收纳','商品广告 · 厨房好物','品牌广告 · 大促冲刺','商品广告 · 新品冷启动','商品广告 · 清仓引流'][i],type:i%3===1?'品牌广告':'商品广告',status:i<4?'运行中':i===4?'已暂停':'已结束',budget:Math.round(200+i*80),spend7:spend,gmv7:Math.round(spend*(1.6+pkRand(i+23)*2.2)),daily,roas:0}}).map(c=>({...c,roas:Math.round(c.gmv7/c.spend7*10)/10}))
 const questions=Array.from({length:10},(_,i)=>{const p=products[i%products.length];return {id:'MLQ-'+String(1+i).padStart(3,'0'),shop:p.shop,product:p.name,buyer:['Carlos M.','Ana P.','João S.','Lucía R.'][i%4],text:['这款支持快充吗？','有现货吗？多久能到？','可以开发票吗？','颜色和图片一致吗？','保修多久？'][i%5],answer:i%3===0?'':'您好，这款支持快充，下单后 24 小时内发货。',status:i%3===0?'未回答':'已回答',date:pkDay(-(i%6))}})
 const reviews=Array.from({length:10},(_,i)=>{const p=products[i%products.length];return {id:'MLR-'+String(1+i).padStart(3,'0'),shop:p.shop,product:p.name,buyer:['Carlos M.','Ana P.','João S.','Lucía R.'][i%4],rating:5-(i%3),text:['质量不错，物流很快','和描述一致，满意','包装完好，性价比高','物流稍慢但商品没问题'][i%4],reply:i%2===0?'感谢您的支持，欢迎再次选购！':'',status:i%2===0?'已回复':'未回复',date:pkDay(-(i%7))}})
 const chats=Array.from({length:5},(_,i)=>{const sh=i%4;return {id:'MLC-'+String(1+i),shop:sh,buyer:['Carlos M.','Ana P.','João S.','Lucía R.','María G.'][i],topic:['发货时间咨询','尺码 / 规格咨询','退换货咨询','发票咨询','批量采购咨询'][i%5],status:i%2===0?'已回复':'待回复',msgs:[['买家','你好，请问什么时候发货？'],...(i%2===0?[['卖家','您好，下单后 24 小时内发出。']]:[])],date:pkDay(-(i%4))}})
 const returns=Array.from({length:5},(_,i)=>{const o=orders.filter(x=>x.status==='已完成')[i];return {id:'MLRE-'+String(1+i).padStart(3,'0'),orderId:o.id,shop:o.shop,product:o.product,reason:['质量问题','尺寸不符','不喜欢','发错货','运输破损'][i],amount:o.amount,status:i<2?'待处理':i<4?'已同意':'已拒绝',date:pkDay(-(i%5))}})
 const settles=Array.from({length:10},(_,i)=>({id:'MLSET-'+String(1601+i),shop:i%4,period:pkDay(-(i%14+1)),gross:Math.round((2500+pkRand(i+29)*22000)*100)/100,status:i<3?'待结算':i<6?'已结算':'已打款'})).map((x,i)=>({...x,fee:Math.round(x.gross*0.11*100)/100,net:Math.round(x.gross*0.89*100)/100}))
 const recon=Array.from({length:8},(_,i)=>({id:'MLRC-'+String(1001+i),shop:i%4,type:['订单结算','平台佣金','运费','订单结算','退款扣回','平台佣金','运费','订单结算'][i],expect:Math.round((200+pkRand(i+37)*4200)*100)/100,status:i<5?'已核销':'待核销',date:pkDay(-(i%10))})).map((x,i)=>({...x,actual:Math.round((x.expect+(i%3===1?0:(pkRand(i+39)>0.5?1:-1)*Math.round(pkRand(i+41)*120)))*100)/100}))
 return {
  disabled:[4],seq:{draft:1010,task:1100,prod:1020,order:50200,settle:1610,recon:1010,promo:100,coupon:100,ad:100,return:100},
  products,orders,drafts,tasks,templates,activities,promos,coupons,campaigns,questions,reviews,chats,returns,settles,recon
 }
}
const mercadoDb=pkLoad(ML_STORE,mlDefaults(),(db,hasRaw)=>{
 if(!hasRaw)return
 const d=mlDefaults()
 ;['products','orders','drafts','tasks','templates','activities','promos','coupons','campaigns','questions','reviews','chats','returns','settles','recon'].forEach(k=>{if(!Array.isArray(db[k]))db[k]=d[k]})
 // 旧缓存仅补充已知样本的配送方式，未知外部订单保持待核实。
 db.orders.forEach(o=>{
  const seed=d.orders.find(s=>s.id===o.id&&s.shop===o.shop)
  if(seed&&!o.logisticType){o.logisticType=seed.logisticType;o.ship=seed.ship}
 })
 db.disabled=Array.isArray(db.disabled)?db.disabled:[4]
 db.seq={...d.seq,...(db.seq||{})}
})
function mlSave(){pkSave(ML_STORE,mercadoDb)}
const mlShop=i=>mlShopSeed[i]||mlShopSeed[0]
const mlShops=()=>mlShopSeed.filter(s=>!(mercadoDb.disabled||[]).includes(s.i))
const mlScoped=()=>{const set=pkScopeSet(mlShops());return mlShopSeed.filter(s=>set.has(s.i))}
const mlInScope=i=>pkScopeSet(mlShops()).has(i)
const mlMoney=v=>pkMoney(v,ML_CUR)
const mlScope=()=>pkScopeSet(mlShops())
// 经营看板派生：订单 / 广告 / 问答 / 结算同源聚合
function mlBoard(){
 const sc=mlScope(),orders=mercadoDb.orders.filter(o=>sc.has(o.shop)&&o.status!=='已取消')
 const ads=mercadoDb.campaigns.filter(c=>sc.has(c.shop))
 const settle=mercadoDb.settles.filter(x=>sc.has(x.shop))
 const shops=mlScoped()
 return {gmv:pkSum(orders,o=>o.amount),cnt:orders.length,spend:pkSum(ads,c=>c.spend7),adGmv:pkSum(ads,c=>c.gmv7),roas:0,
  unanswered:mercadoDb.questions.filter(q=>sc.has(q.shop)&&q.status==='未回答').length,
  green:shops.filter(s=>s.rep.level==='绿色').length,yellow:shops.filter(s=>s.rep.level==='黄色').length,
  settle:pkSum(settle,x=>x.net),pending:pkSum(settle.filter(x=>x.status==='待结算'),x=>x.net)}
}
const mlDays7=pkDays(7)