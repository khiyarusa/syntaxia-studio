/**
 * Browser-side mirror of the canonical Rust type checker in
 * `crates/syntaxia-types`. Both implementations run the shared
 * `examples/fixtures/type-cases.json` fixtures. Stage 07 unifies via WASM.
 */
import type {
  AstExpr,
  AstStatement,
  LanguageDefinition,
  LocalizedText,
  TypeCheckResult,
  TypeDiagnostic,
  TypeExpr,
} from './bridge/types';
import { parseProgramLocal } from './parser';

type T =
  | { kind: 'number' }
  | { kind: 'text' }
  | { kind: 'boolean' }
  | { kind: 'any' }
  | { kind: 'null' }
  | { kind: 'list'; inner: T }
  | { kind: 'map'; inner: T }
  | { kind: 'struct'; name: string }
  | { kind: 'enum'; name: string }
  | { kind: 'union'; options: T[] }
  | { kind: 'generic'; name: string };

interface FunctionSig {
  typeParams: string[];
  params: T[];
  ret: T;
}

const NUMBER: T = { kind: 'number' };
const TEXT: T = { kind: 'text' };
const BOOLEAN: T = { kind: 'boolean' };
const ANY: T = { kind: 'any' };
const NULL: T = { kind: 'null' };

function typeEquals(a: T, b: T): boolean {
  if (a.kind !== b.kind) return false;
  switch (a.kind) {
    case 'number':
    case 'text':
    case 'boolean':
    case 'any':
    case 'null':
      return true;
    case 'list':
      return typeEquals(a.inner, (b as typeof a).inner);
    case 'map':
      return typeEquals(a.inner, (b as typeof a).inner);
    case 'struct':
    case 'enum':
    case 'generic':
      return a.name === (b as typeof a).name;
    case 'union': {
      const other = b as typeof a;
      return (
        a.options.length === other.options.length &&
        a.options.every((item, index) => typeEquals(item, other.options[index] as T))
      );
    }
  }
}

function localized(en: string, fa: string): LocalizedText {
  return { en, fa };
}

function skipWs(chars: string[], pos: { value: number }) {
  while (pos.value < chars.length && /\s/.test(chars[pos.value] as string)) pos.value += 1;
}

function parseTypeUnion(chars: string[], pos: { value: number }): TypeExpr {
  const options = [parseTypePostfix(chars, pos)];
  for (;;) {
    skipWs(chars, pos);
    if (chars[pos.value] === '|') {
      pos.value += 1;
      options.push(parseTypePostfix(chars, pos));
    } else break;
  }
  return options.length === 1 ? (options[0] as TypeExpr) : { kind: 'union', options };
}

function parseTypePostfix(chars: string[], pos: { value: number }): TypeExpr {
  const base = parseTypePrimary(chars, pos);
  skipWs(chars, pos);
  if (chars[pos.value] === '?') {
    pos.value += 1;
    return { kind: 'nullable', inner: base };
  }
  return base;
}

function parseTypePrimary(chars: string[], pos: { value: number }): TypeExpr {
  skipWs(chars, pos);
  let name = '';
  while (pos.value < chars.length && /[\p{L}\p{N}_]/u.test(chars[pos.value] as string)) {
    name += chars[pos.value];
    pos.value += 1;
  }
  if (!name) throw new Error('type');
  skipWs(chars, pos);
  const args: TypeExpr[] = [];
  if (chars[pos.value] === '<') {
    pos.value += 1;
    for (;;) {
      args.push(parseTypeUnion(chars, pos));
      skipWs(chars, pos);
      if (chars[pos.value] === ',') pos.value += 1;
      else break;
    }
    if (chars[pos.value] !== '>') throw new Error('type');
    pos.value += 1;
  }
  return args.length > 0 ? { kind: 'named', name, args } : { kind: 'named', name };
}

function parseTypeExprString(input: string): TypeExpr | null {
  try {
    const chars = Array.from(input);
    const pos = { value: 0 };
    const expr = parseTypeUnion(chars, pos);
    skipWs(chars, pos);
    return pos.value === chars.length ? expr : null;
  } catch {
    return null;
  }
}

class TypeChecker {
  private language: LanguageDefinition;
  diagnostics: TypeDiagnostic[] = [];
  private scopes: Array<Map<string, T>> = [new Map()];
  private functions = new Map<string, FunctionSig>();
  private checkedFunctions = new Set<string>();
  private inferred = new Map<string, T>();
  private currentLine = 1;
  private currentColumn = 1;
  private currentTypeParams: string[] = [];
  private currentReturn: T | null = null;

  constructor(language: LanguageDefinition) {
    this.language = language;
  }

  private word(role: string): string {
    const item = this.language.keywords[role];
    if (!item) return role;
    const value = this.language.keywordLanguage === 'en' ? item.en : item.fa;
    return value.trim() ? value : role;
  }

  private letExample(name: string, ty: string, value: string): string {
    return `${this.word('let')} ${name}: ${ty} = ${value}`;
  }

  private diag(
    code: string,
    en: string,
    fa: string,
    hint?: [string, string],
    example?: string,
  ) {
    this.diagnostics.push({
      code,
      line: this.currentLine,
      column: this.currentColumn,
      message: localized(en, fa),
      ...(hint ? { hint: localized(hint[0], hint[1]) } : {}),
      ...(example ? { example } : {}),
    });
  }

  formatType(ty: T): string {
    switch (ty.kind) {
      case 'number':
        return 'number';
      case 'text':
        return 'text';
      case 'boolean':
        return 'boolean';
      case 'any':
        return 'any';
      case 'null':
        return 'null';
      case 'list':
        return `list<${this.formatType(ty.inner)}>`;
      case 'map':
        return `map<${this.formatType(ty.inner)}>`;
      case 'struct':
      case 'enum':
      case 'generic':
        return ty.name;
      case 'union': {
        const names = Array.from(
          new Set(
            ty.options
              .map((item) => this.formatType(item))
              .filter((name) => name !== 'null'),
          ),
        ).sort();
        const hasNull = ty.options.some((item) => item.kind === 'null');
        if (hasNull && names.length === 1) return `${names[0]}?`;
        if (hasNull) names.push('null');
        return names.length > 0 ? names.join(' | ') : 'null';
      }
    }
  }

