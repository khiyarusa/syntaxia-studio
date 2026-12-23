/** Offline-first community gallery: bundled catalog, bundle import/export,
 * local ratings/imported-language state and one-click project creation. */
import galleryJson from '../examples/gallery/languages.json';
import type { LanguageDefinition, LocalizedText, ProjectFile } from './bridge/types';
import { parseProjectJson } from './projectFile';
import { validateLanguage } from './validation';
import { containsBidiControls } from './packages';

export interface GalleryExample {
  id: string;
  title: LocalizedText;
  description: LocalizedText;
  source: string;
  expectedOutput: string[];
}

export interface GalleryEntry {
  id: string;
  language: LanguageDefinition;
  author: string;
  license: string;
  tags: string[];
  rating: { average: number; count: number };
  featured: boolean;
  examples: GalleryExample[];
}

export interface GalleryQueueItem {
  id: string;
  kind: 'rating' | 'import';
  entryId: string;
  value?: number;
  at: number;
}

export interface GalleryState {
  ratings: Record<string, number>;
  imported: GalleryEntry[];
  ratingTimes?: Record<string, number>;
  queue?: GalleryQueueItem[];
  versionHistory?: Record<string, string[]>;
}

export const RATING_COOLDOWN_MS = 1200;

export type GalleryBundleResult =
  | { ok: true; entry: GalleryEntry }
  | { ok: false; error: LocalizedText };

export const BUILTIN_GALLERY = galleryJson as unknown as GalleryEntry[];

export function emptyGalleryState(): GalleryState {
  return { ratings: {}, imported: [] };
}

export function normalizeGalleryState(raw: unknown): GalleryState {
  if (typeof raw !== 'object' || raw === null) return emptyGalleryState();
  const value = raw as {
    ratings?: unknown;
    imported?: unknown;
    ratingTimes?: unknown;
    queue?: unknown;
    versionHistory?: unknown;
  };
  const ratings: Record<string, number> = {};
  if (typeof value.ratings === 'object' && value.ratings !== null) {
    for (const [id, rating] of Object.entries(value.ratings as Record<string, unknown>)) {
      if (typeof rating === 'number' && Number.isInteger(rating) && rating >= 1 && rating <= 5) {
        ratings[id] = rating;
      }
    }
  }
  const imported: GalleryEntry[] = [];
  if (Array.isArray(value.imported)) {
    for (const item of value.imported) {
      const result = parseGalleryBundle(
        JSON.stringify({ formatVersion: 1, kind: 'syntaxia-language', entry: item }),
      );
      if (result.ok) imported.push(result.entry);
    }
  }
  const state: GalleryState = { ratings, imported };
  if (typeof value.ratingTimes === 'object' && value.ratingTimes !== null) {
    const times: Record<string, number> = {};
    for (const [id, at] of Object.entries(value.ratingTimes as Record<string, unknown>)) {
      if (typeof at === 'number' && Number.isFinite(at)) times[id] = at;
    }
    if (Object.keys(times).length > 0) state.ratingTimes = times;
  }
  if (Array.isArray(value.queue)) {
    const queue: GalleryQueueItem[] = [];
    for (const rawItem of value.queue) {
      if (typeof rawItem !== 'object' || rawItem === null) continue;
      const item = rawItem as Partial<GalleryQueueItem>;
      if (
        typeof item.id === 'string' &&
        (item.kind === 'rating' || item.kind === 'import') &&
        typeof item.entryId === 'string' &&
        typeof item.at === 'number' &&
        Number.isFinite(item.at)
      ) {
        queue.push(item as GalleryQueueItem);
      }
    }
    if (queue.length > 0) state.queue = queue.slice(-50);
  }
  if (typeof value.versionHistory === 'object' && value.versionHistory !== null) {
    const history: Record<string, string[]> = {};
    for (const [id, versions] of Object.entries(
      value.versionHistory as Record<string, unknown>,
    )) {
      if (Array.isArray(versions)) {
        const clean = versions.filter((item): item is string => typeof item === 'string');
        if (clean.length > 0) history[id] = clean.slice(-20);
      }
    }
    if (Object.keys(history).length > 0) state.versionHistory = history;
  }
  return state;
}

