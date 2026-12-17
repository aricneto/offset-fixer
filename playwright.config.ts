import { defineConfig } from "@playwright/test";

// Run against the compiled app beneath a repository path, like GitHub Pages.
const baseURL = "http://127.0.0.1:4274/offset-fixer/";
export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  use: {
    baseURL,
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  globalSetup: "./tests/server.ts",
});
