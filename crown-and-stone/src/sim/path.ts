/** A* по сетке с двоичной кучей. Массивы переиспользуются, мусор не создаётся. */
export interface Rect { x0: number; z0: number; x1: number; z1: number }
const D2 = Math.SQRT2;
export class PathFinder {
  private g: Float32Array; private f: Float32Array; private from: Int32Array; private mark: Uint32Array; private closed: Uint32Array;
  private heap: Int32Array; private hl = 0; private run = 0; private road?: (c: number) => boolean;
  constructor(readonly n: number) { const m = n * n; this.g = new Float32Array(m); this.f = new Float32Array(m); this.from = new Int32Array(m); this.mark = new Uint32Array(m); this.closed = new Uint32Array(m); this.heap = new Int32Array(m * 8); }
  private push(c: number) { const h = this.heap, f = this.f; let i = this.hl++; while (i > 0) { const p = (i - 1) >> 1; if (f[h[p]] <= f[c]) break; h[i] = h[p]; i = p; } h[i] = c; }
  private pop() { const h = this.heap, f = this.f, top = h[0], last = h[--this.hl]; let i = 0; for (;;) { let k = i * 2 + 1; if (k >= this.hl) break; if (k + 1 < this.hl && f[h[k + 1]] < f[h[k]]) k++; if (f[h[k]] >= f[last]) break; h[i] = h[k]; i = k; } h[i] = last; return top; }
  /**
   * Путь из клетки (sx,sz) к прямоугольнику goal, расширенному на reach. Если цель недостижима, ведёт к ближайшей точке.
   * @returns плоский массив [x,z,x,z...] центров клеток после сглаживания и признак достижения цели
   */
  find(sx: number, sz: number, goal: Rect, reach: number, free: (c: number) => boolean, limit = 9000, /** Клетки, по которым идти быстрее. */ road?: (c: number) => boolean): { pts: number[]; ok: boolean } {
    const n = this.n, run = ++this.run, S = sz * n + sx; this.hl = 0;
    const hd = (x: number, z: number) => { const dx = Math.max(goal.x0 - x, 0, x - goal.x1), dz = Math.max(goal.z0 - z, 0, z - goal.z1); return dx > dz ? dx + (D2 - 1) * dz : dz + (D2 - 1) * dx; };
    const done = (x: number, z: number) => { const dx = Math.max(goal.x0 - x, 0, x - goal.x1), dz = Math.max(goal.z0 - z, 0, z - goal.z1); return dx * dx + dz * dz <= reach * reach + 1e-6; };
    this.road = road; this.g[S] = 0; this.f[S] = hd(sx, sz); this.mark[S] = run; this.from[S] = -1; this.push(S);
    let best = S, bestH = this.f[S], end = -1, it = 0;
    while (this.hl > 0 && it++ < limit) {
      const c = this.pop(); if (this.closed[c] === run) continue; this.closed[c] = run; const x = c % n, z = (c / n) | 0;
      if (done(x, z)) { end = c; break; }
      const h = hd(x, z); if (h < bestH) { bestH = h; best = c; }
      const L = x > 0 && free(c - 1), R = x < n - 1 && free(c + 1), U = z > 0 && free(c - n), Dn = z < n - 1 && free(c + n); const gc = this.g[c];
      if (L) this.relax(c, c - 1, gc + 1, run, hd(x - 1, z)); if (R) this.relax(c, c + 1, gc + 1, run, hd(x + 1, z)); if (U) this.relax(c, c - n, gc + 1, run, hd(x, z - 1)); if (Dn) this.relax(c, c + n, gc + 1, run, hd(x, z + 1));
      if (L && U && free(c - n - 1)) this.relax(c, c - n - 1, gc + D2, run, hd(x - 1, z - 1)); if (R && U && free(c - n + 1)) this.relax(c, c - n + 1, gc + D2, run, hd(x + 1, z - 1));
      if (L && Dn && free(c + n - 1)) this.relax(c, c + n - 1, gc + D2, run, hd(x - 1, z + 1)); if (R && Dn && free(c + n + 1)) this.relax(c, c + n + 1, gc + D2, run, hd(x + 1, z + 1));
    }
    const cells: number[] = []; for (let c = end >= 0 ? end : best; c >= 0; c = this.from[c]) cells.push(c); cells.reverse();
    const pts: number[] = []; let i = 0; /* спрямляем путь, но с дороги ради этого не сходим */ const paved = road && cells.map(road), on = (a: number, b: number) => { if (!paved) return true; const k = paved[a + 1]; for (let q = a + 2; q <= b; q++) if (paved[q] !== k) return false; return !k || this.clear(cells[a + 1], cells[b], road!); };
    while (i < cells.length - 1) { let j = Math.min(cells.length - 1, i + 24); while (j > i + 1 && !(on(i, j) && this.clear(cells[i], cells[j], free))) j = j - i > 6 ? j - 3 : j - 1; pts.push((cells[j] % n) + 0.5, ((cells[j] / n) | 0) + 0.5); i = j; }
    return { pts, ok: end >= 0 };
  }
  private relax(c: number, e: number, ng: number, run: number, h: number) {
    if (this.closed[e] === run) return; if (this.road?.(e)) ng = this.g[c] + (ng - this.g[c]) * 0.78; if (this.mark[e] === run && this.g[e] <= ng) return;
    if (this.hl >= this.heap.length) return; this.mark[e] = run; this.g[e] = ng; this.f[e] = ng + h * 1.001; this.from[e] = c; this.push(e);
  }
  /** Прямая видимость с запасом на ширину юнита. */
  clear(a: number, b: number, free: (c: number) => boolean): boolean {
    const n = this.n, x0 = (a % n) + 0.5, z0 = ((a / n) | 0) + 0.5, x1 = (b % n) + 0.5, z1 = ((b / n) | 0) + 0.5; const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz); if (L < 0.01) return true;
    const ox = (-dz / L) * 0.36, oz = (dx / L) * 0.36, st = Math.ceil(L * 2.5);
    for (let i = 0; i <= st; i++) { const t = i / st, x = x0 + dx * t, z = z0 + dz * t; if (!free(((z + oz) | 0) * n + ((x + ox) | 0)) || !free(((z - oz) | 0) * n + ((x - ox) | 0))) return false; }
    return true;
  }
}
