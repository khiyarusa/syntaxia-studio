# Docs & Examples Generator

Stage 10 adds `crates/syntaxia-docs`: every Syntaxia language automatically
gets beginner-friendly documentation in English and Persian, a runnable
cookbook, and a self-contained offline HTML site. Examples are generated
respecting the language's keywords, syntax style, typing mode and packs, then
executed by the real parser/type-checker/interpreter during generation so
documentation never drifts from real behavior.

## What gets generated

For a slug `<slug>`, the exporter writes `<slug>-docs/`:

| File | Purpose |
| --- | --- |
| `README.md`, `README.en.md`, `README.fa.md` | Landing page and language switcher for English and Persian. |
| `getting-started.en.md`, `getting-started.fa.md` | Short beginner path and first program with real output. |
| `reference.en.md`, `reference.fa.md` | Quick facts (version, syntax style, typing mode, keywords, enabled features), keyword table (role, English, Persian), enabled library packs with function names, quick sample. |
| `cookbook.en.md`, `cookbook.fa.md` | Cookbook: every adaptive example with its source and real output. |
| `examples/<id>.syntaxia` + `examples/<id>.output.txt` | Runnable example files with the exact output produced at generation time. |
| `index.html` | Single-file offline docs site (no remote assets/scripts): white-gold design, dark-mode `prefers-color-scheme`, English + Persian RTL sections, keyword table, cookbook with output, subtle animation disabled under `prefers-reduced-motion`. All text is HTML-escaped. |

Example ids are chosen adaptively from language capabilities: `hello`,
`variables`, `conditions`, always; `loops` when arithmetic, comparison and
assignment operators are on; `functions` when functions and arithmetic are on
(parameter/return annotations for strict languages, braces vs indentation
matching the language style); `math-pack` when the Math pack is on; and
`strings-pack` when Strings + Core are on. Each candidate is checked with
`syntaxia-types` for non-dynamic languages and executed with
`syntaxia-interpreter`; only passing candidates are included and their output is
captured from the run.

## In-app docs: animated tutorial, reference and runnable cookbook

The **Docs & examples** card in the editor uses the same adaptive rules in
`src/docs.ts` (locked to the Rust golden example for Salam by tests) and works
in both the Windows desktop app and browser preview:

- **Guide tab** — animated step-by-step tutorial (fade/slide transitions,
  progress dots, Previous/Next, localized step narration) using the language's
  active keywords. Each step has **Run this step**, which executes the code
  through the active bridge/interpreter and shows output or friendly
  diagnostics.
- **Reference tab** — quick facts, keyword table highlighting the active
  keyword language, enabled operators/features, enabled library packs and
  functions from the pack registry.
- **Cookbook tab** — all adaptive examples with **Run example** and captured
  live output/diagnostics.
- **Export documentation** (desktop): calls the 14th Tauri IPC command
  `export_docs`, validates the language first (bilingual diagnostics stop
  export on errors), writes `<slug>-docs/` into app-data `builds/docs/`, and
  shows folder path, file count, runnable example count and localized elapsed
  time. Browser preview shows an honest notice (bridge returns `E9100`); the
  in-app tabs remain fully usable.

## CLI and golden example

```bash
cargo run -p syntaxia-docs --bin syntaxia-docs -- --template salam --out /tmp/docs
```

prints the generated folder path. `examples/docs/salam/` is a committed golden
example (all Markdown, HTML and example files) compared byte-for-byte in tests.

## Tested behavior

`crates/syntaxia-docs/tests/docs_generation.rs`:

- Golden folder equality for Salam.
- Every example for every built-in template passes type checking (when not
  dynamic) and interpreter execution, and its documented output equals the
  real output; function examples required when functions+arithmetic enabled.
- Docs include EN/FA headings, keyword tables, cookbook outputs, offline HTML
  with RTL section, white-gold tokens, reduced-motion rule, and HTML escaping
  (a language named `Salam <Script> & "Co"` is escaped and no `<script>` tag
  exists).
- Export writes the folder deterministically, reports counts and refuses
  invalid languages with diagnostics.

`src/docs.test.ts`:

- Salam examples match the Rust golden sources and documented outputs
  byte-for-byte via `import.meta.glob`, and run in the browser mirror.
- Every built-in language produces runnable, type-valid cookbook examples and
  at least four tutorial steps.
- Active keyword/syntax-style adaptation (Salam Persian indentation vs Core
  English braces strict annotations).

Rust also validates the docs IPC command in the Windows CI workspace tests; the
Playwright Stage 10 flow walks the tutorial, runs cookbook examples, checks the
reference and Persian RTL, and scans accessibility with axe.

## Honest limits

- Explanations are template-generated from the IR/registry (no free-form
  prose or AI writing yet); animations are CSS transitions for guide steps and
  the offline site, not video.
- In-app tutorial/cookbook executes through the active bridge (browser preview
  uses the fixture-locked TS interpreter; desktop uses the Rust interpreter);
  generated docs examples are verified with the Rust interpreter and type
  checker during generation.
- Persian/English docs cover headings, descriptions, step narration, example
  titles and prose; code identifiers/keywords follow the language definition.
