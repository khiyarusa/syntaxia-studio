import type { MessageKey } from './i18n/translations';

export type CategoryId =
  | 'basics'
  | 'logic'
  | 'loops'
  | 'functions'
  | 'values';

export interface KeywordCategory {
  id: CategoryId;
  roles: string[];
  color: string;
  glyph: string;
  labelKey: MessageKey;
}

export const KEYWORD_CATEGORIES: KeywordCategory[] = [
  {
    id: 'basics',
    roles: ['let', 'print'],
    color: '#2E9E5B',
    glyph: 'Aa',
    labelKey: 'category_basics',
  },
  {
    id: 'logic',
    roles: ['if', 'else'],
    color: '#C2417A',
    glyph: '?',
    labelKey: 'category_logic',
  },
  {
    id: 'loops',
    roles: ['while'],
    color: '#2F7FB8',
    glyph: '↻',
    labelKey: 'category_loops',
  },
  {
    id: 'functions',
    roles: ['function', 'return'],
    color: '#6B5BD2',
    glyph: 'ƒ',
    labelKey: 'category_functions',
  },
  {
    id: 'values',
    roles: ['true', 'false'],
    color: '#D97706',
    glyph: '◆',
    labelKey: 'category_values',
  },
];

const CATEGORY_MAP = new Map<string, KeywordCategory>(
  KEYWORD_CATEGORIES.map((category) => [category.id, category]),
);

const ROLE_MAP = new Map<string, KeywordCategory>();
for (const category of KEYWORD_CATEGORIES) {
  for (const role of category.roles) {
    ROLE_MAP.set(role, category);
  }
}

export function isCategoryId(value: unknown): value is CategoryId {
  return typeof value === 'string' && CATEGORY_MAP.has(value);
}

export function categoryById(id: CategoryId): KeywordCategory {
  return CATEGORY_MAP.get(id) as KeywordCategory;
}

export function categoryForRole(role: string): KeywordCategory | null {
  return ROLE_MAP.get(role) ?? null;
}

export const FAVORITES_STORAGE_KEY = 'syntaxia.studio.palette.favorites';

export function readFavoriteCategories(): CategoryId[] {
  try {
    const raw = window.localStorage.getItem(FAVORITES_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const unique: CategoryId[] = [];
    for (const item of parsed) {
      if (isCategoryId(item) && !unique.includes(item)) unique.push(item);
    }
    return unique;
  } catch {
    return [];
  }
}

export function saveFavoriteCategories(favorites: CategoryId[]): void {
  try {
    window.localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites));
  } catch {
    // Favorites remain available for this session.
  }
}
