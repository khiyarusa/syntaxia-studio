//! Recursive-descent parser generated from the Language Definition IR.
//! Produces friendly bilingual diagnostics with error recovery; never panics.

use syntaxia_ir::{
    default_keyword, Associativity, KeywordLanguage, LanguageDefinition, SyntaxStyle,
};

use crate::ast::{Expr, MapEntry, ParseDiagnostic, ParseResult, Program, Statement, TypeExpr};
use crate::lexer::{diagnostic, lex, Token, TokenKind};

/// Parse a program written in the user's language.
///
/// requires: any language IR + any source text/bytes-as-str, untrusted.
/// ensures: returns an AST plus diagnostics with line/column >= 1 and
/// bilingual messages; never panics; recovery reports useful errors without a
/// 50-error cascade; deterministic ordering.
pub fn parse_program(language: &LanguageDefinition, source: &str) -> ParseResult {
    let (tokens, mut diagnostics) = lex(language, source);
    let token_views = tokens.iter().filter_map(Token::view).collect();
    let mut parser = Parser {
        language,
        tokens,
        pos: 0,
        diagnostics: Vec::new(),
        function_depth: 0,
        nesting: 0,
        block_nesting: 0,
    };
    let statements = parser.parse_statements_top();
    diagnostics.extend(parser.diagnostics);
    diagnostics.sort_by_key(|item| (item.line, item.column));
    debug_assert!(diagnostics.iter().all(|d| d.line >= 1 && d.column >= 1));
    ParseResult {
        ok: diagnostics.is_empty(),
        program: Program { statements },
        diagnostics,
        tokens: token_views,
    }
}

struct Parser<'a> {
    language: &'a LanguageDefinition,
    tokens: Vec<Token>,
    pos: usize,
    diagnostics: Vec<ParseDiagnostic>,
    function_depth: usize,
    nesting: usize,
    block_nesting: usize,
}

const MAX_NESTING: usize = 201;
const MAX_BLOCK_NESTING: usize = 64;

impl<'a> Parser<'a> {
    /// Guards recursion so deeply nested input yields a diagnostic instead of
    /// overflowing the stack (a panic is always a bug).
    fn enter_nesting(&mut self) -> bool {
        if self.nesting >= MAX_NESTING {
            let token = self.peek().clone();
            self.error(
                "E5013",
                &token,
                "This part is nested too deeply. Split it into smaller lines or names to make it easier to read."
                    .to_string(),
                "این بخش بیش از حد تو در تو است. آن را به خط‌ها یا نام‌های کوچک‌تر تقسیم کن تا خواناتر شود."
                    .to_string(),
                Some((
                    "Simplify deeply nested brackets, blocks or expressions.".to_string(),
                    "پرانتزها، بلاک‌ها یا عبارت‌های خیلی تو در تو را ساده کن.".to_string(),
                )),
            );
            if !matches!(token.kind, TokenKind::Eof) {
                self.advance();
            }
            return false;
        }
        self.nesting += 1;
        true
    }

    fn peek(&self) -> &Token {
        self.tokens
            .get(self.pos.min(self.tokens.len().saturating_sub(1)))
            .expect("lexer always emits an EOF token")
    }

    fn peek_n(&self, offset: usize) -> &Token {
        self.tokens
            .get((self.pos + offset).min(self.tokens.len().saturating_sub(1)))
            .expect("lexer always emits an EOF token")
    }

    fn advance(&mut self) -> Token {
        let token = self.peek().clone();
        if self.pos < self.tokens.len() {
            self.pos += 1;
        }
        token
    }

    fn is_eof(&self) -> bool {
        matches!(self.peek().kind, TokenKind::Eof)
    }

    fn word(&self, role: &str) -> String {
        if let Some(keyword) = self.language.keywords.get(role) {
            let value = match self.language.keyword_language {
                KeywordLanguage::En => &keyword.en,
                KeywordLanguage::Fa => &keyword.fa,
            };
            if !value.trim().is_empty() {
                return value.clone();
            }
        }
        match self.language.keyword_language {
            KeywordLanguage::En => default_keyword(role, KeywordLanguage::En),
            KeywordLanguage::Fa => default_keyword(role, KeywordLanguage::Fa),
        }
    }

    fn display_en(token: &Token) -> String {
        match token.kind {
            TokenKind::Eof => "the end of the program".to_string(),
            TokenKind::Newline => "the end of the line".to_string(),
            _ => format!("“{}”", token.text),
        }
    }

    fn display_fa(token: &Token) -> String {
        match token.kind {
            TokenKind::Eof => "پایان برنامه".to_string(),
            TokenKind::Newline => "پایان خط".to_string(),
            _ => format!("«{}»", token.text),
        }
    }

    fn error(
        &mut self,
        code: &str,
        token: &Token,
        en: String,
        fa: String,
        hint: Option<(String, String)>,
    ) {
        if self.diagnostics.len() >= 100 {
            return;
        }
        self.diagnostics
            .push(diagnostic(code, token.line, token.column, en, fa, hint));
    }

