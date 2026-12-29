import { expect, it } from 'vitest';
import { MISSIONS, SAGAS } from '../src/sim/campaign';
import { BIO } from '../src/sim/sagas/bio';

it('дороги кампаний героев связаны: каждая миссия открывается, развилки парные', () => {
  for (const s of SAGAS) {
    const ids = s.missions.map((m) => m.id), open = new Set<string>(); expect(new Set(ids).size).toBe(ids.length); if (!s.hero) continue; expect(new Set(s.missions.map((m) => m.act)).size).toBe(4); expect([...new Set(s.missions.map((m) => m.n))]).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    for (const m of s.missions) { for (const a of m.after ?? []) expect(ids).toContain(a); if (m.twin) { const t = s.missions.find((q) => q.id === m.twin)!; expect(t.twin).toBe(m.id); expect(t.n).toBe(m.n); expect(t.after).toEqual(m.after); } if (!m.after || m.after.some((a) => open.has(a))) open.add(m.id); } expect(open.size).toBe(ids.length);
  }
});
it('точки одной главы не стоят друг на друге', () => { for (const s of SAGAS) for (const a of s.missions) for (const b of s.missions) if (a !== b && a.at && b.at && a.act === b.act) expect(Math.hypot((a.at[0] - b.at[0]) * 14.25, (a.at[1] - b.at[1]) * 7.97), `${a.id} и ${b.id}`).toBeGreaterThan(60); });
it('в текстах миссий нет длинных тире', () => { for (const m of [...MISSIONS, ...SAGAS.flatMap((s) => s.missions)]) expect([m.title, m.place, m.win, m.bonus, m.third, ...m.letter, ...m.goals].join(' ')).not.toMatch(/[—–]/); });
it('у каждого героя есть справка: по строке на главу и без длинных тире', () => { for (const s of SAGAS) if (s.hero) { const b = BIO[s.hero]; expect(b.acts.length).toBe(new Set(s.missions.map((m) => m.act)).size); expect(b.story.length).toBeGreaterThan(1); expect([b.who, ...b.facts.flat(), ...b.story, ...b.acts].join(' ')).not.toMatch(/[—–]/); } });
