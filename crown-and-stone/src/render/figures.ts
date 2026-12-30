// Живые фигурки героев на подставках: ими выбирают героя перед свободной игрой. Модели те же, что в игре, поэтому герой и его звери дышат и двигаются.
import * as THREE from 'three';
import { CHAMP_IDS, type ChampId } from '../sim/heroes';
import type { Assets, UnitModel } from './assets';
import { TAMED, beastModels, type PetId } from './beasts';
import { G, LITE } from './materials';
import { CHAMP_SCALE, UnitBatch, teamColor } from './view';

/** Где стоит герой: место в ряду, куда смотрит, ширина подставки и его звери (вбок, вперёд, поворот). */
const CAST: Record<ChampId, { x: number; z: number; dir: number; r: number; pets: [PetId, number, number, number][] }> = {
  vlada: { x: -1.95, z: 0.1, dir: 0.28, r: 0.56, pets: [] },
  anton: { x: -0.72, z: -0.1, dir: 0.12, r: 0.74, pets: [['blackcat', -0.5, 0.2, 0.35], ['blackcat', 0.5, 0.12, -0.3]] },
  andrey: { x: 0.68, z: -0.1, dir: -0.05, r: 0.74, pets: [['tort', 0.46, 0.08, -0.35]] },
  yaroslava: { x: 1.95, z: 0.1, dir: -0.28, r: 0.56, pets: [] },
};
/** Ширина и высота сцены в клетках: в кадр входят все четверо. */
const WIDE = 5.45, TALL = 2.5, STEP = 0.16, FOV = 16;
interface Body { model: UnitModel; batch: UnitBatch; x: number; z: number; dir: number; tool: number; shift: number }
interface Man { id: ChampId; bodies: Body[]; base: THREE.Group; rim: THREE.MeshStandardMaterial; glow: THREE.MeshBasicMaterial; /** 0 стоит в ряду, 1 вышел вперёд. */ k: number }

/** Каменная подставка с золотым ободом. */
function pedestal(r: number): { g: THREE.Group; rim: THREE.MeshStandardMaterial; glow: THREE.MeshBasicMaterial } {
  const g = new THREE.Group(), P = (x: number, y: number) => new THREE.Vector2(x, y), h = STEP, rim = new THREE.MeshStandardMaterial({ color: 0x8d7c5a, roughness: 0.45, metalness: 0.35 });
  const stone = new THREE.Mesh(new THREE.LatheGeometry([P(0, -h), P(r + 0.05, -h), P(r + 0.05, -h * 0.72), P(r - 0.01, -h * 0.62), P(r - 0.01, -h * 0.3), P(r + 0.02, -h * 0.2), P(r + 0.02, -0.02), P(r, 0), P(0, 0)], 64), new THREE.MeshStandardMaterial({ color: 0x6f757c, roughness: 0.85, flatShading: false }));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r + 0.022, 0.017, 10, 72), rim); ring.rotation.x = Math.PI / 2; ring.position.y = -0.035;
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d')!, a = c.createRadialGradient(64, 64, 8, 64, 64, 64); a.addColorStop(0, '#ffd98000'); a.addColorStop(0.55, '#ffd980cc'); a.addColorStop(1, '#ffc75a00'); c.fillStyle = a; c.fillRect(0, 0, 128, 128);
  const glow = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, opacity: 0 }), halo = new THREE.Mesh(new THREE.PlaneGeometry(r * 3.4, r * 3.4), glow); halo.rotation.x = -Math.PI / 2; halo.position.y = -h; halo.renderOrder = -1;
  stone.receiveShadow = stone.castShadow = true; g.add(stone, ring, halo); return { g, rim, glow };
}

