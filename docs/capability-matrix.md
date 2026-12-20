# Capability Matrix — Stage 00 (Foundation)

The product target is the Tauri 2 Windows 10/11 app. The browser preview exists
for development, tests and the future web export; it is clearly labelled in the
UI so no capability is silently different. Future stages expand this table.

| Capability | Windows app (Tauri 2) | Browser preview | Notes |
| --- | --- | --- | --- |
| Desktop window & offline assets | ✅ | n/a (browser) | Bundled fonts, no network required |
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
