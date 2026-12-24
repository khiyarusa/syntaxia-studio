# Stage 77 — Words pass: kill the AI-marketing voice

Plan: §9 (voice, banned patterns, scope), §8.4, §12.
Skills: stage-runner, docs-examples-writer, i18n-rtl-checker,
cute-ux-guardian, bug-hunter. Tools: copy-lint script (new),
catalogue parity test, Playwright screenshot matrix.

## Goal

Every word a user reads sounds like a person wrote it. Stage 70
counted the problem; this stage finishes it, and a lint keeps it
finished.

## Contracts

- Copy lint `requires:` string catalogues + README + templates;
  `ensures:` zero banned-pattern hits (§9.2) or a named allowlist
  entry with reason; runs in CI, blocking.
- Catalogue parity `requires:` fa + en catalogues;
  `ensures:` identical key sets, no empty strings, placeholders
  match per key. Missing translation = CI failure.

## Tasks

- [ ] Build copy lint from §9.2 (en + fa patterns), run it over
      the stage-70 inventory; publish the hit list before fixing
      (honest before-number in PROGRESS).
- [ ] Rewrite in-app strings screen by screen, fa and en together:
      home, workspace, panels, tips, errors, empty states,
      onboarding, settings, About, export, gallery, aria labels,
      tooltips. Plain informal Persian; plain English; §9.3 voice.
- [ ] Rewrite `README.md` + `README.fa.md`: what it is, who it's
      for, how to start, honest limits. Short. Human. Screenshots
      current (v7 shell), alt text human too.
- [ ] Release-notes template + CHANGELOG voice going forward
      (history untouched). Generated-docs templates already done
      in 76 — re-verify under the lint.
- [ ] Error catalogue full read: what/where/next-step, fa/en,
      codes stable; banned-jargon sweep in default surface.
- [ ] Tips catalogue read-aloud pass: each tip ≤90 chars, one
      idea, sounds like a helpful person sitting next to you.
- [ ] Long-string safety after rewrites: longest fa/en strings
      re-checked in narrowest containers (§8.4) — new words must
      not reintroduce the vertical-column bug.
- [ ] Update tests asserting old strings in the same commits;
      no test deleted to make copy pass.

## Tests

- [ ] Copy lint green in CI over app + README + templates;
      deliberate bad fixture proves it bites (fixture not shipped).
- [ ] Catalogue parity + placeholder parity green.
- [ ] Screenshot matrix re-shot with final words fa/en;
      §8.4 geometry green; census words-on-screen diff reported
      (fewer words is the goal; more words needs a reason).
- [ ] Human read-through checklist signed in PROGRESS: every
      screen read in both languages, by name.

## Evidence for PROGRESS

Before/after banned-hit counts, screens rewritten list, README
diff summary, screenshot paths, census word diff.
Pushed + CI green + evidence = done.
