# Syntaxia Studio v2 Expansion Plan (Stages 20-29)

## Mission
v1 proved Syntaxia can design a real programming language with blocks.
v2 makes it **much simpler, more professional, and more complete** — so
someone with zero programming knowledge (in the owner's words, even a very
low IQ) can open the app and easily build and run their own language.
Very clean, very professional, very tidy, very precise
(«خیلی تمیز، خیلی حرفه‌ای، خیلی مرتب و دقیق»).

## Principles
1. Beginner first: plain language everywhere, jargon only behind Advanced.
2. Hide, don't delete: expert power stays, default view stays simple.
3. Forgiving: undo everything, fix-it buttons, never lose work, never blame.
4. Tidy & precise: one design system (white-and-gold), consistent spacing,
   aligned panels, calm screens.
5. Complete: close real feature gaps with simple blocks + friendly stdlib.
6. Offline, no account, Windows 10/11; English + full Persian RTL.

## Stages
- Stage 20: Deep Audit & Simplification Inventory — docs/stages/stage-20.md
- Stage 21: Zero-Knowledge Onboarding & Plain Language — docs/stages/stage-21.md
- Stage 22: Scratch-True Block Feel — docs/stages/stage-22.md
- Stage 23: Guided Creation Flows & Templates — docs/stages/stage-23.md
- Stage 24: Human Error Messages & Fix-It Buttons — docs/stages/stage-24.md
- Stage 25: Visual Polish & Design System Consistency — docs/stages/stage-25.md
- Stage 26: Completeness: Language Features & Standard Library — docs/stages/stage-26.md
- Stage 27: Tutorials, Quests & Examples Gallery — docs/stages/stage-27.md
- Stage 28: Accessibility & Persian/English i18n Deep — docs/stages/stage-28.md
- Stage 29: Release 2.0 — docs/stages/stage-29.md

## Continuous autonomous mode
- Build stages 20 -> 29 in order; never merge, skip, or rush a stage.
- Proceed automatically when quality gates and CI are green.
- Commit and push after each stage; update PROGRESS.md each stage.
- Stop only on: real blockers, needed secrets/accounts, irreversible
  choices, direction changes, or completion of stage 29.
- Heavy builds/tests run on GitHub Actions (the dev box has 2 GB RAM);
  keep local builds light.
- Milestone summary in PROGRESS.md every 5 stages.
- Never wait for approval to commit/push within this plan.

## Quality gates (every stage)
- Existing tests pass; new behavior has tests.
- CI green on the pushed commit before starting the next stage.
- No raw technical error text reachable in beginner UI.
- EN + FA strings complete; RTL checked.
- v1 projects still open and run (backward compatibility).
