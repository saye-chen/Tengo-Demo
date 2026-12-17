# Tengo · Shopee 交互原型

在浏览器中打开 index.html，保留同目录脚本和样式。使用本地虚构数据，基准日为 2026-12-16。无外部请求，不代表 Shopee API 已开放或已接入。

## 导航与体验

- 经营概览、商品管理、活动营销、内容运营、订单管理、财务管理共 21 个子页。点击名称进入默认页，箭头仅展开或收起。AI 自动化、广告投放、联盟营销直接进入页面。⌘ K / Ctrl K 搜索。
- 经营看板可进入经营分析、店铺对比、经营诊断和待办中心。按主体、市场、店铺切换范围。周期适用于报表，列表使用快照。币种使用 business.js 中的固定示例汇率，价格编辑使用人民币。
- 经营概览按成交与订单、营销与广告、履约与售后、财务与利润四组 KPI 展示，点击任一 KPI 可切换趋势图。费用按站点费率正向计算（平台佣金 + 交易手续费 + 服务费），采购按商品加价率加权、物流按站点单均；订单中心取近 3 天支付订单，与看板同源。流量、商品分摊和渠道归因标注为演示模拟。
- 公共工作台 → 产品采集 → 认领至 Shopee → 采集箱 → 模拟发布 → 发布记录或在线商品。
- 采集箱与在线商品按官方 API 规则建模：店铺分已升级全球商品（CNSC，merchant 级，走 GlobalProduct API）与未升级/本土店（shop 级，走 Product API add_item）；一个全球商品在每个站点仅可发布 1 家店铺，同一 merchant 下同站点第二家店需另建全球商品草稿。认领弹窗分组为「追加到已有全球商品草稿 / 新建全球商品草稿 / 普通商品草稿」。
- 采集箱：tab 带计数（全部/编辑中/待发布/发布中/部分失败/发布失败/已发布），筛选含搜索、站点、店铺、类目、来源（公共采集/本地新建），列表带缩略图、来源标签与目标店铺状态；支持全选、批量发布（先弹预检清单再创建任务）、批量移除、复制为新全球商品草稿（同站点第二家店场景，发布时生成新的 global_item_id）。
- 草稿编辑表单对齐 Shopee 卖家中心「全球商品 → 新增商品」四段式：① 基本信息（商品图片 0/9 主图与排序、商品视频 MP4 10–60s ≤30MB、商品名称 0/180、类别、商品描述 0/5000）；② 销售资料（品牌、类目属性、两维规格维度与按规格生成 SKU 行、SKU 编码/售价/库存）；③ 运费（重量、包装长宽高、发货天数）；④ 其他（成色、保修期、产地、备注）。底部为发布预检清单与同步开关。
- 类目为三级树（一级 / 二级 / 三级叶子，共 29 个节点），编辑表单中三列联动选择到叶子类目并展示 category_id 与路径；类目属性、必填项随叶子类目加载。采集箱类目筛选支持按任意层级（一级/二级节点匹配其下所有叶子）。
- 编辑表单中类目为三栏级联面板（点击选择框 → 一级类目 → 二级类目 → 三级叶子，选定后自动收起并写入 category_id）；类目属性按叶子类目配置了控件类型（下拉 / 数字+单位 / 文本），切换类目后属性表单随之变化。
- 销售资料：规格用「开启商品规格」→ 规格卡片（规格名 + 规格值 chips，回车或点添加，可删单个值）→ 自动重算 SKU 组合行并保留已填价格/库存/编码；带批量填充售价/库存与 SKU 汇总。
- 图片/视频选择器统一提供三个来源：本地上传（图片多选、canvas 压缩为缩略图；视频读取文件名/时长/大小）、素材库（data.js 的 mediaAssets）、作品库（POD 图案、模板图、杯子印刷视频等），支持设为主图与移除。
- 店铺视图展示每个目标店铺的站点币种换算价、价格区间与超限标记、库存、状态、失败原因/任务ID；认领分配的店铺（taskId 为空）可在发布弹窗默认勾选并创建任务，也可移除该分配。发布任务异步模拟（待发布→发布中→成功/失败），失败原因含品牌缺失、类目必填属性缺失、价格超 price_limit、店铺未升级、待授权。
- 在线商品分「店铺商品（MPSKU）」和「全球商品（MTSKU）」两个 tab：店铺商品可新建（仅未升级/本土店）、编辑标题/状态/价格库存（校验 price_limit）、上下架、删除；全球商品可查看详情、编辑、追加发布店铺、删除（已发布时拦截）。全球价以 CNY 维护，发布时按站点汇率换算为站点币种。
- 批量发货依次模拟安排、打印和交接。我的订单、物流追踪和公共订单使用同一份订单样本，与汇总报表独立。
- 广告计划支持模拟启停。营销工具卡可创建本地任务，AI 自动化支持人工确认，不会实际执行营销、调度、投放或发送消息。
- 财务使用模拟费用，实际利润待核销。内容、联盟、模板、部分活动和财务功能为示例视图。没有历史同期样本，仅计算环比。
- 操作状态存在当前浏览器 localStorage。顶部设置可查看记录和公共店铺授权。

## 文件

navigation.js 定义菜单和历史链接，app.js 管理路由与交互，data.js 提供样本，dashboard.js 和 operations.js 负责经营分析，business.js 负责业务页面和本机操作，workspace.js 负责公共工作台。style.css 和 icons.js 提供样式和图标。

## 与真实卖家中心「全球商品 → 新增商品」对齐（2026-12-17 对照实拍）

