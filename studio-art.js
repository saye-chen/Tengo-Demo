
// Original vector product illustrations. Inline data URLs also work in the offline demo.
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
 return (index=0,variant=0)=>{
   const k=index+':'+variant
   if(cache.has(k))return cache.get(k)
   const [a,b]=[['#c7c3ff','#6a56cf'],['#ffdfac','#f28258'],['#9de7df','#188f91'],['#a1c5ff','#3c61a5'],['#fbe6b7','#c98844'],['#ffbecd','#ba4a78']][(index+variant*2)%6]
   const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice">
   <defs>${[['bg',a,b],['silver','#fff','#9297ac'],['dark','#525969','#171a22'],['pearl','#fbfbff','#c3c7da']].map(([id,l,r])=>`<linearGradient id="${id}" x2=".85" y2="1"><stop stop-color="${l}"/><stop offset="1" stop-color="${r}"/></linearGradient>`).join('')}</defs>
   <path fill="url(#bg)" d="M0 0h300v400H0z"/>
   <circle cx="48" cy="110" r="142" fill="white" opacity=".16"/>
   <path d="M0 296L300 220V400H0Z" fill="#fff" opacity=".21"/>
   ${repeat(5,i=>`<circle cx="278" cy="280" r="${82+i*12}" stroke="white" opacity=".26" fill="none"/>`)}
   <ellipse cx="147" cy="315" rx="94" ry="12" fill="#17153d" opacity=".13"/>
   <g transform="translate(150 197) rotate(${[-15,12,-4][variant]}) scale(1.25) translate(-100 -100)">${devices[index%devices.length]}</g></svg>`
   const url='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)
   cache.set(k,url)
   return url
 }
})()

