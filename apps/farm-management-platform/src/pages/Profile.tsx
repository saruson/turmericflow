import { useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Camera, Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@project/components/ui/avatar';
import { PageHeader } from '../components/Motion';
import ProfileFields from '../components/ProfileFields';
import { applyDraft, draftFromUser, validateProfile } from '../lib/validate';
import { fmtDate, initials } from '../lib/format';
import { ROLE_ICONS } from '../lib/roles';
import { capturePhotoAsFile, isNativeAndroid } from '../lib/native';
import { resolveMediaUrl } from '../api/client';
import { useApp } from '../store/AppStore';

export default function Profile() {
  const { t, user, users, updateUserProfile, uploadUserPhoto, locale } = useApp();
  const [params, setParams] = useSearchParams();
  const editing = params.get('edit') === '1';
  const [d, setD] = useState(() => draftFromUser(user ?? undefined));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const fileRef = useRef<HTMLInputElement>(null);
  if (!user) return null;
  const farmer = user.role === 'farmer';
  const RoleIcon = ROLE_ICONS[user.role];

  const startEdit = () => { setD(draftFromUser(user)); setErrors({}); setParams({ edit: '1' }); };
  const save = async () => {
    const e = validateProfile(d, users, t, user.id, farmer);
    setErrors(e);
    if (Object.keys(e).length) return;
    const data = applyDraft(d);
    try {
      await updateUserProfile({ ...data, ...(farmer ? {} : { farmName: undefined, landArea: undefined, experience: undefined }) });
      setParams({});
      toast.success(t('pf.updated'));
    } catch (err: any) {
      toast.error(err?.message || t('err.generic'));
    }
  };

  const handleFile = async (f: File) => {
    if (!f.type.startsWith('image/')) return toast.error(t('pf.photoError'));
    try {
      await uploadUserPhoto(f);
      toast.success(t('pf.updated'));
    } catch {
      toast.error(t('err.generic'));
    }
  };

  const onPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (f) await handleFile(f);
  };

  const pickOrCapture = async () => {
    if (isNativeAndroid()) {
      try {
        const f = await capturePhotoAsFile('camera');
        if (f) { await handleFile(f); return; }
      } catch { /* fallback to picker */ }
    }
    fileRef.current?.click();
  };

  const np = t('c.notProvided');
  const rows: [string, string][] = [
    [t('auth.email'), user.email],
    [t('auth.mobile'), user.mobile || np],
    [t('auth.role'), t(`role.${user.role}`)],
    [t('auth.state'), user.state || np],
    [t('auth.district'), user.district || np],
    [t('auth.village'), user.village || np],
    ...(farmer
      ? ([
          [t('auth.farmName'), user.farmName || np],
          [t('auth.landArea'), user.landArea ? `${user.landArea} ${t(`c.${user.landUnit ?? 'acre'}`)}` : np],
          [t('auth.experience'), user.experience != null ? `${user.experience} ${t('c.years')}` : np],
        ] as [string, string][])
      : []),
  ];

  return (
    <div>
      <PageHeader title={t('pf.title')} />
      <div className="grid gap-4 lg:grid-cols-3">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="glass flex flex-col items-center rounded-[2rem] p-6 text-center">
          <div className="relative">
            <Avatar className="h-28 w-28 ring-4 ring-accent/40">
              {user.photo && <AvatarImage src={resolveMediaUrl(user.photo)} alt={user.name} />}
              <AvatarFallback className="bg-primary text-2xl font-semibold text-primary-foreground">{initials(user.name)}</AvatarFallback>
            </Avatar>
            <button onClick={pickOrCapture} className="absolute bottom-0 right-0 flex h-9 w-9 items-center justify-center rounded-full bg-accent text-accent-foreground shadow-lg transition-transform hover:scale-110" aria-label={t('pf.changePhoto')}>
              <Camera className="h-4 w-4" />
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onPhoto} />
          </div>
          <h2 className="mt-4 text-xl font-semibold">{user.name}</h2>
          <span className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-secondary/15 px-3 py-1 text-xs font-medium text-secondary"><RoleIcon className="h-3.5 w-3.5" />{t(`role.${user.role}`)}</span>
          <p className="mt-2 text-xs text-muted-foreground">{t('pf.memberSince', { date: fmtDate(user.createdAt, locale) })}</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Button variant="outline" size="sm" className="rounded-full bg-background/50" onClick={() => fileRef.current?.click()}><Camera className="mr-1 h-3.5 w-3.5" />{t('pf.changePhoto')}</Button>
            {user.photo && <Button variant="ghost" size="sm" className="rounded-full text-destructive" onClick={() => updateUserProfile({ photo: null as any })}><Trash2 className="mr-1 h-3.5 w-3.5" />{t('pf.removePhoto')}</Button>}
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="glass rounded-[2rem] p-5 md:p-7 lg:col-span-2">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="font-semibold">{t('pf.details')}</h2>
            {!editing && <Button size="sm" className="rounded-full" onClick={startEdit}><Pencil className="mr-1 h-3.5 w-3.5" />{t('c.edit')}</Button>}
          </div>
          {editing ? (
            <>
              <ProfileFields d={d} set={(p) => setD((c) => ({ ...c, ...p }))} errors={errors} farmer={farmer} />
              <div className="mt-6 flex justify-end gap-2">
                <Button variant="ghost" className="rounded-full" onClick={() => setParams({})}>{t('c.cancel')}</Button>
                <Button className="rounded-full" onClick={save}>{t('c.save')}</Button>
              </div>
            </>
          ) : (
            <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
              {rows.map(([k, v]) => (
                <div key={k} className="rounded-2xl bg-background/40 px-4 py-3">
                  <dt className="text-xs text-muted-foreground">{k}</dt>
                  <dd className="mt-0.5 break-words text-sm font-medium">{v}</dd>
                </div>
              ))}
            </dl>
          )}
        </motion.div>
      </div>
    </div>
  );
}
