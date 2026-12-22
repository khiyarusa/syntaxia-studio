# Stage 23: Guided Creation Flows & Templates

## Goal
A beginner builds a working language in under 5 minutes by answering friendly questions / picking a template.

## Context
Part of Syntaxia v2 (docs/50-v2-expansion-plan.md): much simpler, more
professional, more complete — usable by someone with zero programming
knowledge. Very clean, tidy, precise. Beginner-first, plain language
(EN + FA), expert power hidden behind Advanced, never removed.

## Tasks
- [ ] Template gallery: calculator language, chat-bot language, game-script language, Persian-keyword language, kids' first language; each runs immediately.
- [ ] Guided wizard: name your language -> pick what it does -> pick words for print/if/loop -> test it live -> done. Every step previewable and reversible.
- [ ] One-click 'Try it' playground preloaded with examples in the new language.
- [ ] Templates are real editable projects, not demos; all blocks visible and changeable.
- [ ] Share/export a template as a single file; import by drag-and-drop.

## Edge cases & bugs to avoid
- Wizard answers must always produce a valid, runnable language.
- No template may require internet or accounts.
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
