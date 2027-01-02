import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { defineConfig } from 'vitest/config';
import { i18n } from './tools/i18n.mjs';
import { keep } from './tools/keep.mjs';
import { yandex } from './tools/yandex.mjs';

/** Отпечаток файлов из public/: он входит в их адрес, поэтому браузер не возьмёт из кэша старые модели к новому коду. */
const hash = createHash('sha256'); for (const f of ['pack.json', 'pack.bin', 'hero.jpg', 'hero-tall.jpg', 'realm.jpg', 'champs.jpg', 'land-summer.jpg', 'land-autumn.jpg', 'land-winter.jpg', 'land-desert.jpg', 'land-sea.jpg', 'land-isles.jpg', 'tale-vlada.jpg', 'tale-anton.jpg', 'tale-andrey.jpg', 'tale-yaroslava.jpg', 'tale-night.jpg', 'intro.mp4', 'intro-tall.mp4', ...readdirSync(new URL('./public/assets/cast/', import.meta.url)).sort().map((f) => `cast/${f}`)]) hash.update(readFileSync(new URL(`./public/assets/${f}`, import.meta.url)));
const mark = JSON.stringify(hash.digest('hex').slice(0, 10));
/** Режим yandex собирает отдельную версию для Яндекс Игр в dist-yandex/, обычная сборка от него не зависит. */
export default defineConfig(({ mode }) => { const ya = mode === 'yandex'; return { base: './', plugins: [keep(), i18n(ya), ...(ya ? [yandex()] : [])], define: { __ASSETS__: mark, __YANDEX__: JSON.stringify(ya) }, build: { outDir: ya ? 'dist-yandex' : 'dist', target: 'es2022', chunkSizeWarningLimit: 1500 }, test: { include: ['tests/**/*.test.ts'] } }; });
