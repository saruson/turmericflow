import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FlaskConical, ListChecks, CalendarClock, Wallet, ArrowRight, UserRound, Sparkles, NotebookPen, Loader2 } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { fadeUp, stagger, PageHeader } from '../components/Motion';
import { StatusBadge, Bar } from '../components/Status';
import { prepSummary, isOverdue } from '../lib/prep';
import { addDays, todayISO } from '../lib/storage';
import { fmtDate, fmtMoney, taskTitle } from '../lib/format';
import { apiFetch } from '../api/client';
import { pickLang } from '../i18n';
import { useApp } from '../store/AppStore';
import WorkerPage from './roles/WorkerPage';
import WarehousePage from './roles/WarehousePage';
import TransportPage from './roles/TransportPage';
import MarketPage from './roles/MarketPage';
import AgriPage from './roles/AgriPage';
import { useFlow } from '../store/FlowStore';
import { Chip } from '../components/Kit';
import GrowField from '../components/GrowField';

export default function Overview() {
  const { user } = useApp();
  if (!user) return null;
  if (user.role === 'farmer') return <FarmerOverview />;
  if (user.role === 'worker') return <WorkerPage />;
  if (user.role === 'warehouse') return <WarehousePage />;
  if (user.role === 'transporter') return <TransportPage />;
  if (user.role === 'buyer') return <MarketPage />;
  return <AgriPage />;
}

function Stat({ icon: Icon, label, children }: { icon: typeof Wallet; label: string; children: React.ReactNode }) {
  return (
    <motion.div variants={fadeUp} className="glass lift rounded-3xl p-5">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-2xl bg-accent/25 text-clay"><Icon className="h-5 w-5" /></div>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 text-xl font-semibold">{children}</div>
    </motion.div>
  );
}

