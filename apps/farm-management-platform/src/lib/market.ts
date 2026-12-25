import { addDays, todayISO } from './storage';

export type Market = { id: string; name: string; ta: string; district: string; km: number };
/** km = approximate road distance from Erode. A starting point only: farmers can edit it. */
export const MARKETS: Market[] = [
  { id: 'erode', name: 'Erode Regulated Market', ta: 'ஈரோடு', district: 'Erode', km: 5 },
  { id: 'gobi', name: 'Gobichettipalayam', ta: 'கோபிசெட்டிபாளையம்', district: 'Erode', km: 40 },
  { id: 'anthiyur', name: 'Anthiyur', ta: 'அந்தியூர்', district: 'Erode', km: 45 },
  { id: 'bhavani', name: 'Bhavani', ta: 'பவானி', district: 'Erode', km: 15 },
  { id: 'salem', name: 'Salem', ta: 'சேலம்', district: 'Salem', km: 65 },
  { id: 'dharmapuri', name: 'Dharmapuri', ta: 'தர்மபுரி', district: 'Dharmapuri', km: 145 },
  { id: 'coimbatore', name: 'Coimbatore', ta: 'கோயம்புத்தூர்', district: 'Coimbatore', km: 100 },
  { id: 'dindigul', name: 'Dindigul', ta: 'திண்டுக்கல்', district: 'Dindigul', km: 150 },
];

export type Variety = { id: string; name: string; ta: string; mult: number };
export const VARIETIES: Variety[] = [
  { id: 'erode-local', name: 'Erode local', ta: 'ஈரோடு உள்ளூர் மஞ்சள்', mult: 1 },
  { id: 'salem-local', name: 'Salem local', ta: 'சேலம் உள்ளூர் மஞ்சள்', mult: 0.98 },
  { id: 'finger', name: 'Finger turmeric', ta: 'விரலி மஞ்சள்', mult: 1.04 },
  { id: 'bulb', name: 'Bulb turmeric', ta: 'குண்டு மஞ்சள்', mult: 0.94 },
  { id: 'polished', name: 'Polished turmeric', ta: 'பாலிஷ் செய்த மஞ்சள்', mult: 1.12 },
  { id: 'unpolished', name: 'Unpolished turmeric', ta: 'பாலிஷ் செய்யாத மஞ்சள்', mult: 0.96 },
];

/** One price report. Unit is always ₹ per quintal (100 kg). */
export type PriceRecord = {
  id: string;
  marketId: string;
  varietyId: string;
  min: number;
  max: number;
  modal: number;
  date: string;
  source: string;
  manual: boolean;
  enteredBy: string;
  updatedAt: string;
  demo?: boolean;
};

export const marketName = (id: string, ta: boolean) => {
  const m = MARKETS.find((x) => x.id === id);
  return m ? (ta ? m.ta : m.name) : id;
};
export const varietyName = (id: string, ta: boolean) => {
  const v = VARIETIES.find((x) => x.id === id);
  return v ? (ta ? v.ta : v.name) : id;
};

const MARKET_FACTOR: Record<string, number> = { erode: 1, gobi: 0.985, anthiyur: 0.975, bhavani: 0.99, salem: 0.965, dharmapuri: 0.94, coimbatore: 0.955, dindigul: 0.93 };
const hash = (s: string) => { let x = 0; for (const c of s) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x; };
const round10 = (n: number) => Math.round(n / 10) * 10;

/** Deterministic demonstration price. NEVER present this as a live market price. */
export function demoPrice(marketId: string, varietyId: string, date: string): PriceRecord {
  const day = Math.floor(new Date(date + 'T00:00:00').getTime() / 864e5);
  const seed = hash(marketId + varietyId) % 100;
  const mult = VARIETIES.find((v) => v.id === varietyId)?.mult ?? 1;
  const wave = 1 + 0.05 * Math.sin(day / 21) + 0.025 * Math.sin(day / 6 + seed);
  const modal = round10(17000 * (MARKET_FACTOR[marketId] ?? 0.95) * mult * wave);
  return {
    id: `demo:${marketId}:${varietyId}:${date}`, marketId, varietyId, date,
    modal, min: round10(modal * 0.84), max: round10(modal * 1.2),
    source: 'Demonstration data (not a live price)', manual: false, enteredBy: '', updatedAt: date + 'T00:00:00', demo: true,
  };
}

/** The best known price for a market, variety and day: a verified entry if one exists, otherwise a clearly-marked demo value. */
export function priceOn(records: PriceRecord[], marketId: string, varietyId: string, date: string): PriceRecord {
  const real = records
    .filter((r) => r.marketId === marketId && r.varietyId === varietyId && r.date === date)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  return real ?? demoPrice(marketId, varietyId, date);
}

export function series(records: PriceRecord[], marketId: string, varietyId: string, days: number) {
  const end = todayISO();
  return Array.from({ length: days }, (_, i) => {
    const date = addDays(end, i - (days - 1));
    const p = priceOn(records, marketId, varietyId, date);
    return { date, modal: p.modal, min: p.min, max: p.max, demo: !!p.demo };
  });
}

/** Simple straight-line trend over the series. An estimate only, never a guaranteed price. */
export function outlook(points: { modal: number }[], ahead = 7) {
  const n = points.length;
  if (n < 5) return null;
  const xs = points.map((_, i) => i);
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = points.reduce((a, p) => a + p.modal, 0) / n;
  const slope = xs.reduce((a, x, i) => a + (x - mx) * (points[i].modal - my), 0) / xs.reduce((a, x) => a + (x - mx) ** 2, 0);
  const last = points[n - 1].modal;
  const projected = Math.max(0, Math.round(my + slope * (n - 1 + ahead - mx)));
  return { slope, last, projected, direction: Math.abs(slope) < 5 ? 'steady' : slope > 0 ? 'rising' : 'falling' } as const;
}

export type PriceAlert = { id: string; marketId: string; varietyId: string; dir: 'above' | 'below'; target: number; createdAt: string };
