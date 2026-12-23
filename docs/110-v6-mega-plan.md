# Syntaxia Studio v6 — Mega Plan: Calm, Alive, Light, Deep (stages 60–69)

Status: ACTIVE. Supersedes the UI/motion/performance direction of v3/v4/v5
where they conflict. Builds on v5 (Release 5.0.0, commit `9754d90`); it does
not restart the product and it must not lose any v5 power.
Repo: https://github.com/khiyarusa/syntaxia-studio (public)
Owner order (2026-12-24, verbatim intent): a huge update — tidier, cleaner,
lighter, optimized, stronger, more advanced; a lively UI with many
animations; spacious and uncluttered; beautiful and professional. The
building agent writes the code; supervision only watches evidence.

Read together with:
- `AGENTS.md` (mission, non-negotiables, mandatory skills)
- `docs/111-auto-continue-v6.md` (autonomous working protocol)
- `prompts/master-prompt-v6.md` (the launch prompt, kept in-repo)
- `docs/stages/stage-60.md` … `docs/stages/stage-69.md` (one file per stage)
- `docs/100-v5-fix-plan.md` + `docs/104-v5-acceptance.md` (what v5 proved,
  and the beginner test v6 must keep passing while going deeper)

---

## 0. Why v6 exists, and what "better" means this time

Syntaxia's promise has never changed: **anyone can design a real programming
language with blocks — Persian or English keywords, a live playground,
native executables via Rust transpilation, WASM export, a VS Code extension
generator, auto docs/examples, gallery and packages — without compiler
knowledge, in a Scratch-cute white-and-gold Windows 10/11 app.**

v1–v4 built the power. The owner then tested the result and said his brain
hung: too crowded, too confusing. v5 answered with a radical clean shell —
one screen, max 3 choices, canvas ≥80%, advanced hidden, guided first
success in ≤3 minutes — and shipped Release 5.0.0 with measured evidence
(canvas 92.5% at 1280×800, 90.6% at 1024×640, 48/48 features reachable,
zero banned jargon in the default UI, axe-clean fa/en light/dark).

v6 is the next honest step. It is **not** "v5 plus more buttons". It is:

> The same calm one-screen studio, made **tidier, cleaner, lighter,
> faster, stronger and more advanced underneath** — with a **lively,
> animated, spacious, beautiful, professional** surface that feels like
> soft clay and warm light, never like a cockpit. A zero-knowledge
> beginner still makes their own tiny language print something within
> minutes, unaided, in Persian or English. An expert still reaches every
> deep capability — language design, type rules, standard library,
> debugger, native/WASM/VS Code export, gallery, packages — in at most
> two calm steps, and finds each of those capabilities genuinely deeper
> and more correct than in v5, not merely re-skinned.

Four words govern every decision in v6, in this order when they conflict:

1. **Calm** — spacious, uncluttered, one thing at a time, max 3 choices.
2. **Alive** — every button, panel, block and transition animates with
   intent; the app feels responsive and playful, never static or noisy.
3. **Light** — fast on a weak laptop, small installer, low RAM, lazy
   everything that is not on the first screen.
4. **Deep** — real language/stdlib/debugger/export strength, hidden until
   wanted, proven by conformance tests, never by inflated counts.

If a change makes the default screen busier, it is wrong even if it is
"more advanced". If a change makes the app prettier but slower on a weak
system, it is wrong. If a change adds depth that only exists as a stub, a
generated list, or a screenshot, it is fraud and the stage is not done.

### 0.1 What v6 is not

- Not a rewrite. The versioned Language Definition IR stays the single
  source of truth; generated code is never the source of truth.
- Not Electron, not a web page in a frame: Tauri 2, Rust core, React +
  TypeScript UI, Windows 10/11 as the product target. Linux/macOS exist
  for CI and tests only, never as a product requirement.
- Not a feature-count race. Deleting, demoting or merging UI is success.
  A smaller, clearer surface over a deeper engine is the whole point.
- Not an AI product. The finished tool must work fully offline with no
  connected AI. Local matching (intent bar, palette search) only.
- Not a graphics/game project. Playfulness serves language design.
- Not a numbers game: no auto-generated "500 examples", no hand-waved
  benchmarks, no stage claimed done on the agent's own word.

### 0.2 The one-sentence acceptance test (stage 68, screenshot-verified)

A zero-knowledge beginner, Persian or English, cold launch on a weak
laptop: sees one calm screen with at most 3 choices, follows the guided
path, names a language, picks a word for "print", snaps one block, presses
Run, sees output and a celebration — inside 3 minutes, with zero jargon,
zero hunting, zero dead ends — and every pixel of that journey animates
smoothly, while an expert can still open Advanced and reach the full
depth of the language engine in two steps.

---

## 1. Non-negotiable rules (violating any one = stage not done)

1. **One screen.** Exactly one main screen: the canvas. No dashboard, no
   tab bar of destinations, no sidebar of modes, no settings page that
   replaces the canvas. Everything else is a floating panel over the
   canvas, opened on demand, closed with Esc / click-outside / its own
   close button, and **never more than one panel open at once**.
2. **Max 3 choices.** Every default screen state shows at most 3 primary
   actions. Home/empty state is exactly 3 big cards: «زبان جدید بساز» /
   "Make a new language", «از نمونه شروع کن» / "Start from an example",
   «پروژه‌ام را باز کن» / "Open my project". Nothing else competes.
3. **Canvas ≥80%, target ≥88%.** Measured (not eyeballed) at 1280×800 and
   1024×640, fa and en, light and dark, home and studio and guided states.
   Panels float **over** the canvas; they never shrink, push or reflow it.
   v5 measured 92.5%/90.6%; v6 must not regress below 88% in any default
   state and must report the measured number per state in PROGRESS.md.
4. **Spacious by construction.** One spacing scale (4/8/12/16/24/32/48),
   generous white space as a design material, max 2 font sizes per panel,
   one radius family, one shadow family. If a panel needs a scrollbar on
   first open at 1024×640, it is too full: split, demote or delete.
5. **Advanced is hidden, not deleted.** Compiler options, type-system
   knobs, codegen targets, package manager, gallery publishing, VS Code
   export, WASM/native settings, raw IR, raw generated code: behind ONE
   quiet «پیشرفته» / "Advanced" entry plus Ctrl+K. A beginner never sees
   the banned words (§7.3) in default UI, tooltips, errors or aria labels.
6. **Plain language, fa + en, always both.** Every visible string passes
   the smart-12-year-old test. Persian is informal, warm, short — never
   dry machine translation. English is equally short. No string ships in
   one language only; key parity is a test, not a hope. RTL is
   first-class (logical CSS properties), not mirrored LTR.
7. **Guided first success ≤3 minutes.** First launch: 5 steps, one
   instruction on screen at a time, big highlight/arrow, «بعدی» / "Next":
   name your language → pick a word for "print" → drag one block →
   press ▶ Run → see output + celebration. Skippable, resumable, never
   blocking, never a modal wall of text. Returning users are never
   forced through it again.
8. **Alive: animation everywhere, with discipline.** Every button, card,
   panel, block, tray, toast, toggle, tab-inside-panel, list item and
   state change animates (§5 catalog is the contract). Motion is
   transform/opacity only, 120–320ms, spring-eased, interruptible, and
   fully replaced by instant/fade states under `prefers-reduced-motion`.
   Animation must never delay input, block a click, shift layout, or
   cost frames on a weak GPU. No animation is decorative noise: each one
   explains where something came from, where it went, or that it worked.
