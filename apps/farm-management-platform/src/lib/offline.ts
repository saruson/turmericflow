import { apiFetch } from '../api/client';
import { read, uid, write } from './storage';

export type OfflineKind = 'work_diary' | 'finance' | 'irrigation' | 'fertilizer' | 'crop_health';

export interface QueuedSyncItem {
  clientUid: string;
  kind: OfflineKind;
  payload: Record<string, unknown>;
  createdAt: string;
}

const QUEUE_KEY = 'syncQueue';

export function getSyncQueue(): QueuedSyncItem[] {
  return read<QueuedSyncItem[]>(QUEUE_KEY, [], Array.isArray);
}

export function enqueueOfflineItem(kind: OfflineKind, payload: Record<string, unknown>): QueuedSyncItem {
  const item: QueuedSyncItem = {
    clientUid: `off-${uid()}`,
    kind,
    payload,
    createdAt: new Date().toISOString(),
  };
  const queue = getSyncQueue();
  write(QUEUE_KEY, [...queue, item]);
  return item;
}

export async function flushSyncQueue(): Promise<{ synced: number; remaining: number }> {
  const queue = getSyncQueue();
  if (queue.length === 0) return { synced: 0, remaining: 0 };
  const res = await apiFetch<{ synced: number; results: { clientUid: string; ok: boolean }[] }>('/api/sync', {
    method: 'POST',
    body: JSON.stringify({ items: queue }),
  });
  const okIds = new Set(res.results.filter((r) => r.ok).map((r) => r.clientUid));
  const remaining = queue.filter((q) => !okIds.has(q.clientUid));
  write(QUEUE_KEY, remaining);
  return { synced: okIds.size, remaining: remaining.length };
}
