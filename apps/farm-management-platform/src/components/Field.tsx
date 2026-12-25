import { Info } from 'lucide-react';
import type { ReactNode } from 'react';
import { Label } from '@project/components/ui/label';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@project/components/ui/tooltip';
import { useApp } from '../store/AppStore';

interface Props {
  label: string;
  htmlFor?: string;
  error?: string;
  optional?: boolean;
  tip?: string;
  children: ReactNode;
  className?: string;
}

export default function Field({ label, htmlFor, error, optional, tip, children, className }: Props) {
  const { t } = useApp();
  return (
    <div className={className}>
      <div className="mb-1.5 flex items-center gap-1.5">
        <Label htmlFor={htmlFor} className="text-sm font-medium text-foreground">
          {label}
        </Label>
        {optional && <span className="text-xs text-muted-foreground">({t('c.optional')})</span>}
        {tip && (
          <TooltipProvider delayDuration={150}>
            <Tooltip>
              <TooltipTrigger type="button" className="text-muted-foreground hover:text-foreground" aria-label={tip}>
                <Info className="h-3.5 w-3.5" />
              </TooltipTrigger>
              <TooltipContent className="max-w-[220px] text-xs">{tip}</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}
      </div>
      {children}
      {error && <p className="mt-1 text-xs font-medium text-destructive">{error}</p>}
    </div>
  );
}
