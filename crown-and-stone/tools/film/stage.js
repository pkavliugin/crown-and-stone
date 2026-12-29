// Съёмочная площадка для ролика на главной странице: город, река, горы и две армии. Открывается из film.cjs.
import * as THREE from 'three';
import { Assets } from '/src/render/assets';
import { View } from '/src/render/view';
import { G, GLSL_NOISE } from '/src/render/materials';
import { World, DT } from '/src/sim/world';
import { fbm } from '/src/sim/rng';

const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, k) => a + (b - a) * k;
let seed = 77; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
/** Стены: прямоугольник, замок на холме внутри. */
const X0 = 56, X1 = 104, Z0 = 44, Z1 = 84, CX = 80, CZ = 57, SUN = new THREE.Vector3(-0.8, 0.36, -0.42).normalize();
const riverX = (z) => 38 + Math.sin(z * 0.045 + 0.6) * 9 - sm(90, 150, z) * 14;

/** Берега морских видов: сколько суши в точке, от 0 до 1. */
const LANDS = {
  coast: (x, z) => sm(-3, 3, Math.min(91 - z, x - 45 + sm(60, 20, z) * 22) + (fbm(x * 0.06, z * 0.06, 3, 70) - 0.5) * 15),
  isles: (x, z) => { const q = (fbm(x * 0.07, z * 0.07, 3, 70) - 0.5) * 13, at = (a, b, r) => r - Math.hypot(x - a, z - b) + q; /* у края карты только вода: иначе берег тянется полосой до горизонта */ return sm(0, 5, Math.min(x, z, 160 - x, 160 - z)) * sm(-3, 3, Math.max(9 - Math.hypot(Math.max(0, 57 - x, x - 103), Math.max(0, 45 - z, z - 83)) + q * 0.8, at(24, 58, 11), at(33, 16, 13), at(140, 48, 15), at(122, 104, 8), at(98, 12, 11), at(8, 96, 9))); },
};
function terrain(w, sea) {
  const n = w.n, m = w.map, H = m.height, at = (x, z) => z * (n + 1) + x, rock = new Float32Array(H.length);
  for (let z = 0; z <= n; z++) for (let x = 0; x <= n; x++) {
    let h = 0.55 + fbm(x * 0.045, z * 0.045, 4, 5) * 1.5; const dx = Math.max(0, X0 - 3 - x, x - X1 - 3), dz = Math.max(0, Z0 - 3 - z, z - Z1 - 3), town = 1 - sm(0, 9, Math.hypot(dx, dz));
    h = mix(h, 2.3 + 4.6 * (1 - sm(5, 15, Math.hypot(x - CX, (z - CZ) * 1.15))), town);
    const field = (1 - sm(26, 40, Math.abs(x - 82))) * sm(86, 94, z) * (1 - sm(128, 140, z)); h = mix(h, 1 + fbm(x * 0.09, z * 0.09, 2, 9) * 0.5, field);
    const r = sea ? 0 : 1 - sm(3.6, 8.5, Math.abs(x - riverX(z)) + (fbm(x * 0.08, z * 0.08, 2, 3) - 0.5) * 3); h = mix(h, -1.6, r);
    if (town.hills) { const e = 1 - sm(6, 40, Math.min(x + 6, z, n - x)); H[at(x, z)] = h + (1 - r) * e * (3 + 9 * fbm(x * 0.05, z * 0.05, 3, 22)); continue; } const edge = Math.min(x + 4, z, n - x, n - z + 14), k = (1 - sm(5, 22, edge + (fbm(x * 0.06, z * 0.06, 3, 21) - 0.5) * 22)) * (1 - r); rock[at(x, z)] = k; H[at(x, z)] = h + k * (3 + 7 * fbm(x * 0.1, z * 0.1, 3, 22)); if (sea) { const l = LANDS[sea](x, z); rock[at(x, z)] *= l; H[at(x, z)] = mix(-2, H[at(x, z)], l); if (sea === 'isles') { const g = Math.hypot(Math.max(0, 54 - x, x - 107), Math.max(0, 42 - z, z - 87)); if (g > 3) { const p = fbm(x * 0.12, z * 0.12, 3, 90); H[at(x, z)] = mix(H[at(x, z)], l > 0.5 ? 0.9 + p * 4.5 : -2, sm(3, 7, g) * (l > 0.5 ? sm(0.5, 1, l) : 1)); rock[at(x, z)] = l * sm(0.5, 0.62, p); } else rock[at(x, z)] = 0; } }
  }
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) { const h = (H[at(x, z)] + H[at(x + 1, z + 1)]) / 2; m.terrain[z * n + x] = rock[at(x, z)] > 0.34 ? 2 : h < -0.22 ? 1 : 0; }
}

