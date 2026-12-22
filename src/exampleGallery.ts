import type { LocalizedText } from './bridge/types';

export interface ExampleEntry {
  id: string;
  title: LocalizedText;
  description: LocalizedText;
  templateId: string;
  source: string;
}

const text = (en: string, fa: string): LocalizedText => ({ en, fa });

/** One-click runnable mini-programs across starter languages for remixing. */
export const EXAMPLE_GALLERY: ExampleEntry[] = [
  {
    id: 'salam-hello',
    title: text('Salam hello', 'سلام دنیا با سلام'),
    description: text('Say hello in Persian.', 'با کلمات فارسی سلام کن.'),
    templateId: 'salam',
    source: 'چاپ("سلام دنیا")\n',
  },
  {
    id: 'salam-loop',
    title: text('Count in Persian', 'شمارش فارسی'),
    description: text('A tiny loop that counts to three.', 'حلقهٔ کوچکی که تا سه می‌شمارد.'),
    templateId: 'salam',
    source: 'بگذار شمارنده = 1\nتا شمارنده <= 3\n  چاپ(شمارنده)\n  شمارنده = شمارنده + 1\n',
  },
  {
    id: 'pixel-greeting',
    title: text('Pixel greeting', 'سلام پیکسلی'),
    description: text('Draw a friendly message.', 'یک پیام دوستانه بکش.'),
    templateId: 'pixel',
    source: 'draw("Hello, game!")\n',
  },
  {
    id: 'pixel-lists',
    title: text('Sort a score list', 'مرتب‌کردن فهرست امتیازها'),
    description: text('Use the lists pack to sort scores and roll a dice.', 'با بستهٔ فهرست‌ها امتیازها را مرتب کن و تاس بینداز.'),
    templateId: 'pixel',
    source: 'draw(sort([9, 2, 5]))\ndraw(randomInt(7, 1, 6))\n',
  },
  {
    id: 'bolt-math',
    title: text('Bolt math', 'ریاضی بولت'),
    description: text('Calculate a total in one line.', 'یک جمع را در یک خط حساب کن.'),
    templateId: 'bolt',
    source: 'say(2 + 3 * 4)\n',
  },
  {
    id: 'bolt-if',
    title: text('Bolt decision', 'تصمیم بولت'),
    description: text('Choose between two messages.', 'بین دو پیام انتخاب کن.'),
    templateId: 'bolt',
    source: 'say("ready")\nif 2 < 3\n  say("yes")\notherwise\n  say("no")\n',
  },
  {
    id: 'dataflow-table',
    title: text('DataFlow table check', 'بررسی جدول دیتافلو'),
    description: text('Count rows in a small list.', 'ردیف‌های یک فهرست کوچک را بشمار.'),
    templateId: 'dataflow',
    source: 'show(len([1, 2, 3]))\n',
  },
  {
    id: 'webby-page',
    title: text('Webby page note', 'یادداشت صفحهٔ وب'),
    description: text('A tiny print in a brace-style language.', 'چاپ کوچکی در زبانی با آکولاد.'),
    templateId: 'webby',
    source: 'print("Hello, web!")\n',
  },
  {
    id: 'calc-clamp',
    title: text('Calc clamp', 'محدودهٔ ماشین‌حساب'),
    description: text('Keep a number inside a range.', 'عددی را داخل یک بازه نگه دار.'),
    templateId: 'calc',
    source: 'show(clamp(15, 0, 10))\n',
  },
  {
    id: 'chatty-hello',
    title: text('Chatty greeting', 'سلام چتی'),
    description: text('A chatty bot says hi.', 'یک ربات چتی سلام می‌کند.'),
    templateId: 'chatty',
    source: 'say("Hi there!")\n',
  },
  {
    id: 'quest-ready',
    title: text('Quest ready', 'آمادهٔ ماجراجویی'),
    description: text('A game script announces it is ready.', 'اسکریپت بازی اعلام می‌کند آماده است.'),
    templateId: 'quest',
    source: 'show("Ready for adventure")\n',
  },
  {
    id: 'parsi-hello',
    title: text('Parsi hello', 'سلام پارسی'),
    description: text('A Persian-keyword language says hello.', 'زبانی با کلیدواژه‌های فارسی سلام می‌کند.'),
    templateId: 'parsi',
    source: 'بگو("سلام")\n',
  },
  {
    id: 'kiddo-first',
    title: text('Kiddo first program', 'اولین برنامهٔ کوچولو'),
    description: text('The gentlest first program.', 'ساده‌ترین اولین برنامه.'),
    templateId: 'kiddo',
    source: 'say("Hello friend")\n',
  },
  {
    id: 'core-typed',
    title: text('Core typed sum', 'جمع نوع‌دار هسته'),
    description: text('A strict language with a written type.', 'زبانی سخت‌گیر با نوع نوشته‌شده.'),
    templateId: 'core',
    source: 'let total: number = 1 + 2\nprint(total)\n',
  },
];
