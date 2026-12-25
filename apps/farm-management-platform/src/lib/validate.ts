import type { TFn } from '../i18n';
import type { User } from './types';
import { EMAIL_RE, MOBILE_RE } from './auth';

export interface ProfileDraft {
  name: string;
  email: string;
  mobile: string;
  state: string;
  district: string;
  village: string;
  farmName: string;
  landArea: string;
  landUnit: 'acre' | 'hectare';
  experience: string;
}

export function validateProfile(d: ProfileDraft, users: User[], t: TFn, excludeId?: string, isFarmer?: boolean) {
  const e: Record<string, string> = {};
  if (d.name.trim().length < 2) e.name = t('err.required');
  if (!EMAIL_RE.test(d.email.trim())) e.email = t('err.email');
  else if (users.some((u) => u.id !== excludeId && u.email.toLowerCase() === d.email.trim().toLowerCase())) e.email = t('err.emailTaken');
  const mob = d.mobile.replace(/\D/g, '');
  if (!MOBILE_RE.test(mob)) e.mobile = t('err.mobile');
  else if (users.some((u) => u.id !== excludeId && u.mobile === mob)) e.mobile = t('err.mobileTaken');
  if (!d.state.trim()) e.state = t('err.required');
  if (!d.district.trim()) e.district = t('err.required');
  if (!d.village.trim()) e.village = t('err.required');
  if (isFarmer) {
    if (d.landArea && (isNaN(Number(d.landArea)) || Number(d.landArea) <= 0 || Number(d.landArea) > 10000)) e.landArea = t('err.range', { min: 0.1, max: 10000 });
    if (d.experience && (isNaN(Number(d.experience)) || Number(d.experience) < 0 || Number(d.experience) > 80)) e.experience = t('err.range', { min: 0, max: 80 });
  }
  return e;
}

export function draftFromUser(u?: User): ProfileDraft {
  return {
    name: u?.name ?? '',
    email: u?.email ?? '',
    mobile: u?.mobile ?? '',
    state: u?.state ?? '',
    district: u?.district ?? '',
    village: u?.village ?? '',
    farmName: u?.farmName ?? '',
    landArea: u?.landArea != null ? String(u.landArea) : '',
    landUnit: u?.landUnit ?? 'acre',
    experience: u?.experience != null ? String(u.experience) : '',
  };
}

export function applyDraft(d: ProfileDraft) {
  return {
    name: d.name.trim(),
    email: d.email.trim().toLowerCase(),
    mobile: d.mobile.replace(/\D/g, ''),
    state: d.state.trim(),
    district: d.district.trim(),
    village: d.village.trim(),
    farmName: d.farmName.trim() || undefined,
    landArea: d.landArea ? Number(d.landArea) : undefined,
    landUnit: d.landUnit,
    experience: d.experience ? Number(d.experience) : undefined,
  };
}
