import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { apiFetch, getAuthToken } from '../api/client';
import { read, write, isObject } from '../lib/storage';
import { PROCESS_STEPS, type Advisory, type Bid, type Crop, type Job, type Lot, type Shipment } from '../lib/flow';
import { useApp } from './AppStore';
import type { PriceRecord } from '../lib/market';

type Person = { id: string; name: string; role: string; district?: string; state?: string };
export type PricePrediction = {
  id: string;
  marketId: string;
  varietyId: string;
  predictionDate: string;
  horizonDays: number;
  predictedModal: number;
  direction: 'rising' | 'falling' | 'steady';
  rationale?: string;
  aiModel?: string;
};
export type AdminStats = {
  farmerCount: number;
  soilCount: number;
  totalUsers?: number;
  recentUsers?: { id: string; name: string; email: string; mobile: string; role: string; state: string; district: string; village: string; createdAt: string }[];
  recentSoilReports?: { id: string; farmName: string; farmerName: string; soilType: string; ph: number | null; district: string; state: string; status: string; createdAt: string }[];
};
type Lists = {
  crop: Crop[];
  lot: Lot[];
  bid: Bid[];
  shipment: Shipment[];
  job: Job[];
  advisory: Advisory[];
  person: Person[];
  price: PriceRecord[];
  predictions: PricePrediction[];
  stats: AdminStats | null;
};
const EMPTY: Lists = { crop: [], lot: [], bid: [], shipment: [], job: [], advisory: [], person: [], price: [], predictions: [], stats: null };

