import { motion } from 'framer-motion';
import { CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';
import { cn } from '@project/components/lib/utils';
import type { SuitStatus } from '../lib/types';
import { useApp } from '../store/AppStore';

export const STATUS_STYLE: Record<SuitStatus, string> = {
  suitable: 'bg-secondary/15 text-secondary border-secondary/30 dark:text-[hsl(98_30%_65%)]',
  needsImprovement: 'bg-accent/20 text-[hsl(35_70%_35%)] border-accent/40 dark:text-accent',
  notRecommended: 'bg-destructive/10 text-destructive border-destructive/30',
};
const ICON = { suitable: CheckCircle2, needsImprovement: AlertTriangle, notRecommended: XCircle };

export function StatusBadge({ status, className }: { status: SuitStatus; className?: string }) {
  const { t } = useApp();
  const Icon = ICON[status];
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium', STATUS_STYLE[status], className)}>
      <Icon className="h-3.5 w-3.5" />
      {t(`soil.st.${status}`)}
    </span>
  );
}

export function Bar({ value, className, color = 'bg-primary' }: { value: number; className?: string; color?: string }) {
  return (
    <div className={cn('h-2 w-full overflow-hidden rounded-full bg-muted', className)}>
      <motion.div
        className={cn('h-full rounded-full', color)}
        initial={{ width: 0 }}
        animate={{ width: `${Math.max(0, Math.min(100, value))}%` }}
        transition={{ duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }}
      />
    </div>
  );
}

export function PriorityPill({ p }: { p: 'high' | 'medium' | 'low' }) {
  const { t } = useApp();
  const cls = p === 'high' ? 'bg-destructive/10 text-destructive' : p === 'medium' ? 'bg-accent/25 text-[hsl(35_70%_32%)] dark:text-accent' : 'bg-secondary/15 text-secondary';
  return <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', cls)}>{t(`pr.${p}`)}</span>;
}
