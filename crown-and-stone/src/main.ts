import './ui/style.css';
import './ui/realm.css';
import './ui/hero.css';
import './ui/codex.css';
import { Sound } from './audio';
import { Game } from './game';
import { Assets, assetUrl } from './render/assets';
import { showCampaign } from './ui/campaign';
import { Choice, el, showMenu } from './ui/menu';

const BASE = 'assets/'; const ui = document.getElementById('ui')!; let canvas = document.getElementById('view') as HTMLCanvasElement; const sound = new Sound(); let assets: Promise<Assets> | null = null; let progress = 0;
if (!document.getElementById('pack-bin')) for (const [k, f] of [['--hero', 'hero.jpg'], ['--hero-tall', 'hero-tall.jpg'], ['--realm', 'realm.jpg'], ['--champs', 'champs.jpg'], ...['vlada', 'anton', 'andrey', 'yaroslava', 'night'].map((b) => [`--tale-${b}`, `tale-${b}.jpg`]), ...['summer', 'autumn', 'winter', 'desert', 'sea', 'isles'].map((b) => [`--land-${b}`, `land-${b}.jpg`])]) document.documentElement.style.setProperty(k, `url("${new URL(assetUrl(BASE, f), location.href).href}")`);
const load = () => (assets ??= Assets.load(BASE, (k) => (progress = k)).catch((e) => { assets = null; throw e; }));

/** Понятное сообщение вместо чёрного экрана; строка внизу нужна, чтобы прислать её разработчику. */
function fail(e: unknown, l: HTMLElement) {
  console.error(e); const text = /webgl|context/i.test(String(e)) ? 'Браузер не смог включить 3D-графику (WebGL 2). Обновите браузер или включите аппаратное ускорение в его настройках. Если оно включено, выберите в меню графику «Простая».' : 'Не получилось запустить игру. Попробуйте снова или выберите в меню графику «Простая».';
  l.innerHTML = `<h2>Игра не запустилась</h2><p style="max-width:44ch">${text}</p><p style="max-width:44ch;opacity:.6;user-select:text"></p>`; l.lastElementChild!.textContent = String(e).slice(0, 200); const b = el('button', 'btn', 'В меню'); b.onclick = () => { l.remove(); menu(); }; l.append(b); if (!l.isConnected) ui.append(l);
}
async function play(c: Choice) {
  sound.unlock(); const l = el('div', 'load', `<h1>Корона и Камень</h1><div class="hp pr"><i style="width:0"></i></div><p>Возводим мир…</p>`); ui.append(l); const bar = l.querySelector('i')!; const t = setInterval(() => (bar.style.width = progress * 90 + '%'), 80);
  try {
    const a = await load(); bar.style.width = '95%'; await new Promise((r) => setTimeout(r, 60)); const fresh = document.createElement('canvas'); fresh.id = 'view'; canvas.replaceWith(fresh); canvas = fresh;
    const g = new Game(a, canvas, ui, c, sound, (to) => {
      g.destroy();
      if (to === 'again') void play(c.mission ? c : { ...c, seed: c.seed + 1 }); else if (to === 'menu') menu(); else campaign(c.mission?.id, to === 'next');
    }); if (import.meta.env.DEV || location.hash === '#debug') Object.assign(window, { g }); g.onCrash = (e) => { try { g.destroy(); } catch { /* уже разрушена */ } fail(e, el('div', 'load')); }; l.remove(); if (location.hash !== '#still') g.start();
  } catch (e) { fail(e, l); } finally { clearInterval(t); }
}
const click = () => { sound.unlock(); sound.play('click'); };
function campaign(from?: string, next = false) { showCampaign(ui, (c) => void play(c), menu, click, load, from, next); }
function menu() { const ready = load(); ready.catch(() => {}); showMenu(ui, (c) => void play(c), click, () => campaign(), ready); }
const q = new URLSearchParams(location.search); if (import.meta.env.DEV && q.has('dev')) void import('./dev').then((m) => m.dev(canvas, BASE, q)); else menu();
