import { Check, Languages } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@project/components/ui/dropdown-menu';
import { LANG_LABELS } from '../i18n';
import type { Lang } from '../lib/types';
import { useApp } from '../store/AppStore';

export default function LanguageMenu({ compact }: { compact?: boolean }) {
  const { prefs, setPrefs, t } = useApp();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="gap-1.5 rounded-full" aria-label={t('nav.language')}>
          <Languages className="h-4 w-4" />
          {!compact && <span className="text-sm">{LANG_LABELS[prefs.lang]}</span>}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="glass-strong rounded-xl">
        {(Object.keys(LANG_LABELS) as Lang[]).map((l) => (
          <DropdownMenuItem key={l} onClick={() => setPrefs({ lang: l })} className="justify-between gap-6 rounded-lg">
            {LANG_LABELS[l]}
            {prefs.lang === l && <Check className="h-4 w-4 text-secondary" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
