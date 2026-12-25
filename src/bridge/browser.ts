import type {
  AppInfo,
  CodegenDiagnostic,
  CodegenOutput,
  Diagnostic,
  LanguageDefinition,
  LoadOutcome,
  LoadSource,
  NativeBuildResult,
  OptimizationLevel,
  ParseResult,
  ProjectBridge,
  RunOptions,
  RunResult,
  ProjectFile,
  SaveOutcome,
  TypeCheckResult,
  DocsExportResult,
  UserError,
  VscodeExportResult,
  WebExportResult,
} from './types';
import { PROJECT_FORMAT_VERSION } from './types';
import { parseProjectJson, serializeProject } from '../projectFile';
import { IR_VERSION, defaultGrammarOptions } from './types';
import { cloneTemplate, findTemplate, TEMPLATES } from '../templates';
import { parseProgramLocal } from '../parser';
import { runProgramLocal } from '../interpreter';
import {
  BUILTIN_PACKAGES,
  parseLock,
  resolveInstall,
  resolveUninstall,
  serializeLock,
} from '../packages';
import type { PackageActionResult, PackageCatalogResult } from '../packages';
import { normalizeGalleryState, type GalleryState } from '../gallery';
import { checkTypesLocal } from '../typeChecker';

const KEY_PREFIX = 'syntaxia.studio.v1';
const PROJECT_KEY = `${KEY_PREFIX}.project`;
const JOURNAL_KEY = `${KEY_PREFIX}.journal`;
const BACKUP_KEY = `${KEY_PREFIX}.backup`;
const CORRUPT_PROJECT_KEY = `${KEY_PREFIX}.project.corrupt`;
const CORRUPT_JOURNAL_KEY = `${KEY_PREFIX}.journal.corrupt`;
const PACKAGES_KEY = `${KEY_PREFIX}.packages`;
const GALLERY_KEY = `${KEY_PREFIX}.gallery`;

const DOCS_BROWSER_ERROR: Diagnostic = {
  code: 'E9100',
  severity: 'error',
  path: 'language',
  message: {
    en: 'Exporting the documentation folder runs in the Windows desktop app. The in-app guide, reference and runnable cookbook work right here in the browser preview.',
    fa: 'خروجی گرفتن پوشهٔ مستندات در برنامهٔ دسکتاپ ویندوز انجام می‌شود. راهنما، مرجع و دفترچهٔ اجرایی همین‌جا در پیش‌نمایش مرورگر کار می‌کنند.',
  },
};

const VSCODE_BROWSER_ERROR: Diagnostic = {
  code: 'E9000',
  severity: 'error',
  path: 'language',
  message: {
    en: 'VS Code extension generation runs in the Windows desktop app. Open this project there to generate the extension folder and VSIX package.',
    fa: 'تولید افزونهٔ VS Code در برنامهٔ دسکتاپ ویندوز انجام می‌شود. پروژه را همانجا باز کنید تا پوشهٔ افزونه و بستهٔ VSIX ساخته شود.',
  },
};

const WEB_BROWSER_ERROR: CodegenDiagnostic = {
  code: 'E8010',
  line: 1,
  column: 1,
  message: {
    en: 'WebAssembly widgets are compiled in the Windows desktop app. Share links and the embeddable playground widget work right here in the browser preview.',
    fa: 'ویجت‌های WebAssembly در برنامهٔ دسکتاپ ویندوز کامپایل می‌شوند. پیوند اشتراک و ویجت جاسازی‌پذیر زمین بازی همین‌جا در پیش‌نمایش مرورگر کار می‌کنند.',
  },
};

const NATIVE_BROWSER_ERROR: CodegenDiagnostic = {
  code: 'E8000',
  line: 1,
  column: 1,
  message: {
    en: 'Native Rust generation and executable builds run in the Windows desktop app. Open this project there to build a native app.',
    fa: 'تولید کد Rust و ساخت فایل اجرایی فقط در برنامهٔ دسکتاپ ویندوز انجام می‌شود. پروژه را همانجا باز کنید تا برنامهٔ بومی بسازید.',
  },
};

