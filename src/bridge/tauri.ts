import { invoke } from '@tauri-apps/api/core';
import type {
  AppInfo,
  CodegenOutput,
  Diagnostic,
  LanguageDefinition,
  LoadOutcome,
  NativeBuildResult,
  OptimizationLevel,
  ParseResult,
  ProjectBridge,
  ProjectFile,
  RunOptions,
  RunResult,
  SaveOutcome,
  DocsExportResult,
  TypeCheckResult,
  VscodeExportResult,
  WebExportResult,
} from './types';
import { normalizeUserError } from './types';
import type { PackageActionResult, PackageCatalogResult } from '../packages';
import type { GalleryState } from '../gallery';

async function call<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  try {
    return await invoke<T>(command, args);
  } catch (error) {
    throw normalizeUserError(error);
  }
}

/** Bridge for the Tauri desktop shell (Windows product target). */
export function createTauriBridge(): ProjectBridge {
  return {
    mode: 'desktop',
    appInfo: () => call<AppInfo>('app_info'),
    listTemplates: () => call<LanguageDefinition[]>('list_templates'),
    createProject: (templateId: string) =>
      call<ProjectFile>('create_project', { template: templateId }),
    loadProject: () => call<LoadOutcome | null>('load_project'),
    saveProject: (project: ProjectFile) =>
      call<SaveOutcome>('save_project', { project }),
    parseProgram: (language: LanguageDefinition, source: string) =>
      call<ParseResult>('parse_program', { language, source }),
    runProgram: (
      language: LanguageDefinition,
      source: string,
      options?: RunOptions,
    ) => call<RunResult>('run_program', { language, source, options }),
    checkTypes: (language: LanguageDefinition, source: string) =>
      call<TypeCheckResult>('check_program', { language, source }),
    generateRust: (language: LanguageDefinition, source: string) =>
      call<CodegenOutput>('generate_rust', { language, source }),
    buildNative: (
      language: LanguageDefinition,
      source: string,
      optimization: OptimizationLevel = 'release',
    ) => call<NativeBuildResult>('build_native', { language, source, optimization }),
    exportWeb: (language: LanguageDefinition, source: string) =>
      call<WebExportResult>('export_web', { language, source }),
    exportVscode: (language: LanguageDefinition) =>
      call<VscodeExportResult>('export_vscode_extension', { language }),
    exportDocs: (language: LanguageDefinition) =>
      call<DocsExportResult>('export_docs', { language }),
    listPackages: () => call<PackageCatalogResult>('list_packages'),
    installPackage: (packageId: string, allowSensitive = false) =>
      call<PackageActionResult>('install_package', { packageId, allowSensitive }),
    uninstallPackage: (packageId: string) =>
      call<PackageActionResult>('uninstall_package', { packageId }),
    loadGalleryState: () => call<GalleryState>('load_gallery_state'),
    saveGalleryState: async (state: GalleryState) => {
      await call<boolean>('save_gallery_state', { galleryState: state });
    },
  };
}

/** Exposed for tests and future validation UI; keeps command naming in one place. */
export function validateProjectInDesktop(project: ProjectFile): Promise<Diagnostic[]> {
  return call<Diagnostic[]>('validate_project', { project });
}
