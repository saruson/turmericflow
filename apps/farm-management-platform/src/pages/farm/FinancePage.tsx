import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Plus, Trash2, Wallet, ExternalLink, Download, Info, Landmark, Calculator } from 'lucide-react';
import { toast } from 'sonner';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@project/components/ui/tabs';
import { cn } from '@project/components/lib/utils';
import { PageHeader, stagger } from '../../components/Motion';
import { Panel, Chip, Empty, FormDialog } from '../../components/Kit';
import { Bar } from '../../components/Status';
import { useApp } from '../../store/AppStore';
import { useFlow } from '../../store/FlowStore';
import { useLocal } from '../../lib/useLocal';
import { apiFetch } from '../../api/client';
import { pickLang } from '../../i18n';
import { enqueueOfflineItem } from '../../lib/offline';
import { fmtDate, fmtMoney } from '../../lib/format';
import { todayISO, uid } from '../../lib/storage';
import { priceOn } from '../../lib/market';
import { BUDGET_PER_ACRE, CATS, SCHEMES, catName, interestEstimate, loanOutstanding, loanPaid, netIncome, type FarmExpense, type FarmIncome, type Loan, type Pay, type SchemeStatus } from '../../lib/finance';

const SEL = 'h-10 w-full rounded-xl border border-input bg-background/70 px-3 text-sm';
const COLORS = ['#b45309', '#65a30d', '#d97706', '#0f766e', '#7c3aed', '#0284c7', '#be123c', '#a16207', '#475569', '#059669', '#9ca3af'];

