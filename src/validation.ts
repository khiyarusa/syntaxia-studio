import type {
  Diagnostic,
  FixAction,
  FixSuggestion,
  Keyword,
  KeywordLanguage,
  LanguageDefinition,
  LocalizedText,
  OperatorFlags,
  TypeDefinitions,
} from './bridge/types';
import { IR_VERSION, KEYWORD_ROLES } from './bridge/types';

/**
 * Browser-side mirror of the canonical Rust validation in
 * `crates/syntaxia-ir/src/ir.rs`. Both implementations run against the shared
 * golden file `examples/fixtures/validation-cases.json` so they cannot drift
 * silently. Stage 07 will replace this mirror with shared WASM core validation.
 */

const PERSIAN_NAMES: Record<string, string> = {
  let: 'متغیر',
  print: 'چاپ',
  if: 'شرط',
  else: 'وگرنه',
  while: 'حلقه',
  function: 'تابع',
  return: 'برگرداندن',
  true: 'درست',
  false: 'نادرست',
};

const ENGLISH_NAMES: Record<string, string> = {
  let: 'variable',
  print: 'print',
  if: 'condition',
  else: 'otherwise',
  while: 'loop',
  function: 'function',
  return: 'return',
  true: 'true',
  false: 'false',
};

const DEFAULT_KEYWORDS: Record<string, { en: string; fa: string }> = {
  let: { en: 'let', fa: 'بگذار' },
  print: { en: 'print', fa: 'چاپ' },
  if: { en: 'if', fa: 'اگر' },
  else: { en: 'else', fa: 'وگرنه' },
  while: { en: 'while', fa: 'تا' },
  function: { en: 'function', fa: 'کار' },
  return: { en: 'return', fa: 'برگرد' },
  true: { en: 'true', fa: 'درست' },
  false: { en: 'false', fa: 'نادرست' },
};

function localized(en: string, fa: string): LocalizedText {
  return { en, fa };
}

export function defaultKeyword(role: string, lang: KeywordLanguage): string {
  return DEFAULT_KEYWORDS[role]?.[lang] ?? role;
}

function roleLabel(role: string, lang: KeywordLanguage): string {
  return (lang === 'en' ? ENGLISH_NAMES[role] : PERSIAN_NAMES[role]) ?? role;
}

function languageName(lang: KeywordLanguage, uiLang: KeywordLanguage): string {
  if (uiLang === 'en') return lang === 'en' ? 'English' : 'Persian';
  return lang === 'en' ? 'انگلیسی' : 'فارسی';
}

function isAsciiLower(ch: string): boolean {
  return ch >= 'a' && ch <= 'z';
}

function isAsciiDigit(ch: string): boolean {
  return ch >= '0' && ch <= '9';
}

function isAsciiAlphaNum(ch: string): boolean {
  const code = ch.charCodeAt(0);
  return (
    (code >= 48 && code <= 57) ||
    (code >= 65 && code <= 90) ||
    (code >= 97 && code <= 122)
  );
}

function isValidSlug(value: string): boolean {
  if (value.length === 0 || value.length > 48) return false;
  const chars = Array.from(value);
  if (!isAsciiLower(chars[0])) return false;
  return chars.every((ch) => isAsciiLower(ch) || isAsciiDigit(ch) || ch === '-');
}

function slugifyName(name: string): string {
  let out = '';
  let lastDash = false;
  for (const ch of Array.from(name.trim())) {
    if (isAsciiAlphaNum(ch)) {
      out += ch.toLowerCase();
      lastDash = false;
    } else if (out.length > 0 && !lastDash) {
      out += '-';
      lastDash = true;
    }
  }
  while (out.endsWith('-')) out = out.slice(0, -1);
  if (out.length === 0) return 'my-language';
  if (!isAsciiLower(out[0])) out = `lang-${out}`;
  out = out.slice(0, 48);
  while (out.endsWith('-')) out = out.slice(0, -1);
  return out;
}

function isSemverLike(value: string): boolean {
  const parts = value.split('.');
  return (
    parts.length === 3 &&
    parts.every((part) => part.length > 0 && Array.from(part).every(isAsciiDigit))
  );
}

const KEYWORD_RE = /^[\p{L}_][\p{L}\p{N}_]*$/u;

function isValidKeyword(value: string): boolean {
  return KEYWORD_RE.test(value);
}

