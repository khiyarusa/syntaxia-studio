import { useMemo, useRef, useState, type Dispatch } from 'react';
import type {
  LanguageDefinition,
  ProjectBridge,
  ProjectFile,
} from '../bridge/types';
import { parseBlockList, serializeBlocks, type BlockNode } from '../blocks';
import { validateLanguage } from '../validation';
import type { ProjectAction } from '../state/projectReducer';
import { useI18n } from '../i18n/I18nProvider';
import type { CategoryId } from '../keywordCategories';
import type { V5DialogName } from './panel';
import { V5_FEATURE_ITEMS, V5_GROUPS, type V5FeatureItem } from './model';
import { v5Text, type V5Key } from './v5Text';
import { currentQuality } from '../v7/quality';

// These live in the lazy Advanced chunk so the beginner main bundle stays light.
import { IdentityEditor } from '../components/IdentityEditor';
import { DesignerPanel } from '../components/DesignerPanel';
import { PaletteSidebar } from '../components/PaletteSidebar';
import { GrammarPanel } from '../components/GrammarPanel';
import { GrammarImportPanel } from '../components/GrammarImportPanel';
import { PacksPanel } from '../components/PacksPanel';
import { ParserPanel } from '../components/ParserPanel';
import { PlaygroundPanel } from '../components/PlaygroundPanel';
import { SamplePreview } from '../components/SamplePreview';
import { buildSampleSource } from '../components/SamplePreview';
import { ExpertPanel } from '../components/ExpertPanel';
import { NativePanel } from '../components/NativePanel';
import { WebExportPanel } from '../components/WebExportPanel';
import { VscodePanel } from '../components/VscodePanel';
import { DocsPanel } from '../components/DocsPanel';
import { PackagesPanel } from '../components/PackagesPanel';
import { BlockStudio } from '../components/BlockStudio';

interface V5AdvancedProps {
  bridge: ProjectBridge;
  templates: LanguageDefinition[];
  project: ProjectFile;
  dispatch: Dispatch<ProjectAction>;
  onClose: () => void;
  onOpenDialog: (name: V5DialogName) => void;
  onUseStarter: (templateId: string, tryIt: boolean) => void;
  onSaveCopy: () => void;
  onOpenFile: () => void;
  initialTopic?: string;
}

