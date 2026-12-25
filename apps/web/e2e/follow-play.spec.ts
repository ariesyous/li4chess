import { expect, test, type Page } from "@playwright/test";
import { openCustomize } from "./helpers.js";

// A knight move for each army in turn order: Red, Blue, Yellow, Green.
const out = [["e1", "d3"], ["a5", "c6"], ["e14", "f12"], ["n5", "l6"]] as const;
const back = out.map(([from, to]) => [to, from] as const);
const square = (page: Page, name: string) => page.locator(`.board-square[aria-label^="${name} "]`);
const marks = (page: Page) => page.locator("[data-move-mark]");

async function start(page: Page, humans: readonly string[]) {
  await page.goto("/"); await openCustomize(page);
  for (const color of ["Red", "Blue", "Yellow", "Green"]) await page.getByLabel(`${color} CPU`, { exact: true }).setChecked(!humans.includes(color));
  await page.getByRole("button", { name: "Start game", exact: true }).click();
}
async function play(page: Page, moves: readonly (readonly [string, string])[]) {
  for (const [from, to] of moves) { await square(page, from).click(); await square(page, to).click(); }
}

test("each opponent's latest move stays marked in that player's color", async ({ page }) => {
  await start(page, ["Red", "Blue", "Yellow", "Green"]);
  await expect(marks(page)).toHaveCount(0);
  await play(page, out);
  await expect(page.getByTestId("turn-status")).toContainText("Red to move");
  await expect(marks(page)).toHaveCount(6);
  await expect(square(page, "a5")).toHaveAccessibleName("a5 empty, Blue's latest move");
  await expect(square(page, "c6")).toHaveAccessibleName("c6 Blue Knight, Blue's latest move");
  await expect(square(page, "e14")).toHaveAccessibleName("e14 empty, Yellow's latest move");
  await expect(square(page, "f12")).toHaveAccessibleName("f12 Yellow Knight, Yellow's latest move");
  await expect(square(page, "l6")).toHaveAccessibleName("l6 Green Knight, last move");
  // Flat tints without outlines. The newest move keeps its own yellow-green.
  for (const [name, color] of [["a5", "109, 168, 227"], ["c6", "109, 168, 227"], ["e14", "244, 207, 82"], ["f12", "244, 207, 82"],
    ["n5", "155, 199, 0"], ["l6", "155, 199, 0"]] as const) {
    const style = await square(page, name).evaluate(element => { const { backgroundImage, boxShadow } = getComputedStyle(element); return { backgroundImage, boxShadow }; });
    expect(style.backgroundImage).toContain(color);
    expect(style.boxShadow).toBe("none");
  }
  // The marks belong to whoever is about to move, so Blue sees Red's reply instead of its own move.
  await play(page, [["g2", "g3"]]);
  await expect(square(page, "c6")).toHaveAccessibleName("c6 Blue Knight");
  await expect(square(page, "g3")).toHaveAttribute("data-move-mark", "to");
  await expect(marks(page)).toHaveCount(6);
  // With letters on, an empty starting square also names its player without relying on color.
  await page.getByText("Board display", { exact: true }).click();
  await page.getByLabel("Show piece-owner letters", { exact: true }).check();
  await expect(square(page, "e14").locator(".piece-owner")).toHaveText("Y");
});

test("move history follows the newest move until the player scrolls back", async ({ page }) => {
  await start(page, ["Red", "Blue", "Yellow", "Green"]);
  const history = page.getByTestId("move-history");
  const below = () => history.evaluate(list => Math.round(list.scrollHeight - list.scrollTop - list.clientHeight));
  await play(page, [...out, ...back, ...out]);
  await expect(history.locator("li")).toHaveCount(12);
  expect(await history.evaluate(list => list.scrollHeight > list.clientHeight + 50)).toBe(true);
  expect(await below()).toBeLessThanOrEqual(1);
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await history.evaluate(list => { list.scrollTop = 0; });
  await play(page, [["g2", "g3"]]);
  await expect(history.locator("li")).toHaveCount(13);
  expect(await history.evaluate(list => list.scrollTop)).toBe(0);
  await history.evaluate(list => { list.scrollTop = list.scrollHeight; });
  await play(page, [["b7", "c7"]]);
  await expect(history.locator("li")).toHaveCount(14);
  expect(await below()).toBeLessThanOrEqual(1);

  // A rematch follows again, even when the last game was left scrolled to the top.
  await history.evaluate(list => { list.scrollTop = 0; });
  page.on("dialog", dialog => dialog.accept());
  for (const color of ["Yellow", "Green", "Red"]) await page.getByRole("button", { name: `Resign ${color}`, exact: true }).click();
  await page.getByRole("button", { name: "Play again", exact: true }).click();
  await expect(history.locator("li")).toHaveCount(0);
  await play(page, [...out, ...back, ...out]);
  await expect(history.locator("li")).toHaveCount(12);
  expect(await below()).toBeLessThanOrEqual(1);
});

for (const [seat, name] of [[1, "Blue"], [2, "Yellow"], [3, "Green"]] as const) {
  test(`a solo ${name} player sees the board from that side, including after resuming`, async ({ page }) => {
    await start(page, [name]);
    const board = page.locator(".chess-board");
    await expect(board).toHaveAttribute("data-bottom-color", String(seat));
    await expect(page.getByTestId(`player-${seat}`)).toHaveAttribute("data-direction", "bottom");
    await expect(page.locator(".board-tools")).toContainText(`Bottom: ${name}`);
    await expect(page.getByTestId("turn-status")).toContainText(`Your turn · ${name} to move`, { timeout: 15000 });
    await expect(board).toHaveAttribute("data-bottom-color", String(seat));
    await page.reload();
    await page.getByRole("button", { name: "Resume saved game" }).click();
    await expect(board).toHaveAttribute("data-bottom-color", String(seat));
  });
}
