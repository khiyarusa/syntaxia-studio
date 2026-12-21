# Security Hardening

Stage 16 hardens the sandbox boundary, package/gallery supply chain, webview
policy and automated security checks. Everything remains offline-first: no
secrets, no telemetry, no shell/filesystem/network plugins are exposed to the
webview.

## Threat model and guarantees

| Surface | Guarantee | Enforcement / tests |
| --- | --- | --- |
| Webview (Tauri) | No remote scripts/styles, no `eval`, no frames/workers, IPC-only network | `src-tauri/tauri.conf.json` CSP + `scripts/security_checks.py` run in CI |
| Tauri capabilities | Only `core:default`; no shell/fs/http/dialog/process/clipboard/global-shortcut permissions | `src-tauri/capabilities/default.json` checked in CI |
| Playground scripts | Interpreted in a step/recursion-limited sandbox; file/network access only through the `Host` trait with explicit permission prompts | Rust + TS interpreter tests, Stage 04 permission-flow E2E |
| Playground file host | Relative paths only inside app-data `sandbox/`, no traversal/absolute/drive/UNC/ADS/NUL/reserved device names, symlink escapes blocked for reads and writes, 1 MB read/write cap, Unicode/Persian names allowed | `crates/syntaxia-interpreter/tests/security.rs` + host unit tests |
| Network | `SandboxHost::fetch` always unavailable; interpreter prompts for network permission but offline preview/host cannot reach the network | Host tests; `fetch` native/WASM E8001; HTTP pack disabled/unavailable |
| Native/WASM codegen | Fixed `rustc` flags, no shell, fixed file names inside app-data `builds/`; file/network built-ins rejected with E8001/E8015 | Stage 06/07 tests; Windows CI |
| Packages | Manifest validation, semver/dependency cycle checks, uninstall protection; static security scan flags file/network helpers (`W1101`), oversized sources (`W1102`) and hidden bidirectional controls (`W1103`, Trojan Source), all gated behind explicit user consent | Rust/TS fixtures (`examples/fixtures/package-cases.json`), UI consent tests |
| Gallery bundles | Structural + IR validation, zero validation errors, duplicate-id rejection, and rejection of hidden bidirectional control characters anywhere in the bundle | `src/gallery.test.ts`, `parseGalleryBundle` |
| Secrets | None stored/requested; tracked text files scanned for private keys, GitHub/AWS/OpenAI-style tokens, tracked `.env` files rejected | `scripts/security_checks.py` in Ubuntu CI |
| Generated web widget | Language name and source HTML-escaped, inline script syntax-checked, base64 wasm magic verified, no network | Stage 07 Rust tests |
| VS Code extension | JS escaped/generated deterministically, `node --check` + Node stub test; publishing requires the user's own token and is never stored | Stage 09 tests |
| Project files | Versioned format, friendly E2xxx diagnostics, corrupted copies preserved, no silent overwrites | Stage 00 storage/recovery tests |

## Sandbox hardening (Stage 16)

`SandboxHost::resolve_relative` now additionally rejects:

- NUL bytes and colons (NTFS alternate data streams / drive prefixes),
- leading `/` and leading `\\` (root/UNC paths) in addition to path-component
  checks,
- Windows reserved device names (`CON`, `PRN`, `AUX`, `NUL`, `COM1`–`COM9`,
  `LPT1`–`LPT9`, with or without extensions, case-insensitive),
- empty/whitespace paths, `..` traversal, absolute paths (via components),
- writes through symlinks and symlinked directories escaping the canonical
  sandbox root; reads through escaping symlinks (canonical target must start
  with canonical root),
- oversized files/content (> 1,000,000 bytes).

`crates/syntaxia-interpreter/tests/security.rs` exercises traversal strings,
absolute/UNC/Windows-drive/ADS/NUL/reserved names, outside files remaining
untouched, symlink file/directory escapes, permission-denied defaults, size
limits at exact and over-limit boundaries, network unavailability and Unicode/
Persian file names inside the sandbox.

## Supply-chain scanning

`scan_package` (Rust `crates/syntaxia-packages` and mirror `src/packages.ts`)
reports bilingual warnings:

- **W1101** — source uses `fetch(`, `readFile(` or `writeFile(`; install is
  blocked unless the user ticks the explicit review consent checkbox.
- **W1102** — source larger than 20 KB (advisory warning).
- **W1103** — package source/example/name/description/author/function metadata
  contains hidden bidirectional control characters (U+061C, U+200E/U+200F,
  U+202A–U+202E, U+2066–U+2069); install is blocked unless explicitly reviewed
  and allowed. Persian ZWNJ (U+200C) and emoji ZWJ (U+200D) are normal text and
  are **not** flagged.

Shared fixtures include `edge-bidi` cases (blocked by default with `W1103`,
allowed with explicit opt-in). The package card shows a distinct consent label
for hidden control characters. Schema/id validation, semver conflicts, missing
dependencies and cycles remain hard errors (`E1101`–`E1106`).

Gallery bundles are additionally rejected with a friendly bilingual error when
any part of the entry JSON contains bidirectional control characters, before
any parse/validation/import work; `normalizeGalleryState` re-validates imported
entries on load so tampered local storage cannot bypass validation.

## Webview CSP and capabilities

`src-tauri/tauri.conf.json` production CSP:

```
default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline';
img-src 'self' data:; font-src 'self' data:;
connect-src 'self' ipc: http://ipc.localhost;
object-src 'none'; base-uri 'none'; frame-src 'none'; worker-src 'none';
media-src 'none'; form-action 'self'
```

(`style-src` keeps `'unsafe-inline'` only for React inline style props used by
the UI; scripts are self-only and there is no `unsafe-eval`.)

Dev CSP only adds `http://localhost:1420` and `ws://localhost:1420` for Vite
HMR. `src-tauri/capabilities/default.json` exposes only `core:default`.

`scripts/security_checks.py` runs in Ubuntu CI after the production frontend
build and fails if:

- CSP loses a required directive, allows remote connect origins, or enables
  `unsafe-eval` / non-self scripts,
- any unexpected Tauri capability is exposed,
- `dist/index.html` or `dist/embed.html` has remote scripts/stylesheets,
  embedded frames/objects or inline script bodies,
- tracked text files match secret patterns (private key headers, GitHub/AWS/
  OpenAI-style tokens),
- a `.env` file is tracked.

## Honest limits and future work

- Package security scanning is static heuristics plus explicit user consent;
  there is no cryptographic package signing or remote reputation service yet.
  Packages still execute only inside the permission-guarded interpreter, and
  file/network built-ins remain unavailable in native/WASM exports.
- `style-src 'unsafe-inline'` is required by React inline style attributes in
  the current UI; scripts remain strictly self-only.
- Signed auto-updates and release artifact signing require owner keys and are
  tracked for Stage 17 (Windows release); no signing secrets exist in the repo.
- Authenticode/NSIS installer verification on clean Windows machines and manual
  security walkthroughs remain Stage 17 release evidence.
- Real HTTP networking is not implemented (offline-first); if added later it
  must go through an explicit permission-gated host with URL policy review.

## Reproduce checks

```bash
npm run build
python3 scripts/security_checks.py
cargo test -p syntaxia-interpreter --test security
cargo test -p syntaxia-packages
npx vitest run src/packages.test.ts src/gallery.test.ts
```
