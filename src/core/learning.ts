// Shared learning vocabulary (docs/ARCHITECTURE.md §1.2, docs/CONTENT_GUIDE.md
// §2–3). Pure types and constants; no DOM, no framework.

export const MODES = ['2d', 'ar'] as const;
export type Mode = (typeof MODES)[number];

export const SKILLS = ['listening', 'reading', 'writing', 'tone', 'context', 'visual-recall'] as const;
export type Skill = (typeof SKILLS)[number];

export const PURPOSES = ['learn', 'review', 'practice', 'assessment'] as const;
export type Purpose = (typeof PURPOSES)[number];

export type InputKind = 'mouse' | 'touch' | 'pen' | 'keyboard' | 'controller' | 'hand';

/** One skill of one concept: the unit that is introduced, practised and scheduled. */
export interface ConceptSkillRef {
  conceptId: string;
  skill: Skill;
}

export const conceptSkillKey = (ref: ConceptSkillRef): string => `${ref.conceptId}#${ref.skill}`;