  private makeUnion(options: T[]): T {
    const flat: T[] = [];
    for (const item of options) {
      const parts = item.kind === 'union' ? item.options : [item];
      for (const part of parts) {
        if (!flat.some((existing) => typeEquals(existing, part))) flat.push(part);
      }
    }
    if (flat.length === 1) return flat[0] as T;
    return { kind: 'union', options: flat };
  }

  private nullable(base: T): T {
    return this.language.features.nullSafety ? this.makeUnion([base, NULL]) : base;
  }

  private mergeTypes(items: T[]): T {
    const options: T[] = [];
    for (const item of items) {
      if (item.kind === 'any') return ANY;
      const parts = item.kind === 'union' ? item.options : [item];
      for (const part of parts) {
        if (part.kind === 'any') return ANY;
        if (!options.some((existing) => typeEquals(existing, part))) options.push(part);
      }
    }
    if (options.length === 0) return ANY;
    if (options.length === 1) return options[0] as T;
    return { kind: 'union', options };
  }

  private assignable(expected: T, actual: T): boolean {
    if (typeEquals(expected, actual)) return true;
    if (expected.kind === 'any' || actual.kind === 'any') return true;
    if (!this.language.features.nullSafety && actual.kind === 'null') return true;
    if (expected.kind === 'union') {
      if (actual.kind === 'union') {
        return actual.options.every((option) => this.assignable(expected, option));
      }
      return expected.options.some((option) => this.assignable(option, actual));
    }
    if (actual.kind === 'union') {
      return actual.options.every((option) => this.assignable(expected, option));
    }
    if (expected.kind === 'list' && actual.kind === 'list') {
      return this.assignable(expected.inner, actual.inner);
    }
    if (expected.kind === 'map' && actual.kind === 'map') {
      return this.assignable(expected.inner, actual.inner);
    }
    if (expected.kind === 'struct' && actual.kind === 'struct') {
      return expected.name === actual.name;
    }
    if (expected.kind === 'enum' && actual.kind === 'enum') {
      return expected.name === actual.name;
    }
    if (expected.kind === 'generic' && actual.kind === 'generic') {
      return expected.name === actual.name;
    }
    return expected.kind === 'null' && actual.kind === 'null';
  }

  private checkAssignable(
    expected: T,
    actual: T,
    code: string,
    kindEn: string,
    kindFa: string,
    example?: string,
  ): boolean {
    if (
      actual.kind === 'null' &&
      this.language.features.nullSafety &&
      expected.kind !== 'union' &&
      expected.kind !== 'null' &&
      expected.kind !== 'any'
    ) {
      const expectedText = this.formatType(expected);
      this.diag(
        'E7010',
        `null can't be stored in ${kindEn} “${expectedText}”. Make the type nullable with “${expectedText}?” and check for null before using it.`,
        `مقدار null را نمی‌توان در ${kindFa} «${expectedText}» ذخیره کرد. نوع را nullable کنید («${expectedText}?») و قبل از استفاده مقدار null را بررسی کنید.`,
        [
          'Use if value == null to handle the empty case.',
          'از if value == null برای رسیدگی به حالت خالی استفاده کنید.',
        ],
        example,
      );
      return false;
    }
    if (this.assignable(expected, actual)) return true;
    const expectedText = this.formatType(expected);
    const actualText = this.formatType(actual);
    this.diag(
      code,
      `${kindEn} expects “${expectedText}”, but this value is “${actualText}”. Change the value or the type so they match.`,
      `${kindFa} انتظار «${expectedText}» دارد، اما این مقدار «${actualText}» است. مقدار یا نوع را طوری تغییر دهید که هم‌خوانی داشته باشند.`,
      [
        'Read types from the inside out: list<number> is a list of numbers.',
        'نوع‌ها را از درون به بیرون بخوانید: list<number> فهرستی از عددهاست.',
      ],
      example,
    );
    return false;
  }

  private resolveAnnotation(annotation: TypeExpr): T {
    if (annotation.kind === 'named') return this.resolveNamed(annotation.name, annotation.args ?? []);
    if (annotation.kind === 'nullable') {
      if (!this.language.features.nullSafety) {
        this.diag(
          'E7011',
          'The “?” nullable type marker needs null safety, which is turned off in this language. Turn null safety on in Design choices or remove the “?”.',
          'علامت نوع nullable («?») به ایمنی تهی نیاز دارد که در این زبان خاموش است. ایمنی تهی را در انتخاب‌های طراحی روشن کنید یا «?» را بردارید.',
          [
            'Design choices → Language features → Null safety',
            'انتخاب‌های طراحی → قابلیت‌های زبان → ایمنی تهی',
          ],
          this.letExample('value', 'number?', 'null'),
        );
        return this.resolveAnnotationSilent(annotation.inner);
      }
      return this.nullable(this.resolveAnnotationSilent(annotation.inner));
    }
    const merged: T[] = [];
    for (const option of annotation.options) {
      const resolved = this.resolveAnnotation(option);
      const parts = resolved.kind === 'union' ? resolved.options : [resolved];
      for (const part of parts) {
        if (!merged.some((item) => typeEquals(item, part))) merged.push(part);
      }
    }
    return this.makeUnion(merged);
  }

  private resolveAnnotationSilent(annotation: TypeExpr): T {
    if (annotation.kind === 'named') {
      const name = annotation.name;
      if (name === 'number') return NUMBER;
      if (name === 'text') return TEXT;
      if (name === 'boolean') return BOOLEAN;
      if (name === 'any') return ANY;
      if (name === 'null') return NULL;
      if (name === 'list' || name === 'map') {
        const arg = annotation.args?.[0];
        const inner = arg ? this.resolveAnnotationSilent(arg) : ANY;
        return name === 'list' ? { kind: 'list', inner } : { kind: 'map', inner };
      }
      if (this.language.types.structs.some((item) => item.name === name)) {
        return { kind: 'struct', name };
      }
      if (this.language.types.enums.some((item) => item.name === name)) {
        return { kind: 'enum', name };
      }
      return ANY;
    }
    if (annotation.kind === 'nullable') {
      return this.nullable(this.resolveAnnotationSilent(annotation.inner));
    }
    return this.makeUnion(
      annotation.options.map((item) => this.resolveAnnotationSilent(item)),
    );
  }

