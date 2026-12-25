import { useCallback, useEffect, useMemo } from 'react';
import { toast } from 'sonner';
import { prepSummary, stageInfo } from '../../lib/prep';
import { uid } from '../../lib/storage';
import type { Task } from '../../lib/types';
import { useApp } from '../../store/AppStore';

export function usePrep() {
  const { user, tasks, setTasks, ensureTasks, notify, t } = useApp();
  useEffect(() => { if (user) ensureTasks(user.id); }, [user, ensureTasks]);
  const mine = useMemo(() => tasks.filter((x) => x.userId === user?.id), [tasks, user]);
  const summary = useMemo(() => prepSummary(mine), [mine]);

  const commit = useCallback(
    (next: Task[], stage: number) => {
      setTasks(next);
      if (!user) return;
      const was = stageInfo(mine, stage).state;
      const now = stageInfo(next.filter((x) => x.userId === user.id), stage).state;
      if (was !== 'completed' && now === 'completed') notify(user.id, 'checklist', { stage: String(stage) });
    },
    [setTasks, user, mine, notify],
  );

  const saveTask = useCallback(
    (task: Omit<Task, 'id' | 'userId'> & { id?: string }) => {
      if (!user) return;
      const done = task.status === 'done';
      const full: Task = { ...task, id: task.id ?? uid(), userId: user.id, completedAt: done ? task.completedAt ?? new Date().toISOString() : undefined };
      commit(task.id ? tasks.map((x) => (x.id === task.id ? full : x)) : [...tasks, full], full.stage);
      toast.success(t('task.saved'));
    },
    [user, tasks, commit, t],
  );

  const toggle = useCallback(
    (task: Task) => {
      const done = task.status !== 'done';
      commit(
        tasks.map((x) => (x.id === task.id ? { ...x, status: done ? ('done' as const) : ('todo' as const), completedAt: done ? new Date().toISOString() : undefined } : x)),
        task.stage,
      );
      toast(done ? t('task.completedToast') : t('task.reopenedToast'));
    },
    [tasks, commit, t],
  );

  const removeTask = useCallback(
    (id: string) => {
      setTasks((l) => l.filter((x) => x.id !== id));
      toast(t('task.deleted'));
    },
    [setTasks, t],
  );

  return { tasks: mine, summary, saveTask, toggle, removeTask };
}
