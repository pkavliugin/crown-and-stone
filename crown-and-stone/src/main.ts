import './ui/style.css';
import './ui/realm.css';
import './ui/hero.css';
import './ui/codex.css';
import { Sound } from './audio';
import { Game } from './game';
import { Assets, assetUrl } from './render/assets';
import { suggestQuality } from './gpu';
import { YANDEX, adBreak, connect, playing, ready } from './platform';
import { store } from './store';
import { showCampaign } from './ui/campaign';
import { Choice, el, showMenu } from './ui/menu';
import { enrich } from './ui/boon';
import { SaveData, SaveInfo, loadGame } from './saves';
import { restore } from './sim/save';
import { saveTitle } from './ui/saves';

const BASE = 'assets/'; const ui = document.getElementById('ui')!; let canvas = document.getElementById('view') as HTMLCanvasElement; const sound = new Sound(); if (YANDEX) connect(window.ysdk ?? null, sound); let assets: Promise<Assets> | null = null; let progress = 0;
if (!document.getElementById('pack-bin')) for (const [k, f] of [['--hero', 'hero.jpg'], ['--hero-tall', 'hero-tall.jpg'], ['--realm', 'realm.jpg'], ['--champs', 'champs.jpg'], ...['vlada', 'anton', 'andrey', 'yaroslava', 'night'].map((b) => [`--tale-${b}`, `tale-${b}.jpg`]), ...['summer', 'autumn', 'winter', 'desert', 'sea', 'isles'].map((b) => [`--land-${b}`, `land-${b}.jpg`])]) document.documentElement.style.setProperty(k, `url("${new URL(assetUrl(BASE, f), location.href).href}")`);
const load = () => (assets ??= Assets.load(BASE, (k) => (progress = k)).catch((e) => { assets = null; throw e; }));

/** Понятное сообщение вместо чёрного экрана; строка внизу нужна, чтобы прислать её разработчику. */
function fail(e: unknown, l: HTMLElement) {
  console.error(e); const text = /webgl|context/i.test(String(e)) ? 'Браузер не смог включить 3D-графику (WebGL 2). Обновите браузер или включите аппаратное ускорение в его настройках. Если оно включено, выберите в меню графику «Простая».' : 'Не получилось запустить игру. Попробуйте снова или выберите в меню графику «Простая».';
  l.innerHTML = `<h2>Игра не запустилась</h2><p style="max-width:44ch">${text}</p><p style="max-width:44ch;opacity:.6;user-select:text"></p>`; l.lastElementChild!.textContent = String(e).slice(0, 200); const b = el('button', 'btn', 'В меню'); b.onclick = () => { l.remove(); menu(); }; l.append(b); if (!l.isConnected) ui.append(l);
}
/** Сохранение не открылось: объясняем и предлагаем, что можно сделать. Само сохранение не трогаем. */
function stale(s: SaveInfo, c: Choice | null, broken: boolean, l: HTMLElement) {
  l.innerHTML = `<h2>${saveTitle(s).name}</h2><p style="max-width:44ch">${broken ? 'Не получилось прочитать это сохранение.' : s.mission ? 'С тех пор эта миссия в игре изменилась, и продолжить её с этого места нельзя. Пройденные миссии и герои на месте.' : 'Это сохранение сделано в прежней версии игры, и новая его не понимает.'}</p>`;
  if (c && s.mission) { const b = el('button', 'btn go', 'Начать миссию заново'); b.onclick = () => { l.remove(); void play(c); }; l.append(b); } const b = el('button', 'btn', 'В меню'); b.onclick = () => { l.remove(); menu(); }; l.append(b);
}
/** rich: игрок посмотрел рекламу и начинает с полной казной. */
async function play(c: Choice | null, save?: SaveInfo, rich = false) {
  sound.unlock(); const l = el('div', 'load', `<h1>Корона и Камень</h1><div class="hp pr"><i style="width:0"></i></div><p>Возводим мир…</p>`); ui.append(l); const bar = l.querySelector('i')!; const t = setInterval(() => (bar.style.width = progress * 90 + '%'), 80);
  try {
    const a = await load(); bar.style.width = '95%'; await new Promise((r) => setTimeout(r, 60)); const fresh = document.createElement('canvas'); fresh.id = 'view'; canvas.replaceWith(fresh); canvas = fresh;
    let data: SaveData | undefined, w; if (save) { try { data = await loadGame(save.id); } catch (e) { console.error(e); } if (!data) { stale(save, null, true, l); return; } c = { ...(data.world.opt as Choice), quality: quality() }; try { w = restore(data.world); } catch (e) { console.warn(e); stale(save, c, false, l); return; } } if (!c) return; const at = c;
    const g = new Game(a, canvas, ui, at, sound, async (to, back) => {
      g.destroy(); if (YANDEX) { playing(false); if (to !== 'load' && to !== 'aided') { const rest = el('div', 'load'); rest.append(el('h1', '', document.title)); ui.append(rest); await adBreak(); rest.remove(); } }
      if (to === 'again' || to === 'aided') void play(at.mission ? at : { ...at, seed: at.seed + 1 }, undefined, to === 'aided'); else if (to === 'load' && back) void play(null, back); else if (to === 'menu') menu(); else campaign(at.mission?.id, to === 'next');
    }, save && data && w ? { party: save.party, world: w, desk: data.desk } : undefined); if (YANDEX && rich) enrich(g.w); if (import.meta.env.DEV || location.hash === '#debug') Object.assign(window, { g }); g.onCrash = (e) => { try { g.destroy(); } catch { /* уже разрушена */ } playing(false); fail(e, el('div', 'load')); }; l.remove(); if (location.hash !== '#still') g.start();
  } catch (e) { fail(e, l); } finally { clearInterval(t); }
}
/** Графика берётся из меню, а не из сохранения: его могли сделать при другой настройке. */
const quality = () => { try { return (JSON.parse(store.get('cs-opt2') ?? '{}') as Partial<Choice>).quality ?? suggestQuality(); } catch { return suggestQuality(); } };
const click = () => { sound.unlock(); sound.play('click'); };
function campaign(from?: string, next = false) { showCampaign(ui, (c) => void play(c), menu, click, load, from, next); }
function menu() { const pack = load(); pack.catch(() => {}); if (YANDEX) void pack.then(ready, ready); showMenu(ui, (c, rich) => void play(c, undefined, rich), click, () => campaign(), pack, (s) => void play(null, s), sound); }
const q = new URLSearchParams(location.search); if (import.meta.env.DEV && q.has('dev')) void import('./dev').then((m) => m.dev(canvas, BASE, q)); else menu();
