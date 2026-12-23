# Syntaxia Studio v3 — Simplification, Debugging, Optimization (Stages 30–39)

## Why (owner tested v2, 2026-12-23)
Owner opened the app: pages are cluttered and confusing, harder than coding
itself, brain hangs, nobody understands anything. v3 fixes THAT. No new
feature surface until a complete beginner passes unaided. Focus order:
1) Radical simplification + tidy professional user-friendly UI
2) Stronger debugging with human errors 3) Optimization/lightness.

## Non-negotiable rules
- Beginner is default. Advanced power stays, hidden behind progressive
  disclosure ("More options" / Advanced toggle), never deleted silently:
  every removed/merged/hidden control is logged in docs/81-ux-audit.md
  with where it went and how to reach it.
- One screen, one job. Max 3 primary choices visible on any beginner
  screen. Max 1 primary (filled) button per screen. Everything else is
  secondary, collapsed, or gone.
- No jargon anywhere in beginner UI (fa + en): no IR, lexer, parser,
  AST, transpiler, runtime, toolchain, artifact, schema, compile target.
  Say what it does for the user: "Make my language", "Try it", "Save",
  "Make a program file". A banned-words test enforces this in CI.
- Every screen answers in plain words: Where am I? What do I do next?
  What happens if I click this? Empty states teach, never blank.
- Scratch-true feel kept: snapping blocks, white-and-gold, clean, precise,
  generous spacing, one accent color, consistent radii/shadows/type scale.
  No visual noise: remove decorative panels, duplicate toolbars, nested
  cards-in-cards, tiny icon-only buttons without labels.
- fa RTL + en LTR both first-class; every new string in both, no
  hardcoded text, numbers/dates localized, layout mirrored correctly.
- Accessibility: full keyboard path, visible focus, aria labels on every
  control, contrast AA, reduced-motion respected, screen-reader names
  in plain language.
- Do not overthink. Small steps: implement, test, commit, push, next.
  Bug >few minutes: note in PROGRESS.md, move on, return in stage 37.
- Continuous autonomous: stage by stage, gates green -> next stage,
  never wait for approval. Stop only: real blocker, irreversible choice,
  needed secret/account, direction change, completion.
- Commit+push after EVERY stage with stage number in message; update
  PROGRESS.md each stage. Heavy builds on CI, keep local builds light.

## Acceptance (the whole point)
A complete beginner, unaided, no docs, fa or en:
1. Opens app, understands home screen in <10 seconds.
2. Creates first working language and runs a program in <5 minutes
   following only in-app guidance.
3. Intentionally breaks something, reads the error, fixes it alone.
4. Exports a program file and understands what each output file is.
5. Never sees a banned jargon word, a dead end, or >3 primary choices.
Stage 38 proves this with scripted scenarios + screenshots; any failure
loops back and is fixed before stage 39.

## Stages
### 30 UX audit / remove clutter
Inventory every screen/control (docs/81-ux-audit.md): keep / merge /
hide-in-advanced / delete, with reason. Delete duplicate entries to same
action, dead panels, placeholder UI. Measure: screens, controls/screen,
clicks to first run — record before/after targets. No behavior change
except removals logged. Gate: audit complete, app builds, tests green.
### 31 One-screen beginner home (max 3 choices)
Home = exactly 3 big friendly choices: "Make a new language",
"Continue my language", "See examples" (+ small settings/language
toggle). Recent project one tap. Nothing else. Gate: screenshot fa+en,
beginner understands in 10s, keyboard navigable.
### 32 Progressive disclosure everywhere
Audit-driven: advanced panels (types, targets, packages, export options)
collapsed by default behind labeled "More options"; beginner path shows
only next needed step; settings split Simple/Advanced. State remembered
per user. Gate: beginner screens ≤3 primary choices (test counts them),
advanced still reachable in ≤2 clicks.
### 33 Guided first language in 5 minutes
Step-by-step in-app guide (fa/en): name your language -> pick words ->
add first rule block -> try it live -> success celebration -> save.
One instruction per step, highlight target, skip/exit anytime, resume
where left. Works with zero knowledge. Gate: scripted walkthrough
completes <5min, no dead ends, back/skip/exit tested.
### 34 Plain language fa/en, no jargon
Rewrite every beginner string; banned-words list + CI test scanning UI
strings fa+en; tooltips explain in one short sentence; outputs explain
themselves ("This file is your program. Double-click to run it.").
Gate: banned-words test green, string audit table in docs.
### 35 Debugging stronger, human errors
Every error: what happened (plain words) + why + exact fix button when
possible ("Fix it for me") + show-me-where (highlight block/line).
Runtime errors map back to the block that caused them. No stack traces
in beginner UI (details behind "Technical details"). Test corpus of
≥30 common mistakes, each with human message fa+en. Gate: corpus test.
### 36 Optimization / lightness
Budgets: cold start, idle RAM, installer size, screen switch <100ms
perceived; lazy-load advanced modules; remove unused deps/assets;
profile before/after recorded in docs. No feature loss. Gate: budgets
met or documented with numbers, CI green.
### 37 Bug sweep
Fix everything noted in PROGRESS.md + fresh sweep: every button clicked,
every flow fa+en, RTL mirroring, empty/loading/error states, resize,
keyboard-only, reduced motion. Regression tests for each fix.
### 38 Beginner usability scenarios
Scripted unaided scenarios (the 5 acceptance items) fa+en, screenshots
each step, timed. Any confusion = bug, fix and re-run. Report in
docs/82-usability-report.md with evidence.
### 39 Release 3.0
Version bump 3.0.0, changelog in plain fa/en, installer built in CI,
release notes explain what got simpler. Signing secrets remain owner
items — publish unsigned with clear note if secrets absent, do not block.
Final PROGRESS.md summary: before/after clutter metrics.

## Quality gates every stage
Build + full test suite + lint/typecheck green in CI; fa+en strings
complete; banned-words test; no new beginner-screen choices beyond
budget; screenshot of changed screens committed or attached in CI
artifacts; PROGRESS.md updated. Red gate = fix before next stage.
