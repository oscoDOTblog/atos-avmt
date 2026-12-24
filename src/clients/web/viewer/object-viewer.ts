// Turn and zoom one vocabulary model in 2D (ADR 0021). This is the only web
// file that may import Three.js, and it is only ever imported dynamically, so
// the 2D shell starts without it. It imports `three` rather than
// `@iwsdk/core`, which would bring in the whole XR engine; both resolve to the
// same package, so spatial mode never gets a second copy. There is no IWSDK
// world here, so models load through a plain GLTFLoader.
//
// Frames are drawn only while something changes.
import { modelMotion, type ModelMotion } from '../../../shared/ui/model-motion.js';
import {
  AnimationMixer,
  Box3,
  LoopOnce,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  type Object3D,
  PerspectiveCamera,
  Scene,
  Sphere,
  Spherical,
  Vector3,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export interface ViewerModel {
  url: string;
  /** Starting angles in degrees: those of the matching rendered card (ADR 0015). */
  azimuth: number;
  elevation: number;
}

/** What the learner sees now: whole degrees, and 1 for the starting zoom. */
export interface ViewerPose {
  azimuth: number;
  elevation: number;
  zoom: number;
}

const FOV = 30;
export const ZOOM_RANGE = { min: 0.6, max: 3 } as const;
const ZOOM_STEP = 1.3;
const RAD = Math.PI / 180;

/** How long the renderer and models are kept once nothing shows them. */
const IDLE_MS = 5000;

/**
 * One WebGL context draws every object on the page, because browsers allow
 * only a few (a question can show seven). Each view has its own plain canvas
 * and gets a copy of its frame. Models are parsed once and shared.
 */
class Shared {
  private static current: Shared | null = null;
  readonly lost = new Set<() => void>();
  private readonly renderer = new WebGLRenderer({ alpha: true, antialias: true });
  private readonly models = new Map<string, Promise<Object3D>>();
  private readonly size = { width: 0, height: 0 };
  private views = 0;
  private idle: ReturnType<typeof setTimeout> | undefined;

  /** Throws if the browser cannot create a WebGL context. */
  static acquire(): Shared {
    const shared = (Shared.current ??= new Shared());
    clearTimeout(shared.idle);
    shared.views++;
    return shared;
  }

  private constructor() {
    this.renderer.setPixelRatio(1);
    this.renderer.setScissorTest(true);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onLost);
  }

  release(): void {
    if (--this.views === 0) this.idle = setTimeout(() => this.dispose(), IDLE_MS);
  }

  async model(url: string): Promise<Object3D> {
    let model = this.models.get(url);
    if (!model) {
      model = new GLTFLoader().loadAsync(url).then(({ scene, animations }) => {
        scene.animations = animations;
        return scene;
      });
      this.models.set(url, model);
      model.catch(() => this.models.delete(url));
    }
    return (await model).clone(true);
  }

  draw(scene: Scene, camera: PerspectiveCamera, target: CanvasRenderingContext2D): void {
    const { width, height } = target.canvas;
    if (width > this.size.width || height > this.size.height) {
      this.size.width = Math.max(width, this.size.width);
      this.size.height = Math.max(height, this.size.height);
      this.renderer.setSize(this.size.width, this.size.height, false);
    }
    this.renderer.setViewport(0, 0, width, height);
    this.renderer.setScissor(0, 0, width, height);
    this.renderer.render(scene, camera);
    target.clearRect(0, 0, width, height);
    // The viewport starts at the bottom left; images start at the top left.
    target.drawImage(this.renderer.domElement, 0, this.size.height - height, width, height, 0, 0, width, height);
  }

  private readonly onLost = (): void => {
    if (Shared.current === this) Shared.current = null;
    for (const listener of [...this.lost]) listener();
  };

  private dispose(): void {
    if (Shared.current === this) Shared.current = null;
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onLost);
    for (const model of this.models.values()) void model.then(disposeModel, () => undefined);
    this.models.clear();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}

function disposeModel(model: Object3D): void {
  model.traverse((child) => {
    if (!(child instanceof Mesh)) return;
    child.geometry.dispose();
    for (const material of [child.material].flat()) material.dispose();
  });
}

export interface ViewerOptions {
  reducedMotion: boolean;
  /** Vertical swipes still scroll the page (tiles in a question). */
  scrollable: boolean;
  onPose: (pose: ViewerPose) => void;
  onLost: () => void;
}

export class ObjectViewer {
  private readonly shared = Shared.acquire();
  private readonly canvas = document.createElement('canvas');
  private readonly target: CanvasRenderingContext2D;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(FOV, 1, 0.05, 50);
  private readonly controls: OrbitControls;
  private readonly stage = new Group();
  private readonly resize: ResizeObserver;
  /** Camera distance at zoom 1: the whole model fits at any angle. */
  private readonly fit = 1 / Math.sin((FOV / 2) * RAD);
  private readonly offset = new Vector3();
  private readonly spherical = new Spherical();
  private start = { azimuth: 0, elevation: 0 };
  private model: Object3D | null = null;
  private frame = 0;
  private motion: ModelMotion | undefined;
  private paused = false;
  private lastFrame = 0;
  private request = 0;

