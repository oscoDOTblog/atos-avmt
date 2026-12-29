// M2 activities in AR (docs/V1_IMPLEMENTATION.md §4 M2): Object Discovery,
// Sound Hunt, Character Smash and Number Rush. Rules, question order, seeds
// and evidence come from the same core reducers and run planner as the 2D
// client; this system only presents state on 3D cards, plays prompts and
// turns ray selections (either controller or hand) into semantic actions.
//
// Cards are thin planes with canvas art (pictures, Hanzi, dots) in the
// navigation panel's plane. As in 2D, the exercise sits in the centre of view
// (prompt above, options below) and the panel's controls hang underneath
// (card-layout.ts); cards and panel never overlap. Selection uses
// RayInteractable/Pressed; only hidden cards lose RayInteractable. Blur pauses,
// session end abandons the run, and prompts stop on every exit path.
//
// Stroke Master (M3, ADR 0011 decision 14) writes on a floating board in the
// same exercise area: the trigger or pinch starts and ends a stroke, and each
// point is where that input's target ray meets the board. Strokes are checked
// by the shared reducer with the floating-AR tolerance.

import { MOTIONS } from '../../../content/data/motion.js';
import { modelMotion, type ModelMotion } from '../../../shared/ui/model-motion.js';
import { objectDisplay } from '../activities/object-display.js';
import type { ExerciseConcept } from '../../../content/registry.js';
import {
  AnimationMixer,
  AssetManager,
  Box3,
  LoopOnce,
  CanvasTexture,
  createSystem,
  type Entity,
  Group,
  Hovered,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Pressed,
  RayInteractable,
  SRGBColorSpace,
  Vector3,
  VisibilityState,
} from '@iwsdk/core';
import type { ArClientContext } from '../../../app/ar-context.js';
import {
  conceptFacts,
  contentRegistry,
  earlyIntroductions,
  findStep,
  localDate,
  metConcepts,
  planStep,
  planTrace,
  type PlannedRun,
  type WritingPlan,
} from '../../../app/lesson-runs.js';
import type { Lesson, LessonStep } from '../../../content/schema.js';
import type { ActivityResult } from '../../../core/activities/contract.js';
import type { ActivityId } from '../../../core/activities/definitions.js';
import {
  type DiscoveryAction,
  type DiscoveryState,
  reduceDiscovery,
  startDiscovery,
} from '../../../core/activities/discovery.js';
import {
  answerToSay,
  currentQuestion,
  reduceSelection,
  type SelectionAction,
  type SelectionPhase,
  type SelectionState,
  startSelection,
} from '../../../core/activities/selection.js';
import { optionTones } from '../../../core/activities/tones.js';
import {
  currentItem,
  reduceStrokeMaster,
  startStrokeMaster,
  strokeGuideShown,
  type StrokeMasterAction,
  type StrokeMasterState,
  type WritingPhase,
} from '../../../core/activities/stroke-master.js';
import {
  cellOf,
  missingCell,
  currentRound,
  currentTarget,
  MEMORY_GRID_RULES,
  PEEK_MS,
  reduceMemoryGrid,
  startMemoryGrid,
  type MemoryGridAction,
  type MemoryGridState,
} from '../../../core/activities/memory-grid.js';
import { currentOrder, orderUnits, reduceMarket, startMarket, type MarketAction, type MarketState } from '../../../core/activities/market.js';
import type { InputKind } from '../../../core/learning.js';
import { isCharacterStrokes, type CharacterStrokes } from '../../../core/writing/evaluate.js';
import type { StrokePoint } from '../../../core/writing/stroke.js';
import {
  type CardArt,
  type PictureArt,
  CARD_PX,
  artKey,
  setCardPalette,
  cardArtReady,
  colorArt,
  cardImageReady,
  drawCard,
  loadCardFont,
  useFallbackCardFont,
  loadCardDemonstration,
  loadCardImage,
  pictureArt,
  writtenArt,
} from '../activities/card-art.js';
import {
  discoverySlots,
  gridSlots,
  marketSlots,
  MAX_GRID_CELLS,
  MAX_OPTIONS,
  OPTION_SIZE_M,
  optionSlots,
  PROMPT_SIZE_M,
  promptSlot,
  type Slot,
} from '../activities/card-layout.js';
import {
  animationSeconds,
  BOARD_PX,
  drawBoard,
  drawLiveSegment,
  prepareCharacter,
  type PreparedCharacter,
} from '../activities/writing-art.js';
import { loadedDemonstration } from '../../../shared/ui/demonstration-art.js';
import { prefersReducedMotion } from '../../../shared/ui/reduced-motion.js';
import type { ThemeTokens } from '../../../shared/ui/theme-tokens.js';
import { BOARD_SIZE_M, boardSlot, onBoard, rayToBoard, writingPromptSlot, type BoardPoint } from '../activities/writing-board.js';

export type ActivityCommand =
  | 'start'
  | 'continue'
  | 'replay'
  | 'hint'
  | 'pinyin'
  | 'skip'
  | 'pause'
  | 'resume'
  | 'exit'
  | 'previous'
  | 'next'
  | 'undo'
  | 'clear';

/** Memory grid (ADR 0012): `study` while the layout shows, `find` while recalling places. */
export type ActivityPhase = SelectionPhase | 'discovery' | WritingPhase | 'loading' | 'study' | 'find';

/** What the panel shows for the running (or just finished) activity. */
export interface ActivityView {
  activityId: ActivityId;
  phase: ActivityPhase;
  current: number;
  total: number;
  paused: boolean;
  inspected: boolean;
  canStart: boolean;
  canContinue: boolean;
  canReplay: boolean;
  canHint: boolean;
  /** Pinyin is hidden until asked for (ADR 0007). */
  canPinyin: boolean;
  canSkip: boolean;
  canPrevious: boolean;
  canNext: boolean;
  /** Writing: remove the last accepted stroke, or all of them. */
  canUndo: boolean;
  canClear: boolean;
  /** Audio prompt could not be played; pinyin is shown instead. */
  promptMissing: boolean;
  /** Memory grid: whole seconds of study left. */
  countdown?: number;
  result?: ActivityResult;
}

const FACE_LIVE = 0xffffff;
const FACE_DIM = 0x8a8a8a;
const FRAME_BORDER = 1.12;
const HOVER_SCALE = 1.08;
const FACE_OFFSET_M = 0.002;
const PROMPT_SLOT_INDEX = -1;
/** The card that shows the market basket: the first one the stall never uses. */
const BASKET_SLOT_INDEX = MAX_OPTIONS;
/** Longest stroke kept, in samples (about 14 s at 72 Hz); later samples are dropped. */
const MAX_STROKE_POINTS = 1024;
/** Samples closer than this (surface units) to the previous one are skipped. */
const MIN_SAMPLE_STEP = 0.004;
const REJECT_SHOW_MS = 1500;
/** Number Order's demonstration steps through the numbers in order (as in 2D). */
const DEMO_STEP_SECONDS = 0.9;
/** The finished character stays on screen briefly after the animation. */
const ANIMATION_HOLD_SECONDS = 0.4;

interface Card {
  entity: Entity;
  frame: Mesh;
  frameMaterial: MeshBasicMaterial;
  faceMaterial: MeshBasicMaterial;
  ctx: CanvasRenderingContext2D;
  texture: CanvasTexture;
  art: string;
  model?: Group;
  modelKey?: string;
  motion?: ModelMotion;
  /** Option index, or -1 for the prompt card. */
  slot: number;
  /** Size relative to an option card (memory grids shrink to fit). */
  scale: number;
  /** Accepts a selection now. */
  live: boolean;
  interactive: boolean;
}

interface WritingRun {
  kind: 'writing';
  plan: WritingPlan;
  /** Null while the stroke data loads. */
  state: StrokeMasterState | null;
  /** Prepared board art, aligned with the config's items. */
  prepared: PreparedCharacter[];
}

interface MemoryRun {
  kind: 'memory';
  state: MemoryGridState;
}

interface MarketRun {
  kind: 'market';
  state: MarketState;
}

interface DiscoveryRun {
  kind: 'discovery';
  state: DiscoveryState;
  /** Stroke data of the words traced as they are met (ADR 0022). */
  traces?: WritingPlan['characters'];
}

type Run =
  | { kind: 'selection'; state: SelectionState }
  | DiscoveryRun
  | WritingRun
  | MemoryRun
  | MarketRun;

interface Board {
  entity: Entity;
  frame: Mesh;
  face: Mesh;
  frameMaterial: MeshBasicMaterial;
  faceMaterial: MeshBasicMaterial;
  ctx: CanvasRenderingContext2D;
  texture: CanvasTexture;
  interactive: boolean;
}

/** Stroke data per file, kept for the page session. */
const templates = new Map<string, CharacterStrokes>();

