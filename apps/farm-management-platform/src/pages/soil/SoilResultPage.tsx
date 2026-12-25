import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { AlertTriangle, ArrowLeft, ArrowRight, Info, Lightbulb, ListOrdered, CheckCircle2, Download, Sparkles, FileText } from 'lucide-react';
import { PolarAngleAxis, RadialBar, RadialBarChart, ResponsiveContainer } from 'recharts';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { fadeUp, stagger } from '../../components/Motion';
import { Bar, PriorityPill, StatusBadge } from '../../components/Status';
import { fmtDate } from '../../lib/format';
import { saveTextReport } from '../../lib/native';
import { resolveMediaUrl } from '../../api/client';
import { pickLang } from '../../i18n';
import { useApp } from '../../store/AppStore';

const STATUS_BG = { suitable: 'from-primary to-[hsl(146_24%_28%)]', needsImprovement: 'from-clay-500 to-clay-600', notRecommended: 'from-destructive to-[hsl(6_55%_38%)]' };

export default function SoilResultPage() {
  const { id } = useParams();
  const { t, assessments, locale, prefs } = useApp();
  const a = assessments.find((x) => x.id === id);
  if (!a)
    return (
      <div className="glass rounded-3xl p-10 text-center">
        <p className="text-muted-foreground">{t('err.notFound')}</p>
        <Button asChild className="mt-4 rounded-full"><Link to="/app/soil">{t('soil.backHistory')}</Link></Button>
      </div>
    );
  const r = a.result;
  const phVal = a.input.ph ? Number(a.input.ph) : null;
  const phNeedsAttention = phVal != null && !isNaN(phVal) && (phVal < 5.5 || phVal > 7.5);
  const heroStyle = r.status === 'needsImprovement' ? { background: 'linear-gradient(135deg, hsl(var(--clay)), hsl(25 46% 40%))' } : undefined;
  const factors = [
    { k: 'soil.f.soil', v: r.factors.soil },
    { k: 'soil.f.chem', v: r.factors.chem },
    { k: 'soil.f.water', v: r.factors.water },
  ];
  const analysis = [
    ['soil.a.soil', r.soilNote], ['soil.a.ph', r.phNote], ['soil.a.nutrients', r.nutrientNote], ['soil.a.water', r.waterNote], ['soil.a.drainage', r.drainageNote],
  ];

  const downloadReport = async () => {
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>TurmericFlow Soil Report - ${a.input.farmName}</title>
<style>body{font-family:system-ui,sans-serif;max-width:760px;margin:24px auto;padding:16px;color:#223328}h1{color:#253c2f}table{width:100%;border-collapse:collapse;margin:12px 0}td,th{border:1px solid #ddd;padding:8px;text-align:left}.box{background:#f7f4eb;border-left:4px solid #e3b24c;padding:12px;margin:12px 0}</style></head>
<body>
<h1>TurmericFlow — Soil Analysis Report</h1>
<p><strong>Farm:</strong> ${a.input.farmName} (${a.input.village}, ${a.input.district}, ${a.input.state})<br>
<strong>Date:</strong> ${fmtDate(a.createdAt, locale)}<br>
<strong>Suitability Status:</strong> ${t(`soil.st.${r.status}`)} ${r.score != null ? `(${r.score}/100)` : ''}</p>
<h2>1. Verified Laboratory / Entered Soil Parameters</h2>
<table><tr><th>Parameter</th><th>Value</th></tr>
<tr><td>Soil Type</td><td>${a.input.soilType || 'Not provided'}</td></tr>
<tr><td>Soil pH</td><td>${a.input.ph || 'Not provided'}</td></tr>
<tr><td>Nitrogen (kg/ha)</td><td>${a.input.nitrogen || 'Not provided'}</td></tr>
<tr><td>Phosphorus (kg/ha)</td><td>${a.input.phosphorus || 'Not provided'}</td></tr>
<tr><td>Potassium (kg/ha)</td><td>${a.input.potassium || 'Not provided'}</td></tr>
<tr><td>Organic Carbon (%)</td><td>${a.input.organicCarbon || 'Not provided'}</td></tr>
<tr><td>Electrical Conductivity (dS/m)</td><td>${a.input.electricalConductivity || 'Not provided'}</td></tr>
</table>
<h2>2. AI Soil Explanation & Recommendations</h2>
<div class="box">${a.aiExplanation?.summary || t(r.soilNote)}</div>
${a.aiExplanation?.nutrientAndFertilizerGuidance ? `<p><strong>Nutrient & Fertilizer Guidance:</strong> ${a.aiExplanation.nutrientAndFertilizerGuidance}</p>` : ''}
${a.aiExplanation?.irrigationConsiderations ? `<p><strong>Irrigation Considerations:</strong> ${a.aiExplanation.irrigationConsiderations}</p>` : ''}
<p><small>${a.aiExplanation?.disclaimer || t('soil.preliminary')}</small></p>
</body></html>`;
    try {
      const savedPath = await saveTextReport(`soil-report-${a.input.farmName.replace(/\s+/g, '-').toLowerCase()}.html`, html);
      toast.success(`Saved: ${savedPath}`);
    } catch {
      toast.error(t('err.generic'));
    }
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="ghost" size="sm" className="-ml-2 rounded-full"><Link to="/app/soil"><ArrowLeft className="mr-1 h-4 w-4" />{t('soil.backHistory')}</Link></Button>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">{a.input.farmName} · {fmtDate(a.createdAt, locale)}</span>
          <Button size="sm" variant="outline" className="rounded-full bg-background/60" onClick={downloadReport}>
            <Download className="mr-1.5 h-3.5 w-3.5" /> {t('soil.downloadReport')}
          </Button>
        </div>
      </div>

      <div className="mb-5 flex items-start gap-2 rounded-2xl border border-accent/40 bg-accent/10 p-3 text-xs">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-clay" /> {a.aiExplanation?.disclaimer || t('soil.preliminary')}
      </div>

      {phNeedsAttention && (
        <div className="mb-5 rounded-3xl border-l-4 border-l-destructive bg-destructive/10 p-4 text-sm">
          <div className="flex items-center gap-2 font-semibold text-destructive">
            <AlertTriangle className="h-4 w-4" /> {t('soil.phAttention')} (pH: {phVal})
          </div>
          <p className="mt-1 text-xs text-foreground/85">
            {pickLang(prefs.lang, {
              en: 'Turmeric grows best in pH 5.5–7.5. Outside this range, nutrients lock in the soil and rhizome growth drops. Consult your local Soil Testing Lab / District Agriculture Officer before applying lime or gypsum.',
              ta: 'மஞ்சளுக்கு pH 5.5–7.5 சிறந்தது. சுண்ணாம்பு அல்லது ஜிப்சம் இடும் முன் வேளாண் அலுவலரைக் கலந்தாலோசியுங்கள்.',
              hi: 'हल्दी के लिए pH 5.5–7.5 उपयुक्त है। चूना या जिप्सम डालने से पहले कृषि अधिकारी से सलाह लें।',
              th: 'Manjalukku pH 5.5–7.5 sariyaanathu. Sunnambu allathu gypsum podum mun Agriculture Officer-ai kelunga.',
            })}
          </p>
        </div>
      )}

      <motion.div variants={stagger} initial="hidden" animate="show" className="grid gap-4 lg:grid-cols-3">
        <motion.div variants={fadeUp} style={heroStyle} className={`relative overflow-hidden rounded-[2rem] bg-gradient-to-br p-6 text-white shadow-xl ${STATUS_BG[r.status]}`}>
          <div className="text-sm text-white/80">{t('soil.suitability')}</div>
          <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.2, type: 'spring', stiffness: 200 }} className="mt-1 font-heading text-3xl font-bold">
            {t(`soil.st.${r.status}`)}
          </motion.div>
          {r.score != null ? (
            <div className="relative mx-auto mt-2 h-40 w-40">
              <ResponsiveContainer width="100%" height="100%">
                <RadialBarChart innerRadius="78%" outerRadius="100%" data={[{ v: r.score }]} startAngle={90} endAngle={-270}>
                  <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
                  <RadialBar dataKey="v" cornerRadius={20} fill="hsl(var(--gold))" background={{ fill: 'rgba(255,255,255,0.18)' }} />
                </RadialBarChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-4xl font-bold">{r.score}</span>
                <span className="text-xs text-white/70">/ 100</span>
              </div>
            </div>
          ) : (
            <p className="mt-6 rounded-2xl bg-white/15 p-3 text-sm">{t('soil.scoreNeedsData')}</p>
          )}
        </motion.div>

        <motion.div variants={fadeUp} className="glass rounded-[2rem] p-6 lg:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">{t('soil.factors')}</h2>
            {a.certificateUrl && (
              <a href={resolveMediaUrl(a.certificateUrl)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-full bg-secondary/15 px-3 py-1 text-xs font-medium text-secondary hover:underline">
                <FileText className="h-3.5 w-3.5" /> {a.certificateName || 'Lab Certificate'}
              </a>
            )}
          </div>
          <div className="space-y-4">
            {factors.map((f) => (
              <div key={f.k}>
                <div className="mb-1.5 flex justify-between text-sm"><span>{t(f.k)}</span><span className="font-medium">{f.v == null ? t('soil.noData') : `${f.v}%`}</span></div>
                <Bar value={f.v ?? 0} color={f.v == null ? 'bg-muted' : f.v >= 70 ? 'bg-secondary' : f.v >= 45 ? 'bg-gold' : 'bg-destructive'} />
              </div>
            ))}
          </div>
          <div className="mt-6 grid gap-2 sm:grid-cols-2">
            {analysis.map(([k, note]) => (
              <div key={k} className="rounded-2xl bg-background/50 p-3 text-sm">
                <div className="text-xs font-semibold text-muted-foreground">{t(k)}</div>
                <div className="mt-0.5">{t(note)}</div>
              </div>
            ))}
          </div>
          {/* Verified Lab Values strip */}
          <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl border border-border/50 bg-background/40 p-3 text-xs sm:grid-cols-6">
            <div><span className="text-muted-foreground">pH</span><div className="font-semibold">{a.input.ph || '—'}</div></div>
            <div><span className="text-muted-foreground">N</span><div className="font-semibold">{a.input.nitrogen || '—'}</div></div>
            <div><span className="text-muted-foreground">P</span><div className="font-semibold">{a.input.phosphorus || '—'}</div></div>
            <div><span className="text-muted-foreground">K</span><div className="font-semibold">{a.input.potassium || '—'}</div></div>
            <div><span className="text-muted-foreground">OC%</span><div className="font-semibold">{a.input.organicCarbon || '—'}</div></div>
            <div><span className="text-muted-foreground">EC</span><div className="font-semibold">{a.input.electricalConductivity || '—'}</div></div>
          </div>
        </motion.div>
      </motion.div>

      {a.aiExplanation && (
        <div className="glass mt-4 rounded-[2rem] p-6">
          <div className="mb-3 flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-clay" />
            <h2 className="font-semibold">
              {pickLang(prefs.lang, { en: 'AI Soil Analysis & Action Plan', ta: 'AI மண் பகுப்பாய்வு & செயல் திட்டம்', hi: 'AI मिट्टी विश्लेषण और सुझाव', th: 'AI Mann Aayvu & Vazhikattal' })}
            </h2>
            {a.aiModel && <span className="ml-auto rounded-full bg-muted px-2.5 py-0.5 text-[10px] text-muted-foreground">{a.aiModel}</span>}
          </div>
          {a.aiExplanation.summary && <p className="mb-4 text-sm leading-relaxed">{a.aiExplanation.summary}</p>}
          {a.aiExplanation.parametersNeedingAttention && a.aiExplanation.parametersNeedingAttention.length > 0 && (
            <div className="mb-4 space-y-3">
              {a.aiExplanation.parametersNeedingAttention.map((item, idx) => (
                <div key={idx} className="rounded-2xl border border-accent/40 bg-accent/10 p-4 text-sm">
                  <div className="font-semibold text-clay">{item.parameter} ({item.observedValue}) — {item.headline}</div>
                  <p className="mt-1 text-xs"><b>{pickLang(prefs.lang, { en: 'What it means:', ta: 'அர்த்தம்:', hi: 'इसका अर्थ:', th: 'Artham:' })}</b> {item.whatItMeans}</p>
                  <p className="mt-1 text-xs"><b>{pickLang(prefs.lang, { en: 'Why it matters:', ta: 'ஏன் முக்கியம்:', hi: 'यह क्यों ज़रूरी है:', th: 'Yen mukkiyam:' })}</b> {item.whyItMatters}</p>
                  {item.improvementOptions?.length > 0 && (
                    <ul className="mt-1.5 list-disc pl-5 text-xs text-muted-foreground">
                      {item.improvementOptions.map((opt, i) => <li key={i}>{opt}</li>)}
                    </ul>
                  )}
                  <p className="mt-1.5 text-xs font-medium text-secondary">{item.expertToConsult}</p>
                </div>
              ))}
            </div>
          )}
          {a.aiExplanation.soilImprovementMethods && a.aiExplanation.soilImprovementMethods.length > 0 && (
            <div className="mb-4 rounded-2xl bg-background/60 p-4 text-sm">
              <div className="mb-1.5 text-xs font-semibold text-muted-foreground">
                {pickLang(prefs.lang, {
                  en: 'AI Soil Preparation & Improvement Steps',
                  ta: 'மண்ணை மேம்படுத்த AI வழிகாட்டுதல்',
                  hi: 'मिट्टी सुधार के लिए AI सुझाव',
                  th: 'Mann ready / sari panna AI suggestions',
                })}
              </div>
              <ul className="list-disc space-y-1 pl-5 text-xs leading-relaxed">
                {a.aiExplanation.soilImprovementMethods.map((m, i) => <li key={i}>{m}</li>)}
              </ul>
            </div>
          )}
          <div className="grid gap-3 md:grid-cols-2">
            {a.aiExplanation.nutrientAndFertilizerGuidance && (
              <div className="rounded-2xl bg-background/50 p-4 text-sm">
                <div className="mb-1 text-xs font-semibold text-muted-foreground">{pickLang(prefs.lang, { en: 'Nutrient & Fertilizer Guidance', ta: 'ஊட்டச்சத்து & உர வழிகாட்டல்', hi: 'पोषक तत्व और उर्वरक सलाह', th: 'Uram & Saththu Vazhikattal' })}</div>
                <p className="text-xs leading-relaxed">{a.aiExplanation.nutrientAndFertilizerGuidance}</p>
              </div>
            )}
            {a.aiExplanation.irrigationConsiderations && (
              <div className="rounded-2xl bg-background/50 p-4 text-sm">
                <div className="mb-1 text-xs font-semibold text-muted-foreground">{pickLang(prefs.lang, { en: 'Irrigation Considerations', ta: 'நீர்ப்பாசன ஆலோசனை', hi: 'सिंचाई संबंधी सुझाव', th: 'Neerpaasana Aalosanai' })}</div>
                <p className="text-xs leading-relaxed">{a.aiExplanation.irrigationConsiderations}</p>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="glass rounded-[2rem] p-6">
          <h2 className="mb-3 flex items-center gap-2 font-semibold"><AlertTriangle className="h-4 w-4 text-clay" />{t('soil.limitations')}</h2>
          {r.limitations.length === 0 ? (
            <p className="flex items-center gap-2 text-sm text-secondary"><CheckCircle2 className="h-4 w-4" />{t('soil.noLimitations')}</p>
          ) : (
            <ul className="space-y-2 text-sm">{r.limitations.map((l) => <li key={l} className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-clay" />{t(l)}</li>)}</ul>
          )}
          <h2 className="mb-3 mt-6 flex items-center gap-2 font-semibold"><ListOrdered className="h-4 w-4 text-secondary" />{t('soil.nextSteps')}</h2>
          <ol className="space-y-2 text-sm">
            {['soil.ns1', 'soil.ns2', 'soil.ns3'].map((k, i) => <li key={k} className="flex gap-2"><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-secondary/15 text-[11px] font-semibold text-secondary">{i + 1}</span>{t(k)}</li>)}
          </ol>
          <Button asChild className="mt-5 w-full rounded-full"><Link to="/app/prep">{t('soil.goPrep')} <ArrowRight className="ml-1 h-4 w-4" /></Link></Button>
        </div>
        <div className="lg:col-span-2">
          <h2 className="mb-3 flex items-center gap-2 font-semibold"><Lightbulb className="h-4 w-4 text-gold" />{t('soil.recs')}</h2>
          <motion.div variants={stagger} initial="hidden" animate="show" className="grid gap-3 sm:grid-cols-2">
            {r.recommendations.map((rec) => (
              <motion.div key={rec.key} variants={fadeUp} className="glass lift rounded-3xl p-4">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold">{t(`rec.${rec.key}.t`)}</h3>
                  <PriorityPill p={rec.priority} />
                </div>
                <p className="mt-1.5 text-sm text-muted-foreground">{t(`rec.${rec.key}.w`)}</p>
                <p className="mt-3 rounded-xl bg-background/60 px-3 py-2 text-sm"><span className="font-semibold">{t('soil.action')}:</span> {t(`rec.${rec.key}.a`)}</p>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </div>
      <div className="mt-4 flex justify-center"><StatusBadge status={r.status} /></div>
    </div>
  );
}
