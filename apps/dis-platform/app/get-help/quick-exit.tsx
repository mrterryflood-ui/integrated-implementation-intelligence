'use client';
import { usePanoramaSession } from '../panorama-session';

export default function QuickExit({ clear }: { clear?: () => void }) {
  const session = usePanoramaSession();
  function leave() {
    clear?.();
    session.reset();
    for (const kind of ['localStorage','sessionStorage'] as const) {
      try {
        const storage = window[kind];
        for (const key of Object.keys(storage)) {
          if (/^(panorama[:.-]|dis:public-question$)/i.test(key)) storage.removeItem(key);
        }
      } catch { /* Browsers can disable storage entirely. */ }
    }
    try { window.history.replaceState(null, '', '/'); } catch { /* Continue leaving. */ }
    window.location.replace('https://www.weather.gov/');
  }
  return <button type="button" className="quick-leave" onClick={leave}>Quick exit</button>;
}
