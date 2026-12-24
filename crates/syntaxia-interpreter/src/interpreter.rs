//! Tree-walking interpreter with a recorded trace for step debugging and
//! time-travel teaching. All host access goes through the `Host` sandbox.

use std::collections::{BTreeMap, HashMap};

use serde::{Deserialize, Serialize};
use syntaxia_compiler::{parse_program, Expr, Statement};
use syntaxia_ir::{LanguageDefinition, LocalizedText};

use crate::host::{DefaultHost, Host, HostError, Permission, Permissions};
use crate::stdlib::{
    base64_decode_text, base64_encode_text, is_jalali_leap, round_half_away, sha256_hex,
    to_gregorian_text, to_jalali_text, StdError,
};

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
    #[serde(default, rename = "callStack")]
    pub call_stack: Vec<String>,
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

/// Run a program in the sandboxed tree-walking interpreter.
///
/// requires: language IR, untrusted source, `RunOptions` (0 max_steps means
/// default budget) and default host permissions (all denied unless granted).
/// ensures: result or plain-words bilingual runtime diagnostics; step budget
/// and call-depth guards honoured; no host access beyond granted permissions;
/// never panics.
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
        call_stack: Vec::new(),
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

fn json_escape_string(text: &str) -> String {
    let mut out = String::from("\"");
    for ch in text.chars() {
        let code = ch as u32;
        match ch {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '\u{0008}' => out.push_str("\\b"),
            '\u{000c}' => out.push_str("\\f"),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            _ if code < 0x20 => out.push_str(&format!("\\u{code:04x}")),
            _ => out.push(ch),
        }
    }
    out.push('"');
    out
}

fn json_failure(en: String, fa: String) -> StdError {
    StdError {
        code: "E6023",
        en,
        fa,
    }
}

fn json_stringify_value(value: &Value, depth: usize) -> Result<String, StdError> {
    if depth > 64 {
        return Err(json_failure(
            "toJson stopped because the value is nested too deeply.".to_string(),
            "toJson به دلیل تودرتویی بیش از حد مقدار متوقف شد.".to_string(),
        ));
    }
    match value {
        Value::Number(number) => {
            if !number.is_finite() {
                return Err(json_failure(
                    "toJson needs finite numbers; this number is not finite.".to_string(),
                    "toJson به عددهای متناهی نیاز دارد؛ این عدد متناهی نیست.".to_string(),
                ));
            }
            Ok(format_number(*number))
        }
        Value::String(text) => Ok(json_escape_string(text)),
        Value::Boolean(flag) => Ok(if *flag { "true" } else { "false" }.to_string()),
        Value::Null => Ok("null".to_string()),
        Value::List(items) => {
            let mut parts = Vec::with_capacity(items.len());
            for item in items {
                parts.push(json_stringify_value(item, depth + 1)?);
            }
            Ok(format!("[{}]", parts.join(",")))
        }
        Value::Map(map) => {
            let mut parts = Vec::with_capacity(map.len());
            for (key, item) in map {
                parts.push(format!(
                    "{}:{}",
                    json_escape_string(key),
                    json_stringify_value(item, depth + 1)?
                ));
            }
            Ok(format!("{{{}}}", parts.join(",")))
        }
        _ => Err(json_failure(
            "toJson can write numbers, text, true/false, null, lists and maps.".to_string(),
            "toJson می‌تواند عدد، متن، true/false، null، فهرست و نگاشت را بنویسد.".to_string(),
        )),
    }
}

struct JsonParser {
    chars: Vec<char>,
    index: usize,
}

impl JsonParser {
    fn fail(&self, position: usize) -> StdError {
        json_failure(
            format!(
                "fromJson couldn't read this JSON near position {}.",
                position + 1
            ),
            format!(
                "fromJson نتوانست این JSON را نزدیک جایگاه {} بخواند.",
                position + 1
            ),
        )
    }

    fn skip_whitespace(&mut self) {
        while self.index < self.chars.len() && self.chars[self.index].is_whitespace() {
            self.index += 1;
        }
    }

    fn parse_string(&mut self) -> Result<String, StdError> {
        if self.chars.get(self.index) != Some(&'"') {
            return Err(self.fail(self.index));
        }
        self.index += 1;
        let mut out = String::new();
        while self.index < self.chars.len() {
            let ch = self.chars[self.index];
            self.index += 1;
            if ch == '"' {
                return Ok(out);
            }
            if ch == '\\' {
                if self.index >= self.chars.len() {
                    return Err(self.fail(self.index));
                }
                let esc = self.chars[self.index];
                self.index += 1;
                match esc {
                    '"' | '\\' | '/' => out.push(esc),
                    'b' => out.push('\u{0008}'),
                    'f' => out.push('\u{000c}'),
                    'n' => out.push('\n'),
                    'r' => out.push('\r'),
                    't' => out.push('\t'),
                    'u' => {
                        let code = self.parse_hex4()?;
                        if (0xD800..=0xDBFF).contains(&code) {
                            if self.chars.get(self.index) != Some(&'\\')
                                || self.chars.get(self.index + 1) != Some(&'u')
                            {
                                return Err(self.fail(self.index));
                            }
                            self.index += 2;
                            let low = self.parse_hex4()?;
                            if !(0xDC00..=0xDFFF).contains(&low) {
                                return Err(self.fail(self.index));
                            }
                            let combined =
                                0x10000 + (((code as u32 - 0xD800) << 10) | (low as u32 - 0xDC00));
                            out.push(
                                char::from_u32(combined).ok_or_else(|| self.fail(self.index))?,
                            );
                        } else if (0xDC00..=0xDFFF).contains(&code) {
                            return Err(self.fail(self.index));
                        } else {
                            out.push(
                                char::from_u32(code as u32).ok_or_else(|| self.fail(self.index))?,
                            );
                        }
                    }
                    _ => return Err(self.fail(self.index)),
                }
            } else if (ch as u32) < 0x20 {
                return Err(self.fail(self.index - 1));
            } else {
                out.push(ch);
            }
        }
        Err(self.fail(self.index))
    }

