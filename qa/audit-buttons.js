<script>
(function(){
const errs=[];let nclick=0,ndlg=0;
window.addEventListener('error',e=>errs.push('window.error: '+e.message+' @'+e.lineno));
const badRe=/NaN|undefined|Infinity/;
const fresh=()=>{db=JSON.parse(JSON.stringify(defaultDb()));state.tab='';state.q='';state.page=1;state.fShop='';state.fState='';state.fCat='';state.fOwner='';state.market='';state.shop='';state.fType='';state.fOrigin='';state.fTplQ='';state.fTplShop='';state.fTplState='';picked.clear();try{dialog.close()}catch(_){};};
const goto=(pg,tb)=>{fresh();history.replaceState(null,'','#'+pg);route();if(tb){state.tab=tb;render()}};
const cut=s=>(s||'').slice(0,220);
const pages=['商品管理/采集箱','商品管理/在线商品','商品管理/发布记录','商品管理/模板管理'];
const openers=[];
// ---------- Pass 1: page-level actions ----------
for(const pg of pages){
  fresh();history.replaceState(null,'','#'+pg);route();
  const tabs=[...new Set([...document.querySelectorAll('#page [data-tab]')].map(b=>b.dataset.tab))];
  for(const tb of ['',...tabs]){
    goto(pg,tb);
    const html=$('#page').innerHTML;
    if(badRe.test(html))errs.push('RENDER '+pg+'/'+tb+' '+cut((html.match(/.{0,40}(NaN|undefined|Infinity).{0,40}/)||[''])[0]));
    const els=[...document.querySelectorAll('#page [data-act]')];
    for(const el of els){
      const d={...el.dataset};const snap=JSON.stringify(db);
      nclick++;
      try{
        action(d);
        if(dialog.open){
          if(badRe.test(dialog.innerHTML))errs.push('DIALOG '+pg+' '+JSON.stringify(d)+' '+cut((dialog.innerHTML.match(/.{0,40}(NaN|undefined|Infinity).{0,40}/)||[''])[0]));
          openers.push({pg,tb,d,label:(dialog.querySelector('h3')||{}).textContent||''});
          dialog.close();
        }
      }catch(e){errs.push('ACT '+pg+'/'+tb+' '+JSON.stringify(d)+' :: '+e.message);}
      try{dialog.close()}catch(_){}
      db=JSON.parse(snap);history.replaceState(null,'','#'+pg);route();if(tb){state.tab=tb;render()}
    }
  }
}
// ---------- Pass 2: dialog internal buttons ----------
const seenOp=new Set();
for(const op of openers){
  const sig=op.pg+'|'+JSON.stringify(op.d);if(seenOp.has(sig))continue;seenOp.add(sig);
  goto(op.pg,op.tb);
  try{action({...op.d})}catch(e){errs.push('REOPEN '+sig+' :: '+e.message);dialog.close();continue}
  if(!dialog.open){continue}
  const btnSel='[data-act],[data-op],[data-confirm],[data-go]';
  const inner=[...dialog.querySelectorAll(btnSel)];
  const innerDs=inner.map(b=>({d:{...b.dataset},txt:(b.textContent||'').trim().slice(0,16)}));
  dialog.close();
  for(const it of innerDs){
    if(it.d.act==='tplEditCancel'||it.d.act==='draftCancel'||it.d.action==='close')continue;
    goto(op.pg,op.tb);
    let opened=false;
    try{action({...op.d});opened=dialog.open}catch(e){errs.push('OPEN '+sig+' :: '+e.message);continue}
    if(!opened){dialog.close();continue}
    ndlg++;
    try{
      if(it.d.act)action({...it.d});
      else if(it.d.go){/* nav only */}
      else if(it.d.confirm){/* confirm handled on click */ if(badRe.test(dialog.innerHTML))errs.push('D2 '+sig+' '+it.txt+' invalid')}
      if(dialog.open&&badRe.test(dialog.innerHTML))errs.push('D2 '+sig+' → '+JSON.stringify(it.d)+' '+cut((dialog.innerHTML.match(/.{0,40}(NaN|undefined|Infinity).{0,40}/)||[''])[0]));
    }catch(e){errs.push('D-ACT '+op.label+' ['+it.txt+'] '+JSON.stringify(it.d)+' :: '+e.message)}
    try{dialog.close()}catch(_){}
  }
}
document.body.innerText='AUDIT clicked='+nclick+' dialogActs='+ndlg+' errs='+errs.length+'\n'+errs.join('\n');
})();
</script>
