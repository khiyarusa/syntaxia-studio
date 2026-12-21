//! Tiny CLI used by the benchmark script and developers:
//!   cargo run -p syntaxia-codegen --bin syntaxia-build -- --template salam --source FILE --out DIR [--opt release|size|debug] [--target native|wasm]
//! Prints the executable path on success.

use std::env;
use std::fs;
use std::path::PathBuf;
use std::process::exit;

use syntaxia_codegen::{build_native, export_web, OptimizationLevel};
use syntaxia_ir::templates::find_template;

fn main() {
    let args: Vec<String> = env::args().skip(1).collect();
    let mut template: Option<String> = None;
    let mut source_file: Option<String> = None;
    let mut out_dir: Option<String> = None;
    let mut optimization = OptimizationLevel::Release;
    let mut target = String::from("native");
    let mut index = 0usize;
    while index < args.len() {
        match args[index].as_str() {
            "--template" if index + 1 < args.len() => {
                template = Some(args[index + 1].clone());
                index += 2;
            }
            "--source" if index + 1 < args.len() => {
                source_file = Some(args[index + 1].clone());
                index += 2;
            }
            "--out" if index + 1 < args.len() => {
                out_dir = Some(args[index + 1].clone());
                index += 2;
            }
            "--target" if index + 1 < args.len() => {
                target = args[index + 1].clone();
                index += 2;
            }
            "--opt" if index + 1 < args.len() => {
                optimization = match args[index + 1].as_str() {
                    "debug" => OptimizationLevel::Debug,
                    "size" => OptimizationLevel::Size,
                    _ => OptimizationLevel::Release,
                };
                index += 2;
            }
            other => {
                eprintln!("unknown argument: {other}");
                exit(2);
            }
        }
    }
    let (Some(template_id), Some(source_file), Some(out_dir)) = (template, source_file, out_dir)
    else {
        eprintln!("usage: syntaxia-build --template ID --source FILE --out DIR [--opt release|size|debug] [--target native|wasm]");
        exit(2);
    };
    let language = match find_template(&template_id) {
        Ok(Some(language)) => language,
        _ => {
            eprintln!("unknown template: {template_id}");
            exit(2);
        }
    };
    let source = match fs::read_to_string(&source_file) {
        Ok(source) => source,
        Err(error) => {
            eprintln!("cannot read source: {error}");
            exit(2);
        }
    };
    let output_dir = PathBuf::from(out_dir);
    if target == "wasm" {
        let result = export_web(&language, &source, &output_dir);
        if result.ok {
            if let Some(path) = result.widget_path {
                println!("{path}");
            }
        } else {
            for diagnostic in &result.diagnostics {
                eprintln!("[{}] {}", diagnostic.code, diagnostic.message.en);
            }
            if let Some(output) = result.compiler_output {
                eprintln!("{output}");
            }
            exit(1);
        }
        return;
    }
    let result = build_native(&language, &source, &output_dir, optimization);
    if result.ok {
        if let Some(path) = result.executable_path {
            println!("{path}");
        }
    } else {
        for diagnostic in &result.diagnostics {
            eprintln!("[{}] {}", diagnostic.code, diagnostic.message.en);
        }
        if let Some(output) = result.compiler_output {
            eprintln!("{output}");
        }
        exit(1);
    }
}
