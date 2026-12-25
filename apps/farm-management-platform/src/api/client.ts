import { Capacitor } from '@capacitor/core';

const API_URL_KEY = 'tf.v1.apiBaseUrl';
const TOKEN_KEY = 'tf.v1.token';

export function getDefaultApiBase(): string {
  if (typeof window !== 'undefined') {
    const saved = localStorage.getItem(API_URL_KEY);
    if (saved && saved.trim()) return saved.trim().replace(/\/+$/, '');
  }
  const envUrl = (import.meta as any).env?.VITE_API_URL;
  if (envUrl) return String(envUrl).replace(/\/+$/, '');
  if (Capacitor.isNativePlatform()) {
    // 24/7 Cloud Render backend so the APK works anytime even when laptop is off
    return 'https://turmericflow-api.onrender.com';
  }
  return '';
}

export function setCustomApiBase(url: string) {
  const clean = url.trim().replace(/\/+$/, '');
  if (!clean) localStorage.removeItem(API_URL_KEY);
  else localStorage.setItem(API_URL_KEY, clean);
}

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null, remember = true) {
  try {
    localStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(TOKEN_KEY);
    if (token) {
      if (remember) localStorage.setItem(TOKEN_KEY, token);
      else sessionStorage.setItem(TOKEN_KEY, token);
    }
  } catch {
    /* ignore */
  }
}

export function resolveMediaUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) return url;
  const base = getDefaultApiBase();
  return base ? `${base}${url}` : url;
}

export class ApiError extends Error {
  status: number;
  data: any;
  constructor(message: string, status: number, data?: any) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export async function apiFetch<T = any>(path: string, init: RequestInit = {}): Promise<T> {
  const base = getDefaultApiBase();
  const token = getAuthToken();
  const headers = new Headers(init.headers || {});
  if (!(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  let res: Response;
  const controller = new AbortController();
  const isSlow = init.body instanceof FormData || path.startsWith('/api/ai') || path.includes('/soil');
  const timer = setTimeout(() => controller.abort(), isSlow ? 90000 : 30000);
  try {
    res = await fetch(`${base}${path}`, { ...init, headers, signal: controller.signal });
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      throw new ApiError(`Server timeout (${base || 'same origin'}). Check internet & Server URL.`, 0);
    }
    throw new ApiError(`Cannot reach server (${base || 'same origin'}). Check internet & Server URL.`, 0);
  } finally {
    clearTimeout(timer);
  }
  const text = await res.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { error: text || res.statusText };
  }
  if (!res.ok) {
    throw new ApiError(json?.error || `Request failed (${res.status})`, res.status, json);
  }
  return json as T;
}
