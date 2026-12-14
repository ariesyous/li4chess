import { expect, test } from "@playwright/test";

const homepage = process.env.LI4CHESS_PREVIEW_BASE === "/" ? "/" : "/li4chess/";
const canonical = "https://li4chess.org/";

test("initial HTML includes descriptive content and consistent search metadata", async ({ request, page }) => {
  const response = await request.get(homepage);
  expect(response.ok()).toBe(true);
  expect(response.headers()["content-type"]).toContain("text/html");
  const html = await response.text();
  const document = await page.evaluate(source => {
    const parsed = new DOMParser().parseFromString(source, "text/html");
    const meta = (selector: string) => parsed.querySelector(selector)?.getAttribute("content");
    return {
      title: parsed.title,
      canonical: [...parsed.querySelectorAll('link[rel="canonical"]')].map(link => link.getAttribute("href")),
      description: meta('meta[name="description"]'),
      socialTitle: meta('meta[property="og:title"]'),
      socialDescription: meta('meta[property="og:description"]'),
      socialUrl: meta('meta[property="og:url"]'),
      twitterTitle: meta('meta[name="twitter:title"]'),
      twitterDescription: meta('meta[name="twitter:description"]'),
      information: parsed.querySelector("#site-information")?.textContent,
      informationInApp: parsed.querySelector("#root #site-information") !== null,
      noScript: parsed.querySelector("noscript")?.textContent,
    };
  }, html);
  expect(document.title).toMatch(/4 player chess/i);
  expect(document.title).toContain("li4chess");
  expect(document.canonical).toEqual([canonical]);
  expect(document.description).toMatch(/chess/i);
  expect(document.description).toMatch(/computer/i);
  expect(document.socialTitle).toBe(document.title);
  expect(document.twitterTitle).toBe(document.title);
  expect(document.socialDescription).toBe(document.description);
  expect(document.twitterDescription).toBe(document.description);
  expect(document.socialUrl).toBe(canonical);
  expect(document.informationInApp).toBe(false);
  expect(document.information).toMatch(/four.player chess/i);
  expect(document.information).toMatch(/computer/i);
  expect(document.information).toMatch(/same device/i);
  expect(document.information).toMatch(/points/i);
  expect(document.information).toMatch(/sav/i);
  expect(document.noScript).toMatch(/JavaScript/i);
});

test("crawl files allow the public site and list the canonical public pages", async ({ request, page }) => {
  const robotsResponse = await request.get(`${homepage}robots.txt`);
  expect(robotsResponse.ok()).toBe(true);
  expect(robotsResponse.headers()["content-type"]).toContain("text/plain");
  const robots = await robotsResponse.text();
  expect(robots).toMatch(/^User-agent:\s*\*\s*$/im);
  expect(robots).not.toMatch(/^Disallow:\s*\/\s*$/im);
  expect(robots).toMatch(/^Sitemap:\s*https:\/\/li4chess\.org\/sitemap\.xml\s*$/im);

  const sitemapResponse = await request.get(`${homepage}sitemap.xml`);
  expect(sitemapResponse.ok()).toBe(true);
  expect(sitemapResponse.headers()["content-type"]).toMatch(/(?:application|text)\/xml/);
  const sitemap = await page.evaluate(source => {
    const parsed = new DOMParser().parseFromString(source, "application/xml");
    return {
      invalid: parsed.querySelector("parsererror") !== null,
      root: parsed.documentElement.localName,
      namespace: parsed.documentElement.namespaceURI,
      locations: [...parsed.querySelectorAll("url > loc")].map(location => location.textContent?.trim()),
    };
  }, await sitemapResponse.text());
  expect(sitemap).toEqual({
    invalid: false,
    root: "urlset",
    namespace: "http://www.sitemaps.org/schemas/sitemap/0.9",
    locations: [canonical, `${canonical}learn/how-to-play-four-player-chess/`,
      `${canonical}learn/four-player-chess-strategy/`,
      ...["four-player-chess-board-setup", "play-four-player-chess-against-computer", "four-player-chess-rules",
        "four-player-chess-teams-vs-free-for-all", "four-player-chess-openings", "four-player-chess-scoring",
        "history-of-four-player-chess"].map(slug => `${canonical}learn/${slug}/`),
      `${canonical}about/`, `${canonical}privacy/`],
  });
});

