// Кадры для экранов: сцены четырёх краёв и рельефная карта всего королевства.
import * as THREE from 'three';
import { stage } from './stage.js';
import { REALM } from './realm.js';
import { GAPS, RISE, ROOM, SCENES } from './scenes.js';

const shoot = (S, pose, n = 14) => { for (let i = 0; i < n; i++) { S.step(1 / 24); } S.frame(1 / 24, pose); S.frame(1 / 24, pose); return document.querySelector('canvas').toDataURL('image/jpeg', 0.95); };
const land = (opt, def) => async (cv, cam) => { const S = await stage(cv, opt); opt.prep?.(S); S.run(1); return { img: shoot(S, { R: 46, f: [70, 0, 76], ...def, ...cam }) }; };
const fleet = (S, list) => { for (const [t, x, z, dir, o = 0] of list) { const u = S.w.addUnit(t, o, x, z); u.dir = dir; } };
/** Портрет героя для выбора кампании: герой справа на поле перед городом. who: [кто, сдвиг вбок, сдвиг вперёд, поворот]. */
const face = ({ scene, at: [HX, HZ] = [91, 105], ...own }, who, { side = 1.25, back = 4.7, up = 0.8, aim = 0.5, ...def } = {}) => async (cv, cam) => {
  const { cam: _c, boats, ...base } = SCENES[scene] ?? {}, opt = { ...base, ...own }; RISE.zima = 6; ROOM.splice(0, 3, HX, HZ, 9); GAPS.splice(0, 9, [HX - side, HZ + back, 77, 58, 34, 0.14]);
  const S = await stage(cv, opt); fleet(S, boats ?? []); S.v.crags = S.v.crags.filter((c) => Math.hypot(c.x - HX, c.z - HZ) > 5); const y = S.h(HX, HZ); S.v.crownB.add = () => {}; if (opt.mow) for (const g of S.v.terrain.grassMeshes) g.visible = false; for (const [t, dx, dz, dir = 0] of who) { const u = S.add(t, 0, HX + dx, HZ + dz); u.dir = dir; u.hold = true; if (['vlada', 'anton', 'andrey', 'yaroslava'].includes(t)) S.w.players[0].champs.push({ id: t, xp: 0, bonus: 0, skills: [] }); }
  S.w.recount(); S.run(1.5); const pose = { p: [HX - side - 0.15, y + up, HZ + back], l: [HX - side, y + aim, HZ], fov: 34, R: 24, f: [HX, 0, HZ - 6], ...def, ...def.at?.(HX, y, HZ), ...cam };
  if (opt.fire) { const [a, b] = opt.fire, q = new THREE.PointLight(0xff8a35, 16, 14, 1.4); q.position.set(HX + a, y + 0.9, HZ + b); S.v.scene.add(q) }
  return { img: shoot(S, pose, 14) };
};
/** Золотая корона на камне: знак игры для иконки. */
function crownOnStone(S, x, z) {
  const y = S.h(x, z), g = new THREE.Group(), M = (c, r, m, e = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, emissive: c, emissiveIntensity: e }), gold = M('#f7b32b', 0.34, 0.25, 0.1), deep = M('#c9781a', 0.5, 0.2, 0.05), put = (geo, mat, ...p) => { const q = new THREE.Mesh(geo, mat); q.position.set(...p); q.castShadow = q.receiveShadow = true; g.add(q); return q; };
  const rock = new THREE.IcosahedronGeometry(1, 2), P = rock.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const k = 0.9 + 0.2 * Math.abs(Math.sin(v.x * 5.1 + v.y * 3.7) * Math.cos(v.z * 4.3 - v.y * 2.1)); v.multiplyScalar(k); v.y = Math.min(v.y * 0.72, 0.5); P.setXYZ(i, v.x * 1.12, v.y, v.z); } rock.computeVertexNormals(); const stone = M('#8d929c', 0.95, 0); stone.flatShading = true; put(rock, stone, 0, 0.35, 0);
  // обруч расходится кверху, пять зубцов с шарами, между ними зубцы пониже
  const N = 120, R = (h) => 0.62 + h * 0.2, top = (a) => { const k = (a / (Math.PI * 2)) * 5, f = Math.abs((k % 1) - 0.5) * 2; return 0.34 + 0.5 * f ** 1.5 + 0.14 * Math.max(0, 1 - f * 5); }, pos = [], idx = []; for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2, t = top(a); for (const [h, r] of [[0, 0], [t, 0], [t, -0.07], [0, -0.07]]) { const q = R(h) + r; pos.push(Math.sin(a) * q, h, Math.cos(a) * q); } if (i < N) for (let j = 0; j < 4; j++) { const A = i * 4 + j, B = i * 4 + ((j + 1) % 4), C = A + 4, D = B + 4; idx.push(A, C, B, B, C, D); } }
  const band = new THREE.BufferGeometry(); band.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); band.setIndex(idx); const flat = band.toNonIndexed(); flat.computeVertexNormals(); gold.side = THREE.DoubleSide; const Y = 0.84; put(flat, gold, 0, Y, 0); for (const [h, r] of [[0.02, 0.055], [0.3, 0.036]]) put(new THREE.TorusGeometry(R(h), r, 10, 64).rotateX(Math.PI / 2), h < 0.1 ? gold : deep, 0, Y + h, 0);
  put(new THREE.SphereGeometry(0.58, 32, 16, 0, 6.3, 0, Math.PI / 2).scale(1, 0.75, 1), M('#a3182f', 0.85, 0, 0.12), 0, Y + 0.05, 0); const gems = ['#2f7bff', '#e0243f', '#22b866']; for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, q = R(0.16) + 0.02; const big = i % 2 === 0, s = put(new THREE.IcosahedronGeometry(big ? 0.1 : 0.07, 1).scale(1, 1.15, 0.6), M(gems[i % 3], 0.15, 0, 0.35), Math.sin(a) * q, Y + 0.16, Math.cos(a) * q); s.rotation.y = a; if (big) put(new THREE.SphereGeometry(0.095, 20, 14), gold, Math.sin(a) * (R(0.86)), Y + 0.9, Math.cos(a) * R(0.86)); }
  g.position.set(x, y, z); g.rotation.y = 0.12; S.v.scene.add(g); return y;
}
/** Побочные персонажи энциклопедии: кто, в каком краю стоит и чем этот край отличается. */
const LANDS = {
  brod: { map: 'valley', sky: 'gold', hills: true, at: [82.5, 105], keep: 1.3, trees: 0.35, sun: [-0.55, 0.42, 0.75] },
  dusk: { map: 'valley', sky: 'dusk', hills: true, at: [82.5, 105], keep: 1.3, trees: 0.6, sun: [-0.6, 0.35, 0.7] },
  ozera: { scene: 'ozera', at: [88, 114], keep: 1.6, mow: true, sun: [-0.4, 0.5, 0.8] },
  peski: { scene: 'peski', at: [86, 104], keep: 1.9, sun: [-0.6, 0.45, 0.7] },
  zima: { scene: 'zima', at: [80, 104], keep: 1.15, mow: true, sun: [-0.35, 0.6, 0.8] },
  noch: { scene: 'zima', at: [80, 104], keep: 1.15, mow: true, exp: 0.3, fire: [0.7, 0.7], sun: [-0.45, 0.6, 0.6] },
};
export const CAST = { ostromir: 'brod', stefania: 'peski', rogvold: 'ozera', elder: 'brod', zhdan: 'dusk', savva: 'brod', agafya: 'dusk', luka: 'ozera', elisey: 'brod', seer: 'ozera', gorazd: 'peski', clerk: 'zima', wedge: 'zima', monday: 'zima', sreda: 'ozera', chetverg: 'zima', rzha: 'zima', morok: 'noch', keeper: 'peski', vepr: 'dusk', korshun: 'peski', grishka: 'ozera', hmar: 'dusk' };
const cast = (id) => (cv, cam) => face({ ...LANDS[CAST[id]], pack: '/tools/film/cast-pack/', role: id }, [['vlada', 0, 0, -0.25]])(cv, cam);
export const STILLS = {
  ...Object.fromEntries(Object.keys(CAST).map((k) => ['c-' + k, cast(k)])),
  'c-tort': face({ ...LANDS.peski }, [['tort', 0, 0, -0.15]], { up: 0.62, aim: 0.36, back: 3.4, side: 0.9 }),
  'c-cats': face({ ...LANDS.ozera }, [['blackcat', -0.32, 0, 0.1], ['blackcat', 0.4, -0.25, -0.5]], { up: 0.5, aim: 0.3, back: 3, side: 0.8 }),
  vlada: face({ map: 'valley', sky: 'gold', hills: true, at: [82.5, 105], keep: 1.3, trees: 0.35, sun: [-0.55, 0.42, 0.75] }, [['vlada', 0, 0, -0.25]]),
  anton: face({ scene: 'ozera', at: [88, 114], keep: 1.6, mow: true, sun: [-0.4, 0.5, 0.8] }, [['anton', 0, 0, -0.3]]),
  andrey: face({ scene: 'peski', at: [86, 104], keep: 1.9, sun: [-0.6, 0.45, 0.7] }, [['andrey', 0, 0, -0.25]]),
  yaroslava: face({ scene: 'zima', at: [80, 104], keep: 1.15, mow: true, sun: [-0.35, 0.6, 0.8] }, [['yaroslava', 0, 0, -0.3]]),
  night: face({ scene: 'zima', at: [80, 104], keep: 1.15, mow: true, exp: 0.26, fire: [0.2, 2.5], sun: [-0.45, 0.6, 0.6] }, [['vlada', -1.65, 0, 0], ['anton', -0.45, -0.7, -0.1], ['andrey', 0.85, -0.7, -0.2], ['yaroslava', 2, 0, -0.35]], { side: 1, back: 6.4, up: 1, aim: 0.62 }),
  // обложка и иконка для Яндекс Игр (tools/film/promo.cjs): постановочные кадры, не снимки игры
  cover: face({ map: 'valley', sky: 'gold', hills: true, at: [82.5, 105], keep: 1.75, trees: 0.3, sun: [-0.55, 0.42, 0.75] }, [['yaroslava', -1.5, -0.1, 0.3], ['vlada', -0.45, 0.2, 0.25], ['andrey', 0.75, -0.1, 0.2], ['blackcat', -2.15, 0.25, 0.35]], { at: (x, y, z) => ({ p: [x + 1.05, y + 0.62, z + 4.1], l: [x - 0.05, y + 1.12, z] }), fov: 42 }),
  icon: async (cv, cam) => { const HX = 82.5, HZ = 105; ROOM.splice(0, 3, HX, HZ, 9); const S = await stage(cv, { map: 'valley', sky: 'gold', hills: true, keep: 1.7, trees: 0.25, sun: [-0.55, 0.5, 0.75] }); const y = crownOnStone(S, HX, HZ); S.v.crags = S.v.crags.filter((c) => Math.hypot(c.x - HX, c.z - HZ) > 6); S.run(0.5); return { img: shoot(S, { p: [HX + 1.1, y + 1.25, HZ + 4.9], l: [HX, y + 1.55, HZ], fov: 33, R: 24, f: [HX, 0, HZ - 6], ...cam }, 4) }; },
  // виды свободной игры (верх замка выше голов четырёх героев, которые стоят на экране посередине): у каждой карты своя местность, свой город и свой ракурс
  brod: land({ map: 'valley', sky: 'day', hills: true, keep: 1.9, sun: [-0.7, 0.5, 0.35] }, { p: [45, 10, 97], l: [74.5, 4.6, 55], fov: 42 }),
  ...Object.fromEntries(Object.entries(SCENES).map(([k, { cam, ...opt }]) => [k, (cv, c) => { ROOM[2] = 0; RISE.zima = 11.2; GAPS.splice(0, 9, [cam.p[0], cam.p[2], cam.l[0], cam.l[2], ...opt.gap]); return land({ ...opt, prep: (S) => fleet(S, opt.boats ?? []) }, cam)(cv, c); }])),
  // поход на Красный замок: синее войско на закате
  pohod: land({ map: 'lakes', sky: 'dusk', owner: 1, prep: (S) => { const T = Math.PI; for (const x of [62, 81, 100]) { S.block('swordsman', 0, x, 113, 13, 3, T); S.block('spearman', 0, x, 117.5, 13, 4, T); S.block('archer', 0, x, 122, 12, 2, T); } S.block('cavalry', 0, 92, 128, 7, 3, T, 1.5); S.block('catapult', 0, 74, 127, 3, 1, T, 6); for (const u of S.w.units) S.w.give(u, { t: 'move', x: u.x, z: u.z - 20 }); } }, { p: [106, 4.2, 134], l: [74, 7, 88], fov: 38, R: 38, f: [88, 0, 116] }),
  realm: async (cv, cam) => {
    const S = await stage(cv, REALM.opt); const pose = { p: [88, 74, 186], l: [88, -4, 92], fov: 32, R: 96, f: [88, 0, 88], ...cam }; const img = shoot(S, pose, 3);
    return { img, pins: REALM.stops.map(([x, y]) => { const [X, Z] = REALM.at(x, y), v = new THREE.Vector3(X, Math.max(0, S.h(X, Z)), Z).project(S.v.cam); return [+((v.x + 1) * 50).toFixed(2), +((1 - v.y) * 50).toFixed(2)]; }) };
  },
};
