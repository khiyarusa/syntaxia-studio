# Stage 69 — Release 6.0.0: version, changelog, installers, release notes, README

## Goal

Ship Release 6.0.0 truthfully: version, changelog, installers, notes, README, final evidence.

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

## Tasks — Version & changelog

- [ ] Version 6.0.0 everywhere (package, Tauri, Cargo) consistent, tested
- [ ] CHANGELOG plain fa/en leading with calm/alive/light/deep, honest known issues
- [ ] Capability matrix + perf + acceptance docs final v6 truth
- [ ] DECISIONS complete for v6 choices; no orphan TODO claims
- [ ] Tag v6.0.0 pushed only on green release commit

## Tasks — Installers & release

- [ ] Installers via CI Windows (+Ubuntu/macOS only if pipeline truly supports)
- [ ] Unsigned labelled honestly if signing secrets absent; blocker recorded, never faked
- [ ] GitHub Release 6.0.0 plain fa/en notes + v6 screenshots + measured highlights
- [ ] Clean-install first-launch guided path verified via CI/release checklist
- [ ] Artifact sizes recorded; download links verified live

## Tasks — README & docs

- [ ] README/README.fa rewritten around 3 choices/3 minutes/alive-light-deep + v6 screenshots
- [ ] Remove stale clutter screenshots/claims; links all live-checked
- [ ] Docs index updated: 110 plan, 111 protocol, 112 audit, 113 acceptance
- [ ] Example languages/gallery seeds verified runnable
- [ ] Support/known-issues plain fa/en

## Tasks — Final verification

- [ ] CI green Windows+Ubuntu on release commit, run links in PROGRESS
- [ ] Acceptance §12 re-run on release build, results table final
- [ ] Old-project upgrade path v5→v6 lossless verified
- [ ] Rollback note: previous release remains available, projects compatible
- [ ] Final PROGRESS entry: SHA, CI, test counts, screenshots, budgets, blockers

## Tasks — Close-out

- [ ] Milestone summary stages 60–69 in PROGRESS
- [ ] Candidate v7 list from audit leftovers, clearly not built
- [ ] Watch/supervision notified via PROGRESS truth, no inflated claim
- [ ] Repo tidy: no stray branches/artifacts/secrets, .gitignore honest
- [ ] Stop: Release 6.0.0 done or owner-only blocker recorded + pushed

## Tests (all must pass in CI)

- [ ] Release commit full CI green Windows+Ubuntu
- [ ] Version consistency test
- [ ] README link/screenshot existence check
- [ ] Full existing suite still green: unit, Rust workspace, conformance, e2e, axe.
- [ ] No assertion weakened to make a flake pass; determinism fixed instead.

## Screenshots / visual evidence

- [ ] Release screenshots = final v6 matrix highlights fa/en light/dark
- [ ] Commit under `docs/screenshots/v6/` (stage 60: `v6-baseline/`), deterministic capture, animations settled/frozen by test hooks.
- [ ] Read the fa and en screenshots visually; RTL overflow = failure even if tests pass.

## Edge cases to cover in this stage

Check plan §14 register rows touched by this stage; each is tested or
honestly waived in PROGRESS.md with a reason. Headline rows for every
stage: corrupt-file recovery, Esc/focus behaviour, language/theme switch
mid-action, resize to 1024×640, reduced motion, keyboard-only path.

## Risks
- Signing blocker faked or hidden: honesty rule
- Tagging red commit: tag only after green evidence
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

## PROGRESS.md entry template (stage 69)

```markdown
## Stage 69 · Release 6.0.0: version, changelog, installers, release notes, README — ✅ Complete (YYYY-MM-DD)
- Commit: `<sha>` · CI Ubuntu: <run link> · CI Windows: <run link>
- Tests: <real counts from CI> · Screenshots: <paths>
- Measured: canvas % / primary actions / budgets relevant to this stage
- Census diff vs previous stage: <controls, jargon hits, bundle delta>
- Decisions/waivers/known issues: <plain, honest, or 'none'>
```

## Execution order (do in this sequence)

1. **Version & changelog** — 5 tasks above; commit mid-stage if this group alone is large.
2. **Installers & release** — 5 tasks above; commit mid-stage if this group alone is large.
3. **README & docs** — 5 tasks above; commit mid-stage if this group alone is large.
4. **Final verification** — 5 tasks above; commit mid-stage if this group alone is large.
5. **Close-out** — 5 tasks above; commit mid-stage if this group alone is large.
6. Run the full test layers in plan §20 that this stage touches; fix red CI before anything else.
7. Capture/update screenshots, read fa+en visually, write PROGRESS evidence, push, verify CI green.
8. Stop: Release 6.0.0 complete or owner-only blocker recorded and pushed.

## Files & areas to inspect first (find actual paths, do not assume)

- `AGENTS.md`, `PROGRESS.md`, previous stage evidence, `DECISIONS.md`.
- UI: the v5 shell/components/tokens/i18n modules named in the audit (stage 60) or current code search.
- Engine: Rust crates (IR, parser, types, codegen, stdlib), Tauri commands, conformance fixtures.
- Tests: unit, Rust, e2e specs, axe scans, screenshot specs, perf/bundle gates in CI workflows.
- Docs: design-system, capability-matrix, perf-budgets, accessibility, export-matrix — update truth in-stage.

## Per-group acceptance detail

### Version & changelog

- Done means: every checkbox evidenced by a test, screenshot, or measured number in PROGRESS.md.
- fa+en strings parity + jargon guard green for any text touched in this group.
- Census diff for this group: default controls/primary actions/canvas % not regressed.
- Reduced-motion + keyboard + RTL checked for any interactive element touched.
- Waivers, if any, written plainly with reason; silent skips are stage failure.

### Installers & release

- Done means: every checkbox evidenced by a test, screenshot, or measured number in PROGRESS.md.
- fa+en strings parity + jargon guard green for any text touched in this group.
- Census diff for this group: default controls/primary actions/canvas % not regressed.
- Reduced-motion + keyboard + RTL checked for any interactive element touched.
- Waivers, if any, written plainly with reason; silent skips are stage failure.

### README & docs

- Done means: every checkbox evidenced by a test, screenshot, or measured number in PROGRESS.md.
- fa+en strings parity + jargon guard green for any text touched in this group.
- Census diff for this group: default controls/primary actions/canvas % not regressed.
- Reduced-motion + keyboard + RTL checked for any interactive element touched.
- Waivers, if any, written plainly with reason; silent skips are stage failure.

### Final verification

- Done means: every checkbox evidenced by a test, screenshot, or measured number in PROGRESS.md.
- fa+en strings parity + jargon guard green for any text touched in this group.
- Census diff for this group: default controls/primary actions/canvas % not regressed.
- Reduced-motion + keyboard + RTL checked for any interactive element touched.
- Waivers, if any, written plainly with reason; silent skips are stage failure.

### Close-out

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

