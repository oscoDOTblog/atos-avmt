// AR workstation (docs/ARCHITECTURE.md §2–2.3): floating placement with an
// optional hit-test desk preview, recenter, discrete resize and height
// adjustment, interaction ownership and safe cancellation on interruption.
//
// Placement only moves the virtual workstation root, never the tracked camera.
// Ownership: one-hand grabs use the SDK's single-pointer handles (first grab
// wins, no hand-to-hand transfer). A release over the target ring snaps the
// object onto it; any other release returns it to its spawn anchor. Blur,
// lost input source and reference-space reset force-release held objects.

import {
  createSystem,
  type Entity,
  Grabbed,
  GrabSystem,
  Mesh,
  MeshBasicMaterial,
  type Object3D,
  Quaternion,
  RingGeometry,
  Vector3,
  VisibilityState,
} from '@iwsdk/core';
import type { ArClientContext } from '../../../app/ar-context.js';
import {
  HEIGHT_STEP_M,
  snapHeightOffset,
  stepScale,
} from '../../../shared/storage/settings.js';
import {
  floatingPose,
  navMountY,
  type RootPose,
  surfacePose,
  withinSnap,
} from '../workstation/layout.js';

export type PlacementState = 'floating' | 'previewing' | 'placed';

export type WorkstationEvent =
  | { type: 'changed' }
  | { type: 'repositioned'; via: 'recenter' | 'surface' | 'reset' }
  | { type: 'grab'; name: string; hand: 'left' | 'right' | null }
  | { type: 'release'; name: string; onTarget: boolean }
  | { type: 'notice'; text: string };

const MAX_SURFACE_TILT_COS = Math.cos((20 * Math.PI) / 180);
const STABLE_MS = 250;
const STABLE_RADIUS_M = 0.02;
const PREVIEW_SELECT_GRACE_MS = 400;
const RECENTER_AFTER_FRAMES = 5;
const TARGET_RADIUS_M = 0.09;
const TARGET_HEIGHT_M = 0.12;
const GRAB_IDS = ['grab-near', 'grab-distance'] as const;
const COLOR_IDLE = 0xbc8a4c;
const COLOR_OK = 0x54795e;

interface Anchor {
  position: Vector3;
  quaternion: Quaternion;
}

