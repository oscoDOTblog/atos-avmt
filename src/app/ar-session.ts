// AR entry orchestration (docs/V1_IMPLEMENTATION.md §2.1 steps 4–6).
//
// 2D never touches the XR engine until the user asks: `preload()` dynamically
// imports the AR client and creates its world; a *separate* user click then
// calls `enter()`, which must reach `navigator.xr.requestSession` synchronously
// so the browser still sees the user activation. On session end the world is
// destroyed and the controller returns to `available`.

export type ArPhase =
  | 'checking'
  | 'unsupported'
  | 'available'
  | 'loading'
  | 'ready'
  | 'entering'
  | 'active'
  | 'error';

export interface ArSessionState {
  phase: ArPhase;
  /** Bilingual message for the last recoverable failure, if any. */
  error: string | null;
  /** Completed enter→exit cycles in this page lifetime (leak checks, A07). */
  completedCycles: number;
}

export interface ArClientCallbacks {
  /** The immersive session ended (exit button, system menu or failure). */
  onSessionEnded(): void;
}

export interface ArClientHandle {
  /**
   * Request the immersive session. Implementations MUST call
   * `navigator.xr.requestSession` before their first `await`.
   * Resolves true once the session is presenting, false if it was refused.
   */
  enter(): Promise<boolean>;
  exit(): void;
  dispose(): void;
}

export type ArClientLoader = (
  container: HTMLElement,
  callbacks: ArClientCallbacks,
) => Promise<ArClientHandle>;

export interface ArSessionDeps {
  isSupported: () => Promise<boolean>;
  load: ArClientLoader;
}

type Listener = (state: Readonly<ArSessionState>) => void;

export const AR_MESSAGES = {
  loadFailed: '空间模式加载失败 / Spatial mode failed to load',
  enterFailed:
    '无法进入增强现实，请再试一次 / Could not start AR, please try again',
} as const;

export class ArSessionController {
  private state: ArSessionState = {
    phase: 'checking',
    error: null,
    completedCycles: 0,
  };
  private handle: ArClientHandle | null = null;
  private listeners = new Set<Listener>();

  constructor(private readonly deps: ArSessionDeps) {}

  get snapshot(): Readonly<ArSessionState> {
    return this.state;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => this.listeners.delete(listener);
  }

  async detect(): Promise<void> {
    let supported = false;
    try {
      supported = await this.deps.isSupported();
    } catch {
      supported = false;
    }
    this.set({ phase: supported ? 'available' : 'unsupported' });
  }

  /** First user action: load AR code and assets. No session is requested. */
  async preload(container: HTMLElement): Promise<void> {
    if (this.state.phase !== 'available' && this.state.phase !== 'error') {
      return;
    }
    this.set({ phase: 'loading', error: null });
    try {
      this.handle = await this.deps.load(container, {
        onSessionEnded: () => this.onSessionEnded(),
      });
      this.set({ phase: 'ready' });
    } catch (error) {
      console.error('[AVMT] AR client failed to load', error);
      this.disposeHandle();
      this.set({ phase: 'error', error: AR_MESSAGES.loadFailed });
    }
  }

  /** Second user action. Call directly from the click handler. */
  enter(): Promise<void> {
    const handle = this.handle;
    if (this.state.phase !== 'ready' || handle === null) {
      return Promise.resolve();
    }
    const request = handle.enter();
    this.set({ phase: 'entering', error: null });
    return request.then(
      (presenting) => this.settleEnter(presenting),
      () => this.settleEnter(false),
    );
  }

  exit(): void {
    if (this.state.phase === 'active') this.handle?.exit();
  }

  /** Leave spatial mode without entering (or after a failed entry). */
  cancel(): void {
    if (this.state.phase === 'ready' || this.state.phase === 'error') {
      this.disposeHandle();
      this.set({ phase: 'available', error: null });
    }
  }

  dispose(): void {
    this.disposeHandle();
    this.listeners.clear();
  }

  private settleEnter(presenting: boolean): void {
    if (this.state.phase !== 'entering') return;
    if (presenting) this.set({ phase: 'active' });
    else this.set({ phase: 'ready', error: AR_MESSAGES.enterFailed });
  }

  private onSessionEnded(): void {
    const wasPresenting =
      this.state.phase === 'active' || this.state.phase === 'entering';
    if (!wasPresenting) return;
    this.disposeHandle();
    this.set({
      phase: 'available',
      completedCycles: this.state.completedCycles + 1,
    });
  }

  private disposeHandle(): void {
    const handle = this.handle;
    this.handle = null;
    try {
      handle?.dispose();
    } catch (error) {
      console.error('[AVMT] AR client dispose failed', error);
    }
  }

  private set(patch: Partial<ArSessionState>): void {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener(this.state);
  }
}

export async function isImmersiveArSupported(): Promise<boolean> {
  const xr = (navigator as Navigator & { xr?: XRSystem }).xr;
  if (!xr?.isSessionSupported) return false;
  return xr.isSessionSupported('immersive-ar');
}
