use std::collections::BTreeMap;
use std::fs;
use std::path::PathBuf;
use std::process::Command;

use syntaxia_ir::templates::find_template;
use syntaxia_ir::LanguageDefinition;
use syntaxia_vscode::{build_vsix, export_extension, generate_extension, slug_for, ExtensionFile};
use tempfile::TempDir;

fn template(id: &str) -> LanguageDefinition {
    find_template(id).unwrap().unwrap()
}

fn collect_expected_files(
    dir: &std::path::Path,
    base: &std::path::Path,
    out: &mut BTreeMap<String, String>,
) {
    for entry in fs::read_dir(dir).unwrap() {
        let path = entry.unwrap().path();
        if path.is_dir() {
            collect_expected_files(&path, base, out);
        } else {
            let rel = path
                .strip_prefix(base)
                .unwrap()
                .to_string_lossy()
                .replace('\\', "/");
            out.insert(
                rel,
                fs::read_to_string(&path).unwrap().replace("\r\n", "\n"),
            );
        }
    }
}

/// Minimal reader for the stored (method 0) ZIP entries we emit.
fn read_stored_zip(data: &[u8]) -> BTreeMap<String, Vec<u8>> {
    let mut out = BTreeMap::new();
    let mut pos = 0usize;
    while pos + 30 <= data.len() && data[pos..pos + 4] == [0x50, 0x4b, 0x03, 0x04] {
        let method = u16::from_le_bytes([data[pos + 8], data[pos + 9]]);
        assert_eq!(method, 0, "VSIX entries must be stored uncompressed");
        let compressed = u32::from_le_bytes([
            data[pos + 18],
            data[pos + 19],
            data[pos + 20],
            data[pos + 21],
        ]) as usize;
        let uncompressed = u32::from_le_bytes([
            data[pos + 22],
            data[pos + 23],
            data[pos + 24],
            data[pos + 25],
        ]) as usize;
        assert_eq!(compressed, uncompressed);
        let name_len = u16::from_le_bytes([data[pos + 26], data[pos + 27]]) as usize;
        let extra_len = u16::from_le_bytes([data[pos + 28], data[pos + 29]]) as usize;
        let name = String::from_utf8(data[pos + 30..pos + 30 + name_len].to_vec()).unwrap();
        let start = pos + 30 + name_len + extra_len;
        let bytes = data[start..start + compressed].to_vec();
        out.insert(name, bytes);
        pos = start + compressed;
    }
    out
}

#[test]
fn generated_files_are_valid_and_match_golden_example() {
    let language = template("salam");
    let files = generate_extension(&language);
    let map: BTreeMap<String, String> = files
        .iter()
        .map(|file| (file.path.clone(), file.content.clone()))
        .collect();

    let package: serde_json::Value =
        serde_json::from_str(map.get("package.json").unwrap()).expect("package.json");
    assert_eq!(package["publisher"], "syntaxia-studio");
    assert_eq!(package["contributes"]["languages"][0]["id"], "salam");
    assert_eq!(package["engines"]["vscode"], "^1.85.0");
    assert_eq!(
        package["contributes"]["grammars"][0]["path"],
        "./syntaxes/salam.tmLanguage.json"
    );
    assert_eq!(
        package["contributes"]["snippets"][0]["path"],
        "./snippets/salam.json"
    );

    let config: serde_json::Value =
        serde_json::from_str(map.get("language-configuration.json").unwrap()).expect("config");
    assert_eq!(config["comments"]["lineComment"], "//");
    assert!(config["brackets"].as_array().unwrap().len() >= 3);

    let grammar: serde_json::Value =
        serde_json::from_str(map.get("syntaxes/salam.tmLanguage.json").unwrap()).expect("grammar");
    assert_eq!(grammar["scopeName"], "source.salam");
    let serialized = serde_json::to_string(&grammar).unwrap();
    assert!(
        serialized.contains("چاپ"),
        "Persian keyword should be highlighted"
    );
    assert!(serialized.contains("comment.line"));

    let snippets: serde_json::Value =
        serde_json::from_str(map.get("snippets/salam.json").unwrap()).expect("snippets");
    assert!(snippets.get("Print value").is_some(), "print snippet");
    assert!(snippets["Print value"]["prefix"]
        .as_str()
        .unwrap()
        .contains("چاپ"));

    assert!(map["extension.js"].contains("registerDebugHook"));
    assert!(map["extension.js"].contains("registerDocumentFormattingEditProvider"));
    assert!(map["extension.js"].contains("registerCommand"));

    // Golden example folder under examples/vscode/salam.
    let manifest_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let golden_dir = manifest_dir.join("../../examples/vscode/salam");
    if golden_dir.exists() {
        let mut golden = BTreeMap::new();
        collect_expected_files(&golden_dir, &golden_dir, &mut golden);
        assert_eq!(
            golden, map,
            "regenerate examples/vscode/salam after generator changes"
        );
    }

    // Generated JS must parse cleanly in Node.
    let dir = TempDir::new().unwrap();
    let js_path = dir.path().join("extension.js");
    fs::write(&js_path, map.get("extension.js").unwrap()).unwrap();
    let check = Command::new("node")
        .arg("--check")
        .arg(&js_path)
        .output()
        .expect("node --check");
    assert!(
        check.status.success(),
        "extension.js syntax error: {}",
        String::from_utf8_lossy(&check.stderr)
    );
}

