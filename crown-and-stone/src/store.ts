/** Настройки в браузере. Во встроенной рамке хранилище бывает запрещено, тогда живём без него. */
export const store = {
  get(k: string): string | null { try { return localStorage.getItem(k); } catch { return null; } },
  set(k: string, v: string) { try { localStorage.setItem(k, v); } catch { /* нет хранилища */ } this.watch?.(k); },
  /** Кто ещё хочет знать об изменениях: облако Яндекса (src/yandex/cloud.ts). */
  watch: null as ((k: string) => void) | null,
};
