//! Shared golden validation cases. The exact same JSON file is executed by the
//! TypeScript UI tests so both validation implementations stay in lockstep.

use std::fs;
use std::path::PathBuf;

use serde::Deserialize;
use syntaxia_ir::templates::find_template;
use syntaxia_ir::{
    apply_fix, has_errors, validate_language, KeywordLanguage, SyntaxStyle, TypeDefinitions,
    TypingMode,
};

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct FixtureFile {
    cases: Vec<Case>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Case {
    name: String,
    base: String,
    patches: Vec<Patch>,
    expected_codes: Vec<String>,
}

#[derive(Debug, Deserialize)]
#[serde(tag = "op", rename_all = "camelCase")]
enum Patch {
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
    RemoveKeyword {
        role: String,
    },
    SetTagline {
        lang: KeywordLanguage,
        value: String,
    },
    SetFeature {
        feature: String,
        value: bool,
    },
    SetTyping {
        value: TypingMode,
    },
    SetSyntaxStyle {
        value: SyntaxStyle,
    },
    SetOperator {
        operator: String,
        value: bool,
    },
    SetTypes {
        value: TypeDefinitions,
    },
}

fn load_cases() -> Vec<Case> {
    let manifest_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let raw =
        fs::read_to_string(manifest_dir.join("../../examples/fixtures/validation-cases.json"))
            .expect("read validation fixtures");
    // Accept either a bare array or an object with a `cases` field.
    let value: serde_json::Value = serde_json::from_str(&raw).expect("valid fixture json");
    if value.is_array() {
        serde_json::from_value(value).expect("fixture array")
    } else {
        serde_json::from_value::<FixtureFile>(value)
            .expect("fixture file")
            .cases
    }
}

fn apply_patches(language: &mut syntaxia_ir::LanguageDefinition, patches: &[Patch]) {
    for patch in patches {
        match patch {
            Patch::SetName { value } => language.name = value.clone(),
            Patch::SetId { value } => language.id = value.clone(),
            Patch::SetVersion { value } => language.version = value.clone(),
            Patch::SetKeyword { role, lang, value } => {
                let keyword = language.keywords.get_mut(role).expect("role exists");
                match lang {
                    KeywordLanguage::En => keyword.en = value.clone(),
                    KeywordLanguage::Fa => keyword.fa = value.clone(),
                }
            }
            Patch::RemoveKeyword { role } => {
                language.keywords.remove(role);
            }
            Patch::SetTagline { lang, value } => match lang {
                KeywordLanguage::En => language.description.en = value.clone(),
                KeywordLanguage::Fa => language.description.fa = value.clone(),
            },
            Patch::SetFeature { feature, value } => match feature.as_str() {
                "functions" => language.features.functions = *value,
                "classes" => language.features.classes = *value,
                "lists" => language.features.lists = *value,
                "maps" => language.features.maps = *value,
                "files" => language.features.files = *value,
                "network" => language.features.network = *value,
                "async" => language.features.r#async = *value,
                "generics" => language.features.generics = *value,
                "nullSafety" => language.features.null_safety = *value,
                other => panic!("unknown feature {other}"),
            },
            Patch::SetTyping { value } => language.typing = *value,
            Patch::SetSyntaxStyle { value } => language.syntax_style = *value,
            Patch::SetTypes { value } => language.types = value.clone(),
            Patch::SetOperator { operator, value } => match operator.as_str() {
                "arithmetic" => language.operators.arithmetic = *value,
                "comparison" => language.operators.comparison = *value,
                "logical" => language.operators.logical = *value,
                "assignment" => language.operators.assignment = *value,
                other => panic!("unknown operator group {other}"),
            },
        }
    }
}

#[test]
fn shared_fixtures_match_rust_validation_codes_in_order() {
    let cases = load_cases();
    assert!(cases.len() >= 10, "expected a meaningful fixture suite");

    for case in &cases {
        let mut language = find_template(&case.base)
            .expect("template lookup")
            .expect("template exists");
        apply_patches(&mut language, &case.patches);
        let diagnostics = validate_language(&language);
        let codes: Vec<String> = diagnostics.iter().map(|d| d.code.clone()).collect();
        assert_eq!(codes, case.expected_codes, "case: {}", case.name);
        for diagnostic in &diagnostics {
            assert!(!diagnostic.message.en.trim().is_empty(), "{}", case.name);
            assert!(!diagnostic.message.fa.trim().is_empty(), "{}", case.name);
            assert!(!diagnostic.path.is_empty(), "{}", case.name);
            let has_fix = diagnostic.fix.is_some();
            if diagnostic.code.starts_with('E') && diagnostic.code != "E1007" {
                assert!(has_fix, "error {} must offer a fix", diagnostic.code);
            }
        }
    }
}

#[test]
fn applying_offered_fixes_resolves_every_error_fixture() {
    for case in load_cases() {
        let mut language = find_template(&case.base).unwrap().unwrap();
        apply_patches(&mut language, &case.patches);
        for _ in 0..25 {
            let diagnostics = validate_language(&language);
            if !has_errors(&diagnostics) {
                break;
            }
            let fix = diagnostics
                .iter()
                .find_map(|diagnostic| diagnostic.fix.clone())
                .expect("an error fixture must expose at least one fix");
            assert!(apply_fix(&mut language, &fix));
        }
        let remaining = validate_language(&language);
        assert!(
            !has_errors(&remaining),
            "case '{}' still has errors: {:?}",
            case.name,
            remaining
        );
    }
}
