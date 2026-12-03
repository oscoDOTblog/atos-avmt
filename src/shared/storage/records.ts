// Shared validation helpers for stored records.

/** A stored record failed validation; it is left untouched, never reset. */
export class InvalidRecordError extends Error {
  constructor(readonly store: string) {
    super(`Stored ${store} record is invalid; it was left untouched`);
  }
}

export const isIsoDate = (value: unknown): value is string =>
  typeof value === 'string' && !Number.isNaN(Date.parse(value));

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
