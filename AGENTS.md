# 项目规则（AGENTS.md）· Tengo · Shopee 工作台 Demo

> 本文件是本项目所有开发的硬性规则（人类与 AI 助手都必须遵守）。规则只有一处来源：**只改 AGENTS.md**。

## 0. 项目定位

- Tengo · Shopee 跨店运营工作台 —— **Shopee Open Platform 官方 API 口径 + Tengo 自研功能**（多店统一操作、经营看板与分析、经营诊断、财务对账、内容运营、AI 辅助）的纯静态 HTML / JS 交互原型，用于给商家与合作方演示产品形态与业务口径。
- 浏览器直接打开 `index.html` 即可运行：**无构建、无 npm 依赖、无外部请求**；数据为本地虚构示例，存 `localStorage['tengo.shopee.v17']`（操作人 `tengo.user`），演示基准日 2026-12-16。
- Demo 很重要：它代表 Tengo 对 Shopee 业务的理解，宁可少一个模块，不要多一个错误口径或假接口。质量按正式产品对待。

当前数据快照（改动数据种子时同步更新这里）：11 家店铺（已升级 CNSC ×6（含 1 家 PFF-3PF 泰国暮光生活馆 1 店 2 仓；木棉贸易另有马来「木棉优选·马来店」/ 菲律宾「木棉优选·菲律宾店」两家已升级单仓店）、未升级 3PF 非 PFF ×1、SIP 主店 ×1 / 附属店 ×1、本土店 ×1、未升级待授权 ×1）；**Shopee 模块（`scoped()`）统一只含 10 家已授权店铺，待授权店不进入任何统计 / 筛选 / 列表，仅在「公共/平台店铺」显示并可模拟授权**· 36 款选品货源（选品商城：9 类目 × 4 款，下标 0–12 为老 13 款、13–35 为扩池；平台 1688 ×25 / TikTok Shop ×8 / 淘宝 ×3，12 家供应商，含 supplier / moq / tiers / specs / badge / gprice 商城字段） · 57 条店铺商品（在售 56 / 下架 1；扩池 23 款各 1 条 `origin:'local'`，`itemId 8813001–8813023`，`seq.model = 7123100`） · 36 条广告计划（9 种类型全覆盖 · 10 家已授权店铺各 ≥2 个 · 投放中 20 / 学习期 6 / 已暂停 6 / 已结束 4）· 20 个平台活动 · 55 条平台活动报名 · 14 条批量策略（ST3001–ST3014：含 4 条指定 SKU 限定商品；运行中 6 / 已暂停 6 / 已完成 2，seq.st=3120）· 62 条广告账户流水 · 87 条店铺营销活动（折扣 10 / 秒杀 10 / 套装 11 / 加购 11 / 优惠券 10 / 关注礼 11 / 精选 10 / 店铺分类 14）· 3 个角色（u1 管理员 / u2 运营 / u3 只读）· 92 条路由（Shopee 34 + 公共 8 + 5 个规划平台占位 50；`navigation.js`）· AI 自动化 8 条规则（AR1001–AR1008：售罄止损 / 广告止损 / 广告放量扩投 / 定价守护 / 平台活动自动报名 / 履约超时提醒 / 发布失败自愈 / 低库存自动补货，7 类触发源）+ 8 条当日种子执行记录 + 36 条近 6 天历史执行（RUN9001 起，待确认 15 个动作）+ 动作库 40 个原子动作（10 个模块，已接入引擎 12 个）+ 概览 BI 看板（近 7 天趋势 / 结果分布 / 规则效能 / 护栏拦截 TOP）；`db.automation = {rules, runs, seq}`，懒初始化 + 旧缓存按 id 补齐规则；引擎支持 pause_ad / edit_budget / edit_roas / reprice / adjust_stock / unlist_item / retry_publish / campaign_enroll / notify 并可撤销。 · 平台店铺（公共工作台/协作与管理）：`platformShops()` 跨平台店铺档案 236 家 = Temu 200（TM0001–TM0200）+ TikTok Shop 25（TT0001–TT0025）+ Shopee 11（由 `stores` 实时派生，授权状态走 `db.disabled`，主体用 `SHOP_OWNER_ALIAS` 映射成公司名）；主体为 `SHOP_OWNERS` 9 家公司（Temu/TikTok 按 `i%9` 均分，每主体 Temu 6 个 + TikTok Shop 3 个商家号）；平台店铺页顶部范围条取 `platformShops()`；KPI 236/215/191/45；新增/编辑/模拟授权写入 `db.shopReg={auth,edit,custom,token,seq:2400}`（仅本机演示态，不进入 `scoped()`）；页面分「店铺档案 | 授权管理」两视图，授权管理有搜索（data-authq）/ 授权状态 / 只看需处理 / 平台 Tab 筛选；新增店铺选 Shopee 走 3 步授权接入（`shopeeNewAuth`，回调后勾选可接入店铺写入 custom），Temu / TikTok 手工建档；`shopAuthView()` 按平台建模（Shopee 按 merchant 分组 + 3 步 OAuth 授权弹窗 `shopeeAuthModal`，TikTok / Temu 均为店铺级授权行表 `platAuthTable`：令牌到期，TikTok 另有授权范围、Temu 另有经营模式全托管 / 半托管，单店授权 / 撤销互不影响）；新增 Shopee 店铺的接入向导第 1 步只生成授权链接、不在 Tengo 选主账号（卖家登录账号在模拟 Shopee 页 `#shopeeLoginAcct` 里选，回调结果为准）；Shopee 授权流程口径：授权链接 `openplatform.shopee.cn/auth?partner_id&auth_type=seller&redirect_uri&response_type=code&state` → 卖家确认回跳 code（一次性 10 分钟）→ `POST /api/v2/auth/token/get` 换 access_token（4h）+ refresh_token（30 天一次性，merchant 与 shop 令牌分开刷新）

