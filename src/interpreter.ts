/**
 * Browser-side mirror of the canonical Rust interpreter in
 * `crates/syntaxia-interpreter`. Both implementations run the shared
 * `examples/fixtures/interpreter-cases.json` file so output, variables,
 * diagnostics and trace semantics stay in lockstep. Stage 07 will unify
 * them through WASM.
 */
import type {
  AstExpr,
  AstStatement,
  LanguageDefinition,
  ParseDiagnostic,
  RunOptions,
  RunResult,
  RuntimeDiagnostic,
  TraceStep,
} from './bridge/types';
import { parseProgramLocal } from './parser';
import {
  StdlibError,
  base64DecodeText,
  base64EncodeText,
  isJalaliLeap,
  roundHalfAway,
  sha256Hex,
  toGregorianText,
  toJalaliText,
} from './stdlib';

const DEFAULT_MAX_STEPS = 5000;
const MAX_CALL_DEPTH = 100;

type Value =
  | { kind: 'number'; value: number }
  | { kind: 'string'; value: string }
  | { kind: 'boolean'; value: boolean }
  | { kind: 'list'; items: Value[] }
  | { kind: 'map'; entries: Map<string, Value> }
  | { kind: 'function'; fn: FunctionValue }
  | { kind: 'struct'; typeName: string; fields: Map<string, Value> }
  | { kind: 'enum'; typeName: string; variant: string }
  | { kind: 'null' };

interface FunctionValue {
  name: string;
  params: string[];
  body: AstStatement[];
}

type Flow = { returned: true; value: Value } | null;

class RuntimeFailure extends Error {
  diagnostic: RuntimeDiagnostic;
  constructor(diagnostic: RuntimeDiagnostic) {
    super(diagnostic.code);
    this.diagnostic = diagnostic;
  }
}

function formatNumber(value: number): string {
  if (value === 0) return '0';
  return String(value);
}

function quoteString(text: string): string {
  const escaped = text
    .replaceAll('\\', '\\\\')
    .replaceAll('"', '\\"')
    .replaceAll('\n', '\\n')
    .replaceAll('\r', '\\r')
    .replaceAll('\t', '\\t');
  return `"${escaped}"`;
}

