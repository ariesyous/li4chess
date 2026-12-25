declare global {
  interface Window {
    clarity?: (command: "event", event: string) => void;
    zaraz?: { track?: (event: string) => unknown };
  }
}

type SiteEvent = "li4chess_game_started" | "li4chess_first_legal_move" | "li4chess_friends_clicked" | "li4chess_friend_game_started";

function send(report: () => unknown): boolean {
  try {
    const pending = report();
    // zaraz.track returns a promise; a rejected upload must not surface as an unhandled error.
    if (pending instanceof Promise) pending.catch(() => undefined);
    return true;
  } catch {
    return false;
  }
}

/**
 * Reports a named event with no other data. Cloudflare Zaraz injects both
 * clients on the public site: Clarity directly, and Google Analytics 4 through
 * `zaraz.track`, which the GA4 tool's automatic Events action forwards.
 * Play must work without either. Returns whether any client accepted it.
 */
export function trackEvent(event: SiteEvent, target: Window = window): boolean {
  const clarity = target.clarity;
  const track = target.zaraz?.track;
  const toClarity = typeof clarity === "function" && send(() => clarity("event", event));
  const toAnalytics = typeof track === "function" && send(() => track.call(target.zaraz, event));
  return toClarity || toAnalytics;
}
