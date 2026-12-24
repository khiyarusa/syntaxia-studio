/**
 * v7 contextual tips engine (plan §3.3).
 * requires: trigger event + persisted seen-set/counts.
 * ensures: at most one tip active; seen tips never refire; dismiss persists;
 * every tip string is <= 90 chars in both languages.
 */
export type TipTrigger =
  | 'first-empty-canvas'
  | 'first-block'
  | 'first-keyword'
  | 'first-error'
  | 'first-run'
  | 'first-export';

export interface TipCopy {
  id: TipTrigger;
  en: string;
  fa: string;
  action?: 'run' | 'blocks';
}

export const TIP_CATALOGUE: TipCopy[] = [
  {
    id: 'first-empty-canvas',
    en: 'Drag a block here, or tap Add a block to start.',
    fa: 'یک بلوک را اینجا بکش یا «افزودن بلوک» را بزن تا شروع کنیم.',
    action: 'blocks',
  },
  {
    id: 'first-block',
    en: 'Nice. Press Run to hear what your language says.',
    fa: 'خوب بود! اجرا را بزن تا بشنوی زبانت چه می‌گوید.',
    action: 'run',
  },
  {
    id: 'first-keyword',
    en: 'Type a word to search blocks in your language.',
    fa: 'یک واژه بنویس تا بلوک‌ها را به زبان خودت پیدا کنی.',
  },
  {
    id: 'first-error',
    en: 'Something needs a small fix. Press Show me where.',
    fa: 'یک جای کوچک نیاز به درست شدن دارد. «نشانم بده کجا» را بزن.',
  },
  {
    id: 'first-run',
    en: 'It worked! Every change saves by itself.',
    fa: 'کار کرد! هر تغییری خودش ذخیره می‌شود.',
  },
  {
    id: 'first-export',
    en: 'Ready to share? Your language becomes a real app.',
    fa: 'آمادهٔ هم‌رسانی هستی؟ زبانت می‌شود یک برنامهٔ واقعی.',
  },
];

export const TIPS_STORAGE_PREFIX = 'syntaxia.studio.v7.tips.';

export interface TipsState {
  active: TipTrigger | null;
  seen: TipTrigger[];
  dismissCounts: Record<string, number>;
}

export function createTipsState(seen: TipTrigger[] = [], dismissCounts: Record<string, number> = {}): TipsState {
  return { active: null, seen: [...new Set(seen)], dismissCounts: { ...dismissCounts } };
}

export function offerTip(state: TipsState, trigger: TipTrigger): TipsState {
  if (state.active || state.seen.includes(trigger)) return state;
  return { ...state, active: trigger };
}

export function dismissTip(state: TipsState, permanent = false): TipsState {
  const id = state.active;
  if (!id) return state;
  const count = (state.dismissCounts[id] ?? 0) + 1;
  const nowSeen = permanent || count >= 2;
  return {
    active: null,
    seen: nowSeen ? [...new Set([...state.seen, id])] : state.seen,
    dismissCounts: { ...state.dismissCounts, [id]: count },
  };
}

export function resetTips(): TipsState {
  return createTipsState();
}

export function readTips(storageKey: string): TipsState {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return createTipsState();
    const parsed = JSON.parse(raw) as Partial<TipsState>;
    const valid = new Set(TIP_CATALOGUE.map((tip) => tip.id));
    const seen = Array.isArray(parsed.seen)
      ? parsed.seen.filter((id): id is TipTrigger => valid.has(id as TipTrigger))
      : [];
    const dismissCounts: Record<string, number> = {};
    if (parsed.dismissCounts && typeof parsed.dismissCounts === 'object') {
      for (const [key, value] of Object.entries(parsed.dismissCounts)) {
        if (valid.has(key as TipTrigger) && typeof value === 'number') dismissCounts[key] = value;
      }
    }
    return createTipsState(seen, dismissCounts);
  } catch {
    return createTipsState();
  }
}

export function saveTips(storageKey: string, state: TipsState): void {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    // Storage full or disabled: tips stay in memory, app keeps working.
  }
}

export function tipText(tip: TipCopy, lang: 'en' | 'fa'): string {
  return lang === 'fa' ? tip.fa : tip.en;
}
