//! Generate documentation, runnable cookbook examples and a beautiful offline
//! docs site for any Syntaxia language directly from its IR. Every example is
//! checked by the parser, the type checker (when active) and the interpreter at
//! generation time so documentation can never drift from real behavior.

use std::fs;
use std::path::Path;
use std::time::Instant;

use serde::{Deserialize, Serialize};
use serde_json::json;
use syntaxia_interpreter::{run_program, RunOptions};
use syntaxia_ir::{
    validate_language, Diagnostic, KeywordLanguage, LanguageDefinition, LocalizedText, Severity,
    SyntaxStyle, TypingMode,
};
use syntaxia_types::check_program;

const PACK_REGISTRY: &str = include_str!("../../../examples/fixtures/pack-registry.json");

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DocFile {
    pub path: String,
    pub content: String,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DocExample {
    pub id: String,
    pub title: LocalizedText,
    pub description: LocalizedText,
    pub source: String,
    pub output: Vec<String>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GeneratedDocs {
    pub slug: String,
    pub files: Vec<DocFile>,
    pub examples: Vec<DocExample>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DocsExportResult {
    pub ok: bool,
    pub folder_path: Option<String>,
    pub files: Vec<String>,
    pub example_count: usize,
    pub diagnostics: Vec<Diagnostic>,
    pub elapsed_ms: u64,
}

fn slug_for(language: &LanguageDefinition) -> String {
    let mut out = String::new();
    for ch in language.id.trim().to_lowercase().chars() {
        if ch.is_ascii_alphanumeric() {
            out.push(ch);
        } else if (ch == '-' || ch == '_' || ch == ' ' || ch == '.') && !out.ends_with('-') {
            out.push('-');
        }
    }
    let trimmed = out.trim_matches('-').to_string();
    if trimmed.is_empty() {
        "syntaxia-language".to_string()
    } else {
        trimmed
    }
}

fn keyword(language: &LanguageDefinition, role: &str) -> String {
    match language.keywords.get(role) {
        Some(word) => match language.keyword_language {
            KeywordLanguage::En => word.en.clone(),
            KeywordLanguage::Fa => word.fa.clone(),
        },
        None => match role {
            "let" => "let".to_string(),
            "print" => "print".to_string(),
            "if" => "if".to_string(),
            "else" => "else".to_string(),
            "while" => "while".to_string(),
            "function" => "function".to_string(),
            "return" => "return".to_string(),
            "true" => "true".to_string(),
            "false" => "false".to_string(),
            other => other.to_string(),
        },
    }
}

fn role_title(role: &str) -> LocalizedText {
    let (en, fa) = match role {
        "let" => ("Create a variable", "ساختن متغیر"),
        "print" => ("Print a value", "چاپ یک مقدار"),
        "if" => ("If", "اگر"),
        "else" => ("Otherwise", "وگرنه"),
        "while" => ("Repeat while", "تا وقتی"),
        "function" => ("Define a function", "تعریف تابع"),
        "return" => ("Give back a value", "بازگرداندن مقدار"),
        "true" => ("True", "درست"),
        "false" => ("False", "نادرست"),
        _ => ("Word", "کلمه"),
    };
    LocalizedText::new(en, fa)
}

fn local(en: &str, fa: &str) -> LocalizedText {
    LocalizedText::new(en, fa)
}

/// Build candidate examples that respect the language's keywords, syntax style,
/// typing mode and capabilities. Each candidate is executed (and type-checked
/// when not dynamic) before being included.
pub fn generate_examples(language: &LanguageDefinition) -> Vec<DocExample> {
    let let_kw = keyword(language, "let");
    let print_kw = keyword(language, "print");
    let if_kw = keyword(language, "if");
    let else_kw = keyword(language, "else");
    let while_kw = keyword(language, "while");
    let fn_kw = keyword(language, "function");
    let return_kw = keyword(language, "return");
    let strict = language.typing == TypingMode::Strict;
    let braces = language.syntax_style == SyntaxStyle::Braces;
    let arithmetic = language.operators.arithmetic;
    let comparison = language.operators.comparison;
    let assignment = language.operators.assignment;

    let number_decl = |name: &str, value: &str| -> String {
        if strict {
            format!("{let_kw} {name}: number = {value}")
        } else {
            format!("{let_kw} {name} = {value}")
        }
    };

    let mut candidates: Vec<(String, LocalizedText, LocalizedText, String)> = Vec::new();

    let name = language.name.trim();
    candidates.push((
        "hello".to_string(),
        local("Hello world", "سلام دنیا"),
        local(
            "Your first program prints a friendly message.",
            "اولین برنامه‌ات یک پیام دوستانه چاپ می‌کند.",
        ),
        format!("{print_kw}(\"Hello, {name}!\")\n"),
    ));

    candidates.push((
        "variables".to_string(),
        local("Variables", "متغیرها"),
        local(
            "Store a value in a named box and print it.",
            "یک مقدار را در جعبه‌ای به نام ذخیره کن و چاپش کن.",
        ),
        format!("{}\n{print_kw}(x)\n", number_decl("x", "2")),
    ));

    let condition = if comparison { "2 < 3" } else { "true" };
    let if_source = if braces {
        format!(
            "{if_kw} {condition} {{\n  {print_kw}(\"yes\")\n}} {else_kw} {{\n  {print_kw}(\"no\")\n}}\n"
        )
    } else {
        format!("{if_kw} {condition}\n  {print_kw}(\"yes\")\n{else_kw}\n  {print_kw}(\"no\")\n")
    };
    candidates.push((
        "conditions".to_string(),
        local("Decisions", "تصمیم‌ها"),
        local(
            "Run one branch when a condition is true and another otherwise.",
            "وقتی شرطی درست است یک شاخه و در غیر این صورت شاخهٔ دیگر را اجرا کن.",
        ),
        if_source,
    ));

    if arithmetic && comparison && assignment && language.operators.arithmetic {
        let decl = number_decl("i", "1");
        let loop_source = if braces {
            format!("{decl}\n{while_kw} i <= 3 {{\n  {print_kw}(i)\n  i = i + 1\n}}\n")
        } else {
            format!("{decl}\n{while_kw} i <= 3\n  {print_kw}(i)\n  i = i + 1\n")
        };
        candidates.push((
            "loops".to_string(),
            local("Loops", "حلقه‌ها"),
            local(
                "Count from 1 to 3 with a loop.",
                "با یک حلقه از ۱ تا ۳ بشمار.",
            ),
            loop_source,
        ));
    }

    if language.features.functions && arithmetic {
        let params = if strict {
            "a: number, b: number"
        } else {
            "a, b"
        };
        let ret = if strict { ": number" } else { "" };
        let body = if braces {
            format!("{fn_kw} add({params}){ret} {{\n  {return_kw} a + b\n}}\n")
        } else {
            format!("{fn_kw} add({params}){ret}\n  {return_kw} a + b\n")
        };
        let source = format!("{body}{print_kw}(add(2, 3))\n");
        candidates.push((
            "functions".to_string(),
            local("Functions", "تابع‌ها"),
            local(
                "Package a calculation in a function and call it.",
                "یک محاسبه را در تابعی بسته‌بندی کن و صدایش بزن.",
            ),
            source,
        ));
    }

    if language.packs.math {
        candidates.push((
            "math-pack".to_string(),
            local("Math pack", "بستهٔ ریاضی"),
            local(
                "Use the Math library pack to take an absolute value.",
                "از بستهٔ کتابخانهٔ ریاضی برای قدر مطلق استفاده کن.",
            ),
            format!("{print_kw}(abs(-5))\n"),
        ));
    }
    if language.packs.strings && language.packs.core {
        candidates.push((
            "strings-pack".to_string(),
            local("Strings pack", "بستهٔ رشته‌ها"),
            local(
                "Use the Strings library pack to change letter case.",
                "از بستهٔ کتابخانهٔ رشته‌ها برای تغییر بزرگی حروف استفاده کن.",
            ),
            format!("{print_kw}(upper(\"hello\"))\n"),
        ));
    }

    let mut examples = Vec::new();
    for (id, title, description, source) in candidates {
        if language.typing != TypingMode::Dynamic {
            let checked = check_program(language, &source);
            if !checked.ok {
                continue;
            }
        }
        let result = run_program(language, &source, RunOptions::default());
        if !result.ok {
            continue;
        }
        examples.push(DocExample {
            id,
            title,
            description,
            source,
            output: result.output,
        });
    }
    examples
}

fn code_fence(source: &str) -> String {
    format!("```text\n{}\n```\n", source.trim_end())
}

fn output_block(output: &[String]) -> String {
    format!("```text\n{}\n```\n", output.join("\n"))
}

fn examples_markedness(language: &LanguageDefinition, examples: &[DocExample], fa: bool) -> String {
    let heading = if fa {
        "دفترچهٔ نمونه‌ها"
    } else {
        "Cookbook"
    };
    let intro = if fa {
        "همهٔ نمونه‌های زیر هنگام ساخت مستندات واقعاً اجرا شده‌اند و خروجی نمایش‌داده‌شده از اجرای واقعی آمده است."
    } else {
        "Every example below is executed while the docs are generated; the shown output comes from a real run."
    };
    let mut out = format!("# {heading} — {}\n\n{intro}\n\n", language.name);
    for example in examples {
        let title = if fa {
            &example.title.fa
        } else {
            &example.title.en
        };
        let description = if fa {
            &example.description.fa
        } else {
            &example.description.en
        };
        out.push_str(&format!(
            "## {title}\n\n{description}\n\n{}\n**{}**\n\n{}\n",
            code_fence(&example.source),
            if fa { "خروجی" } else { "Output" },
            output_block(&example.output)
        ));
    }
    out
}

fn keywords_table(language: &LanguageDefinition, fa: bool) -> String {
    let header = if fa {
        "| نقش | انگلیسی | فارسی |\n| --- | --- | --- |"
    } else {
        "| Role | English | Persian |\n| --- | --- | --- |"
    };
    let mut rows = String::new();
    let mut roles: Vec<&String> = language.keywords.keys().collect();
    roles.sort();
    for role in roles {
        if let Some(word) = language.keywords.get(role) {
            rows.push_str(&format!(
                "| {} | `{}` | `{}` |\n",
                role_title(role).en,
                word.en,
                word.fa
            ));
        }
    }
    format!("{header}\n{rows}")
}

fn enabled_functions(language: &LanguageDefinition) -> Vec<(String, String, Vec<String>)> {
    let registry: Vec<serde_json::Value> = serde_json::from_str(PACK_REGISTRY).unwrap_or_default();
    let mut out = Vec::new();
    for pack in registry {
        let Some(id) = pack["id"].as_str() else {
            continue;
        };
        if !language.packs.is_enabled(id) {
            continue;
        }
        let name = match language.keyword_language {
            KeywordLanguage::Fa => pack["name"]["fa"].as_str().unwrap_or(id),
            KeywordLanguage::En => pack["name"]["en"].as_str().unwrap_or(id),
        };
        let functions = pack["functions"]
            .as_array()
            .map(|items| {
                items
                    .iter()
                    .filter_map(|item| item.as_str().map(str::to_string))
                    .collect()
            })
            .unwrap_or_default();
        out.push((id.to_string(), name.to_string(), functions));
    }
    out
}

fn features_line(language: &LanguageDefinition, fa: bool) -> String {
    let mut on = Vec::new();
    let entries = [
        (
            "functions",
            language.features.functions,
            "functions",
            "تابع‌ها",
        ),
        (
            "generics",
            language.features.generics,
            "generics",
            "جنریک‌ها",
        ),
        ("lists", language.features.lists, "lists", "فهرست‌ها"),
        ("maps", language.features.maps, "maps", "نگاشت‌ها"),
        ("files", language.features.files, "files", "فایل‌ها"),
        ("network", language.features.network, "network", "شبکه"),
        (
            "nullSafety",
            language.features.null_safety,
            "null safety",
            "ایمنی تهی",
        ),
        ("async", language.features.r#async, "async", "ناهمگام"),
        ("classes", language.features.classes, "classes", "کلاس‌ها"),
    ];
    for (_, enabled, en, fa_name) in entries {
        if enabled {
            on.push(if fa {
                fa_name.to_string()
            } else {
                en.to_string()
            });
        }
    }
    if on.is_empty() {
        if fa {
            "هیچ‌کدام".to_string()
        } else {
            "none".to_string()
        }
    } else {
        on.join(if fa { "، " } else { ", " })
    }
}

fn reference_markdown(language: &LanguageDefinition, examples: &[DocExample], fa: bool) -> String {
    let title = if fa {
        "مرجع زبان"
    } else {
        "Language reference"
    };
    let mut out = format!("# {title} — {}\n\n", language.name);
    let description = if fa {
        &language.description.fa
    } else {
        &language.description.en
    };
    out.push_str(description.trim());
    out.push_str("\n\n");
    let facts_title = if fa {
        "ویژگی‌های سریع"
    } else {
        "Quick facts"
    };
    out.push_str(&format!("## {facts_title}\n\n"));
    let style = match (language.syntax_style, fa) {
        (SyntaxStyle::Indentation, false) => "indentation blocks",
        (SyntaxStyle::Indentation, true) => "بلوک‌های تورفتگی",
        (SyntaxStyle::Braces, false) => "brace blocks",
        (SyntaxStyle::Braces, true) => "بلوک‌های آکولادی",
    };
    let typing = match (language.typing, fa) {
        (TypingMode::Dynamic, false) => "dynamic",
        (TypingMode::Dynamic, true) => "پویا",
        (TypingMode::Inferred, false) => "inferred",
        (TypingMode::Inferred, true) => "استنتاجی",
        (TypingMode::Strict, false) => "strict",
        (TypingMode::Strict, true) => "سخت‌گیر",
    };
    let code_lang = match language.keyword_language {
        KeywordLanguage::En => "English",
        KeywordLanguage::Fa => "Persian",
    };
    out.push_str(&format!(
        "- {}: {}\n- {}: {} ({})\n- {}: {}\n- {}: {}\n- {}: {}\n\n",
        if fa { "نسخه" } else { "Version" },
        language.version,
        if fa { "سبک نحو" } else { "Syntax style" },
        style,
        typing,
        if fa {
            "کلیدواژه‌ها"
        } else {
            "Keywords"
        },
        code_lang,
        if fa { "حالت نوع" } else { "Typing mode" },
        typing,
        if fa {
            "قابلیت‌های روشن"
        } else {
            "Enabled features"
        },
        features_line(language, fa),
    ));
    out.push_str(&format!(
        "## {}\n\n",
        if fa {
            "کلمات کلیدی"
        } else {
            "Keywords"
        }
    ));
    out.push_str(&keywords_table(language, fa));
    out.push_str(&format!(
        "\n## {}\n\n",
        if fa {
            "بسته‌های کتابخانه"
        } else {
            "Library packs"
        }
    ));
    for (id, name, functions) in enabled_functions(language) {
        if functions.is_empty() {
            out.push_str(&format!("- **{name}** (`{id}`)\n"));
        } else {
            out.push_str(&format!(
                "- **{name}** (`{id}`): {}\n",
                functions
                    .iter()
                    .map(|function| format!("`{function}`"))
                    .collect::<Vec<_>>()
                    .join(", ")
            ));
        }
    }
    out.push('\n');
    if let Some(first) = examples.first() {
        out.push_str(&format!(
            "## {}\n\n{}\n",
            if fa {
                "نگاه سریع"
            } else {
                "Quick sample"
            },
            code_fence(&first.source)
        ));
    }
    out
}

fn getting_started(language: &LanguageDefinition, examples: &[DocExample], fa: bool) -> String {
    let title = if fa {
        "شروع کار"
    } else {
        "Getting started"
    };
    let mut out = format!("# {title} — {}\n\n", language.name);
    let steps = if fa {
        "۱. یک نمونه را در زمین بازی باز کن. ۲. دکمهٔ اجرا را بزن. ۳. خروجی را ببین و تغییرش بده. ۴. با دکمه‌های اشتراک و خروجی، زبانت را به دیگران نشان بده."
    } else {
        "1. Open an example in the playground. 2. Press Run. 3. Read the output and change something. 4. Use Share or Export to show your language to others."
    };
    out.push_str(steps);
    out.push_str("\n\n");
    let sample = examples.get(1).or_else(|| examples.first());
    if let Some(example) = sample {
        out.push_str(&format!(
            "## {}\n\n{}\n",
            if fa {
                "اولین برنامه"
            } else {
                "First program"
            },
            code_fence(&example.source)
        ));
        out.push_str(&format!(
            "**{}:**\n\n{}\n",
            if fa { "خروجی" } else { "Output" },
            output_block(&example.output)
        ));
    }
    out
}

fn markdown_readme(language: &LanguageDefinition, fa: bool) -> String {
    let intro = if fa {
        format!(
            "# مستندات {}\n\n{} — نسخهٔ {}.\n\nاین مستندات از روی تعریف زبان (IR) ساخته شده‌اند و نمونه‌های اجراشده در آن هنگام ساخت آزمایش شده‌اند.\n\n- [شروع کار](getting-started.fa.md)\n- [مرجع زبان](reference.fa.md)\n- [دفترچهٔ نمونه‌ها](cookbook.fa.md)\n- [English documentation](README.en.md)\n",
            language.name,
            language.description.fa.trim(),
            language.version
        )
    } else {
        format!(
            "# {} documentation\n\n{} — version {}.\n\nThese docs are generated from the language definition (IR) and the cookbook examples are executed while generating them.\n\n- [Getting started](getting-started.en.md)\n- [Language reference](reference.en.md)\n- [Cookbook](cookbook.en.md)\n- [مستندات فارسی](README.fa.md)\n",
            language.name,
            language.description.en.trim(),
            language.version
        )
    };
    intro
}

fn html_escape(text: &str) -> String {
    text.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&#39;")
}

fn html_examples(language: &LanguageDefinition, examples: &[DocExample]) -> (String, String) {
    let mut en = String::new();
    let mut fa = String::new();
    for example in examples {
        en.push_str(&format!(
            "<article class=\"example\"><h3>{}</h3><p>{}</p><pre dir=\"ltr\"><code>{}</code></pre><p class=\"label\">Output</p><pre dir=\"ltr\" class=\"output\"><code>{}</code></pre></article>\n",
            html_escape(&example.title.en),
            html_escape(&example.description.en),
            html_escape(example.source.trim_end()),
            html_escape(&example.output.join("\n"))
        ));
        fa.push_str(&format!(
            "<article class=\"example\"><h3>{}</h3><p>{}</p><pre dir=\"ltr\"><code>{}</code></pre><p class=\"label\">خروجی</p><pre dir=\"ltr\" class=\"output\"><code>{}</code></pre></article>\n",
            html_escape(&example.title.fa),
            html_escape(&example.description.fa),
            html_escape(example.source.trim_end()),
            html_escape(&example.output.join("\n"))
        ));
    }
    let _ = language;
    (en, fa)
}

fn keyword_rows_html(language: &LanguageDefinition) -> String {
    let mut rows = String::new();
    let mut roles: Vec<&String> = language.keywords.keys().collect();
    roles.sort();
    for role in roles {
        if let Some(word) = language.keywords.get(role) {
            rows.push_str(&format!(
                "<tr><td>{}</td><td><code dir=\"ltr\">{}</code></td><td><code dir=\"ltr\">{}</code></td></tr>\n",
                html_escape(&role_title(role).fa),
                html_escape(&word.en),
                html_escape(&word.fa)
            ));
        }
    }
    rows
}

fn site_html(language: &LanguageDefinition, examples: &[DocExample]) -> String {
    let (examples_en, examples_fa) = html_examples(language, examples);
    let rows = keyword_rows_html(language);
    let name = html_escape(&language.name);
    let desc_en = html_escape(language.description.en.trim());
    let desc_fa = html_escape(language.description.fa.trim());
    let version = html_escape(&language.version);
    let sample_en = examples
        .first()
        .map(|example| html_escape(example.source.trim_end()))
        .unwrap_or_default();
    let fa = language.keyword_language == KeywordLanguage::Fa;
    format!(
        r##"<!doctype html>
<html lang="{lang}" dir="{dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{name} — documentation</title>
<style>
:root {{ color-scheme: light dark; --bg:#fffdf7; --surface:#ffffff; --ink:#2b2620; --muted:#5b5147; --gold:#d4a017; --gold-bright:#f2c94c; --line:#eadfc0; --code:#1d1814; --code-ink:#f5ebda; }}
@media (prefers-color-scheme: dark) {{ :root {{ --bg:#171310; --surface:#221d18; --ink:#f5ebda; --muted:#c9b99f; --line:#3a2f24; }} }}
* {{ box-sizing: border-box; }}
body {{ margin:0; background:var(--bg); color:var(--ink); font-family:Inter,'IBM Plex Sans Arabic',Vazirmatn,system-ui,sans-serif; line-height:1.65; }}
main {{ max-width: 920px; margin: 0 auto; padding: 32px 20px 64px; }}
.hero {{ padding: 28px; border-radius: 24px; border: 1.5px solid color-mix(in srgb, var(--gold) 45%, var(--line)); background: linear-gradient(135deg, color-mix(in srgb, var(--gold-bright) 18%, var(--surface)), var(--surface)); box-shadow: 0 18px 48px rgba(139,101,8,.14); }}
.eyebrow {{ margin:0 0 6px; color:var(--gold); font-weight:700; font-size:.78rem; letter-spacing:.06em; text-transform:uppercase; }}
h1 {{ margin:0 0 6px; font-size: clamp(1.8rem, 4vw, 2.5rem); letter-spacing:-.02em; }}
h2 {{ margin: 34px 0 12px; font-size: 1.35rem; }}
h3 {{ margin: 0 0 4px; font-size: 1.05rem; }}
p {{ margin: 0 0 10px; color: var(--muted); }}
code, pre {{ font-family:'JetBrains Mono', ui-monospace, Consolas, monospace; }}
pre {{ margin: 0 0 12px; padding: 14px 16px; border-radius: 14px; background: var(--code); color: var(--code-ink); overflow: auto; font-size: .8rem; line-height: 1.55; }}
.example {{ padding: 18px; border-radius: 18px; border: 1.5px solid var(--line); background: var(--surface); margin-bottom: 14px; }}
.example .output {{ background: color-mix(in srgb, var(--code) 88%, var(--gold)); }}
.label {{ font-size: .72rem; font-weight: 700; color: var(--muted); margin: 4px 0 6px; }}
table {{ width: 100%; border-collapse: collapse; margin: 10px 0 18px; font-size: .85rem; }}
th, td {{ text-align: start; padding: 8px 10px; border-bottom: 1px solid var(--line); }}
nav a {{ color: var(--gold); font-weight: 600; text-decoration: none; margin-inline-end: 14px; }}
nav a:hover {{ text-decoration: underline; }}
section[dir="rtl"] {{ font-family: Vazirmatn,'IBM Plex Sans Arabic',Tahoma,sans-serif; }}
.fade-in {{ animation: rise 380ms ease both; }}
@keyframes rise {{ from {{ opacity: 0; transform: translateY(8px); }} to {{ opacity: 1; transform: none; }} }}
@media (prefers-reduced-motion: reduce) {{ .fade-in {{ animation: none; }} }}
</style>
</head>
<body>
<main>
  <header class="hero fade-in">
    <p class="eyebrow">Syntaxia Studio · IR v{ir}</p>
    <h1>{name}</h1>
    <p>{desc_en}</p>
    <p dir="rtl" lang="fa">{desc_fa}</p>
    <nav><a href="#english">English</a><a href="#persian" lang="fa">فارسی</a><a href="#reference">Reference</a><a href="#cookbook">Cookbook</a></nav>
  </header>

  <section id="english" lang="en" dir="ltr" class="fade-in">
    <h2>Getting started</h2>
    <p>Version {version}. Open this example in the playground, press Run and change it step by step.</p>
    <pre dir="ltr"><code>{sample_en}</code></pre>
    <h2 id="cookbook">Cookbook</h2>
    {examples_en}
  </section>

  <section id="persian" lang="fa" dir="rtl" class="fade-in">
    <h2>شروع کار</h2>
    <p>نسخهٔ {version}. این نمونه را در زمین بازی باز کن، اجرا را بزن و قدم‌به‌قدم تغییرش بده.</p>
    <h2>دفترچهٔ نمونه‌ها</h2>
    {examples_fa}
  </section>

  <section id="reference" dir="ltr">
    <h2>Keyword reference <span lang="fa" dir="rtl">/ مرجع کلمات کلیدی</span></h2>
    <table>
      <thead><tr><th>Role</th><th>English</th><th>Persian</th></tr></thead>
      <tbody>{rows}</tbody>
    </table>
  </section>
</main>
</body>
</html>
"##,
        lang = if fa { "fa" } else { "en" },
        dir = if fa { "rtl" } else { "ltr" },
        name = name,
        desc_en = desc_en,
        desc_fa = desc_fa,
        version = version,
        sample_en = sample_en,
        examples_en = examples_en,
        examples_fa = examples_fa,
        rows = rows,
        ir = language.ir_version,
    )
}

/// Generate every documentation file for a language.
/// Generate Markdown + offline HTML docs from the language IR.
///
/// requires: any language IR.
/// ensures: deterministic bilingual docs, examples verified against the
/// parser/type checker/interpreter during generation; never panics.
pub fn generate_docs(language: &LanguageDefinition) -> GeneratedDocs {
    let slug = slug_for(language);
    let examples = generate_examples(language);
    let files = vec![
        DocFile {
            path: "README.md".to_string(),
            content: markdown_readme(language, false),
        },
        DocFile {
            path: "README.en.md".to_string(),
            content: markdown_readme(language, false),
        },
        DocFile {
            path: "README.fa.md".to_string(),
            content: markdown_readme(language, true),
        },
        DocFile {
            path: "getting-started.en.md".to_string(),
            content: getting_started(language, &examples, false),
        },
        DocFile {
            path: "getting-started.fa.md".to_string(),
            content: getting_started(language, &examples, true),
        },
        DocFile {
            path: "reference.en.md".to_string(),
            content: reference_markdown(language, &examples, false),
        },
        DocFile {
            path: "reference.fa.md".to_string(),
            content: reference_markdown(language, &examples, true),
        },
        DocFile {
            path: "cookbook.en.md".to_string(),
            content: examples_markedness(language, &examples, false),
        },
        DocFile {
            path: "cookbook.fa.md".to_string(),
            content: examples_markedness(language, &examples, true),
        },
        DocFile {
            path: "index.html".to_string(),
            content: site_html(language, &examples),
        },
    ];
    let mut files = files;
    for example in &examples {
        files.push(DocFile {
            path: format!("examples/{}.syntaxia", example.id),
            content: example.source.clone(),
        });
        files.push(DocFile {
            path: format!("examples/{}.output.txt", example.id),
            content: format!("{}\n", example.output.join("\n")),
        });
    }
    for file in &mut files {
        file.content = file.content.replace("\r\n", "\n");
    }
    GeneratedDocs {
        slug,
        files,
        examples,
    }
}

/// Validate the language and write `<slug>-docs/` with Markdown docs, English
/// and Persian pages, a self-contained HTML site and runnable examples.
pub fn export_docs(language: &LanguageDefinition, output_dir: &Path) -> DocsExportResult {
    let started = Instant::now();
    let diagnostics: Vec<Diagnostic> = validate_language(language)
        .into_iter()
        .filter(|diagnostic| diagnostic.severity == Severity::Error)
        .collect();
    if !diagnostics.is_empty() {
        return DocsExportResult {
            ok: false,
            folder_path: None,
            files: Vec::new(),
            example_count: 0,
            diagnostics,
            elapsed_ms: started.elapsed().as_millis() as u64,
        };
    }
    let generated = generate_docs(language);
    let folder = output_dir.join(format!("{}-docs", generated.slug));
    if fs::create_dir_all(&folder).is_err() {
        return DocsExportResult {
            ok: false,
            folder_path: None,
            files: Vec::new(),
            example_count: generated.examples.len(),
            diagnostics: Vec::new(),
            elapsed_ms: started.elapsed().as_millis() as u64,
        };
    }
    for file in &generated.files {
        let target = folder.join(&file.path);
        if let Some(parent) = target.parent() {
            let _ = fs::create_dir_all(parent);
        }
        if fs::write(&target, file.content.as_bytes()).is_err() {
            return DocsExportResult {
                ok: false,
                folder_path: Some(folder.to_string_lossy().to_string()),
                files: Vec::new(),
                example_count: generated.examples.len(),
                diagnostics: Vec::new(),
                elapsed_ms: started.elapsed().as_millis() as u64,
            };
        }
    }
    DocsExportResult {
        ok: true,
        folder_path: Some(folder.to_string_lossy().to_string()),
        files: generated
            .files
            .iter()
            .map(|file| file.path.clone())
            .collect(),
        example_count: generated.examples.len(),
        diagnostics: Vec::new(),
        elapsed_ms: started.elapsed().as_millis() as u64,
    }
}

/// JSON summary used by tests/tools.
pub fn summary_json(language: &LanguageDefinition) -> String {
    let generated = generate_docs(language);
    serde_json::to_string_pretty(&json!({
        "slug": generated.slug,
        "files": generated.files.len(),
        "examples": generated.examples.iter().map(|item| item.id.clone()).collect::<Vec<_>>(),
    }))
    .unwrap_or_else(|_| "{}".to_string())
}
