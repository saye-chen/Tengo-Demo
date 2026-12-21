// —— 公共工作台：选品市场（AI 对话）/ 全球概览 / 选品商城 / 素材库 / 素材创作 ——
const matOf=pi=>(db.materials||[]).find(m=>m.pi===pi)
function matAdd(pi,src,note){
 if(matOf(pi))return false
 db.materials.unshift({pi,src:src||'采集',at:nowStr(),note:note||''})
 save();log(-1,'素材入库（'+(src||'采集')+'）· '+products[pi].name);return true
}
// 选品对话：本地规则模拟（不接外部模型）—— 解析站点 / 采购价上限 / 货源关键词，按匹配度与预估毛利率排序
const PICK_SITES=[['MY','马来西亚',['马来西亚','马来']],['PH','菲律宾',['菲律宾']],['TH','泰国',['泰国']],['SG','新加坡',['新加坡']],['VN','越南',['越南']]]
const PICK_ALIAS=[
 ['耳机','降噪','headphone','音频'],['键盘','外设','电脑','折叠'],['手表','穿戴','watch','运动'],['背包','箱包','通勤','双肩'],
 ['台灯','灯','照明','家居'],['相机','摄影','ccd','复古'],['保温杯','杯','厨房','pod','定制'],['音箱','蓝牙','音频','防水'],
 ['移动电源','充电宝','电源','手机配件'],['连衣裙','女装','裙','碎花'],['t恤','恤','女装','纯棉'],['充电宝','磁吸','无线充','手机配件','移动电源'],['充电器','快充','氮化镓','手机配件']
]
const PICK_EXAMPLES=['马来站 降噪耳机 采购价 ≤ ¥70','女装服饰 连衣裙 T恤 采购价 ≤ ¥60','家居照明 台灯 高毛利','手机配件 充电宝 快充 采购价 ≤ ¥45']
const CRE_MODES=['素材简报','图片提示','视频脚本']
const SITE_LABEL={'':'不限站点',MY:'马来西亚 MY',PH:'菲律宾 PH',TH:'泰国 TH',SG:'新加坡 SG',VN:'越南 VN'}
function pickTime(){return new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false})}
function pickAsk(text){
 if(!db.pickAi||!Array.isArray(db.pickAi.msgs))db.pickAi={msgs:[]}
 const at=pickTime()
 db.pickAi.msgs.push({role:'u',text,at},{role:'a',q:text,at})
 if(db.pickAi.msgs.length>40)db.pickAi.msgs=db.pickAi.msgs.slice(-40)
 save()
}
function pickSite(text){
 const up=text.toUpperCase()
 return PICK_SITES.find(([c,,als])=>als.some(a=>text.includes(a))||new RegExp('(^|[^A-Z])'+c+'([^A-Z]|$)').test(up))||null
}
function pickCap(text){
 const m=/(?:≤|<=|不超过|以内|以下|低于|预算|采购价)\s*[¥￥]?\s*(\d+(?:\.\d+)?)/.exec(text)||/[¥￥]\s*(\d+(?:\.\d+)?)/.exec(text)||/(\d+(?:\.\d+)?)\s*(?:元|块)/.exec(text)
 return m?+m[1]:null
}
function pickTokens(text){
 return text.toLowerCase().replace(/[，,。.、;；\/|]/g,' ').split(/\s+/)
  .map(t=>t.replace(/^[¥￥≤<>=]+|[¥￥元块以内以下]+$/g,''))
  .filter(t=>t&&!/^(采购价|预算|不超过|以内|以下|低于|价格|找|选|推荐|一款|商品|货源|高毛利|毛利|爆款|跨境|站)$/.test(t)&&!/^\d+(\.\d+)?$/.test(t))
}
function pickHit(p,i,toks){
 const als=PICK_ALIAS[i]||[],low=p.name.toLowerCase()
 return toks.reduce((s,t)=>s+((low.includes(t)||p.category.includes(t)||als.some(a=>t.includes(a)||a.includes(t)))?1:0),0)
}
function pickReply(q){
 const raw=String(q||'').trim(),text=raw.length>42?raw.slice(0,42)+'…':raw
 const site=pickSite(raw),cap=pickCap(raw),toks=pickTokens(raw)
 const base=products.map((p,i)=>({i,p,score:pickHit(p,i,toks),gm:(p.gprice-p.cost)/p.gprice}))
 let hit=base.filter(x=>x.score>0),relax=''
 if(hit.length&&cap!=null){
  const inCap=hit.filter(x=>x.p.cost<=cap)
  if(inCap.length)hit=inCap
  else relax='你给的采购价上限 ¥'+cap+' 内没有匹配货源，下面先按匹配度展示，可以放宽预算再问；'
 }
 if(!hit.length){
  const pool=cap!=null?base.filter(x=>x.p.cost<=cap):base
  if(pool.length){hit=pool;relax='没有完全匹配的货源关键词，先按预估毛利率给你 '+Math.min(4,pool.length)+' 款'+(cap!=null?'采购价 ≤ ¥'+cap+' 的':'')+'示例候选，换个词再试也行；'}
  else{hit=base;relax='采购价 ≤ ¥'+cap+' 内暂时没有示例货源，下面按预估毛利率放宽到全部货源；'}
 }
 hit=hit.sort((a,b)=>b.score-a.score||b.gm-a.gm).slice(0,4)
 const cond=[site?'目标站点 '+site[1]+'（'+site[0]+'）':'',cap!=null?'采购价 ≤ ¥'+cap:''].filter(Boolean).join(' · ')
 return {q:raw,site,cap,items:hit.map(x=>x.i),text:relax||('已按「'+text+'」筛完示例货源'+(cond?'（'+cond+'）':'')+'：匹配 '+hit.length+' 款，按匹配度与预估毛利率排序。')}
}
function pickCard(pi,r){
 const p=products[pi],has=!!matOf(pi),gm=Math.round((p.gprice-p.cost)/p.gprice*100)
 const sitePrice=r.site?fmtCur(cnyToLocal(p.gprice,r.site[0]),siteCurrency[r.site[0]]):''
 return `<article class="pk-pcard"><i class="pk-pthumb c${pi%4}">${icon(p.icon,22)}</i><div class="pk-pinfo"><b>${esc(p.name)}</b><small>${esc(p.category)} · ${esc(p.platform||'1688')}</small><div class="pk-meta"><span>采购 ¥${p.cost}</span><span>建议零售 ¥${p.gprice}</span><span class="pk-margin">预估毛利率 ${gm}%</span>${sitePrice?`<span>${esc(r.site[1])}约 ${sitePrice}</span>`:''}</div></div><div class="pk-pact">${has?link('公共/素材库','已在素材库'):`<button class="primary" data-mat="${pi}:AI选品" data-note="${esc(r.q)}">加入素材库</button>`}</div></article>`
}
function renderPickMsg(m){
 if(m.role==='u')return `<div class="pk-msg me"><div class="pk-bubble me">${esc(m.text)}<small>${esc(m.at||'')}</small></div></div>`
 const r=pickReply(m.q)
 return `<div class="pk-msg ai"><span class="pk-aiIco">${icon('Sparkles',14)}</span><div class="pk-bubble ai"><p>${esc(r.text)}</p><div class="pk-cards">${r.items.map(pi=>pickCard(pi,r)).join('')}</div><small>本地规则模拟 · 演示示例数据 · ${esc(m.at||'')}</small></div></div>`
}
function pickMarketPage(){
 const msgs=(db.pickAi&&db.pickAi.msgs)||[],has=msgs.length>0
 const tools=`<div class="pkTools">${link('公共/素材库','素材库 '+(db.materials||[]).length)}${has?link('公共/全球概览','看全球概览'):''}<button class="text" data-pick="clear" ${has?'':'disabled'}>＋ 新对话</button></div>`
 const body=has?`<div class="pk-msgs" id="pkChat">${msgs.map(renderPickMsg).join('')}</div>`:
  `<div class="pk-hero"><div class="pk-heroIco">${icon('Sparkles',26)}</div><h2>今天想选什么品？</h2><p>告诉我想做的站点、类目和采购价上限，我来给你筛货源、算预估毛利。</p></div>`
 const composer=`<div class="${has?'pk-compose':'pk-bigBox'}"><textarea id="pkInput" rows="${has?2:3}" placeholder="例如：马来站 降噪耳机 采购价 ≤ ¥70" aria-label="选品需求"></textarea><div class="pk-boxFoot"><small>演示占位 · 本地规则模拟，不接外部模型</small><button class="primary pk-send" data-pick="send">${icon('Sparkles',15)} 发送</button></div></div>`
 return title('选品市场','AI 对话式选品 · 说需求 → 出候选货源 → 加入素材库',tools)+
  `<div class="pk-chatWrap">${body}${composer}${has?`<div class="pk-ex">${PICK_EXAMPLES.map(x=>`<button class="pk-chip" data-ask="${esc(x)}">${esc(x)}</button>`).join('')}</div>`:`<div class="pk-ex"><small>试试：</small>${PICK_EXAMPLES.map(x=>`<button class="pk-chip" data-ask="${esc(x)}">${esc(x)}</button>`).join('')}</div>`}</div>`
}
function overviewPage(){
 const ov=marketOverview,up=ov.cats.filter(c=>c.trend.includes('升温')).length
 return title('全球概览','全球市场大盘参考 · 演示示例数据，不代表任何平台真实行情',link('公共/选品市场','去 AI 选品','primary'))+
  `<div class="pk-note">${icon('TriangleAlert',15)}<span>站点增速、类目热度、热搜词、价格带与大促节点均为本地虚构示例数据，仅用于演示「先看大盘，再去选品」的决策链路，不来自任何平台接口或公开榜单。数据基准日 ${ov.updated}。</span></div>`+
  cards([['覆盖市场',ov.sites.length+' 个站点'],['重点类目',ov.cats.length+' 个'],['升温类目',up+' 个'],['演示基准日',ov.updated]])+
  `<article class="card pk-ovBlock"><div class="between"><div><h3>站点机会榜</h3><small>看各站点的增长、热门类目、热搜词、价格带与大促节点；点「去选品市场问问」把需求带进 AI 对话</small></div><span class="status warn">演示示例数据</span></div>
   <div class="pk-ovSites">${ov.sites.map(s=>`<section class="pk-ovCard"><div class="pk-ovHead"><b><i class="c${s.code.charCodeAt(1)%4}">${s.code}</i>${esc(s.name)}</b><em>${esc(s.growth)}</em></div>
    <dl class="pk-ovKv"><div><dt>热门类目</dt><dd>${esc(s.hot)}</dd></div><div><dt>热搜词</dt><dd>${esc(s.kw)}</dd></div><div><dt>价格带</dt><dd>${esc(s.band)}</dd></div><div><dt>大促节点</dt><dd>${esc(s.season)}</dd></div></dl>
    <button data-ovask="${esc(s.ask)}">去选品市场问问 ${icon('ArrowRight',14)}</button></section>`).join('')}</div></article>`+
  `<article class="card"><div class="between"><div><h3>类目机会榜</h3><small>按类目看热度、趋势、竞争、预估毛利率与机会点；「去问问」会把对应需求带进选品市场 AI 对话</small></div><span class="status warn">演示示例数据</span></div>
   <div class="wrap"><table class="pk-ovTable"><thead><tr>${['类目','热度','趋势','竞争','预估毛利率','机会点','操作'].map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${ov.cats.map(c=>`<tr><td><b>${esc(c.name)}</b></td><td><div class="pk-heat"><span class="pk-heatBar"><i style="width:${c.heat}%"></i></span><span>${c.heat}</span></div></td><td>${c.trend.includes('升温')?`<em>${esc(c.trend)}</em>`:esc(c.trend)}</td><td>${esc(c.comp)}</td><td>${esc(c.gross)}</td><td><small>${esc(c.note)}</small></td><td><button class="text" data-ovask="${esc(c.ask)}">去问问 →</button></td></tr>`).join('')}</tbody></table></div></article>`+
  `<p class="hintTxt">AI 选品页的候选货源来自演示商品库（${products.length} 款）；全球概览与选品对话均为本地规则模拟，不发起外部请求。</p>`
}
function mallPage(){
 const cat=state.tab||'',list=products.filter(p=>!cat||p.category===cat),cats=[...new Set(products.map(p=>p.category))]
 return title('选品商城','货源商城 · 对比采购价与建议零售价，一键加入素材库',link('公共/素材库','素材库 '+(db.materials||[]).length+' →'))+
  `<div class="filters">${['',...cats].map(c=>`<button class="${cat===c?'active':''}" data-tab="${c}">${c||'全部类目'}</button>`).join('')}</div>
  <div class="catalog">${list.map(p=>{const has=!!matOf(p.i);return `<article class="card">
   <div class="art c${p.i%4}">${icon(p.icon,72)}<small>${esc(p.platform||'1688')}</small></div>
   <h3>${esc(p.name)}</h3><small>${esc(p.category)}</small>
   <p class="hintTxt">货源 ${esc(p.platform)} · 采购价 ¥${p.cost} · 建议零售 ¥${p.gprice} · 起订 10 件 · 48h 发货</p>
   <div class="actions">${has?link('公共/素材库','已在素材库'):`<button data-mat="${p.i}:商城选中" class="primary">加入素材库</button>`}</div></article>`}).join('')||empty('当前类目没有货源')}</div>`
}
function matNewModal(){
 const avail=products.filter(p=>!matOf(p.i))
 if(!avail.length)return notify('演示商品库的 '+products.length+' 款货源都已加入素材库')
 return modal('模拟采集货源',`<p class="hintTxt">演示占位：模拟从 1688 / TikTok Shop 货源页采集一条商品，采集来的货源统一进入素材库（来源记为「采集」）。</p>
  <label class="pkFld"><span>货源商品</span><select id="matProd">${avail.map(p=>`<option value="${p.i}">${esc(p.name)} · ${esc(p.category)} · 采购 ¥${p.cost}</option>`).join('')}</select></label>
  <label class="pkFld"><span>来源链接</span><input id="matLink" value="${esc(avail[0].sourceUrl||'')}" readonly></label>
  <label class="pkFld"><span>备注（选填）</span><input id="matNote" placeholder="如：三折键盘 · 起订 10 件 · 48h 发货"></label>
  <div class="actions"><button data-action="close">取消</button><button class="primary" data-matdo="1">确认采集</button></div>`)
}
function materialsPage(){
 const tab=state.tab||'',q=(state.q||'').trim().toLowerCase()
 const all=(db.materials||[]).filter(m=>products[m.pi])
 const list=all.filter(m=>(!tab||m.src===tab)&&(!q||(products[m.pi].name+products[m.pi].category+m.src).toLowerCase().includes(q)))
 const cnt=s=>all.filter(m=>m.src===s).length
 const tabsHtml=[['','全部',all.length],...['采集','AI选品','商城选中'].map(s=>[s,s,cnt(s)])].map(([k,label,n])=>`<button class="${tab===k?'active':''}" data-tab="${k}">${label} ${n}</button>`).join('')
 const cardsHtml=list.map(m=>{
  const p=products[m.pi],ds=db.drafts.filter(d=>d.sourceProduct===m.pi)
  return `<article class="card"><div class="art c${p.i%4}">${icon(p.icon,72)}<small>${esc(p.platform||'1688')}</small><span class="pk-src">${esc(m.src)}</span></div>
   <h3>${esc(p.name)}</h3><small>${esc(p.category)} · 采购 ¥${p.cost} · 建议零售 ¥${p.gprice}</small>
   <p class="hintTxt">${m.note?esc(m.note)+' · ':''}入库 ${esc(m.at||'—')}${ds.length?' · 已认领 '+ds.map(d=>esc(d.id)).join('、'):''}</p>
   <div class="actions"><button data-matmake="${p.i}">去创作</button><button data-matdel="${p.i}">移除</button><button data-claim="${p.i}" class="primary">认领至 Shopee</button></div></article>`
 }).join('')
 return title('素材库','采集 + AI 选品 + 商城选中的货源统一沉淀在这里，可认领至 Shopee 或用于素材创作',link('公共/选品市场','去 AI 选品')+`<button class="primary" data-matnew="1">＋ 模拟采集</button>`)+
  `<div class="filters">${tabsHtml}<input class="q" data-q value="${esc(state.q||'')}" placeholder="搜索素材名称 / 类目 / 来源"></div>`+
  (list.length?`<div class="catalog">${cardsHtml}</div>`:empty((all.length?'当前筛选没有素材':'素材库还是空的')+' · '+link('公共/选品市场','去选品市场')+' / '+link('公共/选品商城','选品商城')))
}
function crePack(pi,mode,site,kw){
 const p=products[pi],short=p.name.replace(/[（(].*?[)）]/g,''),gm=Math.round((p.gprice-p.cost)/p.gprice*100),profit=p.gprice-p.cost
 const code=SITE_LABEL[site]?site:'',siteName=code?SITE_LABEL[code]:'多站点',kwTxt=kw||'日常好用'
 const price=code?fmtCur(cnyToLocal(p.gprice,code),siteCurrency[code]):''
 const costText=`采购价 ¥${p.cost} · 建议零售 ¥${p.gprice} · 单件预估毛利 ¥${profit}（${gm}%）${price?` · ${siteName}参考零售 ${price}`:''}`
 const video=[['00–03s','商品特写 + 开场钩子',`${short}，${kwTxt}`],['03–08s','使用场景演示','真实场景 · 细节实拍'],['08–12s','痛点对比 + 效果特写',kwTxt],['12–15s','商品卡引导 + 价格字幕',price?'参考零售 '+price:'点击商品卡看价']]
 const talk=`${short}，${kwTxt}。上手第一感觉是${kwTxt}，做工和日常使用都很省心，建议零售 ¥${p.gprice}，点击左下角商品卡就能带走。`
 const tags=['#'+short.replace(/\s+/g,''),'#'+(kwTxt.replace(/[\s#，。,.]+/g,'')||'跨境电商'),'#Shopee好物'].join(' ')
 const sections=mode==='图片提示'?[
  {label:'图片提示词',shots:true,rows:[['主图',`白底 1:1 电商主图，${short} 居中占画面约 60%，柔和阴影，突出「${kwTxt}」`,'不堆叠促销文字，留白充足'],['场景图',`${siteName}居家 / 通勤场景中的 ${short}，自然光，真实质感`,'避免夸大功能或添加未核实卖点'],['卖点图',`左上角利益点「${kwTxt}」，底部价格角标 ${price||'¥'+p.gprice}`,'文字控制在 8 字以内'],['规格',`9:16 竖屏 1080×1920 可用作视频封面`,'颜色 / 规格 SKU 平铺对比']]},
  {label:'成本与定价参考',text:costText}
 ]:mode==='视频脚本'?[
  {label:'15 秒分镜脚本',shots:true,rows:video},
  {label:'口播文案',text:talk},
  {label:'话题标签',text:tags},
  {label:'成本与定价参考',text:costText}
 ]:[
  {label:'标题建议',list:[`${short} ${kwTxt}｜${p.category} 跨境现货`,`【${short}】${p.category} · ${kwTxt} · 源头工厂直发`]},
  {label:'核心卖点',list:[`采购价 ¥${p.cost}，建议零售 ¥${p.gprice}，单件预估毛利 ¥${profit}（${gm}%）`,`核心卖点：${kwTxt}，适合${siteName}买家日常使用`,`类目：${p.category}；参考货源平台：${p.platform||'1688'}`,'图片 / 规格 / 物流资料随草稿带入，类目属性以 Shopee 叶子类目为准']},
  {label:'图片清单',list:['主图：白底 + 商品居中，突出主体','细节图：材质 / 接口 / 做工特写','场景图：真实使用场景','规格图：尺寸对比与 SKU 平铺']},
  {label:'15 秒短视频脚本',shots:true,rows:video},
  {label:'成本与定价参考',text:costText}
 ]
 return {sections,tags}
}
function creationPage(){
 const ms=(db.materials||[]).filter(m=>products[m.pi])
 const pool=ms.length?ms.map(m=>({pi:m.pi,src:m.src})):products.map((p,i)=>({pi:i,src:'示例货源'}))
 const pi=(state.crePi!=null&&products[state.crePi])?state.crePi:pool[0].pi
 const p=products[pi],mat=matOf(pi),mode=CRE_MODES.includes(state.tab)?state.tab:'素材简报',site=state.creSite||'',kw=(state.creKw||'').trim()
 const pack=crePack(pi,mode,site,kw)
 const listHtml=pool.map(m=>{const x=products[m.pi];return `<button class="pk-matItem ${m.pi===pi?'on':''}" data-crsel="${m.pi}"><i class="pk-pthumb c${m.pi%4}">${icon(x.icon,18)}</i><span><b>${esc(x.name)}</b><small>${esc(m.src)} · 采购 ¥${x.cost}</small></span></button>`}).join('')
 const outHtml=pack.sections.map(s=>`<section class="pk-outSec"><label>${esc(s.label)}</label>${s.list?`<ul>${s.list.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`:''}${s.shots?`<div class="pk-shots">${s.rows.map(r=>`<div><i>${esc(r[0])}</i><span><b>${esc(r[1])}</b><small>${esc(r[2])}</small></span></div>`).join('')}</div>`:''}${s.text?`<p>${esc(s.text)}</p>`:''}</section>`).join('')
 return title('素材创作','选素材 → 生成上架前的素材包（标题卖点 / 图片提示 / 视频脚本）· 本地模板模拟，不发起外部请求')+
  `<div class="pk-create">
   <article class="card pk-createL">
    <h3>① 选择素材</h3>
    <p class="hintTxt">${ms.length?'来自素材库（'+ms.length+' 条），同一货源只保留一条':'素材库为空，先列出全部示例货源；去 '+(link('公共/选品市场','选品市场')+' 加素材')}</p>
    <div class="pk-matList">${listHtml}</div>
    <h3>② 创作设置</h3>
    <div class="filters">${CRE_MODES.map(t=>`<button class="${mode===t?'active':''}" data-tab="${t}">${t}</button>`).join('')}</div>
    <label class="pkFld"><span>目标站点</span><select data-cresite>${Object.keys(SITE_LABEL).map(k=>`<option value="${k}" ${site===k?'selected':''}>${SITE_LABEL[k]}</option>`).join('')}</select></label>
    <label class="pkFld"><span>卖点关键词（选填）</span><input id="creKw" value="${esc(kw)}" maxlength="30" placeholder="如：通勤降噪 / 大容量"></label>
    <button class="primary pk-creGo" data-act="creGo">${icon('Sparkles',15)} 生成素材包</button>
   </article>
   <article class="card pk-createR">
    <div class="between pk-outHead"><div><span class="pk-tag">${esc(mode)} · ${esc(SITE_LABEL[site]||'不限站点')}</span><h3>${esc(p.name)}</h3><small>${esc(p.category)} · 采购 ¥${p.cost} · 建议零售 ¥${p.gprice}</small></div>${mat?`<span class="status">素材库 · ${esc(mat.src)}</span>`:'<span class="status warn">未入素材库</span>'}</div>
    <div class="pk-out">${outHtml}</div>
    <div class="pk-outFoot">${mat?'':`<button class="primary" data-mat="${pi}:AI选品" data-note="${esc('素材创作 · '+kw)}">加入素材库</button>`}<button data-claim="${pi}">认领至 Shopee</button>${mat?link('公共/素材库','查看素材库'):''}</div>
   </article>
  </div>`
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
   ['Tengo-Vision v1','主图抠图、卖点文案与素材简报','素材创作 / 商品采集','已接入','本月 860 / 5,000 次'],
   ['Tengo-Analyst v1','经营诊断结论与营销洞察摘要','经营分析 / 经营诊断 / 营销分析','已接入','本月 320 / 2,000 次'],
   ['Tengo-POD v1','POD 图案生成与杯身效果图','内容运营 / 素材库','试用中','本月 48 / 500 次']
  ])+
  panel(['时间','模型','调用场景','输入 / 输出（演示）'], [
   ['2026-12-16 09:35','Tengo-Translate v2','商品翻译 · POD 定制保温杯 450ml','中文 → 马来语 / 英语，360 字符'],
   ['2026-12-16 09:10','Tengo-Analyst v1','经营诊断摘要 · 蓝鲸配件专营店','退款率偏高 · 生成 3 条建议'],
   ['2026-12-15 16:05','Tengo-POD v1','POD 图案生成 · 法式碎花连衣裙','生成 4 张候选图案'],
   ['2026-12-15 11:20','Tengo-Vision v1','素材简报 · 磁吸无线充电宝','主图 / 细节 / 场景 3 条提示']
  ])+
  `<p class="hintTxt">模型接入为本地演示配置，不对接真实模型服务；调用记录为示例数据。选品市场 / 全球概览 / 素材创作同样为本地规则模拟，不发起外部请求。</p>`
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
 if(r.group==='选品与采集'){
  if(r.name==='选品市场')return pickMarketPage()
  if(r.name==='全球概览')return overviewPage()
  if(r.name==='选品商城')return mallPage()
  if(r.name==='素材库')return materialsPage()
  if(r.name==='素材创作')return creationPage()
 }
 if(r.name==='平台店铺')return shopList()
 if(r.name==='订单管理')return transactions('我的订单')
 if(r.name==='工作空间')return workspacePage()
 if(r.name==='模型接入')return modelsPage()
 return outline(r)
}