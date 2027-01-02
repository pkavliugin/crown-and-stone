import type { Sound } from './audio';

declare const __YANDEX__: boolean;
/** Сборка для Яндекс Игр (npm run build:yandex). В обычной сборке всё, что за этим условием, выбрасывается. */
export const YANDEX: boolean = typeof __YANDEX__ !== 'undefined' && __YANDEX__;

/** То, что нам нужно от SDK Яндекс Игр: https://yandex.ru/dev/games/doc/ru/sdk/sdk-about */
export interface Ysdk {
  environment: { i18n: { lang: string } };
  features: { LoadingAPI?: { ready(): void }; GameplayAPI?: { start(): void; stop(): void } };
  adv: { showFullscreenAdv(o: { callbacks: { onOpen?: () => void; onClose?: (shown: boolean) => void; onError?: (e: unknown) => void } }): void; showRewardedVideo?(o: { callbacks: { onOpen?: () => void; onRewarded?: () => void; onClose?: () => void; onError?: (e: unknown) => void } }): void };
  on(e: 'game_api_pause' | 'game_api_resume', f: () => void): void;
  getPlayer(): Promise<YPlayer>;
}
export interface YPlayer { getData(keys?: string[]): Promise<Record<string, unknown>>; setData(d: Record<string, unknown>, flush?: boolean): Promise<unknown> }

let sdk: Ysdk | null = null, sound: Sound | null = null, going = false, told = false;
/** Площадка попросила остановиться: показывает рекламу или игрок ушёл на другую вкладку. */
let held = false;
export const halted = () => held;

/** Связать площадку со звуком игры. SDK к этому времени уже запущен (src/yandex/start.ts) или недоступен. */
export function connect(s: Ysdk | null, snd: Sound) {
  sdk = s; sound = snd; addEventListener('blur', () => snd.hush('blur', true)); addEventListener('focus', () => snd.hush('blur', false));
  // меню браузера по правой кнопке и долгому нажатию площадка не разрешает нигде
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  s?.on('game_api_pause', () => { held = true; snd.hush('platform', true); }); s?.on('game_api_resume', () => { held = false; snd.hush('platform', false); });
}
/** Игрок может начинать. */
export function ready() { if (told) return; told = true; try { sdk?.features.LoadingAPI?.ready(); } catch (e) { console.warn(e); } }
/** Идёт партия или нет: меню, пауза и окна не в счёт. Пока площадка держит паузу, разметку ведёт она сама. */
export function playing(on: boolean) { if (!sdk || held || on === going) return; going = on; try { const g = sdk.features.GameplayAPI; if (on) g?.start(); else g?.stop(); } catch (e) { console.warn(e); } }

/** Реклама на весь экран в перерыве между партиями. Как часто её показывать, решает площадка. Игра продолжится, даже если реклама не ответит. */
export function adBreak(wait = 4000): Promise<void> {
  const s = sdk; if (!s) return Promise.resolve();
  return new Promise((ok) => {
    const snd = sound; let over = false; const end = () => { if (over) return; over = true; clearTimeout(t); snd?.hush('ad', false); ok(); }, t = setTimeout(end, wait);
    try { s.adv.showFullscreenAdv({ callbacks: { onOpen: () => { clearTimeout(t); if (!over) snd?.hush('ad', true); }, onClose: end, onError: (e) => { console.warn(e); end(); } } }); } catch (e) { console.warn(e); end(); }
  });
}

/** Есть ли у площадки реклама за награду. Без неё кнопок с наградами в игре нет. */
export const canReward = () => YANDEX && typeof sdk?.adv.showRewardedVideo === 'function';
/** Реклама за награду, только по нажатию игрока. Ответ: досмотрел или нет. Если реклама не открылась за отведённое время, награды нет. */
export function rewarded(wait = 10000): Promise<boolean> {
  const s = sdk; if (!s?.adv.showRewardedVideo) return Promise.resolve(false);
  return new Promise((ok) => {
    const snd = sound; let over = false, got = false; const end = () => { if (over) return; over = true; clearTimeout(t); snd?.hush('ad', false); ok(got); }, t = setTimeout(end, wait);
    try { s.adv.showRewardedVideo!({ callbacks: { onOpen: () => { clearTimeout(t); if (!over) snd?.hush('ad', true); }, onRewarded: () => { got = true; }, onClose: end, onError: (e) => { console.warn(e); end(); } } }); } catch (e) { console.warn(e); end(); }
  });
}
