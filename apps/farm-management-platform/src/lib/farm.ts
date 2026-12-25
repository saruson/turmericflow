import { addDays } from './storage';

export const ACRES_PER_HECTARE = 2.47105;

/** TNAU recommendation used in the chat: 25 t FYM and 200 kg neem/groundnut cake per hectare. Indicative: confirm with a soil test. */
export function inputsFor(acres: number) {
  const ha = acres / ACRES_PER_HECTARE;
  return { hectares: ha, fymTonnes: 25 * ha, cakeKg: 200 * ha };
}

export type Bi = { en: string; ta: string };

export const GROWTH_STAGES: { from: number; to: number; label: Bi }[] = [
  { from: 0, to: 30, label: { en: 'Germination', ta: 'முளைப்பு' } },
  { from: 31, to: 60, label: { en: 'Early growth', ta: 'ஆரம்ப வளர்ச்சி' } },
  { from: 61, to: 120, label: { en: 'Vegetative growth', ta: 'தழை வளர்ச்சி' } },
  { from: 121, to: 180, label: { en: 'Rhizome development', ta: 'கிழங்கு உருவாதல்' } },
  { from: 181, to: 240, label: { en: 'Maturity', ta: 'முதிர்ச்சி' } },
  { from: 241, to: 9999, label: { en: 'Harvesting', ta: 'அறுவடை' } },
];
export const stageAt = (dap: number) => GROWTH_STAGES.find((s) => dap >= s.from && dap <= s.to) ?? GROWTH_STAGES[0];

/** Task days follow the TNAU 30/60/90/120/150 day schedule. They are reminders to inspect, not instructions to apply inputs regardless of field conditions. */
export const MILESTONES: { dap: number; en: string; ta: string; nutrient?: boolean }[] = [
  { dap: 0, en: 'Planting', ta: 'நடவு செய்தல்' },
  { dap: 30, en: 'First nutrient application and crop inspection', ta: 'முதல் ஊட்டச்சத்து இடுதல் மற்றும் பயிர் ஆய்வு', nutrient: true },
  { dap: 60, en: 'Nutrient application and weed management review', ta: 'ஊட்டச்சத்து இடுதல் மற்றும் களை மேலாண்மை ஆய்வு', nutrient: true },
  { dap: 90, en: 'Crop growth and disease inspection', ta: 'பயிர் வளர்ச்சி மற்றும் நோய் ஆய்வு', nutrient: true },
  { dap: 120, en: 'Rhizome development monitoring', ta: 'கிழங்கு வளர்ச்சி கண்காணிப்பு', nutrient: true },
  { dap: 150, en: 'Nutrient management and earthing-up review', ta: 'ஊட்டச்சத்து மேலாண்மை மற்றும் மண் அணைத்தல் ஆய்வு', nutrient: true },
  { dap: 210, en: 'Start checking crop maturity (leaf yellowing and drying)', ta: 'பயிர் முதிர்ச்சியை சரிபார்க்கத் தொடங்குங்கள் (இலை மஞ்சளாதல், உலர்தல்)' },
  { dap: 270, en: 'Latest indicative harvest time (7–9 month crop)', ta: 'அறுவடைக்கான கடைசி தோராய காலம் (7–9 மாத பயிர்)' },
];
export const milestoneDate = (plantedOn: string, dap: number) => addDays(plantedOn, dap);

export type Symptom = 'yellow' | 'spots' | 'wilting' | 'rot';
export const SYMPTOMS: { id: Symptom; en: string; ta: string }[] = [
  { id: 'yellow', en: 'Yellow leaves', ta: 'மஞ்சள் இலைகள்' },
  { id: 'spots', en: 'Leaf spots', ta: 'இலைப்புள்ளிகள்' },
  { id: 'wilting', en: 'Wilting', ta: 'வாடுதல்' },
  { id: 'rot', en: 'Rhizome rot suspected', ta: 'கிழங்கு அழுகல் சந்தேகம்' },
];

export type Health = {
  id: string; cropId: string; date: string; height?: number; leaves?: number;
  condition: 'healthy' | 'moderate' | 'poor'; moisture: 'adequate' | 'dry' | 'excess'; symptoms: Symptom[]; note: string;
};

export type Rec = { level: 'ok' | 'warn' | 'urgent'; text: Bi };

