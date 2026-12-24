# Syntaxia Studio 6.0

**Version 6.0.0 (Stages 60–69) — Calm, Alive, Light, Deep.** Plain-language
notes: [docs/releases/6.0.0.en.md](docs/releases/6.0.0.en.md) ·
[فارسی](docs/releases/6.0.0.fa.md).

**Make your own programming language — no compiler knowledge needed.**

Syntaxia Studio is a calm, Scratch-cute Windows 10/11 desktop app for anyone
who wants to build a real programming language with plain words and blocks, run
it immediately, fix mistakes with one friendly sentence, and learn by doing —
offline, in **English and full Persian RTL**.

## v6: calm, alive, light, deep — same one screen, three choices, three minutes

1. Open the app → **one calm screen with exactly three big cards**:
   **Make a new language**, **Start from an example**, **Open my project**.
2. Follow the 5-step guide: name your language → pick the word for “say” →
   drop one clay block → press **Run** → see your language speak.
3. The tray below the canvas shows **only 7 blocks**. The intent bar asks
   “What should your language do?” and suggests at most 3 local, offline
   matches. A live plain sentence says what the program will do.
4. Press **Ctrl+K** for the command palette, **F** for focus mode, **Esc** to
   close any floating panel. **Advanced** opens the single vault where all 48
   v4 features still live — hidden, never deleted.
5. Everything autosaves with the same crash-safe journal/backup protocol as
   before; old v3/v4 project files open unchanged.

### v6 screenshots

| Screen | English | Persian (RTL) |
| --- | --- | --- |
| Home (light, 1280×800) | ![Home EN](docs/screenshots/v6/stage61-home-en-light-1280x800.png) | ![Home FA](docs/screenshots/v6/stage61-home-fa-light-1280x800.png) |
| Studio (light, 1280×800) | ![Studio EN](docs/screenshots/v6/stage61-studio-en-light-1280x800.png) | ![Studio FA](docs/screenshots/v6/stage61-studio-fa-light-1280x800.png) |
| Home (dark, 1024×640) | ![Home dark](docs/screenshots/v6/stage61-home-en-dark-1024x640.png) | ![Studio dark FA](docs/screenshots/v6/stage61-studio-fa-dark-1024x640.png) |
| Panels & debugger | ![Palette EN](docs/screenshots/v6/stage62-palette-en-light-1280x800.png) | ![Debugger FA](docs/screenshots/v6/stage66-debugger-fa.png) |

Earlier v4/v3 screenshots remain archived under `docs/screenshots/v5-before/`
and the stage-prefixed files for historical comparison.

## Install & start

> **Release honesty:** Windows installers are built and verified by GitHub
> Actions (Windows CI) and attached to GitHub Release **v6.0.0**. They are
> **unsigned** because Authenticode signing and updater keys are owner-only
> secrets not present in CI; auto-update is off. A physical Windows 10/11
> manual walkthrough remains an owner checklist item in
> [docs/RELEASE-CHECKLIST.md](docs/RELEASE-CHECKLIST.md). Linux/macOS
> installers are not produced — the product target is Windows 10/11 and Ubuntu
> CI runs the test/a11y/RTL/screenshot gates.

1. Download `syntaxia-studio_6.0.0_x64-setup.exe` (current-user installer) or
   the portable `syntaxia-studio_6.0.0_x64.exe` from Release **v6.0.0**.
2. Verify with `SHA256SUMS.txt` / `release-manifest.json`.
3. Open the app, pick a language for the interface if you like (one tap), and
   press **Make a new language**.
4. Finish the five tiny steps, press **Run**, and see output.
5. Press **Advanced** or **Ctrl+K** whenever you want the full power surface.

**Your work is safe:** every action autosaves; Undo/Redo covers edits, fixes
and block changes; errors never block saving.

## What still works from v4 (behind Advanced / Ctrl+K)

Everything, with tests: 11 starter languages; identity editor with fa/en words;
typing strictness, syntax style, operators, features and custom types; word
rules/grammar import; 13 helper packs and offline package manager; block
workshop with find/minimap/zoom/big-canvas and 2,000-block virtualization;
code view/check; trace & debugger with time travel and breakpoints; Windows
native/Rust build, web widget, VS Code extension, docs generator; word toolbox
and live sample; expert language file; offline copilot; community gallery,
ratings and bundles; 13 quests + certificate; 14 examples; share link + embed;
display settings (theme, numerals, contrast, density, quality, sound);
keyboard shortcuts and About.

