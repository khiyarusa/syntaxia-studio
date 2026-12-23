# Stage 63 — Animation system: full catalog, motion tokens, reduced motion, frame budgets

## Goal

Implement the full §5.3 animation catalog as a system: motion tokens, interruptible springs, reduced motion, frame budgets.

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

## Tasks — Motion foundation

- [ ] Motion tokens (120/200/320ms, easings) consumed by all components; no ad-hoc durations
- [ ] Transform/opacity-only guard: lint/test fails layout-property animation in default UI
- [ ] Interruptible open/close, hover, panel-switch without jump or queue
- [ ] Stagger capped 6 items; will-change only during animation
- [ ] Auto-degrade to fades when frame budget repeatedly blows on weak GPU

## Tasks — Catalog implementation

- [ ] Every §5.3 row implemented: cards, buttons, Run, panels, tray, blocks, intent, palette
- [ ] Toasts, toggles, segmented, sliders, inputs, lists, guided, celebration, mascot
- [ ] Result, save whisper, undo flash, fa/en + theme crossfade, focus mode, skeletons
- [ ] Gallery/export/resize rows; new elements in later stages must add catalog rows
- [ ] Catalog checklist in docs updated row-by-row with test names

## Tasks — Reduced motion

- [ ] prefers-reduced-motion + Advanced in-app toggle, both honoured everywhere
- [ ] Movement → instant + ≤80ms fade; mascot/celebration still; drag ghost still tracks
- [ ] Toggle mid-animation settles correctly, no stuck states
- [ ] E2e guided path under reduced motion fa+en
- [ ] No flashing above safe thresholds; celebration skippable by any input

## Tasks — Frame budgets

- [ ] Drag/panel/guided frame traces at 4× CPU throttle: p95 ≤16.7ms, no long task >50ms from animation
- [ ] Layout-affecting animations from stage-60 census rewritten/deleted; census re-run diffed
- [ ] Animations pause hidden/minimised; timers do not wake sleeping laptop
- [ ] Heap/layer check: open-close panels ×50 no monotonic growth
- [ ] Weak-GPU/software-rendering scenario recorded honestly

## Tasks — Polish

- [ ] Direction-aware guided/panel motion mirrored correctly in RTL
- [ ] Sound off by default; any sound is Advanced opt-in, never required feedback
- [ ] Animation never delays input: click during panel spring lands correctly
- [ ] Before/after frame-trace summary in PROGRESS with numbers
- [ ] docs updated: motion section in design-system doc = catalog truth

## Tests (all must pass in CI)

- [ ] Catalog row tests (component/e2e per row)
- [ ] Transform-only guard test
- [ ] Reduced-motion e2e guided+panels
- [ ] Frame-budget e2e drag/panel at throttle
- [ ] Full existing suite still green: unit, Rust workspace, conformance, e2e, axe.
- [ ] No assertion weakened to make a flake pass; determinism fixed instead.

## Screenshots / visual evidence

- [ ] Mid-animation frames where deterministic (panel open, snap, celebration) fa/en
- [ ] Reduced-motion home/studio/guided
- [ ] Commit under `docs/screenshots/v6/` (stage 60: `v6-baseline/`), deterministic capture, animations settled/frozen by test hooks.
- [ ] Read the fa and en screenshots visually; RTL overflow = failure even if tests pass.

## Edge cases to cover in this stage

Check plan §14 register rows touched by this stage; each is tested or
honestly waived in PROGRESS.md with a reason. Headline rows for every
stage: corrupt-file recovery, Esc/focus behaviour, language/theme switch
mid-action, resize to 1024×640, reduced motion, keyboard-only path.

## Risks
- Motion sickness/noise: calm rule outranks liveliness
- Perf regression on weak GPU: budgets gate, degrade path tested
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

## PROGRESS.md entry template (stage 63)

```markdown
## Stage 63 · Animation system: full catalog, motion tokens, reduced motion, frame budgets — ✅ Complete (YYYY-MM-DD)
- Commit: `<sha>` · CI Ubuntu: <run link> · CI Windows: <run link>
- Tests: <real counts from CI> · Screenshots: <paths>
- Measured: canvas % / primary actions / budgets relevant to this stage
- Census diff vs previous stage: <controls, jargon hits, bundle delta>
- Decisions/waivers/known issues: <plain, honest, or 'none'>
```

## Execution order (do in this sequence)

1. **Motion foundation** — 5 tasks above; commit mid-stage if this group alone is large.
2. **Catalog implementation** — 5 tasks above; commit mid-stage if this group alone is large.
3. **Reduced motion** — 5 tasks above; commit mid-stage if this group alone is large.
4. **Frame budgets** — 5 tasks above; commit mid-stage if this group alone is large.
5. **Polish** — 5 tasks above; commit mid-stage if this group alone is large.
6. Run the full test layers in plan §20 that this stage touches; fix red CI before anything else.
7. Capture/update screenshots, read fa+en visually, write PROGRESS evidence, push, verify CI green.
8. Start stage 64 automatically.

## Files & areas to inspect first (find actual paths, do not assume)

- `AGENTS.md`, `PROGRESS.md`, previous stage evidence, `DECISIONS.md`.
- UI: the v5 shell/components/tokens/i18n modules named in the audit (stage 60) or current code search.
- Engine: Rust crates (IR, parser, types, codegen, stdlib), Tauri commands, conformance fixtures.
- Tests: unit, Rust, e2e specs, axe scans, screenshot specs, perf/bundle gates in CI workflows.
- Docs: design-system, capability-matrix, perf-budgets, accessibility, export-matrix — update truth in-stage.

## Per-group acceptance detail

### Motion foundation

- Done means: every checkbox evidenced by a test, screenshot, or measured number in PROGRESS.md.
- fa+en strings parity + jargon guard green for any text touched in this group.
- Census diff for this group: default controls/primary actions/canvas % not regressed.
- Reduced-motion + keyboard + RTL checked for any interactive element touched.
- Waivers, if any, written plainly with reason; silent skips are stage failure.

### Catalog implementation

- Done means: every checkbox evidenced by a test, screenshot, or measured number in PROGRESS.md.
- fa+en strings parity + jargon guard green for any text touched in this group.
- Census diff for this group: default controls/primary actions/canvas % not regressed.
- Reduced-motion + keyboard + RTL checked for any interactive element touched.
- Waivers, if any, written plainly with reason; silent skips are stage failure.

### Reduced motion

- Done means: every checkbox evidenced by a test, screenshot, or measured number in PROGRESS.md.
- fa+en strings parity + jargon guard green for any text touched in this group.
- Census diff for this group: default controls/primary actions/canvas % not regressed.
- Reduced-motion + keyboard + RTL checked for any interactive element touched.
- Waivers, if any, written plainly with reason; silent skips are stage failure.

### Frame budgets

- Done means: every checkbox evidenced by a test, screenshot, or measured number in PROGRESS.md.
- fa+en strings parity + jargon guard green for any text touched in this group.
- Census diff for this group: default controls/primary actions/canvas % not regressed.
- Reduced-motion + keyboard + RTL checked for any interactive element touched.
- Waivers, if any, written plainly with reason; silent skips are stage failure.

### Polish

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

