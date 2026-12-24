// Imported only by the two lazy 3D clients. Each clone owns its own mixer.
// The exported clips are short rigid-part animations with a two-second hold point.
import type { AnimationMixer, Box3, LoopOnce, AnimationClip, Object3D } from 'three';

export function modelMotion(root: Object3D, clip: AnimationClip, reduced: boolean, mixer: AnimationMixer, bounds: Box3, once: typeof LoopOnce) {
  const action = mixer.clipAction(clip);
  action.setLoop(once, 1);
  action.clampWhenFinished = true;

  // Frame the complete path once. Following per-frame bounds would move the
  // camera with the actor and obscure the difference between 拿 and 放.
  action.play();
  for (let i = 0; i <= 12; i++) {
    mixer.setTime(clip.duration * i / 12);
    root.updateMatrixWorld(true);
    bounds.expandByObject(root, true);
  }
  function replay() {
    action.reset().play();
    mixer.setTime(reduced ? clip.duration : 0);
  }
  replay();
  return {
    bounds,
    replay,
    get playing() { return action.isRunning(); },
    advance(seconds: number) {
      if (action.isRunning()) mixer.update(Math.min(seconds, 0.1));
    },
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(root);
    },
  };
}
export type ModelMotion = ReturnType<typeof modelMotion>;
