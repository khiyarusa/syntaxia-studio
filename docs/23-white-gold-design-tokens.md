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
