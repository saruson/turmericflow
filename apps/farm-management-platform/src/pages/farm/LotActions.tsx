import { useState } from 'react';
import { Flame, Sun, Sparkles, Warehouse, Store, Check, X, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { Chip, FormDialog } from '../../components/Kit';
import { useApp } from '../../store/AppStore';
import { useFlow } from '../../store/FlowStore';
import { fmtMoney } from '../../lib/format';
import { PROCESS_STEPS, type Lot } from '../../lib/flow';
import { addDays, todayISO, uid } from '../../lib/storage';

const ICONS = [Flame, Sun, Sparkles];
const CAP = (s: string) => s[0].toUpperCase() + s.slice(1);

/** The one next action for a lot, depending on where it is in the journey. */
export default function LotActions({ lot }: { lot: Lot }) {
  const { locale } = useApp();
  const { lots, bids, shipments, jobs, advance, acceptBid, nameOf, byRole } = useFlow();
  const [listOpen, setListOpen] = useState(false);
  const warehouses = byRole('warehouse');

  if (lot.processed < PROCESS_STEPS.length) {
    const step = PROCESS_STEPS[lot.processed];
    const Icon = ICONS[lot.processed];
    const hired = jobs.list.some((j) => j.lotId === lot.id && j.status !== 'done');
    return (
      <div className="flex flex-wrap gap-2">
        {step === 'grading'
          ? (['A', 'B', 'C'] as const).map((g) => <Button key={g} size="sm" variant={g === 'A' ? 'default' : 'outline'} className="rounded-full" onClick={() => { advance(lot.id, g); toast.success(`Graded ${g}`); }}>Grade {g}</Button>)
          : <Button size="sm" className="rounded-full" onClick={() => advance(lot.id)}>{Icon && <Icon className="mr-1 h-3.5 w-3.5" />}Mark {step} done</Button>}
        {!hired && step !== 'grading' && (
          <Button size="sm" variant="outline" className="rounded-full" onClick={() => { jobs.add({ id: uid(), farmerId: lot.farmerId, title: `${CAP(step)} lot ${lot.code}`, date: addDays(todayISO(), 1), wage: 500, kind: 'processing', lotId: lot.id, status: 'open' }); toast.success('Job sent to workers'); }}>
            <UserPlus className="mr-1 h-3.5 w-3.5" />Hire worker
          </Button>
        )}
        {hired && <Chip tone="gold">Worker job open</Chip>}
      </div>
    );
  }

  if (lot.listing === 'sold') {
    const ship = shipments.list.find((s) => s.lotId === lot.id);
    return (
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Chip tone="green">Sold to {nameOf(lot.buyerId)} · {fmtMoney(lot.soldPrice ?? 0, locale)}/kg</Chip>
        <Chip tone={ship?.status === 'delivered' ? 'green' : 'gold'}>Delivery: {ship ? (ship.status === 'open' ? 'finding transporter' : ship.status) : '—'}</Chip>
      </div>
    );
  }

  if (lot.listing === 'listed') {
    const open = bids.list.filter((b) => b.lotId === lot.id && b.status === 'open');
    return (
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-sm"><Chip tone="gold">Listed at {fmtMoney(lot.askPrice ?? 0, locale)}/kg</Chip><span className="text-xs text-muted-foreground">{open.length} bid(s)</span></div>
        {open.map((b) => (
          <div key={b.id} className="flex items-center gap-2 rounded-2xl bg-background/50 px-3 py-2 text-sm">
            <span className="flex-1">{nameOf(b.buyerId)} offers <b>{fmtMoney(b.price, locale)}/kg</b></span>
            <Button size="sm" className="h-8 rounded-full" onClick={() => { acceptBid(b); toast.success('Bid accepted. Transport requested.'); }}><Check className="h-3.5 w-3.5" /></Button>
            <Button size="sm" variant="outline" className="h-8 rounded-full" onClick={() => bids.patch(b.id, { status: 'rejected' })}><X className="h-3.5 w-3.5" /></Button>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {lot.storage === 'none' && warehouses.map((w) => (
        <Button key={w.id} size="sm" variant="outline" className="rounded-full" onClick={() => { lots.patch(lot.id, { storage: 'requested', warehouseId: w.id }); toast.success('Storage requested'); }}>
          <Warehouse className="mr-1 h-3.5 w-3.5" />Store at {w.name.split(' ')[0]}
        </Button>
      ))}
      {lot.storage === 'requested' && <Chip tone="gold">Awaiting {nameOf(lot.warehouseId)}</Chip>}
      {lot.storage === 'stored' && <Chip tone="green">Stored with {nameOf(lot.warehouseId)}</Chip>}
      <Button size="sm" className="rounded-full" onClick={() => setListOpen(true)}><Store className="mr-1 h-3.5 w-3.5" />Sell on market</Button>
      <FormDialog open={listOpen} onOpenChange={setListOpen} title={`Sell ${lot.code}`} submit="List lot"
        fields={[{ name: 'price', label: 'Asking price (₹ per kg)', type: 'number', required: true, initial: '140' }]}
        onSubmit={(v) => { lots.patch(lot.id, { listing: 'listed', askPrice: Number(v.price) }); toast.success('Listed for buyers'); }} />
    </div>
  );
}
