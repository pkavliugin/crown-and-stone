import * as THREE from 'three';
import { Biome } from '../sim/maps';
import { hash2, vnoise } from '../sim/rng';
import type { World } from '../sim/world';
import { G, GLSL_FOW, GLSL_NOISE } from './materials';

type C3 = [number, number, number];
export interface BiomeLook { grassA: C3; grassB: C3; dry: C3; dirt: C3; sand: C3; rock: C3; forest: C3; blade: C3; bladeTip: C3; water: C3; deep: C3; sun: number; sunI: number; sky: number; ground: number; hemi: number; dir: C3; grade: C3; sat: number; trees: { m: string[]; tint: C3[]; s: number }; snow: number; grass: number; flowers: C3[]; cloud: number }
export const LOOK: Record<Biome, BiomeLook> = {
  summer: { grassA: [0.37, 0.5, 0.24], grassB: [0.51, 0.6, 0.31], dry: [0.62, 0.62, 0.34], dirt: [0.52, 0.41, 0.28], sand: [0.8, 0.72, 0.52], rock: [0.5, 0.5, 0.48], forest: [0.27, 0.38, 0.17], blade: [0.3, 0.46, 0.15], bladeTip: [0.6, 0.74, 0.3], water: [0.22, 0.56, 0.6], deep: [0.09, 0.32, 0.45], sun: 0xffe3b8, sunI: 4.2, sky: 0xb4d2f0, ground: 0x7c7c58, hemi: 2.1, dir: [0.55, 0.78, 0.36], grade: [1.03, 1, 0.96], sat: 1.02, trees: { m: ['tree1a', 'tree1b', 'tree1c', 'tree7a', 'tree7b', 'tree5a', 'tree5b'], tint: [[0.38, 0.6, 0.2], [0.46, 0.66, 0.22], [0.3, 0.52, 0.2], [0.42, 0.58, 0.18]], s: 0.55 }, snow: 0, grass: 1, flowers: [[1, 0.95, 0.75], [0.95, 0.55, 0.6], [0.75, 0.65, 1]], cloud: 0.2 },
  autumn: { grassA: [0.47, 0.46, 0.2], grassB: [0.62, 0.56, 0.26], dry: [0.72, 0.56, 0.28], dirt: [0.47, 0.35, 0.24], sand: [0.72, 0.62, 0.44], rock: [0.48, 0.46, 0.45], forest: [0.45, 0.3, 0.15], blade: [0.45, 0.42, 0.16], bladeTip: [0.8, 0.68, 0.32], water: [0.25, 0.47, 0.5], deep: [0.1, 0.28, 0.38], sun: 0xffd19a, sunI: 4.1, sky: 0xb6c6e6, ground: 0x6b5638, hemi: 2.0, dir: [0.66, 0.62, 0.34], grade: [1.06, 0.99, 0.92], sat: 1.02, trees: { m: ['tree1a', 'tree1b', 'tree1c', 'tree7a', 'tree7b', 'tree4a', 'tree5b'], tint: [[0.86, 0.42, 0.12], [0.9, 0.6, 0.16], [0.75, 0.26, 0.12], [0.6, 0.54, 0.18], [0.84, 0.5, 0.14]], s: 0.55 }, snow: 0, grass: 0.9, flowers: [[1, 0.8, 0.4], [0.9, 0.45, 0.25]], cloud: 0.24 },
  winter: { grassA: [0.84, 0.88, 0.94], grassB: [0.93, 0.95, 0.99], dry: [0.74, 0.77, 0.8], dirt: [0.56, 0.52, 0.5], sand: [0.7, 0.74, 0.8], rock: [0.45, 0.47, 0.53], forest: [0.72, 0.77, 0.83], blade: [0.62, 0.62, 0.5], bladeTip: [0.88, 0.86, 0.74], water: [0.52, 0.72, 0.82], deep: [0.2, 0.42, 0.56], sun: 0xffe6cc, sunI: 3.9, sky: 0xc4d6f6, ground: 0xa0aac0, hemi: 2.3, dir: [0.7, 0.55, 0.3], grade: [0.97, 1, 1.05], sat: 1.05, trees: { m: ['tree5a', 'tree5b', 'tree5c', 'tree5e', 'tree4a'], tint: [[0.18, 0.4, 0.28], [0.22, 0.44, 0.32], [0.16, 0.35, 0.27]], s: 0.6 }, snow: 0.85, grass: 0.28, flowers: [], cloud: 0.16 },
  desert: { grassA: [0.85, 0.68, 0.42], grassB: [0.91, 0.76, 0.5], dry: [0.8, 0.6, 0.35], dirt: [0.68, 0.5, 0.32], sand: [0.92, 0.8, 0.57], rock: [0.66, 0.46, 0.33], forest: [0.62, 0.56, 0.28], blade: [0.52, 0.54, 0.22], bladeTip: [0.82, 0.76, 0.42], water: [0.16, 0.62, 0.6], deep: [0.05, 0.38, 0.48], sun: 0xffe2ae, sunI: 4.3, sky: 0xaed4f2, ground: 0xa58050, hemi: 2.0, dir: [0.5, 0.85, 0.28], grade: [1.05, 1, 0.94], sat: 1.08, trees: { m: ['tree3a', 'tree3c', 'tree3a', 'tree7b'], tint: [[0.42, 0.56, 0.2], [0.52, 0.6, 0.22], [0.36, 0.52, 0.22]], s: 0.58 }, snow: 0, grass: 0.22, flowers: [], cloud: 0.12 },
};

