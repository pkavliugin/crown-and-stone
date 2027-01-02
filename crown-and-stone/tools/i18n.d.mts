import type { Plugin } from 'vite';
export function problems(): { missing: string[]; broken: string[] };
export function translate(code: string, file: string, find: (file: string, key: string) => string | undefined, swap?: Record<string, [string, string]>): string | null;
export function yandexTexts(): Record<string, [string, string]>;
export function allTexts(): Set<string>;
export function i18n(yandex?: boolean): Plugin;
export function dictionary(): { find: (file: string, key: string) => string | undefined };
