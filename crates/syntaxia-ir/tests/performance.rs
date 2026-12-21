use std::time::Instant;

use syntaxia_ir::templates::find_template;
use syntaxia_ir::{validate_language, StructDefinition, StructField};

#[test]
fn validating_a_5000_block_language_is_fast() {
    let mut language = find_template("core").unwrap().unwrap();
    language.types.structs = (0..5000)
        .map(|index| StructDefinition {
            name: format!("Block{index}"),
            fields: vec![StructField {
                name: "value".to_string(),
                type_name: "number".to_string(),
            }],
        })
        .collect();
    let started = Instant::now();
    let diagnostics = validate_language(&language);
    let elapsed = started.elapsed().as_secs_f64() * 1000.0;
    let errors = diagnostics
        .iter()
        .filter(|diagnostic| diagnostic.severity == syntaxia_ir::Severity::Error)
        .count();
    assert_eq!(errors, 0);
    assert!(
        elapsed < 250.0,
        "validating 5000 blocks took {elapsed:.2}ms (budget 250ms)"
    );
}
