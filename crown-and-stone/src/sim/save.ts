// Запись партии и её восстановление. Мир это живой граф объектов: бойцы, здания, очереди, замыслы компьютера, переменные сценария миссии.
// Сохраняем его целиком таблицей объектов со ссылками. При загрузке заново строим мир с теми же настройками и кладём записанное поверх: всё, что было в мире с начала партии,
// остаётся теми же объектами, поэтому сценарии, которые их помнят, продолжают работать, а поля, которых в старой записи ещё не было, получают обычные значения.
import { Ai } from './ai';
import { Navy } from './ai-navy';
import { Blows } from './blows';
import { Mission } from './campaign';
import { BUILDINGS, DIFF, UNITS } from './defs';
import { PathFinder } from './path';
import { Peace } from './peace';
import { Places } from './places';
import { Rng } from './rng';
import { Trials } from './trials';
import { Building, Entity, GameOptions, World } from './world';

/** Меняйте, когда старые записи больше нельзя прочитать. Новые поля и новые здания этого не требуют. */
export const FORMAT = 1;
/** Записанная партия не подходит к этой версии игры. */
export class Stale extends Error {}

type Dict = Record<string, unknown>;
/** Простое значение как есть; [n] объект из таблицы; ['=путь'] то, что задано правилами игры; ['@путь'] то, что было в мире с начала партии. */
type Val = unknown;
type Rec =
  | { k: 'e'; o: Dict } /* боец, здание, залежь */ | { k: 'a'; b?: string; v: Val[] } | { k: 'm'; b?: string; v: Val[] } | { k: 's'; b?: string; v: Val[] } | { k: 't'; b?: string; v: Uint8Array }
  | { k: 'd'; of: 'u' | 'b'; id: string; o: Dict } /* особое описание бойца или здания: чем оно отличается от обычного */ | { k: 'o'; b?: string; o: Dict; /** Поля, которые были с начала партии и исчезли. */ gone?: string[] } | { k: 'c'; c: string; b?: string; o: Dict };
export interface Snapshot { format: number; opt: GameOptions; /** С чего начиналась миссия: сценарий и расстановка. */ sig: string; world: Val; vars: Val[]; table: Rec[] }
interface Keep { sig: string; get(): Dict; set(v: Dict): void }

const CLASSES = { World, Mission, Ai, Navy, Blows, Peace, Places, Trials, Rng } as const;
const nameOf = new Map<object, string>(Object.entries(CLASSES).map(([k, c]) => [c.prototype, k]));
const isObj = (v: unknown): v is object => (typeof v === 'object' && v !== null) || typeof v === 'function';
const isEntity = (v: object): v is Entity => { const e = v as Entity; return typeof e.id === 'number' && (e.kind === 'unit' || e.kind === 'building' || e.kind === 'node'); };
const plain = (v: object) => { const p = Object.getPrototypeOf(v) as unknown; return p === Object.prototype || p === null; };

// ---------- то, что задано правилами ----------
let rules: { path: Map<object, string>; at: Map<string, object> } | null = null;
/** Описания зданий, карт, городов и прочего не записываем, а запоминаем, где они лежат: после обновления игры партия продолжится по новым числам. */
function known() {
  if (rules) return rules; const path = new Map<object, string>(), at = new Map<string, object>(), all = import.meta.glob<Dict>(['./**/*.ts', '!./save.ts', '!./guide.ts'], { eager: true });
  const add = (v: unknown, p: string) => { if (!isObj(v) || path.has(v)) return; path.set(v, p); at.set(p, v); if (Array.isArray(v)) v.forEach((e: unknown, i) => add(e, `${p}/${isObj(e) && typeof (e as Dict).id === 'string' ? (e as Dict).id : i}`)); else if (typeof v === 'object' && plain(v)) for (const k in v) add((v as Dict)[k], `${p}/${k}`); };
  for (const f of Object.keys(all).sort()) for (const k of Object.keys(all[f]).sort()) add(all[f][k], `${f.replace(/^\.\/|\.ts$/g, '')}/${k}`); return (rules = { path, at });
}

