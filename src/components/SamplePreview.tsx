import type { LanguageDefinition } from '../bridge/types';
import { useI18n } from '../i18n/I18nProvider';

interface Token {
  text: string;
  kind: 'keyword' | 'plain' | 'string';
}

/** Build a tiny sample program from the user's own words (IR-driven). */
export function buildSampleLines(
  language: LanguageDefinition,
  sampleLang: 'en' | 'fa',
): Token[][] {
  const word = (role: string, fallback: string): string =>
    language.keywords[role]?.[language.keywordLanguage]?.trim() || fallback;

  const greeting = sampleLang === 'fa' ? '"سلام دنیا!"' : '"Hello, world!"';
  const retry = sampleLang === 'fa' ? '"دوباره تلاش کن!"' : '"Try again!"';

  return [
    [
      { text: word('let', 'let'), kind: 'keyword' },
      { text: ' greeting = ', kind: 'plain' },
      { text: greeting, kind: 'string' },
    ],
    [
      { text: word('if', 'if'), kind: 'keyword' },
      { text: ' ', kind: 'plain' },
      { text: word('true', 'true'), kind: 'keyword' },
    ],
    [
      { text: '  ', kind: 'plain' },
      { text: word('print', 'print'), kind: 'keyword' },
      { text: '(greeting)', kind: 'plain' },
    ],
    [
      { text: word('else', 'else'), kind: 'keyword' },
    ],
    [
      { text: '  ', kind: 'plain' },
      { text: word('print', 'print'), kind: 'keyword' },
      { text: '(', kind: 'plain' },
      { text: retry, kind: 'string' },
      { text: ')', kind: 'plain' },
    ],
  ];
}

export function SamplePreview({ language }: { language: LanguageDefinition }) {
  const { t, lang } = useI18n();
  const lines = buildSampleLines(language, lang);

  return (
    <section className="card sample-card" aria-labelledby="sample-title">
      <div className="sample-heading">
        <div>
          <h2 id="sample-title">{t('sampleTitle')}</h2>
          <p>{t('sampleHint')}</p>
        </div>
        <span className="sample-window-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      </div>
      <pre
        className="code-sample"
        dir="ltr"
        tabIndex={0}
        aria-label={t('sampleCodeLabel', { name: language.name })}
      >
        <code>
          {lines.map((line, lineIndex) => (
            <span className="code-line" key={lineIndex}>
              {line.map((token, tokenIndex) => (
                <span
                  className={`tok tok--${token.kind}`}
                  key={tokenIndex}
                  lang={language.keywordLanguage === 'fa' && token.kind === 'keyword' ? 'fa' : undefined}
                >
                  {token.text}
                </span>
              ))}
              {lineIndex < lines.length - 1 ? '\n' : ''}
            </span>
          ))}
        </code>
      </pre>
    </section>
  );
}
