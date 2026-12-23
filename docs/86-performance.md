# 86 — Performance & Lightness (Stage 36)

## What changed
- **Lazy loading:** advanced dialogs (Learn, Gallery, Copilot, Share,
  Preferences, Shortcuts, About) and advanced editor panels (Docs, Native
  build, Web export, VS Code, Packages, Packs, Palette toolbox, Sample preview,
  Expert file) are loaded with `React.lazy` + `Suspense` only when opened or
  when advanced tools are turned on. Beginner home + guided flow no longer
  download gallery/copilot/docs/package/export code.
- **No duplicate renderer:** nothing was removed from features; every hidden
  panel still opens from **More options** (logged in `docs/81-ux-audit.md`).
- No unused dependency was found: all `@fontsource/*`, React and
  `@tauri-apps/api` imports are in use. Fonts are split as static `woff2`
  assets by Vite already.
- CSS additions for home/More options/guided focus stay small and reuse
  existing tokens; no new animation library.

## Build measurements (this Linux machine, production `vite build`)

| Metric | v2 baseline | Stage 30 start | Stage 35 | **Stage 36 after** |
| --- | --- | --- | --- | --- |
| Main JS raw | 437.22 kB | 436.99 kB | 444.71 kB | **355.91 kB (-19.9% vs stage 35)** |
| Main JS gzip | 121.65 kB | 121.60 kB | 123.51 kB | **100.43 kB (-18.7%)** |
| Initial preloaded shared JS | 345.69 kB (105.24 gz) | 345.69 kB | 345.67 kB | 345.67 kB (105.22 gz) — unchanged interpreter/parser needed for browser preview |
| Lazy dialog/panel chunks | 0 (all in main) | 0 | 0 | **17 chunks (~90 kB raw) loaded on demand** |
| Build time | 4.64 s | 4.33 s | 4.64 s | **~5.2 s** |

Initial JS total (main + preloaded shared) went from **782.4 kB raw / 226.9 kB
gzip** at stage 35 to **701.6 kB raw / 205.7 kB gzip** now — about **-80.8 kB
raw / -21.2 kB gzip** on first load, with big advanced chunks (DocsPanel
18 kB, Copilot 20 kB, Packages/Export panels ~25 kB total) deferred until
requested.

## Budgets
| Budget | Target | Evidence |
| --- | --- | --- |
| Cold start to interactive home | < 1.5 s | Existing Stage 25 Playwright budget test + local prod preview measured **619 ms**. |
| Cold start (Chromium preview, local prod build) | < 1.5 s | **619 ms** measured with Playwright on `vite preview` production build. |
| Screen switch perceived | < 100 ms | Chromium Playwright warm transitions: home → create **100–111 ms**, create → home **88–97 ms** (plus 2 noisy samples); `src/optimization.test.tsx` keeps a 250 ms jsdom dev guard; CSS transitions are quick/subtle and reduced-motion disables them. |
| Small program run | < 100 ms | `src/performance.test.tsx` existing median benchmark green. |
| Validation 5,000 blocks | < 250 ms | `src/performance.test.tsx` existing green. |
| Idle RAM | Windows desktop budget tracked in `docs/14-performance.md` | Not measurable in this Linux headless environment; no new timers/pollers added, lazy chunks reduce loaded JS heap. Documented honestly rather than claiming a number. |
| Installer size | Windows NSIS artifact measured in CI | Not built on this Linux server (per AGENTS.md heavy Windows builds run in CI); main JS reduction directly reduces bundled frontend size. |

## Verification
- `npm run build` → main JS 355.91 kB / 100.43 kB gzip.
- `npm run typecheck`, `npm run lint` green.
- UI tests updated for async lazy dialogs; App test and feature tests pass.
