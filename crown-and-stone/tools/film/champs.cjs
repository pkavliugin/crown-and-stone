// Портреты четырёх героев в один ряд: node tools/film/champs.cjs [файл]. Нужен запущенный `npx vite --port 5199`.
const { chromium } = require('playwright'); const path = require('path'); const sharp = require('sharp'); const W = 420, H = 560, OUT = process.argv[2] || path.join(__dirname, '../../public/assets/champs.jpg');
const SHOTS = [
  { id: 'vlada', dir: 0.2, set: [['church', -2.6, -5.4], ['fountain', 1.2, -4.6]], friends: [['worker', -1.35, -1.1, 0.7], ['spearman', 1.5, -1.3, -0.4]] },
  { id: 'anton', dir: 0.25, set: [['tavern', -3.4, -5.6], ['house', 1.6, -5.4]] },
  { id: 'andrey', dir: 0.1, at: 0.42, set: [['workshop', -3.2, -6.2], ['blacksmith', 2.2, -5.4]] },
  { id: 'yaroslava', dir: 0.15, set: [['column', -2.6, -5.2], ['house', 1.4, -6]] },
];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const one = async (s) => {
    const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2 }); p.on('pageerror', (e) => console.log('Ошибка:', e.message)); await p.goto('http://127.0.0.1:5199/?dev=valley&flat&reveal&q=high'); await p.waitForFunction('window.ready', null, { timeout: 120000 });
    await p.evaluate((s) => {
      const { w, v } = window, n = w.n / 2; for (const q of [...w.nodes]) w.removeNode(q); w.setClock({ hour: 12, nights: false });
      for (const [t, x, z] of s.set) w.addBuilding(t, 0, Math.round(n + x), Math.round(n + z), true).lvl = 2; for (let i = 0; i < 26; i++) { const x = Math.round(n - 13 + i), z = Math.round(n - 9 - ((i * 7) % 3)); if (!w.occ[z * w.n + x]) w.nodes.push(w.addNode ? w.addNode('tree', x, z) : null); } w.nodes = w.nodes.filter(Boolean);
      const h = w.addHero(0, { id: s.id, xp: 0, bonus: 0, skills: [] }, n, n, { pets: true }); h.dir = s.dir; h.hold = true; for (const [t, x, z, d] of s.friends ?? []) { const u = w.addUnit(t, 0, n + x, n + z); u.dir = d; u.hold = true; } run(0.5); h.x = h.px = n; h.z = h.pz = n; h.dir = s.dir;
      v.ringB.material.visible = false; v.crownB.mesh.material.visible = false; const old = v.updateCam.bind(v); v.crags = v.crags.filter((c) => Math.hypot(c.x - n, c.z - n) > 4 || c.z < n - 2); v.focus(n, n, true); v.gd = v.dist = 11; const y = v.terrain.h(n, n);
      v.updateCam = (dt) => { old(dt); v.cam.fov = 30; v.cam.position.set(n + 0.1 + (s.at ?? 0), y + 2.35, n + 4.1); v.cam.lookAt(n + (s.at ?? 0), y + 0.82, n); v.cam.updateProjectionMatrix(); v.cam.updateMatrixWorld(); }; shot(14);
    }, s);
    const img = await p.screenshot(); await p.close(); return sharp(img).resize(W, H).modulate({ brightness: 1.12, saturation: 1.12 }).toBuffer();
  };
  const l = await Promise.all(SHOTS.map(one)); await sharp({ create: { width: W * 4, height: H, channels: 3, background: '#000' } }).composite(l.map((input, i) => ({ input, left: i * W, top: 0 }))).jpeg({ quality: 84, mozjpeg: true }).toFile(OUT); await b.close();
})().catch((e) => { console.log('FAIL', e.message.slice(0, 600)); process.exit(1); });
