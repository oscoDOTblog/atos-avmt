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
import { ACTIVITY_LABELS, contentRegistry, isPlayable, LESSONS, stepConcepts } from '../../../app/lesson-runs.js';
import { completedSteps, lessonQueue, lessonStatus } from '../../../core/curriculum/lesson-progress.js';
import {
  AR_TUTORIAL_STEPS,
  completeStep,
  skipTutorial,
  startTutorial,
} from '../../../app/tutorial.js';
import type { OnboardingRecord } from '../../../shared/storage/onboarding.js';
import { activityLayout, LESSON_STEP_SLOTS } from '../activities/card-layout.js';
import { AR_FONT_FAMILY, loadArFont } from '../ui/spatial-font.js';
import type { ActivitySystem, ActivityView } from './activity-system.js';
import type { WorkstationEvent, WorkstationSystem } from './workstation-system.js';

const PANEL_SCALE = 0.25;
const COLOR_MENU = '#54795e';
const COLOR_TUTORIAL = '#8a6232';
const COLOR_LESSONS = '#3e5f6e';
const COLOR_ACTIVITY = '#3e5f6e';
const COLOR_PAUSED = '#4a5f54';
const COLOR_WRONG = '#a4493a';
const COLOR_DEMO = '#8a6232';
const STEP_SLOTS = LESSON_STEP_SLOTS;
/** Panel parts with Chinese text, hidden until the font atlas is ready. */
const FONT_GATED = new Set(['ws-header', 'menu-view', 'tutorial-view', 'lessons-view', 'activity-view']);
const DAY_ZH = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
/** Foundations steps that can run in M2, per lesson. */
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
/** The lessons view's Start / Resume / Replay button (ADR 0013). */
const LESSON_ACTION = { 'not-started': '开始 Start', 'in-progress': '继续 Resume', completed: '再学一次 Replay' } as const;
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

type View = 'menu' | 'tutorial' | 'lessons' | 'activity';

export class PanelSystem extends createSystem({}) {
  private context: ArClientContext | null = null;
  private workstation: WorkstationSystem | null = null;
  private activities: ActivitySystem | null = null;
  private day = 0;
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
  /** Chinese text stays hidden until the font atlas is ready, so no glyph-less boxes show. */
  private fontReady = false;
  private readonly visibility = new Map<string, boolean>();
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

  init(): void {
    this.panel = this.world.getSceneObject<UIKitMLAsset>('nav-panel');
    const ids = [
      'ws-root', 'ws-header', 'ws-title', 'ws-status', 'menu-view', 'tutorial-view', 'debug-view',
      'btn-surface-label', 'scale-value', 'height-value', 'menu-note',
      'step-0', 'step-1', 'step-2', 'step-3', 'tut-zh', 'tut-en', 'tut-body',
      'btn-tut-ok', 'btn-tut-recenter', 'btn-tut-menu',
      'dbg-input', 'dbg-owner', 'dbg-placement', 'dbg-fps',
      'lessons-view', 'activity-view', 'day-title', 'act-progress', 'act-status',
      'btn-act-replay', 'btn-act-pinyin', 'btn-act-hint', 'btn-act-skip', 'btn-act-prev', 'btn-act-next',
      'btn-act-pause', 'btn-act-resume', 'btn-act-start', 'btn-act-continue', 'btn-act-back', 'btn-act-exit',
      'btn-act-again', 'act-confirm', 'act-tools', 'btn-act-undo', 'btn-act-clear',
    ];
    for (let i = 0; i < STEP_SLOTS; i++) ids.push(`btn-step-${i}`, `step-label-${i}`, `step-done-${i}`);
    ids.push('btn-lesson-go', 'lesson-go-label', 'lesson-progress');
    for (const id of [...ids, 'ws-loading']) {
      const element = this.panel?.getElementById<UIKit.Text>(id);
      if (element) this.elements.set(id, element);
    }
    for (const id of FONT_GATED) this.show(id, id === 'ws-header' || id === 'menu-view');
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
    this.bind('btn-learn', () => this.setView('lessons'));
    this.bind('btn-lessons-back', () => this.setView('menu'));
    this.bind('btn-day-prev', () => this.stepDay(-1));
    this.bind('btn-day-next', () => this.stepDay(1));
    for (let i = 0; i < STEP_SLOTS; i++) this.bind(`btn-step-${i}`, () => this.startStep(i));
    this.bind('btn-lesson-go', () => this.startLesson());
    this.bind('btn-act-replay', () => this.activities?.command('replay'));
    this.bind('btn-act-pinyin', () => this.activities?.command('pinyin'));
    this.bind('btn-act-hint', () => this.activities?.command('hint'));
    this.bind('btn-act-skip', () => this.activities?.command('skip'));
    this.bind('btn-act-prev', () => this.activities?.command('previous'));
    this.bind('btn-act-next', () => this.activities?.command('next'));
    this.bind('btn-act-pause', () => this.activities?.command('pause'));
    this.bind('btn-act-resume', () => this.activities?.command('resume'));
    this.bind('btn-act-start', () => this.activities?.command('start'));
    // On a lesson run's result, Continue goes on to the next step.
    this.bind('btn-act-continue', () => (this.activities?.view()?.result ? this.nextStep() : this.activities?.command('continue')));
    this.bind('btn-act-undo', () => this.activities?.command('undo'));
    this.bind('btn-act-clear', () => this.activities?.command('clear'));
    this.bind('btn-act-exit', () => this.askExit());
    this.bind('btn-exit-stay', () => this.stayInActivity());
    this.bind('btn-exit-leave', () => this.confirmExit());
    this.bind('btn-act-again', () => this.playAgain());
    this.bind('btn-act-back', () => this.leaveActivity());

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
    this.placePanel();
    this.show('menu-view', view === 'menu');
    this.show('tutorial-view', view === 'tutorial');
    this.show('lessons-view', view === 'lessons');
    this.show('activity-view', view === 'activity');
    this.workstation?.setTutorialObjectsVisible(view !== 'activity');
    if (view === 'tutorial') {
      this.setHeader('操作教程 Controls tutorial', COLOR_TUTORIAL);
      this.renderTutorial();
      return;
    }
    this.workstation?.setTargetVisible(false);
    if (view === 'lessons') {
      this.setHeader('入门学习 Foundations', COLOR_LESSONS);
      this.renderLessons();
    } else if (view === 'activity') {
      this.renderActivity();
    } else {
      this.setHeader('空间学习 Spatial Training', COLOR_MENU);
    }
  }

