use std::collections::BTreeMap;
use std::fs;
use std::path::PathBuf;

use serde::Deserialize;
use syntaxia_interpreter::{
    run_program, run_program_with_host, DefaultHost, Host, HostError, Permissions, RunOptions,
    SandboxHost,
};
use syntaxia_ir::templates::find_template;
use syntaxia_ir::LanguageDefinition;
use tempfile::TempDir;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct InterpreterCase {
    name: String,
    template: String,
    #[serde(default)]
    patches: Vec<Patch>,
    #[serde(default)]
    permissions: Option<Permissions>,
    #[serde(default)]
    max_steps: Option<usize>,
    source: String,
    expected_ok: bool,
    expected_output: Vec<String>,
    expected_variables: BTreeMap<String, String>,
    expected_diagnostics: Vec<ExpectedDiagnostic>,
}

#[derive(Debug, Deserialize)]
#[serde(tag = "op", rename_all = "camelCase")]
#[allow(clippy::enum_variant_names)]
enum Patch {
    SetFeature { feature: String, value: bool },
    SetOperator { operator: String, value: bool },
    SetPack { pack: String, value: bool },
}

#[derive(Debug, Deserialize, PartialEq, Eq)]
struct ExpectedDiagnostic {
    code: String,
    line: usize,
    column: usize,
    #[serde(default)]
    permission: Option<String>,
}

