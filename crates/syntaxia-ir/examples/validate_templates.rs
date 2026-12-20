//! Runnable example: validate every built-in template and print a friendly report.
//!
//! Usage:
//!   cargo run -p syntaxia-ir --example validate_templates
//!
//! Exits with status 1 if any template has an error-level diagnostic.

use syntaxia_ir::{validate_language, Severity};

fn main() {
    let templates = match syntaxia_ir::templates::all_templates() {
        Ok(templates) => templates,
        Err(error) => {
            eprintln!("{}", error.message_en);
            std::process::exit(1);
        }
    };

    let mut errors = 0_usize;
    for template in &templates {
        let diagnostics = validate_language(template);
        let error_count = diagnostics
            .iter()
            .filter(|diagnostic| diagnostic.severity == Severity::Error)
            .count();
        errors += error_count;
        if diagnostics.is_empty() {
            println!(
                "OK   {} ({}) — {} keywords, IR v{}",
                template.name,
                template.id,
                template.keywords.len(),
                template.ir_version
            );
        } else {
            println!(
                "WARN {} ({}) — {} diagnostics",
                template.name,
                template.id,
                diagnostics.len()
            );
            for diagnostic in diagnostics {
                println!("     [{}] {}", diagnostic.code, diagnostic.message.en);
            }
        }
    }

    if errors > 0 {
        eprintln!("{errors} template error(s) found");
        std::process::exit(1);
    }
    println!("All {} templates are valid.", templates.len());
}
