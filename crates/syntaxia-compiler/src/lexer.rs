//! IR-driven lexer: Unicode identifiers, Persian keywords, indentation or
//! brace blocks, comments and friendly recovery diagnostics. Never panics.

use std::collections::HashMap;

use syntaxia_ir::{KeywordLanguage, LanguageDefinition, LocalizedText, Severity, SyntaxStyle};

use crate::ast::{ParseDiagnostic, TokenView};

#[derive(Clone, Debug, PartialEq)]
pub(crate) enum TokenKind {
    Keyword(String),
    Identifier,
    Null,
    Number(f64),
    String,
    LogicalAnd,
    LogicalOr,
    LogicalNot,
    Plus,
    Minus,
    Star,
    Slash,
    Percent,
    EqEq,
    NotEq,
    Lt,
    LtEq,
    Gt,
    GtEq,
    Equals,
    LParen,
    RParen,
    LBracket,
    RBracket,
    LBrace,
    RBrace,
    Comma,
    Colon,
    Semicolon,
    Question,
    Pipe,
    Dot,
    Newline,
    Indent,
    Dedent,
    Eof,
}

#[derive(Clone, Debug, PartialEq)]
pub(crate) struct Token {
    pub kind: TokenKind,
    pub text: String,
    pub line: usize,
    pub column: usize,
}

impl Token {
    pub(crate) fn view(&self) -> Option<TokenView> {
        let kind = match &self.kind {
            TokenKind::Keyword(_) | TokenKind::Null => "keyword",
            TokenKind::Identifier => "identifier",
            TokenKind::Number(_) => "number",
            TokenKind::String => "string",
            TokenKind::LogicalAnd
            | TokenKind::LogicalOr
            | TokenKind::LogicalNot
            | TokenKind::Plus
            | TokenKind::Minus
            | TokenKind::Star
            | TokenKind::Slash
            | TokenKind::Percent
            | TokenKind::EqEq
            | TokenKind::NotEq
            | TokenKind::Lt
            | TokenKind::LtEq
            | TokenKind::Gt
            | TokenKind::GtEq
            | TokenKind::Equals
            | TokenKind::Question
            | TokenKind::Pipe => "operator",
            TokenKind::LParen
            | TokenKind::RParen
            | TokenKind::LBracket
            | TokenKind::RBracket
            | TokenKind::LBrace
            | TokenKind::RBrace
            | TokenKind::Comma
            | TokenKind::Colon
            | TokenKind::Dot => "punctuation",
            TokenKind::Semicolon
            | TokenKind::Newline
            | TokenKind::Indent
            | TokenKind::Dedent
            | TokenKind::Eof => return None,
        };
        Some(TokenView {
            kind: kind.to_string(),
            text: self.text.clone(),
            line: self.line,
            column: self.column,
        })
    }
}

pub(crate) fn diagnostic(
    code: &str,
    line: usize,
    column: usize,
    en: impl Into<String>,
    fa: impl Into<String>,
    hint: Option<(String, String)>,
) -> ParseDiagnostic {
    ParseDiagnostic {
        code: code.to_string(),
        severity: Severity::Error,
        line,
        column,
        message: LocalizedText::new(en, fa),
        hint: hint.map(|(e, f)| LocalizedText::new(e, f)),
    }
}

/// ZWNJ and Persian letter variants normalise to the same keyword role.
pub fn normalize_keyword_word(word: &str) -> String {
    word.chars()
        .filter(|ch| !matches!(ch, '\u{200c}' | '\u{200e}' | '\u{200f}') && !ch.is_whitespace())
        .map(|ch| match ch {
            'ي' => 'ی',
            'ك' => 'ک',
            other => other,
        })
        .collect()
}

