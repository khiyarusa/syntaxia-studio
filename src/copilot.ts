/**
 * Offline Copilot: deterministic helpers that never call the network.
 * Suggests keywords, explains problems, generates runnable examples and
 * stdlib binding demos, reviews language design pitfalls and answers simple
 * questions in English and Persian. Optional — the studio works without it.
 */
import type { LanguageDefinition, LocalizedText } from './bridge/types';
import { buildCookbookExamples, activeKeyword, type CookbookExample } from './docs';

export interface KeywordSuggestion {
  role: string;
  current: { en: string; fa: string };
  alternatives: Array<{ en: string; fa: string }>;
}

const KEYWORD_ALTERNATIVES: Record<string, Array<{ en: string; fa: string }>> = {
  let: [
    { en: 'set', fa: 'بساز' },
    { en: 'var', fa: 'متغیر' },
    { en: 'make', fa: 'درست کن' },
  ],
  print: [
    { en: 'say', fa: 'بگو' },
    { en: 'show', fa: 'نشان بده' },
    { en: 'write', fa: 'بنویس' },
  ],
  if: [
    { en: 'when', fa: 'وقتی' },
    { en: 'check', fa: 'بررسی کن' },
  ],
  else: [
    { en: 'otherwise', fa: 'در غیر این صورت' },
    { en: 'or', fa: 'یا' },
  ],
  while: [
    { en: 'loop', fa: 'حلقه' },
    { en: 'repeat', fa: 'تکرار' },
  ],
  function: [
    { en: 'fn', fa: 'تابع' },
    { en: 'def', fa: 'کار' },
    { en: 'task', fa: 'رویه' },
  ],
  return: [
    { en: 'give', fa: 'بده' },
    { en: 'emit', fa: 'بازگردان' },
  ],
  true: [
    { en: 'yes', fa: 'بله' },
    { en: 'on', fa: 'روشن' },
  ],
  false: [
    { en: 'no', fa: 'نه' },
    { en: 'off', fa: 'خاموش' },
  ],
};

export function suggestKeywords(language: LanguageDefinition): KeywordSuggestion[] {
  const suggestions: KeywordSuggestion[] = [];
  for (const [role, word] of Object.entries(language.keywords)) {
    const pool = KEYWORD_ALTERNATIVES[role] ?? [];
    const seen = new Set([word.en.trim().toLowerCase(), word.fa.trim().toLowerCase()]);
    const alternatives = pool.filter((alt) => {
      const en = alt.en.trim().toLowerCase();
      const fa = alt.fa.trim().toLowerCase();
      if (seen.has(en) || seen.has(fa)) return false;
      seen.add(en);
      seen.add(fa);
      return true;
    });
    if (alternatives.length > 0) {
      suggestions.push({
        role,
        current: { en: word.en, fa: word.fa },
        alternatives: alternatives.slice(0, 3),
      });
    }
  }
  return suggestions;
}

export interface CopilotFinding {
  id: string;
  severity: 'warning' | 'advice' | 'info';
  title: LocalizedText;
  detail: LocalizedText;
}

function local(en: string, fa: string): LocalizedText {
  return { en, fa };
}

