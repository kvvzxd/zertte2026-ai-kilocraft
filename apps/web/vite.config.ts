import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      strategies: 'injectManifest', // custom SW: push + notificationclick + share target later
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'prompt', // W1: never silently swap versions mid-demo
      injectRegister: false,
      manifest: {
        id: '/',
        name: 'SaqBol — будь начеку',
        short_name: 'SaqBol',
        description: 'Тренажёр, который учит распознавать мошенников',
        lang: 'ru',
        start_url: '/home', // '/' is the public landing in a browser; /home sends guests there too

        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#F4FAFF',
        // W4: Android "Share → SaqBol" from an SMS opens the checker with the text filled in.
        share_target: { action: '/check', method: 'GET', params: { title: 'title', text: 'text', url: 'url' } },
        theme_color: '#0EA5E9',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
      },
      devOptions: { enabled: false },
    }),
  ],
  server: {
    // WEB_PORT / API_URL let a second dev stack run next to the default one.
    port: Number(process.env.WEB_PORT ?? 5173),
    strictPort: true,
    proxy: { '/api': { target: process.env.API_URL ?? 'http://127.0.0.1:3000', changeOrigin: false } },
  },
  build: { target: 'es2022', sourcemap: true },
});
