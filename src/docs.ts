import type { LanguageDefinition, LocalizedText } from './bridge/types';
import { TEMPLATE_ACCENTS } from './templates';

export interface CookbookExample {
  id: string;
  title: LocalizedText;
  description: LocalizedText;
  source: string;
}

export interface TutorialStep {
  id: string;
  title: LocalizedText;
  narration: LocalizedText;
  source: string;
}

function local(en: string, fa: string): LocalizedText {
  return { en, fa };
}

/** Active keyword spelling for the language's chosen keyword language. */
export function activeKeyword(language: LanguageDefinition, role: string): string {
  const word = language.keywords[role];
  if (word) return language.keywordLanguage === 'fa' ? word.fa : word.en;
  return role;
}

/** Mirror of the Rust docs generator's adaptive cookbook rules (locked by tests). */
export function buildCookbookExamples(language: LanguageDefinition): CookbookExample[] {
  const letKw = activeKeyword(language, 'let');
  const printKw = activeKeyword(language, 'print');
  const ifKw = activeKeyword(language, 'if');
  const elseKw = activeKeyword(language, 'else');
  const whileKw = activeKeyword(language, 'while');
  const fnKw = activeKeyword(language, 'function');
  const returnKw = activeKeyword(language, 'return');
  const strict = language.typing === 'strict';
  const braces = language.syntaxStyle === 'braces';
  const arithmetic = language.operators.arithmetic;
  const comparison = language.operators.comparison;
  const assignment = language.operators.assignment;
  const numberDecl = (name: string, value: string) =>
    strict ? `${letKw} ${name}: number = ${value}` : `${letKw} ${name} = ${value}`;

  const examples: CookbookExample[] = [];
  const name = language.name.trim();
  examples.push({
    id: 'hello',
    title: local('Hello world', 'سلام دنیا'),
    description: local(
      'Your first program prints a friendly message.',
      'اولین برنامه‌ات یک پیام دوستانه چاپ می‌کند.',
    ),
    source: `${printKw}("Hello, ${name}!")\n`,
  });
  examples.push({
    id: 'variables',
    title: local('Variables', 'متغیرها'),
    description: local(
      'Store a value in a named box and print it.',
      'یک مقدار را در جعبه‌ای به نام ذخیره کن و چاپش کن.',
    ),
    source: `${numberDecl('x', '2')}\n${printKw}(x)\n`,
  });
  const condition = comparison ? '2 < 3' : 'true';
  const ifSource = braces
    ? `${ifKw} ${condition} {\n  ${printKw}("yes")\n} ${elseKw} {\n  ${printKw}("no")\n}\n`
    : `${ifKw} ${condition}\n  ${printKw}("yes")\n${elseKw}\n  ${printKw}("no")\n`;
  examples.push({
    id: 'conditions',
    title: local('Decisions', 'تصمیم‌ها'),
    description: local(
      'Run one branch when a condition is true and another otherwise.',
      'وقتی شرطی درست است یک شاخه و در غیر این صورت شاخهٔ دیگر را اجرا کن.',
    ),
    source: ifSource,
  });
  if (arithmetic && comparison && assignment) {
    const decl = numberDecl('i', '1');
    const loopSource = braces
      ? `${decl}\n${whileKw} i <= 3 {\n  ${printKw}(i)\n  i = i + 1\n}\n`
      : `${decl}\n${whileKw} i <= 3\n  ${printKw}(i)\n  i = i + 1\n`;
    examples.push({
      id: 'loops',
      title: local('Loops', 'حلقه‌ها'),
      description: local(
        'Count from 1 to 3 with a loop.',
        'با یک حلقه از ۱ تا ۳ بشمار.',
      ),
      source: loopSource,
    });
  }
  if (language.features.functions && arithmetic) {
    const params = strict ? 'a: number, b: number' : 'a, b';
    const ret = strict ? ': number' : '';
    const body = braces
      ? `${fnKw} add(${params})${ret} {\n  ${returnKw} a + b\n}\n`
      : `${fnKw} add(${params})${ret}\n  ${returnKw} a + b\n`;
    examples.push({
      id: 'functions',
      title: local('Functions', 'تابع‌ها'),
      description: local(
        'Package a calculation in a function and call it.',
        'یک محاسبه را در تابعی بسته‌بندی کن و صدایش بزن.',
      ),
      source: `${body}${printKw}(add(2, 3))\n`,
    });
  }
  if (language.packs.math) {
    examples.push({
      id: 'math-pack',
      title: local('Math pack', 'بستهٔ ریاضی'),
      description: local(
        'Use the Math library pack to take an absolute value.',
        'از بستهٔ کتابخانهٔ ریاضی برای قدر مطلق استفاده کن.',
      ),
      source: `${printKw}(abs(-5))\n`,
    });
  }
  if (language.packs.strings && language.packs.core) {
    examples.push({
      id: 'strings-pack',
      title: local('Strings pack', 'بستهٔ رشته‌ها'),
      description: local(
        'Use the Strings library pack to change letter case.',
        'از بستهٔ کتابخانهٔ رشته‌ها برای تغییر بزرگی حروف استفاده کن.',
      ),
      source: `${printKw}(upper("hello"))\n`,
    });
  }
  return examples;
}

