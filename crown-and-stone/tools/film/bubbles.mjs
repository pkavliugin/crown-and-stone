// Картинки для версии Яндекса: рядом с трубкой Антона и дяди Луки летят мыльные пузыри, а чаша не тлеет. Запуск: node tools/film/bubbles.mjs
import path from 'node:path';
import sharp from 'sharp';
const A = path.resolve(import.meta.dirname, '../../public/assets'), B = path.resolve(import.meta.dirname, '../../yandex/assets');
/** Где чаша трубки на снимке, сколько точек в ширине чаши, какой радиус у её верха. */
const SPOTS = { 'champs.jpg': [697, 333, 20], 'tale-anton.jpg': [1667, 516, 50], 'tale-night.jpg': [1266, 561, 24], 'cast/luka.jpg': [1095, 321, 20] };
const ball = (x, y, r) => `<g transform="translate(${x} ${y})"><circle r="${r}" fill="url(#b)"/><circle r="${r * 0.96}" fill="none" stroke="url(#e)" stroke-width="${r * 0.1}"/><ellipse cx="${-r * 0.38}" cy="${-r * 0.42}" rx="${r * 0.2}" ry="${r * 0.12}" fill="#fff" transform="rotate(-40 ${-r * 0.38} ${-r * 0.42})"/></g>`;
for (const [f, [x, y, k]] of Object.entries(SPOTS)) {
  const { width, height } = await sharp(path.join(A, f)).metadata(), at = [[0, -0.45, 0.62], [0.75, -1.5, 0.42], [0.2, -2.35, 0.7], [1.5, -2.9, 0.5], [0.9, -4.0, 0.85], [2.2, -4.5, 0.38]];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><defs><radialGradient id="b"><stop offset=".5" stop-color="#dff2ff" stop-opacity=".12"/><stop offset="1" stop-color="#cfeaff" stop-opacity=".5"/></radialGradient><linearGradient id="e" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".4" stop-color="#8fe3ff"/><stop offset=".7" stop-color="#ffb3ec"/><stop offset="1" stop-color="#fff3a8"/></linearGradient></defs>${at.map(([a, b, r]) => ball(x + a * k, y + b * k, r * k)).join('')}</svg>`;
  await sharp(path.join(A, f)).composite([{ input: Buffer.from(svg) }]).jpeg({ quality: 86, mozjpeg: true }).toFile(path.join(B, f)); console.log(f);
}
