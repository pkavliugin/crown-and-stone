// Иконка и обложки для страницы на Яндекс Играх. Постановочные кадры, не снимки игры: правила каталога снимков на обложке не допускают.
// Запуск: node tools/film/promo.mjs <папка>. Нужен запущенный `npx vite --port 5199`.
import { execFileSync } from 'node:child_process'; import { existsSync, mkdirSync, readFileSync } from 'node:fs'; import { createRequire } from 'node:module'; import path from 'node:path'; import sharp from 'sharp';
const { chromium } = createRequire(import.meta.url)('playwright'), root = path.resolve(import.meta.dirname, '../..'), out = path.resolve(process.argv[2] ?? 'promo'), tmp = path.join(out, '.raw'); mkdirSync(tmp, { recursive: true });
const shot = (scene, w, h, k) => { const f = path.join(tmp, `${scene}-${w}.jpg`); /* снятый кадр не снимаем дважды: удалите .raw, чтобы переснять */ if (!existsSync(f)) execFileSync('node', [path.join(root, 'tools/film/still.cjs'), scene, w, h, k, f], { stdio: 'inherit' }); return readFileSync(f).toString('base64'); };
const font = (s) => readFileSync(path.join(root, `node_modules/@fontsource/monomakh/files/monomakh-${s}-400-normal.woff2`)).toString('base64');
const b = await chromium.launch();
const page = async (img, w, h, css, text, file) => {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  await p.setContent(`<style>@font-face{font-family:U;src:url(data:font/woff2;base64,${font('cyrillic')});unicode-range:U+0301,U+0400-045F}@font-face{font-family:U;src:url(data:font/woff2;base64,${font('latin')});unicode-range:U+0000-00FF}
    body{margin:0;width:${w}px;height:${h}px;overflow:hidden;position:relative}img{position:absolute;inset:0;width:100%;height:100%;filter:brightness(1.1) saturate(1.1) contrast(1.03)}
    h1{position:absolute;margin:0;font:400 100px/1.1 U;white-space:pre;color:transparent;background:linear-gradient(#fffbe9 10%,#ffe3a0 55%,#e2a53f 95%);background-size:100% 1.1em;-webkit-background-clip:text;background-clip:text;padding:.05em .1em .18em;filter:drop-shadow(0 2px 1px #1a0f04e0) drop-shadow(0 4px 14px #07101ab0);${css}}</style><img src="data:image/jpeg;base64,${img}"><h1>${text}</h1>`);
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(150); await sharp(await p.screenshot()).removeAlpha().png().toFile(path.join(out, file)); await p.close();
};
const icon = shot('icon', 512, 512, 2); await page(icon, 512, 512, '', '', 'icon-512.png');
const c = shot('cover', 800, 470, 2), wide = shot('cover', 1560, 520, 1.5);
for (const [l, t, k] of [['ru', 'Корона\nи Камень', 1], ['en', 'Crown\nand Stone', 0.84]]) { await page(c, 800, 470, `left:24px;top:8px;font-size:${90 * k}px`, t, `cover-800x470-${l}.png`); await page(wide, 1560, 520, `left:60px;top:22px;font-size:${112 * k}px`, t, `cover-1560x520-${l}.png`); }
await b.close();
