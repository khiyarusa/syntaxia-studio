# Benchmarks

Honest numbers, including losses, published every release. The methodology:
same machine, same workload, verified identical output, median of 3 runs,
process startup included. Native programs are generated from the language
source by `syntaxia-codegen` and compiled with `rustc` release flags
(`-C opt-level=3 -C strip=symbols -C panic=abort -C codegen-units=1`; Windows
builds add `-C target-feature=+crt-static` for static CRT linking).

## Stage 06 baseline — 2026-12-21

**Environment:** Linux x86_64 dev sandbox (2 vCPU), Python 3.12.3,
Node.js v22.24.0, rustc 1.100.1. These are Linux dev-server numbers, not a
Windows release claim; Windows rounds and the full suite (JSON, HTTP, file IO,
sorting, hash maps) arrive with the release/performance stages.

| Benchmark | Native (ms) | Python (ms) | Node (ms) | Native vs Python | Native vs Node | Release binary |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `loops` — sum 0..2,000,000 | 141.42 | 453.67 | 59.20 | **3.21× faster** | **0.42× (2.39× slower)** | 377,360 B |
| `recursion` — `fib(27)` | 41.05 | 84.47 | 60.41 | **2.06× faster** | **1.47× faster** | 377,376 B |
| `strings` — 3,000 appends of `"ab"` | 4.09 | 30.92 | 52.60 | **7.56× faster** | **12.87× faster** | 377,808 B |

### Honest notes and losses

- **Loop loss to Node:** generated code still uses a boxed `Value` enum and
  `Result<Value, String>` checks on every operation so Dynamic-mode programs
  match interpreter semantics exactly. Node's JIT specializes the numeric loop
  much better here. Plan: Stage 06 codegen is correctness-first; Stages 15/19
  add unboxed/typed fast paths for `number` arithmetic while keeping parity
  tests green.
- **Recursion:** native wins by ~2× over Python and ~1.5× over Node for
  `fib(27)`, but the margin is modest because every call still allocates
  boxed `Value`s and returns `Result`.
- **Strings:** workloads are small, so Node's ~40 ms process startup dominates
  its 52.6 ms result; native process startup is ~3–4 ms. Treat this row as
  startup-sensitive and not a broad string-performance claim.
- **Binary size:** ~377 KB stripped Linux release binary including the full
  runtime helper set; Windows NSIS/static-CRT binaries are built in Windows CI
  and their sizes will be published with Stage 17 release artifacts.
- Raw outputs matched across all three implementations
  (`1999999000000`, `196418`, `6000`).

### Reproduce

```bash
python3 benchmarks/run.py
```

The harness builds `syntaxia-codegen`'s `syntaxia-build` CLI, compiles each
`benchmarks/impl/*.syntaxia` program with `--opt release`, and times the
native executable against `benchmarks/impl/*.py` and `benchmarks/impl/*.mjs`.
It refuses to report if outputs differ.

## Future suites (Stage 15 / 19)

Loops, recursion, string building, JSON parse, HTTP server, file IO, sorting,
hash maps vs Python and JavaScript on the same Windows machine, with raw
numbers and regression gates in CI.
