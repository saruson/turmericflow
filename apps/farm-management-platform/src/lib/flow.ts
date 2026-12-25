import { addDays, todayISO, uid } from './storage';

export type CropStage = 'planted' | 'growing' | 'ready' | 'harvested';
export type Crop = { id: string; userId: string; variety: string; area: number; plantedOn: string; stage: CropStage; logs: { id: string; date: string; text: string }[] };

export const PROCESS_STEPS = ['boiling', 'drying', 'polishing', 'grading'] as const;
export type Lot = {
  id: string; code: string; farmerId: string; cropId?: string; variety: string; qtyKg: number; harvestedOn: string;
  processed: number; grade?: 'A' | 'B' | 'C'; processorId?: string;
  storage: 'none' | 'requested' | 'stored'; warehouseId?: string;
  listing: 'none' | 'listed' | 'sold'; askPrice?: number; buyerId?: string; soldPrice?: number;
};
export type Bid = { id: string; lotId: string; buyerId: string; price: number; status: 'open' | 'accepted' | 'rejected'; createdAt: string };
export type Shipment = { id: string; lotId: string; from: string; to: string; transporterId?: string; status: 'open' | 'accepted' | 'picked' | 'delivered'; fare: number };
export type Job = { id: string; farmerId: string; title: string; date: string; wage: number; kind: 'field' | 'processing'; lotId?: string; workerId?: string; status: 'open' | 'taken' | 'done' };
export type Advisory = { id: string; authorId: string; kind: 'scheme' | 'advisory'; title: string; body: string; createdAt: string };

export const SHIP_STEPS: Shipment['status'][] = ['open', 'accepted', 'picked', 'delivered'];

/** Where a lot is in the journey: 0 harvested … 5 delivered */
export function lotStep(lot: Lot, shipments: Shipment[]) {
  const ship = shipments.find((s) => s.lotId === lot.id);
  if (ship?.status === 'delivered') return 5;
  if (lot.listing === 'sold') return 4;
  if (lot.listing === 'listed') return 3;
  if (lot.storage === 'stored') return 2;
  if (lot.processed >= PROCESS_STEPS.length) return 1;
  return 0;
}
export const JOURNEY = ['Harvested', 'Processed', 'Stored', 'Listed', 'Sold', 'Delivered'];

const F = 'demo-farmer';
export function seedFlow() {
  const now = new Date().toISOString();
  const crop: Crop = {
    id: uid(), userId: F, variety: 'Erode Local', area: 1.5, plantedOn: addDays(todayISO(), -210), stage: 'ready',
    logs: [
      { id: uid(), date: addDays(todayISO(), -210), text: 'Planted seed rhizomes on raised beds' },
      { id: uid(), date: addDays(todayISO(), -150), text: 'Earthing up and mulching done' },
      { id: uid(), date: addDays(todayISO(), -30), text: 'Leaves yellowing — near maturity' },
    ],
  };
  const lotA: Lot = { id: uid(), code: 'TF-1042', farmerId: F, variety: 'Salem', qtyKg: 1200, harvestedOn: addDays(todayISO(), -40), processed: 4, grade: 'A', storage: 'stored', warehouseId: 'demo-warehouse', listing: 'listed', askPrice: 145 };
  const lotB: Lot = { id: uid(), code: 'TF-1043', farmerId: F, variety: 'Erode Local', qtyKg: 800, harvestedOn: addDays(todayISO(), -12), processed: 2, storage: 'none', listing: 'none' };
  return {
    crops: [crop],
    lots: [lotA, lotB],
    bids: [{ id: uid(), lotId: lotA.id, buyerId: 'demo-buyer', price: 138, status: 'open', createdAt: now } as Bid],
    shipments: [] as Shipment[],
    jobs: [
      { id: uid(), farmerId: F, title: 'Harvest digging — 1.5 acres', date: addDays(todayISO(), 3), wage: 600, kind: 'field', status: 'open' },
      { id: uid(), farmerId: F, title: 'Drying lot TF-1043', date: addDays(todayISO(), 1), wage: 500, kind: 'processing', lotId: lotB.id, status: 'open' },
    ] as Job[],
    advisories: [
      { id: uid(), authorId: 'demo-expert', kind: 'scheme', title: 'Drip irrigation subsidy open', body: 'Small farmers can apply at the block office until month end.', createdAt: now },
      { id: uid(), authorId: 'demo-expert', kind: 'advisory', title: 'Watch for leaf spot', body: 'Humid weather ahead. Remove infected leaves early.', createdAt: now },
    ] as Advisory[],
  };
}
