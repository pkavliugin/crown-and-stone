// Кадры для экранов: сцены четырёх краёв и рельефная карта всего королевства.
import * as THREE from 'three';
import { stage } from './stage.js';
import { REALM } from './realm.js';

const shoot = (S, pose, n = 14) => { for (let i = 0; i < n; i++) { S.step(1 / 24); } S.frame(1 / 24, pose); S.frame(1 / 24, pose); return document.querySelector('canvas').toDataURL('image/jpeg', 0.95); };
const land = (opt, def) => async (cv, cam) => { const S = await stage(cv, opt); opt.prep?.(S); S.run(1); return { img: shoot(S, { R: 46, f: [70, 0, 76], ...def, ...cam }) }; };
const fleet = (S, list) => { for (const [t, x, z, dir, o = 0] of list) { const u = S.w.addUnit(t, o, x, z); u.dir = dir; } };
/** Портрет героя для выбора кампании: герой справа на поле перед городом. who: [кто, сдвиг вбок, сдвиг вперёд, поворот]. */
const HX = 91, HZ = 105;
const face = (opt, who, { side = 1.25, back = 4.7, up = 0.8, aim = 0.5, ...def } = {}) => async (cv, cam) => {
  const S = await stage(cv, opt), y = S.h(HX, HZ); S.v.crownB.add = () => {}; if (opt.mow) for (const g of S.v.terrain.grassMeshes) g.visible = false; for (const [t, dx, dz, dir = 0] of who) { const u = S.add(t, 0, HX + dx, HZ + dz); u.dir = dir; u.hold = true; if (['vlada', 'anton', 'andrey', 'yaroslava'].includes(t)) S.w.players[0].champs.push({ id: t, xp: 0, bonus: 0, skills: [] }); }
  S.w.recount(); S.run(1.5); const pose = { p: [HX - side - 0.15, y + up, HZ + back], l: [HX - side, y + aim, HZ], fov: 34, R: 24, f: [HX, 0, HZ - 6], ...def, ...cam };
  if (opt.fire) { const [a, b] = opt.fire, q = new THREE.PointLight(0xff8a35, 16, 14, 1.4); q.position.set(HX + a, y + 0.9, HZ + b); S.v.scene.add(q) }
  return { img: shoot(S, pose, 14) };
};
export const STILLS = {
  vlada: face({ map: 'valley', sky: 'gold', sun: [-0.55, 0.42, 0.75] }, [['vlada', 0, 0, -0.25]]),
  anton: face({ map: 'lakes', sky: 'dusk', sun: [-0.7, 0.36, 0.6] }, [['anton', 0, 0, -0.3]]),
  andrey: face({ map: 'dunes', sky: 'sand', trees: 0.25, sun: [-0.6, 0.45, 0.7] }, [['andrey', 0, 0, -0.25]]),
  yaroslava: face({ map: 'passes', sky: 'frost', mow: true, sun: [-0.75, 0.3, 0.6] }, [['yaroslava', 0, 0, -0.3]]),
  night: face({ map: 'passes', sky: 'frost', owner: 3, mow: true, exp: 0.26, fire: [0.2, 2.5], sun: [-0.6, 0.35, 0.5] }, [['vlada', -1.65, 0, 0], ['anton', -0.45, -0.7, -0.1], ['andrey', 0.85, -0.7, -0.2], ['yaroslava', 2, 0, -0.35]], { side: 1, back: 6.4, up: 1, aim: 0.62 }),
  brod: land({ map: 'valley', sky: 'day', sun: [-0.7, 0.5, 0.35] }, { p: [27, 6, 131], l: [66, 8, 70], fov: 38 }),
  ozera: land({ map: 'lakes', sky: 'dusk', owner: 1 }, { p: [40, 7, 108], l: [78, 9, 60], fov: 38 }),
  peski: land({ map: 'dunes', sky: 'sand', owner: 2, trees: 0.16, sun: [0.6, 0.4, -0.5] }, { p: [34, 6, 116], l: [74, 8, 60], fov: 38 }),
  zima: land({ map: 'passes', sky: 'frost', owner: 3, sun: [0.75, 0.3, -0.35] }, { p: [40, 8, 104], l: [78, 9, 60], fov: 38 }),
  // морские карты: город у гавани и острова
  sea: land({ map: 'valley', sea: 'coast', haze: 0.55, sky: 'gold', sun: [-0.75, 0.42, 0.2], prep: (S) => fleet(S, [['cog', 47, 101, 1.1], ['tradeship', 57, 104, 1.9], ['cog', 37, 88, 0.8], ['longship', 45, 108, 0.9], ['longship', 32, 78, 0.5], ['tradeship', 27, 62, 0.4], ['cog', 74, 99, 1.6], ['fishboat', 66, 100, 2.4]]) }, { p: [25, 14, 124], l: [66, 3, 76], fov: 39 }),
  isles: land({ map: 'dunes', sea: 'isles', haze: 0.55, trees: 0.4, owner: 2, sky: 'gold', sun: [-0.7, 0.5, 0.3], prep: (S) => fleet(S, [['cog', 45, 97, 1.2, 2], ['tradeship', 40, 82, 0.6, 2], ['longship', 52, 105, 0.9, 2], ['cog', 36, 70, 0.4, 2], ['cog', 62, 100, 1.5, 2], ['transport', 44, 60, 0.3, 2], ['longship', 33, 88, 0.8, 2]]) }, { p: [29, 15, 123], l: [67, 2, 72], fov: 40 }),
  // поход на Красный замок: синее войско на закате
  pohod: land({ map: 'lakes', sky: 'dusk', owner: 1, prep: (S) => { const T = Math.PI; for (const x of [62, 81, 100]) { S.block('swordsman', 0, x, 113, 13, 3, T); S.block('spearman', 0, x, 117.5, 13, 4, T); S.block('archer', 0, x, 122, 12, 2, T); } S.block('cavalry', 0, 92, 128, 7, 3, T, 1.5); S.block('catapult', 0, 74, 127, 3, 1, T, 6); for (const u of S.w.units) S.w.give(u, { t: 'move', x: u.x, z: u.z - 20 }); } }, { p: [106, 4.2, 134], l: [74, 7, 88], fov: 38, R: 38, f: [88, 0, 116] }),
  realm: async (cv, cam) => {
    const S = await stage(cv, REALM.opt); const pose = { p: [88, 74, 186], l: [88, -4, 92], fov: 32, R: 96, f: [88, 0, 88], ...cam }; const img = shoot(S, pose, 3);
    return { img, pins: REALM.stops.map(([x, y]) => { const [X, Z] = REALM.at(x, y), v = new THREE.Vector3(X, Math.max(0, S.h(X, Z)), Z).project(S.v.cam); return [+((v.x + 1) * 50).toFixed(2), +((1 - v.y) * 50).toFixed(2)]; }) };
  },
};
