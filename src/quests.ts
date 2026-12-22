import type { LocalizedText, ProjectFile } from './bridge/types';
import {
  parseBlockList,
  serializeBlocks,
  tidyBlocks,
  type BlockKind,
  type BlockNode,
} from './blocks';
import { runProgramLocal } from './interpreter';

export type QuestTarget = 'blocks' | 'source' | 'playground' | 'identity' | 'checks' | 'docs';

export type QuestCheck =
  | {
      kind: 'block';
      blockKind: BlockKind;
      count?: number;
      insideKind?: BlockKind;
      commentNeeded?: boolean;
    }
  | { kind: 'sourceIncludes'; text: string }
  | {
      kind: 'runsOk';
      outputNotEmpty?: boolean;
      outputIncludes?: string;
    }
  | { kind: 'tidy'; minBlocks: number };

export interface QuestStep {
  id: string;
  title: LocalizedText;
  instruction: LocalizedText;
  hints: LocalizedText[];
  target: QuestTarget;
  check: QuestCheck;
}

export interface Quest {
  id: string;
  title: LocalizedText;
  summary: LocalizedText;
  glyph: string;
  templateId: string;
  minutes: number;
  steps: QuestStep[];
}

const text = (en: string, fa: string): LocalizedText => ({ en, fa });

function step(
  id: string,
  titleEn: string,
  titleFa: string,
  instructionEn: string,
  instructionFa: string,
  hints: Array<[string, string]>,
  target: QuestTarget,
  check: QuestCheck,
): QuestStep {
  const localizedHints = hints.map(([en, fa]) => text(en, fa));
  if (localizedHints.length < 2) {
    localizedHints.push(
      text(
        'If it still feels stuck, press “Skip quest” and come back later — nothing is lost.',
        'اگر هنوز گیر کردی، «رد کردن مأموریت» را بزن و بعداً برگرد — چیزی از دست نمی‌رود.',
      ),
    );
  }
  return {
    id,
    title: text(titleEn, titleFa),
    instruction: text(instructionEn, instructionFa),
    hints: localizedHints,
    target,
    check,
  };
}

