// AR workstation panel (ADR 0014): the 2D app at phone width, in space. A top
// bar (brand, light/dark toggle, Menu), a menu drop-down with the same routes
// as 2D, and the 2D screens as panel views: Home, Foundations, the activity
// frame, Settings, Progress and locked routes. Copy comes from
// src/app/screen-copy.ts and colours from the shared theme tokens, so the two
// clients show the same design. AR-only parts: the workstation controls
// (recenter, desk placement, size, height, exit; always reachable from the
// menu, docs/ARCHITECTURE.md §2.3), the AR controls tutorial, and the 3D
// cards and writing board above the panel during an activity. Dev
// diagnostics (input, owner, placement, frame rate) show only with debug on.

import {
  createSystem,
  type UIKit,
  type UIKitMLAsset,
  VisibilityState,
} from '@iwsdk/core';
import type { ArClientContext } from '../../../app/ar-context.js';
import { ACTIVITY_LABELS, contentRegistry, earlyIntroductions, isPlayable, LESSONS } from '../../../app/lesson-runs.js';
import { ROUTES, type BilingualText, type RouteDef, type RouteId } from '../../../app/routes.js';
import {
  COPY,
  LESSON_ACTION,
  lessonComplete,
  lessonTitle,
  nextLesson,
  resumeLabel,
  startedLessons,
  stepPreview,
  TUTORIAL_STATUS,
  tutorialAction,
} from '../../../app/screen-copy.js';
import { completedSteps, lessonQueue, lessonStatus } from '../../../core/curriculum/lesson-progress.js';
import {
  AR_TUTORIAL_STEPS,
  completeStep,
  skipTutorial,
  startTutorial,
} from '../../../app/tutorial.js';
import type { OnboardingRecord } from '../../../shared/storage/onboarding.js';
import type { Appearance, ColorScheme } from '../../../shared/storage/settings.js';
import { APPEARANCE_OPTIONS, COLOR_SCHEME_OPTIONS } from '../../../shared/ui/schemes.js';
import { resolveMode, resolveTheme, type ThemeTokens } from '../../../shared/ui/theme-tokens.js';
import { activityLayout, LESSON_STEP_SLOTS, PANEL_SCALE, screenLayout } from '../activities/card-layout.js';
import { AR_COPY, panelText } from '../ui/ar-copy.js';
import { PanelTheme, type ThemedElement } from '../ui/panel-theme.js';
import { AR_FONT_FAMILY, loadArFont } from '../ui/spatial-font.js';
import type { ActivitySystem, ActivityView } from './activity-system.js';
import type { WorkstationEvent, WorkstationSystem } from './workstation-system.js';

const STEP_SLOTS = LESSON_STEP_SLOTS;
/** Progress pips in the activity bar; longer runs show "n / m" instead. */
const PIP_SLOTS = 12;
/** Panel views; `nav-view` (the menu) and the debug rows are shown separately. */
const VIEWS = ['home', 'foundations', 'tutorial', 'settings', 'progress', 'locked', 'activity'] as const;
type View = (typeof VIEWS)[number];
/** Panel parts with Chinese text, hidden until the font atlas is ready. */
const FONT_GATED = new Set<string>(['ws-topbar', 'nav-view', ...VIEWS.map((v) => `${v}-view`)]);
/** Foundations steps that can run in AR, per lesson. */
const PLAYABLE = LESSONS.map((lesson) => ({
  lesson,
  steps: lesson.steps.filter((step) => isPlayable(step, 'ar')).slice(0, STEP_SLOTS),
}));
/** Mandarin-only status inside an activity (no English in learning activities). */
const STATUS: Record<string, string> = {
  demo: '示范',
  presenting: '请听',
  answering: '请选择',
  correction: '再看看',
  feedback: '对了',
  complete: '完成',
  loading: '',
  // Stroke Master (ADR 0011): watch the stroke order, trace, then write from memory.
  observe: '示范',
  trace: '描一描',
  recall: '写一写',
  // Memory grid (ADR 0012): remember the places, then find them.
  study: '记一记',
  find: '找一找',
};
const FPS_SAMPLE_S = 0.5;
const NOTICE_MS = 4000;

const STEP_COPY: Record<(typeof AR_TUTORIAL_STEPS)[number], { title: BilingualText; body: string }> = {
  select: {
    title: { zh: '选择', en: 'Select' },
    body: '用射线指向 好的, 按扳机或捏合. Point at OK, then pull the trigger or pinch.',
  },
  grab: {
    title: { zh: '抓取', en: 'Grab and release' },
    body: '抓起立方体 (握持键或捏合), 放到金色圆环上. Grab the cube (grip or pinch) and drop it on the gold ring.',
  },
  reposition: {
    title: { zh: '定位', en: 'Reposition' },
    body: '按 居中, 工作台会移到你面前. Press Recenter to bring the workstation in front of you.',
  },
  menu: {
    title: { zh: '菜单', en: 'Menu' },
    body: '按 菜单 回到主页. Press Menu to return Home.',
  },
};

