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
import { App } from './App';
import { I18nProvider } from './i18n/I18nProvider';
import { initTheme } from './design/theme';
import { initHighContrast } from './design/contrastMode';
import { initMotion } from './v6/motion';

initTheme();
initHighContrast();
initMotion();

const container = document.getElementById('root');
if (!container) {
  throw new Error('Root element #root was not found');
}

// Internal token/component sheet, lazy-loaded only for ?kit=1 (never in first paint).
const KitPage = lazy(() => import('./v6/KitPage'));
const showKit = new URLSearchParams(window.location.search).get('kit') === '1';

createRoot(container).render(
  <StrictMode>
    <I18nProvider>
      {showKit ? (
        <Suspense fallback={<p className="v5-sr-only" role="status">Loading…</p>}>
          <KitPage />
        </Suspense>
      ) : (
        <App />
      )}
    </I18nProvider>
  </StrictMode>,
);
