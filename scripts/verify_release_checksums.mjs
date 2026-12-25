#!/usr/bin/env node
// Stage 79: verify a downloaded release directory against SHA256SUMS.txt and
// release-manifest.json. Works on the GitHub Release assets (or the CI
// windows-app artifact) without network access.
// Usage: node scripts/verify_release_checksums.mjs --dir <release-assets-dir> [--version 7.0.0]
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

function parseArgs(argv) {
  const args = { dir: null, version: null };
  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index] === '--dir' && argv[index + 1]) args.dir = argv[++index];
    else if (argv[index] === '--version' && argv[index + 1]) args.version = argv[++index];
  }
  return args;
}

function sha256(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

const args = parseArgs(process.argv.slice(2));
if (!args.dir) {
  console.error('Usage: node scripts/verify_release_checksums.mjs --dir <release-assets-dir> [--version 7.0.0]');
  process.exit(2);
}
const dir = resolve(args.dir);
const failures = [];
const check = (ok, message) => {
  console.log(`  ${ok ? 'PASS' : 'FAIL'} ${message}`);
  if (!ok) failures.push(message);
};

const sumsPath = join(dir, 'SHA256SUMS.txt');
const manifestPath = join(dir, 'release-manifest.json');
check(existsSync(sumsPath), 'SHA256SUMS.txt exists');
check(existsSync(manifestPath), 'release-manifest.json exists');

if (existsSync(sumsPath)) {
  const lines = readFileSync(sumsPath, 'utf8')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  check(lines.length > 0, `SHA256SUMS.txt lists ${lines.length} file(s)`);
  for (const line of lines) {
    const match = line.match(/^([0-9a-f]{64})\s+\*?(.+)$/i);
    if (!match) {
      check(false, `malformed checksum line: ${line}`);
      continue;
    }
    const [, expected, name] = match;
    const target = join(dir, name);
    if (!existsSync(target)) {
      check(false, `${name} is listed but missing`);
      continue;
    }
    const actual = sha256(target);
    check(actual.toLowerCase() === expected.toLowerCase(), `${name} sha256 matches`);
  }
}

if (existsSync(manifestPath)) {
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  if (args.version) {
    check(manifest.version === args.version, `manifest version ${manifest.version} === ${args.version}`);
  }
  check(manifest.signing?.codeSigned === false, 'manifest honestly records codeSigned=false');
  check(
    manifest.files.some((file) => file.name.endsWith('-setup.exe')),
    'manifest lists the NSIS installer',
  );
  check(
    manifest.files.some((file) => /_x64\.exe$/.test(file.name) && !file.name.endsWith('-setup.exe')),
    'manifest lists the portable exe',
  );
  for (const file of manifest.files ?? []) {
    const target = join(dir, file.name);
    if (!existsSync(target)) {
      check(false, `${file.name} in manifest is missing`);
      continue;
    }
    const bytes = statSync(target).size;
    check(bytes === file.bytes, `${file.name} size ${bytes} === manifest ${file.bytes}`);
    if (existsSync(target)) {
      check(sha256(target) === file.sha256, `${file.name} manifest sha256 matches`);
    }
  }
}

if (failures.length) {
  console.error(`\nrelease checksum verification failed: ${failures.length} issue(s)`);
  process.exit(1);
}
console.log('release checksum verification passed.');