function town(w, own) {
  const add = (t, x, z, o = own, lvl = 3) => { const b = w.addBuilding(t, o, x, z, true); while (b.lvl < lvl && w.raise) { const l = b.lvl; w.raise(b, l + 1); if (b.lvl === l) break; } return b; };
  add('castle', CX - 2, CZ - 2);
  for (let x = X0; x < X1; x += 2) { if ((x - X0) % 12) add('wall', x, Z0); else add('tower', x, Z0); if (x === 78 || x === 82) add('tower', x, Z1); else if (x === 80) add('gate', x, Z1); else if ((x - X0) % 12) add('wall', x, Z1); else add('tower', x, Z1); }
  for (let z = Z0 + 2; z < Z1; z += 2) for (const x of [X0, X1]) add((z - Z0) % 10 ? 'wall' : 'tower', x, z);
  add('tower', X1, Z0); add('tower', X1, Z1);
  const spots = [['church', 66, 66], ['townhall', 88, 68], ['fountain', 80, 70], ['column', 80, 75], ['academy', 91, 47], ['market', 70, 76], ['tavern', 86, 77], ['barracks', 60, 47], ['blacksmith', 98, 76], ['stables', 98, 64], ['masters', 74, 71]];
  for (const [t, x, z] of spots) add(t, x, z);
  const free = (x, z) => { for (let j = z - 0; j < z + 2; j++) for (let i = x; i < x + 2; i++) if (w.occ[j * w.n + i]) return false; return Math.abs(x + 1 - 81) > 3 && Math.hypot(x + 1 - CX, (z + 1 - CZ) * 1.1) > 11; };
  for (const z of [47, 52, 57, 62, 67, 72, 77, 81]) for (const dz of [0]) for (let x = X0 + 3; x < X1 - 3; x += 2) if (((x - X0) % 9) !== 7 && free(x, z + dz) && rnd() > 0.07) add('house', x, z + dz, own, 1 + (rnd() * 3 | 0));
  // деревни и поля за стеной
  const V = [[112, 70, 'windmill'], [116, 84, 'windmill'], [48, 70, 'windmill'], [122, 58, 'granary'], [112, 50, 'windmill'], [46, 92, 'lumbermill']]; for (const [x, z, t] of V) { add(t, x, z); for (const [i, j] of [[4, 0], [4, 4], [0, 4], [-4, 1], [-4, 5], [0, -4], [4, -4], [8, 1], [8, 5]]) if (land(w, x + i, z + j, 3)) add('farm', x + i, z + j, own, 1); for (let k = 0; k < 14; k++) { const i = x + (rnd() * 22 - 9 | 0), j = z + (rnd() * 18 - 8 | 0); if (land(w, i, j, 2)) add('house', i, j, own, 1 + (rnd() * 2 | 0)); } }
}
const land = (w, x, z, s) => { for (let j = z; j < z + s; j++) for (let i = x; i < x + s; i++) if (i < 4 || j < 4 || i > w.n - 4 || j > w.n - 4 || w.map.terrain[j * w.n + i] || w.occ[j * w.n + i] || (Math.abs(i - 81) < 34 && j > 86 && s < 9) || (i > X0 - 2 && i < X1 + 4 && j > Z0 - 2 && j < Z1 + 4)) return false; return true; };
function woods(w, dens = 1) {
  const n = w.n, H = w.map.height; for (let z = 3; z < n - 3; z++) for (let x = 3; x < n - 3; x++) { const f = fbm(x * 0.07, z * 0.07, 3, 300), c = z * n + x; if (w.map.terrain[c] || w.occ[c] || H[z * (n + 1) + x] < 0.3) continue; const inTown = x > X0 - 4 && x < X1 + 6 && z > Z0 - 4 && z < Z1 + 6, field = Math.abs(x - 82) < 36 && z > 86; const p = inTown ? (x > X0 + 2 && x < X1 && z > Z0 + 2 && z < Z1 ? 0.03 : 0) : field ? (Math.abs(x - 82) > 30 ? 0.12 : 0) : sm(0.42, 0.56, f) * 0.75 + 0.02; if (rnd() < p * dens) w.addNode('tree', x, z, rnd()); }
}

