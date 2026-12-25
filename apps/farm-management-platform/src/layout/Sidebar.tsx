import { NavLink } from 'react-router-dom';
import { LayoutDashboard, FlaskConical, Shovel, Sprout, Package, UserRound, Settings, LogOut, TrendingUp, Activity, Wallet, NotebookPen } from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from '@project/components/lib/utils';
import Logo from '../components/Logo';
import { useApp } from '../store/AppStore';
import { useShell } from './ShellContext';

export default function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { t, user } = useApp();
  const { openSettings, askLogout } = useShell();
  const farmer = user?.role === 'farmer';
  const links = [
    { to: '/app', end: true, icon: LayoutDashboard, label: t('nav.overview') },
    { to: '/app/prices', end: false, icon: TrendingUp, label: t('nav.prices') },
    ...(farmer
      ? [
          { to: '/app/soil', end: false, icon: FlaskConical, label: t('nav.soil') },
          { to: '/app/prep', end: false, icon: Shovel, label: t('nav.prep') },
          { to: '/app/cultivation', end: false, icon: Sprout, label: t('nav.cultivation') },
          { to: '/app/monitor', end: false, icon: Activity, label: t('nav.monitor') },
          { to: '/app/diary', end: false, icon: NotebookPen, label: t('nav.diary') },
          { to: '/app/lots', end: false, icon: Package, label: t('nav.lots') },
          { to: '/app/finance', end: false, icon: Wallet, label: t('nav.finance') },
        ]
      : []),
    { to: '/app/profile', end: false, icon: UserRound, label: t('nav.profile') },
  ];
  const btn = 'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground';

  return (
    <div className="flex h-full flex-col bg-sidebar p-4 text-sidebar-foreground">
      <div className="mb-6 px-2 pt-1"><Logo light /></div>
      <nav className="flex-1 space-y-1 overflow-y-auto">
        {links.map(({ to, end, icon: Icon, label }) => (
          <NavLink key={to} to={to} end={end} onClick={onNavigate} className={({ isActive }) => cn(btn, 'relative', isActive && 'text-sidebar-primary-foreground hover:bg-transparent hover:text-sidebar-primary-foreground')}>
            {({ isActive }) => (
              <>
                {isActive && <motion.span layoutId="nav-active" className="absolute inset-0 rounded-xl bg-sidebar-primary" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />}
                <Icon className="relative h-4 w-4 shrink-0" />
                <span className="relative truncate">{label}</span>
              </>
            )}
          </NavLink>
        ))}
        <button className={btn} onClick={() => { onNavigate?.(); openSettings(); }}>
          <Settings className="h-4 w-4 shrink-0" /> {t('nav.settings')}
        </button>
      </nav>
      <div className="mt-4 rounded-2xl bg-sidebar-accent/60 p-3">
        <div className="truncate text-sm font-medium">{user?.name}</div>
        <div className="truncate text-xs text-sidebar-foreground/60">{user && t(`role.${user.role}`)}</div>
      </div>
      <button className={cn(btn, 'mt-2')} onClick={askLogout}>
        <LogOut className="h-4 w-4" /> {t('nav.logout')}
      </button>
    </div>
  );
}
