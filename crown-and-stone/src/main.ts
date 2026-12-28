import './ui/style.css';
import { Sound } from './audio';
import { Game } from './game';
import { Assets } from './render/assets';
import { Choice, el, showMenu } from './ui/menu';

const BASE = 'assets/'; const ui = document.getElementById('ui')!; let canvas = document.getElementById('view') as HTMLCanvasElement; const sound = new Sound(); let assets: Promise<Assets> | null = null; let progress = 0;
if (!document.getElementById('pack-bin')) document.documentElement.style.setProperty('--hero', `url("${new URL(BASE + 'hero.jpg', location.href).href}")`);
const load = () => (assets ??= Assets.load(BASE, (k) => (progress = k)).catch((e) => { assets = null; throw e; }));

async function play(c: Choice) {
  sound.unlock(); const l = el('div', 'load', `<h2>${'Корона и Камень'}</h2><div class="hp pr"><i style="width:0"></i></div><p>Возводим мир…</p>`); ui.append(l); const bar = l.querySelector('i')!; const t = setInterval(() => (bar.style.width = progress * 90 + '%'), 80);
  try {
    const a = await load(); bar.style.width = '95%'; await new Promise((r) => setTimeout(r, 60)); const fresh = document.createElement('canvas'); fresh.id = 'view'; canvas.replaceWith(fresh); canvas = fresh;
    const g = new Game(a, canvas, ui, c, sound, (again) => { g.destroy(); if (again) void play({ ...c, seed: c.seed + 1 }); else menu(); }); if (import.meta.env.DEV || location.hash === '#debug') Object.assign(window, { g }); l.remove(); if (location.hash !== '#still') g.start();
  } catch (e) { console.error(e); l.innerHTML = `<h2>Не получилось запустить</h2><p style="max-width:44ch">${/webgl|context/i.test(String(e)) ? 'Браузер не смог включить 3D-графику (WebGL 2). Обновите браузер или включите аппаратное ускорение в его настройках.' : 'Не загрузились файлы игры. Проверьте соединение и попробуйте снова.'}</p>`; const b = el('button', 'btn', 'Назад'); b.onclick = () => { l.remove(); menu(); }; l.append(b); } finally { clearInterval(t); }
}
function menu() { showMenu(ui, (c) => void play(c), () => { sound.unlock(); sound.play('click'); }); load().catch(() => {}); }
const q = new URLSearchParams(location.search); if (import.meta.env.DEV && q.has('dev')) void import('./dev').then((m) => m.dev(canvas, BASE, q)); else menu();
