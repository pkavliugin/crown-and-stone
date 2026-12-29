import * as THREE from 'three';
import { Biome } from '../sim/maps';
import { hash2, vnoise } from '../sim/rng';
import type { World } from '../sim/world';
import { G, GLSL_BUMP, GLSL_FOW, GLSL_NOISE, liteDefine } from './materials';
import type { Streets } from './streets';
import type { WoodMix } from './trees';
import { detailTexture } from './textures';

type C3 = [number, number, number];
export interface BiomeLook { grassA: C3; grassB: C3; dry: C3; dirt: C3; sand: C3; rock: C3; forest: C3; blade: C3; bladeTip: C3; water: C3; deep: C3; sun: number; sunI: number; sky: number; ground: number; hemi: number; dir: C3; grade: C3; sat: number; trees: { mix: WoodMix; /** Оттенки кустов и ягод. */ tint: C3[] }; snow: number; grass: number; flowers: C3[]; cloud: number }
export const LOOK: Record<Biome, BiomeLook> = {
  summer: { grassA: [0.37, 0.5, 0.24], grassB: [0.51, 0.6, 0.31], dry: [0.62, 0.62, 0.34], dirt: [0.57, 0.46, 0.33], sand: [0.8, 0.72, 0.52], rock: [0.5, 0.5, 0.48], forest: [0.27, 0.38, 0.17], blade: [0.3, 0.46, 0.15], bladeTip: [0.6, 0.74, 0.3], water: [0.3, 0.6, 0.58], deep: [0.12, 0.38, 0.47], sun: 0xffe3b8, sunI: 4.2, sky: 0xb4d2f0, ground: 0x7c7c58, hemi: 2.1, dir: [0.55, 0.78, 0.36], grade: [1.03, 1, 0.96], sat: 1.02, trees: { mix: { oak: { k: 1, tint: [[0.3, 0.5, 0.17], [0.35, 0.55, 0.18]] }, birch: { k: 1, tint: [[0.55, 0.72, 0.27], [0.6, 0.74, 0.3]] }, ash: { k: 0.95, tint: [[0.4, 0.64, 0.24], [0.44, 0.66, 0.22]] }, pine: { k: 1, tint: [[0.27, 0.5, 0.32], [0.31, 0.53, 0.3]] }, eucalyptus: { k: 0.72, tint: [[0.46, 0.6, 0.45], [0.5, 0.62, 0.44]] } }, tint: [[0.38, 0.6, 0.2], [0.46, 0.66, 0.22], [0.3, 0.52, 0.2], [0.42, 0.58, 0.18]] }, snow: 0, grass: 1, flowers: [[1, 0.95, 0.75], [0.95, 0.55, 0.6], [0.75, 0.65, 1]], cloud: 0.2 },
  autumn: { grassA: [0.47, 0.46, 0.2], grassB: [0.62, 0.56, 0.26], dry: [0.72, 0.56, 0.28], dirt: [0.56, 0.44, 0.32], sand: [0.72, 0.62, 0.44], rock: [0.48, 0.46, 0.45], forest: [0.52, 0.38, 0.21], blade: [0.45, 0.42, 0.16], bladeTip: [0.8, 0.68, 0.32], water: [0.25, 0.47, 0.5], deep: [0.1, 0.28, 0.38], sun: 0xffd6a4, sunI: 4.7, sky: 0xb6c6e6, ground: 0x6b5638, hemi: 2.0, dir: [0.66, 0.62, 0.34], grade: [1.06, 0.99, 0.92], sat: 1.02, trees: { mix: { oak: { k: 1, tint: [[0.75, 0.36, 0.13], [0.68, 0.28, 0.12], [0.6, 0.46, 0.16]] }, birch: { k: 1.05, tint: [[0.95, 0.74, 0.2], [0.92, 0.66, 0.16]] }, ash: { k: 1, tint: [[0.86, 0.5, 0.13], [0.8, 0.3, 0.12]] }, pine: { k: 0.8, tint: [[0.28, 0.48, 0.29], [0.32, 0.5, 0.28]] } }, tint: [[0.86, 0.42, 0.12], [0.9, 0.6, 0.16], [0.75, 0.26, 0.12], [0.6, 0.54, 0.18], [0.84, 0.5, 0.14]] }, snow: 0, grass: 0.9, flowers: [[1, 0.8, 0.4], [0.9, 0.45, 0.25]], cloud: 0.24 },
  winter: { grassA: [0.84, 0.88, 0.94], grassB: [0.93, 0.95, 0.99], dry: [0.74, 0.77, 0.8], dirt: [0.56, 0.52, 0.5], sand: [0.7, 0.74, 0.8], rock: [0.45, 0.47, 0.53], forest: [0.72, 0.77, 0.83], blade: [0.62, 0.62, 0.5], bladeTip: [0.88, 0.86, 0.74], water: [0.52, 0.72, 0.82], deep: [0.2, 0.42, 0.56], sun: 0xffe6cc, sunI: 3.9, sky: 0xc4d6f6, ground: 0xa0aac0, hemi: 2.3, dir: [0.7, 0.55, 0.3], grade: [0.97, 1, 1.05], sat: 1.05, trees: { mix: { pine: { k: 1.15, tint: [[0.22, 0.46, 0.33], [0.24, 0.48, 0.35]] }, birch: { k: 1, tint: [[0.6, 0.62, 0.5], [0.66, 0.64, 0.5]] }, oak: { k: 0.55, tint: [[0.46, 0.36, 0.25], [0.42, 0.34, 0.24]] } }, tint: [[0.18, 0.4, 0.28], [0.22, 0.44, 0.32], [0.16, 0.35, 0.27]] }, snow: 0.85, grass: 0.28, flowers: [], cloud: 0.16 },
  desert: { grassA: [0.85, 0.68, 0.42], grassB: [0.91, 0.76, 0.5], dry: [0.8, 0.6, 0.35], dirt: [0.68, 0.5, 0.32], sand: [0.92, 0.8, 0.57], rock: [0.66, 0.46, 0.33], forest: [0.62, 0.56, 0.28], blade: [0.52, 0.54, 0.22], bladeTip: [0.82, 0.76, 0.42], water: [0.16, 0.62, 0.6], deep: [0.05, 0.38, 0.48], sun: 0xffe2ae, sunI: 4.3, sky: 0xaed4f2, ground: 0xa58050, hemi: 2.0, dir: [0.5, 0.85, 0.28], grade: [1.05, 1, 0.94], sat: 1.08, trees: { mix: { eucalyptus: { k: 1.3, tint: [[0.44, 0.58, 0.42], [0.5, 0.62, 0.4]] }, pine: { k: 0.8, tint: [[0.34, 0.5, 0.24], [0.38, 0.52, 0.24]] }, ash: { k: 0.45, tint: [[0.5, 0.6, 0.24]] } }, tint: [[0.42, 0.56, 0.2], [0.52, 0.6, 0.22], [0.36, 0.52, 0.22]] }, snow: 0, grass: 0.22, flowers: [], cloud: 0.12 },
};

