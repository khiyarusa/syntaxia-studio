//! Unboxed native fast path for purely numeric programs.
//!
//! Programs that only use numbers, `+ - *`, numeric comparisons, boolean
//! `and`/`or`/`not`, `let`/assignment, `print`, `if`, `while` and top-level
//! numeric functions (with every path returning a number) are transpiled to
//! direct `f64` Rust with no `Value` boxing or `Result` checks. Anything else
//! falls back to the general dynamic runtime, so semantics (including error
//! diagnostics and strings) stay exact.

use std::collections::{BTreeMap, BTreeSet};

use syntaxia_compiler::{Expr, Statement};
use syntaxia_ir::LanguageDefinition;

#[derive(Clone, Copy, PartialEq, Eq)]
enum ExprKind {
    Number,
    Boolean,
}

struct FastProgram {
    functions: BTreeMap<String, Vec<String>>,
    globals: BTreeSet<String>,
    variable_names: BTreeSet<String>,
}

fn decode_sanitized(text: &str) -> (String, String) {
    let mut hex = String::new();
    for ch in text.chars() {
        hex.push_str(&format!("{:x}_", ch as u32));
    }
    (hex, String::new())
}

fn ident(prefix: &str, name: &str) -> String {
    let (hex, _) = decode_sanitized(name);
    format!("{prefix}_{hex}")
}

fn valid_ident(prefix: &str, name: &str) -> String {
    // ASCII names keep readable identifiers; others use deterministic unicode
    // escapes so generated names never collide.
    if name
        .chars()
        .next()
        .is_some_and(|ch| ch.is_ascii_alphabetic() || ch == '_')
        && name
            .chars()
            .all(|ch| ch.is_ascii_alphanumeric() || ch == '_')
    {
        format!("{prefix}{name}")
    } else {
        ident(prefix, name)
    }
}

impl FastProgram {
    fn check_expr(&self, expr: &Expr, vars: &BTreeSet<String>) -> Option<ExprKind> {
        match expr {
            Expr::Number { .. } => Some(ExprKind::Number),
            Expr::Boolean { .. } => Some(ExprKind::Boolean),
            Expr::Identifier { name } => {
                if vars.contains(name) {
                    Some(ExprKind::Number)
                } else {
                    None
                }
            }
            Expr::Unary { op, operand } => {
                let kind = self.check_expr(operand, vars)?;
                match (op.as_str(), kind) {
                    ("-", ExprKind::Number) => Some(ExprKind::Number),
                    ("not", ExprKind::Boolean) => Some(ExprKind::Boolean),
                    _ => None,
                }
            }
            Expr::Binary { op, left, right } => {
                if op == "and" || op == "or" {
                    if self.check_expr(left, vars)? == ExprKind::Boolean
                        && self.check_expr(right, vars)? == ExprKind::Boolean
                    {
                        Some(ExprKind::Boolean)
                    } else {
                        None
                    }
                } else if matches!(op.as_str(), "+" | "-" | "*") {
                    if self.check_expr(left, vars)? == ExprKind::Number
                        && self.check_expr(right, vars)? == ExprKind::Number
                    {
                        Some(ExprKind::Number)
                    } else {
                        None
                    }
                } else if matches!(op.as_str(), "<" | "<=" | ">" | ">=" | "==" | "!=") {
                    if self.check_expr(left, vars)? == ExprKind::Number
                        && self.check_expr(right, vars)? == ExprKind::Number
                    {
                        Some(ExprKind::Boolean)
                    } else {
                        None
                    }
                } else {
                    None
                }
            }
            Expr::Call { callee, args } => {
                let params = self.functions.get(callee)?;
                if params.len() != args.len() {
                    return None;
                }
                for arg in args {
                    if self.check_expr(arg, vars)? != ExprKind::Number {
                        return None;
                    }
                }
                Some(ExprKind::Number)
            }
            _ => None,
        }
    }

    fn check_statements(
        &self,
        statements: &[Statement],
        vars: &BTreeSet<String>,
        in_function: bool,
    ) -> Option<()> {
        for statement in statements {
            match statement {
                Statement::Let { name, value, .. } => {
                    if in_function
                        || self.variable_names.contains(name)
                        || self.functions.contains_key(name)
                        || self.globals.contains(name)
                    {
                        return None;
                    }
                    if self.check_expr(value, vars)? != ExprKind::Number {
                        return None;
                    }
                    // Declarations are only allowed at top level for the fast path.
                    if !in_function {
                        // Caller handles globals separately.
                    }
                }
                Statement::Assign { name, value, .. } => {
                    if !vars.contains(name) {
                        return None;
                    }
                    if self.check_expr(value, vars)? != ExprKind::Number {
                        return None;
                    }
                }
                Statement::IndexAssign { .. } => return None,
                Statement::Print { value, .. } => {
                    if self.check_expr(value, vars)? != ExprKind::Number {
                        return None;
                    }
                }
                Statement::If {
                    condition,
                    then_branch,
                    else_branch,
                    ..
                } => {
                    if self.check_expr(condition, vars)? != ExprKind::Boolean {
                        return None;
                    }
                    self.check_block(then_branch, vars, in_function)?;
                    self.check_block(else_branch, vars, in_function)?;
                }
                Statement::While {
                    condition, body, ..
                } => {
                    if self.check_expr(condition, vars)? != ExprKind::Boolean {
                        return None;
                    }
                    self.check_block(body, vars, in_function)?;
                }
                Statement::Return { value, .. } => {
                    if !in_function {
                        return None;
                    }
                    let value = value.as_ref()?;
                    if self.check_expr(value, vars)? != ExprKind::Number {
                        return None;
                    }
                }
                Statement::Function { .. } | Statement::Error => return None,
            }
        }
        Some(())
    }

