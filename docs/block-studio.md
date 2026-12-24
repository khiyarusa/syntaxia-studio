# Block Workshop (Stage 22)

The Block Workshop turns friendly blocks into real code for the user's language.
It is stored in the project workspace (`blocksJson`, `blockPastJson`,
`blockFutureJson`) so blocks and their undo/redo history survive autosave,
reload and crash recovery. Old v1 projects open unchanged (the fields are
optional and omitted until blocks are used).

## Using blocks
- **Add**: pick a block from *Add a block* (e.g. *Show something*). Search
  understands plain synonyms in English and Persian (`show`, `say`, `بگو`,
  `چاپ`, `remember`, `به خاطر بسپار`, `repeat`, `تکرار`…). Recent and favorite
  block kinds are remembered locally.
- **Edit**: type values/conditions/names in each block; generated code updates
  live and feeds the *Try it* playground. Strict languages get `: any` type
  annotations until the learner chooses a type.
- **Move**: drag blocks before/after another block or into a container
  (`If`, `Repeat while`, `Make a helper`). Valid drops show a gold snap line
  or tint; invalid drops (into self, into a descendant, or into a non-container)
  bounce back gently with a plain-language hint. *Tidy up* sorts setup blocks
  first, then actions, then control flow.
- **Select several**: tick checkboxes (or Space on a focused block) and drag
  any selected block to move the group; the selection bar shows a one-click
  delete.
- **Duplicate, comment, delete**: each block card has action buttons with plain
  labels and tooltips.
- **Undo/redo**: visible *Undo block* / *Redo block* buttons, plus Ctrl/Cmd+Z,
  Ctrl/Cmd+Shift+Z and Ctrl/Cmd+Y while focus is inside the workshop. The
  last 40 block edits are kept in the project workspace.
- **Keyboard-only editing**: Tab to a block card, then
  `Alt+↑/↓` to reorder, `Alt+→` to put it inside the previous container,
  `Alt+←` to move it out a level, `Alt+Delete` to delete, `Space` to select.
  Every action is also a labelled button.
- **Sound & motion**: *Settings → Gentle sounds* enables a soft chime on snap;
  slow-motion users are respected via `prefers-reduced-motion` (no chime and
  no bounce/snap animation).

## Language output
Indentation languages emit indented blocks (`if …` / `else`), brace languages
emit `{ … }` / `} else {`, and keywords come from the active Language
Definition IR (Persian or English). Comments use `#`. `If` blocks support an
*Otherwise* branch. Empty input fields fall back to safe defaults so a newly
added block always produces runnable code.

## Performance
Block operations use small immutable trees with O(n) cloning and no layout
measurement during drag (highlighting is CSS only). The 500-block benchmark
is covered by the shared validation/reducer performance budget.

## v4 Stage 42 — Block canvas mega

- **Canvas workspace:** the block studio is now a canvas-first stage (`70vh`
  minimum) with floating collapsible, draggable panels: **Block list** (palette,
  search, favorites/recents) and **Live preview** (generated program code,
  selected-block breadcrumb, usage counts, history jump). Panel open state,
  positions and zoom persist per project/language in
  `syntaxia.studio.v4.canvas.<languageId>`.
- **Big canvas mode:** one click opens the canvas over the whole window
  (`is-canvas-focus`); the stage and canvas cover at least 75% of the viewport,
  and “Back to page” returns to the page.
- **Block feel and editing:** copy/paste/duplicate selected subtrees
  (Ctrl/Cmd+C/V/D), multi-select, existing drag/drop magnetic hints, ghost and
  invalid-drop bounce, keyboard-only reordering, and a history panel to jump
  back to an earlier step. Clipboard copies recieve fresh ids and nested copies
  never alias.
- **Navigation:** minimap chips (first 60 blocks, indented by depth) jump to
  blocks; breadcrumbs show the path to the selected nested block; find-in-blocks
  searches labels/values/conditions/comments in English and Persian with
  next/previous navigation; zoom −/+/Fit persists; “Where blocks are used”
  shows real counts per kind.
- **Large projects:** root lists above 120 blocks render a window of 80 cards
  with Earlier/More controls and full-count status (2,000-block helper traversal
  < 100 ms in unit tests; Playwright measured ~38–50 fps headless for 500 and
  2,000 blocks). Undo/redo history remains bounded at 40 frames and is covered
  by a randomized 120-step fuzz test.
- **Live preview:** generated code updates immediately beside the canvas on
  every edit/drag, alongside the existing generated-code disclosure.

## v6 Stage 64 — Block studio depth (calm surface, deeper clay)

- **Tray & categories:** still max 7 context blocks with plain categories and
  the searchable «همهٔ بلوک‌ها» / "All blocks" sheet; colour-blind-checked
  category colours on block borders plus text labels (never colour-only).
  Search stays <16 ms/keystroke (`src/v6Bench.test.ts`).
- **Clay drag/snap:** transform-only drag ghost, pick-up scale 1.03, drag-over
  board ring, neighbours translate 4px via transform, invalid drop shake+tint
  with one plain hint, gold snap flash, guilty pulse ring ×2, remove undo toast
  with visibility-aware timer (`src/v6/timers.ts`).
- **Keyboard & a11y blocks:** each block is focusable with plain fa/en
  aria-label describing what it does plus keyboard hint; Space/Enter picks up,
  ArrowUp/Down moves live, Enter drops, Escape cancels; polite `aria-live`
  announcements (`blockPickedUp`, `blockMoved`, `blockDropped`,
  `blockCancelled`, `blockAddedAnnounce`); remove targets are 40×40 px; axe
  clean on studio + inspector in en and fa (`e2e/v6-blocks.spec.ts`).
- **Floating inspector:** click a block to open one floating `role="dialog"`
  inspector (plain labels, dir=auto inputs, Escape/click-outside/close), edit
  parameters, move up/down, duplicate; opening another panel closes it so one
  panel invariant holds. Auto-save persists every structural change.
- **Sentence preview:** debounced 120 ms, highlights the phrase for the
  selected block (`highlightBlockInSentence`), punctuation tests fa+en.
- **Large programs:** block list virtualises above 120 blocks (64px estimate,
  5-block overscan, top/bottom spacers); a 10,000-block fixture opens,
  renders ≤120 DOM blocks, shows a >100k px spacer, drags with a
  transform-only ghost and adds blocks without losing data
  (`e2e/v6-blocks.spec.ts`).
- **Duplicate/notes:** duplicate block via inspector; comment block via All
  blocks; block↔text round-trip tested (`model.test.ts`); nested blocks keep
  their existing validated structure and never silently drop fields.
