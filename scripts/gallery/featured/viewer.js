import { icon } from './icons.js';
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const el = id => document.getElementById(id), space = el('space'), player = el('play'), bar = el('scrub'), cam = new T.OrthographicCamera(-1, 1, 1, -1, .01, 100);
let gl, controls, current, model, stamp = 0, action, mixer, duration = 2, t = 0, rate = 1, raf = 0, last, playing = false;
const scene = new T.Scene(), loader = new GLTFLoader();
const key = new T.DirectionalLight(0xfff6ed, 2.42), rim = new T.DirectionalLight(0xfff3e1, 1.38);
key.position.set(-2, 4, 4);
rim.position.set(1, 3, -3);
scene.add(key, rim, new T.HemisphereLight(0xfffbf4, 0xf5d6bf, 1.94));

function draw() {
  if (model)
    gl.render(scene, cam);
}

function fit() {
  if (!model || !space.clientHeight || !space.clientWidth)
    return;
  const w = space.clientWidth, h = space.clientHeight;
  gl.setSize(w, h, false);
  const s = current.span / 2 * (w < 550 ? 1.2 : 1.035);
  cam.right = s * Math.max(1, w / h);
  cam.left = -cam.right;
  cam.top = s * Math.max(1, h / w);
  cam.bottom = -cam.top;
  cam.updateProjectionMatrix();
  draw();
}
new ResizeObserver(fit).observe(space);

function reset() {
  if (!model)
    return;
  const rad = Math.PI / 180;
  controls.target.fromArray(current.center);
  cam.position.copy(controls.target).add(new T.Vector3().setFromSphericalCoords(6, Math.PI / 2 - current.el * rad, current.az * rad));
  cam.zoom = 1;
  controls.update();
  fit();
}

function playIcon() {
  const id = playing ? 'pause' : t >= duration ? 'reset' : 'play';
  player.innerHTML = icon(id);
  player.setAttribute('aria-label', playing ? 'Pause' : t >= duration ? 'Replay' : 'Play');
  player.toggleAttribute('data-end', id === 'reset');
}

function seek(value) {
  if (!action)
    return;
  t = Math.min(duration, Math.max(value, 0));
  action.reset().play();
  mixer.setTime(t);
  bar.value = t;
  el('time').value = t.toFixed(1) + ' s';
  draw();
}

function pause() {
  cancelAnimationFrame(raf);
  playing = false;
  playIcon();
}

function tick(now) {
  if (!playing)
    return;
  seek(t + (now - last) / 1000 * rate);
  last = now;
  if (t >= duration)
    pause();
  else
    raf = requestAnimationFrame(tick);
}

function play() {
  if (!action)
    return;
  if (t >= duration)
    seek(0);
  playing = true;
  playIcon();
  last = performance.now();
  raf = requestAnimationFrame(tick);
}
player.onclick = () => playing ? pause() : play();
bar.oninput = () => {
  pause();
  seek(+bar.value);
  playIcon();
};
el('speed').onclick = () => {
  rate = rate === 1 ? .5 : 1;
  el('speed').textContent = rate + '×';
};
el('restore').onclick = reset;
document.addEventListener('visibilitychange', () => {
  if (document.hidden)
    pause();
});

function dispose(obj) {
  obj.removeFromParent();
  obj.traverse(x => {
    if (x.isMesh) {
      x.geometry.dispose();
      x.material.dispose();
    }
  });
}

function clear() {
  stamp++;
  pause();
  if (model) {
    mixer?.stopAllAction();
    mixer?.uncacheRoot(model);
    dispose(model);
  }
  model = action = mixer = null;
  if (gl)
    gl.domElement.hidden = true;
  space.dataset.shown = '';
}
export { clear as unloadObject };

function fallback() {
  clear();
  el('poster').hidden = false;
  el('restore').disabled = true;
  el('hint').hidden = el('playback').hidden = true;
  el('loading').hidden = false;
  el('loading').textContent = '3D unavailable · Showing rendered card';
}

export async function loadObject(d, url) {
  clear();
  const token = stamp;
  current = d;
  el('loading').textContent = 'Loading 3D…';
  el('restore').disabled = true;
  try {
    if (!gl) {
      gl = new T.WebGLRenderer({ alpha: true, antialias: true });
      gl.setPixelRatio(Math.min(2, devicePixelRatio));
      space.append(gl.domElement);
      gl.domElement.addEventListener('webglcontextlost', fallback);
      controls = new OrbitControls(cam, gl.domElement);
      controls.enablePan = false;
      controls.minZoom = .5;
      controls.maxZoom = 5;
      controls.addEventListener('change', draw);
    }
    if (gl.getContext().isContextLost())
      throw Error();
    const g = await loader.loadAsync(url);
    if (stamp !== token) {
      dispose(g.scene);
      return;
    }
    model = g.scene;
    scene.add(model);
    if (!d.motion) {
      const box = new T.Box3().setFromObject(model, true);
      d.center = box.getCenter(new T.Vector3()).toArray();
      d.span = Math.max(...box.getSize(new T.Vector3()).toArray()) * 1.28;
    }
    else {
      mixer = new T.AnimationMixer(model);
      action = mixer.clipAction(g.animations[0]);
      duration = g.animations[0].duration;
      bar.max = duration;
      action.setLoop(T.LoopOnce, 1);
      action.clampWhenFinished = true;
    }
    el('poster').hidden = el('loading').hidden = true;
    el('restore').disabled = false;
    gl.domElement.hidden = false;
    el('hint').hidden = d.motion;
    el('playback').hidden = !d.motion;
    reset();
    space.dataset.shown = d.id;
    if (d.motion) {
      const still = window.matchMedia('(prefers-reduced-motion:reduce)').matches;
      seek(still ? duration : 0);
      playIcon();
      if (!still)
        play();
    }
  }
  catch {
    if (stamp === token)
      fallback();
  }
}
