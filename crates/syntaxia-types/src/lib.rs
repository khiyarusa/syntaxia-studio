//! Gradual type checker for Syntaxia Studio languages.
//!
//! Modes: dynamic (no static checks), inferred (annotations optional, variable
//! and expression types inferred) and strict (variables and parameters need
//! explicit annotations). Supports primitives, lists, maps, structs, enums,
//! unions, generics and optional null safety with bilingual plain-language
//! diagnostics, hints and examples. Never panics on user input.

use std::collections::{BTreeMap, BTreeSet, HashMap};

use serde::{Deserialize, Serialize};
use syntaxia_compiler::{parse_program, Expr, Statement, TypeExpr};
use syntaxia_ir::{KeywordLanguage, LanguageDefinition, LocalizedText, TypingMode};

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TypeDiagnostic {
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
pub struct TypeCheckResult {
    pub ok: bool,
    pub mode: TypingMode,
    pub diagnostics: Vec<TypeDiagnostic>,
    pub inferred: BTreeMap<String, String>,
}

#[derive(Clone, Debug, PartialEq)]
enum Type {
    Number,
    Text,
    Boolean,
    Any,
    Null,
    List(Box<Type>),
    Map(Box<Type>),
    Struct(String),
    Enum(String),
    Union(Vec<Type>),
    Generic(String),
}

#[derive(Clone, Debug)]
struct FunctionSig {
    type_params: Vec<String>,
    params: Vec<Type>,
    ret: Type,
}

/// Gradual type check for a program written in the user's language.
///
/// requires: any language IR + untrusted source text.
/// ensures: dynamic mode skips checks; inferred/strict return diagnostics
/// with stable codes, line/column and bilingual messages; never panics.
pub fn check_program(language: &LanguageDefinition, source: &str) -> TypeCheckResult {
    if language.typing == TypingMode::Dynamic {
        return TypeCheckResult {
            ok: true,
            mode: TypingMode::Dynamic,
            diagnostics: Vec::new(),
            inferred: BTreeMap::new(),
        };
    }
    let parsed = parse_program(language, source);
    if !parsed.diagnostics.is_empty() {
        return TypeCheckResult {
            ok: false,
            mode: language.typing,
            diagnostics: parsed
                .diagnostics
                .iter()
                .map(|item| TypeDiagnostic {
                    code: item.code.clone(),
                    line: item.line,
                    column: item.column,
                    message: item.message.clone(),
                    hint: item.hint.clone(),
                    example: None,
                })
                .collect(),
            inferred: BTreeMap::new(),
        };
    }
    let mut checker = TypeChecker::new(language);
    checker.check_statements(&parsed.program.statements);
    let inferred = checker
        .inferred
        .iter()
        .map(|(name, ty)| (name.clone(), checker.format_type(ty)))
        .collect();
    let mut diagnostics = std::mem::take(&mut checker.diagnostics);
    diagnostics.sort_by_key(|item| (item.line, item.column));
    TypeCheckResult {
        ok: diagnostics.is_empty(),
        mode: language.typing,
        diagnostics,
        inferred,
    }
}

struct TypeChecker<'a> {
    language: &'a LanguageDefinition,
    diagnostics: Vec<TypeDiagnostic>,
    scopes: Vec<HashMap<String, Type>>,
    functions: HashMap<String, FunctionSig>,
    checked_functions: BTreeSet<String>,
    inferred: BTreeMap<String, Type>,
    current_line: usize,
    current_column: usize,
    current_type_params: Vec<String>,
    current_return: Option<Type>,
}

impl<'a> TypeChecker<'a> {
    fn new(language: &'a LanguageDefinition) -> Self {
        Self {
            language,
            diagnostics: Vec::new(),
            scopes: vec![HashMap::new()],
            functions: HashMap::new(),
            checked_functions: BTreeSet::new(),
            inferred: BTreeMap::new(),
            current_line: 1,
            current_column: 1,
            current_type_params: Vec::new(),
            current_return: None,
        }
    }

    fn word(&self, role: &str) -> String {
        let value = self
            .language
            .keywords
            .get(role)
            .map(|item| match self.language.keyword_language {
                KeywordLanguage::En => item.en.clone(),
                KeywordLanguage::Fa => item.fa.clone(),
            })
            .unwrap_or_default();
        if value.trim().is_empty() {
            role.to_string()
        } else {
            value
        }
    }

    fn example_let(&self, name: &str, ty: &str, value: &str) -> String {
        format!("{} {name}: {ty} = {value}", self.word("let"))
    }

    fn diag(
        &mut self,
        code: &str,
        en: String,
        fa: String,
        hint: Option<(&str, &str)>,
        example: Option<String>,
    ) {
        self.diagnostics.push(TypeDiagnostic {
            code: code.to_string(),
            line: self.current_line,
            column: self.current_column,
            message: LocalizedText::new(en, fa),
            hint: hint.map(|(e, f)| LocalizedText::new(e, f)),
            example,
        });
    }

    fn format_type(&self, ty: &Type) -> String {
        match ty {
            Type::Number => "number".to_string(),
            Type::Text => "text".to_string(),
            Type::Boolean => "boolean".to_string(),
            Type::Any => "any".to_string(),
            Type::Null => "null".to_string(),
            Type::List(inner) => format!("list<{}>", self.format_type(inner)),
            Type::Map(inner) => format!("map<{}>", self.format_type(inner)),
            Type::Struct(name) | Type::Enum(name) | Type::Generic(name) => name.clone(),
            Type::Union(options) => {
                let mut names: Vec<String> = options
                    .iter()
                    .map(|item| self.format_type(item))
                    .filter(|name| name != "null")
                    .collect();
                names.sort();
                names.dedup();
                let has_null = options.iter().any(|item| matches!(item, Type::Null));
                if has_null && names.len() == 1 {
                    format!("{}?", names[0])
                } else if has_null {
                    names.push("null".to_string());
                    names.join(" | ")
                } else if names.is_empty() {
                    "null".to_string()
                } else {
                    names.join(" | ")
                }
            }
        }
    }

    fn make_union(&self, options: Vec<Type>) -> Type {
        let mut flat: Vec<Type> = Vec::new();
        for item in options {
            if let Type::Union(inner) = item {
                for option in inner {
                    if !flat.contains(&option) {
                        flat.push(option);
                    }
                }
            } else if !flat.contains(&item) {
                flat.push(item);
            }
        }
        if flat.len() == 1 {
            flat.pop().unwrap_or(Type::Any)
        } else {
            Type::Union(flat)
        }
    }

    fn nullable(&self, base: Type) -> Type {
        if self.language.features.null_safety {
            self.make_union(vec![base, Type::Null])
        } else {
            base
        }
    }

