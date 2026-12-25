import { useState } from 'react';
import { motion } from 'framer-motion';
import { Landmark, Megaphone, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { PageHeader, stagger } from '../../components/Motion';
import { Panel, Empty, Chip, FormDialog } from '../../components/Kit';
import { useApp } from '../../store/AppStore';
import { useFlow } from '../../store/FlowStore';
import { relTime } from '../../lib/format';
import { uid } from '../../lib/storage';
import type { Advisory } from '../../lib/flow';

export default function AgriPage() {
  const { user, users, assessments, t } = useApp();
  const { advisories, lots, crops, stats: serverStats, people } = useFlow() as any;
  const [kind, setKind] = useState<Advisory['kind'] | null>(null);
  const stats = [
    ['Farmers', serverStats?.farmerCount ?? users.filter((u) => u.role === 'farmer').length],
    ['Soil checks', serverStats?.soilCount ?? assessments.length],
    ['Acres planted', crops.list.reduce((s: number, c: any) => s + c.area, 0)],
    ['Lots traded', lots.list.filter((l: any) => l.listing === 'sold').length],
  ] as const;

  return (
    <div>
      <PageHeader title="Agri Department" subtitle="Share schemes and advisories with farmers." action={
        <div className="flex gap-2">
          <Button variant="outline" className="rounded-full" onClick={() => setKind('advisory')}><Megaphone className="mr-1 h-4 w-4" />Advisory</Button>
          <Button className="rounded-full" onClick={() => setKind('scheme')}><Plus className="mr-1 h-4 w-4" />Scheme</Button>
        </div>} />
      <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {stats.map(([l, v]) => (
            <Panel key={l}><div className="text-xs text-muted-foreground">{l}</div><div className="text-2xl font-bold">{v}</div></Panel>
          ))}
        </div>
        <Panel title="Published">
          {advisories.list.length === 0 ? <Empty icon={Landmark} text="Nothing published yet." /> : (
            <ul className="space-y-2">{advisories.list.map((a) => (
              <li key={a.id} className="flex items-start gap-3 rounded-2xl bg-background/50 p-3 text-sm">
                <Chip tone={a.kind === 'scheme' ? 'green' : 'gold'}>{a.kind === 'scheme' ? 'Scheme' : 'Advisory'}</Chip>
                <div className="flex-1"><div className="font-medium">{a.title}</div><div className="text-muted-foreground">{a.body}</div><div className="mt-1 text-xs text-muted-foreground">{relTime(a.createdAt, t)}</div></div>
                {a.authorId === user?.id && <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => { advisories.del(a.id); toast('Removed'); }}><Trash2 className="h-4 w-4" /></Button>}
              </li>
            ))}</ul>
          )}
        </Panel>
      </motion.div>
      <FormDialog open={!!kind} onOpenChange={(o) => !o && setKind(null)} title={kind === 'scheme' ? 'New scheme' : 'New advisory'} submit="Publish"
        fields={[{ name: 'title', label: 'Title', required: true }, { name: 'body', label: 'Details', type: 'textarea', required: true }]}
        onSubmit={(v) => { advisories.add({ id: uid(), authorId: user!.id, kind: kind ?? 'advisory', title: v.title, body: v.body, createdAt: new Date().toISOString() }); toast.success('Published to farmers'); }} />
    </div>
  );
}
