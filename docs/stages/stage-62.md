# Stage 62 — One-screen shell refined: home=3, canvas≥88%, floating panels, intent, palette, focus

## Goal

Refine the one-screen shell: home=3 choices, canvas≥88%, one floating panel, intent+palette+focus, whisper chrome.

Read first: `docs/110-v6-mega-plan.md` (rules §1 are non-negotiable),
`docs/111-auto-continue-v6.md`, `AGENTS.md`, and the previous stage's
PROGRESS.md evidence. Earliest incomplete stage first; never skip.

## Working protocol (every stage)

- Read `AGENTS.md`, `docs/110-v6-mega-plan.md` §1 rules, and this stage file fully before coding.
- Think briefly, take small steps, run tests often. Stuck >30 minutes on one bug: note it in `PROGRESS.md`, move to the next task, return later. Do not overthink; do not circle.
- Heavy builds/tests run on GitHub Actions (Windows + Ubuntu), not the small build server.
- Fix red CI first, before any new work. Never force-push. Never delete the repo or user projects.
- Never change server/auto-pause settings. Never disturb other agents/projects sharing the server.
- Plain informal Persian + plain English for every visible string; no banned jargon (§7.3) in default UI.
- One screen, max 3 choices, canvas ≥88% target (≥80% floor), one floating panel, Advanced hidden + Ctrl+K.
- Every new/changed interactive element animates per §5.3 catalog (add a row if new) and respects reduced motion.
- Mandatory skills per AGENTS.md for the areas touched; bug-hunter before finishing the stage.
- Owner-only blockers (signing secrets, store accounts): finish everything else, record honestly, continue.

## Tasks — Home

- [ ] Exactly 3 big cards, animated hover/press/focus, keyboard order logical fa/en
- [ ] Recent project as one quiet line, not a 4th card; empty recent = nothing
- [ ] Examples entry shows 3 examples by default, more behind search/sheet
- [ ] First-launch guided offer calm, skippable, never modal wall
- [ ] Home canvas share + primary count measured and gated

## Tasks — Studio chrome

- [ ] Always-visible only: Run, save whisper, undo, redo, fa/en, Advanced, intent bar
- [ ] Delete/demote audit-listed chrome; duplicates merged to one entry each
- [ ] Save whisper states (saving/saved/retry) plain fa/en, live region
- [ ] Undo/redo disabled states honest, shortcuts shown in tooltips plainly
- [ ] Focus mode F hides tray+chrome except canvas+Run, announced politely

## Tasks — Floating panels

- [ ] One-panel invariant enforced in state + e2e; open B closes A
- [ ] Spring from anchor, Esc/click-outside/close, focus trap+return to canvas
- [ ] Panels never cover Run or guided instruction at either size, fa/en
- [ ] Panel depth max 1 from canvas; panel-in-panel paths flattened
- [ ] role=dialog + plain labels; aria snapshots updated

## Tasks — Intent & palette

- [ ] Intent bar local matching, ≤3 results, fa/en synonyms, keyboard-first, offline
- [ ] Ctrl+K palette: every hidden feature, fuzzy plain-word search, recent first
- [ ] Fa keyboard layout Ctrl+K works; fa search matches synonyms
- [ ] Search <16ms/keystroke on full catalog (bench test)
- [ ] Reachability checklist test updated, ≥48/48, all via Advanced/palette

## Tasks — Guided shell

- [ ] 5 steps, one instruction at a time, highlight+arrow, progress whisper قدم n از ۵
- [ ] Skippable/resumable, language switch mid-path preserves step
- [ ] Returning users never re-forced; replay available via palette/Advanced
- [ ] Guided ≤3min scripted fa+en, keyboard-only path too
- [ ] Celebration on first success, skippable, reduced-motion still variant

## Tests (all must pass in CI)

- [ ] Primary-action DOM count ≤3 every default state
- [ ] Canvas ≥88% measured matrix, ≥80% floor gate
- [ ] One-panel invariant e2e; Esc/focus-return e2e
- [ ] Guided scripted + keyboard-only fa/en ≤3min
- [ ] Reachability checklist test
- [ ] Full existing suite still green: unit, Rust workspace, conformance, e2e, axe.
- [ ] No assertion weakened to make a flake pass; determinism fixed instead.

## Screenshots / visual evidence

- [ ] Home, studio, intent, palette, focus mode, each panel — fa/en light/dark both sizes
- [ ] Commit under `docs/screenshots/v6/` (stage 60: `v6-baseline/`), deterministic capture, animations settled/frozen by test hooks.
- [ ] Read the fa and en screenshots visually; RTL overflow = failure even if tests pass.

## Edge cases to cover in this stage

Check plan §14 register rows touched by this stage; each is tested or
honestly waived in PROGRESS.md with a reason. Headline rows for every
stage: corrupt-file recovery, Esc/focus behaviour, language/theme switch
mid-action, resize to 1024×640, reduced motion, keyboard-only path.

## Risks
- Hiding becomes losing: reachability test is the guard
- Chrome creep: census diff in PROGRESS must not grow
- Scope creep: anything not traceable to plan §2 audit or §3–§9 waits for v7; note it in PROGRESS, do not build it.
- Claiming done early: rule 10 evidence or it is not done.

