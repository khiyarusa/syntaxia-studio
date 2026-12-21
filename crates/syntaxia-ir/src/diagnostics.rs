//! Friendly bilingual diagnostics, one-click fixes and user-facing errors.

use serde::{Deserialize, Serialize};

use crate::ir::{TypeDefinitions, TypingMode};

/// A keyword spelling can be shown in English or Persian.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum KeywordLanguage {
    En,
    Fa,
}

impl KeywordLanguage {
    pub fn as_str(self) -> &'static str {
        match self {
            KeywordLanguage::En => "en",
            KeywordLanguage::Fa => "fa",
        }
    }
}

/// Text that is always available in both first-class UI languages.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LocalizedText {
    pub en: String,
    pub fa: String,
}

impl LocalizedText {
    pub fn new(en: impl Into<String>, fa: impl Into<String>) -> Self {
        Self {
            en: en.into(),
            fa: fa.into(),
        }
    }
}

/// Error/warning level. Errors block building a language until fixed; warnings
/// are friendly quality hints and never block saving or editing.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Severity {
    Error,
    Warning,
}

/// A one-click repair the UI can apply without asking the user to understand
/// the underlying IR shape.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum FixAction {
    SetName {
        value: String,
    },
    SetId {
        value: String,
    },
    SetVersion {
        value: String,
    },
    SetKeyword {
        role: String,
        lang: KeywordLanguage,
        value: String,
    },
    AddKeyword {
        role: String,
        en: String,
        fa: String,
    },
    SetFeature {
        feature: String,
        value: bool,
    },
    SetTyping {
        value: TypingMode,
    },
    SetTypes {
        types: TypeDefinitions,
    },
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FixSuggestion {
    pub action: FixAction,
    pub label: LocalizedText,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Diagnostic {
    pub code: String,
    pub severity: Severity,
    /// Dotted path into the IR, for example `keywords.if.fa`.
    pub path: String,
    pub message: LocalizedText,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub fix: Option<FixSuggestion>,
}

impl Diagnostic {
    pub fn error(
        code: impl Into<String>,
        path: impl Into<String>,
        message: LocalizedText,
        fix: Option<FixSuggestion>,
    ) -> Self {
        Self {
            code: code.into(),
            severity: Severity::Error,
            path: path.into(),
            message,
            fix,
        }
    }

    pub fn warning(
        code: impl Into<String>,
        path: impl Into<String>,
        message: LocalizedText,
    ) -> Self {
        Self {
            code: code.into(),
            severity: Severity::Warning,
            path: path.into(),
            message,
            fix: None,
        }
    }
}

/// A plain-language error returned across IPC. It never contains a raw stack
/// trace or an internal panic message.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UserError {
    pub code: String,
    pub message_en: String,
    pub message_fa: String,
}

impl UserError {
    pub fn new(
        code: impl Into<String>,
        message_en: impl Into<String>,
        message_fa: impl Into<String>,
    ) -> Self {
        Self {
            code: code.into(),
            message_en: message_en.into(),
            message_fa: message_fa.into(),
        }
    }
}

impl std::fmt::Display for UserError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "{}: {}", self.code, self.message_en)
    }
}

impl std::error::Error for UserError {}
