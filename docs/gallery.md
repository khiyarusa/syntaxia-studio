# Community Gallery

Stage 12 adds an offline-first community gallery of languages with ratings,
runnable examples, one-click install and shareable language bundles. No server,
account or network is required: the catalog is bundled in
`examples/gallery/languages.json`, and each user's ratings/imported languages
are stored locally (app-data `gallery/state.json` on desktop,
`syntaxia.studio.v1.gallery` in browser preview).

## Catalog

`examples/gallery/languages.json` contains full `LanguageDefinition` entries
plus gallery metadata:

| Field | Meaning |
| --- | --- |
| `id` | Lowercase slug (unique across builtin + imported). |
| `language` | Complete IR `LanguageDefinition` (validated before install/import). |
| `author`, `license` | Attribution. |
| `tags` | Searchable category labels (also shown as chips). |
| `rating` | Editorial baseline `{ average, count }` (0–5). |
| `featured` | Featured badge and default sort priority. |
| `examples` | Runnable examples `{ id, title{en,fa}, description{en,fa}, source, expectedOutput[] }`. |

Bundled entries: all six starter languages (Salam, Bolt, Pixel, DataFlow, Core,
Webby) plus two community showcase languages:

- **Nava** — English-keyword education language with inferred types
  (indentation style, community author).
- **Mina** — Persian poetry language with curly-brace blocks and Persian
  keywords (community author).

Every gallery language is validated (`validateLanguage` has zero errors) and
every example is executed in tests with the TS interpreter mirror and compared
byte-for-byte with `expectedOutput` (strict/inferred languages also pass the
type checker). Bundles carry full language definitions so imported languages
need no server.

## Share bundles and import validation

A language bundle is JSON:

```json
{
  "formatVersion": 1,
  "kind": "syntaxia-language",
  "entry": { "...": "GalleryEntry with full LanguageDefinition + examples" }
}
```

- **Copy share bundle** on any gallery card copies this JSON to the clipboard
  (failure fallback places it in the share/import box).
- **Share or import a language bundle** details panel accepts pasted JSON and
  validates: JSON syntax, format/kind, lowercase slug id, author/license/tags,
  rating range/count, at least one example with bilingual title/description/
  source/text output, structural language parse via `parseProjectJson` and
  zero validation errors via `validateLanguage`. Every failure is a friendly
  bilingual message and nothing is imported.
- Duplicate ids are rejected with a friendly bilingual error; unique imported
  languages are added with an **Imported** badge and persisted in local gallery
  state across reloads.
- `normalizeGalleryState` defensively filters ratings to whole 1–5 values and
  re-validates imported entries on load, so corrupted storage cannot inject
  invalid languages.

## Ratings

- Each card shows the average out of 5 and rating count, plus 5 interactive star
  buttons (`Rate N stars`, `aria-pressed`) and the user's own rating.
- Clicking a star stores the user's rating locally; clicking the same star again
  clears it. Displayed average includes the user rating:
  `round1((average * count + userRating) / (count + 1))`.
- Ratings persist through the bridge: desktop Tauri commands
  `load_gallery_state` / `save_gallery_state` atomically store
  `gallery/state.json`; browser preview stores the same JSON in localStorage.

## One-click install

**Use this language** builds a project from the gallery entry:
`language` (deep-copied), `workspace.playgroundCode` set to the first example
source, `rtlCode` true for Persian-keyword languages, fresh revision. From the
welcome screen it opens the editor immediately; when a project is already open
the existing safe-replace confirmation dialog appears (matching the starter
picker) and installation closes the gallery. Autosave then persists the
installed project like any other language.

## In-app gallery dialog

- Top-bar **Gallery** button (visible on welcome and editor; FA: گالری) opens an
  accessible large modal (`Community gallery` / `گالری اجتماع`) with focus
  trap, Escape/backdrop close, Done button.
- Search by name/id/author/tags/description (EN + FA), sort by Featured first,
  Top rated or Name A–Z, friendly empty state.
- Cards show bilingual description, author/license/Imported badge, featured
  badge, tags, rating summary + stars, every example with **Run example**
  (live output/diagnostics via `bridge.runProgram`), **Use this language**, and
  **Copy share bundle**.
- Share/import details panel with textarea, **Import language**, status/alert
  messages; save errors shown in a friendly alert.
- Fully EN/FA, RTL, dark mode, axe zero violations; screenshots attached to
  Stage 12 report.

## Tests

- `src/gallery.test.ts` — all bundled languages validate, all examples run/type
  check and match expected output, bundle round-trip and six invalid-bundle
  cases with bilingual errors, duplicate/unique import state transitions,
  normalized state filtering, rating math, project building (including RTL flag),
  browser bridge persistence/corruption recovery.
- `src/App.test.tsx` — gallery search, live example output, star rating
  persistence across close/reopen, one-click install to editor/autosave, invalid
  and valid bundle import with persist on remount, replace-confirm when a
  project is open.
- Playwright Stage 12 — welcome Gallery, card list, search Nava, run example,
  rate 5 with 4.6 display, one-click install into editor/autosave, reopen to
  verify persisted rating, Persian RTL gallery, axe scans and EN/FA screenshots.
- Tauri Windows CI test — `load_gallery_state_inner`/`save_gallery_state_inner`
  round-trip ratings and imported entries, reject non-object state.

## Honest limits

- The gallery is a bundled offline catalog with local ratings; there is no
  hosted sharing service, moderation, accounts or global rating aggregation.
  Sharing happens by copying/pasting signed-out JSON language bundles.
- Bundle imports run language validation but not arbitrary code execution;
  examples only run when the user explicitly presses **Run example** through the
  sandboxed interpreter.
- Community ratings are per-device; the baseline rating/count is editorial.