#[test]
fn extension_host_diagnostics_and_formatter_logic_run_in_node() {
    let language = template("pixel");
    let files = generate_extension(&language);
    let js = files
        .iter()
        .find(|file| file.path == "extension.js")
        .unwrap()
        .content
        .clone();
    let dir = TempDir::new().unwrap();
    fs::create_dir_all(dir.path().join("node_modules/vscode")).unwrap();
    fs::write(
        dir.path().join("node_modules/vscode/index.js"),
        r#"
class Range { constructor(...args) { this.args = args; } }
class Diagnostic { constructor(range, message, severity) { this.range = range; this.message = message; this.severity = severity; } }
module.exports = { Range, Diagnostic, DiagnosticSeverity: { Error: 0 } };
"#,
    )
    .unwrap();
    fs::write(dir.path().join("extension.js"), js).unwrap();
    let script = r#"
const ext = require('./extension.js');
const vscode = require('./node_modules/vscode/index.js');
const bad = { getText: () => 'let x = "oops\n' };
const good = { getText: () => 'let x = 1\nprint(x)\n' };
const badDiags = ext.collectDiagnostics(bad);
const goodDiags = ext.collectDiagnostics(good);
console.log(JSON.stringify({
  hasHook: typeof ext.registerDebugHook === 'function',
  hasActivate: typeof ext.activate === 'function',
  badCount: badDiags.length,
  badMessage: badDiags[0] && badDiags[0].message,
  goodCount: goodDiags.length,
  rangeUsesVscode: badDiags[0] instanceof vscode.Diagnostic,
}));
"#;
    let output = Command::new("node")
        .arg("-e")
        .arg(script)
        .current_dir(dir.path())
        .output()
        .expect("run node extension harness");
    assert!(
        output.status.success(),
        "node harness failed: {}",
        String::from_utf8_lossy(&output.stderr)
    );
    let value: serde_json::Value = serde_json::from_slice(&output.stdout).expect("harness json");
    assert_eq!(value["hasHook"], true);
    assert_eq!(value["hasActivate"], true);
    assert_eq!(value["badCount"], 1);
    assert_eq!(value["goodCount"], 0);
    assert_eq!(value["rangeUsesVscode"], true);
    assert!(value["badMessage"]
        .as_str()
        .unwrap()
        .contains("double quote"));
}

#[test]
fn vsix_is_a_deterministic_zip_with_manifest_and_all_files() {
    let language = template("salam");
    let first = build_vsix(&language);
    let second = build_vsix(&language);
    assert_eq!(first, second, "VSIX must be deterministic");
    assert_eq!(&first[..4], b"PK\x03\x04");
    assert_eq!(&first[first.len() - 22..first.len() - 18], b"PK\x05\x06");

    let entries = read_stored_zip(&first);
    assert!(entries.contains_key("[Content_Types].xml"));
    assert!(entries.contains_key("extension.vsixmanifest"));
    let manifest = String::from_utf8(entries["extension.vsixmanifest"].clone()).unwrap();
    assert!(manifest.contains("Publisher=\"syntaxia-studio\""));
    assert!(manifest.contains("Id=\"salam-language\""));
    assert!(manifest.contains("extension/package.json"));
    for file in generate_extension(&language) {
        let key = format!("extension/{}", file.path);
        let bytes = entries.get(&key).unwrap_or_else(|| panic!("missing {key}"));
        assert_eq!(String::from_utf8_lossy(bytes), file.content, "{key}");
    }
}

#[test]
fn export_writes_folder_and_vsix_and_refuses_invalid_languages() {
    let dir = TempDir::new().unwrap();
    let language = template("salam");
    let result = export_extension(&language, dir.path());
    assert!(result.ok);
    assert!(result.vsix_bytes > 1000);
    let folder = PathBuf::from(result.folder_path.expect("folder"));
    let vsix = PathBuf::from(result.vsix_path.expect("vsix"));
    assert!(folder.join("package.json").exists());
    assert!(folder.join("syntaxes/salam.tmLanguage.json").exists());
    assert!(vsix.exists());
    assert_eq!(
        fs::metadata(&vsix).unwrap().len() as usize,
        result.vsix_bytes
    );
    assert_eq!(result.files.len(), 9);

    let mut invalid = template("salam");
    invalid.keywords.get_mut("if").unwrap().en = "let".to_string();
    let rejected = export_extension(&invalid, &dir.path().join("bad"));
    assert!(!rejected.ok);
    assert!(!rejected.diagnostics.is_empty());
    assert!(rejected.vsix_path.is_none());
    assert!(rejected.diagnostics[0].message.fa.len() > 3);

    let mut weird = template("salam");
    weird.id = "My Cool_Lang!".to_string();
    assert_eq!(slug_for(&weird), "my-cool-lang");
}

#[test]
fn generated_package_and_extension_include_persian_metadata_for_persian_language() {
    let language = template("salam");
    let files = generate_extension(&language);
    let readme = files
        .iter()
        .find(|file| file.path == "README.md")
        .unwrap()
        .content
        .clone();
    assert!(readme.contains("Salam"));
    assert!(readme.contains("آموزشی"));
    assert!(readme.contains("vsix"));
}

#[test]
fn generation_never_panics_for_any_template() {
    for template in syntaxia_ir::templates::all_templates().unwrap() {
        let files: Vec<ExtensionFile> = generate_extension(&template);
        assert!(files.len() >= 8);
        for file in files {
            assert!(!file.path.is_empty());
            assert!(!file.content.contains("\r\n"));
        }
        let vsix = build_vsix(&template);
        assert!(vsix.len() > 500);
    }
}