fn keyword_map(language: &LanguageDefinition) -> HashMap<String, String> {
    let mut map = HashMap::new();
    let mut roles: Vec<&String> = language.keywords.keys().collect();
    roles.sort();
    for role in roles {
        let keyword = &language.keywords[role];
        let spellings: Vec<&String> = if language.grammar.mixed_keywords {
            vec![&keyword.en, &keyword.fa]
        } else {
            vec![match language.keyword_language {
                KeywordLanguage::En => &keyword.en,
                KeywordLanguage::Fa => &keyword.fa,
            }]
        };
        for spelling in spellings {
            if !spelling.is_empty() {
                map.entry(spelling.clone()).or_insert_with(|| role.clone());
                let normalized = normalize_keyword_word(spelling);
                if !normalized.is_empty() {
                    map.entry(normalized).or_insert_with(|| role.clone());
                }
            }
        }
    }
    map
}

fn has_comment_at(chars: &[char], pos: usize, prefixes: &[String]) -> bool {
    prefixes.iter().any(|prefix| {
        let parts: Vec<char> = prefix.chars().collect();
        !parts.is_empty()
            && parts
                .iter()
                .enumerate()
                .all(|(index, part)| chars.get(pos + index) == Some(part))
    })
}

fn is_hex_digit(ch: char) -> bool {
    ch.is_ascii_hexdigit()
}

fn digit_value(ch: char) -> Option<u32> {
    if ch.is_ascii_digit() {
        ch.to_digit(10)
    } else if ('\u{06F0}'..='\u{06F9}').contains(&ch) {
        Some(ch as u32 - 0x06F0)
    } else if ('\u{0660}'..='\u{0669}').contains(&ch) {
        Some(ch as u32 - 0x0660)
    } else {
        None
    }
}

fn is_ident_start(ch: char) -> bool {
    ch == '_' || unicode_ident::is_xid_start(ch)
}

fn is_ident_continue(ch: char) -> bool {
    ch == '_' || ch == '\u{200c}' || unicode_ident::is_xid_continue(ch)
}

fn number_value(raw: &str) -> f64 {
    let cleaned: String = raw.chars().filter(|ch| *ch != '_').collect();
    if cleaned.starts_with("0x") || cleaned.starts_with("0X") {
        return u128::from_str_radix(&cleaned[2..], 16)
            .map(|value| value as f64)
            .unwrap_or(0.0);
    }
    if cleaned.starts_with("0b") || cleaned.starts_with("0B") {
        return u128::from_str_radix(&cleaned[2..], 2)
            .map(|value| value as f64)
            .unwrap_or(0.0);
    }
    let normalized: String = cleaned
        .chars()
        .map(|ch| {
            digit_value(ch)
                .map(|d| char::from_digit(d, 10).unwrap_or('0'))
                .unwrap_or(ch)
        })
        .collect();
    normalized.parse::<f64>().unwrap_or(0.0)
}

/// Tokens and diagnostics produced by the public lexer boundary.
#[derive(Clone, Debug, PartialEq)]
pub struct LexResult {
    pub tokens: Vec<TokenView>,
    pub diagnostics: Vec<ParseDiagnostic>,
}

/// Lex a program using only the Language Definition IR.
///
/// requires: any language IR and untrusted UTF-8 source text.
/// ensures: visible tokens retain their exact source text and valid positions;
/// diagnostics are bilingual; arbitrary input never panics. A second parse of
/// the returned tokens preserves every token, including keywords and numbers.
pub fn lex_program(language: &LanguageDefinition, source: &str) -> LexResult {
    let (tokens, diagnostics) = lex(language, source);
    LexResult {
        tokens: tokens.iter().filter_map(Token::view).collect(),
        diagnostics,
    }
}

