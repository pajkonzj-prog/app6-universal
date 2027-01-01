import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import pl from './locales/pl/ui.json'

export default defineConfig({
  base: './',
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
        globPatterns: ['**/*.{html,js,css,json,png,webmanifest}'],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
      },
    }),
  ],
})