    fn parse_hex4(&mut self) -> Result<u16, StdError> {
        if self.index + 4 > self.chars.len() {
            return Err(self.fail(self.index));
        }
        let hex: String = self.chars[self.index..self.index + 4].iter().collect();
        if !hex.chars().all(|c| c.is_ascii_hexdigit()) {
            return Err(self.fail(self.index));
        }
        self.index += 4;
        u16::from_str_radix(&hex, 16).map_err(|_| self.fail(self.index))
    }

    fn parse_value(&mut self, depth: usize) -> Result<Value, StdError> {
        if depth > 64 {
            return Err(self.fail(self.index));
        }
        self.skip_whitespace();
        let Some(&ch) = self.chars.get(self.index) else {
            return Err(self.fail(self.index));
        };
        match ch {
            '"' => Ok(Value::String(self.parse_string()?)),
            '[' => {
                self.index += 1;
                let mut items = Vec::new();
                self.skip_whitespace();
                if self.chars.get(self.index) == Some(&']') {
                    self.index += 1;
                    return Ok(Value::List(items));
                }
                loop {
                    items.push(self.parse_value(depth + 1)?);
                    self.skip_whitespace();
                    match self.chars.get(self.index) {
                        Some(&',') => self.index += 1,
                        Some(&']') => {
                            self.index += 1;
                            return Ok(Value::List(items));
                        }
                        _ => return Err(self.fail(self.index)),
                    }
                }
            }
            '{' => {
                self.index += 1;
                let mut map = BTreeMap::new();
                self.skip_whitespace();
                if self.chars.get(self.index) == Some(&'}') {
                    self.index += 1;
                    return Ok(Value::Map(map));
                }
                loop {
                    self.skip_whitespace();
                    let key = self.parse_string()?;
                    self.skip_whitespace();
                    if self.chars.get(self.index) != Some(&':') {
                        return Err(self.fail(self.index));
                    }
                    self.index += 1;
                    let value = self.parse_value(depth + 1)?;
                    map.insert(key, value);
                    self.skip_whitespace();
                    match self.chars.get(self.index) {
                        Some(&',') => self.index += 1,
                        Some(&'}') => {
                            self.index += 1;
                            return Ok(Value::Map(map));
                        }
                        _ => return Err(self.fail(self.index)),
                    }
                }
            }
            't' if self.starts_with("true") => {
                self.index += 4;
                Ok(Value::Boolean(true))
            }
            'f' if self.starts_with("false") => {
                self.index += 5;
                Ok(Value::Boolean(false))
            }
            'n' if self.starts_with("null") => {
                self.index += 4;
                Ok(Value::Null)
            }
            _ => {
                let start = self.index;
                if self.chars.get(self.index) == Some(&'-') {
                    self.index += 1;
                }
                match self.chars.get(self.index) {
                    Some(&'0') => self.index += 1,
                    Some(c) if c.is_ascii_digit() => {
                        while matches!(self.chars.get(self.index), Some(c) if c.is_ascii_digit()) {
                            self.index += 1;
                        }
                    }
                    _ => return Err(self.fail(self.index)),
                }
                if self.chars.get(self.index) == Some(&'.') {
                    self.index += 1;
                    if !matches!(self.chars.get(self.index), Some(c) if c.is_ascii_digit()) {
                        return Err(self.fail(self.index));
                    }
                    while matches!(self.chars.get(self.index), Some(c) if c.is_ascii_digit()) {
                        self.index += 1;
                    }
                }
                if matches!(self.chars.get(self.index), Some('e' | 'E')) {
                    self.index += 1;
                    if matches!(self.chars.get(self.index), Some('+' | '-')) {
                        self.index += 1;
                    }
                    if !matches!(self.chars.get(self.index), Some(c) if c.is_ascii_digit()) {
                        return Err(self.fail(self.index));
                    }
                    while matches!(self.chars.get(self.index), Some(c) if c.is_ascii_digit()) {
                        self.index += 1;
                    }
                }
                let raw: String = self.chars[start..self.index].iter().collect();
                let number: f64 = raw.parse().map_err(|_| self.fail(start))?;
                if !number.is_finite() {
                    return Err(self.fail(start));
                }
                Ok(Value::Number(number))
            }
        }
    }

