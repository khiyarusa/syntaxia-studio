//! Runnable example: run a Salam program with the sandboxed interpreter and
//! print output, final variables and the time-travel trace.
//!
//! Usage:
//!   cargo run -p syntaxia-interpreter --example run_demo

use syntaxia_interpreter::{run_program, RunOptions};
use syntaxia_ir::templates::find_template;

fn main() {
    let language = find_template("salam")
        .expect("template lookup")
        .expect("salam template exists");
    let source = "بگذار جمع = 0\nبگذار شمارنده = 1\nتا شمارنده <= 3\n  جمع = جمع + شمارنده\n  شمارنده = شمارنده + 1\nچاپ(جمع)\n";
    let result = run_program(&language, source, RunOptions::default());
    if !result.ok {
        for diagnostic in &result.diagnostics {
            eprintln!(
                "[{}] {}:{} {}",
                diagnostic.code, diagnostic.line, diagnostic.column, diagnostic.message.en
            );
        }
        std::process::exit(1);
    }
    println!("Output: {:?}", result.output);
    println!("Variables: {:?}", result.variables);
    println!("Trace steps: {}", result.steps.len());
    for step in result.steps.iter().take(5) {
        println!(
            "  #{} {} at {}:{} (outputs so far: {})",
            step.step, step.kind, step.line, step.column, step.output_count
        );
    }
}
