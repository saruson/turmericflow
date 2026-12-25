import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Home, Ruler, Layers, BadgeCheck, Gauge, CalendarRange, Flag } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@project/components/ui/tabs';
import { PageHeader, fadeUp, stagger } from '../../components/Motion';
import { Bar, StatusBadge } from '../../components/Status';
import StagesView from './StagesView';
import CalendarView from './CalendarView';
import CostsView from './CostsView';
import SummaryView from './SummaryView';
import { usePrep } from './usePrep';
import { fmtDate } from '../../lib/format';
import { useApp } from '../../store/AppStore';

const TABS = ['stages', 'calendar', 'costs', 'summary'] as const;

export default function PrepPage() {
  const { t, user, assessments, locale } = useApp();
  const { summary } = usePrep();
  const [params, setParams] = useSearchParams();
  const tab = TABS.includes(params.get('tab') as (typeof TABS)[number]) ? (params.get('tab') as string) : 'stages';
  const latest = useMemo(() => assessments.filter((a) => a.userId === user?.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0], [assessments, user]);

  const area = latest ? `${latest.input.landArea} ${t(`c.${latest.input.unit}`)}` : user?.landArea ? `${user.landArea} ${t(`c.${user.landUnit ?? 'acre'}`)}` : '—';
  const cards = [
    { icon: Home, label: t('prep.farm'), value: latest?.input.farmName || user?.farmName || '—' },
    { icon: Ruler, label: t('prep.area'), value: area },
    { icon: Layers, label: t('prep.soilType'), value: latest?.input.soilType ? t(`soil.t.${latest.input.soilType}`) : t('ov.notAssessed') },
    { icon: BadgeCheck, label: t('prep.suit'), value: latest ? <StatusBadge status={latest.result.status} /> : t('ov.notAssessed') },
    { icon: Gauge, label: t('prep.completion'), value: <span>{summary.pct}%<Bar value={summary.pct} className="mt-1.5 h-1.5" color="bg-secondary" /></span> },
    { icon: CalendarRange, label: t('prep.timeline'), value: summary.finish ? fmtDate(summary.finish, locale) : '—' },
    { icon: Flag, label: t('prep.current'), value: summary.current ? t(`stage.${summary.current}`) : t('prep.allDone') },
  ];

  return (
    <div>
      <div className="no-print">
        <PageHeader title={t('prep.title')} subtitle={t('prep.subtitle')} />
        <motion.div variants={stagger} initial="hidden" animate="show" className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
          {cards.map(({ icon: Icon, label, value }) => (
            <motion.div key={label} variants={fadeUp} className="glass rounded-2xl p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground"><Icon className="h-3.5 w-3.5 text-clay" />{label}</div>
              <div className="mt-1 text-sm font-semibold">{value}</div>
            </motion.div>
          ))}
        </motion.div>
      </div>
      <Tabs value={tab} onValueChange={(v) => setParams({ tab: v }, { replace: true })}>
        <TabsList className="no-print glass mb-4 h-auto flex-wrap rounded-full p-1">
          {TABS.map((k) => (
            <TabsTrigger key={k} value={k} className="rounded-full px-4 py-1.5 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">{t(`prep.tab.${k}`)}</TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="stages"><StagesView /></TabsContent>
        <TabsContent value="calendar"><CalendarView /></TabsContent>
        <TabsContent value="costs"><CostsView /></TabsContent>
        <TabsContent value="summary"><SummaryView latest={latest} /></TabsContent>
      </Tabs>
    </div>
  );
}
