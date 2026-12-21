import { Box3, Group, type Object3D, Vector3 } from '@iwsdk/core';
import objects from '../../../content/data/object-manifest.json';

/** Pose a registry clone like the matching offline card. Leave the frame as the input target. */
export function objectDisplay(clone: Object3D, key: string, edge: number): Group {
  const { azimuth, elevation } = objects[key as keyof typeof objects];
  const display = new Group();
  display.name = `referent-${key}`;
  display.rotation.set(elevation * Math.PI / 180, -azimuth * Math.PI / 180, 0, 'XYZ');
  clone.traverse((child) => { child.raycast = () => {}; });
  display.add(clone);
  const bounds = new Box3().setFromObject(display, true);
  const size = bounds.getSize(new Vector3());
  const scale = edge * 0.70 / Math.max(size.x, size.y, size.z);
  if (!(scale > 0 && Number.isFinite(scale))) throw new Error(`Invalid bounds for ${key}`);
  const centre = bounds.getCenter(new Vector3());
  display.scale.setScalar(scale);
  display.position.set(-centre.x * scale, -centre.y * scale, 0.004 - bounds.min.z * scale);
  return display;
}
