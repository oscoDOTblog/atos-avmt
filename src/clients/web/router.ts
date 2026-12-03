// Minimal History API router for the 2D client (docs/V1_IMPLEMENTATION.md §2.2).
// Routes are absolute paths from the origin root; the static host serves
// index.html for every route (route fallback). Unknown paths redirect home.
// Back uses browser history, so it returns to the last valid route.

import { shallowRef, type ShallowRef } from 'vue';
import { resolvePath, routeById, type RouteDef, type RouteId } from '../../app/routes.js';

export interface Router {
  current: ShallowRef<RouteDef>;
  navigate(id: RouteId, options?: { replace?: boolean }): void;
  dispose(): void;
}

export function createRouter(win: Window = window): Router {
  const initial = resolvePath(win.location.pathname);
  const home = routeById('home');
  if (!initial) win.history.replaceState(null, '', home.path + win.location.search);
  const current = shallowRef<RouteDef>(initial ?? home);

  const onPopState = () => {
    const route = resolvePath(win.location.pathname);
    if (!route) win.history.replaceState(null, '', home.path);
    current.value = route ?? home;
  };
  win.addEventListener('popstate', onPopState);

  return {
    current,
    navigate(id, options = {}) {
      const route = routeById(id);
      if (route.id === current.value.id) return;
      // Keep development/automation flags (debug, ar=preload) across routes.
      const url = route.path + win.location.search;
      if (options.replace) win.history.replaceState(null, '', url);
      else win.history.pushState(null, '', url);
      current.value = route;
    },
    dispose() {
      win.removeEventListener('popstate', onPopState);
    },
  };
}
