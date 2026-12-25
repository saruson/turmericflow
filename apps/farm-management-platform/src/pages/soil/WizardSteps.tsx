import { Input } from '@project/components/ui/input';
import Field from '../../components/Field';
import Choice from '../../components/Choice';
import { SOIL_TYPES, type AssessmentInput } from '../../lib/types';
import { useApp } from '../../store/AppStore';

export interface StepProps {
  v: AssessmentInput;
  set: (p: Partial<AssessmentInput>) => void;
  errors: Record<string, string>;
}
const ic = 'h-11 rounded-xl bg-background/60';

export function FarmStep({ v, set, errors }: StepProps) {
  const { t } = useApp();
  return (
    <div className="space-y-4">
      <Field label={t('auth.farmName')} error={errors.farmName}>
        <Input value={v.farmName} onChange={(e) => set({ farmName: e.target.value })} placeholder="Green Valley Farm" className={ic} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={t('auth.state')} error={errors.state}><Input value={v.state} onChange={(e) => set({ state: e.target.value })} className={ic} /></Field>
        <Field label={t('auth.district')} error={errors.district}><Input value={v.district} onChange={(e) => set({ district: e.target.value })} className={ic} /></Field>
        <Field label={t('auth.village')} error={errors.village}><Input value={v.village} onChange={(e) => set({ village: e.target.value })} className={ic} /></Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('auth.landArea')} error={errors.landArea}>
          <Input inputMode="decimal" value={v.landArea} onChange={(e) => set({ landArea: e.target.value })} placeholder="2.5" className={ic} />
        </Field>
        <Field label={t('soil.unit')}>
          <Choice value={v.unit} onChange={(unit) => set({ unit })} cols="grid-cols-2" options={[{ v: 'acre', label: t('c.acre') }, { v: 'hectare', label: t('c.hectare') }]} />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('soil.lat')} optional error={errors.lat}><Input inputMode="decimal" value={v.lat} onChange={(e) => set({ lat: e.target.value })} placeholder="11.34" className={ic} /></Field>
        <Field label={t('soil.lng')} optional error={errors.lng}><Input inputMode="decimal" value={v.lng} onChange={(e) => set({ lng: e.target.value })} placeholder="77.72" className={ic} /></Field>
      </div>
    </div>
  );
}

const MEASURES: { k: keyof AssessmentInput; label: string; tip: string; ph: string }[] = [
  { k: 'ph', label: 'soil.ph', tip: 'soil.phTip', ph: '6.5' },
  { k: 'nitrogen', label: 'soil.n', tip: 'soil.npkTip', ph: '300' },
  { k: 'phosphorus', label: 'soil.p', tip: 'soil.npkTip', ph: '20' },
  { k: 'potassium', label: 'soil.k', tip: 'soil.npkTip', ph: '150' },
  { k: 'organicCarbon', label: 'soil.oc', tip: 'soil.ocTip', ph: '0.6' },
  { k: 'electricalConductivity', label: 'soil.ec', tip: 'soil.ecTip', ph: '0.4' },
  { k: 'moisture', label: 'soil.moisture', tip: 'soil.moistureTip', ph: '25' },
];

export function SoilStep({ v, set, errors }: StepProps) {
  const { t } = useApp();
  return (
    <div className="space-y-5">
      <Field label={t('soil.type')} error={errors.soilType}>
        <Choice value={v.soilType} onChange={(soilType) => set({ soilType })} cols="grid-cols-2 sm:grid-cols-4" options={SOIL_TYPES.map((s) => ({ v: s, label: t(`soil.t.${s}`) }))} />
      </Field>
      <div>
        <div className="text-sm font-semibold">{t('soil.measurements')} <span className="font-normal text-muted-foreground">({t('c.optional')})</span></div>
        <p className="mb-3 text-xs text-muted-foreground">{t('soil.measureHint')}</p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {MEASURES.map((m) => (
            <Field key={m.k} label={t(m.label)} tip={t(m.tip)} optional error={errors[m.k]}>
              <Input inputMode="decimal" value={v[m.k] as string} onChange={(e) => set({ [m.k]: e.target.value } as Partial<AssessmentInput>)} placeholder={m.ph} className={ic} />
            </Field>
          ))}
        </div>
      </div>
      <Field label={t('soil.soilDrainage')} optional>
        <Choice value={v.soilDrainage} onChange={(soilDrainage) => set({ soilDrainage })} options={(['good', 'moderate', 'poor'] as const).map((l) => ({ v: l, label: t(`soil.l.${l}`) }))} />
      </Field>
    </div>
  );
}

export function WaterStep({ v, set, errors }: StepProps) {
  const { t } = useApp();
  return (
    <div className="space-y-5">
      <Field label={t('soil.irrigation')} error={errors.irrigation}>
        <Choice value={v.irrigation} onChange={(irrigation) => set({ irrigation })} options={(['yes', 'partial', 'no'] as const).map((l) => ({ v: l, label: t(`soil.i.${l}`) }))} />
      </Field>
      <Field label={t('soil.source')} optional>
        <Choice value={v.waterSource} onChange={(waterSource) => set({ waterSource })} options={(['borewell', 'canal', 'river', 'pond', 'rainfed', 'other'] as const).map((l) => ({ v: l, label: t(`soil.w.${l}`) }))} />
      </Field>
      <Field label={t('soil.fieldDrainage')} error={errors.drainage}>
        <Choice value={v.drainage} onChange={(drainage) => set({ drainage })} options={(['good', 'moderate', 'poor'] as const).map((l) => ({ v: l, label: t(`soil.l.${l}`) }))} />
      </Field>
      <div className="grid gap-5 md:grid-cols-2">
        <Field label={t('soil.rainfall')} optional>
          <Choice value={v.rainfall} onChange={(rainfall) => set({ rainfall })} cols="grid-cols-1 sm:grid-cols-2" options={(['low', 'moderate', 'high', 'unknown'] as const).map((l) => ({ v: l, label: t(`soil.r.${l}`) }))} />
        </Field>
        <Field label={t('soil.temp')} optional>
          <Choice value={v.temperature} onChange={(temperature) => set({ temperature })} cols="grid-cols-1 sm:grid-cols-2" options={(['cool', 'warm', 'hot', 'unknown'] as const).map((l) => ({ v: l, label: t(`soil.tp.${l}`) }))} />
        </Field>
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        <Field label={t('soil.prevCrop')} optional>
          <Input value={v.previousCrop} onChange={(e) => set({ previousCrop: e.target.value })} placeholder={t('soil.prevCropPh')} className={ic} />
        </Field>
        <Field label={t('soil.season')} optional>
          <Choice value={v.season} onChange={(season) => set({ season })} options={(['aprJun', 'julSep', 'other'] as const).map((l) => ({ v: l, label: t(`soil.s.${l}`) }))} />
        </Field>
      </div>
    </div>
  );
}
