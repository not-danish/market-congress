import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// base and outDir must match: Render publishes dist/, so the files in
// dist/market-congress/ are served at /market-congress/.
export default defineConfig({
  base: '/market-congress/',
  build: { outDir: 'dist/market-congress' },
  plugins: [react()],
})
