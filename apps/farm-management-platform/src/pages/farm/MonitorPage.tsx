import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Plus, Sprout, Check, Circle, AlertTriangle, ShieldAlert, CheckCircle2, Trash2, Camera, Upload, Sparkles, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { Textarea } from '@project/components/ui/textarea';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@project/components/ui/tabs';
import { cn } from '@project/components/lib/utils';
import { PageHeader, stagger } from '../../components/Motion';
import { Panel, Chip, Empty } from '../../components/Kit';
import { Bar } from '../../components/Status';
import { useApp } from '../../store/AppStore';
import { useFlow } from '../../store/FlowStore';
import { useLocal } from '../../lib/useLocal';
import { prepSummary } from '../../lib/prep';
import { fmtDate } from '../../lib/format';
import { addDays, todayISO, uid } from '../../lib/storage';
import { apiFetch, resolveMediaUrl } from '../../api/client';
import { pickLang } from '../../i18n';
import { capturePhotoAsFile, isNativeAndroid } from '../../lib/native';
import { enqueueOfflineItem } from '../../lib/offline';
import { MILESTONES, SYMPTOMS, inputsFor, managementScore, milestoneDate, recommend, stageAt, type Health, type Symptom } from '../../lib/farm';

const SEL = 'h-10 w-full rounded-xl border border-input bg-background/70 px-3 text-sm';
const blank = () => ({ date: todayISO(), height: '', leaves: '', condition: 'healthy' as Health['condition'], moisture: 'adequate' as Health['moisture'], symptoms: [] as Symptom[], note: '' });

