import * as THREE from 'three';
import { Biome } from '../sim/maps';
import { G, GLSL_FOW, GLSL_NOISE } from './materials';

interface P { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; life: number; s0: number; s1: number; r: number; g: number; b: number; a: number; add: number; grav: number; drag: number }
/** Частицы: пыль, дым, огонь, искры, щепки, погода. */
export class Fx {
  readonly points: THREE.Points; private list: P[] = []; private pos: THREE.BufferAttribute; private col: THREE.BufferAttribute; private siz: THREE.BufferAttribute; private mat: THREE.ShaderMaterial; readonly weather: THREE.Points | null = null; private cap = 3000;
  constructor(biome: Biome) {
    const g = new THREE.BufferGeometry(); this.pos = new THREE.BufferAttribute(new Float32Array(this.cap * 3), 3); this.col = new THREE.BufferAttribute(new Float32Array(this.cap * 4), 4); this.siz = new THREE.BufferAttribute(new Float32Array(this.cap * 2), 2); g.setAttribute('position', this.pos); g.setAttribute('col', this.col); g.setAttribute('siz', this.siz);
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uH: { value: 800 }, uFow: G.uFow, uN: G.uN, uFowOn: G.uFowOn, uCloud: { value: 0 }, uLit: G.uLit, uNight: G.uNight, uAmb: G.uAmb, uTime: G.uTime },
      vertexShader: 'attribute vec4 col; attribute vec2 siz; varying vec4 vC; varying float vA; varying vec3 vWP; uniform float uH; void main(){ vC=col; vA=siz.y; vWP=position; vec4 m=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=siz.x*uH*projectionMatrix[1][1]/-m.z; }',
      fragmentShader: `precision highp float; varying vec4 vC; varying float vA; varying vec3 vWP; uniform float uTime; ${GLSL_NOISE} ${GLSL_FOW} void main(){ vec2 q=gl_PointCoord-.5; float d=length(q)*2.; float n=vn(gl_PointCoord*3.+vWP.xz); float a=smoothstep(1.,.25,d+n*.35)*vC.a; if(a<.004) discard; vec3 c=applyFow(vC.rgb*(mix(uAmb+lampAt(vWP)*.4,vec3(1.),step(.01,vA))+vA*2.),vWP); gl_FragColor=vec4(c*a,a*(1.-vA)); }` });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.renderOrder = 5;
    if (biome !== 'summer') this.weather = this.makeWeather(biome);
  }
  private makeWeather(b: Biome) {
    const N = b === 'winter' ? 1800 : b === 'autumn' ? 260 : 420; const g = new THREE.BufferGeometry(), a = new Float32Array(N * 3); for (let i = 0; i < a.length; i++) a[i] = Math.random(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); const c = b === 'winter' ? new THREE.Vector3(1.2, 1.25, 1.35) : b === 'autumn' ? new THREE.Vector3(1, 0.5, 0.14) : new THREE.Vector3(1.1, 0.9, 0.6);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: G.uTime, uAmb: G.uAmb, uC: { value: new THREE.Vector3() }, uR: { value: 40 }, col: { value: c }, uH: this.mat.uniforms.uH, uK: { value: b === 'winter' ? new THREE.Vector4(1.6, 0.5, 0.075, 0.85) : b === 'autumn' ? new THREE.Vector4(1.0, 1.0, 0.16, 0.95) : new THREE.Vector4(0.15, 3.2, 0.06, 0.4) } },
      vertexShader: 'uniform float uTime,uR,uH; uniform vec3 uC; uniform vec4 uK; varying float vS; void main(){ vec3 p=position; float t=uTime; vec3 o=vec3(p.x*uR+t*uK.y*(.6+p.z)+sin(t*.9+p.y*40.)*.5,p.y*18.-t*uK.x*(.7+p.x*.6),p.z*uR+t*uK.y*.5+cos(t*.8+p.x*50.)*.5); vec3 b=uC-vec3(uR,0.,uR)*.5; vec3 w=vec3(mod(o.x-b.x,uR)+b.x,mod(o.y,18.)+uC.y-1.,mod(o.z-b.z,uR)+b.z); vS=p.x; vec4 m=viewMatrix*vec4(w,1.); gl_Position=projectionMatrix*m; gl_PointSize=max(1.2,uK.z*(.6+p.z*.8)*uH*projectionMatrix[1][1]/-m.z); }',
      fragmentShader: 'precision highp float; uniform vec3 col,uAmb; uniform vec4 uK; varying float vS; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(col*uAmb*(.7+.5*vS),smoothstep(1.,.3,d)*uK.w); }' });
    const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 6; return p;
  }
  emit(o: Partial<P> & { x: number; y: number; z: number }) { if (this.list.length >= this.cap) return; this.list.push({ vx: 0, vy: 0, vz: 0, t: 0, life: 1, s0: 0.3, s1: 0.6, r: 1, g: 1, b: 1, a: 0.5, add: 0, grav: 0, drag: 1, ...o }); }
  private rnd(s: number) { return (Math.random() - 0.5) * 2 * s; }
  dust(x: number, y: number, z: number, n: number, sp: number, c: [number, number, number] = [0.62, 0.54, 0.43], size = 0.6) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28; this.emit({ x: x + Math.cos(a) * sp * 0.4, y: y + 0.1, z: z + Math.sin(a) * sp * 0.4, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: 0.3 + Math.random() * 0.8, life: 0.9 + Math.random() * 0.9, s0: size * 0.5, s1: size * 1.8, r: c[0], g: c[1], b: c[2], a: 0.38, drag: 2 }); } }
  sparks(x: number, y: number, z: number, n = 5) { for (let i = 0; i < n; i++) this.emit({ x, y, z, vx: this.rnd(2.2), vy: 1 + Math.random() * 2, vz: this.rnd(2.2), life: 0.25 + Math.random() * 0.2, s0: 0.09, s1: 0.02, r: 2, g: 1.3, b: 0.5, a: 1, add: 1, grav: 7 }); }
  chips(x: number, y: number, z: number, c: [number, number, number], n = 5) { for (let i = 0; i < n; i++) this.emit({ x, y, z, vx: this.rnd(1.4), vy: 1.2 + Math.random() * 1.5, vz: this.rnd(1.4), life: 0.55, s0: 0.1, s1: 0.07, r: c[0], g: c[1], b: c[2], a: 1, grav: 8 }); }
  smoke(x: number, y: number, z: number, k = 1, dark = 0.5) { this.emit({ x: x + this.rnd(0.08), y, z: z + this.rnd(0.08), vx: 0.25 + this.rnd(0.08), vy: 0.65 + Math.random() * 0.3, vz: 0.12 + this.rnd(0.08), life: 2.4 + Math.random(), s0: 0.22 * k, s1: 1.1 * k, r: dark, g: dark, b: dark * 1.04, a: 0.26, drag: 0.2 }); }
  fire(x: number, y: number, z: number, k = 1) { this.emit({ x: x + this.rnd(0.2 * k), y, z: z + this.rnd(0.2 * k), vx: this.rnd(0.15), vy: 1.1 + Math.random() * 0.7, vz: this.rnd(0.15), life: 0.5 + Math.random() * 0.3, s0: 0.5 * k, s1: 0.08, r: 1.6, g: 0.62, b: 0.14, a: 0.6, add: 0.9 }); }
  glint(x: number, y: number, z: number) { this.emit({ x: x + this.rnd(0.5), y: y + Math.random() * 0.7, z: z + this.rnd(0.5), vy: 0.25, life: 0.9, s0: 0.12, s1: 0.02, r: 2, g: 1.6, b: 0.6, a: 0.9, add: 1 }); }
  /** Кольцо огней вокруг героя, который применил умение. */
  burst(x: number, y: number, z: number, r: number, c: [number, number, number]) { for (let i = 0; i < 70; i++) { const a = i * 0.0898, v = r * 1.7; this.emit({ x: x + Math.cos(a) * 0.4, y: y + 0.25, z: z + Math.sin(a) * 0.4, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 0.5 + Math.random() * 0.6, life: 0.8, s0: 0.34, s1: 0.08, r: c[0], g: c[1], b: c[2], a: 0.85, add: 1, drag: 1.4 }); } }
  update(dt: number, height: number, cam: THREE.Vector3, range: number) {
    const l = this.list; let n = 0; for (let i = 0; i < l.length; i++) { const p = l[i]; p.t += dt; if (p.t >= p.life) continue; const d = Math.max(0, 1 - p.drag * dt); p.vx *= d; p.vz *= d; p.vy = p.vy * (p.grav ? 1 : d * 0.98 + 0.02) - p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; l[n] = p; const k = p.t / p.life; this.pos.setXYZ(n, p.x, p.y, p.z); this.col.setXYZW(n, p.r, p.g, p.b, p.a * (1 - k) * Math.min(1, k * 8 + 0.3)); this.siz.setXY(n, p.s0 + (p.s1 - p.s0) * k, p.add); n++; }
    l.length = n; this.points.geometry.setDrawRange(0, n); this.pos.needsUpdate = this.col.needsUpdate = this.siz.needsUpdate = true; this.points.visible = n > 0; this.mat.uniforms.uH.value = height * 0.5; if (this.weather) { const u = (this.weather.material as THREE.ShaderMaterial).uniforms; u.uC.value.copy(cam); u.uR.value = range; }
  }
}