  /** Throws if the browser cannot create a WebGL context. */
  constructor(
    private readonly host: HTMLElement,
    private readonly options: ViewerOptions,
  ) {
    this.target = this.canvas.getContext('2d') as CanvasRenderingContext2D;
    host.append(this.canvas);
    this.shared.lost.add(options.onLost);

    // Lights follow the camera, so the back of an object is lit like its front.
    const key = new DirectionalLight(0xffffff, 2.4);
    key.position.set(-2, 3, 2);
    this.camera.add(new HemisphereLight(0xffffff, 0xb8b0a4, 2.2), key);
    this.scene.add(this.camera, this.stage);

    this.controls = new OrbitControls(this.camera, this.canvas);
    if (options.scrollable) this.canvas.style.touchAction = 'pan-y';
    this.controls.enablePan = false;
    this.controls.enableDamping = !options.reducedMotion;
    this.controls.minDistance = this.fit / ZOOM_RANGE.max;
    this.controls.maxDistance = this.fit / ZOOM_RANGE.min;
    this.controls.addEventListener('change', this.draw);
    this.controls.addEventListener('start', this.draw);

    this.resize = new ResizeObserver(() => this.fitHost());
    this.resize.observe(host);
    this.fitHost();
  }

  /** Replaces the model. Resolves false if another call or disposal overtook it. */
  async show({ url, azimuth, elevation }: ViewerModel): Promise<boolean> {
    const mine = ++this.request;
    this.clear();
    const scene = await this.shared.model(url);
    if (mine !== this.request) return false;
    if (scene.animations.length) {
      this.motion = modelMotion(scene, scene.animations[0], this.options.reducedMotion, new AnimationMixer(scene), new Box3(), LoopOnce);
      this.lastFrame = 0;
    }
    const sphere = (this.motion?.bounds ?? new Box3().setFromObject(scene, true)).getBoundingSphere(new Sphere());
    if (!(sphere.radius > 0)) throw new Error(`${url} is empty`);
    this.model = scene;
    this.stage.scale.setScalar(1 / sphere.radius);
    this.stage.position.copy(sphere.center).divideScalar(-sphere.radius);
    this.stage.add(scene);
    this.start = { azimuth, elevation };
    this.reset();
    this.paint();
    return true;
  }

  playback(paused: boolean, replay: boolean): void {
    this.paused = paused;
    if (!this.motion) return;
    if (replay) this.motion.replay();
    this.lastFrame = 0;
    this.draw();
  }

  reset(): void {
    this.place(this.start.azimuth * RAD, (90 - this.start.elevation) * RAD, this.fit);
  }

  zoom(direction: 'in' | 'out'): void {
    const { theta, phi, radius } = this.current();
    this.place(theta, phi, direction === 'in' ? radius / ZOOM_STEP : radius * ZOOM_STEP);
  }

  /** Turns the object by whole degrees (keyboard). */
  turn(azimuth: number, elevation: number): void {
    const { theta, phi, radius } = this.current();
    this.place(theta + azimuth * RAD, phi - elevation * RAD, radius);
  }

  dispose(): void {
    this.request++;
    cancelAnimationFrame(this.frame);
    this.resize.disconnect();
    this.controls.dispose();
    this.clear();
    this.shared.lost.delete(this.options.onLost);
    this.canvas.remove();
    this.shared.release();
  }

  private clear(): void {
    this.motion?.dispose();
    this.motion = undefined;
    delete this.canvas.dataset.state;
    if (!this.model) return;
    this.stage.remove(this.model);
    this.model = null;
    this.target.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  private paint(): void {
    if (this.model && this.canvas.width > 0) this.shared.draw(this.scene, this.camera, this.target);
  }

  private current(): Spherical {
    return this.spherical.setFromVector3(this.offset.copy(this.camera.position));
  }

  private place(theta: number, phi: number, radius: number): void {
    const distance = Math.min(this.controls.maxDistance, Math.max(this.controls.minDistance, radius));
    // An undamped update uses up any spin left from a flick, so the view stays where it is put.
    const { enableDamping } = this.controls;
    this.controls.enableDamping = false;
    this.controls.update();
    this.controls.enableDamping = enableDamping;
    this.camera.position.setFromSpherical(this.spherical.set(distance, phi, theta).makeSafe());
    this.controls.update();
    this.draw();
  }

  private fitHost(): void {
    const { clientWidth: width, clientHeight: height } = this.host;
    if (width === 0 || height === 0) return;
    const ratio = Math.min(window.devicePixelRatio, 2);
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.draw();
  }

  /** Draws on the next frame, and keeps going while the controls ease to a stop. */
  private readonly draw = (): void => {
    if (this.frame) return;
    this.frame = requestAnimationFrame((now) => {
      this.frame = 0;
      if (this.motion) {
        if (!this.paused && this.motion.playing) {
          this.motion.advance(this.lastFrame ? (now - this.lastFrame) / 1000 : 0);
          this.lastFrame = now;
          if (this.motion.playing) this.draw();
        }
        this.canvas.dataset.state = this.paused ? 'paused' : this.motion.playing ? 'playing' : 'held';
      }
      if (this.controls.enableDamping) this.controls.update();
      this.paint();
      const { theta, phi, radius } = this.current();
      this.options.onPose({ azimuth: Math.round(theta / RAD), elevation: Math.round(90 - phi / RAD), zoom: Math.round((this.fit / radius) * 100) / 100 });
    });
  };
}
