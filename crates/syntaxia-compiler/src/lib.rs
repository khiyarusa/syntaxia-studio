//! IR-driven compiler front-end: grammar generation, lexing and parsing.
//!
//! Every language construct comes from the Language Definition IR, and user
//! source never panics the parser: problems become friendly bilingual
//! diagnostics with line/column positions and actionable hints.

pub mod ast;
mod grammar;
mod lexer;
mod parser;

pub use ast::{
    statement_kind, Expr, MapEntry, ParseDiagnostic, ParseResult, Program, Statement, TokenView,
    TypeExpr,
};
pub use grammar::generate_grammar;
pub use lexer::{lex_program, LexResult};
pub use parser::parse_program;
