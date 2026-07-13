import { defineConfig } from '@playwright/test';
const chromiumDisableTranslateArgs = [
  '--disable-translate',
  '--disable-features=Translate,TranslateUI,LanguageDetectionAPI',
];

/**
 * See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig({
  testDir: './tests',
  expect: {
    // Set global assertion timeout to 10 seconds (10,000 ms)
    timeout: 10 * 1000,
  },
  timeout: 140000,
  /* Run tests in files in parallel */
  fullyParallel: false,
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,
  /* Retry on CI only */
  retries: process.env.CI ? 1 : 1,
  /* Opt out of parallel tests on CI. */
  workers: process.env.CI ? 1 : 1,
  /* Reporter to use. See https://playwright.dev/docs/test-reporters */
  reporter: [['html', { open: 'never' }], ['json', { outputFile: 'test-results.json' }], ['list']],
  snapshotPathTemplate: 'snapshots/{arg}{ext}',

  /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  use: {
    /* Base URL to use in actions like `await page.goto('/')`. */
    baseURL: process.env.API_BASE_URL || 'http://localhost:3000',
    screenshot: 'only-on-failure',
    /* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
    trace: 'on-first-retry',
    video: 'on',
    viewport: { width: 1920, height: 1080 },
    testIdAttribute: 'lvn_id',
    headless: true, // Set to false if you want to see the browser during tests
    launchOptions: {
      slowMo: 500, // Delays each action by 500ms (0.5 second)
      args: ['--start-maximized'], // Set the viewport size
    },
    // Emulate locale to match page language (prevents detection)
    locale: 'de-DE',
  },

  /* Configure projects for major browsers */
  projects: [
    {
      name: 'prepare db',
      testMatch: '**/setup/global.setup.ts',
      teardown: 'cleanup',
    },
    {
      name: 'math.kamileon Tests with Chrome',
      testMatch: '**/math.kamileon/*.spec.ts',
      use: {
        browserName: 'chromium',
        launchOptions: {
          args: chromiumDisableTranslateArgs,
        },
      },
    },
    {
      name: 'cleanup',
      testMatch: '/*/global.teardown.ts',
    },
  ],
});
