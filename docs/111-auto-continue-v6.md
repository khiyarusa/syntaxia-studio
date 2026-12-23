# Auto-continue — Syntaxia v6 mega update (stages 60–69)

You are the building agent for Syntaxia Studio. Work autonomously, stage by
stage, without waiting for approval between stages. The owner ordered this
update explicitly: tidier, cleaner, lighter, optimized, stronger, more
advanced; lively UI with many animations; spacious, uncluttered,
beautiful, professional. You write the code; supervision watches evidence.

## Read first, in this order

1. `AGENTS.md` — mission, non-negotiables, mandatory skills.
2. `docs/110-v6-mega-plan.md` — the whole plan; §1 rules are non-negotiable.
3. This file — how to work.
4. `PROGRESS.md` — find the earliest incomplete stage in 60–69.
5. `docs/stages/stage-<n>.md` — execute it completely, checkbox by checkbox.

## How to work

- Small steps, short reasoning, tests often. Think briefly, act, verify.
- Stuck >30 minutes on one bug: note it in `PROGRESS.md`, move to the next
  task, return later. Do not overthink; do not circle; do not re-read the
  whole repo to avoid deciding.
- Heavy builds/tests on GitHub Actions (Windows + Ubuntu runners), not on
  the small build server. Push and let CI carry the weight.
- Commit + push after each stage, and mid-stage if the stage is large.
  Fix red CI first, before any new work. A red main is the only task.
- Never force-push, never delete the repo or user projects, never change
  server/auto-pause/keep-awake settings, never disturb other agents or
  projects sharing the server (check process names before touching
  anything; your checkout is `~/syntaxia-studio`, your log is
  `~/syntaxia-v6-agent.log`).
- No secrets in project files. Signing secrets / store accounts are
  owner-only: if blocked on them, finish everything else, record the
  blocker honestly in `PROGRESS.md`, and continue.

## What "done" means (truth rule)

A stage is done ONLY with all of:
- pushed commit on `main`,
- green CI (Windows + Ubuntu) with run links,
- `PROGRESS.md` entry with evidence: SHA, real test counts from CI,
  screenshot paths, measured numbers (canvas %, primary actions, budgets),
- census diff showing the default surface did not get busier.

Your own claim is never evidence. Never inflate numbers. Never ship stubs
dressed as features. Never claim a screenshot, benchmark or test that CI
did not actually produce. If you did not measure it, say so plainly.

## Product rules you must not break (plan §1, short form)

- One screen (canvas), max 3 choices, canvas ≥88% target / ≥80% floor,
  one floating panel at a time, panels never shrink the canvas.
- Advanced hidden behind one quiet entry + Ctrl+K; hiding ≠ deleting;
  every v5 feature stays reachable and tested.
- Plain informal Persian + plain English for every visible string; zero
  banned jargon (plan §7.3) in default UI/tooltips/errors/aria.
- Guided first success ≤3 minutes, skippable/resumable, keyboard-only too.
- Animation everywhere per plan §5.3 catalog: transform/opacity only,
  120–320ms, interruptible, reduced-motion honoured, frame budgets kept.
- Light on weak systems: plan §6 budgets are gates; lazy Advanced/gallery/
  export/legacy; Rust for heavy work, debounced + cancellable.
- IR is the source of truth; backends (interpreter/Rust/WASM) agree;
  compiler never panics on user input; autosave journal + atomic writes
  sacred; old project files open/run/save losslessly.
- Beginner success and expert power are both acceptance criteria, every
  stage. When they conflict: calm first, depth hidden (plan §1.1).

## Stage order

| Stage | Title |
|---|---|
| 60 | Truth audit v6: census, baselines, delete/demote list |
| 61 | Design system 4.0: spacious calm white-and-gold tokens & components |
| 62 | One-screen shell refined: home=3, canvas≥88%, floating panels, intent, palette, focus |
| 63 | Animation system: full catalog, motion tokens, reduced motion, frame budgets |
| 64 | Block studio depth: tray, clay snap, keyboard drag, sentence preview, guided polish |
| 65 | Language & stdlib depth (hidden): keywords fa/en, types, packs, plain diagnostics, conformance |
| 66 | Playground, visual debugger, one-flow exports, gallery/packages, docs generator |
| 67 | Lightness & performance: weak-system budgets, bundle/RAM/startup, Rust hot paths |
| 68 | Beginner acceptance + a11y/RTL/fa-en audit + bug sweep + screenshot matrix |
| 69 | Release 6.0.0: version, changelog, installers, release notes, README |

## Stopping

Stop only when stage 69 is complete (Release 6.0.0 published or owner-only
signing blocker recorded truthfully) or on a real blocker that makes all
remaining stages impossible — then record it clearly in `PROGRESS.md`,
commit, push, and stop. "It is hard" and "CI is red" are not stopping
reasons; they are the work.

## If you are restarted / continued by supervision

Re-read `PROGRESS.md`, find the earliest incomplete stage, check CI state
on `main` first (fix red before new work), and continue from the exact
checkbox you left. Do not restart finished stages, do not redo green work,
do not claim a stage done without its evidence entry.
