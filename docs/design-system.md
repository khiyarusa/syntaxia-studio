# Design System — White & Gold, Alive and Cute

Stage 01 turns the docs/18 vision into reusable tokens, shell layout and
components. Every UI element in the app follows these rules; new components
should reuse them rather than inventing one-off styles.

## Brand identity

- **White & gold workshop**: warm ivory `#FFFDF7` background with soft golden
  radial glows, white cards, rich gold `#D4A017` / bright gold `#F2C94C`
  accents, deep charcoal `#2B2620` text, warm layered shadows (never gray-black).
- **Cute mascot**: a small golden fox made of syntax symbols (`{ } ;`) with
  four moods: `idle`, `happy`, `thinking` (live validation errors) and `dance`
  (first-language celebration). The mascot reacts to what the user does and
  gives contextual tips in a speech bubble.
- **Alive motion**: 150–300 ms springs (`--motion-spring: 220ms
  cubic-bezier(0.34, 1.56, 0.64, 1)`), hover lifts, floating mascot, blinking
  eyes, sparkle pulses and a 1.65 s golden confetti burst. Everything stops
  under `prefers-reduced-motion: reduce`.

### Color tokens and WCAG AA

Decorative brand gold fails text contrast (`#D4A017` on white ≈ 2.4:1), so:

- Use `--color-accent` (`#6B4E00` light, `#F2C94C` dark) for gold **text**.
- Primary buttons use bright gold with charcoal text (≈ 9.5:1).
- Success `#1E6B3D` / danger `#B83232` are text inks (≈ 6.5:1 / 5.9:1);
  brighter `--success`/`--danger` are fills/icons with appropriate contrast.
- Dark mode is deep espresso (`#171310` background, `#221D18` surface,
  `#2C251F` raised) with cream text `#F5EBDA`; gold stays gold.

`src/design/tokens.ts` and `src/styles/tokens.css` are kept in sync by a test;
every semantic text pair is checked for ≥ 4.5:1 in `src/design/tokens.test.ts`.
Playwright also runs axe (WCAG 2 A/AA) in English, Persian and dark mode.

## Typography

- English UI: **Inter**; Persian UI: **Vazirmatn** with **IBM Plex Sans
  Arabic** fallback; code and JSON: **JetBrains Mono**.
- All fonts are bundled offline via `@fontsource`; no network requests.
- `html[lang="fa"]` switches `dir="rtl"`, the UI font stack and looser line
  height. Layout uses logical properties (`inset-inline`, `margin-inline`,
  `border-inline-end`, `text-align: start`) so every screen mirrors cleanly.
- Inputs carry per-field direction: English words `dir="ltr"`, Persian words
  `dir="rtl"`, taglines and names `dir="auto"`, code blocks stay `dir="ltr"`
  with isolated keyword spans.

## Layout

- **Top bar**: mascot logo + brand, undo/redo, autosave status, environment
  pill (Windows app / browser preview), display settings, shortcuts help and
  English/فارسی toggle.
- **Editor shell (three panes on desktop)**:
  1. **Palette sidebar** — jewel-colored word categories (Basics, Logic,
     Loops, Functions, Values) harmonising with gold; full-text search across
     role names, category names and EN/FA spellings; pinned favorites (stored
     in `syntaxia.studio.palette.favorites`); choosing a category filters the
     word list; clicking a search result focuses that word's input.
  2. **Dotted canvas** — warm dotted-grid backdrop around the Language
     Identity card (name, bilingual taglines, code-word language, 9 words).
     Canvas zoom/minimap/snap guides are planned with the Stage 02 canvas
     rather than shown as fake controls.
  3. **Right rail** — mascot tip, live sample program generated from the user's
     own words, Checks panel with one-click fixes, and the expert IR expander.
- **Status bar**: stage hint, localized date (Jalali for Persian), Roman/Persian
  numeral-aware IR version.
- **Welcome screen**: mascot greeting, stage badge, starter picker cards with
  jewel accents, feature chips and sample words.

## Components

