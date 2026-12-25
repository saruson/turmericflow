import { en, type TKey } from './en';
import { ta } from './ta';
import { hi } from './hi';
import { th } from './th';
import type { Lang } from '../lib/types';

const DICTS = { en, ta, hi, th } as const;
export const LOCALES: Record<Lang, string> = { en: 'en-IN', ta: 'ta-IN', hi: 'hi-IN', th: 'en-IN' };
export const LANG_LABELS: Record<Lang, string> = {
  en: 'English',
  ta: 'தமிழ்',
  hi: 'हिन्दी',
  th: 'Thanglish',
};

export type TFn = (key: TKey | string, vars?: Record<string, string | number>) => string;

export function pickLang(lang: Lang, copy: { en: string; ta?: string; hi?: string; th?: string }): string {
  if (lang === 'ta') return copy.ta || copy.en;
  if (lang === 'hi') return copy.hi || copy.en;
  if (lang === 'th') return copy.th || copy.en;
  return copy.en;
}

export function makeT(lang: Lang): TFn {
  const dict = DICTS[lang] as Record<string, string>;
  const fallback = en as Record<string, string>;
  return (key, vars) => {
    let s = dict[key] ?? fallback[key] ?? '';
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
    return s;
  };
}

export type { TKey };
