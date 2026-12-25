# Changelog

## 7.0.0 — Canvas first, calm, alive (Stages 70–79)

**English:** v7 makes the block canvas the workspace: 44px top bar, slim
logical side rail, canvas measured ≥93% of the window, floating one-at-a-time
panels, contextual tips, pan/zoom 25–400% and a floating minimap. Design System
5.0 evolves white-gold plus a real dark theme, introduces text primitives and
a 336-state fa/en light/dark/size/text-scale geometry + axe matrix, adds the
gold-thread motion catalog with reduced motion and quality tiers, and rewrites
every English and Persian string under a blocking copy lint. The Rust compiler
gained requires/ensures contracts, property tests and a three-backend runtime
error parity test. Initial JS+CSS gzip stays within +2.6% of v6 (main JS 97 KB
gzip, 28 lazy chunks), old projects still open losslessly, and About carries
the quiet creator corner (Amin · Telegram @mozrd). Known limits are listed
honestly in `docs/releases/7.0.0.en.md` and `docs/123-v7-acceptance.md`.

**فارسی:** نسخهٔ ۷ بوم بلاک را به کارگاه اصلی تبدیل می‌کند: نوار بالای ۴۴
پیکسل، نوار کنار باریک منطقی، بوم اندازه‌گیری‌شده دست‌کم ۹۳٪ پنجره، پنل‌های
شناور یکی‌یکی، راهنماهای موقعیتی، بزرگ‌نمایی ۲۵ تا ۴۰۰٪ و نقشهٔ کوچک شناور.
سیستم طراحی ۵٫۰ سفید و طلایی را با یک تم تیرهٔ واقعی جلو می‌برد، اجزای متن و
ماتریس ۳۳۶ حالتهٔ هندسه و axe (فارسی/انگلیسی، روشن/تیره، سه اندازه و مقیاس
متن) می‌آورد، کاتالوگ حرکت نخ طلایی با «کم‌کردن حرکت» و رده‌های کیفیت را
اضافه می‌کند و همهٔ متن‌های انگلیسی و فارسی را زیر لینت اجباری متن بازنویسی
می‌کند. کامپایلر Rust قراردادهای requires/ensures، آزمون‌های ویژگی و آزمون
برابری خطای زمان اجرا در سه موتور گرفت. حجم اولیهٔ JS+CSS فشرده ۲٫۶٪ بیشتر از
نسخهٔ ۶ (جاوااسکریپت اصلی ۹۷ کیلوبایت فشرده، ۲۸ بخش تنبل) است، پروژه‌های قدیمی
بدون از دست رفتن داده باز می‌شوند و «درباره» گوشهٔ آرام سازنده را دارد
(امین · تلگرام @mozrd). کمبودها صادقانه در `docs/releases/7.0.0.fa.md` و
`docs/123-v7-acceptance.md` آمده است.

## 6.0.0 — Calm, Alive, Light, Deep (Stages 60–69)

**English:** v6 refines the calm one-screen studio of v5 and goes deeper
underneath: Design System 4.0 (spacious white-and-gold tokens, 8
colour-blind-checked block colours, AA contrast tests, gold ≤1% of pixels),
full animation catalog with transform/opacity-only motion, reduced-motion OS
+ in-app toggle and adaptive fade fallback, refined shell (one save whisper,
recent line, focus mode, keyboard palette/intent, Tab trap + focus return),
block studio depth (floating inspector, keyboard reorder with announcements,
sentence highlight, undo toast, 10k-block virtualisation), visual debugger
and Run Stop, Persian ZWNJ keyword normalisation in TS+Rust, and v6
bundle/CSS/chunk performance gates. Main JS 332 KB raw / 96 KB gzip, cold
start median 129 ms. Known gaps are listed honestly in
`docs/releases/6.0.0.en.md` and `docs/113-v6-acceptance.md`.

**فارسی:** نسخهٔ ۶ همان کارگاه آرام یک‌صفحه‌ای نسخهٔ ۵ را صیقل می‌دهد و از زیر
عمیق‌تر می‌شود: سیستم طراحی ۴٫۰ (توکن‌های جادار سفید و طلایی، ۸ رنگ بلاکی
بررسی‌شده برای کوررنگی، آزمون کنتراست AA، طلایی زیر ۱٪ پیکسل‌ها)، سیستم
انیمیشن کامل فقط با جابه‌جایی/شفافیت، کم‌کردن حرکت از تنظیم سیستم و برنامه و
افت خودکار به محو، پوستهٔ دقیق‌تر (یک زمزمهٔ ذخیره، خط پروژهٔ قبلی، حالت تمرکز،
پالت و نوار خواسته با کیبورد، نگه‌داشتن Tab و برگشت فوکوس)، عمق کارگاه بلاک
(بازرس شناور، مرتب‌سازی کیبوردی با اعلام، هایلایت جمله، اعلان واگرد، پنجره‌بندی
۱۰ هزار بلاک)، اشکال‌زدای تصویری و توقف اجرا، یکسان‌سازی نیم‌فاصله در
کلیدواژه‌های فارسی در تایپ‌اسکریپت و راست، و دروازه‌های کارایی بسته/سی‌اس‌اس/
بخش‌ها. جاوااسکریپت اصلی ۳۳۲ کیلوبایت خام / ۹۶ کیلوبایت فشرده، شروع سرد میانه
۱۲۹ میلی‌ثانیه. کمبودها صادقانه در `docs/releases/6.0.0.fa.md` آمده است.

