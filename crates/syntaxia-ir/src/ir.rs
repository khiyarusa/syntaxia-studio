//! Language Definition IR, project file format, validation and one-click fixes.

use std::collections::{BTreeMap, BTreeSet};

use serde::{Deserialize, Serialize};

pub use crate::diagnostics::KeywordLanguage;
use crate::diagnostics::{
    Diagnostic, FixAction, FixSuggestion, LocalizedText, Severity, UserError,
};

/// Current version of the Language Definition IR.
pub const IR_VERSION: u32 = 1;
/// Current version of the `.syntaxia` project file wrapper.
pub const PROJECT_FORMAT_VERSION: u32 = 1;

/// Core keyword slots every language in Stage 00 understands.
pub const KEYWORD_ROLES: [&str; 9] = [
    "let", "print", "if", "else", "while", "function", "return", "true", "false",
];

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum TypingMode {
    Dynamic,
    Inferred,
    Strict,
}

/// The design family chosen when the language is started.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum TemplateKind {
    Education,
    #[default]
    Scripting,
    Game,
    Data,
    Systems,
    Web,
}

/// How blocks are written in generated sample code.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum SyntaxStyle {
    #[default]
    Indentation,
    Braces,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default, deny_unknown_fields)]
pub struct OperatorFlags {
    pub arithmetic: bool,
    pub comparison: bool,
    pub logical: bool,
    pub assignment: bool,
}

impl Default for OperatorFlags {
    fn default() -> Self {
        Self {
            arithmetic: true,
            comparison: true,
            logical: true,
            assignment: true,
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Keyword {
    pub en: String,
    pub fa: String,
}

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default, deny_unknown_fields)]
pub struct FeatureFlags {
    pub functions: bool,
    pub classes: bool,
    pub lists: bool,
    pub maps: bool,
    pub files: bool,
    pub network: bool,
    pub r#async: bool,
    pub generics: bool,
    pub null_safety: bool,
}

/// The single source of truth for a user's language. Never generated code.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct LanguageDefinition {
    pub ir_version: u32,
    pub id: String,
    pub version: String,
    pub name: String,
    pub description: LocalizedText,
    #[serde(default)]
    pub template_kind: TemplateKind,
    pub keyword_language: KeywordLanguage,
    pub keywords: BTreeMap<String, Keyword>,
    #[serde(default)]
    pub syntax_style: SyntaxStyle,
    #[serde(default)]
    pub operators: OperatorFlags,
    pub typing: TypingMode,
    #[serde(default)]
    pub features: FeatureFlags,
}

/// Workspace state travels with the project so crash recovery restores the
/// exact screen the user was on, not just the language definition.
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default, deny_unknown_fields)]
pub struct WorkspaceState {
    pub selected_block_id: Option<String>,
    pub playground_code: String,
    pub playground_output: Vec<String>,
    #[serde(default)]
    pub rtl_code: bool,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ProjectFile {
    pub format_version: u32,
    pub revision: u64,
    pub language: LanguageDefinition,
    #[serde(default)]
    pub workspace: WorkspaceState,
}

impl ProjectFile {
    pub fn new(language: LanguageDefinition) -> Self {
        Self {
            format_version: PROJECT_FORMAT_VERSION,
            revision: 1,
            language,
            workspace: WorkspaceState::default(),
        }
    }
}

/// Default bilingual spellings used when a required keyword slot is missing.
pub fn default_keyword(role: &str, lang: KeywordLanguage) -> String {
    let pair = match role {
        "let" => ("let", "بگذار"),
        "print" => ("print", "چاپ"),
        "if" => ("if", "اگر"),
        "else" => ("else", "وگرنه"),
        "while" => ("while", "تا"),
        "function" => ("function", "کار"),
        "return" => ("return", "برگرد"),
        "true" => ("true", "درست"),
        "false" => ("false", "نادرست"),
        _ => return role.to_string(),
    };
    match lang {
        KeywordLanguage::En => pair.0.to_string(),
        KeywordLanguage::Fa => pair.1.to_string(),
    }
}

fn role_label(role: &str, lang: KeywordLanguage) -> String {
    let pair = match role {
        "let" => ("variable", "متغیر"),
        "print" => ("print", "چاپ"),
        "if" => ("condition", "شرط"),
        "else" => ("otherwise", "وگرنه"),
        "while" => ("loop", "حلقه"),
        "function" => ("function", "تابع"),
        "return" => ("return", "برگرداندن"),
        "true" => ("true", "درست"),
        "false" => ("false", "نادرست"),
        _ => return role.to_string(),
    };
    match lang {
        KeywordLanguage::En => pair.0.to_string(),
        KeywordLanguage::Fa => pair.1.to_string(),
    }
}

fn language_name(lang: KeywordLanguage, ui_lang: KeywordLanguage) -> &'static str {
    match (lang, ui_lang) {
        (KeywordLanguage::En, KeywordLanguage::En) => "English",
        (KeywordLanguage::Fa, KeywordLanguage::En) => "Persian",
        (KeywordLanguage::En, KeywordLanguage::Fa) => "انگلیسی",
        (KeywordLanguage::Fa, KeywordLanguage::Fa) => "فارسی",
    }
}