- 左侧步骤与官方一致为 5 步：基本信息 / 商品属性 / 销售资料 / 运费 / 其他；底部固定 取消 / 保存草稿 / 保存并去发布 + 预检状态。
- 商品属性独立成段：标题「完成：x / N」+ 进度条 + 「填写更多且准确的属性以提高产品的曝光率」；属性按叶子类目（get_attributes）不同而不同，支持下拉 / 数字+单位 / 文本+字数计数；选填项默认展示到前 6 个，可「展开全部属性 / Show less 收起」。
- 销售资料：品牌、规格（开启商品规格 → 规格卡片 + 规格值 chips → 自动生成 SKU 行）、全球商品价格（￥）与商品数量；单规格时展示官方价格换算说明（店铺商品价格根据价格换算设置自动计算、跨境物流成本藏价）。
- 运费：重量 kg、「我需要 [N] 出货天数（您可以填写 1–10）」、包裹尺寸大小 宽 × 长 × 高（整数 cm，选填）。
- 其他：商品保存状况（全新 / 二手）、全球商品货号。

## 采集箱优化（2026-12-17）

- 新增「认领人 / 负责人」：草稿带 `claimedBy / claimedAt / assignee`，列表展示头像 + 姓名 + 认领时间，转交后显示「转交 xxx」；种子数据覆盖 3 位演示成员（Miles Chen 管理员 / Nina Wu / Leo Zhang）。
- 顶部「操作人」切换（`state.user`），所有 `db.log` 记录与发布任务 `publishTasks[].operator` 都写入当前操作人；支持按认领人筛选（含「我的认领」）。
- 行操作：主操作按钮（发布 / 追加店铺 / 修复校验项）+ 次级链接（编辑 · 转交 · 记录 · 复制 · 全球详情 / 移除）；「转交」弹窗选择成员；「记录」展示该草稿的流转时间线（认领、转交、保存、发布任务及失败原因）。
- 软权限：切换到非负责人操作人后，打开编辑 / 保存 / 发布他人草稿时自动接管为负责人并在时间线记一条「接管草稿」。
- 修复 `.filters button.primary` 被白底覆盖导致「从公共采集箱认领」按钮文字不可见的问题；去掉独立的更新时间与归属列（并入商品信息第二/三行），操作列不再被挤出屏。

## 类目 / 属性 / 规格 / 采集箱筛选扩充（2026-12-17 第二批）

- 类目树扩到 8 个一级 / 18 个二级 / 31 个叶子（新增 女装与服饰、美妆个护、母婴玩具、汽车摩托、宠物用品）；每个叶子类目至少 8 个属性，属性不足用通用选填池补齐（型号、主颜色、原产地、是否支持定制、上市时间、包装清单、材质、净重）。
- 属性控件补齐官方常见类型：`select`（可带 `allowOther` → 选“其他”后出现自定义输入，存储为 `其他：xxx`）、`multiselect`（多选 chips，逗号分隔存储）、`color`（色块单选）、`number`+单位、`textcount`、`date`、`bool`（开关）。支持 `dep:{id,in}` 属性依赖：依赖属性值不满足时自动隐藏且不参与必填校验（如 蓝牙耳机「是否支持无线充电」仅在 连接方式=蓝牙 5.3 / 2.4G 无线 时出现）。
- 规格打磨：颜色类规格每个规格值可设色块（`tier[].colors`），SKU 行展示色点；规格值支持前移/后移；每个维度最多 20 个值、组合 ≤60；SKU 行新增「规格图」（从草稿商品图选择，存于 `models[].image`）；SKU 编码校验格式（字母/数字/-/_，≤100 字符）。
- 采集箱列表：类目筛选改为三栏级联面板（点一级/二级按子树、点三级按叶子）；新增「未认领 / 未分配」「未分配店铺 / 已分配店铺」「排序（最近更新 / 名称 / SKU 数 / 总库存）」和“当前显示 N / M 条”；SKU 超过 2 个折叠为“+N 个 SKU”；从公共采集箱认领时自动带入来源商品主图。
- localStorage 升 `tengo.shopee.v7`，样式 `style.css?v=20261217-10`。

## 在线商品板块重做（2026-12-17 · 对齐 Open Platform 商品域）

- 顶部提供「字段权限与 API 矩阵」弹窗：① MTSKU / MPSKU 字段管理权限（类目/属性/品牌/重量尺寸/成色/SKU 仅全球商品；标题/描述/图片/价格/发货天数/状态共同管理；库存仅全球统一；物流仅店铺）；② 商家类型 → 接口链路（跨境已升级 CNSC/KRSC、跨境未升级、本土店、SIP 主店/附属店、3PF/FBS/PFF）。
- 店铺商品（MPSKU）tab：4 个统计卡 + 状态 tab（全部/在售/下架/售罄）+ 筛选（站点/店铺/店铺类型/来源）+ 表格（商品来源、店铺与类型标签、SKU 售价库存、状态、更新时间）；支持勾选后批量上架/下架/改价/改库存/删除，逐条模拟 product.unlist_item / update_price / update_stock / delete_item 并校验 price_limit。
- 已升级 CNSC 店铺商品：编辑弹窗库存只读（库存只走 global_product.update_stock，调 product.update_stock 会报错），价格可为单店覆盖（product.update_price）；「详情」弹窗展示该商家类型的接口与字段规则。
- 未升级/本土/SIP 店铺商品：支持 product.add_item 新建、编辑（update_item / update_price / update_stock）、上下架、删除；3PF 一店多运商品库存拆分展示「卖家仓 seller_stock / 官方仓 shopee_stock」，仅 seller_stock 可改。
- 全球商品（MTSKU）tab：统计卡（全球商品/已发布店铺商品/未发布草稿/发布异常目标）+ 状态 tab（全部/已发布/未发布/发布异常）；每行展示已发布店铺、item_id、发布失败原因；删除全球商品改为允许并提示级联删除（global_product.delete_global_item 会一并删除所有已发布 MPSKU），不再一刀切拦截。
- 「＋ 新建商品」改为链路选择弹窗：已升级 CNSC 的 merchant 只能新建全球商品（add_global_item → create_publish_task），未升级/本土/SIP 店铺直接新建店铺商品（product.add_item）。
- 种子数据增加类型演示：暮光生活馆（TH）标记 3PF PFF 一店多运并拆分库存；岛屿数码店（SG）标记 SIP 主店。

