# Syntaxia Studio

**Design your own programming language. No compiler knowledge required.**

Syntaxia Studio is a cute, Scratch-like Windows 10/11 desktop app that lets anyone
design a real, fast, flexible programming language with blocks and friendly forms,
test it live, and export a real compiler, native executables, a VS Code extension,
documentation and examples. Languages built here compile through Rust to native
binaries, so they are genuinely fast, not toys.

## Status — Stage 01 · Cute Shell Design System ✅

Stages 00 (Foundation) and 01 (Cute Shell Design System) are complete and
verified in CI (Ubuntu checks + Windows Tauri 2 build/installer):

- **White & gold design system**: warm ivory surfaces, golden glows, jewel-colored
  categories, rounded cards, spring motion, animated golden fox mascot with
  `idle`/`happy`/`thinking`/`dance` moods, golden confetti on the first language,
  and a full deep-espresso dark mode. Contrast is WCAG AA tested for every text
  pair and scanned with axe in English, Persian and dark mode.
- **Three-pane cute shell**: Palette sidebar (category filtering, live search
  across EN/FA words, pinned favorites), dotted-grid canvas around the language
  identity card, and a right rail with a live sample program generated from the
  user's own words, Checks with one-click fixes and the expert IR expander.
- **Display settings & shortcuts**: System/Light/Dark theme, Persian numerals
  toggle (affects counts, times, dates and IR version), keyboard shortcut sheet
  (`?`), and accessible modal focus management.
- **Foundation end-to-end slice**: five starter languages (Salam in Persian,
  Bolt, Pixel, DataFlow, Core), edit name/taglines/all nine words EN/FA, live
  friendly bilingual diagnostics, one-click fixes, undo/redo (100 steps),
  immediate autosave with crash-safe journal + backup + corrupt-file
  preservation, recovery banner, confirm-before-replace, and expert IR JSON view.
- **First-class Persian RTL**: complete EN/FA dictionaries, logical layout
  mirroring, Vazirmatn + IBM Plex Sans Arabic + Inter + JetBrains Mono bundled
  offline, Persian digits and Jalali calendar.
- **Tauri 2 Windows desktop shell** with only six IPC commands, minimal
  `core:default` capability, strict CSP, plus a labelled browser preview adapter
  with matching crash-safe localStorage semantics for CI and tests.

| Welcome (English) | Editor (Persian RTL) |
| --- | --- |
| ![Welcome screen](docs/screenshots/stage-01-welcome-en.png) | ![Persian editor](docs/screenshots/stage-01-editor-fa.png) |
| **Editor (English, live sample + palette)** | **Editor (dark mode)** |
| ![English editor](docs/screenshots/stage-01-editor-en.png) | ![Dark editor](docs/screenshots/stage-01-editor-dark-en.png) |

More screenshots (including `stage-00-*` archive): `docs/screenshots/`.
Design rules: [`docs/design-system.md`](docs/design-system.md). Capability
differences: [`docs/capability-matrix.md`](docs/capability-matrix.md).

## Quick start

Requirements: Node 22+, Rust stable (1.77+). Windows 10/11 is the product target;
Linux/macOS are supported for development and tests only.

```bash
npm ci
npm run dev            # Vite dev server at http://localhost:1420
npm run tauri dev      # Windows desktop app (needs WebView2 on Windows)
npm test               # Vitest unit + component tests (78 tests)
npm run test:e2e       # Playwright UI, RTL, a11y, screenshot tests (8 tests)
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
  ├─ components/        Mascot, palette, sample preview, dialogs, confetti...
  ├─ i18n/              EN/FA dictionaries, RTL, Persian digits, Jalali dates
  ├─ bridge/            Tauri IPC and browser preview adapters
  └─ state/             Undo/redo reducer + serialized autosave
src-tauri/              Tauri 2 Windows desktop shell + IPC commands
examples/templates/     Five starter Language Definition IR JSON files
examples/fixtures/      Shared validation fixtures (Rust ↔ TypeScript parity)
examples/projects/      Runnable example project
e2e/                    Playwright flows, axe scans and screenshots
docs/                   Vision, stage plans, design system, capability matrix
.github/workflows/      CI: Ubuntu checks + Windows Tauri build
```

License: MIT OR Apache-2.0.
