import { NodeId, SEA_MIN, VAST } from './defs';
import { Stock } from './stock';
import { Rng, fbm, vnoise } from './rng';
import { waterOf } from './seas';

export type Biome = 'summer' | 'autumn' | 'winter' | 'desert';
/** Размер карты: кампания идёт на обычных, большая вода есть на больших и огромных. */
export type MapSize = 'small' | 'big' | 'huge';
export const SIZES: Record<MapSize, string> = { small: 'Обычная', big: 'Большая', huge: 'Огромная' };
export interface MapInfo { id: string; name: string; desc: string; biome: Biome; /** Стороны карты по размерам. */ size: number; big: number; huge: number; maxPlayers: number; /** Морская карта: большая вода при любом размере. */ sea?: boolean; /** Замки разделены водой. */ isles?: boolean }
export const sideOf = (m: MapInfo, s: MapSize) => (s === 'huge' ? m.huge : s === 'big' ? m.big : m.size);
export const MAPS: MapInfo[] = [
  { id: 'valley', name: 'Речная долина', desc: 'Широкая река делит долину пополам. Кто держит броды, тот держит войну. На больших картах она впадает в морской залив.', biome: 'summer', size: 112, big: 176, huge: 232, maxPlayers: 2 },
  { id: 'lakes', name: 'Озёрный край', desc: 'Осенние леса вокруг большого озера. Золото лежит на острове, к нему ведут узкие перешейки. На больших картах по озеру ходят флоты.', biome: 'autumn', size: 128, big: 184, huge: 240, maxPlayers: 4 },
  { id: 'passes', name: 'Северные перевалы', desc: 'Заснеженные хребты и узкие проходы. Одна стена может остановить целую армию. На больших картах к каждому замку подходит фьорд.', biome: 'winter', size: 128, big: 184, huge: 240, maxPlayers: 4 },
  { id: 'dunes', name: 'Золотые пески', desc: 'Дерева мало, золота много. Оазис в центре решит исход войны. На больших картах пустыню пересекает судоходная река.', biome: 'desert', size: 128, big: 184, huge: 240, maxPlayers: 4 },
  { id: 'sea', name: 'Срединное море', desc: 'Море в центре мира, земля вокруг. До соседа можно дойти берегом, но морем ближе, а золотые острова достанутся тому, у кого есть флот.', biome: 'summer', size: 144, big: 192, huge: 240, maxPlayers: 4, sea: true },
  { id: 'isles', name: 'Архипелаг', desc: 'У каждого королевства свой остров. Без кораблей войны не будет: стройте порт, верфь и транспорты.', biome: 'desert', size: 144, big: 192, huge: 240, maxPlayers: 4, sea: true, isles: true },
];