## 在线商品 v2：全球商品对在线商品（MPSKU）的增删改查 + 多站点发布（2026-12-17）

- 全球商品行升级：已发布站点用色块标签展示（MY · 在售 / PH · 在售 / 失败）；全球价下方展示已发布站点换算价；「管理」进入全球商品管理面板。
- 全球商品管理面板（弹窗）：
  - 统计卡：全球价（CNY）、SKU 数、全球库存（各站点共享）、已发布站点数。
  - 已发布店铺商品表（get_published_list）：站点/店铺/类型、item_id、task、本地售价、共享库存、状态；单店操作支持「改价/编辑」（product.update_price / update_item）、「上下架」（product.unlist_item）、「删除」（product.delete_item）；操作后自动刷新面板。
  - 发布异常列表、可发布站点（get_publishable_shop）预览、发布任务（publish_task）列表。
  - 底部「全球商品对在线商品（MPSKU）的操作」说明增（create_publish_task）/ 查（get_published_list）/ 改（update_global_* 同步 + product.* 单店）/ 删（单店 delete_item 或 delete_global_item 级联）。
- 多站点发布弹窗（publishModal 重做）：一次可勾选多个站点（每站点限 1 家店）；每行展示站点换算售价（全球价 × 汇率）、站点 price_limit 校验、共享库存、可发布/已发布/超区间状态；逐站点调用 create_publish_task；已发布站点提示可继续追加发布。
- 编辑全球商品同步预览：第 5 步发布预检下方列出已发布站点及保存后换算价、同步库存，超价格区间标记「仅同步标题/库存、保留原价」；保存后同步全部已发布站点（标题/描述/图片/库存 + 未超区间站点的价格），并返回全球商品管理面板。
- 种子数据对齐共享库存：G1001 的两个站点 MPSKU 库存 = 全球库存（220 / 160），G1002 = 300；localStorage 升级为 `tengo.shopee.v8`。

## 功能补齐（2026-12-17 第三批，权限后续统一做）

- 来源信息：商品数据增加来源平台（1688 / 淘宝 / TikTok Shop）与来源链接；草稿 `source` 记录 `platform / url / cost / productId / collectedAt`，采集箱操作列新增「来源」弹窗（可点开原始链接）；从公共采集箱认领时自动写入。
- 发布任务：失败原因改为可点击，打开「发布任务详情」弹窗（任务 / 商品 / 全球商品 / 目标店铺 / 操作人、当前预检未通过项、重新发布 / 查看店铺商品 / 编辑草稿资料）；发布记录新增「操作人」列与「详情」入口；种子任务补 `operator`。
- 商品模板：新增 `db.templates`（3 个种子模板，其中一个含属性与颜色规格）；编辑表单「销售资料」新增模板条（套用模板 / 存为模板）；模板管理 → 商品模板 列出模板并可删除；套用规则：品牌 / 重量 / 包裹尺寸 / 发货天数 / 保存状况 / 保修期 / 产地，模板类目与草稿一致时再套用属性与规格。
- 批量操作：新增「批量转交」（选成员，逐条写流转记录）与「批量套用模板」（跳过已发布草稿并提示）；批量区保持 批量发布 / 批量转交 / 批量套用模板 / 批量移除。
- 店铺视图：补「认领人 / 负责人」列、失败原因可点、操作列补「转交 / 记录」。
- 预检新增「SKU 行数与规格组合一致」校验，规格区新增「按规格重新生成 SKU」按钮；认领追加店铺也写操作记录。
- localStorage 升 `tengo.shopee.v8`，样式 `style.css?v=20261217-11`。

## 编辑逻辑与字段权限对齐 API（2026-12-17 · v2.1）

- 店铺商品编辑（openShopItemEdit / siSave）按 MPSKU 权限拆分并逐项对齐接口：
  - `product.update_item`：item_name（≤120）、description、days_to_ship（1–10）、logistic_info 物流渠道、cod 货到付款（仅 MPSKU）。
  - `product.update_price`：按 model_id 改价，逐 SKU 校验 price_limit。
  - `product.update_stock`：仅本地创建 / 未升级 / 本土 / SIP 可改 seller_stock（3PF 官方仓 shopee_stock 只读）；来自全球商品的 MPSKU 库存只读，提示走 global_product.update_stock。
  - 商品状态不再随表单保存，上下架走 `product.unlist_item`。
  - 已升级 CNSC 的 MPSKU 以只读区展示类目 / 品牌 / 重量尺寸 / 成色 / tier_variation / item_sku（仅 MTSKU 可改），并可跳转编辑全球商品。
  - 保存时做 dirty 检测，只记录/提示实际调用的接口（如仅改价只出现 update_price）。
- 全球商品编辑（openDraftForm / draftSave）按 MTSKU 权限对齐：
  - 顶部接口横幅：已发布显示 update_global_item / update_price / update_stock；未发布提示仅草稿、首次发布才 add_global_item。
  - 各分区明确标注仅 MTSKU（category_id、属性、brand、weight/dimension、condition、item_sku、tier_variation）与共同字段（标题 / 描述 / 图片 / 视频 / 发货天数 / 价格）。
  - 同步开关拆为两个：`dSyncInfo`（update_global_item，信息类）、`dSyncPrice`（update_price / set_sync_field，价格类）；库存共享始终同步（update_stock），同步预览逐站展示「信息同步 / 保留原价 / 超价格区间 / 共享库存」。
  - syncGlobalToShops 不再回写 MPSKU 的 item_sku；价格仅在价格同步开启且未超 price_limit 时换算覆盖；普通商品草稿保存时提示去「在线商品 → 店铺商品」修改。

