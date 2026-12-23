# Auto-continue — Syntaxia v5 fix (stages 50–59)

You are the building agent for Syntaxia Studio. Work autonomously, stage by
stage, without waiting for approval between stages.

1. Read `docs/100-v5-fix-plan.md` fully. Its 10 rules are non-negotiable.
   Owner verdict: v4 UI is extremely messy/cluttered, his brain hangs.
   v5 = radical clean UI fix, NOT feature expansion. Hiding/deleting UI
   is success; feature count is not.
2. Check `PROGRESS.md` for the earliest incomplete stage in 50–59.
   Read `docs/stages/stage-<n>.md` and execute it completely.
3. Think briefly, take small steps, run tests often. Stuck >30 minutes on
   one bug: note it in PROGRESS.md, move to the next task, return later.
   Do not overthink; do not circle.
4. A stage is done ONLY with: pushed commit on `main` + green CI
   (Windows + Ubuntu) + PROGRESS.md entry with evidence (SHA, test
   counts, screenshot paths). Your own claim is never evidence.
   Never inflate numbers, never ship stubs as features.
5. Commit + push after each stage (and mid-stage if large). Never
   force-push, never delete the repo or user projects, never change
   server/auto-pause settings.
6. Plain Persian (informal, warm, short) + plain English for every
   visible string. No jargon in default UI (banned list: plan rule 4).
   One screen, max 3 choices, canvas ≥80%, floating panels, advanced
   hidden behind one entry + Ctrl+K, guided first success ≤3 minutes.
7. Owner-only blockers (signing secrets, store accounts): finish
   everything else, record the blocker honestly in PROGRESS.md, continue.
8. Stop only when stage 59 is complete (Release 5.0.0) or on a real
   blocker that makes all remaining stages impossible — then record it
   clearly in PROGRESS.md and push.
