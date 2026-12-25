// TEMU 平台描述符：托管供货型菜单树 —— 选品报价、备货与库存是核心，没有广告投放 / 联盟营销 / 内容运营
(window.TENGO_PLAT=window.TENGO_PLAT||{}).temu={
 key:'temu',dispatchSummary:()=>pkFulSummary(tmFlow),
 nav:[
  ['ChartNoAxesCombined','经营概览','经营看板 商品表现 供货与履约概览','经营看板'],
  ['ReceiptText','选品与报价','选品提报 报价单 核价结果 活动报名','选品提报'],
  ['Box','商品管理','上架商品 发布记录 模板管理','上架商品'],
  ['Warehouse','备货与库存','备货单 库存 仓库','备货单'],
  ['ClipboardList','订单与履约','订单 发货 退货','订单'],
  ['Wallet','财务对账','结算单 明细 对账','结算单']
 ],
 apiName:'TEMU 开放平台（接口名接入开发前按官方文档核对）',
 shops:()=>tmShops(),
 page:r=>tmPage(r),
 detail:(k,sub)=>tmDetail(sub,k)
}