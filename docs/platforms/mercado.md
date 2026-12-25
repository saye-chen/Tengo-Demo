# 美客多 平台开发文档

> 所属系统：[Tengo 多平台运营系统](../../README.md)。本文描述 美客多 平台的经营模式、业务流程与接口口径；接口名以平台官方文档为准，接入前须核对。

## 1. 平台概况

| 项 | 说明 |
| --- | --- |
| 经营模式 | 多店运营型 · 本地化经营 + 卖家信誉 / 客户运营 |
| 本地存储键 | `tengo.mercado.v1`（与其他平台隔离） |
| 展示币种 | MXN MX$ |
| 路由数 | 21 条（7 个一级模块） |
| 页面接口文档覆盖 | 21 / 21（每页右下角 `API` 按钮） |
| 代码目录 | `js/platforms/mercado/` |
| 样式 | `css/platform.css` |
| 模块定义 | `js/platforms/mercado/platform.js` 描述符 `window.TENGO_PLAT.mercado`（早于 `navigation.js` 加载） |

## 2. 经营模式与核心业务对象

- **经营模式**：多店运营型 —— 本地化经营，站点覆盖墨西哥（MX）/ 巴西（BR）/ 智利（CL）；独有运营抓手是**卖家信誉（Reputation）**与**客户运营（买家问答 / 评价 / 会话）**。5 家店铺（4 已授权 + 1 待授权），店铺级授权，展示币种 MXN。
- **核心对象**：刊登商品（`MLP-`，含变体 / 品质）、草稿与发布任务、模板、平台活动 / 卖家促销 / 优惠券、广告活动、买家问答、评价、会话、订单（`logisticType`：`custom` / `fulfillment` / `cross_docking` / `drop_off`）、退货、结算与对账、店铺信誉 `rep{level, score, claims, late, cancel}`。
- **一等模块（7）**：经营概览（经营看板 / 商品分析 / 流量分析 / 卖家信誉）· 商品管理（采集箱 / 在线商品 / 发布记录 / 模板管理）· 营销活动（平台活动 / 卖家促销 / 优惠券）· 广告投放 · 客户运营（买家问答 / 评价管理 / 会话）· 订单与履约（订单 / 发货 / 退货）· 财务对账（财务概览 / 结算 / 对账）。

## 3. 特有流程与限制

- **卖家信誉**：由投诉率、延迟发货率、取消率决定信誉颜色（绿色 / 黄色 / 橙色）；经营看板与卖家信誉页直接展示，信誉低于阈值时提示优先整改履约。
- **Mercado Envíos 履约**：订单按 `logisticType` 区分自发货（`custom`）、平台仓履约（`fulfillment`）、跨境转运（`cross_docking`）、投递点（`drop_off`）；发货交接 / 退货复用 `pkFul*`（`mlFlow`）。
- **客户运营**：买家问答（未回答优先）、评价管理（低分跟进）、会话（待回复优先），与经营看板「未回答问答」同源。
- **数据层**：描述符 `window.TENGO_PLAT.mercado`，`data.js` 使用 `pkLoad('tengo.mercado.v1', mlDefaults(), fix)`；`pages.js` 注册 `PLAT_DO.mercado`。

### 能力分级与限制

| 分级 | 说明 |
| --- | --- |
| 官方 API（接口名待核对） | Mercado Libre API：商品 / 刊登、订单、Mercado Envíos、问答 / 评价、广告、结算等接口按模块占位，接入前须按官方文档核对 |
| Tengo 自研 | 卖家信誉看板、客户运营工作台、促销 / 优惠券管理、批量交接与退货 |
| Demo 模拟 | 全部为本地虚构样本（`tengo.mercado.v1`），信誉与履约数据为演示口径 |

## 4. 模块 × 页面 × 接口对照

> 由页面内置接口文档（`js/platforms/mercado/api-docs.js`）整理：**功能 → 接口 / 自研逻辑 → 说明**；授权 / 链路为该页接口范围。

### 经营概览

