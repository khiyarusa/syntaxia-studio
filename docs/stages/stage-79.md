# Stage 79 — Release 7.0.0

Plan: §13 (truth rule), §9 (release words), §11 (sizes),
§14 (watch removal only after verified release).
Skills: stage-runner, release-manager, docs-examples-writer,
security-auditor, bug-hunter. Tools: GitHub Actions Windows +
Ubuntu, release manifest/checksum scripts, `gh`/GitHub API as
available on the build server.

## Goal

Ship 7.0.0 honestly: installers that exist, checksums that match,
release notes a human wrote, version numbers that agree
everywhere.

## Contracts

- Release `requires:` stage 78 acceptance green;
  `ensures:` tag `v7.0.0` points at the green-CI commit,
  artifacts + checksums published, notes fa/en, sizes honest.
- Version alignment `requires:` bump list;
  `ensures:` package.json, Cargo workspace, Tauri config, About
  screen, README, changelog all say 7.0.0 (script-checked).

## Tasks

- [ ] Version bump everywhere + alignment script/test in CI.
- [ ] CHANGELOG 7.0.0 entry, human voice (§9): what changed for
      users first (canvas, words, speed), internals second.
- [ ] Release notes en + fa (`docs/releases/` house style):
      highlights in plain words, known limits, signing status
      stated plainly (unsigned if unsigned — never implied
      signed), upgrade note (old projects open fine), creator
      line discreet (Amin · Telegram @mozrd) if house style
      includes it, matching About.
- [ ] Windows installer + exe from CI, checksums + manifest
      (`scripts/build_release_manifest.mjs` lineage, version
      parameter updated), artifact sizes vs §11 gate reported.
- [ ] Final CI green on the exact release commit (Ubuntu +
      Windows); tag `v7.0.0`; GitHub Release published with
      artifacts, checksums, notes. Verify release URL + assets
      by reading them back from GitHub, not from local files.
- [ ] README screenshots/badges/version references current;
      capability matrix + perf budgets docs final.
- [ ] PROGRESS milestone summary stages 70–79: evidence pack
      (SHAs, CI links, canvas %, census, budgets, matrix,
      release URL), honest waivers carried forward, candidate
      v8 list (ideas only, nothing started).
- [ ] Owner-only blockers (signing secrets etc.) recorded
      truthfully if still open; everything else done.

## Tests

- [ ] Clean-machine smoke (CI Windows): install → launch →
      make language → run → export, on the release artifact.
- [ ] Checksum verification script over published assets.
- [ ] Version-alignment test green; About shows 7.0.0 (E2E).

## Evidence for PROGRESS

Release URL, tag SHA = green CI commit, artifact names/sizes/
checksums, CI run links, milestone summary. Only then is v7
complete and the supervision watch removed (plan §14).
Pushed + CI green + evidence = done.
