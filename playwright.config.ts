import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "frontend/tests",
  workers: 1,
  retries: 0,
  timeout: 30000,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:8799",
    viewport: { width: 1440, height: 1050 },
    reducedMotion: "reduce",
    launchOptions: { chromiumSandbox: process.env.GITHUB_ACTIONS !== "true" },
  },
  webServer: {
    command: "python3 scripts/stack.py",
    url: "http://127.0.0.1:8799/api/health",
    timeout: 90000,
    reuseExistingServer: false,
    gracefulShutdown: { signal: "SIGTERM", timeout: 20000 },
  },
});
