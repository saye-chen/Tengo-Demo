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
// 后续接入的平台（TikTok Shop / TEMU / SHEIN / 美客多）各自在 js/platforms/<key>/platform.js 里注册描述符（window.TENGO_PLAT），
// 菜单树、路由 id（<key>/<分组>/<页面>）、页面分派、范围数据源都由描述符声明，本文件不再硬编码它们的菜单。
const TP=(typeof window!=='undefined'&&window.TENGO_PLAT)||{}
const platNote=key=>()=>{const d=TP[key];try{return d&&d.shops?d.shops().length+' 家已授权店铺':'模块待接入'}catch(_){return '模块待接入'}}
// Ozon 平台的入库菜单（live）：9 个一级模块，页面 id = ozon/<分组>/<页面>；按卖家经营流程排序 ——
// 看数（经营概览）→ 自动化（AI自动化）→ 上货（商品管理）→ 促销（营销活动）→ 投放（广告投放）→ 接待（客户运营）→ 发货（订单与履约）→ 备货（仓储与供货）→ 算账（财务对账）；
// 价格 / 库存不单列一级菜单，并进商品管理「在线商品」页内视图（商品资料 / 价格 / 库存）
const ozonNav=[
 ['ChartNoAxesCombined','经营概览','经营总览 经营分析 商品分析 流量分析','经营总览'],
 ['Zap','AI自动化','',''],
 ['Box','商品管理','采集箱 在线商品 发布记录 模板管理','采集箱'],
 ['TicketPercent','营销活动','营销总览 平台活动 我的促销 促销码','营销总览'],
 ['Megaphone','广告投放','',''],
 ['Headphones','客户运营','评价管理 买家问答 买家聊天','评价管理'],
 ['ClipboardList','订单与履约','履约总览 货件列表 发货交接 退货管理','履约总览'],
 ['Warehouse','仓储与供货','仓库与配送 FBO供货单 补货计划','仓库与配送'],
 ['Wallet','财务对账','财务概览 应计明细 结算与提现 对账中心 利润分析','财务概览']
]
// 公共能力（平台无关）：侧栏「公共」段平铺常驻，不随平台标签切换；素材 = 素材库 / 素材创作 / 作品库（页内 tab）
const common = [
 ['选品与采集','Compass 选品市场','Globe 全球概览','ShoppingBag 选品商城','Inbox 素材'],
 ['协作与管理','Store 平台店铺','ClipboardList 订单管理','Users 工作空间'],
 ['系统设置','Cpu 模型接入']
]
// 平台：顶部浏览器式标签条（公共 + 已打开平台 + ＋）；live=true 才有已实现模块
const platforms=[
 {key:'shopee',name:'Shopee',mark:'S',live:true,defaultRoute:'经营概览/经营看板',note:()=>scoped().length+' 家已授权店铺'},
 {key:'temu',name:'TEMU',mark:'T',live:true,defaultRoute:'temu/经营概览/经营看板',note:platNote('temu'),nav:TP.temu&&TP.temu.nav},
 {key:'tiktok',name:'TikTok Shop',mark:'TT',live:true,defaultRoute:'tiktok/经营概览/经营看板',note:platNote('tiktok'),nav:TP.tiktok&&TP.tiktok.nav},
 {key:'shein',name:'SHEIN',mark:'SH',live:true,defaultRoute:'shein/经营概览/经营看板',note:platNote('shein'),nav:TP.shein&&TP.shein.nav},
 {key:'ozon',name:'Ozon',mark:'O',live:true,defaultRoute:'ozon/经营概览/经营总览',note:()=>typeof ozonShops==='function'?ozonShops().length+' 家已授权店铺 · Seller + Performance API':'模块待接入'},
 {key:'mercado',name:'美客多',mark:'M',live:true,defaultRoute:'mercado/经营概览/经营看板',note:platNote('mercado'),nav:TP.mercado&&TP.mercado.nav}
]
const routes = [
 ...groups.flatMap(([icon,group,list])=>(list?list.split(' '):[group]).map(name=>({icon,group,name,id:list?group+'/'+name:group,platform:'shopee'}))),
 ...details.map(name=>({name,group:'经营概览',id:'经营中心/'+name,detail:true,platform:'shopee'})),
 ...platforms.filter(p=>p.nav).flatMap(p=>p.nav.flatMap(([icon,group,list])=>(list?list.split(' '):[group]).map(name=>({icon,group,name,id:p.key+'/'+(list?group+'/'+name:group),platform:p.key})))),
 ...ozonNav.flatMap(([icon,group,list])=>(list?list.split(' '):[group]).map(name=>({icon,group,name,id:'ozon/'+(list?group+'/'+name:group),platform:'ozon'}))),
 ...common.flatMap(([group,...items])=>items.map(item=>{
   const [icon,name]=item.split(' ')
   // 素材入口沿用原「公共/素材库」路由 id，旧链接与各处 data-go / link 不用改
   return {icon,group,name,id:'公共/'+(name==='素材'?'素材库':name),public:true}
 }))
]

// 保留上一版可操作页面的收藏链接。
const legacyRoutes={
 '公共/产品采集':'公共/素材库',
 '公共/选品库':'公共/素材库',
 '公共/素材生成':'公共/素材创作',
 '公共/素材创作':'公共/素材创作',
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
 '内容中心/短视频管理':'内容运营/短视频管理',
 'ozon/营销活动/批量策略':'ozon/营销活动/平台活动',
 'ozon/经营概览/经营看板':'ozon/经营概览/经营总览',
 // TikTok 层级方案升级（10 模块 / 38 路由）后的旧二级页面链接
 'tiktok/达人联盟/结算':'tiktok/达人联盟/达人结算',
 'tiktok/订单与履约/订单':'tiktok/订单与履约/订单管理',
 'tiktok/订单与履约/发货':'tiktok/订单与履约/批量发货',
 'tiktok/订单与履约/退货':'tiktok/订单与履约/退货售后',
 'tiktok/财务对账/结算':'tiktok/财务对账/结算单',
 'tiktok/财务对账/对账':'tiktok/财务对账/对账中心'
}
// 已合并入口的旧链接：落到 公共/素材库 并选中对应页内 tab
const legacyTabs={'公共/素材创作':'create'}
// Ozon 旧链接：原独立的「批量策略」子页已并入 平台活动 页内 tab，进入即选中该 tab
const legacyOzonTabs={'ozon/营销活动/批量策略':'批量策略'}