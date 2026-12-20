# Risk Register

| Risk | Impact | Mitigation |
|---|---|---|
| Ambiguous user grammar | Parser loops or wrong parses | Grammar validator: left-recursion and ambiguity detection with guided fixes; fuzz every template |
| Type system unsoundness | Runtime crashes in "safe" languages | Property tests, gradual-typing soundness rules, runtime guards at dynamic boundaries |
| Codegen divergence | Interpreter and native disagree | Conformance suite runs identical programs on all backends in CI |
| Sandbox escape via packages | User machine compromised | Permission prompts, capability-based stdlib, signed packages, malware scanning |
| Slow native output | Broken speed promise | Benchmark gates per release; profile before optimizing; publish losses |
| Beginner confusion | Abandonment | Usability walkthroughs each stage; mascot hints; zero dead ends |
| Persian RTL bugs | Broken UI for half the audience | RTL screenshot tests in CI for every key screen |
| Windows installer failure | Users cannot install | NSIS + WebView2 bootstrapper, clean-VM smoke tests, rollback updates |
| Data loss on crash | Trust destroyed | Autosave journal, atomic writes, recovery screen, versioned project format |
| Gallery abuse | Spam/malware languages | Moderation queue, reporting, reputation, automated scans |
| AI copilot bad advice | Broken languages | Suggestions are diffs the user approves; never silent edits; offline mode equal |
| Scope explosion | Nothing ships | Stage gates; templates first; capability matrix over promises |
