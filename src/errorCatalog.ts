import type { LocalizedText } from './bridge/types';

export interface ErrorHelp {
  title: LocalizedText;
  why: LocalizedText;
  fix: LocalizedText;
  five: LocalizedText;
}

const text = (en: string, fa: string): LocalizedText => ({ en, fa });

function help(
  titleEn: string,
  titleFa: string,
  whyEn: string,
  whyFa: string,
  fixEn: string,
  fixFa: string,
  fiveEn: string,
  fiveFa: string,
): ErrorHelp {
  return {
    title: text(titleEn, titleFa),
    why: text(whyEn, whyFa),
    fix: text(fixEn, fixFa),
    five: text(fiveEn, fiveFa),
  };
}

/** Friendly plain-language explanations keyed by diagnostic code. */
export const ERROR_HELP: Record<string, ErrorHelp> = {
  E1001: help(
    'Your language needs a name',
    'زبانت به یک نام نیاز دارد',
    'The name box is empty or longer than 80 letters.',
    'جای نام خالی است یا بیشتر از ۸۰ حرف دارد.',
    'Type a short name in the Language name box.',
    'یک نام کوتاه در جای نام زبان بنویس.',
    'A language is like a pet — it needs a name so we know what to call it.',
    'زبان مثل یک حیوان خانگی است و به یک اسم نیاز دارد تا بدانیم صدایش کنیم.',
  ),
  E1002: help(
    'The hidden language ID needs tidying',
    'شناسهٔ پنهان زبان باید مرتب شود',
    'The short ID uses letters or dashes that are not allowed.',
    'شناسهٔ کوتاه حرف‌ها یا خط‌تیره‌های غیرمجاز دارد.',
    'Use the suggested ID button.',
    'دکمهٔ پیشنهادی شناسه را بزن.',
    'Every language has a tiny secret label; we just need to make it simple lowercase letters.',
    'هر زبان یک برچسب کوچک پنهان دارد؛ فقط باید حروف کوچک ساده داشته باشد.',
  ),
  E1003: help(
    'One of your words is empty',
    'یکی از واژه‌هایت خالی است',
    'Every meaning needs at least one word to type.',
    'هر معنا به یک واژه برای نوشتن نیاز دارد.',
    'Type a word or use the suggested word.',
    'یک واژه بنویس یا از واژهٔ پیشنهادی استفاده کن.',
    'You left a word box blank. Put a word in it so the language knows what to say.',
    'یک جای واژه خالی مانده. یک واژه در آن بگذار تا زبان بداند چه بگوید.',
  ),
  E1004: help(
    'That word has a symbol the language cannot read',
    'این واژه نمادی دارد که زبان نمی‌تواند بخواند',
    'Words can use letters, numbers and underscores, and must start with a letter.',
    'واژه‌ها فقط حروف، عدد و زیرخط دارند و باید با حرف شروع شوند.',
    'Use the suggested word without spaces or symbols.',
    'واژهٔ پیشنهادی را بدون فاصله یا نماد استفاده کن.',
    'Spaces and punctuation confuse the word reader. Use only letters and numbers.',
    'فاصله و علامت واژه‌خوان را گیج می‌کند. فقط حرف و عدد به کار ببر.',
  ),
  E1005: help(
    'Two words look the same',
    'دو واژه شبیه هم شده‌اند',
    'Each meaning needs its own unique word.',
    'هر معنا باید واژهٔ یکتای خودش را داشته باشد.',
    'Pick the suggested alternative or type a different word.',
    'گزینهٔ پیشنهادی را بزن یا واژهٔ دیگری بنویس.',
    'Two jobs are trying to use the same name. Give one of them a new name.',
    'دو کار می‌خواهند از یک نام استفاده کنند. به یکی از آن‌ها نام تازه بده.',
  ),
  E1006: help(
    'A core word is missing',
    'یک واژهٔ اصلی گم شده',
    'Your language needs a word for this meaning.',
    'زبانت به یک واژه برای این معنا نیاز دارد.',
    'Press the fix button to add a good default word.',
    'دکمهٔ اصلاح را بزن تا یک واژهٔ مناسب اضافه شود.',
    'The language forgot how to say one important thing. The fix button reminds it.',
    'زبان یادش رفته یک کار مهم را چطور بگوید. دکمهٔ اصلاح به آن یادآوری می‌کند.',
  ),
  E1007: help(
    'This language file is from another version',
    'این فایل زبان از نسخهٔ دیگری است',
    'The file uses a different IR version than this app understands.',
    'فایل از نسخهٔ IR دیگری استفاده می‌کند که این برنامه نمی‌شناسد.',
    'Update Syntaxia Studio or start from a starter language.',
    'سینتاکسیا استودیو را به‌روزرسانی کن یا با یک زبان شروع‌کننده آغاز کن.',
    'This book was written in a newer alphabet than we know. Update the app to read it.',
    'این کتاب با الفبای جدیدتری نوشته شده. برنامه را به‌روز کن تا بخواندش.',
  ),
  E1008: help(
    'The version number looks unusual',
    'شمارهٔ نسخه عجیب است',
    'Versions look like 0.1.0 (three numbers with dots).',
    'نسخه‌ها شبیه ۰.۱.۰ هستند (سه عدد با نقطه).',
    'Press the fix button to use 0.1.0.',
    'دکمهٔ اصلاح را بزن تا ۰.۱.۰ گذاشته شود.',
    'Version numbers have three parts, like 1.2.3. The fix button writes a neat one.',
    'شمارهٔ نسخه سه بخش دارد، مثل ۱.۲.۳. دکمهٔ اصلاح یک شمارهٔ مرتب می‌نویسد.',
  ),
  E1010: help(
    'A type name needs a small fix',
    'نام یک نوع به اصلاح کوچک نیاز دارد',
    'Type names must be unique, start with a letter and avoid built-in names.',
    'نام نوع‌ها باید یکتا باشند، با حرف شروع شوند و نام داخلی نباشند.',
    'Press the fix button to rename it safely.',
    'دکمهٔ اصلاح را بزن تا با خیال راحت تغییر نام دهد.',
    'Two shapes have the same label, or the label has a symbol. The fix picks a new clean label.',
    'دو شکل برچسب یکسان دارند یا برچسب نماد دارد. اصلاح یک برچسب تمیز انتخاب می‌کند.',
  ),
  E1011: help(
    'A field or variant needs attention',
    'یک فیلد یا حالت نیاز به بررسی دارد',
    'Field names, types, enum variants and union members must be valid and unique.',
    'نام فیلد، نوع، حالت‌های شمارشی و اعضای اتحاد باید معتبر و یکتا باشند.',
    'Use the fix button to replace or rename the invalid part.',
    'دکمهٔ اصلاح را بزن تا بخش نامعتبر اصلاح شود.',
    'A part inside a shape is blank, repeated, or written in a way the language does not know.',
    'بخشی داخل یک شکل خالی، تکراری یا ناآشنا نوشته شده. اصلاح آن را درست می‌کند.',
  ),
  E1012: help(
    'A shape is pointing back to itself',
    'یک شکل به خودش برمی‌گردد',
    'A type refers to itself in a loop, so it can never finish being built.',
    'یک نوع در یک حلقه به خودش اشاره می‌کند و ساختنش تمام نمی‌شود.',
    'Use the fix button to break the loop with “any”.',
    'دکمهٔ اصلاح را بزن تا حلقه با «any» شکسته شود.',
    'It is like a box that can only contain itself — it would go on forever. The fix changes it to a normal box.',
    'مثل جعبه‌ای است که فقط خودش را نگه می‌دارد و تا ابد ادامه پیدا می‌کند. اصلاح آن را عوض می‌کند.',
  ),
  W1003: help(
    'No symbol groups are turned on',
    'هیچ گروه نمادی روشن نیست',
    'Math, comparisons, logic and assignment are all off.',
    'حساب، مقایسه، منطق و مقداردهی همه خاموش‌اند.',
    'Turn on at least one group or keep using only words.',
    'حداقل یک گروه را روشن کن یا فقط از واژه‌ها استفاده کن.',
    'Your language cannot do sums or compare things right now. The switches are just off.',
    'زبانت الان نمی‌تواند جمع کند یا چیزها را مقایسه کند. کلیدها فقط خاموش‌اند.',
  ),
  W1004: help(
    'Background work needs helpers',
    'کار پس‌زمینه به کمک‌کننده نیاز دارد',
    'Async is on while functions are off.',
    'ناهمگام روشن است اما توابع خاموش‌اند.',
    'Turn functions on or switch async off.',
    'توابع را روشن کن یا ناهمگام را خاموش کن.',
    '“Do it later” needs a helper to do. Turn helpers on first.',
    '«بعداً انجام بده» به یک کمک‌کننده نیاز دارد. اول کمک‌کننده‌ها را روشن کن.',
  ),
  W1005: help(
    'Empty-value safety works better with checking',
    'ایمنی مقدار خالی با بررسی بهتر کار می‌کند',
    'Null safety is on while typing is dynamic.',
    'ایمنی تهی روشن است اما نوع‌دهی پویاست.',
    'Switch typing to Inferred or turn null safety off.',
    'نوع‌دهی را استنتاجی کن یا ایمنی تهی را خاموش کن.',
    'Checking for empty values needs a type checker to help. Turn the checker on.',
    'بررسی مقدار خالی به کمک بررسی‌کنندهٔ نوع نیاز دارد. آن را روشن کن.',
  ),
  W1006: help(
    'Reusable types work better with checking',
    'نوع‌های قابل‌استفاده با بررسی بهتر کار می‌کنند',
    'Generics are on while typing is dynamic.',
    'جنریک‌ها روشن‌اند اما نوع‌دهی پویاست.',
    'Switch typing to Inferred or turn generics off.',
    'نوع‌دهی را استنتاجی کن یا جنریک‌ها را خاموش کن.',
    'Reusable type helpers need a type checker to do their job.',
    'کمک‌کننده‌های نوعی به یک بررسی‌کنندهٔ نوع نیاز دارند.',
  ),
  W1007: help(
    'A word hides a built-in logic word',
    'یک واژه واژهٔ منطقی داخلی را پنهان می‌کند',
    '“and”, “or” and “not” are already used when Logic is on.',
    'وقتی منطق روشن است، and، or و not از قبل استفاده شده‌اند.',
    'Choose another word or turn Logic off.',
    'واژهٔ دیگری انتخاب کن یا منطق را خاموش کن.',
    'The word you picked is also a special joining word. Pick a different name.',
    'واژه‌ای که انتخاب کردی واژهٔ اتصال ویژه هم هست. اسم دیگری انتخاب کن.',
  ),
  E5001: help(
    'A symbol does not belong here',
    'یک نماد اینجا جا ندارد',
    'The code reader found a character it does not know.',
    'کدخوان نویسه‌ای دید که نمی‌شناسد.',
    'Remove the extra symbol or check the spelling.',
    'نماد اضافه را بردار یا املا را بررسی کن.',
    'There is a strange mark in your code. Take it out and the reader will understand.',
    'یک علامت عجیب در کدت هست. بردارش تا کدخوان بفهمد.',
  ),
  E5002: help(
    'A text string is not closed',
    'یک رشتهٔ متنی بسته نشده',
    'Text starts and ends with double quotes, and one quote is missing.',
    'متن با دو گیومه شروع و تمام می‌شود و یک گیومه کم است.',
    'Add the closing “"” at the end.',
    '«"» پایانی را در انتها اضافه کن.',
    'You opened a talking bubble but never closed it. Add the closing quote.',
    'یک حباب حرف باز کردی ولی نبستی. گیومهٔ پایانی را اضافه کن.',
  ),
  E5003: help(
    'The indentation does not line up',
    'تورفتگی هم‌تراز نیست',
    'The spaces at the start of this line do not match its block.',
    'فاصله‌های اول این خط با بلاکش هم‌خوانی ندارد.',
    'Use the same number of spaces as the matching block.',
    'از همان تعداد فاصلهٔ بلاک هم‌رده استفاده کن.',
    'The lines are like stairs. This step is not on a proper step height.',
    'خط‌ها مثل پله‌اند. این پله هم‌قد پله‌های دیگر نیست.',
  ),
  E5004: help(
    'This line starts in an unexpected way',
    'این خط به شکل غیرمنتظره‌ای شروع شده',
    'Every statement should start with one of your language words or a name assignment.',
    'هر جمله باید با یکی از واژه‌های زبانت یا مقداردهی به یک نام شروع شود.',
    'Start the line with a statement word, or check for a typo.',
    'خط را با واژهٔ جمله شروع کن یا املای آن را بررسی کن.',
    'The reader was ready for a command, but found something else. Try starting with a word like print.',
    'کدخوان منتظر یک دستور بود اما چیز دیگری دید. با واژه‌ای مثل چاپ شروع کن.',
  ),
  E5005: help(
    'Something is missing to close or separate',
    'چیزی برای بستن یا جدا کردن کم است',
    'The code needs a bracket, quote, colon or line break here.',
    'کد اینجا به پرانتز، گیومه، دو نقطه یا خط جدید نیاز دارد.',
    'Use the suggested fix or add the missing symbol.',
    'از اصلاح پیشنهادی استفاده کن یا نماد کم‌شده را اضافه کن.',
    'A pair of brackets lost its partner. The fix button brings them together again.',
    'یک جفت پرانتز جفتش را گم کرده. دکمهٔ اصلاح دوباره جفتشان می‌کند.',
  ),
  E5006: help(
    'This feature is switched off',
    'این قابلیت خاموش است',
    'The language design has this feature turned off.',
    'در طراحی زبان این قابلیت خاموش است.',
    'Turn the feature on in Shape your language or remove this usage.',
    'قابلیت را در «به زبانت شکل بده» روشن کن یا این بخش را بردار.',
    'Your language does not know this trick yet because its switch is off.',
    'زبانت این ترفند را هنوز نمی‌داند چون کلیدش خاموش است.',
  ),
  E5007: help(
    'These symbols are switched off',
    'این نمادها خاموش‌اند',
    'This operator group is turned off in the language design.',
    'این گروه عملگر در طراحی زبان خاموش است.',
    'Turn the operator group on or rewrite the expression.',
    'گروه عملگر را روشن کن یا عبارت را تغییر بده.',
    'The language does not have this math or logic switch turned on.',
    'زبان کلید این ریاضی یا منطق را روشن نکرده است.',
  ),
  E5008: help(
    'A block is missing its start or end',
    'یک بلاک شروع یا پایانش را ندارد',
    'Braces { } or indentation must open and close every block.',
    'آکولادهای { } یا تورفتگی باید هر بلاک را باز و بسته کنند.',
    'Add the missing brace or indent the lines inside the block.',
    'آکولاد کم‌شده را اضافه کن یا خط‌های داخل بلاک را تورفته کن.',
    'A block is like a box. It needs an opening and a closing so we know what is inside.',
    'بلاک مثل یک جعبه است. به باز و بسته شدن نیاز دارد تا بدانیم داخلش چیست.',
  ),
  E5009: help(
    'A special word is being used as a name',
    'یک واژهٔ ویژه به‌عنوان نام استفاده شده',
    'Words like print or if already have a job and cannot be a variable name.',
    'واژه‌هایی مثل چاپ یا اگر کار خودشان را دارند و نمی‌توانند نام متغیر باشند.',
    'Choose a different name for it.',
    'برای آن نام دیگری انتخاب کن.',
    'That word already works as a command. Pick a new name for your box.',
    'این واژه از قبل یک دستور است. برای جعبه‌ات اسم تازه‌ای انتخاب کن.',
  ),
  E5011: help(
    'This number is too big to read',
    'این عدد برای خواندن خیلی بزرگ است',
    'The number is larger than the reader can store.',
    'عدد از آنچه کدخوان می‌تواند نگه دارد بزرگ‌تر است.',
    'Use a smaller number.',
    'عدد کوچک‌تری استفاده کن.',
    'This number is like a box too heavy to lift. Try a lighter one.',
    'این عدد مثل جعبه‌ای است که بلند کردنش سخت است. یک عدد سبک‌تر امتحان کن.',
  ),
  E5012: help(
    'This part is in the wrong place',
    'این بخش جای درستی نیست',
    'For example, return must be inside a function block.',
    'برای نمونه، برگرداندن باید داخل بلاک تابع باشد.',
    'Move it inside the right block or remove it.',
    'آن را داخل بلاک درست ببر یا بردار.',
    'A return ticket only works inside a helper. Put it in the right place.',
    'بلیت برگشت فقط داخل کمک‌کننده کار می‌کند. آن را جای درست بگذار.',
  ),
  E5013: help(
    'This part is nested too deeply',
    'این بخش بیش از حد تو در تو است',
    'There are too many brackets or blocks inside each other.',
    'پرانتزها یا بلاک‌های زیادی داخل هم قرار گرفته‌اند.',
    'Split it into smaller lines or simpler expressions.',
    'آن را به خط‌ها یا عبارت‌های ساده‌تر تقسیم کن.',
    'The boxes are inside boxes inside boxes too many times. Make it simpler.',
    'جعبه‌ها بیش از حد داخل هم هستند. ساده‌ترش کن.',
  ),
  E6000: help(
    'The program stopped unexpectedly',
    'برنامه به‌طور غیرمنتظره متوقف شد',
    'The sandbox could not finish running this step.',
    'جعبهٔ شنی نتوانست این مرحله را تمام کند.',
    'Check the program and try running again.',
    'برنامه را بررسی کن و دوباره اجرا کن.',
    'Something surprised the program. Your work is safe; press Run to try again.',
    'چیزی برنامه را غافلگیر کرد. کارت امن است؛ دوباره Run را بزن.',
  ),
  E6001: help(
    'A name was not introduced yet',
    'یک نام هنوز معرفی نشده',
    'The program used a box or helper that was never created.',
    'برنامه از جعبه یا کمک‌کننده‌ای استفاده کرد که ساخته نشده.',
    'Create it first with let, or fix the spelling.',
    'اول با let بسازش، یا املا را درست کن.',
    'You asked for a box before making it. Make the box first or fix its name.',
    'قبل از ساختن جعبه سراغش رفتی. اول جعبه را بساز یا اسمش را درست کن.',
  ),
  E6002: help(
    'These values do not fit together',
    'این مقدارها با هم جور نیستند',
    'The program tried an operation or comparison on values of different kinds.',
    'برنامه عملیات یا مقایسه‌ای روی مقدارهای مختلف انجام داد.',
    'Use matching kinds of values, or ask the app for an example.',
    'از مقدارهای هم‌جنس استفاده کن یا نمونه را ببین.',
    'You tried to add a word and a number. They are different kinds of things.',
    'خواستی یک واژه و یک عدد را جمع کنی. این‌ها دو جنس مختلف‌اند.',
  ),
  E6008: help(
    'The program took too many steps',
    'برنامه قدم‌های زیادی برداشت',
    'A loop or helper may keep repeating without stopping.',
    'شاید حلقه یا کمک‌کننده بدون توقف تکرار می‌شود.',
    'Check that the loop or helper eventually stops.',
    'بررسی کن حلقه یا کمک‌کننده بالاخره متوقف شود.',
    'The program kept walking in circles. Make sure the loop has a way to finish.',
    'برنامه دور خودش می‌چرخید. مطمئن شو حلقه راهی برای تمام شدن دارد.',
  ),
  E6010: help(
    'The program asked for permission',
    'برنامه اجازه خواست',
    'It wants to touch a file or the network outside the sandbox.',
    'می‌خواهد به فایل یا شبکه بیرون جعبهٔ شنی دست بزند.',
    'Allow it once only if you trust the program, or press Deny.',
    'فقط اگر به برنامه اعتماد داری یک‌بار اجازه بده، وگرنه نپذیر.',
    'The program knocked on a door. Nothing opens until you say yes.',
    'برنامه در زد. تا تو بله نگویی هیچ دری باز نمی‌شود.',
  ),
  E6011: help(
    'Files are only available in the Windows app',
    'فایل‌ها فقط در برنامهٔ ویندوز در دسترس‌اند',
    'The browser preview stays sandboxed and cannot open real files.',
    'پیش‌نمایش مرورگر در جعبهٔ شنی می‌ماند و فایل واقعی باز نمی‌کند.',
    'Open this project in the Windows desktop app.',
    'این پروژه را در برنامهٔ دسکتاپ ویندوز باز کن.',
    'The browser is a toy room; real drawers live in the Windows app.',
    'مرورگر یک اتاق بازی است؛ کشوهای واقعی در برنامهٔ ویندوز هستند.',
  ),
  E6020: help(
    'A helper group is switched off',
    'یک گروه کمک‌کننده خاموش است',
    'The program called a helper from a tool group that is off in this language.',
    'برنامه از کمک‌کننده‌ای استفاده کرد که گروهش در این زبان خاموش است.',
    'Turn the tool group on in Extra tools or remove the call.',
    'گروه ابزار را در ابزارهای اضافه روشن کن یا فراخوانی را بردار.',
    'You rang a bell that is disconnected. Flip its switch on first.',
    'زنگی را زدی که وصل نیست. اول کلیدش را روشن کن.',
  ),
  E7001: help(
    'A value needs its type written down',
    'یک مقدار باید نوعش نوشته شود',
    'Strict languages need “: type” after every new variable name.',
    'زبان‌های سخت‌گیر بعد از نام هر متغیر به «: نوع» نیاز دارند.',
    'Add the suggested type (or “: any”) with the fix button.',
    'با دکمهٔ اصلاح نوع پیشنهادی (یا «: any») را اضافه کن.',
    'This language likes labels on every box. Add a label saying what is inside.',
    'این زبان روی هر جعبه برچسب دوست دارد. برچسبی اضافه کن که بگوید داخلش چیست.',
  ),
  E7004: help(
    'A name was not introduced yet',
    'یک نام هنوز معرفی نشده',
    'The typed code used a variable that was not created.',
    'کد از متغیری استفاده کرد که ساخته نشده است.',
    'Create it first with let or fix the spelling.',
    'اول با let بسازش یا املا را درست کن.',
    'The type checker could not find this box. Make the box first.',
    'بررسی‌کنندهٔ نوع این جعبه را پیدا نکرد. اول جعبه را بساز.',
  ),
  E7008: help(
    'A value has the wrong type',
    'نوع یک مقدار درست نیست',
    'The box expects one kind of value, but got another.',
    'جعبه یک جنس مقدار می‌خواهد اما جنس دیگری گرفته.',
    'Change the value or the type so they match.',
    'مقدار یا نوع را طوری عوض کن که هم‌خوانی داشته باشند.',
    'You put a word in a box marked numbers. Put a number there or change the label.',
    'یک واژه در جعبه‌ای گذاشتی که رویش نوشته اعداد. عدد بگذار یا برچسب را عوض کن.',
  ),
  E7010: help(
    'An empty value is not allowed here',
    'مقدار خالی اینجا مجاز نیست',
    'The value is null, but the type was not marked as nullable.',
    'مقدار null است اما نوعش به‌عنوان nullable علامت نخورده.',
    'Use the fix button to make the type nullable with “?”.',
    'دکمهٔ اصلاح را بزن تا نوع با «?» nullable شود.',
    'You put “nothing” in a box that said it always has something. Allow empty with a question mark.',
    'چیزی در جعبه‌ای گذاشتی که همیشه باید پر باشد. با علامت سؤال اجازهٔ خالی بودن بده.',
  ),
  E1105: help(
    'This helper is still needed by another one',
    'یک کمک‌کنندهٔ دیگر هنوز به این نیاز دارد',
    'Another installed package depends on this package.',
    'بستهٔ نصب‌شدهٔ دیگری به این بسته وابسته است.',
    'Remove the dependent package first.',
    'اول بستهٔ وابسته را حذف کن.',
    'One helper is borrowing from another. Return the borrowed one first.',
    'یک کمک‌کننده از دیگری قرض گرفته. اول قرض را پس بده.',
  ),
  W1101: help(
    'This helper can touch files or the network',
    'این کمک‌کننده می‌تواند به فایل یا شبکه دست بزند',
    'Its source contains file or network calls, so it needs your review.',
    'کدش فراخوانی فایل یا شبکه دارد و به بررسی تو نیاز دارد.',
    'Read it, tick the review box, then install.',
    'بخوانش، کادر بررسی را علامت بزن، بعد نصب کن.',
    'This toy has a key to the drawer. Look at it first before letting it in.',
    'این اسباب‌بازی کلید کشو را دارد. اول نگاهش کن بعد راهش بده.',
  ),
  E2101: help(
    'This file is not a template',
    'این فایل یک قالب نیست',
    'The chosen file is not valid JSON from Syntaxia Studio.',
    'فایل انتخاب‌شده JSON معتبر از سینتاکسیا استودیو نیست.',
    'Choose a file saved with “Save template file”.',
    'فایلی را انتخاب کن که با «ذخیرهٔ فایل قالب» ذخیره شده است.',
    'This is not a language recipe card. Pick the right file.',
    'این کارت دستور زبان نیست. فایل درست را انتخاب کن.',
  ),
  E2102: help(
    'This template needs a small fix first',
    'این قالب اول به یک اصلاح کوچک نیاز دارد',
    'The imported language has a design error.',
    'زبان واردشده یک خطای طراحی دارد.',
    'Open the file in an editor or export a fresh template.',
    'فایل را در ویرایشگر باز کن یا قالب تازه‌ای خروجی بگیر.',
    'This recipe card has a missing ingredient. Fix it before opening.',
    'این کارت دستور یک ماده کم دارد. قبل از باز کردن درستش کن.',
  ),
  W3001: help(
    'One saved copy could not be opened',
    'یک نسخهٔ ذخیره‌شده باز نشد',
    'A saved file was damaged, so the app looked for another copy.',
    'یک فایل ذخیره‌شده خراب بود، پس برنامه نسخهٔ دیگری را بررسی کرد.',
    'Nothing is lost — your newest safe copy is open.',
    'چیزی از دست نرفته — جدیدترین نسخهٔ سالم باز است.',
    'One page was torn, so we found another page of your book.',
    'یک صفحه پاره بود، پس صفحهٔ دیگری از کتابت را پیدا کردیم.',
  ),
  W3002: help(
    'Your latest draft was restored',
    'آخرین پیش‌نویس تو بازیابی شد',
    'A crash or interrupted save left a newer automatic draft.',
    'بستن ناگهانی یا ذخیرهٔ نیمه‌کاره پیش‌نویس جدیدتری باقی گذاشته بود.',
    'Keep editing — your work is saved from now on.',
    'به ویرایش ادامه بده — از این به بعد کارت ذخیره می‌شود.',
    'Your last drawing was still on the easel, so we saved it for you.',
    'آخرین نقاشی‌ات هنوز روی سه‌پایه بود، پس برایت نگهش داشتیم.',
  ),
  E6025: help(
    'A date or number needs a normal value',
    'تاریخ یا عدد به مقدار معمولی نیاز دارد',
    'The date or number is outside the range this helper accepts.',
    'تاریخ یا عدد بیرون از بازه‌ای است که این کمک‌کننده می‌پذیرد.',
    'Use an ordinary date and time value.',
    'از یک مقدار تاریخ و زمان معمولی استفاده کنید.',
    'The calendar or clock got a day that does not exist. Try a real date.',
    'تقویم یا ساعت روزی را گرفت که وجود ندارد. یک تاریخ واقعی امتحان کنید.',
  ),
  E6026: help(
    'The program stopped on purpose',
    'برنامه عمداً متوقف شد',
    'A check or stop block found a problem and ended the program with your message.',
    'یک بررسی یا بلاک توقف مشکلی دید و برنامه را با پیام شما تمام کرد.',
    'Read your message, fix the value, then run again.',
    'پیام خود را بخوانید، مقدار را درست کنید و دوباره اجرا کنید.',
    'You asked the program to stop and tell you something. That is a useful alarm bell.',
    'از برنامه خواستی متوقف شود و چیزی به تو بگوید. این یک زنگ هشدار مفید است.',
  ),
};