| 页面 | 路由 id | 核心文件 | 授权 / 链路 |
| --- | --- | --- | --- |
| 经营看板 | `mercado/经营概览/经营看板` | `js/platforms/mercado/pages.js` | 店铺级授权（OAuth 店铺令牌） |
| 商品分析 | `mercado/经营概览/商品分析` | `js/platforms/mercado/pages.js` | 店铺级授权（OAuth 店铺令牌） |
| 流量分析 | `mercado/经营概览/流量分析` | `js/platforms/mercado/pages.js` | 店铺级授权（OAuth 店铺令牌） |
| 卖家信誉 | `mercado/经营概览/卖家信誉` | `js/platforms/mercado/pages.js` | 店铺级授权（OAuth 店铺令牌） |

#### 经营看板（`mercado/经营概览/经营看板`）

页面为本地演示数据，不发起真实请求；接口口径接入开发前核对。

- **成交金额 / 订单数** → `订单列表（接口名待按 Mercado Libre 官方文档核对）`；由订单数据同源汇总
- **广告花费 / ROAS** → `广告报表（接口名待按 Mercado Libre 官方文档核对）`；与广告投放 7 天口径同源
- **自研 / 本地逻辑**：演示数据存 localStorage tengo.mercado.v1，由 js/platforms/mercado/data.js 生成

#### 商品分析（`mercado/经营概览/商品分析`）

页面为本地演示数据，不发起真实请求；接口口径接入开发前核对。

- **销量 / GMV / Listing 质量** → `商品列表（接口名待按 Mercado Libre 官方文档核对）`；由订单与商品同源汇总
- **自研 / 本地逻辑**：演示数据存 localStorage tengo.mercado.v1，由 js/platforms/mercado/data.js 生成

#### 流量分析（`mercado/经营概览/流量分析`）

页面为本地演示数据，不发起真实请求；接口口径接入开发前核对。

- **曝光 → 点击 → 成交漏斗** → `商品访问数据（接口名待按 Mercado Libre 官方文档核对）`；演示口径按商品聚合
- **自研 / 本地逻辑**：演示数据存 localStorage tengo.mercado.v1，由 js/platforms/mercado/data.js 生成

#### 卖家信誉（`mercado/经营概览/卖家信誉`）

页面为本地演示数据，不发起真实请求；接口口径接入开发前核对。

- **信誉等级与指标** → `卖家信誉（接口名待按 Mercado Libre 官方文档核对）`；投诉率 / 延迟发货率 / 取消率决定信誉颜色
- **自研 / 本地逻辑**：演示数据存 localStorage tengo.mercado.v1，由 js/platforms/mercado/data.js 生成

### 商品管理

| 页面 | 路由 id | 核心文件 | 授权 / 链路 |
| --- | --- | --- | --- |
| 采集箱 | `mercado/商品管理/采集箱` | `js/platforms/mercado/pages.js` | 店铺级授权（OAuth 店铺令牌） |
| 在线商品 | `mercado/商品管理/在线商品` | `js/platforms/mercado/pages.js` | 店铺级授权（OAuth 店铺令牌） |
| 发布记录 | `mercado/商品管理/发布记录` | `js/platforms/mercado/pages.js` | 店铺级授权（OAuth 店铺令牌） |
| 模板管理 | `mercado/商品管理/模板管理` | `js/platforms/mercado/pages.js` | 店铺级授权（OAuth 店铺令牌） |

#### 采集箱（`mercado/商品管理/采集箱`）

页面为本地演示数据，不发起真实请求；接口口径接入开发前核对。

- **创建 / 编辑 / 发布草稿** → `商品创建 / 更新（接口名待按 Mercado Libre 官方文档核对）`；发布生成发布任务
- **自研 / 本地逻辑**：演示数据存 localStorage tengo.mercado.v1，由 js/platforms/mercado/data.js 生成

#### 在线商品（`mercado/商品管理/在线商品`）

页面为本地演示数据，不发起真实请求；接口口径接入开发前核对。

- **改价 / 改库存 / 上下架** → `商品更新（接口名待按 Mercado Libre 官方文档核对）`、`库存更新（接口名待按 Mercado Libre 官方文档核对）`；店铺级操作
- **自研 / 本地逻辑**：演示数据存 localStorage tengo.mercado.v1，由 js/platforms/mercado/data.js 生成

#### 发布记录（`mercado/商品管理/发布记录`）

页面为本地演示数据，不发起真实请求；接口口径接入开发前核对。

- **任务查询 / 重新发布** → `发布任务查询（接口名待按 Mercado Libre 官方文档核对）`；四态：处理中 / 成功 / 失败 / 待核实
- **自研 / 本地逻辑**：演示数据存 localStorage tengo.mercado.v1，由 js/platforms/mercado/data.js 生成