## 发布流程：全球商品 → 发布到店铺 两段式（2026-12-17 · v2.2）

- 对齐 `global_product.add_global_item`（merchant 级，生成 global_item_id、不上架）→ `global_product.create_publish_task`（按店铺生成 publish_task_id）→ 轮询 `get_publish_task_result`（成功生成店铺商品 item_id，失败带原因）；未升级 / 本土 / SIP 店铺仍走 `product.add_item`，无全球商品层。
- `createGlobalItem(d)`：只创建全球商品并写操作记录，不产生任何发布任务；幂等（已有 global_item_id 直接复用），必须预检通过。
- 发布弹窗重做：分「第 1 步 全球商品」（未创建 → 将调用 add_global_item；已创建 → 显示 global_item_id、复用不重建）与「第 2 步 目标店铺」（勾选店铺、每站点 1 家、换算价 / price_limit、共享库存、不可选原因）；底部显示按钮：
  - 未创建全球商品：取消 /「仅创建全球商品（暂不上架）」/「创建全球商品并发布到所选店铺」；
  - 已创建：「创建发布任务」。
- 编辑页底部按钮：普通商品草稿「保存草稿 / 保存并去发布」；全球商品草稿未创建「保存草稿 / 创建全球商品 / 创建并发布到店铺」，已创建「保存草稿 / 保存并去发布」。
- 采集箱列表主按钮随状态切换：未通过预检「修复校验项」；未创建全球商品「创建并发布」；已创建未发布「发布到店铺」；部分失败 / 无更多可发站点「全球详情」；已发布且有可追加站点「追加店铺」；普通商品已发布「查看店铺商品」。
- 失败站点（targets 状态 失败 / 待核实）在发布弹窗中禁用并提示到「发布记录 / 任务详情 → 重新发布」，重试复用同一 global_item_id 与 target，不新建全球商品；`publishDraftToShops` 先确保全球商品存在再逐店建任务；批量发布同样先建全球商品。
- 预检新增「全球商品（global_item_id）」信息项（已创建 / 已发布站点数 / 尚未创建），不影响通过与否；采集箱目标列对未发布全球商品显示「Gxxxx 已创建 · 待发布到店铺」。
- 种子新增 D1006「POD 定制保温杯 450ml」（已完善、未创建全球商品、已认领 MY / PH 两店），默认排在采集箱第一行，主按钮为「创建并发布」，用于演示首次发布弹窗；每行次操作也补了「发布」入口。
- localStorage 升 `tengo.shopee.v10`，样式 `style.css?v=20261217-17`。

## 全球商品管理面板 v2.2：SKU 价格 / 库存的正确改法与交互（2026-12-17）

- 管理面板改为按站点、按 SKU 展示：本地售价（`global_model_id → model_id` 映射）与共享库存（只读）。
- 单店改价新增 `siPrice` / `siPriceSave`（弹窗只含 SKU 售价输入）：调 `product.update_price`，仅影响当前站点，受该店 `price_limit`。
- 共享库存新增 `globalStock` / `globalStockSave`：调 `global_product.update_stock`，按 `global_model_id` 同步所有已发布站点（3PF 同步重算 seller_stock）；不存在单店改库存。
- 全球商品保存同步按 `globalModelId` 重建各站点 model（新增补 model_id / 删除同步删除），不再按数组下标错位；种子 MPSKU model 补 `globalModelId`（storageKey → v9）。
- 面板内置「SKU 价格 / 库存怎么改（全球商品视角）」说明：单店改价、全球改价、共享库存、增删 SKU、单店改信息五类路径。

## 在线商品 v2.3：3PF / PFF 一店多运的库存口径（卖家库存 + Shopee 库存）

- 共享库存拆成两段：`seller_stock`（卖家库存，所有已发布站点共享、可改，`global_product.update_stock` 改的就是它）与 `shopee_stock`（Shopee 库存 / 3PF 本地仓，按店独立、只读）。总库存 = 卖家库存 + Shopee 库存。
- 种子 G1003 柔光阅读台灯：全球卖家库存 120；TH 暮光生活馆（PFF - 3PF Shop）MPSKU 为 卖家 120 + Shopee 60 = 180；其他未开 3PF 的站点只有卖家库存。
- 全球商品管理面板、改共享库存弹窗、单店改价弹窗：按站点显示“卖家库存 / Shopee 库存（只读）”，改共享库存弹窗增加“各站点总库存预览”（如 TH：150 + 60 = 210）。
- `syncGlobalToShops` / `globalStockSave`：3PF/PFF 店铺 `sellerStock = 全球库存`，`stock = sellerStock + shopeeStock`；普通店铺 `stock = 全球库存`。storageKey `tengo.shopee.v10`。

## 在线商品 v2.4：一个全球商品，多仓库存（location_id）——不同国家不同维护路径

- 数据模型：`warehouses=[{location_id:'CNZ',name:'中国跨境仓',kind:'cb'},{location_id:'TH000001Z',name:'泰国本地仓 A',kind:'local',site:'TH'}]`；店铺用 `locations` 字段声明绑定仓库（`stores[2].locations=['CNZ','TH000001Z']`，其余默认 `['CNZ']`）。
- 全球商品（MTSKU）每个 SKU：`loc:{CNZ:60, TH000001Z:120}`，`stock` = 各仓合计；`global_product.add_global_item` / `update_stock` 的 `seller_stock` 按 `{location_id, stock}` 数组口径。
- 店铺商品（MPSKU）每个 SKU：`locStocks` 只保存该店绑定仓库的库存（`shopVisibleLocs(s,g)`），`stock` 为绑定仓合计。种子：D1003 GM1003-1 `CNZ 60 + TH000001Z 120 = 180`，TH 8803001 `locStocks:{CNZ:60,TH000001Z:120}`；D1001/D1002 的 SKU 只有 `CNZ`。
- 全球商品草稿表单：SKU 库存列按仓库分别填（`.mLocStock`）；批量填充库存只作用于 CNZ。
- 全球商品管理面板：按站点显示该店绑定仓的库存分布（TH：中国跨境仓 60 + 泰国本地仓 A 120 = 180；MY/PH：中国跨境仓 220）；
- 「改多仓库存（按仓库）」弹窗：每个 SKU 一行，按仓库填库存（CNZ / TH000001Z），右侧实时预览各站点可见库存；保存写 `g.loc`、`g.stock` 合计，并把各店 `locStocks/stock` 按绑定仓重算（不再有“Shopee 库存只读”说法，3PF 本地仓是卖家可按 location 维护的库存；只有 Shopee 官方仓才是只读 shopee_stock）。
- `openShopItemEdit` / `sitePriceModal`：库存列显示该店绑定仓分布；`stockTxt` 列表展示多仓合计。storageKey `tengo.shopee.v11`。

