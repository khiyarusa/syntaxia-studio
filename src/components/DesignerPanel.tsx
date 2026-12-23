import type {
  Diagnostic,
  FeatureKey,
  LanguageDefinition,
  OperatorKey,
  SyntaxStyle,
  TypeDefinitions,
  TypingMode,
} from '../bridge/types';
import {
  FEATURE_KEYS,
  OPERATOR_KEYS,
  TYPING_MODES,
} from '../bridge/types';
import { useI18n } from '../i18n/I18nProvider';
import { HelpTip } from './HelpTip';
import type { MessageKey } from '../i18n/translations';
import { CheckIcon } from './Icons';
import { TypesEditor } from './TypesEditor';

interface DesignerPanelProps {
  language: LanguageDefinition;
  diagnostics: Diagnostic[];
  onTypingChange: (value: TypingMode) => void;
  onSyntaxStyleChange: (value: SyntaxStyle) => void;
  onOperatorChange: (operator: OperatorKey, value: boolean) => void;
  onFeatureChange: (feature: FeatureKey, value: boolean) => void;
  onTypesChange: (types: TypeDefinitions) => void;
  advanced?: boolean;
}

const OPERATOR_SAMPLES: Record<OperatorKey, string> = {
  arithmetic: '+  −  ×  ÷  %',
  comparison: '==  !=  <  >  <=  >=',
  logical: 'and  or  not',
  assignment: '=',
};

