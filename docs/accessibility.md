# Accessibility & Screen-reader Checklist (Stage 28)

Syntaxia Studio targets WCAG 2.1 AA for the Windows desktop app and browser
preview in English and Persian RTL.

## Implemented
- **Landmarks & headings:** skip link (`Skip to main content` / Persian),
  `header`, `main#main-content`, `footer`, one `h1` per view, labelled sections
  and dialogs (`role="dialog"` + focus trap + Escape/backdrop + focus restore).
- **Canvas & block actions:** Block workshop region has an accessible label and
  keyboard hint (`aria-describedby`), each block card is focusable with a
  labelled action group (move up/down, move in/out, duplicate, comment/delete),
  keyboard moves (`Alt+Arrow`, `Ctrl+Delete`, `Space`), and a polite live
  region announcing snaps, invalid drops, undo/redo and tidy-up. Block palette
  favourites/search are labelled; drag-and-drop is never the only path.
- **Errors & live regions:** diagnostic cards are labelled groups
  (`role="group"` + friendly headline), messages use `dir="auto"` for mixed
  Persian/English text, code/technical rows stay collapsed and `dir="ltr"`.
  Checks badges, parser results, type checking, quest checks, examples output
  and save status use `aria-live="polite"`/`role="status"`.
- **Run output:** the output console has `role="status"`, `aria-live="polite"`
  and `aria-atomic="true"`, plus a hidden run summary (“Program finished with
  N output line(s)” / errors) announced to screen readers. The Run button
  exposes `aria-keyshortcuts="Control+Enter Meta+Enter"`.
- **Keyboard shortcuts:** documented in-app in the Shortcuts dialog (`?` or
  Help button): Undo/Redo, Save, Run, Block move (`Alt+↑/↓`), block nest
  (`Alt+←/→`), delete (`Ctrl/⌘+Delete`), select (`Space`), Help, Close.
  Undo/Redo/Help/Quests/About controls have `aria-keyshortcuts` and labelled
  tooltips.
- **Text scaling:** rem-based typography tokens; Playwright checks 360px width
  and 200% root text size in EN and FA on welcome, editor, dialogs, quests and
  preferences without horizontal overflow or clipping.
- **High contrast mode:** Display settings switch toggles
  `data-contrast="high"` on `<html>` (`syntaxia.studio.v2.contrast` persisted):
  pure black/white text and surfaces, 2px borders, stronger focus ring and
  brighter palette in both light and dark themes; tokens live in
  `src/styles/tokens.css`.
- **Persian RTL / i18n:** logical CSS properties throughout, Vazirmatn +
  IBM Plex Sans Arabic bundled offline, `dir="auto"` on mixed strings, Persian
  digits/Jalali dates via locale helpers, full EN/FA key parity and
  placeholder checks in `src/i18n/i18n.test.ts`; translation review recorded in
  `docs/i18n-review.md`. Persian keywords work in blocks, parser, interpreter,
  native/WASM codegen and docs (Stage 22/26 fixtures + E2E).
- **Motion:** `prefers-reduced-motion: reduce` disables animations, hover
  transforms, quest spotlight pulse, confetti and spinner animation.

## Screen-reader checklist & recorded results

Automated axe (WCAG 2 A/AA) runs in Playwright across welcome, editor, dark
mode, high contrast, Persian RTL, dialogs, quests, errors, packages, gallery
and docs for every CI push.

| Step | Expected announcement/behaviour | Result |
| --- | --- | --- |
| Tab from page load | “Skip to main content” skip link visible/focused with 3px outline | ✅ Playwright keyboard test |
| Enter editor | `h1 About your language` focused; regions labelled | ✅ axe + DOM assertions |
| Add block via palette | “Snapped into place” polite status; block list updates; source hidden/visible labeled | ✅ Stage 22/28 E2E |
| Move block with Alt+Arrow | Focus stays on card; polite status announces move/bounce | ✅ Stage 22 E2E |
| Run program | Output region announces text once; hidden summary states output/error count | ✅ Stage 28 UI/E2E |
| Trigger error | Card group named by plain headline; code inside collapsed details; message `dir=auto` | ✅ Stage 24/28 tests |
| Open quests | Dialog named “Learn by doing”; tabs exposed; quest progress read with localized digits | ✅ Stage 27/28 E2E |
| Enable high contrast | `data-contrast=high`; stronger borders/focus; persists across reload | ✅ Stage 28 UI/E2E |
| 200% text zoom | No horizontal overflow; controls reachable; dialogs scroll | ✅ Playwright check |
| Persian switch | `html[dir=rtl][lang=fa]`; Persian labels/numbers; code `dir=ltr`; no overflow | ✅ E2E + axe |

**Manual NVDA/VoiceOver pass:** the automated accessibility tree, labels,
live-region DOM assertions and axe checks above pass in CI. A real screen-reader
session on Windows 10/11 with NVDA (and macOS VoiceOver) with the owner's
hardware remains recorded in `docs/RELEASE-CHECKLIST.md` as manual release
evidence; no fabricated pass is claimed here.
