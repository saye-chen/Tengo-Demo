// TikTok Shop 平台本地演示数据（虚构样本，基准日 2026-12-16；金额统一折算 USD 展示；授权模型为店铺级）
// 经营模式：内容电商 —— 短视频 / 直播 / 达人联盟是一级前台模块，订单与财务围绕内容成交展开。
const TT_STORE='tengo.tiktok.v1'
const TT_CUR='USD'
const TT_MIN_MARGIN=0.10 // 活动价保护：到手价不得低于 成本 ÷ (1 − 10%)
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
const ttBrands=['Baseus','Anker','Ugreen','无品牌','Midea','Naturehike']
const ttBuyers=['Emily R.','Jack M.','Aisha K.','Liam O.','宋小雨','Nora T.','陈一鸣','Mila P.','周舟','Ethan W.']
const ttCreatorsPool=[['Mia_House','家居好物',82.4],['TechDad','3C 开箱',136.2],['Lily_Fit','运动穿搭',54.8],['小鹿严选','日用百货',210.5],['Coco_Beauty','美妆护肤',98.1],['GadgetGuy','数码测评',61.3],['Amy_Home','厨房神器',45.7],['PetPal','宠物日常',73.9]]
const ttCarriers=[['TTS-DEMO','TikTok 平台物流'],['USPS-DEMO','USPS（美国）'],['YODEL-DEMO','Yodel（英国）'],['JNT-DEMO','J&T Express（马来）']]
const ttMoney=v=>pkMoney(v,TT_CUR)
const ttDefaults=()=>{
 const P=ttProductPool
 const prod=P.map(([name,cat],i)=>{
  const price=Math.round((12.9+pkRand(i+3)*80)*10)/10
  const cost=Math.round(price*(0.30+pkRand(i+13)*0.16)*100)/100
  return {id:'TTP-'+String(i+1).padStart(3,'0'),shop:i%4,name,cat,sku:'TT-'+String(8100+i),price,cost,brand:ttBrands[i%ttBrands.length],
   stock:i===2?12:i===7?8:Math.round(20+pkRand(i+9)*380),status:i%11===9?'审核中':i%13===12?'下架':'在售',
   rating:Math.round((4.2+pkRand(i+21)*0.7)*10)/10,created:pkDay(-(i%20+3)),updatedAt:pkDay(-(i%9)),
   auditNote:i%11===9?'主图尺寸不足 600×600，待补充后复审':''}
 })
 const orders=Array.from({length:64},(_,i)=>{
  const p=prod[i%prod.length],qty=1+(i%3),ch=['短视频','直播','商城','搜索'][i%4]
  const ost=i%9===8?'已取消':i%7===6?'已退款':i<8?'待发货':i<30?'已发货':'已完成'
  return {id:'TTO-'+String(20101+i),shop:i%4,shippingType:i%2?'SELLER':'TIKTOK',buyer:ttBuyers[i%ttBuyers.length],product:p.name,productId:p.id,qty,amount:Math.round(p.price*qty*100)/100,status:ost,channel:ch,date:pkDay(-(i%14)),tracking:['待发货','已取消'].includes(ost)?'—':(ost==='已发货'&&i%7===1?'—':'TT'+String(900000+i*13)),remark:''}
 })
 const videos=Array.from({length:20},(_,i)=>{
  const p=prod[i%prod.length],st=i>=18?'草稿':i%9===6?'发布失败':i%8===7?'审核中':'已发布'
  return {id:'TTV-'+String(301+i),shop:i%4,title:['开箱实测','3 个隐藏用法','使用 7 天后的真实感受','平价好物分享','厨房里的效率神器','直播间同款'][i%6]+'｜'+p.name,productId:p.id,product:p.name,status:st,
   plays:st==='草稿'?0:Math.round(1200+pkRand(i+31)*48000),likes:st==='草稿'?0:Math.round(60+pkRand(i+41)*3200),comments:st==='草稿'?0:Math.round(6+pkRand(i+45)*240),shares:st==='草稿'?0:Math.round(3+pkRand(i+47)*380),
   gmv:st==='草稿'?0:Math.round((80+pkRand(i+51)*4200)*100)/100,orders:st==='草稿'?0:Math.round(2+pkRand(i+61)*90),date:pkDay(-(i%10)),updatedAt:pkDay(-(i%7)),assetId:'TTA-'+String(501+i%10),
   failReason:st==='发布失败'?'视频时长 62s 超出 60s 限制，需剪辑后重发':''}
 })
 const vcomments=Array.from({length:14},(_,i)=>{
  const v=videos[(i*2)%18]
  return {id:'TTCM-'+String(361+i),videoId:v.id,video:v.title,shop:v.shop,user:ttBuyers[(i+3)%ttBuyers.length],text:['这个链接在哪买？','充电宝能上飞机吗？','已下单，期待收货','颜色和视频里一样吗？','求个优惠券链接','用了三天，确实好用','第二次回购了','耳机降噪效果怎么样？'][i%8],liked:Math.round(pkRand(i+51)*180),date:pkDay(-(i%6)),
   reply:i%3===0?'':['已置顶商品链接，点击左下角购物袋即可下单～','可以带上飞机的，额定能量 37Wh。','感谢支持，陆续发货中。','实物与视频一致，支持七天无理由。'][i%4],replyAt:i%3===0?'':pkDay(-(i%3)),status:i%3===0?'待回复':'已回复'}
 })
 const lives=Array.from({length:8},(_,i)=>({id:'TTL-'+String(401+i),shop:i%4,title:['新品首发专场','家居好物专场','周末闪购','美妆清仓专场'][i%4]+' #'+(i+1),start:pkDay(-(i<2?0:i%6))+' '+(['10:00','14:00','19:30','21:00'][i%4]),status:i===0?'直播中':i<3?'预告':'已结束',viewers:Math.round(800+pkRand(i+71)*26000),peak:Math.round(180+pkRand(i+75)*5200),likes:Math.round(2400+pkRand(i+77)*18000),gmv:Math.round((200+pkRand(i+81)*8600)*100)/100,orders:Math.round(5+pkRand(i+91)*160),goods:3+(i%4),issue:i===5?'直播回放数据延迟，商品成交待补同步':''}))
 const schedules=Array.from({length:10},(_,i)=>{
  const p=prod[(i*3)%prod.length],type=i%3===0?'直播':'短视频'
  return {id:'TTSC-'+String(431+i),shop:i%4,type,title:(type==='直播'?'专场直播':'种草短视频')+' · '+p.name.slice(0,8),date:pkDay(i-3),time:['10:00','14:00','19:30','21:00'][i%4],product:p.name,productId:p.id,status:i<3?'已发布':i%7===6?'已取消':'已排期'}
 })
 const assets=Array.from({length:10},(_,i)=>({id:'TTA-'+String(501+i),shop:i%4,name:['主图','细节图','场景图','开箱视频','直播切片','口播素材'][i%6]+'_'+String(i+1).padStart(2,'0')+(i%3===0?'.mp4':'.jpg'),kind:i%3===0?'视频':'图片',size:(i%3===0?'18.4 MB':(0.6+i*0.3).toFixed(1)+' MB'),by:i%2?'Nina Wu':'Miles Chen',date:pkDay(-(i%8)),usedBy:i%3===0?['短视频 TTV-'+String(301+i),'广告素材 TTAM-'+String(1701+i%12)]:i%3===1?['短视频 TTV-'+String(301+(i+1)%18),'商品 TTP-'+String(1+i)]:[]}))
 const creators=ttCreatorsPool.map(([name,cat,fans],i)=>({id:'TTC-'+String(601+i),name,handle:'@'+name.toLowerCase().replace(/[^a-z]/g,'')+String(10+i),cat,fans:fans+'万',commission:8+(i%5)*2,status:i<3?'合作中':i%4===3?'已邀约':'可邀约',lastGmv:Math.round((0.6+pkRand(i+101)*9.2)*10)/10,orders:Math.round(12+pkRand(i+105)*240),tier:i<2?'头部':'腰部'}))
 const invites=Array.from({length:9},(_,i)=>{const c=creators[i%creators.length],p=prod[(i*2)%prod.length];return {id:'TTI-'+String(701+i),creatorId:c.id,creator:c.name,product:p.name,productId:p.id,shop:i%4,rate:c.commission,status:['待回复','已接受','已接受','已拒绝','已取消'][i%5],sample:['待寄出','已寄出','已签收','—','—'][i%5],date:pkDay(-(i%7)),note:''}})
 const samples=Array.from({length:7},(_,i)=>{const inv=invites[i%invites.length];return {id:'TTS-'+String(801+i),creator:inv.creator,product:inv.product,shop:inv.shop,carrier:i<2?'':(i%2?'SF-DEMO':'YODEL-DEMO'),tracking:i<2?'':(i%2?'SF'+String(7100000+i*97):'YD'+String(520000+i*31)),status:i<2?'待寄出':i<4?'已寄出':i===6?'异常':'已签收',date:pkDay(-(i%5)),note:i===6?'达人称未收到样品，承运商显示签收人非本人':''}})
 const plans=Array.from({length:4},(_,i)=>({id:'TTCP-'+String(901+i),shop:i%4,name:['新品带货计划','达人橱窗通用计划','家居类目加佣计划','大促冲刺计划'][i],type:i<2?'通用':'商品',rate:10+i*3,scope:i<2?'全部商品':'指定商品',goods:i<2?'全店':'6 款',from:pkDay(-12),to:pkDay(14),status:i===3?'已结束':'进行中',creators:12+i*8}))
 const cSettles=Array.from({length:8},(_,i)=>{const c=creators[i%creators.length],inv=invites[i%invites.length],gmv=Math.round((600+pkRand(i+111)*5200)*100)/100;return {id:'TTCS-'+String(1001+i),creator:c.name,shop:i%4,gmv,rate:c.commission,amount:Math.round(gmv*c.commission)/100,status:i<3?'待结算':i===7?'异常':'已结算',date:pkDay(-(i%12)),orderId:'TTO-'+String(20101+(i*7)%64),note:i===7?'归因 GMV 与订单明细不一致，待平台对账复核':''}})
 const activities=Array.from({length:6},(_,i)=>({id:'TTACT-'+String(1101+i),name:['黑五延长场','圣诞礼遇季','新年焕新周','超级品牌日','周末闪购日','冬季保暖专场'][i],from:pkDay(-3+i),to:pkDay(5+i*2),discount:10+i*3,status:['已报名','可报名','报名失败','待核实','已结束','已报名'][i],note:'活动商品到手价不得低于成本价 + 最低毛利 10%',failReason:i===2?'活动商品「便携榨汁杯 400ml」活动价低于成本底线':i===3?'报名已提交，平台审核超时，待重新查询结果':'',products:i===0?'6 款':i===5?'3 款':'—',joined:Math.round(2+pkRand(i+115)*14)}))
 const promos=Array.from({length:6},(_,i)=>({id:'TTPR-'+String(1201+i),shop:i%4,name:['限时秒杀','满减折扣','直播间专享价','新客立减','清仓特惠','周末闪购'][i],type:i%2?'限时秒杀':'折扣',discount:10+i*5,sku:i===4?0:3+i*2,sold:Math.round(pkRand(i+117)*260),from:pkDay(-2),to:pkDay(3+i),status:['进行中','进行中','进行中','草稿','已结束','进行中'][i]}))
 const coupons=Array.from({length:7},(_,i)=>({id:'TTCN-'+String(1301+i),shop:i%4,name:['新客券','满 $30 减 $5','直播间专属券','复购券','节日礼券','店铺关注券','黑五加码券'][i],rule:['无门槛 $3','满 $30 减 $5','满 $20 减 $4','满 $50 减 $8','满 $40 减 $6','无门槛 $2','满 $60 减 $12'][i],
  minSpend:[0,30,20,50,40,0,60][i],amount:[3,5,4,8,6,2,12][i],total:[500,800,300,400,600,1000,350][i],perUser:1,claimed:Math.round(60+pkRand(i+121)*900),used:Math.round(10+pkRand(i+131)*200),from:pkDay(-5),to:pkDay(6+i),status:i===5?'已停用':i===6?'已结束':'进行中'}))
 const campaigns=Array.from({length:8},(_,i)=>{const daily=Array.from({length:7},(_,d)=>Math.round(12+pkRand(i*7+d+141)*68));const spend=daily.reduce((a,b)=>a+b,0);const im=Math.round(spend*160),cl=Math.round(im*(0.011+pkRand(i+153)*0.018));return {id:'TTAD-'+String(1401+i),shop:i%4,name:['短视频起量','直播间引流','商品卡搜索','达人视频加热','大促冲刺','新品冷启动','爆款放量','清仓引流'][i]+' '+(i+1),type:['短视频推广','直播推广','商品广告'][i%3],status:i<5?'运行中':i===5?'已暂停':'已结束',budget:Math.round((40+i*20)),totalBudget:Math.round((40+i*20)*10),spend7:spend,gmv7:Math.round(spend*(1.8+pkRand(i+151)*2.6)),daily,roas:0,impressions:im,clicks:cl}}).map(c=>({...c,roas:Math.round(c.gmv7/c.spend7*10)/10}))
 const adGroups=campaigns.flatMap((c,ci)=>[0,1].map(k=>{
  const g=ci*2+k,spend=Math.round(c.spend7*(k?0.45:0.55)*100)/100,im=Math.round(spend*160)
  return {id:'TTAG-'+String(1501+g),cid:c.id,cname:c.name,shop:c.shop,name:c.name+' · '+(k?'再营销受众':'相似达人受众'),audience:k?'再营销 · 7 天互动用户':'相似达人 · 家居 / 3C 兴趣',placement:k?'TikTok 推荐流':'TikTok 推荐流 + 搜索',bid:Math.round((0.8+pkRand(g+7)*1.8)*100)/100,budget:Math.round(c.budget*(k?0.4:0.6)),status:c.status==='运行中'&&k===1&&ci%4===0?'已暂停':c.status,spend7:spend,gmv7:Math.round(spend*(c.roas||2)*(k?1.15:0.88)*100)/100,impressions:im,clicks:Math.round(im*(0.011+pkRand(g+157)*0.02))}
 }))
 const adMaterials=Array.from({length:12},(_,i)=>{
  const g=adGroups[i%adGroups.length],a=assets[i%assets.length],audit=i%6===4?'审核中':i%7===6?'审核拒绝':'审核通过'
  return {id:'TTAM-'+String(1701+i),gid:g.id,cid:g.cid,shop:g.shop,name:a.name.replace(/\.\w+$/,'')+' · 投放版 '+String(i+1),assetId:a.id,kind:a.kind,audit,rejectReason:audit==='审核拒绝'?'画面出现未授权的品牌字幕，需替换素材':'',spend7:Math.round(g.spend7*(0.4+i%4*0.15)*100)/100,gmv7:Math.round(g.gmv7*(0.4+i%4*0.15)*100)/100,plays:Math.round(g.impressions*(0.7+i%3*0.1)),clicks:Math.round(g.clicks*0.5)}
 })
 const adRules=Array.from({length:5},(_,i)=>({id:'TTAR-'+String(1801+i),name:['ROAS 过低暂停','花费超标降预算','点击率过低提醒','零成交计划暂停','大促提预算'][i],metric:['ROAS','7 天花费','CTR','成交金额','ROAS'][i],op:['<','>','<','=','>'][i],threshold:[1.5,300,0.01,0,4][i],days:3,action:['暂停计划','降预算 20%','仅提醒','暂停计划','提预算 20%'][i],status:i<3||i===4?'启用':'停用',lastRun:pkDay(-1),hits:Math.round(pkRand(i+161)*9)}))
 const adLogs=Array.from({length:8},(_,i)=>{const c=campaigns[i%8];return {id:'TTAL-'+String(1901+i),obj:c.id,objName:c.name,field:i%2?'状态':'日预算',from:i%2?'运行中':ttMoney(c.budget),to:i%2?'已暂停':ttMoney(Math.round(c.budget*1.2)),by:['Nina Wu','Miles Chen','AI 规则 · ROAS 过低暂停'][i%3],at:pkDay(-(i%4))+' '+['09:20','11:05','14:40','16:15'][i%4]}})
 const syncJobs=Array.from({length:12},(_,i)=>({id:'TTSY-'+String(2001+i),type:['商品同步','订单同步','广告同步','短视频同步','财务同步','直播同步'][i%6],shop:i%4,status:i%8===5?'失败':i%9===8?'处理中':'成功',at:pkDay(-(i%3))+' '+['08:00','08:30','09:00','09:30'][i%4],rows:Math.round(12+pkRand(i+171)*260),note:i%8===5?'接口限流 429，已自动排队重试':'',duration:(0.6+pkRand(i+173)*3.2).toFixed(1)+'s'}))
 const doneOrders=orders.filter(x=>x.status==='已完成'),refundOrders=orders.filter(x=>x.status==='已退款')
 const reviews=Array.from({length:12},(_,i)=>{
  const o=doneOrders[i%doneOrders.length],rating=[5,4,5,2,5,3,1,4,5,2,5,4][i]
  return {id:'TTREV-'+String(2101+i),shop:o.shop,product:o.product,productId:o.productId,orderId:o.id,buyer:o.buyer,rating,content:['质量很好，物流也快！','和描述一致，值得回购','包装很用心，送人不错','收到时有划痕，客服处理中','性价比很高','尺寸偏小，建议看仔细','用了两天就坏了，很失望','颜色比图片深一点','第二次买了，很满意','发货有点慢'][i],date:pkDay(-(i%8)),reply:i%3===1?'感谢反馈，已为你补发配件并延长保修，请查收私信。':'',replyAt:i%3===1?pkDay(-(i%5)):'',status:i%3===1?'已回复':'待回复'}
 })
 const questions=Array.from({length:10},(_,i)=>{const p=prod[(i*2)%prod.length];return {id:'TTQA-'+String(2201+i),shop:i%4,product:p.name,productId:p.id,asker:ttBuyers[(i+1)%ttBuyers.length],question:['支持多久发货？','是正品吗？有保修吗？','可以寄到英国吗？','能放洗碗机清洗吗？','尺寸偏大还是偏小？','有优惠券吗？','电池能用多久？','可以开发票吗？','适合送人吗？','玻璃材质会不会很重？'][i],date:pkDay(-(i%6)),answer:i%3===1?'支持，下单后 48 小时内发货；英国站跨境直发 4–8 天送达。':'',answerAt:i%3===1?pkDay(-(i%4)):'',status:i%3===1?'已回答':'待回答'}})
 const chats=Array.from({length:10},(_,i)=>{
  const o=orders[(i*5)%orders.length]
  return {id:'TTCH-'+String(2301+i),shop:o.shop,buyer:o.buyer,orderId:o.id,product:o.product,lastAt:pkDay(-(i%3))+' '+['09:12','10:40','13:05','15:26','18:48'][i%5],unread:i%3===0?2:i%3===1?0:1,status:i%3===1?'已回复':'待回复',note:'',
   msgs:[{from:'buyer',text:['你好，我的订单还没发货，能帮忙催一下吗？','这个商品有白色吗？','收到了，但是包装破损了','请问可以改地址吗？','优惠券怎么用不了？'][i%5],at:pkDay(-(i%3))+' 09:12'},{from:i%3===1?'seller':'system',text:i%3===1?'你好，已为你确认，白色有货可以直接拍下～':'订单状态已同步',at:pkDay(-(i%3))+(i%3===1?' 09:20':' 09:13')}]}
 })
 const returns=Array.from({length:8},(_,i)=>{
  const pool=i<7?doneOrders:refundOrders,o=pool[i%pool.length]
  return {id:'TTRE-'+String(1501+i),orderId:o.id,shop:o.shop,product:o.product,reason:['尺码不合适','收到货有瑕疵','与描述不符','多拍了','物流太慢','不想要了','收到货有瑕疵','尺码不合适'][i],amount:o.amount,status:['待处理','待处理','已同意','已同意','已拒绝','已拒绝','已收退件','已退款'][i],date:pkDay(-(i%6))}
 })
 const settles=Array.from({length:10},(_,i)=>{
  const gross=Math.round((1200+pkRand(i+161)*18000)*100)/100
  const platformFee=Math.round(gross*0.08*100)/100,creatorFee=Math.round(gross*0.05*100)/100,refundDeduct=Math.round(gross*0.02*100)/100
  const net=Math.round((gross-platformFee-creatorFee-refundDeduct)*100)/100
  const status=i<3?'待结算':i<6?'已结算':'已打款'
  return {id:'TTSET-'+String(1601+i),shop:i%4,period:pkDay(-(i%14+1)),gross,platformFee,creatorFee,refundDeduct,fee:platformFee,net,status,paidAt:status==='已打款'?pkDay(-(i%14)):'',payRef:status==='已打款'?'PAY-'+String(77001+i):'',diff:i===8?-18.5:i===9?12.2:0}
 })
 const recon=Array.from({length:8},(_,i)=>{
  const s=settles[i%settles.length],expect=Math.round((80+pkRand(i+171)*3200)*100)/100
  const actual=Math.round((expect+(i%3===1?0:(pkRand(i+181)>0.5?1:-1)*Math.round(pkRand(i+191)*90)*100/100))*100)/100
  return {id:'TTRC-'+String(1701+i),shop:i%4,settleId:s.id,type:['订单结算','平台佣金','达人佣金','达人佣金','物流费','订单结算','退款扣回','平台佣金'][i],expect,actual,status:i<5?'已核销':'待核销',date:pkDay(-(i%10)),diffReason:expect===actual?'':'平台账单与订单应结存在小额差异'}
 })
 const aiRules=[
  {id:'TTAI-1',name:'低库存自动补货提醒',trigger:'库存低于阈值',cond:20,action:'改库存至',actVal:60,scope:'全部店铺',shop:'',status:'启用',lastRun:pkDay(-1),hits:3},
  {id:'TTAI-2',name:'ROAS 过低暂停广告',trigger:'广告 ROAS 低于阈值',cond:1.5,action:'暂停广告',actVal:0,scope:'全部店铺',shop:'',status:'启用',lastRun:pkDay(-1),hits:2},
  {id:'TTAI-3',name:'差评 12 小时未回复提醒',trigger:'有差评待回复',cond:0,action:'仅提醒',actVal:0,scope:'全部店铺',shop:'',status:'启用',lastRun:pkDay(-2),hits:4},
  {id:'TTAI-4',name:'待发货超时提醒',trigger:'待发货超时',cond:2,action:'仅提醒',actVal:0,scope:'全部店铺',shop:'',status:'启用',lastRun:pkDay(-1),hits:1},
  {id:'TTAI-5',name:'滞销款降价清仓',trigger:'库存低于阈值',cond:300,action:'降价',actVal:10,scope:'指定店铺',shop:0,status:'停用',lastRun:pkDay(-5),hits:0},
  {id:'TTAI-6',name:'审核中商品临时下架',trigger:'商品发布失败',cond:0,action:'下架商品',actVal:0,scope:'全部店铺',shop:'',status:'停用',lastRun:pkDay(-4),hits:0}
 ]
 const aiRuns=Array.from({length:10},(_,i)=>({id:'TTAIR-'+String(2401+i),ruleId:'TTAI-'+String(1+i%4),ruleName:aiRules[i%4].name,at:pkDay(-(i%4))+' '+['09:00','10:30','13:00','16:00'][i%4],targets:1+(i%3),result:i%5===4?'已跳过':i%7===6?'失败':'成功',detail:['已补货至 60 件','已暂停 ROAS 1.2 的推广计划','已生成 2 条服务提醒','已生成 1 条履约提醒'][i%4]}))
 return {
  disabled:[4],
  seq:{draft:2010,task:2100,prod:2000,video:340,live:410,asset:520,creator:620,invite:710,sample:810,plan:910,cs:1010,promo:1200,coupon:1300,ad:1400,settle:1600,recon:1700,ag:1520,am:1720,ar:1810,al:1910,sy:2020,sc:440,cm:380,review:2120,qa:2220,chat:2320,ai:6,air:2420},
  products:prod,
  drafts:Array.from({length:14},(_,i)=>{const p=prod[(i*3)%prod.length];return {id:'TTD-'+String(1+i),shop:i%4,name:p.name,cat:p.cat,brand:p.brand,price:p.price,stock:Math.round(20+pkRand(i+201)*300),status:['编辑中','待发布','发布失败','发布中','已发布','待发布'][i%6],failReason:i%6===2?'主图尺寸不足 600×600，需替换后重发':'',taskId:null,source:'公共采集',templateId:'TTTPL-1',updatedAt:pkDay(-(i%6))}}),
  tasks:Array.from({length:10},(_,i)=>({id:'TTT-'+String(1+i),kind:'商品',shop:i%4,name:prod[(i*2)%prod.length].name,draftId:'TTD-'+(i+1),status:['成功','处理中','失败','待核实','成功','成功','失败','成功','处理中','成功'][i],submittedBy:i%2?'Nina Wu':'Miles Chen',submittedAt:pkDay(-(i%8)),failReason:i===2?'类目属性「材质」缺失，平台返回 1205201':i===6?'品牌未在 TikTok 品牌库登记，需补充授权':'',errorCode:i===2?'1205201':i===6?'1203900':''})).concat([
   {id:'TTT-11',kind:'内容',shop:0,name:videos[1].title,videoId:videos[1].id,status:'成功',submittedBy:'Nina Wu',submittedAt:pkDay(-1),failReason:'',errorCode:''},
   {id:'TTT-12',kind:'内容',shop:2,name:videos[6].title,videoId:videos[6].id,status:'失败',submittedBy:'Miles Chen',submittedAt:pkDay(-2),failReason:'视频时长 62s 超出 60s 限制',errorCode:'1210306'}
  ]),
  templates:[{id:'TTTPL-1',type:'商品',name:'TikTok 跨境默认商品模板',note:'引用 物流模板 TTTL-1 + 定价模板 TTPT-1',status:'启用',used:18},{id:'TTTPL-2',type:'商品',name:'东南亚站点商品模板',note:'引用 物流模板 TTTL-2 + 定价模板 TTPT-1',status:'启用',used:7},{id:'TTTPL-3',type:'商品',name:'大件商品模板',note:'引用 物流模板 TTTL-2 + 定价模板 TTPT-2',status:'停用',used:2},{id:'TTTL-1',type:'物流',name:'美国站海外仓',note:'US 本地仓发货 · 2–4 日达',status:'启用',used:12},{id:'TTTL-2',type:'物流',name:'跨境直发（华南仓）',note:'4–8 日达 · 支持英国 / 马来西亚',status:'启用',used:15},{id:'TTPT-1',type:'定价',name:'默认定价模板',note:'成本 + 运费 + 15% 毛利',status:'启用',used:16},{id:'TTPT-2',type:'定价',name:'轻小件定价模板',note:'成本 + 运费 + 22% 毛利',status:'启用',used:6}],
  orders,videos,vcomments,lives,schedules,assets,creators,invites,samples,plans,cSettles,activities,promos,coupons,campaigns,adGroups,adMaterials,adRules,adLogs,syncJobs,reviews,questions,chats,returns,settles,recon,aiRules,aiRuns
 }
}
const tiktokDb=pkLoad(TT_STORE,ttDefaults(),(db,hasRaw)=>{
 if(!hasRaw)return
 // 旧缓存兼容：缺数组的补齐、扩展字段只补不改已有值，避免新建撞号
 const d=ttDefaults()
 ;['products','drafts','tasks','templates','orders','videos','vcomments','lives','schedules','assets','creators','invites','samples','plans','cSettles','activities','promos','coupons','campaigns','adGroups','adMaterials','adRules','adLogs','syncJobs','reviews','questions','chats','returns','settles','recon','aiRules','aiRuns'].forEach(k=>{if(!Array.isArray(db[k]))db[k]=d[k]})
 db.orders.forEach(o=>{const s=d.orders.find(x=>x.id===o.id&&x.shop===o.shop);if(s&&!o.shippingType)o.shippingType=s.shippingType;if(o.remark===undefined)o.remark=''})
 db.tasks.forEach(t=>{if(!t.kind)t.kind='商品'})
 db.drafts.forEach(x=>{if(x.cat===undefined)x.cat='未分类'})
 db.products.forEach(p=>{const s=d.products.find(x=>x.id===p.id);if(s){if(p.cost===undefined)p.cost=s.cost;if(p.brand===undefined)p.brand=s.brand;if(p.updatedAt===undefined)p.updatedAt=p.created||s.updatedAt;if(p.auditNote===undefined)p.auditNote=''}})
 db.settles.forEach(x=>{
  if(x.platformFee===undefined){x.platformFee=x.fee||Math.round((x.gross||0)*0.08*100)/100;x.creatorFee=0;x.refundDeduct=0;x.net=Math.round(((x.gross||0)-x.platformFee)*100)/100}
  if(x.diff===undefined)x.diff=0;if(x.paidAt===undefined)x.paidAt=x.status==='已打款'?(x.period||''):'';if(x.payRef===undefined)x.payRef=x.status==='已打款'?'PAY-'+x.id:''
 })
 db.recon.forEach(x=>{if(x.settleId===undefined)x.settleId='';if(x.diffReason===undefined)x.diffReason=''})
 db.reviews.forEach(x=>{if(x.reply===undefined)x.reply='';if(x.status===undefined)x.status=x.reply?'已回复':'待回复'})
 db.questions.forEach(x=>{if(x.answer===undefined)x.answer='';if(x.status===undefined)x.status=x.answer?'已回答':'待回答'})
 db.chats.forEach(x=>{if(x.note===undefined)x.note='';if(!Array.isArray(x.msgs))x.msgs=[]})
 db.creators.forEach(c=>{if(c.orders===undefined)c.orders=0;if(c.tier===undefined)c.tier='腰部'})
 db.plans.forEach(p=>{if(p.type===undefined)p.type=(p.scope==='全部商品'?'通用':'商品');if(p.goods===undefined)p.goods=p.scope==='全部商品'?'全店':'指定商品'})
 db.cSettles.forEach(c=>{if(c.note===undefined)c.note=''})
 db.campaigns.forEach(c=>{if(c.totalBudget===undefined)c.totalBudget=(c.budget||0)*10;if(c.impressions===undefined)c.impressions=Math.round((c.spend7||0)*160);if(c.clicks===undefined)c.clicks=Math.round((c.impressions||0)*0.015)})
 db.promos.forEach(p=>{if(p.sold===undefined)p.sold=0})
 db.coupons.forEach(c=>{if(c.minSpend===undefined)c.minSpend=0;if(c.amount===undefined)c.amount=5;if(c.total===undefined)c.total=500;if(c.perUser===undefined)c.perUser=1})
 db.disabled=Array.isArray(db.disabled)?db.disabled:[4]
 db.seq={...d.seq,...(db.seq||{})}
})
function ttSave(){pkSave(TT_STORE,tiktokDb)}
const ttShop=i=>ttShopSeed[i]||ttShopSeed[0]
const ttShops=()=>ttShopSeed.filter(s=>!(tiktokDb.disabled||[]).includes(s.i))
const ttScoped=()=>{const set=pkScopeSet(ttShops());return ttShopSeed.filter(s=>set.has(s.i))}
const ttInScope=i=>pkScopeSet(ttShops()).has(i)
const ttScope=()=>pkScopeSet(ttShops())
const ttDays7=pkDays(7),ttDays14=pkDays(14)
const ttToday=pkDay(0)
const ttRangeStart=tab=>tab==='今日'?pkDay(0):tab==='近30天'?pkDay(-29):pkDay(-6)
const ttInRange=(date,tab)=>!!date&&date>=ttRangeStart(tab||'近7天')&&date<=ttToday
const ttPct1=v=>(Number(v||0)*100).toFixed(1)+'%'
// 经营看板派生：按时间范围（今日 / 近 7 天 / 近 30 天）取订单，广告花费 / ROAS 恒为 7 天口径（与广告投放同源）
function ttBoard(tab){
 const rng=tab||'近7天',sc=ttScope()
 const os=tiktokDb.orders.filter(o=>sc.has(o.shop)&&ttInRange(o.date,rng))
 const valid=os.filter(o=>o.status!=='已取消')
 const gmv=pkSum(valid,o=>o.amount),paid=valid.filter(o=>o.status!=='已退款')
 const net=pkSum(paid,o=>o.amount),refund=pkSum(valid.filter(o=>o.status==='已退款'),o=>o.amount)
 const cnt=valid.length,contentGmv=pkSum(valid.filter(o=>o.channel==='短视频'||o.channel==='直播'),o=>o.amount)
 const ads=tiktokDb.campaigns.filter(c=>sc.has(c.shop))
 const spend=pkSum(ads,c=>c.spend7),adGmv=pkSum(ads,c=>c.gmv7)
 const activeCreators=tiktokDb.creators.filter(c=>c.status==='合作中').length
 return {gmv,net,cnt,contentGmv,contentShare:gmv?contentGmv/gmv:0,spend,adGmv,roas:spend?adGmv/spend:0,refund,refundRate:gmv?refund/gmv:0,aov:cnt?gmv/cnt:0,activeCreators}
}
function ttProdStats(sc,tab){
 const map={}
 tiktokDb.orders.forEach(o=>{if(!sc.has(o.shop)||o.status==='已取消'||o.status==='已退款')return;if(tab&&!ttInRange(o.date,tab))return;const m=map[o.productId]||(map[o.productId]={qty:0,gmv:0,orders:0});m.qty+=o.qty;m.gmv+=o.amount;m.orders++})
 return map
}
// 广告花费（7 天）/ 广告成交 / ROAS
function ttAdAgg(sc){
 const list=tiktokDb.campaigns.filter(c=>sc.has(c.shop))
 const spend=pkSum(list,c=>c.spend7),gmv=pkSum(list,c=>c.gmv7),im=pkSum(list,c=>c.impressions),cl=pkSum(list,c=>c.clicks)
 return {list,spend,gmv,im,cl,ctr:im?cl/im:0,cpc:cl?spend/cl:0,roas:spend?gmv/spend:0}
}
// 净结算与费用（与结算单同源）
function ttSettleAgg(sc){
 const list=tiktokDb.settles.filter(x=>sc.has(x.shop))
 return {list,gross:pkSum(list,x=>x.gross),platformFee:pkSum(list,x=>x.platformFee),creatorFee:pkSum(list,x=>x.creatorFee),refundDeduct:pkSum(list,x=>x.refundDeduct),net:pkSum(list,x=>x.net)}
}
// 采购成本 = Σ 有效订单件数 × 商品成本（同源商品库）
function ttCogs(sc){
 const pm=new Map(tiktokDb.products.map(p=>[p.id,p.cost||0]))
 return pkSum(tiktokDb.orders.filter(o=>sc.has(o.shop)&&o.status!=='已取消'&&o.status!=='已退款'),o=>o.qty*(pm.get(o.productId)||0))
}
// 利润分析（按店铺）：净结算 − 广告花费 − 采购成本 + 已核销差异
function ttProfitShop(shop,sc){
 const st={gross:0,platformFee:0,creatorFee:0,refundDeduct:0,net:0}
 tiktokDb.settles.filter(x=>x.shop===shop&&sc.has(x.shop)).forEach(x=>{st.gross+=x.gross;st.platformFee+=x.platformFee;st.creatorFee+=x.creatorFee;st.refundDeduct+=x.refundDeduct;st.net+=x.net})
 const adSpend=pkSum(tiktokDb.campaigns.filter(c=>c.shop===shop&&sc.has(c.shop)),c=>c.spend7)
 const pm=new Map(tiktokDb.products.map(p=>[p.id,p.cost||0]))
 const cogs=pkSum(tiktokDb.orders.filter(o=>o.shop===shop&&sc.has(o.shop)&&o.status!=='已取消'&&o.status!=='已退款'),o=>o.qty*(pm.get(o.productId)||0))
 const diff=pkSum(tiktokDb.recon.filter(x=>x.shop===shop&&sc.has(x.shop)&&x.status==='已核销'),x=>x.actual-x.expect)
 const profit=st.net-adSpend-cogs+diff
 return {...st,adSpend,cogs,diff,profit,margin:st.net?profit/st.net:0}
}
// 交易明细：由结算单 / 广告花费同源派生，不维护第二套数字
function ttTxns(sc){
 const out=[]
 tiktokDb.settles.filter(x=>sc.has(x.shop)).forEach(x=>{
  out.push({id:'TTTX-'+x.id+'-1',shop:x.shop,settleId:x.id,type:'订单交易',tab:'订单交易',amount:x.gross,date:x.period,note:'订单成交入账'})
  out.push({id:'TTTX-'+x.id+'-2',shop:x.shop,settleId:x.id,type:'退款交易',tab:'退款交易',amount:-x.refundDeduct,date:x.period,note:'退款扣回'})
  out.push({id:'TTTX-'+x.id+'-3',shop:x.shop,settleId:x.id,type:'平台佣金',tab:'平台费用',amount:-x.platformFee,date:x.period,note:'平台佣金 8%'})
  out.push({id:'TTTX-'+x.id+'-4',shop:x.shop,settleId:x.id,type:'达人佣金',tab:'平台费用',amount:-x.creatorFee,date:x.period,note:'达人联盟佣金 5%'})
  out.push({id:'TTTX-'+x.id+'-5',shop:x.shop,settleId:x.id,type:'物流费',tab:'平台费用',amount:-Math.round(x.gross*0.03*100)/100,date:x.period,note:'履约物流费（演示费率 3%）'})
 })
 tiktokDb.campaigns.filter(c=>sc.has(c.shop)).forEach(c=>{
  const st=tiktokDb.settles.find(x=>x.shop===c.shop&&sc.has(x.shop))
  out.push({id:'TTTX-AD-'+c.id,shop:c.shop,settleId:st?st.id:'',type:'广告费',tab:'平台费用',amount:-c.spend7,date:st?st.period:pkDay(-1),note:'推广计划 · '+c.name})
 })
 return out
}
// 经营诊断：五类异常由各模块数据同源派生，可点击跳转处理
function ttDiagnostics(sc){
 const d=tiktokDb,out={商品:[],订单履约:[],内容:[],广告:[],财务:[]}
 d.products.filter(p=>sc.has(p.shop)&&p.status==='审核中').forEach(p=>out.商品.push({level:'warn',obj:p.id,title:p.name,reason:p.auditNote||'商品审核中，待平台复审',to:'tiktok/商品管理/在线商品'}))
 d.products.filter(p=>sc.has(p.shop)&&p.status==='在售'&&p.stock<20).forEach(p=>out.商品.push({level:'bad',obj:p.id,title:p.name,reason:'可售库存仅 '+p.stock+' 件，建议补货',to:'tiktok/商品管理/在线商品'}))
 d.tasks.filter(t=>sc.has(t.shop)&&t.status==='失败').forEach(t=>out.商品.push({level:'bad',obj:t.id,title:t.name,reason:'发布失败：'+(t.failReason||'待查看错误码'),to:'tiktok/'+(t.kind==='内容'?'内容运营':'商品管理')+'/发布记录'}))
 d.orders.filter(o=>sc.has(o.shop)&&o.status==='待发货'&&o.date<=pkDay(-2)).forEach(o=>out.订单履约.push({level:'bad',obj:o.id,title:o.id+' · '+o.product,reason:'待发货已超 48 小时（下单 '+o.date+'）',to:'tiktok/订单与履约/批量发货'}))
 d.orders.filter(o=>sc.has(o.shop)&&o.status==='已发货'&&(!o.tracking||o.tracking==='—')).forEach(o=>out.订单履约.push({level:'warn',obj:o.id,title:o.id+' · '+o.product,reason:'已发货但无物流轨迹',to:'tiktok/订单与履约/物流追踪'}))
 d.returns.filter(r=>sc.has(r.shop)&&r.status==='待处理').forEach(r=>out.订单履约.push({level:'warn',obj:r.id,title:r.id+' · '+r.product,reason:'退货申请待处理（'+r.reason+'）',to:'tiktok/订单与履约/退货售后'}))
 d.videos.filter(v=>sc.has(v.shop)&&v.status==='发布失败').forEach(v=>out.内容.push({level:'bad',obj:v.id,title:v.title,reason:v.failReason||'视频发布失败',to:'tiktok/内容运营/短视频'}))
 d.lives.filter(l=>sc.has(l.shop)&&l.issue).forEach(l=>out.内容.push({level:'warn',obj:l.id,title:l.title,reason:l.issue,to:'tiktok/内容运营/直播'}))
 d.vcomments.filter(c=>sc.has(c.shop)&&c.status==='待回复').slice(0,4).forEach(c=>out.内容.push({level:'warn',obj:c.id,title:c.video,reason:'视频评论待回复：'+c.text,to:'tiktok/内容运营/短视频'}))
 d.campaigns.filter(c=>sc.has(c.shop)&&c.status==='运行中'&&c.roas<1.5).forEach(c=>out.广告.push({level:'bad',obj:c.id,title:c.name,reason:'ROAS '+c.roas.toFixed(2)+' 低于 1.5 警戒线',to:'tiktok/广告投放'}))
 d.adMaterials.filter(m=>sc.has(m.shop)&&m.audit==='审核拒绝').forEach(m=>out.广告.push({level:'bad',obj:m.id,title:m.name,reason:'素材审核拒绝：'+m.rejectReason,to:'tiktok/广告投放'}))
 d.adMaterials.filter(m=>sc.has(m.shop)&&m.audit==='审核中').forEach(m=>out.广告.push({level:'warn',obj:m.id,title:m.name,reason:'广告素材审核中，暂不可投放',to:'tiktok/广告投放'}))
 d.settles.filter(x=>sc.has(x.shop)&&x.diff).forEach(x=>out.财务.push({level:'warn',obj:x.id,title:x.id+' · '+ttShop(x.shop).short,reason:'账单差异 '+ttMoney(x.diff)+'，待核查',to:'tiktok/财务对账/结算单'}))
 d.recon.filter(x=>sc.has(x.shop)&&x.status==='待核销'&&x.expect!==x.actual).forEach(x=>out.财务.push({level:'warn',obj:x.id,title:x.id+' · '+x.type,reason:'应结 '+ttMoney(x.expect)+' vs 实结 '+ttMoney(x.actual)+'，待核销',to:'tiktok/财务对账/对账中心'}))
 d.cSettles.filter(x=>sc.has(x.shop)&&x.status==='异常').forEach(x=>out.财务.push({level:'bad',obj:x.id,title:x.id+' · '+x.creator,reason:x.note||'达人佣金结算异常',to:'tiktok/达人联盟/达人结算'}))
 return out
}
// 公共订单页的履约待办摘要
function ttDispatchSummary(){
 const shops=new Set(ttShops().map(s=>s.i))
 const count=tiktokDb.orders.filter(o=>shops.has(o.shop)&&o.status==='待发货'&&ttFulfillment(o).ship).length
 return {count,unit:'单',label:'待交接',route:'tiktok/订单与履约/批量发货'}
}