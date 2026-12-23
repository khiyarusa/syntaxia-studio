/**
 * Browser mirror of `crates/syntaxia-packages`: semver constraint resolution,
 * dependency ordering/cycle detection, security scanning and lock helpers.
 * Shared fixtures (`examples/fixtures/package-cases.json`) lock parity with Rust.
 */
import registry from '../examples/packages/registry.json';
import edgeRegistry from '../examples/fixtures/package-edge-registry.json';
import type { LocalizedText } from './bridge/types';

export interface PackageDependency {
  id: string;
  constraint: string;
}

export interface PackageFunction {
  name: string;
  params: string[];
  summary: LocalizedText;
}

export interface PackageManifest {
  id: string;
  version: string;
  name: LocalizedText;
  description: LocalizedText;
  author: string;
  license: string;
  languageId: string;
  dependencies: PackageDependency[];
  functions: PackageFunction[];
  example: string;
  source: string;
}

export interface LockEntry {
  id: string;
  version: string;
}

export interface PackageDiagnostic {
  code: string;
  severity: 'error' | 'warning';
  packageId: string;
  message: LocalizedText;
}

export interface PackageActionResult {
  ok: boolean;
  installed: LockEntry[];
  added: LockEntry[];
  diagnostics: PackageDiagnostic[];
}

export interface PackageCatalogResult {
  catalog: PackageManifest[];
  installed: LockEntry[];
}

export const BUILTIN_PACKAGES = registry as unknown as PackageManifest[];
export const EDGE_PACKAGES = edgeRegistry as unknown as PackageManifest[];

function local(en: string, fa: string): LocalizedText {
  return { en, fa };
}

export function lockLabel(entry: LockEntry): string {
  return `${entry.id}@${entry.version}`;
}

