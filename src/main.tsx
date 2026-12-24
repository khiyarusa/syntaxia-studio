import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/vazirmatn/400.css';
import '@fontsource/vazirmatn/500.css';
import '@fontsource/vazirmatn/600.css';
import '@fontsource/vazirmatn/700.css';
import '@fontsource/ibm-plex-sans-arabic/400.css';
import '@fontsource/ibm-plex-sans-arabic/600.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/600.css';
import './styles/tokens.css';
import './styles/app.css';
import './styles/v5.css';
import './v6/kit.css';
import './v7/v7.css';
import { App } from './App';
import { I18nProvider } from './i18n/I18nProvider';
import { initTheme } from './design/theme';
import { initHighContrast } from './design/contrastMode';
import { initMotion } from './v6/motion';
import { initQuality } from './v7/quality';

initTheme();
initHighContrast();
initMotion();
initQuality();

const container = document.getElementById('root');
if (!container) {
  throw new Error('Root element #root was not found');
}

// Internal token/component sheets, lazy-loaded only for ?kit=1 / ?v7kit=1.
const KitPage = lazy(() => import('./v6/KitPage'));
const V7KitPage = lazy(() => import('./v7/V7KitPage'));
const params = new URLSearchParams(window.location.search);
const showKit = params.get('kit') === '1';
const showV7Kit = params.get('v7kit') === '1';

createRoot(container).render(
  <StrictMode>
    <I18nProvider>
      {showKit ? (
        <Suspense fallback={<p className="v5-sr-only" role="status">Loading…</p>}>
          <KitPage />
        </Suspense>
      ) : showV7Kit ? (
        <Suspense fallback={<p className="v5-sr-only" role="status">Loading…</p>}>
          <V7KitPage />
        </Suspense>
      ) : (
        <App />
      )}
    </I18nProvider>
  </StrictMode>,
);
