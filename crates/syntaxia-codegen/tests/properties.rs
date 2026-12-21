use proptest::prelude::*;
use syntaxia_codegen::build_native;
use syntaxia_codegen::{generate_rust, OptimizationLevel};
use syntaxia_ir::templates::all_templates;

proptest! {
    #[test]
    fn arbitrary_text_never_panics_codegen(input in ".{0,200}") {
        for template in all_templates().unwrap() {
            let output = generate_rust(&template, &input);
            for diagnostic in &output.diagnostics {
                prop_assert!(!diagnostic.message.en.is_empty());
                prop_assert!(!diagnostic.message.fa.is_empty());
            }
        }
    }
}

#[test]
fn empty_program_builds_and_runs() {
    let language = all_templates()
        .unwrap()
        .into_iter()
        .find(|t| t.id == "pixel")
        .unwrap();
    let dir = tempfile::TempDir::new().unwrap();
    let result = build_native(
        &language,
        "// empty\n",
        dir.path(),
        OptimizationLevel::Debug,
    );
    assert!(
        result.ok,
        "{:?} {:?}",
        result.diagnostics, result.compiler_output
    );
}
