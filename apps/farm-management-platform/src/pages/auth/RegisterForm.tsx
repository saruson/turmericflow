import { useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, Eye, EyeOff, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Checkbox } from '@project/components/ui/checkbox';
import { cn } from '@project/components/lib/utils';
import Field from '../../components/Field';
import ProfileFields from '../../components/ProfileFields';
import RoleSelectField from './RoleSelectField';
import { isStrongEnough, passwordStrength } from '../../lib/auth';
import { applyDraft, draftFromUser, validateProfile, type ProfileDraft } from '../../lib/validate';
import type { Role } from '../../lib/types';
import { useApp } from '../../store/AppStore';

const STRENGTH = ['auth.s.weak', 'auth.s.fair', 'auth.s.good', 'auth.s.strong'];
const STRENGTH_COLOR = ['bg-destructive', 'bg-clay', 'bg-gold', 'bg-secondary'];

export default function RegisterForm({ role, setRole, onDone }: { role: Role; setRole: (r: Role) => void; onDone: (email: string) => void }) {
  const { t, users, registerAccount } = useApp();
  const [d, setD] = useState<ProfileDraft>(draftFromUser());
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [adminCode, setAdminCode] = useState('');
  const [show, setShow] = useState(false);
  const [terms, setTerms] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState(false);
  const strength = passwordStrength(pw);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validateProfile(d, users, t, undefined, role === 'farmer');
    if (role === 'expert' && !adminCode.trim()) errs.adminCode = 'Admin access code is required';
    if (!isStrongEnough(pw)) errs.pw = t('err.pwMin');
    if (pw !== pw2) errs.pw2 = t('err.pwMatch');
    if (!terms) errs.terms = t('err.terms');
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const data = applyDraft(d);
    setBusy(true);
    try {
      await registerAccount({ ...data, password: pw, role, ...(role === 'expert' ? { adminCode: adminCode.trim() } : {}) });
      setSuccess(true);
      toast.success(t('auth.regSuccess'));
      setTimeout(() => onDone(data.email), 900);
    } catch (err: any) {
      const code = err?.data?.error || err?.message;
      if (code === 'err.emailTaken') setErrors({ email: t('err.emailTaken') });
      else if (code === 'err.mobileTaken') setErrors({ mobile: t('err.mobileTaken') });
      else setErrors({ form: code || t('err.generic') });
    } finally {
      setBusy(false);
    }
  };

  if (success)
    return (
      <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="flex flex-col items-center py-12 text-center">
        <CheckCircle2 className="h-14 w-14 text-secondary" />
        <p className="mt-3 text-lg font-semibold">{t('auth.regSuccess')}</p>
      </motion.div>
    );

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <RoleSelectField role={role} setRole={setRole} />
      {role === 'expert' && (
        <Field label="Admin / Agri Dept Access Code" error={errors.adminCode}>
          <Input type="password" value={adminCode} onChange={(e) => setAdminCode(e.target.value)} placeholder="Enter Admin Access Code" className="h-11 rounded-xl bg-background/60" />
        </Field>
      )}
      <ProfileFields d={d} set={(p) => setD((c) => ({ ...c, ...p }))} errors={errors} farmer={role === 'farmer'} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('auth.password')} error={errors.pw}>
          <div className="relative">
            <Input type={show ? 'text' : 'password'} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" className="h-12 rounded-xl bg-background/60 pr-12" />
            <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? t('auth.hidePw') : t('auth.showPw')} className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-muted-foreground">
              {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </Field>
        <Field label={t('auth.confirmPw')} error={errors.pw2}>
          <Input type={show ? 'text' : 'password'} value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" className="h-12 rounded-xl bg-background/60" />
        </Field>
      </div>
      {pw && (
        <div className="flex items-center gap-3 text-xs">
          <div className="flex flex-1 gap-1">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className={cn('h-1.5 flex-1 rounded-full transition-colors', i <= strength ? STRENGTH_COLOR[strength] : 'bg-muted')} />
            ))}
          </div>
          <span className="text-muted-foreground">{t('auth.strength')}: {t(STRENGTH[strength])}</span>
        </div>
      )}
      <div>
        <label className="flex cursor-pointer items-start gap-2 text-sm">
          <Checkbox checked={terms} onCheckedChange={(v) => setTerms(v === true)} className="mt-0.5" />
          {t('auth.terms')}
        </label>
        {errors.terms && <p className="mt-1 text-xs font-medium text-destructive">{errors.terms}</p>}
      </div>
      {errors.form && <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive">{errors.form}</p>}
      <Button type="submit" disabled={busy} className="h-12 w-full rounded-full text-base">
        {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {t('auth.create')}
      </Button>
    </form>
  );
}
