// Сохранения: ход миссии живёт в переменных её сценария, снаружи до них не добраться.
// При сборке каждый сценарий, то есть функция, которая возвращает { update() {…}, … }, получает поле keep: прочитать свои переменные и вернуть их на место (src/sim/save.ts).
import { createHash } from 'node:crypto';
import path from 'node:path';
import { parseAst } from 'vite';

const SIM = path.resolve(import.meta.dirname, '../src/sim');
/** Имена, которые заводит объявление, в том числе разбором: const { w, c } = …, const [a] = … */
function namesOf(p) {
  if (!p) return []; if (p.type === 'Identifier') return [p.name]; if (p.type === 'ObjectPattern') return p.properties.flatMap((q) => namesOf(q.type === 'RestElement' ? q.argument : q.value));
  if (p.type === 'ArrayPattern') return p.elements.flatMap(namesOf); if (p.type === 'AssignmentPattern') return namesOf(p.left); return p.type === 'RestElement' ? namesOf(p.argument) : [];
}
/** Отпечаток сценария. Правка русских слов его не меняет, правка правил меняет: старое сохранение такой миссии уже не подойдёт. */
const print = (s) => createHash('sha256').update(s.replace(/[А-Яа-яЁё«»]+/g, '').replace(/\s+/g, '')).digest('hex').slice(0, 10);

export function addKeep(code) {
  const cuts = [];
  const look = (f) => {
    const body = f.body?.type === 'BlockStatement' ? f.body.body : []; const obj = body.find((s) => s.type === 'ReturnStatement')?.argument; if (obj?.type !== 'ObjectExpression' || !obj.properties.some((p) => p.type === 'Property' && p.key.name === 'update')) return;
    const decl = body.filter((s) => s.type === 'VariableDeclaration'), all = decl.flatMap((d) => d.declarations.flatMap((v) => namesOf(v.id))), vars = decl.filter((d) => d.kind === 'let').flatMap((d) => d.declarations.flatMap((v) => namesOf(v.id)));
    const more = obj.properties.filter((p) => p.type === 'SpreadElement'), at = more.length ? more[more.length - 1].end : obj.start + 1, own = `{ sig: '${print(code.slice(f.start, f.end))}', get: () => ({ ${all.join(', ')} }), set: (__v) => { ${vars.map((v) => `${v} = __v.${v};`).join(' ')} } }`;
    cuts.push([at, `${more.length ? ',' : ''} keep: [${more.map((p) => `...(${code.slice(p.argument.start, p.argument.end)}.keep ?? []), `).join('')}${own}]${more.length ? '' : ','}`]);
  };
  const walk = (n) => { if (!n || typeof n !== 'object') return; if (Array.isArray(n)) { n.forEach(walk); return; } if (/Function/.test(n.type ?? '')) look(n); for (const k in n) if (k !== 'type' && n[k] && typeof n[k] === 'object') walk(n[k]); };
  walk(parseAst(code, { lang: 'ts' }).body); if (!cuts.length) return null; let out = '', p = 0; for (const [at, text] of cuts.sort((a, b) => a[0] - b[0])) { out += code.slice(p, at) + text; p = at; } return out + code.slice(p);
}
/** Ставится раньше перевода: отпечаток считается по русскому тексту и одинаков на обоих языках. */
export function keep() { return { name: 'crown-keep', enforce: 'pre', transform(code, id) { const f = id.split('?')[0]; if (!f.endsWith('.ts') || path.relative(SIM, f).startsWith('..') || !/\bupdate\(\)/.test(code)) return null; const out = addKeep(code); return out === null ? null : { code: out, map: null }; } }; }
