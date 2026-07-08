import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import ErrorBoundary from './components/ErrorBoundary.tsx';
import { ThemeProvider } from './context/ThemeContext.tsx';
import './index.css';

// Pause always-on ambient CSS animations while the app is backgrounded.
// Runs once, outside React (no render cost); paired with CSS in index.css.
const syncAppVisibility = () => {
  document.documentElement.dataset.appHidden = document.hidden ? 'true' : 'false';
};
syncAppVisibility();
document.addEventListener('visibilitychange', syncAppVisibility);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <ThemeProvider>
        <App />
      </ThemeProvider>
    </ErrorBoundary>
  </StrictMode>,
);
