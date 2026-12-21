function catalog(name){
 const library=name==='选品库',box=name==='产品采集',media=name==='素材生成',mall=name==='选品商城'
 const list=products.filter(p=>(library?db.library.includes(p.i):box?db.box.includes(p.i):true)&&
   (!state.tab||p.category===state.tab))
 const desc=box?'公共采集箱 · 选择商品，认领到 Shopee 店铺':media?'选择来源商品生成素材简报，供后续创作使用':library?'已收藏的商品，可加入公共采集箱':mall?'货源商城 · 对比采购价与建议零售价，一键加入采集箱':'选品市场 · 按类目浏览示例货源趋势，收藏到选品库或直接采集'
 return title(name,desc,box?link('公共/选品市场','＋ 继续选品','primary'):'')+
 `<div class="filters">${['',...products.map(p=>p.category)].map(cat=>`<button class="${state.tab===cat?'active':''}" data-tab="${cat}">${cat||'全部类目'}</button>`).join('')}</div>
 <div class="catalog">${list.map(p=>mall?`<article class="card">
 <div class="art c${p.i%4}">${icon(p.icon,72)}<small>${p.platform||'1688'}</small></div>
 <h3>${p.name}</h3><small>${p.category}</small>
 <p class="hintTxt">货源 ${p.platform} · 采购价 ¥${p.cost} · 建议零售 ¥${p.gprice} · 起订 10 件 · 48h 发货</p>
 <div class="actions"><button data-add="${p.i}" class="primary">${db.box.includes(p.i)?'查看采集箱':'加入采集箱'}</button>
 <button data-library="${p.i}">${db.library.includes(p.i)?'取消收藏':'收藏'}</button></div></article>`:`<article class="card">
 <div class="art c${p.i%4}">${icon(p.icon,72)}<small>TK-00${p.i+1}</small></div>
 <h3>${p.name}</h3><small>${p.category}　·　参考采购价 ¥${p.cost}</small>
 <div class="actions">${media?`<button data-brief="${p.i}" class="primary">生成素材简报</button>`:box?`<button data-claim="${p.i}" class="primary">认领至 Shopee</button><button data-box="${p.i}">移除</button>`:
 `<button data-add="${p.i}" class="primary">${db.box.includes(p.i)?'查看采集箱':'加入采集箱'}</button>
 <button data-library="${p.i}">${db.library.includes(p.i)?'取消收藏':'收藏'}</button>`}</div></article>`).join('')||empty('当前范围没有商品')}</div>`
}
function shopList(){
 return title('平台店铺','Shopee · 店铺与授权统一管理，仅修改本机演示状态')+
 panel(['店铺名称','主体','市场','授权状态','操作'],stores.filter(s=>(!state.owner||state.owner===s.owner)&&(!state.market||state.market===s.market)&&(!state.shop||state.shop===s.name)).map(s=>{
   const off=db.disabled.includes(s.i)
   return [storeLabel(s),s.owner,s.market,status(off?'待授权':'已连接',off),`<button class="text" data-auth="${s.i}">${off?'模拟授权':'模拟断开'}</button>`]
 }))
}
const plans={
 '工作空间':'成员分工、协作范围及角色权限',
 '模型接入':'模型配置、使用范围和调用记录'
}
// 角色权限矩阵（与 app.js 的 roleAllow 拦截规则一致）
const ROLE_MATRIX=[
 ['查看全部页面、报表与导出','✓','✓','✓'],
 ['商品 / 营销 / 订单 / 广告 / 内容 / 联盟 的编辑与发布','✓','✓','—'],
 ['删除草稿 / 商品 / 广告计划 / 营销活动 / 模板（含批量删除）','✓','—','—'],
 ['店铺授权模拟（模拟授权 / 断开）','✓','—','—'],
 ['财务对账核销 / 批量核销','✓','—','—'],
 ['成员与角色管理（本页演示）','✓','—','—'],
 ['重置演示数据（清空本机演示状态）','✓','—','—']
]
function workspacePage(){
 const cur=member(state.user)||members[0]
 const logs=(db.log||[]).slice(0,8)
 return title('工作空间','成员、角色与权限矩阵 · 顶部「操作人」切换后立即生效（软权限，本机演示）')+
  `<article class="card"><div class="between"><div><h3>当前操作人</h3><small>${esc(cur.name)} · ${esc(cur.role)} · 演示空间</small></div>
   <label>切换操作人 <select data-scope="user">${members.map(m=>`<option value="${m.id}" ${state.user===m.id?'selected':''}>${esc(m.name)}（${esc(m.role)}）</option>`).join('')}</select></label></div>
   <p class="hintTxt">只读角色：所有写操作（新建 / 编辑 / 保存 / 发布 / 删除 / 提交 / 授权 …）会被拦截并提示；运营角色：删除草稿与商品、广告计划与营销活动的删除、店铺授权、财务核销会被拦截；管理员：全部可用。</p></article>`+
  panel(['成员','角色','职责','演示草稿（负责人）'],members.map(m=>[`<b>${esc(m.name)}</b> <small>${esc(m.ini)}</small>`,status(m.role,m.role==='只读'),m.role==='管理员'?'全局配置与权限管理':m.role==='运营'?'日常商品 / 营销 / 订单操作':'只看数据与报表',
   drafts().filter(d=>d.assignee===m.id).map(d=>d.id).join('、')||'—']))+
  panel(['能力','管理员','运营','只读'],ROLE_MATRIX.map(r=>[`<b>${r[0]}</b>`,r[1],r[2],r[3]]))+
  panel(['时间','操作人','动作'],logs.map(l=>[l.time,esc(member(l.by)?.name||l.by||'—'),esc(l.name)]))+
  `<article class="card"><div class="between"><div><h3>演示数据</h3><small>全部业务数据保存在本机浏览器（localStorage · tengo.shopee.v17），不上传服务器</small></div>
   <button class="primary" data-act="wsReset">重置演示数据</button></div>
   <p class="hintTxt">演示过程中新建 / 发布 / 删除 / 核销后的状态都会留在本机；需要从初始示例数据重新开始（11 家店铺 · 28 条在售店铺商品 · 13 款选品 · 36 条广告计划）时，点右侧「重置演示数据」。重置会清空草稿、在线商品、广告计划、营销活动、财务核销、待办与操作日志，且不可撤销。</p></article>`
}
function modelsPage(){
 return title('模型接入','模型配置、使用范围和调用记录（本机演示，不发起真实模型调用）')+
  panel(['模型','用途','调用范围','状态','演示额度'], [
   ['Tengo-Translate v2','商品标题 / 描述 / 属性多语言翻译','MY / PH / TH / SG / VN 站点本地化','已接入','本月 12,400 / 50,000 次'],
   ['Tengo-Vision v1','主图抠图、卖点文案与素材简报','素材生成 / 商品采集','已接入','本月 860 / 5,000 次'],
   ['Tengo-Analyst v1','经营诊断结论与营销洞察摘要','经营分析 / 经营诊断 / 营销分析','已接入','本月 320 / 2,000 次'],
   ['Tengo-POD v1','POD 图案生成与杯身效果图','内容运营 / 素材库','试用中','本月 48 / 500 次']
  ])+
  panel(['时间','模型','调用场景','输入 / 输出（演示）'], [
   ['2026-12-16 09:35','Tengo-Translate v2','商品翻译 · POD 定制保温杯 450ml','中文 → 马来语 / 英语，360 字符'],
   ['2026-12-16 09:10','Tengo-Analyst v1','经营诊断摘要 · 蓝鲸配件专营店','退款率偏高 · 生成 3 条建议'],
   ['2026-12-15 16:05','Tengo-POD v1','POD 图案生成 · 法式碎花连衣裙','生成 4 张候选图案'],
   ['2026-12-15 11:20','Tengo-Vision v1','素材简报 · 磁吸无线充电宝','主图 / 细节 / 场景 3 条提示']
  ])+
  `<p class="hintTxt">模型接入为本地演示配置，不对接真实模型服务；调用记录为示例数据。</p>`
}
function outline(route){
 const peers=routes.filter(r=>r.group===route.group)
 return title(route.name,plans[route.group]||plans[route.name])+
 `<article class="card empty">${icon(route.icon,44)}<h3>${route.name} · 页面规划</h3>
 <p>已接入导航和经营范围，具体业务操作待开发。</p>
 <div class="filters">${peers.map(r=>link(r.id,r.name,r===route?'active':'')).join('')}</div></article>`
}
function content(r){
 if(!r.public)return business(r)
 if(r.group==='选品与采集')return catalog(r.name)
 if(r.name==='平台店铺')return shopList()
 if(r.name==='订单管理')return transactions('我的订单')
 if(r.name==='工作空间')return workspacePage()
 if(r.name==='模型接入')return modelsPage()
 return outline(r)
}