export const BROWSER_STORAGE_KEYS = {
  project: PROJECT_KEY,
  journal: JOURNAL_KEY,
  backup: BACKUP_KEY,
  corruptProject: CORRUPT_PROJECT_KEY,
  corruptJournal: CORRUPT_JOURNAL_KEY,
  packages: PACKAGES_KEY,
  gallery: GALLERY_KEY,
} as const;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function browserSaveError(): UserError {
  return {
    code: 'E3002',
    messageEn:
      "We couldn't save your project in this browser. Nothing was lost — your work is still open. Check browser storage space and try again.",
    messageFa:
      'نتوانستیم پروژه را در این مرورگر ذخیره کنیم. چیزی از دست نرفت — کار شما هنوز باز است. فضای ذخیره‌سازی مرورگر را بررسی کنید و دوباره تلاش کنید.',
  };
}

function browserAllCorruptError(): UserError {
  return {
    code: 'E3003',
    messageEn:
      'We found saved project data, but none could be opened safely. We kept it unchanged so nothing is lost. You can start a new language; the old data stays in browser storage.',
    messageFa:
      'داده‌های ذخیره‌شده پیدا شد، اما هیچ‌کدام با خیال راحت باز نشدند. آن‌ها را تغییر ندادیم تا چیزی از دست نرود. می‌توانید زبان جدیدی شروع کنید؛ داده‌های قبلی در حافظهٔ مرورگر می‌مانند.',
  };
}

function corruptWarning(fileName: string): Diagnostic {
  return {
    code: 'W3001',
    severity: 'warning',
    path: fileName,
    message: {
      en: `The file “${fileName}” could not be opened, so we looked for another copy.`,
      fa: `فایل «${fileName}» باز نشد، بنابراین نسخهٔ دیگری را بررسی کردیم.`,
    },
  };
}

function recoveryNotice(): Diagnostic {
  return {
    code: 'W3002',
    severity: 'warning',
    path: 'autosave.journal.json',
    message: {
      en: 'We restored your latest automatic draft, which was newer than the last saved copy.',
      fa: 'آخرین پیش‌نویس خودکار شما که از آخرین نسخهٔ ذخیره‌شده جدیدتر بود، بازیابی شد.',
    },
  };
}

interface Candidate {
  source: LoadSource;
  project: ProjectFile;
}