fn load_cases() -> Vec<InterpreterCase> {
    let manifest_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let raw =
        fs::read_to_string(manifest_dir.join("../../examples/fixtures/interpreter-cases.json"))
            .expect("read interpreter fixtures");
    serde_json::from_str(&raw).expect("valid interpreter fixture json")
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
            Patch::SetPack { pack, value } => match pack.as_str() {
                "core" => language.packs.core = *value,
                "math" => language.packs.math = *value,
                "strings" => language.packs.strings = *value,
                "lists" => language.packs.lists = *value,
                "json" => language.packs.json = *value,
                "dates" => language.packs.dates = *value,
                "files" => language.packs.files = *value,
                "http" => language.packs.http = *value,
                "games" => language.packs.games = *value,
                "ui" => language.packs.ui = *value,
                "automation" => language.packs.automation = *value,
                "sqlite" => language.packs.sqlite = *value,
                "crypto" => language.packs.crypto = *value,
                other => panic!("unknown pack {other}"),
            },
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
fn shared_interpreter_fixtures_match_rust_runtime() {
    let cases = load_cases();
    assert!(cases.len() >= 15);
    let mut failures = Vec::new();
    for case in &cases {
        let mut language = find_template(&case.template).unwrap().unwrap();
        apply_patches(&mut language, &case.patches);
        let options = RunOptions {
            permissions: case.permissions.unwrap_or_default(),
            max_steps: case
                .max_steps
                .unwrap_or(syntaxia_interpreter::DEFAULT_MAX_STEPS),
        };
        let result = run_program(&language, &case.source, options);
        let diagnostics: Vec<ExpectedDiagnostic> = result
            .diagnostics
            .iter()
            .map(|diagnostic| ExpectedDiagnostic {
                code: diagnostic.code.clone(),
                line: diagnostic.line,
                column: diagnostic.column,
                permission: diagnostic.permission.clone(),
            })
            .collect();
        let mut problems = Vec::new();
        if result.ok != case.expected_ok {
            problems.push(format!(
                "ok expected {} got {}",
                case.expected_ok, result.ok
            ));
        }
        if result.output != case.expected_output {
            problems.push(format!(
                "output expected {:?} got {:?}",
                case.expected_output, result.output
            ));
        }
        if result.variables != case.expected_variables {
            problems.push(format!(
                "variables expected {:?} got {:?}",
                case.expected_variables, result.variables
            ));
        }
        if diagnostics != case.expected_diagnostics {
            problems.push(format!(
                "diagnostics expected {:?} got {:?}",
                case.expected_diagnostics, diagnostics
            ));
        }
        for diagnostic in &result.diagnostics {
            if diagnostic.message.en.trim().is_empty() || diagnostic.message.fa.trim().is_empty() {
                problems.push("diagnostic message must be bilingual".to_string());
            }
        }
        if !problems.is_empty() {
            failures.push(format!("{}: {}", case.name, problems.join("; ")));
        }
    }
    assert!(failures.is_empty(), "{}", failures.join("\n"));
}

fn salam() -> LanguageDefinition {
    find_template("salam").unwrap().unwrap()
}

#[test]
fn trace_records_steps_for_time_travel() {
    let result = run_program(
        &salam(),
        "بگذار x = 1\nتا x < 3\n  چاپ(x)\n  x = x + 1\n",
        RunOptions::default(),
    );
    assert!(result.ok, "{:?}", result.diagnostics);
    assert_eq!(result.output, vec!["1", "2"]);
    let kinds: Vec<&str> = result.steps.iter().map(|step| step.kind.as_str()).collect();
    assert_eq!(
        kinds,
        vec!["let", "while", "print", "assign", "while", "print", "assign", "while"]
    );
    let print_without_second = result
        .steps
        .iter()
        .find(|step| step.kind == "print" && step.output_count == 1)
        .unwrap();
    assert_eq!(
        print_without_second.variables.get("x").map(String::as_str),
        Some("1")
    );
    let last = result.steps.last().unwrap();
    assert_eq!(last.variables.get("x").map(String::as_str), Some("3"));
    assert_eq!(last.output_count, 2);
    assert_eq!(last.step, result.steps.len());
}

#[test]
fn sandbox_host_reads_and_writes_granted_files_in_playground() {
    let dir = TempDir::new().unwrap();
    let sandbox_root = dir.path().join("sandbox");
    let language = {
        let mut lang = salam();
        lang.features.files = true;
        lang
    };
    let options = RunOptions {
        permissions: Permissions {
            file_read: true,
            file_write: true,
            network: false,
        },
        max_steps: 200,
    };
    {
        let mut host = SandboxHost::new(sandbox_root.clone(), options.permissions);
        let result = run_program_with_host(
            &language,
            "چاپ(writeFile(\"notes/hello.txt\", \"سلام\"))\nچاپ(readFile(\"notes/hello.txt\"))\n",
            options.clone(),
            &mut host,
        );
        assert!(
            result.ok,
            "unexpected diagnostics: {:?}",
            result.diagnostics
        );
        assert_eq!(result.output, vec!["true", "سلام"]);
        assert_eq!(
            std::fs::read_to_string(sandbox_root.join("notes/hello.txt")).unwrap(),
            "سلام"
        );
    }
    // A new run without permission asks again.
    let denied = run_program(
        &language,
        "چاپ(readFile(\"notes/hello.txt\"))",
        RunOptions::default(),
    );
    assert_eq!(denied.diagnostics[0].code, "E6010");
}

struct RecordingHost {
    permissions: Permissions,
    calls: Vec<String>,
}

impl Host for RecordingHost {
    fn read_file(&mut self, path: &str) -> Result<String, HostError> {
        self.calls.push(format!("read:{path}"));
        if !self
            .permissions
            .allows(syntaxia_interpreter::Permission::FileRead)
        {
            return Err(HostError::PermissionDenied(
                syntaxia_interpreter::Permission::FileRead,
            ));
        }
        Ok(format!("contents of {path}"))
    }
    fn write_file(&mut self, path: &str, content: &str) -> Result<(), HostError> {
        self.calls.push(format!("write:{path}:{content}"));
        if !self
            .permissions
            .allows(syntaxia_interpreter::Permission::FileWrite)
        {
            return Err(HostError::PermissionDenied(
                syntaxia_interpreter::Permission::FileWrite,
            ));
        }
        Ok(())
    }
    fn fetch(&mut self, url: &str) -> Result<String, HostError> {
        self.calls.push(format!("fetch:{url}"));
        if !self
            .permissions
            .allows(syntaxia_interpreter::Permission::Network)
        {
            return Err(HostError::PermissionDenied(
                syntaxia_interpreter::Permission::Network,
            ));
        }
        Ok("ok".to_string())
    }
}

#[test]
fn host_boundary_is_the_only_way_builtins_reach_outside() {
    let mut language = salam();
    language.features.files = true;
    language.features.network = true;
    let mut host = RecordingHost {
        permissions: Permissions {
            file_read: true,
            file_write: true,
            network: false,
        },
        calls: Vec::new(),
    };
    let result = run_program_with_host(
        &language,
        "چاپ(readFile(\"a.txt\"))\nچاپ(writeFile(\"b.txt\", \"hi\"))\nچاپ(fetch(\"https://x\"))\n",
        RunOptions::default(),
        &mut host,
    );
    assert!(!result.ok);
    assert_eq!(result.diagnostics[0].code, "E6010");
    assert_eq!(result.diagnostics[0].permission.as_deref(), Some("network"));
    assert_eq!(
        host.calls,
        vec!["read:a.txt", "write:b.txt:hi", "fetch:https://x"]
    );
    assert_eq!(result.output, vec!["contents of a.txt", "true"]);
}

#[test]
fn default_host_never_touches_real_resources() {
    let mut language = salam();
    language.features.files = true;
    let options = RunOptions {
        permissions: Permissions {
            file_read: true,
            ..Permissions::default()
        },
        max_steps: 100,
    };
    let mut host = DefaultHost::new(options.permissions);
    let result = run_program_with_host(&language, "چاپ(readFile(\"a.txt\"))", options, &mut host);
    assert_eq!(result.diagnostics[0].code, "E6011");
}

#[test]
fn parse_errors_are_returned_as_run_diagnostics_without_panicking() {
    let result = run_program(&salam(), "چاپ(", RunOptions::default());
    assert!(!result.ok);
    assert!(result.output.is_empty());
    assert!(result.steps.is_empty());
    assert!(!result.diagnostics.is_empty());
    assert!(result.diagnostics.iter().all(|d| d.code.starts_with("E5")));
}
