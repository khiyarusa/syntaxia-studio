# Stage 61 — Design system 4.0: spacious calm white-and-gold tokens & components

## Goal

One token-driven design system 4.0: spacious, calm, white-and-gold, professional, fa/en, light/dark.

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

## Tasks — Tokens

- [ ] Colour tokens incl. dark mirrors + 8 block-category colours, colour-blind pairwise check
- [ ] Spacing 4/8/12/16/24/32/48, radius family, 3 elevations, type scale 12–40 as tokens only
- [ ] Contrast unit tests AA (AAA body where feasible); token change breaking contrast fails CI
- [ ] Motion tokens defined here (durations/easings) for stage 63 to consume
- [ ] Delete one-off hex/margin/radius values found in audit; lint/grep guard against new ones

## Tasks — Components

- [ ] Button primary/ghost/quiet/danger, card, panel shell, tray, block+socket+ghost to token spec
- [ ] Intent bar, palette, toast, toggle, segmented, slider, input, select, list row
- [ ] Empty state, skeleton, progress whisper, celebration, error banner, mascot states
- [ ] Each component: fa+en, RTL proof, keyboard, focus ring, plain aria, reduced-motion state
- [ ] Component tests + light/dark screenshots per component family

## Tasks — Spaciousness

- [ ] Panel padding ≥16, card ≥20, home gap ≥24; max 2 font sizes per panel enforced by review+test where feasible
- [ ] No panel scrolls on first open at 1024×640 in default state; split/demote/delete offenders
- [ ] Gold ≤5% of pixels on home/studio screenshots (measured, reported)
- [ ] Icon family unified: one stroke weight, plain label/tooltip everywhere in default UI
- [ ] Density: comfortable default; compact only inside Advanced, targets ≥40px default

## Tasks — Typography fa/en

- [ ] Inter en; Vazirmatn+IBM Plex Sans Arabic fa; JetBrains Mono Advanced-only; offline fonts kept
- [ ] Persian digits + Jalali dates in fa surfaces; line-height ≥1.5 fa body
- [ ] ZWNJ review of fa strings touched; dir=auto on mixed content
- [ ] Font subsetting/display-swap without breaking offline guarantee
- [ ] Type scale applied; no ad-hoc font sizes remain in default UI

## Tasks — Cleanup

- [ ] Remove superseded v3/v4 style files/components proven unreachable
- [ ] Update docs/design-system.md + docs/23 tokens doc to v6 truth
- [ ] DECISIONS.md entries for token/density choices with alternatives
- [ ] Before/after screenshots home+studio fa/en light/dark in PROGRESS
- [ ] Bundle size not regressed; report delta

## Tests (all must pass in CI)

- [ ] Contrast/token unit tests
- [ ] Component tests incl. keyboard + aria labels fa/en
- [ ] axe zero violations home/studio/panels
- [ ] Screenshot matrix updated, diffs explained in PROGRESS
- [ ] Full existing suite still green: unit, Rust workspace, conformance, e2e, axe.
- [ ] No assertion weakened to make a flake pass; determinism fixed instead.

## Screenshots / visual evidence

- [ ] Home+studio+panel+tray fa/en × light/dark × both sizes
- [ ] Component family sheet (internal route or story) light/dark
- [ ] Commit under `docs/screenshots/v6/` (stage 60: `v6-baseline/`), deterministic capture, animations settled/frozen by test hooks.
- [ ] Read the fa and en screenshots visually; RTL overflow = failure even if tests pass.

## Edge cases to cover in this stage

Check plan §14 register rows touched by this stage; each is tested or
honestly waived in PROGRESS.md with a reason. Headline rows for every
stage: corrupt-file recovery, Esc/focus behaviour, language/theme switch
mid-action, resize to 1024×640, reduced motion, keyboard-only path.

## Risks
- Pretty but busier: census diff must show ≤ v5 default controls
- Token sprawl: new token needs a named use, else reuse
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

## PROGRESS.md entry template (stage 61)

```markdown
## Stage 61 · Design system 4.0: spacious calm white-and-gold tokens & components — ✅ Complete (YYYY-MM-DD)
- Commit: `<sha>` · CI Ubuntu: <run link> · CI Windows: <run link>
- Tests: <real counts from CI> · Screenshots: <paths>
- Measured: canvas % / primary actions / budgets relevant to this stage
- Census diff vs previous stage: <controls, jargon hits, bundle delta>
- Decisions/waivers/known issues: <plain, honest, or 'none'>
```

## Execution order (do in this sequence)

1. **Tokens** — 5 tasks above; commit mid-stage if this group alone is large.
2. **Components** — 5 tasks above; commit mid-stage if this group alone is large.
3. **Spaciousness** — 5 tasks above; commit mid-stage if this group alone is large.
4. **Typography fa/en** — 5 tasks above; commit mid-stage if this group alone is large.
5. **Cleanup** — 5 tasks above; commit mid-stage if this group alone is large.
6. Run the full test layers in plan §20 that this stage touches; fix red CI before anything else.
7. Capture/update screenshots, read fa+en visually, write PROGRESS evidence, push, verify CI green.
8. Start stage 62 automatically.

## Files & areas to inspect first (find actual paths, do not assume)

- `AGENTS.md`, `PROGRESS.md`, previous stage evidence, `DECISIONS.md`.
- UI: the v5 shell/components/tokens/i18n modules named in the audit (stage 60) or current code search.
- Engine: Rust crates (IR, parser, types, codegen, stdlib), Tauri commands, conformance fixtures.
- Tests: unit, Rust, e2e specs, axe scans, screenshot specs, perf/bundle gates in CI workflows.
- Docs: design-system, capability-matrix, perf-budgets, accessibility, export-matrix — update truth in-stage.

## Per-group acceptance detail

### Tokens

- Done means: every checkbox evidenced by a test, screenshot, or measured number in PROGRESS.md.
- fa+en strings parity + jargon guard green for any text touched in this group.
- Census diff for this group: default controls/primary actions/canvas % not regressed.
- Reduced-motion + keyboard + RTL checked for any interactive element touched.
- Waivers, if any, written plainly with reason; silent skips are stage failure.

### Components

- Done means: every checkbox evidenced by a test, screenshot, or measured number in PROGRESS.md.
- fa+en strings parity + jargon guard green for any text touched in this group.
- Census diff for this group: default controls/primary actions/canvas % not regressed.
- Reduced-motion + keyboard + RTL checked for any interactive element touched.
- Waivers, if any, written plainly with reason; silent skips are stage failure.

### Spaciousness

- Done means: every checkbox evidenced by a test, screenshot, or measured number in PROGRESS.md.
- fa+en strings parity + jargon guard green for any text touched in this group.
- Census diff for this group: default controls/primary actions/canvas % not regressed.
- Reduced-motion + keyboard + RTL checked for any interactive element touched.
- Waivers, if any, written plainly with reason; silent skips are stage failure.

### Typography fa/en

- Done means: every checkbox evidenced by a test, screenshot, or measured number in PROGRESS.md.
- fa+en strings parity + jargon guard green for any text touched in this group.
- Census diff for this group: default controls/primary actions/canvas % not regressed.
- Reduced-motion + keyboard + RTL checked for any interactive element touched.
- Waivers, if any, written plainly with reason; silent skips are stage failure.

### Cleanup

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

