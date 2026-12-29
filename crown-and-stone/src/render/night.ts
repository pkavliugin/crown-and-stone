// Свет по часам: солнце идёт по небу, ночью светит луна, а у костров, окон и фонарей ложатся тёплые пятна.
import * as THREE from 'three';
import type { BuildingId } from '../sim/defs';
import type { Building, World } from '../sim/world';
import { G } from './materials';
import type { BiomeLook, Terrain } from './terrain';

const smooth = (a: number, b: number, x: number) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
/** На какой высоте над землёй висит сияние. */
const HALO_Y: Partial<Record<BuildingId, number>> = { castle: 2.6, tower: 2.6, outpost: 2, townhall: 1.6, church: 1.4, bonfire: 0.4, camp: 0.5 };
const MOON = new THREE.Color(0x8fb2ff), DUSK = new THREE.Color(0xff7426), NIGHT_SKY = new THREE.Color(0x4b6fc0), CAP = 400;
export interface Lights { sun: THREE.DirectionalLight; hemi: THREE.HemisphereLight; fill: THREE.DirectionalLight }

export class Night {
  readonly halos: THREE.Points; private data: Uint8Array; private sum: Float32Array; private tex: THREE.DataTexture; private seen = -1; private on = false; private pos: THREE.BufferAttribute; private col: THREE.BufferAttribute; private mat: THREE.ShaderMaterial;
  constructor(private w: World, private look: BiomeLook, private l: Lights, private ground: Terrain) {
    const n = w.n; this.data = new Uint8Array(n * n * 2); this.sum = new Float32Array(n * n * 2); this.tex = new THREE.DataTexture(this.data, n, n, THREE.RGFormat); this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter; this.tex.unpackAlignment = 1; this.tex.needsUpdate = true; G.uLit.value = this.tex; G.uNight.value.set(0, 1, 0); G.uAmb.value.set(1, 1, 1);
    const g = new THREE.BufferGeometry(); this.pos = new THREE.BufferAttribute(new Float32Array(CAP * 4), 4); this.col = new THREE.BufferAttribute(new Float32Array(CAP * 3), 3); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(CAP * 3), 3)); g.setAttribute('p4', this.pos); g.setAttribute('col', this.col);
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uH: { value: 400 } }, vertexShader: 'attribute vec4 p4; attribute vec3 col; varying vec3 vC; uniform float uH; void main(){ vC=col; vec4 m=viewMatrix*vec4(p4.xyz,1.); gl_Position=projectionMatrix*m; gl_PointSize=p4.w*uH*projectionMatrix[1][1]/-m.z; }', fragmentShader: 'precision highp float; varying vec3 vC; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=max(0.,1.-d); gl_FragColor=vec4(vC*(a*a*.5+pow(a,8.)*1.2),1.); }' });
    this.halos = new THREE.Points(g, this.mat); this.halos.frustumCulled = false; this.halos.renderOrder = 7; this.halos.visible = false;
  }
  /** Поставить свет по часам. В миссиях без ночи остаётся обычный день. */
  sky(sat: THREE.IUniform, grade: THREE.Vector3) {
    const w = this.w; if (!w.clock.nights) { if (this.on) { this.on = false; this.paint(13, 0, sat, grade); this.halos.visible = false; } return; }
    this.on = true; this.paint(w.date.hour, w.dark, sat, grade);
  }
  private paint(h: number, dark: number, sat: THREE.IUniform, grade: THREE.Vector3) {
    const l = this.look, { sun, hemi, fill } = this.l, day = h > 5.6 && h < 20.4, p = (h - 13) / 7.4, turn = day ? p * 0.75 : -1.15, c = Math.cos(turn), s = Math.sin(turn), [x, y, z] = l.dir; G.uSun.value.set(x * c - z * s, day ? y * (1 - 0.5 * p * p) : y * 1.05, x * s + z * c).normalize();
    const low = day ? smooth(0.5, 0.86, Math.abs(p)) : 0, up = day ? smooth(5.6, 6.5, h) * (1 - smooth(19.3, 20.4, h)) : smooth(20.4, 21.8, h > 12 ? h : h + 24) * (1 - smooth(28.2, 29.6, h > 12 ? h : h + 24));
    sun.color.set(l.sun); if (day) sun.color.lerp(DUSK, low * 0.95); else sun.color.copy(MOON); sun.intensity = up * (day ? l.sunI * (1 - 0.1 * low) : 1.5); hemi.color.set(l.sky).lerp(NIGHT_SKY, dark); hemi.groundColor.set(l.ground).lerp(NIGHT_SKY, dark * 0.75); hemi.intensity = l.hemi * (1 - 0.56 * dark) * (1 - 0.25 * low); fill.intensity = 0.45 * (1 - 0.6 * dark);
    // у травы, воды и дыма свой счёт света: передаём им, во сколько раз стало темнее
    const k = 0.42 + 0.58 * (day ? up : 0); G.uAmb.value.set(k * (1 - 0.62 * dark) * (1 + 0.25 * low), k * (1 - 0.5 * dark), k * (1 - 0.18 * dark) * (1 - 0.35 * low)); if (day && !low && up === 1) G.uAmb.value.set(1, 1, 1);
    sat.value = l.sat * (1 - 0.12 * dark); grade.set(l.grade[0] * (1 - 0.1 * dark), l.grade[1], l.grade[2] * (1 + 0.1 * dark)); G.uNight.value.x = smooth(0.1, 0.75, dark); G.uNight.value.z = dark;
  }
  /** Пятна света на земле и сияние над огнями. extra: уличные фонари. */
  lamps(time: number, height: number, inView: (x: number, z: number, r: number) => boolean, extra: { x: number; z: number; tree?: boolean }[]) {
    const w = this.w, k = G.uNight.value.x; this.halos.visible = k > 0; if (!k) return; G.uNight.value.y = 0.86 + 0.09 * Math.sin(time * 9.1) + 0.07 * Math.sin(time * 14.7 + 1.3) + 0.05 * Math.sin(time * 23);
    if (this.seen !== w.fogVersion || w.lamps.some((q) => 'px' in q.at)) { this.seen = w.fogVersion; this.stain(extra); }
    let n = 0; const put = (x: number, y: number, z: number, size: number, a: number, fire: boolean) => { if (n >= CAP) return; const f = a * k * (fire ? G.uNight.value.y : 1); this.pos.setXYZW(n, x, y, z, size); this.col.setXYZ(n++, 1 * f, (fire ? 0.46 : 0.6) * f, (fire ? 0.14 : 0.27) * f); };
    for (const q of w.lamps) { const { x, z } = q.at; if (!inView(x, z, 3) || !(w.reveal || w.visible[w.cell(x, z)])) continue; const b = 'type' in q.at && 'cx' in q.at ? (q.at as Building) : null; put(x, this.ground.h(x, z) + (b ? HALO_Y[b.type] ?? 0.95 : 0.8), z, q.fire ? 5 : 1.6 + (b?.size ?? 1) * 0.75, q.fire ? 0.62 : 0.2, !!q.fire); }
    for (const p of extra) if (!p.tree && inView(p.x, p.z, 1) && (w.reveal || w.visible[w.cell(p.x, p.z)])) put(p.x, this.ground.h(p.x, p.z) + 0.78, p.z, 1.3, 0.75, false);
    this.halos.geometry.setDrawRange(0, n); this.pos.needsUpdate = this.col.needsUpdate = true; this.mat.uniforms.uH.value = height * 0.5;
  }
  private stain(extra: { x: number; z: number; tree?: boolean }[]) {
    const w = this.w, n = w.n, f = this.sum.fill(0); const add = (x: number, z: number, r: number, ch: number, a: number) => { for (let j = Math.max(0, (z - r) | 0); j <= Math.min(n - 1, z + r); j++) for (let i = Math.max(0, (x - r) | 0); i <= Math.min(n - 1, x + r); i++) { const d = ((i + 0.5 - x) ** 2 + (j + 0.5 - z) ** 2) / (r * r); if (d < 1) f[(j * n + i) * 2 + ch] += a * (1 - d) * (1 - d); } };
    for (const q of w.lamps) add(q.at.x, q.at.z, q.r + 0.6, q.fire ? 1 : 0, q.fire ? 1.25 : 0.42); for (const p of extra) if (!p.tree) add(p.x, p.z, 2.6, 0, 0.45);
    for (let i = 0; i < f.length; i++) this.data[i] = 255 * (1 - Math.exp(-f[i] * 1.3)); this.tex.needsUpdate = true;
  }
  dispose() { this.tex.dispose(); }
}
