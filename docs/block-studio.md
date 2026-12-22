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
