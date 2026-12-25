export const ROLES = ['farmer', 'worker', 'warehouse', 'transporter', 'buyer', 'expert'] as const;
export type Role = (typeof ROLES)[number];

export type Lang = 'en' | 'ta' | 'hi' | 'th';
export type ThemePref = 'light' | 'dark' | 'system';
export type TextSize = 'sm' | 'md' | 'lg';
export type AreaUnit = 'acre' | 'hectare';

export interface User {
  id: string;
  name: string;
  email: string;
  mobile: string;
  password?: string;
  role: Role;
  lang?: Lang;
  state: string;
  district: string;
  village: string;
  createdAt: string;
  photo?: string;
  farmName?: string;
  landArea?: number;
  landUnit?: AreaUnit;
  experience?: number;
  isDemo?: boolean;
}

export interface Session {
  userId: string;
  remember: boolean;
}

export const SOIL_TYPES = ['red', 'black', 'alluvial', 'sandy', 'clay', 'loamy', 'laterite', 'other'] as const;
export type SoilType = (typeof SOIL_TYPES)[number];
export type Level3 = 'good' | 'moderate' | 'poor';
export type Irrigation = 'yes' | 'partial' | 'no';
export type WaterSource = 'borewell' | 'canal' | 'river' | 'pond' | 'rainfed' | 'other';
export type Rainfall = 'low' | 'moderate' | 'high' | 'unknown';
export type Temperature = 'cool' | 'warm' | 'hot' | 'unknown';
export type Season = 'aprJun' | 'julSep' | 'other';

export interface AssessmentInput {
  farmName: string;
  state: string;
  district: string;
  village: string;
  landArea: string;
  unit: AreaUnit;
  lat: string;
  lng: string;
  soilType: SoilType | '';
  ph: string;
  nitrogen: string;
  phosphorus: string;
  potassium: string;
  organicCarbon: string;
  electricalConductivity?: string;
  moisture: string;
  soilDrainage: Level3 | '';
  irrigation: Irrigation | '';
  waterSource: WaterSource | '';
  drainage: Level3 | '';
  rainfall: Rainfall;
  temperature: Temperature;
  previousCrop: string;
  season: Season | '';
}

export type SuitStatus = 'suitable' | 'needsImprovement' | 'notRecommended';
export type Priority = 'high' | 'medium' | 'low';

export interface Recommendation {
  key: 'drainage' | 'organic' | 'testing' | 'nutrients' | 'irrigation' | 'preparation' | 'ph';
  priority: Priority;
}

export interface SoilResult {
  status: SuitStatus;
  score: number | null;
  factors: { soil: number; chem: number | null; water: number };
  soilNote: string;
  phNote: string;
  nutrientNote: string;
  waterNote: string;
  drainageNote: string;
  limitations: string[];
  recommendations: Recommendation[];
}

export interface SoilAIExplanation {
  suitableForTurmeric?: 'suitable' | 'needsImprovement' | 'notRecommended' | 'insufficientData';
  summary?: string;
  parametersNeedingAttention?: {
    parameter: string;
    observedValue: string;
    headline: string;
    whatItMeans: string;
    whyItMatters: string;
    improvementOptions: string[];
    expertToConsult: string;
  }[];
  soilImprovementMethods?: string[];
  nutrientAndFertilizerGuidance?: string;
  irrigationConsiderations?: string;
  disclaimer?: string;
  aiModel?: string;
}

export interface Assessment {
  id: string;
  userId: string;
  createdAt: string;
  input: AssessmentInput;
  result: SoilResult;
  certificateUrl?: string;
  certificateName?: string;
  certificateMime?: string;
  extractedLab?: Record<string, unknown> | null;
  aiExplanation?: SoilAIExplanation | null;
  aiModel?: string | null;
}

export type TaskStatus = 'todo' | 'in_progress' | 'done';
export interface Task {
  id: string;
  userId: string;
  stage: number; // 1..7
  titleKey?: string;
  title?: string;
  descKey?: string;
  desc?: string;
  priority: Priority;
  due: string; // yyyy-mm-dd
  notes: string;
  status: TaskStatus;
  completedAt?: string;
}

export const EXPENSE_CATEGORIES = ['labour', 'clearing', 'ploughing', 'manure', 'testing', 'drainage', 'other'] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];
export interface Expense {
  id: string;
  userId: string;
  date: string;
  category: ExpenseCategory;
  amount: number;
  note: string;
}

export type NotifType =
  | 'welcome'
  | 'profile'
  | 'assessment'
  | 'taskDue'
  | 'checklist'
  | 'irrigation'
  | 'fertilizer'
  | 'seed'
  | 'planting'
  | 'activity'
  | 'processing'
  | 'storage'
  | 'buyer'
  | 'transport';

export interface AppNotification {
  id: string;
  userId: string;
  type: NotifType;
  title?: string;
  body?: string;
  createdAt: string;
  read: boolean;
  vars?: Record<string, string>;
  dedupe?: string;
}

export interface Prefs {
  lang: Lang;
  theme: ThemePref;
  reducedMotion: boolean;
  textSize: TextSize;
  notif: { assessment: boolean; tasks: boolean; checklist: boolean; profile: boolean };
}
