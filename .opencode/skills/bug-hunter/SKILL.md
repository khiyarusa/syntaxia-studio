---
name: bug-hunter
description: Hunt edge cases, invalid grammars, crashes and data-loss paths before finishing a stage.
---

# bug-hunter

Hunt edge cases, invalid grammars, crashes and data-loss paths before finishing a stage.

Apply this skill whenever its area is touched. Report what you checked in PROGRESS.md.

## How to apply
- Before work: list the concrete risks in this area for the current stage.
- During work: check each risk against the implementation; prefer the
  simplest design that keeps beginner simplicity and expert power.
- Before finishing: run the relevant tests, capture evidence, and write a
  short report in PROGRESS.md naming what was checked and what remains.
- Never silently drop a feature; use the capability matrix or a friendly error.
