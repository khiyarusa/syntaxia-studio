# 81 — UX Audit (Syntaxia Studio v3, Stage 30)

Owner feedback on v2 (2026-12-23): the app was cluttered, repetitive and
harder than coding itself. This audit inventories every screen and control,
decides **keep / merge / hide-in-advanced / delete**, and records the
before/after targets used by stages 30–39.

Legend:
- **Keep** — clear beginner job, stays visible.
- **Merge** — same action/purpose as another control; one survivor remains.
- **Hide** — still reachable behind **More options** / **Advanced tools**
  (never deleted silently; where it went is listed).
- **Delete** — duplicate, dead or placeholder; no user value lost.

## 1. Screen inventory

### 1.1 Top bar (all screens)
| Control | Decision | Reason / destination |
| --- | --- | --- |
| Brand mark + tagline | Keep | Orientation ("Where am I?"). |
| Undo / Redo | Keep (editor) | Core recovery; labelled + shortcuts. |
| Save status | Keep (editor) | Plain "Saved" reassurance. |
| Browser preview / Windows app pill | Delete | Duplicated by the home notice and About; pure noise. |
| Quests button | Merge | Home "See examples" opens the same Learn dialog; editor keeps one entry under **More options → Learn**. |
| Copilot button | Hide | Expert helper; moved into **More options** in the editor. |
| Gallery button | Hide | Community gallery; moved into home **See examples → Shared languages** and editor **More options**. |
| Settings icon | Keep | Small, always available. |
| Shortcuts icon | Hide | Moved into Settings and `?` shortcut; reduces icon-only noise. |
| About icon | Hide | Moved into Settings → About. |
| Language toggle (EN/فارسی) | Keep | First-class bilingual requirement. |

### 1.2 Home screen (was "welcome")
| Control | Decision | Reason / destination |
| --- | --- | --- |
| Mascot + speech bubble | Keep (smaller) | Friendly, one sentence of guidance. |
| "Offline · No account needed" eyebrow | Delete | Decorative badge; trust text lives in About/footer. |
| Hero title + subtitle | Keep | Plain title, one short line. |
| "Make one with me" button | Merge | Becomes the home choice **Make a new language**. |
| "Explore quests" button | Merge | Becomes **See examples**. |
| 3-step first-run tour | Delete | Added a blocking tour before the user could act; the guided flow now teaches in context. |
| Starter template grid (11 cards + filters + chips + word counts) | Hide | Moved behind **Make a new language → Pick a ready-made language** (secondary path). Beginner default is the 5-step guided flow. |
| Template "Try it" + "Start with …" buttons | Merge | Template screen keeps one primary **Start with {name}**; *Try it* becomes a secondary option on that screen. |
| Template kind filter chips | Hide | Behind **More options** on the template screen. |
| Template file import/export zone | Hide | Behind **More options → Template file** on the template screen. |
| Browser preview notice | Keep (short) | Explains where files live; one line. |
| Recent project "Continue" | New (required) | One-tap return to the saved language. |

### 1.3 New-language flow (guided wizard)
| Control | Decision | Reason / destination |
| --- | --- | --- |
| Step counter + dots | Keep | Orientation. |
| Close / exit | Keep | Never trap a beginner. |
| Language name field | Keep | Step 1. |
| 5 base-purpose cards | Keep (3 primary cards + secondary row on wide screens) | Guided choices, one job per step. |
| 3 word fields | Keep | Step 3, each has a plain meaning label. |
| Live preview panel | Merge | Collapses into a **See a sample** disclosure on narrow screens; always readable by screen readers. |
| Live test button + output | Keep | Step 4, auto-runs once and can re-run. |
| "Word note" repeated twice | Delete | Duplicate hint at bottom of wizard. |
| Back / Next / Open my language | Keep | One filled primary button per step. |

### 1.4 Editor (beginner default)
| Area / control | Decision | Reason / destination |
| --- | --- | --- |
| Editor toolbar: language glyph/name/tagline | Keep | Orientation. |
| Share button | Hide | **More options → Share**. |
| Save template file | Hide | **More options → Save a copy**. |
| "Try another starter" | Keep | Secondary; returns to home/template screen. |
| "What to do next" card (3 numbered steps + 2 buttons) | Merge | Collapsed to a one-line next-step hint; removes duplicate button pair. |
| Live warnings banner | Keep | Friendly, non-blocking, one action. |
| Palette sidebar (search, categories, favorites) | Hide | Duplicate navigation of the same word fields; available under **More options**. |
| "About your language" card | Keep | Primary beginner job. |
| "Shape your language" (layout choice only) | Keep | One simple choice; advanced design controls stay advanced. |
| Packs / Packages / Native / Web export / VS Code | Hide | Already expert-only; now behind **More options → Advanced tools** instead of a persistent Advanced preference dependency. |
| Block studio | Keep | Scratch-true building; advanced block tools stay inside its panel. |
| "Write your program" parser panel | Merge | Beginner sees one program box + Try it; parse status/AST/tokens/advanced toggles live in **More options**. |
| Playground ("Try it") | Keep | Primary action: one filled **Run program** button. |
| Docs panel (guide/reference/cookbook/export) | Hide | **More options → Guide & reference**. |
| Mascot sidebar | Keep (compact) | One friendly status line. |
| Sample preview card | Hide (beginner) | Duplicated by the real program box; stays in advanced. |
| Checkup card | Keep | Plain errors with fix buttons; visible next to Try it. |
| Expert JSON panel | Hide | Behind **More options → Advanced tools**. |
| Status bar footer | Keep (plain) | Date + app version, no jargon. |

