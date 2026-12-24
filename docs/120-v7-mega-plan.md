# Syntaxia Studio v7 — mega update plan (stages 70–79)

Status: queued. Written 2026-12-24 on Amin's order, on branch
`next-mega-update-docs`, while v6.0.0 is the current release on `main`
(head at queue time: `e0fa5f49eb9143e3291f2dfa5db90c1c3cba7d65`,
"docs(v6): stage 69 release 6.0.0 evidence…"). This plan does not start
until a build server is free (see §14 queue rules). Nothing in this file
authorises disturbing another project's agent, server, or settings.

Companion files:

- `docs/121-auto-continue-v7.md` — how the building agent works.
- `docs/stages/stage-70.md` … `docs/stages/stage-79.md` — executable stages.
- `prompts/master-prompt-v7.md` — the exact launch prompt.
- Earlier law still in force unless this plan explicitly supersedes it:
  `AGENTS.md`, `docs/110-v6-mega-plan.md` (calm shell, truth rule),
  `docs/113-v6-acceptance.md`, `docs/23-white-gold-design-tokens.md`,
  `docs/capability-matrix.md`, `docs/perf-budgets.md`,
  `docs/accessibility.md`, `docs/error-catalog.md`.

---

## 0. The owner's order, in plain words

Amin, 2026-12-24, same direction as the other projects' huge updates,
with Syntaxia-specific points. Paraphrased without softening:

1. The block canvas is nearly the whole screen, like VS Code's editor
   area. Slim top bar, slim side (right) bar. Everything else floats,
   collapses, or hides. Canvas at least 85% of the window.
2. Contextual tips: small, useful hints that appear where and when they
   help, not a wall of instructions.
3. Lively, dynamic, animated UI — at least the level Pythonia v6
   reached — but **not a copy of Pythonia**. Syntaxia keeps and evolves
   its own white-and-gold identity.
4. Spacious, tidy, beginner-first. Never more than 3 obvious choices
   in front of a beginner at once ("max 3").
5. A discreet creator corner in About: Amin, Telegram `@mozrd`.
   Small and quiet, not a billboard.
6. Fix and permanently prevent the vertical-letter text bug (text
   collapsing so letters stack one per line). Regression screenshot
   tests in Persian and English, RTL and LTR.
7. Remove AI-sounding marketing copy everywhere. Human, natural words.
8. Exhaustive planning, skills/tools named per stage, Rattle-style
   requires/ensures contracts, property-based tests.
9. Rust where speed matters, fast everywhere, optimised for weak
   systems, accessible.
10. Muse writes docs and supervises; the building agent writes code.
    Thinking level High. A stage is done only with a pushed commit,
    green CI, and PROGRESS evidence — never the agent's own claim.

If any later instruction in this plan conflicts with the list above,
the list above wins and the conflict gets recorded in `DECISIONS.md`.

---

## 1. Non-negotiables (the short law)

| # | Rule | How it is measured |
|---|------|--------------------|
| 1 | Canvas ≥ 85% of window area at all times in the main workspace (target ≥ 90% with panels closed) | Automated geometry test, §3.4, fa/en × light/dark × 3 window sizes |
| 2 | Slim bars only: top bar ≤ 44px, side bar ≤ 56px wide (collapsed) | Geometry test + token lint |
| 3 | Max 3 primary choices visible to a beginner in any default state | Census test, §5.3 |
| 4 | One floating panel at a time; panels overlay, never shrink canvas | E2E panel test |
| 5 | No vertical-letter text anywhere, fa or en, RTL or LTR | Screenshot + DOM geometry regression, §8 |
| 6 | No AI-sounding marketing copy in app, README, release notes, generated docs | Copy lint + human read-through, §9 |
| 7 | White-gold identity, evolved, not Pythonia's look | Design review checklist, §4.6 |
| 8 | Animation lively but transform/opacity only, reduced-motion honoured | Motion audit + frame budget, §6 |
| 9 | Weak-system budgets are gates, not wishes | Perf CI gates, §11 |
| 10 | IR is source of truth; interpreter/Rust/WASM agree; compiler never panics on user input | Conformance + property tests, §10 |
| 11 | Autosave journal + atomic writes; old projects open losslessly | Migration property tests |
| 12 | Creator corner present, discreet, exactly "Amin · Telegram @mozrd" | E2E About test, §7 |
| 13 | Every stage: pushed commit + green CI (Ubuntu + Windows) + PROGRESS evidence | Truth rule, §13 |
| 14 | Beginner success and expert power both pass, every stage | Acceptance scripts, stage 78 |
| 15 | No feature silently dropped; hiding ≠ deleting | Capability matrix diff |

Conflict order when rules fight: **data safety > canvas calm >
beginner clarity > speed on weak systems > animation > depth**.
Depth never wins by crowding the screen; depth hides behind one quiet
door (command palette / "More" entry) and stays fully tested there.

---

## 2. What v7 is, and what it is not

