// TikTok Shop 平台描述符：菜单树 / 范围数据源 / 页面分派 / 详情弹窗，由 navigation.js 与 workspace.js 读取
// 层级方案：10 个一级模块 / 38 条路由（二级 = 页面，三级 = 页内页签与视图，四级 = 详情与弹窗）
(window.TENGO_PLAT=window.TENGO_PLAT||{}).tiktok={
 key:'tiktok',dispatchSummary:()=>ttDispatchSummary(),
 // 内容电商：看数 → 自动化 → 上货 → 内容 → 达人 → 促销 → 投放 → 接待 → 发货 → 算账
 nav:[
  ['ChartNoAxesCombined','经营概览','经营看板 经营分析 商品分析 内容与达人分析 经营诊断','经营看板'],
  ['Zap','AI自动化','',''],
  ['Box','商品管理','采集箱 在线商品 发布记录 模板管理','采集箱'],
  ['Clapperboard','内容运营','短视频 直播 发布记录 内容日历 素材库 内容分析','短视频'],
  ['Handshake','达人联盟','达人广场 合作邀约 样品管理 佣金计划 达人结算','达人广场'],
  ['TicketPercent','营销活动','平台活动 店铺促销 优惠券','平台活动'],
  ['Megaphone','广告投放','',''],
  ['ClipboardList','订单与履约','订单总览 订单管理 批量发货 物流追踪 退货售后','订单总览'],
  ['Headphones','客户运营','评价管理 买家问答 买家聊天','评价管理'],
  ['Wallet','财务对账','财务概览 结算单 交易明细 对账中心 利润分析','财务概览']
 ],
 apiName:'TikTok Shop Partner API（接口名接入开发前按官方文档核对）',
 shops:()=>ttShops(),
 page:r=>ttPage(r),
 detail:(k,sub)=>ttDetail(sub,k)
}