const FAMILY_HELP: Record<string, ErrorHelp> = {
  E1: help(
    'A language word or type needs a small fix',
    'یک واژه یا نوع زبان به اصلاح کوچک نیاز دارد',
    'The language design has a small conflict.',
    'طراحی زبان یک ناسازگاری کوچک دارد.',
    'Read the message and press the fix button when offered.',
    'پیام را بخوان و اگر دکمهٔ اصلاح بود بزن.',
    'Two parts of your language are bumping into each other. The message says which.',
    'دو بخش از زبانت به هم خورده‌اند. پیام می‌گوید کدام.',
  ),
  E2: help(
    'This project file needs a small fix',
    'این فایل پروژه به اصلاح کوچک نیاز دارد',
    'The file is missing a field or has an unexpected value.',
    'فایل یک بخش کم دارد یا مقدار غیرمنتظره‌ای دارد.',
    'Your file was not changed. Use a backup or start a new language.',
    'فایل تو تغییر نکرد. از پشتیبان استفاده کن یا زبان جدید شروع کن.',
    'The file is like a puzzle with a missing piece. We kept it safe.',
    'فایل مثل پازلی با یک قطعهٔ گم‌شده است. آن را امن نگه داشتیم.',
  ),
  E3: help(
    'Saving needs a moment',
    'ذخیره کردن به کمی وقت نیاز دارد',
    'The app could not write the project file just now.',
    'برنامه همین حالا نتوانست فایل پروژه را بنویسد.',
    'Your work is still open. Free some space and press Try again.',
    'کارت هنوز باز است. کمی فضا خالی کن و «تلاش دوباره» را بزن.',
    'The notebook could not be written in for a second. Nothing fell out.',
    'دفتر برای یک لحظه قابل نوشتن نبود. چیزی از آن نریخت.',
  ),
  E4: help(
    'That starter language was not found',
    'آن زبان شروع پیدا نشد',
    'The requested starter is not in this build.',
    'شروع‌کنندهٔ درخواستی در این نسخه نیست.',
    'Pick one of the built-in starters.',
    'یکی از شروع‌کننده‌های داخلی را انتخاب کن.',
    'We looked for that recipe card and it was not in the box. Pick another.',
    'دنبال آن کارت دستور گشتیم و در جعبه نبود. یکی دیگر انتخاب کن.',
  ),
  E5: help(
    'The code needs a small change',
    'کد به یک تغییر کوچک نیاز دارد',
    'The code reader could not understand part of the program.',
    'کدخوان بخشی از برنامه را نفهمید.',
    'Read the hint and try the fix button when offered.',
    'راهنما را بخوان و اگر دکمهٔ اصلاح بود بزن.',
    'The code reader paused at one spot. The message shows where.',
    'کدخوان یک جا توقف کرد. پیام نشان می‌دهد کجا.',
  ),
  E6: help(
    'The program stopped for a moment',
    'برنامه برای لحظه‌ای متوقف شد',
    'Something in the program could not continue.',
    'چیزی در برنامه نتوانست ادامه دهد.',
    'Read the hint, fix the program and press Run again.',
    'راهنما را بخوان، برنامه را درست کن و دوباره Run را بزن.',
    'The program got stuck on a step. Your work is safe.',
    'برنامه در یک مرحله گیر کرد. کارت امن است.',
  ),
  E7: help(
    'A value has the wrong type',
    'نوع یک مقدار درست نیست',
    'The type checker found a mismatch before running.',
    'بررسی‌کنندهٔ نوع قبل از اجرا یک ناهم‌خوانی پیدا کرد.',
    'Change the value or the type; the example shows a correct line.',
    'مقدار یا نوع را عوض کن؛ نمونه یک خط درست نشان می‌دهد.',
    'A box wants a certain kind of thing and got another kind.',
    'یک جعبه یک جنس چیز می‌خواهد و جنس دیگری گرفته.',
  ),
  E8: help(
    'Building the app needs a small change',
    'ساختن برنامه به یک تغییر کوچک نیاز دارد',
    'The code cannot be turned into a native or web app as written.',
    'این کد به‌صورت نوشته‌شده به برنامهٔ بومی یا وب تبدیل نمی‌شود.',
    'Read the hint and adjust the program or language feature.',
    'راهنما را بخوان و برنامه یا قابلیت زبان را تنظیم کن.',
    'The builder needs a slightly different shape of code. The message says which.',
    'سازنده شکل کمی متفاوتی از کد می‌خواهد. پیام می‌گوید چه چیزی.',
  ),
  E9: help(
    'This tool needs the Windows app',
    'این ابزار به برنامهٔ ویندوز نیاز دارد',
    'This export or gallery action runs only in the desktop app.',
    'این خروجی یا کار گالری فقط در برنامهٔ دسکتاپ اجرا می‌شود.',
    'Open Syntaxia Studio on Windows to use it.',
    'برای استفاده، سینتاکسیا استودیو را در ویندوز باز کن.',
    'This workshop tool lives in the Windows app, not the browser preview.',
    'این ابزار کارگاه در برنامهٔ ویندوز است، نه پیش‌نمایش مرورگر.',
  ),
  W1: help(
    'A friendly tip',
    'یک نکتهٔ دوستانه',
    'This is advice, not a problem — everything still saves and runs.',
    'این یک توصیه است، نه مشکل — همه‌چیز ذخیره و اجرا می‌شود.',
    'Read it and decide if you want to try the suggestion.',
    'بخوانش و تصمیم بگیر آیا می‌خواهی پیشنهاد را امتحان کنی.',
    'Just a little tip from a helper. You can ignore it.',
    'فقط یک نکتهٔ کوچک از یک کمک‌کننده. می‌توانی نادیده بگیری.',
  ),
  W3: help(
    'A saved copy needed care',
    'یک نسخهٔ ذخیره‌شده به مراقبت نیاز داشت',
    'One saved copy could not be used, so a safe copy was chosen.',
    'یک نسخهٔ ذخیره‌شده قابل استفاده نبود، پس نسخهٔ سالم انتخاب شد.',
    'Nothing is lost — keep working.',
    'چیزی از دست نرفته — به کار ادامه بده.',
    'One page was damaged, so we used another safe page.',
    'یک صفحه خراب بود، پس از صفحهٔ سالم دیگری استفاده کردیم.',
  ),
  E0: help(
    'Something unexpected happened',
    'یک اتفاق غیرمنتظره افتاد',
    'The app met an unexpected situation.',
    'برنامه با وضعیت غیرمنتظره‌ای روبه‌رو شد.',
    'Your work is still open. Try again in a moment.',
    'کارت هنوز باز است. کمی بعد دوباره تلاش کن.',
    'Something surprised the app. Your work was not thrown away.',
    'چیزی برنامه را غافلگیر کرد. کارت دور انداخته نشد.',
  ),
};

