//! Language Definition IR, project file format, validation and one-click fixes.

use std::collections::{BTreeMap, BTreeSet};

use serde::{Deserialize, Serialize};

pub use crate::diagnostics::KeywordLanguage;
use crate::diagnostics::{
    Diagnostic, FixAction, FixSuggestion, LocalizedText, Severity, UserError,
};

/// Current version of the Language Definition IR.
pub const IR_VERSION: u32 = 2;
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
pub struct StructField {
    pub name: String,
    #[serde(rename = "type")]
    pub type_name: String,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct StructDefinition {
    pub name: String,
    #[serde(default)]
    pub fields: Vec<StructField>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct EnumDefinition {
    pub name: String,
    #[serde(default)]
    pub variants: Vec<String>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct UnionDefinition {
    pub name: String,
    #[serde(default)]
    pub types: Vec<String>,
}

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default, deny_unknown_fields)]
pub struct TypeDefinitions {
    pub structs: Vec<StructDefinition>,
    pub enums: Vec<EnumDefinition>,
    pub unions: Vec<UnionDefinition>,
}

/// Standard-library packs a language can turn on or off. Core helper packs
/// default to on for backward compatibility with older projects; packs that are
/// not implemented yet default to off and are listed in the pack registry.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default, deny_unknown_fields)]
pub struct PackFlags {
    pub core: bool,
    pub math: bool,
    pub strings: bool,
    pub lists: bool,
    pub json: bool,
    pub dates: bool,
    pub files: bool,
    pub http: bool,
    pub games: bool,
    pub ui: bool,
    pub automation: bool,
    pub sqlite: bool,
    pub crypto: bool,
}

impl Default for PackFlags {
    fn default() -> Self {
        Self {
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
        }
    }
}

impl PackFlags {
    pub fn is_enabled(&self, pack: &str) -> bool {
        match pack {
            "core" => self.core,
            "math" => self.math,
            "strings" => self.strings,
            "lists" => self.lists,
            "json" => self.json,
            "dates" => self.dates,
            "files" => self.files,
            "http" => self.http,
            "games" => self.games,
            "ui" => self.ui,
            "automation" => self.automation,
            "sqlite" => self.sqlite,
            "crypto" => self.crypto,
            _ => false,
        }
    }
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Associativity {
    #[default]
    Left,
    Right,
}

/// Stage 43 grammar depth options. All fields default so v3 projects load
/// unchanged; the language still parses the same core syntax.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default, deny_unknown_fields)]
pub struct GrammarOptions {
    pub comments: Vec<String>,
    pub mixed_keywords: bool,
    pub hex_numbers: bool,
    pub binary_numbers: bool,
    pub numeric_underscores: bool,
    pub single_quotes: bool,
    pub associativity: Associativity,
}

impl Default for GrammarOptions {
    fn default() -> Self {
        Self {
            comments: vec!["#".to_string(), "//".to_string()],
            mixed_keywords: false,
            hex_numbers: true,
            binary_numbers: true,
            numeric_underscores: true,
            single_quotes: true,
            associativity: Associativity::Left,
        }
    }
}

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
    #[serde(default)]
    pub types: TypeDefinitions,
    #[serde(default)]
    pub packs: PackFlags,
    #[serde(default)]
    pub grammar: GrammarOptions,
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
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub blocks_json: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub block_past_json: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub block_future_json: Option<String>,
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

const BUILTIN_TYPE_NAMES: [&str; 7] = ["number", "text", "boolean", "list", "map", "any", "null"];

fn is_valid_type_ident(value: &str) -> bool {
    let mut chars = value.chars();
    match chars.next() {
        Some(first) if first.is_alphabetic() || first == '_' => {
            value.chars().all(|c| c.is_alphanumeric() || c == '_')
        }
        _ => false,
    }
}

fn sanitize_type_name(raw: &str, fallback: &str, taken: &BTreeSet<String>) -> String {
    let mut out = String::new();
    for (index, c) in raw.trim().chars().enumerate() {
        if c.is_alphabetic() || c == '_' || (index > 0 && c.is_alphanumeric()) {
            out.push(c);
        }
    }
    if out.is_empty() {
        out = fallback.to_string();
    }
    let first = out.chars().next().unwrap_or('T');
    if !(first.is_alphabetic() || first == '_') {
        out.insert(0, 'T');
    }
    if BUILTIN_TYPE_NAMES.contains(&out.as_str()) {
        out.push_str("Type");
    }
    if !taken.contains(&out) {
        return out;
    }
    for n in 2..10_000 {
        let candidate = format!("{out}{n}");
        if !taken.contains(&candidate) {
            return candidate;
        }
    }
    format!("{out}X")
}

fn unique_ident(base: &str, fallback: &str, taken: &BTreeSet<String>) -> String {
    let out = sanitize_type_name(base, fallback, &BTreeSet::new());
    // Field/variant names may reuse built-in type words; only check the taken set.
    if BUILTIN_TYPE_NAMES.contains(&out.as_str()) {
        // Keep it readable; builtin words are valid field/variant names.
    }
    if !taken.contains(&out) {
        return out;
    }
    for n in 2..10_000 {
        let candidate = format!("{out}{n}");
        if !taken.contains(&candidate) {
            return candidate;
        }
    }
    format!("{out}X")
}

fn split_top_level_type(expr: &str, separator: char) -> Result<Vec<String>, ()> {
    let mut parts = Vec::new();
    let mut current = String::new();
    let mut depth = 0i32;
    for c in expr.chars() {
        match c {
            '<' => {
                depth += 1;
                current.push(c);
            }
            '>' => {
                depth -= 1;
                if depth < 0 {
                    return Err(());
                }
                current.push(c);
            }
            c if c == separator && depth == 0 => {
                parts.push(current.trim().to_string());
                current.clear();
            }
            _ => current.push(c),
        }
    }
    if depth != 0 {
        return Err(());
    }
    parts.push(current.trim().to_string());
    Ok(parts)
}

fn validate_type_expr_string(
    expr: &str,
    custom: &BTreeSet<String>,
    refs: &mut BTreeSet<String>,
) -> Result<(), ()> {
    let trimmed = expr.trim();
    if trimmed.is_empty() {
        return Err(());
    }
    let body = if let Some(stripped) = trimmed.strip_suffix('?') {
        stripped.trim()
    } else {
        trimmed
    };
    if body.is_empty() || body.ends_with('?') {
        return Err(());
    }
    let parts = split_top_level_type(body, '|')?;
    for part in parts {
        validate_type_atom(part.trim(), custom, refs)?;
    }
    Ok(())
}

fn validate_type_atom(
    part: &str,
    custom: &BTreeSet<String>,
    refs: &mut BTreeSet<String>,
) -> Result<(), ()> {
    let mut base = part.trim();
    if let Some(stripped) = base.strip_suffix('?') {
        base = stripped.trim();
    }
    if base.is_empty() || base.ends_with('?') {
        return Err(());
    }
    if let Some(open) = base.find('<') {
        if !base.ends_with('>') {
            return Err(());
        }
        let name = base[..open].trim();
        let inner = &base[open + 1..base.len() - 1];
        if !(name == "list" || name == "map") || inner.trim().is_empty() {
            return Err(());
        }
        let args = split_top_level_type(inner, ',')?;
        if args.len() != 1 || args[0].trim().is_empty() {
            return Err(());
        }
        return validate_type_expr_string(&args[0], custom, refs);
    }
    if !is_valid_type_ident(base) {
        return Err(());
    }
    if BUILTIN_TYPE_NAMES.contains(&base) {
        return Ok(());
    }
    if custom.contains(base) {
        refs.insert(base.to_string());
        return Ok(());
    }
    Err(())
}

fn find_type_path(
    graph: &BTreeMap<String, BTreeSet<String>>,
    start: &str,
    goal: &str,
    visited: &mut BTreeSet<String>,
) -> Option<Vec<String>> {
    if start == goal {
        return Some(vec![goal.to_string()]);
    }
    if !visited.insert(start.to_string()) {
        return None;
    }
    if let Some(neighbors) = graph.get(start) {
        for next in neighbors {
            if let Some(mut path) = find_type_path(graph, next, goal, visited) {
                path.insert(0, start.to_string());
                return Some(path);
            }
        }
    }
    None
}

fn type_fix(types: &TypeDefinitions, label: LocalizedText) -> FixSuggestion {
    FixSuggestion {
        action: FixAction::SetTypes {
            types: types.clone(),
        },
        label,
    }
}

fn validate_type_definitions(language: &LanguageDefinition) -> Vec<Diagnostic> {
    let mut diagnostics = Vec::new();
    let types = &language.types;
    let mut all_names: BTreeSet<String> = BTreeSet::new();
    for item in types
        .structs
        .iter()
        .map(|item| &item.name)
        .chain(types.enums.iter().map(|item| &item.name))
        .chain(types.unions.iter().map(|item| &item.name))
    {
        if !item.is_empty() {
            all_names.insert(item.clone());
        }
    }
    let custom_names: BTreeSet<String> = all_names
        .iter()
        .filter(|name| is_valid_type_ident(name) && !BUILTIN_TYPE_NAMES.contains(&name.as_str()))
        .cloned()
        .collect();

    let mut used_names: BTreeSet<String> = BTreeSet::new();

    // 1. Names (structs, then enums, then unions)
    for (index, item) in types.structs.iter().enumerate() {
        let path = format!("types.structs.{index}.name");
        let invalid = item.name.is_empty()
            || !is_valid_type_ident(&item.name)
            || BUILTIN_TYPE_NAMES.contains(&item.name.as_str());
        let duplicate = !invalid && used_names.contains(&item.name);
        if invalid || duplicate {
            let taken: BTreeSet<String> = all_names.union(&used_names).cloned().collect();
            let suggestion = sanitize_type_name(&item.name, "Type", &taken);
            let mut fixed = types.clone();
            fixed.structs[index].name = suggestion.clone();
            let (en, fa) = if duplicate {
                (
                    format!(
                        "The type name “{}” is already used. Every type needs its own unique name.",
                        item.name
                    ),
                    format!(
                        "نام نوع «{}» قبلاً استفاده شده است. هر نوع به نام یکتای خودش نیاز دارد.",
                        item.name
                    ),
                )
            } else {
                (
                    format!("The type name “{}” can't be used. Use letters, numbers or underscores, start with a letter, and avoid built-in names.", item.name),
                    format!("نام نوع «{}» قابل استفاده نیست. فقط از حروف، اعداد یا زیرخط استفاده کنید، با حرف شروع کنید و نام‌های درون‌ساخت را بردارید.", item.name),
                )
            };
            diagnostics.push(Diagnostic::error(
                "E1010",
                path,
                LocalizedText::new(en, fa),
                Some(type_fix(
                    &fixed,
                    LocalizedText::new(
                        format!("Rename to “{suggestion}”"),
                        format!("تغییر نام به «{suggestion}»"),
                    ),
                )),
            ));
        }
        if !item.name.is_empty() {
            used_names.insert(item.name.clone());
        }
    }
    for (index, item) in types.enums.iter().enumerate() {
        let path = format!("types.enums.{index}.name");
        let invalid = item.name.is_empty()
            || !is_valid_type_ident(&item.name)
            || BUILTIN_TYPE_NAMES.contains(&item.name.as_str());
        let duplicate = !invalid && used_names.contains(&item.name);
        if invalid || duplicate {
            let taken: BTreeSet<String> = all_names.union(&used_names).cloned().collect();
            let suggestion = sanitize_type_name(&item.name, "Type", &taken);
            let mut fixed = types.clone();
            fixed.enums[index].name = suggestion.clone();
            let (en, fa) = if duplicate {
                (
                    format!(
                        "The type name “{}” is already used. Every type needs its own unique name.",
                        item.name
                    ),
                    format!(
                        "نام نوع «{}» قبلاً استفاده شده است. هر نوع به نام یکتای خودش نیاز دارد.",
                        item.name
                    ),
                )
            } else {
                (
                    format!("The type name “{}” can't be used. Use letters, numbers or underscores, start with a letter, and avoid built-in names.", item.name),
                    format!("نام نوع «{}» قابل استفاده نیست. فقط از حروف، اعداد یا زیرخط استفاده کنید، با حرف شروع کنید و نام‌های درون‌ساخت را بردارید.", item.name),
                )
            };
            diagnostics.push(Diagnostic::error(
                "E1010",
                path,
                LocalizedText::new(en, fa),
                Some(type_fix(
                    &fixed,
                    LocalizedText::new(
                        format!("Rename to “{suggestion}”"),
                        format!("تغییر نام به «{suggestion}»"),
                    ),
                )),
            ));
        }
        if !item.name.is_empty() {
            used_names.insert(item.name.clone());
        }
    }
    for (index, item) in types.unions.iter().enumerate() {
        let path = format!("types.unions.{index}.name");
        let invalid = item.name.is_empty()
            || !is_valid_type_ident(&item.name)
            || BUILTIN_TYPE_NAMES.contains(&item.name.as_str());
        let duplicate = !invalid && used_names.contains(&item.name);
        if invalid || duplicate {
            let taken: BTreeSet<String> = all_names.union(&used_names).cloned().collect();
            let suggestion = sanitize_type_name(&item.name, "Type", &taken);
            let mut fixed = types.clone();
            fixed.unions[index].name = suggestion.clone();
            let (en, fa) = if duplicate {
                (
                    format!(
                        "The type name “{}” is already used. Every type needs its own unique name.",
                        item.name
                    ),
                    format!(
                        "نام نوع «{}» قبلاً استفاده شده است. هر نوع به نام یکتای خودش نیاز دارد.",
                        item.name
                    ),
                )
            } else {
                (
                    format!("The type name “{}” can't be used. Use letters, numbers or underscores, start with a letter, and avoid built-in names.", item.name),
                    format!("نام نوع «{}» قابل استفاده نیست. فقط از حروف، اعداد یا زیرخط استفاده کنید، با حرف شروع کنید و نام‌های درون‌ساخت را بردارید.", item.name),
                )
            };
            diagnostics.push(Diagnostic::error(
                "E1010",
                path,
                LocalizedText::new(en, fa),
                Some(type_fix(
                    &fixed,
                    LocalizedText::new(
                        format!("Rename to “{suggestion}”"),
                        format!("تغییر نام به «{suggestion}»"),
                    ),
                )),
            ));
        }
        if !item.name.is_empty() {
            used_names.insert(item.name.clone());
        }
    }

    let mut graph: BTreeMap<String, BTreeSet<String>> = BTreeMap::new();
    let mut struct_refs: Vec<Vec<(usize, BTreeSet<String>)>> = Vec::new();
    struct_refs.resize(types.structs.len(), Vec::new());
    let mut union_refs: Vec<Vec<(usize, BTreeSet<String>)>> = Vec::new();
    union_refs.resize(types.unions.len(), Vec::new());

    // 2. Struct fields, enum variants, union members
    for (si, item) in types.structs.iter().enumerate() {
        let mut seen_fields: BTreeSet<String> = BTreeSet::new();
        for (fi, field) in item.fields.iter().enumerate() {
            let path = format!("types.structs.{si}.fields.{fi}.name");
            let invalid = field.name.is_empty() || !is_valid_type_ident(&field.name);
            let duplicate = !invalid && seen_fields.contains(&field.name);
            if invalid || duplicate {
                let taken: BTreeSet<String> = item
                    .fields
                    .iter()
                    .map(|f| f.name.clone())
                    .chain(seen_fields.iter().cloned())
                    .collect();
                let suggestion = unique_ident(&field.name, "field", &taken);
                let mut fixed = types.clone();
                fixed.structs[si].fields[fi].name = suggestion.clone();
                let (en, fa) = if duplicate {
                    (
                        format!("The struct “{}” already has a field called “{}”. Field names must be unique.", item.name, field.name),
                        format!("ساختار «{}» از قبل فیلدی به نام «{}» دارد. نام فیلدها باید یکتا باشند.", item.name, field.name),
                    )
                } else {
                    (
                        format!("The field name “{}” can't be used. Use letters, numbers or underscores, starting with a letter.", field.name),
                        format!("نام فیلد «{}» قابل استفاده نیست. از حروف، اعداد یا زیرخط استفاده کنید و با حرف شروع کنید.", field.name),
                    )
                };
                diagnostics.push(Diagnostic::error(
                    "E1011",
                    path,
                    LocalizedText::new(en, fa),
                    Some(type_fix(
                        &fixed,
                        LocalizedText::new(
                            format!("Rename to “{suggestion}”"),
                            format!("تغییر نام به «{suggestion}»"),
                        ),
                    )),
                ));
            }
            if !field.name.is_empty() {
                seen_fields.insert(field.name.clone());
            }
            let type_path = format!("types.structs.{si}.fields.{fi}.type");
            let mut refs = BTreeSet::new();
            match validate_type_expr_string(&field.type_name, &custom_names, &mut refs) {
                Ok(()) => {
                    if !refs.is_empty() {
                        struct_refs[si].push((fi, refs.clone()));
                        let entry = graph.entry(item.name.clone()).or_default();
                        for r in refs {
                            entry.insert(r);
                        }
                    }
                }
                Err(()) => {
                    let mut fixed = types.clone();
                    fixed.structs[si].fields[fi].type_name = "any".to_string();
                    diagnostics.push(Diagnostic::error(
                        "E1011",
                        type_path,
                        LocalizedText::new(
                            format!(
                                "The field “{}” uses “{}”, which isn't a valid type here. Use number, text, boolean, list<...>, map<...>, any, or one of your custom types.",
                                field.name, field.type_name
                            ),
                            format!(
                                "فیلد «{}» از «{}» استفاده می‌کند که اینجا نوع معتبری نیست. از number، text، boolean، list<...>، map<...>، any یا نوع‌های سفارشی خودت استفاده کن.",
                                field.name, field.type_name
                            ),
                        ),
                        Some(type_fix(
                            &fixed,
                            LocalizedText::new("Use “any” instead", "استفاده از «any» به‌جای آن"),
                        )),
                    ));
                }
            }
        }
    }

    for (ei, item) in types.enums.iter().enumerate() {
        if item.variants.is_empty() {
            let mut fixed = types.clone();
            fixed.enums[ei].variants = vec!["Variant1".to_string()];
            diagnostics.push(Diagnostic::error(
                "E1011",
                format!("types.enums.{ei}.variants"),
                LocalizedText::new(
                    format!("The enum “{}” needs at least one variant.", item.name),
                    format!("شمارشی «{}» به حداقل یک حالت نیاز دارد.", item.name),
                ),
                Some(type_fix(
                    &fixed,
                    LocalizedText::new("Add variant “Variant1”", "افزودن حالت «Variant1»"),
                )),
            ));
        }
        let mut seen_variants: BTreeSet<String> = BTreeSet::new();
        for (vi, variant) in item.variants.iter().enumerate() {
            let invalid = variant.is_empty() || !is_valid_type_ident(variant);
            let duplicate = !invalid && seen_variants.contains(variant);
            if invalid || duplicate {
                let taken: BTreeSet<String> = item
                    .variants
                    .iter()
                    .cloned()
                    .chain(seen_variants.iter().cloned())
                    .collect();
                let suggestion = unique_ident(variant, "Variant", &taken);
                let mut fixed = types.clone();
                fixed.enums[ei].variants[vi] = suggestion.clone();
                let (en, fa) = if duplicate {
                    (
                        format!("The enum “{}” already has a variant called “{}”. Variants must be unique.", item.name, variant),
                        format!("شمارشی «{}» از قبل حالتی به نام «{}» دارد. حالت‌ها باید یکتا باشند.", item.name, variant),
                    )
                } else {
                    (
                        format!("The variant name “{}” can't be used. Use letters, numbers or underscores, starting with a letter.", variant),
                        format!("نام حالت «{}» قابل استفاده نیست. از حروف، اعداد یا زیرخط استفاده کنید و با حرف شروع کنید.", variant),
                    )
                };
                diagnostics.push(Diagnostic::error(
                    "E1011",
                    format!("types.enums.{ei}.variants.{vi}"),
                    LocalizedText::new(en, fa),
                    Some(type_fix(
                        &fixed,
                        LocalizedText::new(
                            format!("Use “{suggestion}” instead"),
                            format!("استفاده از «{suggestion}» به‌جای آن"),
                        ),
                    )),
                ));
            }
            if !variant.is_empty() {
                seen_variants.insert(variant.clone());
            }
        }
    }

    for (ui, item) in types.unions.iter().enumerate() {
        if item.types.is_empty() {
            let mut fixed = types.clone();
            fixed.unions[ui].types = vec!["any".to_string()];
            diagnostics.push(Diagnostic::error(
                "E1011",
                format!("types.unions.{ui}.types"),
                LocalizedText::new(
                    format!("The union “{}” needs at least one member type.", item.name),
                    format!("اتحاد «{}» به حداقل یک نوع عضو نیاز دارد.", item.name),
                ),
                Some(type_fix(
                    &fixed,
                    LocalizedText::new("Add “any” to the union", "افزودن «any» به اتحاد"),
                )),
            ));
        }
        for (ti, member) in item.types.iter().enumerate() {
            let mut refs = BTreeSet::new();
            match validate_type_expr_string(member, &custom_names, &mut refs) {
                Ok(()) => {
                    if !refs.is_empty() {
                        union_refs[ui].push((ti, refs.clone()));
                        let entry = graph.entry(item.name.clone()).or_default();
                        for r in refs {
                            entry.insert(r);
                        }
                    }
                }
                Err(()) => {
                    let mut fixed = types.clone();
                    fixed.unions[ui].types[ti] = "any".to_string();
                    diagnostics.push(Diagnostic::error(
                        "E1011",
                        format!("types.unions.{ui}.types.{ti}"),
                        LocalizedText::new(
                            format!(
                                "The union “{}” lists “{}”, which isn't a valid type here. Use number, text, boolean, list<...>, map<...>, any, or one of your custom types.",
                                item.name, member
                            ),
                            format!(
                                "اتحاد «{}» نوع «{}» را فهرست کرده که اینجا نوع معتبری نیست. از number، text، boolean، list<...>، map<...>، any یا نوع‌های سفارشی خودت استفاده کن.",
                                item.name, member
                            ),
                        ),
                        Some(type_fix(
                            &fixed,
                            LocalizedText::new("Use “any” instead", "استفاده از «any» به‌جای آن"),
                        )),
                    ));
                }
            }
        }
    }

    // 3. Cyclic definitions with guided repair
    for (si, item) in types.structs.iter().enumerate() {
        for (fi, refs) in &struct_refs[si] {
            for ref_name in refs {
                let mut visited = BTreeSet::new();
                if let Some(path) = find_type_path(&graph, ref_name, &item.name, &mut visited) {
                    let mut chain = vec![item.name.clone()];
                    chain.extend(path);
                    let chain_text = chain.join(" → ");
                    let mut fixed = types.clone();
                    fixed.structs[si].fields[*fi].type_name = "any".to_string();
                    diagnostics.push(Diagnostic::error(
                        "E1012",
                        format!("types.structs.{si}.fields.{fi}.type"),
                        LocalizedText::new(
                            format!(
                                "The type “{}” refers to itself through “{}”: {chain_text}. Break the cycle so values have a finite shape.",
                                item.name, item.fields[*fi].name
                            ),
                            format!(
                                "نوع «{}» از طریق «{}» به خودش برمی‌گردد: {chain_text}. چرخه را بشکن تا مقدارها شکل محدود داشته باشند.",
                                item.name, item.fields[*fi].name
                            ),
                        ),
                        Some(type_fix(
                            &fixed,
                            LocalizedText::new(
                                "Use “any” to break the cycle",
                                "استفاده از «any» برای شکستن چرخه",
                            ),
                        )),
                    ));
                    break;
                }
            }
        }
    }
    for (ui, item) in types.unions.iter().enumerate() {
        for (ti, refs) in &union_refs[ui] {
            for ref_name in refs {
                let mut visited = BTreeSet::new();
                if let Some(path) = find_type_path(&graph, ref_name, &item.name, &mut visited) {
                    let mut chain = vec![item.name.clone()];
                    chain.extend(path);
                    let chain_text = chain.join(" → ");
                    let mut fixed = types.clone();
                    fixed.unions[ui].types[*ti] = "any".to_string();
                    diagnostics.push(Diagnostic::error(
                        "E1012",
                        format!("types.unions.{ui}.types.{ti}"),
                        LocalizedText::new(
                            format!(
                                "The union “{}” refers to itself through “{}”: {chain_text}. Break the cycle so values have a finite shape.",
                                item.name, item.types[*ti]
                            ),
                            format!(
                                "اتحاد «{}» از طریق «{}» به خودش برمی‌گردد: {chain_text}. چرخه را بشکن تا مقدارها شکل محدود داشته باشند.",
                                item.name, item.types[*ti]
                            ),
                        ),
                        Some(type_fix(
                            &fixed,
                            LocalizedText::new(
                                "Use “any” to break the cycle",
                                "استفاده از «any» برای شکستن چرخه",
                            ),
                        )),
                    ));
                    break;
                }
            }
        }
    }

    diagnostics
}

/// Validate a language definition. Order is deterministic so shared golden
/// fixtures stay identical between the Rust core and the TypeScript UI.
/// Validate a language definition against all IR rules.
///
/// requires: any `LanguageDefinition` (including partial/legacy data).
/// ensures: deterministic diagnostics, each bilingual with non-empty EN/FA
/// text and codes; never panics.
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