商品管理数据口径（第 6 轮）：模板 7 份 = 商品模板 3（`TPL1` 引用物流 `TPL4` + 定价 `TPL6`；`TPL2` 引用 `TPL5` + `TPL7` + 平台尺码表 `SC1002`；`TPL3` 含颜色规格 + `TPL4` + `TPL6`，`schema:2`）+ 物流 2 + 定价 2，商品模板只存引用槽（`logisticsTplId` / `pricingTplId` / `sizeChartRef`）不存副本；店铺商品库存统一 `locStocks:{仓:数量}` + `shopeeStock`（无 `sellerStock`，`stock = ΣlocStocks + shopeeStock`）；草稿 / 模板 SKU 行含 `cost` 采购成本（CNY）；发布任务 22 条含 `operator` 发布人、`attempt` 提交次数、`errorCode` 错误码（`failReason` 只存用户看得懂的原因，错误码仅存 `errorCode`，不进原因文案；`PT1012` 为第 1 步创建全球商品失败的样本，`PT1006`/`PT1010` 为第 2 步失败且 `global_item_id` 已保留的样本）。

目录结构与文件分工（**全量登记，新增文件必须同步登记到本表、README §2.1 与 index.html，不得出现未登记文件**）：

```
Tengo-Demo/
├── index.html                入口 + 样式/脚本引用（?v=YYYYMMDD-N 版本号）
├── README.md / CHANGELOG.md / AGENTS.md / CLAUDE.md / Lucide-LICENSE.txt
├── css/
│   ├── style.css             全局样式与组件
│   ├── studio.css            内容运营
│   ├── orders.css            订单管理
│   └── affiliate.css         联盟营销
└── js/
    ├── core/                 全站基础设施（与平台无关）
    │   ├── icons.js          Lucide 线性图标
    │   ├── navigation.js     菜单/平台定义/路由表 routes（92 条）
    │   ├── app.js            路由 render、侧栏、事件、弹窗 modal、角色权限拦截
    │   └── api-docs.js       接口文档注册表 API_DOCS={} + 每页 API 按钮/弹窗 + 占位平台通用说明
    ├── shared/               跨平台公共能力
    │   ├── workspace.js      公共工作台（选品市场/全球概览/选品商城/素材/平台店铺/工作空间/模型接入）+ 非 live 平台占位页 outline()
    │   └── api-docs-public.js  公共页面接口文档条目（Object.assign 注册到 API_DOCS）
    └── platforms/
        └── shopee/           Shopee 平台（已上线）
            ├── data.js       Shopee 种子数据、db、scoped()、dayData()/adShopDay()、旧缓存兼容、save()
            ├── dashboard.js / operations.js   经营看板 / 经营分析诊断待办
            ├── business.js                    商品：采集箱/在线商品/发布记录/模板管理 + 发布链路
            ├── marketing.js / ads.js          活动营销 / 广告投放
            ├── studio.js / studio-art.js      内容运营 / 内容素材
            ├── affiliate.js / finance.js      联盟营销 / 财务管理
            ├── orders.js / order-desk.js      订单 / 订单总览与操作
            ├── automation.js                  AI 自动化：规则引擎/执行记录/待人工确认/动作库
            └── api-docs.js                   Shopee 页面接口文档条目（Object.assign 注册到 API_DOCS）
```

- 新增平台按 `js/platforms/<平台>/` 建同构目录（`data.js` + 各业务模块 + `api-docs.js`），公共能力放 `js/shared/`，基础设施放 `js/core/`，不要往根目录平铺；
- 店铺是数据不是文件：多店铺只改种子 / `scoped()`，不得按店铺拆文件；平台间隔离靠目录与 `platforms` 注册表。

## 1. 工作区必须干净整洁