export function DesignerPanel({
  language,
  diagnostics,
  onTypingChange,
  onSyntaxStyleChange,
  onOperatorChange,
  onFeatureChange,
  onTypesChange,
  advanced = false,
}: DesignerPanelProps) {
  const { t } = useI18n();
  const typingIndex = Math.max(0, TYPING_MODES.indexOf(language.typing));
  const warningPaths = new Set(
    diagnostics
      .filter((diagnostic) => diagnostic.severity === 'warning')
      .map((diagnostic) => diagnostic.path),
  );

  if (!advanced) {
    return (
      <section className="card designer-card designer-card--simple" aria-labelledby="designer-title">
        <div className="card-heading">
          <h2 id="designer-title">{t('designerTitle')}</h2>
          <p>{t('designerIntro')}</p>
        </div>
        <fieldset className="field field-fieldset designer-section">
          <legend className="designer-section__title">{t('layoutLabel')}</legend>
          <div className="segmented">
            {(['indentation', 'braces'] as const).map((style) => (
              <label
                key={style}
                className={`segmented__option ${
                  language.syntaxStyle === style ? 'is-selected' : ''
                }`}
                title={t('tip_syntaxStyle')}
              >
                <input
                  type="radio"
                  name="syntax-style"
                  value={style}
                  checked={language.syntaxStyle === style}
                  onChange={() => onSyntaxStyleChange(style)}
                  aria-describedby="syntax-style-description"
                />
                <span className="segmented__glyph" aria-hidden="true">
                  {style === 'indentation' ? '⇥' : '{ }'}
                </span>
                <span>
                  {style === 'indentation' ? t('layoutSpaces') : t('layoutCurly')}
                </span>
              </label>
            ))}
          </div>
          <p id="syntax-style-description" className="field-hint">
            {language.syntaxStyle === 'indentation'
              ? t('layoutSpacesDesc')
              : t('layoutCurlyDesc')}
          </p>
        </fieldset>
        <p className="field-hint">{t('beginnerDesignerNote')}</p>
      </section>
    );
  }

  return (
    <section className="card designer-card" aria-labelledby="designer-title">
      <div className="card-heading">
        <h2 id="designer-title">{t('designerTitle')}</h2>
        <p>{t('designerIntro')}</p>
        <HelpTip helpId="panel_designer" />
      </div>

      <div className="designer-section">
        <h3>{t('typingSectionTitle')}</h3>
        <label htmlFor="typing-slider" className="field-label">
          {t('typingSliderLabel')}
        </label>
        <div className="typing-slider-wrap">
          <input
            id="typing-slider"
            className="typing-slider"
            type="range"
            min={0}
            max={TYPING_MODES.length - 1}
            step={1}
            value={typingIndex}
            onChange={(event) =>
              onTypingChange(TYPING_MODES[Number(event.target.value)] ?? 'dynamic')
            }
            title={t('tip_typing')}
            aria-valuetext={t(`typing_${language.typing}` as MessageKey)}
            aria-describedby="typing-description"
          />
          <div className="typing-scale" aria-hidden="true">
            {TYPING_MODES.map((mode, index) => (
              <span
                key={mode}
                className={`typing-scale__label ${
                  index === typingIndex ? 'is-active' : ''
                }`}
              >
                {t(`typing_${mode}` as MessageKey)}
              </span>
            ))}
          </div>
        </div>
        <p id="typing-description" className="field-hint">
          {t(`typing_${language.typing}_desc` as MessageKey)}
        </p>
      </div>

      <div className="designer-row">
        <fieldset className="field field-fieldset designer-section">
          <legend className="designer-section__title">
            {t('syntaxSectionTitle')}
          </legend>
          <div className="segmented">
            {(['indentation', 'braces'] as const).map((style) => (
              <label
                key={style}
                className={`segmented__option ${
                  language.syntaxStyle === style ? 'is-selected' : ''
                }`}
              >
                <input
                  type="radio"
                  name="syntax-style"
                  value={style}
                  checked={language.syntaxStyle === style}
                  onChange={() => onSyntaxStyleChange(style)}
                  aria-describedby="syntax-style-description"
                />
                <span className="segmented__glyph" aria-hidden="true">
                  {style === 'indentation' ? '⇥' : '{ }'}
                </span>
                <span>{t(`syntax_${style}` as MessageKey)}</span>
              </label>
            ))}
          </div>
          <p id="syntax-style-description" className="field-hint">
            {t(`syntax_${language.syntaxStyle}_desc` as MessageKey)}
          </p>
        </fieldset>

        <div className="designer-section">
          <h3>{t('operatorsSectionTitle')}</h3>
          <p className="field-hint">{t('operatorsSectionHint')}</p>
          <div className="toggle-grid toggle-grid--operators">
            {OPERATOR_KEYS.map((operator) => (
              <ToggleCard
                key={operator}
                id={`operator-${operator}`}
                checked={language.operators[operator]}
                onChange={(value) => onOperatorChange(operator, value)}
                label={t(`operator_${operator}` as MessageKey)}
                description={t(`operator_${operator}_desc` as MessageKey)}
                sample={OPERATOR_SAMPLES[operator]}
                warning={warningPaths.has('operators')}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="designer-section">
        <h3>{t('featuresSectionTitle')}</h3>
        <p className="field-hint">{t('featuresSectionHint')}</p>
        <div className="toggle-grid">
          {FEATURE_KEYS.map((feature) => (
            <ToggleCard
              key={feature}
              id={`feature-${feature}`}
              checked={language.features[feature]}
              onChange={(value) => onFeatureChange(feature, value)}
              label={t(`feature_${feature}` as MessageKey)}
              description={t(`feature_${feature}_desc` as MessageKey)}
              warning={warningPaths.has(`features.${feature}`)}
            />
          ))}
        </div>
      </div>

      <TypesEditor types={language.types} onChange={onTypesChange} />
    </section>
  );
}

interface ToggleCardProps {
  id: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  description: string;
  sample?: string;
  warning?: boolean;
}

function ToggleCard({
  id,
  checked,
  onChange,
  label,
  description,
  sample,
  warning = false,
}: ToggleCardProps) {
  return (
    <label
      htmlFor={id}
      title={description}
      className={`toggle-card ${checked ? 'is-on' : ''} ${
        warning ? 'has-warning' : ''
      }`}
    >
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="toggle-card__visual" aria-hidden="true">
        {checked && <CheckIcon size={14} />}
      </span>
      <span className="toggle-card__text">
        <span className="toggle-card__label">{label}</span>
        {sample && (
          <code className="toggle-card__sample" dir="ltr">
            {sample}
          </code>
        )}
        <span className="toggle-card__desc">{description}</span>
      </span>
    </label>
  );
}