    fn feature_error(&mut self, feature: &str, token: &Token) {
        let (en, fa) = match feature {
            "functions" => (
                "Functions are turned off in this language. Turn functions on in Design choices or remove this usage.".to_string(),
                "توابع در این زبان خاموش‌اند. توابع را در انتخاب‌های طراحی روشن کنید یا این بخش را بردارید.".to_string(),
            ),
            "lists" => (
                "Lists are turned off in this language. Turn lists on in Design choices or remove this list.".to_string(),
                "فهرست‌ها در این زبان خاموش‌اند. فهرست‌ها را در انتخاب‌های طراحی روشن کنید یا این فهرست را بردارید.".to_string(),
            ),
            "maps" => (
                "Maps are turned off in this language. Turn maps on in Design choices or remove this map.".to_string(),
                "نگاشت‌ها در این زبان خاموش‌اند. نگاشت‌ها را در انتخاب‌های طراحی روشن کنید یا این نگاشت را بردارید.".to_string(),
            ),
            _ => (
                "This feature is turned off in this language. Turn it on in Design choices or remove this usage.".to_string(),
                "این قابلیت در این زبان خاموش است. آن را در انتخاب‌های طراحی روشن کنید یا این بخش را بردارید.".to_string(),
            ),
        };
        let hint = Some((
            "Design choices → Language features".to_string(),
            "انتخاب‌های طراحی → قابلیت‌های زبان".to_string(),
        ));
        self.error("E5006", token, en, fa, hint);
    }

    fn operator_error(&mut self, group: &str, token: &Token) {
        let (en, fa) = match group {
            "arithmetic" => (
                "Arithmetic operators are turned off in this language. Turn them on in Design choices or rewrite this expression.".to_string(),
                "عملگرهای حسابی در این زبان خاموش‌اند. آن‌ها را در انتخاب‌های طراحی روشن کنید یا این عبارت را تغییر دهید.".to_string(),
            ),
            "comparison" => (
                "Comparison operators are turned off in this language. Turn them on in Design choices or rewrite this expression.".to_string(),
                "عملگرهای مقایسه در این زبان خاموش‌اند. آن‌ها را در انتخاب‌های طراحی روشن کنید یا این عبارت را تغییر دهید.".to_string(),
            ),
            "logical" => (
                "Logic operators are turned off in this language. Turn them on in Design choices or rewrite this expression.".to_string(),
                "عملگرهای منطقی در این زبان خاموش‌اند. آن‌ها را در انتخاب‌های طراحی روشن کنید یا این عبارت را تغییر دهید.".to_string(),
            ),
            "assignment" => (
                "Assignment is turned off in this language. Turn Assignment on in Design choices or remove this line.".to_string(),
                "انتساب در این زبان خاموش است. آن را در انتخاب‌های طراحی روشن کنید یا این خط را بردارید.".to_string(),
            ),
            _ => (
                "This operator group is turned off in this language. Turn it on in Design choices.".to_string(),
                "این گروه عملگر در این زبان خاموش است. آن را در انتخاب‌های طراحی روشن کنید.".to_string(),
            ),
        };
        let hint = Some((
            "Design choices → Operators".to_string(),
            "انتخاب‌های طراحی → عملگرها".to_string(),
        ));
        self.error("E5007", token, en, fa, hint);
    }

    fn skip_separators(&mut self) {
        while matches!(self.peek().kind, TokenKind::Newline | TokenKind::Semicolon) {
            self.advance();
        }
    }

    fn is_statement_starter(token: &Token) -> bool {
        matches!(
            &token.kind,
            TokenKind::Keyword(role)
                if matches!(
                    role.as_str(),
                    "let" | "print" | "if" | "while" | "function" | "return"
                )
        )
    }

    fn is_expression_stopper(token: &Token) -> bool {
        matches!(
            token.kind,
            TokenKind::Newline
                | TokenKind::Dedent
                | TokenKind::Eof
                | TokenKind::RBrace
                | TokenKind::RParen
                | TokenKind::RBracket
                | TokenKind::Semicolon
                | TokenKind::Comma
                | TokenKind::Colon
        ) || Self::is_statement_starter(token)
            || matches!(&token.kind, TokenKind::Keyword(role) if role == "else")
    }

    fn recover_statement(&mut self) {
        while !self.is_eof() {
            let token = self.peek().clone();
            if matches!(
                token.kind,
                TokenKind::Newline | TokenKind::Dedent | TokenKind::RBrace | TokenKind::Semicolon
            ) || Self::is_statement_starter(&token)
            {
                break;
            }
            self.advance();
        }
    }

    fn parse_statements_top(&mut self) -> Vec<Statement> {
        let mut statements = Vec::new();
        loop {
            self.skip_separators();
            if self.is_eof() {
                break;
            }
            if matches!(self.peek().kind, TokenKind::Indent | TokenKind::Dedent) {
                let token = self.advance();
                self.error(
                    "E5004",
                    &token,
                    "The indentation here doesn't match any block.".to_string(),
                    "تورفتگی اینجا با هیچ بلاکی هم‌خوانی ندارد.".to_string(),
                    Some((
                        "Check the spaces at the start of the line.".to_string(),
                        "فاصله‌های ابتدای خط را بررسی کنید.".to_string(),
                    )),
                );
                continue;
            }
            let start = self.pos;
            if let Some(statement) = self.parse_statement() {
                statements.push(statement);
            }
            if self.pos == start {
                let token = self.advance();
                if matches!(token.kind, TokenKind::Eof) {
                    break;
                }
            }
        }
        statements
    }

