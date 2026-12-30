import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'
import { execSync } from 'node:child_process'
import { serviceWorker } from './vite/service-worker-plugin.ts'

// Without the API (dev) the footer pill has nothing to show but "dev". The checkout's own commit is what a developer
// looking at the page wants to see; CI sets VITE_APP_REVISION explicitly and that wins.
if (!process.env.VITE_APP_REVISION) {
  try {
    process.env.VITE_APP_REVISION = execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim()
  } catch {
    /* not a git checkout: leave it unset */
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), serviceWorker()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
})
