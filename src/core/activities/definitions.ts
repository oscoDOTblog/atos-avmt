// The V1 activity configurations (docs/CONTENT_GUIDE.md §2). Every activity
// runs in both modes with shared rules; only presentation differs. ADR 0010
// adds each new activity in the milestone that builds it (Number Order: M3).
import type { Skill } from '../learning.js';

export const ACTIVITY_IDS = [
  'object-discovery',
  'sound-hunt',
  'character-smash',
  'number-rush',
  'stroke-master',
  'memory-chamber',
  'tone-master',
  'color-conflict',
  'whats-missing',
  'mandarin-market',
  'number-order',
  'quick-reply',
] as const;
export type ActivityId = (typeof ACTIVITY_IDS)[number];

export interface ActivityDefinition {
  id: ActivityId;
  version: number;
  /** Skills this activity can produce evidence for. */
  skills: readonly Skill[];
  /** Discovery introduces concepts and has no score. */
  scored: boolean;
  /** The milestone that implements it (docs/V1_IMPLEMENTATION.md §3). */
  milestone: 'M2' | 'M3' | 'M5';
}

export const ACTIVITY_DEFINITIONS: Readonly<Record<ActivityId, ActivityDefinition>> = {
  'object-discovery': { id: 'object-discovery', version: 2, skills: ['listening', 'reading', 'visual-recall', 'writing'], scored: false, milestone: 'M2' },
  'sound-hunt': { id: 'sound-hunt', version: 2, skills: ['listening'], scored: true, milestone: 'M2' },
  'character-smash': { id: 'character-smash', version: 2, skills: ['reading'], scored: true, milestone: 'M2' },
  'number-rush': { id: 'number-rush', version: 2, skills: ['reading'], scored: true, milestone: 'M2' },
  'stroke-master': { id: 'stroke-master', version: 2, skills: ['writing'], scored: true, milestone: 'M3' },
  'memory-chamber': { id: 'memory-chamber', version: 1, skills: ['visual-recall'], scored: true, milestone: 'M3' },
  'tone-master': { id: 'tone-master', version: 1, skills: ['tone'], scored: true, milestone: 'M5' },
  'color-conflict': { id: 'color-conflict', version: 1, skills: ['reading'], scored: true, milestone: 'M5' },
  'whats-missing': { id: 'whats-missing', version: 1, skills: ['visual-recall'], scored: true, milestone: 'M5' },
  'mandarin-market': { id: 'mandarin-market', version: 1, skills: ['listening', 'context'], scored: true, milestone: 'M5' },
  'number-order': { id: 'number-order', version: 1, skills: ['visual-recall'], scored: true, milestone: 'M3' },
  'quick-reply': { id: 'quick-reply', version: 1, skills: ['listening'], scored: true, milestone: 'M5' },
};