## 5.0.0 — Radical clean UI fix (Stages 50–59)

**English:** v5 is a fix release, not a feature expansion. The app is now one
calm screen: home has exactly three big choices, the canvas is ≥80% of the
viewport, a 5-step guided path gets a beginner to visible output in about a
minute, a 7-block clay tray + intent bar + live plain sentence replace the old
wall of panels, Run shows big friendly output/errors with “Show me where”, and
all 48 v4 features live behind one quiet Advanced vault + Ctrl+K palette.
Main JS dropped to ~305 KB raw / 88 KB gzip; 34 lazy chunks; cold start median
144 ms (see `docs/103-v5-perf.md`). Existing projects open unchanged.

**فارسی:** نسخهٔ ۵ یک نسخهٔ اصلاح است، نه اضافه‌کردن قابلیت. حالا برنامه یک
صفحهٔ آرام است: خانه دقیقاً سه انتخاب بزرگ دارد، بوم دست‌کم ۸۰٪ صفحه را پر
می‌کند، مسیر راهنمای ۵ قدمی در حدود یک دقیقه تازه‌کار را به خروجی می‌رساند،
سینی ۷ بلاکی + نوار خواسته + جملهٔ زندهٔ ساده جای دیوار پنل‌های قبلی را گرفت،
اجرا خروجی و خطای بزرگ و مهربان با «نشانم بده کجا» نشان می‌دهد، و هر ۴۸
قابلیت نسخهٔ ۴ پشت یک دکمهٔ آرام «پیشرفته» و جستجوی Ctrl+K است. حجم اصلی
جاوااسکریپت به حدود ۳۰۵ کیلوبایت خام / ۸۸ کیلوبایت فشرده رسید؛ ۳۴ بخش تنبل؛
شروع سرد میانه ۱۴۴ میلی‌ثانیه. پروژه‌های قبلی بدون تغییر باز می‌شوند.

- **Stage 50:** measured v4 clutter census (editor 4,972 px tall, 50 buttons,
  8 panels, 12% canvas) + 32 before screenshots + 48-feature inventory + v5
  guard helpers (`src/v5Guards.ts`).
- **Stage 51:** one-screen shell: canvas + one floating panel at a time, slim
  top bar, Esc/F/Ctrl+K, RTL-safe logical CSS.
- **Stage 52:** home = exactly 3 big cards; 5-step guided first success
  (drag/tap block, Run, visible output, quiet celebration, resumable draft).
- **Stage 53:** 7-block bottom tray, plain category words, All blocks search
  sheet, offline intent bar (≤3 suggestions), transform-only clay drag, touch +
  keyboard insertion.
- **Stage 54:** debounced live plain sentence; big Run output with Copy/Clear
  and 200-line cap; one-sentence errors + Show me where highlight; infinite
  loops stop safely with a plain message.
- **Stage 55:** single Advanced vault with plain groups covering every v4
  surface (25 entries mapped to 48 inventory items) + fuzzy bilingual Ctrl+K
  palette with recent actions + slim quick settings.
- **Stage 56:** design system 3.0 (4/8/12/16/24 scale, radius family, gold
  accent, calm light/dark, clay blocks, 150–250 ms ease-out, reduced motion,
  token-only CSS, Vazirmatn/Inter/JetBrains Mono).
- **Stage 57:** measured perf doc (cold 144 ms, disturbance-free tray commit
  ~6 ms, renderer heap 11 MB, main JS 305 KB/88 KB gzip, 34 lazy chunks) and
  weak-system optimizations; no new dependencies.
- **Stage 58:** full acceptance matrix (fa/en × light/dark × 1280×800/1024×640),
  keyboard-only guided path, axe scans, RTL/digits audit, old v4 IR2 fixture
  lossless open/run/save, bug sweep; `docs/104-v5-acceptance.md`.
- **Stage 59:** version 5.0.0 everywhere, plain fa/en release notes, rewritten
  README/README.fa around the 3-choice/3-minute flow, v5 screenshots, unsigned
  Windows CI artifacts attached to GitHub Release v5.0.0.