export function reviewDesign(language: LanguageDefinition): CopilotFinding[] {
  const findings: CopilotFinding[] = [];
  if (language.features.classes) {
    findings.push({
      id: 'classes-unimplemented',
      severity: 'warning',
      title: local('Classes are on', 'کلاس‌ها روشن است'),
      detail: local(
        'Classes are switched on, but class objects are not part of the runtime yet. Turn it off for now or wait for advanced language features.',
        'کلاس‌ها روشن است، اما شیءهای کلاس هنوز بخشی از زمان اجرا نیستند. فعلاً خاموشش کن یا منتظر قابلیت‌های پیشرفتهٔ زبان بمان.',
      ),
    });
  }
  if (language.features.async) {
    findings.push({
      id: 'async-unimplemented',
      severity: 'warning',
      title: local('Async is on', 'ناهمگام روشن است'),
      detail: local(
        'Async is switched on, but async functions are not supported by the runtime yet. Consider turning it off to avoid surprising learners.',
        'ناهمگام روشن است، اما تابع‌های ناهمگام هنوز در زمان اجرا پشتیبانی نمی‌شوند. بهتر است برای جلوگیری از سردرگمی زبان‌آموزان خاموشش کنی.',
      ),
    });
  }
  if (language.features.files && !language.packs.files) {
    findings.push({
      id: 'files-pack-off',
      severity: 'warning',
      title: local('Files feature is on but the Files pack is off', 'قابلیت فایل روشن است اما بستهٔ فایل‌ها خاموش است'),
      detail: local(
        'readFile and writeFile will always fail with E6020 until you turn the Files pack on in Library packs.',
        'تا وقتی بستهٔ فایل‌ها را در بسته‌های کتابخانه روشن نکنی، readFile و writeFile همیشه با E6020 شکست می‌خورند.',
      ),
    });
  }
  if (language.features.network && !language.packs.http) {
    findings.push({
      id: 'http-pack-off',
      severity: 'warning',
      title: local('Network feature is on but the HTTP pack is off', 'قابلیت شبکه روشن است اما بستهٔ HTTP خاموش است'),
      detail: local(
        'fetch will always fail with E6020 until you turn the HTTP pack on in Library packs.',
        'تا وقتی بستهٔ HTTP را در بسته‌های کتابخانه روشن نکنی، fetch همیشه با E6020 شکست می‌خورد.',
      ),
    });
  }
  const longKeywords: string[] = [];
  for (const [role, word] of Object.entries(language.keywords)) {
    const active = language.keywordLanguage === 'fa' ? word.fa : word.en;
    if (Array.from(active).length > 12) longKeywords.push(role);
  }
  if (longKeywords.length > 0) {
    findings.push({
      id: 'long-keywords',
      severity: 'advice',
      title: local('Some keywords are long', 'بعضی کلمات کلیدی بلندند'),
      detail: local(
        `Long words are harder for beginners to type (roles: ${longKeywords.join(', ')}). Try short alternatives in the Keywords action.`,
        `کلمه‌های بلند برای زبان‌آموزان سخت‌تر تایپ می‌شوند (نقش‌ها: ${longKeywords.join('، ')}). در بخش کلمات کلیدی جایگزین‌های کوتاه را امتحان کن.`,
      ),
    });
  }
  if (
    language.description.en.trim().length < 12 ||
    language.description.fa.trim().length < 12
  ) {
    findings.push({
      id: 'short-description',
      severity: 'advice',
      title: local('Describe the language in both languages', 'زبان را به هر دو زبان توصیف کن'),
      detail: local(
        'Short bilingual taglines help people understand the language in the gallery and docs.',
        'توضیح کوتاه دوزبانه به مردم کمک می‌کند زبان را در گالری و مستندات بفهمند.',
      ),
    });
  }
  if (language.typing === 'strict') {
    findings.push({
      id: 'strict-reminder',
      severity: 'info',
      title: local('Strict typing is on', 'حالت سخت‌گیر روشن است'),
      detail: local(
        'Strict languages require type annotations on variables and parameters. Generated examples already include them.',
        'زبان‌های سخت‌گیر به حاشیه‌نویسی نوع برای متغیرها و پارامترها نیاز دارند. نمونه‌های تولیدشده از قبل آن را دارند.',
      ),
    });
  } else if (language.typing === 'inferred') {
    findings.push({
      id: 'inferred-reminder',
      severity: 'info',
      title: local('Inferred typing is on', 'حالت استنتاجی روشن است'),
      detail: local(
        'Inferred mode catches type errors before running while keeping annotations optional.',
        'حالت استنتاجی پیش از اجرا خطاهای نوع را می‌گیرد و حاشیه‌نویسی را اختیاری نگه می‌دارد.',
      ),
    });
  }
  return findings;
}

export function exampleSuggestions(language: LanguageDefinition): CookbookExample[] {
  return buildCookbookExamples(language);
}

export interface BindingSuggestion {
  packId: string;
  packName: LocalizedText;
  functions: string[];
  sample: string;
  note?: LocalizedText;
}

