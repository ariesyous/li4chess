import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { createInitialState } from "@li4chess/engine";
import { recordReplay } from "@li4chess/protocol";
import { makeARedPawnMove, openCustomize, openGameTools, setAllDifficulties } from "./helpers.js";

const base = process.env.LI4CHESS_PREVIEW_BASE === "/" ? "/" : "/li4chess/";
const started = ["event", "li4chess_game_started"];
const firstMove = ["event", "li4chess_first_legal_move"];

// Each event goes to Clarity and, through Zaraz, to Google Analytics 4.
async function analyticsCalls(page: Page) {
  const calls = await page.evaluate(() => {
    const recorded = window as Window & { clarityCalls?: string[][]; zarazCalls?: string[] };
    return { clarity: recorded.clarityCalls, zaraz: recorded.zarazCalls };
  });
  expect(calls.zaraz).toEqual(calls.clarity?.map(([, event]) => event));
  return calls.clarity;
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const clarityCalls: string[][] = [];
    const zarazCalls: string[] = [];
    Object.assign(window, {
      clarityCalls, zarazCalls,
      clarity: (...args: string[]) => clarityCalls.push(args),
      zaraz: { track: async (event: string) => { zarazCalls.push(event); } },
    });
  });
});

test.describe("phone", () => {
  test.use({ viewport: { width: 360, height: 700 }, hasTouch: true, isMobile: true });

  test("shared-device setup leads to a visible move hint and one first-move event", async ({ page }) => {
    await page.goto(`${base}about/`);
    await page.getByRole("link", { name: "Play four-player chess", exact: true }).tap();
    await openCustomize(page);
    for (const color of ["Red", "Blue", "Yellow", "Green"]) {
      const cpu = page.getByRole("checkbox", { name: `${color} CPU`, exact: true });
      await cpu.uncheck();
      await expect(cpu).toHaveAccessibleDescription("Share this device");
    }
    await expect(page.getByText("Share this device", { exact: true })).toHaveCount(4);
    expect(await analyticsCalls(page)).toEqual([]);
    await page.getByRole("button", { name: "Start game", exact: true }).tap();

    const board = page.locator(".chess-board");
    const hint = page.locator(".board-help");
    const pawn = page.getByRole("button", { name: "g2 Red Pawn", exact: true });
    await expect(hint).toContainText("Select a piece, then a marked square.");
    await expect(hint).toBeInViewport({ ratio: 1 });
    await expect(pawn).toBeInViewport({ ratio: 1 });
    const hintBox = (await hint.boundingBox())!;
    const boardBox = (await board.boundingBox())!;
    expect(hintBox.y + hintBox.height).toBeLessThanOrEqual(boardBox.y);
    expect(await analyticsCalls(page)).toEqual([started]);

    await pawn.tap();
    await expect(hint).toContainText("g2 selected · 2 legal destinations");
    expect(await board.boundingBox()).toEqual(boardBox);
    await page.getByRole("button", { name: "g5 empty", exact: true }).tap();
    expect(await analyticsCalls(page)).toEqual([started]);
    await pawn.tap();
    await page.getByRole("button", { name: "g4 empty, legal destination", exact: true }).tap();
    await expect(page.getByTestId("turn-status")).toContainText("Blue to move");
    expect(await analyticsCalls(page)).toEqual([started, firstMove]);
  });
});

test("CPU opening moves are skipped and each rematch can record its first human move", async ({ page }) => {
  await page.goto(base);
  await openCustomize(page);
  for (const color of ["Blue", "Yellow", "Green"]) await page.getByLabel(`${color} CPU`, { exact: true }).uncheck();
  await page.getByLabel("Red CPU", { exact: true }).check();
  await setAllDifficulties(page, 1);
  await page.getByRole("button", { name: "Start game", exact: true }).click();

  for (const previousGame of [[], [started, firstMove]]) {
    const turn = page.getByTestId("turn-status");
    await expect(turn).toContainText("Turn 2 — Blue to move", { timeout: 15_000 });
    const board = (await page.locator(".chess-board").boundingBox())!;
    const hint = (await page.locator(".board-help").boundingBox())!;
    expect(hint.y).toBeGreaterThan(board.y + board.height);
    expect(await analyticsCalls(page)).toEqual([...previousGame, started]);
    await page.getByRole("button", { name: "b7 Blue Pawn", exact: true }).click();
    await page.getByRole("button", { name: "d7 empty, legal destination", exact: true }).click();
    await expect(turn).toContainText("Yellow to move");
    await page.getByRole("button", { name: "j13 Yellow Pawn", exact: true }).click();
    await page.getByRole("button", { name: "j11 empty, legal destination", exact: true }).click();
    await expect(turn).toContainText("Green to move");
    expect(await analyticsCalls(page)).toEqual([...previousGame, started, firstMove]);

    if (previousGame.length === 0) {
      page.once("dialog", dialog => dialog.accept());
      await page.getByRole("button", { name: "Resign Green", exact: true }).click();
      await page.getByRole("button", { name: "Play again", exact: true }).click();
    }
  }
});

test("a game with four CPU seats stays outside the first-move funnel", async ({ page }) => {
  await page.goto(base);
  await openCustomize(page);
  await page.getByLabel("Red CPU", { exact: true }).check();
  await setAllDifficulties(page, 1);
  await page.getByRole("button", { name: "Start game", exact: true }).click();
  await expect(page.getByTestId("move-history").locator("li").first()).toBeVisible({ timeout: 15_000 });
  expect(await analyticsCalls(page)).toEqual([]);
});

test("playing from an imported or resumed position cannot complete the funnel", async ({ page }) => {
  const replay = await recordReplay(createInitialState(), [], {
    format: "li4chess-engine-build-v1", sourceRevision: "0".repeat(40),
    packageVersions: { "@li4chess/engine": "0.0.0", "@li4chess/protocol": "0.0.0" },
    workingTree: { status: "unreproducible", reason: "First-move browser fixture" },
  });
  await page.goto(base);
  const quickStart = page.getByRole("button", { name: "Play against computers", exact: true });
  await quickStart.click();
  await expect(page.getByTestId("turn-status")).toContainText("Turn 1");
  expect(await analyticsCalls(page)).toEqual([started]);

  await page.reload();
  await page.getByRole("button", { name: "Resume saved game", exact: true }).click();
  await makeARedPawnMove(page);
  await expect(page.getByTestId("move-history").locator("li").first()).toBeVisible();
  expect(await analyticsCalls(page)).toEqual([]);

  await page.getByRole("button", { name: "New game", exact: true }).click();
  await quickStart.click();
  await openGameTools(page);
  const importInput = page.getByLabel("Import replay", { exact: true });
  await importInput.setInputFiles({ name: "initial.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(replay)) });
  await expect(page.getByTestId("replay-message")).toContainText("Replay verified");
  await makeARedPawnMove(page);
  await expect(page.getByTestId("move-history").locator("li")).toHaveCount(1);
  expect(await analyticsCalls(page)).toEqual([started]);
});