## Performance (measured, honest)

See [docs/103-v5-perf.md](docs/103-v5-perf.md) and the raw JSON
[docs/103-v5-perf.json](docs/103-v5-perf.json): cold start median **144 ms**
(budget 1500 ms), tray interaction **~6 ms** (budget 50 ms), idle renderer heap
**11.1 MB**, Chromium process-tree PSS **229 MB** (budget 250 MB; RSS double
counts shared pages), main JS **305 KB raw / 88 KB gzip** (34 lazy chunks),
total initial bytes down from v4. No new dependency was added.

## Architecture & docs

Syntaxia is IR-first: a versioned Language Definition IR (JSON) is the single
source of truth; Rust crates implement validation, grammar/parser, gradual
types, interpreter, and Rust/WASM/VS Code/docs codegen, exposed through typed
Tauri 2 commands. The browser preview keeps lockstep TS mirrors locked by
shared fixtures.

| Topic | Where |
| --- | --- |
| v5 fix plan & acceptance | [docs/100-v5-fix-plan.md](docs/100-v5-fix-plan.md), [docs/104-v5-acceptance.md](docs/104-v5-acceptance.md) |
| v4 clutter census (before) | [docs/102-clutter-census.md](docs/102-clutter-census.md) |
| Perf (measured) | [docs/103-v5-perf.md](docs/103-v5-perf.md) |
| Architecture & IR | [docs/01-architecture.md](docs/01-architecture.md), [docs/03-language-designer.md](docs/03-language-designer.md) |
| Grammar, parser, types, runtime | [docs/04-grammar-and-parser.md](docs/04-grammar-and-parser.md), [docs/05-type-system.md](docs/05-type-system.md), [docs/06-interpreter-playground.md](docs/06-interpreter-playground.md) |
| Native, WASM, VS Code, docs | [docs/07-rust-codegen-native.md](docs/07-rust-codegen-native.md), [docs/08-wasm-and-web.md](docs/08-wasm-and-web.md), [docs/13-docs-examples-generator.md](docs/13-docs-examples-generator.md) |
| Packs, packages, gallery | [docs/stdlib.md](docs/stdlib.md), [docs/12-package-manager-gallery.md](docs/12-package-manager-gallery.md) |
| Design, a11y, i18n | [docs/design-system.md](docs/design-system.md), [docs/accessibility.md](docs/accessibility.md), [docs/i18n-review.md](docs/i18n-review.md) |
| Security & capability | [SECURITY.md](SECURITY.md), [docs/capability-matrix.md](docs/capability-matrix.md) |
| Development & testing | [docs/development.md](docs/development.md) |
| Release process | [docs/20-deployment-release.md](docs/20-deployment-release.md), [docs/RELEASE-CHECKLIST.md](docs/RELEASE-CHECKLIST.md) |

### Develop locally

```bash
npm ci
npm run dev            # browser preview (Vite)
npm run lint && npm run lint:tokens && npm run typecheck && npm test
npm run build && node scripts/check_v4_perf.mjs
python3 scripts/security_checks.py
cargo test --workspace
npx playwright test    # E2E, axe, RTL, screenshots (incl. v5 acceptance)
```

Heavy Windows builds run in GitHub Actions (`windows-latest`); the 2 GB dev box
is for light tests only.

## Known limits (honest)

- Release 6.0.0 artifacts are unsigned; signing and auto-update keys are
  owner-only blockers recorded in `docs/RELEASE-CHECKLIST.md`.
- Windows 10/11 clean-VM manual walkthrough and NVDA/VoiceOver pass remain
  owner checklist items.
- Cloud LLM providers are intentionally not wired; the offline copilot covers
  local actions only.
- Live 2D canvas/window renderers, Persian builtin aliases, class/async runtime
  objects and network packs keep their documented limits in
  `docs/capability-matrix.md`.

## License

MIT OR Apache-2.0. See [LICENSE](LICENSE) and [SECURITY.md](SECURITY.md).