export function createBrowserBridge(storage?: StorageLike): ProjectBridge {
  const store: StorageLike =
    storage ??
    (typeof window !== 'undefined'
      ? window.localStorage
      : {
          getItem: () => null,
          setItem: () => undefined,
          removeItem: () => undefined,
        });

  return {
    mode: 'browser',

    async appInfo(): Promise<AppInfo> {
      return {
        name: 'Syntaxia Studio',
        version: '7.0.0',
        platform: 'web',
        irVersion: IR_VERSION,
        projectFormatVersion: PROJECT_FORMAT_VERSION,
      };
    },

    async listTemplates(): Promise<LanguageDefinition[]> {
      return TEMPLATES;
    },

    async createProject(templateId: string): Promise<ProjectFile> {
      const template = findTemplate(templateId);
      if (!template) {
        throw {
          code: 'E4002',
          messageEn: `We couldn't find the “${templateId}” starter language. Pick one of the built-in languages and try again.`,
          messageFa: `زبان شروع «${templateId}» را پیدا نکردیم. یکی از زبان‌های داخلی را انتخاب کنید و دوباره تلاش کنید.`,
        } satisfies UserError;
      }
      return {
        formatVersion: PROJECT_FORMAT_VERSION,
        revision: 1,
        language: {
          ...cloneTemplate(template),
          grammar: { ...defaultGrammarOptions(), ...(template.grammar ?? {}) },
        },
        workspace: {
          selectedBlockId: null,
          playgroundCode: '',
          playgroundOutput: [],
          rtlCode: false,
        },
      };
    },

    async loadProject(): Promise<LoadOutcome | null> {
      const files: Array<[string, LoadSource, string]> = [
        ['project.json', 'project', PROJECT_KEY],
        ['autosave.journal.json', 'journal', JOURNAL_KEY],
        ['project.backup.json', 'backup', BACKUP_KEY],
      ];
      const candidates: Candidate[] = [];
      const warnings: Diagnostic[] = [];
      let anyFileExisted = false;

      for (const [fileName, source, key] of files) {
        let raw: string | null = null;
        try {
          raw = store.getItem(key);
        } catch {
          anyFileExisted = true;
          if (source !== 'backup') warnings.push(corruptWarning(fileName));
          continue;
        }
        if (raw === null) continue;
        anyFileExisted = true;
        const parsed = parseProjectJson(raw);
        if (parsed.ok) {
          candidates.push({ source, project: parsed.project });
        } else if (source !== 'backup') {
          warnings.push(corruptWarning(fileName));
        }
      }

      if (candidates.length === 0) {
        if (anyFileExisted) throw browserAllCorruptError();
        return null;
      }

      const projectCandidate = candidates.find((c) => c.source === 'project');
      const journalCandidate = candidates.find((c) => c.source === 'journal');

      if (
        projectCandidate &&
        journalCandidate &&
        projectCandidate.project.revision === journalCandidate.project.revision &&
        JSON.stringify(projectCandidate.project) === JSON.stringify(journalCandidate.project)
      ) {
        return {
          project: projectCandidate.project,
          source: 'project',
          recovered: false,
          warnings,
        };
      }

      const rank: Record<LoadSource, number> = { project: 2, journal: 1, backup: 0 };
      const chosen = [...candidates].sort((a, b) => {
        if (b.project.revision !== a.project.revision) {
          return b.project.revision - a.project.revision;
        }
        return rank[b.source] - rank[a.source];
      })[0];

      const recovered = chosen.source !== 'project';
      if (recovered && chosen.source === 'journal') {
        const hasProjectWarning = warnings.some((w) => w.path === 'project.json');
        if (!hasProjectWarning) warnings.unshift(recoveryNotice());
      }
      return {
        project: chosen.project,
        source: chosen.source,
        recovered,
        warnings,
      };
    },

    async saveProject(project: ProjectFile): Promise<SaveOutcome> {
      if (project.formatVersion !== PROJECT_FORMAT_VERSION) {
        throw {
          code: 'E3004',
          messageEn:
            'This project uses a format this version cannot save. Update Syntaxia Studio and try again.',
          messageFa:
            'این پروژه از قالبی استفاده می‌کند که این نسخه نمی‌تواند ذخیره کند. سینتاکسیا استودیو را به‌روزرسانی کنید و دوباره تلاش کنید.',
        } satisfies UserError;
      }

      try {
        const existingProject = store.getItem(PROJECT_KEY);
        if (existingProject !== null) {
          if (parseProjectJson(existingProject).ok) {
            store.setItem(BACKUP_KEY, existingProject);
          } else {
            store.setItem(CORRUPT_PROJECT_KEY, existingProject);
          }
        }
        const existingJournal = store.getItem(JOURNAL_KEY);
        if (existingJournal !== null && !parseProjectJson(existingJournal).ok) {
          store.setItem(CORRUPT_JOURNAL_KEY, existingJournal);
        }

        const json = serializeProject(project);
        store.setItem(JOURNAL_KEY, json);
        store.setItem(PROJECT_KEY, json);
        store.removeItem(JOURNAL_KEY);
      } catch (error) {
        if (typeof error === 'object' && error !== null && 'code' in error) {
          throw error;
        }
        throw browserSaveError();
      }
      return { revision: project.revision };
    },

    async parseProgram(
      language: LanguageDefinition,
      source: string,
    ): Promise<ParseResult> {
      return parseProgramLocal(language, source);
    },

    async runProgram(
      language: LanguageDefinition,
      source: string,
      options?: RunOptions,
    ): Promise<RunResult> {
      return runProgramLocal(language, source, options);
    },

    async checkTypes(
      language: LanguageDefinition,
      source: string,
    ): Promise<TypeCheckResult> {
      return checkTypesLocal(language, source);
    },

    async generateRust(_language: LanguageDefinition, _source: string): Promise<CodegenOutput> {
      return { ok: false, code: '', diagnostics: [NATIVE_BROWSER_ERROR] };
    },

    async buildNative(
      _language: LanguageDefinition,
      _source: string,
      optimization: OptimizationLevel = 'release',
    ): Promise<NativeBuildResult> {
      return {
        ok: false,
        executablePath: null,
        sourcePath: null,
        rustSource: '',
        diagnostics: [NATIVE_BROWSER_ERROR],
        compilerOutput: null,
        compileMs: 0,
        optimization,
      };
    },

    async exportWeb(_language: LanguageDefinition, _source: string): Promise<WebExportResult> {
      return {
        ok: false,
        widgetPath: null,
        wasmPath: null,
        sourcePath: null,
        wasmBytes: 0,
        diagnostics: [WEB_BROWSER_ERROR],
        compilerOutput: null,
        compileMs: 0,
      };
    },

    async exportVscode(_language: LanguageDefinition): Promise<VscodeExportResult> {
      return {
        ok: false,
        folderPath: null,
        vsixPath: null,
        vsixBytes: 0,
        files: [],
        diagnostics: [VSCODE_BROWSER_ERROR],
        elapsedMs: 0,
      };
    },

    async exportDocs(_language: LanguageDefinition): Promise<DocsExportResult> {
      return {
        ok: false,
        folderPath: null,
        files: [],
        exampleCount: 0,
        diagnostics: [DOCS_BROWSER_ERROR],
        elapsedMs: 0,
      };
    },

    async listPackages(): Promise<PackageCatalogResult> {
      let raw: string | null = null;
      try {
        raw = store.getItem(PACKAGES_KEY);
      } catch {
        raw = null;
      }
      return { catalog: BUILTIN_PACKAGES, installed: parseLock(raw) };
    },

    async installPackage(
      packageId: string,
      allowSensitive = false,
    ): Promise<PackageActionResult> {
      const installedRaw = safePackageRead(store);
      const installed = parseLock(installedRaw);
      const result = resolveInstall(BUILTIN_PACKAGES, installed, packageId, allowSensitive);
      if (!result.ok) return result;
      try {
        store.setItem(PACKAGES_KEY, serializeLock(result.installed));
      } catch {
        return {
          ...result,
          ok: false,
          added: [],
          diagnostics: [
            ...result.diagnostics,
            {
              code: 'E1109',
              severity: 'error',
              packageId,
              message: {
                en: "We couldn't save the installed packages in this browser. Nothing changed.",
                fa: 'نتوانستیم بسته‌های نصب‌شده را در این مرورگر ذخیره کنیم. چیزی تغییر نکرد.',
              },
            },
          ],
        };
      }
      return result;
    },

    async uninstallPackage(packageId: string): Promise<PackageActionResult> {
      const installed = parseLock(safePackageRead(store));
      const result = resolveUninstall(BUILTIN_PACKAGES, installed, packageId);
      if (!result.ok) return result;
      try {
        store.setItem(PACKAGES_KEY, serializeLock(result.installed));
      } catch {
        return {
          ...result,
          ok: false,
          diagnostics: [
            {
              code: 'E1109',
              severity: 'error',
              packageId,
              message: {
                en: "We couldn't save the installed packages in this browser. Nothing changed.",
                fa: 'نتوانستیم بسته‌های نصب‌شده را در این مرورگر ذخیره کنیم. چیزی تغییر نکرد.',
              },
            },
          ],
        };
      }
      return result;
    },

    async loadGalleryState(): Promise<GalleryState> {
      let raw: string | null = null;
      try {
        raw = store.getItem(GALLERY_KEY);
      } catch {
        raw = null;
      }
      if (!raw) return normalizeGalleryState(null);
      try {
        return normalizeGalleryState(JSON.parse(raw));
      } catch {
        return normalizeGalleryState(null);
      }
    },

    async saveGalleryState(state: GalleryState): Promise<void> {
      try {
        store.setItem(GALLERY_KEY, JSON.stringify(state));
      } catch {
        throw {
          code: 'E9201',
          messageEn: "We couldn't save your gallery ratings in this browser. Nothing was lost — try again.",
          messageFa: 'نتوانستیم امتیازهای گالری را در این مرورگر ذخیره کنیم. چیزی از دست نرفت — دوباره تلاش کن.',
        };
      }
    },
  };
}

function safePackageRead(store: StorageLike): string | null {
  try {
    return store.getItem(PACKAGES_KEY);
  } catch {
    return null;
  }
}
