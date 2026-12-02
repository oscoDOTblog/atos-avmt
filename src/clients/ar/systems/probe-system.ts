// M0 AR technical probe: spatial Chinese text, left/right controller and hand
// input reporting, grab feedback, floating workstation placement with an
// optional hit-test surface preview, local audio, and in-session exit.
// Placement only moves the virtual workstation root; the tracked camera is
// never modified.

import {
  AudioUtils,
  createSystem,
  type Entity,
  Grabbed,
  GrabSystem,
  Mesh,
  MeshBasicMaterial,
  type Object3D,
  Quaternion,
  RingGeometry,
  type UIKit,
  type UIKitMLAsset,
  Vector3,
  VisibilityState,
} from '@iwsdk/core';
import { loadArFont } from '../ui/probe-font.js';

type PlacementState = 'floating' | 'previewing' | 'placed';

const FLOAT_DISTANCE_M = 0.55;
const FLOAT_BELOW_EYE_M = 0.35;
const SURFACE_LIFT_M = 0.06;
const MAX_SURFACE_TILT_COS = Math.cos((20 * Math.PI) / 180);
const STABLE_MS = 250;
const STABLE_RADIUS_M = 0.02;
const PREVIEW_SELECT_GRACE_MS = 400;
const RECENTER_AFTER_FRAMES = 5;

const SIDE_LABEL: Record<XRHandedness, string> = {
  left: '左 L',
  right: '右 R',
  none: '-',
};

