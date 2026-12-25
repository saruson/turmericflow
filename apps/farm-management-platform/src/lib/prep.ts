import type { Priority, Task, TaskStatus } from './types';
import { addDays, todayISO, uid } from './storage';

export const STAGES = [1, 2, 3, 4, 5, 6, 7] as const;
export const STAGE_ICONS = ['Shovel', 'FlaskConical', 'Tractor', 'Leaf', 'Droplets', 'LayoutGrid', 'ClipboardCheck'] as const;

// Configurable, region-specific guidance. Extend per state; no universal quantities are hardcoded.
export const REGION_GUIDE: Record<string, { windowKey: 'soil.s.aprJun' | 'soil.s.julSep' }> = {
  'tamil nadu': { windowKey: 'soil.s.aprJun' },
  'andhra pradesh': { windowKey: 'soil.s.aprJun' },
  telangana: { windowKey: 'soil.s.aprJun' },
  karnataka: { windowKey: 'soil.s.aprJun' },
  maharashtra: { windowKey: 'soil.s.aprJun' },
  kerala: { windowKey: 'soil.s.aprJun' },
  odisha: { windowKey: 'soil.s.aprJun' },
  meghalaya: { windowKey: 'soil.s.aprJun' },
};

const PRI: Priority[] = ['high', 'medium', 'low'];

export function defaultTasks(userId: string, sample: boolean): Task[] {
  const start = sample ? addDays(todayISO(), -6) : todayISO();
  const tasks: Task[] = [];
  STAGES.forEach((s) => {
    ['a', 'b', 'c'].forEach((suffix, i) => {
      const offset = (s - 1) * 7 + i * 2;
      let status: TaskStatus = 'todo';
      if (sample && s === 1) status = 'done';
      if (sample && s === 2 && i === 0) status = 'in_progress';
      tasks.push({
        id: uid(),
        userId,
        stage: s,
        titleKey: `task.${s}${suffix}`,
        priority: PRI[i],
        due: addDays(start, offset),
        notes: '',
        status,
        completedAt: status === 'done' ? addDays(start, offset) + 'T10:00:00' : undefined,
      });
    });
  });
  return tasks;
}

export type StageState = 'notStarted' | 'inProgress' | 'completed';

export function stageInfo(tasks: Task[], stage: number) {
  const list = tasks.filter((t) => t.stage === stage);
  const done = list.filter((t) => t.status === 'done').length;
  const state: StageState = list.length && done === list.length ? 'completed' : done > 0 || list.some((t) => t.status === 'in_progress') ? 'inProgress' : 'notStarted';
  return { list, done, total: list.length, state };
}

export function prepSummary(tasks: Task[]) {
  const total = tasks.length;
  const done = tasks.filter((t) => t.status === 'done').length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const stages = STAGES.map((s) => ({ stage: s, ...stageInfo(tasks, s) }));
  const stagesDone = stages.filter((s) => s.state === 'completed').length;
  const current = stages.find((s) => s.state !== 'completed')?.stage ?? null;
  const open = tasks.filter((t) => t.status !== 'done');
  const finish = (open.length ? open : tasks).reduce<string | null>((m, t) => (!m || t.due > m ? t.due : m), null);
  const lastDone = stagesDone === 7 ? tasks.reduce<string | null>((m, t) => (t.completedAt && (!m || t.completedAt > m) ? t.completedAt : m), null) : null;
  return { total, done, pct, stages, stagesDone, current, finish, completedOn: lastDone, pending: total - done };
}

export const isOverdue = (t: Task) => t.status !== 'done' && t.due < todayISO();
