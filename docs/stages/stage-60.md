# Stage 60 — Truth audit v6: census, baselines, delete/demote list

## Goal

Measure v5 truthfully and produce the ordered v6 backlog. No UI redesign in this stage.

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

## Tasks — Surface & clutter census

- [ ] Count default-visible controls and primary actions per state (home, studio, guided 1–5, every panel) in fa/en
- [ ] Measure canvas % per state × 1280×800/1024×640 × fa/en × light/dark; flag <88%
- [ ] List duplicate entry points, panel-depth>1 paths, icon-only controls without plain labels
- [ ] Re-run banned-jargon scan on default strings/tooltips/errors/aria; report hits verbatim
- [ ] Inventory always-visible chrome vs rule-4 allowlist (Run, save whisper, undo, redo, fa/en, Advanced, intent)

## Tasks — Animation census

- [ ] Classify every interactive element animated/partial/static against plan §5.3 catalog
- [ ] Classify every existing animation transform-opacity vs layout/paint-heavy (file+line)
- [ ] Frame-trace drag, panel open, Run, guided transition at 4× CPU throttle; record long tasks
- [ ] Check reduced-motion coverage per element; list gaps
- [ ] Check hidden-window timers (mascot, toasts) pause behaviour

## Tasks — Performance baseline

- [ ] Cold start, time-to-interactive, home→studio, Run-to-first-output timings in CI
- [ ] Main + lazy bundle raw/gzip; installer size; idle RAM recorded honestly
- [ ] Parse/typecheck latency on largest example language; cancellation behaviour
- [ ] Search latency intent/palette/blocks on full catalog
- [ ] Record CI durations (Ubuntu+Windows) as the v6 baseline

## Tasks — Depth honesty audit

- [ ] Per capability (language, stdlib packs, debugger, exports, gallery, packages, docs gen): real/partial/stub + proving test
- [ ] Correct inflated counts/claims in docs in this stage; list corrections in PROGRESS
- [ ] Verify reachability map (v5 48/48) still true; note drift
- [ ] Verify old-project fixtures (v4 IR2, v5) open/run/save losslessly today
- [ ] List dead/legacy code candidates for deletion with reachability proof needed

## Tasks — Outputs

- [ ] Write docs/112-v6-audit.md + docs/112-v6-audit.json with all numbers above
- [ ] Commit baseline screenshot matrix docs/screenshots/v6-baseline/ (deterministic hooks)
- [ ] Write ordered delete/demote/merge list, each item → owning stage 61–68
- [ ] Lock §6 budgets as CI gates where measurable; record proxy budgets where not
- [ ] Update PROGRESS.md with audit evidence; fix only crash/data-loss bugs found

## Tests (all must pass in CI)

- [ ] Existing full suite green (unit, Rust, e2e, axe) — audit adds census tests, weakens none
- [ ] New census tests fail if primary actions >3 or canvas <80% in any default state
- [ ] Jargon guard test extended to tooltips/aria, fa+en
- [ ] Full existing suite still green: unit, Rust workspace, conformance, e2e, axe.
- [ ] No assertion weakened to make a flake pass; determinism fixed instead.

## Screenshots / visual evidence

- [ ] Full baseline matrix fa/en × light/dark × 1280×800/1024×640: home, studio, guided, panels
- [ ] Commit under `docs/screenshots/v6/` (stage 60: `v6-baseline/`), deterministic capture, animations settled/frozen by test hooks.
- [ ] Read the fa and en screenshots visually; RTL overflow = failure even if tests pass.

## Edge cases to cover in this stage

Check plan §14 register rows touched by this stage; each is tested or
honestly waived in PROGRESS.md with a reason. Headline rows for every
stage: corrupt-file recovery, Esc/focus behaviour, language/theme switch
mid-action, resize to 1024×640, reduced motion, keyboard-only path.

## Risks
- Audit becomes an essay: every claim needs a number, file, or screenshot
- Temptation to start redesigning: resist; stage 61 owns design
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

## PROGRESS.md entry template (stage 60)

```markdown
## Stage 60 · Truth audit v6: census, baselines, delete/demote list — ✅ Complete (YYYY-MM-DD)
- Commit: `<sha>` · CI Ubuntu: <run link> · CI Windows: <run link>
- Tests: <real counts from CI> · Screenshots: <paths>
- Measured: canvas % / primary actions / budgets relevant to this stage
- Census diff vs previous stage: <controls, jargon hits, bundle delta>
- Decisions/waivers/known issues: <plain, honest, or 'none'>
```

## Execution order (do in this sequence)

1. **Surface & clutter census** — 5 tasks above; commit mid-stage if this group alone is large.
2. **Animation census** — 5 tasks above; commit mid-stage if this group alone is large.
3. **Performance baseline** — 5 tasks above; commit mid-stage if this group alone is large.
4. **Depth honesty audit** — 5 tasks above; commit mid-stage if this group alone is large.
5. **Outputs** — 5 tasks above; commit mid-stage if this group alone is large.
6. Run the full test layers in plan §20 that this stage touches; fix red CI before anything else.
7. Capture/update screenshots, read fa+en visually, write PROGRESS evidence, push, verify CI green.
8. Start stage 61 automatically.

## Files & areas to inspect first (find actual paths, do not assume)

- `AGENTS.md`, `PROGRESS.md`, previous stage evidence, `DECISIONS.md`.
- UI: the v5 shell/components/tokens/i18n modules named in the audit (stage 60) or current code search.
- Engine: Rust crates (IR, parser, types, codegen, stdlib), Tauri commands, conformance fixtures.
- Tests: unit, Rust, e2e specs, axe scans, screenshot specs, perf/bundle gates in CI workflows.
- Docs: design-system, capability-matrix, perf-budgets, accessibility, export-matrix — update truth in-stage.

## Per-group acceptance detail

### Surface & clutter census

- Done means: every checkbox evidenced by a test, screenshot, or measured number in PROGRESS.md.
- fa+en strings parity + jargon guard green for any text touched in this group.
- Census diff for this group: default controls/primary actions/canvas % not regressed.
- Reduced-motion + keyboard + RTL checked for any interactive element touched.
- Waivers, if any, written plainly with reason; silent skips are stage failure.

### Animation census

- Done means: every checkbox evidenced by a test, screenshot, or measured number in PROGRESS.md.
- fa+en strings parity + jargon guard green for any text touched in this group.
- Census diff for this group: default controls/primary actions/canvas % not regressed.
- Reduced-motion + keyboard + RTL checked for any interactive element touched.
- Waivers, if any, written plainly with reason; silent skips are stage failure.

### Performance baseline

- Done means: every checkbox evidenced by a test, screenshot, or measured number in PROGRESS.md.
- fa+en strings parity + jargon guard green for any text touched in this group.
- Census diff for this group: default controls/primary actions/canvas % not regressed.
- Reduced-motion + keyboard + RTL checked for any interactive element touched.
- Waivers, if any, written plainly with reason; silent skips are stage failure.

### Depth honesty audit

- Done means: every checkbox evidenced by a test, screenshot, or measured number in PROGRESS.md.
- fa+en strings parity + jargon guard green for any text touched in this group.
- Census diff for this group: default controls/primary actions/canvas % not regressed.
- Reduced-motion + keyboard + RTL checked for any interactive element touched.
- Waivers, if any, written plainly with reason; silent skips are stage failure.

### Outputs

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

