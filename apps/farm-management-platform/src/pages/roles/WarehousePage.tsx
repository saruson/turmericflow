import { motion } from 'framer-motion';
import { Warehouse, Inbox } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { PageHeader, stagger } from '../../components/Motion';
import { Panel, Empty, Chip } from '../../components/Kit';
import { useApp } from '../../store/AppStore';
import { useFlow } from '../../store/FlowStore';

const CAPACITY = 20000;

export default function WarehousePage() {
  const { user, locale } = useApp();
  const { lots, nameOf } = useFlow();
  const here = lots.list.filter((l) => l.warehouseId === user?.id);
  const requests = here.filter((l) => l.storage === 'requested');
  const stored = here.filter((l) => l.storage === 'stored' && l.listing !== 'sold');
  const used = stored.reduce((s, l) => s + l.qtyKg, 0);
  const pct = Math.min(100, Math.round((used / CAPACITY) * 100));

  return (
    <div>
      <PageHeader title="Warehouse" subtitle="Accept storage requests and track stock." />
      <motion.div variants={stagger} initial="hidden" animate="show" className="grid gap-4 lg:grid-cols-3">
        <Panel title="Capacity">
          <div className="relative mx-auto h-40 w-28 overflow-hidden rounded-2xl border-2 border-border bg-background/50">
            <motion.div className="absolute inset-x-0 bottom-0 bg-gold" style={{ background: 'hsl(var(--gold))' }} initial={{ height: 0 }} animate={{ height: `${pct}%` }} transition={{ duration: 1.2, ease: 'easeOut' }} />
            <div className="absolute inset-0 flex items-center justify-center text-xl font-bold">{pct}%</div>
          </div>
          <p className="mt-3 text-center text-xs text-muted-foreground">{used.toLocaleString(locale)} / {CAPACITY.toLocaleString(locale)} kg</p>
        </Panel>
        <Panel title={`Requests (${requests.length})`} className="lg:col-span-2">
          {requests.length === 0 ? <Empty icon={Inbox} text="No pending requests." /> : (
            <ul className="space-y-2">{requests.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-background/50 px-3 py-3 text-sm">
                <span className="flex-1"><b>{l.code}</b> · {l.variety} · {l.qtyKg.toLocaleString(locale)} kg · {nameOf(l.farmerId)}</span>
                <Button size="sm" className="rounded-full" onClick={() => { lots.patch(l.id, { storage: 'stored' }); toast.success('Lot stored'); }}>Accept</Button>
                <Button size="sm" variant="outline" className="rounded-full" onClick={() => lots.patch(l.id, { storage: 'none', warehouseId: undefined })}>Decline</Button>
              </li>
            ))}</ul>
          )}
        </Panel>
        <Panel title={`In stock (${stored.length})`} className="lg:col-span-3">
          {stored.length === 0 ? <Empty icon={Warehouse} text="Nothing stored yet." /> : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{stored.map((l) => (
              <div key={l.id} className="rounded-2xl bg-background/50 p-4 text-sm">
                <div className="flex justify-between"><b>{l.code}</b>{l.grade && <Chip tone="green">Grade {l.grade}</Chip>}</div>
                <div className="mt-1 text-muted-foreground">{l.variety} · {l.qtyKg.toLocaleString(locale)} kg</div>
                <div className="mt-2 text-xs">Owner: {nameOf(l.farmerId)} {l.listing === 'listed' && <Chip tone="gold">On market</Chip>}</div>
              </div>
            ))}</div>
          )}
        </Panel>
      </motion.div>
    </div>
  );
}
