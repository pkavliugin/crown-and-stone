// Рельефная карта королевства: остров с картой кампании, собранный из местности и домов самой игры.
import * as THREE from 'three';
import { LOOK } from '/src/render/terrain';
import { LAND as STYLE } from '/src/render/land';
import { Batch, G, makeMaterial } from '/src/render/materials';
import { teamColor } from '/src/render/view';
import { isRim } from './stage.js';
import { fbm, vnoise, hash2 } from '/src/sim/rng';

/** Гладкая кривая через точки. */
function curve(p, steps) {
  const o = [];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)];
    for (let s = 0; s < steps; s++) { const t = s / steps, f = (k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3); o.push([f(0), f(1)]); }
  }
  return [...o, p[p.length - 1]];
}
const LAND = 'M48 250C40 190 90 150 150 146c60-4 90-40 160-38 70 2 120 30 190 6C570 90 610 40 700 30c80-8 160 10 170 70 8 50-40 80-60 130-16 44 10 90-20 150-34 68-110 130-210 130-70 0-100-50-170-54-80-4-130 20-210 8C130 452 60 360 48 250z';
const RIVER = [[268, 60], [262, 100], [250, 150], [262, 200], [272, 240], [262, 290], [250, 335], [256, 385], [274, 430], [284, 500]];
const LAKES = [[432, 354, 80, 50], [452, 176, 30, 14], [336, 172, 20, 11], [372, 436, 26, 12], [652, 452, 24, 13]], ISLE = [432, 356, 42, 25];
const stops = [[118, 318], [176, 226], [236, 342], [352, 268], [432, 352], [520, 282], [598, 446], [618, 196], [712, 140], [806, 84]];
const K = 0.186, OX = 4, OZ = 30; const at = (x, y) => [OX + x * K, OZ + y * K * 1.06], inv = (X, Z) => [(X - OX) / K, (Z - OZ) / K / 1.06];
const step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, k) => a + (b - a) * k;

// расстояние до берега: большое размытие маски острова
const mask = (() => { const w = 450, h = 270, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.filter = 'blur(9px)'; x.scale(0.5, 0.5); x.fill(new Path2D(LAND)); const d = x.getImageData(0, 0, w, h).data; return (u, v) => { const i = Math.round(u / 2), j = Math.round(v / 2); return i < 0 || j < 0 || i >= w || j >= h ? 0 : d[(j * w + i) * 4 + 3] / 255; }; })();
const river = curve(RIVER, 8), oval = ([a, b, p, q], x, y) => Math.hypot((x - a) / p, (y - b) / q);
const flow = (x, y) => { let m = 99; for (const [a, b] of river) m = Math.min(m, Math.hypot(a - x, b - y)); return m; };
const zones = (x, y) => { const n = (fbm(x * 0.017, y * 0.017, 3, 41) - 0.5) * 110; const winter = step(536, 590, x + n) * step(338, 288, y + n * 0.7), desert = step(362, 408, y + n * 0.7) * step(478, 540, x + n), autumn = step(292, 338, x + n); return [autumn, desert * (1 - winter), winter]; };
/** Хребты: [x, y, радиус, высота] в координатах карты. */
const PEAKS = [[560, 150, 34, 9], [600, 118, 36, 11], [640, 84, 38, 13], [690, 62, 36, 12], [745, 58, 30, 10], [660, 140, 26, 8], [690, 208, 34, 11], [740, 214, 38, 13], [790, 190, 34, 11], [770, 256, 36, 10], [826, 150, 24, 8], [560, 214, 26, 8], [548, 250, 22, 6], [660, 256, 26, 8], [712, 280, 30, 8], [700, 352, 30, 6], [745, 372, 26, 6], [650, 330, 22, 5], [92, 190, 24, 5], [120, 176, 20, 4.5], [70, 236, 16, 4]];
const near = (x, y) => Math.min(...stops.map(([a, b]) => Math.hypot(a - x, (b - y) * 1.1)));