export const QUESTS: Quest[] = [
  {
    id: 'first-words',
    title: text('First words', 'اولین حرف‌ها'),
    summary: text('Make your language say hello with one block.', 'با یک بلاک کاری کن زبانت سلام کند.'),
    glyph: '👋',
    templateId: 'salam',
    minutes: 3,
    steps: [
      step(
        'add-print',
        'Add a Show block',
        'یک بلاک نمایش اضافه کن',
        'Open the Block workshop and add “Show something”.',
        'کارگاه بلاک‌ها را باز کن و «نشان دادن چیزی» را اضافه کن.',
        [
          ['Find the Block workshop card below the language form.', 'کارت کارگاه بلاک‌ها را پایین فرم زبان پیدا کن.'],
          ['Press the button that says “Show something”.', 'دکمه‌ای را بزن که رویش «نشان دادن چیزی» نوشته شده.'],
        ],
        'blocks',
        { kind: 'block', blockKind: 'print' },
      ),
      step(
        'run-hello',
        'Run your program',
        'برنامه‌ات را اجرا کن',
        'Scroll to Try it and press “Run program”.',
        'به «امتحانش کن» برو و «اجرای برنامه» را بزن.',
        [
          ['The Run button is in the Try it card.', 'دکمهٔ اجرا در کارت «امتحانش کن» است.'],
          ['Use the quest shortcut “Go to Try it” if you do not see it.', 'اگر آن را نمی‌بینی از دکمهٔ «رفتن به امتحانش کن» استفاده کن.'],
        ],
        'playground',
        { kind: 'runsOk', outputNotEmpty: true },
      ),
    ],
  },
  {
    id: 'remember-value',
    title: text('Remember a value', 'به خاطر سپردن یک مقدار'),
    summary: text('Store a number in a box, then show it.', 'عددی را در جعبه‌ای نگه دار و بعد نشانش بده.'),
    glyph: '📦',
    templateId: 'salam',
    minutes: 4,
    steps: [
      step(
        'add-let',
        'Add a Remember block',
        'یک بلاک به خاطر سپردن اضافه کن',
        'Add “Remember a value” in the Block workshop.',
        'در کارگاه بلاک‌ها «به خاطر سپردن یک مقدار» را اضافه کن.',
        [['It is the block with a little box and a name.', 'بلاکی است که یک جعبه و نام دارد.']],
        'blocks',
        { kind: 'block', blockKind: 'let' },
      ),
      step(
        'add-show',
        'Show the box',
        'جعبه را نشان بده',
        'Add a “Show something” block and type the box name in its Value box.',
        'یک بلاک «نشان دادن چیزی» اضافه کن و نام جعبه را در جای مقدارش بنویس.',
        [
          ['The box is called x by default.', 'نام پیش‌فرض جعبه x است.'],
          ['Type x (without quotes) in the Value field.', 'در جای مقدار، x را بدون کوتیشن بنویس.'],
        ],
        'blocks',
        { kind: 'block', blockKind: 'print', count: 1, insideKind: undefined },
      ),
      step(
        'run-value',
        'Run it',
        'اجرایش کن',
        'Press “Run program” and check that a value appears in Output.',
        '«اجرای برنامه» را بزن و ببین در خروجی مقداری دیده می‌شود یا نه.',
        [['Press the gold Run program button in Try it.', 'دکمهٔ طلایی اجرای برنامه را در امتحانش کن بزن.']],
        'playground',
        { kind: 'runsOk', outputNotEmpty: true },
      ),
    ],
  },
  {
    id: 'choose-path',
    title: text('Choose a path', 'انتخاب یک مسیر'),
    summary: text('Use an If block to show something only when a condition is true.', 'با بلاک اگر چیزی را فقط وقتی شرط درست است نشان بده.'),
    glyph: '🔀',
    templateId: 'salam',
    minutes: 5,
    steps: [
      step(
        'add-if',
        'Add an If block',
        'یک بلاک اگر اضافه کن',
        'Add “If something is true” to the Block workshop.',
        'در کارگاه بلاک‌ها «اگر چیزی درست بود» را اضافه کن.',
        [['It has a space inside for other blocks.', 'داخلش برای بلاک‌های دیگر جا دارد.']],
        'blocks',
        { kind: 'block', blockKind: 'if' },
      ),
      step(
        'inside-if',
        'Put a Show inside it',
        'یک نمایش داخلش بگذار',
        'Add a “Show something” block inside the If block using “+ Add inside”.',
        'با «+ افزودن داخل» یک بلاک «نشان دادن چیزی» داخل بلاک اگر بگذار.',
        [
          ['Press “+ Add a block inside If something is true”.', 'دکمهٔ «+ افزودن بلاک داخل اگر چیزی درست بود» را بزن.'],
          ['Then press “Show something” in the palette.', 'بعد در جعبه‌ابزار «نشان دادن چیزی» را بزن.'],
        ],
        'blocks',
        { kind: 'block', blockKind: 'print', insideKind: 'if' },
      ),
      step(
        'run-if',
        'Run your choice',
        'انتخابت را اجرا کن',
        'Press “Run program”. You can change the condition to 1 < 2 and run again.',
        '«اجرای برنامه» را بزن. می‌توانی شرط را به 1 < 2 تغییر بدهی و دوباره اجرا کنی.',
        [['The condition box sits in the If block.', 'جای شرط در بلاک اگر است.']],
        'playground',
        { kind: 'runsOk' },
      ),
    ],
  },
  {
    id: 'repeat-it',
    title: text('Repeat it', 'تکرارش کن'),
    summary: text('Build a loop that can do something many times.', 'حلقه‌ای بساز که بتواند کاری را چند بار انجام دهد.'),
    glyph: '🔁',
    templateId: 'salam',
    minutes: 5,
    steps: [
      step(
        'add-while',
        'Add a Repeat block',
        'یک بلاک تکرار اضافه کن',
        'Add “Repeat while true” in the Block workshop.',
        'در کارگاه بلاک‌ها «تا وقتی درست است تکرار کن» را اضافه کن.',
        [['It is the looping block with space inside.', 'بلاک حلقه است و داخلش جا دارد.']],
        'blocks',
        { kind: 'block', blockKind: 'while' },
      ),
      step(
        'inside-while',
        'Put a Show inside the loop',
        'یک نمایش داخل حلقه بگذار',
        'Add “Show something” inside the Repeat block.',
        'یک بلاک «نشان دادن چیزی» داخل بلاک تکرار بگذار.',
        [
          ['Use the “+ Add inside” button on the Repeat block.', 'دکمهٔ «+ افزودن داخل» روی بلاک تکرار را بزن.'],
          ['Then choose “Show something”.', 'بعد «نشان دادن چیزی» را انتخاب کن.'],
        ],
        'blocks',
        { kind: 'block', blockKind: 'print', insideKind: 'while' },
      ),
      step(
        'run-loop',
        'Run safely',
        'با خیال راحت اجرا کن',
        'Run the program. The default condition is false so the loop stops immediately.',
        'برنامه را اجرا کن. شرط پیش‌فرض نادرست است پس حلقه بی‌درنگ تمام می‌شود.',
        [['Try changing the condition to 1 < 2 only after adding a line that changes it.', 'فقط بعد از اضافه کردن خطی که شرط را عوض کند، شرط را به 1 < 2 تغییر بده.']],
        'playground',
        { kind: 'runsOk' },
      ),
    ],
  },
  {
    id: 'make-helper',
    title: text('Make a helper', 'یک کمک‌کننده بساز'),
    summary: text('Create a reusable helper that gives a value back.', 'کمک‌کننده‌ای قابل‌استفاده بساز که مقداری پس بدهد.'),
    glyph: '🛠',
    templateId: 'salam',
    minutes: 6,
    steps: [
      step(
        'add-function',
        'Add a Make a helper block',
        'یک بلاک ساختن کمک‌کننده اضافه کن',
        'Add “Make a helper” in the Block workshop.',
        'در کارگاه بلاک‌ها «ساختن کمک‌کننده» را اضافه کن.',
        [['It is the function block with a name and parentheses.', 'بلاک تابع است که یک نام و پرانتز دارد.']],
        'blocks',
        { kind: 'block', blockKind: 'function' },
      ),
      step(
        'add-return',
        'Give a value back',
        'یک مقدار پس بده',
        'Put a “Give a value back” block inside the helper.',
        'یک بلاک «پس دادن یک مقدار» داخل کمک‌کننده بگذار.',
        [
          ['Use “+ Add inside” on the helper block.', 'دکمهٔ «+ افزودن داخل» روی بلاک کمک‌کننده را بزن.'],
          ['Then choose “Give a value back”.', 'بعد «پس دادن یک مقدار» را انتخاب کن.'],
        ],
        'blocks',
        { kind: 'block', blockKind: 'return', insideKind: 'function' },
      ),
      step(
        'run-helper',
        'Check it',
        'بررسی‌اش کن',
        'Run the program to make sure the helper is valid.',
        'برنامه را اجرا کن تا مطمئن شوی کمک‌کننده درست است.',
        [['Even an unused helper must have valid code.', 'حتی کمک‌کنندهٔ استفاده‌نشده هم باید کد درستی داشته باشد.']],
        'playground',
        { kind: 'runsOk' },
      ),
    ],
  },
  {
    id: 'leave-note',
    title: text('Leave a note', 'یادداشتی بگذار'),
    summary: text('Write a note for future you that does not run.', 'یادداشتی برای آیندهٔ خودت بنویس که اجرا نمی‌شود.'),
    glyph: '📝',
    templateId: 'salam',
    minutes: 3,
    steps: [
      step(
        'add-comment',
        'Add a note block',
        'یک بلاک یادداشت اضافه کن',
        'Add “Write a note” in the Block workshop and type your own words.',
        'در کارگاه بلاک‌ها «نوشتن یادداشت» را اضافه کن و جملهٔ خودت را بنویس.',
        [
          ['Notes are quiet and never run.', 'یادداشت‌ها آرام‌اند و هرگز اجرا نمی‌شوند.'],
          ['Write something like “My first language”.', 'چیزی مثل «اولین زبان من» بنویس.'],
        ],
        'blocks',
        { kind: 'block', blockKind: 'comment', commentNeeded: true },
      ),
      step(
        'add-show-with-note',
        'Add a Show block too',
        'یک بلاک نمایش هم اضافه کن',
        'Add “Show something” so the program still shows a message while your note stays quiet.',
        'یک بلاک «نشان دادن چیزی» اضافه کن تا برنامه پیامی نشان بدهد و یادداشتت همچنان آرام بماند.',
        [['Notes do not show anything; Show does.', 'یادداشت چیزی نشان نمی‌دهد؛ نمایش نشان می‌دهد.']],
        'blocks',
        { kind: 'block', blockKind: 'print' },
      ),
    ],
  },
  {
    id: 'check-it',
    title: text('Check it!', 'بررسی‌اش کن!'),
    summary: text('Use a friendly check that stops the program when something is wrong.', 'از یک بررسی دوستانه استفاده کن که اگر چیزی غلط بود برنامه را متوقف کند.'),
    glyph: '✅',
    templateId: 'salam',
    minutes: 4,
    steps: [
      step(
        'add-assert',
        'Add a Check block',
        'یک بلاک بررسی اضافه کن',
        'Add “Check something” in the Block workshop.',
        'در کارگاه بلاک‌ها «بررسی یک شرط» را اضافه کن.',
        [['It keeps the program safe and explains problems.', 'برنامه را امن نگه می‌دارد و مشکل‌ها را توضیح می‌دهد.']],
        'blocks',
        { kind: 'block', blockKind: 'assert' },
      ),
      step(
        'run-check',
        'Run your check',
        'بررسی‌ات را اجرا کن',
        'Run the program. Your check passes because the default condition is true.',
        'برنامه را اجرا کن. چون شرط پیش‌فرض درست است، بررسی‌ات قبول می‌شود.',
        [['If you change the condition to something false, read the friendly message.', 'اگر شرط را نادرست کنی، پیام دوستانه را بخوان.']],
        'playground',
        { kind: 'runsOk' },
      ),
    ],
  },
  {
    id: 'lists-of-things',
    title: text('Lists of things', 'فهرستی از چیزها'),
    summary: text('Make a list, sort it, and show it.', 'فهرستی بساز، مرتبش کن و نشانش بده.'),
    glyph: '📋',
    templateId: 'salam',
    minutes: 6,
    steps: [
      step(
        'list-print',
        'Show a sorted list',
        'یک فهرست مرتب نشان بده',
        'Add a “Show something” block and set its Value to sort([3, 1, 2]).',
        'یک بلاک «نشان دادن چیزی» اضافه کن و مقدارش را sort([3, 1, 2]) بگذار.',
        [
          ['The Lists & maps pack adds sort().', 'بستهٔ فهرست‌ها و نگاشت‌ها sort() را اضافه می‌کند.'],
          ['Type sort([3, 1, 2]) exactly in the Value box.', 'دقیقاً sort([3, 1, 2]) را در جای مقدار بنویس.'],
        ],
        'blocks',
        { kind: 'sourceIncludes', text: 'sort(' },
      ),
      step(
        'list-run',
        'See the order',
        'ترتیب را ببین',
        'Run the program and look for [1, 2, 3] in Output.',
        'برنامه را اجرا کن و در خروجی دنبال [1, 2, 3] بگرد.',
        [['sort puts the smallest number first.', 'sort کوچک‌ترین عدد را اول می‌گذارد.']],
        'playground',
        { kind: 'runsOk', outputIncludes: '[1, 2, 3]' },
      ),
    ],
  },
  {
    id: 'tidy-up',
    title: text('Tidy up', 'مرتب کن'),
    summary: text('Build a few blocks, then let Tidy up put them in order.', 'چند بلاک بساز و بعد با مرتب‌سازی سر جایشان بگذار.'),
    glyph: '🧹',
    templateId: 'salam',
    minutes: 4,
    steps: [
      step(
        'three-blocks',
        'Add three different blocks',
        'سه بلاک مختلف اضافه کن',
        'Add at least three blocks, for example Show, Remember and If in any order.',
        'حداقل سه بلاک اضافه کن، مثلاً نمایش، به خاطر سپردن و اگر، به هر ترتیبی.',
        [
          ['You can add Remember first, then Show, then If.', 'می‌توانی اول به خاطر سپردن، بعد نمایش و بعد اگر را اضافه کنی.'],
          ['Blocks do not need to be in order yet.', 'بلاک‌ها لازم نیست الان مرتب باشند.'],
        ],
        'blocks',
        { kind: 'block', blockKind: 'if' },
      ),
      step(
        'press-tidy',
        'Press Tidy up',
        'مرتب‌سازی را بزن',
        'Press the “✧ Tidy up” button above the blocks.',
        'دکمهٔ «✧ مرتب‌سازی» بالای بلاک‌ها را بزن.',
        [
          ['Tidy up moves setup blocks first and returns/checks later.', 'مرتب‌سازی اول بلاک‌های آماده‌سازی و بعد برگرداندن و بررسی را می‌آورد.'],
        ],
        'blocks',
        { kind: 'tidy', minBlocks: 3 },
      ),
    ],
  },
  {
    id: 'text-tricks',
    title: text('Text tricks', 'ترفندهای متن'),
    summary: text('Change letters to uppercase with one helper.', 'با یک کمک‌کننده حروف را بزرگ کن.'),
    glyph: '🔤',
    templateId: 'salam',
    minutes: 4,
    steps: [
      step(
        'upper-print',
        'Show uppercase text',
        'متن بزرگ نشان بده',
        'Add a Show block and set Value to upper("hello").',
        'یک بلاک نمایش اضافه کن و مقدارش را upper("hello") بگذار.',
        [
          ['upper is part of the Strings pack.', 'upper بخشی از بستهٔ رشته‌های متنی است.'],
          ['Keep the quotes around hello.', 'کوتیشن‌ها را دور hello نگه دار.'],
        ],
        'blocks',
        { kind: 'sourceIncludes', text: 'upper(' },
      ),
      step(
        'upper-run',
        'Run it',
        'اجرایش کن',
        'Run the program and look for HELLO in Output.',
        'برنامه را اجرا کن و در خروجی دنبال HELLO بگرد.',
        [['Uppercase letters are capital letters like H E L L O.', 'حروف بزرگ مثل H E L L O هستند.']],
        'playground',
        { kind: 'runsOk', outputIncludes: 'HELLO' },
      ),
    ],
  },
  {
    id: 'lucky-roll',
    title: text('Lucky roll', 'تاس شانس'),
    summary: text('Use seeded random to roll a number from 1 to 6.', 'با عدد تصادفی دانه‌دار عددی از ۱ تا ۶ بیاور.'),
    glyph: '🎲',
    templateId: 'salam',
    minutes: 4,
    steps: [
      step(
        'random-print',
        'Show a random number',
        'یک عدد تصادفی نشان بده',
        'Add a Show block and set Value to randomInt(7, 1, 6).',
        'یک بلاک نمایش اضافه کن و مقدارش را randomInt(7, 1, 6) بگذار.',
        [
          ['7 is the seed: the same seed always gives the same number.', '۷ دانه است: دانهٔ یکسان همیشه عدد یکسان می‌دهد.'],
          ['randomInt is in the Math pack.', 'randomInt در بستهٔ ریاضی است.'],
        ],
        'blocks',
        { kind: 'sourceIncludes', text: 'randomInt(' },
      ),
      step(
        'random-run',
        'Roll it',
        'بیندازش',
        'Run the program and look for the roll in Output.',
        'برنامه را اجرا کن و نتیجهٔ تاس را در خروجی ببین.',
        [['Seed 7 rolls a 4.', 'دانهٔ ۷ عدد ۴ می‌آورد.']],
        'playground',
        { kind: 'runsOk', outputNotEmpty: true },
      ),
    ],
  },
  {
    id: 'mini-story',
    title: text('Mini story', 'داستان کوچک'),
    summary: text('Combine a box, a choice and two messages into a tiny story.', 'یک جعبه، یک انتخاب و دو پیام را به داستانی کوچک تبدیل کن.'),
    glyph: '📖',
    templateId: 'salam',
    minutes: 7,
    steps: [
      step(
        'story-let',
        'Start the story',
        'داستان را شروع کن',
        'Add a Remember block for your hero or a number.',
        'یک بلاک به خاطر سپردن برای قهرمان یا یک عدد اضافه کن.',
        [['Any name works, like hero or score.', 'هر نامی کار می‌کند، مثل قهرمان یا امتیاز.']],
        'blocks',
        { kind: 'block', blockKind: 'let' },
      ),
      step(
        'story-choice',
        'Add a choice',
        'یک انتخاب اضافه کن',
        'Add an If block with a Show inside it.',
        'یک بلاک اگر با یک بلاک نمایش داخلش اضافه کن.',
        [
          ['Use “+ Add inside” on the If block to add Show.', 'برای افزودن نمایش از «+ افزودن داخل» روی بلاک اگر استفاده کن.'],
        ],
        'blocks',
        { kind: 'block', blockKind: 'print', insideKind: 'if' },
      ),
      step(
        'story-end',
        'Finish and run',
        'تمامش کن و اجرا کن',
        'Add one more Show block at the end and run the story.',
        'یک بلاک نمایش دیگر در پایان اضافه کن و داستان را اجرا کن.',
        [['Two Show blocks make the story read better.', 'دو بلاک نمایش داستان را بهتر می‌خواند.']],
        'playground',
        { kind: 'runsOk', outputNotEmpty: true },
      ),
    ],
  },
];

