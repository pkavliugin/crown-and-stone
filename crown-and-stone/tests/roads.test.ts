import { describe, expect, it } from 'vitest';
import { FORMS, Streets } from '../src/render/streets';
import { BuildingId } from '../src/sim/defs';
import { COZY, ROAD, canPave, comfort, hasRoad, pave, roadCells, roadNode, shopCoin, unpave } from '../src/sim/roads';
import { Building, World } from '../src/sim/world';

/** Ровная пустая площадка вокруг середины карты. */
const make = () => { const w = new World({ map: 'valley', seed: 5, opponents: 1, difficulty: 'easy' }); w.players[1].ai = null; w.reveal = true; const p = w.players[0]; p.age = 3; for (const k of ['wood', 'food', 'stone', 'gold'] as const) p.res[k] = 5000; for (const q of [...w.nodes]) if (q.x > 25 && q.x < 75 && q.z > 25 && q.z < 75) w.removeNode(q); for (let z = 25; z < 75; z++) for (let x = 25; x < 75; x++) { const c = z * w.n + x; w.map.terrain[c] = 0; w.land[c] = 1; if (!w.occ[c]) w.pass[c] = 1; } return w; };
const put = (w: World, t: BuildingId, x: number, z: number, lvl = 1): Building => { const b = w.addBuilding(t, 0, x, z, true); if (lvl > 1) w.raise(b, lvl); w.recount(); return b; };
const lay = (w: World, ax: number, az: number, bx: number, bz: number) => pave(w, 0, roadCells({ x: ax, z: az }, { x: bx, z: bz }));

describe('дороги', () => {
  it('ширина две клетки, поворот без дыр и повторов', () => {
    const l = roadCells({ x: 10, z: 10 }, { x: 15, z: 13 }), keys = new Set(l.map((c) => c.x + ',' + c.z)); expect(keys.size).toBe(l.length); expect(l).toHaveLength(2 * 7 + 2 * 3); expect(roadCells({ x: 4, z: 4 }, { x: 4, z: 4 })).toHaveLength(4);
  });
  it('стоит камня, не платится дважды и кончается вместе с камнем', () => {
    const w = make(); put(w, 'house', 40, 40); expect(lay(w, 40, 43, 46, 43)).toBe(16); expect(w.players[0].res.stone).toBe(5000 - 16 * ROAD.stone); expect(lay(w, 40, 43, 46, 43)).toBe(0); expect(w.players[0].res.stone).toBe(5000 - 16 * ROAD.stone);
    w.players[0].res.stone = 3; expect(lay(w, 40, 46, 46, 46)).toBe(3); expect(w.players[0].res.stone).toBe(0); expect(w.roadCount).toBe(19); expect(unpave(w, 0, roadCells({ x: 40, z: 43 }, { x: 46, z: 43 }))).toBe(16); expect(w.roadCount).toBe(3);
  });
  it('только рядом со своими зданиями, по суше и не под стенами', () => {
    const w = make(); put(w, 'house', 40, 40); expect(canPave(w, 0, 40, 42)).toBe(true); expect(canPave(w, 0, 40, 40)).toBe(false); expect(canPave(w, 0, 70, 70)).toBe(false); expect(canPave(w, 1, 40, 42)).toBe(false); w.map.terrain[42 * w.n + 40] = 1; expect(canPave(w, 0, 40, 42)).toBe(false);
  });
  it('здание можно поставить поверх дороги', () => { const w = make(); put(w, 'house', 40, 40); lay(w, 40, 43, 46, 43); expect(w.canPlace('house', 42, 42, 0)).toBe(true); put(w, 'house', 42, 42); expect(hasRoad(w, 42 * w.n + 42, 0)).toBe(false); expect(w.roadCount).toBe(12); expect(w.roads.reduce((s, v) => s + +!!v, 0)).toBe(12); });
  it('свои ходят быстрее, чужим дорога не помогает', () => {
    const time = (owner: number, road: boolean) => { const w = make(); put(w, 'house', 36, 47); put(w, 'house', 46, 47); put(w, 'house', 56, 47); if (road) lay(w, 33, 50, 62, 50); const u = w.addUnit('spearman', owner, 34, 50); w.orderMove([u], 60, 50); let t = 0; while (u.x < 59 && t < 2000) { w.tick(); w.events.length = 0; t++; } return t; };
    const plain = time(0, false), fast = time(0, true); expect(plain).toBeLessThan(2000); expect(fast).toBeLessThan(plain * 0.85); expect(Math.abs(time(1, true) - time(1, false))).toBeLessThan(6);
  });
  it('конец дороги тянется к фасаду и к старой дороге', () => { const w = make(); put(w, 'house', 40, 40); put(w, 'house', 42, 40); expect(roadNode(w, 0, 42, 43.4)).toEqual({ x: 42, z: 43 }); lay(w, 38, 43, 46, 43); expect(roadNode(w, 0, 46.3, 43.4).z).toBe(43); });
});

