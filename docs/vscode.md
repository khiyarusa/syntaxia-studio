# VS Code Extension Generator

Stage 09 adds a one-click VS Code extension generator (`crates/syntaxia-vscode`)
that turns any Syntaxia language into a complete, installable VS Code extension
and a deterministic `.vsix` package.

## What gets generated

For a language with slug `<slug>` (e.g. `salam`) and version `<version>`, the
generator writes `<slug>-vscode/` containing:

| File | Purpose |
| --- | --- |
| `package.json` | Extension manifest: language contribution (`.salam` files, alias, `language-configuration.json`), TextMate grammar, snippets, `New File` command, diagnostics setting, publisher `syntaxia-studio`, engine `^1.85.0`. |
| `language-configuration.json` | Line comments (`//`), brackets, auto-closing/surrounding pairs, Unicode word pattern, indentation rules. |
| `syntaxes/<slug>.tmLanguage.json` | TextMate grammar generated from the IR: active keywords (English or Persian), strings with escapes, numbers (ASCII + Persian/Arabic-Indic digits), `#`/`//` comments, enabled operator groups, function calls and Unicode identifiers. |
| `snippets/<slug>.json` | Snippets for variable, print, if, if/else, while and function using the language's own active keywords and indentation/braces style, with bilingual descriptions. |
| `extension.js` | Dependency-free extension host script: basic diagnostics (unterminated strings, unmatched brackets) with a setting to disable them, whitespace formatter (trim trailing spaces, single final newline), `syntaxia.<slug>.newFile` command with a tiny starter program, and a `registerDebugHook(context)` that registers a `syntaxia` debug configuration provider for future adapters. |
| `README.md`, `CHANGELOG.md`, `LICENSE.txt` | Ready-to-publish docs (features, install command, publishing steps needing the owner's Marketplace token), generated changelog and MIT license. |
| `.vscodeignore` | Keeps generated VSIX files/`node_modules` out of repackaged builds. |

In addition, the exporter builds `<slug>-<version>.vsix` next to the folder. The
VSIX is a deterministic ZIP (stored entries, fixed timestamps, CRC32) containing
`extension.vsixmanifest`, `[Content_Types].xml` and `extension/...` files. It can
be installed offline with:

```bash
code --install-extension salam-0.1.0.vsix
```

## Where it lives

- **Desktop app:** **VS Code extension** card below **Export web widget** in the
  editor. Clicking **Export VS Code extension** calls the 13th Tauri IPC command
  `export_vscode_extension`, which validates the language first (friendly
  bilingual validation diagnostics stop export if the language has errors),
  writes into the app-data `builds/vscode/` folder and shows the VSIX path,
  folder path, file count, localized elapsed time and the generated file list.
- **Browser preview:** shows an honest capability notice (no fake export
  button); the browser bridge returns `E9000` if called.
- **CLI:** `cargo run -p syntaxia-vscode --bin syntaxia-extension -- --template salam --out DIR`
  prints the VSIX path. A committed golden example lives in
  `examples/vscode/salam/` and is compared byte-for-byte by tests.
- **Golden example:** `examples/vscode/salam/` contains the 9 generated files
  for the Salam starter.

## Tested behavior

`crates/syntaxia-vscode/tests/vscode_extension.rs` verifies:

- `package.json`, `language-configuration.json`, grammar and snippets are valid
  JSON; grammar includes Persian keywords (`چاپ`), comments and scopes; snippets
  use the language's keywords.
- `extension.js` passes `node --check` and runs in Node with a tiny `vscode`
  stub: `collectDiagnostics` reports an unterminated string and returns no
  diagnostics for valid code; `activate` and `registerDebugHook` are exported.
- The generated files match the golden `examples/vscode/salam/` folder exactly
  (LF normalized).
- `build_vsix` is deterministic, has ZIP/VSIX magic signatures, contains
  `[Content_Types].xml`, `extension.vsixmanifest` (publisher/identity/assets)
  and every generated file with matching bytes; CRC32 matches the standard
  vector.
- `export_extension` writes the folder and VSIX, reports file names/size, and
  refuses invalid languages (e.g. duplicate keywords) with bilingual
  diagnostics without writing a VSIX.
- Every built-in template generates without panics and without CRLF bytes.
- The Windows CI Tauri command test calls `export_vscode_inner` and checks the
  folder + VSIX magic bytes.

## Honest limits

- **Diagnostics** are intentionally basic (unterminated strings and unmatched
  brackets) because shipping the full parser in the extension host would
  duplicate the Rust core; richer diagnostics can use the future compiled WASM
  module. Formatter is whitespace-only.
- **Debugger hook** registers a configuration provider only; a full Debug Adapter
  Protocol server is not shipped in this stage.
- **Publishing** to the VS Code Marketplace needs the user's own publisher
  account and Personal Access Token. The generator never asks for or stores
  tokens; it produces an installable VSIX and a ready-to-publish folder with
  instructions. `npx @vscode/vsce publish` is an optional network step run by
  the user.
- Persian/English metadata: grammar, snippets and diagnostics follow the
  language's active keyword language; README includes both English and Persian
  taglines; snippet descriptions are bilingual.
