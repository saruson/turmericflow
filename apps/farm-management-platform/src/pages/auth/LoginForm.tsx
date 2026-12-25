import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Checkbox } from '@project/components/ui/checkbox';
import Field from '../../components/Field';
import ForgotDialog from './ForgotDialog';
import RoleSelectField from './RoleSelectField';
import type { Role } from '../../lib/types';
import { useApp } from '../../store/AppStore';

export default function LoginForm({ role, setRole, initialIdentifier = '' }: { role: Role; setRole: (r: Role) => void; initialIdentifier?: string }) {
  const { t, loginWithCredentials } = useApp();
  const nav = useNavigate();
  const [identifier, setIdentifier] = useState(initialIdentifier);
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!identifier.trim()) errs.identifier = t('err.required');
    if (!password) errs.password = t('err.required');
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const user = await loginWithCredentials(identifier, password, role, remember);
      toast.success(t('auth.welcome', { name: user.name.split(' ')[0] }));
      nav('/app');
    } catch (err: any) {
      const code = err?.data?.error || err?.message;
      if (code === 'err.roleMismatch' && err?.data?.actualRole) {
        setErrors({ form: t('err.roleMismatch', { role: t(`role.${err.data.actualRole}`) }) });
      } else if (code === 'err.credentials') {
        setErrors({ form: t('err.credentials') });
      } else {
        setErrors({ form: code || t('err.generic') });
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <RoleSelectField role={role} setRole={setRole} />
      <Field label={t('auth.identifier')} htmlFor="identifier" error={errors.identifier}>
        <Input id="identifier" autoComplete="username" value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder={t('auth.identifierPh')} className="h-12 rounded-xl bg-background/60 text-base" />
      </Field>
      <Field label={t('auth.password')} htmlFor="password" error={errors.password}>
        <div className="relative">
          <Input id="password" type={show ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="h-12 rounded-xl bg-background/60 pr-12 text-base" />
          <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? t('auth.hidePw') : t('auth.showPw')} className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground">
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </Field>
      <div className="flex items-center justify-between text-sm">
        <label className="flex cursor-pointer items-center gap-2">
          <Checkbox checked={remember} onCheckedChange={(v) => setRemember(v === true)} />
          {t('auth.remember')}
        </label>
        <button type="button" onClick={() => setForgot(true)} className="font-medium text-secondary hover:underline">
          {t('auth.forgot')}
        </button>
      </div>
      {errors.form && <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive">{errors.form}</p>}
      <Button type="submit" disabled={busy} className="h-12 w-full rounded-full text-base">
        {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {t('auth.login')}
      </Button>
      <ForgotDialog open={forgot} onOpenChange={setForgot} />
    </form>
  );
}
