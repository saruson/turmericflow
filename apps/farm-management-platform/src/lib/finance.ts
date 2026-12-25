import type { Bi } from './farm';

export const CATS: { id: string; en: string; ta: string; hi?: string; th?: string }[] = [
  { id: 'land', en: 'Land preparation', ta: 'நிலம் தயாரித்தல்', hi: 'भूमि तैयारी', th: 'Nilam thayarippu' },
  { id: 'seed', en: 'Seed expenses', ta: 'விதைச் செலவு', hi: 'बीज खर्च', th: 'Vidhai selavu' },
  { id: 'manure', en: 'Organic manure', ta: 'இயற்கை உரம்', hi: 'जैविक खाद', th: 'Iyarkai uram' },
  { id: 'fert', en: 'Fertilizer expenses', ta: 'உரச் செலவு', hi: 'उर्वरक खर्च', th: 'Uram selavu' },
  { id: 'labour', en: 'Labour expenses', ta: 'கூலிச் செலவு', hi: 'मज़दूरी खर्च', th: 'Kooli selavu' },
  { id: 'irrigation', en: 'Irrigation expenses', ta: 'நீர்ப்பாசனச் செலவு', hi: 'सिंचाई खर्च', th: 'Thanni selavu' },
  { id: 'pest', en: 'Weed & pest control', ta: 'களை & பூச்சி மேலாண்மை', hi: 'खरपतवार और कीट', th: 'Kalai & poochi selavu' },
  { id: 'processing', en: 'Processing expenses', ta: 'பதப்படுத்தும் செலவு', hi: 'प्रसंस्करण खर्च', th: 'Processing selavu' },
  { id: 'harvest', en: 'Harvesting', ta: 'அறுவடை', hi: 'कटाई खर्च', th: 'Aruvadai selavu' },
  { id: 'transport', en: 'Transportation expenses', ta: 'போக்குவரத்து செலவு', hi: 'परिवहन खर्च', th: 'Pokkuvarathu selavu' },
  { id: 'other', en: 'Other expenses', ta: 'மற்ற செலவுகள்', hi: 'अन्य खर्च', th: 'Matra selavugal' },
];

export const catName = (id: string, langOrTa: string | boolean) => {
  const c = CATS.find((x) => x.id === id);
  if (!c) return id;
  if (langOrTa === true || langOrTa === 'ta') return c.ta;
  if (langOrTa === 'hi') return c.hi || c.en;
  if (langOrTa === 'th') return c.th || c.en;
  return c.en;
};

/** Illustrative per-acre budget baseline. Farmers can edit every line. */
export const BUDGET_PER_ACRE: Record<string, number> = {
  land: 5000,
  seed: 15000,
  manure: 5000,
  fert: 4000,
  labour: 10000,
  irrigation: 3000,
  pest: 2000,
  processing: 4500,
  harvest: 6000,
  transport: 2000,
  other: 0,
};

export type Pay = 'cash' | 'upi' | 'bank';
export type FarmExpense = { id: string; date: string; category: string; amount: number; note: string; pay: Pay };
export type FarmIncome = { id: string; date: string; qtyKg: number; pricePerKg: number; transport: number; commission: number; buyer: string; note: string; lotId?: string };
export type Repayment = { id: string; date: string; amount: number };
export type Loan = { id: string; bank: string; amount: number; ratePct: number; date: string; dueDate: string; repayments: Repayment[] };

export const netIncome = (i: FarmIncome) => i.qtyKg * i.pricePerKg - i.transport - i.commission;
export const loanPaid = (l: Loan) => l.repayments.reduce((s, r) => s + r.amount, 0);
export const loanOutstanding = (l: Loan) => Math.max(0, l.amount - loanPaid(l));
export function interestEstimate(l: Loan) {
  const years = Math.max(0, (Date.now() - new Date(l.date + 'T00:00:00').getTime()) / (365 * 864e5));
  return Math.round(l.amount * (l.ratePct / 100) * years);
}

export const SCHEMES: { id: string; name: Bi; url: string; about: Bi }[] = [
  { id: 'pmkisan', name: { en: 'PM-KISAN', ta: 'பிஎம்-கிசான்' }, url: 'https://pmkisan.gov.in/', about: { en: 'Income support scheme for farmer families.', ta: 'விவசாயக் குடும்பங்களுக்கான வருமான உதவித் திட்டம்.' } },
  { id: 'pmfby', name: { en: 'Pradhan Mantri Fasal Bima Yojana', ta: 'பிரதமரின் பயிர் காப்பீட்டுத் திட்டம்' }, url: 'https://pmfby.gov.in/', about: { en: 'Crop insurance against yield loss.', ta: 'விளைச்சல் இழப்புக்கான பயிர் காப்பீடு.' } },
  { id: 'myscheme', name: { en: 'myScheme directory', ta: 'myScheme திட்டப் பட்டியல்' }, url: 'https://www.myscheme.gov.in/', about: { en: 'Search all government schemes you may qualify for.', ta: 'நீங்கள் தகுதி பெறக்கூடிய அரசுத் திட்டங்களைத் தேடுங்கள்.' } },
];
export type SchemeStatus = 'none' | 'interested' | 'applied' | 'approved';
