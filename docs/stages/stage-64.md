# Stage 64 — Block studio depth: tray, clay snap, keyboard drag, sentence preview, guided polish

## Goal

Block studio depth without clutter: tray≤7, clay snap, keyboard drag, live sentence, smarter context.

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

## Tasks — Tray & categories

- [ ] Context tray max 7 blocks; «همهٔ بلوک‌ها» searchable sheet, plain categories بگو/بپرس/یاد بگیر/اگه/تکرار کن/حساب کن/بازی/صدا و تصویر
- [ ] Tray context follows selection/guided step; changes animate, never reshuffle under pointer
- [ ] Block search fa/en plain synonyms, <16ms, keyboard-first
- [ ] Recently/frequently used blocks surface quietly without a new panel
- [ ] Category colours colour-blind checked, labels always text not colour-only

## Tasks — Clay blocks & drag

- [ ] Soft shadow, snap spring+squash, socket glow, neighbours make room transform-only
- [ ] Invalid target gentle shake+tint, plain sentence only on drop attempt
- [ ] Drag ghost transform-only 60fps; 10k-block fixture stays draggable
- [ ] Drop on canvas edge clamps into view; block never lost off-screen
- [ ] Undo/redo for snap/unsnap/delete/move, affected block flashes

## Tasks — Keyboard & a11y blocks

- [ ] Keyboard pick-up/move/drop alternative for every drag, visible focus ring
- [ ] Block aria labels plain fa/en describing what block does
- [ ] Screen-reader announcements on snap/unsnap/delete, polite live region
- [ ] Touch targets ≥40px, pointer capture robust, hover never essential
- [ ] axe + keyboard e2e studio path

## Tasks — Sentence preview & guidance

- [ ] Live plain sentence updates debounced as blocks snap, fa+en grammar honest (no double punctuation)
- [ ] Sentence highlights the part corresponding to selected block
- [ ] Guided steps use real tray/blocks, highlight glides, progress whisper
- [ ] Beginner templates: 3 calm examples, each runnable in one Run
- [ ] Empty canvas = one sentence + one button + air

## Tasks — Block power, hidden

- [ ] Block parameters edited in floating inspector, one panel, plain labels
- [ ] Duplicate/group/comment blocks via palette/context, not new chrome
- [ ] Block↔text duality preview in Advanced, round-trip tested
- [ ] Invalid nesting prevented by socket shapes + plain explanation
- [ ] Autosave on every structural change, journal protocol intact

## Tests (all must pass in CI)

- [ ] Drag/snap/unsnap/delete/undo e2e fa/en
- [ ] Keyboard-drag e2e + axe studio
- [ ] Sentence preview unit tests fa/en edge punctuation
- [ ] 10k-block perf fixture drag frame budget
- [ ] Full existing suite still green: unit, Rust workspace, conformance, e2e, axe.
- [ ] No assertion weakened to make a flake pass; determinism fixed instead.

## Screenshots / visual evidence

- [ ] Studio tray, sheet, inspector, sentence preview, guided drag — fa/en light/dark
- [ ] Commit under `docs/screenshots/v6/` (stage 60: `v6-baseline/`), deterministic capture, animations settled/frozen by test hooks.
- [ ] Read the fa and en screenshots visually; RTL overflow = failure even if tests pass.

## Edge cases to cover in this stage

Check plan §14 register rows touched by this stage; each is tested or
honestly waived in PROGRESS.md with a reason. Headline rows for every
stage: corrupt-file recovery, Esc/focus behaviour, language/theme switch
mid-action, resize to 1024×640, reduced motion, keyboard-only path.

## Risks
- Tray intelligence surprises user: context changes must be predictable
- Block power creep onto canvas: inspector/palette only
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

## PROGRESS.md entry template (stage 64)

```markdown
## Stage 64 · Block studio depth: tray, clay snap, keyboard drag, sentence preview, guided polish — ✅ Complete (YYYY-MM-DD)
- Commit: `<sha>` · CI Ubuntu: <run link> · CI Windows: <run link>
- Tests: <real counts from CI> · Screenshots: <paths>
- Measured: canvas % / primary actions / budgets relevant to this stage
- Census diff vs previous stage: <controls, jargon hits, bundle delta>
- Decisions/waivers/known issues: <plain, honest, or 'none'>
```

## Execution order (do in this sequence)

1. **Tray & categories** — 5 tasks above; commit mid-stage if this group alone is large.
2. **Clay blocks & drag** — 5 tasks above; commit mid-stage if this group alone is large.
3. **Keyboard & a11y blocks** — 5 tasks above; commit mid-stage if this group alone is large.
4. **Sentence preview & guidance** — 5 tasks above; commit mid-stage if this group alone is large.
5. **Block power, hidden** — 5 tasks above; commit mid-stage if this group alone is large.
6. Run the full test layers in plan §20 that this stage touches; fix red CI before anything else.
7. Capture/update screenshots, read fa+en visually, write PROGRESS evidence, push, verify CI green.
8. Start stage 65 automatically.

## Files & areas to inspect first (find actual paths, do not assume)

- `AGENTS.md`, `PROGRESS.md`, previous stage evidence, `DECISIONS.md`.
- UI: the v5 shell/components/tokens/i18n modules named in the audit (stage 60) or current code search.
- Engine: Rust crates (IR, parser, types, codegen, stdlib), Tauri commands, conformance fixtures.
- Tests: unit, Rust, e2e specs, axe scans, screenshot specs, perf/bundle gates in CI workflows.
- Docs: design-system, capability-matrix, perf-budgets, accessibility, export-matrix — update truth in-stage.

## Per-group acceptance detail

### Tray & categories

- Done means: every checkbox evidenced by a test, screenshot, or measured number in PROGRESS.md.
- fa+en strings parity + jargon guard green for any text touched in this group.
- Census diff for this group: default controls/primary actions/canvas % not regressed.
- Reduced-motion + keyboard + RTL checked for any interactive element touched.
- Waivers, if any, written plainly with reason; silent skips are stage failure.

### Clay blocks & drag

- Done means: every checkbox evidenced by a test, screenshot, or measured number in PROGRESS.md.
- fa+en strings parity + jargon guard green for any text touched in this group.
- Census diff for this group: default controls/primary actions/canvas % not regressed.
- Reduced-motion + keyboard + RTL checked for any interactive element touched.
- Waivers, if any, written plainly with reason; silent skips are stage failure.

### Keyboard & a11y blocks

- Done means: every checkbox evidenced by a test, screenshot, or measured number in PROGRESS.md.
- fa+en strings parity + jargon guard green for any text touched in this group.
- Census diff for this group: default controls/primary actions/canvas % not regressed.
- Reduced-motion + keyboard + RTL checked for any interactive element touched.
- Waivers, if any, written plainly with reason; silent skips are stage failure.

### Sentence preview & guidance

- Done means: every checkbox evidenced by a test, screenshot, or measured number in PROGRESS.md.
- fa+en strings parity + jargon guard green for any text touched in this group.
- Census diff for this group: default controls/primary actions/canvas % not regressed.
- Reduced-motion + keyboard + RTL checked for any interactive element touched.
- Waivers, if any, written plainly with reason; silent skips are stage failure.

### Block power, hidden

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

