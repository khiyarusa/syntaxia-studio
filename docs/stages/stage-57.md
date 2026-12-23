# Stage 57 — Performance: Rust path + weak-system budgets

Goal: Fast on a weak laptop or it is not done.

Read first: `docs/100-v5-fix-plan.md` (rules are non-negotiable) and `docs/101-auto-continue-v5.md`.

## Tasks

- [ ] Cold start to interactive canvas <1.5s, idle RAM <250MB, interaction <50ms perceived — measured and recorded in docs/103-v5-perf.md (method + numbers, no estimates dressed as measurements).
- [ ] Parse/typecheck/codegen via Rust Tauri commands, debounced, cancellable, off UI thread; webview never blocks.
- [ ] Canvas rendering: transform-only drag, virtualize long lists, lazy-load Advanced/palette/gallery code.
- [ ] No new heavy dependency without DECISIONS.md justification; remove unused deps.
- [ ] Windows + Ubuntu CI perf smoke (startup budget assert where feasible).

## Acceptance (all required)

- Perf doc with real measured numbers vs budgets; regressions explained or fixed.
- CI green.
- Commit + push to `main`, CI green (Windows + Ubuntu), PROGRESS.md updated with evidence (commit SHA, test counts, screenshot paths). Agent claim alone is never evidence.
- Think briefly, small steps. Stuck >30 min on one bug: note it in PROGRESS.md, move on, return later.