function sanitizeKeyword(raw: string, fallback: string): string {
  let out = '';
  Array.from(raw.trim()).forEach((ch, index) => {
    if (/[\p{L}_]/u.test(ch) || (index > 0 && /[\p{N}]/u.test(ch))) {
      out += ch;
    }
  });
  if (out.length === 0) return fallback;
  const first = Array.from(out)[0];
  if (!/[\p{L}_]/u.test(first)) out = `_${out}`;
  return out;
}

function uniqueKeyword(base: string, taken: Set<string>): string {
  if (!taken.has(base.toLowerCase())) return base;
  for (let n = 2; n < 10_000; n += 1) {
    const candidate = `${base}_${n}`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
  return `${base}_x`;
}

function getSpelling(keyword: Keyword, lang: KeywordLanguage): string {
  return lang === 'en' ? keyword.en : keyword.fa;
}

function takenKeywords(
  language: LanguageDefinition,
  lang: KeywordLanguage,
  excludeRole: string,
): Set<string> {
  const taken = new Set<string>();
  for (const [role, keyword] of Object.entries(language.keywords)) {
    if (role !== excludeRole) {
      taken.add(getSpelling(keyword, lang).toLowerCase());
    }
  }
  return taken;
}

function setKeywordFix(
  role: string,
  lang: KeywordLanguage,
  value: string,
): FixSuggestion {
  return {
    action: { type: 'setKeyword', role, lang, value },
    label: localized(`Use “${value}” instead`, `استفاده از «${value}» به‌جای آن`),
  };
}


const BUILTIN_TYPE_NAMES = ['number', 'text', 'boolean', 'list', 'map', 'any', 'null'];

const TYPE_IDENT_RE = /^[\p{L}_][\p{L}\p{N}_]*$/u;

function isValidTypeIdent(value: string): boolean {
  return TYPE_IDENT_RE.test(value);
}

function sanitizeTypeName(
  raw: string,
  fallback: string,
  taken: Set<string>,
): string {
  let out = '';
  Array.from(raw.trim()).forEach((ch, index) => {
    if (/[\p{L}_]/u.test(ch) || (index > 0 && /[\p{N}]/u.test(ch))) out += ch;
  });
  if (out.length === 0) out = fallback;
  const first = Array.from(out)[0] ?? 'T';
  if (!/[\p{L}_]/u.test(first)) out = `T${out}`;
  if (BUILTIN_TYPE_NAMES.includes(out)) out = `${out}Type`;
  if (!taken.has(out)) return out;
  for (let n = 2; n < 10000; n += 1) {
    const candidate = `${out}${n}`;
    if (!taken.has(candidate)) return candidate;
  }
  return `${out}X`;
}

function uniqueTypeIdent(base: string, fallback: string, taken: Set<string>): string {
  const out = sanitizeTypeName(base, fallback, new Set());
  if (!taken.has(out)) return out;
  for (let n = 2; n < 10000; n += 1) {
    const candidate = `${out}${n}`;
    if (!taken.has(candidate)) return candidate;
  }
  return `${out}X`;
}

function splitTopLevelType(expr: string, separator: string): string[] | null {
  const parts: string[] = [];
  let current = '';
  let depth = 0;
  for (const ch of Array.from(expr)) {
    if (ch === '<') {
      depth += 1;
      current += ch;
    } else if (ch === '>') {
      depth -= 1;
      if (depth < 0) return null;
      current += ch;
    } else if (ch === separator && depth === 0) {
      parts.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (depth !== 0) return null;
  parts.push(current.trim());
  return parts;
}

function validateTypeExprString(
  expr: string,
  custom: Set<string>,
  refs: Set<string>,
): boolean {
  const trimmed = expr.trim();
  if (trimmed.length === 0) return false;
  const body = trimmed.endsWith('?') ? trimmed.slice(0, -1).trim() : trimmed;
  if (body.length === 0 || body.endsWith('?')) return false;
  const parts = splitTopLevelType(body, '|');
  if (!parts) return false;
  return parts.every((part) => validateTypeAtom(part.trim(), custom, refs));
}

function validateTypeAtom(
  part: string,
  custom: Set<string>,
  refs: Set<string>,
): boolean {
  let base = part.trim();
  if (base.endsWith('?')) base = base.slice(0, -1).trim();
  if (base.length === 0 || base.endsWith('?')) return false;
  const open = base.indexOf('<');
  if (open >= 0) {
    if (!base.endsWith('>')) return false;
    const name = base.slice(0, open).trim();
    const inner = base.slice(open + 1, -1);
    if ((name !== 'list' && name !== 'map') || inner.trim().length === 0) {
      return false;
    }
    const args = splitTopLevelType(inner, ',');
    if (!args || args.length !== 1 || args[0]?.trim().length === 0) return false;
    return validateTypeExprString(args[0] as string, custom, refs);
  }
  if (!isValidTypeIdent(base)) return false;
  if (BUILTIN_TYPE_NAMES.includes(base)) return true;
  if (custom.has(base)) {
    refs.add(base);
    return true;
  }
  return false;
}

function findTypePath(
  graph: Map<string, Set<string>>,
  start: string,
  goal: string,
  visited: Set<string>,
): string[] | null {
  if (start === goal) return [goal];
  if (visited.has(start)) return null;
  visited.add(start);
  for (const next of graph.get(start) ?? []) {
    const path = findTypePath(graph, next, goal, visited);
    if (path) return [start, ...path];
  }
  return null;
}

function cloneTypes(types: TypeDefinitions): TypeDefinitions {
  return JSON.parse(JSON.stringify(types)) as TypeDefinitions;
}

function typeFix(
  types: TypeDefinitions,
  label: LocalizedText,
): FixSuggestion {
  return {
    action: { type: 'setTypes', types },
    label,
  };
}

function validateTypeDefinitions(language: LanguageDefinition): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  const types = language.types;
  const allNames = new Set<string>();
  for (const item of [...types.structs, ...types.enums, ...types.unions]) {
    if (item.name.length > 0) allNames.add(item.name);
  }
  const customNames = new Set(
    Array.from(allNames).filter(
      (name) => isValidTypeIdent(name) && !BUILTIN_TYPE_NAMES.includes(name),
    ),
  );
  const usedNames = new Set<string>();

  const checkName = (
    kind: 'structs' | 'enums' | 'unions',
    index: number,
    name: string,
  ) => {
    const invalid =
      name.length === 0 ||
      !isValidTypeIdent(name) ||
      BUILTIN_TYPE_NAMES.includes(name);
    const duplicate = !invalid && usedNames.has(name);
    if (invalid || duplicate) {
      const taken = new Set([...allNames, ...usedNames]);
      const suggestion = sanitizeTypeName(name, 'Type', taken);
      const fixed = cloneTypes(types);
      fixed[kind][index]!.name = suggestion;
      diagnostics.push({
        code: 'E1010',
        severity: 'error',
        path: `types.${kind}.${index}.name`,
        message: duplicate
          ? localized(
              `The type name “${name}” is already used. Every type needs its own unique name.`,
              `نام نوع «${name}» قبلاً استفاده شده است. هر نوع به نام یکتای خودش نیاز دارد.`,
            )
          : localized(
              `The type name “${name}” can't be used. Use letters, numbers or underscores, start with a letter, and avoid built-in names.`,
              `نام نوع «${name}» قابل استفاده نیست. فقط از حروف، اعداد یا زیرخط استفاده کنید، با حرف شروع کنید و نام‌های درون‌ساخت را بردارید.`,
            ),
        fix: typeFix(
          fixed,
          localized(`Rename to “${suggestion}”`, `تغییر نام به «${suggestion}»`),
        ),
      });
    }
    if (name.length > 0) usedNames.add(name);
  };

  types.structs.forEach((item, index) => checkName('structs', index, item.name));
  types.enums.forEach((item, index) => checkName('enums', index, item.name));
  types.unions.forEach((item, index) => checkName('unions', index, item.name));

  const graph = new Map<string, Set<string>>();
  const structRefs: Array<Array<{ fieldIndex: number; refs: Set<string> }>> = [];
  structRefs.length = types.structs.length;
  types.structs.forEach((_, index) => {
    structRefs[index] = [];
  });
  const unionRefs: Array<Array<{ typeIndex: number; refs: Set<string> }>> = [];
  unionRefs.length = types.unions.length;
  types.unions.forEach((_, index) => {
    unionRefs[index] = [];
  });

  types.structs.forEach((item, si) => {
    const seenFields = new Set<string>();
    item.fields.forEach((field, fi) => {
      const invalid = field.name.length === 0 || !isValidTypeIdent(field.name);
      const duplicate = !invalid && seenFields.has(field.name);
      if (invalid || duplicate) {
        const taken = new Set([
          ...item.fields.map((f) => f.name),
          ...Array.from(seenFields),
        ]);
        const suggestion = uniqueTypeIdent(field.name, 'field', taken);
        const fixed = cloneTypes(types);
        fixed.structs[si]!.fields[fi]!.name = suggestion;
        diagnostics.push({
          code: 'E1011',
          severity: 'error',
          path: `types.structs.${si}.fields.${fi}.name`,
          message: duplicate
            ? localized(
                `The struct “${item.name}” already has a field called “${field.name}”. Field names must be unique.`,
                `ساختار «${item.name}» از قبل فیلدی به نام «${field.name}» دارد. نام فیلدها باید یکتا باشند.`,
              )
            : localized(
                `The field name “${field.name}” can't be used. Use letters, numbers or underscores, starting with a letter.`,
                `نام فیلد «${field.name}» قابل استفاده نیست. از حروف، اعداد یا زیرخط استفاده کنید و با حرف شروع کنید.`,
              ),
          fix: typeFix(
            fixed,
            localized(`Rename to “${suggestion}”`, `تغییر نام به «${suggestion}»`),
          ),
        });
      }
      if (field.name.length > 0) seenFields.add(field.name);
      const refs = new Set<string>();
      if (validateTypeExprString(field.type, customNames, refs)) {
        if (refs.size > 0) {
          structRefs[si]!.push({ fieldIndex: fi, refs });
          const entry = graph.get(item.name) ?? new Set<string>();
          for (const ref of refs) entry.add(ref);
          graph.set(item.name, entry);
        }
      } else {
        const fixed = cloneTypes(types);
        fixed.structs[si]!.fields[fi]!.type = 'any';
        diagnostics.push({
          code: 'E1011',
          severity: 'error',
          path: `types.structs.${si}.fields.${fi}.type`,
          message: localized(
            `The field “${field.name}” uses “${field.type}”, which isn't a valid type here. Use number, text, boolean, list<...>, map<...>, any, or one of your custom types.`,
            `فیلد «${field.name}» از «${field.type}» استفاده می‌کند که اینجا نوع معتبری نیست. از number، text، boolean، list<...>، map<...>، any یا نوع‌های سفارشی خودت استفاده کن.`,
          ),
          fix: typeFix(
            fixed,
            localized('Use “any” instead', 'استفاده از «any» به‌جای آن'),
          ),
        });
      }
    });
  });

  types.enums.forEach((item, ei) => {
    if (item.variants.length === 0) {
      const fixed = cloneTypes(types);
      fixed.enums[ei]!.variants = ['Variant1'];
      diagnostics.push({
        code: 'E1011',
        severity: 'error',
        path: `types.enums.${ei}.variants`,
        message: localized(
          `The enum “${item.name}” needs at least one variant.`,
          `شمارشی «${item.name}» به حداقل یک حالت نیاز دارد.`,
        ),
        fix: typeFix(
          fixed,
          localized('Add variant “Variant1”', 'افزودن حالت «Variant1»'),
        ),
      });
    }
    const seenVariants = new Set<string>();
    item.variants.forEach((variant, vi) => {
      const invalid = variant.length === 0 || !isValidTypeIdent(variant);
      const duplicate = !invalid && seenVariants.has(variant);
      if (invalid || duplicate) {
        const taken = new Set([...item.variants, ...Array.from(seenVariants)]);
        const suggestion = uniqueTypeIdent(variant, 'Variant', taken);
        const fixed = cloneTypes(types);
        fixed.enums[ei]!.variants[vi] = suggestion;
        diagnostics.push({
          code: 'E1011',
          severity: 'error',
          path: `types.enums.${ei}.variants.${vi}`,
          message: duplicate
            ? localized(
                `The enum “${item.name}” already has a variant called “${variant}”. Variants must be unique.`,
                `شمارشی «${item.name}» از قبل حالتی به نام «${variant}» دارد. حالت‌ها باید یکتا باشند.`,
              )
            : localized(
                `The variant name “${variant}” can't be used. Use letters, numbers or underscores, starting with a letter.`,
                `نام حالت «${variant}» قابل استفاده نیست. از حروف، اعداد یا زیرخط استفاده کنید و با حرف شروع کنید.`,
              ),
          fix: typeFix(
            fixed,
            localized(
              `Use “${suggestion}” instead`,
              `استفاده از «${suggestion}» به‌جای آن`,
            ),
          ),
        });
      }
      if (variant.length > 0) seenVariants.add(variant);
    });
  });

  types.unions.forEach((item, ui) => {
    if (item.types.length === 0) {
      const fixed = cloneTypes(types);
      fixed.unions[ui]!.types = ['any'];
      diagnostics.push({
        code: 'E1011',
        severity: 'error',
        path: `types.unions.${ui}.types`,
        message: localized(
          `The union “${item.name}” needs at least one member type.`,
          `اتحاد «${item.name}» به حداقل یک نوع عضو نیاز دارد.`,
        ),
        fix: typeFix(
          fixed,
          localized('Add “any” to the union', 'افزودن «any» به اتحاد'),
        ),
      });
    }
    item.types.forEach((member, ti) => {
      const refs = new Set<string>();
      if (validateTypeExprString(member, customNames, refs)) {
        if (refs.size > 0) {
          unionRefs[ui]!.push({ typeIndex: ti, refs });
          const entry = graph.get(item.name) ?? new Set<string>();
          for (const ref of refs) entry.add(ref);
          graph.set(item.name, entry);
        }
      } else {
        const fixed = cloneTypes(types);
        fixed.unions[ui]!.types[ti] = 'any';
        diagnostics.push({
          code: 'E1011',
          severity: 'error',
          path: `types.unions.${ui}.types.${ti}`,
          message: localized(
            `The union “${item.name}” lists “${member}”, which isn't a valid type here. Use number, text, boolean, list<...>, map<...>, any, or one of your custom types.`,
            `اتحاد «${item.name}» نوع «${member}» را فهرست کرده که اینجا نوع معتبری نیست. از number، text، boolean، list<...>، map<...>، any یا نوع‌های سفارشی خودت استفاده کن.`,
          ),
          fix: typeFix(
            fixed,
            localized('Use “any” instead', 'استفاده از «any» به‌جای آن'),
          ),
        });
      }
    });
  });

  types.structs.forEach((item, si) => {
    for (const { fieldIndex, refs } of structRefs[si] ?? []) {
      for (const refName of refs) {
        const path = findTypePath(graph, refName, item.name, new Set());
        if (path) {
          const chain = [item.name, ...path].join(' → ');
          const fixed = cloneTypes(types);
          fixed.structs[si]!.fields[fieldIndex]!.type = 'any';
          diagnostics.push({
            code: 'E1012',
            severity: 'error',
            path: `types.structs.${si}.fields.${fieldIndex}.type`,
            message: localized(
              `The type “${item.name}” refers to itself through “${item.fields[fieldIndex]!.name}”: ${chain}. Break the cycle so values have a finite shape.`,
              `نوع «${item.name}» از طریق «${item.fields[fieldIndex]!.name}» به خودش برمی‌گردد: ${chain}. چرخه را بشکن تا مقدارها شکل محدود داشته باشند.`,
            ),
            fix: typeFix(
              fixed,
              localized('Use “any” to break the cycle', 'استفاده از «any» برای شکستن چرخه'),
            ),
          });
          break;
        }
      }
    }
  });
  types.unions.forEach((item, ui) => {
    for (const { typeIndex, refs } of unionRefs[ui] ?? []) {
      for (const refName of refs) {
        const path = findTypePath(graph, refName, item.name, new Set());
        if (path) {
          const chain = [item.name, ...path].join(' → ');
          const fixed = cloneTypes(types);
          fixed.unions[ui]!.types[typeIndex] = 'any';
          diagnostics.push({
            code: 'E1012',
            severity: 'error',
            path: `types.unions.${ui}.types.${typeIndex}`,
            message: localized(
              `The union “${item.name}” refers to itself through “${item.types[typeIndex]}”: ${chain}. Break the cycle so values have a finite shape.`,
              `اتحاد «${item.name}» از طریق «${item.types[typeIndex]}» به خودش برمی‌گردد: ${chain}. چرخه را بشکن تا مقدارها شکل محدود داشته باشند.`,
            ),
            fix: typeFix(
              fixed,
              localized('Use “any” to break the cycle', 'استفاده از «any» برای شکستن چرخه'),
            ),
          });
          break;
        }
      }
    }
  });

  return diagnostics;
}

export function validateLanguage(language: LanguageDefinition): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];

  if (language.irVersion !== IR_VERSION) {
    diagnostics.push({
      code: 'E1007',
      severity: 'error',
      path: 'irVersion',
      message: localized(
        `This language uses IR version ${language.irVersion} but this version of Syntaxia Studio understands version ${IR_VERSION}.`,
        `این زبان از نسخهٔ ${language.irVersion} IR استفاده می‌کند اما این نسخهٔ سینتاکسیا استودیو نسخهٔ ${IR_VERSION} را می‌فهمد.`,
      ),
    });
  }

  if (!isValidSlug(language.id)) {
    const suggestion = slugifyName(language.name);
    diagnostics.push({
      code: 'E1002',
      severity: 'error',
      path: 'id',
      message: localized(
        'The language ID must start with a lowercase letter and use only lowercase letters, numbers and dashes (up to 48 characters).',
        'شناسهٔ زبان باید با حرف کوچک انگلیسی شروع شود و فقط حروف کوچک، عدد و خط تیره داشته باشد (حداکثر ۴۸ نویسه).',
      ),
      fix: {
        action: { type: 'setId', value: suggestion },
        label: localized(
          `Use “${suggestion}” as the ID`,
          `استفاده از «${suggestion}» به‌عنوان شناسه`,
        ),
      },
    });
  }

  const trimmedName = language.name.trim();
  if (trimmedName.length === 0 || Array.from(trimmedName).length > 80) {
    const suggestion =
      trimmedName.length === 0
        ? 'My Language'
        : Array.from(trimmedName).slice(0, 80).join('');
    const message =
      trimmedName.length === 0
        ? localized(
            'Your language needs a name so learners can recognise it.',
            'زبان شما به یک نام نیاز دارد تا یادگیرندگان آن را بشناسند.',
          )
        : localized(
            'Language names can be up to 80 characters long.',
            'نام زبان می‌تواند حداکثر ۸۰ نویسه باشد.',
          );
    diagnostics.push({
      code: 'E1001',
      severity: 'error',
      path: 'name',
      message,
      fix: {
        action: { type: 'setName', value: suggestion },
        label: localized(`Use “${suggestion}”`, `استفاده از «${suggestion}»`),
      },
    });
  }

  if (!isSemverLike(language.version)) {
    diagnostics.push({
      code: 'E1008',
      severity: 'error',
      path: 'version',
      message: localized(
        'The language version must look like 0.1.0 (three numbers separated by dots).',
        'نسخهٔ زبان باید مانند ۰.۱.۰ باشد (سه عدد که با نقطه جدا شده‌اند).',
      ),
      fix: {
        action: { type: 'setVersion', value: '0.1.0' },
        label: localized('Use version 0.1.0', 'استفاده از نسخهٔ ۰.۱.۰'),
      },
    });
  }

  if (language.description.en.trim().length === 0) {
    diagnostics.push({
      code: 'W1001',
      severity: 'warning',
      path: 'description.en',
      message: localized(
        'Add a short English tagline so the language card feels friendly and clear.',
        'یک توضیح کوتاه انگلیسی اضافه کنید تا کارت زبان دوستانه و روشن باشد.',
      ),
    });
  }
  if (language.description.fa.trim().length === 0) {
    diagnostics.push({
      code: 'W1002',
      severity: 'warning',
      path: 'description.fa',
      message: localized(
        'Add a short Persian tagline so Persian-speaking learners feel at home.',
        'یک توضیح کوتاه فارسی اضافه کنید تا یادگیرندگان فارسی‌زبان احساس راحتی کنند.',
      ),
    });
  }

  for (const role of KEYWORD_ROLES) {
    if (!(role in language.keywords)) {

      const en = defaultKeyword(role, 'en');
      const fa = defaultKeyword(role, 'fa');
      diagnostics.push({
        code: 'E1006',
        severity: 'error',
        path: `keywords.${role}`,
        message: localized(
          `Your language needs a word for “${roleLabel(role, 'en')}”.`,
          `زبان شما به واژه‌ای برای «${roleLabel(role, 'fa')}» نیاز دارد.`,
        ),
        fix: {
          action: { type: 'addKeyword', role, en, fa },
          label: localized(
            `Add “${en}” as the ${role} word`,
            `افزودن «${en}» به‌عنوان واژهٔ ${role}`,
          ),
        },
      });
    }
  }

  const sortedEntries = Object.entries(language.keywords).sort(([a], [b]) =>
    a < b ? -1 : a > b ? 1 : 0,
  );

  for (const [role, keyword] of sortedEntries) {
    for (const lang of ['en', 'fa'] as const) {
      const value = getSpelling(keyword, lang);
      const path = `keywords.${role}.${lang}`;

      if (value.length === 0) {
        const atLeastTrimmed = value.trim();
        const fallback =
          atLeastTrimmed.length === 0
            ? defaultKeyword(role, lang)
            : sanitizeKeyword(atLeastTrimmed, defaultKeyword(role, lang));
        const taken = takenKeywords(language, lang, role);
        const suggestion = uniqueKeyword(fallback, taken);
        diagnostics.push({
          code: 'E1003',
          severity: 'error',
          path,
          message: localized(
            `The word for “${roleLabel(role, 'en')}” in ${languageName(lang, 'en')} is empty.`,
            `واژهٔ «${roleLabel(role, 'fa')}» در ${languageName(lang, 'fa')} خالی است.`,
          ),
          fix: setKeywordFix(role, lang, suggestion),
        });
      } else if (!isValidKeyword(value)) {
        const fallback = defaultKeyword(role, lang);
        const sanitized = sanitizeKeyword(value, fallback);
        const taken = takenKeywords(language, lang, role);
        const suggestion = uniqueKeyword(sanitized, taken);
        diagnostics.push({
          code: 'E1004',
          severity: 'error',
          path,
          message: localized(
            `“${value}” can't be a word because it contains spaces or symbols. Use letters, numbers or underscores, starting with a letter.`,
            `«${value}» نمی‌تواند یک واژه باشد چون فاصله یا نماد دارد. فقط از حروف، اعداد یا زیرخط استفاده کنید و با حرف شروع کنید.`,
          ),
          fix: setKeywordFix(role, lang, suggestion),
        });
      }

      const normalized = value.toLowerCase();
      const otherMatch = sortedEntries.find(
        ([otherRole, otherKeyword]) =>
          otherRole < role &&
          getSpelling(otherKeyword, lang).toLowerCase() === normalized,
      );
      if (otherMatch) {
        const [otherRole] = otherMatch;
        const taken = takenKeywords(language, lang, role);
        const base = sanitizeKeyword(`${value}_${role}`, defaultKeyword(role, lang));
        const suggestion = uniqueKeyword(base, taken);
        diagnostics.push({
          code: 'E1005',
          severity: 'error',
          path,
          message: localized(
            `The word “${value}” is already used for “${roleLabel(otherRole, 'en')}” in ${languageName(lang, 'en')}. Choose a different word for “${roleLabel(role, 'en')}”.`,
            `کلمهٔ «${value}» قبلاً برای «${roleLabel(otherRole, 'fa')}» در ${languageName(lang, 'fa')} استفاده شده است. برای «${roleLabel(role, 'fa')}» کلمهٔ دیگری انتخاب کنید.`,
          ),
          fix: setKeywordFix(role, lang, suggestion),
        });
      }
    }
  }

  diagnostics.push(...validateTypeDefinitions(language));

  const ops: OperatorFlags = language.operators;
  if (ops.logical) {
    for (const role of Object.keys(language.keywords).sort()) {
      const keyword = language.keywords[role];
      if (!keyword) continue;
      for (const lang of ['en', 'fa'] as const) {
        const value = getSpelling(keyword, lang);
        if (value === 'and' || value === 'or' || value === 'not') {
          const taken = takenKeywords(language, lang, role);
          const base = sanitizeKeyword(
            `${value}_${role}`,
            defaultKeyword(role, lang),
          );
          const suggestion = uniqueKeyword(base, taken);
          diagnostics.push({
            code: 'W1007',
            severity: 'warning',
            path: `keywords.${role}.${lang}`,
            message: localized(
              `“${value}” is a built-in logic word when Logic operators are on. Choose another word or turn Logic off.`,
              `«${value}» وقتی عملگرهای منطقی روشن‌اند یک واژهٔ منطقی درون‌ساخت است. واژهٔ دیگری انتخاب کنید یا منطق را خاموش کنید.`,
            ),
            fix: setKeywordFix(role, lang, suggestion),
          });
        }
      }
    }
  }

  if (!(ops.arithmetic || ops.comparison || ops.logical || ops.assignment)) {
    diagnostics.push({
      code: 'W1003',
      severity: 'warning',
      path: 'operators',
      message: localized(
        'None of the operator groups are turned on. Your language can still use words, but math, comparisons and logic helpers will be unavailable.',
        'هیچ‌کدام از گروه‌های عملگر روشن نیستند. زبان شما هنوز می‌تواند از واژه‌ها استفاده کند، اما ابزارهای ریاضی، مقایسه و منطق در دسترس نخواهند بود.',
      ),
    });
  }

  if (language.features.async && !language.features.functions) {
    diagnostics.push({
      code: 'W1004',
      severity: 'warning',
      path: 'features.async',
      message: localized(
        'Async work needs functions. Turn on functions or switch async off.',
        'کار ناهمگام به توابع نیاز دارد. توابع را روشن کنید یا ناهمگامی را خاموش کنید.',
      ),
      fix: {
        action: { type: 'setFeature', feature: 'functions', value: true },
        label: localized('Turn on functions', 'روشن کردن توابع'),
      },
    });
  }

  if (language.features.nullSafety && language.typing === 'dynamic') {
    diagnostics.push({
      code: 'W1005',
      severity: 'warning',
      path: 'features.nullSafety',
      message: localized(
        'Null safety works best with inferred or strict typing. Switch to inferred typing or turn null safety off.',
        'ایمنی تهی با نوع‌دهی استنتاجی یا سخت‌گیر بهتر کار می‌کند. نوع‌دهی را استنتاجی کنید یا ایمنی تهی را خاموش کنید.',
      ),
      fix: {
        action: { type: 'setTyping', value: 'inferred' },
        label: localized(
          'Switch typing to Inferred',
          'تغییر نوع‌دهی به استنتاجی',
        ),
      },
    });
  }

  if (language.features.generics && language.typing === 'dynamic') {
    diagnostics.push({
      code: 'W1006',
      severity: 'warning',
      path: 'features.generics',
      message: localized(
        'Generics need inferred or strict typing so type checks can help. Switch to inferred typing or turn generics off.',
        'جنریک‌ها به نوع‌دهی استنتاجی یا سخت‌گیر نیاز دارند تا بررسی نوع‌ها کمک کند. نوع‌دهی را استنتاجی کنید یا جنریک‌ها را خاموش کنید.',
      ),
      fix: {
        action: { type: 'setTyping', value: 'inferred' },
        label: localized(
          'Switch typing to Inferred',
          'تغییر نوع‌دهی به استنتاجی',
        ),
      },
    });
  }

  return diagnostics;
}