/** Anti-spam rating update: one change per language per cooldown window. */
export function applyRating(
  state: GalleryState,
  entryId: string,
  stars: number,
  nowMs = Date.now(),
): { ok: boolean; state: GalleryState; error?: LocalizedText } {
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) {
    return {
      ok: false,
      state,
      error: {
        en: 'Pick a whole star count from 1 to 5.',
        fa: 'یک عدد ستارهٔ صحیح از ۱ تا ۵ انتخاب کن.',
      },
    };
  }
  const last = state.ratingTimes?.[entryId];
  if (last !== undefined && nowMs - last < RATING_COOLDOWN_MS) {
    return {
      ok: false,
      state,
      error: {
        en: 'Please wait a moment before changing your rating again.',
        fa: 'لطفاً کمی صبر کن و بعد امتیازت را دوباره عوض کن.',
      },
    };
  }
  const ratings = { ...state.ratings };
  if (ratings[entryId] === stars) delete ratings[entryId];
  else ratings[entryId] = stars;
  const queueItem: GalleryQueueItem = {
    id: `rating-${entryId}-${nowMs}`,
    kind: 'rating',
    entryId,
    value: ratings[entryId],
    at: nowMs,
  };
  return {
    ok: true,
    state: {
      ...state,
      ratings,
      ratingTimes: { ...(state.ratingTimes ?? {}), [entryId]: nowMs },
      queue: [...(state.queue ?? []), queueItem].slice(-50),
    },
  };
}

/** Queues an offline change for later sync; browsing never needs an account. */
export function queueGalleryChange(
  state: GalleryState,
  item: Omit<GalleryQueueItem, 'id' | 'at'>,
  nowMs = Date.now(),
): GalleryState {
  const queued: GalleryQueueItem = {
    ...item,
    id: `${item.kind}-${item.entryId}-${nowMs}`,
    at: nowMs,
  };
  return { ...state, queue: [...(state.queue ?? []), queued].slice(-50) };
}

/** Flush queued offline changes with a mocked/injected network sender. */
export async function flushGalleryQueue(
  state: GalleryState,
  sender: (item: GalleryQueueItem) => Promise<boolean>,
): Promise<{ state: GalleryState; sent: number; remaining: number }> {
  const queue = [...(state.queue ?? [])];
  const remaining: GalleryQueueItem[] = [];
  let sent = 0;
  for (const item of queue) {
    try {
      const ok = await sender(item);
      if (ok) sent += 1;
      else remaining.push(item);
    } catch {
      remaining.push(item);
    }
  }
  const nextState: GalleryState = { ...state };
  if (remaining.length > 0) nextState.queue = remaining;
  else delete nextState.queue;
  return { state: nextState, sent, remaining: remaining.length };
}

export function recordGalleryVersion(state: GalleryState, entry: GalleryEntry): GalleryState {
  const existing = state.versionHistory?.[entry.id] ?? [];
  const next = [...existing.filter((item) => item !== entry.language.version), entry.language.version].slice(-20);
  return {
    ...state,
    versionHistory: { ...(state.versionHistory ?? {}), [entry.id]: next },
  };
}

export function galleryVersions(state: GalleryState, entry: GalleryEntry): string[] {
  const recorded = state.versionHistory?.[entry.id] ?? [];
  return recorded.length > 0 ? recorded : [entry.language.version];
}

export function allGalleryEntries(state: GalleryState): GalleryEntry[] {
  const ids = new Set(BUILTIN_GALLERY.map((entry) => entry.id));
  return [
    ...BUILTIN_GALLERY,
    ...state.imported.filter((entry) => !ids.has(entry.id)),
  ];
}

function isLocalized(value: unknown): value is LocalizedText {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as LocalizedText).en === 'string' &&
    typeof (value as LocalizedText).fa === 'string' &&
    (value as LocalizedText).en.trim().length > 0 &&
    (value as LocalizedText).fa.trim().length > 0
  );
}

