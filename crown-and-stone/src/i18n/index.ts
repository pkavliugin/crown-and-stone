import { YANDEX } from '../platform';
import { store } from '../store';

/** Язык игры. Тексты в коде русские, английские лежат в en/ и подставляются при сборке (tools/i18n.mjs), поэтому смена языка перезагружает страницу. */
export type Lang = 'ru' | 'en';
export const LANGS: [Lang, string][] = [['ru', 'Русский'], ['en', 'English']];
/** У Яндекса в адресе игры есть свой lang, поэтому там наш называется иначе. */
const KEY = 'cs-lang', ASK = YANDEX ? 'cs-lang' : 'lang', known = (v: string | null | undefined): v is Lang => v === 'ru' || v === 'en';
/** Сначала адрес (?lang=en), потом прежний выбор. Кто уже играл или понимает по-русски, видит русский; остальные новички английский. */
function pick(): Lang {
  if (typeof document === 'undefined') return 'ru'; const asked = new URLSearchParams(location.search).get(ASK); if (known(asked)) return asked; const saved = store.get(KEY); if (known(saved)) return saved;
  if (YANDEX) { const l = window.ysdk?.environment.i18n.lang; if (l) return /^(ru|be|uk|kk|uz)$/.test(l) ? 'ru' : 'en'; } // язык сообщает площадка, догадки по браузеру не нужны
  return store.get('cs-opt2') || (navigator.languages ?? [navigator.language]).some((l) => /^(ru|be|uk|kk|ky)\b/i.test(l)) ? 'ru' : 'en';
}
export const LANG: Lang = pick();
export const EN = LANG === 'en';
if (typeof document !== 'undefined') { document.documentElement.lang = LANG; document.title = EN ? 'Crown and Stone' : 'Корона и Камень'; }

export function setLang(l: Lang) {
  store.set(KEY, l); const u = new URL(location.href); if (store.get(KEY) === l) u.searchParams.delete(ASK); else u.searchParams.set(ASK, l);
  if (u.href === location.href) location.reload(); else location.replace(u.href);
}
/** Подставляет значения в английскую строку: {0} это само значение, {0#worker|workers} слово по числу. */
export function fill(text: string, args: unknown[]): string { return text.replace(/\{(\d+)(?:#([^|}]*)\|([^}]*))?\}/g, (_, i, one, many) => (one === undefined ? String(args[+i]) : Math.abs(Number(args[+i])) === 1 ? one : many)); }