// ---------- то, что было с начала партии ----------
interface Births { path: Map<object, string>; at: Map<string, object>; keys: Map<object, string[]>; sig: string }
const births = new WeakMap<World, Births>();
const keepsOf = (w: World) => (w.mission ? (((w.mission as unknown as Dict).script as { keep?: Keep[] }).keep ?? []) : []);
/** Запомнить, каким мир родился. Вызывают один раз, сразу после new World и до первого хода. */
export function watch(w: World): World {
  const { path: fixed } = known(), b: Births = { path: new Map(), at: new Map(), keys: new Map(), sig: '' };
  const add = (v: unknown, p: string) => {
    if (!isObj(v) || b.path.has(v) || fixed.has(v) || (typeof v === 'object' && isEntity(v)) || v === w.events) return; b.path.set(v, p); b.at.set(p, v); if (typeof v === 'function' || v instanceof PathFinder || ArrayBuffer.isView(v)) return;
    if (Array.isArray(v)) v.forEach((e, i) => add(e, `${p}/${i}`)); else if (v instanceof Map) { let i = 0; for (const [k, e] of v) { add(k, `${p}/${i}k`); add(e, `${p}/${i++}`); } } else if (v instanceof Set) { let i = 0; for (const e of v) add(e, `${p}/${i++}`); } else { b.keys.set(v, Object.keys(v)); for (const k in v) add((v as Dict)[k], `${p}/${k}`); }
  };
  add(w, 'w'); keepsOf(w).forEach((k, i) => { const vars = k.get(); for (const n in vars) add(vars[n], `s${i}/${n}`); });
  if (w.mission) { let h = 7; const mix = (s: string) => { for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0; }; for (const e of w.byId.values()) mix(e.id + e.type); b.sig = [h >>> 0, ...keepsOf(w).map((k) => k.sig)].join('.'); }
  births.set(w, b); return w;
}

// ---------- запись ----------
export function snapshot(w: World): Snapshot {
  const b = births.get(w); if (!b) throw new Error('no watch(w)'); const fixed = known().path, table: Rec[] = [], seen = new Map<object, number>();
  const val = (v: unknown, where: string): Val => {
    if (!isObj(v)) return v; const f = fixed.get(v); if (f !== undefined) return ['=' + f]; if (typeof v === 'function' || v instanceof PathFinder) { const p = b.path.get(v); if (p === undefined) throw new Error(`function in save: ${where}`); return ['@' + p]; }
    let i = seen.get(v); if (i === undefined) { i = table.length; seen.set(v, i); table.push(null as unknown as Rec); table[i] = rec(v, where); } return [i];
  };
  const fields = (v: object, where: string, skip?: Dict) => { const o: Dict = {}; for (const k of Object.keys(v)) { const e = (v as Dict)[k]; if (!skip || e !== skip[k]) o[k] = v === w && k === 'events' ? val([], k) : val(e, `${where}.${k}`); } return o; };
  const rec = (v: object, where: string): Rec => {
    if (isEntity(v)) return { k: 'e', o: fields(v, v.type) }; const at = b.path.get(v);
    if (Array.isArray(v)) return { k: 'a', b: at, v: v.map((e) => val(e, where + '[]')) }; if (v instanceof Map) return { k: 'm', b: at, v: [...v].flatMap(([k, e]) => [val(k, where), val(e, where)]) }; if (v instanceof Set) return { k: 's', b: at, v: [...v].map((e) => val(e, where)) }; if (ArrayBuffer.isView(v)) return { k: 't', b: at, v: (v as Uint8Array).slice() };
    if (!plain(v)) { const c = nameOf.get(Object.getPrototypeOf(v) as object); if (!c) throw new Error(`unknown class: ${where}`); return { k: 'c', c, b: at, o: fields(v, c) }; }
    const id = (v as Dict).id; if (typeof id === 'string' && 'hp' in v && 'armor' in v && 'cls' in v && id in UNITS) return { k: 'd', of: 'u', id, o: fields(v, id, UNITS[id as 'worker'] as unknown as Dict) }; if (typeof id === 'string' && 'hp' in v && 'size' in v && id in BUILDINGS) return { k: 'd', of: 'b', id, o: fields(v, id, BUILDINGS[id as 'house'] as unknown as Dict) };
    const gone = b.keys.get(v)?.filter((k) => !(k in v)); return { k: 'o', b: at, o: fields(v, where), ...(gone?.length ? { gone } : {}) };
  };
  return { format: FORMAT, opt: structuredClone(w.opt), sig: b.sig, world: val(w, 'w'), vars: keepsOf(w).map((k) => val(k.get(), 'script')), table };
}

