// Призрак дороги: плитки под курсором, пока игрок её ведёт.
import * as THREE from 'three';
import type { Terrain } from './terrain';

export interface Tile { x: number; z: number; ok: boolean }
export class RoadGhost {
  private key = ''; private pos = new THREE.BufferAttribute(new Float32Array(0), 3); private col = new THREE.BufferAttribute(new Float32Array(0), 3); readonly mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }));
  constructor(private ground: Terrain) { this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.visible = false; }
  /** off: дорогу разбирают. */
  set(l: Tile[] | null, off = false) {
    this.mesh.visible = !!l?.length; if (!l) { this.key = ''; return; } const key = l.map((t) => `${t.x},${t.z},${+t.ok}`).join(';') + off; if (key === this.key) return; this.key = key;
    if (this.pos.count < l.length * 6) { const g = this.mesh.geometry; g.dispose(); this.pos = new THREE.BufferAttribute(new Float32Array(l.length * 36), 3); this.col = new THREE.BufferAttribute(new Float32Array(l.length * 36), 3); g.setAttribute('position', this.pos); g.setAttribute('color', this.col); }
    let n = 0; const e = 0.05; for (const { x, z, ok } of l) { if (off && !ok) continue; const c = off ? [1, 0.45, 0.2] : ok ? [0.55, 0.95, 0.6] : [1, 0.25, 0.2]; for (const [i, j] of [[e, e], [e, 1 - e], [1 - e, e], [1 - e, e], [e, 1 - e], [1 - e, 1 - e]]) { this.pos.setXYZ(n, x + i, this.ground.h(x + i, z + j) + 0.07, z + j); this.col.setXYZ(n++, c[0], c[1], c[2]); } }
    this.mesh.geometry.setDrawRange(0, n); this.pos.needsUpdate = this.col.needsUpdate = true;
  }
}
