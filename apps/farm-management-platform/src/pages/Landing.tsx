import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { ArrowRight, Landmark, Leaf, Shovel, Sprout, Factory, Warehouse, Store, Wheat, FlaskConical, ClipboardList } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import Logo from '../components/Logo';
import LanguageMenu from '../components/LanguageMenu';
import { fadeUp, stagger } from '../components/Motion';
import { useApp } from '../store/AppStore';
import VideoBackground from '../components/VideoBackground';

const JOURNEY = [
  { key: 'land.j.soil', icon: Leaf, live: true },
  { key: 'land.j.prep', icon: Shovel, live: true },
  { key: 'land.j.cultivation', icon: Sprout, live: true },
  { key: 'land.j.harvest', icon: Wheat, live: true },
  { key: 'land.j.processing', icon: Factory, live: true },
  { key: 'land.j.storage', icon: Warehouse, live: true },
  { key: 'land.j.market', icon: Store, live: true },
];

export default function Landing() {
  const { t } = useApp();
  return (
    <div className="tf-bg relative min-h-screen overflow-hidden">
      <VideoBackground />
      <Blobs />
      <header className="relative z-10 mx-auto flex max-w-7xl items-center justify-between px-5 py-5 md:px-8">
        <Logo />
        <div className="flex items-center gap-1 sm:gap-2">
          <LanguageMenu />
          <Button asChild variant="ghost" className="hidden rounded-full sm:inline-flex">
            <Link to="/roles?mode=login">{t('land.login')}</Link>
          </Button>
          <Button asChild className="rounded-full">
            <Link to="/roles?mode=register">{t('land.getStarted')}</Link>
          </Button>
        </div>
      </header>

      <motion.section variants={stagger} initial="hidden" animate="show" className="relative z-10 mx-auto grid max-w-7xl items-center gap-10 px-5 pb-12 pt-6 md:grid-cols-2 md:px-8 md:pt-14">
        <div>
          <motion.span variants={fadeUp} className="glass inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium text-secondary">
            <Landmark className="h-3.5 w-3.5" /> {t('c.tagline')}
          </motion.span>
          <motion.h1 variants={fadeUp} className="mt-5 text-4xl font-bold leading-tight text-primary dark:text-foreground md:text-6xl">
            {t('land.heroTitle')}
          </motion.h1>
          <motion.p variants={fadeUp} className="mt-4 max-w-md text-base text-muted-foreground md:text-lg">
            {t('land.intro')}
          </motion.p>
          <motion.div variants={fadeUp} className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg" className="group rounded-full px-7 shadow-lg">
              <Link to="/roles?mode=register">
                {t('land.getStarted')} <ArrowRight className="ml-1 h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="glass rounded-full px-7">
              <Link to="/roles?mode=login">{t('land.login')}</Link>
            </Button>
          </motion.div>
        </div>
        <motion.div variants={fadeUp} className="relative">
          <div className="overflow-hidden rounded-[2rem] shadow-2xl ring-1 ring-white/50">
            <img src="https://images.fillout.com/679870/swfnj6ykri/generated-images/ibFJAJDxKLZYiHehVbb5Sa/img_S_oQtB1qTpJDrOAW.jpg" alt="Farmer holding fresh turmeric" className="aspect-[4/3] w-full object-cover" fetchPriority="high" />
          </div>
          <FloatCard className="-bottom-5 -left-3 md:-left-8" icon={FlaskConical} title={t('land.f1t')} text={t('soil.st.suitable')} />
          <FloatCard className="-top-4 -right-2 md:-right-6" icon={ClipboardList} title={t('land.f2t')} text="7 / 7" delay={0.4} />
        </motion.div>
      </motion.section>

      <section className="relative z-10 mx-auto max-w-7xl px-5 py-10 md:px-8">
        <h2 className="mb-5 text-xl font-semibold">{t('land.journey')}</h2>
        <motion.div variants={stagger} initial="hidden" whileInView="show" viewport={{ once: true }} className="glass grid grid-cols-4 gap-3 rounded-3xl p-4 sm:grid-cols-7 md:p-6">
          {JOURNEY.map(({ key, icon: Icon, live }) => (
            <motion.div key={key} variants={fadeUp} className="flex flex-col items-center gap-2 text-center">
              <div className={live ? 'flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-md' : 'flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground'}>
                <Icon className="h-5 w-5" />
              </div>
              <span className="text-xs font-medium sm:text-sm">{t(key)}</span>
              <span className={live ? 'text-[10px] font-semibold uppercase tracking-wide text-secondary' : 'text-[10px] uppercase tracking-wide text-muted-foreground'}>
                {live ? t('land.live') : t('c.comingSoon')}
              </span>
            </motion.div>
          ))}
        </motion.div>
      </section>

      <section className="relative z-10 mx-auto max-w-7xl px-5 pb-12 md:px-8">
        <div className="relative overflow-hidden rounded-[2rem]">
          <img src="https://images.fillout.com/679870/swfnj6ykri/generated-images/pAE8iywb2WXRYJzboZmN7r/img_8r-CUaa4VieStxne.jpg" alt="Prepared turmeric beds" loading="lazy" className="h-56 w-full object-cover md:h-72" />
          <div className="absolute inset-0 bg-gradient-to-r from-black/65 via-black/30 to-transparent" />
          <div className="absolute inset-0 flex flex-col justify-center p-8 md:p-12">
            <h3 className="max-w-md text-2xl font-semibold text-white md:text-3xl">{t('prep.title')}</h3>
            <Button asChild className="mt-5 w-fit rounded-full bg-accent text-accent-foreground hover:bg-accent/90">
              <Link to="/roles?mode=register">{t('land.getStarted')}</Link>
            </Button>
          </div>
        </div>
      </section>

      <footer className="relative z-10 border-t border-border/60 py-6 text-center text-xs text-muted-foreground">
        © TurmericFlow · {t('land.footer')}
      </footer>
    </div>
  );
}

function FloatCard({ className, icon: Icon, title, text, delay = 0 }: { className: string; icon: typeof Leaf; title: string; text: string; delay?: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: [0, -6, 0] }}
      transition={{ opacity: { delay: 0.5 + delay }, y: { duration: 5, repeat: Infinity, ease: 'easeInOut', delay } }}
      className={`glass-strong absolute flex items-center gap-3 rounded-2xl px-4 py-3 ${className}`}
    >
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-secondary/20 text-secondary">
        <Icon className="h-4 w-4" />
      </div>
      <div>
        <div className="text-xs text-muted-foreground">{title}</div>
        <div className="text-sm font-semibold">{text}</div>
      </div>
    </motion.div>
  );
}

export function Blobs() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <motion.div
        className="absolute -left-24 top-24 h-72 w-72 rounded-full opacity-40"
        style={{ background: 'radial-gradient(circle, hsl(var(--gold) / 0.55), transparent 70%)' }}
        animate={{ x: [0, 40, 0], y: [0, 30, 0] }}
        transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="absolute -right-20 top-1/3 h-80 w-80 rounded-full opacity-40"
        style={{ background: 'radial-gradient(circle, hsl(var(--sage) / 0.5), transparent 70%)' }}
        animate={{ x: [0, -30, 0], y: [0, 40, 0] }}
        transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
      />
    </div>
  );
}
