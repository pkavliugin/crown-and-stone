import { describe, expect, it } from 'vitest';
import { fill } from '../src/i18n';
import { problems, translate } from '../tools/i18n.mjs';

// Новый русский текст в игре должен получить перевод в src/i18n/en/<тот же путь>.json, иначе англичане увидят его по-русски.
describe('английский язык', () => {
  const p = problems();
  it('переведён каждый текст', () => expect(p.missing).toEqual([]));
  it('в переводах нет русских букв, чужих вставок и забытых строк', () => expect(p.broken).toEqual([]));
  it('слова согласуются с числом', () => { expect(fill('{0} {0#worker|workers} of {1}', [1, 'Ford'])).toBe('1 worker of Ford'); expect(fill('{0} {0#worker|workers}', [3])).toBe('3 workers'); });
  it('русский текст остаётся рядом с английским', () => {
    const dict: Record<string, string> = { 'Дом': 'House', 'Есть {0}: {1}': '{1}, {0}' }, out = translate("const a = 'Дом', b = `Есть ${n}: ${'Дом'}`;", 'x.ts', (_, k) => dict[k])!;
    expect(out).toContain('(__en ? "House" : \'Дом\')'); const run = (en: boolean) => new Function('__en', '__fill', 'n', `${out.slice(out.indexOf('; ') + 2)} return b;`)(en, fill, 5) as string; expect(run(true)).toBe('House, 5'); expect(run(false)).toBe('Есть 5: Дом');
  });
});
