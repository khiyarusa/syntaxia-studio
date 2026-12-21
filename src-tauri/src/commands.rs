//! IPC commands. Thin wrappers over tested inner functions so the Windows CI
//! job exercises the same logic the UI calls.

use serde::Serialize;
use syntaxia_compiler::{parse_program as compiler_parse_program, ParseResult};
use syntaxia_ir::templates::{all_templates, find_template};
use syntaxia_ir::{
    validate_language, Diagnostic, LanguageDefinition, LoadOutcome, ProjectFile, ProjectStore,
    SaveOutcome, UserError, IR_VERSION, PROJECT_FORMAT_VERSION,
};
use tauri::State;

pub const CURRENT_PROJECT_ID: &str = "current";

pub struct AppState {
    store: ProjectStore,
}

impl AppState {
    pub fn new(store: ProjectStore) -> Self {
        Self { store }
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
    fn templates_list_has_six_entries_and_unknown_template_is_friendly() {
        assert_eq!(list_templates_inner().unwrap().len(), 6);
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
}
