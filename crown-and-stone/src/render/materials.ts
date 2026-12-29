import * as THREE from 'three';
import { LandId, STUFF } from './land';
import { detailTexture } from './textures';

/** Простая графика: шейдеры без рельефа и второго слоя деталей. Ставится до создания материалов. */
export const LITE = { on: false };
export const liteDefine = () => (LITE.on ? '#define LITE\n' : '');
/** Общие для всех материалов uniform-переменные. */
export const G = {
  uTime: { value: 0 }, uFow: { value: null as THREE.Texture | null }, uN: { value: 128 }, uSnow: { value: 0 }, /** Свежий снег на земле мирной игры. */ uFall: { value: 0 }, uFowOn: { value: 1 }, uHeight: { value: null as THREE.Texture | null }, uGround: { value: null as THREE.Texture | null },
  uSun: { value: new THREE.Vector3(0.5, 0.8, 0.3) }, uCloud: { value: 0.22 }, uMoss: { value: 1 },
  /** Пятна света от огней; сила ламп, мерцание костров и темнота; во сколько раз темнее днём и ночью то, что считает свет само. */
  uLit: { value: null as THREE.Texture | null }, uNight: { value: new THREE.Vector3(0, 1, 0) }, uAmb: { value: new THREE.Vector3(1, 1, 1) },
};
export const GLSL_NOISE = /* glsl */ `
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }`;
export const GLSL_FOW = /* glsl */ `
uniform sampler2D uFow; uniform float uN; uniform float uFowOn; uniform float uCloud; uniform sampler2D uLit; uniform vec3 uNight,uAmb;
vec3 lampAt(vec3 wp){ if(uNight.x<=0.) return vec3(0.); vec2 l=texture2D(uLit,wp.xz/uN).rg; return (vec3(1.,.66,.34)*l.r+vec3(1.,.5,.19)*l.g*uNight.y*1.5)*uNight.x/(1.+max(0.,wp.y-1.8)*.35); }
vec3 applyFow(vec3 c, vec3 wp){
  if(uFowOn<.5) return c;
  vec2 uv=wp.xz/uN; float t=1./uN; vec2 f=(texture2D(uFow,uv).rg*2.+texture2D(uFow,uv+vec2(t,0)).rg+texture2D(uFow,uv-vec2(t,0)).rg+texture2D(uFow,uv+vec2(0,t)).rg+texture2D(uFow,uv-vec2(0,t)).rg)/6.;
  float cl=smoothstep(.35,.7,vn(wp.xz*.045+vec2(uTime*.018,uTime*.011))*.65+vn(wp.xz*.11+uTime*.02)*.35); c*=1.-uCloud*cl;
  vec2 off=max(vec2(0.),max(-wp.xz,wp.xz-uN)); float ex=smoothstep(.15,.85,f.r)*(1.-smoothstep(3.,17.,length(off)+(vn(wp.xz*.2)-.5)*5.)), vi=smoothstep(.1,.9,f.g); float l=dot(c,vec3(.3,.55,.15)); vec3 dim=mix(c,vec3(l)*vec3(.8,.92,1.1),.55)*mix(.42,.62,uNight.z); c=mix(dim,c,vi);
  float m=fbm(wp.xz*.09+vec2(uTime*.02,-uTime*.013)); vec3 mist=mix(vec3(.018,.024,.038),vec3(.07,.085,.115),m*m*1.5); return mix(mist*mix(1.,.45,uNight.z),c,ex);
}`;
const VERT_PARS = /* glsl */ `attribute vec4 acol; varying vec4 vCol; varying vec3 vWP; varying vec3 vWN; uniform float uTime;`;
const FRAG_PARS = /* glsl */ `varying vec4 vCol; varying vec3 vWP; varying vec3 vWN; uniform float uTime; uniform float uSnow; uniform vec3 uTeam; ${GLSL_NOISE} ${GLSL_FOW}
vec3 lin(vec3 c){ return pow(c,vec3(2.2)); }`;
/** Рельеф из высоты h (в метрах) по производным экрана: без касательных и лишних выборок. */
export const GLSL_BUMP = /* glsl */ `
vec3 bumpNormal(vec3 p, vec3 n, float h){
#ifdef LITE
  return n;
#else
  vec3 px=dFdx(p),py=dFdy(p),r1=cross(py,n),r2=cross(n,px); float d=dot(px,r1); vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2); vec3 r=abs(d)*n-g; return dot(r,r)>1e-14?normalize(r):n;
#endif
}`;
/** Кладка на камне, черепица на крышах игрока, волокна на дереве. Рисуется по мировым координатам, вдали исчезает. */
/** Сколы и слои на отдельных скалах, мох на их верхушках. */
const GLSL_CRAG = /* glsl */ `
uniform sampler2D uDet; float gH;
vec3 crag(vec3 alb, vec3 n){ vec3 w=abs(n); vec2 c=vWP.xz*.21,a=w.y>max(w.x,w.z)?c:(w.x>w.z?vWP.zy:vWP.xy)*.21; float r1=texture2D(uDet,a).b;
#ifdef LITE
  float r2=.5;
#else
  float r2=texture2D(uDet,a*3.7).b;
#endif
  float s=texture2D(uDet,vec2((vWP.x+vWP.z)*.012,vWP.y*.16)).a; gH=r1*.09+r2*.01; alb*=(.35+.75*r1+.45*r2)*(.72+.56*s); float m=smoothstep(.75,.95,n.y)*smoothstep(.45,.65,texture2D(uDet,c*.45).a)*(1.-step(.1,uSnow)); return mix(alb,vTint.rgb*vec3(.32,.42,.16)*(.5+r2),m*uMoss); }`;
