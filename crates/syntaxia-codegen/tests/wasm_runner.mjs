// Runs a generated Syntaxia WASM module and prints JSON {status, text} to stdout.
// Usage: node wasm_runner.mjs path/to/program.wasm
import { readFile } from 'node:fs/promises';

const wasmPath = process.argv[2];
if (!wasmPath) {
  console.error('usage: node wasm_runner.mjs <program.wasm>');
  process.exit(2);
}

const bytes = await readFile(wasmPath);
const { instance } = await WebAssembly.instantiate(bytes, {});
const exports = instance.exports;
if (typeof exports.syntaxia_run !== 'function') {
  console.error('module is missing syntaxia_run export');
  process.exit(3);
}
const status = exports.syntaxia_run();
const pointer = exports.syntaxia_result_ptr();
const length = exports.syntaxia_result_len();
const memory = exports.memory;
let text = '';
if (length > 0) {
  const view = new Uint8Array(memory.buffer, pointer, length);
  text = new TextDecoder().decode(view);
}
process.stdout.write(JSON.stringify({ status, text }));
