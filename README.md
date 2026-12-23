# Syntaxia Studio 4.0

**Version 4.0.0 (Stages 40–49)** — full plain-language release notes in
[docs/releases/4.0.0.en.md](docs/releases/4.0.0.en.md).

**Design your own programming language — no compiler knowledge needed.**

Syntaxia Studio is a cute, Scratch-like Windows 10/11 desktop app for **anyone**
who wants to build a real programming language with plain words and blocks, run
it immediately, fix mistakes with one click, and learn by doing — offline, in
**English and full Persian RTL**.

## v4 update (stages 40–49)

- **Design system 2.0 (stage 41):** choose **Comfortable** or **Compact** layout
  size in Display settings, with one-click persistence, calmer spring motion
  (respects reduced motion) and teaching empty states. Screen colors are
  token-only and enforced by CI.

- **Block canvas mega (stage 42):** a canvas-first block workshop with
  floating block-list and live-preview panels, big-canvas mode, copy/paste,
  find, minimap, breadcrumbs, zoom, history jump and smooth 2,000-block
  virtualized rendering.
- **Language depth (stage 43):** extra syntax toggles (comment marks, mixed
  English/Persian words, hex/binary/underscore numbers, single quotes, right
  grouping) in an advanced panel, automatic IR v2 migration for v3 projects
  with a plain-language summary.
- **Live playground & debugger (stage 44):** “Run as I type” debounced runs,
  pause at lines, Step over/out, changed-value watch highlights and a plain
  “where you are” call stack.
- **Learning system (stage 45):** “What is this?” help on panels and blocks,
  searchable Help tab in English/Persian, a certificate after all quests, and
  tested template examples explained block by block.
- **Sharing ecosystem (stage 46):** bring BNF-like grammar text into blocks
  with a review screen (unsupported lines kept as marked raw blocks), offline
  gallery queue + rating anti-spam + version history, and one-click package
  updates with a plain-language diff.
- **Performance & weak systems (stage 47):** CI-enforced cold-start, heap,
  canvas, playground and bundle-size budgets; lazy-loaded grammar panels;
  automatic lighter effects on weak computers with manual override; plain
  prerequisite readiness checklist.
- **Reliability (stage 48):** scripted EN/FA beginner scenarios for launch,
  first language, first error, export and share; adversarial tests for huge
  projects, rapid undo/redo, crash recovery, corrupt files and mixed scripts.
## Install & start (beginner quickstart)

> **Release status (honest):** Windows installers and checksums are built and
> verified by GitHub Actions, but public GitHub Release publication is
> **blocked** until the owner signs the installer (Authenticode), verifies the
> auto-update path (or explicitly keeps it off) and completes the clean
> Windows 10/11 walkthrough. See [docs/RELEASE-CHECKLIST.md](docs/RELEASE-CHECKLIST.md)
> and the plain-language notes in [docs/releases/4.0.0.en.md](docs/releases/4.0.0.en.md) /
> [docs/releases/4.0.0.fa.md](docs/releases/4.0.0.fa.md).

When artifacts are available (or from CI `windows-app` artifact):

1. Download `syntaxia-studio_4.0.0_x64-setup.exe` (current-user installer) or
   the portable `syntaxia-studio_4.0.0_x64.exe`.
2. Verify the download with `SHA256SUMS.txt` / `release-manifest.json`.
3. Open the app and finish or skip the 3-step welcome tour.
4. Pick a starter (or press **Make one with me**), then press **Try it** —
   the program is ready; press **Run program** and see output in a moment.
5. Open **Quests** to learn by building; open **About** to see the version and
   offline guarantees.

**Your work is safe:** every action autosaves with journal + backup copies;
Undo/Redo covers edits, fixes and block changes; errors never block saving.

## What is in 2.0

- **11 friendly starter languages** (Salam, Bolt, Pixel, DataFlow, Core, Webby,
  plus Calc, Chatty, Quest, Parsi and Kiddo) with one-click Try it.
- **Guided creation:** a 5-step wizard (name → purpose → words → live test),
  template file export/import with drag-and-drop, and block workshop with
  Scratch-true snapping, keyboard editing, tidy-up, comments and persisted
  undo/redo.
- **Human errors with fix-it buttons:** plain explanations, source highlight,
  undoable one-click fixes, collapsed “Explain like I’m five” and technical
  details, live gentle warnings, and a full bilingual error catalog.
