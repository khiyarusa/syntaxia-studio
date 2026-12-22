# Usability Test Script — Zero-Knowledge Beginner (v2)

Use this script to validate stages 21–29 with someone who has **never
programmed**. No technical vocabulary is used in the tasks. Run it in both
English and Persian (RTL) on Windows 10/11, and keep notes without personal
data.

## Setup
- Fresh app install or cleared local storage (first launch).
- Screen size: 1366×768 or larger. One facilitator, one participant.
- Say: “This app lets you make your own programming language. Please think out
  loud. There are no wrong answers and I can't help during a task — but you can
  stop at any time.”

## Five tasks (all must be completed unaided)

| # | Task (say this) | Success criteria | Target |
| --- | --- | --- | --- |
| 1 | “Open the app and get me to a language I can play with.” | Participant skips or finishes the 3-step welcome tour, picks any starter and reaches the editor with a language name visible. | ≤ 60 s, ≤ 3 clicks after launch |
| 2 | “Change a word people will type in this language.” | Participant edits a word in *About your language* (e.g. the word for Print) and sees the live sample update. | ≤ 45 s, no help |
| 3 | “Make the language say something when it runs.” | Participant finds *Try it*, uses the sample action if needed, and presses **Run program** to see output. | ≤ 60 s, ≤ 2 clicks from editor |
| 4 | “Make it yours: give it a new name and pick another word you like.” | Name changes, autosave shows saved, no error, reload keeps both changes. | ≤ 60 s, remember on reload |
| 5 | “Find one thing that is wrong and fix it, then undo the fix.” | Participant reaches a validation message, understands it in plain words, uses a fix button, then Undo restores the previous state. | ≤ 90 s, no raw code needed |

## Prompts to use only if stuck (record each one)
1. “What do you think this button does?”
2. “Is there something on screen that tells you what to do next?”
3. “Would Settings have a way to show more?”

## Record sheet

| Participant | Language | Task 1 | Task 2 | Task 3 | Task 4 | Task 5 | Jargon noticed | Confusions |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| P1 | EN | pass / s / hints | | | | | | |
| P2 | FA | pass / s / hints | | | | | | |
| P3 | EN | pass / s / hints | | | | | | |
| P4 | FA | pass / s / hints | | | | | | |
| P5 | EN | pass / s / hints | | | | | | |

## Pass bar
- At least 4 of 5 participants finish **every task unaided in under 2 minutes**.
- Zero participants see a raw error code, `IR`, `JSON`, `AST`, or an untranslated
  string in the default beginner experience.
- Any task with 2+ hints or a failure is logged as a stage-29 polish blocker
  until fixed.

## Re-check after each stage
- Stage 21: tasks 1, 2 and 4 (welcome tour, plain labels, advanced hidden).
- Stage 22: task 3 using the block studio and keyboard-only path.
- Stage 23: timed “template/wizard → running language” must stay under 5 min
  (target ≤ 3 clicks) and task 1 needs zero help.
- Stage 24–28: tasks 5, 1 in Persian, and 200% text scaling + screen reader.
