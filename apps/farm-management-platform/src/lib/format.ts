import type { TFn } from '../i18n';
import type { Task } from './types';

export const fmtDate = (iso: string, locale: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) => {
  const d = new Date(iso.length === 10 ? iso + 'T00:00:00' : iso);
  return isNaN(d.getTime()) ? '—' : d.toLocaleDateString(locale, opts);
};

export const fmtMoney = (n: number, locale: string) =>
  new Intl.NumberFormat(locale, { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n || 0);

export function relTime(iso: string, t: TFn) {
  const diff = (Date.now() - new Date(iso).getTime()) / 60000;
  if (diff < 1) return t('time.now');
  if (diff < 60) return t('time.min', { n: Math.floor(diff) });
  if (diff < 1440) return t('time.hour', { n: Math.floor(diff / 60) });
  return t('time.day', { n: Math.floor(diff / 1440) });
}

export const taskTitle = (task: Pick<Task, 'title' | 'titleKey'>, t: TFn) => task.title || (task.titleKey ? t(task.titleKey) : '');

export const initials = (name: string) =>
  name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('');
