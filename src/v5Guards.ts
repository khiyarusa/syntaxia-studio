/**
 * Stage 50/60 v5/v6 rule guards. Shared by unit tests, the stage 60 audit and
 * the acceptance suite so "clean UI" is measured, never eyeballed.
 */
export const V5_BANNED_JARGON: Array<{ word: RegExp; plain: string }> = [
  { word: /\bAST\b/i, plain: 'program structure' },
  { word: /\bIR\b/i, plain: 'language file' },
  { word: /\bcodegen\b/i, plain: 'code maker' },
  { word: /\btranspil(?:er|e|es|ed|ing)\b/i, plain: 'converter' },
  { word: /\blexer\b/i, plain: 'word reader' },
  { word: /\bparser\b/i, plain: 'code checker' },
  { word: /\btokens?\b/i, plain: 'pieces' },
  { word: /\bWASM\b/i, plain: 'web app export' },
  { word: /\bstdlib\b/i, plain: 'built-in helpers' },
  { word: /\bgrammar\b/i, plain: 'word rules' },
  { word: /\bruntime\b/i, plain: 'when it runs' },
  { word: /\bbytecode\b/i, plain: 'made program' },
  { word: /\bopcodes?\b/i, plain: 'made program' },
  { word: /\bcompil(?:e|er|ers|ing|ed)\b/i, plain: 'make it' },
  { word: /\bstack ?trace\b/i, plain: 'plain message' },
  { word: /\b(?:TypeError|SyntaxError|ReferenceError|RangeError|NullPointerException)\b/i, plain: 'plain message' },
  {
    word: /پارسر|کامپایل(?:ر|گر)?|ترنسپایلر|توکن(‌ها|ها)?|درخت نحو|زمان اجرا|گرامر|استاندارد ?لایبرری|بایت[\s\u200c]?کد|آپ[\s\u200c]?کد|ردپای پشته/gi,
    plain: 'زبان ساده',
  },
];

export function findV5Jargon(text: string): string[] {
  const hits: string[] = [];
  for (const rule of V5_BANNED_JARGON) {
    const flags = rule.word.flags.includes('g') ? rule.word.flags : `${rule.word.flags}g`;
    for (const match of text.matchAll(new RegExp(rule.word.source, flags))) {
      if (match[0]) hits.push(match[0]);
    }
  }
  return [...new Set(hits.map((hit) => hit.toLowerCase()))];
}

const JARGON_ATTRIBUTES = ['aria-label', 'title', 'placeholder', 'alt'] as const;

/**
 * Stage 60: scan visible text plus attributes a beginner can meet — plain
 * labels, tooltips, placeholders and aria labels — in one pass.
 */
export function findV5JargonInElement(
  root: ParentNode & { textContent?: string | null },
): string[] {
  const parts: string[] = [];
  if (root.textContent) parts.push(root.textContent);
  const nodes: Element[] = [];
  if (
    'matches' in root &&
    (root as Element).matches('*[aria-label],*[title],*[placeholder],*[alt]')
  ) {
    nodes.push(root as Element);
  }
  nodes.push(...Array.from(root.querySelectorAll('*')));
  for (const node of nodes) {
    for (const attribute of JARGON_ATTRIBUTES) {
      const value = node.getAttribute(attribute);
      if (value) parts.push(value);
    }
  }
  return findV5Jargon(parts.join(' \n '));
}

export interface V5PrimaryAction {
  label: string;
  element: Element;
}

/** Primary actions: filled primary buttons, big home cards and primary CTAs. */
export function countPrimaryActions(root: ParentNode): V5PrimaryAction[] {
  const nodes = Array.from(
    root.querySelectorAll(
      'button.btn-primary, .home-choice--primary, [data-v5-primary="true"]',
    ),
  );
  return nodes
    .filter((el) => {
      const html = el as HTMLElement;
      const style = typeof window !== 'undefined' ? window.getComputedStyle(html) : null;
      return !html.hasAttribute('disabled') && (!style || style.display !== 'none');
    })
    .map((element) => ({
      element,
      label: (
        element.getAttribute('aria-label') ||
        element.textContent ||
        ''
      )
        .trim()
        .replace(/\s+/g, ' '),
    }));
}

export interface CanvasCoverage {
  percent: number;
  canvasArea: number;
  viewportArea: number;
}

/** Measures the visible part of the main canvas against the viewport. */
export function measureCanvasCoverage(
  canvas: Element | null,
  viewport = { width: window.innerWidth, height: window.innerHeight },
): CanvasCoverage {
  const viewportArea = Math.max(1, viewport.width * viewport.height);
  if (!canvas) return { percent: 0, canvasArea: 0, viewportArea };
  const rect = canvas.getBoundingClientRect();
  const width = Math.max(
    0,
    Math.min(rect.right, viewport.width) - Math.max(rect.left, 0),
  );
  const height = Math.max(
    0,
    Math.min(rect.bottom, viewport.height) - Math.max(rect.top, 0),
  );
  const canvasArea = width * height;
  return {
    percent: Math.round((canvasArea / viewportArea) * 1000) / 10,
    canvasArea,
    viewportArea,
  };
}