  private resolveNamed(name: string, args: TypeExpr[]): T {
    if (this.currentTypeParams.includes(name)) {
      if (args.length > 0) {
        this.diag(
          'E7016',
          `The type parameter “${name}” doesn't take type arguments.`,
          `پارامتر نوع «${name}» آرگومان نوع نمی‌گیرد.`,
        );
      }
      return { kind: 'generic', name };
    }
    if (['number', 'text', 'boolean', 'any', 'null'].includes(name)) {
      if (args.length > 0) {
        this.diag(
          'E7016',
          `The type “${name}” doesn't take type arguments, but got ${args.length}.`,
          `نوع «${name}» آرگومان نوع نمی‌گیرد، اما ${args.length} دریافت شد.`,
        );
      }
      if (name === 'number') return NUMBER;
      if (name === 'text') return TEXT;
      if (name === 'boolean') return BOOLEAN;
      if (name === 'any') return ANY;
      return NULL;
    }
    if (name === 'list' || name === 'map') {
      if (args.length !== 1) {
        this.diag(
          'E7016',
          `“${name}” needs exactly one type argument, like “${name}<number>”, but got ${args.length}.`,
          `«${name}» به دقیقاً یک آرگومان نوع نیاز دارد، مثل «${name}<number>»، اما ${args.length} دریافت شد.`,
          [
            'Write list<number> for a list of numbers.',
            'برای فهرستی از عددها list<number> بنویسید.',
          ],
          this.letExample('items', `${name}<number>`, '[]'),
        );
      }
      const inner = args[0] ? this.resolveAnnotation(args[0]) : ANY;
      return name === 'list' ? { kind: 'list', inner } : { kind: 'map', inner };
    }
    if (this.language.types.structs.some((item) => item.name === name)) {
      if (args.length > 0) {
        this.diag(
          'E7016',
          `The struct type “${name}” doesn't take type arguments.`,
          `نوع ساختار «${name}» آرگومان نوع نمی‌گیرد.`,
        );
      }
      return { kind: 'struct', name };
    }
    if (this.language.types.enums.some((item) => item.name === name)) {
      if (args.length > 0) {
        this.diag(
          'E7016',
          `The enum type “${name}” doesn't take type arguments.`,
          `نوع شمارشی «${name}» آرگومان نوع نمی‌گیرد.`,
        );
      }
      return { kind: 'enum', name };
    }
    const unionDef = this.language.types.unions.find((item) => item.name === name);
    if (unionDef) {
      if (args.length > 0) {
        this.diag(
          'E7016',
          `The union type “${name}” doesn't take type arguments.`,
          `نوع اتحاد «${name}» آرگومان نوع نمی‌گیرد.`,
        );
      }
      const members: T[] = [];
      for (const member of unionDef.types) {
        const expr = parseTypeExprString(member);
        if (!expr) continue;
        const ty = this.resolveAnnotationSilent(expr);
        const parts = ty.kind === 'union' ? ty.options : [ty];
        for (const part of parts) {
          if (!members.some((item) => typeEquals(item, part))) members.push(part);
        }
      }
      return this.makeUnion(members);
    }
    this.diag(
      'E7003',
      `I don't know the type “${name}”. Check the spelling or add it in Design choices → Custom types.`,
      `نوع «${name}» را نمی‌شناسم. املا را بررسی کنید یا آن را در انتخاب‌های طراحی → نوع‌های سفارشی اضافه کنید.`,
      [
        'Built-in types are number, text, boolean, list<...>, map<...> and any.',
        'نوع‌های درون‌ساخت number، text، boolean، list<...>، map<...> و any هستند.',
      ],
      this.letExample('score', 'number', '1'),
    );
    return ANY;
  }

  private define(name: string, ty: T) {
    this.scopes[this.scopes.length - 1]?.set(name, ty);
  }

  private lookup(name: string): T | undefined {
    for (let i = this.scopes.length - 1; i >= 0; i -= 1) {
      const scope = this.scopes[i] as Map<string, T>;
      if (scope.has(name)) return scope.get(name);
    }
    return undefined;
  }

  checkStatements(statements: AstStatement[]) {
    for (const statement of statements) {
      if (statement.kind === 'function') {
        this.currentLine = statement.line;
        this.currentColumn = statement.column;
        this.functions.set(statement.name, this.signatureFor(statement));
      }
    }
    for (const statement of statements) this.checkStatement(statement);
  }

  private signatureFor(statement: Extract<AstStatement, { kind: 'function' }>): FunctionSig {
    const saved = this.currentTypeParams;
    this.currentTypeParams = statement.typeParams ?? [];
    const params: T[] = [];
    statement.params.forEach((param, index) => {
      const annotation = statement.paramTypes?.[index] ?? null;
      if (annotation) {
        params.push(this.resolveAnnotation(annotation));
      } else {
        if (this.language.typing === 'strict') {
          this.diag(
            'E7002',
            `Strict mode needs a type for the parameter “${param}”. Add “: number” or another type after it.`,
            `حالت سخت‌گیر برای پارامتر «${param}» به نوع نیاز دارد. بعد از آن «: number» یا نوع دیگری اضافه کنید.`,
            ['For example: function greet(name: text)', 'برای نمونه: function greet(name: text)'],
            `${this.word('function')} greet(name: text)`,
          );
        }
        params.push(ANY);
      }
    });
    const ret = statement.returnType ? this.resolveAnnotation(statement.returnType) : ANY;
    this.currentTypeParams = saved;
    return { typeParams: statement.typeParams ?? [], params, ret };
  }

