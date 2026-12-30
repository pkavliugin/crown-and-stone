// Собирает игровой набор моделей из пакетов KayKit (CC0) в один компактный файл.
//   npm pack @nice2dev/assets-3d-games && tar xzf nice2dev-assets-3d-games-*.tgz
//   node tools/build-assets.mjs ./package/files
//
// Все атласы KayKit состоят из простых градиентов, поэтому цвет переносится в вершины,
// а командный цвет помечается маской (alpha). Анимации запекаются в матрицы костей.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { NodeIO } from '@gltf-transform/core';
import { KHRMeshQuantization } from '@gltf-transform/extensions';
import { MeshoptSimplifier } from 'meshoptimizer';

const SRC = process.argv[2];
if (!SRC) throw new Error('Укажите путь к папке files пакета @nice2dev/assets-3d-games');
/** Второй параметр: собрать ещё и побочных персонажей для портретов энциклопедии. Такой набор нужен только для съёмки и в игру не попадает. */
const CAST = process.argv[3], OUT = CAST ? path.resolve(CAST) : path.resolve(import.meta.dirname, '../public/assets');
const FPS = 20;
await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions([KHRMeshQuantization]);

// ---------- атласы ----------
const atlasCache = new Map();
// Ячейки атласа (ряд*8+колонка), которые красятся в цвет игрока.
const TEAM_CELLS = {
  hexagons_medieval: [24],
  knight_texture: [8, 18],
  ranger_texture: [8, 17],
  rogue_texture: [8, 9, 17, 18],
  weapons_bits_texture: [18, 24],
  barbarian_texture: [], forest_texture: [], resource_bits_texture: [],
};
async function atlas(file) {
  if (!atlasCache.has(file)) {
    const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    atlasCache.set(file, { data, w: info.width, h: info.height, key: path.basename(file, '.png') });
  }
  return atlasCache.get(file);
}
/** dye: ячейка атласа → [верх, низ] нового градиента или 'team'. Так одна модель становится разными героями. */
function sample(a, u, v, dye) {
  u -= Math.floor(u); v -= Math.floor(v);
  const x = Math.min(a.w - 1, (u * a.w) | 0), y = Math.min(a.h - 1, (v * a.h) | 0);
  const o = (y * a.w + x) * 3;
  const c = [a.data[o] / 255, a.data[o + 1] / 255, a.data[o + 2] / 255, 0];
  const cell = ((v * 4) | 0) * 8 + ((u * 8) | 0);
  const d = dye?.[cell]; if (Array.isArray(d)) { const f = (v * 4) % 1; return [...d[0].map((q, i) => q + (d[1][i] - q) * f), 0]; }
  if (d === 'team' || (!dye && TEAM_CELLS[a.key]?.includes(cell))) {
    const f = (v * 4) % 1; // 0 = светлый верх градиента
    const b = 1.0 - 0.62 * f;
    return [b, b, b, 1];
  }
  return c;
}

// ---------- чтение геометрии ----------
/** @returns список частей {name, pivot, pos[], nor[], col[], idx[], joints, weights} */
async function readModel(rel, dye) {
  const file = path.join(SRC, rel);
  const doc = await io.read(file);
  const root = doc.getRoot();
  const parts = [];
  const visit = async (node, parentPivot) => {
    const t = node.getTranslation();
    const pivot = [parentPivot[0] + t[0], parentPivot[1] + t[1], parentPivot[2] + t[2]];
    const mesh = node.getMesh();
    if (mesh) for (const prim of mesh.listPrimitives()) {
      const tex = prim.getMaterial()?.getBaseColorTexture();
      const uri = tex?.getURI() || root.listTextures()[0].getURI();
      const a = await atlas(path.resolve(path.dirname(file), uri));
      const P = prim.getAttribute('POSITION'), N = prim.getAttribute('NORMAL'), T = prim.getAttribute('TEXCOORD_0');
      const J = prim.getAttribute('JOINTS_0'), W = prim.getAttribute('WEIGHTS_0');
      const skin = node.getSkin();
      const part = { name: node.getName(), pivot, pos: [], nor: [], col: [], joints: [], weights: [], idx: Array.from(prim.getIndices().getArray()), skin };
      const e = [];
      for (let i = 0; i < P.getCount(); i++) {
        part.pos.push(...P.getElement(i, e).slice(0, 3));
        part.nor.push(...N.getElement(i, e).slice(0, 3));
        const uv = T.getElement(i, e); part.col.push(...sample(a, uv[0], uv[1], dye));
        if (J) {
          const names = skin.listJoints().map((j) => j.getName());
          part.joints.push(...J.getElement(i, e).slice(0, 4).map((k) => names[k]));
          part.weights.push(...W.getElement(i, e).slice(0, 4));
        }
      }
      parts.push(part);
    }
    for (const c of node.listChildren()) await visit(c, mesh || node.getSkin() ? pivot : parentPivot);
  };
  // корневой узел масштабирует модель в метры, его масштаб нам не нужен
  const scene = root.listScenes()[0];
  for (const top of scene.listChildren()) {
    const s = top.getScale()[0];
    for (const c of top.listChildren()) await visit(c, [0, 0, 0]);
    parts.rootScale = s;
  }
  return parts;
}

