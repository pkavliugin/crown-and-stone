// Местность и города для видов свободной игры: озеро с теремом, перевал с твердыней, оазис, гавань, вулканический остров.
import { fbm, mix, sm } from './stage.js';

/** Высоты и скалы одной функцией: at(x, z) даёт [высота, скала 0..1]. */
const ground = (at) => (w) => {
  const n = w.n, m = w.map, H = m.height, i = (x, z) => z * (n + 1) + x, rock = new Float32Array(H.length);
  for (let z = 0; z <= n; z++) for (let x = 0; x <= n; x++) { const [h, r] = at(x, z); H[i(x, z)] = h; rock[i(x, z)] = r; }
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) { const h = (H[i(x, z)] + H[i(x + 1, z + 1)]) / 2; m.terrain[z * n + x] = rock[i(x, z)] > 0.5 ? 2 : h < -0.22 ? 1 : 0; }
};
const hyp = Math.hypot, N = (x, z, f, s) => fbm(x * f, z * f, 3, s) - 0.5;
const free = (w, x, z, s) => { for (let j = z; j < z + s; j++) for (let i = x; i < x + s; i++) if (i < 3 || j < 3 || i > w.n - 4 || j > w.n - 4 || w.map.terrain[j * w.n + i] || w.occ[j * w.n + i]) return false; return true; };
const tilt = (w, x, z, s) => { const H = w.map.height, n = w.n + 1, q = [H[z * n + x], H[z * n + x + s], H[(z + s) * n + x], H[(z + s) * n + x + s]]; return Math.max(...q) - Math.min(...q); };
/** Просветы перед камерой, чтобы деревья не заслоняли город: [откуда x, z, куда x, z, длина, ширина]. */
export const GAPS = [];
/** Поляна для героя: [x, z, радиус]. */
/** Высота скалы под твердыней: для портретов ниже, чтобы она вошла в кадр. */
export const RISE = { zima: 11.2 };
export const ROOM = [0, 0, 0];
const glade = (x, z) => hyp(x - ROOM[0], z - ROOM[1]) < ROOM[2];
const hidden = (x, z) => GAPS.some(([a, b, c, d, L, k]) => { const q = hyp(c - a, d - b), u = (c - a) / q, v = (d - b) / q, f = (x - a) * u + (z - b) * v; return f > -4 && f < L && Math.abs((x - a) * v - (z - b) * u) < 2.5 + Math.max(0, f) * k; });
/** Деревья: p(x, z) вероятность в клетке. */
const woods = (w, rnd, p) => { for (let z = 3; z < w.n - 3; z++) for (let x = 3; x < w.n - 3; x++) if (free(w, x, z, 1) && w.map.height[z * (w.n + 1) + x] > 0.3 && !hidden(x, z) && !glade(x, z) && rnd() < p(x, z)) w.addNode('tree', x, z, rnd()); };
const put = (w, add, t, x, z, s, lvl = 3) => (free(w, x, z, s) && !glade(x + s / 2, z + s / 2) && !(ROOM[2] && z > 82 && hidden(x + s / 2, z + s / 2)) ? add(t, x, z, 0, lvl) : null);
/** Цвет хозяина у всех построек сцены. */
const own = (o, fill) => (w, add, rnd) => fill(w, (t, x, z, _p, lvl) => add(t, x, z, o, lvl), rnd);
/** Стены по ломаной: башни на углах и через каждые step клеток. */
function rampart(w, add, pts, step = 10, gate = null) { for (let k = 0; k + 1 < pts.length; k++) { const [a, b] = pts[k], [c, d] = pts[k + 1], L = Math.max(Math.abs(c - a), Math.abs(d - b)); for (let s = 0; s < L; s += 2) { const x = a + Math.sign(c - a) * s, z = b + Math.sign(d - b) * s; put(w, add, s % step === 0 ? 'tower' : gate && gate[0] === x && gate[1] === z ? 'gate' : 'wall', x, z, 2, s % step === 0 ? 2 : 2); } } }

