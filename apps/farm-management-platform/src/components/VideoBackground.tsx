import { useApp } from '../store/AppStore';

const VIDEO_ID = 'u5kp5w4b02Y';

/**
 * Full-page looping background: the turmeric growth timelapse (YouTube Short, 9:16).
 * Falls back gracefully to the warm TurmericFlow gradient when offline.
 */
export default function VideoBackground() {
  const { online } = useApp();
  if (!online) return null;

  const src =
    `https://www.youtube.com/embed/${VIDEO_ID}` +
    `?autoplay=1&mute=1&loop=1&playlist=${VIDEO_ID}` +
    `&controls=0&disablekb=1&fs=0&modestbranding=1&playsinline=1&rel=0&iv_load_policy=3`;

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <iframe
        src={src}
        title="Turmeric growth background"
        tabIndex={-1}
        allow="autoplay; encrypted-media; picture-in-picture"
        className="absolute left-1/2 top-1/2 max-w-none -translate-x-1/2 -translate-y-1/2 border-0"
        style={{
          width: 'max(100vw, calc(100vh * 9 / 16))',
          height: 'max(100vh, calc(100vw * 16 / 9))',
        }}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-background/80 via-background/60 to-background/85" />
    </div>
  );
}