## 采集箱多维度审计整改（2026-12-17 · v2.3）

按开发 / 产品 / 用户 / Shopee 官方 API 四维审计列出的 17 项问题已全部修复（数据版本 `tengo.shopee.v11`，`style.css?v=20261217-18`）：

- **勾选与批量作用域**：勾选只保留当前页可见草稿，筛选 / 翻页 / 切 tab 自动剔除隐藏项；批量条显示已选数量与「取消选择」；批量移除弹窗逐条列出可移除与不能移除（已创建全球商品 / 已有发布任务）的草稿。
- **字段边界预检**：发货天数 1–10 整数、重量 0–100kg、包装尺寸正整数 1–200（填了就必填校验）、保修期 0–1200 整数、全球商品货号 ≤100 字符、SKU 售价 >0 且最多 2 位小数、库存 ≥0 整数；本地图片 ≤10MB、视频 ≤30MB。
- **RESULT_UNKNOWN 查询路径**：种子 PT1004（D1002 → PH 橙光优选店）改为「待核实」；待核实只能「重新查询结果」（`get_publish_task_result`，模拟轮询后按校验 settle），确认失败后才允许「重新发布」，避免重复建 MPSKU。发布记录 / 任务详情 / 店铺视图三处入口一致；站点列表对「待核实」目标禁用并提示先查询。
- **操作日志补全**：认领创建草稿、移除草稿、批量移除、目标移除、复制草稿、发布重试（记次数 / 操作人）、重新查询、批量创建全球商品、批量分配店铺、批量导出、保存已创建全球商品的草稿（标注 `update_global_item` / `update_price` / `update_stock` 同步）均写入 `db.log`，流转记录可按草稿查看。
- **删除语义统一**：`canRemoveDraft(d)` = 未创建全球商品且没有任何发布任务 / 成功目标；已创建全球商品只能走在线商品 `delete_global_item`（级联删除）；已删除草稿的发布记录显示「草稿已删除」不再出现悬空编辑入口。
- **全球商品状态可见**：列表标签「未创建全球 / 已创建·未发布」+ 筛选「全球商品：未创建 / 已创建未发布 / 已发布 / 失败·待核实」。
- **认领去重**：同一 sourceProduct + merchant 已有全球商品草稿时，认领弹窗提示已有草稿并引导追加店铺；如坚持新建需勾选二次确认。
- **店铺视图补全**：未分配店铺 / 未创建全球商品草稿也有主操作（创建并发布 / 修复校验项 / 发布），不再只有编辑。
- **筛选 / 排序 / 分页 / 批量扩展**：新增来源平台、负责人、全球商品状态筛选；已应用筛选 chips 可单个移除 / 清空；排序支持升降序；每页 10 条分页；批量新增「创建全球商品 / 分配店铺 / 导出 CSV」；SKU 列展示来源成本与毛利率。
- **窄屏适配**：≤1380px 压缩采集箱表格并隐藏次要列（商品视图隐藏认领人；店铺视图隐藏站点 / 库存 / 认领人并固定列宽换行），1200px 窗口表格不再横向溢出。
- **其他**：弹窗自动聚焦首个可输入控件；`create_publish_task` 口径在发布弹窗中说明（按 `shop_id_list` 提交，Demo 为逐店展示/重试拆成每条任务记录）；`add_global_item` 失败路径可模拟（该 merchant 下店铺全部待授权时返回 `AUTH_TOKEN_INVALID` 提示）；当前操作人（`state.user`）持久化到 localStorage（`tengo.user`），刷新后保持上次选择的操作人。

## 批量发布：混合店铺类型分批执行（2026-12-17 · v2.4）

同一批勾选的草稿可能包含不同链路，不能按草稿类型一刀切：先按「草稿 × 目标店铺」拆执行项，再分组执行。

**链路判定（`shopPipeline`）**：已升级 CNSC 的全球商品店铺 → `global` 链路（merchant 级 `add_global_item` → `create_publish_task(global_item_id + shop_id_list)` → `get_publish_task_result`）；未升级 / 本土 / SIP 店铺 → `product` 链路（shop 级 `product.add_item`）；3PF / 本地仓只影响库存字段，不改变链路。

**批量发布弹窗（`batchPublishPlan`）改为三组**：
- A 组 · 全球链路：按草稿所属 merchant 分组，每份显示「新建 add_global_item / 复用 global_item_id」+ 目标店铺清单（即 `shop_id_list`）+ 任务数；全球商品只能属于一个 merchant，不同 merchant 各自建 global_item。
- B 组 · 普通商品链路：每份草稿 × 绑定店铺，走 `product.add_item`，不创建全球商品；未升级 / 本土 / SIP 都归这里。
- C 组 · 跳过：预检未通过 / 无可发布店铺（附原因）/ merchant 未授权 / 店铺待授权 / 售价超区间 / 待核实未查询等。
- 汇总条：「X 份可发布 · 创建 Y 个全球商品 · 提交 Z 个发布任务（A + B）· 跳过 N 份」。

