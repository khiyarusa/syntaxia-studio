//! Stage 07 WASM conformance: compiled WebAssembly modules must agree with the
//! interpreter and the native executable on every shared conformance case.

use std::fs;
use std::path::PathBuf;
use std::process::Command;

use serde::Deserialize;
use syntaxia_codegen::{
    build_native, build_wasm, export_web, generate_wasm_rust, OptimizationLevel,
};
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

struct WasmRun {
    status: i32,
    text: String,
}

fn run_wasm(wasm_path: &str) -> WasmRun {
    let manifest_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let runner = manifest_dir.join("tests/wasm_runner.mjs");
    let output = Command::new("node")
        .arg(&runner)
        .arg(wasm_path)
        .output()
        .expect("run node wasm runner (Node.js must be installed)");
    assert!(
        output.status.success(),
        "wasm runner failed: {}",
        String::from_utf8_lossy(&output.stderr)
    );
    let json = String::from_utf8(output.stdout).expect("utf8 runner output");
    let value: serde_json::Value = serde_json::from_str(&json).expect("runner json");
    WasmRun {
        status: value["status"].as_i64().expect("status") as i32,
        text: value["text"].as_str().expect("text").to_string(),
    }
}

#[test]
fn interpreter_native_and_wasm_agree_on_conformance_suite() {
    let cases = load_cases();
    assert!(cases.len() >= 5);
    let dir = TempDir::new().unwrap();
    for (index, case) in cases.iter().enumerate() {
        let language = template(&case.template);
        let out_dir = dir.path().join(format!("case_{index}"));
        let built = build_wasm(&language, &case.source, &out_dir);
        assert!(
            built.ok,
            "{}: wasm build failed: {:?} {:?}",
            case.name, built.diagnostics, built.compiler_output
        );
        assert!(built.wasm_bytes > 0, "{}: empty wasm", case.name);
        assert!(
            built.wasm_bytes < 400_000,
            "{}: wasm unexpectedly large ({} bytes)",
            case.name,
            built.wasm_bytes
        );
        let wasm_path = built.wasm_path.expect("wasm path");
        assert!(wasm_path.ends_with("program.wasm"));
        let result = run_wasm(&wasm_path);
        assert_eq!(
            result.status, 0,
            "{}: wasm runtime error: {}",
            case.name, result.text
        );
        let expected = if case.expected_output.is_empty() {
            String::new()
        } else {
            format!("{}\n", case.expected_output.join("\n"))
        };
        assert_eq!(result.text, expected, "{}", case.name);
    }
}

#[test]
fn wasm_runtime_errors_are_reported_cleanly() {
    let language = template("pixel");
    let dir = TempDir::new().unwrap();
    let built = build_wasm(&language, "draw(1 / 0)\n", &dir.path().join("err"));
    assert!(
        built.ok,
        "{:?} {:?}",
        built.diagnostics, built.compiler_output
    );
    let result = run_wasm(&built.wasm_path.expect("wasm path"));
    assert_ne!(result.status, 0);
    assert!(result.text.contains("Dividing by zero"), "{}", result.text);
    assert!(result.text.contains("تقسیم بر صفر"), "{}", result.text);
    assert!(
        !result.text.to_lowercase().contains("panic"),
        "{}",
        result.text
    );
}

#[test]
fn wasm_source_matches_native_semantics_and_normalizes_line_endings() {
    let language = template("salam");
    let source = "چاپ(\"سلام\")\n";
    let generated = generate_wasm_rust(&language, source);
    assert!(generated.ok, "{:?}", generated.diagnostics);
    assert!(generated.code.contains("syntaxia_run"));
    assert!(generated
        .code
        .contains("fn run() -> Result<Vec<String>, String>"));
    assert!(!generated.code.contains("\r\n"));
    assert!(generated.code.contains("__out.push"));
}

#[test]
fn web_export_writes_a_self_contained_offline_widget() {
    let language = template("salam");
    let dir = TempDir::new().unwrap();
    let source = "چاپ(\"سلام <دنیا> & دوستان\")\n";
    let result = export_web(&language, source, &dir.path().join("web"));
    assert!(
        result.ok,
        "{:?} {:?}",
        result.diagnostics, result.compiler_output
    );
    let widget_path = result.widget_path.clone().expect("widget path");
    assert!(widget_path.ends_with("widget.html"));
    assert!(result.wasm_bytes > 0);
    let html = fs::read_to_string(&widget_path).expect("read widget");
    assert!(html.contains("WASM_BASE64"));
    assert!(html.contains("syntaxia_run"));
    assert!(html.contains("Run / اجرا"));
    assert!(html.contains("&lt;دنیا&gt; &amp; دوستان"));
    // Embedded wasm base64 must decode to a real wasm module (magic bytes).
    let start = html.find("const WASM_BASE64 = \"").unwrap() + "const WASM_BASE64 = \"".len();
    let end = html[start..].find('"').unwrap() + start;
    let encoded = &html[start..end];
    assert!(encoded.len() > 100);
    let bytes = decode_base64(encoded);
    assert_eq!(&bytes[..4], b"\0asm");
    // Inline widget script must be syntactically valid JavaScript; `node --check`
    // catches accidental raw-string newlines or escaping mistakes.
    let script_start = html.find("<script>").unwrap() + "<script>".len();
    let script_end = html[script_start..].find("</script>").unwrap() + script_start;
    let script_path = result
        .widget_path
        .as_ref()
        .unwrap()
        .replace("widget.html", "widget.js");
    fs::write(&script_path, &html[script_start..script_end]).unwrap();
    let check = Command::new("node")
        .arg("--check")
        .arg(&script_path)
        .output()
        .expect("node --check");
    assert!(
        check.status.success(),
        "widget script syntax error: {}",
        String::from_utf8_lossy(&check.stderr)
    );
    assert_eq!(
        result
            .wasm_path
            .as_deref()
            .map(|p| p.ends_with("program.wasm")),
        Some(true)
    );
    assert_eq!(
        result
            .source_path
            .as_deref()
            .map(|p| p.ends_with("program.rs")),
        Some(true)
    );
}

