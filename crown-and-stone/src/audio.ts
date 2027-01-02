import { store } from './store';
/** Звук целиком синтезируется: ни одного аудиофайла. */
export type Sfx = 'chop' | 'mine' | 'build' | 'farm' | 'arrow' | 'boulder' | 'clash' | 'thud' | 'impact' | 'death' | 'collapse' | 'built' | 'trained' | 'tech' | 'alarm' | 'click' | 'order' | 'attack' | 'coin' | 'error' | 'win' | 'lose' | 'horn' | 'growl' | 'pour';
export class Sound {
  private c: AudioContext | null = null; private out!: GainNode; private mus!: GainNode; private rev!: ConvolverNode; private noise!: AudioBuffer; private last = new Map<string, number>(); private next = 0; private bar = 0; private timer = 0; vol = +(store.get('cs-vol') ?? 0.7); music = store.get('cs-mus') !== '0'; private calm = 1;
  /** Кнопка на экране следит за музыкой: её выключают и клавишей, и в окне паузы. */
  onMusic: (() => void) | null = null;
  /** Ушли на другую вкладку или свернули окно: звук замирает и сам возвращается вместе с игроком. */
  constructor() { document.addEventListener('visibilitychange', () => this.wake()); }
  /** Кто сейчас просит тишины: реклама, площадка или другое окно. Звук вернётся, когда отпустят все. */
  private quiet = new Set<string>();
  hush(who: string, on: boolean) { if (on) this.quiet.add(who); else this.quiet.delete(who); this.wake(); }
  private wake() { if (this.c) void (document.hidden || this.quiet.size ? this.c.suspend() : this.c.resume()); }
  /** Браузер разрешает звук только после действия игрока. */
  unlock() {
    if (document.hasFocus()) this.quiet.delete('blur'); if (this.c) { this.wake(); return; } try { this.c = new AudioContext(); } catch { return; } const c = this.c; this.out = c.createGain(); this.out.gain.value = this.vol; const cp = c.createDynamicsCompressor(); this.out.connect(cp).connect(c.destination); this.mus = c.createGain(); this.mus.gain.value = this.music ? 0.5 : 0; this.mus.connect(this.out);
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const ir = c.createBuffer(2, c.sampleRate * 2.2, c.sampleRate); for (let k = 0; k < 2; k++) { const a = ir.getChannelData(k); for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / a.length, 3); } this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = 0.35; this.rev.connect(rg).connect(this.mus); this.next = c.currentTime + 0.5; this.timer = window.setInterval(() => this.compose(), 400);
  }
  setVol(v: number) { this.vol = v; store.set('cs-vol', String(v)); if (this.c) this.out.gain.value = v; }
  setMusic(on: boolean) { this.music = on; store.set('cs-mus', on ? '1' : '0'); if (this.c) { const g = this.mus.gain, t = this.c.currentTime, v = g.value; g.cancelScheduledValues(t); g.setValueAtTime(v, t); g.linearRampToValueAtTime(on ? 0.5 : 0, t + 0.6); } this.onMusic?.(); }
  battle(on: boolean) { this.calm = on ? 0 : 1; }
  private env(g: GainNode, t: number, a: number, peak: number, d: number) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  private n(t: number, f: number, q: number, peak: number, d: number, type: BiquadFilterType = 'bandpass', pan = 0, f2 = f) { const c = this.c!, s = c.createBufferSource(); s.buffer = this.noise; const b = c.createBiquadFilter(); b.type = type; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f2, t + d); b.Q.value = q; const g = c.createGain(), p = c.createStereoPanner(); p.pan.value = pan; this.env(g, t, 0.003, peak, d); s.connect(b).connect(g).connect(p).connect(this.out); s.start(t, Math.random() * 0.5, d + 0.1); }
  private o(t: number, f: number, peak: number, d: number, type: OscillatorType = 'sine', pan = 0, f2 = f, a = 0.003, dst: AudioNode = this.out) { const c = this.c!, s = c.createOscillator(); s.type = type; s.frequency.setValueAtTime(f, t); if (f2 !== f) s.frequency.exponentialRampToValueAtTime(f2, t + d); const g = c.createGain(), p = c.createStereoPanner(); p.pan.value = pan; this.env(g, t, a, peak, d); s.connect(g).connect(p).connect(dst); s.start(t); s.stop(t + a + d + 0.05); }
  play(k: Sfx, v = 1, pan = 0) {
    if (!this.c || this.c.state !== 'running' || v < 0.02) return; const t = this.c.currentTime, gap = { clash: 0.05, arrow: 0.05, chop: 0.09, mine: 0.09, build: 0.09, thud: 0.06, death: 0.12, growl: 0.6, coin: 0.12, order: 0.08 }[k as string] ?? 0.02; if (t - (this.last.get(k) ?? -9) < gap) return; this.last.set(k, t); pan = Math.max(-0.8, Math.min(0.8, pan)); const r = 0.92 + Math.random() * 0.16;
    switch (k) {
      case 'chop': this.n(t, 900 * r, 2, 0.35 * v, 0.07, 'bandpass', pan); this.o(t, 170 * r, 0.22 * v, 0.09, 'triangle', pan, 90); break; case 'mine': this.o(t, 1900 * r, 0.07 * v, 0.22, 'triangle', pan); this.o(t, 3130 * r, 0.04 * v, 0.16, 'sine', pan); this.n(t, 3000, 3, 0.16 * v, 0.04, 'bandpass', pan); break;
      case 'build': this.o(t, 330 * r, 0.16 * v, 0.07, 'square', pan, 210); this.n(t, 1500 * r, 3, 0.25 * v, 0.05, 'bandpass', pan); break; case 'farm': this.n(t, 2600, 1, 0.09 * v, 0.14, 'bandpass', pan, 900); break;
      case 'arrow': this.n(t, 2600 * r, 3, 0.16 * v, 0.16, 'bandpass', pan, 900); break; case 'boulder': this.o(t, 120, 0.4 * v, 0.3, 'triangle', pan, 50); this.n(t, 500, 1, 0.35 * v, 0.35, 'bandpass', pan, 180); break;
      case 'clash': for (const f of [1240, 2210, 3480, 4730]) this.o(t, f * r, 0.05 * v, 0.12 + Math.random() * 0.18, 'triangle', pan); this.n(t, 4200, 2, 0.2 * v, 0.04, 'bandpass', pan); break; case 'thud': this.n(t, 420 * r, 1.5, 0.35 * v, 0.08, 'lowpass', pan); break;
      case 'impact': this.o(t, 90, 0.7 * v, 0.5, 'sine', pan, 32); this.n(t, 900, 0.6, 0.6 * v, 0.5, 'lowpass', pan, 120); break; case 'death': this.o(t, 210 * r, 0.14 * v, 0.28, 'sawtooth', pan, 95, 0.02); this.n(t + 0.12, 300, 1, 0.25 * v, 0.14, 'lowpass', pan); break;
      case 'collapse': this.o(t, 70, 0.8 * v, 1.2, 'sine', pan, 28); for (let i = 0; i < 9; i++) this.n(t + i * 0.09 + Math.random() * 0.05, 300 + Math.random() * 900, 1, 0.4 * v * (1 - i / 11), 0.25, 'lowpass', pan, 140); break;
      case 'built': [392, 494, 587].forEach((f, i) => this.o(t + i * 0.09, f, 0.16 * v, 0.4, 'triangle')); break; case 'trained': this.o(t, 294, 0.14, 0.2, 'triangle'); this.o(t + 0.1, 440, 0.14, 0.3, 'triangle'); break; case 'tech': [294, 370, 440, 587].forEach((f, i) => this.o(t + i * 0.12, f, 0.16, 0.7, 'triangle')); break;
      case 'alarm': for (let i = 0; i < 2; i++) { this.brass(t + i * 0.34, 220, 0.26, 0.2); this.brass(t + i * 0.34, 330, 0.26, 0.16); } break; case 'horn': this.brass(t, 147, 1.1, 0.24); this.brass(t + 0.02, 220, 1.1, 0.17); this.brass(t + 0.9, 294, 1.3, 0.2); break;
      case 'growl': this.o(t, 92 * r, 0.3 * v, 0.7, 'sawtooth', pan, 58, 0.08); this.o(t, 131 * r, 0.12 * v, 0.6, 'square', pan, 74, 0.1); this.n(t, 340 * r, 1.2, 0.3 * v, 0.7, 'lowpass', pan, 160); break;
      case 'click': this.n(t, 1800, 4, 0.16, 0.03); this.o(t, 520, 0.05, 0.04, 'triangle'); break; case 'order': this.o(t, 262 * r, 0.1, 0.09, 'triangle'); this.o(t + 0.05, 330 * r, 0.08, 0.1, 'triangle'); break; case 'attack': this.o(t, 196, 0.15, 0.12, 'sawtooth', 0, 147); this.n(t, 3500, 2, 0.12, 0.08); break;
      case 'pour': this.n(t, 3200, 0.7, 0.3 * v, 0.9, 'highpass', pan, 5200); this.n(t, 500 * r, 1, 0.3 * v, 0.35, 'lowpass', pan, 160); break;
      case 'coin': this.o(t, 1568, 0.05 * v, 0.14, 'sine', pan); this.o(t + 0.05, 2093, 0.05 * v, 0.2, 'sine', pan); break; case 'error': this.o(t, 155, 0.16, 0.14, 'square', 0, 120); break;
      case 'win': [[294, 0], [370, 0.18], [440, 0.36], [587, 0.54], [740, 0.9], [587, 0.9], [440, 0.9]].forEach(([f, d]) => this.brass(t + d, f, d > 0.8 ? 2 : 0.3, 0.16)); break; case 'lose': [[294, 0], [262, 0.4], [233, 0.8], [220, 1.2], [147, 1.2]].forEach(([f, d]) => this.brass(t + d, f, d > 1 ? 2.2 : 0.5, 0.15)); break;
    }
  }
  private brass(t: number, f: number, d: number, v: number) { const c = this.c!, s = c.createOscillator(), s2 = c.createOscillator(), b = c.createBiquadFilter(), g = c.createGain(); s.type = s2.type = 'sawtooth'; s.frequency.value = f; s2.frequency.value = f * 1.005; b.type = 'lowpass'; b.frequency.setValueAtTime(f * 1.5, t); b.frequency.linearRampToValueAtTime(f * 5, t + 0.08); b.frequency.linearRampToValueAtTime(f * 2.4, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.05); g.gain.setValueAtTime(v, t + d * 0.7); g.gain.linearRampToValueAtTime(0, t + d); s.connect(b); s2.connect(b); b.connect(g); g.connect(this.out); g.connect(this.rev); for (const q of [s, s2]) { q.start(t); q.stop(t + d + 0.1); } }
  private pluck(t: number, f: number, v: number, pan: number) { const c = this.c!; const p = c.createStereoPanner(); p.pan.value = pan; p.connect(this.mus); p.connect(this.rev); for (const [m, a, d] of [[1, 1, 1.5], [2, 0.45, 0.8], [3, 0.22, 0.45], [4.02, 0.1, 0.25]]) this.o(t, f * m, v * a, d, 'triangle', 0, f * m, 0.004, p); }
  /** Неспешная лютня в дорийском ладу; в бою добавляются барабаны. */
  private compose() {
    const c = this.c; if (!c || c.state !== 'running' || !this.music) { if (c) this.next = Math.max(this.next, c.currentTime + 0.2); return; } while (this.next < c.currentTime + 1.2) {
      const D = [146.83, 164.81, 174.61, 196, 220, 246.94, 261.63]; const deg = (n: number) => D[((n % 7) + 7) % 7] * Math.pow(2, Math.floor(n / 7)); const prog = [0, 6, 3, 4, 0, 2, 6, 4][this.bar % 8] - (this.bar % 8 === 1 || this.bar % 8 === 6 ? 7 : 0), bt = this.calm ? 0.34 : 0.27, t = this.next; const seed = Math.random();
      [0, 4, 7, 9, 7, 4].forEach((k, i) => { if (Math.random() < (this.calm ? 0.8 : 0.95)) this.pluck(t + i * bt + Math.random() * 0.012, deg(prog + k) * 0.5 * (k > 6 ? 1 : 1), 0.055, -0.25); }); if (this.bar % 4 !== 3 || seed < 0.4) { let n = prog + 7 + [0, 2, 4][(Math.random() * 3) | 0]; for (let i = 0; i < 6; i++) { if (Math.random() < 0.52) { this.pluck(t + i * bt, deg(n), 0.07, 0.25); n += [-1, 1, -2, 2, 1][(Math.random() * 5) | 0]; n = Math.max(7, Math.min(16, n)); } } } const pad = deg(prog) * 0.5; for (const m of [1, 1.498]) this.o(t, pad * m, 0.022, bt * 6, 'sine', 0, pad * m, 0.8, this.rev);
      if (!this.calm) for (const [i, v] of [[0, 1], [2, 0.5], [3, 0.8], [5, 0.6]]) { this.o(t + i * bt, 92, 0.28 * v, 0.22, 'sine', 0, 46, 0.003, this.mus); } this.next += bt * 6; this.bar++;
    }
  }
  stop() { clearInterval(this.timer); void this.c?.close(); this.c = null; }
}
