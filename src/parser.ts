/**
 * Browser-side mirror of the canonical Rust parser in
 * `crates/syntaxia-compiler`. Both implementations run the shared
 * `examples/fixtures/parser-cases.json` file so acceptance, diagnostics and
 * positions cannot drift silently. Stage 07 will unify them via WASM.
 */
import type {
  AstExpr,
  AstMapEntry,
  AstStatement,
  KeywordLanguage,
  LanguageDefinition,
  LocalizedText,
  ParseDiagnostic,
  ParseResult,
  TokenView,
  TypeExpr,
} from './bridge/types';
import { KEYWORD_ROLES, defaultGrammarOptions } from './bridge/types';

const ID_START = /^[\p{ID_Start}_]$/u;
const ID_CONTINUE = /^[\p{ID_Continue}_]$/u;

type TokenKind =
  | 'keyword'
  | 'null'
  | 'identifier'
  | 'number'
  | 'string'
  | 'logicalAnd'
  | 'logicalOr'
  | 'logicalNot'
  | 'plus'
  | 'minus'
  | 'star'
  | 'slash'
  | 'percent'
  | 'eqEq'
  | 'notEq'
  | 'lt'
  | 'ltEq'
  | 'gt'
  | 'gtEq'
  | 'equals'
  | 'lparen'
  | 'rparen'
  | 'lbracket'
  | 'rbracket'
  | 'lbrace'
  | 'rbrace'
  | 'comma'
  | 'colon'
  | 'semicolon'
  | 'question'
  | 'pipe'
  | 'dot'
  | 'newline'
  | 'indent'
  | 'dedent'
  | 'eof';

interface Token {
  kind: TokenKind;
  text: string;
  role?: string;
  value?: number;
  line: number;
  column: number;
}

const DEFAULT_KEYWORDS: Record<string, { en: string; fa: string }> = {
  let: { en: 'let', fa: 'بگذار' },
  print: { en: 'print', fa: 'چاپ' },
  if: { en: 'if', fa: 'اگر' },
  else: { en: 'else', fa: 'وگرنه' },
  while: { en: 'while', fa: 'تا' },
  function: { en: 'function', fa: 'کار' },
  return: { en: 'return', fa: 'برگرد' },
  true: { en: 'true', fa: 'درست' },
  false: { en: 'false', fa: 'نادرست' },
};

function localized(en: string, fa: string): LocalizedText {
  return { en, fa };
}

function diagnostic(
  code: string,
  line: number,
  column: number,
  en: string,
  fa: string,
  hint?: [string, string],
): ParseDiagnostic {
  return {
    code,
    severity: 'error',
    line,
    column,
    message: localized(en, fa),
    ...(hint ? { hint: localized(hint[0], hint[1]) } : {}),
  };
}

export function resolvedGrammar(language: LanguageDefinition) {
  return { ...defaultGrammarOptions(), ...(language.grammar ?? {}) };
}

/** ZWNJ/letter variants: both spellings map to the same keyword role. */
export function normalizeKeywordWord(word: string): string {
  return word
    .replace(/[\u200c\u200e\u200f]/g, '')
    .replace(/\s+/g, '')
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک');
}

function buildKeywordMap(language: LanguageDefinition): Map<string, string> {
  const map = new Map<string, string>();
  const grammar = resolvedGrammar(language);
  for (const role of Object.keys(language.keywords).sort()) {
    const keyword = language.keywords[role];
    if (!keyword) continue;
    const spellings = grammar.mixedKeywords
      ? [keyword.en, keyword.fa]
      : [language.keywordLanguage === 'en' ? keyword.en : keyword.fa];
    for (const spelling of spellings) {
      if (!spelling) continue;
      if (!map.has(spelling)) map.set(spelling, role);
      const normalized = normalizeKeywordWord(spelling);
      if (normalized && !map.has(normalized)) map.set(normalized, role);
    }
  }
  return map;
}

function commentPrefixes(language: LanguageDefinition): string[] {
  return resolvedGrammar(language)
    .comments.map((prefix) => prefix.trim())
    .filter((prefix) => prefix.length > 0);
}

function hasCommentAt(chars: string[], pos: number, prefixes: string[]): boolean {
  return prefixes.some((prefix) => {
    const parts = Array.from(prefix);
    return parts.every((part, index) => chars[pos + index] === part);
  });
}

function isNumberStart(ch: string, next: string | undefined, grammar: ReturnType<typeof resolvedGrammar>): boolean {
  if (digitValue(ch) !== null) return true;
  if (ch === '0' && next !== undefined) {
    if ((grammar.hexNumbers && (next === 'x' || next === 'X')) ||
        (grammar.binaryNumbers && (next === 'b' || next === 'B'))) {
      return true;
    }
  }
  return false;
}

function parseNumberText(raw: string, grammar: ReturnType<typeof resolvedGrammar>): number {
  const cleaned = raw.replace(/_/g, '');
  if (grammar.hexNumbers && /^0[xX]/.test(cleaned)) {
    return Number.parseInt(cleaned.slice(2), 16);
  }
  if (grammar.binaryNumbers && /^0[bB]/.test(cleaned)) {
    return Number.parseInt(cleaned.slice(2), 2);
  }
  return Number(normalizeNumber(cleaned));
}

function digitValue(ch: string): number | null {
  const code = ch.codePointAt(0) ?? 0;
  if (code >= 48 && code <= 57) return code - 48;
  if (code >= 0x06f0 && code <= 0x06f9) return code - 0x06f0;
  if (code >= 0x0660 && code <= 0x0669) return code - 0x0660;
  return null;
}

function normalizeNumber(raw: string): string {
  return Array.from(raw)
    .map((ch) => {
      const digit = digitValue(ch);
      return digit === null ? ch : String(digit);
    })
    .join('');
}

function tokenView(token: Token): TokenView | null {
  let kind: TokenView['kind'] | null = null;
  if (token.kind === 'keyword' || token.kind === 'null') kind = 'keyword';
  else if (token.kind === 'identifier') kind = 'identifier';
  else if (token.kind === 'number') kind = 'number';
  else if (token.kind === 'string') kind = 'string';
  else if (
    [
      'logicalAnd',
      'logicalOr',
      'logicalNot',
      'plus',
      'minus',
      'star',
      'slash',
      'percent',
      'eqEq',
      'notEq',
      'lt',
      'ltEq',
      'gt',
      'gtEq',
      'equals',
      'question',
      'pipe',
    ].includes(token.kind)
  ) {
    kind = 'operator';
  } else if (
    [
      'lparen',
      'rparen',
      'lbracket',
      'rbracket',
      'lbrace',
      'rbrace',
      'comma',
      'colon',
      'dot',
    ].includes(token.kind)
  ) {
    kind = 'punctuation';
  }
  if (!kind) return null;
  return { kind, text: token.text, line: token.line, column: token.column };
}

interface LexResult {
  tokens: Token[];
  diagnostics: ParseDiagnostic[];
}

