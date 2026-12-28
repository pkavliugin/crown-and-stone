import { PathId, pathOf } from './sim/paths';
import { store } from './store';
import { Sound, Sfx } from './audio';
import { Assets } from './render/assets';
import { snapHouse } from './render/streets';
import { View } from './render/view';
import { BUILDINGS, BuildingId, NODES, Res, TECHS, UNITS, UnitId, isCivil } from './sim/defs';
import { Building, DT, Entity, GameEvent, Unit, WILD, World } from './sim/world';
import { ROMAN } from './sim/levels';
import { BEASTS, YARD, isBeast, isScout } from './sim/beasts';
import { LORE, SITE_INFO, isHero, isSite } from './sim/finds';
import { Hud } from './ui/hud';
import { AUTHOR, Choice, el } from './ui/menu';
import { Talk, forkHtml, starRow } from './ui/campaign';
import { MISSIONS } from './sim/campaign';
import { saveWin } from './progress';

/** Куда уйти из партии: повторить, в меню, на карту кампании или в следующую миссию. */
export type Exit = 'again' | 'menu' | 'campaign' | 'next';
type Mode = { t: 'place'; id: BuildingId } | { t: 'amove' } | { t: 'tame' } | null;
interface Quest { title: string; text: string; touch?: string; reward: string; give: Partial<Record<Res, number>>; ok: (g: Game) => boolean }
const has = (g: Game, t: BuildingId) => g.w.buildings.some((b) => b.owner === 0 && b.type === t && b.done); const count = (g: Game, f: (u: Unit) => boolean) => g.w.units.filter((u) => u.owner === 0 && f(u)).length;
const QUESTS: Quest[] = [
  { title: 'Первые работы', text: 'Обведите крестьян мышью и нажмите правой кнопкой на лес или ягоды. Займите не меньше пяти.', touch: 'Дважды коснитесь крестьянина, чтобы выбрать всех рядом, потом коснитесь леса или ягод.', reward: '50 еды', give: { food: 50 }, ok: (g) => count(g, (u) => u.type === 'worker' && u.order?.t === 'gather') >= 5 },
  { title: 'Больше рук', text: 'Нажмите на замок и обучите крестьян. Доведите их число до девяти.', reward: '60 дерева', give: { wood: 60 }, ok: (g) => count(g, (u) => u.type === 'worker') >= 9 },
  { title: 'Крыша над головой', text: 'Выделите крестьянина и постройте дом. Дома поднимают предел населения.', reward: '80 дерева', give: { wood: 80 }, ok: (g) => has(g, 'house') },
  { title: 'Ближе к лесу', text: 'Поставьте лесопилку у деревьев, чтобы дерево не носили далеко.', reward: '80 еды', give: { food: 80 }, ok: (g) => has(g, 'lumbermill') },
  { title: 'Недра земли', text: 'Найдите золото и поставьте рядом рудник. Залежи видны на миникарте жёлтым.', reward: '60 золота', give: { gold: 60 }, ok: (g) => has(g, 'mine') },
  { title: 'К оружию', text: 'Постройте казарму (вкладка «Война») и обучите пять воинов.', reward: '100 еды, 50 золота', give: { food: 100, gold: 50 }, ok: (g) => count(g, (u) => !isCivil(u.def)) >= 5 },
  { title: 'Разведка', text: 'Отправьте отряд за туман: найдите сундук с сокровищами или разгромите лагерь разбойников.', reward: '100 камня', give: { stone: 100 }, ok: (g) => g.looted },
  { title: 'Следы древних', text: 'В тумане скрыты три места: алтарь с артефактом, библиотека со знанием и темница с героем. Найдите любое. Библиотеку и темницу стерегут, берите пятерых воинов.', reward: '100 дерева, 100 еды', give: { wood: 100, food: 100 }, ok: (g) => g.w.players[0].finds.size > 0 || !!g.w.players[0].hero },
  { title: 'Из деревни в город', text: 'Изучите эпоху «Город» в замке. Откроются рыцари, конница и кузница.', reward: '150 дерева, 100 золота', give: { wood: 150, gold: 100 }, ok: (g) => g.w.players[0].age >= 2 },
  { title: 'Людям на радость', text: 'Постройте рудник, а за ним фонтан (вкладка «Город»): довольные крестьяне работают быстрее. Потом нажмите на лицо вверху экрана (N) и решите, брать ли налоги.', touch: 'Постройте рудник, а за ним фонтан (вкладка «Город»): довольные крестьяне работают быстрее. Потом коснитесь лица вверху экрана и решите, брать ли налоги.', reward: '100 камня, 50 золота', give: { stone: 100, gold: 50 }, ok: (g) => has(g, 'fountain') },
  { title: 'Друг человека', text: 'Постройте стрельбище, а за ним звериный двор (вкладка «Город») и обучите укротителя. Выберите его и нажмите правой кнопкой на дикого зверя.', touch: 'Постройте стрельбище, а за ним звериный двор (вкладка «Город»), обучите укротителя, выберите его и коснитесь дикого зверя.', reward: '150 еды', give: { food: 150 }, ok: (g) => count(g, (u) => isBeast(u.type)) > 0 || g.w.buildings.some((b) => b.owner === 0 && b.pen.length > 0) },
  { title: 'Свет науки', text: 'Постройте мельницу и рынок, а за ними академию (вкладка «Город») и изучите в ней любую науку.', reward: '150 еды, 100 золота', give: { food: 150, gold: 100 }, ok: (g) => BUILDINGS.academy.techs!.some((t) => g.w.players[0].techs.has(t)) },
  { title: 'Крепче прежнего', text: 'Выберите любое здание и улучшите его до второго уровня, а потом выберите ему путь развития. Двойной щелчок выбирает все такие же здания сразу.', touch: 'Коснитесь любого здания и улучшите его до второго уровня.', reward: '150 камня', give: { stone: 150 }, ok: (g) => g.w.buildings.some((b) => b.owner === 0 && b.lvl > 1) },
  { title: 'Корона', text: 'Разрушьте замки всех соперников. Против стен лучше всего катапульты из эпохи «Королевство».', reward: 'победа', give: {}, ok: () => false },
];

