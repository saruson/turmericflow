import { useState } from 'react';
import { motion } from 'framer-motion';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { cn } from '@project/components/lib/utils';
import Logo from '../components/Logo';
import LanguageMenu from '../components/LanguageMenu';
import { fadeUp, stagger } from '../components/Motion';
import { Blobs } from './Landing';
import { ROLES, type Role } from '../lib/types';
import { ROLE_ICONS } from '../lib/roles';
import { useApp } from '../store/AppStore';

export default function RoleSelect() {
  const { t } = useApp();
  const [params] = useSearchParams();
  const mode = params.get('mode') === 'register' ? 'register' : 'login';
  const [role, setRole] = useState<Role>((params.get('role') as Role) || 'farmer');
  const nav = useNavigate();

  return (
    <div className="tf-bg relative min-h-screen overflow-hidden">
      <Blobs />
      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-5 py-5 md:px-8">
        <Link to="/"><Logo /></Link>
        <LanguageMenu />
      </header>
      <main className="relative z-10 mx-auto max-w-6xl px-5 pb-16 md:px-8">
        <Button asChild variant="ghost" size="sm" className="mb-4 rounded-full">
          <Link to="/"><ArrowLeft className="mr-1 h-4 w-4" /> {t('c.back')}</Link>
        </Button>
        <h1 className="text-3xl font-semibold md:text-4xl">{t('role.title')}</h1>
        <p className="mt-1 text-muted-foreground">{t('role.subtitle')}</p>

        <motion.div variants={stagger} initial="hidden" animate="show" className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4" role="radiogroup">
          {ROLES.map((r) => {
            const Icon = ROLE_ICONS[r];
            const active = r === role;
            return (
              <motion.button
                key={r}
                type="button"
                role="radio"
                aria-checked={active}
                variants={fadeUp}
                whileHover={{ y: -4 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => setRole(r)}
                onDoubleClick={() => nav(`/auth?mode=${mode}&role=${r}`)}
                className={cn(
                  'glass relative rounded-3xl p-4 text-left transition-colors md:p-5',
                  active ? 'ring-2 ring-primary dark:ring-accent' : 'hover:ring-1 hover:ring-secondary/50',
                )}
              >
                {active && (
                  <motion.span layoutId="role-check" className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground">
                    <Check className="h-3.5 w-3.5" />
                  </motion.span>
                )}
                <div className={cn('mb-3 flex h-11 w-11 items-center justify-center rounded-2xl transition-colors', active ? 'bg-primary text-primary-foreground' : 'bg-accent/25 text-clay')}>
                  <Icon className="h-5 w-5" />
                </div>
                <div className="font-semibold leading-tight">{t(`role.${r}`)}</div>
                <div className="mt-1 text-xs text-muted-foreground">{t(`role.${r}.d`)}</div>
              </motion.button>
            );
          })}
        </motion.div>

        <div className="mt-8 flex justify-end">
          <Button size="lg" className="group rounded-full px-7" onClick={() => nav(`/auth?mode=${mode}&role=${role}`)}>
            {t('role.continue', { role: t(`role.${role}`) })}
            <ArrowRight className="ml-1 h-4 w-4 transition-transform group-hover:translate-x-1" />
          </Button>
        </div>
      </main>
    </div>
  );
}
