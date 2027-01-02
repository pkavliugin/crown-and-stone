import { PathId, pathOf } from './sim/paths';
import { ARMS, ArmId } from './sim/arms';
import { store } from './store';
import { Sound, Sfx } from './audio';
import { Assets } from './render/assets';
import { fortLot, isFort } from './render/forts';
import { snapLot } from './render/streets';
import { View } from './render/view';
import { Spot, clearWith, inTheWay, isMarked, plot, treesIn, unmark } from './sim/clearing';
import { ROAD, ROAD_ID, canPave, hasRoad, pave, roadCells, roadNode, unpave } from './sim/roads';
import { FORMS, WALLS } from './render/streets';
import { AGES, BUILDINGS, BuildingId, NODES, Res, TECHS, UNITS, UnitId, isCivil, isShore } from './sim/defs';
import { Building, DT, Entity, GameEvent, Order, HERD, Unit, WILD, World } from './sim/world';
import { ROMAN } from './sim/levels';
import { MONTHS, SATURDAY } from './sim/calendar';
import { HERDS, isGame } from './sim/herds';
import { BEASTS, YARD, isBeast, isScout } from './sim/beasts';
import { LORE, SITE_INFO, isHero, isSite } from './sim/finds';
import { CHAMPS, ChampId, LESSON, SkillId, pointsOf, skillInfo } from './sim/heroes';
import { aimSheet, cardsHtml, heroSheet } from './ui/hero';
import { landOf } from './render/land';
import { showCodex } from './ui/codex';
import { Hud } from './ui/hud';
import { CARAVAN } from './sim/peace';
import { PLACE_INFO, isPlace } from './sim/places';
import { talkHtml, visitors } from './ui/places';
import { YANDEX, canReward, halted, playing } from './platform';
import { AUTHOR, Choice, el } from './ui/menu';
import { BOON, giftBadge, giftDialog, richAgain } from './ui/boon';
import { Talk, forkHtml, starRow } from './ui/campaign';
import { ahead, saveWin } from './progress';
import { MISSIONS } from './sim/campaign';
import { sagaOf } from './sim/sagas';
import { snapshot, watch } from './sim/save';
import type { Line } from './sim/campaign';
import { Desk, SaveInfo, dropGames, saveGame, saveId, savedGames } from './saves';

/** Куда уйти из партии: повторить, в меню, на карту кампании или в следующую миссию. */
export type Exit = 'again' | 'menu' | 'campaign' | 'next' | 'load' | 'aided';
/** Загруженная партия: мир уже поднят из записи. */
export interface Past { party: string; world: World; desk: Desk }
type Mode = { t: 'place'; id: BuildingId } | { t: 'road'; off: boolean } | { t: 'clear' } | { t: 'amove' } | { t: 'tame' } | { t: 'tune' } | { t: 'flare' } | { t: 'blow'; u: Unit } | null;
interface Quest { title: string; text: string; touch?: string; reward: string; give: Partial<Record<Res, number>>; ok: (g: Game) => boolean; /** Когда задание не к месту и его пропускают. */ off?: (g: Game) => boolean }
const has = (g: Game, t: BuildingId) => g.w.buildings.some((b) => b.owner === 0 && b.type === t && b.done); const count = (g: Game, f: (u: Unit) => boolean) => g.w.units.filter((u) => u.owner === 0 && f(u)).length;
const QUESTS: Quest[] = [
  { title: 'Первые работы', text: 'Обведите крестьян мышью и нажмите правой кнопкой на лес или ягоды. Займите не меньше пяти.', touch: 'Дважды коснитесь крестьянина, чтобы выбрать всех рядом, потом коснитесь леса или ягод.', reward: '50 еды', give: { food: 50 }, ok: (g) => count(g, (u) => u.type === 'worker' && u.order?.t === 'gather') >= 5 },
  { title: 'Больше рук', text: 'Нажмите на замок и обучите крестьян. Доведите их число до девяти.', reward: '60 дерева', give: { wood: 60 }, ok: (g) => count(g, (u) => u.type === 'worker') >= 9 },
  { title: 'Крыша над головой', text: 'Выделите крестьянина и постройте дом. Дома поднимают предел населения.', reward: '80 дерева', give: { wood: 80 }, ok: (g) => has(g, 'house') },
  { title: 'Ближе к лесу', text: 'Поставьте лесопилку у деревьев, чтобы дерево не носили далеко.', reward: '80 еды', give: { food: 80 }, ok: (g) => has(g, 'lumbermill') },
  { title: 'Недра земли', text: 'Найдите золото и поставьте рядом рудник. Залежи видны на миникарте жёлтым.', reward: '60 золота', give: { gold: 60 }, ok: (g) => has(g, 'mine') },
  { title: 'Огонь в ночи', text: 'Ночью видно хуже, и враг может подойти незаметно. Разведите костёр рядом с замком (вкладка «Город»): он осветит всё вокруг.', reward: '60 еды', give: { food: 60 }, ok: (g) => has(g, 'bonfire'), off: (g) => !g.w.clock.nights },
  { title: 'К оружию', text: 'Постройте казарму (вкладка «Война») и обучите пять воинов.', reward: '100 еды, 50 золота', give: { food: 100, gold: 50 }, ok: (g) => count(g, (u) => !isCivil(u.def)) >= 5 },
  { title: 'Наука герою', text: 'Ваш герой набирается опыта в боях, за стройку и науки. Постройте школу (вкладка «Город») и изучите первый навык.', reward: '100 еды, 100 золота', give: { food: 100, gold: 100 }, ok: (g) => !!g.w.champ(0)?.skills.length, off: (g) => !g.w.champ(0) },
  { title: 'Разведка', text: 'Отправьте отряд за туман: найдите сундук с сокровищами или разгромите лагерь разбойников.', reward: '100 камня', give: { stone: 100 }, ok: (g) => g.looted },
  { title: 'Следы древних', text: 'В тумане скрыты три места: алтарь с артефактом, библиотека со знанием и темница с героем. Найдите любое. Библиотеку и темницу стерегут, берите пятерых воинов.', reward: '100 дерева, 100 еды', give: { wood: 100, food: 100 }, ok: (g) => g.w.players[0].finds.size > 0 || !!g.w.players[0].hero },
  { title: 'Из деревни в город', text: 'Изучите эпоху «Город» в замке. Откроются рыцари, конница и кузница.', reward: '150 дерева, 100 золота', give: { wood: 150, gold: 100 }, ok: (g) => g.w.players[0].age >= 2 },
  { title: 'Друг человека', text: 'Постройте стрельбище, а за ним звериный двор (вкладка «Город») и обучите укротителя. Выберите его и нажмите правой кнопкой на дикого зверя.', touch: 'Постройте стрельбище, а за ним звериный двор (вкладка «Город»), обучите укротителя, выберите его и коснитесь дикого зверя.', reward: '150 еды', give: { food: 150 }, ok: (g) => count(g, (u) => isBeast(u.type)) > 0 || g.w.buildings.some((b) => b.owner === 0 && b.pen.length > 0) },
  { title: 'Людям на радость', text: 'Постройте фонтан (вкладка «Город»): довольные крестьяне работают быстрее. Потом нажмите на лицо вверху экрана (N) и решите, брать ли налоги.', touch: 'Постройте фонтан (вкладка «Город»): довольные крестьяне работают быстрее. Потом коснитесь лица вверху экрана и решите, брать ли налоги.', reward: '100 камня, 50 золота', give: { stone: 100, gold: 50 }, ok: (g) => has(g, 'fountain') },
  { title: 'Свет науки', text: 'Постройте мельницу и рынок, а за ними академию (вкладка «Город») и изучите в ней любую науку.', reward: '150 еды, 100 золота', give: { food: 150, gold: 100 }, ok: (g) => BUILDINGS.academy.techs!.some((t) => g.w.players[0].techs.has(t)) },
  { title: 'Крепче прежнего', text: 'Выберите любое здание и улучшите его до второго уровня, а потом выберите ему путь развития. Двойной щелчок выбирает все такие же здания сразу.', touch: 'Коснитесь любого здания и улучшите его до второго уровня.', reward: '150 камня', give: { stone: 150 }, ok: (g) => g.w.buildings.some((b) => b.owner === 0 && b.lvl > 1) },
  { title: 'К далёким берегам', text: 'Постройте порт на берегу моря (вкладка «Хозяйство») и верфь за ним (вкладка «Война»), а потом спустите на воду любой боевой корабль. Войско за море возят транспорты из порта.', reward: '200 дерева, 100 золота', give: { wood: 200, gold: 100 }, ok: (g) => count(g, (u) => !!u.def.naval && u.def.atk > 0) > 0, off: (g) => !g.w.vast },
  { title: 'Корона', text: 'Разрушьте замки всех соперников. Против стен лучше всего катапульты из эпохи «Королевство».', reward: 'победа', give: {}, ok: () => false },
];