    diagnostics.extend(validate_type_definitions(language));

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
        FixAction::SetTypes { types } => {
            language.types = types.clone();
            true
        }
    }
}

/// Plain-language summary of what the v3 -> v4 project migration changed.
///
/// requires: any old/new format version number.
/// ensures: returns warm bilingual text; never panics.
pub fn migration_summary(from_version: u32) -> LocalizedText {
    if from_version <= 1 {
        LocalizedText::new(
            format!("This project was made with format {from_version}. It was opened safely in the new format: your language, words and programs are unchanged, and new grammar choices were filled with friendly defaults."),
            format!("این پروژه با قالب {from_version} ساخته شده بود. با خیال راحت در قالب تازه باز شد: زبان، واژه‌ها و برنامه‌هایت تغییری نکردند و انتخاب‌های تازهٔ دستور زبان با پیش‌فرض‌های دوستانه پر شدند."),
        )
    } else {
        LocalizedText::new(
            format!("This project already uses format {from_version}; nothing needed changing."),
            format!("این پروژه از قالب {from_version} استفاده می‌کند؛ نیازی به تغییر نبود."),
        )
    }
}

/// Parse a `.syntaxia` project.
///
/// requires: `raw` is any bytes-as-text from a project file or journal entry.
/// ensures: returns a valid `ProjectFile` (IR version migrated to current) or
/// a plain-words bilingual `UserError`; never panics; never mutates input.
pub fn parse_project_json(raw: &str) -> Result<ProjectFile, UserError> {
    let mut value: serde_json::Value = serde_json::from_str(raw).map_err(|error| {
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

    // Stage 43 migration: v3 languages (IR 1) open in v4 (IR 2) unchanged;
    // new grammar options receive safe defaults.
    if value
        .get("language")
        .and_then(|lang| lang.get("irVersion"))
        .and_then(|v| v.as_u64())
        == Some(1)
    {
        if let Some(lang) = value.get_mut("language").and_then(|v| v.as_object_mut()) {
            lang.insert("irVersion".to_string(), serde_json::json!(IR_VERSION));
        }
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

    debug_assert_eq!(project.format_version, PROJECT_FORMAT_VERSION);
    Ok(project)
}

/// Serialize a project deterministically for storage.
///
/// requires: a parsed `ProjectFile` at the current format version.
/// ensures: returns deterministic pretty JSON (trailing newline) that parses
/// back to an equal project, or a plain-words error; never panics.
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
            types: TypeDefinitions::default(),
            packs: PackFlags::default(),
            grammar: Default::default(),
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

    #[test]
    fn v3_ir1_project_migrates_to_ir2_with_grammar_defaults() {
        let raw = include_str!("../../../examples/fixtures/v3-project-ir1.json");
        let project = parse_project_json(raw).expect("v3 fixture parses");
        assert_eq!(project.format_version, PROJECT_FORMAT_VERSION);
        assert_eq!(project.language.ir_version, IR_VERSION);
        assert_eq!(project.language.grammar.comments, vec!["#", "//"]);
        assert!(!project.language.grammar.mixed_keywords);
        assert_eq!(project.language.grammar.associativity, Associativity::Left);
        let summary = migration_summary(1);
        assert!(summary.en.contains("format 1"));
        assert!(summary.fa.contains("قالب"));
    }
}
