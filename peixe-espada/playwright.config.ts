import { defineConfig } from '@playwright/test'

export default defineConfig({ testDir: 'e2e', timeout: 60_000, workers: process.env.CI ? 1 : 3, fullyParallel: true, reporter: 'list', use: { actionTimeout: 10_000 } })
