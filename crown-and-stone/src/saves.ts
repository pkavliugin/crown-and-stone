import type { ChampId } from './sim/heroes';
import type { Snapshot } from './sim/save';

// Сохранённые партии лежат в базе браузера (IndexedDB): большой город весит несколько мегабайт, а в localStorage столько не помещается.
/** Что было на экране: задания, камера, отряды. Мир лежит в world. */
export interface Desk { quest: number; looted: boolean; met: string[]; told: boolean[]; cam: [number, number, number, number]; groups: [string, number[]][]; talk: unknown[]; speed: number; /** Когда купцы приедут с даром (версия для Яндекс Игр). */ gift?: number }
export interface SaveData { world: Snapshot; desk: Desk }
/** Подпись сохранения в списке. Здесь только коды: названия берутся на языке игры. */
export interface SaveInfo { id: string; party: string; /** Игрок нажал «Сохранить» сам. */ hand: boolean; at: number; time: number; map: string; mission?: string; mode: 'war' | 'calm' | 'tough'; hero?: ChampId }
/** Сколько партий хранить: своих сохранений и сделанных автоматически. Лишними становятся самые старые. */
export const MOST = { hand: 20, auto: 6 };

let base: Promise<IDBDatabase> | null = null;
const open = () => (base ??= new Promise<IDBDatabase>((ok, no) => {
  const q = indexedDB.open('crown-and-stone', 1); q.onupgradeneeded = () => { q.result.createObjectStore('info', { keyPath: 'id' }); q.result.createObjectStore('data'); };
  q.onsuccess = () => { q.result.onversionchange = () => { q.result.close(); base = null; }; q.result.onclose = () => (base = null); ok(q.result); }; q.onerror = () => no(q.error); q.onblocked = () => no(new Error('blocked'));
}).catch((e) => { base = null; throw e; }));
/** Одна запись или чтение целиком: либо всё получилось, либо ничего не изменилось. */
async function run<T>(mode: IDBTransactionMode, f: (info: IDBObjectStore, data: IDBObjectStore) => IDBRequest<T> | void): Promise<T> {
  const db = await open(); return new Promise((ok, no) => { const t = db.transaction(['info', 'data'], mode); let q: IDBRequest<T> | void; t.oncomplete = () => ok(q?.result as T); t.onerror = t.onabort = () => no(t.error ?? new Error('abort')); try { q = f(t.objectStore('info'), t.objectStore('data')); if (mode === 'readwrite') t.commit?.(); /* вкладку могут закрыть прямо сейчас */ } catch (e) { t.abort(); no(e); } });
}
/** Все сохранения, новые первыми. Если браузер не даёт хранилища, список пуст. */
export async function savedGames(): Promise<SaveInfo[]> { try { return (await run<SaveInfo[]>('readonly', (i) => i.getAll())).sort((a, b) => b.at - a.at); } catch { return []; } }
export const loadGame = (id: string) => run<SaveData | undefined>('readonly', (_, d) => d.get(id));
export const dropGames = (ids: string[]) => run<undefined>('readwrite', (i, d) => { for (const id of ids) { i.delete(id); d.delete(id); } });
/** Какие сохранения пора убрать, чтобы место не кончилось. */
export const extra = (l: SaveInfo[]) => [true, false].flatMap((hand) => l.filter((s) => s.hand === hand).sort((a, b) => b.at - a.at).slice(hand ? MOST.hand : MOST.auto)).map((s) => s.id);
export async function saveGame(info: SaveInfo, data: SaveData): Promise<void> {
  await run<IDBValidKey>('readwrite', (i, d) => { d.put(data, info.id); return i.put(info); }); const old = extra(await savedGames()); if (old.length) await dropGames(old); if (info.hand) void navigator.storage?.persist?.().catch(() => {});
}
export const saveId = (party: string, hand: boolean) => `${party}:${hand ? 'hand' : 'auto'}`;
