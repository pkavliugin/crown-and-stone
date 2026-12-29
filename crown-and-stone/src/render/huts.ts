// Дома разных краёв: избы, северные длинные дома, глинобитные кубики, белые приморские домики, хижины на сваях.
// Правила те же, что в houses.ts: фасад к +z, с пристроенной стороны стена и крыша доходят до границы участка.
import { hash2 } from '../sim/rng';
import { Assets, mergeGeos } from './assets';
import type { House } from './houses';
import { AU, BLOOM, C, DARK, GLASS, Kit, LEAF, LOG, PALE, PLASTER, THATCH, TERRA, TIMBER, WHITE } from './kit';
import { LAND, LandId } from './land';
import { STONE } from './models';
import { homeTop } from './splendor';
import type { HousePlan } from './streets';

const SHUT: C[] = [[0.28, 0.46, 0.34], [0.26, 0.38, 0.55], [0.62, 0.24, 0.2], [0.2, 0.5, 0.55]], Q = Math.PI / 2;
interface Plot { x0: number; x1: number; z0: number; z1: number; cx: number; cz: number; w: number; d: number; sole: number; lvl: number; form: number; r: (k: number) => number; p: HousePlan }
type Build = (k: Kit, q: Plot) => [number, number, number];

const HUT: Record<Exclude<LandId, 'valley'>, Build> = {
  // изба: сруб, белые наличники, крутая тесовая крыша
  lakes: (k, { x0, x1, z0, z1, cx, cz, w, d, sole, lvl, form, r, p }) => {
    const two = form % 3 === 0 || lvl > 2, h = (two ? 1.12 : 0.68) + (lvl - 1) * 0.1, side = form % 2 === 1, rise = 0.78 + r(1) * 0.2; k.box(w, sole + 0.16, d, cx, 0.1 - sole / 2, cz, STONE); if (p.left || p.right) k.box(w, h, d, cx, 0.12 + h / 2, cz, LOG); else k.logs(w - 0.1, h, d - 0.1, cx, 0.12, cz);
    k.gable(w, d, cx, 0.1 + h, cz, rise, LOG, side, 0.1, r(2) > 0.55 ? [0.8, 0.72, 0.64] : WHITE, 1); const f = side ? z1 : z1; for (const u of w > 1.4 ? [-0.3, 0.3] : [0]) { k.carved(cx + u * w, 0.12 + 0.42, f, 0.19, 0.26); if (two) k.carved(cx + u * w * 0.8, 0.12 + h * 0.8, f, 0.17, 0.24); } if (!side) { k.carved(cx, 0.2 + h + rise * 0.28, f, 0.15, 0.2); for (const s of [-1, 1]) k.beam([cx + s * (w / 2 + 0.1), h + 0.02, f + 0.13], [cx, 0.12 + h + rise + 0.06, f + 0.13], 0.06, WHITE); k.beam([cx, 0.1 + h + rise * 0.6, f + 0.14], [cx, 0.3 + h + rise, f + 0.14], 0.06, WHITE); }
    if (!p.right) k.carved(x1, 0.55, cz, 0.18, 0.24, Q); if (!p.left) k.carved(x0, 0.55, cz, 0.18, 0.24, -Q);
    k.box(0.28, 0.48, 0.06, cx, 0.36, f + 0.01, DARK).box(0.5, 0.12, 0.22, cx, 0.06, f + 0.1, TIMBER); if (lvl > 1) { for (const s of [-1, 1]) k.box(0.05, 0.62, 0.05, cx + s * 0.22, 0.4, f + 0.2, WHITE); k.gable(0.5, 0.26, cx, 0.7, f + 0.1, 0.22, LOG, false, 0.05); } if (lvl > 2) k.onion(cx, 0.1 + h + rise, cz, 0.13);
    const X = cx + w * 0.22, Z = cz - d * 0.18, t = h + rise * 0.95 + 0.15; k.box(0.2, 0.8, 0.2, X, t - 0.35, Z, WHITE).box(0.26, 0.06, 0.26, X, t + 0.05, Z, TERRA); return [X, t + 0.1, Z];
  },
  // северный дом: кровля почти до земли, скрещённые коньки
  passes: (k, { x0, x1, z0, z1, cx, cz, w, d, sole, lvl, form, r, p }) => {
    const side = form % 3 !== 0 || p.left || p.right, h = 0.34 + (lvl - 1) * 0.12, rise = (side ? 1.15 : 1.4) + r(1) * 0.22 + (lvl - 1) * 0.08; k.box(w, h + sole, d, cx, (h - sole) / 2, cz, STONE); k.gable(w, d, cx, h, cz, rise, TIMBER, side, side && (p.left || p.right) ? 0.0 : 0.1, r(2) > 0.5 ? [0.72, 0.72, 0.72] : WHITE, 1, 0.1);
    const horns = (x: number, y: number, z: number, a: boolean) => { for (const s of [-1, 1]) k.beam(a ? [x, y - 0.12, z - s * 0.08] : [x - s * 0.08, y - 0.12, z], a ? [x, y + 0.26, z + s * 0.16] : [x + s * 0.16, y + 0.26, z], 0.055, DARK); }; if (side) { if (!p.left) horns(x0 - 0.1, h + rise + 0.05, cz, true); if (!p.right) horns(x1 + 0.1, h + rise + 0.05, cz, true); } else { horns(cx, h + rise + 0.05, z1 + 0.1, false); horns(cx, h + rise + 0.05, z0 - 0.1, false); }
    // вход под своим щипцом
    k.box(0.52, 0.62, 0.42, cx, 0.31, z1 - 0.06, TIMBER).gable(0.52, 0.46, cx, 0.6, z1 - 0.04, 0.5, TIMBER, false, 0.06).arch(cx, 0.02, z1 + 0.16, 0.27, 0.5, 0, DARK, 0.4); for (const s of [-1, 1]) k.arch(cx + s * w * 0.32, 0.12, z1 + 0.01, 0.13, 0.22, 0, GLASS, 0.4); if (!side) k.arch(cx, h + rise * 0.42, z1 + 0.02, 0.16, 0.3, 0, GLASS, 0.4); if (lvl > 2) k.lantern(cx + 0.42, z1 + 0.12, 0.62).ball(0.06, cx, 1.16, z1 + 0.18, AU);
    if (r(3) > 0.4 && !p.right) for (let i = 0; i < 8; i++) k.cyl(0.045, 0.045, 0.34, x1 + 0.06, 0.06 + (i >> 2) * 0.09, cz - 0.3 + (i % 4) * 0.1, i % 2 ? LOG : TIMBER, 6); const X = cx - w * 0.2, Z = cz - d * 0.12, t = h + rise + 0.12; k.box(0.24, 0.7, 0.24, X, t - 0.32, Z, STONE).box(0.3, 0.06, 0.3, X, t + 0.03, Z, PALE); return [X, t + 0.08, Z];
  },
  // глинобитный дом: плоские крыши уступами, навес цвета игрока
  dunes: (k, { x0, x1, z0, z1, cx, cz, w, d, sole, lvl, form, r, p }) => {
    const h = 0.78 + r(1) * 0.32 + (lvl - 1) * 0.1, tone = 0.9 + r(2) * 0.1, wall: C = [PLASTER[0] * tone, PLASTER[1] * tone, PLASTER[2] * tone], roof = (x: number, y: number, z: number, a: number, b: number) => { for (const s of [-1, 1]) k.box(a, 0.14, 0.07, x, y + 0.05, z + s * (b / 2 - 0.035), wall).box(0.07, 0.14, b, x + s * (a / 2 - 0.035), y + 0.05, z, wall); k.box(a - 0.1, 0.03, b - 0.1, x, y + 0.01, z, TERRA); };
    k.box(w, h + sole, d, cx, (h - sole) / 2, cz, wall); roof(cx, h, cz, w, d); const s = r(3) > 0.5 ? 1 : -1, uw = w * (0.45 + r(4) * 0.15), ud = d * 0.62, uh = form % 4 === 3 && lvl < 2 ? 0 : 0.5 + r(5) * 0.28 + (lvl - 1) * 0.12, ux = cx + s * (w - uw) / 2, uz = z0 + ud / 2;
    if (uh) { k.box(uw, uh, ud, ux, h + uh / 2, uz, wall); if (form % 3 === 0 || lvl > 2) k.dome(ux, h + uh, uz, Math.min(uw, ud) * 0.42); else roof(ux, h + uh, uz, uw, ud); k.arch(ux, h + 0.1, uz + ud / 2, 0.18, 0.34, 0, GLASS, 0.5); }
    // навес на крыше и над входом
    const ax = cx - s * w * 0.24; if (form % 2) { for (const q of [-1, 1]) k.box(0.04, 0.42, 0.04, ax + q * w * 0.18, h + 0.2, z1 - 0.12, TIMBER); k.box(w * 0.46, 0.035, d * 0.52, ax, h + 0.42, z1 - d * 0.28, WHITE, 1); } else k.box(0.34, 0.06, 0.24, ax, h + 0.05, z1 - 0.3, BLOOM[(r(6) * 3) | 0]).box(0.05, 0.5, 0.05, ax, h + 0.2, z1 - 0.06, TIMBER);
    k.arch(ax, 0, z1 + 0.01, 0.3, 0.56, 0, DARK, 0.5).arch(cx + s * w * 0.24, 0.28, z1 + 0.01, 0.17, 0.3, 0, GLASS, 0.5); k.beam([ax - 0.26, 0.64, z1 + 0.26], [ax + 0.26, 0.64, z1 + 0.26], 0.03, TIMBER); k.L.push(new Kit(null as unknown as Assets, 1).box(0.56, 0.03, 0.34, 0, 0, 0, WHITE, 1).L[0].rotateX(0.35).translate(ax, 0.68, z1 + 0.14)); for (let i = 0; i < 5; i++) k.cyl(0.028, 0.028, 0.16, 0, 0, 0, TIMBER, 5).L[k.L.length - 1].rotateX(Q).translate(x0 + (w * (i + 0.5)) / 5, h - 0.14, z1 + 0.05);
    if (!p.right) k.arch(x1, 0.3, cz, 0.16, 0.3, Q, GLASS, 0.5); if (!p.left) { k.arch(x0, 0.3, cz, 0.16, 0.3, -Q, GLASS, 0.5); k.cyl(0.09, 0.06, 0.22, x0 - 0.12, 0.1, z1 - 0.15, TERRA, 9); } return [ux, h + uh + 0.1, uz];
  },
  // приморский дом: белёные стены, черепица с широким свесом, арки и ставни
  sea: (k, { x0, x1, z0, z1, cx, cz, w, d, sole, lvl, form, r, p }) => {
    const n = form % 3 === 0 ? 3 : form % 3 === 1 ? 2 : 1, h = 0.32 + n * 0.42 + (lvl - 1) * 0.1, tone: C = ([[0.95, 0.94, 0.9], [0.95, 0.86, 0.72], [0.94, 0.8, 0.72], [0.95, 0.94, 0.9]] as C[])[p.wall % 4], shut = SHUT[(r(1) * 4) | 0], row = p.left || p.right; k.box(w, h + sole, d, cx, (h - sole) / 2, cz, tone).box(w + (row ? 0 : 0.04), 0.14, d + 0.04, cx, 0.05, cz, STONE);
    const rise = 0.36 + r(2) * 0.1; k.gable(w, d, cx, h, cz, rise, tone, row || form % 2 === 0, row ? 0.0 : 0.13, r(3) > 0.6 ? [0.84, 0.78, 0.72] : WHITE, 1); if (row) k.box(w, 0.05, d + 0.2, cx, h, cz, TERRA);
    const s = r(4) > 0.5 ? 1 : -1; k.arch(cx - s * w * 0.24, 0, z1 + 0.01, 0.34, 0.56, 0, DARK); if (form % 2) k.arch(cx + s * w * 0.2, 0, z1 + 0.01, 0.44, 0.56, 0, TIMBER); else win(cx + s * w * 0.22, 0.36); function win(x: number, y: number) { k.box(0.17, 0.27, 0.05, x, y, z1, GLASS); for (const q of [-1, 1]) k.box(0.08, 0.29, 0.05, x + q * 0.135, y, z1 + 0.02, shut); }
    for (let i = 1; i < n; i++) for (const q of [-1, 1]) win(cx + q * w * 0.23, 0.42 + i * 0.42); if (n > 1) { const bx = cx - s * w * 0.23; k.box(0.5, 0.05, 0.2, bx, 0.66, z1 + 0.1, STONE); for (let i = 0; i < 5; i++) k.box(0.02, 0.16, 0.02, bx - 0.22 + i * 0.11, 0.76, z1 + 0.19, DARK); k.box(0.5, 0.025, 0.03, bx, 0.84, z1 + 0.19, DARK); for (let i = 0; i < 3; i++) k.ball(0.055, bx - 0.15 + i * 0.15, 0.73, z1 + 0.2, i % 2 ? BLOOM[(r(5) * 3) | 0] : LEAF); }
    if (!p.right) { k.box(0.05, 0.26, 0.17, x1, h * 0.6, cz, GLASS); if (r(6) > 0.5) for (let i = 0; i < 5; i++) k.box(0.2, 0.13 * (i + 1), 0.17, x1 + 0.1, 0.065 * (i + 1), z1 - 0.15 - i * 0.17, tone); } if (!p.left) { k.box(0.05, 0.26, 0.17, x0, h * 0.6, cz, GLASS); if (r(7) > 0.5) for (let i = 0; i < 6; i++) k.ball(0.1, x0 - 0.02, 0.12 + i * 0.13, cz + 0.25 + Math.sin(i) * 0.08, i > 3 ? BLOOM[2] : LEAF); } if (lvl > 2) k.box(0.42, 0.4, 0.42, cx + s * w * 0.2, h + rise * 0.8, cz, tone).tent(cx + s * w * 0.2, h + rise * 0.8 + 0.2, cz, 0.38, 0.2, 4);
    const X = cx - s * w * 0.28, Z = cz - d * 0.2; k.box(0.17, 0.5, 0.17, X, h + rise * 0.8, Z, tone).box(0.23, 0.05, 0.23, X, h + rise * 0.8 + 0.27, Z, TERRA); return [X, h + rise * 0.8 + 0.3, Z];
  },
  // хижина на сваях: помост, плетёные стены, высокая соломенная крыша
  isles: (k, { x0, x1, z0, z1, cx, cz, w, d, sole, lvl, form, r, p }) => {
    const y = 0.3, h = 0.52 + (lvl - 1) * 0.12; for (const x of [x0 + 0.1, cx, x1 - 0.1]) for (const z of [z0 + 0.1, z1 - 0.05]) k.cyl(0.05, 0.055, y + sole, x, (y - sole) / 2, z, TIMBER, 6); k.box(w, 0.07, d + 0.12, cx, y, cz + 0.05, TIMBER); const hw = w - (p.left || p.right ? 0.12 : 0.28), hd = d - 0.34, hz = cz - 0.1; const row = p.left || p.right;
    const round = !row && form % 3 === 1; if (round) k.cyl(hd * 0.56, hd * 0.56, h, cx, y + h / 2, hz, PLASTER, 12).thatch(cx, y + h, hz, hd * 0.86, 0.95 + r(1) * 0.2); else { k.box(hw, h, hd, cx, y + h / 2, hz, PLASTER); const rise = 0.72 + r(1) * 0.24; k.gable(hw, hd, cx, y + h, hz, rise, PLASTER, row || form % 3 === 0, row ? 0.06 : 0.17, THATCH, 0, 0.12); if (row || form % 3 === 0) k.box(hw + (row ? 0.12 : 0.3), 0.07, 0.16, cx, y + h + rise + 0.13, hz, WHITE, 1); else k.box(0.16, 0.07, hd + 0.3, cx, y + h + rise + 0.13, hz, WHITE, 1); }
    const f = round ? hz + hd * 0.56 : hz + hd / 2; k.arch(cx, y + 0.03, f + 0.01, 0.28, h * 0.82, 0, DARK); if (!round) for (const s of [-1, 1]) k.box(0.18, 0.2, 0.05, cx + s * hw * 0.32, y + h * 0.55, f, GLASS); k.box(0.36, 0.34, 0.025, cx - 0.42 * (r(2) > 0.5 ? 1 : -1), y + h * 0.5, f + 0.05, WHITE, 1); for (let i = 0; i < 3; i++) k.box(0.34, 0.035, 0.09, cx, 0.06 + i * 0.09, z1 + 0.28 - i * 0.08, TIMBER);
    for (const s of [-1, 1]) k.box(0.04, 0.3, 0.04, cx + s * (w / 2 - 0.06), y + 0.16, z1 + 0.06, TIMBER); if (!p.right) k.box(0.05, 0.05, 0.9, x1 + 0.12, 0.42, cz, TIMBER).box(0.16, 0.1, 0.75, x1 + 0.12, 0.34, cz, LOG); if (lvl > 1) k.lantern(cx + w * 0.4, z1 + 0.12, 0.75); if (lvl > 2) k.flag(cx + hw * 0.3, y + h + 0.45, hz, 0.7); return [cx, y + h + 1.0, hz];
  },
};

