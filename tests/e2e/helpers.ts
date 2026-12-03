// Shared helpers for the production-build E2E probes. Simulated input only:
// these do not establish real stylus, tablet or headset behavior.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, type Page } from '@playwright/test';

interface ManifestChunk {
  file: string;
  imports?: string[];
  dynamicImports?: string[];
}

const manifest = JSON.parse(
  readFileSync(join(process.cwd(), 'dist/.vite/manifest.json'), 'utf8'),
) as Record<string, ManifestChunk>;

function closure(key: string, seen = new Set<string>()): Set<string> {
  if (seen.has(key)) return seen;
  seen.add(key);
  for (const dep of manifest[key]?.imports ?? []) closure(dep, seen);
  return seen;
}

/** Files reachable only through the entry's dynamic imports (the AR client). */
export function arOnlyFiles(): string[] {
  const entry = closure('index.html');
  const lazy = new Set<string>();
  const visit = (key: string) => {
    if (lazy.has(key) || entry.has(key)) return;
    lazy.add(key);
    for (const dep of manifest[key]?.imports ?? []) visit(dep);
    for (const dep of manifest[key]?.dynamicImports ?? []) visit(dep);
  };
  for (const key of manifest['index.html'].dynamicImports ?? []) visit(key);
  return [...lazy].filter((k) => manifest[k]).map((k) => manifest[k].file);
}

/** First launch: dismiss the welcome flow and land on Home. */
export async function skipWelcome(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByTestId('welcome-skip').click();
  await expect(page.getByTestId('home-screen')).toBeVisible();
}

/** Opens the collapsible menu on narrow layouts (no-op when always shown). */
export async function navigate(page: Page, id: string): Promise<void> {
  const toggle = page.getByTestId('menu-toggle');
  if (await toggle.isVisible()) await toggle.click();
  await page.getByTestId(`nav-${id}`).click();
}

/** Every stored settings write is debounced by 250 ms. */
export const SAVE_DEBOUNCE_MS = 400;
