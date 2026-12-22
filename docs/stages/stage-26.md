# Stage 26: Completeness: Language Features & Standard Library

## Goal
Close feature gaps so real programs are possible without workarounds, still via simple blocks.

## Context
Part of Syntaxia v2 (docs/50-v2-expansion-plan.md): much simpler, more
professional, more complete — usable by someone with zero programming
knowledge. Very clean, tidy, precise. Beginner-first, plain language
(EN + FA), expert power hidden behind Advanced, never removed.

## Tasks
- [ ] Add missing blocks/features found in stage 20 audit: e.g. lists/maps, string tools, file read/write, dates, randomness, error handling blocks.
- [ ] Friendly standard library packs (math, text, lists, files, time) with plain-language docs and examples per function.
- [ ] Type hints remain optional; gradual typing never blocks a beginner.
- [ ] Conformance tests: example programs per feature in interpreter + native + WASM targets.
- [ ] Performance sanity: no regression >10% on benchmark suite.

## Edge cases & bugs to avoid
- Every new block needs plain name, tooltip, example.
- Backward compatible: v1 projects open unchanged.
- Autosave must never corrupt a project; keep a backup copy.
- App must stay responsive on modest Windows hardware.
- All new UI text in both English and Persian; RTL layout verified.

## Acceptance criteria
- Every task above done and demonstrable in the running app.
- A zero-knowledge user can complete the stage's main flow unaided.
- Tests added/updated; full suite passes; CI green.

## Quality gates
- Commit + push at stage end; update PROGRESS.md with what shipped,
  test evidence, and any known limits.
- Heavy builds on GitHub Actions only (2 GB box).
- Proceed to the next stage automatically when gates are green;
  stop only on real blockers/secrets/irreversible choices.
