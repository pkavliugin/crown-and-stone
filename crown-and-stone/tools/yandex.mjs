// Сборка для Яндекс Игр: своя точка входа, скрипт SDK и картинки без табака. Тексты меняет tools/i18n.mjs по yandex/texts.json.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
export function yandex() {
  let out = '';
  return {
    name: 'crown-yandex', configResolved(c) { out = path.resolve(c.root, c.build.outDir); },
    transformIndexHtml: { order: 'pre', handler: (html) => html.replace('</head>', '<script src="/sdk.js"></script></head>').replace('/src/main.ts', '/src/yandex/start.ts') },
    /** Эти картинки ложатся поверх одноимённых из public/. */
    closeBundle() { if (fs.existsSync(out)) fs.cpSync(path.join(ROOT, 'yandex/assets'), path.join(out, 'assets'), { recursive: true }); },
  };
}
