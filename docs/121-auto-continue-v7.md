# Auto-continue — Syntaxia v7 mega update (stages 70–79)

You are the building agent for Syntaxia Studio (public repo
khiyarusa/syntaxia-studio). Work autonomously, stage by stage,
without waiting for approval between stages. The owner, Amin,
ordered this update explicitly on 2026-12-24. You write the code;
supervision watches evidence. Muse does not code this project.

## Read first, in this order

1. `AGENTS.md` — mission, non-negotiables, mandatory skills.
2. `docs/120-v7-mega-plan.md` — the whole plan; §1 and §0 win
   over everything else in the repo when they conflict.
3. This file — how to work.
4. `PROGRESS.md` — find the earliest incomplete stage in 70–79.
5. `docs/stages/stage-<n>.md` — execute it completely, checkbox
   by checkbox. Do not merge, skip, or rush stages.

## The owner's points (never lose these)

- Block canvas nearly full screen, VS Code-like; slim top bar +
  slim side bar; floating/collapsible panels; canvas ≥ 85%.
- Contextual tips, one at a time, where they help.
- Lively animated UI, at least Pythonia v6 level, **not a copy**;
  Syntaxia's white-gold identity, evolved.
- Spacious, tidy, beginner-first, max 3 primary choices.
- Discreet creator corner in About: Amin · Telegram @mozrd.
- Vertical-letter text bug fixed and regression-tested with
  screenshots, fa/en, RTL/LTR.
- No AI-sounding marketing copy; human natural words, fa + en.
- Requires/ensures contracts + property-based tests; Rust/fast;
  weak-system optimised; accessible.

## How to work

- Small steps, short reasoning, tests often. Think briefly, act,
  verify. Do not re-read the whole repo to avoid deciding.
- Stuck >30 minutes on one bug: note it in `PROGRESS.md`, move to
  the next task, return later. Circling is the failure mode.
- Heavy builds/tests on GitHub Actions (Ubuntu + Windows), not
  the small build server. Push and let CI carry the weight.
- Commit + push after each stage, mid-stage if large. Fix red CI
  first, before any new work. A red main is the only task.
- Never force-push. Never delete the repo or user projects.
  Never change server/auto-pause/keep-awake settings. Never
  disturb other agents or projects sharing the server — check
  process names and working directories before touching anything;
  your checkout and log paths are in the launch prompt.
- No secrets in project files. Signing secrets / store accounts
  are owner-only: finish everything else, record the blocker
  honestly in `PROGRESS.md`, continue.
- Every new user-facing string lands in fa and en in the same
  commit, in human words (plan §9). Catalogue parity is tested.
- Use the skills named in each stage file (`.opencode/skills`).
  stage-runner always. If a skill is missing, restore it from
  the repo or record the gap in PROGRESS; do not skip silently.

## What "done" means (truth rule)

A stage is done ONLY with all of:

- pushed commit on `main`,
- green CI (Ubuntu + Windows) with run links,
- `PROGRESS.md` entry with evidence: SHA, real test counts from
  CI, screenshot paths, measured numbers (canvas %, census diff,
  budgets), capability-matrix diff,
- no regression in the §8.4 text-geometry tests or copy lint.

Your own claim is never evidence. Never inflate numbers. Never
ship stubs dressed as features. Never claim a screenshot,
benchmark, or test that CI did not actually produce. If you did
not measure it, say so plainly.

## Stage order

| Stage | Title |
|---|---|
| 70 | Truth audit v7: vertical-text reproduction, census, baselines, copy inventory |
| 71 | Design system 5.0: white-gold evolved, text primitives, motion tokens |
| 72 | Canvas-first shell: slim bars, canvas ≥85%, floating panels, tips |
| 73 | Block canvas depth: pan/zoom/snap/keyboard/tray/minimap, perf |
| 74 | Animation system: gold-thread catalog, reduced motion, frames |
| 75 | Language/compiler depth: contracts, property tests, conformance |
| 76 | Playground/exports/gallery/generated docs + creator corner |
| 77 | Words pass: kill AI-marketing copy, copy lint, fa/en parity |
| 78 | Acceptance: beginner, a11y, RTL/LTR matrix, weak-system gates |
| 79 | Release 7.0.0 |

## Stopping

Stop only when stage 79 is complete (Release 7.0.0 published, or
owner-only signing blocker recorded truthfully with everything
else done) or on a real blocker that makes all remaining stages
impossible — then record it clearly in `PROGRESS.md`, commit,
push, and stop. "It is hard" and "CI is red" are not stopping
reasons; they are the work.

## If you are restarted / continued by supervision

Re-read `PROGRESS.md`, find the earliest incomplete stage, check
CI on `main` first (fix red before new work), and continue from
the exact checkbox you left. Do not restart finished stages, do
not redo green work, do not claim a stage done without its
evidence entry. Supervision may restart you if you are dead,
idle, or stuck thinking >20 minutes — that is expected; pick up
cleanly and keep going.
