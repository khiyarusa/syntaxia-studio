# 84 — Plain Language Audit (Stage 34)

No jargon in beginner UI (fa + en). Banned words: **IR, lexer, parser, AST,
transpiler, runtime, toolchain, artifact, schema, compile target, compiler,
JSON, token** plus their Persian equivalents (پارسر، تحلیل‌گر، کامپایلر،
کامپایل، زمان اجرا، درخت نحو، توکن، ابزار ساخت، طرح‌واره، اسکیما).
The CI guard lives in `src/plainLanguage.ts` and `src/plainLanguage.test.ts`
and scans both dictionaries, the human error catalog and hardcoded JSX text.

## Rewrite audit table

| Where | Before (en) | After (en) | Persian after |
| --- | --- | --- | --- |
| About intro | No compiler knowledge needed | You do not need to know coding | لازم نیست چیزی از برنامه‌نویسی بدانی |
| About file version | Safe format {v} · IR {ir} | Safe file format {v} · language version {ir} | قالب فایل امن {v} · نسخهٔ زبان {ir} |
| Features hint | Disabled features are listed clearly in the IR | Turned-off features are always explained clearly | قابلیت‌های خاموش همیشه با زبان ساده توضیح داده می‌شوند |
| Code box empty hint | the parser will help you fix mistakes | we will show any mistakes in plain words | اشکال‌ها را با زبان ساده نشان می‌دهیم |
| Code checking | Checking grammar… | Checking your code… | در حال بررسی کدت… |
| Code results label | Statements / Tokens | Steps / Pieces | گام‌ها / تکه‌ها |
| Code issue count | 1 grammar issue | 1 thing to fix | ۱ مورد برای درست کردن |
| Expert structure | For experts: Parsed syntax tree | For experts: how the program is put together | برای متخصص‌ها: برنامه چطور کنار هم چیده شده |
| Expert panel | For experts: the language file (JSON) | For experts: the language file | برای متخصص‌ها: فایل زبان |
| Expert hint | This JSON is the single source of truth | This file is the one source of truth for your language | این فایل تنها منبع حقیقت زبان توست |
| Run diagnostics aria | Runtime feedback | Feedback from running your program | بازخورد اجرای برنامه |
| Native build | Compiled in {ms} ms / Compiler output | Built in {ms} ms / Build messages | ساخته‌شده در {ms} میلی‌ثانیه / پیام‌های ساخت |
| Web export notice | WebAssembly export is compiled in … | Web widget files are made in … | فایل ویجت وب در … ساخته می‌شود |
| Gallery bundle label | Language bundle JSON | Language bundle text (advanced) | متن بستهٔ زبان (پیشرفته) |
| VS Code note | publisher account and token | publisher account and access key | حساب و کلید دسترسی ناشر |
| Old file error E1007 | uses a different IR version | was made for a different version of the app | برای نسخهٔ دیگری از برنامه ساخته شده است |
| Bad file error E2101 | not valid JSON from Syntaxia Studio | not a valid Syntaxia Studio file | یک فایل معتبر سینتاکسیا استودیو نیست |

## Outputs explain themselves

Every produced file now carries one plain sentence next to its path:

- Program executable: “This file is your program. Double-click to run it.” /
  «این فایل برنامهٔ توست. برای اجرا دوبار رویش کلیک کن.»
- Web widget: “This file is a small web page you can add to any website.” /
  «این فایل یک صفحهٔ وب کوچک است که می‌توانی در هر سایتی بگذاری.»
- VS Code package: “Install this file in VS Code to use your language while you
  write.” / «این فایل را در VS Code نصب کن تا هنگام نوشتن از زبانت استفاده کنی.»

## Tooltips

Every icon/control keeps a one-sentence tooltip in both languages
(`tip_*` keys in `src/i18n/translations.ts`); Turkish/English/Persian parity
is enforced by `i18n.test.ts` (same keys, non-empty, Persian letters,
placeholder parity).
