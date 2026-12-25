import { lazy, Suspense, useEffect, type ReactNode } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Toaster } from '@project/components/ui/sonner';
import { Skeleton } from '@project/components/ui/skeleton';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { AppProvider, useApp } from './store/AppStore';
import { FlowProvider } from './store/FlowStore';
import { initMobilePlatform } from './lib/native';
import Landing from './pages/Landing';
import RoleSelect from './pages/RoleSelect';
import AuthPage from './pages/auth/AuthPage';
import AppShell from './layout/AppShell';
import Overview from './pages/Overview';
import Profile from './pages/Profile';

const SoilPage = lazy(() => import('./pages/soil/SoilPage'));
const SoilWizard = lazy(() => import('./pages/soil/SoilWizard'));
const SoilResultPage = lazy(() => import('./pages/soil/SoilResultPage'));
const PrepPage = lazy(() => import('./pages/prep/PrepPage'));
const CultivationPage = lazy(() => import('./pages/farm/CultivationPage'));
const LotsPage = lazy(() => import('./pages/farm/LotsPage'));
const MonitorPage = lazy(() => import('./pages/farm/MonitorPage'));
const FinancePage = lazy(() => import('./pages/farm/FinancePage'));
const DiaryPage = lazy(() => import('./pages/farm/DiaryPage'));
const PricesPage = lazy(() => import('./pages/market/PricesPage'));

function FarmerOnly({ children }: { children: ReactNode }) {
  const { user, t } = useApp();
  if (user && user.role !== 'farmer') {
    setTimeout(() => toast.error(t('err.noAccess')), 0);
    return <Navigate to="/app" replace />;
  }
  return <>{children}</>;
}

function PublicOnly({ children }: { children: ReactNode }) {
  const { user } = useApp();
  return user ? <Navigate to="/app" replace /> : <>{children}</>;
}

function AndroidBackHandler() {
  const nav = useNavigate();
  const loc = useLocation();
  useEffect(() => {
    let cleanup: (() => void) | undefined;
    initMobilePlatform(() => {
      if (loc.pathname === '/' || loc.pathname === '/app') {
        if (Capacitor.isNativePlatform()) {
          CapApp.minimizeApp().catch(() => {});
        }
      } else {
        nav(-1);
      }
    }).then((fn) => {
      cleanup = fn;
    });
    return () => {
      cleanup?.();
    };
  }, [nav, loc.pathname]);
  return null;
}

export default function App() {
  return (
    <AppProvider>
      <FlowProvider>
        <HashRouter>
          <AndroidBackHandler />
          <Suspense fallback={<div className="p-8"><Skeleton className="h-64 w-full rounded-3xl" /></div>}>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/roles" element={<PublicOnly><RoleSelect /></PublicOnly>} />
              <Route path="/auth" element={<AuthPage />} />
              <Route path="/app" element={<AppShell />}>
                <Route index element={<Overview />} />
                <Route path="soil" element={<FarmerOnly><SoilPage /></FarmerOnly>} />
                <Route path="soil/new" element={<FarmerOnly><SoilWizard /></FarmerOnly>} />
                <Route path="soil/:id" element={<FarmerOnly><SoilResultPage /></FarmerOnly>} />
                <Route path="prep" element={<FarmerOnly><PrepPage /></FarmerOnly>} />
                <Route path="cultivation" element={<FarmerOnly><CultivationPage /></FarmerOnly>} />
                <Route path="diary" element={<FarmerOnly><DiaryPage /></FarmerOnly>} />
                <Route path="lots" element={<FarmerOnly><LotsPage /></FarmerOnly>} />
                <Route path="monitor" element={<FarmerOnly><MonitorPage /></FarmerOnly>} />
                <Route path="finance" element={<FarmerOnly><FinancePage /></FarmerOnly>} />
                <Route path="prices" element={<PricesPage />} />
                <Route path="profile" element={<Profile />} />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </HashRouter>
      </FlowProvider>
      <Toaster position="top-center" offset={48} richColors closeButton />
    </AppProvider>
  );
}