## 4.0.0 — v4 mega update (Stages 40–49)

- **Stage 40 truth audit:** re-verified v3 commits/CI/artifacts, recorded real
  inventory and baseline metrics in `docs/audits/v4-stage40-audit.md`, removed
  orphan `FirstRunWizard.tsx`, dependency audit 0 vulnerabilities.
- **Stage 48 bug sweep & usability:** scripted EN/FA beginner scenarios for
  launch, first language, error, export and share with screenshots;
  adversarial tests for huge projects, rapid undo/redo, corrupt recovery,
  interrupted exports, offline gallery, RTL mixing, long Persian identifiers and
  emoji keywords; scenario report `docs/83-v4-scenario-report.md`.
- **Stage 49 release 4.0.0:** version 4.0.0 everywhere, plain fa/en release
  notes, migration/rollback notes, final metrics vs stage 40 baselines,
  unsigned artifact honesty, local tag/release after green CI.
- **Stage 48 bug sweep & usability:** CI-enforced v4 budgets (`docs/perf-budgets.md`,
  `scripts/check_v4_perf.mjs`, `e2e/v4-perf.spec.ts`), lazy-loaded grammar
  panels, adaptive quality auto/low with persisted manual override, and plain
  prerequisite readiness progress panel.
- **Stage 46 sharing ecosystem:** BNF-like grammar text import with review
  screen and lossless raw blocks, export matrix doc + plain explanations,
  gallery anti-spam rating cooldown, offline change queue with mocked-network
  flush, version history, and one-click package updates with a plain diff.
- **Stage 45 learning system:** “What is this?” contextual help on every
  main panel and block card (one plain paragraph + example), searchable Help
  tab in fa/en, certificate of skill after all quests, tested plan templates
  and a scripted unaided quests 1–3 UI test.
- **Stage 44 live playground & debugger:** run-as-you-type debounced live
  mode, per-line breakpoints that pause the trace, Step over/out controls,
  watch filter with changed-value highlights, and plain-language call stacks
  recorded by both Rust and TS interpreters.
- **Stage 43 language depth:** IR grammar options (comment marks, mixed
  EN/FA keywords, hex/binary/underscore literals, single quotes, right
  associativity) in both Rust and TS engines, Extra syntax choices panel,
  IR v2 migration for real v3 projects with plain fa/en summary, automatic
  keyword renames in samples/cookbook, 4 new shared parser fixtures, stdlib
  docs audit.
- **Stage 42 block canvas mega:** canvas-first block studio with floating
  draggable/collapsible palette + live preview panels persisted per language,
  big-canvas mode (≥75% window), copy/paste/duplicate, find with fa/en search,
  minimap, breadcrumbs, where-used counts, history jump, zoom, and windowed
  rendering for 500/2,000-block projects (measured 38–50 fps headless).
- **Stage 41 design system 2.0:** comfortable/compact density modes persisted
  and switchable in one click, spring motion tokens with reduced-motion
  respect, shared teaching `EmptyState`, design-token lint in CI, and a
  32-shot fa/en × light/dark × both-density screenshot matrix.

## 3.0.0 — Simplification, debugging, optimization (Stages 30–39)

- **Stage 30 UX audit:** `docs/81-ux-audit.md` inventories every screen/control
  with keep/merge/hide/delete + destinations and before/after targets; removed
  decorative home badge, duplicate mode pill, jargon footer, duplicate guided
  hint.
- **Stage 31 quiet home:** exactly 3 big choices (Make a new language, Continue
  my language, See examples) + small settings/language toggle; removed blocking
  first-run tour; templates behind Make a new language.
- **Stage 32 progressive disclosure:** editor More options disclosure, template
  export collapsed, Settings split Simple / More settings, remembered state;
  beginner screens ≤3 choices.
- **Stage 33 guided first language:** 3 friendly styles, focused highlight,
  Skip/Close/Back, resume draft, live test, celebration and auto-save.
- **Stage 34 plain language:** banned-jargon CI guard scanning EN/FA strings,
  error catalog and JSX; rewrote all offending copy; outputs explain files.
- **Stage 35 human errors:** Show me where highlight/selection, Fix it for me,
  32-case real-fixture bilingual error corpus in `src/errorCorpus.ts` and
  `docs/85-error-corpus.md`.
- **Stage 36 lightness:** lazy-loaded advanced dialogs/panels; main JS
  355.91 kB / 100.43 kB gzip (-18.7% gzip vs stage 35); local cold start 619 ms;
  `docs/86-performance.md`.
- **Stage 37 bug sweep:** duplicate settings control removed, scrollable
  variables list a11y fix, loading label, fa/en/RTL/keyboard/reduced-motion
  regressions + e2e foundation aligned and visual baselines refreshed.
