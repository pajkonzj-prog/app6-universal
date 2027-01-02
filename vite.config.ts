import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import pl from './locales/pl/ui.json'

export default defineConfig({
  base: './',
  build: {
    rollupOptions: {
      output: {
        onlyExplicitManualChunks: true,
        manualChunks(id) {
          const locale = id.match(/\/locales\/([^/]+)\/(ui|symbols)\.json$/)
          if (locale) return locale[2] + '-' + locale[1]
          if (!id.includes('/node_modules/milsymbol/')) return
          if (id.includes('/src/iconparts/ground.js')) return 'milsymbol-ground'
          if (id.includes('/src/iconparts/')) return 'milsymbol-icons'
          if (id.includes('/src/lettersidc') || id.includes('/src/numbersidc')) return 'milsymbol-sidc'
          if (id.includes('/src/')) return 'milsymbol-core'
          return 'milsymbol-sidc'
        },
      },
    },
  },
  plugins: [
    react(), tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: pl.brand, short_name: pl.brand,
        start_url: './', scope: './', display: 'standalone',
        theme_color: '#102538', background_color: '#f1f5f9',
        icons: [192, 512].map(size => ({
          src: 'icon-' + size + '.png', sizes: size + 'x' + size, type: 'image/png',
          purpose: 'any maskable',
        })),
      },
      workbox: {
        maximumFileSizeToCacheInBytes: 12 * 1024 * 1024,
        globPatterns: ['**/*.{html,js,css,json,png,webmanifest,txt}'],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
      },
    }),
  ],
})