    fn starts_with(&self, word: &str) -> bool {
        let word_chars: Vec<char> = word.chars().collect();
        self.chars.len() >= self.index + word_chars.len()
            && self.chars[self.index..self.index + word_chars.len()] == word_chars[..]
    }
}

fn parse_json_text(text: &str) -> Result<Value, StdError> {
    let mut parser = JsonParser {
        chars: text.chars().collect(),
        index: 0,
    };
    let value = parser.parse_value(0)?;
    parser.skip_whitespace();
    if parser.index != parser.chars.len() {
        return Err(parser.fail(parser.index));
    }
    Ok(value)
}

fn assign_index_value(
    target: &mut Value,
    index: &Value,
    value: Value,
) -> Result<(), (&'static str, String, String)> {
    let wrong_index = || {
        (
            "E6002",
            "List and text indexes must be whole numbers.".to_string(),
            "اندیس فهرست و متن باید عدد صحیح باشد.".to_string(),
        )
    };
    match target {
        Value::List(items) => {
            let Value::Number(position) = index else {
                return Err(wrong_index());
            };
            if !position.is_finite() || position.fract() != 0.0 {
                return Err(wrong_index());
            }
            let index_value = *position as i64;
            if index_value < 0 || index_value as usize >= items.len() {
                return Err((
                    "E6012",
                    format!(
                        "Index {index_value} is outside the list (length {}).",
                        items.len()
                    ),
                    format!(
                        "اندیس {index_value} بیرون از فهرست (طول {}) است.",
                        items.len()
                    ),
                ));
            }
            items[index_value as usize] = value;
            Ok(())
        }
        Value::Map(map) => {
            let Value::String(key) = index else {
                return Err((
                    "E6002",
                    "Map keys must be text.".to_string(),
                    "کلید نگاشت باید متن باشد.".to_string(),
                ));
            };
            map.insert(key.clone(), value);
            Ok(())
        }
        _ => Err((
            "E6002",
            "Only lists and maps can be updated by index.".to_string(),
            "فقط فهرست و نگاشت را می‌توان با اندیس به‌روز کرد.".to_string(),
        )),
    }
}

