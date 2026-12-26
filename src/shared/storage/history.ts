// Saved runs with their answers (ADR 0032): one record per run in `sessions`.
import type { SavedAnswer, SavedRun } from '../../core/curriculum/history.js';
import { MODES, PURPOSES, SKILLS } from '../../core/learning.js';
import type { LocalStore, StoreWrite } from './local-store.js';
import { InvalidRecordError, isIsoDate, isRecord } from './records.js';

const INPUTS: readonly SavedAnswer['inputKind'][] = ['mouse', 'touch', 'pen', 'keyboard', 'controller', 'hand'];
const HINTS: readonly SavedAnswer['hints'][number][] = ['visual', 'pinyin', 'stroke', 'outline', 'peek'];
const isText = (value: unknown): value is string => typeof value === 'string' && value.length > 0;
const isAmount = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;
const oneOf = (options: readonly string[], value: unknown): boolean => options.includes(value as string);

function isSavedAnswer(value: unknown): value is SavedAnswer {
  return (
    isRecord(value) &&
    isText(value.questionId) &&
    isText(value.conceptId) &&
    oneOf(SKILLS, value.skill) &&
    typeof value.correct === 'boolean' &&
    typeof value.assisted === 'boolean' &&
    Array.isArray(value.hints) &&
    value.hints.every((hint) => oneOf(HINTS, hint)) &&
    isAmount(value.responseMs) &&
    oneOf(INPUTS, value.inputKind)
  );
}

export function isSavedRun(value: unknown): value is SavedRun {
  return (
    isRecord(value) &&
    isText(value.runId) &&
    isText(value.stepId) &&
    isText(value.activityId) &&
    isAmount(value.activityVersion) &&
    oneOf(MODES, value.mode) &&
    oneOf(PURPOSES, value.purpose) &&
    (value.status === 'completed' || value.status === 'abandoned') &&
    typeof value.localDate === 'string' &&
    /^\d{4}-\d\d-\d\d$/.test(value.localDate) &&
    isIsoDate(value.finishedAt) &&
    isAmount(value.activeMs) &&
    (value.score === undefined || (isRecord(value.score) && isAmount(value.score.correct) && isAmount(value.score.answered))) &&
    Array.isArray(value.answers) &&
    value.answers.every(isSavedAnswer)
  );
}

export async function loadHistory(store: LocalStore): Promise<SavedRun[]> {
  const runs = await store.getAll('sessions');
  if (!runs.every(isSavedRun)) throw new InvalidRecordError('sessions');
  return runs;
}

export const historyWrites = (runs: readonly SavedRun[]): StoreWrite[] => runs.map((run) => ({ store: 'sessions', key: run.runId, value: run }));
