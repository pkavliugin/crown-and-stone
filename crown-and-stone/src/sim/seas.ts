// Большая вода: моря, озёра и судоходные реки больших и огромных карт. Обычные карты, на которых идёт кампания, сюда не заходят.
import { fbm, vnoise } from './rng';

type Pt = { x: number; z: number };
const sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Насколько точка под водой: 0 суша, 1 глубина, судоходная для любого корабля. */
export type Water = (x: number, z: number) => number;

/** Вода карты. n сторона, rot 1 или -1 отражает карту, starts места замков. */
export function waterOf(id: string, n: number, rot: number, starts: Pt[], seed: number): Water {
  const c = n / 2, R = n / 2, wob = (x: number, z: number, k: number) => (fbm(x * 0.05, z * 0.05, 3, seed + 150) - 0.5) * k + (vnoise(x * 0.17, z * 0.17, seed + 151) - 0.5) * 2.2, f = 5 / R;
  /** Крупные изгибы берега: мысы и бухты. k размах в долях половины карты. */
  const bays = (x: number, z: number, k: number) => (fbm(x * f, z * f, 2, seed + 160) - 0.5) * 2 * k * R;
  /** Озеро: эллипс с изрезанным берегом. */
  const lake = (x: number, z: number, u: number, v: number, a: number, b: number, k = 12, bay = 0) => { const dx = (x - c) / R - u, dz = (z - c) / R - v, L = Math.hypot(dx / a, dz / b); return 1 - sm(-2.5, 3, (L - 1) * Math.min(a, b) * R + wob(x, z, k) + bays(x, z, bay)); };
  /** Рукав от точки к точке, в долях половины карты; w половина ширины в клетках. */
  const arm = (x: number, z: number, u0: number, v0: number, u1: number, v1: number, w0: number, w1 = w0) => {
    const px = (x - c) / R - u0, pz = (z - c) / R - v0, dx = u1 - u0, dz = v1 - v0, t = Math.max(0, Math.min(1, (px * dx + pz * dz) / (dx * dx + dz * dz))), L = Math.hypot(dx, dz) || 1;
    const bend = Math.sin(t * 6.5 + seed) * 0.035 * Math.sin(t * Math.PI), d = Math.hypot(px - dx * t + (dz / L) * bend, pz - dz * t - (dx / L) * bend) * R; return 1 - sm(-2, 3, d - (w0 + (w1 - w0) * t) + wob(x, z, 5));
  };
  const isle = (x: number, z: number, u: number, v: number, r: number, k = 8, bay = 0) => 1 - sm(-2, 3, Math.hypot(x - c - u * R, z - c - v * R) - r * R + wob(x + 300, z, k) + bays(x + 300, z, bay));
  /** Река вдоль оси от моря к краю карты, с бродом: ford в долях половины карты. */
  const river = (x: number, z: number, i: number, from: number, ford: number) => { const dx = [1, 0, -1, 0][i], dz = [0, 1, 0, -1][i], t = ((x - c) * dx + (z - c) * dz) / R, s = -(x - c) * dz + (z - c) * dx, bend = (vnoise(t * 4 + i * 9, 7, seed) - 0.5) * 0.24 * R * Math.min(1, Math.max(0, t - from) * 5); if (t < from) return 0; return (1 - sm(2.8, 7, Math.abs(s - bend) + wob(x, z, 3))) * (1 - (1 - sm(3.2, 7.5, Math.abs(t - ford) * R)) * 0.93); };

  if (id === 'valley') {
    // река течёт с севера через два брода и впадает в морской залив, до которого близко обоим
    const riverX = (z: number) => c + Math.sin(z * 0.05 + 1.2) * 7 * rot + (vnoise(z * 0.05, 3, seed) - 0.5) * 12, fords = [0.15, 0.42];
    return (x, z) => {
      let ford = 0; for (const f of fords) ford = Math.max(ford, 1 - sm(3.5, 8, Math.abs(z - f * n + wob(x, z, 3)))); const river = (1 - sm(3.5, 8.5, Math.abs(x - riverX(z)) + wob(x, z, 3))) * (1 - ford * 0.93);
      return Math.max(river, lake(x, z, 0, 0.74, 0.76, 0.31, 12, 0.1), lake(x, z, -0.48, -0.64, 0.19, 0.14, 6, 0.07), lake(x, z, 0.48, -0.64, 0.17, 0.15, 6, 0.07));
    };
  }
  if (id === 'lakes') {
    // большое озеро с заливами между владениями; к острову ведёт один перешеек
    const dir: [number, number][] = [[1, 0], [0, 1], [-1, 0], [0, -1]], bridge = rot > 0 ? 0 : 2;
    return (x, z) => {
      let w = lake(x, z, 0, 0, 0.53, 0.53, 12, 0.14); w *= 1 - isle(x, z, 0, 0, 0.21, 8, 0.07); const [bx, bz] = dir[bridge], t = ((x - c) * bx + (z - c) * bz) / R, s = Math.abs(-(x - c) * bz + (z - c) * bx);
      if (t > 0) w *= 1 - (1 - sm(3.2, 6.2, s + wob(x, z, 3))); dir.forEach(([u, v], i) => { if (i !== bridge) w = Math.max(w, arm(x, z, u * 0.42, v * 0.42, u * 0.76, v * 0.76, 0.09 * R, 0.05 * R)); }); return w;
    };
  }
  if (id === 'passes') {
    // незамерзающее море в сердце гор, от него к каждому замку уходит фьорд
    const ends = starts.map((s) => { const dx = s.x - c, dz = s.z - c, L = Math.hypot(dx, dz), k = Math.max(0.3, (L - 25) / L); return [(dx * k) / R, (dz * k) / R] as const; });
    return (x, z) => { let w = lake(x, z, 0, 0, 0.32, 0.32, 9, 0.1); for (const [u, v] of ends) w = Math.max(w, arm(x, z, 0, 0, u, v, 0.075 * R, 0.055 * R)); return w; };
  }
  if (id === 'dunes') {
    // солёное озеро и широкая река через всю пустыню; у краёв карты остаются сухие проходы
    return (x, z) => { const w = Math.max(lake(x, z, 0, 0, 0.46, 0.32, 12, 0.1), arm(x, z, -0.77, 0.06 * rot, -0.3, 0, 0.05 * R, 0.075 * R), arm(x, z, 0.3, 0, 0.77, -0.06 * rot, 0.075 * R, 0.05 * R), arm(x, z, 0.05, 0.2, 0.05 * rot, 0.56, 0.06 * R, 0.035 * R)); return w * (1 - isle(x, z, 0, 0, 0.12, 4, 0.05)); };
  }
  if (id === 'sea') {
    // море посередине, земля кольцом, в море острова с золотом
    const isles: [number, number, number][] = [[0, 0, 0.17]]; for (let i = 0; i < 5; i++) { const a = i * 1.2566 + 0.4 + seed * 0.7, d = 0.36 + 0.07 * (i % 2); isles.push([Math.cos(a) * d, Math.sin(a) * d, 0.07 + 0.012 * (i % 3)]); }
    return (x, z) => { let w = lake(x, z, 0, 0, 0.65, 0.65, 14, 0.15); for (const [u, v, r] of isles) w *= 1 - isle(x, z, u, v, r, r > 0.1 ? 9 : 4, r * 0.45); for (const i of rot > 0 ? [0, 2] : [1, 3]) w = Math.max(w, river(x, z, i, 0.5, 0.86)); return w; };
  }
  // архипелаг: у каждого замка свой остров, посуху до соседа не дойти
  const own = starts.map((s) => [(s.x - c) / R, (s.z - c) / R, 0.38] as const), mid: (readonly [number, number, number])[] = [[0, 0, 0.19]]; for (let i = 0; i < 4; i++) { const a = i * 1.5708, k = 0.7 + (vnoise(i * 3.3, 5, seed) - 0.5) * 0.2; mid.push([Math.cos(a) * k, Math.sin(a) * k, 0.1]); }
  return (x, z) => {
    let land = 0; for (const [u, v, r] of own) land = Math.max(land, isle(x, z, u, v, r, 10, 0.13));
    // проливы вокруг чужих и ничьих островов не зарастают никогда
    const d = starts.map((s) => Math.hypot(x - s.x, z - s.z)).sort((a, b) => a - b); land *= sm(3, 6.5, d[1] - d[0]);
    for (const [u, v, r] of mid) { const q = Math.hypot(x - c - u * R, z - c - v * R) / R; land = Math.max(land * sm(r + 0.07, r + 0.11, q), isle(x, z, u, v, r, 4, r * 0.35)); } return 1 - land;
  };
}
