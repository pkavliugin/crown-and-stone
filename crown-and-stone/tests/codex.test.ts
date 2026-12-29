import { expect, it } from 'vitest';
import { MISSIONS, SAGAS } from '../src/sim/campaign';
import { CHAMP_IDS } from '../src/sim/heroes';
import { CODEX, SHELVES, kinOf } from '../src/sim/sagas/codex';

const shots = Object.keys(import.meta.glob('../public/assets/cast/*.jpg')).map((p) => p.replace(/^.*\/|\.jpg$/g, ''));
const all = SHELVES.flatMap((s) => s.ids);
it('в энциклопедии каждый персонаж стоит в одном разделе, у всех есть статья и портрет', () => {
  expect(new Set(all).size).toBe(all.length); expect(all.filter((id) => !(CHAMP_IDS as string[]).includes(id)).sort()).toEqual(Object.keys(CODEX).sort());
  expect(shots.sort()).toEqual(Object.keys(CODEX).sort());
});
it('связи ведут к существующим статьям, продолжения открываются настоящими миссиями', () => {
  const ids = new Set([...MISSIONS, ...SAGAS.flatMap((s) => s.missions)].map((m) => m.id));
  for (const id of all) { expect(kinOf(id).length, id).toBeGreaterThan(0); for (const k of kinOf(id)) { expect(all, `${id}: ${k}`).toContain(k); expect(k).not.toBe(id); } for (const m of CODEX[id]?.later?.after ?? []) expect(ids.has(m), m).toBe(true); }
});
it('в статьях нет длинных тире', () => { for (const e of Object.values(CODEX)) expect([e.name, e.who, ...e.facts.flat(), ...e.text, e.later?.text].join(' ')).not.toMatch(/[—–]/); });
