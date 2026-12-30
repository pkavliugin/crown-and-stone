import type { Plugin } from 'vite';
export function problems(): { missing: string[]; broken: string[] };
export function translate(code: string, file: string, find: (file: string, key: string) => string | undefined): string | null;
export function i18n(): Plugin;
