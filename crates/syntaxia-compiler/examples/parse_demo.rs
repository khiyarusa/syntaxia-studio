//! Runnable example: print the generated grammar for Salam and parse a sample.
//!
//! Usage:
//!   cargo run -p syntaxia-compiler --example parse_demo

use syntaxia_compiler::{generate_grammar, parse_program};
use syntaxia_ir::templates::find_template;

fn main() {
    let language = find_template("salam")
        .expect("template lookup")
        .expect("salam template exists");
    println!("{}", generate_grammar(&language));

    let source =
        "بگذار پیام = \"سلام دنیا!\"\nاگر درست\n  چاپ(پیام)\nوگرنه\n  چاپ(\"دوباره تلاش کن!\")\n";
    let result = parse_program(&language, source);
    if result.ok {
        println!(
            "Parsed {} statement(s) with {} token(s).",
            result.program.statements.len(),
            result.tokens.len()
        );
    } else {
        eprintln!(
            "Parse failed with {} diagnostic(s):",
            result.diagnostics.len()
        );
        for diagnostic in &result.diagnostics {
            eprintln!(
                "[{}] {}:{} {}",
                diagnostic.code, diagnostic.line, diagnostic.column, diagnostic.message.en
            );
        }
        std::process::exit(1);
    }
}
