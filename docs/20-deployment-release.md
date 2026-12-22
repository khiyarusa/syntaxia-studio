# Deployment & Release

## Current status — 2.0.0 (blocked before public publish)

CI builds and verifies the Windows 2.0.0 portable exe, NSIS installer,
`SHA256SUMS.txt` and `release-manifest.json`. Public GitHub Release publication
is **blocked** until the owner provides Authenticode signing secrets, decides
the auto-update path (enable/test keys+endpoint or explicitly keep it off), and
completes the clean Windows 10/11 walkthrough in `docs/RELEASE-CHECKLIST.md`.
See `docs/releases/2.0.0.en.md` / `.fa.md` for plain-language notes, and
[`RELEASE-CHECKLIST.md`](RELEASE-CHECKLIST.md) for artifact verification, owner
signing/updater steps and the Windows 10/11 clean-VM walkthrough.

## Release pipeline (2.0.0)

- **Build:** GitHub Actions `windows-latest` runs workspace clippy/tests,
  `npm run tauri build` (NSIS current-user installer + exe), collects versioned
  artifacts `syntaxia-studio_<version>_x64.exe` and
  `syntaxia-studio_<version>_x64-setup.exe`, then
  `node scripts/build_release_manifest.mjs --dir artifacts --version <version>`
  copies bilingual release notes/license/SECURITY.md and writes deterministic
  `SHA256SUMS.txt` + `release-manifest.json`. The Ubuntu job verifies format,
  lint, typecheck, tests, build, security policy checks, performance budgets and
  E2E/axe/screenshots.
- **WebView2 handling:** Windows 10/11 ship WebView2; Tauri NSIS uses the
  default `downloadBootstrapper` strategy to install it when missing (network
  required only for that bootstrapper step). No WebView2 assets are bundled.
- **Signing:** public CI artifacts are **unsigned** (`signing.codeSigned: false`
  in the manifest). Authenticode signing needs the owner certificate/secret in
  GitHub Actions and Tauri Windows signing config; never commit certificates.
- **Auto-update:** not enabled in 2.0.0 (requires owner updater keypair, HTTPS
  manifest endpoint and N→N+1 VM test). Path documented in the checklist.
- **Manual Win10/11 walkthrough:** template + honest pending status in
  `RELEASE-CHECKLIST.md`; CI covers automated Windows behavior on
  `windows-latest` (Server image), not interactive 10/11 desktops.
- **Version locations:** `package.json` and `src-tauri/tauri.conf.json` must
  match (release script enforces); crate versions inherit workspace Cargo.toml;
  `CHANGELOG.md` + `docs/releases/<version>.{en,fa}.md` are the source of notes.
- **Commands:**
  - Local manifest test: `node scripts/build_release_manifest.mjs --dir artifacts --version 2.0.0`
  - Verify: `Get-FileHash ... -Algorithm SHA256` vs `SHA256SUMS.txt`
  - Note: `artifacts/` is uploaded as the `windows-app` GitHub Actions artifact
    for 14 days on every CI run.

## Rules

NSIS installer, WebView2 handling, code signing path, auto-update, GitHub Actions Windows builds, release notes in English and Persian.

## Rules
- Keep it simple for beginners and powerful for experts; never trade one for the other.
- Test everything; update docs and examples in the same stage.
- Persian and English are both first-class.

## Deep requirements
- Beginner path and expert path on the same screen; expert details behind
  friendly expanders, never hidden functionality.
- Every action autosaves; undo/redo everywhere; crash recovery restores the
  exact canvas, selection and playground state.
- All user-facing text in English and Persian, RTL-verified, with correct fonts.
- Errors are friendly, specific and actionable: what happened, why, one-click fix.
- Performance budgets are enforced in CI; regressions block the stage.
- Telemetry is opt-in only, anonymous, and documented in plain language.
- Examples are runnable and tested; documentation is generated from the same
  source of truth as the product behavior.

## Edge cases to handle explicitly
- Invalid or conflicting user choices (duplicate keywords, impossible types,
  cyclic definitions) with guided repair, never a dead end.
- Huge projects: thousands of blocks, deep nesting, long files; virtualization
  and incremental work keep the UI at 60fps.
- Offline use, interrupted builds, failed updates, corrupted project files:
  recover gracefully, explain in plain language, lose nothing.
- Unicode and Persian identifiers, mixed RTL/LTR code, emoji in strings,
  right-to-left comments.
- Security: untrusted languages/packages run sandboxed with permission prompts.

## Acceptance evidence
- Automated tests plus a recorded manual walkthrough on Windows 10 and 11.
- Screenshots of key screens in English and Persian attached to PROGRESS.md.
- Benchmark numbers where performance is claimed; no unverified claims.
