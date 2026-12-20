# Syntaxia Studio

**Design your own programming language. No compiler knowledge required.**

Syntaxia Studio is a cute, Scratch-like Windows 10/11 desktop app that lets anyone
design a real, fast, flexible programming language with blocks and friendly forms,
test it live, and export a real compiler, native executables, a VS Code extension,
documentation and examples. Languages built here compile through Rust to native
binaries, so they are genuinely fast, not toys.

## Status — Stage 02 · Language IR Designer Core ✅

Stages 00 (Foundation), 01 (Cute Shell Design System) and 02 (Language IR
Designer Core) are complete and verified in CI (Ubuntu checks + Windows Tauri 2
build/installer):

- **Full language designer core**: pick one of six starter languages filtered by
  kind (Education, Scripting, Game, Data, Systems, Web — including new **Webby**),
  then shape name, bilingual taglines, all nine EN/FA words, **typing strictness
  slider** (Dynamic → Inferred → Strict), **syntax blocks** (Indentation vs
  Braces), **operator groups** (Arithmetic, Comparison, Logic, Assignment) and
  **nine feature toggles** (functions, classes, lists, maps, files, network,
  async, generics, null safety). Every change autosaves, participates in
  undo/redo and updates the live sample program instantly.
- **Guided repair, never a dead end**: duplicate/empty/invalid keywords,
  missing roles, async-without-functions, null-safety/generics with dynamic
  typing and “all operators off” produce friendly bilingual diagnostics with
  structured one-click fixes (verified by shared Rust ↔ TypeScript fixtures).
- **White & gold design system**: three-pane shell (jewel-colored Palette with
  search and pinned favorites, dotted-grid canvas, right rail with live sample,
  Checks and expert IR), animated fox mascot with four moods, first-run golden
  confetti, warm springs, full dark mode, bundled Inter / Vazirmatn /
  IBM Plex Sans Arabic / JetBrains Mono fonts, Persian numerals toggle and
  Jalali dates.
- **Complete English + Persian RTL** with logical layout mirroring and WCAG AA
  contrast, axe scans (English, Persian, dark), keyboard flow, reduced-motion
  handling and shortcut sheet (`?`).
- **Crash-safe project storage**: versioned IR (`irVersion: 1`, additive designer
  fields with safe defaults for older projects), atomic temp+fsync+rename
  writes, autosave journal, backup fallback, recovery banner, corrupt-file
  preservation, and a Tauri 2 Windows shell with six IPC commands, minimal
  capabilities and strict CSP.

| Welcome (English) | Editor — Persian RTL (Stage 02 designer) |
| --- | --- |
| ![Welcome screen](docs/screenshots/stage-02-welcome-en.png) | ![Persian editor](docs/screenshots/stage-02-editor-fa.png) |
| **Editor (English, designer + live sample)** | **Editor (dark mode)** |
| ![English editor](docs/screenshots/stage-02-editor-en.png) | ![Dark editor](docs/screenshots/stage-02-editor-dark-en.png) |

Older stage screenshots (`stage-00-*`, `stage-01-*`) are kept in
`docs/screenshots/`. Design rules: [`docs/design-system.md`](docs/design-system.md).
Capability differences: [`docs/capability-matrix.md`](docs/capability-matrix.md).

## Quick start

Requirements: Node 22+, Rust stable (1.77+). Windows 10/11 is the product target;
Linux/macOS are supported for development and tests only.

```bash
npm ci
npm run dev            # Vite dev server at http://localhost:1420
npm run tauri dev      # Windows desktop app (needs WebView2 on Windows)
npm test               # Vitest unit + component tests (102 tests)
npm run test:e2e       # Playwright UI, RTL, a11y, screenshot tests (10 tests)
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
src/                    React + TypeScript UI
  ├─ design/            White-gold tokens, contrast, theme preference helpers
  ├─ components/        Mascot, palette, designer panel, sample preview...
  ├─ i18n/              EN/FA dictionaries, RTL, Persian digits, Jalali dates
  ├─ bridge/            Tauri IPC and browser preview adapters
  └─ state/             Undo/redo reducer + serialized autosave
src-tauri/              Tauri 2 Windows desktop shell + IPC commands
examples/templates/     Six starter Language Definition IR JSON files
examples/fixtures/      Shared validation fixtures (Rust ↔ TypeScript parity)
examples/projects/      Runnable example project
e2e/                    Playwright flows, axe scans and screenshots
docs/                   Vision, stage plans, design system, capability matrix
.github/workflows/      CI: Ubuntu checks + Windows Tauri build
```

License: MIT OR Apache-2.0.
