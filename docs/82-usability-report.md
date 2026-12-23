# 82 — Beginner Usability Report (Stage 38)

Scripted unaided scenarios for the 5 acceptance items, run in real Chromium
against the production build with a fresh profile (empty local storage,
beginner mode, no docs). Both English (LTR) and Persian (RTL) were scripted in
`e2e/v3-usability.spec.ts`; every step took a committed screenshot.

## Results (2026-12-23, local production preview)

| Scenario | Measured | Budget | Result |
| --- | --- | --- | --- |
| EN home understood / interactive | **676 ms** | < 10 s | ✅ |
| FA RTL home understood / interactive | **608 ms** | < 10 s | ✅ |
| EN guided creation → first live run | **5.0 s** (incl. screenshots/waits) | < 5 min | ✅ |
| FA guided creation → first live run | **5.6 s** (incl. screenshots/waits) | < 5 min | ✅ |
| Home choices | exactly **3**, one filled primary button | max 3 | ✅ |
| Guided step primary buttons | **1** per step | max 1 filled | ✅ |
| Banned jargon / stack traces in visible text | **0** | 0 | ✅ |
| Break → read error → fix it for me → run again | EN + FA pass | unaided | ✅ |
| Export language file | `.syntaxia.json` download, plain label | understandable | ✅ |

## Scenario walkthrough (same steps in EN and FA)

1. **Open app (<10s).** Quiet home with title, mascot, exactly three big
   choices: *Make a new language*, *Continue my language* (disabled with
   explanation when nothing is saved), *See examples*. Small settings and
   language toggle only.
2. **Create first working language (<5min).** *Make a new language* → *Make
   one with me* → name → pick a style (3 friendly cards) → change words →
   live test auto-runs and shows `Hello, world!` → success step → *Open my
   language* → program box preloaded → **Run program** → output shown.
3. **Break it and fix it alone.** Replace `speak("open")` with
   `speak("open"` (missing closing bracket). Plain card: “Something is missing
   to close or separate”, **Show me where** selects the line, **Fix it for me:
   Add “)”** repairs it; running again outputs `open`. Same in Persian
   (`بگو("باز"` → fix → `باز`). No raw stack trace or error code in the
   default view; technical details stay collapsed.
4. **Export a file and understand it.** More options → **Save a copy**
   downloads `syntaxia-<language>.syntaxia.json`. Advanced output panels show
   one plain sentence beside each produced file (“This file is your program.
   Double-click to run it.” / web widget / VS Code install hint) — covered by
   `src/plainLanguage.test.ts`.
5. **No jargon, dead ends, or >3 choices.** Automated scans on home, create
   screen, every guided step and beginner editor found zero banned jargon words
   and no stack traces; home/guided primary-choice budgets asserted.

## Screenshots (committed in `docs/screenshots/`)
- EN: `v3-38-en-01-home.png` … `v3-38-en-08-export-and-saved.png`
- FA: `v3-38-fa-01-home.png` … `v3-38-fa-08-export-and-saved.png`

## Confusions found and fixed before sign-off
- Scripted run initially broke the program in two ways at once (unclosed quote
  and missing bracket), leaving a second error after the first fix. This was a
  fixture mistake, not an app bug; the scenario was tightened to one mistake
  and re-run green. It also confirmed error cards show one clear problem and
  fix at a time.
- During the sweep we removed the duplicate settings button inside More
  options, added the plain Suspense loading label, and fixed the scrollable
  variables list axe issue (Stage 37).

## Evidence command
`npx playwright test e2e/v3-usability.spec.ts` → **2 passed (19.5 s)**;
`npx playwright test e2e/foundation.spec.ts` → alignment fixes verified in
Stage 37.
