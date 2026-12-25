import runtime from "../runtime/manifest.json";
import vendor from "../vendor/tetrarch/manifest.json";

/** Verified engine files. A page can fetch them once and copy them to each search Worker. */
export interface EngineAssets { readonly wasm: Uint8Array; readonly params: Uint8Array; readonly net: Uint8Array }

async function asset(url: URL, hash: string): Promise<Uint8Array> {
  const response = await fetch(url);
  if (!response.ok) throw new Error("engine-asset-unavailable");
  const buffer = await response.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  const actual = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2,"0")).join("");
  if (actual !== hash) throw new Error("engine-asset-integrity");
  return new Uint8Array(buffer);
}

/** No C code runs here, so this is safe on the UI thread. */
export async function loadEngineAssets(): Promise<EngineAssets> {
  const [wasm, params, net] = await Promise.all([
    asset(new URL("../runtime/tetrarch.wasm", import.meta.url), runtime.hashes["tetrarch.wasm"]),
    asset(new URL("../vendor/tetrarch/params.bin", import.meta.url), vendor.imported.find(f=>f.name==="params.bin")!.sha256),
    asset(new URL("../vendor/tetrarch/net-ffa1.nnue", import.meta.url), vendor.imported.find(f=>f.name==="net-ffa1.nnue")!.sha256),
  ]);
  return { wasm, params, net };
}
