// Results of activity runs in this page session, for the step list and the
// diagnostics panel. Not persisted: attempts and progress storage are M4.
import { reactive } from 'vue';
import type { ActivityResult } from '../../../core/activities/contract.js';

export interface StepRecord {
  started: number;
  completed: number;
  last?: ActivityResult;
}

export const sessionLog = reactive(new Map<string, StepRecord>());

export function recordStart(key: string): number {
  const record = sessionLog.get(key) ?? { started: 0, completed: 0 };
  sessionLog.set(key, { ...record, started: record.started + 1 });
  return record.started;
}

export function recordResult(key: string, result: ActivityResult): void {
  const record = sessionLog.get(key) ?? { started: 1, completed: 0 };
  sessionLog.set(key, { ...record, completed: record.completed + (result.status === 'completed' ? 1 : 0), last: result });
}
