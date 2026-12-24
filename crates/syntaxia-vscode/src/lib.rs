//! Generate a complete VS Code extension for a Syntaxia language from its IR:
//! TextMate grammar, language configuration, snippets, extension host script
//! (basic diagnostics, whitespace formatter, new-file command, debugger hook),
//! README/CHANGELOG/license, and a deterministic installable `.vsix` package.

use std::fs;
use std::path::Path;
use std::time::Instant;

use serde::{Deserialize, Serialize};
use serde_json::json;
use syntaxia_ir::{validate_language, Diagnostic, KeywordLanguage, LanguageDefinition, Severity};

pub const PUBLISHER: &str = "syntaxia-studio";
pub const VSCODE_ENGINE: &str = "^1.85.0";

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExtensionFile {
    pub path: String,
    pub content: String,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VscodeExportResult {
    pub ok: bool,
    pub folder_path: Option<String>,
    pub vsix_path: Option<String>,
    pub vsix_bytes: usize,
    pub files: Vec<String>,
    pub diagnostics: Vec<Diagnostic>,
    pub elapsed_ms: u64,
}

/// Filesystem-safe VS Code language/extension slug.
pub fn slug_for(language: &LanguageDefinition) -> String {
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

fn extension_version(language: &LanguageDefinition) -> String {
    let candidate = language.version.trim();
    let parts: Vec<&str> = candidate.split('.').collect();
    let valid = parts.len() == 3
        && parts
            .iter()
            .all(|part| !part.is_empty() && part.chars().all(|ch| ch.is_ascii_digit()));
    if valid {
        candidate.to_string()
    } else {
        "0.1.0".to_string()
    }
}

fn active_keyword(language: &LanguageDefinition, role: &str) -> String {
    match language.keywords.get(role) {
        Some(keyword) => match language.keyword_language {
            KeywordLanguage::En => keyword.en.clone(),
            KeywordLanguage::Fa => keyword.fa.clone(),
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

fn escape_regex(text: &str) -> String {
    let mut out = String::new();
    for ch in text.chars() {
        if matches!(
            ch,
            '\\' | '^' | '$' | '.' | '|' | '?' | '*' | '+' | '(' | ')' | '[' | ']' | '{' | '}'
        ) {
            out.push('\\');
        }
        out.push(ch);
    }
    out
}

#[allow(clippy::too_many_lines)]
fn textmate_grammar(language: &LanguageDefinition, slug: &str) -> String {
    let mut keywords: Vec<String> = language
        .keywords
        .values()
        .map(|keyword| match language.keyword_language {
            KeywordLanguage::En => keyword.en.clone(),
            KeywordLanguage::Fa => keyword.fa.clone(),
        })
        .filter(|word| !word.trim().is_empty())
        .collect();
    keywords.sort();
    keywords.dedup();
    let keyword_regex = format!(
        "\\b({})\\b",
        keywords
            .iter()
            .map(|word| escape_regex(word))
            .collect::<Vec<_>>()
            .join("|")
    );
    let has_arithmetic = language.operators.arithmetic;
    let has_comparison = language.operators.comparison;
    let has_logical = language.operators.logical;
    let mut patterns = vec![
        json!({
            "name": "comment.line.syntaxia",
            "match": "(#|//).*$"
        }),
        json!({
            "name": "string.quoted.double.syntaxia",
            "begin": "\"",
            "end": "\"",
            "patterns": [
                { "name": "constant.character.escape.syntaxia", "match": "\\\\." }
            ]
        }),
        json!({
            "name": "constant.numeric.syntaxia",
            "match": "\\b[0-9\\u06F0-\\u06F9\\u0660-\\u0669]+(\\.[0-9\\u06F0-\\u06F9\\u0660-\\u0669]+)?\\b"
        }),
    ];
    // Keywords after numbers/strings so word boundary matches still work cleanly.
    patterns.push(json!({
        "name": "keyword.control.syntaxia",
        "match": keyword_regex
    }));
    if has_arithmetic || has_comparison || has_logical {
        let mut parts = Vec::new();
        if has_arithmetic {
            parts.push("[+\\-*/%]".to_string());
        }
        if has_comparison {
            parts.push("[=<>!]=?".to_string());
        }
        if has_logical {
            parts.push("\\b(and|or|not)\\b".to_string());
        }
        patterns.push(json!({
            "name": "keyword.operator.syntaxia",
            "match": format!("({})", parts.join("|"))
        }));
    }
    patterns.push(json!({
        "name": "entity.name.function.syntaxia",
        "match": "[\\p{L}_][\\p{L}\\p{N}_]*(?=\\s*\\()"
    }));
    patterns.push(json!({
        "name": "variable.other.syntaxia",
        "match": "[\\p{L}_][\\p{L}\\p{N}_]*"
    }));
    let grammar = json!({
        "name": format!("{} Language", language.name),
        "scopeName": format!("source.{slug}"),
        "fileTypes": [slug],
        "patterns": patterns,
        "repository": {}
    });
    format!(
        "{}\n",
        serde_json::to_string_pretty(&grammar).unwrap_or_else(|_| "{}".to_string())
    )
}

fn language_configuration() -> String {
    let config = json!({
        "comments": { "lineComment": "//" },
        "brackets": [["{", "}"], ["[", "]"], ["(", ")"]],
        "autoClosingPairs": [
            { "open": "{", "close": "}" },
            { "open": "[", "close": "]" },
            { "open": "(", "close": ")" },
            { "open": "\"", "close": "\"", "notIn": ["string"] }
        ],
        "surroundingPairs": [["{", "}"], ["[", "]"], ["(", ")"], ["\"", "\""]],
        "wordPattern": "[\\p{L}_][\\p{L}\\p{N}_]*",
        "indentationRules": {
            "increaseIndentPattern": ".*(\\{|\\b(if|while|function)\\b.*)$",
            "decreaseIndentPattern": "^\\s*(\\}|\\)|\\])"
        }
    });
    format!(
        "{}\n",
        serde_json::to_string_pretty(&config).unwrap_or_else(|_| "{}".to_string())
    )
}

fn escape_snippet(text: &str) -> String {
    text.replace('\\', "\\\\")
        .replace('$', "\\$")
        .replace('}', "\\}")
}

fn snippets(language: &LanguageDefinition, slug: &str) -> String {
    let let_kw = escape_snippet(&active_keyword(language, "let"));
    let print_kw = escape_snippet(&active_keyword(language, "print"));
    let if_kw = escape_snippet(&active_keyword(language, "if"));
    let else_kw = escape_snippet(&active_keyword(language, "else"));
    let while_kw = escape_snippet(&active_keyword(language, "while"));
    let fn_kw = escape_snippet(&active_keyword(language, "function"));
    let return_kw = escape_snippet(&active_keyword(language, "return"));
    let indented = language.syntax_style == syntaxia_ir::SyntaxStyle::Indentation;
    let if_body = if indented {
        format!("{if_kw} ${{1:condition}}\n\t${{2:body}}")
    } else {
        format!("{if_kw} ${{1:condition}} {{\n\t${{2:body}}\n}}")
    };
    let if_else_body = if indented {
        format!("{if_kw} ${{1:condition}}\n\t${{2:body}}\n{else_kw}\n\t${{3:other}}")
    } else {
        format!("{if_kw} ${{1:condition}} {{\n\t${{2:body}}\n}} {else_kw} {{\n\t${{3:other}}\n}}")
    };
    let while_body = if indented {
        format!("{while_kw} ${{1:condition}}\n\t${{2:body}}")
    } else {
        format!("{while_kw} ${{1:condition}} {{\n\t${{2:body}}\n}}")
    };
    let function_body = if indented {
        format!("{fn_kw} ${{1:name}}(${{2:args}})\n\t${{3:body}}\n\t{return_kw} ${{4:value}}")
    } else {
        format!(
            "{fn_kw} ${{1:name}}(${{2:args}}) {{\n\t${{3:body}}\n\t{return_kw} ${{4:value}}\n}}"
        )
    };
    let body = json!({
        "Let variable": {
            "prefix": let_kw,
            "body": format!("{let_kw} ${{1:name}} = ${{2:value}}"),
            "description": "Create a variable · ساختن متغیر"
        },
        "Print value": {
            "prefix": print_kw,
            "body": format!("{print_kw}(${{1:value}})"),
            "description": "Print a value · چاپ یک مقدار"
        },
        "If block": {
            "prefix": if_kw,
            "body": if_body,
            "description": "Run code when a condition is true · اجرای شرطی"
        },
        "If else block": {
            "prefix": format!("{if_kw} else"),
            "body": if_else_body,
            "description": "Two-way condition · شرط دوطرفه"
        },
        "While loop": {
            "prefix": while_kw,
            "body": while_body,
            "description": "Repeat while a condition is true · حلقهٔ تکرار"
        },
        "Function": {
            "prefix": fn_kw,
            "body": function_body,
            "description": "Declare a function · تعریف تابع"
        }
    });
    let _ = slug;
    format!(
        "{}\n",
        serde_json::to_string_pretty(&body).unwrap_or_else(|_| "{}".to_string())
    )
}

fn extension_js(language: &LanguageDefinition, slug: &str) -> String {
    let sample = format!(
        "{} x = 1\n{}(x)\n",
        active_keyword(language, "let"),
        active_keyword(language, "print")
    );
    let fa = language.keyword_language == KeywordLanguage::Fa;
    let messages = if fa {
        json!({
            "unterminated": "این رشتهٔ متنی با \" بسته نشده است.",
            "closeBracket": "این پرانتز/آکولاد/براکت بسته نشده است.",
            "extraBracket": "این بسته‌کننده جفت بازکننده ندارد.",
            "debugName": "اجرای فایل سینتاکسیا"
        })
    } else {
        json!({
            "unterminated": "This text isn't closed with a double quote.",
            "closeBracket": "This bracket is opened here but never closed.",
            "extraBracket": "This closing bracket has no matching opening bracket.",
            "debugName": "Run Syntaxia file"
        })
    };
    let js = format!(
        r#"'use strict';
// Generated by Syntaxia Studio for the language "{name}" (slug: {slug}).
// No dependencies: grammar, snippets and language config are plain JSON files.
const vscode = require('vscode');

const LANGUAGE_ID = {language_id};
const DISPLAY_NAME = {display_name};
const SAMPLE = {sample};
const MESSAGES = {messages};

function collectDiagnostics(document) {{
  const diagnostics = [];
  const text = document.getText();
  const lines = text.split(/\r?\n/);
  const stack = [];
  const pairs = {{ '}}': '{{', ')': '(', ']': '[' }};
  lines.forEach((line, lineIndex) => {{
    let inString = false;
    let escaped = false;
    for (let i = 0; i < line.length; i += 1) {{
      const ch = line[i];
      if (inString) {{
        if (escaped) escaped = false;
        else if (ch === '\\\\') escaped = true;
        else if (ch === '"') inString = false;
        continue;
      }}
      if (ch === '"') {{ inString = true; continue; }}
      if (ch === '#' || (ch === '/' && line[i + 1] === '/')) break;
      if (ch === '{{' || ch === '(' || ch === '[') stack.push({{ ch, line: lineIndex, column: i }});
      if (ch === '}}' || ch === ')' || ch === ']') {{
        const top = stack.pop();
        if (!top || top.ch !== pairs[ch]) {{
          const range = new vscode.Range(lineIndex, i, lineIndex, i + 1);
          diagnostics.push(new vscode.Diagnostic(range, MESSAGES.extraBracket, vscode.DiagnosticSeverity.Error));
        }}
      }}
    }}
    if (inString) {{
      const range = new vscode.Range(lineIndex, Math.max(0, line.length - 1), lineIndex, line.length);
      diagnostics.push(new vscode.Diagnostic(range, MESSAGES.unterminated, vscode.DiagnosticSeverity.Error));
    }}
  }});
  for (const open of stack) {{
    const range = new vscode.Range(open.line, open.column, open.line, open.column + 1);
    diagnostics.push(new vscode.Diagnostic(range, MESSAGES.closeBracket, vscode.DiagnosticSeverity.Error));
  }}
  return diagnostics;
}}

function registerDebugHook(context) {{
  if (!vscode.debug || !vscode.debug.registerDebugConfigurationProvider) return;
  context.subscriptions.push(
    vscode.debug.registerDebugConfigurationProvider('syntaxia', {{
      resolveDebugConfiguration(_folder, config) {{
        return Object.assign({{ type: 'syntaxia', request: 'launch', name: MESSAGES.debugName }}, config);
      }},
    }}),
  );
}}

function activate(context) {{
  const settings = () => vscode.workspace.getConfiguration('syntaxia.' + LANGUAGE_ID).get('diagnostics.enabled', true);
  const collection = vscode.languages.createDiagnosticCollection(LANGUAGE_ID);
  const refresh = (document) => {{
    if (!document || document.languageId !== LANGUAGE_ID) return;
    collection.set(document.uri, settings() ? collectDiagnostics(document) : []);
  }};
  context.subscriptions.push(collection);
  context.subscriptions.push(
    vscode.workspace.onDidOpenTextDocument(refresh),
    vscode.workspace.onDidChangeTextDocument((event) => refresh(event.document)),
    vscode.workspace.onDidCloseTextDocument((document) => collection.delete(document.uri)),
  );
  vscode.workspace.textDocuments.forEach(refresh);

  context.subscriptions.push(
    vscode.languages.registerDocumentFormattingEditProvider(LANGUAGE_ID, {{
      provideDocumentFormattingEdits(document) {{
        const lines = document.getText().split(/\r?\n/).map((line) => line.replace(/[ \t]+$/, ''));
        const formatted = lines.join('\n').replace(/\n*$/, '\n');
        const lastLine = document.lineCount - 1;
        const fullRange = new vscode.Range(0, 0, lastLine, document.lineAt(lastLine).text.length);
        if (formatted === document.getText()) return [];
        return [vscode.TextEdit.replace(fullRange, formatted)];
      }},
    }}),
    vscode.commands.registerCommand('syntaxia.' + LANGUAGE_ID + '.newFile', async () => {{
      const document = await vscode.workspace.openTextDocument({{ language: LANGUAGE_ID, content: SAMPLE }});
      await vscode.window.showTextDocument(document);
    }}),
  );

  registerDebugHook(context);
}}

function deactivate() {{}}

module.exports = {{ activate, deactivate, registerDebugHook, collectDiagnostics }};
"#,
        name = language.name.replace('"', "'"),
        slug = slug,
        language_id = serde_json::to_string(slug).unwrap_or_else(|_| "\"language\"".to_string()),
        display_name = serde_json::to_string(&format!("{} Language", language.name))
            .unwrap_or_else(|_| "\"Language\"".to_string()),
        sample = serde_json::to_string(&sample).unwrap_or_else(|_| "\"\"".to_string()),
        messages = serde_json::to_string(&messages).unwrap_or_else(|_| "{}".to_string()),
    );
    js.replace("\r\n", "\n")
}

fn package_json(language: &LanguageDefinition, slug: &str, version: &str) -> String {
    let package = json!({
        "name": format!("{slug}-language"),
        "displayName": format!("{} Language", language.name),
        "description": format!(
            "Syntax highlighting, snippets, diagnostics and formatter for {}. {}",
            language.name, language.description.en
        ),
        "version": version,
        "publisher": PUBLISHER,
        "license": "MIT",
        "engines": { "vscode": VSCODE_ENGINE },
        "categories": ["Programming Languages", "Snippets", "Formatters", "Linters"],
        "keywords": ["syntaxia", slug, "language"],
        "activationEvents": [format!("onLanguage:{slug}")],
        "main": "./extension.js",
        "contributes": {
            "languages": [{
                "id": slug,
                "aliases": [language.name, slug],
                "extensions": [format!(".{slug}")],
                "configuration": "./language-configuration.json"
            }],
            "grammars": [{
                "language": slug,
                "scopeName": format!("source.{slug}"),
                "path": format!("./syntaxes/{slug}.tmLanguage.json")
            }],
            "snippets": [{
                "language": slug,
                "path": format!("./snippets/{slug}.json")
            }],
            "commands": [{
                "command": format!("syntaxia.{slug}.newFile"),
                "title": format!("{}: New File", language.name)
            }],
            "configuration": {
                "title": format!("{} Language", language.name),
                "properties": {
                    format!("syntaxia.{slug}.diagnostics.enabled"): {
                        "type": "boolean",
                        "default": true,
                        "description": "Show basic bracket and string diagnostics for this language."
                    }
                }
            }
        }
    });
    format!(
        "{}\n",
        serde_json::to_string_pretty(&package).unwrap_or_else(|_| "{}".to_string())
    )
}

fn readme_md(language: &LanguageDefinition, slug: &str, version: &str) -> String {
    format!(
        "# {} Language — VS Code extension\n\n\
Syntax highlighting, snippets, basic diagnostics, a whitespace formatter and a\n\
debugger hook for **{}** (`{}`), generated by Syntaxia Studio.\n\n\
- Version: `{version}` · Publisher: `{PUBLISHER}` · Extension id: `{PUBLISHER}.{slug}-language`\n\
- Tagline: {} — {}\n\n\
## Features\n\n\
- TextMate grammar for keywords, strings, numbers, comments, operators and function calls (Persian and Unicode identifiers supported).\n\
- Snippets for variable, print, if/else, while and function blocks using this language's own keywords.\n\
- Basic diagnostics: unterminated strings and unmatched brackets, with a setting to turn diagnostics off.\n\
- Formatter: trims trailing whitespace and ensures a single final newline.\n\
- Command **{}: New File** creates an untitled file with a tiny runnable program.\n\
- Debugger hook: exports `registerDebugHook(context)` and registers a `syntaxia` debug configuration provider for future adapters.\n\n\
## Install from the generated VSIX\n\n\
```bash\n\
code --install-extension {slug}-{version}.vsix\n\
```\n\n\
## Publish (requires your own Marketplace publisher + token)\n\n\
1. Replace `\"publisher\"` in `package.json` (or run `vsce create-publisher`) with your Marketplace id.\n\
2. Sign in with `vsce login <publisher>` using your Personal Access Token.\n\
3. Run `npx @vscode/vsce publish` in this folder, or `vsce package` to re-build the VSIX.\n\n\
Publishing needs your Microsoft account/VSCode Marketplace token, so Syntaxia Studio\n\
never stores or asks for it; the generated folder and VSIX are ready to publish.\n",
        language.name,
        language.name,
        slug,
        language.description.en.trim(),
        language.description.fa.trim(),
        language.name,
    )
    .replace("\r\n", "\n")
}

fn changelog_md(language: &LanguageDefinition, version: &str) -> String {
    format!(
        "# Changelog\n\n## {version}\n- Generated by Syntaxia Studio for {} (IR v{}).\n",
        language.name, language.ir_version
    )
}

fn license_txt() -> String {
    "MIT License\n\nCopyright (c) Syntaxia Studio\n\nPermission is hereby granted, free of charge, to any person obtaining a copy\nof this software and associated documentation files (the \"Software\"), to deal\nin the Software without restriction, including without limitation the rights\nto use, copy, modify, merge, publish, distribute, sublicense, and/or sell\ncopies of the Software, and to permit persons to whom the Software is\nfurnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all\ncopies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR\nIMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,\nFITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE\nAUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER\nLIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,\nOUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE\nSOFTWARE.\n".to_string()
}

fn xml_escape(text: &str) -> String {
    text.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&apos;")
}

fn vsix_manifest(language: &LanguageDefinition, slug: &str, version: &str) -> String {
    format!(
        "<?xml version=\"1.0\" encoding=\"utf-8\"?>\n\
<PackageManifest Version=\"2.0.0\" xmlns=\"http://schemas.microsoft.com/developer/vsx-schema/2011\" xmlns:d=\"http://schemas.microsoft.com/developer/vsx-schema-design/2011\">\n\
  <Metadata>\n\
    <Identity Language=\"en-US\" Id=\"{slug}-language\" Version=\"{version}\" Publisher=\"{PUBLISHER}\" />\n\
    <DisplayName>{display}</DisplayName>\n\
    <Description xml:space=\"preserve\">{description}</Description>\n\
    <Tags>syntaxia,language,{slug}</Tags>\n\
    <Categories>Programming Languages</Categories>\n\
    <Properties>\n\
      <Property Id=\"Microsoft.VisualStudio.Code.Engine\" Value=\"{VSCODE_ENGINE}\" />\n\
      <Property Id=\"Microsoft.VisualStudio.Code.ExtensionDependencies\" Value=\"\" />\n\
      <Property Id=\"Microsoft.VisualStudio.Code.ExtensionPack\" Value=\"\" />\n\
    </Properties>\n\
  </Metadata>\n\
  <Installation>\n\
    <InstallationTarget Id=\"Microsoft.VisualStudio.Code\" />\n\
  </Installation>\n\
  <Dependencies />\n\
  <Assets>\n\
    <Asset Type=\"Microsoft.VisualStudio.Code.Manifest\" Path=\"extension/package.json\" Addressable=\"true\" />\n\
    <Asset Type=\"Microsoft.VisualStudio.Services.Content.Details\" Path=\"extension/README.md\" Addressable=\"true\" />\n\
  </Assets>\n\
</PackageManifest>\n",
        slug = slug,
        version = version,
        PUBLISHER = PUBLISHER,
        display = xml_escape(&format!("{} Language", language.name)),
        description = xml_escape(&format!(
            "Syntax highlighting, snippets, diagnostics and formatter for {}.",
            language.name
        )),
        VSCODE_ENGINE = VSCODE_ENGINE
    )
}

fn content_types_xml() -> String {
    "<?xml version=\"1.0\" encoding=\"utf-8\"?>\n\
<Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\">\n\
  <Default Extension=\".json\" ContentType=\"application/json\"/>\n\
  <Default Extension=\".js\" ContentType=\"application/javascript\"/>\n\
  <Default Extension=\".md\" ContentType=\"text/markdown\"/>\n\
  <Default Extension=\".txt\" ContentType=\"text/plain\"/>\n\
  <Default Extension=\".vsixmanifest\" ContentType=\"text/xml\"/>\n\
</Types>\n"
        .to_string()
}

/// Pure deterministic generation of every extension file (LF normalized).
/// Generate the VS Code extension file set from the language IR.
///
/// requires: any language IR (validated or not).
/// ensures: deterministic file list with grammar/config/snippets/extension/
/// README/LICENSE; input is never mutated; never panics.
pub fn generate_extension(language: &LanguageDefinition) -> Vec<ExtensionFile> {
    let slug = slug_for(language);
    let version = extension_version(language);
    let mut files = vec![
        ExtensionFile {
            path: "package.json".to_string(),
            content: package_json(language, &slug, &version),
        },
        ExtensionFile {
            path: "language-configuration.json".to_string(),
            content: language_configuration(),
        },
        ExtensionFile {
            path: format!("syntaxes/{slug}.tmLanguage.json"),
            content: textmate_grammar(language, &slug),
        },
        ExtensionFile {
            path: format!("snippets/{slug}.json"),
            content: snippets(language, &slug),
        },
        ExtensionFile {
            path: "extension.js".to_string(),
            content: extension_js(language, &slug),
        },
        ExtensionFile {
            path: "README.md".to_string(),
            content: readme_md(language, &slug, &version),
        },
        ExtensionFile {
            path: "CHANGELOG.md".to_string(),
            content: changelog_md(language, &version),
        },
        ExtensionFile {
            path: "LICENSE.txt".to_string(),
            content: license_txt(),
        },
        ExtensionFile {
            path: ".vscodeignore".to_string(),
            content: ".vscodeignore\n*.vsix\nnode_modules/**\n".to_string(),
        },
    ];
    for file in &mut files {
        file.content = file.content.replace("\r\n", "\n");
    }
    files
}

fn crc32(data: &[u8]) -> u32 {
    let mut crc = 0xFFFF_FFFFu32;
    for byte in data {
        crc ^= *byte as u32;
        for _ in 0..8 {
            let mask = (crc & 1).wrapping_neg();
            crc = (crc >> 1) ^ (0xEDB8_8320 & mask);
        }
    }
    !crc
}

/// Minimal deterministic ZIP writer using stored (uncompressed) entries; the
/// `.vsix` format is a ZIP with a manifest and content-types at the root.
fn write_stored_zip(entries: &[(String, Vec<u8>)]) -> Vec<u8> {
    let mut out = Vec::new();
    let mut central = Vec::new();
    let (dos_time, dos_date) = (0u16, 0x21u16); // 1980-01-01 00:00:00 (deterministic)
    for (name, data) in entries {
        let name_bytes = name.as_bytes();
        let offset = out.len() as u32;
        let crc = crc32(data);
        let size = data.len() as u32;
        out.extend_from_slice(&0x0403_4b50u32.to_le_bytes());
        out.extend_from_slice(&20u16.to_le_bytes());
        out.extend_from_slice(&0x0800u16.to_le_bytes());
        out.extend_from_slice(&0u16.to_le_bytes()); // stored
        out.extend_from_slice(&dos_time.to_le_bytes());
        out.extend_from_slice(&dos_date.to_le_bytes());
        out.extend_from_slice(&crc.to_le_bytes());
        out.extend_from_slice(&size.to_le_bytes());
        out.extend_from_slice(&size.to_le_bytes());
        out.extend_from_slice(&(name_bytes.len() as u16).to_le_bytes());
        out.extend_from_slice(&0u16.to_le_bytes());
        out.extend_from_slice(name_bytes);
        out.extend_from_slice(data);
        central.extend_from_slice(&0x0201_4b50u32.to_le_bytes());
        central.extend_from_slice(&20u16.to_le_bytes());
        central.extend_from_slice(&20u16.to_le_bytes());
        central.extend_from_slice(&0x0800u16.to_le_bytes());
        central.extend_from_slice(&0u16.to_le_bytes());
        central.extend_from_slice(&dos_time.to_le_bytes());
        central.extend_from_slice(&dos_date.to_le_bytes());
        central.extend_from_slice(&crc.to_le_bytes());
        central.extend_from_slice(&size.to_le_bytes());
        central.extend_from_slice(&size.to_le_bytes());
        central.extend_from_slice(&(name_bytes.len() as u16).to_le_bytes());
        central.extend_from_slice(&0u16.to_le_bytes());
        central.extend_from_slice(&0u16.to_le_bytes());
        central.extend_from_slice(&0u16.to_le_bytes());
        central.extend_from_slice(&0u16.to_le_bytes());
        central.extend_from_slice(&0u32.to_le_bytes());
        central.extend_from_slice(&offset.to_le_bytes());
        central.extend_from_slice(name_bytes);
    }
    let central_offset = out.len() as u32;
    let central_size = central.len() as u32;
    out.extend_from_slice(&central);
    out.extend_from_slice(&0x0605_4b50u32.to_le_bytes());
    out.extend_from_slice(&0u16.to_le_bytes());
    out.extend_from_slice(&0u16.to_le_bytes());
    out.extend_from_slice(&(entries.len() as u16).to_le_bytes());
    out.extend_from_slice(&(entries.len() as u16).to_le_bytes());
    out.extend_from_slice(&central_size.to_le_bytes());
    out.extend_from_slice(&central_offset.to_le_bytes());
    out.extend_from_slice(&0u16.to_le_bytes());
    out
}

/// Build a deterministic `.vsix` package from generated extension files.
pub fn build_vsix(language: &LanguageDefinition) -> Vec<u8> {
    let slug = slug_for(language);
    let version = extension_version(language);
    let mut entries: Vec<(String, Vec<u8>)> = vec![
        (
            "extension.vsixmanifest".to_string(),
            vsix_manifest(language, &slug, &version).into_bytes(),
        ),
        (
            "[Content_Types].xml".to_string(),
            content_types_xml().into_bytes(),
        ),
    ];
    for file in generate_extension(language) {
        entries.push((
            format!("extension/{}", file.path),
            file.content.into_bytes(),
        ));
    }
    write_stored_zip(&entries)
}

/// Validate the language, write the extension folder and `.vsix` package.
pub fn export_extension(language: &LanguageDefinition, output_dir: &Path) -> VscodeExportResult {
    let started = Instant::now();
    let diagnostics: Vec<Diagnostic> = validate_language(language)
        .into_iter()
        .filter(|diagnostic| diagnostic.severity == Severity::Error)
        .collect();
    if !diagnostics.is_empty() {
        return VscodeExportResult {
            ok: false,
            folder_path: None,
            vsix_path: None,
            vsix_bytes: 0,
            files: Vec::new(),
            diagnostics,
            elapsed_ms: started.elapsed().as_millis() as u64,
        };
    }
    let slug = slug_for(language);
    let version = extension_version(language);
    let files = generate_extension(language);
    let folder = output_dir.join(format!("{slug}-vscode"));
    if fs::create_dir_all(&folder).is_err() {
        return VscodeExportResult {
            ok: false,
            folder_path: None,
            vsix_path: None,
            vsix_bytes: 0,
            files: Vec::new(),
            diagnostics: Vec::new(),
            elapsed_ms: started.elapsed().as_millis() as u64,
        };
    }
    for file in &files {
        let target = folder.join(&file.path);
        if let Some(parent) = target.parent() {
            let _ = fs::create_dir_all(parent);
        }
        if fs::write(&target, file.content.as_bytes()).is_err() {
            return VscodeExportResult {
                ok: false,
                folder_path: Some(folder.to_string_lossy().to_string()),
                vsix_path: None,
                vsix_bytes: 0,
                files: Vec::new(),
                diagnostics: Vec::new(),
                elapsed_ms: started.elapsed().as_millis() as u64,
            };
        }
    }
    let vsix = build_vsix(language);
    let vsix_path = output_dir.join(format!("{slug}-{version}.vsix"));
    if fs::write(&vsix_path, &vsix).is_err() {
        return VscodeExportResult {
            ok: false,
            folder_path: Some(folder.to_string_lossy().to_string()),
            vsix_path: None,
            vsix_bytes: 0,
            files: files.iter().map(|file| file.path.clone()).collect(),
            diagnostics: Vec::new(),
            elapsed_ms: started.elapsed().as_millis() as u64,
        };
    }
    VscodeExportResult {
        ok: true,
        folder_path: Some(folder.to_string_lossy().to_string()),
        vsix_path: Some(vsix_path.to_string_lossy().to_string()),
        vsix_bytes: vsix.len(),
        files: files.iter().map(|file| file.path.clone()).collect(),
        diagnostics: Vec::new(),
        elapsed_ms: started.elapsed().as_millis() as u64,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn crc32_matches_known_vector() {
        assert_eq!(crc32(b"123456789"), 0xCBF4_3926);
    }

    #[test]
    fn slug_sanitizes_unsafe_ids() {
        let mut language = syntaxia_ir::templates::find_template("salam")
            .unwrap()
            .unwrap();
        language.id = "My Cool_Lang!".to_string();
        assert_eq!(slug_for(&language), "my-cool-lang");
    }
}
