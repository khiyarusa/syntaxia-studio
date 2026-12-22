# Standard Library Packs

Syntaxia Studio ships a small, deterministic standard library that each language
can turn on or off pack by pack. Packs are stored in the language IR
(`language.packs`, additive in `irVersion: 1`) so old projects open with safe
defaults. Every pack has docs, runnable examples in `examples/stdlib/`, tests,
and a capability row in [`capability-matrix.md`](capability-matrix.md).

## How packs work

- **Library packs card** in Design choices lists all packs. Ready packs have a
  switch (On/Off); planned packs show a stage badge and an honest note, never a
  fake toggle.
- **Turning a pack off** is undoable and autosaved like every other designer
  change. Calls into a disabled pack fail with a friendly bilingual diagnostic
  instead of silently doing nothing:
  - `E6020` in the interpreter/playground: “The Math pack is turned off in this
    language. Turn it on in Library packs or remove this call.” (and the
    Persian equivalent).
  - `E8015` at native/WASM codegen time for the same situation.
  - Ready packs in Stage 26: core, math, strings, lists & maps, JSON,
    dates/Jalali, files, HTTP, crypto, games 2D and UI windows; planned:
    automation, SQLite.
- **Defaults** (also applied to older projects): `core`, `math`, `strings`,
  `json`, `dates`, `files`, `http` and `crypto` are on; planned packs (`games`,
  `ui`, `automation`, `sqlite`) are off. File and network *language features*
  (`features.files`, `features.network`) still gate their permissions
  separately, so existing projects behave the same.
- **One implementation, three backends**: the interpreter (Rust and the
  fixture-locked browser mirror), the native Rust code generator and the
  WebAssembly backend implement the same functions with the same display,
  error codes and rounding rules. `examples/conformance/cases.json` includes
  stdlib programs run byte-for-byte across interpreter, native exe and WASM.
- **Runtime error codes** (friendly EN/FA messages with line/column):
  - `E6020` pack is off
  - `E6022` invalid numeric/range argument (`sqrt` of a negative number, `pow`
    overflow, `clamp` with reversed bounds, bad `substring` positions)
  - `E6023` JSON error (`toJson`/`fromJson`)
  - `E6024` Base64 error (`base64Decode`)
  - `E6025` date error (`toJalali`, `toGregorian`, `isJalaliLeap`)
  - Wrong argument types reuse `E6002`; wrong argument count reuses `E6005`.
- **Type checking**: Inferred/Strict modes know the signature of every ready
  function (numbers, text, booleans, `list<text>`); `fromJson` and `typeOf`
  return `any`/`text` respectively.
- **Native/WASM limits:** `readFile`, `writeFile` and `fetch` are only
  available in the sandboxed desktop playground (permission prompts + app-data
  sandbox); native/WASM builds report friendly `E8001` compile diagnostics.
  Everything else works in all three backends.
- **Persian/English**: the UI, docs and every diagnostic are localized EN/FA.
  Built-in function names are English identifiers in this stage; localized
  aliases are tracked in the capability matrix for a later stage.
- **Determinism:** no function uses wall-clock time, unseeded randomness or
  the network, so conformance tests are stable across platforms. `random` and
  `randomInt` use an explicit whole-number seed that gives the same result in
  every backend. Dates use the arithmetic Jalali calendar with explicit
  validation.

## Pack registry (single source of truth: `examples/fixtures/pack-registry.json`)

| Pack | Status | Stage | Functions |
| --- | --- | --- | --- |
| `core` | Ready | 08 | `len`, `typeOf`, `assert`, `error` |
| `math` | Ready | 08 | `abs`, `min`, `max`, `floor`, `ceil`, `round`, `sqrt`, `pow`, `clamp`, `random`, `randomInt` |
| `strings` | Ready | 08 | `upper`, `lower`, `trim`, `contains`, `startsWith`, `endsWith`, `replace`, `split`, `join`, `substring` |
| `lists` | Ready | 26 | `push`, `reverse`, `sort`, `slice`, `indexOf`, `keys`, `values`, `hasKey`, `get` |
| `json` | Ready | 08 | `toJson`, `fromJson` |
| `dates` | Ready | 08 | `toJalali`, `toGregorian`, `isJalaliLeap` |
| `files` | Ready | 08 | `readFile`, `writeFile` (desktop sandbox only) |
| `http` | Ready | 08 | `fetch` (permission-gated; real network pack later) |
| `crypto` | Ready | 08 | `sha256`, `base64Encode`, `base64Decode` |
| `games` | Ready | 13 | `distance`, `lerp`, `sign`, `rectOverlap`, `circleOverlap`, `sprite` |
| `ui` | Ready | 13 | `panel`, `button`, `textInput`, `checkbox` |
| `automation` | Planned | 16 | permission-gated app control |
| `sqlite` | Planned | 16 | local SQLite tables and queries |

## Function reference (ready packs)

### Core

