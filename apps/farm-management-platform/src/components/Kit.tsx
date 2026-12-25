import { useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { Check, type LucideIcon } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { Textarea } from '@project/components/ui/textarea';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { cn } from '@project/components/lib/utils';
import { fadeUp } from './Motion';

export function Panel({ title, action, children, className }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <motion.section variants={fadeUp} className={cn('glass rounded-3xl p-5', className)}>
      {(title || action) && <div className="mb-4 flex items-center justify-between gap-3"><h2 className="font-semibold">{title}</h2>{action}</div>}
      {children}
    </motion.section>
  );
}

export function Empty({ icon: Icon, text }: { icon: LucideIcon; text: string }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border bg-background/40 py-8 text-center text-sm text-muted-foreground">
      <Icon className="h-6 w-6 text-clay" />{text}
    </div>
  );
}

const TONES = { gold: 'bg-accent/25 text-clay', green: 'bg-secondary/20 text-secondary', muted: 'bg-muted text-muted-foreground', red: 'bg-destructive/15 text-destructive' };
export function Chip({ tone = 'muted', children }: { tone?: keyof typeof TONES; children: ReactNode }) {
  return <span className={cn('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium', TONES[tone])}>{children}</span>;
}

export function Stepper({ steps, current }: { steps: string[]; current: number }) {
  return (
    <div className="flex items-center">
      {steps.map((s, i) => (
        <div key={s} className="flex flex-1 items-center last:flex-none">
          <div className="flex flex-col items-center gap-1">
            <motion.div
              initial={false}
              animate={{ scale: i === current ? 1.12 : 1 }}
              className={cn('flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-semibold', i < current ? 'bg-secondary text-secondary-foreground' : i === current ? 'bg-primary text-primary-foreground shadow-md' : 'bg-muted text-muted-foreground')}
            >
              {i < current ? <Check className="h-3.5 w-3.5" /> : i + 1}
            </motion.div>
            <span className="hidden text-[10px] text-muted-foreground sm:block">{s}</span>
          </div>
          {i < steps.length - 1 && (
            <div className="mx-1 h-0.5 flex-1 overflow-hidden rounded bg-muted sm:mb-4">
              <motion.div className="h-full bg-secondary" initial={{ width: 0 }} animate={{ width: i < current ? '100%' : '0%' }} transition={{ duration: 0.5 }} />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

export type FormField = { name: string; label: string; type?: 'text' | 'number' | 'date' | 'textarea'; required?: boolean; initial?: string };

/** Small reusable dialog form with required/positive-number checks. */
export function FormDialog({ open, onOpenChange, title, fields, submit, onSubmit }: {
  open: boolean; onOpenChange: (o: boolean) => void; title: string; fields: FormField[]; submit: string; onSubmit: (v: Record<string, string>) => void;
}) {
  const [vals, setVals] = useState<Record<string, string>>({});
  const [errs, setErrs] = useState<Record<string, string>>({});
  const value = (f: FormField) => vals[f.name] ?? f.initial ?? '';
  const save = () => {
    const e: Record<string, string> = {};
    const out: Record<string, string> = {};
    for (const f of fields) {
      const v = value(f).trim();
      if (f.required && !v) e[f.name] = 'Required';
      else if (f.type === 'number' && v && !(Number(v) > 0)) e[f.name] = 'Enter a number above 0';
      out[f.name] = v;
    }
    setErrs(e);
    if (Object.keys(e).length) return;
    onSubmit(out);
    setVals({});
    onOpenChange(false);
  };
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) { setVals({}); setErrs({}); } onOpenChange(o); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          {fields.map((f) => (
            <div key={f.name} className="space-y-1.5">
              <Label htmlFor={f.name}>{f.label}</Label>
              {f.type === 'textarea'
                ? <Textarea id={f.name} value={value(f)} onChange={(e) => setVals({ ...vals, [f.name]: e.target.value })} />
                : <Input id={f.name} type={f.type ?? 'text'} value={value(f)} onChange={(e) => setVals({ ...vals, [f.name]: e.target.value })} />}
              {errs[f.name] && <p className="text-xs text-destructive">{errs[f.name]}</p>}
            </div>
          ))}
        </div>
        <DialogFooter><Button className="rounded-full" onClick={save}>{submit}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
