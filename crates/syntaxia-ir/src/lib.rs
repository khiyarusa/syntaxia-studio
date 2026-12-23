//! Versioned Language Definition IR, validation, templates and crash-safe storage.
//!
//! The IR (JSON) is the single source of truth for every language built in
//! Syntaxia Studio. This crate must never panic on user input: malformed
//! projects and invalid language choices produce friendly bilingual errors.

pub mod diagnostics;
pub mod ir;
pub mod storage;
pub mod templates;

pub use diagnostics::{
    Diagnostic, FixAction, FixSuggestion, KeywordLanguage, LocalizedText, Severity, UserError,
};
pub use ir::{
    apply_fix, default_keyword, has_errors, migration_summary, parse_project_json, to_pretty_json,
    validate_language, Associativity, EnumDefinition, FeatureFlags, GrammarOptions, Keyword,
    LanguageDefinition, OperatorFlags, PackFlags, ProjectFile, StructDefinition, StructField,
    SyntaxStyle, TemplateKind, TypeDefinitions, TypingMode, UnionDefinition, WorkspaceState,
    IR_VERSION, KEYWORD_ROLES, PROJECT_FORMAT_VERSION,
};
pub use storage::{LoadOutcome, LoadSource, ProjectStore, SaveOutcome};
