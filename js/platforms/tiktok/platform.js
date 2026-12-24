// TikTok Shop 平台描述符：菜单树 / 范围数据源 / 页面分派 / 详情弹窗，由 navigation.js 与 workspace.js 读取
(window.TENGO_PLAT=window.TENGO_PLAT||{}).tiktok={
 key:'tiktok',
 // 内容电商：内容运营、达人联盟前置为一级模块；订单与履约、财务对账在后
 nav:[
  ['ChartNoAxesCombined','经营概览','经营看板 商品分析 内容与达人分析','经营看板'],
  ['Box','商品管理','采集箱 在线商品 发布记录 模板管理','采集箱'],
  ['Clapperboard','内容运营','短视频 直播 内容日历 素材库 内容分析','短视频'],
  ['Handshake','达人联盟','达人广场 合作邀约 样品管理 佣金计划 结算','达人广场'],
  ['TicketPercent','营销活动','平台活动 店铺促销 优惠券','平台活动'],
  ['Megaphone','广告投放','',''],
  ['ClipboardList','订单与履约','订单 发货 退货','订单'],
  ['Wallet','财务对账','财务概览 结算 对账','财务概览']
 ],
 apiName:'TikTok Shop Partner API（接口名接入开发前按官方文档核对）',
 shops:()=>ttShops(),
 page:r=>ttPage(r),
 detail:(k,sub)=>ttDetail(sub,k)
}