function terrain(w) {
  const n = w.n, H = w.map.height, i = (x, z) => z * (n + 1) + x, rock = new Float32Array(H.length);
  for (let Z = 0; Z <= n; Z++) for (let X = 0; X <= n; X++) {
    const [x, y] = inv(X, Z), m = mask(x, y), s = m + (fbm(x * 0.03, y * 0.03, 4, 21) - 0.5) * 0.5 * step(0.02, 0.3, m), zz = zones(x, y);
    let h = mix(-2.4, 0.9, step(0.3, 0.62, s)) + step(0.55, 0.95, s) * fbm(X * 0.07, Z * 0.07, 4, 5) * 2; if (zz[1] > 0.3) h += Math.sin((X * 0.7 + Z * 0.4) * 0.6 + fbm(X * 0.1, Z * 0.1, 2, 8) * 6) * 0.22 * zz[1];
    const calm = step(16, 34, near(x, y)); h = mix(1.2, h, m > 0.4 ? calm : 1);
    let r = 0, sum = 0; for (const [a, b, q, t] of PEAKS) { const d = Math.hypot(x - a, (y - b) * 1.15) / q; if (d < 1.5) { const k = 1 - step(0, 1.5, d); sum += t * k ** 1.5; } } if (sum > 0) { const ux = X + 5 * fbm(X * 0.06, Z * 0.06, 3, 61), uz = Z + 5 * fbm(X * 0.06, Z * 0.06, 3, 62); let rg = 0, am = 0.6, fr = 0.085; for (let q = 0; q < 4; q++) { rg += am * (1 - Math.abs(2 * vnoise(ux * fr, uz * fr, 33 + q) - 1)) ** 1.6; am *= 0.5; fr *= 2.1; } r = Math.min(sum, 15) * (0.12 + 1.25 * rg * rg); } r *= step(0.45, 0.7, m) * step(14, 30, near(x, y)); h += r;
    const rv = flow(x, y) + (vnoise(x * 0.1, y * 0.1, 3) - 0.5) * 3; h = mix(-1.1, h, step(3, 24, rv)); let lk = 9; for (const l of LAKES) lk = Math.min(lk, oval(l, x, y) + (vnoise(x * 0.06, y * 0.06, 5) - 0.5) * 0.4); const isl = oval(ISLE, x, y) + (vnoise(x * 0.09, y * 0.09, 6) - 0.5) * 0.35; if (lk < 1.25) h = isl < 1.2 ? mix(1.1, -1.2, step(0.8, 1.2, isl)) : mix(-1.2, h, step(0.88, 1.25, lk));
    H[i(X, Z)] = h; rock[i(X, Z)] = r;
  }
  for (let Z = 0; Z < n; Z++) for (let X = 0; X < n; X++) { const h = H[i(X, Z)]; w.map.terrain[Z * n + X] = rock[i(X, Z)] > 2.2 ? 2 : h < -0.1 ? 1 : 0; }
}
function fill(w, add, rnd) {
  const n = w.n, H = w.map.height, ok = (x, z, s) => { for (let j = z - 0; j < z + s; j++) for (let i = x; i < x + s; i++) if (i < 1 || j < 1 || i >= n || j >= n || w.map.terrain[j * n + i] || w.occ[j * n + i]) return false; return true; };
  const put = (t, mx, my, dx, dz, s, o, lvl) => { const [X, Z] = at(mx, my), x = Math.round(X + dx), z = Math.round(Z + dz); if (ok(x, z, s)) try { return add(t, x, z, o, lvl); } catch { return null; } };
  const village = (k, o, count, R) => { const [mx, my] = stops[k]; for (let q = 0, c = 0; q < 200 && c < count; q++) { const a = rnd() * 6.28, r = 2.4 + rnd() * R; if (put('house', mx, my, Math.cos(a) * r - 1, Math.sin(a) * r * 0.8 - 1, 2, o, 1 + (rnd() * 3 | 0))) c++; } };
  const fort = (k, o, a, b) => { const [mx, my] = stops[k]; put('castle', mx, my, -2, -2, 4, o, 3); for (let x = -a; x <= a; x += 2) for (const z of [-b, b]) put(Math.abs(x) === a || (x === 0 && z < 0) ? 'tower' : x === 0 ? 'gate' : 'wall', mx, my, x - 1, z - 1, 2, o, 2); for (let z = -b + 2; z < b; z += 2) for (const x of [-a, a]) put('wall', mx, my, x - 1, z - 1, 2, o, 2); };
  put('townhall', ...stops[0], -1, -2, 3, 0, 2); put('windmill', ...stops[0], 6, 2, 2, 0, 2); village(0, 0, 12, 5); put('camp', ...stops[1], -1, -3, 3, 0, 1); village(1, 0, 5, 5); fort(3, 1, 6, 4); village(3, 1, 10, 9); put('market', ...stops[4], -1, -2, 3, 2, 2); village(4, 2, 5, 3); put('tower', ...stops[2], 2, -3, 2, 0, 3); village(2, 0, 6, 5); put('church', ...stops[5], -1, -3, 3, 1, 2); village(5, 1, 7, 5); put('tower', ...stops[7], 2, -3, 2, 3, 3); village(7, 3, 5, 5); put('market', ...stops[6], -3, -3, 3, 2, 2); village(6, 2, 7, 5);
  { const [mx, my] = stops[8]; for (let x = -10; x <= 10; x += 2) put(x === 0 ? 'gate' : x % 4 ? 'wall' : 'tower', mx, my, x - 1, -2, 2, 3, 3); village(8, 3, 6, 6); } fort(9, 3, 6, 4); village(9, 3, 8, 9);
  // леса
  for (let Z = 2; Z < n - 2; Z++) for (let X = 2; X < n - 2; X++) { const c = Z * n + X; if (w.map.terrain[c] || w.occ[c] || H[Z * (n + 1) + X] < 0.45) continue; const [x, y] = inv(X, Z), z = zones(x, y), f = fbm(X * 0.09, Z * 0.09, 3, 300), p = step(0.48, 0.6, f) * (1 - z[1] * 0.82) * step(26, 44, near(x, y)) + 0.012; if (rnd() < p) w.addNode('tree', X, Z, rnd()); }
}
const ORDER = ['summer', 'autumn', 'desert', 'winter'], NAMES = { cGA: 'grassA', cGB: 'grassB', cDry: 'dry', cDirt: 'dirt', cSand: 'sand', cRock: 'rock', cFor: 'forest' };
function view(v, w) {
  const n = w.n, px = new Uint8Array(n * n * 4); for (let Z = 0; Z < n; Z++) for (let X = 0; X < n; X++) { const z = zones(...inv(X + 0.5, Z + 0.5)); for (let q = 0; q < 3; q++) px[(Z * n + X) * 4 + q] = z[q] * 255; px[(Z * n + X) * 4 + 3] = 255; }
  const tex = new THREE.DataTexture(px, n, n); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true; const col = (k) => ({ value: ORDER.map((b) => new THREE.Color().setRGB(...LOOK[b][k], THREE.SRGBColorSpace)) });
  const wrap = (m) => { if (!m?.isMeshStandardMaterial || m.userData.zoned) return; m.userData.zoned = 1; const old = m.onBeforeCompile; m.onBeforeCompile = (s, r) => {
    old.call(m, s, r); let f = s.fragmentShader; if (!f.includes('uSnow')) return; s.uniforms.uZone = { value: tex }; const ground = f.includes('cGA,cGB');
    f = f.replace('uniform float uTime,uSnow;', 'uniform float uTime; float uSnow;').replace('uniform float uSnow;', 'float uSnow;'); let set = 'vec3 zq=texture2D(uZone,vWP.xz/uN).rgb; uSnow=.85*smoothstep(.35,.65,zq.b);', decl = 'uniform sampler2D uZone;';
    if (ground) { f = f.replace(/uniform vec3 cGA,cGB[^;]*;/, `vec3 ${Object.keys(NAMES).join(',')};`); for (const [k, q] of Object.entries(NAMES)) { s.uniforms['Z' + k] = col(q); decl += `uniform vec3 Z${k}[4];`; set += `${k}=mix(mix(mix(Z${k}[0],Z${k}[1],zq.r),Z${k}[2],zq.g),Z${k}[3],zq.b);`; } }
    if (ground) f = f.replace('diffuseColor.rgb=col;', 'float cap=smoothstep(3.2,7.5,vWP.y+(n2-.5)*5.)*smoothstep(.42,.72,ny+(n1-.5)*.2)*smoothstep(.12,.4,zq.b+vWP.y*.03); col=mix(col,vec3(.9,.94,1.),cap); diffuseColor.rgb=col;'); s.fragmentShader = f.replace('void main() {', `${decl}\nvoid main() { ${set}`); }; m.needsUpdate = true; };
  v.zone = () => v.scene.traverse((o) => [].concat(o.material ?? []).forEach(wrap)); v.zone(); const render = v.render.bind(v); v.render = (...a) => { v.zone(); render(...a); };
  G.uSnow.value = 0; for (const m of v.terrain.grassMeshes) m.removeFromParent();
  // море до горизонта; местность за краем карты не нужна
  for (const o of [...v.terrain.group.children]) if (isRim(o)) o.removeFromParent();
  v.terrain.group.traverse((o) => { if (o.isMesh && o.material.isShaderMaterial && o.renderOrder === 1) { const u = o.material.uniforms; o.material.depthWrite = true; o.material.fragmentShader = o.material.fragmentShader.replace('mix(.62,.94,', 'mix(.62,1.,'); u.cA.value.setRGB(0.1, 0.4, 0.42); u.cB.value.setRGB(0.012, 0.085, 0.15); o.geometry = new THREE.PlaneGeometry(1300, 1300).rotateX(-Math.PI / 2).translate(n / 2, 0, n / 2); } });
  // породы деревьев по краям
  for (const [k, b] of v.nodeB) { const q = new Batch(b.mesh.geometry, b.mesh.material, b.mesh.customDepthMaterial ?? null, 4000); b.mesh.removeFromParent(); v.scene.add(q.mesh); v.nodeB.set(k, q); }
  // у каждого края свои постройки: облик и материал выбираются прямо перед сборкой здания
  const mats = {}, shows = v.shows.bind(v); v.shows = (b) => { const q = zones(...inv(b.x, b.z)), id = q[2] > 0.5 ? 'passes' : q[1] > 0.5 ? 'dunes' : q[0] > 0.5 ? 'lakes' : 'valley'; STYLE.id = id; v.mats = mats[id] ??= Object.fromEntries(Object.keys(v.mats).map((o) => [o, makeMaterial({ team: teamColor(+o), snow: 0.75, land: id })])); return shows(b); };
  const own = v.tree.bind(v); v.tree = (x, z, a) => { const q = zones(...inv(x, z)), b = q[2] > 0.5 ? 'winter' : q[1] > 0.5 ? 'desert' : q[0] > 0.5 ? 'autumn' : 'summer', l = v.terrain.look; v.terrain.look = { ...l, trees: LOOK[b].trees }; const t = own(x, z, a); v.terrain.look = l; t.s *= 0.82; return t; };
  v.crags = v.crags.filter((c) => /^(crag|rock)/.test(c.m) && c.x > 0 && c.z > 0 && c.x < n && c.z < n && !/^crag/.test(c.m)); v.rebuildTrees();
}
export const REALM = { stops, at, opt: { map: 'valley', sky: 'gold', sun: [-0.75, 0.5, -0.32], peaks: 0, haze: 0.16, keep: (b) => (b.x > 100 ? 1.2 : 1.35), seed: 5, build: { terrain, fill }, view } };
/* набор пород лета дополняем остальными, чтобы сетки деревьев были для всех краёв */ for (const l of Object.values(LOOK)) for (const [k, q] of Object.entries(l.trees.mix)) LOOK.summer.trees.mix[k] ??= { k: 0, tint: q.tint };
