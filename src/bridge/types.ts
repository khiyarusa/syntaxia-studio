import type { PackageActionResult, PackageCatalogResult } from '../packages';
import type { GalleryState } from '../gallery';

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

export interface StructField {
  name: string;
  type: string;
}

export interface StructDefinition {
  name: string;
  fields: StructField[];
}

export interface EnumDefinition {
  name: string;
  variants: string[];
}

export interface UnionDefinition {
  name: string;
  types: string[];
}

export interface TypeDefinitions {
  structs: StructDefinition[];
  enums: EnumDefinition[];
  unions: UnionDefinition[];
}

export type TypeExpr =
  | { kind: 'named'; name: string; args?: TypeExpr[] }
  | { kind: 'nullable'; inner: TypeExpr }
  | { kind: 'union'; options: TypeExpr[] };

export interface PackFlags {
  core: boolean;
  math: boolean;
  strings: boolean;
  lists: boolean;
  json: boolean;
  dates: boolean;
  files: boolean;
  http: boolean;
  games: boolean;
  ui: boolean;
  automation: boolean;
  sqlite: boolean;
  crypto: boolean;
}

export type PackKey = keyof PackFlags;

export const PACK_KEYS: PackKey[] = [
  'core',
  'math',
  'strings',
  'lists',
  'json',
  'dates',
  'files',
  'http',
  'games',
  'ui',
  'automation',
  'sqlite',
  'crypto',
];

export function defaultPackFlags(): PackFlags {
  return {
    core: true,
    math: true,
    strings: true,
    lists: true,
    json: true,
    dates: true,
    files: true,
    http: true,
    games: true,
    ui: true,
    automation: false,
    sqlite: false,
    crypto: true,
  };
}

export type Associativity = 'left' | 'right';

export interface GrammarOptions {
  comments: string[];
  mixedKeywords: boolean;
  hexNumbers: boolean;
  binaryNumbers: boolean;
  numericUnderscores: boolean;
  singleQuotes: boolean;
  associativity: Associativity;
}

