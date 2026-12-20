# AGENTS.md — Syntaxia Studio

## Mission
Build the best language-design studio in the world: Scratch-cute, extremely
powerful, Windows 10/11 desktop app. Anyone can design a flexible, fast,
real programming language without compiler knowledge.

## Continuous autonomous mode (default)
- Work stage by stage from `docs/stages/`, earliest incomplete first.
- Never merge, skip or rush stages. Quality beats speed.
- When a stage passes every acceptance criterion and CI is green: commit, push,
  record the report in `PROGRESS.md`, and automatically start the next stage.
- Stop and ask the owner only on: a quality gate failing after honest attempts,
  an irreversible choice, a needed secret/account, a direction change, or completion.
- Every 5 stages, write a milestone summary in `PROGRESS.md`.

## Non-negotiables
- Product target: Windows 10/11 only. Linux/macOS may be used for tests and CI,
  never as a product requirement.
- Tauri 2 (Rust core + React/TypeScript UI). No Electron.
- Source of truth: versioned Language Definition IR (JSON). Never generated code.
- Languages compile via Rust transpilation to native binaries; WASM for web.
- English-first UI, full Persian RTL, Vazirmatn + IBM Plex Sans Arabic + Inter.
- No secrets in project files. No silent feature drops: capability matrix or error.
- Every stage: tests, benchmarks where relevant, docs, examples, changelog.
- Heavy builds run on GitHub Actions (Windows runners), not the small server.

## Mandatory skills (.opencode/skills)
Use stage-runner always; architecture-guardian for design changes; compiler-guardian
for lexer/parser/type/codegen work; type-system-checker for typing rules;
codegen-parity for backend changes; bug-hunter before finishing a stage;
test-engineer for test plans; cute-ux-guardian + accessibility-checker for UI;
i18n-rtl-checker for any user-facing text; docs-examples-writer for docs/examples;
performance-optimizer for hot paths; security-auditor for file/network/package code;
release-manager for packaging; growth-community for gallery/community features.

## Hard-won rules (read before every stage)
- A panic in the compiler is a bug, always: user input produces diagnostics, never crashes.
- Interpreter, Rust and WASM backends must agree; conformance suite is law.
- Benchmarks are published honestly, including losses.
- Persian RTL screenshots are part of CI, not an afterthought.
- Autosave journal + atomic writes: losing user work is the worst bug class.
- Sandbox first: untrusted languages and packages get permissions, not trust.
- Beginner success and expert power are both acceptance criteria, every stage.
