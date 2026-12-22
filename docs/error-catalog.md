# Error Catalog (Stage 24)

Every user-reachable message is bilingual (English + Persian), written without
blame, and rendered by `HumanErrorCard` as:

1. a plain headline (`title`),
2. the specific message (what happened, with the exact word/line),
3. a short “What to do” line (`hint` or catalog fix),
4. a safe one-click **Fix** button when a correction is obvious (undoable),
5. a collapsed **Explain like I’m five** note,
6. collapsed **Technical details** (code, area, path, line/column, permission,
   original engine message — never a raw stack trace).

`src/errorCatalog.ts` holds the friendly catalog (`catalogEntry`), with family
fallbacks so every code has a headline, cause, fix and five-year-old note.
`src/errorFix.ts` produces safe undoable source/language fixes;
`src/errors.ts` exports `looksLikeRawTechnical` / `sanitizeUserFacingText` so
engine stack traces can never reach the UI. Compact inline locations (field
labels, recovery banner, embedded widget, guided test output) pass through
the same sanitizer, and the collapsed technical-details row only repeats the
engine message when it differs from the friendly message.

## Quick fixes (safe and undoable)

| Diagnostic | What the user sees | Fix applied |
| --- | --- | --- |
| `E5001` unknown symbol | “A symbol does not belong here” + highlighted line | Removes the stray character |
| `E5002` open string | “A text string is not closed” | Adds the closing quote |
| `E5003` indent mismatch | “The indentation does not line up” | Aligns the line with a matching block |
| `E5004`/`E5009` unexpected/keyword name | “This line starts in an unexpected way” | Closest keyword or builtin/type/variable word |
| `E5005` missing token | “Something is missing to close or separate” | Adds missing `)` `]` `}` `>` `=` `:` or `{` |
| `E5006`/`E6009` feature off | “This feature is switched off” | Turns that language feature on |
| `E5007` operator off | “These symbols are switched off” | Turns that operator group on |
| `E5008` block start/end | “A block is missing its start or end” | Adds closing `}` or indents the block line |
| `E5013` deep nesting | “This part is nested too deeply” | No risky auto-edit; explains how to simplify |
| `E6001`/`E7004`/`E8007` unknown name | “A name was not introduced yet” | Closest declared/builtin name |
| `E6004`/`E7005`/`E8003` unknown helper | “That helper was not found” | Closest builtin helper |
| `E6020`/`E8015` helper group off | “A helper group is switched off” | Turns that tool group on |
| `E7001`/`E7002` missing strict type | “A value needs its type written down” | Adds suggested type (or `: any`) |
| `E7010` null in non-nullable | “An empty value is not allowed here” | Makes the type nullable (`?`) |
| `E7008`/`E7007`/`E7012`/`E7014`/`E8002` wrong type | “A value has the wrong type” | Corrects the simple annotation to match the value |
| `E7011` `?` without null safety | “Empty-value safety is switched off” | Turns null safety on |
| Validation `E10xx` / `W100x` | Checkup card with exact word/type | One-click `FixSuggestion` through the reducer (undoable) |

## Validation messages (`E1xxx`, `W1xxx`)

| Code | Cause | Fix |
| --- | --- | --- |
| `E1001` | Language name empty or >80 characters | Type a shorter name / use suggested name |
| `E1002` | Hidden ID invalid slug | Use suggested ID or edit in Advanced |
| `E1003` | Keyword empty for one language | Type a word or use suggested fallback |
| `E1004` | Keyword has spaces/symbols or starts wrong | Use suggested letters/numbers/underscore word |
| `E1005` | Duplicate keyword for two roles | Pick suggested unique word or rename |
| `E1006` | Required core word missing | Add default word |
| `E1007` | IR version not understood | Update app or start from starter |
| `E1008` | Version not like `0.1.0` | Use version `0.1.0` |
| `E1010` | Custom type name invalid/duplicate/builtin | Rename to suggested type name |
| `E1011` | Field/variant/union member invalid or duplicate/empty | Rename, or replace invalid type with `any` |
| `E1012` | Type definition cycle | Break cycle with `any` |
| `W1001` | English tagline empty | Add a short English tagline |
| `W1002` | Persian tagline empty | Add a short Persian tagline |
| `W1003` | All operator groups off | Turn one on (Advanced) or keep word-only language |
| `W1004` | Async on, functions off | Turn on functions or turn async off |
| `W1005` | Null safety on, typing dynamic | Switch to inferred or turn null safety off |
| `W1006` | Generics on, typing dynamic | Switch to inferred or turn generics off |
| `W1007` | `and`/`or`/`not` used as keyword with Logic on | Pick another word or turn Logic off |

## Parser messages (`E5xxx`)

