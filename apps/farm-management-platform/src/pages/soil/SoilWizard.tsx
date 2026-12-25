import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Loader2, Pencil, Sparkles, ArrowLeft, ArrowRight, Camera, FileUp, FileCheck2, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { cn } from '@project/components/lib/utils';
import { PageHeader } from '../../components/Motion';
import { FarmStep, SoilStep, WaterStep } from './WizardSteps';
import { analyseSoil, emptyInput } from '../../lib/soil';
import { read, remove, uid, write, isObject } from '../../lib/storage';
import { apiFetch, getAuthToken } from '../../api/client';
import { capturePhotoAsFile, isNativeAndroid } from '../../lib/native';
import { pickLang, type TFn } from '../../i18n';
import type { Assessment, AssessmentInput, SoilAIExplanation } from '../../lib/types';
import { useApp } from '../../store/AppStore';

const STEPS = ['soil.step1', 'soil.step2', 'soil.step3', 'soil.step4'];

function validate(step: number, v: AssessmentInput, t: TFn) {
  const e: Record<string, string> = {};
  const range = (k: keyof AssessmentInput, min: number, max: number) => {
    const s = String(v[k] ?? '').trim();
    if (!s) return;
    const n = Number(s);
    if (isNaN(n) || n < min || n > max) e[k] = t('err.range', { min, max });
  };
  if (step === 0) {
    (['farmName', 'state', 'district', 'village'] as const).forEach((k) => { if (!v[k].trim()) e[k] = t('err.required'); });
    if (!v.landArea.trim()) e.landArea = t('err.required');
    else range('landArea', 0.01, 10000);
    range('lat', -90, 90);
    range('lng', -180, 180);
  }
  if (step === 1) {
    if (!v.soilType) e.soilType = t('err.required');
    range('ph', 0, 14);
    range('nitrogen', 0, 2000);
    range('phosphorus', 0, 2000);
    range('potassium', 0, 2000);
    range('organicCarbon', 0, 10);
    range('electricalConductivity', 0, 20);
    range('moisture', 0, 100);
  }
  if (step === 2) {
    if (!v.irrigation) e.irrigation = t('err.required');
    if (!v.drainage) e.drainage = t('err.required');
  }
  return e;
}

