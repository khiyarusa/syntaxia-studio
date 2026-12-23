# Stage 50 — Truth audit & clutter census

Date: 2026-12-23. Measured on the v4.0.0 build in `dist/` with real Playwright
Chromium DOM measurements (`scripts/v5_census.mjs`), viewports 1280×800 and
1024×640, English and Persian, light and dark. Raw data:
[`docs/102-clutter-census.json`](102-clutter-census.json). Screenshots:
`docs/screenshots/v5-before/` (32 PNG files, 5.0 MB).

## 1. Owner verdict reproduced in numbers

The v4 editor is not a one-screen app. On a 1280×800 screen it is 4,972 px tall
(English) / 5,094 px tall (Persian), shows **50 visible buttons** and **8 card
panels** before any advanced toggle, and the actual canvas covers only **12.0%**
of the viewport (EN) / **11.9%** (FA). At 1024×640 the canvas coverage is still
only 33.3% / 29.1%. That is the measured cause of the "brain-hang" verdict.

## 2. Per-state census (EN/FA, light/dark, both sizes)

Theme does not change layout counts. Full 32-row data is in the JSON; this
table is the complete measured summary (each row is identical in light/dark and
EN/FA except the small canvas % differences shown in parentheses).

| State | Viewport | Primary actions | Visible buttons | Visible panels | Jargon hits | Canvas % of viewport | Page height | H-overflow |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Home | 1280×800 | 1 | 6 | 0 | 0 | 59.8% (fa 59.6%) | 1150 / 963 | 0 |
| Home | 1024×640 | 1 | 6 | 0 | 0 | 72.5% (fa 72.2%) | 1077 / 958 | 0 |
| Create / starters | 1280×800 | 2 | 27 | 0 | 0 | 76.1% (fa 75.8%) | 1902 / 1866 | 0 |
| Create / starters | 1024×640 | 2 | 27 | 0 | 0 | 79.3% (fa 78.9%) | 2023 / 2020 | 0 |
| Guided wizard | 1280×800 | 1 | 7 | 1 | 0 | 76.1% (fa 75.8%) | 1029 / 1034 | 0 |
| Guided wizard | 1024×640 | 1 | 7 | 1 | 0 | 79.3% (fa 78.9%) | 1025 / 1030 | 0 |
| Editor | 1280×800 | 1 | 50 | 8 | 0 | **12.0%** (fa 11.9%) | **4972 / 5094** | 0 |
| Editor | 1024×640 | 1 | 50 | 8 | 0 | **33.3%** (fa 29.1%) | **3572 / 3592** | 0 |

Measured primary actions:
- Home: `Make a new language` (single filled card).
- Create: `Make one with me` + `Pick a starting language`.
- Guided: `Next`.
- Editor: `▶ Run program`.

Notes:
- The jargon scan found **0 banned words in default visible body text**, so
  the problem is visual density and competing panels, not vocabulary. The
  banned-word guard is still enforced so v5 cannot regress.
- Canvas coverage is the intersection of the main canvas (`editor-canvas`,
  `home`, `create-screen`, `guided-wizard`) with the viewport. Home/create are
  taller than the viewport and still fail the ≥80% rule at 1280×800.

## 3. Dead / duplicate / demote candidates (no behavior deleted)