/** Сварка одинаковых вершин и упрощение. */
function optimize(part, ratio = 1, err = 0.02) {
  const n = part.pos.length / 3, map = new Map(), remap = new Uint32Array(n);
  const out = { name: part.name, pivot: part.pivot, pos: [], nor: [], col: [], joints: [], weights: [], tool: [] };
  for (let i = 0; i < n; i++) {
    const k = [part.pos.slice(i * 3, i * 3 + 3).map((v) => v.toFixed(4)), part.nor.slice(i * 3, i * 3 + 3).map((v) => v.toFixed(1)),
      part.col.slice(i * 4, i * 4 + 4).map((v) => v.toFixed(2)), part.tool?.[i] ?? 0,
      part.joints.slice(i * 4, i * 4 + 4), part.weights.slice(i * 4, i * 4 + 4).map((v) => v.toFixed(2))].join();
    let j = map.get(k);
    if (j === undefined) {
      j = out.pos.length / 3; map.set(k, j);
      out.pos.push(...part.pos.slice(i * 3, i * 3 + 3)); out.nor.push(...part.nor.slice(i * 3, i * 3 + 3)); out.col.push(...part.col.slice(i * 4, i * 4 + 4));
      if (part.joints.length) { out.joints.push(...part.joints.slice(i * 4, i * 4 + 4)); out.weights.push(...part.weights.slice(i * 4, i * 4 + 4)); }
      out.tool.push(part.tool?.[i] ?? 0);
    }
    remap[i] = j;
  }
  let idx = Uint32Array.from(part.idx, (i) => remap[i]);
  if (ratio < 1) {
    const vc = out.pos.length / 3, attr = new Float32Array(vc * 7);
    for (let i = 0; i < vc; i++) { attr.set(out.nor.slice(i * 3, i * 3 + 3), i * 7); attr.set(out.col.slice(i * 4, i * 4 + 4), i * 7 + 3); }
    // Скелетные меши упрощаем по костям, чтобы вершины разных костей не склеивались в шипы.
    const groups = new Map();
    for (let t = 0; t < idx.length; t += 3) {
      let key = 0;
      if (out.joints.length) { const w = new Map(); for (let k = 0; k < 3; k++) for (let q = 0; q < 4; q++) { const o = idx[t + k] * 4 + q; w.set(out.joints[o], (w.get(out.joints[o]) ?? 0) + out.weights[o]); } key = [...w].sort((a, b) => b[1] - a[1])[0][0]; }
      if (!groups.has(key)) groups.set(key, []); groups.get(key).push(idx[t], idx[t + 1], idx[t + 2]);
    }
    const P = new Float32Array(out.pos), res = [];
    for (const g of groups.values()) {
      const [r] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(g), P, 3, attr, 7, [0.25, 0.25, 0.25, 0.6, 0.6, 0.6, 1], null, Math.floor(g.length * ratio / 3) * 3, err, out.joints.length ? ['LockBorder'] : []);
      for (const i of r) res.push(i);
    }
    idx = Uint32Array.from(res);
  }
  // выкинуть неиспользуемые вершины
  const used = new Map(), f = { name: out.name, pivot: out.pivot, pos: [], nor: [], col: [], joints: [], weights: [], tool: [], idx: [] };
  for (const i of idx) {
    if (!used.has(i)) {
      used.set(i, used.size);
      f.pos.push(...out.pos.slice(i * 3, i * 3 + 3)); f.nor.push(...out.nor.slice(i * 3, i * 3 + 3)); f.col.push(...out.col.slice(i * 4, i * 4 + 4));
      if (out.joints.length) { f.joints.push(...out.joints.slice(i * 4, i * 4 + 4)); f.weights.push(...out.weights.slice(i * 4, i * 4 + 4)); }
      f.tool.push(out.tool[i]);
    }
    f.idx.push(used.get(i));
  }
  return f;
}

// ---------- упаковка ----------
const chunks = []; let offset = 0;
function put(typed) {
  const b = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength);
  const o = offset; chunks.push(b); offset += b.length;
  const pad = (4 - (offset % 4)) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); offset += pad; }
  return o;
}
function packGeo(p) {
  const n = p.pos.length / 3; let s = 0;
  for (const v of p.pos) s = Math.max(s, Math.abs(v));
  const pos = Int16Array.from(p.pos, (v) => Math.round((v / s) * 32767));
  const nor = Int8Array.from(p.nor, (v) => Math.round(Math.max(-1, Math.min(1, v)) * 127));
  const col = Uint8Array.from(p.col, (v) => Math.round(v * 255));
  const wide = n > 65535, idx = wide ? Uint32Array.from(p.idx) : Uint16Array.from(p.idx);
  return { n, i: p.idx.length, wide, scale: s, pivot: p.pivot.map((v) => +v.toFixed(4)), pos: put(pos), nor: put(nor), col: put(col), idx: put(idx) };
}