fn is_valid_slug(value: &str) -> bool {
    let mut chars = value.chars();
    match chars.next() {
        None => false,
        Some(c) if !c.is_ascii_lowercase() => false,
        _ => {
            value.len() <= 48
                && value
                    .chars()
                    .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-')
        }
    }
}

fn slugify_name(name: &str) -> String {
    let mut out = String::new();
    let mut last_dash = false;
    for c in name.trim().chars() {
        if c.is_ascii_alphanumeric() {
            out.push(c.to_ascii_lowercase());
            last_dash = false;
        } else if !out.is_empty() && !last_dash {
            out.push('-');
            last_dash = true;
        }
    }
    while out.ends_with('-') {
        out.pop();
    }
    if out.is_empty() {
        return "my-language".to_string();
    }
    if !out.chars().next().is_some_and(|c| c.is_ascii_lowercase()) {
        out.insert_str(0, "lang-");
    }
    out.truncate(48);
    while out.ends_with('-') {
        out.pop();
    }
    out
}

fn is_semver_like(value: &str) -> bool {
    let parts: Vec<&str> = value.split('.').collect();
    parts.len() == 3
        && parts
            .iter()
            .all(|p| !p.is_empty() && p.chars().all(|c| c.is_ascii_digit()))
}

fn is_valid_keyword(value: &str) -> bool {
    let mut chars = value.chars();
    match chars.next() {
        None => false,
        Some(c) if !(c.is_alphabetic() || c == '_') => false,
        Some(_) => value.chars().all(|c| c.is_alphanumeric() || c == '_'),
    }
}

fn sanitize_keyword(raw: &str, fallback: &str) -> String {
    let mut out = String::new();
    for (index, c) in raw.trim().chars().enumerate() {
        if c.is_alphabetic() || c == '_' || (index > 0 && c.is_alphanumeric()) {
            out.push(c);
        }
    }
    if out.is_empty() {
        return fallback.to_string();
    }
    let first = out.chars().next().unwrap_or('_');
    if !(first.is_alphabetic() || first == '_') {
        out.insert(0, '_');
    }
    out
}

fn unique_keyword(base: &str, taken: &BTreeSet<String>) -> String {
    if !taken.contains(&base.to_lowercase()) {
        return base.to_string();
    }
    for n in 2..10_000 {
        let candidate = format!("{base}_{n}");
        if !taken.contains(&candidate.to_lowercase()) {
            return candidate;
        }
    }
    format!("{base}_x")
}

fn taken_keywords(
    language: &LanguageDefinition,
    lang: KeywordLanguage,
    exclude_role: &str,
) -> BTreeSet<String> {
    language
        .keywords
        .iter()
        .filter(|(role, _)| role.as_str() != exclude_role)
        .map(|(_, keyword)| match lang {
            KeywordLanguage::En => keyword.en.to_lowercase(),
            KeywordLanguage::Fa => keyword.fa.to_lowercase(),
        })
        .collect()
}

fn get_spelling(keyword: &Keyword, lang: KeywordLanguage) -> &str {
    match lang {
        KeywordLanguage::En => &keyword.en,
        KeywordLanguage::Fa => &keyword.fa,
    }
}