export class Figures {
  private r: THREE.WebGLRenderer; private scene = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(FOV, 1, 1, 60); private men: Man[] = []; private spot = new THREE.SpotLight(0xffe2a8, 0, 14, 0.2, 0.8, 0); private raf = 0; private last = 0; private clock = 0; private on: ChampId | '' = ''; private w = 0; private h = 0;
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** @param moved вызывается, когда фигурки встали на новые места: по ним расставляют кнопки. */
  constructor(private canvas: HTMLCanvasElement, private assets: Assets, private moved: () => void) {
    LITE.on = false; const r = (this.r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true })); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.92; r.setClearColor(0, 0);
    const sun = new THREE.DirectionalLight(0xffe6c0, 3.6), fill = new THREE.DirectionalLight(0x9fc3ff, 1.1), S = sun.shadow.camera; sun.position.set(-3.5, 6, 5.5); fill.position.set(5, 2.5, -2.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02; sun.shadow.radius = 3; S.left = -3.4; S.right = 3.4; S.top = 2.6; S.bottom = -2.6; S.near = 1; S.far = 18;
    this.scene.add(sun, fill, new THREE.HemisphereLight(0xcfe0ff, 0x7a6a50, 1.7), this.spot, this.spot.target); const beasts = beastModels(assets);
    for (const id of CHAMP_IDS) {
      const c = CAST[id], { g, rim, glow } = pedestal(c.r), add = (model: UnitModel, x: number, z: number, dir: number, tool: number, scale: number, shift: number): Body => { const batch = new UnitBatch(model, 1, scale); this.scene.add(batch.mesh); return { model, batch, x, z, dir, tool, shift }; };
      this.scene.add(g); this.men.push({ id, base: g, rim, glow, k: 0, bodies: [add(assets.units.get(id)!, 0, c.pets.length ? -0.1 : 0, c.dir, id === 'andrey' ? 1 : 0, CHAMP_SCALE, c.x + 3), ...c.pets.map(([k, x, z, d], i) => add(beasts.get(k)!, x, z, d, TAMED, 1, i * 1.3))] });
    }
  }
  /** Кого выбрали. Пустая строка: играют без героя, все стоят в ряду. */
  pick(id: ChampId | '') { this.on = id; if (this.calm || !this.w) for (const m of this.men) m.k = m.id === id ? 1 : 0; if (!this.raf) this.draw(0); }
  run(on: boolean) { cancelAnimationFrame(this.raf); this.raf = 0; if (!on) return; const loop = (t: number) => { this.raf = requestAnimationFrame(loop); if (t - this.last < 30) return; const dt = Math.min(0.1, (t - this.last) / 1000); this.last = t; this.draw(dt); }; this.fit(); this.draw(0); if (!this.calm) this.raf = requestAnimationFrame(loop); }
  private fit() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight; if (!w || !h || (w === this.w && h === this.h)) return false; this.w = w; this.h = h; this.r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); this.r.setSize(w, h, false);
    const tall = Math.max(TALL, (WIDE * h) / w), d = tall / 2 / Math.tan((FOV * Math.PI) / 360), mid = -0.66 + tall / 2; this.cam.aspect = w / h; this.cam.position.set(0, mid + d * 0.13, d); this.cam.lookAt(0, mid, 0); this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld(); this.moved(); return true;
  }
  /** Место фигурки на холсте в долях: середина, верх и низ подставки, ширина. */
  spotOf(id: ChampId) { const c = CAST[id], at = (x: number, y: number) => { const v = new THREE.Vector3(x, y, c.z + 0.2).project(this.cam); return [(v.x + 1) / 2, (1 - v.y) / 2]; }, [x, top] = at(c.x, 1.72), [r] = at(c.x + c.r, 0), v = new THREE.Vector3(0, -STEP, 1.4).project(this.cam), low = (1 - v.y) / 2; return { x, top, low, wide: (r - x) * 2 }; }
  private draw(dt: number) {
    this.fit(); if (!this.w) return; this.clock += this.calm ? 0 : dt; G.uFowOn.value = 0; G.uSnow.value = 0; let best: Man | null = null;
    for (const m of this.men) {
      const c = CAST[m.id], to = m.id === this.on ? 1 : 0, step = to - m.k, go = Math.abs(step) > 0.01; m.k = go ? m.k + Math.sign(step) * Math.min(Math.abs(step), dt * 2.6) : to; const e = m.k * m.k * (3 - 2 * m.k), X = c.x * (1 - 0.05 * e), Z = c.z + e * 0.85, Y = e * 0.02; m.base.position.set(X, Y, Z);
      m.rim.color.setHex(0x8d7c5a).lerp(GOLD, e); m.rim.emissive.setHex(0xffb640).multiplyScalar(e * 0.5); m.glow.opacity = e * 0.95; if (!best || m.k > best.k) best = m;
      for (const b of m.bodies) { const a = b.model.anims.idle, f = ((this.clock + b.shift) * this.assets.fps * 0.8) % a.count, i = f | 0; b.batch.n = 0; b.batch.add(X + b.x, Y, Z + b.z, b.dir * (1 - e * 0.6), a.start + i, a.start + ((i + 1) % a.count), f - i, b.tool, TEAM, 0); b.batch.end(); }
    }
    const e = best!.k, p = best!.base.position; this.spot.intensity = e * 5; this.spot.position.set(p.x - 1, 7, p.z + 5); this.spot.target.position.set(p.x, 0.6, p.z); this.spot.target.updateMatrixWorld(); const cloud = G.uCloud.value, night = G.uNight.value.x; G.uCloud.value = 0; G.uNight.value.x = 0; this.r.render(this.scene, this.cam); G.uCloud.value = cloud; G.uNight.value.x = night;
  }
  dispose() { this.run(false); this.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) (m.material as THREE.Material).dispose(); }); this.r.dispose(); this.r.forceContextLoss(); }
}
const GOLD = new THREE.Color(0xffd36b), TEAM = teamColor(0);