function lex(language: LanguageDefinition, source: string): LexResult {
  const chars = Array.from(source);
  const len = chars.length;
  const keywords = buildKeywordMap(language);
  const grammar = resolvedGrammar(language);
  const prefixes = commentPrefixes(language);
  const indentation = language.syntaxStyle === 'indentation';
  const tokens: Token[] = [];
  const diagnostics: ParseDiagnostic[] = [];
  let pos = 0;
  let line = 1;
  let column = 1;
  let atLineStart = indentation;
  let lineHasTokens = false;
  const indentStack: number[] = [0];

  const advance = () => {
    pos += 1;
    column += 1;
  };
  const pushToken = (
    kind: TokenKind,
    text: string,
    tokenLine: number,
    tokenColumn: number,
    extra?: Partial<Token>,
  ) => {
    lineHasTokens = true;
    tokens.push({
      kind,
      text,
      line: tokenLine,
      column: tokenColumn,
      ...extra,
    });
  };
  const consumeNewline = () => {
    if (chars[pos] === '\r' && chars[pos + 1] === '\n') pos += 2;
    else if (pos < len) pos += 1;
    line += 1;
    column = 1;
  };

  while (pos < len) {
    const ch = chars[pos] as string;
    if (indentation && atLineStart) {
      const lineStartLine = line;
      let indent = 0;
      while (pos < len && (chars[pos] === ' ' || chars[pos] === '\t')) {
        if (chars[pos] === ' ') indent += 1;
        else indent += 4 - (indent % 4);
        advance();
      }
      const next = chars[pos];
      const isBlank =
        next === undefined ||
        next === '\n' ||
        next === '\r' ||
        hasCommentAt(chars, pos, prefixes);
      if (isBlank) {
        while (pos < len && chars[pos] !== '\n' && chars[pos] !== '\r') advance();
        if (pos < len) consumeNewline();
        atLineStart = true;
        lineHasTokens = false;
        continue;
      }
      const top = indentStack[indentStack.length - 1] ?? 0;
      if (indent > top) {
        indentStack.push(indent);
        tokens.push({
          kind: 'indent',
          text: '',
          line: lineStartLine,
          column: 1,
        });
      } else if (indent < top) {
        while (
          indentStack.length > 1 &&
          (indentStack[indentStack.length - 1] ?? 0) > indent
        ) {
          indentStack.pop();
          tokens.push({
            kind: 'dedent',
            text: '',
            line: lineStartLine,
            column: 1,
          });
        }
        if ((indentStack[indentStack.length - 1] ?? 0) !== indent) {
          diagnostics.push(
            diagnostic(
              'E5003',
              lineStartLine,
              1,
              "This line's indentation doesn't line up with an earlier block. Check the spaces at the start of the line.",
              'تورفتگی این خط با بلاک قبلی هم‌تراز نیست. فاصله‌های ابتدای خط را بررسی کنید.',
              [
                'Use the same number of spaces as the matching block.',
                'از همان تعداد فاصلهٔ بلاک هم‌رده استفاده کنید.',
              ],
            ),
          );
        }
      }
      atLineStart = false;
      continue;
    }

    if (
      ch === ' ' ||
      ch === '\t' ||
      (ch === '\r' && chars[pos + 1] !== '\n')
    ) {
      advance();
      continue;
    }

    if (ch === '\n' || (ch === '\r' && chars[pos + 1] === '\n')) {
      if (indentation && lineHasTokens) {
        tokens.push({ kind: 'newline', text: '', line, column });
        lineHasTokens = false;
      }
      consumeNewline();
      atLineStart = indentation;
      continue;
    }

    if (hasCommentAt(chars, pos, prefixes)) {
      while (pos < len && chars[pos] !== '\n' && chars[pos] !== '\r') advance();
      continue;
    }

    const tokenLine = line;
    const tokenColumn = column;

    if (ch === '"' || (grammar.singleQuotes && ch === "'")) {
      const quote = ch;
      advance();
      let value = '';
      let closed = false;
      while (pos < len) {
        const current = chars[pos] as string;
        if (current === quote) {
          advance();
          closed = true;
          break;
        }
        if (current === '\n' || current === '\r') break;
        if (current === '\\') {
          advance();
          if (pos < len) {
            const escaped = chars[pos] as string;
            const decoded =
              escaped === 'n'
                ? '\n'
                : escaped === 't'
                  ? '\t'
                  : escaped === 'r'
                    ? '\r'
                    : escaped;
            value += decoded;
            advance();
          }
          continue;
        }
        value += current;
        advance();
      }
      if (!closed) {
        diagnostics.push(
          diagnostic(
            'E5002',
            tokenLine,
            tokenColumn,
            'This text string never closes. Add a closing “"” at the end.',
            'این رشتهٔ متنی بسته نشده است. یک «"» در انتهای آن اضافه کنید.',
            [
              'Strings start and end with double quotes.',
              'رشته‌ها با دو گیومه شروع و تمام می‌شوند.',
            ],
          ),
        );
      }
      pushToken('string', value, tokenLine, tokenColumn);
      continue;
    }

    if (isNumberStart(ch, chars[pos + 1], grammar)) {
      let raw = '';
      const nextCh = chars[pos + 1];
      if (ch === '0' && nextCh !== undefined && grammar.hexNumbers && (nextCh === 'x' || nextCh === 'X')) {
        raw += ch + nextCh;
        advance();
        advance();
        while (pos < len) {
          const part = chars[pos] as string;
          if (/[0-9a-fA-F]/.test(part)) {
            raw += part;
            advance();
          } else if (grammar.numericUnderscores && part === '_' && /[0-9a-fA-F]/.test(chars[pos + 1] ?? '')) {
            raw += part;
            advance();
          } else break;
        }
      } else if (ch === '0' && nextCh !== undefined && grammar.binaryNumbers && (nextCh === 'b' || nextCh === 'B')) {
        raw += ch + nextCh;
        advance();
        advance();
        while (pos < len) {
          const part = chars[pos] as string;
          if (part === '0' || part === '1') {
            raw += part;
            advance();
          } else if (grammar.numericUnderscores && part === '_' && (chars[pos + 1] === '0' || chars[pos + 1] === '1')) {
            raw += part;
            advance();
          } else break;
        }
      } else {
        while (
          pos < len &&
          (digitValue(chars[pos] as string) !== null ||
            (grammar.numericUnderscores &&
              chars[pos] === '_' &&
              digitValue(chars[pos + 1] as string) !== null))
        ) {
          raw += chars[pos];
          advance();
        }
        if (
          pos + 1 < len &&
          chars[pos] === '.' &&
          digitValue(chars[pos + 1] as string) !== null
        ) {
          raw += '.';
          advance();
          while (
            pos < len &&
            (digitValue(chars[pos] as string) !== null ||
              (grammar.numericUnderscores &&
                chars[pos] === '_' &&
                digitValue(chars[pos + 1] as string) !== null))
          ) {
            raw += chars[pos];
            advance();
          }
        }
      }
      let value = parseNumberText(raw, grammar);
      if (!Number.isFinite(value)) {
        value = 0;
        diagnostics.push(
          diagnostic(
            'E5011',
            tokenLine,
            tokenColumn,
            'This number is too large for the parser to read. Try a smaller value.',
            'این عدد برای خواندن توسط تحلیل‌گر خیلی بزرگ است. مقدار کوچک‌تری امتحان کنید.',
          ),
        );
      }
      pushToken('number', raw, tokenLine, tokenColumn, { value });
      continue;
    }

    if (ID_START.test(ch)) {
      let word = '';
      while (pos < len && ID_CONTINUE.test(chars[pos] as string)) {
        word += chars[pos];
        advance();
      }
      const role = keywords.get(word) ?? keywords.get(normalizeKeywordWord(word));
      if (role !== undefined) {
        pushToken('keyword', word, tokenLine, tokenColumn, { role });
      } else if (word === 'and') {
        pushToken('logicalAnd', word, tokenLine, tokenColumn);
      } else if (word === 'or') {
        pushToken('logicalOr', word, tokenLine, tokenColumn);
      } else if (word === 'not') {
        pushToken('logicalNot', word, tokenLine, tokenColumn);
      } else if (word === 'null') {
        pushToken('null', word, tokenLine, tokenColumn);
      } else {
        pushToken('identifier', word, tokenLine, tokenColumn);
      }
      continue;
    }

    const next = chars[pos + 1];
    const twoChar: Partial<Record<string, TokenKind>> = {
      '==': 'eqEq',
      '!=': 'notEq',
      '<=': 'ltEq',
      '>=': 'gtEq',
    };
    const pair = `${ch}${next ?? ''}`;
    const twoKind = twoChar[pair];
    if (twoKind) {
      advance();
      advance();
      pushToken(twoKind, pair, tokenLine, tokenColumn);
      continue;
    }

    const single: Record<string, TokenKind> = {
      '+': 'plus',
      '-': 'minus',
      '*': 'star',
      '/': 'slash',
      '%': 'percent',
      '<': 'lt',
      '>': 'gt',
      '=': 'equals',
      '(': 'lparen',
      ')': 'rparen',
      '[': 'lbracket',
      ']': 'rbracket',
      '{': 'lbrace',
      '}': 'rbrace',
      ',': 'comma',
      ':': 'colon',
      ';': 'semicolon',
      '?': 'question',
      '|': 'pipe',
      '.': 'dot',
    };
    const singleKind = single[ch];
    if (singleKind) {
      advance();
      pushToken(singleKind, ch, tokenLine, tokenColumn);
      continue;
    }

    diagnostics.push(
      diagnostic(
        'E5001',
        tokenLine,
        tokenColumn,
        `I don't recognise the character “${ch}” here.`,
        `نویسهٔ «${ch}» را اینجا نمی‌شناسم.`,
        ['Check for a typo or a stray symbol.', 'املای آن را بررسی کنید یا نماد اضافه را بردارید.'],
      ),
    );
    advance();
  }

  if (indentation) {
    while (indentStack.length > 1) {
      indentStack.pop();
      tokens.push({ kind: 'dedent', text: '', line, column });
    }
  }
  tokens.push({ kind: 'eof', text: '', line, column });
  return { tokens, diagnostics };
}