const GLSL_SURFACE = /* glsl */ `
uniform sampler2D uDet; varying vec3 vLP; vec3 gN; uniform vec3 uStone,uPlaster,uWood;
vec3 surface(vec3 alb, vec3 base, float team){
  // считаем от основания здания: вдали от начала карты точности не хватает, и по кладке идёт чёрная крупа
  vec3 fn=normalize(cross(dFdx(vLP),dFdy(vLP))); if(dot(fn,vWN)<0.) fn=-fn; vec2 t=abs(fn.x)+abs(fn.z)>.02?normalize(vec2(-fn.z,fn.x)):vec2(1.,0.); float slope=length(fn.xz);
  vec2 p=vec2(dot(vLP.xz,t),slope>.12?vLP.y/max(slope,.12):dot(vLP.xz,vec2(-t.y,t.x))); vec2 pw=max(abs(dFdx(p))+abs(dFdy(p)),vec2(1e-4)); float fade=1.-smoothstep(.035,.11,max(length(dFdx(p)),length(dFdy(p))));
  vec3 bt=slope>.12?(vec3(0.,1.,0.)-fn*fn.y)/slope:vec3(-t.y,0.,t.x); vec2 gr=vec2(0.);
  float hi=max(base.r,max(base.g,base.b)),lo=min(base.r,min(base.g,base.b)),sat=(hi-lo)/max(hi,.01); float wear=texture2D(uDet,p*.13+t*.31).a, fine=texture2D(uDet,p*.7).b; alb*=mix(1.,.8+.4*wear,.8);
  float stone=(1.-smoothstep(.14,.24,sat))*(1.-smoothstep(.76,.86,hi))*smoothstep(.2,.32,hi)*(1.-team), roof=team*step(.2,fn.y)*step(fn.y,.96), wood=smoothstep(.36,.5,sat)*step(base.b,base.r)*(1.-team); alb*=mix(vec3(1.),uStone,stone)*mix(vec3(1.),uPlaster,(1.-smoothstep(.24,.38,sat))*smoothstep(.76,.88,hi)*(1.-team)*step(base.b,base.r+.001))*mix(vec3(1.),uWood,wood*(1.-smoothstep(.72,.8,hi)));
  vec2 c=stone>.5?vec2(.34,.17):roof>.5?vec2(.17,.16):vec2(1.4,.12); vec2 q=p/c; float row=floor(q.y); q.x+=stone>.5?.5*mod(row,2.)+.3*h21(vec2(row,3.)):roof>.5?.5*mod(row,2.):h21(vec2(row,7.)); vec2 id=vec2(floor(q.x),row),f=fract(q); float rnd=h21(id+.5);
  vec2 e=min(f,1.-f)*c;
  // наклон граней считаем по формуле, а не по соседним пикселям: иначе швы рвутся на квадратики 2×2
  if(stone>.5){ vec2 W=.02+pw,x=clamp(e/W,0.,1.),m2=x*x*(3.-2.*x); float m=m2.x*m2.y,k=fade*(slope>.5?1.:.35); alb*=mix(1.,mix(.66,.9+.2*rnd,m)*(.88+.24*fine),k); alb*=mix(vec3(1.),mix(vec3(1.05,1.,.93),vec3(.95,1.,1.05),fract(rnd*7.)),k); gr=sign(.5-f)*6.*x*(1.-x)/W*m2.yx*.011*k; }
  else if(roof>.5){ // ряд лежит внахлёст: у черепицы круглый нижний край, под ним тень на нижнем ряду
    float X=abs(f.x-.5)*2.,s=f.y-.26*X*X,wy=pw.y/c.y,above=1.+.26*(1.-X)*(1.-X)-f.y; vec2 lo2=vec2(floor(p.x/c.x+.5*mod(row-1.,2.)),row-1.); float own=smoothstep(-.6*wy-.02,.6*wy+.02,s),gap=smoothstep(0.,.012+pw.x,e.x);
    float A=(.6+.4*smoothstep(0.,.4,above))*(.9+.2*rnd)*mix(.8,1.,gap)*(1.+.16*(1.-smoothstep(.03,.2+wy,s))),B=(.6+.4*smoothstep(0.,.4,-s))*(.9+.2*h21(lo2+.5)); alb*=mix(1.,mix(B,A,own),fade); gr=vec2(-(f.x-.5)*.55*own,-.17)*fade; }
  else if(wood>.5){ float g=texture2D(uDet,vec2(p.x*.09,p.y*1.1)).a,W=.012+pw.y,x=clamp(e.y/W,0.,1.),m=x*x*(3.-2.*x); alb*=mix(1.,(.84+.34*g)*mix(.74,.94+.12*rnd,m),fade*.85); gr.y=sign(.5-f.y)*6.*x*(1.-x)/W*.004*fade; }
  gN=gr.x*vec3(t.x,0.,t.y)+gr.y*bt;
  return alb;
}`;