v6 proved the calm shell (canvas ≥88% target in the plan, one screen,
floating panels, guided first success). v7 is the update where the
canvas truly becomes the product — a VS Code-grade workspace feel —
while the surface gets *quieter*, the motion gets *more alive*, the
words get *more human*, and a whole class of text-layout bugs gets
made impossible by construction and by test.

v7 **is**:

- A canvas-first workspace: blocks live on a nearly full-screen
  surface with pro-grade pan/zoom/snap/keyboard control that a
  10-year-old can still use without reading anything.
- A motion and identity pass: white-gold, warm, precise, alive.
- A words pass: every string a human would actually say.
- A trust pass: contracts, property tests, screenshot regression,
  honest budgets, honest release.

v7 **is not**:

- Not "more features on the home screen". New power goes behind the
  quiet door unless a beginner needs it in the first 3 minutes.
- Not a Pythonia reskin. Shared *quality bar*, different *face*.
- Not a rewrite. Tauri 2 + Rust core + React/TypeScript stays.
  Electron stays banned. Windows 10/11 stays the product target;
  Linux/macOS are CI/test surfaces only.
- Not a reason to break old projects, old languages, or exports.
  Anything a user made in v1–v6 opens, runs, and saves in v7.

---

## 3. Canvas-first workspace geometry

### 3.1 Layout skeleton

```
┌──────────────────────────────────────────────────────────┐
│ top bar (≤44px): logo·project name·save state   ▶ Run  ⋯ │  slim
├──────────────────────────────────────────────────┬───────┤
│                                                  │ side  │
│              BLOCK CANVAS                        │ bar   │
│        (≥85% of window, target ≥90%)            │ ≤56px │
│                                                  │ icons │
│   [floating tray]        [contextual tip]        │       │
│                                                  │       │
└──────────────────────────────────────────────────┴───────┘
   floating panels overlay the canvas; they never resize it
```

- **Top bar** (≤44px tall): project name (editable inline), save
  state in plain words ("Saved", "Saving…", fa: «ذخیره شد»), one
  primary action (Run), one quiet overflow (⋯). Nothing else by
  default. Window controls stay native (Tauri decorations) unless
  custom chrome passes the a11y + drag-region tests in stage 72.
- **Side bar** (≤56px wide, icon rail): at most 5 icons — Blocks,
  Words (keywords), Try it (playground), Share/Export, More.
  Labels appear on hover/focus as tooltips and in the expanded
  state; icons alone are never the only label for screen readers.
  In RTL (Persian UI) the rail mirrors to the left edge following
  logical direction, *unless* stage-70 user evidence says Persian
  users expect it fixed on the right; the decision, with evidence,
  goes in `DECISIONS.md`. Default: mirror with `dir`, because every
  other element mirrors and inconsistency is what confuses beginners.
  (Amin said "right bar" describing the LTR picture; the rule that
  matters is *one slim rail*, not a hard-coded physical side.)
- **Canvas**: everything else. Dot grid or faint gold graph paper,
  pan by drag-on-empty / space+drag / wheel, zoom 25%–400% with
  buttons + keyboard + pinch where the webview supports it,
  fit-to-content, minimap only as a floating, dismissible overlay
  that appears when content exceeds the viewport (never a fixed
  panel eating canvas).
- **Status whisper**: a tiny floating pill bottom-inline-start
  showing zoom % and block count, auto-fading after 2.5s idle,
  reappearing on change. It is decoration-grade: no actions live
  only there.

### 3.2 Floating and collapsible panels

- Panels (block tray, keyword editor, playground output, export,
  settings, gallery) float above the canvas with soft shadow,
  rounded corners (token radius), and a clear close affordance.
- **One panel at a time** in beginner mode. Opening one closes the
  other with a cross-fade/slide (transform/opacity only).
- Panels are collapsible to the rail, pinnable only in Advanced
  mode, resizable by drag edge with min/max token bounds, and
  remember size/position per project (stored in project UI state,
  not in the language IR).
- A panel must never cause canvas relayout: canvas geometry is
  invariant under panel open/close. This is a tested contract (§10).
- Panel content scrolls inside the panel; the canvas behind does
  not scroll. Focus is trapped in modal panels, returned to the
  invoker on close, Esc always closes the topmost thing.

### 3.3 Contextual tips

Tips are the teaching layer that replaces walls of text.

- A tip is: one short sentence (≤ 90 chars en, ≤ 90 chars fa),
  optional one action button, dismiss (×), and "don't show again"
  only after the second dismissal of the same tip.
- Triggers are contextual, never timed popups: first empty canvas
  ("Drag a block here, or press +"), first block placed, first
  keyword typed, first error, first successful run, first export.
  Each tip fires at most once per project unless reset in settings.
- At most **one tip visible at a time**; tips queue, never stack.
  A tip never covers the block it talks about: it anchors beside
  the target with an arrow, flips side near edges, and yields
  (auto-hides) while the user is dragging.
- Tips are stored as data (`tips.json`-style catalogue with fa/en
  strings), reviewed under the copy rules (§9), and covered by the
  vertical-text regression (tips are narrow — exactly where that
  bug bites).
