# Syntaxia Studio v2 — Deep Audit & Simplification Inventory (Stage 20)

Date: 2026-12-22 · Baseline commit: `f4d0fd8` (after v1 stage 19)

This audit walks the whole v1 product as a first-time user with **zero
programming knowledge**, records the baseline measurements that stages 21–29
must improve, inventories every block/feature and error surface, and lists the
simplification backlog. Stage 20 changes are **critical fixes only**; the
architecture stays IR-first (JSON Language Definition IR is the single source
of truth in Rust and TypeScript mirrors).

## 1. Baseline measurements (before v2)

| Metric | Baseline | How measured |
| --- | --- | --- |
| Unit/component tests | **286 tests / 18 files**, 134 s on the 2 GB dev box | `npm test -- --reporter=dot` |
| Frontend build | **4.08 s** Vite build (21.0 s wall incl. `tsc --noEmit`) | `time npm run build` |
| `dist/` size | **2.7 MB**, 118 files | `du -sh dist`, file count |
| Main JS bundle | 289.22 kB (77.74 kB gzip) | Vite build log |
| Share/embed JS | 302.37 kB (92.25 kB gzip) | Vite build log |
| Main CSS | 26.35 kB (12.99 kB gzip) | Vite build log |
| Share CSS | 100.83 kB (22.31 kB gzip) | Vite build log |
| Browser cold start to interactive welcome | E2E gate **< 1.5 s** | Playwright stage-15 budget test |
| Clicks to first running language | **4 actions + scrolling**: pick card → *Start with Salam* → scroll to code box → *Insert sample program* → *Run program* (two separate panels) | Manual walkthrough, Playwright selectors |
| Language words (blocks) shown in palette | 9 core roles (let, print, if, else, while, function, return, true, false) | `LanguageDefinition.keywords` |
| Starter templates | 6 (Salam, Bolt, Pixel, DataFlow, Core, Webby) | `examples/templates/*.json` |
| E2E flows | 32 Playwright flows, EN + FA RTL + dark + axe + screenshots | `e2e/foundation.spec.ts` |

The v2 target set for stage 23 is **under 5 minutes and at most 3 clicks from
launch to a running language** (template or guided wizard → *Try it*), with no
undefined scroll hunting required.

## 2. First-time user screen walkthrough

Every screen in the app was opened in English and Persian (RTL), light and dark.
Screenshots in `docs/screenshots/stage-16-*.png` remain the v1 visual baseline.

### 2.1 Welcome & starter picker
- **What works:** friendly mascot, clear hero, six starter cards, big primary
  button, browser/desktop pill.
- **Gets stuck / confused:**
  - The hero says "Design your own programming language" but the next screen
    is a dense designer with 10+ cards; there is no "start here" path.
  - Starter cards show technical metadata (`Typing: Dynamic/Strict`,
    `Includes: functions, classes, lists, maps, null safety`) before a
    beginner knows what any of it means.
  - The primary button is disabled with label "Pick a starting language"
    (looks like an instruction, not a status).
  - No "I don't know — help me build one" guided path.
- **Dead ends:** none (cards remain clickable), but template cards open a
  long editor with no next step.

### 2.2 Language identity editor
- **What works:** live sample updates, instant autosave, friendly fix buttons.
- **Jargon / friction:**
  - `Language Definition IR`, `IR`, `JSON`, `source of truth`, `Tagline`,
    `Typing` are visible in the default screen (Expert panel and status bar).
  - Keyword rows are labelled `Variable`, `Print`, `If`, `Otherwise`, `Loop`,
    `Function`, `Return`, `True`, `False` with an `EN`/`FA` tag; beginners do
    not know why two spellings exist or what `In code` means.
  - The palette "Pin a category with ☆" and `Pinned` concept is unexplained.
  - Errors show raw codes (`E1005`) and raw paths (`keywords.let.en`).
- **Unclear buttons:** `Try another starter` (replaces project; confirm dialog
  handles it), `Copilot` (label not explained), `Gallery` (community gallery
  opens at top level even before creating a language).

### 2.3 Designer choices
- **What works:** plain descriptions for typing/syntax/operators/features,
  one-click fixes for conflicting options.
