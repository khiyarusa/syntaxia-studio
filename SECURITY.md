# Security

Report vulnerabilities privately to the project owner (do not open public
issues for exploitable reports). Include reproduction steps and affected
version; we aim to acknowledge within a few days.

## Model in one minute

- **Offline-first:** no telemetry, no accounts, no stored secrets, no remote
  scripts in the app webview. The strict Tauri CSP allows only self scripts and
  IPC connections; capabilities expose only `core:default`.
- **Sandboxed playground:** programs run in a step/recursion-limited interpreter.
  File access requires an explicit permission prompt and is confined to the
  app-data `sandbox/` folder (relative paths only; traversal/absolute/UNC/drive/
  ADS/NUL/reserved Windows device names blocked; symlink escapes blocked for
  reads and writes; 1 MB cap). Network access is prompt-only and unavailable in
  the offline host; native/WASM exports reject file/network helpers.
- **Packages & gallery:** manifests are validated; dependency resolution detects
  cycles/conflicts; static scans flag file/network helpers (`W1101`), large
  sources (`W1102`) and hidden bidirectional control characters (`W1103`) behind
  explicit user consent. Gallery bundles re-validate IR and reject hidden
  bidirectional controls and duplicate ids. Static scans are review aids, not a
  cryptographic signature; untrusted code still executes inside the permission-
  guarded interpreter.
- **CI:** `scripts/security_checks.py` verifies CSP, capabilities, built HTML
  asset origins and scans tracked text files for secret patterns on every push;
  sandbox/package/gallery tests run on Ubuntu and Windows CI.

Full details, threat table, limits and reproduction commands:
[`docs/security.md`](docs/security.md).