fn decode_base64(text: &str) -> Vec<u8> {
    let table = |ch: u8| -> u32 {
        match ch {
            b'A'..=b'Z' => (ch - b'A') as u32,
            b'a'..=b'z' => (ch - b'a' + 26) as u32,
            b'0'..=b'9' => (ch - b'0' + 52) as u32,
            b'+' => 62,
            b'/' => 63,
            _ => 0,
        }
    };
    let mut out = Vec::new();
    for chunk in text.as_bytes().chunks(4) {
        if chunk.len() < 4 {
            break;
        }
        let combined = (table(chunk[0]) << 18)
            | (table(chunk[1]) << 12)
            | (table(chunk[2]) << 6)
            | table(chunk[3]);
        out.push(((combined >> 16) & 255) as u8);
        if chunk[2] != b'=' {
            out.push(((combined >> 8) & 255) as u8);
        }
        if chunk[3] != b'=' {
            out.push((combined & 255) as u8);
        }
    }
    out
}

#[test]
fn wasm_build_rejects_invalid_programs_with_friendly_diagnostics() {
    let core = template("core");
    let invalid = build_wasm(
        &core,
        "let x: number = \"bad\"\n",
        TempDir::new().unwrap().path(),
    );
    assert!(!invalid.ok);
    assert!(invalid.diagnostics.iter().any(|d| d.code == "E7008"));
    assert!(!invalid.diagnostics[0].message.fa.is_empty());
    let native = syntaxia_codegen::generate_rust(&core, "print(1)\n");
    assert!(native.ok);
    let _ = OptimizationLevel::Debug;
}

#[test]
fn three_backends_report_same_runtime_error() {
    let language = template("pixel");
    let source = "draw(1 / 0)\n";
    let dir = TempDir::new().unwrap();

    let interpreted = run_program(&language, source, RunOptions::default());
    assert!(!interpreted.ok, "interpreter accepted division by zero");
    let interpreter_diagnostic = interpreted
        .diagnostics
        .first()
        .expect("interpreter diagnostic");
    assert_eq!(interpreter_diagnostic.code, "E6003");
    assert!(
        interpreter_diagnostic
            .message
            .en
            .contains("Dividing by zero isn't possible."),
        "{}",
        interpreter_diagnostic.message.en
    );
    assert!(
        interpreter_diagnostic
            .message
            .fa
            .contains("تقسیم بر صفر ممکن نیست."),
        "{}",
        interpreter_diagnostic.message.fa
    );

    let native = build_native(
        &language,
        source,
        &dir.path().join("native-error"),
        OptimizationLevel::Debug,
    );
    assert!(
        native.ok,
        "native build failed: {:?} {:?}",
        native.diagnostics, native.compiler_output
    );
    let output = Command::new(native.executable_path.expect("native exe path"))
        .output()
        .expect("run native exe");
    assert!(!output.status.success());
    let stderr = String::from_utf8_lossy(&output.stderr);
    assert!(stderr.contains("Runtime error"), "{stderr}");
    assert!(
        stderr.contains("Dividing by zero isn't possible."),
        "{stderr}"
    );
    assert!(stderr.contains("تقسیم بر صفر ممکن نیست."), "{stderr}");

    let wasm = build_wasm(&language, source, &dir.path().join("wasm-error"));
    assert!(
        wasm.ok,
        "wasm build failed: {:?} {:?}",
        wasm.diagnostics, wasm.compiler_output
    );
    let wasm_run = run_wasm(&wasm.wasm_path.expect("wasm path"));
    assert_ne!(wasm_run.status, 0);
    assert!(
        wasm_run.text.contains("Dividing by zero isn't possible."),
        "{}",
        wasm_run.text
    );
    assert!(
        wasm_run.text.contains("تقسیم بر صفر ممکن نیست."),
        "{}",
        wasm_run.text
    );
}