- Advanced mode: tips off by default, one toggle to re-enable.
  Reduced-motion: tips fade, never slide/bounce.

### 3.4 Measuring "canvas ≥ 85%" (no hand-waving)

- Definition: `canvasArea / windowInnerArea ≥ 0.85` in the main
  workspace, panels closed **and** with any single panel open
  (panel overlays, so the ratio must not drop), at window sizes
  1024×640, 1280×800, 1920×1080, in fa (RTL) and en (LTR),
  light and dark.
- Target with panels closed: ≥ 0.90. Floor 0.85 is a CI gate;
  below 0.88 at 1280×800 requires a written waiver in PROGRESS.
- Measured by Playwright: bounding boxes of `[data-canvas]` and
  viewport, screenshot attached. Numbers go in PROGRESS each stage
  that touches layout (72, 73, 78 mandatory).
- Small windows (< 900px wide): rail collapses to bottom bar
  ≤ 52px, top bar stays ≤ 44px, canvas floor still 0.85 of what
  remains possible — if geometry makes 0.85 impossible, the test
  reports the real number and stage 78 decides with evidence,
  not by silently lowering the gate.

### 3.5 Beginner max-3, operationalised

- "Primary choices" = visible, enabled, labelled actions in the
  default state of a screen (excluding canvas blocks themselves,
  window controls, and the rail icons, which are navigation, not
  choices — but rail icons ≤ 5 and each opens a panel whose own
  default state also obeys max-3).
- Home / first run: exactly 3 — "Make a language", "Open one of
  mine", "See examples" (fa equivalents in plain words).
- Workspace default: Run + Blocks + More. Everything else is one
  quiet step away.
- Census script counts primary actions per screen from the DOM
  (`data-primary-action`) and fails CI above 3. Adding a 4th
  requires removing one or a DECISIONS entry Amin would agree
  with — "it was convenient" is not a reason.


---

## 4. Identity: white-gold, evolved — Syntaxia's own face

Pythonia v6 set the *liveliness bar*. Syntaxia does not borrow its
palette, shapes, mascot language, or motion signature. Syntaxia's
face is a calm, warm, precise workshop: white paper, gold thread,
ink-dark text, blocks like polished tiles.

### 4.1 Palette (tokens, design system 5.0)

Evolve `docs/23-white-gold-design-tokens.md`; do not restart it.

- Paper: warm whites (`#FFFCF5` family), never cold blue-grey.
- Gold: one primary gold for action/selection, one deep gold for
  text-on-white where contrast needs it (WCAG AA ≥ 4.5:1 for text,
  ≥ 3:1 for large/UI), one pale gold wash for highlights.
- Ink: near-black warm (`#221D15` family) for text; muted ink for
  secondary text, still AA.
- Semantic colours (error/success/warning/info) tuned warm, never
  neon; error is a deep warm red with icon + words, never colour
  alone.
- Dark theme: "night workshop" — deep warm charcoal, gold stays
  gold, paper becomes lamplight. Dark is a first-class theme with
  its own screenshot matrix, not an inverted afterthought.
- Every colour is a token; hard-coded hex in components fails the
  existing token lint (`npm run lint:tokens`), extended in stage 71
  to cover new files and SVG fills.

### 4.2 Typography

- fa: Vazirmatn (UI) + IBM Plex Sans Arabic fallback; en: Inter;
  code/keywords: JetBrains Mono. All already bundled via Fontsource;
  subset/verify weights so font payload does not grow (budget §11).
- Type scale: 12/13/14/16/20/28 with line-height ≥ 1.5 for fa body
  text (Persian needs the air), ≥ 1.45 en.
- **Text never shrinks to fit a narrow box by breaking words apart.**
  That sentence is the typography form of §8. Boxes grow, wrap at
  word boundaries, or truncate with ellipsis + full text on
  hover/focus — in that order of preference.

### 4.3 Shape and surface

- Blocks: rounded tiles (radius token 12–16px), soft inner top
  highlight, 1px warm border, snap shadow that deepens as a block
  nears its socket ("clay snap" from v6, refined).
- Panels: paper surface, radius 16–20px, one soft shadow level,
  gold hairline on the active panel only.