    fn merge_types(&self, items: &[Type]) -> Type {
        let mut options: Vec<Type> = Vec::new();
        for item in items {
            if matches!(item, Type::Any) {
                return Type::Any;
            }
            let parts = match item {
                Type::Union(inner) => inner.clone(),
                other => vec![other.clone()],
            };
            for part in parts {
                if matches!(part, Type::Any) {
                    return Type::Any;
                }
                if !options.contains(&part) {
                    options.push(part);
                }
            }
        }
        if options.is_empty() {
            Type::Any
        } else if options.len() == 1 {
            options.pop().unwrap_or(Type::Any)
        } else {
            Type::Union(options)
        }
    }

    fn assignable(&self, expected: &Type, actual: &Type) -> bool {
        if expected == actual {
            return true;
        }
        if matches!(expected, Type::Any) || matches!(actual, Type::Any) {
            return true;
        }
        if !self.language.features.null_safety && matches!(actual, Type::Null) {
            return true;
        }
        if let Type::Union(options) = expected {
            if let Type::Union(actual_options) = actual {
                return actual_options
                    .iter()
                    .all(|option| self.assignable(expected, option));
            }
            return options.iter().any(|option| self.assignable(option, actual));
        }
        if let Type::Union(actual_options) = actual {
            return actual_options
                .iter()
                .all(|option| self.assignable(expected, option));
        }
        match (expected, actual) {
            (Type::Null, Type::Null) => true,
            (Type::List(a), Type::List(b)) | (Type::Map(a), Type::Map(b)) => self.assignable(a, b),
            (Type::Struct(a), Type::Struct(b)) => a == b,
            (Type::Enum(a), Type::Enum(b)) => a == b,
            (Type::Generic(a), Type::Generic(b)) => a == b,
            _ => false,
        }
    }

    fn check_assignable(
        &mut self,
        expected: &Type,
        actual: &Type,
        code: &str,
        kind_en: &str,
        kind_fa: &str,
        example: Option<String>,
    ) -> bool {
        if matches!(actual, Type::Null)
            && self.language.features.null_safety
            && !matches!(expected, Type::Union(_) | Type::Null | Type::Any)
        {
            let expected_text = self.format_type(expected);
            self.diag(
                "E7010",
                format!(
                    "null can't be stored in {kind_en} “{expected_text}”. Make the type nullable with “{expected_text}?” and check for null before using it."
                ),
                format!(
                    "مقدار null را نمی‌توان در {kind_fa} «{expected_text}» ذخیره کرد. نوع را nullable کنید («{expected_text}?») و قبل از استفاده مقدار null را بررسی کنید."
                ),
                Some((
                    "Use if value == null to handle the empty case.",
                    "از if value == null برای رسیدگی به حالت خالی استفاده کنید.",
                )),
                example,
            );
            return false;
        }
        if self.assignable(expected, actual) {
            return true;
        }
        let expected_text = self.format_type(expected);
        let actual_text = self.format_type(actual);
        self.diag(
            code,
            format!(
                "{kind_en} expects “{expected_text}”, but this value is “{actual_text}”. Change the value or the type so they match."
            ),
            format!(
                "{kind_fa} انتظار «{expected_text}» دارد، اما این مقدار «{actual_text}» است. مقدار یا نوع را طوری تغییر دهید که هم‌خوانی داشته باشند."
            ),
            Some((
                "Read types from the inside out: list<number> is a list of numbers.",
                "نوع‌ها را از درون به بیرون بخوانید: list<number> فهرستی از عددهاست.",
            )),
            example,
        );
        false
    }

    fn resolve_annotation(&mut self, annotation: &TypeExpr) -> Type {
        match annotation {
            TypeExpr::Named { name, args } => self.resolve_named(name, args),
            TypeExpr::Nullable { inner } => {
                if !self.language.features.null_safety {
                    self.diag(
                        "E7011",
                        "The “?” nullable type marker needs null safety, which is turned off in this language. Turn null safety on in Design choices or remove the “?”.".to_string(),
                        "علامت نوع nullable («?») به ایمنی تهی نیاز دارد که در این زبان خاموش است. ایمنی تهی را در انتخاب‌های طراحی روشن کنید یا «?» را بردارید.".to_string(),
                        Some((
                            "Design choices → Language features → Null safety",
                            "انتخاب‌های طراحی → قابلیت‌های زبان → ایمنی تهی",
                        )),
                        Some(self.example_let("value", "number?", "null")),
                    );
                    return self.resolve_annotation_silent(inner);
                }
                let base = self.resolve_annotation_silent(inner);
                self.nullable(base)
            }
            TypeExpr::Union { options } => {
                let mut merged = Vec::new();
                for option in options {
                    let resolved = self.resolve_annotation(option);
                    if let Type::Union(inner) = resolved {
                        for item in inner {
                            if !merged.contains(&item) {
                                merged.push(item);
                            }
                        }
                    } else if !merged.contains(&resolved) {
                        merged.push(resolved);
                    }
                }
                self.make_union(merged)
            }
        }
    }

    fn resolve_annotation_silent(&self, annotation: &TypeExpr) -> Type {
        match annotation {
            TypeExpr::Named { name, args } => match name.as_str() {
                "number" => Type::Number,
                "text" => Type::Text,
                "boolean" => Type::Boolean,
                "any" => Type::Any,
                "null" => Type::Null,
                "list" => Type::List(Box::new(
                    args.first()
                        .map(|item| self.resolve_annotation_silent(item))
                        .unwrap_or(Type::Any),
                )),
                "map" => Type::Map(Box::new(
                    args.first()
                        .map(|item| self.resolve_annotation_silent(item))
                        .unwrap_or(Type::Any),
                )),
                other => {
                    if self
                        .language
                        .types
                        .structs
                        .iter()
                        .any(|item| item.name == other)
                    {
                        Type::Struct(other.to_string())
                    } else if self
                        .language
                        .types
                        .enums
                        .iter()
                        .any(|item| item.name == other)
                    {
                        Type::Enum(other.to_string())
                    } else {
                        Type::Any
                    }
                }
            },
            TypeExpr::Nullable { inner } => {
                let base = self.resolve_annotation_silent(inner);
                self.nullable(base)
            }
            TypeExpr::Union { options } => self.make_union(
                options
                    .iter()
                    .map(|item| self.resolve_annotation_silent(item))
                    .collect(),
            ),
        }
    }