/// Validate a language definition. Order is deterministic so shared golden
/// fixtures stay identical between the Rust core and the TypeScript UI.
pub fn validate_language(language: &LanguageDefinition) -> Vec<Diagnostic> {
    let mut diagnostics = Vec::new();

    if language.ir_version != IR_VERSION {
        diagnostics.push(Diagnostic::error(
            "E1007",
            "irVersion",
            LocalizedText::new(
                format!(
                    "This language uses IR version {} but this version of Syntaxia Studio understands version {}.",
                    language.ir_version, IR_VERSION
                ),
                format!(
                    "این زبان از نسخهٔ {ir} IR استفاده میکند اما این نسخهٔ سینتاکسیا استودیو نسخهٔ {current} را میفهمد.",
                    ir = language.ir_version,
                    current = IR_VERSION
                ),
            ),
            None,
        ));
    }

    if !is_valid_slug(&language.id) {
        let suggestion = slugify_name(&language.name);
        diagnostics.push(Diagnostic::error(
            "E1002",
            "id",
            LocalizedText::new(
                "The language ID must start with a lowercase letter and use only lowercase letters, numbers and dashes (up to 48 characters).",
                "شناسهٔ زبان باید با حرف کوچک انگلیسی شروع شود و فقط حروف کوچک، عدد و خط تیره داشته باشد (حداکثر ۴۸ نویسه).",
            ),
            Some(FixSuggestion {
                action: FixAction::SetId {
                    value: suggestion.clone(),
                },
                label: LocalizedText::new(
                    format!("Use “{suggestion}” as the ID"),
                    format!("استفاده از «{suggestion}» بهعنوان شناسه"),
                ),
            }),
        ));
    }

    let trimmed_name = language.name.trim();
    if trimmed_name.is_empty() || trimmed_name.chars().count() > 80 {
        let suggestion: String = if trimmed_name.is_empty() {
            "My Language".to_string()
        } else {
            trimmed_name.chars().take(80).collect()
        };
        let (en, fa) = if trimmed_name.is_empty() {
            (
                "Your language needs a name so learners can recognise it.",
                "زبان شما به یک نام نیاز دارد تا یادگیرندگان آن را بشناسند.",
            )
        } else {
            (
                "Language names can be up to 80 characters long.",
                "نام زبان میتواند حداکثر ۸۰ نویسه باشد.",
            )
        };
        diagnostics.push(Diagnostic::error(
            "E1001",
            "name",
            LocalizedText::new(en, fa),
            Some(FixSuggestion {
                action: FixAction::SetName {
                    value: suggestion.clone(),
                },
                label: LocalizedText::new(
                    format!("Use “{suggestion}”"),
                    format!("استفاده از «{suggestion}»"),
                ),
            }),
        ));
    }

    if !is_semver_like(&language.version) {
        diagnostics.push(Diagnostic::error(
            "E1008",
            "version",
            LocalizedText::new(
                "The language version must look like 0.1.0 (three numbers separated by dots).",
                "نسخهٔ زبان باید مانند ۰.۱.۰ باشد (سه عدد که با نقطه جدا شدهاند).",
            ),
            Some(FixSuggestion {
                action: FixAction::SetVersion {
                    value: "0.1.0".to_string(),
                },
                label: LocalizedText::new("Use version 0.1.0", "استفاده از نسخهٔ ۰.۱.۰"),
            }),
        ));
    }

    if language.description.en.trim().is_empty() {
        diagnostics.push(Diagnostic::warning(
            "W1001",
            "description.en",
            LocalizedText::new(
                "Add a short English tagline so the language card feels friendly and clear.",
                "یک توضیح کوتاه انگلیسی اضافه کنید تا کارت زبان دوستانه و روشن باشد.",
            ),
        ));
    }
    if language.description.fa.trim().is_empty() {
        diagnostics.push(Diagnostic::warning(
            "W1002",
            "description.fa",
            LocalizedText::new(
                "Add a short Persian tagline so Persian-speaking learners feel at home.",
                "یک توضیح کوتاه فارسی اضافه کنید تا یادگیرندگان فارسیزبان احساس راحتی کنند.",
            ),
        ));
    }

    for role in KEYWORD_ROLES {
        if !language.keywords.contains_key(role) {
            let en = default_keyword(role, KeywordLanguage::En);
            let fa = default_keyword(role, KeywordLanguage::Fa);
            diagnostics.push(Diagnostic::error(
                "E1006",
                format!("keywords.{role}"),
                LocalizedText::new(
                    format!(
                        "Your language needs a word for “{}”.",
                        role_label(role, KeywordLanguage::En)
                    ),
                    format!(
                        "زبان شما به واژهای برای «{}» نیاز دارد.",
                        role_label(role, KeywordLanguage::Fa)
                    ),
                ),
                Some(FixSuggestion {
                    action: FixAction::AddKeyword {
                        role: role.to_string(),
                        en: en.clone(),
                        fa,
                    },
                    label: LocalizedText::new(
                        format!("Add “{en}” as the {role} word"),
                        format!("افزودن «{en}» بهعنوان واژهٔ {role}"),
                    ),
                }),
            ));
        }
    }

    for (role, keyword) in &language.keywords {
        for lang in [KeywordLanguage::En, KeywordLanguage::Fa] {
            let value = get_spelling(keyword, lang);
            let path = format!("keywords.{role}.{}", lang.as_str());
            let ui_lang = lang;
            if value.is_empty() {
                let at_least_trimmed = value.trim();
                let fallback = if at_least_trimmed.is_empty() {
                    default_keyword(role, lang)
                } else {
                    sanitize_keyword(at_least_trimmed, &default_keyword(role, lang))
                };
                let taken = taken_keywords(language, lang, role);
                let suggestion = unique_keyword(&fallback, &taken);
                diagnostics.push(Diagnostic::error(
                    "E1003",
                    path,
                    LocalizedText::new(
                        format!(
                            "The word for “{}” in {} is empty.",
                            role_label(role, KeywordLanguage::En),
                            language_name(lang, KeywordLanguage::En)
                        ),
                        format!(
                            "واژهٔ «{}» در {} خالی است.",
                            role_label(role, KeywordLanguage::Fa),
                            language_name(lang, KeywordLanguage::Fa)
                        ),
                    ),
                    Some(FixSuggestion {
                        action: FixAction::SetKeyword {
                            role: role.clone(),
                            lang,
                            value: suggestion.clone(),
                        },
                        label: LocalizedText::new(
                            format!("Use “{suggestion}” instead"),
                            format!("استفاده از «{suggestion}» بهجای آن"),
                        ),
                    }),
                ));
            } else if !is_valid_keyword(value) {
                let fallback = default_keyword(role, lang);
                let sanitized = sanitize_keyword(value, &fallback);
                let taken = taken_keywords(language, lang, role);
                let suggestion = unique_keyword(&sanitized, &taken);
                diagnostics.push(Diagnostic::error(
                    "E1004",
                    path,
                    LocalizedText::new(
                        format!(
                            "“{value}” can't be a word because it contains spaces or symbols. Use letters, numbers or underscores, starting with a letter."
                        ),
                        format!(
                            "«{value}» نمیتواند یک واژه باشد چون فاصله یا نماد دارد. فقط از حروف، اعداد یا زیرخط استفاده کنید و با حرف شروع کنید."
                        ),
                    ),
                    Some(FixSuggestion {
                        action: FixAction::SetKeyword {
                            role: role.clone(),
                            lang,
                            value: suggestion.clone(),
                        },
                        label: LocalizedText::new(
                            format!("Use “{suggestion}” instead"),
                            format!("استفاده از «{suggestion}» بهجای آن"),
                        ),
                    }),
                ));
            }

            let normalized = value.to_lowercase();
            if let Some(other_role) = language
                .keywords
                .iter()
                .filter(|(other, _)| other.as_str() != role.as_str())
                .find(|(other, other_keyword)| {
                    other.as_str() < role.as_str()
                        && get_spelling(other_keyword, lang).to_lowercase() == normalized
                })
                .map(|(other, _)| other.clone())
            {
                let taken = taken_keywords(language, lang, role);
                let base =
                    sanitize_keyword(&format!("{value}_{role}"), &default_keyword(role, lang));
                let suggestion = unique_keyword(&base, &taken);
                diagnostics.push(Diagnostic::error(
                    "E1005",
                    format!("keywords.{role}.{}", ui_lang.as_str()),
                    LocalizedText::new(
                        format!(
                            "The word “{value}” is already used for “{}” in {}. Choose a different word for “{}”.",
                            role_label(&other_role, KeywordLanguage::En),
                            language_name(lang, KeywordLanguage::En),
                            role_label(role, KeywordLanguage::En)
                        ),
                        format!(
                            "کلمهٔ «{value}» قبلاً برای «{}» در {} استفاده شده است. برای «{}» کلمهٔ دیگری انتخاب کنید.",
                            role_label(&other_role, KeywordLanguage::Fa),
                            language_name(lang, KeywordLanguage::Fa),
                            role_label(role, KeywordLanguage::Fa)
                        ),
                    ),
                    Some(FixSuggestion {
                        action: FixAction::SetKeyword {
                            role: role.clone(),
                            lang,
                            value: suggestion.clone(),
                        },
                        label: LocalizedText::new(
                            format!("Use “{suggestion}” instead"),
                            format!("استفاده از «{suggestion}» بهجای آن"),
                        ),
                    }),
                ));
            }
        }
    }

    if language.operators.logical {
        for (role, keyword) in &language.keywords {
            for lang in [KeywordLanguage::En, KeywordLanguage::Fa] {
                let value = get_spelling(keyword, lang);
                if matches!(value, "and" | "or" | "not") {
                    let taken = taken_keywords(language, lang, role);
                    let base =
                        sanitize_keyword(&format!("{value}_{role}"), &default_keyword(role, lang));
                    let suggestion = unique_keyword(&base, &taken);
                    diagnostics.push(Diagnostic {
                        code: "W1007".to_string(),
                        severity: Severity::Warning,
                        path: format!("keywords.{role}.{}", lang.as_str()),
                        message: LocalizedText::new(
                            format!(
                                "“{value}” is a built-in logic word when Logic operators are on. Choose another word or turn Logic off."
                            ),
                            format!(
                                "«{value}» وقتی عملگرهای منطقی روشن‌اند یک واژهٔ منطقی درون‌ساخت است. واژهٔ دیگری انتخاب کنید یا منطق را خاموش کنید."
                            ),
                        ),
                        fix: Some(FixSuggestion {
                            action: FixAction::SetKeyword {
                                role: role.clone(),
                                lang,
                                value: suggestion.clone(),
                            },
                            label: LocalizedText::new(
                                format!("Use “{suggestion}” instead"),
                                format!("استفاده از «{suggestion}» به‌جای آن"),
                            ),
                        }),
                    });
                }
            }
        }
    }

    if !(language.operators.arithmetic
        || language.operators.comparison
        || language.operators.logical
        || language.operators.assignment)
    {
        diagnostics.push(Diagnostic::warning(
            "W1003",
            "operators",
            LocalizedText::new(
                "None of the operator groups are turned on. Your language can still use words, but math, comparisons and logic helpers will be unavailable.",
                "هیچ‌کدام از گروه‌های عملگر روشن نیستند. زبان شما هنوز می‌تواند از واژه‌ها استفاده کند، اما ابزارهای ریاضی، مقایسه و منطق در دسترس نخواهند بود.",
            ),
        ));
    }

    if language.features.r#async && !language.features.functions {
        diagnostics.push(Diagnostic {
            code: "W1004".to_string(),
            severity: Severity::Warning,
            path: "features.async".to_string(),
            message: LocalizedText::new(
                "Async work needs functions. Turn on functions or switch async off.",
                "کار ناهمگام به توابع نیاز دارد. توابع را روشن کنید یا ناهمگامی را خاموش کنید.",
            ),
            fix: Some(FixSuggestion {
                action: FixAction::SetFeature {
                    feature: "functions".to_string(),
                    value: true,
                },
                label: LocalizedText::new("Turn on functions", "روشن کردن توابع"),
            }),
        });
    }

    if language.features.null_safety && language.typing == TypingMode::Dynamic {
        diagnostics.push(Diagnostic {
            code: "W1005".to_string(),
            severity: Severity::Warning,
            path: "features.nullSafety".to_string(),
            message: LocalizedText::new(
                "Null safety works best with inferred or strict typing. Switch to inferred typing or turn null safety off.",
                "ایمنی تهی با نوع‌دهی استنتاجی یا سخت‌گیر بهتر کار می‌کند. نوع‌دهی را استنتاجی کنید یا ایمنی تهی را خاموش کنید.",
            ),
            fix: Some(FixSuggestion {
                action: FixAction::SetTyping {
                    value: TypingMode::Inferred,
                },
                label: LocalizedText::new(
                    "Switch typing to Inferred",
                    "تغییر نوع‌دهی به استنتاجی",
                ),
            }),
        });
    }

    if language.features.generics && language.typing == TypingMode::Dynamic {
        diagnostics.push(Diagnostic {
            code: "W1006".to_string(),
            severity: Severity::Warning,
            path: "features.generics".to_string(),
            message: LocalizedText::new(
                "Generics need inferred or strict typing so type checks can help. Switch to inferred typing or turn generics off.",
                "جنریک‌ها به نوع‌دهی استنتاجی یا سخت‌گیر نیاز دارند تا بررسی نوع‌ها کمک کند. نوع‌دهی را استنتاجی کنید یا جنریک‌ها را خاموش کنید.",
            ),
            fix: Some(FixSuggestion {
                action: FixAction::SetTyping {
                    value: TypingMode::Inferred,
                },
                label: LocalizedText::new(
                    "Switch typing to Inferred",
                    "تغییر نوع‌دهی به استنتاجی",
                ),
            }),
        });
    }

    diagnostics
}

