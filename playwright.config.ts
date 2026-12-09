import { defineConfig, devices } from "@playwright/test";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const baseURL = "http://127.0.0.1:4173" + basePath + "/";

export default defineConfig({
  testDir: "./tests",
  use: { baseURL, ...devices["Desktop Chrome"], launchOptions: { args: ["--use-fake-device-for-media-stream"] } },
  webServer: {
    command: "python3 -m http.server 4173 --bind 127.0.0.1 --directory " + (basePath ? "preview" : "out"),
    url: baseURL,
    reuseExistingServer: !process.env.CI,
  },
});
