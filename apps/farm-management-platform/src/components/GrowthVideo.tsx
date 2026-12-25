import { motion } from 'framer-motion';
import { PlayCircle } from 'lucide-react';
import { useApp } from '../store/AppStore';
import GrowField from './GrowField';

/** Turmeric growth timelapse (YouTube Short) — falls back cleanly to GrowField animation when offline. */
export default function GrowthVideo({ title = 'Watch turmeric grow', subtitle = 'From seed rhizome to a healthy plant.' }: { title?: string; subtitle?: string }) {
  const { online } = useApp();

  return (
    <motion.div initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.5 }}
      className="glass flex flex-col items-center gap-6 rounded-[2rem] p-5 md:flex-row md:p-8">
      <div className="flex-1">
        <PlayCircle className="mb-3 h-8 w-8 text-clay" />
        <h2 className="text-2xl font-semibold">{title}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{subtitle}</p>
      </div>
      {online ? (
        <div className="w-full max-w-[280px] overflow-hidden rounded-3xl shadow-2xl ring-1 ring-white/40">
          <iframe
            className="aspect-[9/16] w-full"
            src="https://www.youtube.com/embed/u5kp5w4b02Y?rel=0&modestbranding=1&playsinline=1"
            title="Turmeric growth"
            loading="lazy"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      ) : (
        <div className="w-full max-w-sm">
          <GrowField pct={100} label="Growth cycle" />
        </div>
      )}
    </motion.div>
  );
}
