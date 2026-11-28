import { defineConfig } from '@playwright/test';

export default defineConfig({
    testDir: './tests/e2e',
    timeout: 30_000,
    workers: 1,
    use: {
        baseURL: process.env.BASE_URL ?? 'http://localhost:8081',
        viewport: { width: 1024, height: 640 },
        headless: true,
    },
    reporter: 'list',
});
