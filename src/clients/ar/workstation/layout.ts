// Pure workstation placement math (docs/ARCHITECTURE.md §2, §2.1). Metres,
// Y up, forward is local -Z. Only the virtual workstation root moves; the
// tracked camera is never modified. Kept free of IWSDK imports for tests.

/** Near interaction zone: in front of and below the eyes (seated reach). */
export const FLOAT_DISTANCE_M = 0.5;
export const FLOAT_BELOW_EYE_M = 0.35;
/** Desk placement lifts the workstation slightly above the hit plane. */
export const SURFACE_LIFT_M = 0.06;
/** Navigation panel centre sits a little below eye level. */
export const NAV_BELOW_EYE_M = 0.05;
export const NAV_MIN_LOCAL_Y = 0.15;
export const NAV_MAX_LOCAL_Y = 0.9;

export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

export interface RootPose {
  x: number;
  y: number;
  z: number;
  /** Rotation about +Y so the workstation's -Z points away from the viewer. */
  yaw: number;
}

/** Floating pose from the head position and (any) head forward vector. */
export function floatingPose(head: Vec3Like, forward: Vec3Like): RootPose {
  let fx = forward.x;
  let fz = forward.z;
  const length = Math.hypot(fx, fz);
  if (length < 1e-6) {
    fx = 0;
    fz = -1;
  } else {
    fx /= length;
    fz /= length;
  }
  return {
    x: head.x + fx * FLOAT_DISTANCE_M,
    y: head.y - FLOAT_BELOW_EYE_M,
    z: head.z + fz * FLOAT_DISTANCE_M,
    yaw: Math.atan2(-fx, -fz),
  };
}

/** Desk pose at a confirmed hit, facing the viewer. */
export function surfacePose(hit: Vec3Like, head: Vec3Like): RootPose {
  return {
    x: hit.x,
    y: hit.y + SURFACE_LIFT_M,
    z: hit.z,
    yaw: Math.atan2(head.x - hit.x, head.z - hit.z),
  };
}

/**
 * Local Y of the navigation mount (inside the scaled root) that puts the
 * panel centre just below eye level, clamped to a comfortable range.
 */
export function navMountY(headY: number, rootY: number, scale: number): number {
  const local = (headY - NAV_BELOW_EYE_M - rootY) / scale;
  return Math.min(NAV_MAX_LOCAL_Y, Math.max(NAV_MIN_LOCAL_Y, local));
}

/** True when a released object's centre is close enough to snap to a target. */
export function withinSnap(object: Vec3Like, target: Vec3Like, radius: number, height: number): boolean {
  return (
    Math.hypot(object.x - target.x, object.z - target.z) <= radius &&
    Math.abs(object.y - target.y) <= height
  );
}