export class Game {
  readonly w: World; readonly view: View; readonly hud: Hud; sel = new Set<number>(); mode: Mode = null; looted = false; paused = false; speed = 1; private hover: Entity | null = null; private mx = innerWidth / 2; private my = innerHeight / 2; private inside = false; private panning = false; private keys = new Set<string>(); private acc = 0; private last = 0; private raf = 0; private groups = new Map<string, number[]>(); private quest = +(store.get('cs-quest-off') ?? 0) ? -1 : 0; private talk: Talk | null = null; private drag: { x: number; y: number; on: boolean } | null = null; private boxEl: HTMLElement; private lastAlert: { x: number; z: number } | null = null; private line: { cx: number; cz: number } | null = null; private ab = new AbortController(); private dlg: HTMLElement | null = null; private lastClick = { t: 0, id: 0 }; private touch = new Map<number, { x: number; y: number }>(); private pinch = 0; private moved = 0; private slow = 0; private combat = -99; private lastHud = 0; private groupTap = { k: '', t: 0 };
  constructor(assets: Assets, readonly canvas: HTMLCanvasElement, readonly ui: HTMLElement, c: Choice, readonly sound: Sound, private exit: (to: Exit) => void) {
    this.w = new World(c); this.view = new View(this.w, assets, canvas, c.quality); if (innerWidth < innerHeight) this.view.zoom(1.5); /* на вертикальном экране отодвигаем камеру */ this.hud = new Hud(this, ui, this.view.icons()); this.boxEl = el('div', 'box'); this.boxEl.style.display = 'none'; ui.append(this.boxEl); this.bind(); if (this.w.mission) { this.quest = -1; this.talk = new Talk(ui, (x, z) => this.view.focus(x, z)); } else this.showQuest(); this.sound.play('horn'); this.hud.toast(this.w.mission?.def.title ?? this.w.map.info.name, 'big', 3500);
  }
  start() {
    this.last = performance.now(); let slow = 0, seen = 0;
    const loop = (t: number) => {
      const ms = t - this.last; this.last = t;
      try { this.frame(Math.min(0.1, ms / 1000)); } catch (e) { this.onCrash(e); return; }
      // первые кадры уходят на подготовку шейдеров, скрытая вкладка тоже не в счёт
      if (++seen > 20 && ms < 2000) { slow = ms > 40 ? slow + 1 : Math.max(0, slow - 1); if (slow > 25) { slow = 0; seen = 0; this.view.ease(); } }
      this.raf = requestAnimationFrame(loop);
    };
    this.canvas.addEventListener('webglcontextlost', () => { cancelAnimationFrame(this.raf); this.onCrash(new Error('WebGL context lost')); }, { signal: this.ab.signal });
    this.raf = requestAnimationFrame(loop);
  }
  onCrash: (e: unknown) => void = (e) => console.error(e);
  destroy() { cancelAnimationFrame(this.raf); this.ab.abort(); this.view.dispose(); this.ui.innerHTML = ''; }

  frame(dt: number) {
    if (!this.paused && !this.choosing()) { this.acc += dt * this.speed; let k = 0; while (this.acc >= DT && k++ < 8) { this.w.tick(); this.acc -= DT; } if (this.acc > DT * 2) this.acc = 0; } for (const e of this.w.events) this.event(e); this.w.events.length = 0; for (const id of this.sel) if (!this.w.get(id)) this.sel.delete(id); this.scroll(dt); this.updateHover(); if (this.mode?.t === 'place') this.updateGhost(); this.checkQuest();
    this.view.render(this.paused ? 0.0001 : dt, this.paused ? 1 : Math.min(1, this.acc / DT), this.sel, this.hover); this.lastHud += dt; if (this.lastHud > 0.05) { this.hud.update(this.lastHud); if (this.w.mission) this.hud.setGoals(this.w.mission, this.touchUi); if (!this.paused) this.talk?.tick(this.lastHud); this.lastHud = 0; } if (this.w.mission?.choice && !this.dlg) this.fork(); else if (this.w.offer && !this.dlg) this.scrolls(); this.sound.battle(this.w.time - this.combat < 9);
    this.slow = dt > 0.045 ? this.slow + dt : Math.max(0, this.slow - dt * 2); if (this.slow > 12) { this.slow = -1e9; this.hud.toast('Если игра идёт рывками, выберите графику попроще в главном меню', '', 7000); }
  }
  /** Мир ждёт, пока игрок решает. */
  private choosing() { return !!this.w.mission?.choice || !!this.w.offer; }
  selected(): Entity[] { const a: Entity[] = []; for (const id of this.sel) { const e = this.w.get(id); if (e) a.push(e); } return a; }
  private mine() { return this.selected().filter((e): e is Unit => e.kind === 'unit' && e.owner === 0); }
  select(ids: number[], add = false) { if (!add) this.sel.clear(); for (const i of ids) this.sel.add(i); this.setMode(null); if (ids.length) this.sound.play('click'); }
  private setMode(m: Mode) { this.mode = m; this.line = null; if (m?.t !== 'place') this.view.setGhost(null); this.canvas.style.cursor = m?.t === 'amove' || m?.t === 'tame' ? 'crosshair' : ''; }
  deny(why: string | null) { this.sound.play('error'); if (why) this.hud.toast(why, 'bad', 2000); }

