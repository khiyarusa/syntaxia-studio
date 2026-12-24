//! Offline package manager for libraries written in Syntaxia languages:
//! semver constraints, dependency resolution with cycle detection, a persisted
//! lockfile, security scanning (opt-in for file/network helpers), and catalog
//! types shared with the UI.

use std::cmp::Ordering;
use std::collections::{BTreeMap, BTreeSet};
use std::fs;
use std::path::Path;

use serde::{Deserialize, Serialize};
use syntaxia_ir::LocalizedText;

const REGISTRY_JSON: &str = include_str!("../../../examples/packages/registry.json");

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Dependency {
    pub id: String,
    pub constraint: String,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PackageFunction {
    pub name: String,
    pub params: Vec<String>,
    pub summary: LocalizedText,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PackageManifest {
    pub id: String,
    pub version: String,
    pub name: LocalizedText,
    pub description: LocalizedText,
    pub author: String,
    pub license: String,
    pub language_id: String,
    #[serde(default)]
    pub dependencies: Vec<Dependency>,
    #[serde(default)]
    pub functions: Vec<PackageFunction>,
    #[serde(default)]
    pub example: String,
    #[serde(default)]
    pub source: String,
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LockEntry {
    pub id: String,
    pub version: String,
}

impl LockEntry {
    pub fn label(&self) -> String {
        format!("{}@{}", self.id, self.version)
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PackageDiagnostic {
    pub code: String,
    pub severity: String,
    pub package_id: String,
    pub message: LocalizedText,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PackageActionResult {
    pub ok: bool,
    pub installed: Vec<LockEntry>,
    pub added: Vec<LockEntry>,
    pub diagnostics: Vec<PackageDiagnostic>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PackageCatalogResult {
    pub catalog: Vec<PackageManifest>,
    pub installed: Vec<LockEntry>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
pub struct Semver {
    pub major: u64,
    pub minor: u64,
    pub patch: u64,
}

impl Semver {
    pub fn parse(text: &str) -> Option<Self> {
        let parts: Vec<&str> = text.trim().split('.').collect();
        if parts.len() != 3 {
            return None;
        }
        let number = |part: &str| -> Option<u64> {
            if part.is_empty() || !part.chars().all(|ch| ch.is_ascii_digit()) {
                return None;
            }
            part.parse::<u64>().ok()
        };
        Some(Self {
            major: number(parts[0])?,
            minor: number(parts[1])?,
            patch: number(parts[2])?,
        })
    }
}

fn matches_single(version: Semver, token: &str) -> Option<bool> {
    let token = token.trim();
    if token.is_empty() {
        return Some(true);
    }
    if token == "*" {
        return Some(true);
    }
    let (op, rest) = if let Some(rest) = token.strip_prefix(">=") {
        (">=", rest)
    } else if let Some(rest) = token.strip_prefix("<=") {
        ("<=", rest)
    } else if let Some(rest) = token.strip_prefix('>') {
        (">", rest)
    } else if let Some(rest) = token.strip_prefix('<') {
        ("<", rest)
    } else if let Some(rest) = token.strip_prefix('^') {
        ("^", rest)
    } else if let Some(rest) = token.strip_prefix('~') {
        ("~", rest)
    } else if let Some(rest) = token.strip_prefix('=') {
        ("=", rest)
    } else {
        ("=", token)
    };
    let base = Semver::parse(rest)?;
    let result = match op {
        "=" => version == base,
        ">=" => version >= base,
        "<=" => version <= base,
        ">" => version > base,
        "<" => version < base,
        "^" => {
            if base.major > 0 {
                version.major == base.major && version >= base
            } else if base.minor > 0 {
                version.major == 0 && version.minor == base.minor && version >= base
            } else {
                version.major == 0 && version.minor == 0 && version.patch == base.patch
            }
        }
        "~" => version.major == base.major && version.minor == base.minor && version >= base,
        _ => false,
    };
    Some(result)
}

/// Supports `*`, exact versions, `=`, `^`, `~`, `>=`, `<=`, `>`, `<` and
/// comma/space-separated lists of comparators.
pub fn satisfies(version: &str, constraint: &str) -> bool {
    let Some(parsed) = Semver::parse(version) else {
        return false;
    };
    let normalized = constraint.replace(',', " ");
    let tokens: Vec<&str> = normalized.split_whitespace().collect();
    if tokens.is_empty() {
        return true;
    }
    for token in tokens {
        match matches_single(parsed, token) {
            Some(true) => {}
            _ => return false,
        }
    }
    true
}

fn next_dependency_version<'a>(
    catalog: &'a [PackageManifest],
    id: &str,
    constraint: &str,
) -> Option<&'a PackageManifest> {
    let mut best: Option<(&PackageManifest, Semver)> = None;
    for package in catalog.iter().filter(|package| package.id == id) {
        let Some(version) = Semver::parse(&package.version) else {
            continue;
        };
        if satisfies(&package.version, constraint)
            && best
                .as_ref()
                .map(|(_, current)| version > *current)
                .unwrap_or(true)
        {
            best = Some((package, version));
        }
    }
    best.map(|(package, _)| package)
}

fn error(code: &str, package_id: &str, en: String, fa: String) -> PackageDiagnostic {
    PackageDiagnostic {
        code: code.to_string(),
        severity: "error".to_string(),
        package_id: package_id.to_string(),
        message: LocalizedText::new(en, fa),
    }
}

fn warning(code: &str, package_id: &str, en: String, fa: String) -> PackageDiagnostic {
    PackageDiagnostic {
        code: code.to_string(),
        severity: "warning".to_string(),
        package_id: package_id.to_string(),
        message: LocalizedText::new(en, fa),
    }
}

fn valid_package_id(id: &str) -> bool {
    !id.is_empty()
        && id
            .chars()
            .all(|ch| ch.is_ascii_lowercase() || ch.is_ascii_digit() || ch == '-')
}

/// Hidden bidirectional control characters (Trojan Source style) that can make
/// source code or names display differently from how they execute.
pub fn contains_bidi_controls(text: &str) -> bool {
    text.chars().any(|ch| {
        matches!(
            ch as u32,
            0x061C | 0x200E | 0x200F | 0x202A..=0x202E | 0x2066..=0x2069
        )
    })
}

/// Validate a manifest and scan its source for risky helpers.
pub fn scan_package(manifest: &PackageManifest) -> Vec<PackageDiagnostic> {
    let mut findings = Vec::new();
    let mut invalid = Vec::new();
    if !valid_package_id(&manifest.id) {
        invalid.push("id");
    }
    if Semver::parse(&manifest.version).is_none() {
        invalid.push("version");
    }
    if manifest.name.en.trim().is_empty() || manifest.name.fa.trim().is_empty() {
        invalid.push("name");
    }
    if manifest.description.en.trim().is_empty() || manifest.description.fa.trim().is_empty() {
        invalid.push("description");
    }
    if manifest.language_id.trim().is_empty() {
        invalid.push("languageId");
    }
    if manifest
        .dependencies
        .iter()
        .any(|dep| !valid_package_id(&dep.id))
    {
        invalid.push("dependencies");
    }
    if manifest.functions.is_empty() && manifest.example.trim().is_empty() {
        invalid.push("functions");
    }
    if !invalid.is_empty() {
        findings.push(error(
            "E1101",
            &manifest.id,
            format!(
                "This package manifest has invalid or missing fields: {}. Fix the manifest and try again.",
                invalid.join(", ")
            ),
            format!(
                "این مانیفست بسته فیلدهای نامعتبر یا گم‌شده دارد: {}. مانیفست را درست کن و دوباره تلاش کن.",
                invalid.join("، ")
            ),
        ));
    }
    let compact: String = manifest
        .source
        .chars()
        .filter(|ch| !ch.is_whitespace())
        .collect();
    let risky: Vec<&str> = ["fetch(", "readFile(", "writeFile("]
        .into_iter()
        .filter(|needle| compact.contains(needle))
        .collect();
    if !risky.is_empty() {
        findings.push(warning(
            "W1101",
            &manifest.id,
            format!(
                "This package uses file or network helpers ({}). Review its source and opt in before installing.",
                risky.join(", ")
            ),
            format!(
                "این بسته از کمک‌کننده‌های فایل یا شبکه استفاده می‌کند ({}). کد آن را بررسی کن و پیش از نصب تأیید بده.",
                risky.join("، ")
            ),
        ));
    }
    let mut sensitive_texts: Vec<&str> = vec![
        manifest.source.as_str(),
        manifest.example.as_str(),
        manifest.name.en.as_str(),
        manifest.name.fa.as_str(),
        manifest.description.en.as_str(),
        manifest.description.fa.as_str(),
        manifest.author.as_str(),
    ];
    for function in &manifest.functions {
        sensitive_texts.push(function.name.as_str());
        sensitive_texts.push(function.summary.en.as_str());
        sensitive_texts.push(function.summary.fa.as_str());
    }
    if sensitive_texts
        .iter()
        .any(|text| contains_bidi_controls(text))
    {
        findings.push(warning(
            "W1103",
            &manifest.id,
            "This package contains hidden bidirectional text control characters. Review its source carefully before installing.".to_string(),
            "این بسته کاراکترهای کنترلی دوسویهٔ پنهان دارد. پیش از نصب کد آن را با دقت بررسی کن.".to_string(),
        ));
    }
    if manifest.source.len() > 20_000 {
        findings.push(warning(
            "W1102",
            &manifest.id,
            "This package is unusually large; review its source before installing.".to_string(),
            "این بسته به‌طور غیرمعمول بزرگ است؛ پیش از نصب کد آن را بررسی کن.".to_string(),
        ));
    }
    findings
}

pub fn builtin_registry() -> Vec<PackageManifest> {
    serde_json::from_str(REGISTRY_JSON).unwrap_or_default()
}

pub fn parse_lock(raw: &str) -> Vec<LockEntry> {
    #[derive(Deserialize)]
    struct LockFile {
        #[serde(default)]
        packages: Vec<LockEntry>,
    }
    serde_json::from_str::<LockFile>(raw)
        .map(|lock| {
            let mut packages = lock.packages;
            packages.sort();
            packages
        })
        .unwrap_or_default()
}

pub fn serialize_lock(installed: &[LockEntry]) -> String {
    #[derive(Serialize)]
    struct LockFile<'a> {
        format_version: u32,
        packages: &'a [LockEntry],
    }
    let mut packages = installed.to_vec();
    packages.sort();
    format!(
        "{}\n",
        serde_json::to_string_pretty(&LockFile {
            format_version: 1,
            packages: &packages,
        })
        .unwrap_or_else(|_| "{}".to_string())
    )
}

pub fn load_lock(path: &Path) -> Vec<LockEntry> {
    fs::read_to_string(path)
        .map(|raw| parse_lock(&raw))
        .unwrap_or_default()
}

/// Atomically save a package lockfile.
///
/// requires: writable path + installed entries.
/// ensures: temp+rename atomic replace on success, plain error string on
/// failure; never leaves a partial lockfile.
pub fn save_lock(path: &Path, installed: &[LockEntry]) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|error| error.to_string())?;
    }
    let temp = path.with_extension("tmp");
    fs::write(&temp, serialize_lock(installed)).map_err(|error| error.to_string())?;
    fs::rename(&temp, path).map_err(|error| error.to_string())
}

/// Resolve and install a package plus its transitive dependencies. Refuses
/// invalid manifests, missing/conflicting/cyclic dependencies and sensitive
/// helpers unless `allow_sensitive` is true.
/// Resolve a package install request (dependency-first, cycle/conflict safe).
///
/// requires: registry, requested package/version, installed lock list.
/// ensures: deterministic new lock list with plain bilingual errors on
/// missing/conflict/cycle; never panics; no partial installs on error.
pub fn resolve_install(
    catalog: &[PackageManifest],
    installed: &[LockEntry],
    target_id: &str,
    target_version: Option<&str>,
    allow_sensitive: bool,
) -> PackageActionResult {
    let mut diagnostics: Vec<PackageDiagnostic> = Vec::new();
    let mut selected: BTreeMap<String, PackageManifest> = BTreeMap::new();
    let mut visiting: Vec<String> = Vec::new();
    let mut added_versions: BTreeMap<String, String> = BTreeMap::new();
    let mut order: Vec<LockEntry> = Vec::new();

    let installed_versions: BTreeMap<String, String> = installed
        .iter()
        .map(|entry| (entry.id.clone(), entry.version.clone()))
        .collect();

    #[allow(clippy::too_many_arguments)]
    fn visit(
        catalog: &[PackageManifest],
        installed: &BTreeMap<String, String>,
        id: &str,
        constraint: &str,
        exact_version: Option<&str>,
        allow_sensitive: bool,
        diagnostics: &mut Vec<PackageDiagnostic>,
        selected: &mut BTreeMap<String, PackageManifest>,
        visiting: &mut Vec<String>,
        added_versions: &mut BTreeMap<String, String>,
        order: &mut Vec<LockEntry>,
    ) -> bool {
        if visiting.iter().any(|item| item == id) {
            let chain = visiting.join(" → ");
            diagnostics.push(error(
                "E1103",
                id,
                format!("Dependency cycle detected: {chain} → {id}."),
                format!("چرخهٔ وابستگی پیدا شد: {chain} → {id}."),
            ));
            return false;
        }
        // Reuse an already-selected package when it satisfies the constraint.
        if let Some(existing) = selected.get(id) {
            if exact_version.map(|v| v == existing.version).unwrap_or(true)
                && satisfies(&existing.version, constraint)
            {
                return true;
            }
            diagnostics.push(error(
                "E1104",
                id,
                format!(
                    "Version conflict for “{id}”: selected {} does not satisfy “{constraint}”.",
                    existing.version
                ),
                format!(
                    "تضاد نسخه برای «{id}»: نسخهٔ انتخاب‌شدهٔ {} شرط «{constraint}» را برآورده نمی‌کند.",
                    existing.version
                ),
            ));
            return false;
        }
        // Reuse an already-installed package when it satisfies the constraint.
        if let Some(version) = installed.get(id) {
            if exact_version.map(|v| v == version).unwrap_or(true) && satisfies(version, constraint)
            {
                if let Some(manifest) = catalog
                    .iter()
                    .find(|package| package.id == id && package.version == *version)
                {
                    for finding in scan_package(manifest) {
                        if matches!(finding.code.as_str(), "W1101" | "W1103") && !allow_sensitive {
                            diagnostics.push(finding);
                            return false;
                        }
                        diagnostics.push(finding);
                    }
                    selected.insert(id.to_string(), manifest.clone());
                    return true;
                }
            }
            diagnostics.push(error(
                "E1104",
                id,
                format!(
                    "Installed version {version} of “{id}” does not satisfy “{constraint}”. Uninstall it first or choose a compatible package."
                ),
                format!(
                    "نسخهٔ نصب‌شدهٔ {version} از «{id}» شرط «{constraint}» را برآورده نمی‌کند. اول آن را حذف کن یا بستهٔ سازگار انتخاب کن."
                ),
            ));
            return false;
        }
        let package = if let Some(exact) = exact_version {
            catalog
                .iter()
                .find(|package| package.id == id && package.version == exact)
        } else {
            next_dependency_version(catalog, id, constraint)
        };
        let Some(package) = package else {
            let id_exists = catalog.iter().any(|package| package.id == id);
            if id_exists {
                diagnostics.push(error(
                    "E1104",
                    id,
                    format!(
                        "No version of “{id}” satisfies “{constraint}”. Check the required version and try again."
                    ),
                    format!(
                        "هیچ نسخه‌ای از «{id}» شرط «{constraint}» را برآورده نمی‌کند. نسخهٔ موردنیاز را بررسی کن و دوباره تلاش کن."
                    ),
                ));
            } else {
                diagnostics.push(error(
                    "E1102",
                    id,
                    format!("Required package “{id}” wasn't found in the catalog."),
                    format!("بستهٔ موردنیاز «{id}» در فهرست پیدا نشد."),
                ));
            }
            return false;
        };
        let scan = scan_package(package);
        let mut ok = true;
        for finding in scan {
            if finding.severity == "error" {
                ok = false;
                diagnostics.push(finding);
            } else if matches!(finding.code.as_str(), "W1101" | "W1103") && !allow_sensitive {
                diagnostics.push(finding);
                ok = false;
            } else {
                diagnostics.push(finding);
            }
        }
        if !ok {
            return false;
        }
        visiting.push(id.to_string());
        for dependency in &package.dependencies {
            if !visit(
                catalog,
                installed,
                &dependency.id,
                &dependency.constraint,
                None,
                allow_sensitive,
                diagnostics,
                selected,
                visiting,
                added_versions,
                order,
            ) {
                visiting.pop();
                return false;
            }
        }
        visiting.pop();
        if installed.get(&package.id).map(String::as_str) != Some(package.version.as_str()) {
            added_versions.insert(package.id.clone(), package.version.clone());
            order.push(LockEntry {
                id: package.id.clone(),
                version: package.version.clone(),
            });
        }
        selected.insert(package.id.clone(), package.clone());
        true
    }

    if !catalog.iter().any(|package| package.id == target_id) {
        return PackageActionResult {
            ok: false,
            installed: installed.to_vec(),
            added: Vec::new(),
            diagnostics: vec![error(
                "E1106",
                target_id,
                format!("Package “{target_id}” wasn't found in the catalog."),
                format!("بستهٔ «{target_id}» در فهرست پیدا نشد."),
            )],
        };
    }
    if let Some(root) = catalog.iter().find(|package| {
        package.id == target_id && target_version.map(|v| v == package.version).unwrap_or(true)
    }) {
        let errors: Vec<PackageDiagnostic> = scan_package(root)
            .into_iter()
            .filter(|finding| finding.severity == "error")
            .collect();
        if !errors.is_empty() {
            return PackageActionResult {
                ok: false,
                installed: installed.to_vec(),
                added: Vec::new(),
                diagnostics: errors,
            };
        }
    }
    let root_constraint = target_version.unwrap_or("*");
    let ok = visit(
        catalog,
        &installed_versions,
        target_id,
        root_constraint,
        target_version,
        allow_sensitive,
        &mut diagnostics,
        &mut selected,
        &mut visiting,
        &mut added_versions,
        &mut order,
    );
    if !ok {
        return PackageActionResult {
            ok: false,
            installed: installed.to_vec(),
            added: Vec::new(),
            diagnostics,
        };
    }
    let mut final_versions: BTreeMap<String, String> = installed_versions;
    for (id, version) in &added_versions {
        final_versions.insert(id.clone(), version.clone());
    }
    let final_installed: Vec<LockEntry> = final_versions
        .into_iter()
        .map(|(id, version)| LockEntry { id, version })
        .collect();
    // Deduplicate diagnostics (same package/code) while keeping order.
    let mut seen = BTreeSet::new();
    diagnostics.retain(|item| seen.insert((item.code.clone(), item.package_id.clone())));
    PackageActionResult {
        ok: true,
        installed: final_installed,
        added: order,
        diagnostics,
    }
}

/// Remove an installed package unless another installed package depends on it.
pub fn resolve_uninstall(
    catalog: &[PackageManifest],
    installed: &[LockEntry],
    target_id: &str,
) -> PackageActionResult {
    if !installed.iter().any(|entry| entry.id == target_id) {
        return PackageActionResult {
            ok: false,
            installed: installed.to_vec(),
            added: Vec::new(),
            diagnostics: vec![error(
                "E1106",
                target_id,
                format!("Package “{target_id}” isn't installed."),
                format!("بستهٔ «{target_id}» نصب نیست."),
            )],
        };
    }
    let mut dependents = Vec::new();
    for entry in installed {
        if entry.id == target_id {
            continue;
        }
        if let Some(manifest) = catalog
            .iter()
            .find(|package| package.id == entry.id && package.version == entry.version)
        {
            if manifest
                .dependencies
                .iter()
                .any(|dependency| dependency.id == target_id)
            {
                dependents.push(entry.id.clone());
            }
        }
    }
    if !dependents.is_empty() {
        return PackageActionResult {
            ok: false,
            installed: installed.to_vec(),
            added: Vec::new(),
            diagnostics: vec![error(
                "E1105",
                target_id,
                format!(
                    "“{target_id}” is needed by {}. Remove {} first.",
                    dependents.join(", "),
                    dependents.join(", ")
                ),
                format!(
                    "«{target_id}» برای {} لازم است. اول {} را حذف کن.",
                    dependents.join("، "),
                    dependents.join("، ")
                ),
            )],
        };
    }
    let remaining: Vec<LockEntry> = installed
        .iter()
        .filter(|entry| entry.id != target_id)
        .cloned()
        .collect();
    PackageActionResult {
        ok: true,
        installed: remaining,
        added: Vec::new(),
        diagnostics: Vec::new(),
    }
}

/// Combine installed package sources with a package example for a "Try"
/// preview (all installed packages, then the example).
pub fn combined_example_source(
    catalog: &[PackageManifest],
    installed: &[LockEntry],
    target_id: &str,
) -> Option<String> {
    let mut parts = Vec::new();
    for entry in installed {
        if let Some(manifest) = catalog
            .iter()
            .find(|package| package.id == entry.id && package.version == entry.version)
        {
            parts.push(manifest.source.trim_end().to_string());
        }
    }
    let target = catalog
        .iter()
        .find(|package| {
            package.id == target_id
                && installed
                    .iter()
                    .any(|entry| entry.id == target_id && entry.version == package.version)
        })
        .or_else(|| catalog.iter().find(|package| package.id == target_id))?;
    parts.push(target.source.trim_end().to_string());
    parts.push(target.example.trim_end().to_string());
    Some(format!("{}\n", parts.join("\n")))
}

/// Sort installed entries deterministically by id.
pub fn sort_versions(entries: &mut [LockEntry]) {
    entries.sort_by(|a, b| {
        a.id.cmp(&b.id).then_with(
            || match (Semver::parse(&a.version), Semver::parse(&b.version)) {
                (Some(x), Some(y)) => x.cmp(&y),
                _ => Ordering::Equal,
            },
        )
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn satisfies_semver_constraints() {
        assert!(satisfies("1.2.3", "^1.0.0"));
        assert!(satisfies("1.2.3", "~1.2.0"));
        assert!(!satisfies("1.3.0", "~1.2.0"));
        assert!(satisfies("2.0.0", ">=1.0.0 <3.0.0"));
        assert!(!satisfies("0.2.0", "^1.0.0"));
        assert!(satisfies("0.2.5", "^0.2.0"));
        assert!(!satisfies("0.3.0", "^0.2.0"));
        assert!(satisfies("1.0.0", "*"));
        assert!(!satisfies("v1", "^1.0.0"));
    }

    #[test]
    fn bidi_controls_are_detected_but_persian_zwnj_is_allowed() {
        assert!(contains_bidi_controls("hello \u{202E} world"));
        assert!(contains_bidi_controls("\u{2066}"));
        assert!(!contains_bidi_controls("می‌شود"));
        assert!(!contains_bidi_controls("سلام دنیا"));
    }

    #[test]
    fn lock_roundtrip_is_sorted_and_friendly_on_garbage() {
        let entries = vec![
            LockEntry {
                id: "b".into(),
                version: "1.0.0".into(),
            },
            LockEntry {
                id: "a".into(),
                version: "1.0.0".into(),
            },
        ];
        let raw = serialize_lock(&entries);
        let parsed = parse_lock(&raw);
        assert_eq!(parsed[0].id, "a");
        assert_eq!(parsed[1].id, "b");
        assert!(parse_lock("not json").is_empty());
    }
}