/** Цвета неба по краям: у горизонта вдали от солнца и у солнца, середина, верх, облака, блеск солнца, дымка. */
export const SKIES = {
  dusk: { lo0: [0.62, 0.46, 0.44], lo1: [1.7, 0.86, 0.36], mi0: [0.3, 0.38, 0.52], mi1: [0.86, 0.62, 0.46], top: [0.1, 0.19, 0.36], cl0: [0.33, 0.3, 0.38], cl1: [1.5, 0.82, 0.46], glow: [1.6, 0.75, 0.26], hz0: [0.5, 0.46, 0.52], hz1: [1.5, 0.82, 0.42], sunC: 0xffb872, sunI: 6.2, hemi: 0xa9b8e0, grade: [1.05, 0.99, 0.93] },
  day: { lo0: [0.72, 0.8, 0.84], lo1: [1.25, 1.12, 0.86], mi0: [0.36, 0.55, 0.74], mi1: [0.62, 0.74, 0.82], top: [0.12, 0.3, 0.55], cl0: [0.55, 0.6, 0.68], cl1: [1.35, 1.25, 1.08], glow: [0.9, 0.7, 0.4], hz0: [0.6, 0.7, 0.78], hz1: [1.1, 0.98, 0.78], sunC: 0xffe0ae, sunI: 6, hemi: 0xb4cdf0, grade: [1.02, 1, 0.97] },
  gold: { lo0: [0.66, 0.7, 0.72], lo1: [1.6, 1.05, 0.62], mi0: [0.34, 0.5, 0.64], mi1: [0.8, 0.72, 0.62], top: [0.1, 0.25, 0.44], cl0: [0.5, 0.5, 0.58], cl1: [1.5, 1.1, 0.76], glow: [1.3, 0.8, 0.4], hz0: [0.56, 0.62, 0.68], hz1: [1.4, 1.0, 0.68], sunC: 0xffcf92, sunI: 7.4, hemi: 0xa8c4ee, grade: [1.05, 1, 0.93] },
  sand: { lo0: [0.86, 0.66, 0.46], lo1: [1.6, 1.0, 0.5], mi0: [0.4, 0.55, 0.62], mi1: [0.95, 0.76, 0.5], top: [0.1, 0.32, 0.48], cl0: [0.6, 0.45, 0.38], cl1: [1.5, 1.05, 0.66], glow: [1.4, 0.8, 0.3], hz0: [0.78, 0.6, 0.44], hz1: [1.45, 0.92, 0.5], sunC: 0xffcb85, sunI: 6.2, hemi: 0xaecae8, grade: [1.04, 1, 0.94] },
  frost: { lo0: [0.42, 0.52, 0.68], lo1: [1.3, 0.8, 0.62], mi0: [0.2, 0.32, 0.5], mi1: [0.6, 0.58, 0.66], top: [0.05, 0.13, 0.3], cl0: [0.28, 0.34, 0.46], cl1: [1.2, 0.84, 0.72], glow: [1.2, 0.6, 0.35], hz0: [0.38, 0.5, 0.68], hz1: [1.05, 0.76, 0.66], sunC: 0xffc09a, sunI: 5.4, hemi: 0x9dbcf2, grade: [0.97, 1, 1.06] },
};
const SKY = /* glsl */ `
uniform vec3 lo0,lo1,mi0,mi1,top,cl0,cl1,glow,hz0,hz1;
vec3 sky(vec3 d, vec3 s, float T){
  float sd=max(0.,dot(d,s)), e=max(d.y,0.), w=pow(max(0.,dot(normalize(d.xz+1e-5),normalize(s.xz)))*.5+.5,3.);
  vec3 low=mix(lo0,lo1,w), mid=mix(mi0,mi1,w*.8);
  vec3 c=mix(low,mid,smoothstep(0.,.16,e)); c=mix(c,top,smoothstep(.08,.62,e)); c+=glow*pow(sd,9.)*.55+vec3(3.,1.9,.9)*pow(sd,90.)*.9+vec3(14.,10.,6.)*smoothstep(.9993,.9997,sd);
  vec2 q=d.xz/(e+.09)*.55; q+=T*vec2(.012,.004); float a=fbm(q*1.1+3.),b=fbm(q*2.7+a*2.); float cl=smoothstep(.46,.78,a*.68+b*.42)*smoothstep(.0,.10,e); float edge=clamp((a*.68+b*.42-.46)*2.6,0.,1.);
  vec3 lit=mix(cl1*(.5+1.1*w),cl0,edge); c=mix(c,lit+vec3(2.,1.,.4)*pow(sd,14.)*(1.-edge),cl*.86); return c; }
float ridge(float a,float f,float s){ float p=a*f; return fbm(vec2(p,s))*.75+abs(fbm(vec2(p*2.3,s+7.))-.5)*.55; }`;

