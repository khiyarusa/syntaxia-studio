# Changelog

## Unreleased

### Stage 01 — Cute Shell Design System
- Added full light/dark/system theme system with persisted preference, CSP-safe
  pre-render initialization, dark espresso tokens and contrast tests.
- Added Persian numerals preference (auto per interface language + explicit
  override) affecting numbers, times, dates and IR version; localized Jalali
  dates respect the toggle.
- Added three-pane editor shell: jewel-colored Palette sidebar with category
  filtering, live EN/FA keyword search, click-to-focus results and persistent
  pinned favorites; dotted-grid canvas around the identity card; right rail
  with a live sample program generated from the user's own words.
- Added contextual mascot moods (`idle`/`happy`/`thinking`/`dance`), first-run
  golden confetti celebration (once per browser, motion-safe, skippable),
  display settings dialog (theme + numerals), keyboard shortcuts dialog with
  `?` hotkey, reusable focus-trapped `Modal`, and top-bar utility buttons.
- Added `docs/design-system.md` and Stage 01 English/Persian/dark-mode
  screenshots; expanded Vitest to 78 tests and Playwright to 8 flows including
  dark-mode axe scans, palette/search/favorites and celebration tests.

### Stage 00 — Foundation
- Added Tauri 2 + React 19 + TypeScript + Rust workspace scaffold targeting
  Windows 10/11, with a minimal IPC surface (6 commands) and strict CSP.
- Added `syntaxia-ir` crate: versioned Language Definition IR (`irVersion: 1`),
  versioned project file (`formatVersion: 1`), bilingual diagnostics with
  structured one-click fixes, deterministic validation, five starter templates
  and the `validate_templates` runnable example.
- Added crash-safe project storage: atomic temp+fsync+rename writes, autosave
  journal, backup fallback, recovery outcome/warnings, preservation of corrupt
  files, path-traversal rejection and Windows-friendly rename retries.
- Added shared validation fixtures (`examples/fixtures/validation-cases.json`)
  executed by both Rust and TypeScript; property/fuzz tests for arbitrary
  input and Persian/Unicode edits.
- Added the white & gold React UI: cute animated fox mascot, five starter cards,
  language identity editor (name, taglines, 9 keywords in EN/FA, code word
  language), checks panel with one-click fixes, expert IR preview, recovery/save
  error banners, confirm-before-replace dialog.
- Added undo/redo history (100 steps) and serialized immediate autosave with
  status, retry and keyboard shortcuts.
- Added complete English + Persian RTL UI with bundled Inter, Vazirmatn,
  IBM Plex Sans Arabic and JetBrains Mono fonts, Persian numerals, Jalali dates,
  reduced-motion support and WCAG AA contrast-checked tokens.
- Added browser preview bridge with explicit capability notice and matching
  crash-safe localStorage storage protocol.
- Added Vitest (68 tests), Playwright E2E + axe WCAG scans + EN/FA RTL
  screenshot tests, Rust unit/integration/property tests, ESLint and a
  two-job GitHub Actions CI (Ubuntu checks + Windows Tauri build/installer).
- Added docs: README/README.fa refresh, development guide, capability matrix,
  decision records and English/Persian screenshots.

## Earlier
- Project plan, stages and agent skills.