export function bindingSuggestions(language: LanguageDefinition): BindingSuggestion[] {
  const printKw = activeKeyword(language, 'print');
  const trueKw = activeKeyword(language, 'true');
  const suggestions: BindingSuggestion[] = [];
  const add = (packId: string, en: string, fa: string, functions: string[], sample: string) => {
    suggestions.push({
      packId,
      packName: local(en, fa),
      functions,
      sample,
    });
  };
  if (language.packs.core) {
    add('core', 'Core helpers', 'کمک‌کننده‌های هسته', ['len', 'typeOf'], `${printKw}(len("hello"))\n`);
  }
  if (language.packs.math) {
    add('math', 'Math', 'ریاضی', ['abs', 'round', 'clamp'], `${printKw}(abs(-5))\n`);
  }
  if (language.packs.strings) {
    add('strings', 'Strings', 'رشته‌های متنی', ['upper', 'split', 'join'], `${printKw}(upper("hello"))\n`);
  }
  if (language.packs.lists) {
    add(
      'lists',
      'Lists & maps',
      'فهرست‌ها و نگاشت‌ها',
      ['push', 'sort', 'keys'],
      `${printKw}(sort(push([2, 1], 3)))\n`,
    );
  }
  if (language.packs.json) {
    add('json', 'JSON', 'JSON', ['toJson', 'fromJson'], `${printKw}(toJson({ "ok": ${trueKw} }))\n`);
  }
  if (language.packs.dates) {
    add('dates', 'Dates & Jalali', 'تاریخ و جلالی', ['toJalali', 'toGregorian'], `${printKw}(toJalali(2024, 3, 20))\n`);
  }
  if (language.packs.games) {
    add('games', 'Games 2D', 'بازی‌های دوبعدی', ['distance', 'sprite'], `${printKw}(distance(0, 0, 3, 4))\n`);
  }
  if (language.packs.ui) {
    add('ui', 'UI windows', 'پنجره‌های رابط کاربری', ['panel', 'button'], `${printKw}(toJson(panel("Hi", 10, 10)))\n`);
  }
  if (language.packs.crypto) {
    add('crypto', 'Crypto basics', 'مبانی رمزنگاری', ['sha256', 'base64Encode'], `${printKw}(sha256("hi"))\n`);
  }
  if (language.packs.files) {
    add(
      'files',
      'Files',
      'فایل‌ها',
      ['readFile', 'writeFile'],
      `${printKw}("open the playground to test readFile with permission")\n`,
    );
  }
  if (language.packs.http) {
    add(
      'http',
      'HTTP',
      'HTTP',
      ['fetch'],
      `${printKw}("open the playground to test fetch with permission")\n`,
    );
  }
  return suggestions;
}

export function problemArea(code: string): LocalizedText {
  if (code.startsWith('W')) {
    return local('Design warning', 'هشدار طراحی');
  }
  const prefix = code.slice(0, 2);
  switch (prefix) {
    case 'E1':
      return local('Language design issue', 'مشکل طراحی زبان');
    case 'E2':
      return local('Project file issue', 'مشکل فایل پروژه');
    case 'E3':
      return local('Saving issue', 'مشکل ذخیره‌سازی');
    case 'E4':
      return local('Starter language issue', 'مشکل زبان شروع');
    case 'E5':
      return local('Syntax issue', 'مشکل نحو');
    case 'E6':
      return local('Runtime issue', 'مشکل زمان اجرا');
    case 'E7':
      return local('Type issue', 'مشکل نوع');
    case 'E8':
      return local('Export/build issue', 'مشکل خروجی/ساخت');
    case 'E9':
      return local('Tools issue', 'مشکل ابزارها');
    default:
      return local('Issue', 'مشکل');
  }
}

