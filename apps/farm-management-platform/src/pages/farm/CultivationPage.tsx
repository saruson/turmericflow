import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Plus, Sprout, Wheat, NotebookPen, Droplets, FlaskConical, ShieldCheck, BookOpen } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@project/components/ui/tabs';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { PageHeader, stagger } from '../../components/Motion';
import { Panel, Empty, Chip, Stepper, FormDialog } from '../../components/Kit';
import { useApp } from '../../store/AppStore';
import { useFlow } from '../../store/FlowStore';
import { apiFetch } from '../../api/client';
import { pickLang } from '../../i18n';
import { enqueueOfflineItem } from '../../lib/offline';
import { fmtDate, fmtMoney } from '../../lib/format';
import { todayISO, uid } from '../../lib/storage';
import GrowthVideo from '../../components/GrowthVideo';
import type { Crop, CropStage } from '../../lib/flow';

const STAGES: CropStage[] = ['planted', 'growing', 'ready', 'harvested'];
const SEL = 'h-11 w-full rounded-xl border border-input bg-background/70 px-3 text-sm';

export default function CultivationPage() {
  const { user, locale, prefs, online, refreshPendingSync } = useApp();
  const { crops, harvest } = useFlow();
  const [adding, setAdding] = useState(false);
  const [logFor, setLogFor] = useState<Crop | null>(null);
  const [harvestFor, setHarvestFor] = useState<Crop | null>(null);

  // HOD sub-records loaded from MySQL
  const [seedTreatments, setSeedTreatments] = useState<any[]>([]);
  const [irrigations, setIrrigations] = useState<any[]>([]);
  const [fertilizers, setFertilizers] = useState<any[]>([]);

  const [seedOpen, setSeedOpen] = useState(false);
  const [irrOpen, setIrrOpen] = useState(false);
  const [fertOpen, setFertOpen] = useState(false);

  const [seedForm, setSeedForm] = useState({ variety: 'Erode Local', treatmentMethod: 'Trichoderma viride dip (4 g/kg)', chemicalOrBio: 'Bio-fungicide', treatmentDate: todayISO(), notes: '' });
  const [irrForm, setIrrForm] = useState({ plantingId: '', irrigationDate: todayISO(), method: 'drip', waterQuantityLiters: '8000', durationMinutes: '90', costInr: '0', notes: '' });
  const [fertForm, setFertForm] = useState({ plantingId: '', fertilizerName: 'Farmyard Manure + Neem Cake', quantityKg: '250', applicationDate: todayISO(), costInr: '2200', notes: '' });

  const L = (copy: { en: string; ta: string; hi: string; th: string }) => pickLang(prefs.lang, copy);
  const stageLabel: Record<CropStage, string> = {
    planted: L({ en: 'Planted', ta: 'நடப்பட்டது', hi: 'बुवाई पूर्ण', th: 'Nadavu aachu' }),
    growing: L({ en: 'Growing', ta: 'வளர்ச்சி', hi: 'बढ़ रहा है', th: 'Valaruthu' }),
    ready: L({ en: 'Ready', ta: 'அறுவடைக்குத் தயார்', hi: 'कटाई के लिए तैयार', th: 'Aruvadaikku thayar' }),
    harvested: L({ en: 'Harvested', ta: 'அறுவடை முடிந்தது', hi: 'कटाई पूर्ण', th: 'Aruvadai mudinjathu' }),
  };

  const loadDetails = () => {
    if (!online) return;
    apiFetch<{ seedTreatments: any[]; irrigations: any[]; fertilizers: any[] }>('/api/farmer/cultivation-details')
      .then((res) => {
        setSeedTreatments(res.seedTreatments || []);
        setIrrigations(res.irrigations || []);
        setFertilizers(res.fertilizers || []);
      })
      .catch(() => {});
  };

  useEffect(() => {
    if (user) loadDetails();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, online]);

  const mine = crops.list.filter((c) => c.userId === user?.id);
  const days = (iso: string) => Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 864e5));

  const saveSeedTreatment = async () => {
    if (!seedForm.variety || !seedForm.treatmentMethod) return;
    try {
      const res = await apiFetch<{ id: string; ai_recommendation: string }>('/api/farmer/seed-treatments', {
        method: 'POST',
        body: JSON.stringify(seedForm),
      });
      toast.success(L({ en: 'Seed treatment saved', ta: 'விதை நேர்த்தி சேமிக்கப்பட்டது', hi: 'बीज उपचार सेव हुआ', th: 'Vidhai treatment save aayiduchu' }));
      if (res.ai_recommendation) toast.info(res.ai_recommendation);
      setSeedOpen(false);
      loadDetails();
    } catch (err: any) {
      toast.error(err?.message || 'Could not save seed treatment');
    }
  };

  const saveIrrigation = async () => {
    const payload = {
      plantingId: irrForm.plantingId || mine[0]?.id || undefined,
      irrigationDate: irrForm.irrigationDate,
      method: irrForm.method,
      waterQuantityLiters: Number(irrForm.waterQuantityLiters || 0),
      durationMinutes: Number(irrForm.durationMinutes || 0),
      costInr: Number(irrForm.costInr || 0),
      notes: irrForm.notes,
    };
    if (!online) {
      enqueueOfflineItem('irrigation', payload);
      refreshPendingSync();
      setIrrigations((p) => [{ id: uid(), irrigation_date: payload.irrigationDate, method: payload.method, water_quantity_liters: payload.waterQuantityLiters, ai_suggestion: 'Saved offline' }, ...p]);
      setIrrOpen(false);
      toast.info(L({ en: 'Saved offline — will sync later', ta: 'ஆஃப்லைனில் சேமிக்கப்பட்டது', hi: 'ऑफ़लाइन सेव हुआ', th: 'Offline-la save aayiduchu' }));
      return;
    }
    try {
      const res = await apiFetch<{ ai_suggestion: string }>('/api/farmer/irrigation', { method: 'POST', body: JSON.stringify(payload) });
      toast.success(L({ en: 'Irrigation recorded', ta: 'நீர்ப்பாசனம் பதிவானது', hi: 'सिंचाई दर्ज हुई', th: 'Neerpaasanam pathivu aayiduchu' }));
      if (res.ai_suggestion) toast.info(res.ai_suggestion);
      setIrrOpen(false);
      loadDetails();
    } catch (err: any) {
      toast.error(err?.message || 'Could not save irrigation');
    }
  };

  const saveFertilizer = async () => {
    const payload = {
      plantingId: fertForm.plantingId || mine[0]?.id || undefined,
      fertilizerName: fertForm.fertilizerName,
      quantityKg: Number(fertForm.quantityKg || 0),
      applicationDate: fertForm.applicationDate,
      costInr: Number(fertForm.costInr || 0),
      notes: fertForm.notes,
    };
    if (!online) {
      enqueueOfflineItem('fertilizer', payload);
      refreshPendingSync();
      setFertilizers((p) => [{ id: uid(), application_date: payload.applicationDate, fertilizer_name: payload.fertilizerName, quantity_kg: payload.quantityKg, cost_inr: payload.costInr }, ...p]);
      setFertOpen(false);
      toast.info(L({ en: 'Saved offline — will sync later', ta: 'ஆஃப்லைனில் சேமிக்கப்பட்டது', hi: 'ऑफ़लाइन सेव हुआ', th: 'Offline-la save aayiduchu' }));
      return;
    }
    try {
      const res = await apiFetch<{ soil_recommendation: string }>('/api/farmer/fertilizers', { method: 'POST', body: JSON.stringify(payload) });
      toast.success(L({ en: 'Fertilizer & expense saved', ta: 'உரம் & செலவு சேமிக்கப்பட்டது', hi: 'उर्वरक और खर्च सेव हुआ', th: 'Uram & selavu save aayiduchu' }));
      if (res.soil_recommendation) toast.info(res.soil_recommendation);
      setFertOpen(false);
      loadDetails();
    } catch (err: any) {
      toast.error(err?.message || 'Could not save fertilizer');
    }
  };

  const totalFertSpend = fertilizers.reduce((s, f) => s + Number(f.cost_inr || 0), 0);

  return (
    <div>
      <PageHeader
        title={L({ en: 'Cultivation & Field Logs', ta: 'சாகுபடி & வயல் பதிவுகள்', hi: 'खेती और फसल प्रबंधन', th: 'Saagupadi & Vayal Pathivugal' })}
        subtitle={L({ en: 'Seed treatment, planting, irrigation, fertilizer & harvest.', ta: 'விதை நேர்த்தி, நடவு, நீர்ப்பாசனம், உரம் & அறுவடை.', hi: 'बीज उपचार, बुवाई, सिंचाई, उर्वरक और कटाई।', th: 'Vidhai treatment, nadavu, thanni, uram & aruvadai.' })}
        action={
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" className="h-11 rounded-full bg-background/60">
              <Link to="/app/diary"><BookOpen className="mr-1.5 h-4 w-4" />{L({ en: 'Work Diary', ta: 'நாட்குறிப்பு', hi: 'डायरी', th: 'Velai Diary' })}</Link>
            </Button>
            <Button className="h-11 rounded-full" onClick={() => setAdding(true)}>
              <Plus className="mr-1 h-4 w-4" />{L({ en: 'New planting', ta: 'புதிய நடவு', hi: 'नई बुवाई', th: 'Puthu nadavu' })}
            </Button>
          </div>
        }
      />

      <Tabs defaultValue="plantings">
        <TabsList className="mb-4 flex h-auto flex-wrap justify-start gap-1 rounded-2xl bg-muted/60 p-1">
          <TabsTrigger value="plantings" className="rounded-xl">{L({ en: 'Plantings', ta: 'நடவுகள்', hi: 'बुवाई', th: 'Nadavu' })}</TabsTrigger>
          <TabsTrigger value="seed" className="rounded-xl">{L({ en: 'Seed Treatment', ta: 'விதை நேர்த்தி', hi: 'बीज उपचार', th: 'Vidhai Treatment' })}</TabsTrigger>
          <TabsTrigger value="irrigation" className="rounded-xl">{L({ en: 'Irrigation', ta: 'நீர்ப்பாசனம்', hi: 'सिंचाई', th: 'Neerpaasanam' })}</TabsTrigger>
          <TabsTrigger value="fertilizer" className="rounded-xl">{L({ en: 'Fertilizer', ta: 'உர மேலாண்மை', hi: 'उर्वरक', th: 'Uram' })}</TabsTrigger>
        </TabsList>

        <TabsContent value="plantings">
          <motion.div variants={stagger} initial="hidden" animate="show" className="grid gap-4 lg:grid-cols-2">
            {mine.length === 0 && <Panel className="lg:col-span-2"><Empty icon={Sprout} text={L({ en: 'No plantings yet.', ta: 'நடவுகள் இன்னும் இல்லை.', hi: 'अभी कोई बुवाई नहीं।', th: 'Innum nadavu illai.' })} /></Panel>}
            {mine.map((c) => {
              const estSeedKg = (c as any).estimatedSeedKg ?? Math.round(c.area * 1000);
              return (
                <Panel key={c.id} title={`${c.variety} · ${c.area} ${L({ en: 'acre', ta: 'ஏக்கர்', hi: 'एकड़', th: 'ekkar' })}`} action={<Chip tone={c.stage === 'ready' ? 'gold' : c.stage === 'harvested' ? 'green' : 'muted'}>{stageLabel[c.stage]}</Chip>}>
                  <p className="mb-3 text-xs text-muted-foreground">
                    {L({ en: 'Planted', ta: 'நடவு', hi: 'बुवाई', th: 'Nadavu' })} {fmtDate(c.plantedOn, locale)} · {L({ en: 'day', ta: 'நாள்', hi: 'दिन', th: 'naal' })} {days(c.plantedOn)} / ~240 · {L({ en: 'Est. seed rhizomes', ta: 'தேவைப்படும் விதைக் கிழங்கு', hi: 'अनुमानित बीज', th: 'Thevaiyana vidhai' })}: <b>{estSeedKg.toLocaleString(locale)} kg</b>
                  </p>
                  <Stepper steps={STAGES.map((s) => stageLabel[s])} current={STAGES.indexOf(c.stage)} />
                  <ul className="mt-4 space-y-1.5 text-sm">
                    {c.logs.slice(0, 4).map((l) => (
                      <li key={l.id} className="flex gap-3 rounded-xl bg-background/50 px-3 py-2"><span className="w-16 shrink-0 text-xs text-muted-foreground">{fmtDate(l.date, locale, { day: 'numeric', month: 'short' })}</span>{l.text}</li>
                    ))}
                  </ul>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" className="h-10 rounded-full" onClick={() => setLogFor(c)}><NotebookPen className="mr-1 h-3.5 w-3.5" />{L({ en: 'Log activity', ta: 'செயல் சேர்', hi: 'कार्य लिखें', th: 'Velai serkku' })}</Button>
                    {c.stage !== 'harvested' && c.stage !== 'ready' && (
                      <Button size="sm" variant="outline" className="h-10 rounded-full" onClick={() => crops.patch(c.id, { stage: STAGES[STAGES.indexOf(c.stage) + 1] })}>
                        {stageLabel[STAGES[STAGES.indexOf(c.stage) + 1]]}
                      </Button>
                    )}
                    {c.stage === 'ready' && <Button size="sm" className="h-10 rounded-full" onClick={() => setHarvestFor(c)}><Wheat className="mr-1 h-3.5 w-3.5" />{L({ en: 'Record harvest', ta: 'அறுவடை பதிவு', hi: 'कटाई दर्ज करें', th: 'Aruvadai pathivu' })}</Button>}
                  </div>
                </Panel>
              );
            })}
          </motion.div>
          <div className="mt-6"><GrowthVideo title={L({ en: 'See the full growth cycle', ta: 'முழு வளர்ச்சி சுழற்சியைப் பாருங்கள்', hi: 'पूरा फसल चक्र देखें', th: 'Muzhu valarchi suzhalchi paaru' })} subtitle={L({ en: 'A quick timelapse of how turmeric grows.', ta: 'மஞ்சள் வளரும் விதம்.', hi: 'हल्दी कैसे बढ़ती है।', th: 'Manjal eppadi valaruthu nu paaru.' })} /></div>
        </TabsContent>

        <TabsContent value="seed">
          <Panel
            title={L({ en: 'Seed Rhizome Treatment', ta: 'விதைக் கிழங்கு நேர்த்தி', hi: 'बीज कंद उपचार', th: 'Vidhai Kizhangu Treatment' })}
            action={<Button className="h-10 rounded-full" onClick={() => setSeedOpen(true)}><Plus className="mr-1 h-4 w-4" />{L({ en: 'Record treatment', ta: 'பதிவு சேர்', hi: 'उपचार जोड़ें', th: 'Treatment serkku' })}</Button>}
          >
            <div className="mb-4 rounded-2xl border border-secondary/30 bg-secondary/10 p-3.5 text-xs">
              <div className="flex items-center gap-2 font-semibold text-secondary"><ShieldCheck className="h-4 w-4" />{L({ en: 'Recommended Treatment Practice', ta: 'பரிந்துரைக்கப்பட்ட விதை நேர்த்தி', hi: 'अनुशंसित बीज उपचार विधि', th: 'Parindhuraikkappatta Vidhai Treatment' })}</div>
              <p className="mt-1">{L({ en: 'Select healthy 30–40 g mother/finger rhizomes. Treat with Trichoderma viride (4 g/kg) or recommended bio-agent and shade-dry before planting to reduce rhizome rot.', ta: '30–40 கிராம் ஆரோக்கியமான விதைக் கிழங்குகளை டிரைக்கோடெர்மா விரிடி (4 கிராம்/கிலோ) மூலம் நேர்த்தி செய்து நிழலில் உலர்த்தி நடவும்.', hi: '30-40 ग्राम स्वस्थ कंदों को ट्राइकोडर्मा विरिडी (4 ग्राम/किग्रा) से उपचारित कर छाया में सुखाकर बोएं।', th: '30–40g nalla vidhai kizhangu eduthu Trichoderma viride (4g/kg) treatment panni nizhalil kaayavaithu nadunga.' })}</p>
            </div>
            {seedTreatments.length === 0 ? <Empty icon={ShieldCheck} text={L({ en: 'No seed treatments recorded yet.', ta: 'விதை நேர்த்தி பதிவுகள் இல்லை.', hi: 'अभी कोई बीज उपचार दर्ज नहीं है।', th: 'Innum seed treatment pathivu illai.' })} /> : (
              <ul className="space-y-2 text-sm">
                {seedTreatments.map((s) => (
                  <li key={s.id} className="rounded-2xl bg-background/50 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <b>{s.variety} · {s.treatment_method}</b>
                      <Chip tone="green">{fmtDate(String(s.treatment_date).slice(0, 10), locale)}</Chip>
                    </div>
                    {s.chemical_or_bio && <div className="mt-1 text-xs text-muted-foreground">{s.chemical_or_bio}</div>}
                    {s.ai_recommendation && <p className="mt-1.5 text-xs text-secondary">{s.ai_recommendation}</p>}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </TabsContent>

        <TabsContent value="irrigation">
          <Panel
            title={L({ en: 'Irrigation Management', ta: 'நீர்ப்பாசன மேலாண்மை', hi: 'सिंचाई प्रबंधन', th: 'Neerpaasanam' })}
            action={<Button className="h-10 rounded-full" onClick={() => setIrrOpen(true)}><Plus className="mr-1 h-4 w-4" />{L({ en: 'Log irrigation', ta: 'நீர்ப்பாசனம் சேர்', hi: 'सिंचाई दर्ज करें', th: 'Thanni pathivu' })}</Button>}
          >
            {irrigations.length === 0 ? <Empty icon={Droplets} text={L({ en: 'No irrigation records yet.', ta: 'நீர்ப்பாசனப் பதிவுகள் இல்லை.', hi: 'अभी कोई सिंचाई रिकॉर्ड नहीं।', th: 'Innum neerpaasana pathivu illai.' })} /> : (
              <ul className="space-y-2 text-sm">
                {irrigations.map((i) => (
                  <li key={i.id} className="rounded-2xl bg-background/50 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <b>{fmtDate(String(i.irrigation_date).slice(0, 10), locale)} · {String(i.method).toUpperCase()}</b>
                      <Chip tone="gold">{i.water_quantity_liters ? `${Number(i.water_quantity_liters).toLocaleString(locale)} L` : 'Logged'}</Chip>
                    </div>
                    {i.ai_suggestion && <p className="mt-1.5 text-xs text-secondary">{i.ai_suggestion}</p>}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </TabsContent>

        <TabsContent value="fertilizer">
          <Panel
            title={L({ en: 'Fertilizer Management', ta: 'உர மேலாண்மை', hi: 'उर्वरक प्रबंधन', th: 'Uram Nirvagam' })}
            action={<Button className="h-10 rounded-full" onClick={() => setFertOpen(true)}><Plus className="mr-1 h-4 w-4" />{L({ en: 'Record fertilizer', ta: 'உரம் சேர்', hi: 'उर्वरक दर्ज करें', th: 'Uram serkku' })}</Button>}
          >
            <div className="mb-4 flex items-center justify-between rounded-2xl bg-accent/15 p-3.5 text-sm">
              <span>{L({ en: 'Total fertilizer expenses recorded', ta: 'மொத்த உரச் செலவு', hi: 'कुल उर्वरक खर्च', th: 'Moththa uram selavu' })}</span>
              <b className="text-lg">{fmtMoney(totalFertSpend, locale)}</b>
            </div>
            {fertilizers.length === 0 ? <Empty icon={FlaskConical} text={L({ en: 'No fertilizer applications yet.', ta: 'உரப் பதிவுகள் இல்லை.', hi: 'अभी कोई उर्वरक रिकॉर्ड नहीं।', th: 'Innum uram pathivu illai.' })} /> : (
              <ul className="space-y-2 text-sm">
                {fertilizers.map((f) => (
                  <li key={f.id} className="rounded-2xl bg-background/50 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <b>{f.fertilizer_name} ({f.quantity_kg} kg)</b>
                      <div className="flex items-center gap-2">
                        <Chip tone="muted">{fmtDate(String(f.application_date).slice(0, 10), locale)}</Chip>
                        <span className="font-semibold">{fmtMoney(Number(f.cost_inr || 0), locale)}</span>
                      </div>
                    </div>
                    {f.soil_recommendation && <p className="mt-1.5 text-xs text-secondary">{f.soil_recommendation}</p>}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </TabsContent>
      </Tabs>

      {/* Existing dialogs preserved + HOD dialogs */}
      <FormDialog open={adding} onOpenChange={setAdding} title={L({ en: 'New planting', ta: 'புதிய நடவு', hi: 'नई बुवाई', th: 'Puthu nadavu' })} submit={L({ en: 'Save', ta: 'சேமி', hi: 'सेव', th: 'Save' })}
        fields={[
          { name: 'variety', label: L({ en: 'Seed variety', ta: 'மஞ்சள் வகை', hi: 'बीज किस्म', th: 'Vidhai vagai' }), required: true, initial: 'Erode Local' },
          { name: 'area', label: L({ en: 'Area (acres)', ta: 'பரப்பு (ஏக்கர்)', hi: 'क्षेत्रफल (एकड़)', th: 'Alavu (ekkar)' }), type: 'number', required: true },
          { name: 'date', label: L({ en: 'Planting date', ta: 'நடவு தேதி', hi: 'बुवाई तिथि', th: 'Nadavu thethi' }), type: 'date', required: true, initial: todayISO() },
        ]}
        onSubmit={(v) => {
          const area = Number(v.area);
          crops.add({ id: uid(), userId: user!.id, variety: v.variety, area, plantedOn: v.date, stage: 'planted', logs: [{ id: uid(), date: v.date, text: `Planted (est. ${Math.round(area * 1000)} kg seed rhizomes)` }] });
          toast.success(L({ en: 'Planting added', ta: 'நடவு சேர்க்கப்பட்டது', hi: 'बुवाई जोड़ी गई', th: 'Nadavu serkkappattathu' }));
        }} />
      <FormDialog open={!!logFor} onOpenChange={(o) => !o && setLogFor(null)} title={L({ en: 'Log activity', ta: 'செயல் பதிவு', hi: 'कार्य दर्ज करें', th: 'Velai pathivu' })} submit={L({ en: 'Add', ta: 'சேர்', hi: 'जोड़ें', th: 'Serkku' })}
        fields={[{ name: 'text', label: L({ en: 'What was done?', ta: 'என்ன வேலை செய்யப்பட்டது?', hi: 'क्या काम किया गया?', th: 'Enna velai seitheenga?' }), required: true }, { name: 'date', label: L({ en: 'Date', ta: 'தேதி', hi: 'तिथि', th: 'Thethi' }), type: 'date', required: true, initial: todayISO() }]}
        onSubmit={(v) => { if (logFor) crops.patch(logFor.id, (c) => ({ logs: [{ id: uid(), date: v.date, text: v.text }, ...c.logs] })); }} />
      <FormDialog open={!!harvestFor} onOpenChange={(o) => !o && setHarvestFor(null)} title={L({ en: 'Record harvest', ta: 'அறுவடை பதிவு', hi: 'कटाई दर्ज करें', th: 'Aruvadai pathivu' })} submit={L({ en: 'Create lot', ta: 'தொகுப்பு உருவாக்கு', hi: 'लॉट बनाएं', th: 'Lot uruvaakku' })}
        fields={[{ name: 'qty', label: L({ en: 'Fresh rhizomes (kg)', ta: 'பச்சை மஞ்சள் (கிலோ)', hi: 'ताज़ा हल्दी (किग्रा)', th: 'Pachai manjal (kg)' }), type: 'number', required: true }]}
        onSubmit={(v) => { if (harvestFor) { harvest(harvestFor, Number(v.qty)); toast.success(L({ en: 'Harvest saved. Find it in Harvest & Market.', ta: 'அறுவடை சேமிக்கப்பட்டது.', hi: 'कटाई सेव हो गई।', th: 'Aruvadai save aayiduchu.' })); } }} />

      <Dialog open={seedOpen} onOpenChange={setSeedOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>{L({ en: 'Record Seed Treatment', ta: 'விதை நேர்த்தி பதிவு', hi: 'बीज उपचार दर्ज करें', th: 'Vidhai Treatment Pathivu' })}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>{L({ en: 'Variety', ta: 'வகை', hi: 'किस्म', th: 'Vagai' })}</Label><Input value={seedForm.variety} onChange={(e) => setSeedForm({ ...seedForm, variety: e.target.value })} /></div>
            <div><Label>{L({ en: 'Treatment method', ta: 'நேர்த்தி முறை', hi: 'उपचार विधि', th: 'Treatment murai' })}</Label><Input value={seedForm.treatmentMethod} onChange={(e) => setSeedForm({ ...seedForm, treatmentMethod: e.target.value })} /></div>
            <div><Label>{L({ en: 'Bio-agent / input', ta: 'உயிரி / இடுபொருள்', hi: 'जैव-कारक / रसायन', th: 'Bio-agent / marundhu' })}</Label><Input value={seedForm.chemicalOrBio} onChange={(e) => setSeedForm({ ...seedForm, chemicalOrBio: e.target.value })} /></div>
            <div><Label>{L({ en: 'Date', ta: 'தேதி', hi: 'तिथि', th: 'Thethi' })}</Label><Input type="date" value={seedForm.treatmentDate} onChange={(e) => setSeedForm({ ...seedForm, treatmentDate: e.target.value })} /></div>
          </div>
          <DialogFooter><Button className="rounded-full" onClick={saveSeedTreatment}>{L({ en: 'Save', ta: 'சேமி', hi: 'सेव', th: 'Save' })}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={irrOpen} onOpenChange={setIrrOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>{L({ en: 'Record Irrigation', ta: 'நீர்ப்பாசனப் பதிவு', hi: 'सिंचाई दर्ज करें', th: 'Thanni Pathivu' })}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>{L({ en: 'Date', ta: 'தேதி', hi: 'तिथि', th: 'Thethi' })}</Label><Input type="date" value={irrForm.irrigationDate} onChange={(e) => setIrrForm({ ...irrForm, irrigationDate: e.target.value })} /></div>
            <div><Label>{L({ en: 'Method', ta: 'முறை', hi: 'तरीका', th: 'Murai' })}</Label>
              <select className={SEL} value={irrForm.method} onChange={(e) => setIrrForm({ ...irrForm, method: e.target.value })}>
                <option value="drip">Drip</option><option value="furrow">Furrow</option><option value="sprinkler">Sprinkler</option><option value="rain">Rain-fed</option>
              </select></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>{L({ en: 'Water (liters)', ta: 'தண்ணீர் (லிட்டர்)', hi: 'पानी (लीटर)', th: 'Thanni (liters)' })}</Label><Input type="number" value={irrForm.waterQuantityLiters} onChange={(e) => setIrrForm({ ...irrForm, waterQuantityLiters: e.target.value })} /></div>
              <div><Label>{L({ en: 'Cost (₹)', ta: 'செலவு (₹)', hi: 'खर्च (₹)', th: 'Selavu (₹)' })}</Label><Input type="number" value={irrForm.costInr} onChange={(e) => setIrrForm({ ...irrForm, costInr: e.target.value })} /></div>
            </div>
          </div>
          <DialogFooter><Button className="rounded-full" onClick={saveIrrigation}>{L({ en: 'Save', ta: 'சேமி', hi: 'सेव', th: 'Save' })}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={fertOpen} onOpenChange={setFertOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>{L({ en: 'Record Fertilizer', ta: 'உரப் பதிவு', hi: 'उर्वरक दर्ज करें', th: 'Uram Pathivu' })}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>{L({ en: 'Fertilizer name', ta: 'உரத்தின் பெயர்', hi: 'उर्वरक का नाम', th: 'Uram peyar' })}</Label><Input value={fertForm.fertilizerName} onChange={(e) => setFertForm({ ...fertForm, fertilizerName: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>{L({ en: 'Quantity (kg)', ta: 'அளவு (கிலோ)', hi: 'मात्रा (किग्रा)', th: 'Alavu (kg)' })}</Label><Input type="number" value={fertForm.quantityKg} onChange={(e) => setFertForm({ ...fertForm, quantityKg: e.target.value })} /></div>
              <div><Label>{L({ en: 'Expense (₹)', ta: 'செலவு (₹)', hi: 'खर्च (₹)', th: 'Selavu (₹)' })}</Label><Input type="number" value={fertForm.costInr} onChange={(e) => setFertForm({ ...fertForm, costInr: e.target.value })} /></div>
            </div>
            <div><Label>{L({ en: 'Application date', ta: 'இட்ட தேதி', hi: 'उपयोग तिथि', th: 'Potta thethi' })}</Label><Input type="date" value={fertForm.applicationDate} onChange={(e) => setFertForm({ ...fertForm, applicationDate: e.target.value })} /></div>
          </div>
          <DialogFooter><Button className="rounded-full" onClick={saveFertilizer}>{L({ en: 'Save & Add Expense', ta: 'சேமி', hi: 'सेव करें', th: 'Save pannu' })}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
