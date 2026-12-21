//! AST, tokens and parser diagnostics shared by the compiler stages.

use serde::{Deserialize, Serialize};
use syntaxia_ir::{LocalizedText, Severity};

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Program {
    pub statements: Vec<Statement>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum Statement {
    Let {
        name: String,
        value: Expr,
    },
    Assign {
        name: String,
        value: Expr,
    },
    Print {
        value: Expr,
    },
    If {
        condition: Expr,
        #[serde(rename = "thenBranch")]
        then_branch: Vec<Statement>,
        #[serde(rename = "elseBranch")]
        else_branch: Vec<Statement>,
    },
    While {
        condition: Expr,
        body: Vec<Statement>,
    },
    Function {
        name: String,
        params: Vec<String>,
        body: Vec<Statement>,
    },
    Return {
        value: Option<Expr>,
    },
    Error,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum Expr {
    Number {
        value: f64,
    },
    String {
        value: String,
    },
    Boolean {
        value: bool,
    },
    Identifier {
        name: String,
    },
    List {
        items: Vec<Expr>,
    },
    Map {
        entries: Vec<MapEntry>,
    },
    Unary {
        op: String,
        operand: Box<Expr>,
    },
    Binary {
        op: String,
        left: Box<Expr>,
        right: Box<Expr>,
    },
    Call {
        callee: String,
        args: Vec<Expr>,
    },
    Error,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MapEntry {
    pub key: String,
    pub value: Expr,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ParseDiagnostic {
    pub code: String,
    pub severity: Severity,
    pub line: usize,
    pub column: usize,
    pub message: LocalizedText,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub hint: Option<LocalizedText>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TokenView {
    pub kind: String,
    pub text: String,
    pub line: usize,
    pub column: usize,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ParseResult {
    pub ok: bool,
    pub program: Program,
    pub diagnostics: Vec<ParseDiagnostic>,
    pub tokens: Vec<TokenView>,
}

impl ParseResult {
    pub fn statement_kinds(&self) -> Vec<String> {
        self.program
            .statements
            .iter()
            .map(statement_kind)
            .map(str::to_string)
            .collect()
    }
}

pub fn statement_kind(statement: &Statement) -> &'static str {
    match statement {
        Statement::Let { .. } => "let",
        Statement::Assign { .. } => "assign",
        Statement::Print { .. } => "print",
        Statement::If { .. } => "if",
        Statement::While { .. } => "while",
        Statement::Function { .. } => "function",
        Statement::Return { .. } => "return",
        Statement::Error => "error",
    }
}