describe('уют и лавки', () => {
  it('уютному дому нужны улица, зелень и колодец, и он даёт места и настроение', () => {
    const w = make(), h = put(w, 'house', 40, 40), cap = w.players[0].popCap, mood = w.players[0].moodGoal; expect(comfort(w, h)).toEqual({ street: false, green: false, life: false }); lay(w, 38, 43, 46, 43); expect(comfort(w, h).street).toBe(true); put(w, 'well', 38, 40); expect(w.players[0].popCap).toBe(cap); const p = put(w, 'park', 43, 40);
    expect(h.cozy).toEqual({ street: true, green: true, life: true }); expect(w.players[0].popCap).toBe(cap + COZY.pop); expect(w.players[0].moodGoal).toBe(mood + 1); w.demolish(p); w.recount(); expect(w.players[0].popCap).toBe(cap);
  });
  it('дома напротив друг друга делают улицу и без дороги, а улучшенный сквер виден дальше', () => { const w = make(), h = put(w, 'house', 40, 40); put(w, 'house', 40, 44); expect(comfort(w, h).street).toBe(true); const p = put(w, 'park', 50, 40); expect(comfort(w, h).green).toBe(false); w.raise(p); expect(comfort(w, h).green).toBe(true); });
  it('прибавка к настроению ограничена', () => { const w = make(), mood = w.players[0].moodGoal; put(w, 'well', 42, 42, 3); put(w, 'park', 43, 47, 3); for (let i = 0; i < 8; i++) { put(w, 'house', 34 + i * 2, 40); put(w, 'house', 36 + i * 2, 44); } expect(w.buildings.filter((b) => b.cozy?.green && b.cozy.life && b.cozy.street).length).toBeGreaterThan(COZY.mood); expect(w.players[0].moodGoal).toBe(mood + COZY.mood); });
  it('каждый дом платит только ближайшей лавке', () => { const w = make(), a = put(w, 'shop', 40, 40); for (let i = 0; i < 4; i++) put(w, 'house', 42 + i * 2, 40); expect(shopCoin(w, a)).toBe(2); const b = put(w, 'shop', 50, 40); expect(shopCoin(w, a) + shopCoin(w, b)).toBeLessThanOrEqual(2); put(w, 'manor', 37, 40); expect(shopCoin(w, a)).toBeGreaterThanOrEqual(1); });
});

describe('вид улиц у дорог', () => {
  it('дом поворачивается к дороге, она вымощена, рядом фонари', () => { const w = make(), s = new Streets(w), h = put(w, 'house', 40, 40); s.sync(); expect(s.of(h)!.side).toBe(0); lay(w, 43, 36, 43, 46); expect(s.sync()).toBe(true); expect(s.of(h)!.side).toBe(1); expect(s.paving.get(40 * w.n + 43)).toBe(255); expect(s.props.length).toBeGreaterThan(2); expect(s.preview('house', 44, 40, 0).side).toBe(3); });
  it('выбранный фасад держится, даже когда рядом строят', () => { const w = make(), s = new Streets(w), h = put(w, 'house', 40, 40); s.sync(); const f = (s.house(h)!.form + 1) % FORMS; h.face = { form: f }; w.groundVersion++; expect(s.sync()).toBe(true); expect(s.house(h)!.form).toBe(f); put(w, 'manor', 42, 40); w.groundVersion++; s.sync(); expect(s.house(h)!.form).toBe(f); expect(s.house(h)!.right).toBe(true); });
});
