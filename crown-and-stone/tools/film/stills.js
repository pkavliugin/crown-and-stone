// Кадры для экранов: сцены четырёх краёв и рельефная карта всего королевства.
import * as THREE from 'three';
import { stage } from './stage.js';
import { REALM } from './realm.js';

const shoot = (S, pose, n = 14) => { for (let i = 0; i < n; i++) { S.step(1 / 24); } S.frame(1 / 24, pose); S.frame(1 / 24, pose); return document.querySelector('canvas').toDataURL('image/jpeg', 0.95); };
const land = (opt, def) => async (cv, cam) => { const S = await stage(cv, opt); opt.prep?.(S); S.run(1); return { img: shoot(S, { R: 46, f: [70, 0, 76], ...def, ...cam }) }; };
export const STILLS = {
  brod: land({ map: 'valley', sky: 'day', sun: [-0.7, 0.5, 0.35] }, { p: [27, 6, 131], l: [66, 8, 70], fov: 38 }),
  ozera: land({ map: 'lakes', sky: 'dusk', owner: 1 }, { p: [40, 7, 108], l: [78, 9, 60], fov: 38 }),
  peski: land({ map: 'dunes', sky: 'sand', owner: 2, trees: 0.16, sun: [0.6, 0.4, -0.5] }, { p: [34, 6, 116], l: [74, 8, 60], fov: 38 }),
  zima: land({ map: 'passes', sky: 'frost', owner: 3, sun: [0.75, 0.3, -0.35] }, { p: [40, 8, 104], l: [78, 9, 60], fov: 38 }),
  // поход на Красный замок: синее войско на закате
  pohod: land({ map: 'lakes', sky: 'dusk', owner: 1, prep: (S) => { const T = Math.PI; for (const x of [62, 81, 100]) { S.block('swordsman', 0, x, 113, 13, 3, T); S.block('spearman', 0, x, 117.5, 13, 4, T); S.block('archer', 0, x, 122, 12, 2, T); } S.block('cavalry', 0, 92, 128, 7, 3, T, 1.5); S.block('catapult', 0, 74, 127, 3, 1, T, 6); for (const u of S.w.units) S.w.give(u, { t: 'move', x: u.x, z: u.z - 20 }); } }, { p: [106, 4.2, 134], l: [74, 7, 88], fov: 38, R: 38, f: [88, 0, 116] }),
  realm: async (cv, cam) => {
    const S = await stage(cv, REALM.opt); const pose = { p: [88, 74, 186], l: [88, -4, 92], fov: 32, R: 96, f: [88, 0, 88], ...cam }; const img = shoot(S, pose, 3);
    return { img, pins: REALM.stops.map(([x, y]) => { const [X, Z] = REALM.at(x, y), v = new THREE.Vector3(X, Math.max(0, S.h(X, Z)), Z).project(S.v.cam); return [+((v.x + 1) * 50).toFixed(2), +((1 - v.y) * 50).toFixed(2)]; }) };
  },
};
