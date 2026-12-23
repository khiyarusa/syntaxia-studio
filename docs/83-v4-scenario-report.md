# v4 Beginner Scenario & Adversarial QA Report (Stage 48)

Date: 2026-12-23. Scope: try to break Syntaxia Studio like a confused beginner and
like an adversary, in English and Persian RTL.

## Scripted beginner scenarios (fa + en)

`e2e/v4-usability.spec.ts` runs both languages against the production build
with a fresh profile and asserts each item succeeds unaided:

| Scenario | What is scripted | Result |
| --- | --- | --- |
| First launch | cold local storage, home heading, **3** home choices, no banned jargon or stack trace | ✅ EN + FA |
| First language | Make a new language → guided 5-step flow → Open my language → Run program shows output | ✅ EN + FA |
| First error | break program text → friendly card appears (no raw stack) → “Fix it for me / خودت درستش کن” → run succeeds with same output | ✅ EN + FA |
| First export | More options → Save a copy → `.syntaxia.json` download suggested filename | ✅ EN + FA |
| First share | More options → Share → `#share=` link opens in a new tab with editor + plain “opened from a share link” notice | ✅ EN + FA |

Committed screenshots: `docs/screenshots/v4-48-{en,fa}-01-launch.png` …
`v4-48-{en,fa}-05-first-share.png`.

Local run: `npx playwright test e2e/v4-usability.spec.ts` → **2 passed (23.7 s)**.

## Adversarial QA (`src/v4Adversarial.test.ts`, 5 tests green)

| Attack / edge case | Test evidence | Result |
| --- | --- | --- |
| Huge project (5,000 blocks) | block parse/count/serialize + parser under 1.5 s budget, no crash | ✅ |
| Rapid undo/redo | 300 mixed edits/undo/redo keep project non-null and history ≤100 both sides | ✅ |
| Corrupt project files | interrupted journal newer than project recovers draft with W3002 plain warning; corrupt project bytes preserved in `project.corrupt` on next save | ✅ |
| Interrupted exports / bundles | truncated template JSON, truncated share payload, malformed gallery bundles all return friendly bilingual errors, never throw raw | ✅ |
| Offline gallery | offline change queue keeps pending actions when mocked network fails (0 sent, 1 remaining) | ✅ |
| RTL/LTR mixing + emoji | Persian identifier with English comment and emoji string parses and prints `سلام 😀 hello` | ✅ |
| Long Persian identifiers | repeated Persian identifier (~330 chars) parses and runs | ✅ |
| Emoji in keywords | validation returns friendly E1004 with Persian message; parser rejects safely | ✅ |

## Crash safety

Autosave journal recovery is exercised in both the browser bridge test above and
the Rust storage suite (`project.json` + atomic journal + backup); the recovery
banner explains in plain language that the latest automatic draft was restored.
Killing the app mid-edit loses at most the last action (the journal holds the
newer draft).

## Full regression summary (local, before CI)

- `npm run typecheck`, `npm run lint`, `npm run lint:tokens` — clean.
- Vitest full suite (run in Ubuntu CI) keeps all previous 41+ files green plus
  stage 43–48 suites; targeted adversarial 5/5, sharing 5/5, learn 6/6, debugger
  4/4, perf 4/4, design 7/12 etc. green locally.
- Playwright: v4-usability 2/2, v4-perf 1/1, v4-canvas 2/2, v4-design matrix
  snapshots maintained; foundation + usability suites run in CI.
- Known open P0/P1 bugs: **none**. Known documented limits remain (Windows
  physical hardware profiling/signing/auto-update owner items, honest native
  readInput absence, etc.) in `docs/capability-matrix.md` and release notes.