fn seeded_random_step(seed: i64) -> u32 {
    let mut x = (seed as u64 as u32) & 0x7fff_ffff;
    if x == 0 {
        x = 0x6d2b79f5;
    }
    x ^= x << 13;
    x ^= x >> 17;
    x ^= x << 5;
    x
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
    call_stack: Vec<String>,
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
            call_stack: self.call_stack.clone(),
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
            Statement::IndexAssign {
                name,
                index,
                value,
                line,
                column,
            } => {
                self.current_line = *line;
                self.current_column = *column;
                let evaluated_index = self.eval_expr(index)?;
                let evaluated_value = self.eval_expr(value)?;
                let mut failure: Option<(&'static str, String, String)> = None;
                let mut updated = false;
                for scope in self.scopes.iter_mut().rev() {
                    if let Some(slot) = scope.get_mut(name) {
                        match assign_index_value(slot, &evaluated_index, evaluated_value) {
                            Ok(()) => updated = true,
                            Err(error) => failure = Some(error),
                        }
                        break;
                    }
                }
                if !updated {
                    if let Some((code, en, fa)) = failure {
                        return Err(self.error(code, en, fa, None));
                    }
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
                self.call_stack.push(name.to_string());
                self.scopes.push(HashMap::new());
                for (param, arg) in function.params.iter().zip(args) {
                    self.define(param.clone(), arg);
                }
                if let Err(error) = self.record_step("call", saved_line, saved_column) {
                    self.scopes.pop();
                    self.call_stack.pop();
                    self.call_depth = self.call_depth.saturating_sub(1);
                    return Err(error);
                }
                let outcome = self.execute_block(&function.body);
                self.scopes.pop();
                self.call_stack.pop();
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

    fn require_pack(&self, pack: &str) -> Result<(), RuntimeDiagnostic> {
        if self.language.packs.is_enabled(pack) {
            return Ok(());
        }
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
            "crypto" => ("Crypto basics", "مبانی رمزنگاری"),
            other => (other, other),
        };
        Err(self.error(
            "E6020",
            format!("The {en} pack is turned off in this language. Turn it on in Library packs or remove this call."),
            format!("بستهٔ {fa} در این زبان خاموش است. آن را در بسته‌های کتابخانه روشن کنید یا این فراخوانی را بردارید."),
            Some((
                "Design choices → Library packs".to_string(),
                "انتخاب‌های طراحی → بسته‌های کتابخانه".to_string(),
            )),
        ))
    }

    fn expect_number(
        &self,
        value: &Value,
        function: &str,
        what: &str,
    ) -> Result<f64, RuntimeDiagnostic> {
        match value {
            Value::Number(number) if number.is_finite() => Ok(*number),
            other => Err(self.error(
                "E6002",
                format!(
                    "{function} needs {what} as a finite number, but got {}.",
                    other.type_name()
                ),
                format!(
                    "{function} به {what} به‌صورت عدد متناهی نیاز دارد، اما {} دریافت شد.",
                    other.type_name()
                ),
                None,
            )),
        }
    }

    fn expect_whole(
        &self,
        value: &Value,
        function: &str,
        what: &str,
    ) -> Result<i64, RuntimeDiagnostic> {
        let number = self.expect_number(value, function, what)?;
        if number.fract() != 0.0 || number.abs() > 9_000_000_000_000_000.0 {
            return Err(self.error(
                "E6002",
                format!("{function} needs {what} as a whole number."),
                format!("{function} به {what} به‌صورت عدد صحیح نیاز دارد."),
                None,
            ));
        }
        Ok(number as i64)
    }

    fn expect_random_seed(&self, value: &Value, function: &str) -> Result<i64, RuntimeDiagnostic> {
        let seed = self.expect_number(value, function, "a whole-number seed")?;
        if seed.fract() != 0.0 || seed < 0.0 || seed > 2147483647.0 {
            return Err(self.error(
                "E6022",
                format!("{function} needs a whole-number seed between 0 and 2147483647."),
                format!("{function} به یک دانهٔ صحیح بین ۰ تا ۲۱۴۷۴۸۳۶۴۷ نیاز دارد."),
                None,
            ));
        }
        Ok(seed as i64)
    }

    fn std_failure(&self, error: StdError) -> RuntimeDiagnostic {
        self.error(error.code, error.en, error.fa, None)
    }

    fn call_builtin(&mut self, name: &str, args: Vec<Value>) -> Result<Value, RuntimeDiagnostic> {
        match name {
            "len" => {
                self.require_pack("core")?;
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
            "typeOf" => {
                self.require_pack("core")?;
                self.expect_arity(name, &args, 1)?;
                Ok(Value::String(args[0].type_name().to_string()))
            }
            "abs" => {
                self.require_pack("math")?;
                self.expect_arity(name, &args, 1)?;
                let value = self.expect_number(&args[0], name, "a number")?;
                Ok(Value::Number(value.abs()))
            }
            "min" | "max" => {
                self.require_pack("math")?;
                self.expect_arity(name, &args, 2)?;
                let a = self.expect_number(&args[0], name, "a number")?;
                let b = self.expect_number(&args[1], name, "a number")?;
                Ok(Value::Number(if name == "min" {
                    a.min(b)
                } else {
                    a.max(b)
                }))
            }
            "floor" | "ceil" | "sqrt" | "round" => {
                self.require_pack("math")?;
                self.expect_arity(name, &args, 1)?;
                let value = self.expect_number(&args[0], name, "a number")?;
                if name == "sqrt" && value < 0.0 {
                    return Err(self.error(
                        "E6022",
                        "sqrt needs a number that is zero or more.".to_string(),
                        "sqrt به عددی بزرگ‌تر یا مساوی صفر نیاز دارد.".to_string(),
                        None,
                    ));
                }
                let result = match name {
                    "floor" => value.floor(),
                    "ceil" => value.ceil(),
                    "sqrt" => value.sqrt(),
                    _ => round_half_away(value),
                };
                Ok(Value::Number(result))
            }
            "pow" => {
                self.require_pack("math")?;
                self.expect_arity(name, &args, 2)?;
                let base = self.expect_number(&args[0], name, "a base number")?;
                let exponent = self.expect_number(&args[1], name, "an exponent number")?;
                let result = base.powf(exponent);
                if !result.is_finite() {
                    return Err(self.error(
                        "E6022",
                        "pow produced a number that is too large or not valid.".to_string(),
                        "pow عددی تولید کرد که خیلی بزرگ یا نامعتبر است.".to_string(),
                        None,
                    ));
                }
                Ok(Value::Number(result))
            }
            "clamp" => {
                self.require_pack("math")?;
                self.expect_arity(name, &args, 3)?;
                let value = self.expect_number(&args[0], name, "a number")?;
                let low = self.expect_number(&args[1], name, "the low bound")?;
                let high = self.expect_number(&args[2], name, "the high bound")?;
                if low > high {
                    return Err(self.error(
                        "E6022",
                        "clamp needs the low bound to be smaller than or equal to the high bound.".to_string(),
                        "clamp به کران پایین کوچک‌تر یا مساوی کران بالا نیاز دارد.".to_string(),
                        None,
                    ));
                }
                Ok(Value::Number(value.max(low).min(high)))
            }
            "upper" | "lower" | "trim" => {
                self.require_pack("strings")?;
                self.expect_arity(name, &args, 1)?;
                let text = self.expect_string(&args[0], name, "text")?;
                Ok(Value::String(match name {
                    "upper" => text.to_uppercase(),
                    "lower" => text.to_lowercase(),
                    _ => text.trim().to_string(),
                }))
            }
            "contains" | "startsWith" | "endsWith" => {
                self.require_pack("strings")?;
                self.expect_arity(name, &args, 2)?;
                let text = self.expect_string(&args[0], name, "text")?;
                let part = self.expect_string(&args[1], name, "the search text")?;
                let result = match name {
                    "contains" => text.contains(&part),
                    "startsWith" => text.starts_with(&part),
                    _ => text.ends_with(&part),
                };
                Ok(Value::Boolean(result))
            }
            "replace" => {
                self.require_pack("strings")?;
                self.expect_arity(name, &args, 3)?;
                let text = self.expect_string(&args[0], name, "text")?;
                let from = self.expect_string(&args[1], name, "the text to find")?;
                let to = self.expect_string(&args[2], name, "the replacement text")?;
                Ok(Value::String(text.replace(&from, &to)))
            }
            "split" => {
                self.require_pack("strings")?;
                self.expect_arity(name, &args, 2)?;
                let text = self.expect_string(&args[0], name, "text")?;
                let separator = self.expect_string(&args[1], name, "a separator")?;
                let items: Vec<Value> = if separator.is_empty() {
                    text.chars().map(|ch| Value::String(ch.to_string())).collect()
                } else {
                    text.split(separator.as_str()).map(|part| Value::String(part.to_string())).collect()
                };
                Ok(Value::List(items))
            }
            "join" => {
                self.require_pack("strings")?;
                self.expect_arity(name, &args, 2)?;
                let Value::List(items) = &args[0] else {
                    return Err(self.error(
                        "E6002",
                        format!("join needs a list of text as the first value, but got {}.", args[0].type_name()),
                        format!("join به فهرستی از متن به‌عنوان مقدار اول نیاز دارد، اما {} دریافت شد.", args[0].type_name()),
                        None,
                    ));
                };
                let separator = self.expect_string(&args[1], name, "a separator")?;
                let mut parts = Vec::with_capacity(items.len());
                for item in items {
                    parts.push(self.expect_string(item, name, "a list of text")?);
                }
                Ok(Value::String(parts.join(&separator)))
            }
            "substring" => {
                self.require_pack("strings")?;
                self.expect_arity(name, &args, 3)?;
                let text = self.expect_string(&args[0], name, "text")?;
                let chars: Vec<char> = text.chars().collect();
                let start = self.expect_whole(&args[1], name, "a starting position")?;
                let end = self.expect_whole(&args[2], name, "an ending position")?;
                if start < 0 || end < start {
                    return Err(self.error(
                        "E6022",
                        "substring needs whole positions with 0 ≤ start ≤ end.".to_string(),
                        "substring به جایگاه‌های صحیح با ۰ ≤ شروع ≤ پایان نیاز دارد.".to_string(),
                        None,
                    ));
                }
                let start_index = (start as usize).min(chars.len());
                let end_index = (end as usize).min(chars.len());
                Ok(Value::String(chars[start_index..end_index].iter().collect()))
            }
            "toJson" => {
                self.require_pack("json")?;
                self.expect_arity(name, &args, 1)?;
                json_stringify_value(&args[0], 0)
                    .map(Value::String)
                    .map_err(|error| self.std_failure(error))
            }
            "fromJson" => {
                self.require_pack("json")?;
                self.expect_arity(name, &args, 1)?;
                let text = self.expect_string(&args[0], name, "JSON text")?;
                parse_json_text(&text).map_err(|error| self.std_failure(error))
            }
            "toJalali" => {
                self.require_pack("dates")?;
                self.expect_arity(name, &args, 3)?;
                let gy = self.expect_whole(&args[0], name, "a year")?;
                let gm = self.expect_whole(&args[1], name, "a month")?;
                let gd = self.expect_whole(&args[2], name, "a day")?;
                to_jalali_text(gy, gm, gd)
                    .map(Value::String)
                    .map_err(|error| self.std_failure(error))
            }
            "toGregorian" => {
                self.require_pack("dates")?;
                self.expect_arity(name, &args, 3)?;
                let jy = self.expect_whole(&args[0], name, "a year")?;
                let jm = self.expect_whole(&args[1], name, "a month")?;
                let jd = self.expect_whole(&args[2], name, "a day")?;
                to_gregorian_text(jy, jm, jd)
                    .map(Value::String)
                    .map_err(|error| self.std_failure(error))
            }
            "isJalaliLeap" => {
                self.require_pack("dates")?;
                self.expect_arity(name, &args, 1)?;
                let jy = self.expect_whole(&args[0], name, "a Jalali year")?;
                is_jalali_leap(jy)
                    .map(Value::Boolean)
                    .map_err(|error| self.std_failure(error))
            }
            "assert" | "error" => {
                self.require_pack("core")?;
                if name == "assert" {
                    self.expect_arity(name, &args, 2)?;
                    let message = self.expect_string(&args[1], name, "a message")?;
                    if !args[0].truthy() {
                        return Err(self.error(
                            "E6026",
                            format!("The program stopped at a check: {message}"),
                            format!("برنامه در یک بررسی متوقف شد: {message}"),
                            None,
                        ));
                    }
                    Ok(Value::Boolean(true))
                } else {
                    self.expect_arity(name, &args, 1)?;
                    let message = self.expect_string(&args[0], name, "a message")?;
                    Err(self.error(
                        "E6026",
                        format!("The program stopped on purpose: {message}"),
                        format!("برنامه عمداً متوقف شد: {message}"),
                        None,
                    ))
                }
            }
            "random" | "randomInt" => {
                self.require_pack("math")?;
                if name == "random" {
                    self.expect_arity(name, &args, 1)?;
                    let seed = self.expect_random_seed(&args[0], name)?;
                    Ok(Value::Number(seeded_random_step(seed) as f64 / 4294967296.0))
                } else {
                    self.expect_arity(name, &args, 3)?;
                    let seed = self.expect_random_seed(&args[0], name)?;
                    let low = self.expect_whole(&args[1], name, "the low number")?;
                    let high = self.expect_whole(&args[2], name, "the high number")?;
                    let span = high.saturating_sub(low).saturating_add(1);
                    if low > high || span > 4294967296 {
                        return Err(self.error(
                            "E6022",
                            "randomInt needs whole limits with low ≤ high and a range up to 4294967296.".to_string(),
                            "randomInt به کران‌های صحیح با پایین ≤ بالا و بازه‌ای حداکثر ۴۲۹۴۹۶۷۲۹۶ نیاز دارد.".to_string(),
                            None,
                        ));
                    }
                    let roll = (seeded_random_step(seed) as f64) % (span as f64);
                    Ok(Value::Number(low as f64 + roll))
                }
            }
            "push" | "reverse" | "sort" | "slice" | "indexOf" | "keys" | "values" | "hasKey" | "get" => {
                self.require_pack("lists")?;
                if name == "keys" || name == "values" {
                    self.expect_arity(name, &args, 1)?;
                    let Value::Map(map) = &args[0] else {
                        return Err(self.error(
                            "E6002",
                            format!("{name} needs a map as the first value, but got {}.", args[0].type_name()),
                            format!("{name} به نگاشت به‌عنوان مقدار اول نیاز دارد، اما {} دریافت شد.", args[0].type_name()),
                            None,
                        ));
                    };
                    let mut names: Vec<String> = map.keys().cloned().collect();
                    names.sort();
                    let items: Vec<Value> = if name == "keys" {
                        names.into_iter().map(Value::String).collect()
                    } else {
                        names
                            .into_iter()
                            .filter_map(|key| map.get(&key).cloned())
                            .collect()
                    };
                    return Ok(Value::List(items));
                }
                if name == "hasKey" || name == "get" {
                    self.expect_arity(name, &args, if name == "get" { 3 } else { 2 })?;
                    let Value::Map(map) = &args[0] else {
                        return Err(self.error(
                            "E6002",
                            format!("{name} needs a map as the first value, but got {}.", args[0].type_name()),
                            format!("{name} به نگاشت به‌عنوان مقدار اول نیاز دارد، اما {} دریافت شد.", args[0].type_name()),
                            None,
                        ));
                    };
                    let key = self.expect_string(&args[1], name, "a text key")?;
                    if name == "hasKey" {
                        return Ok(Value::Boolean(map.contains_key(&key)));
                    }
                    return Ok(map.get(&key).cloned().unwrap_or_else(|| args[2].clone()));
                }
                if name == "push" {
                    self.expect_arity(name, &args, 2)?;
                    let Value::List(items) = &args[0] else {
                        return Err(self.error(
                            "E6002",
                            format!("push needs a list as the first value, but got {}.", args[0].type_name()),
                            format!("push به فهرست به‌عنوان مقدار اول نیاز دارد، اما {} دریافت شد.", args[0].type_name()),
                            None,
                        ));
                    };
                    let mut next = items.clone();
                    next.push(args[1].clone());
                    return Ok(Value::List(next));
                }
                if name == "reverse" {
                    self.expect_arity(name, &args, 1)?;
                    let Value::List(items) = &args[0] else {
                        return Err(self.error(
                            "E6002",
                            format!("reverse needs a list as the first value, but got {}.", args[0].type_name()),
                            format!("reverse به فهرست به‌عنوان مقدار اول نیاز دارد، اما {} دریافت شد.", args[0].type_name()),
                            None,
                        ));
                    };
                    let mut next = items.clone();
                    next.reverse();
                    return Ok(Value::List(next));
                }
                if name == "sort" {
                    self.expect_arity(name, &args, 1)?;
                    let Value::List(items) = &args[0] else {
                        return Err(self.error(
                            "E6002",
                            format!("sort needs a list as the first value, but got {}.", args[0].type_name()),
                            format!("sort به فهرست به‌عنوان مقدار اول نیاز دارد، اما {} دریافت شد.", args[0].type_name()),
                            None,
                        ));
                    };
                    if items.is_empty() {
                        return Ok(Value::List(Vec::new()));
                    }
                    if items.iter().all(|item| matches!(item, Value::Number(_))) {
                        let mut next = items.clone();
                        next.sort_by(|a, b| match (a, b) {
                            (Value::Number(x), Value::Number(y)) => x.total_cmp(y),
                            _ => std::cmp::Ordering::Equal,
                        });
                        return Ok(Value::List(next));
                    }
                    if items.iter().all(|item| matches!(item, Value::String(_))) {
                        let mut next = items.clone();
                        next.sort_by(|a, b| match (a, b) {
                            (Value::String(x), Value::String(y)) => x.cmp(y),
                            _ => std::cmp::Ordering::Equal,
                        });
                        return Ok(Value::List(next));
                    }
                    return Err(self.error(
                        "E6002",
                        "sort needs a list of numbers or a list of text.".to_string(),
                        "sort به فهرستی از عددها یا فهرستی از متن نیاز دارد.".to_string(),
                        None,
                    ));
                }
                if name == "slice" {
                    self.expect_arity(name, &args, 3)?;
                    let Value::List(items) = &args[0] else {
                        return Err(self.error(
                            "E6002",
                            format!("slice needs a list as the first value, but got {}.", args[0].type_name()),
                            format!("slice به فهرست به‌عنوان مقدار اول نیاز دارد، اما {} دریافت شد.", args[0].type_name()),
                            None,
                        ));
                    };
                    let start = self.expect_whole(&args[1], name, "a starting position")?;
                    let end = self.expect_whole(&args[2], name, "an ending position")?;
                    if start < 0 || end < start {
                        return Err(self.error(
                            "E6022",
                            "slice needs whole positions with 0 ≤ start ≤ end.".to_string(),
                            "slice به جایگاه‌های صحیح با ۰ ≤ شروع ≤ پایان نیاز دارد.".to_string(),
                            None,
                        ));
                    }
                    let start_index = (start as usize).min(items.len());
                    let end_index = (end as usize).min(items.len());
                    return Ok(Value::List(items[start_index..end_index].to_vec()));
                }
                self.expect_arity(name, &args, 2)?;
                let Value::List(items) = &args[0] else {
                    return Err(self.error(
                        "E6002",
                        format!("indexOf needs a list as the first value, but got {}.", args[0].type_name()),
                        format!("indexOf به فهرست به‌عنوان مقدار اول نیاز دارد، اما {} دریافت شد.", args[0].type_name()),
                        None,
                    ));
                };
                let found = items
                    .iter()
                    .position(|item| values_equal(item, &args[1]))
                    .map(|index| index as f64)
                    .unwrap_or(-1.0);
                Ok(Value::Number(found))
            }
            "sha256" | "base64Encode" | "base64Decode" => {
                self.require_pack("crypto")?;
                self.expect_arity(name, &args, 1)?;
                let text = self.expect_string(&args[0], name, "text")?;
                let output = match name {
                    "sha256" => sha256_hex(&text),
                    "base64Encode" => base64_encode_text(&text),
                    _ => base64_decode_text(&text).map_err(|error| self.std_failure(error))?,
                };
                Ok(Value::String(output))
            }
            "distance" => {
                self.require_pack("games")?;
                self.expect_arity(name, &args, 4)?;
                let x1 = self.expect_number(&args[0], name, "a number")?;
                let y1 = self.expect_number(&args[1], name, "a number")?;
                let x2 = self.expect_number(&args[2], name, "a number")?;
                let y2 = self.expect_number(&args[3], name, "a number")?;
                Ok(Value::Number(((x2 - x1).powi(2) + (y2 - y1).powi(2)).sqrt()))
            }
            "lerp" => {
                self.require_pack("games")?;
                self.expect_arity(name, &args, 3)?;
                let a = self.expect_number(&args[0], name, "a start number")?;
                let b = self.expect_number(&args[1], name, "an end number")?;
                let t = self.expect_number(&args[2], name, "a mix number")?;
                Ok(Value::Number(a + (b - a) * t))
            }
            "sign" => {
                self.require_pack("games")?;
                self.expect_arity(name, &args, 1)?;
                let value = self.expect_number(&args[0], name, "a number")?;
                Ok(Value::Number(if value > 0.0 {
                    1.0
                } else if value < 0.0 {
                    -1.0
                } else {
                    0.0
                }))
            }
            "rectOverlap" => {
                self.require_pack("games")?;
                self.expect_arity(name, &args, 8)?;
                let mut n = [0.0f64; 8];
                for (index, slot) in n.iter_mut().enumerate() {
                    *slot = self.expect_number(&args[index], name, "a number")?;
                }
                let overlap = n[0] < n[4] + n[6]
                    && n[0] + n[2] > n[4]
                    && n[1] < n[5] + n[7]
                    && n[1] + n[3] > n[5];
                Ok(Value::Boolean(overlap))
            }
            "circleOverlap" => {
                self.require_pack("games")?;
                self.expect_arity(name, &args, 6)?;
                let mut n = [0.0f64; 6];
                for (index, slot) in n.iter_mut().enumerate() {
                    *slot = self.expect_number(&args[index], name, "a number")?;
                }
                if n[2] < 0.0 || n[5] < 0.0 {
                    return Err(self.error(
                        "E6022",
                        "circleOverlap needs radii that are zero or more.".to_string(),
                        "circleOverlap به شعاع‌هایی بزرگ‌تر یا مساوی صفر نیاز دارد.".to_string(),
                        None,
                    ));
                }
                let dx = n[3] - n[0];
                let dy = n[4] - n[1];
                let reach = n[2] + n[5];
                Ok(Value::Boolean(dx * dx + dy * dy <= reach * reach))
            }
            "sprite" => {
                self.require_pack("games")?;
                self.expect_arity(name, &args, 5)?;
                let x = self.expect_number(&args[0], name, "an x position")?;
                let y = self.expect_number(&args[1], name, "a y position")?;
                let size = self.expect_number(&args[2], name, "a size")?;
                if size <= 0.0 {
                    return Err(self.error(
                        "E6022",
                        "sprite needs a size greater than zero.".to_string(),
                        "sprite به اندازه‌ای بزرگ‌تر از صفر نیاز دارد.".to_string(),
                        None,
                    ));
                }
                let color = self.expect_string(&args[3], name, "a color")?;
                let label = self.expect_string(&args[4], name, "a label")?;
                let mut map = BTreeMap::new();
                map.insert("kind".to_string(), Value::String("sprite".to_string()));
                map.insert("x".to_string(), Value::Number(x));
                map.insert("y".to_string(), Value::Number(y));
                map.insert("size".to_string(), Value::Number(size));
                map.insert("color".to_string(), Value::String(color));
                map.insert("label".to_string(), Value::String(label));
                Ok(Value::Map(map))
            }
            "panel" => {
                self.require_pack("ui")?;
                self.expect_arity(name, &args, 3)?;
                let title = self.expect_string(&args[0], name, "a title")?;
                let width = self.expect_number(&args[1], name, "a width")?;
                let height = self.expect_number(&args[2], name, "a height")?;
                if width <= 0.0 || height <= 0.0 {
                    return Err(self.error(
                        "E6022",
                        "panel needs a width and height greater than zero.".to_string(),
                        "panel به عرض و ارتفاعی بزرگ‌تر از صفر نیاز دارد.".to_string(),
                        None,
                    ));
                }
                let mut map = BTreeMap::new();
                map.insert("kind".to_string(), Value::String("panel".to_string()));
                map.insert("title".to_string(), Value::String(title));
                map.insert("width".to_string(), Value::Number(width));
                map.insert("height".to_string(), Value::Number(height));
                Ok(Value::Map(map))
            }
            "button" => {
                self.require_pack("ui")?;
                self.expect_arity(name, &args, 5)?;
                let label = self.expect_string(&args[0], name, "a label")?;
                let x = self.expect_number(&args[1], name, "an x position")?;
                let y = self.expect_number(&args[2], name, "a y position")?;
                let width = self.expect_number(&args[3], name, "a width")?;
                let height = self.expect_number(&args[4], name, "a height")?;
                if width <= 0.0 || height <= 0.0 {
                    return Err(self.error(
                        "E6022",
                        "button needs a width and height greater than zero.".to_string(),
                        "button به عرض و ارتفاعی بزرگ‌تر از صفر نیاز دارد.".to_string(),
                        None,
                    ));
                }
                let mut map = BTreeMap::new();
                map.insert("kind".to_string(), Value::String("button".to_string()));
                map.insert("label".to_string(), Value::String(label));
                map.insert("x".to_string(), Value::Number(x));
                map.insert("y".to_string(), Value::Number(y));
                map.insert("width".to_string(), Value::Number(width));
                map.insert("height".to_string(), Value::Number(height));
                Ok(Value::Map(map))
            }
            "textInput" => {
                self.require_pack("ui")?;
                self.expect_arity(name, &args, 2)?;
                let label = self.expect_string(&args[0], name, "a label")?;
                let value = self.expect_string(&args[1], name, "a value")?;
                let mut map = BTreeMap::new();
                map.insert("kind".to_string(), Value::String("input".to_string()));
                map.insert("label".to_string(), Value::String(label));
                map.insert("value".to_string(), Value::String(value));
                Ok(Value::Map(map))
            }
            "checkbox" => {
                self.require_pack("ui")?;
                self.expect_arity(name, &args, 2)?;
                let label = self.expect_string(&args[0], name, "a label")?;
                let Value::Boolean(checked) = &args[1] else {
                    return Err(self.error(
                        "E6002",
                        format!("checkbox needs true or false as its second value, but got {}.", args[1].type_name()),
                        format!("checkbox به true یا false به‌عنوان مقدار دوم نیاز دارد، اما {} دریافت شد.", args[1].type_name()),
                        None,
                    ));
                };
                let mut map = BTreeMap::new();
                map.insert("kind".to_string(), Value::String("checkbox".to_string()));
                map.insert("label".to_string(), Value::String(label));
                map.insert("checked".to_string(), Value::Boolean(*checked));
                Ok(Value::Map(map))
            }
            "readFile" => {
                self.require_feature("files", "Files", "فایل‌ها")?;
                self.require_pack("files")?;
                self.expect_arity(name, &args, 1)?;
                let path = self.expect_string(&args[0], name, "a path")?;
                match self.host.read_file(&path) {
                    Ok(content) => Ok(Value::String(content)),
                    Err(error) => Err(self.host_error(error, Permission::FileRead)),
                }
            }
            "writeFile" => {
                self.require_feature("files", "Files", "فایل‌ها")?;
                self.require_pack("files")?;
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
                self.require_pack("http")?;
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
                    "Built-in helpers include len, typeOf, math, strings, JSON, dates, crypto, readFile, writeFile and fetch. Turn packs on in Library packs.".to_string(),
                    "تابع‌های آمادهٔ داخلی شامل len، typeOf، ریاضی، رشته‌ها، JSON، تاریخ، رمزنگاری، readFile، writeFile و fetch هستند. بسته‌ها را در بسته‌های کتابخانه روشن کنید.".to_string(),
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