const STARTER_ROLES = new Set(['let', 'print', 'if', 'while', 'function', 'return']);
const MAX_NESTING = 201;
const MAX_BLOCK_NESTING = 64;

class Parser {
  private language: LanguageDefinition;
  private tokens: Token[];
  private pos = 0;
  private diagnostics: ParseDiagnostic[] = [];
  private functionDepth = 0;
  private nesting = 0;
  private blockNesting = 0;

  constructor(language: LanguageDefinition, tokens: Token[]) {
    this.language = language;
    this.tokens = tokens;
  }

  /** Guards recursion so hostile/accidental nesting yields a diagnostic, never a crash. */
  private enterNesting(): boolean {
    if (this.nesting >= MAX_NESTING) {
      const token = this.peek();
      this.error(
        'E5013',
        token,
        'This part is nested too deeply. Split it into smaller lines or names to make it easier to read.',
        'این بخش بیش از حد تو در تو است. آن را به خط‌ها یا نام‌های کوچک‌تر تقسیم کن تا خواناتر شود.',
        [
          'Simplify deeply nested brackets, blocks or expressions.',
          'پرانتزها، بلاک‌ها یا عبارت‌های خیلی تو در تو را ساده کن.',
        ],
      );
      if (token.kind !== 'eof') this.advance();
      return false;
    }
    this.nesting += 1;
    return true;
  }

  private peek(): Token {
    return this.tokens[Math.min(this.pos, this.tokens.length - 1)] as Token;
  }

  private peekN(offset: number): Token {
    return this.tokens[
      Math.min(this.pos + offset, this.tokens.length - 1)
    ] as Token;
  }

  private advance(): Token {
    const token = this.peek();
    if (this.pos < this.tokens.length) this.pos += 1;
    return token;
  }

  private isEof(): boolean {
    return this.peek().kind === 'eof';
  }

  private word(role: string): string {
    const keyword = this.language.keywords[role];
    const lang: KeywordLanguage = this.language.keywordLanguage;
    const value = keyword ? keyword[lang] : '';
    if (value.trim().length > 0) return value;
    return DEFAULT_KEYWORDS[role]?.[lang] ?? role;
  }

  private displayEn(token: Token): string {
    if (token.kind === 'eof') return 'the end of the program';
    if (token.kind === 'newline') return 'the end of the line';
    return `“${token.text}”`;
  }

  private displayFa(token: Token): string {
    if (token.kind === 'eof') return 'پایان برنامه';
    if (token.kind === 'newline') return 'پایان خط';
    return `«${token.text}»`;
  }

  private error(
    code: string,
    token: Token,
    en: string,
    fa: string,
    hint?: [string, string],
  ) {
    if (this.diagnostics.length >= 100) return;
    this.diagnostics.push(
      diagnostic(code, token.line, token.column, en, fa, hint),
    );
  }

  private featureError(feature: string, token: Token) {
    const messages: Record<string, [string, string]> = {
      functions: [
        'Functions are turned off in this language. Turn functions on in Design choices or remove this usage.',
        'توابع در این زبان خاموش‌اند. توابع را در انتخاب‌های طراحی روشن کنید یا این بخش را بردارید.',
      ],
      lists: [
        'Lists are turned off in this language. Turn lists on in Design choices or remove this list.',
        'فهرست‌ها در این زبان خاموش‌اند. فهرست‌ها را در انتخاب‌های طراحی روشن کنید یا این فهرست را بردارید.',
      ],
      maps: [
        'Maps are turned off in this language. Turn maps on in Design choices or remove this map.',
        'نگاشت‌ها در این زبان خاموش‌اند. نگاشت‌ها را در انتخاب‌های طراحی روشن کنید یا این نگاشت را بردارید.',
      ],
    };
    const [en, fa] = messages[feature] ?? [
      'This feature is turned off in this language. Turn it on in Design choices or remove this usage.',
      'این قابلیت در این زبان خاموش است. آن را در انتخاب‌های طراحی روشن کنید یا این بخش را بردارید.',
    ];
    this.error('E5006', token, en, fa, [
      'Design choices → Language features',
      'انتخاب‌های طراحی → قابلیت‌های زبان',
    ]);
  }