### 1.5 Dialogs
| Dialog | Decision | Reason |
| --- | --- | --- |
| Display settings | Keep, split Simple / Advanced | Stage 32 split; beginner sees theme, language, text size basics. |
| Learn (quests + examples) | Keep | Home "See examples" + More options. |
| Community gallery | Keep | Reachable from Learn tab and More options. |
| Copilot | Keep (advanced) | Offline helper; More options. |
| Share | Keep (advanced) | More options → Share. |
| About | Keep | Reachable from Settings/footer. |
| Shortcuts | Keep | Reachable via `?` and Settings. |
| First-run tour | Delete | Replaced by guided flow. |

### 1.6 Error surfaces
| Surface | Decision | Reason |
| --- | --- | --- |
| Human error card | Keep + improve (Stage 35) | Plain title, what happened, what to do, one-click fix, collapsed details. |
| Live warnings banner | Keep | Non-blocking; saves continue. |
| Runtime diagnostics mapped to block/line | Keep + improve (Stage 35) | Block highlight and line jump. |
| Focused beginner error mode | New (Stage 35) | One plain problem at a time with "Fix it for me" and "Show me where". |

## 2. Metrics — before / after targets

Counts are controls visible without opening a dialog on the default English
screen; "primary choices" = distinct filled/navigation actions offered to a
beginner at once.

| Metric | v2 before | v3 target | Evidence |
| --- | --- | --- | --- |
| Screens to first run | 1 crowded screen, ~44 controls | Home (≤5 controls) → guided (≤3/step) → try | Stage 31/33 tests, screenshots |
| Home controls | ~44 (11 cards, filters, import/export, tour, 3 top-bar buttons + utilities) | **≤ 7** (3 choices + settings + language toggle + logo + footer) | Stage 31 test counts |
| Home primary choices | 5+ filled/secondary actions | **3** | Stage 31/32 test |
| Beginner editor visible controls | ~70+ (palette, parser status, docs, sample, 3 toolbars) | **≤ 3 primary actions** (Run, Save status, More options), all advanced in ≤2 clicks | Stage 32 test |
| Clicks to first run | template → Try it → Run (3 plus scanning 11 cards) | guided: name → next → next (auto test) → open (4 guided clicks, auto-run) | Stage 33 scripted walkthrough |
| Banned jargon words in UI | present (`IR v1`, `JSON`, `parser`, `AST`, `tokens`) | **0** in beginner UI (advanced-only technical details allowed behind disclosure) | Stage 34 banned-words test |
| Common mistakes with human fa/en message + fix | partial | **≥ 30** corpus entries, each fa/en with what/why/fix | Stage 35 corpus test |
| Main JS bundle | 437.22 kB (121.65 kB gzip) | **≤ 400 kB main / lazy advanced dialogs** or documented budget | Stage 36 build report |
| Screen switch perceived | not measured | **< 100 ms** | Stage 36 benchmark test |
| Unlogged removals | n/a | **0** (every hide/delete logged in this file) | Review |

## 3. Stage-by-stage execution map
- **Stage 30 (this file):** audit + safe deletions (decorative badge, mode pill,
  first-run tour removed from beginner home, duplicate hints removed).
- **Stage 31:** one-screen home with 3 big choices + small settings/language.
- **Stage 32:** "More options" on editor/template/settings; collapsed advanced
  panels; remembered state; choice-budget tests.
- **Stage 33:** guided first language (resume, skip/exit, highlight target,
  celebration, save) <5 min.
- **Stage 34:** plain-language copy fa/en, banned-words CI test, string audit.
- **Stage 35:** human error corpus (≥30), runtime error → block/line mapping,
  Fix it for me / show me where, no stack traces.
- **Stage 36:** performance budgets + lazy-loading + measurements.
- **Stage 37:** bug sweep and regression tests.
- **Stage 38:** scripted unaided usability scenarios fa/en + report.
- **Stage 39:** 3.0.0 release notes and final metrics.

## 4. Before measurements (2026-12-23)
- Unit/component tests: 348 tests / 30 files.
- Main JS bundle (v2.0.0): 437.22 kB raw / 121.65 kB gzip.
- CSS: 26.35 kB main + 137.22 kB share (25.83 kB gzip share).
- Visible controls on v2 welcome (DOM count, excluding header/footer):
  44 buttons/inputs across hero, tour, filters, 11 template cards, file zone.
- Beginner editor default sections visible simultaneously: About your
  language, Shape your language, Block studio, Write your program, Try it,
  Guide & reference (docs), mascot, sample, checkup = 9 stacked cards.

## 5. After measurements (Release 3.0.0, 2026-12-23)
| Metric | v2 before | v3 after |
| --- | --- | --- |
| Home visible primary choices | 5+ (hero + tour + template grid + import/export) | **3 big choices** + small settings/language toggle |
| Home controls (excluding top bar/footer) | ~44 | **3 buttons** (mascot/title/notice are not controls) |
| Beginner editor stacked cards visible | 9 | **About + Shape + Block studio + Check code + Try it + compact mascot/checkup**; word toolbox, docs, sample, exports, packs, packages, expert file all inside More options (≤2 clicks) or advanced |
| Template export/import | always visible toolbar/file zone | collapsed behind **More options** |
| Settings | one long list | Simple theme section + **More settings** disclosure |
| Banned jargon in UI strings fa/en | present | **0** (CI-enforced) |
| Smallest first-run path | template grid → Try it → Run | home → Make a new language → guided → auto live test → Open → Run (~5 s scripted) |
| Main JS bundle | 437.22 kB / 121.65 kB gzip (v2) | **355.92 kB / 100.45 kB gzip** |
| E2E flows | 51 | 54 (foundation aligned + 2 v3 usability scenarios + visual baselines) |
