# Stage 25: Visual Polish & Design System Consistency

## Goal
Very clean, professional, tidy, precise: white-and-gold design system applied consistently everywhere.

## Context
Part of Syntaxia v2 (docs/50-v2-expansion-plan.md): much simpler, more
professional, more complete — usable by someone with zero programming
knowledge. Very clean, tidy, precise. Beginner-first, plain language
(EN + FA), expert power hidden behind Advanced, never removed.

## Tasks
- [ ] Audit spacing/typography/color tokens; single source of truth; remove one-off styles.
- [ ] Consistent 8px spacing grid, aligned panels, predictable icon sizes, calm empty states.
- [ ] Light theme perfection first (white-gold); dark theme equally polished, both tested.
- [ ] Micro-interactions: hover, focus, press states on every control; visible focus rings.
- [ ] Screenshot regression tests for main screens in EN/FA, LTR/RTL.
- [ ] App icon, splash, about screen refreshed to match.

## Edge cases & bugs to avoid
- No screen may overflow at 100%-200% scaling or small windows.
- RTL layouts must mirror correctly, not just translate.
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