export interface MatOpt { team?: THREE.Color; wind?: number; tint?: boolean; snow?: number; unit?: { tex: THREE.Texture; /** Во сколько раз крупнее обычного. */ scale?: number }; ghost?: boolean; rough?: number; emissive?: number; leaf?: boolean; /** Край, из материалов которого построено здание. */ land?: LandId }
const UNIT_PARS = /* glsl */ `
attribute vec4 aJoint; attribute vec4 aWeight; attribute float aTool; attribute vec4 iA; attribute vec4 iB; attribute vec4 iC; uniform highp sampler2D uBones; uniform float uScale; varying vec4 vI;
mat4 boneAt(float j,int f){ int x=int(j+.5)*3; vec4 a=texelFetch(uBones,ivec2(x,f),0),b=texelFetch(uBones,ivec2(x+1,f),0),c=texelFetch(uBones,ivec2(x+2,f),0); return mat4(a.x,b.x,c.x,0.,a.y,b.y,c.y,0.,a.z,b.z,c.z,0.,a.w,b.w,c.w,1.); }
mat4 skinAt(int f){ mat4 m=boneAt(aJoint.x,f)*aWeight.x; if(aWeight.y>0.) m+=boneAt(aJoint.y,f)*aWeight.y; if(aWeight.z>0.) m+=boneAt(aJoint.z,f)*aWeight.z; if(aWeight.w>0.) m+=boneAt(aJoint.w,f)*aWeight.w; m[3][3]=1.; return m; }
mat4 unitM(){ mat4 m=skinAt(int(iB.x+.5)); if(iB.z>.001){ mat4 q=skinAt(int(iB.y+.5)); m=m*(1.-iB.z)+q*iB.z; } float c=cos(iA.w)*uScale,s=sin(iA.w)*uScale; return mat4(c,0.,-s,0.,0.,uScale,0.,0.,s,0.,c,0.,iA.x,iA.y,iA.z,1.)*m; }`;