const known = (titles: string[]) => titles.map((t) => QUESTS.find((q) => q.title === t)!);
/** Задания мирной игры: торговля вместо казарм. */
const PEACE_QUESTS: Quest[] = [
  ...known(['Первые работы', 'Больше рук', 'Крыша над головой', 'Ближе к лесу']),
  { title: 'Место для торга', text: 'Постройте мельницу, а за ней рынок (вкладка «Хозяйство»). Рынок снаряжает караваны в вольные города.', reward: '100 дерева, 60 золота', give: { wood: 100, gold: 60 }, ok: (g) => has(g, 'market') || has(g, 'port') },
  { title: 'Первый караван', text: 'Выберите рынок и снарядите караван. На островах торгуют иначе: постройте порт и торговый корабль.', reward: '100 еды', give: { food: 100 }, ok: (g) => count(g, (u) => u.type === 'cart' || u.type === 'tradeship') > 0 },
  { title: 'Дорога в город', text: 'Выберите караван и нажмите правой кнопкой на вольный город. Или нажмите на город в списке слева, выберите товар и пошлите караван.', touch: 'Коснитесь города в списке слева, выберите товар и нажмите «Послать караван».', reward: '80 золота', give: { gold: 80 }, ok: (g) => g.w.peace!.towns.some((t) => t.trips > 0) },
  ...known(['Недра земли', 'Огонь в ночи']),
  { title: 'Рукопожатие', text: `Каждая сделка улучшает отношения. Когда они дойдут до 35, подпишите с городом договор о торговле: цены станут лучше, а его купцы поедут к вам.`, reward: '100 дерева, 100 камня', give: { wood: 100, stone: 100 }, ok: (g) => g.w.peace!.towns.some((t) => t.pact) },
  { title: 'Добрый сосед', text: 'Города иногда просят о помощи: просьба видна в списке слева. Привезите, что нужно, и отношения сильно вырастут.', reward: '150 еды', give: { food: 150 }, ok: (g) => g.w.peace!.helped > 0 },
  { title: 'Из деревни в город', text: 'Изучите эпоху «Город» в замке. Откроются академия, таверна и новые уровни зданий.', reward: '150 дерева, 100 золота', give: { wood: 150, gold: 100 }, ok: (g) => g.w.players[0].age >= 2 },
  { title: 'Стража у ворот', text: 'Скоро придут разбойники. Постройте казарму и обучите трёх копейщиков (вкладка «Война») или поставьте сторожевую башню. Можно и откупиться: кнопка появится в замке, когда заметят набег.', reward: '150 еды, 100 золота', give: { food: 150, gold: 100 }, ok: (g) => count(g, (u) => u.owner === 0 && g.w.fights(u)) > 2 || g.w.buildings.some((b) => b.owner === 0 && b.done && !!b.def.atk && b.type !== 'castle') || g.w.trials!.beaten > 0, off: (g) => !g.w.trials },
  { title: 'Своими руками', text: 'Постройте мастерскую на вкладке «Мастерские», например пряничную или столярную. Караваны сами повезут изделия туда, где их любят, а часть купят жители.', reward: '100 дерева, 100 еды', give: { wood: 100, food: 100 }, ok: (g) => g.w.buildings.some((b) => b.owner === 0 && b.done && !!g.w.peace!.recipe(b)) },
  ...known(['Людям на радость', 'Свет науки', 'Крепче прежнего']),
  { title: 'Большая ярмарка', text: 'Постройте ярмарочную площадь (вкладка «Мастерские») и устройте ярмарку. Для неё нужно по 10 изделий трёх видов.', reward: '200 еды, 100 золота', give: { food: 200, gold: 100 }, ok: (g) => g.w.peace!.feast.next > 0 },
  { title: 'За тридевять земель', text: 'Постройте посольский двор и отправьте путешественников за диковиной. Каждая диковина навсегда помогает городу.', reward: '200 камня', give: { stone: 200 }, ok: (g) => g.w.peace!.curios > 0 },
  { title: 'Верный союзник', text: 'Доведите отношения с одним городом до 80 и заключите союз. Выше 70 их поднимают только просьбы и подарки.', reward: '200 золота', give: { gold: 200 }, ok: (g) => g.w.peace!.allies > 0 },
  { title: 'Золотой век', text: 'Найдите все вольные города, заключите союз с каждым и изучите эпоху «Королевство».', reward: 'победа без единого боя', give: {}, ok: () => false },
];