  private checkStatement(statement: AstStatement) {
    switch (statement.kind) {
      case 'let': {
        this.currentLine = statement.line;
        this.currentColumn = statement.column;
        const actual = this.inferExpr(statement.value);
        let stored: T;
        if (statement.typeAnnotation) {
          const expected = this.resolveAnnotation(statement.typeAnnotation);
          this.checkAssignable(
            expected,
            actual,
            'E7008',
            'a variable of type',
            'متغیری از نوع',
            this.letExample(statement.name, this.formatType(expected), this.exampleForType(expected)),
          );
          stored = expected;
        } else {
          if (this.language.typing === 'strict') {
            const inferredText = this.formatType(actual);
            this.diag(
              'E7001',
              `Strict mode needs a type for “${statement.name}”. Add “: ${inferredText}” after the name.`,
              `حالت سخت‌گیر برای «${statement.name}» به نوع نیاز دارد. بعد از نام «: ${inferredText}» اضافه کنید.`,
              ['You can also write “: any” to allow any value.', 'می‌توانید «: any» هم بنویسید تا هر مقداری مجاز باشد.'],
              this.letExample(statement.name, inferredText, '1'),
            );
          }
          stored = actual;
        }
        this.define(statement.name, stored);
        if (this.scopes.length === 1) this.inferred.set(statement.name, stored);
        return;
      }
      case 'assign': {
        this.currentLine = statement.line;
        this.currentColumn = statement.column;
        const actual = this.inferExpr(statement.value);
        const expected = this.lookup(statement.name);
        if (!expected) {
          this.diag(
            'E7004',
            `I couldn't find the variable “${statement.name}”. Declare it first with let.`,
            `متغیر «${statement.name}» را پیدا نکردم. اول آن را با let تعریف کنید.`,
            ['Use let before assigning to a new name.', 'قبل از مقداردهی به نام جدید از let استفاده کنید.'],
            this.letExample(statement.name, 'number', '1'),
          );
        } else {
          this.checkAssignable(
            expected,
            actual,
            'E7008',
            'this variable',
            'این متغیر',
            this.letExample(statement.name, this.formatType(expected), this.exampleForType(expected)),
          );
        }
        return;
      }
      case 'indexAssign': {
        this.currentLine = statement.line;
        this.currentColumn = statement.column;
        const indexTy = this.inferExpr(statement.index);
        const valueTy = this.inferExpr(statement.value);
        const expected = this.lookup(statement.name);
        if (!expected) {
          this.diag(
            'E7004',
            `I couldn't find the variable “${statement.name}”. Declare it first with let.`,
            `متغیر «${statement.name}» را پیدا نکردم. اول آن را با let تعریف کنید.`,
            ['Use let before assigning to a new name.', 'قبل از مقداردهی به نام جدید از let استفاده کنید.'],
            this.letExample(statement.name, 'number', '1'),
          );
        } else if (expected.kind === 'list') {
          if (!this.assignable(NUMBER, indexTy)) {
            this.indexError('A list index must be a number', indexTy);
          }
          this.checkAssignable(
            expected.inner,
            valueTy,
            'E7008',
            'this list item',
            'این آیتم فهرست',
            this.letExample('item', this.formatType(expected.inner), this.exampleForType(expected.inner)),
          );
        } else if (expected.kind === 'map') {
          if (!this.assignable(TEXT, indexTy)) {
            this.indexError('A map key must be text', indexTy);
          }
          this.checkAssignable(
            expected.inner,
            valueTy,
            'E7008',
            'this map value',
            'این مقدار نگاشت',
            this.letExample('item', this.formatType(expected.inner), this.exampleForType(expected.inner)),
          );
        } else {
          const text = this.formatType(expected);
          this.diag(
            'E7021',
            `Only lists and maps can be updated by index, not “${text}”.`,
            `فقط فهرست و نگاشت را می‌توان با اندیس به‌روز کرد، نه «${text}» را.`,
          );
        }
        return;
      }
      case 'print': {
        this.currentLine = statement.line;
        this.currentColumn = statement.column;
        this.inferExpr(statement.value);
        return;
      }
      case 'if': {
        this.currentLine = statement.line;
        this.currentColumn = statement.column;
        this.inferExpr(statement.condition);
        for (const item of statement.thenBranch) this.checkStatement(item);
        for (const item of statement.elseBranch) this.checkStatement(item);
        return;
      }
      case 'while': {
        this.currentLine = statement.line;
        this.currentColumn = statement.column;
        this.inferExpr(statement.condition);
        for (const item of statement.body) this.checkStatement(item);
        return;
      }
      case 'function': {
        this.currentLine = statement.line;
        this.currentColumn = statement.column;
        if (this.checkedFunctions.has(statement.name)) return;
        this.checkedFunctions.add(statement.name);
        let sig = this.functions.get(statement.name);
        if (!sig) {
          sig = this.signatureFor(statement);
          this.functions.set(statement.name, sig);
        }
        const savedReturn = this.currentReturn;
        const savedParams = this.currentTypeParams;
        this.currentTypeParams = sig.typeParams;
        this.currentReturn = sig.ret;
        this.scopes.push(new Map());
        statement.params.forEach((param, index) => {
          this.define(param, sig!.params[index] ?? ANY);
        });
        for (const item of statement.body) this.checkStatement(item);
        this.scopes.pop();
        this.currentReturn = savedReturn;
        this.currentTypeParams = savedParams;
        return;
      }
      case 'return': {
        this.currentLine = statement.line;
        this.currentColumn = statement.column;
        const actual = statement.value ? this.inferExpr(statement.value) : NULL;
        if (this.currentReturn) {
          const expected = this.currentReturn;
          this.checkAssignable(
            expected,
            actual,
            'E7014',
            'the function return type',
            'نوع بازگشتی تابع',
            `${this.word('return')} ${this.exampleForType(expected)}`,
          );
        }
        return;
      }
      case 'error':
        return;
    }
  }

  private exampleForType(ty: T): string {
    switch (ty.kind) {
      case 'number':
        return '1';
      case 'text':
        return '"hello"';
      case 'boolean':
        return this.word('true');
      case 'list':
        return '[]';
      case 'map':
        return '{ "key": 1 }';
      case 'struct': {
        const def = this.language.types.structs.find((item) => item.name === ty.name);
        if (!def) return ty.name;
        const fields = def.fields.map((field) => {
          const expr = parseTypeExprString(field.type);
          const fieldTy = expr ? this.resolveAnnotationSilent(expr) : ANY;
          return `${field.name}: ${this.exampleForType(fieldTy)}`;
        });
        return `${ty.name} { ${fields.join(', ')} }`;
      }
      case 'enum': {
        const def = this.language.types.enums.find((item) => item.name === ty.name);
        return def ? `${ty.name}.${def.variants[0] ?? 'A'}` : ty.name;
      }
      default:
        return 'null';
    }
  }

