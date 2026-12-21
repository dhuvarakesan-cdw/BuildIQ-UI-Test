import { defineConfig, devices } from '@playwright/test';

const frontendURL = 'http://127.0.0.1:4173';

export default defineConfig({
  testDir: './tests',
  workers: 1,
  fullyParallel: false,
  retries: 0,
  use: {
    baseURL: frontendURL,
    headless: true,
    trace: 'on',
    screenshot: 'on',
    video: 'on',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: '([ -x node_modules/.bin/vite ] || npm ci) && npm run dev -- --host 127.0.0.1 --port 4173 --strictPort',
      cwd: '../frontend',
      url: frontendURL,
      reuseExistingServer: false,
      timeout: 180000,
    },
  ],
});