    fn parse_statement(&mut self) -> Option<Statement> {
        let token = self.peek().clone();
        match &token.kind {
            TokenKind::Keyword(role) if role == "let" => self.parse_let(),
            TokenKind::Keyword(role) if role == "print" => self.parse_print(),
            TokenKind::Keyword(role) if role == "if" => Some(self.parse_if()),
            TokenKind::Keyword(role) if role == "while" => Some(self.parse_while()),
            TokenKind::Keyword(role) if role == "function" => Some(self.parse_function()),
            TokenKind::Keyword(role) if role == "return" => self.parse_return(),
            TokenKind::Identifier if matches!(self.peek_n(1).kind, TokenKind::Equals) => {
                self.parse_assign()
            }
            TokenKind::Identifier if matches!(self.peek_n(1).kind, TokenKind::LBracket) => {
                self.parse_index_assign()
            }
            _ => {
                let token = self.advance();
                let words = [
                    self.word("let"),
                    self.word("print"),
                    self.word("if"),
                    self.word("while"),
                    self.word("function"),
                ];
                self.error(
                    "E5004",
                    &token,
                    format!(
                        "I didn't expect {} here. Start a statement with one of your words like “{}”, “{}”, “{}”, “{}” or “{}”.",
                        Self::display_en(&token),
                        words[0],
                        words[1],
                        words[2],
                        words[3],
                        words[4]
                    ),
                    format!(
                        "اینجا انتظار {} را نداشتم. جمله را با یکی از واژه‌های خودت مثل «{}»، «{}»، «{}»، «{}» یا «{}» شروع کن.",
                        Self::display_fa(&token),
                        words[0],
                        words[1],
                        words[2],
                        words[3],
                        words[4]
                    ),
                    Some((
                        "Statements can start with a word or an assignment.".to_string(),
                        "جمله‌ها می‌توانند با یک واژه یا یک انتساب شروع شوند.".to_string(),
                    )),
                );
                self.recover_statement();
                None
            }
        }
    }

    fn finish_simple_statement(&mut self) {
        match self.peek().kind {
            TokenKind::Newline | TokenKind::Semicolon => {
                self.advance();
            }
            TokenKind::Eof | TokenKind::Dedent | TokenKind::RBrace => {}
            TokenKind::Indent => {
                self.advance();
            }
            _ => {
                if self.language.syntax_style == SyntaxStyle::Indentation {
                    let token = self.peek().clone();
                    self.error(
                        "E5005",
                        &token,
                        "Add a line break after this statement.".to_string(),
                        "بعد از این جمله یک خط جدید اضافه کنید.".to_string(),
                        None,
                    );
                }
            }
        }
    }

    fn expect_name(&mut self) -> Option<String> {
        let token = self.peek().clone();
        match token.kind {
            TokenKind::Identifier => {
                self.advance();
                Some(token.text)
            }
            TokenKind::Keyword(_) => {
                self.advance();
                self.error(
                    "E5009",
                    &token,
                    format!(
                        "“{}” is one of your keywords, so it can't be used as a name here.",
                        token.text
                    ),
                    format!(
                        "«{}» یکی از کلیدواژه‌های توست و اینجا نمی‌تواند نام باشد.",
                        token.text
                    ),
                    Some((
                        "Choose a name that isn't one of your keywords.".to_string(),
                        "نامی انتخاب کن که یکی از کلیدواژه‌هایت نباشد.".to_string(),
                    )),
                );
                Some(token.text)
            }
            _ => {
                let keyword_let = self.word("let");
                self.error(
                    "E5005",
                    &token,
                    format!(
                        "Add a name here (for example “score”), like “{} score = 1”.",
                        keyword_let
                    ),
                    format!(
                        "اینجا یک نام اضافه کن (مثلاً «score»)، مانند «{} score = 1».",
                        keyword_let
                    ),
                    None,
                );
                None
            }
        }
    }

    fn parse_let(&mut self) -> Option<Statement> {
        let start = self.advance();
        let name = match self.expect_name() {
            Some(name) => name,
            None => {
                if !Self::is_expression_stopper(self.peek()) {
                    self.advance();
                }
                self.finish_simple_statement();
                return None;
            }
        };
        let mut type_annotation = None;
        if matches!(self.peek().kind, TokenKind::Colon) {
            self.advance();
            type_annotation = Some(self.parse_type());
        }
        if matches!(self.peek().kind, TokenKind::Equals) {
            self.advance();
        } else {
            let token = self.peek().clone();
            let keyword_let = self.word("let");
            self.error(
                "E5005",
                &token,
                format!("Add “=” after the name, like “{} score = 1”.", keyword_let),
                format!(
                    "بعد از نام «=» را اضافه کن، مانند «{} score = 1».",
                    keyword_let
                ),
                Some((
                    "A variable needs a value after =.".to_string(),
                    "متغیر بعد از = به یک مقدار نیاز دارد.".to_string(),
                )),
            );
            if Self::is_expression_stopper(&token) {
                self.finish_simple_statement();
                return Some(Statement::Let {
                    name,
                    value: Expr::Error,
                    type_annotation,
                    line: start.line,
                    column: start.column,
                });
            }
        }
        let value = self.parse_expression();
        self.finish_simple_statement();
        Some(Statement::Let {
            name,
            value,
            type_annotation,
            line: start.line,
            column: start.column,
        })
    }

    fn parse_print(&mut self) -> Option<Statement> {
        let start = self.advance();
        let value = self.parse_expression();
        self.finish_simple_statement();
        Some(Statement::Print {
            value,
            line: start.line,
            column: start.column,
        })
    }

    fn parse_assign(&mut self) -> Option<Statement> {
        let start = self.advance();
        let name = start.text.clone();
        let equals = self.advance();
        if !self.language.operators.assignment {
            self.operator_error("assignment", &equals);
        }
        let value = self.parse_expression();
        self.finish_simple_statement();
        Some(Statement::Assign {
            name,
            value,
            line: start.line,
            column: start.column,
        })
    }

