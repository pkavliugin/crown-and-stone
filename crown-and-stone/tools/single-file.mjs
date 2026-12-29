// Складывает готовую сборку dist/ в один HTML-файл: его можно открыть без сервера.
import fs from 'node:fs';
import path from 'node:path';

const D = path.resolve(import.meta.dirname, '../dist'), read = (f) => fs.readFileSync(path.join(D, f)), b64 = (f) => read(f).toString('base64');
const html = read('index.html').toString();
const js = html.match(/src="\.\/(assets\/[^"]+\.js)"/)[1], css = html.match(/href="\.\/(assets\/[^"]+\.css)"/)[1];
const style = read(css).toString().replace(/url\((?:\.\/)?([\w.-]+\.woff2)\)/g, (_, f) => `url(data:font/woff2;base64,${b64('assets/' + f)})`).replace(/<\/style/gi, '<\\/style');
const code = read(js).toString().replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
const about = 'Средневековая 3D-стратегия в реальном времени на русском языке, RTS в духе Stronghold и Age of Empires. Игрок добывает дерево, еду, камень и золото, строит город, обучает войско и разрушает замки компьютерных соперников. Четыре карты: зелёная долина, осенние озёра, снежные перевалы и пустыня.';
const out = `<!DOCTYPE html>
<html lang="ru"><head><meta charset="utf-8"><title>Корона и Камень</title><meta name="claude:search" content="${about}">
<meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no">
<style>${style}</style><style>:root{${[['hero', 'hero'], ['realm', 'realm'], ['champs', 'champs'], ...['summer', 'autumn', 'winter', 'desert', 'sea', 'isles'].map((b) => ['land-' + b, 'land-' + b]), ...['vlada', 'anton', 'andrey', 'yaroslava', 'night'].map((b) => ['tale-' + b, 'tale-' + b]), ...fs.readdirSync(path.join(D, 'assets/cast')).map((f) => ['cast-' + f.slice(0, -4), 'cast/' + f.slice(0, -4)])].map(([k, f]) => `--${k}:url(data:image/jpeg;base64,${b64(`assets/${f}.jpg`)})`).join(';')}}</style></head>
<body><canvas id="view"></canvas><div id="ui"></div>
<script type="application/json" id="pack-json">${read('assets/pack.json')}</script>
<script type="text/plain" id="pack-bin">${b64('assets/pack.bin')}</script>
<script type="module">${code}</script></body></html>
`;
fs.writeFileSync(path.join(D, 'crown-and-stone.html'), out);
console.log('dist/crown-and-stone.html', (out.length / 1e6).toFixed(1), 'МБ');