| Candidate | Evidence in v4 | v5 action |
| --- | --- | --- |
| 8 stacked editor cards all visible at once | Editor census: 8 panels, 4972 px tall | Keep one canvas; move each card into one floating panel opened on demand (max 1 open) |
| `More options` + `advanced` toggle + palette sidebar + editor toolbar all persistent | 50 editor buttons; duplicate discovery paths | Replace with one quiet `Advanced` entry + Ctrl+K palette |
| Home 3rd choice "See examples" opens a 3rd screen with template grid | 27 buttons on create screen | Home = 3 big cards; examples = exactly 3 runnable cards inside a floating sheet |
| Two "start" paths (template start vs Try it) shown side by side | TemplatePicker 27 buttons | Keep both actions but only after picking one of 3 example cards or through Advanced |
| `QuestCoach` + `LearnDialog` + `NextSteps` + `DocsPanel` all visible as learning surfaces | 4 separate teaching entry points | Single `Help`/learning entry in Advanced/palette; guided path is the default teacher |
| Duplicate language toggles and settings icon in top bar | TopBar has settings + language; footer has meta | Slim top bar: project name, Run, Save, Undo, Redo, fa/en, Advanced; settings inside Advanced |
| Old `status-bar` meta (date + version) | Footer always visible | Remove from default canvas; live in About/Advanced |
| `PaletteSidebar` and `BlockStudio` palette and `Exec` code panels | 3 word/block discovery surfaces | One bottom block tray (≤7) + "All blocks" sheet; word palette in Advanced |
| `design/density` density switch | Extra setting irrelevant to beginners | Keep stored preference readable, remove from default settings UI |
| `sample` code preview + `parser` panel + `playground` source editor | 3 code surfaces in default editor | Sentence preview default; real code inside Advanced |

No components are deleted in stage 50; all v4 behavior remains. Stage 56 will
delete only orphaned styles/components after the reachability checklist passes.

## 4. v4 feature inventory → v5 reachability checklist

This is the source list for stage 55's automated reachability test. "Current
entry point" is the v4 UI; "v5 home" is either default canvas, Advanced vault
or Ctrl+K palette.

