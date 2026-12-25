import { motion } from 'framer-motion';
import { Truck, MapPin, Route } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { PageHeader, stagger } from '../../components/Motion';
import { Panel, Empty, Stepper } from '../../components/Kit';
import { useApp } from '../../store/AppStore';
import { useFlow } from '../../store/FlowStore';
import { fmtMoney } from '../../lib/format';
import { SHIP_STEPS, type Shipment } from '../../lib/flow';

const NEXT: Partial<Record<Shipment['status'], [Shipment['status'], string]>> = { accepted: ['picked', 'Picked up'], picked: ['delivered', 'Delivered'] };

export default function TransportPage() {
  const { user, locale } = useApp();
  const { shipments, lots } = useFlow();
  const open = shipments.list.filter((s) => s.status === 'open');
  const mine = shipments.list.filter((s) => s.transporterId === user?.id);
  const lot = (s: Shipment) => lots.list.find((l) => l.id === s.lotId);

  const Card = ({ s, children }: { s: Shipment; children?: React.ReactNode }) => (
    <div className="rounded-2xl bg-background/50 p-4 text-sm">
      <div className="mb-2 flex items-center justify-between"><b>{lot(s)?.code} · {lot(s)?.qtyKg.toLocaleString(locale)} kg</b><span className="font-semibold">{fmtMoney(s.fare, locale)}</span></div>
      <div className="mb-3 flex items-center gap-2 text-xs text-muted-foreground"><MapPin className="h-3.5 w-3.5" />{s.from}<Route className="h-3.5 w-3.5" />{s.to}</div>
      {s.status !== 'open' && (
        <div className="relative mb-3 h-2 overflow-hidden rounded-full bg-muted">
          <motion.div className="absolute inset-y-0 left-0 rounded-full bg-secondary" animate={{ width: `${(SHIP_STEPS.indexOf(s.status) / 3) * 100}%` }} transition={{ duration: 0.8 }} />
          {s.status === 'picked' && <motion.div className="absolute top-1/2 -mt-1 h-2 w-2 rounded-full bg-primary" animate={{ left: ['33%', '64%'] }} transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }} />}
        </div>
      )}
      {children}
    </div>
  );

  return (
    <div>
      <PageHeader title="Transport" subtitle="Pick up sold lots and deliver to buyers." />
      <motion.div variants={stagger} initial="hidden" animate="show" className="grid gap-4 lg:grid-cols-2">
        <Panel title={`Available loads (${open.length})`}>
          {open.length === 0 ? <Empty icon={Truck} text="No loads waiting. They appear when a lot is sold." /> : (
            <div className="space-y-3">{open.map((s) => (
              <Card key={s.id} s={s}><Button size="sm" className="rounded-full" onClick={() => { shipments.patch(s.id, { status: 'accepted', transporterId: user!.id }); toast.success('Load accepted'); }}>Accept load</Button></Card>
            ))}</div>
          )}
        </Panel>
        <Panel title="My deliveries">
          {mine.length === 0 ? <Empty icon={Route} text="Accepted loads show here." /> : (
            <div className="space-y-3">{mine.map((s) => (
              <Card key={s.id} s={s}>
                <Stepper steps={['Open', 'Accepted', 'Picked', 'Delivered']} current={SHIP_STEPS.indexOf(s.status) + (s.status === 'delivered' ? 1 : 0)} />
                {NEXT[s.status] && <Button size="sm" className="mt-3 rounded-full" onClick={() => { shipments.patch(s.id, { status: NEXT[s.status]![0] }); toast.success(NEXT[s.status]![1]); }}>Mark {NEXT[s.status]![1].toLowerCase()}</Button>}
              </Card>
            ))}</div>
          )}
        </Panel>
      </motion.div>
    </div>
  );
}
