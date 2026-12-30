// Рисует ажур интерфейса и пишет src/ui/ornament.css: node tools/ornament.mjs [letopis | gotika | skan].
// Всё строится кодом: завиток это клотоида (кривая, которая закручивается к концу), лист это она же с толстой серединой.
import fs from 'node:fs';
const STYLE = process.argv[2] ?? 'skan', v = { letopis: 1, gotika: 2, skan: 3 }[STYLE]; if (!v) throw new Error('Нет такого вида: ' + STYLE);
const f=(n)=>+n.toFixed(2);
/** клотоида: завиток, который закручивается к концу */
function curl(x,y,a,len,turn,p=2,n=46){const P=[];let h=a*Math.PI/180;const T=turn*Math.PI/180;for(let i=0;i<=n;i++){P.push([x,y,h]);const s=(i+.5)/n;h+=T*(p+1)*s**p/n;x+=Math.cos(h)*len/n;y+=Math.sin(h)*len/n;}return P}
function brush(P,w){const L=[],R=[];P.forEach(([x,y,h],i)=>{const t=i/(P.length-1),r=w(t)/2;L.push([x+Math.sin(h)*r,y-Math.cos(h)*r]);R.push([x-Math.sin(h)*r,y+Math.cos(h)*r]);});return 'M'+[...L,...R.reverse()].map(q=>f(q[0])+' '+f(q[1])).join('L')+'Z'}
const dot=(x,y,r)=>`M${f(x-r)} ${f(y)}a${r} ${r} 0 1 1 ${2*r} 0a${r} ${r} 0 1 1 ${-2*r} 0Z`;
const leaf=(x,y,a,len,turn=50,w=.34)=>brush(curl(x,y,a,len,turn,1,16),t=>len*w*Math.sin(Math.PI*Math.min(1,t**.7))+.3);
/** завиток с листьями: [доля пути, сторона, длина] */
function scroll(x,y,a,len,turn,w,leaves=[],p=2,ball=1){const P=curl(x,y,a,len,turn,p);let d=brush(P,t=>w*(1-.62*t)+(t<.08?-w*.3*(1-t/.08):0));const e=P.at(-1);d+=dot(e[0],e[1],w*.72*ball);for(const[t,s,l,tt]of leaves){const q=P[Math.round(t*(P.length-1))];d+=leaf(q[0],q[1],q[2]*180/Math.PI+s*38,l,s*(tt??-42));}return d}
const DOT=dot;
const grad=`<linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff1c0"/><stop offset=".45" stop-color="#e9bd63"/><stop offset="1" stop-color="#a96f22"/></linearGradient>`;
/** золото: тёмный ободок, чтобы читалось на любой сцене, потом сам металл */
const gold=(d,t='',o={})=>`<g ${t?`transform="${t}"`:''}><path d="${d}" fill="none" stroke="#120b04" stroke-width="${o.b??3}" stroke-opacity=".75" stroke-linejoin="round"/><path d="${d}" fill="${o.fill??'url(#g)'}"/></g>`;
const rail=(d,w=2.2,o='')=>`<path d="${d}" fill="none" stroke="#120b04" stroke-opacity=".75" stroke-width="${w+2.6}"/><path d="${d}" fill="none" stroke="#e2b45c" stroke-width="${w}" ${o}/><path d="${d}" fill="none" stroke="#fff0bd" stroke-width="${w*.35}" stroke-opacity=".8"/>`;
const svg=(w,h,body,k=2,defs='')=>`<svg xmlns="http://www.w3.org/2000/svg" width="${w*k}" height="${h*k}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><defs>${grad}${defs}</defs>${body}</svg>`;
const uri=(s)=>`url("data:image/svg+xml,${s.replace(/"/g,"'").replace(/%/g,'%25').replace(/#/g,'%23').replace(/</g,'%3C').replace(/>/g,'%3E')}")`;
const four=(b,S)=>`<g id="q">${b}</g><use href="#q" transform="translate(${S} 0) scale(-1 1)"/><use href="#q" transform="translate(0 ${S}) scale(1 -1)"/><use href="#q" transform="translate(${S} ${S}) scale(-1 -1)"/>`;
const sides=(top,S)=>`<g id="e">${top}</g>`+[90,180,270].map(r=>`<use href="#e" transform="rotate(${r} ${S/2} ${S/2})"/>`).join('');
// ---- рамка: S=300, угол 100, кромка 100; линия панели проходит по отступу M
const S=300,C=100,MS={1:25,2:26,3:36};
function frame(v){const M=MS[v];let corner='',edge='';
 if(v===3){ // скань: два завитка из угла и вьюнок вдоль кромки
  const arm=scroll(M,M,0,80,-330,5.4,[[.2,1,15],[.42,-1,13],[.55,1,10]],2.2);
  const arm2=scroll(M+6,M+2,22,50,300,3.8,[[.3,-1,9]],1.8);
  const m='matrix(0 1 1 0 0 0)';
  corner=rail(`M${C} ${M}H${M}V${C}`,2.6)+rail(`M${C} ${M+7}H${M+7}V${C}`,1)+gold(arm2)+gold(arm2,m)+gold(arm)+gold(arm,m)+gold(leaf(M+2,M+2,225,26,0,.5)+DOT(M,M,5.5));
  edge=rail(`M${C} ${M}H${2*C}`,2.6)+rail(`M${C} ${M+7}H${2*C}`,1);
  const w=scroll(C+50,M,-10,34,-300,3.2,[[.35,1,8]]);edge+=gold(w)+gold(w,`translate(${2*(C+50)} 0) scale(-1 1)`)+gold(leaf(C+50,M,-90,17,0,.55)+DOT(C+50,M,3.4));
 }
 if(v===1){ // плетёнка: два переплетённых ремня между кромками, узел в углу
  const y=M-1,A=6,wave=(ph)=>{const p=[];for(let i=0;i<=40;i++){const x=C+i*2.5;p.push(`${x} ${(y+A*Math.sin(i/40*Math.PI*4+ph)).toFixed(2)}`)}return 'M'+p.join('L')};
  const strap=(d,w=3.4)=>`<path d="${d}" fill="none" stroke="#120b04" stroke-width="${w+3}"/><path d="${d}" fill="none" stroke="#d9a548" stroke-width="${w}"/><path d="${d}" fill="none" stroke="#ffe9b0" stroke-width="${w*.35}"/>`;
  // чередование «над-под»
  const clip=(id,k)=>`<clipPath id="${id}">${[0,1,2,3,4].filter(i=>i%2===k).map(i=>`<rect x="${C-12.5+i*25}" y="0" width="25" height="60"/>`).join('')}</clipPath>`;
  edge=`<rect x="${C}" y="${M-9}" width="100" height="17" fill="#6d1a1c"/>`+rail(`M${C} ${M-11}H${2*C}`,2)+rail(`M${C} ${M+10}H${2*C}`,2)+strap(wave(0))+strap(wave(Math.PI))+`<defs>${clip('c'+0,0)}</defs><g clip-path="url(#c0)">${strap(wave(0))}</g>`;
  const c=M;const half=(ph)=>{const p=[];for(let i=0;i<=24;i++){const x=C-50+i*50/24;p.push(`${x.toFixed(2)} ${(y+A*Math.sin(i/24*Math.PI*2+ph)).toFixed(2)}`)}return 'M'+p.join('L')};
  const arm=rail(`M${C} ${M-11}H${c+18}M${C} ${M+10}H${c+18}`,2)+strap(half(0))+strap(half(Math.PI))+`<clipPath id="c1"><rect x="${C-37.5}" y="0" width="25" height="60"/></clipPath><g clip-path="url(#c1)">${strap(half(Math.PI))}</g>`;
  corner=`<path d="M${C} ${M-9}H${M-9}V${C}H${M+8}V${M+8}H${C}Z" fill="#6d1a1c"/>`+arm+`<g transform="matrix(0 1 1 0 0 0)">${arm}</g>`
   +`<circle cx="${c}" cy="${c}" r="24" fill="#120b04"/><circle cx="${c}" cy="${c}" r="22" fill="#16406b"/>`
   +[0,90,180,270].map(a=>`<g transform="rotate(${a} ${c} ${c})">${strap(`M${c-9} ${c-9}m0 -9a9 9 0 0 1 9 9a9 9 0 0 1 -9 9a9 9 0 0 1 -9 -9a9 9 0 0 1 9 -9`,2.6)}</g>`).join('')
   +`<circle cx="${c}" cy="${c}" r="22" fill="none" stroke="#e9bd63" stroke-width="3"/>`+gold(DOT(c,c,4));
 }
 if(v===2){ // готика: ряд стрельчатых арок с трилистниками, крестоцвет на углах
  const arch=(x,w,y,h)=>`M${x} ${y}V${y-h*.35}Q${x} ${y-h*.8} ${x+w/2} ${y-h}Q${x+w} ${y-h*.8} ${x+w} ${y-h*.35}V${y}`;
  edge=rail(`M${C} ${M}H${2*C}`,3)+rail(`M${C} ${M+7}H${2*C}`,1.1);
  for(let i=0;i<4;i++){const x=C+i*25;edge+=rail(arch(x+2,21,M-1,17),1.7)+gold(DOT(x+12.5,M-6.5,2.5)+DOT(x+9,M-3.5,1.9)+DOT(x+16,M-3.5,1.9),'',{b:1.4});edge+=gold(DOT(x,M-14,1.8)+`M${x-1.4} ${M}V${M-13}H${x+1.4}V${M}Z`,'',{b:1.6});}
  const fleur=(x,y,a,s)=>gold(leaf(0,0,-90,22,0,.42)+leaf(0,-1,-62,17,120,.34)+leaf(0,-1,-118,17,-120,.34)+`M-6 -3H6V0H-6Z`,`translate(${x} ${y}) rotate(${a}) scale(${s})`,{b:2.2});
  corner=rail(`M${C} ${M}H${M+15}Q${M+15} ${M+15} ${M} ${M+15}V${C}`,3)+rail(`M${C} ${M+7}H${M+22}Q${M+22} ${M+22} ${M+7} ${M+22}V${C}`,1.1)+fleur(M+9.5,M+9.5,-45,1.35)
   +[0,1].map(k=>`<g transform="${k?'matrix(0 1 1 0 0 0)':''}">`+rail(arch(M+27,21,M-1,17),1.7)+rail(arch(M+52,21,M-1,17),1.7)+[M+27,M+52].map(x=>gold(DOT(x+10.5,M-6.5,2.5)+DOT(x+7,M-3.5,1.9)+DOT(x+14,M-3.5,1.9),'',{b:1.4})).join('')+gold(DOT(M+50,M-14,1.8)+`M${M+48.6} ${M}V${M-13}H${M+51.4}V${M}Z`,'',{b:1.6})+'</g>').join('');
 }
 return svg(S,S,four(corner,S)+sides(edge,S));}