    fn resolve_named(&mut self, name: &str, args: &[TypeExpr]) -> Type {
        if self.current_type_params.iter().any(|param| param == name) {
            if !args.is_empty() {
                self.diag(
                    "E7016",
                    format!("The type parameter “{name}” doesn't take type arguments."),
                    format!("پارامتر نوع «{name}» آرگومان نوع نمی‌گیرد."),
                    None,
                    None,
                );
            }
            return Type::Generic(name.to_string());
        }
        match name {
            "number" | "text" | "boolean" | "any" | "null" => {
                if !args.is_empty() {
                    self.diag(
                        "E7016",
                        format!(
                            "The type “{name}” doesn't take type arguments, but got {}.",
                            args.len()
                        ),
                        format!(
                            "نوع «{name}» آرگومان نوع نمی‌گیرد، اما {} دریافت شد.",
                            args.len()
                        ),
                        None,
                        None,
                    );
                }
                match name {
                    "number" => Type::Number,
                    "text" => Type::Text,
                    "boolean" => Type::Boolean,
                    "any" => Type::Any,
                    _ => Type::Null,
                }
            }
            "list" | "map" => {
                if args.len() != 1 {
                    self.diag(
                        "E7016",
                        format!("“{name}” needs exactly one type argument, like “{name}<number>”, but got {}.", args.len()),
                        format!("«{name}» به دقیقاً یک آرگومان نوع نیاز دارد، مثل «{name}<number>»، اما {} دریافت شد.", args.len()),
                        Some(("Write list<number> for a list of numbers.", "برای فهرستی از عددها list<number> بنویسید.")),
                        Some(self.example_let("items", &format!("{name}<number>"), "[]")),
                    );
                    let inner = args
                        .first()
                        .map(|a| self.resolve_annotation(a))
                        .unwrap_or(Type::Any);
                    return if name == "list" {
                        Type::List(Box::new(inner))
                    } else {
                        Type::Map(Box::new(inner))
                    };
                }
                let inner = args
                    .first()
                    .map(|a| self.resolve_annotation(a))
                    .unwrap_or(Type::Any);
                if name == "list" {
                    Type::List(Box::new(inner))
                } else {
                    Type::Map(Box::new(inner))
                }
            }
            other => {
                if self
                    .language
                    .types
                    .structs
                    .iter()
                    .any(|item| item.name == other)
                {
                    if !args.is_empty() {
                        self.diag(
                            "E7016",
                            format!("The struct type “{other}” doesn't take type arguments."),
                            format!("نوع ساختار «{other}» آرگومان نوع نمی‌گیرد."),
                            None,
                            None,
                        );
                    }
                    return Type::Struct(other.to_string());
                }
                if self
                    .language
                    .types
                    .enums
                    .iter()
                    .any(|item| item.name == other)
                {
                    if !args.is_empty() {
                        self.diag(
                            "E7016",
                            format!("The enum type “{other}” doesn't take type arguments."),
                            format!("نوع شمارشی «{other}» آرگومان نوع نمی‌گیرد."),
                            None,
                            None,
                        );
                    }
                    return Type::Enum(other.to_string());
                }
                if let Some(union_def) = self
                    .language
                    .types
                    .unions
                    .iter()
                    .find(|item| item.name == other)
                {
                    if !args.is_empty() {
                        self.diag(
                            "E7016",
                            format!("The union type “{other}” doesn't take type arguments."),
                            format!("نوع اتحاد «{other}» آرگومان نوع نمی‌گیرد."),
                            None,
                            None,
                        );
                    }
                    let mut members = Vec::new();
                    for member in union_def.types.clone() {
                        if let Ok(expr) = parse_type_expr_string(&member) {
                            let ty = self.resolve_annotation_silent(&expr);
                            let parts = match ty {
                                Type::Union(inner) => inner,
                                other => vec![other],
                            };
                            for part in parts {
                                if !members.contains(&part) {
                                    members.push(part);
                                }
                            }
                        }
                    }
                    return self.make_union(members);
                }
                self.diag(
                    "E7003",
                    format!("I don't know the type “{other}”. Check the spelling or add it in Design choices → Custom types."),
                    format!("نوع «{other}» را نمی‌شناسم. املا را بررسی کنید یا آن را در انتخاب‌های طراحی → نوع‌های سفارشی اضافه کنید."),
                    Some(("Built-in types are number, text, boolean, list<...>, map<...> and any.", "نوع‌های درون‌ساخت number، text، boolean، list<...>، map<...> و any هستند.")),
                    Some(self.example_let("score", "number", "1")),
                );
                Type::Any
            }
        }
    }

    fn define(&mut self, name: String, ty: Type) {
        if let Some(scope) = self.scopes.last_mut() {
            scope.insert(name, ty);
        }
    }

    fn lookup(&self, name: &str) -> Option<Type> {
        for scope in self.scopes.iter().rev() {
            if let Some(ty) = scope.get(name) {
                return Some(ty.clone());
            }
        }
        None
    }

    fn check_statements(&mut self, statements: &[Statement]) {
        for statement in statements {
            if let Statement::Function {
                name, line, column, ..
            } = statement
            {
                self.current_line = *line;
                self.current_column = *column;
                let sig = self.signature_for(statement);
                self.functions.insert(name.clone(), sig);
            }
        }
        for statement in statements {
            self.check_statement(statement);
        }
    }

    fn signature_for(&mut self, statement: &Statement) -> FunctionSig {
        let Statement::Function {
            params,
            type_params,
            param_types,
            return_type,
            ..
        } = statement
        else {
            return FunctionSig {
                type_params: Vec::new(),
                params: Vec::new(),
                ret: Type::Any,
            };
        };
        let saved = std::mem::take(&mut self.current_type_params);
        self.current_type_params = type_params.clone();
        let mut resolved_params = Vec::new();
        for (index, param) in params.iter().enumerate() {
            let annotation = param_types.get(index).and_then(|item| item.as_ref());
            match annotation {
                Some(expr) => resolved_params.push(self.resolve_annotation(expr)),
                None => {
                    if self.language.typing == TypingMode::Strict {
                        self.diag(
                            "E7002",
                            format!("Strict mode needs a type for the parameter “{param}”. Add “: number” or another type after it."),
                            format!("حالت سخت‌گیر برای پارامتر «{param}» به نوع نیاز دارد. بعد از آن «: number» یا نوع دیگری اضافه کنید."),
                            Some(("For example: function greet(name: text)", "برای نمونه: function greet(name: text)")),
                            Some(format!("{} greet(name: text)", self.word("function"))),
                        );
                    }
                    resolved_params.push(Type::Any);
                }
            }
        }
        let ret = match return_type {
            Some(expr) => self.resolve_annotation(expr),
            None => Type::Any,
        };
        self.current_type_params = saved;
        FunctionSig {
            type_params: type_params.clone(),
            params: resolved_params,
            ret,
        }
    }