function parseVersion(text: string): [number, number, number] | null {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(text.trim());
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

export function compareVersions(a: string, b: string): number {
  const left = parseVersion(a);
  const right = parseVersion(b);
  if (!left || !right) return 0;
  for (let i = 0; i < 3; i += 1) {
    if (left[i] !== right[i]) return left[i] - right[i];
  }
  return 0;
}

function matchesSingle(version: [number, number, number], rawToken: string): boolean {
  const token = rawToken.trim();
  if (token === '' || token === '*') return true;
  let op = '=';
  let rest = token;
  for (const prefix of ['>=', '<=', '>', '<', '^', '~', '=']) {
    if (token.startsWith(prefix)) {
      op = prefix;
      rest = token.slice(prefix.length);
      break;
    }
  }
  const base = parseVersion(rest);
  if (!base) return false;
  const [vmaj, vmin, vpatch] = version;
  const [bmaj, bmin, bpatch] = base;
  const cmp = version[0] - bmaj || version[1] - bmin || version[2] - bpatch;
  switch (op) {
    case '=':
      return cmp === 0;
    case '>=':
      return cmp >= 0;
    case '<=':
      return cmp <= 0;
    case '>':
      return cmp > 0;
    case '<':
      return cmp < 0;
    case '^':
      if (bmaj > 0) return vmaj === bmaj && cmp >= 0;
      if (bmin > 0) return vmaj === 0 && vmin === bmin && cmp >= 0;
      return vmaj === 0 && vmin === 0 && vpatch === bpatch;
    case '~':
      return vmaj === bmaj && vmin === bmin && cmp >= 0;
    default:
      return false;
  }
}

export function satisfies(version: string, constraint: string): boolean {
  const parsed = parseVersion(version);
  if (!parsed) return false;
  const tokens = constraint.replaceAll(',', ' ').split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;
  return tokens.every((token) => matchesSingle(parsed, token));
}

function nextDependencyVersion(
  catalog: PackageManifest[],
  id: string,
  constraint: string,
): PackageManifest | null {
  let best: PackageManifest | null = null;
  let bestVersion: [number, number, number] | null = null;
  for (const pkg of catalog) {
    if (pkg.id !== id) continue;
    const version = parseVersion(pkg.version);
    if (!version) continue;
    if (!satisfies(pkg.version, constraint)) continue;
    if (
      !bestVersion ||
      version[0] > bestVersion[0] ||
      (version[0] === bestVersion[0] &&
        (version[1] > bestVersion[1] ||
          (version[1] === bestVersion[1] && version[2] > bestVersion[2])))
    ) {
      best = pkg;
      bestVersion = version;
    }
  }
  return best;
}

function validPackageId(id: string): boolean {
  return /^[a-z0-9-]+$/.test(id);
}

function error(packageId: string, code: string, en: string, fa: string): PackageDiagnostic {
  return { code, severity: 'error', packageId, message: local(en, fa) };
}

function warning(packageId: string, code: string, en: string, fa: string): PackageDiagnostic {
  return { code, severity: 'warning', packageId, message: local(en, fa) };
}

const BIDI_CONTROL_CODES = new Set<number>([
  0x061c, 0x200e, 0x200f, 0x202a, 0x202b, 0x202c, 0x202d, 0x202e, 0x2066, 0x2067,
  0x2068, 0x2069,
]);

/** Hidden bidirectional control characters (Trojan Source style). ZWNJ is allowed. */
export function containsBidiControls(text: string): boolean {
  for (const ch of text) {
    const code = ch.codePointAt(0);
    if (code !== undefined && BIDI_CONTROL_CODES.has(code)) return true;
  }
  return false;
}

export function scanPackage(manifest: PackageManifest): PackageDiagnostic[] {
  const findings: PackageDiagnostic[] = [];
  const invalid: string[] = [];
  if (!validPackageId(manifest.id)) invalid.push('id');
  if (!parseVersion(manifest.version)) invalid.push('version');
  if (!manifest.name.en.trim() || !manifest.name.fa.trim()) invalid.push('name');
  if (!manifest.description.en.trim() || !manifest.description.fa.trim()) {
    invalid.push('description');
  }
  if (!manifest.languageId.trim()) invalid.push('languageId');
  if (manifest.dependencies.some((dep) => !validPackageId(dep.id))) {
    invalid.push('dependencies');
  }
  if (manifest.functions.length === 0 && !manifest.example.trim()) invalid.push('functions');
  if (invalid.length > 0) {
    findings.push(
      error(
        manifest.id,
        'E1101',
        `This package manifest has invalid or missing fields: ${invalid.join(', ')}. Fix the manifest and try again.`,
        `این مانیفست بسته فیلدهای نامعتبر یا گم‌شده دارد: ${invalid.join('، ')}. مانیفست را درست کن و دوباره تلاش کن.`,
      ),
    );
  }
  const compact = manifest.source.replace(/\s+/g, '');
  const risky = ['fetch(', 'readFile(', 'writeFile('].filter((needle) =>
    compact.includes(needle),
  );
  if (risky.length > 0) {
    findings.push(
      warning(
        manifest.id,
        'W1101',
        `This package uses file or network helpers (${risky.join(', ')}). Review its source and opt in before installing.`,
        `این بسته از کمک‌کننده‌های فایل یا شبکه استفاده می‌کند (${risky.join('، ')}). کد آن را بررسی کن و پیش از نصب تأیید بده.`,
      ),
    );
  }
  const sensitiveTexts = [
    manifest.source,
    manifest.example,
    manifest.name.en,
    manifest.name.fa,
    manifest.description.en,
    manifest.description.fa,
    manifest.author,
    ...manifest.functions.flatMap((fn) => [fn.name, fn.summary.en, fn.summary.fa]),
  ];
  if (sensitiveTexts.some((text) => containsBidiControls(text))) {
    findings.push(
      warning(
        manifest.id,
        'W1103',
        'This package contains hidden bidirectional text control characters. Review its source carefully before installing.',
        'این بسته کاراکترهای کنترلی دوسویهٔ پنهان دارد. پیش از نصب کد آن را با دقت بررسی کن.',
      ),
    );
  }
  const byteLength = new TextEncoder().encode(manifest.source).length;
  if (byteLength > 20000) {
    findings.push(
      warning(
        manifest.id,
        'W1102',
        'This package is unusually large; review its source before installing.',
        'این بسته به‌طور غیرمعمول بزرگ است؛ پیش از نصب کد آن را بررسی کن.',
      ),
    );
  }
  return findings;
}

export function parseLock(raw: string | null): LockEntry[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as { packages?: unknown };
    if (!Array.isArray(parsed.packages)) return [];
    const entries: LockEntry[] = [];
    for (const item of parsed.packages) {
      if (
        typeof item === 'object' &&
        item !== null &&
        typeof (item as LockEntry).id === 'string' &&
        typeof (item as LockEntry).version === 'string'
      ) {
        entries.push({ id: (item as LockEntry).id, version: (item as LockEntry).version });
      }
    }
    return entries.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  } catch {
    return [];
  }
}

