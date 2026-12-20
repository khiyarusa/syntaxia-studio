# Syntaxia Studio

**Design your own programming language. No compiler knowledge required.**

Syntaxia Studio is a cute, Scratch-like Windows 10/11 desktop app that lets anyone
design a real, fast, flexible programming language with blocks and friendly forms,
test it live, and export a real compiler, native executables, a VS Code extension,
documentation and examples. Languages built here compile through Rust to native
binaries, so they are genuinely fast, not toys.

- Visual language designer: keywords (English or Persian), syntax blocks, types, features
- Live playground with friendly Persian/English errors
- Native Windows executables, WebAssembly web export, VS Code extension generator
- Standard library packs: files, network, games, data, UI, automation
- Auto-generated documentation and beautiful examples for every language
- English-first UI with full Persian RTL, proper fonts and Jalali calendar

Built in continuous autonomous stages. See `AGENTS.md` and `docs/10-roadmap.md`.

## Status — Stage 00 · Foundation ✅

The foundation is in place and verified in CI:

- Tauri 2 desktop shell (Rust core + React 19 / TypeScript UI) with a minimal,
  audited capability set and strict CSP.
- Versioned Language Definition IR (`irVersion: 1`) in JSON as the single source
  of truth, plus a versioned project wrapper (`formatVersion: 1`).
- Five runnable starter languages in `examples/templates/`: **Salam** (Persian),
  **Bolt**, **Pixel**, **DataFlow**, **Core**. Each is validated by the same
  shared test fixtures as the app.
- A real end-to-end slice: pick a starter, edit the language name, taglines and
  all nine words in English and/or Persian, see live friendly diagnostics, apply
  one-click fixes, undo/redo (up to 100 steps), and watch every change autosave.
- Crash-safe project storage: atomic temp-file + fsync + rename writes, autosave
  journal, backup fallback, recovery banner, and preservation of damaged files.
  Losing user work is treated as the worst bug class.
- White & gold design language, cute animated fox mascot, bundled Inter /
  Vazirmatn / IBM Plex Sans Arabic / JetBrains Mono fonts (fully offline),
  complete English + Persian RTL mirroring, Persian numerals and Jalali dates.
- Accessibility and RTL verified by automated tests (axe WCAG 2 A/AA scans,
  contrast-ratio tests, keyboard flow, reduced-motion behaviour, RTL overflow).

| Welcome (English) | Editor (Persian RTL) |
| --- | --- |
| ![Welcome screen](docs/screenshots/stage-00-welcome-en.png) | ![Persian editor](docs/screenshots/stage-00-editor-fa.png) |

More screenshots: `docs/screenshots/`. Capability differences between the
Windows app and the browser preview are documented in
[`docs/capability-matrix.md`](docs/capability-matrix.md).

## Quick start

Requirements: Node 22+, Rust stable (1.77+). Windows 10/11 is the product target;
Linux/macOS are supported for development and tests.

```bash
npm ci
npm run dev            # Vite dev server at http://localhost:1420
npm run tauri dev      # Windows desktop app (needs WebView2 on Windows)
npm test               # Vitest unit + component tests (68 tests)
npm run test:e2e       # Playwright UI, RTL, a11y & screenshot tests
npm run lint
npm run typecheck
cargo test -p syntaxia-ir
cargo run -p syntaxia-ir --example validate_templates
npm run tauri build    # Windows executable + NSIS installer
```

See [`docs/development.md`](docs/development.md) for architecture, persistence
design, CI details and how to regenerate screenshots.

## Repository layout

```text
crates/syntaxia-ir/     Versioned IR, validation, fixes, templates, storage
src/                    React + TypeScript UI (white-gold design system, i18n)
src-tauri/              Tauri 2 Windows desktop shell + IPC commands
examples/templates/     Five starter Language Definition IR JSON files
examples/fixtures/      Shared validation fixtures (Rust ↔ TypeScript parity)
examples/projects/      Runnable example project
e2e/                    Playwright flows, axe scans and screenshots
docs/                   Vision, stage plans, design and engineering docs
.github/workflows/      CI: Ubuntu checks + Windows Tauri build
```

License: MIT OR Apache-2.0.
