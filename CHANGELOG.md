# Changelog

## Unreleased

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
