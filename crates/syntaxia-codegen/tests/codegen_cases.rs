use std::fs;
use std::path::PathBuf;
use std::process::Command;

use serde::Deserialize;
use syntaxia_codegen::{build_native, generate_rust, NativeBuildResult, OptimizationLevel};
use syntaxia_interpreter::{run_program, RunOptions};
use syntaxia_ir::templates::find_template;
use syntaxia_ir::LanguageDefinition;
use tempfile::TempDir;

#[derive(Debug, Deserialize)]
struct ConformanceCase {
    name: String,
    template: String,
    source: String,
    #[serde(rename = "expectedOutput")]
    expected_output: Vec<String>,
}

fn load_cases() -> Vec<ConformanceCase> {
    let manifest_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let raw = fs::read_to_string(manifest_dir.join("../../examples/conformance/cases.json"))
        .expect("read conformance cases");
    serde_json::from_str(&raw).expect("valid conformance json")
}

fn template(id: &str) -> LanguageDefinition {
    find_template(id).unwrap().unwrap()
}

fn run_native(result: &NativeBuildResult) -> (bool, String, String) {
    let path = result.executable_path.as_ref().expect("executable path");
    let output = Command::new(path)
        .output()
        .expect("run generated executable");
    (
        output.status.success(),
        String::from_utf8_lossy(&output.stdout).to_string(),
        String::from_utf8_lossy(&output.stderr).to_string(),
    )
}

#[test]
fn interpreter_and_native_agree_on_conformance_suite() {
    let cases = load_cases();
    assert!(cases.len() >= 5);
    let dir = TempDir::new().unwrap();
    for (index, case) in cases.iter().enumerate() {
        let language = template(&case.template);
        let interpreted = run_program(&language, &case.source, RunOptions::default());
        assert!(
            interpreted.ok,
            "{}: interpreter failed: {:?}",
            case.name, interpreted.diagnostics
        );
        assert_eq!(interpreted.output, case.expected_output, "{}", case.name);

        let generated = generate_rust(&language, &case.source);
        assert!(
            generated.ok,
            "{}: codegen failed: {:?}",
            case.name, generated.diagnostics
        );
        assert!(generated.code.contains("fn run()"));
        assert!(generated.code.contains("enum Value"));

        let out_dir = dir.path().join(format!("case_{index}"));
        let built = build_native(&language, &case.source, &out_dir, OptimizationLevel::Debug);
        assert!(
            built.ok,
            "{}: build failed: {:?} {:?}",
            case.name, built.diagnostics, built.compiler_output
        );
        let (success, stdout, stderr) = run_native(&built);
        assert!(success, "{}: exe failed: {stderr}", case.name);
        let expected_stdout = if case.expected_output.is_empty() {
            String::new()
        } else {
            format!("{}\n", case.expected_output.join("\n"))
        };
        assert_eq!(stdout, expected_stdout, "{}", case.name);
        assert!(stderr.is_empty(), "{}: stderr: {stderr}", case.name);
    }
}

#[test]
fn golden_generated_rust_source_is_stable() {
    let language = template("salam");
    let source = "چاپ(\"سلام\")\n";
    let generated = generate_rust(&language, source);
    assert!(generated.ok, "{:?}", generated.diagnostics);
    let manifest_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let golden = fs::read_to_string(manifest_dir.join("../../examples/golden/salam_hello.rs"))
        .expect("read golden Rust file");
    assert_eq!(generated.code, golden.replace("\r\n", "\n"));
}

#[test]
fn codegen_diagnostics_are_friendly_for_unsupported_and_invalid_programs() {
    let core = template("core");
    let nested = generate_rust(
        &core,
        "fn outer(): number {\n  fn inner(): number {\n    return 1\n  }\n  return inner()\n}\nprint(outer())\n",
    );
    assert!(!nested.ok);
    assert!(nested.diagnostics.iter().any(|item| item.code == "E8004"));

    let mut salam = template("salam");
    salam.features.files = true;
    let unsupported = generate_rust(&salam, "چاپ(readFile(\"note.txt\"))\n");
    assert!(!unsupported.ok);
    assert!(unsupported
        .diagnostics
        .iter()
        .any(|item| item.code == "E8001"));

    let unknown = generate_rust(&core, "print(unknown(1))\n");
    assert!(!unknown.ok);
    assert!(unknown
        .diagnostics
        .iter()
        .any(|item| item.code == "E7005" || item.code == "E8003"));

    let mut no_math = template("pixel");
    no_math.packs.math = false;
    let disabled_pack = generate_rust(&no_math, "draw(abs(-1))\n");
    assert!(!disabled_pack.ok);
    assert!(disabled_pack
        .diagnostics
        .iter()
        .any(|item| item.code == "E8015"));
    assert!(!disabled_pack.diagnostics[0].message.fa.is_empty());

    let type_error = generate_rust(&core, "let x: number = \"bad\"\n");
    assert!(!type_error.ok);
    assert!(type_error
        .diagnostics
        .iter()
        .any(|item| item.code == "E7008"));

    let parse_error = generate_rust(&core, "let x =");
    assert!(!parse_error.ok);
    assert!(parse_error.diagnostics[0].code.starts_with("E5"));
    assert!(!parse_error.diagnostics[0].message.fa.is_empty());
}