/** Maps a farmer's observation to a next step. This does NOT diagnose a disease: it points to inspection and expert review. */
export function recommend(h: Health): Rec[] {
  const out: Rec[] = [];
  if (h.moisture === 'dry') out.push({ level: 'warn', text: { en: 'Soil is dry: check the irrigation requirement.', ta: 'மண் வறண்டுள்ளது: நீர்ப்பாசனத் தேவையை சரிபாருங்கள்.' } });
  if (h.moisture === 'excess') out.push({ level: 'urgent', text: { en: 'Excess water or stagnation: improve drainage now. Waterlogging is a major risk for turmeric.', ta: 'நீர் தேங்கியுள்ளது: உடனே வடிகால் வசதியை மேம்படுத்துங்கள். நீர் தேக்கம் மஞ்சளுக்கு பெரிய அபாயம்.' } });
  if (h.symptoms.includes('yellow')) out.push({ level: 'warn', text: { en: 'Yellow leaves: upload or keep a crop photo and inspect possible causes (moisture, nutrients, disease).', ta: 'மஞ்சள் இலைகள்: பயிர் புகைப்படம் எடுத்து சாத்தியமான காரணங்களை (ஈரப்பதம், ஊட்டச்சத்து, நோய்) ஆய்வு செய்யுங்கள்.' } });
  if (h.symptoms.includes('spots')) out.push({ level: 'warn', text: { en: 'Leaf spots: ask an agriculture expert to identify the disease before using any treatment.', ta: 'இலைப்புள்ளிகள்: எந்த மருந்தையும் பயன்படுத்தும் முன் வேளாண் நிபுணரிடம் நோயை உறுதி செய்யுங்கள்.' } });
  if (h.symptoms.includes('wilting')) out.push({ level: 'warn', text: { en: 'Wilting: check soil moisture and drainage, then ask an expert if it continues.', ta: 'வாடுதல்: மண் ஈரப்பதம் மற்றும் வடிகாலை சரிபார்த்து, தொடர்ந்தால் நிபுணரை அணுகுங்கள்.' } });
  if (h.symptoms.includes('rot')) out.push({ level: 'urgent', text: { en: 'Rhizome rot suspected: urgent disease inspection. Contact your Agri Department expert today.', ta: 'கிழங்கு அழுகல் சந்தேகம்: அவசர நோய் ஆய்வு. இன்றே வேளாண் துறை நிபுணரை அணுகுங்கள்.' } });
  if (h.condition === 'poor') out.push({ level: 'warn', text: { en: 'Poor growth: review soil fertility, moisture and crop age together.', ta: 'வளர்ச்சி குறைவு: மண் வளம், ஈரப்பதம், பயிர் வயதை சேர்த்து ஆய்வு செய்யுங்கள்.' } });
  if (!out.length) out.push({ level: 'ok', text: { en: 'No problems reported. Keep up regular inspections.', ta: 'பிரச்சனை எதுவும் பதிவாகவில்லை. தொடர்ந்து ஆய்வு செய்யுங்கள்.' } });
  return out;
}

export type ScoreInput = {
  soil: 'suitable' | 'needsImprovement' | 'notRecommended' | null;
  recent: Health[];            // health records of this crop in the last 30 days, newest first
  nutrientDue: number; nutrientDone: number;
  prepPct: number;             // land preparation checklist, 0–100
};
/** Crop Management Score: five parts of 20. A prototype scoring model, not an agronomic standard or a yield guarantee. */
export function managementScore(i: ScoreInput) {
  const soil = i.soil === 'suitable' ? 20 : i.soil === 'needsImprovement' ? 12 : i.soil === 'notRecommended' ? 5 : 0;
  const last3 = i.recent.slice(0, 3);
  const irrigation = last3.length ? Math.round((last3.filter((r) => r.moisture === 'adequate').length / last3.length) * 20) : 0;
  const nutrient = i.nutrientDue ? Math.round((i.nutrientDone / i.nutrientDue) * 20) : 20;
  const monitoring = Math.round((Math.min(i.recent.length, 2) / 2) * 20);
  const activity = Math.round((i.prepPct / 100) * 20);
  const total = soil + irrigation + nutrient + monitoring + activity;
  const band = total >= 80 ? 'good' : total >= 60 ? 'attention' : 'expert';
  return { total, band, parts: { soil, irrigation, nutrient, monitoring, activity } } as const;
}
