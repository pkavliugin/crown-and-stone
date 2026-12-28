// Один кадр: node tools/film/still.cjs <сцена> <ширина> <высота> <плотность> <файл> ['{"p":[..],"l":[..],"fov":34}']. Нужен запущенный `npx vite --port 5199`.
const { chromium } = require('playwright'); const fs = require('fs'); const [, , id, W, H, D, file, cam = 'null'] = process.argv;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: +W, height: +H }, deviceScaleFactor: +D }); p.on('pageerror', (e) => console.log('Ошибка:', e.message)); p.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 1500)));
  await p.addInitScript(() => { window.WebSocket = class { addEventListener() {} send() {} }; }); await p.goto('http://localhost:5199/tools/film/index.html');
  const d = await p.evaluate(async ([id, cam]) => { const { STILLS } = await import('/tools/film/stills.js'); return STILLS[id](document.querySelector('canvas'), JSON.parse(cam)); }, [id, cam]);
  fs.writeFileSync(file, Buffer.from(d.img.split(',')[1], 'base64')); console.log(id, JSON.stringify(d.pins ?? '')); await b.close();
})().catch((e) => { console.log('FAIL', e.message.slice(0, 600)); process.exit(1); });
