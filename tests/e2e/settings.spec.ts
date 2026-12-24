// A17 (persistence), A21 (audio), A24 (display settings), storage recovery.
import { expect, test } from "@playwright/test";
import {
  navigate,
  SAVE_DEBOUNCE_MS,
  skipWelcome,
  storedRecord,
  storeLessons,
} from "./helpers";

test("A17: profile and settings persist across reload (IndexedDB)", async ({
  page,
}) => {
  await skipWelcome(page);
  await navigate(page, "settings");
  await expect(page.getByTestId("storage-status")).toContainText(
    "Saved on this device",
  );
  const profileId = await page.getByTestId("profile-id").textContent();
  const created = await page.getByTestId("profile-created").textContent();

  await page.getByTestId("volume").fill("0.35");
  await page.getByTestId("voice-volume").fill("0.5");
  await page.getByTestId("timer-pressure").check();
  await page.getByTestId("pen-preference").selectOption("pen-only");
  await page.getByTestId("dominant-hand").selectOption("left");
  await page.getByTestId("workstation-scale").selectOption("1.125");
  await page.getByTestId("height-offset").fill("-0.05");
  await page.waitForTimeout(SAVE_DEBOUNCE_MS);

  await page.reload();
  await expect(page.getByTestId("storage-status")).toContainText(
    "Saved on this device",
  );
  await expect(page.getByTestId("profile-id")).toHaveText(profileId ?? "");
  await expect(page.getByTestId("profile-created")).toHaveText(created ?? "");
  await expect(page.getByTestId("volume")).toHaveValue("0.35");
  await expect(page.getByTestId("voice-volume")).toHaveValue("0.5");
  await expect(page.getByTestId("timer-pressure")).toBeChecked();
  await expect(page.getByTestId("pen-preference")).toHaveValue("pen-only");
  await expect(page.getByTestId("dominant-hand")).toHaveValue("left");
  await expect(page.getByTestId("workstation-scale")).toHaveValue("1.125");
  await expect(page.getByTestId("height-value")).toHaveText("-5.0 cm");
});

test("settings are flushed when leaving the route (no debounce wait)", async ({
  page,
}) => {
  await page.goto("/?debug=1");
  await page.getByTestId("welcome-skip").click();
  await navigate(page, "settings");
  await page.getByTestId("effects-volume").fill("0.2");
  await expect(page.getByTestId("debug-storage")).toContainText("dirty");
  await navigate(page, "home");
  // The 250 ms debounce would still be pending; leaving the route wrote it.
  await expect(page.getByTestId("debug-storage")).not.toContainText("dirty", {
    timeout: 200,
  });
  await expect
    .poll(
      async () =>
        (
          await storedRecord<{ effectsVolume?: number }>(
            page,
            "settings",
            "shared",
          )
        )?.effectsVolume,
    )
    .toBe(0.2);
  await page.reload();
  await navigate(page, "settings");
  await expect(page.getByTestId("effects-volume")).toHaveValue("0.2");
});

test("reset settings needs confirmation and keeps tutorial status", async ({
  page,
}) => {
  await skipWelcome(page);
  await navigate(page, "settings");
  await page.getByTestId("timer-pressure").check();
  await page.getByTestId("reset-settings").click();
  await page.getByRole("button", { name: /取消/ }).click();
  await expect(page.getByTestId("timer-pressure")).toBeChecked();

  await page.getByTestId("reset-settings").click();
  await page.getByTestId("reset-confirm").click();
  await expect(page.getByTestId("reset-done")).toBeVisible();
  await expect(page.getByTestId("timer-pressure")).not.toBeChecked();
  await page.reload();
  await expect(page.getByTestId("timer-pressure")).not.toBeChecked();
  await navigate(page, "home");
  await expect(page.getByTestId("web-tutorial-status")).toContainText(
    "Skipped",
  );
});

