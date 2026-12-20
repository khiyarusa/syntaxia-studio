export type KeywordLanguage = 'en' | 'fa';

export type TypingMode = 'dynamic' | 'inferred' | 'strict';

export type TemplateKind =
  | 'education'
  | 'scripting'
  | 'game'
  | 'data'
  | 'systems'
  | 'web';

export type SyntaxStyle = 'indentation' | 'braces';

export const TEMPLATE_KINDS: TemplateKind[] = [
  'education',
  'scripting',
  'game',
  'data',
  'systems',
  'web',
];

export const TYPING_MODES: TypingMode[] = ['dynamic', 'inferred', 'strict'];

export const SYNTAX_STYLES: SyntaxStyle[] = ['indentation', 'braces'];

export interface LocalizedText {
  en: string;
  fa: string;
}

export interface Keyword {
  en: string;
  fa: string;
}

export interface FeatureFlags {
  functions: boolean;
  classes: boolean;
  lists: boolean;
  maps: boolean;
  files: boolean;
  network: boolean;
  async: boolean;
  generics: boolean;
  nullSafety: boolean;
}

export type FeatureKey = keyof FeatureFlags;

export const FEATURE_KEYS: FeatureKey[] = [
  'functions',
  'classes',
  'lists',
  'maps',
  'files',
  'network',
  'async',
  'generics',
  'nullSafety',
];

export interface OperatorFlags {
  arithmetic: boolean;
  comparison: boolean;
  logical: boolean;
  assignment: boolean;
}

export type OperatorKey = keyof OperatorFlags;

export const OPERATOR_KEYS: OperatorKey[] = [
  'arithmetic',
  'comparison',
  'logical',
  'assignment',
];

export function defaultOperatorFlags(): OperatorFlags {
  return {
    arithmetic: true,
    comparison: true,
    logical: true,
    assignment: true,
  };
}

export interface LanguageDefinition {
  irVersion: number;
  id: string;
  version: string;
  name: string;
  description: LocalizedText;
  templateKind: TemplateKind;
  keywordLanguage: KeywordLanguage;
  keywords: Record<string, Keyword>;
  syntaxStyle: SyntaxStyle;
  operators: OperatorFlags;
  typing: TypingMode;
  features: FeatureFlags;
}

export interface WorkspaceState {
  selectedBlockId: string | null;
  playgroundCode: string;
  playgroundOutput: string[];
}

export interface ProjectFile {
  formatVersion: number;
  revision: number;
  language: LanguageDefinition;
  workspace: WorkspaceState;
}

export type FixAction =
  | { type: 'setName'; value: string }
  | { type: 'setId'; value: string }
  | { type: 'setVersion'; value: string }
  | { type: 'setKeyword'; role: string; lang: KeywordLanguage; value: string }
  | { type: 'addKeyword'; role: string; en: string; fa: string }
  | { type: 'setFeature'; feature: string; value: boolean }
  | { type: 'setTyping'; value: TypingMode };

export interface FixSuggestion {
  action: FixAction;
  label: LocalizedText;
}

export interface Diagnostic {
  code: string;
  severity: 'error' | 'warning';
  path: string;
  message: LocalizedText;
  fix?: FixSuggestion;
}

export type LoadSource = 'project' | 'journal' | 'backup';

export interface LoadOutcome {
  project: ProjectFile;
  source: LoadSource;
  recovered: boolean;
  warnings: Diagnostic[];
}

export interface SaveOutcome {
  revision: number;
}

export interface AppInfo {
  name: string;
  version: string;
  platform: string;
  irVersion: number;
  projectFormatVersion: number;
}

export interface UserError {
  code: string;
  messageEn: string;
  messageFa: string;
}

export interface ProjectBridge {
  mode: 'desktop' | 'browser';
  appInfo(): Promise<AppInfo>;
  listTemplates(): Promise<LanguageDefinition[]>;
  createProject(templateId: string): Promise<ProjectFile>;
  loadProject(): Promise<LoadOutcome | null>;
  saveProject(project: ProjectFile): Promise<SaveOutcome>;
}

export const IR_VERSION = 1;
export const PROJECT_FORMAT_VERSION = 1;

export const KEYWORD_ROLES = [
  'let',
  'print',
  'if',
  'else',
  'while',
  'function',
  'return',
  'true',
  'false',
] as const;

export function isUserError(value: unknown): value is UserError {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.code === 'string' &&
    typeof candidate.messageEn === 'string' &&
    typeof candidate.messageFa === 'string'
  );
}

export function normalizeUserError(value: unknown): UserError {
  if (isUserError(value)) return value;
  if (typeof value === 'string') {
    try {
      const parsed: unknown = JSON.parse(value);
      if (isUserError(parsed)) return parsed;
    } catch {
      // Fall through to the friendly generic error below.
    }
  }
  return {
    code: 'E0000',
    messageEn: 'Something unexpected happened. Your work is still open — please try again.',
    messageFa: 'یک اتفاق غیرمنتظره افتاد. کار شما هنوز باز است — لطفاً دوباره تلاش کنید.',
  };
}