/** Дом в обычае нынешнего края. */
export function hutGeo(p: HousePlan, lvl: number): House {
  const r = (k: number) => hash2(p.seed, k, 6), E = 0.995, id = LAND.id as Exclude<LandId, 'valley'>, hw = 0.74 + r(20) * 0.12, x0 = p.left ? -E : -hw, x1 = p.right ? E : hw, z0 = p.back ? -E : -0.72, z1 = p.front ? E : 0.66 + r(21) * 0.06, k = new Kit(null as unknown as Assets, lvl);
  const smoke = HUT[id](k, { x0, x1, z0, z1, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, sole: p.row ? 0.6 : 0.05, lvl, form: p.form, r, p }); if (lvl > 1 && !p.front) k.pennant(x0 + 0.14, id === 'passes' ? 0.72 : 1.0, z1 + 0.06, 0.55);
  if (lvl > 3) { const ridge = Math.max(...k.L.map((g) => { g.computeBoundingBox(); const b = g.boundingBox!; return b.max.x - b.min.x > 0.5 ? b.max.y : 0; })); const flat = id === 'dunes'; /* у дома с плоской крышей башенка стоит на террасе перед верхним ярусом */ homeTop(k, lvl, x0, x1, z1, z0, (x0 + x1) / 2, flat ? z1 - 0.2 : (z0 + z1) / 2, flat ? 0.98 + r(1) * 0.32 + (lvl - 1) * 0.1 : ridge, !p.front); }
  return { geo: mergeGeos(k.L), smoke };
}
