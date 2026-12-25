import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Pencil, Plus, RotateCcw, Trash2, MapPin, StickyNote, Shovel, FlaskConical, Tractor, Leaf, Droplets, LayoutGrid, ClipboardCheck } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription } from '@project/components/ui/alert-dialog';
import { cn } from '@project/components/lib/utils';
import { Bar, PriorityPill } from '../../components/Status';
import TaskDialog, { type TaskDraft } from './TaskDialog';
import { REGION_GUIDE, STAGES, isOverdue, stageInfo } from '../../lib/prep';
import { fmtDate, taskTitle } from '../../lib/format';
import type { Task } from '../../lib/types';
import { useApp } from '../../store/AppStore';
import { usePrep } from './usePrep';

const ICONS = [Shovel, FlaskConical, Tractor, Leaf, Droplets, LayoutGrid, ClipboardCheck];

export default function StagesView() {
  const { t, user, locale } = useApp();
  const { tasks, summary, saveTask, toggle, removeTask } = usePrep();
  const [stage, setStage] = useState<number>(summary.current ?? 1);
  const [dialog, setDialog] = useState<Partial<TaskDraft> | null>(null);
  const [del, setDel] = useState<string | null>(null);
  const info = stageInfo(tasks, stage);
  const region = REGION_GUIDE[(user?.state ?? '').trim().toLowerCase()];
  const stateName = user?.state || t('region.default');

  return (
    <div className="space-y-4">
      <div className="glass overflow-x-auto rounded-[2rem] p-4 md:p-6">
        <ol className="flex min-w-[640px] items-start justify-between">
          {STAGES.map((s, i) => {
            const st = summary.stages[i];
            const Icon = ICONS[i];
            return (
              <li key={s} className="relative flex flex-1 flex-col items-center">
                {i < 6 && (
                  <div className="absolute left-1/2 top-6 h-0.5 w-full bg-muted">
                    <motion.div className="h-full bg-secondary" animate={{ width: st.state === 'completed' ? '100%' : '0%' }} transition={{ duration: 0.5 }} />
                  </div>
                )}
                <motion.button
                  whileTap={{ scale: 0.92 }}
                  onClick={() => setStage(s)}
                  className={cn(
                    'relative z-10 flex h-12 w-12 items-center justify-center rounded-2xl border-2 transition-all',
                    st.state === 'completed' ? 'border-secondary bg-secondary text-white' : st.state === 'inProgress' ? 'border-gold bg-accent/30 text-clay' : 'border-border bg-card text-muted-foreground',
                    stage === s && 'ring-4 ring-primary/25 dark:ring-accent/30 scale-110',
                  )}
                  aria-label={t(`stage.${s}`)}
                >
                  {st.state === 'completed' ? <Check className="h-5 w-5" /> : <Icon className="h-5 w-5" />}
                </motion.button>
                <span className={cn('mt-2 px-1 text-center text-[11px] font-medium leading-tight', stage === s ? 'text-foreground' : 'text-muted-foreground')}>{t(`stage.${s}`)}</span>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <AnimatePresence mode="wait">
          <motion.div key={stage} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="glass rounded-[2rem] p-5 md:p-6 lg:col-span-2">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-clay">{String(stage).padStart(2, '0')} · {t(`ss.${info.state}`)}</div>
                <h2 className="text-xl font-semibold">{t(`stage.${stage}`)}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{t(`stage.${stage}.d`)}</p>
              </div>
              <Button size="sm" className="rounded-full" onClick={() => setDialog({ stage })}><Plus className="mr-1 h-4 w-4" />{t('task.add')}</Button>
            </div>
            <div className="mt-4 flex items-center gap-3 text-xs text-muted-foreground">
              <Bar value={info.total ? (info.done / info.total) * 100 : 0} color="bg-secondary" />
              <span className="shrink-0">{t('task.count', { done: info.done, total: info.total })}</span>
            </div>
            <ul className="mt-4 space-y-2">
              {info.list.length === 0 && <li className="py-6 text-center text-sm text-muted-foreground">{t('task.empty')}</li>}
              <AnimatePresence initial={false}>
                {info.list.map((task) => (
                  <TaskRow key={task.id} task={task} locale={locale} onToggle={() => toggle(task)} onEdit={() => setDialog(task)} onDelete={() => setDel(task.id)} />
                ))}
              </AnimatePresence>
            </ul>
          </motion.div>
        </AnimatePresence>
        <div className="glass h-fit rounded-[2rem] p-5">
          <h3 className="flex items-center gap-2 font-semibold"><MapPin className="h-4 w-4 text-clay" />{t('region.title')}</h3>
          <p className="mt-2 text-sm text-muted-foreground">{t('region.text', { state: stateName })}</p>
          {region && <p className="mt-3 rounded-xl bg-accent/15 px-3 py-2 text-sm">{t('region.window', { state: stateName, window: t(region.windowKey) })}</p>}
        </div>
      </div>

      <TaskDialog open={!!dialog} onOpenChange={(o) => !o && setDialog(null)} initial={dialog} onSave={saveTask} />
      <AlertDialog open={!!del} onOpenChange={(o) => !o && setDel(null)}>
        <AlertDialogContent className="glass-strong rounded-3xl">
          <AlertDialogHeader><AlertDialogTitle>{t('task.deleteConfirm')}</AlertDialogTitle><AlertDialogDescription>{t('soil.deleteDesc')}</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full">{t('c.cancel')}</AlertDialogCancel>
            <AlertDialogAction className="rounded-full bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => { if (del) removeTask(del); setDel(null); }}>{t('c.delete')}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function TaskRow({ task, locale, onToggle, onEdit, onDelete }: { task: Task; locale: string; onToggle: () => void; onEdit: () => void; onDelete: () => void }) {
  const { t } = useApp();
  const done = task.status === 'done';
  const overdue = isOverdue(task);
  return (
    <motion.li layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className={cn('group rounded-2xl border bg-background/50 p-3 transition-colors', done ? 'border-secondary/30' : overdue ? 'border-destructive/40' : 'border-border/60')}>
      <div className="flex items-start gap-3">
        <motion.button whileTap={{ scale: 0.85 }} onClick={onToggle} aria-label={done ? t('task.reopen') : t('ts.done')} className={cn('mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 transition-colors', done ? 'border-secondary bg-secondary text-white' : 'border-muted-foreground/40 hover:border-secondary')}>
          <AnimatePresence>{done && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}><Check className="h-4 w-4" /></motion.span>}</AnimatePresence>
        </motion.button>
        <div className="min-w-0 flex-1">
          <div className={cn('text-sm font-medium transition-colors', done && 'text-muted-foreground line-through')}>{taskTitle(task, t)}</div>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
            <PriorityPill p={task.priority} />
            <span className={cn(overdue ? 'font-semibold text-destructive' : 'text-muted-foreground')}>{fmtDate(task.due, locale, { day: 'numeric', month: 'short' })}</span>
            <span className={cn('rounded-full px-2 py-0.5', done ? 'bg-secondary/15 text-secondary' : overdue ? 'bg-destructive/10 text-destructive' : task.status === 'in_progress' ? 'bg-accent/25 text-clay' : 'bg-muted text-muted-foreground')}>
              {overdue ? t('ts.overdue') : t(`ts.${task.status}`)}
            </span>
          </div>
          {task.notes && <p className="mt-1.5 flex items-start gap-1 text-xs text-muted-foreground"><StickyNote className="mt-0.5 h-3 w-3 shrink-0" />{task.notes}</p>}
        </div>
        <div className="flex shrink-0 gap-0.5 sm:opacity-60 sm:transition-opacity sm:group-hover:opacity-100">
          {done && <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full" onClick={onToggle} aria-label={t('task.reopen')}><RotateCcw className="h-3.5 w-3.5" /></Button>}
          <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full" onClick={onEdit} aria-label={t('c.edit')}><Pencil className="h-3.5 w-3.5" /></Button>
          <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full text-destructive" onClick={onDelete} aria-label={t('c.delete')}><Trash2 className="h-3.5 w-3.5" /></Button>
        </div>
      </div>
    </motion.li>
  );
}
