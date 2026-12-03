// Lazy AR client entry. Only ever reached through a dynamic import from the
// composition root, so 2D startup never downloads IWSDK/Three.js.

import { VisibilityState, World } from '@iwsdk/core';
import projectOptions from 'virtual:iwsdk-project';
import type { ArClientContext } from '../../app/ar-context.js';
import type {
  ArClientCallbacks,
  ArClientHandle,
} from '../../app/ar-session.js';
import { ActivitySystem } from './systems/activity-system.js';
import { PanelSystem } from './systems/panel-system.js';
import { WorkstationSystem } from './systems/workstation-system.js';

const ENTER_POLL_MS = 50;

export async function mountArClient(
  container: HTMLElement,
  callbacks: ArClientCallbacks,
  context: ArClientContext,
): Promise<ArClientHandle> {
  const world = await World.create(container, projectOptions);
  world.registerSystem(WorkstationSystem).registerSystem(ActivitySystem).registerSystem(PanelSystem);
  const workstation = world.getSystem(WorkstationSystem);
  const activities = world.getSystem(ActivitySystem);
  const panel = world.getSystem(PanelSystem);
  if (!workstation || !activities || !panel) throw new Error('AR systems failed to register');
  workstation.configure(context);
  activities.configure(context);
  panel.configure(context, workstation, activities);

  let presenting = false;
  const unsubscribeVisibility = world.visibilityState.subscribe((state) => {
    const immersive = state !== VisibilityState.NonImmersive;
    if (presenting && !immersive) {
      presenting = false;
      // Let IWSDK finish its own session-end work before the world is torn
      // down by the controller.
      setTimeout(() => callbacks.onSessionEnded(), 0);
    } else if (immersive) {
      presenting = true;
    }
  });

  let disposed = false;

  return {
    enter(): Promise<boolean> {
      // launchXR calls navigator.xr.requestSession synchronously, preserving
      // the user activation of the click that invoked this method.
      world.launchXR();
      return new Promise((resolve) => {
        const poll = () => {
          if (disposed) return resolve(false);
          if (world.session != null && presenting) return resolve(true);
          if (!world.sessionRequestPending && world.session == null) {
            return resolve(false);
          }
          setTimeout(poll, ENTER_POLL_MS);
        };
        poll();
      });
    },
    exit(): void {
      world.exitXR();
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      unsubscribeVisibility();
      void world.session?.end().catch(() => undefined);
      world.destroy();
      world.renderer.dispose();
      world.renderer.forceContextLoss();
      world.renderer.domElement.remove();
    },
  };
}