export class ProbeSystem extends createSystem({
  grabbed: { required: [Grabbed] },
}) {
  private panel: UIKitMLAsset | undefined;
  private workstation: Object3D | undefined;
  private texts = new Map<string, UIKit.Text>();
  private session: XRSession | null = null;
  private hitSource: XRHitTestSource | null = null;
  private placement: PlacementState = 'floating';
  private previewStartedMs = 0;
  private stableMs = 0;
  private previewValid = false;
  private recenterFrames = -1;
  private reticle!: Mesh;
  private reticleMaterial!: MeshBasicMaterial;
  private readonly hitPosition = new Vector3();
  private readonly lastHitPosition = new Vector3();
  private readonly hitQuaternion = new Quaternion();
  private readonly surfaceNormal = new Vector3();
  private readonly headPosition = new Vector3();
  private readonly headQuaternion = new Quaternion();
  private readonly forward = new Vector3();

  init(): void {
    this.panel = this.world.getSceneObject<UIKitMLAsset>('probe-panel');
    this.workstation = this.world.getSceneObject('workstation');
    for (const id of [
      'font-status',
      'input-status',
      'action-status',
      'grab-status',
      'placement-status',
    ]) {
      const text = this.panel?.getElementById<UIKit.Text>(id);
      if (text) this.texts.set(id, text);
    }

    this.bindButton('btn-surface', () => void this.startSurfacePreview());
    this.bindButton('btn-float', () => this.returnToFloating('漂浮 floating'));
    this.bindButton('btn-sound', () => this.playSound());
    this.bindButton('btn-exit', () => this.world.exitXR());

    this.reticleMaterial = new MeshBasicMaterial({
      color: 0xbc8a4c,
      transparent: true,
      opacity: 0.9,
    });
    this.reticle = new Mesh(
      new RingGeometry(0.05, 0.07, 40).rotateX(-Math.PI / 2),
      this.reticleMaterial,
    );
    this.reticle.visible = false;
    this.reticle.name = 'placement-reticle';
    this.world.createTransformEntity(this.reticle);
    this.cleanupFuncs.push(() => {
      this.reticle.geometry.dispose();
      this.reticleMaterial.dispose();
    });

    this.cleanupFuncs.push(
      this.queries.grabbed.subscribe('qualify', (entity) =>
        this.onGrab(entity, true),
      ),
      this.queries.grabbed.subscribe('disqualify', (entity) =>
        this.onGrab(entity, false),
      ),
      this.world.visibilityState.subscribe((state) => {
        if (state === VisibilityState.NonImmersive) this.detachSession();
        else this.attachSession();
      }),
      () => this.detachSession(),
    );

    void this.applyFont();
  }

  update(delta: number): void {
    if (this.recenterFrames >= 0 && ++this.recenterFrames >= RECENTER_AFTER_FRAMES) {
      this.recenterFrames = -1;
      this.returnToFloating('漂浮 floating');
    }
    if (this.placement === 'previewing' && this.hitSource) {
      this.updatePreview(delta * 1000);
    }
  }

  private bindButton(id: string, handler: () => void): void {
    const button = this.panel?.getElementById(id);
    if (!button) return;
    button.addEventListener('click', handler);
    this.cleanupFuncs.push(() => button.removeEventListener('click', handler));
  }

  private setText(id: string, text: string): void {
    this.texts.get(id)?.setProperties({ text });
  }

  private async applyFont(): Promise<void> {
    try {
      const families = await loadArFont();
      const family = Object.keys(families)[0];
      const root = this.panel?.getElementById('probe-root');
      if (!family || !root) throw new Error('No font family or panel root');
      root.setProperties({ fontFamilies: families, fontFamily: family });
      this.setText('font-status', `字体 Font: ${family} OK`);
    } catch (error) {
      console.error('[AVMT] spatial font failed', error);
      this.setText('font-status', 'Font: failed (see console)');
    }
  }

  // ---- session lifecycle -------------------------------------------------

  private attachSession(): void {
    const session = this.world.session;
    if (!session || session === this.session) return;
    this.session = session;
    session.addEventListener('inputsourceschange', this.onInputSourcesChange);
    session.addEventListener('selectstart', this.onInputAction);
    session.addEventListener('squeezestart', this.onInputAction);
    session.addEventListener('select', this.onSelect);
    this.world.xrReferenceSpace?.addEventListener('reset', this.onReferenceReset);
    this.onInputSourcesChange();
    this.recenterFrames = 0;
  }

  private detachSession(): void {
    const session = this.session;
    this.stopPreview();
    if (!session) return;
    session.removeEventListener('inputsourceschange', this.onInputSourcesChange);
    session.removeEventListener('selectstart', this.onInputAction);
    session.removeEventListener('squeezestart', this.onInputAction);
    session.removeEventListener('select', this.onSelect);
    this.world.xrReferenceSpace?.removeEventListener('reset', this.onReferenceReset);
    this.session = null;
    this.placement = 'floating';
  }

  // ---- input probe -------------------------------------------------------

  private readonly onInputSourcesChange = (): void => {
    const parts: string[] = [];
    for (const source of this.session?.inputSources ?? []) {
      if (source.targetRayMode === 'gaze' || source.handedness === 'none') {
        continue;
      }
      parts.push(
        `${SIDE_LABEL[source.handedness]} ${source.hand ? '手 hand' : 'controller'}`,
      );
    }
    this.setText(
      'input-status',
      `输入 Input: ${parts.length > 0 ? parts.join(' · ') : '无 none'}`,
    );
  };

  private readonly onInputAction = (event: XRInputSourceEvent): void => {
    const side = SIDE_LABEL[event.inputSource.handedness];
    const kind = event.type === 'squeezestart' ? 'squeeze' : 'select';
    this.setText('action-status', `操作 Last action: ${side} ${kind}`);
  };

  private onGrab(entity: Entity, held: boolean): void {
    const name = entity.object3D?.name || 'object';
    if (!held) {
      this.setText('grab-status', `抓取 Grab: ${name} released`);
      return;
    }
    const hand = this.world.getSystem(GrabSystem)?.getHolderHand(entity);
    const side = hand ? SIDE_LABEL[hand] : '-';
    this.setText('grab-status', `抓取 Grab: ${name} ${side}`);
  }

  private playSound(): void {
    const entity = this.world.getSceneEntity('probe-audio');
    if (!entity) return;
    AudioUtils.play(entity);
    this.setText('action-status', '操作 Last action: 声音 sound');
  }

  // ---- placement ---------------------------------------------------------

  private returnToFloating(label: string): void {
    this.stopPreview();
    const root = this.workstation;
    if (!root || !this.session) {
      this.placement = 'floating';
      return;
    }
    const head = this.player.head;
    head.getWorldPosition(this.headPosition);
    head.getWorldQuaternion(this.headQuaternion);
    this.forward.set(0, 0, -1).applyQuaternion(this.headQuaternion);
    this.forward.y = 0;
    if (this.forward.lengthSq() < 1e-6) this.forward.set(0, 0, -1);
    this.forward.normalize();
    root.position.set(
      this.headPosition.x + this.forward.x * FLOAT_DISTANCE_M,
      this.headPosition.y - FLOAT_BELOW_EYE_M,
      this.headPosition.z + this.forward.z * FLOAT_DISTANCE_M,
    );
    root.rotation.set(0, Math.atan2(-this.forward.x, -this.forward.z), 0);
    this.placement = 'floating';
    this.setText('placement-status', `放置 Placement: ${label}`);
  }

  private async startSurfacePreview(): Promise<void> {
    const session = this.session;
    if (!session || this.placement === 'previewing') return;
    const enabled = session.enabledFeatures;
    if (enabled && !enabled.includes('hit-test')) {
      this.setText('placement-status', '放置 Placement: 表面不可用 no hit-test, floating');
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
      this.setText('placement-status', '放置 Placement: 表面不可用 unavailable, floating');
      return;
    }
    this.hitSource = source;
    this.placement = 'previewing';
    this.previewStartedMs = performance.now();
    this.stableMs = 0;
    this.previewValid = false;
    this.setText('placement-status', '放置 Placement: 正在寻找表面 searching');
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
    this.reticleMaterial.color.setHex(valid ? 0x54795e : 0xbc8a4c);
    this.setText(
      'placement-status',
      valid
        ? '放置 Placement: 按扳机确认 trigger to confirm'
        : '放置 Placement: 正在寻找表面 searching',
    );
  }

  private readonly onSelect = (): void => {
    if (this.placement !== 'previewing' || !this.previewValid) return;
    if (performance.now() - this.previewStartedMs < PREVIEW_SELECT_GRACE_MS) {
      return;
    }
    const root = this.workstation;
    if (!root) return;
    this.player.head.getWorldPosition(this.headPosition);
    root.position.set(
      this.hitPosition.x,
      this.hitPosition.y + SURFACE_LIFT_M,
      this.hitPosition.z,
    );
    root.rotation.set(
      0,
      Math.atan2(
        this.headPosition.x - this.hitPosition.x,
        this.headPosition.z - this.hitPosition.z,
      ),
      0,
    );
    this.stopPreview();
    this.placement = 'placed';
    this.setText('placement-status', '放置 Placement: 表面 surface (confirmed)');
  };

  private readonly onReferenceReset = (): void => {
    this.returnToFloating('reference reset, 漂浮 floating');
  };

  private stopPreview(): void {
    this.hitSource?.cancel();
    this.hitSource = null;
    this.reticle.visible = false;
    this.previewValid = false;
    if (this.placement === 'previewing') this.placement = 'floating';
  }
}