- **Stage 38 usability:** scripted unaided EN/FA scenarios, committed
  screenshots, timings (home <1s, guided run ~5s), report
  `docs/82-usability-report.md`.
- **Stage 39 release 3.0.0:** version bump across package/Tauri/Cargo/browser,
  plain EN/FA release notes explaining what got simpler, unsigned honest note.

## Unreleased

### Stage 19 — Extreme Performance (final stage)
- Scaled all benchmarks to longer workloads (loops 5,000,000; fib(32); 10,000
  string appends; 2,000 JSON parses) and added `list_update` (5,000 indexed
  list writes). Final published baseline: loops 132× Python / 8× Node; recursion
  31.8× / 5.1×; strings 2.3× / 3.3×; JSON parse 4.3× / 5×; list updates 1.4× /
  2.5× — all outputs verified identical.
- Tightened CI performance budgets (`check_budgets.py`: loops ≥75×, recursion
  ≥20×, strings ≥1.2×, JSON ≥1.25×, list updates ≥0.75×, binaries ≤2 MB).
- Fixed a real generated-Rust borrow bug for self-referential index assignment
  (`xs[k] = xs[k] + 1`) revealed by the new benchmark: index/value now evaluate
  into temporaries before `value_index_set`; conformance case updated to lock
  the pattern across all backends.
- Updated BENCHMARKS.md (final + historical baselines, honest gaps), release
  notes EN/FA, release checklist, README/FA (20/20 stages complete), capability
  matrix, development guide, decisions D-0050/D-0051, final PROGRESS milestone
  report.

### Stage 18 — Advanced Language Features
- Added index assignment statements (`xs[0] = 5`, `m["k"] = value`) across
  Rust/TS parsers & AST, Rust/TS interpreters (in-place list/map mutation with
  E6012/E6002/E6001 friendly diagnostics), Rust/TS type checkers
  (E7004/E7008/E7020/E7021), native/WASM runtime helper `value_index_set` and
  codegen translation with numeric fast-path fallback; golden Rust regenerated.
- Added parser/interpreter/type fixtures, a three-way conformance program, and
  runnable `examples/features/list-map-mutation.syntaxia` (286 Vitest total).
- Updated README/FA, capability matrix (list/map mutation supported, explicit
  deferred advanced scope), development guide, CHANGELOG, docs/advanced-
  features.md, decisions D-0048/D-0049.

### Stage 17 — Windows Release
- Hardened Windows CI release output: versioned portable exe + NSIS installer
  names, `workflow_dispatch` trigger, bilingual release notes
  (`docs/releases/0.1.0.{en,fa}.md`), license/security copies and
  `scripts/build_release_manifest.mjs` generating deterministic
  `SHA256SUMS.txt` + `release-manifest.json` (version/commit/platform/
  requirements/signing status/file sizes+hashes).
- Added `src/release.test.ts` (2 tests, 275 Vitest total), `docs/RELEASE-CHECKLIST.md`
  (artifact verification, owner-only signing/updater steps, 18-step Windows
  10/11 clean-VM walkthrough template), expanded `docs/20-deployment-release.md`
  with honest unsigned/auto-update-off/manual-pending status; updated README/FA,
  capability matrix, development guide, decisions D-0046/D-0047.

### Stage 16 — Security Hardening
- Hardened `SandboxHost` path resolution: NUL/colon/ADS/drive, leading slash and
  UNC, Windows reserved device names (CON/PRN/AUX/NUL/COM*/LPT*), alongside
  traversal/absolute/symlink escape blocks and 1 MB caps; added
  `tests/security.rs` hostile-path, symlink, permission, size and Persian/
  Unicode filename tests.
- Added hidden bidirectional control detection (Trojan Source) as package
  warning `W1103` in Rust + TS mirrors with explicit-consent gating (Persian
  ZWNJ/ZWJ allowed), edge-bidi shared fixtures, distinct UI consent label, and
  gallery bundle rejection of bidi controls with bilingual errors.
- Tightened Tauri CSP (`object-src/base-uri/frame-src/worker-src/media-src
  'none'`, `form-action 'self'`) keeping self-only scripts/no unsafe-eval/IPC-
  only connect and `core:default` capability; added `scripts/security_checks.py`
  CI step checking CSP, capabilities, built HTML asset origins, secret patterns
  and tracked `.env` files.
- Updated SECURITY.md, new docs/security.md, README/FA, capability matrix,
  design system, development guide, CHANGELOG, decisions D-0044/D-0045;
  refreshed stage-16 screenshots.

