import { lazy, Suspense, useMemo, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Menu, Moon, Settings, Sun, Wifi, WifiOff, RefreshCw, LayoutDashboard, FlaskConical, Sprout, Activity, Package, TrendingUp, UserRound } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { Sheet, SheetContent, SheetTitle } from '@project/components/ui/sheet';
import { Avatar, AvatarFallback, AvatarImage } from '@project/components/ui/avatar';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@project/components/ui/alert-dialog';
import { Skeleton } from '@project/components/ui/skeleton';
import { cn } from '@project/components/lib/utils';
import Sidebar from './Sidebar';
import Notifications from './Notifications';
import SettingsDrawer from './SettingsDrawer';
import Logo from '../components/Logo';
import LanguageMenu from '../components/LanguageMenu';
import { ShellCtx } from './ShellContext';
import { initials } from '../lib/format';
import { resolveMediaUrl } from '../api/client';
import { useApp } from '../store/AppStore';

const Assistant = lazy(() => import('../pages/soil/Assistant'));

export default function AppShell() {
  const { user, t, prefs, setPrefs, logout, online, pendingSync, syncNow } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const loc = useLocation();
  const nav = useNavigate();
  const api = useMemo(() => ({ openSettings: () => setSettingsOpen(true), askLogout: () => setLogoutOpen(true) }), []);

  if (!user) return <Navigate to="/auth" replace />;
  const isDark = prefs.theme === 'dark' || (prefs.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  const isFarmer = user.role === 'farmer';

  const doLogout = () => {
    setLogoutOpen(false);
    setSettingsOpen(false);
    logout();
    toast(t('auth.loggedOut'));
    nav('/');
  };

  const bottomTabs = isFarmer
    ? [
        { to: '/app', end: true, icon: LayoutDashboard, label: t('nav.overview').split(' ')[0] },
        { to: '/app/soil', end: false, icon: FlaskConical, label: t('land.j.soil') },
        { to: '/app/cultivation', end: false, icon: Sprout, label: t('nav.cultivation') },
        { to: '/app/monitor', end: false, icon: Activity, label: t('nav.monitor').split(' ')[0] },
        { to: '/app/lots', end: false, icon: Package, label: t('land.j.market') },
      ]
    : [
        { to: '/app', end: true, icon: LayoutDashboard, label: t('nav.overview').split(' ')[0] },
        { to: '/app/prices', end: false, icon: TrendingUp, label: t('nav.prices') },
        { to: '/app/profile', end: false, icon: UserRound, label: t('nav.profile') },
      ];

  return (
    <ShellCtx.Provider value={api}>
      <div className="tf-bg min-h-screen">
        <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">
          <Sidebar />
        </aside>
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetContent side="left" className="w-72 border-0 p-0">
            <SheetTitle className="sr-only">{t('nav.menu')}</SheetTitle>
            <Sidebar onNavigate={() => setMobileOpen(false)} />
          </SheetContent>
        </Sheet>

        <div className="lg:pl-64 print:pl-0">
          <header className="no-print sticky top-0 z-20 border-b border-border/50 bg-background/75 backdrop-blur-md">
            <div className="flex h-16 items-center gap-2 px-3 md:px-8">
              <Button variant="ghost" size="icon" className="rounded-full lg:hidden" onClick={() => setMobileOpen(true)} aria-label={t('nav.menu')}>
                <Menu className="h-5 w-5" />
              </Button>
              <Link to="/app" className="lg:hidden"><Logo /></Link>

              <button
                type="button"
                onClick={() => online && pendingSync > 0 && syncNow()}
                className={cn(
                  'ml-2 hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium sm:inline-flex',
                  online ? 'bg-secondary/15 text-secondary' : 'bg-accent/25 text-clay',
                )}
              >
                {online ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
                <span>{online ? t('offline.online') : t('offline.offline')}</span>
                {pendingSync > 0 && (
                  <span className="ml-1 inline-flex items-center gap-1 rounded-full bg-primary px-1.5 py-0.5 text-[10px] text-primary-foreground">
                    <RefreshCw className="h-2.5 w-2.5" /> {pendingSync}
                  </span>
                )}
              </button>

              <div className="ml-auto flex items-center gap-0.5 sm:gap-1">
                <div className="hidden sm:block"><LanguageMenu /></div>
                <div className="sm:hidden"><LanguageMenu compact /></div>
                <Notifications />
                <Button variant="ghost" size="icon" className="rounded-full" onClick={() => setSettingsOpen(true)} aria-label={t('nav.settings')}>
                  <Settings className="h-[18px] w-[18px]" />
                </Button>
                <Button variant="ghost" size="icon" className="rounded-full" aria-label={t('nav.toggleTheme')} onClick={() => setPrefs({ theme: isDark ? 'light' : 'dark' })}>
                  <motion.span key={prefs.theme + String(isDark)} initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }}>
                    {isDark ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
                  </motion.span>
                </Button>
                <Link to="/app/profile" className="ml-1 rounded-full ring-2 ring-transparent transition hover:ring-accent" aria-label={t('nav.profile')}>
                  <Avatar className="h-9 w-9">
                    {user.photo && <AvatarImage src={resolveMediaUrl(user.photo)} alt={user.name} />}
                    <AvatarFallback className="bg-primary text-xs font-semibold text-primary-foreground">{initials(user.name)}</AvatarFallback>
                  </Avatar>
                </Link>
              </div>
            </div>
            {(!online || pendingSync > 0) && (
              <div className="flex items-center justify-between border-t border-border/40 bg-accent/15 px-4 py-1.5 text-xs sm:hidden">
                <span className="flex items-center gap-1.5 text-clay">
                  {online ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
                  {online ? `${pendingSync} pending` : t('offline.offline')}
                </span>
                {online && pendingSync > 0 && (
                  <button type="button" onClick={syncNow} className="font-semibold text-primary underline">{t('offline.syncNow')}</button>
                )}
              </div>
            )}
          </header>

          <main className="mx-auto max-w-7xl px-3 pb-24 pt-5 md:px-8 md:py-8 lg:pb-10">
            <motion.div key={loc.pathname} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: 'easeOut' }}>
              <Suspense fallback={<Skeleton className="h-64 w-full rounded-3xl" />}>
                <Outlet />
              </Suspense>
            </motion.div>
          </main>
        </div>

        {/* Mobile Bottom Navigation Bar for Android phones */}
        <nav aria-label="Mobile navigation" className="no-print glass-strong fixed inset-x-0 bottom-0 z-30 border-t border-border/60 pb-[env(safe-area-inset-bottom)] lg:hidden">
          <div className="grid h-16" style={{ gridTemplateColumns: `repeat(${bottomTabs.length}, minmax(0, 1fr))` }}>
            {bottomTabs.map(({ to, end, icon: Icon, label }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  cn(
                    'flex flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium transition-colors',
                    isActive ? 'text-primary dark:text-accent' : 'text-muted-foreground',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <div className={cn('flex h-8 w-12 items-center justify-center rounded-full transition-colors', isActive && 'bg-primary/15 dark:bg-accent/20')}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <span className="max-w-full truncate">{label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </div>
        </nav>

        <Suspense fallback={null}>
          <Assistant />
        </Suspense>

        <SettingsDrawer open={settingsOpen} onOpenChange={setSettingsOpen} onLogout={() => setLogoutOpen(true)} />
        <AlertDialog open={logoutOpen} onOpenChange={setLogoutOpen}>
          <AlertDialogContent className="glass-strong rounded-3xl">
            <AlertDialogHeader>
              <AlertDialogTitle>{t('set.logoutConfirm')}</AlertDialogTitle>
              <AlertDialogDescription>{t('auth.demoSecurity')}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel className="rounded-full">{t('c.cancel')}</AlertDialogCancel>
              <AlertDialogAction className="rounded-full bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={doLogout}>{t('nav.logout')}</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </ShellCtx.Provider>
  );
}
