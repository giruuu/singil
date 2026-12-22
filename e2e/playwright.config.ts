import { chromium, defineConfig } from "@playwright/test";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

const port = process.env.E2E_PORT || "4173";
const baseURL = `http://127.0.0.1:${port}`;
function installedBrowser() {
  const managed = chromium.executablePath();
  if (managed && existsSync(managed)) return undefined;
  const cache = process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, "ms-playwright");
  if (!cache || !existsSync(cache)) return;
  const builds = readdirSync(cache).sort((a, b) => b.localeCompare(a, "en", { numeric: true }));
  for (const build of builds) {
    if (!/^chromium(_headless_shell)?-\d+$/.test(build)) continue;
    const path = join(cache, build, build.startsWith("chromium-")
      ? "chrome-win64/chrome.exe" : "chrome-headless-shell-win64/chrome-headless-shell.exe");
    if (existsSync(path)) return path;
  }
}

export default defineConfig({
  retries: 0,
  use: {
    baseURL,
    viewport: { width: 390, height: 844 },
    timezoneId: "Asia/Manila",
    // Tests see finished screens. The motion test turns animation back on.
    contextOptions: { reducedMotion: "reduce" },
    launchOptions: { executablePath: installedBrowser() },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: `npm run dev -- --host 127.0.0.1 --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 30_000,
  },
});
