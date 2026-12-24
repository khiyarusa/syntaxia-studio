# Stage 76 — Playground, exports, gallery, creator corner

Plan: §3.2, §5.2, §7 (creator corner), §9, §10.1 (export contract).
Skills: stage-runner, cute-ux-guardian, docs-examples-writer,
growth-community, security-auditor, i18n-rtl-checker,
accessibility-checker. Tools: Playwright, Tauri build on Windows
CI, checksum/manifest scripts.

## Goal

Trying, sharing, and shipping a language feels like one calm flow;
generated docs sound human; About quietly credits Amin.

## Contracts

- Export flow `requires:` valid language + chosen target;
  `ensures:` artifact + checksum + honest size + plain-words
  result, or named failure with next step. No partial artifact
  presented as success.
- Playground run `requires:` program + permissions;
  `ensures:` output/errors in plain words, step limit, stop
  button always works, stale runs never overwrite newer output.
- About `requires:` nothing; `ensures:` exact creator strings
  (§7) in fa/en, handle LTR-isolated, version + licence present.

## Tasks

- [ ] Playground panel: run/stop, input prompts, output with
      gold-thread success / warm error states (§6.2), visual
      step/debug basics behind Advanced, output copy button,
      aria-live polite. Canvas geometry invariant holds.
- [ ] One-flow exports: Windows .exe, WASM web bundle, VS Code
      extension, docs+examples pack — one panel, max-3 default
      choices, Advanced options behind quiet door, progress in
      plain words, artifact paths + sizes + checksums shown,
      "open folder" where the shell path is proven.
- [ ] Gallery/packages: browse/install/publish flows on floating
      panels, search fa/en, permission prompts in plain words
      before any file/network grant, offline behaviour honest
      (cached vs unavailable, never fake data).
- [ ] Generated docs/examples templates: human voice (§9),
      fa/en, README a person would write; example languages
      refreshed; generated output covered by copy lint fixtures.
- [ ] **Creator corner** (§7): About from overflow + Settings;
      "Made by Amin" / «ساختهٔ امین», "Telegram: @mozrd" /
      «تلگرام: @mozrd» with bidi isolation, version, licence;
      plain selectable text; external link only via proven
      Tauri external-open path, else plain text + note.
      Discreet: not on home/canvas/splash.
- [ ] Update prompt + installer strings: human words, honest
      about signing status (unsigned labelled unsigned).
- [ ] Empty/error states for gallery/export/playground: one
      plain sentence + one next step, fa/en, no brochure voice.

## Tests

- [ ] E2E: run/stop/error in playground; each export target
      produces artifact or named failure on CI fixtures;
      checksums verified; sizes reported match files.
- [ ] About E2E fa/en: exact strings, handle geometry LTR,
      screenshots; creator corner absent from home/canvas DOM.
- [ ] Generated-docs fixture passes copy lint (§9.2 patterns)
      and §8.4 geometry when rendered.
- [ ] Permission prompt E2E: deny path works, grant path scoped,
      no silent file/network access (security checks green).

## Evidence for PROGRESS

Export artifacts + sizes/checksums from CI, About screenshots
fa/en, playground/gallery screenshots, copy-lint fixture result.
Pushed + CI green + evidence = done.
