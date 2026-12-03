// AR navigation panel and controls tutorial (docs/V1_IMPLEMENTATION.md §2.1
// step 5, docs/ARCHITECTURE.md §2.2–2.3). The panel always offers recenter,
// desk placement, resize, height, sound and exit. The AR tutorial demonstrates
// select, grab/release onto a target, reposition and return to menu; its
// status is stored separately from the 2D tutorial, and skipped is not
// completed. Dev diagnostics (input, owner, placement, frame rate) appear only
// when the app runs with debug enabled.

import {
  createSystem,
  type UIKit,
  type UIKitMLAsset,
  VisibilityState,
} from '@iwsdk/core';
import type { ArClientContext } from '../../../app/ar-context.js';
import {
  AR_TUTORIAL_STEPS,
  completeStep,
  skipTutorial,
  startTutorial,
} from '../../../app/tutorial.js';
import type { OnboardingRecord } from '../../../shared/storage/onboarding.js';
import { loadArFont } from '../ui/spatial-font.js';
import type { WorkstationEvent, WorkstationSystem } from './workstation-system.js';

const PANEL_SCALE = 0.25;
const COLOR_MENU = '#54795e';
const COLOR_TUTORIAL = '#8a6232';
const STEP_DONE = '#54795e';
const STEP_CURRENT = '#bc8a4c';
const STEP_TODO = '#4a5f54';
const FPS_SAMPLE_S = 0.5;
const NOTICE_MS = 4000;

interface StepCopy {
  zh: string;
  en: string;
  body: string;
}

const STEP_COPY: Record<(typeof AR_TUTORIAL_STEPS)[number], StepCopy> = {
  select: {
    zh: '选择',
    en: 'Select',
    body: '用射线指向 好的, 按扳机或捏合. Point at OK, then pull the trigger or pinch.',
  },
  grab: {
    zh: '抓取',
    en: 'Grab and release',
    body: '抓起立方体 (握持键或捏合), 放到金色圆环上. Grab the cube (grip or pinch) and drop it on the gold ring.',
  },
  reposition: {
    zh: '定位',
    en: 'Reposition',
    body: '按 居中, 工作台会移到你面前. Press Recenter to bring the workstation in front of you.',
  },
  menu: {
    zh: '菜单',
    en: 'Menu',
    body: '按 菜单 回到主菜单. Press Menu to return to the main menu.',
  },
};

type View = 'menu' | 'tutorial';

export class PanelSystem extends createSystem({}) {
  private context: ArClientContext | null = null;
  private workstation: WorkstationSystem | null = null;
  private panel: UIKitMLAsset | undefined;
  private readonly elements = new Map<string, UIKit.Text>();
  private view: View = 'menu';
  private run: OnboardingRecord | null = null;
  /** Replays of a completed tutorial stay local and never downgrade it. */
  private persistRun = true;
  private started = false;
  private noticeTimer: ReturnType<typeof setTimeout> | undefined;
  private noticeText = '';
  private fpsFrames = 0;
  private fpsTime = 0;

  init(): void {
    this.panel = this.world.getSceneObject<UIKitMLAsset>('nav-panel');
    const ids = [
      'ws-root', 'ws-header', 'ws-title', 'ws-status', 'menu-view', 'tutorial-view', 'debug-view',
      'btn-surface-label', 'scale-value', 'height-value', 'menu-note',
      'step-0', 'step-1', 'step-2', 'step-3', 'tut-zh', 'tut-en', 'tut-body',
      'btn-tut-ok', 'btn-tut-recenter', 'btn-tut-menu',
      'dbg-input', 'dbg-owner', 'dbg-placement', 'dbg-fps',
    ];
    for (const id of ids) {
      const element = this.panel?.getElementById<UIKit.Text>(id);
      if (element) this.elements.set(id, element);
    }
    this.bind('btn-tutorial', () => this.startTutorialRun());
    this.bind('btn-recenter', () => this.workstation?.recenter());
    this.bind('btn-surface', () => this.toggleSurface());
    this.bind('btn-smaller', () => this.workstation?.stepScale(-1));
    this.bind('btn-larger', () => this.workstation?.stepScale(1));
    this.bind('btn-lower', () => this.workstation?.stepHeight(-1));
    this.bind('btn-higher', () => this.workstation?.stepHeight(1));
    this.bind('btn-sound', () => this.playSound());
    this.bind('btn-exit', () => this.world.exitXR());
    this.bind('btn-tut-ok', () => this.finishStep('select'));
    this.bind('btn-tut-recenter', () => this.workstation?.recenter());
    this.bind('btn-tut-menu', () => this.finishStep('menu'));
    this.bind('btn-tut-skip', () => this.skip());

    this.cleanupFuncs.push(
      this.world.visibilityState.subscribe((state) => {
        if (state !== VisibilityState.NonImmersive && !this.started) {
          this.started = true;
          this.onSessionStart();
        }
        if (state === VisibilityState.NonImmersive) this.started = false;
      }),
      () => clearTimeout(this.noticeTimer),
    );
    void this.applyFont();
  }

