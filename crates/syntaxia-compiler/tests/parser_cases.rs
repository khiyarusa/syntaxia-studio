use std::fs;
use std::path::PathBuf;

use serde::Deserialize;
use syntaxia_compiler::{generate_grammar, parse_program, Expr, ParseResult, Statement};
use syntaxia_ir::templates::find_template;
use syntaxia_ir::LanguageDefinition;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ParserCase {
    name: String,
    template: String,
    #[serde(default)]
    patches: Vec<Patch>,
    source: String,
    expected_ok: bool,
    expected_statement_kinds: Vec<String>,
    expected_diagnostics: Vec<ExpectedDiagnostic>,
}

#[derive(Debug, Deserialize)]
#[serde(tag = "op", rename_all = "camelCase")]
#[allow(clippy::enum_variant_names)]
enum Patch {
    SetFeature {
        feature: String,
        value: bool,
    },
    SetOperator {
        operator: String,
        value: bool,
    },
    SetGrammar {
        key: String,
        value: serde_json::Value,
    },
}

#[derive(Debug, Deserialize, PartialEq, Eq)]
struct ExpectedDiagnostic {
    code: String,
    line: usize,
    column: usize,
}

fn load_cases() -> Vec<ParserCase> {
    let manifest_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let raw = fs::read_to_string(manifest_dir.join("../../examples/fixtures/parser-cases.json"))
        .expect("read parser fixtures");
    serde_json::from_str(&raw).expect("valid parser fixture json")
}

fn apply_patches(language: &mut LanguageDefinition, patches: &[Patch]) {
    for patch in patches {
        match patch {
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
            Patch::SetGrammar { key, value } => match key.as_str() {
                "comments" => {
                    language.grammar.comments = value
                        .as_array()
                        .expect("comments array")
                        .iter()
                        .map(|item| item.as_str().expect("comment string").to_string())
                        .collect();
                }
                "mixedKeywords" => {
                    language.grammar.mixed_keywords = value.as_bool().unwrap_or(false)
                }
                "hexNumbers" => language.grammar.hex_numbers = value.as_bool().unwrap_or(false),
                "binaryNumbers" => {
                    language.grammar.binary_numbers = value.as_bool().unwrap_or(false)
                }
                "numericUnderscores" => {
                    language.grammar.numeric_underscores = value.as_bool().unwrap_or(false)
                }
                "singleQuotes" => language.grammar.single_quotes = value.as_bool().unwrap_or(false),
                "associativity" => {
                    language.grammar.associativity = if value.as_str() == Some("right") {
                        syntaxia_ir::Associativity::Right
                    } else {
                        syntaxia_ir::Associativity::Left
                    };
                }
                other => panic!("unknown grammar key {other}"),
            },
        }
    }
}

fn check_case(case: &ParserCase) -> Result<(), String> {
    let mut language = find_template(&case.template)
        .map_err(|e| e.message_en)?
        .ok_or_else(|| format!("missing template {}", case.template))?;
    apply_patches(&mut language, &case.patches);
    let result = parse_program(&language, &case.source);
    if result.ok != case.expected_ok {
        return Err(format!(
            "ok mismatch: expected {}, got {} — {:?}",
            case.expected_ok, result.ok, result.diagnostics
        ));
    }
    let kinds = result.statement_kinds();
    if kinds != case.expected_statement_kinds {
        return Err(format!(
            "statement kinds mismatch: expected {:?}, got {:?}",
            case.expected_statement_kinds, kinds
        ));
    }
    let diagnostics: Vec<ExpectedDiagnostic> = result
        .diagnostics
        .iter()
        .map(|diagnostic| ExpectedDiagnostic {
            code: diagnostic.code.clone(),
            line: diagnostic.line,
            column: diagnostic.column,
        })
        .collect();
    if diagnostics != case.expected_diagnostics {
        return Err(format!(
            "diagnostics mismatch: expected {:?}, got {:?}",
            case.expected_diagnostics, diagnostics
        ));
    }
    for diagnostic in &result.diagnostics {
        if diagnostic.message.en.trim().is_empty()
            || diagnostic.message.fa.trim().is_empty()
            || diagnostic.line == 0
            || diagnostic.column == 0
        {
            return Err("diagnostic must be bilingual with 1-based line/column".to_string());
        }
    }
    Ok(())
}

