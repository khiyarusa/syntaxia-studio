import type { LanguageDefinition } from './bridge/types';
import { TEMPLATES } from './templates';

export type CorpusMode = 'validate' | 'parse' | 'run' | 'types' | 'template';

export interface MistakeEntry {
  id: string;
  mode: CorpusMode;
  expectedCode: string;
  /** Mutates a cloned template before running the fixture. */
  language: (base: LanguageDefinition) => LanguageDefinition;
  source?: string;
  raw?: string;
  maxSteps?: number;
}

const clone = (id: string): LanguageDefinition =>
  JSON.parse(JSON.stringify(TEMPLATES.find((item) => item.id === id)!)) as LanguageDefinition;

const core = () => clone('core');
const salam = () => clone('salam');

/** 32 common beginner mistakes with real engine diagnostics + human fa/en copy. */
export const MISTAKE_CORPUS: MistakeEntry[] = [
  // Language design (10)
  { id: 'blank-name', mode: 'validate', expectedCode: 'E1001', language: (l) => ({ ...l, name: '   ' }) },
  { id: 'long-name', mode: 'validate', expectedCode: 'E1001', language: (l) => ({ ...l, name: 'a'.repeat(90) }) },
  { id: 'bad-id', mode: 'validate', expectedCode: 'E1002', language: (l) => ({ ...l, id: 'Bad ID!' }) },
  { id: 'empty-word', mode: 'validate', expectedCode: 'E1003', language: (l) => ({ ...l, keywords: { ...l.keywords, print: { en: '', fa: '' } } }) },
  { id: 'bad-symbol-word', mode: 'validate', expectedCode: 'E1004', language: (l) => ({ ...l, keywords: { ...l.keywords, print: { en: 'say hi!', fa: 'چاپ' } }, keywordLanguage: 'en' }) },
  { id: 'duplicate-word', mode: 'validate', expectedCode: 'E1005', language: (l) => ({ ...l, keywords: { ...l.keywords, print: { en: 'let', fa: 'چاپ' } }, keywordLanguage: 'en' }) },
  { id: 'missing-core-word', mode: 'validate', expectedCode: 'E1006', language: (l) => { const kw = { ...l.keywords }; delete kw.print; return { ...l, keywords: kw }; } },
  { id: 'bad-version', mode: 'validate', expectedCode: 'E1008', language: (l) => ({ ...l, version: 'one' }) },
  { id: 'bad-type-name', mode: 'validate', expectedCode: 'E1010', language: (l) => ({ ...l, types: { ...l.types, structs: [{ name: '1bad', fields: [] }] } }) },
  { id: 'cyclic-type', mode: 'validate', expectedCode: 'E1012', language: (l) => ({ ...l, types: { ...l.types, structs: [{ name: 'Node', fields: [{ name: 'next', type: 'Node' }] }] } }) },

  // Code mistakes (12)
  { id: 'stray-symbol', mode: 'parse', expectedCode: 'E5001', language: core, source: 'let x = 1 $' },
  { id: 'open-quote', mode: 'parse', expectedCode: 'E5002', language: core, source: 'let x = "hi' },
  { id: 'bad-indent', mode: 'parse', expectedCode: 'E5003', language: salam, source: 'if true\n    print("a")\n  print("b")\n' },
  { id: 'wrong-start', mode: 'parse', expectedCode: 'E5004', language: core, source: '123' },
  { id: 'missing-paren', mode: 'parse', expectedCode: 'E5005', language: core, source: 'print("hi"' },
  { id: 'feature-off', mode: 'parse', expectedCode: 'E5006', language: (l) => ({ ...l, features: { ...l.features, lists: false } }), source: 'let items = [1, 2]' },
  { id: 'operator-off', mode: 'parse', expectedCode: 'E5007', language: (l) => ({ ...l, operators: { ...l.operators, arithmetic: false } }), source: 'let x = 1 + 2' },
  { id: 'missing-brace', mode: 'parse', expectedCode: 'E5008', language: core, source: 'if true {\n  print("x")\n' },
  { id: 'keyword-as-name', mode: 'parse', expectedCode: 'E5009', language: core, source: 'let print = 1' },
  { id: 'huge-number', mode: 'parse', expectedCode: 'E5011', language: core, source: `let x = ${'9'.repeat(310)}` },
  { id: 'return-outside', mode: 'parse', expectedCode: 'E5012', language: core, source: 'return 1' },
  { id: 'too-deep', mode: 'parse', expectedCode: 'E5013', language: core, source: `print(${'('.repeat(2000)}1${')'.repeat(2000)})` },

  // Runtime mistakes (6)
  { id: 'unknown-box', mode: 'run', expectedCode: 'E6001', language: core, source: 'print(missing)' },
  { id: 'mixed-kinds', mode: 'run', expectedCode: 'E6002', language: core, source: 'let x = 1 + "a"\nprint(x)' },
  { id: 'divide-zero', mode: 'run', expectedCode: 'E6003', language: core, source: 'print(1 / 0)' },
  { id: 'wrong-inputs', mode: 'run', expectedCode: 'E6005', language: core, source: 'fn f(a: number) { return a }\nprint(f())' },
  { id: 'endless-loop', mode: 'run', expectedCode: 'E6008', language: core, source: 'while true {\n  print(1)\n}', maxSteps: 1000 },
  { id: 'needs-permission', mode: 'run', expectedCode: 'E6010', language: core, source: 'print(readFile("notes.txt"))' },

  // Type mistakes (2)
  { id: 'wrong-annotation', mode: 'types', expectedCode: 'E7008', language: core, source: 'let x: number = "hi"' },
  { id: 'wrong-return-type', mode: 'types', expectedCode: 'E7014', language: core, source: 'fn f(): number { return "x" }\nprint(f())' },

  // File mistakes (2)
  { id: 'broken-template-file', mode: 'template', expectedCode: 'E2101', language: core, raw: '{broken' },
  {
    id: 'invalid-template-content',
    mode: 'template',
    expectedCode: 'E2102',
    language: core,
    raw: JSON.stringify({
      ...core(),
      keywords: { ...core().keywords, print: { en: '', fa: '' } },
    }),
  },
];

export const CORPUS_MINIMUM = 30;