function useFlowStore() {
  const { users, user, online } = useApp();
  const [lists, setLists] = useState<Lists>(() => read<Lists>('flowCache', EMPTY, isObject));
  const [loaded, setLoaded] = useState(false);
  const ref = useRef(lists);
  ref.current = lists;
  const pending = useRef(0);

  const load = useCallback(async (force = false) => {
    if (!getAuthToken() || !online || (!force && pending.current > 0)) return;
    const data = await apiFetch<{
      crops: Crop[];
      lots: Lot[];
      bids: Bid[];
      shipments: Shipment[];
      jobs: Job[];
      advisories: Advisory[];
      people: Person[];
      prices: PriceRecord[];
      predictions?: PricePrediction[];
      stats?: AdminStats | null;
    }>('/api/flow');
    if (pending.current > 0) return;
    const next: Lists = {
      crop: data.crops || [],
      lot: data.lots || [],
      bid: data.bids || [],
      shipment: data.shipments || [],
      job: data.jobs || [],
      advisory: data.advisories || [],
      person: data.people || [],
      price: data.prices || [],
      predictions: data.predictions || [],
      stats: data.stats ?? null,
    };
    setLists(next);
    write('flowCache', next);
    setLoaded(true);
  }, [online]);

  useEffect(() => {
    if (!user) return;
    load().catch(() => setLoaded(true));
    const t = setInterval(() => {
      if (!document.hidden && online) load().catch(() => {});
    }, 6000);
    const f = () => { if (online) load().catch(() => {}); };
    window.addEventListener('focus', f);
    return () => { clearInterval(t); window.removeEventListener('focus', f); };
  }, [load, user, online]);

  const mutate = useCallback(async (fn: () => Promise<unknown>) => {
    pending.current++;
    try {
      await fn();
      await load(true).catch(() => {});
    } catch (err: any) {
      toast.error(err?.message || 'Could not save to server.');
    } finally {
      pending.current--;
    }
  }, [load]);

  const crops = {
    list: lists.crop,
    add: (x: Crop) => {
      setLists((cur) => ({ ...cur, crop: [x, ...cur.crop] }));
      mutate(() => apiFetch('/api/flow/crops', { method: 'POST', body: JSON.stringify(x) }));
    },
    patch: (id: string, p: Partial<Crop> | ((x: Crop) => Partial<Crop>)) => {
      const cur = ref.current.crop.find((x) => x.id === id);
      if (!cur) return;
      const patchObj = typeof p === 'function' ? p(cur) : p;
      const next = { ...cur, ...patchObj };
      setLists((s) => ({ ...s, crop: s.crop.map((x) => (x.id === id ? next : x)) }));
      mutate(() => apiFetch(`/api/flow/crops/${id}`, { method: 'PATCH', body: JSON.stringify(patchObj) }));
    },
    del: (id: string) => {
      setLists((s) => ({ ...s, crop: s.crop.filter((x) => x.id !== id) }));
    },
  };

  const lots = {
    list: lists.lot,
    add: (x: Lot) => setLists((cur) => ({ ...cur, lot: [x, ...cur.lot] })),
    patch: (id: string, p: Partial<Lot> | ((x: Lot) => Partial<Lot>)) => {
      const cur = ref.current.lot.find((x) => x.id === id);
      if (!cur) return;
      const patchObj = typeof p === 'function' ? p(cur) : p;
      const next = { ...cur, ...patchObj };
      setLists((s) => ({ ...s, lot: s.lot.map((x) => (x.id === id ? next : x)) }));
      mutate(() => apiFetch(`/api/flow/lots/${id}`, { method: 'PATCH', body: JSON.stringify(patchObj) }));
    },
    del: (id: string) => setLists((s) => ({ ...s, lot: s.lot.filter((x) => x.id !== id) })),
  };

  const bids = {
    list: lists.bid,
    add: (x: Bid) => {
      setLists((cur) => ({ ...cur, bid: [x, ...cur.bid] }));
      mutate(() => apiFetch('/api/flow/bids', { method: 'POST', body: JSON.stringify({ lotId: x.lotId, price: x.price }) }));
    },
    patch: (id: string, p: Partial<Bid>) => {
      setLists((s) => ({ ...s, bid: s.bid.map((x) => (x.id === id ? { ...x, ...p } : x)) }));
      if (p.status === 'rejected') {
        mutate(() => apiFetch(`/api/flow/bids/${id}`, { method: 'PATCH', body: JSON.stringify({ action: 'reject' }) }));
      }
    },
  };

  const shipments = {
    list: lists.shipment,
    add: (x: Shipment) => setLists((cur) => ({ ...cur, shipment: [x, ...cur.shipment] })),
    patch: (id: string, p: Partial<Shipment>) => {
      setLists((s) => ({ ...s, shipment: s.shipment.map((x) => (x.id === id ? { ...x, ...p } : x)) }));
      if (p.status && p.status !== 'open') {
        mutate(() => apiFetch(`/api/flow/shipments/${id}`, { method: 'PATCH', body: JSON.stringify({ status: p.status }) }));
      }
    },
  };

  const jobs = {
    list: lists.job,
    add: (x: Job) => {
      setLists((cur) => ({ ...cur, job: [x, ...cur.job] }));
      mutate(() => apiFetch('/api/flow/jobs', { method: 'POST', body: JSON.stringify(x) }));
    },
    patch: (id: string, p: Partial<Job>) => {
      setLists((s) => ({ ...s, job: s.job.map((x) => (x.id === id ? { ...x, ...p } : x)) }));
      if (p.status && p.status !== 'open') {
        mutate(() => apiFetch(`/api/flow/jobs/${id}`, { method: 'PATCH', body: JSON.stringify({ status: p.status }) }));
      }
    },
  };

  const advisories = {
    list: lists.advisory,
    add: (x: Advisory) => {
      setLists((cur) => ({ ...cur, advisory: [x, ...cur.advisory] }));
      mutate(() => apiFetch('/api/flow/advisories', { method: 'POST', body: JSON.stringify(x) }));
    },
    del: (id: string) => {
      setLists((s) => ({ ...s, advisory: s.advisory.filter((x) => x.id !== id) }));
      mutate(() => apiFetch(`/api/flow/advisories/${id}`, { method: 'DELETE' }));
    },
  };

  const prices = {
    list: lists.price,
    add: (x: PriceRecord) => {
      setLists((cur) => ({ ...cur, price: [x, ...cur.price] }));
      mutate(() => apiFetch('/api/flow/prices', { method: 'POST', body: JSON.stringify(x) }));
    },
  };

  const people = useMemo(() => {
    const m = new Map<string, Person>();
    lists.person.forEach((p) => m.set(p.id, p));
    users.forEach((u) => m.set(u.id, { id: u.id, name: u.name, role: u.role, district: u.district, state: u.state }));
    return m;
  }, [lists.person, users]);

  const nameOf = useCallback((id?: string) => (id && people.get(id)?.name) || '—', [people]);
  const placeOf = useCallback((id?: string) => {
    const p = id ? people.get(id) : undefined;
    return p ? [p.district, p.state].filter(Boolean).join(', ') || '—' : '—';
  }, [people]);
  const byRole = useCallback((role: string) => [...people.values()].filter((p) => p.role === role), [people]);

  const harvest = (crop: Crop, qtyKg: number) => {
    mutate(() => apiFetch('/api/flow/harvest', { method: 'POST', body: JSON.stringify({ cropId: crop.id, qtyKg }) }));
  };

  const advance = (lotId: string, grade?: Lot['grade']) => {
    const cur = ref.current.lot.find((l) => l.id === lotId);
    if (!cur) return;
    lots.patch(lotId, { processed: Math.min(PROCESS_STEPS.length, cur.processed + 1), ...(grade ? { grade } : {}) });
  };

  const acceptBid = (bid: Bid) => {
    mutate(() => apiFetch(`/api/flow/bids/${bid.id}`, { method: 'PATCH', body: JSON.stringify({ action: 'accept' }) }));
  };

  const finishJob = (job: Job) => {
    jobs.patch(job.id, { status: 'done' });
  };

  return {
    loaded, refresh: load,
    crops, lots, bids, shipments, jobs, advisories, prices,
    predictions: lists.predictions,
    stats: lists.stats,
    nameOf, placeOf, byRole, harvest, advance, acceptBid, finishJob,
  };
}

type Flow = ReturnType<typeof useFlowStore>;
const Ctx = createContext<Flow | null>(null);
export function FlowProvider({ children }: { children: ReactNode }) {
  return <Ctx.Provider value={useFlowStore()}>{children}</Ctx.Provider>;
}
export function useFlow() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useFlow outside FlowProvider');
  return v;
}
