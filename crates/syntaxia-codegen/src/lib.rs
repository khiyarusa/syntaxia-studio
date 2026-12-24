//! Rust transpiler and native executable builder for Syntaxia Studio languages.
//!
//! Generated Rust is self-contained (std only), readable, never panics on
//! dynamic type errors (it prints a bilingual runtime error and exits 1), and
//! supports every expression/statement in the shared AST except host file/
//! network built-ins which report a friendly capability diagnostic.

use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::Instant;

use serde::{Deserialize, Serialize};
use syntaxia_compiler::{parse_program, Expr, MapEntry, Statement};
use syntaxia_ir::{LanguageDefinition, LocalizedText};
use syntaxia_types::{check_program, TypeDiagnostic};

mod fast_numeric;

const RUNTIME_TEMPLATE: &str = include_str!("runtime_template.txt");

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CodegenDiagnostic {
    pub code: String,
    pub line: usize,
    pub column: usize,
    pub message: LocalizedText,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub hint: Option<LocalizedText>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub example: Option<String>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CodegenOutput {
    pub ok: bool,
    pub code: String,
    pub diagnostics: Vec<CodegenDiagnostic>,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum OptimizationLevel {
    Debug,
    #[default]
    Release,
    Size,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NativeBuildResult {
    pub ok: bool,
    pub executable_path: Option<String>,
    pub source_path: Option<String>,
    pub rust_source: String,
    pub diagnostics: Vec<CodegenDiagnostic>,
    pub compiler_output: Option<String>,
    pub compile_ms: u64,
    pub optimization: OptimizationLevel,
}

fn from_type_diagnostic(diagnostic: TypeDiagnostic) -> CodegenDiagnostic {
    CodegenDiagnostic {
        code: diagnostic.code,
        line: diagnostic.line,
        column: diagnostic.column,
        message: diagnostic.message,
        hint: diagnostic.hint,
        example: diagnostic.example,
    }
}

/// Transpile a Syntaxia program into a standalone Rust source file.
///
/// requires: language IR + untrusted source text.
/// ensures: compilable self-contained std-only Rust (no todo!/unimplemented!
/// stub) or named localized diagnostics; never panics; output has `fn run()`.
pub fn generate_rust(language: &LanguageDefinition, source: &str) -> CodegenOutput {
    let parsed = parse_program(language, source);
    if !parsed.diagnostics.is_empty() {
        return CodegenOutput {
            ok: false,
            code: String::new(),
            diagnostics: parsed
                .diagnostics
                .into_iter()
                .map(|item| CodegenDiagnostic {
                    code: item.code,
                    line: item.line,
                    column: item.column,
                    message: item.message,
                    hint: item.hint,
                    example: None,
                })
                .collect(),
        };
    }
    let types = check_program(language, source);
    if !types.ok {
        return CodegenOutput {
            ok: false,
            code: String::new(),
            diagnostics: types
                .diagnostics
                .into_iter()
                .map(from_type_diagnostic)
                .collect(),
        };
    }
    if let Some(fast) =
        fast_numeric::generate(language, &parsed.program.statements, RUNTIME_TEMPLATE)
    {
        return CodegenOutput {
            ok: true,
            code: fast,
            diagnostics: Vec::new(),
        };
    }
    let mut generator = Generator::new(language, Target::Native);
    let code = generator.generate(&parsed.program.statements);
    if !generator.diagnostics.is_empty() {
        generator
            .diagnostics
            .sort_by_key(|item| (item.line, item.column));
        return CodegenOutput {
            ok: false,
            code: String::new(),
            diagnostics: generator.diagnostics,
        };
    }
    CodegenOutput {
        ok: true,
        code: code.replace("\r\n", "\n"),
        diagnostics: Vec::new(),
    }
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum Target {
    Native,
    Wasm,
}

/// Transpile a Syntaxia program into Rust with WebAssembly exports.
/// Generate Rust source for a WASM cdylib export (`syntaxia_run` contract).
///
/// requires: language IR + untrusted source text.
/// ensures: self-contained Rust source or named diagnostics; never panics;
/// unsupported features produce friendly codes, never silent divergence.
pub fn generate_wasm_rust(language: &LanguageDefinition, source: &str) -> CodegenOutput {
    let parsed = parse_program(language, source);
    if !parsed.diagnostics.is_empty() {
        return CodegenOutput {
            ok: false,
            code: String::new(),
            diagnostics: parsed
                .diagnostics
                .into_iter()
                .map(|item| CodegenDiagnostic {
                    code: item.code,
                    line: item.line,
                    column: item.column,
                    message: item.message,
                    hint: item.hint,
                    example: None,
                })
                .collect(),
        };
    }
    let types = check_program(language, source);
    if !types.ok {
        return CodegenOutput {
            ok: false,
            code: String::new(),
            diagnostics: types
                .diagnostics
                .into_iter()
                .map(from_type_diagnostic)
                .collect(),
        };
    }
    let mut generator = Generator::new(language, Target::Wasm);
    let code = generator.generate(&parsed.program.statements);
    if !generator.diagnostics.is_empty() {
        generator
            .diagnostics
            .sort_by_key(|item| (item.line, item.column));
        return CodegenOutput {
            ok: false,
            code: String::new(),
            diagnostics: generator.diagnostics,
        };
    }
    CodegenOutput {
        ok: true,
        code: code.replace("\r\n", "\n"),
        diagnostics: Vec::new(),
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WasmBuildResult {
    pub ok: bool,
    pub wasm_path: Option<String>,
    pub source_path: Option<String>,
    pub rust_source: String,
    pub diagnostics: Vec<CodegenDiagnostic>,
    pub compiler_output: Option<String>,
    pub compile_ms: u64,
    pub wasm_bytes: usize,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WebExportResult {
    pub ok: bool,
    pub widget_path: Option<String>,
    pub wasm_path: Option<String>,
    pub source_path: Option<String>,
    pub wasm_bytes: usize,
    pub diagnostics: Vec<CodegenDiagnostic>,
    pub compiler_output: Option<String>,
    pub compile_ms: u64,
}

#[derive(Clone)]
struct FunctionInfo {
    rust_name: String,
    params: Vec<String>,
}

struct Generator<'a> {
    language: &'a LanguageDefinition,
    diagnostics: Vec<CodegenDiagnostic>,
    functions: HashMap<String, FunctionInfo>,
    used_idents: HashSet<String>,
    variables: HashMap<String, String>,
    scopes: Vec<HashSet<String>>,
    target: Target,
}

impl<'a> Generator<'a> {
    fn new(language: &'a LanguageDefinition, target: Target) -> Self {
        Self {
            language,
            diagnostics: Vec::new(),
            functions: HashMap::new(),
            used_idents: HashSet::new(),
            variables: HashMap::new(),
            scopes: Vec::new(),
            target,
        }
    }

    #[allow(clippy::too_many_arguments)]
    fn diag(
        &mut self,
        code: &str,
        line: usize,
        column: usize,
        en: String,
        fa: String,
        hint: Option<(&str, &str)>,
        example: Option<String>,
    ) {
        self.diagnostics.push(CodegenDiagnostic {
            code: code.to_string(),
            line,
            column,
            message: LocalizedText::new(en, fa),
            hint: hint.map(|(e, f)| LocalizedText::new(e, f)),
            example,
        });
    }

    fn sanitize(prefix: &str, name: &str) -> String {
        let mut out = String::from(prefix);
        for ch in name.chars() {
            if ch.is_ascii_alphanumeric() || ch == '_' {
                out.push(ch);
            } else {
                out.push_str(&format!("_u{:x}", ch as u32));
            }
        }
        if out.len() == prefix.len() {
            out.push_str("value");
        }
        out
    }

    fn unique_ident(&mut self, prefix: &str, name: &str) -> String {
        let base = Self::sanitize(prefix, name);
        let mut candidate = base.clone();
        let mut counter = 2usize;
        while self.used_idents.contains(&candidate) {
            candidate = format!("{base}_{counter}");
            counter += 1;
        }
        self.used_idents.insert(candidate.clone());
        candidate
    }

    fn var_ident(&mut self, name: &str) -> String {
        if let Some(existing) = self.variables.get(name) {
            return existing.clone();
        }
        let ident = self.unique_ident("v_", name);
        self.variables.insert(name.to_string(), ident.clone());
        ident
    }

    fn push_scope(&mut self) {
        self.scopes.push(HashSet::new());
    }

    fn pop_scope(&mut self) {
        self.scopes.pop();
    }

    fn declare(&mut self, name: &str) -> String {
        let ident = self.var_ident(name);
        if let Some(scope) = self.scopes.last_mut() {
            scope.insert(name.to_string());
        }
        ident
    }

    fn is_declared(&self, name: &str) -> bool {
        self.scopes.iter().rev().any(|scope| scope.contains(name))
    }

    fn rust_string(value: &str) -> String {
        format!("{value:?}")
    }

    fn rust_float(value: f64) -> String {
        let mut text = format!("{value:?}");
        if !text.contains('.') && !text.contains('e') && !text.contains('E') {
            text.push_str(".0");
        }
        format!("{text}f64")
    }

    fn generate(&mut self, statements: &[Statement]) -> String {
        // Collect and validate top-level function declarations.
        for statement in statements {
            if let Statement::Function {
                name,
                params,
                line,
                column,
                ..
            } = statement
            {
                if self.functions.contains_key(name) {
                    self.diag(
                        "E8009",
                        *line,
                        *column,
                        format!("The function “{name}” is declared more than once. Give each function its own name."),
                        format!("تابع «{name}» بیش از یک بار تعریف شده است. به هر تابع نام یکتا بدهید."),
                        None,
                        None,
                    );
                    continue;
                }
                let rust_name = self.unique_ident("fn_", name);
                self.functions.insert(
                    name.clone(),
                    FunctionInfo {
                        rust_name,
                        params: params.clone(),
                    },
                );
            }
        }
        let mut output = String::new();
        output.push_str(&format!(
            "// Generated by Syntaxia Studio from language \"{}\" (IR v{}). Do not edit by hand.\n",
            self.language.name, self.language.ir_version
        ));
        output.push_str(RUNTIME_TEMPLATE);
        output.push_str("\n// ---- Generated program ----\n");

        for statement in statements {
            if matches!(statement, Statement::Function { .. }) {
                output.push_str(&self.emit_function(statement));
                output.push('\n');
            }
        }

        self.push_scope();
        let mut body = String::new();
        for statement in statements {
            if matches!(statement, Statement::Function { .. }) {
                continue;
            }
            body.push_str(&self.translate_statement(statement, 1));
        }
        self.pop_scope();
        if self.target == Target::Wasm {
            output.push_str("fn run() -> Result<Vec<String>, String> {\n");
            output.push_str("    let mut __out_storage: Vec<String> = Vec::new();\n");
            output.push_str("    let __out = &mut __out_storage;\n");
            output.push_str(&body);
            output.push_str("    Ok(__out_storage)\n}\n\n");
            output.push_str(WASM_EXPORT_WRAPPER);
        } else {
            output.push_str("fn run() -> Result<(), String> {\n");
            output.push_str(&body);
            output.push_str("    Ok(())\n}\n\n");
            output.push_str("fn main() {\n");
            output.push_str("    if let Err(error) = run() {\n");
            output.push_str("        eprintln!(\"Runtime error: {error}\");\n");
            output.push_str("        std::process::exit(1);\n");
            output.push_str("    }\n");
            output.push_str("}\n");
        }
        output
    }

    fn emit_function(&mut self, statement: &Statement) -> String {
        let Statement::Function {
            name, params, body, ..
        } = statement
        else {
            return String::new();
        };
        let Some(info) = self.functions.get(name).cloned() else {
            return String::new();
        };
        self.push_scope();
        let mut args = Vec::new();
        if self.target == Target::Wasm {
            args.push("__out: &mut Vec<String>".to_string());
        }
        for param in params {
            let ident = self.declare(param);
            args.push(format!("mut {ident}: Value"));
        }
        let mut body_code = String::new();
        for item in body {
            body_code.push_str(&self.translate_statement(item, 1));
        }
        self.pop_scope();
        format!(
            "fn {}({}) -> Result<Value, String> {{\n{}{}    Ok(Value::Null)\n}}\n",
            info.rust_name,
            args.join(", "),
            if body_code.is_empty() {
                ""
            } else {
                body_code.as_str()
            },
            ""
        )
    }

    fn translate_statement(&mut self, statement: &Statement, indent: usize) -> String {
        let pad = "    ".repeat(indent);
        match statement {
            Statement::Let {
                name,
                value,
                line,
                column,
                ..
            } => {
                let expr = self.translate_expr(value, *line, *column);
                let ident = self.declare(name);
                format!("{pad}let mut {ident}: Value = {expr};\n")
            }
            Statement::Assign {
                name,
                value,
                line,
                column,
            } => {
                let expr = self.translate_expr(value, *line, *column);
                if !self.is_declared(name) {
                    self.diag(
                        "E8007",
                        *line,
                        *column,
                        format!(
                            "I couldn't find the variable “{name}”. Declare it first with let."
                        ),
                        format!("متغیر «{name}» را پیدا نکردم. اول آن را با let تعریف کنید."),
                        None,
                        None,
                    );
                }
                let ident = self.var_ident(name);
                format!("{pad}{ident} = {expr};\n")
            }
            Statement::IndexAssign {
                name,
                index,
                value,
                line,
                column,
            } => {
                let index_code = self.translate_expr(index, *line, *column);
                let value_code = self.translate_expr(value, *line, *column);
                if !self.is_declared(name) {
                    self.diag(
                        "E8007",
                        *line,
                        *column,
                        format!(
                            "I couldn't find the variable “{name}”. Declare it first with let."
                        ),
                        format!("متغیر «{name}» را پیدا نکردم. اول آن را با let تعریف کنید."),
                        None,
                        None,
                    );
                }
                let ident = self.var_ident(name);
                format!(
                    "{pad}{{ let __index_value = {index_code}; let __new_value = {value_code}; value_index_set(&mut {ident}, &__index_value, __new_value)?; }}\n"
                )
            }
            Statement::Print {
                value,
                line,
                column,
            } => {
                let expr = self.translate_expr(value, *line, *column);
                if self.target == Target::Wasm {
                    format!("{pad}{{ let __printed_value = {expr}; __out.push(display_value(&__printed_value, false)); }}\n")
                } else {
                    format!("{pad}println!(\"{{}}\", display_value(&({expr}), false));\n")
                }
            }
            Statement::If {
                condition,
                then_branch,
                else_branch,
                line,
                column,
            } => {
                let cond = self.translate_expr(condition, *line, *column);
                self.push_scope();
                let mut then_code = String::new();
                for item in then_branch {
                    then_code.push_str(&self.translate_statement(item, indent + 1));
                }
                self.pop_scope();
                self.push_scope();
                let mut else_code = String::new();
                for item in else_branch {
                    else_code.push_str(&self.translate_statement(item, indent + 1));
                }
                self.pop_scope();
                if else_code.is_empty() {
                    format!("{pad}if truthy(&({cond})) {{\n{then_code}{pad}}}\n")
                } else {
                    format!("{pad}if truthy(&({cond})) {{\n{then_code}{pad}}} else {{\n{else_code}{pad}}}\n")
                }
            }
            Statement::While {
                condition,
                body,
                line,
                column,
            } => {
                let cond = self.translate_expr(condition, *line, *column);
                self.push_scope();
                let mut body_code = String::new();
                for item in body {
                    body_code.push_str(&self.translate_statement(item, indent + 1));
                }
                self.pop_scope();
                format!("{pad}while truthy(&({cond})) {{\n{body_code}{pad}}}\n")
            }
            Statement::Function { line, column, .. } => {
                self.diag(
                    "E8004",
                    *line,
                    *column,
                    "Functions inside blocks aren't supported in native builds yet. Move it to the top level.".to_string(),
                    "تابع‌های داخل بلاک‌ها هنوز در ساخت بومی پشتیبانی نمی‌شوند. آن را به سطح بالا ببرید.".to_string(),
                    None,
                    None,
                );
                String::new()
            }
            Statement::Return {
                value,
                line,
                column,
            } => {
                let expr = match value {
                    Some(expr) => self.translate_expr(expr, *line, *column),
                    None => "Value::Null".to_string(),
                };
                format!("{pad}return Ok({expr});\n")
            }
            Statement::Error => String::new(),
        }
    }

    fn translate_expr(&mut self, expr: &Expr, line: usize, column: usize) -> String {
        match expr {
            Expr::Number { value } => format!("Value::Number({})", Self::rust_float(*value)),
            Expr::String { value } => {
                format!("Value::Text({}.to_string())", Self::rust_string(value))
            }
            Expr::Boolean { value } => format!("Value::Boolean({value})"),
            Expr::Null => "Value::Null".to_string(),
            Expr::Error => "Value::Null".to_string(),
            Expr::Identifier { name } => {
                if !self.is_declared(name) {
                    self.diag(
                        "E8007",
                        line,
                        column,
                        format!(
                            "I couldn't find the variable “{name}”. Declare it first with let."
                        ),
                        format!("متغیر «{name}» را پیدا نکردم. اول آن را با let تعریف کنید."),
                        None,
                        None,
                    );
                }
                let ident = self.var_ident(name);
                format!("{ident}.clone()")
            }
            Expr::List { items } => {
                let parts: Vec<String> = items
                    .iter()
                    .map(|item| self.translate_expr(item, line, column))
                    .collect();
                format!("make_list(vec![{}])", parts.join(", "))
            }
            Expr::Map { entries } => {
                let parts: Vec<String> = entries
                    .iter()
                    .map(|entry| {
                        let value = self.translate_expr(&entry.value, line, column);
                        format!("({}.to_string(), {value})", Self::rust_string(&entry.key))
                    })
                    .collect();
                format!("make_map(vec![{}])", parts.join(", "))
            }
            Expr::Unary { op, operand } => {
                let inner = self.translate_expr(operand, line, column);
                if op == "-" {
                    format!("value_neg(&({inner}))?")
                } else {
                    format!("Value::Boolean(!truthy(&({inner})))")
                }
            }
            Expr::Binary { op, left, right } => {
                let left_code = self.translate_expr(left, line, column);
                match op.as_str() {
                    "and" => {
                        self.push_scope();
                        let right_code = self.translate_expr(right, line, column);
                        self.pop_scope();
                        return format!(
                            "(if truthy(&({left_code})) {{ Value::Boolean(truthy(&({right_code}))) }} else {{ Value::Boolean(false) }})"
                        );
                    }
                    "or" => {
                        self.push_scope();
                        let right_code = self.translate_expr(right, line, column);
                        self.pop_scope();
                        return format!(
                            "(if truthy(&({left_code})) {{ Value::Boolean(true) }} else {{ Value::Boolean(truthy(&({right_code}))) }})"
                        );
                    }
                    _ => {}
                }
                let right_code = self.translate_expr(right, line, column);
                match op.as_str() {
                    "==" => {
                        format!("Value::Boolean(equal_values(&({left_code}), &({right_code})))")
                    }
                    "!=" => {
                        format!("Value::Boolean(!equal_values(&({left_code}), &({right_code})))")
                    }
                    "+" => format!("value_add(&({left_code}), &({right_code}))?"),
                    "-" | "*" | "/" | "%" => {
                        format!(
                            "value_numeric({}, &({left_code}), &({right_code}))?",
                            Self::rust_string(op)
                        )
                    }
                    "<" | "<=" | ">" | ">=" => {
                        format!(
                            "value_compare({}, &({left_code}), &({right_code}))?",
                            Self::rust_string(op)
                        )
                    }
                    _ => "Value::Null".to_string(),
                }
            }
            Expr::Call { callee, args } => self.translate_call(callee, args, line, column),
            Expr::Index { target, index } => {
                let target_code = self.translate_expr(target, line, column);
                let index_code = self.translate_expr(index, line, column);
                format!("value_index(&({target_code}), &({index_code}))?")
            }
            Expr::Member { target, property } => {
                if let Expr::Identifier { name } = target.as_ref() {
                    if let Some(enum_def) = self
                        .language
                        .types
                        .enums
                        .iter()
                        .find(|item| item.name == *name)
                    {
                        if enum_def.variants.iter().any(|variant| variant == property) {
                            return format!(
                                "Value::Enum {{ type_name: {}.to_string(), variant: {}.to_string() }}",
                                Self::rust_string(name),
                                Self::rust_string(property)
                            );
                        }
                        self.diag(
                            "E8006",
                            line,
                            column,
                            format!("The enum “{name}” has no variant called “{property}”."),
                            format!("شمارشی «{name}» حالتی به نام «{property}» ندارد."),
                            None,
                            None,
                        );
                        return "Value::Null".to_string();
                    }
                }
                let target_code = self.translate_expr(target, line, column);
                format!(
                    "value_member(&({target_code}), {})?",
                    Self::rust_string(property)
                )
            }
            Expr::Struct { type_name, fields } => {
                let definition = self
                    .language
                    .types
                    .structs
                    .iter()
                    .find(|item| item.name == *type_name)
                    .cloned();
                if definition.is_none() {
                    self.diag(
                        "E8005",
                        line,
                        column,
                        format!("I couldn't find a struct called “{type_name}”. Add it in Custom types or check the spelling."),
                        format!("ساختاری به نام «{type_name}» پیدا نکردم. آن را در نوع‌های سفارشی اضافه کنید یا املا را بررسی کنید."),
                        None,
                        None,
                    );
                }
                let mut seen = HashSet::new();
                let parts: Vec<String> = fields
                    .iter()
                    .map(|entry: &MapEntry| {
                        if !seen.insert(entry.key.clone()) {
                            self.diag(
                                "E8005",
                                line,
                                column,
                                format!("The field “{}” was given more than once.", entry.key),
                                format!("فیلد «{}» بیش از یک بار مقدار گرفت.", entry.key),
                                None,
                                None,
                            );
                        }
                        if let Some(def) = &definition {
                            if !def.fields.iter().any(|field| field.name == entry.key) {
                                self.diag(
                                    "E8005",
                                    line,
                                    column,
                                    format!(
                                        "The struct “{type_name}” has no field called “{}”.",
                                        entry.key
                                    ),
                                    format!(
                                        "ساختار «{type_name}» فیلدی به نام «{}» ندارد.",
                                        entry.key
                                    ),
                                    None,
                                    None,
                                );
                            }
                        }
                        let value = self.translate_expr(&entry.value, line, column);
                        format!("({}, {value})", Self::rust_string(&entry.key))
                    })
                    .collect();
                if let Some(def) = &definition {
                    for field in &def.fields {
                        if !seen.contains(&field.name) {
                            self.diag(
                                "E8005",
                                line,
                                column,
                                format!(
                                    "The struct “{type_name}” needs a value for the field “{}”.",
                                    field.name
                                ),
                                format!(
                                    "ساختار «{type_name}» به مقداری برای فیلد «{}» نیاز دارد.",
                                    field.name
                                ),
                                None,
                                None,
                            );
                        }
                    }
                }
                format!(
                    "make_struct({}, vec![{}])",
                    Self::rust_string(type_name),
                    parts.join(", ")
                )
            }
        }
    }

    fn check_codegen_arity(
        &mut self,
        name: &str,
        count: usize,
        expected: usize,
        line: usize,
        column: usize,
    ) -> bool {
        if count == expected {
            return true;
        }
        self.diag(
            "E8002",
            line,
            column,
            format!("{name} needs {expected} value(s), but got {count}."),
            format!("{name} به {expected} مقدار نیاز دارد، اما {count} دریافت شد."),
            None,
            None,
        );
        false
    }

    fn translate_call(
        &mut self,
        callee: &str,
        args: &[Expr],
        line: usize,
        column: usize,
    ) -> String {
        let builtin_pack = match callee {
            "len" | "typeOf" | "assert" | "error" => Some("core"),
            "abs" | "min" | "max" | "floor" | "ceil" | "round" | "sqrt" | "pow" | "clamp"
            | "random" | "randomInt" => Some("math"),
            "upper" | "lower" | "trim" | "contains" | "startsWith" | "endsWith" | "replace"
            | "split" | "join" | "substring" => Some("strings"),
            "push" | "reverse" | "sort" | "slice" | "indexOf" | "keys" | "values" | "hasKey"
            | "get" => Some("lists"),
            "toJson" | "fromJson" => Some("json"),
            "toJalali" | "toGregorian" | "isJalaliLeap" => Some("dates"),
            "readFile" | "writeFile" => Some("files"),
            "fetch" => Some("http"),
            "sha256" | "base64Encode" | "base64Decode" => Some("crypto"),
            "distance" | "lerp" | "sign" | "rectOverlap" | "circleOverlap" | "sprite" => {
                Some("games")
            }
            "panel" | "button" | "textInput" | "checkbox" => Some("ui"),
            _ => None,
        };
        if let Some(pack) = builtin_pack {
            if !self.language.packs.is_enabled(pack) {
                let (en, fa) = match pack {
                    "core" => ("Core helpers", "کمک‌کننده‌های هسته"),
                    "math" => ("Math", "ریاضی"),
                    "strings" => ("Strings", "رشته‌های متنی"),
                    "lists" => ("Lists & maps", "فهرست‌ها و نگاشت‌ها"),
                    "json" => ("JSON", "JSON"),
                    "dates" => ("Dates & Jalali", "تاریخ و جلالی"),
                    "files" => ("Files", "فایل‌ها"),
                    "http" => ("HTTP", "HTTP"),
                    "games" => ("Games 2D", "بازی‌های دوبعدی"),
                    "ui" => ("UI windows", "پنجره‌های رابط کاربری"),
                    _ => ("Crypto basics", "مبانی رمزنگاری"),
                };
                self.diag(
                    "E8015",
                    line,
                    column,
                    format!("The {en} pack is turned off in this language. Turn it on in Library packs or remove this call."),
                    format!("بستهٔ {fa} در این زبان خاموش است. آن را در بسته‌های کتابخانه روشن کنید یا این فراخوانی را بردارید."),
                    Some(("Design choices → Library packs", "انتخاب‌های طراحی → بسته‌های کتابخانه")),
                    None,
                );
                return "Value::Null".to_string();
            }
        }
        if matches!(callee, "readFile" | "writeFile" | "fetch") {
            let arg_codes: Vec<String> = args
                .iter()
                .map(|arg| self.translate_expr(arg, line, column))
                .collect();
            let _ = arg_codes;
            self.diag(
                "E8001",
                line,
                column,
                format!("The “{callee}” helper isn't available in native or web builds yet. Run it in the sandboxed playground instead."),
                format!("تابع «{callee}» هنوز در ساخت بومی یا وب در دسترس نیست. آن را در زمین بازی جعبهٔ شنی اجرا کنید."),
                Some(("Remove the call or run the program in the sandboxed playground for now.", "فعلاً فراخوانی را بردارید یا برنامه را در زمین بازی جعبهٔ شنی اجرا کنید.")),
                None,
            );
            return "Value::Null".to_string();
        }
        let arg_codes: Vec<String> = args
            .iter()
            .map(|arg| self.translate_expr(arg, line, column))
            .collect();
        if callee == "len" {
            if arg_codes.len() != 1 {
                self.diag(
                    "E8002",
                    line,
                    column,
                    format!("len needs 1 value, but got {}.", arg_codes.len()),
                    format!(
                        "len به ۱ مقدار نیاز دارد، اما {} دریافت شد.",
                        arg_codes.len()
                    ),
                    None,
                    None,
                );
                return "Value::Null".to_string();
            }
            return format!("value_len(&({}))?", arg_codes[0]);
        }
        let builtin_expected: Option<usize> = match callee {
            "typeOf" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "upper" | "lower" | "trim"
            | "toJson" | "fromJson" | "isJalaliLeap" | "sha256" | "base64Encode"
            | "base64Decode" | "sign" | "error" | "random" | "reverse" | "sort" | "keys"
            | "values" => Some(1),
            "min" | "max" | "pow" | "contains" | "startsWith" | "endsWith" | "split" | "join"
            | "textInput" | "checkbox" | "assert" | "push" | "indexOf" | "hasKey" => Some(2),
            "clamp" | "replace" | "substring" | "toJalali" | "toGregorian" | "lerp" | "panel"
            | "randomInt" | "slice" | "get" => Some(3),
            "distance" => Some(4),
            "sprite" | "button" => Some(5),
            "circleOverlap" => Some(6),
            "rectOverlap" => Some(8),
            _ => None,
        };
        if let Some(expected) = builtin_expected {
            if !self.check_codegen_arity(callee, arg_codes.len(), expected, line, column) {
                return "Value::Null".to_string();
            }
            let code = match callee {
                "typeOf" => format!(
                    "Value::Text(std_type_name(&({})).to_string())",
                    arg_codes[0]
                ),
                "assert" => format!("std_assert(&({}), &({}))?", arg_codes[0], arg_codes[1]),
                "error" => format!("std_error(&({}))?", arg_codes[0]),
                "random" => format!("std_random(&({}))?", arg_codes[0]),
                "randomInt" => format!(
                    "std_random_int(&({}), &({}), &({}))?",
                    arg_codes[0], arg_codes[1], arg_codes[2]
                ),
                "push" => format!("std_push(&({}), &({}))?", arg_codes[0], arg_codes[1]),
                "reverse" => format!("std_reverse(&({}))?", arg_codes[0]),
                "sort" => format!("std_sort(&({}))?", arg_codes[0]),
                "slice" => format!(
                    "std_slice(&({}), &({}), &({}))?",
                    arg_codes[0], arg_codes[1], arg_codes[2]
                ),
                "indexOf" => format!("std_index_of(&({}), &({}))?", arg_codes[0], arg_codes[1]),
                "keys" => format!("std_keys(&({}))?", arg_codes[0]),
                "values" => format!("std_values(&({}))?", arg_codes[0]),
                "hasKey" => format!("std_has_key(&({}), &({}))?", arg_codes[0], arg_codes[1]),
                "get" => format!(
                    "std_get(&({}), &({}), &({}))?",
                    arg_codes[0], arg_codes[1], arg_codes[2]
                ),
                "abs" => format!("std_abs(&({}))?", arg_codes[0]),
                "min" => format!("std_min(false, &({}), &({}))?", arg_codes[0], arg_codes[1]),
                "max" => format!("std_min(true, &({}), &({}))?", arg_codes[0], arg_codes[1]),
                "floor" => format!("std_floor(&({}))?", arg_codes[0]),
                "ceil" => format!("std_ceil(&({}))?", arg_codes[0]),
                "round" => format!("std_round(&({}))?", arg_codes[0]),
                "sqrt" => format!("std_sqrt(&({}))?", arg_codes[0]),
                "pow" => format!("std_pow(&({}), &({}))?", arg_codes[0], arg_codes[1]),
                "clamp" => format!(
                    "std_clamp(&({}), &({}), &({}))?",
                    arg_codes[0], arg_codes[1], arg_codes[2]
                ),
                "upper" => format!("std_upper(&({}))?", arg_codes[0]),
                "lower" => format!("std_lower(&({}))?", arg_codes[0]),
                "trim" => format!("std_trim(&({}))?", arg_codes[0]),
                "contains" | "startsWith" | "endsWith" => format!(
                    "std_contains({}, &({}), &({}))?",
                    Self::rust_string(callee),
                    arg_codes[0],
                    arg_codes[1]
                ),
                "replace" => format!(
                    "std_replace(&({}), &({}), &({}))?",
                    arg_codes[0], arg_codes[1], arg_codes[2]
                ),
                "split" => format!("std_split(&({}), &({}))?", arg_codes[0], arg_codes[1]),
                "join" => format!("std_join(&({}), &({}))?", arg_codes[0], arg_codes[1]),
                "substring" => format!(
                    "std_substring(&({}), &({}), &({}))?",
                    arg_codes[0], arg_codes[1], arg_codes[2]
                ),
                "toJson" => format!("std_to_json(&({}))?", arg_codes[0]),
                "fromJson" => format!("std_from_json(&({}))?", arg_codes[0]),
                "toJalali" => format!(
                    "std_to_jalali(&({}), &({}), &({}))?",
                    arg_codes[0], arg_codes[1], arg_codes[2]
                ),
                "toGregorian" => format!(
                    "std_to_gregorian(&({}), &({}), &({}))?",
                    arg_codes[0], arg_codes[1], arg_codes[2]
                ),
                "isJalaliLeap" => format!("std_is_jalali_leap(&({}))?", arg_codes[0]),
                "sha256" => format!("std_sha256(&({}))?", arg_codes[0]),
                "base64Encode" => format!("std_base64_encode(&({}))?", arg_codes[0]),
                "base64Decode" => format!("std_base64_decode(&({}))?", arg_codes[0]),
                "distance" => format!(
                    "std_distance(&({}), &({}), &({}), &({}))?",
                    arg_codes[0], arg_codes[1], arg_codes[2], arg_codes[3]
                ),
                "lerp" => format!(
                    "std_lerp(&({}), &({}), &({}))?",
                    arg_codes[0], arg_codes[1], arg_codes[2]
                ),
                "sign" => format!("std_sign(&({}))?", arg_codes[0]),
                "rectOverlap" => format!(
                    "std_rect_overlap(&({}), &({}), &({}), &({}), &({}), &({}), &({}), &({}))?",
                    arg_codes[0],
                    arg_codes[1],
                    arg_codes[2],
                    arg_codes[3],
                    arg_codes[4],
                    arg_codes[5],
                    arg_codes[6],
                    arg_codes[7]
                ),
                "circleOverlap" => format!(
                    "std_circle_overlap(&({}), &({}), &({}), &({}), &({}), &({}))?",
                    arg_codes[0],
                    arg_codes[1],
                    arg_codes[2],
                    arg_codes[3],
                    arg_codes[4],
                    arg_codes[5]
                ),
                "sprite" => format!(
                    "std_sprite(&({}), &({}), &({}), &({}), &({}))?",
                    arg_codes[0], arg_codes[1], arg_codes[2], arg_codes[3], arg_codes[4]
                ),
                "panel" => format!(
                    "std_panel(&({}), &({}), &({}))?",
                    arg_codes[0], arg_codes[1], arg_codes[2]
                ),
                "button" => format!(
                    "std_button(&({}), &({}), &({}), &({}), &({}))?",
                    arg_codes[0], arg_codes[1], arg_codes[2], arg_codes[3], arg_codes[4]
                ),
                "textInput" => format!("std_text_input(&({}), &({}))?", arg_codes[0], arg_codes[1]),
                "checkbox" => format!("std_checkbox(&({}), &({}))?", arg_codes[0], arg_codes[1]),
                _ => "Value::Null".to_string(),
            };
            return code;
        }
        if let Some(info) = self.functions.get(callee).cloned() {
            if arg_codes.len() != info.params.len() {
                self.diag(
                    "E8002",
                    line,
                    column,
                    format!(
                        "The function “{callee}” needs {} value(s), but got {}.",
                        info.params.len(),
                        arg_codes.len()
                    ),
                    format!(
                        "تابع «{callee}» به {} مقدار نیاز دارد، اما {} دریافت شد.",
                        info.params.len(),
                        arg_codes.len()
                    ),
                    None,
                    None,
                );
                return "Value::Null".to_string();
            }
            if self.target == Target::Wasm {
                if arg_codes.is_empty() {
                    return format!("{}(__out)?", info.rust_name);
                }
                return format!("{}(__out, {})?", info.rust_name, arg_codes.join(", "));
            }
            return format!("{}({})?", info.rust_name, arg_codes.join(", "));
        }
        self.diag(
            "E8003",
            line,
            column,
            format!("I couldn't find a function called “{callee}”. Check the spelling or declare it at the top level."),
            format!("تابعی به نام «{callee}» پیدا نکردم. املا را بررسی کنید یا آن را در سطح بالا تعریف کنید."),
            Some(("Native and web builds support top-level functions and the built-in library packs.", "ساخت بومی و وب از تابع‌های سطح بالا و بسته‌های کتابخانهٔ داخلی پشتیبانی می‌کنند.")),
            None,
        );
        "Value::Null".to_string()
    }
}

fn build_error(
    message_en: &str,
    message_fa: &str,
    hint_en: &str,
    hint_fa: &str,
) -> CodegenDiagnostic {
    CodegenDiagnostic {
        code: "E8008".to_string(),
        line: 1,
        column: 1,
        message: LocalizedText::new(message_en, message_fa),
        hint: Some(LocalizedText::new(hint_en, hint_fa)),
        example: None,
    }
}

/// Generate Rust and compile it with the system `rustc` into a standalone
/// executable inside `output_dir`. No shell is involved and only fixed
/// compiler flags are used. Returns friendly bilingual diagnostics on failure.
/// Build a real native executable from Syntaxia source via Rust.
///
/// requires: language IR, source, writable output dir, `rustc` in PATH.
/// ensures: executable path + honest timings on success, or named diagnostics
/// and compiler output on failure; never reports partial artifacts as success.
pub fn build_native(
    language: &LanguageDefinition,
    source: &str,
    output_dir: &Path,
    optimization: OptimizationLevel,
) -> NativeBuildResult {
    let started = Instant::now();
    let generated = generate_rust(language, source);
    if !generated.ok {
        return NativeBuildResult {
            ok: false,
            executable_path: None,
            source_path: None,
            rust_source: generated.code,
            diagnostics: generated.diagnostics,
            compiler_output: None,
            compile_ms: started.elapsed().as_millis() as u64,
            optimization,
        };
    }
    if let Err(_error) = fs::create_dir_all(output_dir) {
        return NativeBuildResult {
            ok: false,
            executable_path: None,
            source_path: None,
            rust_source: generated.code,
            diagnostics: vec![build_error(
                "We couldn't create the build folder for the native app. Check free disk space and try again.",
                "نتوانستیم پوشهٔ ساخت برنامهٔ بومی را بسازیم. فضای خالی دیسک را بررسی کنید و دوباره تلاش کنید.",
                "The build folder is inside the app data directory.",
                "پوشهٔ ساخت داخل داده‌های برنامه است.",
            )],
            compiler_output: None,
            compile_ms: started.elapsed().as_millis() as u64,
            optimization,
        };
    }
    let source_path: PathBuf = output_dir.join("program.rs");
    let executable_path: PathBuf = if cfg!(windows) {
        output_dir.join("program.exe")
    } else {
        output_dir.join("program")
    };
    if fs::write(&source_path, &generated.code).is_err() {
        return NativeBuildResult {
            ok: false,
            executable_path: None,
            source_path: None,
            rust_source: generated.code,
            diagnostics: vec![build_error(
                "We couldn't save the generated Rust file. Check free disk space and try again.",
                "نتوانستیم فایل Rust تولیدشده را ذخیره کنیم. فضای خالی دیسک را بررسی کنید و دوباره تلاش کنید.",
                "The build folder must be writable.",
                "پوشهٔ ساخت باید قابل نوشتن باشد.",
            )],
            compiler_output: None,
            compile_ms: started.elapsed().as_millis() as u64,
            optimization,
        };
    }

    let mut command = Command::new("rustc");
    command.arg("--edition=2021");
    command.arg("--crate-name").arg("syntaxia_program");
    match optimization {
        OptimizationLevel::Debug => {
            command.arg("-C").arg("opt-level=0");
            command.arg("-C").arg("debuginfo=0");
        }
        OptimizationLevel::Release => {
            command.arg("-C").arg("opt-level=3");
            command.arg("-C").arg("strip=symbols");
            command.arg("-C").arg("panic=abort");
            command.arg("-C").arg("codegen-units=1");
        }
        OptimizationLevel::Size => {
            command.arg("-C").arg("opt-level=z");
            command.arg("-C").arg("strip=symbols");
            command.arg("-C").arg("panic=abort");
            command.arg("-C").arg("codegen-units=1");
            command.arg("-C").arg("lto=thin");
        }
    }
    if cfg!(windows) {
        command.arg("-C").arg("target-feature=+crt-static");
    }
    command.arg("-o").arg(&executable_path);
    command.arg(&source_path);
    match command.output() {
        Ok(output) if output.status.success() => NativeBuildResult {
            ok: true,
            executable_path: Some(executable_path.to_string_lossy().to_string()),
            source_path: Some(source_path.to_string_lossy().to_string()),
            rust_source: generated.code,
            diagnostics: Vec::new(),
            compiler_output: None,
            compile_ms: started.elapsed().as_millis() as u64,
            optimization,
        },
        Ok(output) => {
            let stderr = String::from_utf8_lossy(&output.stderr);
            let stdout = String::from_utf8_lossy(&output.stdout);
            let combined = format!("{stdout}{stderr}");
            let truncated: String = combined.chars().take(4000).collect();
            NativeBuildResult {
                ok: false,
                executable_path: None,
                source_path: Some(source_path.to_string_lossy().to_string()),
                rust_source: generated.code,
                diagnostics: vec![build_error(
                    "The Rust compiler couldn't finish building the native app. The generated source is shown so you can inspect it; try rebuilding or simplify the program.",
                    "کامپایلر Rust نتوانست ساخت برنامهٔ بومی را تمام کند. کد تولیدشده برای بررسی نمایش داده شده است؛ دوباره بسازید یا برنامه را ساده‌تر کنید.",
                    "Make sure Rust (rustc) is installed and available in PATH on this PC.",
                    "مطمئن شوید Rust (rustc) روی این رایانه نصب و در PATH در دسترس است.",
                )],
                compiler_output: Some(truncated),
                compile_ms: started.elapsed().as_millis() as u64,
                optimization,
            }
        }
        Err(error) => NativeBuildResult {
            ok: false,
            executable_path: None,
            source_path: Some(source_path.to_string_lossy().to_string()),
            rust_source: generated.code,
            diagnostics: vec![build_error(
                "I couldn't start the Rust compiler (rustc). Install the Rust toolchain or add rustc to PATH, then try again.",
                "نتوانستم کامپایلر Rust (rustc) را اجرا کنم. جعبه‌ابزار Rust را نصب کنید یا rustc را به PATH اضافه کنید و دوباره تلاش کنید.",
                &format!("rustc error: {error}"),
                "نصب Rust را بررسی کنید.",
            )],
            compiler_output: Some(error.to_string()),
            compile_ms: started.elapsed().as_millis() as u64,
            optimization,
        },
    }
}

const WASM_EXPORT_WRAPPER: &str = r#"
static mut RESULT_PTR: *const u8 = std::ptr::null();
static mut RESULT_LEN: usize = 0;

fn set_result(bytes: &[u8]) {
    let mut boxed = bytes.to_vec().into_boxed_slice();
    let pointer = boxed.as_mut_ptr();
    let length = boxed.len();
    std::mem::forget(boxed);
    unsafe {
        RESULT_PTR = pointer;
        RESULT_LEN = length;
    }
}

#[no_mangle]
pub extern "C" fn syntaxia_run() -> i32 {
    match run() {
        Ok(lines) => {
            let mut text = lines.join("\n");
            if !text.is_empty() {
                text.push('\n');
            }
            set_result(text.as_bytes());
            0
        }
        Err(error) => {
            set_result(error.as_bytes());
            1
        }
    }
}

#[no_mangle]
pub extern "C" fn syntaxia_result_ptr() -> *const u8 {
    unsafe { RESULT_PTR }
}

#[no_mangle]
pub extern "C" fn syntaxia_result_len() -> usize {
    unsafe { RESULT_LEN }
}
"#;

/// Compile a Syntaxia program to a WebAssembly module (wasm32-unknown-unknown).
/// Requires the wasm32-unknown-unknown rustup target to be installed.
/// Compile a program to a WebAssembly module (wasm32-unknown-unknown).
///
/// requires: language IR, source, writable output dir, wasm32 target installed.
/// ensures: module path + honest byte size on success, or named diagnostics;
/// never reports an empty/partial module as success.
pub fn build_wasm(
    language: &LanguageDefinition,
    source: &str,
    output_dir: &Path,
) -> WasmBuildResult {
    let started = Instant::now();
    let generated = generate_wasm_rust(language, source);
    if !generated.ok {
        return WasmBuildResult {
            ok: false,
            wasm_path: None,
            source_path: None,
            rust_source: generated.code,
            diagnostics: generated.diagnostics,
            compiler_output: None,
            compile_ms: started.elapsed().as_millis() as u64,
            wasm_bytes: 0,
        };
    }
    if fs::create_dir_all(output_dir).is_err() {
        return WasmBuildResult {
            ok: false,
            wasm_path: None,
            source_path: None,
            rust_source: generated.code,
            diagnostics: vec![build_error(
                "We couldn't create the web export folder. Check free disk space and try again.",
                "نتوانستیم پوشهٔ خروجی وب را بسازیم. فضای خالی دیسک را بررسی کنید و دوباره تلاش کنید.",
                "The export folder is inside the app data directory.",
                "پوشهٔ خروجی داخل داده‌های برنامه است.",
            )],
            compiler_output: None,
            compile_ms: started.elapsed().as_millis() as u64,
            wasm_bytes: 0,
        };
    }
    let source_path = output_dir.join("program.rs");
    let wasm_path = output_dir.join("program.wasm");
    if fs::write(&source_path, &generated.code).is_err() {
        return WasmBuildResult {
            ok: false,
            wasm_path: None,
            source_path: None,
            rust_source: generated.code,
            diagnostics: vec![build_error(
                "We couldn't save the generated Rust file for the web build.",
                "نتوانستیم فایل Rust تولیدشده برای ساخت وب را ذخیره کنیم.",
                "The export folder must be writable.",
                "پوشهٔ خروجی باید قابل نوشتن باشد.",
            )],
            compiler_output: None,
            compile_ms: started.elapsed().as_millis() as u64,
            wasm_bytes: 0,
        };
    }
    let mut command = Command::new("rustc");
    command.arg("--edition=2021");
    command.arg("--crate-name").arg("syntaxia_program");
    command.arg("--crate-type=cdylib");
    command.arg("--target").arg("wasm32-unknown-unknown");
    command.arg("-C").arg("opt-level=z");
    command.arg("-C").arg("panic=abort");
    command.arg("-C").arg("codegen-units=1");
    command.arg("-C").arg("strip=symbols");
    command.arg("-C").arg("lto=fat");
    command.arg("-o").arg(&wasm_path);
    command.arg(&source_path);
    match command.output() {
        Ok(output) if output.status.success() => {
            let wasm_bytes = fs::metadata(&wasm_path).map(|m| m.len() as usize).unwrap_or(0);
            WasmBuildResult {
                ok: true,
                wasm_path: Some(wasm_path.to_string_lossy().to_string()),
                source_path: Some(source_path.to_string_lossy().to_string()),
                rust_source: generated.code,
                diagnostics: Vec::new(),
                compiler_output: None,
                compile_ms: started.elapsed().as_millis() as u64,
                wasm_bytes,
            }
        }
        Ok(output) => {
            let combined = format!(
                "{}{}",
                String::from_utf8_lossy(&output.stdout),
                String::from_utf8_lossy(&output.stderr)
            );
            WasmBuildResult {
                ok: false,
                wasm_path: None,
                source_path: Some(source_path.to_string_lossy().to_string()),
                rust_source: generated.code,
                diagnostics: vec![build_error(
                    "The Rust compiler couldn't build the WebAssembly module. Make sure the wasm32-unknown-unknown target is installed with “rustup target add wasm32-unknown-unknown”.",
                    "کامپایلر Rust نتوانست ماژول WebAssembly را بسازد. مطمئن شوید هدف wasm32-unknown-unknown با «rustup target add wasm32-unknown-unknown» نصب شده است.",
                    "Install the target and try the web export again.",
                    "هدف را نصب کنید و دوباره خروجی وب را بسازید.",
                )],
                compiler_output: Some(combined.chars().take(4000).collect()),
                compile_ms: started.elapsed().as_millis() as u64,
                wasm_bytes: 0,
            }
        }
        Err(error) => WasmBuildResult {
            ok: false,
            wasm_path: None,
            source_path: Some(source_path.to_string_lossy().to_string()),
            rust_source: generated.code,
            diagnostics: vec![build_error(
                "I couldn't start the Rust compiler (rustc) for the web export. Install the Rust toolchain and wasm32-unknown-unknown target, then try again.",
                "نتوانستم کامپایلر Rust (rustc) را برای خروجی وب اجرا کنم. جعبه‌ابزار Rust و هدف wasm32-unknown-unknown را نصب کنید و دوباره تلاش کنید.",
                &format!("rustc error: {error}"),
                "نصب Rust و هدف wasm را بررسی کنید.",
            )],
            compiler_output: Some(error.to_string()),
            compile_ms: started.elapsed().as_millis() as u64,
            wasm_bytes: 0,
        },
    }
}

fn base64_encode(bytes: &[u8]) -> String {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity(bytes.len().div_ceil(3) * 4);
    for chunk in bytes.chunks(3) {
        let b0 = chunk[0] as u32;
        let b1 = if chunk.len() > 1 { chunk[1] as u32 } else { 0 };
        let b2 = if chunk.len() > 2 { chunk[2] as u32 } else { 0 };
        let combined = (b0 << 16) | (b1 << 8) | b2;
        out.push(TABLE[((combined >> 18) & 63) as usize] as char);
        out.push(TABLE[((combined >> 12) & 63) as usize] as char);
        out.push(if chunk.len() > 1 {
            TABLE[((combined >> 6) & 63) as usize] as char
        } else {
            '='
        });
        out.push(if chunk.len() > 2 {
            TABLE[(combined & 63) as usize] as char
        } else {
            '='
        });
    }
    out
}

fn html_escape(value: &str) -> String {
    value
        .replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&#39;")
}

/// Build the WebAssembly module and write a single-file, offline embeddable
/// widget (`widget.html`) with the wasm embedded as base64. No network needed.
pub fn export_web(
    language: &LanguageDefinition,
    source: &str,
    output_dir: &Path,
) -> WebExportResult {
    let wasm = build_wasm(language, source, output_dir);
    if !wasm.ok {
        return WebExportResult {
            ok: false,
            widget_path: None,
            wasm_path: None,
            source_path: wasm.source_path,
            wasm_bytes: 0,
            diagnostics: wasm.diagnostics,
            compiler_output: wasm.compiler_output,
            compile_ms: wasm.compile_ms,
        };
    }
    let wasm_path = wasm.wasm_path.clone().unwrap_or_default();
    let bytes = match fs::read(&wasm_path) {
        Ok(bytes) => bytes,
        Err(_) => {
            return WebExportResult {
                ok: false,
                widget_path: None,
                wasm_path: None,
                source_path: wasm.source_path,
                wasm_bytes: 0,
                diagnostics: vec![build_error(
                    "The WebAssembly file was built but couldn't be read for the widget.",
                    "فایل WebAssembly ساخته شد اما برای ویجت خوانده نشد.",
                    "Check read permissions on the export folder.",
                    "دسترسی خواندن پوشهٔ خروجی را بررسی کنید.",
                )],
                compiler_output: None,
                compile_ms: wasm.compile_ms,
            };
        }
    };
    let encoded = base64_encode(&bytes);
    let title = html_escape(&language.name);
    let source_html = html_escape(source);
    let dir = if language.keyword_language == syntaxia_ir::KeywordLanguage::Fa {
        "rtl"
    } else {
        "ltr"
    };
    let html = format!(
        r#"<!doctype html>
<html lang="en" dir="{dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} — Syntaxia Studio widget</title>
<style>
:root {{ color-scheme: light; }}
body {{ margin: 0; padding: 20px; background: #FFFDF7; color: #2B2620; font-family: Inter, Vazirmatn, system-ui, sans-serif; }}
.card {{ max-width: 760px; margin: 0 auto; background: #fff; border: 1.5px solid #EADFC0; border-radius: 20px; padding: 20px; box-shadow: 0 18px 48px rgba(139,101,8,.14); }}
h1 {{ margin: 0 0 4px; font-size: 1.4rem; }}
p.lead {{ margin: 0 0 14px; color: #5B5147; font-size: .9rem; }}
pre {{ margin: 0 0 12px; padding: 12px; border-radius: 14px; background: #1d1814; color: #F5EBDA; font-family: 'JetBrains Mono', monospace; font-size: .8rem; overflow: auto; white-space: pre; direction: ltr; text-align: left; }}
button {{ display: inline-flex; align-items: center; gap: 8px; min-height: 42px; padding: 10px 18px; border-radius: 999px; border: 2px solid #D4A017; background: linear-gradient(180deg,#F7D566,#F2C94C); color: #2B2620; font-weight: 700; font-size: .9rem; cursor: pointer; }}
button:focus-visible {{ outline: 3px solid #2B2620; outline-offset: 2px; }}
#output {{ margin-top: 12px; min-height: 60px; }}
#output.error {{ color: #B83232; }}
</style>
</head>
<body>
<div class="card">
  <h1>{title}</h1>
  <p class="lead">Made with Syntaxia Studio · Run / اجرا</p>
  <pre aria-label="Program source">{source_html}</pre>
  <button id="run" type="button">▶ Run / اجرا</button>
  <pre id="output" aria-live="polite">Press Run to start · برای شروع اجرا را بزنید</pre>
</div>
<script>
(function () {{
  const WASM_BASE64 = "{encoded}";
  const output = document.getElementById('output');
  const button = document.getElementById('run');
  function bytesFromBase64(text) {{
    const binary = atob(text);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }}
  async function run() {{
    button.disabled = true;
    output.classList.remove('error');
    output.textContent = 'Running… / در حال اجرا…';
    try {{
      const {{ instance }} = await WebAssembly.instantiate(bytesFromBase64(WASM_BASE64), {{}});
      const exports = instance.exports;
      const status = exports.syntaxia_run();
      const pointer = exports.syntaxia_result_ptr();
      const length = exports.syntaxia_result_len();
      const memory = new Uint8Array(exports.memory.buffer, pointer, length);
      const text = new TextDecoder().decode(memory);
      if (status === 0) {{
        output.classList.remove('error');
        output.textContent = text.length > 0 ? text : '(no output)';
      }} else {{
        output.classList.add('error');
        output.textContent = 'Runtime error:\n' + text;
      }}
    }} catch (error) {{
      output.classList.add('error');
      output.textContent = 'Could not run the widget: ' + (error && error.message ? error.message : String(error));
    }} finally {{
      button.disabled = false;
    }}
  }}
  button.addEventListener('click', run);
}})();
</script>
</body>
</html>
"#
    );
    let widget_path = output_dir.join("widget.html");
    if fs::write(&widget_path, html).is_err() {
        return WebExportResult {
            ok: false,
            widget_path: None,
            wasm_path: Some(wasm_path),
            source_path: wasm.source_path,
            wasm_bytes: bytes.len(),
            diagnostics: vec![build_error(
                "We couldn't save the web widget file. Check free disk space and try again.",
                "نتوانستیم فایل ویجت وب را ذخیره کنیم. فضای خالی دیسک را بررسی کنید و دوباره تلاش کنید.",
                "The export folder must be writable.",
                "پوشهٔ خروجی باید قابل نوشتن باشد.",
            )],
            compiler_output: None,
            compile_ms: wasm.compile_ms,
        };
    }
    WebExportResult {
        ok: true,
        widget_path: Some(widget_path.to_string_lossy().to_string()),
        wasm_path: Some(wasm_path),
        source_path: wasm.source_path,
        wasm_bytes: bytes.len(),
        diagnostics: Vec::new(),
        compiler_output: None,
        compile_ms: wasm.compile_ms,
    }
}
