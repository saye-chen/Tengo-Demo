// TEMU 平台本地演示数据（虚构样本，基准日 2026-12-16；金额 CNY ¥；授权模型为店铺级，店铺带经营模式 全托管 / 半托管）
// 经营模式：托管供货型 —— 全托管走「选品提报 → 报价 → 平台核价 → 备货单 → 入库 → 结算」，半托管走「上架商品 → 订单发货」；
// 没有广告投放、联盟营销、内容运营与店铺营销工具，因此菜单里不出现这些模块。
const TM_STORE='tengo.temu.v1'
const tmShopSeed=[
 {i:0,name:'蓝鲸跨境·TEMU 全托管店',short:'蓝鲸全托管',owner:'蓝鲸跨境',market:'美国',code:'US',mode:'全托管',shopId:'TM8801',auth:'已连接'},
 {i:1,name:'蓝鲸跨境·TEMU 半托管店',short:'蓝鲸半托管',owner:'蓝鲸跨境',market:'美国',code:'US',mode:'半托管',shopId:'TM8802',auth:'已连接'},
 {i:2,name:'木棉优选·TEMU 全托管店',short:'木棉全托管',owner:'木棉贸易',market:'英国',code:'UK',mode:'全托管',shopId:'TM8803',auth:'已连接'},
 {i:3,name:'木棉优选·TEMU 半托管店',short:'木棉半托管',owner:'木棉贸易',market:'德国',code:'DE',mode:'半托管',shopId:'TM8804',auth:'已连接'},
 {i:4,name:'云凌商贸·TEMU 全托管店',short:'云凌全托管',owner:'云凌商贸',market:'美国',code:'US',mode:'全托管',shopId:'TM8805',auth:'待授权'}
]
const tmPool=[
 ['便携折叠收纳箱 60L','家居收纳'],['陶瓷马克杯 350ml','家居日用'],['磁吸无线充电宝','3C 数码'],['加厚珊瑚绒毛毯','家纺'],
 ['不锈钢厨房置物架','厨房收纳'],['静音无线鼠标','3C 数码'],['LED 化妆镜带灯','美妆工具'],['防水收纳袋三件套','家居收纳'],
 ['便携榨汁杯 400ml','小家电'],['硅胶厨具十件套','厨房用品'],['桌面 USB 小风扇','小家电'],['宠物梳毛刷','宠物用品']
]
const tmDefaults=()=>{
 const prod=tmPool.map(([name,cat],i)=>({id:'TMP-'+String(i+1).padStart(3,'0'),shop:i%4,sku:'TM-'+String(7100+i),name,cat,price:Math.round((19.9+pkRand(i+3)*80)*10)/10,stock:Math.round(30+pkRand(i+7)*400),status:i%9===8?'审核中':i%11===10?'下架':'在售',created:pkDay(-(i%18+2))}))
 const reports=Array.from({length:18},(_,i)=>{const [name,cat]=tmPool[i%tmPool.length];return {id:'TMS-'+String(i+1).padStart(3,'0'),shop:i%4,name,cat,cost:Math.round((8+pkRand(i+11)*36)*10)/10,suggest:Math.round((19+pkRand(i+13)*79)*10)/10,status:['待提报','已提报','已选中','未选中','已选中','已提报'][i%6],date:pkDay(-(i%12))}})
 const quotes=Array.from({length:14},(_,i)=>{const r=reports[i%reports.length],target=Math.round(r.cost*(0.86+pkRand(i+17)*0.22)*10)/10,quote=r.cost,st=target>=quote?'已通过':target>=quote*0.9?'待调价':'已驳回';return {id:'TMQ-'+String(i+1).padStart(3,'0'),shop:(i%4),name:r.name,skuCount:1+(i%3),quote,target:i<5?0:target,status:i<3?'待核价':i<5?'核价中':st,date:pkDay(-(i%10))}})
 const activities=Array.from({length:5},(_,i)=>({id:'TMACT-'+String(i+1).padStart(2,'0'),name:['黑五爆款专场','冬季家居节','厨房好物周','新年备货季','清仓特卖'][i],from:pkDay(-2+i),to:pkDay(4+i),discount:i*5+5,status:i===0?'已报名':i>2?'已结束':'可报名',note:'平台要求供货价不高于活动目标价，全托管由平台核价后统一让利'}))
 const supplies=Array.from({length:12},(_,i)=>{const p=prod[i%prod.length];return {id:'TMSP-'+String(1001+i),shop:p.shop,name:p.name,sku:p.sku,qty:Math.round(60+pkRand(i+19)*500),wh:['US 美西仓','UK 伦敦仓','DE 法兰克福仓'][p.shop%3],status:['待确认','待发货','运输中','已入库','已入库','已取消'][i%6],date:pkDay(-(i%12)),tracking:i<2?'—':'TM'+String(8100000+i*31)}})
 const stocks=prod.map((p,i)=>({id:'TMST-'+String(i+1).padStart(3,'0'),shop:p.shop,sku:p.sku,name:p.name,available:p.stock,inTransit:Math.round(pkRand(i+23)*120),locked:Math.round(pkRand(i+29)*20),warehouse:['US 美西仓','UK 伦敦仓','DE 法兰克福仓'][p.shop%3]}))
 const warehouses=[
  {id:'WH-US-1',name:'US 美西仓（平台仓）',shop:0,kind:'平台仓',region:'美国',cutoff:'16:00'},
  {id:'WH-US-2',name:'US 洛杉矶商家仓',shop:1,kind:'商家仓',region:'美国',cutoff:'14:00'},
  {id:'WH-UK-1',name:'UK 伦敦仓（平台仓）',shop:2,kind:'平台仓',region:'英国',cutoff:'15:00'},
  {id:'WH-DE-1',name:'DE 法兰克福商家仓',shop:3,kind:'商家仓',region:'德国',cutoff:'13:00'}
 ]
 const orders=Array.from({length:56},(_,i)=>{const p=prod[i%prod.length],qty=1+(i%3);return {id:'TMO-'+String(30101+i),shop:i%4,buyer:['Buyer '+String.fromCharCode(65+i%26),'买家 '+String.fromCharCode(65+(i*3)%26)][i%2],product:p.name,productId:p.id,qty,amount:Math.round(p.price*qty*100)/100,status:i<6?'待发货':i<22?'已发货':i%11===10?'已退款':'已完成',date:pkDay(-(i%14)),tracking:i<22?'—':'TM'+String(920000+i*7)}})
 const returns=Array.from({length:5},(_,i)=>{const o=orders.filter(x=>x.status==='已完成')[i];return {id:'TMRE-'+String(101+i),orderId:o.id,shop:o.shop,product:o.product,reason:['质量问题','尺寸不符','不喜欢','发错货','运输破损'][i],amount:o.amount,status:i<2?'待处理':i<4?'已同意':'已拒绝',date:pkDay(-(i%5))}})
 const settles=Array.from({length:10},(_,i)=>({id:'TMSET-'+String(1601+i),shop:i%4,period:pkDay(-(i%14+1)),gross:Math.round((1500+pkRand(i+31)*14000)*100)/100,status:i<3?'待结算':i<6?'已结算':'已打款'})).map((x,i)=>({...x,fee:Math.round(x.gross*0.06*100)/100,net:Math.round(x.gross*0.94*100)/100}))
 const details=Array.from({length:16},(_,i)=>{const st=settles[i%settles.length],kind=['货款','平台服务费','售后扣款','运费补贴'][i%4];return {id:'TMD-'+String(i+1).padStart(3,'0'),settleId:st.id,shop:st.shop,kind,amount:kind==='货款'?Math.round(st.gross*0.8*100)/100:kind==='平台服务费'?-Math.round(st.fee*100)/100:-Math.round((20+pkRand(i+37)*120)*100)/100,date:st.period}})
 const recon=Array.from({length:8},(_,i)=>({id:'TMRC-'+String(1001+i),shop:i%4,type:['货款结算','平台服务费','售后扣款','备货违约金'][i%4],expect:Math.round((100+pkRand(i+41)*2600)*100)/100,status:i<5?'已核销':'待核销',date:pkDay(-(i%10))})).map((x,i)=>({...x,actual:Math.round((x.expect+(i%3===1?0:(pkRand(i+43)>0.5?1:-1)*Math.round(pkRand(i+47)*60)))*100)/100}))
 const tasks=Array.from({length:9},(_,i)=>({id:'TMT-'+String(1+i),shop:i%4,name:prod[(i*2)%prod.length].name,status:['成功','成功','失败','处理中','成功','待核实','成功','失败','成功'][i],submittedBy:i%2?'Nina Wu':'Miles Chen',submittedAt:pkDay(-(i%8)),failReason:i===2?'属性「适用年龄」缺失':i===7?'半托管商品物流模板未选择':'',errorCode:i===2||i===7?'TM-4001':''}))
 const templates=[{id:'TMTL-1',type:'商品',name:'TEMU 半托管默认商品模板',note:'引用 物流模板 TMTL-L1 + 定价模板 TMTL-P1',status:'启用',used:12},{id:'TMTL-2',type:'商品',name:'TEMU 全托管提报模板',note:'引用 定价模板 TMTL-P2（供货价口径）',status:'启用',used:8},{id:'TMTL-L1',type:'物流',name:'美国海外仓自发货',note:'半托管 · 2–5 日达',status:'启用',used:9},{id:'TMTL-L2',type:'物流',name:'平台仓入库（备货单）',note:'全托管 · 国内集货 → 平台仓',status:'启用',used:6},{id:'TMTL-P1',type:'定价',name:'半托管定价模板',note:'零售价 = 成本 × 1.8 + 运费',status:'启用',used:10},{id:'TMTL-P2',type:'定价',name:'全托管供货价模板',note:'供货价 = 成本 ÷ (1 − 平台扣点 6% − 毛利 12%)',status:'启用',used:8}]
 return {
  disabled:[4],seq:{report:1018,quote:1014,supply:1012,draft:0,prod:1020,task:1100,settle:1610,recon:1010},
  products:prod,reports,quotes,activities,supplies,stocks,warehouses,orders,returns,settles,details,recon,tasks,templates
 }
}
const temuDb=pkLoad(TM_STORE,tmDefaults(),(db,hasRaw)=>{
 if(!hasRaw)return
 const d=tmDefaults()
 ;['products','reports','quotes','activities','supplies','stocks','warehouses','orders','returns','settles','details','recon','tasks','templates'].forEach(k=>{if(!Array.isArray(db[k]))db[k]=d[k]})
 db.disabled=Array.isArray(db.disabled)?db.disabled:[4]
 db.seq={...d.seq,...(db.seq||{})}
})
function tmSave(){pkSave(TM_STORE,temuDb)}
const tmShop=i=>tmShopSeed[i]||tmShopSeed[0]
const tmShops=()=>tmShopSeed.filter(s=>!(temuDb.disabled||[]).includes(s.i))
const tmScoped=()=>{const set=pkScopeSet(tmShops());return tmShopSeed.filter(s=>set.has(s.i))}
const tmInScope=i=>pkScopeSet(tmShops()).has(i)
const tmMoney=v=>pkMoney(v,'CNY')
const tmScope=()=>pkScopeSet(tmShops())
// 经营看板派生：订单 / 核价 / 备货单 / 结算同源聚合
function tmBoard(){
 const sc=tmScope(),orders=temuDb.orders.filter(o=>sc.has(o.shop)&&o.status!=='已取消')
 const quotes=temuDb.quotes.filter(x=>sc.has(x.shop)&&x.status!=='待核价'&&x.status!=='核价中')
 const supplies=temuDb.supplies.filter(x=>sc.has(x.shop)&&x.status!=='已取消')
 const settles=temuDb.settles.filter(x=>sc.has(x.shop))
 const passed=quotes.filter(x=>x.status==='已通过').length
 const stocked=supplies.filter(x=>x.status==='已入库').length
 const prods=temuDb.products.filter(p=>sc.has(p.shop)&&p.status==='在售')
 return {gmv:pkSum(orders,o=>o.amount),cnt:orders.length,passRate:quotes.length?passed/quotes.length:0,stockRate:supplies.length?stocked/supplies.length:0,onSale:prods.length,stock:pkSum(prods,p=>p.stock),settle:pkSum(settles,x=>x.net),pending:pkSum(settles.filter(x=>x.status==='待结算'),x=>x.net)}
}
const tmDays7=pkDays(7)