export interface MapNode { type: NodeId; x: number; z: number; v: number; /** Запас. Если не указан, берётся обычный из NODES. */ amount?: number }
export interface MapData {
  info: MapInfo; n: number; seed: number;
  /** Высоты в узлах сетки (n+1)². Вода на уровне 0. */
  height: Float32Array;
  /** 0 проходимо, 1 вода, 2 скала. */
  terrain: Uint8Array;
  starts: { x: number; z: number }[]; nodes: MapNode[]; camps: { x: number; z: number }[];
}
const sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Большая карта просторнее обычной в два с лишним раза, огромная в четыре: дальше до соседей, больше залежей и воды. Миссии кампании построены на обычных. */
export function generateMap(id: string, seed: number, size: MapSize = 'small'): MapData {
  const info = MAPS.find((m) => m.id === id) ?? MAPS[0]; const n = sideOf(info, size), K = n / info.size, W = n + 1, rng = new Rng(seed);
  const height = new Float32Array(W * W), rock = new Float32Array(W * W), c = n / 2;
  const at = (x: number, z: number) => z * W + x;
  const rot = rng.next() < 0.5 ? 1 : -1;
  const starts: { x: number; z: number }[] = [];
  if (id === 'valley') starts.push({ x: 20, z: c - 14 * rot }, { x: n - 20, z: c + 14 * rot });
  else { const r = n / 2 - 23; for (const k of [0, 2, 1, 3]) { const a = Math.PI / 4 + (k * Math.PI) / 2; starts.push({ x: c + Math.cos(a) * r * 1.16, z: c + Math.sin(a) * r * 1.16 }); } }
  starts.forEach((s) => { s.x = Math.round(s.x); s.z = Math.round(s.z); });

  const riverX = (z: number) => c + Math.sin(z * 0.075 + 1.2) * 7 * rot + (vnoise(z * 0.06, 3, seed) - 0.5) * 12;
  const fords = [Math.round(n * 0.18), Math.round(n * 0.5), Math.round(n * 0.82)];

  const water = info.sea || size !== 'small' ? waterOf(id, n, rot, starts, seed) : null;
  for (let z = 0; z <= n; z++) for (let x = 0; x <= n; x++) {
    let h = 0.9 + (fbm(x * 0.035, z * 0.035, 4, seed) - 0.42) * 3.4, r = 0;
    const edge = Math.min(x, z, n - x, n - z), nx = x - c, nz = z - c, d = Math.hypot(nx, nz);
    const w1 = fbm(x * 0.06, z * 0.06, 3, seed + 50) - 0.5;
    const wet = water ? water(x, z) : 0;
    if (water) {
      const dune = id === 'dunes' || id === 'isles', rocky = id === 'dunes' ? 0.66 : id === 'isles' ? 0.7 : 0.64;
      if (dune) h = 0.7 + (fbm(x * 0.028, z * 0.05, 3, seed) - 0.4) * 3.2 + Math.sin((x * 0.6 + z * 0.35) * 0.35 + w1 * 6) * 0.22; else if (id === 'passes') h += 0.5;
      if (id === 'passes') for (let k = 0; k < 4; k++) {
        const ra = (k * Math.PI) / 2, t = nx * Math.cos(ra) + nz * Math.sin(ra), s = Math.abs(-nx * Math.sin(ra) + nz * Math.cos(ra) + w1 * 9), H = n / 2;
        if (t > 0) r = Math.max(r, (1 - sm(3.2, 8, s)) * sm(0.3 * H, 0.38 * H, t) * sm(4, 7.5, Math.abs(t - 0.62 * H + w1 * 6)));
      } else if (id !== 'lakes') r = sm(rocky, rocky + 0.08, fbm(x * 0.05, z * 0.05, 3, seed + 9));
      // берег пологий: сначала суша опускается к воде, потом уходит на глубину
      h = Math.max(h, 0.3) * (1 - wet) - 1.9 * wet; r *= 1 - sm(0.02, 0.3, wet);
    } else if (id === 'valley') {
      const dr = Math.abs(x - riverX(z)) + w1 * 3; let ford = 0; for (const f of fords) ford = Math.max(ford, 1 - sm(3.5, 7.5, Math.abs(z - f + w1 * 4)));
      const river = 1 - sm(3.2, 8.5, dr); h = h * (1 - river) + river * (-1.5 * (1 - ford) + 0.16 * ford);
      r = sm(0.63, 0.72, fbm(x * 0.05, z * 0.05, 3, seed + 9)) * sm(9, 13, Math.abs(x - riverX(z)));
    } else if (id === 'lakes') {
      const ring = Math.abs(d + w1 * 12 - 19 * K); const isl = 1 - sm(4, 10, ring); let causeway = 0;
      for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2 + 0.12 * rot; const t = nx * Math.cos(a) + nz * Math.sin(a), s = Math.abs(-nx * Math.sin(a) + nz * Math.cos(a)); if (t > 0) causeway = Math.max(causeway, 1 - sm(2.6, 5.2, s + w1 * 3)); }
      h = h * (1 - isl) + isl * (-1.7 * (1 - causeway) + 0.3 * causeway);
      const pond = sm(0.66, 0.74, fbm(x * 0.045 + 40, z * 0.045, 3, seed + 21)) * sm(30 * K, 36 * K, d); h = h * (1 - pond) - 1.2 * pond;
    } else if (id === 'passes') {
      const a = Math.atan2(nz, nx); let ridge = 0;
      for (let k = 0; k < 4; k++) { const ra = (k * Math.PI) / 2; const t = nx * Math.cos(ra) + nz * Math.sin(ra), s = Math.abs(-nx * Math.sin(ra) + nz * Math.cos(ra) + w1 * 9);
        if (t > 0) { const gap = 1 - sm(3, 6, Math.abs(t - 34 * K + w1 * 6)); const g2 = sm(11 * K, 15 * K, t); ridge = Math.max(ridge, (1 - sm(2.8, 7, s)) * g2 * (1 - gap)); } }
      r = ridge; h += 0.5 + 0.3 * Math.cos(a * 4); const ice = (1 - sm(4 * K, 8 * K, d + w1 * 5)); h = h * (1 - ice) - 1.0 * ice;
    } else {
      h = 0.7 + (fbm(x * 0.028, z * 0.05, 3, seed) - 0.4) * 3.2 + Math.sin((x * 0.6 + z * 0.35) * 0.35 + w1 * 6) * 0.22;
      const lake = 1 - sm(5 * K, 10 * K, d + w1 * 7); h = h * (1 - lake) - 1.3 * lake;
      r = sm(0.66, 0.73, fbm(x * 0.055 + 9, z * 0.055, 3, seed + 5)) * sm(16 * K, 20 * K, d);
    }
    // край карты: горы
    const e = 1 - sm(1.5, 7, edge + w1 * 5); r = Math.max(r, e * (1 - sm(0.2, 0.6, wet)));
    // у стартов ровно и сухо
    for (const s of starts) { const ds = Math.hypot(x - s.x, z - s.z), f = 1 - sm(12, 19, ds); r *= 1 - (1 - sm(11, 16, ds)); h = h * (1 - f) + 1.1 * f; }
    const calm = id === 'valley' || id === 'lakes' || id === 'dunes' ? 0.15 : 0.25; if (h > 0 && h < calm + 0.2 && r < 0.3 && id !== 'valley') h = Math.max(h, 0.12);
    height[at(x, z)] = h + r * (2.6 + 3.2 * fbm(x * 0.16, z * 0.16, 3, seed + 77) + (edge < 6 ? 1.6 : 0)); rock[at(x, z)] = r;
  }
  const terrain = new Uint8Array(n * n);
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
    const h = (height[at(x, z)] + height[at(x + 1, z)] + height[at(x, z + 1)] + height[at(x + 1, z + 1)]) / 4;
    const r = Math.max(rock[at(x, z)], rock[at(x + 1, z)], rock[at(x, z + 1)], rock[at(x + 1, z + 1)]);
    terrain[z * n + x] = r > 0.32 || x < 2 || z < 2 || x > n - 3 || z > n - 3 ? 2 : h < -0.22 ? 1 : 0;
  }
  if (!info.isles) connect(terrain, height, n, starts);

  // ---------- ресурсы ----------
  const nodes: MapNode[] = [], camps: { x: number; z: number }[] = []; const used = new Uint8Array(n * n);
  const free = (x: number, z: number, s: number, pad = 0) => { for (let j = z - pad; j < z + s + pad; j++) for (let i = x - pad; i < x + s + pad; i++) if (i < 2 || j < 2 || i >= n - 2 || j >= n - 2 || terrain[j * n + i] || used[j * n + i]) return false; return true; };
  const place = (type: NodeId, x: number, z: number, s: number) => { for (let j = z; j < z + s; j++) for (let i = x; i < x + s; i++) used[j * n + i] = 1; nodes.push({ type, x, z, v: rng.next() }); };
  for (const s of starts) for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) used[(s.z + j) * n + s.x + i] = 1;
  const stock = new Stock(seed);
  const cluster = (type: NodeId, cx: number, cz: number, count: number, spread: number, size: number, role: 'home' | 'wild' | 'prize' = 'wild') => {
    const from = nodes.length; let k = 0; for (let t = 0; t < 260 && k < count; t++) { const a = rng.range(0, 6.283), r = Math.sqrt(rng.next()) * (spread + t * 0.02); const x = Math.round(cx + Math.cos(a) * r), z = Math.round(cz + Math.sin(a) * r); if (free(x, z, size)) { place(type, x, z, size); k++; } }
    stock.fill(nodes.slice(from), role);
  };
  const desert = info.biome === 'desert' && !info.isles;
  starts.forEach((s) => {
    const base = Math.atan2(c - s.z, c - s.x); const spot = (da: number, r: number) => ({ x: s.x + Math.cos(base + da) * r, z: s.z + Math.sin(base + da) * r });
    let p = spot(1.25, 9.5); cluster('berries', p.x, p.z, 7, 2, 1, 'home');
    p = spot(-1.15, 11.5); cluster('gold', p.x, p.z, 3, 2.4, 2, 'home');
    p = spot(-2.05, 11.5); cluster('stone', p.x, p.z, 3, 2.4, 2, 'home');
    p = spot(2.35, 13); cluster('tree', p.x, p.z, 42, 5, 1); p = spot(-2.9, 13); cluster('tree', p.x, p.z, desert ? 22 : 34, 4.5, 1); p = spot(0.45, 14); cluster('tree', p.x, p.z, desert ? 12 : 22, 3.5, 1);
  });
  const farFromStarts = (x: number, z: number) => Math.min(...starts.map((s) => Math.hypot(x - s.x, z - s.z)));
  // спорные богатства
  if (id === 'lakes' || id === 'dunes') { cluster('gold', c, c, Math.round((id === 'lakes' ? 5 : 6) * K), (id === 'lakes' ? 6 : 15) * K, 2, 'prize'); cluster('stone', c, c, Math.round(3 * K), 11 * K, 2, 'prize'); }
  if (info.sea) { cluster('gold', c, c, Math.round(5 * K), 9 * K, 2, 'prize'); cluster('stone', c, c, Math.round(3 * K), 10 * K, 2, 'prize'); }
  if (info.isles) for (const [u, v] of [[0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]]) { cluster('gold', c + (u * n) / 2, c + (v * n) / 2, 3, 4 * K, 2, 'prize'); cluster('stone', c + (u * n) / 2, c + (v * n) / 2, 2, 5 * K, 2, 'prize'); }
  if (id === 'dunes') cluster('tree', c, c, Math.round(60 * K), 15 * K, 1);
  const extras = Math.round((n / 9) * K); let placed = 0;
  for (let t = 0; t < 900 * K && placed < extras; t++) {
    const x = rng.int(6, n - 8), z = rng.int(6, n - 8); if (farFromStarts(x, z) < 21 || !free(x, z, 2, 2) || nodes.some((q) => (q.type === 'gold' || q.type === 'stone') && Math.hypot(q.x - x, q.z - z) < 11)) continue;
    const type: NodeId = placed % 3 === 0 ? 'gold' : placed % 3 === 1 ? 'stone' : 'berries'; cluster(type, x, z, type === 'berries' ? 6 : 3, 2.2, type === 'berries' ? 1 : 2); placed++;
    if (placed % 3 === 0 && camps.length < Math.round(5 * K)) { for (let q = 0; q < 40; q++) { const a = rng.range(0, 6.28), X = Math.round(x + Math.cos(a) * 6), Z = Math.round(z + Math.sin(a) * 6); if (free(X, Z, 3, 1)) { for (let j = Z - 1; j < Z + 4; j++) for (let i = X - 1; i < X + 4; i++) used[j * n + i] = 1; camps.push({ x: X, z: Z }); break; } } }
  }
  let chests = 0; for (let t = 0; t < 500 * K && chests < Math.round(9 * K); t++) { const x = rng.int(5, n - 6), z = rng.int(5, n - 6); if (farFromStarts(x, z) > 20 && free(x, z, 1, 1)) { place('chest', x, z, 1); chests++; } }
  // леса
  const dens = desert ? 0.7 : info.biome === 'winter' ? 0.57 : 0.55;
  for (let z = 3; z < n - 3; z++) for (let x = 3; x < n - 3; x++) {
    const f = fbm(x * 0.075, z * 0.075, 3, seed + 300); const fs = farFromStarts(x, z); if (fs < 16) continue;
    const p = sm(dens, dens + 0.09, f) * 0.72 + (desert ? 0.002 : 0.008); if (rng.next() < p && free(x, z, 1) && height[at(x, z)] > 0.3) { used[z * n + x] = 1; nodes.push({ type: 'tree', x, z, v: rng.next() }); }
  }
  // лес не должен запирать игроков
  carve(terrain, nodes, n, starts);
  seaNodes(terrain, nodes, n, starts, seed);
  stock.rest(nodes);
  return { info, n, seed, height, terrain, starts, nodes, camps };
}

