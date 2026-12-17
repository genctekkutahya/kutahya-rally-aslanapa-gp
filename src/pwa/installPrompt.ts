export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export interface InstallPromptSnapshot {
  canPrompt: boolean;
  isInstalled: boolean;
  isIos: boolean;
}

type Listener = () => void;

const listeners = new Set<Listener>();
let deferredPrompt: BeforeInstallPromptEvent | null = null;
let appInstalledFlag = false;

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return Boolean(
    window.matchMedia?.('(display-mode: standalone)').matches ||
      window.matchMedia?.('(display-mode: fullscreen)').matches ||
      nav.standalone === true
  );
}

function detectIos(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent;
  const platform = window.navigator.platform;
  return /iphone|ipad|ipod/i.test(ua) || (platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
}

let cachedSnapshot: InstallPromptSnapshot = {
  canPrompt: false,
  isInstalled: detectStandalone(),
  isIos: detectIos(),
};

function notify(): void {
  const nextCanPrompt = deferredPrompt !== null;
  const nextIsInstalled = appInstalledFlag || detectStandalone();
  const nextIsIos = detectIos();

  if (
    cachedSnapshot.canPrompt === nextCanPrompt &&
    cachedSnapshot.isInstalled === nextIsInstalled &&
    cachedSnapshot.isIos === nextIsIos
  ) {
    return;
  }

  cachedSnapshot = {
    canPrompt: nextCanPrompt,
    isInstalled: nextIsInstalled,
    isIos: nextIsIos,
  };

  for (const cb of listeners) {
    cb();
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    notify();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    appInstalledFlag = true;
    notify();
  });

  const standaloneMql = window.matchMedia?.('(display-mode: standalone)');
  const fullscreenMql = window.matchMedia?.('(display-mode: fullscreen)');
  standaloneMql?.addEventListener?.('change', notify);
  fullscreenMql?.addEventListener?.('change', notify);
}

export function subscribe(cb: Listener): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function getSnapshot(): InstallPromptSnapshot {
  return cachedSnapshot;
}

export async function promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  if (!deferredPrompt) {
    return 'unavailable';
  }
  const activePrompt = deferredPrompt;
  deferredPrompt = null;
  notify();

  try {
    await activePrompt.prompt();
    const { outcome } = await activePrompt.userChoice;
    if (outcome === 'accepted') {
      appInstalledFlag = true;
      notify();
    }
    return outcome;
  } catch {
    return 'dismissed';
  }
}

export function registerServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !import.meta.env.PROD) {
    return;
  }
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