/** o.pack и o.role: набор побочных персонажей и кого из них снимать (tools/film/cast.cjs). o.map: край (valley, lakes, dunes, passes); o.sky: из SKIES; o.owner: чей город; o.sun: откуда светит; o.build(w): своя местность вместо города у реки; o.view(v): правки до первого кадра. */
/** Местность за краем карты и тёмное дно под ней: у моря они не нужны. Куски самой карты знают свои границы заранее. */
export const isRim = (q) => !!q.isMesh && !q.material.isShaderMaterial && !q.geometry.boundingBox;
export { sm, mix, fbm };
export async function stage(canvas, o = {}) {
  const K = SKIES[o.sky ?? 'dusk'], cols = {}; for (const k of ['lo0', 'lo1', 'mi0', 'mi1', 'top', 'cl0', 'cl1', 'glow', 'hz0', 'hz1']) cols[k] = { value: new THREE.Vector3(...K[k]) }; if (o.sun) SUN.set(...o.sun).normalize(); if (o.seed) seed = o.seed;
  const w = new World({ map: o.map ?? 'valley', seed: 7, opponents: 1, difficulty: 'normal', size: 'big' }); w.setClock({ nights: false }); for (const p of w.players) p.ai = null;
  for (const q of [...w.nodes]) w.removeNode(q); w.sites.length = 0; for (const b of [...w.buildings]) w.removeBuilding(b); for (const u of [...w.units]) w.leave(u); w.map.camps.length = 0;
  town.hills = !!o.hills; (o.build?.terrain ?? terrain)(w, o.sea); w.occ.fill(0); for (let i = 0; i < w.pass.length; i++) { w.pass[i] = w.map.terrain[i] ? 0 : 1; w.sea[i] = w.map.terrain[i] === 1 ? 1 : 0; } w.groundVersion++; w.reveal = true; w.conclude = () => {};
  if (o.build) o.build.fill(w, (t, x, z, p = 0, lvl = 3) => { const b = w.addBuilding(t, p, x, z, true); while (b.lvl < lvl) { const l = b.lvl; w.raise(b, l + 1); if (b.lvl === l) break; } return b; }, rnd); else { town(w, o.owner ?? 0); woods(w, o.trees ?? 1); } w.recount?.(); w.events.length = 0;
  const v = new View(w, await Assets.load(o.pack ?? '/assets/').then((a) => { /* побочный персонаж выходит в роли героя: так камера и свет те же, что на портретах героев */ if (o.role) a.units.set('vlada', a.units.get('c-' + o.role)); return a; }), canvas, 'high'); o.view?.(v, w); G.uSun.value.copy(SUN); G.uFowOn.value = 0;
  // небо, дальние горы и воздушная дымка
  v.scene.background = null; const T = { value: 0 }, sun = { value: SUN }; const dome = new THREE.Mesh(new THREE.SphereGeometry(520, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { T, sun, ...cols }, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 d; uniform float T; uniform vec3 sun; ${GLSL_NOISE} ${SKY}
    void main(){ vec3 r=normalize(d); vec3 c=sky(r,sun,T); float a=atan(r.x,-r.z), w=pow(max(0.,dot(normalize(r.xz),normalize(sun.xz)))*.5+.5,3.); vec3 hz=mix(hz0,hz1,w);
      for(int i=0;i<${o.peaks ?? 4};i++){ float k=float(i); float h=(.15-.032*k)*pow(ridge(a,3.2+k*1.9,k*13.+2.),1.35)*1.9+.012-.012*k; h*=${(o.far?.k ?? 1).toFixed(2)}; ${o.far?.mesa ? 'h=mix(h,(floor(h*26.)+smoothstep(.35,.6,fract(h*26.)))/26.,.9);' : ''} float m=smoothstep(h+.0012,h-.0012,r.y); vec3 rock=mix(vec3(.16,.17,.25),vec3(.30,.20,.20),w); float sh=.75+.5*fbm(vec2(a*60.,r.y*160.)+k); float snow=smoothstep(.07,.12,r.y+.03*(sh-1.))*step(k,1.5); c=mix(c,mix(mix(rock*sh,vec3(.8,.62,.58),snow*.55),hz,.80-.14*k+.25*smoothstep(.06,0.,r.y)),m); }
      gl_FragColor=vec4(c,1.); }` })); dome.frustumCulled = false; dome.renderOrder = -5; v.scene.add(dome);
  v.scene.traverse((o) => { if (o.isDirectionalLight && o.castShadow) { o.color.set(K.sunC); o.intensity = K.sunI; } else if (o.isHemisphereLight) { o.color.set(K.hemi); o.groundColor.set(0x8a6a50); o.intensity = 1.55; } });
  /* дальние горы края: far.k выше или ниже, far.mesa со срезанными верхушками */ const m = v.post.mOut, u = m.uniforms; u.tD = { value: null }; u.uInvV = { value: new THREE.Matrix4() }; u.uCam = { value: new THREE.Vector3() }; u.sun = sun; u.hz0 = cols.hz0; u.hz1 = cols.hz1; u.uHaze = { value: o.haze ?? 1 }; u.uGrade.value.set(...K.grade); u.uSat.value = 1.12; u.uBloom.value = 0.2; u.uExp.value = o.exp ?? 0.6;
  m.fragmentShader = m.fragmentShader.replace('uniform vec3 uGrade;', 'uniform vec3 uGrade; uniform highp sampler2D tD; uniform mat4 uInvV; uniform vec3 uCam,sun,hz0,hz1; uniform float uHaze;').replace('c+=texture2D(tB', `{ float z=texture2D(tD,vUv).r; vec4 p=uInvV*vec4(vec3(vUv,z)*2.-1.,1.); vec3 q=p.xyz/p.w-uCam; float L=length(q); if(z<.99999){ vec3 r=q/L; float w=pow(max(0.,dot(normalize(r.xz),normalize(sun.xz)))*.5+.5,3.); float low=exp(-max(0.,uCam.y+q.y)*.10); float f=1.-exp(-L*uHaze*(.0016+.0042*low)); vec3 hz=mix(hz0,hz1,w); c=mix(c,hz,min(f,.93)); } }\n c+=texture2D(tB`); m.needsUpdate = true;
  if (o.sea) for (const q of [...v.terrain.group.children]) if (q.isMesh && q.material.isShaderMaterial && q.renderOrder === 1) { const c = q.material.uniforms; c.cA.value.setRGB(...(o.sea === 'isles' ? [0.1, 0.5, 0.48] : [0.09, 0.4, 0.42])); c.cB.value.setRGB(...(o.sea === 'isles' ? [0.015, 0.16, 0.22] : [0.012, 0.1, 0.17])); q.material.fragmentShader = q.material.fragmentShader.replace('mix(.62,.94,', 'mix(.62,1.,'); q.material.depthWrite = true; q.geometry = new THREE.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2).translate(w.n / 2, 0, w.n / 2 + 900) /* шов двух треугольников уходит за камеру */; } else if (isRim(q)) q.removeFromParent();
  if (o.sea) v.crags = v.crags.filter((c) => c.x > 1 && c.z > 1 && c.x < w.n - 1 && c.z < w.n - 1);
  v.overlays = () => {}; v.ringB.visible = v.barB.visible = false; v.cam.near = 0.6; v.cam.far = 700;
  let pose = null; const S = new THREE.Vector3(); v.updateCam = () => { const { p, l, fov = 34, R = 30 } = pose; v.cam.fov = fov; v.cam.position.set(...p); v.cam.lookAt(...l); v.cam.updateProjectionMatrix(); v.cam.updateMatrixWorld(); dome.position.copy(v.cam.position); dome.updateMatrixWorld(); u.tD.value = v.post.main.depthTexture; u.uCam.value.copy(v.cam.position); u.uInvV.value.multiplyMatrices(v.cam.matrixWorld, v.cam.projectionMatrixInverse); T.value = v.time;
    v.tx = l[0]; v.tz = l[2]; v.dist = Math.max(R, 24); const s = v.sun, c = s.shadow.camera; c.left = c.bottom = -R; c.right = c.top = R; c.near = 1; c.far = 240; c.updateProjectionMatrix(); const f = pose.f ?? l; S.set(f[0], 0, f[2]); const g = (2 * R) / 4096, rt = new THREE.Vector3(0, 1, 0).cross(SUN).normalize(), up = SUN.clone().cross(rt), a = S.dot(rt), e = S.dot(up); S.addScaledVector(rt, Math.round(a / g) * g - a).addScaledVector(up, Math.round(e / g) * g - e); s.target.position.copy(S); s.position.copy(S).addScaledVector(SUN, 120); s.target.updateMatrixWorld(); s.updateMatrixWorld(); };
  const grow = () => { for (const b of v.bv.values()) if (b.b.type === 'castle') b.group.scale.setScalar(typeof o.keep === 'function' ? o.keep(b.b) : (o.keep ?? 1.55)); };
  let acc = 0; const flush = () => { for (const e of w.events) v.handle(e); w.events.length = 0; };
  const api = { w, v, G, add: (t, o, x, z) => w.addUnit(t, o, x, z), h: (x, z) => v.terrain.h(x, z), run: (s) => { for (let i = 0; i < s / DT; i++) { w.tick(); flush(); } }, step: (dt) => { acc += dt; while (acc >= DT) { w.tick(); acc -= DT; } flush(); }, frame: (dt, q) => { pose = q; grow(); v.flash = 0; for (const u of w.units) u.hurtAt = -9; v.render(dt, Math.min(1, acc / DT), new Set(), null); } };
  /** Прямоугольный строй: ряды лицом к направлению dir. */
  api.block = (t, o, cx, cz, cols, rows, dir = 0, gap = 0.95) => { const us = []; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const u = w.addUnit(t, o, cx + (c - (cols - 1) / 2) * gap + (rnd() - 0.5) * 0.16, cz + (r - (rows - 1) / 2) * gap * 1.1 + (rnd() - 0.5) * 0.16); u.dir = dir; us.push(u); } return us; };
  /** Идти прямо, без поиска пути: строй не рассыпается. */
  api.march = (us, dx, dz, sp) => { for (const u of us) { u.px = u.x; u.pz = u.z; u.x += dx * sp * DT; u.z += dz * sp * DT; } };
  // камни катапульт: круглые и горящие
  const bp = v.boulderB.mesh.geometry.attributes.position; for (let i = 0; i < bp.count; i++) { const q = new THREE.Vector3().fromBufferAttribute(bp, i), l = q.length() || 1; q.multiplyScalar(0.1 / l); bp.setXYZ(i, q.x, q.y, q.z); }
  v.boulderB.mesh.material.emissive?.set(0xff7a2a).multiplyScalar(3);
  api.trails = () => { for (const [i, p] of v.boulderB.spots.entries()) { v.fx.fire(p.x, p.y, p.z, 1.3); v.fx.fire(p.x, p.y, p.z, 0.9); if (i % 2 === (Math.random() * 2 | 0)) v.fx.smoke(p.x, p.y, p.z, 0.9, 0.7); } };
  const badd = v.boulderB.add.bind(v.boulderB), bbeg = v.boulderB.begin.bind(v.boulderB); v.boulderB.spots = []; v.boulderB.begin = () => { v.boulderB.spots = []; bbeg(); }; v.boulderB.add = (m, ...a) => { v.boulderB.spots.push(new THREE.Vector3().setFromMatrixPosition(m)); badd(m, ...a); };
  return api;
}

const L3 = (a, b, k) => a.map((q, i) => mix(q, b[i], k)), ease = (k) => k * k * (3 - 2 * k) * 0.45 + k * 0.55;
const hosts = (S) => { const T = Math.PI; for (const x of [62, 81, 100]) { S.block('spearman', 0, x, 96, 14, 3); S.block('swordsman', 0, x, 92, 14, 2); S.block('archer', 0, x, 88.5, 12, 2); }
  for (const x of [58, 73, 89, 104]) { S.block('swordsman', 1, x, 118, 12, 3, T); S.block('spearman', 1, x, 122, 12, 3, T); S.block('archer', 1, x, 126, 12, 2, T); } S.block('cavalry', 1, 48, 117, 5, 5, T, 1.5); S.block('cavalry', 1, 114, 117, 5, 5, T, 1.5); S.block('catapult', 1, 81, 130, 6, 1, T, 9); };
/** Кадры ролика: подготовка, длина в секундах и положение камеры в доле k от 0 до 1. Для вертикального экрана q.tall подвигает камеру. */
export const SHOTS = {
  river: { sec: 6.5, prep: (S) => S.run(1), cam: (k, tall) => ({ p: L3([27, 3.4, 131], [47, 12, 102], ease(k)), l: L3([62, 7, 70], [80, 9, 57], ease(k)), R: 46, f: L3([46, 0, 108], [70, 0, 76], k), fov: tall ? 56 : 38 }) },
  castle: { sec: 6, prep: (S) => S.run(1), cam: (k, tall) => { const a = mix(0.95, 0.28, ease(k)), r = mix(33, 27, k); const o = tall ? 0 : mix(7.6, 6.2, k); /* замок справа: слева название игры */ return { p: [80 + Math.sin(a) * r, mix(11, 17, k), 57 + Math.cos(a) * r], l: [80 - Math.cos(a) * o, mix(10.2, 12.6, k), 57 + Math.sin(a) * o], R: 34, f: [80, 0, 62], fov: tall ? 54 : 40 }; } },
  march: { sec: 6, prep: (S) => { hosts(S); for (const u of S.w.units) if (u.owner) S.w.give(u, { t: 'move', x: u.x, z: u.z - 28 }); S.run(0.6); }, cam: (k, tall) => ({ p: L3([106, 3, 131], [96, 7.5, 126], ease(k)), l: L3([78, 5, 88], [79, 5, 80], k), R: 38, f: L3([88, 0, 116], [84, 0, 106], k), fov: tall ? 56 : 38 }) },
  battle: { sec: 7.5, prep: (S) => { hosts(S); for (const u of S.w.units) { if (u.owner) { u.z -= 13; u.pz = u.z; } S.w.give(u, { t: 'amove', x: u.x, z: u.owner ? 90 : 110 }); } const walls = S.w.buildings.filter((b) => b.z > 84 && (b.type === 'wall' || b.type === 'tower')); S.w.units.filter((u) => u.type === 'catapult').forEach((u, i) => { u.z = u.pz = 107.5; u.def = { ...u.def, range: 30, minRange: 0, cooldown: 2.6 }; S.w.give(u, { t: 'attack', id: walls[(i * 7 + 5) % walls.length].id }); }); S.run(4.5); },
    /** Пожары на поле и в городе. */ fires: [[70, 101, 0.8], [88, 98, 0.7], [79, 106, 0.6], [94, 104, 0.6], [62, 84, 1.2], [72, 80, 1.5], [90, 81, 1.4], [84, 73, 1.3]],
    cam: (k, tall) => ({ p: L3([107, 5.5, 111], [97, 13, 119], ease(k)), l: L3([80, 4, 95], [79, 6.4, 82], ease(k)), R: 40, f: [82, 0, 99], fov: tall ? 56 : 38 }) },
};
