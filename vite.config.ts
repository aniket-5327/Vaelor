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
          // chunks so app-code updates don't invalidate them. Firebase and
          // motion are in the startup path; markdown rides its lazy legal chunk.
          manualChunks(id: string) {
            if (!id.includes('node_modules')) return;
            if (id.includes('firebase') || id.includes('@firebase')) return 'firebase';
            if (id.includes('/motion/') || id.includes('framer-motion')) return 'motion';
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
