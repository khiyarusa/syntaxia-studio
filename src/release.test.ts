import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(__dirname, '..');
const script = join(root, 'scripts', 'build_release_manifest.mjs');

function run(args: string[]): string {
  return execFileSync(process.execPath, [script, ...args], {
    cwd: root,
    encoding: 'utf8',
  });
}

describe('stage 17 release manifest', () => {
  it('writes checksums, manifest, release notes and license for Windows artifacts', () => {
    const dir = mkdtempSync(join(tmpdir(), 'syntaxia-release-'));
    const nested = join(dir, 'bundle');
    mkdirSync(nested);
    writeFileSync(join(dir, 'syntaxia-studio_7.0.0_x64.exe'), 'fake exe bytes');
    writeFileSync(join(nested, 'syntaxia-studio_7.0.0_x64-setup.exe'), 'fake installer');
    const output = run(['--dir', dir, '--version', '7.0.0', '--commit', 'abcdef1234567']);
    expect(output).toContain('Release manifest 7.0.0 (abcdef1)');
    const manifest = JSON.parse(readFileSync(join(dir, 'release-manifest.json'), 'utf8'));
    expect(manifest.name).toBe('Syntaxia Studio');
    expect(manifest.version).toBe('7.0.0');
    expect(manifest.platform).toBe('windows-x64');
    expect(manifest.signing.codeSigned).toBe(false);
    expect(manifest.files.map((file: { name: string }) => file.name)).toEqual([
      'LICENSE',
      'RELEASE_NOTES.en.md',
      'RELEASE_NOTES.fa.md',
      'SECURITY.md',
      'bundle/syntaxia-studio_7.0.0_x64-setup.exe',
      'syntaxia-studio_7.0.0_x64.exe',
    ]);
    expect(manifest.files.every((file: { sha256: string }) => /^[0-9a-f]{64}$/.test(file.sha256))).toBe(true);
    const sums = readFileSync(join(dir, 'SHA256SUMS.txt'), 'utf8').trim().split('\n');
    expect(sums.length).toBe(6);
    expect(sums.join('\n')).toContain('syntaxia-studio_7.0.0_x64-setup.exe');
    expect(readFileSync(join(dir, 'RELEASE_NOTES.en.md'), 'utf8')).toContain('Stages 70–79');
    expect(readFileSync(join(dir, 'RELEASE_NOTES.fa.md'), 'utf8')).toContain('مرحله‌های ۷۰ تا ۷۹');
    expect(readFileSync(join(dir, 'LICENSE'), 'utf8').length).toBeGreaterThan(100);
  });

  it('fails clearly on version mismatch, missing directory or missing executables', () => {
    const dir = mkdtempSync(join(tmpdir(), 'syntaxia-release-bad-'));
    writeFileSync(join(dir, 'notes.txt'), 'no exe here');
    expect(() => run(['--dir', join(dir, 'missing')])).toThrow();
    expect(() => run(['--dir', dir])).toThrow();
    expect(() => run(['--dir', dir, '--version', '9.9.9'])).toThrow();
  });

  it('keeps the 7.0.0 version, release notes, Tauri config and browser info aligned, plus old migrations', () => {
    const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
    const tauri = JSON.parse(readFileSync(join(root, 'src-tauri', 'tauri.conf.json'), 'utf8'));
    expect(pkg.version).toBe('7.0.0');
    expect(tauri.version).toBe('7.0.0');
    const browser = readFileSync(join(root, 'src', 'bridge', 'browser.ts'), 'utf8');
    expect(browser).toContain("version: '7.0.0'");
    for (const lang of ['en', 'fa']) {
      const notes = readFileSync(join(root, 'docs', 'releases', `7.0.0.${lang}.md`), 'utf8');
      expect(notes.length).toBeGreaterThan(1000);
      expect(notes).toContain(lang === 'fa' ? '۷٫۰٫۰' : '7.0.0');
    }
    const notesFa = readFileSync(join(root, 'docs', 'releases', '7.0.0.fa.md'), 'utf8');
    expect(notesFa).toMatch(/[۰-۹]/);
    const migration = readFileSync(join(root, 'examples', 'fixtures', 'v3-project-ir1.json'), 'utf8');
    expect(migration).toContain('"formatVersion": 1');
    expect(migration).toContain('"irVersion": 1');
  });
});


describe('v7 release version alignment', () => {
  it('keeps Cargo workspace, lockfile, Tauri config, frontend, README and changelog at 7.0.0', () => {
    const cargo = readFileSync(join(root, 'Cargo.toml'), 'utf8');
    const lock = readFileSync(join(root, 'Cargo.lock'), 'utf8');
    const lockJson = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8'));
    expect(cargo).toContain('version = "7.0.0"');
    expect(lock).toMatch(/name = "syntaxia-ir"\nversion = "7\.0\.0"/);
    expect(lockJson.version).toBe('7.0.0');
    expect(lockJson.packages[''].version).toBe('7.0.0');
    const notesEn = readFileSync(join(root, 'docs', 'releases', '7.0.0.en.md'), 'utf8');
    const notesFa = readFileSync(join(root, 'docs', 'releases', '7.0.0.fa.md'), 'utf8');
    expect(notesEn).toContain('7.0.0');
    expect(notesFa).toContain('۷٫۰٫۰');
    const changelog = readFileSync(join(root, 'CHANGELOG.md'), 'utf8');
    expect(changelog).toMatch(/^# Changelog\n\n## 7\.0\.0/);
    const readmeEn = readFileSync(join(root, 'README.md'), 'utf8');
    const readmeFa = readFileSync(join(root, 'README.fa.md'), 'utf8');
    expect(readmeEn).toContain('syntaxia-studio_7.0.0_x64-setup.exe');
    expect(readmeFa).toContain('syntaxia-studio_7.0.0_x64-setup.exe');
    const ci = readFileSync(join(root, '.github', 'workflows', 'ci.yml'), 'utf8');
    expect(ci).toContain('--version 7.0.0');
  });
});