// ---------- статичные модели ----------
const H = 'kaykit-hexagon/', F = 'kaykit-forest/', R = 'kaykit-resources/', W = 'kaykit-weapons/';
const STATIC = {
  castle: H + 'building-castle', townhall: H + 'building-townhall', homeA: H + 'building-home-a', homeB: H + 'building-home-b',
  lumbermill: H + 'building-lumbermill', mine: H + 'building-mine', windmill: H + 'building-windmill', barracks: H + 'building-barracks',
  archery: H + 'building-archeryrange', stables: H + 'building-stables', workshop: H + 'building-workshop', blacksmith: H + 'building-blacksmith',
  market: H + 'building-market', church: H + 'building-church', tavern: H + 'building-tavern', towerA: H + 'building-tower-a', towerB: H + 'building-tower-b',
  watchtower: H + 'building-watchtower', tent: H + 'building-tent', well: H + 'building-well', grain: H + 'building-grain',
  stageA: H + 'building-stage-a', stageB: H + 'building-stage-b', stageC: H + 'building-stage-c', scaffolding: H + 'building-scaffolding', ruin: H + 'building-destroyed',
  wall: H + 'wall-straight', gate: H + 'wall-straight-gate', towerBase: H + 'building-tower-base',
  barrel: H + 'barrel', crate: H + 'crate-a-big', crateB: H + 'crate-b-big', sack: H + 'sack', haybale: H + 'haybale', wheelbarrow: H + 'wheelbarrow', weaponrack: H + 'weaponrack',
  target: H + 'target', banner: H + 'banner-accent', cart: H + 'cart-merchant-accent', trough: H + 'trough-long', fence: H + 'fence-wood-straight',
  lumber: H + 'resource-lumber', stonePile: H + 'resource-stone', arrow: H + 'projectile-arrow', boulder: H + 'projectile-catapult',
  lily: H + 'waterlily-a', reed: H + 'waterplant-c', reedB: H + 'waterplant-b',
  tree1a: F + 'tree-1-a', tree1b: F + 'tree-1-b', tree1c: F + 'tree-1-c', tree3a: F + 'tree-3-a', tree3c: F + 'tree-3-c',
  tree4a: F + 'tree-4-a', tree4b: F + 'tree-4-b', tree5a: F + 'tree-5-a', tree5b: F + 'tree-5-b', tree5c: F + 'tree-5-c', tree5e: F + 'tree-5-e', tree7a: F + 'tree-7-a', tree7b: F + 'tree-7-b',
  bare1a: F + 'tree-bare-1-a', bare1c: F + 'tree-bare-1-c', bare2a: F + 'tree-bare-2-a',
  bush1: F + 'bush-1-e', bush2: F + 'bush-1-f', bush3: F + 'bush-1-g',
  rock3a: F + 'rock-3-a', rock3g: F + 'rock-3-g', rock3m: F + 'rock-3-m', rock3r: F + 'rock-3-r', crag1: F + 'rock-1-j', crag2: F + 'rock-1-k', crag3: F + 'rock-1-l', crag4: F + 'rock-1-m',
  goldNuggets: R + 'gold-nuggets', goldLarge: R + 'gold-nugget-large', stoneChunks: R + 'stone-chunks-large', chest: R + 'gems-chest', logs: R + 'wood-log-a', basket: R + 'food-basket-a-berries',
  shipyard: H + 'building-shipyard', docks: H + 'building-docks', boat: H + 'boat', ship: H + 'ship-accent', horse: H + 'horse-accent',
  coins: R + 'money-coins-stack-medium', bricks: R + 'stone-bricks-stack-medium', planks: R + 'wood-planks-stack-medium', foodPile: R + 'food-pile-medium', goldBars: R + 'gold-bars-stack-medium',
};
const manifest = { fps: FPS, models: {}, units: {} };
let tris = 0;
for (const [name, rel] of Object.entries(STATIC)) {
  const parts = await readModel(rel + '.glb');
  const heavy = /^(logs|chest|stoneChunks|basket|planks|bricks|coins|foodPile)$/.test(name);
  manifest.models[name] = parts.map((p) => { const o = optimize(p, heavy ? 0.45 : 1); tris += o.idx.length / 3; return { name: o.name, ...packGeo(o) }; });
}

// ---------- скелет и анимации ----------
const loader = new GLTFLoader();
const loadRig = async (rel) => {
  const b = fs.readFileSync(path.join(SRC, rel)); return loader.parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '');
};
const clips = {};
let rigScene = null;
for (const f of ['combat-melee', 'combat-ranged', 'general', 'movement-basic', 'movement-advanced', 'simulation', 'tools']) {
  const g = await loadRig(`kaykit-animations/rig-medium-${f}.glb`);
  rigScene ??= g.scene;
  for (const c of g.animations) clips[c.name] = c;
}
const rigRoot = rigScene.getObjectByName('Rig_Medium');
const mixer = new THREE.AnimationMixer(rigScene);
const bone = (n) => rigScene.getObjectByName(n.replace(/\./g, ''));
const rest = new Map(); rigRoot.traverse((o) => rest.set(o, [o.position.clone(), o.quaternion.clone(), o.scale.clone()]));
function pose(clip, t) {
  mixer.stopAllAction();
  for (const [o, [p, q, s]] of rest) { o.position.copy(p); o.quaternion.copy(q); o.scale.copy(s); }
  const a = mixer.clipAction(clips[clip]); a.reset().play(); mixer.setTime(Math.min(t, clips[clip].duration - 1e-4));
}

async function bones(rel) {
  const doc = await io.read(path.join(SRC, rel)); const skin = doc.getRoot().listSkins()[0];
  const ibm = skin.getInverseBindMatrices();
  return skin.listJoints().map((j, i) => ({ name: j.getName(), ibm: new THREE.Matrix4().fromArray(ibm.getElement(i, [])) }));
}
const S = 0.47; // рост бойца примерно 1 клетка
const HEAD = 0.8; // чуть уменьшаем головы: пропорции ближе к взрослым

/** Простой меш для ручной сборки инструментов. */
function handMade(geo, color, team = 0) {
  geo = geo.index ? geo : geo; const g = geo; g.computeVertexNormals();
  const n = g.attributes.position.count;
  return { name: 'made', pivot: [0, 0, 0], pos: Array.from(g.attributes.position.array), nor: Array.from(g.attributes.normal.array),
    col: Array.from({ length: n }, () => [...color, team]).flat(), joints: [], weights: [], idx: g.index ? Array.from(g.index.array) : Array.from({ length: n }, (_, i) => i) };
}
const T = (g, x, y, z, rx = 0, ry = 0, rz = 0) => g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
const WOOD = [0.55, 0.36, 0.22], IRON = [0.5, 0.55, 0.6];
function merge(list) {
  const o = { name: 'm', pivot: [0, 0, 0], pos: [], nor: [], col: [], joints: [], weights: [], tool: [], idx: [] };
  for (const p of list) { const b = o.pos.length / 3; for (const k of ['pos', 'nor', 'col', 'joints', 'weights']) for (const v of p[k]) o[k].push(v);
    const n = p.pos.length / 3; for (let i = 0; i < n; i++) o.tool.push(p.toolId ?? 0); for (const i of p.idx) o.idx.push(i + b); }
  return o;
}
const pickaxe = () => merge([handMade(T(new THREE.CylinderGeometry(0.045, 0.055, 1.25, 6), 0, 0.35, 0), WOOD),
  handMade(T(new THREE.ConeGeometry(0.1, 0.55, 5), 0, 0.93, 0.27, Math.PI / 2 + 0.25), IRON), handMade(T(new THREE.ConeGeometry(0.1, 0.55, 5), 0, 0.93, -0.27, -Math.PI / 2 - 0.25), IRON)]);

