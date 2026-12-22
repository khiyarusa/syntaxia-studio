# Quests & Examples Gallery (Stage 27)

Learn by doing inside Syntaxia Studio — offline, no account, progress saved on
the device.

## Quests

Open **Quests** from the top bar (or **Explore quests** on the welcome screen).
There are 13 short quests (3–7 minutes each), written in plain English and
Persian:

- First words, Remember a value, Choose a path, Repeat it, Make a helper,
  Leave a note, Check it!, Lists of things, Tidy up, Text tricks, Lucky roll,
  Mini story and the example-driven challenges.

Each quest has small steps that:

- **highlight the place to work** (Block workshop, Try it, language form, …)
  and scroll it into view without hiding it (gold outline; disabled under
  reduced motion);
- **check your real blocks/code live** (`QuestCheck`: block counts, nested
  blocks, comments, source snippets, program run/output or a tidy block tree);
- never punish wrong attempts — a gentle “not yet” message and graduated
  **I am stuck** hints (revealed one at a time);
- can be **skipped** at any time; completed quests show a badge and can be
  replayed;
- celebrate completion with the golden confetti and a friendly banner.

Quest progress is stored in `localStorage` under
`syntaxia.studio.quests.v1` (`completed`, `activeQuestId`, `stepIndex`).
Corrupt or unknown values are safely normalized; **Reset progress** clears it.
Starting a quest from the welcome screen creates a friendly starter project;
inside the editor it works with the current language. Nothing replaces work
without the normal confirmation.

## Examples gallery

The **Examples** tab in the same dialog lists 14 runnable mini-programs across
starter languages (Salam, Pixel, Bolt, DataFlow, Webby, Calc, Chatty, Quest,
Parsi, Kiddo, Core):

- **Run example** executes the snippet through the active bridge with live
  output/error feedback (friendly error cards).
- **Open & remix** opens the example as an editable project with its sample
  code loaded; if a project is already open, the standard confirmation dialog
  protects it first (and autosave keeps a backup).

All example entries live in `src/exampleGallery.ts`; a unit test runs and type
checks every entry so the gallery never rots. Quest definitions and pure check
logic live in `src/quests.ts`, with UI in `LearnDialog.tsx` and
`QuestCoach.tsx`.
