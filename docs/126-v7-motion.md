# v7 animation system: gold thread (stage 74)

- **Signature:** thin gold thread draws itself (`transform: scaleX`, 220ms)
  on block snap/flash, Run progress sweep, output top seam, error hairline,
  save dot pulse and rail active pill; panels/tips glide+fade; all new
  keyframes are transform/opacity only and token-timed (`--v7-motion-*`,
  `--v7-thread-duration`, `--v7-ease-spring`).
- **Reduced motion:** OS `prefers-reduced-motion` and in-app toggle collapse
  everything to ≤80ms fades; gold-thread pseudo-elements are switched off
  (`animation: none`) so state is shown as a static gold highlight. Screenshots
  `docs/screenshots/v7/stage74-reduced-{en,fa}.png`; geometry probe green
  mid-transition for theme and language switches.
- **Quality tiers:** `src/v7/quality.ts` — Auto/Full/Light/Minimal preference
  persisted in `syntaxia.studio.v7.quality`; Auto samples frame timing only
  around interactions (never an idle loop); Light drops shadows/backdrop blur,
  Minimal also shortens animations to 120ms and hides the canvas dot grid;
  override selectable in Quick settings and current tier shown in settings and
  Advanced diagnostics (`[data-v7-advanced-quality]`). Uses
  `data-v7-quality` to avoid clashing with the legacy v4 `data-quality` attr.
- **Idle honesty:** no permanent animation loop except the slow empty-state
  breathing (opacity only, stops in reduced motion); hidden windows pause
  animations via existing `data-hidden` CSS.
- **Sound:** v7 ships silent (DECISIONS D-0060); existing off-by-default
  toggle stays, never required to understand state.
- **Catalog test:** `src/v7/catalog.test.ts` locks keyframes, selectors,
  reduced-motion/quality CSS, plus a fast-check panel/tip sequence property
  (80 runs, seed 74). `src/v7/quality.test.ts` (120 runs, seed 74).