  // ---------- события мира ----------
  private event(e: GameEvent) {
    this.view.handle(e); const at = (x: number, z: number): [number, number] => { const d = Math.hypot(x - this.view.tx, z - this.view.tz); return [this.w.isVisible(x, z) ? Math.max(0, 1 - d / (this.view.dist * 1.5)) : 0, (x - this.view.tx) / 22]; }; const s = (k: Sfx, x: number, z: number, m = 1) => { const [v, p] = at(x, z); this.sound.play(k, v * m, p); };
    switch (e.t) {
      case 'work': s(e.act === 'chop' ? 'chop' : e.act === 'mine' ? 'mine' : e.act === 'build' ? 'build' : 'farm', e.x, e.z, 0.7); break; case 'shoot': s(e.type === 'arrow' || e.type === 'stone' ? 'arrow' : e.type === 'ball' ? 'impact' : 'boulder', e.x, e.z); if (at(e.x, e.z)[0] > 0.2) this.combat = this.w.time; break; case 'hit': s(e.metal ? 'clash' : 'thud', e.x, e.z); if (at(e.x, e.z)[0] > 0.2) this.combat = this.w.time; break; case 'impact': s('impact', e.x, e.z); break; case 'death': s('death', e.u.x, e.u.z); if (e.u.owner === 0 && isHero(e.u.type) && !this.w.over) this.hud.toast(`${e.u.def.name}: герой пал. Его можно вернуть в замке`, 'bad', 6000); break;
      case 'spotted': if (isSite(e.n.type)) { this.sound.play('horn', 0.6); this.hud.toast(`Найдено место: ${NODES[e.n.type].name}. Здесь ждёт ${SITE_INFO[e.n.type].goal.toLowerCase()}`, '', 6000); this.hud.ping(e.n.x, e.n.z); } break; case 'find': if (e.owner === 0) { this.sound.play('win', 0.5); this.hud.found(e.id); } break;
      case 'lore': if (e.b.owner === 0) { this.sound.play('built'); this.hud.toast(`${e.b.def.name}: ${LORE[e.b.lore!].action.toLowerCase()}, готово`); } break; case 'skill': s(e.u.type === 'ratibor' ? 'impact' : e.u.type === 'lada' ? 'tech' : 'arrow', e.u.x, e.u.z); break;
      case 'collapse': s('collapse', e.b.x, e.b.z); if (e.b.owner === 0 && !this.w.over) this.hud.toast(`Потеряно: ${e.b.def.name}`, 'bad'); break; case 'built': if (e.b.owner === 0) { this.sound.play('built'); if (e.b.type !== 'wall') this.hud.toast(`Построено: ${e.b.def.name}`); } break; case 'upgraded': if (e.b.owner === 0) { this.sound.play('built'); if (e.b.type !== 'wall') this.hud.toast(`${e.b.def.name}: уровень ${ROMAN[e.b.lvl]}${this.w.pathsOf(e.b).length ? '. Выберите путь развития' : ''}`); } break; case 'path': if (e.b.owner === 0) this.hud.toast(`${e.b.def.name}: ${pathOf(e.id).name}`); break; case 'opened': if (e.owner === 0) this.hud.toast(`Теперь можно строить: ${e.ids.map((k) => BUILDINGS[k].name).join(', ')}`, '', 5000); break; case 'trained': if (e.u.owner === 0) this.sound.play('trained', 0.7); break;
      case 'tech': if (e.owner === 0) { this.sound.play('tech'); const age = e.id === 'age2' || e.id === 'age3'; if (age) this.sound.play('horn'); this.hud.toast(age ? TECHS[e.id].name : `Изучено: ${TECHS[e.id].name}`, age ? 'big' : '', age ? 4500 : 3200); } break;
      case 'attacked': this.sound.play('alarm'); this.hud.toast('На нас напали! Пробел покажет место', 'bad', 4500); this.lastAlert = { x: e.x, z: e.z }; this.hud.ping(e.x, e.z); break; case 'loot': if (e.owner === 0) { this.looted = true; this.sound.play('coin'); this.hud.toast(e.text); } break; case 'deposit': if (e.owner === 0) { this.hud.float(e.x, this.view.terrain.h(e.x, e.z) + 1.4, e.z, `+${e.n}`, { wood: '#d9a066', food: '#ff9d8a', stone: '#d5dbe4', gold: '#ffd75e' }[e.res]); } break;
      case 'beasts': { const id = e.u.type; if (!isBeast(id)) break; this.sound.play('growl', 0.8); this.hud.toast(`Рядом ${BEASTS[id].many}! ${id === 'buffalo' ? 'Не подходите вплотную' : 'Нападают, если подойти близко'}. Диких зверей можно приручить`, '', 7000); this.hud.ping(e.u.x, e.u.z); break; }
      case 'growl': s('growl', e.u.x, e.u.z); break; case 'tamed': if (e.owner === 0) { this.sound.play('tech'); const g = BEASTS[e.u.type as keyof typeof BEASTS].gift; this.hud.toast(`${e.u.def.name} теперь с вами. ${g.name}: ${g.text}`, '', 7000); } break;
      case 'scent': this.sound.play('coin', 0.5); this.hud.toast(e.what === 'chest' ? 'Лиса учуяла сундук' : 'Лиса учуяла лагерь разбойников', '', 3500); this.hud.ping(e.x, e.z); break; case 'rush': s('thud', e.x, e.z); break;
      case 'penned': if (e.b.owner === 0) { const k = BEASTS[e.id].keep; this.sound.play('built', 0.6); this.hud.toast(`${UNITS[e.id].name} ${k.how}: +${k.n} ${k.res === 'gold' ? 'золота' : 'еды'} раз в ${YARD.every} секунд`, '', 4500); } break; case 'note': if (e.owner === 0) this.deny(e.text); break;
      case 'talk': this.talk?.add(e.line); if (e.line.at) this.hud.ping(e.line.at.x, e.line.at.z); break; case 'goal': this.sound.play(e.ok ? 'coin' : 'error'); if (!e.ok) this.hud.toast(`Не удалось: ${e.text}`, 'bad'); break;
      case 'defeat': if (e.owner !== 0) { this.sound.play('horn'); this.hud.toast(`${['', 'Красные', 'Жёлтые', 'Зелёные'][e.owner]} повержены`, 'big', 4500); } break; case 'end': setTimeout(() => this.end(e.win), 2600); this.sound.play(e.win ? 'win' : 'lose'); break;
    }
  }
  private showQuest() { const q = QUESTS[this.quest]; this.hud.setQuest(q && this.touchUi && q.touch ? { ...q, text: q.touch } : q ?? null, () => { this.quest = -1; store.set('cs-quest-off', '1'); this.showQuest(); }); }
  private checkQuest() { const q = QUESTS[this.quest]; if (!q || this.w.tickNo % 10 || !q.ok(this)) return; const r = this.w.players[0].res; for (const k in q.give) r[k as Res] += q.give[k as Res]!; this.sound.play('coin'); this.hud.toast(`Задание выполнено. Награда: ${q.reward}`); this.quest++; this.showQuest(); }

