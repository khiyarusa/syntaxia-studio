# Persian / English Translation Review (Stage 28)

- **Parity:** `src/i18n/i18n.test.ts` asserts EN/FA have exactly the same keys,
  no empty strings, every Persian value contains Persian letters, no untranslated
  English duplicates (only intentional Persian placeholder text), and every
  `{placeholder}` matches between languages.
- **Meaning review:** reviewed onboarding/tour, plain-language labels, error
  catalog (Stage 24), standard-library helper summaries (55 functions), quests
  and hints (Stage 27), Learning/About/splash copy, block workshop labels and
  tooltips, and preference labels. Wording is conversational Persian
  («می‌توانی»، «کارت امن است»، «برنامه را اجرا کن») rather than literal
  translation; technical names like `sort`/`readFile` stay as code tokens.
- **Numbers & dates:** `formatNumber`, `formatTime`, `formatDate` convert
  digits per preference and use Jalali (`fa-IR-u-ca-persian`) for Persian
  dates; quest progress, step counters, library counts and status bar use
  `formatNumber`, so Persian UI shows Persian digits and overrides still work.
- **Mixed direction:** messages with Persian + code words use `dir="auto"` and
  `unicode-bidi: plaintext`; code editors/snippets remain `dir="ltr"` with
  isolated tokens; `html[dir=rtl]` + logical CSS properties mirror all screens.
- **Persian keywords in blocks:** Block Studio serializes with the language's
  active keyword spelling (`بگذار`/`چاپ`/`اگر`/`وگرنه`/`تا`/`کار`/`برگرد`) in
  indentation/braces and strict modes; tested in `blocks.test.ts`, quests and
  Playwright Persian Block workshop flows.
