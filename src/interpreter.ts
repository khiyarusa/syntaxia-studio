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
    this.scopes.push(new Map());
    fn.params.forEach((param, index) => this.define(param, args[index] as Value));
    try {
      this.recordStep('call', savedLine, savedColumn);
    } catch (error) {
      this.scopes.pop();
      this.callDepth -= 1;
      throw error;
    }
    let flow: Flow = null;
    try {
      flow = this.executeBlock(fn.body);
    } catch (error) {
      this.scopes.pop();
      this.callDepth -= 1;
      this.currentLine = savedLine;
      this.currentColumn = savedColumn;
      throw error;
    }
    this.scopes.pop();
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

  private callBuiltin(name: string, args: Value[]): Value {
    if (name === 'len') {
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
    if (name === 'readFile') {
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
        'Built-in helpers are len, readFile, writeFile and fetch.',
        'تابع‌های آمادهٔ داخلی عبارت‌اند از len، readFile، writeFile و fetch.',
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
