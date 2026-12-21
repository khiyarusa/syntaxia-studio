use std::fs;
use std::path::PathBuf;

use syntaxia_interpreter::{run_program, RunOptions};
use syntaxia_ir::templates::find_template;

#[test]
fn every_stdlib_example_runs_and_prints_output() {
    let manifest_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let dir = manifest_dir.join("../../examples/stdlib");
    let language = find_template("pixel").unwrap().unwrap();
    let mut files: Vec<_> = fs::read_dir(&dir)
        .expect("examples/stdlib exists")
        .map(|entry| entry.expect("dir entry").path())
        .filter(|path| path.extension().and_then(|ext| ext.to_str()) == Some("syntaxia"))
        .collect();
    files.sort();
    assert_eq!(
        files.len(),
        8,
        "expected one runnable example per ready pack"
    );
    for path in files {
        let source = fs::read_to_string(&path).expect("read example");
        let result = run_program(&language, &source, RunOptions::default());
        assert!(
            result.ok,
            "{} failed: {:?}",
            path.display(),
            result.diagnostics
        );
        assert!(
            !result.output.is_empty(),
            "{} printed nothing",
            path.display()
        );
    }
}

#[test]
fn advanced_feature_example_runs() {
    let manifest_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let path = manifest_dir.join("../../examples/features/list-map-mutation.syntaxia");
    let source = fs::read_to_string(path).expect("read advanced feature example");
    let language = find_template("pixel").unwrap().unwrap();
    let result = run_program(&language, &source, RunOptions::default());
    assert!(result.ok, "{:?}", result.diagnostics);
    assert_eq!(
        result.output,
        vec![
            "{\"name\": \"Mina\", \"score\": 15}".to_string(),
            "[15, 20, 30]".to_string()
        ]
    );
}
