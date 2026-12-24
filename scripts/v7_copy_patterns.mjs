// Shared copy voice rules from docs/120-v7-mega-plan.md §9.2.
// Used by the stage 70 inventory and the stage 77 blocking copy lint.
export const BANNED_EN = [
  'unlock',
  'supercharge',
  'seamless',
  'seamlessly',
  'effortless',
  'effortlessly',
  'revolutionary',
  'game-changer',
  'game changer',
  'cutting-edge',
  'state-of-the-art',
  'world-class',
  'best-in-class',
  'powerful yet simple',
  'simplicity meets power',
  'take your .* to the next level',
  'elevate your',
  'unleash',
  'delve',
  'dive into',
  'embark on a journey',
  "in today's fast-paced world",
  'look no further',
  "whether you're a beginner or a pro",
  'the ultimate',
  'all-in-one solution',
  'robust solution',
  'leverage',
  'utilize',
  'furthermore',
  'moreover',
];

export const BANNED_FA = [
  'انقلابی',
  'بی‌نظیر',
  'بی نظیر',
  'فوق‌العاده قدرتمند',
  'فوق العاده قدرتمند',
  'تجربه‌ای بی‌نقص',
  'سفری شگفت‌انگیز',
  'در دنیای پرسرعت امروز',
  'همه‌کاره',
  'حرفه‌ای‌ترین',
  'می‌باشد',
  'می باشد',
  'گردید',
  'لذا',
];

export const ALLOWLIST = [
  // Quoted examples in documentation describing what is banned.
  { file: 'docs/120-v7-mega-plan.md', pattern: '*' },
  { file: 'docs/121-auto-continue-v7.md', pattern: '*' },
  { file: 'docs/stages/', pattern: '*' },
  { file: 'PROGRESS.md', pattern: '*' },
  { file: 'docs/122-v7-audit', pattern: '*' },
  { file: 'docs/123-v7-acceptance.md', pattern: '*' },
  { file: 'CHANGELOG.md', pattern: '*' },
  { file: 'scripts/v7_copy_patterns.mjs', pattern: '*' },
];

export const COPY_SOURCES = [
  'src/v5/v5Text.ts',
  'src/i18n/translations.ts',
  'README.md',
  'README.fa.md',
  'docs/releases',
  'crates/syntaxia-docs/src',
  'src/docs.ts',
  'docs/error-catalog.md',
];

function escapeRe(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Prefix match so plural/verb forms (Unlocks, leveraging) are caught too.
const enRe = new RegExp(`\\b(?:${BANNED_EN.map(escapeRe).join('|')})`, 'gi');
const faRe = new RegExp(`(?:${BANNED_FA.map(escapeRe).join('|')})`, 'g');

export function findAllHits(text) {
  const hits = [];
  // Extract likely user-facing string literals from source, or scan docs directly.
  for (const match of text.matchAll(enRe)) {
    hits.push({ term: match[0].toLowerCase(), kind: 'en', index: match.index ?? 0 });
  }
  for (const match of text.matchAll(faRe)) {
    hits.push({ term: match[0], kind: 'fa', index: match.index ?? 0 });
  }
  // §9.2 extras: stacked exclamation marks and emoji in UI strings.
  if (/!!+/.test(text)) hits.push({ term: 'stacked !', kind: 'en', index: text.indexOf('!!') });
  const emoji = text.match(/[\u{1F300}-\u{1FAFF}]/u);
  if (emoji) hits.push({ term: `emoji ${emoji[0]}`, kind: 'en', index: emoji.index ?? 0 });
  return hits;
}

export function isAllowlisted(file) {
  return ALLOWLIST.some(
    (entry) => entry.pattern === '*' && file.startsWith(entry.file),
  );
}
