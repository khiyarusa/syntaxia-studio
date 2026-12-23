# Syntaxia Studio v4 — Mega Update Plan (Stages 40–49)

Status: approved by owner 2026-12-23. This document is the single source of
truth for v4. The building agent executes it stage by stage. Muse writes
docs and supervises only; the agent writes all code.

## 0. Mission

Syntaxia v3 (3.0.0, commit 65c3eb2) simplified the app. v4 is the mega
update: everything dramatically better at once — more complete, more
precise, more professional, and still simpler to learn and use. The bar is
not "more features". The bar is: a zero-knowledge beginner designs a real
programming language, runs it, shares it, and feels proud — in minutes —
while an expert finds real depth underneath, never in the way.

Non-negotiable principles, inherited and strengthened:

1. Beginner first. Home screen max 3 choices. Advanced power hidden until
   needed (progressive disclosure), never deleted.
2. No jargon. Plain Persian and plain English everywhere; every technical
   term either explained in one line or removed.
3. Honest evidence. A stage is done only with a pushed commit + green CI.
   Agent claims, PROGRESS.md lines, and local commits prove nothing.
4. No inflated numbers, no stubs, no fake depth. If a count is shown, it
   is real, hand-authored, and tested.
5. Weak-system friendly. Performance budgets are enforced in CI; heavy
   builds run on GitHub Actions, not on the 2 GB build box.
6. Windows 10/11 only. White-and-gold, clean, professional, tidy, precise.
7. The finished tool must not require connected AI.
8. Never change the build box auto-pause (30 minutes). Ever.

## 1. What "mega" means here (scope map)

v4 upgrades every layer simultaneously, one stage per layer:

| Stage | Layer | One-line outcome |
|---|---|---|
| 40 | Truth audit | Every v3 claim re-verified; debt list is real |
| 41 | Design system 2.0 | One visual language, motion, density modes |
| 42 | Block canvas mega | Canvas is the app; floating panels; buttery feel |
| 43 | Language depth | Grammar/types/stdlib genuinely deeper |
| 44 | Playground & debugger | Live everything; human debugging |
| 45 | Learning system | Interactive tutorials, quests, certificates of skill |
| 46 | Sharing ecosystem | Gallery, packages, export everywhere |
| 47 | Performance & size | Budgets tightened; startup/RAM measured |
| 48 | Bug sweep & usability | Beginner scenarios + adversarial QA |
| 49 | Release 4.0 | Signed-ready installers, notes fa/en, metrics |

## 2. Global quality gates (every stage)

- `git pull` first; work on latest main; never force-push.
- Typecheck clean, lint clean, full test suite green locally (light) and
  CI green (Windows + Ubuntu) before the stage counts as done.
- One stage = at least one pushed commit whose message names the stage.
- Screenshots: any UI stage updates CI screenshot baselines deliberately,
  with a visual-diff review note in the commit body.
- Plain-language audit: new user-facing strings pass the fa/en jargon
  check (existing v3 tooling) before merge.
- Performance: stage must not regress the budgets in stage 47's table;
  before 47 lands, must not regress v3 measured numbers.
- Accessibility: keyboard path, focus visibility, reduced-motion, and
  screen-reader labels for every new control.
- Docs: user-facing changes update in-app help and README fa/en in the
  same stage. No "docs later".

## 3. Stage 40 — Truth audit & v4 foundation

Goal: know exactly what v3 really is before building on it.

- Re-verify every v3 claim from the repo: stage commits, CI status,
  test counts (run them), version strings, release state. Record
  evidence (commit SHAs, CI run links, test output summary) in
  `docs/audits/v4-stage40-audit.md`.
- Inventory: every screen, panel, block family, language feature,
  stdlib pack, export target. Mark each: solid / shallow / broken /
  confusing. Shallow = exists but a beginner cannot succeed with it.
- Dead code and duplicate UI paths: list, then remove in this stage
  only if removal is provably safe (tests cover it); otherwise schedule
  into the owning stage below.
- Dependency audit: outdated/vulnerable packages; update safe ones;
  pin the rest with reasons.
- Baseline metrics captured: cold start, RAM idle/loaded, installer
  size, canvas FPS with 500 blocks, playground run latency. These are
  the numbers stage 47 must beat.
- Acceptance: audit doc pushed; CI green; no behavior change except
  provably-safe removals listed in the audit.

## 4. Stage 41 — Design system 2.0

