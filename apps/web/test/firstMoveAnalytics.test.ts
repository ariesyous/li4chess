import { expect, it } from "vitest";
import { trackFirstMoveEvent } from "../src/game/firstMoveAnalytics.js";

function target(clients: Partial<Pick<Window, "clarity" | "zaraz">> = {}) {
  return clients as Window;
}

it("reports nothing when no analytics client is present", () => {
  expect(trackFirstMoveEvent("li4chess_game_started", target())).toBe(false);
  expect(trackFirstMoveEvent("li4chess_game_started", target({ zaraz: {} }))).toBe(false);
});

it("sends the event name to Clarity and to Google Analytics through Zaraz", () => {
  const clarityCalls: string[][] = [];
  const trackCalls: string[] = [];
  const zaraz = { track(this: unknown, event: string) { expect(this).toBe(zaraz); trackCalls.push(event); return Promise.resolve(); } };
  const window = target({ clarity: (...args: [string, string]) => { clarityCalls.push(args); }, zaraz });
  expect(trackFirstMoveEvent("li4chess_first_legal_move", window)).toBe(true);
  expect(clarityCalls).toEqual([["event", "li4chess_first_legal_move"]]);
  expect(trackCalls).toEqual(["li4chess_first_legal_move"]);
});

it("keeps reporting when only one client is available or the other fails", async () => {
  const trackCalls: string[] = [];
  const failingClarity = target({ clarity: () => { throw new Error("blocked"); }, zaraz: { track: event => { trackCalls.push(event); } } });
  expect(trackFirstMoveEvent("li4chess_game_started", failingClarity)).toBe(true);
  expect(trackCalls).toEqual(["li4chess_game_started"]);

  const rejected = target({ zaraz: { track: () => Promise.reject(new Error("offline")) } });
  expect(trackFirstMoveEvent("li4chess_game_started", rejected)).toBe(true);
  await new Promise(resolve => setTimeout(resolve, 0));

  const throwing = target({ clarity: () => { throw new Error("blocked"); }, zaraz: { track: () => { throw new Error("blocked"); } } });
  expect(trackFirstMoveEvent("li4chess_game_started", throwing)).toBe(false);
});
