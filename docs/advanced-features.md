# Advanced Language Features

Stage 18 adds advanced language capabilities with full parity across the
browser interpreter, Rust interpreter, native Rust codegen and WebAssembly
codegen, without weakening earlier stages.

## Mutable lists and maps (index assignment)

Lists and maps were read-only in previous stages; Stage 18 adds item assignment
statements:

```syntaxia
let scores = [10, 20, 30]
scores[0] = scores[0] + 5

let player = { "name": "Mina", "score": 0 }
player["score"] = scores[0]
draw(player)   # {"name": "Mina", "score": 15}
draw(scores)   # [15, 20, 30]
```

### Syntax

`name[index] = value` where `name` is a declared variable, `index` is any
expression and `value` is any expression. Whitespace, indentation/braces and
the language's active keywords are unchanged; operators are still gated by the
`assignment` operator flag (parser reports the friendly operator diagnostic
when assignment is off). Friendly parser diagnostics (`E5005`) cover a missing
`]` or `=` with examples like `items[0] = 5`.

### Semantics

- **Lists:** index must be a finite whole number (`E6002` otherwise); it must
  be `0 <= index < length` (`E6012` with the same message/hint as list reads
  outside range); the item is replaced in place. Out-of-range writes never grow
  the list.
- **Maps:** key must be text (`E6002` otherwise); the key is inserted or
  overwritten (new keys are allowed). Maps remain `BTreeMap`-backed so display
  and JSON output order stay deterministic/sorted.
- **Other targets:** text and scalar values cannot be index-assigned (`E6002`:
  “Only lists and maps can be updated by index.”).
- **Unknown variable:** `E6001` (interpreter/codegen variable check) / `E7004`
  (type checker) with the existing friendly hints.
- Evaluation order is index expression then value expression; variables not
  affected by an error stay unchanged (failed writes leave data intact).

### Type checking

In Inferred/Strict modes:

- variable must exist (`E7004`),
- variable must be a `list<T>` or `map<T>` (`E7021` for other types),
- list index must be number (`E7020`), map key must be text (`E7020`),
- assigned value must match the list/map element type (`E7008` with examples).
- Dynamic mode skips static checks; runtime guards still apply.

### Backend parity

| Backend | Implementation |
| --- | --- |
| Rust interpreter | `assign_index_value` helper + `Statement::IndexAssign` arm; mutations propagate through scopes and trace snapshots |
| Browser interpreter | mirror in `src/interpreter.ts` (`case 'indexAssign'`) using the same diagnostics |
| Type checkers | Rust `syntaxia-types` + TS mirror with E7004/E7008/E7020/E7021 |
| Native Rust codegen | shared runtime helper `value_index_set(&mut Value, &Value, Value)` emitted as `value_index_set(&mut target, &index, value)?`; fast numeric path rejects `IndexAssign` and falls back to the dynamic runtime |
| WebAssembly | uses the same generated runtime template, so the new helper works automatically |

### Tests and examples

- Parser fixture (`examples/fixtures/parser-cases.json`): list/map assignment
  statement kinds `indexAssign`.
- Interpreter fixtures: list/map mutation + output/variables, E6012 out-of-range,
  E6002 wrong map key, E6002 text target, E6001 unknown variable (Rust and TS
  mirrors locked to shared fixtures).
- Type fixtures: inferred valid mutation, E7008 list item mismatch, E7020 map
  key mismatch, E7021 non-collection target, E7004 unknown variable.
- Three-way conformance program (`examples/conformance/cases.json`): list/map
  mutation output compared byte-for-byte across interpreter, native exe and WASM.
- Run example: `examples/features/list-map-mutation.syntaxia`.
- Golden generated Rust regenerated for the extended runtime template; the
  numeric fast-path tests and Stage 15 budgets still pass.

## Scope and honest deferred items

This stage's implemented advanced capability is safe, deterministic mutable
collections across all backends. Other items previously listed in the
capability matrix remain explicitly deferred (documented, not silently dropped):

- **Classes / async runtime objects:** the `classes` and `async` feature toggles
  are still surfaced by validation/designer/copilot warnings where
  unimplemented; no class or async runtime semantics are claimed.
- **Generic custom types / flow-sensitive narrowing:** generic functions work;
  generic structs/unions and full flow narrowing are not implemented.
- **First-class closures / anonymous functions:** top-level named functions and
  recursion work; closures capture/values are not supported.
- **Localized builtin aliases (Persian function names):** builtin names remain
  English identifiers; UI/diagnostics/docs are EN/FA.
- **Live canvas/UI renderers:** games/UI packs produce serializable descriptors;
  a rendering host remains future work.

These gaps are tracked in `docs/capability-matrix.md` and `DECISIONS.md`
(D-0048/D-0049).