/// Apply a one-click fix to a language definition in place.
pub fn apply_fix(language: &mut LanguageDefinition, fix: &FixSuggestion) -> bool {
    match &fix.action {
        FixAction::SetName { value } => {
            language.name = value.clone();
            true
        }
        FixAction::SetId { value } => {
            language.id = value.clone();
            true
        }
        FixAction::SetVersion { value } => {
            language.version = value.clone();
            true
        }
        FixAction::SetKeyword { role, lang, value } => {
            if let Some(keyword) = language.keywords.get_mut(role) {
                match lang {
                    KeywordLanguage::En => keyword.en = value.clone(),
                    KeywordLanguage::Fa => keyword.fa = value.clone(),
                }
                true
            } else {
                false
            }
        }
        FixAction::AddKeyword { role, en, fa } => {
            language
                .keywords
                .entry(role.clone())
                .or_insert_with(|| Keyword {
                    en: en.clone(),
                    fa: fa.clone(),
                });
            true
        }
        FixAction::SetFeature { feature, value } => {
            let target = match feature.as_str() {
                "functions" => &mut language.features.functions,
                "classes" => &mut language.features.classes,
                "lists" => &mut language.features.lists,
                "maps" => &mut language.features.maps,
                "files" => &mut language.features.files,
                "network" => &mut language.features.network,
                "async" => &mut language.features.r#async,
                "generics" => &mut language.features.generics,
                "nullSafety" => &mut language.features.null_safety,
                _ => return false,
            };
            *target = *value;
            true
        }
        FixAction::SetTyping { value } => {
            language.typing = *value;
            true
        }
    }
}

