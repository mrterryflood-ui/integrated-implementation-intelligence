import type {NavigationDashboard} from './navigation-episodes';

export const navigationEndpoint = '/api/navigation/episodes';
export const viewerHeader = 'X-Panorama-Viewer';

export class NavigationRequestFence {
  private current: AbortController | null = null;
  start(): AbortSignal {
    this.clear();
    this.current = new AbortController();
    return this.current.signal;
  }
  clear() {
    this.current?.abort();
    this.current = null;
  }
  accepts(signal: AbortSignal) {
    return this.current?.signal === signal && !signal.aborted;
  }
}

export async function loadNavigationPage(actor: string, cursor: string | null, signal: AbortSignal, request = fetch): Promise<NavigationDashboard> {
  const query = cursor ? '?' + new URLSearchParams({cursor}).toString() : '';
  const response = await request(navigationEndpoint + query, {
    credentials: 'same-origin', cache: 'no-store', signal, headers: {[viewerHeader]: actor},
  });
  if (!response.ok || response.headers.get(viewerHeader) !== actor) throw Error('Your access could not be confirmed. Refresh or sign in again.');
  const result = await response.json() as NavigationDashboard;
  if (result.identity !== 'authenticated' || !Array.isArray(result.partners) || !Array.isArray(result.episodes)
      || !(result.nextCursor === null || typeof result.nextCursor === 'string')) throw Error('Private follow-up is unavailable.');
  return result;
}

// The old page is erased before each check. Aborted fetches can still settle in browser caches or test clients.
export async function replaceNavigationPage(
  fence: NavigationRequestFence, read: (signal: AbortSignal) => Promise<NavigationDashboard>,
  display: (page: NavigationDashboard | null) => void, status: (message: string) => void,
) {
  const signal = fence.start();
  display(null);
  status('Checking your private follow-up…');
  try {
    const page = await read(signal);
    if (!fence.accepts(signal)) return false;
    display(page);
    status('');
    return true;
  } catch {
    if (fence.accepts(signal)) {
      display(null);
      status('Private follow-up could not be confirmed. Refresh or sign in again.');
    }
    return false;
  }
}

export function watchNavigationWindow(
  conceal: () => void, foreground: () => void, win: EventTarget = window,
  doc: Pick<Document, 'addEventListener' | 'removeEventListener' | 'visibilityState' | 'hasFocus'> = document,
) {
  const verify = () => {
    conceal();
    if (doc.visibilityState !== 'hidden' && doc.hasFocus()) foreground();
  };
  const visibility = () => doc.visibilityState === 'hidden' ? conceal() : verify();
  win.addEventListener('blur', conceal);
  win.addEventListener('pagehide', conceal);
  win.addEventListener('focus', verify);
  win.addEventListener('pageshow', verify);
  doc.addEventListener('visibilitychange', visibility);
  return () => {
    win.removeEventListener('blur', conceal);
    win.removeEventListener('pagehide', conceal);
    win.removeEventListener('focus', verify);
    win.removeEventListener('pageshow', verify);
    doc.removeEventListener('visibilitychange', visibility);
  };
}
