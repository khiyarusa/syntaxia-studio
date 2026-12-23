# Syntaxia Studio v5 — Fix Plan: Radical Clean UI (stages 50–59)

Status: ACTIVE. Supersedes the UI direction of v3/v4 where they conflict.
Repo is now PUBLIC: https://github.com/khiyarusa/syntaxia-studio

## 0. Why this exists (owner verdict, do not soften)

The owner tested v4 (4.0.0) himself and said, in plain words: the UI is
extremely messy and cluttered, his brain hangs looking at it. v3 and v4 both
claimed "simplification" and both failed this test. Therefore v5 is NOT
another feature expansion. v5 is a fix release whose only job is:

> A zero-knowledge beginner opens Syntaxia, sees ONE calm screen with at most
> THREE choices, and within 3 minutes has made their own tiny language print
> something — without reading docs, without seeing jargon, without hunting
> through panels.

If a change does not serve that sentence, it does not belong in v5.
Feature completeness is explicitly NOT success. Deleting/hiding UI is success.

## 1. Non-negotiable rules (violating any = stage not done)

1. **One screen.** The app has exactly one main screen: the canvas. There is
   no dashboard page, no tab bar with 8 destinations, no sidebar of modes.
   Everything else is a floating panel over the canvas, opened on demand,
   closed with Esc / click-outside, and never more than ONE panel open at once.
2. **Max 3 choices.** Any screen state shows at most 3 primary actions.
   Home/empty state: exactly 3 big cards — «زبان جدید بساز» / "Make a new
   language", «از نمونه شروع کن» / "Start from an example", «پروژه‌ام را باز
   کن» / "Open my project". Nothing else competes visually.
3. **Canvas ≥ 80% of the viewport** at 1280×800 and 1024×640, in fa and en,
   light and dark. Panels float OVER the canvas; they never shrink it.
4. **Advanced is hidden, not deleted.** Compiler options, type-system knobs,
   codegen targets, package manager, gallery publishing, VS Code export,
   WASM/native export settings live behind ONE «پیشرفته» / "Advanced" entry
   (a single quiet button, bottom corner). A beginner must never see the
   words: AST, IR, codegen, transpiler, lexer, parser, token, WASM, stdlib,
   grammar, runtime — anywhere in the default UI, tooltips, or errors.
5. **Plain language fa + en.** Every visible string passes the plain-language
   test: a smart 12-year-old understands it first try. Persian is informal,
   warm, short (نه ترجمهٔ ماشینیِ خشک). English is equally short. No string
   ships in only one language. RTL layout is first-class, not mirrored-LTR.
6. **Guided first success ≤ 3 minutes.** First launch runs a 5-step guided
   path (one instruction on screen at a time, big arrow/highlight, «بعدی»
   button): name your language → pick a word for "print" → drag one block →
   press ▶ Run → see output + celebration. Skippable, resumable, never
   blocking. No modal walls of text.
7. **Lively but tidy.** One design system, one spacing scale (4/8/12/16/24),
   one radius family, max 2 font sizes per panel, white-and-gold identity
   kept but calmed: gold is an accent (≤5% of pixels), not a background.
   Motion: 150–250ms, ease-out, respects prefers-reduced-motion. Sound off
   by default. Blocks feel like clay: soft shadow, snap animation, gentle
   squash on drop — delightful, never noisy.
8. **Fast / Rust where it counts.** UI interactions < 50ms perceived;
   cold start to interactive canvas < 1.5s on a weak laptop (2 cores, 4GB);
   idle RAM < 250MB; no layout thrash on drag (transform-only). Heavy work
   (parse/typecheck/codegen) stays in the Rust crates via Tauri commands,
   debounced + cancellable; the webview never blocks on it. Bundle: no new
   heavy dependency without a written justification in DECISIONS.md.
9. **Truth rule.** A stage is done only with: pushed commit on `main` +
   green CI (Windows + Ubuntu) + PROGRESS.md entry with evidence (test
   counts, screenshot paths). The agent's own claim is never evidence.
   Never inflate numbers; never ship stubs dressed as features.
10. **No regressions in power.** Everything v4 could do must still be
    reachable (behind Advanced / command palette) and covered by tests.
    Hiding ≠ removing. Existing project files must open unchanged.

## 2. What to remove / demote (audit targets, stage 50)

- Every always-visible toolbar button beyond: Run ▶, Save, Undo, Redo,
  language fa/en, Advanced. Everything else → floating panel or palette.
