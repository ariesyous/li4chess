import createModule from "../runtime/tetrarch.mjs";
import { ResearchWasm } from "./wasm.js";
import type { EngineAssets } from "./assets.js";
import type { AdvisorySearch } from "./hybrid.js";

/** Instantiate only inside a terminable browser Worker. No C work on the UI thread. */
export function browserAdviser({ wasm, params, net }: EngineAssets): AdvisorySearch {
  let loading: Promise<ResearchWasm> | undefined;
  const prepare = async () => {
    loading ??= (async () => new ResearchWasm(await createModule({ wasmBinary: wasm }), params, net))();
    await loading;
  };
  return { prepare, async search(request) {
    await prepare();
    const engine = await loading!;
    engine.setPosition(request.squares, request.meta);
    return engine.search(request.budget);
  } };
}