    fn check_block(
        &self,
        statements: &[Statement],
        vars: &BTreeSet<String>,
        in_function: bool,
    ) -> Option<()> {
        if statements
            .iter()
            .any(|stmt| matches!(stmt, Statement::Let { .. }))
        {
            return None;
        }
        self.check_statements(statements, vars, in_function)
    }

    fn always_returns(statements: &[Statement]) -> bool {
        match statements.last() {
            Some(Statement::Return { .. }) => true,
            Some(Statement::If {
                then_branch,
                else_branch,
                ..
            }) => {
                !else_branch.is_empty()
                    && Self::always_returns(then_branch)
                    && Self::always_returns(else_branch)
            }
            _ => false,
        }
    }

    fn expr_code(&self, expr: &Expr) -> String {
        match expr {
            Expr::Number { value } => rust_float(*value),
            Expr::Identifier { name } => valid_ident("v_", name),
            Expr::Unary { op, operand } => match op.as_str() {
                "-" => format!("(-{})", self.expr_code(operand)),
                _ => format!("(!{})", self.expr_code(operand)),
            },
            Expr::Binary { op, left, right } => {
                let l = self.expr_code(left);
                let r = self.expr_code(right);
                match op.as_str() {
                    "and" => format!("({l} && {r})"),
                    "or" => format!("({l} || {r})"),
                    "+" | "-" | "*" | "<" | "<=" | ">" | ">=" | "==" | "!=" => {
                        format!("({l} {op} {r})")
                    }
                    _ => "0.0".to_string(),
                }
            }
            Expr::Call { callee, args } => {
                let rendered: Vec<String> = args.iter().map(|arg| self.expr_code(arg)).collect();
                format!("{}({})", valid_ident("f_", callee), rendered.join(", "))
            }
            Expr::Boolean { value } => value.to_string(),
            _ => "0.0".to_string(),
        }
    }

    fn cond_code(&self, expr: &Expr) -> String {
        match expr {
            Expr::Boolean { value } => value.to_string(),
            Expr::Unary { op, operand } if op == "not" => {
                format!("(!{})", self.cond_code(operand))
            }
            Expr::Binary { op, left, right } if op == "and" => {
                format!("({} && {})", self.cond_code(left), self.cond_code(right))
            }
            Expr::Binary { op, left, right } if op == "or" => {
                format!("({} || {})", self.cond_code(left), self.cond_code(right))
            }
            Expr::Binary { op, left, right } => {
                format!("({} {op} {})", self.expr_code(left), self.expr_code(right))
            }
            _ => self.expr_code(expr),
        }
    }

    fn statement_code(&self, statement: &Statement, indent: usize) -> String {
        let pad = "    ".repeat(indent);
        match statement {
            Statement::Let { name, value, .. } => {
                format!(
                    "{pad}let mut {}: f64 = {};\n",
                    valid_ident("v_", name),
                    self.expr_code(value)
                )
            }
            Statement::Assign { name, value, .. } => {
                format!(
                    "{pad}{} = {};\n",
                    valid_ident("v_", name),
                    self.expr_code(value)
                )
            }
            Statement::Print { value, .. } => {
                format!(
                    "{pad}println!(\"{{}}\", format_number({}));\n",
                    self.expr_code(value)
                )
            }
            Statement::If {
                condition,
                then_branch,
                else_branch,
                ..
            } => {
                let mut out = format!("{pad}if {} {{\n", self.cond_code(condition));
                for item in then_branch {
                    out.push_str(&self.statement_code(item, indent + 1));
                }
                if else_branch.is_empty() {
                    out.push_str(&format!("{pad}}}\n"));
                } else {
                    out.push_str(&format!("{pad}}} else {{\n"));
                    for item in else_branch {
                        out.push_str(&self.statement_code(item, indent + 1));
                    }
                    out.push_str(&format!("{pad}}}\n"));
                }
                out
            }
            Statement::While {
                condition, body, ..
            } => {
                let mut out = format!("{pad}while {} {{\n", self.cond_code(condition));
                for item in body {
                    out.push_str(&self.statement_code(item, indent + 1));
                }
                out.push_str(&format!("{pad}}}\n"));
                out
            }
            Statement::Return { value, .. } => format!(
                "{pad}return {};\n",
                value
                    .as_ref()
                    .map(|item| self.expr_code(item))
                    .unwrap_or_else(|| "0.0".to_string())
            ),
            _ => String::new(),
        }
    }
}

