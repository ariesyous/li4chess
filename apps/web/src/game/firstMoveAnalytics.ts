declare global {
  interface Window {
    clarity?: (command: "event", event: string) => void;
    zaraz?: { track?: (event: string) => unknown };
  }
}

type FirstMoveEvent = "li4chess_game_started" | "li4chess_first_legal_move";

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
 * Reports a first-move funnel event by name only. Cloudflare Zaraz injects both
 * clients on the public site: Clarity directly, and Google Analytics 4 through
 * `zaraz.track`, which the GA4 tool's automatic Events action forwards.
 * Local play must work without either. Returns whether any client accepted it.
 */
export function trackFirstMoveEvent(event: FirstMoveEvent, target: Window = window): boolean {
  const clarity = target.clarity;
  const track = target.zaraz?.track;
  const toClarity = typeof clarity === "function" && send(() => clarity("event", event));
  const toAnalytics = typeof track === "function" && send(() => track.call(target.zaraz, event));
  return toClarity || toAnalytics;
}
