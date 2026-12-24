# Syntaxia Studio

Make your own programming language. Type it in plain words, drag blocks, press
Run, and see it work. Windows 10/11 desktop app, offline, English and Persian
(right-to-left).

Current release: **6.0.0** ·
[Release notes](docs/releases/6.0.0.en.md) ·
[فارسی](README.fa.md)

Version 7 is being built on `main`. It is not released yet.

## What it does

- **Start in three choices:** make a new language, start from a small example,
  or open one you saved. The first guide takes about three minutes.
- **Look at the whole page:** a 44px top bar, a slim side rail with five icons,
  and a canvas that stays above 93% of the window. Panels float over the
  canvas and close with Esc.
- **Teach quietly:** small tips appear one at a time, only where they help.
  You can close one, or tell it not to come back.
- **Say what you mean:** every message is written like a person would say it,
  in English and Persian. Errors say what happened, where, and what to try.
- **Keep your work:** every edit saves by itself with a journal and backup.
  Old projects from earlier versions open as they are.
- **Go deep when you want:** press Ctrl+K or open More for the grammar,
  type system, helper packs, code view, debugger, exports (Windows app, web
  widget, VS Code helper, docs), packages, gallery, and settings.

### Screenshots

| Screen | English | Persian (RTL) |
| --- | --- | --- |
| Home (light, 1280×800) | ![Home EN](docs/screenshots/v7/stage72-home-en-light.png) | ![Home FA](docs/screenshots/v7/stage72-home-fa-light.png) |
| Workspace (light, 1280×800) | ![Workspace EN](docs/screenshots/v7/stage72-workspace-en-light.png) | ![Workspace FA](docs/screenshots/v7/stage72-workspace-fa-light.png) |
| Workspace (dark, 1280×800) | ![Workspace dark EN](docs/screenshots/v7/stage72-workspace-en-dark.png) | ![Workspace dark FA](docs/screenshots/v7/stage72-workspace-fa-dark.png) |
| Design primitives (dark, 1280×800) | ![Design EN](docs/screenshots/v7/stage71-kit-en-dark.png) | ![Design FA](docs/screenshots/v7/stage71-kit-fa-dark.png) |
| About | ![About EN](docs/screenshots/v7/stage76-about-en.png) | ![About FA](docs/screenshots/v7/stage76-about-fa.png) |

## Install and run

Windows installers and the portable `.exe` are built by GitHub Actions on
Windows and attached to the GitHub Release. They are **unsigned** (Authenticode
and updater keys are owner-only secrets and are not in CI), and auto-update is
off. A physical Windows 10/11 walkthrough remains an owner checklist item in
[docs/RELEASE-CHECKLIST.md](docs/RELEASE-CHECKLIST.md). Linux and macOS
installers are not produced because the app targets Windows 10/11; Ubuntu CI
runs tests, accessibility, RTL and screenshot checks.

1. Download `syntaxia-studio_6.0.0_x64-setup.exe` or
   `syntaxia-studio_6.0.0_x64.exe` from the release.
2. Check it with `SHA256SUMS.txt` and `release-manifest.json`.
3. Open the app and pick **Make a new language**.
4. Follow the five small steps, press **Run**, and read the output.
5. Press **Ctrl+K** or the `⋯` button when you want the rest.

Your work saves by itself; Undo and Redo cover edits, fixes and blocks.

## What is inside

- **Source of truth:** a versioned Language Definition IR (JSON). Rust crates
  handle validation, grammar, parsing, types, running, and Rust/WASM/VS Code/docs
  generation through typed Tauri 2 commands. The browser preview uses lockstep
  TypeScript mirrors locked by shared fixtures.
- **One behaviour on every backend:** interpreter, native Rust and WASM run the
  same 15 conformance programs (Persian keywords, Unicode, numeric edges,
  stdlib packs).
- **Accessibility:** WCAG AA contrast checked by script, keyboard paths, visible
  focus rings, reduced motion, and axe scans in English and Persian, light and
  dark.
- **Weak computers:** motion uses transform and opacity only; quality tiers
  drop shadows and shorten motion when frames run slow; the canvas stays
  responsive with 200 and 500 blocks.

## Honest limits

- Some engine pieces are still not built: closures, classes, async, dedicated
  maybe/optional syntax, break/continue, try/catch blocks, and an interactive
  `ask` prompt inside the playground. The capability matrix lists every gap.
- Windows artifacts are unsigned and auto-update is off.
- The `ask` block prints its question; it does not wait for typed input yet.
- The legacy export and gallery screens remain inside More; their one-flow
  wizard is still planned.

## Docs and evidence

| Topic | Where |
| --- | --- |
| Capability matrix | [docs/capability-matrix.md](docs/capability-matrix.md) |
| Performance budgets and numbers | [docs/perf-budgets.json](docs/perf-budgets.json) |
| v7 truth audit | [docs/122-v7-audit.md](docs/122-v7-audit.md) |
| v7 shell, canvas, motion | [docs/124-v7-shell.md](docs/124-v7-shell.md), [docs/125-v7-canvas.md](docs/125-v7-canvas.md), [docs/126-v7-motion.md](docs/126-v7-motion.md) |
| Compiler contracts | [docs/127-v7-compiler.md](docs/127-v7-compiler.md) |
| Acceptance plan (stage 78 is pending) | [docs/stages/stage-78.md](docs/stages/stage-78.md) |
| Decisions | [DECISIONS.md](DECISIONS.md) |
| Full history | [PROGRESS.md](PROGRESS.md), [CHANGELOG.md](CHANGELOG.md) |

Made by Amin · Telegram @mozrd · License MIT OR Apache-2.0
