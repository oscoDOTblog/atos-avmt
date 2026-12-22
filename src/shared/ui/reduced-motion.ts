import type { ReducedMotion } from '../storage/settings.js';

/** Whether to hold still: the explicit setting wins; "system" follows the OS. */
export function prefersReducedMotion(setting: ReducedMotion): boolean {
  if (setting !== 'system') return setting === 'reduce';
  return matchMedia('(prefers-reduced-motion: reduce)').matches;
}
