import { Bell, CheckCheck } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { Button } from '@project/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@project/components/ui/popover';
import { ScrollArea } from '@project/components/ui/scroll-area';
import { cn } from '@project/components/lib/utils';
import { relTime, fmtDate } from '../lib/format';
import type { AppNotification } from '../lib/types';
import { useApp } from '../store/AppStore';

export default function Notifications() {
  const { t, user, notifications, setNotifications, locale } = useApp();
  const mine = notifications.filter((n) => n.userId === user?.id);
  const unread = mine.filter((n) => !n.read).length;

  const title = (n: AppNotification) => n.title || t(`n.${n.type}.t`) || n.type;
  const body = (n: AppNotification) => {
    if (n.body) return n.body;
    const v = n.vars ?? {};
    if (n.type === 'assessment') return t('n.assessment.b', { farm: v.farm ?? '', status: t(`soil.st.${v.status}`) });
    if (n.type === 'taskDue') return t('n.taskDue.b', { task: v.taskKey ? t(v.taskKey) : v.task ?? '', date: v.date ? fmtDate(v.date, locale, { day: 'numeric', month: 'short' }) : '' });
    if (n.type === 'checklist') return t('n.checklist.b', { stage: t(`stage.${v.stage}`) });
    return t(`n.${n.type}.b`);
  };
  const markRead = (id: string) => setNotifications((l) => l.map((n) => (n.id === id ? { ...n, read: true } : n)));
  const markAll = () => setNotifications((l) => l.map((n) => (n.userId === user?.id ? { ...n, read: true } : n)));

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative rounded-full" aria-label={t('nav.notifications')}>
          <Bell className="h-[18px] w-[18px]" />
          <AnimatePresence>
            {unread > 0 && (
              <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-clay px-1 text-[10px] font-bold text-white">
                {unread}
              </motion.span>
            )}
          </AnimatePresence>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="glass-strong w-[min(92vw,360px)] rounded-2xl p-0">
        <div className="flex items-center justify-between border-b border-border/60 px-4 py-3">
          <div>
            <div className="font-semibold">{t('n.title')}</div>
            <div className="text-xs text-muted-foreground">{t('n.unread', { n: unread })}</div>
          </div>
          <Button variant="ghost" size="sm" className="rounded-full text-xs" onClick={markAll} disabled={!unread}>
            <CheckCheck className="mr-1 h-3.5 w-3.5" /> {t('n.markAll')}
          </Button>
        </div>
        <ScrollArea className="max-h-[360px]">
          {mine.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted-foreground">{t('n.empty')}</p>
          ) : (
            <ul className="p-2">
              {mine.slice(0, 30).map((n) => (
                <li key={n.id}>
                  <button onClick={() => markRead(n.id)} className={cn('flex w-full gap-3 rounded-xl p-3 text-left transition-colors hover:bg-muted/70', !n.read && 'bg-accent/10')}>
                    <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', n.read ? 'bg-transparent' : 'bg-clay')} />
                    <span className="min-w-0 flex-1">
                      <span className={cn('block text-sm', !n.read && 'font-semibold')}>{title(n)}</span>
                      <span className="block truncate text-xs text-muted-foreground">{body(n)}</span>
                      <span className="mt-0.5 block text-[11px] text-muted-foreground/80">{relTime(n.createdAt, t)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </ScrollArea>
        <p className="border-t border-border/60 px-4 py-2 text-[11px] text-muted-foreground">{t('set.pushNote')}</p>
      </PopoverContent>
    </Popover>
  );
}