### Stage 15 — Performance Hardening
- Added native unboxed numeric fast path (`fast_numeric.rs`): pure numeric
  programs (numbers, `+ - *`, comparisons, boolean logic, let/assignment,
  numeric print, if/while, numeric functions) compile to direct `f64` Rust;
  everything else falls back to the exact dynamic runtime. Loops benchmark went
  from 141 ms (loss to Node) to 4.18 ms (107× Python, 15× Node); recursion 3.21
  ms (26× Python); strings 3.90 ms; new JSON parse suite 2.80 ms (13× Python).
- Added CI performance budgets `benchmarks/check_budgets.py` (loops ≥50×,
  recursion ≥10×, strings/json ≥2×, binaries ≤2 MB) wired into Ubuntu CI;
  Rust/Rust-IR performance tests (<100 ms small program, <250 ms 5,000-block
  validation); `src/performance.test.tsx` (browser interpreter <100 ms,
  validation/reducer budgets, windowed custom types); Playwright cold-start
  budget (<1.5 s).
- Added windowed rendering to `TypesEditor` (40 blocks per kind with localized
  hint + Show more), refreshed BENCHMARKS.md Stage 15 baseline with honest gaps,
  README/FA, capability matrix, design system, development guide, decisions
  D-0042/D-0043, stage-15 screenshots/test counts (273 Vitest, 32 Playwright).

### Stage 14 — AI Copilot
- Added optional **Offline copilot** (`src/copilot.ts` + `CopilotDialog`,
  top-bar Copilot button in editor): deterministic, no network/keys/telemetry,
  preserving strict CSP. Quick actions: Suggest keywords (curated EN/FA
  alternatives with one-click undoable apply), Explain problems (design/parser/
  type diagnostics with area, location, hints, examples, next-step advice and
  one-click fixes), Generate example (adaptive cookbook samples into
  playground), Binding demos (ready packs with keyword-correct runnable samples,
  live Try sample + insert) and Review design (warnings/advice/tips for
  classes/async toggles, file/http pack mismatches, long keywords, short
  descriptions, typing reminders). Bilingual intent chat answers English/Persian
  questions and opens matching actions.
- Added `src/copilot.test.ts` (keywords, review, all-template runnable binding
  samples, problem areas/next steps, EN/FA intents/answers), 2 App tests (270
  Vitest total), Playwright Stage 14 flow (31 flows) covering EN/FA/RTL/axe/
  screenshots; docs/copilot.md, README/FA, capability matrix (honest deferral of
  cloud LLM providers), design system, development guide, decisions D-0040/41.

### Stage 13 — Games & UI Packs
- Turned `games` and `ui` packs into ready packs (registry stable/stage 13,
  defaults on in IR/TS/templates) with functions in interpreter, TS mirror,
  Rust/TS type checkers and native/WASM runtime template: `distance`, `lerp`,
  `sign`, `rectOverlap`, `circleOverlap`, `sprite`, `panel`, `button`,
  `textInput`, `checkbox`; validated sizes/radii/booleans E6022/E6002; pack
  toggle diagnostics E6020/E8015.
- Added runnable `examples/stdlib/games.syntaxia` and `ui.syntaxia`, 4 shared
  runtime fixtures, 1 inferred type fixture, a games+UI three-way conformance
  program, regenerated golden Rust runtime and docs golden; updated pack
  planned-state tests (only automation/SQLite remain planned Stage 16) and
  added Playwright Stage 13 flow (30 flows, 264 Vitest total).
- Updated docs/stdlib.md, README/FA, capability matrix (honest descriptor-only
  limit for live renderers), design system, development guide, decisions
  D-0038/D-0039, stage-13 screenshots.

### Stage 12 — Gallery & Community
- Added offline-first gallery catalog `examples/gallery/languages.json` with
  six starter languages plus community showcase Nava (EN inferred indentation)
  and Mina (Persian poetry braces), full validated IR definitions, bilingual
  metadata, tags, baseline ratings and runnable examples with expected output.
- Added `src/gallery.ts` (catalog access, state normalization, validated
  share-bundle import/export with friendly bilingual errors, duplicate
  protection, rating math, one-click project builder) and top-bar **Gallery**
  modal (search, sort, live example runs, 5-star ratings, Use this language
  with autosave/safe replace, copy/import bundles, imported badges) fully
  EN/FA/RTL/axe.
- Added gallery state persistence: browser localStorage corruption-safe;
  18th/19th Tauri IPC commands `load_gallery_state`/`save_gallery_state` atomic
  app-data `gallery/state.json` with Windows CI round-trip test.
- Added `src/gallery.test.ts` (catalog validation/all examples/type checks,
  bundle validation/roundtrip, state/rating/project/bridge persistence),
  2 App tests (258 Vitest total), Playwright Stage 12 flow (29 flows);
  docs/gallery.md, README/FA, capability matrix, design system, development
  guide, decisions D-0036/D-0037, stage-12 screenshots.