export default function SoilWizard() {
  const { t, user, prefs, online, setAssessments, notify } = useApp();
  const nav = useNavigate();
  const key = 'soilDraft.' + user?.id;
  const fileRef = useRef<HTMLInputElement>(null);
  const [v, setV] = useState<AssessmentInput>(() => {
    const d = read<Partial<AssessmentInput>>(key, {}, isObject);
    return {
      ...emptyInput(),
      farmName: user?.farmName ?? '',
      state: user?.state ?? '',
      district: user?.district ?? '',
      village: user?.village ?? '',
      landArea: user?.landArea ? String(user.landArea) : '',
      unit: user?.landUnit ?? 'acre',
      ...d,
    };
  });
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [uploadingCert, setUploadingCert] = useState(false);
  const [certMeta, setCertMeta] = useState<{
    certificateUrl?: string;
    certificateName?: string;
    certificateMime?: string;
    extractedLab?: Record<string, unknown> | null;
    aiExplanation?: SoilAIExplanation | null;
  }>({});

  useEffect(() => write(key, v), [key, v]);
  const set = (p: Partial<AssessmentInput>) => setV((c) => ({ ...c, ...p }));

  const processCertificateFile = async (file: File) => {
    setUploadingCert(true);
    try {
      const fd = new FormData();
      fd.append('certificate', file);
      fd.append('lang', prefs.lang);
      const res = await apiFetch<{
        certificateUrl: string;
        certificateName: string;
        certificateMime: string;
        aiConfigured: boolean;
        aiResult?: { extracted?: Record<string, any>; analysis?: SoilAIExplanation; aiModel?: string };
        aiError?: string;
      }>('/api/farmer/soil/upload', { method: 'POST', body: fd });

      const ex = res.aiResult?.extracted;
      if (ex) {
        set({
          ...(ex.soilType ? { soilType: ex.soilType } : {}),
          ...(ex.ph != null ? { ph: String(ex.ph) } : {}),
          ...(ex.nitrogen != null ? { nitrogen: String(ex.nitrogen) } : {}),
          ...(ex.phosphorus != null ? { phosphorus: String(ex.phosphorus) } : {}),
          ...(ex.potassium != null ? { potassium: String(ex.potassium) } : {}),
          ...(ex.organicCarbon != null ? { organicCarbon: String(ex.organicCarbon) } : {}),
          ...(ex.electricalConductivity != null ? { electricalConductivity: String(ex.electricalConductivity) } : {}),
          ...(ex.moisture != null ? { moisture: String(ex.moisture) } : {}),
        });
        toast.success(pickLang(prefs.lang, {
          en: 'Lab certificate uploaded and verified values extracted!',
          ta: 'மண் அறிக்கை பதிவேற்றப்பட்டு மதிப்புகள் பிரித்தெடுக்கப்பட்டன!',
          hi: 'मिट्टी रिपोर्ट अपलोड हुई और मान निकाले गए!',
          th: 'Lab certificate upload aagi values extract aayiduchu!',
        }));
      } else {
        toast.info(res.aiError || pickLang(prefs.lang, {
          en: 'Certificate saved. Enter or verify the lab values below.',
          ta: 'சான்றிதழ் சேமிக்கப்பட்டது. கீழே மதிப்புகளை உள்ளிடவும்.',
          hi: 'रिपोर्ट सेव हो गई। नीचे मान दर्ज करें।',
          th: 'Certificate save aayiduchu. Keela values podunga.',
        }));
      }
      setCertMeta({
        certificateUrl: res.certificateUrl,
        certificateName: res.certificateName,
        certificateMime: res.certificateMime,
        extractedLab: ex || null,
        aiExplanation: res.aiResult?.analysis ? { ...res.aiResult.analysis, aiModel: res.aiResult.aiModel } : null,
      });
    } catch (err: any) {
      toast.error(err?.message || t('err.generic'));
    } finally {
      setUploadingCert(false);
    }
  };

  const onFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) await processCertificateFile(file);
  };

  const onCapturePhoto = async () => {
    if (isNativeAndroid()) {
      try {
        const f = await capturePhotoAsFile('camera');
        if (f) { await processCertificateFile(f); return; }
      } catch { /* fallback */ }
    }
    fileRef.current?.click();
  };

  const go = (n: number) => {
    if (n > step) {
      for (let s = step; s < n; s++) {
        const e = validate(s, v, t);
        if (Object.keys(e).length) { setErrors(e); setStep(s); return; }
      }
    }
    setErrors({});
    setDir(n > step ? 1 : -1);
    setStep(n);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const analyse = async (targetPath?: string) => {
    if (!user) return;
    const payloadInput: AssessmentInput = {
      ...v,
      farmName: v.farmName.trim() || user.farmName || `${user.name}'s Farm`,
      state: v.state.trim() || user.state || 'Tamil Nadu',
      district: v.district.trim() || user.district || 'Erode',
      village: v.village.trim() || user.village || 'Main Block',
      landArea: v.landArea.trim() || String(user.landArea || '1'),
      soilType: v.soilType || 'loamy',
      irrigation: v.irrigation || 'yes',
      drainage: v.drainage || 'good',
    };
    setBusy(true);
    try {
      if (getAuthToken() && online) {
        const res = await apiFetch<{ assessment: Assessment }>('/api/farmer/soil', {
          method: 'POST',
          body: JSON.stringify({
            input: payloadInput,
            certificateUrl: certMeta.certificateUrl,
            certificateName: certMeta.certificateName,
            certificateMime: certMeta.certificateMime,
            extractedLab: certMeta.extractedLab,
            aiExplanation: certMeta.aiExplanation,
            lang: prefs.lang,
          }),
        });
        setAssessments((l) => [res.assessment, ...l]);
        notify(user.id, 'assessment', { farm: payloadInput.farmName, status: res.assessment.result.status });
        remove(key);
        toast.success(t('soil.saved'));
        nav(targetPath || `/app/soil/${res.assessment.id}`);
        return;
      }
    } catch (err: any) {
      toast.error(err?.message || t('err.generic'));
    } finally {
      setBusy(false);
    }

    // Offline fallback deterministic assessment
    const result = analyseSoil(payloadInput);
    const a: Assessment = { id: uid(), userId: user.id, createdAt: new Date().toISOString(), input: payloadInput, result, aiExplanation: certMeta.aiExplanation ?? undefined };
    setAssessments((l) => [a, ...l]);
    notify(user.id, 'assessment', { farm: payloadInput.farmName, status: result.status });
    remove(key);
    toast.success(t('soil.saved'));
    nav(targetPath || `/app/soil/${a.id}`);
  };

  const Step = [FarmStep, SoilStep, WaterStep][step];
  return (
    <div>
      <PageHeader title={t('soil.title')} subtitle={t('soil.subtitle')} />

      {/* Lab Certificate Upload & Camera Capture Card */}
      <div className="glass mb-6 flex flex-col gap-3 rounded-3xl p-4 sm:flex-row sm:items-center sm:justify-between md:p-5">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-sm font-semibold">
            {certMeta.certificateName ? <FileCheck2 className="h-4 w-4 text-secondary" /> : <Sparkles className="h-4 w-4 text-clay" />}
            <span>{t('soil.uploadCert')}</span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {certMeta.certificateName
              ? `${certMeta.certificateName}`
              : pickLang(prefs.lang, {
                  en: 'AI extracts only printed lab values (pH, N, P, K, OC, EC) — missing values are never invented.',
                  ta: 'அறிக்கையில் உள்ள pH, N, P, K, OC, EC மதிப்புகள் மட்டுமே பிரித்தெடுக்கப்படும்.',
                  hi: 'AI केवल रिपोर्ट में छपे मान (pH, N, P, K, OC, EC) ही निकालेगा।',
                  th: 'Report-la irukkura pH, N, P, K, OC, EC values mattum AI edukkum.',
                })}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="hidden" onChange={onFileSelected} />
          <Button type="button" variant="outline" className="h-11 rounded-full bg-background/60" disabled={uploadingCert} onClick={onCapturePhoto}>
            {uploadingCert ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Camera className="mr-2 h-4 w-4" />}
            {pickLang(prefs.lang, { en: 'Camera', ta: 'கேமரா', hi: 'कैमरा', th: 'Camera' })}
          </Button>
          <Button type="button" className="h-11 rounded-full" disabled={uploadingCert} onClick={() => fileRef.current?.click()}>
            {uploadingCert ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileUp className="mr-2 h-4 w-4" />}
            {pickLang(prefs.lang, { en: 'JPG / PNG / PDF', ta: 'JPG / PNG / PDF', hi: 'JPG / PNG / PDF', th: 'JPG / PNG / PDF' })}
          </Button>
        </div>
      </div>

      {certMeta.aiExplanation && (
        <div className={cn(
          'glass mb-6 rounded-3xl border-l-4 p-5',
          certMeta.aiExplanation.suitableForTurmeric === 'suitable'
            ? 'border-l-secondary bg-secondary/10'
            : 'border-l-clay bg-accent/10',
        )}>
          <div className="flex flex-wrap items-center gap-2">
            {certMeta.aiExplanation.suitableForTurmeric === 'suitable' ? (
              <CheckCircle2 className="h-5 w-5 text-secondary" />
            ) : (
              <AlertTriangle className="h-5 w-5 text-clay" />
            )}
            <h3 className="text-base font-semibold">
              {certMeta.aiExplanation.suitableForTurmeric === 'suitable'
                ? pickLang(prefs.lang, {
                    en: 'Soil is OK & Suitable for Turmeric!',
                    ta: 'மண் மஞ்சள் சாகுபடிக்கு ஏற்றது (OK)!',
                    hi: 'मिट्टी हल्दी की खेती के लिए उपयुक्त है (OK)!',
                    th: 'Mann manjalukku sariyaa irukku (OK)! Next level pogalam!',
                  })
                : pickLang(prefs.lang, {
                    en: 'Soil Needs Preparation Before Planting',
                    ta: 'நடவுக்கு முன் மண்ணைச் சரிசெய்ய வேண்டும்',
                    hi: 'रोपाई से पहले मिट्टी तैयार करने की आवश्यकता है',
                    th: 'Mann ready panna indha AI suggestions follow pannunga',
                  })}
            </h3>
            {certMeta.aiExplanation.aiModel && (
              <span className="ml-auto rounded-full bg-background/70 px-2.5 py-0.5 text-[10px] text-muted-foreground">
                {certMeta.aiExplanation.aiModel}
              </span>
            )}
          </div>

          {certMeta.aiExplanation.summary && (
            <p className="mt-2 text-sm leading-relaxed">{certMeta.aiExplanation.summary}</p>
          )}

          {certMeta.aiExplanation.parametersNeedingAttention && certMeta.aiExplanation.parametersNeedingAttention.length > 0 && (
            <div className="mt-3 space-y-2">
              {certMeta.aiExplanation.parametersNeedingAttention.map((item, i) => (
                <div key={i} className="rounded-2xl bg-background/70 p-3 text-xs">
                  <div className="font-semibold text-clay">{item.parameter} ({item.observedValue}) — {item.headline}</div>
                  <p className="mt-1 text-muted-foreground">{item.whatItMeans}</p>
                  {item.improvementOptions?.length > 0 && (
                    <ul className="mt-1.5 list-disc pl-4 text-foreground/90">
                      {item.improvementOptions.map((opt, j) => <li key={j}>{opt}</li>)}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          )}

          {certMeta.aiExplanation.soilImprovementMethods && certMeta.aiExplanation.soilImprovementMethods.length > 0 && (
            <div className="mt-3 rounded-2xl bg-background/70 p-3 text-xs">
              <div className="mb-1.5 font-semibold text-foreground">
                {pickLang(prefs.lang, {
                  en: 'AI Suggestions to Prepare Your Soil:',
                  ta: 'மண்ணைச் சரிசெய்ய AI ஆலோசனைகள்:',
                  hi: 'मिट्टी तैयार करने के लिए AI सुझाव:',
                  th: 'Mann ready panna AI suggestions:',
                })}
              </div>
              <ul className="list-disc space-y-1 pl-4 text-foreground/90">
                {certMeta.aiExplanation.soilImprovementMethods.map((m, idx) => <li key={idx}>{m}</li>)}
              </ul>
            </div>
          )}

          {certMeta.aiExplanation.nutrientAndFertilizerGuidance && (
            <p className="mt-3 rounded-2xl bg-background/60 p-3 text-xs">
              <strong>{pickLang(prefs.lang, { en: 'Fertilizer / Soil Prep:', ta: 'உர ஆலோசனை:', hi: 'उर्वरक सलाह:', th: 'Uram / Mann Prep:' })}</strong>{' '}
              {certMeta.aiExplanation.nutrientAndFertilizerGuidance}
            </p>
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            {certMeta.aiExplanation.suitableForTurmeric === 'suitable' ? (
              <Button type="button" className="rounded-full" disabled={busy} onClick={() => analyse('/app/prep')}>
                {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ArrowRight className="mr-2 h-4 w-4" />}
                {pickLang(prefs.lang, {
                  en: 'Save Report & Go to Next Level (Land Prep)',
                  ta: 'சேமித்து அடுத்த நிலைக்குச் செல் (நிலம் தயாரிப்பு)',
                  hi: 'रिपोर्ट सेव करें और अगले स्तर पर जाएं',
                  th: 'Save panni Next Level (Land Prep) ponga',
                })}
              </Button>
            ) : null}
            <Button type="button" variant={certMeta.aiExplanation.suitableForTurmeric === 'suitable' ? 'outline' : 'default'} className="rounded-full" disabled={busy} onClick={() => analyse()}>
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {pickLang(prefs.lang, {
                en: 'Save & View Full Soil Report',
                ta: 'முழு மண் அறிக்கையை சேமிக்கவும்',
                hi: 'पूरी मिट्टी रिपोर्ट सेव करें',
                th: 'Save panni Full Report paarunga',
              })}
            </Button>
          </div>
        </div>
      )}

      <ol className="mb-6 flex items-center gap-2">
        {STEPS.map((s, i) => (
          <li key={s} className="flex flex-1 items-center gap-2">
            <button onClick={() => go(i)} className={cn('flex items-center gap-2 rounded-full px-2 py-1 text-sm font-medium transition-colors sm:px-3', i <= step ? 'text-foreground' : 'text-muted-foreground')}>
              <span className={cn('flex h-7 w-7 items-center justify-center rounded-full text-xs transition-colors', i < step ? 'bg-secondary text-white' : i === step ? 'bg-primary text-primary-foreground' : 'bg-muted')}>
                {i < step ? <Check className="h-3.5 w-3.5" /> : i + 1}
              </span>
              <span className="hidden sm:inline">{t(s)}</span>
            </button>
            {i < 3 && <div className="h-0.5 flex-1 overflow-hidden rounded bg-muted"><motion.div className="h-full bg-secondary" animate={{ width: i < step ? '100%' : '0%' }} transition={{ duration: 0.4 }} /></div>}
          </li>
        ))}
      </ol>
      <div className="glass overflow-hidden rounded-[2rem] p-5 md:p-8">
        <AnimatePresence mode="wait" initial={false} custom={dir}>
          <motion.div key={step} initial={{ opacity: 0, x: 24 * dir }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 * dir }} transition={{ duration: 0.22 }}>
            <h2 className="mb-5 text-lg font-semibold">{t(['soil.farmInfo', 'soil.soilInfo', 'soil.waterInfo', 'soil.step4'][step])}</h2>
            {step < 3 ? <Step v={v} set={set} errors={errors} /> : <Review v={v} onEdit={go} />}
          </motion.div>
        </AnimatePresence>
        <div className="mt-8 flex justify-between gap-3">
          <Button variant="outline" className="h-11 rounded-full bg-background/50" disabled={step === 0 || busy} onClick={() => go(step - 1)}>
            <ArrowLeft className="mr-1 h-4 w-4" /> {t('c.back')}
          </Button>
          {step < 3 ? (
            <Button className="h-11 rounded-full px-6" onClick={() => go(step + 1)}>{t('c.next')} <ArrowRight className="ml-1 h-4 w-4" /></Button>
          ) : (
            <Button className="h-11 rounded-full bg-accent px-6 text-accent-foreground hover:bg-accent/90" onClick={() => analyse()} disabled={busy}>
              {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
              {busy ? t('soil.analysing') : t('soil.analyse')}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function Review({ v, onEdit }: { v: AssessmentInput; onEdit: (s: number) => void }) {
  const { t } = useApp();
  const np = t('c.notProvided');
  const val = (s: string | undefined, suffix = '') => (s && s.trim() ? s + suffix : np);
  const sections = [
    { step: 0, title: 'soil.farmInfo', rows: [[t('auth.farmName'), v.farmName], [t('soil.farm'), [v.village, v.district, v.state].join(', ')], [t('auth.landArea'), `${v.landArea} ${t(`c.${v.unit}`)}`], [t('soil.coords'), v.lat && v.lng ? `${v.lat}, ${v.lng}` : np]] },
    { step: 1, title: 'soil.soilInfo', rows: [[t('soil.type'), v.soilType ? t(`soil.t.${v.soilType}`) : np], [t('soil.ph'), val(v.ph)], ['N / P / K', [v.nitrogen, v.phosphorus, v.potassium].every((x) => !x) ? np : `${v.nitrogen || '–'} / ${v.phosphorus || '–'} / ${v.potassium || '–'}`], [t('soil.oc'), val(v.organicCarbon)], [t('soil.ec'), val(v.electricalConductivity)], [t('soil.moisture'), val(v.moisture)], [t('soil.soilDrainage'), v.soilDrainage ? t(`soil.l.${v.soilDrainage}`) : np]] },
    { step: 2, title: 'soil.waterInfo', rows: [[t('soil.irrigation'), v.irrigation ? t(`soil.i.${v.irrigation}`) : np], [t('soil.source'), v.waterSource ? t(`soil.w.${v.waterSource}`) : np], [t('soil.fieldDrainage'), v.drainage ? t(`soil.l.${v.drainage}`) : np], [t('soil.rainfall'), t(`soil.r.${v.rainfall}`)], [t('soil.temp'), t(`soil.tp.${v.temperature}`)], [t('soil.prevCrop'), val(v.previousCrop)], [t('soil.season'), v.season ? t(`soil.s.${v.season}`) : np]] },
  ];
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {sections.map((s) => (
        <div key={s.title} className="rounded-2xl border border-border/60 bg-background/50 p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold">{t(s.title)}</h3>
            <Button variant="ghost" size="sm" className="h-7 rounded-full px-2 text-xs" onClick={() => onEdit(s.step)}><Pencil className="mr-1 h-3 w-3" />{t('c.edit')}</Button>
          </div>
          <dl className="space-y-2 text-sm">
            {s.rows.map(([k, val2]) => (
              <div key={k} className="flex justify-between gap-3"><dt className="text-muted-foreground">{k}</dt><dd className="text-right font-medium">{val2}</dd></div>
            ))}
          </dl>
        </div>
      ))}
    </div>
  );
}