  // ---------- приказы ----------
  command(x: number, z: number, e: Entity | null, queue: boolean) {
    const w = this.w; let us = this.mine(); const boats = us.filter((u) => u.def.naval), sea = e?.kind === 'node' && NODES[e.type].sea; if (boats.length) {
      const home = e?.kind === 'building' && e.owner === 0 && e.type === 'port' && e.done; for (const u of boats) if (sea) w.give(u, { t: 'gather', id: e.id }, queue); else if (home && u.carry > 0) w.give(u, { t: 'return' }, queue); if (!sea && !home) w.orderMove(boats, x, z, false, queue);
      us = us.filter((u) => !u.def.naval); if (!us.length) { this.sound.play('order'); this.view.marker(sea ? e.x : x, sea ? e.z : z, sea ? 0xffcc44 : 0x66ff88); return; }
    }
    if (us.length) {
      if (sea) { this.deny(e.type === 'fish' ? 'Рыбу ловят лодки. Постройте порт' : 'К купцу ходят торговые корабли. Постройте порт'); return; }
      if (e?.kind === 'node' && isSite(e.type)) { if (e.amount > 0 && e.type !== 'altar' && !us.some((u) => w.fights(u))) { this.deny('Это место стерегут: нужны воины или ополчение'); return; } w.orderMove(us, e.x, e.z + e.size / 2 + 0.6, e.type !== 'altar', queue); this.sound.play('order'); this.view.marker(e.x, e.z, 0xffcc44); return; }
      if (e?.kind === 'unit' && e.owner === WILD && us.some((u) => u.type === 'tamer')) { this.tameBeast(e, us, queue); return; }
      if (e?.kind === 'building' && e.owner === 0 && e.type === 'kennel' && e.done && us.some((u) => isBeast(u.type))) { us.filter((u) => isBeast(u.type)).forEach((u) => w.give(u, { t: 'pen', id: e.id }, queue)); this.sound.play('order'); this.view.marker(e.x, e.z, 0xffcc44); return; }
      const army = us.filter((u) => u.type !== 'worker'), work = us.filter((u) => u.type === 'worker'); if (e && e.kind !== 'node' && w.hostile(0, e.owner)) { us.filter((u) => u.type !== 'cart').forEach((u) => { const job = u.order; w.give(u, { t: 'attack', id: e.id }, queue); /* крестьянин добьёт врага и вернётся к делу */ if (!queue && !u.armed && u.type === 'worker' && (job?.t === 'gather' || job?.t === 'build')) w.give(u, job, true); }); this.sound.play('attack'); this.view.marker(e.x, e.z, 0xff4433); return; }
      if (e?.kind === 'node' && work.length) { this.spread(work, e, queue); if (army.length) w.orderMove(army, x, z, false, queue); this.sound.play('order'); this.view.marker(e.x, e.z, 0xffcc44); return; }
      if (e?.kind === 'building' && work.length) { if (!e.done || (e.hp < e.maxHp && e.type !== 'farm')) { work.forEach((u) => w.give(u, { t: 'build', id: e.id }, queue)); this.sound.play('order'); this.view.marker(e.x, e.z, 0xffcc44); return; } if (e.type === 'farm') { this.farmers(work, e, queue); this.sound.play('order'); this.view.marker(e.x, e.z, 0xffcc44); return; } const full = work.filter((u) => !u.armed && u.carry > 0 && u.carryRes && e.def.drop?.includes(u.carryRes)); if (full.length) { full.forEach((u) => w.give(u, { t: 'return' }, queue)); this.sound.play('order'); return; } }
      w.orderMove(us, x, z, false, queue); this.sound.play('order'); this.view.marker(x, z, 0x66ff88); return;
    }
    const bs = this.selected().filter((b): b is Building => b.kind === 'building' && b.owner === 0 && !!b.def.trains); if (bs.length) { for (const b of bs) b.rally = { x: e?.x ?? x, z: e?.z ?? z, id: e && e.id !== b.id ? e.id : 0 }; this.sound.play('order'); this.view.marker(x, z, 0xffdd66); }
  }
  private spread(us: Unit[], e: Entity, queue: boolean) { const w = this.w; if (e.kind !== 'node' || e.type === 'chest') { us.forEach((u, i) => w.give(u, i || u.armed ? { t: 'move', x: e.x, z: e.z } : { t: 'gather', id: e.id }, queue)); return; } const cap = e.size > 1 ? 7 : 2, list = w.nodes.filter((q) => q.type === e.type && Math.hypot(q.x - e.x, q.z - e.z) < 9 && q.seen).sort((a, b) => Math.hypot(a.x - e.x, a.z - e.z) - Math.hypot(b.x - e.x, b.z - e.z)); us.forEach((u, i) => w.give(u, { t: 'gather', id: (list[Math.floor(i / cap)] ?? e).id }, queue)); }
  private farmers(us: Unit[], f: Building, queue: boolean) { const free = this.w.buildings.filter((b) => b.owner === 0 && b.type === 'farm' && Math.hypot(b.x - f.x, b.z - f.z) < 14 && (b === f || !this.w.usersOf(b.id))).sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z)); us.forEach((u, i) => this.w.give(u, { t: 'gather', id: (free[i] ?? f).id }, queue)); }
  startPlace(id: BuildingId) { const d = BUILDINGS[id]; const shut = this.w.whyNotBuild(0, id); if (shut) return this.deny(shut); if (!this.w.canAfford(0, d.cost)) return this.deny('Не хватает ресурсов'); this.setMode({ t: 'place', id }); this.sound.play('click'); if (id === 'port') this.hud.toast('Порт ставят на берегу: одной стороной на суше, другой в воде', '', 5000); else if (this.touchUi) this.hud.toast('Коснитесь места для стройки'); }
  startAttack() { this.setMode({ t: 'amove' }); } doAttackMove(x: number, z: number, queue = false) { const us = this.mine(); this.w.orderMove(us, x, z, true, queue); this.sound.play('attack'); this.view.marker(x, z, 0xff5533); if (!queue) this.setMode(null); }
  startTame() { this.setMode({ t: 'tame' }); if (this.touchUi) this.hud.toast('Коснитесь дикого зверя'); }
  /** Коты и лисы сами обходят неизведанное. */
  scoutOut() { this.mine().filter((u) => isScout(u.type)).forEach((u) => this.w.give(u, { t: 'scout' })); this.sound.play('order'); }
  private doTame(e: Entity | null, queue = false) { if (e?.kind !== 'unit' || e.owner !== WILD) { this.deny('Укажите дикого зверя'); return; } this.tameBeast(e, this.mine(), queue); if (!queue) this.setMode(null); }
  /** Укротители идут к зверям одного логова, охрана встаёт рядом. Без укротителя зверя ослабляют и приручают сами воины. */
  private tameBeast(e: Unit, us: Unit[], queue: boolean) {
    const w = this.w, why = w.whyNotTame(0, e); if (why) { this.deny(why); return; } const masters = us.filter((u) => u.type === 'tamer'), hands = masters.length ? masters : us.filter((u) => w.canTame(u)); if (!hands.length) { this.deny('Нужен укротитель или звериный двор'); return; }
    const den = [e, ...w.units.filter((o) => o !== e && o.owner === WILD && o.camp === e.camp)]; hands.forEach((u, i) => w.give(u, { t: 'tame', id: (masters.length ? den[i % den.length] : e).id }, queue));
    const rest = us.filter((u) => !hands.includes(u)); if (rest.length) { const h = hands[0], L = Math.hypot(h.x - e.x, h.z - e.z) || 1, k = Math.min(1, 4 / L); w.orderMove(rest, e.x + (h.x - e.x) * k, e.z + (h.z - e.z) * k, false, queue); } this.sound.play('order'); this.view.marker(e.x, e.z, 0xffcc44);
  }
  /** Отвести выбранных зверей на ближайший двор, где есть место. */
  penBeasts() { const w = this.w, us = this.mine().filter((u) => isBeast(u.type)), l = w.buildings.filter((b) => b.owner === 0 && b.type === 'kennel' && b.done), room = new Map(l.map((b) => [b, (b.def.beds ?? 0) - b.pen.length])); let n = 0; for (const u of us) { const b = l.filter((q) => room.get(q)! > 0).sort((p, q) => Math.hypot(p.x - u.x, p.z - u.z) - Math.hypot(q.x - u.x, q.z - u.z))[0]; if (!b) break; room.set(b, room.get(b)! - 1); w.give(u, { t: 'pen', id: b.id }); n++; } if (n) this.sound.play('order'); else this.deny(l.length ? 'На дворе нет мест: улучшите его или постройте второй' : 'Сначала постройте звериный двор'); }
  stopUnits() { this.mine().forEach((u) => this.w.give(u, null)); this.sound.play('click'); } holdUnits() { this.mine().forEach((u) => { this.w.give(u, null); u.hold = true; }); this.sound.play('click'); }
  trainUnit(bs: Building[], id: UnitId) { const b = [...bs].filter((q) => q.done).sort((a, c) => a.queue.length - c.queue.length)[0]; if (!b) return; const n = this.keys.has('ShiftLeft') ? 5 : 1; let ok = 0; for (let i = 0; i < n; i++) if (this.w.train(b, id)) ok++; if (ok) { this.sound.play('click'); const p = this.w.players[0]; if (p.pop >= p.popCap) this.hud.toast('Предел населения: стройте дома', 'bad'); } else this.deny(this.w.whyNotTrain(b, id)); }
  /** Улучшить всё выбранное, на что хватает ресурсов. */
  choosePath(bs: Building[], id: PathId) { let n = 0; for (const b of bs) if (this.w.choose(b, id)) n++; if (n) this.sound.play('tech'); }
  upgrade(bs: Building[]) { let n = 0; for (const b of bs) if (this.w.upgrade(b)) n++; if (!n) { this.deny(bs[0] && this.w.whyNotUpgrade(bs[0])); return; } this.sound.play('build'); if (n < bs.length) this.hud.toast(`Улучшаются ${n} из ${bs.length}: на остальные не хватает ресурсов`); }
  /** Поставить особое улучшение из найденного знания. */
  addLore(bs: Building[]) { let n = 0; for (const b of bs) if (this.w.addLore(b)) n++; if (!n) { this.deny(bs[0] && this.w.whyNotLore(bs[0])); return; } this.sound.play('build'); }
  useSkill(u: Unit) { const why = this.w.skill(u); if (why) this.deny(why); }
  /** Крестьяне берут оружие или возвращаются к работе. */
  militia(on: boolean) { const us = this.mine().filter((u) => u.type === 'worker'); if (on) this.w.arm(us); else this.w.disarm(us); this.sound.play(on ? 'attack' : 'order'); }
  /** Набат в замке: в ополчение идут все крестьяне, отбой возвращает их к работе. */
  alarm(on: boolean) { const n = on ? this.w.alarm(0) : this.w.units.filter((u) => u.owner === 0 && u.armed).length; if (!on) this.w.disarm(this.w.units.filter((u) => u.owner === 0)); this.sound.play(on ? 'horn' : 'order'); this.hud.toast(on ? `Набат! Крестьяне взялись за оружие: ${n}` : 'Отбой. Крестьяне возвращаются к работе'); }
  sling() { const why = this.w.sling(this.mine()); if (why) this.deny(why); }
  selectHero() { const h = this.w.units.find((u) => u.owner === 0 && u.def.hero); if (h) { this.select([h.id]); this.view.focus(h.x, h.z); } else this.hud.toast(this.w.players[0].hero ? 'Герой пал. Верните его в замке' : 'Героя пока нет: найдите темницу в тумане'); }
  demolish(bs: Building[]) { for (const b of bs) this.w.demolish(b); this.sel.clear(); }
  nextIdle() { const l = this.w.units.filter((u) => u.owner === 0 && isCivil(u.def) && !u.armed && !u.order); if (!l.length) { this.hud.toast('Все крестьяне при деле'); return; } const cur = l.findIndex((u) => this.sel.has(u.id)), u = l[(cur + 1) % l.length]; this.select([u.id]); this.view.focus(u.x, u.z); }
  selectArmy() { const l = this.w.units.filter((u) => u.owner === 0 && this.w.fights(u)); if (l.length) this.select(l.map((u) => u.id)); else this.hud.toast('Войска пока нет'); }

  // ---------- стройка ----------
  private cellAt(id: BuildingId) { const p = this.view.ground(this.mx, this.my); if (!p) return null; const s = BUILDINGS[id].size; const near = id === 'house' && snapHouse(this.w, 0, p.x - s / 2, p.z - s / 2); if (near) return near; let cx = Math.round(p.x - s / 2), cz = Math.round(p.z - s / 2); if (id === 'wall' || id === 'gate') { cx = Math.round(cx / 2) * 2; cz = Math.round(cz / 2) * 2; } return { cx, cz }; }
  private ghostCells(id: BuildingId) { const c = this.cellAt(id); if (!c) return []; if (id !== 'wall' || !this.line) return [c]; const a = this.line, out = [], dx = Math.abs(c.cx - a.cx), dz = Math.abs(c.cz - a.cz), sx = Math.sign(c.cx - a.cx) * 2, sz = Math.sign(c.cz - a.cz) * 2; const xf = dx >= dz; let x = a.cx, z = a.cz; out.push({ cx: x, cz: z }); const goX = () => { while (x !== c.cx && out.length < 60) { x += sx; out.push({ cx: x, cz: z }); } }, goZ = () => { while (z !== c.cz && out.length < 60) { z += sz; out.push({ cx: x, cz: z }); } }; if (xf) { goX(); goZ(); } else { goZ(); goX(); } return out; }
  private updateGhost() { if (this.mode?.t !== 'place') return; const id = this.mode.id; const cells = this.ghostCells(id); let n = 0; const cost = BUILDINGS[id].cost; this.view.setGhost(id, cells.map((c) => ({ ...c, ok: this.w.canPlace(id, c.cx, c.cz, 0) && this.w.canAfford(0, cost, ++n) }))); }
  private confirmPlace(shift: boolean) { if (this.mode?.t !== 'place') return; const id = this.mode.id, cells = this.ghostCells(id), us = this.mine().filter((u) => u.type === 'worker'); let first = true, done = 0; for (const c of cells) { if (!this.w.canPlace(id, c.cx, c.cz, 0)) continue; if (this.w.place(0, id, c.cx, c.cz, us, shift || !first)) { done++; first = false; } } if (!done) { this.deny(this.w.canAfford(0, BUILDINGS[id].cost) ? (id === 'port' ? 'Порту нужен берег реки или большого озера' : 'Здесь строить нельзя') : 'Не хватает ресурсов'); return; } this.sound.play('build'); this.line = null; if (!shift && id !== 'wall') this.setMode(null); else if (!this.w.canAfford(0, BUILDINGS[id].cost)) this.setMode(null); }

  // ---------- ввод ----------
  private touchUi = matchMedia('(pointer: coarse)').matches;
  private updateHover() { this.hover = this.inside && !this.drag?.on && this.mode?.t !== 'place' && this.touch.size === 0 && !this.dlg ? this.view.pick(this.mx, this.my) : null; }
  private scroll(dt: number) {
    if (this.dlg) return; const v = this.view.dist * 0.95 * dt; let x = 0, z = 0; const k = this.keys; if (k.has('ArrowLeft')) x--; if (k.has('ArrowRight')) x++; if (k.has('ArrowUp')) z--; if (k.has('ArrowDown')) z++; if (this.inside && !this.touchUi && document.hasFocus() && !this.drag?.on && !this.panning) { const E = 6; if (this.mx < E) x--; if (this.mx > innerWidth - E) x++; if (this.my < E) z--; if (this.my > innerHeight - E) z++; } if (x || z) this.view.pan(x * v, z * v); if (k.has('Comma')) this.view.yaw += dt * 1.6; if (k.has('Period')) this.view.yaw -= dt * 1.6;
  }
  private bind() {
    const o = { signal: this.ab.signal }, c = this.canvas; let mid: { x: number; y: number; x0: number; y0: number; btn: number; on: boolean; shift: boolean } | null = null; const endPan = () => { mid = null; this.panning = false; c.style.cursor = this.mode?.t === 'amove' || this.mode?.t === 'tame' ? 'crosshair' : ''; };
    addEventListener('resize', () => this.view.resize(), o); c.addEventListener('contextmenu', (e) => e.preventDefault(), o); document.documentElement.addEventListener('pointerleave', () => (this.inside = false), o); addEventListener('blur', () => { this.keys.clear(); this.inside = false; }, o); document.addEventListener('visibilitychange', () => { if (document.hidden && !this.paused && !this.w.over) this.togglePause(); }, o);
    addEventListener('pointermove', (e) => { this.mx = e.clientX; this.my = e.clientY; this.inside = e.pointerType === 'mouse'; }, o);
    c.addEventListener('pointerdown', (e) => {
      this.sound.unlock(); this.mx = e.clientX; this.my = e.clientY; c.setPointerCapture(e.pointerId); if (e.pointerType !== 'mouse') { this.touch.set(e.pointerId, { x: e.clientX, y: e.clientY }); this.moved = this.touch.size > 1 ? 99 : 0; this.pinch = 0; return; } // правая или средняя: потянули, значит двигаем карту; отпустили на месте, значит приказ
      if (e.button === 1 || e.button === 2) { mid = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, btn: e.button, on: false, shift: e.shiftKey }; e.preventDefault(); return; }
      if (this.mode?.t === 'place') { if (this.mode.id === 'wall') this.line = this.cellAt('wall'); else this.confirmPlace(e.shiftKey); return; } if (this.mode?.t === 'amove') { const p = this.view.ground(this.mx, this.my); if (p) this.doAttackMove(p.x, p.z, e.shiftKey); return; } if (this.mode?.t === 'tame') { this.doTame(this.view.pick(this.mx, this.my), e.shiftKey); return; } this.drag = { x: e.clientX, y: e.clientY, on: false };
    }, o);
    c.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') { const p = this.touch.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; if (this.touch.size === 1) { this.moved += Math.hypot(dx, dy); if (this.mode?.t !== 'place' && this.moved > 9) this.view.grab(dx, dy); } p.x = e.clientX; p.y = e.clientY; if (this.touch.size === 2) { const [a, b] = [...this.touch.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (this.pinch) this.view.zoom(this.pinch / d); this.pinch = d; } return; }
      if (mid) {
        if (!mid.on && Math.hypot(e.clientX - mid.x0, e.clientY - mid.y0) > 6) { mid.on = this.panning = true; c.style.cursor = 'grabbing'; }
        if (mid.on) { this.view.grab(e.clientX - mid.x, e.clientY - mid.y); mid.x = e.clientX; mid.y = e.clientY; } return;
      } const d = this.drag; if (!d) return; if (!d.on && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) { d.on = true; this.boxEl.style.display = ''; } if (d.on) { const s = this.boxEl.style; s.left = Math.min(d.x, e.clientX) + 'px'; s.top = Math.min(d.y, e.clientY) + 'px'; s.width = Math.abs(d.x - e.clientX) + 'px'; s.height = Math.abs(d.y - e.clientY) + 'px'; }
    }, o);
    const up = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') { const tap = this.touch.size === 1 && this.moved < 10; this.touch.delete(e.pointerId); this.pinch = 0; if (tap) this.tap(e.clientX, e.clientY); return; } if (mid) { const m = mid; endPan(); if (!m.on && m.btn === 2) this.order(m.x0, m.y0, m.shift); return; } if (e.button !== 0) return; if (this.mode?.t === 'place' && this.line) { this.confirmPlace(e.shiftKey); this.line = null; return; } const d = this.drag; this.drag = null; this.boxEl.style.display = 'none'; if (!d) return;
      if (d.on) { this.boxSelect(Math.min(d.x, e.clientX), Math.min(d.y, e.clientY), Math.max(d.x, e.clientX), Math.max(d.y, e.clientY), e.shiftKey); return; } this.click(e.clientX, e.clientY, e.shiftKey, e.ctrlKey);
    }; c.addEventListener('pointerup', up, o); c.addEventListener('pointercancel', (e) => { this.touch.delete(e.pointerId); this.drag = null; endPan(); this.boxEl.style.display = 'none'; }, o);
    c.addEventListener('wheel', (e) => { e.preventDefault(); this.view.zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.0022)); }, { ...o, passive: false }); addEventListener('keyup', (e) => this.keys.delete(e.code), o); addEventListener('keydown', (e) => this.key(e), o);
  }
  private boxSelect(x0: number, y0: number, x1: number, y1: number, add: boolean) { const own = this.view.unitsInRect(x0, y0, x1, y1).filter((u) => u.owner === 0), army = own.filter((u) => this.w.fights(u)); const l = army.length ? army : own; if (l.length || !add) this.select(l.map((u) => u.id), add); }
  private click(x: number, y: number, shift: boolean, ctrl: boolean) {
    const e = this.view.pick(x, y); if (!e) { if (!shift) this.select([]); return; } const now = performance.now(), dbl = now - this.lastClick.t < 320 && this.lastClick.id === e.id; this.lastClick = { t: now, id: e.id }; if ((dbl || ctrl) && e.kind !== 'node' && e.owner === 0) { if (e.kind === 'unit') this.select(this.view.unitsInRect(0, 0, innerWidth, innerHeight).filter((u) => u.owner === 0 && u.type === e.type).map((u) => u.id), shift); else this.select(this.w.buildings.filter((b) => b.owner === 0 && b.type === e.type).map((b) => b.id)); return; }
    if (shift && this.sel.has(e.id)) { this.sel.delete(e.id); return; } this.select([e.id], shift && e.kind === 'unit' && e.owner === 0 && this.mine().length > 0);
  }
  /** Касание: своё выделяет, чужое и земля получают приказ. */
  private order(x: number, y: number, queue: boolean) { if (this.mode) { this.setMode(null); return; } const p = this.view.ground(x, y); if (p) this.command(p.x, p.z, this.view.pick(x, y), queue); }
  private tap(x: number, y: number) { this.mx = x; this.my = y; if (this.mode?.t === 'place') { this.confirmPlace(false); return; } const p = this.view.ground(x, y); if (this.mode?.t === 'amove') { if (p) this.doAttackMove(p.x, p.z); return; } const e = this.view.pick(x, y); if (this.mode?.t === 'tame') { this.doTame(e); return; } const us = this.mine(); if (us.length && p && !(e && e.kind === 'unit' && e.owner === 0) && !(e?.kind === 'building' && e.owner === 0 && e.done && e.type !== 'farm')) { this.command(p.x, p.z, e, false); return; } this.click(x, y, false, false); }
  private key(e: KeyboardEvent) {
    if (e.repeat && !e.code.startsWith('Arrow')) return; this.keys.add(e.code); if (this.dlg) { if (e.code === 'Escape' && !this.w.over && !this.choosing()) this.closeMenu(); return; } const c = e.code; if (/^(Arrow|F[1-4]$|Tab|Space)/.test(c)) e.preventDefault();
    if (c === 'Escape') { if (this.hud.mood.open) this.hud.mood.toggle(false); else if (this.mode) this.setMode(null); else if (this.sel.size) this.select([]); else this.openMenu(); return; } if (c === 'KeyP') { this.togglePause(); return; } if (c === 'KeyN') { this.hud.mood.toggle(); return; } if (c === 'F2') { this.nextIdle(); return; } if (c === 'F3') { this.selectArmy(); return; } if (c === 'F4' && !e.altKey) { this.selectHero(); return; } if (c === 'F1' || c === 'Backquote') { const b = this.w.castle(0); if (b) { this.select([b.id]); this.view.focus(b.x, b.z); } return; } if (c === 'Space') { const a = this.lastAlert ?? this.w.castle(0); if (a) this.view.focus(a.x, a.z); return; } if (c === 'Equal' || c === 'NumpadAdd') { this.cycleSpeed(); return; } if (c === 'Tab') { this.hud.nextTab(); return; }
    const d = /^Digit([1-9])$/.exec(c); if (d) { if (e.ctrlKey || e.altKey) { e.preventDefault(); this.groups.set(d[1], this.selected().filter((q) => q.kind !== 'node' && q.owner === 0).map((q) => q.id)); this.hud.toast(`Отряд ${d[1]} назначен`, '', 1200); } else { const l = (this.groups.get(d[1]) ?? []).filter((i) => this.w.get(i)); if (l.length) { this.select(l); const now = performance.now(); if (this.groupTap.k === d[1] && now - this.groupTap.t < 350) { const q = this.w.get(l[0])!; this.view.focus(q.x, q.z); } this.groupTap = { k: d[1], t: now }; } } return; } if (!e.ctrlKey && !e.metaKey && (c.startsWith('Key') || c === 'Delete')) this.hud.hotkey(c);
  }

  // ---------- пауза и окна ----------
  togglePause() { this.paused = !this.paused; this.hud.setPause(this.paused); if (this.paused) this.hud.toast('Пауза', '', 1500); }
  cycleSpeed() { this.speed = this.speed === 1 ? 1.5 : this.speed === 1.5 ? 2 : 1; this.hud.setSpeed(this.speed); }
  private window(html: string) { this.dlg?.remove(); const v = el('div', 'veil'), d = el('div', 'dlg panel', html); v.append(d); this.ui.append(v); this.dlg = v; return d; }
  /** Решение, которое меняет следующие миссии. Закрыть окно, не выбрав, нельзя. */
  private fork() { const m = this.w.mission!, d = this.window(forkHtml(m.choice!)); this.sound.play('horn'); d.querySelectorAll<HTMLElement>('[data-i]').forEach((b) => (b.onclick = () => { this.dlg?.remove(); this.dlg = null; this.sound.play('click'); m.choose(+b.dataset.i!); })); }
  /** Свитки из древней библиотеки: взять можно один. */
  private scrolls() {
    const l = this.w.offer!, d = this.window(`<h2>Древняя библиотека</h2><p class="lead">Уцелели ${l.length === 3 ? 'три свитка' : l.length === 2 ? 'два свитка' : 'обрывки одного свитка'}. Обоз увезёт только один.</p><div class="btns lores">${l.map((k) => `<button class="btn" data-k="${k}">${this.hud.img('f:' + k)}<span><b>${LORE[k].name}</b><small>${LORE[k].desc}</small></span></button>`).join('')}</div>`); this.sound.play('horn');
    d.querySelectorAll<HTMLElement>('[data-k]').forEach((b, i) => (b.onclick = () => { this.dlg?.remove(); this.dlg = null; this.sound.play('click'); this.w.study(l[i]); }));
  }
  private closeMenu() { this.dlg?.remove(); this.dlg = null; if (this.paused) this.togglePause(); }
  openMenu() {
    if (this.dlg) return; if (!this.paused) this.togglePause(); const s = this.sound; const d = this.window(`<h2>Привал</h2><label class="row">Громкость <input id="v" type="range" min="0" max="1" step="0.05" value="${s.vol}"></label><label class="row">Музыка <input id="m" type="checkbox" ${s.music ? 'checked' : ''} style="width:20px;height:20px"></label><h3 style="margin:12px 0 8px">Управление</h3><div class="keys"><b>Левая кнопка</b><span>выбрать, рамкой выбрать отряд, двойной щелчок выбирает всех таких же</span><b>Правая кнопка</b><span>идти, добывать, строить, атаковать, точка сбора</span><b>Потянуть правой кнопкой</b><span>двигать карту, колесом мыши тоже можно</span><b>Стрелки, края экрана</b><span>двигать камеру, колесо приближает, клавиши «б» и «ю» вращают</span><b>Shift</b><span>приказы по очереди, стройка подряд, пять воинов сразу</span><b>Ctrl+1…9</b><span>назначить отряд, 1…9 выбрать его</span><b>F</b><span>крестьяне: в бой или к работе; в замке набат</span><b>Tab, F1, F2, F3, F4</b><span>вкладка стройки, замок, свободный крестьянин, всё войско, герой</span><b>N</b><span>настроение жителей и налоги</span><b>Пробел, P, +</b><span>место боя, пауза, скорость</span></div><div class="btns"><button class="btn go" id="c">Продолжить</button>${this.w.mission ? '<button class="btn" id="r">Начать миссию заново</button>' : ''}<button class="btn" id="q">${this.w.mission ? 'К карте кампании' : 'Выйти в главное меню'}</button></div>${AUTHOR}`); const again = d.querySelector<HTMLElement>('#r'); if (again) again.onclick = () => this.exit('again');
    (d.querySelector('#v') as HTMLInputElement).oninput = (e) => s.setVol(+(e.target as HTMLInputElement).value); (d.querySelector('#m') as HTMLInputElement).onchange = (e) => s.setMusic((e.target as HTMLInputElement).checked); (d.querySelector('#c') as HTMLElement).onclick = () => this.closeMenu(); (d.querySelector('#q') as HTMLElement).onclick = () => this.exit(this.w.mission ? 'campaign' : 'menu');
  }
  private endMission(win: boolean) {
    const m = this.w.mission!, i = MISSIONS.indexOf(m.def), more = win && i + 1 < MISSIONS.length; this.w.reveal = true; if (win) saveWin(m.def.id, m.stars, m.flags); const li = (ok: boolean, t: string) => `<li class="${ok ? '' : 'no'}"><span class="stars"><i class="${ok ? 'on' : ''}">★</i></span> ${t}</li>`;
    const d = this.window(`<h2>${win ? 'Победа!' : 'Поражение'}</h2>${win ? `<div class="big">${starRow(m.stars)}</div>` : ''}<p style="font-size:18px;line-height:1.4">${win ? m.def.win + (m.def.epilogue ? ' ' + m.def.epilogue(m.flags) : '') : m.reason || 'Замок пал. Попробуйте ещё раз: теперь вы знаете, откуда ждать удара.'}</p>${win ? `<ul class="tally">${li(true, 'Победа')}${li(m.bonusOk, m.def.bonus)}${li(m.thirdOk, m.def.third)}</ul>${i + 1 === MISSIONS.length ? '<p style="color:var(--dim);margin-top:10px">Кампания пройдена. Спасибо, что дошли до конца!</p>' : ''}` : ''}<div class="btns">${more ? '<button class="btn go" data-to="next">Следующая миссия</button>' : ''}<button class="btn${win ? '' : ' go'}" data-to="again">${win ? 'Пройти ещё раз' : 'Попробовать снова'}</button><button class="btn" data-to="campaign">К карте кампании</button></div>`); d.querySelectorAll<HTMLElement>('[data-to]').forEach((b) => (b.onclick = () => this.exit(b.dataset.to as Exit)));
  }
  private end(win: boolean) {
    if (this.w.mission) return this.endMission(win);
    const w = this.w, N = ['Вы', 'Красные', 'Жёлтые', 'Зелёные']; w.reveal = true; const rows = w.players.map((p) => `<tr><td>${N[p.id]}</td><td>${p.stats.gathered}</td><td>${p.stats.built}</td><td>${p.stats.trained}</td><td>${p.stats.killed}</td><td>${p.stats.razed}</td></tr>`).join('');
    const d = this.window(`<h2>${win ? 'Победа!' : 'Замок пал'}</h2><p style="text-align:center;margin-bottom:14px">${win ? 'Корона ваша. Летописцы уже точат перья.' : 'Соперник оказался сильнее. Стены и копейщики помогут продержаться дольше.'} Время: ${(w.time / 60) | 0} мин.</p><table><tr><th></th><th>Добыто</th><th>Построено</th><th>Обучено</th><th>Убито</th><th>Разрушено</th></tr>${rows}</table><div class="btns"><button class="btn go" id="a">Сыграть ещё раз</button><button class="btn" id="q">Главное меню</button></div>`); (d.querySelector('#a') as HTMLElement).onclick = () => this.exit('again'); (d.querySelector('#q') as HTMLElement).onclick = () => this.exit('menu');
  }
}
