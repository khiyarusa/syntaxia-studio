/**
 * Stage 34: beginner UI plain-language guard. Technical jargon is only allowed
 * inside collapsed "Technical details" code/paths, never in user-facing copy.
 */
export const BANNED_JARGON: Array<{ word: RegExp; plain: string }> = [
  { word: /\bIR\b/i, plain: 'language file / version' },
  { word: /\blexer\b/i, plain: 'word reader' },
  { word: /\bparser\b/i, plain: 'code checker' },
  { word: /\bAST\b/i, plain: 'program structure' },
  { word: /\btranspiler\b/i, plain: 'maker / converter' },
  { word: /\bruntime\b/i, plain: 'when the program runs' },
  { word: /\btoolchain\b/i, plain: 'tools' },
  { word: /\bartifact(s)?\b/i, plain: 'output file' },
  { word: /\bschema\b/i, plain: 'file layout' },
  { word: /\bcompile target\b/i, plain: 'output kind' },
  { word: /\bcompiler\b/i, plain: 'builder' },
  { word: /\bJSON\b/i, plain: 'language file' },
  { word: /\btokens?\b/i, plain: 'pieces' },
  { word: /پارسر|تحلیل‌گر|کامپایلر|کامپایل|زمان اجرا|درخت نحو|توکن|ابزار ساخت|طرح‌واره|اسکیما/i, plain: 'زبان ساده' },
  { word: /\bIR\b|JSON/, plain: 'files / version' },
];

export interface JargonHit {
  word: string;
  plain: string;
  text: string;
}

export function findJargon(text: string): JargonHit[] {
  const hits: JargonHit[] = [];
  for (const rule of BANNED_JARGON) {
    const match = text.match(rule.word);
    if (match) hits.push({ word: match[0], plain: rule.plain, text });
  }
  return hits;
}