export default function MonitorPage() {
  const { user, locale, t, prefs, assessments, tasks, online, refreshPendingSync } = useApp();
  const { crops, lots } = useFlow();
  const ta = prefs.lang === 'ta';
  const L = (en: string, tamil: string, hindi?: string, thanglish?: string) =>
    pickLang(prefs.lang, { en, ta: tamil, hi: hindi || en, th: thanglish || en });

  const mine = crops.list.filter((c) => c.userId === user?.id);
  const [cropId, setCropId] = useState('');
  const crop = mine.find((c) => c.id === cropId) ?? mine[0];
  const uidKey = user?.id ?? null;
  const [health, setHealth] = useLocal<(Health & { photoUrl?: string; aiDiagnosis?: any; expertConsult?: boolean })[]>(uidKey ? `health.${uidKey}` : null, []);
  const [done, setDone] = useLocal<Record<string, boolean>>(uidKey ? `miles.${uidKey}` : null, {});
  const [expected, setExpected] = useLocal<Record<string, number>>(uidKey ? `yieldx.${uidKey}` : null, {});
  const [weeds, setWeeds] = useState<any[]>([]);
  const [growthPhotos, setGrowthPhotos] = useState<any[]>([]);

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(blank());
  const [leafFile, setLeafFile] = useState<File | null>(null);
  const [savingHealth, setSavingHealth] = useState(false);

  const [weedOpen, setWeedOpen] = useState(false);
  const [weedForm, setWeedForm] = useState({ date: todayISO(), method: 'Manual hand weeding', notes: '' });
  const [weedFile, setWeedFile] = useState<File | null>(null);
  const [savingWeed, setSavingWeed] = useState(false);

  const [growthOpen, setGrowthOpen] = useState(false);
  const [growthForm, setGrowthForm] = useState({ date: todayISO(), height: '', leaves: '', notes: '' });
  const [growthFile, setGrowthFile] = useState<File | null>(null);
  const [savingGrowth, setSavingGrowth] = useState(false);

  const [acres, setAcres] = useState('');
  const today = todayISO();
  const leafInputRef = useRef<HTMLInputElement>(null);
  const weedInputRef = useRef<HTMLInputElement>(null);
  const growthInputRef = useRef<HTMLInputElement>(null);

  const syncRemote = () => {
    if (!online || !user) return;
    apiFetch<{ healthRecords: any[]; weeds: any[]; growthPhotos: any[] }>('/api/farmer/cultivation-details')
      .then((res) => {
        if (res.healthRecords?.length) {
          setHealth(
            res.healthRecords.map((h) => ({
              id: h.id,
              cropId: h.planting_id || crop?.id || '',
              date: String(h.recorded_date).slice(0, 10),
              height: h.plant_height_cm ? Number(h.plant_height_cm) : undefined,
              leaves: h.leaves_count ? Number(h.leaves_count) : undefined,
              condition: h.crop_condition,
              moisture: h.soil_moisture,
              symptoms: typeof h.symptoms_json === 'string' ? JSON.parse(h.symptoms_json || '[]') : (h.symptoms_json || []),
              note: h.notes || '',
              photoUrl: h.photo_url || undefined,
              aiDiagnosis: typeof h.ai_diagnosis_json === 'string' ? JSON.parse(h.ai_diagnosis_json) : h.ai_diagnosis_json,
              expertConsult: Boolean(h.expert_consult_recommended),
            })),
          );
        }
        setWeeds(res.weeds || []);
        setGrowthPhotos(res.growthPhotos || []);
      })
      .catch(() => {});
  };

  useEffect(() => {
    syncRemote();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, online]);

  const plantedTs = crop?.plantedOn ? new Date(crop.plantedOn + 'T00:00:00').getTime() : NaN;
  const dap = Number.isFinite(plantedTs) ? Math.max(0, Math.round((Date.now() - plantedTs) / 864e5)) : 0;
  const stage = stageAt(dap);
  const cropHealth = useMemo(() => health.filter((h) => !h.cropId || h.cropId === crop?.id).sort((a, b) => b.date.localeCompare(a.date)), [health, crop]);
  const latest = cropHealth[0];
  const soil = useMemo(() => assessments.filter((a) => a.userId === user?.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]?.result.status ?? null, [assessments, user]);
  const prepPct = useMemo(() => prepSummary(tasks.filter((x) => x.userId === user?.id)).pct, [tasks, user]);
  const nutrient = MILESTONES.filter((m) => m.nutrient && m.dap <= dap);
  const nutrientDone = nutrient.filter((m) => crop && done[`${crop.id}:${m.dap}`]).length;
  const score = managementScore({ soil, recent: cropHealth.filter((h) => h.date >= addDays(today, -30)), nutrientDue: nutrient.length, nutrientDone, prepPct });
  const bandText = score.band === 'good' ? L('Good management', 'நல்ல மேலாண்மை', 'अच्छा प्रबंधन', 'Nalla nirvagam') : score.band === 'attention' ? L('Needs attention', 'கவனம் தேவை', 'ध्यान देने योग्य', 'Gavanam thevai') : L('Expert review recommended', 'நிபுணர் ஆய்வு பரிந்துரை', 'विशेषज्ञ सलाह आवश्यक', 'Expert parvai venum');
  const bandTone = score.band === 'good' ? 'green' : score.band === 'attention' ? 'gold' : 'red';
  const recs = latest ? recommend(latest) : [];

  const saveHealth = async () => {
    if (!crop) return;
    const h = form.height ? Number(form.height) : undefined, l = form.leaves ? Number(form.leaves) : undefined;
    if ((h !== undefined && !(h > 0)) || (l !== undefined && !(l > 0))) return toast.error(L('Height and leaf count must be above 0.', 'உயரம், இலை எண்ணிக்கை 0-க்கு மேல் இருக்க வேண்டும்.', 'ऊंचाई और पत्तों की संख्या 0 से अधिक होनी चाहिए।', 'Height & ilai 0-kku mela irukkanum.'));
    setSavingHealth(true);
    try {
      if (!online) {
        const q = enqueueOfflineItem('crop_health', { plantingId: crop.id, date: form.date, height: h, leaves: l, condition: form.condition, moisture: form.moisture, symptoms: form.symptoms, note: form.note.trim() });
        refreshPendingSync();
        setHealth((c) => [{ id: q.clientUid, cropId: crop.id, date: form.date, height: h, leaves: l, condition: form.condition, moisture: form.moisture, symptoms: form.symptoms, note: form.note.trim() }, ...c]);
        setOpen(false); setForm(blank()); setLeafFile(null);
        toast.info(L('Saved offline', 'ஆஃப்லைனில் சேமிக்கப்பட்டது', 'ऑफ़लाइन सेव किया गया', 'Offline-la save aayiduchu'));
        return;
      }
      const fd = new FormData();
      fd.append('plantingId', crop.id);
      fd.append('date', form.date);
      if (h !== undefined) fd.append('height', String(h));
      if (l !== undefined) fd.append('leaves', String(l));
      fd.append('condition', form.condition);
      fd.append('moisture', form.moisture);
      fd.append('symptoms', JSON.stringify(form.symptoms));
      fd.append('note', form.note.trim());
      fd.append('lang', prefs.lang);
      if (leafFile) fd.append('photo', leafFile);
      await apiFetch('/api/farmer/health', { method: 'POST', body: fd });
      syncRemote();
      setOpen(false); setForm(blank()); setLeafFile(null);
      toast.success(L('Crop record saved', 'பயிர் பதிவு சேமிக்கப்பட்டது', 'फसल रिकॉर्ड सेव हुआ', 'Payir pathivu save aayiduchu'));
    } catch (err: any) {
      toast.error(err?.message || 'Error saving crop record');
    } finally {
      setSavingHealth(false);
    }
  };

  const saveWeed = async () => {
    setSavingWeed(true);
    try {
      const fd = new FormData();
      if (crop) fd.append('plantingId', crop.id);
      fd.append('activityDate', weedForm.date);
      fd.append('method', weedForm.method);
      fd.append('notes', weedForm.notes);
      fd.append('lang', prefs.lang);
      if (weedFile) fd.append('photo', weedFile);
      await apiFetch('/api/farmer/weeds', { method: 'POST', body: fd });
      syncRemote();
      setWeedOpen(false); setWeedFile(null);
      toast.success(L('Weed activity saved', 'களை மேலாண்மை சேமிக்கப்பட்டது', 'खरपतवार रिकॉर्ड सेव हुआ', 'Kalai pathivu save aayiduchu'));
    } catch (err: any) {
      toast.error(err?.message || 'Could not save weed activity');
    } finally {
      setSavingWeed(false);
    }
  };

  const saveGrowth = async () => {
    setSavingGrowth(true);
    try {
      const fd = new FormData();
      if (crop) fd.append('plantingId', crop.id);
      fd.append('recordedDate', growthForm.date);
      if (growthForm.height) fd.append('plantHeightCm', growthForm.height);
      if (growthForm.leaves) fd.append('leafCount', growthForm.leaves);
      fd.append('notes', growthForm.notes);
      fd.append('lang', prefs.lang);
      if (growthFile) fd.append('photo', growthFile);
      await apiFetch('/api/farmer/growth', { method: 'POST', body: fd });
      syncRemote();
      setGrowthOpen(false); setGrowthFile(null);
      toast.success(L('Growth record saved', 'வளர்ச்சி பதிவு சேமிக்கப்பட்டது', 'विकास फोटो सेव हुई', 'Valarchi pathivu save aayiduchu'));
    } catch (err: any) {
      toast.error(err?.message || 'Could not save growth photo');
    } finally {
      setSavingGrowth(false);
    }
  };

  const snapOrPick = async (onFile: (f: File) => void, ref: React.RefObject<HTMLInputElement | null>) => {
    if (isNativeAndroid()) {
      try {
        const f = await capturePhotoAsFile('camera');
        if (f) { onFile(f); return; }
      } catch { /* fallback */ }
    }
    ref.current?.click();
  };

  const cropLots = lots.list.filter((l) => l.cropId === crop?.id);
  const harvestedKg = cropLots.reduce((s, l) => s + l.qtyKg, 0);
  const exp = (crop && expected[crop.id]) || 10000;
  const perAcre = crop && crop.area > 0 ? harvestedKg / crop.area : 0;
  const calc = inputsFor(Number(acres || crop?.area || 0));

  if (!crop) return (
    <div><PageHeader title={t('nav.monitor')} subtitle={L('Track growth, health and yield.', 'வளர்ச்சி, ஆரோக்கியம், விளைச்சலைக் கண்காணியுங்கள்.', 'विकास, स्वास्थ्य और उपज की निगरानी करें।', 'Valarchi, aarokkiyam & mahasool paaru.')} />
      <Panel><Empty icon={Sprout} text={L('Add a planting first, then monitor it here.', 'முதலில் ஒரு நடவைச் சேர்த்து, பின் இங்கே கண்காணியுங்கள்.', 'पहले बुवाई जोड़ें, फिर यहां निगरानी करें।', 'Mudhalla nadavu serkku, apparam inga monitor pannalam.')} />
        <div className="mt-4 text-center"><Button asChild className="rounded-full"><Link to="/app/cultivation">{L('Go to Cultivation', 'சாகுபடிக்குச் செல்', 'खेती प्रबंधन पर जाएं', 'Saagupadikku po')}</Link></Button></div></Panel></div>
  );

  return (
    <div>
      <PageHeader title={t('nav.monitor')} subtitle={L('Right activity, right time, continuous monitoring.', 'சரியான வேலை, சரியான நேரம், தொடர் கண்காணிப்பு.', 'सही समय पर सही देखभाल और निगरानी।', 'Sariyaana neram, thodar kankaanippu.')}
        action={<Button className="h-11 rounded-full" onClick={() => setOpen(true)}><Plus className="mr-1 h-4 w-4" />{L('Add health / leaf photo', 'பயிர் / இலைப் படம் சேர்', 'स्वास्थ्य / पत्ती फोटो जोड़ें', 'Ilai photo / health serkku')}</Button>} />

      {mine.length > 1 && (
        <div className="mb-4 sm:max-w-sm"><select className={SEL} value={crop.id} onChange={(e) => setCropId(e.target.value)}>{mine.map((c) => <option key={c.id} value={c.id}>{c.variety} · {c.area} {L('acre', 'ஏக்கர்', 'एकड़', 'ekkar')} · {fmtDate(c.plantedOn, locale)}</option>)}</select></div>
      )}

      <motion.div variants={stagger} initial="hidden" animate="show" className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Panel><div className="text-xs text-muted-foreground">{L('Crop age', 'பயிர் வயது', 'फसल आयु', 'Payir vayadhu')}</div><div className="text-2xl font-bold">{dap}</div><div className="text-xs text-muted-foreground">{L('days after planting', 'நடவு முதல் நாட்கள்', 'बुवाई से दिन', 'nadavu naatkal')}</div></Panel>
        <Panel><div className="text-xs text-muted-foreground">{L('Growth stage', 'வளர்ச்சி நிலை', 'विकास चरण', 'Valarchi nilai')}</div><div className="text-lg font-bold">{ta ? stage.label.ta : stage.label.en}</div></Panel>
        <Panel><div className="text-xs text-muted-foreground">{L('Latest condition', 'சமீபத்திய நிலை', 'ताज़ा स्थिति', 'Samibathiya nilai')}</div>
          <div className="text-lg font-bold capitalize">{latest ? latest.condition : '—'}</div>
          <div className="text-xs text-muted-foreground">{latest ? fmtDate(latest.date, locale) : L('No record yet', 'பதிவு இல்லை', 'कोई रिकॉर्ड नहीं', 'Pathivu illai')}</div></Panel>
        <Panel><div className="text-xs text-muted-foreground">{L('Management Score', 'மேலாண்மை மதிப்பெண்', 'प्रबंधन स्कोर', 'Management Score')}</div><div className="text-2xl font-bold">{score.total}<span className="text-sm font-normal text-muted-foreground">/100</span></div><Chip tone={bandTone}>{bandText}</Chip></Panel>
      </motion.div>

      <Tabs defaultValue="health">
        <TabsList className="mb-4 flex h-auto flex-wrap justify-start gap-1 rounded-2xl bg-muted/60 p-1">
          {[
            ['health', L('Health & Leaf AI', 'ஆரோக்கியம் & நோய் AI', 'स्वास्थ्य और पत्ती AI', 'Health & Ilai AI')],
            ['growth', L('Growth Photos', 'வளர்ச்சி படங்கள்', 'विकास फोटो', 'Valarchi Photos')],
            ['weeds', L('Weed AI', 'களை மேலாண்மை', 'खरपतवार AI', 'Kalai AI')],
            ['calendar', L('Crop calendar', 'பயிர் நாட்காட்டி', 'फसल कैलेंडर', 'Payir Calendar')],
            ['score', L('Score', 'மதிப்பெண்', 'स्कोर', 'Score')],
            ['inputs', L('Inputs', 'இடுபொருள்', 'खाद गणना', 'Inputs')],
            ['yield', L('Yield', 'விளைச்சல்', 'उपज', 'Mahasool')],
          ].map(([v, l]) => <TabsTrigger key={v} value={v} className="rounded-xl">{l}</TabsTrigger>)}
        </TabsList>

        <TabsContent value="health">
          <div className="space-y-4">
            {latest && (
              <Panel title={L('What to do next', 'அடுத்து செய்ய வேண்டியது', 'आगे क्या करें', 'Aduthu enna seiyanum')}>
                <ul className="space-y-2">{recs.map((r, i) => (
                  <li key={i} className={cn('flex items-start gap-2 rounded-2xl p-3 text-sm', r.level === 'urgent' ? 'bg-destructive/10' : r.level === 'warn' ? 'bg-accent/20' : 'bg-secondary/15')}>
                    {r.level === 'urgent' ? <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-destructive" /> : r.level === 'warn' ? <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-clay" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />}
                    {ta ? r.text.ta : r.text.en}</li>))}</ul>
              </Panel>
            )}
            <Panel title={L('Crop health & AI leaf records', 'பயிர் ஆரோக்கியம் & AI இலைப் பதிவுகள்', 'फसल स्वास्थ्य और पत्ती AI', 'Payir aarokkiyam & AI pathivugal')}>
              {cropHealth.length === 0 ? <Empty icon={Sprout} text={L('No records yet. Upload a leaf photo or add an observation.', 'பதிவுகள் இல்லை. இலைப் புகைப்படம் அல்லது பதிவைச் சேர்க்கவும்.', 'अभी कोई रिकॉर्ड नहीं। पत्ती की फोटो अपलोड करें।', 'Pathivugal illai. Ilai photo upload pannunga.')} /> : (
                <ul className="space-y-3">{cropHealth.map((h) => (
                  <li key={h.id} className="rounded-2xl bg-background/50 p-3.5 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs text-muted-foreground">{fmtDate(h.date, locale)}</span>
                      <span>{h.height ? `${h.height} cm` : '—'} · {h.leaves ? `${h.leaves} leaves` : '—'}</span>
                      <Chip tone={h.condition === 'healthy' ? 'green' : h.condition === 'moderate' ? 'gold' : 'red'}>{h.condition}</Chip>
                      <Chip>{h.moisture}</Chip>
                      {h.symptoms.map((s) => <Chip key={s} tone="red">{SYMPTOMS.find((x) => x.id === s)?.[ta ? 'ta' : 'en']}</Chip>)}
                      {h.expertConsult && <Chip tone="red">{L('Consult Agri Officer', 'அலுவலரை அணுகவும்', 'कृषि अधिकारी से मिलें', 'Agri Officer-ai kelunga')}</Chip>}
                      <Button size="icon" variant="ghost" className="ml-auto h-8 w-8" onClick={() => { setHealth((c) => c.filter((x) => x.id !== h.id)); if (online) apiFetch(`/api/farmer/health/${h.id}`, { method: 'DELETE' }).catch(() => {}); }}><Trash2 className="h-4 w-4" /></Button>
                    </div>
                    {h.photoUrl && <img src={resolveMediaUrl(h.photoUrl)} alt="Turmeric leaf" className="mt-2 h-36 w-full max-w-xs rounded-2xl object-cover" />}
                    {h.aiDiagnosis && (
                      <div className="mt-2 rounded-2xl border border-secondary/30 bg-secondary/10 p-3 text-xs">
                        <div className="flex items-center gap-1.5 font-semibold text-secondary"><Sparkles className="h-3.5 w-3.5" /> {h.aiDiagnosis.title || 'AI Leaf Analysis'}</div>
                        <p className="mt-1">{h.aiDiagnosis.identifiedCondition}</p>
                        {h.aiDiagnosis.recommendedActions?.length > 0 && <p className="mt-1 text-muted-foreground">{h.aiDiagnosis.recommendedActions.join(' · ')}</p>}
                      </div>
                    )}
                    {h.note && <p className="mt-1 text-xs text-muted-foreground">{h.note}</p>}
                  </li>))}</ul>)}
            </Panel>
          </div>
        </TabsContent>

        <TabsContent value="growth">
          <Panel
            title={L('Crop Growth Photos & AI Analysis', 'பயிர் வளர்ச்சி படங்கள் & AI ஆய்வு', 'फसल विकास फोटो और AI विश्लेषण', 'Valarchi Photos & AI Aayvu')}
            action={<Button size="sm" className="rounded-full" onClick={() => setGrowthOpen(true)}><Camera className="mr-1 h-4 w-4" />{L('Add growth photo', 'படம் சேர்', 'फोटो जोड़ें', 'Photo serkku')}</Button>}
          >
            {growthPhotos.length === 0 ? <Empty icon={Camera} text={L('Upload crop photos regularly to track growth and receive AI tips.', 'வளர்ச்சியைக் கண்காணிக்க புகைப்படங்களைப் பதிவேற்றுங்கள்.', 'फसल विकास देखने के लिए फोटो अपलोड करें।', 'Valarchiyai paarkka photos upload pannunga.')} /> : (
              <div className="grid gap-3 sm:grid-cols-2">
                {growthPhotos.map((g) => (
                  <div key={g.id} className="rounded-2xl bg-background/50 p-3.5 text-sm">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>{fmtDate(String(g.recorded_date).slice(0, 10), locale)}</span>
                      <span>{g.plant_height_cm ? `${g.plant_height_cm} cm` : ''} {g.leaf_count ? `· ${g.leaf_count} leaves` : ''}</span>
                    </div>
                    {g.photo_url && <img src={resolveMediaUrl(g.photo_url)} alt="Turmeric growth" className="mt-2 h-40 w-full rounded-xl object-cover" />}
                    {g.ai_growth_analysis && <p className="mt-2 text-xs font-medium text-secondary">{g.ai_growth_analysis}</p>}
                    {g.ai_suggestions && <p className="mt-1 text-xs text-muted-foreground">{g.ai_suggestions}</p>}
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </TabsContent>

        <TabsContent value="weeds">
          <Panel
            title={L('Weed Management & AI Photo ID', 'களை மேலாண்மை & AI அடையாளம்', 'खरपतवार प्रबंधन और AI पहचान', 'Kalai Nirvagam & AI')}
            action={<Button size="sm" className="rounded-full" onClick={() => setWeedOpen(true)}><Camera className="mr-1 h-4 w-4" />{L('Log weed / photo', 'களை படம் சேர்', 'खरपतवार फोटो', 'Kalai photo serkku')}</Button>}
          >
            {weeds.length === 0 ? <Empty icon={Sprout} text={L('No weed management logs yet.', 'களை மேலாண்மை பதிவுகள் இல்லை.', 'अभी कोई खरपतवार रिकॉर्ड नहीं।', 'Innum kalai pathivu illai.')} /> : (
              <ul className="space-y-3">
                {weeds.map((w) => (
                  <li key={w.id} className="rounded-2xl bg-background/50 p-3.5 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <b>{w.method}</b>
                      <Chip tone="muted">{fmtDate(String(w.activity_date).slice(0, 10), locale)}</Chip>
                    </div>
                    {w.photo_url && <img src={resolveMediaUrl(w.photo_url)} alt="Weed" className="mt-2 h-36 w-full max-w-xs rounded-xl object-cover" />}
                    {w.ai_weed_identification && <p className="mt-2 text-xs font-medium text-clay">AI: {w.ai_weed_identification}</p>}
                    {w.ai_management_suggestion && <p className="mt-1 text-xs text-muted-foreground">{w.ai_management_suggestion}</p>}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </TabsContent>

        <TabsContent value="calendar">
          <Panel title={L('Activity schedule from your planting date', 'நடவு தேதியிலிருந்து வேலை அட்டவணை', 'बुवाई तिथि से कार्य कैलेंडर', 'Nadavu thethiyilirunthu velai attavanai')}>
            <ul className="space-y-2">
              {MILESTONES.map((m) => {
                const date = milestoneDate(crop.plantedOn, m.dap), key = `${crop.id}:${m.dap}`, isDone = !!done[key];
                const overdue = !isDone && date < today, soon = !isDone && date >= today && date <= addDays(today, 7);
                return (
                  <li key={m.dap} className={cn('flex items-center gap-3 rounded-2xl p-3 text-sm', soon ? 'bg-accent/20' : 'bg-background/50')}>
                    <button aria-label="toggle" onClick={() => setDone((c) => ({ ...c, [key]: !c[key] }))} className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-full border', isDone ? 'border-secondary bg-secondary text-secondary-foreground' : 'border-border')}>
                      {isDone ? <Check className="h-4 w-4" /> : <Circle className="h-3 w-3 text-muted-foreground" />}
                    </button>
                    <div className="flex-1"><div className={cn('font-medium', isDone && 'line-through opacity-60')}>{ta ? m.ta : m.en}</div>
                      <div className="text-xs text-muted-foreground">{L('Day', 'நாள்', 'दिन', 'Naal')} {m.dap} · {fmtDate(date, locale)}</div></div>
                    {overdue && <Chip tone="red">{L('Overdue', 'தாமதம்', 'विलंबित', 'Thaamatham')}</Chip>}{soon && <Chip tone="gold">{L('This week', 'இந்த வாரம்', 'इस सप्ताह', 'Intha vaaram')}</Chip>}
                  </li>
                );
              })}
            </ul>
          </Panel>
        </TabsContent>

        <TabsContent value="score">
          <Panel title={L('Crop Management Score', 'பயிர் மேலாண்மை மதிப்பெண்', 'फसल प्रबंधन स्कोर', 'Crop Management Score')} action={<Chip tone={bandTone}>{bandText}</Chip>}>
            <div className="mb-4 text-4xl font-bold">{score.total}<span className="text-lg font-normal text-muted-foreground"> / 100</span></div>
            <ul className="space-y-3 text-sm">
              {([['soil', L('Soil health', 'மண் ஆரோக்கியம்', 'मिट्टी स्वास्थ्य', 'Mann aarokkiyam'), soil ? '' : L('Do a soil check', 'மண் பரிசோதனை செய்க', 'मिट्टी जांच करें', 'Mann check pannunga')],
                ['irrigation', L('Irrigation', 'நீர்ப்பாசனம்', 'सिंचाई', 'Neerpaasanam'), ''],
                ['nutrient', L('Nutrients', 'ஊட்டச்சத்து', 'पोषक तत्व', 'Saththugal'), `${nutrientDone}/${nutrient.length}`],
                ['monitoring', L('Monitoring', 'கண்காணிப்பு', 'निगरानी', 'Kankaanippu'), ''],
                ['activity', L('Prep activity', 'நிலம் தயாரிப்பு', 'भूमि तैयारी', 'Nilam thayarippu'), `${prepPct}%`]] as const).map(([k, label, hint]) => (
                <li key={k}><div className="mb-1 flex justify-between"><span>{label}</span><span className="font-medium">{score.parts[k]}/20</span></div><Bar value={(score.parts[k] / 20) * 100} />{hint && <div className="mt-0.5 text-xs text-muted-foreground">{hint}</div>}</li>))}
            </ul>
          </Panel>
        </TabsContent>

        <TabsContent value="inputs">
          <Panel title={L('Input calculator (TNAU based)', 'இடுபொருள் கணக்கீடு', 'इनपुट कैलकुलेटर', 'Input Calculator')}>
            <div className="mb-4 max-w-xs space-y-1.5"><Label>{L('Land area (acres)', 'நில பரப்பு (ஏக்கர்)', 'भूमि क्षेत्रफल (एकड़)', 'Nilam alavu (ekkar)')}</Label><Input type="number" min="0" step="0.25" placeholder={String(crop.area)} value={acres} onChange={(e) => setAcres(e.target.value)} /></div>
            <div className="grid gap-3 sm:grid-cols-3">
              {([[L('Area', 'பரப்பு', 'क्षेत्रफल', 'Alavu'), `${calc.hectares.toFixed(2)} ha`], [L('Farmyard manure (FYM)', 'தொழு உரம்', 'गोबर की खाद', 'Thozhu uram'), `${calc.fymTonnes.toFixed(2)} t`], [L('Neem / groundnut cake', 'வேப்பம் புண்ணாக்கு', 'नीम की खली', 'Veppam punnaakku'), `${Math.round(calc.cakeKg)} kg`]] as const).map(([l, v]) => (
                <div key={l} className="rounded-2xl bg-background/50 p-4"><div className="text-xs text-muted-foreground">{l}</div><div className="mt-1 text-2xl font-bold">{v}</div></div>))}
            </div>
          </Panel>
        </TabsContent>

        <TabsContent value="yield">
          <Panel title={L('Expected vs actual yield', 'எதிர்பார்த்த vs உண்மை விளைச்சல்', 'अपेक्षित बनाम वास्तविक उपज', 'Ethirpaartha vs Unmai Mahasool')}>
            <div className="mb-4 max-w-xs space-y-1.5"><Label>{L('Expected fresh yield (kg/acre)', 'எதிர்பார்க்கும் விளைச்சல் (கிலோ/ஏக்கர்)', 'अपेक्षित उपज (किग्रा/एकड़)', 'Expected yield (kg/ekkar)')}</Label>
              <Input type="number" min="1" value={exp} onChange={(e) => { const v = Number(e.target.value); if (v > 0) setExpected((c) => ({ ...c, [crop.id]: v })); }} /></div>
            {harvestedKg === 0 ? <Empty icon={Sprout} text={L('Record harvest in Cultivation to compare.', 'ஒப்பிட, சாகுபடியில் அறுவடையைப் பதிவு செய்யுங்கள்.', 'तुलना के लिए कटाई दर्ज करें।', 'Compare panna Cultivation-la aruvadai pathivu pannunga.')} /> : (
              <div className="grid gap-3 sm:grid-cols-3">
                {([[L('Harvested', 'அறுவடை', 'कटाई', 'Aruvadai'), `${harvestedKg.toLocaleString(locale)} kg`], [L('Yield per acre', 'ஏக்கர் விளைச்சல்', 'प्रति एकड़ उपज', 'Ekkar mahasool'), `${Math.round(perAcre).toLocaleString(locale)} kg`], [L('Difference', 'வேறுபாடு', 'अंतर', 'Vithiyaasam'), `${perAcre - exp >= 0 ? '+' : ''}${Math.round((perAcre - exp) * crop.area).toLocaleString(locale)} kg`]] as const).map(([l, v]) => (
                  <div key={l} className="rounded-2xl bg-background/50 p-4"><div className="text-xs text-muted-foreground">{l}</div><div className="mt-1 text-2xl font-bold">{v}</div></div>))}
              </div>)}
          </Panel>
        </TabsContent>
      </Tabs>

      {/* Crop Health + Leaf Photo Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
          <DialogHeader><DialogTitle>{L('Crop Health & Leaf AI Check', 'பயிர் ஆரோக்கியம் & இலை AI', 'फसल स्वास्थ्य और पत्ती AI', 'Payir Health & Ilai AI')}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="rounded-2xl border border-dashed border-border p-3 text-xs">
              <input ref={leafInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => setLeafFile(e.target.files?.[0] || null)} />
              <div className="flex items-center justify-between gap-2">
                <span className="truncate">{leafFile ? leafFile.name : L('Upload turmeric leaf photo (AI disease check)', 'மஞ்சள் இலைப் படம் (AI நோய் ஆய்வு)', 'हल्दी पत्ती की फोटो (AI जांच)', 'Manjal ilai photo (AI check)')}</span>
                <div className="flex gap-1.5">
                  <Button type="button" size="sm" variant="outline" className="rounded-full" onClick={() => snapOrPick(setLeafFile, leafInputRef)}><Camera className="h-3.5 w-3.5" /></Button>
                  <Button type="button" size="sm" variant="outline" className="rounded-full" onClick={() => leafInputRef.current?.click()}><Upload className="h-3.5 w-3.5" /></Button>
                </div>
              </div>
            </div>
            <div className="space-y-1.5"><Label>{L('Date', 'தேதி', 'तिथि', 'Thethi')}</Label><Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>{L('Plant height (cm)', 'உயரம் (செ.மீ)', 'ऊंचाई (सेमी)', 'Height (cm)')}</Label><Input type="number" min="0" value={form.height} onChange={(e) => setForm({ ...form, height: e.target.value })} /></div>
              <div className="space-y-1.5"><Label>{L('Leaves per plant', 'இலைகள்/செடி', 'पत्ते/पौधा', 'Ilai ennikkai')}</Label><Input type="number" min="0" value={form.leaves} onChange={(e) => setForm({ ...form, leaves: e.target.value })} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>{L('Condition', 'பயிர் நிலை', 'स्थिति', 'Nilai')}</Label><select className={SEL} value={form.condition} onChange={(e) => setForm({ ...form, condition: e.target.value as Health['condition'] })}><option value="healthy">Healthy</option><option value="moderate">Moderate</option><option value="poor">Poor</option></select></div>
              <div className="space-y-1.5"><Label>{L('Moisture', 'மண் ஈரப்பதம்', 'नमी', 'Eerappatham')}</Label><select className={SEL} value={form.moisture} onChange={(e) => setForm({ ...form, moisture: e.target.value as Health['moisture'] })}><option value="adequate">Adequate</option><option value="dry">Dry</option><option value="excess">Excess water</option></select></div>
            </div>
            <div className="space-y-1.5"><Label>{L('Visible symptoms', 'அறிகுறிகள்', 'लक्षण', 'Arikurigal')}</Label>
              <div className="flex flex-wrap gap-2">{SYMPTOMS.map((s) => { const on = form.symptoms.includes(s.id); return (
                <button type="button" key={s.id} onClick={() => setForm({ ...form, symptoms: on ? form.symptoms.filter((x) => x !== s.id) : [...form.symptoms, s.id] })} className={cn('rounded-full border px-3 py-1 text-xs', on ? 'border-destructive bg-destructive/10 text-destructive' : 'border-border')}>{ta ? s.ta : s.en}</button>); })}
              </div></div>
            <div className="space-y-1.5"><Label>{L('Notes', 'குறிப்புகள்', 'नोट्स', 'Kurippu')}</Label><Textarea value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></div>
          </div>
          <DialogFooter><Button className="rounded-full" disabled={savingHealth} onClick={saveHealth}>{savingHealth && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{L('Save record', 'சேமி', 'सेव करें', 'Save pannu')}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Weed AI Dialog */}
      <Dialog open={weedOpen} onOpenChange={setWeedOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>{L('Weed Management & AI Identification', 'களை மேலாண்மை', 'खरपतवार प्रबंधन', 'Kalai Nirvagam')}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <input ref={weedInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => setWeedFile(e.target.files?.[0] || null)} />
            <div className="flex items-center justify-between rounded-2xl border border-dashed border-border p-3 text-xs">
              <span className="truncate">{weedFile ? weedFile.name : L('Upload weed photo for AI identification', 'களைப் புகைப்படம் (AI அடையாளம்)', 'खरपतवार की फोटो अपलोड करें', 'Kalai photo upload pannunga')}</span>
              <div className="flex gap-1.5">
                <Button type="button" size="sm" variant="outline" className="rounded-full" onClick={() => snapOrPick(setWeedFile, weedInputRef)}><Camera className="h-3.5 w-3.5" /></Button>
                <Button type="button" size="sm" variant="outline" className="rounded-full" onClick={() => weedInputRef.current?.click()}><Upload className="h-3.5 w-3.5" /></Button>
              </div>
            </div>
            <div><Label>{L('Date', 'தேதி', 'तिथि', 'Thethi')}</Label><Input type="date" value={weedForm.date} onChange={(e) => setWeedForm({ ...weedForm, date: e.target.value })} /></div>
            <div><Label>{L('Method', 'முறை', 'विधि', 'Murai')}</Label><Input value={weedForm.method} onChange={(e) => setWeedForm({ ...weedForm, method: e.target.value })} /></div>
            <div><Label>{L('Notes', 'குறிப்புகள்', 'नोट्स', 'Kurippu')}</Label><Textarea value={weedForm.notes} onChange={(e) => setWeedForm({ ...weedForm, notes: e.target.value })} /></div>
          </div>
          <DialogFooter><Button className="rounded-full" disabled={savingWeed} onClick={saveWeed}>{savingWeed && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{L('Save & Analyze', 'சேமி & ஆய்வு', 'सेव और जांचें', 'Save & AI Check')}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Growth Photo AI Dialog */}
      <Dialog open={growthOpen} onOpenChange={setGrowthOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>{L('Crop Growth Photo & AI Check', 'வளர்ச்சி புகைப்படம்', 'फसल विकास फोटो', 'Valarchi Photo')}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <input ref={growthInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => setGrowthFile(e.target.files?.[0] || null)} />
            <div className="flex items-center justify-between rounded-2xl border border-dashed border-border p-3 text-xs">
              <span className="truncate">{growthFile ? growthFile.name : L('Upload crop growth photo', 'வளர்ச்சி புகைப்படம் சேர்', 'फसल की फोटो अपलोड करें', 'Payir valarchi photo upload pannunga')}</span>
              <div className="flex gap-1.5">
                <Button type="button" size="sm" variant="outline" className="rounded-full" onClick={() => snapOrPick(setGrowthFile, growthInputRef)}><Camera className="h-3.5 w-3.5" /></Button>
                <Button type="button" size="sm" variant="outline" className="rounded-full" onClick={() => growthInputRef.current?.click()}><Upload className="h-3.5 w-3.5" /></Button>
              </div>
            </div>
            <div><Label>{L('Date', 'தேதி', 'तिथि', 'Thethi')}</Label><Input type="date" value={growthForm.date} onChange={(e) => setGrowthForm({ ...growthForm, date: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>{L('Height (cm)', 'உயரம் (செ.மீ)', 'ऊंचाई (सेमी)', 'Height (cm)')}</Label><Input type="number" value={growthForm.height} onChange={(e) => setGrowthForm({ ...growthForm, height: e.target.value })} /></div>
              <div><Label>{L('Leaves', 'இலைகள்', 'पत्ते', 'Ilai')}</Label><Input type="number" value={growthForm.leaves} onChange={(e) => setGrowthForm({ ...growthForm, leaves: e.target.value })} /></div>
            </div>
            <div><Label>{L('Notes', 'குறிப்புகள்', 'नोट्स', 'Kurippu')}</Label><Textarea value={growthForm.notes} onChange={(e) => setGrowthForm({ ...growthForm, notes: e.target.value })} /></div>
          </div>
          <DialogFooter><Button className="rounded-full" disabled={savingGrowth} onClick={saveGrowth}>{savingGrowth && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{L('Save & Analyze', 'சேமி & ஆய்வு', 'सेव और जांचें', 'Save & AI Check')}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