#### 模板管理（`mercado/商品管理/模板管理`）

页面为本地演示数据，不发起真实请求；接口口径接入开发前核对。

- **模板启停** → —（无直接接口）；本地模板，商品模板引用物流 / 定价模板
- **自研 / 本地逻辑**：演示数据存 localStorage tengo.mercado.v1，由 js/platforms/mercado/data.js 生成

### 营销活动

| 页面 | 路由 id | 核心文件 | 授权 / 链路 |
| --- | --- | --- | --- |
| 平台活动 | `mercado/营销活动/平台活动` | `js/platforms/mercado/pages.js` | 店铺级授权（OAuth 店铺令牌） |
| 卖家促销 | `mercado/营销活动/卖家促销` | `js/platforms/mercado/pages.js` | 店铺级授权（OAuth 店铺令牌） |
| 优惠券 | `mercado/营销活动/优惠券` | `js/platforms/mercado/pages.js` | 店铺级授权（OAuth 店铺令牌） |

#### 平台活动（`mercado/营销活动/平台活动`）

页面为本地演示数据，不发起真实请求；接口口径接入开发前核对。

- **活动报名** → `平台活动（接口名待按 Mercado Libre 官方文档核对）`；Hot Sale / Buen Fin 等平台大促
- **自研 / 本地逻辑**：演示数据存 localStorage tengo.mercado.v1，由 js/platforms/mercado/data.js 生成

#### 卖家促销（`mercado/营销活动/卖家促销`）

页面为本地演示数据，不发起真实请求；接口口径接入开发前核对。

- **新建 / 结束促销** → `卖家促销（接口名待按 Mercado Libre 官方文档核对）`；折扣 / 满减
- **自研 / 本地逻辑**：演示数据存 localStorage tengo.mercado.v1，由 js/platforms/mercado/data.js 生成

#### 优惠券（`mercado/营销活动/优惠券`）

页面为本地演示数据，不发起真实请求；接口口径接入开发前核对。

- **新建 / 停用优惠券** → `优惠券（接口名待按 Mercado Libre 官方文档核对）`；满减 / 无门槛券
- **自研 / 本地逻辑**：演示数据存 localStorage tengo.mercado.v1，由 js/platforms/mercado/data.js 生成

### 广告投放

| 页面 | 路由 id | 核心文件 | 授权 / 链路 |
| --- | --- | --- | --- |
| 广告投放 | `mercado/广告投放` | `js/platforms/mercado/pages.js` | 店铺级授权（OAuth 店铺令牌） |

#### 广告投放（`mercado/广告投放`）

页面为本地演示数据，不发起真实请求；接口口径接入开发前核对。

- **广告列表 / 新建 / 暂停恢复 / 调预算** → `Mercado Ads 广告管理（接口名待按 Mercado Libre 官方文档核对）`、`广告报表（接口名待按 Mercado Libre 官方文档核对）`；商品广告 / 品牌广告
- **自研 / 本地逻辑**：演示数据存 localStorage tengo.mercado.v1，由 js/platforms/mercado/data.js 生成

### 客户运营

| 页面 | 路由 id | 核心文件 | 授权 / 链路 |
| --- | --- | --- | --- |
| 买家问答 | `mercado/客户运营/买家问答` | `js/platforms/mercado/pages.js` | 店铺级授权（OAuth 店铺令牌） |
| 评价管理 | `mercado/客户运营/评价管理` | `js/platforms/mercado/pages.js` | 店铺级授权（OAuth 店铺令牌） |
| 会话 | `mercado/客户运营/会话` | `js/platforms/mercado/pages.js` | 店铺级授权（OAuth 店铺令牌） |

#### 买家问答（`mercado/客户运营/买家问答`）

页面为本地演示数据，不发起真实请求；接口口径接入开发前核对。

- **回答买家提问** → `问答管理（接口名待按 Mercado Libre 官方文档核对）`；未回答影响转化与信誉
- **自研 / 本地逻辑**：演示数据存 localStorage tengo.mercado.v1，由 js/platforms/mercado/data.js 生成

#### 评价管理（`mercado/客户运营/评价管理`）

页面为本地演示数据，不发起真实请求；接口口径接入开发前核对。

