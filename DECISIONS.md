# Decision Log

Each significant decision records context, options considered, the decision,
consequences, and how to revisit it.

## D-0001 — Workspace layout and stack (Stage 00)

- **Context:** The plan requires Tauri 2, a Rust core, a React/TypeScript UI and
  heavy builds on Windows CI. Dependabot config expects npm and cargo at the
  repository root.
- **Options:** (a) nested app in `apps/desktop` with separate lockfiles;
  (b) root Cargo workspace + root npm project with `src-tauri` and `crates/*`
  members.
- **Decision:** (b) Root npm package (Vite + React + TypeScript), root Cargo
  workspace with `crates/syntaxia-ir` and `src-tauri`, and `examples/templates`
  JSON shared by both.
- **Consequences:** One lockfile per ecosystem, simple CI steps, Dependabot
  works out of the box, IR crate is reusable by future compiler crates and
  a CLI. Release profile keeps Tauri defaults for now.
- **Revisit:** Stage 17 (Windows release) or if the workspace grows enough to
  need split release pipelines.

## D-0002 — Project persistence protocol (Stage 00)

- **Context:** Autosave journal + atomic writes are a non-negotiable; losing
  user work is the worst bug class. The source of truth is versioned JSON IR.
- **Options:** (a) SQLite; (b) single JSON file overwritten in place;
  (c) JSON files with atomic temp-file+fsync+rename, autosave journal, backup
  and corrupt-file preservation.
- **Decision:** (c). Layout per project folder: `project.json`,
  `autosave.journal.json`, `project.backup.json`, plus
  `project.corrupt.json`/`journal.corrupt.json` when damaged bytes are found.
  Save writes journal → project → removes journal; load picks the newest valid
  revision (journal/backup recovery flagged), never deletes damaged files, and
  returns bilingual `UserError` codes. Project IDs are strictly validated
  against path traversal.
- **Consequences:** Transparent, diffable, easy to back up and version; one
  small extra fsync per save. Browser preview mirrors the same semantics with
  localStorage keys. Multi-project switching can reuse the same `ProjectStore`
  by ID.
- **Revisit:** If projects grow to include large binary assets (Stage 13/15),
  consider blob storage while keeping `project.json` as the journaled manifest.

## D-0003 — Canonical Rust validation with fixture-locked TS mirror (Stage 00)

- **Context:** The core validation rules must be canonical and panic-free, but
  the UI needs instant feedback while typing, including in browser preview and
  before any WASM core exists.
- **Options:** (a) Duplicate validation in TS without tests tying them together;
  (b) ship WASM Rust core in Stage 00; (c) TS mirror kept in lockstep with Rust
  by shared golden fixtures.
- **Decision:** (c). `examples/fixtures/validation-cases.json` is executed by
  both test suites for diagnostic codes/order, and both suites verify offered
  fixes resolve every error. Rust core is used by templates, the example CLI,
  the `validate_project` IPC command and future compiler stages.
- **Consequences:** Instant UI, no WASM build complexity in Stage 00, and any
  drift fails CI. Two implementations to maintain until Stage 07.
- **Revisit:** Stage 07 (WASM web export) — replace the TS mirror with the
  compiled shared core and keep fixtures as conformance tests.

## D-0004 — Browser preview adapter + explicit capability matrix (Stage 00)

- **Context:** Tests, screenshots and a future web playground benefit from
  running the UI without a Windows shell, but the product is a native Windows
  app and silent feature differences are forbidden.
- **Options:** (a) Require Tauri for all UI testing (hard in Linux CI);
  (b) browser adapter with localStorage and a visible “Browser preview” notice;
  (c) hide differences.
- **Decision:** (b). `ProjectBridge` has Tauri and browser implementations with
  matching JSON contracts; capability differences are documented in
  `docs/capability-matrix.md` and the UI always labels browser preview.
- **Consequences:** Playwright can exercise real flows, recovery and axe scans
  in CI; localStorage is not a durable desktop store, so it is replaced by the
  Rust store in the Windows app.
- **Revisit:** Stage 07 when the web export becomes a real product surface.

## D-0005 — Accessible gold color tokens (Stage 00)

- **Context:** Brand gold `#D4A017` on white/ivory is only ~2.4:1 contrast and
  fails WCAG AA for text, while docs/23 requires AA on gold.
- **Options:** (a) use gold for text and relax accessibility; (b) keep
  `#D4A017`/`#F2C94C` for decoration, borders and button fills with charcoal
  text, and add `gold-ink #6B4E00` (7.6:1 on ivory, 7.0:1 on tint) for text.
