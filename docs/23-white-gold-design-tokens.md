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