- **回复评价** → `评价管理（接口名待按 Mercado Libre 官方文档核对）`；商品评价与卖家回复
- **自研 / 本地逻辑**：演示数据存 localStorage tengo.mercado.v1，由 js/platforms/mercado/data.js 生成

#### 会话（`mercado/客户运营/会话`）

页面为本地演示数据，不发起真实请求；接口口径接入开发前核对。

- **发送消息** → `买家消息（接口名待按 Mercado Libre 官方文档核对）`；售前 / 售后会话
- **自研 / 本地逻辑**：演示数据存 localStorage tengo.mercado.v1，由 js/platforms/mercado/data.js 生成

### 订单与履约

| 页面 | 路由 id | 核心文件 | 授权 / 链路 |
| --- | --- | --- | --- |
| 订单 | `mercado/订单与履约/订单` | `js/platforms/mercado/pages.js` | 店铺级授权（OAuth 店铺令牌） |
| 发货 | `mercado/订单与履约/发货` | `js/platforms/mercado/pages.js` | 店铺级授权（OAuth 店铺令牌） |
| 退货 | `mercado/订单与履约/退货` | `js/platforms/mercado/pages.js` | 店铺级授权（OAuth 店铺令牌） |

#### 订单（`mercado/订单与履约/订单`）

页面为本地演示数据，不发起真实请求；接口口径接入开发前核对。

- **订单列表 / 详情** → `订单列表（接口名待按 Mercado Libre 官方文档核对）`；物流方式 Mercado Envíos / 自发货
- **自研 / 本地逻辑**：演示数据存 localStorage tengo.mercado.v1，由 js/platforms/mercado/data.js 生成

#### 发货（`mercado/订单与履约/发货`）

页面为本地演示数据，不发起真实请求；接口口径接入开发前核对。

- **发货 / 批量发货** → `订单发货（接口名待按 Mercado Libre 官方文档核对）`；履约责任按演示模式判断，交接后等待揽收。接口权限与市场资格待核。
- **自研 / 本地逻辑**：演示数据存 localStorage tengo.mercado.v1，由 js/platforms/mercado/data.js 生成

#### 退货（`mercado/订单与履约/退货`）

页面为本地演示数据，不发起真实请求；接口口径接入开发前核对。

- **同意 / 拒绝退货** → `退货管理（接口名待按 Mercado Libre 官方文档核对）`；同意退货后等待收货，平台退款回执与退件签收分开。未授权场景不提交。
- **自研 / 本地逻辑**：演示数据存 localStorage tengo.mercado.v1，由 js/platforms/mercado/data.js 生成

### 财务对账

| 页面 | 路由 id | 核心文件 | 授权 / 链路 |
| --- | --- | --- | --- |
| 财务概览 | `mercado/财务对账/财务概览` | `js/platforms/mercado/pages.js` | 店铺级授权（OAuth 店铺令牌） |
| 结算 | `mercado/财务对账/结算` | `js/platforms/mercado/pages.js` | 店铺级授权（OAuth 店铺令牌） |
| 对账 | `mercado/财务对账/对账` | `js/platforms/mercado/pages.js` | 店铺级授权（OAuth 店铺令牌） |

#### 财务概览（`mercado/财务对账/财务概览`）

页面为本地演示数据，不发起真实请求；接口口径接入开发前核对。

- **结算汇总** → `结算报表（接口名待按 Mercado Libre 官方文档核对）`；交易额 / 平台费用 / 净结算
- **自研 / 本地逻辑**：演示数据存 localStorage tengo.mercado.v1，由 js/platforms/mercado/data.js 生成

#### 结算（`mercado/财务对账/结算`）

页面为本地演示数据，不发起真实请求；接口口径接入开发前核对。

- **结算单列表 / 明细** → `结算单（接口名待按 Mercado Libre 官方文档核对）`；按账期与店铺汇总
- **自研 / 本地逻辑**：演示数据存 localStorage tengo.mercado.v1，由 js/platforms/mercado/data.js 生成

#### 对账（`mercado/财务对账/对账`）

页面为本地演示数据，不发起真实请求；接口口径接入开发前核对。

- **核销差异** → `账单明细（接口名待按 Mercado Libre 官方文档核对）`；应结 vs 实结差异核销
- **自研 / 本地逻辑**：演示数据存 localStorage tengo.mercado.v1，由 js/platforms/mercado/data.js 生成

