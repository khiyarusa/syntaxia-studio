# Offline Copilot

Stage 14 adds an optional **Offline copilot** that runs entirely on the device:
no network calls, no API keys, no accounts and no telemetry. It works in the
browser preview and the Windows desktop app identically because it is built from
the shared IR, browser fixtures and existing bridges. The studio remains fully
usable without opening it.

## What the copilot does

Open **Copilot** in the top bar while editing a language (FA: دستیار). The modal
shows a green privacy pill (“Offline · no network · no telemetry · nothing leaves
this device”) and five quick actions plus a small question box:

| Quick action | Behavior |
| --- | --- |
| **Suggest keywords** | Lists short bilingual alternatives for each keyword role (curated pool, filtered against the current English/Persian words and duplicates). Each alternative has “Use English keyword …” and “Use Persian keyword …” buttons that apply via the normal `setKeyword` reducer action — undoable and autosaved. Shows a friendly message when nothing better exists. |
| **Explain problems** | Gathers design diagnostics from `validateLanguage` (with one-click fix buttons), parser diagnostics from `bridge.parseProgram`, and type diagnostics from `bridge.checkTypes` when typing is not dynamic. Each issue card shows code, plain-language area (Language design / Syntax / Type / Runtime / Warning…), location/path, message, hint, example, a localized **Next step** from `nextStepAdvice`, and the existing one-click fix when available. Healthy programs show “No problems found”. |
| **Generate example** | Reuses the adaptive docs cookbook examples (`buildCookbookExamples`) tailored to the language's keywords, braces/indentation, strict annotations, operators and packs. Each card shows title, description, code and **Use in playground** (replaces source via reducer, undoable). |
| **Binding demos** | Lists ready packs for the current language with function chips and a runnable sample written with the language's own active keywords (e.g. `true` localized for weird keyword spellings). **Try sample** runs it through the active bridge and shows live output/errors; **Insert sample** puts it in the playground. |
| **Review design** | Offline design review with findings in three severities (Warning / Advice / Tip): classes/async toggles that the runtime doesn't implement yet, Files feature on with Files pack off, Network feature on with HTTP pack off, long active keywords (>12 characters), short/missing bilingual description, plus reminders for strict/inferred typing. Healthy designs show “No pitfalls found”. |
| **Ask box** | Deterministic intent routing in English and Persian for keywords, errors, examples, bindings, review and fallback help. Answers appear in a small conversation log; intents also open the matching action (and “errors” runs the problem check). |

All strings are EN/FA, RTL-aware, keyboard accessible, focus-trapped in the
modal, and axe-scanned.

## What “optional AI” means in this stage

- The copilot is **deterministic and local**: suggestions come from curated
  keyword tables, IR analysis, existing diagnostics/examples/packs and simple
  bilingual intent matching. No model weights, network requests or secrets are
  involved, which keeps the strict Tauri CSP (`connect-src 'self' ipc:`) and the
  privacy promise intact.
- Nothing is required: closing the dialog or never opening it changes nothing
  about designing, running, sharing or exporting languages.
- Bringing your own cloud AI provider is intentionally **not** wired in this
  stage: it would require a user-supplied key/account, a new network permission
  in the CSP, data-egress consent UI and provider-specific error handling. The
  capability matrix records this honestly as deferred; the local copilot already
  covers keyword suggestions, error explanations, example/binding generation and
  design review offline.

## Tests

- `src/copilot.test.ts` — keyword alternatives (non-empty, not duplicates,
  contains expected Persian word), design review (healthy Salam has no
  findings; Core warns about classes/async + strict tip; constructed pitfalls
  trigger files/http pack mismatch, long keywords, short description), examples
  and binding demos for **every template** run successfully through the browser
  interpreter with output, problem-area mapping for W/E1–E9, next-step advice
  EN/FA, intent routing EN/FA, and localized answers for sample questions.
- `src/App.test.tsx` — opens copilot, checks privacy note, applies a Persian
  keyword suggestion and verifies the editor input + applied status, generates an
  example into the playground, runs a Core binding demo live, asks “review” and
  gets both chat answer and review panel, explains a parse error with next step,
  and applies a design diagnostic fix (E1005) from the copilot.
- Playwright Stage 14 — full EN journey (keywords applied, example inserted,
  binding demo live output, review via chat, axe), then Persian modal with RTL
  labels, keyword ideas and axe; screenshots `stage-14-copilot-en.png` and
  `stage-14-copilot-fa.png`.
- No new IPC commands or crates were needed; browser/desktop behavior shares the
  same TypeScript logic and bridge calls, so Windows CI covers it through the
  existing frontend build/workspace tests.

## Limits

- Intent matching is keyword-based, not natural-language understanding; unknown
  questions return a friendly help message listing what the copilot can do.
- Keyword alternative pools are curated for the nine built-in keyword roles;
  custom roles not in the pool produce no suggestions.
- Design review rules are heuristics/advice, not enforcement; validation remains
  the source of truth for blocking errors.
- No generative prose/chat model; docs prose and suggestions stay deterministic.