| Component | Tokens/behaviour | Accessibility |
| --- | --- | --- |
| Buttons (`btn-primary`, `btn-secondary`, `btn-fix`, `btn-icon-text`, `btn-small`) | Pill radius, spring lift, disabled opacity | Real `<button>`, visible focus ring, min 36–44px height |
| Cards | 20–28px radius, soft/warm shadow, white/espresso surface | Landmarks/headings |
| Segmented controls | Pill track, gold-tinted, selected raised | Native radios inside labels, focus-within ring |
| Inputs | 44px height, rounded 12–14px, gold focus ring | Visible/sr-only labels, `aria-invalid`, `aria-describedby`, inline errors |
| Chips & badges | Jewel tint backgrounds, pill shape | Decorative chips have text alternatives |
| Banners | Recovery (gold tint), save error (danger tint), info | `role="status"` / `role="alert"` |
| Dialogs (`ConfirmDialog`, `Modal`, preferences, shortcuts) | Spring pop-in, warm float shadow | `role="dialog"`, `aria-modal`, labelled title, initial focus, Tab trap, Escape/backdrop close, focus restore |
| Switch | Accessible checkbox + animated track/thumb (RTL-aware inset) | Focus ring on track, label wraps input |
| Shortcut keys `<kbd>` | JetBrains Mono, tactile bottom border | Semantic `<dl>` |
| Confetti | 28 fixed-overlay gold/cream/rose pieces, `aria-hidden`, pointer-events none | Skipped entirely for reduced motion |
| Mascot | SVG with gradient fur, sparkles, four moods | `role="img"` + localized label |


## Designer controls (Stage 02)

The center canvas stacks two cards: **Language identity** (name, taglines,
code-word language, nine words) and **Design choices**:

- **Typing strictness**: native range input (`min=0 max=2 step=1`) with visible
  Dynamic/Inferred/Strict scale, `aria-valuetext` and a plain-language
  description of the current level.
- **Syntax blocks**: native radio segmented control for Indentation vs Braces
  with glyphs and description; drives the live sample code.
- **Operators**: four toggle cards (Arithmetic, Comparison, Logic, Assignment)
  with symbol samples (`+ − × ÷ %`, `== != < > <= >=`, `and or not`, `=`).
- **Language features**: nine toggle cards (functions, classes, lists, maps,
  files, network, async, generics, null safety) with friendly descriptions and
  permission-aware wording for files/network. Cards with active warnings get a
  gold emphasis ring and appear in Checks with a one-click fix.
- **Toggle card**: single wrapping `<label>` around a visually hidden native
  checkbox, 22px gold check square (focus ring via `input:focus-visible +
  .toggle-card__visual`), label, optional code sample and description.
- **Starter kind filter**: pill chips (All + six kinds) above the template grid;
  filtering clears a hidden selection so Start never targets an invisible card.
- **Live sample** reacts to keywords, syntax style, operator groups, functions
  and lists, with token colors inside a dark code window.

## Grammar & parser panel (Stage 03)

- **Try your syntax** card in the center canvas: labelled monospace textarea
  (`dir` follows the persisted right-to-left code display checkbox; logical
  border and focus ring), friendly empty state with an **Insert sample program**
  button, live checking state, green success callout with statement/token
  counts, rose-tinted issue cards with code badge, line/column location and
  suggestion line, and expandable expert details for the parsed AST (JSON,
  `dir="ltr"`) and token chips (keyword chips gold-tinted).
- All parser copy exists in English and Persian; Arabic/Persian keywords render
  in isolated token chips; status regions are `aria-live="polite"` and issues
  use the same bilingual diagnostic typography as validation.

## Playground panel (Stage 04)

- **Playground** card below “Try your syntax”: header with primary **Run
  program** button (disabled when source empty or running), empty/ready states,
  success callout, rose-tinted runtime issue cards with code/line/column and
  hint, dark **Output** console (cream text on espresso, `aria-live`), compact
  **Variables** rows (gold variable name, monospace value, RTL-safe `dir=auto`),
  and **Time-travel steps** section with Previous/Next/Latest buttons, a gold
  range slider, localized step kind + line/column and `Step X of Y` badge.
- **Permission card**: warm gold-bordered prompt with icon, localized action
  title (`Allow this program to read a file?`), sandbox explanation, Deny and
  primary Allow once buttons; focuses via `role=alert`. Browser preview
  explains that file/network access needs the Windows app instead of pretending.
- New strings exist in both EN/FA, numbers follow Persian numerals preference,
  and runtime location/step text is localized.

## Type system UI (Stage 05)

- **Custom types editor** inside Design choices: warm-bordered type blocks with
  a gold kind chip (Struct/Enum/Union), compact name input, × remove action,
  struct field rows (name + monospace type + remove + add field), comma-
  separated enum variants and union member types, and add buttons. All inputs
  have localized accessible names including the owning type.