    fn parse_index_assign(&mut self) -> Option<Statement> {
        let start = self.advance();
        let name = start.text.clone();
        self.advance(); // [
        let index = self.parse_expression();
        if matches!(self.peek().kind, TokenKind::RBracket) {
            self.advance();
        } else {
            let token = self.peek().clone();
            self.error(
                "E5005",
                &token,
                "Add “]” to close the index before “=”.".to_string(),
                "قبل از «=» علامت «]» را برای بستن اندیس اضافه کن.".to_string(),
                Some((
                    "Update an item like “items[0] = 5”.".to_string(),
                    "یک آیتم را این‌طور به‌روز کن: «items[0] = 5».".to_string(),
                )),
            );
            self.recover_statement();
            return Some(Statement::Error);
        }
        if !matches!(self.peek().kind, TokenKind::Equals) {
            let token = self.peek().clone();
            self.error(
                "E5005",
                &token,
                "Add “=” after the index to store a new value.".to_string(),
                "بعد از اندیس «=» را برای ذخیرهٔ مقدار جدید اضافه کن.".to_string(),
                Some((
                    "Update an item like “items[0] = 5”.".to_string(),
                    "یک آیتم را این‌طور به‌روز کن: «items[0] = 5».".to_string(),
                )),
            );
            self.finish_simple_statement();
            return Some(Statement::Error);
        }
        let equals = self.advance();
        if !self.language.operators.assignment {
            self.operator_error("assignment", &equals);
        }
        let value = self.parse_expression();
        self.finish_simple_statement();
        Some(Statement::IndexAssign {
            name,
            index,
            value,
            line: start.line,
            column: start.column,
        })
    }

    fn parse_if(&mut self) -> Statement {
        let start = self.advance();
        let condition = self.parse_expression();
        let then_branch = self.parse_block();
        let mut else_branch = Vec::new();
        if matches!(&self.peek().kind, TokenKind::Keyword(role) if role == "else") {
            self.advance();
            if matches!(&self.peek().kind, TokenKind::Keyword(role) if role == "if") {
                else_branch.push(self.parse_if());
            } else {
                else_branch = self.parse_block();
            }
        }
        Statement::If {
            condition,
            then_branch,
            else_branch,
            line: start.line,
            column: start.column,
        }
    }

    fn parse_while(&mut self) -> Statement {
        let start = self.advance();
        let condition = self.parse_expression();
        let body = self.parse_block();
        Statement::While {
            condition,
            body,
            line: start.line,
            column: start.column,
        }
    }

    fn parse_return(&mut self) -> Option<Statement> {
        let token = self.advance();
        if !self.language.features.functions {
            self.feature_error("functions", &token);
        } else if self.function_depth == 0 {
            self.error(
                "E5012",
                &token,
                "Return can only be used inside a function.".to_string(),
                "برگرداندن فقط داخل یک تابع قابل استفاده است.".to_string(),
                Some((
                    "Put this line inside a function block.".to_string(),
                    "این خط را داخل بلاک یک تابع بگذار.".to_string(),
                )),
            );
        }
        let value = if matches!(
            self.peek().kind,
            TokenKind::Newline
                | TokenKind::Semicolon
                | TokenKind::Eof
                | TokenKind::Dedent
                | TokenKind::RBrace
        ) {
            None
        } else {
            Some(self.parse_expression())
        };
        self.finish_simple_statement();
        Some(Statement::Return {
            value,
            line: token.line,
            column: token.column,
        })
    }

    fn parse_function(&mut self) -> Statement {
        let start_token = self.advance();
        if !self.language.features.functions {
            self.feature_error("functions", &start_token);
        }
        let name = self.expect_name().unwrap_or_default();
        let mut type_params = Vec::new();
        if matches!(self.peek().kind, TokenKind::Lt) {
            self.advance();
            loop {
                if matches!(self.peek().kind, TokenKind::Gt | TokenKind::Eof) {
                    break;
                }
                if let Some(param) = self.expect_name() {
                    type_params.push(param);
                } else {
                    break;
                }
                if matches!(self.peek().kind, TokenKind::Comma) {
                    self.advance();
                } else {
                    break;
                }
            }
            if matches!(self.peek().kind, TokenKind::Gt) {
                self.advance();
            } else {
                let token = self.peek().clone();
                self.error(
                    "E5005",
                    &token,
                    "Add “>” to close the function's type parameters.".to_string(),
                    "برای بستن پارامترهای نوع تابع «>» را اضافه کنید.".to_string(),
                    None,
                );
            }
        }
        let mut params = Vec::new();
        let mut param_types = Vec::new();
        if matches!(self.peek().kind, TokenKind::LParen) {
            self.advance();
            if matches!(self.peek().kind, TokenKind::RParen) {
                self.advance();
            } else {
                loop {
                    if matches!(self.peek().kind, TokenKind::RParen | TokenKind::Eof) {
                        break;
                    }
                    if let Some(param) = self.expect_name() {
                        params.push(param);
                        if matches!(self.peek().kind, TokenKind::Colon) {
                            self.advance();
                            param_types.push(Some(self.parse_type()));
                        } else {
                            param_types.push(None);
                        }
                    } else {
                        break;
                    }
                    if matches!(self.peek().kind, TokenKind::Comma) {
                        self.advance();
                    } else {
                        break;
                    }
                }
                if matches!(self.peek().kind, TokenKind::RParen) {
                    self.advance();
                } else {
                    let token = self.peek().clone();
                    self.error(
                        "E5005",
                        &token,
                        "Add “)” to close the function's name list.".to_string(),
                        "برای بستن فهرست نام‌های تابع «)» را اضافه کنید.".to_string(),
                        None,
                    );
                }
            }
        } else {
            let token = self.peek().clone();
            self.error(
                "E5005",
                &token,
                "Add “(” after the function name.".to_string(),
                "بعد از نام تابع «(» را اضافه کنید.".to_string(),
                Some((
                    "For example: function greet(name)".to_string(),
                    "برای نمونه: function greet(name)".to_string(),
                )),
            );
        }
        if param_types.iter().all(|item| item.is_none()) {
            param_types.clear();
        }
        let mut return_type = None;
        if matches!(self.peek().kind, TokenKind::Colon) {
            self.advance();
            return_type = Some(self.parse_type());
        }
        self.function_depth += 1;
        let body = self.parse_block();
        self.function_depth = self.function_depth.saturating_sub(1);
        Statement::Function {
            name,
            params,
            type_params,
            param_types,
            return_type,
            body,
            line: start_token.line,
            column: start_token.column,
        }
    }

