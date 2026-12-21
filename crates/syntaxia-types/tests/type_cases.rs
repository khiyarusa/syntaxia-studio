use std::collections::BTreeMap;
use std::fs;
use std::path::PathBuf;

use serde::Deserialize;
use syntaxia_ir::templates::find_template;
use syntaxia_ir::{LanguageDefinition, TypingMode};
use syntaxia_types::check_program;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct TypeCase {
    name: String,
    template: String,
    #[serde(default)]
    patches: Vec<Patch>,
    source: String,
    expected_ok: bool,
    #[serde(default)]
    expected_inferred: Option<BTreeMap<String, String>>,
    expected_diagnostics: Vec<ExpectedDiagnostic>,
}

#[derive(Debug, Deserialize)]
#[serde(tag = "op", rename_all = "camelCase")]
#[allow(clippy::enum_variant_names)]
enum Patch {
    SetTyping { value: TypingMode },
    SetFeature { feature: String, value: bool },
    SetOperator { operator: String, value: bool },
    SetTypes { value: syntaxia_ir::TypeDefinitions },
}

#[derive(Debug, Deserialize, PartialEq, Eq)]
struct ExpectedDiagnostic {
    code: String,
    line: usize,
    column: usize,
}

fn load_cases() -> Vec<TypeCase> {
    let manifest_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let raw = fs::read_to_string(manifest_dir.join("../../examples/fixtures/type-cases.json"))
        .expect("read type fixtures");
    serde_json::from_str(&raw).expect("valid type fixture json")
}

fn apply_patches(language: &mut LanguageDefinition, patches: &[Patch]) {
    for patch in patches {
        match patch {
            Patch::SetTyping { value } => language.typing = *value,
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
            Patch::SetOperator { operator, value } => match operator.as_str() {
                "arithmetic" => language.operators.arithmetic = *value,
                "comparison" => language.operators.comparison = *value,
                "logical" => language.operators.logical = *value,
                "assignment" => language.operators.assignment = *value,
                other => panic!("unknown operator group {other}"),
            },
            Patch::SetTypes { value } => language.types = value.clone(),
        }
    }
}

#[test]
fn shared_type_fixtures_match_rust_checker() {
    let cases = load_cases();
    assert!(cases.len() >= 20);
    let mut failures = Vec::new();
    for case in &cases {
        let mut language = find_template(&case.template).unwrap().unwrap();
        apply_patches(&mut language, &case.patches);
        let result = check_program(&language, &case.source);
        let diagnostics: Vec<ExpectedDiagnostic> = result
            .diagnostics
            .iter()
            .map(|item| ExpectedDiagnostic {
                code: item.code.clone(),
                line: item.line,
                column: item.column,
            })
            .collect();
        let mut problems = Vec::new();
        if result.ok != case.expected_ok {
            problems.push(format!(
                "ok expected {} got {}",
                case.expected_ok, result.ok
            ));
        }
        if diagnostics != case.expected_diagnostics {
            problems.push(format!(
                "diagnostics expected {:?} got {:?}",
                case.expected_diagnostics, diagnostics
            ));
        }
        if let Some(expected) = &case.expected_inferred {
            if &result.inferred != expected {
                problems.push(format!(
                    "inferred expected {:?} got {:?}",
                    expected, result.inferred
                ));
            }
        }
        for diagnostic in &result.diagnostics {
            if diagnostic.message.en.trim().is_empty()
                || diagnostic.message.fa.trim().is_empty()
                || diagnostic.line == 0
                || diagnostic.column == 0
            {
                problems.push("diagnostic must be bilingual with valid position".to_string());
            }
        }
        if !problems.is_empty() {
            failures.push(format!("{}: {}", case.name, problems.join("; ")));
        }
    }
    assert!(failures.is_empty(), "{}", failures.join("\n"));
}

#[test]
fn diagnostics_include_hints_and_examples_for_type_errors() {
    let language = find_template("core").unwrap().unwrap();
    let result = check_program(
        &language,
        "let score: number = \"many\"\nfn greet(name: text): text {\n  return name\n}\nprint(greet(5))\n",
    );
    assert!(!result.ok);
    assert_eq!(result.diagnostics.len(), 2);
    for diagnostic in &result.diagnostics {
        assert!(diagnostic.hint.is_some(), "{}", diagnostic.code);
        assert!(diagnostic.example.is_some(), "{}", diagnostic.code);
        assert!(!diagnostic.message.en.is_empty());
        assert!(!diagnostic.message.fa.is_empty());
    }
}

#[test]
fn generic_return_substitution_flows_to_inferred_variable() {
    let mut language = find_template("core").unwrap().unwrap();
    language.typing = TypingMode::Inferred;
    let result = check_program(
        &language,
        "fn identity<T>(value: T): T {\n  return value\n}\nlet answer = identity(42)\nlet bad: text = identity(7)\n",
    );
    assert!(!result.ok);
    assert_eq!(result.diagnostics.len(), 1);
    assert_eq!(result.diagnostics[0].code, "E7008");
    assert_eq!(result.diagnostics[0].line, 5);
    assert_eq!(
        result.inferred.get("answer").map(String::as_str),
        Some("number")
    );
}
