import type { Role, User } from './types';
import { addDays, todayISO } from './storage';

export const DEMO_PASSWORD = 'Turmeric@123';

const demo = (role: Role, email: string, name: string, extra: Partial<User> = {}): User => ({
  id: `demo-${role}`,
  name,
  email,
  mobile: '',
  password: DEMO_PASSWORD,
  role,
  state: 'Tamil Nadu',
  district: 'Erode',
  village: 'Bhavani',
  createdAt: addDays(todayISO(), -3) + 'T09:00:00',
  isDemo: true,
  ...extra,
});

export const DEMO_USERS: User[] = [
  demo('farmer', 'farmer@turmericflow.demo', 'Murugan Selvam', { mobile: '9876500001', farmName: 'Green Valley Farm', landArea: 2.5, landUnit: 'acre', experience: 12 }),
  demo('worker', 'worker@turmericflow.demo', 'Lakshmi Raman', { mobile: '9876500002' }),
  demo('warehouse', 'warehouse@turmericflow.demo', 'Priya Natarajan', { mobile: '9876500004' }),
  demo('transporter', 'transporter@turmericflow.demo', 'Arjun Mehta', { mobile: '9876500005', state: 'Maharashtra', district: 'Sangli', village: 'Miraj' }),
  demo('buyer', 'buyer@turmericflow.demo', 'Rakesh Sharma', { mobile: '9876500006', state: 'Telangana', district: 'Nizamabad', village: 'Armoor' }),
  demo('expert', 'expert@turmericflow.demo', 'Dr. Kavitha Rao', { mobile: '9876500007' }),
];

export function mergeDemoUsers(existing: User[]): User[] {
  const emails = new Set(existing.map((u) => u.email.toLowerCase()));
  const missing = DEMO_USERS.filter((d) => !emails.has(d.email));
  return missing.length ? [...existing, ...missing] : existing;
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MOBILE_RE = /^[6-9]\d{9}$/;
export const isStrongEnough = (pw: string) => pw.length >= 8 && /[A-Za-z]/.test(pw) && /\d/.test(pw);

export function passwordStrength(pw: string): 0 | 1 | 2 | 3 {
  let s = 0;
  if (pw.length >= 8) s++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  return Math.max(0, Math.min(3, s - 1)) as 0 | 1 | 2 | 3;
}

export function findByIdentifier(users: User[], identifier: string) {
  const id = identifier.trim().toLowerCase();
  return users.find((u) => u.email.toLowerCase() === id || (u.mobile && u.mobile === id.replace(/\D/g, '')));
}

export type LoginResult = { ok: true; user: User } | { ok: false; error: 'err.credentials' | 'err.roleMismatch'; role?: Role };

export function checkLogin(users: User[], identifier: string, password: string, role: Role): LoginResult {
  const user = findByIdentifier(users, identifier);
  if (!user || user.password !== password) return { ok: false, error: 'err.credentials' };
  if (user.role !== role) return { ok: false, error: 'err.roleMismatch', role: user.role };
  return { ok: true, user };
}