### Stage 11 — Package Manager
- Added `crates/syntaxia-packages`: package manifest catalog
  (`examples/packages/registry.json`), semver constraint matching, dependency-
  first resolver with cycle/missing/conflict diagnostics (E1101–E1106), static
  security scanning (`W1101` file/network helper opt-in, `W1102` large source),
  uninstall protection for dependents (`E1105`), sorted lockfile atomic
  read/write and combined example sources.
- Added TS mirror `src/packages.ts` (localStorage lock, browser bridge methods)
  locked by 14 shared fixtures in `examples/fixtures/package-cases.json` plus
  edge registry; Rust/TS tests run every catalog example with combined sources
  through the interpreter.
- Added 15th–17th Tauri IPC commands `list_packages`, `install_package`,
  `uninstall_package` (app-data `packages/lock.json`, `E1109` storage errors)
  with Windows CI command test.
- Added **Library packages** card (EN/FA, axe) with install/uninstall,
  bilingual functions/descriptions, security consent checkbox, Try example live
  output, Insert helpers into playground (undoable/autosaved), friendly empty
  states; 2 App tests, 2 Playwright flows (28 total), stage-11 screenshots;
  docs/packages.md, README/FA, capability matrix, design system, development
  guide, decisions D-0034/D-0035; CI now lints/tests `syntaxia-packages`.

### Stage 10 — Docs & Examples Generator
- Added `crates/syntaxia-docs`: adaptive runnable examples generated from the
  IR (keywords, braces/indentation, strict annotations, operators, packs) and
  verified by parser/type-checker/interpreter at generation time; bilingual
  Markdown docs (README, getting-started, reference with keyword table and
  enabled packs, cookbook with real outputs); single-file offline white-gold
  `index.html` with EN/FA RTL sections, dark mode, reduced-motion rule and
  escaping; deterministic folder export with validation refusal; CLI
  `syntaxia-docs`; golden example `examples/docs/salam/`.
- Added 14th Tauri IPC command `export_docs` (app-data `builds/docs/`) with
  Windows CI command test, browser E9100 notice, and in-app **Docs & examples**
  card: animated step tutorial with Run this step, Reference tab (facts,
  keywords, packs) and Cookbook tab with live Run example output via
  `src/docs.ts`; desktop Export documentation with paths/counts/elapsed.
- Added `src/docs.test.ts` golden/output/type/runtime parity tests, Rust docs
  tests (golden, all templates, escaping, export/refusal), 2 App tests (246
  Vitest total), Playwright Stage 10 flow (26 flows); docs/docs-generator.md,
  README/FA, capability matrix, design system, development guide, decisions
  D-0032/D-0033, stage-10 screenshots; CI now lints/tests `syntaxia-docs`.

### Stage 09 — VS Code Extension Generator
- Added `crates/syntaxia-vscode`: pure extension generation from the language IR
  (`package.json`, `language-configuration.json`, TextMate grammar, keyword-based
  snippets, dependency-free `extension.js` with diagnostics/formatter/new-file
  command/debug hook, README/CHANGELOG/LICENSE/.vscodeignore), deterministic
  stored-ZIP `.vsix` writer with manifest + content types, output folder export
  with validation refusal, CLI `syntaxia-extension`, golden example
  `examples/vscode/salam/`.
- Added 13th Tauri IPC command `export_vscode_extension` (app-data
  `builds/vscode/`) with Windows CI command test, browser E9000 notice, desktop
  **VS Code extension** panel (validation diagnostics, VSIX/folder paths, size,
  file count, generated file list) and EN/FA/axe tests.
- Added Rust tests (golden files, JSON validity, `node --check`, Node vscode-stub
  diagnostics execution, VSIX ZIP extraction/determinism/CRC32, invalid-language
  refusal, all-template property), 2 App tests and Playwright Stage 09 flow
  (25 total); docs/vscode.md, README/FA, capability matrix, design system,
  development guide, decisions D-0030/D-0031, stage-09 screenshots; CI now
  clippies/tests `syntaxia-vscode`.

### Stage 08 — Standard Library Packs
- Added additive IR field `language.packs` (`PackFlags`, 12 packs) with safe
  old-project defaults, canonical `examples/fixtures/pack-registry.json`, and a
  **Library packs** card in Design choices (undoable/autosaved switches,
  function lists, honest planned-stage badges with no fake toggles) fully EN/FA
  and axe-scanned.