    fn enter_block_nesting(&mut self) -> bool {
        if self.block_nesting >= MAX_BLOCK_NESTING {
            let token = self.peek().clone();
            self.error(
                "E5013",
                &token,
                "This part is nested too deeply. Split it into smaller lines or names to make it easier to read."
                    .to_string(),
                "این بخش بیش از حد تو در تو است. آن را به خط‌ها یا نام‌های کوچک‌تر تقسیم کن تا خواناتر شود."
                    .to_string(),
                Some((
                    "Simplify deeply nested brackets, blocks or expressions.".to_string(),
                    "پرانتزها، بلاک‌ها یا عبارت‌های خیلی تو در تو را ساده کن.".to_string(),
                )),
            );
            if !matches!(token.kind, TokenKind::Eof) {
                self.advance();
            }
            return false;
        }
        self.block_nesting += 1;
        true
    }

    fn parse_block(&mut self) -> Vec<Statement> {
        if !self.enter_block_nesting() {
            return Vec::new();
        }
        let result = match self.language.syntax_style {
            SyntaxStyle::Braces => self.parse_braces_block(),
            SyntaxStyle::Indentation => self.parse_indent_block(),
        };
        self.block_nesting -= 1;
        result
    }

    fn parse_braces_block(&mut self) -> Vec<Statement> {
        if matches!(self.peek().kind, TokenKind::LBrace) {
            self.advance();
        } else {
            let token = self.peek().clone();
            self.error(
                "E5008",
                &token,
                "Add “{” to open this block.".to_string(),
                "برای باز کردن این بلاک «{» را اضافه کنید.".to_string(),
                Some((
                    "Blocks in this language use { and }.".to_string(),
                    "بلاک‌ها در این زبان از { و } استفاده می‌کنند.".to_string(),
                )),
            );
            return Vec::new();
        }
        let mut statements = Vec::new();
        loop {
            self.skip_separators();
            if self.is_eof() {
                let token = self.peek().clone();
                self.error(
                    "E5008",
                    &token,
                    "Add “}” to close this block.".to_string(),
                    "برای بستن این بلاک «}» را اضافه کنید.".to_string(),
                    None,
                );
                break;
            }
            if matches!(self.peek().kind, TokenKind::RBrace) {
                self.advance();
                break;
            }
            if matches!(self.peek().kind, TokenKind::Indent | TokenKind::Dedent) {
                self.advance();
                continue;
            }
            let start = self.pos;
            if let Some(statement) = self.parse_statement() {
                statements.push(statement);
            }
            if self.pos == start {
                self.advance();
            }
        }
        statements
    }

    fn parse_indent_block(&mut self) -> Vec<Statement> {
        if matches!(self.peek().kind, TokenKind::Newline) {
            self.advance();
        } else {
            let token = self.peek().clone();
            self.error(
                "E5008",
                &token,
                "Start this block on a new indented line.".to_string(),
                "این بلاک را در یک خط جدید با تورفتگی شروع کنید.".to_string(),
                Some((
                    "Blocks in this language are grouped by indentation.".to_string(),
                    "بلاک‌ها در این زبان با تورفتگی گروه‌بندی می‌شوند.".to_string(),
                )),
            );
            if !Self::is_expression_stopper(&token) {
                self.advance();
            }
            return Vec::new();
        }
        if !matches!(self.peek().kind, TokenKind::Indent) {
            let token = self.peek().clone();
            self.error(
                "E5008",
                &token,
                "Indent the lines inside this block with spaces.".to_string(),
                "خط‌های داخل این بلاک را با فاصله تورفته کنید.".to_string(),
                Some((
                    "Add two spaces before the lines inside this block.".to_string(),
                    "دو فاصله قبل از خط‌های داخل این بلاک اضافه کنید.".to_string(),
                )),
            );
            return Vec::new();
        }
        self.advance();
        let mut statements = Vec::new();
        loop {
            self.skip_separators();
            if self.is_eof() {
                break;
            }
            if matches!(self.peek().kind, TokenKind::Dedent) {
                self.advance();
                break;
            }
            if matches!(self.peek().kind, TokenKind::Indent) {
                self.advance();
                continue;
            }
            let start = self.pos;
            if let Some(statement) = self.parse_statement() {
                statements.push(statement);
            }
            if self.pos == start {
                self.advance();
            }
        }
        statements
    }

    fn parse_type(&mut self) -> TypeExpr {
        if !self.enter_nesting() {
            return TypeExpr::Named {
                name: "any".to_string(),
                args: Vec::new(),
            };
        }
        let mut options = vec![self.parse_postfix_type()];
        while matches!(self.peek().kind, TokenKind::Pipe) {
            self.advance();
            options.push(self.parse_postfix_type());
        }
        self.nesting -= 1;
        if options.len() == 1 {
            options.pop().unwrap_or(TypeExpr::Named {
                name: "any".to_string(),
                args: Vec::new(),
            })
        } else {
            TypeExpr::Union { options }
        }
    }