    fn check_statement(&mut self, statement: &Statement) {
        match statement {
            Statement::Let {
                name,
                value,
                type_annotation,
                line,
                column,
            } => {
                self.current_line = *line;
                self.current_column = *column;
                let actual = self.infer_expr(value);
                let stored = match type_annotation {
                    Some(annotation) => {
                        let expected = self.resolve_annotation(annotation);
                        let example = self.example_let(
                            name,
                            &self.format_type(&expected),
                            &self.example_for_type(&expected),
                        );
                        self.check_assignable(
                            &expected,
                            &actual,
                            "E7008",
                            "a variable of type",
                            "متغیری از نوع",
                            Some(example),
                        );
                        expected
                    }
                    None => {
                        if self.language.typing == TypingMode::Strict {
                            let inferred_text = self.format_type(&actual);
                            self.diag(
                                "E7001",
                                format!("Strict mode needs a type for “{name}”. Add “: {inferred_text}” after the name."),
                                format!("حالت سخت‌گیر برای «{name}» به نوع نیاز دارد. بعد از نام «: {inferred_text}» اضافه کنید."),
                                Some(("You can also write “: any” to allow any value.", "می‌توانید «: any» هم بنویسید تا هر مقداری مجاز باشد.")),
                                Some(self.example_let(name, &inferred_text, "1")),
                            );
                        }
                        actual
                    }
                };
                self.define(name.clone(), stored.clone());
                if self.scopes.len() == 1 {
                    self.inferred.insert(name.clone(), stored);
                }
            }
            Statement::Assign {
                name,
                value,
                line,
                column,
            } => {
                self.current_line = *line;
                self.current_column = *column;
                let actual = self.infer_expr(value);
                match self.lookup(name) {
                    Some(expected) => {
                        let example = self.example_let(
                            name,
                            &self.format_type(&expected),
                            &self.example_for_type(&expected),
                        );
                        self.check_assignable(
                            &expected,
                            &actual,
                            "E7008",
                            "this variable",
                            "این متغیر",
                            Some(example),
                        );
                    }
                    None => {
                        self.diag(
                            "E7004",
                            format!(
                                "I couldn't find the variable “{name}”. Declare it first with let."
                            ),
                            format!("متغیر «{name}» را پیدا نکردم. اول آن را با let تعریف کنید."),
                            Some((
                                "Use let before assigning to a new name.",
                                "قبل از مقداردهی به نام جدید از let استفاده کنید.",
                            )),
                            Some(self.example_let(name, "number", "1")),
                        );
                    }
                }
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
                let index_ty = self.infer_expr(index);
                let value_ty = self.infer_expr(value);
                match self.lookup(name) {
                    Some(Type::List(inner)) => {
                        if !self.assignable(&Type::Number, &index_ty) {
                            self.index_error("A list index must be a number", &index_ty);
                        }
                        let item_type = *inner;
                        let example = self.example_let(
                            "item",
                            &self.format_type(&item_type),
                            &self.example_for_type(&item_type),
                        );
                        self.check_assignable(
                            &item_type,
                            &value_ty,
                            "E7008",
                            "this list item",
                            "این آیتم فهرست",
                            Some(example),
                        );
                    }
                    Some(Type::Map(inner)) => {
                        if !self.assignable(&Type::Text, &index_ty) {
                            self.index_error("A map key must be text", &index_ty);
                        }
                        let item_type = *inner;
                        let example = self.example_let(
                            "item",
                            &self.format_type(&item_type),
                            &self.example_for_type(&item_type),
                        );
                        self.check_assignable(
                            &item_type,
                            &value_ty,
                            "E7008",
                            "this map value",
                            "این مقدار نگاشت",
                            Some(example),
                        );
                    }
                    Some(other) => {
                        let text = self.format_type(&other);
                        self.diag(
                            "E7021",
                            format!("Only lists and maps can be updated by index, not “{text}”."),
                            format!(
                                "فقط فهرست و نگاشت را می‌توان با اندیس به‌روز کرد، نه «{text}» را."
                            ),
                            None,
                            None,
                        );
                    }
                    None => {
                        self.diag(
                            "E7004",
                            format!(
                                "I couldn't find the variable “{name}”. Declare it first with let."
                            ),
                            format!("متغیر «{name}» را پیدا نکردم. اول آن را با let تعریف کنید."),
                            Some((
                                "Use let before assigning to a new name.",
                                "قبل از مقداردهی به نام جدید از let استفاده کنید.",
                            )),
                            Some(self.example_let(name, "number", "1")),
                        );
                    }
                }
            }
            Statement::Print {
                value,
                line,
                column,
            } => {
                self.current_line = *line;
                self.current_column = *column;
                let _ = self.infer_expr(value);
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
                let _ = self.infer_expr(condition);
                for item in then_branch {
                    self.check_statement(item);
                }
                for item in else_branch {
                    self.check_statement(item);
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
                let _ = self.infer_expr(condition);
                for item in body {
                    self.check_statement(item);
                }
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
                if self.checked_functions.contains(name) {
                    return;
                }
                self.checked_functions.insert(name.clone());
                let sig = match self.functions.get(name).cloned() {
                    Some(existing) => existing,
                    None => {
                        let created = self.signature_for(statement);
                        self.functions.insert(name.clone(), created.clone());
                        created
                    }
                };
                let saved_return = self.current_return.clone();
                let saved_params = std::mem::take(&mut self.current_type_params);
                self.current_type_params = sig.type_params.clone();
                self.current_return = Some(sig.ret.clone());
                self.scopes.push(HashMap::new());
                for (index, param) in params.iter().enumerate() {
                    let ty = sig.params.get(index).cloned().unwrap_or(Type::Any);
                    self.define(param.clone(), ty);
                }
                for item in body {
                    self.check_statement(item);
                }
                self.scopes.pop();
                self.current_return = saved_return;
                self.current_type_params = saved_params;
            }
            Statement::Return {
                value,
                line,
                column,
            } => {
                self.current_line = *line;
                self.current_column = *column;
                let actual = match value {
                    Some(expr) => self.infer_expr(expr),
                    None => Type::Null,
                };
                if let Some(expected) = self.current_return.clone() {
                    let example = format!(
                        "{} {}",
                        self.word("return"),
                        self.example_for_type(&expected)
                    );
                    self.check_assignable(
                        &expected,
                        &actual,
                        "E7014",
                        "the function return type",
                        "نوع بازگشتی تابع",
                        Some(example),
                    );
                }
            }
            Statement::Error => {}
        }
    }

    fn example_for_type(&self, ty: &Type) -> String {
        match ty {
            Type::Number => "1".to_string(),
            Type::Text => "\"hello\"".to_string(),
            Type::Boolean => self.word("true"),
            Type::List(_) => "[]".to_string(),
            Type::Map(_) => "{ \"key\": 1 }".to_string(),
            Type::Struct(name) => {
                if let Some(def) = self
                    .language
                    .types
                    .structs
                    .iter()
                    .find(|item| item.name == *name)
                {
                    let fields: Vec<String> = def
                        .fields
                        .iter()
                        .map(|field| {
                            let field_ty = parse_type_expr_string(&field.type_name)
                                .ok()
                                .map(|expr| self.resolve_annotation_silent(&expr))
                                .unwrap_or(Type::Any);
                            format!("{}: {}", field.name, self.example_for_type(&field_ty))
                        })
                        .collect();
                    format!("{name} {{ {} }}", fields.join(", "))
                } else {
                    name.clone()
                }
            }
            Type::Enum(name) => {
                if let Some(def) = self
                    .language
                    .types
                    .enums
                    .iter()
                    .find(|item| item.name == *name)
                {
                    format!(
                        "{}.{}",
                        name,
                        def.variants
                            .first()
                            .cloned()
                            .unwrap_or_else(|| "A".to_string())
                    )
                } else {
                    name.clone()
                }
            }
            _ => "null".to_string(),
        }
    }

    fn infer_expr(&mut self, expr: &Expr) -> Type {
        match expr {
            Expr::Number { .. } => Type::Number,
            Expr::String { .. } => Type::Text,
            Expr::Boolean { .. } => Type::Boolean,
            Expr::Null => Type::Null,
            Expr::Error => Type::Any,
            Expr::Identifier { name } => match self.lookup(name) {
                Some(ty) => ty,
                None => {
                    self.diag(
                        "E7004",
                        format!("I couldn't find the variable “{name}”. Declare it first with let or check the spelling."),
                        format!("متغیر «{name}» را پیدا نکردم. اول آن را با let تعریف کنید یا املا را بررسی کنید."),
                        Some(("Names are case-sensitive.", "نام‌ها به بزرگی و کوچکی حرف حساس‌اند.")),
                        Some(self.example_let(name, "number", "1")),
                    );
                    Type::Any
                }
            },
            Expr::List { items } => {
                let types: Vec<Type> = items.iter().map(|item| self.infer_expr(item)).collect();
                Type::List(Box::new(self.merge_types(&types)))
            }
            Expr::Map { entries } => {
                let types: Vec<Type> = entries
                    .iter()
                    .map(|entry| self.infer_expr(&entry.value))
                    .collect();
                Type::Map(Box::new(self.merge_types(&types)))
            }
            Expr::Unary { op, operand } => {
                let ty = self.infer_expr(operand);
                if op == "-" {
                    if !self.assignable(&Type::Number, &ty) {
                        self.operator_error("-", &Type::Number, &ty);
                    }
                    return Type::Number;
                }
                Type::Boolean
            }
            Expr::Binary { op, left, right } => {
                if matches!(op.as_str(), "and" | "or" | "==" | "!=") {
                    let _ = self.infer_expr(left);
                    let _ = self.infer_expr(right);
                    return Type::Boolean;
                }
                let left_ty = self.infer_expr(left);
                let right_ty = self.infer_expr(right);
                self.infer_binary(op, &left_ty, &right_ty)
            }
            Expr::Call { callee, args } => {
                let arg_types: Vec<Type> = args.iter().map(|arg| self.infer_expr(arg)).collect();
                self.check_call(callee, &arg_types)
            }
            Expr::Index { target, index } => {
                let target_ty = self.infer_expr(target);
                let index_ty = self.infer_expr(index);
                match target_ty {
                    Type::List(inner) => {
                        if !self.assignable(&Type::Number, &index_ty) {
                            self.index_error("A list index must be a number", &index_ty);
                        }
                        *inner
                    }
                    Type::Text => {
                        if !self.assignable(&Type::Number, &index_ty) {
                            self.index_error("A text index must be a number", &index_ty);
                        }
                        Type::Text
                    }
                    Type::Map(value) => {
                        if !self.assignable(&Type::Text, &index_ty) {
                            self.index_error("A map key must be text", &index_ty);
                        }
                        *value
                    }
                    Type::Any => Type::Any,
                    other => {
                        let text = self.format_type(&other);
                        self.diag(
                            "E7020",
                            format!("Only lists, maps and text can be indexed, not “{text}”."),
                            format!(
                                "فقط فهرست، نگاشت و متن را می‌توان اندیس‌گذاری کرد، نه «{text}» را."
                            ),
                            None,
                            None,
                        );
                        Type::Any
                    }
                }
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
                            return Type::Enum(name.clone());
                        }
                        self.diag(
                            "E7013",
                            format!("The enum “{name}” has no variant called “{property}”."),
                            format!("شمارشی «{name}» حالتی به نام «{property}» ندارد."),
                            Some((
                                "Pick one of the variants defined in Custom types.",
                                "یکی از حالت‌های تعریف‌شده در نوع‌های سفارشی را انتخاب کنید.",
                            )),
                            Some(format!(
                                "{} mood: {name}.{}",
                                self.word("let"),
                                enum_def
                                    .variants
                                    .first()
                                    .cloned()
                                    .unwrap_or_else(|| "A".to_string())
                            )),
                        );
                        return Type::Enum(name.clone());
                    }
                }
                let target_ty = self.infer_expr(target);
                match target_ty {
                    Type::Struct(name) => {
                        if let Some(def) = self
                            .language
                            .types
                            .structs
                            .iter()
                            .find(|item| item.name == name)
                        {
                            if let Some(field) =
                                def.fields.iter().find(|field| field.name == *property)
                            {
                                return parse_type_expr_string(&field.type_name)
                                    .ok()
                                    .map(|expr| self.resolve_annotation_silent(&expr))
                                    .unwrap_or(Type::Any);
                            }
                            self.diag(
                                "E7013",
                                format!("The struct “{name}” has no field called “{property}”."),
                                format!("ساختار «{name}» فیلدی به نام «{property}» ندارد."),
                                Some((
                                    "Use one of the fields defined for this struct.",
                                    "از فیلدهای تعریف‌شدهٔ این ساختار استفاده کنید.",
                                )),
                                Some(self.example_let(
                                    "value",
                                    "number",
                                    &format!(
                                            "item.{}",
                                            def.fields
                                                .first()
                                                .map(|f| f.name.as_str())
                                                .unwrap_or("field")
                                        ),
                                )),
                            );
                            Type::Any
                        } else {
                            Type::Any
                        }
                    }
                    Type::Any => Type::Any,
                    other => {
                        let text = self.format_type(&other);
                        self.diag(
                            "E7013",
                            format!("I can't read the field “{property}” from “{text}”. Only structs have fields."),
                            format!("نمی‌توانم فیلد «{property}» را از «{text}» بخوانم. فقط ساختارها فیلد دارند."),
                            None,
                            None,
                        );
                        Type::Any
                    }
                }
            }
            Expr::Struct { type_name, fields } => {
                let definition = self
                    .language
                    .types
                    .structs
                    .iter()
                    .find(|item| item.name == *type_name)
                    .cloned();
                let Some(definition) = definition else {
                    self.diag(
                        "E7012",
                        format!("I couldn't find a struct called “{type_name}”. Add it in Design choices → Custom types or check the spelling."),
                        format!("ساختاری به نام «{type_name}» پیدا نکردم. آن را در انتخاب‌های طراحی → نوع‌های سفارشی اضافه کنید یا املا را بررسی کنید."),
                        None,
                        None,
                    );
                    for entry in fields {
                        let _ = self.infer_expr(&entry.value);
                    }
                    return Type::Any;
                };
                let mut seen = BTreeSet::new();
                for entry in fields {
                    let value_ty = self.infer_expr(&entry.value);
                    if !seen.insert(entry.key.clone()) {
                        self.diag(
                            "E7012",
                            format!("The field “{}” was given more than once.", entry.key),
                            format!("فیلد «{}» بیش از یک بار مقدار گرفت.", entry.key),
                            None,
                            None,
                        );
                        continue;
                    }
                    match definition
                        .fields
                        .iter()
                        .find(|field| field.name == entry.key)
                    {
                        Some(field) => {
                            let expected = parse_type_expr_string(&field.type_name)
                                .ok()
                                .map(|expr| self.resolve_annotation_silent(&expr))
                                .unwrap_or(Type::Any);
                            let example = format!(
                                "{type_name} {{ {}: {} }}",
                                field.name,
                                self.example_for_type(&expected)
                            );
                            self.check_assignable(
                                &expected,
                                &value_ty,
                                "E7012",
                                "the struct field",
                                "فیلد ساختار",
                                Some(example),
                            );
                        }
                        None => {
                            self.diag(
                                "E7012",
                                format!(
                                    "The struct “{type_name}” has no field called “{}”.",
                                    entry.key
                                ),
                                format!("ساختار «{type_name}» فیلدی به نام «{}» ندارد.", entry.key),
                                None,
                                Some(format!(
                                    "{type_name} {{ {}: 1 }}",
                                    definition
                                        .fields
                                        .first()
                                        .map(|f| f.name.as_str())
                                        .unwrap_or("field")
                                )),
                            );
                        }
                    }
                }
                for field in &definition.fields {
                    if !seen.contains(&field.name) {
                        let field_ty = parse_type_expr_string(&field.type_name)
                            .ok()
                            .map(|expr| self.resolve_annotation_silent(&expr))
                            .unwrap_or(Type::Any);
                        self.diag(
                            "E7012",
                            format!(
                                "The struct “{type_name}” needs a value for the field “{}”.",
                                field.name
                            ),
                            format!(
                                "ساختار «{type_name}» به مقداری برای فیلد «{}» نیاز دارد.",
                                field.name
                            ),
                            None,
                            Some(format!(
                                "{type_name} {{ {}: {} }}",
                                field.name,
                                self.example_for_type(&field_ty)
                            )),
                        );
                    }
                }
                Type::Struct(type_name.clone())
            }
        }
    }

    fn index_error(&mut self, en_rule: &str, actual: &Type) {
        let actual_text = self.format_type(actual);
        self.diag(
            "E7020",
            format!("{en_rule}, but got “{actual_text}”."),
            format!("{en_rule}، اما «{actual_text}» دریافت شد."),
            Some((
                "Use whole numbers for lists/text and text keys for maps.",
                "برای فهرست و متن از عدد صحیح و برای نگاشت از کلید متنی استفاده کنید.",
            )),
            Some(self.example_let("item", "number", "items[0]")),
        );
    }

    fn operator_error(&mut self, op: &str, expected: &Type, actual: &Type) {
        let expected_text = self.format_type(expected);
        let actual_text = self.format_type(actual);
        self.diag(
            "E7009",
            format!("The operator “{op}” needs “{expected_text}”, but got “{actual_text}”. Change one of the values so both sides use the same kind of type."),
            format!("عملگر «{op}» به «{expected_text}» نیاز دارد، اما «{actual_text}» دریافت شد. یکی از مقدارها را طوری تغییر دهید که دو طرف از یک نوع باشند."),
            Some(("Numbers work with + - * / %, and text joins only with text + text.", "عددها با + - * / % کار می‌کنند و متن فقط با متن + متن الحاق می‌شود.")),
            Some(self.example_let("result", &expected_text, "1")),
        );
    }

    fn infer_binary(&mut self, op: &str, left: &Type, right: &Type) -> Type {
        match op {
            "+" => {
                if (matches!(left, Type::Number) && matches!(right, Type::Number))
                    || (matches!(left, Type::Any) && matches!(right, Type::Any))
                {
                    return Type::Number;
                }
                if (matches!(left, Type::Text) && matches!(right, Type::Text))
                    || (matches!(left, Type::Text) && matches!(right, Type::Any))
                    || (matches!(left, Type::Any) && matches!(right, Type::Text))
                {
                    return Type::Text;
                }
                if matches!(left, Type::Number) && matches!(right, Type::Any) {
                    return Type::Number;
                }
                if matches!(left, Type::Any) && matches!(right, Type::Number) {
                    return Type::Number;
                }
                let (expected, actual) = if matches!(left, Type::Number | Type::Text) {
                    (left.clone(), right.clone())
                } else {
                    (right.clone(), left.clone())
                };
                self.operator_error("+", &expected, &actual);
                expected
            }
            "-" | "*" | "/" | "%" => {
                if matches!(left, Type::Number | Type::Any)
                    && matches!(right, Type::Number | Type::Any)
                {
                    return Type::Number;
                }
                let (expected, actual) = if matches!(left, Type::Number | Type::Any) {
                    (Type::Number, right.clone())
                } else {
                    (Type::Number, left.clone())
                };
                self.operator_error(op, &expected, &actual);
                Type::Number
            }
            "<" | "<=" | ">" | ">=" => {
                if matches!(left, Type::Any) || matches!(right, Type::Any) {
                    return Type::Boolean;
                }
                if (matches!(left, Type::Number) && matches!(right, Type::Number))
                    || (matches!(left, Type::Text) && matches!(right, Type::Text))
                {
                    return Type::Boolean;
                }
                let actual = if matches!(left, Type::Number | Type::Text) {
                    right
                } else {
                    left
                };
                self.operator_error(op, &Type::Number, actual);
                Type::Boolean
            }
            _ => Type::Any,
        }
    }

    fn check_call(&mut self, callee: &str, args: &[Type]) -> Type {
        if let Some(sig) = self.functions.get(callee).cloned() {
            if args.len() != sig.params.len() {
                self.diag(
                    "E7006",
                    format!(
                        "The function “{callee}” needs {} value(s), but got {}.",
                        sig.params.len(),
                        args.len()
                    ),
                    format!(
                        "تابع «{callee}» به {} مقدار نیاز دارد، اما {} دریافت شد.",
                        sig.params.len(),
                        args.len()
                    ),
                    None,
                    Some(format!("{} {callee}(...)", self.word("function"))),
                );
                return sig.ret;
            }
            let mut generic_map: HashMap<String, Type> = HashMap::new();
            for (index, arg) in args.iter().enumerate() {
                let param = sig.params.get(index).cloned().unwrap_or(Type::Any);
                if sig.type_params.is_empty() {
                    let example = self.example_let(
                        "value",
                        &self.format_type(&param),
                        &self.example_for_type(&param),
                    );
                    self.check_assignable(
                        &param,
                        arg,
                        "E7007",
                        "the function argument",
                        "آرگومان تابع",
                        Some(example),
                    );
                } else if !self.bind_generic(&param, arg, &mut generic_map) {
                    let expected_text = self.format_type(&param);
                    let actual_text = self.format_type(arg);
                    self.diag(
                        "E7007",
                        format!("The argument {} of “{callee}” expects “{expected_text}”, but got “{actual_text}”.", index + 1),
                        format!("آرگومان {} تابع «{callee}» انتظار «{expected_text}» دارد، اما «{actual_text}» دریافت شد.", index + 1),
                        Some(("Match the argument type with the parameter type.", "نوع آرگومان را با نوع پارامتر هم‌خوان کنید.")),
                        None,
                    );
                }
            }
            return self.substitute(&sig.ret, &generic_map);
        }
        match callee {
            "len" => {
                if args.len() != 1 {
                    self.diag(
                        "E7006",
                        format!("len needs 1 value, but got {}.", args.len()),
                        format!("len به ۱ مقدار نیاز دارد، اما {} دریافت شد.", args.len()),
                        None,
                        None,
                    );
                    return Type::Number;
                }
                let arg = args.first().cloned().unwrap_or(Type::Any);
                if matches!(arg, Type::List(_) | Type::Map(_) | Type::Text | Type::Any) {
                    return Type::Number;
                }
                let text = self.format_type(&arg);
                self.diag(
                    "E7007",
                    format!("len works on lists, maps and text strings, but got “{text}”."),
                    format!("len روی فهرست، نگاشت و رشتهٔ متنی کار می‌کند، اما «{text}» دریافت شد."),
                    None,
                    Some(format!("{} n = len(\"hello\")", self.word("let"))),
                );
                Type::Number
            }
            "typeOf" => self.check_builtin_call(callee, args, &["any"], Type::Text),
            "assert" => self.check_builtin_call(callee, args, &["any", "text"], Type::Boolean),
            "error" => self.check_builtin_call(callee, args, &["text"], Type::Any),
            "random" => self.check_builtin_call(callee, args, &["number"], Type::Number),
            "randomInt" => {
                self.check_builtin_call(callee, args, &["number", "number", "number"], Type::Number)
            }
            "push" => self.check_builtin_call(
                callee,
                args,
                &["list", "any"],
                Type::List(Box::new(Type::Any)),
            ),
            "reverse" | "sort" => {
                self.check_builtin_call(callee, args, &["list"], Type::List(Box::new(Type::Any)))
            }
            "slice" => self.check_builtin_call(
                callee,
                args,
                &["list", "number", "number"],
                Type::List(Box::new(Type::Any)),
            ),
            "indexOf" => self.check_builtin_call(callee, args, &["list", "any"], Type::Number),
            "keys" | "values" => {
                self.check_builtin_call(callee, args, &["map"], Type::List(Box::new(Type::Any)))
            }
            "hasKey" => self.check_builtin_call(callee, args, &["map", "text"], Type::Boolean),
            "get" => self.check_builtin_call(callee, args, &["map", "text", "any"], Type::Any),
            "abs" | "floor" | "ceil" | "round" | "sqrt" => {
                self.check_builtin_call(callee, args, &["number"], Type::Number)
            }
            "min" | "max" | "pow" => {
                self.check_builtin_call(callee, args, &["number", "number"], Type::Number)
            }
            "clamp" => {
                self.check_builtin_call(callee, args, &["number", "number", "number"], Type::Number)
            }
            "upper" | "lower" | "trim" => {
                self.check_builtin_call(callee, args, &["text"], Type::Text)
            }
            "contains" | "startsWith" | "endsWith" => {
                self.check_builtin_call(callee, args, &["text", "text"], Type::Boolean)
            }
            "replace" => {
                self.check_builtin_call(callee, args, &["text", "text", "text"], Type::Text)
            }
            "split" => self.check_builtin_call(
                callee,
                args,
                &["text", "text"],
                Type::List(Box::new(Type::Text)),
            ),
            "join" => self.check_builtin_call(callee, args, &["list", "text"], Type::Text),
            "substring" => {
                self.check_builtin_call(callee, args, &["text", "number", "number"], Type::Text)
            }
            "toJson" => self.check_builtin_call(callee, args, &["any"], Type::Text),
            "fromJson" => self.check_builtin_call(callee, args, &["text"], Type::Any),
            "toJalali" | "toGregorian" => {
                self.check_builtin_call(callee, args, &["number", "number", "number"], Type::Text)
            }
            "isJalaliLeap" => self.check_builtin_call(callee, args, &["number"], Type::Boolean),
            "sha256" | "base64Encode" | "base64Decode" => {
                self.check_builtin_call(callee, args, &["text"], Type::Text)
            }
            "distance" => self.check_builtin_call(
                callee,
                args,
                &["number", "number", "number", "number"],
                Type::Number,
            ),
            "lerp" => {
                self.check_builtin_call(callee, args, &["number", "number", "number"], Type::Number)
            }
            "sign" => self.check_builtin_call(callee, args, &["number"], Type::Number),
            "rectOverlap" => self.check_builtin_call(callee, args, &["number"; 8], Type::Boolean),
            "circleOverlap" => self.check_builtin_call(callee, args, &["number"; 6], Type::Boolean),
            "sprite" => self.check_builtin_call(
                callee,
                args,
                &["number", "number", "number", "text", "text"],
                Type::Map(Box::new(Type::Any)),
            ),
            "panel" => self.check_builtin_call(
                callee,
                args,
                &["text", "number", "number"],
                Type::Map(Box::new(Type::Any)),
            ),
            "button" => self.check_builtin_call(
                callee,
                args,
                &["text", "number", "number", "number", "number"],
                Type::Map(Box::new(Type::Any)),
            ),
            "textInput" => self.check_builtin_call(
                callee,
                args,
                &["text", "text"],
                Type::Map(Box::new(Type::Any)),
            ),
            "checkbox" => self.check_builtin_call(
                callee,
                args,
                &["text", "boolean"],
                Type::Map(Box::new(Type::Any)),
            ),
            "readFile" | "writeFile" | "fetch" => {
                let expected_count = if callee == "writeFile" { 2 } else { 1 };
                if args.len() != expected_count {
                    self.diag(
                        "E7006",
                        format!(
                            "{callee} needs {expected_count} value(s), but got {}.",
                            args.len()
                        ),
                        format!(
                            "{callee} به {expected_count} مقدار نیاز دارد، اما {} دریافت شد.",
                            args.len()
                        ),
                        None,
                        None,
                    );
                }
                for (index, arg) in args.iter().enumerate().take(expected_count) {
                    if !matches!(arg, Type::Text | Type::Any) {
                        let text = self.format_type(arg);
                        self.diag(
                            "E7007",
                            format!("{callee} needs text for argument {}, but got “{text}”.", index + 1),
                            format!("{callee} برای آرگومان {} به متن نیاز دارد، اما «{text}» دریافت شد.", index + 1),
                            None,
                            None,
                        );
                    }
                }
                if callee == "writeFile" {
                    Type::Boolean
                } else {
                    Type::Text
                }
            }
            other => {
                self.diag(
                    "E7005",
                    format!("I couldn't find a function called “{other}”. Check the spelling or declare it with a function block."),
                    format!("تابعی به نام «{other}» پیدا نکردم. املا را بررسی کنید یا آن را با بلاک تابع تعریف کنید."),
                    Some(("Built-in helpers include len, typeOf, math, strings, JSON, dates, crypto, readFile, writeFile and fetch. Turn packs on in Library packs.", "تابع‌های داخلی شامل len، typeOf، ریاضی، رشته‌ها، JSON، تاریخ، رمزنگاری، readFile، writeFile و fetch هستند. بسته‌ها را در بسته‌های کتابخانه روشن کنید.")),
                    Some(format!("{} {other}(...)", self.word("function"))),
                );
                Type::Any
            }
        }
    }

    fn check_builtin_call(
        &mut self,
        callee: &str,
        args: &[Type],
        params: &[&str],
        ret: Type,
    ) -> Type {
        if args.len() != params.len() {
            self.diag(
                "E7006",
                format!(
                    "{callee} needs {} value(s), but got {}.",
                    params.len(),
                    args.len()
                ),
                format!(
                    "{callee} به {} مقدار نیاز دارد، اما {} دریافت شد.",
                    params.len(),
                    args.len()
                ),
                None,
                None,
            );
            return ret;
        }
        for (index, (expected, arg)) in params.iter().zip(args.iter()).enumerate() {
            if *expected == "any" || matches!(arg, Type::Any) {
                continue;
            }
            let ok = match *expected {
                "list" => matches!(arg, Type::List(_)),
                "map" => matches!(arg, Type::Map(_)),
                "number" => matches!(arg, Type::Number),
                "text" => matches!(arg, Type::Text),
                _ => true,
            };
            if !ok {
                let actual_text = self.format_type(arg);
                let expected_en = if *expected == "list" || *expected == "map" {
                    format!("a {}", expected)
                } else {
                    (*expected).to_string()
                };
                let expected_fa = if *expected == "list" {
                    "فهرست"
                } else if *expected == "map" {
                    "نگاشت"
                } else if *expected == "number" {
                    "عدد"
                } else if *expected == "boolean" {
                    "درست یا نادرست"
                } else {
                    "متن"
                };
                self.diag(
                    "E7007",
                    format!(
                        "{callee} needs {expected_en} for argument {}, but got “{actual_text}”.",
                        index + 1
                    ),
                    format!(
                        "{callee} برای آرگومان {} به {expected_fa} نیاز دارد، اما «{actual_text}» دریافت شد.",
                        index + 1
                    ),
                    None,
                    None,
                );
            }
        }
        ret
    }

    fn bind_generic(&mut self, param: &Type, arg: &Type, map: &mut HashMap<String, Type>) -> bool {
        match param {
            Type::Generic(name) => {
                if let Some(existing) = map.get(name) {
                    self.assignable(existing, arg)
                } else {
                    map.insert(name.clone(), arg.clone());
                    true
                }
            }
            Type::List(inner) => match arg {
                Type::List(actual) => self.bind_generic(inner, actual, map),
                Type::Any => true,
                _ => false,
            },
            Type::Map(inner) => match arg {
                Type::Map(actual) => self.bind_generic(inner, actual, map),
                Type::Any => true,
                _ => false,
            },
            Type::Union(options) => {
                if let Type::Union(actual_options) = arg {
                    actual_options
                        .iter()
                        .all(|actual| self.bind_generic(param, actual, map))
                } else {
                    options.iter().any(|option| {
                        let mut trial = map.clone();
                        if self.bind_generic(option, arg, &mut trial) {
                            *map = trial;
                            true
                        } else {
                            false
                        }
                    })
                }
            }
            other => self.assignable(other, arg),
        }
    }

    fn substitute(&self, ty: &Type, map: &HashMap<String, Type>) -> Type {
        match ty {
            Type::Generic(name) => map.get(name).cloned().unwrap_or(Type::Any),
            Type::List(inner) => Type::List(Box::new(self.substitute(inner, map))),
            Type::Map(inner) => Type::Map(Box::new(self.substitute(inner, map))),
            Type::Union(options) => self.make_union(
                options
                    .iter()
                    .map(|option| self.substitute(option, map))
                    .collect(),
            ),
            other => other.clone(),
        }
    }
}