/** Связные участки местности: номер участка для каждой клетки (0, если клетка другого рода) и размеры по номерам. */
export function regions(ter: Uint8Array, n: number, kind: number): { id: Uint16Array; size: number[] } {
  const id = new Uint16Array(n * n), size = [0];
  for (let i = 0; i < n * n; i++) {
    if (ter[i] !== kind || id[i]) continue; const k = size.length, q = [i]; id[i] = k; let s = 0;
    while (q.length) { const c = q.pop()!; s++; for (const e of [c + 1, c - 1, c + n, c - n]) if (ter[e] === kind && !id[e]) { id[e] = k; q.push(e); } }
    size.push(s);
  }
  return { id, size };
}
/** Водоёмы: куда может заплыть лодка. */
export const waterBodies = (ter: Uint8Array, n: number) => regions(ter, n, 1);
/** Рыба и заморские купцы: в каждом большом водоёме есть чем заняться порту. */
function seaNodes(ter: Uint8Array, nodes: MapNode[], n: number, starts: { x: number; z: number }[], seed: number) {
  const { id, size } = waterBodies(ter, n), rng = new Rng(seed ^ 0x5ea);
  for (let k = 1; k < size.length; k++) {
    if (size[k] < SEA_MIN) continue; const cells: number[] = []; for (let i = 0; i < n * n; i++) if (id[i] === k) cells.push(i);
    const open = (c: number, a: number, b: number) => { for (let j = a; j <= b; j++) for (let i = a; i <= b; i++) if (id[c + j * n + i] !== k) return false; return true; };
    // купец бросает якорь подальше от замков
    const far = (c: number) => Math.min(...starts.map((s) => Math.hypot((c % n) - s.x, ((c / n) | 0) - s.z)));
    const roads = [2, 1, 0].map((g) => cells.filter((c) => open(c, -g, 1 + g))).find((l) => l.length) ?? [], berth = roads.sort((a, b) => far(b) - far(a))[0];
    if (berth !== undefined) nodes.push({ type: 'merchant', x: berth % n, z: (berth / n) | 0, v: rng.next() });
    // в море купцов несколько, и стоят они порознь
    const vast = size[k] > VAST, put: number[] = berth === undefined ? [] : [berth]; if (vast) for (let i = 1; i < Math.min(4, 1 + Math.round(size[k] / 3500)); i++) { let best = -1, bs = 0; for (let j = 0; j < roads.length; j += 3) { const s = Math.min(far(roads[j]) * 1.5, ...put.map((p) => Math.hypot((p % n) - (roads[j] % n), ((p / n) | 0) - ((roads[j] / n) | 0)))); if (s > bs) { bs = s; best = roads[j]; } } if (best >= 0 && bs > 20) { put.push(best); nodes.push({ type: 'merchant', x: best % n, z: (best / n) | 0, v: rng.next() }); } }
    const want = put.length - 1 + (vast ? Math.min(44, Math.round(size[k] / 200)) : Math.max(2, Math.min(7, Math.round(size[k] / 45))));
    for (const gap of vast ? [9, 6] : [6, 4]) for (let t = 0; t < (vast ? 600 : 120) && put.length < want + 1; t++) { const c = cells[rng.int(0, cells.length - 1)]; if (!open(c, -1, 1) || put.some((p) => Math.hypot((p % n) - (c % n), ((p / n) | 0) - ((c / n) | 0)) < gap)) continue; put.push(c); nodes.push({ type: 'fish', x: c % n, z: (c / n) | 0, v: rng.next() }); }
  }
}

