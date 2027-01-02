import { defineConfig } from '@playwright/test';
import { fakeVoice } from './tests/support/voice.mjs';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  workers: 1,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  webServer: { command: 'node tests/support/server.mjs', url: 'http://127.0.0.1:8124/app', reuseExistingServer: false },
  use: {
    baseURL: 'http://127.0.0.1:8124',
    viewport: { width: 390, height: 844 },
    permissions: ['microphone'],
    launchOptions: {
      ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}),
      args: [
        '--use-fake-device-for-media-stream',
        `--use-file-for-fake-audio-capture=${fakeVoice()}`,
        '--use-fake-ui-for-media-stream',
        '--autoplay-policy=no-user-gesture-required',
      ],
    },
  },
});