  /**
   * As in 2D, an activity's exercise is in the centre of view and its
   * controls are underneath: the panel moves below the cards while an
   * activity shows, and back to the mount centre otherwise (card-layout.ts).
   */
  private placePanel(): void {
    const panel = this.panel;
    const context = this.context;
    if (!panel || !context) return;
    if (this.view !== 'activity') {
      panel.position.y = 0;
      this.activities?.setLift(0);
      return;
    }
    const ws = this.workstation;
    const { panelY, lift } = activityLayout(
      context.settings().shared.textScale,
      context.debug,
      ws?.mountY ?? 0,
      ws?.placement === 'placed' ? 0 : undefined,
    );
    panel.position.y = panelY + lift;
    this.activities?.setLift(lift);
  }

  private setHeader(title: string, color: string): void {
    this.setText('ws-title', title);
    this.elements.get('ws-header')?.setProperties({ backgroundColor: color });
  }

  // ---- Foundations activities (M2) ------------------------------------------------

  private stepDay(delta: number): void {
    const next = Math.min(PLAYABLE.length - 1, Math.max(0, this.day + delta));
    if (next === this.day) return;
    this.day = next;
    this.renderLessons();
  }

  private renderLessons(): void {
    const entry = PLAYABLE[this.day];
    if (!entry) return;
    this.setText('day-title', `第${DAY_ZH[entry.lesson.day] ?? entry.lesson.day}天 ${entry.lesson.titleZh}`);
    const progress = this.context?.lessonProgress(entry.lesson.id);
    for (let i = 0; i < STEP_SLOTS; i++) {
      const step = entry.steps[i];
      this.show(`btn-step-${i}`, Boolean(step));
      if (!step) {
        this.show(`step-done-${i}`, false);
        continue;
      }
      const label = ACTIVITY_LABELS[step.activityId];
      const preview = stepConcepts(step).map((id) => contentRegistry.exercise(id).hanzi).join(' ');
      this.setText(`step-label-${i}`, `${label.zh} ${label.en}  ${preview}`);
      this.show(`step-done-${i}`, progress?.completedStepIds.includes(step.id) ?? false);
    }
    const status = progress ? lessonStatus(entry.lesson, progress) : 'not-started';
    this.setText('lesson-go-label', LESSON_ACTION[status]);
    this.setText('lesson-progress', `${progress ? completedSteps(entry.lesson, progress) : 0} / ${entry.lesson.steps.length}`);
    this.show('btn-day-prev', this.day > 0);
    this.show('btn-day-next', this.day < PLAYABLE.length - 1);
  }

  private startStep(slot: number): void {
    const entry = PLAYABLE[this.day];
    const step = entry?.steps[slot];
    if (!entry || !step || this.view !== 'lessons') return;
    this.launch(entry.lesson.id, step.id, null);
  }

