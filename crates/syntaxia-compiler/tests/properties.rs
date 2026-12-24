use proptest::prelude::*;
use syntaxia_compiler::{lex_program, parse_program};
use syntaxia_ir::templates::{all_templates, find_template};

proptest! {
    #[test]
    fn arbitrary_text_never_panics_the_parser(input in ".*") {
        for template in all_templates().unwrap() {
            let result = parse_program(&template, &input);
            for diagnostic in &result.diagnostics {
                prop_assert!(!diagnostic.message.en.trim().is_empty());
                prop_assert!(!diagnostic.message.fa.trim().is_empty());
                prop_assert!(diagnostic.line >= 1);
                prop_assert!(diagnostic.column >= 1);
            }
        }
    }

    #[test]
    fn unicode_persian_and_braces_never_panic(input in "[\\p{L}\\p{N}\\s{}\\[\\]()\"'=+\\-*/<>!,:#.؛،؟]*") {
        let salam = find_template("salam").unwrap().unwrap();
        let pixel = find_template("pixel").unwrap().unwrap();
        let _ = parse_program(&salam, &input);
        let _ = parse_program(&pixel, &input);
    }

    #[test]
    fn lexer_preserves_source_spelling_and_roundtrips_tokens(input in "[\\p{L}\\p{N} _0-9+*/=<>!()\\[\\]{},.:;\"'\\n]{0,160}") {
        let language = find_template("pixel").unwrap().unwrap();
        let result = lex_program(&language, &input);
        for token in &result.tokens {
            prop_assert!(token.line >= 1 && token.column >= 1);
            prop_assert!(input.contains(&token.text), "token spelling changed: {:?}", token);
        }
        for diagnostic in &result.diagnostics {
            prop_assert!(diagnostic.line >= 1 && diagnostic.column >= 1);
            prop_assert!(!diagnostic.message.en.trim().is_empty());
            prop_assert!(!diagnostic.message.fa.trim().is_empty());
        }
        // Joining token spellings with single spaces normalises separator
        // whitespace, so columns can legitimately shift (for example "0C"
        // lexes "C" at column 2 while "0 C" lexes it at column 3). Compare
        // token kinds and spellings exactly, and check reparsed positions
        // against independently tracked positions in the reconstructed text.
        // String token text holds the decoded value, so re-quote it when
        // rebuilding source; every other token's text is its source spelling.
        let pieces = result
            .tokens
            .iter()
            .map(|token| {
                if token.kind == "string" {
                    let escaped = token
                        .text
                        .chars()
                        .map(|ch| match ch {
                            '\\' => "\\\\".to_string(),
                            '"' => "\\\"".to_string(),
                            '\n' => "\\n".to_string(),
                            '\t' => "\\t".to_string(),
                            '\r' => "\\r".to_string(),
                            other => other.to_string(),
                        })
                        .collect::<String>();
                    format!("\"{escaped}\"")
                } else {
                    token.text.clone()
                }
            })
            .collect::<Vec<_>>();
        let reconstructed = pieces.join(" ");
        let reparsed = lex_program(&language, &reconstructed);
        prop_assert_eq!(
            reparsed.tokens.iter().map(|t| (&t.kind, &t.text)).collect::<Vec<_>>(),
            result.tokens.iter().map(|t| (&t.kind, &t.text)).collect::<Vec<_>>()
        );
        let mut line = 1usize;
        let mut column = 1usize;
        for (token, piece) in reparsed.tokens.iter().zip(&pieces) {
            prop_assert_eq!(token.line, line);
            prop_assert_eq!(token.column, column);
            for ch in piece.chars() {
                if ch == '\n' {
                    line += 1;
                    column = 1;
                } else {
                    column += 1;
                }
            }
            // Single space separator between tokens.
            column += 1;
        }
    }
}

#[test]
fn every_prefix_of_a_complex_program_recovers_without_panicking() {
    let language = find_template("pixel").unwrap().unwrap();
    let source = "def greet(name) {\n  let score = 1 + 2 * 3\n  if score >= 7 {\n    draw(\"hi \" + name)\n  } else {\n    give [1, 2, 3]\n  }\n}\n";
    let chars: Vec<char> = source.chars().collect();
    for end in 0..=chars.len() {
        let prefix: String = chars[..end].iter().collect();
        let result = parse_program(&language, &prefix);
        for diagnostic in &result.diagnostics {
            assert!(diagnostic.line >= 1 && diagnostic.column >= 1);
            assert!(!diagnostic.message.en.is_empty());
        }
    }
}

#[test]
fn very_long_line_and_deep_inputs_do_not_crash() {
    let salam = find_template("salam").unwrap().unwrap();
    let long_identifier = format!("بگذار {} = 1\n", "a".repeat(20_000));
    let result = parse_program(&salam, &long_identifier);
    assert!(result.ok, "{:?}", result.diagnostics);
    let deep = format!("let x = {}1{}\n", "(".repeat(200), ")".repeat(200));
    let result = parse_program(&find_template("core").unwrap().unwrap(), &deep);
    assert!(result.ok, "{:?}", result.diagnostics);
}
