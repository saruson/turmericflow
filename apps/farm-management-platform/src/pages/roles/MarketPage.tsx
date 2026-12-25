import { useState } from 'react';
import { motion } from 'framer-motion';
import { Store, Gavel, Search } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { PageHeader, stagger } from '../../components/Motion';
import { Panel, Empty, Chip, FormDialog } from '../../components/Kit';
import { useApp } from '../../store/AppStore';
import { useFlow } from '../../store/FlowStore';
import { fmtMoney } from '../../lib/format';
import { uid } from '../../lib/storage';
import type { Lot } from '../../lib/flow';

export default function MarketPage() {
  const { user, locale } = useApp();
  const { lots, bids, shipments, nameOf, placeOf } = useFlow();
  const [q, setQ] = useState('');
  const [bidFor, setBidFor] = useState<Lot | null>(null);
  const listed = lots.list.filter((l) => l.listing === 'listed' && `${l.code} ${l.variety}`.toLowerCase().includes(q.toLowerCase()));
  const myBids = bids.list.filter((b) => b.buyerId === user?.id);
  const lot = (id: string) => lots.list.find((l) => l.id === id);

  return (
    <div>
      <PageHeader title="Marketplace" subtitle="Bid directly on farmers' turmeric lots." />
      <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-4">
        <Panel title={`Live lots (${listed.length})`} action={<div className="relative w-48"><Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" className="h-9 rounded-full pl-9" /></div>}>
          {listed.length === 0 ? <Empty icon={Store} text="No lots on sale right now." /> : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{listed.map((l) => {
              const mine = myBids.find((b) => b.lotId === l.id && b.status === 'open');
              return (
                <motion.div key={l.id} whileHover={{ y: -3 }} className="rounded-2xl bg-background/60 p-4 text-sm shadow-sm">
                  <div className="flex items-center justify-between"><b>{l.code}</b>{l.grade && <Chip tone="green">Grade {l.grade}</Chip>}</div>
                  <div className="mt-1 text-muted-foreground">{l.variety} · {l.qtyKg.toLocaleString(locale)} kg</div>
                  <div className="text-xs text-muted-foreground">{nameOf(l.farmerId)} · {placeOf(l.farmerId)}</div>
                  <div className="mt-3 flex items-end justify-between">
                    <div><div className="text-xs text-muted-foreground">Asking</div><div className="text-lg font-bold">{fmtMoney(l.askPrice ?? 0, locale)}<span className="text-xs font-normal">/kg</span></div></div>
                    {mine ? <Chip tone="gold">Your bid {fmtMoney(mine.price, locale)}</Chip> : <Button size="sm" className="rounded-full" onClick={() => setBidFor(l)}><Gavel className="mr-1 h-3.5 w-3.5" />Bid</Button>}
                  </div>
                </motion.div>
              );
            })}</div>
          )}
        </Panel>
        <Panel title="My bids & purchases">
          {myBids.length === 0 ? <Empty icon={Gavel} text="Your bids show here." /> : (
            <ul className="space-y-2 text-sm">{myBids.map((b) => {
              const l = lot(b.lotId);
              const ship = shipments.list.find((s) => s.lotId === b.lotId);
              return (
                <li key={b.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-background/50 px-3 py-2.5">
                  <span className="flex-1"><b>{l?.code}</b> · {l?.qtyKg.toLocaleString(locale)} kg at {fmtMoney(b.price, locale)}/kg</span>
                  <Chip tone={b.status === 'accepted' ? 'green' : b.status === 'rejected' ? 'red' : 'gold'}>{b.status === 'open' ? 'Pending' : b.status === 'accepted' ? 'Won' : 'Declined'}</Chip>
                  {b.status === 'accepted' && <Chip tone={ship?.status === 'delivered' ? 'green' : 'muted'}>{ship?.status === 'delivered' ? 'Delivered' : 'In transit'}</Chip>}
                </li>
              );
            })}</ul>
          )}
        </Panel>
      </motion.div>
      <FormDialog open={!!bidFor} onOpenChange={(o) => !o && setBidFor(null)} title={`Bid on ${bidFor?.code ?? ''}`} submit="Place bid"
        fields={[{ name: 'price', label: 'Your price (₹ per kg)', type: 'number', required: true, initial: String(bidFor?.askPrice ?? '') }]}
        onSubmit={(v) => { if (bidFor) { bids.add({ id: uid(), lotId: bidFor.id, buyerId: user!.id, price: Number(v.price), status: 'open', createdAt: new Date().toISOString() }); toast.success('Bid sent to farmer'); } }} />
    </div>
  );
}