## Acceptance (all required)

- [ ] Every task checkbox above done, or waived in PROGRESS.md with a plain reason.
- [ ] Stage goal demonstrably met by tests/screenshots/measurements, not by description.
- [ ] Pushed commit on `main` (SHA recorded in PROGRESS.md).
- [ ] Green CI: Windows desktop (Tauri) + Ubuntu checks, run links recorded.
- [ ] PROGRESS.md entry: what changed, test counts (real, from CI), screenshot paths, measured numbers for this stage's gates.
- [ ] Census diff vs previous stage: default controls / primary actions / canvas % must not regress.
- [ ] fa+en strings parity + jargon guard green; RTL screenshots included where UI changed.
- [ ] DECISIONS.md entry for any irreversible or budget-affecting choice, alternatives named.
- [ ] Known issues / waivers written plainly; nothing claimed that CI did not produce.
- [ ] Next stage started automatically after green CI (stage 69: stop, Release 6.0.0).

## PROGRESS.md entry template (stage 62)

```markdown
## Stage 62 · One-screen shell refined: home=3, canvas≥88%, floating panels, intent, palette, focus — ✅ Complete (YYYY-MM-DD)
- Commit: `<sha>` · CI Ubuntu: <run link> · CI Windows: <run link>
- Tests: <real counts from CI> · Screenshots: <paths>
- Measured: canvas % / primary actions / budgets relevant to this stage
- Census diff vs previous stage: <controls, jargon hits, bundle delta>
- Decisions/waivers/known issues: <plain, honest, or 'none'>
```

## Execution order (do in this sequence)

1. **Home** — 5 tasks above; commit mid-stage if this group alone is large.
2. **Studio chrome** — 5 tasks above; commit mid-stage if this group alone is large.
3. **Floating panels** — 5 tasks above; commit mid-stage if this group alone is large.
4. **Intent & palette** — 5 tasks above; commit mid-stage if this group alone is large.
5. **Guided shell** — 5 tasks above; commit mid-stage if this group alone is large.
6. Run the full test layers in plan §20 that this stage touches; fix red CI before anything else.
7. Capture/update screenshots, read fa+en visually, write PROGRESS evidence, push, verify CI green.
8. Start stage 63 automatically.

## Files & areas to inspect first (find actual paths, do not assume)

- `AGENTS.md`, `PROGRESS.md`, previous stage evidence, `DECISIONS.md`.
- UI: the v5 shell/components/tokens/i18n modules named in the audit (stage 60) or current code search.
- Engine: Rust crates (IR, parser, types, codegen, stdlib), Tauri commands, conformance fixtures.
- Tests: unit, Rust, e2e specs, axe scans, screenshot specs, perf/bundle gates in CI workflows.
- Docs: design-system, capability-matrix, perf-budgets, accessibility, export-matrix — update truth in-stage.

## Per-group acceptance detail

### Home

- Done means: every checkbox evidenced by a test, screenshot, or measured number in PROGRESS.md.
- fa+en strings parity + jargon guard green for any text touched in this group.
- Census diff for this group: default controls/primary actions/canvas % not regressed.
- Reduced-motion + keyboard + RTL checked for any interactive element touched.
- Waivers, if any, written plainly with reason; silent skips are stage failure.

### Studio chrome

- Done means: every checkbox evidenced by a test, screenshot, or measured number in PROGRESS.md.
- fa+en strings parity + jargon guard green for any text touched in this group.
- Census diff for this group: default controls/primary actions/canvas % not regressed.
- Reduced-motion + keyboard + RTL checked for any interactive element touched.
- Waivers, if any, written plainly with reason; silent skips are stage failure.

### Floating panels

- Done means: every checkbox evidenced by a test, screenshot, or measured number in PROGRESS.md.
- fa+en strings parity + jargon guard green for any text touched in this group.
- Census diff for this group: default controls/primary actions/canvas % not regressed.
- Reduced-motion + keyboard + RTL checked for any interactive element touched.
- Waivers, if any, written plainly with reason; silent skips are stage failure.

### Intent & palette

- Done means: every checkbox evidenced by a test, screenshot, or measured number in PROGRESS.md.
- fa+en strings parity + jargon guard green for any text touched in this group.
- Census diff for this group: default controls/primary actions/canvas % not regressed.
- Reduced-motion + keyboard + RTL checked for any interactive element touched.
- Waivers, if any, written plainly with reason; silent skips are stage failure.

### Guided shell

- Done means: every checkbox evidenced by a test, screenshot, or measured number in PROGRESS.md.
- fa+en strings parity + jargon guard green for any text touched in this group.
- Census diff for this group: default controls/primary actions/canvas % not regressed.
- Reduced-motion + keyboard + RTL checked for any interactive element touched.
- Waivers, if any, written plainly with reason; silent skips are stage failure.

## Rollback & safety

- Revert by commit, never by force-push; user project format changes need migration + fixture tests first.
- If a change risks user work (storage/autosave/export), land tests first in a separate commit.
- Keep main green: a broken intermediate state is fixed or reverted same session, never left overnight.

## Handoff to next stage

- PROGRESS.md entry complete per template above; known issues and candidates for later stages listed.
- Screenshots/budgets/census numbers updated so the next stage diffs against truth, not memory.

