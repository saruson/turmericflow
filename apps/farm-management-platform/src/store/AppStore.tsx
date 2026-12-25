import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { MotionConfig } from 'framer-motion';
import { toast } from 'sonner';
import { apiFetch, getAuthToken, setAuthToken } from '../api/client';
import { read, write, remove, isArray, isObject, uid, todayISO, addDays } from '../lib/storage';
import { DEMO_USERS } from '../lib/auth';
import { notifyNative, prefSet, subscribeNetwork } from '../lib/native';
import { flushSyncQueue, getSyncQueue } from '../lib/offline';
import { makeT, LOCALES, type TFn } from '../i18n';
import type { AppNotification, Assessment, Expense, Lang, NotifType, Prefs, Role, Task, User } from '../lib/types';

const DEFAULT_PREFS: Prefs = {
  lang: 'en',
  theme: 'light',
  reducedMotion: false,
  textSize: 'md',
  notif: { assessment: true, tasks: true, checklist: true, profile: true },
};

function loadPrefs(): Prefs {
  const p = read<Partial<Prefs>>('prefs', {}, isObject);
  return { ...DEFAULT_PREFS, ...p, notif: { ...DEFAULT_PREFS.notif, ...(p.notif ?? {}) } };
}

const NOTIF_PREF: Partial<Record<NotifType, keyof Prefs['notif']>> = {
  assessment: 'assessment',
  taskDue: 'tasks',
  checklist: 'checklist',
  profile: 'profile',
};

function useStoredList<T>(key: string, init?: () => T[]) {
  const [v, setV] = useState<T[]>(() => {
    const existing = read<T[] | null>(key, null, isArray);
    return existing ?? (init ? init() : []);
  });
  useEffect(() => write(key, v), [key, v]);
  return [v, setV] as const;
}

