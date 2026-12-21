# Benchmarks

Honest numbers, including losses, published every release. Methodology: same
machine, same workload, verified identical output, median of 3 runs, process
startup included. Native programs are generated from language source by
`syntaxia-codegen` and compiled with `rustc` release flags (`-C opt-level=3 -C
strip=symbols -C panic=abort -C codegen-units=1`; Windows builds add
`-C target-feature=+crt-static`).

## Stage 15 baseline — 2026-12-21

**Environment:** Linux x86_64 dev sandbox (2 vCPU), Python 3.12.3,
Node.js v22.24.0, rustc 1.100.1. These are Linux dev-server numbers, not a
Windows release claim; Windows numbers and the full HTTP/file/sort/map suites
remain release/performance work (Stage 16/17/19).

| Benchmark | Native (ms) | Python (ms) | Node (ms) | Native vs Python | Native vs Node | Release binary |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `loops` — sum 0..2,000,000 | 4.18 | 449.50 | 61.90 | **107.56× faster** | **14.81× faster** | 361,688 B |
| `recursion` — `fib(27)` | 3.21 | 84.01 | 57.14 | **26.20× faster** | **17.82× faster** | 361,720 B |
| `strings` — 3,000 appends of `"ab"` | 3.90 | 29.75 | 54.69 | **7.62× faster** | **14.01× faster** | 377,808 B |
| `json_parse` — 300 `fromJson` parses | 2.80 | 37.21 | 53.36 | **13.30× faster** | **19.08× faster** | 417,448 B |

Raw outputs matched across all implementations: `1999999000000`, `196418`,
`6000`, `3300`.

### What changed in Stage 15

- **Unboxed numeric fast path** in native codegen: programs that use only
  numbers, `+ - *`, numeric comparisons, boolean `and`/`or`/`not`,
  `let`/assignment, `print` of numbers, `if`, `while` and top-level numeric
  functions (with all paths returning) are transpiled to direct `f64` Rust with
  no boxed `Value` enum or `Result` checks. Anything else (strings, lists, maps,
  builtins, division/modulo, nested lets, truthy-number conditions, unknown
  names) falls back to the general dynamic runtime so error diagnostics and
  semantics stay exact. `loops` moved from **141.42 ms (0.42× Node, a published
  loss) to 4.18 ms (14.81× Node)**, and `recursion` from 41.05 ms to 3.21 ms.
- **JSON parse benchmark added** (`benchmarks/impl/json_parse.*`): parses a
  small JSON document 300 times using the stdlib `fromJson` pack vs Python
  `json.loads` and Node `JSON.parse`; the dynamic path already wins here because
  the Rust runtime parser allocates compact `BTreeMap`/`Vec` values with no
  process overhead.
- **CI budget gates**: `python3 benchmarks/check_budgets.py` rebuilds the
  release CLI, runs the full harness (which refuses mismatched outputs), and
  fails Ubuntu CI if loops < 50× Python, recursion < 10×, strings < 2×, JSON
  parse < 2×, or any release binary exceeds 2 MB. Performance budgets are also
  covered by Rust tests (`small_playground_program_runs_under_100ms`,
  `validating_a_5000_block_language_is_fast`), Vitest
  (`src/performance.test.ts`: browser interpreter < 100 ms, 5,000-block
  validation/reducer < 250/50 ms, windowed 40-of-5,000 types DOM) and a
  Playwright cold-start budget (< 1.5 s to interactive welcome, measured on the
  browser preview).

### Honest notes and remaining gaps

- `loops` now exceeds the 50–100× Python budget on this Linux machine; the CI
  gate uses the conservative 50× threshold. Absolute milliseconds include
  process startup (~2–3 ms), so small workloads are startup-sensitive.
- `recursion` still uses boxed `Value`s because function results are dynamic;
  it beats Python 26× and Node 18× here but does not hit 50×. Further unboxed
  typed-function codegen is planned for Stage 19 (Extreme Performance).
- `strings` and `json_parse` dynamic paths beat Python/Node in this small
  workload, but binary size (~400 KB) and allocation-heavy JSON parsing could
  lose on larger payloads; Stage 19 will publish bigger suites.
- Cold start budget is measured for the browser preview welcome screen in
  Playwright; the Windows Tauri executable start time (target < 1.5 s) and
  clean-VM installer tests remain Stage 17 release evidence.
- 5,000-block performance is enforced for validation, reducer updates and
  windowed custom-type rendering (40 visible block DOM nodes with "Show more");
  actual 60 fps interaction profiling on Windows is not automated yet.
- HTTP server, file IO, sorting and hash-map suites from docs/25 remain future
  work because native/WASM stdlib file/network/collections caps are not shipped
  yet (see capability matrix).

### Reproduce

```bash
python3 benchmarks/run.py             # raw JSON numbers (median of 3)
python3 benchmarks/check_budgets.py   # CI budget gate
cargo test -p syntaxia-interpreter --test performance
cargo test -p syntaxia-ir --test performance
npx vitest run src/performance.test.tsx
npx playwright test -g "cold start to interactive"
```

## Stage 06 baseline (historical) — 2026-12-21

| Benchmark | Native (ms) | Python (ms) | Node (ms) | Native vs Python | Native vs Node |
| --- | ---: | ---: | ---: | ---: | ---: |
| `loops` | 141.42 | 453.67 | 59.20 | 3.21× | 0.42× (loss) |
| `recursion` | 41.05 | 84.47 | 60.41 | 2.06× | 1.47× |
| `strings` | 4.09 | 30.92 | 52.60 | 7.56× | 12.87× |

## Future suites (Stage 16/17/19)

Loops, recursion, string building, JSON parse, HTTP server, file IO, sorting,
hash maps vs Python and JavaScript on the same Windows machine, with raw
numbers and regression gates in CI.