    fn parse_postfix_type(&mut self) -> TypeExpr {
        let base = self.parse_primary_type();
        if matches!(self.peek().kind, TokenKind::Question) {
            self.advance();
            TypeExpr::Nullable {
                inner: Box::new(base),
            }
        } else {
            base
        }
    }

    fn parse_primary_type(&mut self) -> TypeExpr {
        let token = self.peek().clone();
        let name = match &token.kind {
            TokenKind::Identifier | TokenKind::Keyword(_) | TokenKind::Null => {
                self.advance();
                token.text.clone()
            }
            _ => {
                self.error(
                    "E5005",
                    &token,
                    "Add a type name here, like number or text.".to_string(),
                    "اینجا یک نام نوع اضافه کنید، مثل number یا text.".to_string(),
                    Some((
                        "Types look like number, text, boolean, list<number> or your own type names."
                            .to_string(),
                        "نوع‌ها شبیه number، text، boolean، list<number> یا نام نوع‌های خودت هستند."
                            .to_string(),
                    )),
                );
                "any".to_string()
            }
        };
        let mut args = Vec::new();
        if matches!(self.peek().kind, TokenKind::Lt) {
            self.advance();
            if !matches!(self.peek().kind, TokenKind::Gt | TokenKind::Eof) {
                loop {
                    if matches!(self.peek().kind, TokenKind::Gt | TokenKind::Eof) {
                        break;
                    }
                    args.push(self.parse_type());
                    if matches!(self.peek().kind, TokenKind::Comma) {
                        self.advance();
                    } else {
                        break;
                    }
                }
            }
            if matches!(self.peek().kind, TokenKind::Gt) {
                self.advance();
            } else {
                let close = self.peek().clone();
                self.error(
                    "E5005",
                    &close,
                    "Add “>” to close the type's type list.".to_string(),
                    "برای بستن فهرست نوع‌ها «>» را اضافه کنید.".to_string(),
                    None,
                );
            }
        }
        TypeExpr::Named { name, args }
    }

    fn parse_expression(&mut self) -> Expr {
        self.parse_logical_or()
    }

    fn right_assoc(&self) -> bool {
        self.language.grammar.associativity == Associativity::Right
    }

    fn combine_binary(operands: Vec<Expr>, mut ops: Vec<&'static str>, right_assoc: bool) -> Expr {
        let mut iter = operands.into_iter();
        let Some(first) = iter.next() else {
            return Expr::Error;
        };
        if !right_assoc {
            let mut acc = first;
            for (op, right) in ops.into_iter().zip(iter) {
                acc = Expr::Binary {
                    op: op.to_string(),
                    left: Box::new(acc),
                    right: Box::new(right),
                };
            }
            return acc;
        }
        let mut operands: Vec<Expr> = vec![first];
        operands.extend(iter);
        let mut last = operands.pop().unwrap_or(Expr::Error);
        while let Some(op) = ops.last() {
            let op = *op;
            ops.pop();
            let Some(left) = operands.pop() else {
                break;
            };
            last = Expr::Binary {
                op: op.to_string(),
                left: Box::new(left),
                right: Box::new(last),
            };
        }
        last
    }

    fn parse_logical_or(&mut self) -> Expr {
        let mut operands = vec![self.parse_logical_and()];
        let mut ops = Vec::new();
        while matches!(self.peek().kind, TokenKind::LogicalOr) {
            let token = self.advance();
            if !self.language.operators.logical {
                self.operator_error("logical", &token);
            }
            ops.push("or");
            operands.push(self.parse_logical_and());
        }
        Self::combine_binary(operands, ops, self.right_assoc())
    }

    fn parse_logical_and(&mut self) -> Expr {
        let mut operands = vec![self.parse_equality()];
        let mut ops = Vec::new();
        while matches!(self.peek().kind, TokenKind::LogicalAnd) {
            let token = self.advance();
            if !self.language.operators.logical {
                self.operator_error("logical", &token);
            }
            ops.push("and");
            operands.push(self.parse_equality());
        }
        Self::combine_binary(operands, ops, self.right_assoc())
    }

    fn parse_equality(&mut self) -> Expr {
        let mut operands = vec![self.parse_comparison()];
        let mut ops = Vec::new();
        loop {
            let op = match self.peek().kind {
                TokenKind::EqEq => "==",
                TokenKind::NotEq => "!=",
                _ => break,
            };
            let token = self.advance();
            if !self.language.operators.comparison {
                self.operator_error("comparison", &token);
            }
            ops.push(op);
            operands.push(self.parse_comparison());
        }
        Self::combine_binary(operands, ops, self.right_assoc())
    }

    fn parse_comparison(&mut self) -> Expr {
        let mut operands = vec![self.parse_additive()];
        let mut ops = Vec::new();
        loop {
            let op = match self.peek().kind {
                TokenKind::Lt => "<",
                TokenKind::LtEq => "<=",
                TokenKind::Gt => ">",
                TokenKind::GtEq => ">=",
                _ => break,
            };
            let token = self.advance();
            if !self.language.operators.comparison {
                self.operator_error("comparison", &token);
            }
            ops.push(op);
            operands.push(self.parse_additive());
        }
        Self::combine_binary(operands, ops, self.right_assoc())
    }