/** Рельеф, вода и трава. */
export class Terrain {
  readonly group = new THREE.Group(); readonly mesh: THREE.Mesh; private hi: Float32Array; private H: number; readonly look: BiomeLook; private ground: Uint8Array; private groundTex: THREE.DataTexture; private gv = -1; private grassMeshes: THREE.Mesh[] = [];
  constructor(private w: World, grassK: number) {
    const n = w.n, look = (this.look = LOOK[w.map.info.biome]); this.H = n * 2 + 1; const H = this.H; this.hi = new Float32Array(H * H); const src = w.map.height, W = n + 1, seed = w.map.seed;
    const at = (x: number, z: number) => src[Math.max(0, Math.min(n, z)) * W + Math.max(0, Math.min(n, x))]; const cub = (a: number, b: number, c: number, d: number) => (-a + 9 * b + 9 * c - d) / 16;
    for (let j = 0; j < H; j++) for (let i = 0; i < H; i++) {
      const x = i >> 1, z = j >> 1; const row = (zz: number) => (i & 1 ? cub(at(x - 1, zz), at(x, zz), at(x + 1, zz), at(x + 2, zz)) : at(x, zz)); let h = j & 1 ? cub(row(z - 1), row(z), row(z + 1), row(z + 2)) : row(z);
      const c = Math.min(n - 1, z) * n + Math.min(n - 1, x); if (w.map.terrain[c] === 2) { h += (vnoise(i * 0.55, j * 0.55, seed) - 0.5) * 1.3; } this.hi[j * H + i] = h;
    }
    const geo = new THREE.PlaneGeometry(n, n, H - 1, H - 1).rotateX(-Math.PI / 2).translate(n / 2, 0, n / 2); const p = geo.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) p.setY(i, this.hi[i]); geo.computeVertexNormals(); geo.deleteAttribute('uv');
    const half = new Uint16Array(H * H); for (let i = 0; i < half.length; i++) half[i] = THREE.DataUtils.toHalfFloat(this.hi[i]); const ht = new THREE.DataTexture(half, H, H, THREE.RedFormat, THREE.HalfFloatType); ht.minFilter = ht.magFilter = THREE.LinearFilter; ht.needsUpdate = true; G.uHeight.value = ht; G.uN.value = n; G.uSnow.value = look.snow; G.uCloud.value = look.cloud;
    this.ground = new Uint8Array(n * n * 4); this.groundTex = new THREE.DataTexture(this.ground, n, n); this.groundTex.minFilter = this.groundTex.magFilter = THREE.LinearFilter; G.uGround.value = this.groundTex;
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.95 }); const c = (k: C3) => ({ value: new THREE.Color().setRGB(...k, THREE.SRGBColorSpace) });
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { ...pick(), cGA: c(look.grassA), cGB: c(look.grassB), cDry: c(look.dry), cDirt: c(look.dirt), cSand: c(look.sand), cRock: c(look.rock), cFor: c(look.forest) });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;').replace('#include <project_vertex>', '#include <project_vertex>\nvWP=transformed; vWN=normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP; varying vec3 vWN; uniform float uTime,uSnow; uniform sampler2D uGround; uniform vec3 cGA,cGB,cDry,cDirt,cSand,cRock,cFor; ${GLSL_NOISE} ${GLSL_FOW}\nfloat gBump;`)
        .replace('#include <color_fragment>', /* glsl */ `
        vec2 q=vWP.xz; vec4 gd=texture2D(uGround,q/uN); float n1=fbm(q*.22),n2=fbm(q*1.3+7.),n3=vn(q*6.); float ny=normalize(vWN).y;
        vec3 col=mix(cGA,cGB,smoothstep(.3,.65,n1)); col=mix(col,cDry,smoothstep(.55,.75,fbm(q*.11+31.))*.6); col*=.84+.32*n2; col*=.93+.14*n3;
        col=mix(col,cFor*(.75+.5*n2),smoothstep(.25,.7,gd.g+(n2-.5)*.5)*.85);
        float dirt=smoothstep(.3,.62,gd.r+(n2-.5)*.55); col=mix(col,cDirt*(.72+.5*n2+.12*n3),dirt);
        float pebble=smoothstep(.72,.8,vn(q*9.))*dirt; col=mix(col,cRock*1.15,pebble*.5);
        float beach=1.-smoothstep(.12,.5,vWP.y+(n2-.5)*.5); vec3 sand=cSand*(.82+.3*n2); sand=mix(sand,sand*.55,1.-smoothstep(-.1,.12,vWP.y)); col=mix(col,sand,beach);
        float steep=1.-smoothstep(.74,.9,ny+(n2-.5)*.18); float rk=max(steep,smoothstep(.35,.7,gd.b+(n2-.5)*.4)); float strata=.8+.35*vn(vec2(vWP.y*3.2+n1*2.,n1*3.)); vec3 rock=cRock*strata*(.7+.6*n2); 
        rock=mix(rock,mix(cGA,vec3(.88,.92,.98),step(.1,uSnow))*(.8+.4*n2),smoothstep(.8,.93,ny)*mix(.45,.9,uSnow)); col=mix(col,rock,rk*step(.05,vWP.y+.6)); gBump=rk;
        diffuseColor.rgb=col;`)
        .replace('#include <normal_fragment_maps>', /* glsl */ `{ vec2 q2=vWP.xz; float e=.06; float k=mix(.07,.22,gBump); float a0=fbm(q2*2.6+vWP.y),ax=fbm((q2+vec2(e,0.))*2.6+vWP.y),az=fbm((q2+vec2(0.,e))*2.6+vWP.y); vec3 wn=normalize(vWN+vec3(-(ax-a0)/e*k,0.,-(az-a0)/e*k)); normal=normalize((viewMatrix*vec4(wn,0.)).xyz); }`)
        .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb=applyFow(gl_FragColor.rgb,vWP);');
    };
    this.mesh = new THREE.Mesh(geo, mat); this.mesh.receiveShadow = true; this.mesh.castShadow = true; this.group.add(this.mesh); this.makeWater(); if (look.grass * grassK > 0) this.makeGrass(look.grass * grassK); this.syncGround(true);
    const skirt = new THREE.Mesh(new THREE.PlaneGeometry(n * 6, n * 6).rotateX(-Math.PI / 2).translate(n / 2, -2.6, n / 2), new THREE.MeshBasicMaterial({ color: 0x05070b })); this.group.add(skirt);
  }
  h(x: number, z: number) { const H = this.H, m = H - 1.001; x = Math.max(0, Math.min(m, x * 2)); z = Math.max(0, Math.min(m, z * 2)); const i = x | 0, j = z | 0, fx = x - i, fz = z - j, o = j * H + i, a = this.hi; return (a[o] * (1 - fx) + a[o + 1] * fx) * (1 - fz) + (a[o + H] * (1 - fx) + a[o + H + 1] * fx) * fz; }
  /** Перерисовать карту почвы: утоптанная земля у зданий, лесная подстилка у деревьев. */
  syncGround(force = false) {
    if (!force && this.gv === this.w.groundVersion) return; this.gv = this.w.groundVersion; const w = this.w, n = w.n, g = this.ground; for (let i = 0; i < n * n; i++) { g[i * 4] = g[i * 4 + 1] = 0; g[i * 4 + 2] = w.map.terrain[i] === 2 ? 255 : 0; }
    const add = (cx: number, cz: number, r: number, ch: number, v: number) => { for (let j = Math.floor(cz - r); j <= cz + r; j++) for (let i = Math.floor(cx - r); i <= cx + r; i++) { if (i < 0 || j < 0 || i >= n || j >= n) continue; const d = Math.hypot(i + 0.5 - cx, j + 0.5 - cz); if (d > r) continue; const o = (j * n + i) * 4 + ch; g[o] = Math.min(255, Math.max(g[o], v * Math.min(1, ((r - d) / r) * 2.2))); } };
    for (const b of w.buildings) if (b.type !== 'wall' && b.type !== 'gate' ? true : false) add(b.x, b.z, b.size * 0.5 + (b.type === 'farm' ? 0.9 : 1.7), 0, b.type === 'farm' ? 255 : 235); else add(b.x, b.z, 1.7, 0, 170);
    for (const q of w.nodes) if (q.type === 'tree') add(q.x, q.z, 1.9, 1, 190); else if (q.type === 'gold' || q.type === 'stone') add(q.x, q.z, 1.9, 0, 150); this.groundTex.needsUpdate = true;
  }
  private makeWater() {
    const n = this.w.n, l = this.look; const c = (k: C3) => ({ value: new THREE.Color().setRGB(...k, THREE.SRGBColorSpace) }); const ice = this.w.map.info.biome === 'winter' ? 1 : 0;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...pick(), uSun: G.uSun, cA: c(l.water), cB: c(l.deep), cSky: { value: new THREE.Color(l.sky) }, cSun: { value: new THREE.Color(l.sun) }, uIce: { value: ice } },
      vertexShader: 'varying vec3 vWP; void main(){ vWP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader: /* glsl */ `precision highp float; varying vec3 vWP; uniform sampler2D uHeight; uniform vec3 uSun,cA,cB,cSky,cSun; uniform float uIce,uTime; ${GLSL_NOISE} ${GLSL_FOW}
      float wv(vec2 p){ return vn(p*.9+uTime*vec2(.25,.17))*.5+vn(p*2.1-uTime*vec2(.21,.33))*.3+vn(p*4.7+uTime*vec2(.5,-.4))*.2; }
      void main(){ vec2 q=vWP.xz; float d=-texture2D(uHeight,q/uN).r; if(d<-.12) discard; float e=.08; float w0=wv(q); vec3 n=normalize(vec3((w0-wv(q+vec2(e,0.)))/e*.13,1.,(w0-wv(q+vec2(0.,e)))/e*.13));
        vec3 v=normalize(cameraPosition-vWP); float fr=.1+.9*pow(1.-max(dot(n,v),0.),5.); vec3 col=mix(cA,cB,smoothstep(.15,1.35,d)); float caus=pow(1.-abs(vn(q*2.6+uTime*.35)-vn(q*2.6-uTime*.3+9.)),9.)*(1.-smoothstep(.2,.9,d)); col+=caus*.14;
        col*=1.7; vec3 h=normalize(v+uSun); float sp=pow(max(dot(n,h),0.),260.)*5.+pow(max(dot(n,h),0.),40.)*.25; col=mix(col,cSky*1.25,fr*.85); col+=cSun*sp;
        float band=sin(d*17.-uTime*1.5+vn(q*1.4)*5.)*.5+.5; float foam=smoothstep(.36,.0,d+vn(q*3.+uTime*.2)*.16-.06)*(.45+.55*band); foam=max(foam,smoothstep(.07,.0,d)); col=mix(col,vec3(1.35),clamp(foam,0.,1.)*.75);
        float icy=uIce*smoothstep(.42,.62,fbm(q*.35)+.12); col=mix(col,vec3(.82,.92,1.02)*(.85+.3*vn(q*3.)),icy*.8); float a=mix(.62,.94,smoothstep(.05,.9,d)); a=max(a,max(foam*.85,icy*.9))*smoothstep(-.12,.03,d);
        gl_FragColor=vec4(applyFow(col,vWP),a); }` });
    const g = new THREE.PlaneGeometry(n, n).rotateX(-Math.PI / 2).translate(n / 2, 0, n / 2); const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 1; this.group.add(mesh);
  }
  private makeGrass(k: number) {
    const n = this.w.n, l = this.look, CH = 16, pos: number[] = [], idx: number[] = []; const blades = 6;
    for (let b = 0; b < blades; b++) { const a = (b / blades) * 6.28 + b, r = 0.05 + 0.13 * hash2(b, 1), x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.17 + 0.15 * hash2(b, 2), wd = 0.028, dx = Math.cos(a + 1.3) * wd, dz = Math.sin(a + 1.3) * wd, lean = 0.09, o = pos.length / 4;
      pos.push(x - dx, 0, z - dz, 0, x + dx, 0, z + dz, 0, x - dx * 0.7 + Math.cos(a) * lean * 0.4, h * 0.6, z - dz * 0.7 + Math.sin(a) * lean * 0.4, 0.6, x + dx * 0.7 + Math.cos(a) * lean * 0.4, h * 0.6, z + dz * 0.7 + Math.sin(a) * lean * 0.4, 0.6, x + Math.cos(a) * lean, h, z + Math.sin(a) * lean, 1); idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4); }
    const c = (q: C3) => ({ value: new THREE.Color().setRGB(...q, THREE.SRGBColorSpace) }); const fl = l.flowers.length ? l.flowers : [l.bladeTip];
    const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...pick(), cA: c(l.blade), cB: c(l.bladeTip), cSun: { value: new THREE.Color(l.sun).multiplyScalar(l.sunI * 0.3) }, cSky: { value: new THREE.Color(l.sky).multiplyScalar(l.hemi * 0.34) }, cF: { value: [0, 1, 2].map((i) => new THREE.Color().setRGB(...fl[i % fl.length], THREE.SRGBColorSpace)) }, uFl: { value: l.flowers.length ? 1 : 0 } },
      vertexShader: /* glsl */ `attribute vec4 p4; attribute vec4 inst; varying vec3 vWP; varying float vT; varying vec2 vR; uniform sampler2D uHeight,uGround; uniform float uTime,uN; ${GLSL_NOISE}
      void main(){ vec2 g=inst.xy; vec4 gd=texture2D(uGround,g/uN); float s=inst.z*(1.-smoothstep(.22,.45,max(gd.r,gd.b)))*(1.-gd.g*.35); float c=cos(inst.w*6.28),n=sin(inst.w*6.28); vec3 p=p4.xyz*s; p.xz=mat2(c,n,-n,c)*p.xz; float t=p4.w; float w=vn(g*.16+uTime*vec2(.75,.5))-.4+.25*sin(uTime*2.6+g.x*2.+g.y); p.xz+=vec2(.8,.5)*w*t*t*.2*s; vec2 q=g+p.xz; vWP=vec3(q.x,texture2D(uHeight,q/uN).r+p.y-.01,q.y); vT=t; vR=vec2(inst.w,vn(g*.22)); gl_Position=projectionMatrix*viewMatrix*vec4(vWP,1.); if(s<.05) gl_Position=vec4(2.,2.,2.,1.); }`,
      fragmentShader: /* glsl */ `precision highp float; varying vec3 vWP; varying float vT; varying vec2 vR; uniform vec3 cA,cB,cSun,cSky; uniform vec3 cF[3]; uniform float uFl,uTime; ${GLSL_NOISE} ${GLSL_FOW}
      void main(){ vec3 c=mix(cA*.75,cB,vT*(.55+.6*vR.y)); if(uFl>.5&&vT>.75&&fract(vR.x*37.)>.9){ float k=fract(vR.x*91.)*3.; c=k<1.?cF[0]:k<2.?cF[1]:cF[2]; c*=1.2; } gl_FragColor=vec4(applyFow(c*(cSun+cSky),vWP),1.); }` });
    const base = new THREE.Float32BufferAttribute(pos, 4);
    for (let cz = 0; cz < n; cz += CH) for (let cx = 0; cx < n; cx += CH) {
      const inst: number[] = []; const cnt = Math.round(CH * CH * 3.4 * k); for (let i = 0; i < cnt; i++) { const x = cx + hash2(i, cx + cz * 7, 1) * CH, z = cz + hash2(i, cx * 3 + cz, 2) * CH; const h = this.h(x, z); if (h < 0.32 || x > n - 1 || z > n - 1) continue; const c = (z | 0) * n + (x | 0); if (this.w.map.terrain[c]) continue; const d = vnoise(x * 0.28, z * 0.28, 5); if (hash2(i, cz, 8) > d * 1.7 - 0.15) continue; inst.push(x, z, 0.75 + d * 0.9 * (0.6 + hash2(i, 4) * 0.7), hash2(i, cx, 9)); }
      if (!inst.length) continue; const g = new THREE.InstancedBufferGeometry(); g.setAttribute('p4', base); g.setAttribute('position', base); g.setIndex(idx); g.setAttribute('inst', new THREE.InstancedBufferAttribute(new Float32Array(inst), 4)); g.instanceCount = inst.length / 4; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx + CH / 2, 1, cz + CH / 2), CH * 0.85); const m = new THREE.Mesh(g, mat); this.grassMeshes.push(m); this.group.add(m);
    }
  }
}
function pick() { return { uTime: G.uTime, uFow: G.uFow, uN: G.uN, uFowOn: G.uFowOn, uCloud: G.uCloud, uHeight: G.uHeight, uGround: G.uGround, uSnow: G.uSnow }; }