**执行与隔离**：`batchPublishConfirm` 先对 A 组逐 merchant 创建全球商品（单份失败只跳过该草稿，不影响其他 merchant 和 B 组），再分别创建 A 组 `create_publish_task` / B 组 `product.add_item` 任务，统一 `kickTasks` 轮询。`createTaskForDraft` 增加链路守卫（全球草稿不能发未升级店、普通草稿不能发已升级店），任务记录新增 `pipeline` / `shopType` / `merchantId` 快照；发布记录、任务详情、完成提示都标注「全球链路 / 普通链路」。

**其他**：批量创建全球商品、批量分配店铺对普通商品/本土/SIP 草稿给出「无需全球商品 / 无需分配店铺」的跳过说明；批量导出新增「发布链路」列；种子 PT1001–PT1005 补 `pipeline:'global'`（数据版本 `tengo.shopee.v12`，`style.css?v=20261217-19`）。

## 在线商品 v2.5：采集箱审计整改 + 用官方 API 能力做足校验（2026-12-17）

> 边界：公共采集/选品/采集箱（workspace.js / 选品市场）属于公共支撑，不在本轮整改范围；本模块只对「进入 Shopee 采集箱后的草稿 → 全球商品 → 发布任务 → MPSKU」负责。

### 已修缺陷
- **搜索即时筛选**：`input[data-q]` 输入 180ms 防抖即筛选（支持中文 IME composition），重绘后焦点与光标回到搜索框；覆盖采集箱 / 在线商品 / 发布记录。
- **单条移除确认**：`draftRemove` 先弹确认框（说明不可恢复、Shopee 侧未创建商品），`draftRemoveConfirm` 才删除；批量移除仍走原确认弹窗。
- **复制草稿来源**：副本 `source={type:'本地新建',productId:null,copiedFrom:原草稿ID}` 且 `sourceProduct=null`，不再污染来源弹窗与认领去重。
- **草稿多仓只显示本 merchant 绑定仓**：新增 `merchantLocIds(m)` / `draftLocIds(d)`；D1006（M1001 只有 CNZ）只渲染 CNZ，D1003（M1002 有 TH PFF 店）渲染 CNZ + TH000001Z；`globalStockModal / globalStockSave` 同样按 merchant 过滤。
- **标准草稿目标列补状态**（待发布 / 发布中 / 成功 / 失败 / 编辑中）；`eligibleTargets` 对 standard 的禁用原因区分“已发布成功 / 已有发布任务 / 待授权”。
- **不再自动接管**：编辑/保存/发布他人负责的草稿不改 `assignee`，打开时提示“以协作者身份编辑”；负责人变更只通过「转交」。
- **字段上限统一**：采集箱表单与预检 `item_name ≤120`、`description ≤3000`（与店铺商品编辑一致）；品牌下拉显示 `brand_id`。
- **save() 配额保护**：localStorage 超限不再抛未捕获异常，改为提示；storageKey 升到 `tengo.shopee.v12`。
- 认领弹窗“暂无可追加店铺”文案修正（原“站点已用完”不准确）。

### 用官方 API 限制做的预检/校验（本机模拟接口返回值）
- `global_product.get_global_item_limit`：新建全球商品时校验 merchant 的 `global_item_limit`（已用 / 上限）；每个 SKU 多仓合计 ≤ `stock_limit`。
- `product.get_item_limit`：发布目标店铺的 `item_limit`（已上架 / 上限，新发布 +1 校验）。
- 多仓 + 活动预留：目标店铺 `reservedStock`（演示值 MY 50 / PH 50 / TH 150）要求该店绑定仓的 SKU 库存合计 ≥ 预留；不满足时预检失败并提示绑定仓。
- 数据：`merchantLimits={M1001:{globalItemLimit:5000,stockLimit:10000},M1002:{globalItemLimit:3000,stockLimit:10000}}`；`stores[i].itemLimit / reservedStock`。

## 模板管理重做：两类资产 × 4 个 Tab（2026-12-17）

> 取代上文第三批中「商品模板只有列表 + 删除」的旧描述；数据版本 `tengo.shopee.v12`，样式 `style.css?v=20261217-22`。

### 菜单层级
`商品管理` 下顺序保持：采集箱 · 在线商品 · 发布记录 · **模板管理**。模板管理页右上角常驻「字段权限与 API 矩阵」入口（原有全局弹窗），页头说明「两类资产」：
- **本地模板**（商品 / 物流 / 定价）：Shopee Open Platform 没有模板级 API，模板只存在 Tengo 本地 `db.templates`，套用只写回草稿字段，不回写已发布商品；真正提交仍走 `global_product.add_global_item / update_global_item`、`product.add_item / update_item`。
- **平台侧尺码表模板**：Shopee 卖家中心创建，只能只读同步，不能在 Tengo 新建；本地店铺（非跨境）才能把模板设成类目默认。

### 数据模型（data.js）
- `db.templates[]` 新增 `type`（product / logistics / pricing）、`status`（active / disabled）、`version`、`scope{categoryId, categoryName, shopIdxs}`；种子 TPL1–TPL3 商品、TPL4–TPL5 物流、TPL6–TPL7 定价。
- `sizeChartRules={100011:{mandatory:true},100022:{mandatory:true},100023:{mandatory:false},100024:{mandatory:false}}` 与 `sizeChartLimit(categoryId, store)`：返回 `supported / image / template / mandatory`，`template` 仅 `type==='本土店'` 为 true（跨境店与全球商品只能用图片 `size_chart`）。
- `db.sizeCharts[]`（seedSizeCharts，5 条 SC1001–SC1005，挂在店铺 0/2/5，含 `sizeChartId / categoryId / metrics / rows / unit / syncedAt / isDefault`）与 `db.scSync{}` 同步时间；`state` 新增 `fTplShop / fTplState`。