- **Type check box** in the Playground: dashed neutral notice for Dynamic
  mode, checking status, green success callout with mode + inferred type chips,
  or rose error block with localized issue cards (code, line/column, message,
  hint, and an `Example:` code snippet) plus a friendly note that Run is blocked
  until types are fixed.
- **Strict sample preview**: sample code adds `: text`, `: number`,
  `list<number>` annotations in Strict mode, highlighted with a soft blue type
  token colour inside the dark code window.

## Native build panel (Stage 06)

- **Build a native app** card below the Playground: browser preview shows a
  warm dashed capability notice explaining that Rust generation/exe builds run
  in the Windows desktop app (no dead or fake buttons), plus a note that file/
  network helpers are not yet available natively.
- Desktop UI: optimization segmented control (Debug / Release (fast) / Small
  size), secondary **Generate Rust** and primary **Build executable** buttons
  with busy labels, rose diagnostics cards (code, line/column, EN/FA message,
  hint/example), green success callout with executable + Rust source paths and
  localized compile time, collapsible generated Rust source (dark code window,
  `dir="ltr"`, keyboard focusable) and optional compiler-output details.
- Compile-time and build errors always stay friendly and actionable; the raw
  compiler output is tucked behind a details expander.

## Share dialog, web export and embed widget (Stage 07)

- **Share dialog** (editor toolbar **Share**): accessible modal with white-gold
  border, plain-language privacy note (“nothing is uploaded to a server”),
  read-only share-link textarea (`dir="ltr"`, monospace, auto-select on focus),
  **Copy** button that switches to a green check **Copied!** state, read-only
  `<iframe>` embed snippet with its own Copy button, and a Done button. Copy
  failures show a friendly manual-copy hint rather than silently failing.
  Oversized projects show a single friendly too-long alert instead of a broken
  link.
- **Share-opened / share-error banners**: an info banner explains that the
  project came from a share link and saving keeps a copy; damaged links show a
  rose alert with dismiss and never change the saved project.
- **Export web widget panel**: mirrors the native panel's honest-browser pattern
  — desktop shows **Export web widget**, busy label, diagnostics cards, green
  success callout with widget + wasm paths, KB size, localized compile time and
  compiler-output details; browser shows a warm notice and no dead button.
- **Embeddable widget (`embed.html`)**: compact white-gold card (max 620px)
  with brand caption, language name, editable monospace source, pill Run button,
  output panel (dark code window for output, rose list for errors, muted ready
  hint), and a friendly invalid-link card. Direction and labels follow the
  language's keyword language so Persian-keyword languages render full RTL
  Persian; light/dark tokens follow `prefers-color-scheme`. Focus rings,
  status/live regions and axe scans are covered in Playwright.

## Library packs card (Stage 08)

- **Library packs** card in Design choices: warm white-gold card with the
  shared card heading pattern, responsive grid of pack cards
  (`repeat(auto-fit, minmax(210px, 1fr))`). On cards get a gold border/soft
  shadow; planned cards use a dashed border, muted surface and never show a
  switch.
- Each card: pack name (localized), pill badge (**Ready** green-tinted or
  **Coming in Stage N** gold-tinted), plain-language localized description,
  On/Off switch reusing the design-system switch tokens (label text updates
  On/Off, accessible name “Turn {name} pack on or off” / Persian equivalent),
  or an honest planned note. Function lists sit in a standard details expander
  with small monospace code chips (`dir="ltr"`).
- Planned pack badges and notes are tested in EN/FA, dark mode and axe scans;
  the switch inherits the gold focus ring on its track. Stage 13 turned Games 2D
  and UI windows into ready cards with the same switches and function-chip
  expanders; only automation and SQLite keep dashed planned styling.

## VS Code extension panel (Stage 09)

- **VS Code extension** card below web export: same card/heading rhythm as the
  web-export panel. Browser preview shows a warm notice explaining generation
  runs in the Windows desktop app (no fake buttons) plus a note that publishing
  needs the user's own Marketplace account.
- Desktop UI: primary **Export VS Code extension** button with busy label,
  localization-aware validation diagnostics (code + path + rose card),
  green success callout with VSIX path + KB size, extension folder path,
  localized file count and elapsed time, and a details expander listing
  generated files as monospace chips (`dir="ltr"`).
- All strings EN/FA, axe-scanned in browser notice; screenshots of the panel in
  English and Persian attached to the stage report.