export function findQuest(id: string): Quest | undefined {
  return QUESTS.find((quest) => quest.id === id);
}

function countBlocks(blocks: BlockNode[]): BlockNode[] {
  const all: BlockNode[] = [];
  const visit = (items: BlockNode[]) => {
    for (const item of items) {
      all.push(item);
      visit(item.children ?? []);
      visit(item.elseChildren ?? []);
    }
  };
  visit(blocks);
  return all;
}

/** Pure, live check against the user's actual blocks/code (no punishment). */
export function evaluateQuestCheck(check: QuestCheck, project: ProjectFile): boolean {
  const language = project.language;
  const source = project.workspace.playgroundCode;
  const blocks = parseBlockList(project.workspace.blocksJson);
  const all = countBlocks(blocks);
  switch (check.kind) {
    case 'block': {
      if (check.insideKind) {
        const outer = all.filter((block) => block.kind === check.insideKind);
        const nested = outer.flatMap((block) =>
          countBlocks([...(block.children ?? []), ...(block.elseChildren ?? [])]),
        );
        return nested.some(
          (block) =>
            block.kind === check.blockKind &&
            (!check.commentNeeded || Boolean(block.comment?.trim())),
        );
      }
      const matches = all.filter(
        (block) =>
          block.kind === check.blockKind &&
          (!check.commentNeeded || Boolean(block.comment?.trim())),
      );
      return matches.length >= (check.count ?? 1);
    }
    case 'sourceIncludes':
      return source.includes(check.text);
    case 'runsOk': {
      if (!source.trim()) return false;
      const result = runProgramLocal(language, source, { maxSteps: 5000 });
      if (!result.ok) return false;
      if (check.outputNotEmpty && result.output.length === 0) return false;
      if (
        check.outputIncludes &&
        !result.output.some((line) => line.includes(check.outputIncludes as string))
      ) {
        return false;
      }
      return true;
    }
    case 'tidy': {
      if (blocks.length < check.minBlocks) return false;
      return (
        serializeBlocks(language, tidyBlocks(blocks)) ===
        serializeBlocks(language, blocks)
      );
    }
  }
}

