import { defineConfig, devices } from '@playwright/test'

/**
 * Playwright config for MATAT portal E2E tests.
 * Before running, create tests/.env.test with:
 *   ADMIN_EMAIL, ADMIN_PASSWORD, CLIENT_EMAIL, CLIENT_PASSWORD, BASE_URL
 */
export default defineConfig({
  testDir: './tests',
  timeout: 30_000,
  expect: { timeout: 8_000 },
  fullyParallel: false,   // sequential — shares auth state
  retries: 1,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],

  use: {
    baseURL: process.env.BASE_URL ?? 'http://localhost:3000',
    locale: 'he-IL',
    timezoneId: 'Asia/Jerusalem',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'off',
  },

  projects: [
    // 1) Setup — log in as admin and client, save storage states
    { name: 'setup', testMatch: '**/setup.spec.ts' },

    // 2) Admin tests — run with admin session
    {
      name: 'admin',
      testMatch: '**/admin-*.spec.ts',
      dependencies: ['setup'],
      use: { storageState: 'tests/.auth/admin.json' },
    },

    // 3) Client portal tests — run with client session
    {
      name: 'client',
      testMatch: '**/client-*.spec.ts',
      dependencies: ['setup'],
      use: { storageState: 'tests/.auth/client.json' },
    },

    // 4) Public / auth tests — no session
    {
      name: 'auth',
      testMatch: '**/auth.spec.ts',
    },
  ],

  // Optionally start dev server before tests
  // webServer: {
  //   command: 'npm run dev',
  //   url: 'http://localhost:3000',
  //   reuseExistingServer: true,
  // },
})