/** In-app guided tutorial: short animated steps with runnable code. */
export function buildTutorialSteps(language: LanguageDefinition): TutorialStep[] {
  const examples = buildCookbookExamples(language);
  const byId = (id: string) => examples.find((example) => example.id === id);
  const steps: TutorialStep[] = [];
  const add = (id: string, title: LocalizedText, narration: LocalizedText) => {
    const example = byId(id);
    if (!example) return;
    steps.push({ id, title, narration, source: example.source });
  };
  add(
    'hello',
    local('Say hello', 'سلام کن'),
    local(
      'Press Run to execute your first program. The message appears in the output below.',
      'اجرا را بزن تا اولین برنامه‌ات اجرا شود. پیام در خروجی زیر دیده می‌شود.',
    ),
  );
  add(
    'variables',
    local('Remember a value', 'مقداری را به یاد بسپار'),
    local(
      'A variable is a named box for a value. Change 2 to another number and run again.',
      'متغیر جعبه‌ای نام‌دار برای یک مقدار است. ۲ را به عدد دیگری تغییر بده و دوباره اجرا کن.',
    ),
  );
  add(
    'conditions',
    local('Choose a path', 'یک مسیر را انتخاب کن'),
    local(
      'The program checks a condition and runs only the matching branch.',
      'برنامه یک شرط را بررسی می‌کند و فقط شاخهٔ مطابق را اجرا می‌کند.',
    ),
  );
  add(
    'loops',
    local('Repeat with a loop', 'با حلقه تکرار کن'),
    local(
      'The loop counts 1, 2, 3. Change 3 to 5 to print more numbers.',
      'حلقه ۱، ۲، ۳ را می‌شمارد. ۳ را به ۵ تغییر بده تا عددهای بیشتری چاپ شود.',
    ),
  );
  add(
    'functions',
    local('Wrap it in a function', 'در یک تابع بسته‌بندی کن'),
    local(
      'Functions give a name to a reusable piece of work, then return a result.',
      'تابع به یک کار قابل‌استفادهٔ دوباره نام می‌دهد و سپس نتیجه را برمی‌گرداند.',
    ),
  );
  if (steps.length < 4) {
    add(
      'math-pack',
      local('Try a library pack', 'یک بستهٔ کتابخانه را امتحان کن'),
      local(
        'Library packs add helpers like abs without writing them yourself.',
        'بسته‌های کتابخانه کمک‌کننده‌هایی مثل abs را بدون نوشتن خودت اضافه می‌کنند.',
      ),
    );
  }
  return steps;
}

export function docsAccent(language: LanguageDefinition): string {
  return TEMPLATE_ACCENTS[language.id] ?? '#D4A017';
}