function invalidBundle(en: string, fa: string): GalleryBundleResult {
  return { ok: false, error: { en, fa } };
}

export function parseGalleryBundle(raw: string): GalleryBundleResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return invalidBundle(
      'This shared language bundle could not be read. Nothing was imported.',
      'این بستهٔ زبان اشتراکی خوانده نشد. چیزی وارد نشد.',
    );
  }
  if (typeof parsed !== 'object' || parsed === null) {
    return invalidBundle(
      'This shared language bundle is incomplete. Nothing was imported.',
      'این بستهٔ زبان اشتراکی ناقص است. چیزی وارد نشد.',
    );
  }
  const envelope = parsed as Record<string, unknown>;
  if (envelope.formatVersion !== 1 || envelope.kind !== 'syntaxia-language') {
    return invalidBundle(
      'This file is not a Syntaxia language bundle (format 1). Nothing was imported.',
      'این فایل بستهٔ زبان سینتاکس‌یا (قالب ۱) نیست. چیزی وارد نشد.',
    );
  }
  const entry = envelope.entry as Record<string, unknown> | undefined;
  if (typeof entry === 'object' && entry !== null && containsBidiControls(JSON.stringify(entry))) {
    return invalidBundle(
      'This language bundle contains hidden bidirectional text control characters. Nothing was imported.',
      'این بستهٔ زبان کاراکترهای کنترلی دوسویهٔ پنهان دارد. چیزی وارد نشد.',
    );
  }
  if (typeof entry !== 'object' || entry === null) {
    return invalidBundle(
      'This language bundle has no language entry. Nothing was imported.',
      'این بستهٔ زبان ورودی زبانی ندارد. چیزی وارد نشد.',
    );
  }
  if (typeof entry.id !== 'string' || !/^[a-z0-9-]+$/.test(entry.id)) {
    return invalidBundle(
      'The language id must use lowercase letters, digits and hyphens.',
      'شناسهٔ زبان باید از حروف کوچک انگلیسی، رقم و خط تیره استفاده کند.',
    );
  }
  if (typeof entry.author !== 'string' || entry.author.trim().length === 0) {
    return invalidBundle(
      'Add an author name to the shared language.',
      'نام پدیدآورنده را به زبان اشتراکی اضافه کن.',
    );
  }
  if (typeof entry.license !== 'string' || entry.license.trim().length === 0) {
    return invalidBundle(
      'Add a license to the shared language.',
      'مجوز را به زبان اشتراکی اضافه کن.',
    );
  }
  if (
    !Array.isArray(entry.tags) ||
    entry.tags.length === 0 ||
    entry.tags.some((tag) => typeof tag !== 'string' || tag.trim().length === 0)
  ) {
    return invalidBundle(
      'Add at least one tag to the shared language.',
      'دست‌کم یک برچسب به زبان اشتراکی اضافه کن.',
    );
  }
  const rating = entry.rating as Record<string, unknown> | undefined;
  if (
    typeof rating !== 'object' ||
    rating === null ||
    typeof rating.average !== 'number' ||
    rating.average < 0 ||
    rating.average > 5 ||
    typeof rating.count !== 'number' ||
    !Number.isInteger(rating.count) ||
    rating.count < 0
  ) {
    return invalidBundle(
      'The language rating must have an average from 0 to 5 and a whole count.',
      'امتیاز زبان باید میانگینی از ۰ تا ۵ و شمارش صحیح داشته باشد.',
    );
  }
  if (!Array.isArray(entry.examples) || entry.examples.length === 0) {
    return invalidBundle(
      'Add at least one runnable example to the shared language.',
      'دست‌کم یک نمونهٔ اجرایی به زبان اشتراکی اضافه کن.',
    );
  }
  for (const example of entry.examples) {
    const item = example as Record<string, unknown>;
    if (
      typeof item !== 'object' ||
      item === null ||
      typeof item.id !== 'string' ||
      typeof item.source !== 'string' ||
      !isLocalized(item.title) ||
      !isLocalized(item.description) ||
      !Array.isArray(item.expectedOutput) ||
      item.expectedOutput.some((line) => typeof line !== 'string')
    ) {
      return invalidBundle(
        'Every gallery example needs an id, bilingual title and description, source text and text output lines.',
        'هر نمونهٔ گالری به شناسه، عنوان و توضیح دوزبانه، کد و خط‌های خروجی متنی نیاز دارد.',
      );
    }
  }
  const projectProbe = parseProjectJson(
    JSON.stringify({
      formatVersion: 1,
      revision: 1,
      language: entry.language,
      workspace: {
        selectedBlockId: null,
        playgroundCode: '',
        playgroundOutput: [],
        rtlCode: false,
      },
    }),
  );
  if (!projectProbe.ok) {
    return invalidBundle(
      `The shared language definition isn't valid: ${projectProbe.error.messageEn}`,
      `تعریف زبان اشتراکی معتبر نیست: ${projectProbe.error.messageFa}`,
    );
  }
  const diagnostics = validateLanguage(projectProbe.project.language).filter(
    (diagnostic) => diagnostic.severity === 'error',
  );
  if (diagnostics.length > 0) {
    return invalidBundle(
      `Fix these language issues before importing: ${diagnostics
        .slice(0, 2)
        .map((diagnostic) => `${diagnostic.code} ${diagnostic.message.en}`)
        .join(' ')}`,
      `پیش از ورود این مشکلات زبان را درست کن: ${diagnostics
        .slice(0, 2)
        .map((diagnostic) => `${diagnostic.code} ${diagnostic.message.fa}`)
        .join(' ')}`,
    );
  }
  const normalized: GalleryEntry = {
    id: entry.id,
    language: projectProbe.project.language,
    author: entry.author.trim(),
    license: entry.license.trim(),
    tags: (entry.tags as string[]).map((tag) => tag.trim()),
    rating: {
      average: rating.average,
      count: rating.count,
    },
    featured: Boolean(entry.featured),
    examples: (entry.examples as GalleryExample[]).map((example) => ({
      id: example.id,
      title: { ...example.title },
      description: { ...example.description },
      source: example.source,
      expectedOutput: [...example.expectedOutput],
    })),
  };
  return { ok: true, entry: normalized };
}