- Canvas background: faint dot grid or graph lines in pale gold,
  low contrast, disappears in reduced-motion/high-contrast modes
  if it interferes (test, don't guess).
- Icons: one stroke weight, rounded joins, drawn on a 24px grid,
  no emoji as UI icons, no mixed icon families.

### 4.4 Motion signature (Syntaxia's, not Pythonia's)

- Signature: **gold thread** — selection, snap, and success are
  shown by a thin gold line/glow that draws itself (stroke-dash or
  scaleX transform) in 180–260ms. Calm, precise, warm.
- Blocks settle with a tiny overshoot (spring, ≤ 4px travel);
  panels glide 12–16px while fading; tips rise 6px and fade.
- Nothing bounces wildly, nothing spins for decoration, nothing
  loops forever except a genuinely indeterminate progress state.
- Full catalog and budgets in §6.

### 4.5 Sound (optional, off by default)

- No sound in v7 unless stage 74 finds budget and a mute-first
  design: default off, one toggle, tiny synthesized ticks only,
  never required to understand state. If in doubt, ship silent.

### 4.6 "Not a copy" checklist (stage 71 + 78)

- [ ] Palette differs from Pythonia's at a glance in side-by-side
      screenshots (attach both, label which is which).
- [ ] Block shape, panel shape, rail, and top bar are Syntaxia's
      geometry (§3), not Pythonia's layout traced.
- [ ] Motion signature is gold-thread (§4.4), catalog written for
      Syntaxia, timings chosen for Syntaxia.
- [ ] Copy voice is Syntaxia's (§9): workshop, language-making.
- [ ] No Pythonia assets, icons, strings, or component code copied;
      shared *ideas* (canvas-first, max-3) are Amin's direction for
      all projects and are fine — shared *face* is not.

---

## 5. Beginner path and expert depth

### 5.1 First 3 minutes (guided first success, kept from v6)

1. Open → 3 choices. "Make a language" → name it (one field,
   sensible default filled) → canvas with one starter block and
   one tip.
2. Drag/type one keyword, place one block, press Run, see output
   in plain words. That is the whole first success: **≤ 3 minutes,
   skippable, resumable, keyboard-only path included**.
3. Celebration is small and warm (gold thread sweep + one plain
   sentence), never confetti cannons, never a modal blocking work.

### 5.2 Depth behind the quiet door

Command palette (Ctrl+K), "More" panel, and Advanced toggle expose:
full grammar controls, type system, stdlib packs, codegen options,
VS Code extension generator, package manager, gallery publishing,
benchmarks, capability matrix. All of it stays tested; the census
only governs the *default* surface.

### 5.3 Census

Stage 70 builds/refreshes the census (screens × primary actions ×
visible controls × words on screen). Every later stage reports its
census diff in PROGRESS. Default surface getting busier is a
regression even if each addition is "small".

---

## 6. Animation system

### 6.1 Rules

- Transform and opacity only. Animating width/height/top/left/
  margin in components is a lint failure (allowlist: canvas pan/zoom
  internals, panel resize drag, progress bars via scaleX).
- Durations: micro 120–180ms, panel 200–280ms, celebration ≤ 600ms.
  Easing tokens: `ease-out` family + one spring token for block
  settle; no linear except progress.
- Every animation interruptible: reversing mid-flight never jumps.
- `prefers-reduced-motion` and the in-app toggle both collapse
  motion to ≤ 80ms fades; gold thread becomes instant highlight.
  Reduced-motion state is screenshot-tested, not assumed.
- Frame budget: 60fps target on the CI-class machine for canvas
  pan/zoom with 200 blocks; long-task budget in §11. Animation
  must never block input: drag follows pointer 1:1, animation
  decorates state changes, not pointer tracking.

### 6.2 Catalog (minimum; stage 74 completes it)

| Moment | Motion |
|---|---|
| Button hover/press | lift 1px / press scale 0.98, gold hairline |
| Block pick up | scale 1.02, shadow deepens, socket hints glow |
| Block snap | settle spring ≤4px, gold thread flash on seam |
| Block reject (wrong socket) | gentle shake ≤6px once + plain-words reason |
| Panel open/close | glide 14px + fade, canvas untouched |
| Rail icon select | gold pill slides between icons |
| Tip appear/dismiss | rise 6px + fade |
| Run start | Run button progress sweep (scaleX) |
| Run success | gold thread sweep under output, one line of words |
| Error | output panel warm-red hairline, error line highlights |
| Save | save-state words cross-fade, tiny gold dot pulse once |
| Zoom/pan | direct manipulation, momentum only if it stays 1:1 honest |
| Theme/language switch | cross-fade ≤200ms, layout mirrors without jump-cut text |
| Empty states | one slow, subtle breathing illustration (opacity), stops under reduced motion |

### 6.3 Performance honesty

Animations measured with Playwright tracing / long-task observer in
stage 74 and 78; numbers in PROGRESS. "It feels smooth" is not
evidence. If a weak-system profile (CPU throttle 4×, §11) drops
frames, the animation simplifies automatically (fewer shadows,
no backdrop blur) — quality tiers, not jank.

---

## 7. Creator corner (About)

- Where: About dialog/panel, reached from the quiet overflow (⋯)
  and from Settings. Not on the home screen, not on the canvas,
  not a splash screen.
- What, exactly: a small quiet block — "Made by **Amin**" and
  "Telegram: **@mozrd**" (fa: «ساختهٔ امین» / «تلگرام: @mozrd»,
  with the handle kept LTR-isolated so bidi never mangles it).
  Version number and licence line live in the same About surface.
- How it looks: same paper/gold tokens, small type, no photo, no
  banner, no animation beyond the panel's normal glide. Discreet
  means a user who never opens About never sees it, and a user who
  does finds it in one glance.
- The handle is plain text (selectable/copyable). A link
  (`https://t.me/mozrd`) is allowed only if it opens externally via
  the Tauri shell with the standard confirm-free external-open
  path and passes the security checks; if that path is not already
  proven in the codebase, ship plain text in v7 and note it.
- Test: E2E opens About in fa and en, asserts the exact strings,
  asserts the handle renders LTR (geometry/bidi check), screenshot
  both. Copy rules (§9) apply: no "passionately crafted by…"
  nonsense. Just the name and the handle.

---

## 8. The vertical-letter bug: kill it, then make it impossible

### 8.1 What the bug is

Text in a narrow container collapses so each letter (or each
Persian glyph cluster) lands on its own line — a vertical column
of letters. It reads as broken, it has been seen by the owner, and
v7 treats it as a defect class, not a one-off glitch.

### 8.2 Known causes to hunt (stage 70 reproduces before fixing)

1. `word-break: break-all` or `overflow-wrap: anywhere` on UI text.
2. Flex/grid children with `min-width: 0` + tiny `flex-basis`, or a
   label squeezed by siblings until one character fits per line.
3. `writing-mode: vertical-*` or `text-orientation` leaking from a
   decorative element into real text.
4. Fixed narrow widths (px) on labels/tips/buttons that ignore
   font scaling, fa string length, or 200% zoom.
5. SVG `<text>` with manual per-character positioning, or canvas
   text measured with the wrong font before fonts load.
6. `letter-spacing` + `white-space: nowrap` overflow hacks,
   `text-overflow` without the required overflow/nowrap trio.
7. Bidi + narrow box: fa text with embedded LTR tokens (handles,
   code, numbers) wrapping per-cluster.
8. Panel resize below a sane min-width with no floor.

Stage 70 must reproduce at least one real instance in the current
build (screenshot + DOM path) or, if it cannot reproduce, say so
plainly in PROGRESS and still ship the prevention system below —
the owner saw it; "works on my machine" is not a verdict.

### 8.3 Prevention by construction

- **Text-layout primitives**: shared components (`Label`, `TipText`,
  `ButtonLabel`, `PanelTitle`, …) with safe defaults:
  `overflow-wrap: break-word` (never `break-all`/`anywhere` on UI
  prose), `hyphens: none` for fa, `min-inline-size` floors in `ch`
  units where a label must not crush, ellipsis + tooltip only as
  the last resort (§4.2 order: grow → wrap at words → truncate).
- **Lint rules** (stylelint or the existing token-lint script,
  extended): ban `word-break: break-all`, `overflow-wrap: anywhere`,
  `writing-mode: vertical` outside an explicit allowlist file with
  a comment saying why; ban fixed `width` < 8ch on text containers
  without a `min-inline-size` floor.
- **Panel floors**: every panel/tip/button has a min inline size
  derived from its longest fa/en string at 200% text scaling;
  resize handles respect the floor.
- **Font-load safety**: text measured/laid out after
  `document.fonts.ready` where JS measures text; `font-display:
  swap` with metric-compatible fallbacks so swap never reflows
  into a column.
- **Bidi isolation**: handles, code, numbers, and Latin keywords
  inside fa text wrapped in `<bdi>` / `unicode-bidi: isolate`;
  `dir="auto"` on user-named things (project names, keywords).

### 8.4 Regression tests (CI, blocking)

Screenshot matrix (Playwright, existing e2e harness extended):

- Languages: fa (RTL) × en (LTR). Themes: light × dark.
- Sizes: 1024×640, 1280×800, 1920×1080. Text scale: 100% and 200%.
- Screens: home, workspace empty, workspace with blocks, each
  panel open, tip visible, About (creator corner), error state,
  export flow, settings, gallery.
- Long-string fixtures: longest fa string, longest en string,
  project named with a very long fa word, keyword in fa + en mix,
  handle `@mozrd` inside fa sentence.

DOM geometry assertions (the part screenshots alone can't prove),
for every visible text element in the matrix:

- No text element renders with average line width < 3 characters
  while containing ≥ 8 characters (the vertical-column signature).
- No element's height exceeds `lines × line-height × 1.2` where
  lines are computed from Range rects.
- No horizontal overflow of the viewport; no clipped descenders
  in fa (bounding box vs scrollHeight check).

These assertions run on every CI build, not only in stage 78.
A failure names the element, screen, language, and size, and
attaches the screenshot. Flaky screenshot diffs are fixed by
stabilising (fonts, animations off in tests), never by deleting
the test or raising thresholds silently.


---

## 9. Words: human, natural, no AI-marketing voice

### 9.1 The rule

Every user-facing string — app UI, tips, errors, README (en/fa),
release notes, generated language docs, gallery text, installer
text — must sound like a person wrote it for another person.
Plain informal Persian; plain English. Short sentences. Concrete
verbs. If a sentence could be pasted onto any product's landing
page unchanged, it is banned.

### 9.2 Banned patterns (copy lint, stage 77)

English (case-insensitive, whole-phrase): "unlock", "supercharge",
"seamless", "seamlessly", "effortless", "effortlessly",
"revolutionary", "game-changer", "game changer", "cutting-edge",
"state-of-the-art", "world-class", "best-in-class", "powerful yet
simple", "simplicity meets power", "take your … to the next
level", "elevate your", "unleash", "delve", "dive into", "embark
on a journey", "in today's fast-paced world", "look no further",
"whether you're a beginner or a pro", "the ultimate", "all-in-one
solution", "robust solution", "leverage", "utilize" (use "use"),
"furthermore", "moreover" (in UI copy), exclamation-mark stacking,
emoji in UI strings, Title Case Every Word In Buttons.

Persian equivalents and calques (stage 77 finalises the list with
the actual strings found): «انقلابی», «بی‌نظیر», «فوق‌العاده
قدرتمند», «تجربه‌ای بی‌نقص», «سفری شگفت‌انگیز», «در دنیای پرسرعت
امروز», «همه‌کاره» as hype, «حرفه‌ای‌ترین», stacked «!»,
bookish/formal register where informal is promised («می‌باشد»,
«گردید», «لذا» in UI), and English hype words left untranslated
inside fa sentences.

The lint is a floor, not the whole job: stage 77 also does a full
human read-through of every screen in both languages, out loud in
the agent's head, rewriting anything that sounds like a brochure.

### 9.3 Voice examples (the target)

| Instead of | Write |
|---|---|
| "Unlock the power of language design!" | "Make your own programming language." / «زبان برنامه‌نویسی خودت رو بساز.» |
| "Seamlessly export to native executables" | "Turn it into a real .exe file." / «ازش یه فایل اجرایی واقعی بساز.» |
| "An error occurred during compilation" | "This line doesn't make sense yet: …" / «این خط هنوز معنی نمی‌ده: …» |
| "Your project has been saved successfully" | "Saved." / «ذخیره شد.» |
| "Are you sure you want to delete this?" | "Delete «name»? You can't undo this." / ««اسم» حذف بشه؟ برگشتی نداره.» |
| "Welcome to Syntaxia Studio, the ultimate…" | "Hi. Want to make a language?" / «سلام. می‌خوای یه زبان بسازی؟» |

Errors always: what happened, where, what to try next — in that
order, in words a beginner owns. Error catalogue
(`docs/error-catalog.md`) updated in the same stage as any string
change; codes stay stable, words get human.

### 9.4 Scope of the purge

- In-app strings (both languages, incl. aria labels, tooltips,
  empty states, onboarding, tips catalogue).
- `README.md`, `README.fa.md`, release notes template, CHANGELOG
  voice going forward (old entries stay as history; do not rewrite
  history to sound better).
- Generated docs/examples templates (what Syntaxia writes for a
  user's language) — a user's generated README must not sound
  like AI marketing either.
- Installer / About / update prompts.

---

## 10. Engineering: contracts, property tests, Rust, conformance

### 10.1 Rattle-style contracts

Every load-bearing function/module boundary gets a written
contract in code comments (Rust `///` / TS JSDoc) and, where the
stage file says so, a runtime/debug assertion:

```
requires: <what must be true before the call; caller's duty>
ensures:  <what the callee guarantees after; checked by tests>
```

Minimum contract set for v7 (stages add theirs):

| Boundary | Requires (sketch) | Ensures (sketch) |
|---|---|---|
| IR load/save | bytes are a project file or journal entry | valid IR or a plain-words error; never panic; save is atomic (temp+rename), journal append before replace |
| IR migration v(n)→v7 | IR validates at its own version | migrated IR validates at v7; no block/keyword/setting lost (count + hash of user content preserved) |
| Parser (user language) | token stream from lexer, any bytes | AST or diagnostics with spans; never panic; error recovery reports ≥1 useful error, not a cascade of 50 |
| Interpreter run | AST + stdlib pack set | result or plain-words runtime error; step limit honoured; no host access beyond granted permissions |
| Rust codegen | typed AST | compilable Rust or a named unsupported-feature error; no `todo!()`/stub in emitted code |
| WASM export | typed AST | module + glue, or named error; size reported honestly |
| Backend parity | same program, same inputs | interpreter = Rust = WASM outputs (conformance corpus) |
| Canvas geometry | window size, panel state | canvas ratio ≥0.85; panel open/close does not change canvas box |
| Text layout | any fa/en string in catalogue | no vertical-column signature (§8.4); no viewport overflow |
| Tips engine | trigger event, seen-set | ≤1 tip visible; seen tips don't refire; dismiss persists |
| Autosave | any edit | journal entry within debounce window; crash mid-save recovers last good state |
| Export flow | valid language | artifact + checksum + honest size, or named failure with next step |

Contract violations found by tests are bugs in the callee unless
the requires side was broken by the caller — the stage report says
which, with evidence.

### 10.2 Property-based tests

- Rust: `proptest` (already the house style where present; add
  where missing) for IR round-trip (generate → serialise → parse →
  equal), migration losslessness, parser never-panics on random
  bytes/token soup, lexer round-trip, codegen output parses as
  Rust (via `syn` or rustc check in CI where feasible).
- TypeScript: `fast-check` (add as devDependency in stage 70 if
  absent) for canvas geometry invariants over random window/panel
  states, tips-engine invariants over random event sequences,
  text-layout invariants over random fa/en strings from the real
  catalogue + generated long words, census max-3 over random
  screen states, undo/redo round-trips on the block model.
- Properties run in CI with fixed seed + shrinking; a found
  counterexample becomes a permanent regression test with the
  shrunk case committed. Case counts and seeds reported in
  PROGRESS, not inflated.
- Generators must generate *plausible* inputs (valid-ish IR,
  real catalogue strings) as well as garbage; pure random bytes
  alone prove little.

### 10.3 Rust and speed

- Heavy work stays in Rust: parsing, type checking, codegen,
  conformance runs, package/gallery indexing, search. UI thread
  never blocks on compiler work: Tauri commands are async,
  debounced, cancellable; stale results are discarded by
  generation counter, never applied over newer edits.
- No new heavy dependencies without a DECISIONS entry: what it
  replaces, size cost, licence. Bundle/installer size is a budget
  (§11), not a surprise at release time.
- Hot paths profiled before optimising (stage 75/78 numbers);
  optimisation without a before/after number is not claimed.

### 10.4 Conformance and capability honesty

- The conformance corpus (same program → same result on
  interpreter/Rust/WASM) grows in stage 75 with fa-keyword
  programs, edge numerics, string/Unicode cases, and stdlib pack
  coverage. A backend that cannot do something says so by name
  (capability matrix), never silently differs.
- `docs/capability-matrix.md` diff is part of every stage report.

---

## 11. Weak-system budgets (gates)

Reference weak system: 2-core CPU, 4GB RAM, integrated graphics,
HDD-class storage, Windows 10. CI proxies: throttled Playwright
profile + bundle/size scripts + Rust benches. Stage 70 records
v6 baselines; v7 must not regress beyond the stated tolerance,
and stage 78 must show improvement or a written, evidence-based
waiver.

| Budget | Gate |
|---|---|
| Cold start to interactive canvas | ≤ v6 baseline, target −15% |
| Idle RAM (empty project) | ≤ v6 baseline + 5% |
| Idle CPU (canvas open, no input, 60s) | ~0; no animation loops when idle/hidden |
| Canvas pan/zoom, 200 blocks, 4× CPU throttle | ≥ 30fps, no long task > 100ms from our code |
| Block drag latency | pointer-follow 1:1; no layout thrash (transform only) |
| Frontend bundle (gzip, initial) | ≤ v6 + 5%; Advanced/gallery/export lazy-loaded |
| Font payload | ≤ v6; subsets verified |
| Installer size | ≤ v6 + 5%, reported honestly in release notes |
| Typing keyword → diagnostics | ≤ 150ms debounce-to-result on reference profile for a small language |
| Run small program (interpreter) | first output ≤ 300ms after Run |

Backdrop blur, big shadows, and ambient animation are quality-tier
features: they turn themselves off on weak profiles (detected by
frame timing, with a manual override in settings). Pretty must
never mean slow on the machines Amin's users actually have.

---

## 12. Accessibility and i18n

- WCAG 2.2 AA target: contrast (both themes), focus visible
  (gold focus ring, never `outline: none` without replacement),
  full keyboard path for every mouse action (block drag has a
  keyboard equivalent: pick up / move / drop / cancel), screen
  reader names for every control (fa and en), aria-live for run
  output and save state (polite, not chatty).
- Axe checks in e2e (already `@axe-core/playwright`) extended to
  every screen in the screenshot matrix; zero critical/serious
  violations to pass stage 78.
- Text scaling 200% without loss of content/function; targets
  ≥ 40px in beginner surface (rail icons included, via padding).
- RTL is not "LTR flipped at the end": logical properties
  (`margin-inline-start`, `inset-inline-end`, …) everywhere;
  physical left/right in new CSS needs a comment justifying it.
  Icons that imply direction (back, export arrow) mirror; icons
  that don't (play, search) don't. Numbers, handles, code stay
  LTR-isolated. Jalali calendar where dates show in fa.
- Every new string lands in fa **and** en in the same commit.
  A missing translation is a CI failure (catalogue parity test),
  never a silent English fallback in the Persian UI.

---

## 13. Stages, evidence, and the truth rule

Stage map (details in `docs/stages/stage-7x.md`):

| Stage | Title |
|---|---|
| 70 | Truth audit v7: reproduce vertical-text bug, census, baselines, copy inventory |
| 71 | Design system 5.0: white-gold evolved, text-layout primitives, motion tokens |
| 72 | Canvas-first shell: slim bars, ≥85% canvas, floating panels, contextual tips |
| 73 | Block canvas depth: pan/zoom/snap/keyboard, tray, minimap, 200-block perf |
| 74 | Animation system: gold-thread catalog, reduced motion, frame budgets |
| 75 | Language & compiler depth: contracts, property tests, conformance, Rust speed |
| 76 | Playground, exports, gallery, generated docs; creator corner in About |
| 77 | Words pass: kill AI-marketing copy everywhere, copy lint, fa/en parity |
| 78 | Acceptance: beginner test, a11y/RTL/LTR matrix, weak-system gates, bug sweep |
| 79 | Release 7.0.0: version, installers, checksums, human release notes |

Truth rule (unchanged from v6, restated because it matters):
a stage is done **only** with pushed commit on `main` + green CI
(Ubuntu + Windows) with run links + PROGRESS entry carrying real
evidence (SHA, test counts from CI, screenshot paths, measured
canvas %, census diff, budget numbers). The agent's claim alone
is never evidence. Numbers are never inflated; stubs are never
shipped as features; screenshots/benchmarks CI did not produce
are never claimed.

Work rules: small steps, tests often, fix red CI first, stuck
>30min on one bug → note in PROGRESS, move on, return later.
Heavy builds on GitHub Actions, not the small server. Never
force-push, never delete repo/projects, never change server or
auto-pause settings, never disturb other agents. Owner-only
blockers (signing secrets, store accounts): finish everything
else, record honestly, continue.

Skills per stage are named in each stage file, drawn from the
repo's `.opencode/skills` set (stage-runner always;
architecture-guardian, compiler-guardian, type-system-checker,
codegen-parity, bug-hunter, test-engineer, cute-ux-guardian,
accessibility-checker, i18n-rtl-checker, docs-examples-writer,
performance-optimizer, security-auditor, release-manager,
growth-community). If a named skill is missing on the build
server, the agent recreates it from the repo copy or records the
gap in PROGRESS — it does not silently skip the discipline.

---

## 14. Queue and launch rules (how v7 starts)

At queue time (2026-12-24) every build server is busy: Muse's
server with the Pythonia update, app-01 with the BotForge update,
moz1 with NetNegahban, moz2 with Physia. Syntaxia v7 therefore
waits in a queue; it does not push anyone aside.

- These docs live on branch `next-mega-update-docs` until launch.
  CI must be green on the branch (via its pull request) before
  the queue is considered armed.
- A 15-minute watch checks whether Muse's server (Pythonia update
  verified complete) **or** app-01 (BotForge update verified
  complete) is free. "Free" means evidence: that project's final
  stage pushed + CI green + PROGRESS + release, **and** no agent
  process for it still working on that server. GitHub alone is
  not proof; the server itself is checked too.
- On the first verified-free server, in the same watch run:
  merge `next-mega-update-docs` into `main` (docs conflicts only;
  keep all prior PROGRESS evidence), push, verify on GitHub,
  launch the building agent at High
  (`tokenrouter-free/deepseek-v4.1-flash-1214-free#high`) with
  `prompts/master-prompt-v7.md`, verify the agent is alive and
  working on stage 70, and notify Amin in Persian.
- After launch the same watch becomes the normal supervision
  watch: every 15 minutes check server agent itself + GitHub
  commits/CI; red CI → read the log and force fix-first in the
  same run; dead/idle/stuck-thinking >20min → restart/continue
  at High with small-steps instruction; stage done only as §13;
  notify Amin in concise Persian on problem+fix, start, and
  completion; remove the watch only after v7 stages 70–79 **and**
  Release 7.0.0 are verified by evidence.
- moz1/moz2 are never used for Syntaxia and their auto-pause
  (30min) is never touched. `kumo-moz` on moz1 is never touched.
  If both candidate servers stay busy, the watch keeps waiting
  silently; waiting is correct behaviour, not a failure.

---

## 15. Risks and honest unknowns

| Risk | Mitigation |
|---|---|
| Canvas ≥85% fights panel usefulness on small windows | Overlay panels (§3.2), small-window rule (§3.4), measured not argued |
| Animation liveliness hurts weak systems | Quality tiers, frame budgets, transform-only (§6, §11) |
| Vertical-text bug not reproducible on demand | Prevention by construction + geometry regression regardless (§8) |
| Copy purge breaks tests that assert old strings | Update tests with strings in same commit; parity + lint gates |
| fa strings longer than en break slim bars | fa-first sizing, min-inline floors, 200% scale matrix |
| Property tests find deep compiler bugs late | Start stage 75 early in its window; counterexamples become regressions |
| Queue merges stale docs after long wait | Merge only docs; re-verify main head + CI at launch; stage 70 re-audits truth anyway |
| Signing secrets still owner-only at release | Ship unsigned honestly labelled, as v6 did; record blocker, never fake signing |

Unknowns stage 70 must answer with evidence, not opinion: current
real canvas %, where the vertical-text bug actually lives, how
much AI-voice copy exists (count), v6 perf baselines on the
throttled profile, and whether the rail should mirror in RTL.