#[test]
fn dynamic_runtime_errors_exit_cleanly_without_panic() {
    let pixel = template("pixel");
    let dir = TempDir::new().unwrap();
    let source = "draw(1 / 0)\n";
    let built = build_native(
        &pixel,
        source,
        &dir.path().join("err"),
        OptimizationLevel::Debug,
    );
    assert!(
        built.ok,
        "{:?} {:?}",
        built.diagnostics, built.compiler_output
    );
    let (success, _stdout, stderr) = run_native(&built);
    assert!(!success);
    assert!(stderr.contains("Runtime error"), "{stderr}");
    assert!(!stderr.contains("panicked"), "{stderr}");
}

#[test]
fn size_optimization_builds_a_small_runnable_executable() {
    let pixel = template("pixel");
    let dir = TempDir::new().unwrap();
    let built = build_native(
        &pixel,
        "let items = [1, 2, 3]\ndraw(len(items))\n",
        &dir.path().join("size"),
        OptimizationLevel::Size,
    );
    assert!(
        built.ok,
        "{:?} {:?}",
        built.diagnostics, built.compiler_output
    );
    let (success, stdout, _stderr) = run_native(&built);
    assert!(success);
    assert_eq!(stdout, "3\n");
    let executable = built.executable_path.unwrap();
    let size = fs::metadata(executable).unwrap().len();
    assert!(
        size > 0 && size < 10_000_000,
        "unexpected binary size {size}"
    );
}

#[test]
fn numeric_fast_path_matches_interpreter_and_is_used_for_loops() {
    let pixel = template("pixel");
    let source = "let i = 0\nlet total = 0\nrepeat i < 2000 {\n  total = total + i\n  i = i + 1\n}\ndraw(total)\n";
    let generated = generate_rust(&pixel, source);
    assert!(generated.ok, "{:?}", generated.diagnostics);
    assert!(
        generated.code.contains("Fast numeric path"),
        "fast path should engage"
    );
    let interpreted = syntaxia_interpreter::run_program(
        &pixel,
        source,
        syntaxia_interpreter::RunOptions {
            max_steps: 100_000,
            ..Default::default()
        },
    );
    assert!(interpreted.ok);
    let dir = TempDir::new().unwrap();
    let built = build_native(&pixel, source, dir.path(), OptimizationLevel::Release);
    assert!(
        built.ok,
        "{:?} {:?}",
        built.diagnostics, built.compiler_output
    );
    let (success, stdout, stderr) = run_native(&built);
    assert!(success, "{stderr}");
    assert_eq!(stdout, format!("{}\n", interpreted.output.join("\n")));

    let fib = "def fib(n) {\n  if n < 2 {\n    give n\n  } else {\n    give fib(n - 1) + fib(n - 2)\n  }\n}\ndraw(fib(12))\n";
    let fib_generated = generate_rust(&pixel, fib);
    assert!(fib_generated.ok, "{:?}", fib_generated.diagnostics);
    assert!(fib_generated.code.contains("Fast numeric path"));
    let fib_built = build_native(
        &pixel,
        fib,
        &dir.path().join("fib"),
        OptimizationLevel::Release,
    );
    assert!(
        fib_built.ok,
        "{:?} {:?}",
        fib_built.diagnostics, fib_built.compiler_output
    );
    let (success, stdout, _stderr) = run_native(&fib_built);
    assert!(success);
    assert_eq!(stdout, "144\n");
}

#[test]
fn numeric_fast_path_falls_back_for_division_and_non_numeric_features() {
    let pixel = template("pixel");
    let division = generate_rust(&pixel, "draw(10 / 2)\n");
    assert!(division.ok, "{:?}", division.diagnostics);
    assert!(!division.code.contains("Fast numeric path"));
    let strings = generate_rust(&pixel, "draw(\"hello\")\n");
    assert!(strings.ok);
    assert!(!strings.code.contains("Fast numeric path"));
    let truthy_number = generate_rust(&pixel, "let x = 1\nif x {\n  draw(7)\n}\n");
    assert!(truthy_number.ok, "{:?}", truthy_number.diagnostics);
    assert!(!truthy_number.code.contains("Fast numeric path"));
    let unknown = generate_rust(&pixel, "draw(missing(1))\n");
    assert!(!unknown.ok);
    assert!(unknown.diagnostics.iter().any(|d| d.code == "E8003"));
}


/// Stage 75 contract: emitted Rust never contains stubs or panic macros.
#[test]
fn generated_rust_has_no_stub_or_panic_macros() {
    for (template_id, source) in [
        ("salam", "چاپ(\"سلام\")\n"),
        ("pixel", "let xs = [1, 2, 3]\ndraw(xs[1])\n"),
        ("core", "let p: Point = Point { x: 1, y: 2 }\nprint(p.x)\n"),
    ] {
        let language = template(template_id);
        let output = generate_rust(&language, source);
        assert!(output.ok, "{template_id}: {:?}", output.diagnostics);
        for banned in ["todo!(", "unimplemented!(", "panic!(", "dbg!("] {
            assert!(
                !output.code.contains(banned),
                "{template_id} emitted stub macro {banned}"
            );
        }
        assert!(output.code.contains("fn run()"));
    }
}
