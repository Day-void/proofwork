import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.PLAYWRIGHT_BASE_URL;

if (!baseURL) {
  throw new Error("Set PLAYWRIGHT_BASE_URL explicitly so browser tests never target a live deployment by accident.");
}

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "**/*.spec.ts",
  // Keep browser journeys sequential so tests do not create avoidable load spikes.
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  use: {
    ...devices["Desktop Chrome"],
    channel: process.env.PLAYWRIGHT_BROWSER_CHANNEL === "chromium" ? "chromium" : "chrome",
    baseURL,
    trace: "retain-on-failure",
  },
});
