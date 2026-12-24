// 开发接口文档注册表与弹窗（单独维护）：每个路由页面「功能 → 调用的 Shopee Open API / 自研逻辑」。
// 页面不需要逐页写按钮：app.js render() 统一注入右下角小按钮，点击打开本页文档。
// 条目按平台拆分登记：Shopee → js/platforms/shopee/api-docs.js；公共页 → js/shared/api-docs-public.js；
// 以后新增平台：在 js/platforms/<平台>/api-docs.js 用 Object.assign(API_DOCS, {...}) 注册即可。
// 接口以 Shopee Open Platform 官方口径为准，未开放或本地模拟的明确标注。
const API_DOCS = {};

// 路由未命中时的兜底说明
const API_DOC_FALLBACK = {
  title: '开发接口',
  auth: '待维护',
  note: '该页面尚未在接口文档中登记，请在对应平台的 api-docs.js 用 Object.assign(API_DOCS, {...}) 补充「功能 → 接口 → 说明」。',
  items: []
};

// 已接入标签但业务模块尚未接入的平台（TEMU / TikTok Shop / SHEIN / Ozon / 美客多）：页面为菜单规划占位
function apiDocPlan(id) {
  const key = String(id || '').split('/')[0]
  const p = (typeof platforms !== 'undefined' ? platforms : []).find(x => x.key === key && !x.live)
  if (!p) return null
  const r = routes.find(x => x.id === id)
  return {
    title: `${p.name} · ${r ? r.group + ' / ' + r.name : '页面规划'}`,
    auth: '待接入 · 无官方接口调用',
    note: `${p.name} 已接入平台标签与侧栏菜单规划，本页为占位说明，具体业务操作与接口映射待模块接入后补充。`,
    items: [
      { f: '页面规划', apis: [], d: 'outline(route) 统一渲染：标题、本组子页面快捷入口与「待接入」说明；不发起任何平台请求。' }
    ]
  }
}

function apiDocFor(id) {
  return API_DOCS[id] || apiDocPlan(id) || API_DOC_FALLBACK;
}

function apiDocButton(id) {
  if(id==='ozon/广告投放'&&state.ozAdTab==='策略')id+='·广告策略'
  return `<button type="button" class="apiDocFab" data-act="apiDoc" data-key="${esc(id || '')}" aria-label="查看本页开发接口" title="开发接口：本页功能调用了哪些平台 API / 自研逻辑">API</button>`;
}

// 页面所属平台的接口文档口径名：Ozon / 描述符注册的后续平台 / 兜底 Shopee
function apiDocPlatformName(key){
  const k=String(key||'').split('/')[0]
  if(k==='ozon')return 'Ozon Seller API / Performance API 官方文档（docs.ozon.ru/api）'
  const d=window.TENGO_PLAT&&window.TENGO_PLAT[k]
  return d&&d.apiName?d.apiName:'Shopee Open Platform 官方文档'
}

function apiDocModal(id) {
  const key = id || (typeof current !== 'undefined' && current ? current.id : '');
  const doc = apiDocFor(key);
  const name = (typeof current !== 'undefined' && current && current.id === key) ? current.name : doc.title;
  const items = doc.items || [];
  const local = (doc.local && doc.local.length)
    ? `<h4 class="apiDocSec">自研 / 本地逻辑</h4><ul class="apiDocList">${doc.local.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`
    : '';
  const body = items.length
    ? table(['功能 / 操作', '调用的接口', '说明'], items.map(it => [
        `<b>${esc(it.f)}</b>`,
        (it.apis && it.apis.length) ? it.apis.map(a => `<code class="apiDocCode">${esc(a)}</code>`).join('') : `<span class="apiDocNo">—（无直接接口）</span>`,
        esc(it.d || '')
      ]))
    : `<p class="muted">${esc(doc.note || '')}</p>`;
  modal('开发接口 · ' + esc(name),
    `<div class="apiDocMeta"><span class="apiDocChip">页面：${esc(key)}</span><span class="apiDocChip">授权 / 链路：${esc(doc.auth || '—')}</span><span class="apiDocChip">供开发查阅 · 不发起真实请求</span></div>
     <div class="apiBanner"><b>${esc(doc.title || name)} · 接口口径</b><span>${esc(doc.note || '')}</span></div>
     <h4 class="apiDocSec">功能 → 调用接口（${(doc.items || []).length} 项）</h4>
     <div class="apiDocTable">${body}</div>${local}
     <p class="hintTxt">接口名以 ${esc(apiDocPlatformName(key))}为准；只在卖家中心开放或本地模拟的能力已在上文标注。本清单按平台维护在 <code>js/platforms/&lt;平台&gt;/api-docs.js</code> 与 <code>js/shared/api-docs-public.js</code>，注册表在 <code>js/core/api-docs.js</code>。</p>`,
    true, 'apiDocDlg');
}