  private inferExpr(expr: AstExpr): T {
    switch (expr.kind) {
      case 'number':
        return NUMBER;
      case 'string':
        return TEXT;
      case 'boolean':
        return BOOLEAN;
      case 'null':
        return NULL;
      case 'error':
        return ANY;
      case 'identifier': {
        const ty = this.lookup(expr.name);
        if (ty) return ty;
        this.diag(
          'E7004',
          `I couldn't find the variable “${expr.name}”. Declare it first with let or check the spelling.`,
          `متغیر «${expr.name}» را پیدا نکردم. اول آن را با let تعریف کنید یا املا را بررسی کنید.`,
          ['Names are case-sensitive.', 'نام‌ها به بزرگی و کوچکی حرف حساس‌اند.'],
          this.letExample(expr.name, 'number', '1'),
        );
        return ANY;
      }
      case 'list':
        return { kind: 'list', inner: this.mergeTypes(expr.items.map((item) => this.inferExpr(item))) };
      case 'map':
        return {
          kind: 'map',
          inner: this.mergeTypes(expr.entries.map((entry) => this.inferExpr(entry.value))),
        };
      case 'unary': {
        const ty = this.inferExpr(expr.operand);
        if (expr.op === '-') {
          if (!this.assignable(NUMBER, ty)) this.operatorError('-', NUMBER, ty);
          return NUMBER;
        }
        return BOOLEAN;
      }
      case 'binary': {
        if (['and', 'or', '==', '!='].includes(expr.op)) {
          this.inferExpr(expr.left);
          this.inferExpr(expr.right);
          return BOOLEAN;
        }
        const left = this.inferExpr(expr.left);
        const right = this.inferExpr(expr.right);
        return this.inferBinary(expr.op, left, right);
      }
      case 'call':
        return this.checkCall(expr.callee, expr.args.map((arg) => this.inferExpr(arg)));
      case 'index': {
        const target = this.inferExpr(expr.target);
        const index = this.inferExpr(expr.index);
        if (target.kind === 'list') {
          if (!this.assignable(NUMBER, index)) this.indexError('A list index must be a number', index);
          return target.inner;
        }
        if (target.kind === 'text') {
          if (!this.assignable(NUMBER, index)) this.indexError('A text index must be a number', index);
          return TEXT;
        }
        if (target.kind === 'map') {
          if (!this.assignable(TEXT, index)) this.indexError('A map key must be text', index);
          return target.inner;
        }
        if (target.kind === 'any') return ANY;
        const text = this.formatType(target);
        this.diag(
          'E7020',
          `Only lists, maps and text can be indexed, not “${text}”.`,
          `فقط فهرست، نگاشت و متن را می‌توان اندیس‌گذاری کرد، نه «${text}» را.`,
        );
        return ANY;
      }
      case 'member': {
        if (expr.target.kind === 'identifier') {
          const name = expr.target.name;
          const enumDef = this.language.types.enums.find((item) => item.name === name);
          if (enumDef) {
            if (enumDef.variants.includes(expr.property)) return { kind: 'enum', name };
            this.diag(
              'E7013',
              `The enum “${name}” has no variant called “${expr.property}”.`,
              `شمارشی «${name}» حالتی به نام «${expr.property}» ندارد.`,
              [
                'Pick one of the variants defined in Custom types.',
                'یکی از حالت‌های تعریف‌شده در نوع‌های سفارشی را انتخاب کنید.',
              ],
              `${this.word('let')} mood: ${name}.${enumDef.variants[0] ?? 'A'}`,
            );
            return { kind: 'enum', name };
          }
        }
        const target = this.inferExpr(expr.target);
        if (target.kind === 'struct') {
          const def = this.language.types.structs.find((item) => item.name === target.name);
          const field = def?.fields.find((item) => item.name === expr.property);
          if (field) {
            const parsed = parseTypeExprString(field.type);
            return parsed ? this.resolveAnnotationSilent(parsed) : ANY;
          }
          this.diag(
            'E7013',
            `The struct “${target.name}” has no field called “${expr.property}”.`,
            `ساختار «${target.name}» فیلدی به نام «${expr.property}» ندارد.`,
            [
              'Use one of the fields defined for this struct.',
              'از فیلدهای تعریف‌شدهٔ این ساختار استفاده کنید.',
            ],
            this.letExample(
              'value',
              'number',
              `item.${def?.fields[0]?.name ?? 'field'}`,
            ),
          );
          return ANY;
        }
        if (target.kind === 'any') return ANY;
        const text = this.formatType(target);
        this.diag(
          'E7013',
          `I can't read the field “${expr.property}” from “${text}”. Only structs have fields.`,
          `نمی‌توانم فیلد «${expr.property}» را از «${text}» بخوانم. فقط ساختارها فیلد دارند.`,
        );
        return ANY;
      }
      case 'struct': {
        const definition = this.language.types.structs.find((item) => item.name === expr.typeName);
        if (!definition) {
          this.diag(
            'E7012',
            `I couldn't find a struct called “${expr.typeName}”. Add it in Design choices → Custom types or check the spelling.`,
            `ساختاری به نام «${expr.typeName}» پیدا نکردم. آن را در انتخاب‌های طراحی → نوع‌های سفارشی اضافه کنید یا املا را بررسی کنید.`,
          );
          for (const entry of expr.fields) this.inferExpr(entry.value);
          return ANY;
        }
        const seen = new Set<string>();
        for (const entry of expr.fields) {
          const valueTy = this.inferExpr(entry.value);
          if (seen.has(entry.key)) {
            this.diag(
              'E7012',
              `The field “${entry.key}” was given more than once.`,
              `فیلد «${entry.key}» بیش از یک بار مقدار گرفت.`,
            );
            continue;
          }
          seen.add(entry.key);
          const field = definition.fields.find((item) => item.name === entry.key);
          if (!field) {
            this.diag(
              'E7012',
              `The struct “${expr.typeName}” has no field called “${entry.key}”.`,
              `ساختار «${expr.typeName}» فیلدی به نام «${entry.key}» ندارد.`,
              undefined,
              `${expr.typeName} { ${definition.fields[0]?.name ?? 'field'}: 1 }`,
            );
            continue;
          }
          const parsed = parseTypeExprString(field.type);
          const expected = parsed ? this.resolveAnnotationSilent(parsed) : ANY;
          this.checkAssignable(
            expected,
            valueTy,
            'E7012',
            'the struct field',
            'فیلد ساختار',
            `${expr.typeName} { ${field.name}: ${this.exampleForType(expected)} }`,
          );
        }
        for (const field of definition.fields) {
          if (seen.has(field.name)) continue;
          const parsed = parseTypeExprString(field.type);
          const expected = parsed ? this.resolveAnnotationSilent(parsed) : ANY;
          this.diag(
            'E7012',
            `The struct “${expr.typeName}” needs a value for the field “${field.name}”.`,
            `ساختار «${expr.typeName}» به مقداری برای فیلد «${field.name}» نیاز دارد.`,
            undefined,
            `${expr.typeName} { ${field.name}: ${this.exampleForType(expected)} }`,
          );
        }
        return { kind: 'struct', name: expr.typeName };
      }
    }
  }

