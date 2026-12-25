import { runCpuJob } from "./cpuJob.js";
import { browserAdviser } from "@li4chess/tetrarch-engine/browser";
import type { AdvisorySearch } from "@li4chess/tetrarch-engine/hybrid";
import type { EngineMessage } from "./engineLoader.js";

let adviser: AdvisorySearch | undefined;

// One fresh Worker per request. terminate() interrupts synchronous computation;
// a cancellation message queued behind the search would not.
self.onmessage = (event: MessageEvent<unknown>) => {
  const engine = event.data as EngineMessage | null;
  if (engine?.type === "engine") {
    // A rejected adviser takes the ordinary native path, which records the reason.
    adviser = "assets" in engine ? browserAdviser(engine.assets)
      : { search: () => Promise.reject(new Error(engine.unavailable)) };
    return;
  }
  void runCpuJob(event.data, message => self.postMessage(message), adviser)
    .then(response => self.postMessage(response))
    .catch(error => { setTimeout(() => { throw error; }, 0); });
};