9. **Light and fast on weak systems.** Budgets in §6 are gates, not
   aspirations: cold start to interactive canvas <1.5s, interaction
   <50ms perceived, idle RAM <250MB, drag at 60fps transform-only, main
   bundle kept lean with Advanced/legacy lazy-loaded. Heavy work
   (parse/typecheck/codegen) stays in Rust via Tauri commands, debounced
   and cancellable; the webview never blocks on it. No new heavy
   dependency without a written justification in DECISIONS.md.
10. **Truth rule.** A stage is done only with: pushed commit on `main` +
    green CI (Windows + Ubuntu) + PROGRESS.md entry with evidence (SHA,
    CI run links, test counts, screenshot paths, measured numbers).
    The agent's own claim is never evidence. Never inflate numbers,
    never ship stubs dressed as features, never claim a screenshot,
    benchmark or test that CI did not actually produce.
11. **No regressions in power or data.** Everything v5 could do stays
    reachable (Advanced / Ctrl+K) and test-covered. Existing project
    files (including v4 IR2 fixtures) open, run and save losslessly.
    Autosave journal + atomic writes stay sacred: losing user work is
    the worst bug class. A panic in the compiler is a bug, always:
    user input produces friendly diagnostics, never crashes.
12. **Backends agree.** Interpreter, Rust-native and WASM backends must
    produce the same observable behaviour for the same language +
    program; the conformance suite is law. Benchmarks are published
    honestly, including losses. Sandbox first: untrusted languages and
    packages get permissions, not trust.

### 1.1 Conflict resolution order

When rules seem to conflict, resolve in this order and record the decision
in DECISIONS.md with the losing rule named:

1. Never lose user work / never crash on user input.
2. Beginner calm (rules 1–7) over expert convenience.
3. Weak-system lightness (rule 9) over visual richness (rule 8).
4. Correctness/conformance (rule 12) over new depth.
5. Depth hidden in Advanced over depth visible by default — always.

---

## 2. Truth audit first (stage 60) — measure before touching

v3 and v4 both claimed "simplification" and both failed the owner's test.
v5 succeeded because it measured. v6 therefore starts with an audit, not
with code. Stage 60 produces `docs/112-v6-audit.md` (+ machine-readable
`docs/112-v6-audit.json`) and **no UI changes** except fixes for outright
crashes/data-loss found during the audit.

The audit must measure, with evidence, at minimum:

- **Surface census:** every default-visible control per screen state
  (home, studio, guided 1–5, each floating panel), primary-action count
  per state, panel depth from canvas, duplicate entry points to the same
  feature, icon-only controls without plain labels.
- **Canvas share:** measured % per state × {1280×800, 1024×640} × {fa,en}
  × {light,dark}; list every state below 88%.
- **Jargon scan:** banned-word hits in default strings, tooltips, errors,
  aria labels, in both languages (extend the v5 guard, do not weaken it).
- **Animation census:** every interactive element classified as
  animated / partially animated / static; every animation classified as
  transform-opacity / layout-affecting / paint-heavy; long tasks and
  frame drops during drag, panel open, Run, and guided transitions.
- **Performance baseline:** cold start, time-to-interactive, idle RAM,
  main bundle raw+gzip, lazy chunk sizes, installer size, drag fps,
  parse/typecheck latency on a large language, on the CI runners and
  with CPU throttling that imitates a weak laptop (2 cores, 4GB).
- **Depth honesty check:** for each claimed capability (language features,
  stdlib packs, exports, gallery, packages, debugger, docs generator),
  state what is real, what is partial, what is a stub — with the test or
  screenshot that proves it. Inflated counts found here are corrected in
  docs in the same stage, not quietly left.
- **Screenshot baseline:** full matrix committed under
  `docs/screenshots/v6-baseline/` so later stages diff against truth.
- **Delete/demote/merge list:** concrete, ordered, each item naming the
  file(s) and the stage that will do it. This list is the v6 backlog;
  stages 61–68 must be traceable to it or to §3–§9 of this plan.

Audit exit gate: the numbers above exist in the repo, CI is green, and
the delete/demote list is approved by being written down — the agent does
not wait for the owner between stages (see auto-continue protocol).

---

## 3. Design system 4.0 — spacious, calm, white-and-gold, professional

Stage 61. One design system, token-driven, no one-off styles. The v5
white-and-gold identity is kept and refined: gold is an accent (≤5% of
pixels), never a background flood; warm neutrals carry the surface;
charcoal text; soft layered shadows; clay-like blocks.

### 3.1 Tokens (single source, tested)

- Colour: surface / surface-raised / surface-sunken, ink / ink-soft /
  ink-faint, gold / gold-ink / gold-soft, success / warning / danger
  (each with an ink-safe variant), focus ring, block category colours
  (8, colour-blind checked pairwise), dark-theme mirrors of all of the
  above. Contrast ratios are unit-tested (WCAG AA minimum, AAA for body
  text where feasible); a token change that breaks contrast fails CI.
- Spacing: 4/8/12/16/24/32/48 only. No magic margins. Panel padding
  ≥16, card padding ≥20, home card gap ≥24 at 1280×800.
- Radius: one family (12/16/20/28 + pill), blocks rounder than panels,
  panels rounder than inputs — hierarchy you can feel.
- Shadow: 3 elevations only (resting, floating panel, dragged block),
  warm-tinted, never pure black; dark theme uses border+glow instead of
  heavier shadow.
- Type: Inter (en), Vazirmatn + IBM Plex Sans Arabic (fa), JetBrains Mono
  only inside Advanced code/result. Scale 12/14/16/20/28/40; max 2 sizes
  per panel; line-height ≥1.5 for fa body; Persian digits + Jalali dates
  wherever numbers/dates are shown to fa users.
- Density: one comfortable density by default. Compact density may exist
  inside Advanced for experts; never the default, never shrinking default
  touch targets below 40px.

### 3.2 Components (each: tokens only, animated, a11y-complete)

Buttons (primary/ghost/quiet/danger), cards, floating panel shell, tray,
block, block socket/ghost, intent bar, command palette, toast, toggle,
segmented control, slider, text input, select, list row, empty state,
skeleton, progress whisper («قدم ۲ از ۵»), celebration, error banner with
«نشونم بده کجا» / "Show me where", mascot (golden fox from syntax glyphs,
animated idle/blink/celebrate, still under reduced motion).

Every component ships with: fa+en strings, RTL layout proof, keyboard
path, focus-visible ring, plain-language aria label, reduced-motion
state, light+dark screenshot, unit/component test. Missing any one of
the seven = not done, however pretty it looks.

### 3.3 Professional polish rules

- Alignment to the spacing grid everywhere; optical alignment for icons.
- Icons: one family, one stroke weight, labelled/tooltipped in plain
  words; never an icon-only mystery in default UI.
- Empty states: one sentence + one button + lots of air. Examples = 3
  by default, never a grid of 12 on first launch.
- Loading: skeletons matching final layout (no jump) or a calm whisper;
  never a spinner wall, never layout shift.
- Errors: one friendly sentence + one fix action. Raw stack traces, raw
  serde errors, raw compiler internals never reach default UI.

---

## 4. The one-screen shell, refined (stage 62)

- **Home = 3 choices.** Exactly the 3 cards of rule 2, big, animated on
  hover/press/focus, keyboard reachable in order; recent project (if
  any) as one quiet line under the cards — not a fourth competing card.
- **Studio = canvas + whisper chrome.** Always-visible chrome is only:
  Run ▶ (one big button), save-state whisper, Undo, Redo, fa/en toggle,
  Advanced (quiet, bottom corner), intent bar. Everything else floats.
- **Floating panels:** one at a time, spring in from their anchor,
  Esc/click-outside/close out, focus trapped politely and returned to
  canvas on close, `role="dialog"` + plain label, never covering Run or
  the guided instruction.
