import type { AssessmentInput, Recommendation, SoilResult, SuitStatus, SoilType } from './types';

// Transparent rule-based scoring. Replace `analyseSoil` with a backend call (e.g. Gemini via a secure endpoint) later.
const SOIL_SCORE: Record<SoilType, number> = { loamy: 95, red: 85, alluvial: 85, laterite: 70, black: 55, clay: 35, sandy: 45, other: 55 };

const num = (s: string) => (s.trim() === '' ? null : Number(s));

export const emptyInput = (): AssessmentInput => ({
  farmName: '', state: '', district: '', village: '', landArea: '', unit: 'acre', lat: '', lng: '',
  soilType: '', ph: '', nitrogen: '', phosphorus: '', potassium: '', organicCarbon: '', electricalConductivity: '', moisture: '', soilDrainage: '',
  irrigation: '', waterSource: '', drainage: '', rainfall: 'unknown', temperature: 'unknown', previousCrop: '', season: '',
});

export function analyseSoil(i: AssessmentInput): SoilResult {
  const soilType = (i.soilType || 'other') as SoilType;
  const soil = SOIL_SCORE[soilType];
  const ph = num(i.ph);
  const n = num(i.nitrogen), p = num(i.phosphorus), k = num(i.potassium), oc = num(i.organicCarbon);
  const limitations: string[] = [];
  const recs: Recommendation[] = [];

  // pH
  let phScore: number | null = null;
  let phNote = 'ph.unknown';
  if (ph != null) {
    if (ph >= 5.5 && ph <= 7.5) { phScore = 100; phNote = 'ph.ideal'; }
    else if (ph < 5.5) { phScore = ph >= 4.5 ? 60 : 25; phNote = 'ph.acidic'; }
    else { phScore = ph <= 8 ? 55 : 25; phNote = 'ph.alkaline'; }
    if (phScore < 100) { limitations.push('lim.ph'); recs.push({ key: 'ph', priority: phScore < 50 ? 'high' : 'medium' }); }
  }

  // nutrients (broad indicative low thresholds, kg/ha)
  const provided = [n, p, k].filter((v) => v != null) as number[];
  let nutScore: number | null = null;
  let nutrientNote = 'nu.unknown';
  if (provided.length) {
    const lows = (n != null && n < 280 ? 1 : 0) + (p != null && p < 11 ? 1 : 0) + (k != null && k < 110 ? 1 : 0);
    nutScore = Math.max(30, 100 - lows * 25);
    nutrientNote = lows ? 'nu.low' : 'nu.ok';
    if (lows) { limitations.push('lim.nutrients'); recs.push({ key: 'nutrients', priority: lows >= 2 ? 'high' : 'medium' }); }
  }
  if (oc != null && oc < 0.5) { limitations.push('lim.organic'); }

  // water & drainage
  const irr = i.irrigation === 'yes' ? 100 : i.irrigation === 'partial' ? 65 : 25;
  const drainLevel = i.drainage || i.soilDrainage || 'moderate';
  const dr = drainLevel === 'good' ? 100 : drainLevel === 'moderate' ? 65 : 20;
  const rainAdj = i.rainfall === 'low' && i.irrigation !== 'yes' ? -10 : 0;
  const water = Math.max(0, Math.round(irr * 0.45 + dr * 0.55 + rainAdj));

  if (dr <= 20 || ((soilType === 'clay' || soilType === 'black') && dr < 100)) limitations.push('lim.waterlog');
  if (irr < 100) limitations.push('lim.irrigation');
  if (soilType === 'clay' || soilType === 'black') limitations.push('lim.heavy');
  if (soilType === 'sandy') limitations.push('lim.sandy');

  if (limitations.includes('lim.waterlog') || dr < 100) recs.push({ key: 'drainage', priority: dr <= 20 ? 'high' : 'medium' });
  if (irr < 100) recs.push({ key: 'irrigation', priority: irr <= 25 ? 'high' : 'medium' });
  recs.push({ key: 'organic', priority: oc != null && oc < 0.5 ? 'high' : soilType === 'sandy' || soilType === 'laterite' ? 'medium' : 'low' });
  if (ph == null || !provided.length) recs.push({ key: 'testing', priority: 'medium' });
  recs.push({ key: 'preparation', priority: soilType === 'clay' || soilType === 'black' ? 'medium' : 'low' });

  const chemParts = [phScore, nutScore].filter((v) => v != null) as number[];
  const chem = chemParts.length ? Math.round(chemParts.reduce((a, b) => a + b, 0) / chemParts.length) : null;
  const score = chem == null ? null : Math.round(soil * 0.35 + chem * 0.3 + water * 0.35);
  const basis = score ?? Math.round(soil * 0.5 + water * 0.5);

  let status: SuitStatus = basis >= 70 ? 'suitable' : basis >= 45 ? 'needsImprovement' : 'notRecommended';
  if ((ph != null && (ph < 4.5 || ph > 8.5)) || (dr <= 20 && irr <= 25)) status = 'notRecommended';
  else if (status === 'suitable' && dr <= 20) status = 'needsImprovement';

  const order = { high: 0, medium: 1, low: 2 };
  recs.sort((a, b) => order[a.priority] - order[b.priority]);

  return {
    status,
    score,
    factors: { soil, chem, water },
    soilNote: `sn.${soilType}`,
    phNote,
    nutrientNote,
    waterNote: `wa.${i.irrigation || 'no'}`,
    drainageNote: `dr.${drainLevel}`,
    limitations: Array.from(new Set(limitations)),
    recommendations: recs,
  };
}