function sortedKeys(entries: Iterable<string>): string[] {
  return Array.from(entries).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

function displayValue(value: Value, nested = false): string {
  switch (value.kind) {
    case 'number':
      return formatNumber(value.value);
    case 'string':
      return nested ? quoteString(value.value) : value.value;
    case 'boolean':
      return value.value ? 'true' : 'false';
    case 'list':
      return `[${value.items.map((item) => displayValue(item, true)).join(', ')}]`;
    case 'map': {
      const parts = sortedKeys(value.entries.keys()).map(
        (key) => `${quoteString(key)}: ${displayValue(value.entries.get(key) as Value, true)}`,
      );
      return `{${parts.join(', ')}}`;
    }
    case 'function':
      return `<function ${value.fn.name}>`;
    case 'struct': {
      const parts = sortedKeys(value.fields.keys()).map(
        (key) => `${key}: ${displayValue(value.fields.get(key) as Value, true)}`,
      );
      return `${value.typeName} { ${parts.join(', ')} }`;
    }
    case 'enum':
      return `${value.typeName}.${value.variant}`;
    case 'null':
      return 'null';
  }
}

function truthy(value: Value): boolean {
  switch (value.kind) {
    case 'number':
      return value.value !== 0 && !Number.isNaN(value.value);
    case 'string':
      return value.value.length > 0;
    case 'boolean':
      return value.value;
    case 'list':
      return value.items.length > 0;
    case 'map':
      return value.entries.size > 0;
    case 'function':
    case 'struct':
    case 'enum':
      return true;
    case 'null':
      return false;
  }
}

function typeName(value: Value): string {
  switch (value.kind) {
    case 'number':
      return 'number';
    case 'string':
      return 'text';
    case 'boolean':
      return 'boolean';
    case 'list':
      return 'list';
    case 'map':
      return 'map';
    case 'function':
      return 'function';
    case 'struct':
      return 'struct';
    case 'enum':
      return 'enum';
    case 'null':
      return 'nothing';
  }
}

function valuesEqual(left: Value, right: Value): boolean {
  if (left.kind !== right.kind) return false;
  switch (left.kind) {
    case 'number':
      return left.value === (right as typeof left).value;
    case 'string':
      return left.value === (right as typeof left).value;
    case 'boolean':
      return left.value === (right as typeof left).value;
    case 'null':
      return true;
    case 'list': {
      const other = right as typeof left;
      return (
        left.items.length === other.items.length &&
        left.items.every((item, index) => valuesEqual(item, other.items[index] as Value))
      );
    }
    case 'map': {
      const other = right as typeof left;
      if (left.entries.size !== other.entries.size) return false;
      for (const [key, value] of left.entries) {
        const otherValue = other.entries.get(key);
        if (!otherValue || !valuesEqual(value, otherValue)) return false;
      }
      return true;
    }
    case 'function': {
      const other = right as typeof left;
      return (
        left.fn.name === other.fn.name &&
        left.fn.params.length === other.fn.params.length &&
        left.fn.params.every((param, index) => param === other.fn.params[index])
      );
    }
    case 'struct': {
      const other = right as typeof left;
      if (left.typeName !== other.typeName) return false;
      if (left.fields.size !== other.fields.size) return false;
      for (const [key, value] of left.fields) {
        const otherValue = other.fields.get(key);
        if (!otherValue || !valuesEqual(value, otherValue)) return false;
      }
      return true;
    }
    case 'enum': {
      const other = right as typeof left;
      return left.typeName === other.typeName && left.variant === other.variant;
    }
  }
}


function seededStep(seed: number): number {
  let x = (seed & 0x7fffffff) >>> 0;
  if (x === 0) x = 0x6d2b79f5;
  x = (x ^ ((x << 13) >>> 0)) >>> 0;
  x = (x ^ (x >>> 17)) >>> 0;
  x = (x ^ ((x << 5) >>> 0)) >>> 0;
  return x >>> 0;
}

function compareText(left: string, right: string): number {
  const a = Array.from(left);
  const b = Array.from(right);
  const length = Math.min(a.length, b.length);
  for (let index = 0; index < length; index += 1) {
    const diff = (a[index] as string).codePointAt(0)! - (b[index] as string).codePointAt(0)!;
    if (diff !== 0) return diff < 0 ? -1 : 1;
  }
  return a.length - b.length;
}

const PACK_LABELS: Record<string, [string, string]> = {
  core: ['Core helpers', 'کمک‌کننده‌های هسته'],
  math: ['Math', 'ریاضی'],
  strings: ['Strings', 'رشته‌های متنی'],
  lists: ['Lists & maps', 'فهرست‌ها و نگاشت‌ها'],
  json: ['JSON', 'JSON'],
  dates: ['Dates & Jalali', 'تاریخ و جلالی'],
  files: ['Files', 'فایل‌ها'],
  http: ['HTTP', 'HTTP'],
  games: ['Games 2D', 'بازی‌های دوبعدی'],
  ui: ['UI windows', 'پنجره‌های رابط کاربری'],
  crypto: ['Crypto basics', 'مبانی رمزنگاری'],
};

function escapeJsonString(text: string): string {
  let out = '"';
  for (const ch of text) {
    const code = ch.codePointAt(0) as number;
    if (ch === '"') out += '\\"';
    else if (ch === '\\') out += '\\\\';
    else if (ch === '\b') out += '\\b';
    else if (ch === '\f') out += '\\f';
    else if (ch === '\n') out += '\\n';
    else if (ch === '\r') out += '\\r';
    else if (ch === '\t') out += '\\t';
    else if (code < 0x20) out += `\\u${code.toString(16).padStart(4, '0')}`;
    else out += ch;
  }
  return `${out}"`;
}

function jsonStringifyValue(value: Value, depth = 0): string {
  if (depth > 64) {
    throw new StdlibError(
      'E6023',
      'toJson stopped because the value is nested too deeply.',
      'toJson به دلیل تودرتویی بیش از حد مقدار متوقف شد.',
    );
  }
  switch (value.kind) {
    case 'number':
      if (!Number.isFinite(value.value)) {
        throw new StdlibError(
          'E6023',
          'toJson needs finite numbers; this number is not finite.',
          'toJson به عددهای متناهی نیاز دارد؛ این عدد متناهی نیست.',
        );
      }
      return formatNumber(value.value);
    case 'string':
      return escapeJsonString(value.value);
    case 'boolean':
      return value.value ? 'true' : 'false';
    case 'null':
      return 'null';
    case 'list':
      return `[${value.items.map((item) => jsonStringifyValue(item, depth + 1)).join(',')}]`;
    case 'map': {
      const parts = sortedKeys(value.entries.keys()).map(
        (key) =>
          `${escapeJsonString(key)}:${jsonStringifyValue(value.entries.get(key) as Value, depth + 1)}`,
      );
      return `{${parts.join(',')}}`;
    }
    default:
      throw new StdlibError(
        'E6023',
        'toJson can write numbers, text, true/false, null, lists and maps.',
        'toJson می‌تواند عدد، متن، true/false، null، فهرست و نگاشت را بنویسد.',
      );
  }
}

function parseJsonText(text: string): Value {
  const fail = (position: number): never => {
    throw new StdlibError(
      'E6023',
      `fromJson couldn't read this JSON near position ${position + 1}. Check quotes, commas and brackets.`,
      `fromJson نتوانست این JSON را نزدیک جایگاه ${position + 1} بخواند. کوتیشن‌ها، ویرگول‌ها و براکت‌ها را بررسی کنید.`,
    );
  };
  let index = 0;
  const length = text.length;
  const skipWhitespace = () => {
    while (index < length && /[\s]/.test(text[index] as string)) index += 1;
  };
  const parseString = (): string => {
    if (text[index] !== '"') fail(index);
    index += 1;
    let out = '';
    while (index < length) {
      const ch = text[index] as string;
      index += 1;
      if (ch === '"') return out;
      if (ch === '\\') {
        if (index >= length) fail(index);
        const esc = text[index] as string;
        index += 1;
        if (esc === '"' || esc === '\\' || esc === '/') out += esc;
        else if (esc === 'b') out += '\b';
        else if (esc === 'f') out += '\f';
        else if (esc === 'n') out += '\n';
        else if (esc === 'r') out += '\r';
        else if (esc === 't') out += '\t';
        else if (esc === 'u') {
          const hex = text.slice(index, index + 4);
          if (!/^[0-9a-fA-F]{4}$/.test(hex)) fail(index);
          out += String.fromCharCode(parseInt(hex, 16));
          index += 4;
        } else fail(index);
      } else {
        const code = ch.charCodeAt(0);
        if (code < 0x20) fail(index - 1);
        out += ch;
      }
    }
    return fail(index);
  };
  const parseValue = (depth: number): Value => {
    if (depth > 64) fail(index);
    skipWhitespace();
    const ch = text[index];
    if (ch === '"') return { kind: 'string', value: parseString() };
    if (ch === '[') {
      index += 1;
      const items: Value[] = [];
      skipWhitespace();
      if (text[index] === ']') {
        index += 1;
        return { kind: 'list', items };
      }
      while (true) {
        items.push(parseValue(depth + 1));
        skipWhitespace();
        if (text[index] === ',') {
          index += 1;
          continue;
        }
        if (text[index] === ']') {
          index += 1;
          return { kind: 'list', items };
        }
        fail(index);
      }
    }
    if (ch === '{') {
      index += 1;
      const entries = new Map<string, Value>();
      skipWhitespace();
      if (text[index] === '}') {
        index += 1;
        return { kind: 'map', entries };
      }
      while (true) {
        skipWhitespace();
        if (text[index] !== '"') fail(index);
        const key = parseString();
        skipWhitespace();
        if (text[index] !== ':') fail(index);
        index += 1;
        entries.set(key, parseValue(depth + 1));
        skipWhitespace();
        if (text[index] === ',') {
          index += 1;
          continue;
        }
        if (text[index] === '}') {
          index += 1;
          return { kind: 'map', entries };
        }
        fail(index);
      }
    }
    if (text.startsWith('true', index)) {
      index += 4;
      return { kind: 'boolean', value: true };
    }
    if (text.startsWith('false', index)) {
      index += 5;
      return { kind: 'boolean', value: false };
    }
    if (text.startsWith('null', index)) {
      index += 4;
      return { kind: 'null' };
    }
    const match = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(text.slice(index));
    if (!match) return fail(index);
    const number = Number(match[0]);
    if (!Number.isFinite(number)) fail(index);
    index += match[0].length;
    return { kind: 'number', value: number };
  };
  const value = parseValue(0);
  skipWhitespace();
  if (index !== length) fail(index);
  return value;
}

interface ResolvedPermissions {
  fileRead: boolean;
  fileWrite: boolean;
  network: boolean;
}

class Interpreter {
  private language: LanguageDefinition;
  private permissions: ResolvedPermissions;
  private maxSteps: number;
  private scopes: Array<Map<string, Value>> = [new Map()];
  private output: string[] = [];
  private steps: TraceStep[] = [];
  private stepCount = 0;
  private currentLine = 1;
  private currentColumn = 1;
  private callDepth = 0;
  private callStack: string[] = [];

  constructor(language: LanguageDefinition, options: RunOptions) {
    this.language = language;
    this.permissions = {
      fileRead: Boolean(options.permissions?.fileRead),
      fileWrite: Boolean(options.permissions?.fileWrite),
      network: Boolean(options.permissions?.network),
    };
    this.maxSteps =
      options.maxSteps && options.maxSteps > 0 ? options.maxSteps : DEFAULT_MAX_STEPS;
  }

  snapshotVariables(): Record<string, string> {
    const visible = new Map<string, string>();
    for (const scope of this.scopes) {
      for (const [name, value] of scope) {
        if (value.kind !== 'function') visible.set(name, displayValue(value, false));
      }
    }
    const record: Record<string, string> = {};
    for (const key of sortedKeys(visible.keys())) {
      record[key] = visible.get(key) as string;
    }
    return record;
  }

  private diagnostic(
    code: string,
    line: number,
    column: number,
    en: string,
    fa: string,
    hint?: [string, string],
    permission?: string,
  ): RuntimeDiagnostic {
    return {
      code,
      line,
      column,
      message: { en, fa },
      ...(hint ? { hint: { en: hint[0], fa: hint[1] } } : {}),
      ...(permission ? { permission } : {}),
    };
  }

  private fail(
    code: string,
    en: string,
    fa: string,
    hint?: [string, string],
    permission?: string,
  ): never {
    throw new RuntimeFailure(
      this.diagnostic(code, this.currentLine, this.currentColumn, en, fa, hint, permission),
    );
  }

  private define(name: string, value: Value) {
    this.scopes[this.scopes.length - 1]?.set(name, value);
  }

  private get(name: string): Value | undefined {
    for (let index = this.scopes.length - 1; index >= 0; index -= 1) {
      const scope = this.scopes[index] as Map<string, Value>;
      if (scope.has(name)) return scope.get(name);
    }
    return undefined;
  }

  private assignExisting(name: string, value: Value): boolean {
    for (let index = this.scopes.length - 1; index >= 0; index -= 1) {
      const scope = this.scopes[index] as Map<string, Value>;
      if (scope.has(name)) {
        scope.set(name, value);
        return true;
      }
    }
    return false;
  }

  private recordStep(kind: string, line: number, column: number) {
    if (this.stepCount >= this.maxSteps) {
      throw new RuntimeFailure(
        this.diagnostic(
          'E6008',
          line,
          column,
          `This program ran for ${this.maxSteps} steps, so it may be stuck in an endless loop. Check that a loop or function eventually stops.`,
          `این برنامه ${this.maxSteps} گام اجرا شد، پس ممکن است در یک حلقهٔ بی‌پایان گیر کرده باشد. بررسی کنید حلقه یا تابع بالاخره تمام شود.`,
          [
            'Look for a condition that never becomes false.',
            'دنبال شرطی بگردید که هرگز نادرست نمی‌شود.',
          ],
        ),
      );
    }
    this.stepCount += 1;
    this.steps.push({
      step: this.stepCount,
      kind,
      line,
      column,
      variables: this.snapshotVariables(),
      outputCount: this.output.length,
      callStack: [...this.callStack],
    });
  }

  run(statements: AstStatement[]): RunResult {
    let failure: RuntimeDiagnostic | null = null;
    try {
      this.executeBlock(statements);
    } catch (error) {
      if (error instanceof RuntimeFailure) {
        failure = error.diagnostic;
      } else {
        failure = this.diagnostic(
          'E6000',
          1,
          1,
          'Something unexpected happened while running the program. Your work is safe — try running again.',
          'هنگام اجرای برنامه اتفاق غیرمنتظره‌ای افتاد. کار شما محفوظ است — دوباره اجرا کنید.',
        );
      }
    }
    const variables = this.snapshotVariables();
    const diagnostics = failure ? [failure] : [];
    return {
      ok: diagnostics.length === 0,
      output: this.output,
      variables,
      steps: this.steps,
      diagnostics,
    };
  }

  private executeBlock(statements: AstStatement[]): Flow {
    for (const statement of statements) {
      const flow = this.executeStatement(statement);
      if (flow) return flow;
    }
    return null;
  }

  private executeStatement(statement: AstStatement): Flow {
    switch (statement.kind) {
      case 'let': {
        this.currentLine = statement.line;
        this.currentColumn = statement.column;
        const value = this.evalExpr(statement.value);
        this.define(statement.name, value);
        this.recordStep('let', statement.line, statement.column);
        return null;
      }
      case 'assign': {
        this.currentLine = statement.line;
        this.currentColumn = statement.column;
        const value = this.evalExpr(statement.value);
        if (!this.assignExisting(statement.name, value)) {
          this.fail(
            'E6001',
            `I couldn't find the variable “${statement.name}”. Declare it first with let.`,
            `متغیر «${statement.name}» را پیدا نکردم. اول آن را با let تعریف کنید.`,
            [
              'Use let before assigning to a new name.',
              'قبل از مقداردهی به نام جدید از let استفاده کنید.',
            ],
          );
        }
        this.recordStep('assign', statement.line, statement.column);
        return null;
      }
      case 'indexAssign': {
        this.currentLine = statement.line;
        this.currentColumn = statement.column;
        const index = this.evalExpr(statement.index);
        const newValue = this.evalExpr(statement.value);
        let updated = false;
        for (let i = this.scopes.length - 1; i >= 0; i -= 1) {
          const scope = this.scopes[i] as Map<string, Value>;
          const target = scope.get(statement.name);
          if (!target) continue;
          if (target.kind === 'list') {
            if (
              index.kind !== 'number' ||
              !Number.isFinite(index.value) ||
              !Number.isInteger(index.value)
            ) {
              this.fail(
                'E6002',
                'List and text indexes must be whole numbers.',
                'اندیس فهرست و متن باید عدد صحیح باشد.',
              );
            }
            if (index.value < 0 || index.value >= target.items.length) {
              this.fail(
                'E6012',
                `Index ${index.value} is outside the list (length ${target.items.length}).`,
                `اندیس ${index.value} بیرون از فهرست (طول ${target.items.length}) است.`,
                [
                  'List positions start at 0 and stop at length - 1.',
                  'جایگاه‌های فهرست از ۰ شروع می‌شوند و تا طول منهای ۱ ادامه دارند.',
                ],
              );
            }
            target.items[index.value] = newValue;
            updated = true;
            break;
          }
          if (target.kind === 'map') {
            if (index.kind !== 'string') {
              this.fail(
                'E6002',
                'Map keys must be text.',
                'کلید نگاشت باید متن باشد.',
              );
            }
            target.entries.set(index.value, newValue);
            updated = true;
            break;
          }
          this.fail(
            'E6002',
            'Only lists and maps can be updated by index.',
            'فقط فهرست و نگاشت را می‌توان با اندیس به‌روز کرد.',
          );
        }
        if (!updated) {
          this.fail(
            'E6001',
            `I couldn't find the variable “${statement.name}”. Declare it first with let.`,
            `متغیر «${statement.name}» را پیدا نکردم. اول آن را با let تعریف کنید.`,
            [
              'Use let before assigning to a new name.',
              'قبل از مقداردهی به نام جدید از let استفاده کنید.',
            ],
          );
        }
        this.recordStep('assign', statement.line, statement.column);
        return null;
      }
      case 'print': {
        this.currentLine = statement.line;
        this.currentColumn = statement.column;
        const value = this.evalExpr(statement.value);
        this.output.push(displayValue(value, false));
        this.recordStep('print', statement.line, statement.column);
        return null;
      }
      case 'if': {
        this.currentLine = statement.line;
        this.currentColumn = statement.column;
        const condition = this.evalExpr(statement.condition);
        this.recordStep('if', statement.line, statement.column);
        return truthy(condition)
          ? this.executeBlock(statement.thenBranch)
          : this.executeBlock(statement.elseBranch);
      }
      case 'while': {
        this.currentLine = statement.line;
        this.currentColumn = statement.column;
        for (;;) {
          this.recordStep('while', statement.line, statement.column);
          const condition = this.evalExpr(statement.condition);
          if (!truthy(condition)) break;
          const flow = this.executeBlock(statement.body);
          if (flow) return flow;
        }
        return null;
      }
      case 'function': {
        this.currentLine = statement.line;
        this.currentColumn = statement.column;
        this.define(statement.name, {
          kind: 'function',
          fn: {
            name: statement.name,
            params: statement.params,
            body: statement.body,
          },
        });
        this.recordStep('function', statement.line, statement.column);
        return null;
      }
      case 'return': {
        this.currentLine = statement.line;
        this.currentColumn = statement.column;
        const value = statement.value ? this.evalExpr(statement.value) : { kind: 'null' as const };
        this.recordStep('return', statement.line, statement.column);
        return { returned: true, value };
      }
      case 'error':
        return null;
    }
  }

  private evalExpr(expr: AstExpr): Value {
    switch (expr.kind) {
      case 'number':
        return { kind: 'number', value: expr.value };
      case 'string':
        return { kind: 'string', value: expr.value };
      case 'boolean':
        return { kind: 'boolean', value: expr.value };
      case 'identifier': {
        const value = this.get(expr.name);
        if (!value) {
          this.fail(
            'E6001',
            `I couldn't find the variable “${expr.name}”. Declare it first with let or check the spelling.`,
            `متغیر «${expr.name}» را پیدا نکردم. اول آن را با let تعریف کنید یا املا را بررسی کنید.`,
            [
              'Remember that names are case-sensitive.',
              'به یاد داشته باشید نام‌ها به بزرگی و کوچکی حرف حساس‌اند.',
            ],
          );
        }
        return value;
      }
      case 'list':
        return { kind: 'list', items: expr.items.map((item) => this.evalExpr(item)) };
      case 'map': {
        const entries = new Map<string, Value>();
        for (const entry of expr.entries) {
          entries.set(entry.key, this.evalExpr(entry.value));
        }
        return { kind: 'map', entries };
      }
      case 'unary': {
        const value = this.evalExpr(expr.operand);
        if (expr.op === '-') {
          if (value.kind !== 'number') {
            this.fail(
              'E6002',
              `“-” needs a number, but got ${typeName(value)}.`,
              `عملگر «-» به عدد نیاز دارد، اما ${typeName(value)} دریافت شد.`,
            );
          }
          return { kind: 'number', value: -value.value };
        }
        if (expr.op === 'not') {
          return { kind: 'boolean', value: !truthy(value) };
        }
        return this.fail(
          'E6002',
          `Unknown unary operator “${expr.op}”.`,
          `عملگر یکانی ناشناخته «${expr.op}».`,
        );
      }
      case 'binary': {
        if (expr.op === 'and') {
          const left = this.evalExpr(expr.left);
          if (!truthy(left)) return { kind: 'boolean', value: false };
          return { kind: 'boolean', value: truthy(this.evalExpr(expr.right)) };
        }
        if (expr.op === 'or') {
          const left = this.evalExpr(expr.left);
          if (truthy(left)) return { kind: 'boolean', value: true };
          return { kind: 'boolean', value: truthy(this.evalExpr(expr.right)) };
        }
        const left = this.evalExpr(expr.left);
        const right = this.evalExpr(expr.right);
        return this.evalBinary(expr.op, left, right);
      }
      case 'call':
        return this.callFunction(
          expr.callee,
          expr.args.map((arg) => this.evalExpr(arg)),
        );
      case 'index':
        return this.evalIndex(this.evalExpr(expr.target), this.evalExpr(expr.index));
      case 'null':
        return { kind: 'null' };
      case 'struct': {
        const definition = this.language.types.structs.find(
          (item) => item.name === expr.typeName,
        );
        if (!definition) {
          this.fail(
            'E6017',
            `I couldn't find a struct called “${expr.typeName}”.`,
            `ساختاری به نام «${expr.typeName}» پیدا نکردم.`,
          );
        }
        const fields = new Map<string, Value>();
        for (const entry of expr.fields) {
          if (!definition.fields.some((field) => field.name === entry.key)) {
            this.fail(
              'E6017',
              `The struct “${expr.typeName}” has no field called “${entry.key}”.`,
              `ساختار «${expr.typeName}» فیلدی به نام «${entry.key}» ندارد.`,
            );
          }
          if (fields.has(entry.key)) {
            this.fail(
              'E6017',
              `The field “${entry.key}” was given more than once.`,
              `فیلد «${entry.key}» بیش از یک بار مقدار گرفت.`,
            );
          }
          fields.set(entry.key, this.evalExpr(entry.value));
        }
        for (const field of definition.fields) {
          if (!fields.has(field.name)) {
            this.fail(
              'E6017',
              `The struct “${expr.typeName}” needs a value for “${field.name}”.`,
              `ساختار «${expr.typeName}» به مقداری برای «${field.name}» نیاز دارد.`,
            );
          }
        }
        return { kind: 'struct', typeName: expr.typeName, fields };
      }
      case 'member': {
        if (expr.target.kind === 'identifier') {
          const name = expr.target.name;
          const foundEnum = this.language.types.enums.find((item) => item.name === name);
          if (foundEnum) {
            if (foundEnum.variants.includes(expr.property)) {
              return { kind: 'enum', typeName: name, variant: expr.property };
            }
            this.fail(
              'E6018',
              `The enum “${name}” has no variant called “${expr.property}”.`,
              `شمارشی «${name}» حالتی به نام «${expr.property}» ندارد.`,
            );
          }
        }
        const target = this.evalExpr(expr.target);
        if (target.kind === 'struct') {
          const value = target.fields.get(expr.property);
          if (value) return value;
          this.fail(
            'E6018',
            `This struct has no field called “${expr.property}”.`,
            `این ساختار فیلدی به نام «${expr.property}» ندارد.`,
          );
        }
        return this.fail(
          'E6018',
          `I can't read “${expr.property}” from ${typeName(target)}.`,
          `نمی‌توانم «${expr.property}» را از ${typeName(target)} بخوانم.`,
        );
      }
      case 'error':
        return { kind: 'null' };
    }
  }

  private evalBinary(op: string, left: Value, right: Value): Value {
    if (op === '+') {
      if (left.kind === 'number' && right.kind === 'number') {
        return { kind: 'number', value: left.value + right.value };
      }
      if (left.kind === 'string' && right.kind === 'string') {
        return { kind: 'string', value: left.value + right.value };
      }
      this.fail(
        'E6002',
        `“+” needs two numbers or two text strings, but got ${typeName(left)} and ${typeName(right)}.`,
        `عملگر «+» به دو عدد یا دو رشتهٔ متنی نیاز دارد، اما ${typeName(left)} و ${typeName(right)} دریافت شد.`,
      );
    }
    if (['-', '*', '/', '%'].includes(op)) {
      if (left.kind !== 'number' || right.kind !== 'number') {
        this.fail(
          'E6002',
          `“${op}” needs two numbers, but got ${typeName(left)} and ${typeName(right)}.`,
          `عملگر «${op}» به دو عدد نیاز دارد، اما ${typeName(left)} و ${typeName(right)} دریافت شد.`,
        );
      }
      if ((op === '/' || op === '%') && right.value === 0) {
        this.fail(
          'E6003',
          "Dividing by zero isn't possible. Check the number after the operator.",
          'تقسیم بر صفر ممکن نیست. عدد بعد از عملگر را بررسی کنید.',
          [
            "Make sure the right-hand side isn't zero.",
            'مطمئن شوید سمت راست صفر نیست.',
          ],
        );
      }
      const result =
        op === '-'
          ? left.value - right.value
          : op === '*'
            ? left.value * right.value
            : op === '/'
              ? left.value / right.value
              : left.value % right.value;
      return { kind: 'number', value: result };
    }
    if (op === '==') return { kind: 'boolean', value: valuesEqual(left, right) };
    if (op === '!=') return { kind: 'boolean', value: !valuesEqual(left, right) };
    if (['<', '<=', '>', '>='].includes(op)) {
      let comparison: number;
      if (left.kind === 'number' && right.kind === 'number') {
        comparison = left.value < right.value ? -1 : left.value > right.value ? 1 : 0;
      } else if (left.kind === 'string' && right.kind === 'string') {
        comparison = left.value < right.value ? -1 : left.value > right.value ? 1 : 0;
      } else {
        this.fail(
          'E6002',
          `“${op}” can only compare two numbers or two text strings, but got ${typeName(left)} and ${typeName(right)}.`,
          `عملگر «${op}» فقط دو عدد یا دو رشتهٔ متنی را مقایسه می‌کند، اما ${typeName(left)} و ${typeName(right)} دریافت شد.`,
        );
      }
      const value =
        op === '<'
          ? comparison < 0
          : op === '<='
            ? comparison <= 0
            : op === '>'
              ? comparison > 0
              : comparison >= 0;
      return { kind: 'boolean', value };
    }
    this.fail(
      'E6002',
      `Unknown operator “${op}”.`,
      `عملگر ناشناخته «${op}».`,
    );
  }

  private wholeIndex(position: number): number {
    if (!Number.isFinite(position) || !Number.isInteger(position)) {
      this.fail(
        'E6012',
        `List and text indexes must be whole numbers, but got ${formatNumber(position)}.`,
        `اندیس فهرست و متن باید عدد صحیح باشد، اما ${formatNumber(position)} دریافت شد.`,
      );
    }
    return position;
  }

  private evalIndex(target: Value, index: Value): Value {
    if (target.kind === 'list') {
      if (index.kind !== 'number') {
        this.fail(
          'E6012',
          `List and text indexes must be whole numbers, but got ${typeName(index)}.`,
          `اندیس فهرست و متن باید عدد صحیح باشد، اما ${typeName(index)} دریافت شد.`,
        );
      }
      const position = this.wholeIndex(index.value);
      if (position < 0 || position >= target.items.length) {
        this.fail(
          'E6012',
          `Index ${position} is outside the list (length ${target.items.length}).`,
          `اندیس ${position} بیرون از فهرست (طول ${target.items.length}) است.`,
          [
            'List positions start at 0 and stop at length - 1.',
            'جایگاه‌های فهرست از ۰ شروع می‌شوند و تا طول منهای ۱ ادامه دارند.',
          ],
        );
      }
      return target.items[position] as Value;
    }
    if (target.kind === 'string') {
      if (index.kind !== 'number') {
        this.fail(
          'E6012',
          `List and text indexes must be whole numbers, but got ${typeName(index)}.`,
          `اندیس فهرست و متن باید عدد صحیح باشد، اما ${typeName(index)} دریافت شد.`,
        );
      }
      const position = this.wholeIndex(index.value);
      const chars = Array.from(target.value);
      if (position < 0 || position >= chars.length) {
        this.fail(
          'E6012',
          `Index ${position} is outside the text (length ${chars.length}).`,
          `اندیس ${position} بیرون از متن (طول ${chars.length}) است.`,
        );
      }
      return { kind: 'string', value: chars[position] as string };
    }
    if (target.kind === 'map') {
      if (index.kind !== 'string') {
        this.fail(
          'E6012',
          `Map keys must be text, but got ${typeName(index)}.`,
          `کلید نگاشت باید متن باشد، اما ${typeName(index)} دریافت شد.`,
        );
      }
      const value = target.entries.get(index.value);
      if (!value) {
        this.fail(
          'E6014',
          `The map has no key called “${index.value}”.`,
          `نگاشت کلیدی به نام «${index.value}» ندارد.`,
          [
            'Check the spelling or add the key to the map.',
            'املا را بررسی کنید یا کلید را به نگاشت اضافه کنید.',
          ],
        );
      }
      return value;
    }
    this.fail(
      'E6013',
      `Only lists, maps and text strings can be indexed, not ${typeName(target)}.`,
      `فقط فهرست، نگاشت و رشتهٔ متنی را می‌توان اندیس‌گذاری کرد، نه ${typeName(target)} را.`,
    );
  }

  private callFunction(name: string, args: Value[]): Value {
    const looked = this.get(name);
    if (!looked) return this.callBuiltin(name, args);
    if (looked.kind !== 'function') {
      this.fail(
        'E6002',
        `“${name}” is a ${typeName(looked)}, not a function.`,
        `«${name}» یک ${typeName(looked)} است، نه تابع.`,
      );
    }
    const fn = looked.fn;
    if (this.callDepth >= MAX_CALL_DEPTH) {
      this.fail(
        'E6016',
        'Too many nested function calls. Check for a function that keeps calling itself forever.',
        'فراخوانی‌های تودرتوی تابع بیش از حد شد. بررسی کنید تابعی بی‌پایان خودش را صدا نمی‌زند.',
        [
          'Make sure the recursion has a stopping condition.',
          'مطمئن شوید بازگشت شرط توقف دارد.',
        ],
      );
    }
    if (args.length !== fn.params.length) {
      this.fail(
        'E6005',
        `The function “${name}” needs ${fn.params.length} value(s), but got ${args.length}.`,
        `تابع «${name}» به ${fn.params.length} مقدار نیاز دارد، اما ${args.length} دریافت شد.`,
      );
    }
    const savedLine = this.currentLine;
    const savedColumn = this.currentColumn;
    this.callDepth += 1;
    this.callStack.push(name);
    this.scopes.push(new Map());
    fn.params.forEach((param, index) => this.define(param, args[index] as Value));
    try {
      this.recordStep('call', savedLine, savedColumn);
    } catch (error) {
      this.scopes.pop();
      this.callStack.pop();
      this.callDepth -= 1;
      throw error;
    }
    let flow: Flow = null;
    try {
      flow = this.executeBlock(fn.body);
    } catch (error) {
      this.scopes.pop();
      this.callStack.pop();
      this.callDepth -= 1;
      this.currentLine = savedLine;
      this.currentColumn = savedColumn;
      throw error;
    }
    this.scopes.pop();
    this.callStack.pop();
    this.callDepth -= 1;
    this.currentLine = savedLine;
    this.currentColumn = savedColumn;
    return flow ? flow.value : { kind: 'null' };
  }

  private requireFeature(feature: 'files' | 'network') {
    const enabled =
      feature === 'files'
        ? this.language.features.files
        : this.language.features.network;
    if (enabled) return;
    const labelEn = feature === 'files' ? 'Files' : 'Network';
    const labelFa = feature === 'files' ? 'فایل‌ها' : 'شبکه';
    this.fail(
      'E6009',
      `${labelEn} are turned off in this language. Turn ${feature} on in Design choices or remove this call.`,
      `${labelFa} در این زبان خاموش‌اند. ${labelFa} را در انتخاب‌های طراحی روشن کنید یا این فراخوانی را بردارید.`,
      [
        'Design choices → Language features',
        'انتخاب‌های طراحی → قابلیت‌های زبان',
      ],
    );
  }

  private expectArity(name: string, args: Value[], expected: number) {
    if (args.length !== expected) {
      this.fail(
        'E6005',
        `${name} needs ${expected} value(s), but got ${args.length}.`,
        `${name} به ${expected} مقدار نیاز دارد، اما ${args.length} دریافت شد.`,
      );
    }
  }

  private expectString(value: Value, fnName: string, what: string): string {
    if (value.kind === 'string') return value.value;
    this.fail(
      'E6002',
      `${fnName} needs ${what} as text, but got ${typeName(value)}.`,
      `${fnName} به ${what} به‌صورت متن نیاز دارد، اما ${typeName(value)} دریافت شد.`,
    );
  }

  private permissionDiagnostic(
    kind: 'denied' | 'unavailable',
    permission: 'fileRead' | 'fileWrite' | 'network',
  ) {
    if (kind === 'denied') {
      const messages: Record<string, [string, string]> = {
        fileRead: [
          '“readFile” needs permission to read a file from the playground sandbox.',
          '«readFile» برای خواندن فایل از جعبهٔ شنی زمین بازی به اجازه نیاز دارد.',
        ],
        fileWrite: [
          '“writeFile” needs permission to write a file in the playground sandbox.',
          '«writeFile» برای نوشتن فایل در جعبهٔ شنی زمین بازی به اجازه نیاز دارد.',
        ],
        network: [
          '“fetch” needs permission to use the network.',
          '«fetch» برای استفاده از شبکه به اجازه نیاز دارد.',
        ],
      };
      const [en, fa] = messages[permission] as [string, string];
      this.fail(
        'E6010',
        en,
        fa,
        [
          'Nothing happens until you allow this request.',
          'تا وقتی این درخواست را اجازه ندهید اتفاقی نمی‌افتد.',
        ],
        permission,
      );
    }
    const unavailable: Record<string, [string, string]> = {
      fileRead: [
        'File access is only available in the Windows app. In this preview the program stays fully sandboxed.',
        'دسترسی به فایل فقط در برنامهٔ ویندوز در دسترس است. در این پیش‌نمایش برنامه کاملاً در جعبهٔ شنی می‌ماند.',
      ],
      fileWrite: [
        'File access is only available in the Windows app. In this preview the program stays fully sandboxed.',
        'دسترسی به فایل فقط در برنامهٔ ویندوز در دسترس است. در این پیش‌نمایش برنامه کاملاً در جعبهٔ شنی می‌ماند.',
      ],
      network: [
        "Network access isn't available in the playground yet. The program stays fully sandboxed.",
        'دسترسی به شبکه هنوز در زمین بازی در دسترس نیست. برنامه کاملاً در جعبهٔ شنی می‌ماند.',
      ],
    };
    const [en, fa] = unavailable[permission] as [string, string];
    this.fail('E6011', en, fa, undefined, permission);
  }

  private requirePack(pack: string) {
    const flags = this.language.packs as unknown as Record<string, boolean> | undefined;
    if (flags === undefined || flags[pack] !== false) return;
    const [enLabel, faLabel] = PACK_LABELS[pack] ?? [pack, pack];
    this.fail(
      'E6020',
      `The ${enLabel} pack is turned off in this language. Turn it on in Library packs or remove this call.`,
      `بستهٔ ${faLabel} در این زبان خاموش است. آن را در بسته‌های کتابخانه روشن کنید یا این فراخوانی را بردارید.`,
      ['Design choices → Library packs', 'انتخاب‌های طراحی → بسته‌های کتابخانه'],
    );
  }

  private expectNumber(value: Value, fnName: string, what: string): number {
    if (value.kind === 'number' && Number.isFinite(value.value)) return value.value;
    this.fail(
      'E6002',
      `${fnName} needs ${what} as a finite number, but got ${typeName(value)}.`,
      `${fnName} به ${what} به‌صورت عدد متناهی نیاز دارد، اما ${typeName(value)} دریافت شد.`,
    );
  }

  private expectWhole(value: Value, fnName: string, what: string): number {
    const number = this.expectNumber(value, fnName, what);
    if (!Number.isInteger(number) || Math.abs(number) > 9_000_000_000_000_000) {
      this.fail(
        'E6002',
        `${fnName} needs ${what} as a whole number.`,
        `${fnName} به ${what} به‌صورت عدد صحیح نیاز دارد.`,
      );
    }
    return number;
  }

  private randomSeedValue(value: Value, fnName: string): number {
    const seed = this.expectNumber(value, fnName, 'a whole-number seed');
    if (!Number.isInteger(seed) || seed < 0 || seed > 2147483647) {
      this.fail(
        'E6022',
        `${fnName} needs a whole-number seed between 0 and 2147483647.`,
        `${fnName} به یک دانهٔ صحیح بین ۰ تا ۲۱۴۷۴۸۳۶۴۷ نیاز دارد.`,
      );
    }
    return seed;
  }

  private callStd<T>(action: () => T): T {
    try {
      return action();
    } catch (error) {
      if (error instanceof StdlibError) {
        this.fail(error.code, error.en, error.fa);
      }
      throw error;
    }
  }

  private callBuiltin(name: string, args: Value[]): Value {
    if (name === 'len') {
      this.requirePack('core');
      this.expectArity(name, args, 1);
      const value = args[0] as Value;
      if (value.kind === 'string') return { kind: 'number', value: Array.from(value.value).length };
      if (value.kind === 'list') return { kind: 'number', value: value.items.length };
      if (value.kind === 'map') return { kind: 'number', value: value.entries.size };
      this.fail(
        'E6002',
        `len works on lists, maps and text strings, not ${typeName(value)}.`,
        `len روی فهرست، نگاشت و رشتهٔ متنی کار می‌کند، نه ${typeName(value)}.`,
      );
    }
    if (name === 'typeOf') {
      this.requirePack('core');
      this.expectArity(name, args, 1);
      return { kind: 'string', value: typeName(args[0] as Value) };
    }
    if (name === 'abs') {
      this.requirePack('math');
      this.expectArity(name, args, 1);
      return { kind: 'number', value: Math.abs(this.expectNumber(args[0] as Value, name, 'a number')) };
    }
    if (name === 'min' || name === 'max') {
      this.requirePack('math');
      this.expectArity(name, args, 2);
      const a = this.expectNumber(args[0] as Value, name, 'a number');
      const b = this.expectNumber(args[1] as Value, name, 'a number');
      return { kind: 'number', value: name === 'min' ? Math.min(a, b) : Math.max(a, b) };
    }
    if (name === 'floor' || name === 'ceil' || name === 'sqrt' || name === 'round') {
      this.requirePack('math');
      this.expectArity(name, args, 1);
      const value = this.expectNumber(args[0] as Value, name, 'a number');
      if (name === 'sqrt') {
        if (value < 0) {
          this.fail(
            'E6022',
            'sqrt needs a number that is zero or more.',
            'sqrt به عددی بزرگ‌تر یا مساوی صفر نیاز دارد.',
          );
        }
        return { kind: 'number', value: Math.sqrt(value) };
      }
      const result =
        name === 'floor'
          ? Math.floor(value)
          : name === 'ceil'
            ? Math.ceil(value)
            : roundHalfAway(value);
      return { kind: 'number', value: result };
    }
    if (name === 'pow') {
      this.requirePack('math');
      this.expectArity(name, args, 2);
      const base = this.expectNumber(args[0] as Value, name, 'a base number');
      const exponent = this.expectNumber(args[1] as Value, name, 'an exponent number');
      const result = Math.pow(base, exponent);
      if (!Number.isFinite(result)) {
        this.fail(
          'E6022',
          'pow produced a number that is too large or not valid.',
          'pow عددی تولید کرد که خیلی بزرگ یا نامعتبر است.',
        );
      }
      return { kind: 'number', value: result };
    }
    if (name === 'clamp') {
      this.requirePack('math');
      this.expectArity(name, args, 3);
      const value = this.expectNumber(args[0] as Value, name, 'a number');
      const low = this.expectNumber(args[1] as Value, name, 'the low bound');
      const high = this.expectNumber(args[2] as Value, name, 'the high bound');
      if (low > high) {
        this.fail(
          'E6022',
          'clamp needs the low bound to be smaller than or equal to the high bound.',
          'clamp به کران پایین کوچک‌تر یا مساوی کران بالا نیاز دارد.',
        );
      }
      return { kind: 'number', value: Math.min(high, Math.max(low, value)) };
    }
    if (name === 'upper' || name === 'lower' || name === 'trim') {
      this.requirePack('strings');
      this.expectArity(name, args, 1);
      const text = this.expectString(args[0] as Value, name, 'text');
      return {
        kind: 'string',
        value: name === 'upper' ? text.toUpperCase() : name === 'lower' ? text.toLowerCase() : text.trim(),
      };
    }
    if (name === 'contains' || name === 'startsWith' || name === 'endsWith') {
      this.requirePack('strings');
      this.expectArity(name, args, 2);
      const text = this.expectString(args[0] as Value, name, 'text');
      const part = this.expectString(args[1] as Value, name, 'the search text');
      const result =
        name === 'contains' ? text.includes(part) : name === 'startsWith' ? text.startsWith(part) : text.endsWith(part);
      return { kind: 'boolean', value: result };
    }
    if (name === 'replace') {
      this.requirePack('strings');
      this.expectArity(name, args, 3);
      const text = this.expectString(args[0] as Value, name, 'text');
      const from = this.expectString(args[1] as Value, name, 'the text to find');
      const to = this.expectString(args[2] as Value, name, 'the replacement text');
      return { kind: 'string', value: text.split(from).join(to) };
    }
    if (name === 'split') {
      this.requirePack('strings');
      this.expectArity(name, args, 2);
      const text = this.expectString(args[0] as Value, name, 'text');
      const separator = this.expectString(args[1] as Value, name, 'a separator');
      if (separator.length === 0) {
        return {
          kind: 'list',
          items: Array.from(text).map((ch) => ({ kind: 'string', value: ch })),
        };
      }
      return {
        kind: 'list',
        items: text.split(separator).map((part) => ({ kind: 'string', value: part })),
      };
    }
    if (name === 'join') {
      this.requirePack('strings');
      this.expectArity(name, args, 2);
      const items = args[0] as Value;
      if (items.kind !== 'list') {
        this.fail(
          'E6002',
          `join needs a list of text as the first value, but got ${typeName(items)}.`,
          `join به فهرستی از متن به‌عنوان مقدار اول نیاز دارد، اما ${typeName(items)} دریافت شد.`,
        );
      }
      const separator = this.expectString(args[1] as Value, name, 'a separator');
      const parts = items.items.map((item) => this.expectString(item, name, 'a list of text'));
      return { kind: 'string', value: parts.join(separator) };
    }
    if (name === 'substring') {
      this.requirePack('strings');
      this.expectArity(name, args, 3);
      const text = this.expectString(args[0] as Value, name, 'text');
      const chars = Array.from(text);
      const start = this.expectNumber(args[1] as Value, name, 'a starting position');
      const end = this.expectNumber(args[2] as Value, name, 'an ending position');
      if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end < start) {
        this.fail(
          'E6022',
          'substring needs whole positions with 0 ≤ start ≤ end.',
          'substring به جایگاه‌های صحیح با ۰ ≤ شروع ≤ پایان نیاز دارد.',
        );
      }
      return { kind: 'string', value: chars.slice(start, end).join('') };
    }
    if (name === 'toJson') {
      this.requirePack('json');
      this.expectArity(name, args, 1);
      return { kind: 'string', value: this.callStd(() => jsonStringifyValue(args[0] as Value)) };
    }
    if (name === 'fromJson') {
      this.requirePack('json');
      this.expectArity(name, args, 1);
      const text = this.expectString(args[0] as Value, name, 'JSON text');
      return this.callStd(() => parseJsonText(text));
    }
    if (name === 'toJalali') {
      this.requirePack('dates');
      this.expectArity(name, args, 3);
      const gy = this.expectNumber(args[0] as Value, name, 'a year');
      const gm = this.expectNumber(args[1] as Value, name, 'a month');
      const gd = this.expectNumber(args[2] as Value, name, 'a day');
      return { kind: 'string', value: this.callStd(() => toJalaliText(gy, gm, gd)) };
    }
    if (name === 'toGregorian') {
      this.requirePack('dates');
      this.expectArity(name, args, 3);
      const jy = this.expectNumber(args[0] as Value, name, 'a year');
      const jm = this.expectNumber(args[1] as Value, name, 'a month');
      const jd = this.expectNumber(args[2] as Value, name, 'a day');
      return { kind: 'string', value: this.callStd(() => toGregorianText(jy, jm, jd)) };
    }
    if (name === 'isJalaliLeap') {
      this.requirePack('dates');
      this.expectArity(name, args, 1);
      const jy = this.expectNumber(args[0] as Value, name, 'a Jalali year');
      return { kind: 'boolean', value: this.callStd(() => isJalaliLeap(jy)) };
    }
    if (name === 'sha256' || name === 'base64Encode' || name === 'base64Decode') {
      this.requirePack('crypto');
      this.expectArity(name, args, 1);
      const text = this.expectString(args[0] as Value, name, 'text');
      if (name === 'sha256') return { kind: 'string', value: sha256Hex(text) };
      if (name === 'base64Encode') return { kind: 'string', value: base64EncodeText(text) };
      return { kind: 'string', value: this.callStd(() => base64DecodeText(text)) };
    }
    if (
      ['distance', 'lerp', 'sign', 'rectOverlap', 'circleOverlap', 'sprite'].includes(name)
    ) {
      this.requirePack('games');
      const nums = (count: number): number[] => {
        this.expectArity(name, args, count);
        return Array.from({ length: count }, (_, index) =>
          this.expectNumber(args[index] as Value, name, 'a number'),
        );
      };
      if (name === 'distance') {
        const [x1, y1, x2, y2] = nums(4) as [number, number, number, number];
        return { kind: 'number', value: Math.hypot(x2 - x1, y2 - y1) };
      }
      if (name === 'lerp') {
        const [a, b, t] = nums(3) as [number, number, number];
        return { kind: 'number', value: a + (b - a) * t };
      }
      if (name === 'sign') {
        const [value] = nums(1) as [number];
        return { kind: 'number', value: value > 0 ? 1 : value < 0 ? -1 : 0 };
      }
      if (name === 'rectOverlap') {
        const [ax, ay, aw, ah, bx, by, bw, bh] = nums(8) as [
          number, number, number, number, number, number, number, number,
        ];
        const overlap = ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
        return { kind: 'boolean', value: overlap };
      }
      if (name === 'circleOverlap') {
        const [x1, y1, r1, x2, y2, r2] = nums(6) as [
          number, number, number, number, number, number,
        ];
        if (r1 < 0 || r2 < 0) {
          this.fail(
            'E6022',
            'circleOverlap needs radii that are zero or more.',
            'circleOverlap به شعاع‌هایی بزرگ‌تر یا مساوی صفر نیاز دارد.',
          );
        }
        const dx = x2 - x1;
        const dy = y2 - y1;
        const reach = r1 + r2;
        return { kind: 'boolean', value: dx * dx + dy * dy <= reach * reach };
      }
      this.expectArity(name, args, 5);
      const x = this.expectNumber(args[0] as Value, name, 'an x position');
      const y = this.expectNumber(args[1] as Value, name, 'a y position');
      const size = this.expectNumber(args[2] as Value, name, 'a size');
      if (size <= 0) {
        this.fail(
          'E6022',
          'sprite needs a size greater than zero.',
          'sprite به اندازه‌ای بزرگ‌تر از صفر نیاز دارد.',
        );
      }
      const color = this.expectString(args[3] as Value, name, 'a color');
      const label = this.expectString(args[4] as Value, name, 'a label');
      return {
        kind: 'map',
        entries: new Map<string, Value>([
          ['color', { kind: 'string', value: color }],
          ['kind', { kind: 'string', value: 'sprite' }],
          ['label', { kind: 'string', value: label }],
          ['size', { kind: 'number', value: size }],
          ['x', { kind: 'number', value: x }],
          ['y', { kind: 'number', value: y }],
        ]),
      };
    }
    if (['panel', 'button', 'textInput', 'checkbox'].includes(name)) {
      this.requirePack('ui');
      if (name === 'panel') {
        this.expectArity(name, args, 3);
        const title = this.expectString(args[0] as Value, name, 'a title');
        const width = this.expectNumber(args[1] as Value, name, 'a width');
        const height = this.expectNumber(args[2] as Value, name, 'a height');
        if (width <= 0 || height <= 0) {
          this.fail(
            'E6022',
            'panel needs a width and height greater than zero.',
            'panel به عرض و ارتفاعی بزرگ‌تر از صفر نیاز دارد.',
          );
        }
        return {
          kind: 'map',
          entries: new Map<string, Value>([
            ['height', { kind: 'number', value: height }],
            ['kind', { kind: 'string', value: 'panel' }],
            ['title', { kind: 'string', value: title }],
            ['width', { kind: 'number', value: width }],
          ]),
        };
      }
      if (name === 'button') {
        this.expectArity(name, args, 5);
        const label = this.expectString(args[0] as Value, name, 'a label');
        const x = this.expectNumber(args[1] as Value, name, 'an x position');
        const y = this.expectNumber(args[2] as Value, name, 'a y position');
        const width = this.expectNumber(args[3] as Value, name, 'a width');
        const height = this.expectNumber(args[4] as Value, name, 'a height');
        if (width <= 0 || height <= 0) {
          this.fail(
            'E6022',
            'button needs a width and height greater than zero.',
            'button به عرض و ارتفاعی بزرگ‌تر از صفر نیاز دارد.',
          );
        }
        return {
          kind: 'map',
          entries: new Map<string, Value>([
            ['height', { kind: 'number', value: height }],
            ['kind', { kind: 'string', value: 'button' }],
            ['label', { kind: 'string', value: label }],
            ['width', { kind: 'number', value: width }],
            ['x', { kind: 'number', value: x }],
            ['y', { kind: 'number', value: y }],
          ]),
        };
      }
      if (name === 'textInput') {
        this.expectArity(name, args, 2);
        const label = this.expectString(args[0] as Value, name, 'a label');
        const value = this.expectString(args[1] as Value, name, 'a value');
        return {
          kind: 'map',
          entries: new Map<string, Value>([
            ['kind', { kind: 'string', value: 'input' }],
            ['label', { kind: 'string', value: label }],
            ['value', { kind: 'string', value: value }],
          ]),
        };
      }
      this.expectArity(name, args, 2);
      const label = this.expectString(args[0] as Value, name, 'a label');
      const checked = args[1] as Value;
      if (checked.kind !== 'boolean') {
        this.fail(
          'E6002',
          `checkbox needs true or false as its second value, but got ${typeName(checked)}.`,
          `checkbox به true یا false به‌عنوان مقدار دوم نیاز دارد، اما ${typeName(checked)} دریافت شد.`,
        );
      }
      return {
        kind: 'map',
        entries: new Map<string, Value>([
          ['checked', { kind: 'boolean', value: checked.value }],
          ['kind', { kind: 'string', value: 'checkbox' }],
          ['label', { kind: 'string', value: label }],
        ]),
      };
    }
    if (name === 'assert' || name === 'error') {
      this.requirePack('core');
      if (name === 'assert') {
        this.expectArity(name, args, 2);
        const condition = args[0] as Value;
        const message = this.expectString(args[1] as Value, name, 'a message');
        if (!truthy(condition)) {
          this.fail(
            'E6026',
            `The program stopped at a check: ${message}`,
            `برنامه در یک بررسی متوقف شد: ${message}`,
          );
        }
        return { kind: 'boolean', value: true };
      }
      this.expectArity(name, args, 1);
      const message = this.expectString(args[0] as Value, name, 'a message');
      this.fail(
        'E6026',
        `The program stopped on purpose: ${message}`,
        `برنامه عمداً متوقف شد: ${message}`,
      );
    }
    if (name === 'random' || name === 'randomInt') {
      this.requirePack('math');
      if (name === 'random') {
        this.expectArity(name, args, 1);
        const seed = this.randomSeedValue(args[0] as Value, name);
        return { kind: 'number', value: seededStep(seed) / 4294967296 };
      }
      this.expectArity(name, args, 3);
      const seed = this.randomSeedValue(args[0] as Value, name);
      const low = this.expectWhole(args[1] as Value, name, 'the low number');
      const high = this.expectWhole(args[2] as Value, name, 'the high number');
      const span = high - low + 1;
      if (low > high || span > 4294967296) {
        this.fail(
          'E6022',
          'randomInt needs whole limits with low ≤ high and a range up to 4294967296.',
          'randomInt به کران‌های صحیح با پایین ≤ بالا و بازه‌ای حداکثر ۴۲۹۴۹۶۷۲۹۶ نیاز دارد.',
        );
      }
      const roll = seededStep(seed) % span;
      return { kind: 'number', value: low + roll };
    }
    if (
      ['push', 'reverse', 'sort', 'slice', 'indexOf', 'keys', 'values', 'hasKey', 'get'].includes(
        name,
      )
    ) {
      this.requirePack('lists');
      if (name === 'keys' || name === 'values') {
        this.expectArity(name, args, 1);
        const map = args[0] as Value;
        if (map.kind !== 'map') {
          this.fail(
            'E6002',
            `${name} needs a map as the first value, but got ${typeName(map)}.`,
            `${name} به نگاشت به‌عنوان مقدار اول نیاز دارد، اما ${typeName(map)} دریافت شد.`,
          );
        }
        const names = Array.from(map.entries.keys()).sort((a, b) => compareText(a, b));
        if (name === 'keys') {
          return {
            kind: 'list',
            items: names.map((key) => ({ kind: 'string', value: key })),
          };
        }
        return {
          kind: 'list',
          items: names.map((key) => map.entries.get(key) as Value),
        };
      }
      if (name === 'hasKey' || name === 'get') {
        this.expectArity(name, args, name === 'get' ? 3 : 2);
        const map = args[0] as Value;
        if (map.kind !== 'map') {
          this.fail(
            'E6002',
            `${name} needs a map as the first value, but got ${typeName(map)}.`,
            `${name} به نگاشت به‌عنوان مقدار اول نیاز دارد، اما ${typeName(map)} دریافت شد.`,
          );
        }
        const key = this.expectString(args[1] as Value, name, 'a text key');
        if (name === 'hasKey') {
          return { kind: 'boolean', value: map.entries.has(key) };
        }
        return map.entries.get(key) ?? (args[2] as Value);
      }
      if (name === 'push') {
        this.expectArity(name, args, 2);
        const list = args[0] as Value;
        if (list.kind !== 'list') {
          this.fail(
            'E6002',
            `push needs a list as the first value, but got ${typeName(list)}.`,
            `push به فهرست به‌عنوان مقدار اول نیاز دارد، اما ${typeName(list)} دریافت شد.`,
          );
        }
        return { kind: 'list', items: [...list.items, args[1] as Value] };
      }
      if (name === 'reverse') {
        this.expectArity(name, args, 1);
        const list = args[0] as Value;
        if (list.kind !== 'list') {
          this.fail(
            'E6002',
            `reverse needs a list as the first value, but got ${typeName(list)}.`,
            `reverse به فهرست به‌عنوان مقدار اول نیاز دارد، اما ${typeName(list)} دریافت شد.`,
          );
        }
        return { kind: 'list', items: [...list.items].reverse() };
      }
      if (name === 'sort') {
        this.expectArity(name, args, 1);
        const list = args[0] as Value;
        if (list.kind !== 'list') {
          this.fail(
            'E6002',
            `sort needs a list as the first value, but got ${typeName(list)}.`,
            `sort به فهرست به‌عنوان مقدار اول نیاز دارد، اما ${typeName(list)} دریافت شد.`,
          );
        }
        if (list.items.length === 0) return { kind: 'list', items: [] };
        if (list.items.every((item) => item.kind === 'number')) {
          return {
            kind: 'list',
            items: [...list.items].sort(
              (a, b) => (a as { value: number }).value - (b as { value: number }).value,
            ),
          };
        }
        if (list.items.every((item) => item.kind === 'string')) {
          return {
            kind: 'list',
            items: [...list.items].sort((a, b) =>
              compareText((a as { value: string }).value, (b as { value: string }).value),
            ),
          };
        }
        this.fail(
          'E6002',
          'sort needs a list of numbers or a list of text.',
          'sort به فهرستی از عددها یا فهرستی از متن نیاز دارد.',
        );
      }
      if (name === 'slice') {
        this.expectArity(name, args, 3);
        const list = args[0] as Value;
        if (list.kind !== 'list') {
          this.fail(
            'E6002',
            `slice needs a list as the first value, but got ${typeName(list)}.`,
            `slice به فهرست به‌عنوان مقدار اول نیاز دارد، اما ${typeName(list)} دریافت شد.`,
          );
        }
        const start = this.expectWhole(args[1] as Value, name, 'a starting position');
        const end = this.expectWhole(args[2] as Value, name, 'an ending position');
        if (start < 0 || end < start) {
          this.fail(
            'E6022',
            'slice needs whole positions with 0 ≤ start ≤ end.',
            'slice به جایگاه‌های صحیح با ۰ ≤ شروع ≤ پایان نیاز دارد.',
          );
        }
        const startIndex = Math.min(start, list.items.length);
        const endIndex = Math.min(end, list.items.length);
        return { kind: 'list', items: list.items.slice(startIndex, endIndex) };
      }
      this.expectArity(name, args, 2);
      const list = args[0] as Value;
      if (list.kind !== 'list') {
        this.fail(
          'E6002',
          `indexOf needs a list as the first value, but got ${typeName(list)}.`,
          `indexOf به فهرست به‌عنوان مقدار اول نیاز دارد، اما ${typeName(list)} دریافت شد.`,
        );
      }
      const wanted = args[1] as Value;
      const found = list.items.findIndex((item) => valuesEqual(item, wanted));
      return { kind: 'number', value: found };
    }
    if (name === 'readFile') {
      this.requirePack('files');
      this.requireFeature('files');
      this.expectArity(name, args, 1);
      this.expectString(args[0] as Value, name, 'a path');
      this.permissionDiagnostic(
        this.permissions.fileRead ? 'unavailable' : 'denied',
        'fileRead',
      );
    }
    if (name === 'writeFile') {
      this.requireFeature('files');
      this.expectArity(name, args, 2);
      this.expectString(args[0] as Value, name, 'a path');
      this.expectString(args[1] as Value, name, 'the text to save');
      this.permissionDiagnostic(
        this.permissions.fileWrite ? 'unavailable' : 'denied',
        'fileWrite',
      );
    }
    if (name === 'fetch') {
      this.requireFeature('network');
      this.requirePack('http');
      this.expectArity(name, args, 1);
      this.expectString(args[0] as Value, name, 'a web address');
      this.permissionDiagnostic(
        this.permissions.network ? 'unavailable' : 'denied',
        'network',
      );
    }
    this.fail(
      'E6004',
      `I couldn't find a function called “${name}”. Check the spelling or declare it with a function block.`,
      `تابعی به نام «${name}» پیدا نکردم. املا را بررسی کنید یا آن را با بلاک تابع تعریف کنید.`,
      [
        'Built-in helpers include len, typeOf, math, strings, JSON, dates, crypto, readFile, writeFile and fetch. Turn packs on in Library packs.',
        'تابع‌های آمادهٔ داخلی شامل len، typeOf، ریاضی، رشته‌ها، JSON، تاریخ، رمزنگاری، readFile، writeFile و fetch هستند. بسته‌ها را در بسته‌های کتابخانه روشن کنید.',
      ],
    );
  }
}

function mapParseDiagnostic(diagnostic: ParseDiagnostic): RuntimeDiagnostic {
  return {
    code: diagnostic.code,
    line: diagnostic.line,
    column: diagnostic.column,
    message: diagnostic.message,
    ...(diagnostic.hint ? { hint: diagnostic.hint } : {}),
  };
}

export function runProgramLocal(
  language: LanguageDefinition,
  source: string,
  options: RunOptions = {},
): RunResult {
  const parsed = parseProgramLocal(language, source);
  if (parsed.diagnostics.length > 0) {
    return {
      ok: false,
      output: [],
      variables: {},
      steps: [],
      diagnostics: parsed.diagnostics.map(mapParseDiagnostic),
    };
  }
  return new Interpreter(language, options).run(parsed.program.statements);
}
