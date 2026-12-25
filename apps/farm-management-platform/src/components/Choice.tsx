import { cn } from '@project/components/lib/utils';

export default function Choice<T extends string>({ value, options, onChange, cols }: { value: T | ''; options: { v: T; label: string }[]; onChange: (v: T) => void; cols?: string }) {
  return (
    <div className={cn('grid gap-2', cols ?? 'grid-cols-2 sm:grid-cols-3')} role="radiogroup">
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          role="radio"
          aria-checked={value === o.v}
          onClick={() => onChange(o.v)}
          className={cn(
            'rounded-2xl border px-3 py-2.5 text-sm font-medium transition-all active:scale-[0.97]',
            value === o.v ? 'border-primary bg-primary text-primary-foreground shadow-md' : 'border-border bg-background/50 hover:border-secondary',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