export class WorkstationSystem extends createSystem({
  grabbed: { required: [Grabbed] },
}) {
  placement: PlacementState = 'floating';
  scale = 1;
  heightOffset = 0;
  targetFilled = false;

  private context: ArClientContext | null = null;
  private root: Object3D | undefined;
  private navMount: Object3D | undefined;
  private spawnCenter: Object3D | undefined;
  private session: XRSession | null = null;
  private hitSource: XRHitTestSource | null = null;
  private base: RootPose = { x: 0, y: 1.1, z: -0.55, yaw: 0 };
  private previewStartedMs = 0;
  private stableMs = 0;
  private previewValid = false;
  private recenterFrames = -1;
  private readonly listeners = new Set<(event: WorkstationEvent) => void>();
  private readonly anchors = new Map<Object3D, Anchor>();
  private readonly holders = new Map<Entity, 'left' | 'right' | null>();
  private reticle!: Mesh;
  private reticleMaterial!: MeshBasicMaterial;
  private target!: Mesh;
  private targetMaterial!: MeshBasicMaterial;
  private readonly hitPosition = new Vector3();
  private readonly lastHitPosition = new Vector3();
  private readonly hitQuaternion = new Quaternion();
  private readonly surfaceNormal = new Vector3();
  private readonly headPosition = new Vector3();
  private readonly headQuaternion = new Quaternion();
  private readonly forward = new Vector3();
  private readonly objectPosition = new Vector3();
  private readonly targetPosition = new Vector3();

  init(): void {
    this.root = this.world.getSceneObject('workstation');
    this.navMount = this.world.getSceneObject('nav-mount');
    this.spawnCenter = this.world.getSceneObject('spawn-center');
    for (const id of GRAB_IDS) {
      const object = this.world.getSceneObject(id);
      if (object) {
        this.anchors.set(object, {
          position: object.position.clone(),
          quaternion: object.quaternion.clone(),
        });
      }
    }

    this.reticleMaterial = new MeshBasicMaterial({ color: COLOR_IDLE, transparent: true, opacity: 0.9 });
    this.reticle = new Mesh(new RingGeometry(0.05, 0.07, 40).rotateX(-Math.PI / 2), this.reticleMaterial);
    this.reticle.visible = false;
    this.reticle.name = 'placement-reticle';
    this.world.createTransformEntity(this.reticle);

    // Tutorial drop target on the centre spawn point (session feedback only).
    this.targetMaterial = new MeshBasicMaterial({ color: COLOR_IDLE, transparent: true, opacity: 0.85 });
    this.target = new Mesh(new RingGeometry(0.06, 0.08, 40).rotateX(-Math.PI / 2), this.targetMaterial);
    this.target.name = 'tutorial-target';
    this.target.position.y = -0.035;
    this.target.visible = false;
    const centerEntity = this.world.getSceneEntity('spawn-center');
    this.world.createTransformEntity(this.target, centerEntity ? { parent: centerEntity } : undefined);

    this.cleanupFuncs.push(
      () => {
        this.reticle.geometry.dispose();
        this.reticleMaterial.dispose();
        this.target.geometry.dispose();
        this.targetMaterial.dispose();
      },
      this.queries.grabbed.subscribe('qualify', (entity) => this.onGrab(entity)),
      this.queries.grabbed.subscribe('disqualify', (entity) => this.onRelease(entity)),
      this.world.visibilityState.subscribe((state) => this.onVisibility(state)),
      () => this.detachSession(),
      () => this.listeners.clear(),
    );
  }

  /** Called once by the AR mount after registration. */
  configure(context: ArClientContext): void {
    this.context = context;
    const { ar } = context.settings();
    this.scale = ar.scale;
    this.heightOffset = ar.heightOffset;
    this.applyPose();
  }

  subscribe(listener: (event: WorkstationEvent) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  update(delta: number): void {
    if (this.recenterFrames >= 0 && ++this.recenterFrames >= RECENTER_AFTER_FRAMES) {
      this.recenterFrames = -1;
      this.recenter('initial');
    }
    if (this.placement === 'previewing' && this.hitSource) this.updatePreview(delta * 1000);
  }

  // ---- placement -----------------------------------------------------------

  /** Floating placement in front of the viewer; also cancels a preview. */
  recenter(reason: 'initial' | 'recenter' | 'reset' = 'recenter'): void {
    this.stopPreview();
    if (!this.session || !this.root) return;
    const head = this.player.head;
    head.getWorldPosition(this.headPosition);
    head.getWorldQuaternion(this.headQuaternion);
    this.forward.set(0, 0, -1).applyQuaternion(this.headQuaternion);
    this.base = floatingPose(this.headPosition, this.forward);
    this.placement = 'floating';
    this.applyPose();
    if (reason !== 'initial') this.emit({ type: 'repositioned', via: reason });
    this.emit({ type: 'changed' });
  }

  async startSurfacePreview(): Promise<void> {
    const session = this.session;
    if (!session || this.placement === 'previewing') return;
    const enabled = session.enabledFeatures;
    if (enabled && !enabled.includes('hit-test')) {
      this.emit({ type: 'notice', text: '桌面放置不可用, 保持漂浮 Desk placement unavailable, floating' });
      return;
    }
    let source: XRHitTestSource | undefined;
    try {
      const viewer = await session.requestReferenceSpace('viewer');
      source = await this.world.requestHitTestSource({ space: viewer });
    } catch (error) {
      console.warn('[AVMT] hit-test source unavailable', error);
    }
    if (!source || this.session !== session) {
      source?.cancel();
      this.emit({ type: 'notice', text: '桌面放置不可用, 保持漂浮 Desk placement unavailable, floating' });
      return;
    }
    this.hitSource = source;
    this.placement = 'previewing';
    this.previewStartedMs = performance.now();
    this.stableMs = 0;
    this.previewValid = false;
    this.emit({ type: 'changed' });
  }

  get previewReady(): boolean {
    return this.previewValid;
  }

  stepScale(steps: number): void {
    const next = stepScale(this.scale, steps);
    if (next === this.scale) return;
    this.scale = next;
    this.applyPose();
    this.context?.updateArSettings({ scale: next });
    this.emit({ type: 'changed' });
  }

  stepHeight(steps: number): void {
    const next = snapHeightOffset(this.heightOffset + steps * HEIGHT_STEP_M);
    if (Math.abs(next - this.heightOffset) < 1e-9) return;
    this.heightOffset = next;
    this.applyPose();
    this.context?.updateArSettings({ heightOffset: next });
    this.emit({ type: 'changed' });
  }

  setTargetVisible(visible: boolean): void {
    this.target.visible = visible;
    if (visible) {
      this.targetFilled = false;
      this.targetMaterial.color.setHex(COLOR_IDLE);
      this.resetObjects();
    }
  }

  /** Local Y of the panel mount inside the workstation root (0 is the desk plane when placed). */
  get mountY(): number {
    return this.navMount?.position.y ?? 0;
  }

  /** Hides the tutorial objects while an activity uses the activity mount. */
  setTutorialObjectsVisible(visible: boolean): void {
    if (!visible) this.resetObjects();
    for (const object of this.anchors.keys()) object.visible = visible;
  }

  /** Returns every tutorial object to its spawn anchor (releasing it first). */
  resetObjects(): void {
    this.releaseAll();
    for (const [object, anchor] of this.anchors) {
      object.position.copy(anchor.position);
      object.quaternion.copy(anchor.quaternion);
    }
  }

  private applyPose(): void {
    const root = this.root;
    if (!root) return;
    root.position.set(this.base.x, this.base.y + this.heightOffset, this.base.z);
    root.rotation.set(0, this.base.yaw, 0);
    root.scale.setScalar(this.scale);
    if (this.navMount && this.session) {
      this.player.head.getWorldPosition(this.headPosition);
      this.navMount.position.y = navMountY(this.headPosition.y, root.position.y, this.scale);
    }
  }

  private updatePreview(deltaMs: number): void {
    const results = this.world.getHitTestResults(this.hitSource!);
    const space = this.world.xrReferenceSpace;
    const pose = space ? results[0]?.getPose(space) : undefined;
    if (!pose) {
      this.reticle.visible = false;
      this.stableMs = 0;
      this.setPreviewValid(false);
      return;
    }
    const { position: p, orientation: q } = pose.transform;
    this.hitPosition.set(p.x, p.y, p.z).applyMatrix4(this.player.matrixWorld);
    this.hitQuaternion.set(q.x, q.y, q.z, q.w);
    this.surfaceNormal.set(0, 1, 0).applyQuaternion(this.hitQuaternion);
    const upward = this.surfaceNormal.y >= MAX_SURFACE_TILT_COS;
    this.reticle.visible = true;
    this.reticle.position.copy(this.hitPosition);
    this.reticle.position.y += 0.003;
    if (upward && this.hitPosition.distanceTo(this.lastHitPosition) < STABLE_RADIUS_M) {
      this.stableMs += deltaMs;
    } else {
      this.stableMs = 0;
    }
    this.lastHitPosition.copy(this.hitPosition);
    this.setPreviewValid(upward && this.stableMs >= STABLE_MS);
  }

  private setPreviewValid(valid: boolean): void {
    if (valid === this.previewValid) return;
    this.previewValid = valid;
    this.reticleMaterial.color.setHex(valid ? COLOR_OK : COLOR_IDLE);
    this.emit({ type: 'changed' });
  }

  private readonly onSelect = (): void => {
    if (this.placement !== 'previewing' || !this.previewValid) return;
    if (performance.now() - this.previewStartedMs < PREVIEW_SELECT_GRACE_MS) return;
    this.player.head.getWorldPosition(this.headPosition);
    this.base = surfacePose(this.hitPosition, this.headPosition);
    this.stopPreview();
    this.placement = 'placed';
    this.applyPose();
    this.emit({ type: 'repositioned', via: 'surface' });
    this.emit({ type: 'changed' });
  };

  private stopPreview(): void {
    this.hitSource?.cancel();
    this.hitSource = null;
    this.reticle.visible = false;
    this.previewValid = false;
    if (this.placement === 'previewing') {
      this.placement = 'floating';
      this.emit({ type: 'changed' });
    }
  }

  // ---- interaction ownership ------------------------------------------------

  private onGrab(entity: Entity): void {
    const hand = this.world.getSystem(GrabSystem)?.getHolderHand(entity) ?? null;
    this.holders.set(entity, hand);
    if (hand) this.pulse(hand);
    this.emit({ type: 'grab', name: entity.object3D?.name ?? 'object', hand });
  }

  private onRelease(entity: Entity): void {
    this.holders.delete(entity);
    const object = entity.object3D;
    if (!object) return;
    const anchor = this.anchors.get(object);
    let onTarget = false;
    if (this.target.visible && this.spawnCenter && object.parent) {
      object.getWorldPosition(this.objectPosition);
      this.target.getWorldPosition(this.targetPosition);
      onTarget = withinSnap(this.objectPosition, this.targetPosition, TARGET_RADIUS_M * this.scale, TARGET_HEIGHT_M * this.scale);
    }
    if (onTarget) {
      // Snap onto the ring: centre above it in the object's parent space.
      this.targetPosition.y += 0.035 * this.scale;
      object.parent!.worldToLocal(object.position.copy(this.targetPosition));
      if (anchor) object.quaternion.copy(anchor.quaternion);
      this.targetFilled = true;
      this.targetMaterial.color.setHex(COLOR_OK);
    } else if (anchor) {
      // Invalid release: back to the previous anchor, no throwing.
      object.position.copy(anchor.position);
      object.quaternion.copy(anchor.quaternion);
    }
    this.emit({ type: 'release', name: object.name, onTarget });
  }

  private releaseAll(): void {
    const grab = this.world.getSystem(GrabSystem);
    if (!grab) return;
    for (const entity of this.queries.grabbed.entities) grab.forceRelease(entity);
  }

  private pulse(hand: 'left' | 'right'): void {
    if (!this.context?.settings().ar.haptics) return;
    for (const source of this.session?.inputSources ?? []) {
      if (source.handedness !== hand) continue;
      const actuator = source.gamepad?.hapticActuators?.[0] as
        | (GamepadHapticActuator & { pulse?: (value: number, duration: number) => Promise<boolean> })
        | undefined;
      void actuator?.pulse?.(0.4, 40)?.catch(() => undefined);
    }
  }

  // ---- session lifecycle ------------------------------------------------------

  private onVisibility(state: VisibilityState): void {
    if (state === VisibilityState.NonImmersive) {
      this.detachSession();
      return;
    }
    this.attachSession();
    if (state === VisibilityState.VisibleBlurred) {
      // System menu or other interruption: cancel incomplete interactions.
      this.stopPreview();
      this.releaseAll();
    }
  }

  private attachSession(): void {
    const session = this.world.session;
    if (!session || session === this.session) return;
    this.session = session;
    session.addEventListener('select', this.onSelect);
    session.addEventListener('inputsourceschange', this.onInputSourcesChange);
    this.world.xrReferenceSpace?.addEventListener('reset', this.onReferenceReset);
    this.recenterFrames = 0;
  }

  private detachSession(): void {
    const session = this.session;
    this.stopPreview();
    if (!session) return;
    session.removeEventListener('select', this.onSelect);
    session.removeEventListener('inputsourceschange', this.onInputSourcesChange);
    this.world.xrReferenceSpace?.removeEventListener('reset', this.onReferenceReset);
    this.session = null;
    this.placement = 'floating';
  }

  private readonly onInputSourcesChange = (event: XRInputSourcesChangeEvent): void => {
    const grab = this.world.getSystem(GrabSystem);
    for (const removed of event.removed) {
      for (const [entity, hand] of this.holders) {
        if (hand !== null && hand === removed.handedness) grab?.forceRelease(entity);
      }
    }
    this.emit({ type: 'changed' });
  };

  private readonly onReferenceReset = (): void => {
    this.releaseAll();
    this.recenter('reset');
    this.emit({ type: 'notice', text: '空间已重置, 已重新居中 Tracking reset, recentred' });
  };

  private emit(event: WorkstationEvent): void {
    for (const listener of this.listeners) listener(event);
  }
}