/** Прикрепить жёсткую модель к кости-гнезду. */
function rigid(part, slot, toolId = 0, m = new THREE.Matrix4()) {
  const v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(m);
  const p = { ...part, pos: [...part.pos], nor: [...part.nor], joints: [], weights: [], toolId };
  for (let i = 0; i < p.pos.length / 3; i++) {
    v.fromArray(p.pos, i * 3).applyMatrix4(m).toArray(p.pos, i * 3); v.fromArray(p.nor, i * 3).applyMatrix3(nm).normalize().toArray(p.nor, i * 3);
    p.joints.push(slot, slot, slot, slot); p.weights.push(1, 0, 0, 0);
  }
  return p;
}
const weapon = async (n, ratio = 0.4) => { const p = (await readModel(n + '.glb'))[0]; return optimize(p, ratio, 0.05); };

/** Перекрасить туловище в накидку цвета игрока. */
function tabard(part, test) {
  const n = part.pos.length / 3;
  for (let i = 0; i < n; i++) {
    const j = part.joints[i * 4]; const y = part.pos[i * 3 + 1];
    if (test(j, y, part.col.slice(i * 4, i * 4 + 3), part.pos[i * 3], part.pos[i * 3 + 2])) {
      const l = part.col[i * 4] * 0.3 + part.col[i * 4 + 1] * 0.59 + part.col[i * 4 + 2] * 0.11; const b = Math.min(1, 0.45 + l * 0.75);
      part.col.splice(i * 4, 4, b, b, b, 1);
    }
  }
}

function emitUnit(name, geo, boneNames, clipDefs, sampleFrame) {
  const g = packGeo(geo);
  g.joints = put(Uint8Array.from(geo.joints, (j) => { const k = boneNames.indexOf(j); if (k < 0) throw new Error('нет кости ' + j); return k; }));
  const wt = Uint8Array.from(geo.weights, (w) => Math.round(w * 255));
  // Сумма весов обязана быть ровно 255: ошибка округления сдвигала вершины на долю мировой координаты.
  for (let i = 0; i < wt.length; i += 4) { let m = i, sum = 0; for (let q = i; q < i + 4; q++) { sum += wt[q]; if (wt[q] > wt[m]) m = q; } wt[m] += 255 - sum; }
  g.weights = put(wt);
  g.tool = put(Uint8Array.from(geo.tool));
  const B = boneNames.length, frames = [], anims = {};
  for (const [an, d] of Object.entries(clipDefs)) {
    const count = Math.max(2, Math.round(d.dur * FPS) + (d.loop ? 0 : 1));
    anims[an] = { start: frames.length, count, dur: +d.dur.toFixed(3), loop: !!d.loop, hit: d.hit ?? 0.5 };
    for (let f = 0; f < count; f++) frames.push(sampleFrame(d, (f / FPS)));
  }
  const data = new Uint16Array(frames.length * B * 12);
  frames.forEach((ms, f) => ms.forEach((m, b) => { const e = m.elements, o = (f * B + b) * 12;
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) data[o + r * 4 + c] = THREE.DataUtils.toHalfFloat(e[c * 4 + r]); }));
  manifest.units[name] = { geo: g, bones: B, frames: frames.length, tex: put(data), anims };
  console.log(name, 'tri', geo.idx.length / 3, 'frames', frames.length, 'bones', B);
}
const c = (clip, o = {}) => ({ clip, loop: true, dur: (o.to ?? clips[clip].duration) - (o.from ?? 0), from: 0, ...o });

async function humanoid(name, file, { drop = [], ratio = 0.33, items = [], anims, paint, dye }) {
  const bs = await bones(file); let parts = (await readModel(file, dye)).filter((p) => !drop.some((d) => p.name.includes(d)));
  parts = parts.map((p) => ({ ...p, tool: undefined })); if (paint) parts.forEach(paint);
  const body = optimize(merge(parts), ratio, 0.03);
  const geo = merge([body, ...items]); // tool-id из items
  const names = [...bs.map((b) => b.name), 'R', 'L', 'back'];
  emitUnit(name, geo, names, anims, (d, t) => {
    pose(d.clip, d.from + t * (d.rate ?? 1));
    bone('head').scale.setScalar(HEAD); d.fix?.(t); rigRoot.updateWorldMatrix(true, true);
    const inv = new THREE.Matrix4().makeScale(S, S, S).multiply(rigRoot.matrixWorld.clone().invert());
    const out = bs.map((b) => inv.clone().multiply(bone(b.name).matrixWorld).multiply(b.ibm));
    out.push(inv.clone().multiply(bone('handslot.r').matrixWorld), inv.clone().multiply(bone('handslot.l').matrixWorld), inv.clone().multiply(bone('chest').matrixWorld));
    return out;
  });
}
const M4 = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s));

const isTorso = (j) => /^(chest|spine|hips)$/.test(j);
const grey = (q) => Math.abs(q[0] - q[2]) < 0.16;
const K = 'kaykit-adventurers/';
const run = clips.Running_A.duration;