/** Гарантирует сушу между стартами: прокладывает проход, если карта разорвана. */
function connect(ter: Uint8Array, h: Float32Array, n: number, starts: { x: number; z: number }[]) {
  for (let k = 1; k < starts.length; k++) {
    if (flood(ter, n, starts[0])[starts[k].z * n + starts[k].x]) continue;
    const a = starts[0], b = starts[k], steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z));
    for (let s = 0; s <= steps; s++) { const x = Math.round(a.x + ((b.x - a.x) * s) / steps), z = Math.round(a.z + ((b.z - a.z) * s) / steps);
      for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const X = Math.max(3, Math.min(n - 4, x + i)), Z = Math.max(3, Math.min(n - 4, z + j)); ter[Z * n + X] = 0; const o = Z * (n + 1) + X; h[o] = Math.min(1.4, Math.max(0.2, h[o])); } }
  }
}
export function flood(blocked: Uint8Array, n: number, s: { x: number; z: number }): Uint8Array {
  const seen = new Uint8Array(n * n), q = [s.z * n + s.x]; seen[q[0]] = 1;
  while (q.length) { const c = q.pop()!; for (const d of [1, -1, n, -n]) { const e = c + d; if (e >= 0 && e < n * n && !seen[e] && !blocked[e]) { seen[e] = 1; q.push(e); } } } return seen;
}
function carve(ter: Uint8Array, nodes: MapNode[], n: number, starts: { x: number; z: number }[]) {
  // путь наименьшей стоимости: дерево дороже, вода и скалы запрещены
  const treeAt = new Map<number, MapNode>(); const solid = new Uint8Array(ter);
  for (const q of nodes) if (q.type === 'tree') treeAt.set(q.z * n + q.x, q); else if (q.type !== 'chest') { const s = q.type === 'berries' ? 1 : 2; for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) solid[(q.z + j) * n + q.x + i] = 1; }
  const kill = new Set<MapNode>();
  for (let k = 1; k < starts.length; k++) {
    const dist = new Float32Array(n * n).fill(1e9), prev = new Int32Array(n * n).fill(-1), S = starts[0].z * n + starts[0].x, G = starts[k].z * n + starts[k].x;
    const buckets: number[][] = [[S]]; dist[S] = 0;
    for (let d = 0; d < buckets.length; d++) for (const c of buckets[d] ?? []) { if (dist[c] !== d) continue; for (const o of [1, -1, n, -n]) { const e = c + o; if (e < 0 || e >= n * n || solid[e]) continue; const nd = d + (treeAt.has(e) ? 5 : 1); if (nd < dist[e]) { dist[e] = nd; prev[e] = c; (buckets[nd] ??= []).push(e); } } }
    for (let c = G; c >= 0 && c !== S; c = prev[c]) for (const o of [0, 1, -1, n, -n, n + 1, -n - 1]) { const t = treeAt.get(c + o); if (t) kill.add(t); }
  }
  for (let i = nodes.length - 1; i >= 0; i--) if (kill.has(nodes[i])) nodes.splice(i, 1);
}