  private operatorError(group: string, token: Token) {
    const messages: Record<string, [string, string]> = {
      arithmetic: [
        'Arithmetic operators are turned off in this language. Turn them on in Design choices or rewrite this expression.',
        'عملگرهای حسابی در این زبان خاموش‌اند. آن‌ها را در انتخاب‌های طراحی روشن کنید یا این عبارت را تغییر دهید.',
      ],
      comparison: [
        'Comparison operators are turned off in this language. Turn them on in Design choices or rewrite this expression.',
        'عملگرهای مقایسه در این زبان خاموش‌اند. آن‌ها را در انتخاب‌های طراحی روشن کنید یا این عبارت را تغییر دهید.',
      ],
      logical: [
        'Logic operators are turned off in this language. Turn them on in Design choices or rewrite this expression.',
        'عملگرهای منطقی در این زبان خاموش‌اند. آن‌ها را در انتخاب‌های طراحی روشن کنید یا این عبارت را تغییر دهید.',
      ],
      assignment: [
        'Assignment is turned off in this language. Turn Assignment on in Design choices or remove this line.',
        'انتساب در این زبان خاموش است. آن را در انتخاب‌های طراحی روشن کنید یا این خط را بردارید.',
      ],
    };
    const [en, fa] = messages[group] ?? [
      'This operator group is turned off in this language. Turn it on in Design choices.',
      'این گروه عملگر در این زبان خاموش است. آن را در انتخاب‌های طراحی روشن کنید.',
    ];
    this.error('E5007', token, en, fa, [
      'Design choices → Operators',
      'انتخاب‌های طراحی → عملگرها',
    ]);
  }

  private skipSeparators() {
    while (this.peek().kind === 'newline' || this.peek().kind === 'semicolon') {
      this.advance();
    }
  }

  private isStarter(token: Token): boolean {
    return token.kind === 'keyword' && STARTER_ROLES.has(token.role ?? '');
  }

  private isExpressionStopper(token: Token): boolean {
    if (
      [
        'newline',
        'dedent',
        'eof',
        'rbrace',
        'rparen',
        'rbracket',
        'semicolon',
        'comma',
        'colon',
      ].includes(token.kind)
    ) {
      return true;
    }
    if (this.isStarter(token)) return true;
    return token.kind === 'keyword' && token.role === 'else';
  }

  private recoverStatement() {
    while (!this.isEof()) {
      const token = this.peek();
      if (
        ['newline', 'dedent', 'rbrace', 'semicolon'].includes(token.kind) ||
        this.isStarter(token)
      ) {
        break;
      }
      this.advance();
    }
  }

  parseStatements(): AstStatement[] {
    const statements: AstStatement[] = [];
    for (;;) {
      this.skipSeparators();
      if (this.isEof()) break;
      if (this.peek().kind === 'indent' || this.peek().kind === 'dedent') {
        const token = this.advance();
        this.error(
          'E5004',
          token,
          "The indentation here doesn't match any block.",
          'تورفتگی اینجا با هیچ بلاکی هم‌خوانی ندارد.',
          [
            'Check the spaces at the start of the line.',
            'فاصله‌های ابتدای خط را بررسی کنید.',
          ],
        );
        continue;
      }
      const start = this.pos;
      const statement = this.parseStatement();
      if (statement) statements.push(statement);
      if (this.pos === start) {
        const token = this.advance();
        if (token.kind === 'eof') break;
      }
    }
    return statements;
  }

  private parseStatement(): AstStatement | null {
    const token = this.peek();
    if (token.kind === 'keyword') {
      switch (token.role) {
        case 'let':
          return this.parseLet();
        case 'print':
          return this.parsePrint();
        case 'if':
          return this.parseIf();
        case 'while':
          return this.parseWhile();
        case 'function':
          return this.parseFunction();
        case 'return':
          return this.parseReturn();
      }
    }
    if (token.kind === 'identifier' && this.peekN(1).kind === 'equals') {
      return this.parseAssign();
    }
    if (token.kind === 'identifier' && this.peekN(1).kind === 'lbracket') {
      return this.parseIndexAssign();
    }
    const bad = this.advance();
    const words = [
      this.word('let'),
      this.word('print'),
      this.word('if'),
      this.word('while'),
      this.word('function'),
    ];
    this.error(
      'E5004',
      bad,
      `I didn't expect ${this.displayEn(bad)} here. Start a statement with one of your words like “${words[0]}”, “${words[1]}”, “${words[2]}”, “${words[3]}” or “${words[4]}”.`,
      `اینجا انتظار ${this.displayFa(bad)} را نداشتم. جمله را با یکی از واژه‌های خودت مثل «${words[0]}»، «${words[1]}»، «${words[2]}»، «${words[3]}» یا «${words[4]}» شروع کن.`,
      [
        'Statements can start with a word or an assignment.',
        'جمله‌ها می‌توانند با یک واژه یا یک انتساب شروع شوند.',
      ],
    );
    this.recoverStatement();
    return null;
  }

  private finishSimpleStatement() {
    const kind = this.peek().kind;
    if (kind === 'newline' || kind === 'semicolon') {
      this.advance();
    } else if (kind === 'eof' || kind === 'dedent' || kind === 'rbrace') {
      return;
    } else if (kind === 'indent') {
      this.advance();
    } else if (this.language.syntaxStyle === 'indentation') {
      const token = this.peek();
      this.error(
        'E5005',
        token,
        'Add a line break after this statement.',
        'بعد از این جمله یک خط جدید اضافه کنید.',
      );
    }
  }

  private expectName(): string | null {
    const token = this.peek();
    if (token.kind === 'identifier') {
      this.advance();
      return token.text;
    }
    if (token.kind === 'keyword') {
      this.advance();
      this.error(
        'E5009',
        token,
        `“${token.text}” is one of your keywords, so it can't be used as a name here.`,
        `«${token.text}» یکی از کلیدواژه‌های توست و اینجا نمی‌تواند نام باشد.`,
        [
          "Choose a name that isn't one of your keywords.",
          'نامی انتخاب کن که یکی از کلیدواژه‌هایت نباشد.',
        ],
      );
      return token.text;
    }
    const keywordLet = this.word('let');
    this.error(
      'E5005',
      token,
      `Add a name here (for example “score”), like “${keywordLet} score = 1”.`,
      `اینجا یک نام اضافه کن (مثلاً «score»)، مانند «${keywordLet} score = 1».`,
    );
    return null;
  }