    fn parse_additive(&mut self) -> Expr {
        let mut operands = vec![self.parse_multiplicative()];
        let mut ops = Vec::new();
        loop {
            let op = match self.peek().kind {
                TokenKind::Plus => "+",
                TokenKind::Minus => "-",
                _ => break,
            };
            let token = self.advance();
            if !self.language.operators.arithmetic {
                self.operator_error("arithmetic", &token);
            }
            ops.push(op);
            operands.push(self.parse_multiplicative());
        }
        Self::combine_binary(operands, ops, self.right_assoc())
    }

    fn parse_multiplicative(&mut self) -> Expr {
        let mut operands = vec![self.parse_unary()];
        let mut ops = Vec::new();
        loop {
            let op = match self.peek().kind {
                TokenKind::Star => "*",
                TokenKind::Slash => "/",
                TokenKind::Percent => "%",
                _ => break,
            };
            let token = self.advance();
            if !self.language.operators.arithmetic {
                self.operator_error("arithmetic", &token);
            }
            ops.push(op);
            operands.push(self.parse_unary());
        }
        Self::combine_binary(operands, ops, self.right_assoc())
    }

    fn parse_unary(&mut self) -> Expr {
        if !self.enter_nesting() {
            return Expr::Error;
        }
        let result = match self.peek().kind {
            TokenKind::Minus => {
                let token = self.advance();
                if !self.language.operators.arithmetic {
                    self.operator_error("arithmetic", &token);
                }
                let operand = self.parse_unary();
                Expr::Unary {
                    op: "-".to_string(),
                    operand: Box::new(operand),
                }
            }
            TokenKind::LogicalNot => {
                let token = self.advance();
                if !self.language.operators.logical {
                    self.operator_error("logical", &token);
                }
                let operand = self.parse_unary();
                Expr::Unary {
                    op: "not".to_string(),
                    operand: Box::new(operand),
                }
            }
            _ => self.parse_primary(),
        };
        self.nesting -= 1;
        result
    }

    fn parse_arguments(&mut self) -> Vec<Expr> {
        let mut args = Vec::new();
        if matches!(self.peek().kind, TokenKind::RParen) {
            self.advance();
            return args;
        }
        loop {
            if matches!(self.peek().kind, TokenKind::RParen | TokenKind::Eof) {
                break;
            }
            args.push(self.parse_expression());
            if matches!(self.peek().kind, TokenKind::Comma) {
                self.advance();
            } else {
                break;
            }
        }
        if matches!(self.peek().kind, TokenKind::RParen) {
            self.advance();
        } else {
            let token = self.peek().clone();
            self.error(
                "E5005",
                &token,
                "Add “)” to close this call.".to_string(),
                "برای بستن این فراخوانی «)» را اضافه کنید.".to_string(),
                None,
            );
        }
        args
    }

    fn parse_primary(&mut self) -> Expr {
        let mut expr = self.parse_atom();
        loop {
            if matches!(self.peek().kind, TokenKind::LBracket) {
                self.advance();
                let index = self.parse_expression();
                if matches!(self.peek().kind, TokenKind::RBracket) {
                    self.advance();
                } else {
                    let close = self.peek().clone();
                    self.error(
                        "E5005",
                        &close,
                        "Add “]” to close the index.".to_string(),
                        "برای بستن اندیس «]» را اضافه کنید.".to_string(),
                        None,
                    );
                }
                expr = Expr::Index {
                    target: Box::new(expr),
                    index: Box::new(index),
                };
            } else if matches!(self.peek().kind, TokenKind::Dot) {
                self.advance();
                let property_token = self.peek().clone();
                let property = match &property_token.kind {
                    TokenKind::Identifier | TokenKind::Keyword(_) => {
                        self.advance();
                        property_token.text.clone()
                    }
                    _ => {
                        self.error(
                            "E5005",
                            &property_token,
                            "Add a member name after “.”. ".trim().to_string(),
                            "بعد از «.» نام عضو را اضافه کنید.".to_string(),
                            None,
                        );
                        "?".to_string()
                    }
                };
                expr = Expr::Member {
                    target: Box::new(expr),
                    property,
                };
            } else {
                break;
            }
        }
        expr
    }

