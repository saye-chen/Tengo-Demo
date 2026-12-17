<script>
(function(){
const errs=[];let pass=0,passNames=[];
const ok=(c,m)=>{if(!c)throw Error(m)};
const fresh=()=>{db=JSON.parse(JSON.stringify(defaultDb()));state.tab='';state.q='';state.page=1;state.fShop='';state.fState='';state.fCat='';state.fOwner='';state.market='';state.shop='';state.fType='';state.fOrigin='';state.fTplQ='';state.fTplShop='';state.fTplState='';state.fSite='';state.fSrc='';state.fTgt='';state.fGlobal='';state.fPlatform='';state.fAssignee='';state.sTab='';state.gTab='';picked.clear();siPicked.clear();try{dialog.close()}catch(_){}};
const goto=(pg,tb)=>{fresh();history.replaceState(null,'','#'+pg);route();if(tb){state.tab=tb;render()}};
function T(name,fn){try{fn();pass++;passNames.push(name)}catch(e){errs.push(name+' :: '+e.message)}}
const chkAll=sel=>{const bs=[...dialog.querySelectorAll(sel)];bs.forEach(b=>b.checked=true);return bs.length};
const fire=el=>{el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))};

T('1 认领确认闭环',()=>{
 fresh();history.replaceState(null,'','#公共/选品市场');route();
 const n0=db.drafts.length;claim(0);
 const n=chkAll('dialog input[type=checkbox]:not(:disabled)');ok(n>0,'认领弹窗没有可勾选项');
 const dup=dialog.querySelector('.dupOk');if(dup&&!dup.checked)dup.checked=true;
 dialog.querySelector('[data-confirm]').click();
 ok(db.drafts.length>n0,'认领后没有新草稿 len='+db.drafts.length);
 const nd=db.drafts[db.drafts.length-1];ok(nd.source&&nd.source.type==='公共采集','新草稿来源缺失 '+JSON.stringify(nd.source));
 ok(db.log.length>10,'未写流转日志');
});
T('2 草稿编辑保存往返',()=>{
 goto('商品管理/采集箱');action({act:'draftEdit',key:'D1006'});ok(dialog.open&&$('#dName'),'编辑弹窗未打开');
 ok($('#dName').value.includes('保温杯'),'名称未回填 '+$('#dName').value);
 $('#dName').value=$('#dName').value+'（改）';const w0=$('#dWeight').value;ok(w0!=='','重量未回填');
 action({act:'draftSave',key:'D1006'});
 ok(!dialog.open,'保存后弹窗未关闭（可能有校验错误：'+(dialog.querySelector('.formErr')||{}).innerText+'）');
 ok(getDraft('D1006').name.includes('（改）'),'草稿名称未保存');
});
T('3 全球链路发布闭环 D1006',()=>{
 goto('商品管理/采集箱');action({act:'draftPublish',key:'D1006'});ok(dialog.open,'发布弹窗未打开');
 const n=chkAll('input[name=pubShop]:not(:disabled)');ok(n>=1,'没有可勾选发布店铺');
 action({act:'draftDoPublish',key:'D1006'});
 const d=getDraft('D1006');ok(d.globalItemId,'未创建全球商品：'+lastGlobalErr);ok(!dialog.open,'发布后弹窗未关闭');
 const ts=db.publishTasks.filter(t=>t.draftId==='D1006');ok(ts.length>=1,'未创建发布任务');
 ts.forEach(t=>settleTask(t.taskId));
 const bad=ts.filter(t=>t.status!=='成功');ok(!bad.length,'任务未成功：'+bad.map(t=>t.taskId+':'+t.status+':'+t.failReason).join(' | '));
 const sis=db.shopItems.filter(si=>si.globalItemId===d.globalItemId);ok(sis.length===ts.length,'店铺商品数不等于成功任务数 '+sis.length+' vs '+ts.length);
 ok(sis.every(si=>si.origin==='global'),'origin 应为 global');
 ok((d.targets||[]).every(t=>t.status==='成功'&&t.itemId),'targets 未回写成功 '+JSON.stringify(d.targets));
 // 在线商品可见
 history.replaceState(null,'','#商品管理/在线商品');route();state.tab='全球商品';render();
 ok($('#page').innerText.includes('POD 定制保温杯'),'在线商品·全球商品看不到刚发布的商品');
 state.tab='店铺商品';render();ok($('#page').innerText.includes('POD 定制保温杯'),'在线商品·店铺商品看不到刚发布的商品');
});
T('4 普通链路发布闭环 D1005',()=>{
 goto('商品管理/采集箱');const d=getDraft('D1005');const errs0=(typeof draftErrors==='function'?draftErrors(d):[]);
 action({act:'draftPublish',key:'D1005'});ok(dialog.open,'发布弹窗未打开');
 action({act:'draftDoPublish',key:'D1005'});
 const ts=db.publishTasks.filter(t=>t.draftId==='D1005');ok(ts.length===1,'普通商品应创建 1 个任务 got '+ts.length+' errs='+errs0);
 settleTask(ts[0].taskId);ok(ts[0].status==='成功','普通任务失败：'+ts[0].failReason);
 const si=db.shopItems.find(x=>x.itemId===ts[0].itemId);ok(si&&si.origin==='local','未生成店铺商品');
});
T('5 失败任务重试',()=>{
 goto('商品管理/发布记录');const t=db.publishTasks.find(x=>x.status==='失败');ok(t,'种子数据没有失败任务');
 action({act:'taskRetry',key:t.taskId});
 ok(t.status==='待发布','重试后状态 '+t.status);ok(t.attempt>=2,'attempt 未递增 '+t.attempt);
 settleTask(t.taskId);ok(t.status==='成功','重试后仍失败：'+t.failReason);
});
T('6 在线商品店铺编辑保存',()=>{
 fresh();history.replaceState(null,'','#商品管理/在线商品');route();state.tab='店铺商品';render();
 const si=db.shopItems[0];const key=si.shopIdx+':'+si.itemId;
 action({act:'siEdit',key});ok(dialog.open,'店铺商品编辑弹窗未打开');
 const p=$('.smPrice');ok(p,'无价格输入框');const old=si.models[0].price;const s=stores[si.shopIdx];
 const nv=Math.min(s.priceLimit[1],Math.max(s.priceLimit[0],Math.round(old*1.1*100)/100));
 p.value=(nv===old)?Math.min(s.priceLimit[1],old+1):nv;
 action({act:'siSave',key});
 ok(!dialog.open,'保存后弹窗未关闭 hint='+((dialog.querySelector('#siHint')||{}).innerText||''));
 ok(db.shopItems.find(x=>x.itemId===si.itemId&&x.shopIdx===si.shopIdx).models[0].price===+p.value,'价格未保存');
});
T('7 店铺商品下架/上架切换',()=>{
 const si=db.shopItems[0];const key=si.shopIdx+':'+si.itemId;const st0=si.status;
 action({act:'siToggle',key});ok(si.status!==st0,'siToggle 未改变状态');action({act:'siToggle',key});ok(si.status===st0,'siToggle 未切回');
});
T('8 全球详情改多仓库存联动',()=>{
 fresh();history.replaceState(null,'','#商品管理/在线商品');route();state.tab='全球商品';render();
 const d=db.drafts.find(x=>x.globalItemId&&(x.targets||[]).some(t=>t.status==='成功'&&t.itemId));ok(d,'无已发布全球商品');
 openGlobalDetail(d.id);ok(dialog.open,'全球详情未打开');
 action({act:'globalStock',key:d.id});ok(dialog.open&&dialog.querySelector('.gsLoc'),'改库存弹窗未打开');
 const el=dialog.querySelector('.gsLoc');const ov=+el.value;el.value=String(ov+7);const gi=+el.dataset.gi,loc=el.dataset.loc;
 action({act:'globalStockSave',key:d.id});
 const m=d.models[gi];ok(globalLocs(m)[loc]===ov+7,'多仓库存未保存 '+JSON.stringify(globalLocs(m)));
});
T('9 批量改价/改库存/分配/转交/套模板',()=>{
 goto('商品管理/采集箱');picked.add('D1009');picked.add('D1014');
 action({act:'batchPrice'});ok(dialog.open&&$('#bpVal'),'批量改价弹窗未打开');
 $('#bpVal').value='66';action({act:'batchPriceDo'});ok(getDraft('D1009').models.every(m=>m.price===66),'批量改价未生效 '+JSON.stringify(getDraft('D1009').models.map(m=>m.price)));
 picked.add('D1009');action({act:'batchStock'});ok(dialog.open&&$('#bsVal'),'批量改库存弹窗未打开');
 $('#bsVal').value='30';action({act:'batchStockDo'});ok(getDraft('D1009').models.every(m=>m.stock===30),'批量改库存未生效 '+JSON.stringify(getDraft('D1009').models.map(m=>m.stock)));
 picked.clear();picked.add('D1014');action({act:'batchAssign'});ok(dialog.open,'批量分配弹窗未打开');
 const cbs=[...dialog.querySelectorAll('.assignShop')];ok(cbs.length>0,'无可分配店铺 d='+JSON.stringify(getDraft('D1014').targets));
 cbs[0].checked=true;const dst=cbs[0].dataset.draft,asi=+cbs[0].value;action({act:'batchAssignDo'});
 ok((getDraft(dst).targets||[]).some(t=>t.shopIdx===asi),'分配店铺未写入 target');
 picked.clear();picked.add('D1009');
 picked.clear();picked.add('D1009');action({act:'batchTransfer'});action({act:'batchTransferDo',key:'u2'});
 ok(getDraft('D1009').assignee==='u2','转交未生效 '+getDraft('D1009').assignee);
 picked.clear();picked.add('D1009');action({act:'batchTemplate'});action({act:'batchTemplateDo',key:'TPL1'});ok(dialog.open&&dialog.innerText.includes('批量套用结果'),'批量套用结果弹窗缺失');dialog.close();
});
T('10 批量发布混合链路',()=>{
 goto('商品管理/采集箱');picked.add('D1006');picked.add('D1005');
 action({act:'batchPublish'});ok(dialog.open&&dialog.innerText.includes('A 组'),'批量发布计划弹窗异常');
 action({act:'batchPublishConfirm'});
 const ts=db.publishTasks.filter(t=>['D1006','D1005'].includes(t.draftId));ok(ts.length>=2,'批量发布未创建任务 '+ts.length);
 ts.forEach(t=>settleTask(t.taskId));
 const bad=ts.filter(t=>t.status!=='成功');ok(!bad.length,'批量发布有失败：'+bad.map(t=>t.productName+':'+t.failReason).join(' | '));
});
T('11 新建商品草稿保存',()=>{
 goto('商品管理/采集箱');action({act:'draftNew'});ok(dialog.open&&$('#dName'),'新建商品弹窗未打开');
 const n0=db.drafts.length;
 action({act:'draftSave',key:'new'});ok(dialog.open&&dialog.querySelector('.formErr'),'空表单保存应被预检拦截');
 $('#dName').value='测试新建商品';$('#dDesc').value='描述';$('#dBrand').value='Tengo';$('#dWeight').value='0.3';$('#dDays').value='2';
 editing.categoryId=100024;editing.categoryName=catPath(100024);editing.images=['img_blank_1'];editing.models=[{label:'默认',tiers:[],sku:'T-001',price:19.9,stock:10,cost:8}];editing.attributes={};openDraftForm();$('#dName').value='测试新建商品';$('#dDesc').value='描述';$('#dBrand').value='Tengo';$('#dWeight').value='0.3';$('#dDays').value='2';dialog.querySelectorAll('.attrInput').forEach(el=>{if(el.tagName==='SELECT'){const o=[...el.options].find(x=>x.value);if(o)el.value=o.value}else if(el.type==='checkbox'){el.checked=true}else if(el.type==='radio'){el.checked=true}else if(!el.value)el.value='素色'});dialog.querySelectorAll('select.attrInput, .attrMs select').forEach(el=>{if(!el.value){const o=[...el.options].find(x=>x.value);if(o)el.value=o.value}});const skuEl=dialog.querySelector('.mSku');if(skuEl)skuEl.value='T-001';const prEl=dialog.querySelector('.mPrice');if(prEl)prEl.value='19.9';const stEl=dialog.querySelector('.mStock');if(stEl)stEl.value='10';
 action({act:'draftSave',key:'new'});
 ok(db.drafts.length===n0+1,'新建草稿未落库 len='+db.drafts.length+' 仍开='+dialog.open+' err='+((dialog.querySelector('.formErr')||{}).innerText||''));
});
T('12 新建普通商品草稿',()=>{
 goto('商品管理/采集箱');action({act:'draftNewStd'});ok(dialog.open,'新建普通商品弹窗未打开');
 action({act:'draftNewStdPick',key:'3'});ok(dialog.open&&$('#dName'),'普通商品表单未打开');
});
T('13 草稿移除确认',()=>{
 goto('商品管理/采集箱');const n0=db.drafts.length;const c=db.drafts.find(d=>canRemoveDraft(d));ok(c,'无可移除草稿');
 action({act:'draftRemove',key:c.id});ok(dialog.open,'移除确认弹窗未打开');action({act:'draftRemoveConfirm',key:c.id});
 ok(db.drafts.length===n0-1&&!getDraft(c.id),'草稿未移除');
});
T('14 发布记录详情/查看商品',()=>{
 fresh();history.replaceState(null,'','#商品管理/发布记录');route();
 const t=db.publishTasks.find(x=>x.status==='成功'&&x.itemId);ok(t,'无成功任务');
 action({act:'taskDetail',key:t.taskId});ok(dialog.open&&dialog.innerText.includes(t.taskId),'任务详情弹窗异常');dialog.close();
 action({act:'viewShopItem',key:t.shopIdx+':'+t.itemId});route();
 ok(current.id==='商品管理/在线商品','未跳到在线商品 '+current.id);
});
document.body.innerText='FLOW pass='+pass+' errs='+errs.length+'\n'+errs.join('\n')+'\n-- pass: '+passNames.join(' | ');
})();
</script>