export function defaultGrammarOptions(): GrammarOptions {
  return {
    comments: ['#', '//'],
    mixedKeywords: false,
    hexNumbers: true,
    binaryNumbers: true,
    numericUnderscores: true,
    singleQuotes: true,
    associativity: 'left',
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
  types: TypeDefinitions;
  packs: PackFlags;
  grammar?: GrammarOptions;
}

export interface WorkspaceState {
  selectedBlockId: string | null;
  playgroundCode: string;
  playgroundOutput: string[];
  rtlCode: boolean;
  blocksJson?: string;
  blockPastJson?: string;
  blockFutureJson?: string;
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
  | { type: 'setOperator'; operator: string; value: boolean }
  | { type: 'setPack'; pack: string; value: boolean }
  | { type: 'setTyping'; value: TypingMode }
  | { type: 'setTypes'; types: TypeDefinitions }
  | { type: 'setGrammar'; patch: Partial<GrammarOptions> };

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

export interface ParseDiagnostic {
  code: string;
  severity: 'error';
  line: number;
  column: number;
  message: LocalizedText;
  hint?: LocalizedText;
}

export interface TokenView {
  kind: 'keyword' | 'identifier' | 'number' | 'string' | 'operator' | 'punctuation';
  text: string;
  line: number;
  column: number;
}

export interface AstMapEntry {
  key: string;
  value: AstExpr;
}

export type AstExpr =
  | { kind: 'number'; value: number }
  | { kind: 'string'; value: string }
  | { kind: 'boolean'; value: boolean }
  | { kind: 'identifier'; name: string }
  | { kind: 'list'; items: AstExpr[] }
  | { kind: 'map'; entries: AstMapEntry[] }
  | { kind: 'unary'; op: string; operand: AstExpr }
  | { kind: 'binary'; op: string; left: AstExpr; right: AstExpr }
  | { kind: 'call'; callee: string; args: AstExpr[] }
  | { kind: 'index'; target: AstExpr; index: AstExpr }
  | { kind: 'member'; target: AstExpr; property: string }
  | {
      kind: 'struct';
      typeName: string;
      fields: AstMapEntry[];
    }
  | { kind: 'null' }
  | { kind: 'error' };

export type AstStatement =
  | {
      kind: 'let';
      name: string;
      value: AstExpr;
      typeAnnotation?: TypeExpr;
      line: number;
      column: number;
    }
  | { kind: 'assign'; name: string; value: AstExpr; line: number; column: number }
  | {
      kind: 'indexAssign';
      name: string;
      index: AstExpr;
      value: AstExpr;
      line: number;
      column: number;
    }
  | { kind: 'print'; value: AstExpr; line: number; column: number }
  | {
      kind: 'if';
      condition: AstExpr;
      thenBranch: AstStatement[];
      elseBranch: AstStatement[];
      line: number;
      column: number;
    }
  | {
      kind: 'while';
      condition: AstExpr;
      body: AstStatement[];
      line: number;
      column: number;
    }
  | {
      kind: 'function';
      name: string;
      params: string[];
      typeParams?: string[];
      paramTypes?: Array<TypeExpr | null>;
      returnType?: TypeExpr;
      body: AstStatement[];
      line: number;
      column: number;
    }
  | { kind: 'return'; value: AstExpr | null; line: number; column: number }
  | { kind: 'error' };

export interface AstProgram {
  statements: AstStatement[];
}

export interface ParseResult {
  ok: boolean;
  program: AstProgram;
  diagnostics: ParseDiagnostic[];
  tokens: TokenView[];
}

export interface RunPermissions {
  fileRead?: boolean;
  fileWrite?: boolean;
  network?: boolean;
}

export interface RunOptions {
  permissions?: RunPermissions;
  maxSteps?: number;
}

export interface RuntimeDiagnostic {
  code: string;
  line: number;
  column: number;
  message: LocalizedText;
  hint?: LocalizedText;
  permission?: string;
}

export interface TraceStep {
  step: number;
  kind: string;
  line: number;
  column: number;
  variables: Record<string, string>;
  outputCount: number;
  callStack: string[];
}

export interface RunResult {
  ok: boolean;
  output: string[];
  variables: Record<string, string>;
  steps: TraceStep[];
  diagnostics: RuntimeDiagnostic[];
}

export interface TypeDiagnostic {
  code: string;
  line: number;
  column: number;
  message: LocalizedText;
  hint?: LocalizedText;
  example?: string;
}

export interface TypeCheckResult {
  ok: boolean;
  mode: TypingMode;
  diagnostics: TypeDiagnostic[];
  inferred: Record<string, string>;
}

export interface CodegenDiagnostic {
  code: string;
  line: number;
  column: number;
  message: LocalizedText;
  hint?: LocalizedText;
  example?: string;
}

export interface CodegenOutput {
  ok: boolean;
  code: string;
  diagnostics: CodegenDiagnostic[];
}

export type OptimizationLevel = 'debug' | 'release' | 'size';

export interface NativeBuildResult {
  ok: boolean;
  executablePath: string | null;
  sourcePath: string | null;
  rustSource: string;
  diagnostics: CodegenDiagnostic[];
  compilerOutput: string | null;
  compileMs: number;
  optimization: OptimizationLevel;
}

export interface WebExportResult {
  ok: boolean;
  widgetPath: string | null;
  wasmPath: string | null;
  sourcePath: string | null;
  wasmBytes: number;
  diagnostics: CodegenDiagnostic[];
  compilerOutput: string | null;
  compileMs: number;
}

export interface VscodeExportResult {
  ok: boolean;
  folderPath: string | null;
  vsixPath: string | null;
  vsixBytes: number;
  files: string[];
  diagnostics: Diagnostic[];
  elapsedMs: number;
}

export interface DocsExportResult {
  ok: boolean;
  folderPath: string | null;
  files: string[];
  exampleCount: number;
  diagnostics: Diagnostic[];
  elapsedMs: number;
}

export interface ProjectBridge {
  mode: 'desktop' | 'browser';
  appInfo(): Promise<AppInfo>;
  listTemplates(): Promise<LanguageDefinition[]>;
  createProject(templateId: string): Promise<ProjectFile>;
  loadProject(): Promise<LoadOutcome | null>;
  saveProject(project: ProjectFile): Promise<SaveOutcome>;
  parseProgram(language: LanguageDefinition, source: string): Promise<ParseResult>;
  runProgram(
    language: LanguageDefinition,
    source: string,
    options?: RunOptions,
  ): Promise<RunResult>;
  checkTypes(language: LanguageDefinition, source: string): Promise<TypeCheckResult>;
  generateRust(language: LanguageDefinition, source: string): Promise<CodegenOutput>;
  buildNative(
    language: LanguageDefinition,
    source: string,
    optimization?: OptimizationLevel,
  ): Promise<NativeBuildResult>;
  exportWeb(language: LanguageDefinition, source: string): Promise<WebExportResult>;
  exportVscode(language: LanguageDefinition): Promise<VscodeExportResult>;
  exportDocs(language: LanguageDefinition): Promise<DocsExportResult>;
  listPackages(): Promise<PackageCatalogResult>;
  installPackage(packageId: string, allowSensitive?: boolean): Promise<PackageActionResult>;
  uninstallPackage(packageId: string): Promise<PackageActionResult>;
  loadGalleryState(): Promise<GalleryState>;
  saveGalleryState(state: GalleryState): Promise<void>;
}

export const IR_VERSION = 2;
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
