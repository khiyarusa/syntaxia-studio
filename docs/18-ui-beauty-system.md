# UI Beauty System — White & Gold, Alive and Cute

## Identity
Syntaxia Studio looks like a magical golden workshop on clean white: warm ivory
backgrounds (#FFFDF7), soft white cards, rich gold accents (#D4A017 / #F2C94C),
deep charcoal text, rounded corners everywhere (16-28px), soft golden shadows,
gentle sparkle particles on celebrations, and a friendly mascot that reacts to
what the user does. It must feel alive: animated gradients, floating block
shadows, springy motion, hover lifts, success confetti in gold.

## Layout
- Left: block palette with colorful categories, search, favorites.
- Center: infinite canvas with dotted grid, zoom, minimap, snap guides.
- Right: live preview (sample code in the user's language), playground output,
  friendly errors with fix buttons.
- Top: language identity (name, logo, color), Build button in gold, share.
- Bottom: status bar with autosave, stage hints, mascot tips.

## Rules
- Every screen understandable by a complete beginner in under 10 seconds.
- No gray enterprise look. White + gold is the brand; dark mode is deep brown-black with gold.
- Motion: 150-300ms springs; respect reduced-motion settings.
- Typography: Inter for English UI, Vazirmatn for Persian, JetBrains Mono for code.
- Full Persian RTL mirroring, Persian numerals toggle, Jalali dates.
- Accessibility: WCAG AA contrast on gold, full keyboard flow, screen-reader labels.
- Empty states are illustrated and encouraging, never blank.
- Celebrations: first run, first build, first publish get golden confetti + mascot dance.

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