### 4 个 Tab 的行为（business.js → templateCenter）
1. **商品模板**：列表 7 列（模板/更新 · 适用类目/店铺 · 字段摘要 · 规格/属性 · 可套用草稿 · 状态 · 操作）。字段 = 品牌 / 重量 / 包裹尺寸 / 发货天数 / 保存状况 / 保修期 / 产地；绑定类目时再带类目属性与规格；作用域 = 适用类目 × 适用店铺（不勾店铺 = 全部店铺）。操作：编辑 / 复制 / 停用·启用 / 删除；右上「＋ 新建商品模板」。编辑弹窗可升级为「带类目属性与规格」并勾选店铺。
2. **尺码表模板**（平台同步）：4 张统计卡（当前范围模板数 / 已设类目默认 / 被草稿引用 / 支持模板尺码表的店铺）+ API 口径横幅 + 店铺筛选 +「同步平台尺码表」。列表 6 列：尺码表模板/同步时间 · 站点/店铺 · 类目·是否必填（`size_chart_mandatory`）· 度量项/尺码行 · 类目默认/被引用 · 操作（查看 / 设为类目默认·取消默认，仅本土店）。「查看」弹窗展示 `size_chart_detail` 的度量项与尺码行。尺码表 API：`global_product.get_size_chart_list(category_id)` / `get_size_chart_detail`，本地店铺走 `product.get_size_chart_list`；支持/必填看 `get_global_item_limit` / `product.get_item_limit` 的 `size_chart_limit`；提交写入 `size_chart_info{size_chart, size_chart_id}`，两者都填只保留模板，移除传 `size_chart_id=0`；旧 `product.update_size_chart` 已下线，不再单独调用。
3. **物流模板**（本地）：字段只保存商品侧重量 `weight` / 包裹尺寸 `dimension` / 发货天数 `days_to_ship`；物流渠道 `logistic_info` 与 COD 是 MPSKU 级参数，在「在线商品 → 店铺商品 → 编辑」用 `product.update_item` 设置。API 说明只引用 `logistics.get_channel_list / logistics.get_shipping_parameter`。
4. **定价模板**（本地）：公式「全球价 CNY = 采购成本 × 加价倍数」，取整方式 `int / 2 位小数`；「试算」弹窗按采购成本换算各站点币种并估算平台费用（`platformRates={txn:.02,service:.025}`）；套用后改写草稿 SKU 全球价，保存/发布按 `price_limit` 校验。

### 套用链路
- 采集箱「批量套用模板」与编辑页「套用模板」都先弹出 **差异预览**（tplPreviewModal：字段 / 当前值 / 模板值 / 结果），可选「仅补空白」或「覆盖已填」；作用域不命中的草稿列出跳过原因（`TPL_RES_TXT`）。
- 批量套用完成后弹出结果明细：成功 / 跳过（已发布 / 作用域不符 / 无变化）逐条列明，不再只给一句 toast。
- 编辑页「销售资料」新增**尺码表**字段（`#dSizeChart`）：全球商品与跨境店只能选图片尺码表并提示缺失无法发布；本土店可选平台模板尺码表（按类目默认自动带出 `tpl:SCxxxx`，也可手动选图片）；`readDraftForm` 写回 `editing.sizeChart`；预检在类目属性后新增尺码表必填校验。

### 交互与样式
- `modal / openFormDlg` 打开前先关闭已开 dialog，避免二次 `showModal` 抛错；重绘后恢复模板搜索框焦点（`_tplFocus`）；`#calcCost` 输入实时重算定价试算 `#calcOut`；模板搜索 180ms 防抖（独立 `state.fTplQ`）。
- 模板相关表格统一包 `.tplTbl`（允许换行、状态标签不折行），1440 宽度下 7 列完整可见不横向滚动；`.apiBanner span b` 改内联，API 名不再各占一行。

## 在线商品 v2.6：范围口径 + 批量编辑 / 批处理进度 + 站点本地化（2026-12-17）

- **范围口径（顶部主体 / 市场 / 店铺筛选）**：全球商品草稿仍按 merchant 归属出现在列表，但「目标店铺与状态」列只展示当前范围内的目标店，其余折叠为「+N 个其他范围目标（MY / PH…）」；若全部目标都不在当前范围，显示「N 个目标店铺不在当前筛选范围」。店铺视图只展开当前范围内的目标店行（范围外显示「目标不在当前范围」）。
- **批量改价（`batchPrice` / `batchPriceDo`）**：选中草稿所有 SKU 的全球售价（CNY）统一设为目标价或按比例调整（四舍五入 2 位，结果 ≤0 的草稿跳过并列失败原因）；只改本机草稿，保存 / 同步时按 `global_product.update_price`（已发布站点、受价格同步开关）或 `product.update_price`（普通商品）提交。
- **批量改库存（`batchStock` / `batchStockDo`）**：统一覆盖选中草稿的 **中国跨境仓 CNZ** 库存（普通商品草稿直接设库存），本地仓不动；校验多仓合计 ≤ `stock_limit`，超限草稿跳过并说明。
- **批处理进度面板（`runBatchJob` / `batchJob`）**：批量创建全球商品改为串行队列执行，采集箱顶部显示进度条、成功 / 失败计数和失败清单（可关闭）；`batchPublishConfirm` 使用现有多段计划（A 组全球链路 + B 组普通商品）逻辑不变。真实后端应替换为限流 / 重试 / 断点续跑。
- **站点本地化（标题 / 描述）**：草稿表单新增「6 站点本地化」，按目标 / 已分配店铺逐店填写本地标题与描述（显示站点语言 `stores[i].lang`，留空 = 平台自动翻译）。预检校验本地标题 ≤120、描述 ≤3000；发布成功时 `createShopItem` 用本地标题 / 描述写入该店 MPSKU（`localized:true`，对应发布后 `product.update_item`），不影响全球商品与其他站点；发布弹窗店铺列显示「本地标题：已填 / 自动翻译」。
- 站点语言：MY 马来语 / 英语，PH 英语，TH 泰语，SG 英语 / 中文，VN 越南语；storageKey 升到 `tengo.shopee.v13`。

