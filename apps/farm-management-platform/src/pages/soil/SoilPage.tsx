import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Eye, FlaskConical, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@project/components/ui/alert-dialog';
import { PageHeader, fadeUp, stagger } from '../../components/Motion';
import { StatusBadge } from '../../components/Status';
import { fmtDate } from '../../lib/format';
import { useApp } from '../../store/AppStore';

export default function SoilPage() {
  const { t, user, assessments, setAssessments, locale } = useApp();
  const nav = useNavigate();
  const [del, setDel] = useState<string | null>(null);
  const mine = useMemo(() => assessments.filter((a) => a.userId === user?.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [assessments, user]);

  return (
    <div>
      <PageHeader
        title={t('soil.title')}
        subtitle={t('soil.subtitle')}
        action={<Button asChild className="rounded-full"><Link to="/app/soil/new"><Plus className="mr-1 h-4 w-4" />{t('soil.new')}</Link></Button>}
      />
      <div className="glass rounded-[2rem] p-4 md:p-6">
        <h2 className="mb-4 font-semibold">{t('soil.history')}</h2>
        {mine.length === 0 ? (
          <div className="flex flex-col items-center py-12 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/25 text-clay"><FlaskConical className="h-6 w-6" /></div>
            <p className="mt-3 text-sm text-muted-foreground">{t('soil.historyEmpty')}</p>
            <Button asChild className="mt-4 rounded-full"><Link to="/app/soil/new">{t('soil.new')}</Link></Button>
          </div>
        ) : (
          <motion.ul variants={stagger} initial="hidden" animate="show" className="divide-y divide-border/60">
            <li className="hidden grid-cols-[1fr_1.4fr_1fr_1.2fr_auto] gap-4 px-2 pb-2 text-xs font-medium text-muted-foreground md:grid">
              <span>{t('soil.date')}</span><span>{t('soil.farm')}</span><span>{t('soil.type')}</span><span>{t('soil.status')}</span><span className="w-20" />
            </li>
            {mine.map((a) => (
              <motion.li key={a.id} variants={fadeUp} className="grid grid-cols-2 items-center gap-2 rounded-2xl px-2 py-3 transition-colors hover:bg-background/50 md:grid-cols-[1fr_1.4fr_1fr_1.2fr_auto] md:gap-4">
                <span className="text-sm text-muted-foreground">{fmtDate(a.createdAt, locale)}</span>
                <span className="truncate text-right font-medium md:text-left">{a.input.farmName}</span>
                <span className="text-sm">{a.input.soilType ? t(`soil.t.${a.input.soilType}`) : '—'}</span>
                <span className="text-right md:text-left"><StatusBadge status={a.result.status} /></span>
                <span className="col-span-2 flex justify-end gap-1 md:col-span-1">
                  <Button size="sm" variant="ghost" className="rounded-full" onClick={() => nav(`/app/soil/${a.id}`)}><Eye className="mr-1 h-4 w-4" />{t('c.view')}</Button>
                  <Button size="icon" variant="ghost" className="h-8 w-8 rounded-full text-destructive" onClick={() => setDel(a.id)} aria-label={t('c.delete')}><Trash2 className="h-4 w-4" /></Button>
                </span>
              </motion.li>
            ))}
          </motion.ul>
        )}
      </div>
      <AlertDialog open={!!del} onOpenChange={(o) => !o && setDel(null)}>
        <AlertDialogContent className="glass-strong rounded-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle>{t('soil.deleteConfirm')}</AlertDialogTitle>
            <AlertDialogDescription>{t('soil.deleteDesc')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full">{t('c.cancel')}</AlertDialogCancel>
            <AlertDialogAction className="rounded-full bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => { setAssessments((l) => l.filter((x) => x.id !== del)); setDel(null); toast(t('soil.deleted')); }}>
              {t('c.delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