// Крестьянин. Инструменты: 1 топор, 2 кирка, 3 молот, 4 коса, 5 бревно, 6 камень, 7 корзина, 8 золото
const lumber = (await readModel(R + 'wood-log-a.glb'))[0], stone = (await readModel(H + 'resource-stone.glb'))[0], basket = (await readModel(R + 'food-basket-a-berries.glb'))[0], nug = (await readModel(R + 'gold-nuggets.glb'))[0];
await humanoid('worker', K + 'ranger.glb', { drop: ['Cape', 'Quiver'], ratio: 0.26, items: [
  rigid(await weapon(K.replace('adventurers', 'weapons') + 'axe-1handed'), 'R', 1), rigid(pickaxe(), 'R', 2), rigid(await weapon(W + 'hammer-a'), 'R', 3, M4(0, 0, 0, 0, 0, 0, 0.9)),
  rigid(await weapon(W + 'scythe'), 'R', 4),
  rigid(optimize(lumber, 0.3, 0.05), 'back', 5, M4(0, 0.45, -0.52, 0, Math.PI / 2, 0, 0.95)), rigid(optimize(stone), 'back', 6, M4(0, 0.1, -0.62, 0, 0, 0, 1.9)),
  rigid(optimize(basket, 0.3, 0.05), 'back', 7, M4(0, 0.05, -0.65, 0, 0, 0, 1)), rigid(optimize(nug, 0.5, 0.05), 'back', 8, M4(0, 0.2, -0.6, 0, 0, 0, 1.1)),
], anims: {
  idle: c('Idle_A'), walk: c('Running_A'), chop: c('Chopping', { hit: 0.45 }), mine: c('Pickaxing', { from: 0, to: clips.Pickaxing.duration, rate: 1 }), build: c('Hammering'), farm: c('Digging'),
  attack: c('Melee_1H_Attack_Chop', { hit: 0.45 }), death: c('Death_A', { loop: false }),
} });

await humanoid('spearman', K + 'knight.glb', { drop: ['Visor', 'Cape'], ratio: 0.42, items: [
  rigid(await weapon(W + 'spear-a', 0.3), 'R'), rigid(await weapon(W + 'shield-round-color', 0.7), 'L'),
], paint: (p) => tabard(p, (j, y, q) => isTorso(j) && grey(q)), anims: {
  idle: c('Melee_Blocking'), walk: c('Running_B'), attack: c('Melee_1H_Attack_Stab', { hit: 0.42 }), death: c('Death_A', { loop: false }),
} });

await humanoid('swordsman', K + 'knight.glb', { ratio: 0.42, items: [
  rigid(await weapon(W + 'sword-1handed', 0.6), 'R', 0, M4(0, 0, 0, 0, 0, 0, 1.1)), rigid(await weapon(W + 'shield-badge-color', 0.7), 'L', 0, M4(0, 0, 0, 0, 0, 0, 1.1)),
], paint: (p) => tabard(p, (j, y, q, x) => isTorso(j) && grey(q) && Math.abs(x) < 0.2), anims: {
  idle: c('Idle_A'), walk: c('Running_A'), attack: c('Melee_1H_Attack_Slice_Diagonal', { hit: 0.45 }), death: c('Death_B', { loop: false, to: 1.6 }),
} });

await humanoid('archer', K + 'rogue-hooded.glb', { ratio: 0.3, items: [
  rigid(await weapon(W + 'bow-with-string', 0.4), 'L'), rigid(await weapon(W + 'quiver', 0.4), 'back', 0, M4(0.05, 0.1, -0.42, 0, 0, 0.35, 1)),
], anims: {
  idle: c('Ranged_Bow_Idle'), walk: c('Running_HoldingBow'), attack: { clip: 'Ranged_Bow_Draw', loop: true, from: 0, dur: 2.2, hit: 0.62, fixClip: true }, death: c('Death_A', { loop: false }),
} });
await humanoid('bandit', K + 'barbarian.glb', { ratio: 0.34, items: [rigid(await weapon(W + 'axe-2handed', 0.5), 'R')], anims: {
  idle: c('Melee_2H_Idle'), walk: c('Running_A'), attack: c('Melee_2H_Attack_Chop', { hit: 0.5 }), death: c('Death_A', { loop: false }),
} });

