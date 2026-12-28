import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// base and outDir must match: Render publishes dist/, so the files in
// dist/market-congress/ are served at /market-congress/.
export default defineConfig({
  base: '/market-congress/',
  // Each page has its own HTML file, because sdanish.com's rewrite rule maps paths to files.
  build: { outDir: 'dist/market-congress', rolldownOptions: { input: ['index.html', 'portfolio/index.html'] } },
  plugins: [react()],
})
