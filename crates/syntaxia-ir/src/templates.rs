//! Built-in example languages. The JSON files under `examples/templates/` are
//! the single source of truth: Rust embeds them, the UI imports the same files,
//! and tests validate every one of them.

use crate::diagnostics::UserError;
use crate::ir::LanguageDefinition;

/// (file stem, embedded JSON) for each shipped template.
pub const TEMPLATE_SOURCES: &[(&str, &str)] = &[
    (
        "salam",
        include_str!("../../../examples/templates/salam.json"),
    ),
    (
        "bolt",
        include_str!("../../../examples/templates/bolt.json"),
    ),
    (
        "pixel",
        include_str!("../../../examples/templates/pixel.json"),
    ),
    (
        "dataflow",
        include_str!("../../../examples/templates/dataflow.json"),
    ),
    (
        "core",
        include_str!("../../../examples/templates/core.json"),
    ),
    (
        "webby",
        include_str!("../../../examples/templates/webby.json"),
    ),
    (
        "calc",
        include_str!("../../../examples/templates/calc.json"),
    ),
    (
        "chatty",
        include_str!("../../../examples/templates/chatty.json"),
    ),
    (
        "quest",
        include_str!("../../../examples/templates/quest.json"),
    ),
    (
        "parsi",
        include_str!("../../../examples/templates/parsi.json"),
    ),
    (
        "kiddo",
        include_str!("../../../examples/templates/kiddo.json"),
    ),
];

/// Parse all embedded templates. A failure here means the app was packaged
/// with a damaged built-in file, so we return a friendly error, never panic.
pub fn all_templates() -> Result<Vec<LanguageDefinition>, UserError> {
    TEMPLATE_SOURCES
        .iter()
        .map(|(name, raw)| {
            serde_json::from_str::<LanguageDefinition>(raw).map_err(|_| {
                UserError::new(
                    "E4001",
                    format!(
                        "The built-in template “{name}” is damaged. Reinstall Syntaxia Studio to repair it."
                    ),
                    format!(
                        "قالب داخلی «{name}» آسیب دیده است. برای ترمیم، سینتاکسیا استودیو را دوباره نصب کنید."
                    ),
                )
            })
        })
        .collect()
}

/// Look up one template by its stable ID.
pub fn find_template(id: &str) -> Result<Option<LanguageDefinition>, UserError> {
    Ok(all_templates()?
        .into_iter()
        .find(|template| template.id == id))
}
