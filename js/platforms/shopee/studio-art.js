// 内容封面设计器：离线 SVG。按商品插画（index）+ 构图/配色变体（variant）+ 文案（meta：标题 / 店铺 / 类型角标 / 副标题）生成 9:16 竖版封面。
// 不传 meta 时输出纯商品示意插画（素材底图）。
const studioArt=(()=>{
 const cache=new Map()
 const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('')
 const devices=[
 `<path d="M39 126C-12 -16 210 -16 161 126" fill="none" stroke="#343540" stroke-width="18"/>
 <path d="M35 112C3 -10 199 -10 165 112" fill="none" stroke="url(#silver)" stroke-width="13"/>
 <path d="M39 78C54 8 147 9 162 78" fill="none" stroke="#fefefe" stroke-width="4"/>
 ${repeat(2,i=>`<g transform="${i?'translate(200) scale(-1 1)':''} rotate(-16 50 125)">
 <rect x="38" y="88" width="43" height="87" rx="20" fill="url(#dark)"/>
 <rect x="29" y="86" width="38" height="88" rx="18" fill="url(#silver)"/>
 <ellipse cx="35" cy="129" rx="19" ry="39" fill="url(#pearl)" stroke="#eeedf5" stroke-width="2"/>
 <path d="M33 80v41" stroke="#a3a4b4" stroke-width="8" stroke-linecap="round"/>
 <circle cx="33" cy="123" r="6" fill="#edeef5"/><circle cx="33" cy="123" r="3" fill="#b0aebb"/></g>`)}`,
 `<rect x="5" y="51" width="190" height="104" rx="9" fill="#333444"/><rect x="4" y="45" width="190" height="104" rx="9" fill="url(#silver)"/>
 ${repeat(5,y=>repeat(11,x=>`<rect x="${10+x*16.3}" y="${52+y*19}" rx="3" width="14" height="16" fill="${x===10?'#ff8257':(x+y)%4?'white':'#d8dceb'}"/>`))}<rect x="54" y="128" width="85" height="16" fill="white" rx="4"/>`,
 `<rect x="60" y="3" width="80" height="194" rx="29" fill="url(#dark)"/><rect x="44" y="36" width="116" height="128" rx="34" fill="url(#silver)"/><rect x="48" y="40" width="108" height="120" rx="30" fill="#151727"/><path stroke="#333440" stroke-width="7" d="M164 75v19"/>
 ${repeat(3,i=>`<circle cx="99" cy="99" r="${40-i*10}" stroke="${['#ff466b','#b8fc38','#45d9fb'][i]}" stroke-width="8" fill="none" stroke-dasharray="${182-i*51} 130" stroke-linecap="round" transform="rotate(-90 99 99)"/>`)}`,
 `<rect x="73" y="9" width="55" height="44" rx="16" fill="none" stroke="#192636" stroke-width="9"/><rect x="37" y="23" width="130" height="165" rx="42" fill="url(#dark)"/><rect x="31" y="29" width="122" height="156" rx="36" fill="#526273"/><path d="M35 120V69Q35 34 69 34h45q34 0 34 35v51" fill="none" stroke="#1d2636" stroke-width="3"/><rect x="38" y="107" width="111" height="67" rx="18" fill="#344152"/><path d="M46 122h93" stroke="#171e2a" stroke-width="4"/><rect x="78" y="54" width="34" height="16" rx="3" fill="#ebb88d"/>`,
 `<ellipse cx="102" cy="169" rx="66" ry="14" fill="url(#silver)"/><path d="M104 166L68 110l61-65" fill="none" stroke="#31373c" stroke-width="10"/><circle cx="68" cy="110" r="9" fill="#eee"/><path d="M101 74Q108 11 153 39l31 46z" fill="url(#pearl)"/><ellipse cx="142" cy="80" rx="42" ry="8" fill="#fff5b2"/>`,
 `<rect x="40" y="20" width="120" height="164" rx="41" fill="url(#dark)"/><ellipse cx="100" cy="40" rx="54" ry="19" fill="#252939"/>${repeat(18,y=>repeat(15,x=>`<circle cx="${52+x*6.8}" cy="${67+y*5.5}" r="1.7" fill="#737583"/>`))}<rect x="85" y="94" width="30" height="30" rx="5" fill="#fa6231"/><path d="M92 109h16m-8-8v16" stroke="white" stroke-width="3"/>`,
 '<rect x="10" y="52" width="180" height="110" rx="16" fill="url(#dark)"/><rect x="12" y="45" width="176" height="32" rx="10" fill="url(#silver)"/><circle cx="105" cy="106" r="52" fill="#181c28" stroke="#ddd" stroke-width="7"/><circle cx="105" cy="106" r="33" fill="#334266"/><circle cx="116" cy="91" r="9" fill="#fff" opacity=".5"/>',
 '<path d="M71 20Q100 50 129 20L190 52L166 98L145 87V183H55V87L34 98L10 52Z" fill="url(#pearl)"/><path d="M71 20Q100 64 129 20" fill="none" stroke="#acaeba" stroke-width="6"/>',
 '<rect x="47" y="8" width="108" height="182" rx="23" fill="url(#dark)"/><rect x="40" y="6" width="108" height="180" rx="23" fill="url(#silver)"/><circle cx="94" cy="85" r="40" fill="none" stroke="#fff" stroke-width="7"/><path d="M94 138v14" stroke="white" stroke-width="7" stroke-linecap="round"/>',
 '<path d="M74 70V15M126 70V15" stroke="#666" stroke-width="14"/><rect x="39" y="58" width="122" height="122" rx="22" fill="url(#silver)"/><rect x="52" y="64" width="103" height="105" rx="17" fill="url(#pearl)"/><rect x="82" y="123" width="44" height="12" rx="6" fill="#333"/>',
 '<path d="M20 54L100 16L180 54V146L100 184L20 146Z" fill="url(#silver)"/><path d="M20 54L100 94L180 54M100 94V184" stroke="white" fill="none" stroke-width="4"/>'
 ]
 // 每套配色：[背景渐变起, 背景渐变止, 点缀色, 装饰暗色]
 const palettes=[
  ['#cdc6ff','#6b52d8','#fff1a8','#3a2c8a'],
  ['#ffd9b8','#ef7b54','#fff6d8','#8c3a20'],
  ['#a6efe6','#168f92','#fdffb8','#07505a'],
  ['#a9c9ff','#35589f','#ffe9a3','#183263'],
  ['#fbe7b3','#c6802f','#ffffff','#6d4212'],
  ['#ffc4d4','#b8437a','#fff3c4','#6d1f47'],
  ['#bac4ff','#4038a8','#b6ffe6','#1d1963'],
  ['#d7f2a8','#4a8a3c','#fff7c9','#214d1f']
 ]
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
 const lines=(text,n=8,max=2)=>{const t=[...String(text||'').replace(/\s+/g,' ').trim()];const out=[];for(let i=0;i<t.length&&out.length<max;i+=n)out.push(t.slice(i,i+n).join(''));if(t.length>n*max)out[max-1]=out[max-1].slice(0,n-1)+'…';return out}
 return (index=0,variant=0,meta)=>{
   const m=meta||{},key=[index,variant,m.title||'',m.shop||'',m.kind||'',m.sub||''].join('|')
   if(cache.has(key))return cache.get(key)
   const P=palettes[(index+variant*3)%palettes.length],rot=[-9,7,-3,10][variant%4]
   const kind=m.kind||'art'
   const chip=kind==='live'?['#ff3b4f','● LIVE 直播',18]:kind==='video'?['#5b4ad5','▶ SHOPEE VIDEO',18]:kind==='product'?['#1c2438','在售商品',18]:null
   const chipW=chip?(kind==='video'?142:kind==='live'?108:84):0
   const titleLines=lines(m.title,8,2),hasText=!!m.title||!!m.sub
   const shape=variant%3
   const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice">
   <defs>
    <linearGradient id="bg" x1="0" y1="0" x2=".9" y2="1"><stop stop-color="${P[0]}"/><stop offset="1" stop-color="${P[1]}"/></linearGradient>
    <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d0b24" stop-opacity="0"/><stop offset=".55" stop-color="#0d0b24" stop-opacity=".72"/><stop offset="1" stop-color="#0d0b24" stop-opacity=".94"/></linearGradient>
    <linearGradient id="silver" x2=".85" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#9297ac"/></linearGradient>
    <linearGradient id="dark" x2=".85" y2="1"><stop stop-color="#525969"/><stop offset="1" stop-color="#171a22"/></linearGradient>
    <linearGradient id="pearl" x2=".85" y2="1"><stop stop-color="#fbfbff"/><stop offset="1" stop-color="#c3c7da"/></linearGradient>
    <clipPath id="frame"><rect width="360" height="640" rx="0"/></clipPath>
   </defs>
   <g clip-path="url(#frame)">
    <rect width="360" height="640" fill="url(#bg)"/>
    ${shape===0?`<circle cx="34" cy="176" r="170" fill="#fff" opacity=".15"/><circle cx="322" cy="120" r="92" fill="${P[3]}" opacity=".13"/>`:shape===1?`<path d="M0 150L360 70V230L0 310Z" fill="#fff" opacity=".14"/><circle cx="312" cy="96" r="64" fill="#fff" opacity=".18"/>`:`<circle cx="310" cy="210" r="150" fill="#fff" opacity=".14"/><path d="M0 0H150L0 220Z" fill="${P[3]}" opacity=".12"/>`}
    <g opacity=".28">${repeat(6,y=>repeat(9,x=>`<circle cx="${26+x*16}" cy="${70+y*16}" r="1.4" fill="#fff"/>`))}</g>
    <path d="M0 420Q180 360 360 428V640H0Z" fill="#fff" opacity=".13"/>
    <g opacity=".35" fill="none" stroke="#fff" stroke-width="2">${repeat(4,i=>`<circle cx="330" cy="470" r="${58+i*26}"/>`)}</g>
    <ellipse cx="180" cy="392" rx="112" ry="14" fill="#17153d" opacity=".22"/>
    <g transform="translate(180 268) rotate(${rot}) scale(1.62) translate(-100 -100)">${devices[index%devices.length]}</g>
    ${chip?`<g transform="translate(${18} 118)"><rect width="${chipW}" height="30" rx="15" fill="${chip[0]}"/><text x="${chipW/2}" y="20" text-anchor="middle" font-family="'PingFang SC','Hiragino Sans GB','Microsoft YaHei',sans-serif" font-size="14" font-weight="700" fill="#fff">${esc(chip[1])}</text></g>`:''}
    ${m.shop?`<g transform="translate(${342-58} 118)"><rect width="58" height="30" rx="15" fill="#ffffff" opacity=".92"/><text x="29" y="20" text-anchor="middle" font-family="'PingFang SC','Hiragino Sans GB',sans-serif" font-size="14" font-weight="800" fill="#1c2438">${esc(m.shop)}</text></g>`:''}
    ${hasText?`<rect y="330" width="360" height="310" fill="url(#fade)"/>
    <g font-family="'PingFang SC','Hiragino Sans GB','Microsoft YaHei',sans-serif" fill="#fff">
     ${titleLines.map((t,i)=>`<text x="20" y="${414+i*34}" font-size="27" font-weight="800" letter-spacing="-.5">${esc(t)}</text>`).join('')}
     ${m.sub?`<text x="20" y="${414+titleLines.length*34+8}" font-size="15" font-weight="600" fill="#ffe08a">${esc([...m.sub].slice(0,20).join(''))}</text>`:''}
     <text x="340" y="622" text-anchor="end" font-size="10" fill="#fff" opacity=".5" letter-spacing="1.2">TENGO · CONTENT</text>
    </g>`:''}
   </g></svg>`
   const url='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)
   cache.set(key,url)
   return url
 }
})()
