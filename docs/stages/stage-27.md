# Stage 27: Tutorials, Quests & Examples Gallery

## Goal
Learn by doing: short quests that teach by building, inside the app.

## Context
Part of Syntaxia v2 (docs/50-v2-expansion-plan.md): much simpler, more
professional, more complete — usable by someone with zero programming
knowledge. Very clean, tidy, precise. Beginner-first, plain language
(EN + FA), expert power hidden behind Advanced, never removed.

## Tasks
- [ ] Interactive quests (10+): each 3-7 minutes, step highlighting, checks the user's actual blocks, celebrates completion.
- [ ] Examples gallery: runnable mini-languages/programs, one click to open and remix.
- [ ] Progress saved locally; no account needed; quests skippable.
- [ ] All quest text plain EN+FA; reading level kept very simple.
- [ ] 'I'm stuck' hint button per step with graduated hints.

## Edge cases & bugs to avoid
- Quests must work offline.
- Never punish wrong attempts; hints only.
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