export class PanelSystem extends createSystem({}) {
  private context: ArClientContext | null = null;
  private workstation: WorkstationSystem | null = null;
  private activities: ActivitySystem | null = null;
  private day = 0;
  private panel: UIKitMLAsset | undefined;
  private readonly elements = new Map<string, UIKit.Text | null>();
  private readonly theme = new PanelTheme();
  private tokens: ThemeTokens = resolveTheme('sao', 'dark');
  private view: View = 'home';
  private menuOpen = false;
  /** The locked route on show in the locked view. */
  private lockedRoute: RouteDef | null = null;
  private run: OnboardingRecord | null = null;
  /** Replays of a completed tutorial stay local and never downgrade it. */
  private persistRun = true;
  private started = false;
  private noticeTimer: ReturnType<typeof setTimeout> | undefined;
  private noticeText = '';
  private fpsFrames = 0;
  private fpsTime = 0;
  /** Chinese text stays hidden until the font atlas is ready, so no glyph-less boxes show. */
  private fontReady = false;
  private readonly visibility = new Map<string, boolean>();
  private systemDark = false;
  /** The step on show, for Play again. */
  private activeStep: { lessonId: string; stepId: string } | null = null;
  /** In a lesson run: the steps still to play after this one (ADR 0013). */
  private lessonQueue: string[] | null = null;
  /** The run's result has been saved as the lesson checkpoint. */
  private resultRecorded = false;
  /** That result completed the lesson. */
  private lessonFinished = false;
  /** The exit confirmation is showing (the run is paused meanwhile, as in 2D). */
  private confirming = false;
  /** The panel's laid-out height in UIKit units (it changes with the view). */
  private panelUnits = 0;

  init(): void {
    this.panel = this.world.getSceneObject<UIKitMLAsset>('nav-panel');
    for (const id of FONT_GATED) this.show(id, false);
    this.show('ws-topbar', true);
    this.theme.collect((name) => (this.panel?.document.getElementsByClassName(name) ?? []) as unknown as ThemedElement[]);
    // The panel is placed from its height, which UIKit lays out after each view change.
    const root = this.el('ws-root') as unknown as { size?: { subscribe(listener: (size: [number, number] | undefined) => void): () => void } } | null;
    const stopSize = root?.size?.subscribe((size) => {
      this.panelUnits = size?.[1] ?? 0;
      this.placePanel();
    });
    if (stopSize) this.cleanupFuncs.push(stopSize);

    this.bind('btn-menu', () => this.toggleMenu());
    this.bind('btn-mode', () => this.toggleMode());
    for (const route of ROUTES) this.bind(`nav-${route.id}`, () => this.navigate(route.id));
    this.bind('btn-nav-recenter', () => this.workstation?.recenter());
    this.bind('btn-nav-exit', () => this.world.exitXR());
    // Home
    this.bind('btn-home-resume', () => this.resumeNext());
    this.bind('btn-home-lessons', () => this.setView('foundations'));
    this.bind('btn-tutorial', () => this.startTutorialRun());
    this.bind('btn-recenter', () => this.workstation?.recenter());
    this.bind('btn-surface', () => this.toggleSurface());
    this.bind('btn-sound', () => this.playSound());
    this.bind('btn-exit', () => this.world.exitXR());
    // Tutorial
    this.bind('btn-tut-ok', () => this.finishStep('select'));
    this.bind('btn-tut-recenter', () => this.workstation?.recenter());
    this.bind('btn-tut-menu', () => this.finishStep('menu'));
    this.bind('btn-tut-skip', () => this.skip());
    // Foundations
    this.bind('btn-day-prev', () => this.stepDay(-1));
    this.bind('btn-day-next', () => this.stepDay(1));
    for (let i = 0; i < STEP_SLOTS; i++) this.bind(`btn-step-${i}`, () => this.startStep(i));
    this.bind('btn-lesson-go', () => this.startLesson());
    // Activity
    this.bind('btn-act-replay', () => this.activities?.command('replay'));
    this.bind('btn-act-pinyin', () => this.activities?.command('pinyin'));
    this.bind('btn-act-hint', () => this.activities?.command('hint'));
    this.bind('btn-act-skip', () => this.activities?.command('skip'));
    this.bind('btn-act-prev', () => this.activities?.command('previous'));
    this.bind('btn-act-next', () => this.activities?.command('next'));
    this.bind('btn-act-pause', () => this.activities?.command('pause'));
    this.bind('btn-act-resume', () => this.activities?.command('resume'));
    this.bind('btn-act-start', () => this.activities?.command('start'));
    this.bind('btn-act-continue', () => this.activities?.command('continue'));
    this.bind('btn-act-undo', () => this.activities?.command('undo'));
    this.bind('btn-act-clear', () => this.activities?.command('clear'));
    this.bind('btn-act-exit', () => this.askExit());
    this.bind('btn-exit-stay', () => this.stayInActivity());
    this.bind('btn-exit-leave', () => this.confirmExit());
    this.bind('btn-result-next', () => this.nextStep());
    this.bind('btn-act-again', () => this.playAgain());
    this.bind('btn-act-back', () => this.leaveActivity());
    // Settings
    for (const option of COLOR_SCHEME_OPTIONS) this.bind(`scheme-${option.id}`, () => this.setDisplay({ colorScheme: option.id }));
    for (const option of APPEARANCE_OPTIONS) this.bind(`appearance-${option.id}`, () => this.setDisplay({ appearance: option.id }));
    this.bind('btn-smaller', () => this.workstation?.stepScale(-1));
    this.bind('btn-larger', () => this.workstation?.stepScale(1));
    this.bind('btn-lower', () => this.workstation?.stepHeight(-1));
    this.bind('btn-higher', () => this.workstation?.stepHeight(1));
    // Locked
    this.bind('btn-locked-home', () => this.setView('home'));

    // `system` appearance follows the OS live, as in 2D.
    const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
    this.systemDark = darkQuery.matches;
    const onSystemChange = (event: MediaQueryListEvent) => {
      this.systemDark = event.matches;
      this.applyTheme();
    };
    darkQuery.addEventListener('change', onSystemChange);

    this.cleanupFuncs.push(
      this.world.visibilityState.subscribe((state) => {
        if (state !== VisibilityState.NonImmersive && !this.started) {
          this.started = true;
          this.onSessionStart();
        }
        if (state === VisibilityState.NonImmersive) this.started = false;
      }),
      () => darkQuery.removeEventListener('change', onSystemChange),
      () => clearTimeout(this.noticeTimer),
    );
    void this.applyFont();
  }

