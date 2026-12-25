import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.PORT ?? 3108);

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  workers: 3,
  timeout: 30_000,
  reporter: "line",
  use: { baseURL: `http://localhost:${port}`, actionTimeout: 8_000, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "phone", use: { ...devices["Pixel 7"], viewport: { width: 360, height: 740 } } },
  ],
  // Tests use a throwaway in-memory database, never the one in .data
  webServer: {
    command: `npx next start -p ${port}`,
    port,
    reuseExistingServer: false,
    env: { WEARWISE_DATA_DIR: "memory", DATABASE_URL: "", SMTP_URL: "", APP_URL: `http://localhost:${port}` },
  },
});
