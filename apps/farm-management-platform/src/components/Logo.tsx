import { Sprout } from 'lucide-react';
import { cn } from '@project/components/lib/utils';

export default function Logo({ className, light }: { className?: string; light?: boolean }) {
  return (
    <div className={cn('flex items-center gap-2', className)}>
      <div className="flex h-9 w-9 items-center justify-center rounded-xl shadow-md" style={{ background: 'linear-gradient(135deg, hsl(var(--gold)), hsl(var(--clay)))' }}>
        <Sprout className="h-5 w-5 text-white" />
      </div>
      <span className={cn('font-heading text-lg font-semibold tracking-tight', light ? 'text-sidebar-foreground' : 'text-foreground')}>
        Turmeric<span className="text-gold">Flow</span>
      </span>
    </div>
  );
}
