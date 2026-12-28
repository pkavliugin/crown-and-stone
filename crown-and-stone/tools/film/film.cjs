// Съёмка ролика: node tools/film/film.cjs <кадр|all> <ширина> <высота> <папка> [шаг]. Нужен запущенный `npx vite --port 5199`.
// Игровое время двигается по кадрам, поэтому скорость компьютера на ролик не влияет.
const { chromium } = require('playwright'); const fs = require('fs'); const [, , name, W, H, dir, step = '1'] = process.argv; const FPS = 24;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const id of name === 'all' ? ['river', 'castle', 'march', 'battle'] : name.split(',')) {
    const p = await b.newPage({ viewport: { width: +W, height: +H } }); p.on('pageerror', (e) => console.log('Ошибка:', e.message)); await p.addInitScript(() => { window.WebSocket = class { addEventListener() {} send() {} }; }); await p.goto('http://localhost:5199/tools/film/index.html'); fs.mkdirSync(`${dir}/${id}`, { recursive: true });
    const sec = await p.evaluate(async (id) => { const m = await import('/tools/film/stage.js'), S = await m.stage(document.querySelector('canvas')); window.S = S; window.C = m.SHOTS[id]; C.prep(S); return C.sec; }, id); const n = Math.min(Math.round(sec * FPS), +process.env.N || 1e9), t0 = Date.now();
    for (let i = 0; i < n; i++) {
      const d = await p.evaluate(([i, n, tall, fps, skip]) => { S.step(1 / fps); for (const [x, z, a] of C.fires ?? []) { const y = Math.max(S.h(x, z), 0) + (z < 86 ? 1.6 : 0.1); for (let j = 0; j < 3; j++) S.v.fx.fire(x + (Math.random() - 0.5) * a, y, z + (Math.random() - 0.5) * a, a); if (Math.random() < 0.35) S.v.fx.smoke(x, y + 0.8, z, 2.2 * a, 0.75); } S.trails(); if (skip) return null; S.frame(1 / fps, C.cam(i / (n - 1), tall)); return document.querySelector('canvas').toDataURL('image/jpeg', 0.95); }, [i, n, +H > +W, FPS, i % +step !== 0]);
      if (d) fs.writeFileSync(`${dir}/${id}/${String(i).padStart(4, '0')}.jpg`, Buffer.from(d.split(',')[1], 'base64'));
    }
    console.log(id, n, 'кадров', ((Date.now() - t0) / 1000) | 0, 'с'); await p.close();
  } await b.close();
})().catch((e) => { console.log('FAIL', e.message.slice(0, 600)); process.exit(1); });