export default function V5Advanced({
  bridge,
  templates,
  project,
  dispatch,
  onClose,
  onOpenDialog,
  onUseStarter,
  onSaveCopy,
  onOpenFile,
  initialTopic,
}: V5AdvancedProps) {
  const { lang } = useI18n();
  const [active, setActive] = useState<string | null>(initialTopic ?? null);
  const [activeCategory, setActiveCategory] = useState<CategoryId | 'all'>('all');
  const [favorites, setFavorites] = useState<CategoryId[]>([]);
  const [pendingRole, setPendingRole] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const language = project.language;
  const diagnostics = useMemo(() => validateLanguage(language), [language]);

  const groupTitle: Record<(typeof V5_GROUPS)[number], V5Key> = {
    language: 'advancedGroupLanguage',
    code: 'advancedGroupCode',
    share: 'advancedGroupShare',
    extras: 'advancedGroupExtras',
  };

  const openFeature = (item: V5FeatureItem) => {
    if (item.kind === 'dialog') {
      onOpenDialog(item.target as V5DialogName);
      return;
    }
    if (item.kind === 'action') {
      if (item.target === 'saveCopy') onSaveCopy();
      else if (item.target === 'openFile') onOpenFile();
      return;
    }
    setActive(item.target);
  };

  const appendImportedBlocks = (imported: BlockNode[]) => {
    const existing = parseBlockList(project.workspace.blocksJson);
    const merged = [...existing, ...imported];
    let past: unknown[] = [];
    try {
      const parsed = JSON.parse(project.workspace.blockPastJson ?? '[]');
      if (Array.isArray(parsed)) past = parsed;
    } catch {
      past = [];
    }
    dispatch({
      type: 'applyBlockState',
      blocksJson: JSON.stringify(merged),
      blockPastJson: JSON.stringify([...past, existing].slice(-40)),
      blockFutureJson: '[]',
      source: serializeBlocks(language, merged),
    });
  };

  const topic = active ? V5_FEATURE_ITEMS.find((item) => item.target === active) ?? null : null;

  const renderTopic = () => {
    if (!active) return null;
    switch (active) {
      case 'identity':
        return (
          <IdentityEditor
            language={language}
            diagnostics={diagnostics}
            activeCategory={activeCategory}
            onShowAll={() => setActiveCategory('all')}
            pendingFocusRole={pendingRole}
            onRoleFocused={() => setPendingRole(null)}
            onNameChange={(value) => dispatch({ type: 'setName', value })}
            onTaglineChange={(taglineLang, value) =>
              dispatch({ type: 'setTagline', lang: taglineLang, value })
            }
            onKeywordLanguageChange={(value) =>
              dispatch({ type: 'setKeywordLanguage', value })
            }
            onKeywordChange={(role, keywordLang, value) =>
              dispatch({ type: 'setKeyword', role, lang: keywordLang, value })
            }
            headingRef={headingRef}
            showTechnicalIds
          />
        );
      case 'designer':
        return (
          <DesignerPanel
            language={language}
            diagnostics={diagnostics}
            onTypingChange={(value) => dispatch({ type: 'setTyping', value })}
            onSyntaxStyleChange={(value) => dispatch({ type: 'setSyntaxStyle', value })}
            onOperatorChange={(operator, value) =>
              dispatch({ type: 'setOperator', operator, value })
            }
            onFeatureChange={(feature, value) =>
              dispatch({ type: 'setFeature', feature, value })
            }
            onTypesChange={(types) => dispatch({ type: 'setTypeDefinitions', types })}
            advanced
          />
        );
      case 'palette':
        return (
          <PaletteSidebar
            language={language}
            activeCategory={activeCategory}
            onSelectCategory={(category) => {
              setActiveCategory(category);
              setPendingRole(null);
            }}
            favorites={favorites}
            onToggleFavorite={(categoryId) =>
              setFavorites((current) =>
                current.includes(categoryId)
                  ? current.filter((item) => item !== categoryId)
                  : [...current, categoryId],
              )
            }
            onFocusRole={(role) => {
              setPendingRole(role);
              setActive('identity');
            }}
          />
        );
      case 'grammar':
        return (
          <div className="v5-topic-stack">
            <GrammarPanel
              language={language}
              onGrammarChange={(patch) => dispatch({ type: 'setGrammar', patch })}
            />
            <GrammarImportPanel onImport={appendImportedBlocks} />
          </div>
        );
      case 'packs':
        return (
          <PacksPanel
            language={language}
            onPackChange={(pack, value) => dispatch({ type: 'setPack', pack, value })}
          />
        );
      case 'starters':
        return (
          <section className="card v5-starters-panel" aria-label={v5Text(lang, 'starterPick')}>
            <h2>{v5Text(lang, 'starterPick')}</h2>
            <div className="v5-starters-list">
              {templates.map((template) => (
                <div className="v5-starter-row" key={template.id}>
                  <div>
                    <strong>{template.name}</strong>
                    <p>{template.description[lang] || template.description.en}</p>
                  </div>
                  <div className="v5-starter-actions">
                    <button
                      type="button"
                      className="btn btn-secondary btn-small"
                      onClick={() => onUseStarter(template.id, false)}
                    >
                      {v5Text(lang, 'starterStart')}
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-small"
                      onClick={() => onUseStarter(template.id, true)}
                    >
                      {v5Text(lang, 'starterTry')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        );
      case 'blocks':
        return (
          <BlockStudio
            language={language}
            blocksJson={project.workspace.blocksJson}
            blockPastJson={project.workspace.blockPastJson}
            blockFutureJson={project.workspace.blockFutureJson}
            onApply={(payload) =>
              dispatch({
                type: 'applyBlockState',
                blocksJson: payload.blocksJson,
                blockPastJson: payload.blockPastJson,
                blockFutureJson: payload.blockFutureJson,
                source: payload.source,
              })
            }
          />
        );
      case 'parser':
        return (
          <ParserPanel
            bridge={bridge}
            language={language}
            source={project.workspace.playgroundCode}
            rtlCode={project.workspace.rtlCode}
            onSourceChange={(value) => dispatch({ type: 'setPlaygroundCode', value })}
            onRtlCodeChange={(value) => dispatch({ type: 'setRtlCode', value })}
            advanced
          />
        );
      case 'playground':
        return (
          <PlaygroundPanel
            bridge={bridge}
            language={language}
            source={
              project.workspace.playgroundCode ||
              buildSampleSource(language, lang)
            }
            advanced
            onSourceChange={(value) => dispatch({ type: 'setPlaygroundCode', value })}
            onInsertSample={() =>
              dispatch({
                type: 'setPlaygroundCode',
                value: buildSampleSource(language, lang),
              })
            }
          />
        );
      case 'sample':
        return <SamplePreview language={language} />;
      case 'expert':
        return <ExpertPanel project={project} />;
      case 'native':
        return (
          <NativePanel
            bridge={bridge}
            language={language}
            source={project.workspace.playgroundCode}
          />
        );
      case 'web':
        return (
          <WebExportPanel
            bridge={bridge}
            language={language}
            source={project.workspace.playgroundCode}
          />
        );
      case 'vscode':
        return <VscodePanel bridge={bridge} language={language} />;
      case 'docs':
        return <DocsPanel bridge={bridge} language={language} />;
      case 'packages':
        return (
          <PackagesPanel
            bridge={bridge}
            language={language}
            onInsertCode={(code) =>
              dispatch({
                type: 'setPlaygroundCode',
                value: `${code}\n${project.workspace.playgroundCode}`,
              })
            }
          />
        );
      default:
        return null;
    }
  };

  return (
    <div
      className="v5-panel-layer"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="v5-floating v5-advanced-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="v5-advanced-title"
      >
        <div className="v5-panel-head">
          <div>
            <h2 id="v5-advanced-title">{v5Text(lang, 'advancedTitle')}</h2>
            <p className="v5-hint">{v5Text(lang, 'advancedHint')}</p>
            <p className="v5-hint v5-quiet-progress" data-v7-advanced-quality>
              {v5Text(lang, 'qualityNow', {
                tier: v5Text(
                  lang,
                  currentQuality() === 'full'
                    ? 'qualityFull'
                    : currentQuality() === 'light'
                      ? 'qualityLight'
                      : 'qualityMinimal',
                ),
              })}
            </p>
          </div>
          <button
            type="button"
            className="v5-icon-close"
            aria-label={v5Text(lang, 'advancedClose')}
            onClick={onClose}
          >
            ×
          </button>
        </div>

        {active ? (
          <div className="v5-advanced-topic">
            <div className="v5-advanced-topic-head">
              <button
                type="button"
                className="btn btn-secondary btn-small"
                onClick={() => setActive(null)}
              >
                ← {v5Text(lang, 'advancedBack')}
              </button>
              {topic && <h3>{v5Text(lang, topic.label)}</h3>}
            </div>
            <div className="v5-advanced-topic-body">{renderTopic()}</div>
          </div>
        ) : (
          <div className="v5-advanced-groups">
            {V5_GROUPS.map((group) => (
              <section key={group} className="v5-advanced-group" aria-labelledby={`v5-group-${group}`}>
                <h3 id={`v5-group-${group}`}>{v5Text(lang, groupTitle[group])}</h3>
                <div className="v5-advanced-grid">
                  {V5_FEATURE_ITEMS.filter((item) => item.group === group).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className="v5-advanced-item"
                      data-v5-feature={item.id}
                      onClick={() => openFeature(item)}
                    >
                      {v5Text(lang, item.label)}
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
