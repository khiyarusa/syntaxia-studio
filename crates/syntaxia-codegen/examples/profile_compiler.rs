//! Profile the Rust compiler pipeline on a large, valid generated program.
//!
//! requires: the built-in `core` template and Rust standard library only.
//! ensures: parse, typecheck and Rust generation succeed; reports honest
//! elapsed milliseconds without changing or re-baselining performance gates.

use std::time::Instant;

use syntaxia_codegen::generate_rust;
use syntaxia_compiler::parse_program;
use syntaxia_ir::templates::find_template;
use syntaxia_types::check_program;

fn main() {
    let mut language = find_template("core")
        .expect("embedded templates load")
        .expect("core template exists");
    language.typing = syntaxia_ir::TypingMode::Dynamic;
    let source = (0..1_000)
        .map(|index| format!("let value{index} = ({index} + 2) * 3\n"))
        .collect::<String>();

    let start = Instant::now();
    let parsed = parse_program(&language, &source);
    let parse_ms = start.elapsed().as_secs_f64() * 1_000.0;
    assert!(parsed.ok, "large fixture parses: {:?}", parsed.diagnostics);

    let start = Instant::now();
    let checked = check_program(&language, &source);
    let typecheck_ms = start.elapsed().as_secs_f64() * 1_000.0;
    assert!(
        checked.ok,
        "large fixture typechecks: {:?}",
        checked.diagnostics
    );

    let start = Instant::now();
    let generated = generate_rust(&language, &source);
    let codegen_ms = start.elapsed().as_secs_f64() * 1_000.0;
    assert!(
        generated.ok,
        "large fixture generates: {:?}",
        generated.diagnostics
    );

    println!(
        "v7 compiler profile: statements=1000 parse_ms={parse_ms:.3} typecheck_dynamic_ms={typecheck_ms:.3} codegen_ms={codegen_ms:.3} generated_bytes={}",
        generated.code.len()
    );
}
