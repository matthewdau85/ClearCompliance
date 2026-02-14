/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { readFileSync } from 'fs';
var rootPkg = JSON.parse(readFileSync(path.resolve(__dirname, '../../package.json'), 'utf-8'));
// https://vitejs.dev/config/
export default defineConfig({
    base: process.env.VITE_BASE_PATH || '/',
    plugins: [react()],
    define: {
        __APP_VERSION__: JSON.stringify(rootPkg.version || '0.0.0'),
    },
    resolve: {
        alias: {
            '@': path.resolve(__dirname, './src'),
        },
    },
    server: {
        port: 5173,
        proxy: {
            '/api': {
                target: 'http://localhost:3000',
                changeOrigin: true,
            },
        },
    },
    test: {
        environment: 'jsdom',
        setupFiles: './vitest.setup.ts',
        exclude: ['**/e2e/**', '**/node_modules/**'],
    },
});