- **Jargon:** "Typing strictness" (Dynamic/Inferred/Strict), "Syntax blocks"
  (Indentation/Braces), "Operators", "Custom types" (Struct/Enum/Union),
  "feature flags", "IR". These are the main wall for a zero-knowledge user.
- **Dead end:** turning off all operators gives a warning with no direct fix
  (user must find the four checkboxes); turning off functions + on async
  offers a fix (good).

### 2.4 Library packs & packages
- **What works:** honest on/off toggles with friendly disabled-pack error;
  package install/uninstall with security opt-in.
- **Jargon:** "Library packs", "standard-library packs", "Functions", package
  source/JSON, `VSIX`, `WASM`, `crate`, `cargo` (in desktop notices).
- **Dead end:** planned packs say "Coming in Stage 16" — a v1 internal stage
  number leaks into user-facing UI (now outdated).

### 2.5 Try your syntax (parser) + Playground
- **What works:** sample insertion, friendly bilingual diagnostics, time-travel
  trace, permission prompts, type chips.
- **Friction:**
  - Two different panels (`Try your syntax` and `Playground`) both ask the user
    to write/insert the same program; user has to discover the sample button
    twice and scroll between them. The parser panel says "running programs
    arrives with the playground" even though the playground already exists.
  - Errors show raw diagnostic codes and raw token/step jargon (`E5001`,
    `E5001`, `E6010`, `E7001`, `tokens`, `AST`, `line/column`).
  - Empty playground says "Write or insert a program above" — the action is in
    another card up the page.
  - Step trace is labelled "Time-travel steps" (playful but unclear what it
    does) and exposes `Step 8 of 8` without saying "watch your program run".
- **Dead end:** nothing blocks running, but after a successful run there is no
  suggested next step ("try changing the greeting").

### 2.6 Export panels (Native app, Web widget, VS Code, Docs)
- **What works:** browser preview honestly explains desktop-only features and
  hides fake buttons. Desktop exposes busy/success/diagnostics/output.
- **Jargon:** "Rust", "Windows executable", "WebAssembly", "WASM", "VSIX",
  "Marketplace", "Markdown", "offline HTML site", "iframe".
- **Dead end:** in browser preview a beginner sees four large export cards
  that all say they cannot run there — overwhelming on a first visit.

### 2.7 Side rail, mascot, checks, expert panel, footer
- **What works:** mascot mood reflects state; checks panel is friendly;
  Expert IR is collapsed; footer date localized (Jalali in Persian).
- **Jargon:** `For experts: Language Definition IR`, `IR v1`, diagnostic path
  chips, "Offline copilot · Stage 14" badge and footer "Stage 14" leak internal
  roadmap numbering.

### 2.8 Dialogs & state screens
- **Settings:** clear light/dark/system, Persian numerals. Missing: text size,
  high-contrast, sound/motion preferences, language/expert mode.
- **Shortcuts:** lists undo/redo/save/run/help/close; missing editor shortcuts
  and discoverability of `?` on welcome.
- **Share:** clear offline explanation, copy buttons; "iframe" jargon.
- **Gallery / Copilot:** useful but dense; both open with lots of prose.
- **Load error / recovery / save error:** friendly bilingual, retry available;
  good template for v2 error style.

## 3. Block, word & feature inventory

"Blocks" in v1 are the 9 language word roles (edited in Identity editor and
shown in the Palette) plus the designer feature/operator blocks. Findings:

