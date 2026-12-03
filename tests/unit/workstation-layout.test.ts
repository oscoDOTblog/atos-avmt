import { describe, expect, it } from 'vitest';
import {
  FLOAT_BELOW_EYE_M,
  FLOAT_DISTANCE_M,
  floatingPose,
  NAV_MAX_LOCAL_Y,
  NAV_MIN_LOCAL_Y,
  navMountY,
  surfacePose,
  withinSnap,
} from '../../src/clients/ar/workstation/layout';

/** Direction of the workstation's local -Z axis for a yaw. */
const minusZ = (yaw: number) => ({ x: -Math.sin(yaw), z: -Math.cos(yaw) });

describe('workstation layout', () => {
  it('floats in front of and below the eyes, facing away from the viewer', () => {
    const pose = floatingPose({ x: 1, y: 1.6, z: 2 }, { x: 0, y: -0.4, z: -0.9 });
    expect(pose.x).toBeCloseTo(1);
    expect(pose.y).toBeCloseTo(1.6 - FLOAT_BELOW_EYE_M);
    expect(pose.z).toBeCloseTo(2 - FLOAT_DISTANCE_M);
    const dir = minusZ(pose.yaw);
    expect(dir.x).toBeCloseTo(0);
    expect(dir.z).toBeCloseTo(-1);
  });

  it('follows head yaw and ignores pitch', () => {
    const pose = floatingPose({ x: 0, y: 1.2, z: 0 }, { x: 3, y: 5, z: 0 });
    expect(pose.x).toBeCloseTo(FLOAT_DISTANCE_M);
    expect(pose.z).toBeCloseTo(0);
    expect(minusZ(pose.yaw).x).toBeCloseTo(1);
  });

  it('uses a safe default when looking straight down', () => {
    const pose = floatingPose({ x: 0, y: 1.6, z: 0 }, { x: 0, y: -1, z: 0 });
    expect(pose.z).toBeCloseTo(-FLOAT_DISTANCE_M);
  });

  it('places on a desk hit, lifted and facing the viewer', () => {
    const pose = surfacePose({ x: 0, y: 0.75, z: -0.6 }, { x: 0, y: 1.2, z: 0 });
    expect(pose.y).toBeGreaterThan(0.75);
    // Content (-Z) points away from the viewer.
    expect(minusZ(pose.yaw).z).toBeCloseTo(-1);
  });

  it('keeps the navigation panel near eye level within limits', () => {
    expect(navMountY(1.6, 1.25, 1)).toBeCloseTo(0.3);
    expect(navMountY(1.6, 1.25, 1.25)).toBeCloseTo(0.24);
    expect(navMountY(1.2, 1.5, 1)).toBe(NAV_MIN_LOCAL_Y);
    expect(navMountY(2.5, 0.7, 1)).toBe(NAV_MAX_LOCAL_Y);
  });

  it('snaps only within the target radius and height', () => {
    const target = { x: 0, y: 1, z: -0.5 };
    expect(withinSnap({ x: 0.05, y: 1.05, z: -0.5 }, target, 0.09, 0.12)).toBe(true);
    expect(withinSnap({ x: 0.12, y: 1, z: -0.5 }, target, 0.09, 0.12)).toBe(false);
    expect(withinSnap({ x: 0, y: 1.2, z: -0.5 }, target, 0.09, 0.12)).toBe(false);
  });
});
