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
// —— 全球概览：标准 BI 视图 + 全屏大屏模式（全部数字由 marketOverview 同源派生，本地虚构演示数据） ——
const OV_PAL=['#4f8cff','#8b6cff','#22d3ee','#f5a524','#34d399','#f472b6','#60a5fa','#a78bfa','#fbbf24'];
// 世界地图陆地轮廓（Natural Earth 110m land，等距圆柱投影 1000×520，纬度 84°N–58°S，离线内嵌，无外部请求）
const OV_WORLD_PATH='M299 507L293 501L302 506L305 501L307 500L309 500L312 505ZM337 495L340 496L339 498L335 499L334 497L331 499L330 497L333 495L336 496ZM695 490L691 490L691 486L696 487ZM904 457L907 458L912 457L911 466L910 465L908 467L906 467L902 458L902 457ZM981 457L981 459L983 457L984 459L980 466L981 468L976 470L974 476L970 478L963 477L964 473L974 465L978 458L980 456ZM985 440L987 444L987 441L989 445L991 446L996 446L994 451L992 451L989 459L987 460L985 459L987 456L986 454L983 452L985 450L985 444L980 434L984 437ZM964 389L963 390L960 387L956 381L958 383ZM639 357L640 365L639 366L639 364L638 365L638 369L632 395L631 399L626 401L622 399L620 391L621 386L622 385L624 379L622 371L623 367L629 365L633 361L633 358L634 358L637 352ZM899 358L900 361L902 360L904 362L907 377L913 382L916 389L917 389L918 390L919 390L919 394L925 400L925 403L925 407L927 411L925 421L918 438L917 445L912 446L906 451L902 448L903 446L899 450L891 447L888 440L884 438L885 436L884 434L883 436L880 437L883 431L883 428L878 435L876 434L873 427L865 423L850 426L845 428L843 432L833 432L828 436L824 436L820 433L820 431L821 429L821 423L815 403L816 405L815 401L817 404L815 397L817 387L817 390L818 388L824 383L836 380L840 374L840 371L842 368L843 371L844 370L843 368L844 367L845 367L845 365L849 360L850 360L853 358L857 362L860 362L859 360L863 354L868 352L868 350L866 349L868 348L876 352L879 351L880 353L878 356L876 363L889 372L891 371L894 363L893 358L895 348L896 347L897 348ZM846 345L843 345L844 342L847 339L854 338L847 342ZM802 332L807 333L808 331L813 333L814 335L818 336L821 338L818 340L815 338L801 336L793 333L795 329L798 329ZM922 328L917 331L912 329L912 328L916 328L917 326L917 328L919 328L921 325L921 323L923 323ZM873 312L873 318L876 320L879 316L882 314L884 314L902 322L905 325L906 328L910 330L911 332L908 332L909 335L913 341L915 341L915 342L919 345L919 346L911 345L906 337L902 336L898 338L898 341L896 342L892 341L889 338L886 337L886 338L882 338L883 335L885 334L883 327L875 324L871 321L869 323L869 320L867 318L872 317L871 316L867 316L863 311L868 309L872 310ZM848 302L846 306L844 307L834 307L833 310L836 313L837 311L843 310L842 312L841 311L838 315L840 319L842 327L841 328L840 327L841 324L838 325L837 324L838 323L836 321L836 317L834 318L835 328L833 328L832 327L832 320L831 320L830 318L833 306L836 303L841 304L845 304L847 302ZM857 303L857 307L856 306L856 311L854 304L854 301L855 300ZM794 329L791 329L785 323L776 307L774 301L765 289L765 288L771 288L780 300L782 300L788 307L787 310L790 312L791 316L793 316L795 319ZM827 301L831 304L827 305L826 311L824 313L823 322L822 321L819 323L818 320L815 319L811 320L810 319L806 318L806 313L803 309L803 303L805 300L807 302L809 301L809 298L814 296L824 282L825 282L827 286L831 288L831 289L829 289L829 291L827 292L826 296L828 299ZM851 277L851 281L851 285L850 281L848 283L849 285L848 287L845 285L844 282L845 281L843 279L839 282L839 281L840 278L843 276L844 277L846 276L847 275L849 275L848 272L851 274ZM726 285L723 286L722 283L721 278L723 272L727 280ZM844 270L842 275L840 272L842 268L843 268L843 270L845 266ZM829 273L825 277L832 266L832 269ZM849 263L849 267L847 266L848 270L847 270L845 266L847 266L847 264L845 262L848 262ZM837 240L839 241L840 240L840 245L840 248L838 249L838 255L841 255L844 257L845 262L841 258L841 259L839 257L835 257L836 254L835 254L835 255L834 253L833 248L834 249L835 240ZM298 235L306 236L310 239L309 241L306 240L304 241L304 240L302 243L299 241L295 242L293 239L298 240L299 239L298 236L296 236ZM806 239L804 241L802 240L802 237L803 235L808 234L808 235ZM279 224L280 226L282 225L287 230L290 231L290 232L294 233L294 234L284 235L286 233L283 232L281 229L273 226L272 226L273 225L270 225L267 227L264 227L267 224L271 223ZM837 224L835 227L834 221L837 215L839 216ZM874 183L873 186L872 185L869 188L868 187L869 183L871 183L872 182ZM543 168L542 174L535 170L535 168ZM526 157L527 159L527 164L524 165L523 158ZM892 172L890 179L886 181L881 181L877 185L875 184L875 181L864 184L867 186L865 192L863 194L862 193L862 189L859 186L862 185L868 178L874 177L877 178L880 171L882 173L887 168L890 157L893 156L894 161L894 164L892 168ZM900 146L902 147L904 145L904 149L900 150L898 154L893 151L892 155L889 155L888 152L890 149L893 149L894 141ZM157 130L151 129L147 125L144 125L143 122L151 123ZM344 122L342 125L344 124L346 125L345 126L351 127L351 130L353 129L354 134L353 137L350 136L349 133L346 136L344 136L346 134L344 133L335 133L335 132L337 131L335 130L341 122L345 119L346 119ZM899 122L902 128L898 127L896 132L899 136L899 139L897 136L895 139L895 121L893 117L894 112L896 111L895 109L896 109ZM481 116L476 118L472 118L475 114L473 110L479 106L481 106L484 108L483 110L483 113ZM75 98L72 100L70 97L76 96L77 97ZM492 93L489 97L495 96L491 103L494 103L497 108L499 108L501 114L505 114L503 118L504 120L502 122L492 122L490 124L487 123L485 125L484 124L491 119L486 119L485 117L488 116L487 114L487 112L491 112L492 110L490 108L487 107L486 103L484 105L484 102L483 100L486 93ZM263 67L264 69L265 68L273 72L273 73L277 74L275 75L271 75L269 73L262 77L261 75L258 75L260 73L261 67ZM460 64L459 67L462 69L459 72L448 75L437 73L440 72L433 70L438 69L438 68L432 67L434 65L439 64L443 67L447 65L451 66L455 64ZM289 62L286 62L285 60L287 58L291 59L291 61ZM0 55L14 62L14 64L16 65L15 62L23 63L28 66L25 68L21 68L21 72L20 72L11 70L11 68L5 68L3 67L4 66L0 66L2 68L0 70ZM1000 70L996 71L993 71L998 77L998 79L993 79L982 82L973 88L969 86L962 89L961 87L958 89L954 88L950 94L950 96L953 97L953 102L950 102L949 105L950 107L945 109L945 113L940 114L940 117L936 121L932 105L933 100L936 96L940 95L955 84L957 79L953 79L952 82L945 86L943 81L935 83L928 89L931 91L920 92L920 90L916 89L913 91L904 90L895 91L875 107L880 108L881 110L884 111L886 109L889 109L893 113L893 116L891 120L889 130L884 138L875 149L871 151L869 151L867 149L861 154L860 158L854 162L854 164L857 166L860 173L859 179L851 182L850 173L852 173L850 169L849 169L848 170L846 168L848 163L845 161L836 165L839 160L838 158L831 164L828 164L826 166L828 168L830 169L830 170L833 172L836 169L840 170L840 172L836 173L831 180L834 182L839 192L839 194L837 195L839 198L838 204L836 205L830 218L822 224L819 225L817 226L816 225L815 227L808 229L807 233L805 233L805 229L801 228L796 232L794 235L794 238L802 252L804 258L803 265L792 276L791 274L792 271L787 269L785 263L782 261L780 261L780 258L778 259L776 274L777 274L779 280L786 287L790 303L788 303L782 297L778 284L774 277L773 279L774 266L770 246L765 250L762 249L762 241L760 235L757 232L754 224L751 224L751 228L747 227L747 228L742 229L742 232L740 234L736 236L728 245L728 247L723 249L722 270L720 270L719 273L720 274L717 275L715 278L713 275L707 254L704 249L702 229L698 232L696 231L692 227L693 225L693 224L687 220L684 215L671 216L659 213L658 209L657 208L652 211L643 206L639 197L638 198L636 197L635 198L633 198L636 206L639 210L641 217L642 212L643 213L643 217L644 220L650 219L657 211L657 216L658 219L663 221L666 226L662 233L661 233L660 238L657 240L656 242L654 243L654 245L646 248L645 250L638 254L635 256L627 259L625 261L621 261L618 252L618 246L614 236L609 230L607 221L604 219L598 205L596 205L597 200L594 206L590 198L595 212L599 220L599 223L602 227L604 239L607 242L609 249L620 262L619 265L623 269L624 269L642 264L642 269L637 283L633 292L612 317L609 325L608 329L608 331L610 333L609 339L612 347L613 361L611 367L604 372L597 380L596 383L599 389L598 396L590 402L591 404L590 411L583 422L578 428L572 432L563 432L554 435L551 433L550 427L551 424L542 407L540 389L533 374L532 369L535 357L538 352L538 347L536 341L537 339L533 326L524 312L527 296L524 290L516 292L512 285L507 285L495 290L487 289L478 292L465 281L459 268L454 263L454 258L451 254L454 249L455 241L455 234L453 231L453 227L458 218L460 211L465 205L468 205L473 198L473 193L474 188L481 183L484 177L494 179L504 174L515 173L517 172L523 172L526 171L528 171L528 173L531 172L529 174L530 177L530 180L528 182L529 184L530 184L532 186L542 189L544 193L553 197L556 194L556 190L560 187L564 188L565 190L569 191L570 192L574 192L580 195L586 192L588 193L589 194L589 193L594 194L596 192L600 181L600 176L599 175L600 173L596 173L595 175L590 175L588 173L585 173L584 175L582 175L580 173L577 173L573 168L574 165L573 163L576 160L580 159L581 157L587 157L593 154L598 154L607 158L612 157L615 156L615 151L602 142L604 141L606 138L605 137L609 135L597 138L597 140L601 141L601 142L594 145L593 144L593 143L590 142L593 140L592 139L588 138L588 137L585 137L582 143L580 143L579 148L577 152L578 155L581 156L580 157L577 157L573 161L572 158L569 158L566 159L568 161L566 161L565 161L563 159L563 160L565 164L564 165L567 168L567 170L564 169L565 171L563 171L564 174L562 174L560 173L559 167L554 160L554 155L544 148L541 143L540 142L539 144L538 142L539 141L537 140L534 141L535 146L542 154L544 154L544 155L551 161L551 162L547 160L546 162L548 163L547 165L545 168L544 169L545 165L543 161L534 155L529 150L528 147L525 145L518 150L513 149L509 150L508 154L506 157L502 157L499 164L500 166L498 170L496 170L494 173L488 173L485 176L484 176L482 172L475 173L475 167L474 166L476 158L474 150L478 147L495 149L496 146L497 139L492 133L488 132L487 129L491 129L496 129L495 125L497 127L504 124L505 121L511 119L513 113L520 111L523 112L524 110L523 104L522 101L524 98L529 96L528 99L530 101L527 104L528 108L530 109L530 110L535 108L539 111L549 107L555 108L555 107L559 106L559 100L560 97L563 96L565 99L567 99L568 94L565 93L565 91L572 89L578 90L581 88L578 86L564 88L559 85L560 82L558 78L560 76L571 69L570 68L566 66L562 67L559 69L559 72L550 78L548 83L552 88L550 92L547 93L544 102L541 102L539 105L536 105L529 90L523 94L520 95L516 93L514 81L529 71L541 59L553 52L564 51L568 47L578 47L587 50L583 51L586 53L589 52L612 59L614 61L614 63L611 65L607 66L592 64L597 66L597 72L603 74L603 72L601 70L603 69L610 71L612 70L610 68L617 64L622 66L624 63L621 61L623 59L621 56L628 58L630 60L627 60L627 62L629 63L633 63L634 60L649 55L651 56L649 58L652 58L663 55L667 58L670 55L667 53L668 52L676 53L690 58L692 56L689 54L686 53L687 52L685 48L694 40L702 41L702 43L700 46L702 50L702 55L705 57L698 65L701 65L705 63L708 59L707 57L708 55L705 55L704 53L707 49L703 46L708 44L707 41L709 41L710 43L709 46L712 47L711 44L715 43L721 43L726 45L724 42L724 38L741 37L739 35L742 33L759 29L769 30L775 28L780 28L783 25L790 23L795 24L791 25L797 26L798 28L809 27L817 30L816 32L804 36L811 37L814 37L815 39L821 38L830 38L831 40L842 40L842 38L853 38L857 40L858 42L857 44L860 47L865 48L867 45L872 46L877 45L882 46L884 45L889 46L887 42L890 41L915 43L918 45L925 48L942 48L944 50L944 52L947 53L966 53L971 56L974 55L972 53L973 51L988 52L996 53ZM234 55L233 56L223 53L227 51ZM248 53L248 57L252 54L256 56L255 59L257 62L262 56L262 52L270 53L274 54L274 56L272 58L274 60L274 62L268 64L265 65L262 64L257 70L254 73L250 73L248 75L248 77L245 78L241 80L238 85L237 92L241 92L244 99L248 98L264 105L271 106L272 113L274 117L278 120L280 119L282 115L280 109L278 107L283 106L287 101L285 95L282 92L285 88L283 79L285 79L293 80L295 79L302 84L307 84L308 92L310 92L312 94L316 92L321 87L329 99L328 101L335 105L341 108L342 111L345 113L345 117L337 121L333 124L316 124L310 128L302 136L305 136L309 131L315 128L319 127L322 129L319 132L321 138L325 140L329 140L332 135L332 138L334 139L318 148L316 148L316 145L321 142L314 142L314 144L305 148L304 150L303 153L304 155L305 155L305 153L306 154L306 155L295 158L300 158L295 158L294 162L292 165L290 163L292 167L289 171L290 169L288 167L288 164L288 168L286 168L288 169L290 177L288 180L280 185L274 192L274 198L278 209L277 215L275 215L273 213L270 205L270 201L266 197L264 199L260 196L252 197L251 197L252 200L250 201L248 201L245 199L239 199L232 204L230 207L230 213L228 225L233 237L238 241L244 239L248 237L249 231L258 229L259 231L257 236L256 241L255 240L255 247L253 249L255 250L264 249L268 252L269 255L267 267L272 275L274 275L279 272L287 276L290 273L290 269L292 267L296 266L301 262L302 263L302 265L300 266L301 269L300 271L301 274L302 274L303 271L302 267L305 266L306 263L307 266L309 266L311 269L316 269L320 271L321 269L328 268L326 269L327 271L331 273L331 276L336 278L338 283L341 286L350 287L353 288L357 292L360 301L361 301L361 304L359 307L360 308L365 308L365 312L367 310L375 313L377 315L376 317L379 316L385 318L389 318L397 325L401 326L404 334L402 341L393 355L391 373L386 388L384 390L383 392L376 393L368 399L365 402L364 413L351 434L347 436L344 435L339 434L338 432L338 434L341 437L341 439L342 441L342 443L340 447L335 449L327 450L327 457L326 458L323 458L320 457L319 458L320 462L321 463L323 462L324 463L319 467L318 473L315 473L313 474L312 477L318 481L317 484L313 486L312 490L308 493L311 499L307 499L303 501L303 505L298 504L292 499L290 486L291 482L294 479L290 478L293 475L293 469L297 470L298 463L296 462L295 466L294 466L297 451L296 444L297 444L302 426L301 413L303 409L305 380L305 375L301 371L289 361L288 357L278 334L274 330L275 328L274 325L278 317L278 316L277 317L275 316L275 311L278 305L281 303L282 298L284 298L286 294L285 293L285 283L283 280L283 277L280 275L279 275L276 278L278 280L275 281L275 279L268 277L268 274L264 271L264 273L262 271L262 267L256 260L257 260L257 259L254 259L247 257L241 250L237 248L232 250L213 241L207 235L206 233L208 229L205 224L199 215L197 214L196 211L188 202L186 193L184 192L181 191L181 197L190 210L193 219L194 219L196 222L194 224L194 222L188 217L188 212L180 206L182 206L183 203L179 199L174 187L171 183L165 181L154 160L154 151L156 141L154 131L158 132L159 135L159 128L151 123L146 121L144 118L145 116L141 114L141 111L137 109L137 107L133 104L133 101L129 98L128 95L120 94L111 90L104 88L100 88L91 85L88 85L89 88L79 91L79 85L82 84L82 83L72 90L74 92L72 95L66 97L60 103L42 108L51 103L54 103L62 97L64 92L60 92L58 94L56 92L56 93L55 91L50 93L50 89L49 88L45 89L41 86L41 84L39 82L43 76L47 77L53 74L51 72L53 70L48 72L42 72L38 71L33 67L43 64L45 64L45 66L51 65L41 58L37 57L38 55L43 55L47 54L50 50L61 48L65 46L69 47L71 49L77 48L77 49L81 50L101 51L121 55L127 53L131 53L139 51L141 52L143 51L144 49L151 53L154 51L155 53L159 52L163 52L173 55L180 55L184 57L180 59L185 60L195 59L198 61L201 59L198 57L200 56L205 56L210 59L213 58L218 60L227 59L226 57L229 56L233 58L233 61L235 58L237 58L238 55L232 51L232 47L236 44L242 46L246 51L243 52ZM183 40L181 42L188 40L192 42L195 40L197 42L199 45L201 44L199 40L204 40L207 41L210 48L220 51L219 53L215 53L216 54L215 56L206 54L185 57L184 55L177 54L174 51L188 50L172 49L171 48L177 46L168 46L173 41L180 39ZM288 40L288 41L279 41L275 39L275 38L283 38ZM260 40L262 42L264 39L271 38L276 41L276 44L284 41L294 45L294 46L299 46L302 48L311 51L314 54L309 56L320 59L324 63L328 63L327 65L322 70L315 64L311 65L311 67L319 72L320 75L319 78L309 74L316 81L303 77L299 75L300 74L292 71L292 72L284 72L282 71L284 68L295 68L294 67L298 61L297 60L292 57L286 55L288 54L281 51L274 52L254 50L251 48L254 47L250 47L249 43L252 40L254 38L262 37ZM221 37L230 37L230 39L228 40L232 42L231 45L224 46L215 42L215 41L221 41L218 39ZM241 41L238 44L235 44L233 41L235 37L237 36L249 37L244 40ZM165 46L158 48L157 46L150 44L156 38L153 36L173 36L179 39L169 42L165 45ZM919 33L915 34L906 32L907 31ZM240 33L238 34L231 33L233 32L237 31ZM903 31L901 34L886 34L880 32L882 29L886 29ZM226 27L229 28L227 33L223 33L220 33L220 31L215 31L215 28ZM199 29L201 30L206 29L206 31L205 33L184 35L184 34L189 32L173 32L179 28L197 31L193 28L196 26L198 27ZM660 49L649 48L648 47L643 46L643 44L646 43L646 41L651 38L649 38L655 34L655 33L670 28L684 26L689 26L691 27L671 32L662 35L654 43L655 46ZM237 25L246 26L248 28L247 29L252 31L275 30L278 33L272 35L255 35L243 34L242 30L239 28L230 27L231 25ZM177 23L177 26L175 27L163 30L159 29L169 24ZM194 23L189 24L185 23L191 21L195 22ZM569 23L562 24L558 23L559 22L558 21L564 20L565 22ZM234 22L230 23L227 22L226 19L235 20ZM222 21L223 22L208 21L211 19L207 19L207 17L220 19ZM792 21L776 22L781 17L784 17L793 19ZM551 16L560 18L553 20L551 23L549 23L548 26L544 26L538 24L541 23L531 19L529 16L537 15L538 16L542 16L543 15L547 14ZM571 13L576 14L572 16L564 17L556 16L548 13L557 12L561 13L564 12ZM642 13L632 15L629 14L631 13L625 12L634 12L635 13L639 11L643 12ZM778 19L764 18L759 17L757 14L753 13L766 10L778 15ZM258 16L262 17L253 21L248 21L242 21L239 19L239 18L241 17L236 17L231 14L235 11L238 11L237 10L243 10L247 12L256 13ZM310 3L323 4L328 5L328 6L312 9L318 9L307 12L302 15L286 17L290 18L288 18L291 20L278 25L284 26L284 26L276 29L251 28L251 26L256 25L255 22L264 24L260 21L256 21L263 18L264 17L260 16L259 14L268 14L273 13L257 13L252 12L246 8L263 5L269 6L271 4L280 3ZM425 2L442 5L437 6L413 7L423 7L431 8L436 7L439 8L436 10L456 8L465 8L466 10L453 13L444 14L451 14L445 19L445 23L449 26L440 27L445 29L446 32L443 32L446 36L440 36L443 37L442 39L435 39L438 42L438 43L433 42L431 43L439 46L440 49L435 50L429 46L430 49L427 50L438 51L423 57L412 58L405 63L399 66L389 68L387 70L386 75L381 78L382 81L380 88L376 88L371 85L366 85L357 75L355 69L351 66L352 63L350 62L353 57L357 56L359 52L352 54L348 53L349 48L357 49L350 46L345 45L348 42L341 34L337 33L337 31L330 29L310 29L302 26L315 24L296 22L297 20L317 17L319 16L311 14L327 10L326 8L341 7L350 7L353 8L360 6L376 9L370 7L370 5L379 3L389 3L393 2L403 1Z';
function ovClock(){const d=new Date();return [d.getHours(),d.getMinutes(),d.getSeconds()].map(n=>String(n).padStart(2,'0')).join(':')}
setInterval(()=>{const el=document.getElementById('ovsClock');if(el)el.textContent=ovClock()},1000)
function ovSpark(vals){
 const w=100,h=28,min=Math.min(...vals),max=Math.max(...vals),span=(max-min)||1
 const pts=vals.map((v,i)=>`${(i/(vals.length-1)*w).toFixed(2)},${(h-2-(v-min)/span*(h-4)).toFixed(2)}`)
 return `<svg class="ovsSpark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><polygon points="0,${h} ${pts.join(' ')} ${w},${h}" fill="currentColor" opacity=".16"/><polyline points="${pts.join(' ')}" fill="none" stroke="currentColor" stroke-width="1.6" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/></svg>`
}
function ovTrendChart(vals,days){
 const W=760,H=168,L=32,R=12,T=12,B=22,min=Math.min(...vals)-4,max=Math.max(...vals)+2
 const x=i=>L+i/(vals.length-1)*(W-L-R),y=v=>T+(1-(v-min)/(max-min))*(H-T-B),by=H-B
 const pts=vals.map((v,i)=>`${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')
 const grid=[0,.25,.5,.75,1].map(t=>{const gy=(T+t*(by-T)).toFixed(1)
  return `<line x1="${L}" y1="${gy}" x2="${W-R}" y2="${gy}" stroke="#22304f" stroke-dasharray="3 4"/><text x="${L-6}" y="${+gy+4}" text-anchor="end" class="ovsAx">${Math.round(max-t*(max-min))}</text>`}).join('')
 const xl=days.map((d,i)=>i%2===0||i===days.length-1?`<text x="${x(i).toFixed(1)}" y="${H-5}" text-anchor="middle" class="ovsAx">${esc(d)}</text>`:'').join('')
 const last=vals.length-1
 return `<svg class="ovsChart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="近 14 天选品热度指数">
  <defs><linearGradient id="ovsGrad" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#22d3ee" stop-opacity=".42"/><stop offset="1" stop-color="#22d3ee" stop-opacity="0"/></linearGradient></defs>
  ${grid}${xl}<polygon class="ovsArea" points="${L},${by} ${pts} ${W-R},${by}" fill="url(#ovsGrad)"/><polyline class="ovsLine" pathLength="1" points="${pts}" fill="none" stroke="#22d3ee" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${x(last).toFixed(1)}" cy="${y(vals[last]).toFixed(1)}" r="4.5" fill="#22d3ee" stroke="#0b1426" stroke-width="2"/></svg>`
}
function ovDonut(items,center,label){
 const total=items.reduce((a,x)=>a+x.val,0)||1
 let acc=0
 const segs=items.map((x,i)=>{const from=acc/total*100;acc+=x.val;return `${OV_PAL[i%OV_PAL.length]} ${from.toFixed(2)}% ${(acc/total*100).toFixed(2)}%`}).join(',')
 return `<div class="ovsDonutWrap"><div class="ovsDonut" style="background:conic-gradient(${segs})"><div class="ovsDonutC"><b>${center}</b><small>${label}</small></div></div>
  <ul class="ovsLeg">${items.map((x,i)=>`<li><i style="background:${OV_PAL[i%OV_PAL.length]}"></i><span>${esc(x.name)}</span><em>${Math.round(x.val/total*100)}%</em></li>`).join('')}</ul></div>`
}
// —— 大屏两视图：选品大屏（默认）/ 经营大屏；经营概览全貌放在标准视图顶部；经营数据全部由 dayData + aggregate 同源派生（全量已授权店铺，不受顶部范围筛选影响） ——
const OV_TABS=[['pick','选品大屏'],['biz','经营大屏']]
function ovShell(tab,body,ticker,pills=''){
 return `<div class="ovs">
  <div class="ovsHead">
   <div class="ovsTitle"><i>${icon('Globe',20)}</i><div><b>全球市场 · 经营选品大屏</b><small>GLOBAL MARKET &amp; BUSINESS OVERVIEW · 演示示例数据</small></div></div>
   <div class="ovsTabs">${OV_TABS.map(([k,l])=>`<button class="${tab===k?'active':''}" data-ovbtab="${k}">${l}</button>`).join('')}</div>
   <div class="ovsMeta">${pills}<span class="ovsTag">演示示例数据</span><span class="ovsDate">基准日 ${esc(marketOverview.updated)}</span><span class="ovsClock" id="ovsClock">${ovClock()}</span><button data-ovbig="toggle">退出大屏</button></div>
  </div>
  ${body}
  <div class="ovsTicker"><span>${esc(ticker)}</span></div>
 </div>`
}
function ovPickBig(){
 const ov=marketOverview,up=ov.cats.filter(c=>c.trend.includes('升温')).length
 const sizeSum=ov.cats.reduce((s,c)=>s+c.size,0),ordersSum=ov.sites.reduce((s,x)=>s+x.orders,0)
 const avgMargin=sizeSum?ov.cats.reduce((s,c)=>s+c.size*c.margin,0)/sizeSum:0
 const heatNow=ov.heatTrend[ov.heatTrend.length-1],heatDelta=heatNow-ov.heatTrend[0]
 const sites=[...ov.sites].sort((a,b)=>b.index-a.index)
 const kpis=[['覆盖市场',ov.sites.length,'个','MY · PH · TH · SG · VN'],['重点类目',ov.cats.length,'个','升温 '+up+' 个'],['平均预估毛利率',avgMargin.toFixed(1),'%','按市场规模加权'],['全球选品热度指数',heatNow,'/ 100','近 14 天 +'+heatDelta],['日均订单指数',ordersSum,'百单','5 站点合计'],['类目市场规模',sizeSum,'亿元','演示口径']]
 const ticker=`选品大屏 · 演示示例数据 · 基准日 ${ov.updated} · 所有数字均为本地虚构样本，不代表任何平台真实行情 ｜ 站点热搜词：${sites.map(s=>s.code+' '+s.kw).join(' / ')} ｜ 大促节点：${ov.sites.map(s=>s.name+' '+s.season).join(' ｜ ')} ｜ 升温类目：${ov.cats.filter(c=>c.trend.includes('升温')).map(c=>c.name).join('、')}`
 return ovShell('pick',`<div class="ovsKpis">${kpis.map(([l,v,u,f],i)=>`<div class="ovsKpi" style="--d:${i*70}ms"><small>${l}</small><b>${v}<em>${u}</em></b><span>${f}</span></div>`).join('')}</div>
  <div class="ovsMain">
   <section class="ovsPanel"><h4>${icon('TrendingUp',14)} 站点热度榜<small>热度指数 · 近 14 天走势</small></h4>
    <ol class="ovsSites">${sites.map((s,i)=>`<li style="--d:${i*80}ms"><div class="ovsSiteTop"><i>${s.code}</i><b>${esc(s.name)}</b><em class="up">${esc(s.growth)}</em><strong>${s.index}</strong></div>${ovSpark(s.trend)}<div class="ovsSiteSub"><span>${esc(s.kw)}</span><button data-ovask="${esc(s.ask)}">去问问 →</button></div></li>`).join('')}</ol></section>
   <div class="ovsMid">
    <section class="ovsPanel"><h4>${icon('Sparkles',14)} 全球选品热度指数<small>近 14 天 · 基准 100</small></h4>${ovTrendChart(ov.heatTrend,ov.days)}</section>
    <section class="ovsPanel"><h4>${icon('Globe',14)} 类目机会榜<small>热度 · 毛利率 · 规模 · 同比</small></h4>
     <table class="ovsTable"><thead><tr><th>类目</th><th>热度</th><th>趋势</th><th>毛利率</th><th>规模</th><th>同比</th><th></th></tr></thead><tbody>${ov.cats.map((c,i)=>`<tr style="--d:${i*50}ms"><td><b>${esc(c.name)}</b></td><td><div class="ovsHeat"><span><i style="width:${c.heat}%"></i></span><em>${c.heat}</em></div></td><td class="${c.trend.includes('升温')?'hot':c.trend.includes('降温')?'cold':''}">${esc(c.trend)}</td><td>${c.margin.toFixed(1)}%</td><td>${c.size} 亿</td><td class="${c.yoy<0?'cold':'hot'}">${c.yoy>0?'+':''}${c.yoy}%</td><td><button data-ovask="${esc(c.ask)}">问问 →</button></td></tr>`).join('')}</tbody></table></section>
   </div>
   <div class="ovsRight">
    <section class="ovsPanel"><h4>类目结构占比<small>按市场规模指数</small></h4>${ovDonut(ov.cats.map(c=>({name:c.name,val:c.share})),ov.cats.length,'重点类目')}</section>
    <section class="ovsPanel"><h4>大促节点<small>各站点旺季</small></h4><ul class="ovsTime">${ov.sites.map(s=>`<li><i>${s.code}</i><b>${esc(s.name)}</b><span>${esc(s.season)}</span></li>`).join('')}</ul></section>
   </div>
  </div>`,ticker)
}
// —— 经营大屏数据：全量已授权店铺 × 近 14 天（同源 dayData / aggregate，与经营看板 / 经营分析口径一致） ——
function bdWindow(n=14){
 const shops=stores.filter(s=>!(db.disabled||[]).includes(s.i))
 const series=off=>Array.from({length:n},(_,k)=>aggregate(shops.map(s=>dayData(s,60-off*n+1+k))))
 const cur=series(1),prev=series(2)
 const days=Array.from({length:n},(_,k)=>'12-'+String(16-(n-1)+k).padStart(2,'0'))
 return {shops,cur,prev,days,now:aggregate(cur),pre:aggregate(prev)}
}
function bdShops(shops,n=14){
 const from=60-n+1
 return shops.map(s=>{const a=aggregate(Array.from({length:n},(_,k)=>dayData(s,from+k)));return {s,...a}}).sort((x,y)=>y.sales-x.sales)
}
// 诊断告警按全量已授权 + 14 天口径统计（临时清空顶部范围，取完立即还原）
function bdDiagCount(){
 const o=state.owner,m=state.market,sh=state.shop,d=state.days
 state.owner='';state.market='';state.shop='';state.days=14
 let n=0
 try{n=diagnostics().length}catch(_){n=0}
 state.owner=o;state.market=m;state.shop=sh;state.days=d
 return n
}
function ovDualChart(cur,prev,days,color='#4f8cff',light=false,opt={}){
 const W=760,H=opt.h||(light?300:200),L=50,R=18,T=16,B=26,by=H-B
 const raw=Math.max(...cur,...(prev||[]))*1.06||1
 const pow=Math.pow(10,Math.floor(Math.log10(raw))),n=raw/pow
 const max=([1,1.2,1.5,2,2.5,3,4,5,6,8,10].find(v=>v>=n)||10)*pow
 const x=i=>L+(cur.length>1?i/(cur.length-1):0)*(W-L-R),y=v=>T+(1-v/max)*(by-T)
 // Catmull-Rom 转三次贝塞尔，曲线更平顺
 const sm=arr=>{const q=arr.map((v,i)=>[x(i),y(v)]);if(!q.length)return '';let d=`M${q[0][0].toFixed(1)} ${q[0][1].toFixed(1)}`
  for(let i=0;i<q.length-1;i++){const p0=q[i-1]||q[i],p1=q[i],p2=q[i+1],p3=q[i+2]||p2
   d+=` C${(p1[0]+(p2[0]-p0[0])/6).toFixed(1)} ${(p1[1]+(p2[1]-p0[1])/6).toFixed(1)} ${(p2[0]-(p3[0]-p1[0])/6).toFixed(1)} ${(p2[1]-(p3[1]-p1[1])/6).toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`}
  return d}
 const fmt=v=>v>=10000?(v/10000).toFixed(v%10000?1:0)+'万':Math.round(v).toLocaleString('en-US')
 const gc=light?'#e4e9f3':'#22304f',tc=light?'pk-ovAx':'ovsAx'
 const grid=[0,.25,.5,.75,1].map(t=>{const gy=(T+t*(by-T)).toFixed(1)
  return `<line x1="${L}" y1="${gy}" x2="${W-R}" y2="${gy}" stroke="${gc}" stroke-dasharray="3 4"/><text x="${L-8}" y="${+gy+3.5}" text-anchor="end" class="${tc}">${fmt(max*(1-t))}</text>`}).join('')
 const last=cur.length-1
 const xl=days.map((d,i)=>{if(!(i%2===0||i===last))return ''
  const a=i===0?'start':i===last?'end':'middle',dx=i===last?4:0
  return `<text x="${(x(i)+dx).toFixed(1)}" y="${H-7}" text-anchor="${a}" class="${tc}">${esc(d)}</text>`}).join('')
 const gid=(light?'ovsGradL':'ovsGradB')+(opt.id||'')
 const area=`${sm(cur)} L${x(last).toFixed(1)} ${by} L${x(0).toFixed(1)} ${by} Z`
 const dots=cur.map((v,i)=>`<circle class="ovsPt" cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="2.8" fill="${light?'#fff':color}" stroke="${color}" stroke-width="1.6"><title>${esc(days[i]||'')} · 本期 ${money(v)}${prev?` · 上期 ${money(prev[i]||0)}`:''}</title></circle>`).join('')
 const pr=prev?`<path d="${sm(prev)}" fill="none" stroke="${light?'#9b8cff':'#8b6cff'}" stroke-width="1.8" stroke-dasharray="5 4" opacity=".85"/>`:''
 return `<svg class="ovsChart${light?' pk-ovChart':''}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="近 ${cur.length} 天成交额趋势">
  <defs><linearGradient id="${gid}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity="${light?'.22':'.42'}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
  ${grid}${xl}<path class="ovsArea" d="${area}" fill="url(#${gid})"/>${pr}<path pathLength="1" class="ovsLine" d="${sm(cur)}" fill="none" stroke="${color}" stroke-width="${light?2.6:2.4}" stroke-linejoin="round" stroke-linecap="round"/>${dots}<circle cx="${x(last).toFixed(1)}" cy="${y(cur[last]).toFixed(1)}" r="5" fill="${color}" stroke="${light?'#fff':'#0b1426'}" stroke-width="2"/></svg>`
}
// —— 多平台经营全貌：Shopee 由 bdWindow 同源汇总，其余平台 / 国家点位来自 marketOverview（演示示例数据） ——
function ovPlatInfo(code){
 if(code==='SP')return {code:'SP',name:'Shopee',short:'SP',color:'#ee4d2d'}
 return marketOverview.platforms.find(x=>x.code===code)||{code,name:code,short:code,color:'#4f8cff'}
}
function ovPlatforms(){
 const {shops,cur,prev,days,now,pre}=bdWindow(14)
 const list=[
  {code:'SP',name:'Shopee',short:'SP',color:'#ee4d2d',gmv:now.sales,gmvPrev:pre.sales,orders:now.paid,ads:now.ads,adSales:now.adSales,refunds:now.refunds,profit:now.profit,growth:pre.sales?(now.sales-pre.sales)/pre.sales*100:0,markets:marketOverview.geo.filter(g=>g.platform==='SP').length},
  ...marketOverview.platforms.map(p=>({...p,gmvPrev:p.gmv/(1+p.growth/100)}))
 ].sort((a,b)=>b.gmv-a.gmv)
 const sum=k=>list.reduce((s,x)=>s+(x[k]||0),0)
 const t={gmv:sum('gmv'),gmvPrev:sum('gmvPrev'),orders:sum('orders'),ads:sum('ads'),adSales:sum('adSales'),refunds:sum('refunds'),profit:sum('profit')}
 t.aov=t.orders?t.gmv/t.orders:0
 t.roas=t.ads?t.adSales/t.ads:0
 t.margin=t.gmv?t.profit/t.gmv:0
 t.refundRate=t.orders?t.refunds/t.orders:0
 t.growth=t.gmvPrev?(t.gmv-t.gmvPrev)/t.gmvPrev*100:0
 return {list,total:t,cur,prev,days,now,pre,shops}
}
function ovWorldMap(items,light=false,opt={}){
 const max=Math.max(...items.map(x=>x.gmv))||1
 const px=c=>((c.lon+180)/360*1000),py=c=>((84-c.lat)/142*520)
 const top=opt.labels==null?4:opt.labels
 const marked=new Set([...items].sort((a,b)=>b.gmv-a.gmv).slice(0,top).map(x=>x.code))
 const south=['ID','VN','TH','MY','PH','SG']
 const graticule=[-150,-120,-90,-60,-30,0,30,60,90,120,150].map(l=>`<line class="ovsMapG" x1="${px({lon:l}).toFixed(0)}" y1="0" x2="${px({lon:l}).toFixed(0)}" y2="520"/>`).join('')
  +[60,30,0,-30].map(l=>`<line class="ovsMapG" x1="0" y1="${py({lat:l}).toFixed(0)}" x2="1000" y2="${py({lat:l}).toFixed(0)}"/>`).join('')
 const bubbles=[...items].sort((a,b)=>a.gmv-b.gmv).map((c,i)=>{
  const r=4.5+Math.sqrt(c.gmv/max)*14,x=px(c),y=py(c),col=ovPlatInfo(c.platform).color
  const ly=south.includes(c.code)?y+r+12:y-r-5
  const lbl=marked.has(c.code)?`<text class="ovsMapLbl" x="${x.toFixed(1)}" y="${ly.toFixed(1)}">${esc(c.name)}</text>`:''
  return `<g style="--d:${i*35}ms"><circle class="ovsMapHalo" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(r*1.95).toFixed(1)}" fill="${col}"/><circle class="ovsMapDot" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${col}"><title>${esc(c.name)} · ${esc(ovPlatInfo(c.platform).name)} · GMV ${money(c.gmv)} · ${number(c.orders)} 单 · +${c.growth.toFixed(1)}%</title></circle>${lbl}</g>`}).join('')
 return `<svg class="ovsMap${light?' pk-ovMap':''}" viewBox="0 0 1000 520" preserveAspectRatio="xMidYMid meet" role="img" aria-label="全球国家成交分布地图">
  <g>${graticule}</g><path class="ovsMapLand" d="${OV_WORLD_PATH}"/>${bubbles}</svg>`
}
function ovBizBig(){
 const P=ovPlatforms(),{cur,prev,days,now,pre,shops}=P,ov=marketOverview
 const total=P.total,maxGmv=P.list[0].gmv||1
 const geo=[...ov.geo].sort((a,b)=>b.gmv-a.gmv),maxGeo=geo[0].gmv||1
 // 其他平台没有日级序列：按 14 天均值平铺叠加到 Shopee 同源日序列上（标注在标题里）
 const otherDay=(total.gmv-now.sales)/days.length,otherPrev=(total.gmvPrev-pre.sales)/days.length
 const tCur=cur.map(d=>d.sales+otherDay),tPrev=prev.map(d=>d.sales+otherPrev)
 const diag=bdDiagCount()
 const pend=orders.filter(o=>o.status==='待发货'&&shops.some(s=>s.i===o.shop.i)).length
 const delta=(a,b)=>b?`<i class="${a>=b?'up':'down'}">${a>=b?'▲':'▼'} ${Math.abs((a-b)/b*100).toFixed(1)}%</i>`:''
 const avg=a=>a.reduce((x,y)=>x+y,0)/(a.length||1)
 const peak=Math.max(...tCur),pkI=tCur.indexOf(peak)
 const maxAds=Math.max(...P.list.map(x=>x.ads))||1
 const kpis=[
  ['全平台 GMV',money(total.gmv),'',`环比上期 ${delta(total.gmv,total.gmvPrev)}`],
  ['支付订单',number(total.orders),'单',`客单价 ${money(total.aov)}`],
  ['广告花费',money(total.ads),'',`广告成交 ${money(total.adSales)}`],
  ['广告 ROAS',total.roas.toFixed(2),'',`ACOS ${pct(total.ads/total.adSales)}`],
  ['预估利润',money(total.profit),'',`利润率 ${pct(total.margin)}`],
  ['退款率',pct(total.refundRate),'',`退款 ${number(total.refunds)} 单`],
  ['覆盖国家',geo.length,'国',`${P.list.length} 个平台 · 演示示例`],
  ['高增市场',geo.filter(x=>x.growth>=20).length,'个',`国家增速 ≥ 20%`]
 ]
 const ticker=`经营大屏 · 演示示例数据 · 近 14 天（${days[0]} – ${days[13]}） · ${P.list.length} 个平台 / ${geo.length} 个国家 ｜ 全平台 GMV ${money(total.gmv)}（环比 ${total.growth>=0?'+':''}${total.growth.toFixed(1)}%） ｜ 平台 TOP3：${P.list.slice(0,3).map(x=>x.name+' '+money(x.gmv)).join(' / ')} ｜ 国家 TOP3：${geo.slice(0,3).map(x=>x.name+' '+money(x.gmv)).join(' / ')} ｜ 诊断告警 ${diag} 项 · 待发货订单 ${pend} 单 ｜ Shopee 同源经营看板，其他平台与国家为本地演示示例数据`
 const pills=`<span class="ovsPill">${icon('TriangleAlert',12)}诊断告警 <b>${diag}</b></span><span class="ovsPill">${icon('ShoppingCart',12)}待发货 <b>${pend}</b></span>`
 return ovShell('biz',`<div class="ovsKpis ovsKpis8">${kpis.map(([l,v,u,f],i)=>`<div class="ovsKpi" style="--d:${i*60}ms"><small>${l}</small><b>${v}<em>${u}</em></b><span>${f}</span></div>`).join('')}</div>
  <div class="ovsGrid2">
   <section class="ovsPanel ovsPlatPanel"><h4>${icon('Layers',14)} 平台经营榜<small>近 14 天 · GMV / 环比</small></h4>
    <ol class="ovsPlat">${P.list.map((x,i)=>`<li style="--d:${i*55}ms"><div class="ovsPlatH"><i style="background:${x.color}">${esc(x.short)}</i><b>${esc(x.name)}</b><em>${money(x.gmv)}</em></div><div class="ovsPlatM"><span>${number(x.orders)} 单</span><span>ROAS ${x.ads?(x.adSales/x.ads).toFixed(2):'—'}</span><span>${(x.gmv/total.gmv*100).toFixed(0)}%</span><span class="${x.growth>=0?'up':'down'}">${x.growth>=0?'▲':'▼'} ${Math.abs(x.growth).toFixed(1)}%</span></div><div class="ovsPlatBar"><span style="width:${(x.gmv/maxGmv*100).toFixed(1)}%"></span></div></li>`).join('')}</ol></section>
   <section class="ovsPanel ovsMapPanel"><h4>${icon('Globe',14)} 全球国家经营地图<small>${geo.length} 国 · 气泡大小 = GMV · 颜色 = 主力平台</small></h4>
    <div class="ovsMapWrap">${ovWorldMap(geo)}</div>
    <ul class="ovsMapLeg">${P.list.map(p=>`<li><i style="background:${p.color}"></i>${esc(p.name)}</li>`).join('')}</ul></section>
   <section class="ovsPanel ovsGeoPanel"><h4>${icon('Target',14)} 国家成交 TOP8<small>近 14 天 · 主力平台</small></h4>
    <ol class="ovsGeo">${geo.slice(0,8).map((x,i)=>`<li style="--d:${i*40}ms" title="${esc(x.name)} · ${esc(ovPlatInfo(x.platform).name)} · ${number(x.orders)} 单"><i style="background:${ovPlatInfo(x.platform).color}">${esc(x.code)}</i><b>${esc(x.name)}</b><small>${esc(ovPlatInfo(x.platform).name)}</small><em>${money(x.gmv)}</em><div class="ovsGeoBar"><span style="width:${(x.gmv/maxGeo*100).toFixed(1)}%"></span></div></li>`).join('')}</ol></section>
   <section class="ovsPanel ovsAdPanel"><h4>${icon('Megaphone',14)} 广告投放效率<small>近 14 天 · 花费 / ROAS / ACOS</small></h4>
    <ol class="ovsAdList">${[...P.list].sort((a,b)=>b.ads-a.ads).map((x,i)=>{const roas=x.ads?x.adSales/x.ads:0,acos=x.adSales?x.ads/x.adSales*100:0
     return `<li style="--d:${i*45}ms"><div class="ovsAdH"><i style="background:${x.color}"></i><b>${esc(x.name)}</b><em>ROAS ${roas?roas.toFixed(2):'—'}</em><span>ACOS ${acos?acos.toFixed(1)+'%':'—'}</span></div><div class="ovsAdRow"><div class="ovsAdBar"><span style="width:${(x.ads/maxAds*100).toFixed(1)}%"></span></div><small>${money(x.ads)}</small></div></li>`}).join('')}</ol></section>
   <section class="ovsPanel ovsTrendPanel"><h4>${icon('TrendingUp',14)} 全平台成交额趋势<small>本期 vs 上期 · 其他平台按 14 天均值平铺</small></h4>
    <div class="ovsTrendMeta"><span><i style="background:#4f8cff"></i>本期</span><span><i class="dash"></i>上期</span><em>日均 ${money(avg(tCur))}</em><em>峰值 ${esc(days[pkI]||'')} ${money(peak)}</em></div>
    ${ovDualChart(tCur,tPrev,days,'#4f8cff',false,{h:180,id:'B'})}</section>
   <section class="ovsPanel ovsSharePanel"><h4>${icon('CircleDollarSign',14)} 平台成交占比<small>按 GMV · ${P.list.length} 个平台</small></h4>
    ${ovDonut(P.list.map(x=>({name:x.name,val:x.gmv})),'¥'+(total.gmv/10000).toFixed(1)+'万','全平台 GMV')}</section>
  </div>`,ticker,pills)
}
function ovBigPage(){
 return state.ovBigTab==='biz'?ovBizBig():ovPickBig()
}
// 平台独立计量，不将订单、包裹和货件加总。
function workspaceDispatch(){
 const links=platforms.filter(p=>p.live).map(p=>{
  const row=pkWorkspace(p.key)?.dispatchSummary?.()
  return row?`<button data-go="${esc(row.route)}">${esc(p.name)} · ${esc(row.label)} ${row.count} ${esc(row.unit)}</button>`:''
 }).join('')
 return '<article class="card"><h3>全部授权店铺 · 履约待办</h3><div class="filters">'+links+'</div><p class="muted">按平台查看各自队列，进入后可筛选。下方订单明细仅含 Shopee。</p></article>'
}
function overviewPage(){
 if(state.ovBig)return ovBigPage()
 const ov=marketOverview,P=ovPlatforms(),total=P.total
 const geo=[...ov.geo].sort((a,b)=>b.gmv-a.gmv),maxGeo=geo[0].gmv||1
 const maxGmv=P.list[0].gmv||1
 const list=bdShops(P.shops,14)
 const otherDay=(total.gmv-P.now.sales)/P.days.length,otherPrev=(total.gmvPrev-P.pre.sales)/P.days.length
 const tCur=P.cur.map(d=>d.sales+otherDay),tPrev=P.prev.map(d=>d.sales+otherPrev)
 const avg=a=>a.reduce((x,y)=>x+y,0)/(a.length||1)
 const peak=Math.max(...tCur),pkI=tCur.indexOf(peak)
 const delta=(a,b)=>b?`<i class="${a>=b?'up':'down'}">${a>=b?'▲':'▼'} ${Math.abs((a-b)/b*100).toFixed(1)}%</i>`:''
 const kpis=[
  ['全平台 GMV',money(total.gmv),`环比上期 ${delta(total.gmv,total.gmvPrev)}`],
  ['支付订单',number(total.orders),`客单价 ${money(total.aov)}`],
  ['广告花费',money(total.ads),`广告成交 ${money(total.adSales)}`],
  ['广告 ROAS',total.roas.toFixed(2),`ACOS ${pct(total.ads/total.adSales)}`],
  ['预估利润',money(total.profit),`利润率 ${pct(total.margin)}`],
  ['覆盖国家',geo.length+' 国',`${P.list.length} 个平台 · 演示示例`]
 ]
 const spK=[['成交总额',money(P.now.sales)],['支付订单',number(P.now.paid)],['广告花费',money(P.now.ads)],['广告 ROAS',P.now.roas.toFixed(2)],['预估利润',money(P.now.profit)],['退款订单',number(P.now.refunds)]]
 const trendStats=[['本期日均',money(avg(tCur)),''],['本期峰值',money(peak),`<small>${esc(P.days[pkI]||'')}</small>`],['环比上期',`${total.growth>=0?'+':''}${total.growth.toFixed(1)}%`,'up'],['上期日均',money(avg(tPrev)),'']]
 return title('全球概览','多平台经营全貌 · Shopee 同源经营看板 + 其他平台演示示例数据，不代表任何平台真实行情',`<div class="actions"><button data-ovbig="toggle">${icon('Globe',15)} 大屏模式</button>${link('公共/选品市场','去 AI 选品','primary')}</div>`)+
  `<div class="pk-note">${icon('TriangleAlert',15)}<span>全球概览默认展示多平台经营全貌：Shopee 数字由经营看板同源数据实时汇总（${P.shops.length} 家已授权店铺，近 14 天），Amazon / TikTok Shop / Temu / Mercado Libre / SHEIN 与国家点位为本地演示示例数据；选品内容在「大屏模式 → 选品大屏」。数据基准日 ${ov.updated}。</span></div>`+
  `<div class="pk-ovKpis">${kpis.map(([l,v,f])=>`<div class="pk-kpi"><small>${l}</small><b>${v}</b><span>${f}</span></div>`).join('')}</div>`+
  `<article class="card pk-ovBlock"><div class="between"><div><h3>经营概览全貌</h3><small>全平台成交趋势与平台经营榜；点右下角进入经营大屏看国家地图与明细</small></div><span class="status warn">演示示例数据</span></div>
   <div class="pk-ovGrid2 pk-ovGridMain">
    <section class="pk-ovPane pk-ovTrendPane"><h4>${icon('TrendingUp',15)} 全平台成交额趋势<small>近 14 天 · 本期 vs 上期</small></h4>
     <div class="pk-ovLegend"><span><i style="background:#4f8cff"></i>本期</span><span><i class="dash"></i>上期</span><em>Shopee 同源日序列 + 其他平台 14 天均值平铺</em></div>
     <div class="pk-ovChartWrap">${ovDualChart(tCur,tPrev,P.days,'#4f8cff',true,{h:300,id:'L'})}</div>
     <dl class="pk-ovTrendStats">${trendStats.map(([k,v,c])=>`<div><dt>${k}</dt><dd class="${c}">${v}</dd></div>`).join('')}</dl>
    </section>
    <section class="pk-ovPane"><h4>${icon('Layers',15)} 平台经营榜<small>GMV · 订单 · ROAS · 环比</small></h4>
     <ol class="pk-ovPlat">${P.list.map(x=>`<li><div class="pk-ovPlatH"><i style="background:${x.color}">${esc(x.short)}</i><b>${esc(x.name)}</b><small>${number(x.orders)} 单 · ROAS ${x.ads?(x.adSales/x.ads).toFixed(2):'—'}</small><em>${money(x.gmv)}</em><span class="${x.growth>=0?'up':'down'}">${x.growth>=0?'▲':'▼'} ${Math.abs(x.growth).toFixed(1)}%</span></div><div class="pk-ovPlatBar"><span style="width:${(x.gmv/maxGmv*100).toFixed(1)}%"></span></div></li>`).join('')}</ol>
     <div class="pk-ovPaneFoot"><span>全平台 GMV ${money(total.gmv)} · ${P.list.length} 个平台 · ${P.shops.length} 家 Shopee 店铺</span><button data-ovgo="biz">进入经营大屏 →</button></div>
    </section>
   </div></article>`+
  `<article class="card pk-ovBlock"><div class="between"><div><h3>全球国家经营地图</h3><small>气泡大小 = 国家 GMV、颜色 = 主力平台；右侧为国家成交 TOP8</small></div><span class="status warn">演示示例数据</span></div>
   <div class="pk-ovMapGrid"><div class="pk-ovMapWrap">${ovWorldMap(geo,true)}</div>
    <ol class="pk-ovGeo">${geo.slice(0,8).map((x,i)=>`<li><i>${i+1}</i><b>${esc(x.name)}</b><small><span class="pk-ovGeoDot" style="background:${ovPlatInfo(x.platform).color}"></span>${esc(ovPlatInfo(x.platform).name)}</small><em>${money(x.gmv)}</em><strong class="up">+${x.growth.toFixed(1)}%</strong><div class="pk-ovGeoBar"><span style="width:${(x.gmv/maxGeo*100).toFixed(1)}%"></span></div></li>`).join('')}</ol>
   </div></article>`+
  `<article class="card pk-ovBlock"><div class="between"><div><h3>Shopee 经营明细</h3><small>近 14 天 · ${P.shops.length} 家已授权店铺 · 同源经营看板</small></div><span class="status ok">同源数据</span></div>
   <div class="pk-ovGrid2">
    <section class="pk-ovPane"><h4>${icon('TrendingUp',15)} 店铺成交 TOP5<small>近 14 天 · 成交额</small></h4><ol class="pk-ovTop">${list.slice(0,5).map((x,i)=>`<li><i class="${i<3?'top':''}">${i+1}</i><span>${esc(x.s.name)} · ${esc(x.s.market)}</span><em>${money(x.sales)}</em></li>`).join('')}</ol></section>
    <section class="pk-ovPane"><h4>${icon('Sparkles',15)} 关键经营指标<small>Shopee 近 14 天</small></h4><dl class="pk-ovKv2">${spK.map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl></section>
   </div></article>`+
  `<p class="hintTxt">Shopee 数字与经营看板 / 经营分析同源；其他平台与国家点位为本地虚构示例数据；选品大屏与选品对话同样为本地规则模拟，不发起外部请求。</p>`
}
// —— 选品商城：可筛选、可比价的货源市场（与 选品市场 / 素材库 / 素材创作 / 认领 共用 products 货源池） ——
const MALL_PAGE_SIZES=[12,24,48]
const MALL_SORTS=[['smart','综合推荐'],['gm_desc','预估毛利率高→低'],['cost_asc','采购价低→高'],['price_desc','建议零售高→低'],['moq_asc','起订量低→高']]
const MALL_SITE_CODES=['MY','PH','TH','SG','VN']
const MALL_SITE_NAMES={MY:'马来西亚',PH:'菲律宾',TH:'泰国',SG:'新加坡',VN:'越南'}
const mallGm=(p,price)=>{const cost=price!=null?price:p.cost;return p.gprice?Math.round((p.gprice-cost)/p.gprice*1000)/10:0}
const mallDraft=pi=>(db.drafts||[]).find(d=>d.sourceProduct===pi)
const mallY=v=>'¥'+(Math.round(v*100)/100)
// 除类目外的筛选（搜索 / 平台 / 只看未入库）—— 类目胶囊的计数以此为基础，切换类目时计数不跳
function mallBase(){
 const toks=(state.mallQ||'').trim().toLowerCase().split(/\s+/).filter(Boolean)
 return products.filter(p=>{
  if(state.mallPlat&&p.platform!==state.mallPlat)return false
  if(state.mallOnlyNew&&matOf(p.i))return false
  if(toks.length){const hay=(p.name+' '+p.category+' '+(p.platform||'')+' '+(p.supplier||'')+' '+(p.supLoc||'')).toLowerCase();if(!toks.every(t=>hay.includes(t)))return false}
  return true
 })
}
function mallSorted(list){
 const s=MALL_SORTS.some(x=>x[0]===state.mallSort)?state.mallSort:'smart'
 const rank=p=>p.badge==='热销'?2:p.badge==='新品'?1:0
 return [...list].sort((a,b)=>{
  if(s==='gm_desc')return mallGm(b)-mallGm(a)
  if(s==='cost_asc')return a.cost-b.cost||mallGm(b)-mallGm(a)
  if(s==='price_desc')return b.gprice-a.gprice
  if(s==='moq_asc')return a.moq-b.moq||mallGm(b)-mallGm(a)
  return rank(b)-rank(a)||mallGm(b)-mallGm(a)||b.cost-a.cost
 })
}
function mallCard(p){
 const has=!!matOf(p.i),draft=mallDraft(p.i),picked=(state.mallPicked||[]).includes(p.i),gm=mallGm(p),site=MALL_SITE_CODES.includes(state.mallSite)?state.mallSite:''
 const tag=draft?`<span class="mall-st claimed">已认领 ${esc(draft.id)}</span>`:has?'<span class="mall-st inlib">已入素材库</span>':''
 const acts=draft?`<button class="primary" data-go="商品管理/采集箱">查看草稿</button><button data-ozclaim="${p.i}">认领至 Ozon</button>`
  :has?`<button data-go="公共/素材库">去素材库</button><button class="primary" data-claim="${p.i}">认领至 Shopee</button><button data-ozclaim="${p.i}">认领至 Ozon</button>`
  :`<button class="primary" data-mat="${p.i}:商城选中" data-note="选品商城 · ${esc(p.name)}">加入素材库</button>`
 return `<article class="card mall-card${picked?' picked':''}">
  <label class="mall-pick"><input type="checkbox" data-mallsel="${p.i}" ${picked?'checked':''} aria-label="选择 ${esc(p.name)}"><span>对比</span></label>
  <div class="art c${p.i%4}">${icon(p.icon,64)}<small>${esc(p.platform||'1688')}</small>${p.badge?`<span class="mall-badge${p.badge==='热销'?' hot':''}">${esc(p.badge)}</span>`:''}<span class="mall-gm">毛利率 ${gm}%</span></div>
  <h3 title="${esc(p.name)}">${esc(p.name)}</h3>
  <small class="mall-sub">${esc(p.category)} · ${esc(p.supplier)} · ${esc(p.supLoc)}</small>
  <div class="mall-prices">
   <div><small>采购价</small><b>${mallY(p.cost)}</b></div>
   <div><small>建议零售</small><b>${mallY(p.gprice)}</b></div>
   <div><small>单件毛利</small><b class="mall-gain">${mallY(p.gprice-p.cost)}</b></div>
  </div>
  ${site?`<p class="mall-siteLine">${esc(MALL_SITE_NAMES[site])}参考零售 <b>${fmtCur(cnyToLocal(p.gprice,site),siteCurrency[site])}</b> · 单件毛利 ${fmtCur(cnyToLocal(p.gprice-p.cost,site),siteCurrency[site])}</p>`:''}
  <p class="mall-tags"><span>起订 ${p.moq} 件</span><span>${p.shipHours}h 发货</span><span>评分 ${p.rating}</span>${(p.certs||[]).slice(0,2).map(c=>`<span>${esc(c)}</span>`).join('')}</p>
  ${tag?`<div class="mall-state">${tag}</div>`:''}
  <div class="actions mall-acts"><button data-mallview="${p.i}">查看详情</button>${acts}</div>
 </article>`
}
function mallDetail(pi){
 const p=products[pi];if(!p)return
 const has=!!matOf(p.i),draft=mallDraft(p.i),gm=mallGm(p)
 const tiers=(p.tiers||[]).map(t=>({...t,gm:mallGm(p,t.price),gain:p.gprice-t.price}))
 let combos=[[]]
 ;(p.specs||[]).forEach(s=>{const next=[];combos.forEach(c=>s.options.forEach(o=>next.push([...c,o])));combos=next})
 const skus=combos.slice(0,12).map((opts,k)=>({sku:'SKU-'+String(p.i+1).padStart(2,'0')+'-'+String(k+1).padStart(2,'0'),label:opts.join(' / ')||'默认规格',stock:60+((p.i*37+k*53)%140)}))
 const siteRows=MALL_SITE_CODES.map(code=>`<tr><td><b>${code}</b> ${esc(MALL_SITE_NAMES[code])}</td><td>${fmtCur(cnyToLocal(p.gprice,code),siteCurrency[code])}</td><td>${fmtCur(cnyToLocal(p.gprice-p.cost,code),siteCurrency[code])}</td><td>${gm}%</td></tr>`).join('')
 const html=`<div class="mallD">
  <div class="mallD-main">
   <div class="mallD-cover c${p.i%4}">${icon(p.icon,76)}<small>${esc(p.platform||'1688')}</small>${p.badge?`<span class="mall-badge${p.badge==='热销'?' hot':''}">${esc(p.badge)}</span>`:''}</div>
   <div class="mallD-kv">
    <div><dt>类目</dt><dd>${esc(p.category)}</dd></div>
    <div><dt>供应商</dt><dd>${esc(p.supplier)} <small>${esc(p.supLoc)}</small></dd></div>
    <div><dt>起订量</dt><dd>${p.moq} 件</dd></div>
    <div><dt>发货时效</dt><dd>${p.shipHours}h 内发货</dd></div>
    <div><dt>货源评分</dt><dd>${p.rating} / 5.0 · 月销 ${esc(p.monthSales||'—')}</dd></div>
    <div><dt>上架时间</dt><dd>${esc(p.listedAt||'—')}</dd></div>
    <div><dt>认证</dt><dd>${(p.certs||[]).length?(p.certs||[]).map(c=>`<span class="mall-chip">${esc(c)}</span>`).join(''):'—'}</dd></div>
    <div><dt>货源链接</dt><dd><span class="mall-url">${esc(p.sourceUrl||'—')}</span></dd></div>
   </div>
  </div>
  <div class="mallD-side">
   <div class="mallD-kpis">
    <div><small>采购价</small><b>${mallY(p.cost)}</b></div>
    <div><small>建议零售</small><b>${mallY(p.gprice)}</b></div>
    <div><small>单件毛利</small><b class="mall-gain">${mallY(p.gprice-p.cost)}</b></div>
    <div><small>预估毛利率</small><b class="mall-gain">${gm}%</b></div>
   </div>
   <h4>阶梯价（按采购数量）</h4>
   <div class="wrap"><table class="mall-table"><thead><tr><th>起订数量</th><th>采购单价</th><th>单件毛利</th><th>毛利率</th></tr></thead><tbody>${tiers.map(t=>`<tr><td>≥ ${t.qty} 件</td><td>${mallY(t.price)}</td><td>${mallY(t.gain)}</td><td><em>${t.gm}%</em></td></tr>`).join('')}</tbody></table></div>
   <h4>五站点参考零售价 <small>按建议零售价与固定演示汇率折算</small></h4>
   <div class="wrap"><table class="mall-table"><thead><tr><th>站点</th><th>参考零售价</th><th>单件毛利</th><th>毛利率</th></tr></thead><tbody>${siteRows}</tbody></table></div>
  </div>
 </div>
 <h4 class="mallD-h">规格与 SKU <small>参考库存为演示值；采购价取首档阶梯价</small></h4>
 <div class="wrap"><table class="mall-table"><thead><tr><th>SKU 编码</th><th>规格</th><th>采购价</th><th>建议零售</th><th>单件毛利</th><th>预估毛利率</th><th>参考库存</th></tr></thead><tbody>${skus.map(s=>`<tr><td>${esc(s.sku)}</td><td>${esc(s.label)}</td><td>${mallY(p.cost)}</td><td>${mallY(p.gprice)}</td><td>${mallY(p.gprice-p.cost)}</td><td>${gm}%</td><td>${s.stock}</td></tr>`).join('')}</tbody></table></div>
 <div class="actions mallD-acts"><button data-mallask="${p.i}">${icon('Sparkles',14)} 问问 AI 类似款</button>${draft?`<button data-go="商品管理/采集箱">查看草稿 ${esc(draft.id)}</button><button class="primary" data-go="公共/素材库">去素材库</button>`:has?`<button data-go="公共/素材库">去素材库</button><button class="primary" data-claim="${p.i}">认领至 Shopee</button>`:`<button class="primary" data-malladdone="${p.i}">加入素材库</button>`}<button data-ozclaim="${p.i}">认领至 Ozon</button></div>`
 modal('货源详情 · '+esc(p.name),html,true)
}
function mallPage(){
 const site=MALL_SITE_CODES.includes(state.mallSite)?state.mallSite:''
 const sort=MALL_SORTS.some(x=>x[0]===state.mallSort)?state.mallSort:'smart'
 const ps=MALL_PAGE_SIZES.includes(+state.mallPs)?+state.mallPs:12
 const cats=[...new Set(products.map(p=>p.category))]
 const base=mallBase(),catCnt={};cats.forEach(c=>{catCnt[c]=base.filter(p=>p.category===c).length})
 const list=mallSorted(base.filter(p=>!state.mallCat||p.category===state.mallCat))
 const pageCount=Math.max(1,Math.ceil(list.length/ps))
 const pg=Math.min(Math.max(1,+state.mallPage||1),pageCount);state.mallPage=pg
 const pageList=list.slice((pg-1)*ps,pg*ps)
 const inLib=products.filter(p=>matOf(p.i)).length,claimed=products.filter(p=>mallDraft(p.i)).length
 const avgGm=Math.round(products.reduce((s,p)=>s+mallGm(p),0)/(products.length||1)*10)/10
 const plats=[...new Set(products.map(p=>p.platform).filter(Boolean))]
 const picked=(state.mallPicked||[]).filter(i=>products[i]!=null)
 const pickedLib=picked.filter(i=>matOf(i)).length
 const cond=[state.mallCat,state.mallPlat,site?MALL_SITE_NAMES[site]+'视角':'',state.mallOnlyNew?'只看未入库':'',(state.mallQ||'').trim()?'关键词「'+(state.mallQ||'').trim()+'」':''].filter(Boolean)
 const nums=[];for(let n=1;n<=pageCount;n++){if(pageCount>7&&n>1&&n<pageCount&&Math.abs(n-pg)>1){if(nums.at(-1)!=='…')nums.push('…');continue}nums.push(n)}
 const pager=pageCount>1?`<div class="mall-pager"><small>共 <b>${list.length}</b> 款 · 第 ${(pg-1)*ps+1}–${Math.min(list.length,pg*ps)} 款</small>
  <div class="mall-pgs"><button data-mallpg="${pg-1}" ${pg<=1?'disabled':''}>‹</button>${nums.map(n=>n==='…'?'<span class="mall-dots">…</span>':`<button data-mallpg="${n}" class="${n===pg?'on':''}">${n}</button>`).join('')}<button data-mallpg="${pg+1}" ${pg>=pageCount?'disabled':''}>›</button></div>
  <div class="mall-ps"><span>每页</span>${MALL_PAGE_SIZES.map(n=>`<button data-mallps="${n}" class="${ps===n?'on':''}">${n}</button>`).join('')}</div></div>`:''
 const bar=picked.length?`<div class="mall-bar"><span>已选 <b>${picked.length}</b> 款${pickedLib?` · 其中 ${pickedLib} 款已在素材库（将跳过）`:''}</span><button data-mallclear="1">取消选择</button><button class="primary" data-malladd="1">批量加入素材库</button></div>`:''
 return title('选品商城','货源市场 · 按站点 / 类目 / 平台 / 价格带筛选，对比采购价、建议零售价与预估毛利率，一键加入素材库或直接认领',link('公共/素材库','素材库 '+(db.materials||[]).length+' →')+link('公共/选品市场','去 AI 选品'))+
  cards([['在售货源',products.length+' 款'],['覆盖类目',cats.length+' 个'],['货源平台',plats.length+' 个'],['平均预估毛利率',avgGm+'%'],['已入素材库 / 已认领',inLib+' / '+claimed]])+
  `<div class="card mall-filters">
   <div class="mall-frow">
    <div class="mall-search">${icon('Search',15)}<input type="search" data-mallq value="${esc(state.mallQ||'')}" placeholder="搜索名称 / 类目 / 平台 / 供应商（空格分词）" aria-label="搜索货源"></div>
    <select data-mallplat aria-label="货源平台"><option value="">全部平台</option>${plats.map(x=>`<option value="${esc(x)}" ${state.mallPlat===x?'selected':''}>${esc(x)}</option>`).join('')}</select>
    <select data-mallsite aria-label="站点视角"><option value="">站点视角：不限</option>${MALL_SITE_CODES.map(c=>`<option value="${c}" ${site===c?'selected':''}>${esc(SITE_LABEL[c])} 参考价</option>`).join('')}</select>
    <select data-mallsort aria-label="排序">${MALL_SORTS.map(([k,t])=>`<option value="${k}" ${sort===k?'selected':''}>${t}</option>`).join('')}</select>
    <label class="mall-sw"><input type="checkbox" data-mallonlynew ${state.mallOnlyNew?'checked':''}><span>只看未入库</span></label>
   </div>
   <div class="mall-frow mall-cats">
    <button class="${!state.mallCat?'active':''}" data-mallf="">全部 ${base.length}</button>${cats.map(c=>`<button class="${state.mallCat===c?'active':''}" data-mallf="${esc(c)}">${esc(c)} ${catCnt[c]}</button>`).join('')}
    ${cond.length?`<span class="mall-cond">已选：${esc(cond.join(' · '))} · 共 ${list.length} 款<button class="text mall-clear" data-mallf="clear">清除筛选</button></span>`:''}
   </div>
  </div>`+
  (list.length?`<div class="mall-grid">${pageList.map(mallCard).join('')}</div>${pager}${bar}`:
   empty('当前筛选下没有货源 · '+`<button class="text" data-mallf="clear">清除筛选</button> / `+link('公共/选品市场','去 AI 选品问问')))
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
// 素材（一级入口）= 素材库 / 素材创作 / 作品库 三个页内 tab；素材库与素材创作各自的主体逻辑不变
function assetsPage(){
 const tab=['library','create','works'].includes(state.matTab)?state.matTab:'library'
 const libCnt=(db.materials||[]).filter(m=>products[m.pi]).length
 const workCnt=mediaAssets.filter(a=>a.lib==='作品库').length
 const tabBar=`<div class="filters assetTabs">${[['library','素材库',libCnt],['create','素材创作',''],['works','作品库',workCnt]].map(([k,t,n])=>`<button class="${tab===k?'active':''}" data-mattab="${k}">${t}${n!==''?` <small>${n}</small>`:''}</button>`).join('')}</div>`
 const head=title('素材','选品结果统一沉淀为货源素材 → 创作上架素材包 → 作品库沉淀成品 · 本地模板模拟，不发起外部请求',link('公共/选品市场','去 AI 选品')+(tab==='library'?`<button class="primary" data-matnew="1">＋ 模拟采集</button>`:''))
 return head+tabBar+(tab==='create'?creationBody():tab==='works'?worksBody():materialsBody())
}
function worksBody(){
 const list=mediaAssets.filter(a=>a.lib==='作品库')
 const cardsHtml=list.map(a=>`<article class="card"><div class="art c${a.id.length%4}">${icon(a.type==='video'?'Clapperboard':'Images',72)}<small>${a.type==='video'?'视频':'图片'}</small><span class="pk-src">作品库</span></div>
  <h3>${esc(a.name)}</h3><small>${a.type==='video'?`${a.dur||0}s · ${esc(a.size||'—')}`:'图片 · '+esc(a.id)}</small>
  <p class="hintTxt">媒体 ID ${esc(a.id)} · 商品编辑的主图选择器「作品库」可直接引用</p></article>`).join('')
 return `<p class="hintTxt">作品库沉淀素材创作与上传生成的成品图 / 视频（对应 media.upload_image · video.upload 返回的 image_id / video_id）。</p>`+
  (list.length?`<div class="catalog">${cardsHtml}</div>`:empty('作品库还是空的'))
}
function materialsBody(){
 const tab=state.tab||'',q=(state.q||'').trim().toLowerCase()
 const all=(db.materials||[]).filter(m=>products[m.pi])
 const list=all.filter(m=>(!tab||m.src===tab)&&(!q||(products[m.pi].name+products[m.pi].category+m.src).toLowerCase().includes(q)))
 const cnt=s=>all.filter(m=>m.src===s).length
 const tabsHtml=[['','全部',all.length],...['采集','AI选品','商城选中'].map(s=>[s,s,cnt(s)])].map(([k,label,n])=>`<button class="${tab===k?'active':''}" data-tab="${k}">${label} ${n}</button>`).join('')
 const cardsHtml=list.map(m=>{
  const p=products[m.pi],ds=db.drafts.filter(d=>d.sourceProduct===m.pi),ozds=typeof ozDraftsOfProduct==='function'?ozDraftsOfProduct(m.pi):[]
  return `<article class="card"><div class="art c${p.i%4}">${icon(p.icon,72)}<small>${esc(p.platform||'1688')}</small><span class="pk-src">${esc(m.src)}</span></div>
   <h3>${esc(p.name)}</h3><small>${esc(p.category)} · 采购 ¥${p.cost} · 建议零售 ¥${p.gprice}</small>
   <p class="hintTxt">${m.note?esc(m.note)+' · ':''}入库 ${esc(m.at||'—')}${ds.length?' · 已认领 '+ds.map(d=>esc(d.id)).join('、'):''}${ozds.length?' · Ozon 草稿 '+ozds.map(d=>esc(d.id)).join('、'):''}</p>
   <div class="actions"><button data-matmake="${p.i}">去创作</button><button data-matdel="${p.i}">移除</button><button data-claim="${p.i}" class="primary">认领至 Shopee</button><button data-ozclaim="${p.i}">认领至 Ozon</button></div></article>`
 }).join('')
 return `<div class="filters">${tabsHtml}<input class="q" data-q value="${esc(state.q||'')}" placeholder="搜索素材名称 / 类目 / 来源"></div>`+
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
function creationBody(){
 const ms=(db.materials||[]).filter(m=>products[m.pi])
 const pool=ms.length?ms.map(m=>({pi:m.pi,src:m.src})):products.map((p,i)=>({pi:i,src:'示例货源'}))
 const pi=(state.crePi!=null&&products[state.crePi])?state.crePi:pool[0].pi
 const p=products[pi],mat=matOf(pi),mode=CRE_MODES.includes(state.tab)?state.tab:'素材简报',site=state.creSite||'',kw=(state.creKw||'').trim()
 const pack=crePack(pi,mode,site,kw)
 const listHtml=pool.map(m=>{const x=products[m.pi];return `<button class="pk-matItem ${m.pi===pi?'on':''}" data-crsel="${m.pi}"><i class="pk-pthumb c${m.pi%4}">${icon(x.icon,18)}</i><span><b>${esc(x.name)}</b><small>${esc(m.src)} · 采购 ¥${x.cost}</small></span></button>`}).join('')
 const outHtml=pack.sections.map(s=>`<section class="pk-outSec"><label>${esc(s.label)}</label>${s.list?`<ul>${s.list.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`:''}${s.shots?`<div class="pk-shots">${s.rows.map(r=>`<div><i>${esc(r[0])}</i><span><b>${esc(r[1])}</b><small>${esc(r[2])}</small></span></div>`).join('')}</div>`:''}${s.text?`<p>${esc(s.text)}</p>`:''}</section>`).join('')
 return `<div class="pk-create">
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
    <div class="pk-outFoot">${mat?'':`<button class="primary" data-mat="${pi}:AI选品" data-note="${esc('素材创作 · '+kw)}">加入素材库</button>`}<button data-claim="${pi}">认领至 Shopee</button><button data-ozclaim="${pi}">认领至 Ozon</button>${mat?link('公共/素材库','查看素材库'):''}</div>
   </article>
  </div>`
}
// ================= 公共 / 平台店铺：跨平台店铺档案与授权统一管理（Temu / TikTok Shop / Shopee） =================
const SHOP_PLATS=['Temu','TikTok Shop','Shopee','Ozon'],SHOP_PLAT_CLS={Ozon:'ozon',Temu:'temu','TikTok Shop':'tiktok',Shopee:'shopee'},SHOP_PS=[10,20,50,100]
let shopEditing=''
function shopFiltered(){
 const kws=(state.shopQ||'').trim().toLowerCase().split(/\s+/).filter(Boolean)
 return platformShops().filter(r=>(!state.owner||state.owner===r.owner)&&(!state.market||state.market===r.market)&&(!state.shop||state.shop===r.name)
  &&(!state.fPSPlat||state.fPSPlat===r.platform)&&(!state.fPSAuth||state.fPSAuth===r.auth)&&(!state.fPSSt||state.fPSSt===r.status)
  &&(!kws.length||kws.every(k=>[r.name,r.platform,r.owner,r.merchant,r.market,r.code,r.mgr,r.by,r.at].join(' ').toLowerCase().includes(k))))
}
function shopPager(total){
 const ps=SHOP_PS.includes(+state.shopPs)?+state.shopPs:20,pages=Math.max(1,Math.ceil(total/ps)),pg=Math.min(pages,Math.max(1,+state.page||1))
 state.page=pg
 const from=total?(pg-1)*ps+1:0,to=Math.min(total,pg*ps),nums=[]
 for(let i=1;i<=pages;i++){if(pages>7&&i>2&&i<pages-1&&Math.abs(i-pg)>1){if(nums[nums.length-1]!=='…')nums.push('…');continue}nums.push(i)}
 const b=(label,n,on,dis,tip)=>`<button class="adPgBtn${on?' on':''}"${dis?' disabled':''} data-act="shopPage" data-key="${n}" title="${tip}" aria-label="${tip}">${label}</button>`
 return {pg,ps,html:`<div class="adPager" role="navigation" aria-label="分页">
  <span class="adPgInfo">共 <b>${total}</b> 家店铺 · 第 <b>${from}–${to}</b> 家</span>
  <div class="adPgNums">${b('‹',pg-1,false,pg<=1,'上一页')}${nums.map(n=>n==='…'?'<span class="adPgDots">…</span>':b(n,n,n===pg,false,'第 '+n+' 页')).join('')}${b('›',pg+1,false,pg>=pages,'下一页')}</div>
  <div class="adPgSize"><span>每页</span>${SHOP_PS.map(n=>`<button class="adPgSz${n===ps?' on':''}" data-act="shopPs" data-key="${n}" aria-pressed="${n===ps}" title="每页显示 ${n} 家店铺">${n}</button>`).join('')}<span>家</span></div>
 </div>`}
}
function shopScoped(r){return (!state.owner||state.owner===r.owner)&&(!state.market||state.market===r.market)&&(!state.shop||state.shop===r.name)}
const SHOP_VIEWS=[['list','店铺档案'],['auth','授权管理']]
const PLAT_AUTH_TIP={
 Shopee:'授权方式：Shopee Open Platform 卖家授权（auth_type=seller · response_type=code）；已升级 CNSC 走 merchant + shop 双令牌，未升级走店铺令牌；access_token 4 小时有效，用 refresh_token（30 天一次性）自动续期',
 'TikTok Shop':'授权方式：TikTok Shop Seller Center 应用授权（OAuth）；按店铺逐个授权，每个店铺独立 access_token 与到期日，授权范围按应用申请',
 Temu:'授权方式：Temu 店铺级授权；按店铺逐个授权，每个店铺独立令牌与到期日（全托管 / 半托管均按店铺授权），可随时撤销；接口路径以 Temu 开放平台官方文档为准'
}
const SHOP_MUT_ACTS=new Set(['shopOzon','shopOzonApply','shopAuth','shopAuthNext','shopAuthBack','shopAuthApply','shopAuthRevoke','shopRevokeDo'])
let shopAuthCtx=null
const todayStr=()=>new Date().toLocaleDateString('sv-SE')
const dateAdd=(n)=>{const d=new Date();d.setDate(d.getDate()+n);return d.toLocaleDateString('sv-SE')}
const platTag=p=>`<span class="platTag ${SHOP_PLAT_CLS[p]||''}">${esc(p)}</span>`
function shopList(){
 const view=state.shopView==='auth'?'auth':'list'
 const head=title('平台店铺','Temu / TikTok Shop / Shopee / Ozon 店铺档案与授权统一管理；「授权管理」按平台各自的授权模型维护，全部仅修改本机演示状态',
  `<div class="shopHead"><span class="shopSeg" role="tablist" aria-label="平台店铺视图">${SHOP_VIEWS.map(([k,t])=>`<button class="${view===k?'on':''}" role="tab" aria-selected="${view===k}" data-act="shopView" data-key="${k}">${t}</button>`).join('')}</span><button class="text" data-act="shopExport">导出 CSV</button><button class="primary" data-act="shopAdd">＋ 新增店铺</button></div>`)
 if(view==='auth')return head+shopAuthView()
 const inScope=shopScoped
 const base=platformShops().filter(inScope),active=base.filter(r=>r.status==='启用'),conn=base.filter(r=>r.auth==='已连接')
 const list=shopFiltered(),pg=shopPager(list.length),pageRows=list.slice((pg.pg-1)*pg.ps,pg.pg*pg.ps)
 const statCards=cards([['店铺总数',base.length],['启用店铺',active.length],['已连接（授权有效）',conn.length],['授权待处理',base.length-conn.length]])
 const maxPlat=Math.max(1,...SHOP_PLATS.map(p=>base.filter(r=>r.platform===p).length))
 const bars=`<article class="card shopDist"><div class="between"><div><h3>各平台店铺分布</h3><small>按顶部「主体 / 市场 / 店铺」范围统计；下方平台 / 授权状态 / 状态筛选只影响明细与导出</small></div>${state.owner||state.market||state.shop?`<span class="status wait">当前范围 ${base.length} 家</span>`:''}</div>
  <div class="shopBars">${SHOP_PLATS.map(p=>{const all=base.filter(r=>r.platform===p),on=all.filter(r=>r.status==='启用'),ok=all.filter(r=>r.auth==='已连接'),ms=new Set(all.map(r=>r.merchant).filter(m=>m!=='店铺级授权')).size
   return `<div><div class="barHead"><span class="platTag ${SHOP_PLAT_CLS[p]}">${p}</span><b>${all.length} 家</b></div><small>启用 ${on.length} · 已连接 ${ok.length}${p==='Ozon'?' · Seller / Performance 分开授权':p==='Shopee'?' · merchant / 店铺级授权':` · ${p==='Temu'?'店铺级授权':`${ms} 个商家号`}`}</small><i><em style="width:${100*all.length/maxPlat}%"></em></i></div>`}).join('')}</div></article>`
 const hasF=state.fPSPlat||state.fPSAuth||state.fPSSt||state.shopQ
 const toolbar=`<div class="filters toolbar">
  <input class="q" data-shopq value="${esc(state.shopQ||'')}" placeholder="搜索店铺 / 主体 / 商家编号 / 市场 / 店长（空格分词）" aria-label="搜索店铺">
  ${selectFilter('fPSPlat','平台',SHOP_PLATS.map(p=>[p,p]))}
  ${selectFilter('fPSAuth','授权状态',['已连接','即将到期','已失效','待授权'].map(x=>[x,x]))}
  ${selectFilter('fPSSt','状态',['启用','停用'].map(x=>[x,x]))}
  ${hasF?`<button class="text" data-act="shopClear">✕ 清空筛选</button>`:''}
  <span class="mk2Scope">显示 ${list.length} / ${base.length} 家店铺</span>
 </div>`
 const rowsHtml=pageRows.map((r,k)=>{
  const on=r.status==='启用'
  const chip=`<span class="status ${r.auth==='已连接'?'':r.auth==='已失效'?'bad':r.auth==='待授权'?'wait':'warn'}">${esc(r.auth)}</span>`
  const label=r.shopee!=null?storeLabel(stores[r.shopee]):`<div class="store"><i class="c${k%4}">${esc(r.code)}</i>${esc(r.name)}</div>`
  let op
  if(r.shopee!=null)op=`<button class="text" data-auth="${r.shopee}">${r.auth==='已连接'||r.auth==='即将到期'?'重新授权':'去授权'}</button>${r.auth==='已连接'||r.auth==='即将到期'?`<button class="text" data-act="shopAuthRevoke" data-key="S${r.shopee}">断开</button>`:''}`
  else if(r.platform==='Ozon')op=ozArchiveButton(r)
  else if(r.platform==='Shopee')op=`<button class="text" data-act="shopAuth" data-key="${esc(r.id)}">${r.auth==='已连接'||r.auth==='即将到期'?'重新授权':'去授权'}</button>${r.auth==='已连接'||r.auth==='即将到期'?`<button class="text" data-act="shopAuthRevoke" data-key="${esc(r.id)}">断开</button>`:''}`
  else if(r.platform==='Temu')op=`<button class="text" data-act="shopAuth" data-key="${esc(r.id)}">${r.auth==='已连接'||r.auth==='即将到期'?'重新授权':'去授权'}</button>${r.auth==='已连接'||r.auth==='即将到期'?`<button class="text" data-act="shopAuthRevoke" data-key="${esc(r.id)}">撤销授权</button>`:''}<button class="text" data-act="shopEdit" data-key="${esc(r.id)}">编辑</button>`
  else op=`<button class="text" data-act="shopAuth" data-key="${esc(r.id)}">${r.auth==='已连接'||r.auth==='即将到期'?'重新授权':'去授权'}</button>${r.auth==='已连接'||r.auth==='即将到期'?`<button class="text" data-act="shopAuthRevoke" data-key="${esc(r.id)}">撤销</button>`:''}<button class="text" data-act="shopEdit" data-key="${esc(r.id)}">编辑</button>`
  return [label+(r.platform==='Shopee'&&r.shopee==null?'<small>仅建档 · 未同步经营数据</small>':''),platTag(r.platform),`<b>${esc(r.owner)}</b><small>${esc(r.merchant)}</small>`,esc(r.market),`<span class="shopSt ${on?'on':'off'}">● ${esc(r.status)}</span>`,chip,`${esc(r.by)}<small>${esc(r.at)}</small>`,esc(r.mgr),`<span class="shopOps">${op}</span>`]
 })
 const tableHtml=`<div class="wrap shopTbl"><table><thead><tr>${['店铺名称','平台','主体 / 商家编号','市场','状态','授权状态','创建人 / 创建时间','店长','操作'].map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rowsHtml.length?rowsHtml.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join('')}</tr>`).join(''):`<tr><td colspan="9" class="shopEmpty">当前筛选下没有匹配的店铺 · <button class="text" data-act="shopClear">清空筛选</button></td></tr>`}</tbody></table></div>`
 return head+statCards+bars+`<article class="card shopCard">${toolbar}${tableHtml}${list.length?pg.html:''}</article>`
}
// —— 授权管理：统一档案之外，按平台各自的授权模型单独管理 ——
function shopAuthView(){
 const q=(state.authQ||'').trim().toLowerCase().split(/\s+/).filter(Boolean)
 const hit=parts=>!q.length||q.every(k=>parts.join(' ').toLowerCase().includes(k))
 const plat=state.authPlat||'',st=state.authSt||'',todo=state.authTodo==='1'
 const all=platformShops().filter(shopScoped)
 const shAll=all.filter(r=>r.platform==='Shopee'),ttAll=all.filter(r=>r.platform==='TikTok Shop'),tmAll=all.filter(r=>r.platform==='Temu')
 // 三个平台都是按店铺（授权对象）逐行查找定位
 const rowHit=r=>hit([r.name,r.owner,r.merchant,r.market,r.platform,r.id,r.mode||'',r.shopee!=null?('shop_id '+stores[r.shopee].shopId+' '+(stores[r.shopee].merchantId||'')+' '+stores[r.shopee].type):(r.shopId?('shop_id '+r.shopId):'')])
 const pass=r=>rowHit(r)&&(!st||r.auth===st)&&(!todo||r.auth!=='已连接')
 const oz=all.filter(r=>r.platform==='Ozon'&&pass(r))
 const sh=shAll.filter(pass),tt=ttAll.filter(pass),tm=tmAll.filter(pass)
 const hasF=state.authQ||plat||st||todo
 const tabs=[['','全部'],['Shopee','Shopee'],['TikTok Shop','TikTok Shop'],['Temu','Temu'],['Ozon','Ozon']]
 const tabCnt={'':sh.length+tt.length+tm.length+oz.length,Ozon:oz.length,Shopee:sh.length,'TikTok Shop':tt.length,Temu:tm.length}
 const toolbar=`<article class="card authToolCard"><div class="filters toolbar">
  <input class="q" data-authq value="${esc(state.authQ||'')}" placeholder="搜索店铺 / 主体 / 商家编号 / merchant_id / shop_id（空格分词）" aria-label="搜索授权">
  ${selectFilter('authSt','授权状态',['已连接','即将到期','待授权','已失效'].map(x=>[x,x]))}
  ${selectFilter('authTodo','处理状态',[['1','只看需处理']])}
  ${hasF?`<button class="text" data-act="shopAuthClear">✕ 清空筛选</button>`:''}
  <span class="mk2Scope">命中 Shopee ${sh.length} · TikTok ${tt.length} · Temu ${tm.length} · Ozon ${oz.length} 家店铺</span>
 </div>
 <div class="authTabs" role="tablist" aria-label="平台授权">${tabs.map(([k,t])=>`<button class="${plat===k?'on':''}" role="tab" aria-selected="${plat===k}" data-act="shopAuthPlat" data-key="${k}">${t}<i>${tabCnt[k]}</i></button>`).join('')}</div></article>`
 const cards=(!plat||plat==='Ozon'?ozArchiveCard(oz):'')+(!plat||plat==='Shopee'?shopeeAuthCard(sh.filter(r=>r.shopee!=null))+shArchiveCard(sh.filter(r=>r.shopee==null)):'')+(!plat||plat==='TikTok Shop'?ttAuthCard(tt):'')+(!plat||plat==='Temu'?temuAuthCard(tm):'')
 return toolbar+`<div class="authWrap">${cards}</div>`
}
function shArchiveCard(rows){
 if(!rows.length)return ''
 return '<article class="card"><h3>Shopee · 新店档案</h3><p>授权与同步分开。以下店铺仅建档，尚未导入商品、订单或经营数据，不进入工作台统计。</p>'+table(['店铺','shop_id','授权','操作'],rows.map(r=>[esc(r.name),esc(r.shopId),esc(r.auth),btn('授权','shopAuth',r.id)+(r.auth==='已连接'?btn('断开','shopAuthRevoke',r.id):'')]))+'</article>'
}
function ozArchiveButton(r){
 return roleOf()==='管理员'?btn(r.auth==='已连接'?'管理连接':'查看接入','shopOzon',r.id):'仅管理员管理'
}
function ozArchiveCard(rows){
 return '<article class="card"><h3>Ozon · Seller 与 Performance</h3><p>Seller 按 Client-Id 管理经营范围。广告独立授权，断开 Seller 后停止工作台访问，保留历史数据。</p>'+table(['店铺','Client-Id','模式','Seller','Performance','操作'],rows.map(r=>[esc(r.name),esc(ozShop(r.ozIndex).clientId),esc(r.mode),esc(r.auth),r.perf?'已连接':'未连接',ozArchiveButton(r)]))+'</article>'
}
function ozArchiveManage(key,apply){
 const row=ozShopArchives().find(r=>r.id===key)
 if(!row||roleOf()!=='管理员')return notify('仅管理员可管理 Ozon 连接')
 const s=ozShop(row.ozIndex),connected=row.auth==='已连接'
 if(!s.apiKey)return modal('Ozon · 待接入', '<p>Client-Id '+esc(s.clientId)+' 尚无 Seller API 演示密钥和经营样本，保留待授权状态。</p>')
 if(!apply)return modal('Ozon · '+esc(s.name),'<p>'+esc(row.merchant)+' · Seller '+row.auth+' · Performance '+(s.perf?'已连接':'未连接')+'</p><p>仅本机模拟。断开后该店将退出经营范围，历史记录保留。</p>'+btn(connected?'确认断开 Seller':'恢复 Seller 连接','shopOzonApply',key+'|'+row.auth,'primary'))
 if(apply!==row.auth)return notify('授权状态已变化，请刷新')
 const before=ozDb.disabled
 ozDb.disabled=connected?[...before,s.i]:before.filter(i=>i!==s.i)
 if(!ozSave()){ozDb.disabled=before;return notify('保存失败，连接未变更')}
 dialog.close();render();notify('已更新 Seller 连接')
}
function shopeeAuthCard(list){
 const groups=new Map()
 list.forEach(r=>{const s=stores[r.shopee],k=s.merchantId||('__solo__'+r.owner);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r)})
 const ok=list.filter(r=>r.auth==='已连接').length
 const body=[...groups.entries()].map(([k,rows])=>{
  const c=rows.filter(r=>r.auth==='已连接').length
  const headTxt=k.startsWith('__solo__')?'店铺独立授权（未开通主账号 / 未升级 CNSC · 仅店铺令牌）':`merchant_id ${esc(k)} · ${c>0?'主账号已授权':'主账号待授权'} · 已升级 CNSC（merchant + shop 双令牌，分开刷新）`
  return `<div class="authGroup"><div class="authGroupHead"><div><b>${esc(rows[0].owner)}</b><small>${headTxt}</small></div><span class="status ${c===rows.length?'':'wait'}">${c} / ${rows.length} 家已连接</span></div>
   <div class="authShops">${rows.map(r=>{const s=stores[r.shopee],st=r.auth
    const chip=`<span class="status ${st==='已连接'?'':st==='已失效'?'bad':'wait'}">${esc(st)}</span>`
    const ops=st==='已连接'||st==='即将到期'
     ?`<button class="text" data-auth="${r.shopee}">重新授权</button><button class="text" data-act="shopAuthRevoke" data-key="S${r.shopee}">断开</button>`
     :`<button class="text" data-auth="${r.shopee}">去授权</button>`
    return `<div class="authShop"><div class="store"><i class="c${r.shopee%4}">${esc(s.code)}</i>${esc(s.name)}</div>${chip}<small>shop_id ${s.shopId} · ${esc(s.type)}${s.merchantId?' · merchant '+esc(s.merchantId):''}</small><span class="shopOps">${ops}</span></div>`}).join('')}</div></div>`}).join('')
 return `<article class="card authCard">
  <div class="between"><div><h3>${platTag('Shopee')} Shopee 店铺授权</h3><small>${PLAT_AUTH_TIP.Shopee}</small></div><span class="mk2Scope">${list.length} 家 · 已连接 ${ok}</span></div>
  ${list.length?body:'<p class="hintTxt">当前范围下没有 Shopee 店铺。</p>'}
 </article>`
}
function platAuthTable(plat,list){
 const isTT=plat==='TikTok Shop',ok=list.filter(r=>r.auth==='已连接').length,warn=list.filter(r=>r.auth==='即将到期').length
 const heads=isTT?['店铺 / 商家编号','市场','授权状态','令牌到期','授权范围','操作']:['店铺 / 商家编号','经营模式','市场','授权状态','令牌到期','操作']
 const rows=list.map(r=>{
  const conn=r.auth==='已连接'||r.auth==='即将到期'
  const ops=conn?`<button class="text" data-act="shopAuth" data-key="${esc(r.id)}">重新授权</button><button class="text" data-act="shopAuthRevoke" data-key="${esc(r.id)}">撤销授权</button>`:`<button class="text" data-act="shopAuth" data-key="${esc(r.id)}">去授权</button>`
  return `<tr><td><div class="store"><i class="c${isTT?1:2}">${esc(r.code)}</i>${esc(r.name)}</div><small>${esc(r.merchant)} · ${esc(r.owner)}</small></td>${isTT?'':`<td>${esc(r.mode||'—')}</td>`}<td>${esc(r.market)}</td><td><span class="status ${r.auth==='已连接'?'':r.auth==='即将到期'?'warn':r.auth==='已失效'?'bad':'wait'}">${esc(r.auth)}</span></td><td>${esc(r.exp||'—')}</td>${isTT?`<td>${esc(r.scopes||'—')}</td>`:''}<td><span class="shopOps">${ops}</span></td></tr>`}).join('')
 return `<article class="card authCard">
  <div class="between"><div><h3>${platTag(plat)} ${esc(plat)} 店铺授权</h3><small>${PLAT_AUTH_TIP[plat]}</small></div><span class="mk2Scope">${list.length} 家 · 已连接 ${ok}${warn?` · 即将到期 ${warn}`:''}</span></div>
  ${list.length?`<div class="wrap shopTbl"><table><thead><tr>${heads.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`:`<p class="hintTxt">当前范围下没有 ${esc(plat)} 店铺。</p>`}
 </article>`
}
const ttAuthCard=list=>platAuthTable('TikTok Shop',list)
const temuAuthCard=list=>platAuthTable('Temu',list)
// —— 授权弹窗 ——
// Shopee 按官方 OAuth 流程：生成授权链接 → 卖家在 Shopee 授权页确认 → 回调 code → v2 换取 access_token / refresh_token
const newStateStr=()=>'st_'+Math.random().toString(36).slice(2,10).toUpperCase()
function shopAuthStart(idx){const i=+idx;if(!stores[i])return;shopAuthCtx={kind:'shopee',key:i,step:1,code:'',state:newStateStr()};shopAuthRender()}
// Shopee 新增店铺：只能通过 OAuth 授权接入，授权成功后返回该主账号下可接入的店铺（演示：每个主账号带 1 家未接入演示店）
const SHOPEE_NEW_CAND={M1001:{name:'蓝鲸跨境·Shopee 新店',code:'SG',market:'新加坡',shopId:600013},M1002:{name:'木棉跨境·Shopee 新店',code:'MY',market:'马来西亚',shopId:600014}}
function shopeeNewAuth(){shopAuthCtx={kind:'shopeeNew',key:'',step:1,code:'',state:newStateStr(),merchant:''};shopAuthRender()}
function shopAuth(key){
 const r=platformShops().find(x=>x.id===key);if(!r)return
 if(r.platform==='Ozon')return ozArchiveManage(key)
 if(r.platform==='Temu'){shopAuthCtx={kind:'temu',key:r.id,step:1};return shopAuthRender()}
 if(r.platform==='Shopee'){if(r.shopee==null){shopAuthCtx={kind:'shopeeRow',key:r.id,step:1,code:'',state:newStateStr()};return shopAuthRender()}return}
 shopAuthCtx={kind:'tiktok',key:r.id,step:1,code:'',state:newStateStr()};shopAuthRender()
}
function shopAuthRender(){
 const c=shopAuthCtx;if(!c)return
 if(c.kind==='shopee'||c.kind==='shopeeRow'||c.kind==='shopeeNew')return shopeeAuthModal(c)
 if(c.kind==='tiktok')return tiktokAuthModal(c)
 return temuAuthModal(c)
}
function authStepsHtml(c,labels){return `<div class="authSteps">${labels.map((t,n)=>`<span class="authStep${c.step===n+1?' on':c.step>n+1?' done':''}">${t}</span>`).join('')}</div>`}
function shopeeSubject(c){
 if(c.kind==='shopee'){const s=stores[c.key],r=platformShops().find(x=>x.shopee===c.key)||{}
  return {idx:c.key,id:'S'+c.key,name:s.name,shopId:s.shopId,code:s.code,type:s.type,ownerName:SHOP_OWNER_ALIAS[s.owner]||s.merchantName||s.owner,merchantId:s.merchantId||'',upgraded:!!s.upgraded,auth:r.auth||'待授权',at:r.at||''}}
 const r=platformShops().find(x=>x.id===c.key)||{}
 return {idx:null,id:r.id,name:r.name||'Shopee 店铺',shopId:r.shopId||'—',code:r.code||'',type:r.type||'授权接入店铺',ownerName:r.owner||'',merchantId:r.merchantId||r.merchant||'',upgraded:true,auth:r.auth||'待授权',at:r.at||''}
}
function shopeeAuthModal(c){
 if(c.kind==='shopeeNew')return shopeeNewAuthModal(c)
 const s=shopeeSubject(c),st=s.auth
 const up=s.upgraded?'已升级 CNSC（global 链路）· merchant + shop 双令牌':'未升级 CNSC（product 链路）· 仅店铺令牌'
 const steps=authStepsHtml(c,['① 确认授权对象与授权链接','② 卖家在 Shopee 授权页确认','③ 回调 code · 换取令牌'])
 if(c.step===1)return modal('Shopee 授权 · '+s.name,`${steps}
  <div class="authBox">
   <div class="authKv"><span>店铺</span><b>${esc(s.name)}</b><i>shop_id ${esc(String(s.shopId))} · 站点 ${esc(s.code)} · ${esc(s.type)}</i></div>
   <div class="authKv"><span>主体</span><b>${esc(s.ownerName)}</b><i>${s.merchantId?'merchant_id '+esc(s.merchantId):'未开通主账号（店铺独立授权）'}</i></div>
   <div class="authKv"><span>授权链路</span><b>${up}</b><i>授权类型 auth_type=seller · response_type=code</i></div>
   <div class="authKv"><span>当前授权状态</span><b>${esc(st)}</b><i>${s.at?'最近授权日期 '+esc(s.at):''}</i></div>
  </div>
  <div class="authLink"><b>授权链接（带签名参数，5 分钟内有效）</b><code>https://openplatform.shopee.cn/auth?partner_id=1023456&amp;auth_type=seller&amp;redirect_uri=https%3A%2F%2Fconsole.tengo.example%2Foauth%2Fshopee%2Fcallback&amp;response_type=code&amp;state=${esc(c.state)}</code></div>
  <p class="hintTxt">Tengo 用 partner_id + partner_key 生成带签名的授权链接，卖家点击后跳转 Shopee 卖家中心登录并确认授权；授权完成后带 <code>code</code>、<code>shop_id</code>${s.merchantId?'、<code>main_account_id</code>':''} 回跳 redirect_uri。</p>
  <div class="actions"><button data-action="close">取消</button><button class="primary" data-act="shopAuthNext">前往 Shopee 授权页</button></div>`,true)
 if(c.step===2)return modal('Shopee 授权 · 卖家确认',`${steps}
  <div class="authSeller">
   <div class="authSellerHead"><b>Shopee 卖家中心 · 应用授权确认</b><small>演示模拟页 · 真实页面由 Shopee 托管</small></div>
   <p>应用 <b>Tengo 跨境运营工作台</b> 申请获取以下店铺的 Open API 权限：</p>
   <ul class="authList">
    <li>店铺：<b>${esc(s.name)}</b>（${esc(s.code)} · shop_id ${esc(String(s.shopId))}）</li>
    <li>主体：${esc(s.ownerName)}${s.merchantId?'（merchant_id '+esc(s.merchantId)+'）':''}</li>
    <li>权限范围：商品、订单、营销、广告、物流、财务（按应用申请）</li>
   </ul>
   <p class="hintTxt">点击「同意授权」后，Shopee 跳回 <code>redirect_uri?code=…&amp;shop_id=${esc(String(s.shopId))}${s.merchantId?'&amp;main_account_id='+esc(s.merchantId):''}</code>。code 仅能使用一次，10 分钟内有效，服务端需立刻调 v2 接口换取 token。</p>
  </div>
  <div class="actions"><button data-act="shopAuthBack">上一步</button><button class="primary" data-act="shopAuthNext">同意授权</button></div>`,true)
 if(!c.code)c.code='5a54'+String(s.shopId).slice(-4)+'c0de'
 return modal('Shopee 授权 · 回调并换取令牌',`${steps}
  <div class="authBox">
   <div class="authKv"><span>回调地址</span><b>redirect_uri?code=${esc(c.code)}&amp;shop_id=${esc(String(s.shopId))}${s.merchantId?'&amp;main_account_id='+esc(s.merchantId):''}</b><i>code 一次性 · 10 分钟有效</i></div>
   <div class="authKv"><span>换取令牌</span><b>POST /api/v2/auth/token/get</b><i>参数：code、partner_id、shop_id${s.merchantId?'（merchant 令牌用 merchant_id 单独刷新）':''}</i></div>
   <div class="authKv"><span>返回结果</span><b>access_token ✓ · refresh_token ✓</b><i>access_token 4 小时有效 · refresh_token 30 天且一次性，到期前由服务端自动刷新</i></div>
  </div>
  <p class="hintTxt">拿到令牌后，该店铺进入 Shopee 模块的数据范围（可发布商品 / 可投放广告 / 可报名活动）。</p>
  <div class="actions"><button data-act="shopAuthBack">上一步</button><button class="primary" data-act="shopAuthApply">完成授权</button></div>`,true)
}
function shopeeNewAuthModal(c){
 const ms=[...new Map(stores.filter(x=>x.merchantId).map(x=>[x.merchantId,{id:x.merchantId,name:x.merchantName,company:SHOP_OWNER_ALIAS[x.owner]||x.owner}])).values()]
 const m=ms.find(x=>x.id===c.merchant)
 const steps=authStepsHtml(c,['① 生成 Shopee 授权链接','② 卖家登录 Shopee 并确认授权','③ 回调换令牌 · 勾选要接入的店铺'])
 if(c.step===1)return modal('新增店铺 · Shopee 授权接入',`${steps}
  <div class="authBox">
   <div class="authKv"><span>授权方式</span><b>Shopee 店铺只能通过 Shopee OAuth 授权接入</b><i>由卖家在 Shopee 自行登录确认，Tengo 不预选、也不知道是哪个主账号；授权结果以回调为准</i></div>
   <div class="authKv"><span>授权类型</span><b>auth_type=seller · response_type=code</b><i>一次授权返回该卖家登录账号名下的全部店铺；已升级 CNSC 另有 merchant 令牌</i></div>
  </div>
  <div class="authLink"><b>授权链接（带签名参数，5 分钟内有效）</b><code>https://openplatform.shopee.cn/auth?partner_id=1023456&amp;auth_type=seller&amp;redirect_uri=https%3A%2F%2Fconsole.tengo.example%2Foauth%2Fshopee%2Fcallback&amp;response_type=code&amp;state=${esc(c.state)}</code></div>
  <p class="hintTxt">Temu / TikTok Shop 可在这里手工填写店铺档案；Shopee 店铺必须由 OAuth 回调同步，不能手填 shop_id / 令牌。</p>
  <div class="actions"><button data-act="shopAdd">返回选择平台</button><button class="primary" data-act="shopAuthNext">前往 Shopee 授权页</button></div>`,true)
 if(c.step===2)return modal('Shopee 授权 · 卖家登录并确认',`${steps}
  <div class="authSeller">
   <div class="authSellerHead"><b>Shopee 卖家中心 · 登录并授权</b><small>演示模拟页 · 真实页面由 Shopee 托管</small></div>
   <p>卖家在这个页面登录自己的 Shopee 账号（主账号 / 店铺账号），Tengo 只拿到回调结果，不参与选择账号。</p>
   <div class="authKv"><span>演示：卖家登录的账号</span><b><select id="shopeeLoginAcct" aria-label="演示卖家登录账号">${ms.map(x=>`<option value="${esc(x.id)}" ${x.id===(c.merchant||'M1001')?'selected':''}>${esc(x.company)}（${esc(x.name)} · merchant_id ${esc(x.id)}）</option>`).join('')}</select></b><i>真实环境由卖家在 Shopee 登录页输入账号密码，这里只用来模拟“不同卖家登录会带回不同店铺”</i></div>
   <p>Tengo 跨境运营工作台 申请获取该账号下店铺的 Open API 权限：商品、订单、营销、广告、物流、财务。</p>
   <p class="hintTxt">点击「同意授权」后 Shopee 跳回 <code>redirect_uri?code=…&amp;main_account_id=…</code>；code 一次性、10 分钟有效。</p>
  </div>
  <div class="actions"><button data-act="shopAuthBack">上一步</button><button class="primary" data-act="shopAuthNext">同意授权</button></div>`,true)
 if(!m){dialog.close();return notify('请先在上一步选择演示登录账号')}
 if(!c.code)c.code='5a54'+String(m.id).replace(/\D/g,'')+'c0de'
 const exist=stores.filter(x=>x.merchantId===m.id),cand=SHOPEE_NEW_CAND[m.id]
 const hasNew=cand&&platformShops().some(r=>r.platform==='Shopee'&&String(r.shopId??stores[r.shopee]?.shopId)===String(cand.shopId))
 return modal('Shopee 授权 · 回调结果',`${steps}
  <div class="authBox">
   <div class="authKv"><span>回调地址</span><b>redirect_uri?code=${esc(c.code)}&amp;main_account_id=${esc(m.id)}</b><i>code 一次性 · 10 分钟有效</i></div>
   <div class="authKv"><span>换取令牌</span><b>POST /api/v2/auth/token/get</b><i>用 code 换 access_token（4h）+ refresh_token（30 天一次性）${m?'，merchant 令牌单独刷新':''}</i></div>
   <div class="authKv"><span>识别到的账号</span><b>${esc(m.company)} · ${esc(m.name)}（merchant_id ${esc(m.id)}）</b><i>来自回调，非 Tengo 选择</i></div>
   <div class="authKv"><span>返回店铺</span><b>${exist.length+(cand?1:0)} 家</b><i>已在 Tengo 的店铺标「已接入」，未接入的可勾选接入</i></div>
  </div>
  <div class="authPicks" id="shopeePick">${exist.map(x=>`<label class="authPick off"><input type="checkbox" disabled checked> ${esc(x.name)} <small>${esc(x.code)} · shop_id ${x.shopId} · 已接入</small></label>`).join('')}${cand?`<label class="authPick"><input type="checkbox" value="${esc(m.id)}" ${hasNew?'disabled':'checked'}> ${esc(cand.name)} <small>${esc(cand.code)} · ${esc(cand.market)} · shop_id ${cand.shopId} · ${hasNew?'已在 Tengo 中':'未接入'}</small></label>`:''}</div>
  <p class="hintTxt">勾选要接入 Tengo 的店铺后完成；新店铺会以「已连接」写入平台店铺档案（Shopee 行仍由授权链路维护，可重新授权 / 断开）。</p>
  <div class="actions"><button data-act="shopAuthBack">上一步</button><button class="primary" data-act="shopAuthApply">完成接入</button></div>`,true)
}
function tiktokAuthModal(c){
 const r=platformShops().find(x=>x.id===c.key);if(!r){dialog.close();return}
 const steps=authStepsHtml(c,['① 确认授权店铺','② TikTok Shop 卖家确认','③ 回调 code · 换取令牌'])
 if(c.step===1)return modal('TikTok Shop 授权 · '+r.name,`${steps}
  <div class="authBox">
   <div class="authKv"><span>店铺</span><b>${esc(r.name)}</b><i>${esc(r.merchant)} · ${esc(r.code)} · ${esc(r.market)}</i></div>
   <div class="authKv"><span>主体</span><b>${esc(r.owner)}</b><i>TikTok Shop 按店铺逐个授权，不与其他店铺共享</i></div>
   <div class="authKv"><span>申请授权范围</span><b>商品 / 订单 / 物流 / 财务</b><i>具体 scope 以 TikTok Shop 开发者后台应用申请为准</i></div>
   <div class="authKv"><span>当前授权状态</span><b>${esc(r.auth)}</b><i>${r.exp?'令牌到期 '+esc(r.exp):'尚未授权'}</i></div>
  </div>
  <p class="hintTxt">Tengo 生成 TikTok Shop 授权链接（带 app_key、redirect_uri、state=${esc(c.state)}），卖家登录 TikTok Shop Seller Center 确认授权后带 <code>code</code> 回跳。</p>
  <div class="actions"><button data-action="close">取消</button><button class="primary" data-act="shopAuthNext">前往 TikTok Shop 授权页</button></div>`,true)
 if(c.step===2)return modal('TikTok Shop 授权 · 卖家确认',`${steps}
  <div class="authSeller">
   <div class="authSellerHead"><b>TikTok Shop Seller Center · 应用授权确认</b><small>演示模拟页 · 真实页面由 TikTok Shop 托管</small></div>
   <p>应用 <b>Tengo 跨境运营工作台</b> 申请授权以下店铺：</p>
   <ul class="authList"><li>店铺：<b>${esc(r.name)}</b>（${esc(r.code)} · ${esc(r.market)}）</li><li>商家编号：${esc(r.merchant)}</li><li>权限范围：商品、订单、物流、财务</li></ul>
   <p class="hintTxt">同意后 TikTok Shop 跳回 <code>redirect_uri?code=…&amp;shop_id=${esc(r.merchant)}</code>，服务端用 code 换取 access_token 与 expires_at。</p>
  </div>
  <div class="actions"><button data-act="shopAuthBack">上一步</button><button class="primary" data-act="shopAuthNext">同意授权</button></div>`,true)
 if(!c.code)c.code='tt_'+c.key.toLowerCase()+'_code'
 return modal('TikTok Shop 授权 · 回调并换取令牌',`${steps}
  <div class="authBox">
   <div class="authKv"><span>回调地址</span><b>redirect_uri?code=${esc(c.code)}&amp;shop_id=${esc(r.merchant)}</b><i>code 一次性 · 短时有效</i></div>
   <div class="authKv"><span>换取令牌</span><b>TikTok Shop 开放平台 token 接口</b><i>参数：app_key、app_secret、auth_code、grant_type=authorized_code（以官方文档为准）</i></div>
   <div class="authKv"><span>返回结果</span><b>access_token ✓ · expires_at ${dateAdd(60)}</b><i>按店铺独立到期，到期前需重新授权</i></div>
  </div>
  <p class="hintTxt">授权完成后该店铺变为「已连接」，可在店铺档案里正常查看与维护。</p>
  <div class="actions"><button data-act="shopAuthBack">上一步</button><button class="primary" data-act="shopAuthApply">完成授权</button></div>`,true)
}
function temuAuthModal(c){
 const r=platformShops().find(x=>x.id===c.key);if(!r||r.platform!=='Temu'){dialog.close();return}
 const steps=authStepsHtml(c,['① 确认授权店铺','② Temu 卖家确认','③ 回调换取令牌'])
 if(c.step===1)return modal('Temu 授权 · '+r.name,`${steps}
  <div class="authBox">
   <div class="authKv"><span>店铺</span><b>${esc(r.name)}</b><i>${esc(r.merchant)} · ${esc(r.code)} · ${esc(r.market)} · ${esc(r.mode||'—')}</i></div>
   <div class="authKv"><span>主体</span><b>${esc(r.owner)}</b><i>商家编号 ${esc(r.merchant)}</i></div>
   <div class="authKv"><span>授权维度</span><b>店铺级授权</b><i>每个 Temu 店铺独立授权、独立令牌，不与其他店铺共享；同商家号下的其他店铺不受影响</i></div>
   <div class="authKv"><span>当前授权状态</span><b>${esc(r.auth)}</b><i>${r.exp?'令牌到期 '+esc(r.exp):'尚未授权'}</i></div>
  </div>
  <p class="hintTxt">Tengo 生成 Temu 店铺授权链接（带 app_key、redirect_uri、state=${esc(c.state)}），该店铺卖家登录 Temu 卖家中心确认授权后带 <code>code</code> 回跳（接口路径与参数以 Temu 开放平台官方文档为准）。</p>
  <div class="actions"><button data-action="close">取消</button><button class="primary" data-act="shopAuthNext">前往 Temu 授权页</button></div>`,true)
 if(c.step===2)return modal('Temu 授权 · 卖家确认',`${steps}
  <div class="authSeller">
   <div class="authSellerHead"><b>Temu 卖家中心 · 应用授权确认</b><small>演示模拟页 · 真实页面由 Temu 托管</small></div>
   <p>应用 <b>Tengo 跨境运营工作台</b> 申请授权以下店铺：</p>
   <ul class="authList"><li>店铺：<b>${esc(r.name)}</b>（${esc(r.code)} · ${esc(r.market)}）</li><li>商家编号：${esc(r.merchant)} · ${esc(r.mode||'—')}</li><li>权限范围：商品、订单、物流、财务</li></ul>
   <p class="hintTxt">同意后 Temu 跳回 <code>redirect_uri?code=…</code>，服务端用 code 换取该店铺的 access_token 与到期时间。</p>
  </div>
  <div class="actions"><button data-act="shopAuthBack">上一步</button><button class="primary" data-act="shopAuthNext">同意授权</button></div>`,true)
 if(!c.code)c.code='tm_'+String(c.key).toLowerCase()+'_code'
 return modal('Temu 授权 · 回调并换取令牌',`${steps}
  <div class="authBox">
   <div class="authKv"><span>回调地址</span><b>redirect_uri?code=${esc(c.code)}</b><i>code 一次性 · 短时有效</i></div>
   <div class="authKv"><span>换取令牌</span><b>Temu 开放平台 token 接口</b><i>参数：app_key、app_secret、code、grant_type（以官方文档为准）</i></div>
   <div class="authKv"><span>返回结果</span><b>access_token ✓ · expires_at ${dateAdd(30)}</b><i>按店铺独立到期，到期前需重新授权</i></div>
  </div>
  <p class="hintTxt">授权完成后该店铺变为「已连接」，同商家号下其他店铺状态保持不变。</p>
  <div class="actions"><button data-act="shopAuthBack">上一步</button><button class="primary" data-act="shopAuthApply">完成授权</button></div>`,true)
}
function shopAuthApply(){
 if(roleOf()!=='管理员')return notify('仅管理员可变更授权')
 const c=shopAuthCtx;if(!c)return
 const at=todayStr()
 if(c.kind==='shopeeRow'){
  const r=platformShops().find(x=>x.id===c.key);if(!r)return;db.shopReg.auth[r.id]='已连接';db.shopReg.token[r.id]={at,exp:dateAdd(30)};log(-1,'Shopee 授权完成 · '+r.name+'（模拟）');save();dialog.close();notify('已授权：'+r.name+' → 已连接');return render()
 }
 if(c.kind==='shopeeNew'){
  const picks=[...document.querySelectorAll('#shopeePick input[type=checkbox]:checked:not(:disabled)')].map(el=>el.value).filter(Boolean)
  const ms={};stores.filter(x=>x.merchantId).forEach(x=>{ms[x.merchantId]={id:x.merchantId,name:x.merchantName,company:SHOP_OWNER_ALIAS[x.owner]||x.owner}})
  const added=[]
  picks.forEach(mid=>{const m=ms[mid],cand=SHOPEE_NEW_CAND[mid];if(!m||!cand)return;if(platformShops().some(r=>r.platform==='Shopee'&&String(r.shopId??stores[r.shopee]?.shopId)===String(cand.shopId)))return
   const id='TS'+(++db.shopReg.seq)
   db.shopReg.custom.unshift({id,platform:'Shopee',name:cand.name,code:cand.code,market:cand.market,owner:m.company,merchant:mid,merchantId:mid,shopId:cand.shopId,type:'跨境店',status:'启用',auth:'已连接',by:(member(state.user)||{}).name||'—',at,mgr:'王宁',shopee:null})
   db.shopReg.token[id]={at,exp:dateAdd(30)};added.push(cand.name);log(-1,'Shopee 授权接入新店铺 · '+cand.name+'（merchant '+mid+'）')})
  dialog.close()
  if(!added.length){notify('未勾选新店铺：该主账号下的 Shopee 店铺都已在 Tengo 中');return render()}
  state.shopView='list';state.shopQ=added[0];state.page=1;save();notify('已授权建档 '+added.length+' 家 Shopee 店铺，尚未同步经营数据');return render()
 }
 if(c.kind==='shopee'){
  const s=stores[c.key];const at2=db.disabled.indexOf(c.key);if(at2>=0)db.disabled.splice(at2,1)
  db.shopReg.token['S'+c.key]={at,exp:dateAdd(30)};log(c.key,'Shopee 授权完成 · '+s.name+'（模拟 OAuth 换取令牌）');save();dialog.close();notify('已授权：'+s.name+' 已接入 Shopee 模块');return render()
 }
 if(c.kind==='tiktok'){
  const r=platformShops().find(x=>x.id===c.key);if(!r)return;db.shopReg.auth[r.id]='已连接';db.shopReg.token[r.id]={at,exp:dateAdd(60)};log(-1,'TikTok Shop 授权完成 · '+r.name+'（模拟）');save();dialog.close();notify('已授权：'+r.name+' → 已连接');return render()
 }
 const tr=platformShops().find(x=>x.id===c.key);if(!tr)return;db.shopReg.auth[tr.id]='已连接';db.shopReg.token[tr.id]={at,exp:dateAdd(30)};log(-1,'Temu 店铺授权完成 · '+tr.name+'（模拟）');save();dialog.close();notify('已授权：'+tr.name+' → 已连接');return render()
}
function shopeeRevokeModal(idx){
 const s=stores[idx];if(!s)return
 modal('断开 Shopee 授权 · '+s.name,`<p class="hintTxt">断开后该店铺会从 Shopee 模块的数据范围中移除：</p>
  <ul class="authList"><li>不可发布商品、不可投放广告、不可报名平台活动</li><li>已发布商品与历史订单保留，不受影响</li><li>真实环境中还需在 Shopee 卖家中心「应用管理」解除授权，本操作仅模拟本机状态</li></ul>
  <div class="actions"><button data-action="close">取消</button><button class="primary" data-act="shopRevokeDo" data-key="S${idx}">确认断开授权</button></div>`)
}
function shopRowRevokeModal(r){
 const entry=r.platform==='Temu'?'撤销后该店铺授权状态变为「待授权」，需重新授权才能继续使用；Temu 按店铺授权，不影响同商家号下其他店铺。':'撤销后该店铺授权状态变为「待授权」，需重新授权才能继续使用；不影响其他店铺。'
 modal('撤销授权 · '+r.name,`<p class="hintTxt">${entry}</p>
  <div class="actions"><button data-action="close">取消</button><button class="primary" data-act="shopRevokeDo" data-key="${esc(r.id)}">确认撤销此店授权</button></div>`)
}
function shopForm(id){
 const r=id?platformShops().find(x=>x.id===id):null
 if(id&&(!r||r.shopee!=null))return notify('Shopee 店铺请在 Shopee 授权链路维护')
 shopEditing=id||''
 const isEdit=!!r
 const sel=(sid,opts,cur)=>`<select id="${sid}">${opts.map(o=>`<option ${o===cur?'selected':''}>${esc(o)}</option>`).join('')}</select>`
 modal(isEdit?'编辑店铺 · '+r.name:'新增店铺',`<p class="hintTxt">${isEdit?'修改店铺档案只影响本机演示数据，不改动 Shopee 模块里的授权与经营数据。':'Temu / TikTok Shop 手工建档，新增默认「待授权」，保存后可在列表里点「去授权」接入；平台选 Shopee 会进入 Shopee 授权接入流程（OAuth 回调同步店铺，不能手填）。'}</p>
  <div class="shopForm">
   <label>平台${isEdit?`<input value="${esc(r.platform)}" disabled>`:sel('shopPlatform',['Temu','TikTok Shop','Shopee'],'Temu')}</label>
   <label>店铺名称<input id="shopName" value="${esc(r?r.name:'')}" placeholder="如：韵淼优选·美国店"></label>
   <label>主体${sel('shopOwner',SHOP_OWNERS,r?r.owner:SHOP_OWNERS[0])}</label>
   <label>商家编号<input id="shopMerchant" value="${esc(r?r.merchant:'')}" placeholder="如：TM1007 / TT1004"></label>
   <label>市场${sel('shopMarket',Object.keys(SHOP_MARKET_CODES),r?r.market:'美国')}</label>
   <label>状态${sel('shopSt',['启用','停用'],r?r.status:'启用')}</label>
   <label>店长${sel('shopMgr',SHOP_PEOPLE.mgr,r?r.mgr:'王宁')}</label>
  </div>
  <div class="actions"><button data-action="close">取消</button><button class="primary" data-act="shopSave">保存</button></div>`,true)
}
function shopSave(){
 const g=id=>((document.getElementById(id)||{}).value||'').trim()
 const cur=shopEditing?platformShops().find(x=>x.id===shopEditing):null
 const platform=cur?cur.platform:g('shopPlatform'),name=g('shopName'),owner=g('shopOwner'),merchant=g('shopMerchant'),market=g('shopMarket'),status=g('shopSt'),mgr=g('shopMgr')
 if(!['Temu','TikTok Shop'].includes(platform))return notify('Shopee 店铺请在 Shopee 授权链路维护，不在这里新增')
 if(!name||!merchant)return notify('请填写店铺名称与商家编号')
 const code=SHOP_MARKET_CODES[market];if(!code)return notify('请选择市场')
 if(platformShops().some(x=>x.id!==shopEditing&&x.platform===platform&&x.name===name))return notify('同平台下已存在同名店铺：'+name)
 const patch={name,owner,merchant,market,code,status,mgr}
 if(cur){db.shopReg.edit[cur.id]={...(db.shopReg.edit[cur.id]||{}),...patch};log(-1,'编辑平台店铺 · '+cur.platform+' · '+name);save();notify('已保存店铺信息：'+name)}
 else{const id='TS'+(++db.shopReg.seq);db.shopReg.custom.unshift({id,platform,auth:'待授权',by:(member(state.user)||{}).name||'—',at:new Date().toLocaleDateString('sv-SE'),...patch});log(-1,'新增平台店铺 · '+platform+' · '+name+'（待授权）');save();notify('已新增店铺：'+name+'（待授权，可点「去授权」接入）')}
 dialog.close();return render()
}
function shopExport(){
 const list=shopFiltered()
 const ok=downloadCsv('平台店铺_'+new Date().toISOString().slice(0,10)+'.csv',['店铺名称','平台','主体','商家编号','市场','站点','状态','授权状态','创建人','创建时间','店长'],list.map(r=>[r.name,r.platform,r.owner,r.merchant,r.market,r.code,r.status,r.auth,r.by,r.at,r.mgr]))
 notify(ok?'已导出 '+list.length+' 家店铺为 CSV':'导出失败：浏览器不支持 Blob 下载')
}
function shopAction(d){
 const {act,key}=d
 if(act==='shopView'){state.shopView=key==='auth'?'auth':'list';state.page=1;return render()}
 if(act==='shopPage'){state.page=Math.max(1,+key||1);return render()}
 if(act==='shopPs'){const n=+key;if(SHOP_PS.includes(n)){state.shopPs=n;state.page=1}return render()}
 if(act==='shopClear'){state.fPSPlat='';state.fPSAuth='';state.fPSSt='';state.shopQ='';state.page=1;return render()}
 if(act==='shopOzon'||act==='shopOzonApply')return ozArchiveManage(...key.split('|'))
 if(act==='shopAuth')return shopAuth(key)
 if(act==='shopAuthPlat'){state.authPlat=key||'';return render()}
 if(act==='shopAuthClear'){state.authQ='';state.authPlat='';state.authSt='';state.authTodo='';return render()}
 if(act==='shopAuthNext'){if(shopAuthCtx){if(shopAuthCtx.kind==='shopeeNew'&&shopAuthCtx.step===2){const el=document.getElementById('shopeeLoginAcct');if(el&&el.value)shopAuthCtx.merchant=el.value}if(shopAuthCtx.step<3)shopAuthCtx.step++}return shopAuthRender()}
 if(act==='shopAuthBack'){if(shopAuthCtx&&shopAuthCtx.step>1)shopAuthCtx.step--;return shopAuthRender()}
 if(act==='shopAuthApply')return shopAuthApply()
 if(act==='shopAuthRevoke'){if(String(key).startsWith('S'))return shopeeRevokeModal(+String(key).slice(1));const r=platformShops().find(x=>x.id===key);return r?shopRowRevokeModal(r):notify('未找到该店铺')}
 if(act==='shopRevokeDo'){
  if(String(key).startsWith('S')){const i=+String(key).slice(1),s=stores[i];if(!s)return;if(!db.disabled.includes(i))db.disabled.push(i);if(db.shopReg.token)delete db.shopReg.token['S'+i];log(i,'断开 Shopee 授权 · '+s.name);save();dialog.close();notify('已断开授权：'+s.name+'（已退出 Shopee 模块数据范围）');return render()}
  const r=platformShops().find(x=>x.id===key);if(!r)return;db.shopReg.auth[r.id]='待授权';if(db.shopReg.token)delete db.shopReg.token[r.id];log(-1,'撤销平台店铺授权 · '+r.platform+' · '+r.name);save();dialog.close();notify('已撤销授权：'+r.name+' → 待授权');return render()
 }
 if(act==='shopAdd')return shopForm('')
 if(act==='shopEdit')return shopForm(key)
 if(act==='shopSave')return shopSave()
 if(act==='shopExport')return shopExport()
}
const plans={
 '工作空间':'成员分工、协作范围及角色权限',
 '模型接入':'模型配置、使用范围和调用记录',
 '经营概览':'经营看板、商品分析、流量分析、营销分析',
 '商品管理':'采集箱、在线商品、发布记录、模板管理',
 '活动营销':'营销总览、平台活动、店铺营销',
 '订单管理':'订单总览、我的订单、批量发货、物流追踪、售后管理',
 '财务管理':'财务概览、收入明细、打款与钱包、结算对账、利润分析'
}
// 角色权限矩阵（与 app.js 的 roleAllow 拦截规则一致）
const ROLE_MATRIX=[
 ['查看全部页面、报表与导出','✓','✓','✓'],
 ['商品 / 营销 / 订单 / 广告 / 内容 / 联盟 的编辑与发布','✓','✓','—'],
 ['删除草稿 / 商品 / 广告计划 / 营销活动 / 模板（含批量删除）','✓','—','—'],
 ['店铺授权模拟（模拟授权 / 断开）','✓','—','—'],
 ['财务对账核销 / 批量核销','✓','—','—'],
 ['成员与角色管理（本页演示）','✓','—','—'],
 ['重置 Shopee 与公共工作台','✓','—','—']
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
  `<article class="card"><div class="between"><div><h3>演示数据</h3><small>各平台独立保存在本机。此处仅重置 Shopee 与公共工作台共享的存储。</small></div>
   <button class="primary" data-act="wsReset">重置 Shopee 与公共工作台</button></div>
   <p class="hintTxt">重置会清空 Shopee 业务数据和公共档案修改、素材、操作记录，恢复初始样本。Ozon 等其他五个平台的独立工作台数据及当前操作人不变。此操作不可撤销。</p></article>`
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
 const peers=routes.filter(r=>r.group===route.group&&r.platform===route.platform)
 const plat=route.platform?platforms.find(p=>p.key===route.platform):null
 return title(route.name,plans[route.name]||plans[route.group])+
 `<article class="card empty">${icon(route.icon,44)}<h3>${plat?esc(plat.name)+' · ':''}${esc(route.name)} · 页面规划</h3>
 <p>已接入平台标签与菜单规划，具体业务操作待接入。</p>
 <div class="filters">${peers.map(r=>link(r.id,r.name,r===route?'active':'')).join('')}</div></article>`
}
function content(r){
 if(!r.public){
  const adapter=pkWorkspace(r.platform)
  if(adapter)return adapter.page(r)
  // 其他未接入平台：模块规划页（页面规划），不套用 Shopee 业务逻辑
  if(r.platform&&platforms.find(p=>p.key===r.platform&&!p.live))return outline(r)
  return business(r)
 }
 if(r.group==='选品与采集'){
  if(r.name==='选品市场')return pickMarketPage()
  if(r.name==='全球概览')return overviewPage()
  if(r.name==='选品商城')return mallPage()
  if(r.name==='素材')return assetsPage()
 }
 if(r.name==='平台店铺')return shopList()
 if(r.name==='订单管理')return workspaceDispatch()+transactions('我的订单')
 if(r.name==='工作空间')return workspacePage()
 if(r.name==='模型接入')return modelsPage()
 return outline(r)
}