import { motion } from 'framer-motion';
import { HardHat, Briefcase, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { PageHeader, stagger } from '../../components/Motion';
import { Panel, Empty, Chip } from '../../components/Kit';
import { useApp } from '../../store/AppStore';
import { useFlow } from '../../store/FlowStore';
import { fmtDate, fmtMoney } from '../../lib/format';
import type { Job } from '../../lib/flow';

export default function WorkerPage() {
  const { user, locale } = useApp();
  const { jobs, nameOf, placeOf, finishJob } = useFlow();
  const open = jobs.list.filter((j) => j.status === 'open');
  const mine = jobs.list.filter((j) => j.workerId === user?.id);
  const earned = mine.filter((j) => j.status === 'done').reduce((s, j) => s + j.wage, 0);

  const Row = ({ j, children }: { j: Job; children: React.ReactNode }) => (
    <motion.li layout className="flex flex-wrap items-center gap-3 rounded-2xl bg-background/50 px-3 py-3 text-sm">
      <div className="min-w-0 flex-1">
        <div className="font-medium">{j.title}</div>
        <div className="text-xs text-muted-foreground">{nameOf(j.farmerId)} · {placeOf(j.farmerId)} · {fmtDate(j.date, locale, { day: 'numeric', month: 'short' })}</div>
      </div>
      <Chip tone={j.kind === 'processing' ? 'gold' : 'green'}>{j.kind === 'processing' ? 'Processing' : 'Field'}</Chip>
      <span className="font-semibold">{fmtMoney(j.wage, locale)}</span>
      {children}
    </motion.li>
  );

  return (
    <div>
      <PageHeader title="Work board" subtitle="Field and processing jobs from nearby farmers." />
      <motion.div variants={stagger} initial="hidden" animate="show" className="grid gap-4 lg:grid-cols-3">
        <Panel title={`Open jobs (${open.length})`} className="lg:col-span-2">
          {open.length === 0 ? <Empty icon={Briefcase} text="No open jobs right now." /> : (
            <ul className="space-y-2">{open.map((j) => (
              <Row key={j.id} j={j}><Button size="sm" className="rounded-full" onClick={() => { jobs.patch(j.id, { status: 'taken', workerId: user!.id }); toast.success('Job accepted'); }}>Accept</Button></Row>
            ))}</ul>
          )}
        </Panel>
        <Panel title="My earnings">
          <div className="text-3xl font-bold">{fmtMoney(earned, locale)}</div>
          <p className="text-xs text-muted-foreground">{mine.filter((j) => j.status === 'done').length} jobs completed</p>
        </Panel>
        <Panel title="My jobs" className="lg:col-span-3">
          {mine.length === 0 ? <Empty icon={HardHat} text="Accept a job to see it here." /> : (
            <ul className="space-y-2">{mine.map((j) => (
              <Row key={j.id} j={j}>
                {j.status === 'taken'
                  ? <Button size="sm" variant="outline" className="rounded-full" onClick={() => { finishJob(j); toast.success('Marked done'); }}><CheckCircle2 className="mr-1 h-3.5 w-3.5" />Done</Button>
                  : <Chip tone="green">Completed</Chip>}
              </Row>
            ))}</ul>
          )}
        </Panel>
      </motion.div>
    </div>
  );
}