export const SCENES = {
  // терем на острове посреди озера, вокруг осенний лес
  ozera: {
    map: 'lakes', sky: 'dusk', sun: [-0.8, 0.36, 0.3], haze: 0.8, far: { k: 0.62 }, keep: 1.8, gap: [30, 0.42], cam: { p: [60, 7.6, 106], l: [74.5, 1.8, 58], fov: 42, R: 46, f: [76, 0, 78] },
    boats: [['fishboat', 57, 86, 0.7, 3], ['tradeship', 69, 87, 1.6, 3], ['fishboat', 51, 74, 2.2, 3]],
    build: {
      terrain: ground((x, z) => {
        const q = N(x, z, 0.07, 70) * 9, lake = Math.min(1, sm(0, 9, 46 - hyp((x - 80) * 0.82, z - 66) + q)); let h = 1.4 + fbm(x * 0.05, z * 0.05, 3, 5) * 3.2 + sm(40, 95, hyp(x - 80, z - 66)) * 8; h = mix(h, -1.7, lake);
        const isl = sm(-2, 3, 17.5 - hyp((x - 80) * 0.86, (z - 60) * 1.12) + q * 0.35), top = 1 - sm(4, 10, hyp(x - 80, (z - 57) * 1.1)); h = Math.max(h, mix(-1.7, 1.0 + top * 3.0, isl)); const by = sm(-2, 2.5, 6 - hyp(x - 46, z - 52) + q * 0.4) + sm(-2, 2.5, 5 - hyp(x - 112, z - 78) + q * 0.4); h = Math.max(h, mix(-1.7, 1.5, Math.min(1, by)));
        const bridge = x > 95 && Math.abs(z - 60) < 2.2; if (bridge && h < 0.5) h = 0.5; return [h, 0];
      }),
      fill: own(3, (w, add, rnd) => {
        add('castle', 78, 55, 0, 3); put(w, add, 'church', 69, 62, 3); put(w, add, 'townhall', 87, 63, 3); put(w, add, 'tavern', 76, 67, 3, 2); for (const [x, z] of [[62, 60], [66, 70], [76, 73], [88, 70], [95, 56], [90, 48], [66, 50], [78, 45]]) put(w, add, 'tower', x, z, 2, 2);
        for (let z = 44; z < 76; z += 2) for (let x = 60; x < 100; x += 2) if (hyp(x - 79, z - 56) > 7 && (z % 6 !== 0) && rnd() > 0.12) put(w, add, 'house', x, z, 2, 1 + (rnd() * 3 | 0)); for (let k = 0; k < 60; k++) put(w, add, 'house', 104 + (rnd() * 14 | 0), 66 + (rnd() * 16 | 0), 2, 1); for (const [x, z] of [[44, 50], [47, 53]]) put(w, add, 'house', x, z, 2, 2);
        woods(w, rnd, (x, z) => (hyp(x - 80, z - 60) < 24 ? 0.05 : hyp(x - 46, z - 52) < 9 ? 0.2 : x > 98 && x < 122 && z > 60 && z < 86 ? 0.12 : sm(0.36, 0.5, fbm(x * 0.07, z * 0.07, 3, 300)) * 0.6 + 0.05));
      }),
    },
  },
  // твердыня на скале запирает ущелье, внизу посёлок
  zima: {
    map: 'passes', sky: 'frost', view: (v) => { v.crags = v.crags.filter((c) => Math.hypot(c.x - 79, c.z - 59) > 15); }, sun: [-0.42, 0.55, 0.72], haze: 0.62, keep: 2, far: { k: 1.5 }, gap: [34, 0.36], cam: { p: [72, 11.5, 113], l: [76.5, 10.8, 59], fov: 42, R: 48, f: [80, 0, 80] },
    build: {
      terrain: ground((x, z) => {
        const mid = 81 + Math.sin(z * 0.05) * 5, side = Math.abs(x - mid) + N(x, z, 0.07, 41) * 12, half = 19 + sm(80, 120, z) * 12, wall = sm(half, half + 26, side), floor = 1.2 + sm(110, 40, z) * 3.4 + fbm(x * 0.08, z * 0.08, 2, 9) * 0.7, end = sm(34, 6, z);
        let h = floor + wall * (16 + 11 * fbm(x * 0.05, z * 0.05, 3, 22)) + end * 11; let r = Math.max(sm(0.04, 0.16, wall), end); const d = hyp(x - 79, (z - 59) * 1.1), crag = 1 - sm(5.5, 12, d + N(x, z, 0.16, 12) * 3); h = Math.max(h, mix(floor, RISE.zima, crag)); if (d < 14) r = Math.max(r * (d > 6 ? 1 : 0), crag > 0.02 && d > 5.6 ? 1 : 0); return [h, r];
      }),
      fill: own(1, (w, add, rnd) => {
        add('castle', 77, 57, 0, 3); for (let x = 50; x < 114; x += 2) put(w, add, x === 82 ? 'gate' : (x - 52) % 10 === 0 || x === 80 || x === 84 ? 'tower' : 'wall', x, 80, 2, 2); put(w, add, 'church', 90, 90, 3, 3); put(w, add, 'townhall', 72, 88, 3); put(w, add, 'barracks', 92, 73, 4, 2); put(w, add, 'blacksmith', 68, 74, 3, 2);
        for (let z = 85; z < 112; z += 3) for (let x = 58; x < 106; x += 3) if (Math.abs(x - 82) > 2 && rnd() > 0.35) put(w, add, 'house', x + (rnd() * 2 | 0), z, 2, 1 + (rnd() * 3 | 0)); for (let k = 0; k < 30; k++) put(w, add, 'house', 66 + (rnd() * 32 | 0), 68 + (rnd() * 9 | 0), 2, 2);
        woods(w, rnd, (x, z) => (z > 84 && z < 112 && Math.abs(x - 81) < 20 ? 0.05 : z < 80 ? 0.12 : 0.3));
      }),
    },
  },
  // оазис: дворец над прудом, плоские крыши, столовые горы вдали
  peski: {
    map: 'dunes', sky: 'sand', sun: [-0.62, 0.42, 0.45], haze: 0.85, keep: 2.3, far: { k: 0.8, mesa: true }, gap: [44, 0.34], cam: { p: [100, 11, 109], l: [74, 0, 57], fov: 43, R: 46, f: [80, 0, 80] },
    build: {
      terrain: ground((x, z) => {
        const a = x * 0.6 + z * 0.8, dune = Math.sin(a * 0.2 + N(x, z, 0.04, 6) * 9), d = hyp(x - 78, z - 62), calm = sm(24, 42, d); let h = 1.2 + calm * (dune * 1.3 + 1.3 + fbm(x * 0.03, z * 0.03, 2, 8) * 2) + (1 - sm(5, 12, hyp(x - 78, (z - 57) * 1.1))) * 2.6;
        const pool = 1 - sm(7, 11, hyp((x - 84) * 0.62, z - 86) + N(x, z, 0.12, 14) * 4); h = mix(h, -1.4, pool); let r = 0; for (const [X, Z, R, T] of [[38, 34, 13, 15], [20, 60, 9, 11], [58, 14, 10, 12], [116, 20, 15, 17], [142, 46, 10, 11], [92, 10, 7, 9], [128, 78, 5, 8]]) { const k = 1 - sm(R - 1.5, R + 1.2, hyp(x - X, z - Z) + N(x, z, 0.15, 30) * 7); if (k > r) { r = k; h = Math.max(h, 1 + k * T * (0.8 + 0.2 * Math.round(2 * fbm(x * 0.08, z * 0.08, 2, 31)))); } } return [h, r];
      }),
      fill: own(0, (w, add, rnd) => {
        add('castle', 76, 55, 0, 3); put(w, add, 'church', 63, 66, 3, 3); put(w, add, 'townhall', 88, 66, 3); put(w, add, 'market', 74, 72, 4, 3); put(w, add, 'academy', 92, 54, 4, 2); put(w, add, 'fountain', 80, 69, 2, 3); put(w, add, 'nomads', 106, 90, 4, 2); for (const [x, z] of [[54, 70], [60, 48], [98, 48], [102, 68], [66, 80]]) put(w, add, 'tower', x, z, 2, 2);
        for (let z = 44; z < 80; z += 2) for (let x = 54; x < 104; x += 2) { const d = hyp(x - 77, (z - 61) * 1.25); if (d > 9.5 && d < 25 && x % 8 && z % 8 !== 4 && rnd() > 0.14) put(w, add, 'house', x, z, 2, 1 + (rnd() * 3 | 0)); }
        woods(w, rnd, (x, z) => { const p = hyp((x - 84) * 0.62, z - 86); return p < 15 && p > 8 ? 0.4 : hyp(x - 78, z - 62) < 26 ? 0.05 : 0.004; });
      }),
    },
  },
  // белый город поднимается от гавани по склону
  sea: {
    map: 'sea', sea: 'coast', sky: 'gold', sun: [-0.72, 0.46, 0.42], haze: 0.5, keep: 1.8, peaks: 2, far: { k: 0.5 }, gap: [20, 0.5], cam: { p: [44, 11, 117], l: [73, 5, 62], fov: 44, R: 48, f: [74, 0, 82] },
    boats: [['tradeship', 56, 94, 1.0, 2], ['cog', 45, 92, 0.6, 2], ['fishboat', 63, 98, 2.2, 2], ['longship', 51, 85, 1.3, 2], ['fishboat', 60, 87, 0.2, 2]],
    build: {
      terrain: ground((x, z) => {
        const q = N(x, z, 0.06, 70) * 10, bay = hyp((x - 52) * 0.8, z - 98) - 21, s = Math.min(bay, 104 - z + (x - 70) * 0.16, (x - 34) * 0.9 + sm(80, 30, z) * 14) + q * 0.6, up = Math.max(0, s - 3), t = (up * 0.36) / 1.5, step = (Math.floor(t) + sm(0.55, 0.98, t - Math.floor(t))) * 1.5; let h = s < 0 ? -2 : mix(-2, 0.9, sm(0, 3, s)) + Math.min(13.5, step); const keep = 1 - sm(5.5, 9, hyp(x - 80, z - 60)); h = mix(h, 13.2, keep);
        const back = sm(46, 14, z) * sm(0, 10, s) * 12; const r = s > 8 && (z < 38 || x > 124) ? 1 : 0; return [h + back * (0.5 + fbm(x * 0.07, z * 0.07, 3, 4)), r];
      }),
      fill: own(2, (w, add, rnd) => {
        add('castle', 78, 58, 0, 3); put(w, add, 'church', 66, 70, 3, 3); put(w, add, 'townhall', 84, 78, 3); put(w, add, 'church', 100, 66, 3, 2); for (const [x, z] of [[62, 78], [90, 96], [54, 62], [104, 84]]) put(w, add, 'tower', x, z, 2, 2);
        for (let z = 46; z < 104; z += 2) for (let x = 44; x < 122; x += 2) if (hyp(x - 79, z - 59) > 7.5 && x % 10 && tilt(w, x, z, 2) < 2.2 && rnd() > (z < 60 ? 0.55 : 0.22)) put(w, add, 'house', x, z, 2, 1 + (rnd() * 3 | 0)); woods(w, rnd, (x, z) => (z < 56 ? 0.3 : 0.1));
      }),
    },
  },
  // форт и хижины у лагуны, над островом курится вулкан
  isles: {
    map: 'isles', sea: 'isles', view: (v) => { v.crags = v.crags.filter((c) => Math.hypot(c.x - 98, c.z - 40) > 19); }, sky: 'day', sun: [-0.6, 0.62, 0.45], haze: 0.5, keep: 2.1, peaks: 2, far: { k: 0.4 }, gap: [20, 0.5], cam: { p: [47, 8.6, 109], l: [72, 1.8, 67], fov: 46, R: 48, f: [76, 0, 84] },
    boats: [['longship', 53, 92, 1.0, 1], ['fishboat', 60, 93, 2.4, 1], ['tradeship', 47, 82, 0.6, 1], ['cog', 40, 72, 0.7, 1]],
    build: {
      terrain: ground((x, z) => {
        const q = N(x, z, 0.08, 70) * 11, main = 30 - hyp((x - 92) * 0.72, z - 60) + q, spit = 9.5 - hyp((x - 70) * 0.9, z - 76) + q * 0.35, s = Math.max(main, spit, 8 - hyp(x - 34, z - 42) + q * 0.6, 6 - hyp(x - 48, z - 24) + q * 0.6, 7 - hyp(x - 126, z - 98) + q * 0.6); let h = mix(-2, 0.75, sm(-2, 3, s)) + sm(3, 14, s) * 1.6;
        const v = hyp(x - 98, z - 40) + N(x, z, 0.12, 33) * 4, cone = Math.max(0, 1 - v / 27); let r = 0; if (main > 6 && cone > 0) { const rise = 36 * cone ** 1.45 * (0.85 + 0.3 * fbm(x * 0.13, z * 0.13, 3, 34)), pit = (1 - sm(2.2, 5.4, v)) * 9; h += rise - pit; r = cone > 0.36 ? 1 : 0; } h = mix(h, 2.0, 1 - sm(4, 8, hyp(x - 70, z - 75))); return [h, r];
      }),
      fill: own(1, (w, add, rnd) => {
        add('castle', 68, 73, 0, 3); put(w, add, 'church', 86, 76, 3, 3); put(w, add, 'townhall', 78, 80, 3, 3); for (const [x, z] of [[60, 80], [98, 88], [33, 42]]) put(w, add, 'tower', x, z, 2, 2);
        for (let z = 60; z < 96; z += 3) for (let x = 60; x < 122; x += 3) if (hyp(x - 70, z - 75) > 7 && w.map.height[z * (w.n + 1) + x] < 2.9 && tilt(w, x, z, 2) < 1 && rnd() > 0.35) put(w, add, 'house', x + (rnd() * 2 | 0), z, 2, 1 + (rnd() * 3 | 0));
        woods(w, rnd, (x, z) => (hyp(x - 70, z - 75) < 9 ? 0.03 : w.map.height[z * (w.n + 1) + x] > 2.6 ? 0.42 : 0.2));
      }),
    },
  },
};
