//! IPC commands. Thin wrappers over tested inner functions so the Windows CI
//! job exercises the same logic the UI calls.

use std::fs;
use std::path::{Path, PathBuf};

use serde::Serialize;
use syntaxia_codegen::{
    build_native as codegen_build_native, export_web as codegen_export_web,
    generate_rust as codegen_generate_rust, CodegenOutput, NativeBuildResult, OptimizationLevel,
    WebExportResult,
};
use syntaxia_compiler::{parse_program as compiler_parse_program, ParseResult};
use syntaxia_docs::{export_docs as codegen_export_docs, DocsExportResult};
use syntaxia_interpreter::{run_program_with_host, RunOptions, RunResult, SandboxHost};
use syntaxia_ir::templates::{all_templates, find_template};
use syntaxia_ir::{
    validate_language, Diagnostic, LanguageDefinition, LoadOutcome, LocalizedText, ProjectFile,
    ProjectStore, SaveOutcome, UserError, IR_VERSION, PROJECT_FORMAT_VERSION,
};
use syntaxia_packages::{
    builtin_registry, load_lock, resolve_install, resolve_uninstall, save_lock,
    PackageActionResult, PackageCatalogResult,
};
use syntaxia_types::{check_program as compiler_check_program, TypeCheckResult};
use syntaxia_vscode::{export_extension as codegen_export_extension, VscodeExportResult};
use tauri::State;

pub const CURRENT_PROJECT_ID: &str = "current";

pub struct AppState {
    store: ProjectStore,
    sandbox_root: PathBuf,
    builds_root: PathBuf,
    packages_root: PathBuf,
    gallery_root: PathBuf,
}