fn rust_float(value: f64) -> String {
    let mut text = format!("{value:?}");
    if !text.contains('.') && !text.contains('e') && !text.contains('E') {
        text.push_str(".0");
    }
    format!("{text}f64")
}

/// Try to generate the unboxed numeric fast path. Returns None when the
/// program uses any feature outside the pure numeric subset (strings, lists,
/// maps, builtins, division/modulo, nested lets, etc.).
pub(crate) fn generate(
    language: &LanguageDefinition,
    statements: &[Statement],
    runtime_template: &str,
) -> Option<String> {
    let mut functions: BTreeMap<String, Vec<String>> = BTreeMap::new();
    let mut function_order: Vec<&Statement> = Vec::new();
    let mut variable_names: BTreeSet<String> = BTreeSet::new();

    for statement in statements {
        if let Statement::Function {
            name,
            params,
            line,
            column,
            ..
        } = statement
        {
            let _ = (line, column);
            if functions.contains_key(name) || variable_names.contains(name) {
                return None;
            }
            if params.iter().any(|param| variable_names.contains(param)) {
                return None;
            }
            let mut seen = BTreeSet::new();
            for param in params {
                if !seen.insert(param.clone()) {
                    return None;
                }
                variable_names.insert(param.clone());
            }
            functions.insert(name.clone(), params.clone());
            function_order.push(statement);
        } else if let Statement::Let { name, .. } = statement {
            if variable_names.contains(name) || functions.contains_key(name) {
                return None;
            }
            variable_names.insert(name.clone());
        }
    }

    let mut program = FastProgram {
        functions,
        globals: BTreeSet::new(),
        variable_names,
    };

    // Validate functions.
    for statement in &function_order {
        let Statement::Function {
            name, params, body, ..
        } = statement
        else {
            return None;
        };
        let vars: BTreeSet<String> = params.iter().cloned().collect();
        program.check_statements(body, &vars, true)?;
        if !FastProgram::always_returns(body) {
            return None;
        }
        if program.functions.get(name).map(|p| p.len()) != Some(params.len()) {
            return None;
        }
    }

    // Validate top-level main statements (skip function declarations).
    let main_statements: Vec<&Statement> = statements
        .iter()
        .filter(|statement| !matches!(statement, Statement::Function { .. }))
        .collect();
    if main_statements.is_empty() {
        return None;
    }
    let mut vars: BTreeSet<String> = BTreeSet::new();
    // Pre-collect top-level lets? Sequential check handles declarations; but
    // `check_statements` expects globals known for repeated validation; walk here
    // and add names in order.
    program.globals = BTreeSet::new();
    for statement in &main_statements {
        match statement {
            Statement::Let { name, value, .. } => {
                if vars.contains(name) {
                    return None;
                }
                if program.check_expr(value, &vars)? != ExprKind::Number {
                    return None;
                }
                vars.insert((*name).clone());
                program.globals.insert((*name).clone());
            }
            Statement::Assign { name, value, .. } => {
                if !vars.contains(name) {
                    return None;
                }
                if program.check_expr(value, &vars)? != ExprKind::Number {
                    return None;
                }
            }
            Statement::Print { value, .. } => {
                if program.check_expr(value, &vars)? != ExprKind::Number {
                    return None;
                }
            }
            Statement::If {
                condition,
                then_branch,
                else_branch,
                ..
            } => {
                if program.check_expr(condition, &vars)? != ExprKind::Boolean {
                    return None;
                }
                program.check_block(then_branch, &vars, false)?;
                program.check_block(else_branch, &vars, false)?;
            }
            Statement::While {
                condition, body, ..
            } => {
                if program.check_expr(condition, &vars)? != ExprKind::Boolean {
                    return None;
                }
                program.check_block(body, &vars, false)?;
            }
            Statement::Function { .. }
            | Statement::IndexAssign { .. }
            | Statement::Return { .. }
            | Statement::Error => return None,
        }
    }

    let mut output = String::new();
    output.push_str(&format!(
        "// Generated by Syntaxia Studio from language \"{}\" (IR v{}). Do not edit by hand.\n",
        language.name, language.ir_version
    ));
    output.push_str("// Fast numeric path: unboxed f64 code for pure numeric programs.\n");
    output.push_str(runtime_template);
    output.push_str("\n// ---- Generated numeric program ----\n");

    for statement in &function_order {
        let Statement::Function {
            name, params, body, ..
        } = statement
        else {
            continue;
        };
        let args: Vec<String> = params
            .iter()
            .map(|param| format!("mut {}: f64", valid_ident("v_", param)))
            .collect();
        output.push_str(&format!(
            "fn {}({}) -> f64 {{\n",
            valid_ident("f_", name),
            args.join(", ")
        ));
        for item in body {
            output.push_str(&program.statement_code(item, 1));
        }
        output.push_str("}\n\n");
    }

    output.push_str("fn main() {\n");
    for statement in &main_statements {
        output.push_str(&program.statement_code(statement, 1));
    }
    output.push_str("}\n");
    Some(output.replace("\r\n", "\n"))
}
