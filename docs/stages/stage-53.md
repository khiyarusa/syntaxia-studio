# Stage 53 — Block tray + plain categories + intent bar

Goal: 7 blocks, plain words, ask what they want.

Read first: `docs/100-v5-fix-plan.md` (rules are non-negotiable) and `docs/101-auto-continue-v5.md`.

## Tasks

- [ ] Bottom floating tray: max 7 context-relevant blocks; 'all blocks' searchable floating sheet.
- [ ] Categories renamed to plain fa/en words (say/ask/remember/if/repeat/math/game/sound-picture). Old technical names only in Advanced.
- [ ] Intent bar: local offline matching from plain fa/en phrases to max 3 suggested blocks/actions; no AI, no network.
- [ ] Drag = transform-only, snap animation, clay squash on drop, invalid-drop gentle shake + plain hint.
- [ ] Touch + keyboard block insertion works (accessibility parity).

## Acceptance (all required)

- Tests: tray <=7, intent returns <=3, drag perf no layout thrash (assert transform usage).
- Beginner can add print/if/loop blocks without opening 'all blocks'.
- Screenshots fa/en. CI green.
- Commit + push to `main`, CI green (Windows + Ubuntu), PROGRESS.md updated with evidence (commit SHA, test counts, screenshot paths). Agent claim alone is never evidence.
- Think briefly, small steps. Stuck >30 min on one bug: note it in PROGRESS.md, move on, return later.
