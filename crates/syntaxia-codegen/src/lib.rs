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
    let mut generator = Generator::new(language);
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
}

impl<'a> Generator<'a> {
    fn new(language: &'a LanguageDefinition) -> Self {
        Self {
            language,
            diagnostics: Vec::new(),
            functions: HashMap::new(),
            used_idents: HashSet::new(),
            variables: HashMap::new(),
            scopes: Vec::new(),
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
        output.push_str("fn run() -> Result<(), String> {\n");
        output.push_str(&body);
        output.push_str("    Ok(())\n}\n\n");
        output.push_str("fn main() {\n");
        output.push_str("    if let Err(error) = run() {\n");
        output.push_str("        eprintln!(\"Runtime error: {error}\");\n");
        output.push_str("        std::process::exit(1);\n");
        output.push_str("    }\n");
        output.push_str("}\n");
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
            Statement::Print {
                value,
                line,
                column,
            } => {
                let expr = self.translate_expr(value, *line, *column);
                format!("{pad}println!(\"{{}}\", display_value(&({expr}), false));\n")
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

    fn translate_call(
        &mut self,
        callee: &str,
        args: &[Expr],
        line: usize,
        column: usize,
    ) -> String {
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
                format!("The “{callee}” helper isn't available in native builds yet. File and network packs arrive with the stdlib stages."),
                format!("تابع «{callee}» هنوز در ساخت بومی در دسترس نیست. بسته‌های فایل و شبکه در مرحله‌های کتابخانهٔ استاندارد می‌آیند."),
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
            return format!("{}({})?", info.rust_name, arg_codes.join(", "));
        }
        self.diag(
            "E8003",
            line,
            column,
            format!("I couldn't find a function called “{callee}”. Check the spelling or declare it at the top level."),
            format!("تابعی به نام «{callee}» پیدا نکردم. املا را بررسی کنید یا آن را در سطح بالا تعریف کنید."),
            Some(("Native builds support top-level functions and the len helper.", "ساخت بومی از تابع‌های سطح بالا و تابع کمکی len پشتیبانی می‌کند.")),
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