- **Intent bar:** «می‌خوای زبانت چیکار کنه؟» / "What should your language
  do?" — local matching only (offline, no AI), at most 3 most relevant
  blocks/actions, plain fa/en synonyms, keyboard-first.
- **Command palette (Ctrl+K):** every hidden feature findable by plain
  fa/en words; fuzzy match, recent first, Enter to run, Esc to leave,
  fully animated list. This is how hiding stays honest.
- **Focus mode (F):** hides even the tray; only canvas + Run. One key
  back, announced politely to screen readers.
- **Block tray, not warehouse:** bottom floating tray, max 7 blocks for
  the current context; «همهٔ بلوک‌ها» / "All blocks" opens a searchable
  floating sheet. Plain categories: «بگو» say, «بپرس» ask, «یاد بگیر»
  remember, «اگه» if, «تکرار کن» loop, «حساب کن» math, «بازی» game,
  «صدا و تصویر» sound & picture.
- **Live sentence preview:** as blocks snap, one plain sentence says what
  the program will do: «اول سلام می‌گه، بعد اسمت رو می‌پرسه.» / "First it
  says hello, then it asks your name." Real code is one click away in
  Advanced, never the default.
- **Run + result:** one big Run; output big and readable in a floating
  result panel; errors as one friendly sentence + «نشونم بده کجا»
  highlighting the guilty block with a gentle pulse. Run is cancellable;
  a long-running program never freezes the canvas.

---

## 5. Animation system — alive everywhere, disciplined always (stage 63)

Owner order: "lively UI, many animations". v6 delivers that as a system,
not scattered CSS: one motion token set, one spring family, one
reduced-motion switch, measured frame budgets.

### 5.1 Motion tokens

- Durations: micro 120ms (press/hover), standard 200ms (panel/tray/
  toast), expressive 320ms (celebration/guided/home). Nothing in default
  UI exceeds 400ms; nothing blocks input while moving.
- Easing: spring-like ease-out entrances, faster ease-in exits, gentle
  overshoot only for block snap and celebration.
- Properties: `transform`/`opacity` only in default UI. Animating
  width/height/top/left/margin is a CI-checkable offence (lint/test).
- Interruptible: every animation reverses mid-flight on the opposite
  action without jump or queue.
- Stagger: lists/cards 24–40ms, capped at 6 items; beyond that none.
- Reduced motion: `prefers-reduced-motion` + in-app Advanced toggle
  replace movement with instant state + ≤80ms fade; mascot/celebration
  still; drag ghost still tracks pointer (input, not decoration).
  Tested in e2e, not just coded.

### 5.2 Catalog contract

The table in §5.3 is the contract: trigger → motion → fallback → test.
Stage 63 is done only when every row is implemented, evidenced in CI
(screenshots / frame traces where feasible), and frame-budget tested.
"Many animations" means this catalog complete — not three hover effects
and a claim. New interactive elements added in stages 64–68 must add a
catalog row in the same commit or they do not ship.

### 5.3 Animation catalog

| Element | Trigger | Motion | Reduced-motion | Test |
| --- | --- | --- | --- | --- |
| Home card | hover/focus | lift 4px + shadow deepen + gold edge glow, 160ms | glow only | component+e2e hover screenshot |
| Home card | press | squash 0.98 then release spring | instant | component test |
| Home cards | first paint | rise+fade stagger 40ms ×3 | fade ≤80ms | e2e screenshot pair |
| Primary button | hover | lift 1px + brightness, 120ms | brightness only | component test |
| Primary button | press | scale 0.97, release spring | instant | component test |
| Ghost/quiet button | hover | background fade + label nudge 1px | background only | component test |
| Run button | hover/press | gold pulse ring + squash; press launches ripple | ring static | e2e |
| Run button | running | gentle breathing pulse + progress whisper | static label change | e2e long-run fixture |
| Floating panel | open | spring from anchor: translate+scale 0.96→1 + fade, 220ms | fade | e2e + frame trace |
| Floating panel | close | reverse, 160ms ease-in, focus returns to canvas | fade | e2e keyboard |
| Panel switch | open B while A open | A exits, B enters, never two mounted visibly | instant swap | e2e one-panel invariant |
| Block tray | appear/context change | slide-up spring; blocks stagger ≤6 | fade | e2e |
| Tray block | hover | lift + shadow + label tooltip fade | shadow only | component |
| Block drag start | pointer down+move | pick-up scale 1.03 + shadow, ghost follows transform-only | ghost only | e2e drag fps |
| Block drag over socket | hover valid target | socket glows, neighbours make room (transform) | glow only | e2e |
| Block drag over invalid | hover invalid | gentle shake 2px once + muted tint, no error text yet | tint only | e2e |
| Block snap | drop valid | snap spring + squash + soft gold flash + sentence preview updates | flash only | e2e guided |
| Block unsnap/remove | drag out / delete key | shrink+fade, gap closes smoothly, undo toast slides in | fade | e2e undo |
| Block select | click/keyboard focus | outline ring draws in, slight lift | ring instant | a11y e2e |
| Guilty block (error) | «نشونم بده کجا» | scroll/pan to block + 2 gentle pulses, then steady ring | steady ring | e2e error fixture |
| Intent bar | focus/typing | expand whisper, results stagger ≤3, highlight slides | fade | e2e fa+en |
| Command palette | Ctrl+K / type / arrows | panel spring, list highlight glides, rows stagger ≤6 | fade, highlight instant | e2e keyboard-only |
| Toast | appear/dismiss/undo | slide+fade in, auto-dismiss progress hairline, slide out | fade | component |
| Toggle | switch | knob spring slide, track colour crossfade | instant | component |
| Segmented control | select | thumb glides to segment | instant | component |
| Slider | drag/keyboard | thumb scales on grab, value bubble follows | bubble only | component a11y |
| Text input | focus/error | label floats, ring fades in; error: one gentle shake + sentence | ring only | component fa/en |
| List row | hover/select/remove | background fade; remove collapses via transform+fade | fade | component |
| Guided step | next/back | instruction crossfade+slide direction-aware (RTL mirrored) | fade | e2e fa+en |
| Guided highlight | step change | highlight ring glides to next target, arrow bounces softly | ring instant | e2e screenshots |
| Celebration | first Run success | mascot jump + gold confetti burst ≤900ms, skippable by any input | mascot still + text | e2e |
| Mascot | idle | blink + ear twitch every few seconds, pauses when tab hidden | still | component timer test |
| Result panel | output arrives | panel springs, output lines fade in order (cap stagger) | fade | e2e |
| Save whisper | saving→saved | dot pulse → check draw-in → fade to quiet | text change | component |
| Undo/redo | invoke | affected block flashes softly at its location | flash only | e2e |
| Language toggle fa/en | switch | whole UI crossfades, layout flips via logical properties, no jump | instant flip | e2e RTL matrix |
| Theme light/dark | switch | colour crossfade 200ms, no white flash | instant | e2e screenshots |
| Focus mode | F on/off | tray+chrome slide away/back, canvas breathes to full | instant | e2e |
| Skeleton | loading→loaded | shimmer (paused off-screen) then crossfade to content, zero layout shift | static skeleton | e2e CLS check |
| Empty state | appear | illustration/mascot fade-rise, button gentle pulse once | fade | screenshot |
| Advanced entry | hover/open | quiet button warms; Advanced panel springs like other panels | fade | e2e reachability |
| Gallery card | hover/open | lift + preview zoom 1.02 inside clipped frame | shadow only | screenshot |
| Export progress | building | step checklist ticks draw in sequence, cancel always visible | text steps | e2e mock export |
| Window resize | drag edge | canvas reflows without panel jump; panels re-anchor smoothly | instant | e2e 1024×640 |

### 5.4 Frame budget for motion

