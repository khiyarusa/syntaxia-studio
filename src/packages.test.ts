import { describe, expect, it } from 'vitest';
import fixtureCases from '../examples/fixtures/package-cases.json';
import { TEMPLATES } from './templates';
import { runProgramLocal } from './interpreter';
import {
  BUILTIN_PACKAGES,
  EDGE_PACKAGES,
  combinedExampleSource,
  compareVersions,
  lockLabel,
  parseLock,
  resolveInstall,
  resolveUninstall,
  satisfies,
  scanPackage,
  serializeLock,
  type LockEntry,
  type PackageManifest,
} from './packages';

interface Case {
  name: string;
  catalog: 'main' | 'edge';
  installed?: string[];
  action: 'install' | 'uninstall';
  packageId: string;
  allowSensitive?: boolean;
  expectedOk: boolean;
  expectedAdded: string[];
  expectedInstalled: string[];
  expectedCodes: string[];
}

const cases = fixtureCases as unknown as Case[];

function parseInstalled(items: string[] = []): LockEntry[] {
  return items.map((label) => {
    const [id, version] = label.split('@');
    return { id: id as string, version: version as string };
  });
}

describe('stage 11 package manager (locked to Rust fixtures)', () => {
  it('matches every shared package fixture', () => {
    expect(cases.length).toBeGreaterThanOrEqual(14);
    for (const testCase of cases) {
      const catalog = testCase.catalog === 'edge' ? EDGE_PACKAGES : BUILTIN_PACKAGES;
      const installed = parseInstalled(testCase.installed);
      const result =
        testCase.action === 'uninstall'
          ? resolveUninstall(catalog, installed, testCase.packageId)
          : resolveInstall(
              catalog,
              installed,
              testCase.packageId,
              Boolean(testCase.allowSensitive),
            );
      expect(result.ok, testCase.name).toBe(testCase.expectedOk);
      expect(result.added.map(lockLabel), testCase.name).toEqual(testCase.expectedAdded);
      expect(result.installed.map(lockLabel), testCase.name).toEqual(
        testCase.expectedInstalled,
      );
      expect(
        result.diagnostics.map((item) => item.code),
        testCase.name,
      ).toEqual(testCase.expectedCodes);
      for (const diagnostic of result.diagnostics) {
        expect(diagnostic.message.en.length).toBeGreaterThan(5);
        expect(diagnostic.message.fa.length).toBeGreaterThan(5);
      }
    }
  });

  it('implements semver constraints and lockfile serialization', () => {
    expect(satisfies('1.2.3', '^1.0.0')).toBe(true);
    expect(satisfies('1.2.3', '~1.2.0')).toBe(true);
    expect(satisfies('1.3.0', '~1.2.0')).toBe(false);
    expect(satisfies('2.0.0', '>=1.0.0 <3.0.0')).toBe(true);
    expect(satisfies('0.2.5', '^0.2.0')).toBe(true);
    expect(satisfies('0.3.0', '^0.2.0')).toBe(false);
    expect(satisfies('1.0.0', '*')).toBe(true);
    expect(compareVersions('1.10.0', '1.2.0')).toBeGreaterThan(0);
    const raw = serializeLock([
      { id: 'b', version: '1.0.0' },
      { id: 'a', version: '1.0.0' },
    ]);
    expect(parseLock(raw).map(lockLabel)).toEqual(['a@1.0.0', 'b@1.0.0']);
    expect(parseLock('not json')).toEqual([]);
  });

  it('runs every bundled package example with installed sources', () => {
    const expected: Record<string, string[]> = {
      'salam-greetings': ['سلام دنیا'],
      'salam-polish': ['سلام دنیا!'],
      'pixel-math': ['39'],
      'core-utils': ['42'],
    };
    for (const [id, output] of Object.entries(expected)) {
      const install = resolveInstall(BUILTIN_PACKAGES, [], id, false);
      expect(install.ok).toBe(true);
      const source = combinedExampleSource(BUILTIN_PACKAGES, install.installed, id);
      expect(source).not.toBeNull();
      const manifest = BUILTIN_PACKAGES.find((pkg) => pkg.id === id) as PackageManifest;
      const language = TEMPLATES.find((item) => item.id === manifest.languageId);
      expect(language).toBeDefined();
      const result = runProgramLocal(language!, source as string);
      expect(result.ok, JSON.stringify(result.diagnostics)).toBe(true);
      expect(result.output).toEqual(output);
    }
  });

  it('flags sensitive helpers and blocks them until opt-in', () => {
    const net = BUILTIN_PACKAGES.find((pkg) => pkg.id === 'pixel-net') as PackageManifest;
    const findings = scanPackage(net);
    expect(findings[0]?.code).toBe('W1101');
    const blocked = resolveInstall(BUILTIN_PACKAGES, [], 'pixel-net', false);
    expect(blocked.ok).toBe(false);
    expect(blocked.installed).toEqual([]);
    const allowed = resolveInstall(BUILTIN_PACKAGES, [], 'pixel-net', true);
    expect(allowed.ok).toBe(true);
    expect(allowed.installed.map(lockLabel)).toEqual(['pixel-net@0.1.0']);
  });
});