  private parseLet(): AstStatement | null {
    const start = this.advance();
    const name = this.expectName();
    if (name === null) {
      if (!this.isExpressionStopper(this.peek())) this.advance();
      this.finishSimpleStatement();
      return null;
    }
    let typeAnnotation: TypeExpr | undefined;
    if (this.peek().kind === 'colon') {
      this.advance();
      typeAnnotation = this.parseType();
    }
    if (this.peek().kind === 'equals') {
      this.advance();
    } else {
      const token = this.peek();
      const keywordLet = this.word('let');
      this.error(
        'E5005',
        token,
        `Add “=” after the name, like “${keywordLet} score = 1”.`,
        `بعد از نام «=» را اضافه کن، مانند «${keywordLet} score = 1».`,
        [
          'A variable needs a value after =.',
          'متغیر بعد از = به یک مقدار نیاز دارد.',
        ],
      );
      if (this.isExpressionStopper(token)) {
        this.finishSimpleStatement();
        return {
          kind: 'let',
          name,
          value: { kind: 'error' },
          ...(typeAnnotation ? { typeAnnotation } : {}),
          line: start.line,
          column: start.column,
        };
      }
    }
    const value = this.parseExpression();
    this.finishSimpleStatement();
    return {
      kind: 'let',
      name,
      value,
      ...(typeAnnotation ? { typeAnnotation } : {}),
      line: start.line,
      column: start.column,
    };
  }

  private parsePrint(): AstStatement {
    const start = this.advance();
    const value = this.parseExpression();
    this.finishSimpleStatement();
    return {
      kind: 'print',
      value,
      line: start.line,
      column: start.column,
    };
  }

  private parseAssign(): AstStatement {
    const start = this.advance();
    const name = start.text;
    const equals = this.advance();
    if (!this.language.operators.assignment) {
      this.operatorError('assignment', equals);
    }
    const value = this.parseExpression();
    this.finishSimpleStatement();
    return {
      kind: 'assign',
      name,
      value,
      line: start.line,
      column: start.column,
    };
  }

  private parseIndexAssign(): AstStatement {
    const start = this.advance();
    const name = start.text;
    this.advance(); // [
    const index = this.parseExpression();
    if (this.peek().kind === 'rbracket') {
      this.advance();
    } else {
      const token = this.peek();
      this.error(
        'E5005',
        token,
        'Add “]” to close the index before “=”.',
        'قبل از «=» علامت «]» را برای بستن اندیس اضافه کن.',
        ['Update an item like “items[0] = 5”.', 'یک آیتم را این‌طور به‌روز کن: «items[0] = 5».'],
      );
      this.recoverStatement();
      return { kind: 'error' };
    }
    if (this.peek().kind !== 'equals') {
      const token = this.peek();
      this.error(
        'E5005',
        token,
        'Add “=” after the index to store a new value.',
        'بعد از اندیس «=» را برای ذخیرهٔ مقدار جدید اضافه کن.',
        ['Update an item like “items[0] = 5”.', 'یک آیتم را این‌طور به‌روز کن: «items[0] = 5».'],
      );
      this.finishSimpleStatement();
      return { kind: 'error' };
    }
    const equals = this.advance();
    if (!this.language.operators.assignment) {
      this.operatorError('assignment', equals);
    }
    const value = this.parseExpression();
    this.finishSimpleStatement();
    return {
      kind: 'indexAssign',
      name,
      index,
      value,
      line: start.line,
      column: start.column,
    };
  }

  private parseIf(): AstStatement {
    const start = this.advance();
    const condition = this.parseExpression();
    const thenBranch = this.parseBlock();
    let elseBranch: AstStatement[] = [];
    if (this.peek().kind === 'keyword' && this.peek().role === 'else') {
      this.advance();
      if (this.peek().kind === 'keyword' && this.peek().role === 'if') {
        elseBranch = [this.parseIf()];
      } else {
        elseBranch = this.parseBlock();
      }
    }
    return {
      kind: 'if',
      condition,
      thenBranch,
      elseBranch,
      line: start.line,
      column: start.column,
    };
  }

  private parseWhile(): AstStatement {
    const start = this.advance();
    const condition = this.parseExpression();
    const body = this.parseBlock();
    return {
      kind: 'while',
      condition,
      body,
      line: start.line,
      column: start.column,
    };
  }

  private parseReturn(): AstStatement {
    const token = this.advance();
    if (!this.language.features.functions) {
      this.featureError('functions', token);
    } else if (this.functionDepth === 0) {
      this.error(
        'E5012',
        token,
        'Return can only be used inside a function.',
        'برگرداندن فقط داخل یک تابع قابل استفاده است.',
        [
          'Put this line inside a function block.',
          'این خط را داخل بلاک یک تابع بگذار.',
        ],
      );
    }
    const kind = this.peek().kind;
    const value = ['newline', 'semicolon', 'eof', 'dedent', 'rbrace'].includes(
      kind,
    )
      ? null
      : this.parseExpression();
    this.finishSimpleStatement();
    return {
      kind: 'return',
      value,
      line: token.line,
      column: token.column,
    };
  }

  private parseFunction(): AstStatement {
    const startToken = this.advance();
    if (!this.language.features.functions) {
      this.featureError('functions', startToken);
    }
    const name = this.expectName() ?? '';
    const typeParams: string[] = [];
    if (this.peek().kind === 'lt') {
      this.advance();
      for (;;) {
        if (this.peek().kind === 'gt' || this.peek().kind === 'eof') break;
        const typeParam = this.expectName();
        if (typeParam === null) break;
        typeParams.push(typeParam);
        if (this.peek().kind === 'comma') this.advance();
        else break;
      }
      if (this.peek().kind === 'gt') {
        this.advance();
      } else {
        const token = this.peek();
        this.error(
          'E5005',
          token,
          "Add “>” to close the function's type parameters.",
          'برای بستن پارامترهای نوع تابع «>» را اضافه کنید.',
        );
      }
    }
    const params: string[] = [];
    const paramTypes: Array<TypeExpr | null> = [];
    if (this.peek().kind === 'lparen') {
      this.advance();
      if (this.peek().kind === 'rparen') {
        this.advance();
      } else {
        for (;;) {
          if (this.peek().kind === 'rparen' || this.peek().kind === 'eof') {
            break;
          }
          const param = this.expectName();
          if (param === null) break;
          params.push(param);
          if (this.peek().kind === 'colon') {
            this.advance();
            paramTypes.push(this.parseType());
          } else {
            paramTypes.push(null);
          }
          if (this.peek().kind === 'comma') this.advance();
          else break;
        }
        if (this.peek().kind === 'rparen') {
          this.advance();
        } else {
          const token = this.peek();
          this.error(
            'E5005',
            token,
            "Add “)” to close the function's name list.",
            'برای بستن فهرست نام‌های تابع «)» را اضافه کنید.',
          );
        }
      }
    } else {
      const token = this.peek();
      this.error(
        'E5005',
        token,
        'Add “(” after the function name.',
        'بعد از نام تابع «(» را اضافه کنید.',
        ['For example: function greet(name)', 'برای نمونه: function greet(name)'],
      );
    }
    if (paramTypes.every((item) => item === null)) paramTypes.length = 0;
    let returnType: TypeExpr | undefined;
    if (this.peek().kind === 'colon') {
      this.advance();
      returnType = this.parseType();
    }
    this.functionDepth += 1;
    const body = this.parseBlock();
    this.functionDepth = Math.max(0, this.functionDepth - 1);
    return {
      kind: 'function',
      name,
      params,
      ...(typeParams.length > 0 ? { typeParams } : {}),
      ...(paramTypes.length > 0 ? { paramTypes } : {}),
      ...(returnType ? { returnType } : {}),
      body,
      line: startToken.line,
      column: startToken.column,
    };
  }