export function serializeLock(installed: LockEntry[]): string {
  const packages = [...installed].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return `${JSON.stringify({ formatVersion: 1, packages }, null, 2)}\n`;
}

export function resolveInstall(
  catalog: PackageManifest[],
  installed: LockEntry[],
  targetId: string,
  allowSensitive = false,
): PackageActionResult {
  const diagnostics: PackageDiagnostic[] = [];
  if (!catalog.some((pkg) => pkg.id === targetId)) {
    return {
      ok: false,
      installed,
      added: [],
      diagnostics: [
        error(
          targetId,
          'E1106',
          `Package “${targetId}” wasn't found in the catalog.`,
          `بستهٔ «${targetId}» در فهرست پیدا نشد.`,
        ),
      ],
    };
  }
  const root = catalog.find((pkg) => pkg.id === targetId);
  if (root) {
    const rootErrors = scanPackage(root).filter((finding) => finding.severity === 'error');
    if (rootErrors.length > 0) {
      return { ok: false, installed, added: [], diagnostics: rootErrors };
    }
  }
  const installedVersions = new Map(installed.map((entry) => [entry.id, entry.version]));
  const selected = new Map<string, PackageManifest>();
  const visiting: string[] = [];
  const addedVersions = new Map<string, string>();
  const order: LockEntry[] = [];

  const visit = (id: string, constraint: string): boolean => {
    if (visiting.includes(id)) {
      const chain = visiting.join(' → ');
      diagnostics.push(
        error(
          id,
          'E1103',
          `Dependency cycle detected: ${chain} → ${id}.`,
          `چرخهٔ وابستگی پیدا شد: ${chain} → ${id}.`,
        ),
      );
      return false;
    }
    const existing = selected.get(id);
    if (existing) {
      if (satisfies(existing.version, constraint)) return true;
      diagnostics.push(
        error(
          id,
          'E1104',
          `Version conflict for “${id}”: selected ${existing.version} does not satisfy “${constraint}”.`,
          `تضاد نسخه برای «${id}»: نسخهٔ انتخاب‌شدهٔ ${existing.version} شرط «${constraint}» را برآورده نمی‌کند.`,
        ),
      );
      return false;
    }
    const installedVersion = installedVersions.get(id);
    if (installedVersion) {
      if (satisfies(installedVersion, constraint)) {
        const manifest = catalog.find(
          (pkg) => pkg.id === id && pkg.version === installedVersion,
        );
        if (manifest) {
          for (const finding of scanPackage(manifest)) {
            diagnostics.push(finding);
            if (
              (finding.code === 'W1101' || finding.code === 'W1103') &&
              !allowSensitive
            ) {
              return false;
            }
          }
          selected.set(id, manifest);
          return true;
        }
      }
      diagnostics.push(
        error(
          id,
          'E1104',
          `Installed version ${installedVersion} of “${id}” does not satisfy “${constraint}”. Uninstall it first or choose a compatible package.`,
          `نسخهٔ نصب‌شدهٔ ${installedVersion} از «${id}» شرط «${constraint}» را برآورده نمی‌کند. اول آن را حذف کن یا بستهٔ سازگار انتخاب کن.`,
        ),
      );
      return false;
    }
    const pkg = nextDependencyVersion(catalog, id, constraint);
    if (!pkg) {
      const idExists = catalog.some((item) => item.id === id);
      diagnostics.push(
        idExists
          ? error(
              id,
              'E1104',
              `No version of “${id}” satisfies “${constraint}”. Check the required version and try again.`,
              `هیچ نسخه‌ای از «${id}» شرط «${constraint}» را برآورده نمی‌کند. نسخهٔ موردنیاز را بررسی کن و دوباره تلاش کن.`,
            )
          : error(
              id,
              'E1102',
              `Required package “${id}” wasn't found in the catalog.`,
              `بستهٔ موردنیاز «${id}» در فهرست پیدا نشد.`,
            ),
      );
      return false;
    }
    let ok = true;
    for (const finding of scanPackage(pkg)) {
      if (finding.severity === 'error') {
        diagnostics.push(finding);
        ok = false;
      } else if (
        (finding.code === 'W1101' || finding.code === 'W1103') &&
        !allowSensitive
      ) {
        diagnostics.push(finding);
        ok = false;
      } else {
        diagnostics.push(finding);
      }
    }
    if (!ok) return false;
    visiting.push(id);
    for (const dependency of pkg.dependencies) {
      if (!visit(dependency.id, dependency.constraint)) {
        visiting.pop();
        return false;
      }
    }
    visiting.pop();
    if (installedVersions.get(pkg.id) !== pkg.version) {
      addedVersions.set(pkg.id, pkg.version);
      order.push({ id: pkg.id, version: pkg.version });
    }
    selected.set(pkg.id, pkg);
    return true;
  };

  if (!visit(targetId, '*')) {
    return { ok: false, installed, added: [], diagnostics };
  }
  const finalVersions = new Map(installedVersions);
  for (const [id, version] of addedVersions) finalVersions.set(id, version);
  const finalInstalled = Array.from(finalVersions.entries())
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([id, version]) => ({ id, version }));
  const seen = new Set<string>();
  const deduped = diagnostics.filter((item) => {
    const key = `${item.code}:${item.packageId}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return { ok: true, installed: finalInstalled, added: order, diagnostics: deduped };
}

export function resolveUninstall(
  catalog: PackageManifest[],
  installed: LockEntry[],
  targetId: string,
): PackageActionResult {
  if (!installed.some((entry) => entry.id === targetId)) {
    return {
      ok: false,
      installed,
      added: [],
      diagnostics: [
        error(
          targetId,
          'E1106',
          `Package “${targetId}” isn't installed.`,
          `بستهٔ «${targetId}» نصب نیست.`,
        ),
      ],
    };
  }
  const dependents: string[] = [];
  for (const entry of installed) {
    if (entry.id === targetId) continue;
    const manifest = catalog.find(
      (pkg) => pkg.id === entry.id && pkg.version === entry.version,
    );
    if (manifest?.dependencies.some((dep) => dep.id === targetId)) {
      dependents.push(entry.id);
    }
  }
  if (dependents.length > 0) {
    return {
      ok: false,
      installed,
      added: [],
      diagnostics: [
        error(
          targetId,
          'E1105',
          `“${targetId}” is needed by ${dependents.join(', ')}. Remove ${dependents.join(', ')} first.`,
          `«${targetId}» برای ${dependents.join('، ')} لازم است. اول ${dependents.join('، ')} را حذف کن.`,
        ),
      ],
    };
  }
  return {
    ok: true,
    installed: installed.filter((entry) => entry.id !== targetId),
    added: [],
    diagnostics: [],
  };
}