function FarmerOverview() {
  const { user, t, prefs, locale, tasks, assessments, expenses, ensureTasks, online } = useApp();
  const [aiBrief, setAiBrief] = useState<{ headline?: string; nextBestAction?: string; cards?: { area: string; status: string; advice: string }[]; disclaimer?: string } | null>(null);
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);

  useEffect(() => { if (user) ensureTasks(user.id); }, [user, ensureTasks]);
  const mine = useMemo(() => tasks.filter((x) => x.userId === user?.id), [tasks, user]);
  const sum = useMemo(() => prepSummary(mine), [mine]);
  const latest = useMemo(() => assessments.filter((a) => a.userId === user?.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0], [assessments, user]);
  const spend = expenses.filter((e) => e.userId === user?.id).reduce((s, e) => s + e.amount, 0);
  const weekEnd = addDays(todayISO(), 7);
  const dueWeek = mine.filter((x) => x.status !== 'done' && x.due <= weekEnd).length;
  const upcoming = mine.filter((x) => x.status !== 'done').sort((a, b) => a.due.localeCompare(b.due)).slice(0, 5);

  const loadAiBrief = () => {
    if (!online || !user) return;
    setLoadingAi(true);
    apiFetch<{ aiConfigured: boolean; brief?: any }>(`/api/ai/assistant-brief?lang=${prefs.lang}`)
      .then((res) => {
        setAiConfigured(res.aiConfigured);
        if (res.brief) setAiBrief(res.brief);
      })
      .catch(() => {})
      .finally(() => setLoadingAi(false));
  };

  useEffect(() => {
    loadAiBrief();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, prefs.lang, online]);

  if (!user) return null;

  return (
    <div>
      <PageHeader title={t('ov.greeting', { name: user.name.split(' ')[0] })} subtitle={[user.farmName, [user.district, user.state].filter(Boolean).join(', ')].filter(Boolean).join(' · ')} />
      <GrowField pct={sum.pct} label={t('ov.prep')} />
      {(!user.farmName || !user.landArea) && (
        <div className="glass mb-6 flex flex-col gap-3 rounded-3xl border-l-4 border-l-accent p-4 sm:flex-row sm:items-center">
          <UserRound className="h-5 w-5 text-clay" />
          <p className="flex-1 text-sm">{t('ov.profileBanner')}</p>
          <Button asChild size="sm" className="rounded-full"><Link to="/app/profile?edit=1">{t('ov.completeProfile')}</Link></Button>
        </div>
      )}
      <motion.div variants={stagger} initial="hidden" animate="show" className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        <Stat icon={FlaskConical} label={t('ov.soilStatus')}>{latest ? <StatusBadge status={latest.result.status} className="text-sm" /> : <span className="text-base text-muted-foreground">{t('ov.notAssessed')}</span>}</Stat>
        <Stat icon={ListChecks} label={t('ov.prep')}>{sum.pct}%<Bar value={sum.pct} className="mt-2" color="bg-secondary" /></Stat>
        <Stat icon={CalendarClock} label={t('ov.dueWeek')}>{dueWeek}</Stat>
        <Stat icon={Wallet} label={t('ov.spend')}>{fmtMoney(spend, locale)}</Stat>
      </motion.div>

      {/* Phase 8: Intelligent Farming Assistant */}
      <div className="glass mt-6 rounded-3xl p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-semibold">
            <Sparkles className="h-4 w-4 text-clay" />
            <span>{pickLang(prefs.lang, { en: 'AI Farming Assistant', ta: 'AI விவசாய உதவியாளர்', hi: 'AI कृषि सहायक', th: 'AI Vivasaya Udhaviyalar' })}</span>
          </div>
          <Button size="sm" variant="outline" className="rounded-full" disabled={loadingAi || !online} onClick={loadAiBrief}>
            {loadingAi && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
            {pickLang(prefs.lang, { en: 'Refresh Insights', ta: 'புதுப்பி', hi: 'रिफ्रेश करें', th: 'Refresh' })}
          </Button>
        </div>
        {aiBrief ? (
          <div className="space-y-3">
            {aiBrief.headline && <p className="text-sm font-medium">{aiBrief.headline}</p>}
            {aiBrief.nextBestAction && (
              <div className="rounded-2xl bg-secondary/15 p-3 text-xs font-medium text-secondary">
                {aiBrief.nextBestAction}
              </div>
            )}
            {aiBrief.cards && aiBrief.cards.length > 0 && (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {aiBrief.cards.slice(0, 6).map((c, idx) => (
                  <div key={idx} className="rounded-2xl bg-background/55 p-3 text-xs">
                    <div className="mb-1 flex items-center justify-between font-semibold">
                      <span>{c.area}</span>
                      <Chip tone={c.status === 'good' ? 'green' : c.status === 'attention' ? 'gold' : 'muted'}>{c.status.replace('_', ' ')}</Chip>
                    </div>
                    <p className="text-muted-foreground">{c.advice}</p>
                  </div>
                ))}
              </div>
            )}
            {aiBrief.disclaimer && <p className="text-[11px] text-muted-foreground">{aiBrief.disclaimer}</p>}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            {aiConfigured === false
              ? pickLang(prefs.lang, {
                  en: 'Add GEMINI_API_KEY in backend/.env to enable personalized AI farm insights from your soil, irrigation, fertilizer and crop health logs.',
                  ta: 'உங்கள் பண்ணை தரவின் அடிப்படையில் AI ஆலோசனைகளைப் பெற backend/.env-ல் GEMINI_API_KEY சேர்க்கவும்.',
                  hi: 'अपने खेत के डेटा के आधार पर AI सुझाव पाने के लिए backend/.env में GEMINI_API_KEY जोड़ें।',
                  th: 'Personal AI insights paarkka backend/.env-la GEMINI_API_KEY podunga.',
                })
              : pickLang(prefs.lang, {
                  en: 'Insights appear from your saved soil report, plantings, irrigation, fertilizer and crop health logs.',
                  ta: 'உங்கள் மண் அறிக்கை, நடவு, நீர்ப்பாசனம் மற்றும் உரப் பதிவுகளிலிருந்து ஆலோசனைகள் காட்டப்படும்.',
                  hi: 'आपकी मिट्टी रिपोर्ट, बुवाई, सिंचाई और उर्वरक रिकॉर्ड से सुझाव तैयार होते हैं।',
                  th: 'Unga mann report, nadavu, thanni, uram pathivugalilirunthu advice varum.',
                })}
          </p>
        )}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-5">
        <div className="glass rounded-3xl p-5 lg:col-span-3">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-semibold">{t('ov.upcoming')}</h2>
            <Link to="/app/prep" className="text-sm font-medium text-secondary hover:underline">{t('ov.openChecklist')}</Link>
          </div>
          {upcoming.length === 0 ? <p className="text-sm text-muted-foreground">{t('ov.noUpcoming')}</p> : (
            <ul className="space-y-2">
              {upcoming.map((x) => (
                <li key={x.id} className="flex items-center gap-3 rounded-2xl bg-background/50 px-3 py-2.5 text-sm">
                  <span className={`h-2 w-2 rounded-full ${isOverdue(x) ? 'bg-destructive' : 'bg-gold'}`} />
                  <span className="min-w-0 flex-1 truncate">{taskTitle(x, t)}</span>
                  <span className={`text-xs ${isOverdue(x) ? 'font-semibold text-destructive' : 'text-muted-foreground'}`}>{fmtDate(x.due, locale, { day: 'numeric', month: 'short' })}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="space-y-4 lg:col-span-2">
          <div className="glass rounded-3xl p-5">
            <h2 className="mb-3 font-semibold">{t('ov.quick')}</h2>
            <div className="flex flex-col gap-2">
              <Button asChild className="h-11 justify-between rounded-full"><Link to="/app/soil/new">{t('ov.newAssessment')} <ArrowRight className="h-4 w-4" /></Link></Button>
              <Button asChild variant="outline" className="h-11 justify-between rounded-full bg-background/50"><Link to="/app/diary"><span className="flex items-center gap-2"><NotebookPen className="h-4 w-4" />{t('nav.diary')}</span> <ArrowRight className="h-4 w-4" /></Link></Button>
              <Button asChild variant="outline" className="h-11 justify-between rounded-full bg-background/50"><Link to="/app/prep">{t('ov.openChecklist')} <ArrowRight className="h-4 w-4" /></Link></Button>
            </div>
          </div>
          <Advisories />
          <div className="glass rounded-3xl p-5">
            <h2 className="mb-3 font-semibold">{t('ov.progressChart')}</h2>
            <div className="space-y-2.5">
              {sum.stages.map((s) => (
                <div key={s.stage} className="text-xs">
                  <div className="mb-1 flex justify-between"><span className="truncate">{t(`stage.${s.stage}`)}</span><span className="text-muted-foreground">{s.done}/{s.total}</span></div>
                  <Bar value={s.total ? (s.done / s.total) * 100 : 0} className="h-1.5" color={s.state === 'completed' ? 'bg-secondary' : 'bg-gold'} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Advisories() {
  const { advisories } = useFlow();
  const { prefs } = useApp();
  if (!advisories.list.length) return null;
  return (
    <div className="glass rounded-3xl p-5">
      <h2 className="mb-3 font-semibold">{pickLang(prefs.lang, { en: 'From Agri Department', ta: 'வேளாண் துறையிலிருந்து', hi: 'कृषि विभाग की सूचनाएं', th: 'Agri Department-lirunthu' })}</h2>
      <ul className="space-y-2 text-sm">
        {advisories.list.slice(0, 3).map((a) => (
          <li key={a.id} className="rounded-2xl bg-background/50 p-3">
            <Chip tone={a.kind === 'scheme' ? 'green' : 'gold'}>{a.kind === 'scheme' ? 'Scheme' : 'Advisory'}</Chip>
            <div className="mt-1 font-medium">{a.title}</div>
            <div className="text-xs text-muted-foreground">{a.body}</div>
          </li>
        ))}
      </ul>
    </div>
  );
}