1. **项目目录只放源码与文档**：根目录仅 `index.html`、`README.md`、`CHANGELOG.md`、`Lucide-LICENSE.txt`、`AGENTS.md`、`CLAUDE.md`、`.gitignore`；源码只放在上表约定的 `css/`、`js/core/`、`js/shared/`、`js/platforms/<平台>/` 四类目录中，根目录不再平铺 `.js` / `.css`。除这些目录与文档外不应出现任何新文件或子目录（禁止新建 `temp/`、`test/`、`qa/`、`backup/` 等）。
2. **一切临时文件放 `/tmp`**：探针 HTML、回归脚本、项目副本、Chrome profile 统一放 `/tmp/tengo-review/`（或 `/tmp/tengo-*`），任务收尾必须 `rm -rf` 删除，不留在项目内，也不留在用户目录。
3. **禁止在项目里遗留**：`qa/` 目录、测试/探针脚本、审计报告、截图（`*.png/jpg`）、日志、备份（`*.bak`、`*~`、`copy`）、导出 CSV、`node_modules`、`.DS_Store`、spike/临时草稿。验证用的页面一定是 `/tmp` 里的副本，不是项目本身。
4. 改文件用精准替换（Edit），不要在项目里反复生成整份副本。
5. 不删除、不移动用户自己的文件；`git status` 里未跟踪的业务源码模块（`ads.js` 等）是正式源码，不是垃圾。
6. **收尾自检**：`ls -la` + `git status --short` 确认没有多余文件、没有临时目录残留，再回复用户。

## 2. 代码干净、可维护、符合开发规范

1. **技术形态**：纯原生 ES 全局脚本，按 `index.html` 顺序加载；无 `import/export`、无框架、无构建步骤（`type="module"` 在 file:// 下会 CORS 失败，禁止使用）。新增文件必须：① 按上文目录职责归位（平台功能 → `js/platforms/<平台>/`；跨平台通用 → `js/shared/`；基础设施 → `js/core/`；样式 → `css/`）；② 加到 `index.html`（样式在 head、脚本按依赖顺序，接口文档条目在 `js/core/api-docs.js` 之后、`js/core/app.js` 之前）；③ 在 README §2.1 与 AGENTS 目录结构表登记。
2. **版本号必 bump**：改动任何 css/js 后，`index.html` 里该文件的 `?v=YYYYMMDD-N` 必须递增（只 bump 改动的文件），防止浏览器缓存旧脚本。
3. **每次修改都要自检**：`node --check <改动的 js>`；用无头 Chrome 对 `/tmp` 副本跑回归探针（见第 3.6 条），通过后再算完成。
4. **复用现有设施，不另起炉灶**：`esc()`（所有拼进 HTML 的数据必须转义）、`fmtCur` / `money` / `pct` / `date` / `number`、`$()`、`notify()`、`modal()`、`save()`、`log()`、`link()` / `btn()` / `opButton()` / `adBtn()` 等；按钮、卡片、表格、筛选条沿用现有 class 与组件函数。
5. **命名与风格跟随邻代码**：camelCase 函数、UPPER_SNAKE 常量、数据字段用短名（`shopIdx`、`itemId`、`status`）；函数短小、单一职责，不复制粘贴出第二份同样的逻辑。
6. **不留脏东西**：不提交调试 `console.log`、注释掉的死代码、未使用的变量/函数、`TODO` 占位；注释只写"为什么"，不复述代码。
7. **数据只有一份来源**：派生数据一律由同源函数计算（`dayData()`、`report()`、`adDailyAgg()` / `adShopDay()`、`shopPipeline()`、`eligibleTargets()`、`draftErrors()`、`diagnostics()` 等），不硬编码另一套数字；金额保留 2 位小数并做 0 分母保护，空值显示 `—`，不出现 `NaN` / `undefined` / `Infinity`。
8. **角色权限必须同步**：新增任何按钮/操作，都要确认在 `js/core/app.js` 的角色拦截规则里归属正确（只读白名单 `RO_ACTS` / `RO_OPS` / `RO_AMS`，写操作关键词 `MUT_TEXT`；运营禁用项 `OPS_MUT` / `OPS_MUT_TXT` 及授权、`wsReset` 等）；若影响权限矩阵 `ROLE_MATRIX` 一起更新。
9. **旧缓存兼容**：改动种子数据或数据结构，必须在 `js/platforms/shopee/data.js` 的旧缓存兼容块里按 id 去重合并 / 补字段 / 抬高序号（避免新建撞号），保证老的 `tengo.shopee.v17` 不清缓存也正常；只有破坏性结构变更才允许 bump 存储键。
10. **文档同步**：每轮改动在 `CHANGELOG.md` 追加「第 N 轮（YYYY-MM-DD）」小节，写清改了什么、关键数值、回归结果；`README.md` 是开发文档（架构 / 模块 × API / 商品主流程），若本轮改动了接口、流程、数据模型、模块文件或口径，必须同步更新对应章节与流程图，功能描述若失效（如旧口径"6 家店铺""`shop_id_list`"）一起修正。

