// SHEIN 平台本地演示数据（虚构样本，基准日 2026-12-16；金额 CNY ¥；店铺级授权，店铺带经营模式 全托管 / 半托管）
// 经营模式：托管供货型 —— 与 TEMU 不同的是核心动作是「供款提报 → 买手选款 → 上新计划 → 备货 → 结算」，不是报价核价。
const SH_STORE='tengo.shein.v1'
const shShopSeed=[
 {i:0,name:'蓝鲸跨境·SHEIN 全托管店',short:'蓝鲸全托管',owner:'蓝鲸跨境',market:'美国',code:'US',mode:'全托管',shopId:'SH8801',auth:'已连接'},
 {i:1,name:'蓝鲸跨境·SHEIN 半托管店',short:'蓝鲸半托管',owner:'蓝鲸跨境',market:'法国',code:'FR',mode:'半托管',shopId:'SH8802',auth:'已连接'},
 {i:2,name:'木棉优选·SHEIN 全托管店',short:'木棉全托管',owner:'木棉贸易',market:'英国',code:'UK',mode:'全托管',shopId:'SH8803',auth:'已连接'},
 {i:3,name:'木棉优选·SHEIN 半托管店',short:'木棉半托管',owner:'木棉贸易',market:'德国',code:'DE',mode:'半托管',shopId:'SH8804',auth:'已连接'},
 {i:4,name:'云凌商贸·SHEIN 全托管店',short:'云凌全托管',owner:'云凌商贸',market:'美国',code:'US',mode:'全托管',shopId:'SH8805',auth:'待授权'}
]
const shPool=[
 ['法式碎花连衣裙','女士服饰'],['泡泡袖衬衫','女士服饰'],['高腰阔腿裤','女士服饰'],['针织开衫','女士服饰'],
 ['链条小方包','箱包配饰'],['珍珠发箍套装','箱包配饰'],['厚底乐福鞋','鞋靴'],['纯棉家居服套装','家居服'],
 ['蕾丝吊带背心','女士服饰'],['工装半身裙','女士服饰'],['防晒冰袖两件装','运动户外'],['串珠手链','箱包配饰']
]
const shDefaults=()=>{
 const styles=shPool.map(([name,cat],i)=>({id:'SHG-'+String(i+1).padStart(3,'0'),shop:i%4,name,cat,cost:Math.round((18+pkRand(i+5)*70)*10)/10,price:Math.round((49+pkRand(i+9)*190)*10)/10,status:['待提报','已提报','买手选中','未选中','买手选中','已提报'][i%6],note:i%6===3?'款式与平台在售款重合度高，未入选':i%6===2||i%6===4?'买手备注：建议补充 2 个颜色再上新':'',date:pkDay(-(i%14))}))
 const launches=Array.from({length:8},(_,i)=>{const st=styles.filter(x=>x.status==='买手选中')[i%4]||styles[2];return {id:'SHUP-'+String(i+1).padStart(3,'0'),shop:i%4,styleId:st.id,name:st.name,week:['12-15 周','12-22 周','12-29 周'][i%3],status:['已上新','待上新','待上新','延迟'][i%4],date:pkDay(-(i%7))}})
 const products=styles.map((st,i)=>({id:'SHP-'+String(i+1).padStart(3,'0'),shop:i%4,sku:'SH-'+String(6100+i),name:st.name,cat:st.cat,price:st.price,stock:Math.round(30+pkRand(i+11)*320),status:i%9===8?'审核中':i%11===10?'下架':'在售',created:pkDay(-(i%16+2))}))
 const supplies=Array.from({length:11},(_,i)=>{const p=products[i%products.length];return {id:'SHSP-'+String(1001+i),shop:p.shop,name:p.name,sku:p.sku,qty:Math.round(80+pkRand(i+13)*420),wh:['US 美东仓','FR 巴黎仓','UK 伦敦仓','DE 法兰克福仓'][p.shop%4],status:['待确认','待发货','运输中','已入库','已入库','已取消'][i%6],date:pkDay(-(i%12)),tracking:i<2?'—':'SH'+String(8100000+i*37)}})
 const stocks=products.map((p,i)=>({id:'SHST-'+String(i+1).padStart(3,'0'),shop:p.shop,sku:p.sku,name:p.name,available:p.stock,inTransit:Math.round(pkRand(i+17)*100),locked:Math.round(pkRand(i+19)*16),warehouse:['US 美东仓','FR 巴黎仓','UK 伦敦仓','DE 法兰克福仓'][p.shop%4]}))
 const warehouses=[
  {id:'WH-US-1',name:'US 美东仓（平台仓）',shop:0,kind:'平台仓',region:'美国',cutoff:'15:00'},
  {id:'WH-FR-1',name:'FR 巴黎商家仓',shop:1,kind:'商家仓',region:'法国',cutoff:'13:00'},
  {id:'WH-UK-1',name:'UK 伦敦仓（平台仓）',shop:2,kind:'平台仓',region:'英国',cutoff:'14:00'},
  {id:'WH-DE-1',name:'DE 法兰克福商家仓',shop:3,kind:'商家仓',region:'德国',cutoff:'12:00'}
 ]
 const activities=Array.from({length:5},(_,i)=>({id:'SHACT-'+String(i+1).padStart(2,'0'),name:['冬季上新节','黑五返场','跨年礼遇','春季预售','清仓特卖'][i],from:pkDay(-2+i),to:pkDay(5+i*2),discount:i*5+10,status:i===0?'已报名':i>2?'已结束':'可报名',note:'报名商品需在活动期完成备货并入库'}))
 const reprices=Array.from({length:7},(_,i)=>{const p=products[i%products.length],oldP=p.price,newP=Math.round(oldP*(0.82+pkRand(i+23)*0.1)*10)/10;return {id:'SHPR-'+String(i+1).padStart(3,'0'),shop:p.shop,sku:p.sku,name:p.name,oldPrice:oldP,newPrice:newP,reason:['平台比价','成本变动','活动让利'][i%3],status:i<3?'待确认':i<6?'已生效':'已拒绝',date:pkDay(-(i%8))}})
 const orders=Array.from({length:52},(_,i)=>{const p=products[i%products.length],qty=1+(i%3);return {id:'SHO-'+String(40101+i),shop:i%4,buyer:['Emma L.','Chloé M.','Sophie B.','Lena K.','买家 '+String.fromCharCode(65+i%26)][i%5],product:p.name,productId:p.id,qty,amount:Math.round(p.price*qty*100)/100,status:i<6?'待发货':i<20?'已发货':i%10===9?'已退款':'已完成',date:pkDay(-(i%14)),tracking:i<20?'—':'SH'+String(920000+i*9)}})
 const returns=Array.from({length:5},(_,i)=>{const o=orders.filter(x=>x.status==='已完成')[i];return {id:'SHRE-'+String(101+i),orderId:o.id,shop:o.shop,product:o.product,reason:['尺码不合适','色差','面料不符预期','多拍','运输破损'][i],amount:o.amount,status:i<2?'待处理':i<4?'已同意':'已拒绝',date:pkDay(-(i%5))}})
 const settles=Array.from({length:10},(_,i)=>({id:'SHSET-'+String(1601+i),shop:i%4,period:pkDay(-(i%14+1)),gross:Math.round((1800+pkRand(i+29)*15000)*100)/100,status:i<3?'待结算':i<6?'已结算':'已打款'})).map((x,i)=>({...x,fee:Math.round(x.gross*0.07*100)/100,net:Math.round(x.gross*0.93*100)/100}))
 const details=Array.from({length:16},(_,i)=>{const st=settles[i%settles.length],kind=['货款','平台服务费','售后扣款','上新激励'][i%4];return {id:'SHD-'+String(i+1).padStart(3,'0'),settleId:st.id,shop:st.shop,kind,amount:kind==='货款'?Math.round(st.gross*0.8*100)/100:kind==='平台服务费'?-Math.round(st.fee*100)/100:kind==='上新激励'?Math.round((50+pkRand(i+31)*200)*100)/100:-Math.round((20+pkRand(i+33)*140)*100)/100,date:st.period}})
 const recon=Array.from({length:8},(_,i)=>({id:'SHRC-'+String(1001+i),shop:i%4,type:['货款结算','平台服务费','售后扣款','上新激励'][i%4],expect:Math.round((120+pkRand(i+37)*2800)*100)/100,status:i<5?'已核销':'待核销',date:pkDay(-(i%10))})).map((x,i)=>({...x,actual:Math.round((x.expect+(i%3===1?0:(pkRand(i+39)>0.5?1:-1)*Math.round(pkRand(i+41)*70)))*100)/100}))
 const tasks=Array.from({length:8},(_,i)=>({id:'SHT-'+String(1+i),shop:i%4,name:products[(i*2)%products.length].name,status:['成功','成功','失败','处理中','成功','待核实','成功','失败'][i],submittedBy:i%2?'Nina Wu':'Miles Chen',submittedAt:pkDay(-(i%8)),failReason:i===2?'主图不足 5 张，平台要求至少 5 张':i===7?'尺码表未关联':'',errorCode:i===2||i===7?'SH-4002':''}))
 const templates=[{id:'SHTL-1',type:'商品',name:'SHEIN 全托管供款模板',note:'引用 定价模板 SHTL-P1（供款价口径）',status:'启用',used:10},{id:'SHTL-2',type:'商品',name:'SHEIN 半托管上架模板',note:'引用 物流模板 SHTL-L1 + 定价模板 SHTL-P2',status:'启用',used:7},{id:'SHTL-L1',type:'物流',name:'欧洲海外仓自发货',note:'半托管 · 3–6 日达',status:'启用',used:8},{id:'SHTL-L2',type:'物流',name:'平台仓集货入库',note:'全托管 · 国内集货 → 平台仓',status:'启用',used:6},{id:'SHTL-P1',type:'定价',name:'全托管供款价模板',note:'供款价 = 成本 ÷ (1 − 平台扣点 7% − 毛利 15%)',status:'启用',used:9},{id:'SHTL-P2',type:'定价',name:'半托管定价模板',note:'零售价 = 成本 × 2.1 + 运费',status:'启用',used:5}]
 return {
  disabled:[4],seq:{style:1010,launch:1010,supply:1010,prod:1030,task:1100,settle:1610,recon:1010,act:100,reprice:1000},
  styles,launches,products,supplies,stocks,warehouses,activities,reprices,orders,returns,settles,details,recon,tasks,templates
 }
}
const sheinDb=pkLoad(SH_STORE,shDefaults(),(db,hasRaw)=>{
 if(!hasRaw)return
 const d=shDefaults()
 ;['styles','launches','products','supplies','stocks','warehouses','activities','reprices','orders','returns','settles','details','recon','tasks','templates'].forEach(k=>{if(!Array.isArray(db[k]))db[k]=d[k]})
 db.disabled=Array.isArray(db.disabled)?db.disabled:[4]
 db.seq={...d.seq,...(db.seq||{})}
})
function shSave(){pkSave(SH_STORE,sheinDb)}
const shShop=i=>shShopSeed[i]||shShopSeed[0]
const shShops=()=>shShopSeed.filter(s=>!(sheinDb.disabled||[]).includes(s.i))
const shScoped=()=>{const set=pkScopeSet(shShops());return shShopSeed.filter(s=>set.has(s.i))}
const shInScope=i=>pkScopeSet(shShops()).has(i)
const shMoney=v=>pkMoney(v,'CNY')
const shScope=()=>pkScopeSet(shShops())
// 经营看板派生：订单 / 选款 / 上新 / 结算同源聚合
function shBoard(){
 const sc=shScope(),orders=sheinDb.orders.filter(o=>sc.has(o.shop)&&o.status!=='已取消')
 const decided=sheinDb.styles.filter(x=>sc.has(x.shop)&&(x.status==='买手选中'||x.status==='未选中'))
 const launches=sheinDb.launches.filter(x=>sc.has(x.shop))
 const settles=sheinDb.settles.filter(x=>sc.has(x.shop))
 const picked=decided.filter(x=>x.status==='买手选中').length
 const launched=launches.filter(x=>x.status==='已上新').length
 return {gmv:pkSum(orders,o=>o.amount),cnt:orders.length,pickRate:decided.length?picked/decided.length:0,launchRate:launches.length?launched/launches.length:0,onSale:sheinDb.products.filter(p=>sc.has(p.shop)&&p.status==='在售').length,settle:pkSum(settles,x=>x.net),pending:pkSum(settles.filter(x=>x.status==='待结算'),x=>x.net)}
}
const shDays7=pkDays(7)