export function nextStepAdvice(code: string): LocalizedText {
  const prefix = code.slice(0, 2);
  if (code.startsWith('W')) {
    return local(
      'Review the warning and decide whether changing the design or ignoring it is better.',
      'هشدار را بررسی کن و تصمیم بگیر تغییر طراحی بهتر است یا نادیده گرفتن آن.',
    );
  }
  switch (prefix) {
    case 'E1':
      return local(
        'Use the one-click fix in Checks when offered, then re-run the grammar.',
        'در صورت وجود، «اصلاح یک‌کلیکی» را در بررسی‌ها بزن و بعد گرامر را دوباره اجرا کن.',
      );
    case 'E5':
      return local(
        'Fix the syntax near the reported line and column, then run the parser again.',
        'نحو را نزدیک خط و ستون گزارش‌شده درست کن و دوباره تجزیه‌گر را اجرا کن.',
      );
    case 'E6':
      return local(
        'Check variable names, values and permissions, then run the program in shorter steps.',
        'نام متغیرها، مقدارها و اجازه‌ها را بررسی کن و برنامه را در گام‌های کوتاه‌تر اجرا کن.',
      );
    case 'E7':
      return local(
        'Match the value type with the annotation or turn on Dynamic mode for open experimentation.',
        'نوع مقدار را با حاشیه‌نویسی هم‌خوان کن یا برای آزمایش آزاد حالت پویا را روشن کن.',
      );
    default:
      return local(
        'Read the message and hint, fix the cause, and try again — nothing is lost.',
        'پیام و راهنما را بخوان، علت را درست کن و دوباره تلاش کن — چیزی از دست نرفته است.',
      );
  }
}

export type CopilotIntent =
  | 'keywords'
  | 'errors'
  | 'examples'
  | 'bindings'
  | 'review'
  | 'help';

export function detectIntent(question: string): CopilotIntent {
  const text = question.trim().toLowerCase();
  if (!text) return 'help';
  if (/(keyword|word|کلمه|کلمات|واژه)/.test(text)) return 'keywords';
  if (/(error|problem|bug|fix|خطا|مشکل|درست)/.test(text)) return 'errors';
  if (/(example|sample|demo|code|نمونه|مثال|کد)/.test(text)) return 'examples';
  if (/(stdlib|library|binding|pack|function|کتابخانه|بسته|تابع)/.test(text)) return 'bindings';
  if (/(review|design|pitfall|improve|طراحی|بازبینی|بهتر)/.test(text)) return 'review';
  return 'help';
}

export function answerCopilotQuestion(question: string, language: LanguageDefinition): LocalizedText {
  const intent = detectIntent(question);
  switch (intent) {
    case 'keywords':
      return local(
        `Open “Suggest keywords” to see shorter alternatives for ${language.name}'s words, then apply one with a click. Use undo if you change your mind.`,
        `«پیشنهاد کلمات کلیدی» را باز کن تا جایگزین‌های کوتاه‌تر برای کلمه‌های ${language.name} را ببینی، سپس با یک کلیک اعمال کن. اگر پشیمان شدی واگرد بزن.`,
      );
    case 'errors':
      return local(
        'Open “Explain problems” to see plain-language explanations for design, syntax, type and runtime issues with next steps.',
        '«توضیح مشکلات» را باز کن تا توضیح سادهٔ مشکلات طراحی، نحو، نوع و زمان اجرا را همراه گام بعدی ببینی.',
      );
    case 'examples':
      return local(
        'Open “Generate example” to pick a runnable sample for this language and send it to the playground.',
        '«تولید نمونه» را باز کن تا یک نمونهٔ اجرایی برای این زبان انتخاب کنی و به زمین بازی بفرستی.',
      );
    case 'bindings':
      return local(
        'Open “Binding demos” to see ready library packs and runnable calls using your language\'s own keywords.',
        '«نمونه‌های کتابخانه» را باز کن تا بسته‌های آماده و فراخوانی‌های اجرایی با کلیدواژه‌های خود زبانت را ببینی.',
      );
    case 'review':
      return local(
        'Open “Review design” for an offline review of your language setup — modeling pitfalls, pack switches and typing advice.',
        '«بازبینی طراحی» را باز کن تا بازبینی آفلاین تنظیمات زبانت را ببینی — نکات طراحی، کلیدهای بسته‌ها و توصیه‌های نوع.',
      );
    default:
      return local(
        'I am the offline copilot. Try keywords, errors, examples, bindings or review — or use the quick actions above. Nothing leaves this device.',
        'من دستیار آفلاین هستم. کلمه‌ها، خطاها، نمونه، کتابخانه یا بازبینی را امتحان کن — یا از دکمه‌های بالا استفاده کن. هیچ چیزی این دستگاه را ترک نمی‌کند.',
      );
  }
}
