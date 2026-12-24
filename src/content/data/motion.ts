// Only demonstrations use these clips. Static models/cards remain the answer options.
import manifest from './motion-manifest.json';

export const MOTIONS: Readonly<Record<string, { key: string; azimuth: number }>> = manifest;

export function motionPath(key: string): string {
  return `assets/motion/${key}.glb`;
}
