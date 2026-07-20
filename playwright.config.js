import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

// This environment ships a pinned Chromium at a fixed path; CI (and other machines) instead rely on
// Playwright's own managed browser installed via `npx playwright install chromium`. Only pin the
// executable when that fixed build is actually present, otherwise fall back to the managed default.
const pinnedChromium = '/opt/pw-browsers/chromium';
const launchOptions = existsSync(pinnedChromium) ? { executablePath: pinnedChromium } : {};

export default defineConfig({
  testDir: './tests/e2e',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    viewport: { width: 1280, height: 800 },
    launchOptions,
  },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 4173',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: false,
  },
});