#[test]
fn shared_parser_fixtures_produce_expected_results() {
    let cases = load_cases();
    assert!(cases.len() >= 12);
    let mut failures = Vec::new();
    for case in &cases {
        if let Err(message) = check_case(case) {
            failures.push(format!("{}: {}", case.name, message));
        }
    }
    assert!(failures.is_empty(), "{}", failures.join("\n"));
}

#[test]
fn v4_grammar_depth_right_associativity_changes_ast_grouping() {
    let mut core = find_template("core").unwrap().unwrap();
    let source = "print(10 - 3 - 2)\n";
    let left = parse_program(&core, source);
    assert!(left.ok);
    core.grammar.associativity = syntaxia_ir::Associativity::Right;
    let right = parse_program(&core, source);
    assert!(right.ok);
    let left_json = serde_json::to_string(&left.program).unwrap();
    let right_json = serde_json::to_string(&right.program).unwrap();
    assert_ne!(left_json, right_json);
    assert!(left_json.contains("\"left\":{\"kind\":\"binary\""));
    assert!(right_json.contains("\"right\":{\"kind\":\"binary\""));
}

fn sample(language: &LanguageDefinition, source: &str) -> ParseResult {
    let result = parse_program(language, source);
    assert!(
        result.ok,
        "expected valid program, got {:?}",
        result.diagnostics
    );
    result
}

#[test]
fn precedence_matches_standard_math_and_logic() {
    let language = find_template("core").unwrap().unwrap();
    let result = sample(&language, "let x = 1 + 2 * 3\n");
    let Statement::Let { value, .. } = &result.program.statements[0] else {
        panic!("expected let");
    };
    match value {
        Expr::Binary { op, right, .. } => {
            assert_eq!(op, "+");
            assert!(matches!(
                right.as_ref(),
                Expr::Binary { op: inner, .. } if inner == "*"
            ));
        }
        other => panic!("unexpected expr: {other:?}"),
    }

    let result = sample(&language, "let flag = true or false and false\n");
    let Statement::Let { value, .. } = &result.program.statements[0] else {
        panic!("expected let");
    };
    match value {
        Expr::Binary { op, right, .. } => {
            assert_eq!(op, "or");
            assert!(matches!(
                right.as_ref(),
                Expr::Binary { op: inner, .. } if inner == "and"
            ));
        }
        other => panic!("unexpected expr: {other:?}"),
    }

    let result = sample(&language, "let y = -2 + 3\n");
    let Statement::Let { value, .. } = &result.program.statements[0] else {
        panic!("expected let");
    };
    assert!(matches!(value, Expr::Binary { op, .. } if op == "+"));
}

#[test]
fn parses_functions_loops_lists_maps_and_else_if() {
    let pixel = find_template("pixel").unwrap().unwrap();
    let result = sample(
        &pixel,
        "def add(a, b) {\n  give a + b\n}\nlet xs = [1, 2, 3]\nlet m = { name: \"Pixel\" }\n",
    );
    assert_eq!(result.statement_kinds(), vec!["function", "let", "let"]);
    let Statement::Function { params, body, .. } = &result.program.statements[0] else {
        panic!("expected function");
    };
    assert_eq!(params, &vec!["a".to_string(), "b".to_string()]);
    assert_eq!(body.len(), 1);

    let salam = find_template("salam").unwrap().unwrap();
    let result = sample(
        &salam,
        "اگر درست\n  چاپ(\"a\")\nوگرنه اگر نادرست\n  چاپ(\"b\")\n",
    );
    let Statement::If { else_branch, .. } = &result.program.statements[0] else {
        panic!("expected if");
    };
    assert!(matches!(else_branch.first(), Some(Statement::If { .. })));
}