export class Game {
  readonly w: World; readonly view: View; readonly hud: Hud; sel = new Set<number>(); mode: Mode = null; looted = false; paused = false; speed = 1; private hover: Entity | null = null; private mx = innerWidth / 2; private my = innerHeight / 2; private inside = false; private panning = false; private keys = new Set<string>(); private acc = 0; private last = 0; private raf = 0; private groups = new Map<string, number[]>(); private quest = +(store.get('cs-quest-off') ?? 0) ? -1 : 0; private talk: Talk | null = null; private drag: { x: number; y: number; on: boolean } | null = null; private boxEl: HTMLElement; private lastAlert: { x: number; z: number } | null = null; private line: { cx: number; cz: number } | null = null; private ab = new AbortController(); private dlg: HTMLElement | null = null; private lastClick = { t: 0, id: 0 }; private touch = new Map<number, { x: number; y: number }>(); private pinch = 0; private moved = 0; private slow = 0; private combat = -99; private lastHud = 0; private groupTap = { k: '', t: 0 };
  constructor(private assets: Assets, readonly canvas: HTMLCanvasElement, readonly ui: HTMLElement, c: Choice, readonly sound: Sound, private exit: (to: Exit, save?: SaveInfo) => void, past?: Past) {
    this.quality = c.quality; this.w = past?.world ?? watch(new World(c)); this.party = past?.party ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`; this.saved = this.w.tickNo; this.view = new View(this.w, assets, canvas, c.quality); if (innerWidth < innerHeight) this.view.zoom(1.5); /* на вертикальном экране отодвигаем камеру */ this.hud = new Hud(this, ui, this.view.icons()); this.boxEl = el('div', 'box'); this.boxEl.style.display = 'none'; ui.append(this.boxEl); this.bind(); if (past) { this.looted = past.desk.looted; this.quest = this.quest < 0 ? -1 : past.desk.quest; } if (this.w.mission) { this.quest = -1; this.talk = new Talk(ui, (x, z) => this.view.focus(x, z)); } else this.showQuest(); if (past) this.unpack(past.desk); this.sound.play('horn'); this.hud.toast(this.w.mission?.def.title ?? this.w.map.info.name, 'big', 3500);
  }
  // ---------- сохранения ----------
  readonly party: string; private saved = 0; private since = 0; private warned = false; private leaving = false;
  /** Вернуть на экран то, что было при сохранении. */
  private unpack(d: Desk) { this.giftAt = d.gift ?? this.giftAt; for (const k of d.met) this.met.add(k); [this.wornTold = false, this.dusk = false] = d.told; for (const [k, l] of d.groups) this.groups.set(k, l); for (const l of d.talk as Line[]) this.talk?.add(l); this.speed = d.speed; this.hud.setSpeed(this.speed); this.view.look(...d.cam, true); }
  private desk(): Desk { return { quest: this.quest, looted: this.looted, met: [...this.met], told: [this.wornTold, this.dusk], cam: this.view.eye, groups: [...this.groups], talk: this.talk?.rest ?? [], speed: this.speed, gift: this.giftAt }; }
  /** Записать партию. Сама она пишется раз в две минуты, при выходе и когда вкладку прячут; своё сохранение игрока при этом не трогается. */
  async save(hand: boolean): Promise<boolean> {
    const w = this.w; if (w.over) return false; if (!hand && (w.tickNo === this.saved || w.time < 20)) return true; this.saved = w.tickNo; this.since = 0;
    try { const at = Date.now(), mode = w.trials ? 'tough' : w.peace ? 'calm' : 'war'; await saveGame({ id: saveId(this.party, hand), party: this.party, hand, at, time: w.time, map: w.map.info.id, mission: w.mission?.def.id, mode, hero: w.champ(0)?.id }, { world: snapshot(w), desk: this.desk() }); return true; } catch (e) { console.warn(e); this.saved = 0; if (!hand && !this.warned) { this.warned = true; this.hud.toast('Браузер не даёт сохранять партию: возможно, это приватное окно или кончилось место', 'bad', 8000); } return false; }
  }
  /** Уйти из партии, сначала записав её. Если запись зависла, не держим игрока. */
  private async leave(to: Exit) { if (this.leaving) return; this.leaving = true; await Promise.race([this.save(false), new Promise((r) => setTimeout(r, 3000))]); this.exit(to); }
  /** Партия закончена. Победу хранить незачем, а после поражения остаётся то, что игрок сохранил сам: к нему можно вернуться. */
  private async finish(win: boolean, d: HTMLElement) {
    try { await dropGames(win ? [saveId(this.party, false), saveId(this.party, true)] : [saveId(this.party, false)]); if (win) return; const s = (await savedGames()).find((q) => q.id === saveId(this.party, true)); if (!s || !d.isConnected) return; const b = el('button', 'btn go', 'Загрузить сохранение'); b.onclick = () => this.exit('load', s); d.querySelectorAll('.btns .go').forEach((q) => q.classList.remove('go')); d.querySelector('.btns')?.prepend(b); } catch { /* нет хранилища */ }
  }
  start() {
    this.last = performance.now(); let slow = 0, seen = 0, calm = 0, wait = 20;
    const loop = (t: number) => {
      const ms = t - this.last; this.last = t;
      try { this.frame(Math.max(0, Math.min(0.1, ms / 1000))); /* после долгой загрузки метка первого кадра бывает раньше начала отсчёта */ } catch (e) { this.onCrash(e); return; }
      // первые кадры уходят на подготовку шейдеров, скрытая вкладка тоже не в счёт
      if (++seen > 20 && ms < 2000) { slow = ms > 40 ? slow + 1 : Math.max(0, slow - 1); if (slow > 25) { slow = 0; seen = 0; calm = 0; if (this.view.ease()) wait *= 2; } /* короткая заминка не должна портить картинку до конца партии */ calm = ms < 20 ? calm + ms / 1000 : Math.max(0, calm - 0.5); if (calm > wait) { calm = 0; seen = 0; this.view.restore(); } }
      this.raf = requestAnimationFrame(loop);
    };
    this.canvas.addEventListener('webglcontextlost', () => { cancelAnimationFrame(this.raf); this.onCrash(new Error('WebGL context lost')); }, { signal: this.ab.signal });
    this.raf = requestAnimationFrame(loop);
  }
  onCrash: (e: unknown) => void = (e) => console.error(e);
  destroy() { cancelAnimationFrame(this.raf); this.ab.abort(); this.view.dispose(); this.ui.innerHTML = ''; }

  private quality: Choice['quality'];
  /** Энциклопедия поверх игры: мир под ней стоит и не рисуется. */
  private reading = false;
  openGuide(id?: string) {
    if (this.reading) return; const was = this.paused; this.reading = true; this.paused = true; this.keys.clear(); this.sound.play('click'); this.ui.classList.add('reading');
    showCodex(this.ui, () => { this.reading = false; this.paused = was; this.ui.classList.remove('reading'); }, () => this.sound.play('click'), { assets: Promise.resolve(this.assets), quality: this.quality, land: landOf(this.w.map.info), open: id, out: 'К игре' });
  }
  frame(dt: number) {
    if (YANDEX) { if (halted()) return; playing(!this.paused && !this.reading && !this.dlg && !this.w.over && !this.choosing()); }
    if (this.reading) return;
    if (!this.paused && !this.choosing()) { this.acc += dt * this.speed; let k = 0; while (this.acc >= DT && k++ < 8) { this.w.tick(); this.acc -= DT; } if (this.acc > DT * 2) this.acc = 0; } for (const e of this.w.events) this.event(e); this.w.events.length = 0; for (const id of this.sel) if (!this.w.get(id)) this.sel.delete(id); this.scroll(dt); this.updateHover(); if (this.mode?.t === 'blow' && this.view.blow) { if (this.mode.u.dead) this.setMode(null); else { const p = this.hover && this.hover.kind !== 'node' && this.w.hostile(0, this.hover.owner) ? this.hover : this.view.ground(this.mx, this.my); Object.assign(this.view.blow, { on: this.inside && !!p, x: p?.x, z: p?.z }); } } if (this.mode?.t === 'place') this.updateGhost(); else if (this.mode?.t === 'road') this.updateRoad(); else if (this.mode?.t === 'clear') this.updateClear(); this.checkQuest(); this.watchDusk(); this.watchWorn(); if (!this.paused && (this.since += dt) > 120) void this.save(false);
    this.view.render(this.paused ? 0.0001 : dt, this.paused ? 1 : Math.min(1, this.acc / DT), this.sel, this.hover); this.lastHud += dt; if (this.lastHud > 0.05) { this.hud.update(this.lastHud); if (YANDEX) this.watchGift(); if (this.w.mission) this.hud.setGoals(this.w.mission, this.touchUi); if (!this.paused) this.talk?.tick(this.lastHud); this.lastHud = 0; } if (this.w.mission?.choice && !this.dlg) this.fork(); else if (this.w.offer && !this.dlg) this.scrolls(); else if (this.w.cards && !this.dlg) this.cards(); else if (this.w.places?.talk && !this.dlg) this.errand(); this.sound.battle(this.w.time - this.combat < 9);
    this.slow = dt > 0.045 ? this.slow + dt : Math.max(0, this.slow - dt * 2); if (this.slow > 12) { this.slow = -1e9; this.hud.toast('Если игра идёт рывками, выберите графику попроще в главном меню', '', 7000); }
  }
  /** Мир ждёт, пока игрок решает. */
  private choosing() { return !!this.w.mission?.choice || !!this.w.offer || !!this.w.cards || !!this.w.places?.talk; }
  selected(): Entity[] { const a: Entity[] = []; for (const id of this.sel) { const e = this.w.get(id); if (e) a.push(e); } return a; }
  private mine() { return this.selected().filter((e): e is Unit => e.kind === 'unit' && e.owner === 0); }
  select(ids: number[], add = false) { if (!add) this.sel.clear(); for (const i of ids) this.sel.add(i); this.setMode(null); if (ids.length) this.sound.play('click'); }
  private setMode(m: Mode) { this.mode = m; this.line = null; this.lay = null; if (m?.t !== 'road') this.view.setRoad(null); this.view.felling = null; if (m?.t !== 'place') this.view.setGhost(null); this.canvas.style.cursor = m && m.t !== 'place' ? 'crosshair' : ''; this.view.aiming = m?.t === 'flare'; this.view.blow = m?.t === 'blow' ? { u: m.u, x: 0, z: 0, on: false } : null; }
  deny(why: string | null) { this.sound.play('error'); if (why) this.hud.toast(why, 'bad', 2000); }

  // ---------- события мира ----------
  private event(e: GameEvent) {
    this.view.handle(e); const at = (x: number, z: number): [number, number] => { const d = Math.hypot(x - this.view.tx, z - this.view.tz); return [this.w.isVisible(x, z) ? Math.max(0, 1 - d / (this.view.dist * 1.5)) : 0, (x - this.view.tx) / 22]; }; const s = (k: Sfx, x: number, z: number, m = 1) => { const [v, p] = at(x, z); this.sound.play(k, v * m, p); };
    switch (e.t) {
      case 'work': s(e.act === 'chop' ? 'chop' : e.act === 'mine' ? 'mine' : e.act === 'build' ? 'build' : 'farm', e.x, e.z, 0.7); break; case 'shoot': s(e.type === 'arrow' || e.type === 'stone' || e.type === 'spear' || e.type === 'bolt' ? 'arrow' : e.type === 'ball' ? 'impact' : 'boulder', e.x, e.z); if (e.type !== 'spear' && at(e.x, e.z)[0] > 0.2) this.combat = this.w.time; break; case 'hit': s(e.metal ? 'clash' : 'thud', e.x, e.z); if (at(e.x, e.z)[0] > 0.2) this.combat = this.w.time; break; case 'impact': s('impact', e.x, e.z); break; case 'death': s('death', e.u.x, e.u.z); if (e.u.owner === 0 && e.u.def.hero && !this.w.over) this.hud.toast(e.u.type === 'anton' && this.w.champ(0, 'anton')?.skills.includes('lives') ? 'Антон пал, но у него ещё есть жизни: через 20 секунд он вернётся в замок' : `${e.u.def.name}: герой пал. Его можно вернуть в замке`, 'bad', 6000); break;
      case 'spotted': if (isSite(e.n.type)) { this.sound.play('horn', 0.6); this.hud.toast(`Найдено место: ${NODES[e.n.type].name}. Здесь ждёт ${SITE_INFO[e.n.type].goal.toLowerCase()}`, '', 6000); this.hud.ping(e.n.x, e.n.z); } else if (isPlace(e.n.type) && !this.met.has(e.n.type)) { this.met.add(e.n.type); this.sound.play('horn', 0.4); this.hud.toast(PLACE_INFO[e.n.type].seen, '', 6000); this.hud.ping(e.n.x, e.n.z); } break; case 'find': if (e.owner === 0) { this.sound.play('win', 0.5); this.hud.found(e.id); } break;
      case 'armed': if (e.b.owner === 0) { this.sound.play('built'); if (e.b.type !== 'wall' || !this.w.buildings.some((q) => q.owner === 0 && q.up?.arm === e.id)) this.hud.toast(`${e.b.def.name}: ${ARMS[e.id].name.toLowerCase()}, готово`); } break;
      case 'pour': s('pour', e.b.x, e.b.z); if (at(e.b.x, e.b.z)[0] > 0.2) this.combat = this.w.time; break;
      case 'lore': if (e.b.owner === 0) { this.sound.play('built'); this.hud.toast(`${e.b.def.name}: ${LORE[e.b.lore!].action.toLowerCase()}, готово`); } break; case 'skill': s(e.u.type === 'ratibor' || e.u.type === 'yaroslava' ? 'impact' : e.u.type === 'lada' || e.u.type === 'vlada' || e.u.type === 'anton' ? 'tech' : e.u.type === 'andrey' ? 'growl' : 'arrow', e.u.x, e.u.z); break;
      case 'levelup': if (e.owner === 0) { this.sound.play('win', 0.5); const c = CHAMPS[e.id], n = pointsOf(this.w.champ(0, e.id)!); this.hud.toast(`${c.name}: уровень ${e.lvl}! ${n ? `Есть очки навыков: ${n}. ${has(this, 'school') ? 'Учите их в школе' : 'Постройте школу, чтобы их потратить'}` : ''}`, '', 6000); } break;
      case 'learned': if (e.owner === 0) { this.sound.play('tech'); this.hud.toast(`${CHAMPS[skillInfo(e.id).champ].name}, новый навык: ${skillInfo(e.id).skill.name}`, '', 5000); } break;
      case 'month': if (e.u.owner === 0) { this.sound.play('tech'); const t = { anton: 'Антон объявил сегодня субботой: до полуночи всё работает быстрее', vlada: 'Влада раздаёт хлеб и монеты: настроение растёт' }[e.u.type as string]; if (t) this.hud.toast(t, '', 5000); } break;
      case 'blow': s(e.k === 'cast' ? (e.u.type === 'anton' ? 'boulder' : 'arrow') : e.k === 'land' ? 'impact' : e.k === 'smash' ? 'clash' : 'thud', e.x, e.z); if (this.w.isVisible(e.x, e.z)) this.combat = this.w.time; break;
      case 'saved': if (e.u.owner === 0) s('tech', e.u.x, e.u.z, 0.6); break; case 'tuned': if (e.b.owner === 0) { this.sound.play('built'); const n = this.w.chargesOf(0, 'andrey'); this.hud.toast(`${e.b.def.name}: настроено на месяц. ${n ? `Можно ещё: ${n}` : 'Больше в этом месяце нельзя'}`, '', 4000); } break;
      case 'collapse': s('collapse', e.b.x, e.b.z); if (e.b.owner === 0 && !this.w.over) this.hud.toast(`Потеряно: ${e.b.def.name}`, 'bad'); break; case 'built': if (e.b.owner === 0) { this.sound.play('built'); if (e.b.type !== 'wall') this.hud.toast(`Построено: ${e.b.def.name}`); } break; case 'upgraded': if (e.b.owner === 0) { this.sound.play('built'); if (e.b.type !== 'wall') this.hud.toast(`${e.b.def.name}: уровень ${ROMAN[e.b.lvl]}${this.w.pathsOf(e.b).length ? e.b.lvl > 3 ? '. Выберите, в чём стать мастером' : '. Выберите путь развития' : ''}`); } break; case 'path': if (e.b.owner === 0) this.hud.toast(`${e.b.def.name}: ${e.b.mastery.includes(e.id) ? 'мастерство, ' : ''}${pathOf(e.id).name}`); break; case 'opened': if (e.owner === 0) this.hud.toast(`Теперь можно строить: ${e.ids.map((k) => BUILDINGS[k].name).join(', ')}`, '', 5000); break; case 'trained': if (e.u.owner === 0) this.sound.play('trained', 0.7); break;
      case 'tech': if (e.owner === 0) { this.sound.play('tech'); const age = AGES.includes(e.id); if (age) this.sound.play('horn'); this.hud.toast(age ? TECHS[e.id].name : `Изучено: ${TECHS[e.id].name}`, age ? 'big' : '', age ? 4500 : 3200); } break;
      case 'attacked': this.sound.play('alarm'); this.hud.toast('На нас напали! Пробел покажет место', 'bad', 4500); this.lastAlert = { x: e.x, z: e.z }; this.hud.ping(e.x, e.z); break; case 'loot': if (e.owner === 0) { this.looted = true; this.sound.play('coin'); this.hud.toast(e.text); } break; case 'deposit': if (e.owner === 0) { this.hud.float(e.x, this.view.terrain.h(e.x, e.z) + 1.4, e.z, `+${e.n}`, { wood: '#d9a066', food: '#ff9d8a', stone: '#d5dbe4', gold: '#ffd75e' }[e.res]); } break;
      case 'beasts': { const id = e.u.type; if (!isBeast(id)) break; this.sound.play('growl', 0.8); this.hud.toast(this.w.quiet ? `Рядом ${BEASTS[id].many}! Здесь они никого не трогают, а укротитель может их приручить` : `Рядом ${BEASTS[id].many}! ${id === 'buffalo' ? 'Не подходите вплотную' : 'Нападают, если подойти близко'}. Диких зверей можно приручить`, '', 7000); this.hud.ping(e.u.x, e.u.z); break; }
      case 'herd': { const id = e.u.type; if (!isGame(id)) break; this.hud.toast(`Рядом пасутся ${HERDS[id].many}. Отправьте к ним крестьян, и будет мясо`, '', 6000); this.hud.ping(e.u.x, e.u.z); break; }
      case 'growl': s('growl', e.u.x, e.u.z); break; case 'tamed': if (e.owner === 0) { this.sound.play('tech'); const g = BEASTS[e.u.type as keyof typeof BEASTS].gift; this.hud.toast(`${e.u.def.name} теперь с вами. ${g.name}: ${g.text}`, '', 7000); } break;
      case 'scent': this.sound.play('coin', 0.5); this.hud.toast(`${this.w.knows(0, 'nose') ? 'Торт учуял' : 'Лиса учуяла'} ${e.what === 'chest' ? 'сундук' : 'лагерь разбойников'}`, '', 3500); this.hud.ping(e.x, e.z); break; case 'rush': s('thud', e.x, e.z); break;
      case 'penned': if (e.b.owner === 0) { const k = BEASTS[e.id].keep; this.sound.play('built', 0.6); this.hud.toast(`${UNITS[e.id].name} ${k.how}: +${k.n} ${k.res === 'gold' ? 'золота' : 'еды'} раз в ${YARD.every} секунд`, '', 4500); } break; case 'cleared': if (e.owner === 0) { this.sound.play('built', 0.6); this.hud.toast('Место расчищено, можно строить', '', 3500); } break; case 'note': if (e.owner === 0) this.deny(e.text); break;
      case 'flare': s('arrow', e.b.x, e.b.z); break; case 'day': if (e.date.weekday === SATURDAY && this.w.holiday(0) > 1) this.hud.toast('Суббота! С Антоном всё работает быстрее', '', 4000); if (e.month) this.hud.toast(`Наступил ${MONTHS[e.date.month].toLowerCase()}`, '', 3500); break;
      case 'trial': this.sound.play(({ omen: 'click', bad: 'alarm', good: 'coin', raid: 'horn', won: 'win' } as const)[e.k], 0.5); this.hud.toast(e.text, e.k === 'bad' || e.k === 'raid' ? 'bad' : '', e.k === 'raid' ? 8000 : 6000); if (e.x !== undefined && e.z !== undefined) { this.hud.ping(e.x, e.z); this.lastAlert = { x: e.x, z: e.z }; } break;
      case 'place': {
        const S = { drink: 'tech', enter: 'thud', reveal: 'alarm', fight: 'alarm', out: 'order', loot: 'win', fallen: 'lose', quest: 'horn', done: 'win', fail: 'error', note: 'click' } as const; this.sound.play(S[e.k], 0.5); if (e.text) this.hud.toast(e.text, e.k === 'reveal' || e.k === 'fight' || e.k === 'fallen' || e.k === 'fail' ? 'bad' : '', e.k === 'note' ? 4000 : 6500);
        /* отряд скрылся в пещере: выделяем её саму, а когда выйдет, снова его */ if (e.q && e.us) { if (e.k === 'enter') { for (const u of e.us) if (this.sel.delete(u.id) && !this.sel.size) this.sel.add(e.q.id); } else if (this.sel.has(e.q.id) && e.us.length) { this.sel.clear(); for (const u of e.us) this.sel.add(u.id); } }
        if (e.k !== 'enter' && e.k !== 'note' && e.k !== 'drink') { this.hud.ping(e.x, e.z); this.lastAlert = { x: e.x, z: e.z }; } break;
      }
      case 'craft': this.sound.play(e.k === 'feast' ? 'horn' : e.k === 'full' ? 'click' : 'coin', 0.5); this.hud.toast(e.text, '', e.k === 'back' ? 8000 : 5000); if (e.b) { this.hud.ping(e.b.x, e.b.z); if (e.k !== 'full') this.lastAlert = { x: e.b.x, z: e.b.z }; } break;
      case 'town': { const t = this.w.peace!.towns[e.id], big = e.k === 'union'; this.sound.play(e.k === 'thanks' ? 'coin' : e.k === 'union' || e.k === 'pact' ? 'win' : e.k === 'late' || e.k === 'dry' || e.k === 'done' ? 'click' : 'horn', 0.5); this.hud.toast(e.text, e.k === 'late' ? 'bad' : '', big || e.k === 'met' || e.k === 'ask' ? 7000 : 5000); if (e.k !== 'dry') { this.hud.ping(t.x, t.z); this.lastAlert = { x: t.x, z: t.z }; } break; }
      case 'talk': this.talk?.add(e.line); if (e.line.at) this.hud.ping(e.line.at.x, e.line.at.z); break; case 'goal': this.sound.play(e.ok ? 'coin' : 'error'); if (!e.ok) this.hud.toast(`Не удалось: ${e.text}`, 'bad'); break;
      case 'drowned': if (e.ship.owner === 0) this.hud.toast(`Транспорт потоплен. С ним погибли: ${e.n}`, 'bad', 5000); break; case 'blaze': s('collapse', e.x, e.z); break; case 'boarded': if (e.u.owner === 0) s('thud', e.ship.x, e.ship.z, 0.5); break;
      case 'defeat': if (e.owner !== 0) { this.sound.play('horn'); this.hud.toast(`${['', 'Красные', 'Жёлтые', 'Зелёные'][e.owner]} повержены`, 'big', 4500); } break; case 'end': setTimeout(() => this.end(e.win), 2600); this.sound.play(e.win ? 'win' : 'lose'); break;
    }
  }
  private get quests() { return this.w.peace ? PEACE_QUESTS : QUESTS; }
  private showQuest() { const q = this.quests[this.quest]; this.hud.setQuest(q && this.touchUi && q.touch ? { ...q, text: q.touch } : q ?? null, () => { this.quest = -1; store.set('cs-quest-off', '1'); this.showQuest(); }); }
  private checkQuest() { const q = this.quests[this.quest]; if (!q || this.w.tickNo % 10) return; if (q.off?.(this)) { this.quest++; this.showQuest(); return; } if (!q.ok(this)) return; const r = this.w.players[0].res; for (const k in q.give) r[k as Res] += q.give[k as Res]!; this.sound.play('coin'); this.hud.toast(`Задание выполнено. Награда: ${q.reward}`); this.quest++; this.showQuest(); }

  // ---------- приказы ----------
  command(x: number, z: number, e: Entity | null, queue: boolean) {
    const w = this.w; let us = this.mine(); const town = e?.kind === 'building' ? w.peace?.town(e) : undefined, vans = town ? us.filter((u) => u.type === 'cart' || u.type === 'tradeship') : []; if (town && vans.length) { let why: string | null = null, n = 0; for (const u of vans) { const no = w.peace!.send(town, u); if (no) why = no; else n++; } if (!n) { this.deny(why); return; } this.sound.play('order'); this.view.marker(town.x, town.z, 0xffcc44); this.hud.toast(`${n > 1 ? 'Караваны ходят' : `${CARAVAN.name} ходит`} в ${town.folk.name}`, '', 2500); return; }
    if (e?.kind === 'unit' && e.owner === 0 && e.def.seats && us.some((u) => !u.def.naval)) { this.board(us.filter((u) => !u.def.naval), e); return; }
    const boats = us.filter((u) => u.def.naval), sea = e?.kind === 'node' && NODES[e.type].sea; if (boats.length) {
      const home = e?.kind === 'building' && e.owner === 0 && isShore(e.type) && e.done, foe = e && e.kind !== 'node' && w.hostile(0, e.owner) ? e : null, dry = w.land[w.cell(x, z)] > 0; const rest: Unit[] = [];
      for (const u of boats) if (sea) w.give(u, { t: 'gather', id: e.id }, queue); else if (foe && u.def.atk) w.give(u, { t: 'attack', id: foe.id }, queue); else if (home && u.carry > 0) w.give(u, { t: 'return' }, queue); else if (dry && !home && u.cargo.length && w.unload(u, x, z, !!foe, queue)) continue; else rest.push(u); if (rest.length) w.orderMove(rest, x, z, false, queue);
      if (foe && boats.some((u) => u.def.atk)) { if (boats.length === us.length) { this.sound.play('attack'); this.view.marker(foe.x, foe.z, 0xff4433); return; } }
      us = us.filter((u) => !u.def.naval); if (!us.length) { this.sound.play('order'); this.view.marker(sea ? e.x : x, sea ? e.z : z, sea ? 0xffcc44 : 0x66ff88); return; }
    }
    if (us.length) {
      if (e?.kind === 'node' && isPlace(e.type) && w.places) {
        const go = visitors(w.places, us, e.type, e); if (typeof go === 'string') { this.deny(go); return; } if (w.overseas(go, e.x, e.z)) { this.sail(go, e.x, e.z + e.size / 2 + 0.6, false, { t: 'visit', id: e.id }); return; }
        go.forEach((u) => w.give(u, { t: 'visit', id: e.id }, queue)); this.sound.play('order'); this.view.marker(e.x, e.z, 0xffcc44); return;
      }
      if (sea) { this.deny(e.type === 'fish' ? 'Рыбу ловят лодки. Постройте порт' : 'К купцу ходят торговые корабли. Постройте порт'); return; }
      if (w.overseas(us, e?.x ?? x, e?.z ?? z)) { const foe = !!e && e.kind !== 'node' && w.hostile(0, e.owner), site = e?.kind === 'node' && isSite(e.type); this.sail(us, e?.x ?? x, e ? e.z + (e.kind === 'unit' ? 0 : e.size / 2 + 0.6) : z, foe || (site && e.type !== 'altar'), e?.kind === 'node' && !site ? { t: 'gather', id: e.id } : e?.kind === 'building' && !foe && (!e.done || e.hp < e.maxHp) ? { t: 'build', id: e.id } : undefined); return; }
      if (e?.kind === 'node' && isSite(e.type)) { if (e.amount > 0 && e.type !== 'altar' && !w.quiet && !us.some((u) => w.fights(u))) { this.deny('Это место стерегут: нужны воины или ополчение'); return; } w.orderMove(us, e.x, e.z + e.size / 2 + 0.6, e.type !== 'altar', queue); this.sound.play('order'); this.view.marker(e.x, e.z, 0xffcc44); return; }
      if (e?.kind === 'unit' && e.owner === WILD && us.some((u) => u.type === 'tamer')) { this.tameBeast(e, us, queue); return; }
      if (e?.kind === 'building' && e.owner === 0 && e.type === 'kennel' && e.done && us.some((u) => isBeast(u.type))) { us.filter((u) => isBeast(u.type)).forEach((u) => w.give(u, { t: 'pen', id: e.id }, queue)); this.sound.play('order'); this.view.marker(e.x, e.z, 0xffcc44); return; }
      if (e?.kind === 'unit' && e.owner === HERD) { this.huntDown(us, e, queue); return; }
      const army = us.filter((u) => u.type !== 'worker'), work = us.filter((u) => u.type === 'worker'); if (e && e.kind !== 'node' && w.hostile(0, e.owner)) { us.filter((u) => u.type !== 'cart').forEach((u) => { const job = u.order; w.give(u, { t: 'attack', id: e.id }, queue); /* крестьянин добьёт врага и вернётся к делу */ if (!queue && !u.armed && u.type === 'worker' && (job?.t === 'gather' || job?.t === 'build' || job?.t === 'clear')) w.give(u, job, true); }); this.sound.play('attack'); this.view.marker(e.x, e.z, 0xff4433); return; }
      if (e?.kind === 'node' && work.length && isMarked(e, 0)) { clearWith(w, 0, work, [e], queue); if (army.length) w.orderMove(army, x, z, false, queue); this.sound.play('order'); this.view.marker(e.x, e.z, 0xff8833); return; }
      if (e?.kind === 'node' && work.length) { this.spread(work, e, queue); if (army.length) w.orderMove(army, x, z, false, queue); this.sound.play('order'); this.view.marker(e.x, e.z, 0xffcc44); return; }
      if (e?.kind === 'building' && work.length) { if (!e.done || (w.worn(e) && !e.def.plot)) { if (e.done && !queue) w.mendWith(work, e); else work.forEach((u) => w.give(u, { t: 'build', id: e.id }, queue)); this.sound.play('order'); this.view.marker(e.x, e.z, 0xffcc44); return; } if (e.def.plot) { this.farmers(work, e, queue); this.sound.play('order'); this.view.marker(e.x, e.z, 0xffcc44); return; } const full = work.filter((u) => !u.armed && u.carry > 0 && u.carryRes && e.def.drop?.includes(u.carryRes)); if (full.length) { full.forEach((u) => w.give(u, { t: 'return' }, queue)); this.sound.play('order'); return; } }
      w.orderMove(us, x, z, false, queue); this.sound.play('order'); this.view.marker(x, z, 0x66ff88); return;
    }
    const bs = this.selected().filter((b): b is Building => b.kind === 'building' && b.owner === 0 && !!b.def.trains); if (bs.length) { for (const b of bs) b.rally = { x: e?.x ?? x, z: e?.z ?? z, id: e && e.id !== b.id ? e.id : 0 }; this.sound.play('order'); this.view.marker(x, z, 0xffdd66); }
  }
  /** Отряд за море: погрузить на свободные транспорты или подсказать, чего не хватает. */
  private sail(us: Unit[], x: number, z: number, attack: boolean, job?: Order): boolean {
    const w = this.w, go = us.filter((u) => u.type !== 'cart'), n = w.ferry(go, x, z, attack, undefined, job); if (n) { this.sound.play('order'); this.view.marker(x, z, attack ? 0xff5533 : 0x66ff88); this.hud.toast(n < go.length ? `Плывут ${n} из ${go.length}: на кораблях больше нет мест` : 'Отряд идёт к причалу и поплывёт на другой берег', '', 3500); return true; }
    this.deny(w.units.some((u) => u.owner === 0 && u.def.seats) ? 'Свободных транспортов нет: дождитесь их возвращения' : w.locked(0, 'transport') ? 'Туда по суше не пройти' : 'Туда только по морю. Постройте в порту транспорт'); return false;
  }
  private board(us: Unit[], ship: Unit) { const n = this.w.embark(us, ship); if (!n) { this.deny(this.w.load(ship, true) >= ship.def.seats! ? 'На корабле нет мест' : 'Корабль не может подойти к отряду'); return; } this.sound.play('order'); this.view.marker(ship.x, ship.z, 0xffcc44); if (n < us.length) this.hud.toast(`Поместились ${n} из ${us.length}`); }
  /** Высадить войско с выбранных кораблей на ближайший берег. */
  unloadHere() { const w = this.w; let n = 0; for (const s of this.mine()) if (s.cargo.length) for (let r = 2; r < 40; r += 3) { const l = w.landAt(s.x, s.z, r); if (!l) continue; const d = w.dock(w.body[w.cell(s.x, s.z)], l, s.x, s.z, 0); if (d && w.unload(s, d.lx, d.lz)) n++; break; } if (n) this.sound.play('order'); else this.deny('На борту никого нет'); }
  private spread(us: Unit[], e: Entity, queue: boolean) { const w = this.w; if (e.kind !== 'node' || e.type === 'chest') { us.forEach((u, i) => w.give(u, i || u.armed ? { t: 'move', x: e.x, z: e.z } : { t: 'gather', id: e.id }, queue)); return; } const cap = e.size > 1 ? 7 : 2, list = w.nodes.filter((q) => q.type === e.type && Math.hypot(q.x - e.x, q.z - e.z) < 9 && q.seen).sort((a, b) => Math.hypot(a.x - e.x, a.z - e.z) - Math.hypot(b.x - e.x, b.z - e.z)); us.forEach((u, i) => w.give(u, { t: 'gather', id: (list[Math.floor(i / cap)] ?? e).id }, queue)); }
  /** Крестьяне делят стадо между собой, воины бьют указанное животное, мясо всё равно носят крестьяне. */
  private huntDown(us: Unit[], e: Unit, queue: boolean) {
    const w = this.w, herd = [e, ...w.units.filter((o) => o !== e && o.owner === HERD && o.camp === e.camp).sort((a, b) => Math.hypot(a.x - e.x, a.z - e.z) - Math.hypot(b.x - e.x, b.z - e.z))]; let i = 0; for (const u of us) if (u.type === 'worker') w.give(u, { t: 'hunt', id: herd[Math.min(herd.length - 1, (i++ / 3) | 0)].id }, queue); else if (u.type !== 'cart' && u.def.atk) w.give(u, { t: 'attack', id: e.id }, queue);
    if (i && this.w.dropFor(0, 'food', e.x, e.z) === undefined) this.hud.toast('Мясо некуда нести: нужен замок или мельница'); this.sound.play('order'); this.view.marker(e.x, e.z, 0xffcc44);
  }
  private farmers(us: Unit[], f: Building, queue: boolean) { const free = this.w.buildings.filter((b) => b.owner === 0 && b.def.plot?.res === f.def.plot!.res && b.done && Math.hypot(b.x - f.x, b.z - f.z) < 14 && (b === f || !this.w.usersOf(b.id))).sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z)); us.forEach((u, i) => this.w.give(u, { t: 'gather', id: (free[i] ?? f).id }, queue)); }
  startPlace(id: BuildingId) { const shut = this.w.whyNotBuild(0, id); if (shut) return this.deny(shut); if (!this.w.canAfford(0, this.w.buildCost(0, id))) return this.deny('Не хватает ресурсов'); this.setMode({ t: 'place', id }); this.sound.play('click'); if (isShore(id)) this.hud.toast(`${id === 'port' ? 'Порт' : 'Верфь'} ставят на берегу${id === 'port' ? '' : ' моря'}: одной стороной на суше, другой в воде`, '', 5000); else if (this.touchUi) this.hud.toast('Коснитесь места для стройки'); }
  startAttack() { this.setMode({ t: 'amove' }); } doAttackMove(x: number, z: number, queue = false) { const all = this.mine(), us = all.filter((u) => u.def.naval), men = all.filter((u) => !u.def.naval); if (men.length && this.w.overseas(men, x, z)) { if (!this.sail(men, x, z, true) && !us.length) { if (!queue) this.setMode(null); return; } } else us.push(...men); if (us.length) this.w.orderMove(us, x, z, true, queue); this.sound.play('attack'); this.view.marker(x, z, 0xff5533); if (!queue) this.setMode(null); }
  startTame() { this.setMode({ t: 'tame' }); if (this.touchUi) this.hud.toast('Коснитесь дикого зверя'); }
  private flarers() { return this.selected().filter((b): b is Building => b.kind === 'building' && b.owner === 0 && !this.w.whyNotFlare(b)); }
  /** Огненная стрела: выбрать место, потом стреляет ближайшее из готовых зданий. */
  startFlare() { if (!this.flarers().length) { const b = this.selected().filter((e): e is Building => e.kind === 'building').sort((p, q) => p.flare - q.flare)[0]; if (b) this.deny(this.w.whyNotFlare(b)); return; } this.setMode({ t: 'flare' }); if (this.touchUi) this.hud.toast('Коснитесь места, которое нужно осветить'); }
  private doFlare(x: number, z: number, more = false) { const b = this.flarers().sort((p, q) => Math.hypot(p.x - x, p.z - z) - Math.hypot(q.x - x, q.z - z))[0]; if (!b) { this.setMode(null); return; } const why = this.w.flareTo(b, x, z); if (why) this.deny(why); else { this.view.marker(x, z, 0xffaa44); if (!more || !this.flarers().length) this.setMode(null); } }
  /** Позвать крестьян к повреждённым зданиям. */
  mend(bs: Building[]) { const n = this.w.mend(0, bs); if (n) { this.sound.play('build'); this.wornTold = true; } else this.deny(this.w.whyNotMend(0, bs)); }
  mendAll() { if (this.w.mendAll(this.mine())) { this.sound.play('build'); this.wornTold = true; } else this.deny('Всё цело'); }
  private wornTold = false;
  /** О починке подсказываем один раз, когда удары стихли. */
  private watchWorn() { if (this.wornTold) return; const w = this.w; if (!w.buildings.some((b) => b.owner === 0 && w.worn(b) && b.hurtAt > 0 && w.time - b.hurtAt > 4 && w.time - b.hurtAt < 30)) return; this.wornTold = true; this.hud.toast('Здание повреждено. Выберите его и нажмите «Починить»: крестьяне сделают это бесплатно', '', 8000); }
  private dusk = false;
  /** О первой ночи предупреждаем заранее. */
  private watchDusk() { if (this.dusk || !this.w.clock.nights || this.w.dark < 0.08) return; this.dusk = true; this.sound.play('horn', 0.4); this.hud.toast(this.w.locked(0, 'bonfire') ? 'Смеркается. Ночью видно хуже' : 'Смеркается. Ночью видно хуже: разведите костёр (вкладка «Город»)', '', 7000); }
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
  stopUnits() { this.mine().forEach((u) => { this.w.give(u, null); /* остановленный крестьянин не уходит чинить сам */ if (u.type === 'worker' && !u.armed) u.hold = true; }); this.sound.play('click'); } holdUnits() { this.mine().forEach((u) => { this.w.give(u, null); u.hold = true; }); this.sound.play('click'); }
  trainUnit(bs: Building[], id: UnitId) { const b = [...bs].filter((q) => q.done).sort((a, c) => a.queue.length - c.queue.length)[0]; if (!b) return; const n = this.keys.has('ShiftLeft') ? 5 : 1; let ok = 0; for (let i = 0; i < n; i++) if (this.w.train(b, id)) ok++; if (ok) { this.sound.play('click'); const p = this.w.players[0]; if (p.pop >= p.popCap) this.hud.toast('Предел населения: стройте дома', 'bad'); } else this.deny(this.w.whyNotTrain(b, id)); }
  /** Улучшить всё выбранное, на что хватает ресурсов. */
  choosePath(bs: Building[], id: PathId) { let n = 0; for (const b of bs) if (this.w.choose(b, id)) n++; if (n) this.sound.play('tech'); }
  upgrade(bs: Building[]) { let n = 0; for (const b of bs) if (this.w.upgrade(b)) n++; if (!n) { this.deny(bs[0] && this.w.whyNotUpgrade(bs[0])); return; } this.sound.play('build'); if (n < bs.length) this.hud.toast(`Улучшаются ${n} из ${bs.length}: на остальные не хватает ресурсов`); }
  /** Поставить особое улучшение из найденного знания. */
  arm(bs: Building[], id: ArmId) { let n = 0; for (const b of bs) if (this.w.fit(b, id)) n++; if (!n) { this.deny(bs[0] && this.w.whyNotArm(bs[0], id)); return; } this.sound.play('build'); if (n < bs.length) this.hud.toast(`Вооружаются ${n} из ${bs.length}: на остальные не хватает ресурсов`); }
  addLore(bs: Building[]) { let n = 0; for (const b of bs) if (this.w.addLore(b)) n++; if (!n) { this.deny(bs[0] && this.w.whyNotLore(bs[0])); return; } this.sound.play('build'); }
  /** Умение раз в месяц. Андрею сначала показывают здание. */
  useMonth(u: Unit) { const why = this.w.whyNotMonth(u); if (why) return this.deny(why); if (u.type !== 'andrey') { const no = this.w.monthly(u); if (no) this.deny(no); return; } this.setMode(this.mode?.t === 'tune' ? null : { t: 'tune' }); this.sound.play('click'); if (this.mode) this.hud.toast(`${this.touchUi ? 'Коснитесь здания' : 'Нажмите на здание'}, которое Андрей настроит. Осталось: ${this.w.chargesOf(0, 'andrey')}`, '', 5000); }
  tune(bs: Building[]) { let n = 0, why: string | null = null; for (const b of bs) { const no = this.w.tune(b); if (no) why ??= no; else n++; } if (!n) this.deny(why); }
  private doTune(e: Entity | null) { if (e?.kind !== 'building' || e.owner !== 0) { this.deny('Укажите своё здание'); return; } this.tune([e]); if (!this.w.chargesOf(0, 'andrey')) this.setMode(null); }
  teach(b: Building, id: SkillId) { if (this.w.teach(b, id)) this.sound.play('click'); else this.deny(this.w.whyNotLesson(b, id)); }
  useSkill(u: Unit) { const why = this.w.skill(u); if (why) this.deny(why); }
  /** Боевой навык: сначала показывают место. */
  startBlow(u: Unit) { const why = this.w.blows.whyNot(u); if (why) return this.deny(why); if (this.mode?.t === 'blow') return this.setMode(null); this.setMode({ t: 'blow', u }); this.sound.play('click'); if (this.touchUi) this.hud.toast('Коснитесь места или врага'); }
  private doBlow(p: { x: number; z: number } | null, e: Entity | null) { if (this.mode?.t !== 'blow') return; const u = this.mode.u, foe = e && e.kind !== 'node' && this.w.hostile(0, e.owner) ? e : null, at = foe ?? p; if (!at) return; const why = this.w.blows.use(u, at.x, at.z); if (why) return this.deny(why); this.view.marker(at.x, at.z, 0xff5533); this.setMode(null); }
  /** Крестьяне берут оружие или возвращаются к работе. */
  militia(on: boolean) { const us = this.mine().filter((u) => u.type === 'worker'); if (on) this.w.arm(us); else this.w.disarm(us); this.sound.play(on ? 'attack' : 'order'); }
  /** Набат в замке: в ополчение идут все крестьяне, отбой возвращает их к работе. */
  alarm(on: boolean) { const n = on ? this.w.alarm(0) : this.w.units.filter((u) => u.owner === 0 && u.armed).length; if (!on) this.w.disarm(this.w.units.filter((u) => u.owner === 0)); this.sound.play(on ? 'horn' : 'order'); this.hud.toast(on ? `Набат! Крестьяне взялись за оружие: ${n}` : 'Отбой. Крестьяне возвращаются к работе'); }
  sling() { const why = this.w.sling(this.mine()); if (why) this.deny(why); }
  /** Выбрать героя; повторное нажатие переходит к следующему. */
  selectHero(id?: UnitId) { const l = this.w.units.filter((u) => u.owner === 0 && u.def.hero && (!id || u.type === id)).sort((a, b) => +isHero(a.type) - +isHero(b.type)), h = l[(l.findIndex((u) => this.sel.has(u.id)) + 1) % l.length]; if (h) { this.select([h.id]); this.view.focus(h.x, h.z); } else this.hud.toast(this.w.players[0].hero || this.w.champ(0) ? 'Герой пал. Верните его в замке' : 'Героя пока нет: найдите темницу в тумане'); }
  demolish(bs: Building[]) { for (const b of bs) this.w.demolish(b); this.sel.clear(); }
  nextIdle() { const l = this.w.units.filter((u) => u.owner === 0 && isCivil(u.def) && !u.def.seats && !u.armed && !u.order); if (!l.length) { this.hud.toast('Все крестьяне при деле'); return; } const cur = l.findIndex((u) => this.sel.has(u.id)), u = l[(cur + 1) % l.length]; this.select([u.id]); this.view.focus(u.x, u.z); }
  selectArmy() { const l = this.w.units.filter((u) => u.owner === 0 && this.w.fights(u)); if (l.length) this.select(l.map((u) => u.id)); else this.hud.toast('Войска пока нет'); }

  // ---------- стройка ----------
  // ---------- дороги ----------
  private lay: { x: number; z: number } | null = null;
  startRoad(off = false) { if (this.w.locked(0, ROAD_ID)) return this.deny('Откроется позже'); this.setMode({ t: 'road', off }); this.sound.play('click'); this.hud.toast(this.touchUi ? 'Коснитесь начала дороги, потом конца' : off ? 'Протяните мышью по дороге, которую нужно разобрать' : `Протяните дорогу мышью. ${ROAD.stone} камень за клетку`, '', 4000); }
  private node() { const p = this.view.ground(this.mx, this.my); return p && roadNode(this.w, 0, p.x, p.z, this.lay); }
  private roadLine() { const b = this.node(); return b ? roadCells(this.lay ?? b, b).slice(0, 240) : []; }
  private updateRoad() { if (this.mode?.t !== 'road') return; const { off } = this.mode, w = this.w; let left = w.players[0].res.stone; this.view.setRoad(this.roadLine().filter((c) => off || !hasRoad(w, c.z * w.n + c.x, 0)).map((c) => ({ ...c, ok: off ? hasRoad(w, c.z * w.n + c.x, 0) : canPave(w, 0, c.x, c.z) && (left -= ROAD.stone) >= 0 })), off); }
  private layRoad() { if (this.mode?.t !== 'road') return; const { off } = this.mode, l = this.roadLine(), k = off ? unpave(this.w, 0, l) : pave(this.w, 0, l), done = !off && l.every((c) => hasRoad(this.w, c.z * this.w.n + c.x, 0)); this.lay = null; if (k) this.sound.play('build'); else if (!done) this.deny(off ? 'Здесь нет вашей дороги' : this.w.players[0].res.stone < ROAD.stone ? 'Не хватает камня' : 'Дорогу ведут по свободной земле рядом со своими зданиями'); }
  // ---------- расчистка леса ----------
  startClear() { if (this.mode?.t === 'clear') return this.setMode(null); this.setMode({ t: 'clear' }); this.sound.play('click'); this.hud.toast(this.touchUi ? 'Коснитесь одного угла участка, потом другого' : 'Обведите мышью лес, который мешает', '', 4000); }
  private spot(): Spot | null { const p = this.view.ground(this.mx, this.my); return p && { x: p.x | 0, z: p.z | 0 }; }
  private updateClear() { const b = this.spot(); if (!b) { this.view.setRoad(null); this.view.felling = null; return; } const a = this.lay ?? b, r = plot(a, b), l = []; for (let z = r.z0; z <= r.z1; z++) for (let x = r.x0; x <= r.x1; x++) if (x >= 0 && z >= 0 && x < this.w.n && z < this.w.n) l.push({ x, z, ok: true }); this.view.setRoad(l, true); this.view.felling = new Set(treesIn(this.w, 0, a, b).map((q) => q.id)); }
  private doClear(queue = false) {
    const b = this.spot(), a = this.lay; this.lay = null; if (!a || !b) return; const w = this.w, l = treesIn(w, 0, a, b), us = this.mine().filter((u) => u.type === 'worker'); if (!l.length) { this.deny('Здесь нет деревьев'); return; } if (!us.length) { this.setMode(null); return; }
    const x = l.reduce((s, q) => s + q.x, 0) / l.length, z = l.reduce((s, q) => s + q.z, 0) / l.length, near = l.reduce((p, q) => (Math.hypot(q.x - x, q.z - z) < Math.hypot(p.x - x, p.z - z) ? q : p)); if (w.overseas(us, near.x, near.z)) { this.deny('Туда по суше не пройти'); return; }
    clearWith(w, 0, us, l, queue); this.sound.play('order'); this.view.marker(near.x, near.z, 0xff8833); if (!queue) this.setMode(null);
  }
  /** Оставить лес в покое. */
  stopClear() { unmark(this.w, 0); this.sound.play('click'); }
  /** Сменить форму дома или цвет стен. Всем выбранным ставится одинаковый облик. */
  restyle(bs: Building[], what: 'form' | 'wall') { const now = bs[0] && this.view.streets.house(bs[0]); if (!now) return; const next = (now[what] + 1) % (what === 'form' ? FORMS : WALLS); for (const b of bs) b.face = { ...b.face, [what]: next }; this.w.groundVersion++; this.sound.play('click'); }
  private cellAt(id: BuildingId) { const p = this.view.ground(this.mx, this.my); if (!p) return null; const s = BUILDINGS[id].size; if (isFort(id)) return fortLot(this.w, 0, p.x - s / 2, p.z - s / 2, id === 'wall' ? this.line : null); const near = snapLot(this.w, id, 0, p.x - s / 2, p.z - s / 2); if (near) return near; return { cx: Math.round(p.x - s / 2), cz: Math.round(p.z - s / 2) }; }
  private ghostCells(id: BuildingId) { const c = this.cellAt(id); if (!c) return []; if (id !== 'wall' || !this.line) return [c]; const a = this.line, out = [], dx = Math.abs(c.cx - a.cx), dz = Math.abs(c.cz - a.cz), sx = Math.sign(c.cx - a.cx) * 2, sz = Math.sign(c.cz - a.cz) * 2; const xf = dx >= dz; let x = a.cx, z = a.cz; out.push({ cx: x, cz: z }); const goX = () => { while (x !== c.cx && out.length < 60) { x += sx; out.push({ cx: x, cz: z }); } }, goZ = () => { while (z !== c.cz && out.length < 60) { z += sz; out.push({ cx: x, cz: z }); } }; if (xf) { goX(); goZ(); } else { goZ(); goX(); } return out; }
  private updateGhost() { if (this.mode?.t !== 'place') return; const id = this.mode.id; const cells = this.ghostCells(id); let n = 0; const cost = this.w.buildCost(0, id); this.view.setGhost(id, cells.map((c) => ({ ...c, ok: this.w.canPlace(id, c.cx, c.cz, 0) && this.w.canAfford(0, cost, ++n) }))); }
  private confirmPlace(shift: boolean) { if (this.mode?.t !== 'place') return; const id = this.mode.id, cells = this.ghostCells(id), us = this.mine().filter((u) => u.type === 'worker'); let first = true, done = 0; const s = BUILDINGS[id].size, mid = cells[0] && { x: cells[0].cx + s / 2, z: cells[0].cz + s / 2 }, over = !!mid && us.length > 0 && this.w.overseas(us, mid.x, mid.z); if (over && !this.w.units.some((u) => u.owner === 0 && u.def.seats && (!u.order || u.order.t === 'move'))) { this.deny('Строителям туда только по морю. Нужен свободный транспорт'); return; } for (const c of cells) { if (!this.w.canPlace(id, c.cx, c.cz, 0)) continue; const b = this.w.place(0, id, c.cx, c.cz, over ? [] : us, shift || !first); if (b) { if (over && first) this.sail(us, b.x, b.z + b.size / 2 + 0.6, false, { t: 'build', id: b.id }); done++; first = false; } } if (!done) { this.deny(this.w.canAfford(0, this.w.buildCost(0, id)) ? (id === 'port' ? 'Порту нужен берег реки или большого озера' : id === 'shipyard' ? 'Верфи нужен берег моря' : cells.some((c) => inTheWay(this.w, c.cx, c.cz, s)) ? 'Мешает лес. Выберите крестьян и нажмите «Расчистить место»' : 'Здесь строить нельзя') : 'Не хватает ресурсов'); return; } this.sound.play('build'); this.line = null; if (!shift && id !== 'wall') this.setMode(null); else if (!this.w.canAfford(0, this.w.buildCost(0, id))) this.setMode(null); }

  // ---------- ввод ----------
  private touchUi = matchMedia('(pointer: coarse)').matches;
  private updateHover() { this.hover = this.inside && !this.drag?.on && this.mode?.t !== 'place' && this.touch.size === 0 && !this.dlg ? this.view.pick(this.mx, this.my) : null; }
  private scroll(dt: number) {
    if (this.dlg) return; const v = this.view.dist * 0.95 * dt; let x = 0, z = 0; const k = this.keys; if (k.has('ArrowLeft')) x--; if (k.has('ArrowRight')) x++; if (k.has('ArrowUp')) z--; if (k.has('ArrowDown')) z++; if (this.inside && !this.touchUi && document.hasFocus() && !this.drag?.on && !this.panning) { const E = 6; if (this.mx < E) x--; if (this.mx > innerWidth - E) x++; if (this.my < E) z--; if (this.my > innerHeight - E) z++; } if (x || z) this.view.pan(x * v, z * v); if (k.has('Comma')) this.view.yaw += dt * 1.6; if (k.has('Period')) this.view.yaw -= dt * 1.6;
  }
  private bind() {
    const o = { signal: this.ab.signal }, c = this.canvas; let mid: { x: number; y: number; x0: number; y0: number; btn: number; on: boolean; shift: boolean } | null = null; const endPan = () => { mid = null; this.panning = false; c.style.cursor = this.mode && this.mode.t !== 'place' ? 'crosshair' : ''; };
    addEventListener('resize', () => this.view.resize(), o); c.addEventListener('contextmenu', (e) => e.preventDefault(), o); document.documentElement.addEventListener('pointerleave', () => (this.inside = false), o); addEventListener('blur', () => { this.keys.clear(); this.inside = false; }, o); addEventListener('pagehide', () => void this.save(false), o); document.addEventListener('visibilitychange', () => { if (document.hidden) void this.save(false); if (document.hidden && !this.paused && !this.w.over) this.togglePause(); }, o);
    addEventListener('pointermove', (e) => { this.mx = e.clientX; this.my = e.clientY; this.inside = e.pointerType === 'mouse'; }, o);
    c.addEventListener('pointerdown', (e) => {
      this.sound.unlock(); this.mx = e.clientX; this.my = e.clientY; c.setPointerCapture(e.pointerId); if (e.pointerType !== 'mouse') { this.touch.set(e.pointerId, { x: e.clientX, y: e.clientY }); this.moved = this.touch.size > 1 ? 99 : 0; this.pinch = 0; return; } // правая или средняя: потянули, значит двигаем карту; отпустили на месте, значит приказ
      if (e.button === 1 || e.button === 2) { mid = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, btn: e.button, on: false, shift: e.shiftKey }; e.preventDefault(); return; }
      if (this.mode?.t === 'road') { this.lay = this.node(); return; } if (this.mode?.t === 'clear') { this.lay = this.spot(); return; } if (this.mode?.t === 'place') { if (this.mode.id === 'wall') this.line = this.cellAt('wall'); else this.confirmPlace(e.shiftKey); return; } if (this.mode?.t === 'amove') { const p = this.view.ground(this.mx, this.my); if (p) this.doAttackMove(p.x, p.z, e.shiftKey); return; } if (this.mode?.t === 'tame') { this.doTame(this.view.pick(this.mx, this.my), e.shiftKey); return; } if (this.mode?.t === 'tune') { this.doTune(this.view.pick(this.mx, this.my)); return; } if (this.mode?.t === 'blow') { this.doBlow(this.view.ground(this.mx, this.my), this.view.pick(this.mx, this.my)); return; } if (this.mode?.t === 'flare') { const p = this.view.ground(this.mx, this.my); if (p) this.doFlare(p.x, p.z, e.shiftKey); return; } this.drag = { x: e.clientX, y: e.clientY, on: false };
    }, o);
    c.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') { const p = this.touch.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; if (this.touch.size === 1) { this.moved += Math.hypot(dx, dy); if (this.mode?.t !== 'place' && this.moved > 9) this.view.grab(dx, dy); } p.x = e.clientX; p.y = e.clientY; if (this.touch.size === 2) { const [a, b] = [...this.touch.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (this.pinch) this.view.zoom(this.pinch / d); this.pinch = d; } return; }
      if (mid) {
        if (!mid.on && Math.hypot(e.clientX - mid.x0, e.clientY - mid.y0) > 6) { mid.on = this.panning = true; c.style.cursor = 'grabbing'; }
        if (mid.on) { this.view.grab(e.clientX - mid.x, e.clientY - mid.y); mid.x = e.clientX; mid.y = e.clientY; } return;
      } const d = this.drag; if (!d) return; if (!d.on && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) { d.on = true; this.boxEl.style.display = ''; } if (d.on) { const s = this.boxEl.style; s.left = Math.min(d.x, e.clientX) + 'px'; s.top = Math.min(d.y, e.clientY) + 'px'; s.width = Math.abs(d.x - e.clientX) + 'px'; s.height = Math.abs(d.y - e.clientY) + 'px'; }
    }, o);
    const up = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') { const tap = this.touch.size === 1 && this.moved < 10; this.touch.delete(e.pointerId); this.pinch = 0; if (tap) this.tap(e.clientX, e.clientY); return; } if (mid) { const m = mid; endPan(); if (!m.on && m.btn === 2) this.order(m.x0, m.y0, m.shift); return; } if (e.button !== 0) return; if (this.mode?.t === 'road') { if (this.lay) this.layRoad(); return; } if (this.mode?.t === 'clear') { this.doClear(e.shiftKey); return; } if (this.mode?.t === 'place' && this.line) { this.confirmPlace(e.shiftKey); this.line = null; return; } const d = this.drag; this.drag = null; this.boxEl.style.display = 'none'; if (!d) return;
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
  private tap(x: number, y: number) { this.mx = x; this.my = y; if (this.mode?.t === 'road') { if (this.lay) this.layRoad(); else this.lay = this.node(); return; } if (this.mode?.t === 'clear') { if (this.lay) this.doClear(); else this.lay = this.spot(); return; } if (this.mode?.t === 'place') { this.confirmPlace(false); return; } const p = this.view.ground(x, y); if (this.mode?.t === 'amove') { if (p) this.doAttackMove(p.x, p.z); return; } const e = this.view.pick(x, y); if (this.mode?.t === 'tame') { this.doTame(e); return; } if (this.mode?.t === 'tune') { this.doTune(e); return; } if (this.mode?.t === 'blow') { this.doBlow(p, e); return; } if (this.mode?.t === 'flare') { if (p) this.doFlare(p.x, p.z); return; } const us = this.mine(); if (us.length && p && !(e && e.kind === 'unit' && e.owner === 0 && !(e.def.seats && us.some((u) => !u.def.naval))) && !(e?.kind === 'building' && e.owner === 0 && e.done && !e.def.plot)) { this.command(p.x, p.z, e, false); return; } this.click(x, y, false, false); }
  private key(e: KeyboardEvent) {
    if (e.repeat && !e.code.startsWith('Arrow')) return; this.keys.add(e.code); if (this.dlg) { if (e.code === 'Escape' && !this.w.over && !this.choosing()) this.closeMenu(); return; } const c = e.code; if (/^(Arrow|F[1-4]$|Tab|Space)/.test(c)) e.preventDefault();
    if (c === 'Escape') { if (this.hud.mood.open) this.hud.mood.toggle(false); else if (this.mode) this.setMode(null); else if (this.sel.size) this.select([]); else this.openMenu(); return; } if (c === 'KeyP') { this.togglePause(); return; } if (c === 'KeyM' && !e.ctrlKey && !e.metaKey) { this.sound.setMusic(!this.sound.music); return; } if (c === 'KeyN') { this.hud.mood.toggle(); return; } if (c === 'F2') { this.nextIdle(); return; } if (c === 'F3') { this.selectArmy(); return; } if (c === 'F4' && !e.altKey) { this.selectHero(); return; } if (c === 'F1' || c === 'Backquote') { const b = this.w.castle(0); if (b) { this.select([b.id]); this.view.focus(b.x, b.z); } return; } if (c === 'Space') { const a = this.lastAlert ?? this.w.castle(0); if (a) this.view.focus(a.x, a.z); return; } if (c === 'Equal' || c === 'NumpadAdd') { this.cycleSpeed(); return; } if (c === 'Tab') { this.hud.nextTab(); return; }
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
  private cards() { const d = this.window(cardsHtml(this.w.cards!, (k) => this.hud.img(k))); d.classList.add('wide'); this.sound.play('tech'); d.querySelectorAll<HTMLElement>('[data-i]').forEach((b) => (b.onclick = () => { const i = +b.dataset.i!, c = this.w.cards![i]; this.dlg?.remove(); this.dlg = null; this.sound.play('coin'); this.w.draw(i); this.view.focus(c.x, c.z); this.hud.ping(c.x, c.z); })); }
  /** Хозяин таверны или замка предлагает работу. */
  private errand() {
    const p = this.w.places!, h = p.talk!, d = this.window(talkHtml(this, h)); this.sound.play('horn', 0.4);
    d.querySelectorAll<HTMLElement>('[data-i]').forEach((b) => (b.onclick = () => { const i = +b.dataset.i!; this.dlg?.remove(); this.dlg = null; this.sound.play('click'); if (i < 0) p.later(); else p.accept(h, i); }));
  }
  private met = new Set<string>();
  /** Лист героя. Пока он открыт, игра стоит. */
  openHero(id: ChampId, on?: SkillId) {
    if (this.dlg && !this.sheet) return; const w = this.w, s = w.champ(0, id); if (!s) return; if (!this.paused) this.togglePause(); if (on) aimSheet(on);
    const d = this.window(''), main = w.champ(0) === s, b = w.school(0), done = el('button', 'btn go', 'Продолжить'), r = el('div', 'btns'), cost = (k: SkillId) => LESSON[skillInfo(k).tier]; this.sheet = true; d.classList.add('wide'); done.onclick = () => this.closeMenu();
    d.append(heroSheet(s, main ? { needs: (k) => w.lessonNeeds(0, k), busy: w.lessons(0)[0], act: (k) => { if (b) this.teach(b, k); this.openHero(id); }, price: (k) => `очко, ${cost(k).cost.food} еды, ${cost(k).cost.gold} золота, ${Math.round(cost(k).time / (b ? w.pace(b) : 1))} секунд`,
      tip: !pointsOf(s) || b ? undefined : w.locked(0, 'school') ? 'В этой миссии школы нет. Очки можно потратить на карте кампании.' : 'Навыкам учат в школе героя. Постройте её: вкладка «Город», открывается после первого дома.' } : undefined)); r.append(done); d.append(r);
  }
  private sheet = false;
  private closeMenu() { this.dlg?.remove(); this.dlg = null; this.sheet = false; if (this.paused) this.togglePause(); }
  openMenu() {
    if (this.dlg) return; if (!this.paused) this.togglePause(); const s = this.sound; const d = this.window(`<h2>Привал</h2><label class="row">Громкость <input id="v" type="range" min="0" max="1" step="0.05" value="${s.vol}"></label><label class="row">Музыка <input id="m" type="checkbox" ${s.music ? 'checked' : ''} style="width:20px;height:20px"></label><h3 style="margin:12px 0 8px">Управление</h3><div class="keys"><b>Левая кнопка</b><span>выбрать, рамкой выбрать отряд, двойной щелчок выбирает всех таких же</span><b>Правая кнопка</b><span>идти, добывать, строить, атаковать, точка сбора</span><b>Потянуть правой кнопкой</b><span>двигать карту, колесом мыши тоже можно</span><b>Стрелки, края экрана</b><span>двигать камеру, колесо приближает, клавиши «б» и «ю» вращают</span><b>Shift</b><span>приказы по очереди, стройка подряд, пять воинов сразу</span><b>Ctrl+1…9</b><span>назначить отряд, 1…9 выбрать его</span><b>F</b><span>крестьяне: в бой или к работе; в замке набат</span><b>Tab, F1, F2, F3, F4</b><span>вкладка стройки, замок, свободный крестьянин, всё войско, герой</span><b>Q, E, R</b><span>герой: умение, умение месяца и навыки</span><b>N</b><span>настроение жителей и налоги</span><b>Пробел, P, +</b><span>место боя, пауза, скорость</span><b>M</b><span>остановить или включить музыку</span></div><div class="btns"><button class="btn go" id="c">Продолжить</button>${this.w.over ? '' : '<button class="btn" id="s">Сохранить</button>'}<button class="btn" id="e">Энциклопедия</button>${this.w.mission ? '<button class="btn" id="r">Начать миссию заново</button>' : ''}<button class="btn" id="q">${this.w.mission ? 'К карте кампании' : 'Выйти в главное меню'}</button></div>${AUTHOR}`); const again = d.querySelector<HTMLElement>('#r'); if (again) again.onclick = () => { void dropGames([saveId(this.party, false)]).catch(() => {}); this.exit('again'); };
    const keep = d.querySelector<HTMLButtonElement>('#s'); if (keep) keep.onclick = () => { keep.disabled = true; void this.save(true).then((ok) => { s.play(ok ? 'built' : 'error'); keep.textContent = ok ? 'Сохранено' : 'Не получилось сохранить'; }); };
    (d.querySelector('#v') as HTMLInputElement).oninput = (e) => s.setVol(+(e.target as HTMLInputElement).value); (d.querySelector('#m') as HTMLInputElement).onchange = (e) => s.setMusic((e.target as HTMLInputElement).checked); (d.querySelector('#c') as HTMLElement).onclick = () => this.closeMenu(); (d.querySelector('#e') as HTMLElement).onclick = () => this.openGuide(); (d.querySelector('#q') as HTMLElement).onclick = () => void this.leave(this.w.mission ? 'campaign' : 'menu');
  }
  private endMission(win: boolean): HTMLElement {
    const m = this.w.mission!, saga = sagaOf(m.def.id), gift = win ? saveWin(m) : 0, list = saga?.missions ?? MISSIONS, on = win ? ahead(list) : [], last = list[list.length - 1] === m.def; this.w.reveal = true; const li = (ok: boolean, t: string) => `<li class="${ok ? '' : 'no'}"><span class="stars"><i class="${ok ? 'on' : ''}">★</i></span> ${t}</li>`, more = !last && on.length > 0;
    const d = this.window(`<h2>${win ? 'Победа!' : 'Поражение'}</h2>${win ? `<div class="big">${starRow(m.stars)}</div>` : ''}<p style="font-size:18px;line-height:1.4">${win ? m.def.win + (m.def.epilogue ? ' ' + m.def.epilogue(m.flags) : '') : m.reason || 'Замок пал. Попробуйте ещё раз: теперь вы знаете, откуда ждать удара.'}</p>${win ? `<ul class="tally">${li(true, 'Победа')}${li(m.bonusOk, m.def.bonus)}${li(m.thirdOk, m.def.third)}</ul>${gift ? `<p style="color:var(--gold);margin-top:10px">Очков навыков для героя: ${gift}. Потратьте их на карте кампании.</p>` : ''}${last ? '<p style="color:var(--dim);margin-top:10px">Кампания пройдена. Спасибо, что дошли до конца!</p>' : ''}` : ''}<div class="btns">${more ? `<button class="btn go" data-to="next">${on.length > 1 ? 'К развилке' : 'Следующая миссия'}</button>` : ''}<button class="btn${win ? '' : ' go'}" data-to="again">${win ? 'Пройти ещё раз' : 'Попробовать снова'}</button><button class="btn" data-to="campaign">К карте кампании</button></div>`); d.querySelectorAll<HTMLElement>('[data-to]').forEach((b) => (b.onclick = () => this.exit(b.dataset.to as Exit))); return d;
  }
  /** Золотой век: победа без боя. Город можно растить и дальше. */
  private endPeace(): HTMLElement {
    const w = this.w, p = w.players[0], l = w.peace!.towns; const d = this.window(`<h2>Золотой век</h2><p style="text-align:center;margin-bottom:14px">Все вольные города стали вашими союзниками${w.trials ? `. Набегов отбито: ${w.trials.beaten}` : ', и никто ни разу не обнажил меча'}. Время: ${(w.time / 60) | 0} мин.</p><table><tr><th>Город</th><th>Рейсов</th><th>Выручка</th></tr>${l.map((t) => `<tr><td>${t.folk.name}</td><td>${t.trips}</td><td>${t.earned}</td></tr>`).join('')}</table><p style="text-align:center;margin-top:12px">Просьб выполнено: ${w.peace!.helped}. Построено зданий: ${p.stats.built}.</p><div class="btns"><button class="btn go" id="c">Играть дальше</button><button class="btn" id="a">Новая карта</button><button class="btn" id="q">Главное меню</button></div>`);
    const on = (id: string, fn: () => void) => ((d.querySelector(id) as HTMLElement).onclick = fn); on('#c', () => { w.over = null; this.quest = -1; this.showQuest(); this.closeMenu(); }); on('#a', () => this.exit('again')); on('#q', () => this.exit('menu')); return d;
  }
  private end(win: boolean) { const d = this.ending(win); if (YANDEX && !win) { const b = richAgain(() => this.exit('aided')); if (b) d.querySelector('.btns [data-to="again"], .btns #a')?.after(b); } void this.finish(win, d); }
  /** Дар купцов за рекламу (только Яндекс Игры): значок появляется, когда купцы приехали, и ждёт игрока сколько угодно. */
  private giftAt = BOON.first; private badge: HTMLElement | null = null;
  private watchGift() {
    if (!this.badge) { if (!canReward()) return; this.ui.append((this.badge = giftBadge(() => this.openGift()))); }
    const on = this.w.time >= this.giftAt && !this.w.over; if ((this.badge.style.display === '') !== on) { this.badge.style.display = on ? '' : 'none'; if (on) this.hud.toast('Купцы привезли дар: он ждёт справа вверху'); }
  }
  private openGift() {
    if (this.dlg || this.w.over) return; if (!this.paused) this.togglePause(); const d = this.window('');
    giftDialog(d, this.w, (r) => this.hud.img('r:' + r), (r, n) => { this.w.players[0].res[r] += n; this.giftAt = this.w.time + BOON.every; this.sound.play('built'); this.closeMenu(); void this.save(false); }, () => this.closeMenu());
  }
  private ending(win: boolean): HTMLElement {
    if (this.w.mission) return this.endMission(win); if (this.w.peace && win) return this.endPeace();
    const w = this.w, N = ['Вы', 'Красные', 'Жёлтые', 'Зелёные']; w.reveal = true; const rows = w.players.map((p) => `<tr><td>${N[p.id]}</td><td>${p.stats.gathered}</td><td>${p.stats.built}</td><td>${p.stats.trained}</td><td>${p.stats.killed}</td><td>${p.stats.razed}</td></tr>`).join('');
    const d = this.window(`<h2>${win ? 'Победа!' : 'Замок пал'}</h2><p style="text-align:center;margin-bottom:14px">${win ? 'Корона ваша. Летописцы уже точат перья.' : w.trials ? 'Разбойники разорили город. Башни, стража и откуп помогут продержаться.' : 'Соперник оказался сильнее. Стены и копейщики помогут продержаться дольше.'} Время: ${(w.time / 60) | 0} мин.</p><table><tr><th></th><th>Добыто</th><th>Построено</th><th>Обучено</th><th>Убито</th><th>Разрушено</th></tr>${rows}</table><div class="btns"><button class="btn go" id="a">Сыграть ещё раз</button><button class="btn" id="q">Главное меню</button></div>`); (d.querySelector('#a') as HTMLElement).onclick = () => this.exit('again'); (d.querySelector('#q') as HTMLElement).onclick = () => this.exit('menu'); return d;
  }
}
