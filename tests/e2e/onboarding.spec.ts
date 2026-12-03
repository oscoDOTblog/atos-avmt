// First launch and the 2D controls tutorial (V1_IMPLEMENTATION §2.1).
import { expect, test, type Page } from "@playwright/test";
import { navigate, onboardingSaved, skipWelcome } from "./helpers";

async function drawStroke(page: Page): Promise<void> {
  const canvas = page.getByTestId("drawing-canvas");
  await canvas.scrollIntoViewIfNeeded();
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.5, {
    steps: 8,
  });
  await page.mouse.up();
}

test("first launch: welcome, preferences, then the tutorial; completion persists", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByTestId("welcome-screen")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("欢迎");
  // Pinyin is a hint inside activities, not a preference (ADR 0007).
  await expect(page.getByTestId("welcome-pinyin-note")).toBeVisible();
  await page.getByTestId("welcome-start").click();

  await expect(page).toHaveURL(/\/tutorial$/);
  await expect(page.getByTestId("tutorial-step")).toHaveAttribute(
    "data-step",
    "select",
  );
  await page.getByTestId("tutorial-target").click();

  // Move step via tap-then-tap (no dragging required).
  await expect(page.getByTestId("tutorial-step")).toHaveAttribute(
    "data-step",
    "move",
  );
  await page.getByTestId("tutorial-zone").click(); // nothing selected yet: no effect
  await expect(page.getByTestId("tutorial-step")).toHaveAttribute(
    "data-step",
    "move",
  );
  await page.getByTestId("tutorial-tile").click();
  await expect(page.getByTestId("tutorial-tile")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByTestId("tutorial-zone").click();

  await expect(page.getByTestId("tutorial-step")).toHaveAttribute(
    "data-step",
    "draw",
  );
  await drawStroke(page);
  await expect(page.getByTestId("tutorial-done")).toBeVisible();

  await onboardingSaved(page, { status: "completed" });
  await page.goto("/");
  await expect(page.getByTestId("home-screen")).toBeVisible();
  await expect(page.getByTestId("web-tutorial-status")).toContainText(
    "Completed",
  );
  await navigate(page, "settings");
  await expect(page.getByTestId("pinyin-note")).toBeVisible();
});

test("tutorial move step accepts a drag into the box; an invalid drop returns", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByTestId("welcome-start").click();
  await page.getByTestId("tutorial-target").click();
  const tile = page.getByTestId("tutorial-tile");
  const zone = page.getByTestId("tutorial-zone");
  const from = (await tile.boundingBox())!;
  const to = (await zone.boundingBox())!;
  const start = { x: from.x + from.width / 2, y: from.y + from.height / 2 };

  // Invalid drop: released outside the box goes back to its place.
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 20, start.y + 120, { steps: 6 });
  await page.mouse.up();
  await expect(page.getByTestId("tutorial-step")).toHaveAttribute(
    "data-step",
    "move",
  );
  await expect(tile).toHaveAttribute("style", /translate\(0px, 0px\)/);

  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, {
    steps: 10,
  });
  await page.mouse.up();
  await expect(page.getByTestId("tutorial-step")).toHaveAttribute(
    "data-step",
    "draw",
  );
});

test("tutorial is keyboard operable", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("welcome-start").click();
  await page.getByTestId("tutorial-target").focus();
  await page.keyboard.press("Enter");
  await page.getByTestId("tutorial-tile").focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(page.getByTestId("tutorial-zone")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("tutorial-step")).toHaveAttribute(
    "data-step",
    "draw",
  );
});

test("an interrupted tutorial resumes at its step; skipping is not completion", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByTestId("welcome-start").click();
  await page.getByTestId("tutorial-target").click();
  await expect(page.getByTestId("tutorial-step")).toHaveAttribute(
    "data-step",
    "move",
  );
  // Each step is saved asynchronously; reloading first can abort the write.
  await onboardingSaved(page, { status: "in-progress", step: 1 });

  await page.reload();
  await expect(page.getByTestId("tutorial-step")).toHaveAttribute(
    "data-step",
    "move",
  );

  await page.getByTestId("tutorial-skip").click();
  await expect(page.getByTestId("tutorial-skipped")).toBeVisible();
  await onboardingSaved(page, { status: "skipped" });
  await page.goto("/");
  await expect(page.getByTestId("home-screen")).toBeVisible();
  await expect(page.getByTestId("web-tutorial-status")).toContainText(
    "Skipped",
  );
});

test("welcome can be skipped and the tutorial started later", async ({
  page,
}) => {
  await skipWelcome(page);
  await expect(page.getByTestId("web-tutorial-status")).toContainText(
    "Skipped",
  );
  await page.getByTestId("home-tutorial").click();
  await page.getByTestId("tutorial-begin").click();
  await expect(page.getByTestId("tutorial-step")).toHaveAttribute(
    "data-step",
    "select",
  );
});
