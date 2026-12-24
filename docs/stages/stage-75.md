# Stage 75 — Language & compiler depth: contracts and proof

Plan: §10 (contracts, property tests, Rust, conformance), §11,
§12 (diagnostics words). Skills: stage-runner, compiler-guardian,
type-system-checker, codegen-parity, test-engineer,
performance-optimizer, security-auditor.
Tools: `cargo test`, proptest, conformance corpus, benchmarks
(`benchmarks/check_budgets.py` lineage), clippy `-D warnings`.

## Goal

The hidden depth gets stronger and provably correct: written
contracts on every load-bearing boundary, property tests that
hunt real bugs, backends that agree, diagnostics a beginner
understands, Rust doing the heavy work fast.

## Contracts (write them in code, test them)

Implement/document the full §10.1 table for: IR load/save,
migration, lexer, parser, type checker, interpreter, Rust
codegen, WASM export, backend parity, autosave/journal, export
flow. Each contract: `requires:` / `ensures:` in doc comments,
debug assertions where cheap, tests named after the ensures
clause they prove.

## Tasks

- [ ] Contract pass over crates (`syntaxia-ir`, `-compiler`,
      `-interpreter`, `-types`, `-codegen`, `-vscode`, `-docs`,
      `-packages`): doc comments + assertions + missing-error
      paths turned into named, plain-words diagnostics.
- [ ] Property tests (Rust/proptest): IR round-trip, migration
      losslessness v1–v6 fixtures → v7 (user-content hash
      preserved), parser never-panics on token soup + random
      bytes, lexer round-trip, codegen output parses as Rust,
      interpreter step-limit honoured on generated loops.
      Shrunk counterexamples committed as regressions.
- [ ] Conformance corpus growth: fa-keyword programs, Unicode
      strings, numeric edges, stdlib pack coverage, error cases
      (same diagnostic code on all backends). Capability matrix
      updated; unsupported = named error, never silent divergence.
- [ ] Diagnostics words: top beginner errors rewritten §9-style
      (what/where/next step) fa+en, error catalogue synced, codes
      stable. No jargon in default surface (banned-word list from
      v6 plan §7.3 still applies).
- [ ] Async/cancellable compiler calls from UI: debounce,
      generation counters discard stale results, typing latency
      budget (§11) measured; UI thread never blocks.
- [ ] Rust hot-path profiling: parse/typecheck/codegen on a large
      fixture language; optimise only with before/after numbers;
      no new heavy dependency without DECISIONS entry.
- [ ] Security: sandbox permissions for untrusted languages/
      packages re-audited (file/network grants explicit), package
      install path checks, `scripts/security_checks.py` green.
- [ ] Stdlib packs: gaps found by conformance fixed or honestly
      matrixed; pack docs strings pass §9 voice (full purge is
      stage 77, no new AI-voice strings allowed from here on).

## Tests

- [ ] `cargo test` workspace (Ubuntu core + Windows full in CI),
      clippy `-D warnings`, fmt check — all green, counts reported.
- [ ] Property case counts + seeds in PROGRESS; CI runtime sane
      (shard/reduce cases before weakening properties).
- [ ] Benchmarks vs stage-70 baselines; regressions explained or
      fixed, never silently re-baselined.
- [ ] Fuzz-ish corpus: committed seed corpus for parser/IR,
      run in CI with time cap.

## Evidence for PROGRESS

Contract inventory, property counts/seeds, conformance corpus
size + parity result, benchmark deltas, diagnostics examples
fa/en. Pushed + CI green + evidence = done.