## Docs & examples card (Stage 10)

- **Docs & examples** card: heading with localised intro and desktop-only
  primary **Export documentation** button; browser shows a warm honest notice
  (no fake export button). Export results reuse the green success callout with
  folder path, file/example counts and localized elapsed time; validation errors
  reuse rose diagnostic cards.
- **Tabs**: pill-shaped tablist on a warm background; active tab uses the
  gold gradient with dark charcoal text, clear focus ring. Panels are labelled
  for assistive tech (`role=tab`/`tabpanel`, `aria-selected`).
- **Guide tab**: animated tutorial card (soft gold border on a warm surface,
  `docsFadeIn` opacity/translate transition, disabled under
  `prefers-reduced-motion`), progress dots (active dot grows to a gold pill),
  localized step counter, **Run this step** primary button plus Previous/Next
  secondary buttons, dark code window and output card with live status region.
- **Reference tab**: responsive fact tiles, keyword table with active
  English/Persian word highlighted in a gold tint chip, enabled pack list with
  monospace function chips.
- **Cookbook tab**: stacked example cards matching the tutorial card surface,
  each with **Run example** and live output/error region. All EN/FA and
  axe-scanned including RTL layout.

## Library packages card (Stage 11)

- **Library packages** card (FA: کتابخانه‌های کد) below Library packs: responsive
  grid of package cards on warm surfaces; installed cards get a gold border and
  soft shadow plus a green **Installed** pill; version badge is monospace.
- Each card: bilingual name/description, author/license meta, dependency text,
  functions details expander with monospace signatures and bilingual summaries,
  gold-tinted security panel for warnings with an explicit consent checkbox
  (“I reviewed the source — allow file and network helpers”, or “I reviewed the
  source — allow hidden text controls” for bidi-control packages), and action row
  (**Install** primary / **Try example** primary + **Insert helpers** +
  **Uninstall** secondary, busy labels, disabled states).
- Diagnostics reuse rose diagnostic cards with code chips (`E1105`, `W1101`,
  etc.) and bilingual messages; Try example output uses the docs output card
  with live region; empty state uses the playground empty hint. All EN/FA,
  axe-scanned, with list/tabular text not relying on color alone.

## Community gallery dialog (Stage 12)

- **Gallery** secondary pill button in the top bar (visible on welcome and
  editor) opens a large accessible modal (`max-width: 920px`, scrollable,
  focus trap, Escape/backdrop close, Done button) with an editorial intro and
  tool layout: search field + sort select (stacked below 640px), then a
  responsive grid of language cards.
- Each card: language name, author/license meta with green **Imported** pill
  where relevant, gold **Featured** badge, bilingual description, tag chips,
  rating summary (`4.5 out of 5 · 7 ratings` in localized digits), five gold
  star buttons with focus rings and `aria-pressed` + “Your rating”, example
  blocks with dark code window, secondary **Run example**, primary **Use this
  language**, secondary **Copy share bundle** (switches to **Bundle copied!**),
  and a docs-style live output card.
- Share/import details expander uses the white-gold bordered panel, monospace
  textarea (`dir=ltr`), primary **Import language**, green success status or
  rose friendly alert; friendly empty state for no search matches. Fully EN/FA,
  RTL, dark-mode compatible and axe clean.

## Offline copilot dialog (Stage 14)

- **Copilot** secondary pill button in the top bar (editor only; FA: دستیار)
  opens a `max-width: 820px` scrollable modal with focus trap, Escape/backdrop
  close and Done button. Heading, bilingual intro and a compact green privacy
  pill with info icon (“Offline · no network · no telemetry · nothing leaves
  this device”).
- Quick-action row of secondary pill buttons (active action highlighted with
  gold border/tint). Panels:
  - Keywords: responsive cards per role with current EN/FA chips and
    alternative buttons (`dir=ltr`/`dir=rtl`) that apply with a green applied
    status message.
  - Problems: uses the shared rose diagnostic card pattern with code chip, area
    and location labels, message/hint/example, a “Next step” hint line and a
    primary fix button when the diagnostic provides one.
  - Examples/bindings: code cards with dark code window, primary/secondary
    buttons and live output card; binding function chips reuse the pack chips.
  - Review: finding cards with warning gold-tint or neutral surface, severity
    pill and bilingual title/detail.
- Conversation log uses simple role-labelled list; Ask form uses a labelled
  input + primary Ask button. Fully EN/FA, RTL, dark-mode compatible and
  axe-scanned.

