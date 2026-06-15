import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        // Conservative updates: a new service worker WAITS instead of auto-activating.
        // The app is notified via onNeedRefresh (src/main.tsx) and the new version only
        // takes over after all tabs are closed — required for onNeedRefresh to fire and
        // safer given Vaelor's frequent deploys.
        registerType: 'prompt',
        // Registration is performed explicitly in src/main.tsx via virtual:pwa-register,
        // so disable the plugin's automatic injection to avoid double registration.
        injectRegister: false,
        // Precache the icon assets so the installed app shell works offline.
        includeAssets: ['v-logo.png', 'v-logo-1.png', 'icon-192.png', 'icon-512.png', 'icon-maskable.png'],
        manifest: {
          name: 'Vaelor',
          short_name: 'Vaelor',
          description: 'AI Physique Intelligence Platform',
          theme_color: '#000000',
          background_color: '#000000',
          display: 'standalone',
          orientation: 'portrait',
          start_url: '/',
          scope: '/',
          icons: [
            // Generated from the existing V logo (public/v-logo.png), re-cropped
            // and re-centered onto a pure #000000 1024x1024 canvas so the V sits
            // dead-center both horizontally and vertically. icon-192/512 are
            // downscaled "any" icons; icon-maskable adds extra safe-zone padding
            // for Android adaptive icon masking.
            {src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any'},
            {src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any'},
            {src: '/icon-maskable.png', sizes: '1024x1024', type: 'image/png', purpose: 'maskable'},
          ],
        },
        workbox: {
          // App-shell fallback so BrowserRouter client-side routes resolve when the
          // installed PWA is opened offline. Mirrors the Vercel SPA rewrite.
          navigateFallback: '/index.html',
          // Never hijack Firebase auth handler routes or any API-style path with the
          // SPA fallback. Cross-origin Firebase/Google requests are not cached at all
          // (no runtime caching is configured), so authentication is untouched.
          navigateFallbackDenylist: [/^\/__\//, /^\/api\//],
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          // Allow the large vendor chunk to be precached for full offline shell.
          maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