#[test]
fn persian_identifiers_numbers_and_strings_work() {
    let salam = find_template("salam").unwrap().unwrap();
    let result = sample(
        &salam,
        "بگذار پیام_۲ = \"سلام 🎉\"\nبگذار عدد = ۱۲.۵\nچاپ(پیام_۲)\n",
    );
    let Statement::Let { name, value, .. } = &result.program.statements[1] else {
        panic!("expected let");
    };
    assert_eq!(name, "عدد");
    assert!(matches!(value, Expr::Number { value } if (*value - 12.5).abs() < 1e-9));
    let Statement::Let { name, value, .. } = &result.program.statements[0] else {
        panic!("expected let");
    };
    assert_eq!(name, "پیام_۲");
    assert!(matches!(value, Expr::String { value } if value == "سلام 🎉"));
}

#[test]
fn grammar_generation_uses_ir_keywords_and_style() {
    let salam = find_template("salam").unwrap().unwrap();
    let grammar = generate_grammar(&salam);
    assert!(grammar.contains("\"بگذار\""));
    assert!(grammar.contains("NEWLINE INDENT"));
    assert!(grammar.contains("Salam"));
    assert!(grammar.contains("functions"));

    let pixel = find_template("pixel").unwrap().unwrap();
    let pixel_grammar = generate_grammar(&pixel);
    assert!(pixel_grammar.contains("\"def\""));
    assert!(pixel_grammar.contains("\"give\""));
    assert!(pixel_grammar.contains("\"{\" { statement } \"}\""));
    assert!(pixel_grammar.contains("arithmetic"));
}

#[test]
fn parse_result_serializes_to_stable_camel_case_shape() {
    let salam = find_template("salam").unwrap().unwrap();
    let result = sample(&salam, "بگذار پیام = \"سلام\"\nچاپ(پیام)\n");
    let json = serde_json::to_string(&result).unwrap();
    assert!(json.contains("\"ok\":true"));
    assert!(json.contains("\"kind\":\"let\""));
    assert!(json.contains("\"kind\":\"print\""));
    assert!(json.contains("\"kind\":\"identifier\""));
    let roundtrip: ParseResult = serde_json::from_str(&json).unwrap();
    assert_eq!(roundtrip, result);
}

#[test]
fn deep_nesting_reports_diagnostic_without_overflowing() {
    let salam = find_template("salam").unwrap().unwrap();
    let deep_parens = format!("چاپ({}1{})\n", "(".repeat(2000), ")".repeat(2000));
    let result = parse_program(&salam, &deep_parens);
    assert!(!result.ok);
    assert!(result.diagnostics.iter().any(|item| item.code == "E5013"));

    let core = find_template("core").unwrap().unwrap();
    let deep_blocks = format!(
        "{}print(1)\n{}",
        "if true {\n".repeat(500),
        "}\n".repeat(500)
    );
    let result = parse_program(&core, &deep_blocks);
    assert!(!result.ok);
    assert!(result.diagnostics.iter().any(|item| item.code == "E5013"));
    assert!(result.diagnostics.len() <= 100);
}

#[test]
fn stage65_persian_keyword_zwnj_variants_normalise_without_mangling_identifiers() {
    let mut language = find_template("salam").unwrap().unwrap();
    language.keywords.get_mut("print").unwrap().fa = "چاپ‌کن".to_string();
    for source in ["چاپ‌کن(\"سلام\")\n", "چاپ‌كن(\"سلام\")\n"] {
        let result = parse_program(&language, source);
        assert!(
            result.ok,
            "expected ok for {source:?}: {:?}",
            result.diagnostics
        );
        assert_eq!(result.program.statements.len(), 1);
    }
    let variable = parse_program(&language, "بگذار می‌خواهم = 1\nچاپ‌کن(می‌خواهم)\n");
    assert!(
        variable.ok,
        "identifiers with ZWNJ stay identifiers: {:?}",
        variable.diagnostics
    );
    assert_eq!(variable.program.statements.len(), 2);
}
