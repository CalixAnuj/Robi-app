import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

// Register service worker for offline caching & seamless auto-updates on Android/iOS/Desktop
if (typeof window !== 'undefined') {
  registerSW({
    immediate: true,
    onOfflineReady() {
      // App shell cached for offline launch
    },
  });
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
