// Складывает dist-yandex/ в архив для Консоли Яндекс Игр и проверяет то, за что площадка возвращает игру.
import fs from 'node:fs';
import path from 'node:path';
import { zipSync } from 'three/examples/jsm/libs/fflate.module.js';

const ROOT = path.resolve(import.meta.dirname, '..'), D = path.join(ROOT, 'dist-yandex'), OUT = path.join(ROOT, 'crown-and-stone-yandex.zip'), files = {}; let size = 0;
for (const e of fs.readdirSync(D, { recursive: true, withFileTypes: true })) if (e.isFile()) { const f = path.join(e.parentPath, e.name), name = path.relative(D, f).split(path.sep).join('/'), data = fs.readFileSync(f); size += data.length; files[name] = [data, { level: /\.(jpg|mp4|woff2)$/.test(name) ? 0 : 9 }]; }
const bad = [], text = (re) => Object.entries(files).filter(([n]) => /\.(js|html|css)$/.test(n)).some(([, [d]]) => re.test(d.toString('utf8')));
if (!files['index.html']) bad.push('нет index.html в корне'); if (!files['index.html']?.[0].toString().includes('/sdk.js')) bad.push('не подключён SDK'); if (size > 100e6) bad.push('больше 100 МБ');
for (const n in files) if (/[^\x21-\x7e]/.test(n)) bad.push(`пробел или кириллица в имени: ${n}`); if (text(/t\.me\//)) bad.push('осталась внешняя ссылка');
if (bad.length) { console.error('Архив не собран:\n' + bad.join('\n')); process.exit(1); }
fs.writeFileSync(OUT, zipSync(files)); console.log(path.basename(OUT), (fs.statSync(OUT).size / 1e6).toFixed(1), 'МБ, распакованный', (size / 1e6).toFixed(1), 'МБ');
