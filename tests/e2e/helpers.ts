// Shared helpers for the production-build E2E probes. Simulated input only:
// these do not establish real stylus, tablet or headset behavior.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page } from "@playwright/test";
import { LESSONS } from "../../src/content/data/lessons";
import { conceptSkillKey } from "../../src/core/learning";

interface ManifestChunk {
  file: string;
  imports?: string[];
  dynamicImports?: string[];
}

const manifest = JSON.parse(
  readFileSync(join(process.cwd(), "dist/.vite/manifest.json"), "utf8"),
) as Record<string, ManifestChunk>;

function closure(key: string, seen = new Set<string>()): Set<string> {
  if (seen.has(key)) return seen;
  seen.add(key);
  for (const dep of manifest[key]?.imports ?? []) closure(dep, seen);
  return seen;
}

/** Files reachable only through the entry's dynamic imports (the AR client). */
export function arOnlyFiles(): string[] {
  const entry = closure("index.html");
  const lazy = new Set<string>();
  const visit = (key: string) => {
    if (lazy.has(key) || entry.has(key)) return;
    lazy.add(key);
    for (const dep of manifest[key]?.imports ?? []) visit(dep);
    for (const dep of manifest[key]?.dynamicImports ?? []) visit(dep);
  };
  for (const key of manifest["index.html"].dynamicImports ?? []) visit(key);
  return [...lazy].filter((k) => manifest[k]).map((k) => manifest[k].file);
}

/** Reads one record straight from the app's IndexedDB (`avmt-local`). */
export function storedRecord<T>(
  page: Page,
  store: string,
  key: string,
): Promise<T | undefined> {
  return page.evaluate(
    ([storeName, recordKey]) =>
      new Promise<T | undefined>((resolve, reject) => {
        const open = indexedDB.open("avmt-local");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          if (!db.objectStoreNames.contains(storeName)) {
            db.close();
            resolve(undefined);
            return;
          }
          const get = db
            .transaction(storeName)
            .objectStore(storeName)
            .get(recordKey);
          get.onsuccess = () => {
            db.close();
            resolve(get.result as T | undefined);
          };
          get.onerror = () => reject(get.error);
        };
      }),
    [store, key] as const,
  );
}

/**
 * Waits until the 2D onboarding record is written. Onboarding changes are
 * saved asynchronously; reloading or navigating first can abort the write.
 */
export async function onboardingSaved(
  page: Page,
  expected: { status?: string; step?: number },
): Promise<void> {
  await expect
    .poll(async () => {
      const record = await storedRecord<{ status: string; step: number }>(
        page,
        "onboarding",
        "2d",
      );
      return (
        record && {
          ...(expected.status ? { status: record.status } : {}),
          ...(expected.step !== undefined ? { step: record.step } : {}),
        }
      );
    })
    .toEqual(expected);
}

/** First launch: dismiss the welcome flow and land on Home. */
export async function skipWelcome(page: Page): Promise<void> {
  await page.goto("/");
  await page.getByTestId("welcome-skip").click();
  await expect(page.getByTestId("home-screen")).toBeVisible();
  await onboardingSaved(page, { status: "skipped" });
}

/** Opens the collapsible menu on narrow layouts (no-op when always shown). */
export async function navigate(page: Page, id: string): Promise<void> {
  const toggle = page.getByTestId("menu-toggle");
  if (await toggle.isVisible()) await toggle.click();
  await page.getByTestId(`nav-${id}`).click();
}

/** Every stored settings write is debounced by 250 ms. */
export const SAVE_DEBOUNCE_MS = 400;

export interface StoredLesson {
  lessonId: string;
  completedStepIds: string[];
  completedAt: string | null;
  updatedAt: string | null;
  introduced?: string[];
}

/** Writes lesson checkpoints straight to IndexedDB and reloads the page. */
export async function storeLessons(page: Page, records: StoredLesson[]): Promise<void> {
  await page.evaluate(
    (all) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open("avmt-local");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction("lessonProgress", "readwrite");
          for (const record of all) tx.objectStore("lessonProgress").put(record, record.lessonId);
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    records,
  );
  await page.reload();
}

/**
 * A learner who has met every word and character but completed no
 * step, so any step can be opened by itself without an introduction (ADR 0020).
 */
export async function meetWeek1(page: Page, exceptSteps: readonly string[] = []): Promise<void> {
  await storeLessons(
    page,
    LESSONS.map((lesson) => ({
      lessonId: lesson.id,
      completedStepIds: [],
      completedAt: null,
      updatedAt: null,
      introduced: lesson.steps.filter((step) => !exceptSteps.includes(step.id)).flatMap((step) => step.introduces.map((ref) => conceptSkillKey(ref))),
    })),
  );
  await expect(page.getByTestId("home-screen")).toBeVisible();
}

/** Moves on from the word on show, skipping its trace if it has one (ADR 0022). */
export async function nextWord(page: Page): Promise<void> {
  await expect(page.getByTestId("discovery-activity")).toHaveAttribute("data-inspected", "true");
  const traces = /写一写/.test((await page.getByTestId("discovery-next").getAttribute("aria-label")) ?? "");
  await page.getByTestId("discovery-next").click();
  if (!traces) return;
  await expect(page.getByTestId("writing-activity")).toHaveAttribute("data-phase", "observe");
  await page.getByTestId("activity-skip").click();
}
