import type { LanguageDefinition } from '../bridge/types';
import { useI18n } from '../i18n/I18nProvider';

interface Token {
  text: string;
  kind: 'keyword' | 'plain' | 'string' | 'type';
}

const keyword = (text: string): Token => ({ text, kind: 'keyword' });
const plain = (text: string): Token => ({ text, kind: 'plain' });
const string = (text: string): Token => ({ text, kind: 'string' });
const type = (text: string): Token => ({ text, kind: 'type' });

/** Build a tiny sample program from the user's own design choices (IR-driven). */
export function buildSampleLines(
  language: LanguageDefinition,
  sampleLang: 'en' | 'fa',
): Token[][] {
  const word = (role: string, fallback: string): string =>
    language.keywords[role]?.[language.keywordLanguage]?.trim() || fallback;
  const kw = (role: string, fallback: string): Token =>
    keyword(word(role, fallback));

  const greeting = sampleLang === 'fa' ? '"سلام دنیا!"' : '"Hello, world!"';
  const retry = sampleLang === 'fa' ? '"دوباره تلاش کن!"' : '"Try again!"';
  const braces = language.syntaxStyle === 'braces';
  const strict = language.typing === 'strict';
  const lines: Token[][] = [];

  if (strict) {
    lines.push([
      kw('let', 'let'),
      plain(' greeting'),
      type(': text'),
      plain(' = '),
      string(greeting),
    ]);
  } else {
    lines.push([kw('let', 'let'), plain(' greeting = '), string(greeting)]);
  }

  if (language.features.lists) {
    lines.push(
      strict
        ? [kw('let', 'let'), plain(' items'), type(': list<number>'), plain(' = [1, 2, 3]')]
        : [kw('let', 'let'), plain(' items = [1, 2, 3]')],
    );
  }
  if (language.operators.arithmetic) {
    lines.push(
      strict
        ? [kw('let', 'let'), plain(' total'), type(': number'), plain(' = 2 + 3')]
        : [kw('let', 'let'), plain(' total = 2 + 3')],
    );
  }

  const condition: Token[] = language.operators.comparison
    ? [plain('1 < 2')]
    : [kw('true', 'true')];
  lines.push([
    kw('if', 'if'),
    plain(' '),
    ...condition,
    ...(braces ? [plain(' {')] : []),
  ]);
  lines.push([plain('  '), kw('print', 'print'), plain('(greeting)')]);
  if (braces) {
    lines.push([plain('} '), kw('else', 'else'), plain(' {')]);
  } else {
    lines.push([kw('else', 'else')]);
  }
  lines.push([
    plain('  '),
    kw('print', 'print'),
    plain('('),
    string(retry),
    plain(')'),
  ]);
  if (braces) {
    lines.push([plain('}')]);
  }

  if (language.features.functions) {
    lines.push([
      kw('function', 'function'),
      plain(' greet()'),
      ...(strict ? [type(': text')] : []),
      ...(braces ? [plain(' {')] : []),
    ]);
    lines.push([
      plain('  '),
      kw('return', 'return'),
      plain(' '),
      string(greeting),
    ]);
    if (braces) lines.push([plain('}')]);
  }

  return lines;
}

export function buildSampleSource(
  language: LanguageDefinition,
  sampleLang: 'en' | 'fa',
): string {
  return `${buildSampleLines(language, sampleLang)
    .map((line) => line.map((token) => token.text).join(''))
    .join('\n')}\n`;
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
                  lang={
                    language.keywordLanguage === 'fa' && token.kind === 'keyword'
                      ? 'fa'
                      : undefined
                  }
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
