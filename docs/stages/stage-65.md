# Stage 65 — Language & stdlib depth (hidden): keywords fa/en, types, packs, plain diagnostics, conformance

## Goal

Stronger language + stdlib underneath, hidden behind Advanced/blocks, plain diagnostics, backend conformance.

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

## Tasks — Keywords & identity

- [ ] Full fa/en keyword slots, user-renamable, collision detection with one-click fixes
- [ ] Persian ZWNJ variants normalised/documented/tested; mixed fa/en keywords work
- [ ] Language name/id/version validation plain fa/en, emoji-name honesty
- [ ] Feature flags with capability-matrix truth: disabled = plain sentence, never silent drop
- [ ] IR versioning/migration: old files load, newer-format file plain refusal, file untouched

## Tasks — Types & semantics

- [ ] Numbers int/float documented, overflow/div-zero/NaN plain + backend-identical
- [ ] Text Unicode/Persian-safe, lists, maps/records, maybe values, functions
- [ ] If/loops/break/continue/functions/recursion guard/error-handling blocks plain-faced
- [ ] Gentle vs strict typing explained plainly in Advanced, enforced identically all backends
- [ ] Block↔text round-trip exact for every construct, property-tested

## Tasks — Stdlib packs

- [ ] Text, math, lists/maps, time/date Jalali+Gregorian packs: blocks+text API+docs+examples
- [ ] Files sandboxed permission-asked; ask/print IO; sound/picture basics; game helpers
- [ ] Data JSON plain; network only explicit permission + Advanced
- [ ] Each pack hand-written runnable examples fa/en, no generated-count inflation
- [ ] Pack docs generated from same source, deterministic regeneration tested

## Tasks — Diagnostics

- [ ] Every error: plain sentence + location + fix action where exists, fa+en complete catalog
- [ ] «نشونم بده کجا» highlights guilty block; raw internals never in default UI
- [ ] Fuzz user input: zero panics, diagnostics only, all backends
- [ ] Banned-jargon guard covers new strings; Persian jargon equivalents banned too
- [ ] Error corpus docs updated with new diagnostics + examples

## Tasks — Conformance

- [ ] Interpreter/Rust-native/WASM agree on expanded conformance suite incl. new depth
- [ ] Capability matrix updated honestly where a backend cannot match
- [ ] Benchmarks honest incl. losses, methodology unchanged or DECISIONS-noted
- [ ] Example languages (≥3) exercise new depth end-to-end, runnable
- [ ] PROGRESS lists real counts only, each with proving test

## Tests (all must pass in CI)

- [ ] Rust unit+property+fuzz diagnostics
- [ ] Conformance suite all backends
- [ ] Round-trip property tests block↔text↔IR
- [ ] fa/en diagnostic catalog parity + jargon guard
- [ ] Full existing suite still green: unit, Rust workspace, conformance, e2e, axe.
- [ ] No assertion weakened to make a flake pass; determinism fixed instead.

## Screenshots / visual evidence

- [ ] Advanced language settings, keyword editor, error+show-me-where fa/en light/dark
- [ ] Commit under `docs/screenshots/v6/` (stage 60: `v6-baseline/`), deterministic capture, animations settled/frozen by test hooks.
- [ ] Read the fa and en screenshots visually; RTL overflow = failure even if tests pass.

## Edge cases to cover in this stage

Check plan §14 register rows touched by this stage; each is tested or
honestly waived in PROGRESS.md with a reason. Headline rows for every
stage: corrupt-file recovery, Esc/focus behaviour, language/theme switch
mid-action, resize to 1024×640, reduced motion, keyboard-only path.

## Risks
- Depth leaks jargon to default UI: guard test + census
- Backend drift: conformance gates, matrix honesty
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

## PROGRESS.md entry template (stage 65)

```markdown
## Stage 65 · Language & stdlib depth (hidden): keywords fa/en, types, packs, plain diagnostics, conformance — ✅ Complete (YYYY-MM-DD)
- Commit: `<sha>` · CI Ubuntu: <run link> · CI Windows: <run link>
- Tests: <real counts from CI> · Screenshots: <paths>
- Measured: canvas % / primary actions / budgets relevant to this stage
- Census diff vs previous stage: <controls, jargon hits, bundle delta>
- Decisions/waivers/known issues: <plain, honest, or 'none'>
```

## Execution order (do in this sequence)

1. **Keywords & identity** — 5 tasks above; commit mid-stage if this group alone is large.
2. **Types & semantics** — 5 tasks above; commit mid-stage if this group alone is large.
3. **Stdlib packs** — 5 tasks above; commit mid-stage if this group alone is large.
4. **Diagnostics** — 5 tasks above; commit mid-stage if this group alone is large.
5. **Conformance** — 5 tasks above; commit mid-stage if this group alone is large.
6. Run the full test layers in plan §20 that this stage touches; fix red CI before anything else.
7. Capture/update screenshots, read fa+en visually, write PROGRESS evidence, push, verify CI green.
8. Start stage 66 automatically.

## Files & areas to inspect first (find actual paths, do not assume)

- `AGENTS.md`, `PROGRESS.md`, previous stage evidence, `DECISIONS.md`.
- UI: the v5 shell/components/tokens/i18n modules named in the audit (stage 60) or current code search.
- Engine: Rust crates (IR, parser, types, codegen, stdlib), Tauri commands, conformance fixtures.
- Tests: unit, Rust, e2e specs, axe scans, screenshot specs, perf/bundle gates in CI workflows.
- Docs: design-system, capability-matrix, perf-budgets, accessibility, export-matrix — update truth in-stage.

## Per-group acceptance detail

### Keywords & identity

- Done means: every checkbox evidenced by a test, screenshot, or measured number in PROGRESS.md.
- fa+en strings parity + jargon guard green for any text touched in this group.
- Census diff for this group: default controls/primary actions/canvas % not regressed.
- Reduced-motion + keyboard + RTL checked for any interactive element touched.
- Waivers, if any, written plainly with reason; silent skips are stage failure.

### Types & semantics

- Done means: every checkbox evidenced by a test, screenshot, or measured number in PROGRESS.md.
- fa+en strings parity + jargon guard green for any text touched in this group.
- Census diff for this group: default controls/primary actions/canvas % not regressed.
- Reduced-motion + keyboard + RTL checked for any interactive element touched.
- Waivers, if any, written plainly with reason; silent skips are stage failure.

### Stdlib packs

- Done means: every checkbox evidenced by a test, screenshot, or measured number in PROGRESS.md.
- fa+en strings parity + jargon guard green for any text touched in this group.
- Census diff for this group: default controls/primary actions/canvas % not regressed.
- Reduced-motion + keyboard + RTL checked for any interactive element touched.
- Waivers, if any, written plainly with reason; silent skips are stage failure.

### Diagnostics

- Done means: every checkbox evidenced by a test, screenshot, or measured number in PROGRESS.md.
- fa+en strings parity + jargon guard green for any text touched in this group.
- Census diff for this group: default controls/primary actions/canvas % not regressed.
- Reduced-motion + keyboard + RTL checked for any interactive element touched.
- Waivers, if any, written plainly with reason; silent skips are stage failure.

### Conformance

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