test("structured data describes the free browser game", async ({ request }) => {
  const html = await (await request.get(homepage)).text();
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(match => JSON.parse(match[1]));
  expect(blocks).toHaveLength(1);
  const game = blocks[0]["@graph"].find((item: { "@type": unknown }) => Array.isArray(item["@type"]) && item["@type"].includes("VideoGame"));
  expect(game).toMatchObject({ url: canonical, isAccessibleForFree: true, offers: { price: "0" } });
});

// Delaying the app bundle reproduces a slow connection, where the static HTML paints first.
const appBundle = /(\/src\/main\.tsx|\/assets\/index-[^/]+\.js)$/;
for (const [name, width, height] of [["phone", 375, 812], ["desktop", 1440, 1000]] as const) {
  test.describe(name, () => {
    test.use({ viewport: { width, height } });
    test("the static setup copy matches the app and the page does not jump when it starts", async ({ page }) => {
      await page.route(appBundle, async route => { await new Promise(resolve => setTimeout(resolve, 1200)); await route.continue(); });
      await page.addInitScript(() => {
        const shifts: number[] = [];
        Object.assign(window, { layoutShifts: shifts });
        new PerformanceObserver(list => {
          for (const entry of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) {
            if (!entry.hadRecentInput) shifts.push(entry.value);
          }
        }).observe({ type: "layout-shift", buffered: true });
      });
      const summary = () => page.evaluate(() => {
        const card = document.querySelector("#root .quick-start-card")!;
        const banner = document.querySelector<HTMLImageElement>("#root .setup-header img")!;
        return { heading: card.querySelector("h1")?.textContent, copy: card.querySelector("p")?.textContent?.replace(/\s+/g, " "),
          button: card.querySelector("button")?.textContent, alt: banner.alt, banner: new URL(banner.src).pathname,
          headings: document.querySelectorAll("h1").length };
      });
      // The load event waits for the delayed bundle, so inspect the static copy before it.
      await page.goto(homepage, { waitUntil: "commit" });
      await expect(page.locator(".setup-prerender")).toBeVisible();
      const prerendered = await summary();
      await expect(page.locator(".setup-prerender")).toHaveCount(0);
      await expect(page.getByRole("button", { name: "Play against computers", exact: true })).toBeEnabled();
      expect(await summary()).toEqual(prerendered);
      expect(prerendered.headings).toBe(1);
      // The Vite dev server injects CSS from the delayed module, so only built pages can be measured.
      if (await page.locator('script[src*="@vite/client"]').count()) return;
      await page.waitForTimeout(500);
      const shifts = await page.evaluate(() => (window as Window & { layoutShifts?: number[] }).layoutShifts ?? []);
      expect(shifts.reduce((total, shift) => total + shift, 0)).toBeLessThan(0.05);
    });
  });
}

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("site information and the game requirement remain readable", async ({ page }) => {
    await page.goto(homepage);
    await expect(page.locator("#site-information")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Free four-player chess in your browser" })).toBeVisible();
    await expect(page.locator(".javascript-notice")).toBeVisible();
    await expect(page.locator(".javascript-notice")).toContainText(/Enable JavaScript to play/i);
    await expect(page.locator("#site-information")).toContainText(/same device/i);
  });
});

for (const [name, width, height] of [["desktop", 1440, 1000], ["phone", 360, 800]] as const) {
  test.describe(name, () => {
    test.use({ viewport: { width, height } });
    test("setup information fits the viewport and stays out of an active game", async ({ page }, info) => {
      await page.goto(homepage);
      const information = page.locator("#site-information");
      const banner = page.getByRole("img", { name: /armies on a cross-shaped chessboard/ });
      const play = page.getByRole("button", { name: "Play against computers", exact: true });
      await expect(banner).toBeInViewport();
      await expect(banner).toHaveJSProperty("naturalWidth", 1734);
      await expect(page.getByRole("heading", { level: 1, name: "Play free 4-player chess" })).toBeInViewport();
      await expect(information).toBeVisible();
      await expect(play).toBeInViewport();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.screenshot({ path: info.outputPath(`${name}-seo-setup.png`), fullPage: true });

      await play.click();
      await expect(page.getByTestId("turn-status")).toContainText("Your turn");
      await expect(banner).toBeHidden();
      await expect(information).toBeHidden();
      await page.getByRole("button", { name: "New game", exact: true }).click();
      await expect(banner).toBeVisible();
      await expect(information).toBeVisible();
      await expect(play).toBeVisible();
    });
  });
}
