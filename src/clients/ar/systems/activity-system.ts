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

import type { ExerciseConcept } from '../../../content/registry.js';
import {
  CanvasTexture,
  createSystem,
  type Entity,
  Group,
  Hovered,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Pressed,
  RayInteractable,
  SRGBColorSpace,
  VisibilityState,
} from '@iwsdk/core';
import type { ArClientContext } from '../../../app/ar-context.js';
import {
  conceptFacts,
  contentRegistry,
  findStep,
  localDate,
  planRun,
} from '../../../app/lesson-runs.js';
import type { ActivityResult } from '../../../core/activities/contract.js';
import type { ActivityId } from '../../../core/activities/definitions.js';
import {
  type DiscoveryAction,
  type DiscoveryState,
  reduceDiscovery,
  startDiscovery,
} from '../../../core/activities/discovery.js';
import {
  currentQuestion,
  reduceSelection,
  type SelectionAction,
  type SelectionPhase,
  type SelectionState,
  startSelection,
} from '../../../core/activities/selection.js';
import type { InputKind } from '../../../core/learning.js';
import { stepKey } from '../../../core/curriculum/introductions.js';
import {
  type CardArt,
  CARD_PX,
  artKey,
  cardArtReady,
  drawCard,
  loadCardFont,
  useFallbackCardFont,
  loadCardImage,
  pictureArt,
  writtenArt,
} from '../activities/card-art.js';
import {
  discoverySlots,
  MAX_OPTIONS,
  OPTION_SIZE_M,
  optionSlots,
  PROMPT_SIZE_M,
  promptSlot,
  type Slot,
} from '../activities/card-layout.js';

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
  | 'next';

export type ActivityPhase = SelectionPhase | 'discovery';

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
  /** Audio prompt could not be played; pinyin is shown instead. */
  promptMissing: boolean;
  result?: ActivityResult;
}

const FRAME_IDLE = 0x223a30;
const FRAME_DEMO = 0xbc8a4c;
const FRAME_OK = 0x54795e;
const FRAME_WRONG = 0xa4493a;
const FACE_LIVE = 0xffffff;
const FACE_DIM = 0x8a8a8a;
const FRAME_BORDER = 1.12;
const HOVER_SCALE = 1.08;
const FACE_OFFSET_M = 0.002;
const PROMPT_SLOT_INDEX = -1;

/** Starts per step in this page session (seeds; progress storage is M4). */
const attempts = new Map<string, number>();

interface Card {
  entity: Entity;
  frame: Mesh;
  frameMaterial: MeshBasicMaterial;
  faceMaterial: MeshBasicMaterial;
  ctx: CanvasRenderingContext2D;
  texture: CanvasTexture;
  art: string;
  /** Option index, or -1 for the prompt card. */
  slot: number;
  /** Accepts a selection now. */
  live: boolean;
  interactive: boolean;
}

type Run =
  | { kind: 'selection'; state: SelectionState }
  | { kind: 'discovery'; state: DiscoveryState };