- Duplicate entry points to the same feature (keep exactly one).
- Panels that open panels that open panels (max depth 1 from canvas).
- Badge/counter clutter, status bars with >3 items, icon-only buttons
  without a plain-language label or tooltip.
- Any screen where a beginner must choose between >3 things.

## 3. New ideas to implement (the "radical clean" toolkit)

1. **Intent bar**: one friendly input at top of canvas: «می‌خوای زبانت چیکار
   کنه؟» / "What should your language do?" — typing/filtering surfaces the
   3 most relevant blocks/actions only. (Local matching, no AI, offline.)
2. **Block tray, not block warehouse**: bottom floating tray shows max 7
   blocks for the current step/context; «همهٔ بلوک‌ها» opens a searchable
   floating sheet. Categories are plain words: «بگو» (say/print), «بپرس»
   (ask/input), «یاد بگیر» (remember/variable), «اگه» (if), «تکرار کن» (loop),
   «حساب کن» (math), «بازی» (game), «صدا و تصویر» (sound/picture).
3. **Live sentence preview**: as blocks snap, one plain sentence under the
   canvas says what the program will do: «اول سلام می‌گه، بعد اسمت رو می‌پرسه.»
   / "First it says hello, then it asks your name." This replaces code
   preview as the default; real code is one click away in Advanced.
4. **One big Run button** with plain result panel: output big and readable,
   errors as one friendly sentence + «نشونم بده کجا» (show me where) that
   highlights the guilty block. Raw stack traces never shown by default.
5. **Calm empty states**: empty canvas = one sentence + one button, lots of
   air. Never a grid of 12 template cards on first launch (examples = 3).
6. **Command palette (Ctrl+K)** for power users: every hidden feature is
   findable by plain fa/en words. This is how hiding stays honest.
7. **Focus mode**: one key (F) hides even the tray; only canvas + Run.
8. **Progress without pressure**: tiny, quiet «قدم ۲ از ۵» in guided path;
   no XP bars, streaks, or gamification clutter on the main screen.

## 4. Stage map (50–59)

| Stage | Title | File |
|---|---|---|
| 50 | Truth audit + clutter census (measure, screenshot, count) | docs/stages/stage-50.md |
| 51 | One-screen shell: canvas + floating panels, kill tab/sidebar nav | docs/stages/stage-51.md |
| 52 | Home = 3 choices + guided first success (≤3 min) | docs/stages/stage-52.md |
| 53 | Block tray (≤7) + plain categories + intent bar | docs/stages/stage-53.md |
| 54 | Live sentence preview + friendly Run/errors | docs/stages/stage-54.md |
| 55 | Advanced vault + command palette (hide, don't delete) | docs/stages/stage-55.md |
| 56 | Design system 3.0: calm white/gold, clay blocks, motion, fa/en type | docs/stages/stage-56.md |
| 57 | Performance: Rust path, weak-system budgets, startup/RAM | docs/stages/stage-57.md |
| 58 | Beginner acceptance test + bug sweep + a11y/RTL | docs/stages/stage-58.md |
| 59 | Release 5.0.0: version, changelog, installers, screenshots, README | docs/stages/stage-59.md |

## 5. Acceptance test (the only verdict that matters, stage 58)

Scripted + screenshot-verified, fa and en, 1280×800 and 1024×640:
1. Cold launch → home shows exactly 3 choices, canvas calm, zero jargon words
   (automated string scan against the banned-word list in rule 4).
2. Guided path completed by scripted clicks in ≤ 3 minutes wall-clock,
   ending with visible program output.
3. Canvas ≥ 80% viewport in every default state (measured, not eyeballed).
4. No default screen state has > 3 primary actions (counted in DOM test).
5. Every v4 feature reachable via Advanced or Ctrl+K (checklist test).
6. Old v4 project file opens, runs, saves losslessly.
7. CI green Windows + Ubuntu; screenshots committed under docs/screenshots/v5/.

## 6. Working protocol

- Read `docs/101-auto-continue-v5.md` and continue autonomously stage by stage.
- Small steps, commit + push per stage, update PROGRESS.md with evidence.
- Think briefly, act, verify with tests/CI. Do not circle on one bug > 30 min:
  note it in PROGRESS.md, move on, come back.
- Never change server/auto-pause settings. Never force-push. Never delete
  user projects or the repo. Signing secrets / store accounts are owner-only:
  if blocked on them, finish everything else and record the blocker.