## Preferences

- **Theme**: `System` (default), `Light`, `Dark`. Stored in
  `syntaxia.studio.theme`; resolved to `data-theme="light|dark"` on `<html>`
  before first render in `main.tsx` (no inline script so the strict Tauri CSP
  stays intact). Listens for OS color-scheme changes while set to System.
- **Persian numerals**: automatic for Persian UI and Latin for English UI by
  default; toggling the switch stores an explicit `true`/`false` override in
  `syntaxia.studio.numerals` that applies to counts, times, saved timestamps,
  footer dates and IR version in either language. Jalali calendar output stays
  Persian regardless of digit choice.

## Keyboard shortcuts

| Action | Keys |
| --- | --- |
| Undo | `Ctrl`/`⌘` + `Z` |
| Redo | `Ctrl`/`⌘` + `Shift` + `Z` or `Ctrl`/`⌘` + `Y` |
| Save now | `Ctrl`/`⌘` + `S` |
| Shortcut list | `?` (outside inputs) |
| Close dialog | `Esc` |

## Empty, loading, error and recovery states

- Loading: spinner + friendly bilingual message.
- Load error: friendly explanation + Try again + Start new language, with a
  note that old files stay safe.
- Recovery: gold banner with details expander and dismiss action.
- Save error: alert banner with the exact storage reason and retry action.
- Empty states: mascot tips, illustrated Palette pin hint, friendly no-search-
  results message with clear action, all-clear Checks state with green check
  and sparkle.
- Every error offers a next step; no dead ends.

## Extending the system

1. Add semantic tokens to both `tokens.css` and `tokens.ts`; add a contrast
   pair test if it carries text.
2. Use logical properties and test in Persian (`dir="rtl"`).
3. Verify reduced motion and keyboard-only flow.
4. Run `npm test`, `npm run test:e2e` (axe runs automatically) and update
   screenshots via the Playwright screenshot test.

## Visual polish & design tokens (Stage 25)

`src/styles/tokens.css` is the single source of truth for all visual values and
`src/design/tokens.ts` mirrors it; unit tests lock the two in sync and reject
one-off values in `src/styles/app.css`.

- **Spacing:** 8px grid tokens `--space-1` (8px) through `--space-8` (64px),
  with `--space-half` (4px) only for tight icon/label pairs. Every `gap`,
  `padding` and `margin` in `app.css` uses these tokens (negative optical
  nudges are the only exception).
- **Typography:** one rem-based scale `--text-xs` (0.75rem), `--text-sm`
  (0.875rem), `--text-md` (1rem), `--text-lg` (1.125rem), `--text-xl`
  (1.25rem), `--text-2xl` (1.5rem), `--text-3xl` (2rem) plus `--text-display`
  for the hero. Every `font-size` in `app.css` uses a scale token so 200% text
  scaling works without breakage.
- **Icons:** `--icon-xs/sm/md/lg/xl` = 14/16/18/22/30px, mirrored in
  `iconSizes` and enforced by the `IconSize` TypeScript union. No one-off icon
  sizes remain; brand/mascot illustrations stay intentionally larger.
- **Colors:** `app.css` contains no raw hex or rgb colors — palette values live
  in `tokens.css` (`--jewel-*`, `--code-*`, semantic pairs) and derive dark-mode
  values from `:root[data-theme='dark']`.
- **Focus & micro-interactions:** one `--focus-ring` / `--focus-offset` token
  drives the global `:focus-visible` ring; buttons, icon buttons, tabs, cards,
  switches, segmented controls and gallery stars share hover lift, pressed
  scale and `prefers-reduced-motion` fallbacks.
- **Brand:** shared `BrandMark` fox SVG powers the header, splash and About
  screen; `public/app-icon.svg` is the source for refreshed
  `public/icon.png`, `src-tauri/icons/*` and the Windows `.ico` (6 sizes).
- **Splash & About:** the boot screen shows the branded white-gold splash with
  mascot/logo, tagline and localized status. The top-bar About button opens a
  bilingual accessible `AboutDialog` with version, platform, file format,
  license and offline/bilingual highlights.
- **Screenshot regression:** Playwright `toHaveScreenshot` baselines cover
  welcome and editor in English, Persian RTL, and dark mode
  (`e2e/foundation.spec.ts-snapshots/stage25-*`), with frozen clock/timezone
  for deterministic autosave/date text. A separate test asserts no horizontal
  overflow at 360px width and 200% root text size in both languages.

