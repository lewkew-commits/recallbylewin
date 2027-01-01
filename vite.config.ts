import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// PREVIEW=1 builds a relative-path copy without service worker (for the private claude.ai preview).
const preview = process.env.PREVIEW === '1'

// In the preview copy, fonts come from Google Fonts instead of bundled files.
const googleFonts = {
  name: 'google-fonts',
  transformIndexHtml: (html: string) =>
    html.replace('</head>', '    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Geist+Mono:wght@400&display=swap" />\n  </head>'),
}

export default defineConfig({
  base: preview ? './' : '/',
  build: preview ? { outDir: 'dist-preview' } : {},
  worker: { format: 'es' },
  plugins: [
    react(),
    preview && googleFonts,
    !preview && VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      workbox: {
        // Python (Pyodide) is versioned and never changes: keep it after the first download, also for offline use
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/cdn\.jsdelivr\.net\/pyodide\//,
            handler: 'CacheFirst',
            options: { cacheName: 'python', expiration: { maxEntries: 60 }, cacheableResponse: { statuses: [200] } },
          },
          { urlPattern: /\.whl$/, handler: 'CacheFirst', options: { cacheName: 'python' } },
        ],
      },
      manifest: {
        name: 'recall. by lewin',
        short_name: 'recall.',
        description: 'Spaced Repetition und Prüfungssimulation für IB, Leadership und Machine Learning.',
        lang: 'de',
        theme_color: '#0A0A0A',
        background_color: '#0A0A0A',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})