test("learning progress and everything can be reset, each after a confirmation", async ({ page }) => {
  await skipWelcome(page);
  const seed = () =>
    storeLessons(page, [{ lessonId: "lesson.foundations-01", completedStepIds: ["d1-greeting"], completedAt: null, updatedAt: "2026-12-22T10:00:00.000Z" }]);
  await seed();
  await navigate(page, "settings");
  await page.getByTestId("timer-pressure").check();

  // Progress only: cancelling keeps it; settings and tutorial status stay.
  await page.getByTestId("reset-progress").click();
  await page.getByRole("button", { name: /取消/ }).click();
  expect(await storedRecord(page, "lessonProgress", "lesson.foundations-01")).toBeDefined();
  await page.getByTestId("reset-progress").click();
  await page.getByTestId("reset-confirm").click();
  await expect(page.getByTestId("reset-done")).toBeVisible();
  await expect.poll(() => storedRecord(page, "lessonProgress", "lesson.foundations-01")).toBeUndefined();
  await expect(page.getByTestId("timer-pressure")).toBeChecked();
  await navigate(page, "progress");
  await expect(page.getByTestId("progress-empty")).toBeVisible();

  // Everything: back to the welcome screen, also after a reload.
  await seed();
  await navigate(page, "settings");
  await page.getByTestId("reset-all").click();
  await page.getByTestId("reset-confirm").click();
  await expect(page.getByTestId("welcome-screen")).toBeVisible();
  await page.reload();
  await expect(page.getByTestId("welcome-screen")).toBeVisible();
  await page.getByTestId("welcome-skip").click();
  await expect(page.getByTestId("home-resume")).toHaveText("开始第一天 / Start Day 1");
  await navigate(page, "settings");
  await expect(page.getByTestId("timer-pressure")).not.toBeChecked();
});

test("A24: text size and the animations toggle apply to the whole app", async ({
  page,
}) => {
  await skipWelcome(page);
  await navigate(page, "settings");
  const rootSize = () =>
    page.evaluate(() =>
      parseFloat(getComputedStyle(document.documentElement).fontSize),
    );
  const base = await rootSize();
  await page.getByTestId("text-scale-1.5").check();
  await expect.poll(rootSize).toBeCloseTo(base * 1.5, 1);
  const html = page.locator("html");
  await expect(page.getByTestId("animations")).toBeChecked();
  await page.getByTestId("animations").uncheck();
  await expect(html).toHaveAttribute("data-motion", "reduce");
  await page.waitForTimeout(SAVE_DEBOUNCE_MS);
  await page.reload();
  await expect(page.getByTestId("animations")).not.toBeChecked();
  await expect(html).toHaveAttribute("data-motion", "reduce");
  await page.getByTestId("animations").check();
  await expect(html).not.toHaveAttribute("data-motion", /.*/);
});

test("animations are off when the device asks for reduced motion, and can be turned on", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await skipWelcome(page);
  await navigate(page, "settings");
  await expect(page.getByTestId("animations")).not.toBeChecked();
  await page.getByTestId("animations").check();
  await expect(page.locator("html")).toHaveAttribute("data-motion", "no-preference");
  await expect(page.getByTestId("animations")).toBeChecked();
});

test("A21: local audio plays from a user gesture without errors", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const audioRequests: number[] = [];
  page.on("response", (response) => {
    if (response.url().endsWith("/audio/chime.mp3"))
      audioRequests.push(response.status());
  });
  await skipWelcome(page);
  await navigate(page, "settings");
  await expect(page.getByTestId("audio-state")).toHaveText(/Idle/);
  await page.getByTestId("audio-play").click();
  await expect(page.getByTestId("audio-state")).toHaveText(/Playing|Idle/);
  await expect(page.getByTestId("audio-state")).not.toHaveText(/failed/);
  // Leaving the route stops playback.
  await navigate(page, "home");
  await navigate(page, "settings");
  await expect(page.getByTestId("audio-state")).toHaveText(/Idle/);
  expect(audioRequests.every((status) => status === 200)).toBe(true);
  expect(audioRequests.length).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test("without IndexedDB the app warns that nothing is saved", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "indexedDB", { value: undefined });
  });
  await page.goto("/");
  await expect(page.getByTestId("storage-banner")).toContainText(
    "nothing is saved",
  );
  await page.getByTestId("welcome-skip").click();
  await navigate(page, "settings");
  await expect(page.getByTestId("storage-status")).toContainText(
    "Temporary session",
  );
});
