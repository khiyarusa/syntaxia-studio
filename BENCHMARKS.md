# Benchmarks

Honest numbers, including losses, published every release. Methodology: same
machine, same workload, verified identical output, median of 3 runs, process
startup included. Native programs are generated from language source by
`syntaxia-codegen` and compiled with `rustc` release flags (`-C opt-level=3 -C
strip=symbols -C panic=abort -C codegen-units=1`; Windows builds add
`-C target-feature=+crt-static`).

## Stage 19 final baseline — 2026-12-21

**Environment:** Linux x86_64 dev sandbox (2 vCPU), Python 3.12.3,
Node.js v22.24.0, rustc 1.100.1. These are Linux dev-server numbers, not a
Windows release claim; Windows native timings and clean-VM evidence remain
release-owner checklist items (`docs/RELEASE-CHECKLIST.md`).

| Benchmark (Stage 19 scale) | Native (ms) | Python (ms) | Node (ms) | Native vs Python | Native vs Node | Release binary |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `loops` — sum 0..5,000,000 | 8.06 | 1067.59 | 64.27 | **132.52× faster** | **7.98× faster** | 361,688 B |
| `recursion` — `fib(32)` | 20.54 | 653.13 | 104.45 | **31.80× faster** | **5.09× faster** | 361,720 B |
| `strings` — 10,000 appends of `"ab"` | 16.09 | 36.57 | 52.48 | **2.27× faster** | **3.26× faster** | 377,808 B |
| `json_parse` — 2,000 `fromJson` parses | 11.10 | 47.65 | 56.04 | **4.29× faster** | **5.05× faster** | 417,448 B |
| `list_update` — 5,000 indexed list updates | 21.50 | 30.76 | 52.73 | **1.43× faster** | **2.45× faster** | 389,928 B |

Raw outputs matched across all implementations:
`12499997500000`, `2178309`, `20000`, `22000`, `127500`.

### What changed across Stage 15 → Stage 19

- **Unboxed numeric fast path (Stage 15, kept):** pure numeric programs
  (numbers, `+ - *`, numeric comparisons, boolean logic, let/assignment, numeric
  print, if/while, numeric functions with all paths returning) compile to direct
  `f64` Rust with no boxed `Value`/`Result`; other programs fall back to the
  exact dynamic runtime. `loops` improved from Stage 06's 141.42 ms (loss to
  Node) to 8.06 ms at a 2.5× larger workload; `recursion` improved from 41.05 ms
  (fib 27) to 20.54 ms at fib(32) (roughly 9× more calls).
- **Extreme workload scaling (Stage 19):** every suite now runs longer workloads
  so process startup is a smaller share: loops 2M→5M, recursion fib 27→32,
  strings 3k→10k appends, JSON parses 300→2,000. Added `list_update` (5,000
  indexed list writes via Stage 18 mutable collections) to track dynamic
  collection overhead honestly.
- **Mutable collection bug found by new benchmark:** the self-referential update
  `xs[k] = xs[k] + 1` initially produced a Rust borrow error in generated code;
  fixed by evaluating index/value into temporaries before calling
  `value_index_set`, and locked by an updated three-way conformance program.
- **Tighter CI regression gates** (`benchmarks/check_budgets.py`): loops ≥60×
  Python, recursion ≥15×, strings ≥1.2×, json_parse ≥1.25×, list_update ≥0.75×,
  binaries ≤2 MB. Thresholds are deliberately below measured medians to tolerate
  CI variance while catching real regressions (run-to-run json/strings variance
  was observed: json parse measured 2.2–4.3× Python across repeated local runs;
  thresholds reflect the conservative lower bound).

### Honest notes and remaining gaps

- **String building is O(n²) with immutable string concatenation in the dynamic
  runtime**; at 10k appends native is 2.27× faster than Python and 3.26× faster
  than Node, down from 7.6× at 3k because Python's in-place string optimization
  handles this small size well. A rope/builder fast path is future work.
- **Mutable list updates are boxed/dynamic** (1.43× Python, 2.45× Node here);
  extending the numeric fast path to typed numeric lists is future work.
- **Recursion** beats Python 31.8× and Node 5.1× at fib(32); it does not reach
  the 50× Python bound of the loops budget. Native `f64` recursion is already
  unboxed in the fast path; further gains would need algorithm-level changes that
  are intentionally not applied (semantics must stay exact).
- **Memory** is not yet measured as RSS; binary sizes are 361–417 KB. Larger JSON
  payloads may change ratios; Stage 19 keeps the benchmark document honest about
  scope.
- **Windows native timings**, Tauri executable cold start, clean-VM installer
  checks and HTTP/file/sorting/hash-map suites remain release/owner evidence
  (requires Windows hardware and stdlib capabilities not shipped yet); browser
  preview cold start (<1.5 s), interpreter small-program (<100 ms), 5,000-block
  validation/windowing and CI budgets are enforced automatically.

## Historical baselines

### Stage 15 baseline — 2026-12-21

| Benchmark | Native (ms) | Python (ms) | Node (ms) | Native vs Python | Native vs Node |
| --- | ---: | ---: | ---: | ---: | ---: |
| `loops` — sum 0..2,000,000 | 4.18 | 449.50 | 61.90 | 107.56× | 14.81× |
| `recursion` — `fib(27)` | 3.21 | 84.01 | 57.14 | 26.20× | 17.82× |
| `strings` — 3,000 appends | 3.90 | 29.75 | 54.69 | 7.62× | 14.01× |
| `json_parse` — 300 parses | 2.80 | 37.21 | 53.36 | 13.30× | 19.08× |

### Stage 06 baseline — 2026-12-21

| Benchmark | Native (ms) | Python (ms) | Node (ms) | Native vs Python | Native vs Node |
| --- | ---: | ---: | ---: | ---: | ---: |
| `loops` | 141.42 | 453.67 | 59.20 | 3.21× | 0.42× (published loss) |
| `recursion` | 41.05 | 84.47 | 60.41 | 2.06× | 1.47× |
| `strings` | 4.09 | 30.92 | 52.60 | 7.56× | 12.87× |

### Reproduce

```bash
python3 benchmarks/run.py             # raw JSON numbers (median of 3, verifies outputs)
python3 benchmarks/check_budgets.py   # CI regression gate
cargo test -p syntaxia-interpreter --test performance
cargo test -p syntaxia-ir --test performance
npx vitest run src/performance.test.tsx
npx playwright test -g "cold start to interactive"
```


> CI budget note (2026-12-22): shared Ubuntu runners measured recursion between
> 16.2× and 31.8× vs Python across identical commits, so the recursion gate is
> set to ≥15× (still well above Python and below every measured run) while the
> published local baseline remains 31.8×. Other gates were unaffected.
>
> CI budget note (Stage 24): shared runners measured loops between 70.2× and
> 74.98× vs Python across identical commits (vs 132× on the local baseline),
> even with an automatic retry. The loops gate is now ≥60× (still above the
> original 50× target and below every CI measurement with margin), while every
> run still verifies identical output and applies the same thresholds.
