# Stage 71 — Design system 5.0: white-gold evolved

Plan: §4 (identity), §6.1 (motion tokens), §8.3 (text primitives),
§12 (a11y/i18n). Skills: stage-runner, cute-ux-guardian,
accessibility-checker, i18n-rtl-checker, architecture-guardian.
Tools: token lint (`npm run lint:tokens`), Playwright screenshots,
axe, contrast checker script.

## Goal

Evolve the white-gold identity and build the safe primitives the
shell (72) and animation (74) stages stand on. No screen redesign
yet beyond proving primitives on real components.

## Contracts

- Token set `requires:` every colour/space/radius/motion value used
  by components exists as a token; `ensures:` token lint fails on
  hard-coded values in new/changed files.
- Text primitives `requires:` any fa/en string; `ensures:` no
  vertical-column signature at any container width ≥ floor,
  ellipsis only with full text available on hover/focus/aria.
- Theme switch `requires:` light/dark token pairs complete;
  `ensures:` AA contrast for text pairs in both themes, checked
  by script, not by eye.

## Tasks

- [ ] Tokens 5.0: paper/gold/ink/semantic colours (§4.1), spacing,
      radius, shadow, type scale (§4.2), motion durations/easing
      (§6.1), bar sizes (top ≤44px, rail ≤56px), panel floors.
      Update `docs/23-white-gold-design-tokens.md` or supersede it
      with a 5.0 section; keep history readable.
- [ ] Dark theme "night workshop" tokens, contrast-verified.
- [ ] Typography rules wired: fa line-height, font stacks,
      `font-display: swap`, metric fallbacks; verify font payload
      vs stage-70 baseline (subset if grown).
- [ ] **Text-layout primitives** (§8.3): `Label`, `ButtonLabel`,
      `TipText`, `PanelTitle`, `BodyText` (names may follow house
      style) with safe wrapping defaults, `ch`-based min floors,
      bidi isolation helpers (`<bdi>`, `dir="auto"` for user
      names/keywords/handles).
- [ ] **CSS lint bans**: `word-break: break-all`,
      `overflow-wrap: anywhere`, `writing-mode: vertical*` outside
      allowlist; physical left/right in new CSS needs justification
      comment; layout-property animation ban (§6.1) with allowlist.
      Wire into CI via existing lint path.
- [ ] Core components on primitives: button (primary/quiet/danger),
      icon button with tooltip + aria-label, input, select, toggle,
      panel shell, tip bubble, toast/whisper pill, focus ring.
      Each: fa/en, RTL/LTR, light/dark, 200% text, keyboard focus
      visible, target ≥40px on beginner surface.
- [ ] Icon set audit: one stroke weight/grid (§4.3), directional
      icons marked mirror/no-mirror, no emoji icons.
- [ ] Canvas background treatment (dot grid / graph) as tokenised
      component with high-contrast/reduced-motion behaviour.
- [ ] "Not a copy" check (§4.6) on primitives: side-by-side
      screenshot note in PROGRESS, honest wording.

## Tests

- [ ] Contrast script over all text token pairs, both themes, CI.
- [ ] Component screenshot matrix: fa/en × light/dark × 100%/200%
      text, incl. longest catalogue strings in narrowest allowed
      containers — §8.4 geometry assertions green.
- [ ] Property tests (fast-check): random catalogue + generated
      long fa/en strings in primitives at random widths ≥ floor →
      never vertical-column signature, never viewport overflow.
- [ ] Axe on component gallery page: zero critical/serious.
- [ ] Token lint + CSS bans fail on a deliberately bad fixture
      (proving the lint bites), fixture not shipped.

## Evidence for PROGRESS

Token/component inventory, contrast table, screenshot paths,
geometry/property test counts from CI, font payload vs baseline,
lint rules added. Pushed + CI green + evidence = done.