  private indexError(ruleEn: string, actual: T) {
    const actualText = this.formatType(actual);
    this.diag(
      'E7020',
      `${ruleEn}, but got “${actualText}”.`,
      `${ruleEn}، اما «${actualText}» دریافت شد.`,
      [
        'Use whole numbers for lists/text and text keys for maps.',
        'برای فهرست و متن از عدد صحیح و برای نگاشت از کلید متنی استفاده کنید.',
      ],
      this.letExample('item', 'number', 'items[0]'),
    );
  }

  private operatorError(op: string, expected: T, actual: T) {
    const expectedText = this.formatType(expected);
    const actualText = this.formatType(actual);
    this.diag(
      'E7009',
      `The operator “${op}” needs “${expectedText}”, but got “${actualText}”. Change one of the values so both sides use the same kind of type.`,
      `عملگر «${op}» به «${expectedText}» نیاز دارد، اما «${actualText}» دریافت شد. یکی از مقدارها را طوری تغییر دهید که دو طرف از یک نوع باشند.`,
      [
        'Numbers work with + - * / %, and text joins only with text + text.',
        'عددها با + - * / % کار می‌کنند و متن فقط با متن + متن الحاق می‌شود.',
      ],
      this.letExample('result', expectedText, '1'),
    );
  }

  private inferBinary(op: string, left: T, right: T): T {
    if (op === '+') {
      if (
        (left.kind === 'number' && right.kind === 'number') ||
        (left.kind === 'any' && right.kind === 'any')
      ) {
        return NUMBER;
      }
      if (
        (left.kind === 'text' && (right.kind === 'text' || right.kind === 'any')) ||
        (left.kind === 'any' && right.kind === 'text')
      ) {
        return TEXT;
      }
      if (
        (left.kind === 'number' && right.kind === 'any') ||
        (left.kind === 'any' && right.kind === 'number')
      ) {
        return NUMBER;
      }
      const leftKnown = left.kind === 'number' || left.kind === 'text';
      const expected = leftKnown ? left : right;
      const actual = leftKnown ? right : left;
      this.operatorError('+', expected, actual);
      return expected;
    }
    if (['-', '*', '/', '%'].includes(op)) {
      if (
        (left.kind === 'number' || left.kind === 'any') &&
        (right.kind === 'number' || right.kind === 'any')
      ) {
        return NUMBER;
      }
      const leftKnown = left.kind === 'number' || left.kind === 'any';
      this.operatorError(op, NUMBER, leftKnown ? right : left);
      return NUMBER;
    }
    if (['<', '<=', '>', '>='].includes(op)) {
      if (left.kind === 'any' || right.kind === 'any') return BOOLEAN;
      if (
        (left.kind === 'number' && right.kind === 'number') ||
        (left.kind === 'text' && right.kind === 'text')
      ) {
        return BOOLEAN;
      }
      const actual = left.kind === 'number' || left.kind === 'text' ? right : left;
      this.operatorError(op, NUMBER, actual);
      return BOOLEAN;
    }
    return ANY;
  }

