# v7 language & compiler depth (stage 75)

## Contract inventory (doc comments in code, tests named after ensures)

| Boundary | Location | requires → ensures |
|---|---|---|
| IR parse/save | `crates/syntaxia-ir/src/ir.rs` `parse_project_json`, `to_pretty_json` | any project bytes-as-text → valid migrated IR or plain bilingual error; deterministic round-trip; never panics |
| IR validation | `ir.rs` `validate_language` | any definition → deterministic bilingual diagnostics; never panics |
| Storage load/save | `storage.rs` `ProjectStore::load/save` | valid id + current IR → newest valid copy / atomic journal protocol; damaged files preserved; never loses the only copy |
| Parser | `syntaxia-compiler` `parse_program` | any IR + untrusted text → AST/diagnostics with line/column ≥1, bilingual, stable order, no cascade; never panics |
| Type checker | `syntaxia-types` `check_program` | any IR + text → dynamic skipped, inferred/strict diagnostics with codes/bilingual words; never panics |
| Interpreter | `syntaxia-interpreter` `run_program` | IR + source + permissions → result or bilingual runtime diagnostics; step/depth guards honoured; no host access beyond grants |
| Rust codegen | `syntaxia-codegen` `generate_rust`, `build_native` | IR + source → self-contained compilable Rust (no stubs/panic macros) or named diagnostics; honest build result |
| WASM export | `syntaxia-codegen` `generate_wasm_rust`, `build_wasm` | IR + source → cdylib source/module + honest byte size or named diagnostics |
| VS Code / docs / packages | `syntaxia-vscode` `generate_extension`, `syntaxia-docs` `generate_docs`, `syntaxia-packages` `resolve_install`, `save_lock` | deterministic outputs / atomic lock; named errors; never panics |

## Property tests & seeds

- Existing: IR parser/validation proptests (arbitrary text, Unicode/Persian edits, keyword spellings), parser arbitrary text/Unicode/prefix/long/deep, interpreter arbitrary text + tricky runtime errors, codegen arbitrary text.
- New stage 75:
  - `syntaxia-ir/tests/properties.rs` — legacy v3/v4 fixture migration losslessness (content hash + exact round-trip, IR version reaches current); generated project content round-trip property.
  - `syntaxia-interpreter/tests/properties.rs` — generated infinite loop honours random step budget 1..40, returns E6008, steps bounded, bilingual diagnostics.
  - `syntaxia-types/tests/properties.rs` (new file) — arbitrary text across all templates never panics, diagnostics have valid code/lines and both languages; typed snippet with random Unicode name.
  - `syntaxia-codegen/tests/codegen_cases.rs` — emitted Rust contains no `todo!`/`unimplemented!`/`panic!`/`dbg!` and always has `fn run()`.
- Proptest defaults: 256 cases per property (proptest crate default), deterministic CI; shrinking built in. Seeds/case counts recorded honestly here; no custom reduction.
- `syn` was not added as a dependency: generated Rust is compiled by `rustc` in the existing native/WASM conformance tests, which is a stronger check than parsing alone and avoids a new dependency.

## Conformance corpus (grew 12 → 15)

Added fa-keyword ZWNJ program, numeric edges (negative, parentheses, modulo, decimals, comparisons), and mixed fa/en stdlib strings. All 15 cases run on interpreter, native exe and WASM (existing `codegen_cases.rs` / `wasm_conformance.rs`); outputs byte-identical. Existing parser/type/runtime error suites cover error codes; unsupported features return named codes (capability matrix updated).

## Diagnostics & performance

- No new jargon; existing bilingual diagnostics retained. Error catalogue untouched this stage (copy words pass in stage 77).
- No new dependencies added. Benchmarks: existing `benchmarks/check_budgets.py` gate stays green; no dedicated Rust parse/typecheck bench was added in v6, so no before/after optimisation claim is made here (honest: hot-path numbers remain the stage 70/73 baselines + CI benchmark gate). UI async/stale-result counters already exist in Playwright/bridge generation checks from v6.

## Security

- Sandbox permissions re-audited by existing `syntaxia-interpreter/tests/security.rs` + host tests; package install path checks in `syntaxia-packages/tests/package_cases.rs`; `scripts/security_checks.py` remains a CI gate. No permission widened.
