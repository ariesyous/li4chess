declare global {
  interface Window {
    clarity?: (command: "event", event: string) => void;
  }
}

type FirstMoveEvent = "li4chess_game_started" | "li4chess_first_legal_move";

export function trackFirstMoveEvent(event: FirstMoveEvent): boolean {
  // Zaraz supplies Clarity on the public site. Local play must work without it.
  try {
    if (typeof window.clarity !== "function") return false;
    window.clarity("event", event);
    return true;
  } catch {
    return false;
  }
}
