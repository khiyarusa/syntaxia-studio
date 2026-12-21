#!/usr/bin/env node
/**
 * Collects Windows release artifacts, copies bilingual release notes and license
 * files, and writes deterministic SHA256SUMS.txt + release-manifest.json.
 * No secrets/network: signing and publishing remain explicit owner-run steps.
 *
 * Usage:
 *   node scripts/build_release_manifest.mjs --dir artifacts --version 0.1.0
 */
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));

export function sha256File(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

function walk(dir, base = dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, base, out);
    else if (entry.isFile()) out.push(relative(base, full).split(sep).join('/'));
  }
  return out.sort();
}

export function buildReleaseManifest({
  dir,
  version,
  commit = 'local',
  root = ROOT,
  builtAt = null,
  includeNotes = true,
}) {
  const packageJson = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const tauriConf = JSON.parse(readFileSync(join(root, 'src-tauri', 'tauri.conf.json'), 'utf8'));
  if (packageJson.version !== tauriConf.version) {
    throw new Error(
      `Version mismatch: package.json ${packageJson.version} vs tauri.conf.json ${tauriConf.version}`,
    );
  }
  if (version && version !== packageJson.version) {
    throw new Error(`Requested version ${version} does not match package version ${packageJson.version}`);
  }
  const resolvedVersion = packageJson.version;
  const target = resolve(dir);
  if (!existsSync(target) || !statSync(target).isDirectory()) {
    throw new Error(`Artifacts directory does not exist: ${target}`);
  }
  if (includeNotes) {
    for (const lang of ['en', 'fa']) {
      const notes = join(root, 'docs', 'releases', `${resolvedVersion}.${lang}.md`);
      if (existsSync(notes)) copyFileSync(notes, join(target, `RELEASE_NOTES.${lang}.md`));
    }
    for (const name of ['LICENSE', 'SECURITY.md']) {
      const source = join(root, name);
      if (existsSync(source)) copyFileSync(source, join(target, name));
    }
  }
  const ignored = new Set(['SHA256SUMS.txt', 'release-manifest.json', 'release-manifest.test.json']);
  const files = walk(target)
    .filter((name) => !ignored.has(name))
    .map((name) => {
      const full = join(target, name);
      const data = readFileSync(full);
      return { name, bytes: data.length, sha256: sha256File(full) };
    });
  if (!files.some((file) => file.name.endsWith('.exe'))) {
    throw new Error('No executable or installer (.exe) found in artifacts directory');
  }
  const manifest = {
    name: 'Syntaxia Studio',
    version: resolvedVersion,
    commit,
    builtAt: builtAt ?? new Date().toISOString(),
    platform: 'windows-x64',
    requirements: {
      os: 'Windows 10/11 x64',
      webview2: 'Bundled bootstrapper installs WebView2 if missing',
      optionalToolchains: {
        rustc: 'Required for native executables, WASM exports and VS Code source rebuilds',
      },
    },
    signing: {
      codeSigned: false,
      note: 'Unsigned public CI artifact. Authenticode signing requires the owner certificate secrets (docs/20-deployment-release.md).',
    },
    files,
  };
  writeFileSync(join(target, 'release-manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  const sumLines = files.map((file) => `${file.sha256}  ${file.name}`).join('\n');
  writeFileSync(join(target, 'SHA256SUMS.txt'), `${sumLines}\n`);
  return manifest;
}

function parseArgs(argv) {
  const args = { dir: 'artifacts', version: null, commit: process.env.GITHUB_SHA || 'local' };
  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index] === '--dir' && argv[index + 1]) args.dir = argv[++index];
    else if (argv[index] === '--version' && argv[index + 1]) args.version = argv[++index];
    else if (argv[index] === '--commit' && argv[index + 1]) args.commit = argv[++index];
  }
  return args;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = parseArgs(process.argv.slice(2));
    const manifest = buildReleaseManifest({
      dir: args.dir,
      version: args.version,
      commit: args.commit,
    });
    console.log(
      `Release manifest ${manifest.version} (${manifest.commit.slice(0, 7)}): ${manifest.files.length} files`,
    );
    for (const file of manifest.files) {
      console.log(`  ${file.sha256}  ${file.name} (${file.bytes} bytes)`);
    }
  } catch (error) {
    console.error(`release manifest failed: ${error.message}`);
    process.exit(1);
  }
}
