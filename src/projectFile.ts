import type { ProjectFile, TypeDefinitions, UserError } from './bridge/types';
import {
  IR_VERSION,
  PACK_KEYS,
  PROJECT_FORMAT_VERSION,
  SYNTAX_STYLES,
  TEMPLATE_KINDS,
  defaultGrammarOptions,
  defaultOperatorFlags,
  defaultPackFlags,
  type GrammarOptions,
  type LocalizedText,
} from './bridge/types';

export type ParseResult =
  | { ok: true; project: ProjectFile }
  | { ok: false; error: UserError };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function invalidShape(path: string): UserError {
  return {
    code: 'E2005',
    messageEn: `This project file is incomplete or has an invalid value in “${path}”. Your file has not been changed.`,
    messageFa: `این فایل پروژه ناقص است یا مقدار نامعتبری در «${path}» دارد. فایل شما تغییری نکرده است.`,
  };
}

function findShapeProblem(value: unknown): string | null {
  if (!isRecord(value)) return 'project';
  const lang = value.language;
  if (!isRecord(lang)) return 'language';
  if (typeof lang.irVersion !== 'number') return 'language.irVersion';
  if (typeof lang.id !== 'string') return 'language.id';
  if (typeof lang.version !== 'string') return 'language.version';
  if (typeof lang.name !== 'string') return 'language.name';
  const desc = lang.description;
  if (!isRecord(desc) || typeof desc.en !== 'string' || typeof desc.fa !== 'string') {
    return 'language.description';
  }
  if (lang.keywordLanguage !== 'en' && lang.keywordLanguage !== 'fa') {
    return 'language.keywordLanguage';
  }
  if (!isRecord(lang.keywords)) return 'language.keywords';
  for (const [role, keyword] of Object.entries(lang.keywords)) {
    if (
      !isRecord(keyword) ||
      typeof keyword.en !== 'string' ||
      typeof keyword.fa !== 'string'
    ) {
      return `language.keywords.${role}`;
    }
  }
  if (lang.typing !== 'dynamic' && lang.typing !== 'inferred' && lang.typing !== 'strict') {
    return 'language.typing';
  }
  if (
    lang.templateKind !== undefined &&
    (typeof lang.templateKind !== 'string' ||
      !TEMPLATE_KINDS.includes(lang.templateKind as never))
  ) {
    return 'language.templateKind';
  }
  if (
    lang.syntaxStyle !== undefined &&
    (typeof lang.syntaxStyle !== 'string' ||
      !SYNTAX_STYLES.includes(lang.syntaxStyle as never))
  ) {
    return 'language.syntaxStyle';
  }
  if (lang.operators !== undefined) {
    if (!isRecord(lang.operators)) return 'language.operators';
    for (const key of ['arithmetic', 'comparison', 'logical', 'assignment']) {
      if (
        lang.operators[key] !== undefined &&
        typeof lang.operators[key] !== 'boolean'
      ) {
        return `language.operators.${key}`;
      }
    }
  }
  if (lang.features !== undefined && !isRecord(lang.features)) {
    return 'language.features';
  }
  if (lang.types !== undefined) {
    if (!isRecord(lang.types)) return 'language.types';
    const problem = findTypesProblem(lang.types);
    if (problem) return problem;
  }
  if (lang.packs !== undefined) {
    if (!isRecord(lang.packs)) return 'language.packs';
    for (const key of PACK_KEYS) {
      if (lang.packs[key] !== undefined && typeof lang.packs[key] !== 'boolean') {
        return `language.packs.${key}`;
      }
    }
  }
  if (lang.grammar !== undefined) {
    if (!isRecord(lang.grammar)) return 'language.grammar';
    const grammar = lang.grammar;
    if (
      grammar.comments !== undefined &&
      (!Array.isArray(grammar.comments) ||
        grammar.comments.some((prefix) => typeof prefix !== 'string'))
    ) {
      return 'language.grammar.comments';
    }
    for (const key of [
      'mixedKeywords',
      'hexNumbers',
      'binaryNumbers',
      'numericUnderscores',
      'singleQuotes',
    ]) {
      if (grammar[key] !== undefined && typeof grammar[key] !== 'boolean') {
        return `language.grammar.${key}`;
      }
    }
    if (
      grammar.associativity !== undefined &&
      grammar.associativity !== 'left' &&
      grammar.associativity !== 'right'
    ) {
      return 'language.grammar.associativity';
    }
  }
  if (value.workspace !== undefined) {
    if (!isRecord(value.workspace)) return 'workspace';
    const ws = value.workspace;
    if (ws.selectedBlockId !== undefined && ws.selectedBlockId !== null && typeof ws.selectedBlockId !== 'string') {
      return 'workspace.selectedBlockId';
    }
    if (ws.playgroundCode !== undefined && typeof ws.playgroundCode !== 'string') {
      return 'workspace.playgroundCode';
    }
    if (
      ws.playgroundOutput !== undefined &&
      (!Array.isArray(ws.playgroundOutput) ||
        ws.playgroundOutput.some((line) => typeof line !== 'string'))
    ) {
      return 'workspace.playgroundOutput';
    }
    if (ws.rtlCode !== undefined && typeof ws.rtlCode !== 'boolean') {
      return 'workspace.rtlCode';
    }
    for (const key of ['blocksJson', 'blockPastJson', 'blockFutureJson'] as const) {
      if (ws[key] !== undefined && typeof ws[key] !== 'string') {
        return `workspace.${key}`;
      }
    }
  }
  return null;
}

