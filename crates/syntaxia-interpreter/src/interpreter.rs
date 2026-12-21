//! Tree-walking interpreter with a recorded trace for step debugging and
//! time-travel teaching. All host access goes through the `Host` sandbox.

use std::collections::{BTreeMap, HashMap};

use serde::{Deserialize, Serialize};
use syntaxia_compiler::{parse_program, Expr, Statement};
use syntaxia_ir::{LanguageDefinition, LocalizedText};

use crate::host::{DefaultHost, Host, HostError, Permission, Permissions};

pub const DEFAULT_MAX_STEPS: usize = 5_000;
const MAX_CALL_DEPTH: usize = 100;

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RuntimeDiagnostic {
    pub code: String,
    pub line: usize,
    pub column: usize,
    pub message: LocalizedText,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub hint: Option<LocalizedText>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub permission: Option<String>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TraceStep {
    pub step: usize,
    pub kind: String,
    pub line: usize,
    pub column: usize,
    pub variables: BTreeMap<String, String>,
    #[serde(rename = "outputCount")]
    pub output_count: usize,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RunResult {
    pub ok: bool,
    pub output: Vec<String>,
    pub variables: BTreeMap<String, String>,
    pub steps: Vec<TraceStep>,
    pub diagnostics: Vec<RuntimeDiagnostic>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct RunOptions {
    pub permissions: Permissions,
    pub max_steps: usize,
}

impl Default for RunOptions {
    fn default() -> Self {
        Self {
            permissions: Permissions::default(),
            max_steps: DEFAULT_MAX_STEPS,
        }
    }
}

pub fn run_program(language: &LanguageDefinition, source: &str, options: RunOptions) -> RunResult {
    let mut host = DefaultHost::new(options.permissions);
    run_program_with_host(language, source, options, &mut host)
}

pub fn run_program_with_host(
    language: &LanguageDefinition,
    source: &str,
    options: RunOptions,
    host: &mut dyn Host,
) -> RunResult {
    let parsed = parse_program(language, source);
    if !parsed.diagnostics.is_empty() {
        return RunResult {
            ok: false,
            output: Vec::new(),
            variables: BTreeMap::new(),
            steps: Vec::new(),
            diagnostics: parsed
                .diagnostics
                .iter()
                .map(|diagnostic| RuntimeDiagnostic {
                    code: diagnostic.code.clone(),
                    line: diagnostic.line,
                    column: diagnostic.column,
                    message: diagnostic.message.clone(),
                    hint: diagnostic.hint.clone(),
                    permission: None,
                })
                .collect(),
        };
    }

    let max_steps = if options.max_steps == 0 {
        DEFAULT_MAX_STEPS
    } else {
        options.max_steps
    };
    let mut interpreter = Interpreter {
        language,
        host,
        max_steps,
        scopes: vec![HashMap::new()],
        output: Vec::new(),
        steps: Vec::new(),
        step_count: 0,
        current_line: 1,
        current_column: 1,
        call_depth: 0,
    };
    let outcome = interpreter.execute_block(&parsed.program.statements);
    let variables = interpreter.snapshot_variables();
    let diagnostics = match outcome {
        Ok(_) => Vec::new(),
        Err(diagnostic) => vec![diagnostic],
    };
    RunResult {
        ok: diagnostics.is_empty(),
        output: interpreter.output,
        variables,
        steps: interpreter.steps,
        diagnostics,
    }
}

#[derive(Clone, Debug)]
struct FunctionValue {
    name: String,
    params: Vec<String>,
    body: Vec<Statement>,
}

#[derive(Clone, Debug)]
enum Value {
    Number(f64),
    String(String),
    Boolean(bool),
    List(Vec<Value>),
    Map(BTreeMap<String, Value>),
    Function(FunctionValue),
    Struct {
        type_name: String,
        fields: BTreeMap<String, Value>,
    },
    Enum {
        type_name: String,
        variant: String,
    },
    Null,
}

impl Value {
    fn display(&self, nested: bool) -> String {
        match self {
            Value::Number(number) => format_number(*number),
            Value::String(text) => {
                if nested {
                    quote_string(text)
                } else {
                    text.clone()
                }
            }
            Value::Boolean(value) => {
                if *value {
                    "true".to_string()
                } else {
                    "false".to_string()
                }
            }
            Value::List(items) => {
                let parts: Vec<String> = items.iter().map(|item| item.display(true)).collect();
                format!("[{}]", parts.join(", "))
            }
            Value::Map(map) => {
                let parts: Vec<String> = map
                    .iter()
                    .map(|(key, value)| format!("{}: {}", quote_string(key), value.display(true)))
                    .collect();
                format!("{{{}}}", parts.join(", "))
            }
            Value::Function(function) => format!("<function {}>", function.name),
            Value::Struct { type_name, fields } => {
                let parts: Vec<String> = fields
                    .iter()
                    .map(|(key, value)| format!("{key}: {}", value.display(true)))
                    .collect();
                format!("{type_name} {{ {} }}", parts.join(", "))
            }
            Value::Enum { type_name, variant } => format!("{type_name}.{variant}"),
            Value::Null => "null".to_string(),
        }
    }

    fn truthy(&self) -> bool {
        match self {
            Value::Number(number) => *number != 0.0 && !number.is_nan(),
            Value::String(text) => !text.is_empty(),
            Value::Boolean(value) => *value,
            Value::List(items) => !items.is_empty(),
            Value::Map(map) => !map.is_empty(),
            Value::Function(_) | Value::Struct { .. } | Value::Enum { .. } => true,
            Value::Null => false,
        }
    }

    fn type_name(&self) -> &'static str {
        match self {
            Value::Number(_) => "number",
            Value::String(_) => "text",
            Value::Boolean(_) => "boolean",
            Value::List(_) => "list",
            Value::Map(_) => "map",
            Value::Function(_) => "function",
            Value::Struct { .. } => "struct",
            Value::Enum { .. } => "enum",
            Value::Null => "nothing",
        }
    }
}

fn format_number(value: f64) -> String {
    if value == 0.0 {
        "0".to_string()
    } else {
        value.to_string()
    }
}

fn quote_string(text: &str) -> String {
    let escaped = text
        .replace('\\', "\\\\")
        .replace('"', "\\\"")
        .replace('\n', "\\n")
        .replace('\r', "\\r")
        .replace('\t', "\\t");
    format!("\"{escaped}\"")
}

fn values_equal(left: &Value, right: &Value) -> bool {
    match (left, right) {
        (Value::Number(a), Value::Number(b)) => a == b,
        (Value::String(a), Value::String(b)) => a == b,
        (Value::Boolean(a), Value::Boolean(b)) => a == b,
        (Value::Null, Value::Null) => true,
        (Value::List(a), Value::List(b)) => {
            a.len() == b.len() && a.iter().zip(b.iter()).all(|(x, y)| values_equal(x, y))
        }
        (Value::Map(a), Value::Map(b)) => {
            a.len() == b.len()
                && a.iter()
                    .all(|(key, value)| b.get(key).is_some_and(|other| values_equal(value, other)))
        }
        (Value::Function(a), Value::Function(b)) => a.name == b.name && a.params == b.params,
        (
            Value::Struct {
                type_name: a_type,
                fields: a_fields,
            },
            Value::Struct {
                type_name: b_type,
                fields: b_fields,
            },
        ) => {
            a_type == b_type
                && a_fields.len() == b_fields.len()
                && a_fields.iter().all(|(key, value)| {
                    b_fields
                        .get(key)
                        .is_some_and(|other| values_equal(value, other))
                })
        }
        (
            Value::Enum {
                type_name: a_type,
                variant: a_variant,
            },
            Value::Enum {
                type_name: b_type,
                variant: b_variant,
            },
        ) => a_type == b_type && a_variant == b_variant,
        _ => false,
    }
}

enum Flow {
    Normal,
    Return(Value),
}

struct Interpreter<'a> {
    language: &'a LanguageDefinition,
    host: &'a mut dyn Host,
    max_steps: usize,
    scopes: Vec<HashMap<String, Value>>,
    output: Vec<String>,
    steps: Vec<TraceStep>,
    step_count: usize,
    current_line: usize,
    current_column: usize,
    call_depth: usize,
}

impl<'a> Interpreter<'a> {
    #[allow(clippy::too_many_arguments)]
    fn diagnostics_for(
        &self,
        code: &str,
        line: usize,
        column: usize,
        en: String,
        fa: String,
        hint: Option<(String, String)>,
        permission: Option<&str>,
    ) -> RuntimeDiagnostic {
        RuntimeDiagnostic {
            code: code.to_string(),
            line,
            column,
            message: LocalizedText::new(en, fa),
            hint: hint.map(|(e, f)| LocalizedText::new(e, f)),
            permission: permission.map(str::to_string),
        }
    }

    fn error(
        &self,
        code: &str,
        en: String,
        fa: String,
        hint: Option<(String, String)>,
    ) -> RuntimeDiagnostic {
        self.diagnostics_for(
            code,
            self.current_line,
            self.current_column,
            en,
            fa,
            hint,
            None,
        )
    }

    fn snapshot_variables(&self) -> BTreeMap<String, String> {
        let mut snapshot = BTreeMap::new();
        for scope in &self.scopes {
            for (name, value) in scope {
                if !matches!(value, Value::Function(_)) {
                    snapshot.insert(name.clone(), value.display(false));
                }
            }
        }
        snapshot
    }

    fn define(&mut self, name: String, value: Value) {
        if let Some(scope) = self.scopes.last_mut() {
            scope.insert(name, value);
        }
    }

    fn get(&self, name: &str) -> Option<Value> {
        for scope in self.scopes.iter().rev() {
            if let Some(value) = scope.get(name) {
                return Some(value.clone());
            }
        }
        None
    }

    fn assign_existing(&mut self, name: &str, value: Value) -> bool {
        for scope in self.scopes.iter_mut().rev() {
            if scope.contains_key(name) {
                scope.insert(name.to_string(), value);
                return true;
            }
        }
        false
    }

    fn record_step(
        &mut self,
        kind: &str,
        line: usize,
        column: usize,
    ) -> Result<(), RuntimeDiagnostic> {
        if self.step_count >= self.max_steps {
            return Err(self.diagnostics_for(
                "E6008",
                line,
                column,
                format!(
                    "This program ran for {} steps, so it may be stuck in an endless loop. Check that a loop or function eventually stops.",
                    self.max_steps
                ),
                format!(
                    "این برنامه {} گام اجرا شد، پس ممکن است در یک حلقهٔ بی‌پایان گیر کرده باشد. بررسی کنید حلقه یا تابع بالاخره تمام شود.",
                    self.max_steps
                ),
                Some((
                    "Look for a condition that never becomes false.".to_string(),
                    "دنبال شرطی بگردید که هرگز نادرست نمی‌شود.".to_string(),
                )),
                None,
            ));
        }
        self.step_count += 1;
        self.steps.push(TraceStep {
            step: self.step_count,
            kind: kind.to_string(),
            line,
            column,
            variables: self.snapshot_variables(),
            output_count: self.output.len(),
        });
        Ok(())
    }

    fn execute_block(&mut self, statements: &[Statement]) -> Result<Flow, RuntimeDiagnostic> {
        for statement in statements {
            match self.execute_statement(statement)? {
                Flow::Normal => {}
                Flow::Return(value) => return Ok(Flow::Return(value)),
            }
        }
        Ok(Flow::Normal)
    }

    fn execute_statement(&mut self, statement: &Statement) -> Result<Flow, RuntimeDiagnostic> {
        match statement {
            Statement::Let {
                name,
                value,
                line,
                column,
                ..
            } => {
                self.current_line = *line;
                self.current_column = *column;
                let evaluated = self.eval_expr(value)?;
                self.define(name.clone(), evaluated);
                self.record_step("let", *line, *column)?;
                Ok(Flow::Normal)
            }
            Statement::Assign {
                name,
                value,
                line,
                column,
            } => {
                self.current_line = *line;
                self.current_column = *column;
                let evaluated = self.eval_expr(value)?;
                if !self.assign_existing(name, evaluated) {
                    return Err(self.error(
                        "E6001",
                        format!(
                            "I couldn't find the variable “{name}”. Declare it first with let."
                        ),
                        format!("متغیر «{name}» را پیدا نکردم. اول آن را با let تعریف کنید."),
                        Some((
                            "Use let before assigning to a new name.".to_string(),
                            "قبل از مقداردهی به نام جدید از let استفاده کنید.".to_string(),
                        )),
                    ));
                }
                self.record_step("assign", *line, *column)?;
                Ok(Flow::Normal)
            }
            Statement::Print {
                value,
                line,
                column,
            } => {
                self.current_line = *line;
                self.current_column = *column;
                let evaluated = self.eval_expr(value)?;
                self.output.push(evaluated.display(false));
                self.record_step("print", *line, *column)?;
                Ok(Flow::Normal)
            }
            Statement::If {
                condition,
                then_branch,
                else_branch,
                line,
                column,
            } => {
                self.current_line = *line;
                self.current_column = *column;
                let evaluated = self.eval_expr(condition)?;
                self.record_step("if", *line, *column)?;
                if evaluated.truthy() {
                    self.execute_block(then_branch)
                } else {
                    self.execute_block(else_branch)
                }
            }
            Statement::While {
                condition,
                body,
                line,
                column,
            } => {
                self.current_line = *line;
                self.current_column = *column;
                loop {
                    self.record_step("while", *line, *column)?;
                    let evaluated = self.eval_expr(condition)?;
                    if !evaluated.truthy() {
                        break;
                    }
                    match self.execute_block(body)? {
                        Flow::Normal => {}
                        Flow::Return(value) => return Ok(Flow::Return(value)),
                    }
                }
                Ok(Flow::Normal)
            }
            Statement::Function {
                name,
                params,
                body,
                line,
                column,
                ..
            } => {
                self.current_line = *line;
                self.current_column = *column;
                self.define(
                    name.clone(),
                    Value::Function(FunctionValue {
                        name: name.clone(),
                        params: params.clone(),
                        body: body.clone(),
                    }),
                );
                self.record_step("function", *line, *column)?;
                Ok(Flow::Normal)
            }
            Statement::Return {
                value,
                line,
                column,
            } => {
                self.current_line = *line;
                self.current_column = *column;
                let evaluated = match value {
                    Some(expr) => self.eval_expr(expr)?,
                    None => Value::Null,
                };
                self.record_step("return", *line, *column)?;
                Ok(Flow::Return(evaluated))
            }
            Statement::Error => Ok(Flow::Normal),
        }
    }

    fn eval_expr(&mut self, expr: &Expr) -> Result<Value, RuntimeDiagnostic> {
        match expr {
            Expr::Number { value } => Ok(Value::Number(*value)),
            Expr::String { value } => Ok(Value::String(value.clone())),
            Expr::Boolean { value } => Ok(Value::Boolean(*value)),
            Expr::Identifier { name } => self.get(name).ok_or_else(|| {
                self.error(
                    "E6001",
                    format!("I couldn't find the variable “{name}”. Declare it first with let or check the spelling."),
                    format!("متغیر «{name}» را پیدا نکردم. اول آن را با let تعریف کنید یا املا را بررسی کنید."),
                    Some((
                        "Remember that names are case-sensitive.".to_string(),
                        "به یاد داشته باشید نام‌ها به بزرگی و کوچکی حرف حساس‌اند.".to_string(),
                    )),
                )
            }),
            Expr::List { items } => {
                let mut values = Vec::with_capacity(items.len());
                for item in items {
                    values.push(self.eval_expr(item)?);
                }
                Ok(Value::List(values))
            }
            Expr::Map { entries } => {
                let mut map = BTreeMap::new();
                for entry in entries {
                    let value = self.eval_expr(&entry.value)?;
                    map.insert(entry.key.clone(), value);
                }
                Ok(Value::Map(map))
            }
            Expr::Unary { op, operand } => {
                let value = self.eval_expr(operand)?;
                match op.as_str() {
                    "-" => match value {
                        Value::Number(number) => Ok(Value::Number(-number)),
                        other => Err(self.error(
                            "E6002",
                            format!("“-” needs a number, but got {}.", other.type_name()),
                            format!("عملگر «-» به عدد نیاز دارد، اما {} دریافت شد.", other.type_name()),
                            None,
                        )),
                    },
                    "not" => Ok(Value::Boolean(!value.truthy())),
                    other => Err(self.error(
                        "E6002",
                        format!("Unknown unary operator “{other}”."),
                        format!("عملگر یکانی ناشناخته «{other}»."),
                        None,
                    )),
                }
            }
            Expr::Binary { op, left, right } => {
                if op == "and" {
                    let left_value = self.eval_expr(left)?;
                    if !left_value.truthy() {
                        return Ok(Value::Boolean(false));
                    }
                    let right_value = self.eval_expr(right)?;
                    return Ok(Value::Boolean(right_value.truthy()));
                }
                if op == "or" {
                    let left_value = self.eval_expr(left)?;
                    if left_value.truthy() {
                        return Ok(Value::Boolean(true));
                    }
                    let right_value = self.eval_expr(right)?;
                    return Ok(Value::Boolean(right_value.truthy()));
                }
                let left_value = self.eval_expr(left)?;
                let right_value = self.eval_expr(right)?;
                self.eval_binary(op, left_value, right_value)
            }
            Expr::Call { callee, args } => {
                let mut values = Vec::with_capacity(args.len());
                for arg in args {
                    values.push(self.eval_expr(arg)?);
                }
                self.call_function(callee, values)
            }
            Expr::Index { target, index } => {
                let target_value = self.eval_expr(target)?;
                let index_value = self.eval_expr(index)?;
                self.eval_index(target_value, index_value)
            }
            Expr::Null => Ok(Value::Null),
            Expr::Struct { type_name, fields } => {
                let definition = self
                    .language
                    .types
                    .structs
                    .iter()
                    .find(|item| item.name == *type_name)
                    .cloned()
                    .ok_or_else(|| {
                        self.error(
                            "E6017",
                            format!("I couldn't find a struct called “{type_name}”."),
                            format!("ساختاری به نام «{type_name}» پیدا نکردم."),
                            None,
                        )
                    })?;
                let mut values = BTreeMap::new();
                for entry in fields {
                    if !definition.fields.iter().any(|field| field.name == entry.key) {
                        return Err(self.error(
                            "E6017",
                            format!("The struct “{type_name}” has no field called “{}”.", entry.key),
                            format!("ساختار «{type_name}» فیلدی به نام «{}» ندارد.", entry.key),
                            None,
                        ));
                    }
                    if values.contains_key(&entry.key) {
                        return Err(self.error(
                            "E6017",
                            format!("The field “{}” was given more than once.", entry.key),
                            format!("فیلد «{}» بیش از یک بار مقدار گرفت.", entry.key),
                            None,
                        ));
                    }
                    let value = self.eval_expr(&entry.value)?;
                    values.insert(entry.key.clone(), value);
                }
                for field in &definition.fields {
                    if !values.contains_key(&field.name) {
                        return Err(self.error(
                            "E6017",
                            format!("The struct “{type_name}” needs a value for “{}”.", field.name),
                            format!("ساختار «{type_name}» به مقداری برای «{}» نیاز دارد.", field.name),
                            None,
                        ));
                    }
                }
                Ok(Value::Struct {
                    type_name: type_name.clone(),
                    fields: values,
                })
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
                            return Ok(Value::Enum {
                                type_name: name.clone(),
                                variant: property.clone(),
                            });
                        }
                        return Err(self.error(
                            "E6018",
                            format!("The enum “{name}” has no variant called “{property}”."),
                            format!("شمارشی «{name}» حالتی به نام «{property}» ندارد."),
                            None,
                        ));
                    }
                }
                let target_value = self.eval_expr(target)?;
                match target_value {
                    Value::Struct { fields, .. } => fields.get(property).cloned().ok_or_else(|| {
                        self.error(
                            "E6018",
                            format!("This struct has no field called “{property}”."),
                            format!("این ساختار فیلدی به نام «{property}» ندارد."),
                            None,
                        )
                    }),
                    other => Err(self.error(
                        "E6018",
                        format!(
                            "I can't read “{property}” from {}.",
                            other.type_name()
                        ),
                        format!("نمی‌توانم «{property}» را از {} بخوانم.", other.type_name()),
                        None,
                    )),
                }
            }
            Expr::Error => Ok(Value::Null),
        }
    }

    fn eval_binary(
        &mut self,
        op: &str,
        left: Value,
        right: Value,
    ) -> Result<Value, RuntimeDiagnostic> {
        match op {
            "+" => match (left, right) {
                (Value::Number(a), Value::Number(b)) => Ok(Value::Number(a + b)),
                (Value::String(a), Value::String(b)) => Ok(Value::String(format!("{a}{b}"))),
                (a, b) => Err(self.error(
                    "E6002",
                    format!(
                        "“+” needs two numbers or two text strings, but got {} and {}.",
                        a.type_name(),
                        b.type_name()
                    ),
                    format!(
                        "عملگر «+» به دو عدد یا دو رشتهٔ متنی نیاز دارد، اما {} و {} دریافت شد.",
                        a.type_name(),
                        b.type_name()
                    ),
                    None,
                )),
            },
            "-" | "*" | "/" | "%" => {
                let (a, b) = match (&left, &right) {
                    (Value::Number(a), Value::Number(b)) => (*a, *b),
                    _ => {
                        return Err(self.error(
                            "E6002",
                            format!(
                                "“{op}” needs two numbers, but got {} and {}.",
                                left.type_name(),
                                right.type_name()
                            ),
                            format!(
                                "عملگر «{op}» به دو عدد نیاز دارد، اما {} و {} دریافت شد.",
                                left.type_name(),
                                right.type_name()
                            ),
                            None,
                        ))
                    }
                };
                if (op == "/" || op == "%") && b == 0.0 {
                    return Err(self.error(
                        "E6003",
                        "Dividing by zero isn't possible. Check the number after the operator."
                            .to_string(),
                        "تقسیم بر صفر ممکن نیست. عدد بعد از عملگر را بررسی کنید.".to_string(),
                        Some((
                            "Make sure the right-hand side isn't zero.".to_string(),
                            "مطمئن شوید سمت راست صفر نیست.".to_string(),
                        )),
                    ));
                }
                let result = match op {
                    "-" => a - b,
                    "*" => a * b,
                    "/" => a / b,
                    _ => a % b,
                };
                Ok(Value::Number(result))
            }
            "==" => Ok(Value::Boolean(values_equal(&left, &right))),
            "!=" => Ok(Value::Boolean(!values_equal(&left, &right))),
            "<" | "<=" | ">" | ">=" => {
                let ordering = match (&left, &right) {
                    (Value::Number(a), Value::Number(b)) => a.partial_cmp(b),
                    (Value::String(a), Value::String(b)) => Some(a.cmp(b)),
                    _ => {
                        return Err(self.error(
                            "E6002",
                            format!(
                                "“{op}” can only compare two numbers or two text strings, but got {} and {}.",
                                left.type_name(),
                                right.type_name()
                            ),
                            format!(
                                "عملگر «{op}» فقط دو عدد یا دو رشتهٔ متنی را مقایسه می‌کند، اما {} و {} دریافت شد.",
                                left.type_name(),
                                right.type_name()
                            ),
                            None,
                        ))
                    }
                };
                let result = matches!(
                    (op, ordering),
                    ("<", Some(std::cmp::Ordering::Less))
                        | (
                            "<=",
                            Some(std::cmp::Ordering::Less | std::cmp::Ordering::Equal)
                        )
                        | (">", Some(std::cmp::Ordering::Greater))
                        | (
                            ">=",
                            Some(std::cmp::Ordering::Greater | std::cmp::Ordering::Equal)
                        )
                );
                Ok(Value::Boolean(result))
            }
            other => Err(self.error(
                "E6002",
                format!("Unknown operator “{other}”."),
                format!("عملگر ناشناخته «{other}»."),
                None,
            )),
        }
    }

    fn eval_index(&mut self, target: Value, index: Value) -> Result<Value, RuntimeDiagnostic> {
        match (target, index) {
            (Value::List(items), Value::Number(position)) => {
                let index = self.whole_index(position)?;
                if index < 0 || index as usize >= items.len() {
                    return Err(self.error(
                        "E6012",
                        format!(
                            "Index {index} is outside the list (length {}).",
                            items.len()
                        ),
                        format!("اندیس {index} بیرون از فهرست (طول {}) است.", items.len()),
                        Some((
                            "List positions start at 0 and stop at length - 1.".to_string(),
                            "جایگاه‌های فهرست از ۰ شروع می‌شوند و تا طول منهای ۱ ادامه دارند."
                                .to_string(),
                        )),
                    ));
                }
                Ok(items[index as usize].clone())
            }
            (Value::String(text), Value::Number(position)) => {
                let index = self.whole_index(position)?;
                let chars: Vec<char> = text.chars().collect();
                if index < 0 || index as usize >= chars.len() {
                    return Err(self.error(
                        "E6012",
                        format!(
                            "Index {index} is outside the text (length {}).",
                            chars.len()
                        ),
                        format!("اندیس {index} بیرون از متن (طول {}) است.", chars.len()),
                        None,
                    ));
                }
                Ok(Value::String(chars[index as usize].to_string()))
            }
            (Value::Map(map), Value::String(key)) => map.get(&key).cloned().ok_or_else(|| {
                self.error(
                    "E6014",
                    format!("The map has no key called “{key}”."),
                    format!("نگاشت کلیدی به نام «{key}» ندارد."),
                    Some((
                        "Check the spelling or add the key to the map.".to_string(),
                        "املا را بررسی کنید یا کلید را به نگاشت اضافه کنید.".to_string(),
                    )),
                )
            }),
            (Value::List(_), other) | (Value::String(_), other) => Err(self.error(
                "E6012",
                format!(
                    "List and text indexes must be whole numbers, but got {}.",
                    other.type_name()
                ),
                format!(
                    "اندیس فهرست و متن باید عدد صحیح باشد، اما {} دریافت شد.",
                    other.type_name()
                ),
                None,
            )),
            (Value::Map(_), other) => Err(self.error(
                "E6012",
                format!("Map keys must be text, but got {}.", other.type_name()),
                format!(
                    "کلید نگاشت باید متن باشد، اما {} دریافت شد.",
                    other.type_name()
                ),
                None,
            )),
            (other, _) => Err(self.error(
                "E6013",
                format!(
                    "Only lists, maps and text strings can be indexed, not {}.",
                    other.type_name()
                ),
                format!(
                    "فقط فهرست، نگاشت و رشتهٔ متنی را می‌توان اندیس‌گذاری کرد، نه {} را.",
                    other.type_name()
                ),
                None,
            )),
        }
    }

    fn whole_index(&self, position: f64) -> Result<i64, RuntimeDiagnostic> {
        if !position.is_finite() || position.fract() != 0.0 {
            return Err(self.error(
                "E6012",
                format!(
                    "List and text indexes must be whole numbers, but got {}.",
                    format_number(position)
                ),
                format!(
                    "اندیس فهرست و متن باید عدد صحیح باشد، اما {} دریافت شد.",
                    format_number(position)
                ),
                None,
            ));
        }
        Ok(position as i64)
    }

    fn call_function(&mut self, name: &str, args: Vec<Value>) -> Result<Value, RuntimeDiagnostic> {
        match self.get(name) {
            Some(Value::Function(function)) => {
                if self.call_depth >= MAX_CALL_DEPTH {
                    return Err(self.error(
                        "E6016",
                        "Too many nested function calls. Check for a function that keeps calling itself forever.".to_string(),
                        "فراخوانی‌های تودرتوی تابع بیش از حد شد. بررسی کنید تابعی بی‌پایان خودش را صدا نمی‌زند.".to_string(),
                        Some((
                            "Make sure the recursion has a stopping condition.".to_string(),
                            "مطمئن شوید بازگشت شرط توقف دارد.".to_string(),
                        )),
                    ));
                }
                if args.len() != function.params.len() {
                    return Err(self.error(
                        "E6005",
                        format!(
                            "The function “{name}” needs {} value(s), but got {}.",
                            function.params.len(),
                            args.len()
                        ),
                        format!(
                            "تابع «{name}» به {} مقدار نیاز دارد، اما {} دریافت شد.",
                            function.params.len(),
                            args.len()
                        ),
                        None,
                    ));
                }
                let saved_line = self.current_line;
                let saved_column = self.current_column;
                self.call_depth += 1;
                self.scopes.push(HashMap::new());
                for (param, arg) in function.params.iter().zip(args) {
                    self.define(param.clone(), arg);
                }
                if let Err(error) = self.record_step("call", saved_line, saved_column) {
                    self.scopes.pop();
                    self.call_depth = self.call_depth.saturating_sub(1);
                    return Err(error);
                }
                let outcome = self.execute_block(&function.body);
                self.scopes.pop();
                self.call_depth = self.call_depth.saturating_sub(1);
                self.current_line = saved_line;
                self.current_column = saved_column;
                match outcome {
                    Ok(Flow::Return(value)) => Ok(value),
                    Ok(Flow::Normal) => Ok(Value::Null),
                    Err(error) => Err(error),
                }
            }
            Some(other) => Err(self.error(
                "E6002",
                format!("“{name}” is a {}, not a function.", other.type_name()),
                format!("«{name}» یک {} است، نه تابع.", other.type_name()),
                None,
            )),
            None => self.call_builtin(name, args),
        }
    }

    fn require_feature(
        &self,
        feature: &str,
        en_name: &str,
        fa_name: &str,
    ) -> Result<(), RuntimeDiagnostic> {
        let enabled = match feature {
            "files" => self.language.features.files,
            "network" => self.language.features.network,
            _ => true,
        };
        if enabled {
            return Ok(());
        }
        Err(self.error(
            "E6009",
            format!("{en_name} are turned off in this language. Turn {feature} on in Design choices or remove this call."),
            format!("{fa_name} در این زبان خاموش‌اند. {fa_name} را در انتخاب‌های طراحی روشن کنید یا این فراخوانی را بردارید."),
            Some((
                "Design choices → Language features".to_string(),
                "انتخاب‌های طراحی → قابلیت‌های زبان".to_string(),
            )),
        ))
    }

    fn expect_string(
        &self,
        value: &Value,
        function: &str,
        what: &str,
    ) -> Result<String, RuntimeDiagnostic> {
        match value {
            Value::String(text) => Ok(text.clone()),
            other => Err(self.error(
                "E6002",
                format!(
                    "{function} needs {what} as text, but got {}.",
                    other.type_name()
                ),
                format!(
                    "{function} به {what} به‌صورت متن نیاز دارد، اما {} دریافت شد.",
                    other.type_name()
                ),
                None,
            )),
        }
    }

    fn expect_arity(
        &self,
        name: &str,
        args: &[Value],
        expected: usize,
    ) -> Result<(), RuntimeDiagnostic> {
        if args.len() == expected {
            Ok(())
        } else {
            Err(self.error(
                "E6005",
                format!("{name} needs {expected} value(s), but got {}.", args.len()),
                format!(
                    "{name} به {expected} مقدار نیاز دارد، اما {} دریافت شد.",
                    args.len()
                ),
                None,
            ))
        }
    }

    fn call_builtin(&mut self, name: &str, args: Vec<Value>) -> Result<Value, RuntimeDiagnostic> {
        match name {
            "len" => {
                self.expect_arity(name, &args, 1)?;
                match &args[0] {
                    Value::String(text) => Ok(Value::Number(text.chars().count() as f64)),
                    Value::List(items) => Ok(Value::Number(items.len() as f64)),
                    Value::Map(map) => Ok(Value::Number(map.len() as f64)),
                    other => Err(self.error(
                        "E6002",
                        format!("len works on lists, maps and text strings, not {}.", other.type_name()),
                        format!("len روی فهرست، نگاشت و رشتهٔ متنی کار می‌کند، نه {}.", other.type_name()),
                        None,
                    )),
                }
            }
            "readFile" => {
                self.require_feature("files", "Files", "فایل‌ها")?;
                self.expect_arity(name, &args, 1)?;
                let path = self.expect_string(&args[0], name, "a path")?;
                match self.host.read_file(&path) {
                    Ok(content) => Ok(Value::String(content)),
                    Err(error) => Err(self.host_error(error, Permission::FileRead)),
                }
            }
            "writeFile" => {
                self.require_feature("files", "Files", "فایل‌ها")?;
                self.expect_arity(name, &args, 2)?;
                let path = self.expect_string(&args[0], name, "a path")?;
                let content = self.expect_string(&args[1], name, "the text to save")?;
                match self.host.write_file(&path, &content) {
                    Ok(()) => Ok(Value::Boolean(true)),
                    Err(error) => Err(self.host_error(error, Permission::FileWrite)),
                }
            }
            "fetch" => {
                self.require_feature("network", "Network", "شبکه")?;
                self.expect_arity(name, &args, 1)?;
                let url = self.expect_string(&args[0], name, "a web address")?;
                match self.host.fetch(&url) {
                    Ok(text) => Ok(Value::String(text)),
                    Err(error) => Err(self.host_error(error, Permission::Network)),
                }
            }
            other => Err(self.error(
                "E6004",
                format!("I couldn't find a function called “{other}”. Check the spelling or declare it with a function block."),
                format!("تابعی به نام «{other}» پیدا نکردم. املا را بررسی کنید یا آن را با بلاک تابع تعریف کنید."),
                Some((
                    "Built-in helpers are len, readFile, writeFile and fetch.".to_string(),
                    "تابع‌های آمادهٔ داخلی عبارت‌اند از len، readFile، writeFile و fetch.".to_string(),
                )),
            )),
        }
    }

    fn host_error(&self, error: HostError, default_permission: Permission) -> RuntimeDiagnostic {
        match error {
            HostError::PermissionDenied(permission) => {
                let (en, fa) = match permission {
                    Permission::FileRead => (
                        "“readFile” needs permission to read a file from the playground sandbox."
                            .to_string(),
                        "«readFile» برای خواندن فایل از جعبهٔ شنی زمین بازی به اجازه نیاز دارد."
                            .to_string(),
                    ),
                    Permission::FileWrite => (
                        "“writeFile” needs permission to write a file in the playground sandbox."
                            .to_string(),
                        "«writeFile» برای نوشتن فایل در جعبهٔ شنی زمین بازی به اجازه نیاز دارد."
                            .to_string(),
                    ),
                    Permission::Network => (
                        "“fetch” needs permission to use the network.".to_string(),
                        "«fetch» برای استفاده از شبکه به اجازه نیاز دارد.".to_string(),
                    ),
                };
                let key = permission.key();
                self.diagnostics_for(
                    "E6010",
                    self.current_line,
                    self.current_column,
                    en,
                    fa,
                    Some((
                        "Nothing happens until you allow this request.".to_string(),
                        "تا وقتی این درخواست را اجازه ندهید اتفاقی نمی‌افتد.".to_string(),
                    )),
                    Some(key),
                )
            }
            HostError::Unavailable(permission) => {
                let (en, fa) = match permission {
                    Permission::FileRead | Permission::FileWrite => (
                        "File access is only available in the Windows app. In this preview the program stays fully sandboxed.".to_string(),
                        "دسترسی به فایل فقط در برنامهٔ ویندوز در دسترس است. در این پیش‌نمایش برنامه کاملاً در جعبهٔ شنی می‌ماند.".to_string(),
                    ),
                    Permission::Network => (
                        "Network access isn't available in the playground yet. The program stays fully sandboxed.".to_string(),
                        "دسترسی به شبکه هنوز در زمین بازی در دسترس نیست. برنامه کاملاً در جعبهٔ شنی می‌ماند.".to_string(),
                    ),
                };
                let key = permission.key();
                self.diagnostics_for(
                    "E6011",
                    self.current_line,
                    self.current_column,
                    en,
                    fa,
                    None,
                    Some(key),
                )
            }
            HostError::Failed(detail) => {
                let key = default_permission.key();
                self.diagnostics_for(
                    "E6015",
                    self.current_line,
                    self.current_column,
                    format!("The sandbox couldn't complete that request. {detail}"),
                    format!("جعبهٔ شنی نتوانست این درخواست را انجام دهد. {detail}"),
                    None,
                    Some(key),
                )
            }
        }
    }
}

pub fn current_permission_key(permission: Permission) -> &'static str {
    permission.key()
}
