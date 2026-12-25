// SHEIN 平台描述符：托管供货型菜单树 —— 供款与上新、备货与库存为核心，另有活动报名 / 调价；无广告 / 联盟 / 内容
(window.TENGO_PLAT=window.TENGO_PLAT||{}).shein={
 key:'shein',dispatchSummary:()=>pkFulSummary(shFlow),
 nav:[
  ['ChartNoAxesCombined','经营概览','经营看板 商品表现','经营看板'],
  ['Sparkles','供款与上新','供款提报 选款结果 上新计划','供款提报'],
  ['Box','商品管理','在线商品 发布记录 模板管理','在线商品'],
  ['Warehouse','备货与库存','备货单 库存 仓库','备货单'],
  ['TicketPercent','营销活动','活动报名 调价','活动报名'],
  ['ClipboardList','订单与履约','订单 发货 退货','订单'],
  ['Wallet','财务对账','结算 明细 对账','结算']
 ],
 apiName:'SHEIN 开放平台（接口名接入开发前按官方文档核对）',
 shops:()=>shShops(),
 page:r=>shPage(r),
 detail:(k,sub)=>shDetail(sub,k)
}