function mergeFeatures(partial: Partial<ProjectFile['language']['features']> | undefined) {
  return {
    functions: partial?.functions ?? false,
    classes: partial?.classes ?? false,
    lists: partial?.lists ?? false,
    maps: partial?.maps ?? false,
    files: partial?.files ?? false,
    network: partial?.network ?? false,
    async: partial?.async ?? false,
    generics: partial?.generics ?? false,
    nullSafety: partial?.nullSafety ?? false,
  };
}

function findTypesProblem(types: Record<string, unknown>): string | null {
  const lists: Array<[string, string]> = [
    ['structs', 'structs'],
    ['enums', 'enums'],
    ['unions', 'unions'],
  ];
  for (const [key, path] of lists) {
    const value = types[key];
    if (value === undefined) continue;
    if (!Array.isArray(value)) return `language.types.${path}`;
    for (const [index, item] of value.entries()) {
      if (!isRecord(item) || typeof item.name !== 'string') {
        return `language.types.${path}.${index}`;
      }
      if (key === 'structs') {
        if (!Array.isArray(item.fields)) return `language.types.structs.${index}.fields`;
        for (const [fieldIndex, field] of item.fields.entries()) {
          if (
            !isRecord(field) ||
            typeof field.name !== 'string' ||
            typeof field.type !== 'string'
          ) {
            return `language.types.structs.${index}.fields.${fieldIndex}`;
          }
        }
      } else if (key === 'enums') {
        if (
          !Array.isArray(item.variants) ||
          item.variants.some((variant) => typeof variant !== 'string')
        ) {
          return `language.types.enums.${index}.variants`;
        }
      } else {
        if (
          !Array.isArray(item.types) ||
          item.types.some((member) => typeof member !== 'string')
        ) {
          return `language.types.unions.${index}.types`;
        }
      }
    }
  }
  return null;
}

function normalizeTypes(partial: Partial<TypeDefinitions> | undefined): TypeDefinitions {
  return {
    structs: (partial?.structs ?? []).map((item) => ({
      name: item.name,
      fields: (item.fields ?? []).map((field) => ({
        name: field.name,
        type: field.type,
      })),
    })),
    enums: (partial?.enums ?? []).map((item) => ({
      name: item.name,
      variants: [...(item.variants ?? [])],
    })),
    unions: (partial?.unions ?? []).map((item) => ({
      name: item.name,
      types: [...(item.types ?? [])],
    })),
  };
}

function normalizePacks(partial: Partial<ProjectFile['language']['packs']> | undefined) {
  const defaults = defaultPackFlags();
  const result = { ...defaults };
  for (const key of PACK_KEYS) {
    result[key] = partial?.[key] ?? defaults[key];
  }
  return result;
}

function mergeOperators(partial: Partial<ProjectFile['language']['operators']> | undefined) {
  const defaults = defaultOperatorFlags();
  return {
    arithmetic: partial?.arithmetic ?? defaults.arithmetic,
    comparison: partial?.comparison ?? defaults.comparison,
    logical: partial?.logical ?? defaults.logical,
    assignment: partial?.assignment ?? defaults.assignment,
  };
}

function normalizeGrammar(partial: Partial<GrammarOptions> | undefined): GrammarOptions {
  const defaults = defaultGrammarOptions();
  return {
    comments: Array.isArray(partial?.comments)
      ? partial.comments.filter((prefix) => typeof prefix === 'string').slice(0, 8)
      : defaults.comments,
    mixedKeywords: partial?.mixedKeywords ?? defaults.mixedKeywords,
    hexNumbers: partial?.hexNumbers ?? defaults.hexNumbers,
    binaryNumbers: partial?.binaryNumbers ?? defaults.binaryNumbers,
    numericUnderscores: partial?.numericUnderscores ?? defaults.numericUnderscores,
    singleQuotes: partial?.singleQuotes ?? defaults.singleQuotes,
    associativity:
      partial?.associativity === 'right' ? 'right' : defaults.associativity,
  };
}