- Drag, panel open, guided transition: no long task >50ms on the main
  thread attributable to animation; frame time p95 ≤16.7ms on CI
  Chromium with 4× CPU throttle for the scripted drag/panel scenarios.
- `will-change` only during active animation, removed after; no
  permanent layers for every block (memory on weak GPUs).
- Animations pause when the window is hidden/minimised; timers (mascot
  blink, toast hairline) must not wake a sleeping laptop.
- Any animation found layout-affecting in stage 60 census is rewritten
  or deleted in stage 63; the census is re-run and diffed in PROGRESS.

---

## 6. Lightness & performance budgets (stage 67, gated from stage 60)

Weak-system reference: Windows 10/11 laptop, 2 cores, 4GB RAM, integrated
GPU, spinning-disk-class storage behaviour imitated by CI throttling.
Heavy builds run on GitHub Actions (Windows + Ubuntu runners), never on
the small build server. Budgets below are CI gates where measurable in
CI, and recorded measurements where they need real hardware honesty.


| Budget | Gate | Evidence |
| --- | --- | --- |
| Cold start → interactive canvas | <1.5s weak laptop; CI proxy budget recorded stage 60, tightened stage 67 | e2e timing annotation |
| Home → studio (new language) | <300ms perceived, panel/card animation overlaps work | e2e timing |
| Interaction latency (click→paint) | <50ms perceived for all default controls | e2e + long-task observer |
| Block drag frame time | p95 ≤16.7ms at 4× CPU throttle, transform-only | frame trace in e2e |
| Panel open/close | no long task >50ms; animation 220/160ms | frame trace |
| Idle RAM | <250MB after 5 min idle, mascot/timers paused hidden | recorded measurement + code audit |
| Main bundle (default route) | ≤ v5 baseline (~305KB raw / 88KB gzip) unless DECISIONS justifies; Advanced+legacy lazy | bundle size CI gate |
| Lazy chunks | Advanced, gallery, export, legacy workspace each separate; none in first paint | bundle report in PROGRESS |
| Installer size | recorded per release; growth >10% vs v5 needs DECISIONS entry | CI artifact size |
| Parse+typecheck (large language) | debounced, cancellable, off webview thread (Rust); UI stays responsive | Rust bench + e2e cancel |
| Run start (playground) | <200ms to first output for guided-size programs | e2e timing |
| Autosave | serialized, atomic, never blocks typing/drag; journal+backup protocol unchanged | storage tests |
| Search (intent/palette/blocks) | <16ms per keystroke on full catalog, local only | unit bench |
| Screenshot matrix runtime | CI job stays practical: parallelise, cache browsers/deps | CI duration in PROGRESS |
| Memory leak guard | open/close panels ×50, drag ×100: no monotonic heap growth trend | e2e heap sampling where available |

Lightness techniques expected (choose by measurement, record in DECISIONS):
route/panel-level code splitting; lazy Advanced/legacy/gallery/export;
tree-shaken icon set (no whole icon font); font subsetting with
`font-display: swap` and offline bundling preserved; image/screenshot
assets out of the app bundle; Rust-side caching of parse/typecheck keyed
by IR revision; debounced + cancellable Tauri commands; virtualised lists
only where a list can actually grow (gallery/packages), never as fashion;
no new heavy dependency without written justification. Deleting code is
a performance feature: dead v3/v4 surface found in the audit is removed,
not kept "just in case", once reachability tests prove parity.

---

## 7. Language & standard-library depth — stronger underneath (stage 65)

Depth lives behind Advanced and inside smarter blocks; the default canvas
stays calm. Every item below is real, tested, conformance-checked across
interpreter / Rust-native / WASM, with plain fa/en diagnostics.

### 7.1 Language design depth

- Keywords: full fa/en keyword sets, user-renamable per slot, collision
  detection (keyword vs identifier vs stdlib name) with friendly fix
  suggestions; Persian keyword spelling variants normalised honestly
  (ZWNJ handling documented and tested, never silently mangled).
- Values & types: numbers (int/float behaviour documented, no silent
  overflow surprises), text (Unicode/Persian-safe), truth values, lists,
  maps/records, optional/maybe values, functions as values where the
  design allows; typing mode (gentle/strict) explained in plain words in
  Advanced, enforced identically in all backends.
- Control: if/else, loops (count/while/for-each), break/continue in
  plain words, functions with parameters/return, recursion with a
  friendly stack guard (diagnostic, never crash), error handling blocks
  («اگه خراب شد» / "if something goes wrong") with plain messages.
- Design knobs (Advanced): operator symbols, comment style, block/text
  duality (every block program has an exact text form and round-trips),
  naming rules, feature flags with capability-matrix honesty — a disabled
  feature says so plainly, never silently drops code.
- Diagnostics: every error = one plain sentence + location + one fix
  action where a fix exists; error catalog fa/en complete; diagnostics
  never panic, never leak Rust/serde internals, never blame the user.

### 7.2 Standard library depth (hidden packs, plain block faces)

Packs (each: blocks + text API + docs + examples + conformance tests):
text (join/split/trim/contains/replace, Persian-aware), math (rounding,
random with seed honesty, min/max), lists & maps, time & date (Jalali +
Gregorian), files (sandboxed, permission-asked), ask/print IO, sound &
picture basics, game helpers (score/timer/sprites-lite), data (JSON
read/write plainly), network only behind explicit permission + Advanced.
A pack is "done" only with hand-written examples a beginner can run,
fa/en docs generated from the same source, and backend parity tests.
Auto-generated example counts are banned; quality examples beat counts.

### 7.3 Banned jargon in default UI (extend, never weaken, the v5 list)

AST, IR, codegen, transpiler/transpile, lexer, parser, token, WASM,
stdlib, grammar, runtime, compile/compiler (default UI says «بساز» /
"Make it" or «اجرا کن» / "Run"), bytecode, opcode, AST-node names, raw
type names, stack trace, exception class names. These words may exist in
Advanced (with plain explanations), docs for experts, and code — never
in default strings, tooltips, errors, aria labels, or guided steps.
The guard test scans fa+en default strings; adding a banned word to
default UI fails CI. Persian equivalents of the same jargon are equally
banned in default fa UI.

### 7.4 Plain-language examples (tone contract)

- Instead of "Syntax error: unexpected token" → «یه جای برنامه‌ات یه
  کلمه جا افتاده. نشونت بدم کجا؟» / "A word is missing somewhere in your
  program. Want me to show you where?"
- Instead of "Type mismatch: expected Int, got String" → «اینجا یه عدد
  لازم بود، ولی متن گذاشتی.» / "This spot needs a number, but you put
  text here."
- Instead of "Build succeeded" → «زبان‌ات ساخته شد! آماده‌ست.» /
  "Your language is made. It's ready."
- Instead of "Export to WASM" (default) → hidden in Advanced as
  «نسخهٔ وب بساز» / "Make a web version", with the technical name as a
  quiet subtitle for experts.

---

## 8. Playground, debugger, export, gallery (stage 66)

- **Playground:** Run is instant and cancellable; input («بپرس») prompts
  appear inline in the result panel, never as blocking dialogs; output
  is big, selectable, copyable, fa/en direction-aware (`dir="auto"`).
