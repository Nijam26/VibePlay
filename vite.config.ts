import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  /**
   * Relative asset paths, so the same build works at any URL depth — GitHub
   * Pages serves a project site from `/<repo>/`, a user site from `/`, and
   * `npm run preview` from the root. The app uses hash routing, so nothing
   * else needs to know the sub-path.
   */
  base: './',
  server: {
    // Dev server stays on loopback by default. Use `npm run dev -- --host`
    // when you want live-reload from another machine.
    host: '127.0.0.1',
    port: 5173,
  },
  // `vite preview` serves the production build and is the intended way to open
  // the app from another computer. 0.0.0.0 listens on every interface, and Vite
  // then prints a "Network" URL to use from the other machine.
  preview: {
    host: '0.0.0.0',
    port: 4173,
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
})
