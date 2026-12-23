import { useCallback, useEffect, useMemo, useState } from 'react';
import type { LanguageDefinition, ProjectBridge, RunResult } from '../bridge/types';
import { useI18n } from '../i18n/I18nProvider';
import { HelpTip } from './HelpTip';
import {
  BUILTIN_PACKAGES,
  combinedExampleSource,
  scanPackage,
  type PackageActionResult,
  type PackageManifest,
  type LockEntry,
} from '../packages';
import { HumanErrorCard } from './HumanErrorCard';

interface PackagesPanelProps {
  bridge: ProjectBridge;
  language: LanguageDefinition;
  onInsertCode: (code: string) => void;
}

function isInstalled(installed: LockEntry[], id: string): boolean {
  return installed.some((entry) => entry.id === id);
}

export function PackagesPanel({ bridge, language, onInsertCode }: PackagesPanelProps) {
  const { t, lang, formatNumber } = useI18n();
  const [catalog, setCatalog] = useState<PackageManifest[]>([]);
  const [installed, setInstalled] = useState<LockEntry[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [reports, setReports] = useState<Record<string, PackageActionResult>>({});
  const [allowSensitive, setAllowSensitive] = useState<Record<string, boolean>>({});
  const [runningId, setRunningId] = useState<string | null>(null);
  const [outputs, setOutputs] = useState<Record<string, RunResult>>({});
  const [insertedId, setInsertedId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void bridge.listPackages().then((result) => {
      if (cancelled) return;
      setCatalog(result.catalog);
      setInstalled(result.installed);
    });
    setReports({});
    setOutputs({});
    setInsertedId(null);
    setRunningId(null);
    return () => {
      cancelled = true;
    };
  }, [bridge, language.id]);

  const packages = useMemo(
    () => catalog.filter((pkg) => pkg.languageId === language.id),
    [catalog, language.id],
  );

  const runAction = useCallback(
    async (pkg: PackageManifest, action: 'install' | 'uninstall') => {
      setBusyId(pkg.id);
      setInsertedId(null);
      try {
        const result =
          action === 'install'
            ? await bridge.installPackage(pkg.id, allowSensitive[pkg.id] ?? false)
            : await bridge.uninstallPackage(pkg.id);
        setReports((current) => ({ ...current, [pkg.id]: result }));
        if (result.ok) {
          setInstalled(result.installed);
          if (action === 'uninstall') {
            setOutputs((current) => {
              const next = { ...current };
              delete next[pkg.id];
              return next;
            });
          }
        }
      } finally {
        setBusyId(null);
      }
    },
    [bridge, allowSensitive],
  );

  const tryExample = useCallback(
    async (pkg: PackageManifest) => {
      if (!pkg.example.trim()) return;
      setRunningId(pkg.id);
      try {
        const source = combinedExampleSource(BUILTIN_PACKAGES, installed, pkg.id);
        if (!source) return;
        const result = await bridge.runProgram(language, source);
        setOutputs((current) => ({ ...current, [pkg.id]: result }));
      } finally {
        setRunningId(null);
      }
    },
    [bridge, installed, language],
  );

  const insertHelpers = useCallback(
    (pkg: PackageManifest) => {
      const parts: string[] = [];
      for (const entry of installed) {
        const manifest = BUILTIN_PACKAGES.find(
          (item) => item.id === entry.id && item.version === entry.version,
        );
        if (manifest && manifest.languageId === language.id) {
          parts.push(manifest.source.trimEnd());
        }
      }
      if (!parts.some((part) => part.includes(pkg.source.trimEnd()))) {
        parts.push(pkg.source.trimEnd());
      }
      onInsertCode(`${parts.join('\n')}\n`);
      setInsertedId(pkg.id);
    },
    [installed, language.id, onInsertCode],
  );

  return (
    <section className="card packages-card" aria-labelledby="packages-title">
      <div className="card-heading web-heading">
        <div>
          <h2 id="packages-title">{t('packagesTitle')}</h2>
          <p>{t('packagesIntro')}</p>
          <HelpTip helpId="panel_packages" />
        </div>
      </div>

      {packages.length === 0 ? (
        <p className="playground-empty">{t('packagesEmpty')}</p>
      ) : (
        <div className="packages-grid">
          {packages.map((pkg) => {
            const installedNow = isInstalled(installed, pkg.id);
            const findings = scanPackage(pkg);
            const warnings = findings.filter((finding) => finding.severity === 'warning');
            const report = reports[pkg.id];
            const output = outputs[pkg.id];
            return (
              <article
                key={pkg.id}
                className={`package-card ${installedNow ? 'is-installed' : ''}`}
              >
                <div className="package-card__top">
                  <h3>{pkg.name[lang]}</h3>
                  <span className="package-version" dir="ltr">
                    v{pkg.version}
                  </span>
                </div>
                <p className="package-desc">{pkg.description[lang]}</p>
                <p className="package-meta">
                  {pkg.author} · {pkg.license}
                  {installedNow && (
                    <span className="package-badge">{t('packageInstalledBadge')}</span>
                  )}
                </p>

                {pkg.dependencies.length > 0 && (
                  <p className="package-deps">
                    <strong>{t('packageDependencies')}:</strong>{' '}
                    {pkg.dependencies
                      .map((dep) => `${dep.id} ${dep.constraint}`)
                      .join(' · ')}
                  </p>
                )}

                {pkg.functions.length > 0 && (
                  <details className="parser-details">
                    <summary>
                      {t('packageFunctions')} ({formatNumber(pkg.functions.length)})
                    </summary>
                    <ul className="package-fn-list">
                      {pkg.functions.map((fn) => (
                        <li key={fn.name}>
                          <code dir="ltr">
                            {fn.name}({fn.params.join(', ')})
                          </code>{' '}
                          <span>{fn.summary[lang]}</span>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}

                {warnings.length > 0 && !installedNow && (
                  <div className="package-security" role="note">
                    <strong>{t('packageDiagnostics')}:</strong>
                    <div className="friendly-issue-list">
                      {warnings.map((finding, index) => (
                        <HumanErrorCard
                          key={`${finding.code}-${index}`}
                          diagnostic={{
                            code: finding.code,
                            severity: finding.severity,
                            message: finding.message,
                          }}
                          hideFixButton
                        />
                      ))}
                    </div>
                    {warnings.some(
                      (finding) => finding.code === 'W1101' || finding.code === 'W1103',
                    ) && (
                      <label className="package-consent">
                        <input
                          type="checkbox"
                          checked={allowSensitive[pkg.id] ?? false}
                          onChange={(event) =>
                            setAllowSensitive((current) => ({
                              ...current,
                              [pkg.id]: event.target.checked,
                            }))
                          }
                        />
                        <span>
                          {warnings.some((finding) => finding.code === 'W1101')
                            ? t('packageAllowSensitive')
                            : t('packageAllowHidden')}
                        </span>
                      </label>
                    )}
                  </div>
                )}

                <div className="docs-actions">
                  {installedNow ? (
                    <>
                      {pkg.example.trim() && (
                        <button
                          type="button"
                          className="btn btn-primary btn-small"
                          onClick={() => void tryExample(pkg)}
                          disabled={runningId !== null}
                        >
                          {runningId === pkg.id
                            ? t('docsRunning')
                            : t('packageTryExample')}
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-secondary btn-small"
                        onClick={() => insertHelpers(pkg)}
                      >
                        {t('packageInsertHelpers')}
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-small"
                        onClick={() => void runAction(pkg, 'uninstall')}
                        disabled={busyId !== null}
                      >
                        {busyId === pkg.id ? t('docsRunning') : t('packageUninstall')}
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-primary btn-small"
                      onClick={() => void runAction(pkg, 'install')}
                      disabled={busyId !== null}
                    >
                      {busyId === pkg.id ? t('packageInstalling') : t('packageInstall')}
                    </button>
                  )}
                </div>

                {insertedId === pkg.id && (
                  <p className="parser-success__meta" role="status">
                    {t('packageInsertHelpers')} ✓
                  </p>
                )}

                {report && report.diagnostics.length > 0 && !report.ok && (
                  <div className="parser-feedback">
                    <div className="parser-issue-list friendly-issue-list">
                      {report.diagnostics.map((diagnostic, index) => (
                        <HumanErrorCard
                          key={`${diagnostic.code}-${index}`}
                          diagnostic={{
                            code: diagnostic.code,
                            severity: diagnostic.severity,
                            message: diagnostic.message,
                          }}
                          hideFixButton
                        />
                      ))}
                    </div>
                  </div>
                )}

                {output && (
                  <div
                    className={`docs-output ${
                      output.ok ? '' : 'docs-output--error'
                    }`}
                    role="status"
                    aria-live="polite"
                  >
                    <span className="docs-output__label">{t('packageExampleTitle')}</span>
                    {output.ok ? (
                      <pre dir="ltr">
                        {output.output.length > 0
                          ? output.output.join('\n')
                          : t('docsNoOutput')}
                      </pre>
                    ) : (
                      <div className="friendly-issue-list">
                        {output.diagnostics.map((diagnostic, index) => (
                          <HumanErrorCard
                            key={`${diagnostic.code}-${index}`}
                            diagnostic={diagnostic}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