/** Plain-language summary of the v3 -> v4 project migration. */
export function migrationSummary(fromVersion: number): LocalizedText {
  if (fromVersion <= 1) {
    return {
      en: `This project was made with format ${fromVersion}. It was opened safely in the new format: your language, words and programs are unchanged, and new grammar choices were filled with friendly defaults.`,
      fa: `این پروژه با قالب ${fromVersion} ساخته شده بود. با خیال راحت در قالب تازه باز شد: زبان، واژه‌ها و برنامه‌هایت تغییری نکردند و انتخاب‌های تازهٔ دستور زبان با پیش‌فرض‌های دوستانه پر شدند.`,
    };
  }
  return {
    en: `This project already uses format ${fromVersion}; nothing needed changing.`,
    fa: `این پروژه از قالب ${fromVersion} استفاده می‌کند؛ نیازی به تغییر نبود.`,
  };
}

function normalizeProject(value: ProjectFile): ProjectFile {
  const language = value.language;
  const raw = value.language as Partial<ProjectFile['language']>;
  return {
    formatVersion: value.formatVersion,
    revision: value.revision,
    language: {
      ...language,
      irVersion:
        language.irVersion === undefined || language.irVersion === 1
          ? IR_VERSION
          : language.irVersion,
      templateKind: TEMPLATE_KINDS.includes(raw.templateKind as never)
        ? (raw.templateKind as ProjectFile['language']['templateKind'])
        : 'scripting',
      syntaxStyle: SYNTAX_STYLES.includes(raw.syntaxStyle as never)
        ? (raw.syntaxStyle as ProjectFile['language']['syntaxStyle'])
        : 'indentation',
      operators: mergeOperators(raw.operators),
      features: mergeFeatures(language.features),
      types: normalizeTypes(raw.types),
      packs: normalizePacks(raw.packs),
      grammar: normalizeGrammar(raw.grammar),
    },
    workspace: {
      selectedBlockId: value.workspace?.selectedBlockId ?? null,
      playgroundCode: value.workspace?.playgroundCode ?? '',
      playgroundOutput: value.workspace?.playgroundOutput ?? [],
      rtlCode: value.workspace?.rtlCode ?? false,
      ...(typeof value.workspace?.blocksJson === 'string'
        ? { blocksJson: value.workspace.blocksJson }
        : {}),
      ...(typeof value.workspace?.blockPastJson === 'string'
        ? { blockPastJson: value.workspace.blockPastJson }
        : {}),
      ...(typeof value.workspace?.blockFutureJson === 'string'
        ? { blockFutureJson: value.workspace.blockFutureJson }
        : {}),
    },
  };
}

/** Browser-side mirror of `parse_project_json` from the Rust core. */
export function parseProjectJson(raw: string): ParseResult {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return {
      ok: false,
      error: {
        code: 'E2003',
        messageEn:
          'This project file is not valid JSON. We kept your file safe and did not change it.',
        messageFa:
          'این فایل پروژه JSON معتبری نیست. فایل شما محفوظ ماند و تغییری نکرد.',
      },
    };
  }

  if (!isRecord(value) || !('formatVersion' in value)) {
    return {
      ok: false,
      error: {
        code: 'E2002',
        messageEn:
          'This file has no project format version, so it may be from an early build. We kept it unchanged.',
        messageFa:
          'این فایل نسخهٔ قالب پروژه را ندارد و ممکن است از نسخه‌های اولیه باشد. آن را تغییری ندادیم.',
      },
    };
  }
  const formatVersion = value.formatVersion;
  if (typeof formatVersion !== 'number' || !Number.isInteger(formatVersion) || formatVersion < 0) {
    return { ok: false, error: invalidShape('formatVersion') };
  }
  if (formatVersion > PROJECT_FORMAT_VERSION) {
    return {
      ok: false,
      error: {
        code: 'E2001',
        messageEn: `This project was created with a newer version of Syntaxia Studio (format ${formatVersion}). Update the app to open it. Your file has not been changed.`,
        messageFa: `این پروژه با نسخهٔ جدیدتری از سینتاکسیا استودیو ساخته شده است (قالب ${formatVersion}). برای باز کردن آن برنامه را به‌روزرسانی کنید. فایل شما تغییری نکرده است.`,
      },
    };
  }
  if (formatVersion < PROJECT_FORMAT_VERSION) {
    return {
      ok: false,
      error: {
        code: 'E2004',
        messageEn: `This project uses older format ${formatVersion}, which this version cannot migrate yet. Your file has not been changed.`,
        messageFa: `این پروژه از قالب قدیمی‌تر ${formatVersion} استفاده می‌کند که این نسخه هنوز نمی‌تواند آن را مهاجرت دهد. فایل شما تغییری نکرده است.`,
      },
    };
  }

  const problem = findShapeProblem(value);
  if (problem) {
    return { ok: false, error: invalidShape(problem) };
  }
  if (typeof value.revision !== 'number' || !Number.isInteger(value.revision) || value.revision < 0) {
    return { ok: false, error: invalidShape('revision') };
  }

  return { ok: true, project: normalizeProject(value as unknown as ProjectFile) };
}

export function serializeProject(project: ProjectFile): string {
  return `${JSON.stringify(project, null, 2)}\n`;
}