function useStore() {
  const [user, setUserState] = useState<User | null>(() => read<User | null>('currentUser', null, isObject));
  const [authReady, setAuthReady] = useState(false);
  const [users, setUsers] = useStoredList<User>('users', () => DEMO_USERS);
  const [assessments, setAssessmentsState] = useStoredList<Assessment>('assessments');
  const [tasks, setTasksState] = useStoredList<Task>('tasks');
  const [expenses, setExpensesState] = useStoredList<Expense>('expenses');
  const [notifications, setNotificationsState] = useStoredList<AppNotification>('notifications');
  const [prefs, setPrefsState] = useState<Prefs>(loadPrefs);
  const [online, setOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [pendingSync, setPendingSync] = useState<number>(() => getSyncQueue().length);
  const syncedOnMount = useRef(false);

  useEffect(() => {
    write('prefs', prefs);
    prefSet('prefs', prefs);
  }, [prefs]);

  useEffect(() => {
    if (user) write('currentUser', user);
    else remove('currentUser');
  }, [user]);

  // Monitor network + auto-flush offline queue when returning online
  useEffect(() => {
    return subscribeNetwork((isOnline) => {
      setOnline(isOnline);
      if (isOnline && getAuthToken()) {
        flushSyncQueue()
          .then(({ synced, remaining }) => {
            setPendingSync(remaining);
            if (synced > 0) toast.success(`Synced ${synced} offline record(s) to server`);
          })
          .catch(() => {});
      }
    });
  }, []);

  const refreshPendingSync = useCallback(() => {
    setPendingSync(getSyncQueue().length);
  }, []);

  const syncNow = useCallback(async () => {
    if (!online) return;
    try {
      const { synced, remaining } = await flushSyncQueue();
      setPendingSync(remaining);
      if (synced > 0) toast.success(`Synced ${synced} offline record(s)`);
    } catch {
      toast.error('Could not sync offline records yet.');
    }
  }, [online]);

  const loadUserData = useCallback(async (u: User) => {
    if (!getAuthToken()) return;
    try {
      const notifsRes = await apiFetch<{ notifications: AppNotification[] }>('/api/notifications');
      setNotificationsState(notifsRes.notifications);
    } catch { /* keep offline cache */ }

    if (u.role === 'farmer') {
      try {
        const [soilRes, taskRes, finRes] = await Promise.all([
          apiFetch<{ assessments: Assessment[] }>('/api/farmer/soil'),
          apiFetch<{ tasks: Task[] }>('/api/farmer/tasks'),
          apiFetch<{ records: any[] }>('/api/farmer/finance'),
        ]);
        setAssessmentsState(soilRes.assessments);
        setTasksState(taskRes.tasks);
        const prepExp: Expense[] = (finRes.records || [])
          .filter((r) => r.record_type === 'expense' && ['labour', 'clearing', 'ploughing', 'manure', 'testing', 'drainage', 'other'].includes(r.category))
          .map((r) => ({
            id: r.id,
            userId: r.user_id,
            date: String(r.record_date).slice(0, 10),
            category: r.category,
            amount: Number(r.amount),
            note: r.note || '',
          }));
        setExpensesState(prepExp);
      } catch { /* keep offline cache */ }
    }
  }, [setAssessmentsState, setExpensesState, setNotificationsState, setTasksState]);

  // Restore session from JWT on app boot
  useEffect(() => {
    if (syncedOnMount.current) return;
    syncedOnMount.current = true;
    const token = getAuthToken();
    if (!token) {
      setAuthReady(true);
      return;
    }
    apiFetch<{ user: User }>('/api/auth/me')
      .then((res) => {
        setUserState(res.user);
        if (res.user.lang) setPrefsState((cur) => ({ ...cur, lang: res.user.lang as Lang }));
        return loadUserData(res.user);
      })
      .catch((err) => {
        if (err?.status === 401) {
          setAuthToken(null);
          setUserState(null);
        }
      })
      .finally(() => setAuthReady(true));
  }, [loadUserData]);

  const t: TFn = useMemo(() => makeT(prefs.lang), [prefs.lang]);
  const locale = LOCALES[prefs.lang];

  const notify = useCallback(
    (userId: string, type: NotifType, vars?: Record<string, string>, dedupe?: string, title?: string, customBody?: string) => {
      const prefKey = NOTIF_PREF[type];
      if (prefKey && !prefs.notif[prefKey]) return;
      const newNotif: AppNotification = {
        id: uid(),
        userId,
        type,
        title,
        body: customBody,
        vars,
        dedupe,
        read: false,
        createdAt: new Date().toISOString(),
      };
      setNotificationsState((list) => {
        if (dedupe && list.some((n) => n.userId === userId && n.dedupe === dedupe)) return list;
        return [newNotif, ...list].slice(0, 100);
      });
      if (getAuthToken() && online) {
        apiFetch('/api/notifications', {
          method: 'POST',
          body: JSON.stringify({ type, title, body: customBody, vars, dedupe }),
        }).catch(() => {});
      }
      if (title || customBody) {
        notifyNative(title || 'TurmericFlow', customBody || '');
      }
    },
    [online, prefs.notif, setNotificationsState],
  );

  const completeSession = useCallback(
    async (u: User, token: string, remember: boolean) => {
      setAuthToken(token, remember);
      setUserState(u);
      setUsers((prev) => (prev.some((x) => x.id === u.id) ? prev.map((x) => (x.id === u.id ? u : x)) : [...prev, u]));
      if (u.lang) setPrefsState((cur) => ({ ...cur, lang: u.lang as Lang }));
      await loadUserData(u);
      notify(u.id, 'welcome', undefined, 'welcome');
      if (u.role === 'farmer' && (!u.farmName || !u.landArea)) {
        notify(u.id, 'profile', undefined, 'profile');
      }
    },
    [loadUserData, notify, setUsers],
  );

  const loginWithCredentials = useCallback(
    async (identifier: string, password: string, role: Role, remember: boolean) => {
      const res = await apiFetch<{ token: string; user: User }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier, password, role }),
      });
      await completeSession(res.user, res.token, remember);
      return res.user;
    },
    [completeSession],
  );

  const loginDemo = useCallback(
    async (email: string, role?: Role) => {
      const res = await apiFetch<{ token: string; user: User }>('/api/auth/demo-login', {
        method: 'POST',
        body: JSON.stringify({ email, role }),
      });
      await completeSession(res.user, res.token, true);
      return res.user;
    },
    [completeSession],
  );

  const registerAccount = useCallback(
    async (payload: Record<string, unknown>) => {
      const res = await apiFetch<{ token: string; user: User }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ ...payload, lang: prefs.lang }),
      });
      return res.user;
    },
    [prefs.lang],
  );

  const login = useCallback(
    (u: User, remember: boolean) => {
      setUserState(u);
      if (remember) write('session', { userId: u.id });
    },
    [],
  );

  const logout = useCallback(() => {
    if (getAuthToken() && online) {
      apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    }
    setAuthToken(null);
    remove('session');
    remove('currentUser');
    setUserState(null);
  }, [online]);

  const updateUserProfile = useCallback(
    async (patch: Partial<User>) => {
      const res = await apiFetch<{ user: User }>('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify(patch),
      });
      setUserState(res.user);
      setUsers((prev) => prev.map((x) => (x.id === res.user.id ? res.user : x)));
      return res.user;
    },
    [setUsers],
  );

  const uploadUserPhoto = useCallback(
    async (file: File) => {
      const fd = new FormData();
      fd.append('photo', file);
      const res = await apiFetch<{ user: User }>('/api/auth/photo', { method: 'POST', body: fd });
      setUserState(res.user);
      return res.user;
    },
    [],
  );

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    await apiFetch('/api/auth/password', {
      method: 'PUT',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  }, []);

  const resetPassword = useCallback(async (identifier: string, newPassword: string) => {
    await apiFetch('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ identifier, newPassword }),
    });
  }, []);

  const ensureTasks = useCallback(
    async (userId: string) => {
      if (getAuthToken() && online) {
        try {
          const res = await apiFetch<{ tasks: Task[] }>('/api/farmer/tasks/ensure', { method: 'POST' });
          setTasksState(res.tasks);
          return;
        } catch { /* fallback */ }
      }
      if (read('seed.' + userId, false)) return;
      write('seed.' + userId, true);
    },
    [online, setTasksState],
  );

  // Persist task mutations to MySQL
  const setTasks: React.Dispatch<React.SetStateAction<Task[]>> = useCallback(
    (updater) => {
      setTasksState((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        if (getAuthToken() && online) {
          const prevMap = new Map(prev.map((x) => [x.id, x]));
          const nextMap = new Map(next.map((x) => [x.id, x]));
          next.forEach((item) => {
            const old = prevMap.get(item.id);
            if (!old) apiFetch('/api/farmer/tasks', { method: 'POST', body: JSON.stringify(item) }).catch(() => {});
            else if (JSON.stringify(old) !== JSON.stringify(item)) apiFetch(`/api/farmer/tasks/${item.id}`, { method: 'PUT', body: JSON.stringify(item) }).catch(() => {});
          });
          prev.forEach((item) => {
            if (!nextMap.has(item.id)) apiFetch(`/api/farmer/tasks/${item.id}`, { method: 'DELETE' }).catch(() => {});
          });
        }
        return next;
      });
    },
    [online, setTasksState],
  );

  const setAssessments: React.Dispatch<React.SetStateAction<Assessment[]>> = useCallback(
    (updater) => {
      setAssessmentsState((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        if (getAuthToken() && online) {
          const nextIds = new Set(next.map((x) => x.id));
          prev.forEach((item) => {
            if (!nextIds.has(item.id)) apiFetch(`/api/farmer/soil/${item.id}`, { method: 'DELETE' }).catch(() => {});
          });
        }
        return next;
      });
    },
    [online, setAssessmentsState],
  );

  const setExpenses: React.Dispatch<React.SetStateAction<Expense[]>> = useCallback(
    (updater) => {
      setExpensesState((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        if (getAuthToken() && online) {
          const prevMap = new Map(prev.map((x) => [x.id, x]));
          const nextMap = new Map(next.map((x) => [x.id, x]));
          next.forEach((item) => {
            const old = prevMap.get(item.id);
            if (!old) {
              apiFetch('/api/farmer/finance', {
                method: 'POST',
                body: JSON.stringify({ recordType: 'expense', category: item.category, amount: item.amount, date: item.date, paymentMethod: 'cash', note: item.note }),
              }).catch(() => {});
            } else if (JSON.stringify(old) !== JSON.stringify(item)) {
              apiFetch(`/api/farmer/finance/${item.id}`, { method: 'DELETE' }).catch(() => {});
              apiFetch('/api/farmer/finance', {
                method: 'POST',
                body: JSON.stringify({ recordType: 'expense', category: item.category, amount: item.amount, date: item.date, paymentMethod: 'cash', note: item.note }),
              }).catch(() => {});
            }
          });
          prev.forEach((item) => {
            if (!nextMap.has(item.id)) apiFetch(`/api/farmer/finance/${item.id}`, { method: 'DELETE' }).catch(() => {});
          });
        }
        return next;
      });
    },
    [online, setExpensesState],
  );

  const setNotifications: React.Dispatch<React.SetStateAction<AppNotification[]>> = useCallback(
    (updater) => {
      setNotificationsState((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        if (getAuthToken() && online) {
          const newlyRead = next.filter((n) => n.read && prev.find((p) => p.id === n.id && !p.read));
          if (newlyRead.length > 1) apiFetch('/api/notifications/read-all', { method: 'PUT' }).catch(() => {});
          else newlyRead.forEach((n) => apiFetch(`/api/notifications/${n.id}/read`, { method: 'PUT' }).catch(() => {}));
        }
        return next;
      });
    },
    [online, setNotificationsState],
  );

  // Due-soon notifications for the signed-in farmer
  useEffect(() => {
    if (!user || user.role !== 'farmer') return;
    const limit = addDays(todayISO(), 2);
    tasks
      .filter((x) => x.userId === user.id && x.status !== 'done' && x.due >= todayISO() && x.due <= limit)
      .slice(0, 5)
      .forEach((x) => notify(user.id, 'taskDue', { taskKey: x.titleKey ?? '', task: x.title ?? '', date: x.due }, `due-${x.id}-${x.due}`));
  }, [user, tasks, notify]);

  // Apply theme, motion and text size
  useEffect(() => {
    const root = document.documentElement;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => root.classList.toggle('dark', prefs.theme === 'dark' || (prefs.theme === 'system' && mq.matches));
    apply();
    mq.addEventListener('change', apply);
    root.classList.toggle('reduce-motion', prefs.reducedMotion);
    root.style.setProperty('--tf-font-size', prefs.textSize === 'sm' ? '14px' : prefs.textSize === 'lg' ? '18px' : '16px');
    root.lang = prefs.lang === 'th' ? 'en' : prefs.lang;
    return () => mq.removeEventListener('change', apply);
  }, [prefs.theme, prefs.reducedMotion, prefs.textSize, prefs.lang]);

  const setPrefs = useCallback(
    (p: Partial<Prefs>) => {
      setPrefsState((cur) => ({ ...cur, ...p }));
      if (p.lang && getAuthToken() && online) {
        apiFetch('/api/auth/profile', { method: 'PUT', body: JSON.stringify({ lang: p.lang }) }).catch(() => {});
        setUserState((u) => (u ? { ...u, lang: p.lang } : u));
      }
    },
    [online],
  );

  return {
    users, setUsers, user, authReady,
    login, logout, loginWithCredentials, loginDemo, registerAccount,
    updateUserProfile, uploadUserPhoto, changePassword, resetPassword,
    loadUserData,
    prefs, setPrefs, t, locale,
    assessments, setAssessments,
    tasks, setTasks, ensureTasks,
    expenses, setExpenses,
    notifications, setNotifications, notify,
    online, pendingSync, refreshPendingSync, syncNow,
  };
}

export type Store = ReturnType<typeof useStore>;
const Ctx = createContext<Store | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const store = useStore();
  return (
    <Ctx.Provider value={store}>
      <MotionConfig reducedMotion={store.prefs.reducedMotion ? 'always' : 'user'}>{children}</MotionConfig>
    </Ctx.Provider>
  );
}

export function useApp() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp outside AppProvider');
  return v;
}
