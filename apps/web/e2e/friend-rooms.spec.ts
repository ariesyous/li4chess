import { test, expect, type Browser, type BrowserContext, type Page, type WebSocketRoute } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { readReplay } from "@li4chess/protocol";
import { makeARedPawnMove } from "./helpers.js";

class Signaling {
  sockets = new Map<string, WebSocketRoute>();
  offline = false;
  async install(context: BrowserContext) {
    // Keep CI deterministic. Only signaling is simulated; each browser uses an actual RTC data channel.
    await context.routeWebSocket(/0\.peerjs\.com/, socket => {
      const id = new URL(socket.url()).searchParams.get("id")!;
      if (this.offline) { socket.close(); return; }
      if (this.sockets.has(id)) { socket.send(JSON.stringify({ type: "ID-TAKEN" })); return; }
      this.sockets.set(id, socket);
      socket.onClose(() => { if (this.sockets.get(id) === socket) this.sockets.delete(id); });
      socket.onMessage(data => {
        const frame = JSON.parse(String(data));
        if (!frame.dst) return;
        const dst = this.sockets.get(frame.dst);
        if (dst) dst.send(JSON.stringify({ ...frame, src: id }));
        else socket.send(JSON.stringify({ type: "EXPIRE", src: frame.dst }));
      });
      socket.send(JSON.stringify({ type: "OPEN" }));
    });
  }
  interrupt() {
    this.offline = true;
    for (const socket of this.sockets.values()) socket.close();
    this.sockets.clear();
  }
}
async function openRoom(browser: Browser, base: string, count: number, timed = false, live = false) {
  const signal = new Signaling(), contexts: BrowserContext[] = [], pages: Page[] = [];
  let invite = "";
  try {
    for (let i = 0; i < count; i++) {
      const mobile = i === 1 || i === 0 && count === 3;
      const context = await browser.newContext(mobile ? { viewport: { width: 390, height: 760 }, isMobile: true, hasTouch: true } : {});
      contexts.push(context);
      if (!live) await signal.install(context);
      await context.addInitScript(({ useCloud, relayOnly }) => {
        const pcs: RTCPeerConnection[] = [];
        const NativeRTC = window.RTCPeerConnection;
        window.RTCPeerConnection = class extends NativeRTC {
          constructor(options?: RTCConfiguration) {
            super(useCloud ? { ...options, ...(relayOnly ? { iceTransportPolicy: "relay" as const } : {}) } : { ...options, iceServers: [] });
            pcs.push(this);
          }
        };
        Object.assign(window, { roomRoutes: async () => Promise.all(pcs.filter(pc => pc.connectionState === "connected").map(async pc => {
          const stats = await pc.getStats();
          const transport = [...stats.values()].find(item => item.type === "transport" && item.selectedCandidatePairId);
          const pair = transport && stats.get(transport.selectedCandidatePairId);
          if (!pair) return "unknown";
          return [pair.localCandidateId, pair.remoteCandidateId].some(id => stats.get(id)?.candidateType === "relay") ? "relayed" : "direct";
        })) });
      }, { useCloud: live, relayOnly: process.env.LI4CHESS_RELAY_ONLY === "1" });
      const page = await context.newPage(); pages.push(page);
      if (i === 0) {
        await page.goto(base);
        await page.getByRole("link", { name: "Play with friends", exact: true }).click();
        await page.getByRole("button", { name: "Host a game" }).click();
        await page.getByRole("button", { name: "Show invite link" }).click({ timeout: live ? 25000 : 10000 });
        invite = await page.getByLabel("Room invite").inputValue();
        if (timed) await page.getByLabel("Time control").selectOption("rapid3");
      } else {
        await page.goto(invite); expect(new URL(page.url()).hash).toBe("");
        await page.getByRole("button", { name: "Join room" }).click();
        await expect(page.getByRole("button", { name: "Ready to play" })).toBeEnabled({ timeout: live ? 30000 : 10000 });
      }
    }
    const host = pages[0];
    for (const select of await host.getByLabel(/CPU level/).all()) await select.selectOption("1");
    for (const page of pages.slice(1)) await page.getByRole("button", { name: "Ready to play" }).click();
    await host.getByRole("button", { name: "Start friend game" }).click();
    for (const [i, page] of pages.entries()) {
      await expect(page.getByTestId("player-" + i)).toHaveAttribute("data-direction", "bottom");
    }
    return { pages, contexts, signal, invite, close: () => Promise.all(contexts.map(c => c.close())) };
  } catch (error) { await Promise.all(contexts.map(c => c.close())); throw error; }
}
async function move(page: Page, color: string) {
  await expect(page.getByTestId("friend-turn")).toContainText("Your turn");
  for (const piece of await page.getByRole("button", { name: new RegExp(color + " Pawn") }).all()) {
    await piece.click();
    const target = page.getByRole("button", { name: /legal destination/ }).first();
    if (await target.count()) { await target.click(); return; }
  }
  throw Error("Expected a pawn move in the opening.");
}
async function resign(page: Page, color: string) {
  page.once("dialog", dialog => void dialog.accept());
  await page.getByRole("button", { name: "Resign " + color }).click();
}
async function exportedHash(page: Page) {
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export replay" }).click();
  const artifact = await download;
  const { replay } = await readReplay(JSON.parse(await readFile((await artifact.path())!, "utf8")));
  return replay.finalStateHash;
}

