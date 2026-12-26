// Saved answers (ADR 0032). Every run that asked something leaves one record
// with all its answers; what to review is worked out from these records and
// never stored. Pure.
import type { ActivityResult, HintKind } from '../activities/contract.js';
import { conceptSkillKey, type ConceptSkillRef, type InputKind, type Mode, type Purpose, type Skill } from '../learning.js';

export interface SavedAnswer {
  /** Unique within its run. */
  questionId: string;
  conceptId: string;
  skill: Skill;
  correct: boolean;
  assisted: boolean;
  hints: HintKind[];
  responseMs: number;
  inputKind: InputKind;
}

export interface SavedRun {
  /** Unique: profile, step, local date and attempt. Saving a run again changes nothing. */
  runId: string;
  stepId: string;
  activityId: string;
  activityVersion: number;
  mode: Mode;
  purpose: Purpose;
  /** An abandoned run keeps the answers given before leaving. */
  status: 'completed' | 'abandoned';
  /** The learner's calendar date when the run started, YYYY-MM-DD. */
  localDate: string;
  finishedAt: string;
  activeMs: number;
  score?: { correct: number; answered: number };
  answers: SavedAnswer[];
}

/** The record of a finished run, or null if nothing was answered. */
export function savedRun(result: ActivityResult, at: { stepId: string; localDate: string; finishedAt: string }): SavedRun | null {
  if (result.evidence.length === 0 && !result.score?.answered) return null;
  const { runId, activityId, activityVersion, mode, purpose, status, activeMs, score } = result;
  return {
    runId, stepId: at.stepId, activityId, activityVersion, mode, purpose, status,
    localDate: at.localDate, finishedAt: at.finishedAt, activeMs,
    ...(score ? { score: { ...score } } : {}),
    answers: result.evidence.map(({ questionId, conceptId, skill, correct, assisted, hints, responseMs, inputKind }) =>
      ({ questionId, conceptId, skill, correct, assisted, hints: [...hints], responseMs, inputKind })),
  };
}

const inOrder = (runs: readonly SavedRun[]): SavedRun[] => [...runs].sort((a, b) => Date.parse(a.finishedAt) - Date.parse(b.finishedAt));

/** Right answers in a row, without help, after which a missed skill is no longer up for review. */
export const RECOVERED_AFTER = 2;

/**
 * The skills to review: answered wrong without help, and not yet right twice in
 * a row without help since. Latest mistake first. Answers with help change
 * nothing (CONTENT_GUIDE §3.1). Remembering places in a memory grid is not
 * knowledge of the word, so `visual-recall` never counts.
 */
export function skillsToReview(runs: readonly SavedRun[]): ConceptSkillRef[] {
  const missed = new Map<string, { ref: ConceptSkillRef; right: number }>();
  for (const { answers } of inOrder(runs)) {
    for (const { conceptId, skill, correct, assisted } of answers) {
      if (assisted || skill === 'visual-recall') continue;
      const ref = { conceptId, skill };
      const key = conceptSkillKey(ref);
      if (!correct) {
        // Deleted first, so the map stays in the order of the latest mistakes.
        missed.delete(key);
        missed.set(key, { ref, right: 0 });
        continue;
      }
      const entry = missed.get(key);
      if (entry && ++entry.right >= RECOVERED_AFTER) missed.delete(key);
    }
  }
  return [...missed.values()].map((entry) => entry.ref).reverse();
}

/** Totals for the progress screen: facts only, no estimate of what is known. */
export function answerTotals(runs: readonly SavedRun[]): { days: number; answered: number; correct: number } {
  const answers = runs.flatMap((run) => run.answers);
  return {
    days: new Set(runs.map((run) => run.localDate)).size,
    answered: answers.length,
    correct: answers.filter((a) => a.correct && !a.assisted).length,
  };
}