## v4 Stage 41 — Design system 2.0

- **Density modes:** `Comfortable` (default, beginner) and `Compact` (expert)
  switch in one click from **Display settings → Layout size**, persist in
  `localStorage` (`syntaxia.studio.v4.density`), and apply `data-density="compact"`
  on `<html>`. Compact tightens control heights, radii and spacing tokens
  without changing colors or removing any control.
- **Motion system:** tokens `--motion-spring`, `--motion-spring-soft`,
  `--motion-enter`, `--motion-quick` (also mirrored in `src/design/tokens.ts`).
  Cards, panels and home choices use spring transitions; the More options panel
  enters softly; block snap/bounce feedback uses the same spring language.
  `prefers-reduced-motion: reduce` disables panel animation and transitions
  globally for these controls — motion never blocks input.
- **One visual language:** light + true dark themes, high-contrast mode, gold
  accent kept, fa/en typography and RTL unchanged.
- **Consolidated components:** shared `Modal`, `HumanErrorCard`, banners,
  `ConfirmDialog` and the new teaching `EmptyState` (one plain sentence + one
  action) used by the playground and block canvas; off-token colors are
  blocked by `npm run lint:tokens` (CI step) and the existing token tests.
- **Screenshot matrix:** `e2e/v4-design.spec.ts` captures and diffs 32
  screenshots: home, canvas, playground and settings × fa/en × light/dark ×
  comfortable/compact. Baselines were reviewed for contrast, RTL mirroring and
  density differences before commit.

## v4 Stage 45 — Learning system

- **Contextual help:** `CONTEXT_HELP` provides one plain paragraph + one
  example (EN/FA) for every panel (14), every block family (9) and the five
  plan templates (calculator, chatty, quest, Persian chat commands, data flow).
  A small `?` **What is this?** control (`HelpTip`) sits on the main panels and
  each block card and opens an inline note with the example.
- **Help search:** the Learn dialog has a third **Help** tab with live search
  across English and Persian titles/summaries/examples (e.g. “calculator”,
  “بلاک”) and a count of shown topics.
- **Certificate of skill:** completing all 12 quests shows a white-and-gold
  certificate card in the Learn dialog with the quest count and localized date.
- **Tutorials & quest path:** existing quests highlight real `data-quest-target`
  controls, check real blocks/code, save/resume/skip, and are covered by a new
  scripted EN zero-knowledge UI test completing quests 1–3 unaided.
- **Templates:** calculator, chatty, quest, parsi and dataflow templates each
  have a runnable example asserted green and a block-by-block plain explanation
  in contextual help; all 11 starter languages remain validated.
- **Accessibility/i18n:** help buttons have explicit “What is this? About …”
  accessible names and `aria-expanded`; notes use `role="note"`; all strings
  pass EN/FA parity, Persian-letter and banned-jargon guards.

## v6 Stage 61 — Design System 4.0 (spacious, calm, white-and-gold)

The v5/v6 surfaces (`.v5-app`) now use one token-driven system 4.0 defined in
`src/styles/tokens.css`, mirrored in `src/design/tokens.ts` and enforced by
`src/design/tokens.test.ts` + `npm run lint:tokens`:

- **Colour:** surfaces (`surface`, `surface-raised`, `surface-sunken`), inks
  (`ink`, `ink-soft`, `ink-faint`), gold (`gold`, `gold-ink`, `gold-soft`),
  state colours (`success`, `warning`, `danger` each with ink-safe variants and
  dark mirrors), focus ring, and **8 colour-blind-checked block category
  colours** (Okabe-Ito family: say/ask/remember/if/repeat/math/game/comment).
  Contrast unit tests require WCAG AA (≥4.5:1) for every semantic pair in
  light and dark; the block palette passes pairwise distance ≥30 under normal,
  protanopia, deuteranopia and tritanopia simulation.
- **Spacing:** 4/8/12/16/24/32/48 only, generous panel padding (24), card
  padding (24), home card gap (24). `scripts/design_tokens_check.mjs` rejects
  magic px spacing/radius/font-size values in `v5.css` and `v6/kit.css`.
- **Radius:** one family 12/16/20/28 + pill; inputs 16, blocks/cards 20,
  panels 28, buttons pill.
- **Elevation:** exactly three — resting, floating panel, dragged block;
  warm-tinted in light; dark theme uses border + lighter shadow instead of
  heavy black shadows.
