import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import Field from '../../components/Field';
import { ROLES, type Role } from '../../lib/types';
import { ROLE_ICONS } from '../../lib/roles';
import { useApp } from '../../store/AppStore';

export default function RoleSelectField({ role, setRole }: { role: Role; setRole: (r: Role) => void }) {
  const { t } = useApp();
  return (
    <Field label={t('auth.role')}>
      <Select value={role} onValueChange={(v) => setRole(v as Role)}>
        <SelectTrigger className="h-11 rounded-xl bg-background/60">
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="rounded-xl">
          {ROLES.map((r) => {
            const Icon = ROLE_ICONS[r];
            return (
              <SelectItem key={r} value={r} className="rounded-lg">
                <span className="flex items-center gap-2">
                  <Icon className="h-4 w-4 text-secondary" /> {t(`role.${r}`)}
                </span>
              </SelectItem>
            );
          })}
        </SelectContent>
      </Select>
    </Field>
  );
}
