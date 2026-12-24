import { useI18n } from '../i18n/I18nProvider';
import { v5Text } from '../v5/v5Text';
import type { V5Panel } from '../v5/panel';

const ITEMS: Array<{ id: string; key: Parameters<typeof v5Text>[1]; glyph: string; panel: V5Panel }> = [
  { id: 'blocks', key: 'railBlocks', glyph: '▦', panel: { kind: 'allBlocks' } },
  { id: 'words', key: 'railWords', glyph: '✎', panel: { kind: 'advanced', topic: 'palette' } },
  { id: 'try', key: 'railTry', glyph: '▶', panel: { kind: 'run' } },
  { id: 'share', key: 'railShare', glyph: '⇪', panel: { kind: 'advanced', topic: 'native' } },
  { id: 'more', key: 'railMore', glyph: '⋯', panel: { kind: 'advanced' } },
];

/**
 * Slim side rail (plan §3.1): <= 5 icon buttons, logical inline-end edge so
 * it mirrors in RTL (DECISIONS D-0058). Icons never the only label.
 */
export function V7Rail({
  panel,
  setPanel,
  onOpen,
}: {
  panel: V5Panel;
  setPanel: (panel: V5Panel) => void;
  onOpen?: (id: string) => void;
}) {
  const { lang } = useI18n();
  return (
    <nav className="v7-rail" aria-label={v5Text(lang, 'railLabel')} data-v7-rail>
      {ITEMS.map((item) => {
        const label = v5Text(lang, item.key);
        const active =
          (item.id === 'blocks' && panel.kind === 'allBlocks') ||
          (item.id === 'try' && panel.kind === 'run') ||
          (item.id === 'more' && panel.kind === 'advanced' && !panel.topic) ||
          (item.id === 'words' && panel.kind === 'advanced' && panel.topic === 'palette') ||
          (item.id === 'share' && panel.kind === 'advanced' && panel.topic === 'native');
        return (
          <button
            key={item.id}
            type="button"
            className={`v7-rail__item${active ? ' is-active' : ''}`}
            aria-label={label}
            aria-pressed={active}
            title={label}
            data-rail={item.id}
            onClick={() => {
              setPanel(active ? { kind: 'none' } : item.panel);
              onOpen?.(item.id);
            }}
          >
            <span className="v7-rail__glyph" aria-hidden="true">
              {item.glyph}
            </span>
            <span className="v5-sr-only">{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