## 演示数据扩充：多店铺类型 / 多链路 / 多状态（2026-12-17 · v2.5）

- **商品与素材**：新增 4 个来源商品（便携蓝牙音箱 1688、20000mAh 移动电源 TikTok Shop、法式碎花连衣裙 1688、纯棉圆领女士T恤 1688），素材库新增 5 张图片 + 1 个视频（`img_speaker_1/2`、`img_power_1`、`img_dress_1`、`img_tshirt_1`、`vid_speaker_1`）。
- **草稿扩至 15 份（D1001–D1015）**，覆盖：
  - 编辑中 2：D1004（缺类目/主图）、D1014（连衣裙缺属性/尺码表/品牌/主图）；
  - 待发布 6：D1006（未创建全球，MY 2 店）、D1005（SG 普通商品）、D1007（已创建 G1004 未发布）、D1009（M1002 移动电源待建全球）、D1015（SG 未升级店普通草稿）、D1010（VN 本土店 T 恤）；
  - 部分失败 2：D1002（含待核实 PT1004）、D1013（MY 成功 + PH 失败 PT1010，可重试）；
  - 发布失败 1：D1008（M1002 蓝牙音箱 PT1006 `CREATE_PUBLISH_TASK_FAILED`，可重试）；
  - 已发布 4：D1001、D1003、D1012（M1002 T 恤 → TH）、D1011（VN 本土店背包 → PT1007 普通链路）。
  - 认领人 / 负责人覆盖 Miles、Nina、Leo 三人，来源平台覆盖 1688 / TikTok Shop / 公共采集 / 本地新建。
- **店铺商品 9 条**：新增 `8801002`（MY 蓝鲸数码 G1007 蓝牙音箱，CNZ 仓库存 80）、`8803002`（TH 暮光生活馆 G1006 T 恤，库存 200）；`8809001` 归位为 D1011 已发布目标商品。
- **发布任务 10 条（PT1001–PT1010）**：补齐既有成功任务的 `itemId`，新增 `PT1006`（失败）、`PT1007`（普通链路成功，本土店）、`PT1008`/`PT1009`（成功）、`PT1010`（失败），发布记录列表按更新时间倒序展示，失败任务置顶可点开详情并重试。
- **流转日志 10 条**：预置认领、套用模板、创建全球商品、转交等操作记录，操作日志 / 草稿记录开箱即有内容。
- `storageKey` 升级为 `tengo.shopee.v13`，`style.css?v=20261217-20`。

### 库存修改入口（v2.6 补充）
- 采集箱「批量改库存」对已发布成功的全球草稿改为**立即同步**：`syncGlobalToShops(d,{info:false,price:false})` 按各店绑定仓重算 MPSKU 的 `locStocks/stock`（等价 `global_product.update_stock`），不再需要再打开草稿保存；未发布草稿仍只改本机草稿。

### v2.7 职责边界：采集箱只做「未发布草稿」，在线商品负责「已上线维护」
- 采集箱草稿表单的库存只保留 **单一「初始库存 · 中国跨境仓 CNZ」**（首次发布时写入 `add_global_item` 的 seller_stock）；3PF 本地仓等多仓库存在「在线商品 → 全球商品 → 改多仓库存（按仓库）」按 `location_id` 维护。
- 已发布上线的全球商品在采集箱不再提供「编辑 / 发布」，主操作改为「在线商品管理」→ 跳在线商品·全球商品并打开全球详情（改价 / 改多仓库存 / 编辑资料 / 站点操作都在那里）。
- 采集箱「批量改价 / 批量改库存」只作用于未发布草稿；勾选已上线商品会被跳过并在结果里提示去在线商品修改。
- 修正 D1003 种子属性（光源类型 = LED、调光方式 = 触控），storageKey → `tengo.shopee.v14`。

### v2.7.1 改库存入口显性化
- 全球详情头部按钮改名并高亮为「改库存（按仓库）」，并加一行提示；每个已发布站点行操作新增「改库存」（打开按仓库弹窗）；全球商品列表行、店铺商品列表行（全球来源）、店铺商品编辑弹窗（全球来源只读区）均新增「改库存」入口。
- 改多仓库存弹窗底部补「返回全球详情」按钮（存在全球详情上下文时）。

## 商品管理模块审计与模板升级（2026-12-17 下午）

详见同目录 `商品管理审计报告-20261217.md`；自动化脚本在 `qa/`，`bash qa/run.sh all` 一键回归（全量按钮点击 1090 + 弹窗按钮 1344 零异常；端到端闭环 14/14；模板回归 14/14）。要点：
- 修复认领弹窗勾选「确认再新建」后确认失效（dupOk 被当成店铺解析）；
- 新建模板不再提前写入 db，取消 / 关闭不残留空模板；
- 商品模板新建 / 编辑改为类目级完整商品表单（复用采集箱编辑页组件，无校验、无预检；只要求模板名称 + 类目；图片视频不入模板）；模板与「存为模板」都保存标题、描述、SKU 预设，差异预览新增商品名称 / 商品描述；
- 尺码表 API 口径更正：已升级 CNSC 跨境店（含全球商品）可用 CBSC 模板 `size_chart_id` 并可设类目默认（按 merchant）；未升级跨境店仅图片 `size_chart`；
- 定价模板升级为完整公式（成本项 + 四项费率 + 目标毛利率 / 利润额 + 折扣预留 + 4 种取整），试算与套用共用 `pricingFormula`，旧倍数模板兼容；
- 静态资源版本 `?v=20261217-25`。
