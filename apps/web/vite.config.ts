import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { readBuildIdentity } from "@li4chess/protocol/node";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";

const friendRoomPrivacy: Plugin = {
  name: "friend-room-privacy",
  apply: "build",
  transformIndexHtml: {
    order: "pre",
    handler(_, context) {
      if (context.path !== "/friends/index.html") return;
      const signaling = "https://0.peerjs.com wss://0.peerjs.com";
      // Browsers enforce both policies. Together they limit game code and data
      // to this origin's assets directory on either supported Pages base path.
      const assets = "https://*:*%BASE_URL%assets/ http://*:*%BASE_URL%assets/";
      const policies = [
        `default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self' ${signaling}; style-src 'self' 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; form-action 'none'`,
        `script-src ${assets} 'wasm-unsafe-eval'; worker-src ${assets}; connect-src ${assets} ${signaling}`,
      ];
      return policies.map(content => ({
        tag: "meta", attrs: { "http-equiv": "Content-Security-Policy", content }, injectTo: "head-prepend" as const,
      }));
    },
  },
};

export default defineConfig(({ command, mode }) => ({
  define: { __FRIEND_ROOMS__: JSON.stringify(mode !== "workers"), __MULTIPLAYER__: JSON.stringify(mode === "workers" && JSON.parse(readFileSync(new URL("../worker/.generated/build.json", import.meta.url), "utf8")).multiplayer === true), __ENGINE_BUILD__: JSON.stringify(mode === "workers"
    ? JSON.parse(readFileSync(new URL("../worker/.generated/build.json", import.meta.url), "utf8")).producer
    : readBuildIdentity(fileURLToPath(new URL("../..",import.meta.url)),command === "serve")) },
  plugins: [react(), friendRoomPrivacy],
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
        "about/index.html",
        "privacy/index.html",
        ...(mode === "workers" ? [] : ["friends/index.html"]),
      ].map(path => [path === "index.html" ? "index" : path, fileURLToPath(new URL(path, import.meta.url))])),
    },
  },
}));