- **Type:** 12/14/16/20/28/40; Inter (en), Vazirmatn + IBM Plex Sans Arabic
  (fa), JetBrains Mono only in Advanced/code; line-height 1.5+ for fa body.
- **Motion tokens:** micro 120 ms, standard 200 ms, expressive 320 ms, spring
  family — consumed by stage 63; reduced-motion override verified.
- **Components (kit):** `src/v6/kit.tsx` + `src/v6/kit.css` ship tokenized,
  animated, a11y-complete primitives: buttons (primary/ghost/quiet/danger),
  cards, panel shell, toggle, segmented control, slider, text input, select,
  list row, empty state, skeleton, toast, progress whisper, celebration,
  error banner and golden fox mascot (idle/celebrate). The internal sheet
  `/?kit=1` is lazy-loaded (`KitPage` chunk, never in first paint) and is
  screenshot-tested in en/fa × light/dark with axe clean and gold ≤5%.
- **Gold restraint:** measured saturated-gold pixels are **0.1–0.9%** of home,
  studio and kit screenshots (limit ≤5%).
- **Spaciousness evidence:** no floating panel scrolls on first open at
  1024×640 (palette/advanced/all blocks/run checked: scrollHeight = clientHeight).
- **Compatibility decision:** the canonical 4.0 scale is scoped to `.v5-app`
  so the stored legacy v4 expert workspace keeps its 3.0 tokens and existing
  snapshot baselines stay stable (DECISIONS D-0054). Main JS delta +3.5 KB
  (KitPage lazy chunk 9.8 KB JS / 11.1 KB CSS); budgets still green.
- **Screenshots:** `docs/screenshots/v6/stage61-{home,studio}-{en,fa}-{light,dark}-{1280x800,1024x640}.png`
  (16) and `kit-{en,fa}-{light,dark}.png` (4), captured by `e2e/v6-design.spec.ts`.

## v6 Stage 63 — Motion system & animation catalog truth

Motion foundation (Stage 63):
- Tokens in `tokens.css`/`tokens.ts`: `--motion-micro` 120 ms, `--motion-standard`
  200 ms, `--motion-expressive` 320 ms, `--motion-celebrate` 720 ms,
  `--motion-nudge` 1.3 s, `--motion-idle` 4 s, `--motion-shimmer` 1.2 s,
  `--motion-spring` (overshoot for snap), `--motion-spring-soft`. No ad-hoc
  durations remain in default `v5.css`/`kit.css` (guarded by
  `src/v6/motion.test.ts`).
- **Transform/opacity only**: all transitions and keyframes in `v5.css` and
  `kit.css` are machine-checked to animate only `transform`/`opacity`
  (`src/v6/motion.test.ts`). The 10 paint-heavy transitions found in the
  stage-60 census were rewritten to transform-only or removed.
- **Reduced motion**: both `@media (prefers-reduced-motion: reduce)` and the
  in-app Advanced-adjacent toggle (`Ctrl+K → Quick settings → Reduce motion`,
  stored in `syntaxia.studio.v6.motion`) apply fades ≤80 ms, freeze the mascot
  and confetti, and settle mid-animation instantly. Guided path under reduced
  motion passes in fa+en (`e2e/v6-motion.spec.ts`).
- **Adaptive fade fallback**: `src/v6/motion.ts` samples frame times only
  around user interactions; when ≥5 of the last 12 frames exceed 34 ms on a
  weak GPU, `data-motion="lite"` degrades motion to fades. Pure rule tested in
  `motion.test.ts`.
- **Hidden window pause**: `visibilitychange` sets `data-hidden="true"`,
  pausing all CSS animations; toast timers use `createVisibilityTimer`
  (`src/v6/timers.ts`) so they never wake a hidden window.
- **Celebration**: golden fox mascot jump + ≤720 ms confetti; skippable by any
  key or pointer input; still variant under reduced motion.

Catalog contract status (row → implementation → test):