- **Complete standard library:** 55 helpers across 13 toggleable packs,
  including lists & maps, seeded randomness, `assert`/`error`, JSON, Jalali
  dates, strings, math, games/UI descriptors, crypto, files/HTTP gating; each
  helper documented in plain EN/FA with examples.
- **Learn by doing:** 13 short quests with live block checks, step highlighting,
  graduated hints, local progress and celebration; Examples gallery with 14
  runnable mini-programs and Open & remix.
- **Polished & accessible:** white-and-gold design system, light/dark themes,
  high-contrast mode, 200% text scaling, screen-reader labels/live regions,
  documented keyboard shortcuts, EN/FA parity checks, RTL and mixed-direction
  rendering.
- **Real outputs:** Rust transpilation to native executables, offline
  WebAssembly widgets with three-way conformance, VS Code extension/VSIX,
  docs/examples generator, offline packages and community gallery bundles.

## Expert docs & architecture

Syntaxia is IR-first: a versioned Language Definition IR (JSON) is the single
source of truth; Rust and TypeScript mirrors compile the same parser,
type-checker, interpreter and codegen semantics.

| Topic | Where |
| --- | --- |
| Architecture & IR | [docs/01-architecture.md](docs/01-architecture.md), [docs/03-language-designer.md](docs/03-language-designer.md) |
| Grammar, parser, types, runtime | [docs/04-grammar-and-parser.md](docs/04-grammar-and-parser.md), [docs/05-type-system.md](docs/05-type-system.md), [docs/06-interpreter-playground.md](docs/06-interpreter-playground.md) |
| Native Rust, WASM, exports | [docs/07-rust-codegen-native.md](docs/07-rust-codegen-native.md), [docs/08-wasm-and-web.md](docs/08-wasm-and-web.md) |
| Standard library & packs | [docs/stdlib.md](docs/stdlib.md), [docs/capability-matrix.md](docs/capability-matrix.md) |
| Quests & guides | [docs/quests.md](docs/quests.md), [docs/guided-creation.md](docs/guided-creation.md) |
| Errors & fixes | [docs/error-catalog.md](docs/error-catalog.md) |
| Design system | [docs/design-system.md](docs/design-system.md), [docs/23-white-gold-design-tokens.md](docs/23-white-gold-design-tokens.md) |
| Accessibility & i18n | [docs/accessibility.md](docs/accessibility.md), [docs/i18n-review.md](docs/i18n-review.md) |
| Security & sandbox | [docs/security.md](docs/security.md), [SECURITY.md](SECURITY.md) |
| Performance & benchmarks | [BENCHMARKS.md](BENCHMARKS.md), [docs/14-performance.md](docs/14-performance.md) |
| Development & testing | [docs/development.md](docs/development.md) |
| v2 roadmap & audit | [docs/50-v2-expansion-plan.md](docs/50-v2-expansion-plan.md), [docs/audit-v2.md](docs/audit-v2.md) |
| Release process | [docs/20-deployment-release.md](docs/20-deployment-release.md), [docs/RELEASE-CHECKLIST.md](docs/RELEASE-CHECKLIST.md) |

### Develop locally

```bash
npm ci
npm run dev            # browser preview (Vite)
npm run lint && npm run typecheck && npm test
npm run build
python3 scripts/security_checks.py
cargo test --workspace
python3 benchmarks/check_budgets.py
npx playwright test    # E2E, axe, RTL, screenshots
```

Heavy Windows builds run in GitHub Actions (`windows-latest`) — `npm run tauri
build` on Windows produces the exe/NSIS installer; the 2 GB dev box is for
light tests only. Native/WASM/VS Code source rebuilds need `rustc` and the
`wasm32-unknown-unknown` target; everything else works offline without
toolchains.

## Known limits (honest)

- Release 2.0 is **not published** yet: unsigned installer + unverified
  auto-update + owner-only Windows 10/11 clean-VM and NVDA/VoiceOver checks are
  the remaining release blockers (CI artifacts are for testing only).
- Cloud LLM providers are intentionally not wired; the offline copilot covers
  documented local actions.
- Live 2D canvas/window renderers, Persian builtin aliases, class/async runtime
  objects and SQLite/automation packs remain future work — see the capability
  matrix.
- HTTP/files built-ins stay permission-gated and unavailable in native/WASM
  builds with friendly diagnostics; browser preview is fully sandboxed.

## License

MIT OR Apache-2.0. See [LICENSE](LICENSE) and [SECURITY.md](SECURITY.md).
