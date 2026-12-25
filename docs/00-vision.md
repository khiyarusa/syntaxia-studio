# Vision

Vision: the hardest craft in software, designing a programming language, made cute and simple without becoming weak. Principles: real power, childishly simple menus, beautiful UI, honest benchmarks, Persian-first-class, open source.

## Rules
- Keep it simple for beginners and powerful for experts; never trade one for the other.
- Test everything; update docs and examples in the same stage.
- Persian and English are both first-class.

## Deep requirements
- Beginner path and expert path on the same screen; expert details behind
  friendly expanders, never hidden functionality.
- Every action autosaves; undo/redo everywhere; crash recovery restores the
  exact canvas, selection and playground state.
- All user-facing text in English and Persian, RTL-verified, with correct fonts.
- Errors are friendly, specific and actionable: what happened, why, one-click fix.
- Performance budgets are enforced in CI; regressions block the stage.
- Telemetry is opt-in only, anonymous, and documented in plain language.
- Examples are runnable and tested; documentation is generated from the same
  source of truth as the product behavior.

## Edge cases to handle explicitly
- Invalid or conflicting user choices (duplicate keywords, impossible types,
  cyclic definitions) with guided repair, never a dead end.
- Huge projects: thousands of blocks, deep nesting, long files; virtualization
  and incremental work keep the UI at 60fps.
- Offline use, interrupted builds, failed updates, corrupted project files:
  recover gracefully, explain in plain language, lose nothing.
- Unicode and Persian identifiers, mixed RTL/LTR code, emoji in strings,
  right-to-left comments.
- Security: untrusted languages/packages run sandboxed with permission prompts.

## Acceptance evidence
- Automated tests plus a recorded manual walkthrough on Windows 10 and 11.
- Screenshots of key screens in English and Persian attached to PROGRESS.md.
- Benchmark numbers where performance is claimed; no unverified claims.


## v6 documents (stages 60–69)

- [110-v6-mega-plan.md](110-v6-mega-plan.md)
- [111-auto-continue-v6.md](111-auto-continue-v6.md)
- [112-v6-audit.md](112-v6-audit.md)
- [113-v6-acceptance.md](113-v6-acceptance.md)
- [114-v6-perf.md](114-v6-perf.md)

## v7 documents (stages 70–79)

- [120-v7-mega-plan.md](120-v7-mega-plan.md)
- [121-auto-continue-v7.md](121-auto-continue-v7.md)
- [122-v7-audit.md](122-v7-audit.md)
- [123-v7-acceptance.md](123-v7-acceptance.md)
- [124-v7-shell.md](124-v7-shell.md)
- [125-v7-canvas.md](125-v7-canvas.md)
- [126-v7-motion.md](126-v7-motion.md)
- [127-v7-compiler.md](127-v7-compiler.md)