const STACK_TRACE_PATTERNS = [
  /\bat\s+[\w$.<>]+\s*\([^)]*:\d+:\d+\)/,
  /\bError:\s+.*\n\s+at\s+/,
  /stack backtrace/i,
  /panicked at/,
  /panicked at .*src[\\/]/i,
  /thread '.*' panicked/,
];

export function looksLikeStackTrace(text: string): boolean {
  return STACK_TRACE_PATTERNS.some((pattern) => pattern.test(text));
}

/** Strips anything that looks like a raw stack trace before text reaches the UI. */
export function safeUserText(text: string, fallback: string): string {
  return looksLikeStackTrace(text) ? fallback : text;
}

export function helpForCode(code: string): ErrorHelp {
  if (ERROR_HELP[code]) return ERROR_HELP[code];
  const family = code.slice(0, 2);
  if (FAMILY_HELP[family]) return FAMILY_HELP[family];
  return FAMILY_HELP.E0 as ErrorHelp;
}

export function friendlyTitle(code: string, lang: 'en' | 'fa'): string {
  return helpForCode(code).title[lang];
}

export function explainLikeFive(code: string, lang: 'en' | 'fa'): string {
  return helpForCode(code).five[lang];
}

export function plainFixAdvice(code: string, lang: 'en' | 'fa'): string {
  return helpForCode(code).fix[lang];
}