  /** Called once by the AR mount after registration. */
  configure(context: ArClientContext, workstation: WorkstationSystem): void {
    this.context = context;
    this.workstation = workstation;
    this.cleanupFuncs.push(workstation.subscribe((event) => this.onWorkstation(event)));
    const textScale = context.settings().shared.textScale;
    this.panel?.scale.setScalar(PANEL_SCALE * textScale);
    this.show('debug-view', context.debug);
    this.setView('menu');
    this.refreshStatus();
  }

  update(delta: number): void {
    if (!this.context?.debug) return;
    this.fpsFrames += 1;
    this.fpsTime += delta;
    if (this.fpsTime >= FPS_SAMPLE_S) {
      this.setText('dbg-fps', `fps ${Math.round(this.fpsFrames / this.fpsTime)}`);
      this.fpsFrames = 0;
      this.fpsTime = 0;
    }
  }

  // ---- tutorial -------------------------------------------------------------

  private onSessionStart(): void {
    const record = this.context?.tutorial();
    if (!record) return;
    if (record.status === 'not-started') this.startTutorialRun();
    else if (record.status === 'in-progress' && record.step < AR_TUTORIAL_STEPS.length) {
      this.run = { ...record };
      this.persistRun = true;
      this.setView('tutorial');
    } else this.setView('menu');
  }

  private startTutorialRun(): void {
    const stored = this.context?.tutorial();
    this.persistRun = stored?.status !== 'completed';
    this.run = startTutorial(new Date());
    if (this.persistRun) this.context?.setTutorial(this.run);
    this.setView('tutorial');
  }

  private finishStep(name: (typeof AR_TUTORIAL_STEPS)[number]): void {
    const run = this.run;
    if (!run || this.view !== 'tutorial') return;
    const index = AR_TUTORIAL_STEPS.indexOf(name);
    const next = completeStep(run, index, AR_TUTORIAL_STEPS.length, new Date());
    if (next === run) return;
    this.run = next;
    if (this.persistRun || next.status === 'completed') this.context?.setTutorial(next);
    if (next.status === 'completed') {
      this.setView('menu');
      this.notice('教程完成 Tutorial complete');
    } else {
      this.renderTutorial();
    }
  }

  private skip(): void {
    if (!this.run) return;
    const next = skipTutorial(this.run, new Date());
    this.run = null;
    if (this.persistRun) this.context?.setTutorial(next);
    this.setView('menu');
    this.notice('已跳过教程 Tutorial skipped');
  }

  private renderTutorial(): void {
    const step = this.run?.step ?? 0;
    const name = AR_TUTORIAL_STEPS[Math.min(step, AR_TUTORIAL_STEPS.length - 1)];
    const copy = STEP_COPY[name];
    for (let i = 0; i < AR_TUTORIAL_STEPS.length; i++) {
      this.elements.get(`step-${i}`)?.setProperties({
        backgroundColor: i < step ? STEP_DONE : i === step ? STEP_CURRENT : STEP_TODO,
      });
    }
    this.setText('tut-zh', copy.zh);
    this.setText('tut-en', copy.en);
    this.setText('tut-body', copy.body);
    this.show('btn-tut-ok', name === 'select');
    this.show('btn-tut-recenter', name === 'reposition');
    this.show('btn-tut-menu', name === 'menu');
    this.workstation?.setTargetVisible(name === 'grab');
  }

