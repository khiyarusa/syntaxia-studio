use std::collections::BTreeMap;
use std::fs;
use std::path::{Path, PathBuf};

use syntaxia_docs::{export_docs, generate_docs, generate_examples};
use syntaxia_interpreter::{run_program, RunOptions};
use syntaxia_ir::templates::{all_templates, find_template};
use syntaxia_ir::{LanguageDefinition, TypingMode};
use syntaxia_types::check_program;
use tempfile::TempDir;

fn template(id: &str) -> LanguageDefinition {
    find_template(id).unwrap().unwrap()
}

fn collect_files(dir: &Path, base: &Path, out: &mut BTreeMap<String, String>) {
    for entry in fs::read_dir(dir).unwrap() {
        let path = entry.unwrap().path();
        if path.is_dir() {
            collect_files(&path, base, out);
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

#[test]
fn generated_docs_match_golden_example_for_salam() {
    let language = template("salam");
    let generated = generate_docs(&language);
    let map: BTreeMap<String, String> = generated
        .files
        .iter()
        .map(|file| (file.path.clone(), file.content.clone()))
        .collect();
    let manifest_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let golden_dir = manifest_dir.join("../../examples/docs/salam");
    let mut golden = BTreeMap::new();
    collect_files(&golden_dir, &golden_dir, &mut golden);
    assert_eq!(
        golden, map,
        "regenerate examples/docs/salam after docs generator changes"
    );
    assert_eq!(generated.slug, "salam");
    assert!(generated.examples.len() >= 6);
}

#[test]
fn every_generated_example_runs_with_documented_output() {
    for language in all_templates().unwrap() {
        let examples = generate_examples(&language);
        assert!(
            examples.iter().any(|example| example.id == "hello"),
            "{} needs a hello example",
            language.id
        );
        if language.features.functions && language.operators.arithmetic {
            assert!(
                examples.iter().any(|example| example.id == "functions"),
                "{} should include a function example",
                language.id
            );
        }
        for example in &examples {
            if language.typing != TypingMode::Dynamic {
                let checked = check_program(&language, &example.source);
                assert!(
                    checked.ok,
                    "{} {} failed type checking: {:?}",
                    language.id, example.id, checked.diagnostics
                );
            }
            let result = run_program(&language, &example.source, RunOptions::default());
            assert!(
                result.ok,
                "{} {} failed: {:?}",
                language.id, example.id, result.diagnostics
            );
            assert_eq!(
                result.output, example.output,
                "{} {} output drifted",
                language.id, example.id
            );
            assert!(!example.output.is_empty());
            assert!(!example.title.en.is_empty() && !example.title.fa.is_empty());
        }
    }
}

#[test]
fn docs_include_english_and_persian_content_and_a_safe_offline_site() {
    let mut language = template("salam");
    language.name = "Salam <Script> & \"Co\"".to_string();
    let generated = generate_docs(&language);
    let map: BTreeMap<String, String> = generated
        .files
        .iter()
        .map(|file| (file.path.clone(), file.content.clone()))
        .collect();
    for expected in [
        "README.md",
        "getting-started.en.md",
        "getting-started.fa.md",
        "reference.en.md",
        "reference.fa.md",
        "cookbook.en.md",
        "cookbook.fa.md",
        "index.html",
    ] {
        assert!(map.contains_key(expected), "missing {expected}");
    }
    assert!(map["reference.fa.md"].contains("کلمات کلیدی"));
    assert!(map["reference.en.md"].contains("Keywords"));
    assert!(map["reference.en.md"].contains("چاپ"));
    assert!(map["cookbook.en.md"].contains("Output"));
    assert!(map["cookbook.fa.md"].contains("خروجی"));
    let html = &map["index.html"];
    assert!(html.contains("dir=\"rtl\""));
    assert!(html.contains("#fffdf7"));
    assert!(html.contains("prefers-reduced-motion"));
    assert!(html.contains("&lt;Script&gt; &amp; &quot;Co&quot;"));
    assert!(!html.contains("<Script>"));
    assert!(!html.contains("<script"));
    for example in &generated.examples {
        assert!(map.contains_key(&format!("examples/{}.syntaxia", example.id)));
        assert_eq!(
            map[&format!("examples/{}.output.txt", example.id)],
            format!("{}\n", example.output.join("\n"))
        );
    }
}

#[test]
fn export_writes_docs_folder_and_refuses_invalid_languages() {
    let dir = TempDir::new().unwrap();
    let language = template("pixel");
    let first = export_docs(&language, dir.path());
    assert!(first.ok, "{:?}", first.diagnostics);
    assert!(first.example_count >= 5);
    let folder = PathBuf::from(first.folder_path.expect("folder"));
    assert!(folder.join("index.html").exists());
    assert!(folder.join("examples/hello.syntaxia").exists());
    assert!(folder.join("cookbook.fa.md").exists());
    assert!(first.files.len() >= 12);

    // Export is deterministic when run again into the same folder.
    let before = fs::read_to_string(folder.join("reference.en.md")).unwrap();
    let second = export_docs(&language, dir.path());
    assert!(second.ok);
    assert_eq!(
        before,
        fs::read_to_string(folder.join("reference.en.md")).unwrap()
    );

    let mut invalid = template("salam");
    invalid.keywords.get_mut("if").unwrap().en = "let".to_string();
    let rejected = export_docs(&invalid, &dir.path().join("bad"));
    assert!(!rejected.ok);
    assert!(!rejected.diagnostics.is_empty());
    assert!(rejected.folder_path.is_none());
}

#[test]
fn braces_and_indentation_languages_both_get_valid_examples() {
    let salam = template("salam");
    let core = template("core");
    assert!(generate_examples(&salam)
        .iter()
        .any(|example| example.id == "functions" && !example.source.contains('{')));
    let core_functions = generate_examples(&core)
        .into_iter()
        .find(|example| example.id == "functions")
        .expect("core function example");
    assert!(core_functions.source.contains('{'));
    assert!(core_functions.source.contains("a: number, b: number"));
    assert!(core_functions.source.contains("fn add"));
}
