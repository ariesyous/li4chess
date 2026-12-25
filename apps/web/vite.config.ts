import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { readBuildIdentity } from "@li4chess/protocol/node";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";

// Accept only the provider's browser-scoped Get Credential URL. Keep account
// keys and arbitrary hosts out of both the Pages bundle and its CSP.
function friendTurnUrl(raw: string | undefined): URL | undefined {
  if (!raw?.trim()) return;
  const invalid = () => new Error("FRIEND_TURN_CREDENTIALS_URL must be the HTTPS Metered Get Credential URL with only its credential-scoped apiKey.");
  let url: URL;
  try { url = new URL(raw.trim()); } catch { throw invalid(); }
  if (url.protocol !== "https:" || url.port || url.username || url.password || url.hash ||
      !/^[a-z0-9-]+\.metered\.(?:live|ca)$/.test(url.hostname) ||
      url.pathname !== "/api/v1/turn/credentials" || !url.searchParams.get("apiKey") ||
      [...url.searchParams.keys()].length !== 1) throw invalid();
  return url;
}

function friendRoomPolicy(turnUrl?: URL): Plugin {
  return {
    name: "friend-room-policy",
    apply: "build",
    transformIndexHtml: {
      order: "pre",
      handler(_, context) {
        if (context.path !== "/friends/index.html") return;
        const services = ["https://0.peerjs.com", "wss://0.peerjs.com"];
        if (turnUrl) services.push(turnUrl.origin + turnUrl.pathname);
        // Cloudflare injects Zaraz (GA4 and Clarity) and its RUM beacon into the served page and
        // adds its nonce to script-src. These are the hosts those tools load from and report to.
        const clarity = "https://*.clarity.ms https://c.bing.com";
        const content = [
          "default-src 'none'",
          "script-src 'self' 'wasm-unsafe-eval' https://*.clarity.ms https://static.cloudflareinsights.com",
          "worker-src 'self'",
          `connect-src 'self' ${services.join(" ")} ${clarity} https://cloudflareinsights.com`,
          "style-src 'self' 'unsafe-inline'",
          `img-src 'self' data: ${clarity}`,
          "base-uri 'none'",
          "form-action 'none'",
        ].join("; ");
        return [{
          tag: "meta", attrs: { "http-equiv": "Content-Security-Policy", content }, injectTo: "head-prepend" as const,
        }];
      },
    },
  };
}

export default defineConfig(({ command, mode }) => {
  const worker = mode === "workers"
    ? JSON.parse(readFileSync(new URL("../worker/.generated/build.json", import.meta.url), "utf8"))
    : undefined;
  const turnUrl = worker ? undefined : friendTurnUrl(process.env.FRIEND_TURN_CREDENTIALS_URL);
  return {
    define: {
      __FRIEND_TURN_URL__: JSON.stringify(turnUrl?.href ?? ""),
      __FRIEND_ROOMS__: JSON.stringify(mode !== "workers"),
      __MULTIPLAYER__: JSON.stringify(worker?.multiplayer === true),
      __ENGINE_BUILD__: JSON.stringify(worker ? worker.producer : readBuildIdentity(fileURLToPath(new URL("../..", import.meta.url)), command === "serve")),
    },
    plugins: [react(), friendRoomPolicy(turnUrl)],
    // Local/project-path builds use /li4chess/. Pages supplies its configured base
    // at build time: / for the existing li4chess.org custom domain.
    base: mode === "workers" ? "/" : "/li4chess/",
    build: {
      outDir: mode === "workers" ? "dist-workers" : "dist",
      rollupOptions: {
        input: Object.fromEntries([
          "index.html",
          "learn/how-to-play-four-player-chess/index.html",
          "learn/four-player-chess-strategy/index.html",
          "learn/four-player-chess-board-setup/index.html",
          "learn/play-four-player-chess-against-computer/index.html",
          "learn/four-player-chess-rules/index.html",
          "learn/four-player-chess-teams-vs-free-for-all/index.html",
          "learn/four-player-chess-openings/index.html",
          "learn/four-player-chess-scoring/index.html",
          "learn/history-of-four-player-chess/index.html",
          "about/index.html",
          "privacy/index.html",
          ...(mode === "workers" ? [] : ["friends/index.html"]),
        ].map(path => [path === "index.html" ? "index" : path, fileURLToPath(new URL(path, import.meta.url))])),
      },
    },
  };
});
