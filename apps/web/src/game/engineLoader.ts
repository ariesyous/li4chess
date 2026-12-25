import { loadEngineAssets } from "@li4chess/tetrarch-engine/assets";
import type { EngineAssets } from "@li4chess/tetrarch-engine/assets";

/** First message to a search Worker: verified engine files, or why it must use native search. */
export type EngineMessage = { type: "engine"; version: 1 } & ({ assets: EngineAssets } | { unavailable: string });

/** The first CPU turns wait this long, measured from the start of the download, not per turn. */
export const ENGINE_WAIT_MS = 3000;
export const ENGINE_RETRY_MS = 30_000;

/**
 * Search Workers live for one turn and are terminated at a deadline. A download
 * inside one restarts every turn on a slow connection and never finishes, so the
 * page owns the download and CPU turns use native search until it is ready.
 */
export function createEngineLoader(load: () => Promise<EngineAssets> = loadEngineAssets) {
  let assets: EngineAssets | undefined;
  let pending: Promise<void> | undefined;
  let unavailable = "engine-asset-loading";
  let waitUntil: number | undefined;
  let retryAt = 0;

  function preload(): void {
    const now = Date.now();
    if (assets || pending || now < retryAt) return;
    waitUntil ??= now + ENGINE_WAIT_MS;
    unavailable = "engine-asset-loading";
    pending = load().then(loaded => { assets = loaded; }, error => {
      unavailable = error instanceof Error && error.message ? error.message.slice(0, 199) : "engine-asset-unavailable";
      retryAt = Date.now() + ENGINE_RETRY_MS;
    }).finally(() => { pending = undefined; });
  }

  async function forTurn(): Promise<EngineMessage> {
    preload();
    const left = (waitUntil ?? 0) - Date.now();
    if (pending && left > 0) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      await Promise.race([pending, new Promise(resolve => { timer = setTimeout(resolve, left); })]);
      clearTimeout(timer);
    }
    return assets ? { type: "engine", version: 1, assets } : { type: "engine", version: 1, unavailable };
  }
  return { preload, forTurn };
}

const engine = createEngineLoader();
/** Start early, while a human is choosing a move. Repeated calls share one download. */
export const preloadEngine = engine.preload;
export const engineForTurn = engine.forTurn;