// ---- плашка кнопки: W=400,H=100, конец 90
function plate(v,go,hot){const W=400,H=100,K=90;let half,deco='';
 if(v===3)half='90 7 C70 7 62 16 50 14 C36 12 32 22 34 32 C35 42 24 46 14 50 C24 54 35 58 34 68 C32 78 36 88 50 86 C62 84 70 93 90 93';
 if(v===1)half='90 7 L46 7 C46 20 40 26 32 30 C22 35 16 42 10 50 C16 58 22 65 32 70 C40 74 46 80 46 93 L90 93';
 if(v===2)half='90 7 L52 7 C52 20 44 26 34 26 C36 36 28 46 12 50 C28 54 36 64 34 74 C44 74 52 80 52 93 L90 93';
 const nums=half.match(/[A-Z]|-?[\d.]+/g);const pts=[];let cmd='L';const segs=[];let i=0;const st=[+nums[0],+nums[1]];i=2;while(i<nums.length){if(/[A-Z]/.test(nums[i])){cmd=nums[i++];}const n=cmd==='C'?6:2;segs.push([cmd,nums.slice(i,i+n).map(Number)]);i+=n;}
 // правая половина: тот же путь зеркально и в обратную сторону (фигура симметрична по вертикали)
 const L=`M${st}`+segs.map(([c,a])=>c+a.join(' ')).join('');const R=`M${W-st[0]} ${st[1]}`+segs.map(([c,a])=>c+a.map((n,j)=>j%2?n:W-n).join(' ')).join('');
 const shape=`${L}H${W-90}`; // низ
 const rev=(()=>{const P=[st];const s=[];for(const[c,a]of segs){s.push([c,a,P.at(-1)]);P.push(a.slice(-2));}return `L${W-90} 93`+s.reverse().map(([c,a,p])=>{const q=[];for(let j=a.length-4;j>=0;j-=2)q.push(a[j],a[j+1]);q.push(...p);return c+q.map((n,j)=>j%2?n:W-n).join(' ')}).join('')+'Z'})();
 const body=L+rev;
 const fill=go?`<linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffedb8"/><stop offset=".5" stop-color="#ecbd5e"/><stop offset="1" stop-color="#bd7f2a"/></linearGradient>`:`<linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${v===1?'#1d4a78':v===2?'#33465c':'#214058'}"/><stop offset="1" stop-color="${v===1?'#0c2341':v===2?'#111c28':'#0c1a27'}"/></linearGradient>`;
 let out=`<path d="${body}" fill="url(#b)"/>`+`<path d="${body}" fill="none" stroke="#120b04" stroke-opacity=".8" stroke-width="7"/><path d="${body}" fill="none" stroke="${go?'#8a5517':'#dcae58'}" stroke-width="3.6"/><path d="${body}" fill="none" stroke="${go?'#fff6d6':'#fff0bd'}" stroke-width="1.1"/>`;
 const ink=go?'#7a4711':'url(#g)',mir=(d,o)=>{const g=(t)=>go?`<path d="${d}" fill="${ink}" ${t?`transform="${t}"`:''}/>`:gold(d,t,o);return g('')+g(`translate(${W} 0) scale(-1 1)`)},mir4=(d,o)=>mir(d,o)+`<g transform="translate(0 ${H}) scale(1 -1)">${mir(d,o)}</g>`;
 const inner=(d)=>`<path d="${d}" fill="none" stroke="${go?'#7a4711':'#dcae58'}" stroke-width="1.3" stroke-opacity=".8"/>`;
 out+=inner(`M90 15H${W-90}M90 85H${W-90}`);
 if(v===3){out+=mir4(scroll(92,15,184,44,-300,3.4,[[.3,1,11],[.5,-1,8]]),{b:1.5});const o=scroll(16,50,-120,34,250,4,[[.25,-1,11]]);const gg=gold(o)+gold(o,`translate(0 ${H}) scale(1 -1)`)+gold(leaf(18,50,180,17,0,.55)+DOT(18,50,4));out+=gg+`<g transform="translate(${W} 0) scale(-1 1)">${gg}</g>`;}
 if(v===1){out+=mir4(scroll(90,15,176,34,-250,3,[[.4,1,8]]),{b:1.5});const gg=`<circle cx="32" cy="50" r="11" fill="#120b04"/><circle cx="32" cy="50" r="9.5" fill="#8d2022"/><circle cx="32" cy="50" r="9.5" fill="none" stroke="#e9bd63" stroke-width="2.4"/>`+gold([0,90,180,270].map(a=>leaf(32,50,a,8,0,.6)).join(''),'',{b:0})+gold(DOT(8,50,4.5));out+=gg+`<g transform="translate(${W} 0) scale(-1 1)">${gg}</g>`;}
 if(v===2){const q=(x,y,r)=>`M${x} ${y-r}m${-r*.62} 0a${r*.62} ${r*.62} 0 1 1 ${r*1.24} 0a${r*.62} ${r*.62} 0 1 1 0 ${r*1.24}`;const gg=[[0,-6],[6,0],[0,6],[-6,0]].map(([a,b])=>`<circle cx="${50+a}" cy="${50+b}" r="5.4" fill="none" stroke="${go?'#7a4711':'#e2b45c'}" stroke-width="2"/>`).join('')+`<circle cx="50" cy="50" r="17" fill="none" stroke="${go?'#7a4711':'#e2b45c'}" stroke-width="1.8"/>`+gold(leaf(18,50,180,18,0,.42)+leaf(16,50,205,14,-110,.32)+leaf(16,50,155,14,110,.32));out+=gg+`<g transform="translate(${W} 0) scale(-1 1)">${gg}</g>`+inner(`M90 15H66M90 85H66M${W-90} 15H${W-66}M${W-90} 85H${W-66}`);}
 return svg(W,H,out,2,fill);}
