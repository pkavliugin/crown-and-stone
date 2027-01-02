import type { Ysdk } from '../platform';
import { sync } from './cloud';

/** Вход в игру на Яндексе: сначала SDK (он знает язык игрока) и прогресс из облака, потом сама игра. */
declare global { interface Window { YaGames?: { init(): Promise<Ysdk> }; ysdk?: Ysdk | null } }
/** Без ответа площадки игра всё равно начнётся. */
const within = <T>(p: Promise<T>, ms: number): Promise<T | null> => Promise.race([p.catch((e) => { console.warn(e); return null; }), new Promise<null>((ok) => setTimeout(() => ok(null), ms))]);

window.ysdk = window.YaGames ? await within(window.YaGames.init(), 10000) : null;
if (window.ysdk) await within(window.ysdk.getPlayer().then(sync), 5000);
await import('../main');
