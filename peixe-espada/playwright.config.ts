import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  timeout: process.env.CI ? 90_000 : 30_000,
  workers: process.env.CI ? 1 : 3,
  fullyParallel: true,
  reporter: 'list'
})