/// Parse a `.syntaxia` project. Unknown/newer formats and malformed JSON get
/// plain-language bilingual errors; this function never panics or mutates.
pub fn parse_project_json(raw: &str) -> Result<ProjectFile, UserError> {
    let value: serde_json::Value = serde_json::from_str(raw).map_err(|error| {
        let line = error.line();
        let column = error.column();
        UserError::new(
            "E2003",
            format!(
                "This project file is not valid JSON (line {line}, column {column}). We kept your file safe and did not change it."
            ),
            format!(
                "این فایل پروژه JSON معتبری نیست (خط {line}، ستون {column}). فایل شما محفوظ ماند و تغییری نکرد."
            ),
        )
    })?;

    let format_version = match value.get("formatVersion") {
        None => {
            return Err(UserError::new(
                "E2002",
                "This file has no project format version, so it may be from an early build. We kept it unchanged.",
                "این فایل نسخهٔ قالب پروژه را ندارد و ممکن است از نسخههای اولیه باشد. آن را تغییری ندادیم.",
            ));
        }
        Some(v) => match v.as_u64() {
            Some(version) => version,
            None => {
                return Err(UserError::new(
                    "E2005",
                    "This project file is incomplete or has an invalid value in “formatVersion”. Your file has not been changed.",
                    "این فایل پروژه ناقص است یا مقدار نامعتبری در «formatVersion» دارد. فایل شما تغییری نکرده است.",
                ));
            }
        },
    };

    if format_version > u64::from(PROJECT_FORMAT_VERSION) {
        return Err(UserError::new(
            "E2001",
            format!(
                "This project was created with a newer version of Syntaxia Studio (format {format_version}). Update the app to open it. Your file has not been changed."
            ),
            format!(
                "این پروژه با نسخهٔ جدیدتری از سینتاکسیا استودیو ساخته شده است (قالب {format_version}). برای باز کردن آن برنامه را بهروزرسانی کنید. فایل شما تغییری نکرده است."
            ),
        ));
    }
    if format_version < u64::from(PROJECT_FORMAT_VERSION) {
        return Err(UserError::new(
            "E2004",
            format!(
                "This project uses older format {format_version}, which this version cannot migrate yet. Your file has not been changed."
            ),
            format!(
                "این پروژه از قالب قدیمیتر {format_version} استفاده میکند که این نسخه هنوز نمیتواند آن را مهاجرت دهد. فایل شما تغییری نکرده است."
            ),
        ));
    }

    let mut track = serde_path_to_error::Track::new();
    let deserializer = serde_path_to_error::Deserializer::new(value, &mut track);
    let project = ProjectFile::deserialize(deserializer).map_err(|_| {
        let path = track.path().to_string();
        let path = if path.is_empty() || path == "." {
            "project".to_string()
        } else {
            path.trim_start_matches('.').to_string()
        };
        UserError::new(
            "E2005",
            format!(
                "This project file is incomplete or has an invalid value in “{path}”. Your file has not been changed."
            ),
            format!(
                "این فایل پروژه ناقص است یا مقدار نامعتبری در «{path}» دارد. فایل شما تغییری نکرده است."
            ),
        )
    })?;

    Ok(project)
}

