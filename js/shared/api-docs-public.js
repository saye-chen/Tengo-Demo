// 公共工作台（平台无关）页面的开发接口文档，注册到 js/core/api-docs.js 的 API_DOCS。
Object.assign(API_DOCS, {
  // ================= 公共工作台 =================
  '公共/选品市场': {
    title: '选品市场（AI 对话式选品）',
    auth: '无 Shopee API · 本地选品逻辑',
    note: 'Tengo 自研选品能力：对话式提问 → 结合选品库与站点机会推荐货源，不调用 Shopee 接口。',
    items: [
      { f: 'AI 对话 / 追问 / 推荐卡片', apis: [], d: 'renderPickMsg() / pickAsk() / pickHit() 本地规则与样本。' },
      { f: '跳转素材库 / 选品商城 / 认领', apis: [], d: '选品结果沉淀到素材库或直接 claim() 认领至 Shopee。' }
    ]
  },
  '公共/全球概览': {
    title: '全球概览',
    auth: '无 Shopee API · 演示示例数据',
    note: '站点 / 类目机会榜、世界地图与经营大屏为演示示例数据，不是平台实时数据。',
    items: [
      { f: '站点机会 / 类目排行 / 地图', apis: [], d: 'ovShell / ovPlatInfo / ovWorldMap 本地样本。' }
    ]
  },
  '公共/选品商城': {
    title: '选品商城',
    auth: '无 Shopee API · 本地货源库',
    note: '36 款选品货源 = 9 类目 × 4，来源平台 1688 ×25 / TikTok Shop ×8 / 淘宝 ×3，12 家供应商；含 supplier / moq / tiers / specs / badge / gprice 字段。',
    items: [
      { f: '货源列表 / 详情 / 加购 / 选品', apis: [], d: 'db.products 本机样本；mallPage / mallDetail / mallCard。' },
      { f: '沉淀素材库 / 认领至 Shopee', apis: [], d: '写入 db.materials，claim() 创建商品草稿。' }
    ]
  },
  '公共/素材库': {
    title: '素材（素材库 / 素材创作 / 作品库）',
    auth: '无 Shopee API · 本地素材',
    note: '一级入口「素材」合并原素材库、素材创作、作品库，页内三 tab 切换；旧路由 公共/素材创作、公共/素材生成、公共/产品采集 自动落到对应 tab。',
    items: [
      { f: '素材库：素材列表 / 新增 / 删除 / 送创作', apis: [], d: 'matOf / matAdd / materialsBody()；汇总采集、AI 选品、选品商城选中的货源，含来源商品与采集时间。' },
      { f: '素材创作：素材简报 / 图片提示 / 视频脚本', apis: [], d: 'creationBody() / crePack() 本地生成，供内容运营使用。' },
      { f: '作品库：成品图 / 视频', apis: [], d: 'worksBody() 读取 mediaAssets（lib=作品库），对应 media.upload_image · video.upload 返回的 image_id / video_id。' },
      { f: '认领至 Shopee', apis: [], d: 'claim(id)（app.js）创建全球商品 / 普通商品草稿。' }
    ]
  },
  '公共/平台店铺': {
    title: '平台店铺（跨平台店铺档案 + 授权管理）',
    auth: 'Shopee OAuth 授权（模拟）· Temu / TikTok 店铺档案',
    note: '初始档案 240 家（Temu 200 / TikTok Shop 25 / Shopee 11 / Ozon 4）。新增 Shopee 店铺仅建档，未同步经营数据。',
    items: [
      { f: '跨平台店铺档案 / 筛选 / 分页 / 导出', apis: [], d: 'platformShops() 实时派生；Shopee 11 家由 stores 派生。' },
      { f: 'Shopee 授权（3 步 OAuth 向导）', apis: ['openplatform.shopee.cn/auth', 'POST /api/v2/auth/token/get'], d: '授权链接带 partner_id / auth_type=seller / redirect_uri / response_type=code / state → 卖家确认回跳 code（一次性 10 分钟）→ 换 access_token（4h）+ refresh_token（30 天一次性，merchant 与 shop 令牌分开刷新）。' },
      { f: 'Ozon 连接', apis: [], d: '按 Client-Id 展示 Seller 与 Performance 两个状态，管理员可断开或恢复已有 Seller 样本，写入 ozDb.disabled。仅本地模拟。' },
      { f: 'Temu / TikTok 授权管理', apis: [], d: '店铺级授权行表：令牌到期、TikTok 授权范围、Temu 经营模式（全托管 / 半托管）；单店授权 / 撤销互不影响（本地模拟）。' },
      { f: '新增店铺 / 授权 / 断开', apis: [], d: 'db.shopReg 写本机演示态；Shopee 模拟授权 / 断开联动 db.disabled → scoped() 实时变化。' }
    ]
  },
  '公共/订单管理': {
    title: '公共订单管理',
    auth: '店铺级 order.* / logistics.* / returns.*',
    note: '六平台履约入口从各工作台派生，明细和操作仅适用于 Shopee。',
    items: [
      { f: '跨平台待办', apis: [], d: 'Shopee 按包，Ozon 按货件，其他平台按可操作订单。不合计异类对象。' },
      { f: 'Shopee 订单列表 / 详情 / 备注', apis: ['get_order_list', 'get_order_detail', 'get_package_detail'], d: '按订单号计数，另有未付款及超时关闭样本。' },
      { f: '取消 / 发货 / 物流 / 售后', apis: ['v2.order.cancel_order', 'v2.order.handle_buyer_cancellation', 'get_shipping_parameter', 'ship_order', 'create_shipping_document', 'get_shipping_document_result', 'v2.logistics.get_tracking_info', 'get_return_list', 'get_return_detail'], d: '与订单管理各页共用同一套接口口径。' }
    ]
  },
  '公共/工作空间': {
    title: '工作空间',
    auth: '无 Shopee API · 本地协作',
    note: '成员与角色（管理员 / 运营 / 只读）、权限矩阵 ROLE_MATRIX、演示数据重置均为本机演示。',
    items: [
      { f: '成员 / 角色 / 权限矩阵', apis: [], d: 'members（u1 / u2 / u3）与 app.js 角色拦截规则；ROLE_MATRIX 展示权限归属。' },
      { f: '演示数据重置', apis: [], d: 'wsReset → wsResetDo：清 localStorage[tengo.shopee.v17] 后刷新。' }
    ]
  },
  '公共/模型接入': {
    title: '模型接入',
    auth: '无 Shopee API · 本地配置',
    note: '模型供应商、密钥、令牌配置为本地演示，不存储真实密钥。',
    items: [
      { f: '模型供应商 / 令牌配置', apis: [], d: 'modelsPage() 本地状态。' }
    ]
  }
});
