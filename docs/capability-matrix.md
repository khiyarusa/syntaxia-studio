# Capability Matrix — Stage 01 (Cute Shell Design System)

The product target is the Tauri 2 Windows 10/11 app. The browser preview exists
for development, tests and the future web export; it is clearly labelled in the
UI so no capability is silently different. Future stages expand this table.

| Capability | Windows app (Tauri 2) | Browser preview | Notes |
| --- | --- | --- | --- |
| Desktop window & offline assets | ✅ | n/a (browser) | Bundled fonts, no network required |
| Three-pane shell: palette / dotted canvas / right rail | ✅ | ✅ | Responsive collapse on narrow windows |
| Palette categories, EN/FA search, focus result, pinned favorites | ✅ | ✅ | Favorites in localStorage; no fake block buttons |
| Live sample program from the user's words | ✅ | ✅ | 5-line IR-driven sample with token colors |
| Theme: System / Light / Dark | ✅ | ✅ | Persisted; dark mode axe-scanned; CSP-safe bootstrap |
| Persian numerals toggle (auto default + override) | ✅ | ✅ | Applies to counts, times, dates, IR version |
| Golden confetti + mascot dance on first language | ✅ | ✅ | Shown once, skipped under reduced motion |
| Keyboard shortcuts sheet (`?`) + Settings dialog | ✅ | ✅ | Focus-trapped modal, Escape, focus restore |
| Canvas zoom, minimap, snap guides | ❌ planned Stage 02 | ❌ planned Stage 02 | Not shown as fake controls |
| Build button / share / gallery | ❌ planned Stage 06/12 | ❌ planned Stage 12 | Not shown as fake controls |
| Versioned IR (`irVersion: 1`) & project wrapper (`formatVersion: 1`) | ✅ | ✅ | Same JSON shapes; shared Rust/TS fixtures |
| Five starter languages (Salam, Bolt, Pixel, DataFlow, Core) | ✅ | ✅ | Same JSON files embedded/imported |
| Language identity editor (name, taglines, 9 words EN/FA, code word language) | ✅ | ✅ | Updates IR live |
| Validation + friendly EN/FA diagnostics + one-click fixes | ✅ | ✅ | Rust canonical + TS mirror; shared fixtures |
| Undo/redo (100 steps) + keyboard shortcuts | ✅ | ✅ | Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z, Ctrl/Cmd+Y |
| Autosave | ✅ atomic files + journal | ✅ localStorage mirror | Browser uses synchronous localStorage; desktop uses fsync'd atomic renames |
| Crash recovery + backup fallback + damaged-file preservation | ✅ project folder files | ✅ localStorage keys | Desktop: `project.json`, `autosave.journal.json`, `project.backup.json`, `*.corrupt.json` |
| Expert view of Language Definition IR | ✅ | ✅ | Read-only JSON expander |
| White & gold design, mascot, reduced motion, WCAG AA | ✅ | ✅ | axe + contrast tests in CI |
| English + full Persian RTL, Vazirmatn + IBM Plex Sans Arabic + Inter + JetBrains Mono, Persian numerals, Jalali dates | ✅ | ✅ | Fonts bundled via `@fontsource` |
| Native Windows executable / NSIS installer | ✅ build pipeline (`tauri build`) | ❌ | Native build tools belong to the desktop app (Stage 06 expands codegen) |
| Compiler/interpreter/playground execution | ❌ planned Stage 04+ | ❌ planned Stage 04+ | Not present yet — no fake buttons |
| WASM export | ❌ planned Stage 07 | ❌ planned Stage 07 | Browser preview is a UI preview, not WASM output |
| Auto-updater & code signing | ❌ planned Stage 17 | n/a | Needs owner account/secrets at that stage |

## Error handling

Both modes map storage, parse, template and unexpected errors to friendly
bilingual messages. No raw stack traces are shown. Browser localStorage failures
produce the same `E3002` friendly save error plus a retry button; desktop write
failures keep the journal for recovery.