| Item | Beginner clarity | Issue | v2 action |
| --- | --- | --- | --- |
| 9 keyword roles (`let`, `print`, `if`, `else`, `while`, `function`, `return`, `true`, `false`) | Medium | Role names partly technical ("let", "return", "variable"); no per-word plain explanation or example | Stage 21 plain labels + tooltips; Stage 22 block studio with plain names |
| Palette categories (Basics, Logic, Loops, Functions, Values) | Medium | No beginner explanation; pin icon unexplained | Stage 21 tooltip/empty-state copy; Stage 22 search synonyms/recent/favorites |
| Typing strictness (Dynamic/Inferred/Strict) | Low | "Typing"/"Inferred" jargon | Stage 21 hidden behind Advanced, plain labels in beginner mode |
| Syntax style (Indentation/Braces) | Medium | "Syntax" jargon | Stage 21 "Layout style: spaces or curly brackets" plain mode |
| Operators (4 groups) | Medium | Symbols `== != <= >=` unexplained for beginners | Stage 21 tooltips with plain examples |
| Features (9 toggles) | Low | Many flags not implemented at runtime (classes/async/generics/network) — honest in Copilot but not inline | Stage 21/24 plain "not ready yet" notes, hidden behind Advanced |
| Custom types (struct/enum/union) | Low | Pure programmer jargon | Hidden in beginner mode behind Advanced (kept fully functional) |
| Library packs (12) | Medium | "Pack", function names, planned stage numbers | Stage 21 plain "Extra tools" + hide planned behind Advanced; Stage 26 friendly docs/examples |
| Packages (bundled libraries) | Medium | "Library packages", multi-step install | Stage 21 plain copy; keep functionality |
| Visual statement blocks (Scratch snapping, drag, duplicate, comment, tidy) | **Missing** | v1 has no visual block canvas at all | Stage 22 Block Studio with magnetic snapping, keyboard editing, undo/redo persisted |
| Lists/maps/string/date/random/error-handling blocks | Partial | Lists/maps exist; string/date/JSON exist in packs; randomness and error handling missing; no plain list of what's available | Stage 26 stdlib additions + docs/examples per function |
| Guided creation | **Missing** | User must understand templates by themselves | Stage 23 wizard + 5 new templates |
| Tutorials/quests | **Missing** | Docs cookbook exists but no guided learning path | Stage 27 10+ quests + examples gallery |

Summary: **nothing is silently dropped**. In v2, expert controls (custom types,
IR, typing strictness, packs, packages, export tools, VS Code, parser AST,
diagnostic codes) move behind an explicit **Advanced** toggle in beginner
mode and remain reachable in one click.

## 4. Error-message audit (technical wording found)

All user-reachable diagnostics are bilingual EN/FA and friendly in tone already
(v1 was strong here), but **technical identifiers and jargon are exposed in the
default UI**: diagnostic codes (`E1001`–`E5013`, `E6000`–`E6025`,
`E7001`–`E7021`, `E8000`–`E8015`, `E9000`, `E9100`, `E9201`, `W1001`–`W3002`),
raw paths (`keywords.let.en`, `types.structs.0.fields.1.type`),
`IR`, `JSON`, `AST`, `tokens`, `line/column`, and raw user error codes
(`E2001`–`E4002`, `E3002`–`E3004`).

Representative findings:
- Validation messages are plain and actionable with one-click fixes
  (`E1005` duplicate word → `Fix: Use “if_let” instead`), but the code + path
  appear prominently above the message.
- Parser messages explain what to do (“Add “)” to close this call.”), but the
  code `E5005` is shown first and no fix-it button exists even for mechanical
  fixes (missing closing bracket, typo in keyword).
- Runtime/type errors have hints and examples; they still lead with codes and
  expose `E6002`/`E7010` as the visual headline.
- Codegen errors in desktop (e.g. `E8001`) include compiler output (`rustc`
  stderr) in a mono box that a beginner may mistake for their own fault.
- Some internal stage numbers leak to users: "Stage 14" badge/footer,
  "Coming in Stage 16" packs, "Stage 20" style phrases in docs panels.
- No raw stack traces were found reaching the UI; storage/parse failures are
  normalized to friendly bilingual `UserError` objects.

Stage 24 will introduce a plain headline + one-line cause + one-line fix, put
codes/paths/compiler output inside a collapsed **"Explain like I'm five" /
technical details** section, add safe one-click fix-its, and publish
`docs/error-catalog.md`.

## 5. Clicks-to-first-working-language (baseline vs target)

Baseline path (EN, Salam, browser preview):

1. Click `Salam` starter card.
2. Click `Start with Salam`.
3. Scroll down to *Try your syntax*; click `Insert sample program`.
4. Scroll further to *Playground*; click `Run program`.

**Baseline: 4 clicks + two scrolls + understanding two panels.**
**Stage 23 target: ≤ 3 clicks** (launch → guided/template choice → *Try it*
in one click) and a one-click `Try it` button that preloads/runs a sample in
the new language.

## 6. Critical fixes landed in Stage 20

Audit of crash/data-loss paths found:

1. **Parser stack overflow on deeply nested input (crash, denial of service).**
   Both the TypeScript parser and the canonical Rust parser recursed without
   limit on nested brackets/blocks/types (`((((…`, `if true { …`). Deep input
   aborted the process in Rust (`stack overflow`, SIGABRT). Fixed with a
   recursion guard that emits a friendly bilingual `E5013` diagnostic instead
   of crashing (expression/type nesting limit and a separate block limit), in
   both `src/parser.ts` and `crates/syntaxia-compiler/src/parser.rs`.
2. **Unbounded diagnostic lists.** Malformed deep input produced hundreds of
   repeated diagnostics. Both parsers now cap diagnostics at 100, keeping the
   UI responsive and preventing memory blow-ups.
3. **Verified autosave integrity (no change needed):** browser writes backup →
   journal → project → removes journal; desktop uses the same crash-safe atomic
   protocol with corrupt-copy preservation. Backup copies are kept on every
   save and recovery picks the newest valid copy. Tests cover interrupted saves,
   corrupt files and backup fallback.

New tests lock both fixes in shared TS/Rust parser suites
(`deep_nesting_reports_diagnostic_without_overflowing`).

## 7. Simplification backlog → stage mapping

| Stage | Backlog items from this audit |
| --- | --- |
| 21 Onboarding & plain language | First-run 3-screen wizard (skippable, remembered); beginner mode default with **Advanced** toggle; relabel jargon (`Playground`→`Try it`, `Designer choices`→`Shape your language`, `Library packs`→`Extra tools`, `Language identity`→`About your language`); per-control tooltips; gentle empty states with one action; usability test script; remove internal stage numbers from UI |
| 22 Scratch-true block feel | New visual Block Studio (magnetic snap targets, bounce-back with plain hint), persisted undo/redo history, block search with EN/FA synonyms + recents/favorites, duplicate/delete/comment/multi-select drag/tidy-up, optional sounds + subtle animation respecting reduced motion/mute, keyboard-only block editing |
| 23 Guided creation & templates | 5 new starter templates (calculator, chat-bot, game script, Persian-keyword, kids' first); guided wizard (name → what it does → words for print/if/loop → live test → done) with preview/reversible steps; one-click **Try it** preloaded playground; template export/import single file + drag-and-drop |
| 24 Human errors & fix-its | Plain headline/cause/fix for all parser/runtime/codegen/type/validation errors; safe fix-it buttons (missing end/bracket, unknown word → closest match, wrong type); live gentle warnings (never modal, never block saving); collapsed “Explain like I'm five” + technical detail; `docs/error-catalog.md`; tests forbid stack traces |
| 25 Visual polish | 8px spacing grid + typography/icon tokens single source; remove one-off styles; light theme first + dark equally polished; hover/focus/press states and visible focus rings on every control; screenshot regression tests EN/FA LTR/RTL; refreshed icon/splash/About |
| 26 Completeness & stdlib | Add missing friendly blocks/functions (lists/string/date helpers, randomness, friendly error handling/assert, file docs); friendly stdlib docs + examples per function; gradual typing stays optional; conformance tests in interpreter + native + WASM; ≤10% perf regression budget |
| 27 Quests & examples gallery | 10+ interactive quests (3–7 min), step highlighting, checks real project/code, celebrates; progress saved locally; skippable; graduated “I'm stuck” hints; runnable examples gallery one-click open/remix; plain EN/FA |
| 28 Accessibility & i18n deep | Screen-reader labels + live regions for canvas/errors/output; full keyboard navigation + in-app shortcut list; 200% text scaling; high-contrast mode; meaning-based FA review + Persian keywords in blocks; locale number/date formatting; mixed-direction handling; real screen-reader checklist |
| 29 Release 2.0 | Version 2.0.0; beginner quickstart first in README; plain EN/FA release notes; Windows CI artifacts; fresh-install/wizard/template-to-running timed QA; honest release-blocker report if installer signing/auto-update cannot be completed without owner secrets |

## 8. Zero-knowledge main flow to verify each stage

For every v2 stage the acceptance walkthrough is: open app → skip or finish
first-run wizard → pick a template or use guided creation → press **Try it** →
see output in plain language → rename a word and see it update → no technical
jargon or raw error codes visible until **Advanced** / “Explain like I'm five”
is opened → reload and find work restored exactly.