export default function FinancePage() {
  const { user, locale, t, prefs, expenses: prepExpenses, online, refreshPendingSync } = useApp();
  const { crops, lots, prices, advisories } = useFlow();
  const ta = prefs.lang === 'ta';
  const L = (en: string, tamil: string, hi?: string, th?: string) => pickLang(prefs.lang, { en, ta: tamil, hi: hi || en, th: th || en });
  const k = (name: string) => (user ? `fin.${name}.${user.id}` : null);
  const [exps, setExps] = useLocal<FarmExpense[]>(k('exp'), []);
  const [incs, setIncs] = useLocal<FarmIncome[]>(k('inc'), []);
  const [loans, setLoans] = useLocal<Loan[]>(k('loan'), []);
  const [rates, setRates] = useLocal<Record<string, number>>(k('rates'), BUDGET_PER_ACRE);
  const [acresRaw, setAcresRaw] = useLocal<number>(k('acres'), 0);
  const [schemeSt, setSchemeSt] = useLocal<Record<string, SchemeStatus>>(k('schemes'), {});
  const [expOpen, setExpOpen] = useState(false);
  const [incOpen, setIncOpen] = useState(false);
  const [loanOpen, setLoanOpen] = useState(false);
  const [payFor, setPayFor] = useState<Loan | null>(null);
  const [ef, setEf] = useState({ category: 'labour', amount: '', note: '', date: todayISO(), pay: 'cash' as Pay });

  // User-provided assumptions for Estimated Profit Calculator (Phase 6H / Phase 11)
  const [estDryYieldPerAcreKg, setEstDryYieldPerAcreKg] = useState('2000');
  const [estPricePerKg, setEstPricePerKg] = useState('145');

  // Hydrate MySQL finance records
  useEffect(() => {
    if (!user || !online) return;
    apiFetch<{ records: any[] }>('/api/farmer/finance')
      .then((res) => {
        const recs = res.records || [];
        const dbExps: FarmExpense[] = recs
          .filter((r) => r.record_type === 'expense')
          .map((r) => ({
            id: r.id,
            date: String(r.record_date).slice(0, 10),
            category: r.category,
            amount: Number(r.amount),
            note: r.note || '',
            pay: (r.payment_method || 'cash') as Pay,
          }));
        const dbIncs: FarmIncome[] = recs
          .filter((r) => r.record_type === 'income')
          .map((r) => {
            const m = typeof r.metadata_json === 'string' ? JSON.parse(r.metadata_json || '{}') : (r.metadata_json || {});
            return {
              id: r.id,
              date: String(r.record_date).slice(0, 10),
              qtyKg: Number(m.qtyKg || 0),
              pricePerKg: Number(m.pricePerKg || 0),
              transport: Number(m.transport || 0),
              commission: Number(m.commission || 0),
              buyer: m.buyer || '',
              note: r.note || '',
              lotId: m.lotId,
            };
          });
        if (dbExps.length) setExps(dbExps);
        if (dbIncs.length) setIncs(dbIncs);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, online]);

  const mineCrops = crops.list.filter((c) => c.userId === user?.id);
  const acres = acresRaw > 0 ? acresRaw : mineCrops.reduce((s, c) => s + c.area, 0) || user?.landArea || 1;
  const prepSpend = prepExpenses.filter((e) => e.userId === user?.id).reduce((s, e) => s + e.amount, 0);

  const byCat = useMemo(() => {
    const m: Record<string, number> = {};
    exps.forEach((e) => { m[e.category] = (m[e.category] ?? 0) + e.amount; });
    if (prepSpend && !exps.some((e) => e.category === 'clearing')) m.land = (m.land ?? 0) + prepSpend;
    return m;
  }, [exps, prepSpend]);

  const cultivation = Object.values(byCat).reduce((s, v) => s + v, 0);
  const gross = incs.reduce((s, i) => s + i.qtyKg * i.pricePerKg, 0);
  const sellCharges = incs.reduce((s, i) => s + i.transport + i.commission, 0);
  const totalExp = cultivation + sellCharges;
  const profit = gross - totalExp;
  const soldKg = incs.reduce((s, i) => s + i.qtyKg, 0);
  const outstanding = loans.reduce((s, l) => s + loanOutstanding(l), 0);
  const budgetTotal = Object.values(rates).reduce((s, v) => s + v, 0) * acres;
  const costPerAcre = totalExp / Math.max(0.1, acres);
  const estRevenue = Number(estDryYieldPerAcreKg || 0) * acres * Number(estPricePerKg || 0);
  const estProfit = estRevenue - Math.max(totalExp, budgetTotal);

  const pie = CATS.map((c, i) => ({ name: catName(c.id, prefs.lang), value: byCat[c.id] ?? 0, fill: COLORS[i % COLORS.length] })).filter((x) => x.value > 0);
  const erodeKg = priceOn(prices.list, 'erode', 'erode-local', todayISO());
  const importable = lots.list.filter((l) => l.farmerId === user?.id && l.listing === 'sold' && l.soldPrice && !incs.some((i) => i.lotId === l.id));

  const saveExpense = async () => {
    const amount = Number(ef.amount);
    if (!(amount > 0)) return toast.error(L('Enter an amount above 0', '0-க்கு மேல் தொகையை உள்ளிடுங்கள்', '0 से अधिक राशि दर्ज करें', '0-kku mela thogai podunga'));
    const entry: FarmExpense = { id: uid(), date: ef.date, category: ef.category, amount, note: ef.note.trim(), pay: ef.pay };
    setExps((c) => [entry, ...c]);
    if (online) {
      apiFetch('/api/farmer/finance', {
        method: 'POST',
        body: JSON.stringify({ recordType: 'expense', category: entry.category, amount: entry.amount, date: entry.date, paymentMethod: entry.pay, note: entry.note }),
      }).catch(() => {});
    } else {
      enqueueOfflineItem('finance', { recordType: 'expense', category: entry.category, amount: entry.amount, date: entry.date, paymentMethod: entry.pay, note: entry.note });
      refreshPendingSync();
    }
    setExpOpen(false); setEf({ ...ef, amount: '', note: '' }); toast.success(L('Expense saved', 'செலவு சேமிக்கப்பட்டது', 'खर्च सेव हो गया', 'Selavu save aayiduchu'));
  };

  const saveSale = (v: Record<string, string>) => {
    const inc: FarmIncome = { id: uid(), date: v.date, qtyKg: Number(v.qty), pricePerKg: Number(v.price), transport: Number(v.transport) || 0, commission: Number(v.commission) || 0, buyer: v.buyer, note: '' };
    setIncs((c) => [inc, ...c]);
    const net = netIncome(inc);
    if (online) {
      apiFetch('/api/farmer/finance', {
        method: 'POST',
        body: JSON.stringify({ recordType: 'income', category: 'sale', amount: net, date: inc.date, paymentMethod: 'bank', note: inc.buyer || 'Turmeric sale', metadata: inc }),
      }).catch(() => {});
    } else {
      enqueueOfflineItem('finance', { recordType: 'income', category: 'sale', amount: net, date: inc.date, paymentMethod: 'bank', note: inc.buyer || 'Turmeric sale', metadata: inc });
      refreshPendingSync();
    }
    toast.success(L('Sale saved', 'விற்பனை சேமிக்கப்பட்டது', 'बिक्री सेव हो गई', 'Virpanai save aayiduchu'));
  };

  const stat = (label: string, value: string, tone = '') => <Panel><div className="text-xs text-muted-foreground">{label}</div><div className={cn('mt-1 text-2xl font-bold', tone)}>{value}</div></Panel>;

  return (
    <div>
      <PageHeader title={t('nav.finance')} subtitle={L('Total investment, cost per acre and profit estimator.', 'உங்கள் பண்ணையின் மொத்த முதலீடு மற்றும் லாபக் கண்காணிப்பு.', 'खेती की लागत, प्रति एकड़ खर्च और लाभ अनुमान।', 'Pannai selavu, ekkar selavu & laabha kanakku.')} />
      <p className="mb-4 flex items-start gap-2 rounded-2xl bg-muted/60 p-3 text-xs text-muted-foreground"><Info className="mt-0.5 h-4 w-4 shrink-0" />{L('Synced securely to your TurmericFlow account. Never enter bank passwords, UPI PINs or OTPs.', 'உங்கள் கணக்கில் பாதுகாப்பாக சேமிக்கப்படுகிறது. வங்கி கடவுச்சொல், UPI PIN, OTP உள்ளிடாதீர்கள்.', 'आपके खाते में सुरक्षित। बैंक पासवर्ड, UPI PIN या OTP कभी दर्ज न करें।', 'Unga account-la safe-aa save aaguthu. Bank PIN/OTP podatheenga.')}</p>

      <Tabs defaultValue="dash">
        <TabsList className="mb-4 flex h-auto flex-wrap justify-start gap-1 rounded-2xl bg-muted/60 p-1">
          {[
            ['dash', L('Dashboard', 'டாஷ்போர்டு', 'डैशबोर्ड', 'Dashboard')],
            ['budget', L('Budget & Profit Est.', 'பட்ஜெட் & லாபம்', 'बजट और लाभ अनुमान', 'Budget & Profit Est.')],
            ['exp', L('Expenses', 'செலவுகள்', 'खर्च', 'Selavu')],
            ['inc', L('Income', 'வருமானம்', 'आय', 'Varumanam')],
            ['loan', L('Loans', 'கடன்கள்', 'ऋण', 'Kadan')],
            ['scheme', L('Schemes', 'திட்டங்கள்', 'योजनाएं', 'Thittam')],
          ].map(([v, l]) => <TabsTrigger key={v} value={v} className="rounded-xl">{l}</TabsTrigger>)}
        </TabsList>

        <TabsContent value="dash">
          <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {stat(L('Total income (sales)', 'மொத்த வருமானம்', 'कुल आय', 'Moththa varumanam'), fmtMoney(gross, locale))}
              {stat(L('Total expenses', 'மொத்த செலவுகள்', 'कुल खर्च', 'Moththa selavu'), fmtMoney(totalExp, locale))}
              {stat(L('Cost per acre', 'ஏக்கர் செலவு', 'प्रति एकड़ लागत', 'Ekkar selavu'), fmtMoney(costPerAcre, locale))}
              {stat(L('Net profit', 'நிகர லாபம்', 'शुद्ध लाभ', 'Laabham'), fmtMoney(profit, locale), profit < 0 ? 'text-destructive' : 'text-secondary')}
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              <Panel title={L('Expense breakdown', 'செலவுப் பிரிப்பு', 'खर्च विभाजन', 'Selavu pirippu')}>
                {pie.length === 0 ? <Empty icon={Wallet} text={L('Add expenses to see the breakdown.', 'பிரிப்பைக் காண செலவுகளைச் சேர்க்கவும்.', 'विभाजन देखने के लिए खर्च जोड़ें।', 'Selavu serkku.')} /> : (
                  <div className="flex flex-col items-center gap-3 sm:flex-row">
                    <div className="h-44 w-44 shrink-0"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={pie} dataKey="value" innerRadius={42} outerRadius={80} paddingAngle={2}>{pie.map((p) => <Cell key={p.name} fill={p.fill} />)}</Pie><Tooltip formatter={(v: number) => fmtMoney(v, locale)} /></PieChart></ResponsiveContainer></div>
                    <ul className="flex-1 space-y-1 text-sm">{pie.map((p) => <li key={p.name} className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: p.fill }} /><span className="flex-1">{p.name}</span><span className="font-medium">{fmtMoney(p.value, locale)}</span></li>)}</ul>
                  </div>)}
              </Panel>
              <Panel title={L('Farm report', 'பண்ணை அறிக்கை', 'फार्म रिपोर्ट', 'Pannai arikkai')}>
                <dl className="space-y-2 text-sm">
                  {([[L('Cultivation expenses', 'சாகுபடி செலவுகள்', 'खेती खर्च', 'Saagupadi selavu'), fmtMoney(cultivation, locale)], [L('Selling charges', 'விற்பனை செலவுகள்', 'बिक्री शुल्क', 'Virpanai selavu'), fmtMoney(sellCharges, locale)],
                    [L('Estimated budget vs actual', 'பட்ஜெட் vs உண்மை', 'अनुमानित बजट बनाम वास्तविक', 'Budget vs Unmai'), `${fmtMoney(budgetTotal, locale)} / ${fmtMoney(cultivation, locale)}`],
                    [L('Cost per kg sold', 'கிலோ செலவு', 'प्रति किग्रा लागत', 'Kg selavu'), soldKg ? fmtMoney(totalExp / soldKg, locale) : '—'],
                    [L('Outstanding loan', 'நிலுவைக் கடன்', 'बकाया ऋण', 'Meedhi kadan'), fmtMoney(outstanding, locale)]] as const).map(([l, v]) => (
                    <div key={l} className="flex justify-between gap-3 border-b border-border/40 pb-1.5"><dt className="text-muted-foreground">{l}</dt><dd className="font-medium">{v}</dd></div>))}
                </dl>
              </Panel>
            </div>
          </motion.div>
        </TabsContent>

        <TabsContent value="budget">
          <div className="space-y-4">
            <Panel title={L('Estimated Profit Calculator (Assumptions Only)', 'மதிப்பிட்ட லாபக் கணக்கீடு (மதிப்பீடு மட்டுமே)', 'अनुमानित लाभ कैलकुलेटर (केवल अनुमान)', 'Estimated Profit Calculator')}>
              <div className="grid gap-3 sm:grid-cols-3">
                <div><Label>{L('Land area (acres)', 'நில அளவு (ஏக்கர்)', 'क्षेत्रफल (एकड़)', 'Nilam (ekkar)')}</Label><Input type="number" min="0" step="0.25" value={acres} onChange={(e) => setAcresRaw(Math.max(0, Number(e.target.value) || 0))} /></div>
                <div><Label>{L('Assumed cured yield (kg/acre)', 'மதிப்பிட்ட மகசூல் (கிலோ/ஏக்கர்)', 'अनुमानित उपज (किग्रा/एकड़)', 'Assumed yield (kg/ekkar)')}</Label><Input type="number" min="0" value={estDryYieldPerAcreKg} onChange={(e) => setEstDryYieldPerAcreKg(e.target.value)} /></div>
                <div><Label>{L('Assumed market price (₹/kg)', 'மதிப்பிட்ட விலை (₹/கிலோ)', 'अनुमानित मूल्य (₹/किग्रा)', 'Assumed price (₹/kg)')}</Label><Input type="number" min="0" value={estPricePerKg} onChange={(e) => setEstPricePerKg(e.target.value)} /></div>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl bg-background/50 p-3"><div className="text-xs text-muted-foreground">{L('Est. Gross Revenue (Estimate)', 'மதிப்பிட்ட வருமானம்', 'अनुमानित कुल आय', 'Est. Revenue')}</div><div className="text-xl font-bold">{fmtMoney(estRevenue, locale)}</div></div>
                <div className="rounded-2xl bg-background/50 p-3"><div className="text-xs text-muted-foreground">{L('Est. Total Cost (Estimate)', 'மதிப்பிட்ட செலவு', 'अनुमानित लागत', 'Est. Cost')}</div><div className="text-xl font-bold">{fmtMoney(Math.max(totalExp, budgetTotal), locale)}</div></div>
                <div className="rounded-2xl bg-secondary/15 p-3"><div className="text-xs text-muted-foreground">{L('Estimated Profit (Estimate)', 'மதிப்பிட்ட லாபம்', 'अनुमानित लाभ', 'Estimated Profit')}</div><div className={cn('text-xl font-bold', estProfit < 0 ? 'text-destructive' : 'text-secondary')}>{fmtMoney(estProfit, locale)}</div></div>
              </div>
              <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground"><Calculator className="h-3.5 w-3.5" />{L('All yield, price and profit projections above are user-assumption estimates only, not guaranteed returns.', 'இவை உங்கள் அனுமான மதிப்பீடுகள் மட்டுமே; உத்தரவாதம் அல்ல.', 'ये आपके अनुमान पर आधारित गणनाएँ हैं, गारंटी नहीं।', 'Ithu unga assumption estimate mattume.')}</p>
            </Panel>

            <Panel title={L('Farm budget planner (Estimated vs Actual)', 'பண்ணை பட்ஜெட் திட்டம்', 'बजट योजना (अनुमानित बनाम वास्तविक)', 'Budget Planner')}>
              <div className="space-y-3">
                {CATS.filter((c) => c.id !== 'other' || (rates.other ?? 0) > 0).map((c) => { const plan = (rates[c.id] ?? 0) * acres, actual = byCat[c.id] ?? 0; return (
                  <div key={c.id}>
                    <div className="mb-1 flex items-center gap-3 text-sm"><span className="flex-1">{catName(c.id, prefs.lang)}</span>
                      <Input className="h-8 w-28" type="number" min="0" value={rates[c.id] ?? 0} onChange={(e) => setRates((r) => ({ ...r, [c.id]: Math.max(0, Number(e.target.value) || 0) }))} /><span className="text-xs text-muted-foreground">/{L('acre', 'ஏக்கர்', 'एकड़', 'ekkar')}</span>
                      <span className="w-24 text-right font-medium">{fmtMoney(plan, locale)}</span></div>
                    <Bar value={plan ? Math.min(100, (actual / plan) * 100) : 0} color={actual > plan && plan > 0 ? 'bg-destructive' : 'bg-primary'} />
                    <div className="mt-0.5 text-xs text-muted-foreground">{L('Spent so far', 'இதுவரை செலவு', 'अब तक खर्च', 'Ithuvarai selavu')}: {fmtMoney(actual, locale)}</div>
                  </div>); })}
              </div>
              <div className="mt-4 flex justify-between border-t border-border/50 pt-3 font-semibold"><span>{L('Estimated total budget', 'மதிப்பிட்ட மொத்த பட்ஜெட்', 'कुल अनुमानित बजट', 'Est. Total Budget')}</span><span>{fmtMoney(budgetTotal, locale)}</span></div>
            </Panel>
          </div>
        </TabsContent>

        <TabsContent value="exp">
          <Panel title={L('Farming expenses', 'விவசாய செலவுகள்', 'खेती के खर्च', 'Vivasaya Selavugal')} action={<Button className="rounded-full" size="sm" onClick={() => setExpOpen(true)}><Plus className="mr-1 h-4 w-4" />{L('Add expense', 'செலவு சேர்', 'खर्च जोड़ें', 'Selavu serkku')}</Button>}>
            {exps.length === 0 ? <Empty icon={Wallet} text={L('No expenses yet.', 'செலவுகள் இல்லை.', 'कोई खर्च दर्ज नहीं।', 'Selavu illai.')} /> : (
              <ul className="space-y-2">{exps.slice().sort((a, b) => b.date.localeCompare(a.date)).map((e) => (
                <li key={e.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-background/50 p-3 text-sm">
                  <span className="w-24 text-xs text-muted-foreground">{fmtDate(e.date, locale)}</span>
                  <Chip tone="gold">{catName(e.category, prefs.lang)}</Chip><span className="flex-1 text-muted-foreground">{e.note}</span><Chip>{e.pay.toUpperCase()}</Chip>
                  <span className="font-semibold">{fmtMoney(e.amount, locale)}</span>
                  <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => { setExps((c) => c.filter((x) => x.id !== e.id)); if (online) apiFetch(`/api/farmer/finance/${e.id}`, { method: 'DELETE' }).catch(() => {}); }}><Trash2 className="h-4 w-4" /></Button>
                </li>))}</ul>)}
          </Panel>
        </TabsContent>

        <TabsContent value="inc">
          <Panel title={L('Sales income', 'விற்பனை வருமானம்', 'बिक्री आय', 'Virpanai Varumanam')} action={<div className="flex gap-2">
            {importable.length > 0 && <Button size="sm" variant="outline" className="rounded-full" onClick={() => { setIncs((c) => [...importable.map((l) => ({ id: uid(), date: todayISO(), qtyKg: l.qtyKg, pricePerKg: l.soldPrice ?? 0, transport: 0, commission: 0, buyer: '', note: `Lot ${l.code}`, lotId: l.id })), ...c]); toast.success('Sold lots imported'); }}><Download className="mr-1 h-4 w-4" />Import {importable.length}</Button>}
            <Button size="sm" className="rounded-full" onClick={() => setIncOpen(true)}><Plus className="mr-1 h-4 w-4" />{L('Add sale', 'விற்பனை சேர்', 'बिक्री जोड़ें', 'Virpanai serkku')}</Button></div>}>
            <p className="mb-3 text-xs text-muted-foreground">{L("Erode reference", 'ஈரோடு குறிப்பு விலை', 'इरोड संदर्भ भाव', 'Erode reference price')}: <b>{fmtMoney(erodeKg.modal / 100, locale)}/kg</b></p>
            {incs.length === 0 ? <Empty icon={Wallet} text={L('No sales recorded yet.', 'விற்பனை பதிவு இல்லை.', 'कोई बिक्री दर्ज नहीं।', 'Virpanai pathivu illai.')} /> : (
              <ul className="space-y-2">{incs.slice().sort((a, b) => b.date.localeCompare(a.date)).map((i) => (
                <li key={i.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-background/50 p-3 text-sm">
                  <span className="w-24 text-xs text-muted-foreground">{fmtDate(i.date, locale)}</span>
                  <span className="flex-1">{i.qtyKg.toLocaleString(locale)} kg × {fmtMoney(i.pricePerKg, locale)} {i.buyer && `· ${i.buyer}`}</span>
                  <span className="font-semibold">{fmtMoney(netIncome(i), locale)}</span>
                  <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => { setIncs((c) => c.filter((x) => x.id !== i.id)); if (online) apiFetch(`/api/farmer/finance/${i.id}`, { method: 'DELETE' }).catch(() => {}); }}><Trash2 className="h-4 w-4" /></Button>
                </li>))}</ul>)}
          </Panel>
        </TabsContent>

        <TabsContent value="loan">
          <Panel title={L('Loans', 'கடன்கள்', 'ऋण', 'Kadan')} action={<Button size="sm" className="rounded-full" onClick={() => setLoanOpen(true)}><Plus className="mr-1 h-4 w-4" />{L('Add loan', 'கடன் சேர்', 'ऋण जोड़ें', 'Kadan serkku')}</Button>}>
            {loans.length === 0 ? <Empty icon={Landmark} text={L('No loans recorded.', 'கடன் பதிவு இல்லை.', 'कोई ऋण दर्ज नहीं।', 'Kadan pathivu illai.')} /> : (
              <ul className="space-y-3">{loans.map((l) => (
                <li key={l.id} className="rounded-2xl bg-background/50 p-4 text-sm">
                  <div className="flex flex-wrap items-center gap-2"><span className="font-semibold">{l.bank}</span><Chip>{l.ratePct}%/yr</Chip>
                    <span className="ml-auto text-xs text-muted-foreground">{fmtDate(l.date, locale)}</span></div>
                  <div className="mt-3 grid gap-2 sm:grid-cols-4">
                    {([['Amount', l.amount], ['Repaid', loanPaid(l)], ['Outstanding', loanOutstanding(l)], ['Est. Interest', interestEstimate(l)]] as const).map(([lab, v]) => <div key={lab}><div className="text-xs text-muted-foreground">{lab}</div><div className="font-semibold">{fmtMoney(v, locale)}</div></div>)}
                  </div>
                  <div className="mt-3 flex gap-2"><Button size="sm" variant="outline" className="rounded-full" onClick={() => setPayFor(l)}>Add repayment</Button>
                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setLoans((c) => c.filter((x) => x.id !== l.id))}><Trash2 className="h-4 w-4" /></Button></div>
                </li>))}</ul>)}
          </Panel>
        </TabsContent>

        <TabsContent value="scheme">
          <div className="space-y-4">
            <Panel title={L('Government schemes', 'அரசுத் திட்டங்கள்', 'सरकारी योजनाएं', 'Arasu Thittangal')}>
              <ul className="space-y-3">{SCHEMES.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-background/50 p-3 text-sm">
                  <div className="min-w-48 flex-1"><div className="font-medium">{ta ? s.name.ta : s.name.en}</div><div className="text-xs text-muted-foreground">{ta ? s.about.ta : s.about.en}</div></div>
                  <select className="h-9 rounded-xl border border-input bg-background/70 px-2 text-xs" value={schemeSt[s.id] ?? 'none'} onChange={(e) => setSchemeSt((c) => ({ ...c, [s.id]: e.target.value as SchemeStatus }))}>
                    <option value="none">Not started</option><option value="interested">Interested</option><option value="applied">Applied</option><option value="approved">Approved</option></select>
                  <Button asChild size="sm" variant="outline" className="rounded-full"><a href={s.url} target="_blank" rel="noreferrer noopener"><ExternalLink className="mr-1 h-3.5 w-3.5" />Official site</a></Button>
                </li>))}</ul>
            </Panel>
            <Panel title={L('Published by Agri Department', 'வேளாண் துறை வெளியிட்டவை', 'कृषि विभाग द्वारा प्रकाशित', 'Agri Dept Thittangal')}>
              {advisories.list.filter((a) => a.kind === 'scheme').length === 0 ? <Empty icon={Landmark} text="No schemes published yet." /> : (
                <ul className="space-y-2">{advisories.list.filter((a) => a.kind === 'scheme').map((a) => <li key={a.id} className="rounded-2xl bg-background/50 p-3 text-sm"><div className="font-medium">{a.title}</div><div className="text-muted-foreground">{a.body}</div></li>)}</ul>)}
            </Panel>
          </div>
        </TabsContent>
      </Tabs>

      <Dialog open={expOpen} onOpenChange={setExpOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>{L('Add farming expense', 'விவசாய செலவு சேர்', 'खेती खर्च जोड़ें', 'Selavu serkku')}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5"><Label>{L('Category', 'வகை', 'श्रेणी', 'Vagai')}</Label><select className={SEL} value={ef.category} onChange={(e) => setEf({ ...ef, category: e.target.value })}>{CATS.map((c) => <option key={c.id} value={c.id}>{catName(c.id, prefs.lang)}</option>)}</select></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>{L('Amount (₹)', 'தொகை (₹)', 'राशि (₹)', 'Thogai (₹)')}</Label><Input type="number" min="0" value={ef.amount} onChange={(e) => setEf({ ...ef, amount: e.target.value })} /></div>
              <div className="space-y-1.5"><Label>{L('Date', 'தேதி', 'तिथि', 'Thethi')}</Label><Input type="date" value={ef.date} onChange={(e) => setEf({ ...ef, date: e.target.value })} /></div>
            </div>
            <div className="space-y-1.5"><Label>{L('Payment', 'முறை', 'भुगतान', 'Payment')}</Label><select className={SEL} value={ef.pay} onChange={(e) => setEf({ ...ef, pay: e.target.value as Pay })}><option value="cash">Cash</option><option value="upi">UPI</option><option value="bank">Bank</option></select></div>
            <div className="space-y-1.5"><Label>{L('Description', 'விவரம்', 'विवरण', 'Vivaram')}</Label><Input value={ef.note} onChange={(e) => setEf({ ...ef, note: e.target.value })} /></div>
          </div>
          <DialogFooter><Button className="rounded-full" onClick={saveExpense}>{L('Save expense', 'சேமி', 'सेव करें', 'Save pannu')}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <FormDialog open={incOpen} onOpenChange={setIncOpen} title={L('Add sale', 'விற்பனை சேர்', 'बिक्री जोड़ें', 'Virpanai serkku')} submit="Save sale"
        fields={[{ name: 'date', label: 'Date', type: 'date', required: true, initial: todayISO() }, { name: 'qty', label: 'Quantity sold (kg)', type: 'number', required: true },
          { name: 'price', label: 'Selling price (₹/kg)', type: 'number', required: true }, { name: 'transport', label: 'Transportation (₹)', type: 'number' },
          { name: 'commission', label: 'Commission (₹)', type: 'number' }, { name: 'buyer', label: 'Buyer or market' }]}
        onSubmit={saveSale} />

      <FormDialog open={loanOpen} onOpenChange={setLoanOpen} title="Add loan" submit="Save loan"
        fields={[{ name: 'bank', label: 'Bank / lender', required: true }, { name: 'amount', label: 'Loan amount (₹)', type: 'number', required: true }, { name: 'rate', label: 'Interest rate (% per year)', type: 'number', required: true },
          { name: 'date', label: 'Loan date', type: 'date', required: true, initial: todayISO() }, { name: 'due', label: 'Repayment due date', type: 'date' }]}
        onSubmit={(v) => { setLoans((c) => [{ id: uid(), bank: v.bank, amount: Number(v.amount), ratePct: Number(v.rate), date: v.date, dueDate: v.due, repayments: [] }, ...c]); toast.success('Loan saved'); }} />

      <FormDialog open={!!payFor} onOpenChange={(o) => !o && setPayFor(null)} title="Add repayment" submit="Save"
        fields={[{ name: 'amount', label: 'Amount repaid (₹)', type: 'number', required: true }, { name: 'date', label: 'Date', type: 'date', required: true, initial: todayISO() }]}
        onSubmit={(v) => { if (!payFor) return; setLoans((c) => c.map((l) => (l.id === payFor.id ? { ...l, repayments: [...l.repayments, { id: uid(), date: v.date, amount: Number(v.amount) }] } : l))); toast.success('Repayment saved'); }} />
    </div>
  );
}