pub(crate) fn lex(
    language: &LanguageDefinition,
    source: &str,
) -> (Vec<Token>, Vec<ParseDiagnostic>) {
    let chars: Vec<char> = source.chars().collect();
    let len = chars.len();
    let keywords = keyword_map(language);
    let grammar = &language.grammar;
    let comment_prefixes: Vec<String> = grammar
        .comments
        .iter()
        .map(|prefix| prefix.trim().to_string())
        .filter(|prefix| !prefix.is_empty())
        .collect();
    let indentation = language.syntax_style == SyntaxStyle::Indentation;

    let mut tokens: Vec<Token> = Vec::new();
    let mut diagnostics: Vec<ParseDiagnostic> = Vec::new();
    let mut pos = 0usize;
    let mut line = 1usize;
    let mut column = 1usize;
    let mut at_line_start = indentation;
    let mut line_has_tokens = false;
    let mut indent_stack: Vec<usize> = vec![0];

    let advance = |pos: &mut usize, column: &mut usize| {
        *pos += 1;
        *column += 1;
    };

    let push = |tokens: &mut Vec<Token>,
                line_has_tokens: &mut bool,
                kind: TokenKind,
                text: String,
                line: usize,
                column: usize| {
        *line_has_tokens = true;
        tokens.push(Token {
            kind,
            text,
            line,
            column,
        });
    };

    let consume_newline =
        |pos: &mut usize, line: &mut usize, column: &mut usize, chars: &[char]| {
            if chars.get(*pos) == Some(&'\r') && chars.get(*pos + 1) == Some(&'\n') {
                *pos += 2;
            } else if *pos < chars.len() {
                *pos += 1;
            }
            *line += 1;
            *column = 1;
        };

    while pos < len {
        let ch = chars[pos];
        if indentation && at_line_start {
            let line_start_line = line;
            let mut indent = 0usize;
            while pos < len && (chars[pos] == ' ' || chars[pos] == '\t') {
                if chars[pos] == ' ' {
                    indent += 1;
                } else {
                    indent += 4 - (indent % 4);
                }
                advance(&mut pos, &mut column);
            }
            let next = chars.get(pos).copied();
            let is_blank = matches!(next, None | Some('\n') | Some('\r'))
                || has_comment_at(&chars, pos, &comment_prefixes);
            if is_blank {
                while pos < len && chars[pos] != '\n' && chars[pos] != '\r' {
                    advance(&mut pos, &mut column);
                }
                if pos < len {
                    consume_newline(&mut pos, &mut line, &mut column, &chars);
                }
                at_line_start = true;
                line_has_tokens = false;
                continue;
            }
            let top = *indent_stack.last().unwrap_or(&0);
            if indent > top {
                indent_stack.push(indent);
                tokens.push(Token {
                    kind: TokenKind::Indent,
                    text: String::new(),
                    line: line_start_line,
                    column: 1,
                });
            } else if indent < top {
                while indent_stack.len() > 1 && *indent_stack.last().unwrap_or(&0) > indent {
                    indent_stack.pop();
                    tokens.push(Token {
                        kind: TokenKind::Dedent,
                        text: String::new(),
                        line: line_start_line,
                        column: 1,
                    });
                }
                if *indent_stack.last().unwrap_or(&0) != indent {
                    diagnostics.push(diagnostic(
                        "E5003",
                        line_start_line,
                        1,
                        "This line's indentation doesn't line up with an earlier block. Check the spaces at the start of the line.",
                        "تورفتگی این خط با بلاک قبلی هم‌تراز نیست. فاصله‌های ابتدای خط را بررسی کنید.",
                        Some((
                            "Use the same number of spaces as the matching block.".to_string(),
                            "از همان تعداد فاصلهٔ بلاک هم‌رده استفاده کنید.".to_string(),
                        )),
                    ));
                }
            }
            at_line_start = false;
            continue;
        }

        if ch == ' ' || ch == '\t' || (ch == '\r' && chars.get(pos + 1) != Some(&'\n')) {
            advance(&mut pos, &mut column);
            continue;
        }

        if ch == '\n' || (ch == '\r' && chars.get(pos + 1) == Some(&'\n')) {
            if indentation && line_has_tokens {
                tokens.push(Token {
                    kind: TokenKind::Newline,
                    text: String::new(),
                    line,
                    column,
                });
                line_has_tokens = false;
            }
            consume_newline(&mut pos, &mut line, &mut column, &chars);
            at_line_start = indentation;
            continue;
        }

        if has_comment_at(&chars, pos, &comment_prefixes) {
            while pos < len && chars[pos] != '\n' && chars[pos] != '\r' {
                advance(&mut pos, &mut column);
            }
            continue;
        }

        let token_line = line;
        let token_column = column;

        if ch == '"' || (grammar.single_quotes && ch == '\'') {
            let quote = ch;
            advance(&mut pos, &mut column);
            let mut value = String::new();
            let mut closed = false;
            while pos < len {
                let c = chars[pos];
                if c == quote {
                    advance(&mut pos, &mut column);
                    closed = true;
                    break;
                }
                if c == '\n' || c == '\r' {
                    break;
                }
                if c == '\\' {
                    advance(&mut pos, &mut column);
                    if pos < len {
                        let escaped = chars[pos];
                        let decoded = match escaped {
                            'n' => '\n',
                            't' => '\t',
                            'r' => '\r',
                            '"' => '"',
                            '\'' => '\'',
                            '\\' => '\\',
                            other => other,
                        };
                        value.push(decoded);
                        advance(&mut pos, &mut column);
                    }
                    continue;
                }
                value.push(c);
                advance(&mut pos, &mut column);
            }
            if !closed {
                diagnostics.push(diagnostic(
                    "E5002",
                    token_line,
                    token_column,
                    "This text string never closes. Add a closing “\"” at the end.",
                    "این رشتهٔ متنی بسته نشده است. یک «\"» در انتهای آن اضافه کنید.",
                    Some((
                        "Strings start and end with double quotes.".to_string(),
                        "رشته‌ها با دو گیومه شروع و تمام می‌شوند.".to_string(),
                    )),
                ));
            }
            push(
                &mut tokens,
                &mut line_has_tokens,
                TokenKind::String,
                value,
                token_line,
                token_column,
            );
            continue;
        }

        if digit_value(ch).is_some() {
            let mut raw = String::new();
            let next_ch = chars.get(pos + 1).copied();
            if ch == '0' && grammar.hex_numbers && matches!(next_ch, Some('x') | Some('X')) {
                raw.push(ch);
                raw.push(next_ch.unwrap_or('x'));
                advance(&mut pos, &mut column);
                advance(&mut pos, &mut column);
                while pos < len {
                    let part = chars[pos];
                    let is_valid = is_hex_digit(part)
                        || (grammar.numeric_underscores
                            && part == '_'
                            && chars.get(pos + 1).copied().is_some_and(is_hex_digit));
                    if !is_valid {
                        break;
                    }
                    raw.push(part);
                    advance(&mut pos, &mut column);
                }
            } else if ch == '0'
                && grammar.binary_numbers
                && matches!(next_ch, Some('b') | Some('B'))
            {
                raw.push(ch);
                raw.push(next_ch.unwrap_or('b'));
                advance(&mut pos, &mut column);
                advance(&mut pos, &mut column);
                while pos < len {
                    let part = chars[pos];
                    let is_valid = part == '0'
                        || part == '1'
                        || (grammar.numeric_underscores
                            && part == '_'
                            && matches!(chars.get(pos + 1), Some('0') | Some('1')));
                    if !is_valid {
                        break;
                    }
                    raw.push(part);
                    advance(&mut pos, &mut column);
                }
            } else {
                while pos < len {
                    let part = chars[pos];
                    if digit_value(part).is_some()
                        || (grammar.numeric_underscores
                            && part == '_'
                            && chars.get(pos + 1).copied().and_then(digit_value).is_some())
                    {
                        raw.push(part);
                        advance(&mut pos, &mut column);
                    } else {
                        break;
                    }
                }
                if pos + 1 < len && chars[pos] == '.' && digit_value(chars[pos + 1]).is_some() {
                    raw.push('.');
                    advance(&mut pos, &mut column);
                    while pos < len {
                        let part = chars[pos];
                        if digit_value(part).is_some()
                            || (grammar.numeric_underscores
                                && part == '_'
                                && chars.get(pos + 1).copied().and_then(digit_value).is_some())
                        {
                            raw.push(part);
                            advance(&mut pos, &mut column);
                        } else {
                            break;
                        }
                    }
                }
            }
            let mut value = number_value(&raw);
            if !value.is_finite() {
                value = 0.0;
                diagnostics.push(diagnostic(
                    "E5011",
                    token_line,
                    token_column,
                    "This number is too large for the parser to read. Try a smaller value.",
                    "این عدد برای خواندن توسط تحلیل‌گر خیلی بزرگ است. مقدار کوچک‌تری امتحان کنید.",
                    None,
                ));
            }
            push(
                &mut tokens,
                &mut line_has_tokens,
                TokenKind::Number(value),
                raw,
                token_line,
                token_column,
            );
            continue;
        }

        if is_ident_start(ch) {
            let mut word = String::new();
            while pos < len && is_ident_continue(chars[pos]) {
                word.push(chars[pos]);
                advance(&mut pos, &mut column);
            }
            let normalized_word = normalize_keyword_word(&word);
            let kind = if let Some(role) = keywords
                .get(&word)
                .or_else(|| keywords.get(&normalized_word))
            {
                TokenKind::Keyword(role.clone())
            } else {
                match word.as_str() {
                    "and" => TokenKind::LogicalAnd,
                    "or" => TokenKind::LogicalOr,
                    "not" => TokenKind::LogicalNot,
                    "null" => TokenKind::Null,
                    _ => TokenKind::Identifier,
                }
            };
            push(
                &mut tokens,
                &mut line_has_tokens,
                kind,
                word,
                token_line,
                token_column,
            );
            continue;
        }

        let next = chars.get(pos + 1).copied();
        let two_char = match (ch, next) {
            ('=', Some('=')) => Some((TokenKind::EqEq, "==")),
            ('!', Some('=')) => Some((TokenKind::NotEq, "!=")),
            ('<', Some('=')) => Some((TokenKind::LtEq, "<=")),
            ('>', Some('=')) => Some((TokenKind::GtEq, ">=")),
            _ => None,
        };
        if let Some((kind, text)) = two_char {
            advance(&mut pos, &mut column);
            advance(&mut pos, &mut column);
            push(
                &mut tokens,
                &mut line_has_tokens,
                kind,
                text.to_string(),
                token_line,
                token_column,
            );
            continue;
        }

        let single = match ch {
            '+' => Some((TokenKind::Plus, "+")),
            '-' => Some((TokenKind::Minus, "-")),
            '*' => Some((TokenKind::Star, "*")),
            '/' => Some((TokenKind::Slash, "/")),
            '%' => Some((TokenKind::Percent, "%")),
            '<' => Some((TokenKind::Lt, "<")),
            '>' => Some((TokenKind::Gt, ">")),
            '=' => Some((TokenKind::Equals, "=")),
            '(' => Some((TokenKind::LParen, "(")),
            ')' => Some((TokenKind::RParen, ")")),
            '[' => Some((TokenKind::LBracket, "[")),
            ']' => Some((TokenKind::RBracket, "]")),
            '{' => Some((TokenKind::LBrace, "{")),
            '}' => Some((TokenKind::RBrace, "}")),
            ',' => Some((TokenKind::Comma, ",")),
            ':' => Some((TokenKind::Colon, ":")),
            ';' => Some((TokenKind::Semicolon, ";")),
            '?' => Some((TokenKind::Question, "?")),
            '|' => Some((TokenKind::Pipe, "|")),
            '.' => Some((TokenKind::Dot, ".")),
            _ => None,
        };
        if let Some((kind, text)) = single {
            advance(&mut pos, &mut column);
            push(
                &mut tokens,
                &mut line_has_tokens,
                kind,
                text.to_string(),
                token_line,
                token_column,
            );
            continue;
        }

        let display = ch.to_string();
        diagnostics.push(diagnostic(
            "E5001",
            token_line,
            token_column,
            format!("I don't recognise the character “{display}” here."),
            format!("نویسهٔ «{display}» را اینجا نمی‌شناسم."),
            Some((
                "Check for a typo or a stray symbol.".to_string(),
                "املای آن را بررسی کنید یا نماد اضافه را بردارید.".to_string(),
            )),
        ));
        advance(&mut pos, &mut column);
    }

    if indentation {
        if line_has_tokens {
            // No trailing newline: statements end at EOF; do not add an extra token.
        }
        while indent_stack.len() > 1 {
            indent_stack.pop();
            tokens.push(Token {
                kind: TokenKind::Dedent,
                text: String::new(),
                line,
                column,
            });
        }
    }
    tokens.push(Token {
        kind: TokenKind::Eof,
        text: String::new(),
        line,
        column,
    });

    (tokens, diagnostics)
}
