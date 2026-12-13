import { expect, test, type Locator } from "@playwright/test";
import { makeARedPawnMove, openCustomize } from "./helpers.js";

const base = process.env.LI4CHESS_PREVIEW_BASE === "/" ? "/" : "/li4chess/";

// Browser translation replaces text nodes with nested <font> tags, leaving
// React holding references to the original, now detached, text nodes.
async function translate(label: Locator) {
  await label.evaluate(element => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const texts: Node[] = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (node.textContent?.trim()) texts.push(node);
    }
    for (const text of texts) {
      const wrapper = document.createElement("font");
      const translated = document.createElement("font");
      translated.textContent = "⟦" + text.textContent + "⟧";
      wrapper.append(translated);
      text.parentNode!.replaceChild(wrapper, text);
    }
  });
  await expect(label).toContainText("⟦");
}

test.beforeEach(async ({ page }) => {
  await page.goto(base);
});

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test("a translated turn label survives the first move and three CPU replies", async ({ page }) => {
  await page.getByRole("button", { name: "Play against computers", exact: true }).click();
  const turn = page.getByTestId("turn-status");
  await translate(turn);
  await makeARedPawnMove(page);
  await expect(turn).toHaveText("Turn 5 — Your turn · Red to move", { timeout: 15_000 });
  await expect(page.getByTestId("move-history").locator("li")).toHaveCount(4);
  await expect(page.locator(".chess-board")).toBeVisible();
});

test("translated Zen controls keep the board and keyboard focus in both directions", async ({ page }) => {
  await page.getByRole("button", { name: "Play against computers", exact: true }).click();
  const toggle = page.locator(".zen-toggle");
  await toggle.focus();
  for (const nextLabel of ["Exit zen mode", "Zen mode"]) {
    await translate(toggle);
    await page.keyboard.press("Enter");
    await expect(toggle).toHaveAccessibleName(nextLabel);
    await expect(toggle).toBeFocused();
    await expect(page.locator(".chess-board")).toBeVisible();
  }
});

test("translated seat labels can switch between a human and a CPU", async ({ page }) => {
  await openCustomize(page);
  const red = page.getByRole("checkbox", { name: "Red CPU", exact: true });
  const label = page.locator("label").filter({ has: red });
  await translate(label);
  await red.click();
  await expect(red).toBeChecked();
  await expect(label).toHaveText("CPU opponent");
  await translate(label);
  await red.click();
  await expect(red).not.toBeChecked();
  await expect(red).toHaveAccessibleDescription("Share this device");
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 360, height: 760 }, hasTouch: true, isMobile: true });

  test("a translated shared board identifies the next player after a tap move", async ({ page }) => {
    await openCustomize(page);
    for (const color of ["Blue", "Yellow", "Green"]) await page.getByLabel(`${color} CPU`, { exact: true }).uncheck();
    await page.getByRole("button", { name: "Start game", exact: true }).tap();
    await page.getByLabel("Rotate board to current player").check();
    await translate(page.locator("main.local-game"));
    await page.getByRole("button", { name: "g2 Red Pawn", exact: true }).tap();
    await page.getByRole("button", { name: "g4 empty, legal destination", exact: true }).tap();

    await expect(page.getByTestId("turn-status")).toHaveText("Turn 2 — Blue to move");
    await expect(page.getByTestId("player-0").locator(".player-state")).toHaveText("Ready");
    await expect(page.getByTestId("player-1").locator(".player-state")).toHaveText("To move");
    await expect(page.locator(".board-tools")).toContainText("Bottom: Blue");
    await expect(page.getByRole("button", { name: "Resign Blue", exact: true })).toBeVisible();
  });
});