| Code | Cause | Fix |
| --- | --- | --- |
| `E5001` | Unrecognised character | Remove the stray symbol |
| `E5002` | Unterminated text string | Add closing `"` |
| `E5003` | Indentation does not match an earlier block | Use matching spaces |
| `E5004` | Statement starts with unexpected token | Start with a language word or assignment |
| `E5005` | Missing close `)`, `]`, `}`, `>`, `:`, `=`, `{`, or line break | Add missing symbol / break |
| `E5006` | Feature used while switched off | Turn feature on or remove usage |
| `E5007` | Operator group used while switched off | Turn group on or rewrite expression |
| `E5008` | Block missing opening/closing brace or indentation | Add `{`/`}`, start a new indented line, or indent lines |
| `E5009` | Keyword used where a name is expected | Choose a different name |
| `E5011` | Number too large to parse | Use a smaller number |
| `E5012` | `return` outside a function (or similar placement error) | Move it inside the right block |
| `E5013` | Expression/block/type nested beyond the safe limit | Split into smaller lines/expressions |

## Runtime messages (`E6xxx`)

| Code | Cause | Fix |
| --- | --- | --- |
| `E6000` | Unexpected sandbox stop / step guard | Try running again; check the program |
| `E6001` | Name not declared before use | Declare with `let`, or closest-name fix |
| `E6002` | Value kinds do not match for operation/index/call | Use matching values; see example |
| `E6003` | Invalid use of index/key/member | Check target value type |
| `E6004` | Helper/function name not found | Declare helper or use closest builtin |
| `E6005` | Wrong number of function/helper arguments | Pass matching argument count |
| `E6008` | Step limit reached (possible endless loop) | Make the loop/function stop |
| `E6009` | Feature used while off at runtime | Turn feature on in the language |
| `E6010` | File/network permission requested | Allow once if trusted, or Deny |
| `E6011` | Files unavailable in browser preview | Open in Windows desktop app |
| `E6012` | List index out of range / invalid index | Use an index inside the list |
| `E6013` | Map key not found | Check the key exists |
| `E6014` | List/map index type invalid | Use number for list, text for map |
| `E6015` | Division by zero / invalid numeric result | Check the divisor/value |
| `E6016` | Recursion depth exceeded | Add a base case / reduce nesting |
| `E6017` | Struct field missing/unknown | Provide the right field names |
| `E6018` | Enum variant unknown | Use one of the type variants |
| `E6020` | Library tool group switched off | Turn tool group on in Extra tools |
| `E6022` | Helper argument value outside allowed range | Use a valid range/size |
| `E6023` | JSON text invalid for `fromJson`/`toJson` | Provide valid JSON |
| `E6024` | Invalid Base64/UTF-8 text | Provide valid encoded text |
| `E6025` | Date/number conversion out of range | Use a normal date/number |
| `E6026` | `assert` failed or `error` stopped the program | Read your message, fix the value, run again |

## Type checker messages (`E7xxx`)

| Code | Cause | Fix |
| --- | --- | --- |
| `E7001` | Strict mode needs a type annotation on `let` | Add `: suggested-type` (or `: any`) |
| `E7002` | Strict mode needs a type on a function parameter | Add `: any` or real type |
| `E7003` | Name used before declaration in type check | Declare it first / fix spelling |
| `E7004` | Variable not found | Declare with `let` or closest name |
| `E7005` | Function/helper not found | Declare helper or closest builtin |
| `E7006` | Wrong member/index/map operation | Use matching target type |
| `E7007` | Wrong value/item type in collection/assignment | Use matching type |
| `E7008` | Value type does not match annotation/expectation | Change value or annotation (fix available) |
| `E7009` | Invalid operator for operand types | Use compatible values |
| `E7010` | `null` stored in non-nullable type | Make type nullable with `?` and check for null |
| `E7011` | `?` nullable marker used with null safety off | Turn null safety on or remove `?` |
| `E7012` | Struct literal field type/name mismatch | Match struct definition |
| `E7013` | Unknown field/member on struct/value | Use a defined field |
| `E7014` | Function return type mismatch | Return a matching value |
| `E7016` | Unknown/cyclic/custom type name | Use built-in/custom type correctly |
| `E7020` | Index assignment target/key type mismatch | Use list number index / map text key |
| `E7021` | Index assignment value type mismatch | Store a matching value |

## Code generation, build & tools (`E8xxx`, `E9xxx`)

| Code | Cause | Fix |
| --- | --- | --- |
| `E8000` | Native build requested in browser preview | Open in Windows desktop app |
| `E8001` | File/network helper unsupported in native/WASM build | Remove call or build for supported target |
| `E8002` | Generated code type mismatch | Fix program types |
| `E8003` | Unknown helper/name in codegen | Declare or use closest builtin |
| `E8004` | Nested function declarations unsupported in native build | Move function to top level |
| `E8005` | Unsupported statement/expression for target | Simplify/remove construct |
| `E8006` | Unsupported value/collection shape | Use supported value types |
| `E8007` | Unknown variable/name in codegen | Declare with `let` / closest name |
| `E8008` | Unsupported operator for target | Rewrite expression |
| `E8009` | Unsupported function declaration shape | Use supported signature |
| `E8010` | Web export requested in browser preview | Open in Windows desktop app |
| `E8011` | Share link/project too large | Remove custom types/shorten program/export file |
| `E8012` | Share payload invalid or unsupported | Create a fresh share link |
| `E8013` | Share payload decode failed | Ask for a fresh share link |
| `E8014` | Share format version unsupported | Update app or regenerate link |
| `E8015` | Library tool group switched off in codegen | Turn tool group on or remove call |
| `E9000` | VS Code export needs desktop app | Open in Windows desktop app |
| `E9100` | Docs folder export needs desktop app | Open in Windows desktop app (in-app docs work) |
| `E9201` | Gallery state could not be saved | Try rating again after saving space |