  private enterBlockNesting(): boolean {
    if (this.blockNesting >= MAX_BLOCK_NESTING) {
      const token = this.peek();
      this.error(
        'E5013',
        token,
        'This part is nested too deeply. Split it into smaller lines or names to make it easier to read.',
        'این بخش بیش از حد تو در تو است. آن را به خط‌ها یا نام‌های کوچک‌تر تقسیم کن تا خواناتر شود.',
        [
          'Simplify deeply nested brackets, blocks or expressions.',
          'پرانتزها، بلاک‌ها یا عبارت‌های خیلی تو در تو را ساده کن.',
        ],
      );
      if (token.kind !== 'eof') this.advance();
      return false;
    }
    this.blockNesting += 1;
    return true;
  }

  private parseBlock(): AstStatement[] {
    if (!this.enterBlockNesting()) return [];
    try {
      return this.language.syntaxStyle === 'braces'
        ? this.parseBracesBlock()
        : this.parseIndentBlock();
    } finally {
      this.blockNesting -= 1;
    }
  }

  private parseBracesBlock(): AstStatement[] {
    if (this.peek().kind === 'lbrace') {
      this.advance();
    } else {
      const token = this.peek();
      this.error(
        'E5008',
        token,
        'Add “{” to open this block.',
        'برای باز کردن این بلاک «{» را اضافه کنید.',
        [
          'Blocks in this language use { and }.',
          'بلاک‌ها در این زبان از { و } استفاده می‌کنند.',
        ],
      );
      return [];
    }
    const statements: AstStatement[] = [];
    for (;;) {
      this.skipSeparators();
      if (this.isEof()) {
        const token = this.peek();
        this.error(
          'E5008',
          token,
          'Add “}” to close this block.',
          'برای بستن این بلاک «}» را اضافه کنید.',
        );
        break;
      }
      if (this.peek().kind === 'rbrace') {
        this.advance();
        break;
      }
      if (this.peek().kind === 'indent' || this.peek().kind === 'dedent') {
        this.advance();
        continue;
      }
      const start = this.pos;
      const statement = this.parseStatement();
      if (statement) statements.push(statement);
      if (this.pos === start) this.advance();
    }
    return statements;
  }

  private parseIndentBlock(): AstStatement[] {
    if (this.peek().kind === 'newline') {
      this.advance();
    } else {
      const token = this.peek();
      this.error(
        'E5008',
        token,
        'Start this block on a new indented line.',
        'این بلاک را در یک خط جدید با تورفتگی شروع کنید.',
        [
          'Blocks in this language are grouped by indentation.',
          'بلاک‌ها در این زبان با تورفتگی گروه‌بندی می‌شوند.',
        ],
      );
      if (!this.isExpressionStopper(token)) this.advance();
      return [];
    }
    if (this.peek().kind !== 'indent') {
      const token = this.peek();
      this.error(
        'E5008',
        token,
        'Indent the lines inside this block with spaces.',
        'خط‌های داخل این بلاک را با فاصله تورفته کنید.',
        [
          'Add two spaces before the lines inside this block.',
          'دو فاصله قبل از خط‌های داخل این بلاک اضافه کنید.',
        ],
      );
      return [];
    }
    this.advance();
    const statements: AstStatement[] = [];
    for (;;) {
      this.skipSeparators();
      if (this.isEof()) break;
      if (this.peek().kind === 'dedent') {
        this.advance();
        break;
      }
      if (this.peek().kind === 'indent') {
        this.advance();
        continue;
      }
      const start = this.pos;
      const statement = this.parseStatement();
      if (statement) statements.push(statement);
      if (this.pos === start) this.advance();
    }
    return statements;
  }

  private parseType(): TypeExpr {
    if (!this.enterNesting()) return { kind: 'named', name: 'any' };
    try {
      return this.parseTypeInner();
    } finally {
      this.nesting -= 1;
    }
  }

  private parseTypeInner(): TypeExpr {
    const options = [this.parsePostfixType()];
    while (this.peek().kind === 'pipe') {
      this.advance();
      options.push(this.parsePostfixType());
    }
    if (options.length === 1) return options[0] as TypeExpr;
    return { kind: 'union', options };
  }

  private parsePostfixType(): TypeExpr {
    const base = this.parsePrimaryType();
    if (this.peek().kind === 'question') {
      this.advance();
      return { kind: 'nullable', inner: base };
    }
    return base;
  }

  private parsePrimaryType(): TypeExpr {
    const token = this.peek();
    let name: string;
    if (
      token.kind === 'identifier' ||
      token.kind === 'keyword' ||
      token.kind === 'null'
    ) {
      this.advance();
      name = token.text;
    } else {
      this.error(
        'E5005',
        token,
        'Add a type name here, like number or text.',
        'اینجا یک نام نوع اضافه کنید، مثل number یا text.',
        [
          'Types look like number, text, boolean, list<number> or your own type names.',
          'نوع‌ها شبیه number، text، boolean، list<number> یا نام نوع‌های خودت هستند.',
        ],
      );
      name = 'any';
    }
    const args: TypeExpr[] = [];
    if (this.peek().kind === 'lt') {
      this.advance();
      if (this.peek().kind !== 'gt' && this.peek().kind !== 'eof') {
        for (;;) {
          if (this.peek().kind === 'gt' || this.peek().kind === 'eof') break;
          args.push(this.parseType());
          if (this.peek().kind === 'comma') this.advance();
          else break;
        }
      }
      if (this.peek().kind === 'gt') {
        this.advance();
      } else {
        const close = this.peek();
        this.error(
          'E5005',
          close,
          "Add “>” to close the type's type list.",
          'برای بستن فهرست نوع‌ها «>» را اضافه کنید.',
        );
      }
    }
    return args.length > 0
      ? { kind: 'named', name, args }
      : { kind: 'named', name };
  }

  private parseExpression(): AstExpr {
    return this.parseLogicalOr();
  }

  private rightAssoc(): boolean {
    return resolvedGrammar(this.language).associativity === 'right';
  }

  private parseLogicalOr(): AstExpr {
    const rightAssoc = this.rightAssoc();
    let left = this.parseLogicalAnd();
    for (;;) {
      if (this.peek().kind !== 'logicalOr') break;
      const token = this.advance();
      if (!this.language.operators.logical) {
        this.operatorError('logical', token);
      }
      const right = rightAssoc ? this.parseLogicalOr() : this.parseLogicalAnd();
      left = { kind: 'binary', op: 'or', left, right };
      if (rightAssoc) break;
    }
    return left;
  }

