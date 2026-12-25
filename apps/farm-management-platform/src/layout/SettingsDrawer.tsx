import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, UserRound, ChevronRight, Server } from 'lucide-react';
import { toast } from 'sonner';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@project/components/ui/sheet';
import { Switch } from '@project/components/ui/switch';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { cn } from '@project/components/lib/utils';
import Field from '../components/Field';
import { LANG_LABELS } from '../i18n';
import { isStrongEnough } from '../lib/auth';
import { getDefaultApiBase, setCustomApiBase } from '../api/client';
import type { Lang, Prefs, TextSize, ThemePref } from '../lib/types';
import { useApp } from '../store/AppStore';

function Pills<T extends string>({ value, options, onChange }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button key={o.v} onClick={() => onChange(o.v)} className={cn('rounded-full border px-3.5 py-2 text-sm transition-all active:scale-95', value === o.v ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background/50 hover:border-secondary')}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="space-y-3 border-b border-border/60 py-5 last:border-0">
    <h3 className="text-sm font-semibold">{title}</h3>
    {children}
  </section>
);

export default function SettingsDrawer({ open, onOpenChange, onLogout }: { open: boolean; onOpenChange: (o: boolean) => void; onLogout: () => void }) {
  const { t, prefs, setPrefs } = useApp();
  const nav = useNavigate();
  const notifKeys: (keyof Prefs['notif'])[] = ['assessment', 'tasks', 'checklist', 'profile'];
  const [apiUrl, setApiUrl] = useState(getDefaultApiBase());

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="glass-strong w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="font-heading text-xl">{t('set.title')}</SheetTitle>
          <SheetDescription className="sr-only">{t('set.title')}</SheetDescription>
        </SheetHeader>
        <Section title={t('set.language')}>
          <Pills<Lang> value={prefs.lang} onChange={(lang) => setPrefs({ lang })} options={(Object.keys(LANG_LABELS) as Lang[]).map((v) => ({ v, label: LANG_LABELS[v] }))} />
        </Section>
        <Section title={t('set.theme')}>
          <Pills<ThemePref> value={prefs.theme} onChange={(theme) => setPrefs({ theme })} options={[{ v: 'light', label: t('set.light') }, { v: 'dark', label: t('set.dark') }, { v: 'system', label: t('set.system') }]} />
        </Section>
        <Section title={t('set.textSize')}>
          <Pills<TextSize> value={prefs.textSize} onChange={(textSize) => setPrefs({ textSize })} options={[{ v: 'sm', label: t('set.small') }, { v: 'md', label: t('set.medium') }, { v: 'lg', label: t('set.large') }]} />
          <label className="flex items-center justify-between pt-2 text-sm">
            {t('set.motion')}
            <Switch checked={prefs.reducedMotion} onCheckedChange={(reducedMotion) => setPrefs({ reducedMotion })} />
          </label>
        </Section>
        <Section title={t('set.notifs')}>
          {notifKeys.map((k) => (
            <label key={k} className="flex items-center justify-between text-sm">
              {t(`set.n.${k}`)}
              <Switch checked={prefs.notif[k]} onCheckedChange={(v) => setPrefs({ notif: { ...prefs.notif, [k]: v } })} />
            </label>
          ))}
          <p className="text-xs text-muted-foreground">{t('set.pushNote')}</p>
        </Section>
        <Section title={t('nav.profile')}>
          <button onClick={() => { onOpenChange(false); nav('/app/profile?edit=1'); }} className="flex w-full items-center gap-3 rounded-xl border border-border bg-background/50 px-3 py-3 text-sm hover:border-secondary">
            <UserRound className="h-4 w-4" /> {t('set.editProfile')} <ChevronRight className="ml-auto h-4 w-4" />
          </button>
        </Section>
        <Section title="Backend API Server">
          <div className="space-y-2">
            <Input value={apiUrl} onChange={(e) => setApiUrl(e.target.value)} placeholder="http://10.0.2.2:4000" className="h-10 rounded-xl text-xs" />
            <Button variant="outline" size="sm" className="rounded-full" onClick={() => { setCustomApiBase(apiUrl); toast.success('Server URL saved'); }}>
              <Server className="mr-1.5 h-3.5 w-3.5" /> Save Server URL
            </Button>
          </div>
        </Section>
        <Section title={t('set.password')}>
          <PasswordForm />
        </Section>
        <div className="pt-4">
          <Button variant="destructive" className="h-11 w-full rounded-full" onClick={onLogout}>
            <LogOut className="mr-2 h-4 w-4" /> {t('nav.logout')}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function PasswordForm() {
  const { t, changePassword } = useApp();
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const e: Record<string, string> = {};
    if (!cur) e.cur = t('err.required');
    if (!isStrongEnough(next)) e.next = t('err.pwMin');
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      await changePassword(cur, next);
      setCur('');
      setNext('');
      toast.success(t('set.pwUpdated'));
    } catch (err: any) {
      setErrors({ cur: err?.data?.error === 'err.wrongPw' ? t('err.wrongPw') : (err?.message || t('err.generic')) });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">{t('set.pwNote')}</p>
      <Field label={t('set.currentPw')} error={errors.cur}>
        <Input type="password" value={cur} onChange={(e) => setCur(e.target.value)} className="h-10 rounded-xl" />
      </Field>
      <Field label={t('auth.newPw')} error={errors.next}>
        <Input type="password" value={next} onChange={(e) => setNext(e.target.value)} className="h-10 rounded-xl" />
      </Field>
      <Button variant="outline" className="rounded-full" disabled={busy} onClick={submit}>{t('set.updatePw')}</Button>
    </div>
  );
}
