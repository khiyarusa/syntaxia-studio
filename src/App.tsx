import { lazy, Suspense } from 'react';
import type { ProjectBridge } from './bridge/types';
import { useI18n } from './i18n/I18nProvider';
import { V5App } from './v5/V5App';

// The v4 power workspace stays reachable when the stored expert flag is on.
// It loads on demand so the default v5 beginner bundle stays light.
const LegacyApp = lazy(() =>
  import('./LegacyApp').then((mod) => ({ default: mod.LegacyApp })),
);

interface AppProps {
  bridge?: ProjectBridge;
}

export function App({ bridge }: AppProps) {
  const { advanced } = useI18n();
  if (!advanced) return <V5App bridge={bridge} />;
  return (
    <Suspense fallback={<p className="v5-sr-only" role="status">Opening…</p>}>
      <LegacyApp bridge={bridge} />
    </Suspense>
  );
}