- Implemented ready packs across interpreter, browser mirror, native Rust and
  WASM: core (`len`, `typeOf`), math (`abs`, `min`, `max`, `floor`, `ceil`,
  `round`, `sqrt`, `pow`, `clamp`), strings (`upper`, `lower`, `trim`,
  `contains`, `startsWith`, `endsWith`, `replace`, `split`, `join`,
  `substring`), JSON (`toJson`, `fromJson`), dates (`toJalali`, `toGregorian`,
  `isJalaliLeap`), crypto (`sha256`, `base64Encode`, `base64Decode`) plus
  `files`/`http` pack gating. Friendly bilingual errors E6020/E6022–E6025 and
  codegen E8015; native/WASM file/http remains E8001.
- Added signature checking for stdlib builtins in Inferred/Strict modes (TS +
  Rust), regenerated golden Rust source for the extended runtime template.
- Added 6 runnable `examples/stdlib/*.syntaxia` examples with Rust test, 13
  interpreter fixtures, 2 type fixtures, 3 three-way conformance programs,
  codegen diagnostic test, App pack tests, project-file normalization test and
  Playwright Stage 08 flow (24 total); screenshots, `docs/stdlib.md`,
  README/FA, capability matrix, design system, development guide and decisions
  D-0028/D-0029 updated.

### Stage 07 — WASM & Web Export
- Added WASM codegen target and `build_wasm` (rustc `wasm32-unknown-unknown`
  cdylib, fixed size flags opt-level=z/panic=abort/codegen-units=1/strip/lto=fat)
  exposing `syntaxia_run`, `syntaxia_result_ptr`, `syntaxia_result_len` and
  `memory`; status 1 carries bilingual runtime errors with no panic.
- Added `export_web` (12th Tauri command) writing `program.wasm`, `program.rs`
  and a single-file offline `widget.html` with base64-embedded wasm into
  app-data `builds/web`; added `--target wasm` to `syntaxia-build` CLI.
- Added three-way conformance tests (interpreter ↔ native ↔ WASM) across all 6
  shared cases via a Node `WebAssembly` runner, clean runtime-error test, wasm
  size bound, base64 decode magic check and `node --check` validation of the
  widget inline script; CI installs the wasm target on Ubuntu and Windows.
- Added stateless `#share=` base64url share links (compact project payload,
  E8011–E8014 friendly errors, hash cleared after open) with Share dialog
  (copy link, iframe embed snippet, share-opened/error banners) in EN/FA.
- Added Vite multi-page `embed.html` + `EmbedWidget` playground widget using the
  browser interpreter with editable source, Run, bilingual output/errors,
  Persian RTL labels, invalid-link screen and axe/Playwright coverage.
- Added Web export panel (desktop export status/paths/size/diagnostics; browser
  honest notice), translations, CSS, 4 share unit tests, 4 App flow tests and 2
  Playwright flows (22 total); screenshots, README/FA, capability matrix,
  design system, development guide and decisions D-0025–D-0027 updated.

### Stage 06 — Rust Codegen Native
- Added `syntaxia-codegen` crate: AST-to-Rust transpiler with self-contained
  std-only runtime matching interpreter semantics, safe identifier/string
  escaping, compile-time diagnostics E8001–E8009 and bilingual dynamic runtime
  error handling (clean exit 1, no panics).
- Added `build_native` pipeline invoking `rustc` with fixed flags for Debug,
  Release and Size optimization (strip, panic=abort, codegen-units=1, thin LTO,
  static CRT on Windows), output in app-data `builds/`; new Tauri commands
  `generate_rust` and `build_native` (11 IPC total).
- Added `syntaxia-build` CLI, golden generated Rust snapshot, 6-case shared
  interpreter ↔ native conformance suite, runtime-error no-panic test, Size
  build smoke test and property tests; CI now clippy/tests codegen and compiles
  real executables on Ubuntu + Windows.
- Added native build panel UI (browser honest capability notice; desktop
  optimization controls, generate/build actions, source view, success paths,
  diagnostics, compiler output details) fully localized EN/FA and axe-scanned.
- Added benchmark harness (`benchmarks/run.py`, implementations for native,
  Python and Node) and published honest Stage 06 baseline in BENCHMARKS.md
  including the loop loss to Node and improvement plan.

### Stage 05 — Type System
- Added `syntaxia-types` crate: gradual type checker for dynamic (skipped),
  inferred and strict modes; type annotations, nullable (`T?`), inline/named
  unions, list/map generics, generic functions, structs, enums, null-safety,
  bilingual diagnostics with hints and concrete examples (E7001–E7020).
- Extended parser/AST with type annotations, generic type parameters, nullable
  and union type syntax, `null` literal, struct literals (`Point { x: 1 }`),
  postfix member access (`p.x`, `Status.Ok`), and matching interpreter runtime
  values (`null`, structs, enums) plus TS mirrors; parser/interpreter fixtures
  expanded (23 parser, 21 interpreter cases).