export function combinedExampleSource(
  catalog: PackageManifest[],
  installed: LockEntry[],
  targetId: string,
): string | null {
  const parts: string[] = [];
  for (const entry of installed) {
    const manifest = catalog.find(
      (pkg) => pkg.id === entry.id && pkg.version === entry.version,
    );
    if (manifest) parts.push(manifest.source.trimEnd());
  }
  const target =
    catalog.find(
      (pkg) =>
        pkg.id === targetId &&
        installed.some((entry) => entry.id === targetId && entry.version === pkg.version),
    ) ?? catalog.find((pkg) => pkg.id === targetId);
  if (!target) return null;
  parts.push(target.source.trimEnd());
  parts.push(target.example.trimEnd());
  return `${parts.join('\n')}\n`;
}

export interface PackageUpdate {
  id: string;
  from: string;
  to: string;
  changes: string[];
  summary: LocalizedText;
}

/** Plans one-click updates for installed packages that have a newer catalog version. */
export function planPackageUpdates(
  catalog: PackageManifest[],
  installed: LockEntry[],
): PackageUpdate[] {
  const updates: PackageUpdate[] = [];
  for (const entry of installed) {
    const options = catalog
      .filter((pkg) => pkg.id === entry.id && compareVersions(pkg.version, entry.version) > 0)
      .sort((a, b) => compareVersions(b.version, a.version));
    const latest = options[0];
    if (!latest) continue;
    const before = catalog.find(
      (pkg) => pkg.id === entry.id && pkg.version === entry.version,
    );
    const changes: string[] = [];
    if (before) {
      const oldFns = new Set(before.functions.map((fn) => fn.name));
      const newFns = new Set(latest.functions.map((fn) => fn.name));
      for (const name of newFns) if (!oldFns.has(name)) changes.push(`+ ${name}`);
      for (const name of oldFns) if (!newFns.has(name)) changes.push(`- ${name}`);
      if (before.description.en !== latest.description.en) changes.push('~ description');
      if (before.dependencies.length !== latest.dependencies.length) {
        changes.push('~ dependencies');
      }
    }
    if (changes.length === 0) changes.push(`${entry.version} → ${latest.version}`);
    updates.push({
      id: entry.id,
      from: entry.version,
      to: latest.version,
      changes,
      summary: local(
        `Update “${latest.name.en}” from ${entry.version} to ${latest.version}: ${changes.join(', ')}`,
        `به‌روزرسانی «${latest.name.fa}» از ${entry.version} به ${latest.version}: ${changes.join('، ')}`,
      ),
    });
  }
  return updates.sort((a, b) => a.id.localeCompare(b.id));
}

/** Applies all planned updates in one click (idempotent lockfile result). */
export function applyPackageUpdates(
  catalog: PackageManifest[],
  installed: LockEntry[],
): PackageActionResult {
  const updates = planPackageUpdates(catalog, installed);
  if (updates.length === 0) {
    return { ok: true, installed, added: [], diagnostics: [] };
  }
  let next = [...installed];
  const added: LockEntry[] = [];
  const diagnostics: PackageDiagnostic[] = [];
  for (const update of updates) {
    const latest = catalog.find(
      (pkg) => pkg.id === update.id && pkg.version === update.to,
    );
    const updateCatalog = latest
      ? catalog.filter((pkg) => pkg.id !== update.id || pkg.version === update.to)
      : catalog;
    const withoutOld = next.filter((entry) => entry.id !== update.id);
    const result = resolveInstall(updateCatalog, withoutOld, update.id, true);
    if (!result.ok) {
      diagnostics.push(...result.diagnostics);
      continue;
    }
    next = result.installed;
    added.push({ id: update.id, version: update.to });
  }
  return {
    ok: diagnostics.length === 0,
    installed: next,
    added,
    diagnostics,
  };
}