// ---------- конница ----------
async function rider(name, { file, paint, ratio, items, coat, mane, idle, attack, hit }) {
  const HS = 2.15; // масштаб коня в мире
  const bs = await bones(file);
  const parts = (await readModel(file)).map((p) => ({ ...p, tool: undefined })); if (paint) parts.forEach(paint);
  const body = optimize(merge(parts), ratio, 0.03);
  const horse = (await readModel(H + 'horse-accent.glb'))[0];
  // конь: кремовый атласный цвет заменяем на гнедой, гриву и копыта темним
  for (let i = 0; i < horse.pos.length / 3; i++) if (!horse.col[i * 4 + 3]) {
    const y = horse.pos[i * 3 + 1], z = horse.pos[i * 3 + 2], l = horse.col[i * 4] * 0.4 + 0.5; let k = coat.map((v) => v * l);
    if (y < 0.06 || (z > 0.12 && z < 0.24 && y > 0.4)) k = mane; horse.col.splice(i * 4, 3, ...k);
  }
  const legs = [['FL', 1, 0.2], ['FR', -1, 0.2], ['BL', 1, -0.24], ['BR', -1, -0.24]];
  const J = [], Wt = [];
  for (let i = 0; i < horse.pos.length / 3; i++) {
    const [x, y, z] = horse.pos.slice(i * 3, i * 3 + 3);
    const w = Math.max(0, Math.min(1, (0.27 - y) / 0.06)), leg = legs.find((l) => l[1] === (x >= 0 ? 1 : -1) && (l[2] > 0) === (z > 0));
    const nk = z > 0.12 ? Math.max(0, Math.min(1, (y - 0.36) / 0.1)) : 0;
    if (nk > 0) { J.push('neck', 'horse', 'horse', 'horse'); Wt.push(nk, 1 - nk, 0, 0); } else { J.push(leg[0], 'horse', 'horse', 'horse'); Wt.push(w, 1 - w, 0, 0); }
  }
  const hp = { ...horse, joints: J, weights: Wt, tool: undefined };
  const geo = merge([body, ...items, optimize(hp)]);
  const names = [...bs.map((b) => b.name), 'R', 'L', 'back', 'horse', 'FL', 'FR', 'BL', 'BR', 'neck'];
  const legBones = ['hips', 'upperleg.l', 'lowerleg.l', 'foot.l', 'toes.l', 'upperleg.r', 'lowerleg.r', 'foot.r', 'toes.r'];
  const defs = { idle: { dur: 2.13, loop: true, clip: idle[0], mode: 'idle' }, walk: { dur: 0.6, loop: true, clip: idle[1], mode: 'run' },
    attack: { dur: attack.dur ?? clips[attack.clip].duration, loop: true, clip: attack.clip, mode: 'attack', hit }, death: { dur: 1.1, loop: false, clip: 'Hit_A', mode: 'death' } };
  emitUnit(name, geo, names, defs, (d, t) => {
    pose('Sit_Chair_Idle', 0.5); const saved = legBones.map((n) => bone(n).quaternion.clone());
    pose(d.clip, Math.min(t, clips[d.clip].duration)); legBones.forEach((n, i) => bone(n).quaternion.copy(saved[i]));
    for (const [n, s] of [['upperleg.l', 1], ['upperleg.r', -1]]) { const b = bone(n); b.quaternion.premultiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.35, s * 0.55, 0))); }
    for (const n of ['lowerleg.l', 'lowerleg.r']) bone(n).quaternion.slerp(rest.get(bone(n))[1], 0.35);
    bone('hips').position.set(0, 0, 0); bone('root').position.set(0, 0, 0); bone('head').scale.setScalar(HEAD);
    const ph = (t / d.dur) * Math.PI * 2, run = d.mode === 'run' ? 1 : 0, br = Math.sin(ph);
    const root = new THREE.Matrix4();
    if (d.mode === 'death') { const k = Math.min(1, t / 0.75), e = k * k; root.multiply(M4(-0.25 * e, 0.12 * e, 0, 0, 0, 1.5 * e)); }
    const horseM = root.clone().multiply(M4(0, run * (0.1 + 0.09 * Math.sin(ph)), 0, run * 0.11 * Math.cos(ph), 0, 0)).multiply(new THREE.Matrix4().makeScale(HS, HS, HS));
    const seat = horseM.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.43, -0.05)).multiply(new THREE.Matrix4().makeScale(S / HS, S / HS, S / HS))
      .multiply(M4(0, 0, 0, run * 0.14, 0, 0));
    rigRoot.updateWorldMatrix(true, true);
    const inv = seat.clone().multiply(rigRoot.matrixWorld.clone().invert());
    const out = bs.map((b) => inv.clone().multiply(bone(b.name).matrixWorld).multiply(b.ibm));
    out.push(inv.clone().multiply(bone('handslot.r').matrixWorld), inv.clone().multiply(bone('handslot.l').matrixWorld), inv.clone().multiply(bone('chest').matrixWorld), horseM);
    const swing = { FL: 0, FR: 0.7, BL: 2.9, BR: 3.5 };
    for (const [n, sx, z] of legs) { const a = run * 0.75 * Math.sin(ph + swing[n]) + (d.mode === 'attack' && n[0] === 'F' ? 0.12 * br : 0);
      out.push(horseM.clone().multiply(M4(sx * 0.07, 0.27, z)).multiply(M4(0, 0, 0, a)).multiply(M4(-sx * 0.07, -0.27, -z))); }
    out.push(horseM.clone().multiply(M4(0, 0.36, 0.16)).multiply(M4(0, 0, 0, run * 0.14 * Math.sin(ph + 1) + (d.mode === 'idle' ? 0.12 * br + 0.1 : 0))).multiply(M4(0, -0.36, -0.16)));
    return out;
  });
}
await rider('cavalry', { file: K + 'knight.glb', ratio: 0.36, paint: (p) => tabard(p, (j, y, q, x) => isTorso(j) && grey(q) && Math.abs(x) < 0.25), coat: [0.46, 0.29, 0.18], mane: [0.16, 0.12, 0.1],
  items: [rigid(await weapon(W + 'sword-1handed', 0.6), 'R', 0, M4(0, 0, 0, 0, 0, 0, 1.25)), rigid(await weapon(W + 'shield-badge-color', 0.7), 'L')], idle: ['Idle_B', 'Idle_A'], attack: { clip: 'Melee_1H_Attack_Chop' }, hit: 0.45 });
await rider('horsearcher', { file: K + 'rogue-hooded.glb', ratio: 0.28, coat: [0.86, 0.74, 0.55], mane: [0.3, 0.2, 0.14],
  items: [rigid(await weapon(W + 'bow-with-string', 0.4), 'L'), rigid(await weapon(W + 'quiver', 0.4), 'back', 0, M4(0.05, 0.1, -0.42, 0, 0, 0.35, 1))], idle: ['Ranged_Bow_Idle', 'Ranged_Bow_Idle'], attack: { clip: 'Ranged_Bow_Draw', dur: 2.2 }, hit: 0.62 });
