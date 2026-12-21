//! CLI: cargo run -p syntaxia-vscode --bin syntaxia-extension -- --template salam --out DIR
//! Prints the generated `.vsix` path on success.

use std::env;
use std::path::PathBuf;
use std::process::exit;

use syntaxia_ir::templates::find_template;
use syntaxia_vscode::export_extension;

fn main() {
    let args: Vec<String> = env::args().skip(1).collect();
    let mut template: Option<String> = None;
    let mut out_dir: Option<String> = None;
    let mut index = 0usize;
    while index < args.len() {
        match args[index].as_str() {
            "--template" if index + 1 < args.len() => {
                template = Some(args[index + 1].clone());
                index += 2;
            }
            "--out" if index + 1 < args.len() => {
                out_dir = Some(args[index + 1].clone());
                index += 2;
            }
            other => {
                eprintln!("unknown argument: {other}");
                exit(2);
            }
        }
    }
    let (Some(template_id), Some(out_dir)) = (template, out_dir) else {
        eprintln!("usage: syntaxia-extension --template ID --out DIR");
        exit(2);
    };
    let language = match find_template(&template_id) {
        Ok(Some(language)) => language,
        _ => {
            eprintln!("unknown template: {template_id}");
            exit(2);
        }
    };
    let result = export_extension(&language, &PathBuf::from(out_dir));
    if result.ok {
        if let Some(path) = result.vsix_path {
            println!("{path}");
        }
    } else {
        for diagnostic in &result.diagnostics {
            eprintln!("[{}] {}", diagnostic.code, diagnostic.message.en);
        }
        if result.diagnostics.is_empty() {
            eprintln!("could not write the extension files; check the output folder permissions");
        }
        exit(1);
    }
}
