# Conformance and Testing

- Conformance suite: thousands of small programs with expected output, run on
  interpreter, Rust-native and WASM backends; any divergence blocks release.
- Property tests: random valid programs never crash the compiler; random
  invalid programs always produce a friendly diagnostic, never a panic.
- Fuzzing: lexer, parser, IR loader, package installer, project file parser.
- Golden tests: generated Rust, docs, examples and VS Code extensions.
- UI tests: critical flows in English and Persian, keyboard-only, reduced motion.
- Installer tests on clean Windows 10 and 11 VMs in CI.
- Benchmark regression gates with published methodology (doc 25).