export function applyFixAction(language: LanguageDefinition, action: FixAction): LanguageDefinition {
  switch (action.type) {
    case 'setName':
      return { ...language, name: action.value };
    case 'setId':
      return { ...language, id: action.value };
    case 'setVersion':
      return { ...language, version: action.value };
    case 'setKeyword': {
      const existing = language.keywords[action.role];
      if (!existing) return language;
      return {
        ...language,
        keywords: {
          ...language.keywords,
          [action.role]: {
            ...existing,
            [action.lang]: action.value,
          },
        },
      };
    }
    case 'addKeyword': {
      if (language.keywords[action.role]) return language;
      return {
        ...language,
        keywords: {
          ...language.keywords,
          [action.role]: { en: action.en, fa: action.fa },
        },
      };
    }
    case 'setFeature': {
      const feature = action.feature as keyof LanguageDefinition['features'];
      if (!(feature in language.features)) return language;
      return {
        ...language,
        features: {
          ...language.features,
          [feature]: action.value,
        },
      };
    }
    case 'setOperator': {
      const operator = action.operator as keyof LanguageDefinition['operators'];
      if (!(operator in language.operators)) return language;
      return {
        ...language,
        operators: { ...language.operators, [operator]: action.value },
      };
    }
    case 'setPack': {
      const pack = action.pack as keyof LanguageDefinition['packs'];
      if (!(pack in language.packs)) return language;
      return {
        ...language,
        packs: { ...language.packs, [pack]: action.value },
      };
    }
    case 'setTyping':
      return { ...language, typing: action.value };
    case 'setTypes':
      return { ...language, types: action.types };
    default:
      return language;
  }
}

export function applyFix(language: LanguageDefinition, fix: FixSuggestion): LanguageDefinition {
  return applyFixAction(language, fix.action);
}

export function hasErrors(diagnostics: Diagnostic[]): boolean {
  return diagnostics.some((diagnostic) => diagnostic.severity === 'error');
}
