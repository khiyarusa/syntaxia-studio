export * from './errorCatalog';
export * from './errorFix';

const RAW_TECHNICAL_PATTERNS: RegExp[] = [
  /^\s*(TypeError|ReferenceError|SyntaxError|RangeError|EvalError|URIError|Error):/m,
  /\bat\s+[\w$.<>]+\s+\([^)]*:\d+:\d+\)/,
  /panicked at/i,
  /RUST_BACKTRACE/,
  /stack trace/i,
  /stack backtrace/i,
  /\n\s+at\s+\S+/,
  /Uncaught\s+\w*Error/,
];

/** Detects raw engine/stack-trace text that must never reach the UI. */
export function looksLikeRawTechnical(text: string): boolean {
  return RAW_TECHNICAL_PATTERNS.some((pattern) => pattern.test(text));
}

/** Replaces raw technical text with a friendly bilingual-safe fallback. */
export function sanitizeUserFacingText(text: string, fallback: string): string {
  const trimmed = text.trim();
  if (!trimmed || looksLikeRawTechnical(trimmed)) return fallback;
  return trimmed;
}