test("two friends, CPUs, guest rejoin and same-tab host recovery", async ({ browser, baseURL }) => {
  const room = await openRoom(browser, baseURL!, 2);
  const [host, blue] = room.pages;
  try {
    await makeARedPawnMove(host);
    await move(blue, "Blue");
    await expect(host.getByTestId("friend-history").locator("li")).toHaveCount(4, { timeout: 20000 });
    await blue.close();
    await expect(host.getByTestId("friend-turn")).toContainText("Waiting for Blue", { timeout: 12000 });
    const rejoined = await room.contexts[1].newPage();
    await rejoined.goto(room.invite);
    await rejoined.getByRole("button", { name: "Join room" }).click();
    await expect(rejoined.getByTestId("friend-history").locator("li")).toHaveCount(4);
    await expect(rejoined.getByTestId("player-1")).toHaveAttribute("data-direction", "bottom");
    await host.reload();
    await expect(host.getByTestId("friend-turn")).toContainText("Your turn", { timeout: 20000 });
    expect(await exportedHash(rejoined)).toBe(await exportedHash(host));
    await resign(rejoined, "Blue");
    await expect(host.getByRole("heading", { name: "Game aborted" })).toBeVisible();
    await expect(rejoined.getByRole("heading", { name: "Game aborted" })).toBeVisible();
  } finally { await room.close(); }
});

test("three friends keep playing after signaling drops", async ({ browser, baseURL }) => {
  const room = await openRoom(browser, baseURL!, 3, true);
  try {
    const [host, blue, yellow] = room.pages;
    await host.evaluate(() => document.dispatchEvent(new Event("freeze")));
    await expect(blue.getByTestId("friend-turn")).toContainText("Host paused");
    await host.evaluate(() => document.dispatchEvent(new Event("resume")));
    await expect(host.getByTestId("friend-turn")).toContainText("Your turn");
    room.signal.interrupt();
    await makeARedPawnMove(host); await move(blue, "Blue"); await move(yellow, "Yellow");
    for (const page of room.pages) await expect(page.getByTestId("friend-history").locator("li")).toHaveCount(4, { timeout: 20000 });
    expect(new Set(await Promise.all(room.pages.map(exportedHash))).size).toBe(1);
  } finally { await room.close(); }
});

test("four human seats finish a standard FFA game with identical verified replays", async ({ browser, baseURL }) => {
  test.setTimeout(120000);
  const room = await openRoom(browser, baseURL!, 4);
  try {
    const colors = ["Red", "Blue", "Yellow", "Green"];
    for (let round = 0; round < 3; round++) {
      for (const [seat, page] of room.pages.entries()) await move(page, colors[seat]);
    }
    for (let i = 0; i < 3; i++) {
      await resign(room.pages[i], colors[i]);
      await expect(room.pages[3].getByTestId("player-" + i)).toContainText(/Walking King|Dead army|Finished/);
    }
    for (const page of room.pages) await expect(page.getByRole("heading", { name: "Game over" })).toBeVisible();
    const hashes = await Promise.all(room.pages.map(exportedHash));
    expect(new Set(hashes).size).toBe(1);
  } finally { await room.close(); }
});

