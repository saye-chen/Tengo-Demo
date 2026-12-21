const groups=[
 ['ChartNoAxesCombined','经营概览','经营看板 商品分析 流量分析 营销分析'],
 ['Zap','AI 自动化',''],
 ['Box','商品管理','采集箱 在线商品 发布记录 模板管理','在线商品'],
 ['TicketPercent','活动营销','营销总览 平台活动 店铺营销'],
 ['Megaphone','广告投放',''],
 ['Handshake','联盟营销',''],
 ['Clapperboard','内容运营','内容总览 直播管理 短视频管理 内容日历 内容素材库 内容分析'],
 ['ClipboardList','订单管理','订单总览 我的订单 批量发货 物流追踪 售后管理'],
 ['Wallet','财务管理','财务概览 收入明细 打款与钱包 结算对账 利润分析']
]
const details=['经营分析','店铺对比','经营诊断','待办中心']
const common = [
 ['选品与采集','Compass 选品市场','Globe 全球概览','ShoppingBag 选品商城','Inbox 素材库','Images 素材创作'],
 ['协作与管理','Store 平台店铺','ClipboardList 订单管理','Users 工作空间'],
 ['系统设置','Cpu 模型接入']
]
const routes = [
 ...groups.flatMap(([icon,group,list])=>(list?list.split(' '):[group]).map(name=>({icon,group,name,id:list?group+'/'+name:group}))),
 ...details.map(name=>({name,group:'经营概览',id:'经营中心/'+name,detail:true})),
 ...common.flatMap(([group,...items])=>items.map(item=>{
   const [icon,name]=item.split(' ')
   return {icon,group,name,id:'公共/'+name,public:true}
 }))
]

// 保留上一版可操作页面的收藏链接。
const legacyRoutes={
 '公共/产品采集':'公共/素材库',
 '公共/选品库':'公共/素材库',
 '公共/素材生成':'公共/素材创作',
 '经营中心/经营总览':'经营概览/经营看板',
 '商品中心/采集箱':'商品管理/采集箱',
 '商品中心/在线商品':'商品管理/在线商品',
 '商品中心/发布记录':'商品管理/发布记录',
 '订单中心/发货管理':'订单管理/批量发货',
 '订单中心/订单管理':'订单管理/我的订单',
 '营销中心/平台活动':'活动营销/平台活动',
 '营销中心/营销总览':'活动营销/营销总览',
 '广告中心/广告总览':'广告投放',
 '联盟中心/联盟总览':'联盟营销',
 '智能自动化/我的任务':'AI 自动化',
 '财务中心/财务总览':'财务管理/财务概览',
 '内容中心/直播管理':'内容运营/直播管理',
 '内容中心/短视频管理':'内容运营/短视频管理'
}
