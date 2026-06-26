import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Capacitor core configuration (Milestone M1).
 *
 * This only configures Capacitor against the existing Vite build — no native
 * platform is added yet. The Android project (`android/`) is generated in M2.
 *
 * - webDir: Vite's production output directory (must match `vite build`).
 * - server.androidScheme: serve the WebView from `https://localhost` so the origin
 *   is a secure context (required later for getUserMedia/camera and Firebase). This
 *   is declarative config only; it has no effect until the Android platform exists (M2).
 */
const config: CapacitorConfig = {
  appId: 'com.vaelor.app',
  appName: 'Vaelor',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