| Function | Signature | Notes |
| --- | --- | --- |
| `len(value)` | `len(list \| map \| text) -> number` | Lists/maps count entries; text counts Unicode characters (emoji and Persian letters count as one). |
| `typeOf(value)` | `typeOf(any) -> text` | `"number"`, `"text"`, `"boolean"`, `"list"`, `"map"`, `"function"`, `"struct"`, `"enum"`, `"nothing"`. |
| `assert(condition, message)` | `assert(any, text) -> boolean` | Stops with friendly `E6026` and your message when `condition` is false/empty; returns `true` otherwise. |
| `error(message)` | `error(text) -> any` | Stops the program on purpose with friendly `E6026` and your message. |

```syntaxia
draw(typeOf(42))
draw(len([1, 2, 3]))
```

### Math

| Function | Signature | Notes |
| --- | --- | --- |
| `abs(number)` | `number` | Absolute value. |
| `min(a, b)`, `max(a, b)` | `number` | Smaller/larger of two finite numbers. |
| `floor(number)`, `ceil(number)` | `number` | Round down/up. |
| `round(number)` | `number` | Rounds halves away from zero (`2.5 → 3`, `-2.5 → -3`) in every backend. |
| `sqrt(number)` | `number` | Negative input → `E6022`. |
| `pow(base, exponent)` | `number` | Overflow/non-finite result → `E6022`. |
| `clamp(value, low, high)` | `number` | Clamps into `[low, high]`; reversed bounds → `E6022`. |
| `random(seed)` | `number` | Deterministic pseudo-random number in `[0, 1)` from a whole-number seed `0…2147483647`; same seed → same result in every backend. Invalid seed → `E6022`. |
| `randomInt(seed, low, high)` | `number` | Whole number in `[low, high]` (inclusive) using the same seeded step; `low > high` or range `> 4294967296` → `E6022`. |

```syntaxia
draw(round(2.5))
draw(clamp(15, 0, 10))
```

### Strings

Unicode-aware: positions and `len` count characters, not UTF-16 code units.
Persian text, emoji and mixed RTL/LTR strings work in all backends.

| Function | Signature | Notes |
| --- | --- | --- |
| `upper(text)`, `lower(text)`, `trim(text)` | `text` | Case and outer whitespace. |
| `contains(text, part)`, `startsWith(text, prefix)`, `endsWith(text, suffix)` | `boolean` | Substring checks. |
| `replace(text, from, to)` | `text` | Replaces every occurrence. |
| `split(text, separator)` | `list` of `text` | Empty separator splits into characters. |
| `join(list, separator)` | `text` | Every item must be text (`E6002`). |
| `substring(text, start, end)` | `text` | Whole positions with `0 ≤ start ≤ end`; `end` clamps to length; invalid → `E6022`. |

```syntaxia
draw(trim("  سلام دنیا  "))
draw(join(split("a,b,c", ","), "-"))
draw(substring("😀ab", 0, 2))
```

### Lists & maps

All helpers return a new value; assign the result (`items = push(items, 3)`) if you want to keep it.

| Function | Signature | Notes |
| --- | --- | --- |
| `push(list, value)` | `list` | New list with `value` added at the end. |
| `reverse(list)` | `list` | New list in reverse order. |
| `sort(list)` | `list` | New sorted list: all numbers ascending, or all text alphabetically; mixed/list of other kinds → `E6002`. |
| `slice(list, start, end)` | `list` | Positions `0 ≤ start ≤ end`, `end` clamps to length; invalid → `E6022`. |
| `indexOf(list, value)` | `number` | First matching position or `-1`. |
| `keys(map)` | `list` of `text` | Map keys in sorted order. |
| `values(map)` | `list` | Map values in the same key order. |
| `hasKey(map, key)` | `boolean` | Whether the map has the text key. |
| `get(map, key, fallback)` | `any` | Value for the key, or `fallback` when missing. |

```syntaxia
draw(push([1, 2], 3))
draw(sort([3, 1, 2]))
draw(keys({"b": 2, "a": 1}))
draw(get({"a": 1}, "missing", 0))
```

### JSON

| Function | Signature | Notes |
| --- | --- | --- |
| `toJson(value)` | `text` | Numbers, text, `true`/`false`, `null`, lists and maps with keys sorted alphabetically; compact output; structs/enums/functions or non-finite numbers → `E6023`. |
| `fromJson(text)` | `any` | Strict JSON parser (objects → maps, arrays → lists, escapes incl. `\uXXXX` surrogate pairs); syntax errors → `E6023` near the position; nesting limited to 64 levels. |

```syntaxia
let data = { "name": "سلام", "nums": [1, 2, 3], "ok": true }
let text = toJson(data)
draw(fromJson(text)["nums"][1])
```

### Dates & Jalali

Uses the arithmetic Jalali calendar. Dates are formatted `YYYY/MM/DD` with
zero-padded month/day and ASCII digits (localized display is a UI concern).

| Function | Signature | Notes |
| --- | --- | --- |
| `toJalali(year, month, day)` | `text` | Gregorian year 1–9999, month 1–12, real day (`E6025` otherwise). |
| `toGregorian(year, month, day)` | `text` | Jalali year 1–9999, month 1–12, real day including leap Esfand (`E6025` otherwise). |
| `isJalaliLeap(year)` | `boolean` | True for Jalali leap years (e.g. 1403 true, 1404 false). |