## 3. 场景与问题考虑要全面（Shopee API + 自研功能）

1. **API 口径以 Shopee Open Platform 官方为准**，字段、接口名、层级、限制不猜不编；不确定就写明"待核对"，不要写进 Demo 当事实。
   - **merchant 级 ≠ shop 级**：`global_product.*`（`add_global_item`、`create_publish_task`、`get_publish_task_result`、`get_publishable_shop`、`get_published_list`）是 merchant 级；`product.*`（`add_item` / `update_item` / `update_stock` 等）是 shop 级。
   - `create_publish_task` 是**单店一次**：请求 `global_item_id` + `shop_id` + `shop_region`，返回 `publish_task_id`，再 `get_publish_task_result` 轮询到各店 `item_id`。多店勾选是 Tengo 一键发起、后端按店拆子任务；**不是**接口参数 `shop_id_list`。
   - 同站点限 1 家店铺（除非另建一份全球商品）；`get_publishable_shop` 不返回 SIP 附属店，SIP 主店发布成功后平台自动同步附属店。
   - 营销（shop 级 Open API）、广告 `v2.ads.*`、联盟 AMS、财务（`get_escrow_detail` / `get_payout_detail` / `get_wallet_transaction_list`）等按各自官方文档口径建模；只在卖家中心有、Open API 未开放的入口要明确标注。
2. **店铺形态一个都不能漏**：已升级 CNSC（global 链路，merchant + shop 双令牌）· 未升级 CNSC（product 链路）· SIP 主店 / 附属店（`sip`、`sipMain`）· 本土店 · 3PF 与 PFF-3PF（`fulfill: 'Pure - 3PF Shop'` / `'PFF - 3PF Shop'`，库存分卖家库存 + 本地仓）· 待授权（`db.disabled`，不进入 `scoped()` 数据范围，不可发、不可投、不可报名，只在公共/平台店铺显示授权入口）。顶部「主体 / 市场 / 店铺」范围切换后每个页面都要给出合理结果。
3. **异步与失败要分清**：成功 / 失败 / 超时 / 待核实（RESULT_UNKNOWN）是四种状态；超时先"重新查询结果"，确认失败才"重新发布"，不重跑已成功的店；发布/重试都按店拆到「发布任务」与「发布记录」，每店一条记录。
4. **跨模块口径一致**：看板广告花费 = 广告投放模块（同源 `adDailyAgg`）；看板成交 / 订单 / 退款 / 利润与订单中心、财务同源；金额叫「订单结算金额（含待结算）」，不要写成「预计结算总额」。新增数据后要验等式两边严格相等。
5. **样本覆盖要成套**：新增店铺 / 商品 / 活动时，要同时补齐：在售店铺商品、额度、广告账户与广告计划、店铺营销（折扣 / 秒杀 / 优惠券 / 套装 / 加购 / 关注礼 / 精选 / 店铺分类）、平台活动报名、诊断与待办种子、内容运营行、权限与筛选可见性。待授权店保留"未开通 / 禁用"作为对照，不硬塞数据。
6. **每次改动必须回归**（探针在 `/tmp/tengo-review`，结束删除）：
   - 3 个角色（u1 管理员 / u2 运营 / u3 只读）× 全部路由渲染，`#page` innerHTML 不出现 `NaN` / `undefined` / `Infinity`，不抛异常；
   - 管理员逐页点击 `button[data-act]` / `data-op` / `data-studio` / `data-ams` 与弹窗按钮，0 异常（注意避开 `wsResetDo`，会刷新页面）；
   - 关键等式：看板广告花费 = 广告投放模块（14 天合计）；
   - 模拟旧缓存加载（去掉新种子 / 只留 6 店数据）不报错、自动补齐；
   - 新改动的角色拦截口径实测（只读 / 运营被拦，管理员通过）。

## 4. 交付前自检清单

- [ ] `node --check` 所有改动的 JS 通过
- [ ] 无头 Chrome 回归通过（3 角色 × 全路由 0 异常、点击 0 异常、关键等式相等）
- [ ] `index.html` 中改动文件的 `?v=` 已 bump
- [ ] 旧缓存兼容已处理（如果改了数据 / 结构 / 种子）
- [ ] 角色权限拦截已核对（如果新增了操作）
- [ ] `CHANGELOG.md` 已追加本轮记录；若涉及接口 / 流程 / 字段，`README.md` 对应章节与流程图已同步
- [ ] 项目目录 `ls -la` 只有源码与文档，`git status --short` 只有预期改动，`/tmp/tengo-*` 已清理