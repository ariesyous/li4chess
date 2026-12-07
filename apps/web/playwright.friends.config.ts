import { defineConfig } from "@playwright/test";

const base = process.env.LI4CHESS_PREVIEW_BASE === "/" ? "/" : "/li4chess/";
export default defineConfig({
  testDir: "./e2e", testMatch: "friend-rooms.spec.ts", timeout: 60_000, workers: 1,
  outputDir: "../../arena-results/friends-browser",
  use: { baseURL: "http://127.0.0.1:5184" + base, trace: "off" },
  webServer: { command: "npx vite preview --port 5184 --strictPort --host 127.0.0.1 --base " + base,
    url: "http://127.0.0.1:5184" + base, reuseExistingServer: false },
});
