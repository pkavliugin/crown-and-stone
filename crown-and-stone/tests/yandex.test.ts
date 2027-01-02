import { describe, expect, it } from 'vitest';
import { fill } from '../src/i18n';
import { merge } from '../src/yandex/cloud';
import { allTexts, dictionary, translate, yandexTexts } from '../tools/i18n.mjs';

// Версия для Яндекс Игр: там нельзя табак и алкоголь. Новый текст о них должен получить замену в yandex/texts.json.
describe('версия для Яндекс Игр', () => {
  const swap = yandexTexts(), all = allTexts(), d = dictionary();
  const RU = /табак|табач|курил(?!а[сь])|закур|прикур|раскур|курит|пив[оа]([^а-яё]|$)|пьян|нетрезв|сидр|(^|[^а-яё])вин(о|ом|а)([^а-яё]|$)|подымили/i, EN = /tobacco|cigar|smok(ing|ed) (room|pipe)|\b(beer|ale|wine|drunk|drunkard|tipsy|cider|booze)\b/i;
  it('каждая замена относится к тексту игры', () => expect(Object.keys(swap).filter((k) => !all.has(k))).toEqual([]));
  it('не осталось табака и алкоголя', () => { const left: string[] = []; for (const k of all) { const [ru, en] = swap[k] ?? [k, d.find('', k) ?? '']; if (RU.test(ru)) left.push(ru); if (EN.test(en)) left.push(en); } expect(left).toEqual([]); });
  it('замена не теряет вставок и букв', () => { for (const [k, [ru, en]] of Object.entries(swap)) { const n = (s: string) => (s.match(/\{\d+/g) ?? []).sort().join(); expect(n(ru), k).toBe(n(k)); expect(n(en), k).toBe(n(k)); expect(en).not.toMatch(/[а-яё]/i); } });
  it('подставляется вместо обоих языков', () => {
    const out = translate('const a = `Пиво: ${n}`;', 'x.ts', () => undefined, { 'Пиво: {0}': ['Квас: {0}', 'Kvass: {0}'] })!, run = (en: boolean) => new Function('__en', '__fill', 'n', `${out.slice(out.indexOf('; ') + 2)} return a;`)(en, fill, 3) as string; expect(run(false)).toBe('Квас: 3'); expect(run(true)).toBe('Kvass: 3');
  });
});
describe('прогресс в облаке', () => {
  it('из двух устройств остаётся лучшее', () => {
    expect(JSON.parse(merge('cs-campaign', '{"stars":{"a":1,"b":3},"flags":{"x":true}}', '{"stars":{"a":2,"c":1},"flags":{"y":true}}'))).toEqual({ stars: { a: 2, b: 3, c: 1 }, flags: { x: true, y: true } });
    expect(JSON.parse(merge('cs-champs', '{"anton":{"xp":5,"bonus":0}}', '{"anton":{"xp":9,"bonus":1},"vlada":{"xp":1,"bonus":0}}'))).toEqual({ anton: { xp: 9, bonus: 1 }, vlada: { xp: 1, bonus: 0 } });
  });
  it('испорченная запись не ломает вторую', () => { expect(JSON.parse(merge('cs-campaign', 'мусор', '{"stars":{"a":2}}')).stars).toEqual({ a: 2 }); expect(JSON.parse(merge('cs-champs', null, undefined))).toEqual({}); });
});