  private checkCall(callee: string, args: T[]): T {
    const sig = this.functions.get(callee);
    if (sig) {
      if (args.length !== sig.params.length) {
        this.diag(
          'E7006',
          `The function “${callee}” needs ${sig.params.length} value(s), but got ${args.length}.`,
          `تابع «${callee}» به ${sig.params.length} مقدار نیاز دارد، اما ${args.length} دریافت شد.`,
          undefined,
          `${this.word('function')} ${callee}(...)`,
        );
        return sig.ret;
      }
      const genericMap = new Map<string, T>();
      args.forEach((arg, index) => {
        const param = sig.params[index] ?? ANY;
        if (sig.typeParams.length === 0) {
          this.checkAssignable(
            param,
            arg,
            'E7007',
            'the function argument',
            'آرگومان تابع',
            this.letExample('value', this.formatType(param), this.exampleForType(param)),
          );
        } else if (!this.bindGeneric(param, arg, genericMap)) {
          const expectedText = this.formatType(param);
          const actualText = this.formatType(arg);
          this.diag(
            'E7007',
            `The argument ${index + 1} of “${callee}” expects “${expectedText}”, but got “${actualText}”.`,
            `آرگومان ${index + 1} تابع «${callee}» انتظار «${expectedText}» دارد، اما «${actualText}» دریافت شد.`,
            ['Match the argument type with the parameter type.', 'نوع آرگومان را با نوع پارامتر هم‌خوان کنید.'],
          );
        }
      });
      return this.substitute(sig.ret, genericMap);
    }
    if (callee === 'len') {
      if (args.length !== 1) {
        this.diag(
          'E7006',
          `len needs 1 value, but got ${args.length}.`,
          `len به ۱ مقدار نیاز دارد، اما ${args.length} دریافت شد.`,
        );
        return NUMBER;
      }
      const arg = args[0] as T;
      if (['list', 'map', 'text', 'any'].includes(arg.kind)) return NUMBER;
      const text = this.formatType(arg);
      this.diag(
        'E7007',
        `len works on lists, maps and text strings, but got “${text}”.`,
        `len روی فهرست، نگاشت و رشتهٔ متنی کار می‌کند، اما «${text}» دریافت شد.`,
        undefined,
        `${this.word('let')} n = len("hello")`,
      );
      return NUMBER;
    }
    if (callee === 'typeOf') {
      return this.checkBuiltinCall(callee, args, ['any'], TEXT);
    }
    if (callee === 'assert') {
      return this.checkBuiltinCall(callee, args, ['any', 'text'], BOOLEAN);
    }
    if (callee === 'error') {
      return this.checkBuiltinCall(callee, args, ['text'], ANY);
    }
    if (callee === 'random') {
      return this.checkBuiltinCall(callee, args, ['number'], NUMBER);
    }
    if (callee === 'randomInt') {
      return this.checkBuiltinCall(callee, args, ['number', 'number', 'number'], NUMBER);
    }
    if (callee === 'push') {
      return this.checkBuiltinCall(callee, args, ['list', 'any'], {
        kind: 'list',
        inner: ANY,
      });
    }
    if (callee === 'reverse' || callee === 'sort') {
      return this.checkBuiltinCall(callee, args, ['list'], { kind: 'list', inner: ANY });
    }
    if (callee === 'slice') {
      return this.checkBuiltinCall(callee, args, ['list', 'number', 'number'], {
        kind: 'list',
        inner: ANY,
      });
    }
    if (callee === 'indexOf') {
      return this.checkBuiltinCall(callee, args, ['list', 'any'], NUMBER);
    }
    if (callee === 'keys' || callee === 'values') {
      return this.checkBuiltinCall(callee, args, ['map'], { kind: 'list', inner: ANY });
    }
    if (callee === 'hasKey') {
      return this.checkBuiltinCall(callee, args, ['map', 'text'], BOOLEAN);
    }
    if (callee === 'get') {
      return this.checkBuiltinCall(callee, args, ['map', 'text', 'any'], ANY);
    }
    if (['abs', 'floor', 'ceil', 'round', 'sqrt'].includes(callee)) {
      return this.checkBuiltinCall(callee, args, ['number'], NUMBER);
    }
    if (callee === 'min' || callee === 'max' || callee === 'pow') {
      return this.checkBuiltinCall(callee, args, ['number', 'number'], NUMBER);
    }
    if (callee === 'clamp') {
      return this.checkBuiltinCall(callee, args, ['number', 'number', 'number'], NUMBER);
    }
    if (['upper', 'lower', 'trim'].includes(callee)) {
      return this.checkBuiltinCall(callee, args, ['text'], TEXT);
    }
    if (['contains', 'startsWith', 'endsWith'].includes(callee)) {
      return this.checkBuiltinCall(callee, args, ['text', 'text'], BOOLEAN);
    }
    if (callee === 'replace') {
      return this.checkBuiltinCall(callee, args, ['text', 'text', 'text'], TEXT);
    }
    if (callee === 'split') {
      return this.checkBuiltinCall(callee, args, ['text', 'text'], { kind: 'list', inner: TEXT });
    }
    if (callee === 'join') {
      return this.checkBuiltinCall(callee, args, ['list', 'text'], TEXT);
    }
    if (callee === 'substring') {
      return this.checkBuiltinCall(callee, args, ['text', 'number', 'number'], TEXT);
    }
    if (callee === 'toJson') {
      return this.checkBuiltinCall(callee, args, ['any'], TEXT);
    }
    if (callee === 'fromJson') {
      return this.checkBuiltinCall(callee, args, ['text'], ANY);
    }
    if (callee === 'toJalali' || callee === 'toGregorian') {
      return this.checkBuiltinCall(callee, args, ['number', 'number', 'number'], TEXT);
    }
    if (callee === 'isJalaliLeap') {
      return this.checkBuiltinCall(callee, args, ['number'], BOOLEAN);
    }
    if (['sha256', 'base64Encode', 'base64Decode'].includes(callee)) {
      return this.checkBuiltinCall(callee, args, ['text'], TEXT);
    }
    if (callee === 'distance') {
      return this.checkBuiltinCall(
        callee,
        args,
        ['number', 'number', 'number', 'number'],
        NUMBER,
      );
    }
    if (callee === 'lerp') {
      return this.checkBuiltinCall(callee, args, ['number', 'number', 'number'], NUMBER);
    }
    if (callee === 'sign') {
      return this.checkBuiltinCall(callee, args, ['number'], NUMBER);
    }
    if (callee === 'rectOverlap') {
      return this.checkBuiltinCall(
        callee,
        args,
        Array(8).fill('number') as Array<'number'>,
        BOOLEAN,
      );
    }
    if (callee === 'circleOverlap') {
      return this.checkBuiltinCall(
        callee,
        args,
        Array(6).fill('number') as Array<'number'>,
        BOOLEAN,
      );
    }
    if (callee === 'sprite') {
      return this.checkBuiltinCall(
        callee,
        args,
        ['number', 'number', 'number', 'text', 'text'],
        { kind: 'map', inner: ANY },
      );
    }
    if (callee === 'panel') {
      return this.checkBuiltinCall(callee, args, ['text', 'number', 'number'], {
        kind: 'map',
        inner: ANY,
      });
    }
    if (callee === 'button') {
      return this.checkBuiltinCall(
        callee,
        args,
        ['text', 'number', 'number', 'number', 'number'],
        { kind: 'map', inner: ANY },
      );
    }
    if (callee === 'textInput') {
      return this.checkBuiltinCall(callee, args, ['text', 'text'], {
        kind: 'map',
        inner: ANY,
      });
    }
    if (callee === 'checkbox') {
      return this.checkBuiltinCall(callee, args, ['text', 'boolean'], {
        kind: 'map',
        inner: ANY,
      });
    }
    if (callee === 'readFile' || callee === 'writeFile' || callee === 'fetch') {
      const expectedCount = callee === 'writeFile' ? 2 : 1;
      if (args.length !== expectedCount) {
        this.diag(
          'E7006',
          `${callee} needs ${expectedCount} value(s), but got ${args.length}.`,
          `${callee} به ${expectedCount} مقدار نیاز دارد، اما ${args.length} دریافت شد.`,
        );
      }
      args.slice(0, expectedCount).forEach((arg, index) => {
        if (!['text', 'any'].includes(arg.kind)) {
          const text = this.formatType(arg);
          this.diag(
            'E7007',
            `${callee} needs text for argument ${index + 1}, but got “${text}”.`,
            `${callee} برای آرگومان ${index + 1} به متن نیاز دارد، اما «${text}» دریافت شد.`,
          );
        }
      });
      return callee === 'writeFile' ? BOOLEAN : TEXT;
    }
    this.diag(
      'E7005',
      `I couldn't find a function called “${callee}”. Check the spelling or declare it with a function block.`,
      `تابعی به نام «${callee}» پیدا نکردم. املا را بررسی کنید یا آن را با بلاک تابع تعریف کنید.`,
      [
        'Built-in helpers include len, typeOf, math, strings, JSON, dates, crypto, readFile, writeFile and fetch. Turn packs on in Library packs.',
        'تابع‌های داخلی شامل len، typeOf، ریاضی، رشته‌ها، JSON، تاریخ، رمزنگاری، readFile، writeFile و fetch هستند. بسته‌ها را در بسته‌های کتابخانه روشن کنید.',
      ],
      `${this.word('function')} ${callee}(...)`,
    );
    return ANY;
  }