  private parseLogicalAnd(): AstExpr {
    const rightAssoc = this.rightAssoc();
    let left = this.parseEquality();
    for (;;) {
      if (this.peek().kind !== 'logicalAnd') break;
      const token = this.advance();
      if (!this.language.operators.logical) {
        this.operatorError('logical', token);
      }
      const right = rightAssoc ? this.parseLogicalAnd() : this.parseEquality();
      left = { kind: 'binary', op: 'and', left, right };
      if (rightAssoc) break;
    }
    return left;
  }

  private parseEquality(): AstExpr {
    const rightAssoc = this.rightAssoc();
    let left = this.parseComparison();
    for (;;) {
      const kind = this.peek().kind;
      const op = kind === 'eqEq' ? '==' : kind === 'notEq' ? '!=' : null;
      if (op === null) break;
      const token = this.advance();
      if (!this.language.operators.comparison) {
        this.operatorError('comparison', token);
      }
      const right = rightAssoc ? this.parseEquality() : this.parseComparison();
      left = { kind: 'binary', op, left, right };
      if (rightAssoc) break;
    }
    return left;
  }

  private parseComparison(): AstExpr {
    const rightAssoc = this.rightAssoc();
    let left = this.parseAdditive();
    for (;;) {
      const kind = this.peek().kind;
      const op =
        kind === 'lt'
          ? '<'
          : kind === 'ltEq'
            ? '<='
            : kind === 'gt'
              ? '>'
              : kind === 'gtEq'
                ? '>='
                : null;
      if (op === null) break;
      const token = this.advance();
      if (!this.language.operators.comparison) {
        this.operatorError('comparison', token);
      }
      const right = rightAssoc ? this.parseComparison() : this.parseAdditive();
      left = { kind: 'binary', op, left, right };
      if (rightAssoc) break;
    }
    return left;
  }

  private parseAdditive(): AstExpr {
    const rightAssoc = this.rightAssoc();
    let left = this.parseMultiplicative();
    for (;;) {
      const kind = this.peek().kind;
      const op = kind === 'plus' ? '+' : kind === 'minus' ? '-' : null;
      if (op === null) break;
      const token = this.advance();
      if (!this.language.operators.arithmetic) {
        this.operatorError('arithmetic', token);
      }
      const right = rightAssoc ? this.parseAdditive() : this.parseMultiplicative();
      left = { kind: 'binary', op, left, right };
      if (rightAssoc) break;
    }
    return left;
  }

  private parseMultiplicative(): AstExpr {
    const rightAssoc = this.rightAssoc();
    let left = this.parseUnary();
    for (;;) {
      const kind = this.peek().kind;
      const op = kind === 'star' ? '*' : kind === 'slash' ? '/' : kind === 'percent' ? '%' : null;
      if (op === null) break;
      const token = this.advance();
      if (!this.language.operators.arithmetic) {
        this.operatorError('arithmetic', token);
      }
      const right = rightAssoc ? this.parseMultiplicative() : this.parseUnary();
      left = { kind: 'binary', op, left, right };
      if (rightAssoc) break;
    }
    return left;
  }

  private parseUnary(): AstExpr {
    if (!this.enterNesting()) return { kind: 'error' };
    try {
      return this.parseUnaryInner();
    } finally {
      this.nesting -= 1;
    }
  }

  private parseUnaryInner(): AstExpr {
    const kind = this.peek().kind;
    if (kind === 'minus') {
      const token = this.advance();
      if (!this.language.operators.arithmetic) {
        this.operatorError('arithmetic', token);
      }
      const operand = this.parseUnary();
      return { kind: 'unary', op: '-', operand };
    }
    if (kind === 'logicalNot') {
      const token = this.advance();
      if (!this.language.operators.logical) {
        this.operatorError('logical', token);
      }
      const operand = this.parseUnary();
      return { kind: 'unary', op: 'not', operand };
    }
    return this.parsePrimary();
  }

  private parseArguments(): AstExpr[] {
    const args: AstExpr[] = [];
    if (this.peek().kind === 'rparen') {
      this.advance();
      return args;
    }
    for (;;) {
      if (this.peek().kind === 'rparen' || this.peek().kind === 'eof') break;
      args.push(this.parseExpression());
      if (this.peek().kind === 'comma') this.advance();
      else break;
    }
    if (this.peek().kind === 'rparen') {
      this.advance();
    } else {
      const token = this.peek();
      this.error(
        'E5005',
        token,
        'Add “)” to close this call.',
        'برای بستن این فراخوانی «)» را اضافه کنید.',
      );
    }
    return args;
  }

  private parsePrimary(): AstExpr {
    let expr = this.parseAtom();
    while (this.peek().kind === 'lbracket') {
      this.advance();
      const index = this.parseExpression();
      if (this.peek().kind === 'rbracket') {
        this.advance();
      } else {
        const close = this.peek();
        this.error(
          'E5005',
          close,
          'Add “]” to close the index.',
          'برای بستن اندیس «]» را اضافه کنید.',
        );
      }
      expr = { kind: 'index', target: expr, index };
    }
    while (this.peek().kind === 'dot') {
      this.advance();
      const propertyToken = this.peek();
      let property: string;
      if (propertyToken.kind === 'identifier' || propertyToken.kind === 'keyword') {
        this.advance();
        property = propertyToken.text;
      } else {
        this.error(
          'E5005',
          propertyToken,
          'Add a member name after “.”.',
          'بعد از «.» نام عضو را اضافه کنید.',
        );
        property = '?';
      }
      expr = { kind: 'member', target: expr, property };
    }
    return expr;
  }

