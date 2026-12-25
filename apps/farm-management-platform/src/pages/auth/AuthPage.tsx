import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Server, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { cn } from '@project/components/lib/utils';
import Logo from '../../components/Logo';
import LanguageMenu from '../../components/LanguageMenu';
import { Blobs } from '../Landing';
import LoginForm from './LoginForm';
import RegisterForm from './RegisterForm';
import { getDefaultApiBase, setCustomApiBase } from '../../api/client';
import { ROLES, type Role } from '../../lib/types';
import { useApp } from '../../store/AppStore';

export default function AuthPage() {
  const { t, user } = useApp();
  const [params, setParams] = useSearchParams();
  const initialRole = ROLES.includes(params.get('role') as Role) ? (params.get('role') as Role) : 'farmer';
  const [role, setRole] = useState<Role>(initialRole);
  const [mode, setMode] = useState<'login' | 'register'>(params.get('mode') === 'register' ? 'register' : 'login');
  const [prefill, setPrefill] = useState('');
  const [serverOpen, setServerOpen] = useState(false);
  const [serverUrl, setServerUrl] = useState(getDefaultApiBase());
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    setParams({ mode, role }, { replace: true });
  }, [mode, role, setParams]);

  if (user) return <Navigate to="/app" replace />;

  const testAndSaveServer = async () => {
    const clean = serverUrl.trim().replace(/\/+$/, '');
    if (!clean) {
      setCustomApiBase('');
      toast.success('Reset to default server URL');
      setServerOpen(false);
      return;
    }
    setTesting(true);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 45000);
    try {
      const res = await fetch(`${clean}/api/health`, { signal: controller.signal });
      const data = await res.json();
      if (data?.ok) {
        setCustomApiBase(clean);
        toast.success(`Connected to ${clean}`);
        setServerOpen(false);
      } else {
        toast.error('Server responded, but database is not ready');
      }
    } catch {
      setCustomApiBase(clean);
      toast.error(`Saved ${clean}, but could not reach it right now. Wait 30s if server is waking up.`);
    } finally {
      clearTimeout(timer);
      setTesting(false);
    }
  };

  return (
    <div className="tf-bg relative min-h-screen overflow-hidden">
      <Blobs />
      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-5 py-5 md:px-8">
        <Link to="/"><Logo /></Link>
        <div className="flex items-center gap-1.5">
          <Button type="button" variant="outline" size="sm" className="glass h-9 rounded-full px-3 text-xs" onClick={() => { setServerUrl(getDefaultApiBase()); setServerOpen(true); }}>
            <Server className="mr-1.5 h-3.5 w-3.5" /> Server
          </Button>
          <LanguageMenu />
        </div>
      </header>
      <main className="relative z-10 mx-auto max-w-lg px-5 pb-16 md:px-8">
        <div className="glass-strong rounded-[2rem] p-5 md:p-8">
          <Button asChild variant="ghost" size="sm" className="-ml-2 mb-2 rounded-full">
            <Link to={`/roles?mode=${mode}&role=${role}`}><ArrowLeft className="mr-1 h-4 w-4" /> {t('c.back')}</Link>
          </Button>
          <h1 className="text-2xl font-semibold md:text-3xl">{t('auth.title')}</h1>
          <p className="mb-6 mt-1 text-sm text-muted-foreground">{t('auth.subtitle')}</p>
          <div className="relative mb-6 grid grid-cols-2 rounded-full bg-muted p-1">
            {(['login', 'register'] as const).map((m) => (
              <button key={m} onClick={() => setMode(m)} className={cn('relative z-10 rounded-full py-2 text-sm font-medium transition-colors', mode === m ? 'text-primary-foreground' : 'text-muted-foreground')}>
                {mode === m && <motion.span layoutId="auth-tab" className="absolute inset-0 -z-10 rounded-full bg-primary shadow" transition={{ type: 'spring', stiffness: 400, damping: 34 }} />}
                {m === 'login' ? t('auth.loginTab') : t('auth.registerTab')}
              </button>
            ))}
          </div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={mode} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.2 }}>
              {mode === 'login' ? (
                <LoginForm role={role} setRole={setRole} initialIdentifier={prefill} />
              ) : (
                <RegisterForm role={role} setRole={setRole} onDone={(email) => { setPrefill(email); setMode('login'); }} />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      <Dialog open={serverOpen} onOpenChange={setServerOpen}>
        <DialogContent className="glass-strong rounded-3xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Backend Server URL</DialogTitle>
            <DialogDescription>
              Default 24/7 Cloud Server is https://turmericflow-api.onrender.com (first request may take ~30s to wake up).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Input value={serverUrl} onChange={(e) => setServerUrl(e.target.value)} placeholder="https://turmericflow-api.onrender.com" className="h-11 rounded-xl" />
          </div>
          <DialogFooter className="gap-2">
            <Button variant="ghost" className="rounded-full" onClick={() => setServerOpen(false)}>{t('c.cancel')}</Button>
            <Button className="rounded-full" disabled={testing} onClick={testAndSaveServer}>
              <CheckCircle2 className="mr-1.5 h-4 w-4" /> {testing ? 'Testing...' : 'Test & Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