export type ErrorArea =
  | 'language'
  | 'project'
  | 'storage'
  | 'starter'
  | 'code'
  | 'runtime'
  | 'types'
  | 'build'
  | 'tools'
  | 'general';

export interface CatalogEntry {
  code: string;
  area: ErrorArea;
  title: LocalizedText;
  cause: LocalizedText;
  fix: LocalizedText;
  eli5: LocalizedText;
}

function areaForCode(code: string): ErrorArea {
  if (code.startsWith('W3')) return 'storage';
  if (code.startsWith('W1')) return 'language';
  const family = code.slice(0, 2);
  switch (family) {
    case 'E1':
      return 'language';
    case 'E2':
      return 'project';
    case 'E3':
      return 'storage';
    case 'E4':
      return 'starter';
    case 'E5':
      return 'code';
    case 'E6':
      return 'runtime';
    case 'E7':
      return 'types';
    case 'E8':
      return 'build';
    case 'E9':
      return 'tools';
    default:
      return 'general';
  }
}

const AREA_LABELS: Record<ErrorArea, LocalizedText> = {
  language: text('Language design', 'طراحی زبان'),
  project: text('Project file', 'فایل پروژه'),
  storage: text('Saving', 'ذخیره‌سازی'),
  starter: text('Starter language', 'زبان شروع'),
  code: text('Code reader', 'کدخوان'),
  runtime: text('Running the program', 'اجرای برنامه'),
  types: text('Type checking', 'بررسی نوع'),
  build: text('Building the app', 'ساختن برنامه'),
  tools: text('Extra tools', 'ابزارهای اضافه'),
  general: text('General', 'عمومی'),
};

export function errorAreaLabel(area: ErrorArea): LocalizedText {
  return AREA_LABELS[area] ?? AREA_LABELS.general;
}

/** Full catalog entry for a diagnostic code (falls back to its family). */
export function catalogEntry(code: string): CatalogEntry {
  const base = ERROR_HELP[code] ?? FAMILY_HELP[code.slice(0, 2)] ?? FAMILY_HELP.E0;
  const entry = base as ErrorHelp;
  return {
    code,
    area: areaForCode(code),
    title: entry.title,
    cause: entry.why,
    fix: entry.fix,
    eli5: entry.five,
  };
}
