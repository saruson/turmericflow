import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Plus, TrendingUp, TrendingDown, Minus, BellRing, Trash2, Info, BadgeCheck, Sparkles, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Bar, BarChart } from 'recharts';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@project/components/ui/tabs';
import { cn } from '@project/components/lib/utils';
import { PageHeader, stagger } from '../../components/Motion';
import { Panel, Chip, Empty, FormDialog } from '../../components/Kit';
import { useApp } from '../../store/AppStore';
import { useFlow } from '../../store/FlowStore';
import { useLocal } from '../../lib/useLocal';
import { apiFetch } from '../../api/client';
import { pickLang } from '../../i18n';
import { fmtDate, fmtMoney } from '../../lib/format';
import { todayISO, uid } from '../../lib/storage';
import { MARKETS, VARIETIES, marketName, varietyName, priceOn, series, outlook, type PriceAlert } from '../../lib/market';

const SEL = 'h-10 w-full rounded-xl border border-input bg-background/70 px-3 text-sm';

export default function PricesPage() {
  const { user, locale, t, prefs } = useApp();
  const { prices, predictions, refresh } = useFlow();
  const ta = prefs.lang === 'ta';
  const L = (en: string, tamil: string, hi?: string, th?: string) => pickLang(prefs.lang, { en, ta: tamil, hi: hi || en, th: th || en });
  const [marketId, setMarketId] = useState('erode');
  const [varietyId, setVarietyId] = useState('erode-local');
  const [range, setRange] = useState(30);
  const [adding, setAdding] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiOutlook, setAiOutlook] = useState<{ direction: string; predictedModal: number; rationale: string } | null>(null);
  const today = todayISO();
  const recs = prices.list;
  const isExpert = user?.role === 'expert';

  const latestVerified = useMemo(
    () => recs.filter((r) => r.marketId === marketId && r.varietyId === varietyId).sort((a, b) => b.date.localeCompare(a.date))[0],
    [recs, marketId, varietyId],
  );
  const now = priceOn(recs, marketId, varietyId, today);
  const rows = useMemo(() => MARKETS.map((m) => ({ m, p: priceOn(recs, m.id, varietyId, today) })), [recs, varietyId, today]);
  const erodeModal = rows.find((r) => r.m.id === 'erode')?.p.modal ?? 0;
  const top = Math.max(...rows.map((r) => r.p.modal));
  const hist = useMemo(() => series(recs, marketId, varietyId, range), [recs, marketId, varietyId, range]);
  const trend = useMemo(() => outlook(series(recs, marketId, varietyId, 30)), [recs, marketId, varietyId]);
  const anyDemo = hist.some((h) => h.demo) || now.demo;

  const savedPred = useMemo(
    () => predictions.find((p) => p.marketId === marketId && p.varietyId === varietyId) || null,
    [predictions, marketId, varietyId],
  );

  // Best market: net amount after transport
  const [qty, setQty] = useState('10');
  const [rate, setRate] = useState('0.4');
  const [kms, setKms] = useLocal<Record<string, number>>(user ? `km.${user.id}` : null, {});
  const kmOf = (id: string) => kms[id] ?? MARKETS.find((m) => m.id === id)!.km;
  const best = useMemo(() => {
    const q = Math.max(0, Number(qty) || 0), r = Math.max(0, Number(rate) || 0);
    return rows.map(({ m, p }) => {
      const gross = p.modal * q, transport = kmOf(m.id) * r * q;
      return { m, p, gross, transport, net: gross - transport };
    }).sort((a, b) => b.net - a.net);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, qty, rate, kms]);

  // Alerts
  const [alerts, setAlerts] = useLocal<PriceAlert[]>(user ? `alerts.${user.id}` : null, []);
  const [aForm, setAForm] = useState({ marketId: 'erode', varietyId: 'erode-local', dir: 'above' as 'above' | 'below', target: '' });
  const hit = (a: PriceAlert) => { const v = priceOn(recs, a.marketId, a.varietyId, today).modal; return a.dir === 'above' ? v >= a.target : v <= a.target; };
  const triggered = alerts.filter(hit);
  const told = useRef(new Set<string>());
  useEffect(() => {
    triggered.forEach((a) => {
      if (told.current.has(a.id)) return;
      told.current.add(a.id);
      toast(L('Price alert: ', 'விலை எச்சரிக்கை: ', 'मूल्य अलर्ट: ', 'Vilai alert: ') + `${varietyName(a.varietyId, ta)} · ${marketName(a.marketId, ta)} ${a.dir === 'above' ? '≥' : '≤'} ${fmtMoney(a.target, locale)}`);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [triggered.length]);

  const askAiForecast = async () => {
    setAiLoading(true);
    try {
      const res = await apiFetch<{ direction: string; predictedModal: number; rationale: string }>('/api/ai/market-outlook', {
        method: 'POST',
        body: JSON.stringify({
          marketId,
          marketName: marketName(marketId, false),
          varietyId,
          varietyName: varietyName(varietyId, false),
          recentPrices: hist.slice(-14),
          lang: prefs.lang,
        }),
      });
      setAiOutlook(res);
      refresh().catch(() => {});
      toast.success(L('AI price prediction updated (estimate)', 'AI விலை முன்னோட்டம் புதுப்பிக்கப்பட்டது', 'AI मूल्य अनुमान अपडेट हुआ', 'AI vilai kanippu update aachu'));
    } catch (err: any) {
      toast.error(err?.data?.error || err?.message || 'AI forecast unavailable');
    } finally {
      setAiLoading(false);
    }
  };

  const pickers = (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="space-y-1.5"><Label>{L('Market', 'சந்தை', 'मंडी / बाज़ार', 'Sandhai (Market)')}</Label>
        <select className={SEL} value={marketId} onChange={(e) => { setMarketId(e.target.value); setAiOutlook(null); }}>{MARKETS.map((m) => <option key={m.id} value={m.id}>{marketName(m.id, ta)} · {m.district}</option>)}</select></div>
      <div className="space-y-1.5"><Label>{L('Turmeric variety', 'மஞ்சள் வகை', 'हल्दी किस्म', 'Manjal vagai')}</Label>
        <select className={SEL} value={varietyId} onChange={(e) => { setVarietyId(e.target.value); setAiOutlook(null); }}>{VARIETIES.map((v) => <option key={v.id} value={v.id}>{varietyName(v.id, ta)}</option>)}</select></div>
    </div>
  );

  const badge = (p: { demo?: boolean }) => p.demo
    ? <Chip tone="muted">{L('Reference / Demo', 'குறிப்பு / மாதிரி', 'संदर्भ / डेमो', 'Demo / Reference')}</Chip>
    : <Chip tone="green"><BadgeCheck className="mr-1 h-3 w-3" />{L('Verified entry', 'சரிபார்க்கப்பட்டது', 'सत्यापित भाव', 'Verified')}</Chip>;

  const activePrediction = aiOutlook || (savedPred ? { direction: savedPred.direction, predictedModal: savedPred.predictedModal, rationale: savedPred.rationale || '' } : null);

  return (
    <div>
      <PageHeader title={t('nav.prices')} subtitle={L('Know actual prices separately from AI trend estimates.', 'சரிபார்த்த விலைகளையும் AI போக்கு மதிப்பீட்டையும் தனித்தனியாகப் பாருங்கள்.', 'वास्तविक बाज़ार भाव और AI मूल्य अनुमान अलग-अलग देखें।', 'Verified vilai & AI kanippai thanithaniyaa paaru.')}
        action={isExpert ? <Button className="rounded-full" onClick={() => setAdding(true)}><Plus className="mr-1 h-4 w-4" />{L('Add verified price', 'சரிபார்த்த விலையைச் சேர்', 'सत्यापित भाव जोड़ें', 'Verified vilai serkku')}</Button> : undefined} />

      {anyDemo && (
        <div className="mb-4 flex items-start gap-2 rounded-2xl border border-accent/40 bg-accent/15 p-3 text-sm">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-clay" />
          <span>{L(
            `Live prices are shown only when entered by the Agriculture Department (AGMARKNET / e-NAM / Erode Market Committee). ${latestVerified ? `Last verified update: ${fmtDate(latestVerified.date, locale)}.` : 'Entries marked Reference/Demo are baseline illustrations, never live prices.'}`,
            `வேளாண் துறை (AGMARKNET / e-NAM) உள்ளிட்ட சரிபார்த்த விலைகள் மட்டுமே நேரடி விலைகள். ${latestVerified ? `கடைசி புதுப்பிப்பு: ${fmtDate(latestVerified.date, locale)}.` : 'மாதிரி தரவு நேரடி விலை அல்ல.'}`,
            `लाइव भाव केवल कृषि विभाग द्वारा दर्ज होने पर दिखते हैं। ${latestVerified ? `अंतिम अपडेट: ${fmtDate(latestVerified.date, locale)}।` : 'डेमो मूल्य वास्तविक लाइव भाव नहीं हैं।'}`,
            `Agri Dept podura vilai mattume live price. ${latestVerified ? `Kadaisi update: ${fmtDate(latestVerified.date, locale)}.` : 'Demo data live price illai.'}`,
          )}</span>
        </div>
      )}

      {triggered.length > 0 && (
        <div className="mb-4 flex items-center gap-2 rounded-2xl border border-secondary/40 bg-secondary/15 p-3 text-sm font-medium">
          <BellRing className="h-4 w-4 text-secondary" />{L(`${triggered.length} price alert(s) reached your target.`, `${triggered.length} விலை எச்சரிக்கை இலக்கை எட்டியது.`, `${triggered.length} मूल्य अलर्ट लक्ष्य पर पहुँचे।`, `${triggered.length} vilai alert target-ai ettiduchu.`)}
        </div>
      )}

      <Tabs defaultValue="today">
        <TabsList className="mb-4 flex h-auto flex-wrap justify-start gap-1 rounded-2xl bg-muted/60 p-1">
          {[
            ['today', L("Today's price", 'இன்றைய விலை', 'आज का भाव', 'Innikku vilai')],
            ['compare', L('Compare markets', 'சந்தை ஒப்பீடு', 'बाज़ार तुलना', 'Sandhai oppidu')],
            ['history', L('History & AI Forecast', 'வரலாறு & AI கணிப்பு', 'इतिहास और AI अनुमान', 'History & AI')],
            ['best', L('Best market', 'சிறந்த சந்தை', 'सर्वोत्तम मंडी', 'Best market')],
            ['alerts', L('Alerts', 'எச்சரிக்கைகள்', 'अलर्ट', 'Alerts')],
          ].map(([v, l]) => <TabsTrigger key={v} value={v} className="rounded-xl">{l}</TabsTrigger>)}
        </TabsList>

        <TabsContent value="today">
          <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-4">
            <Panel>{pickers}</Panel>
            <Panel title={`${marketName(marketId, ta)} · ${varietyName(varietyId, ta)}`} action={badge(now)}>
              <div className="grid gap-3 sm:grid-cols-3">
                {([[L('Minimum price', 'குறைந்தபட்ச விலை', 'न्यूनतम भाव', 'Kammi vilai'), now.min], [L('Modal price', 'பொதுவான விலை', 'मॉडल भाव', 'Modal vilai'), now.modal], [L('Maximum price', 'அதிகபட்ச விலை', 'अधिकतम भाव', 'Adhiga vilai'), now.max]] as const).map(([l, v], i) => (
                  <div key={l} className={cn('rounded-2xl p-4', i === 1 ? 'bg-primary/10 ring-1 ring-primary/30' : 'bg-background/50')}>
                    <div className="text-xs text-muted-foreground">{l}</div>
                    <div className="mt-1 text-2xl font-bold">{fmtMoney(v, locale)}</div>
                    <div className="text-xs text-muted-foreground">{L('per quintal', 'ஒரு குவிண்டால்', 'प्रति क्विंटल', 'quintal')} · {fmtMoney(v / 100, locale)}/kg</div>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-xs text-muted-foreground">{L('Date', 'தேதி', 'तिथि', 'Thethi')}: {fmtDate(now.date, locale)} · {L('Source', 'ஆதாரம்', 'स्रोत', 'Source')}: {now.source}</p>
            </Panel>
          </motion.div>
        </TabsContent>

        <TabsContent value="compare">
          <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-4">
            <Panel><div className="space-y-1.5 sm:max-w-sm"><Label>{L('Turmeric variety', 'மஞ்சள் வகை', 'हल्दी किस्म', 'Manjal vagai')}</Label>
              <select className={SEL} value={varietyId} onChange={(e) => setVarietyId(e.target.value)}>{VARIETIES.map((v) => <option key={v.id} value={v.id}>{varietyName(v.id, ta)}</option>)}</select></div></Panel>
            <Panel title={L('Modal price by market (₹/quintal)', 'சந்தை வாரியான பொதுவான விலை', 'मंडी अनुसार मॉडल भाव', 'Sandhai vilai oppidu')}>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={rows.map((r) => ({ name: marketName(r.m.id, ta).replace(' Regulated Market', ''), modal: r.p.modal }))}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} angle={-25} textAnchor="end" height={60} />
                    <YAxis tick={{ fontSize: 11 }} domain={['auto', 'auto']} width={52} />
                    <Tooltip formatter={(v: number) => fmtMoney(v, locale)} />
                    <Bar dataKey="modal" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Panel>
            <Panel>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="text-left text-xs text-muted-foreground"><th className="pb-2">Market</th><th className="pb-2">Min</th><th className="pb-2">Modal</th><th className="pb-2">Max</th><th className="pb-2">vs Erode</th><th /></tr></thead>
                  <tbody>{rows.map(({ m, p }) => (
                    <tr key={m.id} className="border-t border-border/50">
                      <td className="py-2 font-medium">{marketName(m.id, ta)}{p.modal === top && <Chip tone="gold">Highest</Chip>}</td>
                      <td>{fmtMoney(p.min, locale)}</td><td className="font-semibold">{fmtMoney(p.modal, locale)}</td><td>{fmtMoney(p.max, locale)}</td>
                      <td className={cn(p.modal - erodeModal >= 0 ? 'text-secondary' : 'text-destructive')}>{m.id === 'erode' ? '—' : `${p.modal - erodeModal >= 0 ? '+' : ''}${fmtMoney(p.modal - erodeModal, locale)}`}</td>
                      <td>{badge(p)}</td>
                    </tr>))}</tbody>
                </table>
              </div>
            </Panel>
          </motion.div>
        </TabsContent>

        <TabsContent value="history">
          <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-4">
            <Panel>{pickers}</Panel>
            <Panel title={L('Modal price history', 'விலை வரலாறு', 'मूल्य इतिहास', 'Vilai varalaaru')} action={
              <div className="flex gap-1">{([[7, '7d'], [30, '30d'], [90, '3m'], [365, '1y']] as const).map(([d, l]) => (
                <Button key={d} size="sm" variant={range === d ? 'default' : 'outline'} className="h-8 rounded-full px-3 text-xs" onClick={() => setRange(d)}>{l}</Button>))}</div>}>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={hist.map((h) => ({ ...h, label: fmtDate(h.date, locale, { day: 'numeric', month: 'short' }) }))}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} minTickGap={28} />
                    <YAxis tick={{ fontSize: 11 }} domain={['auto', 'auto']} width={52} />
                    <Tooltip formatter={(v: number) => fmtMoney(v, locale)} />
                    <Line type="monotone" dataKey="modal" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Panel>

            {/* Separate Predicted / AI Outlook Section */}
            <Panel
              title={L('AI Price Prediction (Estimate Only — Separate from Actual Prices)', 'AI விலை முன்னோட்டம் (மதிப்பீடு மட்டுமே)', 'AI मूल्य पूर्वानुमान (केवल अनुमान)', 'AI Price Forecast (Estimate Only)')}
              action={<Button size="sm" className="rounded-full" disabled={aiLoading} onClick={askAiForecast}>{aiLoading ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Sparkles className="mr-1.5 h-3.5 w-3.5" />}Run AI Forecast</Button>}
            >
              {activePrediction && (
                <div className="mb-3 rounded-2xl border border-secondary/30 bg-secondary/10 p-3.5 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">AI 7-Day Estimate: {fmtMoney(activePrediction.predictedModal, locale)}/quintal</span>
                    <Chip tone={activePrediction.direction === 'rising' ? 'green' : activePrediction.direction === 'falling' ? 'red' : 'gold'}>{activePrediction.direction}</Chip>
                  </div>
                  <p className="mt-1.5 text-xs text-muted-foreground">{activePrediction.rationale}</p>
                </div>
              )}
              {trend && (
                <div className="flex items-center gap-3 text-sm">
                  {trend.direction === 'rising' ? <TrendingUp className="h-5 w-5 text-secondary" /> : trend.direction === 'falling' ? <TrendingDown className="h-5 w-5 text-destructive" /> : <Minus className="h-5 w-5 text-muted-foreground" />}
                  <span>Statistical 7-day trend estimate: <b>{fmtMoney(trend.projected, locale)}</b> ({trend.direction}).</span>
                </div>
              )}
              <p className="mt-2 text-xs text-muted-foreground">{L('Predictions are statistical/AI estimates based on historical entries and are NEVER guaranteed market prices.', 'இவை மதிப்பீடுகள் மட்டுமே; உத்தரவாத விலை அல்ல.', 'ये केवल अनुमान हैं, गारंटीकृत मंडी भाव नहीं।', 'Ithu estimate mattume; guarantee vilai illai.')}</p>
            </Panel>
          </motion.div>
        </TabsContent>

        <TabsContent value="best">
          <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-4">
            <Panel title={L('Best market after transport', 'போக்குவரத்துக்குப் பின் சிறந்த சந்தை', 'परिवहन के बाद सर्वोत्तम मंडी', 'Transport-kku pin best market')}>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5"><Label>Variety</Label><select className={SEL} value={varietyId} onChange={(e) => setVarietyId(e.target.value)}>{VARIETIES.map((v) => <option key={v.id} value={v.id}>{varietyName(v.id, ta)}</option>)}</select></div>
                <div className="space-y-1.5"><Label>Quantity (quintals)</Label><Input type="number" min="0" value={qty} onChange={(e) => setQty(e.target.value)} /></div>
                <div className="space-y-1.5"><Label>Transport (₹/quintal/km)</Label><Input type="number" min="0" step="0.05" value={rate} onChange={(e) => setRate(e.target.value)} /></div>
              </div>
            </Panel>
            <Panel>
              <ul className="space-y-2">
                {best.map((b, i) => (
                  <li key={b.m.id} className={cn('flex flex-wrap items-center gap-3 rounded-2xl p-3 text-sm', i === 0 ? 'bg-primary/10 ring-1 ring-primary/30' : 'bg-background/50')}>
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-muted text-xs font-semibold">{i + 1}</span>
                    <div className="min-w-32 flex-1"><div className="font-medium">{marketName(b.m.id, ta)} {i === 0 && <Chip tone="gold">Best</Chip>}</div>
                      <div className="text-xs text-muted-foreground">{fmtMoney(b.p.modal, locale)}/quintal</div></div>
                    <label className="flex items-center gap-1 text-xs text-muted-foreground">km
                      <Input className="h-8 w-20" type="number" min="0" value={kmOf(b.m.id)} onChange={(e) => setKms((c) => ({ ...c, [b.m.id]: Math.max(0, Number(e.target.value) || 0) }))} /></label>
                    <div className="w-28 text-right"><div className="text-xs text-muted-foreground">Net Est.</div><div className="text-lg font-bold">{fmtMoney(b.net, locale)}</div></div>
                  </li>))}
              </ul>
            </Panel>
          </motion.div>
        </TabsContent>

        <TabsContent value="alerts">
          <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-4">
            <Panel title={L('Set a target price', 'இலக்கு விலையை அமை', 'लक्ष्य मूल्य सेट करें', 'Target vilai set pannu')}>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <select className={SEL} value={aForm.marketId} onChange={(e) => setAForm({ ...aForm, marketId: e.target.value })}>{MARKETS.map((m) => <option key={m.id} value={m.id}>{marketName(m.id, ta)}</option>)}</select>
                <select className={SEL} value={aForm.varietyId} onChange={(e) => setAForm({ ...aForm, varietyId: e.target.value })}>{VARIETIES.map((v) => <option key={v.id} value={v.id}>{varietyName(v.id, ta)}</option>)}</select>
                <select className={SEL} value={aForm.dir} onChange={(e) => setAForm({ ...aForm, dir: e.target.value as 'above' | 'below' })}><option value="above">≥ reaches/above</option><option value="below">≤ falls/below</option></select>
                <Input type="number" min="1" placeholder="₹ / quintal" value={aForm.target} onChange={(e) => setAForm({ ...aForm, target: e.target.value })} />
                <Button className="rounded-full" onClick={() => {
                  const target = Number(aForm.target);
                  if (!(target > 0)) return toast.error('Enter a target price above 0');
                  setAlerts((c) => [{ id: uid(), marketId: aForm.marketId, varietyId: aForm.varietyId, dir: aForm.dir, target, createdAt: new Date().toISOString() }, ...c]);
                  setAForm({ ...aForm, target: '' }); toast.success('Alert saved');
                }}><Plus className="mr-1 h-4 w-4" />Add alert</Button>
              </div>
            </Panel>
            <Panel>
              {alerts.length === 0 ? <Empty icon={BellRing} text="No alerts yet." /> : (
                <ul className="space-y-2">{alerts.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-background/50 p-3 text-sm">
                    <div className="flex-1"><div className="font-medium">{varietyName(a.varietyId, ta)} · {marketName(a.marketId, ta)}</div>
                      <div className="text-xs text-muted-foreground">{a.dir === 'above' ? '≥' : '≤'} {fmtMoney(a.target, locale)}</div></div>
                    {hit(a) ? <Chip tone="green">Target reached</Chip> : <Chip>Watching</Chip>}
                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setAlerts((c) => c.filter((x) => x.id !== a.id))}><Trash2 className="h-4 w-4" /></Button>
                  </li>))}</ul>
              )}
            </Panel>
          </motion.div>
        </TabsContent>
      </Tabs>

      <FormDialog open={adding} onOpenChange={setAdding} title={`Verified price: ${marketName(marketId, ta)} · ${varietyName(varietyId, ta)}`} submit="Publish"
        fields={[
          { name: 'date', label: 'Report date', type: 'date', required: true, initial: today },
          { name: 'min', label: 'Minimum (₹/quintal)', type: 'number', required: true },
          { name: 'modal', label: 'Modal (₹/quintal)', type: 'number', required: true },
          { name: 'max', label: 'Maximum (₹/quintal)', type: 'number', required: true },
          { name: 'source', label: 'Source (AGMARKNET, e-NAM…)', required: true, initial: 'AGMARKNET' },
        ]}
        onSubmit={(v) => {
          const min = Number(v.min), modal = Number(v.modal), max = Number(v.max);
          if (!(min <= modal && modal <= max)) return void toast.error('Prices must satisfy minimum ≤ modal ≤ maximum.');
          prices.add({ id: uid(), marketId, varietyId, min, modal, max, date: v.date, source: v.source, manual: true, enteredBy: user?.name ?? '', updatedAt: new Date().toISOString() });
          toast.success('Verified price published to all users');
        }} />
    </div>
  );
}