    fn parse_atom(&mut self) -> Expr {
        let token = self.peek().clone();
        match &token.kind {
            TokenKind::Number(value) => {
                self.advance();
                Expr::Number { value: *value }
            }
            TokenKind::String => {
                self.advance();
                Expr::String {
                    value: token.text.clone(),
                }
            }
            TokenKind::Keyword(role) if role == "true" => {
                self.advance();
                Expr::Boolean { value: true }
            }
            TokenKind::Keyword(role) if role == "false" => {
                self.advance();
                Expr::Boolean { value: false }
            }
            TokenKind::Null => {
                self.advance();
                Expr::Null
            }
            TokenKind::Identifier => {
                self.advance();
                let is_struct = self
                    .language
                    .types
                    .structs
                    .iter()
                    .any(|item| item.name == token.text);
                if matches!(self.peek().kind, TokenKind::LParen) {
                    self.advance();
                    let args = self.parse_arguments();
                    if !self.language.features.functions {
                        self.feature_error("functions", &token);
                    }
                    Expr::Call {
                        callee: token.text.clone(),
                        args,
                    }
                } else if is_struct && matches!(self.peek().kind, TokenKind::LBrace) {
                    self.advance();
                    let mut fields = Vec::new();
                    while !matches!(self.peek().kind, TokenKind::RBrace | TokenKind::Eof) {
                        let key_token = self.peek().clone();
                        let key = match &key_token.kind {
                            TokenKind::Identifier | TokenKind::Keyword(_) => {
                                self.advance();
                                key_token.text.clone()
                            }
                            _ => {
                                let bad = self.advance();
                                self.error(
                                    "E5004",
                                    &bad,
                                    format!(
                                        "I expected a field name here, but found {}.",
                                        Self::display_en(&bad)
                                    ),
                                    format!(
                                        "اینجا انتظار نام فیلد داشتم، اما {} پیدا شد.",
                                        Self::display_fa(&bad)
                                    ),
                                    None,
                                );
                                break;
                            }
                        };
                        if matches!(self.peek().kind, TokenKind::Colon) {
                            self.advance();
                        } else {
                            let colon = self.peek().clone();
                            self.error(
                                "E5005",
                                &colon,
                                "Add “:” after the field name.".to_string(),
                                "بعد از نام فیلد «:» را اضافه کنید.".to_string(),
                                None,
                            );
                        }
                        let value = self.parse_expression();
                        fields.push(MapEntry { key, value });
                        if matches!(self.peek().kind, TokenKind::Comma) {
                            self.advance();
                        } else {
                            break;
                        }
                    }
                    if matches!(self.peek().kind, TokenKind::RBrace) {
                        self.advance();
                    } else {
                        let close = self.peek().clone();
                        self.error(
                            "E5005",
                            &close,
                            "Add “}” to close the struct value.".to_string(),
                            "برای بستن مقدار ساختار «}» را اضافه کنید.".to_string(),
                            None,
                        );
                    }
                    Expr::Struct {
                        type_name: token.text.clone(),
                        fields,
                    }
                } else {
                    Expr::Identifier {
                        name: token.text.clone(),
                    }
                }
            }
            TokenKind::LParen => {
                self.advance();
                let inner = self.parse_expression();
                if matches!(self.peek().kind, TokenKind::RParen) {
                    self.advance();
                } else {
                    let close = self.peek().clone();
                    self.error(
                        "E5005",
                        &close,
                        "Add “)” to close this group.".to_string(),
                        "برای بستن این گروه «)» را اضافه کنید.".to_string(),
                        None,
                    );
                }
                inner
            }
            TokenKind::LBracket => {
                self.advance();
                let mut items = Vec::new();
                while !matches!(self.peek().kind, TokenKind::RBracket | TokenKind::Eof) {
                    items.push(self.parse_expression());
                    if matches!(self.peek().kind, TokenKind::Comma) {
                        self.advance();
                    } else {
                        break;
                    }
                }
                if matches!(self.peek().kind, TokenKind::RBracket) {
                    self.advance();
                } else {
                    let token = self.peek().clone();
                    self.error(
                        "E5005",
                        &token,
                        "Add “]” to close the list.".to_string(),
                        "برای بستن فهرست «]» را اضافه کنید.".to_string(),
                        None,
                    );
                }
                if !self.language.features.lists {
                    self.feature_error("lists", &token);
                }
                Expr::List { items }
            }
            TokenKind::LBrace => {
                self.advance();
                let mut entries = Vec::new();
                while !matches!(self.peek().kind, TokenKind::RBrace | TokenKind::Eof) {
                    let key_token = self.peek().clone();
                    let key = match key_token.kind {
                        TokenKind::String | TokenKind::Identifier | TokenKind::Number(_) => {
                            self.advance();
                            key_token.text
                        }
                        TokenKind::Keyword(_) => {
                            self.advance();
                            key_token.text
                        }
                        _ => {
                            let bad = self.advance();
                            self.error(
                                "E5004",
                                &bad,
                                format!(
                                    "I expected a map key here, but found {}.",
                                    Self::display_en(&bad)
                                ),
                                format!(
                                    "اینجا انتظار کلید نگاشت داشتم، اما {} پیدا شد.",
                                    Self::display_fa(&bad)
                                ),
                                Some((
                                    "Map keys can be text in quotes or a name.".to_string(),
                                    "کلید نگاشت می‌تواند متن داخل گیومه یا یک نام باشد.".to_string(),
                                )),
                            );
                            break;
                        }
                    };
                    if matches!(self.peek().kind, TokenKind::Colon) {
                        self.advance();
                    } else {
                        let token = self.peek().clone();
                        self.error(
                            "E5005",
                            &token,
                            "Add “:” after the map key.".to_string(),
                            "بعد از کلید نگاشت «:» را اضافه کنید.".to_string(),
                            None,
                        );
                    }
                    let value = self.parse_expression();
                    entries.push(MapEntry { key, value });
                    if matches!(self.peek().kind, TokenKind::Comma) {
                        self.advance();
                    } else {
                        break;
                    }
                }
                if matches!(self.peek().kind, TokenKind::RBrace) {
                    self.advance();
                } else {
                    let token = self.peek().clone();
                    self.error(
                        "E5005",
                        &token,
                        "Add “}” to close the map.".to_string(),
                        "برای بستن نگاشت «}» را اضافه کنید.".to_string(),
                        None,
                    );
                }
                if !self.language.features.maps {
                    self.feature_error("maps", &token);
                }
                Expr::Map { entries }
            }
            _ => {
                self.unexpected_value(&token);
                Expr::Error
            }
        }
    }

    fn unexpected_value(&mut self, token: &Token) {
        self.error(
            "E5004",
            token,
            format!(
                "I expected a value here, but found {}.",
                Self::display_en(token)
            ),
            format!(
                "اینجا انتظار یک مقدار داشتم، اما {} پیدا شد.",
                Self::display_fa(token)
            ),
            Some((
                "Try a number, text in quotes, true/false, or a name.".to_string(),
                "یک عدد، متن داخل گیومه، true/false یا یک نام را امتحان کنید.".to_string(),
            )),
        );
        if !Self::is_expression_stopper(token) {
            self.advance();
        }
    }
}