  /** As in 2D: the lesson's unfinished steps in order, or all of them to replay it. */
  private startLesson(): void {
    const entry = PLAYABLE[this.day];
    const context = this.context;
    if (!entry || !context || this.view !== 'lessons') return;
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
      this.notice('这个练习暂时不可用 Not available');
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
    this.setView('lessons');
  }

  private onActivity(): void {
    if (this.view !== 'activity') return;
    const view = this.activities?.view();
    // Leaving mid-run abandons it and returns to the step list (as in 2D).
    if (view?.result?.status === 'abandoned') this.leaveActivity();
    else if (!view) this.setView('lessons');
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
    context.completeStep(lesson, step.stepId);
    this.lessonFinished = before !== 'completed' && lessonStatus(lesson, context.lessonProgress(lesson.id)) === 'completed';
  }

  private renderActivity(): void {
    const view: ActivityView | null | undefined = this.activities?.view();
    if (!view) return;
    const label = ACTIVITY_LABELS[view.activityId];
    const result = view.result;
    let color = COLOR_ACTIVITY;
    if (result) color = COLOR_MENU;
    else if (view.paused) color = COLOR_PAUSED;
    else if (view.phase === 'feedback') color = COLOR_MENU;
    else if (view.phase === 'correction') color = COLOR_WRONG;
    else if (view.phase === 'demo') color = COLOR_DEMO;
    this.setHeader(label.zh, color);

    let status: string;
    const lesson = LESSONS.find((l) => l.id === this.activeStep?.lessonId);
    if (result && this.lessonFinished && lesson) status = `第${DAY_ZH[lesson.day] ?? lesson.day}天${STATUS.complete}`;
    else if (result?.score) status = STATUS.complete;
    else if (result) status = [...new Set(result.introduced.map((r) => contentRegistry.exercise(r.conceptId).hanzi))].join(' ');
    else if (this.confirming) status = '退出这个练习? Leave?';
    else if (view.paused) status = '暂停';
    else if (view.phase === 'discovery') status = view.inspected ? '' : '请听';
    else if (view.phase === 'presenting' || view.phase === 'answering') status = view.promptMissing || view.phase === 'answering' ? STATUS.answering : STATUS.presenting;
    else if (view.countdown !== undefined) status = `${STATUS.study} ${view.countdown}`;
    else status = STATUS[view.phase] ?? '';
    this.setText('act-status', status);

    let progress = view.phase === 'demo' ? '' : `${view.current} / ${view.total}`;
    if (result?.score) progress = `${result.score.correct} / ${result.score.answered}`;
    else if (result) progress = `${view.total} / ${view.total}`;
    this.setText('act-progress', progress);

    const running = !result;
    this.show('act-confirm', running && this.confirming);
    this.show('act-tools', !(running && this.confirming));
    this.show('btn-act-again', !running && Boolean(this.activeStep));
    this.show('btn-act-replay', running && view.canReplay);
    this.show('btn-act-pinyin', running && view.canPinyin);
    this.show('btn-act-hint', running && view.canHint);
    this.show('btn-act-skip', running && view.canSkip);
    this.show('btn-act-undo', running && view.canUndo);
    this.show('btn-act-clear', running && view.canClear);
    this.show('btn-act-prev', running && view.canPrevious);
    this.show('btn-act-next', running && view.canNext);
    this.show('btn-act-pause', running && !view.paused);
    this.show('btn-act-resume', running && view.paused);
    this.show('btn-act-exit', running);
    this.show('btn-act-start', running && view.canStart);
    const hasNext = !running && result?.status === 'completed' && (this.lessonQueue?.length ?? 0) > 0;
    this.show('btn-act-continue', (running && view.canContinue) || hasNext);
    this.show('btn-act-back', !running);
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
    this.visibility.set(id, visible);
    const shown = visible && (this.fontReady || !FONT_GATED.has(id));
    this.elements.get(id)?.setProperties({ display: shown ? 'flex' : 'none' });
  }

  private revealText(): void {
    this.fontReady = true;
    this.elements.get('ws-loading')?.setProperties({ display: 'none' });
    for (const id of FONT_GATED) this.show(id, this.visibility.get(id) ?? false);
  }

  private setText(id: string, text: string): void {
    this.elements.get(id)?.setProperties({ text });
  }

  private async applyFont(): Promise<void> {
    try {
      const families = await loadArFont();
      const root = this.elements.get('ws-root');
      if (!root) throw new Error('No panel root');
      root.setProperties({ fontFamilies: families as UIKit.FontFamilies, fontFamily: AR_FONT_FAMILY });
    } catch (error) {
      console.error('[AVMT] spatial font failed', error);
      this.notice('Chinese font failed to load');
    }
    this.revealText();
  }
}
