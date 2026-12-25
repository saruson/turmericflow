import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Pencil, Plus, Trash2, Info, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { DatePicker } from '@project/components/ui/date-picker';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@project/components/ui/alert-dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import Field from '../../components/Field';
import { EXPENSE_CATEGORIES, type Expense, type ExpenseCategory } from '../../lib/types';
import { toISODate, todayISO, uid } from '../../lib/storage';
import { fmtDate, fmtMoney } from '../../lib/format';
import { useApp } from '../../store/AppStore';

const COLORS = ['hsl(var(--chart-1))', 'hsl(var(--chart-2))', 'hsl(var(--chart-3))', 'hsl(var(--chart-4))', 'hsl(var(--chart-5))', 'hsl(200 25% 55%)', 'hsl(0 0% 60%)'];

export default function CostsView() {
  const { t, user, expenses, setExpenses, locale } = useApp();
  const [edit, setEdit] = useState<Partial<Expense> | null>(null);
  const [del, setDel] = useState<string | null>(null);
  const mine = useMemo(() => expenses.filter((e) => e.userId === user?.id).sort((a, b) => b.date.localeCompare(a.date)), [expenses, user]);
  const total = mine.reduce((s, e) => s + e.amount, 0);
  const byCat = EXPENSE_CATEGORIES.map((c, i) => ({ c, name: t(`cat.${c}`), value: mine.filter((e) => e.category === c).reduce((s, e) => s + e.amount, 0), color: COLORS[i] }));

  const save = (e: Expense) => {
    setExpenses((l) => (l.some((x) => x.id === e.id) ? l.map((x) => (x.id === e.id ? e : x)) : [...l, e]));
    toast.success(t('cost.saved'));
  };

  return (
    <div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-2 text-xs text-muted-foreground"><Info className="h-3.5 w-3.5 text-clay" />{t('cost.note')}</p>
        <Button className="rounded-full" onClick={() => setEdit({})}><Plus className="mr-1 h-4 w-4" />{t('cost.add')}</Button>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="glass rounded-[2rem] p-5">
          <div className="text-sm text-muted-foreground">{t('cost.total')}</div>
          <motion.div key={total} initial={{ opacity: 0.4, y: 4 }} animate={{ opacity: 1, y: 0 }} className="text-3xl font-semibold">{fmtMoney(total, locale)}</motion.div>
          {total > 0 ? (
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={byCat.filter((c) => c.value > 0)} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="88%" paddingAngle={2} stroke="none">
                    {byCat.filter((c) => c.value > 0).map((c) => <Cell key={c.c} fill={c.color} />)}
                  </Pie>
                  <Tooltip formatter={(v: number) => fmtMoney(v, locale)} contentStyle={{ borderRadius: 12, border: '1px solid hsl(var(--border))', background: 'hsl(var(--popover))' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : <div className="flex h-48 items-center justify-center"><Wallet className="h-10 w-10 text-muted-foreground/40" /></div>}
          <h3 className="mb-2 mt-2 text-sm font-semibold">{t('cost.byCat')}</h3>
          <ul className="space-y-1.5 text-sm">
            {byCat.map((c) => (
              <li key={c.c} className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: c.color }} />
                <span className="flex-1">{c.name}</span>
                <span className="font-medium">{fmtMoney(c.value, locale)}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="glass rounded-[2rem] p-3 md:p-5 lg:col-span-2">
          {mine.length === 0 ? <p className="py-16 text-center text-sm text-muted-foreground">{t('cost.empty')}</p> : (
            <ul className="divide-y divide-border/60">
              <AnimatePresence initial={false}>
                {mine.map((e) => (
                  <motion.li key={e.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, height: 0 }} className="flex items-center gap-3 px-2 py-3">
                    <span className="h-9 w-1.5 shrink-0 rounded-full" style={{ background: COLORS[EXPENSE_CATEGORIES.indexOf(e.category)] }} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">{e.note || t(`cat.${e.category}`)}</div>
                      <div className="text-xs text-muted-foreground">{t(`cat.${e.category}`)} · {fmtDate(e.date, locale)}</div>
                    </div>
                    <span className="font-semibold">{fmtMoney(e.amount, locale)}</span>
                    <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full" onClick={() => setEdit(e)} aria-label={t('c.edit')}><Pencil className="h-3.5 w-3.5" /></Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full text-destructive" onClick={() => setDel(e.id)} aria-label={t('c.delete')}><Trash2 className="h-3.5 w-3.5" /></Button>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
        </div>
      </div>
      <ExpenseDialog initial={edit} onClose={() => setEdit(null)} onSave={save} />
      <AlertDialog open={!!del} onOpenChange={(o) => !o && setDel(null)}>
        <AlertDialogContent className="glass-strong rounded-3xl">
          <AlertDialogHeader><AlertDialogTitle>{t('cost.deleteConfirm')}</AlertDialogTitle><AlertDialogDescription>{t('soil.deleteDesc')}</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full">{t('c.cancel')}</AlertDialogCancel>
            <AlertDialogAction className="rounded-full bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => { setExpenses((l) => l.filter((x) => x.id !== del)); setDel(null); toast(t('cost.deleted')); }}>{t('c.delete')}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function ExpenseDialog({ initial, onClose, onSave }: { initial: Partial<Expense> | null; onClose: () => void; onSave: (e: Expense) => void }) {
  const { t, user } = useApp();
  const [date, setDate] = useState(todayISO());
  const [category, setCategory] = useState<ExpenseCategory>('labour');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!initial) return;
    setDate(initial.date ?? todayISO());
    setCategory(initial.category ?? 'labour');
    setAmount(initial.amount != null ? String(initial.amount) : '');
    setNote(initial.note ?? '');
    setErr('');
  }, [initial]);

  const save = () => {
    const n = Number(amount);
    if (!amount || isNaN(n) || n <= 0 || n > 100000000) return setErr(t('err.range', { min: 1, max: '10,00,00,000' }));
    if (!user) return;
    onSave({ id: initial?.id ?? uid(), userId: user.id, date, category, amount: Math.round(n), note: note.trim() });
    onClose();
  };

  return (
    <Dialog open={!!initial} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="glass-strong rounded-3xl sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{initial?.id ? t('cost.edit') : t('cost.add')}</DialogTitle>
          <DialogDescription>{t('cost.note')}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('cost.category')}>
              <Select value={category} onValueChange={(v) => setCategory(v as ExpenseCategory)}>
                <SelectTrigger className="h-11 rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent>{EXPENSE_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{t(`cat.${c}`)}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label={t('cost.date')}>
              <DatePicker value={new Date(date + 'T00:00:00')} onChange={(d) => d && setDate(toISODate(d))} />
            </Field>
          </div>
          <Field label={t('cost.amount')} error={err}>
            <Input inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="2500" className="h-11 rounded-xl" />
          </Field>
          <Field label={t('cost.noteLabel')} optional>
            <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('cost.notePh')} className="h-11 rounded-xl" />
          </Field>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="ghost" className="rounded-full" onClick={onClose}>{t('c.cancel')}</Button>
          <Button className="rounded-full" onClick={save}>{t('c.save')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