- **Visual debugger (Advanced-adjacent, calm):** step block-by-block,
  current block glows, watched values («یاد گرفته‌ها» / "Things it
  remembers") as plain cards, speed slider, pause/resume/stop; no
  call-stack jargon by default (expert view one click deeper).
- **Export, one calm flow each:** Windows app (native via Rust), web
  version (WASM), VS Code extension, docs+examples site, shareable
  project file. Each flow: ≤3 choices per step, progress checklist with
  cancel, honest unsigned/signing status, result panel with «بازش کن» /
  "Open it" + where it was saved. Heavy export work runs off the UI
  thread; failures are one plain sentence + retry, never a log dump
  (log available in Advanced for experts).
- **Gallery & packages:** browse = calm cards (3 visible emphasis, search
  by plain words), install = one button + permission sentence, publish =
  guided checklist; untrusted packages sandboxed with explicit
  permissions; offline behaviour honest (cached vs needs network said
  plainly). No account wall for local use, ever.
- **Docs/examples generator:** from the language definition itself;
  fa/en; examples runnable in one click; generated docs are labelled
  generated and regenerate deterministically (same input → same output,
  tested).

---

## 9. Accessibility, RTL, i18n (every stage; audited stage 68)

- WCAG 2 AA minimum (axe-clean in e2e on home, studio, guided, panels,
  result, Advanced, gallery), focus-visible everywhere, full keyboard
  path for guided + studio + palette + panels, logical tab order that
  matches visual order in both directions.
- Screen readers: plain fa/en labels, live regions for sentence preview,
  save state, Run output and errors; decorative glyphs `aria-hidden`;
  headings hierarchy sane (h1 home, h2 panels).
- RTL: logical CSS properties only for layout; icons that imply
  direction mirror, icons that don't, don't; numbers/dates Persian in
  fa; mixed fa/en content `dir="auto"`; zero horizontal overflow in the
  full screenshot matrix; ZWNJ-correct Persian strings reviewed as text,
  not as translation output.
- Motion sensitivity: reduced-motion honoured (§5.1); no flashing above
  safe thresholds; celebration skippable instantly.
- Touch/pointer: ≥40px default targets, drag works with pointer capture,
  keyboard alternative for every drag (pick up / move / drop with keys),
  no hover-only essential actions.

---

## 10. Screenshots & visual QA in CI (every stage from 60)

- Matrix: {home, studio, guided 1–5, tray, intent, palette, result,
  error, Advanced, gallery, export} × {fa,en} × {light,dark} ×
  {1280×800, 1024×640}, committed under `docs/screenshots/v6/`
  (baseline under `docs/screenshots/v6-baseline/` from stage 60).
- Deterministic capture: animations frozen or settled by test hooks
  (never flaky contrast scans), seeded data, fixed clock where dates
  show. A screenshot that CI did not produce must never be claimed.
- Visual diffs are reviewed by the agent each stage; intentional changes
  update screenshots in the same commit with a PROGRESS note naming
  what changed and why. RTL screenshots are part of CI, not an
  afterthought (standing AGENTS.md rule).

---

## 11. Stage map (60–69)


| Stage | Title | File |
| --- | --- | --- |
| 60 | Truth audit v6: census, baselines, delete/demote list | docs/stages/stage-60.md |
| 61 | Design system 4.0: spacious calm white-and-gold tokens & components | docs/stages/stage-61.md |
| 62 | One-screen shell refined: home=3, canvas≥88%, floating panels, intent, palette, focus | docs/stages/stage-62.md |
| 63 | Animation system: full catalog, motion tokens, reduced motion, frame budgets | docs/stages/stage-63.md |
| 64 | Block studio depth: tray, clay snap, keyboard drag, sentence preview, guided polish | docs/stages/stage-64.md |
| 65 | Language & stdlib depth (hidden): keywords fa/en, types, packs, plain diagnostics, conformance | docs/stages/stage-65.md |
| 66 | Playground, visual debugger, one-flow exports, gallery/packages, docs generator | docs/stages/stage-66.md |
| 67 | Lightness & performance: weak-system budgets, bundle/RAM/startup, Rust hot paths | docs/stages/stage-67.md |
| 68 | Beginner acceptance + a11y/RTL/fa-en audit + bug sweep + screenshot matrix | docs/stages/stage-68.md |
| 69 | Release 6.0.0: version, changelog, installers, release notes, README | docs/stages/stage-69.md |

## 12. Acceptance (stage 68 scripted + screenshot-verified; stage 69 ships)

1. Cold launch → home exactly 3 choices, calm canvas, zero banned jargon
   (automated scan), fa+en, light+dark, both sizes.
2. Guided path by scripted clicks AND by keyboard only, ≤3 minutes,
   ending in visible output + celebration, fa+en.
3. Canvas ≥88% measured in every default state (≥80% absolute floor),
   reported per state; no default state >3 primary actions (DOM count).
4. Animation catalog (§5.3) complete: every row implemented + tested;
   reduced-motion run of the guided path passes with movement replaced.
5. Every v5 feature reachable via Advanced or Ctrl+K (reachability
   checklist test, ≥ v5's 48/48, updated honestly for v6 additions).
6. Old project files (v4 IR2 fixture + v5 project) open, run, save
   losslessly; corrupt-file recovery preserves user work and explains
   plainly.
7. Conformance: interpreter/Rust/WASM agree on the conformance suite,
   including new stage-65 depth; diagnostics plain fa/en, zero panics
   on fuzzed user input.
8. Performance budgets (§6) met or honestly reported with DECISIONS
   entries; bundle/installer/RAM numbers in PROGRESS.md.
9. axe WCAG A/AA zero violations on the audited surfaces; RTL matrix
   zero overflow; fa/en string parity + jargon guard green.
10. CI green Windows + Ubuntu on the release commit; screenshots under
    `docs/screenshots/v6/`; Release 6.0.0 published (or owner-only
    signing blocker recorded truthfully, never faked).

## 13. Edge cases that must be handled, not discovered by users

The full edge-case register is §14 (generated table). Headlines:
corrupt/partial project files; autosave during crash/power loss; two
windows editing one project; keyword collisions and Persian ZWNJ
variants; enormous programs (10k blocks) staying draggable; infinite
loops (Run cancellable, friendly guard); recursion depth; division by
zero and float surprises explained plainly; file/network permission
denial; export to a read-only/full disk; gallery offline; package with
malicious permissions; language switch mid-guided-path; theme switch
mid-drag; window resized to minimum mid-panel; reduced-motion toggled
mid-animation; screen reader + RTL + keyboard-only combined path.
Each register row names: trigger, expected plain behaviour, test type.

## 14. Edge-case register


| Edge case | Expected plain behaviour | Test |
| --- | --- | --- |
| Corrupt project.json | preserve corrupt copy, load backup/journal, plain sentence + what was recovered | storage unit+e2e |
| Crash mid-autosave | journal protocol recovers newest valid revision, no silent loss | storage fault-injection tests |
| Power loss during export | partial output removed or clearly marked unfinished, retry offered | export e2e mock |
| Two windows, one project | second window warned plainly, no overwrite war, last-save state honest | e2e/manual note |
| Keyword = identifier collision | friendly diagnostic + one-click rename fix, fa/en | compiler tests |
| Persian keyword ZWNJ variants | normalisation documented, both spellings accepted or fix suggested, never mangled | lexer tests fa fixtures |
| Mixed fa/en keywords | allowed per design, sentence preview stays readable, dir=auto | e2e screenshot |
| 10,000-block program | drag stays transform-only, tray/search responsive, sentence preview debounced | perf e2e fixture |
| Infinite loop program | Run cancellable within 200ms, canvas never freezes, plain stopped message | e2e |
| Deep recursion | friendly guard diagnostic with location, no crash, all backends agree | conformance |
| Division by zero / float NaN | plain sentence in output/diagnostic, identical across backends | conformance |
| Huge text output | result panel caps render, copy-all still works, no freeze | e2e |
| Input prompt abandoned | cancel input stops program plainly, state clean for next Run | e2e |
| File permission denied | one plain sentence + how to allow, no raw OS error | e2e mock |
| Network pack offline | honest offline sentence, cached data labelled, retry | e2e mock |
| Export disk full/read-only | plain sentence + choose another place, partial file cleaned | export tests |
| Gallery offline / empty | calm empty state, local languages still fully usable | screenshot+e2e |
| Malicious package permissions | permission sentence before install, sandbox enforced, deny = nothing runs | security tests |
| Language switch mid-guided | step preserved, instruction re-renders fa/en, progress kept | e2e |
| Theme switch mid-drag | drag continues, ghost colours update, no drop loss | e2e |
| Resize to 1024×640 mid-panel | panel re-anchors, Run stays visible, no overflow | e2e matrix |
| Reduced-motion toggled mid-animation | animations settle instantly, state correct, no stuck panel | e2e |
| Keyboard-only everything | guided, drag alternative, palette, panels, Run all reachable, focus visible | e2e keyboard path |
| Screen reader + RTL | labels plain fa, live regions announce output/errors/save | axe + aria snapshot tests |
| Undo after delete + autosave | undo restores exactly, autosave revision monotonic | reducer+storage tests |
| Redo stack after new edit | redo cleared honestly, no zombie states | reducer tests |
| Old v4 IR2 / v5 project open | lossless round-trip deep-equal, runs, sentence preview correct | fixture e2e |
| Newer-format project file | plain 'made with a newer Syntaxia' sentence, file untouched | storage tests |
| Duplicate language name/id | plain collision sentence + suggested unique name | validation tests |
| Empty language name / emoji name | gentle validation, emoji allowed where safe, id slug honest | validation tests |
| Block dropped on canvas edge | clamped into view, never lost off-screen, undoable | e2e drag |
| Panel open + Run pressed | result replaces panel (one-panel rule), output visible | e2e |
| Esc during guided / palette / panel | closes topmost only, focus returns sensibly, progress kept | e2e keyboard |
| Ctrl+K with fa keyboard layout | palette opens, fa search matches plain synonyms | e2e fa |
| Long Persian strings in cards | wrap/clamp gracefully, no overflow, tooltip full text | screenshot matrix |
| Dark theme gold contrast | AA maintained, gold never text-on-gold | contrast unit tests |
| Weak GPU / software rendering | animations degrade to fades automatically if frame budget blows | perf e2e throttle |
| Installer on clean Windows VM | first launch guided path works, fonts offline, no admin surprise | CI Windows + release checklist |
| Signing secrets absent | unsigned installer labelled honestly, blocker recorded, never faked | release docs |
| CI flake (screenshot timing) | deterministic hooks, retry policy documented, no weakening assertions to pass | CI config review |

## 15. Working protocol (summary; full text in docs/111)

- Autonomous, stage by stage, earliest incomplete first; never merge,
  skip or rush stages; quality beats speed; small steps, short
  reasoning, tests often; stuck >30 min on one bug → note in
  PROGRESS.md, move on, return later. Do not circle.
- Heavy builds/tests on GitHub Actions (Windows + Ubuntu). The build
  server is small: do not run heavy local builds there when CI can.
- Commit + push after each stage (mid-stage if large). Fix red CI
  first, before new work. Never force-push, never delete the repo or
  user projects, never change server/auto-pause settings, never
  disturb other agents/projects sharing the server.
- A stage is done only per rule 10 (pushed + CI green + PROGRESS
  evidence). Milestone summary in PROGRESS.md every 5 stages.
- Owner-only blockers (signing secrets, store accounts): finish
  everything else, record honestly, continue. Stop only at Release
  6.0.0 completion or a blocker that makes all remaining stages
  impossible — recorded clearly in PROGRESS.md and pushed.
- Mandatory skills per AGENTS.md (stage-runner always; cute-ux +
  accessibility for UI; i18n-rtl for any user text; compiler/type/
  codegen guardians for engine work; performance-optimizer for hot
  paths; security-auditor for file/network/package; release-manager
  for packaging; bug-hunter before finishing a stage).

## 16. Risks & honest mitigations

- **Animation richness vs weak GPUs:** catalog + frame budgets +
  auto-degrade to fades; lightness outranks richness (§1.1).
- **Depth vs calm:** depth behind Advanced/palette with reachability
  tests; default-surface census re-run every stage, diff in PROGRESS.
- **Persian quality:** strings reviewed as informal Persian, ZWNJ and
  digits checked, screenshots read — not just key parity.
- **Backend drift:** conformance suite gates every engine change;
  a backend that cannot match says so in the capability matrix.
- **Scope creep:** anything not traceable to §2 audit or §3–§9 waits
  for v7; write it in PROGRESS as a candidate, do not build it now.
- **Flaky visual CI:** deterministic hooks from stage 60; never weaken
  an assertion to make a flake pass — fix the determinism.

---

*End of plan. Stage files are the executable contract; this plan is the
why and the boundaries. If a stage file and this plan conflict, this
plan's §1 rules win and the conflict is recorded in DECISIONS.md.*

## 17. Component inventory (stage 61 contract)

| Component | Visibility | Animation | A11y / test contract |
| --- | --- | --- | --- |
| Home card ×3 | default home | hover lift, press squash, stagger in | keyboard order, plain label, axe |
| Run button | default studio | pulse ring, squash, running breath | label fa/en, live output region |
| Save whisper | default studio | dot pulse → check draw → fade | live region polite |
| Undo/Redo | default studio | affected block flash | shortcuts in tooltip, disabled honest |
| fa/en toggle | default studio | UI crossfade, logical flip | aria-pressed, no layout jump |
| Advanced entry | default quiet corner | warm hover, panel spring | reachability test |
| Intent bar | default studio | expand, results stagger ≤3 | combobox semantics, fa/en synonyms |
| Block tray ≤7 | default studio | slide spring, block stagger | list semantics, keyboard pick |
| All-blocks sheet | floating panel | spring, search stagger | dialog label, Esc, focus return |
| Block + socket + ghost | canvas | clay snap, glow, shake invalid | keyboard drag alternative, plain aria |
| Sentence preview | default studio | crossfade on change, highlight part | live region, fa grammar |
| Guided instruction | guided only | slide direction-aware, ring glide | step announced, skippable |
| Celebration + mascot | first success/idle | jump+confetti / blink; still reduced | skippable, aria-hidden decor |
| Result panel | floating panel | spring, lines fade capped | output labelled, dir=auto, copyable |
| Error banner | floating/inline | gentle shake once, guilty pulse | plain sentence, show-me-where button |
| Command palette | Ctrl+K panel | spring, highlight glide | listbox semantics, fa layout |
| Advanced panel | floating panel | spring like all panels | grouped plain titles, reachability |
| Keyword editor | Advanced panel | row stagger, collision fix pulse | fa ZWNJ fixtures, plain labels |
| Type/feature knobs | Advanced panel | toggle/segmented glide | plain explanations, matrix honesty |
| Debugger panel | Advanced-adjacent | current block glow, value cards fade | keyboard stepping, announcements |
| Export flow | floating panel | checklist ticks draw, cancel visible | ≤3 choices/step, progress labelled |
| Gallery cards | lazy panel/route | lift, preview zoom clipped | search plain words, offline state |
| Package install | gallery flow | permission sentence fade, progress | sandbox deny path tested |
| Toast + undo | overlay | slide in/out, hairline timer | live region, keyboard undo |
| Toggle/segmented/slider | panels | knob/thumb spring glide | native semantics, value announced |
| Text input/select | panels/guided | label float, ring fade, error shake | visible label always, fa/en errors |
| Empty state | canvas/panels | mascot fade-rise, one button pulse once | one sentence + one button |
| Skeleton | loading | shimmer paused off-screen, crossfade | aria-busy, zero layout shift |
| Focus mode chrome | studio | tray/chrome slide away/back | announced, F toggles, Run stays |
| Docs/examples preview | Advanced/export | page fade, runnable example highlight | generated label, fa/en |

Every row: tokens only, fa+en strings, RTL proof, keyboard path,
focus-visible ring, plain aria label, reduced-motion state, light+dark
screenshot, component test. Missing any = not done (plan §3.2).

## 18. Screen-by-screen specification

Each screen: layout budget, choices, animation, plain fa/en anchor
string, a11y and evidence. A screen not matching its row is a bug.

### 18.1 Home / خانه

- Layout: 3 cards only; canvas share measured where applicable (≥88% target).
- Primary choices: ≤3, counted in DOM test; secondary actions quiet or in palette.
- Animation: card stagger-in, hover lift, press squash; transform/opacity only; reduced-motion = fade/instant.
- Anchor string: «زبان جدید بساز» / Make a new language — informal fa, short en, parity-tested, no banned jargon.
- RTL: logical properties, direction-aware motion, zero overflow at 1024×640.
- Keyboard: full path, visible focus, Esc behaviour defined, focus returns sensibly.
- Evidence: fa/en × light/dark screenshots both sizes + axe scan in CI.

### 18.2 Studio canvas / بوم

- Layout: canvas + Run + whisper chrome; canvas share measured where applicable (≥88% target).
- Primary choices: ≤3, counted in DOM test; secondary actions quiet or in palette.
- Animation: tray slide, block snap, sentence crossfade; transform/opacity only; reduced-motion = fade/instant.
- Anchor string: «اجرا کن» / Run — informal fa, short en, parity-tested, no banned jargon.
- RTL: logical properties, direction-aware motion, zero overflow at 1024×640.
- Keyboard: full path, visible focus, Esc behaviour defined, focus returns sensibly.
- Evidence: fa/en × light/dark screenshots both sizes + axe scan in CI.

### 18.3 Guided step / قدم راهنما

- Layout: 1 instruction + Next + skip; canvas share measured where applicable (≥88% target).
- Primary choices: ≤3, counted in DOM test; secondary actions quiet or in palette.
- Animation: ring glide, direction-aware slide; transform/opacity only; reduced-motion = fade/instant.
- Anchor string: «بعدی» / Next — informal fa, short en, parity-tested, no banned jargon.
- RTL: logical properties, direction-aware motion, zero overflow at 1024×640.
- Keyboard: full path, visible focus, Esc behaviour defined, focus returns sensibly.
- Evidence: fa/en × light/dark screenshots both sizes + axe scan in CI.

### 18.4 Block tray / سینی بلوک

- Layout: ≤7 blocks + All blocks; canvas share measured where applicable (≥88% target).
- Primary choices: ≤3, counted in DOM test; secondary actions quiet or in palette.
- Animation: slide spring, stagger ≤6; transform/opacity only; reduced-motion = fade/instant.
- Anchor string: «همهٔ بلوک‌ها» / All blocks — informal fa, short en, parity-tested, no banned jargon.
- RTL: logical properties, direction-aware motion, zero overflow at 1024×640.
- Keyboard: full path, visible focus, Esc behaviour defined, focus returns sensibly.
- Evidence: fa/en × light/dark screenshots both sizes + axe scan in CI.

### 18.5 All-blocks sheet

- Layout: search + plain categories; canvas share measured where applicable (≥88% target).
- Primary choices: ≤3, counted in DOM test; secondary actions quiet or in palette.
- Animation: panel spring, row stagger; transform/opacity only; reduced-motion = fade/instant.
- Anchor string: «دنبال چی می‌گردی؟» / What are you looking for? — informal fa, short en, parity-tested, no banned jargon.
- RTL: logical properties, direction-aware motion, zero overflow at 1024×640.
- Keyboard: full path, visible focus, Esc behaviour defined, focus returns sensibly.
- Evidence: fa/en × light/dark screenshots both sizes + axe scan in CI.

### 18.6 Intent bar

- Layout: 1 input, ≤3 results; canvas share measured where applicable (≥88% target).
- Primary choices: ≤3, counted in DOM test; secondary actions quiet or in palette.
- Animation: expand, highlight glide; transform/opacity only; reduced-motion = fade/instant.
- Anchor string: «می‌خوای زبانت چیکار کنه؟» / What should your language do? — informal fa, short en, parity-tested, no banned jargon.
- RTL: logical properties, direction-aware motion, zero overflow at 1024×640.
- Keyboard: full path, visible focus, Esc behaviour defined, focus returns sensibly.
- Evidence: fa/en × light/dark screenshots both sizes + axe scan in CI.

### 18.7 Command palette

- Layout: search + list, Ctrl+K; canvas share measured where applicable (≥88% target).
- Primary choices: ≤3, counted in DOM test; secondary actions quiet or in palette.
- Animation: spring, highlight glide; transform/opacity only; reduced-motion = fade/instant.
- Anchor string: «چی می‌خوای؟» / What do you want? — informal fa, short en, parity-tested, no banned jargon.
- RTL: logical properties, direction-aware motion, zero overflow at 1024×640.
- Keyboard: full path, visible focus, Esc behaviour defined, focus returns sensibly.
- Evidence: fa/en × light/dark screenshots both sizes + axe scan in CI.

### 18.8 Result panel

- Layout: output + Run again + close; canvas share measured where applicable (≥88% target).
- Primary choices: ≤3, counted in DOM test; secondary actions quiet or in palette.
- Animation: spring, lines fade capped; transform/opacity only; reduced-motion = fade/instant.
- Anchor string: «این شد نتیجه‌اش» / Here's what it did — informal fa, short en, parity-tested, no banned jargon.
- RTL: logical properties, direction-aware motion, zero overflow at 1024×640.
- Keyboard: full path, visible focus, Esc behaviour defined, focus returns sensibly.
- Evidence: fa/en × light/dark screenshots both sizes + axe scan in CI.

### 18.9 Error state

- Layout: 1 sentence + show-me-where + fix; canvas share measured where applicable (≥88% target).
- Primary choices: ≤3, counted in DOM test; secondary actions quiet or in palette.
- Animation: gentle shake, guilty pulse; transform/opacity only; reduced-motion = fade/instant.
- Anchor string: «نشونم بده کجا» / Show me where — informal fa, short en, parity-tested, no banned jargon.
- RTL: logical properties, direction-aware motion, zero overflow at 1024×640.
- Keyboard: full path, visible focus, Esc behaviour defined, focus returns sensibly.
- Evidence: fa/en × light/dark screenshots both sizes + axe scan in CI.

### 18.10 Advanced panel

- Layout: grouped plain titles, 1 panel; canvas share measured where applicable (≥88% target).
- Primary choices: ≤3, counted in DOM test; secondary actions quiet or in palette.
- Animation: spring, group stagger; transform/opacity only; reduced-motion = fade/instant.
- Anchor string: «پیشرفته» / Advanced — informal fa, short en, parity-tested, no banned jargon.
- RTL: logical properties, direction-aware motion, zero overflow at 1024×640.
- Keyboard: full path, visible focus, Esc behaviour defined, focus returns sensibly.
- Evidence: fa/en × light/dark screenshots both sizes + axe scan in CI.

### 18.11 Keyword editor

- Layout: slots fa/en + fix buttons; canvas share measured where applicable (≥88% target).
- Primary choices: ≤3, counted in DOM test; secondary actions quiet or in palette.
- Animation: row stagger, collision pulse; transform/opacity only; reduced-motion = fade/instant.
- Anchor string: «کلمه‌های زبان‌ات» / Your language's words — informal fa, short en, parity-tested, no banned jargon.
- RTL: logical properties, direction-aware motion, zero overflow at 1024×640.
- Keyboard: full path, visible focus, Esc behaviour defined, focus returns sensibly.
- Evidence: fa/en × light/dark screenshots both sizes + axe scan in CI.

### 18.12 Visual debugger

- Layout: step controls + remembered values; canvas share measured where applicable (≥88% target).
- Primary choices: ≤3, counted in DOM test; secondary actions quiet or in palette.
- Animation: current block glow, cards fade; transform/opacity only; reduced-motion = fade/instant.
- Anchor string: «قدم‌به‌قدم» / Step by step — informal fa, short en, parity-tested, no banned jargon.
- RTL: logical properties, direction-aware motion, zero overflow at 1024×640.
- Keyboard: full path, visible focus, Esc behaviour defined, focus returns sensibly.
- Evidence: fa/en × light/dark screenshots both sizes + axe scan in CI.

### 18.13 Export flow

- Layout: ≤3 choices/step + progress + cancel; canvas share measured where applicable (≥88% target).
- Primary choices: ≤3, counted in DOM test; secondary actions quiet or in palette.
- Animation: checklist ticks draw in; transform/opacity only; reduced-motion = fade/instant.
- Anchor string: «نسخهٔ نهایی رو بساز» / Make the final version — informal fa, short en, parity-tested, no banned jargon.
- RTL: logical properties, direction-aware motion, zero overflow at 1024×640.
- Keyboard: full path, visible focus, Esc behaviour defined, focus returns sensibly.
- Evidence: fa/en × light/dark screenshots both sizes + axe scan in CI.

### 18.14 Gallery

- Layout: calm cards + plain search; canvas share measured where applicable (≥88% target).
- Primary choices: ≤3, counted in DOM test; secondary actions quiet or in palette.
- Animation: card lift, preview zoom; transform/opacity only; reduced-motion = fade/instant.
- Anchor string: «زبان‌های بقیه» / Other people's languages — informal fa, short en, parity-tested, no banned jargon.
- RTL: logical properties, direction-aware motion, zero overflow at 1024×640.
- Keyboard: full path, visible focus, Esc behaviour defined, focus returns sensibly.
- Evidence: fa/en × light/dark screenshots both sizes + axe scan in CI.

### 18.15 Publish checklist

- Layout: guided steps, permission sentence; canvas share measured where applicable (≥88% target).
- Primary choices: ≤3, counted in DOM test; secondary actions quiet or in palette.
- Animation: step crossfade, tick draw; transform/opacity only; reduced-motion = fade/instant.
- Anchor string: «منتشرش کن» / Publish it — informal fa, short en, parity-tested, no banned jargon.
- RTL: logical properties, direction-aware motion, zero overflow at 1024×640.
- Keyboard: full path, visible focus, Esc behaviour defined, focus returns sensibly.
- Evidence: fa/en × light/dark screenshots both sizes + axe scan in CI.

### 18.16 Empty canvas

- Layout: 1 sentence + 1 button + air; canvas share measured where applicable (≥88% target).
- Primary choices: ≤3, counted in DOM test; secondary actions quiet or in palette.
- Animation: mascot fade-rise, pulse once; transform/opacity only; reduced-motion = fade/instant.
- Anchor string: «از اینجا شروع کن» / Start here — informal fa, short en, parity-tested, no banned jargon.
- RTL: logical properties, direction-aware motion, zero overflow at 1024×640.
- Keyboard: full path, visible focus, Esc behaviour defined, focus returns sensibly.
- Evidence: fa/en × light/dark screenshots both sizes + axe scan in CI.

### 18.17 Focus mode

- Layout: canvas + Run only; canvas share measured where applicable (≥88% target).
- Primary choices: ≤3, counted in DOM test; secondary actions quiet or in palette.
- Animation: chrome slides away/back; transform/opacity only; reduced-motion = fade/instant.
- Anchor string: (announced) «حالت تمرکز» / Focus mode — informal fa, short en, parity-tested, no banned jargon.
- RTL: logical properties, direction-aware motion, zero overflow at 1024×640.
- Keyboard: full path, visible focus, Esc behaviour defined, focus returns sensibly.
- Evidence: fa/en × light/dark screenshots both sizes + axe scan in CI.

## 19. Starter plain-language string catalog (fa/en)

Tone contract examples; the real catalog lives in code with parity +
jargon-guard tests. New strings follow this register or are rewritten.

| English | Persian (informal) |
| --- | --- |
| Make a new language | زبان جدید بساز |
| Start from an example | از نمونه شروع کن |
| Open my project | پروژه‌ام را باز کن |
| Run | اجرا کن |
| Next | بعدی |
| Back | قبلی |
| Skip | ردش کن |
| Done | تموم شد |
| Advanced | پیشرفته |
| All blocks | همهٔ بلوک‌ها |
| Show me where | نشونم بده کجا |
| What should your language do? | می‌خوای زبانت چیکار کنه؟ |
| Name your language | اسم زبان‌ات رو بذار |
| Pick a word for print | یه کلمه برای «بگو» انتخاب کن |
| Drag this block here | این بلوک رو بکش اینجا |
| You did it! | آفرین، شد! |
| Here's what it did | این شد نتیجه‌اش |
| Saving… | داره ذخیره می‌شه… |
| Saved | ذخیره شد |
| Try again | دوباره تلاش کن |
| Open it | بازش کن |
| Make the final version | نسخهٔ نهایی رو بساز |
| Make a web version | نسخهٔ وب بساز |
| Your language's words | کلمه‌های زبان‌ات |
| Things it remembers | چیزایی که یاد گرفته |
| Step by step | قدم‌به‌قدم |
| Other people's languages | زبان‌های بقیه |
| Publish it | منتشرش کن |
| Start here | از اینجا شروع کن |
| Focus mode | حالت تمرکز |
| Say | بگو |
| Ask | بپرس |
| Remember | یاد بگیر |
| If | اگه |
| Loop | تکرار کن |
| Math | حساب کن |
| Game | بازی |
| Sound & picture | صدا و تصویر |
| If something goes wrong | اگه خراب شد |
| A word is missing somewhere | یه کلمه یه جا جا افتاده |
| This spot needs a number | اینجا یه عدد لازم بود |
| Your language is made | زبان‌ات ساخته شد |
| Made with a newer Syntaxia | با یه سینتکسیای جدیدتر ساخته شده |
| Needs internet | اینترنت لازم داره |
| Works offline | بدون اینترنت هم کار می‌کنه |
| Allow files? | اجازهٔ فایل بدم؟ |
| Not now | الان نه |
| Allow | اجازه بده |
| Cancel | بی‌خیال |
| Close | ببند |
| Search | بگرد |
| Undo | برگردون |
| Redo | دوباره انجام بده |
| Step 2 of 5 | قدم ۲ از ۵ |

## 20. Test matrix (minimum, every stage where touched)

| Layer | Covers | Gate |
| --- | --- | --- |
| Unit (TS) | tokens, contrast, sentence builder, search, reducers, i18n parity | CI Ubuntu |
| Unit/property (Rust) | IR, lexer/parser, types, diagnostics fuzz, storage protocol | CI Ubuntu+Windows |
| Conformance | interpreter vs Rust-native vs WASM observable behaviour | CI, all backends |
| Component | every §17 component fa/en, keyboard, aria, reduced motion | CI Ubuntu |
| E2E Playwright | guided, drag, panels, palette, Run, errors, exports mocked | CI Ubuntu |
| Axe WCAG A/AA | home, studio, guided, panels, result, Advanced, gallery | zero violations |
| Screenshots | fa/en × light/dark × 1280×800/1024×640 matrix | committed, diffs explained |
| Perf | bundle gate, frame traces throttled, search bench, Rust benches | §6 budgets |
| Windows Tauri | build, installer artifact, IPC commands, clean-launch checklist | CI Windows |
| Fixtures | v4 IR2 + v5 projects lossless, corrupt recovery, newer-format refusal | unit+e2e |

