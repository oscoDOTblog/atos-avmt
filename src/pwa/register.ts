// Service worker registration (docs/ARCHITECTURE.md §4.2). Production builds
// only: the managed dev server and editor never get a service worker, so they
// cannot serve stale code. A new version waits until the user chooses to
// reload (the app applies updates at a session boundary, never mid-activity).

export interface AppUpdate {
  /** Called with true once a new version is installed and waiting. */
  subscribe(listener: (ready: boolean) => void): () => void;
  /** Activates the waiting version and reloads the page. */
  apply(): void;
}

export function registerServiceWorker(url: string): AppUpdate {
  const listeners = new Set<(ready: boolean) => void>();
  let waiting: ServiceWorker | null = null;
  const notify = () => listeners.forEach((listener) => listener(waiting !== null));

  if ('serviceWorker' in navigator) {
    const container = navigator.serviceWorker;
    const hadController = container.controller !== null;
    const track = (worker: ServiceWorker | null) => {
      if (!worker) return;
      const check = () => {
        // A waiting worker while another controls the page is an update; the
        // very first install activates directly and needs no prompt.
        if (worker.state === 'installed' && container.controller) {
          waiting = worker;
          notify();
        }
      };
      worker.addEventListener('statechange', check);
      check();
    };
    container
      .register(url)
      .then((registration) => {
        track(registration.waiting);
        registration.addEventListener('updatefound', () => track(registration.installing));
      })
      .catch((error) => console.warn('[AVMT] service worker registration failed', error));
    let reloading = false;
    container.addEventListener('controllerchange', () => {
      if (!hadController || reloading) return;
      reloading = true;
      window.location.reload();
    });
  }

  return {
    subscribe(listener) {
      listeners.add(listener);
      listener(waiting !== null);
      return () => listeners.delete(listener);
    },
    apply() {
      waiting?.postMessage({ type: 'SKIP_WAITING' });
    },
  };
}

/** Used when no service worker is registered (development, tests). */
export const NO_UPDATES: AppUpdate = {
  subscribe(listener) {
    listener(false);
    return () => {};
  },
  apply() {},
};
