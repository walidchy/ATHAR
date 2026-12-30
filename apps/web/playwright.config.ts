import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "@playwright/test";

/**
 * The tests that open ATHAR in a browser. They start their own API, on an empty database, and the site as
 * it was last built (`npm run build`) in front of it. With E2E_SITE they use a site that already runs;
 * with E2E_CHANNEL (`msedge`, `chrome`) a browser of this computer instead of Playwright's own; with
 * E2E_ARGS more arguments for it, such as `--disable-gpu` to read a hand as a machine without a graphics card does.
 */
const running = process.env.E2E_SITE;
const web = Number(process.env.E2E_WEB_PORT ?? 3010);
const api = Number(process.env.E2E_API_PORT ?? 8010);
const site = running ?? `http://127.0.0.1:${web}`;

const venv = ["Scripts/python.exe", "bin/python"].map((at) => resolve("../../.venv", at)).find(existsSync);
const python = process.env.E2E_PYTHON ?? venv ?? "python";

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  // the tests share one database and the API's own limits on signing in and signing up
  workers: 1,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: {
    baseURL: site,
    channel: process.env.E2E_CHANNEL,
    launchOptions: { args: process.env.E2E_ARGS?.split(" ") ?? [] },
    locale: "en-GB",
    trace: "retain-on-failure",
  },
  webServer: running
    ? undefined
    : [
        {
          command: `"${python}" -m tests.serve ${api} ${site}`,
          cwd: "../api",
          url: `http://127.0.0.1:${api}/api/v1/health`,
          timeout: 90_000,
        },
        {
          command: `npx next start --hostname 127.0.0.1 --port ${web}`,
          url: site,
          env: { ATHAR_API_URL: `http://127.0.0.1:${api}`, ATHAR_SITE_URL: site },
          timeout: 60_000,
        },
      ],
});
