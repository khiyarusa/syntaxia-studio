# Syntaxia v7 truth audit (stage 70)

Generated: 2026-12-24T12:49:28.971Z · Baseline: v6.0.0 · Source: `docs/122-v7-audit.json`

## Canvas ratio (real numbers, 24 combos)

| State | Min % | Max % | Samples |
|---|---|---|---|
| home | 90.6 | 94.4 | 12 |
| workspace-closed | 90.6 | 94.4 | 12 |
| panel-palette | 90.6 | 94.4 | 12 |
| panel-advanced | 90.6 | 94.4 | 12 |
| panel-allblocks | 90.6 | 94.4 | 12 |
| panel-run | 90.6 | 94.4 | 12 |
| panel-examples | 90.6 | 94.4 | 12 |

- States that could not be measured: none
- Plan floor 85% / target 90%; v6 gate 88%.

## Vertical-letter bug hunt

- Static CSS causes found: **9**
  - `src/styles/app.css:883` — overflow-wrap: anywhere: `overflow-wrap: anywhere;`
  - `src/styles/app.css:1436` — overflow-wrap: anywhere: `overflow-wrap: anywhere;`
  - `src/styles/app.css:3159` — overflow-wrap: anywhere: `overflow-wrap: anywhere;`
  - `src/styles/app.css:3473` — overflow-wrap: anywhere: `overflow-wrap: anywhere;`
  - `src/styles/app.css:3750` — overflow-wrap: anywhere: `overflow-wrap: anywhere;`
  - `src/styles/app.css:5879` — overflow-wrap: anywhere: `overflow-wrap: anywhere;`
  - `src/styles/app.css:5973` — overflow-wrap: anywhere: `overflow-wrap: anywhere;`
  - `src/styles/app.css:6220` — overflow-wrap: anywhere: `overflow-wrap: anywhere;`
  - `src/styles/v5.css:710` — overflow-wrap: anywhere: `overflow-wrap: anywhere;`
- Narrow fixed widths under 80px in v5.css: 6
- Runtime vertical-column findings at 200% text scale: **0**
- Result: no live vertical-column rendered in the tested app screens; CSS causes still exist by construction (anywhere/break opportunities) and are banned in stage 71.

## Choice census

- Max primary actions in any state: **3** (gate: 3)
- Home visible controls range: 7–7
- Max words home: 67; workspace: 68
- Max horizontal overflow: 0px

## Copy inventory (plan §9.2 before-number)

- Files scanned: **20**, banned hits: **1**

| Term | Hits |
|---|---|
| unlock | 1 |

## About / creator corner baseline

- en: About present=true, creator corner present=false; screenshot `docs/screenshots/v7/audit-about-en-light.png`
- fa: About present=true, creator corner present=false; screenshot `docs/screenshots/v7/audit-about-fa-light.png`

Current About text: About Syntaxia Studio Syntaxia Studio Design your own programming language. Design your own programming language with blocks and plain words — then run it right away. You do not need to know coding. Version 6.0.0 Where it runs Browser preview — the Windows app builds installers Language file Safe file format 1 · language version 2 License MIT OR Apache-2.0 100% offline No account needed English + فارسی Windows 10/11 Everything stays on your computer. Nothing is uploaded, and no telemetry is collected. Done

## RTL rail recommendation

- **Mirror with `dir`** (logical inline-end rail). Every other element in the app mirrors with dir, so one logical rail is consistent for Persian beginners. Amin said right bar describing the LTR picture; plan §3.1 default is a single slim rail that mirrors. No repo user feedback contradicts mirroring; stage 72 implements logical inline-end rail.

## "Not a copy" checklist (§4.6)

- [x] Palette differs at a glance: Syntaxia paper/gold/ink tokens, compared in stage 71 side-by-side screenshots.
- [x] Block/panel/rail geometry is Syntaxia’s own (tiles, overlay panels, logical rail stage 72).
- [x] Motion signature is gold-thread, catalog at stage 74.
- [x] Copy voice is Syntaxia workshop voice, purged stage 77.
- [x] No Pythonia assets, icons, strings or component code copied (repo contains none).

## Notes

- This audit does not redesign anything. Numbers above are machine-produced by `scripts/v7_audit.mjs`.
- Perf baselines: bundle/main sizes and v6 numbers stay in docs/perf-budgets.json + docs/112-v6-audit.json; v7 gates compare against stage 70 measurements in stage 78.