function patch(m: THREE.Material, o: MatOpt, depth: boolean) {
  const built = !depth && !o.unit && !o.leaf && !o.tint && !o.ghost && !o.wind, rocky = !depth && !!o.tint && !o.leaf; const team = { value: o.team ?? new THREE.Color(1, 1, 1) }, stuff = STUFF[o.land ?? 'valley'];
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTime: G.uTime, uFow: G.uFow, uN: G.uN, uFowOn: G.uFowOn, uCloud: G.uCloud, uLit: G.uLit, uNight: G.uNight, uAmb: G.uAmb, uTeam: team, uMoss: G.uMoss, uStone: { value: new THREE.Vector3(...stuff.stone) }, uPlaster: { value: new THREE.Vector3(...stuff.plaster) }, uWood: { value: new THREE.Vector3(...stuff.wood) }, uDet: { value: detailTexture() }, uSnow: o.snow === 0 ? { value: 0 } : G.uSnow }); if (o.unit) { s.uniforms.uBones = { value: o.unit.tex }; s.uniforms.uScale = { value: o.unit.scale ?? 1 }; }
    const wind = o.wind ? `{ vec3 wp0=(modelMatrix${o.unit ? '' : '\n#ifdef USE_INSTANCING\n*instanceMatrix\n#endif\n'}*vec4(0.,0.,0.,1.)).xyz; float k=max(0.,transformed.y); float w=sin(uTime*1.7+wp0.x*.35+wp0.z*.27)*.6+sin(uTime*3.1+wp0.x*1.3+position.x*2.)*.25; transformed.xz+=vec2(.8,.5)*w*k*k*${o.wind.toFixed(4)}; }` : '';
    if (o.leaf) s.uniforms.uLeaf = { value: leafTexture() };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${o.leaf ? 'attribute vec2 aUv; varying vec2 vLeaf;' : ''}${depth ? 'uniform float uTime;' : VERT_PARS}\n${o.unit ? UNIT_PARS : ''}${o.tint && !depth ? 'attribute vec4 aTint; varying vec4 vTint;' : ''}${built ? 'varying vec3 vLP;' : ''}`);
    s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.leaf ? 'vLeaf=aUv;' : ''}${o.unit ? `if(aTool>.5&&abs(aTool-iB.w)>.5) transformed=vec3(0.,-99.,0.); else transformed=(unitM()*vec4(position,1.)).xyz;` : ''}${wind}`);
    if (o.unit && !depth) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normalize(mat3(unitM())*normal);');
    if (depth) { if (o.leaf) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vLeaf; uniform sampler2D uLeaf;').replace('#include <map_fragment>', '#include <map_fragment>\nif(vLeaf.x>=0.&&texture2D(uLeaf,vLeaf).a<.45) discard;'); return; }
    s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>\n vCol=acol; ${o.unit ? 'vI=iC;' : ''}${o.tint ? 'vTint=aTint;' : ''} { vec4 w=vec4(transformed,1.); vec3 nn=objectNormal;\n#ifdef USE_INSTANCING\n w=instanceMatrix*w; nn=mat3(instanceMatrix)*nn;\n#endif\n vWP=(modelMatrix*w).xyz; ${built ? 'vLP=mat3(modelMatrix)*w.xyz;' : ''} vWN=normalize(mat3(modelMatrix)*nn); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${liteDefine()}${FRAG_PARS}\n${o.tint ? 'varying vec4 vTint;' : ''}${o.unit ? 'varying vec4 vI;' : ''}${o.leaf ? 'varying vec2 vLeaf; uniform sampler2D uLeaf;' : ''}${built ? GLSL_SURFACE : ''}${rocky ? 'uniform float uMoss;' + GLSL_CRAG + GLSL_BUMP : ''}`);
    if (o.leaf) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);');
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', /* glsl */ `
      ${o.leaf ? 'float lf=1.; if(vLeaf.x>=0.){ vec4 lt=texture2D(uLeaf,vLeaf);\n#ifdef LITE\n if(lt.a<.42) discard;\n#else\n diffuseColor.a=clamp((lt.a-.42)/max(fwidth(lt.a),.02)+.5,0.,1.); if(diffuseColor.a<.02) discard;\n#endif\n lf=.55+.75*lt.r; }' : ''}
      vec3 base=vCol.rgb; ${o.tint ? 'if(vCol.g>vCol.r*1.08&&vCol.g>vCol.b*1.12&&vCol.a<.5){ base=vTint.rgb*(.42+.85*vCol.g); } if(vTint.a>1.5) base=vTint.rgb*(.3+1.25*vCol.g); else base*=vTint.a;' : ''}
      vec3 tc=${o.unit ? 'vI.rgb' : 'uTeam'}; tc=mix(vec3(dot(tc,vec3(.3,.55,.15))),tc,.86); vec3 alb=lin(base); alb=mix(alb,tc*pow(base.r,1.7)*1.05,smoothstep(.4,.6,vCol.a));
      ${rocky ? 'gH=0.; if(vTint.a>1.5) alb=crag(alb,normalize(vWN));' : ''}${built ? 'alb=surface(alb,base,step(.5,vCol.a));' : ''}
      float gr=vn(vWP.xz*3.1+vWP.y*2.3)*.6+vn(vWP.xy*7.+vWP.z*5.)*.4; alb*=.86+.28*gr;
      float sn=uSnow*smoothstep(.45,.75,normalize(vWN).y+(gr-.5)*.35); alb=mix(alb,vec3(.86,.91,.98),sn*${(o.unit ? 0 : (o.snow ?? 1)).toFixed(2)});
      ${o.unit ? 'alb=mix(alb,vec3(1.,.25,.15),vI.a*.6);' : ''}
      ${o.leaf ? 'if(vCol.g>vCol.r*1.08) alb*=lf*mix(vec3(.74,.92,1.12),vec3(1.12,1.04,.82),smoothstep(.3,.95,vCol.g+lf*.2-.15));' : ''}
      diffuseColor.rgb=alb;`);
    if (built) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n#ifndef LITE\nnormal=normalize(normal-mat3(viewMatrix)*gN);\n#endif');
    if (rocky) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(gH>0.) normal=bumpNormal(-vViewPosition,normal,gH);');
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>
      { float rim=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.)*max(0.,normalize(vWN).y*.6+.4); gl_FragColor.rgb+=diffuseColor.rgb*rim*${o.unit ? '.9' : '.35'}; }
      ${o.unit ? `{ float hi=max(vCol.r,max(vCol.g,vCol.b)),st=(hi-min(vCol.r,min(vCol.g,vCol.b)))/max(hi,.01); float metal=(1.-smoothstep(.1,.2,st))*smoothstep(.25,.4,hi)*step(vCol.a,.5); vec3 rd=reflect(-normalize(vViewPosition),normal); float up=normalize((vec4(rd,0.)*viewMatrix).xyz).y; gl_FragColor.rgb+=metal*(vec3(.5,.62,.8)*smoothstep(.1,.9,up)*.32+vec3(1.,.9,.7)*pow(max(up,0.),14.)*.35); }` : ''}
      ${o.ghost ? '' : 'gl_FragColor.rgb+=diffuseColor.rgb*lampAt(vWP)*(.62+.38*normalize(vWN).y);'}
      ${built ? '{ vec3 b=vCol.rgb; float gl=step(b.r*1.45,b.b)*step(b.b,.62)*step(.3,b.b)*step(vCol.a,.5)*step(abs(vWN.y),.5); if(gl*uNight.x>0.) gl_FragColor.rgb+=vec3(1.9,.98,.34)*gl*uNight.x*step(.22,h21(floor(vWP.xz*.9)+floor(vWP.y*1.2))); }' : ''}
      ${o.ghost ? '' : 'gl_FragColor.rgb=applyFow(gl_FragColor.rgb,vWP);'}`);
  };
  m.customProgramCacheKey = () => JSON.stringify([LITE.on, depth, o.wind, o.tint, o.snow, !!o.unit, o.ghost, o.leaf]);
}
export function makeMaterial(o: MatOpt = {}): THREE.MeshStandardMaterial { const m = new THREE.MeshStandardMaterial({ roughness: o.rough ?? 0.82, metalness: 0 }); if (o.ghost) { m.transparent = true; m.opacity = 0.6; m.depthWrite = false; } if (o.leaf) { m.side = THREE.DoubleSide; /* край листа сглаживает MSAA */ m.alphaToCoverage = !LITE.on; } patch(m, o, false); return m; }
export function makeDepth(o: MatOpt): THREE.MeshDepthMaterial { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.BasicDepthPacking }); if (o.leaf) m.side = THREE.DoubleSide; patch(m, o, true); return m; }