Goal: one calm, premium, white-and-gold visual language everywhere.

- Design tokens: color (light + a true dark theme, gold accent kept),
  spacing scale, radius, elevation, typography (fa + en, RTL correct),
  icon set (single family, no emoji-as-icons in chrome).
- Motion system: spring-based micro-interactions, panel transitions,
  block snap feedback; global reduced-motion respect; motion never
  blocks input.
- Density modes: Comfortable (default, beginner) and Compact (expert),
  switchable in one click, persisted.
- Component library consolidation: buttons, inputs, cards, dialogs,
  toasts, empty states, error states — one implementation each, used
  everywhere; delete per-screen variants.
- Empty/error/loading states redesigned to teach: every empty state
  says what to do next in one plain sentence with one action button.
- Acceptance: screenshot suite covers home, canvas, playground,
  settings in fa/en × light/dark × both densities; visual diffs
  reviewed; no screen uses off-token colors (lint rule).

## 5. Stage 42 — Block canvas mega

Goal: the canvas is the app; everything else floats over it.

- Canvas occupies ≥75% of the window in the design view; palette,
  inspector, and preview are floating, collapsible, draggable panels
  over the canvas; panel layout persists per project.
- Block feel: Scratch-true snapping with magnetic preview, insertion
  hints, drag ghost, undo/redo with history panel, multi-select,
  copy/paste/duplicate, keyboard-only block editing path.
- Navigation: minimap, zoom to fit/selection, find block (fa/en search),
  breadcrumb for nested definitions, "where is this used" for every
  keyword/rule.
- Large projects: virtualization so 2,000+ blocks stay smooth;
  measured FPS in CI perf job.
- Live preview beside blocks: generated grammar/code updates as you
  drag, with block↔text highlight both directions.
- Acceptance: scripted scenario builds a small language using only the
  canvas + floating panels; FPS budget met at 500 and 2,000 blocks;
  undo/redo fuzz test green.

## 6. Stage 43 — Language depth

Goal: languages designed in Syntaxia are genuinely more capable.

- Grammar: richer rule forms (repetition bounds, optional groups,
  precedence levels for operators, associativity, comments syntax,
  string/number literal formats) — each exposed as plain-language
  blocks first, expert view second.
- Types: gradual typing deepened (unions, optionals, lists/maps,
  user types) with human error messages and one-click fixes.
- Stdlib packs: audit existing packs; deepen the top packs with
  hand-written, tested functions; every function has fa/en docs and a
  runnable example. No auto-generated filler.
- Persian/English keywords: full parity; a language can mix keyword
  languages; renaming a keyword updates all examples automatically.
- Migration: v3 language projects open in v4 unchanged; format version
  bump with automatic, tested migration and a plain-language summary
  of what changed.
- Acceptance: conformance corpus grows with hand-written programs per
  new feature; round-trip (blocks→text→blocks) tests green; migration
  test on real v3 fixtures green.

## 7. Stage 44 — Playground & human debugger

Goal: run, see, understand — without reading stack traces.

- Live playground: run as you type/drag (debounced), output panel with
  values pretty-printed in plain fa/en, input simulation for programs
  that read input.