export class ActivitySystem extends createSystem({
  pressed: { required: [RayInteractable, Pressed] },
  hovered: { required: [RayInteractable, Hovered] },
}) {
  private context: ArClientContext | null = null;
  private stage!: Group;
  private readonly cards: Card[] = [];
  private readonly byEntity = new Map<Entity, Card>();
  private optionGeometry!: PlaneGeometry;
  private promptGeometry!: PlaneGeometry;
  private run: Run | null = null;
  private result: ActivityResult | null = null;
  private activityId: ActivityId | null = null;
  private promptToken = 0;
  private promptMissing = false;
  /** Discovery pinyin for the current item (free: discovery is not scored). */
  private discoveryPinyin = false;
  private lastKey = '';
  private lastInput: InputKind = 'controller';
  private session: XRSession | null = null;
  private readonly listeners = new Set<() => void>();

  init(): void {
    this.optionGeometry = new PlaneGeometry(OPTION_SIZE_M, OPTION_SIZE_M);
    this.promptGeometry = new PlaneGeometry(PROMPT_SIZE_M, PROMPT_SIZE_M);
    this.stage = new Group();
    this.stage.name = 'activity-stage';
    this.stage.visible = false;
    const mount = this.world.getSceneEntity('nav-mount');
    const stageEntity = this.world.createTransformEntity(this.stage, mount ? { parent: mount } : undefined);
    this.cards.push(this.createCard(stageEntity, PROMPT_SLOT_INDEX, this.promptGeometry));
    for (let i = 0; i < MAX_OPTIONS; i++) this.cards.push(this.createCard(stageEntity, i, this.optionGeometry));

    this.cleanupFuncs.push(
      this.queries.pressed.subscribe('qualify', (entity) => this.onPressed(entity)),
      this.queries.hovered.subscribe('qualify', (entity) => this.setHover(entity, true)),
      this.queries.hovered.subscribe('disqualify', (entity) => this.setHover(entity, false)),
      this.world.visibilityState.subscribe((state) => this.onVisibility(state)),
      () => this.endRun(),
      () => this.detachSession(),
      () => {
        for (const card of this.cards) {
          card.texture.dispose();
          card.faceMaterial.dispose();
          card.frameMaterial.dispose();
        }
        this.optionGeometry.dispose();
        this.promptGeometry.dispose();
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
    const key = stepKey(lessonId, stepId);
    const attempt = attempts.get(key) ?? 0;
    const planned = planRun(found.lesson, found.step, {
      profileId: context.profileId(),
      localDate: localDate(new Date()),
      attempt,
      mode: 'ar',
    });
    const now = performance.now();
    let run: Run;
    if (planned.kind === 'selection') {
      const started = startSelection(planned.config, conceptFacts(), now);
      if (!started.ok) return false;
      run = { kind: 'selection', state: started.state };
    } else if (planned.kind === 'discovery') {
      run = { kind: 'discovery', state: startDiscovery(planned.config, now) };
    } else {
      return false;
    }
    attempts.set(key, attempt + 1);
    this.endRun();
    this.run = run;
    this.result = null;
    this.activityId = found.step.activityId;
    this.lastKey = '';
    this.promptMissing = false;
    this.discoveryPinyin = false;
    this.stage.visible = true;
    this.afterChange();
    return true;
  }

  command(command: ActivityCommand): void {
    const run = this.run;
    if (!run || this.result) return;
    const atMs = performance.now();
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
      canContinue: live && s.phase === 'feedback',
      canReplay: live && this.canReplay(s),
      canHint: live && s.phase === 'answering' && !s.hints.includes('visual') && (q?.options.length ?? 0) > 2,
      canPinyin: live && !s.pinyinShown,
      canSkip: live && s.phase !== 'demo' && s.phase !== 'feedback',
      canPrevious: false,
      canNext: false,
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
    if (!q || !conceptId || (s.phase !== 'answering' && s.phase !== 'correction')) return;
    this.dispatchSelection({ type: 'select', conceptId, inputKind: this.lastInput, atMs: performance.now() });
    const phase = run.state.phase;
    if (run.state === s || phase === s.phase) return;
    if (phase === 'feedback') {
      this.context?.play(this.context.assetUrl('audio/chime.mp3'), 'effect');
      void this.speak(q.targetConceptId);
    } else if (phase === 'correction') {
      void this.speak(q.targetConceptId);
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
    if (next.complete) this.finish(next.result);
    this.afterChange();
  }

  /** Plays the item; it counts as shown once the audio attempt is over. */
  private async presentDiscovery(): Promise<void> {
    const run = this.run;
    if (run?.kind !== 'discovery' || run.state.clock.paused) return;
    const missing = await this.speak(run.state.config.conceptIds[run.state.index]);
    if (missing === null || this.run !== run) return;
    this.promptMissing = missing;
    this.dispatchDiscovery({ type: 'inspect', atMs: performance.now() });
  }

  // ---- shared -----------------------------------------------------------------------

  /** Speaks a concept; resolves with whether audio was unavailable, or null if superseded. */
  private async speak(conceptId: string): Promise<boolean | null> {
    const context = this.context;
    if (!context) return null;
    const token = ++this.promptToken;
    const concept = contentRegistry.exercise(conceptId);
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
    if (run && !this.result) {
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

  private finish(result: ActivityResult | undefined): void {
    this.stopPrompt();
    this.result = result ?? null;
    this.stage.visible = false;
    for (const card of this.cards) this.show(card, false, false);
  }

  private endRun(): void {
    if (this.running) {
      this.stopPrompt();
      if (this.run?.kind === 'selection') this.run.state = reduceSelection(this.run.state, { type: 'cancel', atMs: performance.now() });
      else if (this.run) this.run.state = reduceDiscovery(this.run.state, { type: 'cancel', atMs: performance.now() });
    }
    this.run = null;
    this.result = null;
    this.activityId = null;
    if (this.stage) this.stage.visible = false;
    for (const card of this.cards) this.show(card, false, false);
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
    const frameMaterial = new MeshBasicMaterial({ color: FRAME_IDLE });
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
    const card: Card = { entity, frame, frameMaterial, faceMaterial, ctx, texture, art: '', slot, live: false, interactive: false };
    this.byEntity.set(entity, card);
    return card;
  }

  private place(card: Card, slot: Slot): void {
    card.frame.position.set(slot.x, slot.y, slot.z);
  }

  private paint(card: Card, art: CardArt): void {
    const key = artKey(art);
    if (key === card.art) return;
    drawCard(card.ctx, art);
    card.texture.needsUpdate = true;
    if (!cardArtReady(art)) {
      // Drawn without the picture or text for now; repaint once it has loaded
      // (text: `configure` redraws every card when the font is ready).
      card.art = '';
      if (art.kind === 'image') {
        loadCardImage(art.url).then(
          () => this.render(),
          (error: unknown) => console.warn('[AVMT]', error),
        );
      }
      return;
    }
    card.art = key;
  }

  private picture(concept: ExerciseConcept, quantity?: number): CardArt {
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
    card.frame.visible = visible;
    card.live = visible && live;
    if (!card.live) card.frame.scale.setScalar(FRAME_BORDER);
    this.setInteractive(card, visible);
  }

  private render(): void {
    const run = this.run;
    if (!run || this.result || !this.context) return;
    const [prompt, ...options] = this.cards;
    if (run.kind === 'discovery') {
      const s = run.state;
      const concept = contentRegistry.exercise(s.config.conceptIds[s.index]);
      const inspected = s.inspected.includes(concept.id);
      const slots = discoverySlots();
      this.place(prompt, slots.referent);
      this.paint(prompt, this.picture(concept));
      prompt.frameMaterial.color.setHex(inspected ? FRAME_OK : FRAME_IDLE);
      this.show(prompt, true, !s.clock.paused);
      const written = options[0];
      this.place(written, slots.written);
      this.paint(written, writtenArt(concept, this.discoveryPinyin || this.promptMissing, true));
      written.frameMaterial.color.setHex(FRAME_IDLE);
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
    else if (q.prompt.kind === 'audio') promptArt = this.promptMissing || pinyin ? { kind: 'sound', pinyin: target.pinyin } : { kind: 'sound' };
    else promptArt = this.picture(contentRegistry.exercise(q.prompt.conceptId), q.prompt.quantity);
    this.paint(prompt, promptArt);
    prompt.frameMaterial.color.setHex(s.phase === 'feedback' ? FRAME_OK : FRAME_IDLE);
    this.show(prompt, true, !s.clock.paused);
    const slots = optionSlots(q.options.length);
    const live = !s.clock.paused && (s.phase === 'answering' || s.phase === 'correction');
    for (let i = 0; i < options.length; i++) {
      const card = options[i];
      const id = q.options[i];
      if (!id || s.hiddenOptions.includes(id)) {
        this.show(card, false, false);
        continue;
      }
      const concept = contentRegistry.exercise(id);
      this.place(card, slots[i]);
      this.paint(card, q.optionKind === 'picture' ? this.picture(concept) : writtenArt(concept, pinyin));
      const isTarget = id === q.targetConceptId;
      const wrong = s.wrongOptions.includes(id);
      let frame = FRAME_IDLE;
      if (isTarget && resolved) frame = FRAME_OK;
      else if (isTarget && s.phase === 'demo') frame = FRAME_DEMO;
      else if (wrong) frame = FRAME_WRONG;
      card.frameMaterial.color.setHex(frame);
      card.faceMaterial.color.setHex(wrong ? FACE_DIM : FACE_LIVE);
      this.show(card, true, live && !wrong);
    }
  }

  private onPressed(entity: Entity): void {
    const card = this.byEntity.get(entity);
    const run = this.run;
    if (!card?.live || !run || this.result) return;
    if (card.slot === PROMPT_SLOT_INDEX || run.kind === 'discovery') {
      this.command('replay');
      return;
    }
    this.selectOption(card.slot);
  }

  private setHover(entity: Entity, hovered: boolean): void {
    const card = this.byEntity.get(entity);
    if (!card) return;
    card.frame.scale.setScalar(hovered && card.live ? FRAME_BORDER * HOVER_SCALE : FRAME_BORDER);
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
  }

  private detachSession(): void {
    this.session?.removeEventListener('selectstart', this.onSelectStart);
    this.session = null;
  }

  /** Records which input made the selection, for evidence. */
  private readonly onSelectStart = (event: XRInputSourceEvent): void => {
    this.lastInput = event.inputSource.hand ? 'hand' : 'controller';
  };

  private emit(): void {
    for (const listener of this.listeners) listener();
  }
}