fn parse_type_expr_string(input: &str) -> Result<TypeExpr, ()> {
    let chars: Vec<char> = input.chars().collect();
    let mut pos = 0usize;
    let expr = parse_type_union(&chars, &mut pos)?;
    skip_ws(&chars, &mut pos);
    if pos != chars.len() {
        return Err(());
    }
    Ok(expr)
}

fn skip_ws(chars: &[char], pos: &mut usize) {
    while *pos < chars.len() && chars[*pos].is_whitespace() {
        *pos += 1;
    }
}

fn parse_type_union(chars: &[char], pos: &mut usize) -> Result<TypeExpr, ()> {
    let mut options = vec![parse_type_postfix(chars, pos)?];
    loop {
        skip_ws(chars, pos);
        if chars.get(*pos) == Some(&'|') {
            *pos += 1;
            options.push(parse_type_postfix(chars, pos)?);
        } else {
            break;
        }
    }
    if options.len() == 1 {
        Ok(options.pop().unwrap_or(TypeExpr::Named {
            name: "any".to_string(),
            args: vec![],
        }))
    } else {
        Ok(TypeExpr::Union { options })
    }
}

fn parse_type_postfix(chars: &[char], pos: &mut usize) -> Result<TypeExpr, ()> {
    let base = parse_type_primary(chars, pos)?;
    skip_ws(chars, pos);
    if chars.get(*pos) == Some(&'?') {
        *pos += 1;
        Ok(TypeExpr::Nullable {
            inner: Box::new(base),
        })
    } else {
        Ok(base)
    }
}

fn parse_type_primary(chars: &[char], pos: &mut usize) -> Result<TypeExpr, ()> {
    skip_ws(chars, pos);
    let start = *pos;
    while *pos < chars.len() && (chars[*pos].is_alphanumeric() || chars[*pos] == '_') {
        *pos += 1;
    }
    if start == *pos {
        return Err(());
    }
    let name: String = chars[start..*pos].iter().collect();
    skip_ws(chars, pos);
    let mut args = Vec::new();
    if chars.get(*pos) == Some(&'<') {
        *pos += 1;
        loop {
            args.push(parse_type_union(chars, pos)?);
            skip_ws(chars, pos);
            if chars.get(*pos) == Some(&',') {
                *pos += 1;
            } else {
                break;
            }
        }
        if chars.get(*pos) != Some(&'>') {
            return Err(());
        }
        *pos += 1;
    }
    Ok(TypeExpr::Named { name, args })
}
