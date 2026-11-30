import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { define } from './build-info.mjs'

// https://vitejs.dev/config/
export default defineConfig({
    base: './',
    define,
    plugins: [
        react(),
    ],
    server: {
        port: 8080
    }
})
