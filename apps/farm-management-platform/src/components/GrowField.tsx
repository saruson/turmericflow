import { motion, useReducedMotion } from 'framer-motion';

const PLANTS = [8, 20, 32, 44, 56, 68, 80, 92];
const MOTES = Array.from({ length: 14 }, (_, i) => ({ x: (i * 37) % 100, d: 6 + (i % 5) * 1.6, delay: i * 0.45, s: 3 + (i % 3) * 2 }));

/** Living field: plants grow with preparation progress, sway in the breeze, gold pollen drifts up. */
export default function GrowField({ pct, label }: { pct: number; label: string }) {
  const still = useReducedMotion();
  const grow = 0.25 + (Math.min(100, Math.max(0, pct)) / 100) * 0.75;
  return (
    <div className="glass relative mb-6 h-40 overflow-hidden rounded-3xl md:h-48">
      <div className="absolute inset-0" style={{ background: 'linear-gradient(to bottom, hsl(var(--gold) / 0.25), transparent 55%, hsl(var(--sage) / 0.2))' }} />
      <motion.div
        className="absolute right-[12%] h-20 w-20 rounded-full"
        style={{ background: 'radial-gradient(circle, hsl(var(--gold)) 0%, hsl(var(--gold) / 0.35) 45%, transparent 70%)' }}
        initial={{ y: 80, opacity: 0 }}
        animate={{ y: 18, opacity: 1, scale: still ? 1 : [1, 1.08, 1] }}
        transition={{ y: { duration: 1.6, ease: 'easeOut' }, opacity: { duration: 1.2 }, scale: { duration: 6, repeat: Infinity, ease: 'easeInOut' } }}
      />
      {!still && MOTES.map((m, i) => (
        <motion.span
          key={i}
          className="absolute bottom-6 rounded-full bg-gold"
          style={{ left: `${m.x}%`, width: m.s, height: m.s }}
          animate={{ y: [0, -140], opacity: [0, 0.8, 0], x: [0, 12, -6] }}
          transition={{ duration: m.d, delay: m.delay, repeat: Infinity, ease: 'easeOut' }}
        />
      ))}
      <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-24 w-full md:h-28">
        <path d="M0 30 Q25 24 50 29 T100 27 V40 H0Z" fill="hsl(var(--clay) / 0.55)" />
        <path d="M0 34 Q30 30 55 34 T100 32 V40 H0Z" fill="hsl(var(--clay) / 0.8)" />
      </svg>
      <div className="absolute inset-x-0 bottom-5 h-28 md:bottom-6">
        {PLANTS.map((x, i) => (
          <motion.div
            key={x}
            className="absolute bottom-0 origin-bottom"
            style={{ left: `${x}%` }}
            initial={{ scaleY: 0 }}
            animate={{ scaleY: grow, rotate: still ? 0 : [-3, 3, -3] }}
            transition={{ scaleY: { duration: 1.4, delay: 0.3 + i * 0.08, ease: [0.22, 1, 0.36, 1] }, rotate: { duration: 4 + (i % 3), repeat: Infinity, ease: 'easeInOut', delay: i * 0.3 } }}
          >
            <Plant />
          </motion.div>
        ))}
      </div>
      <div className="absolute left-5 top-4 md:left-6">
        <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</div>
        <motion.div className="text-3xl font-bold text-primary dark:text-foreground" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
          {pct}%
        </motion.div>
      </div>
    </div>
  );
}

function Plant() {
  return (
    <svg width="34" height="96" viewBox="0 0 34 96" className="-translate-x-1/2">
      <path d="M17 96 C17 70 16 50 17 30" stroke="hsl(var(--secondary))" strokeWidth="2.5" fill="none" />
      <path d="M17 60 C4 52 2 34 6 22 C14 32 18 46 17 60Z" fill="hsl(var(--secondary))" />
      <path d="M17 50 C30 42 32 24 28 12 C20 22 16 36 17 50Z" fill="hsl(var(--primary))" opacity="0.85" />
      <path d="M17 34 C10 26 11 10 17 0 C23 10 24 26 17 34Z" fill="hsl(var(--sage, var(--secondary)))" />
    </svg>
  );
}
