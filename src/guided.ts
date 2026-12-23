import type {
  KeywordLanguage,
  LanguageDefinition,
  ProjectFile,
} from './bridge/types';
import { PROJECT_FORMAT_VERSION } from './bridge/types';
import { validateLanguage, applyFix } from './validation';
import { cloneTemplate } from './templates';
import { buildSampleSource } from './components/SamplePreview';

export const GUIDED_BASE_IDS = ['calc', 'chatty', 'quest', 'parsi', 'kiddo'] as const;
/** Beginner guide offers three clear starting styles; the rest stay in the template picker. */
export const GUIDED_OFFERED_IDS = ['calc', 'chatty', 'kiddo'] as const;

export interface GuidedWordChoices {
  print: string;
  if: string;
  while: string;
}

export interface GuidedAnswers {
  name: string;
  baseId: string;
  words: GuidedWordChoices;
}

const KEYWORD_RE = /^[\p{L}_][\p{L}\p{N}_]*$/u;

function sanitizeWord(raw: string, fallback: string): string {
  const trimmed = raw.trim();
  if (KEYWORD_RE.test(trimmed)) return trimmed;
  let out = '';
  for (const ch of Array.from(trimmed)) {
    if (/[\p{L}_]/u.test(ch) || (out.length > 0 && /[\p{N}]/u.test(ch))) out += ch;
  }
  if (out.length === 0) out = fallback;
  if (!/^[\p{L}_]/u.test(Array.from(out)[0] ?? '')) out = `_${out}`;
  if (!KEYWORD_RE.test(out)) out = fallback;
  return out;
}

function uniqueWord(base: string, taken: Set<string>): string {
  if (!taken.has(base.toLowerCase())) return base;
  for (let n = 2; n < 10_000; n += 1) {
    const candidate = `${base}_${n}`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
  return `${base}_x`;
}

function slugFor(base: LanguageDefinition, name: string): string {
  let out = '';
  let dash = false;
  for (const ch of Array.from(name.trim())) {
    const code = ch.charCodeAt(0);
    const isAsciiNum = code >= 48 && code <= 57;
    const isAsciiAlpha = (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
    if (isAsciiNum || isAsciiAlpha) {
      out += ch.toLowerCase();
      dash = false;
    } else if (out.length > 0 && !dash) {
      out += '-';
      dash = true;
    }
  }
  out = out.replace(/-+$/g, '').slice(0, 32).replace(/-+$/g, '');
  if (out.length === 0 || !/^[a-z]/.test(out)) out = `${base.id}-yours`.slice(0, 40);
  if (out.length > 48) out = out.slice(0, 48).replace(/-+$/g, '');
  return out;
}

/**
 * Builds a valid language definition from friendly wizard answers. Any empty,
 * invalid or duplicate word is repaired with a deterministic fallback so the
 * wizard can never produce a broken language.
 */
export function buildGuidedLanguage(
  baseTemplate: LanguageDefinition,
  answers: GuidedAnswers,
): LanguageDefinition {
  const language = cloneTemplate(baseTemplate);
  const trimmedName = answers.name.trim();
  language.name = trimmedName.length === 0 ? `My ${baseTemplate.name}` : Array.from(trimmedName).slice(0, 80).join('');
  language.id = slugFor(baseTemplate, language.name);
  language.version = '0.1.0';
  const keywordLang: KeywordLanguage = baseTemplate.keywordLanguage;

  const setWord = (role: 'print' | 'if' | 'while', requested: string) => {
    const existing = language.keywords[role];
    if (!existing) return;
    const fallback = baseTemplate.keywords[role]?.[keywordLang] ?? role;
    const taken = new Set<string>();
    for (const [otherRole, keyword] of Object.entries(language.keywords)) {
      if (otherRole === role) continue;
      taken.add(keyword[keywordLang].toLowerCase());
    }
    const sanitized = sanitizeWord(requested, fallback);
    const unique = uniqueWord(sanitized, taken);
    language.keywords[role] = { ...existing, [keywordLang]: unique };
  };

  setWord('print', answers.words.print);
  setWord('if', answers.words.if);
  setWord('while', answers.words.while);

  // Apply any remaining safe validation fixes until the definition is clean.
  let guard = 0;
  for (;;) {
    const errors = validateLanguage(language).filter((item) => item.severity === 'error');
    if (errors.length === 0 || guard >= 20) break;
    const fixable = errors.find((item) => item.fix);
    if (!fixable?.fix) break;
    const fixed = applyFix(language, fixable.fix);
    if (JSON.stringify(fixed) === JSON.stringify(language)) break;
    Object.assign(language, fixed);
    guard += 1;
  }
  return language;
}

export function buildGuidedProject(
  baseTemplate: LanguageDefinition,
  answers: GuidedAnswers,
  sampleLang: 'en' | 'fa',
): ProjectFile {
  const language = buildGuidedLanguage(baseTemplate, answers);
  return {
    formatVersion: PROJECT_FORMAT_VERSION,
    revision: 1,
    language,
    workspace: {
      selectedBlockId: null,
      playgroundCode: buildSampleSource(language, sampleLang),
      playgroundOutput: [],
      rtlCode: false,
    },
  };
}

export function findGuidedBase(
  templates: LanguageDefinition[],
  id: string,
): LanguageDefinition | undefined {
  return templates.find((template) => template.id === id);
}
