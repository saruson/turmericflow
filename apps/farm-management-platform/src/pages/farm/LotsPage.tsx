import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Package, Warehouse, Store, Truck, Users, Plus, Factory, Camera, Sparkles, Loader2, ShieldAlert } from 'lucide-react';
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
import { apiFetch, resolveMediaUrl } from '../../api/client';
import { pickLang } from '../../i18n';
import { capturePhotoAsFile, isNativeAndroid } from '../../lib/native';
import { fmtMoney, fmtDate } from '../../lib/format';
import { JOURNEY, PROCESS_STEPS, lotStep, type Lot } from '../../lib/flow';
import { todayISO, uid } from '../../lib/storage';
import LotActions from './LotActions';

const FULL_STAGES = ['separation', 'processing', 'boiling', 'polishing', 'drying', 'grading', 'quality', 'storage'] as const;
const SEL = 'h-10 w-full rounded-xl border border-input bg-background/70 px-3 text-sm';

export default function LotsPage() {
  const { user, locale, prefs, online } = useApp();
  const { lots, shipments, jobs, nameOf } = useFlow();
  const [jobOpen, setJobOpen] = useState(false);

  // Processing & Quality state from MySQL
  const [batches, setBatches] = useState<any[]>([]);
  const [procRecords, setProcRecords] = useState<any[]>([]);
  const [grades, setGrades] = useState<any[]>([]);
  const [batchOpen, setBatchOpen] = useState(false);
  const [stageFor, setStageFor] = useState<any | null>(null);
  const [gradeFor, setGradeFor] = useState<any | null>(null);
  const [gradeFile, setGradeFile] = useState<File | null>(null);
  const [busyStage, setBusyStage] = useState(false);
  const [busyGrade, setBusyGrade] = useState(false);
  const gradeInputRef = useRef<HTMLInputElement>(null);

  const [stageForm, setStageForm] = useState({
    stage: 'boiling',
    processingDate: todayISO(),
    inputQtyKg: '',
    outputQtyKg: '',
    dryingDetails: 'Sun-dried on clean tarpaulin 10–12 days',
    moisturePct: '9.5',
    qualityGrade: 'A',
    storageLocation: '',
    notes: '',
  });

  const L = (copy: { en: string; ta: string; hi: string; th: string }) => pickLang(prefs.lang, copy);

  const loadProcessing = () => {
    if (!online || !user) return;
    apiFetch<{ batches: any[]; records: any[]; grades: any[] }>('/api/farmer/processing')
      .then((res) => {
        setBatches(res.batches || []);
        setProcRecords(res.records || []);
        setGrades(res.grades || []);
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadProcessing();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, online]);

  const mine = lots.list.filter((l) => l.farmerId === user?.id);
  const myJobs = jobs.list.filter((j) => j.farmerId === user?.id);
  const revenue = mine.reduce((s, l) => s + (l.soldPrice ?? 0) * l.qtyKg, 0);

  const saveStageUpdate = async () => {
    if (!stageFor) return;
    setBusyStage(true);
    try {
      const res = await apiFetch<{ aiGuidance?: string }>(`/api/farmer/processing/batches/${stageFor.id}/stage`, {
        method: 'POST',
        body: JSON.stringify({
          ...stageForm,
          inputQtyKg: stageForm.inputQtyKg ? Number(stageForm.inputQtyKg) : undefined,
          outputQtyKg: stageForm.outputQtyKg ? Number(stageForm.outputQtyKg) : undefined,
          moisturePct: stageForm.moisturePct ? Number(stageForm.moisturePct) : undefined,
          lang: prefs.lang,
        }),
      });
      toast.success(L({ en: 'Processing stage saved', ta: 'செயலாக்க நிலை சேமிக்கப்பட்டது', hi: 'प्रसंस्करण चरण सेव हुआ', th: 'Processing stage save aayiduchu' }));
      if (res.aiGuidance) toast.info(res.aiGuidance);
      setStageFor(null);
      loadProcessing();
    } catch (err: any) {
      toast.error(err?.message || 'Error updating batch');
    } finally {
      setBusyStage(false);
    }
  };

  const uploadGradePhoto = async () => {
    if (!gradeFile) return toast.error(L({ en: 'Select a turmeric photo first', ta: 'மஞ்சள் புகைப்படம் தேர்வு செய்க', hi: 'हल्दी की फोटो चुनें', th: 'Manjal photo select pannunga' }));
    setBusyGrade(true);
    try {
      const fd = new FormData();
      fd.append('photo', gradeFile);
      if (gradeFor?.id) fd.append('batchId', gradeFor.id);
      fd.append('lang', prefs.lang);
      const res = await apiFetch<{ estimatedGrade: string; aiEstimate?: any }>('/api/farmer/processing/grade-photo', { method: 'POST', body: fd });
      toast.success(`Estimated Grade: ${res.estimatedGrade} (indicative only — not lab certification)`);
      setGradeFor(null);
      setGradeFile(null);
      loadProcessing();
    } catch (err: any) {
      toast.error(err?.message || 'Could not analyze grade photo');
    } finally {
      setBusyGrade(false);
    }
  };

  return (
    <div>
      <PageHeader
        title={L({ en: 'Harvest, Processing & Market', ta: 'அறுவடை, பதப்படுத்துதல் & சந்தை', hi: 'कटाई, प्रसंस्करण और बाज़ार', th: 'Aruvadai, Processing & Market' })}
        subtitle={L({ en: 'Separation → Processing → Boiling → Polishing → Drying → Grading → Quality → Storage → Sale.', ta: 'பிரித்தல் → கொதிக்க வைத்தல் → பாலிஷ் → உலர்த்துதல் → தரம் → சேமிப்பு → விற்பனை.', hi: 'पृथक्करण → उबालना → पॉलिशिंग → सुखाना → ग्रेडिंग → गुणवत्ता → भंडारण → बिक्री।', th: 'Pirithal → Vega vaithal → Polish → Kaayavaithal → Grade → Semippu → Sale.' })}
      />

      <Tabs defaultValue="lots">
        <TabsList className="mb-4 flex h-auto flex-wrap justify-start gap-1 rounded-2xl bg-muted/60 p-1">
          <TabsTrigger value="lots" className="rounded-xl">{L({ en: 'My Lots & Sales', ta: 'என் தொகுப்புகள்', hi: 'मेरे लॉट और बिक्री', th: 'En Lots & Sales' })}</TabsTrigger>
          <TabsTrigger value="processing" className="rounded-xl">{L({ en: 'Processing & Quality', ta: 'பதப்படுத்துதல் & தரம்', hi: 'प्रसंस्करण और गुणवत्ता', th: 'Processing & Quality' })}</TabsTrigger>
        </TabsList>

        <TabsContent value="lots">
          <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Mini icon={Package} label={L({ en: 'Lots', ta: 'தொகுப்புகள்', hi: 'लॉट', th: 'Lots' })} value={String(mine.length)} />
              <Mini icon={Warehouse} label={L({ en: 'In storage', ta: 'சேமிப்பில்', hi: 'भंडारण में', th: 'Semippil' })} value={String(mine.filter((l) => l.storage === 'stored' && l.listing !== 'sold').length)} />
              <Mini icon={Store} label={L({ en: 'Listed', ta: 'விற்பனைக்கு', hi: 'बिक्री के लिए', th: 'Listed' })} value={String(mine.filter((l) => l.listing === 'listed').length)} />
              <Mini icon={Truck} label={L({ en: 'Sales', ta: 'விற்பனை', hi: 'बिक्री राशि', th: 'Sales' })} value={fmtMoney(revenue, locale)} />
            </div>
            {mine.length === 0 && <Panel><Empty icon={Package} text={L({ en: 'Record a harvest in Cultivation to create your first lot.', ta: 'முதல் தொகுப்பை உருவாக்க சாகுபடியில் அறுவடையைப் பதிவு செய்யுங்கள்.', hi: 'पहला लॉट बनाने के लिए खेती में कटाई दर्ज करें।', th: 'Cultivation-la aruvadai pathivu panna mudhal lot varum.' })} /></Panel>}
            {mine.map((l) => <LotCard key={l.id} lot={l} step={lotStep(l, shipments.list)} />)}
            <Panel title={L({ en: 'Hired help', ta: 'வேலை ஆட்கள்', hi: 'मज़दूर सहायता', th: 'Velai Aatkal' })} action={<Button size="sm" className="rounded-full" onClick={() => setJobOpen(true)}><Plus className="mr-1 h-3.5 w-3.5" />{L({ en: 'Post job', ta: 'வேலை சேர்', hi: 'काम पोस्ट करें', th: 'Job post pannu' })}</Button>}>
              {myJobs.length === 0 ? <Empty icon={Users} text={L({ en: 'No jobs posted.', ta: 'வேலைகள் இல்லை.', hi: 'कोई काम पोस्ट नहीं।', th: 'Velai post pannala.' })} /> : (
                <ul className="space-y-2 text-sm">
                  {myJobs.map((j) => (
                    <li key={j.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-background/50 px-3 py-2.5">
                      <span className="min-w-0 flex-1">{j.title}</span>
                      <span className="text-xs text-muted-foreground">{fmtDate(j.date, locale, { day: 'numeric', month: 'short' })} · {fmtMoney(j.wage, locale)}/day</span>
                      <Chip tone={j.status === 'done' ? 'green' : j.status === 'taken' ? 'gold' : 'muted'}>{j.status === 'open' ? 'Open' : j.status === 'taken' ? `Taken by ${nameOf(j.workerId)}` : 'Done'}</Chip>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </motion.div>
        </TabsContent>

        <TabsContent value="processing">
          <div className="space-y-4">
            <div className="flex items-start gap-2 rounded-2xl border border-accent/40 bg-accent/10 p-3 text-xs">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-clay" />
              <span>{L({ en: 'AI visual grade estimates are indicative only and do NOT replace laboratory curcumin or quality certification.', ta: 'AI படத் தர மதிப்பீடு தோராயம் மட்டுமே; ஆய்வக சான்றிதழ் அல்ல.', hi: 'AI ग्रेड अनुमान केवल प्रारंभिक है, प्रयोगशाला प्रमाणन नहीं।', th: 'AI photo grade estimate mattume; lab certification kidaiyathu.' })}</span>
            </div>

            <Panel
              title={L({ en: 'Turmeric Processing Batches', ta: 'மஞ்சள் பதப்படுத்தும் தொகுப்புகள்', hi: 'हल्दी प्रसंस्करण बैच', th: 'Processing Batches' })}
              action={<Button size="sm" className="rounded-full" onClick={() => setBatchOpen(true)}><Plus className="mr-1 h-4 w-4" />{L({ en: 'New batch', ta: 'புதிய பேட்ச்', hi: 'नया बैच', th: 'Puthu batch' })}</Button>}
            >
              {batches.length === 0 ? <Empty icon={Factory} text={L({ en: 'No processing batches yet. Create one or record a harvest.', ta: 'பதப்படுத்தும் தொகுப்புகள் இல்லை.', hi: 'कोई प्रसंस्करण बैच नहीं।', th: 'Innum processing batch illai.' })} /> : (
                <div className="space-y-4">
                  {batches.map((b) => {
                    const idx = FULL_STAGES.indexOf(b.current_stage);
                    const bRecs = procRecords.filter((r) => r.batch_id === b.id);
                    return (
                      <div key={b.id} className="rounded-2xl bg-background/50 p-4 text-sm">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <b>{b.batch_number} · {b.variety}</b>
                            <div className="text-xs text-muted-foreground">
                              Raw: {Number(b.raw_qty_kg).toLocaleString(locale)} kg {b.final_qty_kg ? `→ Final: ${Number(b.final_qty_kg).toLocaleString(locale)} kg` : ''} {b.quality_grade ? `· Grade ${b.quality_grade}` : ''}
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <Button size="sm" variant="outline" className="rounded-full" onClick={() => { setStageFor(b); setStageForm((f) => ({ ...f, stage: FULL_STAGES[Math.min(FULL_STAGES.length - 1, Math.max(0, idx + 1))] })); }}>
                              {L({ en: 'Update stage', ta: 'நிலை புதுப்பி', hi: 'चरण अपडेट', th: 'Stage update' })}
                            </Button>
                            <Button size="sm" className="rounded-full" onClick={() => setGradeFor(b)}>
                              <Camera className="mr-1 h-3.5 w-3.5" />{L({ en: 'AI Grade Photo', ta: 'AI தரப் படம்', hi: 'AI ग्रेड फोटो', th: 'AI Grade Photo' })}
                            </Button>
                          </div>
                        </div>
                        <Stepper steps={FULL_STAGES.map((s) => s[0].toUpperCase() + s.slice(1))} current={Math.max(0, idx)} />
                        {bRecs[0]?.ai_guidance && (
                          <div className="mt-3 flex items-start gap-2 rounded-xl bg-secondary/10 p-2.5 text-xs text-secondary">
                            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                            <span>{bRecs[0].ai_guidance}</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </Panel>

            {grades.length > 0 && (
              <Panel title={L({ en: 'Quality & Grade Assessments', ta: 'தர மதிப்பீடுகள்', hi: 'गुणवत्ता और ग्रेड रिपोर्ट', th: 'Quality & Grade Reports' })}>
                <div className="grid gap-3 sm:grid-cols-2">
                  {grades.map((g) => {
                    const est = typeof g.ai_grade_estimate === 'string' ? (() => { try { return JSON.parse(g.ai_grade_estimate); } catch { return null; } })() : g.ai_grade_estimate;
                    return (
                      <div key={g.id} className="rounded-2xl bg-background/50 p-3.5 text-sm">
                        <div className="flex items-center justify-between">
                          <Chip tone="green">Grade {g.grade} (Est.)</Chip>
                          <span className="text-xs text-muted-foreground">{fmtDate(String(g.graded_on).slice(0, 10), locale)}</span>
                        </div>
                        {g.photo_url && <img src={resolveMediaUrl(g.photo_url)} alt="Turmeric grade" className="mt-2 h-32 w-full rounded-xl object-cover" />}
                        {est?.identifiedCondition && <p className="mt-2 text-xs">{est.identifiedCondition}</p>}
                        {est?.disclaimer && <p className="mt-1 text-[11px] text-muted-foreground">{est.disclaimer}</p>}
                      </div>
                    );
                  })}
                </div>
              </Panel>
            )}
          </div>
        </TabsContent>
      </Tabs>

      <FormDialog open={jobOpen} onOpenChange={setJobOpen} title={L({ en: 'Post a job', ta: 'வேலை பதிவு', hi: 'काम पोस्ट करें', th: 'Job post pannu' })} submit={L({ en: 'Post', ta: 'வெளியிடு', hi: 'पोस्ट करें', th: 'Post pannu' })}
        fields={[{ name: 'title', label: 'Work', required: true }, { name: 'date', label: 'Date', type: 'date', required: true, initial: todayISO() }, { name: 'wage', label: 'Daily wage (₹)', type: 'number', required: true, initial: '500' }]}
        onSubmit={(v) => { jobs.add({ id: uid(), farmerId: user!.id, title: v.title, date: v.date, wage: Number(v.wage), kind: 'field', status: 'open' }); toast.success('Job posted for workers'); }} />

      <FormDialog open={batchOpen} onOpenChange={setBatchOpen} title="New Processing Batch" submit="Create Batch"
        fields={[{ name: 'batchNumber', label: 'Batch number', initial: `TF-${Math.floor(1000 + Math.random() * 9000)}`, required: true }, { name: 'variety', label: 'Variety', initial: 'Erode Local', required: true }, { name: 'rawQtyKg', label: 'Raw quantity (kg)', type: 'number', required: true }]}
        onSubmit={async (v) => {
          try {
            await apiFetch('/api/farmer/processing/batches', { method: 'POST', body: JSON.stringify({ batchNumber: v.batchNumber, variety: v.variety, rawQtyKg: Number(v.rawQtyKg), startedOn: todayISO() }) });
            loadProcessing();
            toast.success('Batch created');
          } catch (err: any) { toast.error(err?.message || 'Error creating batch'); }
        }} />

      <Dialog open={!!stageFor} onOpenChange={(o) => !o && setStageFor(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Update Batch {stageFor?.batch_number}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Stage</Label><select className={SEL} value={stageForm.stage} onChange={(e) => setStageForm({ ...stageForm, stage: e.target.value })}>{FULL_STAGES.map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}</select></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Date</Label><Input type="date" value={stageForm.processingDate} onChange={(e) => setStageForm({ ...stageForm, processingDate: e.target.value })} /></div>
              <div><Label>Output qty (kg)</Label><Input type="number" value={stageForm.outputQtyKg} onChange={(e) => setStageForm({ ...stageForm, outputQtyKg: e.target.value })} /></div>
            </div>
            <div><Label>Drying details</Label><Input value={stageForm.dryingDetails} onChange={(e) => setStageForm({ ...stageForm, dryingDetails: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Moisture %</Label><Input type="number" step="0.1" value={stageForm.moisturePct} onChange={(e) => setStageForm({ ...stageForm, moisturePct: e.target.value })} /></div>
              <div><Label>Grade</Label><select className={SEL} value={stageForm.qualityGrade} onChange={(e) => setStageForm({ ...stageForm, qualityGrade: e.target.value })}><option value="A">Grade A</option><option value="B">Grade B</option><option value="C">Grade C</option></select></div>
            </div>
            <div><Label>Storage bay / warehouse</Label><Input value={stageForm.storageLocation} onChange={(e) => setStageForm({ ...stageForm, storageLocation: e.target.value })} /></div>
          </div>
          <DialogFooter><Button className="rounded-full" disabled={busyStage} onClick={saveStageUpdate}>{busyStage && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Save Stage</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!gradeFor} onOpenChange={(o) => !o && setGradeFor(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>AI Grade Estimation — {gradeFor?.batch_number}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <input ref={gradeInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => setGradeFile(e.target.files?.[0] || null)} />
            <p className="text-xs text-muted-foreground">Upload or capture a clear photo of dried/polished turmeric fingers. Visual estimate only — not lab certification.</p>
            <div className="flex gap-2">
              <Button type="button" variant="outline" className="flex-1 rounded-full" onClick={async () => {
                if (isNativeAndroid()) {
                  const f = await capturePhotoAsFile('camera');
                  if (f) { setGradeFile(f); return; }
                }
                gradeInputRef.current?.click();
              }}><Camera className="mr-1.5 h-4 w-4" />Camera</Button>
              <Button type="button" variant="outline" className="flex-1 rounded-full" onClick={() => gradeInputRef.current?.click()}>Select Image</Button>
            </div>
            {gradeFile && <div className="text-xs font-medium text-secondary">Selected: {gradeFile.name}</div>}
          </div>
          <DialogFooter><Button className="rounded-full" disabled={busyGrade} onClick={uploadGradePhoto}>{busyGrade && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Estimate Grade</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Mini({ icon: Icon, label, value }: { icon: typeof Package; label: string; value: string }) {
  return (
    <motion.div className="glass rounded-3xl p-4" whileHover={{ y: -2 }}>
      <Icon className="mb-2 h-4 w-4 text-clay" />
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-lg font-semibold">{value}</div>
    </motion.div>
  );
}

function LotCard({ lot, step }: { lot: Lot; step: number }) {
  const { locale } = useApp();
  return (
    <Panel title={`${lot.code} · ${lot.variety}`} action={<span className="text-sm text-muted-foreground">{lot.qtyKg.toLocaleString(locale)} kg{lot.grade ? ` · Grade ${lot.grade}` : ''}</span>}>
      <Stepper steps={JOURNEY} current={step} />
      {lot.processed < PROCESS_STEPS.length && (
        <p className="mt-3 text-xs text-muted-foreground">Processing: {lot.processed}/{PROCESS_STEPS.length} — next {PROCESS_STEPS[lot.processed]}</p>
      )}
      <div className="mt-4"><LotActions lot={lot} /></div>
    </Panel>
  );
}
