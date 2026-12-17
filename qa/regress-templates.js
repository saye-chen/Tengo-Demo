<script>
(function(){
const errs=[];let n=0;
const ok=(c,m)=>{if(!c)throw Error(m)};
const badRe=/NaN|undefined|Infinity/;
const goPage=id=>{history.replaceState(null,'','#'+id);route()};
const fresh=()=>{db=JSON.parse(JSON.stringify(defaultDb()));state.tab='';state.q='';state.page=1;state.fShop='';state.fState='';state.fCat='';state.fOwner='';state.market='';state.shop='';state.fType='';state.fOrigin='';state.fTplQ='';state.fTplShop='';state.fTplState='';state.sTab='';state.gTab='';picked.clear();siPicked.clear();try{dialog.close()}catch(_){}};
function T(name,fn){try{fn();n++}catch(e){errs.push(name+' :: '+e.message)}}
T('1 全路由渲染无 NaN/undefined',()=>{
 for(const r of routes){history.replaceState(null,'','#'+r.id);route();
  for(const tb of [null,...document.querySelectorAll('#page [data-tab]')]){if(tb){state.tab=tb.dataset.tab;render()}
   const h=$('#page').innerHTML;ok(!badRe.test(h),r.id+'/'+(tb?tb.dataset.tab:'')+' '+((h.match(/.{0,40}(NaN|undefined|Infinity).{0,40}/)||[''])[0]))}}
});
T('2 模板管理 4 tab 列表',()=>{
 fresh();goPage('商品管理/模板管理');state.tab='';render();
 ok(document.querySelectorAll('#page tbody tr').length===3,'product rows '+document.querySelectorAll('#page tbody tr').length);
 state.tab='尺码表模板';render();ok(document.querySelectorAll('#page tbody tr').length>=5,'sc rows');ok($('#page').innerText.includes('1500008607'),'sc id');ok($('#page').innerText.includes('类目默认'),'default tag');
 state.tab='物流模板';render();ok(document.querySelectorAll('#page tbody tr').length===2,'logistics rows');
 state.tab='定价模板';render();ok(document.querySelectorAll('#page tbody tr').length===2,'pricing rows');
 action({act:'tplCalc',key:'TPL6'});ok($('#calcOut')&&$('#calcOut').innerText.includes('全球价（CNY）')&&$('#calcOut').innerText.includes('÷ (1 −'),'calc out');dialog.close();
});
T('3 新建商品模板=完整商品表单（类目级）',()=>{
 fresh();goPage('商品管理/模板管理');state.tab='商品模板';render();
 const c0=db.templates.length;
 action({act:'tplNew',key:'product'});ok(dialog.open&&$('#tplName')&&$('#dName')&&$('#dCat')&&$('#dBand')===null,'模板表单未打开或缺少字段');
 ok(db.templates.length===c0,'新建打开时不应提前写入 db');
 ok(!$('#secPf'),'模板表单不应有预检段');ok(!dialog.innerText.includes('创建并发布到店铺'),'模板表单不应有发布按钮');
 // 未填名称/类目保存 → 拦截
 action({act:'tplFormSave'});ok(dialog.querySelector('.formErr'),'空保存应提示模板名称/类目');
 // 用类目选择器选连衣裙 100022（catPick 走 readDraftForm+openDraftForm → 模板模式重渲染）
 editing.categoryId=100022;editing.brand='Tengo';openDraftForm();
 // 此时编辑态在模板模式，设置字段
 $('#tplName').value='连衣裙 · 跨境标准模板';$('#dName').value='法式碎花连衣裙';$('#dDesc').value='雪纺面料，收腰显瘦';$('#dWeight').value='0.25';$('#dDays').value='3';$('#dW').value='30';$('#dL').value='20';$('#dH').value='3';
 const attrEl=dialog.querySelector('.attrInput');if(attrEl){attrEl.value=attrEl.options&&attrEl.options[1]?attrEl.options[1].value:'测试值';}
 action({act:'tplFormSave'});
 ok(!dialog.open,'保存后弹窗未关闭 err='+((dialog.querySelector('.formErr')||{}).innerText||''));
 ok(db.templates.length===c0+1,'新建商品模板未落库 '+db.templates.length);
 const nt=db.templates[0];ok(nt.type==='product'&&nt.scope.categoryId===100022&&nt.title==='法式碎花连衣裙'&&nt.description.includes('雪纺')&&nt.weight===0.25&&nt.dim.l===20&&nt.daysToShip===3,'模板字段未保存 '+JSON.stringify(nt).slice(0,300));
 ok(nt.attributes&&Object.keys(nt.attributes).length>0,'类目属性未保存 '+JSON.stringify(nt.attributes));
 ok(!nt.images,'模板不应保存图片');ok(nt.version===1,'版本 '+nt.version);
});
T('4 新建模板取消/关闭不残留',()=>{
 fresh();goPage('商品管理/模板管理');state.tab='模板管理';state.tab='商品模板';render();
 const c0=db.templates.length;
 action({act:'tplNew',key:'product'});action({act:'tplEditCancel'});
 ok(db.templates.length===c0,'取消后模板数变了 '+db.templates.length);
 action({act:'tplNew',key:'logistics'});dialog.close();// 直接 × 关闭
 ok(db.templates.length===c0,'关闭后模板数变了 '+db.templates.length);
});
T('5 新建物流模板（内存草稿 → 保存）',()=>{
 fresh();goPage('商品管理/模板管理');state.tab='物流模板';render();
 const c0=db.templates.length;
 action({act:'tplNew',key:'logistics'});ok($('#tplName'),'物流编辑弹窗未打开');$('#tplName').value='测试物流';$('#tplWeight').value='0.45';$('#tplDays').value='3';$('#tplDimW').value='12';$('#tplDimL').value='18';$('#tplDimH').value='6';
 action({act:'tplEditSave',key:tplDraft.id});
 ok(db.templates.length===c0+1,'未新增 '+db.templates.length);const nt=db.templates.find(t=>t.name==='测试物流');ok(nt&&nt.version===1&&nt.weight===0.45&&nt.dim.l===18,'saved '+JSON.stringify(nt).slice(0,160));
});
T('6 编辑商品模板（作用域 + 版本）',()=>{
 fresh();goPage('商品管理/模板管理');state.tab='商品模板';render();
 action({act:'tplEdit',key:'TPL3'});ok(dialog.open&&$('#tplName')&&$('#tplName').value.includes('蓝牙耳机'),'编辑未回填 '+($('#tplName')||{}).value);
 document.querySelector('.tplShopChk[value="0"]').checked=true;$('#tplName').value='蓝牙耳机 · 含属性与颜色规格';
 action({act:'tplFormSave'});
 const t3=db.templates.find(t=>t.id==='TPL3');ok(t3.scope.shopIdxs.join()==='0'&&t3.version===2,'scope/version '+JSON.stringify(t3.scope)+' v'+t3.version);
 ok(t3.attributes&&t3.tier&&t3.tier.length,'属性规格丢失');
});
T('7 套用商品模板差异预览含标题/描述/属性/规格',()=>{
 fresh();goPage('商品管理/采集箱');state.tab='';state.q='';state.page=1;render();
 const d=getDraft('D1006');editing=JSON.parse(JSON.stringify(d));editing.categoryId=100022;editing.categoryName=catPath(100022);openDraftForm();
 action({act:'tplPreview',key:'TPL3'});ok(dialog.innerText.includes('差异预览'),'preview');dialog.close();
 // 用新建的连衣裙模板套用
 const tpl={id:'TPLT',type:'product',name:'连衣裙模板',status:'active',version:1,scope:{categoryId:100022,shopIdxs:[]},title:'法式碎花连衣裙',description:'雪纺面料',brand:'',weight:.25,dim:{l:20,w:30,h:3},daysToShip:3,condition:'NEW',warranty:0,origin:'中国',attributes:{},tier:[{name:'颜色',options:['红','蓝']}],models:[{label:'红',tiers:['红'],sku:'',price:0,stock:0}]};
 db.templates.unshift(tpl);
 const plan=tplPlan(tpl,editing,'overwrite',false);
 ok(editing.name==='法式碎花连衣裙','标题未套用 '+editing.name);ok(editing.description==='雪纺面料','描述未套用');
 ok(plan.steps.some(s=>s.label==='商品名称')&&plan.steps.some(s=>s.label==='商品描述'),'预览缺标题描述行');
 ok(editing.tier.length===1&&editing.tier[0].name==='颜色','规格未套用 '+JSON.stringify(editing.tier));
});
T('8 尺码表 API 口径：已升级跨境店可用 CBSC 模板并设默认',()=>{
 fresh();goPage('商品管理/模板管理');state.tab='尺码表模板';render();
 ok($('#page').innerText.includes('CBSC'),'列表应标 CBSC 来源');
 action({act:'scDefault',key:'SC1002'});ok(db.sizeCharts.find(x=>x.id==='SC1002').isDefault===true,'跨境已升级店应可设默认');
 // 同 merchant 同类别 SC1001(100011) 不受影响
 ok(db.sizeCharts.find(x=>x.id==='SC1001').isDefault===true,'其他类目默认被误清');
 // 全球商品草稿（merchant M1001）类目 100022 → 自动带出 SC1002 默认模板
 const d=getDraft('D1006');d.categoryId=100022;d.categoryName=catPath(100022);
 const e=effectiveSizeChart(d);ok(e&&e.type==='template'&&e.sizeChartId===1500008608,'全球草稿应自动带出 CBSC 默认 '+JSON.stringify(e));
 editing=JSON.parse(JSON.stringify(d));openDraftForm();
 ok($('#dSizeChart')&&$('#dSizeChart').innerHTML.includes('tpl:SC1002'),'全球草稿尺码表应有 CBSC 模板选项');
 ok($('#dSizeChart').value==='tpl:SC1002','全球草稿应预选默认模板 '+$('#dSizeChart').value);
 dialog.close();
 // 未升级跨境店（店铺 3 SG 未升级）：仅图片
 const d3=getDraft('D1005');d3.categoryId=100022;editing=JSON.parse(JSON.stringify(d3));openDraftForm();
 ok(!$('#dSizeChart').innerHTML.includes('tpl:'),'未升级跨境店不应出现模板选项');dialog.close();
 // 本土店默认仍生效
 const d5={id:'X',type:'standard',shopIdx:5,categoryId:100022,attributes:{},models:[{price:10,stock:1,cost:5}],name:'t',images:['img_blank_1'],weight:.3,dim:{l:1,w:1,h:1},daysToShip:2,warranty:0,targets:[]};
 const e5=effectiveSizeChart(d5);ok(e5&&e5.type==='template'&&e5.sizeChartId===1500008612,'本土店默认 '+JSON.stringify(e5));
 action({act:'scView',key:'SC1001'});ok(dialog.innerText.includes('1500008607')&&dialog.innerText.includes('get_size_chart_list'),'sc view');dialog.close();
});
T('9 认领弹窗勾选「确认再新建」可正常确认（dupOk 不再被当店铺）',()=>{
 fresh();history.replaceState(null,'','#公共/选品市场');route();
 const n0=db.drafts.length;claim(0);
 ok(dialog.querySelector('.dupOk'),'应有 dupOk 勾选框');
 dialog.querySelectorAll('input[type=checkbox]').forEach(b=>{if(!b.disabled)b.checked=true});
 dialog.querySelector('[data-confirm]').click();
 ok(db.drafts.length>n0,'认领确认失败 len='+db.drafts.length+' hint='+$('#hint').textContent);
 const nd=db.drafts[db.drafts.length-1];ok(nd.source&&nd.source.type==='公共采集','新草稿异常 '+JSON.stringify(nd).slice(0,200));
});
T('10 尺码表必填预检（连衣裙缺尺码表拦截）',()=>{
 const d=getDraft('D1006');d.categoryId=100022;d.categoryName=catPath(100022);d.sizeChart=null;
 const pf=preflight(d),it=pf.find(x=>x.label.includes('尺码表'));ok(it&&!it.ok,'缺省应拦截 '+JSON.stringify(it));
 d.sizeChart={type:'template',templateId:'SC1002',sizeChartId:1500008608,name:'x'};
 const pf2=preflight(d),it2=pf2.find(x=>x.label.includes('尺码表'));ok(it2&&it2.ok,'带模板应通过 '+JSON.stringify(it2));
});
T('11 批量套用模板结果明细',()=>{
 fresh();goPage('商品管理/采集箱');state.tab='';render();picked.clear();picked.add('D1006');picked.add('D1001');
 action({act:'batchTemplate'});ok(dialog.innerText.includes('商品模板')&&dialog.innerText.includes('定价模板'),'batch picker');action({act:'batchTemplateDo',key:'TPL2'});
 ok(dialog.innerText.includes('批量套用结果'),'batch result');ok(dialog.innerText.includes('已发布'),'batch detail');dialog.close();picked.clear();render();
});
T('12 模板复制/停用/删除',()=>{
 fresh();goPage('商品管理/模板管理');state.tab='商品模板';render();const c0=db.templates.length;
 action({act:'tplCopy',key:'TPL3'});ok(db.templates.length===c0+1,'copy');const nid=db.templates[0].id;
 action({act:'tplToggle',key:nid});ok(db.templates.find(t=>t.id===nid).status==='disabled','toggle');
 action({act:'tplDel',key:nid});ok(dialog.innerText.includes('删除模板'),'del modal');action({act:'tplDelDo',key:nid});ok(db.templates.length===c0,'del');
});
T('13 新建定价模板（完整公式表单）+ 试算 + 套用',()=>{
 fresh();goPage('商品管理/模板管理');state.tab='定价模板';render();
 const c0=db.templates.length;
 action({act:'tplNew',key:'pricing'});ok(dialog.open&&$('#tplCost')&&$('#tplComm')&&$('#tplProfitMode'),'定价编辑弹窗字段缺失');
 $('#tplName').value='女装 · 30% 毛利定价';
 $('#tplDomShip').value='3';$('#tplPack').value='2';$('#tplFirstLeg').value='0';$('#tplComm').value='12';$('#tplTxn').value='2';$('#tplSvc').value='2.5';$('#tplAds').value='0';$('#tplProfitMode').value='margin';$('#tplProfitVal').value='30';$('#tplDisc').value='0';$('#tplRound').value='.99';
 action({act:'tplEditSave',key:tplDraft.id});
 ok(db.templates.length===c0+1,'定价模板未保存');const t=db.templates[0];ok(t.type==='pricing'&&t.commissionPct===12&&t.profitMode==='margin'&&t.profitVal===30&&t.round==='.99'&&t.domesticShip===3,'定价字段 '+JSON.stringify(t).slice(0,300));
 // 试算：成本 20 → (20+3+2)/(1-0.12-0.02-0.025-0.30)=25/0.535=46.7289 → .99 → 45.99
 const f=pricingFormula(t);ok(Math.abs(f.calc(20)-45.99)<1e-9,'calc '+f.calc(20));
 const exp=tp=>'¥'+tp.calc(products[0]?.cost||30);action({act:'tplCalc',key:t.id});ok($('#calcOut').innerText.includes(exp(f)),'calc modal expect '+exp(f)+' got '+$('#calcOut').innerText.slice(0,120));dialog.close();
 // 套用：D1006 成本 22 → 45.99..(22+5)/.535=50.46→49.99
 const d=getDraft('D1006');d.models.forEach(m=>m.cost=22);const plan=tplPlan(t,d,'overwrite',false);
 ok(d.models.every(m=>m.price===49.99),'套用后价格 '+d.models.map(m=>m.price));ok(plan.steps[0].label.includes('SKU 售价'),'plan label');
});
T('14 定价模板非法参数拦截',()=>{
 fresh();goPage('商品管理/模板管理');action({act:'tplNew',key:'pricing'});ok($('#tplComm'),'pricing form');
 $('#tplName').value='非法';$('#tplComm').value='60';$('#tplTxn').value='20';$('#tplSvc').value='10';$('#tplProfitVal').value='20';$('#tplProfitMode').value='margin';
 const c0=db.templates.length;action({act:'tplEditSave',key:tplDraft.id});
 ok(db.templates.length===c0,'非法参数应被拦截');
});
document.body.innerText='REGRESS pass='+n+' errs='+errs.length+'\n'+errs.join('\n');
})();
</script>