```syntaxia
draw(toJalali(2024, 3, 20))
draw(toGregorian(1403, 1, 1))
draw(isJalaliLeap(1403))
```

### Files (desktop sandbox only)

| Function | Signature | Notes |
| --- | --- | --- |
| `readFile(path)` | `text` | Requires `features.files` and the Files pack; permission prompt; relative paths inside the app-data `sandbox/` folder; browser preview stays sandboxed (`E6011`); native/WASM → `E8001`. |
| `writeFile(path, text)` | `boolean` | Same guards with write permission (`E6010` denied). |

### HTTP

| Function | Signature | Notes |
| --- | --- | --- |
| `fetch(url)` | `text` | Requires `features.network` and the HTTP pack; permission prompt; browser preview unavailable (`E6011`); native/WASM → `E8001`; real network implementation lands in the stdlib/security stages. |

### Crypto basics

| Function | Signature | Notes |
| --- | --- | --- |
| `sha256(text)` | `text` | Lowercase hex SHA-256 of UTF-8 bytes. |
| `base64Encode(text)` | `text` | Standard Base64 of UTF-8 bytes. |
| `base64Decode(text)` | `text` | Whitespace ignored; invalid Base64 or UTF-8 → `E6024`. |

```syntaxia
draw(sha256("hello"))
draw(base64Decode(base64Encode("سلام 😀")))
```

### Games 2D

Deterministic geometry and scene-descriptor helpers for 2D games. Scene
descriptors are ordinary maps with a sorted `kind` key so they print and
serialize with `toJson` consistently across backends.

| Function | Signature | Notes |
| --- | --- | --- |
| `distance(x1, y1, x2, y2)` | `number` | Euclidean distance. |
| `lerp(a, b, t)` | `number` | Linear mix (`a + (b - a) * t`). |
| `sign(number)` | `number` | `1`, `-1` or `0`. |
| `rectOverlap(ax, ay, aw, ah, bx, by, bw, bh)` | `boolean` | Axis-aligned rectangle overlap. |
| `circleOverlap(x1, y1, r1, x2, y2, r2)` | `boolean` | Circle overlap; negative radius → `E6022`. |
| `sprite(x, y, size, color, label)` | `map` | `{kind:"sprite", x, y, size, color, label}`; size ≤ 0 → `E6022`. |

```syntaxia
draw(distance(0, 0, 3, 4))
draw(toJson(sprite(10, 20, 4, "#F2C94C", "player")))
```

### UI windows

Deterministic descriptors for small window layouts. They are maps ready for
rendering or JSON export.

| Function | Signature | Notes |
| --- | --- | --- |
| `panel(title, width, height)` | `map` | `{kind:"panel", title, width, height}`; non-positive size → `E6022`. |
| `button(label, x, y, width, height)` | `map` | `{kind:"button", label, x, y, width, height}`; non-positive size → `E6022`. |
| `textInput(label, value)` | `map` | `{kind:"input", label, value}`. |
| `checkbox(label, checked)` | `map` | `{kind:"checkbox", label, checked}`; second argument must be boolean (`E6002`). |

```syntaxia
draw(toJson(panel("Settings", 320, 200)))
draw(toJson(checkbox("Sound", true)))
```

## Runnable examples and tests

- `examples/stdlib/core.syntaxia`, `math.syntaxia`, `strings.syntaxia`,
  `lists.syntaxia`, `json.syntaxia`, `dates.syntaxia`, `games.syntaxia`,
  `ui.syntaxia`, `crypto.syntaxia` — one runnable example per ready pack,
  executed by
  `crates/syntaxia-interpreter/tests/stdlib_examples.rs` on every CI run.
- `examples/fixtures/interpreter-cases.json` — 17 stdlib runtime fixtures
  (output, Unicode/Persian/emoji, error codes) run on Rust and browser
  interpreters.
- `examples/fixtures/type-cases.json` — inferred builtin types and argument
  type errors in Inferred/Strict modes.
- `examples/conformance/cases.json` — four stdlib programs (incl. games + UI)
  compared byte-for-byte across interpreter, native Rust exe and compiled WASM
  module.
- `crates/syntaxia-codegen/tests/codegen_cases.rs` — disabled pack codegen
  diagnostic (`E8015`).
- `src/App.test.tsx` and `e2e/foundation.spec.ts` — pack toggle, undo,
  autosave/reload, honest planned packs, Persian RTL and axe scans.

## Planned packs

`games` and `ui` became ready packs in Stage 13 (geometry/hit-testing and
scene/UI descriptors with full interpreter/native/WASM parity). `automation` and
`sqlite` arrive with the security/package stages (16) because they need explicit
permission models and bundled native drivers. They are listed in the Library
packs card now with a stage badge and no fake controls, and tracked in the
capability matrix. Canvas drawing and a live window renderer are not included
yet; descriptors can be serialized with `toJson` and rendered by future UI
previews or exported apps.
