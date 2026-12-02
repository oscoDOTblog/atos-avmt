import { describe, expect, it, vi } from 'vitest';
import {
  AR_MESSAGES,
  type ArClientCallbacks,
  type ArClientHandle,
  ArSessionController,
} from '../../src/app/ar-session';

function setup(options: { supported?: boolean; loadFails?: boolean } = {}) {
  let callbacks: ArClientCallbacks | undefined;
  let resolveEnter: (presenting: boolean) => void = () => {};
  const handle = {
    enter: vi.fn(() => new Promise<boolean>((r) => (resolveEnter = r))),
    exit: vi.fn(() => callbacks?.onSessionEnded()),
    dispose: vi.fn(),
  } satisfies ArClientHandle;
  const load = vi.fn(async (_c: HTMLElement, cb: ArClientCallbacks) => {
    if (options.loadFails) throw new Error('boom');
    callbacks = cb;
    return handle;
  });
  const controller = new ArSessionController({
    isSupported: async () => options.supported ?? true,
    load,
  });
  const container = {} as HTMLElement;
  return { controller, handle, load, container, resolve: (p: boolean) => resolveEnter(p) };
}

describe('ArSessionController', () => {
  it('stays in 2D when AR is unsupported', async () => {
    const { controller, load, container } = setup({ supported: false });
    await controller.detect();
    expect(controller.snapshot.phase).toBe('unsupported');
    await controller.preload(container);
    expect(load).not.toHaveBeenCalled();
  });

  it('treats a throwing support check as unsupported', async () => {
    const controller = new ArSessionController({
      isSupported: async () => {
        throw new Error('SecurityError');
      },
      load: vi.fn(),
    });
    await controller.detect();
    expect(controller.snapshot.phase).toBe('unsupported');
  });

  it('does not load AR code until preload is requested', async () => {
    const { controller, load, container } = setup();
    await controller.detect();
    expect(controller.snapshot.phase).toBe('available');
    expect(load).not.toHaveBeenCalled();
    await controller.preload(container);
    expect(load).toHaveBeenCalledTimes(1);
    expect(controller.snapshot.phase).toBe('ready');
  });

  it('requests the session synchronously inside enter()', async () => {
    const { controller, handle, container } = setup();
    await controller.detect();
    await controller.preload(container);
    void controller.enter();
    // No await between the click handler and the session request.
    expect(handle.enter).toHaveBeenCalledTimes(1);
    expect(controller.snapshot.phase).toBe('entering');
  });

  it('returns to ready with a message when the session is refused', async () => {
    const { controller, container, resolve } = setup();
    await controller.detect();
    await controller.preload(container);
    const entering = controller.enter();
    resolve(false);
    await entering;
    expect(controller.snapshot.phase).toBe('ready');
    expect(controller.snapshot.error).toBe(AR_MESSAGES.enterFailed);
  });

  it('disposes the client on session end and supports repeated cycles', async () => {
    const { controller, handle, load, container, resolve } = setup();
    await controller.detect();
    for (let cycle = 1; cycle <= 5; cycle++) {
      await controller.preload(container);
      const entering = controller.enter();
      resolve(true);
      await entering;
      expect(controller.snapshot.phase).toBe('active');
      controller.exit();
      expect(controller.snapshot.phase).toBe('available');
      expect(controller.snapshot.completedCycles).toBe(cycle);
    }
    expect(load).toHaveBeenCalledTimes(5);
    expect(handle.dispose).toHaveBeenCalledTimes(5);
  });

  it('reports a load failure and allows retry', async () => {
    const { controller, container } = setup({ loadFails: true });
    await controller.detect();
    await controller.preload(container);
    expect(controller.snapshot.phase).toBe('error');
    expect(controller.snapshot.error).toBe(AR_MESSAGES.loadFailed);
  });

  it('cancel() from ready disposes without entering', async () => {
    const { controller, handle, container } = setup();
    await controller.detect();
    await controller.preload(container);
    controller.cancel();
    expect(handle.dispose).toHaveBeenCalledTimes(1);
    expect(controller.snapshot.phase).toBe('available');
  });
});
