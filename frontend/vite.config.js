import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false, // registered manually in src/main.jsx
      includeAssets: ['icons/favicon.ico', 'icons/chicken-king logo.jpeg', 'icons/apple-touch-icon-180x180.png'],
      manifestFilename: 'manifest.webmanifest',
      manifest: {
        id: '/',
        name: 'Chicken Shop Receivables',
        short_name: 'Receivables',
        description: 'Record customer debts and mark them as paid.',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'any',
        theme_color: '#0f1b3d',
        background_color: '#f4f6fa',
        lang: 'en',
        categories: ['business', 'finance', 'productivity'],
        icons: [
          { src: '/icons/pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: '/icons/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icons/maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // App shell + static assets only. No API responses are ever cached.
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2,webmanifest}'],
        // Only precache the Latin font subsets the UI actually uses.
        globIgnores: ['**/inter-{cyrillic,cyrillic-ext,greek,greek-ext,vietnamese}-*.woff2'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        runtimeCaching: [],
      },
      devOptions: { enabled: false },
    }),
  ],
  server: {
    port: 5173,
    proxy: {
      // In development, forward /api to the local backend.
      '/api': { target: 'http://localhost:4000', changeOrigin: true },
    },
  },
  preview: { port: 4173 },
});