  private checkBuiltinCall(
    callee: string,
    args: T[],
    params: Array<'number' | 'text' | 'boolean' | 'list' | 'map' | 'any'>,
    ret: T,
  ): T {
    if (args.length !== params.length) {
      this.diag(
        'E7006',
        `${callee} needs ${params.length} value(s), but got ${args.length}.`,
        `${callee} به ${params.length} مقدار نیاز دارد، اما ${args.length} دریافت شد.`,
      );
      return ret;
    }
    params.forEach((expected, index) => {
      const arg = args[index] as T;
      if (expected === 'any' || arg.kind === 'any') return;
      if (expected === 'list') {
        if (arg.kind === 'list') return;
      } else if (expected === 'map') {
        if (arg.kind === 'map') return;
      } else if (arg.kind === expected) {
        return;
      }
      const actualText = this.formatType(arg);
      const expectedEn = expected === 'list' || expected === 'map' ? `a ${expected}` : expected;
      const expectedFa =
        expected === 'list'
          ? 'فهرست'
          : expected === 'map'
            ? 'نگاشت'
            : expected === 'number'
              ? 'عدد'
              : expected === 'boolean'
                ? 'درست یا نادرست'
                : 'متن';
      this.diag(
        'E7007',
        `${callee} needs ${expectedEn} for argument ${index + 1}, but got “${actualText}”.`,
        `${callee} برای آرگومان ${index + 1} به ${expectedFa} نیاز دارد، اما «${actualText}» دریافت شد.`,
      );
    });
    return ret;
  }

  private bindGeneric(param: T, arg: T, map: Map<string, T>): boolean {
    if (param.kind === 'generic') {
      const existing = map.get(param.name);
      if (existing) return this.assignable(existing, arg);
      map.set(param.name, arg);
      return true;
    }
    if (param.kind === 'list') {
      if (arg.kind === 'list') return this.bindGeneric(param.inner, arg.inner, map);
      return arg.kind === 'any';
    }
    if (param.kind === 'map') {
      if (arg.kind === 'map') return this.bindGeneric(param.inner, arg.inner, map);
      return arg.kind === 'any';
    }
    if (param.kind === 'union') {
      if (arg.kind === 'union') {
        return arg.options.every((option) => this.bindGeneric(param, option, map));
      }
      return param.options.some((option) => {
        const trial = new Map(map);
        if (this.bindGeneric(option, arg, trial)) {
          for (const [key, value] of trial) map.set(key, value);
          return true;
        }
        return false;
      });
    }
    return this.assignable(param, arg);
  }

  private substitute(ty: T, map: Map<string, T>): T {
    if (ty.kind === 'generic') return map.get(ty.name) ?? ANY;
    if (ty.kind === 'list') return { kind: 'list', inner: this.substitute(ty.inner, map) };
    if (ty.kind === 'map') return { kind: 'map', inner: this.substitute(ty.inner, map) };
    if (ty.kind === 'union') {
      return this.makeUnion(ty.options.map((option) => this.substitute(option, map)));
    }
    return ty;
  }
}

export function checkTypesLocal(
  language: LanguageDefinition,
  source: string,
): TypeCheckResult {
  if (language.typing === 'dynamic') {
    return { ok: true, mode: 'dynamic', diagnostics: [], inferred: {} };
  }
  const parsed = parseProgramLocal(language, source);
  if (parsed.diagnostics.length > 0) {
    return {
      ok: false,
      mode: language.typing,
      diagnostics: parsed.diagnostics.map((diagnostic) => ({
        code: diagnostic.code,
        line: diagnostic.line,
        column: diagnostic.column,
        message: diagnostic.message,
        ...(diagnostic.hint ? { hint: diagnostic.hint } : {}),
      })),
      inferred: {},
    };
  }
  const checker = new TypeChecker(language);
  checker.checkStatements(parsed.program.statements);
  const diagnostics = checker.diagnostics
    .slice()
    .sort((a, b) => a.line - b.line || a.column - b.column);
  const inferredEntries = (
    checker as unknown as { inferred: Map<string, T> }
  ).inferred;
  const inferred: Record<string, string> = {};
  for (const key of Array.from(inferredEntries.keys()).sort()) {
    inferred[key] = checker.formatType(inferredEntries.get(key) as T);
  }
  return {
    ok: diagnostics.length === 0,
    mode: language.typing,
    diagnostics,
    inferred,
  };
}
