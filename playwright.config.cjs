const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests/exhibition',
  workers: 1,
  timeout: 180_000,
  reporter: [
    ['list'],
    ['json', { outputFile: 'test-results/e2e.json' }],
    ['html', { outputFolder: 'test-results/e2e', open: 'never' }],
  ],
  outputDir: 'test-results/e2e-media',
  use: {
    channel: process.env.AFORO_PLAYWRIGHT_CHANNEL || undefined,
    screenshot: 'off',
    video: process.env.CI ? 'off' : 'on',
    trace: process.env.CI ? 'off' : 'on',
    launchOptions: { args: ['--use-fake-ui-for-media-stream'] },
  },
});
