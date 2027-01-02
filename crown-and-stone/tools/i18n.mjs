// Перевод игры. В коде тексты пишутся по-русски, как обычно; при сборке каждая русская строка получает рядом английскую из src/i18n/en/.
// Строка "Готово через ${s} с" ищется в словаре как "Готово через {0} с". Русский вариант кода остаётся ровно тем, что написан.
import fs from 'node:fs';
import path from 'node:path';
import { parseAst } from 'vite';

const ROOT = path.resolve(import.meta.dirname, '..'), SRC = path.join(ROOT, 'src'), EN = path.join(SRC, 'i18n/en');
const RUS = /[А-Яа-яЁё«»]/, SHADER = /#include|gl_Position|gl_FragColor|\bvec3 /;
/** Файлы без текстов для игрока. */
const SKIP = /^(dev\.ts|i18n\/)/;

/** Русский текст узла в виде ключа словаря или null, если переводить нечего. */
function keyOf(n) {
  if (n.type === 'Literal' && typeof n.value === 'string') return RUS.test(n.value) ? n.value : null;
  if (n.type !== 'TemplateLiteral') return null;
  const k = n.quasis.map((q, i) => (i ? `{${i - 1}}` : '') + q.value.cooked).join('');
  return RUS.test(k) && !SHADER.test(k) ? k : null;
}
/** Обходит дерево; visit возвращает true, если дальше разберётся сам. */
function walk(n, visit) {
  if (!n || typeof n !== 'object') return;
  if (Array.isArray(n)) { for (const c of n) walk(c, visit); return; }
  if (typeof n.type === 'string') {
    if (/^TS(TypeAnnotation|TypeAliasDeclaration|InterfaceDeclaration|LiteralType|TypeParameterInstantiation)$/.test(n.type) || n.type === 'ImportDeclaration') return;
    if (visit(n)) return;
  }
  for (const k in n) if (k !== 'type' && k !== 'start' && k !== 'end') { const c = n[k]; if (c && typeof c === 'object') walk(c, visit); }
}
const parse = (code) => parseAst(code, { lang: 'ts' });
const rel = (file) => path.relative(SRC, file).split(path.sep).join('/');

/** Все русские тексты файла по порядку, без повторов. */
export function textsOf(code) { const out = new Set(); walk(parse(code).body, (n) => { const k = keyOf(n); if (k !== null) out.add(k); return false; }); return [...out]; }
/** Файлы игры, в которых ищем тексты. */
export function sources(dir = SRC) { return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => { const f = path.join(dir, e.name); return e.isDirectory() ? sources(f) : f.endsWith('.ts') && !SKIP.test(rel(f)) ? [f] : []; }).sort(); }
/** Словарь: перевод из файла с тем же именем важнее, иначе подойдёт перевод той же строки из любого другого. */
export function dictionary() {
  const own = new Map(), all = new Map(), read = (dir) => { for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) { const f = path.join(dir, e.name); if (e.isDirectory()) read(f); else if (f.endsWith('.json')) { const d = JSON.parse(fs.readFileSync(f, 'utf8')); own.set(path.relative(EN, f).split(path.sep).join('/').replace(/json$/, 'ts'), d); for (const k in d) if (!all.has(k)) all.set(k, d[k]); } } };
  if (fs.existsSync(EN)) read(EN); return { own, find: (file, key) => own.get(file)?.[key] ?? all.get(key) };
}
/** Все русские тексты игры. */
export const allTexts = () => new Set(sources().flatMap((f) => textsOf(fs.readFileSync(f, 'utf8'))));
/** Чего не хватает в словаре и что в нём испорчено. */
export function problems() {
  const d = dictionary(), missing = [], broken = [], used = new Set();
  for (const f of sources()) for (const k of textsOf(fs.readFileSync(f, 'utf8'))) { const e = d.find(rel(f), k); used.add(k); if (e === undefined) missing.push(`${rel(f)}: ${k}`); }
  for (const [f, dict] of d.own) for (const [k, e] of Object.entries(dict)) {
    const n = (k.match(/\{\d+\}/g) ?? []).length; if (RUS.test(e)) broken.push(`${f}: русские буквы в переводе «${e}»`);
    for (const m of e.matchAll(/\{(\d+)/g)) if (+m[1] >= n) broken.push(`${f}: лишняя вставка в «${e}»`); if (!used.has(k)) broken.push(`${f}: такой строки в игре больше нет: «${k}»`);
  }
  return { missing, broken };
}

/** Тексты, которые в версии для Яндекс Игр звучат иначе: [по-русски, по-английски]. Ключ такой же, как в словаре. */
export const yandexTexts = () => JSON.parse(fs.readFileSync(path.join(ROOT, 'yandex/texts.json'), 'utf8'));

/** Заменяет в коде каждый русский текст на выбор из двух языков. В swap лежат тексты, у которых меняются обе стороны. */
export function translate(code, file, find, swap = {}) {
  if (!RUS.test(code)) return null; let hit = false;
  const span = (from, to, nodes) => {
    const cuts = []; for (const n of nodes) walk(n, (q) => { const k = keyOf(q); const own = k !== null && Object.hasOwn(swap, k) ? swap[k] : null, en = own ? own[1] : k === null ? undefined : find(file, k); if (en === undefined) return false; cuts.push([q, en, own?.[0]]); return true; });
    cuts.sort((a, b) => a[0].start - b[0].start); let out = '', at = from;
    for (const [q, en, other] of cuts) {
      out += code.slice(at, q.start); at = q.end; hit = true;
      if (q.type === 'Literal') { out += `(__en ? ${JSON.stringify(en)} : ${other === undefined ? code.slice(q.start, q.end) : JSON.stringify(other)})`; continue; }
      const args = q.expressions.map((e) => span(e.start, e.end, [e])); let ru = '', p = q.start; q.expressions.forEach((e, i) => { ru += code.slice(p, e.start) + args[i]; p = e.end; }); ru += code.slice(p, q.end);
      const list = `[${args.map((a) => `(${a})`).join(', ')}]`; out += `(__en ? __fill(${JSON.stringify(en)}, ${list}) : ${other === undefined ? ru : `__fill(${JSON.stringify(other)}, ${list})`})`;
    }
    return out + code.slice(at, to);
  };
  const body = span(0, code.length, parse(code).body); return hit ? `import { EN as __en, fill as __fill } from ${JSON.stringify(path.join(SRC, 'i18n/index.ts').split(path.sep).join('/'))}; ${body}` : null;
}
export function i18n(yandex = false) {
  let d = dictionary(); const swap = yandex ? yandexTexts() : {};
  return {
    name: 'crown-i18n', enforce: 'pre', buildStart() { d = dictionary(); },
    transform(code, id) { const f = id.split('?')[0]; if (!f.endsWith('.ts')) return null; const r = path.relative(SRC, f).split(path.sep).join('/'); if (r.startsWith('..') || SKIP.test(r)) return null; const out = translate(code, r, d.find, swap); return out === null ? null : { code: out, map: null }; },
  };
}
