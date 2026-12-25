import { motion } from 'framer-motion';
import { CheckCircle2, Circle, Printer, ShieldAlert, Loader } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { cn } from '@project/components/lib/utils';
import Logo from '../../components/Logo';
import { StatusBadge } from '../../components/Status';
import { fadeUp, stagger } from '../../components/Motion';
import { usePrep } from './usePrep';
import { fmtDate, fmtMoney } from '../../lib/format';
import type { Assessment } from '../../lib/types';
import { useApp } from '../../store/AppStore';

export default function SummaryView({ latest }: { latest?: Assessment }) {
  const { t, user, expenses, locale } = useApp();
  const { summary } = usePrep();
  const total = expenses.filter((e) => e.userId === user?.id).reduce((s, e) => s + e.amount, 0);
  const ready = summary.stagesDone === 7;
  const readiness = ready ? t('sum.ready') : summary.done > 0 ? t('sum.inProgress') : t('sum.notStarted');
  const farmName = latest?.input.farmName || user?.farmName || '—';
  const area = latest ? `${latest.input.landArea} ${t(`c.${latest.input.unit}`)}` : user?.landArea ? `${user.landArea} ${t(`c.${user.landUnit ?? 'acre'}`)}` : '—';

  const stats = [
    { k: 'sum.stagesDone', v: `${summary.stagesDone} / 7` },
    { k: 'sum.pending', v: String(summary.pending) },
    { k: 'sum.expenses', v: fmtMoney(total, locale) },
    { k: 'sum.readiness', v: readiness },
  ];

  return (
    <div className="print-area">
      <div className="no-print mb-4 flex justify-end">
        <Button variant="outline" className="rounded-full bg-background/50" onClick={() => window.print()}><Printer className="mr-2 h-4 w-4" />{t('sum.print')}</Button>
      </div>
      <div className="glass rounded-[2rem] p-5 md:p-8 print:rounded-none print:border-0 print:bg-white print:p-0 print:shadow-none">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-4">
          <div>
            <Logo />
            <h2 className="mt-3 text-xl font-semibold">{t('sum.report')}</h2>
            <p className="text-xs text-muted-foreground">{t('sum.generated', { date: fmtDate(new Date().toISOString(), locale) })}</p>
          </div>
          {latest && <StatusBadge status={latest.result.status} />}
        </div>

        <motion.div variants={stagger} initial="hidden" animate="show" className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {stats.map((s) => (
            <motion.div key={s.k} variants={fadeUp} className={cn('rounded-2xl border border-border/60 bg-background/50 p-4', s.k === 'sum.readiness' && ready && 'border-secondary/50 bg-secondary/10')}>
              <div className="text-xs text-muted-foreground">{t(s.k)}</div>
              <div className="mt-1 text-lg font-semibold">{s.v}</div>
            </motion.div>
          ))}
        </motion.div>

        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <div>
            <h3 className="mb-3 text-sm font-semibold">{t('sum.farmDetails')}</h3>
            <dl className="space-y-2 text-sm">
              {[
                [t('sum.owner'), user?.name ?? '—'],
                [t('prep.farm'), farmName],
                [t('soil.farm'), [user?.village, user?.district, user?.state].filter(Boolean).join(', ') || '—'],
                [t('prep.area'), area],
                [t('prep.soilType'), latest?.input.soilType ? t(`soil.t.${latest.input.soilType}`) : t('ov.notAssessed')],
                [t('sum.completionDate'), summary.completedOn ? fmtDate(summary.completedOn, locale) : t('sum.notYet')],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3 border-b border-dashed border-border/60 pb-2"><dt className="text-muted-foreground">{k}</dt><dd className="text-right font-medium">{v}</dd></div>
              ))}
            </dl>
          </div>
          <div>
            <h3 className="mb-3 text-sm font-semibold">{t('sum.stages')}</h3>
            <ul className="space-y-2 text-sm">
              {summary.stages.map((s) => (
                <li key={s.stage} className="flex items-center gap-2">
                  {s.state === 'completed' ? <CheckCircle2 className="h-4 w-4 text-secondary" /> : s.state === 'inProgress' ? <Loader className="h-4 w-4 text-clay" /> : <Circle className="h-4 w-4 text-muted-foreground" />}
                  <span className="flex-1">{t(`stage.${s.stage}`)}</span>
                  <span className="text-xs text-muted-foreground">{s.done}/{s.total}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <p className="mt-6 flex items-start gap-2 rounded-2xl bg-accent/15 p-3 text-xs">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-clay" />{t('sum.disclaimer')}
        </p>
      </div>
    </div>
  );
}
