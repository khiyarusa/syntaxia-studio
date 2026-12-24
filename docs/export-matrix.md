# Export Matrix (v4 Stage 46)

Every designed language can leave the app in five shapes. Each target explains
in plain English and Persian what it produced and how to use it; no target is a
fake button.

| Target | What it produces | Plain-language explanation | Automated smoke check |
| --- | --- | --- | --- |
| Native executable | Rust source generated from the language IR, compiled to a stripped native binary (Windows `.exe` in the desktop app). | `nativeExecutableHint` (EN/FA): “This file is your program. Double-click to run it.” | `syntaxia-codegen` golden Rust snapshot + `codegen_cases` conformance programs compiled and run by Ubuntu/Windows CI. |
| WASM widget | Rust WASM module + single-file offline `widget.html` with the program embedded. | `webWidgetHint` (EN/FA): “This file is your web page. Open it in any browser.” | `wasm_conformance` harness runs interpreter ↔ native ↔ WASM byte-identical (9 shared cases). |
| VS Code extension | Extension folder + deterministic `.vsix` package with grammar, snippets and helper. | `vscodeInstallHint` (EN/FA): install with `code --install-extension <file>`. | `syntaxia-vscode` golden folder + VSIX ZIP/CRC tests. |
| Docs site | Markdown docs/model + offline single-file white-gold HTML guide in EN and FA. | Docs export note explains the produced folder and that in-app guide works offline. | `syntaxia-docs` golden `examples/docs/salam` + runnable cookbook verification. |
| Example pack | Language file (`.syntaxia.json`) + gallery bundle / share link / embed snippet. | `saveCopy`, `shareIntro`/`shareEmbedHint` explain the file and link behaviour. | `templateFile`/`share`/`gallery` Vitest suites + gallery example run corpus. |

## Sharing ecosystem rules

- **Offline first:** gallery browsing, rating, importing and remixing work with
  no account and no network. Rating changes and imports are queued locally;
  `flushGalleryQueue` accepts an injected sender so sync can be tested against a
  mocked network (failures keep the queue, success clears it).
- **Anti-spam:** rating changes for a language are limited by a short cooldown
  (`RATING_COOLDOWN_MS`, 1.2 s) with a friendly bilingual message; clicking the
  same star clears the rating.
- **Version history:** each gallery entry shows version count; imports record
  versions in `versionHistory` (bounded to 20 per entry).
- **Packages:** `planPackageUpdates` shows a plain-language diff (`+` new
  helpers, `-` removed helpers, `~` description/dependency changes) and
  `applyPackageUpdates` applies all safe updates in one click with the existing
  lockfile and dependency resolver.
- **Import from text:** BNF-like rule text goes through a review screen
  (`GrammarImportPanel`); readable rules become blocks, comments stay notes, and
  anything unsupported becomes a clearly-marked raw block whose original line
  is preserved — never a silent drop.

## v6 Stage 66 — one-flow exports evidence + honest status

- Legacy Advanced export topics (Native executable, Web widget, VS Code
  extension, Docs site, Save copy/Open file) remain reachable behind Advanced
  and Ctrl+K and are covered by existing Rust golden/conformance tests and
  Playwright flows; browser preview shows honest capability notices instead of
  dead buttons.
- v6 adds a calm visual debugger (`src/v6/DebuggerPanel.tsx`, lazy chunk):
  opens from Ctrl+K / palette «قدم‌به‌قدم برنامه را ببین» / "Step through your
  program"; steps block-by-block, highlights the current block, shows watched
  values as plain cards («چیزهایی که یادش مانده» / "Things it remembers"),
  output so far, speed slider, play/pause/stop, aria-live status, keyboard
  buttons, Esc closes, works in fa+en. Tested in `e2e/v6-debugger.spec.ts`
  with screenshot `docs/screenshots/v6/stage66-debugger-{en,fa}.png`.
- Playground Run now has an explicit **Stop** button while running; stopping
  shows a plain sentence (no raw timeout jargon) and leaves state clean.
- Honest gaps recorded for stage 68/v7: inline interactive input prompts
  (`ask` blocks currently print the question; the interpreter has no blocking
  stdin), a redesigned step-checklist export wizard (legacy export panels stay
  functional and tested), and hosted gallery/publishing remain offline-only.
