# Stage 19: Extreme Performance

## Goal
Deliver this stage completely, tested and documented, without weakening earlier stages.

## Scope
- Implement the feature set named by this stage following the matching docs in `docs/`.
- Windows 10/11 product behavior; CI verification on Windows runners.
- English + Persian UI text, RTL checked, examples updated.

## Execution rules
- Read AGENTS.md and use the mandatory skills for this area.
- Small commits, tests first where practical, benchmarks when performance matters.
- No silent feature drops; record decisions in DECISIONS.md.

## Acceptance checklist
- [x] Feature works end to end in the Windows app (Windows CI builds/tests workspace incl. native/WASM conformance and produces installer + checksummed artifacts; manual win10/11 walkthrough in owner release checklist)
- [x] Automated tests pass and CI is green (run 50921716925, Ubuntu + Windows, incl. tightened performance budgets)
- [x] Docs and runnable examples updated
- [x] Persian RTL and accessibility checked
- [x] PROGRESS.md final report written; all 20/20 stages complete

## Detailed task breakdown
1. Re-read the matching docs and this stage file completely before coding.
2. Write a short implementation plan in PROGRESS.md: modules, data shapes,
   risks, test strategy. Follow mandatory skills for this area.
3. Build the smallest end-to-end slice first and prove it in the Windows app.
4. Expand to the full scope: beginner path, expert path, Persian RTL,
   accessibility, empty/error/loading states, autosave and undo.
5. Tests: unit, property/fuzz where inputs are user-shaped, golden files for
   generated output, UI tests for critical flows, benchmark if performance matters.
6. Docs and runnable examples updated in the same stage; screenshots captured.
7. Self-review with bug-hunter; fix every finding or record why it is acceptable.
8. CI green on Windows runners; commit, push, write the stage report with
   evidence, then automatically continue to the next stage.

## Quality bar
This stage is done only when a complete beginner succeeds without help AND an
expert finds real power. Pretty but shallow is failure. Powerful but ugly or
confusing is failure. Fast claims require published benchmark numbers.
