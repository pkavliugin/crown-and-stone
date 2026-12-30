import { expect, it } from 'vitest';
import { MISSIONS, SAGAS } from '../src/sim/campaign';
import { CHAMP_IDS } from '../src/sim/heroes';
import { ARMS } from '../src/sim/arms';
import { BUILDINGS, NODES, TECHS, UNITS } from '../src/sim/defs';
import { HEROES, LORE, RELICS } from '../src/sim/finds';
import { CHAPTERS, pageAbout, pageOf } from '../src/sim/guide';
import { MAPS } from '../src/sim/maps';
import { FOLK } from '../src/sim/peace';
import { TRIALS } from '../src/sim/trials';
import { CURIOS, WARES } from '../src/sim/wares';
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

const pages = CHAPTERS.flatMap((c) => c.parts.flatMap((q) => q.ids)), page = (id: string) => pageOf(id)!;
const words = (id: string) => { const p = page(id); return [p.name, p.who, ...(p.facts ?? []).flat(), ...(p.text ?? []), ...(p.tips ?? []), ...(p.blocks ?? []).flatMap((b) => [b.h, ...b.rows.flatMap((r) => [r.name ?? '', r.text, r.note ?? ''])])]; };
it('в справочнике есть всё, что встречается в игре: здания, бойцы, звери, карты, города, науки, оружие и находки', () => {
  expect(new Set(pages).size).toBe(pages.length);
  for (const id of Object.keys(BUILDINGS)) expect(pages, id).toContain(id === 'camp' ? 't:camps' : 'b:' + id);
  for (const id of Object.keys(UNITS)) expect(pages, id).toContain(pageAbout('unit', id));
  for (const id of Object.keys(NODES)) expect(pages, id).toContain(pageAbout('node', id));
  for (const m of MAPS) expect(pages).toContain('m:' + m.id); FOLK.forEach((_, i) => expect(pages).toContain('f:' + i));
  const text = pages.flatMap(words).join(' '); for (const q of [...Object.values(TECHS), ...Object.values(RELICS), ...Object.values(LORE), ...Object.values(ARMS), ...Object.values(WARES), ...CURIOS, ...Object.values(TRIALS)]) expect(text, q.name).toContain(q.name);
});
it('у каждого здания и бойца есть совет', () => { for (const id of pages.filter((q) => /^[bu]:/.test(q))) if (!(id.slice(2) in HEROES)) expect(page(id).tips?.length, id).toBeGreaterThan(0); });
it('ссылки справочника ведут к статьям, строки заполнены, длинных тире и пропусков нет', () => {
  for (const id of pages) {
    const p = page(id), to = [...(p.kin ?? []), ...(p.blocks ?? []).flatMap((b) => b.rows.flatMap((r) => (r.to ? [r.to] : [])))]; for (const k of to) expect([...pages, ...all], `${id}: ${k}`).toContain(k); expect(p.kin, id).not.toContain(id);
    for (const t of words(id)) { expect(t, id).not.toMatch(/undefined|NaN|\[object|—|–|\.\.(?!\.)| {2}/); } expect(p.blocks?.every((b) => b.rows.length > 0) ?? true, id).toBe(true);
  }
});
