/** Стены, ворота и башни: как они встают вплотную и смыкаются друг с другом. */
import { BUILDINGS, BuildingId } from '../sim/defs';
import type { World } from '../sim/world';

export const isFort = (t: BuildingId) => t === 'wall' || t === 'gate' || t === 'tower';
/** Сосед с одной стороны. fort: 0 стена, 1 башня, 2 ворота. slip: на сколько клеток он сдвинут вбок. */
export interface Joint { fort: 0 | 1 | 2; slip: -1 | 0 | 1 }

/** Соседи по сторонам +x, -x, +z, -z одним числом: четыре бита «есть», затем по четыре бита о каждом. */
export function linksAt(at: (x: number, z: number) => { type: BuildingId; cx: number; cz: number } | null, cx: number, cz: number): number {
  let out = 0;
  [[2, 0, 0, 1], [-1, 0, 0, 1], [0, 2, 1, 0], [0, -1, 1, 0]].forEach(([dx, dz, sx, sz], i) => {
    const p = at(cx + dx, cz + dz), q = at(cx + dx + sx, cz + dz + sz), slip = (o: typeof p) => (o ? (i < 2 ? o.cz - cz : o.cx - cx) : 9), o = Math.abs(slip(p)) <= Math.abs(slip(q)) ? p : q; if (!o) return;
    out |= (1 << i) | ((o.type === 'tower' ? 1 : o.type === 'gate' ? 2 : 0) << (4 + i * 4)) | ((slip(o) & 3) << (6 + i * 4));
  });
  return out;
}
export function joints(links: number): (Joint | null)[] {
  return [0, 1, 2, 3].map((i) => { if (!(links & (1 << i))) return null; const c = (links >> (4 + i * 4)) & 15, s = c >> 2; return { fort: (c & 3) as Joint['fort'], slip: (s === 3 ? -1 : s) as Joint['slip'] }; });
}

/** Место для стены, ворот или башни. Сетка шагом в две клетки идёт от ближайшего своего укрепления, поэтому между ними не остаётся лишней клетки. */
export function fortLot(w: World, owner: number, fx: number, fz: number, from?: { cx: number; cz: number } | null): { cx: number; cz: number } {
  let base = from ?? { cx: 0, cz: 0 }; if (!from) { let bd = 30; for (const b of w.buildings) if (b.owner === owner && isFort(b.type)) { const d = Math.max(Math.abs(b.cx - fx), Math.abs(b.cz - fz)); if (d < bd) { bd = d; base = b; } } }
  const S = BUILDINGS.wall.size, on = (f: number, o: number) => o + Math.round((f - o) / S) * S; return { cx: on(fx, base.cx), cz: on(fz, base.cz) };
}
