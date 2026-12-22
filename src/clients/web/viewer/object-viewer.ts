// Turn and zoom one vocabulary model in 2D (ADR 0021). This is the only web
// file that may import Three.js, and it is only ever imported dynamically, so
// the 2D shell starts without it. It imports `three` rather than
// `@iwsdk/core`, which would bring in the whole XR engine; both resolve to the
// same package, so spatial mode never gets a second copy. There is no IWSDK
// world here, so models load through a plain GLTFLoader.
//
// Frames are drawn only while something changes.
import {
  Box3,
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

function disposeModel(model: Object3D): void {
  model.traverse((child) => {
    if (!(child instanceof Mesh)) return;
    child.geometry.dispose();
    for (const material of [child.material].flat()) material.dispose();
  });
}

export class ObjectViewer {
  private readonly renderer: WebGLRenderer;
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
  private request = 0;

  /** Throws if the browser cannot create a WebGL context. */
  constructor(
    private readonly host: HTMLElement,
    private readonly options: { reducedMotion: boolean; onPose: (pose: ViewerPose) => void; onLost: () => void },
  ) {
    this.renderer = new WebGLRenderer({ alpha: true, antialias: true });
    const canvas = this.renderer.domElement;
    host.append(canvas);
    canvas.addEventListener('webglcontextlost', options.onLost);

    // Lights follow the camera, so the back of an object is lit like its front.
    const key = new DirectionalLight(0xffffff, 2.4);
    key.position.set(-2, 3, 2);
    this.camera.add(new HemisphereLight(0xffffff, 0xb8b0a4, 2.2), key);
    this.scene.add(this.camera, this.stage);

    this.controls = new OrbitControls(this.camera, canvas);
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
    const { scene } = await new GLTFLoader().loadAsync(url);
    if (mine !== this.request) {
      disposeModel(scene);
      return false;
    }
    const sphere = new Box3().setFromObject(scene, true).getBoundingSphere(new Sphere());
    if (!(sphere.radius > 0)) throw new Error(`${url} is empty`);
    this.model = scene;
    this.stage.scale.setScalar(1 / sphere.radius);
    this.stage.position.copy(sphere.center).divideScalar(-sphere.radius);
    this.stage.add(scene);
    this.start = { azimuth, elevation };
    this.reset();
    this.renderer.render(this.scene, this.camera);
    return true;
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
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('webglcontextlost', this.options.onLost);
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    canvas.remove();
  }

  private clear(): void {
    if (!this.model) return;
    this.stage.remove(this.model);
    disposeModel(this.model);
    this.model = null;
    this.renderer.render(this.scene, this.camera);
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
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.draw();
  }

  /** Draws on the next frame, and keeps going while the controls ease to a stop. */
  private readonly draw = (): void => {
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      if (this.controls.enableDamping) this.controls.update();
      this.renderer.render(this.scene, this.camera);
      const { theta, phi, radius } = this.current();
      this.options.onPose({ azimuth: Math.round(theta / RAD), elevation: Math.round(90 - phi / RAD), zoom: Math.round((this.fit / radius) * 100) / 100 });
    });
  };
}
