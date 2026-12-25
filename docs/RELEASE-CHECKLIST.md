# Release Checklist — Windows 10/11

Use this checklist for every public release. Steps marked **owner-only** need
secrets or hardware the CI runner cannot provide; never commit certificates,
tokens or private keys.

## 1. Pre-release gates (automated, required)

- [ ] `main` is clean and pushed; CI run is green on **Ubuntu** and **Windows**.
- [ ] Version is identical in `package.json` and `src-tauri/tauri.conf.json`
      (checked by `scripts/build_release_manifest.mjs`); `CHANGELOG.md` and
      `docs/releases/<version>.en.md` / `.fa.md` are updated.
- [ ] `npm run lint`, `npm run typecheck`, `npm test` (300+ Vitest tests) pass.
- [ ] `npm run build`, `python3 scripts/security_checks.py` pass.
- [ ] `cargo fmt --all -- --check`, workspace clippy and tests pass;
      `python3 benchmarks/check_budgets.py` passes.
- [ ] Windows CI produced the exe, NSIS installer, `SHA256SUMS.txt`,
      `release-manifest.json`, bilingual release notes and license in the
      `windows-app` artifact.

## 2. Verify downloaded artifacts (any Windows machine)

```powershell
Get-Content .\SHA256SUMS.txt
Get-FileHash .\syntaxia-studio_7.0.0_x64-setup.exe -Algorithm SHA256
Get-FileHash .\syntaxia-studio_7.0.0_x64.exe -Algorithm SHA256
Get-Content .\release-manifest.json
```

- [ ] Both hashes match `SHA256SUMS.txt` and `release-manifest.json`.
- [ ] `release-manifest.json` commit matches the release commit and version
      matches the notes.
- [ ] `RELEASE_NOTES.en.md`, `RELEASE_NOTES.fa.md`, `LICENSE`, `SECURITY.md`
      are present.

## 3. Optional owner-only signing & updater path (not enabled / unverified for 7.0.0)

Public CI artifacts are unsigned and auto-update is off. To sign/publish:

1. **Authenticode certificate (owner-only):** obtain an EV/OV code-signing
   certificate, store it in GitHub Actions secrets (or a hardware token/HSM in
   the release environment), and configure Tauri bundler Windows signing
   (`bundle.windows.certificateThumbprint`, `digestAlgorithm`, `timestampUrl`)
   or a custom signing command. Never place certificate files/passwords in the
   repository or logs.
2. **Verify signature** on Windows:
   `Get-AuthenticodeSignature .\syntaxia-studio_7.0.0_x64-setup.exe` should show
   `Valid` with the owner's publisher subject.
3. **Auto-update (future):** add `tauri-plugin-updater`, generate an updater
   keypair offline, keep the private key/password in GitHub secrets
   (`TAURI_SIGNING_PRIVATE_KEY`, `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`), publish a
   signed `latest.json` endpoint over HTTPS, and test an update from N to N+1 on
   a clean VM. Requires owner key ownership and a hosted endpoint; not shipped
   in 7.0.0.
4. **GitHub Release:** create a tag (`v7.0.0`), attach the artifacts + checksums
   + notes, paste bilingual notes, mark pre-release only if shipping an RC.
   This is an explicit owner action; the repo has no release-publishing token.

## 4. Clean-VM manual walkthrough (Owner-only: Windows 10 and Windows 11)

Run on fresh Windows 10 22H2 and Windows 11 23H2+ x64 VMs (no Rust installed
first to test graceful toolchain messaging, then optionally install Rust +
`wasm32-unknown-unknown` for export tests). Record pass/fail, build commit,
artifact SHA256, date and screenshot paths.

| # | Step | Expected |
| --- | --- | --- |
| 1 | Verify SHA256 + run installer | NSIS current-user install completes; Start menu shortcut opens app; uninstall removes it |
| 2 | Cold launch (stopwatch/Event Viewer) | Interactive welcome screen; no remote network calls; CSP enforced |
| 3 | Create Salam starter, rename, edit words | Live sample updates; undo/redo works; autosave shows Saved |
| 4 | Run loop program in Playground | Output, variables and time-travel trace work in Persian/English RTL |
| 5 | Toggle Math/Games pack off and call helper | Friendly E6020 message; toggle back; undo works |
| 6 | Import/export project, kill app mid-edit, relaunch | Journal/backup recovers latest draft; corrupted copy preserved |
| 7 | File permission prompt (Files feature on) | Deny does nothing; Allow reads/writes only inside app-data sandbox; traversal/absolute paths rejected |
| 8 | Share dialog + embed widget | Link opens shared project; embed.html runs example offline; hash cleared after open |
| 9 | Export web widget (Rust + wasm target) | Widget.html opens offline from disk and prints expected output; missing target shows friendly E8008 |
| 10 | Native executable build (Rust) | Release/Debug/Size produce runnable exe; runtime division by zero exits cleanly without panic |
| 11 | Export VS Code extension | Folder + deterministic `.vsix` written; `code --install-extension` works; grammar/snippets/diagnostics function |
| 12 | Export documentation | Docs folder contains EN/FA Markdown, examples, offline HTML site |
| 13 | Packages: install Salam Polish, Try example, uninstall Greetings | Transitive dependency installed; live output `سلام دنیا!`; E1105 blocks removing required dependency |
| 14 | Sensitive package Pixel Net | Blocked with W1101 until consent checkbox checked; installed after consent |
| 15 | Gallery: search Nava, run example, rate, Use language, import bundle | Ratings persist; one-click install opens editor and autosaves; bad bidi bundle rejected |
| 16 | Copilot: keywords, problems, example, binding demo, review | Offline actions work; applying keyword/example/fix is undoable |
| 17 | Theme/dark mode/Persian RTL/Persian numerals/Jalali dates | No clipped text, correct fonts, accessible contrast; keyboard navigation and modal focus traps work |
| 18 | Offline test: disconnect network | All core features work offline; no telemetry/network errors |
| 19 | First-run tour + template Try it | Tour works/skips; Try it preloads a runnable sample; Run shows output in under 10 seconds |
| 20 | Quests + examples gallery | Complete a quest with live block check/hints/confetti; progress survives reload; example Open & remix confirms before replacing |
| 21 | High contrast + 200% text + screen reader (NVDA) | Contrast switch persists; no overflow at 200%; canvas/errors/run output announce as documented in docs/accessibility.md |
| 22 | Fix-it buttons & undo | Broken quote/bracket/type/name offers friendly fix, applies and Undo restores exactly |

- [ ] Windows 10 walkthrough recorded (tester, date, commit, SHA256, screenshots, issues)
- [ ] Windows 11 walkthrough recorded (tester, date, commit, SHA256, screenshots, issues)
- [ ] Any failures triaged and fixed (or documented as known limits in release notes)

> Honest status for 7.0.0: automated Ubuntu + Windows CI build/test and
> installer artifact/checksum checks are green, and the unsigned GitHub
> Release v7.0.0 is published with checksums, manifest and bilingual notes.
> The installer is unsigned, auto-update is off, and the fresh Windows 10/11
> clean-VM walkthrough + NVDA/VoiceOver pass remain owner checklist items
> that require owner hardware and signing secrets. This table is the release
> evidence checklist for the owner before wider distribution.
