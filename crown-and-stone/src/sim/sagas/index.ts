// Кампании героев. Каждая: вступление, развилка из двух дорог, общая середина и финал, а после всех четырёх общая «Долгая ночь».
import type { HeroKey, MissionDef } from '../campaign';
import { ANDREY } from './andrey';
import { ANTON } from './anton';
import { NIGHT } from './night';
import { VLADA } from './vlada';
import { YAROSLAVA } from './yaroslava';

export interface Saga { id: HeroKey | 'night'; hero?: HeroKey; name: string; title: string; /** О чём кампания и чем она отличается в игре. */ pitch: string; play: string; missions: MissionDef[] }
export const SAGAS: Saga[] = [
  { id: 'vlada', hero: 'vlada', name: 'Влада Великодушная', title: 'Дорога милосердия', pitch: 'В деревнях чернеет вода, и люди засыпают посреди дня. Влада идёт лечить всех, даже чужих раненых, и находит того, кто отравил ручьи.', play: 'Спасайте людей: лечите деревни, прикрывайте лазареты и святилища.', missions: VLADA },
  { id: 'anton', hero: 'anton', name: 'Антон Красивый', title: 'Дело о пропавшей субботе', pitch: 'Барон Понедельник запретил выходные, а заодно украл двух чёрных котов. Антон раскурил трубку, вздохнул и отправился разбираться.', play: 'Берите хитростью: ищите котов, торгуйте, договаривайтесь на заставах и поднимайте людям настроение.', missions: ANTON },
  { id: 'andrey', hero: 'andrey', name: 'Андрей Пряморукий', title: 'Золотые руки', pitch: 'Мастер Ржа ломает всё, что построено на совесть, и возводит Чёрную башню. Андрей берёт инструменты, пса по кличке Торт и берётся за работу.', play: 'Стройте и улучшайте: мастерские, стены за одну ночь и маяк наперегонки с врагом.', missions: ANDREY },
  { id: 'yaroslava', hero: 'yaroslava', name: 'Ярослава Солнцеликая', title: 'Карты и туман', pitch: 'Карта «Солнце» пропала из колоды в ту самую ночь, когда туман не ушёл с рассветом. Ярослава идёт за ней туда, куда не смотрит никто.', play: 'Разгадывайте туман: загадки, скрытные вылазки, миражи и предсказания.', missions: YAROSLAVA },
  { id: 'night', name: 'Четыре огня', title: 'Долгая ночь', pitch: 'Четыре дороги сходятся у одного перевала. Магистр Морок ждёт там с ночью, которая не собирается кончаться.', play: 'Все четыре героя в одной битве. Ваши решения в их кампаниях приведут союзников.', missions: NIGHT },
];
let all: MissionDef[] | null = null;
export const sagaMissions = () => (all ??= SAGAS.flatMap((s) => s.missions));
export const sagaOf = (id: string) => SAGAS.find((s) => s.missions.some((m) => m.id === id));
