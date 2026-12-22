# Language reference — Salam

A friendly Persian-keyword teaching language for your first programs and games.

## Quick facts

- Version: 0.1.0
- Syntax style: indentation blocks (dynamic)
- Keywords: Persian
- Typing mode: dynamic
- Enabled features: functions, lists, maps

## Keywords

| Role | English | Persian |
| --- | --- | --- |
| Otherwise | `else` | `وگرنه` |
| False | `false` | `نادرست` |
| Define a function | `function` | `کار` |
| If | `if` | `اگر` |
| Create a variable | `let` | `بگذار` |
| Print a value | `print` | `چاپ` |
| Give back a value | `return` | `برگرد` |
| True | `true` | `درست` |
| Repeat while | `while` | `تا` |

## Library packs

- **کمک‌کننده‌های هسته** (`core`): `len`, `typeOf`
- **ریاضی** (`math`): `abs`, `min`, `max`, `floor`, `ceil`, `round`, `sqrt`, `pow`, `clamp`
- **رشته‌های متنی** (`strings`): `upper`, `lower`, `trim`, `contains`, `startsWith`, `endsWith`, `replace`, `split`, `join`, `substring`
- **فهرست‌ها و نگاشت‌ها** (`lists`): `push`, `reverse`, `sort`, `slice`, `indexOf`, `keys`, `values`, `hasKey`, `get`
- **JSON** (`json`): `toJson`, `fromJson`
- **تاریخ و جلالی** (`dates`): `toJalali`, `toGregorian`, `isJalaliLeap`
- **فایل‌ها** (`files`): `readFile`, `writeFile`
- **HTTP** (`http`): `fetch`
- **مبانی رمزنگاری** (`crypto`): `sha256`, `base64Encode`, `base64Decode`
- **بازی‌های دوبعدی** (`games`): `distance`, `lerp`, `sign`, `rectOverlap`, `circleOverlap`, `sprite`
- **پنجره‌های رابط کاربری** (`ui`): `panel`, `button`, `textInput`, `checkbox`

## Quick sample

```text
چاپ("Hello, Salam!")
```