// ---------- лодки ----------
/** Корпус качается на волне; груз (tool 5 рыба, 6 товар) виден только на обратном пути. */
function vessel(name, hull, cargo, scale, sway) {
  const geo = merge([...hull.map((p) => rigid(p, 'body')), ...cargo]);
  const defs = { idle: { dur: 3, loop: true, m: 'idle' }, walk: { dur: 2, loop: true, m: 'walk' }, death: { dur: 2.4, loop: false, m: 'death' } };
  emitUnit(name, geo, ['body'], defs, (d, t) => {
    const ph = (t / d.dur) * Math.PI * 2, m = new THREE.Matrix4();
    if (d.m === 'death') { const k = t / d.dur; m.multiply(M4(0, -1.1 * scale * k * k, 0, -0.5 * k, 0, 0.7 * k)); } else m.multiply(M4(0, 0.025 * Math.sin(ph), 0, (d.m === 'walk' ? -0.03 : 0) + sway * 0.6 * Math.sin(ph + 1), 0, sway * Math.sin(ph)));
    return [m.multiply(new THREE.Matrix4().makeScale(scale, scale, scale))];
  });
}
{
  const TEAM = [0.92, 0.92, 0.92], box = (w, h, d, x, y, z, c, team = 0, rx = 0, rz = 0) => handMade(T(new THREE.BoxGeometry(w, h, d), x, y, z, rx, 0, rz), c, team);
  const boat = (await readModel(H + 'boat.glb')).map((p) => optimize(p));
  // парус цвета игрока: по нему видно, чья лодка
  const sail = handMade(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0.008, 0.16, 0.03, 0.008, 0.5, 0.03, 0.06, 0.18, -0.24, -0.008, 0.16, 0.03, 0.03, 0.18, -0.24, -0.008, 0.5, 0.03], 3)), TEAM, 1);
  vessel('fishboat', [...boat, box(0.018, 0.5, 0.018, 0, 0.28, 0.04, WOOD), sail, box(0.012, 0.012, 0.3, 0.02, 0.165, -0.1, WOOD), box(0.27, 0.02, 0.05, 0, 0.09, 0.14, WOOD)],
    [rigid(optimize(basket, 0.3, 0.05), 'body', 5, M4(0, 0.05, -0.13, 0, 0, 0, 0.19))], 2.5, 0.05);
  const ship = (await readModel(H + 'ship-accent.glb')).map((p) => optimize(p)), crate = optimize((await readModel(H + 'crate-a-big.glb'))[0]);
  vessel('tradeship', ship, [rigid(crate, 'body', 6, M4(0, 0.38, -0.25, 0, 0.3, 0, 1.1))], 0.92, 0.035);
}
// ---------- катапульта ----------
{
  const parts = await readModel(H + 'catapult-accent.glb'); const CS = 2.3;
  const nm = ['body', 'arm', 'front', 'rear'];
  const rock = handMade(T(new THREE.IcosahedronGeometry(0.1, 0), 0, 0.06, -0.52), [0.42, 0.43, 0.46]);
  const geo = merge([...parts.map((p, i) => rigid(optimize(p, i >= 2 ? 0.4 : 1), nm[i])), rigid(rock, 'arm', 1)]);
  const piv = parts.map((p) => p.pivot);
  const defs = { idle: { dur: 1, loop: true, m: 'idle' }, walk: { dur: 1.2, loop: true, m: 'walk' }, attack: { dur: 3, loop: true, m: 'attack', hit: 0.5 }, death: { dur: 0.8, loop: false, m: 'death' } };
  emitUnit('catapult', geo, nm, defs, (d, t) => {
    const root = new THREE.Matrix4(); let arm = 0.25;
    if (d.m === 'death') { const k = t / 0.8; root.multiply(M4(0, -0.25 * k, 0, 0.12 * k, 0, 0.3 * k)); arm = 0.25 + 0.5 * k; }
    if (d.m === 'attack') { const u = t / d.dur; arm = u < 0.42 ? 0.25 - 0.2 * (u / 0.42) : u < 0.52 ? 0.05 + 1.35 * ((u - 0.42) / 0.1) : 1.4 - 1.15 * ((u - 0.52) / 0.48); }
    root.multiply(new THREE.Matrix4().makeScale(CS, CS, CS)); const w = d.m === 'walk' ? (t / d.dur) * Math.PI * 2 : 0;
    const at = (i, r) => root.clone().multiply(M4(...piv[i], r));
    return [at(0, 0), at(1, arm), at(2, w), at(3, w)];
  });
}
// ---------- четыре героя ----------
{
  const hue = (...c) => c.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255));
  const made = (g, c, team = 0) => handMade(g, hue(c)[0], team), on = (p, m = M4(0, 0, 0)) => rigid(p, 'head', 0, m), GOLD = '#f2bd45';
  // добрый взгляд: брови, маленькие отдельные куски на лице, перестают хмуриться
  const kind = (p) => {
    const n = p.pos.length / 3, up = [...Array(n).keys()], find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, at = new Map(); for (let i = 0; i < n; i++) { const k = p.pos.slice(i * 3, i * 3 + 3).map((v) => v.toFixed(4)).join(); if (at.has(k)) up[find(i)] = find(at.get(k)); else at.set(k, i); }
    for (let i = 0; i < p.idx.length; i += 3) { up[find(p.idx[i])] = find(p.idx[i + 1]); up[find(p.idx[i + 1])] = find(p.idx[i + 2]); } const by = new Map(); for (let i = 0; i < n; i++) { const r = find(i); by.set(r, [...(by.get(r) ?? []), i]); }
    for (const l of by.values()) { const g = (o) => l.map((i) => p.pos[i * 3 + o]), x = g(0), y = g(1), z = g(2), w = Math.max(...x) - Math.min(...x), h = Math.max(...y) - Math.min(...y), mx = (Math.max(...x) + Math.min(...x)) / 2; if (w > 0.12 && w < 0.32 && h < 0.2 && Math.abs(mx) > 0.1 && Math.abs(mx) < 0.3 && Math.min(...y) > 1.6 && Math.max(...z) > 0.35) for (const i of l) p.pos[i * 3 + 1] += 0.035 - 0.3 * (Math.abs(p.pos[i * 3]) - Math.abs(mx)); }
  };
  // Влада: светлое платье, медовая коса, посох с живым огоньком, венок
  const wreath = []; for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283, x = Math.sin(a) * 0.5, z = Math.cos(a) * 0.5; wreath.push(on(made(new THREE.IcosahedronGeometry(i % 3 ? 0.07 : 0.095, 0).translate(x, 2.02 - 0.1 * Math.cos(a), z), i % 3 ? '#5f9a43' : i % 2 ? '#fff3d6' : '#ef7f8e'))); }
  await humanoid('vlada', K + 'rogue.glb', { paint: kind, ratio: 0.55, dye: { 1: hue('#e3a24c', '#a45f24'), 8: hue('#fff6e4', '#cfb694'), 9: 'team', 17: 'team', 18: hue('#ffe39a', '#c98b2e'), 24: hue('#ffe39a', '#c98b2e') }, items: [rigid(await weapon(W + 'staff-c', 0.7), 'R', 0, M4(0, 0, 0, 0, 0, 0, 0.95)), ...wreath], anims: {
    idle: c('Idle_A'), walk: c('Running_A'), attack: c('Ranged_Magic_Shoot', { hit: 0.5 }), death: c('Death_A', { loop: false }) } });
  // Антон: чёрные волосы, винный камзол, шпага и трубка: мундштук выходит из угла рта, изгибается вбок, чаша стоит в стороне от бородки
  const V = (x, y) => new THREE.Vector2(x, y), P3 = (...a) => new THREE.Vector3(...a), stem = new THREE.CatmullRomCurve3([P3(0.09, 1.41, 0.38), P3(0.17, 1.4, 0.5), P3(0.26, 1.33, 0.6), P3(0.32, 1.22, 0.66), P3(0.38, 1.18, 0.69)]), bowl = (g) => g.translate(0.39, 1.16, 0.7);
  const pipe = [made(new THREE.TubeGeometry(stem, 14, 0.024, 7), '#1c1310'), made(new THREE.TorusGeometry(0.03, 0.013, 5, 10).lookAt(stem.getTangentAt(0.52)).translate(...stem.getPointAt(0.52)), GOLD),
    made(bowl(new THREE.LatheGeometry([V(0, -0.03), V(0.055, -0.015), V(0.09, 0.04), V(0.095, 0.1), V(0.082, 0.17), V(0.09, 0.2), V(0.066, 0.2), V(0.06, 0.17)], 12)), '#8a4520'), made(bowl(new THREE.CylinderGeometry(0.064, 0.064, 0.02, 10).translate(0, 0.175, 0)), '#ff8a3a')];
  await humanoid('anton', K + 'ranger.glb', { drop: ['Quiver'], ratio: 0.55, dye: { 1: hue('#3b2c2a', '#140e10'), 5: hue('#a3364a', '#4c1226'), 6: hue('#a3364a', '#4c1226'), 10: hue('#ffffff', '#d5cdc4'), 18: hue('#a3364a', '#4c1226'), 8: 'team', 17: 'team' }, items: [rigid(await weapon(W + 'sword-a', 0.7), 'R', 0, M4(0, 0, 0, 0, 0, 0, 0.95)), ...pipe.map((q) => on(q))], anims: {
    idle: c('Idle_B'), walk: c('Running_A'), attack: c('Melee_1H_Attack_Slice_Diagonal', { hit: 0.45 }), death: c('Death_B', { loop: false, to: 1.6 }) } });
  // Андрей: русая борода, кожаный фартук, киянка мастера. Киянка видна при tool = 1: брошенная, она исчезает из руки
  await humanoid('andrey', K + 'engineer.glb', { ratio: 0.55, dye: { 1: hue('#d59a55', '#8a5423'), 9: 'team', 18: 'team', 27: 'team', 26: hue('#d59a55', '#8a5423') }, items: [rigid(await weapon(W + 'hammer-a', 0.8), 'R', 1, M4(0, 0, 0, 0, 0, 0, 1.25))], anims: {
    idle: c('Idle_A'), walk: c('Running_A'), attack: c('Melee_1H_Attack_Chop', { hit: 0.45 }), death: c('Death_A', { loop: false }) } });
  // Ярослава: золотые волосы, венец из лучей, посох-солнце
  const rays = [on(made(new THREE.TorusGeometry(0.62, 0.035, 6, 28).translate(0, 1.72, -0.42), GOLD))]; for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283, L = i % 2 ? 0.2 : 0.34; rays.push(on(made(new THREE.ConeGeometry(0.055, L, 4).translate(0, 0.66 + L / 2, 0).rotateZ(a).translate(0, 1.72, -0.42), i % 2 ? '#ffdf86' : GOLD))); }
  await humanoid('yaroslava', K + 'mage.glb', { paint: kind, drop: ['Hat'], ratio: 0.6, dye: { 1: hue('#ffd673', '#cf8a2b'), 8: hue('#fff4d2', '#e0b45c'), 9: hue('#fff4d2', '#e0b45c'), 15: hue('#f6c65c', '#b97a25'), 10: 'team', 17: 'team', 18: hue('#ffe39a', '#c98b2e'), 22: hue('#ffe39a', '#c98b2e') }, items: [rigid(await weapon(W + 'staff-d', 0.8), 'R', 0, M4(0, 0, 0, 0, 0, 0, 1)), ...rays], anims: {
    idle: c('Idle_A'), walk: c('Running_A'), attack: c('Ranged_Magic_Shoot', { hit: 0.5 }), death: c('Death_A', { loop: false }) } });
  if (CAST) await (await import('./cast.mjs')).cast({ THREE, humanoid, handMade, rigid, weapon, readModel, optimize, kind, c, T, M4, W, K, R, H });
}
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'pack.bin'), Buffer.concat(chunks));
fs.writeFileSync(path.join(OUT, 'pack.json'), JSON.stringify(manifest));
console.log('static tris', tris, 'bin', (offset / 1e6).toFixed(2), 'MB');
