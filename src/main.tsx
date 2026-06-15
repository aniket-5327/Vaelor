import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import ErrorBoundary from './components/ErrorBoundary.tsx';
import './index.css';

// Register the generated service worker with conservative, prompt-style updates.
// A newly deployed SW is NOT activated immediately — it waits until every tab is
// closed, so an in-progress session is never disrupted mid-use (important given
// Vaelor's frequent deploys). No forced reload or skipWaiting is triggered here.
// No-op during `vite dev` since the SW is only emitted by `vite build`.
registerSW({
  // Fired when a new version has been downloaded and is waiting to take over.
  // Intentionally non-disruptive: we do not call the update/reload function, so
  // the new SW only activates on the next full app restart.
  onNeedRefresh() {
    console.info(
      '[Vaelor PWA] A new version is available and will be applied the next time all tabs are closed.',
    );
  },
  // Fired once the app shell has been cached and is available offline.
  onOfflineReady() {
    console.info('[Vaelor PWA] App is ready to work offline.');
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