/** Рельеф, вода и трава. */
export class Terrain {
  readonly group = new THREE.Group(); private hi: Float32Array; private H: number; readonly look: BiomeLook; private ground: Uint8Array; private groundTex: THREE.DataTexture; private gv = -1; private grassMeshes: THREE.Mesh[] = [];
  constructor(private w: World, grassK: number, private streets: Streets) {
    const n = w.n, look = (this.look = LOOK[w.map.info.biome]); this.H = n * 2 + 1; const H = this.H; this.hi = new Float32Array(H * H); const src = w.map.height, W = n + 1, seed = w.map.seed;
    const at = (x: number, z: number) => src[Math.max(0, Math.min(n, z)) * W + Math.max(0, Math.min(n, x))]; const cub = (a: number, b: number, c: number, d: number) => (-a + 9 * b + 9 * c - d) / 16;
    for (let j = 0; j < H; j++) for (let i = 0; i < H; i++) {
      const x = i >> 1, z = j >> 1; const row = (zz: number) => (i & 1 ? cub(at(x - 1, zz), at(x, zz), at(x + 1, zz), at(x + 2, zz)) : at(x, zz)); let h = j & 1 ? cub(row(z - 1), row(z), row(z + 1), row(z + 2)) : row(z);
      const c = Math.min(n - 1, z) * n + Math.min(n - 1, x); if (this.stony(c)) { h += (vnoise(i * 0.55, j * 0.55, seed) - 0.5) * 1.3; } this.hi[j * H + i] = h;
    }
    // край ровный между целыми точками, чтобы местность за картой (makeApron) примыкала без щелей
    for (let i = 1; i < H; i += 2) for (const [o, d] of [[i, 1], [(H - 1) * H + i, 1], [i * H, H], [i * H + H - 1, H]]) this.hi[o] = (this.hi[o - d] + this.hi[o + d]) / 2;
    const geo = new THREE.PlaneGeometry(n, n, H - 1, H - 1).rotateX(-Math.PI / 2).translate(n / 2, 0, n / 2); const p = geo.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) p.setY(i, this.hi[i]); geo.computeVertexNormals(); geo.deleteAttribute('uv');
    const half = new Uint16Array(H * H); for (let i = 0; i < half.length; i++) half[i] = THREE.DataUtils.toHalfFloat(this.hi[i]); const ht = new THREE.DataTexture(half, H, H, THREE.RedFormat, THREE.HalfFloatType); ht.minFilter = ht.magFilter = THREE.LinearFilter; ht.needsUpdate = true; G.uHeight.value = ht; G.uN.value = n; G.uSnow.value = look.snow; G.uCloud.value = look.cloud; G.uMoss.value = w.map.info.biome === 'desert' ? 0 : 1;
    this.ground = new Uint8Array(n * n * 4); this.groundTex = new THREE.DataTexture(this.ground, n, n); this.groundTex.minFilter = this.groundTex.magFilter = THREE.LinearFilter; G.uGround.value = this.groundTex;
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.95 }); const c = (k: C3) => ({ value: new THREE.Color().setRGB(...k, THREE.SRGBColorSpace) });
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { ...pick(), uDet: { value: detailTexture() }, cGA: c(look.grassA), cGB: c(look.grassB), cDry: c(look.dry), cDirt: c(look.dirt), cSand: c(look.sand), cRock: c(look.rock), cFor: c(look.forest) });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;').replace('#include <project_vertex>', '#include <project_vertex>\nvWP=transformed; vWN=normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${liteDefine()}varying vec3 vWP; varying vec3 vWN; uniform float uTime,uSnow; uniform sampler2D uGround; uniform vec3 cGA,cGB,cDry,cDirt,cSand,cRock,cFor; ${GLSL_NOISE} ${GLSL_FOW} ${GLSL_BUMP}\nuniform sampler2D uDet; float gH;`)
        .replace('#include <color_fragment>', /* glsl */ `
        vec2 q=vWP.xz; vec4 gd=texture2D(uGround,q/uN); vec3 wn=normalize(vWN); float ny=wn.y; vec2 qr=vec2(q.x*.8-q.y*.6,q.x*.6+q.y*.8);
        vec4 d1=texture2D(uDet,q*.25),d2=texture2D(uDet,qr*.071); float n1=texture2D(uDet,q*.019).a,n2=texture2D(uDet,qr*.13).a,n0=texture2D(uDet,qr*.0083+.37).a;
        // трава: крупные пятна тона и отдельные травинки
        vec3 col=mix(cGA,cGB,smoothstep(.25,.75,n1)); col=mix(col,cDry,smoothstep(.55,.85,n0)*.55); float bl=d1.r*.65+d2.r*.35; float gk=mix(1.,.45,uSnow); col*=mix(1.,.52+1.08*bl,gk)*(.88+.24*n2); float h=d1.r*.02*gk;
        col=mix(col,cFor*(.55+.9*d1.g),smoothstep(.25,.7,gd.g+(n2-.5)*.5)*.85);
        // утоптанная земля проступает между травинками
        float dirt=smoothstep(.32,.56,gd.r+(n2-.5)*.6+(.5-d1.r)*.3); col=mix(col,cDirt*(.5+.95*d1.g)*(.84+.32*n2),dirt); h=mix(h,d1.g*.04,dirt);
        // мостовая: ряды неровных камней с пылью в швах
        float pv=smoothstep(.3,.5,gd.a+(n2-.5)*.35); if(pv>.01){ vec2 cb=q/vec2(.25,.19); cb.x+=.5*mod(floor(cb.y),2.)+.35*h21(vec2(floor(cb.y),5.)); vec2 id=floor(cb),f=fract(cb)-.5; f+=(vec2(h21(id),h21(id+9.))-.5)*.22; float r=h21(id+3.); f=pow(abs(f)*2.,vec2(2.6)); float cw=max(fwidth(q.x),fwidth(q.y)),st=1.-smoothstep(.5-cw*2.,.86+cw*3.,f.x+f.y); float far=1.-smoothstep(.04,.13,cw);
          vec3 stone=mix(cRock,vec3(.42,.38,.32),.45)*(.78+.5*r)*(.8+.4*d2.b); stone*=mix(1.,.58+.48*st,far*.9+.1); stone=mix(stone,vec3(.8,.85,.92),uSnow*.45*smoothstep(.3,.8,n2+(1.-st)*.3)); col=mix(col,stone,pv); h=mix(h,st*.03*far,pv); }
        float beach=1.-smoothstep(.16,.42,vWP.y+(n2-.5)*.5); vec3 sand=cSand*(.86+.2*n2)*(.88+.24*d2.g); sand=mix(sand,sand*vec3(.5,.53,.56),1.-smoothstep(-.08,.16,vWP.y)); col=mix(col,sand,beach); h=mix(h,d1.g*.02,beach);
        // скала: текстура ложится на склон с трёх сторон, поэтому не тянется
        float rk=max(1.-smoothstep(.74,.86,ny+(n2-.5)*.2),smoothstep(.38,.62,gd.b+(n2-.5)*.45));
        if(rk>.01){ vec3 w=pow(abs(wn),vec3(3.)); w/=w.x+w.y+w.z; vec2 ux=vec2(vWP.z*.12,vWP.y*.17),uz=vec2(vWP.x*.12,vWP.y*.17); float r1=texture2D(uDet,ux).b*w.x+texture2D(uDet,uz).b*w.z+texture2D(uDet,q*.12).b*w.y;
#ifdef LITE
          float r2=.5;
#else
          float r2=texture2D(uDet,ux*3.1).b*w.x+texture2D(uDet,uz*3.1).b*w.z+texture2D(uDet,q*.5).b*w.y;
#endif
          float strata=texture2D(uDet,vec2(q.x*.006+q.y*.004,vWP.y*.09)).a; vec3 rock=cRock*(.2+.95*r1+.45*r2)*(.78+.44*strata); float top=smoothstep(.8,.94,ny+(r1-.5)*.12)*mix(smoothstep(.35,.7,n1*.5+n2*.5)*.75,.95,step(.1,uSnow)); rock=mix(rock,mix(mix(cGA,cFor,.35)*(.5+1.*d1.r),vec3(.88,.92,.98),step(.1,uSnow)),top);
          float a=smoothstep(.25,.75,rk+(r1-.5)*.4)*step(.05,vWP.y+.6); col=mix(col,rock,a); h=mix(h,(r1*.18+r2*.012)*(1.-top*.7),a); }
        diffuseColor.rgb=col; gH=h;`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=bumpNormal(-vViewPosition,normal,gH);')
        .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb+=diffuseColor.rgb*lampAt(vWP); gl_FragColor.rgb=applyFow(gl_FragColor.rgb,vWP);');
    };
    // на огромных картах видна лишь малая часть земли: режем её на куски с общими вершинами, лишние видеокарта не рисует
    const cut = 32, Q = H - 1; for (let cz = 0; cz < Q; cz += cut) for (let cx = 0; cx < Q; cx += cut) {
      const idx: number[] = []; let lo = 1e9, hi = -1e9; for (let j = cz; j < Math.min(Q, cz + cut); j++) for (let i = cx; i < Math.min(Q, cx + cut); i++) { const a = j * H + i, b = a + H; idx.push(a, b, a + 1, b, b + 1, a + 1); lo = Math.min(lo, this.hi[a]); hi = Math.max(hi, this.hi[a], this.hi[b + 1]); }
      const g = new THREE.BufferGeometry(); for (const k of ['position', 'normal']) g.setAttribute(k, geo.attributes[k]); g.setIndex(idx); const box = new THREE.Box3(new THREE.Vector3(cx / 2, lo - 1, cz / 2), new THREE.Vector3(Math.min(Q, cx + cut) / 2, hi + 1, Math.min(Q, cz + cut) / 2)); g.boundingBox = box; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); const m = new THREE.Mesh(g, mat); m.receiveShadow = m.castShadow = true; this.group.add(m);
    }
    this.makeApron(mat); this.makeWater(); if (look.grass * grassK > 0) this.makeGrass(look.grass * grassK); this.syncGround(true);
    const skirt = new THREE.Mesh(new THREE.PlaneGeometry(n * 6, n * 6).rotateX(-Math.PI / 2).translate(n / 2, -2.6, n / 2), new THREE.MeshBasicMaterial({ color: 0x05070b })); this.group.add(skirt);
  }
  /** Скала на суше. Край карты под водой непроходим, но камнем не выглядит. */
  private stony(c: number) { const { terrain, height } = this.w.map, n = this.w.n, x = c % n, z = (c / n) | 0; return terrain[c] === 2 && Math.max(height[z * (n + 1) + x], height[(z + 1) * (n + 1) + x + 1]) > -0.1; }
  /** За краем карты местность продолжается холмами и уходит в туман. Вода остаётся водой. */
  hOut(x: number, z: number) { const n = this.w.n, d = Math.hypot(Math.max(0, -x, x - n), Math.max(0, -z, z - n)), h = this.h(x, z); if (!d) return h; const land = Math.max(0, Math.min(1, h * 2 - 0.3)), k = Math.min(1, d / 9); return h * (1 - 0.35 * k * land) + land * k * (vnoise(x * 0.13, z * 0.13, 3) * 3.4 + vnoise(x * 0.4, z * 0.4, 4) * 0.7); }
  private makeApron(mat: THREE.Material) {
    const n = this.w.n, M = 26, N = n + 2 * M, g = new THREE.PlaneGeometry(N, N, N, N).rotateX(-Math.PI / 2).translate(n / 2, 0, n / 2), p = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) p.setY(i, this.hOut(p.getX(i), p.getZ(i)));
    g.computeVertexNormals(); g.deleteAttribute('uv'); const src = g.index!.array, idx: number[] = []; for (let t = 0; t < src.length; t += 3) { let x = 0, z = 0; for (let k = 0; k < 3; k++) { x += p.getX(src[t + k]) / 3; z += p.getZ(src[t + k]) / 3; } if (x < 0 || z < 0 || x > n || z > n) idx.push(src[t], src[t + 1], src[t + 2]); }
    g.setIndex(idx); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; this.group.add(m);
  }
  h(x: number, z: number) { const H = this.H, m = H - 1.001; x = Math.max(0, Math.min(m, x * 2)); z = Math.max(0, Math.min(m, z * 2)); const i = x | 0, j = z | 0, fx = x - i, fz = z - j, o = j * H + i, a = this.hi; return (a[o] * (1 - fx) + a[o + 1] * fx) * (1 - fz) + (a[o + H] * (1 - fx) + a[o + H + 1] * fx) * fz; }
  /** Перерисовать карту почвы: утоптанная земля у зданий, лесная подстилка у деревьев. */
  syncGround(force = false) {
    if (!force && this.gv === this.w.groundVersion) return; this.gv = this.w.groundVersion; const w = this.w, n = w.n, g = this.ground; for (let i = 0; i < n * n; i++) { g[i * 4] = g[i * 4 + 1] = g[i * 4 + 3] = 0; g[i * 4 + 2] = this.stony(i) ? 255 : 0; }
    const add = (cx: number, cz: number, r: number, ch: number, v: number) => { for (let j = Math.floor(cz - r); j <= cz + r; j++) for (let i = Math.floor(cx - r); i <= cx + r; i++) { if (i < 0 || j < 0 || i >= n || j >= n) continue; const d = Math.hypot(i + 0.5 - cx, j + 0.5 - cz); if (d > r) continue; const o = (j * n + i) * 4 + ch; g[o] = Math.min(255, Math.max(g[o], v * Math.min(1, ((r - d) / r) * 2.2))); } };
    this.streets.sync(); for (const [c, v] of this.streets.paving) { g[c * 4 + 3] = v; g[c * 4] = 235; } for (const b of w.buildings) if (b.type !== 'wall' && b.type !== 'gate' ? true : false) add(b.x, b.z, b.size * 0.5 + (b.type === 'farm' ? 0.9 : 1.7), 0, b.type === 'farm' ? 255 : 235); else add(b.x, b.z, 1.7, 0, 170);
    // тропинки от замка и ратуши к зданиям того же игрока
    const hubs = w.buildings.filter((b) => b.done && (b.type === 'castle' || b.type === 'townhall')); for (const b of w.buildings) { if (!b.done || b.type === 'wall' || b.type === 'gate' || b.type === 'farm' || b.type === 'castle' || b.type === 'bonfire' || this.streets.of(b)?.left) continue; /* к улице ведёт одна тропинка, к крайнему дому */ let hub = null, bd = 24; for (const c of hubs) { const d = Math.hypot(c.x - b.x, c.z - b.z); if (c !== b && c.owner === b.owner && d < bd) { bd = d; hub = c; } } if (!hub) continue;
      const bend = (b.v - 0.5) * 0.35 * bd, nx = -(b.z - hub.z) / bd, nz = (b.x - hub.x) / bd; for (let s = 0; s <= bd; s += 0.7) { const k = s / bd, o = Math.sin(k * Math.PI) * bend, x = hub.x + (b.x - hub.x) * k + nx * o, z = hub.z + (b.z - hub.z) * k + nz * o; if (!w.map.terrain[(z | 0) * n + (x | 0)]) add(x, z, 1.25, 0, 165); } }
    for (const q of w.nodes) if (q.type === 'tree') add(q.x, q.z, 1.9, 1, 190); else if (q.type === 'gold' || q.type === 'stone') add(q.x, q.z, 1.9, 0, 150); this.groundTex.needsUpdate = true;
  }
  private makeWater() {
    const n = this.w.n, l = this.look; const c = (k: C3) => ({ value: new THREE.Color().setRGB(...k, THREE.SRGBColorSpace) }); const ice = this.w.map.info.biome === 'winter' ? 1 : 0;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...pick(), uSun: G.uSun, cA: c(l.water), cB: c(l.deep), cSky: { value: new THREE.Color(l.sky) }, cSun: { value: new THREE.Color(l.sun) }, uIce: { value: ice } },
      vertexShader: 'varying vec3 vWP; void main(){ vWP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader: /* glsl */ `precision highp float; varying vec3 vWP; uniform sampler2D uHeight; uniform vec3 uSun,cA,cB,cSky,cSun; uniform float uIce,uTime; ${GLSL_NOISE} ${GLSL_FOW}
      float wv(vec2 p){ return vn(p*.9+uTime*vec2(.25,.17))*.5+vn(p*2.1-uTime*vec2(.21,.33))*.3+vn(p*4.7+uTime*vec2(.5,-.4))*.2; }
      void main(){ vec2 q=vWP.xz; float d=-texture2D(uHeight,q/uN).r; if(d<-.12) discard; float e=.08; float w0=wv(q); vec3 n=normalize(vec3((w0-wv(q+vec2(e,0.)))/e*.13,1.,(w0-wv(q+vec2(0.,e)))/e*.13));
        vec3 v=normalize(cameraPosition-vWP); float fr=.1+.9*pow(1.-max(dot(n,v),0.),5.); vec3 col=mix(cA,cB,smoothstep(.1,1.25,d)); col*=.86+.28*fbm(q*.16+uTime*.02); float caus=pow(1.-abs(vn(q*2.6+uTime*.35)-vn(q*2.6-uTime*.3+9.)),9.)*(1.-smoothstep(.2,.9,d)); col+=caus*.14;
        col*=1.7; vec3 h=normalize(v+uSun); float sp=pow(max(dot(n,h),0.),260.)*5.+pow(max(dot(n,h),0.),24.)*.3; col+=cSky*smoothstep(.5,.85,w0)*.05; col=mix(col,cSky*1.25,fr*.85); col+=cSun*sp*(1.-.8*uNight.x);
        float band=sin(d*17.-uTime*1.5+vn(q*1.4)*5.)*.5+.5; float lace=vn(q*5.+uTime*.3); float foam=smoothstep(.34,.0,d+vn(q*3.+uTime*.2)*.2-.05)*smoothstep(.35,.8,band*.6+lace*.5); foam=max(foam,smoothstep(.06,.0,d)*(.35+.6*lace)); col=mix(col,vec3(1.35),clamp(foam,0.,1.)*.75);
        float icy=uIce*smoothstep(.42,.62,fbm(q*.35)+.12); col=mix(col,vec3(.82,.92,1.02)*(.85+.3*vn(q*3.)),icy*.8); float a=mix(.62,.94,smoothstep(.05,.9,d)); a=max(a,max(foam*.85,icy*.9))*smoothstep(-.12,.03,d);
        gl_FragColor=vec4(applyFow(col*uAmb+(cA*.5+vec3(.25)*pow(max(dot(n,v),0.),6.))*lampAt(vWP)*.8,vWP),a); }` });
    const g = new THREE.PlaneGeometry(n + 52, n + 52).rotateX(-Math.PI / 2).translate(n / 2, 0, n / 2); const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 1; this.group.add(mesh);
  }
  private makeGrass(k: number) {
    const n = this.w.n, l = this.look, CH = 16, pos: number[] = [], idx: number[] = []; const blades = 6;
    for (let b = 0; b < blades; b++) { const a = (b / blades) * 6.28 + b, r = 0.05 + 0.13 * hash2(b, 1), x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.17 + 0.15 * hash2(b, 2), wd = 0.028, dx = Math.cos(a + 1.3) * wd, dz = Math.sin(a + 1.3) * wd, lean = 0.09, o = pos.length / 4;
      pos.push(x - dx, 0, z - dz, 0, x + dx, 0, z + dz, 0, x - dx * 0.7 + Math.cos(a) * lean * 0.4, h * 0.6, z - dz * 0.7 + Math.sin(a) * lean * 0.4, 0.6, x + dx * 0.7 + Math.cos(a) * lean * 0.4, h * 0.6, z + dz * 0.7 + Math.sin(a) * lean * 0.4, 0.6, x + Math.cos(a) * lean, h, z + Math.sin(a) * lean, 1); idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4); }
    const c = (q: C3) => ({ value: new THREE.Color().setRGB(...q, THREE.SRGBColorSpace) }); const fl = l.flowers.length ? l.flowers : [l.bladeTip];
    const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...pick(), uDet: { value: detailTexture() }, cA: c(l.blade), cB: c(l.bladeTip), cGA: c(l.grassA), cGB: c(l.grassB), cSun: { value: new THREE.Color(l.sun).multiplyScalar(l.sunI * 0.3) }, cSky: { value: new THREE.Color(l.sky).multiplyScalar(l.hemi * 0.34) }, cF: { value: [0, 1, 2].map((i) => new THREE.Color().setRGB(...fl[i % fl.length], THREE.SRGBColorSpace)) }, uFl: { value: l.flowers.length ? 1 : 0 } },
      vertexShader: /* glsl */ `attribute vec4 p4; attribute vec4 inst; varying vec3 vWP; varying float vT; varying vec3 vR; uniform sampler2D uHeight,uGround,uDet; uniform float uTime,uN; ${GLSL_NOISE}
      void main(){ vec2 g=inst.xy; vec4 gd=texture2D(uGround,g/uN); float s=inst.z*(1.-smoothstep(.22,.45,max(gd.r,gd.b)))*(1.-gd.g*.35); float c=cos(inst.w*6.28),n=sin(inst.w*6.28); vec3 p=p4.xyz*s; p.xz=mat2(c,n,-n,c)*p.xz; float t=p4.w; float w=vn(g*.16+uTime*vec2(.75,.5))-.4+.25*sin(uTime*2.6+g.x*2.+g.y); p.xz+=vec2(.8,.5)*w*t*t*.2*s; vec2 q=g+p.xz; vWP=vec3(q.x,texture2D(uHeight,q/uN).r+p.y-.01,q.y); vT=t; vR=vec3(inst.w,texture2D(uDet,g*.019).a,1.-.5*gd.g); gl_Position=projectionMatrix*viewMatrix*vec4(vWP,1.); if(s<.05) gl_Position=vec4(2.,2.,2.,1.); }`,
      fragmentShader: /* glsl */ `precision highp float; varying vec3 vWP; varying float vT; varying vec3 vR; uniform vec3 cA,cB,cGA,cGB,cSun,cSky; uniform vec3 cF[3]; uniform float uFl,uTime; ${GLSL_NOISE} ${GLSL_FOW}
      void main(){ vec3 gc=mix(cGA,cGB,smoothstep(.25,.75,vR.y)); vec3 c=mix(gc*.62,mix(gc*1.25,cB,.3+.35*fract(vR.x*13.)),vT)*vR.z; if(uFl>.5&&vT>.75&&fract(vR.x*37.)>.9){ float k=fract(vR.x*91.)*3.; c=k<1.?cF[0]:k<2.?cF[1]:cF[2]; c*=1.2; } gl_FragColor=vec4(applyFow(c*((cSun+cSky)*uAmb+lampAt(vWP)*.55),vWP),1.); }` });
    const base = new THREE.Float32BufferAttribute(pos, 4);
    for (let cz = 0; cz < n; cz += CH) for (let cx = 0; cx < n; cx += CH) {
      const inst: number[] = []; const cnt = Math.round(CH * CH * 5.2 * k); for (let i = 0; i < cnt; i++) { const x = cx + hash2(i, cx + cz * 7, 1) * CH, z = cz + hash2(i, cx * 3 + cz, 2) * CH; const h = this.h(x, z); if (h < 0.32 || x > n - 1 || z > n - 1) continue; const c = (z | 0) * n + (x | 0); if (this.w.map.terrain[c]) continue; const d = vnoise(x * 0.28, z * 0.28, 5); if (hash2(i, cz, 8) > d * 2.1 - 0.4) continue; inst.push(x, z, 0.75 + d * 0.9 * (0.6 + hash2(i, 4) * 0.7), hash2(i, cx, 9)); }
      if (!inst.length) continue; const g = new THREE.InstancedBufferGeometry(); g.setAttribute('p4', base); g.setAttribute('position', base); g.setIndex(idx); g.setAttribute('inst', new THREE.InstancedBufferAttribute(new Float32Array(inst), 4)); g.instanceCount = inst.length / 4; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx + CH / 2, 1, cz + CH / 2), CH * 0.85); const m = new THREE.Mesh(g, mat); this.grassMeshes.push(m); this.group.add(m);
    }
  }
}
function pick() { return { uTime: G.uTime, uFow: G.uFow, uN: G.uN, uFowOn: G.uFowOn, uCloud: G.uCloud, uLit: G.uLit, uNight: G.uNight, uAmb: G.uAmb, uHeight: G.uHeight, uGround: G.uGround, uSnow: G.uSnow }; }