// ---------- загрузка ----------
/** Поднять партию из записи. Бросает Stale, если запись не подходит к этой версии игры. */
export function restore(s: Snapshot): World { try { return build(s); } catch (e) { throw e instanceof Stale ? e : new Stale(String(e)); } }
function build(s: Snapshot): World {
  if (s.format !== FORMAT) throw new Stale('format'); const w = watch(new World(structuredClone(s.opt))), b = births.get(w)!, fixed = known().at; if (b.sig !== s.sig) throw new Stale('mission changed');
  const root = s.table[(s.world as [number])[0]] as Rec & { k: 'c' }; if (root.o.n !== w.n) throw new Stale('map size');
  // сначала находим или создаём сами объекты, потом заполняем: ссылки между ними идут по кругу
  const old = [...w.byId.values()], used = new Set<object>(), objs: object[] = [];
  const born = <T extends object>(p: string | undefined, ok: (v: object) => boolean): T | undefined => { const v = p === undefined ? undefined : b.at.get(p); if (!v || used.has(v) || !ok(v)) return undefined; used.add(v); return v as T; };
  s.table.forEach((r, i) => { if (r.k !== 'e') return; const o = r.o as unknown as Entity, e = w.byId.get(o.id); if (e && e.kind === o.kind && e.type === o.type && !used.has(e)) { used.add(e); objs[i] = e; } });
  s.table.forEach((r, i) => {
    if (objs[i]) return;
    switch (r.k) {
      case 'e': { const o = r.o as unknown as Entity; objs[i] = o.kind === 'unit' ? w.addUnit(o.type, o.owner, o.x, o.z) : o.kind === 'building' ? w.addBuilding(o.type, o.owner, o.cx, o.cz) : w.addNode(o.type, o.cx, o.cz, o.v, o.max); break; }
      case 'a': objs[i] = born(r.b, Array.isArray) ?? []; break; case 'm': objs[i] = born(r.b, (v) => v instanceof Map) ?? new Map(); break; case 's': objs[i] = born(r.b, (v) => v instanceof Set) ?? new Set(); break;
      case 't': objs[i] = born(r.b, (v) => ArrayBuffer.isView(v) && v.constructor === r.v.constructor && (v as Uint8Array).length === r.v.length) ?? r.v.slice(); break; case 'o': objs[i] = born(r.b, plain) ?? {}; break;
      case 'd': { const base = r.of === 'u' ? UNITS[r.id as 'worker'] : BUILDINGS[r.id as 'house']; if (!base) throw new Stale(r.id); objs[i] = { ...base }; break; }
      case 'c': { const c = CLASSES[r.c as keyof typeof CLASSES], d = DIFF[w.opt.difficulty], p = r.o.p as number, e = born(r.b, (v) => v instanceof c); objs[i] = e ?? (c === Rng ? new Rng(0) : c === Ai ? new Ai(w, p, d) : c === Navy ? new Navy(w, p, d) : null)!; if (!objs[i]) throw new Stale(r.c); }
    }
  });
  const val = (v: Val): unknown => { if (!Array.isArray(v)) return v; const q = v[0] as number | string; if (typeof q === 'number') return objs[q]; const e = (q[0] === '=' ? fixed : b.at).get(q.slice(1)); if (!e) throw new Stale(q); return e; };
  for (const e of old) if (!used.has(e)) e.dead = true; const events = w.events;
  s.table.forEach((r, i) => {
    const t = objs[i]; switch (r.k) {
      case 'a': { const a = t as unknown[]; a.length = 0; for (const e of r.v) a.push(val(e)); break; } case 'm': { const m = t as Map<unknown, unknown>; m.clear(); for (let j = 0; j < r.v.length; j += 2) m.set(val(r.v[j]), val(r.v[j + 1])); break; } case 's': { const m = t as Set<unknown>; m.clear(); for (const e of r.v) m.add(val(e)); break; }
      case 't': (t as Uint8Array).set(r.v); break; default: for (const k in r.o) (t as Dict)[k] = val(r.o[k]); if (r.k === 'o') for (const k of r.gone ?? []) delete (t as Dict)[k];
    }
  });
  events.length = 0; w.events = events; keepsOf(w).forEach((k, i) => k.set(val(s.vars[i]) as Dict)); for (const e of w.buildings as Building[]) if (!e.def) throw new Stale(e.type); return w;
}
