import { expect, test, type Page } from "@playwright/test";
import { openCustomize, openGameTools } from "./helpers.js";

const base = process.env.LI4CHESS_PREVIEW_BASE === "/" ? "/" : "/li4chess/";
const square = (page: Page, name: string) => page.locator(`.board-square[aria-label^="${name} "]`);
const moves = (page: Page) => page.getByTestId("move-history").locator("li");
const turn = (page: Page) => page.getByTestId("turn-status");
const cancel = (page: Page) => page.getByRole("button", { name: /Cancel premove/ });

// Step the delay before each CPU turn, leaving the real Workers and move validation intact.
async function startSolo(page: Page) {
  await page.clock.install({ time: new Date("2026-12-19T12:00:00Z") });
  await page.clock.pauseAt(new Date("2026-12-19T12:01:00Z"));
  await page.goto(base);
  await page.getByRole("button", { name: "Play against computers" }).click();
  await square(page, "h2").click();
  await square(page, "h4").click();
  await expect(turn(page)).toContainText("Blue to move");
}

async function reply(page: Page, nextTurn: number) {
  await page.clock.fastForward(500);
  await expect(turn(page)).toContainText(`Turn ${nextTurn} —`, { timeout: 10000 });
}

test("Red queues a pawn advance across computer turns and it plays exactly once", async ({ page }, info) => {
  await startSolo(page);
  await square(page, "b7").click();
  await expect(page.locator("[aria-pressed=true]")).toHaveCount(0);
  await square(page, "h4").click();
  await expect(square(page, "h5")).toHaveAccessibleName("h5 empty, premove destination");
  await reply(page, 3);
  await square(page, "h5").click();
  await expect(cancel(page)).toHaveAccessibleName("Cancel premove h4 to h5");
  await expect(square(page, "h4")).toHaveAccessibleName("h4 Red Pawn, premove start");
  await expect(square(page, "h5")).toHaveAccessibleName("h5 empty, queued premove destination");
  await expect(moves(page)).toHaveCount(2);
  await page.screenshot({ path: info.outputPath("premove.png") });
  await reply(page, 4);
  await expect(cancel(page)).toBeVisible();
  await reply(page, 6);
  await expect(cancel(page)).toHaveCount(0);
  await expect(square(page, "h5")).toHaveAccessibleName("h5 Red Pawn, last move");
  await expect(moves(page)).toHaveCount(5);
  await expect(moves(page).last()).toContainText("Ph4-h5");
  for (const turnNumber of [7, 8, 9]) await reply(page, turnNumber);
  await expect(turn(page)).toContainText("Your turn");
  await expect(moves(page)).toHaveCount(8);
});

test("a conditional pawn capture expires when the square stays empty", async ({ page }) => {
  await startSolo(page);
  await square(page, "h4").dragTo(square(page, "g5"));
  await expect(cancel(page)).toHaveAccessibleName("Cancel premove h4 to g5");
  for (const turnNumber of [3, 4, 5]) await reply(page, turnNumber);
  await expect(page.locator(".board-help")).toContainText("Premove cancelled");
  await expect(page.locator("[data-premove]")).toHaveCount(0);
  await expect(moves(page)).toHaveCount(4);
  await square(page, "h4").click();
  await square(page, "h5").click();
  await expect(moves(page)).toHaveCount(5);
});

test("keyboard, drag, replacement, cancellation and reset never record a pending move", async ({ page }) => {
  await startSolo(page);
  const h4 = square(page, "h4"), h5 = square(page, "h5");
  await h4.press("Enter");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Space");
  await expect(cancel(page)).toHaveAccessibleName("Cancel premove h4 to h5");
  await square(page, "g2").dragTo(square(page, "g4"));
  await expect(cancel(page)).toHaveAccessibleName("Cancel premove g2 to g4");
  await page.keyboard.press("Escape");
  await expect(cancel(page)).toHaveCount(0);
  await h4.dragTo(h5);
  await expect(cancel(page)).toBeVisible();
  await h5.click({ button: "right" });
  await expect(cancel(page)).toHaveCount(0);
  await h4.dragTo(h5);
  await expect(cancel(page)).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("li4chess.local-game.v1")!));
  expect(saved.requests).toEqual([{ type: "move", actor: 0, move: { from: 21, to: 49 } }]);
  await openGameTools(page);
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "Reset game" }).click();
  await expect(cancel(page)).toHaveCount(0);
  await expect(moves(page)).toHaveCount(0);
  await expect(turn(page)).toContainText("Your turn");
});

test("shared-device play still accepts only the current human's pieces", async ({ page }) => {
  await page.goto(base);
  await openCustomize(page);
  await page.getByLabel("Blue CPU", { exact: true }).uncheck();
  await page.getByRole("button", { name: "Start game", exact: true }).click();
  await square(page, "b7").dragTo(square(page, "d7"));
  await expect(page.locator("[data-premove], [aria-pressed=true]")).toHaveCount(0);
  await expect(moves(page)).toHaveCount(0);
});

test.describe("phone", () => {
  test.use({ viewport: { width: 360, height: 720 }, hasTouch: true, isMobile: true });

  test("tap to queue and cancel in Zen, and finish a selection when your turn begins", async ({ page }, info) => {
    await startSolo(page);
    await page.getByRole("button", { name: "Zen mode" }).tap();
    const board = page.locator(".chess-board");
    const box = await board.boundingBox();
    await square(page, "h4").tap();
    await square(page, "h5").tap();
    await expect(cancel(page)).toBeInViewport({ ratio: 1 });
    expect(await board.boundingBox()).toEqual(box);
    await page.screenshot({ path: info.outputPath("phone.png") });
    await cancel(page).tap();
    await expect(cancel(page)).toHaveCount(0);
    await square(page, "h4").tap();
    for (const turnNumber of [3, 4, 5]) await reply(page, turnNumber);
    await expect(square(page, "h5")).toHaveAccessibleName("h5 empty, legal destination");
    await square(page, "h5").tap();
    await expect(turn(page)).toContainText("Turn 6 — Blue to move");
  });
});