export function exportGalleryBundle(entry: GalleryEntry): string {
  return `${JSON.stringify(
    {
      formatVersion: 1,
      kind: 'syntaxia-language',
      entry,
    },
    null,
    2,
  )}\n`;
}

export function addImportedEntry(
  state: GalleryState,
  entry: GalleryEntry,
): { ok: boolean; state: GalleryState; error?: LocalizedText } {
  if (allGalleryEntries(state).some((item) => item.id === entry.id)) {
    return {
      ok: false,
      state,
      error: {
        en: `A language with the id “${entry.id}” is already in the gallery. Rename the imported language id and try again.`,
        fa: `زبانی با شناسهٔ «${entry.id}» از قبل در گالری هست. شناسهٔ زبان واردشده را تغییر بده و دوباره تلاش کن.`,
      },
    };
  }
  return {
    ok: true,
    state: { ...state, imported: [...state.imported, entry] },
  };
}

export function displayedRating(entry: GalleryEntry, userRating: number | undefined): number {
  if (!userRating) return entry.rating.average;
  const total = entry.rating.average * entry.rating.count + userRating;
  return Math.round((total / (entry.rating.count + 1)) * 10) / 10;
}

export function buildProjectFromGalleryEntry(entry: GalleryEntry): ProjectFile {
  return {
    formatVersion: 1,
    revision: 1,
    language: JSON.parse(JSON.stringify(entry.language)) as LanguageDefinition,
    workspace: {
      selectedBlockId: null,
      playgroundCode: entry.examples[0]?.source ?? '',
      playgroundOutput: [],
      rtlCode: entry.language.keywordLanguage === 'fa',
    },
  };
}
