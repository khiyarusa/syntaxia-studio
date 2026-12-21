use std::collections::BTreeMap;
use std::fs;
use std::path::PathBuf;

use serde::Deserialize;
use syntaxia_interpreter::{run_program, RunOptions};
use syntaxia_ir::templates::find_template;
use syntaxia_packages::{
    builtin_registry, combined_example_source, resolve_install, resolve_uninstall, scan_package,
    LockEntry, PackageActionResult, PackageManifest,
};

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct PackageCase {
    name: String,
    catalog: String,
    #[serde(default)]
    installed: Vec<String>,
    action: String,
    package_id: String,
    #[serde(default)]
    allow_sensitive: bool,
    expected_ok: bool,
    expected_added: Vec<String>,
    expected_installed: Vec<String>,
    expected_codes: Vec<String>,
}

fn load_cases() -> Vec<PackageCase> {
    let manifest_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let raw = fs::read_to_string(manifest_dir.join("../../examples/fixtures/package-cases.json"))
        .expect("read package fixtures");
    serde_json::from_str(&raw).expect("valid package fixture json")
}

fn edge_registry() -> Vec<PackageManifest> {
    let manifest_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let raw =
        fs::read_to_string(manifest_dir.join("../../examples/fixtures/package-edge-registry.json"))
            .expect("read edge registry");
    serde_json::from_str(&raw).expect("valid edge registry")
}

fn parse_installed(items: &[String]) -> Vec<LockEntry> {
    items
        .iter()
        .map(|label| {
            let (id, version) = label.split_once('@').expect("id@version");
            LockEntry {
                id: id.to_string(),
                version: version.to_string(),
            }
        })
        .collect()
}

fn labels(entries: &[LockEntry]) -> Vec<String> {
    entries.iter().map(LockEntry::label).collect()
}

fn run_case(case: &PackageCase, catalog: &[PackageManifest]) -> PackageActionResult {
    let installed = parse_installed(&case.installed);
    if case.action == "uninstall" {
        resolve_uninstall(catalog, &installed, &case.package_id)
    } else {
        resolve_install(
            catalog,
            &installed,
            &case.package_id,
            None,
            case.allow_sensitive,
        )
    }
}

#[test]
fn shared_package_fixtures_match_rust_resolver() {
    let cases = load_cases();
    assert!(cases.len() >= 12);
    let main = builtin_registry();
    let edge = edge_registry();
    for case in &cases {
        let catalog = if case.catalog == "edge" { &edge } else { &main };
        let result = run_case(case, catalog);
        assert_eq!(result.ok, case.expected_ok, "{}", case.name);
        assert_eq!(
            labels(&result.added),
            case.expected_added,
            "{} added",
            case.name
        );
        assert_eq!(
            labels(&result.installed),
            case.expected_installed,
            "{} installed",
            case.name
        );
        let codes: Vec<String> = result.diagnostics.iter().map(|d| d.code.clone()).collect();
        assert_eq!(codes, case.expected_codes, "{} codes", case.name);
        for diagnostic in &result.diagnostics {
            assert!(!diagnostic.message.en.is_empty());
            assert!(!diagnostic.message.fa.is_empty());
        }
    }
}

#[test]
fn catalog_examples_run_with_installed_package_sources() {
    let catalog = builtin_registry();
    let expected_outputs: BTreeMap<&str, Vec<&str>> = BTreeMap::from([
        ("salam-greetings", vec!["سلام دنیا"]),
        ("salam-polish", vec!["سلام دنیا!"]),
        ("pixel-math", vec!["39"]),
        ("core-utils", vec!["42"]),
    ]);
    for (id, expected) in expected_outputs {
        let install = resolve_install(&catalog, &[], id, None, false);
        assert!(install.ok, "{id}: {:?}", install.diagnostics);
        let source =
            combined_example_source(&catalog, &install.installed, id).expect("combined source");
        let manifest = catalog.iter().find(|p| p.id == id).unwrap();
        let language = find_template(&manifest.language_id).unwrap().unwrap();
        let result = run_program(&language, &source, RunOptions::default());
        assert!(result.ok, "{id} failed: {:?}", result.diagnostics);
        assert_eq!(result.output, expected, "{id}");
    }
}

#[test]
fn sensitive_packages_are_flagged_and_opt_in_is_required() {
    let catalog = builtin_registry();
    let sensitive = catalog.iter().find(|p| p.id == "pixel-net").unwrap();
    let findings = scan_package(sensitive);
    assert!(findings.iter().any(|d| d.code == "W1101"));
    assert!(findings[0].message.en.contains("fetch("));
    let blocked = resolve_install(&catalog, &[], "pixel-net", None, false);
    assert!(!blocked.ok);
    assert!(blocked.installed.is_empty());
    let allowed = resolve_install(&catalog, &[], "pixel-net", None, true);
    assert!(allowed.ok);
    assert_eq!(labels(&allowed.added), vec!["pixel-net@0.1.0"]);
    assert!(allowed.diagnostics.iter().any(|d| d.code == "W1101"));
}

#[test]
fn lockfile_persistence_roundtrips_in_a_folder() {
    let dir = tempfile::TempDir::new().unwrap();
    let path = dir.path().join("packages/lock.json");
    let installed = vec![LockEntry {
        id: "pixel-math".to_string(),
        version: "1.2.0".to_string(),
    }];
    syntaxia_packages::save_lock(&path, &installed).expect("save lock");
    assert!(path.exists());
    assert_eq!(syntaxia_packages::load_lock(&path), installed);
    assert!(syntaxia_packages::load_lock(&dir.path().join("missing.json")).is_empty());
}