  private setView(view: View): void {
    this.view = view;
    this.show('menu-view', view === 'menu');
    this.show('tutorial-view', view === 'tutorial');
    this.elements.get('ws-header')?.setProperties({
      backgroundColor: view === 'tutorial' ? COLOR_TUTORIAL : COLOR_MENU,
    });
    this.setText('ws-title', view === 'tutorial' ? '操作教程 Controls tutorial' : '空间学习 Spatial Training');
    if (view === 'tutorial') this.renderTutorial();
    else this.workstation?.setTargetVisible(false);
  }

  // ---- workstation feedback ---------------------------------------------------

  private onWorkstation(event: WorkstationEvent): void {
    switch (event.type) {
      case 'release':
        if (event.onTarget && this.view === 'tutorial') this.finishStep('grab');
        this.setText('dbg-owner', `owner - (released ${event.name}${event.onTarget ? ', on target' : ''})`);
        break;
      case 'grab':
        this.setText('dbg-owner', `owner ${event.hand ?? '?'} ${event.name}`);
        break;
      case 'repositioned':
        if (this.view === 'tutorial') this.finishStep('reposition');
        break;
      case 'notice':
        this.notice(event.text);
        break;
      default:
        break;
    }
    this.refreshStatus();
  }

  private toggleSurface(): void {
    const workstation = this.workstation;
    if (!workstation) return;
    if (workstation.placement === 'previewing') workstation.recenter();
    else void workstation.startSurfacePreview();
  }

  private refreshStatus(): void {
    const ws = this.workstation;
    if (!ws) return;
    let placement: string;
    if (ws.placement === 'previewing') {
      placement = ws.previewReady ? '按扳机确认 Trigger to confirm' : '寻找桌面 Finding a desk';
    } else if (ws.placement === 'placed') placement = '桌面 On desk';
    else placement = '漂浮 Floating';
    if (!this.noticeText) this.setText('ws-status', placement);
    this.setText('btn-surface-label', ws.placement === 'previewing' ? '取消 Cancel' : '放到桌面 Desk');
    this.setText('scale-value', `${Math.round(ws.scale * 100)}%`);
    const cm = Math.round(ws.heightOffset * 1000) / 10;
    this.setText('height-value', `${cm > 0 ? '+' : ''}${cm} cm`);
    if (this.context?.debug) {
      this.setText('dbg-placement', `placement ${ws.placement} scale ${ws.scale} height ${ws.heightOffset.toFixed(3)}`);
      const sources = this.world.session?.inputSources ?? [];
      const parts: string[] = [];
      for (const source of sources) {
        if (source.handedness === 'none') continue;
        parts.push(`${source.handedness} ${source.hand ? 'hand' : 'controller'}`);
      }
      this.setText('dbg-input', `input ${parts.length > 0 ? parts.join(', ') : 'none'}`);
    }
  }

  private notice(text: string): void {
    clearTimeout(this.noticeTimer);
    this.noticeText = text;
    this.setText('ws-status', text);
    this.noticeTimer = setTimeout(() => {
      this.noticeText = '';
      this.refreshStatus();
    }, NOTICE_MS);
  }

  private playSound(): void {
    this.context?.play(this.context.assetUrl('audio/chime.mp3'), 'effect');
  }

  // ---- helpers ------------------------------------------------------------------

  private bind(id: string, handler: () => void): void {
    const button = this.panel?.getElementById(id);
    if (!button) {
      console.warn(`[AVMT] panel element #${id} missing`);
      return;
    }
    button.addEventListener('click', handler);
    this.cleanupFuncs.push(() => button.removeEventListener('click', handler));
  }

  private show(id: string, visible: boolean): void {
    this.elements.get(id)?.setProperties({ display: visible ? 'flex' : 'none' });
  }

  private setText(id: string, text: string): void {
    this.elements.get(id)?.setProperties({ text });
  }

  private async applyFont(): Promise<void> {
    try {
      const families = await loadArFont();
      const family = Object.keys(families)[0];
      const root = this.elements.get('ws-root');
      if (!family || !root) throw new Error('No font family or panel root');
      root.setProperties({ fontFamilies: families, fontFamily: family });
    } catch (error) {
      console.error('[AVMT] spatial font failed', error);
      this.notice('Chinese font failed to load');
    }
  }
}
