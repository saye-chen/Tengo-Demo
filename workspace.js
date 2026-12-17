function catalog(name){
 const library=name==='选品库',box=name==='产品采集',media=name==='素材生成'
 const list=products.filter(p=>(library?db.library.includes(p.i):box?db.box.includes(p.i):true)&&
   (!state.tab||p.category===state.tab))
 const desc=box?'公共采集箱 · 选择商品，认领到 Shopee 店铺':media?'选择来源商品生成素材简报，供后续创作使用':library?'已收藏的商品，可加入公共采集箱':'浏览示例货源，收藏到选品库或直接采集'
 return title(name,desc,box?link('公共/选品市场','＋ 继续选品','primary'):'')+
 `<div class="filters">${['',...products.map(p=>p.category)].map(cat=>`<button class="${state.tab===cat?'active':''}" data-tab="${cat}">${cat||'全部类目'}</button>`).join('')}</div>
 <div class="catalog">${list.map(p=>`<article class="card">
 <div class="art c${p.i%4}">${icon(p.icon,72)}<small>TK-00${p.i+1}</small></div>
 <h3>${p.name}</h3><small>${p.category}　·　参考采购价 ¥${p.cost}</small>
 <div class="actions">${media?`<button data-brief="${p.i}" class="primary">生成素材简报</button>`:box?`<button data-claim="${p.i}" class="primary">认领至 Shopee</button><button data-box="${p.i}">移除</button>`:
 `<button data-add="${p.i}" class="primary">${db.box.includes(p.i)?'查看采集箱':'加入采集箱'}</button>
 <button data-library="${p.i}">${db.library.includes(p.i)?'取消收藏':'收藏'}</button>`}</div></article>`).join('')||empty('当前范围没有商品')}</div>`
}
function shopList(){
 return title('平台店铺','Shopee · 店铺与授权统一管理，仅修改本机演示状态')+
 panel(['店铺名称','主体','市场','授权状态','操作'],scoped().map(s=>{
   const off=db.disabled.includes(s.i)
   return [storeLabel(s),s.owner,s.market,status(off?'待授权':'已连接',off),`<button class="text" data-auth="${s.i}">${off?'模拟授权':'模拟断开'}</button>`]
 }))
}
const plans={
 '工作空间':'成员分工、协作范围及角色权限',
 '模型接入':'模型配置、使用范围和调用记录'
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
 return outline(r)
}