export function stepSatisfied(quest: Quest, stepIndex: number, project: ProjectFile): boolean {
  const current = quest.steps[stepIndex];
  if (!current) return false;
  return evaluateQuestCheck(current.check, project);
}

export interface QuestProgress {
  completed: string[];
  activeQuestId: string | null;
  stepIndex: number;
}

export const QUEST_STORAGE_KEY = 'syntaxia.studio.quests.v1';

export function emptyQuestProgress(): QuestProgress {
  return { completed: [], activeQuestId: null, stepIndex: 0 };
}

export function normalizeQuestProgress(raw: unknown): QuestProgress {
  if (typeof raw !== 'object' || raw === null) return emptyQuestProgress();
  const value = raw as Record<string, unknown>;
  const completed = Array.isArray(value.completed)
    ? value.completed.filter(
        (id): id is string => typeof id === 'string' && Boolean(findQuest(id)),
      )
    : [];
  const activeQuestId =
    typeof value.activeQuestId === 'string' && findQuest(value.activeQuestId)
      ? value.activeQuestId
      : null;
  const quest = activeQuestId ? findQuest(activeQuestId) : null;
  const stepIndex =
    quest && typeof value.stepIndex === 'number' && Number.isFinite(value.stepIndex)
      ? Math.min(Math.max(0, Math.trunc(value.stepIndex)), quest.steps.length - 1)
      : 0;
  return { completed: [...new Set(completed)], activeQuestId, stepIndex };
}

export function loadQuestProgress(): QuestProgress {
  try {
    const raw = window.localStorage.getItem(QUEST_STORAGE_KEY);
    if (!raw) return emptyQuestProgress();
    return normalizeQuestProgress(JSON.parse(raw));
  } catch {
    return emptyQuestProgress();
  }
}

export function saveQuestProgress(progress: QuestProgress): void {
  try {
    window.localStorage.setItem(QUEST_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Progress still applies in this session if storage is unavailable.
  }
}
