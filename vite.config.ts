import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { readFileSync } from 'fs';
import {defineConfig} from 'vite';

const pkg = JSON.parse(readFileSync(path.resolve(__dirname, 'package.json'), 'utf-8'));

export default defineConfig(({ command }) => {
  const isProdBuild = command === 'build';
  return {
    plugins: [
      react(),
      tailwindcss(),
    ],
    // Strip all console output + debugger from production bundles only.
    // Dev/preview (command === 'serve') keep logs for debugging.
    esbuild: {
      drop: isProdBuild ? ['console', 'debugger'] : [],
    },
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
    },
    build: {
      rollupOptions: {
        output: {
          // Split large, rarely-changing vendors into their own cacheable
          // chunks so app-code updates don't invalidate them.
          //
          // Firebase — split by product so a patch to one doesn't invalidate the
          // others' cache. firestore genuinely stays off the critical path now
          // because nothing in src/ statically imports firebase/firestore
          // anymore (see firebase.ts's ensureFirestoreReady) — every consumer,
          // including usageLimits.ts, goes through that shared dynamic import.
          // A single stray static `import ... from "firebase/firestore"`
          // anywhere is enough to drag this whole chunk back onto Vite's
          // modulepreload list, so if firebase-firestore ever reappears in
          // index.html's <link rel="modulepreload">, grep src/ for that import
          // specifier first.
          manualChunks(id: string) {
            if (!id.includes('node_modules')) return;

            if (id.includes('firebase/firestore') || id.includes('@firebase/firestore')) return 'firebase-firestore';
            if (id.includes('firebase/auth') || id.includes('@firebase/auth')) return 'firebase-auth';
            if (id.includes('firebase') || id.includes('@firebase')) return 'firebase-core';

            // Motion — critical-path, used by the always-mounted app shell.
            if (id.includes('/motion/') || id.includes('framer-motion')) return 'motion';

            // Barcode scanner — large, single-feature. Named explicitly instead
            // of falling into Rollup's generic shared-chunk bucket. Already
            // dynamic-imported on scan-open (see ProgressScreen.tsx), not
            // screen-open, so this chunk never touches the critical path.
            if (id.includes('html5-qrcode')) return 'qrscanner';
          },
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify — file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
