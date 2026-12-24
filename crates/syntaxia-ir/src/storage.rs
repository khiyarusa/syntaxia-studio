//! Crash-safe project storage: atomic writes, autosave journal, backup fallback
//! and preservation of damaged files. Losing user work is the worst bug class.

use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
#[cfg(windows)]
use std::time::Duration;

use serde::{Deserialize, Serialize};

use crate::diagnostics::{Diagnostic, LocalizedText, Severity, UserError};
use crate::ir::{parse_project_json, to_pretty_json, ProjectFile, PROJECT_FORMAT_VERSION};

const PROJECT_FILE: &str = "project.json";
const JOURNAL_FILE: &str = "autosave.journal.json";
const BACKUP_FILE: &str = "project.backup.json";
const CORRUPT_PROJECT_FILE: &str = "project.corrupt.json";
const CORRUPT_JOURNAL_FILE: &str = "journal.corrupt.json";

static TEMP_COUNTER: AtomicU64 = AtomicU64::new(0);

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum LoadSource {
    Project,
    Journal,
    Backup,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LoadOutcome {
    pub project: ProjectFile,
    pub source: LoadSource,
    pub recovered: bool,
    pub warnings: Vec<Diagnostic>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveOutcome {
    pub revision: u64,
}

#[derive(Clone, Debug)]
struct Candidate {
    source: LoadSource,
    project: ProjectFile,
}

/// Stores projects under `<root>/<project-id>/`.
///
/// Write protocol for every save:
/// 1. Keep a backup of the previous valid project (or preserve a damaged copy).
/// 2. Atomically write the autosave journal.
/// 3. Atomically replace `project.json`.
/// 4. Remove the journal.
///
/// A crash at any point leaves at least one valid copy, and load picks the copy
/// with the newest revision. No error path deletes or overwrites the only copy.
pub struct ProjectStore {
    root: PathBuf,
}

impl ProjectStore {
    pub fn new(root: impl Into<PathBuf>) -> Self {
        Self { root: root.into() }
    }

    pub fn root(&self) -> &Path {
        &self.root
    }

    fn project_dir(&self, id: &str) -> Result<PathBuf, UserError> {
        if !is_valid_project_id(id) {
            return Err(UserError::new(
                "E3001",
                "The project folder name is not valid. Use lowercase letters, numbers and dashes.",
                "نام پوشهٔ پروژه معتبر نیست. فقط از حروف کوچک انگلیسی، عدد و خط تیره استفاده کنید.",
            ));
        }
        Ok(self.root.join(id))
    }

    /// Load the newest valid copy. Returns `Ok(None)` when nothing has been
    /// saved yet. Damaged copies are reported as warnings and never modified.
    ///
    /// requires: `id` is a caller-provided folder name (may be invalid).
    /// ensures: newest valid copy by revision or plain-words error; damaged
    /// files are never modified or deleted; journal recovery is reported.
    pub fn load(&self, id: &str) -> Result<Option<LoadOutcome>, UserError> {
        let dir = self.project_dir(id)?;
        let files = [
            (PROJECT_FILE, LoadSource::Project),
            (JOURNAL_FILE, LoadSource::Journal),
            (BACKUP_FILE, LoadSource::Backup),
        ];

        let mut candidates: Vec<Candidate> = Vec::new();
        let mut warnings: Vec<Diagnostic> = Vec::new();
        let mut any_file_existed = false;

        for (file_name, source) in files {
            let path = dir.join(file_name);
            let raw = match fs::read(&path) {
                Ok(raw) => raw,
                Err(error) if error.kind() == std::io::ErrorKind::NotFound => continue,
                Err(_) => {
                    any_file_existed = true;
                    if source != LoadSource::Backup {
                        warnings.push(corrupt_warning(file_name));
                    }
                    continue;
                }
            };
            any_file_existed = true;
            match parse_bytes(&raw) {
                Ok(project) => candidates.push(Candidate { source, project }),
                Err(_) => {
                    if source != LoadSource::Backup {
                        warnings.push(corrupt_warning(file_name));
                    }
                }
            }
        }

        if candidates.is_empty() {
            if any_file_existed {
                return Err(UserError::new(
                    "E3003",
                    "We found project files, but none could be opened safely. We kept them unchanged so nothing is lost. You can start a new language; the old files stay in the project folder.",
                    "فایلهای پروژه پیدا شد، اما هیچکدام با خیال راحت باز نشدند. آنها را تغییر ندادیم تا چیزی از دست نرود. میتوانید زبان جدیدی شروع کنید؛ فایلهای قبلی در پوشهٔ پروژه میمانند.",
                ));
            }
            return Ok(None);
        }

        let project_index = candidates
            .iter()
            .position(|c| c.source == LoadSource::Project);
        let journal_index = candidates
            .iter()
            .position(|c| c.source == LoadSource::Journal);

        // Prefer the highest revision. On an identical revision, prefer the
        // main project file when it matches the journal (normal crash window
        // between renaming project.json and deleting the journal).
        let chosen_index = candidates
            .iter()
            .enumerate()
            .max_by_key(|(_, candidate)| {
                let tie_rank = match candidate.source {
                    LoadSource::Project => 2,
                    LoadSource::Journal => 1,
                    LoadSource::Backup => 0,
                };
                (candidate.project.revision, tie_rank)
            })
            .map(|(index, _)| index)
            .unwrap_or(0);

        if let (Some(pi), Some(ji)) = (project_index, journal_index) {
            let project_candidate = &candidates[pi];
            let journal_candidate = &candidates[ji];
            if project_candidate.project.revision == journal_candidate.project.revision
                && project_candidate.project == journal_candidate.project
            {
                // Same content: the journal is just stale cleanup, not a recovery.
                let chosen = candidates
                    .iter()
                    .find(|c| c.source == LoadSource::Project)
                    .cloned()
                    .unwrap_or_else(|| candidates[chosen_index].clone());
                return Ok(Some(build_outcome(chosen, warnings)));
            }
        }

        Ok(Some(build_outcome(
            candidates[chosen_index].clone(),
            warnings,
        )))
    }

    /// Save a project atomically using the journal protocol above.
    ///
    /// requires: valid project id and current-format `ProjectFile`.
    /// ensures: backup/preserve → atomic journal append → atomic replace of
    /// project.json → journal cleanup; on any error at least one valid copy
    /// remains; never partially overwrites the only copy.
    pub fn save(&self, id: &str, project: &ProjectFile) -> Result<SaveOutcome, UserError> {
        debug_assert!(!id.is_empty(), "save requires a non-empty project id");
        let dir = self.project_dir(id)?;
        if project.format_version != PROJECT_FORMAT_VERSION {
            return Err(UserError::new(
                "E3004",
                "This project uses a format this version cannot save. Update Syntaxia Studio and try again.",
                "این پروژه از قالبی استفاده میکند که این نسخه نمیتواند ذخیره کند. سینتاکسیا استودیو را بهروزرسانی کنید و دوباره تلاش کنید.",
            ));
        }

        fs::create_dir_all(&dir).map_err(|_| save_error())?;
        let json = to_pretty_json(project)?;
        let bytes = json.as_bytes();

        let project_path = dir.join(PROJECT_FILE);
        let journal_path = dir.join(JOURNAL_FILE);
        let backup_path = dir.join(BACKUP_FILE);

        // Preserve the previous valid project as a backup, or keep a damaged
        // copy under a separate name before it is replaced.
        match fs::read(&project_path) {
            Ok(existing) => {
                if parse_bytes(&existing).is_ok() {
                    atomic_write(&backup_path, &existing).map_err(|_| save_error())?;
                } else {
                    atomic_write(&dir.join(CORRUPT_PROJECT_FILE), &existing)
                        .map_err(|_| save_error())?;
                }
            }
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => {}
            Err(_) => return Err(save_error()),
        }

        match fs::read(&journal_path) {
            Ok(existing) => {
                if parse_bytes(&existing).is_err() {
                    atomic_write(&dir.join(CORRUPT_JOURNAL_FILE), &existing)
                        .map_err(|_| save_error())?;
                }
            }
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => {}
            Err(_) => return Err(save_error()),
        }

        atomic_write(&journal_path, bytes).map_err(|_| save_error())?;
        if atomic_write(&project_path, bytes).is_err() {
            // The journal still holds the newest revision for recovery.
            return Err(save_error());
        }

        match fs::remove_file(&journal_path) {
            Ok(()) => {}
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => {}
            Err(_) => {
                // A stale journal with identical content is harmless; load
                // recognises equal revisions and uses project.json.
            }
        }

        Ok(SaveOutcome {
            revision: project.revision,
        })
    }
}

fn is_valid_project_id(id: &str) -> bool {
    !id.is_empty()
        && id.len() <= 64
        && id
            .chars()
            .next()
            .is_some_and(|c| c.is_ascii_lowercase() || c.is_ascii_digit())
        && id
            .chars()
            .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-' || c == '_')
}

fn parse_bytes(raw: &[u8]) -> Result<ProjectFile, UserError> {
    match std::str::from_utf8(raw) {
        Ok(text) => parse_project_json(text),
        Err(_) => Err(UserError::new(
            "E2003",
            "This project file is not valid text. We kept your file safe and did not change it.",
            "این فایل پروژه متن معتبری نیست. فایل شما محفوظ ماند و تغییری نکرد.",
        )),
    }
}

fn build_outcome(chosen: Candidate, mut warnings: Vec<Diagnostic>) -> LoadOutcome {
    let recovered = match chosen.source {
        LoadSource::Project => false,
        LoadSource::Journal | LoadSource::Backup => true,
    };
    if recovered && chosen.source == LoadSource::Journal {
        let has_project_warning = warnings.iter().any(|warning| warning.path == PROJECT_FILE);
        if !has_project_warning {
            warnings.insert(
                0,
                Diagnostic {
                    code: "W3002".to_string(),
                    severity: Severity::Warning,
                    path: JOURNAL_FILE.to_string(),
                    message: LocalizedText::new(
                        "We restored your latest automatic draft, which was newer than the last saved copy.",
                        "آخرین پیشنویس خودکار شما که از آخرین نسخهٔ ذخیرهشده جدیدتر بود، بازیابی شد.",
                    ),
                    fix: None,
                },
            );
        }
    }
    LoadOutcome {
        project: chosen.project,
        source: chosen.source,
        recovered,
        warnings,
    }
}

fn corrupt_warning(file_name: &str) -> Diagnostic {
    Diagnostic {
        code: "W3001".to_string(),
        severity: Severity::Warning,
        path: file_name.to_string(),
        message: LocalizedText::new(
            format!("The file “{file_name}” could not be opened, so we looked for another copy."),
            format!("فایل «{file_name}» باز نشد، بنابراین نسخهٔ دیگری را بررسی کردیم."),
        ),
        fix: None,
    }
}

fn save_error() -> UserError {
    UserError::new(
        "E3002",
        "We couldn't save your project to disk. Nothing was lost — your work is still open and your previous copy is safe. Check free disk space and try again.",
        "نتوانستیم پروژه را روی دیسک ذخیره کنیم. چیزی از دست نرفت — کار شما هنوز باز است و نسخهٔ قبلی محفوظ است. فضای خالی دیسک را بررسی کنید و دوباره تلاش کنید.",
    )
}

/// Write `bytes` to `path` atomically: temp file in the same directory, fsync,
/// then rename over the destination. Temporary files are cleaned up on error.
fn atomic_write(path: &Path, bytes: &[u8]) -> std::io::Result<()> {
    let parent = path.parent().ok_or_else(|| {
        std::io::Error::new(std::io::ErrorKind::InvalidInput, "path has no parent")
    })?;
    fs::create_dir_all(parent)?;

    let file_name = path
        .file_name()
        .and_then(|name| name.to_str())
        .unwrap_or("project");
    let counter = TEMP_COUNTER.fetch_add(1, Ordering::Relaxed);
    let temp_path = parent.join(format!(
        ".{file_name}.{}.{}.tmp",
        std::process::id(),
        counter
    ));

    let result = (|| -> std::io::Result<()> {
        let mut file = OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(&temp_path)?;
        file.write_all(bytes)?;
        file.sync_all()?;
        drop(file);
        replace_file(&temp_path, path)?;
        sync_directory(parent);
        Ok(())
    })();

    if result.is_err() {
        let _ = fs::remove_file(&temp_path);
    }
    result
}

fn replace_file(temp_path: &Path, destination: &Path) -> std::io::Result<()> {
    #[cfg(windows)]
    {
        // Antivirus and indexers can briefly lock the destination on Windows.
        let mut last_error = None;
        for attempt in 0..5 {
            match fs::rename(temp_path, destination) {
                Ok(()) => return Ok(()),
                Err(error) => {
                    last_error = Some(error);
                    if attempt < 4 {
                        std::thread::sleep(Duration::from_millis(20));
                    }
                }
            }
        }
        Err(last_error.unwrap_or_else(|| std::io::Error::other("rename failed")))
    }
    #[cfg(not(windows))]
    {
        fs::rename(temp_path, destination)
    }
}

fn sync_directory(dir: &Path) {
    #[cfg(unix)]
    {
        if let Ok(handle) = std::fs::File::open(dir) {
            let _ = handle.sync_all();
        }
    }
    #[cfg(not(unix))]
    {
        let _ = dir;
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::diagnostics::KeywordLanguage;
    use crate::ir::{
        default_keyword, FeatureFlags, Keyword, LanguageDefinition, OperatorFlags, SyntaxStyle,
        TemplateKind, TypingMode, IR_VERSION, KEYWORD_ROLES,
    };
    use std::collections::BTreeMap;
    use tempfile::TempDir;

    fn language(name: &str) -> LanguageDefinition {
        let mut keywords = BTreeMap::new();
        for role in KEYWORD_ROLES {
            keywords.insert(
                role.to_string(),
                Keyword {
                    en: default_keyword(role, KeywordLanguage::En),
                    fa: default_keyword(role, KeywordLanguage::Fa),
                },
            );
        }
        LanguageDefinition {
            ir_version: IR_VERSION,
            id: "test-lang".to_string(),
            version: "0.1.0".to_string(),
            name: name.to_string(),
            description: LocalizedText::new("A test language", "یک زبان آزمایشی"),
            template_kind: TemplateKind::Scripting,
            keyword_language: KeywordLanguage::En,
            keywords,
            syntax_style: SyntaxStyle::Indentation,
            operators: OperatorFlags::default(),
            typing: TypingMode::Dynamic,
            features: FeatureFlags::default(),
            types: crate::TypeDefinitions::default(),
            packs: Default::default(),
            grammar: Default::default(),
        }
    }

    fn project(name: &str, revision: u64) -> ProjectFile {
        let mut project = ProjectFile::new(language(name));
        project.revision = revision;
        project
    }

    #[test]
    fn atomic_write_replaces_without_leftover_temp_files() {
        let dir = TempDir::new().unwrap();
        let target = dir.path().join("file.json");
        atomic_write(&target, b"one").unwrap();
        atomic_write(&target, b"two").unwrap();
        assert_eq!(fs::read(&target).unwrap(), b"two");
        let entries: Vec<_> = fs::read_dir(dir.path())
            .unwrap()
            .map(|entry| entry.unwrap().file_name().to_string_lossy().to_string())
            .collect();
        assert_eq!(entries, vec!["file.json".to_string()]);
    }

    #[test]
    fn save_and_load_roundtrip() {
        let dir = TempDir::new().unwrap();
        let store = ProjectStore::new(dir.path());
        assert!(store.load("current").unwrap().is_none());
        store.save("current", &project("Salam", 1)).unwrap();
        let outcome = store.load("current").unwrap().unwrap();
        assert_eq!(outcome.project.language.name, "Salam");
        assert_eq!(outcome.source, LoadSource::Project);
        assert!(!outcome.recovered);
    }

    #[test]
    fn newer_journal_beats_project_after_crash() {
        let dir = TempDir::new().unwrap();
        let store = ProjectStore::new(dir.path());
        store.save("current", &project("Old", 1)).unwrap();
        let journal_path = dir.path().join("current").join(JOURNAL_FILE);
        let new_json = to_pretty_json(&project("Newer", 2)).unwrap();
        atomic_write(&journal_path, new_json.as_bytes()).unwrap();

        let outcome = store.load("current").unwrap().unwrap();
        assert_eq!(outcome.source, LoadSource::Journal);
        assert!(outcome.recovered);
        assert_eq!(outcome.project.language.name, "Newer");
        assert!(outcome
            .warnings
            .iter()
            .any(|warning| warning.code == "W3002"));
    }

    #[test]
    fn stale_identical_journal_is_not_reported_as_recovery() {
        let dir = TempDir::new().unwrap();
        let store = ProjectStore::new(dir.path());
        store.save("current", &project("Same", 1)).unwrap();
        let journal_path = dir.path().join("current").join(JOURNAL_FILE);
        let json = to_pretty_json(&project("Same", 1)).unwrap();
        atomic_write(&journal_path, json.as_bytes()).unwrap();

        let outcome = store.load("current").unwrap().unwrap();
        assert_eq!(outcome.source, LoadSource::Project);
        assert!(!outcome.recovered);
    }

    #[test]
    fn corrupt_project_recovers_from_journal_and_is_preserved() {
        let dir = TempDir::new().unwrap();
        let store = ProjectStore::new(dir.path());
        store.save("current", &project("Old", 1)).unwrap();
        let project_path = dir.path().join("current").join(PROJECT_FILE);
        let journal_path = dir.path().join("current").join(JOURNAL_FILE);
        fs::write(&project_path, b"{ broken").unwrap();
        let new_json = to_pretty_json(&project("Recovered", 2)).unwrap();
        atomic_write(&journal_path, new_json.as_bytes()).unwrap();

        let outcome = store.load("current").unwrap().unwrap();
        assert_eq!(outcome.source, LoadSource::Journal);
        assert!(outcome.recovered);
        assert_eq!(outcome.project.language.name, "Recovered");
        assert!(outcome
            .warnings
            .iter()
            .any(|warning| warning.path == PROJECT_FILE));

        store.save("current", &project("Fresh", 3)).unwrap();
        let preserved = dir.path().join("current").join(CORRUPT_PROJECT_FILE);
        assert_eq!(fs::read(preserved).unwrap(), b"{ broken");
    }

    #[test]
    fn corrupt_project_falls_back_to_backup() {
        let dir = TempDir::new().unwrap();
        let store = ProjectStore::new(dir.path());
        store.save("current", &project("First", 1)).unwrap();
        store.save("current", &project("Second", 2)).unwrap();
        let project_path = dir.path().join("current").join(PROJECT_FILE);
        fs::write(&project_path, b"not json").unwrap();

        let outcome = store.load("current").unwrap().unwrap();
        assert_eq!(outcome.source, LoadSource::Backup);
        assert!(outcome.recovered);
        assert_eq!(outcome.project.language.name, "First");
    }

    #[test]
    fn all_copies_corrupt_returns_friendly_error_and_keeps_files() {
        let dir = TempDir::new().unwrap();
        let store = ProjectStore::new(dir.path());
        store.save("current", &project("First", 1)).unwrap();
        let base = dir.path().join("current");
        fs::write(base.join(PROJECT_FILE), b"bad").unwrap();
        fs::write(base.join(JOURNAL_FILE), b"bad").unwrap();
        fs::write(base.join(BACKUP_FILE), b"bad").unwrap();

        let error = store.load("current").unwrap_err();
        assert_eq!(error.code, "E3003");
        assert!(base.join(PROJECT_FILE).exists());
        assert!(base.join(JOURNAL_FILE).exists());
        assert!(base.join(BACKUP_FILE).exists());
    }

    #[test]
    fn newer_format_journal_is_skipped_with_warning() {
        let dir = TempDir::new().unwrap();
        let store = ProjectStore::new(dir.path());
        store.save("current", &project("Good", 1)).unwrap();
        let journal_path = dir.path().join("current").join(JOURNAL_FILE);
        fs::write(&journal_path, br#"{"formatVersion": 99}"#).unwrap();

        let outcome = store.load("current").unwrap().unwrap();
        assert_eq!(outcome.source, LoadSource::Project);
        assert!(!outcome.recovered);
        assert!(outcome
            .warnings
            .iter()
            .any(|warning| warning.path == JOURNAL_FILE));
    }

    #[test]
    fn invalid_project_ids_are_rejected() {
        let dir = TempDir::new().unwrap();
        let store = ProjectStore::new(dir.path());
        for bad in ["", "../escape", "a/b", "UPPER", ".", "a\\b"] {
            assert_eq!(store.load(bad).unwrap_err().code, "E3001");
            assert_eq!(store.save(bad, &project("x", 1)).unwrap_err().code, "E3001");
        }
    }

    #[test]
    fn wrong_format_version_cannot_be_saved() {
        let dir = TempDir::new().unwrap();
        let store = ProjectStore::new(dir.path());
        let mut p = project("x", 1);
        p.format_version = 99;
        assert_eq!(store.save("current", &p).unwrap_err().code, "E3004");
    }
}