let leafTex: THREE.Texture | null = null;
/** Веточки с листьями: r хранит светотень, a хранит форму. По клеткам 4×2: дуб и кусты, сосна, берёза, ясень, эвкалипт. */
function leafTexture(): THREE.Texture {
  if (leafTex) return leafTex; const S = 128, c = document.createElement('canvas'); c.width = S * 4; c.height = S * 2; const x = c.getContext('2d')!; let k = 7; const rnd = () => ((k = (k * 16807) % 2147483647) / 2147483647);
  const blade = (px: number, py: number, a: number, l: number, w: number, v: number) => { x.save(); x.translate(px, py); x.rotate(a); x.fillStyle = `rgb(${v},${v},${v})`; x.beginPath(); x.moveTo(-l, 0); x.quadraticCurveTo(0, -l * w, l, 0); x.quadraticCurveTo(0, l * w, -l, 0); x.fill(); x.restore(); };
  const cell = (i: number, n: number, draw: (px: number, py: number, a: number, v: number) => void) => { x.save(); x.beginPath(); x.rect((i % 4) * S, (i >> 2) * S, S, S); x.clip(); x.translate(((i % 4) + 0.5) * S, ((i >> 2) + 0.5) * S); for (let j = 0; j < n; j++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * S * 0.4; draw(Math.cos(a) * r, Math.sin(a) * r, a, Math.round(90 + (j / n) * 165)); } x.restore(); };
  cell(0, 80, (px, py, a, v) => blade(px, py, a + (rnd() - 0.5) * 1.6, S * (0.075 + rnd() * 0.05), 0.62, v));
  cell(1, 22, (px, py, a, v) => { for (let q = 0; q < 10; q++) blade(px * 0.85 + Math.cos(q * 0.628 + a) * S * 0.06, py * 0.85 + Math.sin(q * 0.628 + a) * S * 0.06, q * 0.628 + a, S * 0.07, 0.27, v); });
  cell(2, 105, (px, py, a, v) => blade(px, py, a + (rnd() - 0.5) * 2.4, S * (0.045 + rnd() * 0.025), 0.95, v));
  cell(3, 13, (px, py, a, v) => { px *= 0.75; py *= 0.75; const X = Math.cos(a), Y = Math.sin(a); for (let q = -3; q <= 3; q++) for (const s of [-1, 1]) blade(px + X * q * S * 0.045 - Y * s * S * 0.05, py + Y * q * S * 0.045 + X * s * S * 0.05, a + s * 1.1, S * 0.052, 0.6, v); blade(px + X * S * 0.18, py + Y * S * 0.18, a, S * 0.055, 0.6, v); });
  cell(4, 58, (px, py, a, v) => blade(px * 0.9, py * 0.9, a + (rnd() - 0.5) * 1.2, S * (0.1 + rnd() * 0.04), 0.3, v));
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = 4; t.colorSpace = THREE.NoColorSpace; return (leafTex = t);
}

