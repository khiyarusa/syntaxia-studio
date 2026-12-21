# Package Manager

Stage 11 adds an offline package manager for helper libraries written in
Syntaxia languages. The bundled catalog lives in
`examples/packages/registry.json`, resolution and security scanning live in
`crates/syntaxia-packages` (Rust) and `src/packages.ts` (browser mirror, locked
by shared fixtures), and installs are persisted to a lockfile.

## Package format

A package is a `PackageManifest` JSON object (see
`examples/packages/registry.json`):

| Field | Meaning |
| --- | --- |
| `id` | Lowercase ASCII letters/digits/hyphens identifier. |
| `version` | Semver `major.minor.patch`. |
| `name`, `description` | Bilingual `{ en, fa }` text. |
| `author`, `license` | Attribution (bundled packages are MIT, Syntaxia Studio). |
| `languageId` | Target starter/language id (e.g. `salam`, `pixel`, `core`). |
| `dependencies` | `[{ id, constraint }]` with semver constraints. |
| `functions` | `[{ name, params, summary{en,fa} }]` shown in the UI. |
| `source` | Top-level function declarations written in the target language. |
| `example` | A runnable program that uses the package functions. |

Bundled packages:

- **salam-greetings 1.0.0** (Salam) — `خوشامد(نام)` returns a Persian greeting.
- **salam-polish 1.1.0** (Salam) — depends on `salam-greetings ^1.0.0`; `رسمی(نام)` adds `!`.
- **pixel-math 1.2.0** (Pixel) — `square(x)` and `average(a, b)`.
- **pixel-net 0.1.0** (Pixel) — uses `fetch(...)`; flagged by the security scan
  and blocked until the user explicitly opts in after reviewing.
- **core-utils 2.0.0** (Core) — typed `double(n: number): number`.

## Semver, resolution and lockfile

- Supports `*`, exact versions, `=`, `^`, `~`, `>=`, `<=`, `>`, `<` and
  comma/space-separated comparator lists.
- `resolveInstall(catalog, installed, targetId, allowSensitive)`:
  - unknown package → `E1106`; missing dependency → `E1102`; version conflict →
    `E1104`; dependency cycle → `E1103`; invalid manifest → `E1101`;
  - installs dependencies dependency-first, picks the highest satisfying
    version, is idempotent for already-installed satisfied packages, and keeps
    existing installed packages in the final lock;
  - blocks warnings `W1101` (source uses `fetch(`, `readFile(`, `writeFile(`)
    unless `allowSensitive` is true; `W1102` flags unusually large (>20 KB)
    sources as warnings;
  - diagnostics are bilingual and deduplicated.
- `resolveUninstall` refuses removing a package another installed package still
  depends on (`E1105`) with a message naming dependents; unknown package
  `E1106`.
- Lockfile format: `{ "formatVersion": 1, "packages": [{ "id", "version" }] }`
  sorted by id. Desktop saves atomically (`lock.json` temp + rename) under
  app-data `packages/`; browser preview persists the same JSON in localStorage
  key `syntaxia.studio.v1.packages`.

## Tauri IPC (17 commands total)

- `list_packages` → `{ catalog, installed }`.
- `install_package(package_id, allow_sensitive?)` → resolves, scans, persists.
- `uninstall_package(package_id)` → removes, persists.

Storage failures return a friendly bilingual `E1109` error and leave state
unchanged. The Windows CI workspace test exercises dependency resolution,
persistence, blocked uninstall, sensitive opt-in and reading the lock back.

## In-app experience

The **Library packages** card (EN: `Library packages`, FA: `کتابخانه‌های کد`)
shows packages matching the current language:

- version badge, bilingual description, author/license, dependency chips,
  functions expander with bilingual summaries;
- security warning panel for scans (e.g. `W1101`) with a checkbox **I reviewed
  the source — allow file and network helpers** that must be ticked before
  installing sensitive packages;
- **Install** / **Uninstall** with busy labels and friendly diagnostic cards;
- **Try example** runs the installed package sources + example through the
  active bridge/interpreter and shows live output/errors;
- **Insert helpers** prepends the installed package sources to the playground
  editor (undoable, autosaved);
- a friendly empty state for languages without bundled packages yet.

All actions work in browser preview (TS mirror) and desktop (Rust commands).

## Tests and fixtures

- `examples/fixtures/package-cases.json` — 14 shared cases (install, transitive
  dependency order, sensitive block/opt-in, unknown/missing/conflict/cycle,
  invalid manifest, file-helper opt-in, idempotent reinstall, uninstall
  success/blocked/unknown). Run by Rust `package_cases.rs` and TS
  `src/packages.test.ts`.
- `examples/fixtures/package-edge-registry.json` — edge/error catalog used by
  fixtures only (hidden from the UI).
- `package_cases.rs` also runs every catalog example with installed sources
  through the interpreter and checks exact outputs; verifies lockfile
  roundtrip; scans sensitive package.
- `src/packages.test.ts` mirrors fixtures, semver, lock serialization, examples
  with the browser interpreter and sensitive opt-in.
- `src/App.test.tsx` covers install/dependency/uninstall protection/insert
  helpers/Try example and sensitive opt-in UI; Playwright Stage 11 covers
  install, live example output, persistence across reload, E1105, Persian RTL
  and sensitive opt-in, with axe scans and screenshots.

## Honest limits

- The catalog is bundled offline; there is no remote registry/network download
  or publishing flow yet (Stage 12 gallery covers community discovery with an
  offline-first approach).
- Packages are library source files combined with the program/example, not
  sandboxed binary modules; security scanning is static pattern-based
  (`fetch`/`readFile`/`writeFile`, size) with explicit opt-in for sensitive
  helpers. Runtime permission prompts still apply when package code executes.
- Packages target starter language ids; arbitrary user-created languages
  without bundled packages show the friendly empty state.
