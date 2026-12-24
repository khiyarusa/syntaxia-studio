# Stage 78 — Acceptance: beginner, a11y, RTL/LTR, weak systems

Plan: §1 (all rules), §8.4, §11, §12, §15.
Skills: stage-runner, bug-hunter, accessibility-checker,
i18n-rtl-checker, test-engineer, performance-optimizer,
cute-ux-guardian. Tools: Playwright full matrix, axe, throttled
perf profile, property suites, conformance corpus.

## Goal

Prove v7 the way Amin will test it: open it as a beginner, in
Persian and English, on a weak machine, and try to break it.
Fix what breaks. Honest waivers only, in writing, with evidence.

## Contracts

- Acceptance suite `requires:` release-candidate build;
  `ensures:` every §1 rule has a named test or a written waiver;
  no rule is "probably fine".
- Bug sweep `requires:` full test + screenshot + perf runs;
  `ensures:` every failure fixed or waived with reason + owner
  visibility; flaky tests stabilised, never deleted silently.

## Tasks

- [ ] **Beginner acceptance**: scripted first-run (fa and en,
      mouse and keyboard-only): 3 choices → name language →
      place block → keyword → Run → output, ≤3 minutes, no
      dead ends, every error encountered says what to do next.
      Record timings + screenshots; friction list fixed or waived.
- [ ] **Full screenshot/geometry matrix** (§8.4): fa/en × RTL/LTR
      × light/dark × 3 sizes × 100%/200% text × all screens incl.
      panels, tips, About, errors, export, gallery, long-string
      fixtures. Vertical-column assertions green everywhere.
- [ ] **A11y**: axe zero critical/serious on all matrix screens;
      keyboard-only full journey; focus order + visible ring;
      screen-reader names fa/en; reduced-motion journey;
      contrast table final.
- [ ] **Weak-system gates** (§11): every budget measured vs
      stage-70 baselines on throttled profile; quality tiers
      engage; idle CPU/RAM honest; bundle/installer sizes final.
- [ ] **Depth still alive**: Advanced/palette paths exercised;
      capability matrix diff vs v6 — nothing silently dropped;
      conformance corpus green; old-project fixtures (v1–v6)
      open/run/save losslessly.
- [ ] **Copy final**: copy lint green, parity green, read-through
      spot-check of final build strings (not just catalogue).
- [ ] **Bug sweep**: full unit/property/E2E/Rust suites; hunt
      panel/tip/animation race states, resize extremes, language
      switch mid-edit, crash-recovery drill (kill mid-save,
      journal recovers), offline gallery, denied permissions.
- [ ] Write `docs/123-v7-acceptance.md`: rule-by-rule verdicts,
      numbers, screenshot index, waivers with reasons. A waiver
      Amin would reject is not a waiver — fix it instead.

## Tests

- [ ] All suites green in CI (Ubuntu + Windows), counts reported.
- [ ] Acceptance doc numbers trace to CI artifacts (run links).
- [ ] No new banned copy, no geometry failures, no census growth
      on default surface vs stage 72 without DECISIONS entry.

## Evidence for PROGRESS

Acceptance doc path, beginner timings fa/en, matrix size +
screenshot index, budget table vs baselines, waiver list (or
"none"), test counts. Pushed + CI green + evidence = done.
