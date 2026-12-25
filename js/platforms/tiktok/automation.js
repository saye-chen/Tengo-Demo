// TikTok Shop · AI 自动化：规则列表 / 执行记录 / 模板规则（单页三页签）
// 原子动作只落到已有基础能力（改库存 / 改价 / 上下架 / 暂停广告）；写动作必须确认预览后才执行（不可全自动），并与广告规则当日互斥。
const TT_AI_TRIGGERS=['库存低于阈值','广告 ROAS 低于阈值','有差评待回复','待发货超时','商品发布失败']
const TT_AI_ACTIONS={'库存低于阈值':['改库存至','降价','下架商品','仅提醒'],'广告 ROAS 低于阈值':['暂停广告','仅提醒'],'有差评待回复':['仅提醒'],'待发货超时':['仅提醒'],'商品发布失败':['仅提醒']}
const TT_AI_TPL=[
 {name:'低库存补货（阈值 20 → 补至 60）',trigger:'库存低于阈值',cond:20,action:'改库存至',actVal:60,desc:'在售商品可售库存低于 20 件时，一键补货至 60 件'},
 {name:'ROAS 过低暂停广告（< 1.5）',trigger:'广告 ROAS 低于阈值',cond:1.5,action:'暂停广告',actVal:0,desc:'运行中计划 ROAS 低于 1.5 时，暂停计划（与广告规则当日互斥）'},
 {name:'差评待回复提醒',trigger:'有差评待回复',cond:0,action:'仅提醒',actVal:0,desc:'1–2 星差评未回复时生成服务提醒'},
 {name:'待发货超时提醒（超 48 小时）',trigger:'待发货超时',cond:2,action:'仅提醒',actVal:0,desc:'待发货订单超过 2 天未交接时生成履约提醒'},
 {name:'滞销款降价 10%',trigger:'库存低于阈值',cond:300,action:'降价',actVal:10,desc:'指定店铺库存低于 300 的商品统一下调售价 10%'},
 {name:'审核中商品临时下架',trigger:'商品发布失败',cond:0,action:'下架商品',actVal:0,desc:'商品发布失败时生成处理提醒并提示下架'}
]
function ttAutoPage(sc){
 const s=ttS(),tab=['规则列表','执行记录','模板规则'].includes(s.tab)?s.tab:'规则列表'
 const rules=tiktokDb.aiRules,runs=tiktokDb.aiRuns.slice().sort((a,b)=>a.at<b.at?1:-1)
 const head=title('AI 自动化','原子动作编排：触发源 → 条件 → 动作 → 生效范围 · 写动作需预览确认，与广告规则当日互斥')+
  ttKpi([['规则总数',rules.length],['启用',rules.filter(r=>r.status==='启用').length],['停用',rules.filter(r=>r.status==='停用').length],['累计命中',rules.reduce((a,r)=>a+(r.hits||0),0)],['执行记录',runs.length]])+
  ttTabs([['规则列表','规则列表',rules.length],['执行记录','执行记录',runs.length],['模板规则','模板规则',TT_AI_TPL.length]],tab)
 if(tab==='执行记录'){
  const pg=pkPaged(TT,runs)
  return head+pkCard('',pkTable(['执行 ID','时间','规则','命中对象','结果','说明'],pg.rows.map(r=>[esc(r.id),esc(r.at),esc(r.ruleName),pkNum(r.targets),pkBadge(r.result),esc(r.detail)]),'暂无执行记录')+pkPager(TT,pg))
 }
 if(tab==='模板规则'){
  return head+pkCard('模板规则（可一键启用为规则，启用后仍可在规则列表编辑）',pkTable(['模板名称','触发条件','动作','说明','操作'],TT_AI_TPL.map((t,i)=>[`<b>${esc(t.name)}</b>`,`${esc(t.trigger)}${t.cond?'（阈值 '+t.cond+'）':''}`,pkTag(t.action,t.action==='仅提醒'?'info':'warn'),esc(t.desc),ttBtn('aiUseTpl','启用此模板',i)]),'暂无模板'))
 }
 return head+ttTools(`<span class="muted">规则只评估当前店铺范围；涉及改库存 / 改价 / 上下架 / 暂停广告的动作必须点击「立即执行」并确认预览。</span>`+ttBtn('aiNew','新建规则','','primary'))+
  pkCard('',pkTable(['规则 ID','规则名称','触发条件','动作','生效范围','状态','最近执行','命中次数','操作'],rules.map(r=>[esc(r.id),`<b>${esc(r.name)}</b>`,`${esc(r.trigger)}${r.cond?' '+r.cond:''}`,pkTag(r.action+(r.actVal?' · '+r.actVal:'')  ,r.action==='仅提醒'?'info':'warn'),esc(r.scope)+(r.scope==='指定店铺'&&r.shop!==''&&r.shop!==null?' · '+ttShop(+r.shop).short:''),pkBadge(r.status),esc(r.lastRun||'—'),pkNum(r.hits||0),ttActCol(ttBtn('aiExec',r.status==='启用'?'立即执行':'执行(已停用)',r.id),ttBtn('aiEdit','编辑',r.id),ttBtn('aiToggle',r.status==='启用'?'停用':'启用',r.id))]),'暂无规则'))
}
// 规则命中预览：返回 {apply:[{kind,obj,label,before,after,run}], skip:[{label,reason}]}
function ttAiPlan(r){
 const useShop=r.scope==='指定店铺'&&r.shop!==''&&r.shop!==null
 const sc=new Set([...ttScope()].filter(i=>!useShop||i===+r.shop))
 const apply=[],skip=[]
 const floor=p=>Math.round(((p.cost||0)/(1-TT_MIN_MARGIN))*100)/100
 if(r.trigger==='库存低于阈值'){
  const list=tiktokDb.products.filter(p=>sc.has(p.shop)&&p.status==='在售'&&p.stock<r.cond)
  list.forEach(p=>{
   if(r.action==='改库存至'){const v=Math.round(r.actVal);if(!(v>0))return skip.push({label:p.name,reason:'动作值无效'});apply.push({kind:'prod',id:p.id,label:p.name,desc:`库存 ${p.stock} → ${v}`,run:()=>{p.stock=v;p.updatedAt=pkDay(0)}})}
   else if(r.action==='降价'){const np=Math.round(p.price*(1-r.actVal/100)*100)/100;if(np<floor(p))return skip.push({label:p.name,reason:'降价后 '+ttMoney(np)+' 低于成本底线 '+ttMoney(floor(p))});apply.push({kind:'prod',id:p.id,label:p.name,desc:`售价 ${ttMoney(p.price)} → ${ttMoney(np)}`,run:()=>{p.price=np;p.updatedAt=pkDay(0)}})}
   else if(r.action==='下架商品')apply.push({kind:'prod',id:p.id,label:p.name,desc:'状态 在售 → 下架',run:()=>{p.status='下架';p.updatedAt=pkDay(0)}})
   else apply.push({kind:'prod',id:p.id,label:p.name,desc:'仅提醒，不修改数据',run:()=>{}})
  })
 }
 if(r.trigger==='广告 ROAS 低于阈值'){
  const list=tiktokDb.campaigns.filter(c=>sc.has(c.shop)&&c.status==='运行中'&&c.roas<r.cond)
  list.forEach(c=>{
   if(r.action==='暂停广告'){
    const blocked=tiktokDb.adLogs.some(l=>l.obj===c.id&&String(l.at).startsWith(pkDay(0))&&l.field==='状态'&&l.to==='已暂停')
    if(blocked)return skip.push({label:c.name,reason:'今日已由广告规则暂停处理（当日互斥）'})
    apply.push({kind:'ad',id:c.id,label:c.name,desc:`状态 运行中 → 已暂停（ROAS ${c.roas.toFixed(2)}）`,run:()=>{c.status='已暂停';ttAdLog(c.id,c.name,'状态','运行中','已暂停','AI 自动化 · '+r.name)}})
   }else apply.push({kind:'ad',id:c.id,label:c.name,desc:'仅提醒，不修改数据',run:()=>{}})
  })
 }
 if(r.trigger==='有差评待回复'){
  tiktokDb.reviews.filter(x=>sc.has(x.shop)&&x.rating<=2&&x.status==='待回复').forEach(x=>apply.push({kind:'review',id:x.id,label:x.product,desc:'差评待回复（1–2 星），生成服务提醒',run:()=>{}}))
 }
 if(r.trigger==='待发货超时'){
  tiktokDb.orders.filter(o=>sc.has(o.shop)&&o.status==='待发货'&&o.date<=pkDay(-Math.max(1,Math.round(r.cond||0)))).forEach(o=>apply.push({kind:'order',id:o.id,label:o.id+' · '+o.product,desc:'待发货超时，生成履约提醒',run:()=>{}}))
 }
 if(r.trigger==='商品发布失败'){
  tiktokDb.tasks.filter(t=>sc.has(t.shop)&&t.status==='失败').forEach(t=>apply.push({kind:'task',id:t.id,label:t.name,desc:'发布失败：'+(t.failReason||'待查看错误码'),run:()=>{}}))
 }
 return {apply,skip}
}
function ttAiRuleModal(r){
 const isEdit=!!r
 const v=r||{name:'',trigger:'库存低于阈值',cond:20,action:'改库存至',actVal:60,scope:'全部店铺',shop:''}
 const shops=[['','—']].concat(ttScoped().map(sh=>[sh.i,sh.name]))
 modal((isEdit?'编辑规则 · '+esc(v.id):'新建自动化规则'),`<div class="pkRow">${ttInput('ttAIName','规则名称','例如：低库存自动补货',v.name)}</div>
  <div class="pkRow">${ttSelF('ttAITrigger','触发源',TT_AI_TRIGGERS,v.trigger)}${ttInput('ttAICond','触发阈值（库存件数 / ROAS / 超时天数）','',v.cond,'number')}</div>
  <div class="pkRow">${ttSelF('ttAIAction','动作',TT_AI_ACTIONS[v.trigger]||['仅提醒'],TT_AI_ACTIONS[v.trigger]?.includes(v.action)?v.action:'仅提醒')}${ttInput('ttAIActVal','动作值（补货件数 / 降价 %）','留空表示不适用',v.actVal||'','number')}</div>
  <div class="pkRow">${ttSelF('ttAIScope','生效范围',['全部店铺','指定店铺'],v.scope)}${ttSelF('ttAIShop','指定店铺（指定范围时生效）',shops,v.shop===null||v.shop===undefined?'':v.shop)}</div>
  <p class="hintTxt">可选动作随触发源变化：库存 → 改库存至 / 降价 / 下架商品 / 仅提醒；ROAS → 暂停广告 / 仅提醒；其余触发源仅提醒。写动作执行前必须预览确认。</p>`+ttActs(ttBtn('aiSave',isEdit?'保存规则':'创建规则','','primary')),true)
}
function ttAiSave(){
 const s=ttS(),id=s.editKey
 const name=ttVal('ttAIName'),trigger=ttVal('ttAITrigger'),cond=ttNum('ttAICond'),action=ttVal('ttAIAction'),actRaw=ttVal('ttAIActVal'),scope=ttVal('ttAIScope'),shop=ttVal('ttAIShop')
 if(!name)return notify('请填写规则名称')
 if(!TT_AI_TRIGGERS.includes(trigger))return notify('请选择触发源')
 if(!TT_AI_ACTIONS[trigger].includes(action))return notify('该触发源不支持所选动作')
 if(!Number.isFinite(cond)||cond<0)return notify('请输入有效的触发阈值')
 const actVal=action==='仅提醒'?0:(actRaw===''?NaN:Number(actRaw))
 if(action==='改库存至'&&!(actVal>0))return notify('补货件数必须大于 0')
 if(action==='降价'&&!(actVal>0&&actVal<90))return notify('降价比例应在 1–89% 之间')
 if(scope==='指定店铺'&&(shop===''||!ttIn(+shop)))return notify('请选择授权范围内的店铺')
 const rec={name,trigger,cond:Math.round(cond*100)/100,action,actVal:action==='仅提醒'?0:actVal,scope,shop:scope==='指定店铺'?+shop:'',lastRun:'—'}
 if(id){const r=ttFind(tiktokDb.aiRules,id);if(!r)return notify('规则不存在');Object.assign(r,rec);ttSave();dialog.close();notify('已保存规则 '+r.id);render();return}
 const rid='TTAI-'+(++tiktokDb.seq.ai)
 tiktokDb.aiRules.unshift({id:rid,...rec,status:'启用',hits:0});ttSave();dialog.close();notify('已创建规则 '+rid);render()
}
// —— 写操作 ——
Object.assign(TTD,{
 aiNew(){ttAiRuleModal()},
 aiEdit(d){const r=ttFind(tiktokDb.aiRules,d.key);if(!r)return notify('规则不存在');ttS().editKey=r.id;ttAiRuleModal(r)},
 aiSave(){ttAiSave()},
 aiToggle(d){
  const r=ttFind(tiktokDb.aiRules,d.key);if(!r)return notify('规则不存在')
  r.status=r.status==='启用'?'停用':'启用';ttSave();notify('规则 '+r.name+' → '+r.status);render()
 },
 aiUseTpl(d){
  const t=TT_AI_TPL[+d.key];if(!t)return notify('模板不存在')
  if(tiktokDb.aiRules.some(r=>r.trigger===t.trigger&&r.action===t.action&&r.cond===t.cond))return notify('已存在相同条件的规则，请在规则列表编辑')
  const rid='TTAI-'+(++tiktokDb.seq.ai)
  tiktokDb.aiRules.unshift({id:rid,name:t.name,trigger:t.trigger,cond:t.cond,action:t.action,actVal:t.actVal,scope:'全部店铺',shop:'',status:'启用',lastRun:'—',hits:0})
  ttSave();notify('已按模板启用规则 '+rid);render()
 },
 aiExec(d){
  const r=ttFind(tiktokDb.aiRules,d.key);if(!r)return notify('规则不存在')
  if(r.status!=='启用')return notify('规则已停用，请先启用再执行')
  const plan=ttAiPlan(r)
  if(!plan.apply.length&&!plan.skip.length)return notify('当前范围没有命中条件的对象')
  const write=r.action!=='仅提醒'
  modal('执行预览 · '+esc(r.name),`<p>触发：${esc(r.trigger)} ${esc(String(r.cond))} · 动作：<b>${esc(r.action)}${r.action!=='仅提醒'?' · '+esc(String(r.actVal)):''}</b> · 命中 <b>${plan.apply.length}</b> 个${plan.skip.length?'，跳过 '+plan.skip.length+' 个':''}</p>
   ${plan.apply.length?pkTable(['对象','处理'],plan.apply.map(x=>[esc(x.label),esc(x.desc)]),''):'<p class="muted">没有可处理对象。</p>'}
   ${plan.skip.length?`<div class="pkNotice">跳过：${esc(plan.skip.slice(0,4).map(s=>s.label+'（'+s.reason+'）').join('；'))}${plan.skip.length>4?' 等':''}</div>`:''}
   <p class="hintTxt">${write?'写动作确认后立即修改数据并写入执行记录；':'仅生成提醒，不修改任何数据。'}</p>`+ttActs(ttBtn('aiExecDo',write?'确认执行（'+plan.apply.length+' 个）':'生成提醒（'+plan.apply.length+' 条）','','primary')),true)
  ttS().editKey=r.id
 },
 aiExecDo(){
  const r=ttFind(tiktokDb.aiRules,ttS().editKey);if(!r)return notify('规则不存在')
  if(r.status!=='启用')return notify('规则已停用，请先启用再执行')
  const plan=ttAiPlan(r);if(!plan.apply.length&&!plan.skip.length)return notify('当前范围没有命中条件的对象')
  plan.apply.forEach(x=>x.run())
  const res=!plan.apply.length?'已跳过':'成功'
  tiktokDb.aiRuns.unshift({id:'TTAIR-'+(++tiktokDb.seq.air),ruleId:r.id,ruleName:r.name,at:pkDay(0)+' 现在',targets:plan.apply.length,result:res,detail:!plan.apply.length?'全部命中对象被跳过：'+(plan.skip[0]?.reason||'—'):(r.action==='仅提醒'?'已生成 '+plan.apply.length+' 条提醒':'已执行 '+r.action+'，处理 '+plan.apply.length+' 个对象')})
  r.hits=(r.hits||0)+plan.apply.length;r.lastRun=pkDay(0);ttSave();dialog.close();notify('规则已执行，处理 '+plan.apply.length+' 个对象'+(plan.skip.length?'，跳过 '+plan.skip.length+' 个':''));render()
 }
})