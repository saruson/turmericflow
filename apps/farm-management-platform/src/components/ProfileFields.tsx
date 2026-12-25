import { Input } from '@project/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import Field from './Field';
import type { ProfileDraft } from '../lib/validate';
import { INDIAN_STATES, STATE_DISTRICTS } from '../lib/indiaLocations';
import { useApp } from '../store/AppStore';

interface Props {
  d: ProfileDraft;
  set: (patch: Partial<ProfileDraft>) => void;
  errors: Record<string, string>;
  farmer: boolean;
}

const inputCls = 'h-11 rounded-xl bg-background/60';

export default function ProfileFields({ d, set, errors, farmer }: Props) {
  const { t } = useApp();
  return (
    <div className="space-y-4">
      <Field label={t('auth.fullName')} error={errors.name}>
        <Input value={d.name} onChange={(e) => set({ name: e.target.value })} placeholder={t('auth.fullNamePh')} className={inputCls} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('auth.email')} error={errors.email}>
          <Input type="email" value={d.email} onChange={(e) => set({ email: e.target.value })} placeholder="you@example.com" className={inputCls} />
        </Field>
        <Field label={t('auth.mobile')} error={errors.mobile}>
          <Input inputMode="numeric" value={d.mobile} onChange={(e) => set({ mobile: e.target.value })} placeholder={t('auth.mobilePh')} className={inputCls} />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={t('auth.state')} error={errors.state}>
          <Select value={d.state || ''} onValueChange={(v) => set({ state: v, district: '' })}>
            <SelectTrigger className={inputCls}><SelectValue placeholder="Select State" /></SelectTrigger>
            <SelectContent className="max-h-64">
              {INDIAN_STATES.map((st) => (
                <SelectItem key={st} value={st}>{st}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label={t('auth.district')} error={errors.district}>
          {STATE_DISTRICTS[d.state]?.length ? (
            <Select value={d.district || ''} onValueChange={(v) => set({ district: v })}>
              <SelectTrigger className={inputCls}><SelectValue placeholder="Select District" /></SelectTrigger>
              <SelectContent className="max-h-64">
                {STATE_DISTRICTS[d.state].map((dist) => (
                  <SelectItem key={dist} value={dist}>{dist}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <Input value={d.district} onChange={(e) => set({ district: e.target.value })} placeholder="Enter District" className={inputCls} />
          )}
        </Field>
        <Field label={t('auth.village')} error={errors.village}>
          <Input value={d.village} onChange={(e) => set({ village: e.target.value })} placeholder="Bhavani" className={inputCls} />
        </Field>
      </div>
      {farmer && (
        <div className="rounded-2xl border border-accent/40 bg-accent/10 p-4">
          <div className="mb-3 text-sm font-semibold">{t('auth.farmDetails')} <span className="font-normal text-muted-foreground">({t('c.optional')})</span></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('auth.farmName')} className="sm:col-span-2">
              <Input value={d.farmName} onChange={(e) => set({ farmName: e.target.value })} placeholder="Green Valley Farm" className={inputCls} />
            </Field>
            <Field label={t('auth.landArea')} error={errors.landArea}>
              <div className="flex gap-2">
                <Input inputMode="decimal" value={d.landArea} onChange={(e) => set({ landArea: e.target.value })} placeholder="2.5" className={inputCls} />
                <Select value={d.landUnit} onValueChange={(v) => set({ landUnit: v as 'acre' | 'hectare' })}>
                  <SelectTrigger className="h-11 w-32 rounded-xl bg-background/60"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="acre">{t('c.acre')}</SelectItem>
                    <SelectItem value="hectare">{t('c.hectare')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </Field>
            <Field label={t('auth.experience')} error={errors.experience}>
              <Input inputMode="numeric" value={d.experience} onChange={(e) => set({ experience: e.target.value })} placeholder="10" className={inputCls} />
            </Field>
          </div>
        </div>
      )}
    </div>
  );
}