/** Набор одинаковых предметов: матрицы и оттенки обновляются только для видимых. */
export class Batch {
  readonly mesh: THREE.InstancedMesh; private tint: THREE.InstancedBufferAttribute; count = 0;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, depth: THREE.Material | null, readonly cap: number, shadow = true) {
    const g = geo.clone(); this.tint = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.tint.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aTint', this.tint); this.mesh = new THREE.InstancedMesh(g, mat, cap); this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.castShadow = shadow; this.mesh.receiveShadow = true; if (depth) this.mesh.customDepthMaterial = depth;
  }
  begin() { this.count = 0; }
  add(m: THREE.Matrix4, r = 1, g = 1, b = 1, a = 1) { if (this.count >= this.cap) return; m.toArray(this.mesh.instanceMatrix.array, this.count * 16); const t = this.tint.array as Float32Array, o = this.count++ * 4; t[o] = r; t[o + 1] = g; t[o + 2] = b; t[o + 3] = a; }
  end() { this.mesh.count = this.count; this.mesh.visible = this.count > 0; if (this.count) { this.mesh.instanceMatrix.clearUpdateRanges(); this.mesh.instanceMatrix.addUpdateRange(0, this.count * 16); this.mesh.instanceMatrix.needsUpdate = true; this.tint.clearUpdateRanges(); this.tint.addUpdateRange(0, this.count * 4); this.tint.needsUpdate = true; } }
}