test("unknown room can retry, invite removed from URL, analytics paths blocked", async ({ page, context, baseURL }) => {
  await new Signaling().install(context);
  const marker = "document.documentElement.dataset.roomAnalytics = 'loaded'";
  let analyticsRequests = 0;
  await page.route("**/cdn-cgi/zaraz/s.js", route => {
    analyticsRequests++;
    return route.fulfill({ contentType: "application/javascript", body: marker });
  });
  // Exercise scripts inserted by a hosting edge in the initial HTML response.
  await page.route("**/friends/", async route => {
    const response = await route.fetch();
    const html = (await response.text()).replace("</head>",
      `<script>${marker}</script><script src="/cdn-cgi/zaraz/s.js"></script></head>`);
    await route.fulfill({ response, body: html });
  });
  const requests: string[] = [];
  page.on("request", r => requests.push(r.url()));
  await page.goto(baseURL + "friends/#room=li4f1-" + "f".repeat(64));
  await page.getByRole("button", { name: "Join room" }).click();
  await expect(page.getByText(/Host unavailable|connect. Retry/i).first()).toBeVisible();
  await page.getByRole("button", { name: "Retry connection" }).click();
  expect(new URL(page.url()).hash).toBe("");
  expect(analyticsRequests).toBe(0);
  expect(await page.locator("html").getAttribute("data-room-analytics")).toBeNull();
  expect(requests.every(url => !url.includes("li4f1-"))).toBe(true);
  expect(await page.evaluate(async () => {
    try { await fetch("/cdn-cgi/zaraz/t"); return false; } catch { return true; }
  })).toBe(true);
});

test("a returning tab takes its seat once and retains the verified replay after host loss", async ({ browser, baseURL }) => {
  const room = await openRoom(browser, baseURL!, 2);
  const [host, first] = room.pages;
  try {
    await makeARedPawnMove(host);
    await expect(first.getByTestId("friend-history").locator("li")).toHaveCount(1);
    const next = await room.contexts[1].newPage();
    await next.goto(room.invite);
    await next.getByRole("button", { name: "Join room" }).click();
    await expect(first.getByText(/Your seat is open in another tab/)).toBeVisible();
    await move(next, "Blue");
    await expect(next.getByTestId("friend-history").locator("li")).toHaveCount(4, { timeout: 20000 });
    const lastHash = await exportedHash(host);
    await host.close();
    await expect(next.getByTestId("friend-turn")).toContainText(/Reconnecting|Host paused/, { timeout: 12000 });
    expect(await exportedHash(next)).toBe(lastHash);
  } finally { await room.close(); }
});

test("PeerJS Cloud connectivity smoke", async ({ browser, baseURL }) => {
  test.skip(process.env.LI4CHESS_LIVE_SIGNAL !== "1", "Explicit real-network playtest");
  const room = await openRoom(browser, baseURL!, 4, false, true);
  try {
    await makeARedPawnMove(room.pages[0]); await move(room.pages[1], "Blue");
    await move(room.pages[2], "Yellow"); await move(room.pages[3], "Green");
    for (const page of room.pages) await expect(page.getByTestId("friend-history").locator("li")).toHaveCount(4);
    expect(new Set(await Promise.all(room.pages.map(exportedHash))).size).toBe(1);
    const routes = await room.pages[0].evaluate(() => (window as Window & { roomRoutes?: () => Promise<string[]> }).roomRoutes?.() ?? []);
    expect(routes).toHaveLength(3);
    expect(routes.every(route => route === "direct" || route === "relayed")).toBe(true);
    console.log("PeerJS Cloud selected paths on the test machine:", routes.join(", "));
  } finally { await room.close(); }
});
