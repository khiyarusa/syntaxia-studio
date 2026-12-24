# Stage 70 — Truth audit v7

Plan: `docs/120-v7-mega-plan.md` §3.4, §5.3, §8, §9, §11, §15.
Skills: stage-runner, bug-hunter, test-engineer, i18n-rtl-checker,
cute-ux-guardian, performance-optimizer.
Tools: Playwright (existing e2e), axe, existing census/perf scripts
(`scripts/check_v6_perf.mjs`, clutter census), `cargo test`,
add `fast-check` devDependency if absent (record version + licence).

## Goal

Measure v6 as it really is before touching it. No redesign in this
stage. Output is evidence the rest of v7 is judged against.

## Contracts

- Audit script `requires:` a built frontend + Playwright browsers;
  `ensures:` machine-readable JSON + human markdown, same numbers,
  no hand-edited values.
- Geometry probe `requires:` `[data-canvas]` present or a named
  failure; `ensures:` canvas ratio per size/language/theme, or an
  explicit "not measurable because…" entry. Never a guessed number.

## Tasks

- [ ] Confirm starting truth: `main` head SHA, v6.0.0 release/tag,
      CI green on head. Record in PROGRESS. If CI is red, fixing
      it is this stage's first job.
- [ ] **Vertical-letter bug hunt** (plan §8.2): search codebase for
      every known cause (`break-all`, `overflow-wrap: anywhere`,
      `writing-mode`, narrow fixed widths on text, flex `min-width:0`
      labels, SVG text). Reproduce in the running app: narrow
      panels, long fa strings, 200% text scale, small window,
      tips, buttons, About, error states. Screenshot + DOM path
      for each instance found. If none reproduces, write exactly
      what was tried; prevention still ships in stage 71.
- [ ] **Canvas census**: measure canvas ratio (§3.4 method) on v6
      at 1024×640 / 1280×800 / 1920×1080 × fa/en × light/dark,
      panels closed + each panel open. Publish the table; expect
      gaps vs the 85% floor — name them, don't hide them.
- [ ] **Choice census**: per screen, count primary actions
      (`data-primary-action` — add attributes where missing, that
      is allowed in this stage), visible controls, words on
      screen. Diff against v6 clutter census
      (`docs/102-clutter-census.*` lineage).
- [ ] **Copy inventory**: extract every user-facing string
      (app fa/en, README fa/en, release template, generated-docs
      templates). Count and list AI-voice hits against plan §9.2
      patterns. This list is stage 77's worklist; do not rewrite
      copy yet except strings that are plainly wrong/broken.
- [ ] **Perf baselines** (§11 table): cold start, idle RAM/CPU,
      bundle gzip, font payload, installer size, 200-block canvas
      fps under 4× CPU throttle, diagnostics latency. CI-proxied
      where the server is too small; say which numbers are proxies.
- [ ] **RTL rail question** (§3.1): gather what evidence exists
      (current v6 behaviour, fa screenshots, any user feedback in
      repo). Recommend mirror-vs-fixed with reasons in DECISIONS;
      stage 72 implements the decision.
- [ ] **Creator corner check**: does About exist, what does it say
      now, where would §7 fit. Screenshot current About fa/en.
- [ ] **Pythonia reference**: note (from Amin's direction, not by
      copying assets) the liveliness bar v7 must meet; write the
      "not a copy" checklist (§4.6) into the audit with current
      Syntaxia screenshots as the "before".
- [ ] Write `docs/122-v7-audit.md` + `docs/122-v7-audit.json`
      (generated, committed), update capability matrix if the
      audit finds drift.

## Tests

- [ ] Audit scripts run in CI and fail loudly if a screen cannot
      be measured (no silent skips).
- [ ] Text-geometry probe (§8.4 assertions) implemented as a
      reusable e2e helper, run against v6 screens; failures are
      recorded as the bug list, not yet required green — but the
      helper itself is tested with a deliberately broken fixture
      page (vertical column) proving it catches the signature.
- [ ] Property test seed: fast-check geometry invariant skeleton
      (random window sizes → ratio computed, never NaN/negative).

## Evidence for PROGRESS

Head SHA + CI links; audit doc/json paths; canvas table; census
diff; vertical-bug instances (screenshot paths) or honest
non-reproduction note; copy-hit count; baseline numbers; rail
recommendation. Stage done = pushed + CI green + this evidence.