| # | v4 feature | Current entry point(s) | Duplicate? | v5 home |
| --- | --- | --- | --- | --- |
| 1 | Home (new / continue / examples) | `.home-choice` ×3 | No | Home = 3 big cards |
| 2 | Create from 11 starters | Make new → TemplatePicker | Partial (Try it) | New language card → 3 calm choices / Advanced |
| 3 | Guided 5-step creation + resume + skip | More options / create screen | No | Guided first success (home card 1) |
| 4 | Template export/import drag-drop | TemplatePicker `template-more` | No | Advanced → Files |
| 5 | Identity editor (name, taglines, 9 words) | Editor canvas | No | Advanced → Language editor |
| 6 | Keyword language toggle + fa/en words | IdentityEditor | No | Advanced → Language editor |
| 7 | Word toolbox search/pins/categories | PaletteSidebar | Yes (BlockStudio palette) | Advanced → Language editor |
| 8 | Typing strictness / syntax style / operators | DesignerPanel | No | Advanced → Language options |
| 9 | 9 feature toggles | DesignerPanel | No | Advanced → Language options |
| 10 | Custom structs/enums/unions/types editor | DesignerPanel → TypesEditor | No | Advanced → Language options |
| 11 | Grammar options / word-rule settings | GrammarPanel | No | Advanced → Language options |
| 12 | Grammar text import (BNF-like) | GrammarImportPanel | No | Advanced → Language options |
| 13 | Standard-library packs (13 toggles) | PacksPanel | No | Advanced → Language options |
| 14 | Offline package manager install/remove/helpers | PackagesPanel | No | Advanced → Packages |
| 15 | Block canvas / 10 block kinds | BlockStudio | Yes (tray + palette) | Canvas tray (≤7) + All blocks |
| 16 | Blocks find/minimap/zoom/big-canvas | BlockStudio toolbar | No | Canvas toggle / Advanced |
| 17 | Blocks copy/paste/duplicate/comment/undo | BlockStudio actions | No | Canvas + tray keyboard actions |
| 18 | 2,000-block virtualization | BlockStudio rendering | No | Canvas (virtualized) |
| 19 | Source editor + RTL code toggle | ParserPanel | Yes (Playground source) | Advanced → Code |
| 20 | Code check + AST/tokens technical view | ParserPanel details | No | Advanced → Code |
| 21 | Run/output + variables + time-travel trace | PlaygroundPanel | No (run button duplicated) | Big Run + result panel; trace in Advanced |
| 22 | Live run as you type / debugger breakpoints | PlaygroundPanel (advanced) | No | Advanced → Debugger |
| 23 | Permission prompt Allow/Deny | PlaygroundPanel | No | Result panel (when needed) |
| 24 | One-click friendly fixes / checkup | ChecksPanel + live warnings | Yes (3 surfaces) | Result panel + guided highlight |
| 25 | Human error cards + show-where + ELI5 | HumanErrorCard | No | Friendly error + show me where |
| 26 | Live sample in user's language | SamplePreview | Yes (sentence preview) | Live sentence preview; code in Advanced |
| 27 | Expert language file JSON | ExpertPanel | No | Advanced → Language file |
| 28 | Native Rust/Windows build | NativePanel | No | Advanced → Exports |
| 29 | Web/WASM export | WebExportPanel | No | Advanced → Exports |
| 30 | VS Code extension/VSIX | VscodePanel | No | Advanced → Exports |
| 31 | Docs & runnable examples generator | DocsPanel | Yes (LearnDialog examples) | Advanced → Guide & docs |
| 32 | Export `.syntaxia.json` copy | More options → Save a copy | No | Advanced → Files |
| 33 | Share link + embed snippet | ShareDialog | No | Advanced → Share |
| 34 | Offline copilot (keywords/problems/examples/review/chat) | CopilotDialog | No | Advanced / Ctrl+K → Copilot |
| 35 | Community gallery, ratings, queue, bundles | GalleryDialog | No | Advanced → Gallery |
| 36 | Quests (13), hints, certificate | LearnDialog + QuestCoach | Partial | Advanced → Learn |
| 37 | 14 runnable examples | LearnDialog examples tab | No | Home card 2 = 3 examples; rest in All examples |
| 38 | Display settings (theme, numerals, contrast) | PreferencesDialog | No | Advanced → Settings (simple group first) |
| 39 | Density / adaptive quality | PreferencesDialog | Yes (automatic fallback) | Advanced → Settings |
| 40 | Sound toggle / confetti | I18n settings + Confetti | No | Advanced → Settings; sound off default |
| 41 | Keyboard shortcuts dialog | More options + `?` | No | Ctrl+K / `?` / Advanced |
| 42 | About / version / offline guarantees | More options → About | No | Advanced → About |
| 43 | Undo / redo (100 steps) | TopBar + keys | No | Top bar + keys |
| 44 | Crash-safe autosave + journal recovery | TopBar save status + banner | No | Top bar Save + banner |
| 45 | Replace confirmation | ConfirmDialog | No | Keep |
| 46 | Language switch EN/FA + RTL + fonts | LanguageToggle | No | Top bar fa/en + home one-tap pick |
| 47 | First-launch welcome / simpler home | Welcome flows | Partial | Guided path + one-tap language pick |
| 48 | Offline/no-account guarantees | About + footer | No | Advanced → About |

Cross-checked against `README.md`, `README.fa.md`, `docs/capability-matrix.md`
and every component under `src/components/`. 48/48 v4 surfaces are listed.

## 5. Automated guards added

`src/v5Guards.ts` + `src/v5Guards.test.ts`:
- `V5_BANNED_JARGON` / `findV5Jargon` — rule-4 banned list in EN + FA.
- `countPrimaryActions` — max-3 primary-action DOM helper.
- `measureCanvasCoverage` — canvas-vs-viewport percentage helper.
- 3 passing guard tests + 1 todo that becomes an enforced app-level assertion
  in stage 51/52.

## 6. Stage 51 priorities (from measurements)

1. Replace the 8-card editor with a single canvas ≥80% viewport; all other
   surfaces become one-at-a-time floating panels.
2. Slim top bar to project name, Run, Save, Undo, Redo, fa/en, Advanced.
3. Keep all 48 features reachable from the single Advanced entry / Ctrl+K.
4. Make home exactly 3 big cards with one-tap language choice.
