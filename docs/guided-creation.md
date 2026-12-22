# Guided Creation & Templates (Stage 23)

## Starter templates (11 total)
The original six (Salam, Bolt, Pixel, DataFlow, Core, Webby) are joined by five
beginner-first templates that each run immediately via **Try it**:

| Template | Purpose | Words example | Style |
| --- | --- | --- | --- |
| **Calc** | calculator language | `show`, `sum`, `repeat` | indentation |
| **Chatty** | chat-bot language | `say`, `when`, `chat`, `reply` | indentation |
| **Quest** | game-script language | `show`, `when`, `action`, `give` | braces |
| **Parsi** | Persian-keyword language | `بساز`, `بگو`, `اگر`, `تکرار`, `کمک` | indentation |
| **Kiddo** | kids' first language | `box`, `say`, `loop`, `helper` | indentation |

Every template is a real Language Definition IR JSON file under
`examples/templates/` (Rust embeds the same files), valid with zero errors,
editable in every designer panel, and autosaves like any project.

## Guided wizard
Welcome → **Make one with me** opens a reversible five-step wizard:
1. **Name** your language (a friendly fallback is used if left blank).
2. **Pick what it does** (calculator / chat bot / game script / Persian words /
   kids' first) — chooses the closest starter as a base.
3. **Pick words** for Print, If and Loop — prefilled in the base language.
4. **Test live** — a sample program generated from the answers runs in the
   sandbox automatically and can be re-run.
5. **Done** — open the real editable project with the sample preloaded in
   *Try it*.

A live preview panel on every step shows the current name, words and generated
code. **Back** works at every step and **Close** leaves without changing the
current project. Bad, empty or duplicate words are cleaned deterministically
(`buildGuidedLanguage` + validation fixes), so the wizard can never produce a
broken language.

## One-click Try it
Each starter card selection enables **Try it with {name}**, which creates the
project with a working sample already in the playground and scrolls to *Try
it*. Pressing **Run program** shows output — launch → pick card → Try it → Run
stays within the ≤3-click target from the Stage 20 audit.

## Template files & drag-and-drop
- **Save template file** (welcome picker and editor toolbar) downloads a single
  `syntaxia-<id>.syntaxia.json` project file containing the language and a
  sample program.
- Drop a template file onto the dashed zone (or use **Choose a template file**)
  to import. Both full project files and bare Language Definition IR JSON are
  accepted after validation; invalid files show a friendly bilingual error and
  nothing is changed. Opening a template while another project is open asks
  before replacing it, like normal starters.
- No internet or account is used anywhere in these flows.