## Project, storage, packages & templates (`E0xxx`, `E2xxx`, `E3xxx`, `E4xxx`, `E11xx`, `W11xx`, `W3xxx`)

| Code | Cause | Fix |
| --- | --- | --- |
| `E0000` | Unexpected bridge/app error | Work stays open; try again |
| `E1101` | Package version constraint invalid | Fix constraint in source |
| `E1102` | Package dependency missing | Install dependency first |
| `E1103` | Package dependency cycle | Break dependency cycle |
| `E1104` | Package dependency version conflict | Adjust/replace package |
| `E1105` | Uninstall blocked by dependent package | Remove dependent package first |
| `E1106` | Package not installed | Install it first |
| `E1109` | Package lock could not be saved | Free space and retry; nothing changed |
| `E2001` | Project from newer format | Update Syntaxia Studio (file unchanged) |
| `E2002` | Missing project format version | Start from valid project/template |
| `E2003` | Invalid JSON project file | Restore backup / start fresh (file kept) |
| `E2004` | Older project format not migrated | Update app / export fresh project |
| `E2005` | Incomplete/wrong-valued project field | File kept unchanged; restore backup |
| `E2006` | Invalid project revision/metadata | File kept unchanged; restore backup |
| `E2101` | Imported template file is not JSON from Syntaxia | Choose a `.syntaxia.json` saved by app |
| `E2102` | Imported template has design errors | Fix/export a valid template |
| `E3001` | Invalid project folder name | Use lowercase letters/numbers/dashes |
| `E3002` | Browser save failed (storage full/blocked) | Work stays open; free space and retry |
| `E3003` | All saved copies damaged | Nothing deleted; start fresh or restore backups |
| `E3004` | Project format cannot be saved by this version | Update app |
| `E4001` | Built-in template file damaged | Reinstall app |
| `E4002` | Requested starter template missing | Pick a built-in starter |
| `W1101` | Package contains file/network helpers | Review source and tick explicit consent |
| `W1102` | Package source very large | Review before installing |
| `W1103` | Package contains hidden bidi controls | Review/reject; consent required |
| `W3001` | One saved copy damaged, another found | Newest safe copy opens; nothing lost |
| `W3002` | Interrupted save draft restored | Keep editing; autosave continues |

## Tests & safeguards

- `src/errors.test.ts` checks every catalog entry has non-empty EN + FA,
  recognizes stack-trace text, verifies safe fixes for parser/type/runtime
  diagnostics, and asserts every code in the source tree is listed in this
  document.
- `src/errorsUi.test.tsx` renders the app with real diagnostics: friendly
  headline is visible, code/path are inside collapsed technical details,
  “Explain like I’m five” expands, fix buttons apply and can be undone, live
  gentle warnings appear without modal and autosave keeps working.
- Playwright Stage 24 flows verify the same in EN + FA RTL with axe scans and
  assert no raw stack trace text is visible.

## Complete code index

`E0000`, `E1001`, `E1002`, `E1003`, `E1004`, `E1005`, `E1006`, `E1007`, `E1008`, `E1010`, `E1011`, `E1012`, `E1101`, `E1102`, `E1103`, `E1104`, `E1105`, `E1106`, `E1109`, `E2001`, `E2002`, `E2003`, `E2004`, `E2005`, `E2006`, `E2101`, `E2102`, `E3001`, `E3002`, `E3003`, `E3004`, `E4001`, `E4002`, `E5001`, `E5002`, `E5003`, `E5004`, `E5005`, `E5006`, `E5007`, `E5008`, `E5009`, `E5011`, `E5012`, `E5013`, `E6000`, `E6001`, `E6002`, `E6003`, `E6004`, `E6005`, `E6008`, `E6009`, `E6010`, `E6011`, `E6012`, `E6013`, `E6014`, `E6015`, `E6016`, `E6017`, `E6018`, `E6020`, `E6022`, `E6023`, `E6024`, `E6025`, `E6026`, `E7001`, `E7002`, `E7003`, `E7004`, `E7005`, `E7006`, `E7007`, `E7008`, `E7009`, `E7010`, `E7011`, `E7012`, `E7013`, `E7014`, `E7016`, `E7020`, `E7021`, `E8000`, `E8001`, `E8002`, `E8003`, `E8004`, `E8005`, `E8006`, `E8007`, `E8008`, `E8009`, `E8010`, `E8011`, `E8012`, `E8013`, `E8014`, `E8015`, `E9000`, `E9100`, `E9201`, `W1001`, `W1002`, `W1003`, `W1004`, `W1005`, `W1006`, `W1007`, `W1101`, `W1102`, `W1103`, `W3001`, `W3002`
