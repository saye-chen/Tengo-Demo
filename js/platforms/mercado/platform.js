// 美客多平台描述符：多店运营型菜单树 —— 经营概览含卖家信誉，客户运营（问答 / 评价 / 会话）是一级模块
(window.TENGO_PLAT=window.TENGO_PLAT||{}).mercado={
 key:'mercado',dispatchSummary:()=>pkFulSummary(mlFlow),
 nav:[
  ['ChartNoAxesCombined','经营概览','经营看板 商品分析 流量分析 卖家信誉','经营看板'],
  ['Box','商品管理','采集箱 在线商品 发布记录 模板管理','采集箱'],
  ['TicketPercent','营销活动','平台活动 卖家促销 优惠券','平台活动'],
  ['Megaphone','广告投放','',''],
  ['Headphones','客户运营','买家问答 评价管理 会话','买家问答'],
  ['ClipboardList','订单与履约','订单 发货 退货','订单'],
  ['Wallet','财务对账','财务概览 结算 对账','财务概览']
 ],
 apiName:'Mercado Libre API（接口名接入开发前按官方文档核对）',
 shops:()=>mlShops(),
 page:r=>mlPage(r),
 detail:(k,sub)=>mlDetail(sub,k)
}