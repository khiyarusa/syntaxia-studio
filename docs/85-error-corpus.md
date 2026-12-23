# 85 — Human Error Corpus (Stage 35)

Every mistake in `src/errorCorpus.ts` is a real fixture run through the same
validation, parsing, type-checking, execution or template import path the app
uses. `src/errorCorpus.test.ts` asserts (1) the expected diagnostic code fires
and (2) its human message (what happened / why / how to fix) exists in English
and Persian with no banned jargon. **32 cases** cover:

- Language design: blank/long name, bad id, empty/invalid/duplicate/missing
  word, bad version, bad type name, cyclic type (E1001–E1012).
- Code: stray symbol, open quote, indentation, wrong start, missing paren,
  turned-off feature, turned-off operator, missing brace, keyword as name,
  huge number, return outside a helper, too-deep nesting (E5001–E5013).
- Running: unknown box, mixed value kinds, divide by zero, wrong helper inputs,
  endless loop, permission request (E6001–E6010).
- Types: wrong type annotation and return type (E7008, E7014).
- Files: unreadable template and template needing a fix (E2101, E2102).

Human error cards now show:

1. Plain headline + what happened + why.
2. **What to do** in one sentence.
3. **Fix it for me: …** one-click undoable repair when a safe fix exists.
4. **Show me where** — focuses the program box, selects the exact line and
   highlights the snippet (or focuses the matching language field).
5. Earned details: “Explain like I’m five” and collapsed “Technical details”
   (raw engine text is sanitized before display; beginner UI never shows stack
   traces).