  private parseAtom(): AstExpr {
    const token = this.peek();
    switch (token.kind) {
      case 'number':
        this.advance();
        return { kind: 'number', value: token.value ?? 0 };
      case 'string':
        this.advance();
        return { kind: 'string', value: token.text };
      case 'null':
        this.advance();
        return { kind: 'null' };
      case 'keyword':
        if (token.role === 'true') {
          this.advance();
          return { kind: 'boolean', value: true };
        }
        if (token.role === 'false') {
          this.advance();
          return { kind: 'boolean', value: false };
        }
        break;
      case 'identifier': {
        this.advance();
        const isStruct = this.language.types.structs.some(
          (item) => item.name === token.text,
        );
        if (this.peek().kind === 'lparen') {
          this.advance();
          const args = this.parseArguments();
          if (!this.language.features.functions) {
            this.featureError('functions', token);
          }
          return { kind: 'call', callee: token.text, args };
        }
        if (isStruct && this.peek().kind === 'lbrace') {
          this.advance();
          const fields: AstMapEntry[] = [];
          while (this.peek().kind !== 'rbrace' && this.peek().kind !== 'eof') {
            const keyToken = this.peek();
            let key: string;
            if (keyToken.kind === 'identifier' || keyToken.kind === 'keyword') {
              this.advance();
              key = keyToken.text;
            } else {
              const bad = this.advance();
              this.error(
                'E5004',
                bad,
                `I expected a field name here, but found ${this.displayEn(bad)}.`,
                `اینجا انتظار نام فیلد داشتم، اما ${this.displayFa(bad)} پیدا شد.`,
              );
              break;
            }
            if (this.peek().kind === 'colon') {
              this.advance();
            } else {
              const colon = this.peek();
              this.error(
                'E5005',
                colon,
                'Add “:” after the field name.',
                'بعد از نام فیلد «:» را اضافه کنید.',
              );
            }
            fields.push({ key, value: this.parseExpression() });
            if (this.peek().kind === 'comma') this.advance();
            else break;
          }
          if (this.peek().kind === 'rbrace') {
            this.advance();
          } else {
            const close = this.peek();
            this.error(
              'E5005',
              close,
              'Add “}” to close the struct value.',
              'برای بستن مقدار ساختار «}» را اضافه کنید.',
            );
          }
          return { kind: 'struct', typeName: token.text, fields };
        }
        return { kind: 'identifier', name: token.text };
      }
      case 'lparen': {
        this.advance();
        const inner = this.parseExpression();
        if (this.peek().kind === 'rparen') {
          this.advance();
        } else {
          const close = this.peek();
          this.error(
            'E5005',
            close,
            'Add “)” to close this group.',
            'برای بستن این گروه «)» را اضافه کنید.',
          );
        }
        return inner;
      }
      case 'lbracket': {
        this.advance();
        const items: AstExpr[] = [];
        while (this.peek().kind !== 'rbracket' && this.peek().kind !== 'eof') {
          items.push(this.parseExpression());
          if (this.peek().kind === 'comma') this.advance();
          else break;
        }
        if (this.peek().kind === 'rbracket') {
          this.advance();
        } else {
          const close = this.peek();
          this.error(
            'E5005',
            close,
            'Add “]” to close the list.',
            'برای بستن فهرست «]» را اضافه کنید.',
          );
        }
        if (!this.language.features.lists) {
          this.featureError('lists', token);
        }
        return { kind: 'list', items };
      }
      case 'lbrace': {
        this.advance();
        const entries: AstMapEntry[] = [];
        while (this.peek().kind !== 'rbrace' && this.peek().kind !== 'eof') {
          const keyToken = this.peek();
          let key: string;
          if (
            keyToken.kind === 'string' ||
            keyToken.kind === 'identifier' ||
            keyToken.kind === 'number' ||
            keyToken.kind === 'keyword'
          ) {
            this.advance();
            key = keyToken.text;
          } else {
            const bad = this.advance();
            this.error(
              'E5004',
              bad,
              `I expected a map key here, but found ${this.displayEn(bad)}.`,
              `اینجا انتظار کلید نگاشت داشتم، اما ${this.displayFa(bad)} پیدا شد.`,
              [
                'Map keys can be text in quotes or a name.',
                'کلید نگاشت می‌تواند متن داخل گیومه یا یک نام باشد.',
              ],
            );
            break;
          }
          if (this.peek().kind === 'colon') {
            this.advance();
          } else {
            const colonToken = this.peek();
            this.error(
              'E5005',
              colonToken,
              'Add “:” after the map key.',
              'بعد از کلید نگاشت «:» را اضافه کنید.',
            );
          }
          const value = this.parseExpression();
          entries.push({ key, value });
          if (this.peek().kind === 'comma') this.advance();
          else break;
        }
        if (this.peek().kind === 'rbrace') {
          this.advance();
        } else {
          const close = this.peek();
          this.error(
            'E5005',
            close,
            'Add “}” to close the map.',
            'برای بستن نگاشت «}» را اضافه کنید.',
          );
        }
        if (!this.language.features.maps) {
          this.featureError('maps', token);
        }
        return { kind: 'map', entries };
      }
      default:
        break;
    }
    this.error(
      'E5004',
      token,
      `I expected a value here, but found ${this.displayEn(token)}.`,
      `اینجا انتظار یک مقدار داشتم، اما ${this.displayFa(token)} پیدا شد.`,
      [
        'Try a number, text in quotes, true/false, or a name.',
        'یک عدد، متن داخل گیومه، true/false یا یک نام را امتحان کنید.',
      ],
    );
    if (!this.isExpressionStopper(token)) this.advance();
    return { kind: 'error' };
  }
}

export function parseProgramLocal(
  language: LanguageDefinition,
  source: string,
): ParseResult {
  const { tokens, diagnostics } = lex(language, source);
  const tokenViews = tokens
    .map(tokenView)
    .filter((view): view is TokenView => view !== null);
  const parser = new Parser(language, tokens);
  const statements = parser.parseStatements();
  const parserDiagnostics = (
    parser as unknown as { diagnostics: ParseDiagnostic[] }
  ).diagnostics;
  const allDiagnostics = [...diagnostics, ...parserDiagnostics];
  allDiagnostics.sort((a, b) => a.line - b.line || a.column - b.column);
  return {
    ok: allDiagnostics.length === 0,
    program: { statements },
    diagnostics: allDiagnostics,
    tokens: tokenViews,
  };
}

export function statementKinds(result: ParseResult): string[] {
  return result.program.statements.map((statement) => statement.kind);
}

export function generateGrammarSummary(language: LanguageDefinition): string {
  const word = (role: string) =>
    language.keywords[role]?.[language.keywordLanguage] ?? DEFAULT_KEYWORDS[role]?.[language.keywordLanguage] ?? role;
  const languages = Object.keys(language.keywords).sort();
  const block =
    language.syntaxStyle === 'braces'
      ? '"{" { statement } "}"'
      : 'NEWLINE INDENT { statement } DEDENT';
  const operators = [
    language.operators.arithmetic ? '"+" | "-" | "*" | "/" | "%" (arithmetic)' : '',
    language.operators.comparison ? '"==" | "!=" | "<" | "<=" | ">" | ">=" (comparison)' : '',
    language.operators.logical ? '"and" | "or" | "not" (logic)' : '',
  ].filter(Boolean);
  return [
    `(* Syntaxia grammar generated from IR v${language.irVersion} — ${language.name} (${language.id}) *)`,
    'program = { statement } ;',
    'statement = let | assign | print | if | while | function | return ;',
    `let = "${word('let')}" identifier "=" expression ;`,
    'assign = identifier "=" expression ;',
    `print = "${word('print')}" expression ;`,
    `if = "${word('if')}" expression block [ "${word('else')}" ( if | block ) ] ;`,
    `while = "${word('while')}" expression block ;`,
    `function = "${word('function')}" identifier "(" [ identifier { "," identifier } ] ")" block ;`,
    `return = "${word('return')}" [ expression ] ;`,
    `block = ${block} ;`,
    `boolean = "${word('true')}" | "${word('false')}" ;`,
    `operators = ${operators.length ? operators.join(' | ') : '(* none enabled *)'} ;`,
    `(* keywords in code: ${KEYWORD_ROLES.map((role) => `${role}="${word(role)}"`).join(', ')}; roles=${languages.length} *)`,
  ].join('\n');
}