/// Serialize a project deterministically for storage.
pub fn to_pretty_json(project: &ProjectFile) -> Result<String, UserError> {
    let mut text = serde_json::to_string_pretty(project).map_err(|_| {
        UserError::new(
            "E2006",
            "We couldn't prepare your project for saving. Your work is still open and safe.",
            "نتوانستیم پروژه را برای ذخیره آماده کنیم. کار شما هنوز باز و محفوظ است.",
        )
    })?;
    text.push('\n');
    Ok(text)
}

/// Convenience for UI badges: does this diagnostic list contain any errors?
pub fn has_errors(diagnostics: &[Diagnostic]) -> bool {
    diagnostics
        .iter()
        .any(|diagnostic| diagnostic.severity == Severity::Error)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn base_language() -> LanguageDefinition {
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
            name: "Test Lang".to_string(),
            description: LocalizedText::new("A test language", "یک زبان آزمایشی"),
            template_kind: TemplateKind::Scripting,
            keyword_language: KeywordLanguage::En,
            keywords,
            syntax_style: SyntaxStyle::Indentation,
            operators: OperatorFlags::default(),
            typing: TypingMode::Dynamic,
            features: FeatureFlags::default(),
        }
    }

    #[test]
    fn valid_language_has_no_diagnostics() {
        assert!(validate_language(&base_language()).is_empty());
    }

    #[test]
    fn persian_keywords_are_valid_identifiers() {
        let mut language = base_language();
        language.keywords.get_mut("print").unwrap().fa = "چاپ".to_string();
        assert!(validate_language(&language).is_empty());
    }

    #[test]
    fn emoji_and_spaces_are_rejected_with_fix() {
        let mut language = base_language();
        language.keywords.get_mut("print").unwrap().en = "p r i n t".to_string();
        let diagnostics = validate_language(&language);
        assert_eq!(diagnostics.len(), 1);
        assert_eq!(diagnostics[0].code, "E1004");
        let fix = diagnostics[0].fix.as_ref().unwrap();
        assert!(apply_fix(&mut language, fix));
        assert!(validate_language(&language).is_empty());
    }

    #[test]
    fn duplicate_keywords_have_one_click_fix() {
        let mut language = base_language();
        language.keywords.get_mut("if").unwrap().en = "let".to_string();
        let diagnostics = validate_language(&language);
        assert_eq!(diagnostics.len(), 1);
        assert_eq!(diagnostics[0].code, "E1005");
        let fix = diagnostics[0].fix.as_ref().unwrap();
        assert!(apply_fix(&mut language, fix));
        assert!(validate_language(&language).is_empty());
    }

    #[test]
    fn missing_keyword_can_be_added_with_fix() {
        let mut language = base_language();
        language.keywords.remove("if");
        let diagnostics = validate_language(&language);
        assert_eq!(diagnostics.len(), 1);
        assert_eq!(diagnostics[0].code, "E1006");
        assert!(apply_fix(
            &mut language,
            diagnostics[0].fix.as_ref().unwrap()
        ));
        assert!(validate_language(&language).is_empty());
    }

    #[test]
    fn parse_newer_format_is_friendly() {
        let error = parse_project_json(r#"{"formatVersion": 99}"#).unwrap_err();
        assert_eq!(error.code, "E2001");
        assert!(error.message_en.contains("newer version"));
        assert!(!error.message_fa.is_empty());
    }

    #[test]
    fn parse_malformed_json_never_panics() {
        let error = parse_project_json("{ not json").unwrap_err();
        assert_eq!(error.code, "E2003");
    }
}