export class ActivitySystem extends createSystem({
  pressed: { required: [RayInteractable, Pressed] },
  hovered: { required: [RayInteractable, Hovered] },
}) {
  private context: ArClientContext | null = null;
  private stage!: Group;
  private readonly cards: Card[] = [];
  /** Frame colours per card state (setTheme). */
  private readonly frames = { idle: 0x1e2024, demo: 0xffc94d, ok: 0xf5a800, wrong: 0xff9a8c };
  private readonly byEntity = new Map<Entity, Card>();
  private optionGeometry!: PlaneGeometry;
  private promptGeometry!: PlaneGeometry;
  private run: Run | null = null;
  private result: ActivityResult | null = null;
  private activityId: ActivityId | null = null;
  /** The discovery that waits while its current word is traced (ADR 0022). */
  private waiting: DiscoveryRun | null = null;
  /** While unmet words are introduced: the step and its own run, which follows (ADR 0020). */
  private following: { lesson: Lesson; step: LessonStep; planned: PlannedRun } | null = null;
  /** The step being played and the date it was started, until its answers are saved. */
  private started: { stepId: string; date: string } | null = null;
  private promptToken = 0;
  private promptMissing = false;
  /** Discovery pinyin for the current item (free: discovery is not scored). */
  private discoveryPinyin = false;
  private lastKey = '';
  private lastInput: InputKind = 'controller';
  private session: XRSession | null = null;
  private readonly listeners = new Set<() => void>();
  // Writing board and the stroke being drawn (preallocated: sampled every frame).
  private board!: Board;
  private boardGeometry!: PlaneGeometry;
  private boardDirty = false;
  /** Seconds into the stroke-order animation, or null. */
  private animation: number | null = null;
  private drawing: XRHandedness | null = null;
  private drawingInput: InputKind = 'controller';
  private strokeStartMs = 0;
  private readonly live = new Float32Array(MAX_STROKE_POINTS * 3);
  private liveCount = 0;
  private readonly rejected = new Float32Array(MAX_STROKE_POINTS * 2);
  private rejectedCount = 0;
  private rejectedMs = 0;
  private readonly rayOrigin = new Vector3();
  private readonly rayDirection = new Vector3();
  private readonly boardInverse = new Matrix4();
  private readonly boardPoint: BoardPoint = { x: 0, y: 0 };
  // Memory grid timers, advanced in update() while not paused.
  private studyLeftMs = 0;
  private countdown = 0;
  private peekLeftMs = 0;
  private demoSeconds = 0;
  private demoIndex = 0;
  /** Time in the current item's demonstration (ADR 0017); past its end it holds the last frame. */
  private demonstrationSeconds = Infinity;
  private demonstration: CardArt | null = null;

  init(): void {
    this.optionGeometry = new PlaneGeometry(OPTION_SIZE_M, OPTION_SIZE_M);
    this.promptGeometry = new PlaneGeometry(PROMPT_SIZE_M, PROMPT_SIZE_M);
    this.stage = new Group();
    this.stage.name = 'activity-stage';
    this.stage.visible = false;
    const mount = this.world.getSceneEntity('nav-mount');
    const stageEntity = this.world.createTransformEntity(this.stage, mount ? { parent: mount } : undefined);
    this.cards.push(this.createCard(stageEntity, PROMPT_SLOT_INDEX, this.promptGeometry));
    for (let i = 0; i < Math.max(MAX_OPTIONS, MAX_GRID_CELLS); i++) this.cards.push(this.createCard(stageEntity, i, this.optionGeometry));
    this.boardGeometry = new PlaneGeometry(BOARD_SIZE_M, BOARD_SIZE_M);
    this.board = this.createBoard(stageEntity);

    this.cleanupFuncs.push(
      this.queries.pressed.subscribe('qualify', (entity) => this.onPressed(entity)),
      this.queries.hovered.subscribe('qualify', (entity) => this.setHover(entity, true)),
      this.queries.hovered.subscribe('disqualify', (entity) => this.setHover(entity, false)),
      this.world.visibilityState.subscribe((state) => this.onVisibility(state)),
      () => this.endRun(),
      () => this.detachSession(),
      () => {
        for (const card of this.cards) {
          this.clearModel(card);
          card.texture.dispose();
          card.faceMaterial.dispose();
          card.frameMaterial.dispose();
        }
        this.optionGeometry.dispose();
        this.promptGeometry.dispose();
        this.board.texture.dispose();
        this.board.faceMaterial.dispose();
        this.board.frameMaterial.dispose();
        this.boardGeometry.dispose();
        this.listeners.clear();
      },
    );
  }

  /** Called once by the AR mount after registration. */
  configure(context: ArClientContext): void {
    this.context = context;
    loadCardFont(context.assetUrl('fonts/avmt-sc-subset.otf'))
      .catch((error: unknown) => {
        console.error('[AVMT] card font failed', error);
        useFallbackCardFont();
      })
      .then(() => this.redrawAll());
  }

  /**
   * Card colours follow the shared theme, as the 2D answer tiles (ADR 0014):
   * frames show the idle tile edge, a demonstration, a right and a wrong answer.
   */
  setTheme(tokens: ThemeTokens): void {
    const hex = (value: string) => parseInt(value.slice(1), 16);
    this.frames.idle = hex(tokens.look === 'hud' ? tokens.strip : tokens.line);
    this.frames.demo = hex(tokens.highlight);
    this.frames.ok = hex(tokens.fill);
    this.frames.wrong = hex(tokens.error);
    setCardPalette({
      tile: tokens.control,
      ink: tokens.controlText,
      mark: tokens.fill,
      onMark: tokens.onFill,
      line: tokens.line,
      edge: tokens.look === 'hud' ? 'underline' : 'outline',
      caption: tokens.card,
      captionInk: tokens.cardText,
    });
    for (const card of this.cards) card.frameMaterial.color.setHex(this.frames.idle);
    if (this.board) this.board.frameMaterial.color.setHex(this.frames.idle);
    this.redrawAll();
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  get running(): boolean {
    return this.run !== null && this.result === null;
  }

  /** Plans and starts a Foundations step; returns false if it cannot run in M2. */
  startStep(lessonId: string, stepId: string): boolean {
    const found = findStep(lessonId, stepId);
    const context = this.context;
    if (!found || !context) return false;
    const date = localDate(new Date());
    const attempt = context.beginRun(stepId, date);
    const { introduction, run: planned } = planStep(
      found.lesson,
      found.step,
      { profileId: context.profileId(), localDate: date, attempt, mode: 'ar' },
      metConcepts((id) => context.lessonProgress(id)),
    );
    // Checked before the introduction, so it never leads to a step that cannot run.
    const run = this.createRun(planned);
    if (!run) return false;
    if (introduction) {
      this.beginRun({ kind: 'discovery', state: startDiscovery(introduction, performance.now()) }, 'object-discovery');
      this.following = { ...found, planned };
    } else {
      this.beginRun(run, found.step.activityId);
    }
    this.started = { stepId, date };
    return true;
  }

  private createRun(planned: PlannedRun): Run | null {
    const now = performance.now();
    if (planned.kind === 'selection') {
      const started = startSelection(planned.config, conceptFacts(), now);
      return started.ok ? { kind: 'selection', state: started.state } : null;
    }
    if (planned.kind === 'discovery') return { kind: 'discovery', state: startDiscovery(planned.config, now), traces: planned.traces };
    if (planned.kind === 'writing') return { kind: 'writing', plan: planned, state: null, prepared: [] };
    if (planned.kind === 'memory') {
      const started = startMemoryGrid(planned.config, conceptFacts(), now);
      return started.ok ? { kind: 'memory', state: started.state } : null;
    }
    if (planned.kind === 'market') {
      const started = startMarket(planned.config, conceptFacts(), now);
      return started.ok ? { kind: 'market', state: started.state } : null;
    }
    return null;
  }

  private beginRun(run: Run, activityId: ActivityId): void {
    this.endRun();
    this.run = run;
    this.result = null;
    this.activityId = activityId;
    this.lastKey = '';
    this.promptMissing = false;
    this.discoveryPinyin = false;
    this.resetMemoryTimers(run.kind === 'memory' ? run.state : null);
    this.stage.visible = true;
    if (run.kind === 'writing') void this.loadWriting(run);
    this.afterChange();
  }

  command(command: ActivityCommand): void {
    const run = this.run;
    if (!run || this.result) return;
    const atMs = performance.now();
    if (run.kind === 'writing') return this.writingCommand(command, atMs);
    if (run.kind === 'memory') return this.memoryCommand(run, command, atMs);
    if (run.kind === 'market') return this.marketCommand(run, command, atMs);
    if (run.kind === 'discovery') {
      switch (command) {
        case 'replay':
          this.dispatchDiscovery({ type: 'replay', atMs });
          void this.presentDiscovery();
          return;
        case 'pinyin':
          if (this.discoveryPinyin || run.state.clock.paused) return;
          this.discoveryPinyin = true;
          this.render();
          this.emit();
          return;
        case 'previous':
        case 'next':
        case 'pause':
        case 'resume':
          return this.dispatchDiscovery({ type: command, atMs });
        case 'exit':
          this.stopPrompt();
          return this.dispatchDiscovery({ type: 'cancel', atMs });
        default:
          return;
      }
    }
    switch (command) {
      case 'start':
      case 'continue':
      case 'pause':
      case 'resume':
        return this.dispatchSelection({ type: command, atMs });
      case 'hint':
        return this.dispatchSelection({ type: 'hint', kind: 'visual', atMs });
      case 'pinyin':
        return this.dispatchSelection({ type: 'hint', kind: 'pinyin', atMs });
      case 'skip':
        this.stopPrompt();
        return this.dispatchSelection({ type: 'skip', atMs });
      case 'replay':
        return this.replaySelection();
      case 'exit':
        this.stopPrompt();
        return this.dispatchSelection({ type: 'cancel', atMs });
      default:
        return;
    }
  }

  /** Raises the cards with the panel when the activity must clear a desk (card-layout.ts). */
  setLift(lift: number): void {
    this.stage.position.y = lift;
  }

  /** Clears a finished run (the panel's Back). */
  dismiss(): void {
    this.endRun();
    this.emit();
  }

  view(): ActivityView | null {
    const run = this.run;
    if (!run || !this.activityId) return null;
    if (run.kind === 'writing') return this.writingView(run, this.activityId);
    if (run.kind === 'memory') return this.memoryView(run, this.activityId);
    if (run.kind === 'market') return this.marketView(run, this.activityId);
    if (run.kind === 'discovery') {
      const s = run.state;
      const current = s.config.conceptIds[s.index];
      const inspected = s.inspected.includes(current);
      const live = !s.complete && !s.clock.paused;
      return {
        activityId: this.activityId,
        phase: s.complete ? 'complete' : 'discovery',
        current: s.index + 1,
        total: s.config.conceptIds.length,
        paused: s.clock.paused,
        inspected,
        canStart: false,
        canContinue: false,
        canReplay: live,
        canHint: false,
        canPinyin: live && !this.discoveryPinyin,
        canSkip: false,
        canPrevious: live && s.index > 0,
        canNext: live && inspected,
        canUndo: false,
        canClear: false,
        promptMissing: this.promptMissing,
        result: s.result,
      };
    }
    const s = run.state;
    const q = currentQuestion(s);
    const live = s.phase !== 'complete' && !s.clock.paused;
    return {
      activityId: this.activityId,
      phase: s.phase,
      current: s.phase === 'demo' ? 0 : s.index + 1,
      total: s.questions.length,
      paused: s.clock.paused,
      inspected: false,
      canStart: live && s.phase === 'demo',
      canContinue: live && (s.phase === 'feedback' || s.phase === 'correction'),
      canReplay: live && this.canReplay(s),
      canHint: live && s.phase === 'answering' && !s.hints.includes('visual') && (q?.options.length ?? 0) > 2,
      canPinyin: live && !s.pinyinShown,
      canSkip: live && (s.phase === 'presenting' || s.phase === 'answering'),
      canPrevious: false,
      canNext: false,
      canUndo: false,
      canClear: false,
      promptMissing: this.promptMissing,
      result: s.result,
    };
  }

  // ---- selection --------------------------------------------------------------

  private dispatchSelection(action: SelectionAction): void {
    const run = this.run;
    if (run?.kind !== 'selection') return;
    const next = reduceSelection(run.state, action);
    if (next === run.state) return;
    run.state = next;
    if (next.phase === 'complete') this.finish(next.result);
    this.afterChange();
  }

  /** Replay never reveals an answer: picture and quantity prompts stay silent until resolved. */
  private canReplay(s: SelectionState): boolean {
    const q = currentQuestion(s);
    return q?.prompt.kind === 'audio' || s.phase === 'correction' || s.phase === 'feedback';
  }

  private replaySelection(): void {
    const run = this.run;
    if (run?.kind !== 'selection') return;
    const q = currentQuestion(run.state);
    if (!q || !this.canReplay(run.state) || run.state.clock.paused) return;
    this.dispatchSelection({ type: 'replay', atMs: performance.now() });
    if (run.state.phase === 'presenting') void this.presentSelection();
    else void this.speak(q.targetConceptId);
  }

  private async presentSelection(): Promise<void> {
    const run = this.run;
    if (run?.kind !== 'selection') return;
    const q = currentQuestion(run.state);
    if (!q || run.state.clock.paused) return;
    this.promptMissing = false;
    if (q.prompt.kind !== 'audio') {
      if (run.state.phase === 'presenting') this.dispatchSelection({ type: 'prompt-ready', atMs: performance.now() });
      return;
    }
    const missing = await this.speak(q.prompt.conceptId);
    if (missing === null || this.run !== run) return;
    this.promptMissing = missing;
    if (run.state.phase === 'presenting' && !run.state.clock.paused) {
      this.dispatchSelection({ type: 'prompt-ready', atMs: performance.now(), degraded: missing });
    } else {
      this.render();
      this.emit();
    }
  }

  private selectOption(index: number): void {
    const run = this.run;
    if (run?.kind !== 'selection') return;
    const s = run.state;
    const q = currentQuestion(s);
    const conceptId = q?.options[index];
    if (!q || !conceptId || s.phase !== 'answering') return;
    this.dispatchSelection({ type: 'select', conceptId, inputKind: this.lastInput, atMs: performance.now() });
    const phase = run.state.phase;
    if (run.state === s || phase === s.phase) return;
    if (phase === 'feedback') {
      this.context?.play(this.context.assetUrl('audio/chime.mp3'), 'effect');
      void this.speak(answerToSay(q));
    } else if (phase === 'correction') {
      void this.speak(answerToSay(q));
    }
  }

  // ---- discovery ----------------------------------------------------------------

  private dispatchDiscovery(action: DiscoveryAction): void {
    const run = this.run;
    if (run?.kind !== 'discovery') return;
    const next = reduceDiscovery(run.state, action);
    if (next === run.state) return;
    if (next.index !== run.state.index) this.discoveryPinyin = false;
    run.state = next;
    const following = this.following;
    if (following && next.result?.status === 'completed') {
      // The words are introduced: save that and go straight on to the step.
      this.context?.recordIntroduced(following.lesson.id, earlyIntroductions(following.step, next.result.introduced));
      const step = this.createRun(following.planned);
      if (step) return this.beginRun(step, following.step.activityId);
    }
    if (next.tracing) return this.beginTrace(run);
    if (next.complete) this.finish(next.result);
    this.afterChange();
  }

  /** Traces the word just shown on the writing board, as part of the same activity. */
  private beginTrace(discovery: DiscoveryRun): void {
    this.stopPrompt();
    const { config, index } = discovery.state;
    this.waiting = discovery;
    const run: WritingRun = { kind: 'writing', plan: planTrace(config, discovery.traces ?? [], config.conceptIds[index]), state: null, prepared: [] };
    this.run = run;
    this.lastKey = '';
    void this.loadWriting(run);
    this.afterChange();
  }

  /** Back to the words, with what the trace recorded (null if it could not be shown). */
  private endTrace(discovery: DiscoveryRun, result: ActivityResult | null): void {
    this.stopPrompt();
    this.cancelStroke();
    this.rejectedCount = 0;
    this.animation = null;
    this.showBoard(false);
    this.waiting = null;
    this.run = discovery;
    this.lastKey = '';
    this.promptMissing = false;
    this.dispatchDiscovery({ type: 'traced', result, atMs: performance.now() });
  }

  /** Plays the item; it counts as shown once the audio attempt is over. */
  private async presentDiscovery(): Promise<void> {
    const run = this.run;
    if (run?.kind !== 'discovery' || run.state.clock.paused) return;
    this.cards[0]?.motion?.replay();
    this.demonstrationSeconds = prefersReducedMotion(this.context?.settings().shared.reducedMotion ?? 'system') ? Infinity : 0;
    const missing = await this.speak(run.state.config.conceptIds[run.state.index]);
    if (missing === null || this.run !== run) return;
    this.promptMissing = missing;
    this.dispatchDiscovery({ type: 'inspect', atMs: performance.now() });
  }

  /** Plays the item's demonstration on the referent card; idle once it holds its last frame. */
  private updateDiscovery(run: Extract<Run, { kind: 'discovery' }>, delta: number): void {
    const art = this.demonstration;
    if (this.result || run.state.clock.paused) return;
    const motion = this.cards[0].motion;
    if (motion) return motion.advance(delta);
    if (art?.kind !== 'demonstration') return;
    const demo = loadedDemonstration(art.url);
    if (!demo || this.demonstrationSeconds > demo.seconds) return;
    this.demonstrationSeconds += delta;
    const prompt = this.cards[0];
    drawCard(prompt.ctx, art, this.demonstrationSeconds);
    prompt.texture.needsUpdate = true;
  }

  // ---- memory grid (ADR 0012) --------------------------------------------------------

  private resetMemoryTimers(s: MemoryGridState | null): void {
    this.studyLeftMs = s ? MEMORY_GRID_RULES[s.config.activityId].studyMs : 0;
    this.countdown = Math.ceil(this.studyLeftMs / 1000);
    this.peekLeftMs = 0;
    this.demoSeconds = 0;
    this.demoIndex = 0;
  }

  private memoryView(run: MemoryRun, activityId: ActivityId): ActivityView {
    const s = run.state;
    const perRound = currentRound(s).targets.length;
    const live = s.phase !== 'complete' && !s.clock.paused;
    const spoken = s.config.activityId === 'memory-chamber';
    const phase: ActivityPhase = s.phase === 'study' ? 'study' : s.phase === 'recall' ? 'find' : s.phase;
    return {
      activityId,
      phase,
      current: s.phase === 'demo' ? 0 : s.round * perRound + Math.min(s.step + 1, perRound),
      total: s.rounds.length * perRound,
      paused: s.clock.paused,
      inspected: false,
      canStart: live && s.phase === 'demo',
      // Continue hides the layout early while studying.
      canContinue: live && (s.phase === 'study' || s.phase === 'feedback' || s.phase === 'correction'),
      canReplay: live && spoken && (s.phase === 'demo' || s.phase === 'recall' || s.phase === 'correction'),
      canHint: live && s.phase === 'recall' && s.hints.length === 0 && this.peekLeftMs <= 0,
      canPinyin: false,
      canSkip: live && s.phase === 'recall',
      canPrevious: false,
      canNext: false,
      canUndo: false,
      canClear: false,
      promptMissing: false,
      countdown: s.phase === 'study' ? this.countdown : undefined,
      result: s.result,
    };
  }

  private memoryCommand(run: MemoryRun, command: ActivityCommand, atMs: number): void {
    const s = run.state;
    switch (command) {
      case 'start':
      case 'pause':
      case 'resume':
        return this.dispatchMemory({ type: command, atMs });
      case 'continue':
        return this.dispatchMemory({ type: s.phase === 'study' ? 'hide' : 'continue', atMs });
      case 'hint':
        if (this.peekLeftMs > 0) return;
        this.peekLeftMs = PEEK_MS;
        this.dispatchMemory({ type: 'hint', kind: 'peek', atMs });
        if (run.state === s) this.peekLeftMs = 0;
        return;
      case 'replay': {
        const target = currentTarget(s);
        if (target && !s.clock.paused && s.config.activityId === 'memory-chamber') void this.speak(target);
        return;
      }
      case 'skip':
        this.stopPrompt();
        return this.dispatchMemory({ type: 'skip', atMs });
      case 'exit':
        this.stopPrompt();
        return this.dispatchMemory({ type: 'cancel', atMs });
      default:
        return;
    }
  }

  private dispatchMemory(action: MemoryGridAction): void {
    const run = this.run;
    if (run?.kind !== 'memory') return;
    const before = run.state;
    const next = reduceMemoryGrid(before, action);
    if (next === before) return;
    run.state = next;
    // An answer or a skip ends the peek; a new round studies for the full time.
    if (action.type === 'select' || action.type === 'skip') this.peekLeftMs = 0;
    if (next.phase === 'study' && (before.phase !== 'study' || before.round !== next.round)) this.resetMemoryTimers(next);
    if (next.phase === 'feedback' && before.phase !== 'feedback') this.context?.play(this.context.assetUrl('audio/chime.mp3'), 'effect');
    if (next.phase === 'complete') this.finish(next.result);
    this.afterChange();
  }

  private selectCell(cell: number): void {
    const run = this.run;
    if (run?.kind !== 'memory') return;
    const s = run.state;
    const asked = currentTarget(s);
    this.dispatchMemory({ type: 'select', cell, inputKind: this.lastInput, atMs: performance.now() });
    // After a miss, name the item while its place is shown.
    if (asked && run.state !== s && run.state.phase === 'correction') void this.speak(asked);
  }

  /** Study time, the peek and Number Order's demonstration; allocation-free unless something changes. */
  private updateMemory(run: MemoryRun, delta: number): void {
    const s = run.state;
    if (s.clock.paused || this.result) return;
    const ms = delta * 1000;
    if (s.phase === 'study') {
      this.studyLeftMs -= ms;
      if (this.studyLeftMs <= 0) return this.dispatchMemory({ type: 'hide', atMs: performance.now() });
      const seconds = Math.ceil(this.studyLeftMs / 1000);
      if (seconds !== this.countdown) {
        this.countdown = seconds;
        this.emit();
      }
    }
    if (this.peekLeftMs > 0) {
      this.peekLeftMs -= ms;
      if (this.peekLeftMs <= 0) {
        this.peekLeftMs = 0;
        this.render();
        this.emit();
      }
    }
    if (s.phase === 'demo' && s.config.activityId === 'number-order') {
      this.demoSeconds += delta;
      const index = Math.floor(this.demoSeconds / DEMO_STEP_SECONDS) % currentRound(s).targets.length;
      if (index !== this.demoIndex) {
        this.demoIndex = index;
        this.render();
      }
    }
  }

  private renderMemory(run: MemoryRun, prompt: Card, cells: readonly Card[]): void {
    const s = run.state;
    const round = currentRound(s);
    const ordering = s.config.activityId === 'number-order';
    const paused = s.clock.paused;
    const target = currentTarget(s);
    const correcting = s.phase === 'correction' && target !== undefined ? cellOf(s, target) : -1;
    const layoutUp = s.phase === 'study' || s.phase === 'demo' || s.phase === 'feedback' || this.peekLeftMs > 0;
    const demoCell = s.phase === 'demo' ? cellOf(s, round.targets[ordering ? this.demoIndex % round.targets.length : 0]) : -1;

    this.place(prompt, promptSlot());
    prompt.faceMaterial.color.setHex(FACE_LIVE);
    if (ordering) {
      const items = round.targets.map((id, i) => {
        const shown = s.phase === 'demo' ? i <= this.demoIndex : s.phase === 'feedback' || s.found.includes(cellOf(s, id));
        return shown ? contentRegistry.exercise(id).hanzi : '';
      });
      this.paint(prompt, { kind: 'sequence', items, next: s.phase === 'recall' || s.phase === 'correction' ? s.step : -1 });
      prompt.frameMaterial.color.setHex(s.phase === 'feedback' ? this.frames.ok : this.frames.idle);
      this.show(prompt, true, false);
    } else if (target && s.phase !== 'study' && s.config.activityId === 'memory-chamber') {
      this.paint(prompt, this.picture(contentRegistry.exercise(target)));
      prompt.frameMaterial.color.setHex(s.phase === 'demo' ? this.frames.demo : this.frames.idle);
      this.show(prompt, true, !paused);
    } else {
      this.show(prompt, false, false);
    }

    const { slots, scale } = gridSlots(round.columns, round.rows);
    const live = !paused && s.phase === 'recall';
    for (let i = 0; i < cells.length; i++) {
      const card = cells[i];
      const id = round.cells[i];
      if (id === undefined) {
        this.show(card, false, false);
        continue;
      }
      if (round.choicesFrom !== undefined) {
        const item = missingCell(s, i, this.peekLeftMs > 0);
        if (!item || (!item.gap && !item.id)) {
          this.show(card, false, false);
          continue;
        }
        this.place(card, slots[i], scale);
        this.paint(card, item.id ? this.picture(contentRegistry.exercise(item.id)) : { kind: 'hanzi', text: '?' });
        const frame = i === correcting || s.found.includes(i) ? this.frames.ok
          : s.wrongCell === i ? this.frames.wrong : item.live ? this.frames.demo : this.frames.idle;
        card.frameMaterial.color.setHex(frame);
        // The pictures to remember are as bright as the choices; the frames tell them apart.
        card.faceMaterial.color.setHex(FACE_LIVE);
        this.show(card, true, item.live);
        continue;
      }
      const found = s.found.includes(i);
      const wrong = s.phase === 'correction' && s.wrongCell === i;
      const faceUp = layoutUp || found || i === correcting;
      this.place(card, slots[i], scale);
      let art: CardArt = { kind: 'back' };
      if (faceUp && id !== null) art = ordering ? writtenArt(contentRegistry.exercise(id), false) : this.picture(contentRegistry.exercise(id));
      else if (faceUp) art = { kind: 'blank' };
      this.paint(card, art);
      let frame = this.frames.idle;
      if (i === correcting || (found && s.phase !== 'feedback')) frame = this.frames.ok;
      else if (wrong) frame = this.frames.wrong;
      else if (i === demoCell) frame = this.frames.demo;
      card.frameMaterial.color.setHex(frame);
      card.faceMaterial.color.setHex(wrong || (faceUp && id === null) ? FACE_DIM : FACE_LIVE);
      this.show(card, true, live && !found);
    }
  }

  // ---- market -----------------------------------------------------------------------

  private marketView(run: MarketRun, activityId: ActivityId): ActivityView {
    const s = run.state;
    const live = s.phase !== 'complete' && !s.clock.paused;
    const filled = live && s.phase === 'answering' && s.basket.length > 0;
    const { stall, order } = currentOrder(s);
    return {
      activityId,
      phase: s.phase,
      current: s.index + 1,
      total: s.questions.length,
      paused: s.clock.paused,
      inspected: false,
      canStart: false,
      // Hands the basket over, then goes on to the next order.
      canContinue: filled || (live && (s.phase === 'feedback' || s.phase === 'correction')),
      canReplay: live,
      canHint: live && s.phase === 'answering' && !s.hints.includes('visual') && stall.length > order.lines.length + 1,
      canPinyin: live && !s.pinyinShown,
      canSkip: live && (s.phase === 'presenting' || s.phase === 'answering'),
      canPrevious: false,
      canNext: false,
      canUndo: filled,
      canClear: filled,
      promptMissing: this.promptMissing,
      result: s.result,
    };
  }

  private marketCommand(run: MarketRun, command: ActivityCommand, atMs: number): void {
    const s = run.state;
    switch (command) {
      case 'continue':
        if (s.phase !== 'answering') return this.dispatchMarket({ type: 'continue', atMs });
        this.dispatchMarket({ type: 'submit', inputKind: this.lastInput, atMs });
        if (run.state.phase === 'feedback') this.context?.play(this.context.assetUrl('audio/chime.mp3'), 'effect');
        if (run.state.phase !== 'answering') void this.say(contentRegistry.order(currentOrder(s).order.id));
        return;
      case 'undo':
        return this.dispatchMarket({ type: 'remove', atMs });
      case 'clear':
        return this.dispatchMarket({ type: 'empty', atMs });
      case 'pause':
      case 'resume':
        return this.dispatchMarket({ type: command, atMs });
      case 'hint':
        return this.dispatchMarket({ type: 'hint', kind: 'visual', atMs });
      case 'pinyin':
        return this.dispatchMarket({ type: 'hint', kind: 'pinyin', atMs });
      case 'replay':
        // While the order is first spoken it is already playing.
        if (!s.clock.paused && s.phase !== 'presenting') void this.say(contentRegistry.order(currentOrder(s).order.id));
        return;
      case 'skip':
        this.stopPrompt();
        return this.dispatchMarket({ type: 'skip', atMs });
      case 'exit':
        this.stopPrompt();
        return this.dispatchMarket({ type: 'cancel', atMs });
      default:
        return;
    }
  }

  private dispatchMarket(action: MarketAction): void {
    const run = this.run;
    if (run?.kind !== 'market') return;
    const next = reduceMarket(run.state, action);
    if (next === run.state) return;
    run.state = next;
    if (next.phase === 'complete') this.finish(next.result);
    this.afterChange();
  }

  private async presentOrder(): Promise<void> {
    const run = this.run;
    if (run?.kind !== 'market') return;
    this.promptMissing = false;
    const missing = await this.say(contentRegistry.order(currentOrder(run.state).order.id));
    if (missing === null || this.run !== run) return;
    this.promptMissing = missing;
    this.dispatchMarket({ type: 'prompt-ready', atMs: performance.now(), degraded: missing });
  }

  private renderMarket(run: MarketRun, prompt: Card, options: readonly Card[]): void {
    const s = run.state;
    const { stall, order } = currentOrder(s);
    const words = contentRegistry.order(order.id);
    const paused = s.clock.paused;
    const resolved = s.phase === 'feedback' || s.phase === 'correction';
    const wanted = orderUnits(order);
    const slots = marketSlots();

    this.place(prompt, slots.order);
    const pinyin = s.pinyinShown || this.promptMissing ? { pinyin: words.pinyin } : {};
    this.paint(prompt, resolved ? { kind: 'order', hanzi: words.hanzi, ...pinyin } : { kind: 'sound', ...pinyin });
    prompt.frameMaterial.color.setHex(s.phase === 'feedback' ? this.frames.ok : this.frames.idle);
    this.show(prompt, true, !paused);

    const places = optionSlots(stall.length);
    const live = !paused && s.phase === 'answering';
    options.forEach((card, i) => {
      if (i === BASKET_SLOT_INDEX) {
        // After a wrong basket it shows what was ordered.
        const units = s.phase === 'correction' ? wanted : s.basket;
        const urls = units.map((item) => this.picture(contentRegistry.exercise(item))).flatMap((art) => (art.kind === 'image' ? [art.url] : []));
        this.place(card, slots.basket, PROMPT_SIZE_M / OPTION_SIZE_M);
        this.paint(card, { kind: 'basket', units: urls }, s.phase === 'feedback' ? 'market' : undefined);
        card.frameMaterial.color.setHex(resolved ? this.frames.ok : this.frames.idle);
        card.faceMaterial.color.setHex(FACE_LIVE);
        this.show(card, true, live && s.basket.length > 0);
        return;
      }
      const item = stall[i];
      if (!item || s.hiddenItems.includes(item)) return this.show(card, false, false);
      this.place(card, places[i]);
      this.paint(card, this.picture(contentRegistry.exercise(item)));
      const wrong = s.phase === 'correction' && s.basket.includes(item) && !wanted.includes(item);
      card.frameMaterial.color.setHex(wrong ? this.frames.wrong : resolved && wanted.includes(item) ? this.frames.ok : this.frames.idle);
      card.faceMaterial.color.setHex(wrong ? FACE_DIM : FACE_LIVE);
      this.show(card, true, live);
    });
  }

  // ---- writing ----------------------------------------------------------------------

  private async loadWriting(run: WritingRun): Promise<void> {
    const context = this.context;
    if (!context) return;
    try {
      const items = await Promise.all(
        run.plan.characters.map(async ({ conceptId, strokes }) => {
          let template = templates.get(strokes);
          if (!template) {
            const response = await fetch(context.assetUrl(strokes));
            if (!response.ok) throw new Error(`${strokes}: HTTP ${response.status}`);
            const data: unknown = await response.json();
            if (!isCharacterStrokes(data)) throw new Error(`${strokes}: not stroke data`);
            template = data;
            templates.set(strokes, template);
          }
          return { conceptId, template };
        }),
      );
      if (this.run !== run) return;
      run.prepared = items.map((item) => prepareCharacter(item.template));
      run.state = startStrokeMaster({ ...run.plan.config, surface: 'floating', items }, performance.now());
      this.afterChange();
    } catch (error) {
      console.error('[AVMT] stroke data', error);
      if (this.run === run && this.waiting) {
        this.endTrace(this.waiting, null);
      } else if (this.run === run) {
        this.endRun();
        this.emit();
      }
    }
  }

  private writingView(run: WritingRun, activityId: ActivityId): ActivityView {
    const s = run.state;
    const live = Boolean(s && s.phase !== 'complete' && !s.clock.paused);
    const writing = live && (s?.phase === 'trace' || s?.phase === 'recall');
    return {
      activityId,
      phase: s ? s.phase : 'loading',
      // A trace inside Object Discovery shows the progress of the words.
      current: this.waiting ? this.waiting.state.index + 1 : s ? s.index + 1 : 0,
      total: this.waiting ? this.waiting.state.config.conceptIds.length : s ? s.order.length : run.plan.characters.length,
      paused: Boolean(s?.clock.paused),
      inspected: false,
      canStart: live && s?.phase === 'observe',
      canContinue: live && s?.phase === 'feedback',
      canReplay: live,
      canHint: live && s?.phase === 'recall' && !s.hints.includes('outline'),
      canPinyin: live && !s?.pinyinShown,
      canSkip: live && s?.phase !== 'feedback',
      canPrevious: false,
      canNext: false,
      canUndo: writing && (s?.accepted ?? 0) > 0,
      canClear: writing && (s?.accepted ?? 0) > 0,
      promptMissing: this.promptMissing,
      result: s?.result,
    };
  }

  private writingCommand(command: ActivityCommand, atMs: number): void {
    const run = this.run;
    if (run?.kind !== 'writing' || !run.state) return;
    switch (command) {
      case 'start':
        return this.dispatchWriting({ type: 'watched', atMs });
      case 'continue':
      case 'undo':
      case 'clear':
      case 'resume':
        return this.dispatchWriting({ type: command, atMs });
      case 'pause':
        this.cancelStroke();
        return this.dispatchWriting({ type: 'pause', atMs });
      case 'hint':
        return this.dispatchWriting({ type: 'hint', kind: run.state.hints.includes('stroke') ? 'outline' : 'stroke', atMs });
      case 'pinyin':
        return this.dispatchWriting({ type: 'hint', kind: 'pinyin', atMs });
      case 'replay': {
        if (run.state.clock.paused) return;
        this.dispatchWriting({ type: 'replay', atMs });
        if (run.state.phase === 'observe') this.animation = 0;
        void this.speak(currentItem(run.state).conceptId);
        return;
      }
      case 'skip':
        this.stopPrompt();
        this.cancelStroke();
        return this.dispatchWriting({ type: 'skip', atMs });
      case 'exit':
        this.stopPrompt();
        this.cancelStroke();
        return this.dispatchWriting({ type: 'cancel', atMs });
      default:
        return;
    }
  }

  private dispatchWriting(action: StrokeMasterAction): void {
    const run = this.run;
    if (run?.kind !== 'writing' || !run.state) return;
    const next = reduceStrokeMaster(run.state, action);
    if (next === run.state) return;
    run.state = next;
    if (next.phase === 'complete' && this.waiting) return this.endTrace(this.waiting, next.result ?? null);
    if (next.phase === 'complete') this.finish(next.result);
    this.afterChange();
  }

  /** Speaks each new character (and the recall of a traced one) once; restarts the animation. */
  private afterWritingChange(run: WritingRun): void {
    const s = run.state;
    if (!s) return;
    if (s.clock.paused) {
      this.cancelStroke();
      this.stopPrompt();
    }
    const key = `${s.index}:${s.stage}`;
    if (key !== this.lastKey) {
      this.lastKey = key;
      this.cancelStroke();
      this.rejectedCount = 0;
      this.animation = s.phase === 'observe' ? 0 : null;
      if (!s.clock.paused) void this.speak(currentItem(s).conceptId);
    }
    if (s.phase !== 'observe') this.animation = null;
    this.boardDirty = true;
  }

  private writingLive(): StrokeMasterState | null {
    const run = this.run;
    const s = run?.kind === 'writing' ? run.state : null;
    if (!s || this.result || s.clock.paused || (s.phase !== 'trace' && s.phase !== 'recall')) return null;
    return s;
  }

  /** Where `handedness`'s target ray meets the board (into `boardPoint`). */
  private aim(handedness: XRHandedness): boolean {
    const space = handedness === 'left' ? this.player.raySpaces.left : this.player.raySpaces.right;
    this.rayOrigin.setFromMatrixPosition(space.matrixWorld);
    this.rayDirection.set(0, 0, -1).transformDirection(space.matrixWorld);
    this.boardInverse.copy(this.board.face.matrixWorld).invert();
    this.rayOrigin.applyMatrix4(this.boardInverse);
    this.rayDirection.transformDirection(this.boardInverse);
    const o = this.rayOrigin;
    const d = this.rayDirection;
    return rayToBoard(o.x, o.y, o.z, d.x, d.y, d.z, BOARD_SIZE_M, this.boardPoint);
  }

  /** The trigger or pinch starts a stroke only on the board, one input at a time. */
  private beginStroke(source: XRInputSource): void {
    if (this.drawing || !this.writingLive()) return;
    const handedness = source.handedness;
    if (handedness === 'none' || !this.aim(handedness) || !onBoard(this.boardPoint)) return;
    this.drawing = handedness;
    this.drawingInput = source.hand ? 'hand' : 'controller';
    this.strokeStartMs = performance.now();
    this.live[0] = this.boardPoint.x;
    this.live[1] = this.boardPoint.y;
    this.live[2] = 0;
    this.liveCount = 1;
    if (this.rejectedCount > 0) {
      this.rejectedCount = 0;
      this.boardDirty = true;
    }
  }

  /** Adds the ray's current point; points off the board are kept so the stroke is rejected. */
  private sampleStroke(): void {
    const handedness = this.drawing;
    if (!handedness || this.liveCount >= MAX_STROKE_POINTS || !this.aim(handedness)) return;
    const i = (this.liveCount - 1) * 3;
    const x0 = this.live[i];
    const y0 = this.live[i + 1];
    const { x, y } = this.boardPoint;
    if (Math.hypot(x - x0, y - y0) < MIN_SAMPLE_STEP) return;
    const j = this.liveCount * 3;
    this.live[j] = x;
    this.live[j + 1] = y;
    this.live[j + 2] = performance.now() - this.strokeStartMs;
    this.liveCount++;
    drawLiveSegment(this.board.ctx, x0, y0, x, y);
    this.board.texture.needsUpdate = true;
  }

  private endStroke(source: XRInputSource): void {
    if (!this.drawing || source.handedness !== this.drawing) return;
    const count = this.liveCount;
    const points: StrokePoint[] = [];
    for (let i = 0; i < count; i++) points.push({ x: this.live[i * 3], y: this.live[i * 3 + 1], tMs: this.live[i * 3 + 2] });
    const inputKind = this.drawingInput;
    this.drawing = null;
    this.liveCount = 0;
    this.boardDirty = true;
    const run = this.run;
    const before = run?.kind === 'writing' ? run.state : null;
    if (!before || !this.writingLive()) return;
    this.dispatchWriting({ type: 'stroke', stroke: { points }, inputKind, atMs: performance.now() });
    const after = run?.kind === 'writing' ? run.state : null;
    if (!after || after === before) return;
    if (after.lastAttempt && !after.lastAttempt.check.ok) {
      for (let i = 0; i < count; i++) {
        this.rejected[i * 2] = points[i].x;
        this.rejected[i * 2 + 1] = points[i].y;
      }
      this.rejectedCount = count;
      this.rejectedMs = REJECT_SHOW_MS;
      this.boardDirty = true;
      this.render();
    }
    if (after.phase === 'feedback') {
      this.context?.play(this.context.assetUrl('audio/chime.mp3'), 'effect');
      void this.speak(currentItem(after).conceptId);
    }
  }

  /** Drops an unfinished stroke (pause, skip, tracking or input loss): it is not an answer. */
  private cancelStroke(): void {
    if (!this.drawing && this.liveCount === 0) return;
    this.drawing = null;
    this.liveCount = 0;
    this.boardDirty = true;
  }

  update(delta: number): void {
    const run = this.run;
    if (run?.kind === 'market' && !run.state.clock.paused && !this.result) {
      this.cards[BASKET_SLOT_INDEX + 1]?.motion?.advance(delta);
    }
    if (run?.kind === 'memory') return this.updateMemory(run, delta);
    if (run?.kind === 'discovery') return this.updateDiscovery(run, delta);
    const s = run?.kind === 'writing' ? run.state : null;
    if (!s || this.result || s.clock.paused) return;
    if (this.animation !== null && run?.kind === 'writing') {
      const end = animationSeconds(run.prepared[s.order[s.index]]) + ANIMATION_HOLD_SECONDS;
      if (this.animation < end) {
        this.animation = Math.min(end, this.animation + delta);
        this.boardDirty = true;
      }
    }
    if (this.rejectedCount > 0) {
      this.rejectedMs -= delta * 1000;
      if (this.rejectedMs <= 0) {
        this.rejectedCount = 0;
        this.boardDirty = true;
        this.render();
      }
    }
    if (this.drawing) this.sampleStroke();
    if (this.boardDirty) this.paintBoard();
  }

  private paintBoard(): void {
    const run = this.run;
    const s = run?.kind === 'writing' ? run.state : null;
    if (!s || run?.kind !== 'writing') return;
    this.boardDirty = false;
    const character = run.prepared[s.order[s.index]];
    const strokes = character.strokes.length;
    const accepted = s.phase === 'feedback' ? strokes : s.accepted;
    const ghost = s.phase === 'trace' || (s.phase === 'recall' && s.hints.includes('outline'));
    drawBoard(this.board.ctx, {
      character,
      animation: s.phase === 'observe' ? (this.animation ?? 0) : null,
      accepted,
      ghost,
      guide: strokeGuideShown(s) && s.accepted < strokes ? s.accepted : -1,
      rejected: this.rejected,
      rejectedCount: this.rejectedCount,
      live: this.live,
      liveCount: this.liveCount,
    });
    this.board.texture.needsUpdate = true;
  }

  // ---- shared -----------------------------------------------------------------------

  /** Speaks a concept; resolves with whether audio was unavailable, or null if superseded. */
  private speak(conceptId: string): Promise<boolean | null> {
    return this.say(contentRegistry.exercise(conceptId));
  }

  private async say(concept: Pick<ExerciseConcept, 'audio' | 'spokenText' | 'hanzi'>): Promise<boolean | null> {
    const context = this.context;
    if (!context) return null;
    const token = ++this.promptToken;
    const outcome = await context.say({ url: concept.audio ? context.assetUrl(concept.audio) : undefined, text: concept.spokenText ?? concept.hanzi });
    if (token !== this.promptToken) return null;
    return outcome === 'unavailable';
  }

  private stopPrompt(): void {
    this.promptToken++;
    this.context?.stopPrompt();
  }

  /** Presents a new question or item once, and again after a resume. */
  private afterChange(): void {
    const run = this.run;
    if (run?.kind === 'writing') {
      if (!this.result) this.afterWritingChange(run);
    } else if (run?.kind === 'memory') {
      const s = run.state;
      const key = `${s.phase}:${s.round}:${s.step}:${s.clock.paused}`;
      if (!this.result && key !== this.lastKey) {
        this.lastKey = key;
        const target = currentTarget(s);
        // Memory Chamber names each item when it is asked for; Number Order asks by rule.
        if (s.clock.paused) this.stopPrompt();
        else if (target && (s.phase === 'recall' || s.phase === 'demo') && s.config.activityId === 'memory-chamber') void this.speak(target);
      }
    } else if (run?.kind === 'market') {
      const s = run.state;
      const key = `${s.phase}:${s.index}:${s.clock.paused}`;
      if (!this.result && key !== this.lastKey) {
        this.lastKey = key;
        if (s.clock.paused) this.stopPrompt();
        else if (s.phase === 'presenting') void this.presentOrder();
      }
    } else if (run && !this.result) {
      const paused = run.state.clock.paused;
      const phase = run.kind === 'selection' ? run.state.phase : 'discovery';
      const key = `${phase}:${run.state.index}:${paused}`;
      if (key !== this.lastKey) {
        this.lastKey = key;
        if (paused) this.stopPrompt();
        else if (run.kind === 'discovery') void this.presentDiscovery();
        else if (phase === 'presenting' || phase === 'demo') void this.presentSelection();
      }
    }
    this.render();
    this.emit();
  }

  /** Saves the answers of the step's own run, once; an introduction asks nothing. */
  private saveAnswers(result: ActivityResult | undefined): void {
    if (!result || !this.started || this.run?.kind === 'discovery' || this.waiting) return;
    this.context?.recordRun(this.started.stepId, this.started.date, result);
    this.started = null;
  }

  private finish(result: ActivityResult | undefined): void {
    this.saveAnswers(result);
    this.stopPrompt();
    this.cancelStroke();
    this.result = result ?? null;
    this.stage.visible = false;
    for (const card of this.cards) this.show(card, false, false);
    this.showBoard(false);
  }

  private endRun(): void {
    if (this.running) {
      this.stopPrompt();
      const atMs = performance.now();
      if (this.run?.kind === 'selection') this.run.state = reduceSelection(this.run.state, { type: 'cancel', atMs });
      else if (this.run?.kind === 'discovery') this.run.state = reduceDiscovery(this.run.state, { type: 'cancel', atMs });
      else if (this.run?.kind === 'writing' && this.run.state) this.run.state = reduceStrokeMaster(this.run.state, { type: 'cancel', atMs });
      else if (this.run?.kind === 'memory') this.run.state = reduceMemoryGrid(this.run.state, { type: 'cancel', atMs });
      else if (this.run?.kind === 'market') this.run.state = reduceMarket(this.run.state, { type: 'cancel', atMs });
      // Leaving mid-run keeps the answers given so far.
      this.saveAnswers(this.run?.state?.result);
    }
    this.cancelStroke();
    this.rejectedCount = 0;
    this.animation = null;
    this.demonstration = null;
    this.demonstrationSeconds = Infinity;
    this.run = null;
    this.waiting = null;
    this.following = null;
    this.result = null;
    this.activityId = null;
    if (this.stage) this.stage.visible = false;
    for (const card of this.cards) this.show(card, false, false);
    if (this.board) this.showBoard(false);
  }

  // ---- cards -----------------------------------------------------------------------

  private createCard(parent: Entity, slot: number, geometry: PlaneGeometry): Card {
    const canvas = document.createElement('canvas');
    canvas.width = CARD_PX;
    canvas.height = CARD_PX;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas unavailable');
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    const frameMaterial = new MeshBasicMaterial({ color: this.frames.idle });
    const faceMaterial = new MeshBasicMaterial({ map: texture });
    const frame = new Mesh(geometry, frameMaterial);
    frame.scale.setScalar(FRAME_BORDER);
    frame.name = slot === PROMPT_SLOT_INDEX ? 'activity-prompt' : `activity-option-${slot}`;
    const face = new Mesh(geometry, faceMaterial);
    face.scale.setScalar(1 / FRAME_BORDER);
    face.position.z = FACE_OFFSET_M;
    frame.add(face);
    frame.visible = false;
    const entity = this.world.createTransformEntity(frame, { parent });
    const card: Card = { entity, frame, frameMaterial, faceMaterial, ctx, texture, art: '', slot, scale: 1, live: false, interactive: false };
    this.byEntity.set(entity, card);
    return card;
  }

  private createBoard(parent: Entity): Board {
    const canvas = document.createElement('canvas');
    canvas.width = BOARD_PX;
    canvas.height = BOARD_PX;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas unavailable');
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    const frameMaterial = new MeshBasicMaterial({ color: this.frames.idle });
    const faceMaterial = new MeshBasicMaterial({ map: texture });
    const frame = new Mesh(this.boardGeometry, frameMaterial);
    frame.name = 'activity-writing-board';
    frame.scale.setScalar(FRAME_BORDER * 0.94);
    const face = new Mesh(this.boardGeometry, faceMaterial);
    face.name = 'activity-writing-surface';
    face.scale.setScalar(1 / (FRAME_BORDER * 0.94));
    face.position.z = FACE_OFFSET_M;
    frame.add(face);
    frame.visible = false;
    const slot = boardSlot();
    frame.position.set(slot.x, slot.y, slot.z);
    const entity = this.world.createTransformEntity(frame, { parent });
    return { entity, frame, face, frameMaterial, faceMaterial, ctx, texture, interactive: false };
  }

  /** The board is RayInteractable while shown, so the ray shows where it will write. */
  private showBoard(visible: boolean): void {
    const board = this.board;
    board.frame.visible = visible;
    if (visible === board.interactive) return;
    board.interactive = visible;
    if (visible) board.entity.addComponent(RayInteractable);
    else board.entity.removeComponent(RayInteractable);
  }

  private place(card: Card, slot: Slot, scale = 1): void {
    card.frame.position.set(slot.x, slot.y, slot.z);
    if (scale === card.scale) return;
    card.scale = scale;
    card.frame.scale.setScalar(FRAME_BORDER * scale);
  }

  private clearModel(card: Card): void {
    card.motion?.dispose();
    card.motion = undefined;
    card.model?.removeFromParent();
    card.model = undefined;
    card.modelKey = undefined;
    card.art = '';
  }

  private displayModel(card: Card, key: string): void {
    card.modelKey = key;
    // Keep the card image visible while the GLB loads, and on a failed load.
    const animated = key.startsWith('motion.');
    void this.world.assets.instantiate(animated ? key : `model.${key}`).then((clone) => {
      if (card.modelKey !== key || card.model) return;
      const edge = card.slot === PROMPT_SLOT_INDEX ? PROMPT_SIZE_M : OPTION_SIZE_M;
      if (animated) {
        const clip = AssetManager.getGLTF(key, { shared: true })?.animations[0];
        if (!clip) throw new Error('No action for ' + key);
        const reduced = prefersReducedMotion(this.context?.settings().shared.reducedMotion ?? 'system');
        card.motion = modelMotion(clone, clip, reduced, new AnimationMixer(clone), new Box3(), LoopOnce);
        const display = new Group();
        display.name = key;
        clone.traverse((child) => { child.raycast = () => {}; });
        display.add(clone);
        const bounds = card.motion.bounds;
        const size = bounds.getSize(new Vector3());
        const centre = bounds.getCenter(new Vector3());
        const scale = (edge / FRAME_BORDER) * 0.75 / Math.max(size.x, size.y, size.z);
        display.scale.setScalar(scale);
        display.position.set(-centre.x * scale, -centre.y * scale, 0.004 - bounds.min.z * scale);
        card.model = display;
      } else {
        card.model = objectDisplay(clone, key, edge / FRAME_BORDER);
      }
      card.frame.add(card.model);
      drawCard(card.ctx, { kind: 'blank' });
      card.texture.needsUpdate = true;
    }).catch((error: unknown) => console.warn('[AVMT] keeping picture for', key, error));
  }

  private paint(card: Card, art: CardArt, introduction?: string): void {
    const clip = introduction && MOTIONS[introduction];
    const key = clip ? clip.key + ':' + artKey(art) : artKey(art);
    if (key === card.art) return;
    // Keep the small memory grid and captioned prompts flat. Never expose hidden answers.
    const modelKey = clip ? `motion.${clip.key}` : art.kind === 'image' && !art.caption && this.run?.kind !== 'memory' ? art.modelKey : undefined;
    if (card.modelKey !== modelKey) {
      this.clearModel(card);
      if (modelKey) this.displayModel(card, modelKey);
    }
    drawCard(card.ctx, card.model ? { kind: 'blank' } : art, this.demonstrationSeconds);
    card.texture.needsUpdate = true;
    if (!card.model && !cardArtReady(art)) {
      // Drawn without the picture or text for now; repaint once it has loaded
      // (text: `configure` redraws every card when the font is ready).
      card.art = '';
      if (art.kind === 'basket') {
        const again = () => this.render();
        for (const url of art.units) if (!cardImageReady(url)) loadCardImage(url).then(again, again);
      } else if (art.kind === 'image' || art.kind === 'demonstration') {
        (art.kind === 'image' ? loadCardImage(art.url) : loadCardDemonstration(art.url)).then(
          () => this.render(),
          () => this.render(),
        );
      }
      return;
    }
    card.art = key;
  }

  private picture(concept: ExerciseConcept, quantity?: number): PictureArt {
    const context = this.context;
    return pictureArt(concept, (path) => (context ? context.assetUrl(path) : path), quantity);
  }

  private redrawAll(): void {
    for (const card of this.cards) card.art = '';
    this.render();
  }

  /**
   * Visible cards keep RayInteractable even when they do not accept input:
   * removing it from the card a ray is pressing loses the next panel click.
   * Presses on a card that is not live are ignored instead.
   */
  private setInteractive(card: Card, interactive: boolean): void {
    if (interactive === card.interactive) return;
    card.interactive = interactive;
    if (interactive) card.entity.addComponent(RayInteractable);
    else card.entity.removeComponent(RayInteractable);
  }

  private show(card: Card, visible: boolean, live: boolean): void {
    if (!visible && card.modelKey) this.clearModel(card);
    card.frame.visible = visible;
    card.live = visible && live;
    if (!card.live) card.frame.scale.setScalar(FRAME_BORDER * card.scale);
    this.setInteractive(card, visible);
  }

  private render(): void {
    const run = this.run;
    if (!run || this.result || !this.context) return;
    const [prompt, ...options] = this.cards;
    if (run.kind === 'memory') return this.renderMemory(run, prompt, options);
    if (run.kind === 'market') return this.renderMarket(run, prompt, options);
    if (run.kind === 'writing') {
      for (const card of options) this.show(card, false, false);
      const s = run.state;
      if (!s) {
        this.show(prompt, false, false);
        this.showBoard(false);
        return;
      }
      const concept = contentRegistry.exercise(currentItem(s).conceptId);
      this.place(prompt, writingPromptSlot());
      const picture = this.picture(concept);
      this.paint(prompt, s.pinyinShown ? { ...picture, caption: concept.pinyin } : picture);
      prompt.frameMaterial.color.setHex(s.phase === 'feedback' ? this.frames.ok : this.frames.idle);
      prompt.faceMaterial.color.setHex(FACE_LIVE);
      this.show(prompt, true, !s.clock.paused);
      let frame = this.frames.idle;
      if (this.rejectedCount > 0) frame = this.frames.wrong;
      else if (s.phase === 'observe') frame = this.frames.demo;
      else if (s.phase === 'feedback') frame = this.frames.ok;
      this.board.frameMaterial.color.setHex(frame);
      this.showBoard(true);
      if (this.boardDirty) this.paintBoard();
      return;
    }
    if (run.kind === 'discovery') {
      const s = run.state;
      const concept = contentRegistry.exercise(s.config.conceptIds[s.index]);
      const inspected = s.inspected.includes(concept.id);
      const slots = discoverySlots();
      this.place(prompt, slots.referent);
      const referent = this.picture(concept);
      this.demonstration = referent.kind === 'demonstration' ? referent : null;
      this.paint(prompt, referent, concept.id);
      prompt.frameMaterial.color.setHex(inspected ? this.frames.ok : this.frames.idle);
      this.show(prompt, true, !s.clock.paused);
      const written = options[0];
      this.place(written, slots.written);
      const art = writtenArt(concept, this.discoveryPinyin || this.promptMissing, true);
      const tones = s.config.introduces.includes('tone') ? concept.tones : undefined;
      this.paint(written, tones && art.kind === 'hanzi' ? { ...art, tones } : art);
      written.frameMaterial.color.setHex(this.frames.idle);
      written.faceMaterial.color.setHex(FACE_LIVE);
      this.show(written, true, !s.clock.paused);
      for (let i = 1; i < options.length; i++) this.show(options[i], false, false);
      return;
    }
    const s = run.state;
    const q = currentQuestion(s);
    if (!q) return;
    const pinyin = s.pinyinShown;
    const resolved = s.phase === 'feedback' || s.phase === 'correction';
    const target = contentRegistry.exercise(q.targetConceptId);
    this.place(prompt, promptSlot());
    let promptArt: CardArt;
    if (s.phase === 'feedback') promptArt = writtenArt(target, pinyin);
    else if (q.rule) promptArt = colorArt(q, (id) => contentRegistry.exercise(id), pinyin);
    else if (q.prompt.person) promptArt = { ...this.picture(contentRegistry.exercise(q.prompt.person)), ...(this.promptMissing || pinyin ? { caption: target.pinyin } : {}) };
    else if (q.prompt.kind === 'audio') promptArt = this.promptMissing || pinyin ? { kind: 'sound', pinyin: target.pinyin } : { kind: 'sound' };
    else promptArt = this.picture(contentRegistry.exercise(q.prompt.conceptId), q.prompt.quantity);
    this.paint(prompt, promptArt);
    prompt.frameMaterial.color.setHex(s.phase === 'feedback' ? this.frames.ok : this.frames.idle);
    this.show(prompt, true, !s.clock.paused);
    const slots = optionSlots(q.options.length);
    const live = !s.clock.paused && s.phase === 'answering';
    for (let i = 0; i < options.length; i++) {
      const card = options[i];
      const id = q.options[i];
      if (!id || s.hiddenOptions.includes(id)) {
        this.show(card, false, false);
        continue;
      }
      this.place(card, slots[i]);
      const tones = optionTones(id);
      if (tones) this.paint(card, { kind: 'tone', tones });
      else if (q.optionKind === 'reply' && q.prompt.person) {
        const answer = contentRegistry.reply(id, q.prompt.person);
        this.paint(card, { ...this.picture(answer), caption: pinyin ? `${answer.hanzi} ${answer.pinyin}` : answer.hanzi });
      }
      else {
        const concept = contentRegistry.exercise(id);
        this.paint(card, q.optionKind === 'picture' ? this.picture(concept) : writtenArt(concept, pinyin));
      }
      const isTarget = id === q.answer;
      const wrong = s.wrongOptions.includes(id);
      let frame = this.frames.idle;
      if (isTarget && resolved) frame = this.frames.ok;
      else if (isTarget && s.phase === 'demo') frame = this.frames.demo;
      else if (wrong) frame = this.frames.wrong;
      card.frameMaterial.color.setHex(frame);
      card.faceMaterial.color.setHex(wrong ? FACE_DIM : FACE_LIVE);
      this.show(card, true, live && !wrong);
    }
  }

  private onPressed(entity: Entity): void {
    const card = this.byEntity.get(entity);
    const run = this.run;
    if (!card?.live || !run || this.result) return;
    if (run.kind === 'memory') {
      if (card.slot === PROMPT_SLOT_INDEX) this.command('replay');
      else this.selectCell(card.slot);
      return;
    }
    if (run.kind === 'market') {
      // The stall fills the basket; pressing the basket takes the last thing out.
      const atMs = performance.now();
      if (card.slot === PROMPT_SLOT_INDEX) this.command('replay');
      else if (card.slot === BASKET_SLOT_INDEX) this.dispatchMarket({ type: 'remove', atMs });
      else this.dispatchMarket({ type: 'add', item: currentOrder(run.state).stall[card.slot], atMs });
      return;
    }
    if (card.slot === PROMPT_SLOT_INDEX || run.kind !== 'selection') {
      this.command('replay');
      return;
    }
    this.selectOption(card.slot);
  }

  private setHover(entity: Entity, hovered: boolean): void {
    const card = this.byEntity.get(entity);
    if (!card) return;
    card.frame.scale.setScalar(FRAME_BORDER * card.scale * (hovered && card.live ? HOVER_SCALE : 1));
  }

  // ---- session lifecycle ---------------------------------------------------------

  private onVisibility(state: VisibilityState): void {
    if (state === VisibilityState.NonImmersive) {
      this.detachSession();
      if (this.running) {
        this.endRun();
        this.emit();
      }
      return;
    }
    this.attachSession();
    if (state === VisibilityState.VisibleBlurred && this.running) this.command('pause');
  }

  private attachSession(): void {
    const session = this.world.session;
    if (!session || session === this.session) return;
    this.session = session;
    session.addEventListener('selectstart', this.onSelectStart);
    session.addEventListener('selectend', this.onSelectEnd);
    session.addEventListener('inputsourceschange', this.onInputSourcesChange);
  }

  private detachSession(): void {
    this.session?.removeEventListener('selectstart', this.onSelectStart);
    this.session?.removeEventListener('selectend', this.onSelectEnd);
    this.session?.removeEventListener('inputsourceschange', this.onInputSourcesChange);
    this.session = null;
    this.cancelStroke();
  }

  /** Records which input made the selection, for evidence; on the board it starts a stroke. */
  private readonly onSelectStart = (event: XRInputSourceEvent): void => {
    this.lastInput = event.inputSource.hand ? 'hand' : 'controller';
    this.beginStroke(event.inputSource);
  };

  private readonly onSelectEnd = (event: XRInputSourceEvent): void => {
    this.endStroke(event.inputSource);
  };

  /** A drawing input that disappears (tracking lost, controller switched to hands) cancels its stroke. */
  private readonly onInputSourcesChange = (event: XRInputSourcesChangeEvent): void => {
    if (!this.drawing) return;
    for (const source of event.removed) {
      if (source.handedness === this.drawing) {
        this.cancelStroke();
        this.render();
        return;
      }
    }
  };

  private emit(): void {
    for (const listener of this.listeners) listener();
  }
}