- **Decision:** (b). Primary buttons use bright gold with charcoal text (9.5:1).
  Success/danger text use darker inks (6.5:1 / 5.9:1). Dark mode uses espresso
  surfaces with cream text and gold accents. All pairs are tested in
  `src/design/tokens.test.ts` and scanned with axe in Playwright.
- **Consequences:** Brand feels white & gold while every text pair clears AA.
  Designers must use `--color-accent` (gold ink) for text, not `--gold`.
- **Revisit:** Stage 01/18 if additional semantic colors are introduced; add
  them to the contrast test list and `tokens.css` sync test.

## D-0006 — CI split: Ubuntu checks + Windows Tauri build (Stage 00)

- **Context:** AGENTS.md requires heavy Windows builds on GitHub Actions
  Windows runners, not the small server. Linux cannot natively build the
  Windows product, and Tauri system libs slow local checks.
- **Options:** (a) single Windows job for everything; (b) fast Ubuntu job for
  frontend/core/Playwright/axe plus a Windows job for workspace tests,
  Tauri build and installer artifact.
- **Decision:** (b). Ubuntu runs lint, typecheck, Vitest, build, Rust
  fmt/clippy/tests/example, Playwright with screenshots artifact. Windows runs
  frontend build, workspace clippy/tests, `npm run tauri build` (NSIS) and
  uploads exe/installer artifacts.
- **Consequences:** Faster feedback on cross-platform code and real Windows
  verification every push; heavier Windows job is cached with rust-cache.
- **Revisit:** Stage 17 adds code signing/updater jobs requiring secrets; keep
  unsigned PR builds green without account secrets.

## D-0007 — Theme switching via `data-theme` without inline scripts (Stage 01)

- **Context:** Users need System/Light/Dark themes, persisted across launches,
  with no flash and without weakening the strict Tauri CSP (`script-src 'self'`).
- **Options:** (a) Use `prefers-color-scheme` media queries only (no manual
  override); (b) inject an inline theme bootstrap script (blocked by CSP);
  (c) React provider resolves the saved preference + system media query,
  applies `data-theme="light|dark"` on `<html>`, and `initTheme()` runs in the
  module entry before first render.
- **Decision:** (c). Dark tokens live under `:root[data-theme='dark']` in
  `tokens.css`; `I18nProvider` owns theme + numeral preferences and listens to
  `matchMedia('(prefers-color-scheme: dark)')` changes while System is active.
- **Consequences:** No CSP relaxation, no inline script, one source of truth
  for resolved theme; `tokens.ts`/`tokens.css` sync and contrast tests cover
  dark pairs; Playwright runs axe in dark mode.
- **Revisit:** If the app grows a dedicated settings route in Stage 02+, keep
  the same storage key and provider contract.

## D-0008 — Palette categories, search and favorites architecture (Stage 01)

- **Context:** docs/18 calls for a left palette with colorful categories,
  search and favorites. Full block programming arrives with the Stage 02
  designer; the shell should still give real, non-fake value now.
- **Options:** (a) Render placeholder blocks/palette items disabled until
  Stage 02; (b) build a functional palette over the existing keyword IR:
  jewel-colored categories, search across role names/categories/EN+FA
  spellings, pin favorites in localStorage, filter the word editor and focus
  searched inputs; (c) skip the palette until Stage 02.
- **Decision:** (b). `src/keywordCategories.ts` maps roles to five categories;
  favorites persist in `syntaxia.studio.palette.favorites`; search results
  focus the matching input. No dead or fake buttons are shown.
- **Consequences:** Zero duplicated block model; Stage 02 can extend the same
  sidebar with IR blocks/operators while keeping search/favorites UX and tests.
- **Revisit:** Stage 02 when syntax blocks/custom keywords arrive; generalize
  categories beyond the nine canonical roles then.

## D-0009 — Persian numerals preference with automatic default (Stage 01)

- **Context:** docs/16 requires a Persian numerals toggle while both languages
  are first-class; Stage 00 always used Persian digits in Persian and Latin in
  English.
- **Options:** (a) Boolean stored flag defaulting false (would regress Persian
  defaults); (b) store `null` (auto = follow UI language) until the user
  explicitly toggles, then persist `true`/`false`.
- **Decision:** (b). Preferences dialog checkbox reflects effective value;
  `formatNumber`/`formatTime`/`formatDate` accept an explicit digit mode and
  normalize Intl output. Toggling applies immediately across counts, saved
  times, footer date and IR version and persists in `syntaxia.studio.numerals`.
- **Consequences:** Persian stays Persian-digit-first by default, users who
  prefer Latin digits in Persian (or Persian digits in English) can override,
  and tests cover both directions and persistence.
- **Revisit:** Stage 16 i18n hardening if additional numeral/calendar settings
  are requested.
