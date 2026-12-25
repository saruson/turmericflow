import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { motion } from 'framer-motion';
import { Button } from '@project/components/ui/button';
import { cn } from '@project/components/lib/utils';
import TaskDialog, { type TaskDraft } from './TaskDialog';
import { usePrep } from './usePrep';
import { isOverdue } from '../../lib/prep';
import { toISODate, todayISO } from '../../lib/storage';
import { fmtDate, taskTitle } from '../../lib/format';
import type { Task } from '../../lib/types';
import { useApp } from '../../store/AppStore';

export default function CalendarView() {
  const { t, locale } = useApp();
  const { tasks, saveTask, summary } = usePrep();
  const [month, setMonth] = useState(() => { const d = new Date(); d.setDate(1); return d; });
  const [dialog, setDialog] = useState<Partial<TaskDraft> | null>(null);
  const today = todayISO();

  const days = useMemo(() => {
    const first = new Date(month);
    const offset = (first.getDay() + 6) % 7; // Monday start
    const start = new Date(first);
    start.setDate(1 - offset);
    return Array.from({ length: 42 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });
  }, [month]);
  const byDate = useMemo(() => {
    const m = new Map<string, Task[]>();
    tasks.forEach((x) => m.set(x.due, [...(m.get(x.due) ?? []), x]));
    return m;
  }, [tasks]);
  const weekdays = useMemo(() => days.slice(0, 7).map((d) => d.toLocaleDateString(locale, { weekday: 'short' })), [days, locale]);

  const groups = [
    { k: 'cal.overdue', list: tasks.filter(isOverdue), dot: 'bg-destructive' },
    { k: 'cal.upcoming', list: tasks.filter((x) => x.status !== 'done' && x.due >= today), dot: 'bg-gold' },
    { k: 'cal.completed', list: tasks.filter((x) => x.status === 'done'), dot: 'bg-secondary' },
  ].map((g) => ({ ...g, list: g.list.sort((a, b) => a.due.localeCompare(b.due)) }));

  const shift = (n: number) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + n, 1));
  const chip = (x: Task) => (x.status === 'done' ? 'bg-secondary/20 text-secondary' : isOverdue(x) ? 'bg-destructive/15 text-destructive' : 'bg-accent/30 text-clay');

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="glass rounded-[2rem] p-4 md:p-6 lg:col-span-2">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" className="rounded-full" onClick={() => shift(-1)} aria-label="previous"><ChevronLeft className="h-4 w-4" /></Button>
            <h2 className="min-w-[150px] text-center font-semibold">{month.toLocaleDateString(locale, { month: 'long', year: 'numeric' })}</h2>
            <Button variant="ghost" size="icon" className="rounded-full" onClick={() => shift(1)} aria-label="next"><ChevronRight className="h-4 w-4" /></Button>
            <Button variant="outline" size="sm" className="ml-1 rounded-full bg-background/50" onClick={() => { const d = new Date(); d.setDate(1); setMonth(d); }}>{t('cal.today')}</Button>
          </div>
          <Button size="sm" className="rounded-full" onClick={() => setDialog({ stage: summary.current ?? 1, due: today })}><Plus className="mr-1 h-4 w-4" />{t('cal.schedule')}</Button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-muted-foreground">{weekdays.map((w) => <div key={w} className="py-1">{w}</div>)}</div>
        <motion.div key={month.toISOString()} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid grid-cols-7 gap-1">
          {days.map((d) => {
            const iso = toISODate(d);
            const list = byDate.get(iso) ?? [];
            const inMonth = d.getMonth() === month.getMonth();
            return (
              <button key={iso} onClick={() => setDialog({ stage: summary.current ?? 1, due: iso })} className={cn('flex min-h-[64px] flex-col rounded-xl border p-1 text-left transition-colors hover:border-secondary md:min-h-[84px]', inMonth ? 'border-border/60 bg-background/40' : 'border-transparent opacity-40', iso === today && 'border-primary ring-1 ring-primary dark:border-accent dark:ring-accent')}>
                <span className={cn('text-[11px] font-medium', iso === today && 'text-primary dark:text-accent')}>{d.getDate()}</span>
                <span className="mt-0.5 flex flex-col gap-0.5">
                  {list.slice(0, 2).map((x) => (
                    <span key={x.id} role="button" tabIndex={0} onClick={(e) => { e.stopPropagation(); setDialog(x); }} onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); setDialog(x); } }} className={cn('hidden truncate rounded px-1 text-[10px] md:block', chip(x))}>{taskTitle(x, t)}</span>
                  ))}
                  {list.length > 0 && <span className="flex gap-0.5 md:hidden">{list.slice(0, 3).map((x) => <span key={x.id} className={cn('h-1.5 w-1.5 rounded-full', chip(x).split(' ')[0])} />)}</span>}
                  {list.length > 2 && <span className="hidden text-[10px] text-muted-foreground md:block">+{list.length - 2}</span>}
                </span>
              </button>
            );
          })}
        </motion.div>
      </div>
      <div className="space-y-3">
        {groups.map((g) => (
          <div key={g.k} className="glass rounded-3xl p-4">
            <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold"><span className={cn('h-2 w-2 rounded-full', g.dot)} />{t(g.k)} ({g.list.length})</h3>
            {g.list.length === 0 ? <p className="text-xs text-muted-foreground">{t('cal.none')}</p> : (
              <ul className="max-h-48 space-y-1 overflow-y-auto">
                {g.list.slice(0, 20).map((x) => (
                  <li key={x.id}>
                    <button onClick={() => setDialog(x)} className="flex w-full justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs hover:bg-background/60">
                      <span className="truncate">{taskTitle(x, t)}</span>
                      <span className="shrink-0 text-muted-foreground">{fmtDate(x.due, locale, { day: 'numeric', month: 'short' })}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
      <TaskDialog open={!!dialog} onOpenChange={(o) => !o && setDialog(null)} initial={dialog} onSave={saveTask} />
    </div>
  );
}