impl AppState {
    pub fn new(
        store: ProjectStore,
        sandbox_root: PathBuf,
        builds_root: PathBuf,
        packages_root: PathBuf,
        gallery_root: PathBuf,
    ) -> Self {
        Self {
            store,
            sandbox_root,
            builds_root,
            packages_root,
            gallery_root,
        }
    }
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppInfo {
    pub name: String,
    pub version: String,
    pub platform: String,
    pub ir_version: u32,
    pub project_format_version: u32,
}

pub fn app_info_inner() -> AppInfo {
    AppInfo {
        name: "Syntaxia Studio".to_string(),
        version: env!("CARGO_PKG_VERSION").to_string(),
        platform: std::env::consts::OS.to_string(),
        ir_version: IR_VERSION,
        project_format_version: PROJECT_FORMAT_VERSION,
    }
}

pub fn list_templates_inner() -> Result<Vec<LanguageDefinition>, UserError> {
    all_templates()
}

pub fn create_project_inner(template: &str) -> Result<ProjectFile, UserError> {
    match find_template(template)? {
        Some(language) => Ok(ProjectFile::new(language)),
        None => Err(UserError::new(
            "E4002",
            format!(
                "We couldn't find the “{template}” starter language. Pick one of the built-in languages and try again."
            ),
            format!(
                "زبان شروع «{template}» را پیدا نکردیم. یکی از زبان‌های داخلی را انتخاب کنید و دوباره تلاش کنید."
            ),
        )),
    }
}

pub fn load_project_inner(store: &ProjectStore) -> Result<Option<LoadOutcome>, UserError> {
    store.load(CURRENT_PROJECT_ID)
}

pub fn save_project_inner(
    store: &ProjectStore,
    project: &ProjectFile,
) -> Result<SaveOutcome, UserError> {
    store.save(CURRENT_PROJECT_ID, project)
}

pub fn validate_project_inner(project: &ProjectFile) -> Vec<Diagnostic> {
    validate_language(&project.language)
}

pub fn parse_program_inner(language: &LanguageDefinition, source: &str) -> ParseResult {
    compiler_parse_program(language, source)
}

pub fn check_program_inner(language: &LanguageDefinition, source: &str) -> TypeCheckResult {
    compiler_check_program(language, source)
}

pub fn generate_rust_inner(language: &LanguageDefinition, source: &str) -> CodegenOutput {
    codegen_generate_rust(language, source)
}

pub fn build_native_inner(
    language: &LanguageDefinition,
    source: &str,
    builds_root: &Path,
    optimization: OptimizationLevel,
) -> NativeBuildResult {
    codegen_build_native(language, source, builds_root, optimization)
}

pub fn export_web_inner(
    language: &LanguageDefinition,
    source: &str,
    builds_root: &Path,
) -> WebExportResult {
    codegen_export_web(language, source, &builds_root.join("web"))
}

pub fn export_vscode_inner(
    language: &LanguageDefinition,
    builds_root: &Path,
) -> VscodeExportResult {
    codegen_export_extension(language, &builds_root.join("vscode"))
}

pub fn export_docs_inner(language: &LanguageDefinition, builds_root: &Path) -> DocsExportResult {
    codegen_export_docs(language, &builds_root.join("docs"))
}

fn package_storage_error(package_id: &str, detail: String) -> syntaxia_packages::PackageDiagnostic {
    syntaxia_packages::PackageDiagnostic {
        code: "E1109".to_string(),
        severity: "error".to_string(),
        package_id: package_id.to_string(),
        message: LocalizedText::new(
            format!("We couldn't save the package list. {detail}"),
            format!("نتوانستیم فهرست بسته‌ها را ذخیره کنیم. {detail}"),
        ),
    }
}

pub fn list_packages_inner(packages_root: &Path) -> PackageCatalogResult {
    PackageCatalogResult {
        catalog: builtin_registry(),
        installed: load_lock(&packages_root.join("lock.json")),
    }
}

pub fn install_package_inner(
    packages_root: &Path,
    package_id: &str,
    allow_sensitive: bool,
) -> PackageActionResult {
    let lock_path = packages_root.join("lock.json");
    let installed = load_lock(&lock_path);
    let mut result = resolve_install(
        &builtin_registry(),
        &installed,
        package_id,
        None,
        allow_sensitive,
    );
    if result.ok {
        if let Err(error) = save_lock(&lock_path, &result.installed) {
            result.ok = false;
            result.added.clear();
            result
                .diagnostics
                .push(package_storage_error(package_id, error));
        }
    }
    result
}

pub fn load_gallery_state_inner(gallery_root: &Path) -> serde_json::Value {
    let fallback = serde_json::json!({ "ratings": {}, "imported": [] });
    let raw = match fs::read_to_string(gallery_root.join("state.json")) {
        Ok(raw) => raw,
        Err(_) => return fallback,
    };
    match serde_json::from_str::<serde_json::Value>(&raw) {
        Ok(value) if value.is_object() => value,
        _ => fallback,
    }
}

pub fn save_gallery_state_inner(
    gallery_root: &Path,
    gallery_state: &serde_json::Value,
) -> Result<(), String> {
    if !gallery_state.is_object() {
        return Err("gallery state must be a JSON object".to_string());
    }
    fs::create_dir_all(gallery_root).map_err(|error| error.to_string())?;
    let raw = serde_json::to_string_pretty(gallery_state).map_err(|error| error.to_string())?;
    let temp = gallery_root.join("state.tmp");
    fs::write(&temp, format!("{raw}\n")).map_err(|error| error.to_string())?;
    fs::rename(&temp, gallery_root.join("state.json")).map_err(|error| error.to_string())
}

pub fn uninstall_package_inner(packages_root: &Path, package_id: &str) -> PackageActionResult {
    let lock_path = packages_root.join("lock.json");
    let installed = load_lock(&lock_path);
    let mut result = resolve_uninstall(&builtin_registry(), &installed, package_id);
    if result.ok {
        if let Err(error) = save_lock(&lock_path, &result.installed) {
            result.ok = false;
            result
                .diagnostics
                .push(package_storage_error(package_id, error));
        }
    }
    result
}

pub fn run_program_inner(
    language: &LanguageDefinition,
    source: &str,
    options: RunOptions,
    sandbox_root: &Path,
) -> RunResult {
    let mut host = SandboxHost::new(sandbox_root.to_path_buf(), options.permissions);
    run_program_with_host(language, source, options, &mut host)
}

#[tauri::command]
pub fn app_info() -> AppInfo {
    app_info_inner()
}

#[tauri::command]
pub fn list_templates() -> Result<Vec<LanguageDefinition>, UserError> {
    list_templates_inner()
}

#[tauri::command]
pub fn create_project(template: String) -> Result<ProjectFile, UserError> {
    create_project_inner(&template)
}

#[tauri::command]
pub fn load_project(state: State<'_, AppState>) -> Result<Option<LoadOutcome>, UserError> {
    load_project_inner(&state.store)
}

#[tauri::command]
pub fn save_project(
    state: State<'_, AppState>,
    project: ProjectFile,
) -> Result<SaveOutcome, UserError> {
    save_project_inner(&state.store, &project)
}

#[tauri::command]
pub fn validate_project(project: ProjectFile) -> Vec<Diagnostic> {
    validate_project_inner(&project)
}

#[tauri::command]
pub fn parse_program(language: LanguageDefinition, source: String) -> ParseResult {
    parse_program_inner(&language, &source)
}

#[tauri::command]
pub fn check_program(language: LanguageDefinition, source: String) -> TypeCheckResult {
    check_program_inner(&language, &source)
}

#[tauri::command]
pub fn generate_rust(language: LanguageDefinition, source: String) -> CodegenOutput {
    generate_rust_inner(&language, &source)
}

#[tauri::command]
pub fn build_native(
    state: State<'_, AppState>,
    language: LanguageDefinition,
    source: String,
    optimization: Option<OptimizationLevel>,
) -> NativeBuildResult {
    build_native_inner(
        &language,
        &source,
        &state.builds_root,
        optimization.unwrap_or_default(),
    )
}

#[tauri::command]
pub fn export_web(
    state: State<'_, AppState>,
    language: LanguageDefinition,
    source: String,
) -> WebExportResult {
    export_web_inner(&language, &source, &state.builds_root)
}

#[tauri::command]
pub fn export_vscode_extension(
    state: State<'_, AppState>,
    language: LanguageDefinition,
) -> VscodeExportResult {
    export_vscode_inner(&language, &state.builds_root)
}

#[tauri::command]
pub fn export_docs(state: State<'_, AppState>, language: LanguageDefinition) -> DocsExportResult {
    export_docs_inner(&language, &state.builds_root)
}

#[tauri::command]
pub fn list_packages(state: State<'_, AppState>) -> PackageCatalogResult {
    list_packages_inner(&state.packages_root)
}

#[tauri::command]
pub fn install_package(
    state: State<'_, AppState>,
    package_id: String,
    allow_sensitive: Option<bool>,
) -> PackageActionResult {
    install_package_inner(
        &state.packages_root,
        &package_id,
        allow_sensitive.unwrap_or(false),
    )
}

#[tauri::command]
pub fn uninstall_package(state: State<'_, AppState>, package_id: String) -> PackageActionResult {
    uninstall_package_inner(&state.packages_root, &package_id)
}

#[tauri::command]
pub fn load_gallery_state(state: State<'_, AppState>) -> serde_json::Value {
    load_gallery_state_inner(&state.gallery_root)
}

#[tauri::command]
pub fn save_gallery_state(
    state: State<'_, AppState>,
    gallery_state: serde_json::Value,
) -> Result<bool, String> {
    save_gallery_state_inner(&state.gallery_root, &gallery_state)?;
    Ok(true)
}

#[tauri::command]
pub fn run_program(
    state: State<'_, AppState>,
    language: LanguageDefinition,
    source: String,
    options: Option<RunOptions>,
) -> RunResult {
    run_program_inner(
        &language,
        &source,
        options.unwrap_or_default(),
        &state.sandbox_root,
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    use syntaxia_ir::LoadSource;
    use tempfile::TempDir;

    #[test]
    fn app_info_reports_ir_versions() {
        let info = app_info_inner();
        assert_eq!(info.ir_version, IR_VERSION);
        assert_eq!(info.project_format_version, PROJECT_FORMAT_VERSION);
        assert!(!info.version.is_empty());
    }

    #[test]
    fn templates_list_has_eleven_entries_and_unknown_template_is_friendly() {
        assert_eq!(list_templates_inner().unwrap().len(), 11);
        let error = create_project_inner("nope").unwrap_err();
        assert_eq!(error.code, "E4002");
    }

    #[test]
    fn create_save_load_and_validate_project() {
        let dir = TempDir::new().unwrap();
        let store = ProjectStore::new(dir.path());
        assert!(load_project_inner(&store).unwrap().is_none());

        let mut project = create_project_inner("salam").unwrap();
        assert_eq!(project.language.id, "salam");
        assert_eq!(project.revision, 1);
        assert!(validate_project_inner(&project).is_empty());

        project.language.name = "Salam Plus".to_string();
        project.revision = 2;
        let saved = save_project_inner(&store, &project).unwrap();
        assert_eq!(saved.revision, 2);

        let outcome = load_project_inner(&store).unwrap().unwrap();
        assert_eq!(outcome.source, LoadSource::Project);
        assert_eq!(outcome.project.language.name, "Salam Plus");
    }

    #[test]
    fn parse_program_command_handles_valid_and_invalid_persian_source() {
        let project = create_project_inner("salam").unwrap();
        let valid = parse_program_inner(&project.language, "بگذار پیام = \"سلام\"\nچاپ(پیام)\n");
        assert!(valid.ok, "{:?}", valid.diagnostics);
        assert_eq!(valid.statement_kinds(), vec!["let", "print"]);

        let invalid = parse_program_inner(&project.language, "بگذار = 1");
        assert!(!invalid.ok);
        assert!(invalid
            .diagnostics
            .iter()
            .all(|diagnostic| !diagnostic.message.fa.is_empty()));
    }

    #[test]
    fn run_program_command_runs_sandboxed_files_only_when_allowed() {
        let dir = TempDir::new().unwrap();
        let sandbox = dir.path().join("sandbox");
        let mut project = create_project_inner("salam").unwrap();
        project.language.features.files = true;
        let source = "چاپ(writeFile(\"note.txt\", \"سلام\"))\nچاپ(readFile(\"note.txt\"))\n";

        let denied = run_program_inner(
            &project.language,
            source,
            syntaxia_interpreter::RunOptions::default(),
            &sandbox,
        );
        assert_eq!(denied.diagnostics[0].code, "E6010");
        assert_eq!(
            denied.diagnostics[0].permission.as_deref(),
            Some("fileWrite")
        );

        let allowed = run_program_inner(
            &project.language,
            source,
            syntaxia_interpreter::RunOptions {
                permissions: syntaxia_interpreter::Permissions {
                    file_read: true,
                    file_write: true,
                    network: false,
                },
                max_steps: 200,
            },
            &sandbox,
        );
        assert!(allowed.ok, "{:?}", allowed.diagnostics);
        assert_eq!(allowed.output, vec!["true", "سلام"]);
        assert_eq!(
            std::fs::read_to_string(sandbox.join("note.txt")).unwrap(),
            "سلام"
        );

        let escape = run_program_inner(
            &project.language,
            "چاپ(writeFile(\"../escape.txt\", \"x\"))",
            syntaxia_interpreter::RunOptions {
                permissions: syntaxia_interpreter::Permissions {
                    file_write: true,
                    ..Default::default()
                },
                max_steps: 100,
            },
            &sandbox,
        );
        assert!(!escape.ok);
        assert_eq!(escape.diagnostics[0].code, "E6015");
        assert!(!dir.path().join("escape.txt").exists());
    }

    #[test]
    fn check_program_command_reports_type_errors_and_inferred_types() {
        let mut project = create_project_inner("core").unwrap();
        project.language.typing = syntaxia_ir::TypingMode::Inferred;
        let valid = check_program_inner(&project.language, "let total = 1 + 2\nprint(total)\n");
        assert!(valid.ok, "{:?}", valid.diagnostics);
        assert_eq!(
            valid.inferred.get("total").map(String::as_str),
            Some("number")
        );

        let invalid = check_program_inner(&project.language, "let total: number = \"many\"\n");
        assert!(!invalid.ok);
        assert_eq!(invalid.diagnostics[0].code, "E7008");
        assert!(!invalid.diagnostics[0].message.fa.is_empty());
    }

    #[test]
    fn native_build_command_produces_a_runnable_executable() {
        let dir = TempDir::new().unwrap();
        let project = create_project_inner("pixel").unwrap();
        let source = "let xs = [1, 2, 3]\ndraw(len(xs))\n";
        let generated = generate_rust_inner(&project.language, source);
        assert!(generated.ok, "{:?}", generated.diagnostics);
        assert!(generated.code.contains("fn run()"));

        let built = build_native_inner(
            &project.language,
            source,
            dir.path(),
            OptimizationLevel::Debug,
        );
        assert!(
            built.ok,
            "{:?} {:?}",
            built.diagnostics, built.compiler_output
        );
        let executable = built.executable_path.expect("executable path");
        let output = std::process::Command::new(executable)
            .output()
            .expect("run generated exe");
        assert!(output.status.success());
        assert_eq!(String::from_utf8_lossy(&output.stdout), "3\n");
    }

    #[test]
    fn web_export_command_writes_wasm_and_widget() {
        let dir = TempDir::new().unwrap();
        let project = create_project_inner("salam").unwrap();
        let source = "چاپ(\"سلام\")\n";
        let result = export_web_inner(&project.language, source, dir.path());
        assert!(
            result.ok,
            "{:?} {:?}",
            result.diagnostics, result.compiler_output
        );
        let widget = result.widget_path.expect("widget path");
        assert!(widget.ends_with("widget.html"));
        assert!(std::path::Path::new(&widget).exists());
        assert!(result.wasm_bytes > 0);
        let html = std::fs::read_to_string(widget).expect("read widget");
        assert!(html.contains("Run / اجرا"));
        assert!(html.contains("WASM_BASE64"));
    }

    #[test]
    fn vscode_export_command_writes_extension_folder_and_vsix() {
        let dir = TempDir::new().unwrap();
        let project = create_project_inner("salam").unwrap();
        let result = export_vscode_inner(&project.language, dir.path());
        assert!(result.ok, "{:?}", result.diagnostics);
        let vsix = result.vsix_path.expect("vsix path");
        assert!(vsix.ends_with("salam-0.1.0.vsix"));
        let folder = result.folder_path.expect("folder path");
        assert!(std::path::Path::new(&folder)
            .join("syntaxes/salam.tmLanguage.json")
            .exists());
        let bytes = std::fs::read(&vsix).expect("read vsix");
        assert_eq!(&bytes[..4], b"PK\x03\x04");
        assert_eq!(result.files.len(), 9);
    }

    #[test]
    fn docs_export_command_writes_markdown_site_and_examples() {
        let dir = TempDir::new().unwrap();
        let project = create_project_inner("salam").unwrap();
        let result = export_docs_inner(&project.language, dir.path());
        assert!(result.ok, "{:?}", result.diagnostics);
        let folder = result.folder_path.expect("folder path");
        assert!(std::path::Path::new(&folder).join("index.html").exists());
        assert!(std::path::Path::new(&folder)
            .join("examples/hello.syntaxia")
            .exists());
        assert!(result.example_count >= 6);
        assert!(result.files.len() >= 12);
    }

    #[test]
    fn package_commands_resolve_dependencies_scan_and_persist_lock() {
        let dir = TempDir::new().unwrap();
        let installed = install_package_inner(dir.path(), "salam-polish", false);
        assert!(installed.ok, "{:?}", installed.diagnostics);
        assert_eq!(installed.added.len(), 2);
        assert_eq!(installed.installed.len(), 2);
        assert!(dir.path().join("lock.json").exists());
        let catalog = list_packages_inner(dir.path());
        assert_eq!(catalog.installed.len(), 2);
        assert!(catalog.catalog.iter().any(|pkg| pkg.id == "salam-polish"));

        let blocked = uninstall_package_inner(dir.path(), "salam-greetings");
        assert!(!blocked.ok);
        assert_eq!(blocked.diagnostics[0].code, "E1105");

        let removed = uninstall_package_inner(dir.path(), "salam-polish");
        assert!(removed.ok);
        assert_eq!(removed.installed.len(), 1);

        let sensitive = install_package_inner(dir.path(), "pixel-net", false);
        assert!(!sensitive.ok);
        assert_eq!(sensitive.diagnostics[0].code, "W1101");
        let allowed = install_package_inner(dir.path(), "pixel-net", true);
        assert!(allowed.ok);
        assert!(allowed
            .installed
            .iter()
            .any(|entry| entry.id == "pixel-net"));
    }

    #[test]
    fn gallery_state_roundtrips_ratings_and_imported_languages() {
        let dir = TempDir::new().unwrap();
        let initial = load_gallery_state_inner(dir.path());
        assert!(initial["ratings"].is_object());
        let state = serde_json::json!({
            "ratings": { "salam": 5, "nava": 4 },
            "imported": [{ "id": "shared", "author": "Friend" }]
        });
        save_gallery_state_inner(dir.path(), &state).expect("save gallery state");
        assert!(dir.path().join("state.json").exists());
        let loaded = load_gallery_state_inner(dir.path());
        assert_eq!(loaded["ratings"]["salam"], 5);
        assert_eq!(loaded["imported"][0]["id"], "shared");
        assert!(save_gallery_state_inner(dir.path(), &serde_json::json!("bad")).is_err());
    }
}
