import { useEffect, useRef } from 'react';

const GUID_STORAGE_KEY = 'portal_visit_guid';
const ACTIVE_MS_STORAGE_KEY = 'portal_visit_active_ms';

function getOrCreateGuid(): string {
  try {
    const existing = sessionStorage.getItem(GUID_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9-]{8,64}$/.test(existing)) {
      return existing;
    }
  } catch {
    // ignore storage errors
  }

  let guid = '';
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    guid = crypto.randomUUID();
  } else {
    guid = `${Date.now().toString(16)}-${Math.random().toString(16).slice(2, 14)}`;
  }

  try {
    sessionStorage.setItem(GUID_STORAGE_KEY, guid);
    sessionStorage.setItem(ACTIVE_MS_STORAGE_KEY, '0');
  } catch {
    // ignore storage errors
  }
  return guid;
}

function readStoredActiveMs(): number {
  try {
    const n = Number(sessionStorage.getItem(ACTIVE_MS_STORAGE_KEY) || 0);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  } catch {
    return 0;
  }
}

function writeStoredActiveMs(ms: number): void {
  try {
    sessionStorage.setItem(ACTIVE_MS_STORAGE_KEY, String(Math.max(0, Math.round(ms))));
  } catch {
    // ignore storage errors
  }
}

export function useVisitorTracker(pathname: string): void {
  const guidRef = useRef<string>('');
  const startedRef = useRef(false);
  const pathRef = useRef(pathname || '/');
  const activeMsRef = useRef<number>(0);
  const visibleSinceRef = useRef<number | null>(null);

  const getActiveSeconds = (): number => {
    let total = activeMsRef.current;
    if (visibleSinceRef.current !== null) {
      total += Math.max(0, Date.now() - visibleSinceRef.current);
    }
    return Math.max(0, Math.round(total / 1000));
  };

  const flushActiveMs = (): number => {
    if (visibleSinceRef.current !== null) {
      activeMsRef.current += Math.max(0, Date.now() - visibleSinceRef.current);
      visibleSinceRef.current = document.visibilityState === 'visible' ? Date.now() : null;
      writeStoredActiveMs(activeMsRef.current);
    }
    return Math.max(0, Math.round(activeMsRef.current / 1000));
  };

  const sendPing = (useBeacon: boolean) => {
    const guid = guidRef.current;
    if (!guid || !startedRef.current) return;
    const durationSeconds = useBeacon ? flushActiveMs() : getActiveSeconds();
    const payload = JSON.stringify({
      guid,
      path: pathRef.current,
      durationSeconds,
    });

    if (useBeacon && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      try {
        const blob = new Blob([payload], { type: 'application/json' });
        navigator.sendBeacon('/api/public/visit/ping', blob);
        return;
      } catch {
        // fallback to fetch below
      }
    }

    fetch('/api/public/visit/ping', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
    }).catch(() => {});
  };

  // Initial visit registration + heartbeat + visibility/pagehide beacons
  useEffect(() => {
    const guid = getOrCreateGuid();
    guidRef.current = guid;
    activeMsRef.current = readStoredActiveMs();
    visibleSinceRef.current = document.visibilityState === 'visible' ? Date.now() : null;

    fetch('/api/public/visit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guid, path: pathRef.current }),
    })
      .then(() => {
        startedRef.current = true;
      })
      .catch(() => {});

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        flushActiveMs();
        sendPing(false);
      }
    }, 15000);

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        if (visibleSinceRef.current !== null) {
          activeMsRef.current += Math.max(0, Date.now() - visibleSinceRef.current);
          visibleSinceRef.current = null;
          writeStoredActiveMs(activeMsRef.current);
        }
        sendPing(true);
      } else if (document.visibilityState === 'visible') {
        visibleSinceRef.current = Date.now();
      }
    };

    const onPageHide = () => {
      if (visibleSinceRef.current !== null) {
        activeMsRef.current += Math.max(0, Date.now() - visibleSinceRef.current);
        visibleSinceRef.current = null;
        writeStoredActiveMs(activeMsRef.current);
      }
      sendPing(true);
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', onPageHide);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', onPageHide);
      onPageHide();
    };
  }, []);

  // Track SPA route navigation within the same visit session
  useEffect(() => {
    const nextPath = pathname || '/';
    if (pathRef.current !== nextPath) {
      pathRef.current = nextPath;
      if (startedRef.current) {
        sendPing(false);
      }
    }
  }, [pathname]);
}
