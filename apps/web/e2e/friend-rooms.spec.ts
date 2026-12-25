import { test, expect, type Browser, type BrowserContext, type Page, type WebSocketRoute } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { readReplay } from "@li4chess/protocol";
import { makeARedPawnMove } from "./helpers.js";

class Signaling {
  sockets = new Map<string, WebSocketRoute>();
  offline = false;
  relayLookups = 0;
  async install(context: BrowserContext, localRelay = false) {
    // This exact test origin is configured only in a fixture build. No account is needed in CI.
    await context.route("https://li4chess-test.metered.live/api/v1/turn/credentials?apiKey=fixture", route => {
      expect(route.request().headers().referer).toBeUndefined();
      this.relayLookups++;
      const transport = process.env.LI4CHESS_TEST_TURN_TRANSPORT === "udp" ? "udp" : "tcp";
      return localRelay ? route.fulfill({ json: [{
        urls: `turn:127.0.0.1:3479?transport=${transport}`, username: "browser", credential: "room-test",
      }] }) : route.fulfill({ status: 503, body: "" });
    });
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
async function openRoom(browser: Browser, base: string, count: number, timed = false, network: "direct" | "cloud" | "local-relay" = "direct", observeTraffic = false) {
  const signal = new Signaling(), contexts: BrowserContext[] = [], pages: Page[] = [];
  const live = network === "cloud";
  let invite = "";
  try {
    for (let i = 0; i < count; i++) {
      const mobile = i === 1 || i === 0 && count === 3;
      const context = await browser.newContext(mobile ? { viewport: { width: 390, height: 760 }, isMobile: true, hasTouch: true } : {});
      contexts.push(context);
      if (observeTraffic) await installTrafficProbe(context);
      if (!live) await signal.install(context, network === "local-relay");
      await context.addInitScript(({ useConfiguredIce, relayOnly }) => {
        // Stands in for Cloudflare's injected client. Session storage outlives navigation and reloads.
        Object.assign(window, { zaraz: { track: (event: string) => {
          sessionStorage.setItem("test.events", JSON.stringify([...JSON.parse(sessionStorage.getItem("test.events") ?? "[]"), event]));
        } } });
        const pcs: RTCPeerConnection[] = [];
        const NativeRTC = window.RTCPeerConnection;
        window.RTCPeerConnection = class extends NativeRTC {
          constructor(options?: RTCConfiguration) {
            super(useConfiguredIce ? { ...options, ...(relayOnly ? { iceTransportPolicy: "relay" as const } : {}) } : { ...options, iceServers: [] });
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
      }, { useConfiguredIce: network !== "direct", relayOnly: network === "local-relay" || live && process.env.LI4CHESS_RELAY_ONLY === "1" });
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
    for (const select of await host.getByLabel(/CPU level/).all()) {
      await expect(select.locator("option")).toHaveText(["Easy", "Medium", "Hard", "Extra Hard", "Grandmaster"]);
      await select.selectOption({ label: "Easy" });
    }
    for (const page of pages.slice(1)) await page.getByRole("button", { name: "Ready to play" }).click();
    await host.getByRole("button", { name: "Start friend game" }).click();
    for (const [i, page] of pages.entries()) {
      await expect(page.getByTestId("player-" + i)).toHaveAttribute("data-direction", "bottom");
    }
    return { pages, contexts, signal, invite, close: () => Promise.all(contexts.map(c => c.close())) };
  } catch (error) { await Promise.all(contexts.map(c => c.close())); throw error; }
}
const trackedEvents = (page: Page) => page.evaluate(() => JSON.parse(sessionStorage.getItem("test.events") ?? "[]") as string[]);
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
interface TrafficProbe {
  blocked: boolean; blockOn?: string; nextCommit?: "drop" | "wrongHash";
  sent: { kind: string; bytes: number; at: number }[];
}
declare global { interface Window { trafficProbe: TrafficProbe } }
async function installTrafficProbe(context: BrowserContext) {
  await context.addInitScript(() => {
    const probe: TrafficProbe = { blocked: false, sent: [] };
    window.trafficProbe = probe;
    const send = RTCDataChannel.prototype.send;
    RTCDataChannel.prototype.send = function (this: RTCDataChannel, data: unknown) {
      if (typeof data === "string") {
        let kind = "pulse";
        if (data.startsWith("~")) {
          const delta = JSON.parse(data.slice(1));
          kind = delta.commit ? "commit" : Object.keys(delta).every(key => key === "remaining" || key === "banks") ? "clock" : "status";
        } else if (data !== ".") kind = JSON.parse(data).message.type;
        probe.sent.push({ kind, bytes: new TextEncoder().encode(data).length, at: performance.now() });
        if (kind === probe.blockOn) probe.blocked = true;
        if (kind === "commit" && probe.nextCommit) {
          const action = probe.nextCommit;
          delete probe.nextCommit;
          if (action === "drop") return;
          data = "~" + JSON.stringify({ ...JSON.parse(data.slice(1)), hash: "sha256:" + "0".repeat(64) });
        }
      }
      if (!probe.blocked) Reflect.apply(send, this, [data]);
    };
  });
}

test("a quiet untimed room uses one-byte pulses and detects silence in either direction", async ({ browser, baseURL }) => {
  const room = await openRoom(browser, baseURL!, 2, false, "direct", true);
  const [host, blue] = room.pages;
  try {
    const probes = await Promise.all(room.pages.map(page => page.evaluateHandle(() => {
      const probe = window.trafficProbe;
      probe.sent.length = 0;
      return probe;
    })));
    for (const probe of probes) {
      await expect.poll(() => probe.evaluate(p => p.sent.length), { timeout: 12000 }).toBeGreaterThanOrEqual(3);
      const frames = await probe.evaluate(p => p.sent);
      expect(frames.every(f => f.bytes === 1)).toBe(true);
      expect(frames[2].at - frames[0].at).toBeGreaterThan(3800);
    }
    // A channel can stay open while traffic stops. Resume before the guest's
    // hard timeout. A pulse must trigger a fresh status and the missed event.
    await blue.getByRole("button", { name: "b7 Blue Pawn" }).tap();
    await blue.getByRole("button", { name: /^d7 empty/ }).tap();
    await expect(blue.getByRole("button", { name: /Cancel premove/ })).toBeVisible();
    await probes[0].evaluate(p => { p.blocked = true; });
    await expect(blue.getByText("Waiting for the host to reconnect…", { exact: true })).toBeVisible({ timeout: 9000 });
    await expect(blue.locator("[data-premove]")).toHaveCount(0);
    await makeARedPawnMove(host);
    await probes[0].evaluate(p => { p.blocked = false; });
    await expect(blue.getByTestId("friend-turn")).toContainText("Your turn", { timeout: 7000 });
    await expect(blue.getByTestId("friend-history").locator("li")).toHaveCount(1);
    // Lose the host's verified action while Blue's command is still pending.
    await probes[0].evaluate(p => { p.blockOn = "commit"; });
    await move(blue, "Blue");
    await expect(blue.getByText("Waiting for the host to reconnect…", { exact: true })).toBeVisible({ timeout: 9000 });
    // Deliver the fresh status, then lose the reply to its first recovery pull too.
    await probes[0].evaluate(p => { p.blockOn = "events"; p.blocked = false; });
    await expect.poll(() => probes[0].evaluate(p => p.blocked), { timeout: 7000 }).toBe(true);
    await expect(blue.getByText("Waiting for the host to reconnect…", { exact: true })).toBeVisible({ timeout: 9000 });
    await probes[0].evaluate(p => { delete p.blockOn; p.blocked = false; });
    for (const page of room.pages) await expect(page.getByTestId("friend-history").locator("li")).toHaveCount(4);
    expect(await exportedHash(blue)).toBe(await exportedHash(host));

    await probes[1].evaluate(p => { p.blocked = true; });
    await expect(host.getByTestId("friend-turn")).toContainText("Waiting for Blue", { timeout: 9000 });
  } finally { await room.close(); }
});

test("timed guests count down between host corrections and receive verified moves without a replay pull", async ({ browser, baseURL }) => {
  const room = await openRoom(browser, baseURL!, 2, true, "direct", true);
  const [host, blue] = room.pages;
  const seconds = async (page: Page, seat: number) => {
    const label = await page.getByTestId("player-" + seat).locator(".player-state").innerText();
    const [, minutes, seconds] = label.match(/(\d+):(\d+)$/)!;
    return Number(minutes) * 60 + Number(seconds);
  };
  const frames = (page: Page) => page.evaluate(() => window.trafficProbe.sent.map(f => f.kind));
  try {
    for (const page of room.pages) await page.evaluate(() => { window.trafficProbe.sent.length = 0; });
    const starting = await seconds(blue, 0);
    await expect.poll(() => seconds(blue, 0), { timeout: 7000 }).toBeLessThanOrEqual(starting - 3);
    expect(await seconds(blue, 1)).toBe(180);
    expect((await frames(host)).every(kind => kind === "pulse")).toBe(true);
    await expect.poll(() => frames(host), { timeout: 18000 }).toContain("clock");
    expect(Math.abs(await seconds(host, 0) - await seconds(blue, 0))).toBeLessThanOrEqual(1);

    await makeARedPawnMove(host);
    await expect(blue.getByTestId("friend-turn")).toContainText("Your turn");
    expect(await seconds(blue, 0)).toBe(await seconds(host, 0));
    await expect.poll(() => seconds(blue, 1), { timeout: 5000 }).toBeLessThan(180);
    await move(blue, "Blue");
    for (const page of room.pages) await expect(page.getByTestId("friend-history").locator("li")).toHaveCount(4);
    expect(await exportedHash(blue)).toBe(await exportedHash(host));
    const outgoing = await frames(host);
    expect(outgoing.filter(kind => kind === "commit")).toHaveLength(4);
    expect(outgoing).not.toContain("events");
    expect(outgoing).not.toContain("receipt");
    expect(await frames(blue)).not.toContain("pull");
  } finally { await room.close(); }
});

test("a missed pushed move recovers from the verified history and a wrong hash preserves that history", async ({ browser, baseURL }) => {
  const room = await openRoom(browser, baseURL!, 2, false, "direct", true);
  const [host, blue] = room.pages;
  try {
    await makeARedPawnMove(host);
    await host.evaluate(() => { window.trafficProbe.nextCommit = "drop"; });
    await move(blue, "Blue");
    for (const page of room.pages) await expect(page.getByTestId("friend-history").locator("li")).toHaveCount(4);
    const verified = await exportedHash(host);
    expect(await exportedHash(blue)).toBe(verified);
    const sent = await blue.evaluate(() => window.trafficProbe.sent.map(frame => frame.kind));
    expect(sent).toContain("resync");
    expect(sent).toContain("pull");
    expect(sent.filter(type => type === "command")).toHaveLength(1);
    await host.evaluate(() => { window.trafficProbe.nextCommit = "wrongHash"; });
    await move(host, "Red");
    await expect(blue.getByText("Room action does not match its verified position.", { exact: true })).toBeVisible();
    expect(await exportedHash(blue)).toBe(verified);
  } finally { await room.close(); }
});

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
    // One start per game: the host reports it once, including after a refresh, and the guest never does.
    expect(await trackedEvents(host)).toEqual(["li4chess_friends_clicked", "li4chess_friend_game_started"]);
    for (const page of room.pages.slice(1)) if (!page.isClosed()) expect(await trackedEvents(page)).toEqual([]);
  } finally { await room.close(); }
});

test("friend rooms share solo display settings per browser and keep each player's seat orientation", async ({ browser, baseURL }, info) => {
  const room = await openRoom(browser, baseURL!, 2);
  const [host, guest] = room.pages;
  try {
    const pawn = host.getByRole("button", { name: "g2 Red Pawn", exact: true });
    await expect(pawn).toBeVisible();
    await expect(host.locator(".board-square .piece-owner")).toHaveCount(0);
    await expect(guest.locator(".board-square .piece-owner")).toHaveCount(0);
    // Set the existing solo preference through its public UI and recover the host in the same tab.
    const solo = await room.contexts[0].newPage();
    await solo.goto(baseURL!);
    await solo.getByRole("button", { name: "Play against computers" }).click();
    await solo.getByText("Board display", { exact: true }).click();
    await solo.getByLabel("Show piece-owner letters").check();
    await host.reload();
    await expect(host.getByTestId("friend-turn")).toContainText("Your turn", { timeout: 20000 });
    await expect(pawn.locator(".piece-owner")).toHaveText("R");
    await host.getByText("Board display", { exact: true }).click();
    await host.getByLabel("Show piece-owner letters").uncheck();
    await expect(pawn.locator(".piece-owner")).toHaveCount(0);
    await solo.reload();
    await solo.getByRole("button", { name: "Resume saved game" }).click();
    await expect(solo.getByRole("button", { name: "g2 Red Pawn", exact: true })).toBeVisible();
    await expect(solo.locator(".board-square .piece-owner")).toHaveCount(0);
    await solo.close();

    const slider = host.getByRole("slider", { name: "Board size", exact: true });
    await slider.focus();
    await slider.press("Home");
    await expect.poll(() => host.locator(".chess-board").evaluate(board => Math.round(board.getBoundingClientRect().width))).toBe(280);
    await host.getByRole("button", { name: "Fit to window" }).click();
    await host.getByRole("button", { name: "Zen mode", exact: true }).click();
    await expect(host.getByRole("complementary")).toHaveCount(0);
    await makeARedPawnMove(host);
    await expect(guest.getByTestId("friend-turn")).toContainText("Your turn");
    // Each browser marks opponents only: Blue sees Red's move, Red does not mark its own.
    await expect(guest.locator('[data-square="48"]')).toHaveAttribute("data-move-mark", "to");
    await expect(host.locator("[data-move-mark]")).toHaveCount(0);
    await host.getByRole("button", { name: "Exit zen mode" }).click();
    await host.getByLabel("Rotate board to current player").check();
    await expect(host.getByTestId("player-1")).toHaveAttribute("data-direction", "bottom");
    await host.getByLabel("Rotate board to current player").uncheck();
    await expect(host.getByTestId("player-0")).toHaveAttribute("data-direction", "bottom");
    await expect(guest.getByTestId("player-1")).toHaveAttribute("data-direction", "bottom");
    await guest.getByText("Board display", { exact: true }).click();
    await guest.getByLabel("Show piece-owner letters").check();
    await expect(guest.locator(".board-square .piece-owner").first()).toBeVisible();
    await expect(pawn).toHaveCount(0);
    await expect(host.locator(".board-square .piece-owner")).toHaveCount(0);
    await guest.getByLabel("Show piece-owner letters").uncheck();
    await expect(host.getByTestId("friend-history").locator(".history-owner")).toHaveText("Red");
    await expect(host.getByRole("heading", { name: "Points", exact: true })).toBeVisible();
    await host.setViewportSize({ width: 1440, height: 920 });
    await expect.poll(() => host.locator(".chess-board").evaluate(board => board.getBoundingClientRect().width)).toBeGreaterThan(620);
    await host.getByText("Board display", { exact: true }).click();
    await expect(host.getByLabel("Show piece-owner letters")).toBeVisible();
    await host.screenshot({ path: info.outputPath("friend-board-desktop.png") });
    await guest.evaluate(() => window.scrollTo(0, 0));
    await expect(guest.locator(".chess-board")).toBeInViewport();
    expect(await guest.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await guest.screenshot({ path: info.outputPath("friend-board-phone.png") });
  } finally { await room.close(); }
});

test("a guest's dragged premove stays private until their turn and goes through the host once", async ({ browser, baseURL }) => {
  const room = await openRoom(browser, baseURL!, 2, true, "direct", true);
  const [host, guest] = room.pages;
  try {
    const commands = () => guest.evaluate(() => window.trafficProbe.sent.filter(f => f.kind === "command").length);
    const blue = guest.getByRole("button", { name: "b7 Blue Pawn", exact: true });
    const destination = guest.getByRole("button", { name: /^d7 empty/ });
    await blue.dragTo(destination);
    await expect(guest.getByRole("button", { name: "Cancel premove b7 to d7" })).toBeVisible();
    expect(await commands()).toBe(0);
    await expect(host.locator("[data-premove]")).toHaveCount(0);
    await expect(guest.getByTestId("friend-history").locator("li")).toHaveCount(0);
    await host.getByRole("button", { name: "g2 Red Pawn", exact: true }).dragTo(host.getByRole("button", { name: /^g4 empty/ }));
    for (const page of room.pages) {
      await expect(page.getByTestId("friend-history").locator("li")).toHaveCount(4);
      await expect(page.getByRole("button", { name: /^d7 Blue Pawn/ })).toBeVisible();
      await expect(page.locator("[data-premove]")).toHaveCount(0);
    }
    expect(await commands()).toBe(1);
    expect(await exportedHash(guest)).toBe(await exportedHash(host));
    await move(host, "Red");
    await expect(guest.getByTestId("friend-turn")).toContainText("Your turn");
    await guest.getByRole("button", { name: /^b6 Blue Pawn/ }).dragTo(guest.getByRole("button", { name: /^c6 empty/ }));
    await expect(host.getByRole("button", { name: /^c6 Blue Pawn/ })).toBeVisible();
  } finally { await room.close(); }
});

test("a host can anticipate a pawn capture but loses a premove if the piece is taken", async ({ browser, baseURL }) => {
  const room = await openRoom(browser, baseURL!, 4);
  const [host, blue, yellow, green] = room.pages;
  const play = async (page: Page, from: string, to: string) => {
    await expect(page.getByTestId("friend-turn")).toContainText("Your turn");
    await page.getByRole("button", { name: new RegExp("^" + from + " ") }).click();
    await page.getByRole("button", { name: new RegExp("^" + to + " .*legal destination") }).click();
  };
  try {
    await play(host, "d2", "d4");
    await expect(host.getByTestId("friend-turn")).toContainText("Blue to move");
    await host.getByLabel("Rotate board to current player").check();
    await host.getByRole("button", { name: /^d4 Red Pawn/ }).click();
    await host.getByRole("button", { name: "c5 empty, premove destination" }).click();
    await play(blue, "b5", "c5");
    await expect(host.getByRole("button", { name: /^c5 Blue Pawn, queued premove destination/ })).toBeVisible();
    // Blue can target their own threatened pawn for a recapture, then
    // change their mind without disturbing Red's independent premove.
    await blue.getByRole("button", { name: /^b6 Blue Pawn/ }).tap();
    await blue.getByRole("button", { name: /^c5 Blue Pawn, premove destination/ }).tap();
    await blue.getByRole("button", { name: "Cancel premove b6 to c5" }).tap();
    await play(yellow, "j13", "j11");
    await play(green, "m7", "k7");
    await expect(host.getByTestId("friend-history").locator("li").nth(4)).toContainText("Pd4xc5");
    await expect(host.getByTestId("captures-0")).toHaveAccessibleName("Pieces captured by Red: 1");
    await host.getByRole("button", { name: /^c5 Red Pawn/ }).dragTo(host.getByRole("button", { name: /^c6 empty/ }));
    await expect(host.getByRole("button", { name: "Cancel premove c5 to c6" })).toBeVisible();
    await play(blue, "b6", "c5");
    await expect(host.locator(".board-help")).toContainText("Premove cancelled");
    await play(yellow, "i13", "i11");
    await play(green, "m8", "k8");
    await expect(host.getByTestId("friend-turn")).toContainText("Your turn");
    await expect(host.getByTestId("friend-history").locator("li")).toHaveCount(8);
    expect(await exportedHash(blue)).toBe(await exportedHash(host));
  } finally { await room.close(); }
});

test("a relay-only host and guest exchange moves and verify the replay", async ({ browser, baseURL }) => {
  test.skip(process.env.LI4CHESS_LOCAL_TURN !== "1", "Requires a loopback TURN server and the test credential endpoint");
  const room = await openRoom(browser, baseURL!, 2, false, "local-relay");
  try {
    await makeARedPawnMove(room.pages[0]);
    await move(room.pages[1], "Blue");
    for (const page of room.pages) {
      await expect(page.getByTestId("friend-history").locator("li")).toHaveCount(4, { timeout: 20000 });
      const routes = await page.evaluate(() => (window as unknown as { roomRoutes(): Promise<string[]> }).roomRoutes());
      expect(routes).toEqual(["relayed"]);
    }
    expect(room.signal.relayLookups).toBeGreaterThanOrEqual(2);
    expect(await exportedHash(room.pages[0])).toBe(await exportedHash(room.pages[1]));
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

test("unknown room can retry; analytics loads in the room without seeing the invite", async ({ page, context, baseURL }) => {
  await new Signaling().install(context);
  const invite = "#room=li4f1-" + "f".repeat(64);
  // Mirrors what Cloudflare adds to the served page: an inline loader that reads the address at
  // DOMContentLoaded, with its nonce added to the page policy, then scripts from Zaraz and Clarity.
  const nonce = "test-nonce";
  const loader = `window.seen = [];
    document.addEventListener("DOMContentLoaded", () => {
      seen.push(location.href);
      for (const src of ["/cdn-cgi/zaraz/s.js", "https://www.clarity.ms/tag/test"]) {
        const script = document.createElement("script"); script.src = src; document.head.append(script);
      }
    });`;
  await page.route("**/friends/", async route => {
    const response = await route.fetch();
    const html = (await response.text()).replaceAll("'wasm-unsafe-eval'", `'wasm-unsafe-eval' 'nonce-${nonce}'`)
      .replace("</head>", `<script nonce="${nonce}">${loader}</script></head>`);
    await route.fulfill({ response, body: html });
  });
  await page.route("**/cdn-cgi/zaraz/s.js", route => route.fulfill({ contentType: "application/javascript", body: "seen.push('zaraz loaded')" }));
  await page.route("https://www.clarity.ms/tag/test", route => route.fulfill({ contentType: "application/javascript", body: "seen.push('clarity loaded'); addEventListener('popstate', () => seen.push(location.href))" }));
  await page.route("**/cdn-cgi/zaraz/t", route => route.fulfill({ status: 204 }));
  await page.route("https://k.clarity.ms/collect", route => route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*" } }));
  const requests: string[] = [];
  page.on("request", r => requests.push(r.url() + (r.postData() ?? "")));

  await page.goto(baseURL + "friends/" + invite);
  await page.getByRole("button", { name: "Join room" }).click();
  await expect(page.getByText(/Host unavailable|connect. Retry/i).first()).toBeVisible();
  await page.getByRole("button", { name: "Retry connection" }).click();
  expect(new URL(page.url()).hash).toBe("");

  const seen = () => page.evaluate(() => (window as Window & { seen?: string[] }).seen ?? []);
  await expect.poll(seen).toEqual(expect.arrayContaining(["zaraz loaded", "clarity loaded"]));
  expect(await page.evaluate(async () => Promise.all(["/cdn-cgi/zaraz/t", "https://k.clarity.ms/collect"]
    .map(url => fetch(url, { method: "POST", body: "x" }).then(() => true, () => false))))).toEqual([true, true]);
  // Another invite opened in this tab changes only the hash, without a new page load.
  await page.evaluate(hash => { location.hash = hash; }, invite);
  await expect.poll(() => new URL(page.url()).hash).toBe("");
  const addresses = (await seen()).filter(entry => entry.startsWith("http"));
  expect(addresses.length).toBeGreaterThan(1);
  expect([...new Set(addresses)]).toEqual([baseURL + "friends/"]);
  expect(requests.every(request => !request.includes("li4f1-"))).toBe(true);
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
  const room = await openRoom(browser, baseURL!, 4, false, "cloud");
  try {
    await makeARedPawnMove(room.pages[0]); await move(room.pages[1], "Blue");
    await move(room.pages[2], "Yellow"); await move(room.pages[3], "Green");
    for (const page of room.pages) await expect(page.getByTestId("friend-history").locator("li")).toHaveCount(4);
    expect(new Set(await Promise.all(room.pages.map(exportedHash))).size).toBe(1);
    const routes = await room.pages[0].evaluate(() => (window as Window & { roomRoutes?: () => Promise<string[]> }).roomRoutes?.() ?? []);
    expect(routes).toHaveLength(3);
    if (process.env.LI4CHESS_RELAY_ONLY === "1") expect(routes).toEqual(["relayed", "relayed", "relayed"]);
    else expect(routes.every(route => route === "direct" || route === "relayed")).toBe(true);
    console.log("PeerJS Cloud selected paths on the test machine:", routes.join(", "));
  } finally { await room.close(); }
});
