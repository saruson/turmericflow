import { useEffect, useState } from 'react';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Textarea } from '@project/components/ui/textarea';
import { DatePicker } from '@project/components/ui/date-picker';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import Field from '../../components/Field';
import Choice from '../../components/Choice';
import { STAGES } from '../../lib/prep';
import { toISODate, todayISO } from '../../lib/storage';
import { taskTitle } from '../../lib/format';
import type { Priority, Task, TaskStatus } from '../../lib/types';
import { useApp } from '../../store/AppStore';

export type TaskDraft = Omit<Task, 'id' | 'userId'> & { id?: string };

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  initial: Partial<TaskDraft> | null;
  onSave: (t: TaskDraft) => void;
}

export default function TaskDialog({ open, onOpenChange, initial, onSave }: Props) {
  const { t } = useApp();
  const [d, setD] = useState<TaskDraft>({ stage: 1, title: '', priority: 'medium', due: todayISO(), notes: '', status: 'todo' });
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!open) return;
    const base: TaskDraft = { stage: 1, title: '', priority: 'medium', due: todayISO(), notes: '', status: 'todo', ...initial };
    // Turn translated default titles into editable text only when the user edits them
    setD({ ...base, title: base.title || (base.titleKey ? taskTitle(base, t) : '') });
    setErr('');
  }, [open, initial, t]);

  const save = () => {
    if (!d.title?.trim()) return setErr(t('err.required'));
    const keepKey = d.titleKey && d.title === t(d.titleKey);
    onSave({ ...d, title: keepKey ? undefined : d.title.trim(), titleKey: keepKey ? d.titleKey : undefined });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="glass-strong max-h-[92vh] overflow-y-auto rounded-3xl sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{d.id ? t('task.edit') : t('task.add')}</DialogTitle>
          <DialogDescription className="sr-only">{t('task.add')}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <Field label={t('task.title')} error={err}>
            <Input value={d.title ?? ''} onChange={(e) => setD({ ...d, title: e.target.value })} className="h-11 rounded-xl" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('task.stage')}>
              <Select value={String(d.stage)} onValueChange={(v) => setD({ ...d, stage: Number(v) })}>
                <SelectTrigger className="h-11 rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent>{STAGES.map((s) => <SelectItem key={s} value={String(s)}>{String(s).padStart(2, '0')} · {t(`stage.${s}`)}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label={t('task.due')}>
              <DatePicker value={new Date(d.due + 'T00:00:00')} onChange={(date) => date && setD({ ...d, due: toISODate(date) })} />
            </Field>
          </div>
          <Field label={t('task.priority')}>
            <Choice<Priority> value={d.priority} onChange={(priority) => setD({ ...d, priority })} options={(['high', 'medium', 'low'] as const).map((p) => ({ v: p, label: t(`pr.${p}`) }))} />
          </Field>
          <Field label={t('task.status')}>
            <Choice<TaskStatus> value={d.status} onChange={(status) => setD({ ...d, status })} options={(['todo', 'in_progress', 'done'] as const).map((s) => ({ v: s, label: t(`ts.${s}`) }))} />
          </Field>
          <Field label={t('task.notes')} optional>
            <Textarea value={d.notes} onChange={(e) => setD({ ...d, notes: e.target.value })} placeholder={t('task.notesPh')} className="rounded-xl" rows={3} />
          </Field>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="ghost" className="rounded-full" onClick={() => onOpenChange(false)}>{t('c.cancel')}</Button>
          <Button className="rounded-full" onClick={save}>{t('c.save')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
