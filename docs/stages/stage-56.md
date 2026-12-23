# Stage 56 — Design system 3.0: calm white/gold, clay blocks

Goal: Lively, tidy, one system.

Read first: `docs/100-v5-fix-plan.md` (rules are non-negotiable) and `docs/101-auto-continue-v5.md`.

## Tasks

- [ ] Tokens: spacing 4/8/12/16/24, one radius family, gold accent <=5% pixels, max 2 font sizes/panel; lint:tokens enforces.
- [ ] fa type: Vazirmatn; en: Inter; code: JetBrains Mono (Advanced only). Line-height/contrast WCAG AA both themes.
- [ ] Clay blocks: soft shadow, snap/squash 150-250ms ease-out, prefers-reduced-motion honored, sound off default.
- [ ] Dark theme calm (not pure black), gold stays accent; density comfortable only (remove density options from default UI).
- [ ] Delete orphaned v3/v4 styles/components; bundle size not increased.

## Acceptance (all required)

- Visual tests/screenshots fa/en light/dark committed; contrast checks pass.
- No hard-coded colors/spacing outside tokens (lint green).
- CI green.
- Commit + push to `main`, CI green (Windows + Ubuntu), PROGRESS.md updated with evidence (commit SHA, test counts, screenshot paths). Agent claim alone is never evidence.
- Think briefly, small steps. Stuck >30 min on one bug: note it in PROGRESS.md, move on, return later.
