import { useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Info, ShieldAlert, ArrowRight, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { DEMO_PASSWORD, DEMO_USERS } from '../../lib/auth';
import { ROLE_ICONS } from '../../lib/roles';
import { useApp } from '../../store/AppStore';
import { fadeUp, stagger } from '../../components/Motion';

export default function DemoAccounts() {
  const { t, loginDemo } = useApp();
  const nav = useNavigate();
  const [busyEmail, setBusyEmail] = useState<string | null>(null);

  const go = async (email: string, role: typeof DEMO_USERS[number]['role']) => {
    setBusyEmail(email);
    try {
      const u = await loginDemo(email, role);
      toast.success(t('auth.welcome', { name: u.name.split(' ')[0] }));
      nav('/app');
    } catch (err: any) {
      const code = err?.data?.error || err?.message;
      const msg = typeof code === 'string' && code.startsWith('err.') ? t(code) : code;
      toast.error(msg || t('err.generic'));
    } finally {
      setBusyEmail(null);
    }
  };

  return (
    <div className="glass rounded-3xl p-5 md:p-6">
      <div className="flex items-center gap-2">
        <Info className="h-4 w-4 text-clay" />
        <h2 className="font-semibold">{t('auth.demoTitle')}</h2>
        <span className="ml-auto rounded-full bg-accent/30 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-clay">{t('c.demo')}</span>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{t('auth.demoNote', { pw: DEMO_PASSWORD })}</p>
      <motion.div variants={stagger} initial="hidden" animate="show" className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {DEMO_USERS.map((d) => {
          const Icon = ROLE_ICONS[d.role];
          const busy = busyEmail === d.email;
          return (
            <motion.button
              key={d.email}
              variants={fadeUp}
              whileTap={{ scale: 0.97 }}
              disabled={Boolean(busyEmail)}
              onClick={() => go(d.email, d.role)}
              className="group flex min-h-[56px] items-center gap-3 rounded-2xl border border-border/60 bg-background/50 p-3 text-left transition-colors hover:border-secondary/60 hover:bg-background/80"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary dark:bg-accent/15 dark:text-accent">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Icon className="h-4 w-4" />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">{t(`role.${d.role}`)}</div>
                <div className="truncate text-[11px] text-muted-foreground">{d.email}</div>
              </div>
              <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
            </motion.button>
          );
        })}
      </motion.div>
      <p className="mt-4 flex items-start gap-2 text-[11px] text-muted-foreground">
        <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {t('auth.demoSecurity')}
      </p>
    </div>
  );
}
