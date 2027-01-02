import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: './e2e',
  workers: 1,
  timeout: 100000,
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4191 --strictPort',
    url: 'http://127.0.0.1:4191',
  },
  use: {
    baseURL: 'http://127.0.0.1:4191',
    reducedMotion: 'reduce',
    launchOptions: process.env.CHROMIUM_PATH
      ? { executablePath: process.env.CHROMIUM_PATH, args: ['--disable-gpu', '--no-zygote'] }
      : {},
  },
})