  /** Called once by the AR mount after registration. */
  configure(context: ArClientContext, workstation: WorkstationSystem, activities: ActivitySystem): void {
    this.context = context;
    this.workstation = workstation;
    this.activities = activities;
    this.cleanupFuncs.push(
      workstation.subscribe((event) => this.onWorkstation(event)),
      activities.subscribe(() => this.onActivity()),
    );
    const textScale = context.settings().shared.textScale;
    this.panel?.scale.setScalar(PANEL_SCALE * textScale);
    this.show('debug-view', context.debug);
    for (const option of COLOR_SCHEME_OPTIONS) this.el(`scheme-${option.id}-swatch`)?.setProperties({ backgroundColor: option.primary });
    this.applyTheme();
    this.setView('home');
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

  // ---- theme and copy -------------------------------------------------------

  /** Resolves the shared colour scheme and appearance (one setting for both clients). */
  private applyTheme(): void {
    const shared = this.context?.settings().shared;
    if (!shared) return;
    this.tokens = resolveTheme(shared.colorScheme, resolveMode(shared.appearance, this.systemDark));
    this.theme.apply(this.tokens);
    this.activities?.setTheme(this.tokens);
    const dark = this.tokens.mode !== 'light';
    this.show('mode-moon', dark);
    this.show('mode-sun', !dark);
    this.renderCopy();
    this.render();
  }

  private setDisplay(patch: { colorScheme?: ColorScheme; appearance?: Appearance }): void {
    if (this.context?.updateDisplaySettings(patch)) this.applyTheme();
  }

  /** As the 2D header button: flips between light and dark (classic counts as dark). */
  private toggleMode(): void {
    this.setDisplay({ appearance: this.tokens.mode === 'light' ? 'dark' : 'light' });
  }

  /** A label as 2D shows it: "主页 / HOME" (HUD look: uppercase English). */
  private label(text: BilingualText): string {
    return panelText(`${text.zh} / ${this.en(text.en)}`);
  }

  private en(text: string): string {
    return this.tokens.look === 'hud' ? text.toUpperCase() : text;
  }

  /** Copy that does not change with state. */
  private renderCopy(): void {
    this.setText('brand-zh', COPY.brand.zh);
    this.setText('brand-en', this.en(COPY.brand.en));
    this.setText('btn-menu-label', this.label(COPY.menu));
    for (const route of ROUTES) {
      this.setText(`nav-${route.id}-zh`, route.label.zh);
      this.setText(`nav-${route.id}-en`, this.en(route.label.en));
      this.show(`nav-${route.id}-lock`, route.locked !== null || AR_COPY.twoDOnly.has(route.id));
    }
    this.setText('btn-nav-recenter-label', this.label(AR_COPY.recenter));
    this.setText('btn-nav-exit-label', this.label(AR_COPY.exitAr));
    const h1 = (view: string, text: BilingualText) => {
      this.setText(`${view}-h1`, text.zh);
      this.setText(`${view}-h1-en`, this.en(text.en));
    };
    h1('home', ROUTES[0].label);
    h1('foundations', COPY.foundations);
    h1('tutorial', COPY.controlsTutorial);
    h1('settings', COPY.settings);
    h1('progress', { zh: '学习进度', en: 'Progress' });
    this.setText('home-foundations-title', this.label(COPY.foundations));
    this.setText('home-draft', panelText(`${COPY.homeDraft.zh} ${COPY.homeDraft.en}`));
    this.setText('btn-home-lessons-label', this.label(COPY.allLessons));
    this.setText('home-spatial-title', this.label(COPY.spatial));
    this.setText('btn-recenter-label', this.label(AR_COPY.recenter));
    this.setText('btn-sound-label', this.label(AR_COPY.sound));
    this.setText('btn-exit-label', this.label(AR_COPY.exitAr));
    this.setText('draft-text', panelText(`${COPY.draftNotice.zh} ${COPY.draftNotice.en}`));
    this.setText('act-pause-title', this.label(COPY.paused));
    this.setText('btn-act-resume-label', this.label(COPY.resume));
    this.setText('act-confirm-zh', panelText(COPY.leaveTitle.zh));
    this.setText('act-confirm-en', panelText(COPY.leaveTitle.en));
    this.setText('act-confirm-note', panelText(`${COPY.leaveNote.zh} / ${COPY.leaveNote.en}`));
    this.setText('btn-exit-stay-label', this.label(COPY.keepGoing));
    this.setText('btn-exit-leave-label', this.label(COPY.leave));
    this.setText('btn-result-next-label', this.label(COPY.nextStep));
    this.setText('btn-act-again-label', this.label(COPY.playAgain));
    this.setText('btn-act-back-label', this.label(COPY.backToLessons));
    this.setText('btn-tut-ok-label', this.label(AR_COPY.ok));
    this.setText('btn-tut-recenter-label', this.label(AR_COPY.recenter));
    this.setText('btn-tut-menu-label', this.label(COPY.menu));
    this.setText('btn-tut-skip-label', this.label(AR_COPY.skip));
    this.setText('settings-display-title', this.label(COPY.display));
    this.setText('settings-scheme-label', this.label(COPY.colorScheme));
    for (const option of COLOR_SCHEME_OPTIONS) this.setText(`scheme-${option.id}-text`, this.label(option));
    this.setText('settings-appearance-label', this.label(COPY.appearance));
    for (const option of APPEARANCE_OPTIONS) this.setText(`appearance-${option.id}-text`, this.label(option));
    this.setText('settings-spatial-title', this.label(COPY.spatialMode));
    this.setText('scale-name', AR_COPY.size.zh);
    this.setText('height-name', AR_COPY.height.zh);
    this.setText('progress-device-title', this.label(AR_COPY.thisDevice));
    this.setText('progress-local', panelText(`${COPY.progressLocal.zh} ${COPY.progressLocal.en}`));
    this.setText('btn-locked-home-label', this.label(COPY.backHome));
  }

  // ---- navigation -------------------------------------------------------------

  private toggleMenu(): void {
    this.menuOpen = !this.menuOpen;
    this.renderVisibility();
    this.renderMenu();
  }

  /** A route from the menu, as 2D. Leaving a running activity abandons it (as 2D does). */
  private navigate(id: RouteId): void {
    this.menuOpen = false;
    if (this.view === 'activity') this.leaveActivity();
    const route = ROUTES.find((r) => r.id === id);
    if (!route) return;
    if (id === 'tutorial') this.startTutorialRun();
    else if (id === 'home' || id === 'foundations' || id === 'settings' || id === 'progress') this.setView(id);
    else {
      this.lockedRoute = route;
      this.setView('locked');
    }
  }

  private renderMenu(): void {
    const current: RouteId | null =
      this.view === 'activity' ? 'foundations' : this.view === 'locked' ? (this.lockedRoute?.id ?? null) : this.view;
    for (const route of ROUTES) {
      const active = route.id === current;
      this.theme.state(this.el(`nav-${route.id}`), 'active', active);
      this.theme.state(this.el(`nav-${route.id}-mark`), 'active', active);
    }
  }

  private setView(view: View): void {
    this.view = view;
    this.menuOpen = false;
    this.workstation?.setTutorialObjectsVisible(view !== 'activity');
    if (view !== 'tutorial') this.workstation?.setTargetVisible(false);
    this.placePanel();
    this.render();
  }

  private renderVisibility(): void {
    this.show('nav-view', this.menuOpen);
    for (const view of VIEWS) this.show(`${view}-view`, !this.menuOpen && view === this.view);
    this.placePanel();
  }

  /** Redraws the current view (after a theme, state or data change). */
  private render(): void {
    this.renderVisibility();
    this.renderMenu();
    switch (this.view) {
      case 'home':
        this.renderHome();
        break;
      case 'foundations':
        this.renderLessons();
        break;
      case 'tutorial':
        this.renderTutorial();
        break;
      case 'settings':
        this.renderSettings();
        break;
      case 'progress':
        this.renderProgress();
        break;
      case 'locked':
        this.renderLocked();
        break;
      case 'activity':
        this.renderActivity();
        break;
    }
  }

  // ---- Home -------------------------------------------------------------------

  private renderHome(): void {
    const context = this.context;
    if (!context) return;
    const next = nextLesson(LESSONS, (id) => context.lessonProgress(id));
    this.show('btn-home-resume', next !== null);
    if (next) this.setText('btn-home-resume-label', this.label(resumeLabel(next)));
    this.theme.state(this.el('btn-home-lessons'), 'primary', next === null);
    const status = context.tutorial().status;
    this.setText('home-tutorial-status', panelText(`${COPY.arTutorial.zh} / ${COPY.arTutorial.en}: ${TUTORIAL_STATUS[status].zh} / ${TUTORIAL_STATUS[status].en}`));
    this.setText('btn-tutorial-label', this.label(tutorialAction(status)));
    this.refreshStatus();
  }

  private resumeNext(): void {
    const context = this.context;
    if (!context) return;
    const next = nextLesson(LESSONS, (id) => context.lessonProgress(id));
    const index = next ? PLAYABLE.findIndex((entry) => entry.lesson.id === next.lesson.id) : -1;
    if (index === -1) return;
    this.day = index;
    this.setView('foundations');
    this.startLesson();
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
    } else this.setView('home');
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
      this.setView('home');
      this.notice(AR_COPY.tutorialDone);
    } else {
      this.renderTutorial();
    }
  }

  private skip(): void {
    if (!this.run) return;
    const next = skipTutorial(this.run, new Date());
    this.run = null;
    if (this.persistRun) this.context?.setTutorial(next);
    this.setView('home');
    this.notice(AR_COPY.tutorialSkipped);
  }

  private renderTutorial(): void {
    const step = this.run?.step ?? 0;
    const name = AR_TUTORIAL_STEPS[Math.min(step, AR_TUTORIAL_STEPS.length - 1)];
    const copy = STEP_COPY[name];
    for (let i = 0; i < AR_TUTORIAL_STEPS.length; i++) {
      this.theme.state(this.el(`step-${i}`), 'done', i < step);
      this.theme.state(this.el(`step-${i}`), 'now', i === step);
    }
    this.setText('tut-title', this.label(copy.title));
    this.setText('tut-body', panelText(copy.body));
    this.show('btn-tut-ok', name === 'select');
    this.show('btn-tut-recenter', name === 'reposition');
    this.show('btn-tut-menu', name === 'menu');
    this.workstation?.setTargetVisible(name === 'grab');
  }

  // ---- Settings, Progress, locked routes --------------------------------------------

  private renderSettings(): void {
    const shared = this.context?.settings().shared;
    if (!shared) return;
    for (const option of COLOR_SCHEME_OPTIONS) this.theme.state(this.el(`scheme-${option.id}`), 'on', option.id === shared.colorScheme);
    for (const option of APPEARANCE_OPTIONS) this.theme.state(this.el(`appearance-${option.id}`), 'on', option.id === shared.appearance);
    this.setText('settings-scheme-detail', panelText(COLOR_SCHEME_OPTIONS.find((s) => s.id === shared.colorScheme)?.detail ?? ''));
    this.refreshStatus();
  }

  private renderProgress(): void {
    const context = this.context;
    const lessons = context ? startedLessons((id) => context.lessonProgress(id)) : [];
    this.setText(
      'progress-empty',
      lessons.length === 0
        ? panelText(`${COPY.progressEmpty.zh} ${COPY.progressEmpty.en}`)
        : lessons.map(({ lesson, done, total }) => `${this.label(lessonTitle(lesson))}: ${done} / ${total}`).join('   ·   '),
    );
    const status = this.context?.tutorial().status ?? 'not-started';
    this.setText('progress-ar', panelText(`${COPY.arTutorial.zh} / ${COPY.arTutorial.en}: ${TUTORIAL_STATUS[status].zh} / ${TUTORIAL_STATUS[status].en}`));
  }

  private renderLocked(): void {
    const route = this.lockedRoute;
    if (!route) return;
    this.setText('locked-h1', route.label.zh);
    this.setText('locked-h1-en', this.en(route.label.en));
    const reason = route.locked ?? AR_COPY.inTwoD;
    this.setText('locked-reason', panelText(`${reason.zh} ${reason.en}`));
  }

  /**
   * Screens hang from just above the mount, like a page read from the top.
   * During an activity the exercise is in the centre of view and the panel
   * (the 2D activity frame) hangs under the cards (card-layout.ts). On a desk
   * the panel rises until it clears the desk.
   */
  private placePanel(): void {
    const panel = this.panel;
    const context = this.context;
    if (!panel || !context || this.panelUnits === 0) return;
    const ws = this.workstation;
    const textScale = context.settings().shared.textScale;
    const mountY = ws?.mountY ?? 0;
    const floorY = ws?.placement === 'placed' ? 0 : undefined;
    const inActivity = this.view === 'activity';
    const layout = inActivity ? activityLayout(this.panelUnits, textScale, mountY, floorY) : screenLayout(this.panelUnits, textScale, mountY, floorY);
    panel.position.y = layout.panelY;
    this.activities?.setLift(layout.lift);
  }

  // ---- Foundations activities ------------------------------------------------------

  private stepDay(delta: number): void {
    const next = Math.min(PLAYABLE.length - 1, Math.max(0, this.day + delta));
    if (next === this.day) return;
    this.day = next;
    this.renderLessons();
  }

  private renderLessons(): void {
    const entry = PLAYABLE[this.day];
    if (!entry) return;
    this.setText('day-title', this.label(lessonTitle(entry.lesson)));
    const progress = this.context?.lessonProgress(entry.lesson.id);
    for (let i = 0; i < STEP_SLOTS; i++) {
      const step = entry.steps[i];
      // Two steps a row; an odd last step keeps its half width (the empty half is invisible).
      if (i % 2 === 0) this.show(`step-row-${i / 2}`, Boolean(step));
      this.el(`btn-step-${i}`)?.setProperties({ visibility: step ? 'visible' : 'hidden' });
      if (!step) continue;
      const done = progress?.completedStepIds.includes(step.id) ?? false;
      this.setText(`step-label-${i}`, this.label(ACTIVITY_LABELS[step.activityId]));
      this.setText(`step-preview-${i}`, stepPreview(step));
      this.show(`step-done-${i}`, done);
      this.theme.state(this.el(`btn-step-${i}`), 'done', done);
    }
    const status = progress ? lessonStatus(entry.lesson, progress) : 'not-started';
    this.setText('lesson-go-label', this.label(LESSON_ACTION[status]));
    this.show('lesson-go-play', status !== 'completed');
    this.show('lesson-go-again', status === 'completed');
    this.theme.state(this.el('btn-lesson-go'), 'secondary', status === 'completed');
    this.setText('lesson-progress', `${progress ? completedSteps(entry.lesson, progress) : 0} / ${entry.lesson.steps.length}`);
    this.show('btn-day-prev', this.day > 0);
    this.show('btn-day-next', this.day < PLAYABLE.length - 1);
  }

  private startStep(slot: number): void {
    const entry = PLAYABLE[this.day];
    const step = entry?.steps[slot];
    if (!entry || !step || this.view !== 'foundations' || this.menuOpen) return;
    this.launch(entry.lesson.id, step.id, null);
  }

  /** As in 2D: the lesson's unfinished steps in order, or all of them to replay it. */
  private startLesson(): void {
    const entry = PLAYABLE[this.day];
    const context = this.context;
    if (!entry || !context || this.view !== 'foundations') return;
    const playable = new Set(entry.steps.map((s) => s.id));
    const queue = lessonQueue(entry.lesson, context.lessonProgress(entry.lesson.id)).filter((id) => playable.has(id));
    if (queue.length > 0) this.launch(entry.lesson.id, queue[0], queue.slice(1));
  }

  private nextStep(): void {
    const step = this.activeStep;
    const queue = this.lessonQueue;
    if (!step || !queue?.length || this.view !== 'activity' || !this.activities?.view()?.result) return;
    this.launch(step.lessonId, queue[0], queue.slice(1));
  }

  private launch(lessonId: string, stepId: string, queue: string[] | null): void {
    this.confirming = false;
    if (this.activities?.startStep(lessonId, stepId)) {
      this.activeStep = { lessonId, stepId };
      this.lessonQueue = queue;
      this.resultRecorded = false;
      this.lessonFinished = false;
      this.setView('activity');
    } else {
      this.notice(AR_COPY.unavailable);
    }
  }

  private playAgain(): void {
    const step = this.activeStep;
    if (step && this.view === 'activity' && this.activities?.view()?.result) this.launch(step.lessonId, step.stepId, this.lessonQueue);
  }

  /** As in 2D: Exit pauses and asks first; answers so far are kept either way. */
  private askExit(): void {
    const view = this.activities?.view();
    if (!view || view.result || this.confirming) return;
    this.confirming = true;
    if (!view.paused) this.activities?.command('pause');
    this.renderActivity();
  }

  private stayInActivity(): void {
    if (!this.confirming) return;
    this.confirming = false;
    this.activities?.command('resume');
    this.renderActivity();
  }

  private confirmExit(): void {
    if (!this.confirming) return;
    this.confirming = false;
    this.activities?.command('exit');
  }

  private leaveActivity(): void {
    this.confirming = false;
    this.lessonQueue = null;
    this.activities?.dismiss();
    this.setView('foundations');
  }

  private onActivity(): void {
    if (this.view !== 'activity') return;
    const view = this.activities?.view();
    // Leaving mid-run abandons it and returns to the step list (as in 2D).
    if (view?.result?.status === 'abandoned') this.leaveActivity();
    else if (!view) this.setView('foundations');
    else {
      if (view.result?.status === 'completed') this.recordResult();
      this.renderActivity();
    }
  }

  /** Saves a completed step as its lesson's checkpoint, once per run (shared with 2D). */
  private recordResult(): void {
    const step = this.activeStep;
    const context = this.context;
    const lesson = LESSONS.find((l) => l.id === step?.lessonId);
    if (this.resultRecorded || !step || !context || !lesson) return;
    this.resultRecorded = true;
    const before = lessonStatus(lesson, context.lessonProgress(lesson.id));
    const authored = lesson.steps.find((s) => s.id === step.stepId);
    const introduced = this.activities?.view()?.result?.introduced ?? [];
    context.completeStep(lesson, step.stepId, authored ? earlyIntroductions(authored, introduced) : []);
    this.lessonFinished = before !== 'completed' && lessonStatus(lesson, context.lessonProgress(lesson.id)) === 'completed';
  }

  private renderActivity(): void {
    const view: ActivityView | null | undefined = this.activities?.view();
    if (!view) return;
    const label = ACTIVITY_LABELS[view.activityId];
    this.setText('act-title', label.zh);
    this.setText('act-title-en', `/ ${this.en(label.en)}`);
    const result = view.result;
    const running = !result;

    this.show('act-run', running && !view.paused && !this.confirming);
    this.show('act-pause', running && view.paused && !this.confirming);
    this.show('act-confirm', running && this.confirming);
    this.show('act-result', !running);

    if (result) {
      const lesson = LESSONS.find((l) => l.id === this.activeStep?.lessonId);
      const finished = this.lessonFinished && lesson;
      this.show('act-lesson-done', Boolean(finished));
      if (finished) this.setText('act-lesson-done', this.label(lessonComplete(lesson.day)));
      this.setText(
        'act-score',
        result.score
          ? `${result.score.correct} / ${result.score.answered}`
          : [...new Set(result.introduced.map((r) => contentRegistry.exercise(r.conceptId).hanzi))].join(' '),
      );
      const hasNext = result.status === 'completed' && (this.lessonQueue?.length ?? 0) > 0;
      this.show('btn-result-next', hasNext);
      this.theme.state(this.el('btn-act-again'), 'primary', !hasNext);
      this.show('btn-act-again', Boolean(this.activeStep));
      return;
    }

    let status: string;
    if (view.phase === 'discovery') status = view.inspected ? '' : STATUS.presenting;
    else if (view.phase === 'presenting' || view.phase === 'answering') status = view.promptMissing || view.phase === 'answering' ? STATUS.answering : STATUS.presenting;
    else if (view.countdown !== undefined) status = `${STATUS.study} ${view.countdown}`;
    else status = STATUS[view.phase] ?? '';
    this.setText('act-status', status);
    this.show('act-status', status !== '');

    // Progress pips, as 2D: done, current, to come (none during a demonstration).
    const pips = view.phase !== 'demo' && view.total <= PIP_SLOTS;
    for (let i = 0; i < PIP_SLOTS; i++) {
      const pip = this.el(`pip-${i}`);
      this.show(`pip-${i}`, pips && i < view.total);
      this.theme.state(pip, 'done', i + 1 < view.current);
      this.theme.state(pip, 'now', i + 1 === view.current);
    }
    this.show('act-count', view.phase !== 'demo' && !pips);
    this.setText('act-count', `${view.current} / ${view.total}`);

    this.show('btn-act-replay', view.canReplay);
    this.show('btn-act-pinyin', view.canPinyin);
    this.show('btn-act-hint', view.canHint);
    this.show('btn-act-skip', view.canSkip);
    this.show('btn-act-pause', !view.paused);
    this.show('btn-act-undo', view.canUndo);
    this.show('btn-act-clear', view.canClear);
    this.show('btn-act-prev', view.canPrevious);
    this.show('btn-act-next', view.canNext);
    this.show('btn-act-start', view.canStart);
    this.show('btn-act-continue', view.canContinue);
    this.show('act-body', view.canUndo || view.canClear || view.canPrevious || view.canNext || view.canStart || view.canContinue);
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
        this.notice({ zh: event.text, en: '' });
        break;
      default:
        break;
    }
    if (event.type === 'changed' || event.type === 'repositioned') this.placePanel();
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
    let placement: BilingualText;
    if (ws.placement === 'previewing') placement = ws.previewReady ? AR_COPY.confirmDesk : AR_COPY.findingDesk;
    else if (ws.placement === 'placed') placement = AR_COPY.onDesk;
    else placement = AR_COPY.floating;
    this.setText('home-placement', panelText(`${placement.zh} / ${placement.en}`));
    this.setText('btn-surface-label', this.label(ws.placement === 'previewing' ? AR_COPY.cancel : AR_COPY.desk));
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

  /** A short message in the banner under the top bar (the 2D status banners). */
  private notice(text: BilingualText): void {
    clearTimeout(this.noticeTimer);
    this.noticeText = panelText([text.zh, text.en].filter(Boolean).join(' / '));
    this.setText('ws-banner-text', this.noticeText);
    this.show('ws-banner', this.fontReady);
    this.noticeTimer = setTimeout(() => {
      this.noticeText = '';
      this.show('ws-banner', false);
    }, NOTICE_MS);
  }

  private playSound(): void {
    this.context?.play(this.context.assetUrl('audio/chime.mp3'), 'effect');
  }

  // ---- helpers ------------------------------------------------------------------

  private el(id: string): UIKit.Text | null {
    if (!this.elements.has(id)) this.elements.set(id, this.panel?.getElementById<UIKit.Text>(id) ?? null);
    return this.elements.get(id) ?? null;
  }

  private bind(id: string, handler: () => void): void {
    const element = this.el(id);
    if (!element) {
      console.warn(`[AVMT] panel element #${id} missing`);
      return;
    }
    element.addEventListener('click', handler);
    this.cleanupFuncs.push(() => element.removeEventListener('click', handler));
  }

  private show(id: string, visible: boolean): void {
    if (this.visibility.get(id) === visible && (this.fontReady || !FONT_GATED.has(id))) return;
    this.visibility.set(id, visible);
    const shown = visible && (this.fontReady || !FONT_GATED.has(id));
    this.el(id)?.setProperties({ display: shown ? 'flex' : 'none' });
  }

  private revealText(): void {
    this.fontReady = true;
    this.el('ws-loading')?.setProperties({ display: 'none' });
    for (const id of FONT_GATED) {
      const visible = this.visibility.get(id) ?? false;
      this.el(id)?.setProperties({ display: visible ? 'flex' : 'none' });
    }
    if (this.noticeText) this.show('ws-banner', true);
  }

  private setText(id: string, text: string): void {
    this.el(id)?.setProperties({ text });
  }

  private async applyFont(): Promise<void> {
    try {
      const families = await loadArFont();
      const root = this.el('ws-root');
      if (!root) throw new Error('No panel root');
      root.setProperties({ fontFamilies: families as UIKit.FontFamilies, fontFamily: AR_FONT_FAMILY });
    } catch (error) {
      console.error('[AVMT] spatial font failed', error);
      this.notice({ zh: '', en: 'Chinese font failed to load' });
    }
    this.revealText();
  }
}