// ---- разделитель
function rule(v){const W=300,H=30;let d='';const c=150;if(v===3){const s=scroll(c+3,15,-20,60,300,3.4,[[.25,1,10],[.45,-1,10]]);d=gold(s)+gold(s,`translate(${2*c} 0) scale(-1 1)`)+gold(leaf(c,17,-90,14,0,.6)+DOT(c,17,3));}
 if(v===1)d=[-22,0,22].map(k=>gold([0,90,180,270].map(a=>leaf(c+k,15,a+45,k?8:12,0,.6)).join(''))).join('');if(v===2)d=gold(leaf(c,20,-90,18,0,.42)+leaf(c,19,-62,14,120,.34)+leaf(c,19,-118,14,-120,.34)+`M${c-6} 18H${c+6}V21H${c-6}Z`);
 return svg(W,H,`<path d="M0 15L${c-46} 13.8V16.2ZM${W} 15L${c+46} 13.8V16.2Z" fill="#e2b45c"/>`+d);}
function cell(v){const q=v===3?`M20 4H40C56 4 56 20 56 20V40C56 56 40 56 40 56H20C4 56 4 40 4 40V20C4 4 20 4 20 4Z`:v===2?'M16 4H44Q44 16 56 16V44Q44 44 44 56H16Q16 44 4 44V16Q16 16 16 4Z':'M14 4H46V14H56V46H46V56H14V46H4V14H14Z';const c=[[8,8],[52,8],[8,52],[52,52]].map(([x,y])=>DOT(x,y,3.4)).join('');return svg(60,60,rail('M4 4H56V56H4Z',2.4)+(v===3?'':rail(q,1.4))+gold(v===3?[[4,4,45],[56,4,135],[56,56,225],[4,56,315]].map(([x,y,a])=>leaf(x,y,a,17,0,.5)).join('')+c.replace(/M/g,'M'):c,'',{b:1.6}),3);}
const out = `/* Нарисовано tools/ornament.mjs (${STYLE}), руками не править. */\n:root {\n  --m: ${MS[v] / C};\n` + Object.entries({ frame: frame(v), plate: plate(v, false), 'plate-go': plate(v, true), cell: cell(v), rule: rule(v) }).map(([k, s]) => `  --${k}: ${uri(s)};\n`).join('') + '}\n';
fs.writeFileSync(new URL('../src/ui/ornament.css', import.meta.url), out); console.log(STYLE, (out.length / 1024).toFixed(0), 'КБ');