- Extended IR with additive `types` definitions (structs/enums/unions) and
  validation E1010–E1012 (invalid/duplicate names, bad fields/variants/unknown
  types, cycles with one-click `setTypes` repair); templates ship sample types;
  legacy projects default to empty definitions. Added Custom types editor with
  add/edit/remove and undo/autosave.
- Added 9th Tauri IPC command `check_program` and browser mirror; Playground
  type gate with inferred type chips, example snippets, Run blocked on type
  errors; strict-mode sample program includes annotations automatically.
- Added 25 shared Rust ↔ TS type fixtures, 56 new Vitest assertions (211 total),
  4 new Playwright flows (19 total), and Stage 05 EN/FA/dark screenshots.

### Stage 04 — Interpreter Playground
- Added `syntaxia-interpreter` crate: sandboxed tree-walking interpreter with
  arithmetic/comparison/logic (short-circuit), strings, lists/maps, indexing,
  functions/recursion, `len`, loops/conditionals, friendly bilingual runtime
  diagnostics with line/column and hints, step budget (`E6008`) and call-depth
  guard (`E6016`). Parser now supports postfix index expressions and records
  statement line/column.
- Added capability-based `Host`/`Permissions` boundary: `readFile`, `writeFile`
  and `fetch` built-ins prompt for permission (`E6010`), fail honestly when
  unavailable (`E6011`), and desktop Tauri `run_program` (8th IPC command) uses
  a `SandboxHost` rooted in app-data `sandbox/` with relative-only paths,
  traversal/symlink rejection and 1 MB limits; browser preview stays fully
  sandboxed with an explicit message.
- Added Playground panel: Run program (Ctrl/Cmd+Enter), output console,
  variables inspector, recorded trace with Previous/Next/Latest steps and a
  time-travel slider that replays past output/variable snapshots, plus the
  Allow once / Deny permission prompt flow. Shared Rust ↔ TypeScript
  interpreter fixtures (20 cases) lock output, variables, diagnostics and
  permissions; added runnable `run_demo` example, 155 Vitest tests, 15
  Playwright flows and Stage 04 EN/FA/dark screenshots.

### Stage 03 — Grammar & Parser Generator
- Added `syntaxia-compiler` crate: IR-driven EBNF grammar generator, Unicode/
  Persian lexer (indentation or brace blocks, comments, Persian digits, full
  identifier support), recursive-descent parser with standard operator
  precedence, AST, token views, error recovery and bilingual diagnostics with
  line/column and suggestions. Features and operator groups gate the grammar
  with `E5006`/`E5007`; keyword/logic-word collisions warn (`W1007`).
- Added `parse_program` Tauri IPC command (7 commands total) and matching
  browser-preview TypeScript parser locked to Rust via 18 shared parser fixtures
  (acceptance, statement kinds, diagnostic codes and positions) plus proptest
  and prefix-fuzz panic-freedom tests.
- Added the Stage 03 “Try your syntax” panel: source editor seeded from the
  live sample, RTL code display toggle (`workspace.rtlCode`), live success
  summary, issue cards, expandable AST and token chips. Workspace code/RTL edits
  participate in undo/redo and crash-safe autosave.
- Added `syntaxia-ir` W1007 keyword/logic-word collision warning with one-click
  fix; added `rtlCode` to `WorkspaceState` with legacy default false; CI now
  lints/tests `syntaxia-compiler` and runs its parse demo; 127 Vitest tests,
  12 Playwright flows and refreshed Stage 03 screenshots.

### Stage 02 — Language IR Designer Core
- Extended the versioned IR additively (backward-compatible defaults, still
  `irVersion: 1`): `templateKind` (education/scripting/game/data/systems/web),
  `syntaxStyle` (indentation/braces), `operators` (arithmetic, comparison,
  logical, assignment).
- Added sixth starter language **Webby** (web kind) so every template family
  has a runnable starter; template picker now filters starters by kind.
- Added the designer panel: accessible typing strictness range slider with
  plain-language descriptions, syntax block style selector, operator group
  toggles with symbol samples, and nine feature toggle cards (functions,
  classes, lists, maps, files, network, async, generics, null safety) with
  permission-aware descriptions.
- Made the live sample program react to syntax style, enabled operator groups,
  functions and lists; added guided designer warnings with one-click fixes:
  W1003 (no operators), W1004 (async without functions → turn on functions),
  W1005 (null safety + dynamic typing → switch to inferred), W1006 (generics +
  dynamic typing → switch to inferred). FixAction gains `setFeature`/`setTyping`.
- Added backward-compatible project normalization defaults in Rust and browser
  adapters, new shared fixtures (21 total), template/UI parity tests, designer
  reducer/undo tests and Stage 02 E2E flows (10 Playwright flows, 102 Vitest
  tests); refreshed English/Persian/dark screenshots for Stage 02.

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
