# White & Gold Design Tokens

Colors: ivory #FFFDF7, white #FFFFFF, gold #D4A017, bright gold #F2C94C,
soft gold tint #FBF3D9, charcoal #2B2620, success #2E9E5B, danger #D64545.
Radius: cards 20px, buttons 999px, blocks 14px with puzzle-notch silhouettes.
Shadows: warm golden, layered, never gray-black. Motion: spring 220ms.
Mascot: a small golden fox made of syntax symbols; reacts, celebrates, hints.
Block categories each get a jewel color that harmonizes with gold.
Dark mode: deep espresso #171310 surfaces, gold stays gold.

## Layout scale (Stage 25)

- Spacing: 8px grid tokens (8/16/24/32/40/48/56/64px; 4px half-step only for
  icon/label pairs).
- Typography: shared rem scale 0.75 → 2rem plus hero display clamp; all app.css
  font sizes reference tokens.
- Icons: 14/16/18/22/30px only, typed in `src/design/tokens.ts`.
- Focus: 3px solid focus token with 2px offset on every interactive control.

## v6 Stage 61 — Design System 4.0 tokens (canonical scale)

Canonical scale now lives in `src/styles/tokens.css` under `.v5-app` and is
mirrored in `src/design/tokens.ts`:

- **Spacing:** 4/8/12/16/24/32/48 (`--space-half`, `-1`, `-1-5`, `-2`, `-3`,
  `-4`, `-5`); no other spacing values allowed by token lint.
- **Radius:** 12/16/20/28 + 999 pill (`--radius-small`, `-input`, `-card`,
  `-block`, `-card-lg`, `-button`).
- **Elevation:** `--shadow-rest`, `--shadow-panel`, `--shadow-drag` (three
  only) with warm light theme and border+glow dark mirrors.
- **Type:** 12/14/16/20/28/40 (`--text-xs`…`--text-3xl`, `--text-display`).
- **Colour additions:** `--color-surface-sunken`, `--color-ink-soft`,
  `--color-ink-faint`, `--color-gold*`, `--color-warning*`, success/danger
  fills, dark mirrors, and 8 block category colours (`--color-block-say`,
  `-ask`, `-remember`, `-if`, `-repeat`, `-math`, `-game`, `-comment`).
- **Motion:** `--motion-micro` 120 ms, `--motion-standard` 200 ms,
  `--motion-expressive` 320 ms, `--motion-spring` (overshoot for snap),
  `--motion-spring-soft`.
- Legacy v4 tokens remain at `:root` for the lazily reachable expert surface;
  v6 surfaces never read the legacy v3 values directly.

## v7 Stage 71 — Design System 5.0 (white-gold evolved, night workshop)

Additive on top of 4.0 (legacy v4 values stay untouched). Tokens live in
`src/styles/tokens.css` under `.v5-app` + `:root[data-theme='dark'] .v5-app`
and are verified by `scripts/v7_contrast.mjs`.

- **Paper / gold / ink:** `--v7-paper #FFFCF5`, `--v7-paper-raised #FFFFFF`,
  `--v7-gold-wash #FDF4DC`, `--v7-gold-deep #6B4E00` (text/action on paper),
  `--v7-ink #221D15`, `--v7-ink-muted #5A5044`; semantic `--v7-error #8F2F2F`,
  `--v7-success #1D5F37`, `--v7-warning #7A4A00`.
- **Night workshop (dark, first-class):** `--v7-night-bg #17130F`,
  `--v7-night-surface #221C15`, `--v7-night-raised #2C241B`,
  `--v7-night-text #F5EBDA`, `--v7-night-muted #CBBCA4`,
  `--v7-night-gold #F2C94C`; aliases `--v7-bg/surface/wash/gold/text/muted/
  border/focus` switch under `[data-theme='dark']`.
- **Slim bar sizes:** `--v7-bar-top: 44px`, `--v7-bar-rail: 56px`,
  small-window rail `--v7-bar-rail-small: 52px`, beginner target floor
  `--v7-target-min: 40px`.
- **Panel/tip floors:** `--v7-panel-min: 22rem`, `--v7-tip-max: 24rem`.
- **Motion 5.0:** `--v7-motion-micro 140ms`, `--v7-motion-standard 220ms`,
  `--v7-motion-panel 240ms`, `--v7-motion-celebrate 600ms`,
  `--v7-ease-spring`, `--v7-thread-duration 220ms` (gold-thread draw).
- **Canvas background:** `--v7-canvas-dot` / `--v7-canvas-dot-strong` pale
  gold dots, removed under high contrast and reduced motion.
- **Contrast (checked by script, 16 pairs):** light text 16.34:1, muted 7.69:1,
  gold action 7.55:1; dark text 15.64:1, muted 9.92:1, gold 11.65:1 — all AA.
- **What is unchanged:** font families/weights (Vazirmatn, IBM Plex Sans
  Arabic, Inter, JetBrains Mono) and payload; type scale 12/14/16/20/28/40;
  radius family; 8 colour-blind-checked block colours.
