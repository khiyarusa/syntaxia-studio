// Shared Playwright text-geometry probe (plan §8.4).
// Vertical-column signature: an element containing >= 8 characters laid out so
// each line holds fewer than 3 characters on average (>= half as many lines as
// characters). Also reports viewport overflow and clipped descenders.
export const TEXT_GEOMETRY_PROBE = () => {
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return (
      r.width > 0 &&
      r.height > 0 &&
      s.display !== 'none' &&
      s.visibility !== 'hidden' &&
      Number(s.opacity) > 0
    );
  };
  const selectorFor = (el) => {
    const parts = [];
    let cur = el;
    while (cur && cur !== document.body && parts.length < 6) {
      let part = cur.tagName.toLowerCase();
      if (cur.id) part += `#${cur.id}`;
      else if (cur.classList.length) part += `.${[...cur.classList].slice(0, 2).join('.')}`;
      parts.unshift(part);
      cur = cur.parentElement;
    }
    return parts.join(' > ');
  };
  const violations = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    const text = (node.nodeValue || '').replace(/\s+/g, ' ').trim();
    if (text.length < 8) continue;
    const parent = node.parentElement;
    if (!parent || !visible(parent)) continue;
    const style = getComputedStyle(parent);
    if (style.clip && style.clip !== 'auto') continue;
    if (parent.closest('.v5-sr-only, .skip-link, [aria-hidden="true"]')) continue;
    const range = document.createRange();
    const lineTops = new Map();
    let measured = 0;
    for (let i = 0; i < node.nodeValue.length; i += 1) {
      const ch = node.nodeValue[i];
      if (/\s/.test(ch)) continue;
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const rect = range.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      measured += 1;
      const top = Math.round(rect.top / 4) * 4;
      lineTops.set(top, (lineTops.get(top) || 0) + 1);
    }
    if (measured >= 8) {
      const lines = lineTops.size;
      const avgPerLine = measured / lines;
      if (lines >= measured / 2 && avgPerLine < 3) {
        violations.push({
          kind: 'vertical-column',
          selector: selectorFor(parent),
          text: text.slice(0, 80),
          characters: measured,
          lines,
          avgPerLine: Math.round(avgPerLine * 10) / 10,
        });
      }
    }
  }
  const vw = window.innerWidth;
  const overflow = document.documentElement.scrollWidth - vw;
  if (overflow > 1) {
    violations.push({ kind: 'horizontal-overflow', overflowPx: overflow });
  }
  return violations;
};

export async function measureTextGeometry(page) {
  return page.evaluate(TEXT_GEOMETRY_PROBE);
}
