import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import Field from '../../components/Field';
import { isStrongEnough } from '../../lib/auth';
import { useApp } from '../../store/AppStore';

export default function ForgotDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { t, resetPassword } = useApp();
  const [identifier, setIdentifier] = useState('');
  const [pw, setPw] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const errs: Record<string, string> = {};
    if (!identifier.trim()) errs.identifier = t('err.required');
    if (!isStrongEnough(pw)) errs.pw = t('err.pwMin');
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      await resetPassword(identifier.trim(), pw);
      toast.success(t('auth.resetDone'));
      setIdentifier('');
      setPw('');
      onOpenChange(false);
    } catch (err: any) {
      const code = err?.data?.error;
      setErrors({ identifier: code === 'err.notFound' ? t('err.notFound') : (err?.message || t('err.generic')) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="glass-strong rounded-3xl sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('auth.forgotTitle')}</DialogTitle>
          <DialogDescription>{t('auth.forgotDesc')}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <Field label={t('auth.identifier')} error={errors.identifier}>
            <Input value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder={t('auth.identifierPh')} className="h-11 rounded-xl" />
          </Field>
          <Field label={t('auth.newPw')} error={errors.pw}>
            <Input type="password" value={pw} onChange={(e) => setPw(e.target.value)} className="h-11 rounded-xl" />
          </Field>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="ghost" className="rounded-full" onClick={() => onOpenChange(false)}>{t('c.cancel')}</Button>
          <Button className="rounded-full" disabled={busy} onClick={submit}>{t('auth.reset')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
