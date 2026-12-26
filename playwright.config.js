/* global process */
import { defineConfig, devices } from '@playwright/test'

const PORT = 4173

// Le site construit, dans les moteurs de Chrome, Firefox et Safari, sur ordinateur et téléphone.
// Safari est ici le moteur WebKit sous Linux : proche de l'iPhone, mais pas un iPhone.
export default defineConfig({
  testDir: 'e2e',
  testMatch: '*.e2e.js',
  timeout: 60000,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}/flutecraft/`,
    locale: 'fr-FR',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'Chrome, ordinateur', use: devices['Desktop Chrome'] },
    { name: 'Firefox, ordinateur', use: devices['Desktop Firefox'] },
    { name: 'Safari, ordinateur', use: devices['Desktop Safari'] },
    { name: 'Chrome, téléphone', use: devices['Pixel 7'] },
    { name: 'Safari, téléphone', use: devices['iPhone 14'] },
  ],
  webServer: {
    command: `npm run build && npm run preview -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/flutecraft/`,
    reuseExistingServer: !process.env.CI,
  },
})
