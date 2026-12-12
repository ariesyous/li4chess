import { expect, test, type Locator, type Page } from "@playwright/test";
import { localSquare } from "@li4chess/engine";
import { openCustomize } from "./helpers.js";

async function startHotseat(page: Page) {
  await page.goto("/li4chess/");
  await openCustomize(page);
  for (const color of ["Blue", "Yellow", "Green"]) await page.getByLabel(`${color} CPU`, { exact: true }).uncheck();
  await page.getByRole("button", { name: "Start game", exact: true }).click();
  await expect(page.locator(".chess-board")).toBeVisible();
}

const square = (page: Page, label: string) => page.locator(`.board-square[aria-label^="${label} "]`);
async function center(locator: Locator) {
  const box = (await locator.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test("a Red piece follows the pointer, drops once, and clicks still work on the next turn", async ({ page }, info) => {
  await startHotseat(page);
  const pawn = square(page, "g2"), target = square(page, "g4");
  const from = await center(pawn), to = await center(target);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await expect(target).toHaveAccessibleName("g4 empty, legal destination");
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await expect(target).toHaveAttribute("data-drop-target", "");
  const piece = await center(pawn.locator("svg"));
  expect(Math.hypot(piece.x - to.x, piece.y - to.y)).toBeLessThan(2);
  await expect(page.getByTestId("move-history").locator("li")).toHaveCount(0);
  await page.screenshot({ path: info.outputPath("drag.png") });
  await page.mouse.up();
  await expect(target).toHaveAccessibleName("g4 Red Pawn, last move");
  await expect(page.locator('.board-square[aria-pressed="true"], [data-dragging], [data-drop-target]')).toHaveCount(0);
  await expect(page.getByTestId("move-history").locator("li")).toHaveCount(1);
  await square(page, "b7").click();
  await square(page, "d7").click();
  await expect(page.getByTestId("turn-status")).toContainText("Yellow to move");
});

test("quick start accepts a Red drag and leaves the next three turns to the computers", async ({ page }) => {
  await page.goto("/li4chess/");
  await page.getByRole("button", { name: "Play against computers", exact: true }).click();
  await expect(page.locator(".board-help")).toContainText("drag");
  await square(page, "g2").dragTo(square(page, "g4"));
  await expect(page.getByTestId("turn-status")).toContainText("Turn 5 — Your turn · Red to move", { timeout: 20_000 });
  await expect(page.getByTestId("move-history").locator("li")).toHaveCount(4);
});

test("a slight wobble selects, a second click clears, and a selected piece can be dragged", async ({ page }) => {
  await startHotseat(page);
  const pawn = square(page, "g2");
  const { x, y } = await center(pawn);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 2, y + 1);
  await page.mouse.up();
  await expect(pawn).toHaveAttribute("aria-pressed", "true");
  await pawn.click();
  await expect(pawn).toHaveAttribute("aria-pressed", "false");
  await pawn.click();
  await pawn.dragTo(square(page, "g3"));
  await expect(square(page, "g3")).toHaveAccessibleName("g3 Red Pawn, last move");
});

test("illegal drops, missing corners, leaving the board and Escape cancel without making a move", async ({ page }) => {
  await startHotseat(page);
  const pawn = square(page, "g2");
  const from = await center(pawn), board = (await page.locator(".chess-board").boundingBox())!;
  const legal = await center(square(page, "g4"));
  for (const [to, cancel] of [
    [await center(square(page, "g5"))], [await center(square(page, "h2"))],
    [{ x: board.x + 5, y: board.y + 5 }], [{ x: board.x - 10, y: from.y }],
    [legal, () => page.keyboard.press("Escape")],
    [legal, () => page.evaluate(() => { window.dispatchEvent(new Event("blur")); })],
  ] as const) {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y);
    await cancel?.();
    await page.mouse.up();
    await expect(page.locator('.board-square[aria-pressed="true"], [data-dragging], [data-drop-target]')).toHaveCount(0);
    await expect(pawn).toHaveAccessibleName("g2 Red Pawn");
  }
  await square(page, "b7").dragTo(square(page, "d7"));
  await expect(page.getByTestId("move-history").locator("li")).toHaveCount(0);
  await pawn.dragTo(square(page, "g4"));
  await expect(page.getByTestId("turn-status")).toContainText("Blue to move");
});

test("dragging uses each player's rotated perspective", async ({ page }) => {
  await startHotseat(page);
  await page.getByLabel("Rotate board to current player").check();
  for (const color of [0, 1, 2, 3] as const) {
    await expect(page.locator(".chess-board")).toHaveAttribute("data-bottom-color", String(color));
    const at = (rank: number) => page.locator(`[data-square="${localSquare(color, 3, rank)}"]`);
    await at(1).dragTo(at(3));
    await expect(page.getByTestId("move-history").locator("li")).toHaveCount(color + 1);
    await expect(page.locator('.board-square[aria-pressed="true"]')).toHaveCount(0);
  }
});

test("dropping on a capturable piece uses the normal capture and score path", async ({ page }) => {
  await startHotseat(page);
  for (const [from, to] of [["d2", "d4"], ["b5", "c5"], ["j13", "j11"], ["m7", "k7"], ["d4", "c5"]]) {
    await square(page, from).dragTo(square(page, to));
  }
  await expect(square(page, "c5")).toHaveAccessibleName("c5 Red Pawn, last move");
  await expect(page.getByTestId("captures-0")).toHaveAccessibleName("Pieces captured by Red: 1");
  await expect(page.getByTestId("action-announcement")).toContainText("Red gained 1");
});

test.describe("phone", () => {
  test.use({ viewport: { width: 360, height: 700 }, hasTouch: true, isMobile: true });

  test("touch drag can cancel and retry without scrolling, then tap-to-move still works", async ({ page }, info) => {
    await startHotseat(page);
    const touch = await page.context().newCDPSession(page);
    const from = await center(square(page, "g2")), to = await center(square(page, "g4"));
    const scroll = await page.evaluate(() => scrollY);
    for (const type of ["touchCancel", "touchEnd"] as const) {
      await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });
      await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [to] });
      await expect(square(page, "g4")).toHaveAttribute("data-drop-target", "");
      if (type === "touchEnd") await page.screenshot({ path: info.outputPath("touch-drag.png") });
      await touch.send("Input.dispatchTouchEvent", { type, touchPoints: [] });
      await expect(page.locator('.board-square[aria-pressed="true"], [data-dragging], [data-drop-target]')).toHaveCount(0);
      expect(await page.evaluate(() => scrollY)).toBe(scroll);
    }
    await touch.detach();
    await expect(square(page, "g4")).toHaveAccessibleName("g4 Red Pawn, last move");
    await square(page, "b7").tap();
    await square(page, "d7").tap();
    await expect(page.getByTestId("turn-status")).toContainText("Yellow to move");
  });
});
