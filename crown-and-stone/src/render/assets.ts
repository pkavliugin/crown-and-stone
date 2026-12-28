import * as THREE from 'three';

/** Отпечаток файлов моделей и заставки, его подставляет vite.config.ts. */
declare const __ASSETS__: string;
/** Адрес файла из public/assets, который меняется вместе с содержимым. */
export const assetUrl = (base: string, file: string) => `${base}${file}?v=${__ASSETS__}`;

interface GeoInfo { n: number; i: number; wide: boolean; scale: number; pivot: [number, number, number]; pos: number; nor: number; col: number; idx: number; joints?: number; weights?: number; tool?: number }
export interface Anim { start: number; count: number; dur: number; loop: boolean; hit: number }
export interface Part { name: string; geo: THREE.BufferGeometry; pivot: THREE.Vector3 }
export interface UnitModel { geo: THREE.BufferGeometry; bones: number; tex: THREE.DataTexture; anims: Record<string, Anim> }
interface Manifest { fps: number; models: Record<string, (GeoInfo & { name: string })[]>; units: Record<string, { geo: GeoInfo; bones: number; frames: number; tex: number; anims: Record<string, Anim> }> }

export class Assets {
  models = new Map<string, Part[]>(); units = new Map<string, UnitModel>(); fps = 20;
  static async load(base: string, onProgress?: (k: number) => void): Promise<Assets> {
    const inl = inlinePack(); const [man, bin] = inl ?? await Promise.all([fetch(assetUrl(base, 'pack.json')).then((r) => ok(r).json() as Promise<Manifest>), fetchBin(assetUrl(base, 'pack.bin'), onProgress)]);
    const a = new Assets(); a.fps = man.fps;
    for (const [k, parts] of Object.entries(man.models)) a.models.set(k, parts.map((p) => ({ name: p.name, geo: readGeo(bin, p), pivot: new THREE.Vector3(...p.pivot) })));
    for (const [k, u] of Object.entries(man.units)) {
      const tex = new THREE.DataTexture(new Uint16Array(bin, u.tex, u.frames * u.bones * 12), u.bones * 3, u.frames, THREE.RGBAFormat, THREE.HalfFloatType);
      tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true; a.units.set(k, { geo: readGeo(bin, u.geo), bones: u.bones, tex, anims: u.anims });
    } return a;
  }
  /** Все части модели одним мешем. */
  merged(name: string): THREE.BufferGeometry {
    const parts = this.models.get(name); if (!parts) throw new Error('нет модели ' + name); if (parts.length === 1 && !parts[0].pivot.lengthSq()) return parts[0].geo; return mergeGeos(parts.map((p) => p.geo.clone().translate(p.pivot.x, p.pivot.y, p.pivot.z)));
  }
}
/** Однофайловая сборка (npm run build:single) хранит модели прямо в странице. */
function inlinePack(): [Manifest, ArrayBuffer] | null {
  const m = document.getElementById('pack-json'), b = document.getElementById('pack-bin'); if (!m || !b) return null;
  return [JSON.parse(m.textContent!) as Manifest, Uint8Array.from(atob(b.textContent!), (c) => c.charCodeAt(0)).buffer];
}
function ok(r: Response) { if (!r.ok) throw new Error(`Не загрузился файл ${r.url}: ${r.status}`); return r; }
async function fetchBin(url: string, onProgress?: (k: number) => void): Promise<ArrayBuffer> {
  const r = ok(await fetch(url)); const total = 3.8e6; if (!r.body) return r.arrayBuffer(); const rd = r.body.getReader(), parts: Uint8Array[] = []; let got = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; onProgress?.(Math.min(1, got / total)); } const out = new Uint8Array(got); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out.buffer;
}
/** Дерево в наборе KayKit ярко-рыжее, на траве оно кричит. Сдвигаем насыщенные рыжие тона к спокойному коричневому, остальные цвета не трогаем. */
function calmWood(c: Uint8Array): Uint8Array {
  for (let i = 0; i < c.length; i += 4) {
    const r = c[i], g = c[i + 1], b = c[i + 2]; if (c[i + 3] > 127 || r <= g || g < b * 0.8 || r > 235) continue; const sat = (r - Math.min(g, b)) / r, k = Math.min(1, Math.max(0, (sat - 0.42) / 0.16)) * Math.min(1, Math.max(0, (0.66 - g / r) / 0.08)); if (!k) continue;
    const l = r * 0.5 + g * 0.5; c[i] += (l * 1.1 - r) * k; c[i + 1] += (l * 0.82 - g) * k; c[i + 2] += (l * 0.58 - b) * k;
  }
  return c;
}
function readGeo(bin: ArrayBuffer, g: GeoInfo): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry(); const src = new Int16Array(bin, g.pos, g.n * 3), pos = new Float32Array(g.n * 3), k = g.scale / 32767; for (let i = 0; i < src.length; i++) pos[i] = src[i] * k;
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const n8 = new Int8Array(bin, g.nor, g.n * 3), nor = new Float32Array(g.n * 3); for (let i = 0; i < n8.length; i++) nor[i] = n8[i] / 127; geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('acol', new THREE.BufferAttribute(calmWood(new Uint8Array(bin, g.col, g.n * 4)), 4, true)); geo.setIndex(new THREE.BufferAttribute(g.wide ? new Uint32Array(bin, g.idx, g.i) : new Uint16Array(bin, g.idx, g.i), 1));
  if (g.joints !== undefined) { geo.setAttribute('aJoint', new THREE.BufferAttribute(new Uint8Array(bin, g.joints, g.n * 4), 4)); geo.setAttribute('aWeight', new THREE.BufferAttribute(new Uint8Array(bin, g.weights!, g.n * 4), 4, true)); geo.setAttribute('aTool', new THREE.BufferAttribute(new Uint8Array(bin, g.tool!, g.n), 1)); }
  geo.computeBoundingSphere(); geo.computeBoundingBox(); return geo;
}
export function mergeGeos(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let n = 0, m = 0; for (const g of list) { n += g.attributes.position.count; m += g.index!.count; } const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Uint8Array(n * 4), idx = new Uint32Array(m); let v = 0, o = 0;
  for (const g of list) { pos.set(g.attributes.position.array, v * 3); nor.set(g.attributes.normal.array, v * 3); col.set(g.attributes.acol.array as Uint8Array, v * 4); const s = g.index!.array; for (let i = 0; i < s.length; i++) idx[o + i] = s[i] + v; v += g.attributes.position.count; o += s.length; }
  const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.BufferAttribute(pos, 3)); r.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); r.setAttribute('acol', new THREE.BufferAttribute(col, 4, true)); r.setIndex(new THREE.BufferAttribute(idx, 1)); r.computeBoundingSphere(); r.computeBoundingBox(); return r;
}
/** Простая геометрия three.js, покрашенная в один цвет (sRGB 0..1). */
export function paint(g: THREE.BufferGeometry, c: [number, number, number], team = 0): THREE.BufferGeometry {
  if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i)); const n = g.attributes.position.count, a = new Uint8Array(n * 4); for (let i = 0; i < n; i++) a.set([c[0] * 255, c[1] * 255, c[2] * 255, team * 255], i * 4); g.setAttribute('acol', new THREE.BufferAttribute(a, 4, true)); g.deleteAttribute('uv'); return g;
}
