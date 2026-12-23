//! Human-readable EBNF-ish grammar generated from the Language Definition IR.
//! Generated code is never the source of truth; this is documentation/evidence.

use std::fmt::Write;

use syntaxia_ir::{KeywordLanguage, LanguageDefinition, SyntaxStyle};

fn word(language: &LanguageDefinition, role: &str) -> String {
    language
        .keywords
        .get(role)
        .map(|keyword| match language.keyword_language {
            KeywordLanguage::En => keyword.en.clone(),
            KeywordLanguage::Fa => keyword.fa.clone(),
        })
        .filter(|value| !value.trim().is_empty())
        .unwrap_or_else(|| role.to_string())
}

fn quoted(value: &str) -> String {
    format!("\"{}\"", value.replace('\\', "\\\\").replace('"', "\\\""))
}

pub fn generate_grammar(language: &LanguageDefinition) -> String {
    let mut out = String::new();
    let block = match language.syntax_style {
        SyntaxStyle::Indentation => "NEWLINE INDENT { statement } DEDENT",
        SyntaxStyle::Braces => "\"{\" { statement } \"}\"",
    };
    let _ = writeln!(
        out,
        "(* Syntaxia grammar generated from IR v{} — {} ({}) *)",
        language.ir_version, language.name, language.id
    );
    let _ = writeln!(out, "program = {{ statement }} ;");
    let _ = writeln!(
        out,
        "statement = let | assign | print | if | while | function | return ;"
    );
    let _ = writeln!(
        out,
        "let = {} identifier [ \":\" type ] \"=\" expression ;",
        quoted(&word(language, "let"))
    );
    let _ = writeln!(out, "assign = identifier \"=\" expression ;");
    let _ = writeln!(
        out,
        "print = {} expression ;",
        quoted(&word(language, "print"))
    );
    let _ = writeln!(
        out,
        "if = {} expression block [ {} ( if | block ) ] ;",
        quoted(&word(language, "if")),
        quoted(&word(language, "else"))
    );
    let _ = writeln!(
        out,
        "while = {} expression block ;",
        quoted(&word(language, "while"))
    );
    let _ = writeln!(
        out,
        "function = {} identifier [ \"<\" identifier {{ \",\" identifier }} \">\" ] \"(\" [ identifier [ \":\" type ] {{ \",\" identifier [ \":\" type ] }} ] \")\" [ \":\" type ] block ;",
        quoted(&word(language, "function"))
    );
    let _ = writeln!(
        out,
        "return = {} [ expression ] ;",
        quoted(&word(language, "return"))
    );
    let _ = writeln!(out, "block = {block} ;");
    let _ = writeln!(
        out,
        "boolean = {} | {} ;",
        quoted(&word(language, "true")),
        quoted(&word(language, "false"))
    );

    let mut operators = Vec::new();
    if language.operators.arithmetic {
        operators.push("\"+\" | \"-\" | \"*\" | \"/\" | \"%\" (arithmetic)");
    }
    if language.operators.comparison {
        operators.push("\"==\" | \"!=\" | \"<\" | \"<=\" | \">\" | \">=\" (comparison)");
    }
    if language.operators.logical {
        operators.push("\"and\" | \"or\" | \"not\" (logic)");
    }
    let _ = writeln!(
        out,
        "operators = {} ;",
        if operators.is_empty() {
            "(* none enabled *)".to_string()
        } else {
            operators.join(" | ")
        }
    );
    let _ = writeln!(
        out,
        "expressions = boolean | number | string | null | identifier | call | index | member | struct | list | map | unary | binary | \"(\" expression \")\" ;"
    );
    let _ = writeln!(out, "index = expression \"[\" expression \"]\" ;");
    let _ = writeln!(out, "member = expression \".\" identifier ;");
    let _ = writeln!(out, "struct = TypeName \"{{\" [ identifier \":\" expression {{ \",\" identifier \":\" expression }} ] \"}}\" ;");
    let _ = writeln!(out, "type = type_atom {{ \"|\" type_atom }} ;");
    let _ = writeln!(
        out,
        "type_atom = identifier [ \"<\" type {{ \",\" type }} \">\" ] [ \"?\" ] ;"
    );
    let _ = writeln!(out, "(* identifiers: full Unicode, including Persian *)");
    let comments = if language.grammar.comments.is_empty() {
        "(* comments: none configured *)".to_string()
    } else {
        format!(
            "(* comments: {} *)",
            language
                .grammar
                .comments
                .iter()
                .map(|prefix| format!("{prefix} line comment"))
                .collect::<Vec<_>>()
                .join(" or ")
        )
    };
    let _ = writeln!(out, "{comments}");
    let _ = writeln!(
        out,
        "(* associativity: {:?}; mixedKeywords: {}; hex: {}, binary: {}, underscores: {}, singleQuotes: {} *)",
        language.grammar.associativity,
        language.grammar.mixed_keywords,
        language.grammar.hex_numbers,
        language.grammar.binary_numbers,
        language.grammar.numeric_underscores,
        language.grammar.single_quotes
    );

    let mut features = Vec::new();
    let flags: [(&str, bool); 9] = [
        ("functions", language.features.functions),
        ("classes", language.features.classes),
        ("lists", language.features.lists),
        ("maps", language.features.maps),
        ("files", language.features.files),
        ("network", language.features.network),
        ("async", language.features.r#async),
        ("generics", language.features.generics),
        ("nullSafety", language.features.null_safety),
    ];
    for (name, enabled) in flags {
        if enabled {
            features.push(name);
        }
    }
    let _ = writeln!(
        out,
        "(* features: {} *)",
        if features.is_empty() {
            "none".to_string()
        } else {
            features.join(", ")
        }
    );
    let _ = writeln!(out, "(* typing: {:?})", language.typing);
    out
}