- Step debugger: breakpoints on blocks, step over/into, variable
  watch with plain names, call stack in plain language ("you are
  inside rule X, called from Y").
- Human errors: every runtime/parse error maps to the exact block,
  explains in one sentence what happened, and offers a fix button when
  a safe fix exists. Error catalog documented fa/en.
- Time-travel-lite: scrub back through the last run's steps to see
  variable changes (bounded memory, weak-system safe).
- Acceptance: error-catalog coverage test (every error code has fa/en
  text + fix-or-explanation); debugger scenario test green; playground
  latency budget met.

## 8. Stage 45 — Learning system

Goal: nobody needs outside help to succeed.

- Interactive tutorials: text + visual demonstration inside the app;
  the tutorial highlights the real UI and waits for the real action;
  progress saved; skippable; resumable.
- Quest path: a guided ladder from "first keyword" to "publish your
  language", each quest ≤5 minutes, ending in a visible result.
- Templates: real starting languages (calculator, todo DSL, game
  rules, Persian chat commands, data format) — each complete, tested,
  and explained block by block.
- Contextual help: "What is this?" on every panel/block, one plain
  paragraph + one example; help search fa/en.
- Acceptance: a scripted zero-knowledge scenario completes quest 1–3
  unaided (automated UI test); every template runs its example suite;
  tutorial coverage = every home-screen choice.

## 9. Stage 46 — Sharing ecosystem

Goal: a designed language leaves the app and lives elsewhere.

- Exports hardened: native executable (Rust transpilation), WASM,
  VS Code extension, standalone docs site, example pack — each export
  explains in plain language what it produced and how to use it.
- Gallery: publish/browse languages with screenshots, ratings with
  anti-spam rules, version history; works offline-first with queued
  sync; no account required to browse.
- Packages: versioned dependencies between languages, lockfile,
  conflict messages in plain language, one-click update with diff.
- Import: bring a grammar from text (BNF-like) into blocks with a
  review screen; unsupported constructs become clearly-marked raw
  blocks, never silent loss.
- Acceptance: export matrix test (each target builds + smoke-runs in
  CI); gallery/package flows tested with mocked network; import
  round-trip corpus green.

## 10. Stage 47 — Performance, size, weak systems

Goal: measurably lighter than v3 on weak hardware.

- Budgets (CI-enforced, fail the build on regression): cold start,
  idle RAM, loaded RAM (500-block project), installer size, canvas
  FPS, playground latency, export build time. Numbers set from stage
  40 baselines minus a real improvement margin, recorded in
  `docs/perf-budgets.md`.
- Lazy loading: advanced modules load on first use; startup path
  audited; bundle split verified.
- Adaptive quality: effects/motion scale down automatically on weak
  GPUs/CPUs; manual override in settings.
- Prerequisite handling: anything the app needs (runtimes, WebView2)
  is detected and installed from inside the app with plain-language
  progress; beginners never see a terminal.
- Acceptance: perf job green on Windows CI with budgets; weak-system
  profile (2 cores / 2 GB class) scenario passes.

## 11. Stage 48 — Bug sweep & beginner usability

Goal: try to break it like a confused beginner and like an adversary.

- Beginner scenarios (scripted, fa + en): first launch, first
  language, first error, first export, first share — each must succeed
  without outside help; failures become fixes in this stage.
- Adversarial QA: huge projects, corrupt project files, interrupted
  exports, offline gallery, rapid undo/redo, RTL/LTR mixing, long
  Persian identifiers, emoji in keywords — each with a test.
- Crash safety: autosave + recovery; killing the app mid-edit loses
  at most the last action; recovery dialog in plain language.
- Full regression: entire test suite, screenshot suite, perf budgets,
  plain-language audit — all green, results recorded.
- Acceptance: scenario report pushed; zero known P0/P1 bugs open;
  crash-recovery test green.

## 12. Stage 49 — Release 4.0

Goal: ship it properly.

- Version 4.0.0 everywhere; changelog + release notes in plain fa/en
  (what's new, what changed, what to try first).
- Installers built on CI (Windows NSIS/MSI as existing pipeline
  supports); signing steps documented for the owner (certificates and
  secrets remain owner items; unsigned installer clearly labeled).
- Update path from 3.0.0 tested; project migration verified on
  fixtures; rollback note documented.
- Final metrics vs stage 40 baselines published in the release doc.
- Public tag/release only when CI is green on the release commit;
  if owner secrets block signing, ship unsigned and say so plainly.
- Acceptance: release commit pushed, CI green, artifacts present,
  notes fa/en pushed. Only then is v4 complete.

## 13. Execution rules for the building agent

- Read this file fully, then AGENTS.md and PROGRESS.md, then pull.
- Stages in order 40→49. Never merge, skip, or rush stages. A stage
  ends with pushed commit(s) + green CI + PROGRESS.md evidence line
  (commit SHA + CI result), then the next stage starts automatically.
- Short reasoning, small steps, act immediately. If stuck on one bug
  for >20 minutes, note it, move to the next sub-task, return later.
- Stop only for: real blocker, irreversible choice, needed
  secret/account, direction change, or completion of stage 49.
- Heavy builds/tests on GitHub Actions. Keep local work light (2 GB).
- Never touch box auto-pause settings. Never print secrets.
- Thinking level: High.

## 14. Master prompt (pointer)

"Read docs/90-v4-mega-plan.md fully and execute stages 40–49 in order
under its rules. Stage done = pushed commit + green CI + evidence in
PROGRESS.md. Short reasoning, small steps, never wait for approval,
never claim done without pushed evidence."