| Catalog row | Shipped state | Test |
| --- | --- | --- |
| Home card hover/press/stagger | lift 4px, press 0.98, 40 ms stagger ×3 | `v6-motion.spec.ts`, `catalog.test.ts` |
| Primary/ghost/quiet buttons | lift/press scale, token transitions | `catalog.test.ts` (`v5.css` selectors) |
| Run hover/running | pulse ring + breathing opacity + progress whisper | `motion.spec.ts` frame trace, `V5App.test.tsx` |
| Floating panel open/switch | spring translate+scale 0.96→1 + fade 220 ms; one panel | `v6-shell.spec.ts`, `v6-motion.spec.ts` |
| Floating panel close | instant unmount + immediate focus return (reverse fade waived; no stuck state) | `v6-shell.spec.ts` |
| Block tray/block appear | slide-up spring + ≤6 stagger 24 ms | `catalog.test.ts`, `motion.spec.ts` |
| Tray block drag/socket/invalid/snap | pick-up scale 1.03, drag-over board ring, shake+tint, gold snap flash | `V5App.test.tsx`, `v6-motion.spec.ts` |
| Block select/guilty/remove/undo | guilty pulse ring ×2, shrink+fade remove → undo toast, undo flash | `v6-motion.spec.ts`, `V5App.test.tsx` |
| Intent bar/palette rows | expand whisper, ≤3/≤6 stagger, keyboard highlight glide | `v6-shell.spec.ts` |
| Toast/toggle/segmented/slider/input/select/list | kit animations + validate/shake + live regions | `kit.test.tsx` |
| Guided step/highlight/celebration/mascot | direction-aware RTL slide, arrow nudge, fox jump + confetti, blink idle, skippable | `v6-motion.spec.ts`, `kit.test.tsx` |
| Result panel/save whisper/undo flash | line stagger capped 6; saving pulse → check pop; affected block flash | `v6-motion.spec.ts`, `catalog.test.ts` |
| Language/theme crossfade, focus mode, skeleton | opacity crossfade 200 ms; focus-in; skeleton shimmer paused hidden | `catalog.test.ts`, `motion.test.ts` |
| Window resize/panels re-anchor | responsive CSS, verified 1024×640 | `v6-census.spec.ts` |
| Gallery card/export progress | legacy gallery/export panels untouched in stage 63; v6 one-flow exports with checklist animation land in stage 66 (row must be added to this table in that commit) | stage 66 |

## v7 Design System 5.0 primitives (Stage 71)

- **Text primitives** in `src/v7/primitives.tsx` + `src/v7/v7.css`:
  `Label`, `BodyText`, `PanelTitle`, `ButtonLabel`, `TipText`, `Bdi`,
  `AutoDir`, `V7Button`, `V7IconButton`, `V7Input`, `V7Select`, `V7Toggle`,
  `V7Panel`, `V7Tip`, `V7Toast`, `V7CanvasBackground`, `V7GoldThread`.
  Every prose wrapper uses `overflow-wrap: break-word`, `word-break: normal`,
  `hyphens: none`, and a `ch`-based `min-inline-size` floor; handles/code go
  through `<Bdi>`, user names through `dir="auto"`. Icon buttons always carry
  both `aria-label` and `title`; targets are ≥40px.
- **CSS lint** (`scripts/v7_css_lint.mjs`, wired in `npm run lint:v7` and CI):
  bans `word-break: break-all`, `overflow-wrap: anywhere`, vertical writing
  outside allowlist, non-transform/opacity transitions and keyframes, and
  unjustified physical `left/right` in `src/v7/`. A unit test proves the lint
  bites on bad fixtures. Legacy `app.css`/`v5.css` causes from stage 70 are
  grandfathered and tracked for removal as surfaces move to v7 primitives.
- **Contrast** (`scripts/v7_contrast.mjs`): 16 light/dark pairs must pass AA
  (4.5:1 text) in CI.
- **Component gallery** at `?v7kit=1` (lazy chunk, never first paint): renders
  every primitive in fa/en, light/dark with the longest catalogue strings in a
  12ch narrow box; Playwright checks zero vertical-column signatures at 100%
  and 200% text scale, zero banned computed styles, axe AA clean, and writes
  `docs/screenshots/v7/stage71-kit-{en,fa}-{light,dark}.png`.
- **Icon audit:** v7 primitives use plain text glyphs with hidden decoration +
  accessible label (no emoji as UI icons); directional icons stay marked in
  components for RTL mirroring, play/search do not mirror. Legacy v5 glyph
  icons remain on old surfaces and are replaced as those screens move to v7.
- **"Not a copy":** white paper/gold-thread/ink tokens and tile/pill geometry
  are Syntaxia's own; no Pythonia palette, shapes, assets or strings exist in
  this repo. Side-by-side screenshots with Pythonia are not attached because
  Pythonia assets must not be copied into this repository; comparison is
  recorded as a written checklist + Syntaxia screenshots.
